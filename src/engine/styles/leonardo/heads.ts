/**
 * The heads on his blue and rose sheets. He drew them beside whatever else the sheet was for, and hardly one of them
 * twice: a girl who looks down, a youth in a cap, a child, an old man with a beard, somebody asleep, and the two
 * profiles he set against each other all his life, the smooth one and the one like a nutcracker (Windsor 912505, 912495).
 */
import type { Path } from '../../types.ts'
import { outlines } from './flesh.ts'
import { clamp, ease, hash, hatch, lerp, type Nib, RAD, trace, unit } from './hand.ts'
import type { Stage } from './head.ts'
import { GALL, Mask } from './quill.ts'
import { aged } from './seat.ts'
import { drawVisage, frameIn, type Visage } from './visage.ts'

export const HEADS = 7
type Vec3 = [number, number, number]
const PLAIN: Vec3 = [0, 0, 0], BARE = { skin: Mask.open, hair: Mask.open, neck: Mask.open, cloth: Mask.open }

/** Head number `which` round (x, y), half as high as H; `to`: -1 it looks to the left, 1 to the right. */
export function headOf(s: Stage, which: number, x: number, y: number, H: number, seed: number, to: number) {
  const k = ((which % HEADS) + HEADS) % HEADS, u = (n: number) => unit(seed, n, 71)
  if (k > 4) return profile(s, k === 6, x, y, H, seed, to)
  const child = k === 2, old = k === 3, asleep = k === 4, lid = [lerp(0.40, 0.58, u(2)), 0.82, 0.72, 0.62, 0.5][k]!
  const head: Pick<Visage, 'eyes' | 'nose' | 'mouth' | 'lids'> = { eyes: [-0.232, -0.005, 0.282, -0.005], nose: [-0.045, 0.445], mouth: [0.010, 0.575, lerp(0.17, 0.20, u(5)), old || asleep ? -0.1 : lerp(0.10, 0.46, u(6))], lids: [lid, lid] }, { shape, wide } = child || old ? aged(head, child, old, seed) : { shape: outlines((_y, _k, z) => z), wide: lerp(0.95, 1.03, u(3)) }
  const v: Visage = {
    x, y, H, side: -to, rot: [lerp(0.06, 0.17, u(1)), -0.05, 0.10, 0.03, 0.30][k]!, wide, bust: 0, neckline: 9, foot: 2, ...head, shut: asleep ? [-1, -1] : [0, 0], gaze: [[0.02, 0.15], [-0.10, 0], [0.05, 0.12], [0, 0.03], [0, 0]][k] as [number, number],
    mid: new Float32Array(9), gap: 0, cut: old || child ? 2 : 0, end: [lerp(0.95, 1.40, u(7)), 0.55, 0.30, 0, 1.1][k]!, hair: PLAIN, dress: PLAIN, trim: PLAIN, tint: PLAIN, ...shape, seed, brow: old ? [0.25, 0.25] : null,
  }
  drawVisage(s, v, BARE)
  if (old) years(s, v, seed)
  else if (child) down(s, v, seed)
  else if (k === 1) cap(s, v, seed)
}
type Pen = (p: number[], w: number, load: number, n: number, press: number[]) => void
/** A pen that writes in the measures of a head. */
function penOn(s: Stage, v: Visage, seed: number): Pen {
  const { on } = frameIn(v), H = v.H
  return (p, w, load, n, press) => { const o: number[] = []; for (let i = 0; i < p.length; i += 2) o.push(...on(p[i]!, p[i + 1]!)); trace(s.ink, o, { w: s.firm * w * clamp(H / 110, 0.6, 1.1), load, color: GALL, mask: Mask.open, seed: hash(seed, n) }, press, Math.max(1.4, H * 0.014)) }
}

/** The musician's cap of red felt: a band across the forehead and a soft crown that sinks to one side. It is dark all over, so nothing shows through. */
function cap(s: Stage, v: Visage, seed: number) {
  const { on } = frameIn(v), line = penOn(s, v, seed), band = [-0.47, -0.42, -0.30, -0.60, 0.02, -0.70, 0.36, -0.66, 0.66, -0.52, 0.78, -0.38], top = [-0.47, -0.42, -0.58, -0.66, -0.46, -0.96, -0.08, -1.16, 0.36, -1.17, 0.74, -1.00, 0.92, -0.70, 0.78, -0.38]
  const shape: number[] = []; for (const p of [top, [...band].reverse().flatMap((_, i, r) => (i % 2 ? [] : [r[i + 1]!, r[i]!]))]) for (let i = 0; i < p.length; i += 2) shape.push(...on(p[i]!, p[i + 1]!))
  const c = on(0.16, -0.80), H = v.H
  for (const [k, turn] of [[0, 0], [1, 22], [2, -16]] as const) hatch(s.ink, [new Float32Array(shape) as Path], false, { angle: (s.angle + turn) * RAD, pitch: clamp(H * 0.026, 2.2, 4), w: s.hatch * 0.75, mask: Mask.open, seed: hash(seed, 1100 + k), light: s.light, bend: 0.3, len: clamp(H * 0.6, 18, 90), tone: (x, y) => 0.88 - 0.20 * k - 0.34 * ease(-0.1, 0.75, ((x - c[0]) * s.light[0] + (y - c[1]) * s.light[1]) / (0.62 * H)) })
  line(top, 0.72, 1.7, 1110, [0.6, 1, 0.7, 0.9, 1, 1.1, 0.8]); line(band, 0.78, 1.8, 1111, [0.7, 1, 0.8, 1, 0.7]); line(band.map((q, i) => (i & 1 ? q - 0.075 : q * 1.01)), 0.50, 1.4, 1112, [0.3, 1, 0.8, 1, 0.3])
  for (const [i, p] of [[-0.42, -0.62, -0.22, -0.84, 0.10, -0.96], [-0.10, -0.77, 0.16, -0.94, 0.46, -1.02], [0.30, -0.74, 0.56, -0.84, 0.78, -0.86], [0.60, -0.60, 0.76, -0.66, 0.86, -0.70]].entries()) line(p, 0.56, 1.6, 1113 + i, [0.9, 1, 0.1])
}

/** A child has only wisps, thickest at the crown, each lying as the skull lies. */
function down(s: Stage, v: Visage, seed: number) {
  const line = penOn(s, v, seed), u = (a: number, b: number) => unit(seed, a, b, 74)
  for (let k = 0; k < 120; k++) {
    const d = k % 2 ? 1 : -1, a0 = 1.25 * u(k, 1) ** 1.4, l = lerp(0.16, 0.38, u(k, 2)), f = lerp(0.70 + 0.16 * a0, 1.03, u(k, 3) ** 0.6), p: number[] = []
    for (let i = 0; i <= 4; i++) { const a = a0 + (l * i) / 4, g = f - 0.03 * Math.sin((i / 4) * Math.PI) + (i === 4 ? 0.03 : 0); p.push(0.14 + d * Math.sin(a) * 0.60 * g, -0.36 - Math.cos(a) * 0.63 * g) }
    line(p, lerp(0.28, 0.44, u(k, 4)), lerp(0.7, 1.25, u(k, 5)), 900 + k, [0.3, 1, 0.8, 0.1])
  }
}

/** What the years add: furrows, bags under the eyes, a fringe of hair behind the temples, and a long beard in waves. */
function years(s: Stage, v: Visage, seed: number) {
  const line = penOn(s, v, seed)
  // the skull without hair, from temple to temple
  line([-0.39, -0.30, -0.42, -0.55, -0.30, -0.83, 0.02, -0.98, 0.38, -0.93, 0.64, -0.68, 0.70, -0.38], 0.6, 1.4, 700, [0.4, 0.8, 0.5, 0.35, 0.6, 1, 0.7])
  for (let i = 0; i < 4; i++) { const Y = -0.40 - 0.085 * i; line([-0.26 + 0.02 * i, Y + 0.02, -0.02, Y - 0.025, 0.24, Y, 0.44 - 0.03 * i, Y + 0.05], 0.38, 1.05, 710 + i, [0.1, 0.9, 0.8, 0.1]) }
  for (const [x, w] of [[-0.232, 0.10], [0.282, 0.15]] as const) for (let i = 0; i < 2; i++) line([x - w, 0.075 + 0.045 * i, x, 0.115 + 0.055 * i, x + w, 0.07 + 0.04 * i], 0.38, 1.05 - 0.3 * i, 720 + i + x * 90, [0.2, 1, 0.2])
  line([0.10, 0.34, 0.18, 0.45, 0.21, 0.56], 0.5, 1.3, 726, [0.3, 1, 0.2]); line([-0.13, 0.36, -0.17, 0.46, -0.17, 0.54], 0.42, 1.1, 727, [0.3, 1, 0.2])
  for (const d of [-1, 1]) for (let i = 0; i < 30; i++) { const a = lerp(0.95, 1.75, unit(seed, i, d + 3)), f = lerp(0.93, 1.07, unit(seed, i, d + 5)), X = 0.14 + d * Math.sin(a) * 0.575 * f, Y = -0.36 - Math.cos(a) * 0.63 * f, l = lerp(0.14, 0.34, unit(seed, i, d + 7)); line([X, Y, X + d * 0.045, Y + l * 0.35, X + d * 0.01, Y + l * 0.7, X + d * 0.06, Y + l], 0.34, 1.1, 730 + i + d * 40, [0.4, 1, 0.8, 0.1]) }
  // the beard falls in long waves that part and meet again; the lips stay free
  for (let i = 0; i < 150; i++) {
    const t = (i + unit(seed, i, 5)) / 150, X = lerp(-0.33, 0.62, t), far = Math.abs(X - 0.12) / 0.48, top = lerp(0.74 + 0.10 * unit(seed, i, 6), 0.20, far ** 2.2), long = lerp(0.62, 0.95, unit(seed, i, 7)) * (1 - 0.35 * far), low = top + long, lock = (Math.floor(t * 9) + 0.5) / 9, L = lerp(-0.24, 0.50, lock) * 0.86 + 0.02, sway = 0.030 * Math.sin(lock * 13 + 1)
    line([X, top, lerp(X, L, 0.05) + sway, top + long * 0.33, lerp(X, L, 0.18) - sway, top + long * 0.66, lerp(X, L, 0.40) + sway * 0.8, low], lerp(0.26, 0.40, unit(seed, i, 9)), lerp(0.55, 1.15, unit(seed, i, 10)), 760 + i, [0.3, 0.9, 0.9, 0.05])
  }
  for (const e of [-1, 1]) for (let i = 0; i < 9; i++) { const X = 0.01 + e * 0.015 * i; line([X, 0.515 + 0.004 * i, X + e * 0.09, 0.555 + 0.012 * i, X + e * 0.15, 0.66 + 0.02 * i], 0.36, 1.2, 930 + i + e * 20, [0.7, 1, 0.1]) }
}

/** Face, jaw, eye and so on of the two profiles, looking to the left; the middle of the head is 0, half its height is 1. */
interface Side { face: number[]; jaw: number[]; skull: number[]; nape: number[]; throat: number[]; lids: number[]; low: number[]; brow: number[]; wing: number[]; lip: number[]; ear: [number, number, number] }
const GIRL: Side = {
  face: [-0.47, -0.66, -0.575, -0.48, -0.612, -0.29, -0.585, -0.12, -0.640, 0.03, -0.735, 0.175, -0.750, 0.225, -0.705, 0.262, -0.625, 0.275, -0.622, 0.325, -0.662, 0.392, -0.650, 0.425, -0.612, 0.440, -0.648, 0.478, -0.640, 0.520, -0.585, 0.560, -0.590, 0.640, -0.572, 0.725, -0.500, 0.785],
  jaw: [-0.500, 0.785, -0.36, 0.760, -0.17, 0.655, -0.02, 0.500, 0.045, 0.32], skull: [-0.47, -0.66, -0.30, -0.87, -0.02, -0.985, 0.32, -0.93, 0.60, -0.70, 0.735, -0.34, 0.70, 0.02, 0.56, 0.30],
  nape: [0.47, 0.34, 0.385, 0.62, 0.37, 0.92, 0.47, 1.24, 0.74, 1.46], throat: [-0.33, 0.755, -0.235, 0.92, -0.20, 1.14, -0.25, 1.36, -0.42, 1.54], lids: [-0.556, -0.060, -0.510, -0.088, -0.425, -0.066, -0.335, 0.004], low: [-0.536, 0.022, -0.46, 0.030, -0.350, 0.006], brow: [-0.585, -0.205, -0.47, -0.262, -0.27, -0.195], wing: [-0.610, 0.150, -0.568, 0.185, -0.572, 0.248, -0.622, 0.268], lip: [-0.612, 0.440, -0.555, 0.432, -0.485, 0.452], ear: [0.13, 0.07, 0.17],
}
const NUT: Side = {
  face: [-0.42, -0.70, -0.545, -0.53, -0.585, -0.36, -0.645, -0.235, -0.590, -0.130, -0.700, -0.045, -0.765, 0.090, -0.785, 0.225, -0.745, 0.290, -0.640, 0.262, -0.590, 0.335, -0.585, 0.400, -0.540, 0.432, -0.600, 0.470, -0.590, 0.520, -0.570, 0.560, -0.665, 0.640, -0.700, 0.730, -0.640, 0.820, -0.520, 0.850],
  jaw: [-0.520, 0.850, -0.36, 0.800, -0.15, 0.735, 0.03, 0.580, 0.085, 0.34], skull: [-0.42, -0.70, -0.24, -0.90, 0.06, -0.985, 0.38, -0.89, 0.63, -0.64, 0.74, -0.28, 0.69, 0.06, 0.54, 0.34],
  nape: [0.50, 0.36, 0.47, 0.66, 0.50, 0.96, 0.64, 1.22, 0.92, 1.38], throat: [-0.38, 0.815, -0.27, 0.98, -0.30, 1.18, -0.24, 1.36, -0.36, 1.56], lids: [-0.560, -0.040, -0.512, -0.070, -0.425, -0.046, -0.335, 0.024], low: [-0.540, 0.036, -0.46, 0.046, -0.350, 0.026], brow: [-0.640, -0.215, -0.50, -0.225, -0.30, -0.130], wing: [-0.655, 0.120, -0.595, 0.150, -0.590, 0.230, -0.645, 0.262], lip: [-0.540, 0.432, -0.485, 0.450, -0.425, 0.500], ear: [0.16, 0.10, 0.21],
}

function profile(s: Stage, old: boolean, x: number, y: number, H: number, seed: number, to: number) {
  const q = old ? NUT : GIRL, a = (old ? -0.02 : 0.05) * -to, c = Math.cos(a), d = Math.sin(a), at = (X: number, Y: number) => { const p = -to * X * H, v = Y * H; return [x + p * c - v * d, y + p * d + v * c] as const }, map = (p: readonly number[]) => { const o: number[] = []; for (let i = 0; i < p.length; i += 2) o.push(...at(p[i]!, p[i + 1]!)); return o }
  const fine = clamp(H / 115, 0.55, 1.1), nib = (w: number, load: number, n: number): Nib => ({ w: s.firm * w * fine, load, color: GALL, mask: Mask.open, seed: hash(seed, n) }), line = (p: readonly number[], w: number, load: number, n: number, press: readonly number[], shake = 0.7) => trace(s.ink, map(p), nib(w, load, n), press, Math.max(1.5, H * 0.012), shake), u = (n: number, m = 0) => unit(seed, n, m, 73)
  // the edge of the face twice, as he looked for it, the second time surer
  line(q.face.map((v, i) => v + (i & 1 ? 0 : 0.012)), 0.40, 0.8, 1, [0.4, 0.9, 0.6, 0.9, 0.5]); line(q.face, 0.72, 1.7, 2, [0.4, 0.7, 1, 0.8, 1.1, 0.9, 1.1, 0.8]); line(q.jaw, 0.66, 1.5, 3, [0.9, 1, 0.7, 0.4, 0.05])
  line(q.throat, 0.62, 1.4, 4, [0.6, 1, 0.8, 0.6, 0.1]); line(q.nape, 0.60, 1.3, 5, [0.3, 0.9, 0.9, 0.6, 0.1]); line(q.lids, 0.80, 2, 6, [0.8, 1.2, 1.1, 0.4]); line(q.low, 0.42, 1.2, 7, [0.6, 0.9, 0.3]); line(q.lids.map((v, i) => (i & 1 ? v - 0.040 : v + 0.02)), 0.40, 1.1, 8, [0.2, 0.9, 0.7, 0.2])
  // from the side the eye is a wedge, and the iris an upright sliver behind its front
  { const [ex, ey] = [q.lids[0]!, (q.lids[1]! + q.low[1]!) / 2]; line([ex, q.lids[1]!, ex - 0.004, ey, q.low[0]!, q.low[1]!], 0.42, 1.2, 9, [0.7, 1, 0.7]); for (let i = 0; i < 6; i++) { const t = (i + 0.5) / 6, h = 0.044 * Math.sqrt(1 - (2 * t - 1) ** 2) + 0.004; line([ex + 0.014 + 0.036 * t, ey - h, ex + 0.012 + 0.036 * t, ey + h * 0.8], 0.62, 2, 90 + i, [1, 1, 0.8], 0.2) } }
  line(q.wing, 0.56, 1.5, 11, [0.3, 1, 1.1, 0.7]); line([-0.690, 0.250, -0.655, 0.228, -0.628, 0.245], 0.8, 1.9, 12, [0.7, 1.3, 0.6]); line(q.lip, 0.74, 1.9, 13, [1.1, 0.9, 0.2])
  for (let i = 0; i < 12; i++) { const t = i / 11, k = Math.min(1, t * 2), j = Math.max(0, t * 2 - 1), X = t < 0.5 ? lerp(q.brow[0]!, q.brow[2]!, k) : lerp(q.brow[2]!, q.brow[4]!, j), Y = t < 0.5 ? lerp(q.brow[1]!, q.brow[3]!, k) : lerp(q.brow[3]!, q.brow[5]!, j); line([X, Y + 0.012, X + 0.045, Y - 0.018 + 0.02 * t, X + 0.10, Y - 0.006 + 0.03 * t], old ? 0.50 : 0.36, old ? 1.5 : 1.1, 20 + i, [0.6, 1, 0.1], 0.3) }
  // the ear: rim, inner fold, lobe
  { const [X, Y, r] = q.ear, e = (k: readonly number[]) => k.map((v, i) => (i & 1 ? Y + v * r : X + v * r * 0.72)); line(e([-0.55, 0.05, -0.70, -0.60, -0.10, -1.05, 0.62, -0.80, 0.66, -0.05, 0.28, 0.55, 0.05, 0.98, -0.42, 0.90, -0.52, 0.45]), 0.55, 1.4, 40, [0.4, 1, 0.8, 1, 0.8, 1, 0.5]); line(e([-0.30, -0.35, 0.05, -0.72, 0.40, -0.45, 0.32, 0.05, 0.0, 0.38, -0.30, 0.42]), 0.42, 1.2, 41, [0.3, 0.9, 1, 0.9, 0.4]); line(e([-0.35, 0.05, -0.10, 0.12, -0.12, 0.42]), 0.62, 1.6, 42, [0.5, 1.2, 0.4]) }
  // shade: strokes all one way, close where the cheek turns from the light, under the jaw and in the socket of the eye
  const bell = (X: number, Y: number, cx: number, cy: number, rx: number, ry: number) => Math.exp(-(((X - cx) / rx) ** 2) - ((Y - cy) / ry) ** 2), own = (bx: number, by: number) => { const p = bx - x, v = by - y; return [-to * (p * c + v * d) / H, (v * c - p * d) / H] as const }
  const body = map([...q.face, ...q.jaw, 0.045, 0.1, 0.0, -0.25, -0.12, -0.5]), neck = map([...q.throat, 0.30, 1.46, ...[...Array(5).keys()].reverse().flatMap((i) => [q.nape[i * 2]!, q.nape[i * 2 + 1]!]), 0.05, 0.42, -0.02, 0.52, -0.17, 0.67]), away = to === Math.sign(s.light[0]) ? 0 : 0.18
  const tone = (bx: number, by: number) => { const [X, Y] = own(bx, by); return 0.62 * bell(X, Y, 0.00, 0.30, 0.17, 0.36) + 0.50 * bell(X, Y, -0.16, 0.62, 0.22, 0.12) + 0.46 * bell(X, Y, -0.38, -0.12, 0.12, 0.09) + 0.40 * bell(X, Y, -0.56, 0.57, 0.05, 0.045) + 0.34 * bell(X, Y, -0.58, 0.21, 0.05, 0.05) + 0.30 * bell(X, Y, -0.16, -0.30, 0.13, 0.26) + (old ? 0.46 * bell(X, Y, -0.27, 0.34, 0.09, 0.20) : 0.12 * bell(X, Y, -0.30, 0.25, 0.14, 0.16)) + away * ease(-0.5, 0.1, X) - 0.07 }
  for (const [k, turn, load] of [[0, 0, 0.9], [1, 12, 0.75], [2, -10, 0.7]] as const) hatch(s.ink, [new Float32Array(body) as Path], false, { angle: (s.angle + turn) * RAD, pitch: clamp(H * 0.024, 2.2, 4.2), w: s.hatch * 0.6, mask: Mask.open, seed: hash(seed, 50 + k), light: s.light, bend: 0.3, len: clamp(H * 0.3, 14, 60), tone: (X, Y) => tone(X, Y) * load - 0.10 * k })
  hatch(s.ink, [new Float32Array(neck) as Path], false, { angle: (s.angle + 6) * RAD, pitch: clamp(H * 0.027, 2.4, 4.6), w: s.hatch * 0.62, mask: Mask.open, seed: hash(seed, 54), light: s.light, bend: 0.2, len: clamp(H * 0.4, 16, 80), tone: (bx, by) => { const [X, Y] = own(bx, by); return 0.74 * ease(1.25, 0.72, Y) * ease(-0.42, -0.12, X) + 0.2 * ease(0.1, 0.4, X) - 0.05 - 0.4 * ease(1.1, 1.5, Y) } })
  if (old) {
    line(q.skull, 0.60, 1.4, 60, [0.4, 0.7, 0.45, 0.6, 0.9, 0.8, 0.3])
    // furrows of brow, cheek and throat; a few hairs left behind the ear
    for (let i = 0; i < 4; i++) line([-0.555 + 0.04 * i, -0.36 - 0.075 * i, -0.42, -0.40 - 0.080 * i, -0.24, -0.36 - 0.075 * i], 0.38, 1.1, 61 + i, [0.2, 1, 0.1])
    for (const [i, p] of [[-0.59, 0.27, -0.52, 0.36, -0.47, 0.50, -0.46, 0.62], [-0.52, 0.03, -0.43, 0.07, -0.33, 0.04], [-0.51, 0.06, -0.42, 0.115, -0.30, 0.09], [-0.31, -0.02, -0.21, -0.06, -0.14, -0.13], [-0.31, 0.01, -0.20, 0.01, -0.12, -0.03], [-0.31, 0.04, -0.21, 0.08, -0.14, 0.09], [-0.36, 0.30, -0.30, 0.46, -0.31, 0.60], [-0.26, 0.86, -0.12, 1.05, -0.10, 1.30], [-0.14, 0.80, 0.02, 1.02, 0.02, 1.24]].entries()) line(p, 0.44, 1.2, 66 + i, [0.3, 1, 0.1])
    for (let i = 0; i < 46; i++) { const t = u(i), X = lerp(0.28, 0.68, t), Y = lerp(-0.42, 0.22, u(i, 1)) + 0.1 * t; line([X, Y, X + 0.10, Y + 0.07, X + 0.10 + 0.05 * u(i, 2), Y + 0.19, X + 0.18, Y + 0.27], 0.36, 1.2, 80 + i, [0.4, 1, 0.7, 0.1]) }
    return
  }
  // her hair is combed back over the ear into a coil, and a ribbon goes round it
  const [cx, cy] = [0.10, -0.30], many = Math.round(clamp(H * 0.62, 34, 84)), reach = (a: number) => { let far = 0.6; const c = Math.cos(a), d = Math.sin(a); for (let i = 0; i + 3 < q.skull.length; i += 2) { const x0 = q.skull[i]! - cx, y0 = q.skull[i + 1]! - cy, ex = q.skull[i + 2]! - q.skull[i]!, ey = q.skull[i + 3]! - q.skull[i + 1]!, e = c * ey - d * ex; if (Math.abs(e) < 1e-6) continue; const r = (x0 * ey - y0 * ex) / e, g = (x0 * d - y0 * c) / e; if (r > 0 && g >= -0.01 && g <= 1.01) far = r } return far }
  const root = (t: number) => (t < 0.55 ? [lerp(-0.47, -0.27, t / 0.55), lerp(-0.665, -0.40, t / 0.55)] : [lerp(-0.27, 0.00, (t - 0.55) / 0.45), lerp(-0.40, -0.12, (t - 0.55) / 0.45)]) as [number, number], tie = Math.atan2(0.10 - cy, 0.58 - cx)
  for (let i = 0; i < many; i++) {
    const t = clamp((i + (i ? u(i) - 0.5 : 0)) / (many - 1)), [X, Y] = root(t), a0 = Math.atan2(Y - cy, X - cx), g0 = Math.hypot(X - cx, Y - cy) / reach(a0), from = i % 3 ? 0.25 * u(i, 1) : 0, end = i % 4 ? lerp(0.6, 0.97, u(i, 2)) : 1, turn = tie - a0 + (a0 > tie ? 2 * Math.PI : 0), p: number[] = []
    // over the crown for the upper ones, over the ear for the lowest: these simply run back
    for (let j = 0; j <= 7; j++) { const w = lerp(from, end, j / 7), a = a0 + turn * w, g = lerp(g0, 0.90, w) + (1 - t) ** 1.5 * 0.30 * Math.sin(Math.PI * w) * (1 - g0) - 0.72 * t ** 1.3 * Math.sin(Math.PI * w) * (t > 0.8 ? 0 : 1) + 0.012 * Math.sin(w * 9 + t * 21), r = reach(a) * Math.min(1.0, g); p.push(...(t > 0.80 ? [lerp(X, 0.58, w), lerp(Y, 0.10, w) - 0.16 * Math.sin(Math.PI * w) * (1.2 - t)] : [cx + Math.cos(a) * r, cy + Math.sin(a) * r])) }
    line(p, i ? lerp(0.30, 0.46, u(i, 3)) : 0.6, i ? lerp(0.9, 1.5, u(i, 4)) : 1.4, 100 + i, [0.3, 0.9, 0.7, 1, 0.3])
  }
  // the knot: strands that come round from the tie and go back under
  for (let i = 0; i < 17; i++) { const t = i / 16, w = lerp(0.03, 0.27, t), y0 = lerp(0.03, 0.00, t); line([0.57, 0.07 + 0.02 * u(i, 5), 0.60 + w * 0.75, y0 - 0.05 * t, 0.62 + w, 0.17, 0.60 + w * 0.7, 0.32 + 0.07 * t, 0.575, 0.27 + 0.03 * u(i, 6)], i === 16 ? 0.58 : 0.40, lerp(1, 1.5, u(i, 7)), 200 + i, [0.5, 1, 0.8, 1, 0.3]) }
  for (let i = 0; i < 4; i++) line([0.545 + 0.018 * i, 0.03, 0.558 + 0.018 * i, 0.15, 0.545 + 0.018 * i, 0.29], 0.42, 1.4, 220 + i, [0.6, 1, 0.6])
  for (const o of [0, 0.035]) line([-0.40 + o, -0.735, -0.14 + o, -0.56, 0.03 + o, -0.30, 0.10 + o, -0.08], 0.46, 1.4, 210 + o * 100, [0.5, 1, 0.9, 0.5])
  for (let i = 0; i < 5; i++) line([0.02 + 0.02 * i, -0.13, 0.00 + 0.02 * i, 0.06, 0.06 + 0.03 * u(i, 7), 0.20, -0.02 + 0.05 * i, 0.34 + 0.05 * u(i, 8)], 0.34, 1.0, 215 + i, [0.5, 1, 0.8, 0.1])
}
