/**
 * Direct3D's compiler, which Chrome and Edge use on Windows, takes the longer the more a program branches: one with sixty
 * nested ifs kept it busy for half a minute. This rewrites the functions of a shader so that both sides are worked out and the
 * right one is picked, which leaves loops as the only branches. What comes out is the same number for number. It is meant for
 * programs that run once per stroke, not once per pixel: there both sides cost nothing worth mentioning.
 */
type Token = string
type Statement =
  | { kind: 'block'; list: Statement[] }
  | { kind: 'if'; test: Token[]; yes: Statement; no: Statement | null }
  | { kind: 'loop'; head: Token[]; body: Statement }
  | { kind: 'jump'; word: string; value: Token[] }
  | { kind: 'declare'; type: Token[]; items: { name: string; tail: Token[]; value: Token[] | null }[] }
  | { kind: 'do'; line: Token[] }

const TYPES = ['float', 'int', 'uint', 'bool', 'vec2', 'vec3', 'vec4', 'ivec2', 'ivec3', 'ivec4', 'mat2']
const PICKED = `${TYPES.map((t) => `${t} pick_(bool k, ${t} a, ${t} b){ return k ? a : b; }`).join('\n')}
bool and_(bool a, bool b){ return a && b; } bool or_(bool a, bool b){ return a || b; }
`
const ASSIGN = new Set(['=', '+=', '-=', '*=', '/=', '%=', '&=', '|=', '^=', '<<=', '>>='])
const OPEN = new Set(['(', '[', '{']), CLOSE = new Set([')', ']', '}'])

const tokens = (text: string): Token[] => text.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/\/\/.*/g, '')
  .match(/^[ \t]*#.*$|[A-Za-z_]\w*|0[xX][0-9a-fA-F]+[uU]?|(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?[uUfF]?|<<=|>>=|\+\+|--|<<|>>|<=|>=|==|!=|&&|\|\||\^\^|[-+*/%&|^]=|\S/gm) ?? []
const word = (t: Token | undefined) => t !== undefined && /^[A-Za-z_]/.test(t)
const write = (list: Token[]) => list.join(' ')
/** where the bracket that opens at `at` closes */
function closing(list: Token[], at: number): number {
  for (let i = at, deep = 0; i < list.length; i++) { if (OPEN.has(list[i]!)) deep++; else if (CLOSE.has(list[i]!) && --deep === 0) return i }
  throw new Error('flat: a bracket stays open')
}
/** the first place outside every bracket that `is` looks for, or -1 */
function outside(list: Token[], is: (t: Token) => boolean): number {
  for (let i = 0; i < list.length; i++) { if (is(list[i]!)) return i; if (OPEN.has(list[i]!)) i = closing(list, i) }
  return -1
}
function split(list: Token[], by: Token): Token[][] {
  const out: Token[][] = []
  for (let rest = list; ;) { const at = outside(rest, (t) => t === by); if (at < 0) { out.push(rest); return out } out.push(rest.slice(0, at)); rest = rest.slice(at + 1) }
}

/** The whole shader, with every function body rewritten. */
export function flat(source: string): string {
  const all = tokens(source), structs = new Set<string>(), own = new Set(['smoothstep', 'pow', 'normalize']), risky = new Set<string>()
  const functions: { from: number; open: number; to: number; type: string; name: string; params: Token[][] }[] = []
  for (let i = 0; i < all.length; i++) {
    if (all[i] === 'struct') structs.add(all[i + 1]!)
    if (all[i] === '{') { i = closing(all, i); continue }
    if (all[i] !== '(') continue
    const end = closing(all, i)
    if (all[end + 1] === '{' && word(all[i - 1]) && word(all[i - 2])) {
      const f = { from: i - 2, open: end + 1, to: closing(all, end + 1), type: all[i - 2]!, name: all[i - 1]!, params: split(all.slice(i + 1, end), ',') }
      functions.push(f); own.add(f.name); if (f.type === 'void' || f.params.some((p) => p.includes('out') || p.includes('inout'))) risky.add(f.name)
    }
    i = end
  }
  const typed = (t: Token | undefined) => t !== undefined && (TYPES.includes(t) || structs.has(t) || /^(uvec|bvec|mat)\d/.test(t) || t === 'const')

  let at = 0, line: Token[] = []
  const until = (end: Token) => { const n = outside(line.slice(at), (t) => t === end); if (n < 0) throw new Error(`flat: ${end} is missing`); const got = line.slice(at, at + n); at += n + 1; return got }
  const bracket = () => { const end = closing(line, at), got = line.slice(at + 1, end); at = end + 1; return got }
  function statement(): Statement {
    const t = line[at]!
    if (t === '{') { const end = closing(line, at), list: Statement[] = []; at++; while (at < end) list.push(statement()); at = end + 1; return { kind: 'block', list } }
    if (t === ';') { at++; return { kind: 'block', list: [] } }
    if (t === 'if') { at++; const test = bracket(), yes = statement(); let no: Statement | null = null; if (line[at] === 'else') { at++; no = statement() } return { kind: 'if', test, yes, no } }
    if (t === 'for' || t === 'while') { at++; const head = bracket(); return { kind: 'loop', head: [t, '(', ...head, ')'], body: statement() } }
    if (t === 'do' || t === 'switch') throw new Error(`flat: ${t} is not known here`)
    if (t === 'return' || t === 'break' || t === 'continue' || t === 'discard') { at++; return { kind: 'jump', word: t, value: until(';') } }
    if (typed(t) && word(line[at + 1])) {
      const type = [line[at++]!]; if (type[0] === 'const') type.push(line[at++]!)
      return { kind: 'declare', type, items: split(until(';'), ',').map((item) => { const is = outside(item, (x) => x === '='); const left = is < 0 ? item : item.slice(0, is); return { name: left[0]!, tail: left.slice(1), value: is < 0 ? null : item.slice(is + 1) } }) }
    }
    return { kind: 'do', line: until(';') }
  }

  const calls = (list: Token[], which: Set<string>) => list.some((t, i) => which.has(t) && list[i + 1] === '(')
  /** What is asked for with functions of our own inside is worked out first: the browser would turn `a ? f() : g()` back into a branch. */
  function value(list: Token[]): string {
    const ask = outside(list, (t) => t === '?')
    if (ask >= 0) {
      let colon = -1
      for (let i = ask + 1, deep = 0; i < list.length; i++) { const t = list[i]!; if (OPEN.has(t)) i = closing(list, i); else if (t === '?') deep++; else if (t === ':' && deep-- === 0) { colon = i; break } }
      const test = value(list.slice(0, ask)), yes = list.slice(ask + 1, colon), no = list.slice(colon + 1)
      return calls(yes, own) || calls(no, own) ? `pick_( ${test} , ${value(yes)} , ${value(no)} )` : `${test} ? ${value(yes)} : ${value(no)}`
    }
    for (const [sign, name] of [['||', 'or_'], ['&&', 'and_']] as const) {
      const parts = split(list, sign)
      if (parts.length > 1) return parts.slice(1).some((p) => calls(p, own)) ? parts.map(value).reduce((a, b) => `${name}( ${a} , ${b} )`) : parts.map(value).join(` ${sign} `)
    }
    let out = ''
    for (let i = 0; i < list.length; i++) {
      const t = list[i]!
      if (OPEN.has(t)) { const end = closing(list, i); out += `${t} ${end > i + 1 ? split(list.slice(i + 1, end), ',').map(value).join(' , ') : ''} ${list[end]} `; i = end } else out += `${t} `
    }
    return out.trimEnd()
  }

  function rewrite(f: (typeof functions)[number]): string {
    line = all.slice(f.open, f.to + 1); at = 0
    const body = statement() as { kind: 'block'; list: Statement[] }
    const inLoop = (s: Statement, loop: boolean): boolean => s.kind === 'block' ? s.list.some((x) => inLoop(x, loop)) : s.kind === 'if' ? inLoop(s.yes, loop) || !!s.no && inLoop(s.no, loop) : s.kind === 'loop' ? inLoop(s.body, true) : s.kind === 'jump' && s.word === 'return' && loop
    const leaves = (s: Statement): boolean => s.kind === 'block' ? s.list.some(leaves) : s.kind === 'if' ? leaves(s.yes) || !!s.no && leaves(s.no) : s.kind === 'jump' && s.word === 'return'
    /* a return in the middle of a loop, or of something that cannot be picked, stays one */
    const hard = inLoop(body, false) || f.type !== 'void' && !TYPES.includes(f.type), last = body.list.at(-1), ends = last?.kind === 'jump' && last.word === 'return'
    const early = !hard && body.list.slice(0, ends ? -1 : undefined).some(leaves), pure = f.type !== 'void' && !risky.has(f.name)
    const whole = new Set<string>(); for (const p of f.params) if (p.some((t) => structs.has(t))) whole.add(p.find((t, i) => i > 0 && structs.has(p[i - 1]!))!)
    let count = 0
    const both = (a: string | null, b: string) => a ? `${a} && ${b}` : b
    type Under = { guard: string | null; mine: Set<string> }
    function assign(list: Token[], u: Under): string {
      const is = outside(list, (t) => ASSIGN.has(t)), free = !u.guard || is > 0 && u.mine.has(list[0]!)
      if (is < 0) return `${free && !calls(list, risky) || !u.guard ? '' : `if ( ${u.guard} ) `}${value(list)};\n`
      const left = write(list.slice(0, is)), right = list.slice(is + 1), next = outside(right, (t) => ASSIGN.has(t))
      if (next >= 0) return assign(right, u) + assign([...list.slice(0, is + 1), ...right.slice(0, next)], u)
      if (calls(right, risky) || whole.has(list[0]!) && !list.slice(0, is).includes('.')) return `${u.guard ? `if ( ${u.guard} ) ` : ''}${left} ${list[is]} ${value(right)};\n`
      if (free) return `${left} ${list[is]} ${value(right)};\n`
      return `${left} = pick_( ${u.guard} , ${list[is] === '=' ? value(right) : `${left} ${list[is]!.slice(0, -1)} ( ${value(right)} )`} , ${left} );\n`
    }
    function emit(s: Statement, u: Under): string {
      if (s.kind === 'block') { const inner = { guard: u.guard, mine: new Set(u.mine) }; return `{\n${series(s.list, inner)}}\n` }
      if (s.kind === 'do') return split(s.line, ',').map((part) => assign(part, u)).join('')
      if (s.kind === 'declare') return s.items.map((d) => {
        if (s.type.some((t) => structs.has(t))) whole.add(d.name)
        u.mine.add(d.name)
        if (d.value && u.guard && calls(d.value, risky)) return `${write(s.type)} ${d.name} ${write(d.tail)}; if ( ${u.guard} ) ${d.name} = ${value(d.value)};\n`
        return `${write(s.type)} ${d.name} ${write(d.tail)}${d.value ? ` = ${s.type[0] === 'const' ? write(d.value) : value(d.value)}` : ''};\n`
      }).join('')
      if (s.kind === 'loop') return `${u.guard ? `if ( ${u.guard} ) ` : ''}${write(s.head)} ${emit(s.body.kind === 'block' ? s.body : { kind: 'block', list: [s.body] }, { guard: null, mine: new Set() })}`
      if (s.kind === 'if') {
        const name = `k${++count}_`, test = value(s.test)
        let out = `bool ${name} = ${u.guard ? calls(s.test, own) ? `and_( ${u.guard} , ${test} )` : `${u.guard} && ( ${test} )` : test};\n${emit(s.yes, { guard: name, mine: new Set() })}`
        if (s.no) { const other = `k${++count}_`; out += `bool ${other} = ${both(u.guard, `! ${name}`)};\n${emit(s.no, { guard: other, mine: new Set() })}` }
        return out
      }
      const go = u.guard ? `if ( ${u.guard} ) ` : ''
      if (s.word !== 'return') return `${go}${s.word};\n`
      if (!early) return `${go}return ${value(s.value)};\n`
      if (!u.guard && f.type === 'void') return `live_ = false;\n`
      const now = pure ? both(u.guard, 'live_') : u.guard ?? 'live_'
      return f.type === 'void' ? `live_ = live_ && ! ${now};\n` : `back_ = pick_( ${now} , ${value(s.value)} , back_ );\nlive_ = live_ && ! ( ${now} );\n`
    }
    /** one after the other; past a return only what is still alive may change anything that others see */
    function series(list: Statement[], u: Under): string {
      let out = ''
      for (const s of list) {
        out += emit(s, u)
        if (early && !pure && leaves(s)) { const name = `k${++count}_`; out += `bool ${name} = ${both(u.guard, 'live_')};\n`; u.guard = name }
      }
      return out
    }
    const text = series(body.list, { guard: null, mine: new Set() })
    if (!early) return `{\n${text}}\n`
    const nothing = f.type === 'void' ? '' : `${f.type} back_ = ${f.type}(0);\n`
    return `{\nbool live_ = true;\n${nothing}${text}${f.type === 'void' ? '' : 'return back_;\n'}}\n`
  }

  let out = '', from = 0
  const copy = (to: number) => { for (let i = from; i < to; i++) out += all[i]!.trimStart().startsWith('#') ? `\n${all[i]!.trim()}\n` : `${all[i]} ` }
  functions.forEach((f, i) => { if (!i) { copy(f.from); from = f.from; out += `\n${PICKED}` } copy(f.open); out += rewrite(f); from = f.to + 1 })
  copy(all.length)
  return out.trimStart()
}
