/** Four drawings of growing size for tools/speed.mjs, put together from doodles by real people. */
import { LIMITS, wayOf } from '../src/engine/codec.ts'
import { rng } from '../src/engine/color.ts'
import type { Mark } from '../src/engine/types.ts'
import { people } from '../tests/fixtures/people.ts'

/** points lie on quarters, as in a link */
const q = (v: number) => Math.round(v * 4) / 4
const of = (name: string) => people[name]!.marks
/** a whole drawing made smaller and moved */
const put = (marks: Mark[], x: number, y: number, k: number): Mark[] => marks.map((m) => ({ ...m, s: Math.max(2, m.s * Math.sqrt(k)), p: m.p.map((v, i) => (i % 3 === 0 ? q(x + v * k) : i % 3 === 1 ? q(y + v * k) : v)) }))

/** the same line with so many points, evenly spread */
function points({ p, ...m }: Mark, many: number): Mark {
  const n = p.length / 3, at = [0], out: number[] = []
  for (let i = 1; i < n; i++) at.push(at[i - 1]! + Math.hypot(p[i * 3]! - p[i * 3 - 3]!, p[i * 3 + 1]! - p[i * 3 - 2]!))
  for (let j = 0, i = 1; j < many; j++) {
    const d = (at[n - 1]! * j) / (many - 1)
    while (i < n - 1 && at[i]! < d) i++
    const t = at[i]! > at[i - 1]! ? (d - at[i - 1]!) / (at[i]! - at[i - 1]!) : 0, mix = (k: number) => p[i * 3 - 3 + k]! + (p[i * 3 + k]! - p[i * 3 - 3 + k]!) * t
    out.push(q(mix(0)), q(mix(1)), 0.5)
  }
  return { ...m, p: out }
}

/** As much as a link may carry: every kind of limit is nearly reached at once, and 200 of the marks are fills. */
function largest(names: string[]): Mark[] {
  const r = rng(5), fills = LIMITS.fills, lines = LIMITS.marks - fills, each = Math.floor((LIMITS.points - fills) / lines), all: Mark[] = [], out: Mark[] = []
  for (let i = 0; all.length < lines; i++) { const k = 0.35 + 0.4 * r(); all.push(...put(of(names[(i * 5) % names.length]!), r() * 1000 * (1 - k), r() * 800 * (1 - k), k)) }
  all.length = lines
  const k = (LIMITS.ink * 0.97) / all.reduce((s, m) => s + wayOf(m.p), 0), fill = (c: number): Mark => ({ t: 'fill', c, s: 1, o: 1, p: [q(r() * 1000), q(r() * 800), 0.5] })
  // every line is made longer, and folded back where it would leave the paper
  const fold = (v: number, top: number) => { const u = ((v % (2 * top)) + 2 * top) % (2 * top); return u > top ? 2 * top - u : u }
  for (const [i, m] of all.entries()) {
    const [x, y] = m.p as [number, number]
    out.push(points({ ...m, p: m.p.map((v, j) => (j % 3 === 0 ? fold(x + (v - x) * k, 1000) : j % 3 === 1 ? fold(y + (v - y) * k, 800) : v)) }, each))
    if (i % Math.floor(lines / fills) === 5 && out.length < i + fills) out.push(fill([0xd63f26, 0x2f6fd0, 0x3f8f3a, 0xf3c21c][i % 4]!))
  }
  while (out.length < LIMITS.marks) out.push(fill(0x8a5a2b))
  return out
}

/** small: one doodle. typical: a cottage, somebody waving, a bird. busy: two dozen doodles. largest: see above */
export function drawings(): Record<'small' | 'typical' | 'busy' | 'largest', Mark[]> {
  const names = Object.keys(people).filter((n) => n !== 'painted' && n !== 'scribble'), busy: Mark[] = []
  for (let i = 0; busy.length < 200; i++) busy.push(...put(of(names[(i * 7) % names.length]!), 20 + (i % 5) * 195, 20 + (Math.floor(i / 5) % 4) * 190, 0.19))
  return { small: of('butterfly'), typical: [...of('cottage'), ...put(of('waving'), 620, 330, 0.42), ...put(of('bird').slice(0, 4), 430, 20, 0.3)].slice(0, 30), busy: busy.slice(0, 200), largest: largest(names) }
}
