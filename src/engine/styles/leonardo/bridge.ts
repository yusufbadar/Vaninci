/** Bridges and what floats under them. The builder sets the drawn posts into his railing; what is left of the drawing would hang above it. */
import type { Role } from '../../style.ts'
import { Material as M, type Box, type Fill, type Path, type RGB, type Scene } from '../../types.ts'
import { blend, type Glaze, type Lab, lab } from './glaze.ts'
import { clamp, hash, lerp, unit } from './hand.ts'
import { boxOf, within } from './sheet.ts'

/** Drawn posts that the builder has already replaced by one of his own at the same place. */
export function spare(scene: Scene, fills: Fill[]): Set<Fill> {
  const out = new Set<Fill>()
  if (!scene.objects.some((o) => o.kind === 'bridge')) return out
  const upright = fills.flatMap((f) => { if (scene.objects[f.object ?? -1]?.kind !== 'bridge' || f.paths.length !== 1) return []; const b = boxOf(f.paths); return b.w < 30 && b.h > b.w * 2.4 ? [{ f, b }] : [] })
  for (const p of upright) if (p.f.mat === M.object && upright.some((q) => q.f.mat === M.wood && q.f.object === p.f.object && Math.abs(q.b.x + q.b.w / 2 - p.b.x - p.b.w / 2) < 14 && p.b.y + p.b.h < q.b.y + q.b.h * 0.6)) out.add(p.f)
  return out
}

/** Whether a line belongs to such a post. */
export const along = (posts: Set<Fill>, p: Path) => { const b = posts.size ? boxOf([p]) : null; return !!b && [...posts].some((f) => within(b, boxOf(f.paths), 5)) }

export interface Lily { object: number; leaf: Box; /** at its middle, with the colour it was drawn in */ blooms: { x: number; y: number; r: number; color: RGB }[]; seed: number }

/** Lilies on a pond, but only where somebody drew them. */
export function liliesOf(scene: Scene): Lily[] {
  return scene.objects.flatMap((o, object) => {
    if (o.kind !== 'water') return []
    const all = o.strokes.map((k) => scene.strokes[k]!), pads = all.filter((s) => s.closed && s.role === 'lily' && s.box.w > 12 && s.box.w < 220), cups = all.filter((s) => s.role === 'blossom')
    return pads.map((p, i) => ({ object, leaf: p.box, seed: hash(scene.seed, i, 47), blooms: cups.filter((c) => pads.reduce((a, q) => (away(q.box, c.box) < away(a.box, c.box) ? q : a), p) === p).map((c) => ({ x: c.box.x + c.box.w / 2, y: clamp(c.box.y + c.box.h * 0.6, p.box.y + p.box.h * 0.3, p.box.y + p.box.h * 0.75), r: clamp(c.box.w * 0.62, 7, 34), color: c.color })) }))
  })
}
const away = (a: Box, b: Box) => Math.hypot(a.x + a.w / 2 - b.x - b.w / 2, a.y + a.h / 2 - b.y - b.h / 2)

/** The same in oil: a dark wet leaf cut open to its middle, its far rim catching the sky, and a blossom whose petals are light at their tips. */
export function lily(z: Glaze, q: Lily, key: number, C: (r: Role) => Lab, light: number, mask: number) {
  const { x, y, w, h } = q.leaf, cx = x + w / 2, cy = y + h / 2, rx = w / 2, ry = clamp(h / 2, rx * 0.2, rx * 0.42), side = key > 0 ? 1 : -1, u = (n: number) => unit(q.seed, n), sky = blend(C('snow'), C('skyLow'), 0.5), dim = (c: Lab): Lab => [c[0] * light, c[1], c[2]]
  const green: Lab = dim([0.33, -0.024, 0.040]), dark: Lab = dim([0.16, -0.012, 0.012]), fresh: Lab = dim([0.52, -0.030, 0.062]), at = -side * 0.5 + Math.PI * (side > 0 ? 1 : 0) + 0.5 * (u(1) - 0.5), gap = 0.15
  const rim = (a: number, e: number, k: number, n = 26) => { const p: number[] = []; for (let j = 0; j <= n; j++) { const t = lerp(a, e, j / n), v = k * (1 + 0.025 * Math.sin(3 * t + 6 * u(2))); p.push(cx + Math.cos(t) * rx * v, cy + Math.sin(t) * ry * v) } return p }
  z.dab(cx + rx * 0.05, cy + ry * 0.45, rx * 1.12, ry * 1.1, 0, dark, 0.55, 0.7, mask) // what it keeps from the water
  z.dab(cx, cy, rx, ry, 0, green, 0.97, 0.07, mask)
  z.dab(cx + side * rx * 0.32, cy - ry * 0.18, rx * 0.62, ry * 0.62, 0, fresh, 0.55, 1, mask)
  for (let i = 0; i < 9; i++) { const a = at + gap + ((Math.PI * 2 - 2 * gap) * (i + 0.5)) / 9; z.line([cx, cy, cx + Math.cos(a) * rx * 0.5, cy + Math.sin(a) * ry * 0.5, cx + Math.cos(a) * rx * 0.9, cy + Math.sin(a) * ry * 0.9], Math.max(0.6, rx * 0.012), [1, 0.4], fresh, 0.35, [0.9, 0.6, 0], 0.8, mask) }
  // the cut shows the water under it
  z.line([cx, cy, cx + Math.cos(at) * rx * 0.55, cy + Math.sin(at) * ry * 0.55, cx + Math.cos(at) * rx * 1.03, cy + Math.sin(at) * ry * 1.03], rx * 0.055, [0.1, 0.9, 1.6], dim([0.40, -0.012, -0.022]), 0.9, [1, 1, 0.8], 0.25, mask)
  z.line(rim(Math.PI * 1.06, Math.PI * 1.94, 0.985), Math.max(0.7, ry * 0.055), [0.4, 1, 0.4], dim(sky), 0.6, side > 0 ? [0.2, 0.7, 1] : [1, 0.7, 0.2], 0.6, mask)
  z.line(rim(0.05 * Math.PI, 0.95 * Math.PI, 0.985), Math.max(0.8, ry * 0.075), [0.5, 1, 0.5], dark, 0.75, [0.4, 1, 0.4], 0.5, mask)
  for (const [n, b] of q.blooms.entries()) {
    const own = lab(b.color), grey = Math.hypot(own[1], own[2]) < 0.03, tint: Lab = grey ? [0.9, 0.012, 0.014] : own, tip: Lab = dim([0.9, tint[1] * 0.35, tint[2] * 0.35 + 0.01]), base: Lab = dim([clamp(tint[0], 0.42, 0.66), tint[1] * 0.85, tint[2] * 0.85]), R = b.r
    z.dab(b.x, b.y + R * 0.22, R * 1.0, R * 0.34, 0, dark, 0.6, 0.8, mask)
    // the outer ring lies open, the inner one stands
    for (const [ring, m, open, tall] of [[0, 9, 1, 0.62], [1, 6, 0.62, 0.95], [2, 4, 0.3, 1.02]] as const) for (let i = 0; i < m; i++) {
      const s = (i + 0.5) / m * 2 - 1, v = u(20 + n * 40 + ring * 10 + i) - 0.5, ex = b.x + s * R * open * (1 + 0.15 * v), ey = b.y - R * tall * (1 - 0.62 * s * s * (ring ? 1 : 1.35)) * (0.95 + 0.16 * v) + (ring ? 0 : R * 0.12), lit = clamp(0.5 + 0.45 * side * s + 0.25 * v)
      z.line([b.x + s * R * 0.12, b.y + R * 0.12, b.x + s * R * open * 0.7, lerp(b.y, ey, 0.5) + R * 0.05, ex, ey], R * (0.17 - 0.02 * ring), [0.5, 1.15, 0.8, 0.06], blend(base, tip, 0.2 + 0.8 * lit * (ring === 1 ? 0.8 : 1)), 0.94, [0.9, 1, 1], 0.3, mask)
      z.line([b.x + s * R * 0.2, b.y, lerp(b.x + s * R * open * 0.7, ex, 0.4) + side * R * 0.05, lerp(b.y, ey, 0.6), ex, ey], R * 0.022, [0.6, 1, 0.3], dim([0.40, tint[1] * 0.8, tint[2] * 0.8]), 0.55, [0.8, 1, 0.5], 0.6, mask)
      z.line([b.x + s * R * 0.12, b.y + R * 0.12, b.x + s * R * open * 0.62, lerp(b.y, ey, 0.42) + R * 0.06], R * 0.09, [1, 0.3], base, 0.55, [1, 0], 0.9, mask)
    }
    z.dab(b.x, b.y - R * 0.08, R * 0.16, R * 0.12, 0, dim([0.78, 0.03, 0.13]), 0.9, 0.6, mask)
  }
}
