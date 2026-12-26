/**
 * A head in pen. The sitter is the one the oil is painted from (`seat.ts`), so every mode shows the same person. The
 * marks are those of the study for Leda: golden lines on the turning side of the face and nowhere else, one line down
 * the nose, heavy lids, and hair in ribbons whose lines spread in every bend, press on its outer edge and meet again
 * where it turns. X runs from the middle of the face toward the near side, Y down; 1 is half the height of the head.
 */
import { path } from '../../shapes.ts'
import type { Path } from '../../types.ts'
import { ROWS, type Sitting } from './flesh.ts'
import { clamp, curveAt, ease, hash, lerp, type Nib, on, RAD, trace, unit } from './hand.ts'
import type { Stage } from './head.ts'
import { inside, rule } from './nature.ts'
import { GALL, Mask } from './quill.ts'
import { model, Relief } from './relief.ts'
import { write } from './script.ts'

export type Pt = [number, number]
/** Numbers of the regions a head is made of; all of them `Mask.open` for a head sketched on bare paper. */
export interface Parts { skin: number; hair: number; neck: number; cloth: number }
const edge = (p: number) => (p === Mask.open ? p : Mask.edge(p)), within = (p: number) => (p === Mask.open ? p : Mask.inside(p))
/** What the pen needs to know beyond the oil: how the visitor drew the brows (their fall toward the nose, far and near). */
export interface Visage extends Sitting { brow: [number, number] | null }

/** From the head to the board and back. */
export function frameIn(v: Sitting) {
  const c = Math.cos(v.rot * v.side), s = Math.sin(v.rot * v.side), { x, y, H, side } = v
  return {
    on: (X: number, Y: number): Pt => { const a = X * side * H, b = Y * H; return [x + a * c - b * s, y + a * s + b * c] },
    own: (bx: number, by: number): Pt => { const dx = bx - x, dy = by - y; return [((dx * c + dy * s) / H) * side, (dy * c - dx * s) / H] },
  }
}

/** The tables are read as the shader reads them: smoothly, so that no outline has a corner every tenth. */
function row(t: Float32Array, y: number, k: number): number {
  const q = clamp((y + 1.1) * 10, 0, ROWS - 1.001), i = Math.floor(q), f = q - i, g = 1 - f, a = (n: number) => t[clamp(n, 0, ROWS - 1) * 4 + k]!
  return (g * g * g * a(i - 1) + (3 * f * f * f - 6 * f * f + 4) * a(i) + (3 * g * g * g - 6 * g * g + 4) * a(i + 1) + f * f * f * a(i + 2)) / 6
}
/** Middle and half width of the face at a height; nothing above the crown and under the chin. */
function span(v: Sitting, y: number, late = 0): Pt {
  const Y = Math.max(y, -0.56), far = row(v.a, Y, 0), near = row(v.a, Y, 1), low = Math.max(y - 0.6 - late, 0) / (0.365 - late * 0.95), up = Math.max(-0.42 - y, 0) / 0.565
  return [lerp(0.5 * (near - far), 0.2, ease(0.55, 0.97, y)) * v.wide, 0.5 * (far + near) * v.wide * Math.sqrt(Math.max(0, 1 - low ** 2.5 - up * up))]
}
const lipAt = (v: Sitting, t: number) => {
  const q = clamp((t * 0.5 + 0.5) * 8, 0, 7.999), i = Math.floor(q), f = q - i, [, my, , smile] = v.mouth
  return my + lerp(v.mid[i]!, v.mid[i + 1]!, f * f * (3 - 2 * f)) * 0.8 + 0.006 * B(t, 0.22) - 0.003 * B(Math.abs(t) - 0.38, 0.22) - 0.007 * t ** 4 - smile * (0.006 * t * t + 0.020 * t ** 4)
}
/** Bells without a tail, so that a cell only pays for what is near it. */
const G = (X: number, Y: number, cx: number, cy: number, rx: number, ry: number) => { const a = (X - cx) / rx, b = (Y - cy) / ry, q = (a * a + b * b) / 2.6; return q >= 1 ? 0 : (1 - q) * (1 - q) }
const B = (d: number, r: number) => { const q = (d * d) / (r * r * 2.6); return q >= 1 ? 0 : (1 - q) * (1 - q) }

/** The head as a landscape, the same one the oil is lit from: brows, sockets, balls of the eyes, nose, cheeks, lips, chin. */
function land(v: Sitting): (X: number, Y: number) => number {
  const [ax, ay, bx, by] = v.eyes, [nx, ny] = v.nose, [mx, my, mz, smile] = v.mouth, joy = Math.max(0, smile), open = v.gap
  return (X, Y) => {
    const [m, w] = span(v, Y), at = Math.abs(X - m)
    if (at >= w || w < 0.02) return -1
    const [, W] = span(v, Y, 0.1), s = Math.abs(X - m) / Math.max(w, W)
    let z = 0.84 * Math.max(w, W) * Math.sqrt(Math.max(0, 1 - s ** 3.1))
    z += 0.030 * G(X, Y, 0.02, -0.44, 0.34, 0.24) + 0.020 * G(X, Y, ax, ay - 0.165, 0.16, 0.070) + 0.024 * G(X, Y, bx + 0.02, by - 0.170, 0.21, 0.075)
    z -= 0.034 * G(X, Y, ax + 0.080, ay - 0.045, 0.080, 0.090) + 0.044 * G(X, Y, bx - 0.125, by - 0.045, 0.105, 0.095) + 0.024 * G(X, Y, ax, ay, 0.16, 0.12) + 0.030 * G(X, Y, bx, by, 0.21, 0.125)
    z += 0.040 * G(X, Y, ax, ay, 0.088, 0.068) + 0.050 * G(X, Y, bx, by, 0.125, 0.076)
    const q = (Y - ay + 0.13) / (ny - ay + 0.075)
    if (q > -0.22 && q < 1.3) {
      const c = clamp(q, 0, 1.1), dx = X - lerp(nx + 0.045, nx, Math.min(c, 1)), wn = dx < 0 ? lerp(0.05, 0.064, c) : lerp(0.09, 0.108, c)
      z += 1.25 * lerp(0.040, 0.112, c ** 1.3) * B(dx, wn) * ease(-0.22, 0.4, q) * ease(1.26, 0.84, q + (0.13 * dx * dx) / 0.0169)
    }
    z += 0.050 * G(X, Y, nx - 0.010, ny - 0.070, 0.082, 0.070) + 0.028 * G(X, Y, nx - 0.108, ny - 0.062, 0.040, 0.046) + 0.036 * G(X, Y, nx + 0.112, ny - 0.062, 0.050, 0.052)
    z += (0.026 + 0.030 * joy) * G(X, Y, -0.31, 0.23 - 0.03 * joy, 0.17, 0.17) + (0.030 + 0.034 * joy) * G(X, Y, 0.40, 0.25 - 0.03 * joy, 0.22, 0.18) + 0.034 * G(X, Y, mx, my - 0.015, 0.23, 0.165)
    const u = (X - mx) / mz
    if (Math.abs(u) < 1.1 && Math.abs(Y - my) < 0.25) { const d = Y - lipAt(v, clamp(u, -1, 1)), k = ease(1.08, 0.5, Math.abs(u)); z += k * (0.010 * B(d + 0.022 + open / 2, 0.022) + 0.020 * B(d - 0.038 - open / 2, 0.032) - 0.008 * B(d, 0.012)) }
    z -= 0.018 * G(X, Y, mx + 0.01, my + 0.152 + open / 2, 0.14, 0.050) + 0.010 * (G(X, Y, mx - mz * 1.06, lipAt(v, -1), 0.04, 0.05) + G(X, Y, mx + mz * 1.06, lipAt(v, 1), 0.046, 0.055))
    return z + 0.055 * G(X, Y, 0.085, 0.85, 0.175, 0.1)
  }
}

/** The outline of the face as a closed path in head units, thickest with points where it bends most. */
function oval(v: Sitting): Pt[] {
  const o: Pt[] = [], ys: number[] = []
  for (let i = 0; i <= 10; i++) ys.push(-0.42 - 0.565 * Math.sin(((10 - i) / 10) * 1.5708))
  for (let i = 1; i <= 10; i++) ys.push(-0.42 + 1.02 * (i / 10))
  for (let i = 1; i <= 10; i++) ys.push(0.6 + 0.365 * Math.sin((i / 10) * 1.5708))
  for (const y of ys) { const [m, w] = span(v, y); o.push([m - w, y]) }
  for (const y of ys.slice(1, -1).reverse()) { const [m, w] = span(v, y); o.push([m + w, y]) }
  return o
}

/* ------------------------------------------------------------------ where the hair runs */

const LINE_NEAR = [0, -0.705, 0.15, -0.715, 0.31, -0.655, 0.45, -0.555, 0.565, -0.42], LINE_FAR = [0, -0.705, -0.09, -0.70, -0.20, -0.645, -0.30, -0.545, -0.375, -0.42]
/** A point of the head of hair: d +1 the near side, -1 the far one; k 0 along the face .. 1 the outside; t 0 the parting .. 1 the temple, from there on by height. */
function overSkull(d: number, k: number, t: number): Pt {
  const a = lerp(105, d > 0 ? 0 : 180, t) * RAD
  curveAt(d > 0 ? LINE_NEAR : LINE_FAR, t)
  return [lerp(on.x, 0.225 + (d > 0 ? 0.78 : 0.76) * Math.cos(a), k), lerp(on.y, -0.42 - 0.6 * Math.sin(a), k)]
}
const beside = (v: Sitting, d: number, k: number, y: number): Pt => [d * lerp(row(v.b, y, d > 0 ? 1 : 0), row(v.a, y, d > 0 ? 3 : 2) * (v.cut === 1 ? 0.94 : 1), k), y]
const TEMPLE = 0.34
/** One hair from the parting to its end. */
function fall(v: Sitting, d: number, k: number, end: number, t: number): Pt {
  if (t < TEMPLE) return overSkull(d, k, t / TEMPLE)
  const y = lerp(-0.42, end, (t - TEMPLE) / (1 - TEMPLE)), a = beside(v, d, k, y), f = ease(-0.02, -0.42, y), b = overSkull(d, k, 1)
  return [lerp(a[0], b[0], f), y]
}

/** The shape of the hair, for a wash and to know what lies behind it. The locks themselves run past it. */
export function hairShapes(v: Sitting): Path[] {
  const { on: at } = frameIn(v), end = Math.min(v.end, v.cut === 1 ? 0.75 : 1.15)
  return v.cut === 2 ? [] : [-1, 1].map((d) => { const o: number[] = []; for (let i = 0; i <= 26; i++) o.push(...at(...fall(v, d, 1, end, i / 26))); for (let i = 26; i >= 0; i--) o.push(...at(...fall(v, d, 0, end, i / 26))); return path(o) })
}
export const facePath = (v: Sitting): Path => { const { on: at } = frameIn(v); return path(oval(v).flatMap(([X, Y]) => at(X, Y))) }

/* ------------------------------------------------------------------ the body under it */

const topOf = (v: Sitting, X: number) => { const u = (X - 0.12) / 0.74; return v.neckline - 0.3 * (1 - Math.sqrt(Math.max(0, 1 - Math.min(u * u, 1)))) - 1.4 * Math.max(Math.abs(u) - 0.94, 0) }
/** Neck with chest, and what is worn. */
export function bustPaths(v: Sitting): { neck: Path; cloth: Path } {
  const { on: at } = frameIn(v), L: number[] = [], R: number[] = [], foot = v.sill ?? Math.min(v.foot, 3.4)
  for (let y = 0.7; y < v.neckline + 0.1; y += 0.08) { L.push(...at(-row(v.b, y, 2), y)); R.unshift(...at(row(v.b, y, 3), y)) }
  const cloth: number[] = [], back: number[] = []
  for (let y = 1.5; y <= foot; y += 0.1) { const a = -row(v.b, y, 2), b = row(v.b, y, 3); if (y > topOf(v, a)) cloth.push(...at(a, y)); if (y > topOf(v, b)) back.unshift(...at(b, y)) }
  const hem: number[] = []
  for (let i = 0; i <= 16; i++) { const X = lerp(-0.62, 0.86, i / 16); hem.push(...at(X, topOf(v, X))) }
  return { neck: path([...L, ...R]), cloth: path([...flip(hem), ...cloth, ...back]) }
}
const flip = (p: number[]): number[] => { const o: number[] = []; for (let i = p.length - 2; i >= 0; i -= 2) o.push(p[i]!, p[i + 1]!); return o }

/* ------------------------------------------------------------------ the drawing */

export function drawVisage(s: Stage, v: Visage, part: Parts) {
  const { ink, light } = s, { H, seed } = v, { on: at, own } = frameIn(v), big = clamp((H - 26) / 130), fine = lerp(0.46, 1, ease(20, 150, H))
  const nib = (w: number, load: number, n: number, mask = edge(part.skin)): Nib => ({ w: s.firm * w * fine, load, color: GALL, mask, seed: hash(seed, n) })
  const P = (p: readonly number[]) => { const o: number[] = []; for (let i = 0; i < p.length; i += 2) o.push(...at(p[i]!, p[i + 1]!)); return o }
  const line = (p: readonly number[], w: number, load: number, n: number, press?: readonly number[], shake = 0.8) => trace(ink, P(p), nib(w, load, n), press, Math.max(1.8, H * 0.016), shake)

  /* the modelling: golden and thin, following the form, and only where it turns from the light */
  const box = () => { const c = [at(-0.62, -1), at(0.86, -1), at(-0.62, 1), at(0.86, 1)], x = c.map((q) => q[0]), y = c.map((q) => q[1]), x0 = Math.min(...x), y0 = Math.min(...y); return { x: x0, y: y0, w: Math.max(...x) - x0, h: Math.max(...y) - y0 } }
  const high = land(v), r = new Relief(box(), Math.max(1.5, H / 52)), [ax, ay, bx, by] = v.eyes, [nx, ny] = v.nose, [mx, , mz] = v.mouth, low = v.gap / 2
  // on bare paper nothing hides what the hair covers
  const bare = part.skin === Mask.open && v.cut < 2, under = (X: number, Y: number) => bare && (Y < -0.42 ? (X / (X < 0 ? 0.40 : 0.60)) ** 2 + ((Y + 0.40) / 0.30) ** 2 > 1 : X > row(v.b, Y, 1) || X < -row(v.b, Y, 0))
  r.form(r.box, (x, y) => { const [X, Y] = own(x, y), h = under(X, Y) ? -1 : high(X, Y); return h < 0 ? -1 : h * H })
  // a softer lamp, more from the front: that keeps the chin in the light, where a beard would grow otherwise
  const lamp = [s.key[0]! * 0.96, s.key[1]! * 0.62, 0.80]
  r.light(lamp, { reach: H * 0.4, from: 0.78, to: -0.02, cast: 0.5 })
  // where hair and lids keep the light out
  const also = (x: number, y: number) => {
    const [X, Y] = own(x, y), lip = Math.abs(X - mx) < mz ? Y - lipAt(v, (X - mx) / mz) + low : 1
    return 0.22 * G(X, Y, bx - 0.165, by - 0.055, 0.075, 0.11) + 0.18 * G(X, Y, ax + 0.112, ay - 0.045, 0.06, 0.09) + 0.13 * G(X, Y, bx + 0.01, by - 0.085, 0.17, 0.045) + 0.12 * G(X, Y, nx + 0.12, ny + 0.01, 0.10, 0.05) + (lip < 0 && lip > -0.05 ? 0.16 : 0)
      + (v.cut < 2 ? 0.30 * Math.exp(-Math.max(0, row(v.b, Y, 1) - X) / 0.10) * ease(-0.7, -0.4, Y) : 0) - 0.05 - (s.metal ? 0.20 : 0.10) * ease(0.55, 0.8, Y)
  }
  const pitch = clamp(H * 0.0205, 2.3, 4.4), common = { mask: within(part.skin), light, also, bend: 0.5 }
  // metal cannot press: a cheek gets its depth from layers, each turned a little and begun further in the shade
  if (s.metal) for (const [q, [turn, near, bare, len]] of ([[0, 1, 0.17, 0.30], [13, 0.94, 0.30, 0.24], [-12, 0.90, 0.42, 0.20], [6, 0.86, 0.56, 0.16]] as const).slice(0, H > 34 ? 4 : 1).entries()) model(ink, r, { ...common, angle: (s.angle + turn) * RAD, pitch: pitch * near, w: s.hatch * lerp(0.5, 0.8, big), load: 1.15, seed: hash(seed, 1 + q), bare, len: clamp(H * len, 12, 60) })
  else model(ink, r, { ...common, angle: s.angle * RAD, pitch, w: s.hatch * lerp(0.40, 0.56, big), load: 0.74, seed: hash(seed, 1), bare: 0.21, len: clamp(H * 0.34, 14, 70) })
  if (H > 34 && !s.metal) model(ink, r, { ...common, angle: (s.angle + 15) * RAD, pitch: pitch * 0.94, w: s.hatch * lerp(0.36, 0.5, big), load: 0.72, seed: hash(seed, 2), bare: 0.62, len: clamp(H * 0.2, 10, 40) })

  /* the outline: hardly there where the light falls, sure of itself under the chin */
  const rim = oval(v), top = rim.findIndex((q) => q[1] > -0.56), cheek = rim.slice(top, 23).filter((_, i) => i % 2 === 0), chin = rim.slice(20, 43), hollow = ([X, Y]: Pt): Pt => [X + 0.014 * B(Y + 0.03, 0.09) - 0.010 * B(Y - 0.2, 0.12) + 0.008 * B(Y - 0.47, 0.06), Y]
  line(cheek.flatMap(hollow), 0.62, 1.5, 10, [0.15, 0.5, 0.75, 0.5, 0.65, 0.8, 0.7])
  line(chin.filter((_, i) => i % 2 === 0).flatMap((q) => q), 0.82, 1.8, 11, [0.45, 0.75, 1.0, 1.15, 1.05, 0.8, 0.5, 0.25, 0.08])
  if (H > 40) line(chin.slice(2, 16).filter((_, i) => i % 2 === 0).flatMap(([X, Y]): Pt => [X + 0.012, Y + 0.018]), 0.4, 0.8, 12, [0.1, 0.8, 0.9, 0.1], 2)

  /* the nose: one line down its lit side, the tip, a dark nostril, the wing */
  if (H > 20) {
    line([ax + 0.105, ay - 0.150, ax + 0.170, ay - 0.075, nx - 0.012, ay + 0.055, nx - 0.022, lerp(ay, ny, 0.45), nx - 0.050, lerp(ay, ny, 0.70), nx - 0.082, ny - 0.085], 0.52, 1.4, 20, [0.2, 0.6, 0.75, 0.6, 0.7, 0.8])
    line([nx - 0.082, ny - 0.085, nx - 0.088, ny - 0.040, nx - 0.058, ny + 0.004, nx - 0.012, ny + 0.022, nx + 0.034, ny + 0.012], 0.66, 1.7, 21, [0.7, 0.9, 1.1, 1.1, 0.6])
    line([nx - 0.092, ny - 0.070, nx - 0.128, ny - 0.052, nx - 0.128, ny - 0.018, nx - 0.095, ny - 0.006], 0.44, 1.2, 22, [0.3, 0.7, 0.8, 0.4])
    line([nx + 0.106, ny - 0.125, nx + 0.150, ny - 0.098, nx + 0.164, ny - 0.050, nx + 0.138, ny - 0.008, nx + 0.098, ny - 0.006], 0.62, 1.7, 23, [0.15, 0.7, 1.1, 1.2, 0.5])
  }
  for (const [X, Y, w, n] of [[nx + 0.068, ny - 0.012, 0.040, 0], [nx - 0.074, ny - 0.012, 0.024, 1]] as const) line([X - w, Y + 0.012, X - w * 0.2, Y - 0.010, X + w, Y + 0.004], (n ? 0.8 : 1.15) * lerp(0.8, 1, big), 2.2, 25 + n, [0.6, 1.5, 0.35])
  // the two ridges of the lip under it
  if (H > 60) line([nx + 0.004, ny + 0.040, mx + 0.012, lipAt(v, 0) - 0.062 - low], 0.4, 0.8, 27, [0.5, 0.15])

  /* the mouth: dark at its corners, pressed in the middle; the lips are only felt */
  const seam = (dy: (t: number) => number, w: number, load: number, n: number, press: readonly number[], a = -1, b = 1) => { const o: number[] = []; for (let i = 0; i <= 12; i++) { const t = lerp(a, b, i / 12); o.push(mx + t * mz, lipAt(v, t) + dy(t)) } line(o, w, load, n, press, 0.5) }
  const gape = (t: number) => low * Math.max(0, 1 - t * t) ** 0.6
  if (v.gap > 0.012 && H > 30) {
    seam((t) => -gape(t), 0.9, 2.0, 30, [1.2, 0.8, 1.1, 0.8, 1.3]); seam((t) => gape(t), 0.7, 1.7, 31, [1.1, 0.7, 0.9, 0.7, 1.1])
    seam((t) => -gape(t) + Math.min(0.045, gape(t) * 0.7), 0.4, 1.1, 32, [0.2, 0.8, 0.8, 0.2], -0.8, 0.8)
    for (let i = 0; i < 18; i++) { const t = lerp(-0.74, 0.74, (i + 0.5) / 18), g = gape(t); if (g > 0.03) line([mx + t * mz, lipAt(v, t) - g + 0.05, mx + (t + 0.03) * mz, lipAt(v, t) + g * 0.9], 0.72, 1.6, 300 + i, [0.9, 0.9, 0.7]) }
  } else {
    seam(() => 0, 0.86, 2.05, 30, [1.25, 0.6, 0.9, 1.15, 0.95, 0.75, 1.5])
    if (H > 60) seam((t) => -0.010 - 0.006 * Math.sin(t * 7), 0.42, 1.0, 31, [0.1, 0.7, 0.9, 0.8, 0.2], -0.5, 0.9)
  }
  if (H > 44) {
    seam((t) => -low - 0.044 * Math.max(0, 1 - t * t) ** 0.8 + 0.008 * B(t, 0.16), 0.36, 0.9, 33, [0.1, 0.5, 0.3, 0.6, 0.15], -0.9, 0.95)
    // the shade under the full lower lip, on the side away from the light
    for (let i = 0; i < 3; i++) seam((t) => low + 0.070 + 0.010 * i - 0.018 * t * t, 0.62 - 0.1 * i, 1.35 - 0.2 * i, 34 + i, [0.1, 0.8, 1.1, 0.6, 0.1], -0.42 + 0.12 * i, 0.62 - 0.06 * i)
    for (const e of [-1, 1]) line([mx + e * mz * 0.95, lipAt(v, e) + 0.004, mx + e * mz * 1.07, lipAt(v, e) - 0.012 * v.mouth[3], mx + e * mz * 1.16, lipAt(v, e) - 0.004 - 0.030 * v.mouth[3]], 0.6, 1.4, 38 + e, [1.2, 0.8, 0.1])
  }
  drawEyes(s, v, line)

  if (v.cut < 2) drawLocks(s, v, part)
}

/** Brows, lids with their fold, iris and pupil half under the upper lid, a light left in it. */
function drawEyes(s: Stage, v: Visage, line: (p: readonly number[], w: number, load: number, n: number, press?: readonly number[], shake?: number) => void) {
  const { H, seed } = v, [ax, ay, bx, by] = v.eyes
  for (const [i, [X, Y, w, d]] of ([[ax - 0.022, ay, 0.112 * v.wide, -1], [bx + 0.018, by, 0.158 * v.wide, 1]] as const).entries()) {
    const open = v.lids[i]!, shut = v.shut[i]!, n0 = 60 + i * 60, size = H * w, E = (p: readonly number[]) => { const o: number[] = []; for (let j = 0; j < p.length; j += 2) o.push(X + p[j]! * d * w, Y + p[j + 1]! * w); return o }
    const go = (p: readonly number[], a: number, load: number, n: number, press?: readonly number[]) => line(E(p), a, load, n0 + n, press, 0.4), base = (x: number) => 0.04 - 0.03 * x, bow = (x: number) => Math.max(0, 1 - x * x)
    const U = (x: number) => base(x) - 0.44 * open * bow(x) ** 0.66 * (1 - 0.12 * x), D = (x: number) => base(x) + 0.255 * bow(x) ** 0.9 * (1 + 0.14 * x), arc = (g: (x: number) => number, a: number, b: number, dy = 0) => { const p: number[] = []; for (let j = 0; j <= 9; j++) { const x = lerp(a, b, j / 9); p.push(x, g(x) + dy) } return p }
    /* the brow: short hairs along the bone, or along the way it was drawn */
    const fallIn = v.brow ? clamp(v.brow[i]!, -0.7, 0.7) : 0, hairs = Math.round(clamp(size * 0.8, 6, 24)), brow = [-1.12, -1.16 + fallIn * 0.62, -0.5, -1.44 + fallIn * 0.30, 0.35, -1.55 - fallIn * 0.08, 1.36, -1.06 - fallIn * 0.34]
    for (let j = 0; j < hairs; j++) {
      const t = (j + 0.6 * unit(seed, j, i)) / hairs
      curveAt(brow, t); const x = on.x, y = on.y
      curveAt(brow, Math.min(1, t + 0.08)); const a = Math.atan2(on.y - y, on.x - x) - lerp(0.7, 0.05, t) * (0.8 + 0.4 * unit(seed, j, 5)), l = 0.36 * (0.8 + 0.5 * unit(seed, j, 6)) * (1 - 0.35 * t), o = (unit(seed, j, 7) - 0.45) * 0.13 * (1 - t)
      go([x, y + o, x + Math.cos(a + 0.14) * l * 0.55, y + o + Math.sin(a + 0.14) * l * 0.55, x + Math.cos(a + 0.34) * l, y + o + Math.sin(a + 0.34) * l], 0.42, 1.15 - 0.35 * t, 100 + j, [0.7, 0.85, 0.1])
    }
    if (shut) {
      const h = shut > 0 ? -0.38 : 0.16, c = (x: number) => base(x) + (shut > 0 ? 0.1 : 0) + h * bow(x) ** 0.8
      go(arc(c, -1.02, 1.12), 1.05, 2.2, 0, [0.5, 1.1, 1.3, 1.3, 1, 0.5]); go(arc(c, -0.8, 1.05, -0.24), 0.48, 1.15, 1, [0.1, 0.8, 0.7, 0.2])
      if (size > 7) for (let j = 0; j < 7; j++) { const t = lerp(-0.4, 1.0, j / 6); go([t, c(t), t + 0.08, c(t) + 0.10, t + 0.2, c(t) + 0.15], 0.36, 1.2, 2 + j, [1, 0.6, 0.1]) }
      if (shut > 0 && size > 7) go(arc((x) => c(x) * 0.5 + 0.36, -0.6, 0.8), 0.38, 0.8, 10, [0.1, 0.7, 0.1])
      continue
    }
    go(arc(U, -1.04, 1.14), 1.0, 2.3, 0, [0.5, 0.9, 1.25, 1.35, 1.15, 0.5])
    if (size > 9) go(arc(U, -0.7, 1.0, -0.055), 0.5, 1.4, 1, [0.1, 0.9, 1.0, 0.3])
    go(arc(D, -0.96, 0.98), 0.42, 1.1, 2, [0.8, 0.3, 0.35, 0.9])
    if (size > 9) go(arc(D, -0.55, 0.9, 0.12), 0.34, 0.7, 3, [0.1, 0.6, 0.5, 0.1])
    // the fold over the heavy lid, and the hollow that runs from it to the nose
    go(arc((x) => U(clamp(x, -1, 1)) - (0.20 + 0.17 * bow(x)) * lerp(1.25, 1, Math.min(open, 1)), -1.0, 1.24), 0.52, 1.35, 4, [0.2, 0.8, 1.0, 0.9, 0.2])
    if (size > 12) { go([-0.9, 0.36, -0.4, 0.62, 0.25, 0.70, 0.85, 0.5], 0.34, 0.7, 5, [0.6, 0.6, 0.35, 0.05]); go([-1.02, 0.07, -1.2, 0.16, -1.1, 0.23], 0.52, 1.4, 6, [1, 0.8, 0.3]) }
    /* the iris looks out from under the lid */
    const R = 0.0615 / w, cx = clamp(-0.20 * 1 + v.gaze[0] * d * 1.0, -0.5, 0.4) * 1, cy = -0.075 + v.gaze[1], ring: number[][] = [[]]
    for (let j = 0; j <= 44; j++) { const a = -Math.PI / 2 + (j / 44) * Math.PI * 2, x = cx + Math.cos(a) * R, y = cy + Math.sin(a) * R; if (Math.abs(x) < 1 && y > U(x) + 0.03 && y < D(x) + 0.02) ring[ring.length - 1]!.push(x, y); else if (ring[ring.length - 1]!.length) ring.push([]) }
    ring.forEach((p, j) => { if (p.length > 5) go(p, 0.56, 1.5, 10 + j, [1.2, 0.7, 1.1]) })
    if (size > 8) for (let j = 0; j < 24; j++) { const a = (j / 24) * Math.PI * 2, dark = 0.5 - Math.sin(a) * 0.6, c = Math.cos(a), q = Math.sin(a), f = lerp(0.74, 0.44, clamp(dark)), x0 = cx + c * R * 0.97, y0 = cy + q * R * 0.97; if (y0 < U(clamp(x0, -1, 1)) + 0.02 || y0 > D(clamp(x0, -1, 1)) || dark < 0.1) continue; go([x0, y0, cx + c * R * f, cy + q * R * f], 0.36, 0.6 + 0.9 * dark, 14 + j, [0.9, 0.4]) }
    const pr = R * 0.42, turns = size > 9 ? 4 : 2
    for (let j = 0; j < turns; j++) { const p: number[] = [], c = pr * (1 - j / turns); for (let q = 0; q <= 12; q++) { const a = (q / 12) * Math.PI * 2 + 0.7; p.push(cx + Math.cos(a) * c, Math.max(U(cx) + 0.05, cy + Math.sin(a) * c)) } go(p, Math.max(0.4, (size * pr * 0.34) / (s.firm * lerp(0.46, 1, ease(20, 150, H)))), 2.3, 40 + j, [1, 1]) }
    // the lid throws its shade on the ball
    if (size > 9) for (let j = 0; j < 14; j++) { const x = lerp(-0.86, 0.92, j / 13), y = U(x) + 0.03, l = 0.10 + 0.07 * Math.abs(x); go([x - 0.03, y, x + 0.07, y + l], 0.34, 1.05, 50 + j, [1, 0.2]) }
  }
}

/* ------------------------------------------------------------------ hair */

interface Ribbon {
  /** the way it runs, before it waves */
  way: (t: number) => Pt
  lines: number
  /** half width, swing and phase (in turns) at t, all in head units */
  wide: (t: number) => number
  swing: (t: number) => number
  phase: (t: number) => number
  /** 0..1.4: how hard the pen presses at t */
  press: (t: number, g: number) => number
  w: number
  load: number
  seed: number
  /** how much sooner the outer hairs end */
  frayed: number
  /** it comes from the parting */
  combed?: boolean
}
interface Laid { poly: number[]; x0: number; y0: number; x1: number; y1: number }

/** Draw one ribbon behind those that already lie there; returns its own shape. */
function lay(s: Stage, v: Sitting, q: Ribbon, before: readonly Laid[], nib: (w: number, load: number, n: number) => Nib): Laid {
  const { on: at } = frameIn(v), { H } = v, n = 64, L: number[] = [], R: number[] = [], cx: number[] = [], cy: number[] = [], nx: number[] = [], ny: number[] = [], hw: number[] = [], bend: number[] = []
  for (let i = 0; i <= n; i++) {
    const t = i / n, [x, y] = q.way(t), [xa, ya] = q.way(Math.max(0, t - 0.02)), [xb, yb] = q.way(Math.min(1, t + 0.02)), m = Math.hypot(xb - xa, yb - ya) || 1, a = -(yb - ya) / m, b = (xb - xa) / m, z = Math.sin(q.phase(t) * Math.PI * 2), sw = q.swing(t), loose = clamp(sw / 0.05)
    cx.push(x + a * z * sw); cy.push(y + b * z * sw); nx.push(a); ny.push(b); bend.push(z * loose); hw.push(q.wide(t) * lerp(1, 0.30 + 0.86 * Math.abs(z), loose))
    L.push(cx[i]! + a * hw[i]!, cy[i]! + b * hw[i]!); R.push(cx[i]! - a * hw[i]!, cy[i]! - b * hw[i]!)
  }
  const poly = at2([...L, ...flip(R)], at), box = poly.reduce((b, c, i) => (i % 2 ? { ...b, y0: Math.min(b.y0, c), y1: Math.max(b.y1, c) } : { ...b, x0: Math.min(b.x0, c), x1: Math.max(b.x1, c) }), { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity })
  const near = before.filter((p) => p.x0 < box.x1 && p.x1 > box.x0 && p.y0 < box.y1 && p.y1 > box.y0), asPath = near.map((p) => p.poly as unknown as Path)
  for (let j = 0; j < q.lines; j++) {
    // combed hair does not begin on one line: some start later, every fourth is missing
    const u = (k: number) => unit(q.seed, j, k); if (q.combed && q.lines > 3 && u(9) < 0.25) continue
    const g = q.lines > 1 ? ((j + (q.combed ? 0.9 : 0.34) * (u(1) - 0.5)) / (q.lines - 1)) * 2 - 1 : 0, stop = Math.round(n * (1 - q.frayed * (0.25 + 0.75 * u(2)) * (0.35 + 0.65 * Math.abs(g)))), from = Math.round(n * (q.combed ? 0.015 + 0.19 * u(3) : 0.03 * u(3) * (Math.abs(g) < 0.9 ? 1 : 0)))
    let p: number[] = [], w: number[] = [], piece = 0
    const end = () => { if (w.length > 3) { w[0]! *= 0.4; w[w.length - 1]! *= 0.2; trace(s.ink, p, nib(q.w, q.load, q.seed + j * 7 + piece++), w, Math.max(2.4, H * 0.022), 0.5) } p = []; w = [] }
    for (let i = from; i <= stop; i++) {
      const t = i / n, press = q.press(t, g), [X, Y] = [cx[i]! + nx[i]! * g * hw[i]!, cy[i]! + ny[i]! * g * hw[i]!], [x, y] = at(X, Y)
      if (press < 0.06 || asPath.some((o, k) => x > near[k]!.x0 && x < near[k]!.x1 && y > near[k]!.y0 && y < near[k]!.y1 && inside(o, x, y))) { end(); continue }
      // the outside of a bend carries the ink
      const out = clamp(g * bend[i]!, -1, 1), loose = Math.abs(bend[i]!)
      p.push(x, y); w.push(press * lerp(1, 0.42 + 1.05 * Math.max(0, out) ** 1.6 + 0.12 * (1 - loose), Math.min(1, loose * 1.4)))
    }
    end()
  }
  return { poly, ...box }
}
const at2 = (p: number[], at: (X: number, Y: number) => Pt): number[] => { const o: number[] = []; for (let i = 0; i < p.length; i += 2) o.push(...at(p[i]!, p[i + 1]!)); return o }

function drawLocks(s: Stage, v: Visage, part: Parts) {
  const { ink, light } = s, { H, seed } = v, { on: at } = frameIn(v), fine = lerp(0.5, 1, ease(20, 150, H)), curly = v.cut === 1, mask = edge(part.hair)
  const nib = (w: number, load: number, n: number): Nib => ({ w: s.firm * w * fine, load, color: GALL, mask, seed: hash(seed, 900 + n) }), many = H > 95 ? 6 : H > 48 ? 5 : 3, laid: Laid[] = []
  const shady = (d: number) => (d * v.side * light[0] < 0 ? 1 : 0)
  for (const d of [1, -1]) {
    const locks = d > 0 ? (H > 40 ? 6 : 3) : H > 40 ? 3 : 2, u = (n: number, l = 0) => unit(seed, d + 2, l, n), order = Array.from({ length: locks }, (_, l) => l).sort((a, b) => u(1, a) - u(1, b)), base = u(2)
    for (const l of order) {
      const k = (l + 0.5) / locks, end = v.end * lerp(0.80, 1.06, u(3, l)) + (curly ? 0 : 0.05 * l), long = curly ? lerp(0.27, 0.33, u(4, l)) : lerp(0.44, 0.56, u(4, l)), swing = (curly ? 0.052 : 0.060 + 0.030 * k) * (d > 0 ? 1 : 0.72) * lerp(0.85, 1.2, u(5, l)), wide = (d > 0 ? 0.072 : 0.046) * lerp(0.9, 1.2, u(6, l))
      const yOf = (t: number) => (t < TEMPLE ? -0.42 : lerp(-0.42, end, (t - TEMPLE) / (1 - TEMPLE))), away = (t: number) => ease(0.2, 1, (yOf(t) - 0.5) / Math.max(0.3, end - 0.5)) * (k - 0.35) * 0.22 * (curly ? 0.4 : 1)
      // the crown catches the light in a band, more of it on the side that faces the lamp
      const shine = shady(d) ? [0.09, 0.17] : [0.12, 0.27], a0 = shine[0]! + 0.05 * (u(8, l) - 0.5), a1 = shine[1]! + 0.06 * (u(9, l) - 0.5)
      laid.push(lay(s, v, {
        way: (t) => { const [x, y] = fall(v, d, clamp(k), end, t); return [x + d * away(t), y] }, lines: many, combed: true, seed: hash(seed, d + 2, l), frayed: 0.30, w: 0.66, load: 1.55 * (shady(d) ? 1.06 : 0.92),
        wide: (t) => lerp(lerp(0.29, 0.40, clamp(t * 5)) / locks * (d > 0 ? 1.12 : 0.62) * lerp(0.58, 0.96, u(11, l)), wide, ease(TEMPLE * 0.7, TEMPLE + 0.2, t)) * lerp(1, 0.55, ease(0.82, 1, t)),
        swing: (t) => swing * ease(-0.36, 0.42, yOf(t)) * (t < TEMPLE ? 0 : 1), phase: (t) => yOf(t) / long + base + 0.17 * l + 0.10 * u(7, l),
        press: (t, g) => { const m = (a0 + a1) / 2 + 0.03 * g, h = Math.abs(t - m) / (a1 - a0), dim = lerp(Math.abs(g) > 0.55 || shady(d) ? 0.20 : 0.05, 0.86, ease(0.25, 1.15, h)); return (t < TEMPLE + 0.05 ? lerp(dim, 1, ease(TEMPLE - 0.08, TEMPLE + 0.05, t)) : 1) * (shady(d) ? 1.05 : 0.82) * lerp(1.0, 0.72, ease(0.75, 1, t)) },
      }, laid, nib))
    }
    /* what flies away from the mass: lighter, wider bends, each for itself */
    if (H > 40) for (let f = 0; f < (d > 0 ? 3 : 2); f++) {
      const w = (n: number) => unit(seed, d + 5, f, n), y0 = lerp(0.10, 0.85, (f + w(1)) / 3) * (curly ? 0.7 : 1), [x0] = beside(v, d, 0.86, y0), reach = lerp(0.16, 0.42, w(2)) * (d > 0 ? 1 : 0.6), drop = lerp(0.62, 1.0, w(3)) * (curly ? 0.6 : 1), P = [x0 - d * 0.03, y0 - 0.12, x0 + d * 0.04, y0 + drop * 0.12, x0 + d * reach * 0.6, y0 + drop * 0.42, x0 + d * reach, y0 + drop * 0.75, x0 + d * reach * 0.94, y0 + drop], long = drop / (curly ? 0.30 : 0.46), ph = w(4)
      lay(s, v, { way: (t) => { curveAt(P, t); return [on.x, on.y] }, lines: H > 95 ? 4 : 3, seed: hash(seed, d + 7, f), frayed: 0.55, w: 0.52, load: 1.35, wide: (t) => 0.050 * lerp(1, 0.3, t), swing: (t) => 0.075 * ease(0, 0.35, t) * (d > 0 ? 1 : 0.75), phase: (t) => t * long + ph, press: (t) => ease(0, 0.12, t) * lerp(1, 0.7, t) }, laid, nib)
    }
  }
  // the dark between the hair and the neck, which sets the jaw in the light
  if (H > 30) for (const d of [1, -1]) for (let i = 0; i < (d > 0 ? 30 : 12); i++) {
    const u = (n: number) => unit(seed, d + 9, i, n), y0 = lerp(0.30, 1.05, u(1)) * (curly ? 0.8 : 1), l = lerp(0.12, 0.30, u(2)), x = (y: number) => d * (row(v.b, y, d > 0 ? 1 : 0) + lerp(-0.02, d > 0 ? 0.16 : 0.07, u(3)) + 0.02 * Math.sin(y * 13 + i)), p = [x(y0), y0, x(y0 + l * 0.5), y0 + l * 0.5, x(y0 + l), y0 + l], q = at(p[2]!, p[3]!)
    if (laid.some((z) => q[0] > z.x0 && q[0] < z.x1 && q[1] > z.y0 && q[1] < z.y1 && inside(z.poly as unknown as Path, q[0], q[1])) && u(4) < 0.75) continue
    trace(ink, at2(p, at), nib(0.72, 1.9, 600 + i + (d > 0 ? 0 : 60)), [0.4, 1.1, 0.2], 3)
  }
  // the round of the skull itself
  for (const d of [1, -1]) { const p: number[] = []; for (let i = 0; i <= 12; i++) p.push(...at(...overSkull(d, 1.0, i / 12))); trace(ink, p, nib(shady(d) ? 0.72 : 0.48, 1.5, 690 + d), [0.7, 0.8, 0.7, 0.9, 1], 4); if (H > 60) trace(ink, p.map((c, i) => c + (i % 2 ? -1 : d * v.side) * H * 0.012), nib(0.36, 0.8, 694 + d), [0.05, 0.8, 0.5, 0.8, 0.1], 5, 3) }
  // the parting, and a few hairs that will not lie down
  for (let i = 0; i < (H > 40 ? 9 : 4); i++) { const t = (i + 0.8 * unit(seed, i, 42)) / 9.5, d = i % 2 ? 1 : -1, w = 0.05 + 0.95 * t, from = 0.09 * unit(seed, i, 43), l = 0.10 + 0.14 * unit(seed, i, 41); trace(ink, at2([...overSkull(d, w, from), ...overSkull(d, w, from + l * 0.5), ...overSkull(d, w, from + l)], at), nib(0.46, 1.15, 700 + i), [0.5, 0.9, 0.05], 3) }
  if (H > 60) for (let i = 0; i < 5; i++) {
    const u = (n: number) => unit(seed, i, 50 + n), y0 = lerp(-0.42, -0.05, u(1)), l = lerp(0.35, 0.75, u(2)), p: number[] = []
    // little curls that came loose at the temple and cross the cheek
    for (let j = 0; j <= 14; j++) { const t = j / 14, y = y0 + l * t; p.push(...at(row(v.b, y, 1) - 0.015 - 0.055 * u(3) * t + 0.026 * Math.sin(t * 9 + i * 1.3) * ease(0, 0.4, t), y)) }
    trace(ink, p, nib(0.42, 1.25, 740 + i), [0.2, 0.9, 0.5, 0.9, 0.1], 3, 0.6)
  }
}

/* ------------------------------------------------------------------ neck, shoulders and what is worn */

/** The lower it is the sooner the pen stops: the neck is worked, the shoulders are found in a few long lines, the dress is only begun. */
export function drawBust(s: Stage, v: Visage, neck: number, cloth: number) {
  const { ink, light } = s, { H, seed } = v, { on: at, own } = frameIn(v), nib = (w: number, load: number, n: number, mask: number): Nib => ({ w: s.firm * w, load, color: GALL, mask, seed: hash(seed, 3000 + n) })
  const line = (p: readonly number[], w: number, load: number, n: number, mask: number, press: readonly number[], shake = 1) => trace(ink, at2([...p], at), nib(w, load, n, mask), press, Math.max(3, H * 0.03), shake), N = Mask.edge(neck, 0), C = Mask.edge(cloth, 0)
  const far = (y: number) => -row(v.b, y, 2), near = (y: number) => row(v.b, y, 3), side = (f: (y: number) => number, a: number, b: number, n: number, dx = 0) => { const o: number[] = []; for (let i = 0; i <= n; i++) { const y = lerp(a, b, i / n); o.push(f(y) + dx, y) } return o }
  /* a neck is a column with the jaw's shadow across it: hoops that go round it, then the two cords and the pit between them */
  const c = [at(far(2) - 0.1, 0.7), at(near(2) + 0.1, 0.7), at(far(2) - 0.1, 2.2), at(near(2) + 0.1, 2.2)], x0 = Math.min(...c.map((q) => q[0])), y0 = Math.min(...c.map((q) => q[1])), box = { x: x0, y: y0, w: Math.max(...c.map((q) => q[0])) - x0, h: Math.max(...c.map((q) => q[1])) - y0 }, r = new Relief(box, H / 26), face = land(v)
  r.form(box, (x, y) => {
    const [X, Y] = own(x, y), h = face(X, Y)
    // the chin stands well in front of the neck, and its shadow falls there
    if (h > 0) return (h + 0.34) * H
    const a = far(Y), b = near(Y), m = (a + b) / 2, w = (b - a) / 2, u = (X - m) / w
    if (Math.abs(u) > 1) return -1
    const chest = ease(1.22, 1.62, Y)
    return H * (lerp(0.06, 0.10, chest) + lerp(0.62, 0.30, chest) * w * Math.sqrt(1 - Math.abs(u) ** lerp(2.2, 3.6, chest)) + 0.030 * G(X, Y, lerp(0.42, 0.13, clamp((Y - 0.95) / 0.5)), Y, 0.07, 1) * ease(1.5, 1.3, Y) - 0.035 * G(X, Y, 0.09, 1.47, 0.07, 0.07) + 0.022 * G(X, Y, 0.62, 1.50, 0.42, 0.05) + 0.020 * G(X, Y, -0.32, 1.54, 0.26, 0.05))
  })
  r.light(s.key, { reach: H * 0.62, from: 0.80, to: 0.0, cast: 0.60 })
  const pitch = clamp(H * 0.024, 2.6, 5.2), under = (x: number, y: number) => { const [X, Y] = own(x, y); return (v.cut < 2 ? 0.30 * Math.exp(-Math.max(0, row(v.b, Y, 1) - X) / 0.12) : 0) * ease(1.7, 1.2, Y) + 0.12 * ease(0.32, 0, Y - 0.975 + 0.5 * ((X - 0.2) / 0.62) ** 2) - 0.30 * ease(1.55, 2.0, Y) }
  model(ink, r, { angle: (s.angle - 20) * RAD, pitch, w: s.hatch * 0.56, load: 0.82, mask: Mask.inside(neck), seed: hash(seed, 3), light, bend: 0.75, len: H * 0.5, bare: 0.24, also: under })
  model(ink, r, { angle: (s.angle + 4) * RAD, pitch: pitch * 0.96, w: s.hatch * 0.52, load: 0.8, mask: Mask.inside(neck), seed: hash(seed, 4), light, bend: 0.6, len: H * 0.3, bare: 0.60, also: under })
  if (s.metal) for (const [q, turn, bare] of [[0, -8, 0.34], [1, -30, 0.50]] as const) model(ink, r, { angle: (s.angle + turn) * RAD, pitch: pitch * 0.9, w: s.hatch * 0.8, load: 1.1, mask: Mask.inside(neck), seed: hash(seed, 6 + q), light, bend: 0.65, len: H * 0.26, bare, also: under })
  line(side(far, 0.98, 1.42, 6), 0.72, 1.6, 1, N, [0.9, 0.8, 0.6, 0.7]); line(side(near, 0.95, 1.40, 6), 0.62, 1.6, 2, N, [1, 0.8, 0.7])
  line([0.50, 1.02, 0.40, 1.18, 0.24, 1.36, 0.13, 1.47], 0.46, 1.15, 3, N, [0.1, 0.8, 1, 0.7]); line([0.02, 1.16, 0.03, 1.32, 0.05, 1.46], 0.4, 0.95, 4, N, [0.1, 0.7, 0.8])
  line([0.05, 1.465, 0.085, 1.50, 0.135, 1.465], 0.5, 1.4, 5, N, [0.6, 1.1, 0.5]); line([0.15, 1.485, 0.42, 1.47, 0.72, 1.485, 1.02, 1.46], 0.42, 0.95, 6, N, [0.9, 0.5, 0.45, 0.05]); line([0.03, 1.50, -0.16, 1.53, -0.36, 1.57], 0.4, 0.9, 7, N, [0.9, 0.5, 0.05])
  /* the shoulders, searched for */
  const low = v.sill ?? 3.0; for (let k = 0; k < 3; k++) for (const [f, a, b, e] of [[far, 1.38, low, 0], [near, 1.38, v.sill ?? 2.9, 1]] as const) line(side(f, a + 0.05 * k, b - 0.35 * k * unit(seed, k, e), v.sill ? 15 : 9, (e ? 1 : -1) * 0.016 * k), k ? 0.38 : 0.84, k ? 0.8 : e ? 1.9 : 1.5, 20 + k * 2 + e, Mask.edge(cloth, 0), k ? [0.1, 0.8, 0.5, 0.6, 0.05] : [0.5, 0.95, 1.1, 0.95, 0.5, 0.05], k ? 3 : 1.4)
  /* the shift is gathered on a cord; its pleats are short and soon die */
  const hem = (dy: number, w: number, load: number, n: number) => { const o: number[] = []; for (let i = 0; i <= 14; i++) { const X = lerp(-0.60, 0.84, i / 14); o.push(X, topOf(v, X) + dy * (1 - 0.5 * Math.abs((X - 0.12) / 0.74))) } line(o, w, load, n, C, [0.4, 1, 0.8, 1.1, 0.9, 1, 0.4]) }
  hem(0, 0.72, 1.6, 40); hem(0.055, 0.42, 1.05, 41)
  for (let i = 0; i < 34; i++) {
    const a = lerp(-0.97, 0.97, (i + 0.6 * unit(seed, i, 8)) / 34), X = 0.12 + a * 0.72, Y = topOf(v, X) + 0.055, l = (0.06 + 0.42 * unit(seed, i, 9) ** 2.4) * (1 - 0.35 * Math.abs(a)), lean = a * 0.5
    line([X, Y, X + lean * l * 0.5 + 0.006, Y + l * 0.5, X + lean * l, Y + l], 0.44, 1.2, 50 + i, Mask.inside(cloth), [1.1, 0.7, 0.05])
  }
  // the mantle comes over the near shoulder: a few folds that follow it and are then left
  for (let i = 0; i < 8; i++) { const t = i / 7, X = lerp(1.0, 1.78, t); line([X, 1.50 + 0.36 * t, X - 0.04, 1.86 + 0.22 * t, X - lerp(0.26, 0.06, t), 2.26 + 0.12 * t, X - lerp(0.62, 0.16, t), 2.76], i % 3 ? 0.4 : 0.7, i % 3 ? 1 : 1.6, 90 + i, Mask.inside(cloth), [0.6, 1, 0.5, 0.05], 2) }
  // in a frame there is room for the arms: one laid over the other, the hand at rest on the sleeve
  if (low > 3.9 && v.sill) {
    const I = Mask.inside(cloth), t = low - 4.6
    for (const [n, w, p] of [[120, 0.75, [1.62, 3.05, 1.18, 3.42, 0.62, 3.58, 0.10, 3.60]], [121, 0.85, [1.78, 3.92, 1.20, 4.06, 0.56, 4.02, 0.06, 3.92]], [122, 0.75, [-1.42, 3.12, -1.10, 3.52, -0.72, 3.74, -0.40, 3.80]], [123, 0.85, [-1.60, 4.02, -0.92, 4.24, -0.20, 4.26, 0.42, 4.14]],
      [124, 0.8, [0.10, 3.60, -0.10, 3.54, -0.34, 3.58, -0.52, 3.70, -0.60, 3.80]], [125, 0.6, [0.06, 3.92, -0.16, 3.96, -0.34, 3.94]]] as [number, number, number[]][]) line(p, w, 1.7, n, I, [0.4, 1, 0.9, 0.4], 1.2)
    for (let k = 0; k < 4; k++) line([-0.18 - 0.03 * k, 3.60 + 0.085 * k, -0.40 - 0.02 * k, 3.66 + 0.085 * k, -0.62 + 0.05 * k, 3.82 + 0.05 * k], 0.5, 1.5, 130 + k, I, [0.3, 1, 0.8], 0.8)
    for (let k = 0; k < 7; k++) { const X = lerp(1.45, 0.45, k / 6); line([X, 3.30 + 0.05 * k, X - 0.10, 3.62, X - 0.02, 3.98], 0.44, 1.2, 140 + k, I, [0.2, 0.9, 0.3], 1) }
    for (let k = 0; k < 9; k++) { const X = lerp(-1.25, 1.55, k / 8); line([X * 0.72, 2.62 + 0.3 * unit(seed, k, 15), X * 0.9, 3.0, X, 3.36], 0.44, 1.1, 150 + k, I, [0.05, 0.9, 0.2], 1.6); if (t > -0.3) line([X * 1.04, 4.30, X * 1.10, low - 0.04], 0.44, 1.1, 160 + k, I, [0.9, 0.3], 1) }
  }
  const b = new Relief({ x: box.x - H * 0.6, y: at(0, 1.5)[1], w: box.w + 1.2 * H, h: H * (v.sill ? low - 1.5 : 1.5) }, H / 10)
  b.form(b.box, (x, y) => { const [X, Y] = own(x, y), a = far(Y), e = near(Y), u = (X - (a + e) / 2) / ((e - a) / 2); return Math.abs(u) > 1 ? -1 : H * (0.4 + 0.55 * Math.sqrt(1 - Math.abs(u) ** 2.6) + 0.04 * Math.sin(X * 11 - Y * 4)) })
  b.light(s.key, { reach: 0 })
  for (const [q, turn, bare] of ([[0, 0, 0.22], [1, 12, 0.34], [2, -11, 0.46]] as const).slice(0, s.metal ? 3 : 1)) model(ink, b, { angle: (s.angle + turn) * RAD, pitch: clamp(H * 0.034, 4, s.metal ? 5 : 7) * (1 - 0.06 * q), w: s.hatch * 0.74, load: s.metal ? 1.1 : 0.85, mask: Mask.inside(cloth), seed: hash(seed, 5, q), light, bend: 0.2, len: H * 0.5, bare, also: (x, y) => { const [X, Y] = own(x, y); return 0.22 * ease(0.7, 1.7, X) * ease(2.6, 1.6, Y) - (v.sill ? 0.18 * ease(1.9, 2.7, Y) * ease(4.4, 3.8, Y) : 0.7 * ease(1.9, 2.7, Y)) } })
}

/* ------------------------------------------------------------------ measuring */

/** The head divided as he taught it: crown, hair line, brow, foot of the nose, mouth, chin, ruled lightly across and read off at the side. */
export function proportions(s: Stage, v: Sitting, mask: number, load = 0.5) {
  const { ink } = s, { H, seed } = v, { on: at } = frameIn(v), nib = (w: number, l: number, n: number): Nib => ({ w: s.firm * w, load: l, color: GALL, mask, seed: hash(seed, 2000 + n) })
  const line = (a: number, b: number, c: number, d: number, w: number, l: number, n: number, past = 6) => rule(ink, ...at(a, b), ...at(c, d), nib(w, l, n), past), marks = [-1.02, -0.70, v.eyes[1] - 0.20, v.nose[1] + 0.02, v.mouth[1], 0.965], x = -0.98
  marks.forEach((y, i) => { const end = i === 0 || i === 5; line(end ? 1.0 : 0.72, y, x, y, 0.27, load * (end ? 1.15 : 0.8), 1 + i, 4); line(x - 0.02, y, x + 0.02, y, 0.4, load * 1.7, 10 + i, 1) })
  line(x, marks[0]!, x, marks[5]!, 0.33, load * 1.25, 20, 3); line(-0.045, -1.16, -0.045, 1.1, 0.27, load * 0.8, 21)
  if (H > 90) for (const [i, ch] of [...'abcde'].entries()) { const [X, Y] = at(x - 0.05, (marks[i]! + marks[i + 1]!) / 2); write(ink, ch, X + 5, Y + 3, 30, { size: 8, seed: seed + i, ink: 1.0, mask: Mask.open }) }
}
