/**
 * Polygons as flat lists x0,y0,x1,y1,... that do not repeat their first point: what is needed to find out what loose
 * lines go round (lump.ts). Everything here terminates on any input: scribbles cross themselves, marks shrink to a dot.
 */
export type Poly = number[]
export interface Bounds { x0: number; y0: number; x1: number; y1: number; w: number; h: number; cx: number; cy: number }
export const clamp = (v: number, a = 0, b = 1) => (v < a ? a : v > b ? b : v)
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t

/** One number from a few others: every choice hangs on the thing it belongs to, never on its place in a list. */
export function key(...v: number[]): number {
  let h = 0x9e3779b9
  for (const x of v) { h = Math.imul(h ^ (Math.round(x * 8) | 0), 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16 }
  return h >>> 0
}

export function area(p: ArrayLike<number>): number {
  let a = 0
  const n = p.length
  for (let i = 0, j = n - 2; i < n; j = i, i += 2) a += p[j]! * p[i + 1]! - p[i]! * p[j + 1]!
  return a / 2
}
export const size = (p: ArrayLike<number>) => Math.abs(area(p))

export function bounds(p: ArrayLike<number>): Bounds {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
  for (let i = 0; i < p.length; i += 2) { const x = p[i]!, y = p[i + 1]!; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y }
  if (x0 > x1) x0 = x1 = y0 = y1 = 0
  return { x0, y0, x1, y1, w: x1 - x0, h: y1 - y0, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2 }
}

export function inside(p: ArrayLike<number>, x: number, y: number): boolean {
  let hit = false
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
    const y0 = p[i + 1]!, y1 = p[j + 1]!
    if (y0 > y !== y1 > y && x < ((p[j]! - p[i]!) * (y - y0)) / (y1 - y0) + p[i]!) hit = !hit
  }
  return hit
}

export const length = (p: ArrayLike<number>) => { let l = 0; for (let i = 2; i < p.length; i += 2) l += Math.hypot(p[i]! - p[i - 2]!, p[i + 1]! - p[i - 1]!); return l }

/** More corners than any drawn shape has. What comes with more is thinned evenly first, or the steps below would take the square of their number. */
export const CORNERS = 1500
export const every = (n: number) => Array.from({ length: CORNERS }, (_, i) => Math.round((i * (n - 1)) / (CORNERS - 1)))
/** The same line with no more corners than that; both ends stay. */
export const few = (p: ArrayLike<number>): ArrayLike<number> => (p.length >> 1 > CORNERS ? every(p.length >> 1).flatMap((i) => [p[i * 2]!, p[i * 2 + 1]!]) : p)

/** Which points of an open line matter (Ramer-Douglas-Peucker). */
function keepers(p: ArrayLike<number>, a: number, b: number, eps: number, keep: Uint8Array) {
  const st = [a, b]
  keep[a] = keep[b] = 1
  while (st.length) {
    const j = st.pop()!, i = st.pop()!, ax = p[i * 2]!, ay = p[i * 2 + 1]!, dx = p[j * 2]! - ax, dy = p[j * 2 + 1]! - ay, l = Math.hypot(dx, dy)
    let far = eps, at = -1
    for (let k = i + 1; k < j; k++) { const x = p[k * 2]! - ax, y = p[k * 2 + 1]! - ay, d = l > 1e-6 ? Math.abs(x * dy - y * dx) / l : Math.hypot(x, y); if (d > far) { far = d; at = k } }
    if (at >= 0) { keep[at] = 1; st.push(i, at, at, j) }
  }
}

export function simplify(p: ArrayLike<number>, eps: number, closed = false): Poly {
  p = few(p)
  const n = p.length >> 1
  if (n < 4) return Array.from(p)
  const keep = new Uint8Array(n)
  if (closed) {
    // two points far apart make two open halves
    let far = 0, d = -1
    for (let i = 1; i < n; i++) { const v = Math.hypot(p[i * 2]! - p[0]!, p[i * 2 + 1]! - p[1]!); if (v > d) { d = v; far = i } }
    keepers(p, 0, far, eps, keep)
    const q: Poly = []
    for (let i = far; i <= n; i++) q.push(p[(i % n) * 2]!, p[(i % n) * 2 + 1]!)
    const k2 = new Uint8Array(q.length >> 1)
    keepers(q, 0, k2.length - 1, eps, k2)
    k2.forEach((v, i) => { if (v) keep[(far + i) % n] = 1 })
  } else keepers(p, 0, n - 1, eps, keep)
  const out: Poly = []
  for (let i = 0; i < n; i++) if (keep[i]) out.push(p[i * 2]!, p[i * 2 + 1]!)
  return out
}

/** Points no closer than `step`, no further than twice that. */
export function resample(p: ArrayLike<number>, step: number, closed = false): Poly {
  const n = p.length >> 1, out: Poly = []
  if (n < 2) return Array.from(p)
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const a = i * 2, b = ((i + 1) % n) * 2, k = Math.max(1, Math.min(200, Math.round(Math.hypot(p[b]! - p[a]!, p[b + 1]! - p[a + 1]!) / step)))
    for (let j = 0; j < k; j++) out.push(lerp(p[a]!, p[b]!, j / k), lerp(p[a + 1]!, p[b + 1]!, j / k))
  }
  if (!closed) out.push(p[n * 2 - 2]!, p[n * 2 - 1]!)
  return out
}

/** Points that stutter on one spot add nothing and upset everything downstream. */
export function tidy(p: ArrayLike<number>, least = 0.4, closed = true): Poly {
  const out: Poly = []
  for (let i = 0; i + 1 < p.length; i += 2) {
    const x = p[i]!, y = p[i + 1]!, n = out.length
    if (!Number.isFinite(x) || !Number.isFinite(y)) continue
    if (n && Math.abs(x - out[n - 2]!) + Math.abs(y - out[n - 1]!) < least) continue
    out.push(x, y)
  }
  while (closed && out.length > 2 && Math.abs(out[0]! - out[out.length - 2]!) + Math.abs(out[1]! - out[out.length - 1]!) < least) out.length -= 2
  return out
}

/**
 * Take a line that may cross itself and give back the simple loops it encloses, biggest first.
 * Whenever it runs over its own path, the piece in between is a loop of its own and is cut off.
 */
export function loops(line: ArrayLike<number>, closed: boolean, least = 60, most = 24): Poly[] {
  let p = tidy(line, 0.8, closed)
  if (p.length > 360) p = simplify(p, 1.2, closed)
  if (p.length > 520) p = simplify(p, 3.5, closed)
  if (p.length > 1200) p.length = 1200
  const out: Poly[] = [], stack: Poly = []
  const n = p.length >> 1, total = closed ? n + 1 : n
  const add = (q: Poly) => { const t = tidy(q, 0.5); if (t.length >= 6 && size(t) >= least) out.push(t) }
  for (let k = 0; k < total; k++) {
    const x = p[(k % n) * 2]!, y = p[(k % n) * 2 + 1]!
    for (let guard = 0; guard < 64; guard++) {
      const m = stack.length
      if (m < 6) break
      const ax = stack[m - 2]!, ay = stack[m - 1]!, rx = x - ax, ry = y - ay
      // nearest crossing of the new piece with what is already on the stack
      let best = 2, hit = -1, hx = 0, hy = 0
      const bx0 = Math.min(ax, x), bx1 = Math.max(ax, x), by0 = Math.min(ay, y), by1 = Math.max(ay, y)
      for (let i = 0; i + 5 < m; i += 2) {
        const cx = stack[i]!, cy = stack[i + 1]!, dx = stack[i + 2]!, dy = stack[i + 3]!
        if ((cx < bx0 && dx < bx0) || (cx > bx1 && dx > bx1) || (cy < by0 && dy < by0) || (cy > by1 && dy > by1)) continue
        const sx = dx - cx, sy = dy - cy, den = rx * sy - ry * sx
        if (Math.abs(den) < 1e-9) continue
        const t = ((cx - ax) * sy - (cy - ay) * sx) / den, u = ((cx - ax) * ry - (cy - ay) * rx) / den
        if (t > 1e-6 && t <= 1 && u >= 0 && u <= 1 && t < best) { best = t; hit = i; hx = ax + rx * t; hy = ay + ry * t }
      }
      if (hit < 0) break
      add([hx, hy, ...stack.slice(hit + 2)])
      stack.length = hit + 2
      stack.push(hx, hy)
    }
    stack.push(x, y)
  }
  if (closed) add(stack)
  out.sort((a, b) => size(b) - size(a))
  return out.slice(0, most)
}

/** The biggest simple outline in a drawn one: what is left once overshoot and little knots are gone. */
export function outline(p: ArrayLike<number>): Poly | null {
  return loops(p, true, 12, 1)[0] ?? null
}

/** Convex hull, for things that have no outline of their own. */
export function hull(p: ArrayLike<number>): Poly {
  const q: [number, number][] = []
  for (let i = 0; i + 1 < p.length; i += 2) q.push([p[i]!, p[i + 1]!])
  q.sort((a, b) => a[0] - b[0] || a[1] - b[1])
  if (q.length < 3) return q.flat()
  const half = (pts: [number, number][]) => { const h: [number, number][] = []; for (const c of pts) { while (h.length > 1) { const a = h[h.length - 2]!, b = h[h.length - 1]!; if ((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) > 0) break; h.pop() } h.push(c) } h.pop(); return h }
  return [...half(q), ...half(q.reverse())].flat()
}

/** Outlines of one value in a grid, in cells, walked with the patch on the right hand; holes come out turning the other way and are dropped. */
export function walked(grid: Uint8Array, w: number, h: number, v = 1): Poly[] {
  const on = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && grid[y * w + x] === v, seen = new Uint8Array((w + 1) * (h + 1)), out: Poly[] = []
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (!on(x, y) || on(x, y - 1) || seen[y * (w + 1) + x]) continue
    const p: Poly = []
    let px = x, py = y, dir = 0
    for (let n = 0; n < 6000; n++) {
      if (dir === 0) { if (seen[py * (w + 1) + px]) break; seen[py * (w + 1) + px] = 1 }
      p.push(px, py)
      px += dir === 0 ? 1 : dir === 2 ? -1 : 0; py += dir === 1 ? 1 : dir === 3 ? -1 : 0
      // cells ahead to the left and right of the corner just reached
      const [ax, ay] = dir === 0 ? [px, py - 1] : dir === 1 ? [px, py] : dir === 2 ? [px - 1, py] : [px - 1, py - 1], [bx, by] = dir === 0 ? [px, py] : dir === 1 ? [px - 1, py] : dir === 2 ? [px - 1, py - 1] : [px, py - 1]
      if (on(ax, ay)) dir = (dir + 3) & 3; else if (!on(bx, by)) dir = (dir + 1) & 3
      if (px === x && py === y && dir === 0) break
    }
    if (p.length >= 8 && area(p) >= 0) out.push(p)
  }
  return out
}

/** Do two lines cross in the middle of both? Where the end of one only meets the other, somebody built something. */
export function across(p: Poly, q: Poly): boolean {
  const L = length(p), M = length(q)
  for (let i = 2, a = 0; i < p.length; i += 2) {
    const x = p[i - 2]!, y = p[i - 1]!, rx = p[i]! - x, ry = p[i + 1]! - y, l = Math.hypot(rx, ry)
    for (let j = 2, b = 0; j < q.length; j += 2) {
      const u = q[j - 2]!, v = q[j - 1]!, sx = q[j]! - u, sy = q[j + 1]! - v, m = Math.hypot(sx, sy), den = rx * sy - ry * sx
      if (Math.abs(den) > 1e-9) { const t = ((u - x) * sy - (v - y) * sx) / den, w = ((u - x) * ry - (v - y) * rx) / den; if (t >= 0 && t <= 1 && w >= 0 && w <= 1) { const e = (a + l * t) / L, f = (b + m * w) / M; if (e > 0.14 && e < 0.86 && f > 0.14 && f < 0.86) return true } }
      b += m
    }
    a += l
  }
  return false
}
