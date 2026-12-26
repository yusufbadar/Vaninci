/**
 * What a thing without a name is made of. He had few stuffs at hand, and every thing gets one of them, chosen by its
 * shape alone: boards for what has straight sides, linen stretched over ribs for what is thin, a coat of fur for whatever
 * has limbs, ears or eyes, flesh for what spreads five fingers, rock for lumps. A straight line is a squared timber,
 * pegged where it bends; a line that wanders is a silk ribbon.
 */
import { Material as M, type Box, type CleanStroke, type Fill, type Path } from '../../types.ts'
import { clamp, lerp } from './hand.ts'
import { inside } from './nature.ts'
import { boxOf } from './sheet.ts'

export type Stuff = 'board' | 'linen' | 'fur' | 'rock' | 'skin' | 'timber' | 'ribbon'
type P2 = [number, number]
/** The end of something that sticks out: where, which way, how thick, and whether it is pointed. */
export interface Tip { x: number; y: number; dx: number; dy: number; w: number; sharp: boolean }
export interface Shape { path: Path; b: Box; /** all round */ L: number; area: number; /** 1 a ball .. 0 a thread */ round: number; /** how much of the edge is straight */ straight: number; tips: Tip[] }
export interface Solid extends Shape { object: number; /** its own fills, outermost first */ fills: Fill[]; /** a block or a pyramid, whose faces the builders know */ built: boolean }
/** A piece of a stroke: outside every body, or on one. */
export interface Stretch { p: number[]; stroke: CleanStroke; on: Solid | null; L: number; /** the greatest distance from the straight way, against its length */ bend: number }

export const len = (p: ArrayLike<number>) => { let l = 0; for (let k = 2; k < p.length; k += 2) l += Math.hypot(p[k]! - p[k - 2]!, p[k + 1]! - p[k - 1]!); return l }
const bendOf = (p: ArrayLike<number>, L: number) => { const n = p.length, x0 = p[0]!, y0 = p[1]!, dx = p[n - 2]! - x0, dy = p[n - 1]! - y0, l = Math.hypot(dx, dy) || 1; let far = 0; for (let k = 2; k < n; k += 2) far = Math.max(far, Math.abs((p[k]! - x0) * dy - (p[k + 1]! - y0) * dx) / l); return l < 0.8 * L ? 1 : far / Math.max(L, 1) }

const N = 96
/** N places evenly round an outline. */
function round(p: ArrayLike<number>): { q: Float32Array; L: number } {
  const n = p.length >> 1, s = new Float32Array(n + 1); for (let k = 0; k < n; k++) { const j = ((k + 1) % n) * 2; s[k + 1] = s[k]! + Math.hypot(p[j]! - p[k * 2]!, p[j + 1]! - p[k * 2 + 1]!) }
  const L = s[n]!, q = new Float32Array(N * 2)
  for (let k = 0, i = 0; k < N; k++) { const at = (k / N) * L; while (i < n - 1 && s[i + 1]! < at) i++; const t = (at - s[i]!) / (s[i + 1]! - s[i]! || 1), j = ((i + 1) % n) * 2; q[k * 2] = lerp(p[i * 2]!, p[j]!, t); q[k * 2 + 1] = lerp(p[i * 2 + 1]!, p[j + 1]!, t) }
  return { q, L }
}
export function shapeOf(path: Path): Shape {
  const { q, L } = round(path), at = (k: number): P2 => { const i = (((k % N) + N) % N) * 2; return [q[i]!, q[i + 1]!] }
  let A = 0; for (let k = 0; k < N; k++) { const a = at(k), b = at(k + 1); A += a[0] * b[1] - b[0] * a[1] } const turn = Math.sign(A) || 1, area = Math.abs(A) / 2
  let flat = 0; for (let k = 0; k < N; k++) { const a = at(k - 4), m = at(k), b = at(k + 4), u = Math.atan2(m[1] - a[1], m[0] - a[0]), v = Math.atan2(b[1] - m[1], b[0] - m[0]); if (Math.abs(Math.atan2(Math.sin(v - u), Math.cos(v - u))) < 0.14) flat++ }
  // a limb: the way round its end is long and the way across short; how short, tells how slender
  const slim = Array.from({ length: N }, (_, k) => { let best = 1; for (const h of [5, 7, 9, 12]) { const a = at(k - h), b = at(k + h), m = at(k), cross = (b[0] - a[0]) * (m[1] - a[1]) - (b[1] - a[1]) * (m[0] - a[0]); if (cross * turn < 0) best = Math.min(best, Math.hypot(a[0] - b[0], a[1] - b[1]) / ((h * 2 * L) / N)) } return best }), tips: Tip[] = []
  for (let k = 0; k < N; k++) {
    if (slim[k]! > 0.56) continue; let least = true; for (let j = -5; j <= 5 && least; j++) if (slim[(k + j + N) % N]! < slim[k]! || (slim[(k + j + N) % N] === slim[k] && j < 0)) least = false; if (!least) continue
    // the very end is what lies farthest out from the two flanks
    const a = at(k - 7), b = at(k + 7), mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2; let e = k, far = 0; for (let j = -4; j <= 4; j++) { const p = at(k + j), d = Math.hypot(p[0] - mx, p[1] - my); if (d > far) { far = d; e = k + j } }
    const [x, y] = at(e), l = Math.hypot(x - mx, y - my) || 1, across = (h: number) => { const u = at(e - h), v = at(e + h); return Math.hypot(u[0] - v[0], u[1] - v[1]) }
    tips.push({ x, y, dx: (x - mx) / l, dy: (y - my) / l, w: Math.min(across(4), across(5), across(6)), sharp: across(2) < 0.5 * across(6) })
  }
  return { path, b: boxOf([path]), L, area, round: (4 * Math.PI * area) / (L * L), straight: flat / N, tips }
}

/** The bodies the builders found: every outline, and every place that several lines shut in. */
export function solidsOf(fills: readonly Fill[], of: (f: Fill) => boolean): Solid[] {
  const out: Solid[] = [], parts = new Map<number, Solid>(); let last: Solid | null = null, sides: Fill[] = []
  for (const f of fills) {
    if (!of(f) || f.mat !== M.object || !f.paths.length) continue
    const n = f.paths[0]!.length, g = f.bulge ?? 0
    if (f.part !== undefined) { const s = parts.get(f.part); if (s) { s.fills.push(f); continue } if (g > 0.7 && n >= 60) { const s = { ...shapeOf(f.paths[0]!), object: f.object!, fills: [f], built: false }; parts.set(f.part, s); out.push(s); last = null; sides = [] } continue }
    // facets follow the outline they belong to; of a block the two sides come first and then the front, of a pyramid the outline and then its two faces
    if (n === 112 && g > 0.09 && g < 0.25) { const block = g < 0.12 && sides.length === 2, s: Solid = { ...shapeOf(f.paths[0]!), object: f.object!, fills: block ? [...sides, f] : [f], built: block || g > 0.18 }; if (block) s.path = f.paths[0]!; out.push(s); last = s; sides = [] } else if (n <= 8) { if (last && last.object === f.object && g > 0) last.fills.push(f); else if (!last || last.object !== f.object) sides.push(f) }
  }
  return out
}

/** The strokes of a thing, cut into what lies on a body and what sticks out; what follows an outline is neither. */
export function stretches(strokes: readonly CleanStroke[], solids: readonly Solid[]): Stretch[] {
  const out: Stretch[] = [], rims = solids.map((s) => round(s.path).q), on = (x: number, y: number) => { let best: Solid | null = null; for (const s of solids) if (x > s.b.x && x < s.b.x + s.b.w && y > s.b.y && y < s.b.y + s.b.h && inside(s.path, x, y) && (!best || s.area < best.area)) best = s; return best }
  const edge = (x: number, y: number, by: number) => solids.some((s, i) => { if (x < s.b.x - by || x > s.b.x + s.b.w + by || y < s.b.y - by || y > s.b.y + s.b.h + by) return false; const q = rims[i]!; for (let k = 0; k < N; k++) { const j = ((k + 1) % N) * 2, ax = q[k * 2]!, ay = q[k * 2 + 1]!, dx = q[j]! - ax, dy = q[j + 1]! - ay, t = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)); if (Math.hypot(ax + dx * t - x, ay + dy * t - y) < by) return true } return false })
  for (const t of strokes) {
    if (!t.thin || Math.max(t.box.w, t.box.h) < 9) continue
    const p = t.pts, by = clamp(0.03 * Math.max(t.box.w, t.box.h) + 5, 7, 15); let run: number[] = [], where: Solid | null | undefined
    const near = (x: number, y: number) => solids.reduce((m, s, i) => { const q = rims[i]!; for (let k = 0; k < N * 2; k += 2) m = Math.min(m, Math.hypot(q[k]! - x, q[k + 1]! - y)); return m }, 1e9)
    // an outline was straightened, so the stroke may run beside it for a while: that is still the outline
    const beside = () => { if (!solids.length) return false; let far = 0; for (let k = 0; k < run.length; k += 4) far = Math.max(far, near(run[k]!, run[k + 1]!)); return far < clamp(0.13 * Math.max(...solids.map((s) => Math.max(s.b.w, s.b.h))), 18, 46) }
    const end = () => { const l = len(run); if (where !== undefined && l > (where ? 14 : 20) && !(where === null && beside())) out.push({ p: run, stroke: t, on: where, L: l, bend: bendOf(run, l) }); run = [] }
    for (let k = 0; k < p.length; k += 2) {
      const x = p[k]!, y = p[k + 1]!, w = edge(x, y, by) ? undefined : on(x, y)
      // along an edge nothing is new; a line that only crosses one goes on
      if (w !== where) { if (w === undefined) { const at = k; let far = at; while (far < p.length && far - at < 2 * Math.ceil((2.4 * by) / 6) && edge(p[far]!, p[far + 1]!, by)) far += 2; if (far < p.length && far - at < 2 * Math.ceil((2.4 * by) / 6) && on(p[far]!, p[far + 1]!) === where) { run.push(x, y); continue } } end(); where = w }
      run.push(x, y)
    }
    end()
  }
  return out
}

/** What one thing is made of. `lines`: its strokes outside its bodies and on them. */
export function stuffFor(solids: readonly Solid[], lines: readonly Stretch[], strokes: readonly CleanStroke[]): Stuff {
  const out = lines.filter((l) => !l.on), on = lines.filter((l) => l.on)
  // a beam is a stroke that is nearly straight, or a few of them end to end; what winds is a ribbon, even drawn in corners
  if (!solids.length) return straightness(out) > 0.6 * out.reduce((s, l) => s + l.L, 0) && out.every((l) => legsOf(l.p).length < 6) ? 'timber' : 'ribbon'
  const main = solids.reduce((a, b) => (b.area > a.area ? b : a)), big = solids.filter((s) => s.area > 0.02 * main.area), whole = big.reduce((s, q) => s + q.area, 0), straight = big.reduce((s, q) => s + q.straight * q.area, 0) / whole, size = Math.max(main.b.w, main.b.h)
  if (isHand(main)) return 'skin'
  // one, two or three small marks on a body are eyes and a nose; more of them are a pattern
  const eyes = strokes.filter((t) => Math.max(t.box.w, t.box.h) < 0.2 * size && Math.min(t.box.w, t.box.h) > 0.5 * Math.max(t.box.w, t.box.h) && solids.some((s) => inside(s.path, t.box.x + t.box.w / 2, t.box.y + t.box.h / 2))).length, ruled = on.filter((l) => l.L > 0.28 * Math.sqrt(main.area) && l.bend < 0.05).length, limbs = out.filter((l) => l.L < 1.8 * size).length
  const legs = main.tips.filter((t) => t.dy > 0.55 && t.y > main.b.y + 0.6 * main.b.h).length, heads = main.tips.length - legs, bodies = big.filter((s) => s !== main && s.round > 0.45 && s.straight < 0.45).length, curvy = main.straight < 0.2
  // a smaller round on a larger one, and two or more small ones about them: head, body, ears and feet
  const head = [...big].sort((a, b) => b.area - a.area).find((s) => s !== main && s.area > 0.16 * main.area && s.round > 0.45 && s.b.y + s.b.h / 2 < main.b.y + 0.25 * main.b.h), built = head && big.filter((s) => s !== main && s !== head && s.round > 0.35 && s.area < 0.6 * head.area).length > 1
  const beast = (built ? 2 : 0) + (eyes && eyes < 4 ? 2 : 0) + (limbs > 3 ? 3 : limbs > 2 ? 2 : limbs ? 1 : 0) + Math.min(2, bodies) + ((legs > 1 && heads) || (legs && (limbs || heads > 1)) ? 2 : main.tips.length > 1 ? 1 : 0) + (main.tips.length > 3 && curvy ? 1 : 0) - (ruled > 1 ? 2 : 0) - (main.straight > 0.4 ? 2 : 0)
  if (main.round < 0.26 && !eyes && !limbs && main.tips.length < 3) return 'linen'
  if (beast > 2 || (beast > 1 && curvy && main.tips.length > 1)) return 'fur'
  // boards make things with a few long sides. A lump is a lump, even where the hand went over it in corners: several of them
  // on a heap are rocks, and so is what stands up in peaks
  const sided = big.reduce((s, q) => { const p = [...q.path, q.path[0]!, q.path[1]!], l = legsOf(p).map(([a, b, c, d]) => Math.hypot(c - a, d - b)).sort((a, b) => b - a); return s + (q.area * Math.min(1, l.slice(0, 4).reduce((a, b) => a + b, 0) / q.L)) / whole }, 0), peaks = big.reduce((s, q) => s + q.tips.filter((t) => t.sharp && t.dy < -0.4).length, 0)
  if (big.length > 1 && peaks > 2) return 'rock'
  if ((ruled > 1 || straight > 0.31) && sided > 0.84) return 'board'
  return main.round < 0.42 && big.length < 3 ? 'linen' : 'rock'
}
/** Four or five ends of about one thickness that spread from one side. */
export function isHand(s: Shape): boolean {
  const wide = Math.max(...s.tips.map((q) => q.w)), t = s.tips.filter((q) => !q.sharp && q.w < 0.12 * s.L && q.w > 0.33 * wide); if (t.length < 4 || t.length > 7) return false
  const mx = t.reduce((a, q) => a + q.dx, 0) / t.length, my = t.reduce((a, q) => a + q.dy, 0) / t.length
  return Math.hypot(mx, my) > 0.5 && t.filter((q) => q.dx * mx + q.dy * my > 0.25).length >= 4
}
/** How much of these lines is straight: long pieces between real corners. */
export const straightness = (l: readonly Stretch[]) => l.reduce((s, q) => {
  const g = legsOf(q.p), way = g.map(([x0, y0, x1, y1]) => Math.atan2(y1 - y0, x1 - x0)), bent = (k: number) => k < 0 || k > g.length - 2 || Math.abs(Math.atan2(Math.sin(way[k + 1]! - way[k]!), Math.cos(way[k + 1]! - way[k]!))) > 0.55
  return s + g.reduce((a, [x0, y0, x1, y1], k) => { const d = Math.hypot(x1 - x0, y1 - y0); return a + (d > 30 && bent(k - 1) && bent(k) ? d : 0) }, 0)
}, 0)
/** A line as straight pieces from corner to corner; only pieces that really are straight. */
export function legsOf(p: ArrayLike<number>): [number, number, number, number][] {
  const L = len(p), give = clamp(0.018 * L, 4, 8), out: [number, number, number, number][] = []
  const cut = (a: number, b: number) => {
    const x0 = p[a]!, y0 = p[a + 1]!, dx = p[b]! - x0, dy = p[b + 1]! - y0, l = Math.hypot(dx, dy) || 1; let far = 0, at = a
    for (let k = a + 2; k < b; k += 2) { const d = l < 2 ? Math.hypot(p[k]! - x0, p[k + 1]! - y0) : Math.abs((p[k]! - x0) * dy - (p[k + 1]! - y0) * dx) / l; if (d > far) { far = d; at = k } }
    if (far > give && at > a && at < b) { cut(a, at); cut(at, b) } else out.push([x0, y0, p[b]!, p[b + 1]!])
  }
  if (p.length > 3) cut(0, p.length - 2)
  return out
}
