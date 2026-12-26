/** Several strokes looked at together: which of them close into loops, what lies inside, what points away. */
import { holds, isRound, measure, midX, midY, type Edges, type Geo } from './geom.ts'

export interface Group {
  m: Geo[]
  box: Edges
  w: number
  h: number
  diag: number
  cx: number
  cy: number
  /** closed strokes, and open strokes that meet end to end and close */
  loops: Geo[]
  /** strokes that meet end to end but stay open: a box drawn as an L and a bracket, a roof drawn as two lines */
  joined: Geo[]
}

export function group(m: Geo[]): Group {
  let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity
  for (const { box } of m) { a = Math.min(a, box[0]); b = Math.min(b, box[1]); c = Math.max(c, box[2]); d = Math.max(d, box[3]) }
  const w = Math.max(c - a, 1e-6), h = Math.max(d - b, 1e-6)
  const g: Group = { m, box: [a, b, c, d], w, h, diag: Math.hypot(w, h), cx: (a + c) / 2, cy: (b + d) / 2, loops: [], joined: [] }
  join(g)
  return g
}

/** Chains of the same strokes come up again and again while we look for the best split of a drawing. */
const chains = new WeakMap<Geo, { parts: Geo[]; geo: Geo }[]>()

function chain(parts: Geo[], flip: boolean[]): Geo {
  let known = chains.get(parts[0]!)
  const hit = known?.find((k) => k.parts.length === parts.length && k.parts.every((p, i) => p === parts[i]))
  if (hit) return hit.geo
  const x: number[] = [], y: number[] = []
  parts.forEach((k, j) => { for (let i = 0; i < k.n; i++) { const s = flip[j] ? k.n - 1 - i : i; x.push(k.x[s]!); y.push(k.y[s]!) } })
  const geo = measure(x, y)
  geo.of = parts
  if (!known) chains.set(parts[0]!, (known = []))
  known.push({ parts, geo })
  return geo
}

function join(g: Group) {
  const open: Geo[] = []
  for (const k of g.m) if (k.closed) { if (k.hullA > 0.0004 * g.diag * g.diag) g.loops.push(k) } else if (k.len > 0.12 * g.diag) open.push(k)
  const n = open.length
  if (n < 2 || n > 24) return
  const ex = (e: number) => { const k = open[e >> 1]!; return k.x[e & 1 ? k.n - 1 : 0]! }, ey = (e: number) => { const k = open[e >> 1]!; return k.y[e & 1 ? k.n - 1 : 0]! }
  const link: [number, number, number][] = []
  for (let a = 0; a < 2 * n; a++) for (let b = (a | 1) + 1; b < 2 * n; b++) {
    const dx = ex(a) - ex(b), dy = ey(a) - ey(b), lim = 0.09 * Math.max(open[a >> 1]!.diag, open[b >> 1]!.diag), d = dx * dx + dy * dy
    if (d < lim * lim) link.push([d, a, b])
  }
  if (!link.length) return
  link.sort((p, q) => p[0] - q[0])
  const mate = new Int8Array(2 * n).fill(-1), seen = new Uint8Array(n)
  for (const [, a, b] of link) if (mate[a]! < 0 && mate[b]! < 0) { mate[a] = b; mate[b] = a }
  for (let s = 0; s < n; s++) {
    if (seen[s]) continue
    // walk back to a free end, or all the way round
    let e = 2 * s
    for (let i = 0; i < n && mate[e]! >= 0; i++) { e = mate[e]! ^ 1; if (e >> 1 === s) break }
    const parts: Geo[] = [], flip: boolean[] = []
    let cur = e, round = false
    for (let i = 0; i < n; i++) {
      seen[cur >> 1] = 1
      parts.push(open[cur >> 1]!)
      flip.push((cur & 1) === 1)
      const next = mate[cur ^ 1]!
      if (next < 0) break
      if (next >> 1 === e >> 1) { round = true; break }
      cur = next
    }
    if (parts.length < 2) continue
    const c = chain(parts, flip)
    if (c.closed || (round && c.gap < 0.16)) { c.closed = true; g.loops.push(c) } else g.joined.push(c)
  }
}

export const biggest = (ks: Geo[]): Geo | null => { let b: Geo | null = null; for (const k of ks) if (!b || k.hullA > b.hullA) b = k; return b }

export interface Rays { n: number; /** how many of eight directions they cover */ sectors: number; ids: Geo[] }

/** Which of eight ways a stroke points away from a loop, or -1 if it does not. */
export function ray(k: Geo, hub: Geo): number {
  if (k === hub || k.len > 1.6 * hub.diag || k.diag < 0.015 * hub.diag) return -1
  const cx = midX(hub), cy = midY(hub), rx = hub.w / 2 || 1, ry = hub.h / 2 || 1, e = k.n - 1, x0 = k.x[0]! - cx, y0 = k.y[0]! - cy, x1 = k.x[e]! - cx, y1 = k.y[e]! - cy
  const r0 = Math.hypot(x0 / rx, y0 / ry), r1 = Math.hypot(x1 / rx, y1 / ry), ri = Math.min(r0, r1), ro = Math.max(r0, r1)
  if (ro < 1.12 || ri < 0.7 || ri > 3.2) return -1
  const s = r0 <= r1 ? 1 : -1, mx = (x0 + x1) / 2, my = (y0 + y1) / 2, dx = (x1 - x0) * s, dy = (y1 - y0) * s
  if (mx * dx + my * dy < 0.6 * Math.hypot(mx, my) * Math.hypot(dx, dy)) return -1 // within 53 degrees of straight out
  return ((Math.atan2(my, mx) + Math.PI) / (Math.PI / 4)) & 7
}
/** How many of the eight are taken, one bit for each. */
export function waysIn(bits: number): number { let n = 0; for (let v = bits; v; v &= v - 1) n++; return n }

/** Strokes that point away from a loop: the backbone of a sun, and a warning sign for a face. */
export function rays(g: Pick<Group, 'm'>, hub: Geo): Rays {
  const ids: Geo[] = []
  let sec = 0
  for (const k of g.m) { const way = ray(k, hub); if (way >= 0) { ids.push(k); sec |= 1 << way } }
  return { n: ids.length, sectors: waysIn(sec), ids }
}

export interface Within { k: Geo; /** centre, 0..1 across and down the loop's box */ u: number; v: number; /** size against the loop */ s: number }

/** Strokes that lie inside a loop's box. */
export function within(g: Group, hub: Geo): Within[] {
  const out: Within[] = [], pad = 0.04 * hub.diag, [a, b, c, d] = hub.box
  for (const k of g.m) {
    if (k === hub || k.diag > 0.92 * hub.diag || k.box[0] < a - pad || k.box[1] < b - pad || k.box[2] > c + pad || k.box[3] > d + pad) continue
    const x = midX(k), y = midY(k)
    if (x > a && x < c && y > b && y < d) out.push({ k, u: (x - a) / hub.w, v: (y - b) / hub.h, s: k.diag / hub.diag })
  }
  return out
}

/** A round thing in the middle of another: the heart of a flower, the iris of an eye. */
export const centred = (hub: Geo, k: Geo) => k.closed && isRound(k) && holds(hub, midX(k), midY(k)) && Math.abs(midX(k) - midX(hub)) < 0.22 * hub.w && Math.abs(midY(k) - midY(hub)) < 0.25 * hub.h
