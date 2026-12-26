/**
 * A group of strokes as one list of numbers, always the same length: where the ink lies and which way
 * it runs, how it sits around the centre, where strokes end, and counted structure (loops, rays, eyes,
 * a roof on a box). weights.ts says how much each of them speaks for which thing.
 *
 * If anything here changes, that table must be made again: node tools/weights.mjs
 */
import { isFlat, isPeak, isQuad, isRound, isTri, isUpright, midX, midY, reversals, type Geo } from './geom.ts'
import { biggest, centred, group, rays, within, type Group } from './group.ts'

const G = 7, O = 4, RINGS = 3, SECTORS = 8, ENDS = 4, SCAN = 7
const GRID = G * G * O, POLAR = RINGS * SECTORS * 2
export const COUNTED = 83
const ROWS = 12, OUT = 4 * ROWS + 8
export const SIZE = GRID + POLAR + ENDS * ENDS + 2 * SCAN + COUNTED + OUT

/** The ink as short straight pieces, about 1/36 of the group long, so a tiny ray costs one piece and not forty. */
const MAX = 1400, sx0 = new Float64Array(MAX), sy0 = new Float64Array(MAX), sx1 = new Float64Array(MAX), sy1 = new Float64Array(MAX)
function pieces(g: Group): number {
  const want = g.diag / 36
  let n = 0
  for (const k of g.m) {
    const step = Math.max(1, Math.min(k.n - 1, Math.floor(want / (k.len / (k.n - 1) || 1e9)) || 1))
    for (let i = 0; i < k.n - 1 && n < MAX; i += step) { const j = Math.min(k.n - 1, i + step); sx0[n] = k.x[i]!; sy0[n] = k.y[i]!; sx1[n] = k.x[j]!; sy1[n] = k.y[j]!; n++ }
  }
  return n
}

/** Math.atan2 in half turns, good to four places: sums and products only, so it is the same in every browser, and several times as fast. */
function angle(y: number, x: number): number {
  const a = Math.abs(x), b = Math.abs(y)
  if (a === 0 && b === 0) return 0
  const z = a > b ? b / a : a / b, q = z * z, t = z * (0.31826723 + q * (-0.10513760 + q * (0.05734066 + q * (-0.02709868 + q * 0.00663202)))), up = b > a ? 0.5 - t : t, v = x < 0 ? 1 - up : up
  return y < 0 ? -v : v
}

const west = new Float64Array(ROWS), east = new Float64Array(ROWS), north = new Float64Array(ROWS), south = new Float64Array(ROWS)

export const describe = (m: Geo[]) => features(group(m))

export function features(g: Group): Float32Array {
  const F = new Float32Array(SIZE), n = pieces(g), M = Math.max(g.w, g.h)
  // a doodle is stretched a little toward a square, not all the way: aspect still counts
  const wx = g.w ** 0.35 * M ** 0.65, wy = g.h ** 0.35 * M ** 0.65, P = GRID, S = P + POLAR + ENDS * ENDS
  const lo = new Float64Array(10).fill(Infinity), hi = new Float64Array(10).fill(-Infinity)
  west.fill(2); east.fill(-1); north.fill(2); south.fill(-1)
  const bx = g.box[0], by = g.box[1], kx = 1 / g.w, ky = 1 / g.h
  let ink = 0
  for (let q = 0; q < n; q++) {
    const x0 = sx0[q]!, y0 = sy0[q]!, x1 = sx1[q]!, y1 = sy1[q]!, dx = x1 - x0, dy = y1 - y0, len = Math.sqrt(dx * dx + dy * dy)
    if (len === 0) continue
    const wt = len / g.diag, mx = (x0 + x1) / 2 - g.cx, my = (y0 + y1) / 2 - g.cy
    ink += wt
    // which way, in four soft bins, on a soft 7 x 7 grid
    let th = angle(dy, dx)
    if (th < 0) th += 1
    if (th >= 1) th -= 1
    const o = th * O, o0 = Math.floor(o) % O, o1 = (o0 + 1) % O, fo = o - Math.floor(o)
    const gx = (mx / wx + 0.5) * (G - 1), gy = (my / wy + 0.5) * (G - 1), cx = Math.max(0, Math.min(G - 2, Math.floor(gx))), cy = Math.max(0, Math.min(G - 2, Math.floor(gy)))
    const fx = Math.max(0, Math.min(1, gx - cx)), fy = Math.max(0, Math.min(1, gy - cy))
    for (let c = 0; c < 4; c++) {
      const at = ((cy + (c >> 1)) * G + cx + (c & 1)) * O, a = wt * (c & 1 ? fx : 1 - fx) * (c >> 1 ? fy : 1 - fy)
      F[at + o0]! += a * (1 - fo)
      F[at + o1]! += a * fo
    }
    // round the centre: outward ink and ink that runs around
    const r = Math.sqrt(mx * mx + my * my), out = r > 0 ? (mx * dx + my * dy) / (r * len) : 0, o2 = Math.min(1, out * out)
    const an = ((angle(my, mx) + 1) / 2) * SECTORS, a0 = Math.floor(an) % SECTORS, a1 = (a0 + 1) % SECTORS, fa = an - Math.floor(an), ring = Math.min(RINGS - 1, Math.floor((r / M) * 2 * RINGS * 0.8))
    F[P + (ring * SECTORS + a0) * 2]! += wt * (1 - fa) * o2
    F[P + (ring * SECTORS + a1) * 2]! += wt * fa * o2
    F[P + (ring * SECTORS + a0) * 2 + 1]! += wt * (1 - fa) * (1 - o2)
    F[P + (ring * SECTORS + a1) * 2 + 1]! += wt * fa * (1 - o2)
    // how often seven level and seven upright lines would cross it
    const v0 = ((y0 - g.box[1]) / g.h) * SCAN - 0.5, v1 = ((y1 - g.box[1]) / g.h) * SCAN - 0.5, u0 = ((x0 - g.box[0]) / g.w) * SCAN - 0.5, u1 = ((x1 - g.box[0]) / g.w) * SCAN - 0.5
    for (let c = Math.max(0, Math.ceil(Math.min(v0, v1))); c < SCAN && c < Math.max(v0, v1); c++) F[S + c]! += 0.2
    for (let c = Math.max(0, Math.ceil(Math.min(u0, u1))); c < SCAN && c < Math.max(u0, u1); c++) F[S + SCAN + c]! += 0.2
    // the outline, seen from all four sides
    for (let e = 0; e < 3; e++) {
      const u = ((e === 0 ? x0 : e === 1 ? x1 : (x0 + x1) / 2) - bx) * kx, v = ((e === 0 ? y0 : e === 1 ? y1 : (y0 + y1) / 2) - by) * ky, c = Math.min(ROWS - 1, Math.floor(u * ROWS)), r = Math.min(ROWS - 1, Math.floor(v * ROWS))
      if (u < west[r]!) west[r] = u
      if (u > east[r]!) east[r] = u
      if (v < north[c]!) north[c] = v
      if (v > south[c]!) south[c] = v
    }
    // silhouette in ten bands, for symmetry
    const b = Math.max(0, Math.min(9, Math.floor(((my + g.cy - g.box[1]) / g.h) * 10)))
    lo[b] = Math.min(lo[b]!, x0, x1)
    hi[b] = Math.max(hi[b]!, x0, x1)
  }
  let norm = 0
  for (let i = 0; i < GRID; i++) { F[i] = Math.sqrt(F[i]!); norm += F[i]! * F[i]! }
  norm = 4 / (Math.sqrt(norm) || 1)
  for (let i = 0; i < GRID; i++) F[i]! *= norm
  for (let i = P; i < P + POLAR; i++) F[i] = Math.sqrt(F[i]!)
  for (let i = S; i < S + 2 * SCAN; i++) F[i] = Math.min(2, F[i]!)
  ends(g, F, P + POLAR, M)
  let lean = 0, bands = 0
  for (let i = 0; i < 10; i++) if (hi[i]! >= lo[i]!) { lean += Math.abs((lo[i]! + hi[i]!) / 2 - g.cx) / g.w; bands++ }
  counted(g, F, S + 2 * SCAN, ink, 1 - Math.min(1, (4 * lean) / Math.max(1, bands)))
  outline(F, SIZE - OUT)
  return F
}

/** How wide it is and how far off the middle, row by row; how high its top and how low its underside, column by column; and how many humps and feet that makes. */
function outline(F: Float32Array, at: number) {
  for (const [a, b] of [[west, east], [north, south]] as const) for (let c = 0; c < ROWS; c++) if (b[c]! < a[c]!) { const p = c ? a[c - 1]! : 0.5, q = c ? b[c - 1]! : 0.5; a[c] = p; b[c] = q }
  let i = at
  for (let c = 0; c < ROWS; c++) F[i++] = east[c]! - west[c]!
  for (let c = 0; c < ROWS; c++) F[i++] = (east[c]! + west[c]!) - 1
  for (let c = 0; c < ROWS; c++) F[i++] = 1 - north[c]!
  for (let c = 0; c < ROWS; c++) F[i++] = 1 - south[c]!
  for (let c = 0; c < ROWS; c++) { north[c] = 1 - north[c]!; west[c] = 1 - west[c]! }
  for (const s of [north, south, east, west]) for (const d of [0.12, 0.3]) F[i++] = tops(s, d) / 4
}

/** How many times a row of heights rises to a top and falls again by at least `d`. */
function tops(v: Float64Array, d: number): number {
  let n = 0, hi = -Infinity, low = Infinity, up = true
  for (let i = 0; i < v.length; i++) {
    const h = v[i]!
    if (up) { if (h > hi) hi = h; else if (h < hi - d) { n++; up = false; low = h } }
    else if (h < low) low = h
    else if (h > low + d) { up = true; hi = h }
  }
  return Math.min(4, n + (up && hi > d ? 1 : 0))
}

/** Where open strokes begin and end, on a soft 4 x 4 grid. */
function ends(g: Group, F: Float32Array, at: number, M: number) {
  for (const k of g.m) {
    if (k.closed) continue
    for (const i of [0, k.n - 1]) {
      const u = ((k.x[i]! - g.cx) / M + 0.5) * (ENDS - 1), v = ((k.y[i]! - g.cy) / M + 0.5) * (ENDS - 1)
      const a = Math.max(0, Math.min(ENDS - 2, Math.floor(u))), b = Math.max(0, Math.min(ENDS - 2, Math.floor(v))), fx = Math.max(0, Math.min(1, u - a)), fy = Math.max(0, Math.min(1, v - b)), o = at + b * ENDS + a
      F[o]! += (1 - fx) * (1 - fy)
      F[o + 1]! += fx * (1 - fy)
      F[o + ENDS]! += (1 - fx) * fy
      F[o + ENDS + 1]! += fx * fy
    }
  }
  for (let i = at; i < at + ENDS * ENDS; i++) F[i] = Math.sqrt(Math.min(F[i]!, 6)) / 1.5
}

const cap = (v: number, c: number) => (v > c ? 1 : v / c)
const ratio = (w: number, h: number, lim: number) => Math.max(-lim, Math.min(lim, Math.log2((w + 1e-6) / (h + 1e-6)))) / 2

/** Things one can count or measure: the part of the description a person would recognise. */
function counted(g: Group, F: Float32Array, at: number, ink: number, sym: number) {
  let i = at
  const put = (...v: (number | boolean)[]) => { for (const q of v) F[i++] = +q }
  const { m, loops } = g, n = m.length, tiny = 0.06 * g.diag, L = biggest(loops)
  let main = m[0]!, small = 0, lines = 0, loopInk = 0, lineInk = 0, all = 0, shorts = 0, humps = 0
  const up: Geo[] = [], flat: Geo[] = [], long: Geo[] = []
  for (const k of m) {
    if (k.len > main.len) main = k
    all += k.len
    if (k.closed) loopInk += k.len
    if (k.straight > 0.93) lineInk += k.len
    if (k.diag < 0.4 * g.diag && k.straight > 0.85) shorts++
    if (k.len > 0.45 * g.diag && !k.closed) long.push(k)
    if (isPeak(k)) humps++
    if (k.diag < tiny) { small++; continue }
    if (k.straight > 0.93) lines++
    if (isUpright(k)) up.push(k)
    if (isFlat(k)) flat.push(k)
  }
  all ||= 1
  put(Math.log2(n) / 4, cap(loops.length, 5), cap(lines, 8), cap(small, 6), cap(up.length, 6), cap(flat.length, 5), cap(ink, 8), ratio(g.w, g.h, 2.5))
  if (L) put((L.w * L.h) / (g.w * g.h), (midX(L) - g.box[0]) / g.w - 0.5, (midY(L) - g.box[1]) / g.h - 0.5, ratio(L.w, L.h, 2), L.circ, L.solid, L.triR, L.quadR, cap(L.pockets.length, 6), cap(deepest(L), 0.4), isRound(L), cap(L.corners.length, 10))
  else put(0, 0, 0, 0, 0, 0.5, 0.45, 0.7, 0, 0, 0, 0)
  put(main.straight, cap(main.gap, 0.5), cap(Math.abs(main.turn), 14), cap(main.absTurn, 30), cap(main.revX, 8), cap(main.revY, 8), cap(main.cross, 6), cap(main.corners.length, 10), main.solid, main.triR, main.quadR, (midX(main) - g.box[0]) / g.w - 0.5, (midY(main) - g.box[1]) / g.h - 0.5, main.diag / g.diag)

  // what surrounds the main loop, and what it holds
  const out = L ? rays(g, L) : null, inn = L ? within(g, L) : []
  let eyes = 0, mouth = 0, heart = 0
  for (let a = 0; a < inn.length; a++) {
    const p = inn[a]!
    if (p.v > 0.52 && p.k.w > 0.14 * L!.w && Math.abs(p.u - 0.5) < 0.26) mouth = 1
    if (p.s > 0.2 && centred(L!, p.k)) heart = 1
    if (p.v < 0.56 && p.s < 0.42) for (let b = a + 1; b < inn.length; b++) { const q = inn[b]!; if (q.v < 0.56 && q.s < 0.42 && Math.abs(p.v - q.v) < 0.2 && Math.abs(p.u - q.u) > 0.14 && (p.u - 0.56) * (q.u - 0.44) < 0) eyes = 1 }
  }
  put(out ? cap(out.n, 8) : 0, out ? out.sectors / 8 : 0, eyes, mouth, cap(inn.length, 6), inn.some((c) => c.s > 0.35), heart)

  // loops on top of each other (snowman) or side by side (wheels)
  let stack = 0, pair = 0
  const big = loops.filter((k) => k.diag > 0.16 * g.diag)
  for (const a of big) for (const b of big) {
    if (a === b) continue
    if (b.box[1] > midY(a) && Math.abs(midX(a) - midX(b)) < 0.35 * Math.max(a.w, b.w) && Math.abs(b.box[1] - a.box[3]) < 0.3 * Math.min(a.h, b.h)) stack++
    if (Math.abs(midY(a) - midY(b)) < 0.35 * Math.max(a.h, b.h) && Math.max(a.diag, b.diag) < 2 * Math.min(a.diag, b.diag) && Math.abs(midX(a) - midX(b)) > 0.9 * Math.max(a.w, b.w)) pair = Math.max(pair, midY(a) > g.cy ? 1 : 0.5)
  }
  const stem = !!L && L.box[3] < g.box[3] - 0.12 * g.h && m.some((k) => k !== L && k.box[3] > L.box[3] + 0.12 * g.h && k.h > k.w && Math.abs(midX(k) - midX(L)) < 0.35 * L.w)
  put(cap(stack, 2), pair, cap(humps, 3), stem, up.filter((k) => midY(k) > g.cy && k.h > 0.18 * g.h).length === 2, L ? (L.box[1] - g.box[1]) / g.h : 0, sym, flat.some((k) => k.box[1] > g.box[1] + 0.75 * g.h && k.w > 0.5 * g.w))
  put(cap(abreast(long, g.diag), 3), evenness(up), cap(shorts, 8), main.w > 2 * main.h && !main.closed ? cap(reversals(main.y, 0.02 * main.w), 10) : 0)

  // a roof on a box
  let roof = 0, box = 0
  for (const list of [m, loops]) for (const k of list) if (isQuad(k) && k.box[3] > g.box[1] + 0.8 * g.h && k.hullA > 0.12 * g.w * g.h) {
    box = 1
    for (const r of m) if (r !== k && (isTri(r) || isPeak(r)) && Math.abs(r.box[3] - k.box[1]) < 0.18 * g.h && r.w > 0.5 * k.w && r.w < 2 * k.w) roof = 1
  }
  put(roof, box, small / n)

  // a small cross near the top: a church
  let cross = 0
  for (const a of m) if (a.h > 1.3 * a.w && a.diag < 0.45 * g.diag && a.straight > 0.8) for (const b of m) if (b.w > 1.2 * b.h && b.diag < 0.45 * g.diag && b.straight > 0.8 && midX(a) > b.box[0] && midX(a) < b.box[2] && midY(b) > a.box[1] && midY(b) < a.box[3] && midY(b) < g.box[1] + 0.4 * g.h) cross = 1
  // what sticks out of the main loop: ears, a handle, a tail, a stalk, whiskers
  let earL = 0, earR = 0, side = 0, stalk = 0, tail = 0, whisk = 0
  if (L) {
    const cx = midX(L), cy = midY(L)
    for (const k of m) {
      if (k === L) continue
      const x = midX(k), y = midY(k), edge = k.box[0] > L.box[2] - 0.2 * L.w || k.box[2] < L.box[0] + 0.2 * L.w
      if (k.box[1] < L.box[1] + 0.05 * L.h && y < cy - 0.3 * L.h && k.diag > 0.12 * L.diag) {
        const t = Math.min(1, Math.max(0.05, (L.box[1] - k.box[1]) / L.h))
        if (x < cx) earL = Math.max(earL, t); else earR = Math.max(earR, t)
        if (Math.abs(x - cx) < 0.18 * L.w) stalk = 1
      }
      if (edge && Math.abs(y - cy) < 0.3 * L.h && k.h > 0.2 * L.h && k.h < 0.9 * L.h) side = 1
      if (edge && k.closed && isTri(k)) tail = 1
      if (k.straight > 0.8 && k.w > 1.2 * k.h && k.diag < 0.6 * L.diag && y > cy - 0.15 * L.h && y < cy + 0.4 * L.h && Math.abs(x - cx) > 0.2 * L.w) whisk++
    }
  }
  put(cross, earL > 0 && earR > 0, earL, earR, side, stalk, tail, cap(whisk, 6))

  // dents of the longest stroke: a crescent has one, a star five, a cloud many shallow ones, a hand four on top
  let top = 0, deep = 0, wide = 0
  for (const p of main.pockets) { if (p.ang < -0.5 && p.ang > -2.64) top++; if (p.depth > 0.1) deep++; wide = Math.max(wide, p.width) }
  put(cap(top, 6), cap(deep, 6), wide, main.pockets.length === 1, cap(main.corners.length, 5), main.closed && isRound(main), main.closed, Math.min(main.bow, 2) / 2)
  // pointed or rounded? corners against changes of direction
  put(Math.min(1.5, main.corners.length / (main.revX + main.revY + 1)))

  const by = loops.slice().sort((a, b) => b.hullA - a.hullA), a = m[0]!
  let round = 0
  for (const k of by) if (isRound(k)) round++
  put(by.length > 1 ? Math.sqrt(by[1]!.hullA / by[0]!.hullA) : 0, by.length > 2 ? Math.sqrt(by[2]!.hullA / by[0]!.hullA) : 0, cap(round, 5), by.length > 1 && Math.abs(midX(by[1]!) - midX(by[0]!)) < by[0]!.w / 2 && Math.abs(midY(by[1]!) - midY(by[0]!)) < by[0]!.h / 2)
  put(loopInk / all, lineInk / all, a.closed, a.diag / g.diag, (midY(a) - g.box[1]) / g.h - 0.5)
  // strokes that fan out from the top of an upright: palm fronds
  let fan = 0
  const post = up.reduce<Geo | null>((p, k) => (!p || k.h > p.h ? k : p), null)
  if (post) { const e = post.y[0]! < post.y[post.n - 1]! ? 0 : post.n - 1, tx = post.x[e]!, ty = post.y[e]!; for (const k of m) if (k !== post && Math.min(Math.hypot(k.x[0]! - tx, k.y[0]! - ty), Math.hypot(k.x[k.n - 1]! - tx, k.y[k.n - 1]! - ty)) < 0.12 * g.diag && k.diag > 0.15 * g.diag) fan++ }
  put(cap(fan, 6))
}

const deepest = (k: Geo) => { let d = 0; for (const p of k.pockets) if (p.depth > d) d = p.depth; return d }

/** Pairs of long strokes that run side by side: river banks, the bands of a rainbow, rails. */
function abreast(ks: Geo[], diag: number): number {
  let c = 0
  for (let i = 0; i < ks.length && i < 8; i++) for (let j = i + 1; j < ks.length && j < 8; j++) {
    const a = ks[i]!, b = ks[j]!, ea = a.n - 1, eb = b.n - 1, d = (p: number, q: number) => Math.hypot(a.x[p]! - b.x[q]!, a.y[p]! - b.y[q]!), same = d(0, 0) + d(ea, eb) < d(0, eb) + d(ea, 0)
    let s = 0, s2 = 0
    for (let q = 0; q < 8; q++) { const v = d(Math.round((q / 7) * ea), Math.round((same ? q / 7 : 1 - q / 7) * eb)) / diag; s += v; s2 += v * v }
    s /= 8
    if (s < 0.35 && s2 / 8 - s * s < 0.0081) c++
  }
  return c
}

/** 1 when uprights are evenly spaced: a fence. */
function evenness(up: Geo[]): number {
  if (up.length < 3) return 0
  const x = up.map(midX).sort((a, b) => a - b), k = x.length - 1, mean = (x[k]! - x[0]!) / k
  let v = 0
  for (let i = 0; i < k; i++) v += (x[i + 1]! - x[i]! - mean) ** 2
  return Math.max(0, 1 - Math.sqrt(v / k) / (mean + 1e-6))
}
