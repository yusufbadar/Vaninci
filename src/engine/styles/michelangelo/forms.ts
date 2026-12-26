/** Plain shapes, trued up the way a mason would: a round thing is turned, a cornered one is dressed flat with a chamfer, a heart is one polished heart. */
import { type Path, type Scene, type SceneObject } from '../../types.ts'
import { box, curve, length, loop, resample } from '../../shapes.ts'
import { mix, rng, shade, toLab } from '../../color.ts'
import { Grain } from './body.ts'
import { type Clay, type P, type Shaped, Material, area, clamp, far, holds, lerp, ramp, sub, unit } from './clay.ts'
import { head } from './head.ts'

const RAYS = 72
interface Round { x: number; y: number; a: number; b: number; turn: number; /** how far the outline strays from it */ off: number }

/** The ellipse with the same middle, area and lie. */
function roundOf(p: Path): Round {
  const n = p.length / 2
  let A = 0, x = 0, y = 0
  for (let i = 0, j = n - 1; i < n; j = i++) { const c = p[j * 2]! * p[i * 2 + 1]! - p[i * 2]! * p[j * 2 + 1]!; A += c; x += (p[j * 2]! + p[i * 2]!) * c; y += (p[j * 2 + 1]! + p[i * 2 + 1]!) * c }
  x /= 3 * A; y /= 3 * A
  let xx = 0, xy = 0, yy = 0
  for (let i = 0, j = n - 1; i < n; j = i++) { const ax = p[j * 2]! - x, ay = p[j * 2 + 1]! - y, bx = p[i * 2]! - x, by = p[i * 2 + 1]! - y, c = ax * by - bx * ay; xx += (ax * ax + ax * bx + bx * bx) * c; yy += (ay * ay + ay * by + by * by) * c; xy += (ax * by + 2 * ax * ay + 2 * bx * by + bx * ay) * c }
  xx /= 6 * A; yy /= 6 * A; xy /= 12 * A
  const m = (xx + yy) / 2, d = Math.hypot((xx - yy) / 2, xy), a = 2 * Math.sqrt(m + d), b = 2 * Math.sqrt(Math.max(1, m - d)), turn = d < m * 0.06 ? 0 : 0.5 * Math.atan2(2 * xy, xx - yy), c = Math.cos(turn), s = Math.sin(turn)
  let off = 0
  for (let i = 0; i < n; i++) { const u = p[i * 2]! - x, v = p[i * 2 + 1]! - y; off = Math.max(off, Math.abs(Math.hypot((u * c + v * s) / a, (v * c - u * s) / b) - 1)) }
  return { x, y, a, b, turn, off }
}

/** Distance of the outline from a point inside it, along equal steps of angle. */
function rays(p: Path, x: number, y: number): number[] {
  return Array.from({ length: RAYS }, (_, k) => {
    const a = (k / RAYS) * Math.PI * 2, dx = Math.cos(a), dy = Math.sin(a)
    let best = 0
    for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) { const ex = p[i]! - p[j]!, ey = p[i + 1]! - p[j + 1]!, w = dx * ey - dy * ex; if (Math.abs(w) < 1e-6) continue; const t = ((p[j]! - x) * ey - (p[j + 1]! - y) * ex) / w, u = ((p[j]! - x) * dy - (p[j + 1]! - y) * dx) / w; if (t > 0 && u >= 0 && u <= 1) best = Math.max(best, t) }
    return best
  })
}

/** Does more than a dent of the outline lie behind another part of it, seen from the middle? */
function hidden(p: Path, r: Round, ray: readonly number[]): boolean {
  if (r.off < 0.14) return false
  const n = p.length / 2, least = 0.05 * Math.hypot(r.a, r.b)
  let behind = 0
  for (let i = 0; i < n; i++) { const u = p[i * 2]! - r.x, v = p[i * 2 + 1]! - r.y, k = (((Math.atan2(v, u) / (Math.PI * 2)) * RAYS) % RAYS + RAYS) % RAYS, a = Math.floor(k); if (Math.min(ray[a]!, ray[(a + 1) % RAYS]!) - Math.hypot(u, v) > least) behind++ }
  return behind > n * 0.05
}

/** The corners of a shape drawn with straight sides, or null if it has none to speak of. */
export function corners(p: Path): P[] | null {
  const n = p.length / 2, b = box(p), eps = 0.040 * Math.hypot(b.w, b.h), at = (i: number): P => [p[(i % n) * 2]!, p[(i % n) * 2 + 1]!]
  if (n < 6) return n > 2 ? Array.from({ length: n }, (_, i) => at(i)) : null
  // begin with the two points farthest apart
  let i0 = 0, i1 = 0, d = -1
  for (let i = 0; i < n; i++) if (far(at(0), at(i)) > d) { d = far(at(0), at(i)); i0 = i }
  d = -1
  for (let i = 0; i < n; i++) if (far(at(i0), at(i)) > d) { d = far(at(i0), at(i)); i1 = i }
  const keep: number[] = [], split = (a: number, e: number) => {
    const A = at(a), E = at(e), l = far(A, E) || 1
    let far_ = 0, k = -1
    for (let i = a + 1; i < e; i++) { const q = at(i), h = Math.abs((E[0] - A[0]) * (q[1] - A[1]) - (E[1] - A[1]) * (q[0] - A[0])) / l; if (h > far_) { far_ = h; k = i } }
    if (far_ > eps && k > 0) { split(a, k); split(k, e) } else keep.push(e)
  }
  const [lo, hi] = i0 < i1 ? [i0, i1] : [i1, i0]
  split(lo, hi); split(hi, lo + n)
  let q = keep.map((i) => at(i))
  // corners that hardly turn, or stand too close together, are slips of the hand
  for (let pass = 0; pass < 3; pass++) q = q.filter((v, i) => { const a = q[(i + q.length - 1) % q.length]!, c = q[(i + 1) % q.length]!, u = Math.atan2(v[1] - a[1], v[0] - a[0]), w = Math.atan2(c[1] - v[1], c[0] - v[0]); let t = Math.abs(w - u); if (t > Math.PI) t = 2 * Math.PI - t; return t > 0.30 && far(v, a) > eps * 1.2 })
  return q.length >= 3 && q.length <= 9 ? q : null
}

/** Was a shape with these corners drawn with straight sides? A shaking hand strays from them by a hundredth of the size; a blob, a leaf or the profile of a face by more. */
function straight(p: Path, q: readonly P[]): boolean {
  const n = p.length / 2, b = box(p)
  let sum = 0, len = 0
  for (let i = 0; i < n; i++) {
    const x = p[i * 2]!, y = p[i * 2 + 1]!, j = ((i + 1) % n) * 2, l = Math.hypot(p[j]! - x, p[j + 1]! - y)
    let off = 1e9
    q.forEach((a, k) => { const e = q[(k + 1) % q.length]!, u = e[0] - a[0], v = e[1] - a[1], t = clamp(((x - a[0]) * u + (y - a[1]) * v) / (u * u + v * v || 1)); off = Math.min(off, Math.hypot(a[0] + u * t - x, a[1] + v * t - y)) })
    sum += off * l; len += l
  }
  return sum < len * Math.hypot(b.w, b.h) * (q.length < 5 ? 0.0135 : q.length < 6 ? 0.0105 : 0.0075)
}

/** Move every side of a polygon inward. */
function inset(q: readonly P[], d: number): P[] {
  const n = q.length, way = area(q.flat()) > 0 ? 1 : -1
  return q.map((v, i) => { const a = q[(i + n - 1) % n]!, c = q[(i + 1) % n]!, l1 = far(a, v) || 1, l2 = far(v, c) || 1, n1: P = [(-(v[1] - a[1]) / l1) * way, ((v[0] - a[0]) / l1) * way], n2: P = [(-(c[1] - v[1]) / l2) * way, ((c[0] - v[0]) / l2) * way], k = 1 + n1[0] * n2[0] + n1[1] * n2[1], s = d / Math.max(0.35, k); return [v[0] + (n1[0] + n2[0]) * s, v[1] + (n1[1] + n2[1]) * s] })
}
/** straight sides with the least bit of wear on the corners */
const crisp = (q: readonly P[], r = 2.5): number[] => q.flatMap((v, i) => { const a = q[(i + q.length - 1) % q.length]!, c = q[(i + 1) % q.length]!, u = Math.min(0.3, r / (far(a, v) || 1)), w = Math.min(0.3, r / (far(v, c) || 1)); return [lerp(v[0], a[0], u), lerp(v[1], a[1], u), lerp(v[0], c[0], w), lerp(v[1], c[1], w)] })

const EARTHS = ['#b9673f', '#a88a55', '#8f8a78', '#c58f3f'], DRESSED = ['#c4b79a', '#b7a184', '#a9a79a', '#c08a5c']

/** Does something smaller stand in it? Then a slab is a frame. */
export const holding = (scene: Scene, o: SceneObject, own: number, p = o.outline): boolean => !!p && scene.objects.some((q, i) => q !== o && i !== own && q.box.w * q.box.h < o.box.w * o.box.h * 0.7 && holds(p, q.box.x + q.box.w / 2, q.box.y + q.box.h / 2))

export function plain(c: Clay, scene: Scene, o: SceneObject): boolean {
  const p = o.outline
  if (!p || p.length < 8) return false
  const seed = scene.strokes[o.strokes[0] ?? 0]?.mark ?? 0, own = o.tint ? c.look.tint(o.tint) : null, r = roundOf(p), size = Math.min(r.a, r.b)
  if (o.kind === 'heart') {
    const ray = rays(p, r.x, r.y), low = ray.reduce((m, v, k) => (v * (0.6 + 0.4 * Math.sin((k / RAYS) * Math.PI * 2)) > ray[m]! * (0.6 + 0.4 * Math.sin((m / RAYS) * Math.PI * 2)) ? k : m), 18), tilt = clamp((low / RAYS) * Math.PI * 2 - Math.PI / 2, -0.32, 0.32), b = o.box, pts: number[] = []
    // the heart every child has in mind, as large as theirs
    for (let i = 0; i < 64; i++) { const t = (i / 64) * Math.PI * 2, x = Math.sin(t) ** 3 * 0.5 * b.w * 1.02, y = (-(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) - 2.6) * (b.h / 29), a = tilt * 0.7; pts.push(b.x + b.w / 2 + x * Math.cos(a) - y * Math.sin(a), b.y + b.h / 2 + x * Math.sin(a) + y * Math.cos(a)) }
    const f = c.body([curve(pts, true, 2)], own ?? c.c('#b5452f'), Material.object, { bulge: 1, detail: 0.4, as: { fold: 0 } }), top: P = [b.x + b.w / 2, b.y + b.h * 0.20]
    c.edge(f.paths[0]!, 1.2)
    c.crease(curve([top[0], top[1], top[0] - b.w * 0.012, top[1] + b.h * 0.18, top[0] - b.w * 0.03, top[1] + b.h * 0.36], false, 8), b.w * 0.24, b.w * 0.045)
    return true
  }
  const inside = holding(scene, o, c.object), q = r.off < 0.14 ? null : corners(p)
  if (q && size > 14 && straight(p, q)) {
    // a dressed slab; if something stands in it, it is a frame round a sunk field
    const f = c.body([crisp(q)], own ?? c.c(DRESSED[Math.abs(seed) % 4]!), Material.stone, { bulge: 1, detail: 0.5, as: { fold: 0, grain: Grain.flat } }), m = clamp(size * 0.15, 7, 26)
    c.edge(f.paths[0]!, 1.1)
    if (size > 34) {
      const field = inset(q, m)
      if (inside) { const g = c.on(f, [crisp(field)], shade(f.color, -0.07), { out: -0.9, detail: 0.4 }); c.edge(g.paths[0]!, 0.8) } else { const line = crisp(field, 1.5); c.draw([...line, line[0]!, line[1]!], 0.8, { press: new Float32Array(line.length / 2 + 1).fill(0.8) }) }
    }
    return true
  }
  // turned on the wheel: nearly round becomes round, the rest keeps its own swing
  const ray = rays(p, r.x, r.y), k = r.off < 0.14 ? 0.85 : 0, pts: number[] = []
  // a shape that cannot be seen whole from its middle, a face from the side or a duck, is followed along its edge
  if (hidden(p, r, ray)) { const q = resample(p, clamp(length(p) / 90, 4, 16), true), n = q.length / 2 - 1; for (let i = 0; i < n; i++) { const a = ((i + n - 1) % n) * 2, b = ((i + 1) % n) * 2; pts.push((q[a]! + 4 * q[i * 2]! + q[b]!) / 6, (q[a + 1]! + 4 * q[i * 2 + 1]! + q[b + 1]!) / 6) } }
  else if (ray.some((v) => v < 4)) return false
  else for (let i = 0; i < RAYS; i++) { const a = (i / RAYS) * Math.PI * 2, s = (ray[(i + RAYS - 1) % RAYS]! + 2 * ray[i]! + ray[(i + 1) % RAYS]!) / 4, u = Math.cos(a - r.turn) / r.a, v = Math.sin(a - r.turn) / r.b, e = 1 / Math.hypot(u, v), l = lerp(s, e, k); pts.push(r.x + Math.cos(a) * l, r.y + Math.sin(a) * l) }
  const f = c.body([curve(pts, true, 2)], own ?? c.c(EARTHS[Math.abs(seed) % 4]!), Material.object, { bulge: 1, detail: 0.45, as: { fold: 0 } })
  c.edge(f.paths[0]!, 1.15)
  return true
}

/** The smallest shape that this one lies on, if it is small beside it: an eye, a button, a cherry. */
export function seat(scene: Scene, i: number): number {
  const { outline: p, box: b } = scene.objects[i]!
  if (!p) return -1
  const own = Math.abs(area(p)), step = Math.max(2, 2 * Math.floor(p.length / 32))
  let best = -1, least = own / 0.22
  for (let j = 0; j < i; j++) {
    const q = scene.objects[j]!
    if ((q.kind !== 'form' && q.kind !== 'heart') || !q.outline || b.x < q.box.x || b.y < q.box.y || b.x + b.w > q.box.x + q.box.w || b.y + b.h > q.box.y + q.box.h) continue
    const a = Math.abs(area(q.outline))
    if (best >= 0 ? a >= least : a < least) continue
    let all = true
    for (let k = 0; k < p.length && all; k += step) all = holds(q.outline, p[k]!, p[k + 1]!)
    if (all) { best = j; least = a }
  }
  return best
}
/** It is part of the surface there, and stands out of it: with a body of its own it would lie in a hollow. */
export function boss(c: Clay, o: SceneObject, host: Shaped, p = o.outline!): void {
  const r = roundOf(p), q = r.off < 0.14 ? null : corners(p), flat = !!q && straight(p, q), pts: number[] = []
  if (r.off < 0.2) for (let i = 0; i < 28; i++) { const a = (i / 28) * Math.PI * 2, u = Math.cos(a) * r.a, v = Math.sin(a) * r.b, x = Math.cos(r.turn), y = Math.sin(r.turn); pts.push(r.x + u * x - v * y, r.y + u * y + v * x) }
  // without a colour of its own a dot is dark, and drilled into stone; anything larger is the pale of what it lies on: an eye, a pearl
  const dot = !o.tint && r.a < 13
  if (dot && c.mode === 'marble') { c.cuts.push({ pts: Float32Array.of(r.x - 0.4, r.y, r.x + 0.4, r.y), width: Math.max(9, r.a * 1.9), h: -Math.min(13, 5 + r.a * 0.7), tool: 'cord' }); return }
  const color = dot ? c.c('#46291a') : o.tint ? c.look.tint(o.tint) : c.mode === 'marble' ? host.color : mix(host.color, c.c('#f1e6cf'), 0.62), f = c.on(host, [flat ? crisp(q!) : pts.length ? curve(pts, true, 2) : p], color, { out: 0.35, detail: 0.5, mat: Material.object })
  if (!flat && !dot) c.dome([r.x, r.y], r.a * 1.1, r.b * 1.1, Math.min(r.b * 0.55, 16), r.turn)
  // white on white, the edge has to be cut
  if (c.mode === 'marble') { const e = f.paths[0]!; c.cuts.push({ pts: Float32Array.of(...e, e[0]!, e[1]!), width: clamp(r.b * 0.28, 3, 6), h: -3.4, tool: 'groove' }) }
  c.edge(f.paths[0]!, 0.9)
}

/** One eye alone, as large as it was drawn: the rest of the colossus stands round it. */
export function colossus(c: Clay, scene: Scene, o: SceneObject) {
  const b = o.box, st = o.strokes.map((k) => scene.strokes[k]!), lid = [...st].filter((s) => s.box.w > b.w * 0.55 && s.role !== 'brow').sort((p, q) => q.box.h * q.box.w - p.box.h * p.box.w)[0]?.box ?? b, dot = st.filter((s) => s.box !== lid && s.box.w < lid.w * 0.6 && Math.abs(s.box.y + s.box.h / 2 - (lid.y + lid.h / 2)) < lid.h * 0.5).sort((p, q) => q.box.w - p.box.w)[0]?.box
  const e = clamp(lid.w / 1.16, 90, 620), mid: P = [lid.x + lid.w / 2, lid.y + lid.h / 2], left = mid[0] < 500 ? 1 : -1, look = dot ? clamp(((dot.x + dot.w / 2 - mid[0]) / lid.w) * 4, -1, 1) : 0.2, own = o.tint ? c.look.tint(o.tint) : null
  // the drawn eye is the near one of a head turned a little away
  const yaw = 0.22 * left, at: P = [mid[0] + 0.98 * Math.cos(yaw) * e * left + 0.11 * e * left, mid[1]]
  head(c, { o: at, e, yaw, pitch: 0.02, roll: 0, wide: 1, style: 'cloth', hair: c.c('#7c5226'), cloth: c.c('#8fa3ad'), skin: c.c('#d8b087'), iris: own ?? undefined, smile: 0.1, open: 0, gaze: look, soft: 0.25, seed: 3 })
}

/** The upper side of a line, from left to right: heights at even steps. */
export function skyline(p: Path, step = 4): P[] {
  const b = box(p), n = Math.max(16, Math.round(b.w / step)), out: P[] = []
  for (let k = 0; k <= n; k++) {
    const x = b.x + 0.4 + ((b.w - 0.8) * k) / n
    let top = 1e9
    for (let i = 0; i + 3 < p.length; i += 2) { const x0 = p[i]!, x1 = p[i + 2]!; if ((x0 > x) !== (x1 > x)) top = Math.min(top, p[i + 1]! + ((p[i + 3]! - p[i + 1]!) * (x - x0)) / (x1 - x0)) }
    if (top < 1e8) out.push([x, top])
  }
  return out
}

/** A long line that climbs and comes down again is the edge of a hill, whoever drew it. */
export function crested(scene: Scene, o: SceneObject): boolean {
  if (o.strokes.length !== 1) return false
  const s = scene.strokes[o.strokes[0]!]!, p = s.pts, n = p.length / 2, b = s.box
  if (b.w < 330 || b.h < 26 || b.h > b.w * 0.62 || n < 8 || s.tool === 'eraser') return false
  const way = p[2 * n - 2]! > p[0]! ? 1 : -1
  let run = 0, back = 0, top = 0
  for (let i = 1; i < n; i++) { const d = (p[i * 2]! - p[i * 2 - 2]!) * way; run += Math.abs(d); if (d < 0) back -= d; if (p[i * 2 + 1]! < p[top * 2 + 1]!) top = i }
  const a = p[1]! - b.y, e = p[2 * n - 1]! - b.y, x = (p[top * 2]! - b.x) / b.w
  return back < run * 0.06 && Math.max(a, e) > b.h * 0.7 && Math.min(a, e) > b.h * 0.3 && x > 0.12 && x < 0.88
}

/** One outline round strokes that only together make a shape: from the middle out, the farthest ink in every direction. */
function about(list: readonly Path[]): { path: Path; box: { x: number; y: number; w: number; h: number } } {
  const b = box(Float32Array.from(list.flatMap((p) => [...p]))), x = b.x + b.w / 2, y = b.y + b.h / 2, N = 160, far_ = new Array<number>(N).fill(0), pts: number[] = []
  for (const p of list) for (let i = 0; i + 3 < p.length; i += 2) { const n = Math.max(1, Math.ceil(Math.hypot(p[i + 2]! - p[i]!, p[i + 3]! - p[i + 1]!) / 2)); for (let k = 0; k < n; k++) { const u = lerp(p[i]!, p[i + 2]!, k / n) - x, v = lerp(p[i + 1]!, p[i + 3]!, k / n) - y, a = Math.round((Math.atan2(v, u) / (Math.PI * 2) + 1) * N) % N; far_[a] = Math.max(far_[a]!, Math.hypot(u, v)) } }
  for (let i = 0; i < N; i++) {
    let r = far_[i]!
    if (!r) { let a = 1, c = 1; while (a < N && !far_[(i - a + N) % N]) a++; while (c < N && !far_[(i + c) % N]) c++; r = lerp(far_[(i - a + N) % N]!, far_[(i + c) % N]!, a / (a + c)) }
    pts.push(x + Math.cos((i / N) * Math.PI * 2) * r, y + Math.sin((i / N) * Math.PI * 2) * r)
  }
  return { path: Float32Array.from(pts), box: b }
}

/**
 * A cloud drawn as a plain ring: balls of vapour rolled along the inside of it, the largest on top, and nearly flat
 * below. Whoever drew the bumps himself gets his own.
 */
function heaped(p: Path, b: { x: number; y: number; w: number; h: number }, seed: number): Path {
  const N = 72, q = resample(loop(p), Math.max(2, length(loop(p)) / N)), n = Math.min(N, q.length >> 1), at = (i: number): P => { const k = ((i % n) + n) % n; return [q[k * 2]!, q[k * 2 + 1]!] }, way = area(q) >= 0 ? 1 : -1
  let dents = 0
  for (let i = 0; i < n; i++) { const u = sub(at(i + 1), at(i - 1)), v = sub(at(i + 3), at(i + 1)), t = Math.atan2(u[0] * v[1] - u[1] * v[0], u[0] * v[0] + u[1] * v[1]) * way; if (t < 0) dents -= t / 2 }
  if (dents > 0.7) return p
  const rnd = rng(seed * 31 + 7), cx = b.x + b.w / 2, cy = b.y + b.h / 2, most = Math.min(b.h, b.w) / 2, balls: [number, number, number][] = []
  for (let i = 0; i < n;) {
    const u = unit(sub(at(i + 2), at(i - 2))), out: P = [u[1] * way, -u[0] * way], up = Math.max(0, -out[1]), r = most * (0.38 + 0.26 * up + 0.16 * rnd()) * (out[1] > 0.5 ? 0.8 : 1), s = at(i)
    const in_ = lerp(0.88, 0.66, up); balls.push([s[0] - out[0] * r * in_, s[1] - out[1] * r * in_, r])
    i += Math.max(2, Math.round((r * (1.12 + 0.22 * rnd())) / Math.max(1, length(loop(q)) / n)))
  }
  const flat = cy + b.h * 0.36, pts: number[] = []
  for (let k = 0; k < 180; k++) {
    const a = (k / 180) * Math.PI * 2, dx = Math.cos(a), dy = Math.sin(a)
    let far_ = most * 0.5
    for (const [x, y, r] of balls) { const u = x - cx, v = y - cy, on = u * dx + v * dy, off = r * r - (u * u + v * v - on * on); if (off > 0) far_ = Math.max(far_, on + Math.sqrt(off)) }
    // below it lies on a layer of colder air
    const y = cy + dy * far_; pts.push(cx + dx * far_, y > flat ? flat + (y - flat) * 0.35 : y)
  }
  return Float32Array.from(pts)
}

/** A cloud: the outline as it was drawn, rolled up inside into swellings that lie over one another. */
export function nimbus(c: Clay, scene: Scene, o: SceneObject): boolean {
  const b = o.box, drawn = o.outline
  if (!drawn || drawn.length < 16 || Math.min(b.w, b.h) < 34) return false
  const seed = scene.strokes[o.strokes[0] ?? 0]?.mark ?? 0, p = heaped(drawn, b, seed), own = o.tint ? mix(c.look.tint(o.tint), c.c('#f1ece4'), c.mode === 'marble' ? 0.62 : 0.72) : null, rnd = rng(seed * 53 + 11), f = c.body([p], o.kind === 'rain' ? c.c('#a9a4a6') : scene.objects.some((q) => q.kind === 'lightning' || q.kind === 'rain') ? mix(own ?? c.c('#a9a4a6'), c.c('#8d868b'), 0.45) : own ?? c.c('#e9e3da'), Material.cloud, { bulge: 0.75, detail: 0.35, as: { fold: 0 } }), size = Math.min(b.w, b.h * 1.3), n = clamp(Math.round((2 * (b.w + b.h)) / (size * 0.42)), 6, 16), cx = b.x + b.w / 2, cy = b.y + b.h * 0.56, lee = Math.atan2(-scene.key[1], -scene.key[0]), count = p.length / 2
  // vapour has no outline, and he piles it high
  if (c.mode !== 'fresco') c.edge(f.paths[0]!, 1)
  const roll = (x: number, y: number, r: number) => {
    if (!holds(p, x, y)) return
    c.dome([x, y], r * 1.12, r, r * (c.mode === 'fresco' ? 0.42 : 0.30))
    if (c.mode !== 'fresco' && r > 14) { const q: number[] = []; for (let i = 0; i <= 10; i++) { const a = lee + (i / 10 - 0.5) * 2.3; q.push(x + Math.cos(a) * r * 0.94, y + Math.sin(a) * r * 0.88) } c.draw(q, 0.6, { alpha: 0.55 }) }
  }
  for (let i = 0; i < n; i++) { const k = Math.floor((i / n) * count) * 2, r = size * (0.20 + 0.09 * rnd()), x = p[k]!, y = p[k + 1]!, d = Math.hypot(cx - x, cy - y) || 1; roll(x + ((cx - x) / d) * r * 0.85, y + ((cy - y) / d) * r * 0.85, r) }
  for (let i = 0; i < 3; i++) roll(cx + (i - 1) * b.w * 0.22 + 0.06 * b.w * (rnd() - 0.5), cy + 0.10 * b.h * (rnd() - 0.5), size * (0.26 + 0.07 * rnd()))
  // whatever else was drawn on it is part of it
  for (const k of o.strokes) { const s = scene.strokes[k]!; if (c.mode !== 'fresco' && s.tool !== 'eraser' && !s.closed && s.pts.length > 6 && s.box.w < b.w * 0.7) c.draw(s.pts, 0.9) }
  return true
}

/** Rain: the cloud it falls from, and every drop as large as it was drawn. */
export function shower(c: Clay, scene: Scene, o: SceneObject): boolean {
  const puffs = o.strokes.filter((k) => { const s = scene.strokes[k]!; return s.role === 'cloud' && s.tool !== 'eraser' && s.pts.length > 16 && Math.min(s.box.w, s.box.h) > 34 })
  if (!puffs.length || o.strokes.length > 60) return false
  const blue = c.c('#8fa9c9')
  for (const k of o.strokes) {
    const s = scene.strokes[k]!, p = s.pts, n = p.length
    if (puffs.includes(k) || s.tool === 'eraser' || n < 4) continue
    let run = 0, hi = 0, lo = 0
    for (let i = 2; i < n; i += 2) { run += Math.hypot(p[i]! - p[i - 2]!, p[i + 1]! - p[i - 1]!); if (p[i + 1]! < p[hi + 1]!) hi = i; if (p[i + 1]! > p[lo + 1]!) lo = i }
    const a: P = [p[hi]!, p[hi + 1]!], b: P = [p[lo]!, p[lo + 1]!], long = far(a, b), own = s.neutral ? blue : c.look.tint(s.color)
    // whatever is no drop stays the line it was
    if (long < 8 || long > 150 || (!s.closed && run > long * 1.5)) { c.draw(p, Math.max(2.2, s.size * 0.8) / c.pen, { color: own }); continue }
    const w = s.closed ? clamp(Math.min(s.box.w, long * 0.7) / 2, 4, 40) : clamp(long * 0.075, 3, 6), dx = (b[0] - a[0]) / long, dy = (b[1] - a[1]) / long, left: number[] = [], right: number[] = []
    for (const [t, r] of [[0, 0], [0.25, 0.30], [0.5, 0.64], [0.72, 0.98], [0.87, 0.92], [0.97, 0.45]] as const) { const x = a[0] + dx * long * t, y = a[1] + dy * long * t; left.push(x + dy * w * r, y - dx * w * r); if (r) right.unshift(x - dy * w * r, y + dx * w * r) }
    const f = c.body([curve([...left, b[0], b[1], ...right], true, 3)], own, Material.object, { bulge: 1, detail: 0.8, as: { fold: 0 } })
    c.edge(f.paths[0]!, 0.8)
  }
  // loops that touch are one cloud
  const heaps: number[][] = []
  for (const k of puffs) { const b = scene.strokes[k]!.box, near = heaps.filter((h) => h.some((j) => { const q = scene.strokes[j]!.box; return q.x < b.x + b.w + 12 && b.x < q.x + q.w + 12 && q.y < b.y + b.h + 12 && b.y < q.y + q.h + 12 })); for (const h of near) heaps.splice(heaps.indexOf(h), 1); heaps.push([...near.flat(), k]) }
  for (const h of heaps) { const s = scene.strokes[h[0]!]!, a = h.length === 1 && s.closed ? { path: s.pts, box: s.box } : about(h.map((k) => scene.strokes[k]!.pts)); nimbus(c, scene, { ...o, outline: a.path, box: a.box, strokes: [h[0]!] }) }
  return true
}

/** A flower pot: as wide and as high as it was drawn, both sides alike, with a rim, a foot and flutes. */
export function pot(c: Clay, scene: Scene, o: SceneObject): boolean {
  const q = o.outline ? corners(o.outline) : null, b = o.box
  if (!q || q.length < 4 || q.length > 6 || b.h < 60 || b.w < 60 || !scene.objects.some((f) => (f.kind === 'flower' || f.kind === 'tree' || f.kind === 'palm' || f.kind === 'grass') && f.box.y + f.box.h > b.y - 70 && f.box.y + f.box.h < b.y + b.h && f.box.x + f.box.w / 2 > b.x && f.box.x + f.box.w / 2 < b.x + b.w)) return false
  const order = [...q].sort((u, v) => u[1] - v[1]), top = order.slice(0, 2), low = order.slice(-2), a0 = Math.abs(top[0]![0] - top[1]![0]) / 2, a1 = Math.abs(low[0]![0] - low[1]![0]) / 2, cx = (top[0]![0] + top[1]![0] + low[0]![0] + low[1]![0]) / 4, y0 = (top[0]![1] + top[1]![1]) / 2, y1 = (low[0]![1] + low[1]![1]) / 2, H = y1 - y0
  if (Math.min(a0, a1) < 18 || H < 50 || Math.abs(top[0]![1] - top[1]![1]) > H * 0.4) return false
  const color = o.tint ? c.look.tint(o.tint) : c.c('#b4623c'), rim = clamp(H * 0.15, 10, 28), foot = clamp(H * 0.07, 6, 16), half = (t: number) => lerp(a0 * 0.93, a1, t) * (1 + 0.055 * Math.sin(Math.PI * Math.min(1, t * 1.1))), y = (t: number) => lerp(y0 + rim * 0.6, y1 - foot * 0.5, t), side = (s: number) => Array.from({ length: 13 }, (_, i): P => [cx + s * half(i / 12), y(i / 12)])
  const body = c.body([[...side(-1), ...side(1).reverse()].flat()], color, Material.object, { bulge: 1, detail: 0.5, as: { fold: 0 } })
  for (let k = -3; k <= 3; k++) { const a = k * 0.40, w = Math.cos(a); c.crease(curve([0.24, 0.45, 0.7, 0.93].flatMap((t) => [cx + Math.sin(a) * half(t), y(t)]), false, 6), half(0.5) * 0.36 * w, half(0.5) * 0.075 * w) }
  c.edge(body.paths[0]!, 1.1)
  const band = (a: number, ya: number, h: number) => { const f = c.body([crisp([[cx - a, ya], [cx + a, ya], [cx + a * 0.985, ya + h], [cx - a * 0.985, ya + h]], 4)], shade(color, 0.02), Material.object, { bulge: 0.8, detail: 0.5, as: { fold: 0 } }); c.edge(f.paths[0]!, 1) }
  band(a1 * 1.03, y1 - foot, foot)
  band(a0 * 1.05, y0, rim)
  return true
}

/** A hill or a mountain: one mass that comes up out of the ground, spurs running down to its foot. Rock keeps the marks of the claw, snow is polished. */
export function massif(c: Clay, scene: Scene, o: SceneObject): boolean {
  const lines = o.strokes.map((k) => scene.strokes[k]!).filter((s) => s.pts.length > 12 && s.tool !== 'eraser').sort((a, b) => b.box.w - a.box.w), main = lines[0]
  if (!main || main.box.w < 70) return false
  const ridge = skyline(main.pts)
  // what runs into the frame goes on behind it, and a line by itself in stone, which has no land to stand on, runs out into a plain
  const loose = o.kind === 'line'
  if (ridge.length > 1) { const a = ridge[0]!, z = ridge[ridge.length - 1]!; if (a[0] < 80) ridge.unshift([-70, a[1]]); else if (loose) ridge.unshift([-70, a[1] + 15], [a[0] * 0.5, a[1] + 13], [a[0] - 34, a[1] + 8]); if (z[0] > 920) ridge.push([1070, z[1]]); else if (loose) ridge.push([z[0] + 34, z[1] + 8], [z[0] * 0.5 + 500, z[1] + 13], [1070, z[1] + 15]) }
  const n = ridge.length
  if (n < 12) return false
  const low = Math.max(ridge[0]![1], ridge[n - 1]![1]), top = ridge.reduce((m, q) => Math.min(m, q[1]), 1e9), base = loose ? 860 : Math.min(860, Math.max(low + 6, scene.horizon < 790 ? scene.horizon + 20 : 0)), H = base - top, W = main.box.w, crayon = o.tint ? c.look.tint(o.tint) : null, [, ga, gb] = crayon ? toLab(crayon) : [0, 0, 0], own = crayon && c.mode === 'fresco' ? mix(crayon, c.c('#8b9a52'), o.kind !== 'mountain' ? 0.72 : ga < -0.03 && gb > 0.02 ? 0.45 : 0) : crayon
  // its foot goes under the land, so that it does not curl up where the two meet
  const under = !loose && (scene.mood === 'landscape' || scene.mood === 'seascape') && scene.horizon < 790 && c.mode === 'fresco' ? Math.max(base, Math.min(850, scene.horizon + 90)) : base
  if (H < 30) return false
  const body = c.body([curve([...ridge.flatMap((q) => [q[0], q[1]]), ridge[n - 1]![0] + W * 0.05, under, ridge[0]![0] - W * 0.05, under], true, 1)], own ?? c.c(c.mode === 'fresco' ? '#a3a7ab' : '#b8b4a8'), c.mode === 'fresco' ? Material.stone : loose ? Material.cloth : Material.field, { bulge: 0.75, detail: 0.5, as: { fold: loose ? 24 : 0, grain: c.mode === 'fresco' ? Grain.strands : undefined }, flow: c.mode === 'fresco' || loose ? { mode: 'angle', at: [loose ? 1.45 : -1.05], force: 1 } : undefined })
  if (c.mode !== 'marble') c.edge(curve(ridge.flatMap((q) => [q[0], q[1]]), false, 1), 1, [], { open: true })
  // spurs fan out from the crest to the foot, every other one beginning lower down, so that light and shade run in long bands; under a line by itself they are the folds of a cloth that hangs from it
  const round = o.kind !== 'mountain' && !loose, m = clamp(Math.round(W / (loose ? 66 : 88)), 2, loose ? 12 : 9), step = W / m, crest = (x: number) => { let i = 0; while (i < n - 2 && ridge[i + 1]![0] < x) i++; return ridge[i]! }
  for (let k = 0; k < m; k++) {
    const u = (k + 0.5) / m, q = crest(main.box.x + u * W), late = k % 2 ? 0.30 : 0.04, y0 = lerp(q[1], base, late), x1 = main.box.x + W / 2 + (u - 0.5) * W * 1.08, h = base - y0, s = k % 3 === 1 ? 1 : -1, pts: number[] = []
    if (h < Math.max(24, (base - q[1]) * 0.3) || base - q[1] < H * 0.34) continue
    for (let t = 0; t <= 5; t++) { const f = t / 5; pts.push(lerp(q[0], x1, late + (1 - late) * f) + s * Math.min(step * 0.16, h * 0.07) * Math.sin(f * 5.2 + k), y0 + h * f) }
    const w = Math.min(step * 0.92, h * 0.46), press = Float32Array.from({ length: 26 }, (_, i) => 0.35 + 0.65 * ramp(0, 9, i))
    if (round) { const y = lerp(q[1], base, 0.34 + 0.13 * (k % 4)), a = q[0] + (k % 2 ? 0.2 : -0.35) * step, len = step * (0.8 + 0.5 * (k % 3)); if (y < base - 14) c.crease(curve([a, y, a + len * 0.35, y + 5, a + len * 0.6, y - 3, a + len, y + 4], false, 6), 7, 3.2) } else c.pleat(curve(pts, false, 5), w * (loose ? 1.25 : 1), Math.min(30, w * (loose ? 0.40 : 0.24)), press)
  }
  // a second line across the top is the edge of the snow
  const snow = lines.slice(1).find((s) => s.role === 'snow' || (s.box.w > W * 0.12 && s.box.y > top - 4 && s.box.y + s.box.h < base - H * 0.25))
  if (snow) {
    const under = skyline(snow.pts), at = (x: number) => { let i = 0; while (i < n - 2 && ridge[i + 1]![0] < x) i++; const a = ridge[i]!, b = ridge[i + 1]!; return lerp(a[1], b[1], clamp((x - a[0]) / (b[0] - a[0] || 1))) }, keep = under.filter((q) => q[1] > at(q[0]) + 1)
    if (keep.length > 5) c.on(body, [curve([...keep.map((q): P => [q[0], at(q[0]) - 1]), ...[...keep].reverse()].flat(), true, 1)], c.c('#f4f1ea'), { out: 0.6, mat: Material.object })
  }
  return true
}
