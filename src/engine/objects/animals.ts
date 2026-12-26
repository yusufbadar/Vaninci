/**
 * Animals: cat, dog, fish, butterfly, bird. A doodle is read from its geometry; what the recogniser knows makes it surer.
 * Every part is a hint and may be missing. All in board units.
 *
 *   cat, dog    eyeL, eyeR [x, y]   mouth [x0,y0, mx,my, x1,y1]   nose [x, y, w, h]   head [x, y, rx, ry]
 *               roles: outline, head, body, ear, eye, pupil, nose, mouth, tongue, whisker, leg, tail
 *               A head alone gets an animal sitting under it. Of a side view the doodle settles where it is, how large, which way it looks,
 *               whether it stands, sits or lies, how it carries its tail and what colour it is (stanceOf); the animal itself is a sound one,
 *               whatever was drawn of it. One outline is painted as it is only where nothing may be invented.
 *   fish        body [cx, cy, rx, ry, tilt]   eye [x, y, r]       roles: outline, eye, mouth, fin, scale
 *   butterfly   body [x0,y0, x1,y1] head first                     roles: wing, body, head, antenna
 *   bird        head [x, y, r]   body [x, y, rx, ry]   beak [x0,y0, x1,y1] tip last   eye [x, y]   legs [x0,y0, x1,y1] * n
 *               roles: outline, head, body, beak, eye, wing, tail, leg
 *               Marks of two strokes with no body belong to sky.bird.
 *
 * Strokes without a role are guessed at; whatever is still unknown is drawn as the visitor drew it.
 */
import { lightness, mix, shade } from '../color.ts'
import type { Easel } from '../compose.ts'
import { box, curve, ellipse, length, path, resample } from '../shapes.ts'
import type { Look } from '../style.ts'
import { Material, type CleanStroke, type Fill, type Flow, type Path, type RGB, type SceneObject } from '../types.ts'
import { bird as gull } from './sky.ts'
import { Ink, RAYS, TURN, area, at, blend, blob, chunks, clamp, crayon, frame, holds, into, lerp, longest, mid, piece, place, radii, ramp, readEyes, readLips, ribbon, rim, ring, roomy, shadeSide, soundHead, strokesOf, sweep, swell, thin, tones, tube, turnRight, weigh, whim, type Frame, type Lips, type Sight, type Tones } from './beings.ts'

/* ------------------------------------------------------------------ reading a beast */

interface Ear { tip: [number, number]; a0: number; a1: number; side: number; shape: Path | null; ink: CleanStroke | null }
interface Beast {
  f: Frame; r: Float32Array; shake: Float32Array; ears: Ear[]; eyes: Sight[]; lips: Lips | null; nose: number[] | null
  body: Path | null; legs: number[][]; tail: number[] | null
  /** a side view drawn as one outline */
  whole: Path | null
  /** which way it goes: 1 right, -1 left */
  F: number
  by: Map<string, CleanStroke[]>
  /** on how many legs one outline stands, 0: none seen */
  steps: number
  /** the side a head of its own was drawn on, 0: none */
  look: number
}

/** The tightest band round a set of points, every `step`-th of them. */
function hull(p: ArrayLike<number>, step = 1): number[] {
  const q: [number, number][] = []; for (let i = 0; i < p.length; i += 2 * step) q.push([p[i]!, p[i + 1]!])
  q.sort((a, b) => a[0] - b[0] || a[1] - b[1])
  const half = (list: [number, number][]) => { const h: [number, number][] = []; for (const c of list) { while (h.length > 1) { const a = h[h.length - 2]!, b = h[h.length - 1]!; if ((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) > 0) break; h.pop() } h.push(c) } return h.slice(0, -1) }
  return [...half(q), ...half([...q].reverse())].flat()
}
export const hullArea = (p: ArrayLike<number>): number => area(hull(p, 2))
/** How far a stroke strays from a closed line, on average. */
function strays(s: CleanStroke, p: ArrayLike<number>): number {
  let sum = 0, n = 0; const m = p.length
  for (let k = 0; k < s.pts.length; k += 4) {
    let best = Infinity; const x = s.pts[k]!, y = s.pts[k + 1]!
    for (let i = 0; i < m; i += 2) { const ax = p[i]!, ay = p[i + 1]!, dx = p[(i + 2) % m]! - ax, dy = p[(i + 3) % m]! - ay, t = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1), 0, 1); best = Math.min(best, Math.hypot(x - ax - dx * t, y - ay - dy * t)) }
    sum += best; n++
  }
  return sum / Math.max(1, n)
}
/** Several open strokes that together run round an animal, joined end to end. */
function chain(strokes: CleanStroke[], b: { w: number; h: number }): Path | null {
  const left = [...strokes].filter((s) => s.box.w + s.box.h > (b.w + b.h) * 0.12).sort((p, q) => q.pts.length - p.pts.length), out: number[] = left.length ? [...left.shift()!.pts] : []
  while (left.length) {
    const x = out[out.length - 2]!, y = out[out.length - 1]!; let best = Infinity, at0 = -1, back = false
    left.forEach((s, k) => { const n = s.pts.length, d0 = Math.hypot(s.pts[0]! - x, s.pts[1]! - y), d1 = Math.hypot(s.pts[n - 2]! - x, s.pts[n - 1]! - y); if (Math.min(d0, d1) < best) { best = Math.min(d0, d1); at0 = k; back = d1 < d0 } })
    if (best > Math.hypot(b.w, b.h) * 0.3) break
    const p = left.splice(at0, 1)[0]!.pts; for (let k = 0; k < p.length; k += 2) { const j = back ? p.length - 2 - k : k; out.push(p[j]!, p[j + 1]!) }
  }
  return out.length > 12 && area(out) > b.w * b.h * 0.24 ? path(out) : null
}
const centre = (p: ArrayLike<number>) => { const b = box(p); return [b.x + b.w / 2, b.y + b.h / 2] as const }

/** Half skulls, crown to chin, ears apart. */
const CAT = [0, -0.88, 0.32, -0.91, 0.6, -0.84, 0.84, -0.6, 0.97, -0.22, 1.0, 0.12, 0.95, 0.42, 0.78, 0.7, 0.5, 0.9, 0.24, 0.99, 0, 1]
const DOG = [0, -1, 0.36, -0.97, 0.66, -0.84, 0.86, -0.56, 0.93, -0.2, 0.89, 0.16, 0.78, 0.44, 0.66, 0.7, 0.45, 0.92, 0.2, 0.995, 0, 1]

/** Open lines that may be two halves of one outline: lines, not bands of paint, and at most the 24 longest, for every two of them are tried. */
export const joinable = (strokes: CleanStroke[], b: { w: number; h: number }): CleanStroke[] => longest(strokes.filter((s) => s.thin && !s.closed && s.box.w + s.box.h > (b.w + b.h) * 0.2), 24)
/** Every lowest point of a stroke is a foot. A long zigzag has them without number: then `most` of them, evenly spaced. */
export function feetOf(s: Pick<CleanStroke, 'pts' | 'box'>, most: number): [number, number][] {
  const p = s.pts, m = p.length / 2, top = s.box.y, h = s.box.h, feet: [number, number][] = []
  let up = true, best = 0
  for (let k = 0; k < m; k++) { const yy = p[k * 2 + 1]!; if (up) { if (yy > p[best * 2 + 1]! || k === 0) best = k; else if (yy < p[best * 2 + 1]! - h * 0.42) { feet.push([p[best * 2]!, p[best * 2 + 1]!]); up = false; best = k } } else if (yy < p[best * 2 + 1]!) best = k; else if (yy > p[best * 2 + 1]! + h * 0.42) { up = true; best = k } }
  if (up && p[best * 2 + 1]! > top + h * 0.6) feet.push([p[best * 2]!, p[best * 2 + 1]!])
  return feet.length <= most ? feet : Array.from({ length: most }, (_, k) => feet[Math.round((k * (feet.length - 1)) / Math.max(1, most - 1))]!)
}
/** Does the bottom of a drawing rise between legs? `most` columns of ink are looked at, whatever was drawn. */
function legsUnder(strokes: CleanStroke[], b: { x: number; y: number; w: number; h: number }): boolean {
  const N = 40, low = new Float32Array(N).fill(-1e9)
  for (const s of longest(strokes, 40)) for (let k = 0; k + 3 < s.pts.length; k += 2) for (let j = 0; j < 6; j++) { const q = clamp(Math.floor(((lerp(s.pts[k]!, s.pts[k + 2]!, j / 6) - b.x) / Math.max(1, b.w)) * N), 0, N - 1); low[q] = Math.max(low[q]!, lerp(s.pts[k + 1]!, s.pts[k + 3]!, j / 6)) }
  const middle = [...low.slice(12, 28)].filter((v) => v > -1e8).sort((p, q) => p - q), rise = middle.length ? (b.y + b.h - middle[Math.floor(middle.length * 0.3)]!) / Math.max(1, b.h) : 0
  // a ring that fills the drawing is a head between hanging ears
  return strokes.length > 3 && rise > 0.22 && !strokes.some((s) => (s.closed || roomy(s.pts)) && s.box.w > b.w * 0.4 && s.box.h > b.h * 0.6)
}
/** One line round body and legs: its lower edge comes down at either end and rises in between, but not to the top as between two hanging ears. */
function onLegs(p: ArrayLike<number>, b: { x: number; y: number; w: number; h: number }): boolean {
  const N = 40, low = new Float32Array(N).fill(-1e9), m = p.length / 2
  for (let k = 0; k < m; k++) { const n = (k + 1) % m; for (let j = 0; j < 8; j++) { const q = clamp(Math.floor(((lerp(p[k * 2]!, p[n * 2]!, j / 8) - b.x) / Math.max(1, b.w)) * N), 0, N - 1); low[q] = Math.max(low[q]!, lerp(p[k * 2 + 1]!, p[n * 2 + 1]!, j / 8)) } }
  const foot = (i: number, j: number) => Math.max(...low.slice(i, j)) > b.y + b.h * 0.86, middle = [...low.slice(12, 28)].filter((v) => v > -1e8).sort((x, y) => x - y), rise = middle.length > 8 ? (b.y + b.h - middle[Math.floor(middle.length * 0.4)]!) / Math.max(1, b.h) : 0
  return rise > 0.17 && rise < 0.6 && foot(0, 16) && foot(24, N)
}
/**
 * Does it stand on legs? Along its lower edge several narrow places reach the ground and the edge rises between them. A round head has
 * one, its chin; two ears that hang beside a head reach down at the very sides, and what lies between them is as wide as the head.
 */
export function standsOn(strokes: CleanStroke[], b: { x: number; y: number; w: number; h: number }): { feet: number; /** how far the belly rises between them, in heights of the drawing */ rise: number } {
  const N = 48, low = new Float32Array(N).fill(-1e9), G = b.y + b.h
  for (const s of longest(strokes, 60)) { const p = s.pts, n = p.length; for (let k = 0; k < n; k += 2) { const last = k + 2 >= n; if (last && !s.closed) break; const X = last ? p[0]! : p[k + 2]!, Y = last ? p[1]! : p[k + 3]!, m = Math.max(1, Math.min(48, Math.ceil((Math.abs(X - p[k]!) / Math.max(1, b.w)) * N * 2))); for (let j = 0; j <= m; j++) { const q = clamp(Math.floor(((lerp(p[k]!, X, j / m) - b.x) / Math.max(1, b.w)) * N), 0, N - 1); low[q] = Math.max(low[q]!, lerp(p[k + 1]!, Y, j / m)) } } }
  // from one low place to the next, when the edge rose enough in between
  const feet: number[] = [], rise = b.h * 0.1; let at0 = -1, up = 1e9, most = 0
  for (let k = 0; k < N; k++) { const y = low[k]!; if (y < -1e8) { up = -1e9; continue } if (at0 >= 0 && y > low[at0]! && Math.min(low[at0]!, y) - up < rise) { at0 = k; feet[feet.length - 1] = k; up = y; continue } if (y > G - b.h * 0.2 && (at0 < 0 || Math.min(low[at0]!, y) - up >= rise)) { if (feet.length && up > -1e8) most = Math.max(most, Math.min(low[at0]!, y) - up); at0 = k; feet.push(k); up = y } else up = Math.min(up, y) }
  if (feet.length < 2) return { feet: feet.length, rise: 0 }
  // legs are narrow, and the belly between them is no chin
  let flat = 0; for (let k = 0; k < N; k++) if (low[k]! > G - b.h * 0.06) flat++
  return { feet: flat > N * 0.62 ? 0 : feet.length, rise: most / Math.max(1, b.h) }
}
/** Names a recogniser gives to strokes on a person's head: on an animal the place of a stroke says more. */
const FOREIGN = new Set(['hair', 'head', 'brow', 'beard', 'hat', 'glasses'])
/** No animal is painted with more legs than this; what is left over stays as it was drawn. */
const LEGS = 6
export function readBeast(e: Easel, o: SceneObject, kind: 'cat' | 'dog'): Beast {
  const strokes = strokesOf(e, o), P = o.parts, by = new Map<string, CleanStroke[]>(), cat = kind === 'cat', b = o.box
  const add = (k: string, s: CleanStroke) => { const l = by.get(k); if (l) l.push(s); else by.set(k, [s]) }
  // closed strokes first; then loops the recogniser joined from several strokes; then nearly closed ones
  const big0 = (q: { b: { w: number; h: number }; A: number }) => Math.max(q.b.w, q.b.h) > Math.max(b.w, b.h) * 0.17 && q.A > b.w * b.h * 0.025
  const measure = (s: CleanStroke | null, p: Path | null) => (p ? [{ s, p, b: box(p), A: area(p) }].filter(big0) : [])
  const rings = strokes.flatMap((s) => measure(s, ring(s)))
  const most = Math.max(0, ...rings.map((q) => q.A)), most0 = o.outline && !strokes.some((s) => s.pts === o.outline) ? area(o.outline) : 0
  if (most0 > most * 1.9) rings.push(...measure(null, o.outline))
  const some = rings.some((q) => q.A > b.w * b.h * 0.16)
  // a body is often left open where the head covers it
  for (const s of strokes) if (!ring(s) && (s.role === 'body' ? area(s.pts) > hullArea(s.pts) * 0.6 : (!some || (P.head && !s.role)) && roomy(s.pts) && area(s.pts) > hullArea(s.pts) * 0.8)) rings.push(...measure(s, s.pts))
  // a crown with ears and a jaw drawn as two strokes
  const open = joinable(strokes, b), partner = new Map<CleanStroke, CleanStroke>()
  for (let i = 0; i < open.length; i++) for (let j = i + 1; j < open.length; j++) {
    const [p0, p1] = endsOf(open[i]!), [q0, q1] = endsOf(open[j]!), d = (u: [number, number], v: [number, number]) => Math.hypot(u[0] - v[0], u[1] - v[1]), lim = Math.min(open[i]!.box.w + open[i]!.box.h, open[j]!.box.w + open[j]!.box.h) * 0.2
    const same = Math.max(d(p0!, q0!), d(p1!, q1!)) < lim, cross = Math.max(d(p0!, q1!), d(p1!, q0!)) < lim
    if (!same && !cross) continue
    const q = open[j]!.pts, tail: number[] = []; for (let k = 0; k < q.length; k += 2) { const m = same ? q.length - 2 - k : k; tail.push(q[m]!, q[m + 1]!) }
    const got = measure(open[i]!, path([...open[i]!.pts, ...tail])); if (got.length && got[0]!.A > most * 1.2) { rings.push(...got); partner.set(open[i]!, open[j]!) }
  }
  rings.sort((p, q) => q.A - p.A).splice(24)
  type Ring = (typeof rings)[number]
  const within = (q: Ring) => strokes.filter((s) => s !== q.s && s.box.w < q.b.w * 0.6 && s.box.h < q.b.h * 0.6 && holds(q.p, ...mid(s))).length
  let head: Path | null = null, headS: CleanStroke | null = null, body: Path | null = null, bodyS: CleanStroke | null = null, whole: Path | null = null
  const A = rings[0], lone = !A || (A.A < b.w * b.h * 0.12 && within(A) < 1 && rings.length < 2)
  if (P.head) {
    const [x, y, rx, ry = rx] = P.head as [number, number, number, number], seen0 = rings.find((q) => Math.hypot(centre(q.p)[0] - x, centre(q.p)[1] - y) < rx * 0.5 && q.b.w < rx * 3.2 && q.b.w > rx * 1.2), size0 = seen0?.A ?? Math.PI * rx * ry
    // an ear taken for the head: the eyes are in a bigger ring
    const own = seen0 && within(seen0) ? seen0 : rings.find((q) => q !== seen0 && q.A > size0 * 1.5 && within(q) > 1 && q.b.w < q.b.h * 2.2) ?? seen0
    // a whole animal taken for a head: it stands on legs and has no eyes
    if (!own?.s && !P.eyeL && !P.eyeR && rx * 2 > b.w * 0.7 && legsUnder(strokes, b)) whole = own?.p ?? chain(strokes, b) ?? o.outline ?? path(hull(strokes.flatMap((s) => thin(s.pts, 40))))
    else { head = own?.p ?? ellipse(x, y, rx, ry); headS = own?.s ?? null }
    const lost = own !== seen0
    // a tall ring beside a head is an ear, whatever its size
    const H0 = head ? box(head) : b, hangs = (q: Ring) => q.s?.role === 'ear' || (q.b.h > q.b.w * 0.8 && Math.abs(centre(q.p)[0] - H0.x - H0.w / 2) > H0.w * 0.36 && centre(q.p)[1] < H0.y + H0.h * 1.05 && q.b.y > H0.y - H0.h * 0.9 && q.A < area(head!) * 1.7)
    const other = head && rings.find((q) => q !== own && !hangs(q) && q.A > area(head!) * (lost ? 0.3 : 0.4) && !(lost && q === seen0)); if (other) { body = other.p; bodyS = other.s }
    if (own && other && own.b.w > own.b.h * 1.7 && other.b.w < other.b.h * 1.45 && other.A < own.A * 1.5 && centre(other.p)[1] < centre(own.p)[1]) { head = other.p; headS = other.s; body = own.p; bodyS = own.s }
  } else if (A && !lone) {
    // two masses that lie apart are a head and a body; loops hanging at both sides are ears
    const big = rings.slice(1).filter((q) => q.A > A.A * 0.14 && !holds(A.p, ...centre(q.p)))
    const paired = (q: Ring) => big.some((z) => z !== q && (centre(z.p)[0] - centre(A.p)[0]) * (centre(q.p)[0] - centre(A.p)[0]) < 0 && Math.min(z.A, q.A) > Math.max(z.A, q.A) * 0.4 && Math.abs(centre(z.p)[1] - centre(q.p)[1]) < A.b.h * 0.5)
    const hanging = (q: Ring) => q.b.h > q.b.w * 1.15 && Math.abs(centre(q.p)[0] - centre(A.p)[0]) < A.b.w * 1.3 && q.b.y > A.b.y - A.b.h * 0.4 && q.b.y < A.b.y + A.b.h * 0.6 && within(A) >= 1
    const mate = big.find((q) => { const [x, y] = centre(q.p), dy = (y - A.b.y - A.b.h / 2) / A.b.h; return !paired(q) && !hanging(q) && !(q.A < A.A * 0.4 && q.b.h > q.b.w * 0.8 && dy < 0.2 && Math.abs(x - A.b.x - A.b.w / 2) < A.b.w * 0.85 && within(A) >= 1) })
    if (mate) {
      const score = (q: Ring) => Math.min(3, within(q)) + Math.min(q.b.w, q.b.h) / Math.max(q.b.w, q.b.h) + (centre(q.p)[1] < centre(q === A ? mate.p : A.p)[1] ? 0.6 : 0) + (q === A ? 0 : 0.3)
      const [h, t] = score(A) > score(mate) ? [A, mate] : [mate, A]
      head = h.p; headS = h.s; body = t.p; bodyS = t.s
    } else if (A.b.w > b.w * 0.6 && (((A.b.w > A.b.h * 1.5 || A.A < hullArea(A.p) * 0.72) && within(A) < 3) || onLegs(A.p, A.b))) { whole = A.p; bodyS = A.s } else { head = A.p; headS = A.s }
  } else whole = chain(strokes, b) ?? o.outline
  // on legs, with a body nobody found: an animal from the side, never a portrait
  let steps = 0, look = 0
  const under = body ? { feet: 0, rise: 0 } : standsOn(strokes, b)
  if (under.feet > 1) {
    const h = head && box(head), wide = !!h && h.w > b.w * 0.4 && h.h > b.h * 0.5, solid = headS && head ? area(head) / Math.max(1, hullArea(head)) : under.rise < 0.25 ? 0.86 : 0
    // a small ring at one end is where it looks; one on either side are ears
    const ends = rings.filter((q) => q.s !== headS && q.A < b.w * b.h * 0.22 && Math.abs(centre(q.p)[0] - b.x - b.w / 2) > b.w * 0.24 && centre(q.p)[1] < b.y + b.h * 0.7 && Math.min(q.b.w, q.b.h) > Math.max(q.b.w, q.b.h) * 0.4), sides = ends.map((q) => Math.sign(centre(q.p)[0] - b.x - b.w / 2)), one = sides.length > 0 && sides.every((v) => v === sides[0])
    const marks = h ? strokes.filter((s) => s !== headS && s.box.w < h.w * 0.34 && s.box.h < h.h * 0.4 && holds(head!, ...mid(s))).map((s) => mid(s)) : [], pairs = !!h && marks.some((p) => marks.some((q) => p[0] < h.x + h.w * 0.5 && q[0] > h.x + h.w * 0.5 && Math.abs(p[1] - q[1]) < h.h * 0.14 && q[0] - p[0] > h.w * 0.16 && Math.max(p[1], q[1]) < h.y + h.h * 0.62))
    const portrait = !whole && !!h && ((wide && solid > 0.9 && marks.length > 0 && (pairs || (!one && under.feet < 4))) || (pairs && under.feet < 3 && solid > 0.84))
    if (!portrait) {
      steps = under.feet; look = one ? sides[0]! : 0
      if (!whole) { whole = (h && h.w > b.w * 0.75 && !P.head ? head : null) ?? chain(strokes, b) ?? (o.outline && box(o.outline).w > b.w * 0.6 ? o.outline : null) ?? path(hull(strokes.flatMap((s) => thin(s.pts, 40)))); bodyS = headS; head = null; headS = null }
    }
  }
  if (!head && !whole) {
    // no outline anywhere: the head is at the end with more ink up high
    const end = [-1, 1].map((s) => strokes.flatMap((q) => { const out: number[] = []; for (let k = 0; k < q.pts.length; k += 2) if ((q.pts[k]! - b.x - b.w / 2) * s > b.w * 0.2 && q.pts[k + 1]! < b.y + b.h * 0.42) out.push(q.pts[k]!, q.pts[k + 1]!); return out })).sort((p, q) => q.length - p.length)[0]!
    const q = end.length > 12 && b.w > b.h * 1.1 ? box(end) : { x: b.x + b.w * 0.3, y: b.y + b.h * 0.2, w: b.w * 0.4, h: b.h * 0.4 }, r = clamp(Math.max(q.w, q.h) / 2, Math.min(b.w, b.h) * 0.16, Math.min(b.w, b.h) * 0.3)
    head = ellipse(q.x + q.w / 2, q.y + q.h / 2, r, r)
  }

  let F = 1
  if (whole) {
    // the head is the end that stands higher
    const w = box(whole); let l = 0, r = 0, nl = 0, nr = 0
    for (let k = 0; k < whole.length; k += 2) { const u = (whole[k]! - w.x) / w.w; if (u < 0.28) { l += Math.max(0, w.y + w.h * 0.6 - whole[k + 1]!); nl++ } else if (u > 0.72) { r += Math.max(0, w.y + w.h * 0.6 - whole[k + 1]!); nr++ } }
    F = r / (nr || 1) >= l / (nl || 1) ? 1 : -1
    const spots = strokes.filter((s) => s !== bodyS && s.box.w < w.w * 0.16 && s.box.h < w.h * 0.3 && holds(whole!, ...mid(s)))
    if (spots.length) F = Math.sign(mid(spots[0]!)[0] - w.x - w.w / 2) || F
    if (look) F = look
    const x0 = F > 0 ? w.x + w.w * 0.76 : w.x, top: number[] = []; for (let k = 0; k < whole.length; k += 2) if (whole[k]! >= x0 && whole[k]! <= x0 + w.w * 0.24) top.push(whole[k]!, whole[k + 1]!)
    const t = box(top.length ? top : whole), rr = Math.min(w.w * 0.13, w.h * 0.24)
    head = ellipse(t.x + t.w * (F > 0 ? 0.45 : 0.55), t.y + rr, rr, rr * 0.9, 0, 30)
  }

  // a head drawn in one with its neck: the head is the top of it
  if (body && head) { const h = box(head), k = h.w * 0.62; if (h.h > h.w * 1.6) head = ellipse(h.x + h.w / 2, h.y + k, k, k * 0.95, 0, 30) }

  /* the head without its ears */
  let hb = box(head!), f = frame(hb.x + hb.w / 2, hb.y + hb.h / 2, Math.max(4, hb.w / 2), Math.max(4, hb.h / 2))
  const ears: Ear[] = [], polar = (x: number, y: number) => { const [u, v] = into(f, x, y); return [Math.atan2(u, -v) / TURN, Math.hypot(u, v)] as const }
  let r = radii(head!, f)
  if (!whole) {
    // peaks of the outline itself
    const step = 360 / RAYS, R = (a: number) => r[((Math.round(a / step) % RAYS) + RAYS) % RAYS]!, flat = [...r].sort((p, q) => p - q)[Math.floor(RAYS * 0.4)]!
    const peaks: { a: number; l: number; h: number }[] = []
    for (let a = -84; a <= 84; a += step) { const v = R(a); if (v > flat * 1.1 && v >= R(a - step) && v > R(a + step) && v > R(a - step * 4) * 1.06 && v > R(a + step * 4) * 1.06) peaks.push({ a, l: a, h: a }) }
    const two = [-1, 1].map((s) => peaks.filter((p) => Math.sign(p.a) === s || (p.a === 0 && s > 0)).sort((p, q) => R(q.a) - R(p.a))[0]).filter((p) => !!p)
    if (two.length === 2 || (two.length === 1 && Math.abs(two[0]!.a) > 15 && cat)) for (const p of two) {
      while (p!.l > p!.a - 48 && R(p!.l - step) < R(p!.l) - 0.004) p!.l -= step
      while (p!.h < p!.a + 48 && R(p!.h + step) < R(p!.h) - 0.004) p!.h += step
      const tip = rim(f, r, p!.a, p!.a, 1, 0) as [number, number], turnAt = (end: number) => {
        const [ex, ey] = rim(f, r, end, end, 1, 0) as [number, number], L = Math.hypot(ex - tip[0], ey - tip[1]) || 1; let best = L * 0.05, a = end
        for (let q = p!.a; Math.abs(q - end) > step * 0.5; q += Math.sign(end - p!.a) * step) { const [x, y] = rim(f, r, q, q, 1, 0) as [number, number], d = Math.abs((x - tip[0]) * (ey - tip[1]) - (y - tip[1]) * (ex - tip[0])) / L; if (d > best && Math.hypot(x - f.x, y - f.y) < Math.hypot((tip[0] + ex) / 2 - f.x, (tip[1] + ey) / 2 - f.y) * 1.02) { best = d; a = q } }
        return a
      }
      p!.l = turnAt(p!.l); p!.h = turnAt(p!.h)
      ears.push({ tip, a0: p!.l, a1: p!.h, side: Math.sign(p!.a) || 1, shape: null, ink: null })
    }
    if (ears.length) {
      const bald = Float32Array.from(r)
      for (const q of ears) for (let a = q.a0 + step; a < q.a1 - step * 0.5; a += step) { const t = (a - q.a0) / (q.a1 - q.a0 || 1), k = ((Math.round(a / step) % RAYS) + RAYS) % RAYS; bald[k] = Math.min(r[k]!, lerp(R(q.a0), R(q.a1), t) * (1 + 0.1 * Math.sin(Math.PI * t))) }
      const clean = path(rim(f, bald, 0, 360 - step, 1, RAYS - 1)), g = f
      hb = box(clean); f = frame(hb.x + hb.w / 2, hb.y + hb.h / 2, Math.max(4, hb.w / 2), Math.max(4, hb.h / 2)); r = radii(clean, f)
      for (const q of ears) { const x = rim(g, bald, q.a0, q.a0, 1, 0), y = rim(g, bald, q.a1, q.a1, 1, 0); q.a0 = polar(x[0]!, x[1]!)[0]; q.a1 = polar(y[0]!, y[1]!)[0] }
      head = clean
    }
  }

  /* what every other stroke is */
  let T = body ? box(body) : null
  for (const s of strokes) {
    if (s === headS || (headS && partner.get(headS) === s)) { add('outline', s); continue }
    if (s === bodyS) { add('body', s); continue }
    const [x, y] = mid(s), [u, v] = into(f, x, y), w = s.box.w / 2 / f.ax, h = s.box.h / 2 / f.ay, far = Math.hypot(u, v), size = Math.max(w, h)
    // a nose as tall as the head is no nose, and a small ring beside it no body
    if (s.role && s.role !== 'outline' && !FOREIGN.has(s.role) && !(s.role === 'detail' && !strokes.some((q) => q.role === 'ear')) && !(!whole && ((s.role === 'nose' && size > 0.6) || (s.role === 'body' && size < 0.4 && far < 1.6)))) { add(s.role, s); continue }
    const inHead = holds(head!, x, y) || far < 0.9
    // a loop that hangs out of a dog's mouth
    if (!cat && !whole && (!s.role || s.role === 'beard') && h > w * 1.25 && Math.abs(u) < 0.45 && v - h > 0.1 && v - h < 0.95 && v + h > 0.8 && v + h < 2 && w > 0.05) { add('tongue', s); continue }
    // a piece of the head's own outline
    if (s.role === 'outline' && !whole && size > 0.3) { let off = 0, n = 0; for (let k = 0; k < s.pts.length; k += 2) { off += Math.abs(Math.hypot(...into(f, s.pts[k]!, s.pts[k + 1]!)) - 1); n++ } if (off / Math.max(1, n) < 0.24) { add('outline', s); continue } }
    if (inHead && size < 0.62) {
      if (!s.closed && w > h * (cat && straight(s) ? 0.6 : 1.1) && w > 0.17 && Math.abs(u) > 0.34 && v > -0.12) add('whisker', s)
      // a flat line from the nose to one side, not a mouth under it
      else if (cat && !s.closed && w > 0.17 && s.box.w > s.box.h * 3 && v > 0 && Math.abs(u) > w - 0.1 && Math.abs(u) + w > 0.38) add('whisker', s)
      else if (w > 0.8) add('whisker', s)
      else if (Math.abs(u) < 0.2 && v > -0.1 && v < 0.62 && size < 0.3) add(by.has('nose') && v > 0.35 ? 'mouth' : 'nose', s)
      else if (v > 0.22 && Math.abs(u) < 0.4) add('mouth', s)
      else if (!s.closed && w > 0.25 && w > h && v > 0.08 && Math.abs(u) < 0.5) add('mouth', s)
      else if (v < 0.4 && Math.abs(u) > 0.08 && Math.abs(u) < 0.8) add('eye', s)
      else add('', s)
    } else if (!cat && size < 0.32 && size > 0.04 && Math.abs(v) < 0.55 && far < 1.6 && !by.has('nose') && (s.closed || s.box.w < s.box.h * 2.5)) add('nose', s)
    else if (far < (cat ? 3.4 : 2.4) && (!s.closed || (cat && slim(s))) && w > 0.2 && w > h * (cat ? 0.7 : 1.6) && v > (cat && w > h * 1.9 ? -0.9 : -0.35) && v < 1.2 && Math.abs(u) > 0.4 && Math.abs(u) < (cat ? 3 : 2) && Math.min(...endsOf(s).map(([p, q]) => Math.hypot(...into(f, p, q)))) < 1.1 && !(T && holds(T2(T), x, y))) add('whisker', s)
    else if (far < 2.3 && (cat ? v < -0.3 || (v < 0.12 && v - h < -0.75) : v < 0.65) && Math.abs(u) > 0.12 && Math.abs(u) < (cat || !s.closed ? 1.9 : 2.5) && size < 1.5 && size > 0.14 && !(body && cat && v > 0.2) && !(cat && w > h * 1.9)) add('ear', s)
    else add('limb', s)
  }
  // of three eyes the low one in the middle is the nose, and what was taken for a nose is part of the mouth
  const seen = by.get('eye') ?? []
  if (seen.length > 2) {
    const uv = (q: CleanStroke) => into(f, ...mid(q)), low = [...seen].sort((p, q) => uv(q)[1] - Math.abs(uv(q)[0]) - uv(p)[1] + Math.abs(uv(p)[0]))[0]!, rest = seen.filter((q) => q !== low)
    if (Math.abs(uv(low)[0]) < 0.26 && rest.some((q) => uv(q)[0] < uv(low)[0]) && rest.some((q) => uv(q)[0] > uv(low)[0]) && rest.every((q) => uv(q)[1] < uv(low)[1])) { if (by.has('nose')) by.set('mouth', [...by.get('nose')!, ...(by.get('mouth') ?? [])]); by.set('nose', [low]); by.set('eye', rest) }
  }

  // a nose is above a mouth, whatever they were taken for
  let said: number[] | undefined = P.mouth, given = P.eyeL && P.eyeR ? [P.eyeL, P.eyeR] : null
  const noses = by.get('nose') ?? [], mouths = by.get('mouth') ?? [], uvOf = (q: CleanStroke) => into(f, ...mid(q))
  if (noses.length && mouths.length) {
    const top = [...mouths].sort((p, q) => uvOf(p)[1] - uvOf(q)[1])[0]!
    if (uvOf(top)[1] < Math.min(...noses.map((q) => uvOf(q)[1])) - 0.08 && Math.abs(uvOf(top)[0]) < 0.35) { by.set('nose', [top]); by.set('mouth', [...mouths.filter((q) => q !== top), ...noses]); said = undefined }
  }
  // a long flat line beside the nose is a whisker, no eye, and a single eye in the middle of the face is the nose
  if (cat && seen.length) {
    const all = by.get('eye') ?? [], hairs = all.filter((q) => !q.closed && q.box.w > f.ax * 0.5 && q.box.h < q.box.w * 0.25), left = all.filter((q) => !hairs.includes(q))
    if (hairs.length) {
      for (const q of hairs) add('whisker', q)
      const one = left.length === 1 ? uvOf(left[0]!) : null
      if (one && Math.abs(one[0]) < 0.2 && one[1] > -0.25) by.set('nose', [...(by.get('nose') ?? []), ...left.splice(0)])
      if (left.length) by.set('eye', left); else by.delete('eye')
      given = null
    }
  }
  // two ears of a cat drawn in one line: it dips between them
  const pointed = (s: CleanStroke): CleanStroke[] => {
    if (!cat || s.closed || s.box.w < f.ax * 0.8) return [s]
    const p = s.pts, n = p.length / 2, d = Array.from({ length: n }, (_, k) => polar(p[k * 2]!, p[k * 2 + 1]!)[1]), after = [...d]; for (let k = n - 2; k >= 0; k--) after[k] = Math.max(d[k]!, after[k + 1]!)
    let before = 0, cut = 0, deep = 0.2
    for (let k = 0; k < n; k++) { before = Math.max(before, d[k]!); const m = Math.min(before, after[k]!); if (m > 1.28 && m - d[k]! > deep) { deep = m - d[k]!; cut = k } }
    return cut > 2 && cut < n - 3 ? [p.slice(0, cut * 2 + 2), p.slice(cut * 2)].map((pts) => ({ ...s, pts, box: box(pts) })) : [s]
  }
  for (const s of (by.get('ear') ?? []).flatMap(pointed).sort((p, q) => q.box.w * q.box.h - p.box.w * p.box.h)) {
    const p = s.pts; let far = -1, tip: [number, number] = [0, 0], lo = 1e9, hi = -1e9
    const side = Math.sign(into(f, ...mid(s))[0]) || 1
    for (let k = 0; k < p.length; k += 2) { const [a, d] = polar(p[k]!, p[k + 1]!), q = d - (cat ? 0 : 0.0); if (q > far) { far = q; tip = [p[k]!, p[k + 1]!] } if (d < 1.22) { const z = a * side < -90 ? a + 360 * side : a; lo = Math.min(lo, z); hi = Math.max(hi, z) } }
    const [ta] = polar(...tip); if (hi < lo) { lo = ta - 16; hi = ta + 16 }
    if (hi - lo < 18) { const m = (lo + hi) / 2; lo = m - 12; hi = m + 12 }
    // an ear drawn as two strokes is still one ear
    const twin = ears.find((q) => q.side === side && q.ink && Math.hypot(q.tip[0] - tip[0], q.tip[1] - tip[1]) < f.ax * 0.5)
    if (twin) { twin.a0 = Math.min(twin.a0, lo); twin.a1 = Math.max(twin.a1, hi); twin.shape = null; continue }
    const inner = ears.find((q) => q.side === side && q.ink); if (inner) continue
    ears.push({ tip, a0: lo, a1: hi, side, shape: ring(s) ?? (s.closed ? p : null), ink: s })
  }

  /* features: the tilt of the head follows the eyes */
  let eyes = readEyes(by, f, given ? P : {}, given), rot = 0
  if (eyes.length > 1) { const p = eyes[0]!, q = eyes[eyes.length - 1]!; rot = Math.atan2(q.y - p.y, q.x - p.x) * 0.6; rot = Math.abs(rot) > 0.7 ? 0 : clamp(Math.sign(rot) * Math.max(0, Math.abs(rot) - 0.03), -0.5, 0.5) }
  if (rot) f = frame(f.x, f.y, f.ax, f.ay, rot)
  const s2 = soundHead(head, f, e.scene.imagination, cat ? CAT : DOG)
  if (!eyes.length) eyes = [-1, 1].map((s) => { const [x, y] = at(f, s * (cat ? 0.42 : 0.36), cat ? -0.06 : -0.14); return { x, y, w: 0, h: 0, gx: 0, gy: 0, shut: 0, drawn: false } })
  else if (eyes.length === 1 && Math.abs(into(f, eyes[0]!.x, eyes[0]!.y)[0]) > 0.18 && e.scene.imagination > 0.3) { const z = eyes[0]!, [u, v] = into(f, z.x, z.y), [x, y] = at(f, -u, v), twin = { ...z, x, y, drawn: false }; eyes = u < 0 ? [z, twin] : [twin, z] }
  const n = by.get('nose'), nose = n?.length ? (() => { const q = box(n.flatMap((s) => [s.box.x, s.box.y, s.box.x + s.box.w, s.box.y + s.box.h])); return [q.x + q.w / 2, q.y + q.h / 2, q.w, q.h] })() : P.nose && P.nose.length > 1 ? P.nose : null

  /* a body hinted at by a few open strokes */
  if (cat && by.has('limb')) by.set('limb', by.get('limb')!.filter((s) => { const hair = straight(s) && Math.min(...endsOf(s).map(([p, q]) => Math.hypot(...into(f, p, q)))) < 1.35 && Math.abs(into(f, ...mid(s))[0]) > 0.12; if (hair) add('whisker', s); return !hair }))
  const loose = by.get('limb') ?? []
  if (!body && !whole && loose.length) {
    const flat = loose.filter((q) => q.box.w > q.box.h * 1.1 && q.box.w > f.ax * 0.8), q = flat.length ? box(flat.flatMap((z) => [z.box.x, z.box.y, z.box.x + z.box.w, z.box.y + z.box.h])) : null
    if (q && q.w > f.ax * 1.3 && (flat.length > 1 || q.h > f.ay * 0.35) && Math.hypot(...into(f, q.x + q.w / 2, q.y + q.h / 2)) > 1.1) { const h = Math.max(q.h, q.w * 0.36); body = ellipse(q.x + q.w / 2, q.y + q.h / 2, q.w / 2, h / 2, 0, 40); T = box(body); for (const z of flat) add('body', z) }
  }
  if (by.has('body') && by.has('limb')) by.set('limb', by.get('limb')!.filter((q) => !by.get('body')!.includes(q)))
  /* limbs */
  const legs = chunks(P.legs, 4).slice(0, LEGS), spare = new Set<CleanStroke>(); let tail: number[] | null = P.tail ? [...P.tail] : by.has('tail') ? thin(by.get('tail')![0]!.pts, 8) : null
  if (T && head) {
    // it goes where its head is; when that is over the middle, away from its tail
    const off = (centre(head)[0] - T.x - T.w / 2) / T.w, side = (by.get('limb') ?? []).reduce((n, s) => { const [x, y] = mid(s); return y > T!.y + T!.h ? n : x < T!.x ? n + 1 : x > T!.x + T!.w ? n - 1 : n }, 0)
    F = (Math.abs(off) < 0.24 && side ? Math.sign(side) : Math.sign(off)) || 1
  }
  for (const s of [...(by.get('leg') ?? []), ...(by.get('limb') ?? [])]) {
    const base = T ?? (whole ? box(whole) : null); if (!base) continue
    const [x, y] = mid(s), leg = s.role === 'leg' || (y > base.y + base.h * 0.62 && s.box.y + s.box.h > base.y + base.h * 0.95 && x > base.x - base.w * 0.12 && x < base.x + base.w * 1.12)
    if (leg && !P.legs) {
      if (legs.length >= LEGS) { spare.add(s); continue }
      const p = s.pts, top = s.box.y, feet = feetOf(s, LEGS - legs.length)
      for (const [fx, fy] of feet) { const tx = feet.length > 1 ? fx : (p[1]! < p[p.length - 1]! ? p[0]! : p[p.length - 2]!); legs.push([lerp(tx, fx, 0.25), Math.min(top, base.y + base.h * 0.9), fx, fy]) }
      by.set('leg', [...(by.get('leg') ?? []).filter((q) => q !== s), s])
    } else if (!leg && !tail && (x - base.x - base.w / 2) * F < 0 && (!s.closed || slim(s)) && Math.min(...endsOf(s).map(([p, q]) => Math.max(base.x - p, p - base.x - base.w, base.y - q, q - base.y - base.h))) < Math.min(base.w, base.h) * 0.3 && Math.hypot(...into(f, x, y)) > 1.25) {
      const p = s.closed ? spineOf(s.pts, base.x + base.w / 2, base.y + base.h / 2) : thin(s.pts, 8), d = (k: number) => Math.hypot(p[k]! - (base.x + base.w / 2), p[k + 1]! - (base.y + base.h / 2)), q = d(0) < d(p.length - 2) ? p : Array.from({ length: p.length / 2 }, (_, k) => [p[p.length - 2 - k * 2]!, p[p.length - 1 - k * 2]!]).flat()
      tail = q; add('tail', s)
    }
  }
  if (spare.size) { by.set('leg', (by.get('leg') ?? []).filter((s) => !spare.has(s))); by.set('limb', [...new Set([...(by.get('limb') ?? []), ...spare])]) }
  if (by.has('limb')) {
    // a line that starts at the head is one more whisker, one that keeps to the tail is part of it
    const left = by.get('limb')!.filter((s) => !(by.get('leg') ?? []).includes(s) && !(by.get('tail') ?? []).includes(s)), away = (x: number, y: number) => { let m = Infinity; for (let k = 0; tail && k < tail.length; k += 2) m = Math.min(m, Math.hypot(tail[k]! - x, tail[k + 1]! - y)); return m }
    by.set('limb', left.filter((s) => {
      const ends = endsOf(s), role = cat && !s.closed && s.box.w > f.ax * 0.3 && Math.min(...ends.map(([p, q]) => Math.hypot(...into(f, p, q)))) < 1.35 ? 'whisker' : tail && Math.max(...ends.map(([p, q]) => away(p, q))) < f.ax * 0.7 ? 'tail' : ''
      if (role) add(role, s); return !role
    }))
  }
  const lips = readLips(by.get('mouth'), said, f)
  if (lips && !lips.open && by.has('mouth')) lips.smile = curl(by.get('mouth')!, lips)
  return { f, ...s2, ears, eyes, lips, nose, body, legs, tail, whole, F, by, steps, look }
}
/**
 * How an animal's mouth is meant. Two hooks hanging from the nose are its natural shape and no frown: what counts is
 * whether the outer ends turn up. Only one arch from side to side is sad.
 */
function curl(strokes: CleanStroke[], m: Lips): number {
  let up = 0, sides = 0
  for (const s of [-1, 1]) {
    let end = -Infinity, ye = 0, low = -Infinity
    for (const q of strokes) for (let k = 0; k < q.pts.length; k += 2) { const [u, v] = into(m.f, q.pts[k]!, q.pts[k + 1]!); if (u * s > end) { end = u * s; ye = v } if (u * s > 0.05) low = Math.max(low, v) }
    if (end > 0.1) { up += low - ye; sides++ }
  }
  up /= sides || 1
  if (up > 0.08) return clamp(up * 1.1, 0.12, 0.6)
  const arch = strokes.length === 1 && endsOf(strokes[0]!).map(([x, y]) => into(m.f, x, y)[0]).sort((a, b) => a - b), one = arch && arch[0]! < -0.6 && arch[1]! > 0.6
  return one && m.smile < -0.12 ? m.smile : 0.14
}
/** A long narrow loop, the way people draw a tail with some thickness. */
const slim = (s: CleanStroke) => { const n = s.pts.length; let L = 0; for (let k = 2; k < n; k += 2) L += Math.hypot(s.pts[k]! - s.pts[k - 2]!, s.pts[k + 1]! - s.pts[k - 1]!); return area(s.pts) < (L / 2) ** 2 * 0.3 }
/** The line down the middle of such a loop, beginning at the end next to (x, y). */
function spineOf(p: ArrayLike<number>, x: number, y: number): number[] {
  const n = p.length / 2, pt = (k: number) => [p[(((k % n) + n) % n) * 2]!, p[(((k % n) + n) % n) * 2 + 1]!] as const, best = (d: (k: number) => number) => { let m = 0; for (let k = 1; k < n; k++) if (d(k) > d(m)) m = k; return m }
  const a = best((k) => -Math.hypot(pt(k)[0] - x, pt(k)[1] - y)), z = best((k) => Math.hypot(pt(k)[0] - pt(a)[0], pt(k)[1] - pt(a)[1])), there = (z - a + n) % n, back = n - there, out: number[] = []
  for (let k = 0; k <= 7; k++) { const [u, v] = pt(a + Math.round((k / 7) * there)), [q, w] = pt(a - Math.round((k / 7) * back)); out.push((u + q) / 2, (v + w) / 2) }
  return out
}
const endsOf = (s: CleanStroke): [number, number][] => [[s.pts[0]!, s.pts[1]!], [s.pts[s.pts.length - 2]!, s.pts[s.pts.length - 1]!]]
/** A line without a bend. */
const straight = (s: CleanStroke) => { const p = s.pts, n = p.length; let L = 0; for (let k = 2; k < n; k += 2) L += Math.hypot(p[k]! - p[k - 2]!, p[k + 1]! - p[k - 1]!); return !s.closed && Math.hypot(p[n - 2]! - p[0]!, p[n - 1]! - p[1]!) > L * 0.9 }
const T2 = (b: { x: number; y: number; w: number; h: number }) => ellipse(b.x + b.w / 2, b.y + b.h / 2, b.w / 2, b.h / 2, 0, 16)

/* ------------------------------------------------------------------ fur */

interface Coat { pen: Ink; t: Tones; S: number; i: number; own: boolean; /** light parts: muzzle, chest, paws */ pale: RGB; mark: RGB; kind: 'cat' | 'dog'; pattern: 'tabby' | 'socks' | 'plain' | 'patch'; ink: RGB }

/** What a look may say about animals. */
export interface Pelt {
  /** no coloured patches on a dog: modelled in light and shade, with an outline round it, one looks like a wound */
  unspotted?: boolean
}

function coatOf(e: Easel, B: Beast, kind: 'cat' | 'dog', i: number, fate: number): Coat {
  const own = crayon(e, B.by.get('outline')) ?? crayon(e, B.by.get('body')), base = own ?? e.role('fur'), t = tones(e, base, own ? shade(own, -0.22) : e.role('furShade'), !!own)
  const pattern = e.scene.imagination < 0.35 || own ? 'plain' : kind === 'cat' ? (fate < 0.5 ? 'tabby' : fate < 0.85 ? 'socks' : 'plain') : fate < 0.4 ? ((e.look as Look & Pelt).unspotted ? 'plain' : 'patch') : fate < 0.75 ? 'socks' : 'plain'
  return { pen: new Ink(), t, S: shadeSide(e), i, own: !!own, pale: mix(base, e.role('eyeWhite'), own ? 0.42 : 0.54), mark: mix(base, e.role('furShade'), 0.8), kind, pattern, ink: e.look.contour(base, e.scene.night) }
}
const fur = (e: Easel, paths: Path[], color: RGB, o: { to?: RGB; grad?: Fill['grad']; radial?: boolean; flow?: Flow; bulge?: number; part?: number; detail?: number } = {}) =>
  e.fill({ paths, color, color2: o.to, grad: o.grad, radial: o.radial, mat: Material.object, bulge: o.bulge ?? 0.6, part: o.part, detail: o.detail ?? 0.6, flow: o.flow })

/* ------------------------------------------------------------------ heads */

/** Where the features go when nobody drew them, and a common measure for all of them. */
function plan(B: Beast, cat: boolean) {
  const { f, eyes } = B, eu = eyes.map((q) => into(f, q.x, q.y)), ve = eu.reduce((s, q) => s + q[1]!, 0) / eu.length, nu0 = eyes.length > 1 ? (eu[0]![0]! + eu[eu.length - 1]![0]!) / 2 : 0
  const span = eyes.length > 1 ? Math.hypot(eyes[eyes.length - 1]!.x - eyes[0]!.x, eyes[eyes.length - 1]!.y - eyes[0]!.y) / (eyes.length - 1) : f.ax * 0.8
  let nu = nu0 * 0.7, nv = Math.min(0.62, lerp(ve, 1, cat ? 0.4 : 0.44))
  if (B.nose) [nu, nv] = into(f, B.nose[0]!, B.nose[1]!) as [number, number]
  else if (B.lips) { const [u, v] = into(f, B.lips.f.x, B.lips.f.y); nu = u * 0.8; nv = Math.min(v - 0.2, nv) }
  nv = clamp(nv, ve + 0.12, 0.72); nu = clamp(nu, -0.35, 0.35)
  return { eu, ve, nu, nv, span, nu0 }
}

function catEars(e: Easel, B: Beast, c: Coat, im: number) {
  const { f, r } = B, { t, S } = c, ears = [...B.ears]
  if (im > 0.15) for (const s of [-1, 1]) if (!ears.some((q) => q.side === s)) ears.push({ tip: at(f, s * 0.86, -1.5), a0: s > 0 ? 14 : -66, a1: s > 0 ? 66 : -14, side: s, shape: null, ink: null })
  for (const q of ears) {
    const shaded = q.side === S, inn = q.side > 0 ? q.a0 : q.a1, out = q.side > 0 ? q.a1 : q.a0
    const [ix, iy] = rim(f, r, inn, inn, 0.86, 0) as [number, number], [ox, oy] = rim(f, r, out, out, 0.86, 0) as [number, number], [tx, ty] = q.tip, bx = (ix + ox) / 2, by = (iy + oy) / 2
    const L = Math.hypot(tx - bx, ty - by) || 1, ux = (tx - bx) / L, uy = (ty - by) / L, vx = -uy * q.side, vy = ux * q.side, W = Math.hypot(ix - ox, iy - oy) / 2
    const g = (a: number, h: number): [number, number] => [bx + vx * a * W + ux * h * L, by + vy * a * W + uy * h * L], form = (k: number, lift: number) => curve([...g(-1.02 * k, lift), ...g(-0.8 * k, lerp(lift, 1, 0.42)), ...g(-0.2 * k, lerp(lift, 1, 0.9)), ...g(0.04, lerp(lift, 1, 1) - (1 - k) * 0.12), ...g(0.26 * k, lerp(lift, 1, 0.88)), ...g(0.92 * k, lerp(lift, 1, 0.4)), ...g(1.06 * k, lift)], true, 4)
    const outer = form(1, -0.08)
    fur(e, [outer], shaded ? t.half : t.light, { to: shaded ? t.dark : mix(t.half, t.dark, 0.3), grad: [...g(-S * q.side * 0.8, 0.6), ...g(S * q.side, 0.2)], bulge: 0.5, detail: 0.75, flow: { mode: 'angle', at: [Math.atan2(uy, ux)], force: 0.85 } })
    if (L > 14) {
      const pink = mix(mix(e.role('cheek'), t.half, 0.35), t.dark, shaded ? 0.45 : 0.12)
      fur(e, [form(0.66, 0.1)], pink, { to: mix(pink, t.deep, 0.6), grad: [...g(0, 0.85), ...g(0.1, 0.12)], bulge: 0, detail: 0.85, flow: { mode: 'angle', at: [Math.atan2(uy, ux)] } })
      // hair growing over the opening from its inner edge
      if (L > 26) fur(e, [curve([...g(-0.86, 0.0), ...g(-0.62, 0.42), ...g(-0.28, 0.62), ...g(-0.3, 0.36), ...g(0.02, 0.38), ...g(-0.12, 0.16), ...g(0.2, 0.08)], true, 3)], mix(c.pale, t.half, shaded ? 0.6 : 0.2), { bulge: 0, detail: 0.9, flow: { mode: 'angle', at: [Math.atan2(uy, ux)] } })
    }
    c.pen.over(outer); c.pen.line(piece(outer, 0.02, 0.84), clamp(f.ax * 0.034, 2, 7), c.ink, false)
  }
}

/** Eyes of an animal: hardly any white, a dark rim, light caught low in the iris. */
function beastEye(e: Easel, q: Sight, w: number, side: number, rot: number, c: Coat, iris: RGB, under: RGB) {
  const { t, S, i } = c, cat = c.kind === 'cat', f = frame(q.x, q.y, side * w, w, rot - side * 0 + (cat ? -side * 0.16 : side * 0.04)), rimC = mix(t.deep, e.role('pupil'), 0.55), round = q.w && q.h ? clamp(q.h / q.w, 0.6, 1.35) : 1
  if (q.shut) { const d = q.shut > 0 ? -0.5 : 0.42, p = sweep(f, [-1, 0.1, -0.5, 0.1 + d * 0.8, 0, 0.1 + d, 0.5, 0.1 + d * 0.8, 1.05, 0.02]); return e.line({ pts: p, press: weigh(p, swell), width: Math.max(1.8, w * 0.22), color: rimC, role: 'detail', object: i }) }
  if (w < 3.4) return e.fill({ paths: [ellipse(q.x, q.y, Math.max(1.6, w), Math.max(1.6, w), 0, 10)], color: rimC, mat: Material.object, detail: 1 })
  // an eye drawn as a tall loop is a big round eye, not an almond pulled long
  const o = q.w && q.h ? clamp((q.h / q.w - 0.75) / 0.35, 0, 1) : 0, hu = lerp(cat ? 0.74 : 0.82, 0.92, o) * round, hl = lerp(cat ? 0.62 : 0.72, 0.88, o) * round
  const lens = (k: number) => blob(f, [-lerp(1.12, 1, o) * k, lerp(0.2, 0.04, o), -lerp(0.66, 0.74, o) * k, -lerp(0.42, 0.7, o) * hu * k, 0, -hu * k, lerp(0.62, 0.72, o) * k, -0.72 * hu * k, lerp(1.04, 1, o) * k, -0.1 * (1 - o), lerp(0.66, 0.73, o) * k, lerp(0.6, 0.7, o) * hl * k, 0.05 * (1 - o), hl * k, -lerp(0.6, 0.73, o) * k, lerp(0.66, 0.7, o) * hl * k], 4)
  if (w > 9) fur(e, [blob(f, [-1.5, 0.2, -0.9, -0.95, 0.2, -1.4, 1.25, -0.95, 1.6, 0, 1.0, 1.05, 0, 1.3, -1.0, 0.95])], mix(under, side === S ? t.dark : c.pale, 0.42), { to: under, grad: [q.x, q.y, w * 0.9, w * 1.55], radial: true, detail: 0.85, bulge: 0, flow: { mode: 'contour', force: 0.7 } })
  e.fill({ paths: [lens(1 + clamp(2.6 / w, 0.07, 0.2))], color: rimC, mat: Material.object, detail: 1, flow: { mode: 'contour' } })
  const [hx, hy] = at(f, 0, -hu), [lx, ly] = at(f, 0, hl)
  e.fill({ paths: [lens(0.95)], color: mix(iris, rimC, 0.5), color2: shade(iris, 0.07), grad: [hx, hy, lx, ly], mat: Material.object, detail: 1, flow: { mode: 'swirl', at: [q.x, q.y] } })
  const gx = clamp(side * q.gx * 0.8, -0.4, 0.4), gy = clamp(q.gy * 0.6, -0.25, 0.25)
  e.fill({ paths: [cat ? blob(frame(...at(f, gx, gy), w, w, 0), [0, -0.66 * round, 0.24, -0.2, 0.25, 0.16, 0, 0.56 * round, -0.25, 0.16, -0.24, -0.2], 3) : ellipse(...at(f, gx, gy), w * 0.52, w * 0.52, 0, 16)], color: e.role('pupil'), mat: Material.object, detail: 1 })
  if (w > 8) e.fill({ paths: [ellipse(...at(f, side * -S * 0.3 + gx, -0.3 * hu + gy), w * 0.15, w * 0.13, 0, 10)], color: mix(e.role('eyeWhite'), iris, 0.12), mat: Material.object, detail: 1 })
  if (cat && w > 12) { const p = sweep(f, [-1.1, 0.24, -1.5, 0.62, -1.62, 1.1], 4); e.line({ pts: p, press: weigh(p, (k) => 1 - 0.75 * k), width: w * 0.13, color: rimC, role: 'detail', object: i }) }
}

function whiskers(e: Easel, B: Beast, c: Coat, nu: number, nv: number, im: number) {
  // thin springs that catch the light; on a white cat they are a shade darker than the fur
  const { f, by } = B, drawn = by.get('whisker') ?? [], w = clamp(f.ax * 0.014, 1.2, 2.8), tone = lightness(c.t.light) < 0.86 ? mix(c.pale, e.role('eyeWhite'), 0.65) : mix(c.t.dark, c.ink, 0.35)
  for (const s of drawn) {
    // a whisker is a spring: three points of the drawn line are enough
    const n = s.pts.length, m = (n >> 2) * 2, p = curve([s.pts[0]!, s.pts[1]!, s.pts[m]!, s.pts[m + 1]!, s.pts[n - 2]!, s.pts[n - 1]!], false, 6), back = Math.hypot(...into(f, s.pts[0]!, s.pts[1]!)) > Math.hypot(...into(f, s.pts[n - 2]!, s.pts[n - 1]!)), both = Math.sign(into(f, s.pts[0]!, s.pts[1]!)[0]) !== Math.sign(into(f, s.pts[n - 2]!, s.pts[n - 1]!)[0])
    e.line({ pts: p, press: weigh(p, (t) => (both ? 0.5 + 0.5 * Math.sin(Math.PI * t) : 1 - 0.65 * (back ? 1 - t : t))), width: w * 1.15, color: s.neutral ? tone : mix(e.look.tint(s.color), tone, 0.35), role: 'detail', object: c.i })
  }
  if (drawn.length > 3 || im < 0.4 || f.ax < 22) return
  // one or two drawn whiskers do not make a cat: a side with fewer than two gets its own
  const sides = [-1, 1].filter((s) => drawn.filter((q) => into(f, ...mid(q))[0] * s > 0).length < 2)
  for (const s of sides) for (const [a, l] of c.kind === 'cat' ? [[-0.2, 0.98], [0.02, 1.06], [0.24, 0.94]] as const : []) { const p = sweep(f, [nu + s * 0.26, nv + 0.16 + a * 0.3, nu + s * (0.3 + l * 0.5), nv + 0.12 + a * 0.75, nu + s * (0.3 + l), nv + 0.2 + a * 1.35], 5); e.line({ pts: p, press: weigh(p, (t) => 1 - 0.7 * t), width: w, color: tone, role: 'detail', object: c.i }) }
}

function catHead(e: Easel, B: Beast, c: Coat, im: number) {
  const { f, r, eyes } = B, { t, S } = c, R = Math.min(f.ax, f.ay), { ve, nu, nv, span, eu, nu0 } = plan(B, true), part = e.part()
  catEars(e, B, c, im)
  // the cheeks end in a few tufts of fur, no two alike, that hang down and outward
  const edge: number[] = [], late = ramp(im, 0.3, 0.6) * ramp(R, 20, 40), tufts = [-1, 1].map((s) => { const q = e.fork(s + 5); let from = 84 + 8 * q(); return [0.075, 0.115, 0.09, 0.05].map((h) => { const a = from, len = 13 + 9 * q(); from += len; return { a, z: a + len, h: h * (0.65 + 0.6 * q()) * late } }) })
  for (let k = 0; k < 144; k++) { const a = k * 2.5, s = a > 180 ? -1 : 1, side = s < 0 ? 360 - a : a, z = tufts[s < 0 ? 0 : 1]!.find((q) => side >= q.a && side < q.z), u = z ? (side - z.a) / (z.z - z.a) : 0; edge.push(...rim(f, r, a, a, 1 + (z ? z.h * (u < 0.8 ? (u / 0.8) ** 1.7 : (1 - u) / 0.2) : 0), 0)) }
  const [gx0, gy0] = at(f, -S * 0.5, -0.7), [gx1, gy1] = at(f, S * 0.95, 0.7), gl = (gx1 - gx0) ** 2 + (gy1 - gy0) ** 2, skin = (x: number, y: number) => blend(t.light, t.half, clamp(((x - gx0) * (gx1 - gx0) + (y - gy0) * (gy1 - gy0)) / gl, 0, 1))
  const [nx, ny] = at(f, nu, nv), from: Flow = { mode: 'rays', at: at(f, nu, lerp(ve, nv, 0.7)), force: 0.85 }, on = (paths: Path[], color: RGB, o: Parameters<typeof fur>[3] = {}) => fur(e, paths, color, { part, bulge: 0.6, flow: from, detail: 0.7, ...o })
  fur(e, [path(edge)], t.light, { to: t.half, grad: [gx0, gy0, gx1, gy1], part, bulge: 0.6, detail: 0.5, flow: from })
  c.pen.shape(edge, clamp(R * 0.036, 2, 7.5), c.ink)
  if (R > 12) on([path([...rim(f, r, S * 56, S * 176, 1, 18), ...place(f, [S * 0.2, 0.86, S * 0.44, 0.62, S * 0.62, 0.3, S * 0.72, 0, S * 0.8, -0.3])])], skin(...at(f, S * 0.6, 0.2)), { to: t.dark, grad: [...at(f, S * 0.55, 0.1), ...at(f, S * 0.98, 0.3)] })
  if (R > 20 && c.pattern === 'tabby') {
    const bar = (uv: number[], w: number) => ribbon(sweep(f, uv, 5), (k) => R * w * Math.sin(Math.PI * clamp(k * 0.86 + 0.1, 0, 1)) ** 0.8), top = Math.min(ve - 0.3, -0.42)
    on([bar([nu0, top + 0.06, nu0 * 0.9, -0.86], 0.055), bar([nu0 - 0.13, top + 0.02, nu0 - 0.2, top - 0.22, nu0 - 0.17, -0.86], 0.05), bar([nu0 + 0.13, top + 0.02, nu0 + 0.2, top - 0.22, nu0 + 0.17, -0.86], 0.05), bar([nu0 - 0.34, top + 0.04, nu0 - 0.42, top - 0.14, nu0 - 0.4, -0.78], 0.04), bar([nu0 + 0.34, top + 0.04, nu0 + 0.42, top - 0.14, nu0 + 0.4, -0.78], 0.04)].map(turnRight), c.mark, { detail: 0.8 })
    on([-1, 1].flatMap((s) => [bar([s * 0.62, ve + 0.16, s * 0.8, ve + 0.22, s * 0.97, ve + 0.16], 0.045), bar([s * 0.6, ve + 0.36, s * 0.78, ve + 0.46, s * 0.94, ve + 0.44], 0.045), bar([s * 0.5, ve + 0.58, s * 0.66, ve + 0.7, s * 0.8, ve + 0.7], 0.035)]).map(turnRight), mix(c.mark, t.half, 0.2), { detail: 0.8 })
  }
  if (R > 20 && c.pattern === 'socks') on([blob(f, [nu0 * 0.9, -0.82, nu0 + 0.07, ve - 0.3, nu0 + 0.1, ve, nu + 0.36, nv - 0.06, nu + 0.56, nv + 0.2, nu + 0.4, 0.86, nu, 0.98, nu - 0.4, 0.86, nu - 0.56, nv + 0.2, nu - 0.36, nv - 0.06, nu0 - 0.1, ve, nu0 - 0.07, ve - 0.3])], c.pale, { to: mix(c.pale, t.half, 0.55), grad: [...at(f, -S * 0.3, 0), ...at(f, S * 0.6, 0.6)] })
  // whisker pads and chin
  const pad = f.ax * 0.27
  if (R > 9) {
    on([ellipse(...at(f, nu, Math.min(0.88, nv + 0.4)), f.ax * 0.2, f.ay * 0.13, f.rot, 16)], mix(c.pale, t.half, 0.3), { detail: 0.8 })
    for (const s of [-S, S]) { const [x, y] = at(f, nu + s * 0.19, nv + 0.17); on([ellipse(x, y, pad, pad * 0.78, f.rot + s * 0.2, 22)], s === S ? mix(c.pale, t.half, 0.35) : c.pale, { to: mix(c.pale, t.dark, s === S ? 0.6 : 0.35), grad: [x - S * pad * 0.4, y - pad * 0.5, x + S * pad * 0.8, y + pad * 0.6], detail: 0.8 }) }
  }
  const iris = crayon(e, B.by.get('eye')) ?? mix(e.role('iris'), e.role('sun'), 0.5), size = clamp(span * 0.24, R * 0.15, R * 0.27)
  eyes.forEach((z, k) => { const side = eyes.length === 1 ? 1 : eu[k]![0]! < nu0 + 0.001 ? -1 : 1, w = z.w ? clamp(Math.max(z.w, z.shut ? 0 : z.h * 0.8), size * 0.8, R * (z.h < z.w * 0.4 ? 0.24 : 0.42)) : size; beastEye(e, z, w, side, f.rot, c, iris, skin(z.x, z.y)) })
  muzzle(e, B, c, nx, ny, R, on)
  whiskers(e, B, c, nu, nv, im)
}

/** Nose, the short cleft below it and the two curves of the mouth, which keep the drawn smile. */
function muzzle(e: Easel, B: Beast, c: Coat, nx: number, ny: number, R: number, on: (p: Path[], c: RGB, o?: Parameters<typeof fur>[3]) => void) {
  const { f, lips } = B, { t, S, i } = c, cat = c.kind === 'cat', w = clamp(B.nose?.[2] ? B.nose[2] / 2 : 0, R * (cat ? 0.1 : 0.17), R * (cat ? 0.17 : 0.3)), g = frame(nx, ny, w, w, f.rot), own = crayon(e, B.by.get('nose')), dark = mix(t.deep, e.role('pupil'), 0.5)
  const nose = own ?? (cat ? mix(e.role('cheek'), t.dark, 0.25) : dark)
  if (lips?.open && lips.f.ax > 4) {
    const W = clamp(lips.f.ax, R * 0.12, R * 0.5), h = clamp(lips.open * lips.f.ax * 0.5, R * 0.08, R * 0.4), m = frame(lips.f.x, lips.f.y, W, h, f.rot)
    e.fill({ paths: [blob(m, [-1, -0.7, -0.4, -0.9, 0, -0.75, 0.4, -0.9, 1, -0.7, 0.72, 0.4, 0, 1, -0.72, 0.4])], color: mix(dark, e.role('lip'), 0.25), mat: Material.object, detail: 1 })
    e.fill({ paths: [blob(m, [-0.5, 0.1, 0, -0.1, 0.5, 0.1, 0.42, 0.7, 0, 0.94, -0.42, 0.7])], color: mix(e.role('lip'), e.role('cheek'), 0.5), mat: Material.object, detail: 1, bulge: 0.6 })
  }
  if (R < 10) return e.fill({ paths: [ellipse(nx, ny, Math.max(1.6, w), Math.max(1.4, w * 0.75), 0, 8)], color: nose, mat: Material.object, detail: 1 })
  const smile = lips ? clamp(lips.smile, -0.5, 0.6) : 0.22, reach = lips ? clamp(lips.f.ax, R * 0.2, R * 0.52) : R * (cat ? 0.3 : 0.4), drop = w * (cat ? 1.5 : 1.25), wide = clamp(R * 0.034, 2, 6)
  const cleft = sweep(g, [0, 0.5, 0.03, drop / w]); e.line({ pts: cleft, press: weigh(cleft, (k) => 0.6 + 0.4 * k), width: wide * 0.8, color: dark, role: 'detail', object: i })
  if (!lips?.open) for (const s of [-1, 1]) { const k = reach / w, p = sweep(g, [0, drop / w, s * k * 0.42, drop / w + k * (0.2 + smile * 0.18), s * k, drop / w - k * (smile * 0.75 - 0.1)], 6); e.line({ pts: p, press: weigh(p, (q) => 1 - 0.7 * q), width: wide, color: dark, role: 'detail', object: i }) }
  if (cat) e.fill({ paths: [blob(g, [-1, -0.62, -0.5, -0.74, 0, -0.64, 0.5, -0.74, 1, -0.62, 0.72, 0.1, 0.24, 0.62, 0, 0.74, -0.24, 0.62, -0.72, 0.1], 3)], color: shade(nose, 0.04), color2: shade(nose, -0.13), grad: [...at(g, -S * 0.5, -0.6), ...at(g, S * 0.5, 0.7)], mat: Material.object, bulge: 0.9, detail: 1 })
  else {
    e.fill({ paths: [blob(g, [-1, -0.3, -0.7, -0.78, 0, -0.9, 0.7, -0.78, 1, -0.3, 0.86, 0.3, 0.4, 0.62, 0, 0.8, -0.4, 0.62, -0.86, 0.3], 4)], color: mix(nose, t.half, 0.16), color2: nose, grad: [...at(g, -S * 0.3, -0.8), ...at(g, S * 0.3, 0.3)], mat: Material.object, bulge: 1, detail: 1 })
    if (w > 7) e.fill({ paths: [ellipse(...at(g, -S * 0.32, -0.46), w * 0.24, w * 0.12, f.rot - S * 0.2, 10)], color: mix(nose, e.role('eyeWhite'), 0.55), mat: Material.object, detail: 1 })
  }
  void on
}

function dogEars(e: Easel, B: Beast, c: Coat, im: number, front: boolean) {
  const { f, r } = B, { t, S } = c, ears = [...B.ears]
  if (im > 0.15) for (const s of [-1, 1]) if (!ears.some((q) => q.side === s)) ears.push({ tip: at(f, s * 1.2, 0.42), a0: s * 24, a1: s * 80, side: s, shape: null, ink: null })
  for (const q of ears) {
    const [tu, tv] = into(f, ...q.tip), [, bv] = into(f, ...(rim(f, r, (q.a0 + q.a1) / 2, (q.a0 + q.a1) / 2, 1, 0) as [number, number])), up = tv < bv - 0.2 && Math.abs(tu) < 1.25, shaded = q.side === S
    if (up === front) continue
    const dark = mix(t.half, c.mark, c.own ? 0.25 : 0.55)
    let form: Path
    if (up) {
      // pricked ears: like a cat's, softer at the tip
      const lo = Math.min(q.a0, q.a1), hi = Math.max(q.a0, q.a1), a = rim(f, r, lo, lo, 0.84, 0), b = rim(f, r, hi, hi, 0.84, 0), [x, y] = q.tip, L = Math.hypot(x - f.x, y - f.y), nx = (-(y - f.y) / L) * f.ax * 0.07, ny = ((x - f.x) / L) * f.ax * 0.07
      form = curve([...a, lerp(a[0]!, x, 0.55) - nx * 0.7, lerp(a[1]!, y, 0.55) - ny * 0.7, x - nx, y - ny, x + nx, y + ny, lerp(b[0]!, x, 0.55) + nx * 0.7, lerp(b[1]!, y, 0.55) + ny * 0.7, ...b], true, 5)
    } else if (q.shape && area(q.shape) > f.ax * f.ay * 0.1) form = curve(thin(q.shape, 14), true, 4)
    else if (q.ink) form = turnRight(path([...curve(thin(q.ink.pts, 12), false, 4), ...rim(f, r, ...(Math.hypot(q.ink.pts[0]! - f.x, q.ink.pts[1]! - f.y) < Math.hypot(q.ink.pts[q.ink.pts.length - 2]! - f.x, q.ink.pts[q.ink.pts.length - 1]! - f.y) && false ? [q.a0, q.a1] as const : nearFirst(q, f)), lerp(0.86, 0.98, ramp(Math.abs(q.a1 - q.a0), 45, 90)), 6)]))
    else form = blob(f, [q.side * 0.42, -0.9, q.side * 0.86, -0.92, q.side * 1.16, -0.5, q.side * 1.34, 0.1, q.side * 1.26, 0.5, q.side * 1.02, 0.58, q.side * 0.86, 0.2, q.side * 0.8, -0.3], 5)
    if (!up && q.ink && im > 0.3) {
      // an ear drawn beside the head is moved to where it grows, at the corner of the crown
      const [x, y] = at(f, q.side * 0.6, -0.62); let px = x, py = y, near = Infinity
      for (let k = 0; k < form.length; k += 2) { const d = Math.hypot(form[k]! - x, form[k + 1]! - y); if (d < near) { near = d; px = form[k]!; py = form[k + 1]! } }
      // as far as it leaves the eye free
      if (near < f.ax * 0.6 && !holds(form, x, y)) for (const far of [1, 0.7, 0.4]) {
        const there = form.map((v, k) => v + far * (k % 2 ? y - py : x - px)); if (B.eyes.some((z) => holds(there, z.x, z.y) || holds(there, z.x + q.side * f.ax * 0.2, z.y))) continue
        form = there; break
      }
    }
    const z = box(form), run = Math.PI / 2 + q.side * -0.15
    fur(e, [form], shaded ? shade(dark, -0.03) : shade(dark, 0.06), { to: shade(dark, shaded ? -0.15 : -0.08), grad: [z.x + (S > 0 ? 0 : z.w), z.y, z.x + (S > 0 ? z.w : 0), z.y + z.h], bulge: 0.6, detail: 0.65, flow: { mode: 'angle', at: [up ? -Math.PI / 2 : run], force: 0.85 } })
    if (f.ax > 24 && !up) { const x = z.x + z.w * 0.5, s = sweep(frame(x, z.y, z.w / 2, z.h, 0), [q.side * -0.35, 0.16, q.side * 0.1, 0.42, q.side * 0.02, 0.8], 5), w = z.w * 0.1; if ([0.25, 0.5, 0.75, 0.98].every((k) => { const j = Math.round((s.length / 2 - 1) * k) * 2; return holds(form, s[j]! - w, s[j + 1]!) && holds(form, s[j]! + w, s[j + 1]!) })) fur(e, [ribbon(s, (k) => z.w * 0.09 * Math.sin(Math.PI * clamp(k * 0.9 + 0.05, 0, 1)))], shade(dark, shaded ? -0.16 : 0.14), { bulge: 0, detail: 0.7, flow: { mode: 'angle', at: [run] } }) }
    if (f.ax > 24 && up) { const [bx, by] = rim(f, r, (q.a0 + q.a1) / 2, (q.a0 + q.a1) / 2, 0.9, 0) as [number, number]; fur(e, [Float32Array.from(form, (v, k) => lerp(k % 2 ? lerp(by, q.tip[1], 0.3) : lerp(bx, q.tip[0], 0.3), v, 0.58))], mix(mix(e.role('cheek'), t.dark, 0.5), t.deep, shaded ? 0.4 : 0.1), { bulge: 0, detail: 0.8 }) }
    const hang = up ? null : hem(form, f, q.side), w = clamp(f.ax * 0.032, 2, 7)
    if (hang) { c.pen.over(form); c.pen.line(hang, w, c.ink, false) } else c.pen.shape(form, w, c.ink)
  }
}
/** The outline of a hanging ear, open where it grows out of the skull; null when it does not touch that place. */
function hem(form: Path, f: Frame, side: number): Path | null {
  const n = form.length / 2, root = (k: number) => { const [u, v] = into(f, form[k * 2]!, form[k * 2 + 1]!); return Math.hypot(u, v) < 0.96 && Math.hypot(u * side - 0.5, v + 0.68) < 0.4 }
  let a = 0, most = 0, from = -1
  for (let k = 0; k < n * 2; k++) if (root(k % n)) from = -1; else { if (from < 0) from = k; if (k - from + 1 > most && k - from < n) { a = from; most = k - from + 1 } }
  if (most >= n || most < 4) return null
  const p: number[] = []; for (let j = 0; j < most; j++) { const k = ((a + j) % n) * 2; p.push(form[k]!, form[k + 1]!) }
  return path(p)
}
/** The base of an ear, walked back from where its stroke ends. */
const nearFirst = (q: Ear, f: Frame): [number, number] => { const p = q.ink!.pts, n = p.length, ang = (x: number, y: number) => { const [u, v] = into(f, x, y); return Math.atan2(u, -v) / TURN }; return [ang(p[n - 2]!, p[n - 1]!), ang(p[0]!, p[1]!)] }

function dogHead(e: Easel, B: Beast, c: Coat, im: number) {
  const { f, r, eyes } = B, { t, S } = c, R = Math.min(f.ax, f.ay), { ve, nu, nv, span, eu, nu0 } = plan(B, false), part = e.part()
  dogEars(e, B, c, im, false)
  const edge = curve(rim(f, r, 0, 354, 1, 59), true, 2), [gx0, gy0] = at(f, -S * 0.5, -0.7), [gx1, gy1] = at(f, S * 0.95, 0.7), gl = (gx1 - gx0) ** 2 + (gy1 - gy0) ** 2, skin = (x: number, y: number) => blend(t.light, t.half, clamp(((x - gx0) * (gx1 - gx0) + (y - gy0) * (gy1 - gy0)) / gl, 0, 1))
  const from: Flow = { mode: 'rays', at: at(f, nu, nv - 0.1), force: 0.85 }, on = (paths: Path[], color: RGB, o: Parameters<typeof fur>[3] = {}) => fur(e, paths, color, { part, bulge: 0.6, flow: from, detail: 0.7, ...o })
  fur(e, [edge], t.light, { to: t.half, grad: [gx0, gy0, gx1, gy1], part, bulge: 0.6, detail: 0.5, flow: from })
  c.pen.shape(edge, clamp(R * 0.036, 2, 7.5), c.ink)
  if (R > 12) on([path([...rim(f, r, S * 50, S * 176, 1, 18), ...place(f, [S * 0.2, 0.9, S * 0.46, 0.66, S * 0.58, 0.3, S * 0.62, 0, S * 0.7, -0.4])])], skin(...at(f, S * 0.55, 0.2)), { to: t.dark, grad: [...at(f, S * 0.5, 0.1), ...at(f, S * 0.95, 0.3)] })
  if (R > 18 && c.pattern === 'patch') { const k = eu[0] && eyes.length > 1 ? (S > 0 ? eu[0]! : eu[eu.length - 1]!) : [-S * 0.36, ve], s = -S; on([blob(f, [k[0]! - s * 0.18, ve - 0.3, k[0]!, ve - 0.5, k[0]! + s * 0.34, ve - 0.4, k[0]! + s * 0.42, ve + 0.05, k[0]! + s * 0.2, ve + 0.34, k[0]! - s * 0.08, ve + 0.28, k[0]! - s * 0.22, ve])], mix(c.mark, t.half, 0.15), { to: c.mark, grad: [...at(f, k[0]!, ve - 0.4), ...at(f, k[0]!, ve + 0.4)] }) }
  if (R > 18 && c.pattern === 'socks') on([blob(f, [nu0, -0.96, nu0 + 0.1, ve - 0.4, nu0 + 0.09, ve, nu + 0.3, nv, nu, nv + 0.2, nu - 0.3, nv, nu0 - 0.09, ve, nu0 - 0.1, ve - 0.4])], c.pale, { to: mix(c.pale, t.half, 0.4), grad: [...at(f, 0, -0.9), ...at(f, 0, nv)] })
  // the muzzle stands forward: light on top, a shadow under it, jowls either side of the cleft
  if (R > 9) {
    const m = frame(...at(f, nu, lerp(nv, 1, 0.42)), f.ax * 0.5, Math.max(f.ay * 0.2, (1 - nv) * f.ay * 0.62), f.rot)
    on([blob(m, [-0.98, 0.1, -0.86, -0.62, -0.44, -1.12, 0.44, -1.12, 0.86, -0.62, 0.98, 0.1, 0.72, 0.72, 0.3, 0.95, -0.3, 0.95, -0.72, 0.72])], c.pale, { to: mix(c.pale, t.dark, 0.5), grad: [...at(m, -S * 0.5, -0.8), ...at(m, S * 0.8, 0.8)], detail: 0.7 })
    on([blob(m, [-0.34, 0.62, 0, 0.74, 0.34, 0.62, 0.3, 0.96, 0, 1.06, -0.3, 0.96])], mix(c.pale, t.dark, 0.35), { detail: 0.85 })
  }
  const iris = crayon(e, B.by.get('eye')) ?? mix(e.role('trunk'), e.role('pollen'), 0.4), size = clamp(span * 0.17, R * 0.11, R * 0.2)
  eyes.forEach((z, k) => {
    const side = eyes.length === 1 ? 1 : eu[k]![0]! < nu0 + 0.001 ? -1 : 1, w = z.w ? clamp(Math.max(z.w, z.shut ? 0 : z.h * 0.7), size * 0.8, R * 0.4) : size
    beastEye(e, z, w, side, f.rot, c, iris, skin(z.x, z.y))
    // the thinking spot over the eye
    if (R > 22 && im > 0.3 && !z.shut) { const [x, y] = at(frame(z.x, z.y, w, w, f.rot), side * -0.25, -1.75), [u, v] = into(f, x, y); if (Math.hypot(u, v) < 0.84 - (w * 0.6) / R) on([ellipse(x, y, w * 0.72, w * 0.36, f.rot + side * 0.35, 14)], mix(skin(x, y), c.pale, 0.55), { detail: 0.9 }) }
  })
  muzzle(e, B, c, ...at(f, nu, nv), R, on)
  const lap = B.by.get('tongue')?.[0]
  if (lap) {
    const q = box(lap.pts), g = frame(q.x + q.w / 2, q.y, Math.max(q.w / 2, R * 0.09), q.h), pink = mix(e.role('lip'), e.role('cheek'), 0.5), top = mix(pink, t.deep, 0.35), lick = blob(g, [-0.8, 0, 0.8, 0, 1, 0.45, 0.9, 0.82, 0.45, 1, -0.45, 1, -0.9, 0.82, -1, 0.45], 4), m = sweep(g, [0, 0.06, 0.04, 0.4, 0, 0.74], 4)
    fur(e, [lick], top, { to: pink, grad: [g.x, g.y, g.x, g.y + g.ay * 0.5], bulge: 0.8, detail: 0.9 })
    c.pen.shape(lick, clamp(R * 0.024, 1.5, 4), mix(c.ink, pink, 0.2)); e.line({ pts: m, press: weigh(m, (k) => 1 - 0.7 * k), width: clamp(R * 0.026, 1.4, 4), color: top, role: 'detail', object: c.i })
  }
  dogEars(e, B, c, im, true)
  whiskers(e, B, c, nu, nv, im)
}

/* ------------------------------------------------------------------ bodies */

/** Is anything else drawn where this body would go? */
export function clear(e: Easel, o: SceneObject, x0: number, y0: number, x1: number, y1: number): boolean {
  return !e.scene.objects.some((q) => q !== o && q.kind !== 'line' && q.kind !== 'grass' && q.box.x < x1 && q.box.x + q.box.w > x0 && q.box.y < y1 && q.box.y + q.box.h > y0 && q.z >= o.z - 1)
}

/** Something to stand on. A portrait has only a wall, so a whole animal in one gets a floor as well. */
export function stand(e: Easel, cx: number, y: number, w: number, h: number) {
  if (e.scene.mood !== 'portrait') return e.castShadow(cx, y, w, h)
  const top = y - h * 1.5, c = e.role('table'), dx = -e.scene.key[0] * w * 0.35
  if (e.scene.imagination > 0.35 && top > 330) {
    e.fill({ paths: [path([-10, top - 4, 1010, top + 5, 1010, 810, -10, 810])], color: shade(c, -0.03), color2: shade(c, 0.03), grad: [0, top, 0, 800], mat: Material.wood, detail: 0.3, flow: { mode: 'angle', at: [0.02], force: 0.8 } })
    e.fill({ paths: [path([-10, top - 6, 1010, top + 3, 1010, top + 8, -10, top - 1])], color: shade(c, -0.17), mat: Material.wood, detail: 0.7, flow: { mode: 'angle', at: [0.01] } })
  }
  e.fill({ paths: [ellipse(cx + dx * 0.6, y, w * 0.56 + Math.abs(dx) * 0.4, h, 0, 26)], color: mix(top > 330 ? c : e.behind(y), e.role('shadow'), 0.6), mat: Material.shadow, detail: 0.45, flow: { mode: 'angle', at: [0.03], force: 0.6 } })
}

/** A head on its own gets an animal under it, sitting and looking at us. Unit: half the width of the head. */
function sitting(e: Easel, B: Beast, c: Coat, im: number) {
  const { f } = B, { t, S, i } = c, cat = c.kind === 'cat', U = lerp(f.ax, Math.sqrt(f.ax * f.ay), 0.5), [cx, cy] = at(f, 0, 0.62), room = (800 - cy) / U, tall = cat ? 4.1 : 4.3
  const g = frame(cx, cy, U, U * (room < tall ? 1 : clamp(room / tall, 1, 1.12)), 0), w = clamp(U * 0.036, 2.2, 7.5), whole = room > tall * 0.86, foot = tall - 0.28
  if (whole) stand(e, cx, g.y + (foot + 0.02) * g.ay, U * (cat ? 3.6 : 3.2), U * 0.34)
  // tail: round the side that is in the light, or up behind the back when the picture ends above the paws
  if (room > 2.3) {
    const s = -S, low = Math.min(foot, room - 0.5), spine = whole ? (cat ? [s * 1.1, foot - 0.35, s * 1.9, foot - 0.3, s * 2.35, foot - 0.95, s * 2.0, foot - 1.6, s * 2.25, foot - 2.15] : [s * 1.0, foot - 0.3, s * 1.75, foot - 0.45, s * 2.2, foot - 1.05, s * 2.3, foot - 1.6]) : [s * 0.8, low, s * 1.5, low - 0.2, s * 1.95, low - 0.8, s * 1.72, low - 1.5, s * 2.0, low - 2.1]
    const p = place(g, spine), form = tube(e, p, cat ? [0.26, 0.25, 0.23, 0.22, 0.13].map((k) => k * U) : [0.2, 0.26, 0.3, 0.05].map((k) => k * U), t.base, S, { mat: Material.object, detail: 0.6 })
    if (c.pattern === 'tabby') { const q = curve(p, false, 6), n = q.length / 2, rings = [0.4, 0.58, 0.74, 0.9].map((k) => { const j = Math.round(k * (n - 1)), a = Math.max(0, j - 1), b = Math.min(n - 1, j + 1); return ribbon([q[a * 2]!, q[a * 2 + 1]!, q[b * 2]!, q[b * 2 + 1]!], () => U * lerp(0.225, 0.15, ramp(k, 0.7, 1))) }); fur(e, rings.map(turnRight), c.mark, { bulge: 0, detail: 0.8 }) }
    c.pen.shape(form, w, c.ink)
  }
  const shape = cat ? [0, -0.5, 0.5, -0.3, 0.76, 0.3, 0.94, 0.95, 1.05, 1.7, 1.3, 2.35, 1.52, 2.95, 1.46, 3.5, 1.2, foot, 0, foot + 0.02] : [0, -0.5, 0.56, -0.3, 0.86, 0.3, 1.08, 0.95, 1.1, 1.75, 1.18, 2.4, 1.38, 3.0, 1.38, 3.6, 1.16, foot, 0, foot + 0.02]
  const both = [...shape]; for (let k = shape.length - 4; k > 0; k -= 2) both.push(-shape[k]!, shape[k + 1]!)
  const body = blob(g, both, 4), part = e.part(), down: Flow = { mode: 'flame', at: [cx, g.y + foot * g.ay, cy - U], force: 0.9 }, on = (p: Path[], color: RGB, o: Parameters<typeof fur>[3] = {}) => fur(e, p, color, { part, bulge: 0.6, flow: down, detail: 0.55, ...o })
  on([body], t.light, { to: mix(t.half, t.dark, 0.35), grad: [...at(g, -S * 0.9, 0.8), ...at(g, S * 1.3, 2.4)], detail: 0.4 })
  c.pen.shape(body, w, c.ink)
  // haunches
  for (const s of [-S, S]) on([blob(g, [s * 0.62, foot - 1.35, s * 1.0, foot - 1.62, s * 1.4, foot - 1.1, s * 1.46, foot - 0.4, s * 1.1, foot - 0.06, s * 0.66, foot - 0.2, s * 0.52, foot - 0.8], 4)], s === S ? t.half : t.light, { to: s === S ? t.dark : t.half, grad: [...at(g, s * 1.0 - S * 0.4, foot - 1.4), ...at(g, s * 1.0 + S * 0.4, foot - 0.3)], detail: 0.55, flow: { mode: 'swirl', at: at(g, s * 0.9, foot - 0.7), force: 0.7 } })
  if (c.pattern === 'tabby') on([-1, 1].flatMap((s) => [[0.92, 1.15, 0.72, 1.3, 0.56, 1.28], [1.02, 1.65, 0.8, 1.8, 0.6, 1.76], [1.22, 2.2, 1.0, 2.22, 0.8, 2.1], [1.42, 2.72, 1.18, 2.66, 0.96, 2.72], [1.48, 3.12, 1.24, 3.04, 1.02, 3.12]].map((q) => ribbon(sweep(g, q.map((v, k) => (k % 2 ? v : v * s)), 4), (k) => U * 0.06 * Math.sin(Math.PI * clamp(k * 0.8 + 0.18, 0, 1))))).map(turnRight), c.mark, { detail: 0.7 })
  // the gap between the forelegs, then the forelegs themselves
  on([blob(g, [0, 1.7, 0.3, 2.4, 0.34, foot - 0.12, 0, foot - 0.05, -0.34, foot - 0.12, -0.3, 2.4], 4)], mix(t.dark, t.deep, 0.35), { detail: 0.6 })
  const sock = c.pattern === 'socks' || c.pattern === 'patch'
  for (const s of [S, -S]) {
    const x = cat ? 0.4 : 0.5, leg = tube(e, place(g, [s * (x + 0.1), 1.35, s * (x + 0.02), 2.5, s * x, foot - 0.2]), [0.34, 0.27, 0.22, 0.21].map((k) => k * U), s === S ? t.half : t.base, S, { mat: Material.object, part: e.part(), detail: 0.6 })
    const paw = frame(...at(g, s * (x + 0.02), foot - 0.14), U * 0.33, U * 0.22, 0), pc = sock ? c.pale : t.base
    if (sock) fur(e, [ribbon(sweep(g, [s * x, foot - 0.75, s * x, foot - 0.2], 3), () => U * 0.225)], s === S ? mix(pc, t.half, 0.4) : pc, { bulge: 0.6 })
    fur(e, [blob(paw, [-0.9, 0.5, -0.98, -0.2, -0.5, -0.86, 0, -0.98, 0.5, -0.86, 0.98, -0.2, 0.9, 0.5, 0, 0.72])], s === S ? mix(pc, t.half, 0.35) : shade(pc, 0.04), { to: mix(pc, t.dark, 0.6), grad: [...at(paw, -S * 0.4, -0.8), ...at(paw, S * 0.5, 0.7)], bulge: 0.8, detail: 0.8 })
    c.pen.over(leg); c.pen.over(ellipse(paw.x, paw.y, paw.ax, paw.ay, 0, 14)); c.pen.line(piece(leg, 0.12, 0.46), w * 0.8, c.ink, false); c.pen.line(piece(leg, 0.54, 0.88), w * 0.8, c.ink, false); c.pen.line(blob(paw, [-0.98, -0.1, -0.9, 0.5, 0, 0.72, 0.9, 0.5, 0.98, -0.1], 4), w, c.ink, false)
    if (U > 34) for (const u of [-0.3, 0.3]) { const q = sweep(paw, [u, 0.02, u * 1.1, 0.56], 3); e.line({ pts: q, width: w * 0.6, color: c.ink, role: 'detail', object: i }) }
  }
  // the breast, with a ruff that ends in points
  const bib = [0, -0.4, 0.44, -0.1, 0.6, 0.5, 0.5, 1.0, 0.56, 1.4, 0.3, 1.38, 0.26, 1.82, 0.02, 1.62], ruff = [...bib]; for (let k = bib.length - 2; k > 0; k -= 2) ruff.push(-bib[k]!, bib[k + 1]!)
  on([blob(g, ruff, 3)], c.pattern === 'plain' ? shade(t.light, 0.03) : mix(c.pale, t.light, 0.15), { to: mix(c.pattern === 'plain' ? t.base : c.pale, t.half, 0.6), grad: [...at(g, -S * 0.3, 0.2), ...at(g, S * 0.6, 1.4)], detail: 0.65 })
  // the head throws its shade on the breast
  on([blob(g, [-0.72, -0.2, 0, 0.0, 0.72, -0.2, 0.66, 0.34, 0.1 * S, 0.62, -0.66, 0.34], 4)], mix(t.dark, t.deep, 0.2), { to: t.half, grad: [cx, cy + U * 0.2, cx, cy + U * 0.66], detail: 0.6 })
  if (!cat && im > 0.6) {
    const band = sweep(g, [-0.78, 0.18, -0.4, 0.5, 0, 0.6, 0.4, 0.5, 0.78, 0.18], 5), cc = e.role('heart')
    e.fill({ paths: [ribbon(band, () => U * 0.085)], color: cc, color2: shade(cc, -0.14), grad: [...at(g, -S * 0.6, 0), ...at(g, S * 0.7, 0)], mat: Material.cloth, bulge: 0.8, detail: 0.85 })
    e.fill({ paths: [ellipse(...at(g, 0.02, 0.8), U * 0.12, U * 0.13, 0, 16)], color: mix(e.role('sun'), t.base, 0.25), mat: Material.object, bulge: 1, detail: 1 })
  }
}

/**
 * What is sure about an animal drawn from the side, however badly: the ground it stands on, how long and how tall it is,
 * which way it goes, how high it carries head and tail. All the rest is anatomy. The unit is D, the depth of the chest.
 */
export interface Stance { F: number; x: number; G: number; D: number; /** 0 a tall dog, 1 a dachshund */ low: number; H: number; L: number; hx: number; hy: number; R: number; tail: { u: number; v: number; bow: number } | null; legs: number; feet: [number, number]; pose: 'stands' | 'lies' | 'sits'; own: boolean }

export function stanceOf(b: { x: number; y: number; w: number; h: number }, B: Beast, cat: boolean, strokes: CleanStroke[]): Stance {
  const N = 40, top = new Float32Array(N).fill(1e9), low = new Float32Array(N).fill(-1e9), ears = new Set([...(B.by.get('ear') ?? []), ...(B.by.get('whisker') ?? [])]), step = Math.max(2, (b.w + b.h) / 180)
  const col = (x: number) => clamp(Math.floor(((x - b.x) / Math.max(1, b.w)) * N), 0, N - 1), xOf = (k: number) => b.x + ((k + 0.5) / N) * b.w, ink: number[] = []
  for (const s of longest(strokes, 60)) {
    if (ears.has(s)) continue
    const p = s.pts, n = p.length
    for (let k = 0; k < n; k += 2) {
      const x = p[k]!, y = p[k + 1]!, last = k + 2 >= n, X = last ? (s.closed ? p[0]! : x) : p[k + 2]!, Y = last ? (s.closed ? p[1]! : y) : p[k + 3]!, m = Math.min(60, Math.max(1, Math.ceil(Math.hypot(X - x, Y - y) / step)))
      for (let j = 0; j < m; j++) { const u = lerp(x, X, j / m), v = lerp(y, Y, j / m), q = col(u); if (v < top[q]!) top[q] = v; if (v > low[q]!) low[q] = v; if (ink.length < 6000) ink.push(u, v) }
    }
  }
  const T = B.body ? box(B.body) : null, G0 = b.y + b.h, median = (q: number[]) => (q.length ? q.sort((p, z) => p - z)[q.length >> 1]! : NaN), cols = Array.from({ length: N }, (_, k) => k).filter((k) => top[k]! < 1e8)
  // columns that reach from the back down to the ground hold a leg
  const foot = (back: number) => cols.filter((k) => low[k]! > G0 - b.h * 0.3 && top[k]! < lerp(back, G0, 0.5)), middle = cols.filter((k) => k > N * 0.3 && k < N * 0.7)
  let back = T ? T.y + T.h * 0.06 : median(middle.map((k) => top[k]!)); if (!Number.isFinite(back)) back = b.y + b.h * 0.3
  let on = foot(back), G = G0
  if (!T && on.length > 1) { const a = on[0]!, z = on[on.length - 1]!, m = cols.filter((k) => k >= a && k <= z).map((k) => top[k]!); if (m.length > 5) { back = median(m); on = foot(back) } }
  // legs are real when the ink between them rises
  let runs = 0; for (let k = 0; k < on.length; k++) if (!k || on[k]! - on[k - 1]! > 1) runs++
  const legged = B.legs.length > 0 || (runs > 1 && on.length < cols.length * 0.7)
  if (B.legs.length) G = Math.max(...B.legs.map((q) => q[3]!), T ? T.y + T.h : 0)
  /* which way it goes: the head stands higher, is thicker than a tail, and has the marks */
  let F = B.F
  if (!T) {
    const side = (s: number) => { const q = cols.filter((k) => (s < 0 ? k < N * 0.24 : k > N * 0.76)); return { up: Math.min(...q.map((k) => top[k]!), G0), thick: median(q.filter((k) => (s < 0 ? k > N * 0.03 : k < N * 0.97)).map((k) => Math.min(low[k]!, G0 - b.h * 0.3) - top[k]!)) || 0 } }, a = side(-1), z = side(1)
    const marks = strokes.filter((s) => s.box.w < b.w * 0.16 && s.box.h < b.h * 0.3 && s.box.y < b.y + b.h * 0.5).reduce((n, s) => n + Math.sign(mid(s)[0] - b.x - b.w / 2), 0)
    const v = ((a.up - z.up) / b.h) * 2.2 + ((z.thick - a.thick) / b.h) * 1.6 + clamp(marks, -2, 2) * 0.35; F = B.look || (v >= 0 ? 1 : -1)
  }
  /* how long */
  const wide = b.w, hw0 = Math.max(G - back, b.h * 0.34)
  let x0: number, x1: number
  if (T) { x0 = T.x; x1 = T.x + T.w } else if (on.length > 1 && legged) { x0 = xOf(on[0]!) - hw0 * 0.1; x1 = xOf(on[on.length - 1]!) + hw0 * 0.1; if (x1 - x0 < hw0 * 0.8 || x1 - x0 < wide * 0.32) { x0 = b.x + wide * (F > 0 ? 0.14 : 0.26); x1 = b.x + wide * (F > 0 ? 0.74 : 0.86) } } else { x0 = b.x + wide * (F > 0 ? 0.08 : 0.24); x1 = b.x + wide * (F > 0 ? 0.76 : 0.92) }
  const Lm = Math.max(8, x1 - x0), noLeg = !legged && T, hw = noLeg ? Math.max(T!.h * (cat ? 1.7 : 1.9), Lm * 0.5) : hw0; if (noLeg) G = back + hw
  /* the nearest animal there is: tall and short in the back, or long and low */
  const ratio = Lm / hw, drop = ramp(ratio, 1.3, 3.1), H = lerp(cat ? 1.92 : 2.0, cat ? 1.6 : 1.45, drop), L = lerp(cat ? 2.35 : 2.12, cat ? 2.9 : 3.25, drop), D = Math.max(3, Math.sqrt((hw / H) * (Lm / L)))
  let x = (x0 + x1) / 2
  /* the head: where it was drawn, as far as a neck reaches */
  const xb = L / 2, f = B.f, tall = Math.min(...cols.filter((k) => (F > 0 ? k > N * 0.68 : k < N * 0.32)).map((k) => top[k]!), back), front = !B.whole
  const R0 = cat ? 0.56 : B.eyes.filter((q) => q.drawn).length > 1 ? 0.52 : 0.33, R = D * (front ? clamp(Math.sqrt(f.ax * f.ay) / D, R0, R0 * (R0 > 0.4 ? 1.5 : 1.35)) : R0 * 1.06), hu = front ? ((f.x - x) * F) / D : xb + 0.3, hv = (G - (front ? f.y : tall + R)) / D
  const hx = clamp(hu, xb - 0.12, xb + 0.42), hy = clamp(hv, H + (cat ? 0.2 : 0.12), H + (cat ? 0.62 : 0.72) - 0.3 * Math.max(0, hx - xb))
  /* the tail: its end, seen from the root */
  let tail: Stance['tail'] = null
  const chord = (p: ArrayLike<number>, rx: number, ry: number) => {
    let far = 0, tx = rx, ty = ry; for (let k = 0; k + 1 < p.length; k += 2) { const d = Math.hypot(p[k]! - rx, p[k + 1]! - ry); if (d > far) { far = d; tx = p[k]!; ty = p[k + 1]! } }
    let bow = 0, n = 0; for (let k = 0; k + 1 < p.length; k += 2) { bow += ((p[k]! - rx) * (ty - ry) - (p[k + 1]! - ry) * (tx - rx)) / (far * far || 1); n++ }
    return { u: ((tx - rx) * F) / D, v: (ry - ty) / D, bow: clamp((bow / (n || 1)) * F * 1.4, -0.2, 0.2), far }
  }
  if (B.tail && B.tail.length > 3) { const q = B.tail, c0 = [x, G - H * D * 0.8], d0 = Math.hypot(q[0]! - c0[0]!, q[1]! - c0[1]!), d1 = Math.hypot(q[q.length - 2]! - c0[0]!, q[q.length - 1]! - c0[1]!); const g = d0 < d1 ? chord(q, q[0]!, q[1]!) : chord(q, q[q.length - 2]!, q[q.length - 1]!); if (g.far > D * 0.12) tail = g }
  if (!tail) {
    // ink that reaches out behind the rump
    const rx = x - F * (L / 2) * D, ry = G - (H - 0.2) * D, out: number[] = [rx, ry]
    for (let k = 0; k < ink.length; k += 2) { const u = (rx - ink[k]!) * F, v = ink[k + 1]! - ry; if (u > D * 0.06 && v < D * 0.95) out.push(ink[k]!, ink[k + 1]!) }
    const g = chord(out, rx, ry); if (g.far > D * 0.45) tail = g
  }
  // the whole animal stays on the board
  const left = x - (xb + 0.9) * D, right = x + (xb + 0.9) * D; if (left < 6) x += Math.min(6 - left, D); if (right > 994) x -= Math.min(right - 994, D)
  const pose = b.h > b.w * 1.28 && !B.legs.length && B.steps < 2 && (B.whole || Math.abs(f.x - b.x - b.w / 2) < b.w * 0.2) ? 'sits' : T && !legged && T.w > T.h * 1.25 && G0 < T.y + T.h * 1.25 ? 'lies' : 'stands'
  const feet = B.legs.length > 1 ? B.legs.map((q) => ((q[2]! - x) * F) / D) : on.map((k) => ((xOf(k) - x) * F) / D), mean = (q: number[], z: number) => (q.length ? q.reduce((s, v) => s + v, 0) / q.length : z), hind = mean(feet.filter((v) => v < -0.1), -L / 2 + 0.34) + L / 2 - 0.34, fore = mean(feet.filter((v) => v > 0.1), xb - 0.36) - xb + 0.36
  return { F, x, G, D, low: drop, H, L, hx: x + F * hx * D, hy: G - hy * D, R, tail, legs: B.legs.length || runs, feet: [clamp(hind, -0.24, 0.24), clamp(fore, -0.24, 0.24)], pose, own: front }
}

/** Head, neck, trunk, haunch and hock, straight forelegs: a dog or a cat on its feet, seen from the side. */
function standing(e: Easel, c: Coat, z: Stance, im: number, facing: boolean) {
  const { t, S } = c, cat = c.kind === 'cat', { F, D, H, L, G, x: X } = z, K = H - 1, w = clamp(D * 0.038, 1.8, 6.5), sock = c.pattern === 'socks', r = -L / 2, b = L / 2, m = 0, k0 = clamp(K / 0.8, 0.66, 1), fine = D > 13
  const P = (q: readonly number[]): number[] => q.map((v, k) => (k % 2 ? G - v * D : X + F * v * D)), at1 = (u: number, v: number): [number, number] => [X + F * u * D, G - v * D]
  stand(e, X, G - D * 0.02, L * D * 1.12, Math.max(3, D * 0.13))
  /* tail */
  const root = [r + 0.1, H - 0.24]
  if (z.tail || im > 0.2) {
    let p: number[]
    if (z.tail) {
      // it leaves along the back, bends, and ends where the drawn one points
      const len = Math.hypot(z.tail.u, z.tail.v) || 1, l = clamp(len, cat ? 1.6 : 1.15, cat ? 2.2 : 1.45), v0 = z.tail.v / len, u = Math.min(z.tail.u / len, v0 < 0 ? -0.36 : -0.24) * l, v = v0 * l * (v0 < -0.5 ? 0.9 : 1), k = z.tail.bow + (v0 > 0.2 ? 0.1 : -0.06), q = (a: number, m: number): [number, number] => [root[0]! + u * a - v * m, root[1]! + v * a + u * m]
      p = P(cat ? [root[0]!, root[1]!, ...q(0.18, 0.13 + k * 0.4), ...q(0.45, 0.13 + k * 0.5), ...q(0.74, -0.02 + k * 0.3), ...q(0.9, -0.06), ...q(1, 0.02)] : [root[0]!, root[1]!, ...q(0.24, 0.06 + k * 0.6), ...q(0.62, k), ...q(1, 0)])
    } else p = P(cat ? [r + 0.1, H - 0.24, r - 0.28, H - 0.16, r - 0.52, H + 0.28, r - 0.44, H + 0.86, r - 0.62, H + 1.26] : [r + 0.1, H - 0.24, r - 0.2, H - 0.1, r - 0.44, H + 0.16, r - 0.5, H + 0.5])
    const form = tube(e, p, (cat ? [0.14, 0.12, 0.11, 0.105, 0.06] : [0.14, 0.14, 0.125, 0.09, 0.025]).map((v) => v * D), t.base, S, { mat: Material.object, detail: 0.65 })
    if (cat && c.pattern === 'tabby' && D > 26) { const q = curve(p, false, 6), n = q.length / 2; fur(e, [0.4, 0.56, 0.72, 0.88].map((v) => { const j = Math.round(v * (n - 1)), a = Math.max(0, j - 1), y = Math.min(n - 1, j + 1); return turnRight(ribbon([q[a * 2]!, q[a * 2 + 1]!, q[y * 2]!, q[y * 2 + 1]!], () => D * lerp(0.12, 0.085, ramp(v, 0.7, 1)))) }), c.mark, { bulge: 0, detail: 0.8 }) }
    c.pen.shape(form, w * 0.85, c.ink)
  }
  /* legs: the far pair is a step apart from the near one and lies in the shade */
  const HIND = cat
    ? [r + 0.3, H - 0.2, r + 0.6, H - 0.34, r + 0.77, H - 0.68, r + 0.72, K * 0.98 + 0.02, r + 0.46, K * 0.71, r + 0.17, K * 0.48, r + 0.16, K * 0.25 + 0.05, r + 0.25, 0.14 * k0, r + 0.4, 0.085 * k0, r + 0.41, 0.01, r + 0.09, 0, r + 0.03, 0.09 * k0, r + 0.04, K * 0.28 + 0.03, r - 0.05, K * 0.56, r + 0.15, K * 0.83, r + 0.03, H - 0.8, r - 0.02, H - 0.48, r + 0.08, H - 0.27]
    : [r + 0.3, H - 0.2, r + 0.6, H - 0.34, r + 0.77, H - 0.68, r + 0.76, K * 0.98 + 0.03, r + 0.5, K * 0.74, r + 0.21, K * 0.51, r + 0.2, K * 0.27 + 0.06, r + 0.29, 0.16 * k0, r + 0.46, 0.1 * k0, r + 0.47, 0.01, r + 0.12, 0, r + 0.05, 0.1 * k0, r + 0.06, K * 0.3 + 0.03, r - 0.06, K * 0.61, r + 0.17, K * 0.87, r + 0.02, H - 0.84, r - 0.02, H - 0.5, r + 0.08, H - 0.28]
  const FORE = cat
    ? [b - 0.28, H - 0.54, b - 0.27, H - 0.88, b - 0.4, K * 0.84, b - 0.43, K * 0.36 + 0.03, b - 0.4, 0.17 * k0, b - 0.27, 0.1 * k0, b - 0.21, 0.04, b - 0.25, 0, b - 0.56, 0, b - 0.6, 0.09 * k0, b - 0.56, 0.19 * k0, b - 0.59, K * 0.4 + 0.03, b - 0.61, K * 0.82, b - 0.73, K + 0.05, b - 0.72, H - 0.72, b - 0.54, H - 0.42]
    : [b - 0.25, H - 0.54, b - 0.23, H - 0.88, b - 0.35, K * 0.86, b - 0.38, K * 0.38 + 0.03, b - 0.35, 0.2 * k0, b - 0.2, 0.12 * k0, b - 0.13, 0.04, b - 0.18, 0, b - 0.56, 0, b - 0.6, 0.1 * k0, b - 0.55, 0.21 * k0, b - 0.57, K * 0.4 + 0.03, b - 0.6, K * 0.82, b - 0.74, K + 0.05, b - 0.72, H - 0.74, b - 0.52, H - 0.42]
  const skin = e.part(), a0 = at1(-S * F * 0.1, H + 0.05), a1 = at1(S * F * 0.14, H - 1.0), al = (a1[0] - a0[0]) ** 2 + (a1[1] - a0[1]) ** 2, under = mix(t.half, t.dark, 0.6), tone = (u: number, v: number) => { const [x, y] = at1(u, v); return blend(t.light, under, clamp(((x - a0[0]) * (a1[0] - a0[0]) + (y - a0[1]) * (a1[1] - a0[1])) / al, 0, 1)) }
  const limb = (hind: boolean, away: boolean, dx: number) => {
    const uv = hind ? HIND : FORE, n = uv.length / 2, lean = uv.map((v, k) => (k % 2 ? v + (away ? 0.035 : 0) : v + dx * clamp(1 - uv[k + 1]! / (H - 0.42), 0, 1) ** 0.8)), form = curve(P(lean), true, 4), col = away ? mix(t.half, t.dark, 0.6) : hind ? mix(t.light, tone(r + 0.4, H - 0.3), 0.6) : blend(mix(tone(b - 0.5, H - 0.3), t.light, 0.5), tone(b - 0.5, H - 0.8), 0.32), u0 = (hind ? r + 0.42 : b - 0.46) + (away ? dx * 0.4 : 0), part = away ? e.part() : skin
    fur(e, [form], col, { to: away ? mix(t.dark, t.half, 0.2) : mix(t.half, t.dark, 0.35), grad: hind ? [...at1(u0 - S * F * 0.24, H - 0.3), ...at1(u0 + S * F * 0.34, K * 0.4)] : [...at1(u0, H - 0.5), ...at1(u0 + S * F * 0.14, K * 0.1)], part, bulge: away ? 0.45 : 0.6, detail: 0.62, flow: hind && !away ? { mode: 'swirl', at: at1(r + 0.48, H - 0.62), force: 0.7 } : { mode: 'angle', at: [Math.PI / 2 - F * 0.12], force: 0.75 } })
    const px = (hind ? r + 0.27 : b - 0.38) + dx, paw = frame(...at1(px, 0.08 * k0 + (away ? 0.035 : 0)), D * 0.23 * F, D * 0.1 * k0, 0)
    if (sock && D > 9) { const pc = away ? mix(c.pale, t.dark, 0.5) : c.pale, y = (hind ? K * 0.26 : K * 0.42) + 0.06, q = hind ? [r + 0.04, y, r + 0.2, y + 0.02, r + 0.2, K * 0.2 + 0.05, r + 0.29, 0.16 * k0, r + 0.46, 0.1 * k0, r + 0.47, 0.01, r + 0.12, 0, r + 0.05, 0.1 * k0] : [b - 0.58, y, b - 0.38, y + 0.02, b - 0.35, 0.2 * k0, b - 0.2, 0.12 * k0, b - 0.13, 0.04, b - 0.18, 0, b - 0.56, 0, b - 0.6, 0.1 * k0]
      fur(e, [curve(P(q.map((v, k) => (k % 2 ? v + (away ? 0.035 : 0) : v + dx * clamp(1 - q[k + 1]! / (H - 0.42), 0, 1) ** 0.8))), true, 3)], pc, { to: mix(pc, t.half, 0.5), grad: [...at1(px, 0.4), ...at1(px, 0)], part, bulge: 0.6, detail: 0.8 }) }
    c.pen.over(form); c.pen.line(piece(form, (hind ? 2.15 : 1.2) / n, (hind ? n - 0.7 : n - 2.3) / n), w * (away ? 0.75 : 0.9), c.ink, false)
    if (D > 26) for (const u of [0.26, 0.6]) { const q = sweep(paw, [u, -0.5, u + 0.14, 0.62], 3); e.line({ pts: q, width: w * 0.55, color: c.ink, role: 'detail', object: c.i }) }
  }
  const many = im > 0.1 ? 4 : z.legs, [sh, sf] = z.feet
  if (many > 2) { limb(true, true, sh + 0.32); limb(false, true, sf + (cat ? 0.26 : 0.24)) }
  /* neck and trunk are one form: withers, a level back, the croup; the deep chest and the belly drawn up */
  const R = z.R / D, hx = ((z.hx - X) * F) / D, hy = (G - z.hy) / D, nape: number[] = facing ? [hx - R * 0.62, hy - R * 0.1, hx + R * 0.2, hy - R * 0.3, hx + R * 0.42, hy - R * 0.66] : [hx - R * 0.8, hy + R * 0.42, hx + R * 0.1, hy, hx + R * 0.02, hy - R * 0.78]
  const back = cat ? [r + 0.06, H - 0.26, r + 0.36, H - 0.05, r + 0.84, H + 0.02, m, H - 0.03, b - 0.84, H - 0.05, b - 0.48, H + 0.04] : [r + 0.05, H - 0.28, r + 0.34, H - 0.06, r + 0.8, H, m + 0.05, H - 0.06, b - 0.86, H - 0.03, b - 0.48, H + 0.06], neck = [lerp(b - 0.48, nape[0]!, 0.52) + 0.02, lerp(H + 0.06, nape[1]!, 0.52) + 0.015]
  const chest = [lerp(nape[4]!, b + 0.02, 0.62) + 0.03, lerp(nape[5]!, H - 0.42, 0.62), b + 0.03, H - 0.52, b - 0.02, H - 0.74, b - 0.26, H - 0.95, b - 0.66, H - 1.02, ...(cat ? [m - 0.04, H - 0.98, r + 0.92, H - 0.84] : [m - 0.04, H - 0.93, r + 0.92, H - 0.72]), r + 0.6, H - 0.72, r + 0.12, H - 0.74, r, H - 0.5]
  const trunk = curve(P([...back, ...neck, ...nape, ...chest]), true, 4), part = skin, along: Flow = { mode: 'angle', at: [F * 0.1], force: 0.8 }, on = (p: Path[], color: RGB, q: Parameters<typeof fur>[3] = {}) => fur(e, p, color, { part, bulge: 0.7, flow: along, detail: 0.6, ...q })
  on([trunk], t.light, { to: under, grad: [...a0, ...a1] })
  if (fine) {
    if (cat && c.pattern === 'tabby') on([-0.62, -0.36, -0.1, 0.16, 0.4].map((v) => turnRight(ribbon(curve(P([v * L * 0.62, H - 0.05, v * L * 0.62 - 0.08, H - 0.34, v * L * 0.62 + 0.03, H - 0.62]), false, 4), (k) => D * 0.07 * Math.sin(Math.PI * clamp(k * 0.75 + 0.2, 0, 1))))), c.mark, { detail: 0.75 })
    if (c.pattern === 'patch') on([curve(P([r + 0.36, H - 0.09, r + 0.86, H - 0.03, m + 0.1, H - 0.09, b - 0.84, H - 0.07, b - 0.72, H - 0.3, m + 0.2, H - 0.5, r + 0.9, H - 0.44, r + 0.42, H - 0.36]), true, 4)], c.mark, { to: mix(c.mark, t.deep, 0.3), grad: [...at1(0, H), ...at1(0, H - 0.5)] })
    if (sock) on([curve(P([b + 0.0, H - 0.4, b + 0.02, H - 0.7, b - 0.26, H - 0.93, b - 0.62, H - 0.98, b - 0.46, H - 0.74, b - 0.2, H - 0.48]), true, 4)], mix(c.pale, t.half, 0.2), {})
    // the neck lies in the shade of the head, the shoulder turns toward the light
    on([curve(P([nape[4]! - 0.02, nape[5]! + 0.06, nape[4]! + 0.06 * (facing ? 1 : 0), nape[5]! - 0.12, lerp(nape[4]!, b, 0.5), lerp(nape[5]!, H - 0.4, 0.45), b - 0.2, H - 0.3, lerp(b - 0.3, nape[2]!, 0.4), lerp(H - 0.1, nape[3]!, 0.4)]), true, 4)], mix(t.half, t.dark, 0.45), { to: tone(b - 0.2, H - 0.32), grad: [...at1(nape[4]!, nape[5]!), ...at1(b - 0.18, H - 0.3)] })
    on([curve(P([b - 0.52, H - 0.06, b - 0.24, H - 0.3, b - 0.16, H - 0.62, b - 0.34, H - 0.92, b - 0.72, H - 0.84, b - 0.8, H - 0.46]), true, 4)], mix(tone(b - 0.5, H - 0.3), t.light, 0.5), { to: tone(b - 0.5, H - 0.8), grad: [...at1(b - 0.48, H - 0.3), ...at1(b - 0.48, H - 0.9)], detail: 0.65, flow: { mode: 'angle', at: [Math.PI / 2 - F * 0.35], force: 0.7 } })
  }
  const line = c.pen.line(trunk, w, c.ink); c.pen.over(trunk, line)
  if (many > 1 || im > 0.1) { limb(false, false, sf); limb(true, false, sh) }
  if (!cat && !c.own && im > 0.6 && D > 18) {
    // a collar where the neck is narrowest
    const p0 = [lerp(b - 0.48, nape[0]!, 0.62), lerp(H + 0.06, nape[1]!, 0.62)], p1 = [lerp(nape[4]!, b + 0.02, 0.34), lerp(nape[5]!, H - 0.42, 0.34)], band = curve(P([p0[0]!, p0[1]!, lerp(p0[0]!, p1[0]!, 0.5) - 0.0, lerp(p0[1]!, p1[1]!, 0.5) - 0.06, p1[0]! + 0.03, p1[1]!]), false, 5), cc = e.role('heart')
    e.fill({ paths: [ribbon(band, () => D * 0.055)], color: cc, color2: shade(cc, -0.14), grad: [band[0]!, band[1]!, band[band.length - 2]!, band[band.length - 1]!], mat: Material.cloth, bulge: 0.8, detail: 0.85 })
    e.fill({ paths: [ellipse(...at1(p1[0]! - 0.02, p1[1]! - 0.13), D * 0.075, D * 0.08, 0, 14)], color: mix(e.role('sun'), t.base, 0.25), mat: Material.object, bulge: 1, detail: 1 })
  }
}

/** A long body without legs lies on the ground, forepaws under the chin, the tail laid round it. */
function lying(e: Easel, B: Beast, c: Coat, im: number) {
  const { t, S } = c, cat = c.kind === 'cat', F = B.F, b = box(B.body!), ax = b.w / 2, ay = b.h / 2, g = frame(b.x + ax, b.y + ay, ax, ay), w = clamp(ay * 0.045, 1.9, 7), k = Math.min(ay, ax * 0.55), part = e.part(), flow: Flow = { mode: 'angle', at: [F * 0.1], force: 0.8 }
  stand(e, g.x, b.y + b.h * 0.985, b.w * 1.06, Math.max(3, ay * 0.2))
  const at1 = (u: number, v: number) => at(g, F * u, v), uv = (q: number[]) => place(g, q.map((v, j) => (j % 2 ? v : v * F))), on = (p: Path[], color: RGB, q: Parameters<typeof fur>[3] = {}) => fur(e, p, color, { part, bulge: 0.7, flow, detail: 0.6, ...q })
  // the drawn body, with a haunch, a dip behind the shoulders and a flat underside
  const ideal = radii(blob(frame(0, 0, F, 1), [-1.0, 0.3, -0.95, -0.36, -0.7, -0.86, -0.34, -0.94, 0.06, -0.78, 0.44, -0.8, 0.78, -0.72, 0.98, -0.2, 1.0, 0.4, 0.86, 0.86, 0.4, 0.97, -0.3, 0.97, -0.8, 0.95, -0.97, 0.72], 4), frame(0, 0, 1, 1)); let sm = Float32Array.from(radii(B.body!, g)); for (let n = 0; n < 5; n++) { const q = sm; sm = q.map((v, j) => v * 0.5 + (q[(j + 1) % RAYS]! + q[(j + RAYS - 1) % RAYS]!) * 0.25) }
  const r = sm.map((v, j) => lerp(v, ideal[j]! * (0.5 + 0.5 * v), 0.6 * ramp(im, 0, 0.6))), torso = curve(rim(g, r, 0, 354, 1, 59), true, 2), sock = c.pattern === 'socks'
  // the far foreleg, the neck, the trunk
  const [hx, hy] = at(B.f, 0, 0.3), reach = clamp((hx - g.x) * F / ax + 0.16, 0.86, 1.16), paw = (u: number, v: number, away: boolean) => {
    const z = frame(...at1(u, v), k * 0.3 * F, k * 0.19, 0), pc = sock ? c.pale : t.base
    fur(e, [blob(z, [-0.98, 0.3, -0.84, -0.6, -0.1, -0.96, 0.7, -0.68, 1.04, 0, 0.92, 0.7, 0, 0.84, -0.88, 0.74], 4)], away ? mix(pc, t.dark, 0.5) : shade(pc, 0.03), { to: mix(pc, t.dark, away ? 0.8 : 0.55), grad: [...at(z, 0, -0.9), ...at(z, 0, 0.8)], bulge: 0.8, detail: 0.85 })
    c.pen.over(ellipse(z.x, z.y, Math.abs(z.ax) * 0.9, z.ay * 0.9, 0, 12)); if (k > 14) { c.pen.line(blob(z, [-0.98, 0.3, -0.88, 0.74, 0, 0.84, 0.92, 0.7, 1.04, 0, 0.7, -0.68], 4), w * 0.85, c.ink, false); if (k > 30) for (const u1 of [0.3, 0.62]) { const q = sweep(z, [u1, -0.1, u1 + 0.1, 0.58], 3); e.line({ pts: q, width: w * 0.55, color: c.ink, role: 'detail', object: c.i }) } }
  }
  const fore = (away: boolean) => { const x = reach + (away ? 0.12 : 0), leg = tube(e, [...at1(0.52, 0.42), ...at1(lerp(0.5, x, 0.5), 0.8), ...at1(x, 0.86)], [0.34, 0.25, 0.19].map((q) => q * k), away ? mix(t.half, t.dark, 0.55) : t.base, S, { mat: Material.object, detail: 0.65 }); c.pen.shape(leg, w * 0.8, c.ink); paw(x + 0.05, 0.85, away) }
  if (im > 0.2) fore(true)
  const neck = tube(e, [...at1(0.4, -0.05), ...at1(0.62, -0.4), hx, hy], [Math.min(ay * 0.86, B.f.ay * 1.1), Math.min(ay * 0.8, B.f.ay), B.f.ax * 0.68], t.base, S, { mat: Material.object, part, detail: 0.6, bulge: 0.7 })
  on([torso], t.light, { to: mix(t.half, t.dark, 0.6), grad: [g.x - S * ax * 0.2, g.y - ay * 0.8, g.x + S * ax * 0.2, g.y + ay * 0.95] })
  if (ay > 12) {
    if (c.pattern === 'tabby') on([-0.66, -0.46, -0.24, -0.02, 0.2, 0.4].map((u) => turnRight(ribbon(sweep(g, [F * u, -0.9, F * (u - 0.05), -0.44, F * (u + 0.03), 0.0], 4), (q) => ax * 0.034 * Math.sin(Math.PI * clamp(q * 0.75 + 0.2, 0, 1))))), c.mark, { detail: 0.75 })
    if (c.pattern === 'patch') on([blob(g, [-F * 0.7, -0.84, -F * 0.1, -0.86, F * 0.3, -0.7, F * 0.1, -0.1, -F * 0.3, 0.1, -F * 0.72, -0.2], 4)], c.mark, { to: mix(c.mark, t.deep, 0.3), grad: [g.x, g.y - ay, g.x, g.y + ay * 0.2] })
    // the folded thigh is the biggest form; the shoulder answers it
    const [tx, ty] = at1(-0.56, 0.2), thigh = blob(g, uv([-0.92, 0.3, -0.84, -0.3, -0.56, -0.52, -0.26, -0.3, -0.16, 0.3, -0.3, 0.86, -0.6, 0.95, -0.86, 0.8]).map((v, j) => (j % 2 ? (v - g.y) / ay : (v - g.x) / ax)), 5)
    on([ellipse(...at1(0.5, 0.12), ax * 0.24, ay * 0.62, F * 0.12, 20)], mix(t.light, t.base, 0.4), { to: mix(t.half, t.dark, 0.3), grad: [...at1(0.5 - S * F * 0.12, -0.35), ...at1(0.5 + S * F * 0.16, 0.7)], detail: 0.65, flow: { mode: 'angle', at: [Math.PI / 2 - F * 0.2], force: 0.7 } })
    on([thigh], mix(t.light, t.base, 0.3), { to: mix(t.half, t.dark, 0.5), grad: [tx - S * ax * 0.16, ty - ay * 0.6, tx + S * ax * 0.2, ty + ay * 0.7], detail: 0.6, flow: { mode: 'swirl', at: [tx, ty], force: 0.7 } })
    if (c.pattern === 'tabby') on([[-0.8, -0.1, -0.6, -0.22, -0.4, -0.1], [-0.82, 0.24, -0.58, 0.1, -0.32, 0.24], [-0.78, 0.56, -0.58, 0.44, -0.36, 0.56]].map((q) => turnRight(ribbon(curve(uv(q), false, 4), (z) => ay * 0.05 * Math.sin(Math.PI * clamp(z * 0.86 + 0.08, 0, 1))))), c.mark, { detail: 0.8 })
    // the line of the thigh, where it lies on the belly
    const fold = curve(uv([-0.5, -0.5, -0.24, -0.3, -0.15, 0.3, -0.3, 0.84]), false, 5); e.line({ pts: fold, press: weigh(fold, swell), width: w * 0.8, color: mix(c.ink, t.dark, 0.35), role: 'detail', object: c.i })
    if (sock) on([blob(g, uv([0.98, -0.3, 1.0, 0.3, 0.8, 0.8, 0.5, 0.7, 0.6, 0.2, 0.76, -0.2]).map((v, j) => (j % 2 ? (v - g.y) / ay : (v - g.x) / ax)), 4)], mix(c.pale, t.half, 0.25), {})
  }
  const l0 = c.pen.line(torso, w, c.ink), l1 = c.pen.line(neck, w * 0.9, c.ink); c.pen.over(torso, l0); c.pen.over(neck, l1)
  if (im > 0.2) { paw(-0.2, 0.87, false); fore(false) }
  // the tail lies along the ground
  if (B.tail || im > 0.2) {
    const p = B.tail ? [...at1(-0.9, 0.5), ...thin(B.tail, 6)] : uv(cat ? [-0.9, 0.5, -1.1, 0.84, -0.86, 1.04, -0.4, 1.06, -0.02, 0.98, 0.12, 0.84] : [-0.92, 0.4, -1.14, 0.72, -1.3, 0.92, -1.5, 0.9]), form = tube(e, p, (cat ? [0.2, 0.18, 0.16, 0.16, 0.09] : [0.2, 0.22, 0.2, 0.05]).map((v) => v * k), t.base, S, { mat: Material.object, detail: 0.65 })
    if (c.pattern === 'tabby' && k > 20) { const q = curve(p, false, 6), n = q.length / 2; fur(e, [0.42, 0.58, 0.74, 0.9].map((v) => { const j = Math.round(v * (n - 1)), a = Math.max(0, j - 1), z = Math.min(n - 1, j + 1); return turnRight(ribbon([q[a * 2]!, q[a * 2 + 1]!, q[z * 2]!, q[z * 2 + 1]!], () => k * lerp(0.155, 0.11, ramp(v, 0.7, 1)))) }), c.mark, { bulge: 0, detail: 0.8 }) }
    c.pen.shape(form, w * 0.85, c.ink)
  }
}

/** A body drawn as an upright egg: the animal sits, seen from the front. */
function upSitting(e: Easel, B: Beast, c: Coat, im: number) {
  const { t, S } = c, p = B.body!, b = box(p), U = b.w / 2, g = frame(b.x + U, b.y, U, b.h), w = clamp(U * 0.045, 2, 7), part = e.part()
  stand(e, g.x, b.y + b.h * 0.99, b.w * 1.25, Math.max(3, b.w * 0.09))
  if (B.tail || im > 0.2) { const q = B.tail ? [g.x + (B.tail[0]! > g.x ? 1 : -1) * U * 0.6, b.y + b.h * 0.86, ...B.tail] : place(g, [-S * 0.7, 0.92, -S * 1.3, 0.9, -S * 1.55, 0.66, -S * 1.35, 0.42]), k = Math.min(U * 0.2, 40), form = tube(e, q.length > 10 ? thin(q, 6) : q, [k, k, k * 0.9, k * 0.5], t.base, S, { mat: Material.object }); c.pen.shape(form, w * 0.85, c.ink) }
  const own = curve(thin(p, 26), true, 3), on = (q: Path[], color: RGB, o: Parameters<typeof fur>[3] = {}) => fur(e, q, color, { part, bulge: 0.7, detail: 0.55, flow: { mode: 'flame', at: [g.x, b.y + b.h, b.y - U], force: 0.9 }, ...o })
  on([own], t.light, { to: mix(t.half, t.dark, 0.4), grad: [b.x + (S > 0 ? 0.2 : 0.8) * b.w, b.y, b.x + (S > 0 ? 1 : 0) * b.w, b.y + b.h * 0.8] })
  c.pen.shape(own, w, c.ink)
  if (U > 14) {
    for (const s of [-S, S]) { const [x, y] = at(g, s * 0.6, 0.78); on([ellipse(x, y, U * 0.38, b.h * 0.2, 0, 20)], s === S ? t.half : t.light, { to: s === S ? t.dark : t.half, grad: [x - S * U * 0.2, y - b.h * 0.18, x + S * U * 0.3, y + b.h * 0.2] }) }
    on([blob(g, [0, 0.0, 0.42, 0.1, 0.36, 0.34, 0.12, 0.5, 0, 0.44, -0.12, 0.5, -0.36, 0.34, -0.42, 0.1], 4)], mix(c.pale, t.light, 0.3), { to: mix(c.pale, t.half, 0.5), grad: [g.x, b.y, g.x + S * U * 0.4, b.y + b.h * 0.5] })
  }
  for (const s of [S, -S]) { const leg = tube(e, place(g, [s * 0.3, 0.42, s * 0.29, 0.7, s * 0.28, 0.95]), [0.22, 0.17, 0.15].map((k) => k * U), s === S ? t.half : t.base, S, { mat: Material.object }), paw = frame(...at(g, s * 0.29, 0.965), U * 0.24, U * 0.14, 0); fur(e, [ellipse(paw.x, paw.y, paw.ax, paw.ay, 0, 16)], shade(c.pattern === 'plain' ? t.base : c.pale, s === S ? -0.06 : 0.02), { to: t.half, grad: [paw.x, paw.y - paw.ay, paw.x, paw.y + paw.ay], bulge: 0.8, detail: 0.85 }); c.pen.over(leg); c.pen.over(ellipse(paw.x, paw.y, paw.ax, paw.ay, 0, 12)); c.pen.line(piece(leg, 0.1, 0.46), w * 0.7, c.ink, false); c.pen.line(piece(leg, 0.54, 0.9), w * 0.7, c.ink, false); c.pen.line(ellipse(paw.x, paw.y, paw.ax, paw.ay, 0, 16), w * 0.7, c.ink) }
}

/** One outline for the whole animal, seen from the side: volume, a dark underside, an eye that sees. */
function silhouette(e: Easel, B: Beast, c: Coat, im: number) {
  const { t, S, kind } = c, p = B.whole!, b = box(p), own = curve(thin(p, 90), true, 2), part = e.part(), w = clamp(Math.min(b.w, b.h) * 0.02, 2.2, 7), { f } = B, R = f.ax
  stand(e, b.x + b.w / 2, b.y + b.h * 0.99, b.w * 0.95, Math.max(3, b.h * 0.06))
  const on = (q: Path[], color: RGB, o: Parameters<typeof fur>[3] = {}) => fur(e, q, color, { part, bulge: 0.6, detail: 0.6, flow: { mode: 'contour', force: 0.8 }, ...o })
  on([own], t.light, { to: mix(t.half, t.dark, 0.75), grad: [b.x + b.w * 0.5, b.y + b.h * 0.12, b.x + b.w * (0.5 + S * 0.1), b.y + b.h * 0.92] })
  const drawn = B.by.get('eye') ?? [], eye = drawn.length ? mid(drawn[0]!) : im > 0.1 ? at(f, B.F * 0.12, -0.12) : null
  if (eye) beastEye(e, { x: eye[0], y: eye[1], w: 0, h: 0, gx: 0, gy: 0, shut: 0, drawn: true }, clamp(R * 0.17, 2, 14), B.F, 0, c, kind === 'cat' ? mix(e.role('iris'), e.role('sun'), 0.5) : mix(e.role('trunk'), e.role('pollen'), 0.4), t.base)
  if (im > 0.1 && !B.by.has('nose')) { let nx = 0, ny = 0, best = -Infinity; for (let k = 0; k < p.length; k += 2) { const q = p[k]! * B.F; if (p[k + 1]! < b.y + b.h * 0.6 && q > best) { best = q; nx = p[k]!; ny = p[k + 1]! } } if (best > -Infinity) e.fill({ paths: [ellipse(nx - B.F * R * 0.1, ny, R * 0.15, R * 0.13, 0, 12)], color: mix(t.deep, e.role('pupil'), 0.5), mat: Material.object, bulge: 0.8, detail: 1 }) }
  c.pen.line(own, w, c.ink, true, 0.8)
}

/** Two drawn eyes are a pair: they come nearer to one size and one level, as far as they do not mean a wink. */
function pair(B: Beast, im: number): void {
  if (B.eyes.length !== 2 || !B.eyes[0]!.drawn || !B.eyes[1]!.drawn || !!B.eyes[0]!.shut !== !!B.eyes[1]!.shut) return
  const k = 0.7 * ramp(im, 0.15, 0.7), { f } = B, [p, q] = B.eyes as [Sight, Sight], a = into(f, p.x, p.y), b = into(f, q.x, q.y), big = Math.max(p.w, q.w), w = big > f.ax * 0.42 ? Math.min(p.w, q.w) || big : (p.w + q.w) / 2, h = big > f.ax * 0.42 ? Math.min(p.h, q.h) || big : (p.h + q.h) / 2, v = (a[1] + b[1]) / 2, m = (a[0] + b[0]) / 2, half = Math.max(0.3, (b[0] - a[0]) / 2)
  B.eyes = [p, q].map((z, n) => { const [x, y] = at(f, lerp(n ? b[0] : a[0], m * 0.8 + (n ? half : -half), k), lerp(n ? b[1] : a[1], v, k)); return { ...z, x, y, w: lerp(z.w, w, k), h: lerp(z.h, h, k) } })
}

/** Eyes drawn right under the crown or on the chin come nearer to where an animal has them. */
function settle(B: Beast, im: number): void {
  const eu = B.eyes.map((q) => into(B.f, q.x, q.y)), ve = eu.reduce((s, q) => s + q[1]!, 0) / Math.max(1, eu.length), low = B.nose ? into(B.f, B.nose[0]!, B.nose[1]!)[1]! - 0.32 : 0.25, d = (Math.min(clamp(ve, -0.44, 0.25), Math.max(ve, low)) - ve) * ramp(im, 0.3, 0.8)
  if (Math.abs(d) > 0.01) B.eyes = B.eyes.map((q, n) => { const [x, y] = at(B.f, eu[n]![0]!, eu[n]![1]! + d); return { ...q, x, y } })
}

/** The head carried to another place, with all that is on it. */
function carry(B: Beast, g: Frame): Beast {
  const f = B.f, k = Math.sqrt((g.ax * g.ay) / Math.max(1, f.ax * f.ay)), to = (x: number, y: number) => at(g, ...into(f, x, y)), all = (p: ArrayLike<number>): Path => { const q = new Float32Array(p.length); for (let j = 0; j + 1 < p.length; j += 2) { const [x, y] = to(p[j]!, p[j + 1]!); q[j] = x; q[j + 1] = y } return q }, move = (s: CleanStroke): CleanStroke => { const pts = all(s.pts); return { ...s, pts, box: box(pts) } }
  const by = new Map(B.by); if (by.has('whisker')) by.set('whisker', by.get('whisker')!.map(move))
  return { ...B, f: g, by, eyes: B.eyes.map((q) => { const [x, y] = to(q.x, q.y); return { ...q, x, y, w: q.w * k, h: q.h * k } }), nose: B.nose ? [...to(B.nose[0]!, B.nose[1]!), (B.nose[2] ?? 0) * k, (B.nose[3] ?? 0) * k] : null, lips: B.lips ? { ...B.lips, f: frame(...to(B.lips.f.x, B.lips.f.y), B.lips.f.ax * k, B.lips.f.ay * k, B.lips.f.rot) } : null, ears: B.ears.map((q) => ({ ...q, tip: to(...q.tip), shape: q.shape ? all(q.shape) : null, ink: q.ink ? move(q.ink) : null })) }
}

/** A dog's head from the side: a skull, a stop, a square muzzle that points where the dog is going. */
function dogProfile(e: Easel, B: Beast, c: Coat, im: number, low: number) {
  const { f, F } = B, { t, S } = c, R = Math.min(f.ax, f.ay), g = frame(f.x, f.y, R * F, R, f.rot * 0.5 + F * 0.04), part = e.part(), w = clamp(R * 0.055, 1.8, 6.5)
  const nose = B.nose ? into(g, B.nose[0]!, B.nose[1]!) : null, reach = clamp(nose && nose[0] > 0.5 ? nose[0] + 0.1 : 1.8, 1.55, 2.1), ny = clamp(nose && nose[0] > 0.5 ? nose[1] : 0.16, -0.02, 0.3), q = lerp(0.68, reach, 0.45)
  const skull = blob(g, [-0.94, 0.12, -0.88, -0.44, -0.46, -0.9, 0.12, -0.97, 0.5, -0.76, 0.7, -0.4, q, ny - 0.36, reach - 0.2, ny - 0.31, reach + 0.02, ny - 0.14, reach + 0.03, ny + 0.14, reach - 0.1, ny + 0.4, q, ny + 0.6, 0.52, 0.8, 0, 0.94, -0.6, 0.72], 5)
  const from: Flow = { mode: 'angle', at: [f.rot * 0.5 + Math.PI + F * 0.2], force: 0.7 }, on = (p: Path[], col: RGB, o: Parameters<typeof fur>[3] = {}) => fur(e, p, col, { part, bulge: 0.65, detail: 0.7, flow: from, ...o })
  fur(e, [skull], t.light, { to: mix(t.half, t.dark, 0.5), grad: [...at(g, 0.1, -0.8), ...at(g, S * F * 0.3, 0.9)], part, bulge: 0.65, flow: from })
  c.pen.shape(skull, w, c.ink)
  // the muzzle is paler than the skull, its side turns under
  if (R > 7) on([blob(g, [0.7, -0.24, q, ny - 0.22, reach - 0.2, ny - 0.18, reach - 0.06, ny + 0.02, reach - 0.12, ny + 0.32, q, ny + 0.52, 0.62, 0.72, 0.34, 0.5, 0.42, 0.06], 4)], c.pattern === 'plain' ? mix(t.light, c.pale, 0.35) : c.pale, { to: mix(c.pattern === 'plain' ? t.light : c.pale, t.half, 0.65), grad: [...at(g, q, ny - 0.2), ...at(g, q - 0.1, ny + 0.6)] })
  if (c.pattern === 'patch' && R > 9) on([blob(g, [0.0, -0.76, 0.42, -0.62, 0.58, -0.28, 0.36, 0.02, 0.06, 0.0, -0.12, -0.36], 4)], c.mark)
  else if (R > 12) on([blob(g, [-0.1, 0.16, 0.3, 0.12, 0.42, 0.5, 0.2, 0.78, -0.2, 0.72], 4)], mix(t.half, t.dark, 0.2), { to: t.half, grad: [...at(g, 0.1, 0.8), ...at(g, 0.1, 0.1)] })
  const dark = mix(t.deep, e.role('pupil'), 0.5), up = B.lips ? clamp(B.lips.smile, -0.4, 0.5) : 0.2, mouth = sweep(g, [reach - 0.04, ny + 0.16, reach - 0.2, ny + 0.27, q, ny + 0.36, 0.74, ny + 0.4, 0.58, ny + 0.42 - up * 0.5], 5)
  if (R > 8) e.line({ pts: mouth, press: weigh(mouth, (k) => 1 - 0.5 * k), width: w * 0.95, color: dark, role: 'detail', object: c.i })
  const nb = frame(...at(g, reach - 0.06, ny - 0.13), R * 0.2 * F, R * 0.17, 0)
  e.fill({ paths: [blob(nb, [-0.9, -0.6, 0, -1, 0.9, -0.5, 0.95, 0.3, 0.3, 0.9, -0.6, 0.5], 3)], color: mix(dark, t.half, 0.12), color2: dark, grad: [...at(nb, 0, -0.8), ...at(nb, 0, 0.5)], mat: Material.object, bulge: 1, detail: 1 })
  if (R > 20) e.fill({ paths: [ellipse(...at(nb, 0.1, -0.5), R * 0.06, R * 0.03, 0, 10)], color: mix(dark, e.role('eyeWhite'), 0.55), mat: Material.object, detail: 1 })
  const own = B.eyes.find((q) => q.drawn), seat = own ? into(g, own.x, own.y) : null, [ex, ey] = at(g, seat ? clamp(seat[0], 0.2, 0.56) : 0.4, seat ? clamp(seat[1], -0.44, -0.12) : -0.27)
  beastEye(e, { ...(own ?? B.eyes[0]!), x: ex, y: ey, gx: F * 0.15, shut: own?.shut ?? 0 }, clamp(own?.w ? own.w : R * 0.15, R * 0.14, R * 0.24), F, 0, c, crayon(e, B.by.get('eye')) ?? mix(e.role('trunk'), e.role('pollen'), 0.4), t.base)
  if (R > 14 && im > 0.3) on([ellipse(...at(g, 0.4, -0.58), R * 0.12, R * 0.06, F * 0.5, 12)], mix(t.light, c.pale, 0.55), { detail: 0.9 })
  // ears drawn standing up are pricked, a little apart, no taller than a head
  const high = B.ears.map((z) => into(g, ...z.tip)).filter(([u, v]) => v < -1.15 && Math.abs(u) < 1.6).sort((p, z) => z[0] - p[0]).slice(0, 2)
  if (high.length) {
    const tip = clamp(high.reduce((s, z) => s + z[1], 0) / high.length, -1.85, -1.45), lean = clamp(high[high.length - 1]![0], -0.7, 0.1)
    for (const away of [true, false]) {
      const m = away ? 0.06 : -0.42, u = (away ? 0.26 : -0.32) + lean * 0.35, v = away ? tip * 0.96 : tip, ear = blob(g, [m - 0.42, -0.44, lerp(m - 0.5, u, 0.42), lerp(-0.55, v, 0.5), u - 0.04, v, u + 0.05, v + 0.02, lerp(m + 0.5, u, 0.38), lerp(-0.8, v, 0.45), m + 0.38, -0.66, m, -0.4], 4), col = away ? mix(t.half, t.dark, 0.6) : mix(t.half, c.mark, c.own ? 0.2 : 0.45)
      fur(e, [ear], shade(col, 0.05), { to: shade(col, -0.1), grad: [...at(g, u - 0.2, v), ...at(g, m + 0.2, -0.5)], bulge: 0.6, flow: { mode: 'angle', at: [Math.atan2(v + 0.6, (u - m) * F)], force: 0.85 } })
      if (!away && R > 14) fur(e, [blob(g, [m - 0.1, -0.66, lerp(m - 0.16, u, 0.5), lerp(-0.6, v, 0.46), lerp(m, u, 0.86), lerp(-0.6, v, 0.84), lerp(m + 0.24, u, 0.45), lerp(-0.7, v, 0.42), m + 0.18, -0.72], 4)], mix(mix(e.role('cheek'), t.half, 0.5), t.dark, 0.35), { bulge: 0, detail: 0.85 })
      c.pen.over(ear); c.pen.line(piece(ear, 0.02, 0.8), w * 0.9, c.ink, false)
    }
    return
  }
  if (!B.ears.length && im <= 0.15) return
  // else the near ear folds at the crown and hangs beside the cheek: longer on a hound
  const drop = B.ears.length ? Math.max(...B.ears.map((z) => into(g, ...z.tip)[1])) : 0, l = clamp(Math.max(drop, lerp(0.62, 1.05, low)), 0.55, 1.35), col = mix(t.half, c.mark, c.own ? 0.25 : 0.55), ear = blob(g, [-0.62, -0.66, -0.24, -0.86, 0.06, -0.6, 0.1, -0.1, 0.0, l * 0.62, -0.26, l, -0.56, l * 0.78, -0.74, l * 0.1], 5), z = box(ear)
  fur(e, [ear], shade(col, 0.06), { to: shade(col, -0.11), grad: [z.x + (S > 0 ? 0 : z.w), z.y, z.x + (S > 0 ? z.w : 0), z.y + z.h], bulge: 0.7, flow: { mode: 'angle', at: [Math.PI / 2 + F * 0.15], force: 0.85 } })
  c.pen.shape(ear, w, c.ink)
}

/** Was this drawn from the side? A body, one outline round everything, or legs under what was taken for a head. */
function sideways(o: SceneObject, B: Beast, strokes: CleanStroke[]): boolean {
  if (B.body || B.whole) return true
  if (B.eyes.some((q) => q.drawn) || B.nose || B.lips) { // a head, but far more below it than hangs from a head
    return o.box.h > B.f.ay * 5 && strokes.some((s) => s.role === 'body' || s.role === 'leg') }
  return strokes.some((s) => s.role === 'leg' || s.role === 'body')
}

/** A number of its own for every animal, the same while the drawing grows: taken from where the pen first came down. */
const seed = (p: ArrayLike<number>) => { const h = Math.imul((Math.round(p[0]! / 11) * 73856093) ^ (Math.round(p[1]! / 11) * 19349663), 0x5bd1e995); return ((h ^ (h >>> 15)) >>> 0) / 4294967296 }

function beast(e: Easel, o: SceneObject, i: number, kind: 'cat' | 'dog') {
  const im = e.scene.imagination, strokes = strokesOf(e, o), B0 = readBeast(e, o, kind), cat = kind === 'cat', c = coatOf(e, B0, kind, i, seed(strokes[0]?.pts ?? [o.box.x, o.box.y]))
  pair(B0, im); settle(B0, im)
  // beside one closed outline of everything, whatever does not touch it is no part of the animal
  const all = B0.whole && strokes.find((s) => s.closed && s.box.w > o.box.w * 0.9 && s.box.h > o.box.h * 0.4), beside = (s: CleanStroke) => !!all && s !== all && !(s.box.x < all.box.x + all.box.w && s.box.x + s.box.w > all.box.x && s.box.y < all.box.y + all.box.h && s.box.y + s.box.h > all.box.y)
  const z = sideways(o, B0, strokes) ? stanceOf(all ? all.box : o.box, B0, cat, strokes.filter((s) => !beside(s))) : null
  let B = B0, made = false
  if (B0.whole && im < 0.2) silhouette(e, B, c, im)
  else if (z) {
    const { f } = B0, eyes = B0.eyes.filter((q) => q.drawn).length, read = z.own && !(f.ax * 2 > o.box.w * 0.7 && !B0.body), rimNose = B0.nose ? into(f, B0.nose[0]!, B0.nose[1]!)[0] * B0.F > 0.5 : false, facing = cat || (read && !(rimNose || (eyes < 2 && (!B0.nose || f.ax > f.ay * 1.3))))
    made = true
    if (B0.body && z.pose === 'lies') lying(e, B, c, im)
    else if (B0.body && box(B0.body).h > box(B0.body).w * 1.15) upSitting(e, B, c, im)
    else if (z.pose === 'sits') {
      if (!read) { const U = o.box.h / 5.7; B = blank(e, B0, frame(o.box.x + o.box.w / 2, o.box.y + U * 1.35, U, U * 0.95), cat) }
      sitting(e, B, c, im)
    } else {
      const k = read ? clamp(Math.sqrt(f.ax / f.ay), 0.92, 1.1) : 1, g = facing ? frame(z.hx, z.hy, z.R * k, z.R / k, read ? f.rot : 0) : frame(z.hx, z.hy, z.R, z.R, 0)
      B = read ? carry(B0, g) : blank(e, B0, g, cat); B.F = z.F
      standing(e, c, z, im, facing)
    }
    if (cat) catHead(e, B, c, im); else if (facing || z.pose === 'sits') dogHead(e, B, c, im); else dogProfile(e, B, c, im, z.low)
  } else {
    const { f } = B, foot = f.y + f.ay
    if (im > 0.45 && f.ax > 16 && foot < 770 && clear(e, o, f.x - f.ax, foot + f.ay * 0.1, f.x + f.ax, foot + f.ay)) sitting(e, B, c, im)
    if (cat) catHead(e, B, c, im); else dogHead(e, B, c, im)
  }
  c.pen.draw(e, i)
  const known = new Set(B0.whole && !made ? ['outline', 'body', 'eye', 'pupil'] : ['outline', 'head', 'body', 'ear', 'eye', 'pupil', 'nose', 'mouth', 'whisker', 'tail', 'leg', 'tongue'])
  // what was drawn of the animal itself has become the animal; what lies apart from it still shows
  const b = o.box, part = (s: CleanStroke) => made && !beside(s) && s.box.w + s.box.h > (b.w + b.h) * 0.045 && !(s.closed && s.box.w < b.w * 0.2 && s.box.h < b.h * 0.2)
  e.trace(o, i, c.t.base, (s) => { if (part(s)) return false; for (const [k, v] of B0.by) if (v.includes(s)) return !known.has(k); return true })
}
/** A head nobody drew, where the animal carries it. */
function blank(e: Easel, B: Beast, g: Frame, cat: boolean): Beast {
  const eyes: Sight[] = [-1, 1].map((s) => { const [x, y] = at(g, s * (cat ? 0.42 : 0.36), cat ? -0.06 : -0.14); return { x, y, w: 0, h: 0, gx: 0, gy: 0, shut: 0, drawn: false } })
  return { ...B, f: g, ...soundHead(ellipse(g.x, g.y, g.ax, g.ay, g.rot, 40), g, e.scene.imagination, cat ? CAT : DOG), eyes, nose: null, lips: null, ears: [], by: new Map([...B.by].filter(([k]) => k !== 'whisker')) }
}
/** A head with pointed ears becomes a cat that sits and looks back; a cat drawn from the side walks. */
export const cat = (e: Easel, o: SceneObject, i: number) => beast(e, o, i, 'cat')
/** The same for a dog: soft ears, a muzzle that stands forward, a collar. */
export const dog = (e: Easel, o: SceneObject, i: number) => beast(e, o, i, 'dog')

/* ------------------------------------------------------------------ fish */

/** Widths of everything drawn, measured across a tilted axis in even steps. */
export function slices(paths: Path[], cx: number, cy: number, rot: number, n: number) {
  const c = Math.cos(rot), s = Math.sin(rot), pts = paths.map((p) => { const q: number[] = []; for (let i = 0; i < p.length; i += 2) { const x = p[i]! - cx, y = p[i + 1]! - cy; q.push(x * c + y * s, y * c - x * s) } return q })
  let a = Infinity, b = -Infinity
  for (const q of pts) for (let i = 0; i < q.length; i += 2) { a = Math.min(a, q[i]!); b = Math.max(b, q[i]!) }
  const lo = new Array<number>(n).fill(Infinity), hi = new Array<number>(n).fill(-Infinity), k = n / (b - a || 1)
  for (const q of pts) for (let i = 0; i + 3 < q.length; i += 2) {
    const x0 = q[i]!, y0 = q[i + 1]!, x1 = q[i + 2]!, y1 = q[i + 3]!, j0 = clamp(Math.floor((x0 - a) * k), 0, n - 1), j1 = clamp(Math.floor((x1 - a) * k), 0, n - 1)
    for (let j = Math.min(j0, j1); j <= Math.max(j0, j1); j++) { lo[j] = Math.min(lo[j]!, y0, y1); hi[j] = Math.max(hi[j]!, y0, y1) }
  }
  return { a, b, lo, hi, w: lo.map((v, i) => Math.max(0, hi[i]! - v)) }
}

interface Swimmer { g: Frame; up: number[]; dn: number[]; tail: { up: [number, number]; dn: [number, number]; drawn: boolean }; eye: [number, number, number] | null }

/** Body, tail and direction of a fish, however it was drawn: one crossing line, a ring and a triangle, or a single outline. */
function readFish(o: SceneObject, strokes: CleanStroke[]): Swimmer {
  const P = o.parts, size = Math.hypot(o.box.w, o.box.h), big = strokes.filter((s) => Math.hypot(s.box.w, s.box.h) > size * 0.27 && s.role !== 'fin' && s.role !== 'scale'), paths = (big.length ? big : strokes).map((s) => s.pts)
  // the eye: a small mark high up near one end
  const likely = (s: CleanStroke) => { const [x, y] = mid(s), z = Math.max(s.box.w, s.box.h) / size; return Math.abs(x - o.box.x - o.box.w / 2) / o.box.w * 1.7 + (y < o.box.y + o.box.h * 0.52 ? 1 : 0) - z * 5 + (s.closed || z < 0.05 ? 0.35 : 0) - (s.box.w > s.box.h * 2.2 ? 0.5 : 0) }
  const eyeS = strokes.filter((s) => s.role === 'eye')[0] ?? strokes.filter((s) => !big.includes(s) && (s.role === '' || s.role === 'outline') && Math.max(s.box.w, s.box.h) < size * 0.16).sort((p, q) => likely(q) - likely(p))[0]
  const eye: [number, number, number] | null = P.eye ? [P.eye[0]!, P.eye[1]!, P.eye[2] ?? 0] : eyeS ? [...mid(eyeS), Math.max(eyeS.box.w, eyeS.box.h) / 2] as [number, number, number] : null
  const N = 28, UP: number[] = [], DN: number[] = []
  let cx = o.box.x + o.box.w / 2, cy = o.box.y + o.box.h / 2, rot = 0, n = 0, sx = 0, sy = 0, xx = 0, yy = 0, xy = 0
  for (const p of paths) for (let i = 0; i < p.length; i += 2) { sx += p[i]!; sy += p[i + 1]!; n++ }
  sx /= n; sy /= n
  for (const p of paths) for (let i = 0; i < p.length; i += 2) { const x = p[i]! - sx, y = p[i + 1]! - sy; xx += x * x; yy += y * y; xy += x * y }
  const spread = Math.hypot(xx - yy, 2 * xy) / (xx + yy || 1)
  if (spread > 0.12) rot = 0.5 * Math.atan2(2 * xy, xx - yy) * ramp(spread, 0.12, 0.4)
  if (P.body && P.body.length > 4) rot = P.body[4]!
  const q = slices(paths, cx, cy, rot, N), W = q.w
  // the waist: narrower than what lies on both sides of it
  let waist = -1, best = 0.74
  for (let i = 3; i < N - 3; i++) { const l = Math.max(...W.slice(0, i)), r = Math.max(...W.slice(i + 1)), v = W[i]! / Math.min(l, r); if (v < best) { best = v; waist = i } }
  const c = Math.cos(rot), s = Math.sin(rot), t = (x: number, y: number) => (x - cx) * c + (y - cy) * s, at0 = (i: number) => q.a + ((i + 0.5) / N) * (q.b - q.a)
  let F: number
  if (waist >= 0) { const l = W.slice(0, waist).reduce((a, b) => a + b, 0), r = W.slice(waist + 1).reduce((a, b) => a + b, 0); F = eye ? (t(eye[0], eye[1]) > at0(waist) ? 1 : -1) : r > l * 1.05 ? 1 : l > r * 1.05 ? -1 : 1 } else F = eye ? (t(eye[0], eye[1]) > (q.a + q.b) / 2 ? 1 : -1) : 1
  const i0 = waist < 0 ? 0 : F > 0 ? waist : 0, i1 = waist < 0 ? N - 1 : F > 0 ? N - 1 : waist, a = waist < 0 ? q.a : F > 0 ? at0(waist) : q.a, b = waist < 0 ? q.b : F > 0 ? q.b : at0(waist)
  let top = Infinity, low = -Infinity, wide = i0
  for (let i = i0; i <= i1; i++) if (W[i]! > W[wide]!) wide = i
  top = q.lo[wide]!; low = q.hi[wide]!
  const half = Math.max(5, (b - a) / 2), tall = clamp((low - top) / 2, half * 0.16, half * 1.3), mu = (a + b) / 2, mv = (top + low) / 2, g = frame(cx + mu * c - mv * s, cy + mu * s + mv * c, half * F, tall, rot)
  // the back and the belly as drawn, snout first
  for (let k = 0; k <= 12; k++) { const u = 1 - k / 6, x = mu + u * half * F, j = clamp(Math.floor(((x - q.a) / (q.b - q.a)) * N), 0, N - 1), ok = Number.isFinite(q.lo[j]!); UP.push(ok ? (q.lo[j]! - mv) / tall : 0); DN.push(ok ? (q.hi[j]! - mv) / tall : 0) }
  const tail = { up: [-1.62, -0.86] as [number, number], dn: [-1.6, 0.84] as [number, number], drawn: waist >= 0 }
  if (tail.drawn) {
    let u0 = 9, v0 = 9, u1 = 9, v1 = -9
    for (const p of paths) for (let i = 0; i < p.length; i += 2) { const [u, v] = into(g, p[i]!, p[i + 1]!); if (u > -1.02) continue; if (v < v0) { v0 = v; u0 = u } if (v > v1) { v1 = v; u1 = u } }
    if (v0 < 8 && v1 > -8 && v1 - v0 > 0.25) { tail.up = [u0, v0]; tail.dn = [u1, v1] }
    // both tips on one side of the root, or on top of each other: a tail seen edge on, opened a little
    const r = Math.min(u0, u1, -1.3), open = (Math.atan2(v1, -u1 - 0.86) - Math.atan2(v0, -u0 - 0.86))
    if (!(open > 0.7)) { const m = clamp((v0 + v1) / 2, -0.6, 0.6); tail.up = [r, m - 0.62]; tail.dn = [r, m + 0.62] }
  }
  return { g, up: UP, dn: DN, tail, eye }
}

/** Water round a fish that has the picture to itself. */
function underwater(e: Easel, o: SceneObject) {
  const deep = e.role('waterDeep'), light = mix(e.role('waterLight'), e.role('water'), 0.35), S = shadeSide(e), kx = -S
  e.fill({ paths: [], color: light, color2: mix(deep, e.role('water'), 0.25), grad: [500 + kx * 200, -60, 500 - kx * 120, 800], mat: Material.water, detail: 0.25 })
  const shafts = [0.16, 0.34, 0.6, 0.82].map((k, n) => { const x = 500 + kx * 330 + (k - 0.5) * 700, w = 26 + 22 * ((n * 7) % 3); return path([x - w, -10, x + w, -10, x + w * 2.8 - kx * 230, 760, x - w * 1.9 - kx * 230, 760]) })
  e.fill({ paths: shafts, color: mix(light, e.role('eyeWhite'), 0.22), color2: mix(light, mix(deep, e.role('water'), 0.25), 0.86), grad: [0, 0, 0, 640], mat: Material.water, detail: 0.3, flow: { mode: 'angle', at: [Math.PI / 2 + kx * 0.28], force: 0.8 } })
  const sand = mix(e.role('sand'), deep, 0.42), bed = curve([-20, 742, 160, 716, 360, 738, 560, 722, 780, 744, 1020, 712], false, 5)
  e.fill({ paths: [path([...bed, 1020, 820, -20, 820])], color: shade(sand, 0.03), color2: shade(sand, -0.1), grad: [0, 715, 0, 800], mat: Material.ground, detail: 0.35, flow: { mode: 'angle', at: [0.04] } })
  const weed: Path[] = []
  for (const [x, h, l] of [[70, 250, 1], [112, 180, -1], [150, 120, 1], [880, 210, -1], [926, 290, 1], [962, 170, -1]] as const) { const y0 = 752; if (o.box.x < x + 40 && o.box.x + o.box.w > x - 40 && o.box.y + o.box.h > y0 - h) continue; weed.push(turnRight(ribbon(curve([x, y0, x + l * 14, y0 - h * 0.3, x - l * 12, y0 - h * 0.62, x + l * 16, y0 - h], false, 6), (k) => 9 * (1 - k) ** 0.7 + 1))) }
  if (weed.length) e.fill({ paths: weed, color: mix(e.role('foliageDark'), deep, 0.35), color2: mix(e.role('foliage'), deep, 0.25), grad: [0, 760, 0, 500], mat: Material.foliage, detail: 0.7, bulge: 0.4, flow: { mode: 'angle', at: [-Math.PI / 2] } })
}

/** An oval with a tail becomes a fish with weight: dark back, pale belly, gills, rayed fins, an eye that shines. */
export function fish(e: Easel, o: SceneObject, i: number) {
  const im = e.scene.imagination, S = shadeSide(e), strokes = strokesOf(e, o), Q = readFish(o, strokes), { g } = Q, R = Math.min(Math.abs(g.ax), g.ay), L = Math.abs(g.ax), pen = new Ink()
  if (im > 0.55 && e.scene.objects.every((q) => q.kind === 'fish') && e.scene.objects.indexOf(o) === 0 && e.scene.mood !== 'seascape' && e.scene.mood !== 'landscape' && e.scene.mood !== 'still') underwater(e, o)
  const main = strokes.filter((s) => !s.neutral).sort((p, q) => q.box.w * q.box.h - p.box.w * p.box.h)[0], own = main ? e.look.tint(main.color) : null, shoal = whim([o.box.x, o.box.y, o.box.x + o.box.w, o.box.y + o.box.h]), c = own ?? (shoal < 0.45 ? e.role('fish') : shoal < 0.75 ? mix(e.role('fish'), e.role('petal'), 0.55) : mix(e.role('fish'), e.role('eyeWhite'), 0.5)), ink = e.look.contour(c, e.scene.night), w = clamp(R * 0.05, 2, 7)
  const back = shade(mix(c, ink, 0.2), -0.05), belly = mix(c, e.role('eyeWhite'), own ? 0.45 : 0.6), fin = mix(c, belly, 0.25), dark = mix(shade(c, -0.17), ink, 0.25), bone = 0.6 * ramp(im, 0, 0.6)
  const paint = (paths: Path[], color: RGB, q: Parameters<typeof fur>[3] = {}) => fur(e, paths, color, { bulge: 0.35, detail: 0.7, ...q })
  // an ideal fish pulls gently at the drawn one: blunt head, deepest a third of the way back, narrow root of the tail
  const ideal = [0.0, 0.5, 0.76, 0.92, 0.99, 1.0, 0.96, 0.87, 0.75, 0.6, 0.45, 0.31, 0.22], line: number[] = [], under: number[] = []
  for (let k = 0; k <= 12; k++) { const u = 1 - k / 6, avg = (z: number[]) => (z[Math.max(0, k - 1)]! + z[k]! * 2 + z[Math.min(12, k + 1)]!) / 4, up = Math.min(-0.03, avg(Q.up)), dn = Math.max(0.03, avg(Q.dn)); line.push(u, lerp(k ? up : up * 0.3, -ideal[k]!, bone)); under.unshift(u, lerp(k ? dn : dn * 0.3, ideal[k]! * 0.96, bone)) }
  const body = curve(place(g, [...line, ...under]), true, 3), edge = (u: number, side: number) => { const k = clamp((1 - u) * 6, 0, 12), j = Math.min(11, Math.floor(k)), z = side < 0 ? line : under; return side < 0 ? lerp(z[j * 2 + 1]!, z[j * 2 + 3]!, k - j) : lerp(z[(12 - j) * 2 + 1]!, z[(11 - j) * 2 + 1]!, k - j) }
  // a fin: rays spread from its base, the edge between them slightly cut in
  const finned = (base: number[], tips: number[], rays: number) => {
    const p = curve(place(g, [...base.slice(0, 2), ...tips, ...base.slice(-2)]), true, 3), b = place(g, base), mx = (b[0]! + b[b.length - 2]!) / 2, my = (b[1]! + b[b.length - 1]!) / 2, m = place(g, tips), h = (m.length >> 2) * 2, ang = Math.atan2(m[h + 1]! - my, m[h]! - mx)
    paint([p], fin, { to: mix(fin, dark, 0.6), grad: [m[h]!, m[h + 1]!, mx, my], bulge: 0.15, flow: { mode: 'rays', at: [mx - Math.cos(ang) * L * 0.2, my - Math.sin(ang) * L * 0.2], force: 0.95 } })
    pen.shape(p, w * 0.8, ink)
    if (R > 20) { const lines: Path[] = []; for (let k = 1; k <= rays; k++) { const t = k / (rays + 1), j = t * (tips.length / 2 - 1), a = Math.floor(j), u = lerp(tips[a * 2]!, tips[Math.min(a + 1, tips.length / 2 - 1) * 2]!, j - a), v = lerp(tips[a * 2 + 1]!, tips[Math.min(a + 1, tips.length / 2 - 1) * 2 + 1]!, j - a), u0 = lerp(base[0]!, base[base.length - 2]!, t), v0 = lerp(base[1]!, base[base.length - 1]!, t); lines.push(ribbon(place(g, [u0, v0, lerp(u0, u, 0.5), lerp(v0, v, 0.5), lerp(u0, u, 0.93), lerp(v0, v, 0.93)]), (q) => R * 0.014 * (1.3 - q))) } paint(lines.map(turnRight), dark, { bulge: 0, detail: 0.95 }) }
  }
  if (Q.tail.drawn || im > 0.12) { const [a, b] = [Q.tail.up, Q.tail.dn], notch = lerp(Math.max(a[0], b[0]), -1.02, 0.35); finned([-0.86, -0.17, -0.86, 0.17], [lerp(-0.86, a[0], 0.55), lerp(-0.17, a[1], 0.5), ...a, lerp(a[0], notch, 0.6) - 0.03, lerp(a[1], (a[1] + b[1]) / 2, 0.5), notch, (a[1] + b[1]) / 2, lerp(b[0], notch, 0.6) - 0.03, lerp(b[1], (a[1] + b[1]) / 2, 0.5), ...b, lerp(-0.86, b[0], 0.55), lerp(0.17, b[1], 0.5)], 8) }
  if (im > 0.3) {
    finned([0.42, edge(0.42, -1) * 0.92, -0.5, edge(-0.5, -1) * 0.8], [0.26, edge(0.3, -1) - 0.4, 0.0, edge(0, -1) - 0.46, -0.3, edge(-0.3, -1) - 0.34, -0.66, edge(-0.6, -1) - 0.3], 7)
    finned([0.12, edge(0.12, 1) * 0.92, -0.12, edge(-0.12, 1) * 0.92], [0.02, edge(0, 1) + 0.24, -0.2, edge(-0.2, 1) + 0.4, -0.26, edge(-0.26, 1) + 0.12], 3)
    finned([-0.4, edge(-0.4, 1) * 0.86, -0.72, edge(-0.72, 1) * 0.8], [-0.54, edge(-0.5, 1) + 0.24, -0.76, edge(-0.7, 1) + 0.34, -0.82, edge(-0.8, 1) + 0.12], 3)
  }
  const part = e.part(), [x0, y0] = at(g, 0.1, -0.86), [x1, y1] = at(g, 0, 0.9), flow: Flow = { mode: 'contour', force: 0.8 }, on = (p: Path[], color: RGB, q: Parameters<typeof fur>[3] = {}) => fur(e, p, color, { part, bulge: 0.75, flow, detail: 0.65, ...q })
  on([body], back, { to: belly, grad: [x0, y0, x1, y1] })
  pen.shape(body, w, ink)
  if (R > 12) {
    // light slides along the flank; the root of the tail turns away
    on([blob(g, [0.74, -0.3, 0.3, -0.52, -0.2, -0.46, -0.66, -0.2, -0.2, -0.2, 0.34, -0.2], 5)], mix(shade(c, 0.07), belly, 0.25), { to: c, grad: [...at(g, 0.2, -0.5), ...at(g, 0.1, -0.1)] })
    if (R > 26 && im > 0.2) {
      const step = clamp(L * 0.115, 9, 60) / L, scales: Path[] = []
      for (let k = 0, u = 0.3; u > -0.72; u -= step * 0.92, k++) for (let v = -0.66 + (k % 2) * 0.13; v < 0.5; v += 0.26) { if (v < edge(u, -1) * 0.8 || v > edge(u, 1) * 0.72) continue; scales.push(turnRight(ribbon(place(g, [u - step * 0.1, v - 0.13, u - step * 0.52, v - 0.075, u - step * 0.62, v, u - step * 0.52, v + 0.075, u - step * 0.1, v + 0.13]), (q) => R * 0.018 * Math.sin(Math.PI * clamp(q * 0.9 + 0.05, 0, 1))))) }
      if (scales.length) on(scales, mix(c, dark, 0.5), { to: mix(belly, dark, 0.3), grad: [x0, y0, x1, y1], detail: 0.95 })
    }
    // the head: a harder, darker plane that ends at the gill, always behind the eye
    const gu = clamp((Q.eye ? into(g, Q.eye[0], Q.eye[1])[0] : 0.68) - 0.3, -0.1, 0.4), hu = (k: number) => lerp(gu, 0.97, k)
    on([blob(g, [0.97, 0.02, hu(0.78), edge(hu(0.78), -1) * 0.94, hu(0.2), edge(hu(0.2), -1) * 0.95, gu + 0.02, -0.3, gu - 0.05, 0.06, gu + 0.04, 0.46, hu(0.3), edge(hu(0.3), 1) * 0.9, hu(0.78), edge(hu(0.78), 1) * 0.92], 4)], mix(back, c, 0.45), { to: mix(belly, c, 0.3), grad: [x0, y0, x1, y1], detail: 0.75 })
    on([ribbon(sweep(g, [gu + 0.08, -0.56, gu - 0.02, -0.2, gu - 0.04, 0.14, gu + 0.07, 0.52], 5), (k) => R * 0.05 * Math.sin(Math.PI * clamp(k * 0.9 + 0.05, 0, 1)))], dark, { detail: 0.9 })
    if (im > 0.3) finned([gu - 0.14, 0.1, gu - 0.16, 0.32], [gu - 0.33, 0.12, gu - 0.58, 0.3, gu - 0.56, 0.5, gu - 0.3, 0.44], 3)
  }
  const [ex, ey] = Q.eye ? Q.eye : at(g, 0.68, -0.26), er = clamp(Q.eye?.[2] ?? 0, R * 0.12, R * 0.26)
  if (Q.eye || im > 0.05) {
    if (er > 3) { e.fill({ paths: [ellipse(ex, ey, er * 1.24, er * 1.2, 0, 18)], color: dark, mat: Material.object, detail: 1 }); e.fill({ paths: [ellipse(ex, ey, er, er * 0.96, 0, 18)], color: mix(e.role('eyeWhite'), e.role('sun'), 0.3), color2: mix(e.role('sun'), dark, 0.45), grad: [ex, ey - er, ex, ey + er], mat: Material.object, bulge: 0.8, detail: 1 }) }
    e.fill({ paths: [ellipse(ex + g.ax / L * er * 0.1, ey, Math.max(1.8, er * 0.56), Math.max(1.8, er * 0.6), 0, 14)], color: e.role('pupil'), mat: Material.object, detail: 1 })
    if (er > 6) e.fill({ paths: [ellipse(ex - S * er * 0.24, ey - er * 0.28, er * 0.18, er * 0.15, 0, 8)], color: e.role('eyeWhite'), mat: Material.object, detail: 1 })
  }
  const near = strokes.filter((s) => Math.max(s.box.w, s.box.h) < L * 0.7 && into(g, ...mid(s))[0] > 0.62 && into(g, ...mid(s))[1] > -0.05 && !(Q.eye && Math.hypot(mid(s)[0] - ex, mid(s)[1] - ey) < 3)), lip = strokes.find((s) => s.role === 'mouth') ?? near[0]
  if (lip || im > 0.1) { const p = lip ? curve(thin(lip.pts, 6), false, 3) : sweep(g, [0.985, 0.1, 0.9, 0.17, 0.76, 0.2], 4); e.line({ pts: p, press: weigh(p, (k) => 1 - 0.5 * k), width: w * 1.1, color: mix(dark, ink, 0.5), role: 'detail', object: i }) }
  pen.draw(e, i)
  // stripes, scales, bubbles: whatever else they drew
  const size = Math.hypot(o.box.w, o.box.h)
  e.trace(o, i, c, (s) => s !== lip && Math.hypot(s.box.w, s.box.h) <= size * 0.27 && !(Q.eye && Math.hypot(mid(s)[0] - ex, mid(s)[1] - ey) < er * 1.5), clamp(R * 0.05, 3, 6))
}

/* ------------------------------------------------------------------ butterfly */

/** Loops either side of a line become wings with a dark margin, light spots and veins, on a furry body. */
export function butterfly(e: Easel, o: SceneObject, i: number) {
  const im = e.scene.imagination, S = shadeSide(e), strokes = strokesOf(e, o), P = o.parts, b = o.box, pen = new Ink(), size = Math.max(b.w, b.h)
  /* the body: a narrow loop or a line near the middle; the feelers: thin strokes above it */
  const slim = (s: CleanStroke) => { const p = s.pts, n = p.length; let far = 0, q = 0; for (let k = 0; k < n; k += 2) { const d = Math.hypot(p[k]! - p[0]!, p[k + 1]! - p[1]!); if (d > far) { far = d; q = k } } let wide = 0; for (let k = 0; k < n; k += 2) wide = Math.max(wide, Math.abs((p[k]! - p[0]!) * (p[q + 1]! - p[1]!) - (p[k + 1]! - p[1]!) * (p[q]! - p[0]!)) / (far || 1)); return { far, thin: wide / (far || 1), a: [p[0]!, p[1]!], b: [p[q]!, p[q + 1]!] } }
  const role = (r: string) => strokes.filter((s) => s.role === r), cxy = [b.x + b.w / 2, b.y + b.h / 2] as const
  let bodyS = role('body')[0] ?? strokes.filter((s) => s.role === '' || s.role === 'outline').filter((s) => { const q = slim(s), [x] = mid(s); return q.far > Math.min(size * 0.2, b.h * 0.3) && q.thin < 0.46 && s.box.h > s.box.w * 0.8 && s.box.w < b.w * 0.42 && s.box.y < cxy[1] + b.h * 0.1 && s.box.y + s.box.h > cxy[1] && Math.abs(x - cxy[0]) < b.w * 0.17 }).sort((p, q) => Math.abs(mid(p)[0] - cxy[0]) / b.w + slim(p).thin - Math.abs(mid(q)[0] - cxy[0]) / b.w - slim(q).thin)[0]
  let axis = P.body && P.body.length > 3 ? [...P.body] : null
  if (!axis && bodyS) { const q = slim(bodyS), t = bodyS.box; axis = q.a[1]! < q.b[1]! ? [...q.a, ...q.b] : [...q.b, ...q.a]; if (bodyS.closed) { const [mx, my] = mid(bodyS), dx = (axis[2]! - axis[0]!) / 2, dy = (axis[3]! - axis[1]!) / 2; axis = [mx - dx, my - dy, mx + dx, my + dy]; void t } }
  if (!axis) axis = [cxy[0], b.y + b.h * 0.24, cxy[0], b.y + b.h * 0.86]
  // a head drawn as a small loop above the body belongs on it: the body reaches up to it
  { const [x0, y0, x1, y1] = axis as [number, number, number, number], l = Math.hypot(x1 - x0, y1 - y0) || 1, near = strokes.find((s) => { if (s === bodyS || !(s.role === 'head' || (s.role === '' && s.closed)) || Math.max(s.box.w, s.box.h) > l * 0.5) return false; const [x, y] = mid(s), t = ((x - x0) * (x1 - x0) + (y - y0) * (y1 - y0)) / (l * l), d = Math.abs((x - x0) * (y1 - y0) - (y - y0) * (x1 - x0)) / l; return t < 0.02 && t > -0.85 && d < l * 0.18 }); if (near) { axis = [mid(near)[0], mid(near)[1] + near.box.h * 0.35, x1, y1] } }
  const hl = Math.max(6, Math.hypot(axis[2]! - axis[0]!, axis[3]! - axis[1]!) / 2), rot = Math.atan2(axis[0]! - axis[2]!, axis[3]! - axis[1]!), g = frame((axis[0]! + axis[2]!) / 2, (axis[1]! + axis[3]!) / 2, hl, hl, rot)
  const feel = [...role('antenna'), ...role('antennae'), ...strokes.filter((s) => { if (s === bodyS || s.role !== '' || s.closed || Math.max(s.box.w, s.box.h) > size * 0.45) return false; const v = endsOf(s).map(([x, y]) => into(g, x, y)), n = into(g, ...mid(s)); return n[1] < -0.8 && Math.min(v[0]![1], v[1]![1]) < -1.05 && Math.min(Math.hypot(v[0]![0], v[0]![1] + 1), Math.hypot(v[1]![0], v[1]![1] + 1)) < 0.75 })].slice(0, 6)
  const headS = strokes.find((s) => s !== bodyS && !feel.includes(s) && (s.role === 'head' || (s.role === '' && s.closed && Math.max(s.box.w, s.box.h) < hl * 0.9 && Math.abs(into(g, ...mid(s))[0]) < 0.35 && into(g, ...mid(s))[1] < -0.75)))
  /* wings are star-shaped seen from the body: how far does the ink reach in every direction, left and right? */
  const N = 41, used = new Set<CleanStroke>([...feel, ...(bodyS ? [bodyS] : []), ...(headS ? [headS] : [])]), rest = strokes.filter((s) => !used.has(s))
  const sides = ([-1, 1] as const).map((sd) => {
    const r = new Float32Array(N).fill(-1), who = new Int16Array(N).fill(-1), put = (m: number, d: number, n: number) => { if (d > r[m]!) { r[m] = d; who[m] = n } }
    for (const [n, q] of rest.entries()) {
      let a0 = -1, d0 = 0; const L = q.pts.length, more = q.closed ? 2 : 0
      for (let j = 0; j < L + more; j += 2) {
        const [u, v] = into(g, q.pts[j % L]!, q.pts[(j + 1) % L]!), d = Math.hypot(u, v); if (u * sd < -0.02 || d < 0.02) { a0 = -1; continue }
        const a = clamp((Math.atan2(v, Math.max(1e-4, u * sd)) / Math.PI + 0.5) * (N - 1), 0, N - 1)
        if (a0 >= 0) for (let m = Math.ceil(Math.min(a, a0)); m <= Math.max(a, a0); m++) put(m, a === a0 ? d : lerp(d0, d, (m - a0) / (a - a0)), n)
        put(Math.round(a), d, n); a0 = a; d0 = d
      }
    }
    let lo = -1, hi = -1; for (let m = 0; m < N; m++) if (r[m]! > 0.3) { if (lo < 0) lo = m; hi = m }
    return { sd, r, who, lo, hi, ok: hi - lo > 5 && Math.max(...r) > 0.5 }
  })
  for (const q of sides) if (q.ok) for (const [n, s] of rest.entries()) if (q.who.reduce((t, w) => t + Number(w === n), 0) > 2) used.add(s)
  const lobe = (m: number) => { const a = (m / (N - 1)) * 180 - 90; return Math.max(2.05 * Math.exp(-(((a + 40) / 34) ** 2)), 1.5 * Math.exp(-(((a - 46) / 30) ** 2)), 0.6) }
  if (im > 0.2) for (const [n, q] of sides.entries()) if (!q.ok) { const t = sides[1 - n]!; if (t.ok) Object.assign(q, { r: t.r.slice(), who: t.who.slice(), lo: t.lo, hi: t.hi, ok: true }); else { q.r = Float32Array.from({ length: N }, (_, m) => lobe(m)); q.lo = 3; q.hi = N - 5; q.who.fill(-1) } }
  for (const q of sides) if (q.lo >= 0) { let was = q.lo; for (let m = q.lo; m <= q.hi; m++) if (q.r[m]! > 0) { for (let k = was + 1; k < m; k++) q.r[k] = lerp(q.r[was]!, q.r[m]!, (k - was) / (m - was)); was = m } }
  type Wing = { p: Path; s: number; root: [number, number]; c: RGB | null; low: boolean; r0: number; r1: number }
  const parts: Wing[] = [], raw = sides.map((q) => q.r.slice())
  for (const [n, q] of sides.entries()) {
    if (q.lo < 0 || q.hi - q.lo < 4) continue
    const t = sides[1 - n]!, r = q.r
    // a hand wobbles: smooth a little, and let the two sides learn from each other
    for (let m = q.lo; m <= q.hi; m++) { const a = raw[n]!, l = a[Math.max(q.lo, m - 1)]!, h = a[Math.min(q.hi, m + 1)]!, own = (l + 2 * a[m]! + h) / 4, twin = m >= t.lo && m <= t.hi && t.lo >= 0 ? raw[1 - n]![m]! : own; r[m] = lerp(own, twin > 0 ? twin : own, 0.22 * im) }
    // the notch between the wings, drawn or given
    let cut = -1, deep = 0.12; const peak = Math.max(...r)
    for (let m = q.lo + 3; m < q.hi - 2; m++) { const l = Math.max(...r.slice(q.lo, m)), h = Math.max(...r.slice(m + 1, q.hi + 1)), d = (Math.min(l, h) - r[m]!) / peak; if (d > deep) { deep = d; cut = m } }
    if (cut < 0 && im > 0.3 && q.hi - q.lo > 16) { cut = Math.round(clamp(lerp(q.lo, q.hi, 0.56), N * 0.46, N * 0.62)); for (let m = cut - 4; m <= cut + 4; m++) r[m] = r[m]! * (1 - 0.17 * Math.exp(-(((m - cut) / 2) ** 2))) }
    const pt = (m: number, k = 1): [number, number] => { const a = (m / (N - 1) - 0.5) * Math.PI; return at(g, q.sd * Math.cos(a) * r[m]! * k, Math.sin(a) * r[m]! * k) }
    const tint = (a: number, z: number) => { const count = new Map<number, number>(); for (let m = a; m <= z; m++) { const w = q.who[m]!; if (w >= 0 && !rest[w]!.neutral) count.set(w, (count.get(w) ?? 0) + 1) } const best = [...count].sort((x, y) => y[1] - x[1])[0]; return best ? e.look.tint(rest[best[0]]!.color) : null }
    const make = (a: number, z: number, low: boolean, v0: number, v1: number) => {
      const p: number[] = [...at(g, q.sd * 0.05, v0)], step = Math.max(1, Math.round((z - a) / 11)); if (low) p.push(...pt(Math.max(q.lo, a - 3), 0.72))
      for (let m = a; m < z; m += step) p.push(...pt(m)); p.push(...pt(z)); p.push(...at(g, q.sd * 0.05, v1))
      parts.push({ p: curve(p, true, 3), s: q.sd, root: at(g, q.sd * 0.06, low ? 0.08 : -0.36), c: tint(a, z), low, r0: a, r1: z })
    }
    if (cut < 0) make(q.lo, q.hi, false, -0.45, 0.4); else { make(cut, q.hi, true, 0.0, 0.42); make(q.lo, cut, false, -0.5, 0.04) }
  }
  parts.sort((p, q) => Number(q.low) - Number(p.low))
  // warm or pale without a colour of their own, so that they show against sky and grass
  const fate = whim([b.x, b.y, b.x + b.w, b.y + b.h]), garden = [e.role('wing'), mix(e.role('petal'), e.role('eyeWhite'), 0.35), e.role('wing'), mix(e.role('petalAlt'), e.role('wing'), 0.25), mix(e.role('eyeWhite'), e.role('petal'), 0.16)][Math.floor(fate * 9.99) % 5]!
  const base = parts.find((q) => q.c)?.c ?? garden, alt = fate < 0.5 ? e.role('petalAlt') : e.role('iris'), ink = e.look.contour(base, e.scene.night), dark = mix(ink, base, 0.18), w = clamp(size * 0.012, 2, 6.5)
  if (e.scene.mood === 'landscape' && b.y + b.h > e.scene.horizon) e.castShadow(g.x, b.y + b.h + size * 0.08, b.w * 0.6, size * 0.04)
  for (const q of parts) {
    const p = q.p, z = box(p), [cx, cy] = centre(p), W = Math.max(z.w, z.h), c = q.c ?? base, part = e.part(), lit = q.s === S ? shade(c, -0.05) : shade(c, 0.03), root = q.root, inner: [number, number] = [lerp(root[0], cx, 0.45), lerp(root[1], cy, 0.45)]
    const shrink = (k: number) => Float32Array.from(p, (v, j) => lerp(j % 2 ? inner[1] : inner[0], v, k)), on = (paths: Path[], color: RGB, r: Parameters<typeof fur>[3] = {}) => fur(e, paths, color, { part, bulge: 0.2, detail: 0.75, flow: { mode: 'rays', at: root, force: 0.95 }, ...r })
    on([p], shade(lit, 0.05), { to: mix(lit, shade(c, -0.12), 0.8), grad: [cx, cy, root[0], root[1]] })
    pen.shape(p, w, ink)
    if (W < 16 || im < 0.15) continue
    const n = p.length / 2, away = (k: number) => Math.hypot(p[k * 2]! - root[0], p[k * 2 + 1]! - root[1]), reach = Math.max(...Array.from({ length: n }, (_, k) => away(k)))
    // the outer edge only: where the wing is far from its root
    const rimAt = Array.from({ length: n }, (_, k) => k).filter((k) => away(k) > reach * 0.62), spot = (k: number, d: number): [number, number] => [lerp(inner[0], p[k * 2]!, d), lerp(inner[1], p[k * 2 + 1]!, d)]
    if (im > 0.3) {
      e.fill({ paths: [p, shrink(0.84)], evenOdd: true, color: mix(dark, c, 0.12), mat: Material.object, bulge: 0.2, part, detail: 0.8, flow: { mode: 'contour', force: 0.8 } })
      const m = Math.min(6, Math.floor(rimAt.length / 5)), pick = (t: number) => rimAt[Math.floor(clamp(t, 0, 0.999) * rimAt.length)]!
      if (W > 40 && m > 1) {
        on([...Array(m).keys()].map((k) => ellipse(...spot(pick((k + 0.5) / m), 0.915), W * 0.022, W * 0.02, 0, 8)), mix(c, e.role('eyeWhite'), 0.75), { detail: 1, bulge: 0 })
        // a second tone between the veins
        on([...Array(m).keys()].map((k) => { const [x, y] = spot(pick((k + 0.5) / m), 0.68), a = Math.atan2(y - root[1], x - root[0]); return blob(frame(x, y, W * 0.1, W * 0.042, a), [-1.2, 0, 0, -0.8, 1, -0.5, 1.1, 0.5, 0, 0.8], 3) }), mix(c, q.c ? e.role('eyeWhite') : alt, 0.5), { detail: 0.9, bulge: 0 })
      }
      if (W > 56) {
        const [x, y] = spot(pick(0.5), 0.36), r = W * 0.085
        on([ellipse(x, y, r * 1.2, r * 1.1, 0, 16)], dark, { detail: 1, bulge: 0 }); on([ellipse(x, y, r * 0.74, r * 0.66, 0, 12)], mix(mix(c, e.role('eyeWhite'), 0.6), alt, 0.35), { detail: 1, bulge: 0 })
      }
      if (W > 30) on([0.1, 0.3, 0.5, 0.7, 0.9].map((t) => { const [x, y] = spot(pick(t), 0.9), mx = lerp(root[0], x, 0.5) + (y - root[1]) * 0.05, my = lerp(root[1], y, 0.5) - (x - root[0]) * 0.05; return turnRight(ribbon(curve([...root, mx, my, x, y], false, 4), (k) => W * 0.009 * (1.4 - k))) }), mix(dark, c, 0.25), { detail: 1, bulge: 0 })
    }
  }
  /* the body lies over the roots */
  const plump = clamp(bodyS?.closed ? slim(bodyS).thin * 0.8 : 0, 0.13, 0.3), fuzz = mix(e.role('furShade'), ink, 0.35), own = crayon(e, bodyS ? [bodyS] : undefined) ?? fuzz
  pen.shape(tube(e, place(g, [0, -0.2, 0, 0.35, 0, 1.0]), [plump, plump * 0.9, plump * 0.34].map((k) => k * hl), own, S, { mat: Material.object, detail: 0.85 }), w * 0.8, ink)
  if (hl > 16) fur(e, [0.08, 0.28, 0.48, 0.68].map((v) => turnRight(ribbon(place(g, [-plump * 0.8, v, 0, v + 0.05, plump * 0.8, v]), () => hl * 0.022))), mix(own, base, 0.55), { bulge: 0, detail: 1 })
  const chest = blob(g, [-plump * 1.15, -0.4, -plump * 0.8, -0.68, 0, -0.78, plump * 0.8, -0.68, plump * 1.15, -0.4, plump * 0.8, -0.1, 0, -0.02, -plump * 0.8, -0.1], 3); fur(e, [chest], shade(own, 0.08), { to: shade(own, -0.08), grad: [...at(g, -S * plump, -0.6), ...at(g, S * plump, -0.2)], bulge: 0.9, detail: 0.9 }); pen.shape(chest, w * 0.8, ink)
  const head = headS ? ellipse(...mid(headS), Math.max(headS.box.w, hl * 0.2) / 2, Math.max(headS.box.h, hl * 0.2) / 2, 0, 16) : ellipse(...at(g, 0, -0.9), hl * plump * 0.86, hl * plump * 0.82, 0, 14); fur(e, [head], own, { to: shade(own, -0.1), grad: [g.x - S * hl * plump, 0, g.x + S * hl * plump, 0], bulge: 1, detail: 0.95 }); pen.shape(head, w * 0.8, ink)
  const horn = (p: Path, c: RGB) => { const n = p.length; e.line({ pts: p, press: weigh(p, (k) => 1 - 0.4 * k), width: w * 0.9, color: c, role: 'detail', object: i }); e.fill({ paths: [ellipse(p[n - 2]!, p[n - 1]!, w * 1.15, w * 0.95, 0, 8)], color: c, mat: Material.object, detail: 1 }) }
  if (feel.length) for (const s of feel) { const q = endsOf(s), back = Math.hypot(...into(g, ...q[0]!)) > Math.hypot(...into(g, ...q[1]!)), p = thin(s.pts, 8), r = back ? Array.from({ length: p.length / 2 }, (_, k) => [p[p.length - 2 - k * 2]!, p[p.length - 1 - k * 2]!]).flat() : p; horn(curve(r, false, 3), s.neutral ? dark : e.look.tint(s.color)) }
  else if (im > 0.2) for (const s of [-1, 1]) horn(sweep(g, [s * plump * 0.3, -1.0, s * 0.26, -1.4, s * 0.62, -1.72], 5), dark)
  pen.draw(e, i)
  e.trace(o, i, base, (s) => !used.has(s), clamp(size * 0.01, 2.5, 5))
}

/* ------------------------------------------------------------------ one big bird */

/** A bird with a body, rather than the two strokes of a gull far off. */
export function isBigBird(o: SceneObject, scene: { strokes: CleanStroke[] }): boolean {
  if (o.parts.body || o.parts.head || o.parts.beak) return true
  const size = Math.max(o.box.w, o.box.h), strokes = o.strokes.map((k) => scene.strokes[k]!); if (size < 60) return false
  if (o.outline && area(o.outline) > o.box.w * o.box.h * 0.16) return true
  // the wings of a gull run from left to right once; an outline comes back
  const back = (s: CleanStroke) => { let t = 0; for (let k = 2; k < s.pts.length; k += 2) t += Math.abs(s.pts[k]! - s.pts[k - 2]!); return t > s.box.w * 1.5 && Math.max(s.box.w, s.box.h) > size * 0.4 && area(s.pts) > hullArea(s.pts) * 0.3 }
  return strokes.some((s) => { const p = ring(s); return (!!p && area(p) > o.box.w * o.box.h * 0.07) || back(s) }) || (strokes.length > 3 && !!chain(strokes, o.box))
}

interface Loop { s: CleanStroke; p: Path; b: { x: number; y: number; w: number; h: number }; A: number }
/** A bird as it was drawn: a head and a body, or one line round both. */
interface Perched { head: Path | null; body: Path | null; whole: Path | null; F: number; used: Set<CleanStroke>; /** beaks that belong to the line round the head */ bill: Path[] }

/** The circle most of a line keeps to, whatever sticks out of it. */
function roundOf(p: ArrayLike<number>): [number, number, number] {
  let [x, y] = centre(p) as [number, number], R = 1
  for (let i = 0; i < 5; i++) {
    const r = radii(p, frame(x, y, 1, 1)); R = [...r].sort((m, n) => m - n)[RAYS >> 1]!
    let dx = 0, dy = 0; r.forEach((v, k) => { const t = (k / RAYS) * Math.PI * 2, q = Math.min(v, R * 1.15); dx += q * Math.sin(t); dy -= q * Math.cos(t) })
    x += (dx * 2) / RAYS; y += (dy * 2) / RAYS
  }
  return [x, y, R]
}
/** Where the line runs to a point on the side the head looks to and comes straight back, it has drawn a beak. An open beak has two points. */
function juts(line: Path, x: number, y: number, r: number, F: number): Path[] {
  const step = Math.max(1.5, r * 0.09), p = resample(line, step, true), n = p.length / 2, out: Path[] = [], at0 = (k: number) => ((k % n) + n) % n, m = Math.max(3, Math.round((r * 0.4) / step))
  const off = Float32Array.from({ length: n }, (_, k) => Math.hypot(p[k * 2]! - x, p[k * 2 + 1]! - y) / r)
  const sharp = Float32Array.from({ length: n }, (_, k) => { const i = at0(k - m), j = at0(k + m), ax = p[i * 2]! - p[k * 2]!, ay = p[i * 2 + 1]! - p[k * 2 + 1]!, bx = p[j * 2]! - p[k * 2]!, by = p[j * 2 + 1]! - p[k * 2 + 1]!; return (ax * bx + ay * by) / (Math.hypot(ax, ay) * Math.hypot(bx, by) || 1) })
  /** From the point back along one side, to where the line stops coming nearer. */
  const foot = (k: number, way: number) => {
    let low = off[k]!, end = 1; const most = Math.min(Math.round((r * 1.9) / step), n >> 1)
    for (let j = 1; j < most; j++) { const v = off[at0(k + way * j)]!; if (v < low) { low = v; end = j } else if (v > low + 0.08) break; if (low < 1.06) break }
    let j = 1; while (j < end && off[at0(k + way * j)]! > low + 0.07) j++
    return j
  }
  for (let k = 0; k < n; k++) {
    const d = off[k]!, a = Math.atan2(p[k * 2 + 1]! - y, (p[k * 2]! - x) * F)
    if (d < 1.34 || d > 3.8 || Math.abs(a) > 1.1 || sharp[k]! < 0.2) continue
    let best = true; for (let j = 1; j <= m; j++) if (sharp[at0(k + j)]! >= sharp[k]! || sharp[at0(k - j)]! > sharp[k]!) best = false
    if (!best || off[at0(k - m)]! > d + 0.05 || off[at0(k + m)]! > d + 0.05) continue
    const i = foot(k, -1), j = foot(k, 1), run: number[] = []; for (let q = k - i; q <= k + j; q++) run.push(p[at0(q) * 2]!, p[at0(q) * 2 + 1]!)
    const e = run.length; if (e < 10 || Math.hypot(run[0]! - run[e - 2]!, run[1]! - run[e - 1]!) > r * 1.4 || area(run) > r * r * 1.5) continue
    out.push(path(run))
  }
  return out.slice(0, 3)
}
export function readBird(o: SceneObject, strokes: CleanStroke[]): Perched {
  const P = o.parts, b = o.box, used = new Set<CleanStroke>(), size0 = Math.max(b.w, b.h), z: Perched = { head: null, body: null, whole: null, F: 1, used, bill: [] }
  const own = (s: CleanStroke) => s.role !== 'wing' && s.role !== 'tail' && s.role !== 'beak' && s.role !== 'leg' && s.role !== 'eye', reach = (s: CleanStroke) => Math.max(s.box.w, s.box.h)
  const legish = (s: CleanStroke) => s.role === 'leg' || (s.role === '' && s.box.y > b.y + b.h * 0.55 && s.box.h > s.box.w * 1.4 && s.box.y + s.box.h > b.y + b.h * 0.85)
  const loops = (loose: boolean): Loop[] => strokes.flatMap((s) => { const p = own(s) ? ring(s) ?? (loose && area(s.pts) > hullArea(s.pts) * 0.72 && roomy(s.pts) ? s.pts : null) : null; return p ? [{ s, p, b: box(p), A: area(p) }] : [] }).filter((q) => q.A > b.w * b.h * 0.03).sort((p, q) => q.A - p.A)
  const round = (q: Loop) => Math.min(q.b.w, q.b.h) / Math.max(q.b.w, q.b.h) > 0.6 && area(q.p) > hullArea(q.p) * 0.86, firm = loops(false), A = firm[0]
  /** Lines beside a loop that could be the rest of the bird, and the band round them. */
  const beside = (q: Loop, wings: boolean) => { const [, cy] = centre(q.p), r = (q.b.w + q.b.h) / 4, rest = strokes.filter((s) => s !== q.s && (own(s) || (wings && s.role === 'wing')) && !legish(s) && reach(s) > r * 0.7 && s.box.y + s.box.h > cy + r * 0.8 && !holds(q.p, ...mid(s))); return { rest, band: rest.length ? hull(rest.flatMap((s) => [...s.pts])) : [] } }
  const both = () => {
    // a loop above a loop; the upper one may run out into a beak
    const mate = A && firm.slice(1).filter((q) => !holds(A.p, ...centre(q.p)) && Math.abs(q.b.y + q.b.h / 2 - A.b.y - A.b.h / 2) > Math.min(q.b.h, A.b.h) * 0.25).sort((p, q) => Number(round(q)) - Number(round(p)) || q.A - p.A)[0]
    if (!mate) return false
    const [h, t] = centre(mate.p)[1] < centre(A.p)[1] ? [mate, A] : [A, mate]
    if (round(h) && h.A < t.A * 1.4) z.head = h.p
    else if (round(t) && h.A < t.A * 3) { const [x, y, r] = roundOf(h.p), out = [1, -1].map((F) => juts(h.p, x, y, r, F)), k = out[0]!.length ? 0 : 1; if (!out[k]!.length) return false; z.head = ellipse(x, y, r, r, 0, 36); z.bill = out[k]!; z.F = k ? -1 : 1 }
    else return false
    z.body = t.p; used.add(h.s); used.add(t.s); return true
  }
  const lone = () => {
    // one closed ring on top is the head when enough of a bird hangs below it, or when it has the eye
    if (!A || !round(A) || A.b.y > b.y + b.h * 0.3 || A.b.h > b.h * 0.66 || A.b.w > b.w * 0.8) return false
    const { band } = beside(A, true), sees = strokes.some((s) => s !== A.s && reach(s) < A.b.w * 0.4 && holds(A.p, ...mid(s)))
    if (!sees && area(band) < A.A * 0.8) { z.body = A.p; used.add(A.s); return true }
    z.head = A.p; used.add(A.s); return true
  }
  const open = () => {
    // a round head whose line never quite closes, with back, belly and wing drawn beside it
    for (const q of loops(true)) {
      if (!round(q) || q.A > b.w * b.h * 0.5 || q.b.y > b.y + b.h * 0.45) continue
      let { rest, band } = beside(q, false); if (area(band) < q.A * 0.7) ({ rest, band } = beside(q, true))
      if (area(band) < q.A * 0.7 || holds(band, ...centre(q.p))) continue
      z.head = q.p; z.body = path(band); used.add(q.s); for (const s of rest) if (strays(s, band) < size0 * 0.045) used.add(s)
      return true
    }
    return false
  }
  // back and belly in two lines that meet at beak and tail
  const halves = () => {
    const [s, t] = strokes.filter((s) => own(s) && !legish(s)).sort((p, q) => q.box.w * q.box.h - p.box.w * p.box.h), one = s && t && joined(s, t, 0.12)
    if (!one || area(one) < hullArea(strokes.flatMap((q) => (legish(q) ? [] : [...q.pts]))) * 0.5) return false
    z.whole = path(one); used.add(s!); used.add(t!); return true
  }
  if (!halves() && !both() && !lone() && !(A && A.A > b.w * b.h * 0.3) && !open()) {
    const long = strokes.filter((s) => !s.closed && reach(s) > size0 * 0.25 && own(s) && !legish(s)), one = chain(long, b)
    if (one && (!A || area(one) > A.A * 1.3)) { z.whole = one; for (const s of long) used.add(s) }
  }
  if (!z.head && !z.body && !z.whole) {
    if (P.head) z.head = ellipse(P.head[0]!, P.head[1]!, P.head[2]!, P.head[3] ?? P.head[2]!)
    if (P.body && P.body.length > 3) z.body = ellipse(P.body[0]!, P.body[1]!, P.body[2]!, P.body[3]!)
    if (A && !z.body) { z.whole = A.p; z.head = null; used.add(A.s) }
    else if (!z.head && !z.body) { const l = [...strokes].sort((p, q) => area(q.pts) - area(p.pts))[0]!; z.whole = o.outline ?? l.pts; used.add(l) }
  }
  if (z.head) {
    const [hx, hy] = centre(z.head), r = box(z.head).w / 2, nib = strokes.filter((s) => !used.has(s) && (s.role === 'beak' || (s.role === '' && s.box.h < r * 1.6 && Math.abs(mid(s)[1] - hy) < r * 1.6 && Math.abs(mid(s)[0] - hx) > r * 0.6 && Math.abs(mid(s)[0] - hx) < r * 2.6))).sort((p, q) => Number(q.role === 'beak') - Number(p.role === 'beak') || strays(p, z.head!) - strays(q, z.head!))[0], off = z.body ? hx - centre(z.body)[0] : 0
    if (!z.bill.length) z.F = P.beak ? Math.sign(P.beak[2]! - hx) || 1 : nib?.role === 'beak' ? Math.sign(mid(nib)[0] - hx) || 1 : Math.abs(off) > r * 0.7 ? Math.sign(off) : nib ? Math.sign(mid(nib)[0] - hx) || 1 : Math.abs(off) > r * 0.3 ? Math.sign(off) : b.x + b.w / 2 < hx ? 1 : -1
    if (!z.body) {
      // only the head is a ring: the body is what the other lines run round
      const F = z.F, low = strokes.filter((s) => !used.has(s) && mid(s)[1] > hy && s.box.w > r * 0.8), q = low.length ? box(low.flatMap((s) => [s.box.x, s.box.y, s.box.x + s.box.w, s.box.y + s.box.h])) : null, trunk = low.filter((s) => area(s.pts) > hullArea(s.pts) * 0.6 && area(s.pts) > area(z.head!) * 0.8).sort((x, y) => area(y.pts) - area(x.pts))[0]
      if (trunk) { z.body = trunk.pts; used.add(trunk) }
      else if (q && q.w > r * 1.5) { z.body = ellipse(q.x + q.w / 2, q.y + q.h / 2, q.w / 2, clamp(q.h / 2, q.w * 0.22, q.w * 0.42), -F * 0.12, 40); for (const s of low) if (s.box.w > r * 1.4) used.add(s) } else z.body = ellipse(hx - F * r * 1.5, hy + r * 2.0, r * 2.1, r * 1.35, -F * 0.3, 40)
    }
  } else if (z.body) {
    // a body without a head looks away from its tail
    const q = box(z.body), cx = q.x + q.w / 2, rear = strokes.filter((s) => !used.has(s) && s.role !== 'leg' && s.role !== 'eye' && Math.abs(mid(s)[0] - cx) > q.w * 0.45 && reach(s) > q.h * 0.3).sort((m, n) => reach(n) - reach(m))[0]
    z.F = P.beak ? Math.sign(P.beak[2]! - cx) || 1 : rear ? -Math.sign(mid(rear)[0] - cx) || 1 : 1; const r = Math.min(q.h * 0.36, q.w * 0.3); z.head = ellipse(cx + z.F * q.w * 0.4, q.y - r * 0.35, r, r * 0.95)
  } else if (z.whole) {
    // the head is where the beak is; without one, the lump that stands highest, looking away from the weight
    const w0 = z.whole, q = box(w0), g0 = centre(w0), nib = strokes.filter((s) => !used.has(s) && (s.role === 'beak' || (s.role === '' && reach(s) < size0 * 0.36 && s.box.h < s.box.w * 2 && mid(s)[1] < q.y + q.h * 0.62 && !holds(w0, ...mid(s)) && Math.min(Math.abs(mid(s)[0] - q.x), Math.abs(mid(s)[0] - q.x - q.w)) < q.w * 0.22))).sort((x, y) => mid(x)[1] - mid(y)[1])[0]
    let tx = 0, ty = Infinity; for (let k = 0; k < w0.length; k += 2) if ((!nib || (w0[k]! - g0[0]) * (mid(nib)[0] - g0[0]) > 0) && w0[k + 1]! < ty) { ty = w0[k + 1]!; tx = w0[k]! }
    const near: number[] = []; for (let k = 0; k < w0.length; k += 2) if (w0[k + 1]! < ty + q.h * 0.3 && Math.abs(w0[k]! - tx) < q.w * 0.32) near.push(w0[k]!, w0[k + 1]!)
    const l = box(near), r = clamp(Math.min(l.w, l.h * 1.4) / 2, q.h * 0.1, q.h * 0.24), F = nib ? Math.sign(mid(nib)[0] - g0[0]) || 1 : Math.sign(l.x + l.w / 2 - g0[0]) || 1
    const spot = strokes.find((s) => !used.has(s) && s.box.w < q.w * 0.12 && s.box.h < q.h * 0.14 && holds(w0, ...mid(s)) && mid(s)[1] < q.y + q.h * 0.5), [hx, hy] = spot ? mid(spot) : [l.x + l.w / 2, ty + r * 1.05]
    z.F = F; z.head = ellipse(hx - (spot ? F * r * 0.2 : 0), hy, r, r, 0, 30); z.bill = juts(w0, hx, hy, r, F)
  }
  return z
}

/** Two strokes that meet at both ends, joined into one outline. */
function joined(s: CleanStroke, t: CleanStroke, slack = 0.14): number[] | null {
  if (s.closed && t.closed) return null
  const p = s.pts, q = t.pts, n = p.length, m = q.length, gap = (a: Path, i: number, b: Path, j: number) => Math.hypot(a[i]! - b[j]!, a[i + 1]! - b[j + 1]!)
  if (s.closed || t.closed) {
    // the reader has pulled the ends of one of them together, into the middle of the opening of the other
    const [c, o] = s.closed ? [p, q] : [q, p], k = o.length
    if (Math.hypot(c[0]! - (o[0]! + o[k - 2]!) / 2, c[1]! - (o[1]! + o[k - 1]!) / 2) > gap(o, 0, o, k - 2) * 0.25) return null
  } else {
    const worst = Math.min(Math.max(gap(p, 0, q, 0), gap(p, n - 2, q, m - 2)), Math.max(gap(p, 0, q, m - 2), gap(p, n - 2, q, 0)))
    if (worst > slack * Math.min(length(p), length(q)) || worst > 0.5 * Math.min(gap(p, 0, p, n - 2), gap(q, 0, q, m - 2))) return null
  }
  const on = [...p, ...q], back = [...p]; for (let k = m - 2; k >= 0; k -= 2) back.push(q[k]!, q[k + 1]!)
  return area(on) > area(back) ? on : back
}
/** A wing drawn as a shape of its own: a loop on the body, or two lines that meet at both ends. Its tip is the end far from the shoulder. */
function plume(strokes: CleanStroke[], used: Set<CleanStroke>, g: Frame, size: number, F: number): { p: Path; ink: CleanStroke[]; q: Frame; to: number } | null {
  const near = strokes.filter((s) => { const [u, v] = into(g, ...mid(s)); return (s.role === 'wing' || s.role === '' || used.has(s)) && s.role !== 'head' && u > -2 && u < 1.9 && v > -2.8 && v < 0.95 })
  let best: number[] | null = null, ink: CleanStroke[] = [], top = 0
  const take = (p: ArrayLike<number> | null, by: CleanStroke[]) => { const a = p ? area(p) : 0; if (a > size * 0.09 && a < size * 1.05 && a > top) { top = a; best = Array.from(p!); ink = by } }
  near.forEach((s, k) => { if (!used.has(s)) take(ring(s), [s]); for (const t of near.slice(k + 1)) if (!used.has(s) || !used.has(t)) take(joined(s, t), [s, t]) })
  if (!best) return null
  const p = curve(thin(best, 44), true, 2), far = (x: number, y: number) => { let d = -1, at0: [number, number] = [x, y]; for (let k = 0; k < p.length; k += 2) { const q = Math.hypot(p[k]! - x, p[k + 1]! - y); if (q > d) { d = q; at0 = [p[k]!, p[k + 1]!] } } return at0 }
  const T = far(...at(g, 0.45, -0.35)), s = far(...T), rot = Math.atan2(s[1] - T[1], s[0] - T[0]), D = Math.hypot(s[0] - T[0], s[1] - T[1]), c = Math.cos(rot), n = Math.sin(rot)
  let wide = 1; for (let k = 0; k < p.length; k += 2) wide = Math.max(wide, Math.abs((p[k + 1]! - T[1]) * c - (p[k]! - T[0]) * n))
  return { p, ink, q: frame(lerp(T[0], s[0], 0.6), lerp(T[1], s[1], 0.6), D / 2.5, (wide / 0.66) * (Math.abs(c) < 0.35 ? Math.sign(-n * F) || 1 : Math.sign(c)), rot), to: rot + Math.PI }
}

/** A bird close by. The small marks of birds far off stay with the sky. */
export function bird(e: Easel, o: SceneObject, i: number) {
  if (!isBigBird(o, e.scene)) return gull(e, o, i)
  // which line is head, body or wing is seen from their shapes, so a mere `outline` says nothing
  const strokes = strokesOf(e, o).map((s) => (s.role === 'outline' ? { ...s, role: '' } : s.role === 'wing' ? { ...s } : s))
  const im = e.scene.imagination, S = shadeSide(e), P = o.parts, b = o.box, pen = new Ink(), fate = whim([b.x, b.y, b.x + b.w, b.y + b.h])
  const { head: headP, body: bodyP, whole, F, used, bill: own0 } = readBird(o, strokes)
  if (!headP) return e.trace(o, i, e.role('fur'))
  const hb = box(headP), R = Math.max(4, (hb.w + hb.h) / 4), [hx, hy] = centre(headP), h = frame(hx, hy, R * F, R, 0)
  // a line that starts at the face and goes on before it is the beak, whatever it was called: no wing reaches past the beak
  for (const s of strokes) if (s.role === 'wing' && !used.has(s)) { let lo = Infinity, hi = 0, tip = 0, turn = 0; for (let k = 0; k < s.pts.length; k += 2) { const [u, v] = into(h, s.pts[k]!, s.pts[k + 1]!), d = Math.hypot(u, v); lo = Math.min(lo, d); if (d > hi) { hi = d; tip = u; turn = Math.atan2(v, u) } } if (tip > 1.3 && into(h, ...mid(s))[0] > 0.8) s.role = lo < 1.45 && hi < 3.5 && Math.abs(turn) < 1.2 ? 'beak' : '' }
  const feet = P.legs && strokes.filter((s) => s.role === 'leg').length < P.legs.length / 4 ? P.legs : null
  /* plumage: three garden birds, or the visitor's own colour */
  const mine = [...used].find((s) => !s.neutral) ?? strokes.find((s) => !s.neutral && s.role !== 'beak' && s.role !== 'leg'), own = mine ? e.look.tint(mine.color) : null, kind = Math.floor(fate * 3)
  const c = own ?? [mix(e.role('fur'), e.role('furShade'), 0.4), mix(e.role('cloth'), e.role('cloudShade'), 0.42), e.role('fur')][kind]!, breast = own ? mix(own, e.role('eyeWhite'), 0.5) : [e.role('petalAlt'), mix(e.role('petal'), e.role('eyeWhite'), 0.15), mix(e.role('fur'), e.role('eyeWhite'), 0.6)][kind]!
  const ink = e.look.contour(c, e.scene.night), dark = mix(shade(c, -0.18), ink, 0.35), w = clamp(R * 0.075, 2, 6.5), horn = crayon(e, strokes.filter((s) => s.role === 'beak')) ?? mix(e.role('sun'), e.role('petalAlt'), 0.55), shank = mix(e.role('trunk'), horn, 0.35)
  const paint = (p: Path[], color: RGB, q: Parameters<typeof fur>[3] = {}) => fur(e, p, color, { bulge: 0.5, detail: 0.75, ...q })
  const torso = whole ?? bodyP!, tb = box(torso), g = whole ? frame(tb.x + tb.w / 2 - F * tb.w * 0.06, tb.y + tb.h * 0.58, (tb.w / 2) * 0.86 * F, tb.h * 0.36, 0) : (() => { const rot = tb.w > tb.h * 0.8 ? clamp(Math.atan2(tb.y + tb.h * 0.42 - hy, Math.abs(tb.x + tb.w / 2 - hx) + tb.w * 0.5), 0, 0.5) * 0.6 : 0.75; return frame(tb.x + tb.w / 2, tb.y + tb.h / 2, Math.max(tb.w, tb.h) / 2 * F, Math.min(tb.w, tb.h) / 2, -rot * F) })()
  const L = Math.abs(g.ax), H = g.ay, floor = b.y + b.h
  /* legs, and something to hold on to */
  const legs: number[][] = feet ? chunks(feet, 4) : strokes.filter((s) => !used.has(s) && (s.role === 'leg' || (s.role === '' && s.box.y > g.y && s.box.y + s.box.h > tb.y + tb.h * 0.98 && s.box.h > H * 0.24 && s.box.h > s.box.w * 0.8)) && s.box.y < tb.y + tb.h + H * 0.45).sort((p, q) => q.box.h - p.box.h - 2 * (Math.max(0, q.box.y - tb.y - tb.h) - Math.max(0, p.box.y - tb.y - tb.h))).filter((s, k, all) => !k || (Math.abs(mid(s)[0] - mid(all[0]!)[0]) > L * 0.2 && !all.slice(1, k).some((t) => Math.abs(mid(t)[0] - mid(all[0]!)[0]) > L * 0.2))).map((s) => { used.add(s); const p = s.pts, n = p.length; let low = 0; for (let k = 0; k < n; k += 2) if (p[k + 1]! > p[low + 1]!) low = k; const top = p[1]! < p[n - 1]! ? 0 : n - 2; 
    // a loop that hangs from the belly is a foot: the leg comes down in the middle of it, the toes are as wide as it is
    const z = s.box, [ax, ay, ex, ey] = [p[0]!, p[1]!, p[n - 2]!, p[n - 1]!], sole = p[low + 1]!; if (z.w > z.h * 0.35 && z.w < H * 1.6 && (s.closed || (Math.max(ay, ey) < sole - z.h * 0.6 && Math.abs(ax - ex) > z.w * 0.4))) return [z.x + z.w / 2, Math.min(z.y, tb.y + tb.h * 0.94), z.x + z.w * (F > 0 ? 0.36 : 0.64), sole, z.w]
    // a line that turns off at its end has a toe there: the foot is at the bend
    const len = Math.hypot(p[low]! - p[top]!, sole - p[top + 1]!) || 1; let bend = low, off = len * 0.07; for (let k = 0; k < n; k += 2) { if (p[k + 1]! < lerp(p[top + 1]!, sole, 0.7)) continue; const d = Math.abs((p[k]! - p[top]!) * (sole - p[top + 1]!) - (p[k + 1]! - p[top + 1]!) * (p[low]! - p[top]!)) / len; if (d > off) { off = d; bend = k } }
    return [p[top]!, p[top + 1]!, p[bend]!, p[bend + 1]!] })
  const drawnLegs = legs.length > 0
  if (!legs.length && im > 0.2) { const y = Math.max(floor, tb.y + tb.h + H * 0.5); for (const u of [0.02, 0.3]) { const [x] = at(g, u, 0); legs.push([x, tb.y + tb.h * 0.9, x + F * H * 0.08, y - (u > 0.1 ? 0 : H * 0.03)]) } }
  if (drawnLegs) for (const s of strokes) if (!used.has(s) && legs.some((q) => {
    const l = Math.hypot(q[2]! - q[0]!, q[3]! - q[1]!), size = Math.max(s.box.w, s.box.h); if (size < Math.max(H * 0.9, 24) && Math.hypot(mid(s)[0] - q[2]!, mid(s)[1] - q[3]!) < Math.max(H * 0.5, 14)) return true
    let d = Infinity; for (let k = 0; k < s.pts.length; k += 2) d = Math.min(d, Math.hypot(s.pts[k]! - q[2]!, s.pts[k + 1]! - q[3]!))
    return size < l * 0.75 && d < l * 0.25 && s.box.y > lerp(q[1]!, q[3]!, 0.55)
  })) used.add(s)
  for (const s of strokes) if (!used.has(s) && s.role === 'leg' && legs.some((q) => Math.abs(mid(s)[0] - (q[0]! + q[2]!) / 2) < H * 0.5)) used.add(s)
  // the toes reach the ground, and both feet stand on it
  if (drawnLegs) {
    for (const q of legs) for (const s of strokes) { const y = s.box.y + s.box.h; if (s.role !== 'beak' && Math.max(s.box.w, s.box.h) < Math.max(H * 0.9, 24) && Math.hypot(mid(s)[0] - q[2]!, mid(s)[1] - q[3]!) < Math.max(H * 0.45, 14) && y - H * 0.1 > q[3]!) q[3] = y - H * 0.1 }
    const low = Math.max(...legs.map((q) => q[3]!)); for (const q of legs) if (low - q[3]! < H * 0.65) q[3] = lerp(q[3]!, low, 0.8)
  }
  const ground = legs.length ? Math.max(...legs.map((q) => q[3]!)) : floor, perch = im > 0.45 && legs.length > 0 && (e.scene.mood === 'portrait' || e.scene.mood === 'abstract' || ((e.scene.mood === 'landscape' || e.scene.mood === 'seascape') && ground < e.scene.horizon - 10))
  if (perch) {
    const x0 = Math.min(...legs.map((q) => q[2]!)), k = clamp(H * 0.17, 5, 26), from = F > 0 ? -30 : 1030, to = x0 + F * L * 2.1, y = ground + k * 0.75, p = [from, y + 60, lerp(from, x0, 0.55), y + 24, x0, y, lerp(x0, to, 0.6), y - 6, to, y - 34], bough = tube(e, p, [k * 1.7, k * 1.35, k, k * 0.72, k * 0.22], e.role('trunk'), S, { mat: Material.wood, detail: 0.6 })
    pen.shape(bough, w, e.look.contour(e.role('trunk'), e.scene.night))
    const leaves: Path[] = [], dim: Path[] = [], twig = (t: number, up: number, n: number) => { const x = lerp(x0, to, t), yy = y - 6 * t, tx = x + F * k * 2.6, ty = yy + up * k * 3; e.fill({ paths: [ribbon([x, yy, lerp(x, tx, 0.5), lerp(yy, ty, 0.6), tx, ty], (q) => k * 0.2 * (1.2 - q))], color: e.role('trunk'), mat: Material.wood, detail: 0.9 }); for (let q = 0; q < n; q++) { const a = Math.atan2(ty - yy, tx - x) + (q - (n - 1) / 2) * 0.75, d = k * 1.75, r = lerp(0.5, 1.05, (q + 1) / n), lx = lerp(x, tx, r) + Math.cos(a) * d, ly = lerp(yy, ty, r) + Math.sin(a) * d; (q % 2 ? dim : leaves).push(blob(frame(lx, ly, d * 1.05, d * 0.44, a), [-1, 0, -0.4, -0.85, 0.35, -0.7, 1.1, 0, 0.35, 0.7, -0.4, 0.85], 3)) } }
    twig(0.55, -1, 4); twig(0.8, 1, 3); twig(-0.75, 1, 3)
    if (dim.length) e.fill({ paths: dim, color: e.role('foliageDark'), mat: Material.foliage, bulge: 0.5, detail: 0.8 })
    e.fill({ paths: leaves, color: e.role('foliageLight'), color2: e.role('foliage'), grad: [0, y - k * 5, 0, y + k * 4], mat: Material.foliage, bulge: 0.5, detail: 0.8 })
  } else e.castShadow(g.x, ground, L * 1.7, H * 0.16)
  /* tail behind */
  const tailS = strokes.filter((s) => !used.has(s) && (s.role === 'tail' || (s.role === '' && into(g, ...mid(s))[0] < -0.8 && Math.max(s.box.w, s.box.h) > H * 0.3))).sort((p, q) => q.box.w * q.box.h - p.box.w * p.box.h)[0]
  if (!whole && (tailS || im > 0.15)) {
    let tip: [number, number] = [-1.95, 0.42]
    // a bird that stands upright keeps its tail off the ground
    if (!tailS) { const low = ground - H * 0.12; for (let k = 0; k < 6 && at(g, ...tip)[1] > low; k++) tip = [tip[0] * 0.9, tip[1] - 0.12] }
    if (tailS) { let d = 0; for (let k = 0; k < tailS.pts.length; k += 2) { const z = into(g, tailS.pts[k]!, tailS.pts[k + 1]!), q = Math.hypot(z[0], z[1] * 0.5); if (q > d) { d = q; tip = z } } used.add(tailS) }
    const l = Math.hypot((tip[0] + 0.7) * L, (tip[1] - 0.05) * H)
    const root = at(g, -0.7, 0.05), dir = Math.atan2(at(g, ...tip)[1] - root[1], at(g, ...tip)[0] - root[0]), out = Math.cos(dir) * 1.06, room = out > 0 ? (968 - root[0]) / out : (32 - root[0]) / Math.min(out, -0.01)
    // one that nobody drew stays within the picture
    const t = frame(...root, tailS ? l : Math.min(l, Math.max(room, L * 0.34)), H * 0.36, dir), fan = blob(t, [0, -0.6, 0.5, -0.62, 0.98, -0.8, 1.06, -0.3, 0.99, 0.05, 1.05, 0.4, 0.95, 0.82, 0.5, 0.6, 0, 0.6], 4)
    paint([fan], shade(c, -0.03), { to: dark, grad: [...at(t, 0.2, 0), ...at(t, 1, 0)], flow: { mode: 'angle', at: [dir], force: 0.9 }, bulge: 0.3 }); pen.shape(fan, w, ink)
    if (H > 16) paint([-0.32, 0.02, 0.36].map((v) => turnRight(ribbon(place(t, [0.2, v * 0.8, 0.6, v, 0.98, v * 1.05]), () => H * 0.022))), ink, { bulge: 0, detail: 0.95 })
  }
  // a wing held up behind the back
  const plumeS = plume(strokes, used, g, area(whole ?? bodyP!), F), raised = plumeS ? strokes.find((s) => !used.has(s) && !plumeS.ink.includes(s) && (s.role === 'wing' || s.role === '') && into(g, ...mid(s))[1] < -0.75 && Math.abs(into(g, ...mid(s))[0]) < 1.3 && Math.max(s.box.w, s.box.h) > H * 0.6 && s.box.y + s.box.h > tb.y - H * 0.3) : undefined
  if (raised) {
    const [rx, ry] = at(g, 0.1, -0.4); let d = 0, tx = rx, ty = ry - H; for (let k = 0; k < raised.pts.length; k += 2) { const m = Math.hypot(raised.pts[k]! - rx, raised.pts[k + 1]! - ry); if (m > d) { d = m; tx = raised.pts[k]!; ty = raised.pts[k + 1]! } }
    const a = Math.atan2(ty - ry, tx - rx), f = frame(rx, ry, d, Math.max(H * 0.42, Math.min(raised.box.w, raised.box.h) * 0.45), a), wing = blob(f, [0, -0.7, 0.45, -0.95, 0.9, -0.42, 1, 0, 0.72, 0.5, 0.3, 0.75, 0, 0.6], 4), wp = e.part()
    used.add(raised); fur(e, [wing], shade(c, -0.06), { to: dark, grad: [rx, ry, tx, ty], part: wp, bulge: 0.35, flow: { mode: 'angle', at: [a], force: 0.9 } }); pen.shape(wing, w * 0.9, ink)
    if (H > 13) fur(e, [-0.35, 0, 0.35].map((v) => turnRight(ribbon(sweep(f, [0.3, v, 0.62, v * 0.9, 0.92, v * 0.5], 4), (t) => H * 0.026 * (1.2 - 0.6 * t)))), mix(dark, ink, 0.4), { part: wp, bulge: 0.35, detail: 0.95 })
  }
  for (const [n, q] of legs.entries()) {
    const [x0, y0, x1, y1, span] = q as [number, number, number, number, number?], toe = span ? span * 0.62 : H * 0.34, k = clamp(H * 0.05, 1.6, 7), up = Math.min(y0, tb.y + tb.h * 0.86), kx = lerp(x0, x1, 0.5) - F * k * 0.9, ky = lerp(up, y1, 0.55), tone = n % 2 ? shade(shank, -0.06) : shank
    // a feathered thigh, the bare shank, three toes forward and one back
    if (H > 12) paint([blob(frame(x0, lerp(up, tb.y + tb.h, 0.6), H * 0.2, H * 0.3, 0), [-1, -0.6, 0, -1, 1, -0.6, 0.62, 0.6, 0, 1.05, -0.62, 0.6])], mix(breast, c, 0.5), { to: mix(c, dark, 0.4), grad: [x0 - S * H * 0.2, 0, x0 + S * H * 0.2, 0], bulge: 0.8 })
    if (span && H > 12) e.fill({ paths: [blob(frame(x1, y1, toe * F, toe * 0.5, 0), [-0.05, -0.12, 0.5, -0.12, 0.96, -0.06, 0.94, 0.12, 0.72, 0.36, 0.3, 0.2], 3)], color: mix(tone, breast, 0.3), color2: tone, grad: [x1, y1, x1 + F * toe, y1], mat: Material.object, detail: 0.9, bulge: 0.4 })
    e.fill({ paths: [ribbon(curve([x0, up + H * 0.1, kx, ky, x1, y1 - k * 0.5], false, 4), () => k * 0.8), ...[[1.0, 0.18], [0.92, -0.06], [0.7, 0.4], [-0.62, 0.12]].map(([a, d]) => ribbon([x1, y1 - k * 0.5, x1 + F * toe * 0.5 * a!, y1 + H * 0.03 * d! - k * 0.3, x1 + F * toe * a!, y1 + toe * 0.5 * d!], (t) => k * (0.75 - 0.4 * t)))].map(turnRight), color: tone, color2: shade(tone, -0.1), grad: [x1 - S * k, y0, x1 + S * k, y1], mat: Material.object, detail: 0.95, bulge: 0.5 })
  }
  /* the body: back, breast and the light on both */
  const part = e.part(), flow: Flow = { mode: 'angle', at: [g.rot + (F > 0 ? Math.PI : 0) - F * 0.1], force: 0.85 }, on = (p: Path[], color: RGB, q: Parameters<typeof fur>[3] = {}) => fur(e, p, color, { part, bulge: 0.75, flow, detail: 0.7, ...q })
  let form: Path
  if (whole) form = curve(thin(whole, 70), true, 2)
  else {
    const ideal = radii(blob(frame(0, 0, 1, 1), [0.9, -0.5, 1.02, 0.02, 0.8, 0.62, 0.24, 0.94, -0.36, 0.78, -0.82, 0.36, -1.0, -0.02, -0.72, -0.42, -0.2, -0.72, 0.36, -0.86], 4), frame(0, 0, 1, 1)), mineR = radii(torso, g); let sm = Float32Array.from(mineR); for (let k = 0; k < 5; k++) { const q = sm; sm = q.map((v, j) => v * 0.5 + (q[(j + 1) % RAYS]! + q[(j + RAYS - 1) % RAYS]!) * 0.25) }
    form = curve(rim(g, sm.map((v, j) => lerp(v, ideal[j]! * (0.5 + 0.5 * v), 0.6 * ramp(im, 0, 0.6))), 0, 354, 1, 59), true, 2)
  }
  on([form], shade(c, 0.04), { to: shade(c, -0.1), grad: [...at(g, 0, -0.9), ...at(g, 0, 0.9)] })
  // the throat runs where a line for it was drawn, from the chin down to the breast
  const throat = whole ? undefined : strokes.filter((s) => { const [u, v] = into(h, ...mid(s)); return !used.has(s) && !s.closed && (s.role === 'body' || s.role === '') && s.box.h > H * 0.5 && s.box.h > s.box.w * 1.5 && v > 0.7 && u > -0.5 && s.box.y > hy && s.box.y + s.box.h < tb.y + tb.h && into(g, ...mid(s))[0] > 0.7 }).sort((p, q) => q.box.h - p.box.h)[0], end = throat && (throat.pts[1]! > throat.pts[throat.pts.length - 1]! ? 0 : throat.pts.length - 2); if (throat) used.add(throat)
  // where it meets the painted breast: the point of the body nearest to its lower end, and one within
  const breastAt = (k: number): [number, number] => { let d = Infinity, x = g.x, y = g.y; const tx = throat!.pts[end!]!, ty = throat!.pts[end! + 1]!; for (let q = 0; q < form.length; q += 2) { const m = Math.hypot(form[q]! - tx, form[q + 1]! - ty); if (m < d) { d = m; x = form[q]!; y = form[q + 1]! } } return [lerp(g.x, x, k), lerp(g.y, y, k)] }
  const nape = whole ? null : blob(frame(0, 0, 1, 1), [...at(h, -0.86, -0.3), ...at(h, -0.9, 0.5), ...at(g, 0.3, -0.7), ...at(g, 0.5, 0.1), ...(throat ? [...breastAt(0.35), ...breastAt(1), ...mid(throat), ...at(h, 0.74, 0.66)] : [...at(g, 0.98, 0.1), ...at(h, 0.8, 0.62)]), ...at(h, 0.4, -0.4)], 4), skull = ellipse(hx, hy, hb.w / 2, hb.h / 2, 0, 30)
  if (nape) on([nape], shade(c, 0.03), { to: shade(c, -0.06), grad: [...at(h, 0, 0), ...at(g, 0.4, 0.2)] })
  // one line round body, neck and head together
  const union = nape ? [form, nape, skull] : [form], ids = union.map((p) => pen.line(p, w, ink)); union.forEach((p, k) => pen.over(p, ids[k]))
  if (R > 7) on([whole ? blob(g, [1.0, -0.62, 1.04, 0.0, 0.8, 0.66, 0.2, 0.96, -0.36, 0.86, -0.1, 0.5, 0.4, 0.2, 0.66, -0.3], 4) : blob(frame(0, 0, 1, 1), [...at(h, 0.72, 0.42), ...at(g, 1.02, 0.04), ...at(g, 0.8, 0.6), ...at(g, 0.2, 0.92), ...at(g, -0.42, 0.72), ...at(g, 0.0, 0.42), ...at(g, 0.46, 0.12), ...at(h, 0.1, 0.72)], 4)], breast, { to: mix(shade(breast, -0.1), c, 0.25), grad: [...at(g, 0.8, -0.2), ...at(g, 0, 0.9)] })
  /* head */
  if (!whole) on([skull], shade(c, 0.05), { to: shade(c, -0.08), grad: [hx - S * R * 0.6, hy - R * 0.8, hx + S * R * 0.8, hy + R * 0.7] })
  if (R > 9 && !own) on([blob(h, [0.92, 0.0, 0.62, 0.62, 0.02, 0.8, -0.3, 0.42, 0.0, 0.16, 0.5, 0.08], 4)], breast, { to: mix(breast, c, 0.3), grad: [...at(h, 0.6, 0.2), ...at(h, -0.2, 0.7)] })
  if (R > 9 && kind === 1 && !own) on([blob(h, [0.8, -0.34, 0.3, -0.9, -0.4, -0.86, -0.86, -0.3, -0.4, -0.42, 0.3, -0.4], 4)], mix(e.role('iris'), c, 0.35))
  /* the beak, as long and as slanted as it was drawn */
  const polar = (x: number, y: number) => { const [u, v] = into(h, x, y); return [Math.hypot(u, v), Math.atan2(v, u)] as const }
  const reach = (s: CleanStroke) => { let lo = Infinity, hi = 0, turn = 0; for (let k = 0; k < s.pts.length; k += 2) { const [d, a] = polar(s.pts[k]!, s.pts[k + 1]!); lo = Math.min(lo, d); if (d > hi) { hi = d; turn = a } } return { lo, hi, turn } }
  const bill = strokes.filter((s) => { if (used.has(s) || (s.role && s.role !== 'beak')) return false; if (s.role) return true; const q = reach(s); return q.lo < 1.45 && q.hi > 1.15 && q.hi < 3.5 && Math.abs(q.turn) < 1.2 }); for (const s of bill) used.add(s)
  // on a line round the whole bird the skull may end further out than the circle in it
  let edge = 0.9, snout = 0; if (whole) for (let k = 0; k < whole.length; k += 2) { const [d, a] = polar(whole[k]!, whole[k + 1]!); if (Math.abs(a) < 0.6 && d < 3) snout = Math.max(snout, d) }
  if (whole && !bill.length) edge = clamp(snout * 0.94, 0.9, 1.4)
  if (own0.length && !bill.length) { paint(own0, horn, { to: shade(horn, -0.12), grad: [...at(h, 1, -0.5), ...at(h, 1, 0.7)], bulge: 0.6, detail: 1, part }) }
  else if (bill.length || P.beak || (im > 0.05 && snout < 1.5)) {
    let d = 0, a = 0.12, a0 = Infinity, a1 = -Infinity
    const see = (x: number, y: number) => { const [q, t] = polar(x, y); if (q > d) { d = q; a = t } }
    if (P.beak) see(P.beak[2]!, P.beak[3]!); else for (const s of bill) for (let k = 0; k < s.pts.length; k += 2) see(s.pts[k]!, s.pts[k + 1]!)
    if (!d) d = edge * 1.92
    for (const s of bill) for (let k = 0; k < s.pts.length; k += 2) { const [q, t] = polar(s.pts[k]!, s.pts[k + 1]!); if (q < 1.35 && Math.abs(t - a) < 1) { a0 = Math.min(a0, t); a1 = Math.max(a1, t) } }
    if (!(a1 - a0 > 0.36)) { const m = a0 <= a1 ? clamp((a0 + a1) / 2, a - 0.4, a + 0.4) : a; a0 = m - 0.3; a1 = m + 0.3 }
    a0 = Math.max(a0, a - 0.62); a1 = Math.min(a1, a + 0.62); d = Math.max(d, edge * 1.3)
    const T = [Math.cos(a) * d, Math.sin(a) * d], dot = (t: number, k: number) => [Math.cos(t) * k, Math.sin(t) * k], r0 = dot(a0, edge), r1 = dot(a1, edge), m0 = dot(lerp(a0, a1, 0.56), edge * 0.86), arch = (p: number[], t: number, up: number) => [lerp(p[0]!, T[0]!, t) + Math.sin(a) * up, lerp(p[1]!, T[1]!, t) - Math.cos(a) * up], k = (d - edge) * 0.13, slit = arch(m0, 0.5, -k * 0.2)
    const up = blob(h, [...r0, ...arch(r0, 0.5, k), ...T, ...slit, ...m0], 3), dn = blob(h, [...m0, ...slit, ...arch(m0, 0.86, -k * 0.35), ...arch(r1, 0.45, -k * 0.4), ...r1], 3)
    paint([dn], shade(horn, -0.1), { detail: 1 }); paint([up], shade(horn, 0.03), { to: shade(horn, -0.08), grad: [...at(h, r0[0]!, r0[1]!), ...at(h, m0[0]!, m0[1]!)], detail: 1 }); pen.shape(dn, w * 0.7, ink); pen.shape(up, w * 0.7, ink)
  }
  /* wing: small feathers like tiles, long ones folded back */
  const drawn = plumeS, wingS = drawn ? undefined : strokes.filter((s) => { const [u, v] = into(g, ...mid(s)); return !used.has(s) && (s.role === 'wing' || (s.role === '' && Math.max(s.box.w, s.box.h) > H * 0.5 && Math.abs(u) < 1.1 && v < 0.95 && v > -2.6)) }).sort((p, q) => q.box.w * q.box.h - p.box.w * p.box.h)[0]
  if (drawn || wingS || im > 0.15) {
    const lifted = wingS && into(g, ...mid(wingS))[1] < -0.75; let q = frame(g.x, g.y, g.ax, g.ay, g.rot); if (wingS) used.add(wingS)
    if (wingS && lifted) { const z = wingS.box, [rx, ry] = at(g, 0.2, -0.5); let d = 0, tx = rx, ty = ry - H; for (let k = 0; k < wingS.pts.length; k += 2) { const m = Math.hypot(wingS.pts[k]! - rx, wingS.pts[k + 1]! - ry); if (m > d) { d = m; tx = wingS.pts[k]!; ty = wingS.pts[k + 1]! } } q = frame((rx + tx) / 2, (ry + ty) / 2, -Math.hypot(tx - rx, ty - ry) * 0.5, Math.max(H * 0.5, Math.min(z.w, z.h) * 0.6) * (F > 0 ? 1 : -1), Math.atan2(ty - ry, tx - rx)) }
    else if (wingS) { const z = wingS.box; q = frame(z.x + z.w / 2, z.y + z.h / 2, (z.w / 2) * F, Math.max(z.h / 2, z.w * 0.2), 0) }
    if (drawn) { q = drawn.q; for (const s of drawn.ink) used.add(s) }
    const k0 = drawn ? 0.88 : wingS ? 1 : 0.74, wing = drawn?.p ?? blob(q, [0.82, -0.52, 0.94, -0.12, 0.6, 0.42, 0.0, 0.62, -0.7, 0.5, -1.5, 0.34, -1.1, -0.02, -0.5, -0.4, 0.2, -0.62].map((v, k) => (k % 2 ? v : v * k0)), 4), wp = e.part(), sweepTo: Flow = drawn ? { mode: 'angle', at: [drawn.to], force: 0.9 } : flow, lay = (p: Path[], color: RGB, z: Parameters<typeof fur>[3] = {}) => fur(e, p, color, { part: wp, bulge: 0.4, flow: sweepTo, detail: 0.75, ...z })
    lay([wing], shade(c, -0.03), { to: dark, grad: [...at(q, 0.6 * k0, -0.3), ...at(q, -1.1 * k0, 0.3)] }); pen.shape(wing, w * 0.9, ink)
    if (H > 13) {
      const quills = [-0.02, 0.17, 0.35].map((v) => { const l = sweep(q, [0.1 * k0, v - 0.05, -0.6 * k0, v * 0.86 + 0.04, -1.3 * k0, v * 0.42 + 0.2], 4); return drawn ? l.filter((_, k) => holds(wing, l[k - (k % 2)]!, l[k - (k % 2) + 1]!)) : l }).filter((l) => l.length > 11)
      if (quills.length) lay(quills.map((l) => turnRight(ribbon(l, (t) => H * 0.026 * (1.2 - 0.6 * t)))), mix(dark, ink, 0.4), { detail: 0.95 })
      const tiles: Path[] = []; for (let row = 0; row < 3; row++) for (let k = 0; k < 4; k++) { const u = (0.62 - row * 0.24 - k * 0.02) * k0, v = -0.36 + k * 0.23 + row * 0.02; if (!drawn || holds(wing, ...at(q, u - 0.1 * k0, v))) tiles.push(sweep(q, [u, v - 0.1, u - 0.15 * k0, v - 0.05, u - 0.19 * k0, v + 0.03, u - 0.14 * k0, v + 0.11, u, v + 0.13], 3)) }
      // drawn with a pencil's width: painted, they would run together to a patch
      for (const p of tiles) pen.own({ pts: p, press: weigh(p, swell), width: clamp(H * 0.034, 1.2, 4), color: mix(c, breast, 0.42), role: 'detail', object: i })
      if (!drawn || [-0.3, 0.1, 0.44].every((v) => holds(wing, ...at(q, 0.08 * k0, v)))) lay([turnRight(ribbon(sweep(q, [0.12 * k0, -0.3, 0.02 * k0, 0.1, 0.12 * k0, 0.46], 4), (t) => H * 0.045 * Math.sin(Math.PI * clamp(t, 0.05, 0.95))))], mix(breast, e.role('eyeWhite'), 0.5), { detail: 0.9 })
    }
  }
  /* as many eyes as were drawn */
  const eyeS = strokes.filter((s) => !used.has(s) && polar(...mid(s))[0] < 1.25 && (s.role === 'eye' || (s.role === '' && polar(...mid(s))[0] < 1.05 && Math.max(s.box.w, s.box.h) < R * 0.9 && (s.closed || Math.max(s.box.w, s.box.h) < R * 0.5)))).slice(0, 4); for (const s of eyeS) used.add(s)
  const looks = eyeS.length ? eyeS.map((s) => [...mid(s), clamp(Math.max(s.box.w, s.box.h) / 2, R * 0.17, R * 0.3)]) : P.eye && polar(P.eye[0]!, P.eye[1]!)[0] < 1.2 ? [[P.eye[0]!, P.eye[1]!, R * 0.17]] : im > 0.05 ? [[...at(h, 0.32, -0.2), R * 0.17]] : []
  for (const [ex, ey, er] of looks as [number, number, number][]) {
    if (R > 9) e.fill({ paths: [ellipse(ex, ey, er * 1.32, er * 1.26, 0, 16)], color: mix(breast, e.role('eyeWhite'), 0.6), mat: Material.object, detail: 1 })
    e.fill({ paths: [ellipse(ex, ey, Math.max(1.7, er), Math.max(1.7, er), 0, 14)], color: e.role('pupil'), mat: Material.object, bulge: 1, detail: 1 })
    if (er > 4) e.fill({ paths: [ellipse(ex - S * er * 0.32, ey - er * 0.36, er * 0.27, er * 0.24, 0, 8)], color: e.role('eyeWhite'), mat: Material.object, detail: 1 })
  }
  pen.draw(e, i)
  const done = new Set([...used].map((s) => s.mark)); e.trace(o, i, c, (s) => !done.has(s.mark), clamp(R * 0.08, 2.5, 6))
}
