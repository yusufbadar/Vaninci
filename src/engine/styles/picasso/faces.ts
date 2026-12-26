/**
 * What a few crossing lines cut out of a sheet. Every line is led on at both ends until it leaves the sheet, so the
 * pieces are true planes, and a piece never has the same side of the lines as the one next to it: light against dark,
 * all the way through, as in his studios of the twenties.
 */
import { across } from '../../objects/poly.ts'
import type { CleanStroke, Scene } from '../../types.ts'
import { type Poly, area, between, bounds, clamp, crossings, inside, key, lerp, simplify, size } from './geom.ts'

export interface Face {
  p: Poly
  /** on the other side of an odd number of lines: such a piece only ever borders on pieces that are not */
  odd: boolean
  /** the lines along its edge, the longest stretch first */
  by: number[]
  /** how much of its edge is the edge of the sheet, 0..1 */
  rim: number
  k: number
}

/** The line, and how it would go on beyond both ends if nobody had stopped. */
function onward(p: ArrayLike<number>): Poly {
  const n = p.length, end = (i: number, step: number): [number, number] => {
    // its direction over the last stretch, not the hook in its last point
    let j = i, run = 0
    while (j + step >= 0 && j + step < n && run < 26) { run += Math.hypot(p[j + step]! - p[j]!, p[j + step + 1]! - p[j + 1]!); j += step }
    const dx = p[i]! - p[j]!, dy = p[i + 1]! - p[j + 1]!, m = Math.hypot(dx, dy) || 1
    return [p[i]! + (dx / m) * 2400, p[i + 1]! + (dy / m) * 2400]
  }
  return [...end(0, 2), ...Array.from(p), ...end(n - 2, -2)]
}

/** The pieces, the largest first. `fine`: how far a line may be straightened before it cuts. */
export function faces(sheet: Poly, lines: readonly ArrayLike<number>[], fine: number, least = 160): Face[] {
  type Seg = { x: number; y: number; u: number; v: number; by: number; at: number[] }
  const segs: Seg[] = [], add = (p: ArrayLike<number>, by: number, shut: boolean) => { const n = p.length; for (let i = 0; i < (shut ? n : n - 2); i += 2) { const j = (i + 2) % n; segs.push({ x: p[i]!, y: p[i + 1]!, u: p[j]!, v: p[j + 1]!, by, at: [0, 1] }) } }
  add(sheet, -1, true)
  for (const [i, l] of lines.entries()) if (l.length >= 4) add(onward(simplify(l, fine)), i, false)
  if (segs.length > 420) return []
  // where they cross; both segments remember the very same point, so that the pieces meet
  const nodes = new Map<number, number>(), X: number[] = [], Y: number[] = [], id = (x: number, y: number) => { const h = Math.round(x * 32) * 1048576 + Math.round(y * 32); let n = nodes.get(h); if (n === undefined) { n = X.length; nodes.set(h, n); X.push(x); Y.push(y) } return n }
  const marks: Map<number, number>[] = segs.map(() => new Map())
  for (let i = 0; i < segs.length; i++) for (let j = i + 1; j < segs.length; j++) {
    const a = segs[i]!, b = segs[j]!, rx = a.u - a.x, ry = a.v - a.y, sx = b.u - b.x, sy = b.v - b.y, den = rx * sy - ry * sx
    if (Math.abs(den) < 1e-9 || Math.max(a.x, a.u) < Math.min(b.x, b.u) - 0.01 || Math.max(b.x, b.u) < Math.min(a.x, a.u) - 0.01 || Math.max(a.y, a.v) < Math.min(b.y, b.v) - 0.01 || Math.max(b.y, b.v) < Math.min(a.y, a.v) - 0.01) continue
    const t = ((b.x - a.x) * sy - (b.y - a.y) * sx) / den, w = ((b.x - a.x) * ry - (b.y - a.y) * rx) / den
    if (t < 0 || t > 1 || w < 0 || w > 1) continue
    const n = id(a.x + rx * t, a.y + ry * t)
    marks[i]!.set(n, t); marks[j]!.set(n, w)
  }
  // edges between the points, both ways; what lies outside the sheet is left out
  const out: Map<number, number>[] = [], link = (a: number, b: number, by: number) => { (out[a] ??= new Map()).set(b, by) }
  for (const [i, s] of segs.entries()) {
    const on = marks[i]!; on.set(id(s.x, s.y), 0); on.set(id(s.u, s.v), 1)
    const row = [...on].sort((a, b) => a[1] - b[1])
    for (let j = 0; j + 1 < row.length; j++) {
      const a = row[j]![0], b = row[j + 1]![0]
      if (a === b || (s.by >= 0 && !inside(sheet, (X[a]! + X[b]!) / 2, (Y[a]! + Y[b]!) / 2))) continue
      if (s.by < 0 || !out[a]?.has(b)) { link(a, b, s.by); link(b, a, s.by) }
    }
  }
  // loose ends hold nothing
  for (let a = 0; a < X.length; a++) for (let n = a; out[n]?.size === 1; ) { const m: number = out[n]!.keys().next().value!; out[n]!.delete(m); out[m]!.delete(n); n = m }
  const round = out.map((m, a) => (m ? [...m.keys()].sort((p, q) => Math.atan2(Y[p]! - Y[a]!, X[p]! - X[a]!) - Math.atan2(Y[q]! - Y[a]!, X[q]! - X[a]!)) : [])), seen = new Set<number>(), found: Face[] = [], N = X.length, [cx, cy] = [sheet[0]!, sheet[1]!], c = bounds(sheet), hx = lerp(cx, c.cx, 0.004), hy = lerp(cy, c.cy, 0.004)
  for (let a = 0; a < N; a++) for (const b of round[a] ?? []) {
    if (seen.has(a * N + b)) continue
    const p: Poly = [], along = new Map<number, number>()
    let u = a, v = b, far = 0, ex = 0, ey = 0, guard = 0
    do {
      seen.add(u * N + v); p.push(X[u]!, Y[u]!)
      const l = Math.hypot(X[v]! - X[u]!, Y[v]! - Y[u]!), by = out[u]!.get(v)!
      along.set(by, (along.get(by) ?? 0) + l)
      // a point just inside its longest edge
      if (l > far) { far = l; ex = (X[u]! + X[v]!) / 2 - ((Y[v]! - Y[u]!) / l) * 0.4; ey = (Y[u]! + Y[v]!) / 2 + ((X[v]! - X[u]!) / l) * 0.4 }
      const ring = round[v]!, at = ring.indexOf(u), w = ring[(at + ring.length - 1) % ring.length]!
      u = v; v = w
    } while ((u !== a || v !== b) && ++guard < 2000)
    if (guard >= 2000 || p.length < 6 || area(p) <= 0 || size(p) < least) continue
    let cross = 0, all = 0
    for (const s of segs) if (s.by >= 0) { const rx = ex - hx, ry = ey - hy, sx = s.u - s.x, sy = s.v - s.y, den = rx * sy - ry * sx; if (Math.abs(den) < 1e-9) continue; const t = ((s.x - hx) * sy - (s.y - hy) * sx) / den, w = ((s.x - hx) * ry - (s.y - hy) * rx) / den; if (t >= 0 && t < 1 && w >= 0 && w < 1) cross++ }
    for (const l of along.values()) all += l
    const g = bounds(p)
    found.push({ p, odd: (cross & 1) === 1, by: [...along].filter(([i]) => i >= 0).sort((q, z) => z[1] - q[1]).map(([i]) => i), rim: (along.get(-1) ?? 0) / all, k: key(Math.round(g.cx / 12), Math.round(g.cy / 12)) })
  }
  return found.sort((p, q) => size(q.p) - size(p.p))
}

export interface Arrangement { sheet: Poly; faces: Face[]; lines: CleanStroke[]; /** how the ends would go on, as far as the sheet reaches */ on: Poly[]; S: number; w: number }
/** So many lines cut; what comes after them is only drawn. */
const MOST = 7
/** How often a line changes its mind, in radians. */
function turning(p: Poly): number { let t = 0; for (let i = 4; i < p.length; i += 2) { const a = Math.atan2(p[i - 1]! - p[i - 3]!, p[i - 2]! - p[i - 4]!), b = Math.atan2(p[i + 1]! - p[i - 1]!, p[i]! - p[i - 2]!), d = Math.abs(b - a); t += Math.min(d, 2 * Math.PI - d) } return t }
/** Loose lines on an empty board are no wire on a wall: they part a sheet into planes. Null for a stroke or two that cut nothing. */
export function arrangement(scene: Scene, list: readonly CleanStroke[], k: number, room = 1): Arrangement | null {
  if (scene.mood !== 'abstract' || scene.imagination <= 0.15) return null
  const all: Poly = list.flatMap((q) => Array.from(q.pts)), b = bounds(all), S = Math.max(b.w, b.h)
  if (S < 150 || Math.min(b.w, b.h) < S * 0.16) return null
  if (scene.objects.some((o) => o.kind !== 'line' && o.kind !== 'mass' && o.box.x < b.x1 + 20 && o.box.x + o.box.w > b.x0 - 20 && o.box.y < b.y1 + 20 && o.box.y + o.box.h > b.y0 - 20)) return null
  const cut: CleanStroke[] = [], ways: Poly[] = [], fine = Math.max(2, S * 0.009)
  let points = 0
  for (const q of list) if (cut.length < MOST && Math.max(q.box.w, q.box.h) > S * 0.12) { const way = simplify(q.pts, fine), n = way.length >> 1; if (points + n < 110) { cut.push(q); ways.push(way); points += n } }
  if (!cut.length) return null
  // a scribble wanders, or its lines run through one another. Straight pieces that meet at their ends are a chair, a ladder, a key: those stay bars
  const crossed = ways.reduce((n, p, i) => n + ways.slice(i + 1).filter((q) => across(p, q)).length, 0)
  if (ways.reduce((n, p) => n + turning(p), 0) < 2.6 * ways.length + 0.6 && crossed < Math.max(1, ways.length - 1)) return null
  // (the edge keeps clear of the drawing, more on one side than on the other, and stays on the board)
  const m = (S * 0.1 + 26) * room, X = (v: number) => clamp(v, 14, 986), Y = (v: number) => clamp(v, 14, 786), e = (n: number, a = 0.75, z = 1.5) => m * between(k, n, a, z), t = between(k, 200, -0.035, 0.035)
  const sheet: Poly = [X(b.x0 - e(201)), Y(b.y0 - e(202) - t * b.w), X(b.x1 + e(203)), Y(b.y0 - e(204) + t * b.w), X(b.x1 + e(205)), Y(b.y1 + e(206) + t * b.w), X(b.x0 - e(207)), Y(b.y1 + e(208) - t * b.w)]
  const pieces = faces(sheet, cut.map((q) => q.pts), fine)
  if (pieces.length < 2) return null
  const on = cut.flatMap((q) => { const p = onward(simplify(q.pts, fine)), n = p.length; return [[p[2]!, p[3]!, p[0]!, p[1]!], [p[n - 4]!, p[n - 3]!, p[n - 2]!, p[n - 1]!]].map(([x, y, u, v]) => { const h = crossings(sheet, x!, y!, u! - x!, v! - y!).find((c) => c > 0) ?? 0; return [x!, y!, lerp(x!, u!, h), lerp(y!, v!, h)] }) })
  return { sheet, faces: pieces, lines: cut, on, S, w: clamp(S * 0.017, 4, 11) }
}
