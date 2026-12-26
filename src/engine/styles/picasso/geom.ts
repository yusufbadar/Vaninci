/**
 * Polygons a painter can cut. A shape is a flat list x0,y0,x1,y1,... that does not repeat its first point.
 * Everything here terminates on any input: scribbles cross themselves, marks shrink to a dot, pens stutter.
 */
import { type Poly, area, bounds, clamp, CORNERS, every, few, length, lerp, simplify, size, tidy } from '../../objects/poly.ts'

export { type Bounds, type Poly, area, bounds, clamp, few, hull, inside, key, length, lerp, loops, outline, resample, simplify, size, tidy, walked } from '../../objects/poly.ts'
/** The long axis of a shape: centre, angle, and how far it reaches along and across. */
export interface Axis { cx: number; cy: number; a: number; l: number; w: number }

export const TAU = Math.PI * 2, DEG = Math.PI / 180
export const smooth = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t) }

/* ------------------------------------------------------------------ chance */

/** 0..1 for question `n` about the thing with this key. */
export const chance = (k: number, n: number): number => {
  let t = (k + Math.imul(n + 1, 0x6d2b79f5)) >>> 0
  t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}
export const between = (k: number, n: number, a: number, b: number) => a + (b - a) * chance(k, n)
export const choose = <T>(k: number, n: number, of: readonly T[]): T => of[Math.min(of.length - 1, Math.floor(chance(k, n) * of.length))]!

/* ------------------------------------------------------------------ measuring */

/** Middle of the area, or of the points when there is no area to speak of. */
export function centre(p: ArrayLike<number>): [number, number] {
  let a = 0, x = 0, y = 0, sx = 0, sy = 0
  const n = p.length
  for (let i = 0, j = n - 2; i < n; j = i, i += 2) {
    const c = p[j]! * p[i + 1]! - p[i]! * p[j + 1]!
    a += c; x += (p[j]! + p[i]!) * c; y += (p[j + 1]! + p[i + 1]!) * c; sx += p[i]!; sy += p[i + 1]!
  }
  return Math.abs(a) > 1e-3 ? [x / (3 * a), y / (3 * a)] : [sx / (n / 2 || 1), sy / (n / 2 || 1)]
}

/** Which way a shape lies. Twelve directions are tried; the tightest box wins. */
export function axis(p: ArrayLike<number>): Axis {
  let best: Axis = { cx: 0, cy: 0, a: 0, l: 0, w: 0 }, least = Infinity
  for (let k = 0; k < 12; k++) {
    const a = (k * Math.PI) / 12, c = Math.cos(a), s = Math.sin(a)
    let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity
    for (let i = 0; i < p.length; i += 2) { const u = p[i]! * c + p[i + 1]! * s, v = p[i + 1]! * c - p[i]! * s; if (u < u0) u0 = u; if (u > u1) u1 = u; if (v < v0) v0 = v; if (v > v1) v1 = v }
    const l = u1 - u0, w = v1 - v0
    if (l * w >= least) continue
    least = l * w
    const u = (u0 + u1) / 2, v = (v0 + v1) / 2
    best = { cx: u * c - v * s, cy: u * s + v * c, a: l >= w ? a : a + Math.PI / 2, l: Math.max(l, w), w: Math.min(l, w) }
  }
  return best
}

/* ------------------------------------------------------------------ making */

export const box = (x: number, y: number, w: number, h: number): Poly => [x, y, x + w, y, x + w, y + h, x, y + h]
export const BOARD: Poly = box(-40, -40, 1080, 880)

/** Points round an oval; enough of them that no corner shows at 2600 px. */
export function oval(cx: number, cy: number, rx: number, ry = rx, turn = 0, n = Math.round(clamp(9 * Math.sqrt(Math.max(rx, ry)) * 0.55, 10, 72))): Poly {
  const out: Poly = [], c = Math.cos(turn), s = Math.sin(turn)
  for (let i = 0; i < n; i++) { const a = (i / n) * TAU, x = Math.cos(a) * rx, y = Math.sin(a) * ry; out.push(cx + x * c - y * s, cy + x * s + y * c) }
  return out
}

/** Catmull-Rom through points. Points listed in `sharp` keep their corner. */
export function curve(p: ArrayLike<number>, closed = false, per = 6, sharp?: ReadonlySet<number>): Poly {
  const n = p.length >> 1, out: Poly = []
  if (n < 3) return Array.from(p)
  const at = (i: number) => (closed ? ((i % n) + n) % n : clamp(i, 0, n - 1)) * 2
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const b = at(i), c = at(i + 1), a = sharp?.has(b / 2) ? b : at(i - 1), d = sharp?.has(c / 2) ? c : at(i + 2)
    const steps = Math.max(1, Math.min(per, Math.ceil(Math.hypot(p[c]! - p[b]!, p[c + 1]! - p[b + 1]!) / 3)))
    for (let j = 0; j < steps; j++) {
      const t = j / steps, t2 = t * t, t3 = t2 * t
      for (let k = 0; k < 2; k++) { const w = p[a + k]!, x = p[b + k]!, y = p[c + k]!, z = p[d + k]!; out.push(0.5 * (2 * x + (y - w) * t + (2 * w - 5 * x + 4 * y - z) * t2 + (3 * x - w - 3 * y + z) * t3)) }
    }
  }
  if (!closed) out.push(p[n * 2 - 2]!, p[n * 2 - 1]!)
  return out
}

/** A leaf: pointed at both ends, `belly` 0..1 says where it is widest. */
export function leaf(x0: number, y0: number, x1: number, y1: number, w: number, belly = 0.5, n = 9): Poly {
  const dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l, out: Poly = []
  const at = (t: number) => Math.sin(Math.PI * Math.pow(t, Math.log(0.5) / Math.log(clamp(belly, 0.15, 0.85)))) * w * 0.5
  for (let i = 0; i < n; i++) { const t = i / n, o = at(t); out.push(x0 + dx * t + nx * o, y0 + dy * t + ny * o) }
  for (let i = n; i > 0; i--) { const t = i / n, o = -at(t); out.push(x0 + dx * t + nx * o, y0 + dy * t + ny * o) }
  return out
}

/** A band along a line, as wide as `w(t)` says at t = 0..1. */
export function band(p: ArrayLike<number>, w: number | ((t: number) => number)): Poly {
  const n = p.length >> 1, o: Poly = new Array(n * 4)
  for (let i = 0; i < n; i++) {
    const a = Math.max(0, i - 1) * 2, b = Math.min(n - 1, i + 1) * 2, dx = p[b]! - p[a]!, dy = p[b + 1]! - p[a + 1]!, m = Math.hypot(dx, dy) || 1
    const h = (typeof w === 'number' ? w : w(n > 1 ? i / (n - 1) : 0)) / 2, x = p[i * 2]!, y = p[i * 2 + 1]!
    // one side forward, the other back from the end
    const f = i * 2, z = n * 4 - 2 - f
    o[f] = x - (dy / m) * h; o[f + 1] = y + (dx / m) * h
    o[z] = x + (dy / m) * h; o[z + 1] = y - (dx / m) * h
  }
  return o
}

export const moved = (p: ArrayLike<number>, dx: number, dy: number): Poly => { const o: Poly = new Array(p.length); for (let i = 0; i < p.length; i += 2) { o[i] = p[i]! + dx; o[i + 1] = p[i + 1]! + dy } return o }
export const scaled = (p: ArrayLike<number>, cx: number, cy: number, kx: number, ky = kx): Poly => { const o: Poly = new Array(p.length); for (let i = 0; i < p.length; i += 2) { o[i] = cx + (p[i]! - cx) * kx; o[i + 1] = cy + (p[i + 1]! - cy) * ky } return o }
export const turned = (p: ArrayLike<number>, cx: number, cy: number, a: number): Poly => { const o: Poly = new Array(p.length), c = Math.cos(a), s = Math.sin(a); for (let i = 0; i < p.length; i += 2) { const x = p[i]! - cx, y = p[i + 1]! - cy; o[i] = cx + x * c - y * s; o[i + 1] = cy + x * s + y * c } return o }
export function flipped(p: ArrayLike<number>): Poly { const n = p.length, o: Poly = new Array(n); for (let i = 0; i < n; i += 2) { o[i] = p[n - 2 - i]!; o[i + 1] = p[n - 1 - i]! } return o }

/* ------------------------------------------------------------------ simplifying */

/**
 * Half of an outline becomes straight chords, the other half stays round (research: all chords looks low-poly,
 * all curves looks like clip art). The key decides which stretches; corners stay where the visitor put them.
 */
export function chorded(p: ArrayLike<number>, k: number, share = 0.5, slack = 0.05): Poly {
  const n = p.length >> 1
  if (n < 8) return Array.from(p)
  const b = bounds(p), eps = Math.max(1.5, Math.sqrt(b.w * b.h) * slack), coarse = simplify(p, eps, true), m = coarse.length >> 1
  if (m < 4) return Array.from(p)
  // walk the fine outline between consecutive coarse corners
  const index: number[] = []
  let from = 0
  for (let c = 0; c < m; c++) { for (let i = from; i < n; i++) if (p[i * 2] === coarse[c * 2] && p[i * 2 + 1] === coarse[c * 2 + 1]) { index.push(i); from = i + 1; break } }
  if (index.length !== m) return Array.from(p)
  const out: Poly = []
  for (let c = 0; c < m; c++) {
    const a = index[c]!, z = c + 1 < m ? index[c + 1]! : index[0]! + n
    out.push(p[a * 2]!, p[a * 2 + 1]!)
    if (chance(k, 40 + (c % 7)) < share) continue
    for (let i = a + 1; i < z; i++) out.push(p[(i % n) * 2]!, p[(i % n) * 2 + 1]!)
  }
  return out
}

/* ------------------------------------------------------------------ cutting */

/**
 * Cut a shape along the line through (x, y) in direction (dx, dy). Returns the pieces on its left and on its right.
 * Works on hollow and bent shapes too: every crossing is paired with its neighbour along the line, so pieces come
 * apart cleanly instead of being joined by threads.
 */
export const split = (p: ArrayLike<number>, x: number, y: number, dx: number, dy: number): [Poly[], Poly[]] => {
  const at = sides(p, x, y, dx, dy)
  if (at) return at < 0 ? [[Array.from(p)], []] : [[], [Array.from(p)]]
  return [pieces(p, x, y, dx, dy, false), pieces(p, x, y, dx, dy, true)]
}

/** how far each point of the shape that is being cut lies from the line; grows with the need */
let off = new Float64Array(256)
/** Measure that. 1: the whole shape lies to the right, -1: to the left, 0: the line runs through it. */
function sides(p: ArrayLike<number>, x: number, y: number, dx: number, dy: number): number {
  const n = p.length >> 1, m = Math.hypot(dx, dy) || 1, nx = -dy / m, ny = dx / m
  if (off.length < n) off = new Float64Array(n * 2)
  const d = off
  let pos = false, neg = false
  for (let i = 0; i < n; i++) {
    let v = (p[i * 2]! - x) * nx + (p[i * 2 + 1]! - y) * ny
    if (Math.abs(v) < 1e-4) v = 1e-4 // a point on the line belongs to one side, so crossings always come in pairs
    d[i] = v
    if (v > 0) pos = true; else neg = true
  }
  return pos ? (neg ? 0 : 1) : neg ? -1 : 1
}
/** The pieces on one side, once `sides` has said that there are some. */
function pieces(p: ArrayLike<number>, x: number, y: number, dx: number, dy: number, want: boolean): Poly[] {
  const n = p.length >> 1, d = off
  // where the outline crosses the line: after which point, at what place, how far along
  const after: number[] = [], at: number[] = [], cx: number[] = [], cy: number[] = []
  let first = 0
  while (d[first]! > 0 === d[(first + n - 1) % n]! > 0) first++
  for (let s = 0, i = first; s < n; s++) {
    const j = i + 1 < n ? i + 1 : 0
    if (d[i]! > 0 !== d[j]! > 0) {
      const t = d[i]! / (d[i]! - d[j]!), qx = lerp(p[i * 2]!, p[j * 2]!, t), qy = lerp(p[i * 2 + 1]!, p[j * 2 + 1]!, t)
      after.push(s); at.push((qx - x) * dx + (qy - y) * dy); cx.push(qx); cy.push(qy)
    }
    i = j
  }
  // a chain of points runs from each crossing to the next, on the right and on the left by turns; after it comes the chain that starts at the mate of its end
  const c = at.length, mate = c === 2 ? PAIR : new Int32Array(c), begun = d[first]! > 0
  if (c > 2) { const order = at.map((_, i) => i).sort((a, b) => at[a]! - at[b]!); for (let i = 0; i + 1 < c; i += 2) { mate[order[i]!] = order[i + 1]!; mate[order[i + 1]!] = order[i]! } }
  const used = new Uint8Array(c), out: Poly[] = []
  for (let s = begun === want ? 0 : 1; s < c; s += 2) {
    if (used[s]) continue
    const piece: Poly = []
    for (let i = s, guard = 0; !used[i] && guard <= c; guard++) {
      used[i] = 1
      const start = i ? i - 1 : c - 1
      add(piece, cx[start]!, cy[start]!)
      for (let q = i ? after[i - 1]! + 1 : 0; q <= after[i]!; q++) { const v = ((first + q) % n) * 2; add(piece, p[v]!, p[v + 1]!) }
      add(piece, cx[i]!, cy[i]!)
      const next = (mate[i]! + 1) % c
      if ((next ^ s) & 1) break
      i = next
    }
    // (as `tidy` closes a ring)
    while (piece.length > 2 && Math.abs(piece[0]! - piece[piece.length - 2]!) + Math.abs(piece[1]! - piece[piece.length - 1]!) < STUTTER) piece.length -= 2
    if (piece.length >= 6 && size(piece) > 0.5) out.push(piece)
  }
  return out
}
const PAIR = Int32Array.of(1, 0), STUTTER = 0.05
/** One more point, unless it is no number or the last one again. */
function add(to: Poly, x: number, y: number) {
  const n = to.length
  if (!Number.isFinite(x) || !Number.isFinite(y) || (n && Math.abs(x - to[n - 2]!) + Math.abs(y - to[n - 1]!) < STUTTER)) return
  to.push(x, y)
}
/** One side of a cut; a shape that is not touched comes back as it is. */
function half(p: Poly, x: number, y: number, dx: number, dy: number, right: boolean): Poly[] {
  const at = sides(p, x, y, dx, dy)
  return at ? (at > 0 === right ? [p] : []) : pieces(p, x, y, dx, dy, right)
}

/** The part of a shape on the right-hand side (y down: clockwise side) of a line. */
export const right = (p: ArrayLike<number>, x: number, y: number, dx: number, dy: number): Poly[] => half(Array.from(p), x, y, dx, dy, true)
export const left = (p: ArrayLike<number>, x: number, y: number, dx: number, dy: number): Poly[] => half(Array.from(p), x, y, dx, dy, false)

/** What a cut leaves on the side where (tx, ty) lies. */
export const toward = (p: ArrayLike<number>, x: number, y: number, dx: number, dy: number, tx: number, ty: number): Poly[] => half(Array.from(p), x, y, dx, dy, (ty - y) * dx - (tx - x) * dy > 0)

/** The part of any shape that lies inside a convex one. */
export function within(p: ArrayLike<number>, convex: ArrayLike<number>): Poly[] {
  const a = bounds(p), b = bounds(convex)
  if (a.x1 < b.x0 || b.x1 < a.x0 || a.y1 < b.y0 || b.y1 < a.y0) return []
  const n = convex.length, turn = area(convex) > 0
  let out: Poly[] = [Array.from(p)]
  for (let i = 0; i < n && out.length; i += 2) {
    const x = convex[i]!, y = convex[i + 1]!, dx = convex[(i + 2) % n]! - x, dy = convex[(i + 3) % n]! - y
    if (Math.abs(dx) + Math.abs(dy) < 1e-6) continue
    out = out.length === 1 ? half(out[0]!, x, y, dx, dy, turn) : out.flatMap((q) => half(q, x, y, dx, dy, turn))
  }
  return out
}

/** Where a line crosses an outline, as distances along it from (x, y) in units of (dx, dy). */
export function crossings(p: ArrayLike<number>, x: number, y: number, dx: number, dy: number): number[] {
  const out: number[] = []
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
    const ex = p[i]! - p[j]!, ey = p[i + 1]! - p[j + 1]!, den = dx * ey - dy * ex
    if (Math.abs(den) < 1e-9) continue
    const px = p[j]! - x, py = p[j + 1]! - y, u = (px * dy - py * dx) / den
    if (u >= 0 && u < 1) out.push((px * ey - py * ex) / den)
  }
  return out.sort((a, b) => a - b)
}

/** Where segment a-b meets segment c-d, as the share of the way along a-b and along c-d; null when they miss. */
function meet(ax: number, ay: number, bx: number, by: number, cx: number, cy: number, dx: number, dy: number): [number, number] | null {
  const rx = bx - ax, ry = by - ay, sx = dx - cx, sy = dy - cy, den = rx * sy - ry * sx
  if (Math.abs(den) < 1e-9) return null
  const t = ((cx - ax) * sy - (cy - ay) * sx) / den, u = ((cx - ax) * ry - (cy - ay) * rx) / den
  return t >= 0 && t <= 1 && u >= 0 && u < 1 ? [t, u] : null
}

/**
 * Cut a shape along a drawn line instead of a ruler: a profile through a face, a branch through a crown.
 * The line should start and end outside. Returns the part on its left and the part on its right, or null when
 * the line does not cross the shape. Where the line bulges out of the shape, so do the pieces: a nose may do that.
 */
export function splitAlong(p: ArrayLike<number>, line: ArrayLike<number>): [Poly, Poly] | null {
  const n = p.length >> 1, m = line.length >> 1
  type Hit = [on: number, edge: number, share: number, x: number, y: number]
  let a: Hit | null = null, b: Hit | null = null
  for (let i = 0; i < m - 1; i++) for (let j = 0; j < n; j++) {
    const k = (j + 1) % n, h = meet(line[i * 2]!, line[i * 2 + 1]!, line[i * 2 + 2]!, line[i * 2 + 3]!, p[j * 2]!, p[j * 2 + 1]!, p[k * 2]!, p[k * 2 + 1]!)
    if (!h) continue
    const at: Hit = [i + h[0], j, h[1], lerp(line[i * 2]!, line[i * 2 + 2]!, h[0]), lerp(line[i * 2 + 1]!, line[i * 2 + 3]!, h[0])]
    if (!a || at[0] < a[0]) a = at
    if (!b || at[0] > b[0]) b = at
  }
  if (!a || !b || b[0] - a[0] < 1e-6) return null
  const mid: Poly = [a[3], a[4]]
  for (let i = Math.floor(a[0]) + 1; i <= Math.floor(b[0]) && i < m; i++) mid.push(line[i * 2]!, line[i * 2 + 1]!)
  mid.push(b[3], b[4])
  // the outline from one crossing round to the other
  const arc = (s: number, su: number, e: number, eu: number): Poly => {
    const o: Poly = []
    let count = (e - s + n) % n
    if (count === 0 && eu < su) count = n
    for (let i = 1; i <= count; i++) { const v = ((s + i) % n) * 2; o.push(p[v]!, p[v + 1]!) }
    return o
  }
  const one = tidy([...mid, ...arc(b[1], b[2], a[1], a[2])]), two = tidy([...flipped(mid), ...arc(a[1], a[2], b[1], b[2])])
  if (one.length < 6 || two.length < 6) return null
  // y runs down: a piece that keeps the line on its right goes round the other way
  return area(one) < 0 ? [one, two] : [two, one]
}

/** A line running beside another, `d` units to its right. */
export function beside(p: ArrayLike<number>, d: number | ((t: number) => number)): Poly {
  const n = p.length >> 1, out: Poly = []
  for (let i = 0; i < n; i++) {
    const a = Math.max(0, i - 1) * 2, b = Math.min(n - 1, i + 1) * 2, dx = p[b]! - p[a]!, dy = p[b + 1]! - p[a + 1]!, m = Math.hypot(dx, dy) || 1, v = typeof d === 'number' ? d : d(n > 1 ? i / (n - 1) : 0)
    out.push(p[i * 2]! - (dy / m) * v, p[i * 2 + 1]! + (dx / m) * v)
  }
  return out
}

/** Points at shares 0..1 of a line's length. */
export function along(p: ArrayLike<number>, t: number): [number, number, number] {
  const want = length(p) * clamp(t)
  let run = 0
  for (let i = 2; i < p.length; i += 2) {
    const dx = p[i]! - p[i - 2]!, dy = p[i + 1]! - p[i - 1]!, l = Math.hypot(dx, dy)
    if (run + l >= want && l > 0) { const u = (want - run) / l; return [p[i - 2]! + dx * u, p[i - 1]! + dy * u, Math.atan2(dy, dx)] }
    run += l
  }
  const n = p.length
  return n >= 4 ? [p[n - 2]!, p[n - 1]!, Math.atan2(p[n - 1]! - p[n - 3]!, p[n - 2]! - p[n - 4]!)] : [p[0] ?? 0, p[1] ?? 0, 0]
}

/* ------------------------------------------------------------------ taming scribbles */

/* ------------------------------------------------------------------ triangles for the GPU */

/**
 * Triangles covering a simple polygon, as corner numbers appended to `out` (with `base` added).
 * Shapes that can be seen whole from their middle become a fan round an extra corner, which is reported
 * through `middle`; the rest are clipped ear by ear. Never loops for ever, whatever it is given.
 */
export function triangles(p: ArrayLike<number>, base: number, out: number[], middle: (x: number, y: number) => number): void {
  const n = p.length >> 1
  if (n < 3) return
  if (n > CORNERS) {
    // clipped with fewer corners, then numbered as the caller knows them
    const from = every(n), part: number[] = []
    let mid = -1
    triangles(few(p), 0, part, (x, y) => { mid = middle(x, y); return -1 })
    for (const i of part) out.push(i < 0 ? mid : base + from[i]!)
    return
  }
  const turn = area(p) < 0 ? -1 : 1
  const cross = (a: number, b: number, c: number) => ((p[b * 2]! - p[a * 2]!) * (p[c * 2 + 1]! - p[a * 2 + 1]!) - (p[b * 2 + 1]! - p[a * 2 + 1]!) * (p[c * 2]! - p[a * 2]!)) * turn
  if (n === 3) { out.push(base, base + 1, base + 2); return }
  const [cx, cy] = centre(p)
  let star = true
  for (let i = 0, j = n - 1; i < n && star; j = i++) if (((p[j * 2]! - cx) * (p[i * 2 + 1]! - cy) - (p[j * 2 + 1]! - cy) * (p[i * 2]! - cx)) * turn <= 1e-3) star = false
  if (star) { const c = middle(cx, cy); for (let i = 0, j = n - 1; i < n; j = i++) out.push(c, base + j, base + i); return }

  const next = new Int32Array(n), prev = new Int32Array(n), bent = new Uint8Array(n)
  for (let i = 0; i < n; i++) { next[i] = (i + 1) % n; prev[i] = (i + n - 1) % n }
  for (let i = 0; i < n; i++) bent[i] = cross(prev[i]!, i, next[i]!) < 0 ? 1 : 0
  let left_ = n, i = 0, miss = 0
  while (left_ > 3 && miss < left_ * 2) {
    const a = prev[i]!, b = i, c = next[i]!
    // on the second lap take anything that is not turned inside out
    let ear = miss < left_ ? !bent[b] && cross(a, b, c) > 0 : cross(a, b, c) >= -1e-6
    if (ear && miss < left_) {
      const ax = p[a * 2]!, ay = p[a * 2 + 1]!, bx = p[b * 2]!, by = p[b * 2 + 1]!, qx = p[c * 2]!, qy = p[c * 2 + 1]!
      for (let k = next[c]!; k !== a; k = next[k]!) {
        if (!bent[k]) continue
        const x = p[k * 2]!, y = p[k * 2 + 1]!
        if ((x === ax && y === ay) || (x === bx && y === by) || (x === qx && y === qy)) continue
        if (((bx - ax) * (y - ay) - (by - ay) * (x - ax)) * turn >= 0 && ((qx - bx) * (y - by) - (qy - by) * (x - bx)) * turn >= 0 && ((ax - qx) * (y - qy) - (ay - qy) * (x - qx)) * turn >= 0) { ear = false; break }
      }
    }
    if (!ear) { i = c; miss++; continue }
    out.push(base + a, base + b, base + c)
    next[a] = c; prev[c] = a
    left_--
    miss = 0
    bent[a] = cross(prev[a]!, a, next[a]!) < 0 ? 1 : 0
    bent[c] = cross(prev[c]!, c, next[c]!) < 0 ? 1 : 0
    i = next[c]!
  }
  // what is left of a hopeless knot: a fan is better than a hole
  for (let a = i, b = next[a]!, c = next[b]!, guard = 0; c !== a && guard < n; guard++) { out.push(base + a, base + b, base + c); b = c; c = next[c]! }
}

/* ------------------------------------------------------------------ a hand that is not a ruler */

const lattice = (x: number, y: number, s: number) => { let h = Math.imul(x, 0x27d4eb2d) ^ Math.imul(y, 0x165667b1) ^ s; h = Math.imul(h ^ (h >>> 15), 0x85ebca6b); h ^= h >>> 13; return ((h >>> 0) / 4294967296) * 2 - 1 }
/** Smooth noise over the board, -1..1. */
export function wave(x: number, y: number, s: number): number {
  const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy)
  const a = lattice(ix, iy, s), b = lattice(ix + 1, iy, s), c = lattice(ix, iy + 1, s), d = lattice(ix + 1, iy + 1, s)
  return a + (b - a) * u + (c - a + (a - b - c + d) * u) * v
}

/**
 * Nobody cuts a perfect edge. The wander depends only on the place, so shapes that share an edge still share it.
 * Writes x, y pairs onto `out`, with long edges divided so that they can bend.
 */
export function byHand(p: ArrayLike<number>, closed: boolean, out: number[], much = 1, step = 26): void {
  const n = p.length >> 1
  const put = (x: number, y: number) => {
    out.push(x + (wave(x * 0.012, y * 0.012, 11) * 1.7 + wave(x * 0.045, y * 0.045, 12) * 0.7) * much, y + (wave(x * 0.012, y * 0.012, 13) * 1.7 + wave(x * 0.045, y * 0.045, 14) * 0.7) * much)
  }
  for (let i = 0; i < n; i++) {
    const x = p[i * 2]!, y = p[i * 2 + 1]!
    put(x, y)
    if (!closed && i === n - 1) break
    const j = (i + 1) % n, ex = p[j * 2]! - x, ey = p[j * 2 + 1]! - y, k = Math.min(48, Math.floor(Math.hypot(ex, ey) / step))
    for (let s = 1; s < k; s++) put(x + (ex * s) / k, y + (ey * s) / k)
  }
}

/** A thing seen from outside: the first and the last ink on each of n lines, across (rows) or down (columns). Infinite where there is none. */
export function envelope(list: readonly { pts: ArrayLike<number> }[], from: number, to: number, n: number, down = false): { lo: Float64Array; hi: Float64Array } {
  const lo = new Float64Array(n).fill(Infinity), hi = new Float64Array(n).fill(-Infinity), step = (to - from) / (n - 1) || 1, a = down ? 0 : 1, b = 1 - a
  const put = (i: number, v: number) => { if (i >= 0 && i < n) { if (v < lo[i]!) lo[i] = v; if (v > hi[i]!) hi[i] = v } }
  for (const { pts: p } of list) for (let i = 2; i < p.length; i += 2) {
    const u0 = (p[i - 2 + a]! - from) / step, u1 = (p[i + a]! - from) / step, v0 = p[i - 2 + b]!, v1 = p[i + b]!, i0 = Math.ceil(Math.min(u0, u1)), i1 = Math.floor(Math.max(u0, u1))
    if (i0 > i1) { const m = Math.round((u0 + u1) / 2); put(m, v0); put(m, v1) } else for (let j = Math.max(0, i0); j <= Math.min(n - 1, i1); j++) put(j, u1 === u0 ? v0 : lerp(v0, v1, (j - u0) / (u1 - u0)))
  }
  return { lo, hi }
}
