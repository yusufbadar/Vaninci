/**
 * Bodies. A stick figure says how somebody stands and what their arms do; this gives them the rest: limbs whose
 * edges are made of muscles that overlap, hands with fingers, feet that carry weight, a belted tunic or a gown.
 * Lengths are shares of the whole height, measured on the man in the circle and the square.
 */
import { path } from '../../shapes.ts'
import type { Path } from '../../types.ts'
import { along, clamp, curveAt, drift, ease, hash, lerp, type Nib, on, RAD, trace, unit } from './hand.ts'
import type { Stage } from './head.ts'
import type { Vec } from './nature.ts'
import { GALL, type Ink, Mask } from './quill.ts'
import { model, Relief } from './relief.ts'
import { seen, share } from './robes.ts'

export type P2 = [number, number]

/** A limb of two bones: half widths at even stations from joint to joint to joint, in thousandths of the height. */
interface Shape { up: readonly number[]; low: readonly number[]; /** where one muscle ends and the next comes out from under it */ arcsUp: readonly P2[]; arcsLow: readonly P2[] }
const ARM: Shape = {
  up: [26, 33, 35, 32, 26, 24.5, 25, 23, 19.5, 22, 27, 28.5, 26, 22, 18.5, 17, 16.5], low: [20, 23, 25.5, 27, 26.5, 25, 23, 21.5, 20, 23, 27, 28, 26, 22.5, 19, 17, 16.5],
  arcsUp: [[0, 0.53], [0.44, 1.0], [0.95, 1.62], [1.52, 2]], arcsLow: [[0.12, 0.66], [0.58, 1.04], [0.98, 1.66], [1.56, 2]],
}
const LEG: Shape = {
  up: [50, 55, 56, 54, 50, 45, 39, 34, 31.5, 31, 35, 38, 37, 31, 23.5, 18, 17], low: [42, 48, 49, 46, 41, 36.5, 35.5, 35.5, 30, 28.5, 32, 36.5, 36, 29, 21, 17, 18.5],
  arcsUp: [[0, 0.62], [0.52, 0.97], [0.92, 1.14], [1.06, 1.76], [1.66, 2]], arcsLow: [[0.02, 0.72], [0.62, 1.0], [0.95, 1.12], [1.05, 1.7], [1.6, 2]],
}

export class Limb {
  readonly x: number[] = []
  readonly y: number[] = []
  readonly nx: number[] = []
  readonly ny: number[] = []
  static readonly N = 40
  readonly shape: Shape
  readonly k: number
  /** `turn` is +1 when the "up" side lies to the left of the way from the body outward */
  constructor(a: P2, b: P2, c: P2, shape: Shape, k: number, turn: number) {
    this.shape = shape; this.k = k
    const soft = 0.24, pt = (s: number): P2 => {
      // the joint is rounded over a quarter of each bone
      if (s < 1 - soft) return [lerp(a[0], b[0], s), lerp(a[1], b[1], s)]
      if (s > 1 + soft) return [lerp(b[0], c[0], s - 1), lerp(b[1], c[1], s - 1)]
      const t = (s - 1 + soft) / (2 * soft), p: P2 = [lerp(a[0], b[0], 1 - soft), lerp(a[1], b[1], 1 - soft)], q: P2 = [lerp(b[0], c[0], soft), lerp(b[1], c[1], soft)]
      return [(1 - t) ** 2 * p[0] + 2 * t * (1 - t) * b[0] + t * t * q[0], (1 - t) ** 2 * p[1] + 2 * t * (1 - t) * b[1] + t * t * q[1]]
    }
    for (let i = 0; i <= Limb.N; i++) {
      const s = (i / Limb.N) * 2, [x, y] = pt(s), [x0, y0] = pt(Math.max(0, s - 0.03)), [x1, y1] = pt(Math.min(2, s + 0.03)), m = Math.hypot(x1 - x0, y1 - y0) || 1
      this.x.push(x); this.y.push(y); this.nx.push((turn * (y1 - y0)) / m); this.ny.push((-turn * (x1 - x0)) / m)
    }
  }
  /** A point beside the bone: side +1 the "up" edge, -1 the "low" one, 0 the bone; `add` moves it outward. */
  at(s: number, side: number, add = 0): P2 {
    const q = clamp(s / 2) * Limb.N, i = Math.min(Limb.N - 1, Math.floor(q)), f = q - i, w = side ? Math.abs(side) * smooth(side > 0 ? this.shape.up : this.shape.low, s / 2) * this.k + add : 0, e = Math.sign(side)
    return [lerp(this.x[i]!, this.x[i + 1]!, f) + lerp(this.nx[i]!, this.nx[i + 1]!, f) * w * e, lerp(this.y[i]!, this.y[i + 1]!, f) + lerp(this.ny[i]!, this.ny[i + 1]!, f) * w * e]
  }
  outline(s0 = 0, s1 = 2, add = 0): Path {
    const o: number[] = [], n = 26
    for (let i = 0; i <= n; i++) o.push(...this.at(lerp(s0, s1, i / n), 1, add))
    for (let i = n; i >= 0; i--) o.push(...this.at(lerp(s0, s1, i / n), -1, add))
    return path(o)
  }
  /** direction from the body outward at s */
  way(s: number): P2 { const [x0, y0] = this.at(s - 0.06, 0), [x1, y1] = this.at(s + 0.06, 0), m = Math.hypot(x1 - x0, y1 - y0) || 1; return [(x1 - x0) / m, (y1 - y0) / m] }
}
/** Widths read from a list through a smooth curve, so that a muscle swells instead of stepping. */
function smooth(w: readonly number[], t: number): number {
  const n = w.length, q = clamp(t) * (n - 1), i = Math.min(n - 2, Math.floor(q)), f = q - i, a = w[Math.max(0, i - 1)]!, b = w[i]!, c = w[i + 1]!, d = w[Math.min(n - 1, i + 2)]!
  return 0.5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f * f + (3 * b - a - 3 * c + d) * f * f * f)
}

export const arm = (a: P2, b: P2, c: P2, T: number, turn: number) => new Limb(a, b, c, ARM, T / 1000, turn)
export const leg = (a: P2, b: P2, c: P2, T: number, turn: number) => new Limb(a, b, c, LEG, T / 1000, turn)

/** `over`: what lies on top of the lines */
export interface Line { over?: readonly Path[]; w: number; load: number; mask: number; seed: number; light: Vec; ink: Ink; /** 1 as firm as can be .. 0.3 a second thought */ sure: number }
const nibOf = (l: Line, w: number, load: number, n: number): Nib => ({ w: l.w * w * lerp(0.62, 1, l.sure), load: load * l.sure, color: GALL, mask: l.mask, seed: hash(l.seed, n) })

/** As `trace`, but nothing is drawn where something lies on top. */
function cover(l: Line, p: number[], nib: Nib, press: readonly number[], step = 4) { for (const q of seen(p, l.over ?? [])) trace(l.ink, q.p, nib, share(press, q.from, q.to), step) }

/** The edges of a limb, muscle by muscle, each stroke tucked under the next; heavy away from the light. */
export function limbLines(l: Line, m: Limb, from = 0, to = 2) {
  for (const side of [1, -1]) for (const [i, [a, b]] of (side > 0 ? m.shape.arcsUp : m.shape.arcsLow).entries()) {
    const s0 = Math.max(a, from), s1 = Math.min(b, to)
    if (s1 - s0 < 0.08) continue
    const p: number[] = [], n = 9, tuck = 5.5 * m.k
    for (let j = 0; j <= n; j++) { const t = j / n, s = lerp(s0, s1, t); p.push(...m.at(s, side, -tuck * ((s1 === b && b < 2 ? ease(0.78, 1, t) : 0) + (s0 === a && i ? 0.8 * ease(0.2, 0, t) : 0)))) }
    const [mx, my] = m.at((s0 + s1) / 2, side), [cx, cy] = m.at((s0 + s1) / 2, 0), d = Math.hypot(mx - cx, my - cy) || 1, lit = ((mx - cx) * l.light[0] + (my - cy) * l.light[1]) / d, k = lit > 0 ? 1 - 0.36 * lit : 1 - 0.42 * lit
    cover(l, p, nibOf(l, 0.92 * k, 1.95 * (1 - 0.18 * Math.max(0, lit)), i * 2 + side + 3), [0.55, 1.05, 1, 1.12, 0.62], 4.5)
    // here and there he went over it again, a little beside
    if (l.sure > 0.8 && m.k > 0.3 && unit(l.seed, i, side, 5) < 0.5) trace(l.ink, p.map((v, j) => v + (j % 2 ? 0.8 : 1.1) * (unit(l.seed, i, side) < 0.5 ? 1 : -1) * 1.5), nibOf(l, 0.4, 0.75, 40 + i * 2 + side), [0.1, 0.8, 0.5, 0.1], 5, 2)
  }
}

/** The few lines inside: where a muscle passes over another, the kneecap, the shin. */
export function armMarks(l: Line, m: Limb) {
  const go = (list: readonly (readonly [number, number])[], w: number, load: number, n: number, press: number[]) => cover(l, list.flatMap(([s, e]) => m.at(s, e)), nibOf(l, w, load, 60 + n), press, 3)
  go([[0.5, 0.96], [0.56, 0.5], [0.5, 0.1], [0.36, -0.25]], 0.5, 1.1, 0, [1, 0.6, 0.3, 0.05])
  go([[0.62, -0.35], [0.8, -0.3], [0.97, 0.12]], 0.45, 0.95, 1, [0.05, 0.6, 0.6])
  go([[0.98, 0.9], [1.03, 0.45], [1.0, 0.05]], 0.5, 1.2, 2, [1, 0.7, 0.1])
  go([[1.04, -0.15], [1.2, 0.1], [1.42, 0.3], [1.66, 0.35]], 0.42, 0.9, 3, [0.6, 0.6, 0.4, 0.05])
  go([[1.93, -0.55], [1.95, 0], [1.93, 0.5]], 0.4, 1.0, 4, [0.2, 0.8, 0.1])
}
export function legMarks(l: Line, m: Limb, hem: number) {
  const go = (list: readonly (readonly [number, number])[], w: number, load: number, n: number, press: number[]) => { if (list[0]![0] > hem) cover(l, list.flatMap(([s, e]) => m.at(s, e)), nibOf(l, w, load, 80 + n), press, 3) }
  // the drop-shaped muscle above the knee, the cap, the two small pads under it, the edge of the shin, the calf behind
  go([[0.66, -0.15], [0.8, -0.32], [0.9, -0.62], [0.96, -0.74]], 0.46, 1.0, 0, [0.05, 0.6, 0.9, 0.5])
  go([[0.72, 0.45], [0.84, 0.42], [0.93, 0.55]], 0.42, 0.9, 1, [0.05, 0.7, 0.4])
  go([[0.93, -0.38], [0.9, 0.02], [0.94, 0.44], [1.01, 0.5]], 0.48, 1.15, 2, [0.4, 0.6, 0.9, 0.3])
  go([[1.0, -0.5], [1.045, -0.28], [1.05, 0.02], [1.03, 0.3]], 0.55, 1.35, 3, [0.4, 1, 0.8, 0.2])
  go([[1.09, -0.2], [1.115, 0.05], [1.1, 0.24]], 0.42, 1.0, 4, [0.3, 0.9, 0.2])
  go([[1.14, 0.12], [1.35, 0.02], [1.6, -0.08], [1.84, -0.12]], 0.44, 0.95, 5, [0.5, 0.7, 0.5, 0.05])
  go([[1.18, -0.6], [1.38, -0.52], [1.56, -0.66]], 0.4, 0.85, 6, [0.05, 0.7, 0.2])
  go([[1.9, 0.75], [1.94, 0.42], [1.985, 0.6]], 0.45, 1.2, 7, [0.3, 0.9, 0.3])
}

/* ------------------------------------------------------------------ hands and feet */

/** base along and across, lean in degrees, length, half width: index, middle, ring, little; in lengths of the hand */
const FINGERS = [[0.50, 0.128, 6, 0.41, 0.043], [0.53, 0.043, 1, 0.47, 0.045], [0.515, -0.043, -4, 0.43, 0.043], [0.465, -0.122, -11, 0.34, 0.037]] as const
export interface Hand { palm: Path; fingers: { l: number[]; tip: Path }[]; at: (u: number, v: number) => P2; size: number }

/** An open hand, seen from the palm: `d` the way it points, `thumb` +1 when the thumb lies to the left of that way. */
export function hand([x, y]: P2, [dx, dy]: P2, size: number, thumb: number, seed: number, curl = 1, /** 1 the fingers stand apart .. 0 they lie together, as in a hand that does nothing */ spread = 1): Hand {
  const at = (u: number, v: number): P2 => [x + (dx * u + dy * v * thumb) * size, y + (dy * u - dx * v * thumb) * size], fingers: Hand['fingers'] = []
  const digit = (u0: number, v0: number, a0: number, len: number, w: number, bend: number) => {
    // three bones, each bent a little more than the last
    const spine: P2[] = [[u0, v0]]
    let a = a0 * RAD, u = u0, v = v0
    for (const [i, part] of [0.46, 0.3, 0.24].entries()) { for (let j = 0; j < 2; j++) { u += (Math.cos(a) * len * part) / 2; v += (Math.sin(a) * len * part) / 2; spine.push([u, v]) } a += bend * RAD * (i + 1) * 0.6 }
    const L: number[] = [], R: number[] = [], n = spine.length
    for (let i = 0; i < n; i++) { const p = spine[Math.max(0, i - 1)]!, q = spine[Math.min(n - 1, i + 1)]!, m = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, nx = -(q[1] - p[1]) / m, ny = (q[0] - p[0]) / m, k = w * (i === n - 1 ? 0.62 : i % 2 ? 0.93 : 1.02); L.push(...at(spine[i]![0] + nx * k, spine[i]![1] + ny * k)); R.unshift(...at(spine[i]![0] - nx * k, spine[i]![1] - ny * k)) }
    const e = spine[n - 1]!, b = spine[n - 2]!, m = Math.hypot(e[0] - b[0], e[1] - b[1]) || 1, end = at(e[0] + ((e[0] - b[0]) / m) * w * 0.72, e[1] + ((e[1] - b[1]) / m) * w * 0.72), l = [...L, ...end, ...R]
    fingers.push({ l, tip: path(l) })
  }
  for (const [i, [u, v, a, len, w]] of FINGERS.entries()) digit(u - 0.06, v, a * lerp(0.35, 1, spread) + (unit(seed, i) - 0.5) * lerp(3, 7, spread), len + 0.06, w, -5 * curl * (0.6 + 0.8 * unit(seed, i, 2)) - (i === 3 ? 3 : 0))
  digit(0.17, 0.12, lerp(15, 40, spread), 0.43, 0.055, lerp(-2, -9, spread))
  const palm = path([0, -0.155, 0.1, -0.175, 0.24, -0.198, 0.38, -0.186, 0.49, -0.165, 0.55, -0.05, 0.56, 0.05, 0.53, 0.17, 0.42, 0.185, 0.33, 0.2, 0.2, 0.225, 0.1, 0.18, 0, 0.155].flatMap((_, i, p) => (i % 2 ? [] : at(p[i]!, p[i + 1]!))))
  return { palm, fingers, at, size }
}
export function handLines(l: Line, h: Hand) {
  const go = (uv: number[], w: number, load: number, n: number, press: number[]) => trace(l.ink, uv.flatMap((_, i) => (i % 2 ? [] : h.at(uv[i]!, uv[i + 1]!))), nibOf(l, w, load, 120 + n), press, 2.2)
  for (const [i, f] of h.fingers.entries()) trace(l.ink, f.l, nibOf(l, 0.62, 1.7, 140 + i), [0.35, 0.8, 0.7, 1.1, 1.0, 0.8, 0.6], 2.2, 0.7)
  go([0, -0.16, 0.1, -0.178, 0.24, -0.2, 0.38, -0.188, 0.47, -0.17], 0.8, 1.8, 0, [0.6, 1.1, 1, 0.5]); go([0, 0.158, 0.08, 0.172, 0.18, 0.205], 0.62, 1.5, 1, [0.6, 0.9, 0.7])
  go([0.42, 0.2, 0.45, 0.165, 0.5, 0.172], 0.5, 1.4, 2, [0.5, 1, 0.4])
  if (h.size < 24) return
  // the ball of the thumb and the two creases, dark in the hollow
  go([0.45, 0.1, 0.32, 0.075, 0.2, 0.0, 0.08, -0.03], 0.46, 1.25, 3, [0.4, 1, 0.8, 0.1]); go([0.47, 0.13, 0.43, 0.02, 0.4, -0.1, 0.36, -0.17], 0.4, 1.0, 4, [0.1, 0.7, 0.8, 0.2])
  for (let i = 0; i < 7; i++) { const t = i / 6; go([0.2 + 0.2 * t, -0.02 + 0.03 * t, 0.26 + 0.17 * t, -0.09 + 0.01 * t], 0.4, 1.25 - 0.4 * t, 6 + i, [1, 0.2]) }
}

export interface Foot { shape: Path; line: number[][]; at: (u: number, v: number) => P2; size: number; side: boolean }
/** A foot under an ankle: from the side, pointing to `way`, or from the front when `way` is 0. */
export function foot([x, y]: P2, sole: number, way: number, T: number): Foot {
  const size = T * (way ? 0.142 : 0.07), drop = sole - y
  if (way) {
    const at = (u: number, v: number): P2 => [x + way * u * size, y + v * drop], top = [0.115, -0.9, 0.15, -0.35, 0.3, 0.02, 0.5, 0.36, 0.66, 0.5, 0.8, 0.5, 0.88, 0.62], toe = [0.88, 0.62, 0.93, 0.76, 0.9, 0.93, 0.82, 1.0], under = [0.82, 1.0, 0.68, 0.98, 0.52, 0.86, 0.32, 0.86, 0.16, 0.98, 0.0, 1.0], heel = [0.0, 1.0, -0.13, 0.94, -0.17, 0.68, -0.125, 0.3, -0.1, -0.3, -0.115, -0.9]
    const map = (p: number[]) => p.flatMap((_, i) => (i % 2 ? [] : at(p[i]!, p[i + 1]!)))
    return { shape: path(map([...top, ...toe.slice(2), ...under.slice(2), ...heel.slice(2)])), line: [map(top), map(toe), map(under), map(heel)], at, size, side: true }
  }
  const at = (u: number, v: number): P2 => [x + u * size, y + v * drop], out = [-0.26, -0.7, -0.27, -0.1, -0.38, 0.35, -0.5, 0.72, -0.47, 0.95], inn = [0.26, -0.7, 0.29, -0.1, 0.32, 0.35, 0.4, 0.7, 0.42, 0.97], map = (p: number[]) => p.flatMap((_, i) => (i % 2 ? [] : at(p[i]!, p[i + 1]!)))
  return { shape: path(map([...out, -0.2, 1.04, 0.15, 1.06, ...inn.flatMap((_, i) => (i % 2 ? [] : [inn[inn.length - 2 - i]!, inn[inn.length - 1 - i]!]))])), line: [map(out), map(inn)], at, size, side: false }
}
export function footLines(l: Line, f: Foot) {
  const go = (uv: number[], w: number, load: number, n: number, press: number[]) => cover(l, uv.flatMap((_, i) => (i % 2 ? [] : f.at(uv[i]!, uv[i + 1]!))), nibOf(l, w, load, 180 + n), press, 2)
  if (f.side) {
    cover(l, f.line[0]!, nibOf(l, 0.72, 1.6, 170), [0.4, 0.8, 0.8, 0.9, 0.6], 3); cover(l, f.line[1]!, nibOf(l, 0.7, 1.9, 171), [0.7, 1, 1.1, 0.8], 2)
    cover(l, f.line[2]!, nibOf(l, 0.95, 2.0, 172), [0.9, 1.2, 0.8, 0.8, 1.2, 1], 3); cover(l, f.line[3]!, nibOf(l, 0.8, 1.8, 173), [1.1, 1, 0.9, 0.7, 0.4], 3)
    // the smaller toes lie behind the great one; the ankle bone
    for (let i = 0; i < 3; i++) go([0.80 - i * 0.055, 0.5 - i * 0.05, 0.86 - i * 0.055, 0.46 - i * 0.05, 0.9 - i * 0.055, 0.58 - i * 0.03], 0.5, 1.4, i, [0.5, 1, 0.4])
    go([0.84, 0.72, 0.89, 0.7, 0.91, 0.78], 0.4, 1.2, 4, [0.6, 0.9, 0.3]); go([0.7, 0.72, 0.78, 0.68, 0.84, 0.8], 0.42, 1.1, 5, [0.1, 0.8, 0.4])
    go([-0.045, 0.1, 0.0, -0.1, 0.045, 0.08], 0.5, 1.2, 6, [0.3, 1, 0.2]); go([0.22, 0.2, 0.36, 0.45, 0.5, 0.58], 0.36, 0.8, 7, [0.1, 0.7, 0.1])
    return
  }
  cover(l, f.line[0]!, nibOf(l, 0.85, 1.8, 170), [0.5, 0.8, 1, 1.1, 0.7], 3); cover(l, f.line[1]!, nibOf(l, 0.8, 1.7, 171), [0.5, 0.7, 1, 1, 0.7], 3)
  const toes = [-0.42, -0.27, -0.11, 0.07, 0.29], w = [0.085, 0.085, 0.09, 0.095, 0.14], big = f.line[0]![0]! < f.line[1]![0]! ? 1 : -1
  for (let i = 0; i < 5; i++) { const u = toes[i]! * big, r = w[i]! , v = 0.93 + 0.05 * Math.sin((i / 4) * 3) + (i === 4 ? 0.03 : 0); go([u - r, v - 0.16, u - r * 0.7, v + 0.08, u, v + 0.13, u + r * 0.7, v + 0.08, u + r, v - 0.16], 0.72, 1.9, 10 + i, [0.4, 1, 1.2, 1, 0.4]) }
  for (let i = 0; i < 3; i++) go([(-0.25 + 0.2 * i) * big, 0.68, (-0.18 + 0.15 * i) * big, 0.3, (-0.12 + 0.1 * i) * big, 0.05], 0.34, 0.85, 20 + i, [0.6, 0.6, 0.05])
}

/* ------------------------------------------------------------------ cloth */

export interface Tunic { body: Path; /** half width and height of the hem, its middle */ hem: (t: number) => P2; belt: P2; neck: P2; wide: number; edge: { l: number[]; r: number[] } }
/** A tunic from shoulders to hem, drawn in at the waist. `n` pit of the neck, `p` middle of the hips, T the height, `to` how far down it hangs. */
export function tunic(n: P2, p: P2, T: number, to: number, flare: number): Tunic {
  const down = (h: number): P2 => { const t = h / 0.315; return [lerp(n[0], p[0], t), n[1] + h * T] }, out = (h: number, w: number, e: number): P2 => { const [x, y] = down(h); return [x + e * w * T, y] }
  const L = to, side = (e: number) => [out(-0.012, 0.036, e), out(0.004, 0.07, e), out(0.022, 0.108, e), out(0.07, 0.096, e), out(0.115, 0.086, e), out(0.17, 0.074, e), out(0.205, 0.068, e), out(0.235, 0.08, e), out(0.29, lerp(0.092, flare, 0.25), e), out(lerp(0.29, L, 0.5), lerp(0.1, flare, 0.62), e), out(L, flare, e)].flat()
  const l = side(-1), r = side(1), hem = (t: number): P2 => { const [x, y] = down(L), u = t * 2 - 1; return [x + u * flare * T, y + (0.016 * (1 - u * u) + 0.006 * Math.sin(t * 27 + 1)) * T] }
  const o: number[] = [...smoothLine(l, 4)], back = smoothLine(r, 4)
  for (let i = 1; i < 16; i++) o.push(...hem(i / 16))
  for (let i = back.length - 2; i >= 0; i -= 2) o.push(back[i]!, back[i + 1]!)
  o.push(...out(0.012, 0.016, 1), ...out(0.018, 0, 1), ...out(0.012, 0.016, -1))
  return { body: path(o), hem, belt: down(0.205), neck: n, wide: 0.068 * T, edge: { l, r } }
}
function smoothLine(p: number[], per: number): number[] { const o: number[] = [], n = (p.length / 2 - 1) * per; for (let i = 0; i <= n; i++) { curveAt(p, i / n); o.push(on.x, on.y) } return o }

export function tunicLines(l: Line, t: Tunic, T: number, girl: boolean) {
  const k = T / 1000, many = T > 220 ? 1 : 0.6, dark = l.light[0] < 0 ? 1 : -1
  for (const [e, p] of [[-1, t.edge.l], [1, t.edge.r]] as const) {
    const up = p.slice(0, 14), low = p.slice(12), far = e === dark
    cover(l, up, nibOf(l, far ? 1 : 0.75, far ? 1.95 : 1.6, e + 1), [0.4, 0.8, 1, 0.9, 1.1], 4); cover(l, low, nibOf(l, far ? 1.05 : 0.78, far ? 2 : 1.6, e + 5), [1.1, 0.9, 1, 0.9, 0.7], 5)
  }
  const [bx, by] = t.belt, n = t.neck
  // the round of the neck, the cord at the waist and its loose end
  cover(l, [n[0] - 36 * k, n[1] - 12 * k, n[0] - 18 * k, n[1] + 12 * k, n[0], n[1] + 18 * k, n[0] + 18 * k, n[1] + 12 * k, n[0] + 36 * k, n[1] - 12 * k], nibOf(l, 0.7, 1.7, 10), [0.6, 1, 0.8, 1, 0.6], 3)
  for (const v of [-5, 6]) cover(l, [bx - t.wide * 1.02, by + (v - 2) * k, bx, by + (v + 7) * k, bx + t.wide * 1.02, by + (v - 2) * k], nibOf(l, 0.62, 1.6, 12 + v), [0.8, 1, 0.9], 4)
  if (T > 200) for (const [i, e] of [-1, 1].entries()) cover(l, [bx + 8 * k, by + 10 * k, bx + (10 + e * 6) * k, by + 34 * k, bx + (12 + e * 12) * k, by + (62 + 10 * i) * k], nibOf(l, 0.55, 1.4, 20 + i), [0.9, 0.8, 0.5], 3)
  /* folds: they gather where something holds the cloth, and spread where nothing does */
  const above = Math.round(11 * many), below = Math.round((girl ? 17 : 14) * many)
  for (let i = 0; i < above; i++) {
    const u = lerp(-0.9, 0.9, (i + 0.5 * unit(l.seed, i, 1)) / above), h = (45 + 85 * unit(l.seed, i, 2)) * k * (1 - 0.35 * Math.abs(u)), x = bx + u * t.wide
    cover(l, [x, by - 6 * k, x + u * 7 * k + (unit(l.seed, i, 3) - 0.5) * 8 * k, by - 6 * k - h * 0.5, x + u * 20 * k, by - 6 * k - h], nibOf(l, 0.55, 1.35, 30 + i), [1.2, 0.7, 0.05], 3.4)
  }
  for (const e of [-1, 1]) for (let i = 0; i < 3 * many; i++) cover(l, [n[0] + e * (92 - i * 9) * k, n[1] + (22 - i * 4) * k, n[0] + e * (62 - i * 12) * k, n[1] + (62 + i * 6) * k, n[0] + e * (30 - i * 10) * k, n[1] + (92 + i * 20) * k], nibOf(l, 0.42, 1.0, 60 + i + e * 5), [0.7, 0.8, 0.05], 3.4)
  for (let i = 0; i < below; i++) {
    const f = (i + 0.5 + 0.4 * (unit(l.seed, i, 4) - 0.5)) / below, [hx, hy] = t.hem(f), u = f * 2 - 1, x = bx + u * t.wide * 1.04, stop = i % 3 === 1 ? 0.55 + 0.25 * unit(l.seed, i, 5) : 1, y0 = by + 9 * k, bow = (unit(l.seed, i, 6) - 0.5) * 16 * k, deep = u * dark > 0.1 ? 1.2 : 0.9
    const q = (v: number): P2 => [lerp(x, hx, v ** 1.25) + bow * Math.sin(Math.PI * v), lerp(y0, hy, v)]
    cover(l, [...q(0), ...q(stop * 0.33), ...q(stop * 0.66), ...q(stop)], nibOf(l, 0.62 * deep, 1.4 * deep, 80 + i), stop < 1 ? [1.1, 0.8, 0.5, 0.05] : [1.1, 0.6, 0.7, 1.05], 4.2)
    // the shaded side of a fold: short strokes that leave it
    if (T > 260 && deep > 1) for (let j = 0; j < 9; j++) { const v = lerp(0.12, 0.94, j / 8) * stop, [ax, ay] = q(v), w = (6 + 9 * drift(j / 2, l.seed + i)) * k * 1.6; cover(l, [ax, ay, ax + w * 0.79, ay + w * 0.62], nibOf(l, 0.42, 1.05, 200 + i * 10 + j), [0.9, 0.1], 3) }
  }
  const hem: number[] = []
  for (let i = 0; i <= 22; i++) hem.push(...t.hem(i / 22))
  cover(l, hem, nibOf(l, 0.8, 1.8, 14), [0.8, 1.2, 0.7, 1.1, 0.8, 1.2, 0.9], 3.4)
}

/* ------------------------------------------------------------------ round the figure */

/** Strokes that leave the body on the side away from the light and fill the gaps between its limbs. */
export function fringe(ink: Ink, bodies: Path[], o: { reach: number; pitch: number; w: number; seed: number; light: Vec; mask: number; tilt: number }) {
  const rows = new Map<number, [number, number][]>()
  for (const p of bodies) {
    const own = new Map<number, number[]>()
    for (let i = 0, n = p.length; i < n; i += 2) { const j = (i + 2) % n, a = p[i + 1]! - p[i]! * o.tilt, b = p[j + 1]! - p[j]! * o.tilt; for (let k = Math.ceil(Math.min(a, b) / o.pitch); k * o.pitch < Math.max(a, b); k++) { const x = p[i]! + ((p[j]! - p[i]!) * (k * o.pitch - a)) / (b - a); if (!own.has(k)) own.set(k, []); own.get(k)!.push(x) } }
    for (const [k, xs] of own) { xs.sort((a, b) => a - b); if (!rows.has(k)) rows.set(k, []); const r = rows.get(k)!; for (let i = 0; i + 1 < xs.length; i += 2) r.push([xs[i]!, xs[i + 1]!]) }
  }
  for (const [k, list] of rows) {
    list.sort((a, b) => a[0] - b[0])
    const spans: [number, number][] = []
    for (const s of list) { const l = spans[spans.length - 1]; if (l && s[0] < l[1] + 5) l[1] = Math.max(l[1], s[1]); else spans.push([...s]) }
    const y = (x: number) => k * o.pitch + x * o.tilt, u = (n: number, i: number) => unit(o.seed, k, n, i)
    for (let i = 0; i <= spans.length; i++) {
      const a = i ? spans[i - 1]![1] : -Infinity, b = i < spans.length ? spans[i]![0] : Infinity, gap = b - a
      const lay = (x0: number, x1: number, dark: number, n: number) => { if (Math.abs(x1 - x0) < 5) return; ink.hatch(x0, y(x0) + (u(1, n) - 0.5) * 1.6, x1, y(x1) + (u(2, n) - 0.5) * 2.6, dark, 0.04, 0, 0, hash(k, i, n, o.seed) % 65521, GALL, o.mask, o.w * (0.8 + 0.4 * u(3, n))) }
      const long = (n: number) => o.reach * (0.5 + 0.75 * drift(k / 5, o.seed + i * 7 + n) + 0.25 * u(4, n)), shade = o.light[0] < 0 ? 1 : 0.8, pale = o.light[0] < 0 ? 0.8 : 1
      if (gap < o.reach * 1.5) { if (gap > 7) { if (gap > 60) { const m = lerp(a, b, 0.4 + 0.2 * u(5, 0)); lay(a + 2, m - 2, 0.62 * shade, 0); lay(b - 2, m + 3, 0.62 * pale, 1) } else lay(a + 2, b - 2, 0.62, 0) } continue }
      if (a > -Infinity && o.light[0] < 0) lay(a + 2 + 2 * u(6, 0), a + long(0), 0.62 * shade, 2)
      if (b < Infinity && o.light[0] >= 0) lay(b - 2 - 2 * u(6, 1), b - long(1), 0.62 * pale, 3)
    }
  }
}

/** Hatching on the shaded side of arms, legs and trunk, from one relief of the whole figure. */
export function bodyRelief(limbs: { m: Limb; lift: number; /** how far cloth stands off the limb */ add?: number }[], trunk: { p: Path; round: number; lift: number }[], T: number, key: readonly number[]): Relief {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
  const see = (x: number, y: number) => { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y) }
  for (const { m } of limbs) for (let i = 0; i <= Limb.N; i += 4) see(m.x[i]!, m.y[i]!)
  for (const { p } of trunk) for (let i = 0; i < p.length; i += 2) see(p[i]!, p[i + 1]!)
  const pad = T * 0.05, r = new Relief({ x: x0 - pad, y: y0 - pad, w: x1 - x0 + 2 * pad, h: y1 - y0 + 2 * pad }, Math.max(2.4, T / 150)), { c, nx, ny, z, box: o } = r
  for (const { m, lift, add = 0 } of limbs) for (let i = 0; i < Limb.N; i++) {
    // stations close enough that every cell is met
    const steps = Math.ceil(Math.hypot(m.x[i + 1]! - m.x[i]!, m.y[i + 1]! - m.y[i]!) / (c * 0.7))
    for (let j = 0; j < steps; j++) {
      const s = ((i + j / steps) / Limb.N) * 2, up = smooth(m.shape.up, s / 2) * m.k + add, low = smooth(m.shape.low, s / 2) * m.k + add, [px, py] = m.at(s, 0), a = m.nx[i]!, b = m.ny[i]!
      for (let q = -low; q <= up; q += c * 0.7) { const w = q > 0 ? up : low, h = lift * T + 0.8 * w * Math.sqrt(Math.max(0, 1 - (q / w) ** 2)), I = Math.round((px + a * q - o.x) / c), J = Math.round((py + b * q - o.y) / c); if (I >= 0 && J >= 0 && I < nx && J < ny && h > z[J * nx + I]!) z[J * nx + I] = h }
    }
  }
  for (const { p, round, lift } of trunk) for (let j = 0; j < ny; j++) {
    const y = o.y + j * c, xs: number[] = []
    for (let i = 0; i < p.length; i += 2) { const k = (i + 2) % p.length, a = p[i + 1]!, b = p[k + 1]!; if (a > y !== b > y) xs.push(p[i]! + ((p[k]! - p[i]!) * (y - a)) / (b - a)) }
    if (xs.length < 2) continue
    const a = Math.min(...xs), b = Math.max(...xs), m = (a + b) / 2, w = (b - a) / 2 || 1
    for (let i = Math.max(0, Math.ceil((a - o.x) / c)); i < nx && o.x + i * c <= b; i++) { const u = (o.x + i * c - m) / w, h = lift * T + round * T * Math.sqrt(Math.max(0, 1 - u * u)); if (h > z[j * nx + i]!) z[j * nx + i] = h }
  }
  r.light(key, { reach: T * 0.07, from: 0.78, to: -0.05, cast: 0.6 })
  return r
}

export function shadeBody(s: Stage, r: Relief, T: number, mask: number, seed: number, bare: number, gain = 1) {
  // metal: three layers, each a little turned and further into the shade
  for (const [q, turn, more] of ([[0, 0, 0], [1, 14, 0.16], [2, -13, 0.30]] as const).slice(0, s.metal && T > 120 ? 3 : 1)) model(s.ink, r, { angle: (s.angle + turn) * RAD, pitch: clamp(T * 0.0088, 3, 5.6) * (1 - 0.07 * q), w: s.hatch * clamp(0.4 + T / 1800, 0.45, 0.72), load: s.metal ? 1.3 : 1.05, mask, seed: seed + q * 31, light: s.light, bend: 0.25, len: clamp(T * 0.12, 16, 70), bare: bare + more, gain })
}
export { along, Mask }
