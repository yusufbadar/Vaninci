/**
 * Marks nobody could name. They are most of what people draw, so they get his best paint: the visitor's own line, laid
 * down in short loaded strokes. A pencil line becomes what his own dark lines are, Prussian blue to nearly black with a
 * pale edge where the light catches it; a crayon line keeps its colour and gets the neighbours he would have mixed in.
 */
import { chroma, deltaE, hex, hue, lch, mix, rng, shade, toLab } from '../../color.ts'
import type { Fill, Line, Path, RGB } from '../../types.ts'
import { jit, On, type Dabs } from './dabs.ts'
import { Foot } from './hand.ts'

/** One line passing every four units over the whole board. Longer than this no stroke is painted, and what is older than this much ink lies buried. */
export const MOST_INK = 200_000

/** Three neighbouring tubes and an edge: pale and on the lit side of a pencil line (`rim`), dark and on the far side of a crayon's. */
export interface Tubes { main: RGB; light: RGB; deep: RGB; edge: RGB; rim?: boolean }
/** `sun` points from the picture to its light. `girth`: how broad the brush is, where letters say so and not the crayon. */
export interface Rope extends Line { tubes: Tubes; sun: readonly [number, number]; girth?: number }
export const isRope = (l: Line): l is Rope => 'tubes' in l

const pencil = (main: string, light: string, deep: string, edge: string): Tubes => ({ main: hex(main), light: hex(light), deep: hex(deep), edge: hex(edge), rim: true })
/** on what is light, on what is dusky, and on what is so dark that the line itself must be lifted */
const PENCIL = [pencil('#22396c', '#4a6ca6', '#141d3a', '#dfe6dc'), pencil('#182448', '#3b5593', '#0d1328', '#cfdca8'), pencil('#3a5796', '#7f9fd0', '#1c2a55', '#dfe3b4')] as const

/** Turn a hue at most `by` degrees toward another. */
export const toward = (h: number, to: number, by: number) => { const d = ((to - h + 540) % 360) - 180; return h + Math.sign(d) * Math.min(Math.abs(d), by) }

/** The tubes a line is painted with. */
export function tubesFor(own: RGB | null, behind: RGB[]): Tubes {
  if (!own) { const dim = behind.length ? behind.reduce((q, c) => q + toLab(c)[0], 0) / behind.length : 0.7; return PENCIL[dim > 0.66 ? 0 : dim > 0.4 ? 1 : 2] }
  const near = (c: RGB) => Math.min(1, ...behind.map((b) => deltaE(c, b)))
  // a colour that would drown in what is behind it is lifted or sunk until it stands
  let main = own
  if (near(main) < 0.15) { const up = shade(own, 0.16), dn = shade(own, -0.16); main = near(up) > near(dn) ? up : dn }
  const [L] = toLab(main), C = chroma(main), h = hue(main), edge = mix(hex('#1b2748'), main, 0.1)
  if (C < 0.04) return { main, light: shade(main, 0.08), deep: lch(Math.max(0.25, L - 0.17), 0.05, 255), edge }
  // lights lean to yellow, darks to violet; the dark of a yellow is orange
  return { main, light: lch(Math.min(0.93, L + 0.13), C * 0.85, toward(h, 98, 26)), deep: lch(Math.max(0.24, L - 0.13), Math.min(0.17, C * 1.05), Math.abs(h - 98) < 14 ? h - 24 : toward(h, 280, 26)), edge }
}

/**
 * Some questions are asked of every line about every shape, and in a crowded drawing that grows with the square of it. So a
 * picture pays for its answers, a coin for each thing looked at; ordinary ones never see the bottom of the purse, and once
 * it is empty the plainest answer has to do. Coins and not milliseconds: the same drawing gives the same picture everywhere.
 */
export type Pay = (coins: number) => boolean
export const purse = (coins: number): Pay => (n) => (coins -= n) > 0
const free: Pay = () => true

const boxes = new WeakMap<Path, [number, number, number, number]>()
/** x0, y0, x1, y1 */
export function boxOf(p: Path): [number, number, number, number] {
  let b = boxes.get(p)
  if (b) return b
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9
  for (let i = 0; i < p.length; i += 2) { const x = p[i]!, y = p[i + 1]!; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y }
  boxes.set(p, (b = [x0, y0, x1, y1]))
  return b
}
export function inside(p: Path, x: number, y: number, pay = free): boolean {
  const b = boxOf(p)
  return x >= b[0] && x <= b[2] && y >= b[1] && y <= b[3] && pay(p.length) && holds(p, x, y)
}
/** The same for a place that is known to be in its box; with a `rim`, places that close to one of its points count as well. */
export function holds(p: Path, x: number, y: number, rim = 0): boolean {
  let hit = false
  const near = rim * rim
  for (let i = 0, u = p[p.length - 2]!, v = p[p.length - 1]!; i < p.length; i += 2) {
    const a = p[i]!, b = p[i + 1]!
    if ((a - x) * (a - x) + (b - y) * (b - y) < near) return true
    if (b > y !== v > y && x < ((u - a) * (y - b)) / (v - b) + a) hit = !hit
    u = a; v = b
  }
  return hit
}

/** Does this place lie on the outline of a shape, or that close to it? */
export function rims(q: Path, x: number, y: number, by: number): boolean {
  for (let i = 0, j = q.length - 2; i < q.length; j = i, i += 2) { const u = q[i]! - q[j]!, v = q[i + 1]! - q[j + 1]!, t = Math.min(1, Math.max(0, ((x - q[j]!) * u + (y - q[j + 1]!) * v) / (u * u + v * v || 1))); if ((q[j]! + u * t - x) ** 2 + (q[j + 1]! + v * t - y) ** 2 < by * by) return true }
  return false
}

/** The pieces of a line of which these points can be seen; a crumb is none. */
export function pieces(l: Line, hid: (point: number) => boolean): Line[] {
  const out: Line[] = [], n = l.pts.length / 2
  for (let i = 0, a = -1; i <= n; i++) {
    const see = i < n && !hid(i)
    if (see && a < 0) a = i
    if (!see && a >= 0) { if (i - a > 5) out.push(a === 0 && i === n ? l : { ...l, pts: l.pts.slice(a * 2, i * 2), from: l.from?.slice(a * 2, i * 2), press: l.press?.slice(a, i), closed: false }); a = -1 }
  }
  return out
}
/** How often an outline runs round a place. */
export const winds = (p: Path, x: number, y: number): number => { let w = 0; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) { const a = p[j + 1]! > y, b = p[i + 1]! > y; if (a !== b && x < p[j]! + ((p[i]! - p[j]!) * (y - p[j + 1]!)) / (p[i + 1]! - p[j + 1]!)) w += b ? 1 : -1 } return w }

type Box = readonly [number, number, number, number]
/** Shapes put away by place, in squares of 64 units: on a full sheet a line reaches three of two thousand and need not ask the rest. */
export class Shelf<T extends { b: Box }> {
  private readonly at: (number[] | undefined)[] = new Array(32 * 32).fill(undefined)
  private readonly seen: Uint32Array
  private readonly all: readonly T[]
  private turn = 0
  constructor(all: readonly T[]) {
    this.all = all; this.seen = new Uint32Array(all.length)
    for (let i = 0; i < all.length; i++) { const b = all[i]!.b, x1 = square(b[2]), y1 = square(b[3]); for (let y = square(b[1]); y <= y1; y++) for (let x = square(b[0]); x <= x1; x++) (this.at[y * 32 + x] ??= []).push(i) }
  }
  /** All that touch this box, each once, in their old order. */
  near(x0: number, y0: number, x1: number, y1: number): T[] {
    const hit: number[] = [], u1 = square(x1), v1 = square(y1); this.turn++
    for (let y = square(y0); y <= v1; y++) for (let x = square(x0); x <= u1; x++) for (const i of this.at[y * 32 + x] ?? []) if (this.seen[i] !== this.turn) { this.seen[i] = this.turn; const b = this.all[i]!.b; if (x1 >= b[0] && x0 <= b[2] && y1 >= b[1] && y0 <= b[3]) hit.push(i) }
    return hit.sort((p, q) => p - q).map((i) => this.all[i]!)
  }
  /** The last one put away whose box holds this place and which is the one we look for. */
  top(x: number, y: number, is: (t: T) => boolean): T | undefined {
    const a = this.at[square(y) * 32 + square(x)]
    if (a) for (let k = a.length - 1; k >= 0; k--) { const t = this.all[a[k]!]!, b = t.b; if (x >= b[0] && x <= b[2] && y >= b[1] && y <= b[3] && is(t)) return t }
    return undefined
  }
}
const square = (v: number) => Math.min(30, Math.max(0, Math.floor(v / 64) + 4))

/** The colour of a fill at a place. */
export function colorAt(f: Fill, x: number, y: number): RGB {
  if (!f.color2 || !f.grad) return f.color
  const [a, b, c, d] = f.grad, t = f.radial ? (Math.hypot(x - a, y - b) - c) / Math.max(1, d - c) : ((x - a) * (c - a) + (y - b) * (d - b)) / Math.max(1, (c - a) ** 2 + (d - b) ** 2)
  return mix(f.color, f.color2, Math.min(1, Math.max(0, t)))
}

/** All that may lie behind a line, put away by place; `floors` have no edges, and below them nothing shows. */
export interface Ground { fills: Fill[]; floors: number[]; shelf: Shelf<{ p: Path; j: number; b: Box }> }
export function groundOf(fills: Fill[]): Ground {
  const floors: number[] = [], shapes: { p: Path; j: number; b: Box }[] = []
  fills.forEach((f, j) => { if (f.mat === 15) return; if (!f.paths.length) floors.push(j); else for (const p of f.paths) shapes.push({ p, j, b: boxOf(p) }) })
  return { fills, floors, shelf: new Shelf(shapes) }
}
/** What lies at a place. */
export function under(g: Ground, x: number, y: number, pay = free): { color: RGB; object: number; mat: number } | null {
  const floor = g.floors.at(-1) ?? -1, j = (pay(20) ? g.shelf.top(x, y, (t) => t.j > floor && pay(t.p.length) && holds(t.p, x, y))?.j : undefined) ?? floor
  if (j < 0) return null
  const f = g.fills[j]!
  return { color: colorAt(f, x, y), object: f.object ?? -1, mat: f.mat }
}
/** What lies behind a line, sampled along it. Clouds may drift behind anything in a day sky. With an empty purse only the ground counts. */
export function behindLine(g: Ground, pts: Path, object: number, night: number, pay = free): RGB[] {
  const out: RGB[] = [], n = pts.length / 2, own = (j: number) => object >= 0 && g.fills[j]!.object === object, floor = g.floors.findLast((j) => !own(j)) ?? -1, rich = pay(20)
  let air = false
  for (let k = 0; k < 5; k++) {
    const i = Math.round((k / 4) * (n - 1)) * 2, x = pts[i]!, y = pts[i + 1]!, j = (rich ? g.shelf.top(x, y, (t) => t.j > floor && !own(t.j) && pay(t.p.length) && holds(t.p, x, y))?.j : undefined) ?? floor
    if (j < 0) continue
    const f = g.fills[j]!
    out.push(colorAt(f, x, y)); air ||= f.mat === 1 || f.mat === 2
  }
  if (air) out.push(hex(night > 0.5 ? '#8fb2c4' : '#dfe3d8'))
  return out
}

/**
 * One line, twisted like a rope: a dark bed keeps it whole, short fat dabs are laid along it one over the next, each turned
 * a little against the line, the pale ones toward the light. Dabs sit at fixed distances from where the line starts, so
 * nothing moves while the visitor is still drawing it.
 */
export function rope(out: number[], l: Rope, morph: number, seed: number) {
  const n = l.pts.length >> 1, from = l.from && morph < 1 ? l.from : null, P = new Float32Array(n * 2), S = new Float32Array(n), rnd = rng(seed)
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9
  for (let i = 0; i < n; i++) {
    const x = from ? from[i * 2]! + (l.pts[i * 2]! - from[i * 2]!) * morph : l.pts[i * 2]!, y = from ? from[i * 2 + 1]! + (l.pts[i * 2 + 1]! - from[i * 2 + 1]!) * morph : l.pts[i * 2 + 1]!
    P[i * 2] = x; P[i * 2 + 1] = y; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y)
    if (i) S[i] = S[i - 1]! + Math.hypot(x - P[i * 2 - 2]!, y - P[i * 2 - 1]!)
  }
  const run = n ? Math.min(MOST_INK, S[n - 1]!) : 0, w = x1 - x0, h = y1 - y0, { main, light, deep, edge, rim } = l.tubes, [sx, sy] = l.sun
  if (!n) return
  // thick enough to be his, thin enough that a wheel keeps its hole and a scribble its threads
  let R = l.girth ?? 11.5 + 0.7 * l.width
  if (l.closed) R = Math.min(R, 4 + 0.24 * Math.min(w, h))
  if (!l.girth) R *= 1 - 0.36 * Math.min(1, Math.max(0, (run / Math.max(20, Math.hypot(w, h)) - 4) / 8))
  // small letters are written with a small brush: everything about it is smaller
  const fine = l.girth ? Math.min(1, 0.25 + R / 15) : 1
  const push = (x: number, y: number, a: number, bend: number, len: number, wid: number, foot: readonly [number, number], dry: number, c: RGB, c2: RGB, height: number, soft: number) => out.push(x, y, a, bend, len, wid, foot[0] + Math.floor(rnd() * foot[1] * 0.999), dry, c[0], c[1], c[2], height, c2[0], c2[1], c2[2], soft, x, y, 0, rnd(), 0)
  if (run < 14) { // a dot is a knob of paint
    const x = (x0 + x1) / 2, y = (y0 + y1) / 2, r = R * 1.15
    const e = rim ? 0.2 : -0.16; push(x + sx * r * e, y + sy * r * e, 0.9, 0, r * 1.45, r * 1.25, Foot.dab, 0.02, edge, rim ? edge : deep, 0.7, 0.16)
    for (let i = 0; i < 3; i++) push(x + sx * i * 1.6, y + sy * i * 1.6, 0.6 + rnd(), 0, r * (1.25 - 0.22 * i), r * (1.0 - 0.18 * i), Foot.dab, 0.03, [deep, main, light][i]!, main, 1.5, 0.16)
    return
  }
  R = Math.min(R, 5 + 0.3 * run)
  let hint = 0
  const at = (s: number): [number, number, number] => {
    const q = Math.min(run, Math.max(0, s))
    while (hint > 0 && S[hint]! > q) hint--
    while (hint < n - 2 && S[hint + 1]! < q) hint++
    const t = (q - S[hint]!) / Math.max(1e-3, S[hint + 1]! - S[hint]!), i = hint * 2
    return [P[i]! + (P[i + 2]! - P[i]!) * t, P[i + 1]! + (P[i + 3]! - P[i + 1]!) * t, l.press ? l.press[hint]! : 1]
  }
  const chord = (a: number, b: number) => { const p = at(a), q = at(b); return Math.atan2(q[1] - p[1], q[0] - p[0]) }, wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))
  // he lifts the brush at a corner and starts again
  const cuts = [0]
  for (let s = 8; s < run - 6; s += 4) {
    const turn = (v: number) => Math.abs(wrap(chord(v, v + 9) - chord(v - 9, v)))
    if (turn(s) < 0.9 || s - cuts[cuts.length - 1]! < 10) continue
    let best = s
    for (let v = s + 2; v <= s + 12 && v < run - 4; v += 2) if (turn(v) > turn(best)) best = v
    cuts.push(best); s = best + 8
  }
  cuts.push(run)
  const lean = rnd() < 0.5 ? 1 : -1
  // each layer goes on along the whole line before the next: edge, bed, dabs
  for (let layer = 0; layer < 3; layer++) for (let c = 0; c + 1 < cuts.length; c++) {
    const a = cuts[c]!, b = cuts[c + 1]!, L = b - a, len = layer === 0 ? 27 * fine : layer === 1 ? 46 * fine : Math.min(rim ? 54 : 44, Math.max(17 * fine, R * (rim ? 2.1 : 1.72))), step = len * (layer === 0 ? 0.92 : layer === 1 ? 0.78 : 0.38), half = Math.min(len, L) * 0.36
    for (let s = a + half, last = false; !last; s += step * (0.88 + 0.24 * rnd())) {
      if (s >= b - half - step * 0.3) { s = Math.max(a + half, b - half); last = true }
      const [x, y, press] = at(s), u0 = Math.max(a, s - len * 0.42), u1 = Math.min(b, s + len * 0.42), ang = chord(u0, u1), nx = -Math.sin(ang), ny = Math.cos(ang), p0 = at(u0), p1 = at(u1), sag = (x - (p0[0] + p1[0]) / 2) * nx + (y - (p0[1] + p1[1]) / 2) * ny
      const T = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]), D = Math.min(len, T * 1.1 + R * 0.5) * (0.88 + 0.26 * rnd()), bend = (4 * sag) / Math.max(D, 8), wide = R * (0.62 + 0.38 * press), up = nx * sx + ny * sy
      if (layer === 0) { // on one side only, swelling where that side turns fully to the light or from it
        const k = Math.abs(up), side = up > 0 === !!rim ? 1 : -1, far = wide * (rim ? 0.6 : 0.52)
        if (k > 0.28) push(x + nx * side * far, y + ny * side * far, ang, bend, D * 1.12, (2.6 + 3.4 * k) * fine, rim ? Foot.bristle : Foot.line, 0.1, edge, rim ? mix(edge, light, 0.25) : mix(edge, deep, 0.3), 0.9, 0.2)
      } else if (layer === 1) push(x, y, ang, bend, D * 1.1, wide * 0.72, Foot.bristle, 0.03, deep, mix(deep, main, 0.5), 0.7, 0.18)
      else {
        const stray = rnd() < 0.2, off = (rnd() - 0.5) * wide * 0.46, lit = Math.sign(off) * up * Math.min(1, Math.abs(off) / (wide * 0.1)), pick = rnd() + 0.34 * lit, col = pick > 0.74 ? light : pick < 0.12 ? deep : main, next = pick > 0.5 ? light : main
        const free = Math.min(1, Math.min(s - a, b - s) / (len * 0.5)), v = jit(col, rnd, 0.035, 0.008)
        push(x + nx * off, y + ny * off, ang + (stray ? -0.3 : 1) * lean * (rim ? 0.5 : 1) * (0.12 + 0.2 * free) + (rnd() - 0.5) * (rim ? 0.18 : 0.26), bend * 0.8, D * (stray ? 1.25 : 1), wide * (0.42 + 0.26 * rnd()), rnd() < 0.62 ? Foot.butter : Foot.bristle, 0.03 + 0.12 * rnd(), v, mix(v, next, 0.55), 1.55, 0.17)
      }
    }
  }
}

/** Places along a line at a fixed pace from its start, so that a growing line keeps the ones it has. */
export function paces(p: Path, step: number, closed: boolean, most = 60_000): number[] {
  const out = [p[0]!, p[1]!], n = p.length / 2
  let need = step, x = p[0]!, y = p[1]!
  for (let i = 1; i < n + (closed ? 1 : 0) && out.length < most * 2; i++) {
    const u = p[(i % n) * 2]!, v = p[(i % n) * 2 + 1]!
    for (let d = Math.hypot(u - x, v - y); d >= need; d = Math.hypot(u - x, v - y)) { x += ((u - x) * need) / d; y += ((v - y) * need) / d; out.push(x, y); need = step }
    need -= Math.hypot(u - x, v - y); x = u; y = v
  }
  return out
}

export interface Ringed { pts: Path; closed: boolean; tubes: Tubes; gap: number }
/** Places 24 units apart that may carry light, and points that keep it off the lines; the first marks have the first claim. */
const MOST_PLACES = 4000, MOST_POINTS = 3000
/**
 * In his night a mark gives light: pale dashes in the air beside it, the dark showing between. They must not add up to an
 * outline, so the light comes and goes along the mark, is strongest where the mark faces the light, and sinks into the sky
 * from ring to ring.
 */
export function aura(d: Dabs, marks: Ringed[], air: RGB, sun: readonly [number, number]) {
  const cell = 60, grid = new Map<number, number[]>(), taken = new Set<number>()
  let kept = 0, walk = 60_000, places = MOST_PLACES
  for (const m of marks) {
    const p = paces(m.pts, 13, m.closed, walk)
    if ((walk -= p.length / 2) <= 0) break
    for (let i = 0; i < p.length; i += 2) {
      // where a crowd of lines lies on top of one another, one point in every 5 units speaks for all
      if (kept > MOST_POINTS) { const s = Math.floor(p[i]! / 5) * 1000 + Math.floor(p[i + 1]! / 5); if (taken.has(s)) continue; taken.add(s) }
      const k = Math.floor(p[i]! / cell) * 1000 + Math.floor(p[i + 1]! / cell), g = grid.get(k); kept++; if (g) g.push(p[i]!, p[i + 1]!); else grid.set(k, [p[i]!, p[i + 1]!])
    }
  }
  const clear = (x: number, y: number, r: number) => { const u = Math.floor(x / cell), v = Math.floor(y / cell); for (let a = u - 1; a <= u + 1; a++) for (let b = v - 1; b <= v + 1; b++) { const g = grid.get(a * 1000 + b); if (g) for (let i = 0; i < g.length; i += 2) if ((g[i]! - x) ** 2 + (g[i + 1]! - y) ** 2 < r * r) return false } return true }
  const sunk = (k: number, ...c: string[]) => c.map((h) => mix(hex(h), air, k)), rings = [sunk(0.22, '#f3e6a0', '#e6dc98', '#d3dca0', '#cfdcb0'), sunk(0.34, '#d3dca0', '#b9d6b6', '#a9cfc6', '#c3d4e6'), sunk(0.5, '#a9cfc6', '#8fb8de', '#c3d4e6')]
  for (const m of marks) {
    if (places < 2 || d.full) break
    const p = paces(m.pts, 24, m.closed, places), n = Math.min(places, p.length / 2)
    if (n < 2) continue
    places -= n
    const seed = Math.round(p[0]!) * 131 + Math.round(p[1]!) * 7, own = rng(seed), [u, v] = [own() * 6.28, own() * 6.28]
    for (let i = 0; i < n; i++) for (const side of [-1, 1]) {
      const a = Math.max(0, i - 1) * 2, b = Math.min(n - 1, i + 1) * 2, ang = Math.atan2(p[b + 1]! - p[a + 1]!, p[b]! - p[a]!), nx = -Math.sin(ang) * side, ny = Math.cos(ang) * side
      const tide = 0.5 + 0.27 * Math.sin(i * 0.62 + u + side) + 0.23 * Math.sin(i * 0.27 + v - side), lit = tide * 0.75 + 0.42 * (nx * sun[0] + ny * sun[1]), glow = Math.min(1, Math.max(0, (lit - 0.16) / 0.55))
      for (let k = 0; k < 3; k++) {
        const r = (d.rnd = rng(seed + i * 6 + k * 2 + side)), keep = r() < (0.78 - 0.16 * k) * glow, q = m.gap + 12 + 13 * k + (r() - 0.5) * (10 + 5 * k), slide = (r() - 0.5) * 30
        const x = p[i * 2]! + nx * q + Math.cos(ang) * slide, y = p[i * 2 + 1]! + ny * q + Math.sin(ang) * slide, c = rings[k]!, size = 0.5 + 0.95 * r() * r() + 0.35 * glow
        if (!keep || !clear(x, y, q - 5)) continue
        const tone = jit(mix(c[Math.floor(r() * c.length * 0.999)]!, air, 0.4 * (1 - glow)), r, 0.03, 0.01)
        d.add({ x, y, angle: ang + (r() - 0.5) * 0.4, bend: (r() - 0.5) * 0.3, len: (28 + 3 * k) * size, wid: (7.4 - 0.5 * k) * (0.6 + 0.6 * r()), foot: r() < 0.35 ? Foot.butter : Foot.bristle, dry: 0.08 + 0.34 * r() * r(), color: tone, color2: mix(tone, air, 0.3), height: 1.2 - 0.2 * k, soft: 0.22 + 0.24 * r(), spin: [x, y, 1e-6], on: On.air })
      }
    }
  }
}
