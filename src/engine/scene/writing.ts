/**
 * Writing. A name is what many people put on a blank sheet first, and letters look like a lot of other things: an A like
 * a fir, an M like two mountains, a joined-up hello like grass. So words are looked for before anything else is.
 *
 * Printed letters are compared with a small table of letter shapes, made by hand; what counts is where the ink lies and
 * which way it runs there, not in which order it was drawn. A joined-up word is known by the way its line travels: from
 * left to right, up and down all the time, now and then a little back. Neither has to be read; it is enough to know that
 * it is writing. A word is what stands in a row on one line, letter after letter.
 */
import type { Ink } from './clean.ts'

/**
 * Corners on a sheet of ten by ten, a pair of digits each (across, down). `~` bends the line through its points, `|` lifts
 * the pen. Small letters that are only smaller are not repeated.
 */
const LETTERS: Record<string, string[]> = {
  A: ['09 40 89|15 75', '~09 04 40 84 89|05 85', '09 40 89|26 76 04'], B: ['00 09|~00 40 52 44 04 45 57 49 09', '00 09|~00 60 62 34 04|~04 65 67 39 09'], C: ['~71 40 03 06 49 78'], D: ['00 09|~00 41 64 57 39 09'],
  E: ['60 00 09 69|04 54', '~61 20 12 34 05 08 49 68'], F: ['60 00 09|04 54', '00 60|00 09|04 44'], G: ['~71 40 03 06 49 77|45 75 79', '~61 30 03 07 49 76 45'], H: ['00 09|70 79|04 74', '00 09|50 59|05 55'], I: ['00 09', '00 60|30 39|09 69'],
  J: ['~50 56 38 08', '20 80|~50 56 38 08'], K: ['00 09|60 05 69', '00 09|60 05|24 69'], L: ['00 09 59', '00 09 39'], M: ['09 00 45 80 89', '09 10 46 80 99', '09 00 37 60 69'], N: ['09 00 69 60', '09 00 79 70'], O: ['~40 02 06 49 76 72 40', '~30 02 06 39 56 52 30'],
  P: ['09 00|~00 40 52 44 05', '00 09|~00 60 63 35 05'], Q: ['~40 02 06 49 76 72 40|56 89'], R: ['09 00|~00 40 52 44 05|05 69', '00 09|~00 60 63 35 05|25 69'], S: ['~61 30 02 34 57 49 08', '~51 20 02 25 47 29 08'], T: ['00 80|40 49', '00 60|30 39'],
  U: ['~00 06 39 66 60', '00 07 29 59 77 70'], V: ['00 39 60', '00 49 80'], W: ['00 29 43 69 80', '~00 28 43 68 80', '00 19 32 59 60'], X: ['00 69|60 09', '00 89|80 09'], Y: ['00 34 60|34 39', '00 34|60 19'], Z: ['00 60 09 69'],
  a: ['~72 30 03 07 39 76 72|70 79', '~61 30 03 07 39 65|60 68 79', '~11 30 62 69|~64 24 07 29 66'], b: ['00 09|~05 34 56 48 09'], d: ['50 59|~55 24 06 28 58'], e: ['~05 75 62 30 03 07 39 78'], f: ['~60 31 29|04 54', '~61 40 23 29|04 54'], g: ['~61 30 02 25 53 61|~60 67 39 08'],
  h: ['00 09|~05 34 55 59'], j: ['~33 37 19 08|30 31'], k: ['00 09|53 06 59'], m: ['01 08|~03 21 43 48|~43 61 83 88'], n: ['01 09|~04 31 64 69'], p: ['00 09|~01 40 62 45 05'], q: ['60 69|~61 30 03 25 64'], r: ['01 09|~04 31 52'], t: ['30 38 59|03 63', '~30 37 49 68|03 63'], u: ['~00 06 29 56|60 69'], y: ['00 35|60 19', '~00 04 25 54|~50 56 38 08'],
  1: ['13 40 49'], 2: ['~02 30 62 36 09 69'], 3: ['~01 40 62 34 65 49 08'], 4: ['50 06 76|52 59', '00 05 65|60 69'], 5: ['60 10 04 43 66 49 08'], 6: ['~50 13 07 39 66 35 06'], 7: ['00 60 29'], 8: ['~61 30 12 35 67 39 07 35 62 61'], 9: ['~62 30 03 35 62 60 58 39'],
}
/** Posts, balls, birds and bowls look like these as well, so they count half. */
const PLAIN = new Set('IOVCUJL17')

type Line = ArrayLike<number>
type Edges = [x0: number, y0: number, x1: number, y1: number]
const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v)
const edgesOf = (lines: readonly Line[]): Edges => { const b: Edges = [Infinity, Infinity, -Infinity, -Infinity]; for (const p of lines) for (let i = 0; i < p.length; i += 2) { b[0] = Math.min(b[0], p[i]!); b[1] = Math.min(b[1], p[i + 1]!); b[2] = Math.max(b[2], p[i]!); b[3] = Math.max(b[3], p[i + 1]!) } return b }
const lengthOf = (p: Line) => { let l = 0; for (let i = 2; i < p.length; i += 2) l += Math.hypot(p[i]! - p[i - 2]!, p[i + 1]! - p[i - 1]!); return l }

/* ------------------------------------------------------------------ one letter */

const N = 6, WAYS = 4, EVEN = 0.4
const unit = (g: Float32Array) => { let n = 0; for (const v of g) n += v * v; n = Math.sqrt(n) || 1; for (let i = 0; i < g.length; i++) g[i]! /= n; return g }

/** Where the ink lies and which way it runs there: six by six squares, four directions, both shared softly with the neighbours. */
function lookOf(lines: readonly Line[]): { look: Float32Array; ink: number } {
  const [x0, y0, x1, y1] = edgesOf(lines), wide = (x1 - x0) / (y1 - y0 || 1), k0 = wide > 0.22 && wide < 1.8 ? (wide / 0.7) ** -EVEN : 1
  // narrow and wide hands write the same letters, so the sheet is stretched half way to a common width
  const s = Math.max((x1 - x0) * k0, y1 - y0, 1e-6), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, f = new Float32Array(N * N * WAYS), g = new Float32Array(f.length)
  let ink = 0
  for (const p of lines) for (let i = 2; i < p.length; i += 2) {
    const ax = cx + (p[i - 2]! - cx) * k0, ay = p[i - 1]!, dx = (p[i]! - p[i - 2]!) * k0, dy = p[i + 1]! - ay, l = Math.hypot(dx, dy)
    if (l < 1e-9) continue
    ink += l / s
    const way = ((Math.atan2(dy, dx) / Math.PI + 1) % 1) * WAYS, k = Math.floor(way) % WAYS, t = way - Math.floor(way), m = Math.max(1, Math.ceil((l / s) * 14))
    for (let j = 0; j < m; j++) {
      const u = ((ax + (dx * (j + 0.5)) / m - cx) / s + 0.5) * (N - 1), v = ((ay + (dy * (j + 0.5)) / m - cy) / s + 0.5) * (N - 1), a = clamp(Math.floor(u), 0, N - 2), b = clamp(Math.floor(v), 0, N - 2), q = l / m / s
      for (let c = 0; c < 4; c++) { const right = c & 1, low = c >> 1, share = q * (right ? u - a : 1 - u + a) * (low ? v - b : 1 - v + b), o = ((b + low) * N + a + right) * WAYS; f[o + k]! += share * (1 - t); f[o + ((k + 1) % WAYS)]! += share * t }
    }
  }
  // a hand that is a little off has not drawn another letter
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) for (let k = 0; k < WAYS; k++) {
    let sum = 0, all = 0
    for (let v = Math.max(0, y - 1); v <= Math.min(N - 1, y + 1); v++) for (let u = Math.max(0, x - 1); u <= Math.min(N - 1, x + 1); u++) { const q = u !== x && v !== y ? 0.04 : u !== x || v !== y ? 0.2 : 1; sum += q * f[(v * N + u) * WAYS + k]!; all += q }
    g[(y * N + x) * WAYS + k] = Math.sqrt(sum / all)
  }
  return { look: unit(g), ink }
}

/** Bends a line through its points. */
function bend(p: number[]): number[] {
  const n = p.length / 2, out: number[] = [], at = (i: number, c: number) => p[clamp(i, 0, n - 1) * 2 + c]!
  for (let i = 0; i < n - 1; i++) for (let t = 0; t < 1; t += 1 / 6) for (const c of [0, 1]) { const a = at(i - 1, c), b = at(i, c), d = at(i + 1, c), e = at(i + 2, c); out.push(0.5 * (2 * b + (d - a) * t + (2 * a - 5 * b + 4 * d - e) * t * t + (3 * b - a - 3 * d + e) * t ** 3)) }
  return [...out, at(n - 1, 0), at(n - 1, 1)]
}
const drawn = (s: string) => s.split('|').map((l) => { const p = l.replace('~', '').split(' ').flatMap((q) => [+q[0]!, +q[1]!]); return l[0] === '~' ? bend(p) : p })

/** The table, and what all letters have in common: that tells nobody anything and is taken off. */
let table: { shapes: { name: string; look: Float32Array; ink: number }[]; mean: Float32Array } | null = null
function shapes() {
  if (table) return table
  const list = Object.entries(LETTERS).flatMap(([name, all]) => all.map((s) => ({ name, ...lookOf(drawn(s)) }))), mean = new Float32Array(N * N * WAYS)
  for (const t of list) for (let i = 0; i < mean.length; i++) mean[i]! += (0.9 * t.look[i]!) / list.length
  for (const t of list) { for (let i = 0; i < mean.length; i++) t.look[i]! -= mean[i]!; unit(t.look) }
  return (table = { shapes: list, mean })
}

/** Which letter it is most like, and how much, up to 1. */
export function letterOf(lines: readonly Line[]): { name: string; fit: number } {
  const { shapes: all, mean } = shapes(), { look, ink } = lookOf(lines), best = { name: '', fit: 0 }
  for (let i = 0; i < look.length; i++) look[i]! -= mean[i]!
  unit(look)
  for (const t of all) {
    // far too much or too little ink for it
    let v = -0.7 * Math.max(0, Math.abs(Math.log(ink / t.ink)) - 0.12)
    if (v < -0.5) continue
    for (let i = 0; i < look.length; i++) v += look[i]! * t.look[i]!
    if (v > best.fit) { best.fit = v; best.name = t.name }
  }
  return best
}

/* ------------------------------------------------------------------ a joined-up word */

/**
 * Does this line write? It travels to the right, up and down all the way, a good part of it back, in arches and loops.
 * 1 is a word; 0.5 may be the first letters of one, if more of them follow (an outline with a few humps looks the same).
 */
export function joinedUp(p: Line): 0 | 0.5 | 1 {
  const [x0, y0, x1, y1] = edgesOf([p]), w = x1 - x0, h = y1 - y0, n = p.length / 2
  if (h < 14 || w < 1.1 * h || p[n * 2 - 2]! - p[0]! < 0.6 * w) return 0
  const len = lengthOf(p), tol = 0.16 * h
  if (len < 4.6 * h) return 0
  let back = 0
  for (let i = 2; i < p.length; i += 2) if (p[i]! < p[i - 2]!) back += Math.hypot(p[i]! - p[i - 2]!, p[i + 1]! - p[i - 1]!)
  if (back < 0.14 * len || back > 0.46 * len) return 0
  // where it turns from up to down and from down to up; the two ends count as well
  const turns: { i: number; top: boolean }[] = []
  for (let i = 1, hi = 0, lo = 0, dir = 0; i < n; i++) {
    const y = p[i * 2 + 1]!
    if (y > p[hi * 2 + 1]!) hi = i
    if (y < p[lo * 2 + 1]!) lo = i
    if (dir >= 0 && p[hi * 2 + 1]! - y > tol) { if (dir) turns.push({ i: hi, top: false }); dir = -1; lo = i } else if (dir <= 0 && y - p[lo * 2 + 1]! > tol) { if (dir) turns.push({ i: lo, top: true }); dir = 1; hi = i }
  }
  if (turns.length < 4) return 0
  const all = [{ i: 0, top: !turns[0]!.top }, ...turns, { i: n - 1, top: !turns[turns.length - 1]!.top }]
  // no long way without a letter
  if (all.some((t, k) => k && Math.abs(p[t.i * 2]! - p[all[k - 1]!.i * 2]!) > Math.min(1.25 * h, 0.5 * w))) return 0
  // a hand that writes goes from turn to turn in curves, one that draws grass or teeth in straight lines
  const bows = all.slice(1).map((t, k) => { const a = all[k]!.i, dx = p[t.i * 2]! - p[a * 2]!, dy = p[t.i * 2 + 1]! - p[a * 2 + 1]!, l = Math.hypot(dx, dy) || 1; let bow = 0; for (let i = a; i <= t.i; i++) bow = Math.max(bow, Math.abs((p[i * 2]! - p[a * 2]!) * dy - (p[i * 2 + 1]! - p[a * 2 + 1]!) * dx) / l); return bow / l }).sort((a, b) => a - b)
  if (bows[bows.length >> 1]! < 0.09) return 0
  // on the way up it goes on to the next letter, on the way down it stays where it is; teeth, pickets and fingers go both ways alike
  const on = (top: boolean) => { const v = all.slice(1).flatMap((t, k) => (t.top === top ? [p[t.i * 2]! - p[all[k]!.i * 2]!] : [])).sort((a, b) => a - b); return v[v.length >> 1]! }
  if (on(true) - on(false) < 0.07 * h) return 0
  // letters stand on a line, fingers do not
  const feet = all.filter((t) => !t.top).map((t) => p[t.i * 2 + 1]! - y0).sort((a, b) => a - b)
  if (feet[feet.length >> 1]! < 0.58 * h) return 0
  const tops = all.filter((t) => t.top).map((t) => p[t.i * 2 + 1]! / h), mean = tops.reduce((a, b) => a + b, 0) / tops.length, uneven = Math.sqrt(tops.reduce((a, b) => a + (b - mean) ** 2, 0) / tops.length), loops = loopsOf(p, len, h)
  if (loops > 1 || (turns.length > 10 ? back > 0.15 * len : loops > 0 && uneven > 0.1 && turns.length > 6)) return 1
  return loops > 0 || uneven > 0.12 ? 0.5 : 0
}

/** How often the line runs round something small and across itself. */
function loopsOf(p: Line, len: number, h: number): number {
  const step = Math.max(4, len / 220), q = [p[0]!, p[1]!]
  for (let i = 2, d = 0; i < p.length; i += 2) { d += Math.hypot(p[i]! - p[i - 2]!, p[i + 1]! - p[i - 1]!); if (d >= step) { q.push(p[i]!, p[i + 1]!); d = 0 } }
  const m = q.length / 2, far = Math.ceil((3.4 * h) / step), side = (a: number, b: number, c: number) => (q[b * 2]! - q[a * 2]!) * (q[c * 2 + 1]! - q[a * 2 + 1]!) - (q[b * 2 + 1]! - q[a * 2 + 1]!) * (q[c * 2]! - q[a * 2]!)
  let loops = 0
  for (let i = 4; i < m; i++) for (let j = i - 3; j > Math.max(0, i - far); j--) {
    if (side(i - 1, i, j - 1) * side(i - 1, i, j) >= 0 || side(j - 1, j, i - 1) * side(j - 1, j, i) >= 0) continue
    let area = 0, x0 = Infinity, x1 = -Infinity
    for (let k = j; k < i; k++) { area += q[k * 2]! * q[k * 2 + 3]! - q[k * 2 + 2]! * q[k * 2 + 1]!; x0 = Math.min(x0, q[k * 2]!); x1 = Math.max(x1, q[k * 2]!) }
    // (as wide as the word is tall is no letter but a coil)
    if (Math.abs(area) > 0.04 * h * h && x1 - x0 < 0.6 * h) { loops++; i += 2; break }
  }
  return loops
}

/* ------------------------------------------------------------------ words */

/** Some strokes, one after the other, that may be a letter, or one that is a joined-up piece of a word. */
interface Sign { at: number; n: number; box: Edges; fit: number; name: string; joined: 0 | 0.5 | 1; ink: number }
/** A row that ends with this sign, and the best that leads there. */
interface Row { sign: Sign; before: Row | null; worth: number }

const most = 4
/** A letter does not change when others are added, so each is looked at once. */
const signs = new WeakMap<Ink, (Sign & { of: readonly Ink[] })[]>()

function signAt(inks: readonly Ink[], at: number, n: number): Sign | null {
  const of = inks.slice(at, at + n), kept = signs.get(of[0]!) ?? [], old = kept.find((s) => s.of.length === n && s.of.every((k, i) => k === of[i]))
  if (old) return { ...old, at }
  const lines = of.map((k) => k.pts), box = edgesOf(lines), w = box[2] - box[0], h = box[3] - box[1], ink = lines.reduce((s, p) => s + lengthOf(p), 0), s: Sign = { at, n, box, fit: 0, name: '', joined: n === 1 ? joinedUp(lines[0]!) : 0, ink }
  if (s.joined) s.fit = 0.8
  else if (h > 15 && h < 460 && w < 1.65 * h && ink < 6.6 * Math.max(w, h) && holdsTogether(lines, Math.max(w, h))) Object.assign(s, letterOf(lines))
  signs.set(of[0]!, [...kept.slice(-6), { ...s, of }])
  return s
}

/** Every stroke of a letter comes near another one of it. */
function holdsTogether(lines: readonly Line[], size: number): boolean {
  if (lines.length < 2) return true
  const near = 0.17 * size, meet = (a: Line, b: Line) => { for (let i = 0; i < a.length; i += 4) for (let j = 0; j < b.length; j += 4) if (Math.hypot(a[i]! - b[j]!, a[i + 1]! - b[j + 1]!) < near) return true; return false }
  const got = new Set([0])
  for (let grew = true; grew; ) { grew = false; for (let i = 1; i < lines.length; i++) if (!got.has(i) && [...got].some((j) => meet(lines[i]!, lines[j]!))) { got.add(i); grew = true } }
  return got.size === lines.length
}

/** Where it stands on the line. The tail of a g hangs below it; whether a P has one nobody can say. */
const feet = (s: Sign) => (/[gjpqyPY9]/.test(s.name) ? [s.box[3], s.box[3] - 0.36 * (s.box[3] - s.box[1])] : [s.box[3]])
const offLine = (a: readonly number[], b: readonly number[]) => Math.min(...a.flatMap((x) => b.map((y) => Math.abs(x - y))))
/** May this sign stand next to that one in a word? */
function follows(a: Sign, b: Sign): boolean {
  const ha = a.box[3] - a.box[1], hb = b.box[3] - b.box[1], H = Math.max(ha, hb), gap = b.box[0] - a.box[2]
  return Math.min(ha, hb) > 0.34 * H && gap > -0.3 * Math.min(H, b.box[2] - b.box[0] + 0.2 * H) && gap < 1.05 * H && offLine(feet(a), feet(b)) < 0.5 * H && b.box[0] + b.box[2] > a.box[0] + a.box[2] + 0.2 * H
}
/** The dot of an i, the bar of a t, an accent: small, and at the word. */
const trifle = (k: Ink, b: Edges) => { const H = b[3] - b[1], q = k.box; return (Math.max(q.w, q.h) < 0.34 * H || (q.h < 0.24 * H && q.w < 1.1 * H)) && q.x + q.w / 2 > b[0] - 0.3 * H && q.x + q.w / 2 < b[2] + 0.4 * H && q.y + q.h / 2 > b[1] - 0.5 * H && q.y + q.h / 2 < b[3] + 0.2 * H }

/** Is this row of signs a word, or does a row of things only look like one? */
function spells(row: readonly Sign[], inks: readonly Ink[]): boolean {
  const n = row.length, joined = row.some((s) => s.joined === 1), half = row.find((s) => s.joined === 0.5), H = Math.max(...row.map((s) => s.box[3] - s.box[1]))
  if (!joined && half) { if (!row.some((s) => !s.joined && s.fit > 0.74)) return false } else if (!joined) {
    // what only a letter looks like has to speak for the rest
    const telling = row.filter((s) => !PLAIN.has(s.name.toUpperCase())), clear = telling.reduce((v, s) => v + s.fit, 0) / (telling.length || 1), made = row.reduce((v, s) => v + s.n, 0)
    if (n < 2 || !telling.length || new Set(row.map((s) => s.name.toLowerCase())).size < 2) return false
    if (n < 3 ? row.some((s) => s.fit < 0.8) || made < 4 : clear < (telling.length < 2 ? (row.every((s) => s.fit > 0.74) && row.reduce((v, s) => v + s.fit, 0) > 0.86 * n ? 0.74 : 0.82) : 0.72) || telling.length + 0.5 * (n - telling.length) < 2 || row.filter((s) => s.fit < 0.6).length > 0.25 * n) return false
  }
  const strokes = (s: Sign) => inks.slice(s.at, s.at + s.n).map((k) => k.pts)
  if (!joined && !half) {
    // letters are of one size, and few of them touch: wheels with a frame between them, or posts under a beam, spell nothing
    if (n < 3 && Math.min(...row.map((s) => s.box[3] - s.box[1])) < 0.7 * H) return false
    let hold = 0
    for (let i = 1; i < n; i++) if (strokes(row[i - 1]!).some((a) => strokes(row[i]!).some((b) => touches(a, b, 0.03 * H + 2)))) hold++
    if (hold > 0.5 * (n - 1)) return false
  }
  if (n > 2) {
    const sure = row.filter((s) => feet(s).length < 2), near = (sure.length ? sure : row).reduce((v, s) => v + s.box[3], 0) / (sure.length || n)
    const at = row.map((s) => ({ x: (s.box[0] + s.box[2]) / 2, y: feet(s).reduce((a, b) => (Math.abs(b - near) < Math.abs(a - near) ? b : a)) })), mx = at.reduce((v, q) => v + q.x, 0) / n, my = at.reduce((v, q) => v + q.y, 0) / n
    let xx = 0, xy = 0
    for (const q of at) { xx += (q.x - mx) ** 2; xy += (q.x - mx) * (q.y - my) }
    const rise = xy / (xx || 1)
    if (Math.abs(rise) > 0.42 || at.filter((q) => Math.abs(q.y - my - rise * (q.x - mx)) > 0.17 * H).length > 0.34 * n) return false
  }
  // it stands free: no other drawing runs through it, and it hangs on nothing larger
  const own = new Set(row.flatMap((s) => inks.slice(s.at, s.at + s.n))), box = edgesOf([...own].map((k) => k.pts)), ink = row.reduce((v, s) => v + s.ink, 0)
  let strange = 0
  for (const k of inks) {
    const q = k.box
    if (own.has(k) || q.x > box[2] + 0.2 * H || q.x + q.w < box[0] - 0.2 * H || q.y > box[3] + 0.2 * H || q.y + q.h < box[1] - 0.2 * H || trifle(k, box)) continue
    for (let i = 2; i < k.pts.length; i += 2) if (k.pts[i]! > box[0] && k.pts[i]! < box[2] && k.pts[i + 1]! > box[1] && k.pts[i + 1]! < box[3]) strange += Math.hypot(k.pts[i]! - k.pts[i - 2]!, k.pts[i + 1]! - k.pts[i - 1]!)
    if ((joined || half) && n < 3 && q.h > 1.1 * H && [...own].some((o) => touches(o.pts, k.pts, 0.2 * H + 3))) return false
  }
  return strange < 0.3 * ink
}
const touches = (a: Line, b: Line, t: number) => { for (let i = 0; i < a.length; i += 2) for (let j = 0; j < b.length; j += 2) if (Math.hypot(a[i]! - b[j]!, a[i + 1]! - b[j + 1]!) < t) return true; return false }

/** So many strokes at most: nobody writes among more, and every one costs a look. */
const CROWD = 320

/** The strokes of every word, by their place in the list. */
export function wordsOf(inks: readonly Ink[]): number[][] {
  const rows = rowsOf(inks), words = rows.map((row) => row.flatMap((s) => Array.from({ length: s.n }, (_, k) => s.at + k))), used = new Set(words.flat())
  return words.map((ids, n) => {
    const box = edgesOf(ids.map((i) => inks[i]!.pts)), row = rows[n]!
    // dots and bars, and a letter that nobody can read
    inks.forEach((k, i) => { if (!used.has(i) && (trifle(k, box) || scrawl(k, row, box))) { used.add(i); ids.push(i) } })
    return ids.sort((a, b) => a - b)
  })
}
/** An open line, as tall as a letter, that stands beside a word and on its line. */
function scrawl(k: Ink, row: readonly Sign[], b: Edges): boolean {
  const H = b[3] - b[1], q = k.box, p = k.pts, n = p.length, first = q.x + q.w / 2 < (b[0] + b[2]) / 2, by = row[first ? 0 : row.length - 1]!, gap = first ? b[0] - q.x - q.w : q.x - b[2]
  if (q.h < 0.3 * H || q.h > 1.15 * H || q.w > 1.2 * H || gap < -0.3 * H || gap > 0.45 * H || Math.hypot(p[n - 2]! - p[0]!, p[n - 1]! - p[1]!) < 0.25 * Math.max(q.w, q.h)) return false
  return offLine([q.y + q.h], feet(by)) < 0.3 * H && (row.some((s) => s.joined) || letterOf([p]).fit > 0.4)
}

/** The words, letter by letter. */
export function rowsOf(inks: readonly Ink[]): Sign[][] {
  if (inks.length > CROWD) return []
  const rows: Row[] = [], ends = new Map<number, Row[]>(), out: Sign[][] = [], used = new Set<number>()
  for (let at = 0; at < inks.length; at++) for (let n = 1; n <= most && at + n <= inks.length; n++) {
    if (n > 1 && far(inks, at, n)) break
    const sign = signAt(inks, at, n)
    if (!sign || sign.fit < 0.48) continue
    let before: Row | null = null
    // a dot or a bar may have come between two letters
    for (let gap = 0, end = at; gap < 4 && end > 0; gap++, end--) {
      for (const r of ends.get(end) ?? []) if (follows(r.sign, sign) && (!before || r.worth > before.worth)) before = r
      if (before) break
    }
    const row: Row = { sign, before, worth: (before?.worth ?? 0) + (sign.joined ? 1.2 : n * (sign.fit - 0.55)) }
    rows.push(row); ends.set(at + n, [...(ends.get(at + n) ?? []), row])
  }
  for (const end of rows.sort((a, b) => b.worth - a.worth)) {
    const row: Sign[] = []
    for (let r: Row | null = end; r; r = r.before) row.unshift(r.sign)
    const ids = row.flatMap((s) => Array.from({ length: s.n }, (_, k) => s.at + k))
    if (ids.some((i) => used.has(i)) || !spells(row, inks)) continue
    for (const i of ids) used.add(i)
    out.push(row)
  }
  return out
}
/** Strokes of one letter lie close to each other. */
const far = (inks: readonly Ink[], at: number, n: number) => { const a = inks[at + n - 1]!.box, b = inks[at]!.box, s = 0.4 * Math.max(a.w, a.h, b.w, b.h); return a.x > b.x + b.w + s * 2 || b.x > a.x + a.w + s || a.y > b.y + b.h + s || b.y > a.y + a.h + s }
