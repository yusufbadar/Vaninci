/**
 * The snowman's arms. A stick that somebody put to his body is one of his arms, even where the reader took it for a line
 * of its own: it takes the place of the one that the builders would have given him on that side.
 */
import { Material, type Box, type CleanStroke, type Composition, type Fill, type Path, type Scene } from '../../types.ts'
import { curve, resample } from '../../shapes.ts'
import { boxOf, lerp, wound } from './clay.ts'

const { wood } = Material
const hits = (a: Box, b: Box, m: number) => a.x < b.x + b.w + m && b.x < a.x + a.w + m && a.y < b.y + b.h + m && b.y < a.y + a.h + m

/** A branch that thins out from the first point to the last. */
function branch(p: Path, w: number): Path {
  const q = resample(p, 9), n = q.length / 2, L: number[] = [], R: number[] = []
  for (let k = 0; k < n; k++) {
    const a = Math.max(0, k - 1), b = Math.min(n - 1, k + 1), dx = q[b * 2]! - q[a * 2]!, dy = q[b * 2 + 1]! - q[a * 2 + 1]!, l = Math.hypot(dx, dy) || 1, h = w * (1.15 - 0.7 * (k / Math.max(1, n - 1)))
    L.push(q[k * 2]! - (dy / l) * h, q[k * 2 + 1]! + (dx / l) * h); R.push(q[k * 2]! + (dy / l) * h, q[k * 2 + 1]! - (dx / l) * h)
  }
  for (let k = n - 1; k >= 0; k--) L.push(R[k * 2]!, R[k * 2 + 1]!)
  return wound(Float32Array.from(L))
}

/** The same drawing with such sticks as arms; the very same one if there is none. */
export function armed(scene: Scene, base: Composition): { scene: Scene; base: Composition } {
  const taken = new Set<number>(), given = new Map<Fill, Fill>()
  scene.objects.forEach((o, i) => {
    if (o.kind !== 'snowman') return
    const own = o.strokes.map((k) => scene.strokes[k]!), balls = own.filter((s) => s.closed && s.box.w > o.box.w * 0.25 && s.box.h > o.box.h * 0.14).map((s) => s.box).sort((a, b) => a.y - b.y), limbs = base.fills.find((f) => f.object === i && f.mat === wood && f.bulge)
    if (balls.length < 2 || !limbs) return
    const chest = balls[1]!, cx = chest.x + chest.w / 2, cy = chest.y + chest.h / 2, rx = chest.w / 2, ry = chest.h / 2, w = Math.min(9, Math.max(1.8, Math.min(balls[0]!.w, balls[0]!.h) * 0.0375))
    /** how far from the middle ball, in its own radii */
    const off = (x: number, y: number) => Math.hypot((x - cx) / rx, (y - cy) / ry), side = (x: number) => (x < cx ? -1 : 1), has = own.filter((s) => s.role === 'arm' && Math.hypot(s.box.w, s.box.h) > rx * 0.55).map((s) => side(s.box.x + s.box.w / 2))
    let paths = limbs.paths.slice()
    const was = paths, sticks: { s: CleanStroke; j: number }[] = scene.objects.flatMap((q, j) => { const s = q.kind === 'line' && q.strokes.length === 1 ? scene.strokes[q.strokes[0]!]! : null; return s && !s.closed && s.thin && s.tool !== 'eraser' ? [{ s, j }] : [] })
    for (const { s, j } of sticks) {
      const p = s.pts, n = p.length, far = Math.hypot(s.box.w, s.box.h), turned = off(p[0]!, p[1]!) > off(p[n - 2]!, p[n - 1]!), q: number[] = []
      for (let k = 0; k < n; k += 2) { const a = turned ? n - 2 - k : k; q.push(p[a]!, p[a + 1]!) }
      const [x, y] = q as [number, number], ex = q[n - 2]!, ey = q[n - 1]!, way = side(ex)
      if (far < rx * 0.55 || off(x, y) > 1.75 || off(ex, ey) < 1.7 || side(x) !== way || Math.abs(ex - x) < far * 0.35 || y > chest.y + chest.h || has.includes(way)) continue
      has.push(way); taken.add(j)
      // it is stuck into the snow, and it forks at its end like the other one
      const d = off(x, y), t = d > 0.8 ? 1 - 0.8 / d : 0, a = Math.atan2(ey - q[Math.max(1, n - 1 - 2 * Math.ceil(n / 8))]!, ex - q[Math.max(0, n - 2 - 2 * Math.ceil(n / 8))]!), l = Math.min(rx * 0.42, far * 0.26), arm = curve([lerp(x, cx, t), lerp(y, cy, t), ...q], false, 1), m = Math.floor(n * 0.4) * 2
      paths = paths.filter((h) => { const b = boxOf(h); return side(b.x + b.w / 2) !== way })
      paths.push(branch(arm, w), branch(Float32Array.of(ex, ey, ex + Math.cos(a - 0.5) * l * 0.8, ey + Math.sin(a - 0.5) * l * 0.8), w * 0.5), branch(Float32Array.of(ex, ey, ex + Math.cos(a + 0.35) * l * 0.7, ey + Math.sin(a + 0.35) * l * 0.7), w * 0.5), branch(Float32Array.of(q[m]!, q[m + 1]!, q[m]! + Math.cos(a - 0.75 * way) * l, q[m + 1]! + Math.sin(a - 0.75 * way) * l), w * 0.55))
      // the dot that ends it belongs to it
      for (const o of sticks) if (!taken.has(o.j) && Math.max(o.s.box.w, o.s.box.h) < 16 && Math.hypot(o.s.box.x + o.s.box.w / 2 - ex, o.s.box.y + o.s.box.h / 2 - ey) < 20) taken.add(o.j)
    }
    // the fingers that were drawn at a hand join it, however small the gap
    const loose = own.filter((s) => (s.role === '' || s.role === 'scarf') && s.thin && !s.closed && s.pts.length > 5 && off(s.box.x + s.box.w / 2, s.box.y + s.box.h / 2) > 1.2 && !balls.some((b) => hits(b, s.box, -4)))
    for (const s of loose) for (const h of own) {
      if (h.role !== 'arm') continue
      const near = (x: number, y: number) => { let best = 1e9, at = 0; for (let k = 0; k < h.pts.length; k += 2) { const d = Math.hypot(h.pts[k]! - x, h.pts[k + 1]! - y); if (d < best) { best = d; at = k } } return [best, at] as const }
      const n = s.pts.length, [d0, a0] = near(s.pts[0]!, s.pts[1]!), [d1, a1] = near(s.pts[n - 2]!, s.pts[n - 1]!), at = d0 <= d1 ? a0 : a1
      if (Math.min(d0, d1) > Math.max(16, o.box.h * 0.09)) continue
      const mine = Array.from({ length: n / 2 }, (_, k) => { const q = d0 <= d1 ? k * 2 : n - 2 - k * 2; return [s.pts[q]!, s.pts[q + 1]!] }).flat(), sb = s.box
      paths = paths.filter((p) => { const b = boxOf(p); return !(Math.abs(b.x + b.w / 2 - sb.x - sb.w / 2) < 8 && Math.abs(b.y + b.h / 2 - sb.y - sb.h / 2) < 8) })
      paths.push(branch(curve([h.pts[at]!, h.pts[at + 1]!, ...mine], false, 2), w * 0.6))
      break
    }
    if (paths !== was) given.set(limbs, { ...limbs, paths })
  })
  if (!given.size) return { scene, base }
  const rest = <T extends { object?: number }>(l: readonly T[]) => l.filter((f) => !taken.has(f.object ?? -1))
  return { scene: taken.size ? { ...scene, objects: scene.objects.map((o, i) => (taken.has(i) ? { ...o, strokes: [] } : o)) } : scene, base: { ...base, fills: rest(base.fills).map((f) => given.get(f) ?? f), over: rest(base.over), lines: rest(base.lines) } }
}
