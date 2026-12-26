/**
 * What one stroke looks like on its own. Pure geometry, worked out once per finished stroke.
 * Every threshold is a share of the stroke's own size, so a doodle means the same big or small.
 * Where the numbers come from: docs/research/sketch-inference.md
 */

/** x0, y0, x1, y1 */
export type Edges = [number, number, number, number]
/** A dent in the outline: how deep and wide (as shares of the diagonal), where, seen from the centre, and its two lips and deepest point (samples). */
export interface Pocket { depth: number; width: number; ang: number; a: number; b: number; at: number }
export interface Oval { cx: number; cy: number; rx: number; ry: number; rot: number; /** misfit, as a share of the radius */ rms: number }

export interface Geo {
  /** evenly spaced samples */
  x: Float64Array
  y: Float64Array
  n: number
  box: Edges
  w: number
  h: number
  diag: number
  len: number
  /** chord / length: 1 is a ruler line */
  straight: number
  /** largest distance from the chord, as a share of the chord */
  bow: number
  closed: boolean
  /** opening left, as a share of the loop's perimeter */
  gap: number
  /** the loop proper is samples i0..i1; the rest is overshoot */
  i0: number
  i1: number
  /** 1 for a circle, 0 for a line */
  circ: number
  /** area / area of the convex hull */
  solid: number
  hullA: number
  /** largest triangle and largest quadrilateral inside the hull, as shares of it. Squashing a shape does not change them. */
  triR: number
  quadR: number
  /** samples at the corners of those two */
  tri: number[]
  quad: number[]
  pockets: Pocket[]
  /** total turning: signed (drawing direction) and absolute, radians */
  turn: number
  absTurn: number
  corners: number[]
  /** changes of direction, ignoring wiggles under 18% */
  revX: number
  revY: number
  /** how often the stroke crosses itself */
  cross: number
  /** set when this is several strokes joined end to end */
  of?: Geo[]
}

/** Samples per diagonal of the stroke: a jagged stroke gets more of them. */
const PER = 28, MIN = 12, MAX = 128
const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v)

/** Evenly spaced samples along a polyline. */
function even(x: ArrayLike<number>, y: ArrayLike<number>, len: number, n: number): [Float64Array, Float64Array] {
  const m = x.length, ox = new Float64Array(n), oy = new Float64Array(n), step = len / (n - 1)
  ox[0] = x[0]!; oy[0] = y[0]!
  let acc = 0, k = 1
  for (let i = 1; i < m && k < n; i++) {
    const dx = x[i]! - x[i - 1]!, dy = y[i]! - y[i - 1]!, d = Math.sqrt(dx * dx + dy * dy)
    if (d === 0) continue
    while (k < n && acc + d >= k * step - 1e-9) { const u = (k * step - acc) / d; ox[k] = x[i - 1]! + dx * u; oy[k] = y[i - 1]! + dy * u; k++ }
    acc += d
  }
  while (k < n) { ox[k] = x[m - 1]!; oy[k] = y[m - 1]!; k++ }
  return [ox, oy]
}

/** One pass of [1 2 1] / 4, ends kept. */
function calm(p: Float64Array) {
  let prev = p[0]!
  for (let i = 1; i < p.length - 1; i++) { const c = p[i]!; p[i] = (prev + 2 * c + p[i + 1]!) / 4; prev = c }
}

/** Ramer-Douglas-Peucker between samples a and b; returns the samples kept, ends included. */
export function rdp(x: ArrayLike<number>, y: ArrayLike<number>, a: number, b: number, eps: number): number[] {
  const st = [a, b], keep = [a, b]
  while (st.length) {
    const j = st.pop()!, i = st.pop()!, dx = x[j]! - x[i]!, dy = y[j]! - y[i]!, L = Math.hypot(dx, dy)
    let best = -1, bd = eps
    for (let k = i + 1; k < j; k++) {
      const d = L > 1e-9 ? Math.abs((x[k]! - x[i]!) * dy - (y[k]! - y[i]!) * dx) / L : Math.hypot(x[k]! - x[i]!, y[k]! - y[i]!)
      if (d > bd) { bd = d; best = k }
    }
    if (best >= 0) { keep.push(best); st.push(i, best, best, j) }
  }
  return keep.sort((p, q) => p - q)
}

function turnAt(x: ArrayLike<number>, y: ArrayLike<number>, a: number, b: number, c: number): number {
  const ux = x[b]! - x[a]!, uy = y[b]! - y[a]!, vx = x[c]! - x[b]!, vy = y[c]! - y[b]!
  return Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy)
}

/** Convex hull of samples i0..i1 (monotone chain), as sample numbers in order round the hull. */
export function hull(x: ArrayLike<number>, y: ArrayLike<number>, i0: number, i1: number): number[] {
  const id: number[] = []
  for (let i = i0; i <= i1; i++) id.push(i)
  id.sort((p, q) => x[p]! - x[q]! || y[p]! - y[q]!)
  const side = (o: number, a: number, b: number) => (x[a]! - x[o]!) * (y[b]! - y[o]!) - (y[a]! - y[o]!) * (x[b]! - x[o]!)
  const lo: number[] = [], up: number[] = []
  for (const p of id) { while (lo.length > 1 && side(lo[lo.length - 2]!, lo[lo.length - 1]!, p) <= 0) lo.pop(); lo.push(p) }
  for (let k = id.length - 1; k >= 0; k--) { const p = id[k]!; while (up.length > 1 && side(up[up.length - 2]!, up[up.length - 1]!, p) <= 0) up.pop(); up.push(p) }
  lo.pop(); up.pop()
  return lo.concat(up)
}

/** Changes of direction of a coordinate, ignoring wiggles smaller than `h`. */
export function reversals(p: ArrayLike<number>, h: number, i0 = 0, i1 = p.length - 1): number {
  let dir = 0, ext = p[i0]!, n = 0
  for (let i = i0 + 1; i <= i1; i++) {
    const v = p[i]!
    if (dir === 0) { if (v - ext > h) { dir = 1; ext = v } else if (ext - v > h) { dir = -1; ext = v } }
    else if (dir === 1) { if (v > ext) ext = v; else if (ext - v > h) { n++; dir = -1; ext = v } }
    else if (v < ext) ext = v
    else if (v - ext > h) { n++; dir = 1; ext = v }
  }
  return n
}

function crossings(x: Float64Array, y: Float64Array): number {
  const n = x.length
  let c = 0
  for (let i = 0; i < n - 3; i++) {
    const ax = x[i]!, ay = y[i]!, bx = x[i + 1]!, by = y[i + 1]!, dx = bx - ax, dy = by - ay
    const lx = ax < bx ? ax : bx, hx = ax < bx ? bx : ax, ly = ay < by ? ay : by, hy = ay < by ? by : ay
    for (let j = i + 2; j < n - 1; j++) {
      const cx = x[j]!, ex = x[j + 1]!
      if ((cx > hx && ex > hx) || (cx < lx && ex < lx)) continue
      const cy = y[j]!, ey = y[j + 1]!
      if ((cy > hy && ey > hy) || (cy < ly && ey < ly)) continue
      if ((dx * (cy - ay) - dy * (cx - ax)) * (dx * (ey - ay) - dy * (ex - ax)) >= 0) continue
      const fx = ex - cx, fy = ey - cy
      if ((fx * (ay - cy) - fy * (ax - cx)) * (fx * (by - cy) - fy * (bx - cx)) < 0) c++
    }
  }
  return c
}

/** Everything we want to know about one stroke. */
export function measure(px: ArrayLike<number>, py: ArrayLike<number>): Geo {
  const m = px.length
  let L = 0, a0 = Infinity, b0 = Infinity, a1 = -Infinity, b1 = -Infinity
  for (let i = 0; i < m; i++) {
    const u = px[i]!, v = py[i]!
    if (u < a0) a0 = u
    if (u > a1) a1 = u
    if (v < b0) b0 = v
    if (v > b1) b1 = v
    if (i) L += Math.hypot(u - px[i - 1]!, v - py[i - 1]!)
  }
  const n = clamp(Math.round((PER * L) / (Math.hypot(a1 - a0, b1 - b0) || 1)), MIN, MAX)
  const [x, y] = even(px, py, L, n)
  calm(x); calm(y)
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
  for (let i = 0; i < n; i++) { const a = x[i]!, b = y[i]!; if (a < x0) x0 = a; if (a > x1) x1 = a; if (b < y0) y0 = b; if (b > y1) y1 = b }
  const w = x1 - x0, h = y1 - y0, diag = Math.hypot(w, h)
  const g: Geo = { x, y, n, box: [x0, y0, x1, y1], w, h, diag, len: L, straight: 1, bow: 0, closed: false, gap: 1, i0: 0, i1: n - 1, circ: 0, solid: 1, hullA: 0, triR: 0, quadR: 0, tri: [], quad: [], pockets: [], turn: 0, absTurn: 0, corners: [], revX: 0, revY: 0, cross: 0 }
  if (L < 1e-6 || diag < 1e-6) return g

  const cx = x[n - 1]! - x[0]!, cy = y[n - 1]! - y[0]!, chord = Math.hypot(cx, cy)
  g.straight = chord / L
  let bow = 0
  if (chord > 1e-6) for (let i = 1; i < n - 1; i++) { const d = Math.abs((x[i]! - x[0]!) * cy - (y[i]! - y[0]!) * cx) / chord; if (d > bow) bow = d }
  g.bow = chord > 1e-6 ? bow / chord : 9

  shut(g, L / (n - 1))
  outline(g)
  for (let i = 2; i < n - 2; i += 2) { const t = turnAt(x, y, i - 2, i, i + 2); g.turn += t; g.absTurn += Math.abs(t) }
  if (g.straight > 0.985) return g // a ruler line has nothing more to tell
  g.revX = reversals(x, 0.18 * w)
  g.revY = reversals(y, 0.18 * h)
  g.cross = crossings(x, y)
  g.corners = corners(g)
  return g
}

/** Is it a loop? Looks for the best meeting point of the first and last quarter, so overshoot does not count against it. */
function shut(g: Geo, step: number) {
  const { x, y, n } = g
  const meet = (q: number): [number, number] => {
    let bi = 0, bj = n - 1, best = Infinity
    for (let i = 0; i <= q; i++) for (let j = n - 1 - q; j < n; j++) {
      const dx = x[i]! - x[j]!, dy = y[i]! - y[j]!, v = Math.sqrt(dx * dx + dy * dy) + 0.12 * step * (i + n - 1 - j) // a small price for throwing ink away
      if (v < best) { best = v; bi = i; bj = j }
    }
    return [bi, bj]
  }
  let [bi, bj] = meet(n >> 2)
  // ink that leads well away from the loop is no overshoot but a stem, a tail or a string
  if (spills(g, bi, bj)) { [bi, bj] = meet(n >> 4); if (spills(g, bi, bj)) { bi = 0; bj = n - 1 } }
  const open = Math.hypot(x[bi]! - x[bj]!, y[bi]! - y[bj]!), peri = (bj - bi) * step + open
  g.i0 = bi
  g.i1 = bj
  g.gap = open / peri
  let A = 0
  for (let i = bi; i <= bj; i++) { const j = i === bj ? bi : i + 1; A += x[i]! * y[j]! - x[j]! * y[i]! }
  A = Math.abs(A) / 2
  g.circ = (4 * Math.PI * A) / (peri * peri)
  g.solid = A
  g.closed = g.gap < 0.12 && g.circ > 0.16
}

/**
 * Few people close their outlines. A line that has gone all the way round, and holds a good part of its own hull, was
 * meant to be one, though its ends lie well apart: a hat, a bucket, a foot.
 */
export const nearlyShut = (g: Geo) => g.gap < 0.2 && Math.abs(g.turn) > 5.4 && Math.abs(g.turn) < 9.4 && g.circ > 0.25 && g.solid > 0.6 && g.diag > 60
/** Round and round one point and always farther out, or in: a spiral shuts nothing in, however close its ends come to each other. */
export function coils({ x, y, n, w, h, diag, turn, absTurn }: Geo): boolean {
  if (diag < 60 || Math.abs(turn) < 12 || Math.abs(turn) < 0.8 * absTurn || w > 1.6 * h || h > 1.6 * w) return false
  // it bends all the way; a cup drawn in one line, rim and all, has straight sides
  let flat = 0
  for (let i = 4; i < n - 4; i += 4) if (turnAt(x, y, i - 4, i, i + 4) * Math.sign(turn) < 0.08) flat++
  if (flat > 0.15 * (n / 4 - 2)) return false
  const q = n >> 2
  return [false, true].some((back) => {
    const at = (k: number) => (back ? n - 1 - k : k)
    // seen from the middle of its innermost part, every part of the way lies farther out than the one before
    let cx = 0, cy = 0
    for (let k = 0; k < q; k++) { cx += x[at(k)]! / q; cy += y[at(k)]! / q }
    const far = [0, 0, 0, 0]
    for (let k = 0; k < 4 * q; k++) far[Math.floor(k / q)]! += Math.hypot(x[at(k)]! - cx, y[at(k)]! - cy) / q
    if (!far.every((d, k) => !k || d > 1.06 * far[k - 1]!) || far[3]! < 1.6 * far[0]!) return false
    // and from there the pen goes round and round without ever going back
    let round = 0, all = 0
    for (let k = q + 1; k < n; k++) { const ax = x[at(k - 1)]! - cx, ay = y[at(k - 1)]! - cy, bx = x[at(k)]! - cx, by = y[at(k)]! - cy, d = Math.atan2(ax * by - ay * bx, ax * bx + ay * by); round += d; all += Math.abs(d) }
    return Math.abs(round) > 6 && Math.abs(round) > 0.93 * all
  })
}

/** Does the ink before sample `a` or after `b` leave the loop between them, instead of running on along it? */
function spills(g: Geo, a: number, b: number): boolean {
  const { x, y, n } = g
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
  for (let i = a; i <= b; i++) { const u = x[i]!, v = y[i]!; if (u < x0) x0 = u; if (u > x1) x1 = u; if (v < y0) y0 = v; if (v > y1) y1 = v }
  const size = Math.hypot(x1 - x0, y1 - y0), out = 0.09 * size, inn = (0.15 * size) ** 2
  for (let i = 0; i < n; i++) {
    if (i === a) { i = b; continue }
    const u = x[i]!, v = y[i]!
    if (u < x0 - out || u > x1 + out || v < y0 - out || v > y1 + out) return true
    // the inner turns of a spiral lie well inside
    let near = Infinity
    for (let j = a; j <= b; j++) { const dx = x[j]! - u, dy = y[j]! - v, d = dx * dx + dy * dy; if (d < near) near = d }
    if (near > inn) return true
  }
  return false
}

/** Hull, its largest triangle and quadrilateral, and the dents. */
function outline(g: Geo) {
  const { x, y, i0, i1, diag } = g, H = hull(x, y, i0, i1), k = H.length
  let A = 0
  for (let a = 0; a < k; a++) { const p = H[a]!, q = H[(a + 1) % k]!; A += x[p]! * y[q]! - x[q]! * y[p]! }
  A = Math.abs(A) / 2
  g.solid = A > 1e-9 ? g.solid / A : 0
  g.hullA = A
  if (A < 0.004 * diag * diag) return
  let t = 0, q = 0
  // while b goes round the hull, the points farthest from the line a-b, one on either side, only ever move forward
  for (let i = 0; i < k; i++) for (let j = i + 1, c = i, d = j; j < k; j++) {
    const a = H[i]!, b = H[j]!, dx = x[b]! - x[a]!, dy = y[b]! - y[a]!, o = dx * y[a]! - dy * x[a]!, off = (s: number) => dx * y[s]! - dy * x[s]! - o
    if (d < j) d = j
    let r = c > i ? -off(H[c]!) : 0, l = d > j ? off(H[d % k]!) : 0
    for (; c + 1 < j; c++) { const v = -off(H[c + 1]!); if (v <= r) break; r = v }
    for (; d + 1 < i + k; d++) { const v = off(H[(d + 1) % k]!); if (v < l || (v === l && d + 1 !== k)) break; l = v }
    if (l > t) { t = l; g.tri = [a, b, H[d % k]!] }
    if (r > t) { t = r; g.tri = [a, b, H[c]!] }
    if (l > 0 && r > 0 && l + r > q) { q = l + r; g.quad = [a, H[c]!, b, H[d % k]!] }
  }
  g.triR = t / 2 / A
  g.quadR = q / 2 / A
  const S = H.slice().sort((p, r) => p - r), size = i1 - i0 + 1, mx = (g.box[0] + g.box[2]) / 2, my = (g.box[1] + g.box[3]) / 2
  for (let s = 0; s < S.length; s++) {
    const a = S[s]!, b = s + 1 < S.length ? S[s + 1]! : S[0]! + size
    if (b - a < 2) continue
    const e = b > i1 ? b - size : b, dx = x[e]! - x[a]!, dy = y[e]! - y[a]!, L = Math.hypot(dx, dy) || 1e-9
    let deep = 0, at = a
    for (let c = a + 1; c < b; c++) { const i = c > i1 ? c - size : c, d = Math.abs((x[i]! - x[a]!) * dy - (y[i]! - y[a]!) * dx) / L; if (d > deep) { deep = d; at = i } }
    if (deep > 0.025 * diag) g.pockets.push({ depth: deep / diag, width: L / diag, ang: Math.atan2(y[at]! - my, x[at]! - mx), a, b: e, at })
  }
}

/** Sharp turns: points of the 6% simplification where the pen turns more than 55 degrees within a few samples. */
function corners(g: Geo): number[] {
  const { x, y, n, i0, i1, closed } = g, eps = 0.06 * g.diag, lim = 0.96, out: number[] = []
  const sharp = (X: ArrayLike<number>, Y: ArrayLike<number>, v: number, room: number, lo: number, hi: number) => {
    const w = Math.min(4, Math.max(2, Math.floor(room * 0.6)))
    let b = 0
    for (let c = v - 1; c <= v + 1; c++) if (c - w >= lo && c + w <= hi) b = Math.max(b, Math.abs(turnAt(X, Y, c - w, c, c + w)))
    return b > lim
  }
  if (!closed) {
    const v = rdp(x, y, 0, n - 1, eps)
    for (let k = 1; k < v.length - 1; k++) if (sharp(x, y, v[k]!, Math.min(v[k]! - v[k - 1]!, v[k + 1]! - v[k]!), 0, n - 1)) out.push(v[k]!)
    return out
  }
  // cut a loop at the point farthest from its centre, so that the cut itself can be a corner
  const mx = (g.box[0] + g.box[2]) / 2, my = (g.box[1] + g.box[3]) / 2, L = i1 - i0 + 1
  let far = i0, fd = -1
  for (let i = i0; i <= i1; i++) { const d = (x[i]! - mx) ** 2 + (y[i]! - my) ** 2; if (d > fd) { fd = d; far = i } }
  const X = new Float64Array(3 * L), Y = new Float64Array(3 * L)
  for (let k = 0; k < 3 * L; k++) { const s = i0 + ((far - i0 + k) % L); X[k] = x[s]!; Y[k] = y[s]! }
  const v = rdp(X, Y, L, 2 * L, eps)
  v.pop()
  const K = v.length
  for (let k = 0; k < K; k++) {
    const before = k ? v[k - 1]! : v[K - 1]! - L, after = k + 1 < K ? v[k + 1]! : v[0]! + L
    if (sharp(X, Y, v[k]!, Math.min(v[k]! - before, after - v[k]!), 0, 3 * L - 1)) out.push(i0 + ((far - i0 + v[k]!) % L))
  }
  return out
}

/** Best ellipse through samples i0..i1: direct least squares (Fitzgibbon), in Halir and Flusser's stable form. */
export function fitOval(x: ArrayLike<number>, y: ArrayLike<number>, i0: number, i1: number): Oval | null {
  const n = i1 - i0 + 1
  if (n < 6) return null
  let mx = 0, my = 0, sc = 0
  for (let i = i0; i <= i1; i++) { mx += x[i]!; my += y[i]! }
  mx /= n; my /= n
  for (let i = i0; i <= i1; i++) sc += Math.abs(x[i]! - mx) + Math.abs(y[i]! - my)
  sc = sc / (2 * n) || 1
  // scatter of (uu, uv, vv) with itself, with (u, v, 1), and of (u, v, 1) with itself
  let a11 = 0, a12 = 0, a13 = 0, a23 = 0, a33 = 0, b11 = 0, b12 = 0, b22 = 0, b31 = 0, b32 = 0, c11 = 0, c12 = 0, c13 = 0, c22 = 0, c23 = 0
  for (let i = i0; i <= i1; i++) {
    const u = (x[i]! - mx) / sc, v = (y[i]! - my) / sc, uu = u * u, uv = u * v, vv = v * v
    a11 += uu * uu; a12 += uu * uv; a13 += uu * vv; a23 += uv * vv; a33 += vv * vv
    b11 += uu * u; b12 += uu * v; b22 += uv * v; b31 += vv * u; b32 += vv * v
    c11 += uu; c12 += uv; c13 += u; c22 += vv; c23 += v
  }
  const a22 = a13, b13 = c11, b21 = b12, b23 = c12, b33 = c22
  const det = c11 * (c22 * n - c23 * c23) - c12 * (c12 * n - c23 * c13) + c13 * (c12 * c23 - c22 * c13)
  if (Math.abs(det) < 1e-9) return null
  const i11 = (c22 * n - c23 * c23) / det, i12 = (c13 * c23 - c12 * n) / det, i13 = (c12 * c23 - c13 * c22) / det
  const i22 = (c11 * n - c13 * c13) / det, i23 = (c12 * c13 - c11 * c23) / det, i33 = (c11 * c22 - c12 * c12) / det
  type V = [number, number, number]
  const solve = (p: number, q: number, r: number): V => [-(i11 * p + i12 * q + i13 * r), -(i12 * p + i22 * q + i23 * r), -(i13 * p + i23 * q + i33 * r)]
  const T1 = solve(b11, b12, b13), T2 = solve(b21, b22, b23), T3 = solve(b31, b32, b33)
  const B1: V = [b11, b12, b13], B2: V = [b21, b22, b23], B3: V = [b31, b32, b33]
  const add = (r: V, s: V, base: number) => base + r[0] * s[0] + r[1] * s[1] + r[2] * s[2]
  const p11 = add(B3, T1, a13) / 2, p12 = add(B3, T2, a23) / 2, p13 = add(B3, T3, a33) / 2
  const p21 = -add(B2, T1, a12), p22 = -add(B2, T2, a22), p23 = -add(B2, T3, a23)
  const p31 = add(B1, T1, a11) / 2, p32 = add(B1, T2, a12) / 2, p33 = add(B1, T3, a13) / 2
  const tr = p11 + p22 + p33, mn = p11 * p22 - p12 * p21 + p11 * p33 - p13 * p31 + p22 * p33 - p23 * p32
  const dt = p11 * (p22 * p33 - p23 * p32) - p12 * (p21 * p33 - p23 * p31) + p13 * (p21 * p32 - p22 * p31)
  const q = (3 * mn - tr * tr) / 9, r = (2 * tr * tr * tr - 9 * tr * mn + 27 * dt) / 54, disc = q * q * q + r * r, roots: number[] = []
  if (disc > 0) roots.push(Math.cbrt(r + Math.sqrt(disc)) + Math.cbrt(r - Math.sqrt(disc)) + tr / 3)
  else { const th = Math.acos(clamp(r / Math.sqrt(-q * q * q || 1e-30), -1, 1)), k = 2 * Math.sqrt(-q); for (let j = 0; j < 3; j++) roots.push(k * Math.cos((th + 2 * Math.PI * j) / 3) + tr / 3) }
  let best: Oval | null = null
  for (const l of roots) {
    const rows: V[] = [[p11 - l, p12, p13], [p21, p22 - l, p23], [p31, p32, p33 - l]]
    let v: V = [0, 0, 0], vn = 0
    for (const [s, w] of [[rows[0]!, rows[1]!], [rows[0]!, rows[2]!], [rows[1]!, rows[2]!]] as [V, V][]) {
      const c: V = [s[1] * w[2] - s[2] * w[1], s[2] * w[0] - s[0] * w[2], s[0] * w[1] - s[1] * w[0]], nn = Math.hypot(c[0], c[1], c[2])
      if (nn > vn) { vn = nn; v = c }
    }
    const [A, B, C] = v
    if (4 * A * C - B * B <= 0) continue
    const D = T1[0] * A + T2[0] * B + T3[0] * C, E = T1[1] * A + T2[1] * B + T3[1] * C, F0 = T1[2] * A + T2[2] * B + T3[2] * C
    const dn = B * B - 4 * A * C, cx = (2 * C * D - B * E) / dn, cy = (2 * A * E - B * D) / dn, F = F0 + (D * cx + E * cy) / 2, s = Math.hypot(A - C, B)
    const r1 = (-2 * F) / (A + C + s), r2 = (-2 * F) / (A + C - s)
    if (!(r1 > 0 && r2 > 0)) continue
    const o: Oval = { cx: cx * sc + mx, cy: cy * sc + my, rx: Math.sqrt(r1) * sc, ry: Math.sqrt(r2) * sc, rot: 0.5 * Math.atan2(B, A - C), rms: 0 }
    const ct = Math.cos(o.rot), sn = Math.sin(o.rot)
    let e = 0
    for (let i = i0; i <= i1; i++) { const dx = x[i]! - o.cx, dy = y[i]! - o.cy, k = Math.hypot((dx * ct + dy * sn) / o.rx, (dy * ct - dx * sn) / o.ry) - 1; e += k * k }
    o.rms = Math.sqrt(e / n)
    if (!best || o.rms < best.rms) best = o
  }
  return best
}

/* ------------------------------------------------------------------ simple questions about a stroke */

export const midX = (g: Geo) => (g.box[0] + g.box[2]) / 2
export const midY = (g: Geo) => (g.box[1] + g.box[3]) / 2
/** The area ratios name a loop far more reliably than counting its corners (99.5% against 86%). */
export const isRound = (g: Geo) => g.triR < 0.61 && g.quadR < 0.8 && g.solid > 0.86
export const isTri = (g: Geo) => g.triR >= 0.66
export const isQuad = (g: Geo) => g.triR < 0.66 && g.quadR >= 0.77
export const isUpright = (g: Geo) => g.h > 1.7 * g.w && g.straight > 0.8
export const isFlat = (g: Geo) => g.w > 2.2 * g.h && g.straight > 0.8

/** One hump with both feet lower than the top: a roof, a hill, an arch. */
export function isPeak(g: Geo): boolean {
  if (g.closed || g.h <= 0.12 * g.w || g.revX) return false
  const e = g.n - 1
  let t = 0
  for (let i = 1; i <= e; i++) if (g.y[i]! < g.y[t]!) t = i
  return (g.y[0]! - g.y[t]!) / g.h > 0.5 && (g.y[e]! - g.y[t]!) / g.h > 0.5 && t > 0.1 * e && t < 0.9 * e
}

/** Is a point inside the loop? */
export function holds(g: Geo, px: number, py: number): boolean {
  if (px < g.box[0] || px > g.box[2] || py < g.box[1] || py > g.box[3]) return false
  let c = false
  for (let i = g.i0, j = g.i1; i <= g.i1; j = i++) if (g.y[i]! > py !== g.y[j]! > py && px < ((g.x[j]! - g.x[i]!) * (py - g.y[i]!)) / (g.y[j]! - g.y[i]!) + g.x[i]!) c = !c
  return c
}

/** A range of peaks: one open line that goes up and down a few times, steeply, and straight from turn to turn. Waves are flat or round, or there are many. */
export function peaks(k: Geo): boolean {
  if (k.closed || k.revX > 1 || k.h < 0.1 * k.w || k.h < 40) return false
  const dead = 0.08 * k.h + 2, at = [0]
  for (let i = 1, way = 0, low = 0, high = 0; i < k.n; i++) {
    if (k.y[i]! > k.y[low]!) low = i
    if (k.y[i]! < k.y[high]!) high = i
    if (way >= 0 && k.y[low]! - k.y[i]! > dead) { if (low > 0) at.push(low); way = -1; high = i } else if (way <= 0 && k.y[i]! - k.y[high]! > dead) { if (high > 0) at.push(high); way = 1; low = i }
  }
  at.push(k.n - 1)
  if (at.length < 4 || at.length > 7 || k.h * (at.length - 1) < k.w) return false
  let off = 0, all = 0
  for (let q = 1; q < at.length; q++) {
    const a = at[q - 1]!, b = at[q]!, dx = k.x[b]! - k.x[a]!, dy = k.y[b]! - k.y[a]!, l = Math.hypot(dx, dy) || 1
    let d = 0
    for (let i = a; i <= b; i++) d = Math.max(d, Math.abs((k.x[i]! - k.x[a]!) * dy - (k.y[i]! - k.y[a]!) * dx) / l)
    off += d
    all += l
  }
  return off < 0.08 * all
}
