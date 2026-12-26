/**
 * What hangs in the sky, and the few shapes all of nature is built from.
 *
 * Parts a recogniser may give (every one optional; the defaults are worked out from the outline and strokes):
 *
 *   sun        disc      [cx, cy, r]
 *   moon       disc      [cx, cy, r]                       the whole disc, also of a crescent
 *              crescent  [ax, ay, bx, by, ox, oy, ix, iy]  the two horns, a point on the round edge, one on the hollow edge
 *   star       disc      [cx, cy, r]                       r reaches the tips
 *   rainbow    arc       [cx, cy, rOuter, rInner, a0, a1]  radians, left foot to right foot, top is -PI/2
 *   rain       fall      [dx, dy]                          which way it falls, any length
 *   lightning  bolt      [x0, y0, x1, y1, ...]             corners, from the cloud down
 *   cloud, bird          nothing
 *
 * Stroke roles read here: sun outline, disc, ray; moon outline, crater; rain drop, cloud; lightning bolt, branch;
 * cloud outline; bird outline, wing. Any other role is traced as it was drawn, with these exceptions:
 *   on the disc of a sun or moon   it is a face: dots stay dots, lines swell in the middle
 *   on the rim of a cloud          it is a piece of the outline and becomes a puff; well inside it is a fold
 *   arcs under a rainbow           belong to it, also when they were left without an object (see Easel.taken)
 * Rain falls out of the cloud object above it, else out of a wide closed stroke of its own, else out of a cloud we add.
 */
import { chroma, hex, hue, lightness, mix, shade } from '../color.ts'
import type { Easel } from '../compose.ts'
import { box, circle, curve, ellipse, length, path, resample } from '../shapes.ts'
import { Material, type CleanStroke, type Path, type RGB, type SceneObject } from '../types.ts'

/* ------------------------------------------------------------------ shapes nature is made of */

export const clamp = (v: number, a = 0, b = 1) => (v < a ? a : v > b ? b : v)
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t
/** 0 up to a, 1 from b on, smooth between. Whatever imagination adds arrives through this, so nothing pops. */
export const ease = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t) }

/** Smooth noise along a line, 0..1; the same seed gives the same line for ever. */
export function noise(seed: number): (x: number) => number {
  const s = Math.imul(seed | 0, 0x9e3779b1)
  const at = (i: number) => { let h = Math.imul((i + 7919) ^ s, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); return ((h ^ (h >>> 16)) >>> 0) / 4294967296 }
  return (x) => { const i = Math.floor(x), f = x - i; return lerp(at(i), at(i + 1), f * f * (3 - 2 * f)) }
}

/** Signed area; shapes that share one fill must all turn the same way or they cut holes in each other. */
export function area(p: Path): number {
  let a = 0
  for (let i = 0, n = p.length; i < n; i += 2) a += p[i]! * p[(i + 3) % n]! - p[(i + 2) % n]! * p[i + 1]!
  return a / 2
}
export function reversed(p: Path): Path {
  const n = p.length, out = new Float32Array(n)
  for (let i = 0; i < n; i += 2) { out[i] = p[n - 2 - i]!; out[i + 1] = p[n - 1 - i]! }
  return out
}
export const wound = (p: Path): Path => (area(p) < 0 ? reversed(p) : p)

/** Close a left-to-right line down to a floor. */
export function under(p: Path, floor: number): Path {
  const n = p.length, out = new Float32Array(n + 4)
  out.set(p); out[n] = p[n - 2]!; out[n + 1] = floor; out[n + 2] = p[0]!; out[n + 3] = floor
  return out
}

export function inside(p: Path, x: number, y: number): boolean {
  let hit = false
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
    const y0 = p[i + 1]!, y1 = p[j + 1]!
    if (y0 > y !== y1 > y && x < ((p[j]! - p[i]!) * (y - y0)) / (y1 - y0) + p[i]!) hit = !hit
  }
  return hit
}

/** Leftmost and rightmost edge of a closed shape at height y. */
export function span(p: Path, y: number): [number, number] | null {
  let a = Infinity, b = -Infinity
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
    const y0 = p[i + 1]!, y1 = p[j + 1]!
    if (y0 > y === y1 > y) continue
    const x = ((p[j]! - p[i]!) * (y - y0)) / (y1 - y0) + p[i]!
    if (x < a) a = x
    if (x > b) b = x
  }
  return a <= b ? [a, b] : null
}

/** The part of a closed shape above (-1) or below (1) the line y = f(x), following that line where it cuts. */
export function cut(p: Path, f: (x: number) => number, side: 1 | -1, step = 12): Path {
  const out: number[] = [], n = p.length
  const along = (a: number, b: number) => {
    if (a < b) for (let x = Math.ceil(a / step) * step; x < b; x += step) out.push(x, f(x))
    else for (let x = Math.floor(a / step) * step; x > b; x -= step) out.push(x, f(x))
  }
  let px = p[n - 2]!, py = p[n - 1]!, pd = (py - f(px)) * side, left: number | null = null, first: number | null = null
  for (let i = 0; i < n; i += 2) {
    const x = p[i]!, y = p[i + 1]!, d = (y - f(x)) * side
    if (pd >= 0 !== d >= 0) {
      const cx = lerp(px, x, pd / (pd - d))
      if (pd >= 0) { out.push(cx, f(cx)); left = cx }
      else { if (left !== null) along(left, cx); else first = cx; out.push(cx, f(cx)); left = null }
    }
    if (d >= 0) out.push(x, y)
    px = x; py = y; pd = d
  }
  if (left !== null && first !== null) along(left, first)
  return path(out)
}

/** A band along a line, `width(t)` wide from its first point (t 0) to its last (t 1): stems, roads, trunks, wings. */
export function ribbon(c: ArrayLike<number>, width: (t: number) => number): Path {
  const n = c.length >> 1, out = new Float32Array(n * 4)
  for (let i = 0; i < n; i++) {
    const p = Math.max(0, i - 1) * 2, q = Math.min(n - 1, i + 1) * 2
    const dx = c[q]! - c[p]!, dy = c[q + 1]! - c[p + 1]!, l = Math.sqrt(dx * dx + dy * dy) || 1, w = width(n > 1 ? i / (n - 1) : 0) / 2
    const x = c[i * 2]!, y = c[i * 2 + 1]!, k = (n * 2 - 1 - i) * 2
    out[i * 2] = x + (dy / l) * w; out[i * 2 + 1] = y - (dx / l) * w
    out[k] = x - (dy / l) * w; out[k + 1] = y + (dx / l) * w
  }
  return out
}

/** An uneven round patch, as a loaded brush leaves it. */
export function blob(cx: number, cy: number, rx: number, ry: number, rnd: () => number, n = 9, rough = 0.2): Path {
  const p = new Float64Array(n * 2), out = new Float32Array(n * 6)
  for (let i = 0; i < n; i++) { const a = ((i + (rnd() - 0.5) * 0.5) / n) * Math.PI * 2, k = 1 - rough * rnd(); p[i * 2] = cx + Math.cos(a) * rx * k; p[i * 2 + 1] = cy + Math.sin(a) * ry * k }
  // curve(p, true, 3) with its weights worked out: this is the shape drawn most often
  for (let i = 0; i < n * 2; i++) {
    const a = p[(i - 2 + n * 2) % (n * 2)]!, b = p[i]!, c = p[(i + 2) % (n * 2)]!, d = p[(i + 4) % (n * 2)]!, k = (i >> 1) * 6 + (i & 1)
    out[k] = b; out[k + 2] = (-2 * a + 21 * b + 9 * c - d) / 27; out[k + 4] = (-a + 9 * b + 21 * c - 2 * d) / 27
  }
  return out
}

/** Points evenly spaced along a closed outline. */
export function around(p: Path, step: number): Path {
  const m = p.length, far = (i: number) => { const j = (i + 2) % m, dx = p[j]! - p[i]!, dy = p[j + 1]! - p[i + 1]!; return Math.sqrt(dx * dx + dy * dy) }
  let all = 0
  for (let i = 0; i < m; i += 2) all += far(i)
  const n = Math.max(2, Math.round(all / step)), gap = all / n, out = new Float32Array(n * 2)
  let i = 0, at = 0, l = far(0)
  for (let k = 0; k < n; k++) {
    const want = k * gap
    while (at + l < want && i < m - 2) { at += l; i += 2; l = far(i) }
    const j = (i + 2) % m, t = l > 0 ? Math.min(1, (want - at) / l) : 0
    out[k * 2] = p[i]! + (p[j]! - p[i]!) * t; out[k * 2 + 1] = p[i + 1]! + (p[j + 1]! - p[i + 1]!) * t
  }
  return out
}

/** A long shape pointed at both ends: ripples, streaks of cloud, glitter. */
export function lens(cx: number, cy: number, w: number, h: number, lift = 0): Path {
  const n = 8, out = new Float32Array(n * 4)
  for (let i = 0; i < n * 2; i++) {
    const back = i >= n, t = back ? 2 - i / n : i / n, y = Math.sin(t * Math.PI)
    out[i * 2] = cx + (t - 0.5) * w; out[i * 2 + 1] = cy - lift * y + (back ? 1 : -1) * y * h * 0.5
  }
  return out
}

/** Highs and lows of a wobbly row of numbers in turn, ignoring wobbles smaller than `least`. */
export function turns(v: ArrayLike<number>, least: number): { i: number; high: boolean }[] {
  const out: { i: number; high: boolean }[] = []
  let lo = 0, hi = 0, dir = 0
  for (let i = 1; i < v.length; i++) {
    if (v[i]! > v[hi]!) hi = i
    if (v[i]! < v[lo]!) lo = i
    if (dir >= 0 && v[hi]! - v[i]! > least) { out.push({ i: hi, high: true }); dir = -1; lo = i }
    else if (dir <= 0 && v[i]! - v[lo]! > least) { out.push({ i: lo, high: false }); dir = 1; hi = i }
  }
  out.push(dir >= 0 ? { i: hi, high: true } : { i: lo, high: false })
  return out
}

/** The outline round a scribble or a handful of loose strokes. */
export function hull(ps: Path[], n = 32): Path {
  const bs = ps.map(box), x0 = Math.min(...bs.map((q) => q.x)), y0 = Math.min(...bs.map((q) => q.y)), b = { x: x0, y: y0, w: Math.max(...bs.map((q) => q.x + q.w)) - x0, h: Math.max(...bs.map((q) => q.y + q.h)) - y0 }, cx = b.x + b.w / 2, cy = b.y + b.h / 2, rx = Math.max(4, b.w / 2), ry = Math.max(4, b.h / 2)
  const r = new Array<number>(n).fill(0)
  for (const p of ps) for (let i = 0; i < p.length; i += 2) {
    const x = (p[i]! - cx) / rx, y = (p[i + 1]! - cy) / ry, k = Math.round(((Math.atan2(y, x) / Math.PI + 1) / 2) * n) % n
    r[k] = Math.max(r[k]!, Math.hypot(x, y))
  }
  const out: number[] = []
  for (let i = 0; i < n; i++) {
    let v = r[i]!
    if (!v) { let a = 1, z = 1; while (!r[(i - a + n) % n] && a < n) a++; while (!r[(i + z) % n] && z < n) z++; v = lerp(r[(i - a + n) % n]!, r[(i + z) % n]!, a / (a + z)) }
    v = Math.max(v, (r[(i + 1) % n]! + r[(i - 1 + n) % n]!) * 0.47)
    const a = (i / n) * Math.PI * 2 - Math.PI
    out.push(cx + Math.cos(a) * v * rx, cy + Math.sin(a) * v * ry)
  }
  return path(out)
}

/** Tips of a lobed outline seen from its middle (petals, fronds, bumps of a crown), clockwise. */
export function tips(p: Path, cx: number, cy: number, least: number): { x: number; y: number; a: number; r: number }[] {
  const n = p.length / 2, d = new Float32Array(n + 1)
  let start = 0
  const at = (i: number) => Math.hypot(p[(i % n) * 2]! - cx, p[(i % n) * 2 + 1]! - cy)
  for (let i = 1; i < n; i++) if (at(i) < at(start)) start = i
  for (let i = 0; i <= n; i++) d[i] = at(start + i)
  return turns(d, least).filter((t) => t.high).map(({ i }) => { const k = ((start + i) % n) * 2, x = p[k]!, y = p[k + 1]!; return { x, y, a: Math.atan2(y - cy, x - cx), r: d[i]! } })
}

/** The strokes of an object that play one of these parts. */
export const playing = (e: Easel, o: SceneObject, ...roles: string[]): CleanStroke[] => o.strokes.map((k) => e.scene.strokes[k]!).filter((s) => roles.includes(s.role))
export const strokesOf = (e: Easel, o: SceneObject): CleanStroke[] => o.strokes.map((k) => e.scene.strokes[k]!)

/** Is this the stroke the outline was taken from? The recogniser may have cleaned it once more, so the place counts, not the array. */
export function same(o: SceneObject, s: CleanStroke): boolean {
  if (!o.outline) return false
  if (s.pts === o.outline) return true
  const a = box(o.outline), b = s.box, slack = 4 + 0.06 * Math.max(a.w, a.h)
  return Math.abs(a.x - b.x) < slack && Math.abs(a.y - b.y) < slack && Math.abs(a.w - b.w) < slack * 1.5 && Math.abs(a.h - b.h) < slack * 1.5
}

/** Corners of a hand-drawn zigzag, found again after smoothing. A line far longer than any bolt is looked at in 600 steps. */
export function corners(line: Path, slack: number): number[] {
  const p = line.length > 1200 ? resample(line, (length(line) || 1) / 599) : line, last = p.length / 2 - 1, keep = new Set([0, last]), open: [number, number][] = [[0, last]]
  while (open.length) {
    const [a, b] = open.pop()!, ax = p[a * 2]!, ay = p[a * 2 + 1]!, dx = p[b * 2]! - ax, dy = p[b * 2 + 1]! - ay, l = Math.hypot(dx, dy)
    let far = 0, at = -1
    for (let i = a + 1; i < b; i++) { const d = l > 1 ? Math.abs((p[i * 2]! - ax) * dy - (p[i * 2 + 1]! - ay) * dx) / l : Math.hypot(p[i * 2]! - ax, p[i * 2 + 1]! - ay); if (d > far) { far = d; at = i } }
    if (at > 0 && far > slack) { keep.add(at); open.push([a, at], [at, b]) }
  }
  return [...keep].sort((a, b) => a - b).flatMap((i) => [p[i * 2]!, p[i * 2 + 1]!])
}

/** Points on the arc that starts at a, passes q and ends at b. */
function arcThrough(ax: number, ay: number, qx: number, qy: number, bx: number, by: number, n = 18): { pts: number[]; c: [number, number, number] | null } {
  const d = 2 * (ax * (qy - by) + qx * (by - ay) + bx * (ay - qy)), line = [ax, ay, qx, qy, bx, by]
  if (Math.abs(d) < Math.hypot(bx - ax, by - ay) * 2) return { pts: [...curve(line)], c: null }
  const A = ax * ax + ay * ay, Q = qx * qx + qy * qy, B = bx * bx + by * by
  const cx = (A * (qy - by) + Q * (by - ay) + B * (ay - qy)) / d, cy = (A * (bx - qx) + Q * (ax - bx) + B * (qx - ax)) / d, r = Math.hypot(ax - cx, ay - cy)
  const turn = (v: number) => ((v % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)
  const a0 = Math.atan2(ay - cy, ax - cx), full = turn(Math.atan2(by - cy, bx - cx) - a0), part = turn(Math.atan2(qy - cy, qx - cx) - a0), sweep = part <= full ? full : full - Math.PI * 2, pts: number[] = []
  for (let i = 0; i <= n; i++) { const a = a0 + (sweep * i) / n; pts.push(cx + Math.cos(a) * r, cy + Math.sin(a) * r) }
  return { pts, c: [cx, cy, r] }
}

/* ------------------------------------------------------------------ sun, moon, stars */

const middle = (o: SceneObject) => [o.box.x + o.box.w / 2, o.box.y + o.box.h / 2] as const

/** Where the disc is. Spikes drawn in one line with it are told apart: the disc is what they stand on. */
function discOf(e: Easel, o: SceneObject): [number, number, number] {
  const d = o.parts.disc
  if (d) return [d[0]!, d[1]!, Math.max(3, d[2]!)]
  const p = playing(e, o, 'disc', 'outline').find((s) => s.closed)?.pts ?? o.outline
  if (!p) { const [x, y] = middle(o), some = strokesOf(e, o).length > 3; return [x, y, Math.max(3, (Math.min(o.box.w, o.box.h) / 2) * (some ? 0.55 : 1))] }
  const b = box(p), cx = b.x + b.w / 2, cy = b.y + b.h / 2, r: number[] = []
  for (let i = 0; i < p.length; i += 2) r.push(Math.hypot(p[i]! - cx, p[i + 1]! - cy))
  const n = tips(p, cx, cy, Math.max(b.w, b.h) * 0.035).length
  r.sort((x, y) => x - y)
  const mid = r[r.length >> 1]!, low = r[Math.floor(r.length * 0.12)]!, high = r[Math.floor(r.length * 0.95)]!
  // spikes in the outline itself: the disc is what they stand on
  return [cx, cy, Math.max(3, high > low * 1.5 || (n >= 7 && high > low * 1.12) ? low * 1.03 : mid)]
}

/** The disc and its rays. Haloes, rings and glow belong to each artist (see Style.compose). */
/** What was drawn on the disc itself, a face more often than not: dots stay dots, lines swell in the middle. */
function features(e: Easel, i: number, marks: CleanStroke[], c: RGB, r: number) {
  const ink = mix(e.look.contour(c, e.scene.night), c, 0.3), dots = marks.filter((s) => Math.max(s.box.w, s.box.h) < Math.max(9, r * (s.closed ? 0.42 : 0.14))), least = clamp(r * 0.045, 2.6, 8)
  if (dots.length) e.fill({ paths: dots.map((s) => ellipse(s.box.x + s.box.w / 2, s.box.y + s.box.h / 2, Math.max(least, s.box.w / 2), Math.max(least, s.box.h / 2))), color: ink, mat: Material.object, detail: 1 })
  for (const s of marks) if (!dots.includes(s)) streak(e, i, s.closed ? [...s.pts, s.pts[0]!, s.pts[1]!] : s.pts, clamp(r * 0.075, 3.2, 12), ink, (t) => (s.closed ? 0.9 : 0.4 + 0.75 * Math.sin(Math.PI * t)))
}
/** True when a stroke lies wholly within a circle and does not go round its middle. */
function upon(s: CleanStroke, cx: number, cy: number, r: number): boolean {
  for (let k = 0; k < s.pts.length; k += 2) if (Math.hypot(s.pts[k]! - cx, s.pts[k + 1]! - cy) > r) return false
  return !(s.closed && inside(s.pts, cx, cy) && s.box.w > r)
}

export function sun(e: Easel, o: SceneObject, i: number) {
  const [cx, cy, r] = discOf(e, o), c = e.color(o, 'sun'), sky = e.behind(cy)
  const rays: Path[] = [], face: CleanStroke[] = []
  let ring: Path | null = null
  for (const s of strokesOf(e, o)) {
    const p = s.pts, n = p.length, b = s.box
    if (s.role !== 'ray' && s.role !== 'disc' && !same(o, s) && upon(s, cx, cy, r * 0.93)) { face.push(s); continue }
    const a = Math.hypot(p[0]! - cx, p[1]! - cy), z = Math.hypot(p[n - 2]! - cx, p[n - 1]! - cy)
    if (s.closed && inside(p, cx, cy)) {
      // a crown of spikes drawn round the disc, or with it
      if (Math.max(b.w, b.h) > r * 2.12 && tips(p, cx, cy, r * 0.07).length >= 5) ring = p
    } else if (Math.abs(a - z) > Math.max(4, r * 0.12) && Math.max(a, z) < r * 6 && s.thin) rays.push(ribbon(resample(z > a ? p : reversed(p), 14), (t) => Math.max(4.5, s.size * 1.1, r * 0.17) * (1 - 0.82 * t)))
    else if (!s.closed && s.role !== 'outline' && s.role !== 'disc') e.trace(o, i, c, (q) => q === s)
  }
  const beam = { color: mix(c, sky, 0.12), color2: mix(c, sky, 0.42), grad: [cx, cy, r, r * 2.4] as [number, number, number, number], radial: true, mat: Material.light, glow: 0.3, detail: 0.7, flow: { mode: 'rays' as const, at: [cx, cy] as [number, number] } }
  if (ring) e.fill({ ...beam, paths: [ring] })
  if (rays.length) e.fill({ ...beam, paths: rays })
  e.fill({ paths: [circle(cx, cy, r, 40)], color: shade(c, 0.07), color2: mix(c, e.role('sunGlow'), 0.45), grad: [cx, cy, r * 0.25, r * 1.05], radial: true, mat: Material.light, glow: 1, detail: 0.5, flow: { mode: 'swirl', at: [cx, cy] } })
  if (face.length) features(e, i, face, c, r)
}

/** The deepest hollow in a closed line: its two lips, the point farthest in, and how deep it goes. */
function hollow(p: Path): { a: number; b: number; at: number; deep: number; wide: number } | null {
  const n = p.length / 2, ids = Array.from({ length: n }, (_, i) => i).sort((i, j) => p[i * 2]! - p[j * 2]! || p[i * 2 + 1]! - p[j * 2 + 1]!)
  const turn = (o: number, a: number, b: number) => (p[a * 2]! - p[o * 2]!) * (p[b * 2 + 1]! - p[o * 2 + 1]!) - (p[a * 2 + 1]! - p[o * 2 + 1]!) * (p[b * 2]! - p[o * 2]!)
  const half = (list: number[]) => { const h: number[] = []; for (const i of list) { while (h.length > 1 && turn(h[h.length - 2]!, h[h.length - 1]!, i) <= 0) h.pop(); h.push(i) } h.pop(); return h }
  const rim = [...half(ids), ...half([...ids].reverse())].sort((i, j) => i - j)
  let best: { a: number; b: number; at: number; deep: number; wide: number } | null = null
  for (let k = 0; k < rim.length; k++) {
    const a = rim[k]!, b = rim[(k + 1) % rim.length]!, dx = p[b * 2]! - p[a * 2]!, dy = p[b * 2 + 1]! - p[a * 2 + 1]!, l = Math.hypot(dx, dy)
    if (l < 1) continue
    for (let i = (a + 1) % n; i !== b; i = (i + 1) % n) { const d = Math.abs((p[i * 2]! - p[a * 2]!) * dy - (p[i * 2 + 1]! - p[a * 2 + 1]!) * dx) / l; if (!best || d > best.deep) best = { a, b, at: i, deep: d, wide: l } }
  }
  return best
}

/** A crescent redrawn true: horns where the visitor put them, and two clean arcs between. Null for a full moon. */
function crescentOf(e: Easel, o: SceneObject): { shape: Path; disc: [number, number, number] } | null {
  const given = o.parts.crescent
  let q = given && given.length >= 8 ? given : null
  if (!q) {
    let p = o.outline
    if (!p) {
      // two arcs that share their ends
      const [a, b] = strokesOf(e, o).filter((s) => s.role !== 'crater').sort((x, y) => y.pts.length - x.pts.length)
      if (!a) return null
      if (b && b.pts.length > a.pts.length * 0.4) {
        const n = a.pts.length, near = Math.hypot(a.pts[n - 2]! - b.pts[0]!, a.pts[n - 1]! - b.pts[1]!) < Math.hypot(a.pts[n - 2]! - b.pts[b.pts.length - 2]!, a.pts[n - 1]! - b.pts[b.pts.length - 1]!)
        p = path([...a.pts, ...(near ? b.pts : reversed(b.pts))])
      } else p = a.pts
    }
    if (p.length < 12) return null
    const n = p.length / 2, h = hollow(p), size = Math.hypot(box(p).w, box(p).h)
    let a = 0, b = 0
    if (h && h.deep > size * 0.075 && h.wide > size * 0.3) { a = h.a; b = h.b } else {
      // no hollow: a half moon has one straight side between its horns
      const step = Math.max(1, Math.floor(n / 44))
      let far = 0
      for (let i = 0; i < n; i += step) for (let j = i + step; j < n; j += step) { const d = Math.hypot(p[i * 2]! - p[j * 2]!, p[i * 2 + 1]! - p[j * 2 + 1]!); if (d > far) { far = d; a = i; b = j } }
    }
    const ax = p[a * 2]!, ay = p[a * 2 + 1]!, wide = Math.hypot(p[b * 2]! - ax, p[b * 2 + 1]! - ay)
    if (wide < 8) return null
    const ux = (p[b * 2]! - ax) / wide, uy = (p[b * 2 + 1]! - ay) / wide
    // how far each of the two sides strays from the line between the horns
    const reach = (i0: number, i1: number) => { let best = 0; for (let i = i0; i !== i1; i = (i + 1) % n) { const d = (p[i * 2]! - ax) * uy - (p[i * 2 + 1]! - ay) * ux; if (Math.abs(d) > Math.abs(best)) best = d } return best }
    const s = reach(a, b), t = reach(b, a), out = Math.abs(s) > Math.abs(t) ? s : t, inn = out === s ? t : s
    if (inn / (out || 1) < -0.45) return null
    // the hollow is measured from the line, so that a wobble does not become a second horn
    const k = clamp(inn / (out || 1), -0.1, 0.74) * out, mx = ax + ux * wide * 0.5, my = ay + uy * wide * 0.5
    q = [ax, ay, ax + ux * wide, ay + uy * wide, mx + uy * out, my - ux * out, mx + uy * k, my - ux * k]
  }
  const [ax, ay, bx, by, ox, oy, ix, iy] = q as [number, number, number, number, number, number, number, number]
  const outer = arcThrough(ax, ay, ox, oy, bx, by), inner = arcThrough(bx, by, ix, iy, ax, ay, 14)
  const c = outer.c ?? [(ax + bx) / 2, (ay + by) / 2, Math.hypot(bx - ax, by - ay) / 2]
  return { shape: path([...outer.pts, ...inner.pts.slice(2, -2)]), disc: [c[0], c[1], Math.min(c[2], Math.hypot(bx - ax, by - ay))] }
}

export function moon(e: Easel, o: SceneObject, i: number) {
  const c = e.color(o, 'moon'), horned = crescentOf(e, o)
  if (horned) {
    const [cx, cy, r] = horned.disc, k = lerp(0.1, 0.035, ease(20, 90, r)), night = (y: number) => mix(e.behind(y), e.role('moonGlow'), k)
    // the dark of the moon hides whatever glow an artist puts behind it, and is a breath lighter than the sky at that height
    e.fill({ paths: [circle(cx, cy, r * 0.985, 36)], color: night(cy - r), color2: night(cy + r), grad: [0, cy - r, 0, cy + r], mat: Material.light, glow: 0.12, detail: 0.5, flow: { mode: 'swirl', at: [cx, cy] } })
    e.fill({ paths: [horned.shape], color: shade(c, 0.05), color2: mix(c, e.role('moonGlow'), 0.35), grad: [cx, cy, r * 1.0, r * 0.35], radial: true, mat: Material.light, glow: 1, detail: 0.75, flow: { mode: 'swirl', at: [cx, cy] } })
    const face = strokesOf(e, o).filter((s) => s.role !== 'outline' && !same(o, s) && Math.max(s.box.w, s.box.h) < r * 0.8 && upon(s, cx, cy, r * 1.05))
    if (face.length) features(e, i, face, c, r)
    return
  }
  const [cx, cy, r] = o.parts.disc ? discOf(e, o) : o.outline ? discOf(e, o) : [...middle(o), Math.max(3, Math.max(o.box.w, o.box.h) / 2)] as [number, number, number]
  e.fill({ paths: [circle(cx, cy, r, 40)], color: shade(c, 0.05), color2: mix(c, e.role('moonGlow'), 0.5), grad: [cx + e.scene.key[0] * r * 0.3, cy - r * 0.25, r * 0.3, r * 1.25], radial: true, mat: Material.light, glow: 1, detail: 0.6, flow: { mode: 'swirl', at: [cx, cy] } })
  if (r < 24) return
  const own = strokesOf(e, o).filter((s) => (s.role === 'crater' || !same(o, s)) && s.box.w < r * 1.3 && s.box.h < r * 1.3 && Math.hypot(s.box.x + s.box.w / 2 - cx, s.box.y + s.box.h / 2 - cy) < r)
  // rings are craters, open lines are the man in the moon
  const lines = own.filter((s) => s.role !== 'crater' && !s.closed && s.box.w + s.box.h > r * 0.25), face = lines.length ? own.filter((s) => s.role !== 'crater' && Math.max(s.box.w, s.box.h) < r * (s.closed ? 0.42 : 9)) : [], drawn = own.filter((s) => !face.includes(s))
  const seas = drawn.length ? drawn.map((s) => blob(s.box.x + s.box.w / 2, s.box.y + s.box.h / 2, Math.max(5, s.box.w / 2), Math.max(5, s.box.h / 2), e.rnd))
    : !face.length && e.scene.imagination > 0.2 ? [[-0.3, -0.22, 0.3], [0.24, -0.34, 0.2], [0.1, 0.32, 0.26], [-0.42, 0.24, 0.14]].map(([x, y, k]) => blob(cx + x! * r, cy + y! * r, k! * r, k! * r * 0.8, e.rnd)) : []
  if (seas.length) e.fill({ paths: seas, color: mix(c, e.role('cloudShade'), 0.3 * (drawn.length ? 1.25 : ease(0.2, 0.7, e.scene.imagination))), mat: Material.light, glow: 0.8, detail: 0.7, flow: { mode: 'swirl', at: [cx, cy] } })
  if (face.length) features(e, i, face, c, r)
}

/**
 * The points of a star, where the visitor put them: along its outline, at the ends of crossed lines, or at the corners
 * of the kind that is drawn in one go across the middle.
 */
export function starShape(all: CleanStroke[], cx: number, cy: number, R: number): Path {
  const one = all.length === 1 && all[0]!.pts.length > 16 ? all[0]! : null
  if (one?.closed) {
    let round = 0
    for (let k = 2, p = one.pts; k < p.length; k += 2) { const d = Math.atan2(p[k + 1]! - cy, p[k]! - cx) - Math.atan2(p[k - 1]! - cy, p[k - 2]! - cx); round += d - Math.PI * 2 * Math.round(d / (Math.PI * 2)) }
    if (Math.abs(Math.abs(round) - Math.PI * 2) < 0.6) return wound(one.pts)
  }
  const ends: { a: number; r: number }[] = []
  for (const s of all) {
    const p = s.pts, n = p.length, far = (k: number) => ({ a: Math.atan2(p[k + 1]! - cy, p[k]! - cx), r: Math.hypot(p[k]! - cx, p[k + 1]! - cy) })
    for (const t of s.closed || n > 40 ? [...tips(p, cx, cy, R * 0.25), ...(s.closed ? [] : [far(0), far(n - 2)])] : [far(0), far(n - 2)]) {
      if (t.r < R * 0.55) continue
      const near = ends.find((q) => Math.abs(Math.atan2(Math.sin(q.a - t.a), Math.cos(q.a - t.a))) < 0.4)
      if (!near) ends.push({ a: t.a, r: t.r }); else if (t.r > near.r) { near.a = t.a; near.r = t.r }
    }
  }
  ends.sort((p, q) => p.a - q.a)
  const m = ends.length, gap = (k: number) => (ends[(k + 1) % m]!.a - ends[k]!.a + Math.PI * 4) % (Math.PI * 2)
  const good = m >= 4 && m <= 9 && ends.every((_, k) => gap(k) < 2.3), lean = [...ends].sort((p, q) => Math.sin(p.a) - Math.sin(q.a))[0]?.a ?? -Math.PI / 2
  const list = good ? ends : Array.from({ length: 5 }, (_, k) => ({ a: (Math.abs(lean + Math.PI / 2) < 0.7 ? lean : -Math.PI / 2) + (k * Math.PI * 2) / 5, r: R * 1.04 })), waist = [0.36, 0.42, 0.52, 0.56, 0.6, 0.62][list.length - 4]!
  return path(list.flatMap((t, k) => {
    const u = list[(k + 1) % list.length]!, g = good ? gap(k) : (Math.PI * 2) / 5, a = t.a + g / 2, r = Math.min(t.r, u.r) * waist
    return [cx + Math.cos(t.a) * t.r, cy + Math.sin(t.a) * t.r, cx + Math.cos(a) * r, cy + Math.sin(a) * r]
  }))
}

/** A burst with a bright heart: its points reach as far as the visitor's did, at the same tilt. */
export function star(e: Easel, o: SceneObject) {
  const c = e.color(o, 'star'), d = o.parts.disc, all = strokesOf(e, o)
  const [cx, cy] = d ? [d[0]!, d[1]!] : middle(o), R = Math.max(5, d ? d[2]! : (o.box.w + o.box.h) / 4)
  const rays = { mat: Material.light, detail: 0.8, flow: { mode: 'rays' as const, at: [cx, cy] as [number, number] } }
  if (R > 9) {
    const shape = starShape(all, cx, cy, R), gold = mix(c, e.role('sun'), 0.5 * (1 - e.scene.night))
    e.fill({ ...rays, paths: [shape], color: mix(gold, e.role('moonGlow'), 0.25 * e.scene.night), glow: 0.8 })
    // a large one glows from within
    if (R > 26) e.fill({ ...rays, paths: [shape.map((v, k) => lerp(k % 2 ? cy : cx, v, 0.62)) as Path], color: mix(gold, shade(c, 0.08), 0.6), glow: 0.9 })
  }
  e.fill({ paths: [circle(cx, cy, Math.max(3.5, R * (R > 26 ? 0.24 : 0.4)), 18)], color: shade(c, 0.1), mat: Material.light, glow: 1, detail: 0.85, flow: { mode: 'swirl', at: [cx, cy] } })
}

/* ------------------------------------------------------------------ clouds and weather */

/** The outline of a heaped cloud with a level base. */
export function heap(cx: number, base: number, w: number, h: number, rnd: () => number): Path {
  const n = 6, lobes = Array.from({ length: n }, (_, k) => { const t = (k + 0.5) / n, r = w * (0.11 + 0.07 * rnd()); return { x: cx + (t - 0.5) * w * 0.84 + (rnd() - 0.5) * w * 0.05, r, top: Math.max(r * 0.5, h * Math.sin(Math.PI * (0.1 + 0.8 * t)) ** 0.9 * (0.66 + 0.44 * rnd())) } }), out: number[] = []
  const x0 = Math.min(...lobes.map((l) => l.x - l.r)), x1 = Math.max(...lobes.map((l) => l.x + l.r))
  for (let k = 0; k <= 40; k++) {
    const x = lerp(x0, x1, k / 40)
    let up = 0
    for (const l of lobes) { const d = (x - l.x) / l.r; if (Math.abs(d) < 1) up = Math.max(up, l.top - l.r * 0.8 * (1 - Math.sqrt(1 - d * d))) }
    out.push(x, base - up)
  }
  for (let k = 5; k > 0; k--) out.push(lerp(x0, x1, k / 6), base + h * (0.05 + 0.07 * Math.sin(k * 2.4 + cx)))
  return path(out)
}

/** A heaped cloud: a body, a flat base in shade, and heads that catch the light. */
export function cumulus(e: Easel, outline: Path, lit: RGB, dark: RGB, force = 1, bumps: Path[] = []) {
  const b = box(outline), kx = e.scene.key[0], w = b.w, h = b.h
  e.fill({ paths: bumps.length ? [wound(outline), ...bumps] : [outline], color: mix(dark, lit, 0.5 + 0.38 * force), color2: mix(lit, dark, 0.62 * force), grad: [b.x + w * (0.5 + kx * 0.25), b.y + h * 0.1, b.x + w * (0.5 - kx * 0.25), b.y + h], mat: Material.cloud, bulge: 0.45, detail: 0.25, flow: { mode: 'contour', force: 0.6 } })
  if (w < 46 || h < 18) return
  const n = noise(Math.round(b.x * 3 + w)), base = cut(outline, (x) => b.y + h * (0.7 - 0.1 * Math.abs(Math.sin(((x - b.x) / w) * 7 + b.x)) + 0.07 * n(x * 0.05)), 1)
  if (base.length > 6) e.fill({ paths: [base], color: mix(dark, lit, 0.3 - 0.18 * force), color2: mix(dark, e.behind(b.y + h), 0.3), grad: [0, b.y + h * 0.6, 0, b.y + h], mat: Material.cloud, bulge: 0.15, detail: 0.3, flow: { mode: 'angle', at: [0.02], force: 0.7 } })
  // heads sit under the bumps the visitor drew
  const m = outline.length / 2, up = new Float32Array(m + 1)
  let low = 0
  for (let i = 1; i < m; i++) if (outline[i * 2 + 1]! > outline[low * 2 + 1]!) low = i
  for (let i = 0; i <= m; i++) up[i] = -outline[((low + i) % m) * 2 + 1]!
  let tops = turns(up, h * 0.07).filter((t) => t.high && -up[t.i]! < b.y + h * 0.6).map((t) => { const k = ((low + t.i) % m) * 2; return [outline[k]!, outline[k + 1]!] as const })
  if (tops.length < 2) tops = [0.28, 0.52, 0.75].map((t) => { const x = b.x + w * t; let y = b.y + h; for (let i = 0; i < m; i++) if (Math.abs(outline[i * 2]! - x) < w * 0.06) y = Math.min(y, outline[i * 2 + 1]!); return [x, y] as const })
  const heads = tops.slice(0, 7).map(([x, y]) => { const r = Math.min(h * 0.3, w * 0.16) * (0.8 + 0.35 * e.rnd()); return blob(x + kx * r * 0.25, y + r * 0.86, r * 1.15, r * 0.76, e.rnd, 8, 0.16) })
  if (heads.length) e.fill({ paths: heads, color: shade(lit, 0.02), color2: mix(lit, dark, 0.28 * force), grad: [0, b.y, 0, b.y + h * 0.75], mat: Material.cloud, bulge: 0.6, detail: 0.35, flow: { mode: 'contour', force: 0.6 } })
}

/** Clouds are drawn with whatever pencil is at hand: the colour goes into the shade, the light stays light. */
export function cloudPaint(e: Easel, tint: RGB | null, storm: number): [RGB, RGB] {
  const lit = e.role('cloud'), dark = e.role('cloudShade')
  if (!tint) return [mix(lit, dark, storm * 0.6), mix(dark, e.role('shadow'), storm * 0.42)]
  const grey = chroma(tint) < 0.04, k = grey ? clamp(1.15 - lightness(tint)) : 1
  return [mix(lit, tint, 0.3 * k), mix(dark, tint, 0.6 * k)]
}

export function cloud(e: Easel, o: SceneObject, i: number) {
  const b = o.box, all = strokesOf(e, o).filter((s) => s.thin || s.closed)
  const outline = o.outline ?? (all.length ? hull(all.map((s) => s.pts), 26) : ellipse(b.x + b.w / 2, b.y + b.h / 2, b.w / 2, b.h / 2))
  const [lit, dark] = cloudPaint(e, o.tint ? e.tinted(o.tint) : null, e.storm)
  const fat = clamp(b.h * 0.07, 3, 13), curls: CleanStroke[] = [], bumps: Path[] = [], mx = b.x + b.w * 0.5, my = b.y + b.h * 0.58
  for (const s of all) {
    if (same(o, s) || s.role === 'outline' || s.box.w > b.w * 0.7 || s.pts.length < 7 || s.box.w + s.box.h < 14) continue
    const p = s.pts, n = p.length, k = (n >> 2) << 1, x = s.closed ? s.box.x + s.box.w / 2 : p[k]!, y = s.closed ? s.box.y + s.box.h / 2 : p[k + 1]!
    // well inside it is a fold of the cloud; on the rim or outside it is a piece of the outline, drawn on its own
    if (inside(outline, x, y) && rim(outline, x, y) > fat * 1.2) curls.push(s)
    else if (s.closed) bumps.push(wound(p))
    else {
      // a round puff behind it, its outer edge where the line was drawn
      const w = s.box.w, h = s.box.h, rx = Math.max(w * 0.56, h * 0.42), ry = Math.max(h * 0.56, w * 0.42), qx = s.box.x + w / 2, qy = s.box.y + h / 2
      bumps.push(wound(ellipse(qx - Math.sign(qx - mx) * (rx - w / 2), qy - Math.sign(qy - my) * (ry - h / 2), rx, ry, 20)))
    }
  }
  cumulus(e, outline, lit, dark, 1, bumps)
  // folds have their own light along the top
  const swell = (dy: number, k: number) => curls.map((s) => { const p = resample(s.pts, 12); return ribbon(dy ? p.map((v, j) => (j % 2 ? v + dy : v)) : p, (t) => k * fat * Math.sin(Math.PI * clamp(t, 0.06, 0.94))) })
  if (curls.length) { e.fill({ paths: swell(fat * 0.6, 1.5), color: mix(lit, dark, 0.62), mat: Material.cloud, detail: 0.5, flow: { mode: 'contour', force: 0.8 } }); e.fill({ paths: swell(-fat * 0.25, 0.8), color: shade(lit, 0.02), mat: Material.cloud, detail: 0.5, flow: { mode: 'contour', force: 0.8 } }) }
  if (!curls.length && !all.length) e.trace(o, i, dark)
}

/** How far a point is from an outline. */
function rim(p: Path, x: number, y: number): number {
  let d = Infinity
  for (let k = 0; k < p.length; k += 2) d = Math.min(d, (p[k]! - x) ** 2 + (p[k + 1]! - y) ** 2)
  return Math.sqrt(d)
}

/** The cloud this rain falls out of. */
export const cloudOver = (objects: readonly SceneObject[], o: SceneObject): SceneObject | null => objects.find((q) => q.kind === 'cloud' && q.box.y < o.box.y + 20 && q.box.x < o.box.x + o.box.w && q.box.x + q.box.w > o.box.x) ?? null

/** Highest and lowest point of an outline at x. */
export function edge2(p: Path, x: number): [number, number] | null {
  let a = Infinity, z = -Infinity
  for (let k = 0, j = p.length - 2; k < p.length; j = k, k += 2) {
    const x0 = p[j]!, x1 = p[k]!
    if (x0 <= x === x1 <= x) continue
    const y = lerp(p[j + 1]!, p[k + 1]!, (x - x0) / (x1 - x0))
    if (y < a) a = y; if (y > z) z = y
  }
  return a <= z ? [a, z] : null
}

/** Drops as they were drawn, then the curtain they belong to, and the wet ground under it. */
export function rain(e: Easel, o: SceneObject, i: number) {
  const im = e.scene.imagination, all = strokesOf(e, o), b0 = o.box
  const cover = all.filter((s) => s.role === 'cloud' || (s.closed && (s.role === '' || s.role === 'drop' || s.role === 'outline') && (s.box.w > b0.w * 0.45 || (s.box.w > 70 && s.box.w > s.box.h * 1.25 && s.box.y < b0.y + b0.h * 0.4)))), drops = all.filter((s) => !cover.includes(s) && s.thin)
  const c = o.tint ? e.tinted(o.tint) : e.role('waterLight'), [lit, dark] = cloudPaint(e, null, 0.8)
  let dx = 0, dy = 0
  for (const s of drops) { const p = s.pts, n = p.length, x = p[n - 2]! - p[0]!, y = p[n - 1]! - p[1]!, k = y < 0 ? -1 : 1; dx += x * k; dy += Math.abs(y) }
  if (o.parts.fall) [dx, dy] = o.parts.fall as [number, number]
  const lean = clamp(dy > 1 ? dx / dy : 0.2, -0.9, 0.9), sky = e.behind(b0.y + b0.h / 2)
  const floor = e.scene.mood === 'landscape' || e.scene.mood === 'seascape' ? e.ground.y : b0.y + b0.h
  let x0 = b0.x, x1 = b0.x + b0.w
  const over = cloudOver(e.scene.objects, o), roof = over?.outline ?? (cover[0] ? cover[0].pts : null)
  const top = over ? over.box.y + over.box.h * 0.8 : cover[0] ? cover[0].box.y + cover[0].box.h * 0.8 : b0.y
  if (over) { x0 = Math.min(x0, over.box.x + over.box.w * 0.08); x1 = Math.max(x1, over.box.x + over.box.w * 0.92) }
  const w = x1 - x0, tall = Math.max(b0.y + b0.h, floor + 60) - top, t = ease(0.15, 0.7, im)
  // rain that came without a cloud, or falls far beside it, gets one, low and broad
  const lid = over?.box ?? cover[0]?.box, held = lid ? (Math.min(lid.x + lid.w, x1) - Math.max(lid.x, x0)) / Math.max(1, w) : 0
  const by = Math.min(top - clamp(w * 0.09, 10, 46) * (roof ? 0.5 : 1), roof ? 999 : floor * 0.6), drift = lean * (top - by)
  const bank = held < 0.6 && t > 0.02 && w > 60 ? { x: x0 + w / 2 - drift, y: by, rx: w * 0.62 + 20, ry: clamp(w * 0.13, 16, 62) * t } : null, from = bank && !roof ? by : top, x2 = x0 - (from < top ? drift : 0)
  if (t > 0.02 && tall > 40) {
    // shafts of falling water: each begins inside the cloud, which is painted over it, and thins out in the air above the land
    const n = noise(Math.round(b0.x) + 3), under = (x: number) => { const s = roof ? edge2(roof, x) : null; return s ? lerp(s[0], s[1], 0.55) : bank ? bank.y : top - 6 }
    const veil = (many: number, wide: number, salt: number, reach: number) => Array.from({ length: many }, (_, k) => {
      const u0 = (k + 0.5 + 0.6 * (e.rnd() - 0.5)) / many, ww = (w / many) * wide * (0.6 + 0.8 * e.rnd()), x = x2 + lerp(ww * 0.5, w - ww * 0.5, u0), y = under(clamp(x, x2 + w * 0.06, x2 + w * 0.94)), end = lerp(y, floor - 8, reach * (0.7 + 0.3 * n(k * 1.7 + salt))), l = Math.max(30, end - y)
      return ribbon([x, y, x + lean * l * 0.3, y + l * 0.3, x + lean * l * 0.65, y + l * 0.65, x + lean * l * 0.86, y + l * 0.86, x + lean * l, y + l], (u) => ww * (0.7 + 0.5 * Math.sin(Math.PI * u)) * (1 - u ** 2.4) * Math.min(1, 0.4 + 5 * u) + 1)
    })
    const fall = { mat: Material.sky, detail: 0.35, flow: { mode: 'angle' as const, at: [Math.atan2(1, lean)] as [number], force: 0.95 }, grad: [0, lerp(top, floor, 0.12), 0, floor - 14] as [number, number, number, number] }, foot = e.behind(floor - 14)
    e.fill({ ...fall, paths: veil(5, 1.5, 0, 0.98), color: mix(e.behind(top), dark, 0.4 * t), color2: mix(foot, dark, 0.05 * t) })
    e.fill({ ...fall, paths: veil(6, 0.6, 30, 0.9), color: mix(e.behind(top), dark, 0.64 * t), color2: mix(foot, dark, 0.12 * t) })
  }
  // it gathers out of the sky: first a breath of tone, then its full breadth and weight
  if (bank) { const k = ease(0, 0.55, t), air = e.behind(bank.y); cumulus(e, heap(bank.x, bank.y + bank.ry * 0.5, bank.rx * 2 * (0.45 + 0.55 * k), bank.ry * 1.7, e.fork(8)), mix(air, lit, k), mix(air, dark, k), 0.9 * k) }
  for (const s of cover) cumulus(e, wound(s.pts), lit, dark)
  const near: Path[] = [], extra: Path[] = []
  for (const s of drops) near.push(s.closed ? wound(s.pts) : ribbon(resample(s.pts, 16), (k) => Math.max(4, s.size * 0.95) * (0.25 + 1.0 * k) * (k > 0.96 ? 0.4 : 1)))
  if (near.length) e.fill({ paths: near, color: mix(c, sky, 0.12), color2: shade(c, 0.04), grad: [0, b0.y, 0, b0.y + b0.h], mat: Material.water, detail: 0.85, flow: { mode: 'angle', at: [Math.atan2(1, lean)] } }, true)
  const many = Math.round(34 * clamp(w / 420, 0.4, 1.6)), long = tall + top - from
  if (t > 0.04) for (let k = 0; k < many; k++) { const v = e.rnd(), x = x2 + w * ((k + e.rnd()) / many), y = from + 20 + long * 0.86 * v, l = (26 + 26 * e.rnd()) * t; extra.push(ribbon([x + lean * (y - from), y, x + lean * (y - from + l), y + l], (q) => 1 + 2 * q)) }
  if (extra.length) e.fill({ paths: extra, color: mix(sky, c, 0.62), mat: Material.water, detail: 0.9, flow: { mode: 'angle', at: [Math.atan2(1, lean)] } }, true)
}

/** One stroke of a loaded brush, for what is too thin to be filled: a bolt, a wing. */
function streak(e: Easel, object: number, pts: ArrayLike<number>, width: number, color: RGB, press: (t: number) => number = () => 1) {
  const n = pts.length >> 1
  e.line({ pts: Float32Array.from(pts), width, color, press: Float32Array.from({ length: n }, (_, k) => press(k / Math.max(1, n - 1))), role: 'accent', object })
}

/** The outline of a bolt, also when it was left a little open or drawn in two goes, and the strokes it is made of. */
function boltRim(o: SceneObject, all: CleanStroke[], size: number): { p: Path; of: CleanStroke[] } | null {
  if (o.outline) return { p: o.outline, of: all.filter((s) => same(o, s)) }
  const of = all.filter((s) => s.role !== 'cloud' && s.box.w + s.box.h > size * 0.12).sort((a, b) => b.raw.length - a.raw.length), rest = of.map((s) => s.raw)
  if (!rest.length) return null
  const p = [...rest.shift()!]
  while (rest.length) {
    const x = p[p.length - 2]!, y = p[p.length - 1]!
    let next = -1, turn = false, gap = size * 0.3
    rest.forEach((q, k) => { for (const back of [false, true]) { const at = back ? q.length - 2 : 0, d = Math.hypot(q[at]! - x, q[at + 1]! - y); if (d < gap) { gap = d; next = k; turn = back } } })
    if (next < 0) return null
    const q = rest.splice(next, 1)[0]!
    for (const v of turn ? reversed(q) : q) p.push(v)
  }
  return Math.hypot(p[0]! - p[p.length - 2]!, p[1]! - p[p.length - 1]!) < size * 0.34 && Math.abs(area(path(p))) > size * size * 0.02 ? { p: path(p), of } : null
}

/** A bolt that was drawn as a shape is a broad one. The light keeps to the middle of it, k of its breadth, and all its corners stay. */
function slender(p: Path, k: number): { mid: number[]; body: Path; wide: number } | null {
  const n = p.length >> 1
  let a = 0, z = 0
  for (let i = 1; i < n; i++) { if (p[i * 2 + 1]! < p[a * 2 + 1]!) a = i; if (p[i * 2 + 1]! > p[z * 2 + 1]!) z = i }
  if (n < 3 || a === z) return null
  // both ways round from its top to its foot, point for point
  const way = (d: number) => {
    const q: number[] = [], t = [0]
    for (let i = a; ; i = (i + d + n) % n) { q.push(p[i * 2]!, p[i * 2 + 1]!); if (i === z) break }
    for (let i = 2; i < q.length; i += 2) t.push(t[t.length - 1]! + Math.hypot(q[i]! - q[i - 2]!, q[i + 1]! - q[i - 1]!))
    const all = t[t.length - 1]! || 1
    return { q, t: t.map((v) => v / all) }
  }
  const l = way(1), r = way(-1), at = ({ q, t }: typeof l, u: number) => { let i = 1; while (i < t.length - 1 && t[i]! < u) i++; const f = (u - t[i - 1]!) / (t[i]! - t[i - 1]! || 1); return [lerp(q[i * 2 - 2]!, q[i * 2]!, f), lerp(q[i * 2 - 1]!, q[i * 2 + 1]!, f)] as const }
  const mid: number[] = [], one: number[] = [], two: number[] = []
  let wide = 0
  for (const u of [...new Set([...l.t, ...r.t])].sort((x, y) => x - y)) {
    const [lx, ly] = at(l, u), [rx, ry] = at(r, u), x = (lx + rx) / 2, y = (ly + ry) / 2
    mid.push(x, y); one.push(lerp(x, lx, k), lerp(y, ly, k)); two.push(lerp(x, rx, k), lerp(y, ry, k)); wide = Math.max(wide, Math.hypot(lx - rx, ly - ry))
  }
  return { mid, body: wound(path([...one, ...reversed(path(two))])), wide: wide * k }
}

/** The bolt with its light on the cloud, forks, and a glow no wider than itself. */
export function lightning(e: Easel, o: SceneObject, i: number) {
  const im = e.scene.imagination, c = o.tint ? e.look.tint(o.tint) : e.role('star'), size = Math.max(o.box.w, o.box.h), hot = shade(c, 0.08, 0.7)
  const all = strokesOf(e, o)
  const drawn = o.parts.bolt ? null : boltRim(o, all, size), rim = drawn && path(corners(path([...drawn.p, drawn.p[0]!, drawn.p[1]!]), size * 0.045).slice(0, -2)), broad = rim && slender(rim, lerp(1, 0.42, ease(0.1, 0.7, im)))
  const main = [...all].filter((s) => s.role !== 'cloud').sort((a, b) => b.pts.length - a.pts.length)[0]
  const line = o.parts.bolt ?? broad?.mid ?? (main ? corners(main.raw, Math.max(5, size * 0.045)) : null)
  if (!line || line.length < 4) return e.trace(o, i, c)
  if (line[1]! > line[line.length - 1]!) { const r = reversed(path(line)); for (let k = 0; k < line.length; k++) line[k] = r[k]! }
  // it leaves the cloud at its base, also when it was begun a little below it
  const from = e.scene.objects.find((q) => q.kind === 'cloud' && line[0]! > q.box.x && line[0]! < q.box.x + q.box.w && line[1]! > q.box.y && line[1]! < q.box.y + q.box.h + 60)
  if (broad) { /* a shape stays where it was drawn */ } else if (from && line[1]! > from.box.y + from.box.h * 0.97) { const y = from.box.y + from.box.h * 0.94, k = clamp((line[2]! - line[0]!) / (line[3]! - line[1]! || 1), -0.8, 0.8); line[0] = clamp(line[0]! - (line[1]! - y) * k, from.box.x + from.box.w * 0.08, from.box.x + from.box.w * 0.92); line[1] = y }
  else if (from) { const y = Math.min(from.box.y + from.box.h * 0.97, line[3]! - 4); if (y > line[1]!) { line[0] = lerp(line[0]!, line[2]!, (y - line[1]!) / (line[3]! - line[1]!)); line[1] = y } }
  // broken again between its corners, as real ones are
  const jag: number[] = [line[0]!, line[1]!]
  for (let k = 2; k < line.length; k += 2) {
    const ax = line[k - 2]!, ay = line[k - 1]!, bx = line[k]!, by = line[k + 1]!, l = Math.hypot(bx - ax, by - ay), m = broad ? 1 : Math.max(1, Math.round(l / 46))
    for (let j = 1; j <= m; j++) { const s = j < m ? (e.rnd() - 0.5) * l * 0.14 * im : 0; jag.push(lerp(ax, bx, j / m) - ((by - ay) / (l || 1)) * s, lerp(ay, by, j / m) + ((bx - ax) / (l || 1)) * s) }
  }
  const w = broad ? clamp(broad.wide * 0.5, 4, 17) : clamp(size * 0.045, 5, 15), forks: Path[] = [], sky = e.behind(o.box.y + o.box.h / 2)
  if (im > 0.35) for (const f of [0.36, 0.62]) {
    const k = Math.floor((jag.length / 2 - 1) * f) * 2, x = jag[k]!, y = jag[k + 1]!, l = size * (0.3 - 0.1 * f) * ease(0.35, 0.8, im), side = f < 0.5 ? 1 : -1
    const f0 = [x, y, x + side * l * 0.45, y + l * 0.32, x + side * l * 0.4, y + l * 0.6, x + side * l * 0.95, y + l * 1.05]
    forks.push(ribbon(f0, (t) => w * 0.55 * (1 - 0.8 * t)))
    if (l > 26) streak(e, i, f0, w * 0.42, mix(hot, c, 0.4), (t) => 1 - 0.7 * t)
  }
  const H = e.ground.y, tx = line[line.length - 2]!, ty = line[line.length - 1]!, open = e.scene.mood === 'landscape' || e.scene.mood === 'seascape', earth = open && ty > H - 16 ? e.soil(tx, Math.max(ty, H + 10)) : sky
  // the ground is lit where it strikes
  if (earth !== sky && im > 0.1) for (const [k, a] of [[1.7, 0.16], [1, 0.34]] as const) e.fill({ paths: [blob(tx, Math.max(ty, H + 8), size * 0.24 * k * ease(0.1, 0.6, im), size * 0.034 * k * ease(0.1, 0.6, im), e.fork(5), 12, 0.2)], color: mix(earth, c, a), mat: Material.sky, detail: 0.5, flow: { mode: 'angle', at: [0], force: 1 } })
  e.fill({ paths: [broad ? rim! : ribbon(jag, (t) => w * 2.9 * (1 - 0.5 * t))], color: mix(sky, c, 0.24), color2: mix(earth, c, 0.24), grad: [0, H - 12, 0, H + 12], mat: Material.sky, glow: 0.3, detail: 0.7, flow: { mode: 'contour', force: 1 } })
  if (forks.length) e.fill({ paths: forks, color: mix(c, sky, 0.2), mat: Material.light, glow: 0.8, detail: 1, flow: { mode: 'contour', force: 1 } })
  e.fill({ paths: [broad ? broad.body : ribbon(jag, (t) => w * (1.25 - 0.8 * t))], color: hot, mat: Material.light, glow: 1, detail: 1, flow: { mode: 'contour', force: 1 } })
  // drawn in one go on top of that, or the brushwork of the sky would tear it
  streak(e, i, jag, w * 0.92, hot, (t) => 1 - 0.55 * t)
  const more = all.filter((s) => s.role !== 'cloud' && !(broad ? drawn!.of.includes(s) : s === main)).map((s) => corners(s.raw, Math.max(5, size * 0.045))).filter((p) => p.length >= 4)
  if (more.length) e.fill({ paths: more.map((p) => ribbon(p, (t) => w * (0.8 - 0.5 * t))), color: hot, mat: Material.light, glow: 0.9, detail: 0.9 })
}

const MOST_BANDS = 12

/** Bands between the outermost and innermost arc that was drawn, thinning into the air at both feet. */
export function rainbow(e: Easel, o: SceneObject, i: number) {
  const N = 22, open = e.scene.mood === 'landscape' || e.scene.mood === 'seascape', H = open ? e.ground.y : o.box.y + o.box.h, reach = ease(0.05, 0.4, e.scene.imagination)
  // every pass of the pencil from one side to the other is an arc, also when several were drawn in one go
  const passes = (p: Path): Path[] => {
    const b = box(p), x = new Float32Array(p.length / 2)
    for (let k = 0; k < x.length; k++) x[k] = p[k * 2]!
    const at = [0, ...turns(x, b.w * 0.5).map((t) => t.i), x.length - 1]
    return at.slice(1).map((z, k) => p.slice(at[k]! * 2, z * 2 + 2)).filter((q) => q.length > 8 && box(q).w > b.w * 0.4).map((q) => (q[0]! > q[q.length - 2]! ? reversed(q) : q))
  }
  // an arc that was left over inside the rainbow belongs to it
  const mine = (s: CleanStroke) => s.object < 0 && !s.role && s.thin && !s.closed && s.box.h > s.box.w * 0.15 && s.box.x > o.box.x - 20 && s.box.x + s.box.w < o.box.x + o.box.w + 20 && s.box.y > o.box.y - 20 && s.box.w > o.box.w * 0.3
  const left = e.scene.strokes.map((s, k) => ({ s, k })).filter(({ s }) => mine(s))
  e.ask((late) => (late.some(mine) ? {} : null))
  left.forEach(({ k }) => e.taken.add(k))
  const arcs = [...strokesOf(e, o), ...left.map((q) => q.s)].filter((s) => s.pts.length > 8 && s.box.w > o.box.w * 0.3).flatMap((s) => passes(s.pts).map((p) => ({ s, p, top: box(p).y }))).sort((a, b) => a.top - b.top)
  // both feet end at one height: on the land if that is near
  let low = arcs.reduce((m, { p }) => Math.max(m, p[1]!, p[p.length - 1]!), o.box.y + o.box.h * 0.6)
  const lands = open && H + 12 - low < 190
  if (lands) low = Math.max(low, lerp(low, H + 12, reach))
  const even = (p: Path) => {
    const n = p.length, tail = (k: number, d: number) => { const gap = (low - p[k + 1]!) * reach, j = clamp(k + d * 6, 0, n - 2), dy = p[k + 1]! - p[j + 1]!, lean = dy > 4 ? clamp((p[k]! - p[j]!) / dy, -0.7, 0.7) : -d * 0.3; return gap > 5 ? [0.33, 0.66, 1].flatMap((u) => [p[k]! + lean * gap * u * (1 - 0.45 * u), p[k + 1]! + gap * u]) : [] }
    const a = tail(0, 1), z = tail(n - 2, -1), q = path([...reversed(path(a)), ...p, ...z]), all: number[] = []
    let len = 0
    for (let k = 2; k < q.length; k += 2) len += Math.hypot(q[k]! - q[k - 2]!, q[k + 1]! - q[k - 1]!)
    const r = resample(q, len / N)
    for (let k = 0; k <= N; k++) { const m = Math.min(r.length / 2 - 1, k) * 2; all.push(r[m]!, r[m + 1]!) }
    return all
  }
  const g = o.parts.arc, thick = Math.max(24, Math.min(o.box.w * 0.13, 74))
  // it lies between the outermost and the innermost pass
  let rims: number[][] = arcs.filter((_, k) => !k || k === arcs.length - 1).map(({ p }) => even(p)), count = arcs.length
  if (g && g.length >= 6) { count = 2; rims = [g[2]!, g[3]!].map((r) => Array.from({ length: (N + 1) * 2 }, (_, k) => { const a = lerp(g[4]!, g[5]!, (k >> 1) / N); return k % 2 ? g[1]! + Math.sin(a) * r : g[0]! + Math.cos(a) * r })) }
  if (!rims.length) return e.trace(o, i, e.role('skyLow'))
  // the middle the arcs turn about, for the way the brush runs
  const p0 = rims[0]!, cx = (p0[0]! + p0[N * 2]!) / 2, cy = Math.max(p0[1]!, p0[N * 2 + 1]!)
  const shrink = (p: number[], by: number) => p.map((v, k) => { const x = p[k & ~1]! - cx, y = p[k | 1]! - cy, l = Math.hypot(x, y) || 1; return k % 2 ? cy + y * Math.max(0.05, 1 - by / l) : cx + x * Math.max(0.05, 1 - by / l) })
  const depth = rims.length > 1 ? Math.max(6, Math.hypot(rims[0]![N]! - rims[rims.length - 1]![N]!, rims[0]![N + 1]! - rims[rims.length - 1]![N + 1]!)) : 0
  if (rims.length === 1) rims = [shrink(rims[0]!, -thick * 0.35), shrink(rims[0]!, thick * 0.65)]
  else { const gap = depth / (count - 1); rims = [shrink(rims[0]!, -gap * 0.5), shrink(rims[rims.length - 1]!, gap * 0.5)] }
  const own = arcs.filter(({ s }) => !s.neutral).map(({ s }) => ({ c: e.look.tint(s.color), n: 1 }))
  let bands = own.length >= 2 ? own : ['#e23b30', '#f0862c', '#f4cf3e', '#4faa55', '#3f7fd0', '#7a56b0'].map((h) => ({ c: e.look.tint(hex(h)), n: 1 }))
  if (bands.length > MOST_BANDS) {
    // coloured in with many passes: neighbours from one crayon are one band, and beyond that the broadest count
    const runs: typeof bands = []
    for (const { c } of bands) { const r = runs[runs.length - 1]; if (r && c.every((v, k) => v === r.c[k])) r.n++; else runs.push({ c, n: 1 }) }
    const least = runs.map((r) => r.n).sort((a, b) => b - a)[MOST_BANDS - 1] ?? 0
    bands = runs.filter((r) => r.n >= least).slice(0, MOST_BANDS)
  }
  const a = rims[0]!, b = rims[1]!, top = Math.min(...a.filter((_, k) => k % 2)), foot = Math.max(a[1]!, a[N * 2 + 1]!), thin = lands ? 0.62 : lerp(0.66, 0.94, reach)
  if (e.scene.imagination > 0.4) e.fill({ paths: [path(b)], color: mix(e.behind(top + 60), e.role('cloud'), 0.2 * ease(0.4, 0.9, e.scene.imagination)), color2: mix(e.behind(foot), e.role('cloud'), 0.24 * ease(0.4, 0.9, e.scene.imagination)), grad: [0, top, 0, foot], mat: Material.sky, detail: 0.2 })
  const curveOf = (t: number) => curve(a.map((v, k) => lerp(v, b[k]!, t)), false, 2)
  const whole = bands.reduce((m, q) => m + q.n, 0)
  let rim = curveOf(0), done = 0
  bands.forEach(({ c, n }) => {
    const next = curveOf((done += n) / whole)
    e.fill({ paths: [path([...rim, ...reversed(next)])], color: mix(c, e.behind(top + 30), 0.3), color2: mix(c, e.behind(foot), thin), grad: [0, lerp(top, foot, 0.25), 0, foot], mat: Material.light, glow: 0.25, detail: 0.5, flow: { mode: 'swirl', at: [cx, cy] } })
    rim = next
  })
}

/* ------------------------------------------------------------------ birds */

/** A flick of the pencil becomes a pair of wings; a bird drawn from the side gets a body, a wing and an eye. */
export function bird(e: Easel, o: SceneObject, i: number) {
  const b = o.box, sky = e.behind(b.y + b.h / 2), night = e.scene.night > 0.5
  const c = o.tint ? e.look.tint(o.tint) : night ? mix(sky, e.role('cloud'), 0.55) : mix(e.look.contour(e.role('skyHigh'), e.scene.night), sky, 0.14)
  if (o.outline && Math.abs(area(o.outline)) > b.w * b.h * 0.22) {
    const p = o.outline, q = box(p), kx = e.scene.key[0], body = o.tint ? c : e.role('fur')
    e.fill({ paths: [p], color: shade(body, 0.05), color2: shade(body, -0.09), grad: [q.x + q.w * (0.5 + kx * 0.4), q.y, q.x + q.w * (0.5 - kx * 0.4), q.y + q.h], mat: Material.object, bulge: 0.8, detail: 0.7, flow: { mode: 'contour', force: 0.7 } })
    if (q.w > 40) {
      // the wing folds back from the breast, away from the head
      const beak = strokesOf(e, o).find((s) => !same(o, s) && s.box.y + s.box.h / 2 < q.y + q.h * 0.55 && s.box.w < q.w * 0.5), face = beak ? Math.sign(beak.box.x + beak.box.w / 2 - (q.x + q.w / 2)) || 1 : 1
      const x = q.x + q.w * (0.5 - face * 0.04), y = q.y + q.h * 0.6
      e.fill({ paths: [curve([x + face * q.w * 0.16, y - q.h * 0.06, x - face * q.w * 0.06, y - q.h * 0.14, x - face * q.w * 0.34, y - q.h * 0.02, x - face * q.w * 0.12, y + q.h * 0.13, x + face * q.w * 0.12, y + q.h * 0.1], true, 4)], color: shade(body, -0.1), color2: shade(body, -0.02), grad: [x - q.w * 0.3, y, x + q.w * 0.2, y], mat: Material.object, bulge: 0.6, detail: 0.8, flow: { mode: 'angle', at: [face * 0.25] } })
    }
    return e.trace(o, i, body, undefined, Math.max(3.5, q.w * 0.018))
  }
  const wings: Path[] = []
  for (const s of strokesOf(e, o)) {
    const l = Math.hypot(s.box.w, s.box.h)
    if (l < 6) continue
    if (!s.thin) continue
    const p = s.pts.length > 24 ? resample(s.pts, l / 14) : s.pts
    wings.push(ribbon(p, (t) => l * (0.012 + 0.085 * Math.sin(Math.PI * t) ** 0.7 + 0.05 * Math.exp(-(((t - 0.5) / 0.08) ** 2)))))
    streak(e, i, p, clamp(l * 0.07, 2.4, 9), c, (t) => 0.35 + 0.65 * Math.sin(Math.PI * t) ** 0.7)
  }
  if (wings.length) e.fill({ paths: wings, color: c, mat: Material.object, detail: 1, flow: { mode: 'contour', force: 0.8 } })
  else e.trace(o, i, c)
}

/** Greens, warm or cool: what is worth knowing about a crayon colour before snow or shade is mixed into it. */
export const isGreen = (c: RGB) => { const h = hue(c); return chroma(c) > 0.045 && h > 95 && h < 172 }
