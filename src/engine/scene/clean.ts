/**
 * Takes the shake out of a stroke and keeps what the visitor meant: a nearly straight line becomes straight, a ring
 * becomes round, corners stay corners, and the rest is combed smooth. Worked out once per finished mark.
 */
import { box, markPath } from '../shapes.ts'
import type { Box, Mark, Path, Primitive, RGB } from '../types.ts'
import { coils, fitOval, isQuad, isRound, isTri, measure, nearlyShut, type Geo } from './geom.ts'
import { washOf, type Wash } from './hatch.ts'

export interface Ink {
  mark: Mark
  geo: Geo
  pts: Path
  /** where the hand really went, point for point */
  raw: Path
  press: Float32Array
  closed: boolean
  thin: boolean
  prim: Primitive
  color: RGB
  neutral: boolean
  box: Box
  /** a scribble that may colour something in, seen as the ground it covers */
  wash?: Ink
  /** what a wash covers: its contours, holes included, and whether its runs lie side by side */
  covers?: Wash
}

/** Spacing of the cleaned points; short strokes get closer ones. */
const STEP = 6
/** So many points at most for all strokes of a drawing together: whatever is recognised and painted goes through them many times. */
const POINTS = 30_000
const lerp = (a: number, b: number, t: number) => a + (b - a) * t
/** 1 below a, 0 above b, smooth between: nothing about a stroke changes with a jump. */
const fade = (a: number, b: number, v: number) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return 1 - t * t * (3 - 2 * t) }

const SHAPES = new Set<Mark['t']>(['line', 'rect', 'ellipse', 'triangle', 'star'])
export const isShape = (m: Mark) => SHAPES.has(m.t)

export const rgb = (n: number): RGB => [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]
/** Black and near-black is the colour of someone who did not choose one. */
export const isNeutral = (c: RGB) => Math.max(...c) - Math.min(...c) < 0.12 && c[0] < 0.4

/** Tools that lay paint, and may draw a line all the same. */
export const BROAD = new Set<Mark['t']>(['brush', 'marker'])
const drawn = new WeakMap<Mark, Mark>()
/** The stroke of a broad tool, meant as a line. */
export function lineOf(m: Mark): Mark {
  let l = drawn.get(m)
  if (!l) drawn.set(m, (l = { ...m, t: 'pencil' }))
  return l
}

const known = new WeakMap<Mark, { ink: Ink; n: number }>(), sizes = new WeakMap<Mark, number>()

/** How many points a finished mark gets by itself. */
function pointsOf(m: Mark): number {
  let n = sizes.get(m)
  if (n === undefined) {
    const { pts, closed } = markPath(m), L = wayRound(pts, closed)
    sizes.set(m, (n = Math.round(L / (isShape(m) ? STEP : Math.min(STEP, Math.max(1.5, L / 14)))) + 1))
  }
  return n
}

/**
 * The most points that one stroke of this drawing may have. Only a drawing full of long scribbles gets that far, and then it is the
 * scribbles that are read in longer steps, not the small things beside them. It goes down by fifths, so little is read twice while a drawing grows.
 */
export function most(marks: readonly Mark[]): number {
  const all = marks.map(pointsOf)
  let n = POINTS
  while (n > 16 && all.reduce((s, k) => s + Math.min(n, k), 0) > POINTS) n = Math.floor(n * 0.8)
  return n
}

/** A finished mark, cleaned. Marks keep their identity while they do not change, so this is worked out once. */
export function inkOf(m: Mark, limit = Infinity): Ink {
  const n = Math.min(limit, pointsOf(m)), k = known.get(m)
  if (k?.n === n) return k.ink
  const ink = clean(m, false, limit), w = ink.thin && !isShape(m) ? washOf(m) : null
  if (w) ink.wash = painted(ink, w)
  known.set(m, { ink, n })
  return ink
}

/** The same scribble as paint. */
function painted(k: Ink, w: Wash): Ink {
  const p = w.paths[0]!, pts = Float32Array.from([...p, p[0]!, p[1]!])
  return { ...k, geo: measure(every(pts, 0), every(pts, 1)), pts, raw: pts, press: new Float32Array(pts.length / 2).fill(1), closed: true, thin: false, prim: { type: 'free' }, box: box(pts), covers: w }
}

/** A stroke still under the pen: only steadied, never closed or straightened, and never remembered. */
export const inkOfLive = (m: Mark): Ink => clean(m, true, POINTS)

function clean(m: Mark, live: boolean, limit: number): Ink {
  const c = rgb(m.c), base = { mark: m, color: c, neutral: isNeutral(c) }
  if (isShape(m)) {
    // drawn with a ruler: only spaced evenly, corners and all
    const p = markPath(m), pts = spaced(p.pts, p.closed, limit), x = every(pts, 0), y = every(pts, 1), geo = measure(x, y)
    if (m.t === 'line' || !p.closed) return { ...base, geo, pts, raw: pts, press: new Float32Array(x.length).fill(1), closed: false, thin: thin(m, geo), prim: { type: 'line', x0: x[0]!, y0: y[0]!, x1: x[x.length - 1]!, y1: y[y.length - 1]! }, box: box(pts) }
    const b = box(pts), prim: Primitive = m.t === 'ellipse' ? { type: 'ellipse', cx: b.x + b.w / 2, cy: b.y + b.h / 2, rx: b.w / 2, ry: b.h / 2, rot: 0 } : m.t === 'star' ? { type: 'star' } : { type: 'polygon', corners: p.pts }
    return { ...base, geo, pts, raw: pts, press: new Float32Array(x.length).fill(1), closed: true, thin: thin(m, geo), prim, box: b }
  }
  const S = sample(m, limit), geo = measure(S.x, S.y)
  if (S.L < 3 || geo.diag < 2.5) return dot(m, base, geo)
  let { x, y, q } = S
  const closed = !live && (geo.closed || nearlyShut(geo)) && m.t !== 'eraser' && geo.diag > 7 && !coils(geo)
  let own = x.length
  if (closed) ({ x, y, q, own } = shut(x, y, q, geo))
  const n = x.length, X = Float64Array.from(x), Y = Float64Array.from(y)
  let prim: Primitive = { type: 'free' }
  if (live) comb(X, Y, 0, n - 1, 2)
  else {
    const oval = closed && isRound(geo) && geo.corners.length < 3 ? fitOval(geo.x, geo.y, geo.i0, geo.i1) : null
    if (oval && oval.rms < 0.09) prim = round(X, Y, oval, fade(0.96, 0.935, geo.solid))
    else prim = shape(X, Y, geo, closed, own, [x, y, q])
  }
  const pts = new Float32Array(n * 2), raw = new Float32Array(n * 2), press = new Float32Array(n)
  for (let i = 0; i < n; i++) { pts[i * 2] = X[i]!; pts[i * 2 + 1] = Y[i]!; raw[i * 2] = x[i]!; raw[i * 2 + 1] = y[i]!; press[i] = Math.min(1, 0.3 + 1.4 * q[i]!) }
  if (closed) { pts[n * 2 - 2] = pts[0]!; pts[n * 2 - 1] = pts[1]! }
  return { ...base, geo, pts, raw, press, closed, thin: thin(m, geo), prim, box: box(pts) }
}

const every = (p: ArrayLike<number>, k: number) => Float64Array.from({ length: p.length / 2 }, (_, i) => p[i * 2 + k]!)

const wayRound = (p: Path, closed: boolean) => { let L = 0; for (let n = p.length / 2, i = closed ? 0 : 1; i < n; i++) { const j = (i || n) - 1; L += Math.hypot(p[i * 2]! - p[j * 2]!, p[i * 2 + 1]! - p[j * 2 + 1]!) } return L }

/** Even spacing that keeps every corner; closed outlines end where they began. */
function spaced(p: Path, closed: boolean, limit: number): Path {
  const out: number[] = [], n = p.length / 2, step = Math.max(STEP, wayRound(p, closed) / limit)
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const j = (i + 1) % n, x = p[i * 2]!, y = p[i * 2 + 1]!, dx = p[j * 2]! - x, dy = p[j * 2 + 1]! - y, k = Math.max(1, Math.round(Math.hypot(dx, dy) / step))
    for (let s = 0; s < k; s++) out.push(x + (dx * s) / k, y + (dy * s) / k)
  }
  const e = closed ? 0 : n - 1
  out.push(p[e * 2]!, p[e * 2 + 1]!)
  return Float32Array.from(out)
}

interface Sampled { x: Float64Array; y: Float64Array; q: Float64Array; L: number }

/** Evenly spaced points with their pressure. */
function sample(m: Mark, limit: number): Sampled {
  const p = m.p, k = Math.floor(p.length / 3)
  let L = 0
  for (let i = 1; i < k; i++) L += Math.hypot(p[i * 3]! - p[i * 3 - 3]!, p[i * 3 + 1]! - p[i * 3 - 2]!)
  const n = Math.min(limit, Math.max(2, Math.round(L / Math.min(STEP, Math.max(1.5, L / 14))) + 1)), x = new Float64Array(n), y = new Float64Array(n), q = new Float64Array(n), gap = L / (n - 1)
  x[0] = p[0]!; y[0] = p[1]!; q[0] = p[2] ?? 0.5
  let at = 1, acc = 0
  for (let i = 1; i < k && at < n; i++) {
    const a = i * 3 - 3, b = i * 3, dx = p[b]! - p[a]!, dy = p[b + 1]! - p[a + 1]!, d = Math.hypot(dx, dy)
    if (d === 0) continue
    while (at < n && acc + d >= at * gap - 1e-9) { const t = (at * gap - acc) / d; x[at] = p[a]! + dx * t; y[at] = p[a + 1]! + dy * t; q[at] = lerp(p[a + 2]!, p[b + 2]!, t); at++ }
    acc += d
  }
  for (; at < n; at++) { x[at] = p[k * 3 - 3]!; y[at] = p[k * 3 - 2]!; q[at] = p[k * 3 - 1]! }
  return { x, y, q, L }
}

function dot(m: Mark, base: Pick<Ink, 'mark' | 'color' | 'neutral'>, geo: Geo): Ink {
  const k = Math.floor(m.p.length / 3), x = k ? m.p[k * 3 - 3]! : 0, y = k ? m.p[k * 3 - 2]! : 0, pts = Float32Array.from([x - 0.6, y, x, y, x + 0.6, y]), r = m.s / 2
  return { ...base, geo, pts, raw: pts, press: new Float32Array(3).fill(1), closed: false, thin: m.s < 40 && m.t !== 'spray' && m.t !== 'eraser' && m.t !== 'fill', prim: { type: 'dot', x, y }, box: { x: x - r, y: y - r, w: m.s, h: m.s } }
}

/** Is it a line, or an area of paint? Pencils, pens and rulers draw lines, however thick. Wide brushes make areas, and so does going over the same place again and again. */
function thin(m: Mark, g: Geo): boolean {
  if (m.t === 'spray' || m.t === 'eraser' || m.t === 'fill') return false
  if (m.s < 15 || !BROAD.has(m.t)) return true
  return m.s <= 40 && m.s < 0.12 * g.diag && (g.len * m.s) / Math.max(1, (g.w + m.s) * (g.h + m.s)) < 0.4
}

/**
 * Drop what shot past the meeting point and bring the two ends together. A small opening is leaned shut. What is left of a wide one
 * (the open foot of a trunk, a line that ran back into itself) is closed straight across: leaning that far would bend the whole drawing.
 */
function shut(x: Float64Array, y: Float64Array, q: Float64Array, g: Geo) {
  const N = x.length - 1, a = Math.round((g.i0 / (g.n - 1)) * N), b = Math.round((g.i1 / (g.n - 1)) * N), own = b - a + 1
  const dx = x[a]! - x[b]!, dy = y[a]! - y[b]!, gap = Math.hypot(dx, dy), lean = Math.min(1, (0.05 * g.diag) / Math.max(1e-6, gap)), more = Math.round((gap * (1 - lean) * N) / Math.max(1e-6, g.len)), n = own + more
  const X = new Float64Array(n), Y = new Float64Array(n), Q = new Float64Array(n)
  for (let i = 0; i < own; i++) { const t = (i / (own - 1) - 0.5) * lean; X[i] = x[a + i]! + dx * t; Y[i] = y[a + i]! + dy * t; Q[i] = q[a + i]! }
  for (let k = 1; k <= more; k++) { const t = k / more; X[own - 1 + k] = lerp(X[own - 1]!, X[0]!, t); Y[own - 1 + k] = lerp(Y[own - 1]!, Y[0]!, t); Q[own - 1 + k] = lerp(Q[own - 1]!, Q[0]!, t) }
  return { x: X, y: Y, q: Q, own }
}

/** `passes` rounds of smoothing between two samples that stay put. Half of what is lost is put back, so curves do not shrink. */
function comb(X: Float64Array, Y: Float64Array, a: number, b: number, passes: number) {
  if (b - a < 2 || passes <= 0) return
  for (const P of [X, Y]) {
    const src = P.slice(a, b + 1), low = blur(src, passes), rest = src.map((v, i) => v - low[i]!), back = blur(rest, passes)
    for (let i = 1; i < b - a; i++) P[a + i] = low[i]! + back[i]!
  }
}
function blur(p: Float64Array, passes: number): Float64Array {
  let a = Float64Array.from(p), b = Float64Array.from(p)
  const e = p.length - 1
  for (let k = passes; k > 0; k--) {
    const w = 0.25 * Math.min(1, k)
    for (let i = 1; i < e; i++) b[i] = a[i]! * (1 - 2 * w) + (a[i - 1]! + a[i + 1]!) * w
    ;[a, b] = [b, a]
  }
  return a
}

/** Pull a ring onto its best ellipse, and an ellipse that is nearly a circle toward the circle. The dents of one that is not `whole` are meant, and stay. */
function round(X: Float64Array, Y: Float64Array, o: { cx: number; cy: number; rx: number; ry: number; rot: number }, whole: number): Primitive {
  const r = (o.rx + o.ry) / 2, k = 0.75 * fade(0.06, 0.2, Math.abs(o.rx - o.ry) / r), rx = lerp(o.rx, r, k), ry = lerp(o.ry, r, k), c = Math.cos(o.rot), s = Math.sin(o.rot)
  for (let i = 0; i < X.length; i++) {
    const dx = X[i]! - o.cx, dy = Y[i]! - o.cy, u = dx * c + dy * s, v = dy * c - dx * s, h = Math.hypot(u / o.rx, v / o.ry) || 1, a = (u / o.rx / h) * rx, b = (v / o.ry / h) * ry
    X[i] = lerp(X[i]!, o.cx + a * c - b * s, 0.88 * whole)
    Y[i] = lerp(Y[i]!, o.cy + a * s + b * c, 0.88 * whole)
  }
  comb(X, Y, 0, X.length - 1, 1 + 3 * (1 - whole))
  return { type: 'ellipse', cx: o.cx, cy: o.cy, rx, ry, rot: o.rot }
}

/** Corners stay, the stretches between them are straightened if they nearly are, and smoothed if not. What was `drawn` keeps step: point for point it belongs to the tidied line. */
function shape(X: Float64Array, Y: Float64Array, g: Geo, closed: boolean, own: number, drawn: Float64Array[]): Primitive {
  const n = X.length, at = (i: number) => (closed ? Math.round(((i - g.i0) / (g.i1 - g.i0)) * (own - 1)) : Math.round((i / (g.n - 1)) * (n - 1)))
  const poly = closed ? (isTri(g) && g.solid > 0.86 ? g.tri : isQuad(g) && g.solid > 0.86 ? g.quad : null) : null
  let v = [...new Set((poly ?? g.corners).map(at).filter((i) => i >= 0 && i < n))].sort((a, b) => a - b)
  // begin a loop at a corner, so that its seam is not a corner too many
  if (closed && v.length) {
    const turn = v[0]!
    if (turn) for (const P of [X, Y, ...drawn]) { const q = Float64Array.from(P); for (let i = 0; i < n - 1; i++) P[i] = q[(i + turn) % (n - 1)]!; P[n - 1] = P[0]! }
    v = v.map((i) => i - turn)
    v.push(n - 1)
  } else v = [0, ...v.filter((i) => i > 1 && i < n - 2), n - 1]
  const passes = Math.min(5, (0.026 * g.diag) ** 2 / 18)
  if (closed && !poly && v.length === 2 && v[0] === 0 && !g.corners.length) {
    // no corner at all: smooth right across the seam
    const m = Math.min(n - 1, 12), W = (P: Float64Array) => { const q = new Float64Array(n + 2 * m); for (let i = 0; i < q.length; i++) q[i] = P[(i - m + 2 * (n - 1)) % (n - 1)]!; return q }
    const A = W(X), B = W(Y)
    comb(A, B, 0, A.length - 1, passes)
    for (let i = 0; i < n; i++) { X[i] = A[i + m]!; Y[i] = B[i + m]! }
    return { type: 'free' }
  }
  const cx = v.map((i) => X[i]!), cy = v.map((i) => Y[i]!), K = v.length, straight: number[] = []
  for (let k = 0; k + 1 < K; k++) {
    const a = v[k]!, b = v[k + 1]!, dx = X[b]! - X[a]!, dy = Y[b]! - Y[a]!, c = Math.hypot(dx, dy) || 1e-6
    let bow = 0
    // a petal comes back to its only corner: there is no side to measure from, just that one point
    const loop = c < 0.02 * g.diag
    for (let i = a + 1; i < b; i++) bow = Math.max(bow, loop ? Math.hypot(X[i]! - X[a]!, Y[i]! - Y[a]!) : Math.abs((X[i]! - X[a]!) * dy - (Y[i]! - Y[a]!) * dx) / c)
    // a small share of a long line can still be a hill somebody meant: a shaky hand strays only so far
    straight.push(0.88 * fade(0.04, 0.085, bow / c) * fade(10 + c * 0.006, 22 + c * 0.012, bow))
    comb(X, Y, a, b, passes)
  }
  // sides that are nearly level or upright were meant to be
  const mx = cx.slice(), my = cy.slice()
  for (let k = 0; k + 1 < K; k++) {
    if (straight[k]! < 0.5) continue
    const j = k + 1, dx = Math.abs(mx[j]! - mx[k]!), dy = Math.abs(my[j]! - my[k]!), a = Math.atan2(Math.min(dx, dy), Math.max(dx, dy)), w = 0.36 * fade(0.06, 0.13, a), P = dx > dy ? my : mx, d = P[j]! - P[k]!
    P[k]! += d * w
    P[j]! -= d * w
  }
  if (closed && K > 2) { const x = (mx[0]! + mx[K - 1]!) / 2, y = (my[0]! + my[K - 1]!) / 2; mx[0] = mx[K - 1] = x; my[0] = my[K - 1] = y }
  for (let k = 0; k + 1 < K; k++) {
    const a = v[k]!, b = v[k + 1]!, w = straight[k]!
    for (let i = a; i <= b; i++) {
      if (i === b && k + 2 < K) continue // the next side moves the corner
      const t = (i - a) / Math.max(1, b - a), x = lerp(X[i]!, lerp(cx[k]!, cx[k + 1]!, t), w), y = lerp(Y[i]!, lerp(cy[k]!, cy[k + 1]!, t), w)
      X[i] = x + lerp(mx[k]! - cx[k]!, mx[k + 1]! - cx[k + 1]!, t)
      Y[i] = y + lerp(my[k]! - cy[k]!, my[k + 1]! - cy[k + 1]!, t)
    }
  }
  if (straight.every((w) => w > 0.5)) {
    if (K === 2) return { type: 'line', x0: mx[0]!, y0: my[0]!, x1: mx[1]!, y1: my[1]! }
    if (closed) return { type: 'polygon', corners: Float32Array.from(mx.slice(0, -1).flatMap((x, i) => [x, my[i]!])) }
  }
  return g.len > 5.5 * g.diag ? { type: 'scribble' } : { type: 'free' }
}
