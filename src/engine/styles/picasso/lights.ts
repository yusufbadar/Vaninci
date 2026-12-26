/** What gives light on a blue evening: a veiled sun, a cold moon, a few stars. None of them shines; they only glow through the haze. */
import { Material, type RGB, type SceneObject } from '../../types.ts'
import { type Poly, TAU, area, between, bounds, chance, clamp, curve, key, simplify, turned } from './geom.ts'
import { cutout, playing } from './cuts.ts'
import { type Dusk, ball } from './evening.ts'
import { hex, mix, shade } from './stage.ts'
import { discOf, litMoon, visageOf } from './things.ts'

/** Breaths of the same light in the air around it, scrubbed in with the wall brush. */
function haze(s: Dusk, k: number, x: number, y: number, r: number, c: RGB, far: number) {
  const sky = s.behind(x, y)
  for (const [i, f] of [1, 0.68, 0.42].entries()) s.fill(ball(x + between(k, 50 + i, -0.1, 0.1) * r, y + between(k, 55 + i, -0.1, 0.1) * r, r * (1 + far * f), r * (1 + far * f * 0.86)), mix(sky, c, [0.10, 0.22, 0.38][i]!), { mat: Material.sky, detail: 0.35 })
}
const shapeIn = (s: Dusk, o: SceneObject, x: number, y: number, r: number): Poly => playing(s, o, 'outline', 'disc').map((q) => cutout(q, 0.01)).find(Boolean) ?? ball(x, y, r)
const round = (p: Poly): Poly => [...p, p[0]!, p[1]!]
/** A face that somebody drew on it: heavy lids in soft hollows, a thin mouth, craters as breaths of shadow. */
function dream(s: Dusk, o: SceneObject, k: number, x: number, y: number, r: number, c: RGB, sky: RGB, spots: boolean) {
  const v = visageOf(s, o, x, y, r), dim = mix(c, sky, 0.42), line = mix(sky, s.deep, 0.75), w = clamp(r * 0.03, 1.4, 4)
  for (const [i, q] of v.rings.entries()) { const p = cutout(q, 0.03); if (p) { s.fill(p, dim, { mat: Material.object, detail: 0.6, to: mix(c, sky, 0.24), grad: [q.box.x, q.box.y, q.box.x + q.box.w, q.box.y + q.box.h] }); s.edge(round(p), w * 0.8, { key: key(k, 30 + i), alpha: 0.4, taper: 0.4 }) } }
  for (const [i, [ex, ey]] of v.eyes.entries()) {
    const h = r * 0.2, j = Math.sign(ex - x) || 1
    s.fill(ball(ex, ey - h * 0.1, h * 1.25, h * 0.85), dim, { mat: Material.object, detail: 0.6, radial: true, to: c, grad: [ex, ey, h * 0.3, h * 1.25] })
    s.edge(curve([ex - h, ey, ex - h * 0.4, ey + h * 0.34, ex + h * 0.4, ey + h * 0.32, ex + h, ey - h * 0.04]), w * 1.5, { key: key(k, 12 + i), taper: 0.7 }); s.edge(curve([ex - h * 0.95, ey - h * 0.55, ex, ey - h * 0.85, ex + h * 0.95, ey - h * 0.6 + j * h * 0.1]), w, { key: key(k, 14 + i), taper: 0.8, alpha: 0.6 })
  }
  if (v.nose || v.eyes.length === 2) { const nx = v.nose?.[0] ?? (v.eyes[0]![0] + v.eyes[1]![0]) / 2, ny = v.nose?.[1] ?? v.eyes[0]![1] + r * 0.34; s.edge(curve([nx - r * 0.03, ny - r * 0.3, nx + s.lee * r * 0.02, ny - r * 0.12, nx + s.lee * r * 0.07, ny, nx - s.lee * r * 0.02, ny + r * 0.02]), w, { key: key(k, 16), taper: 0.7, alpha: 0.7 }) }
  if (v.mouth) { const b = bounds(v.mouth); s.line(v.mouth.map((q, i) => (i & 1 ? q + b.w * 0.05 : q)), w * 3, mix(dim, hex('#7d5f66'), 0.5), { key: key(k, 17), taper: 0.8, dry: 0.3, alpha: 0.6 }); s.edge(v.mouth, w * 1.3, { key: key(k, 18), taper: 0.8 }) }
  for (const q of v.rest) s.line(simplify(q.pts, 1.6), w * 1.2, line, { key: key(q.raw[0]!, q.raw[1]!), dry: 0.4, taper: 0.5, alpha: 0.6 })
  // shadows of its own only where nobody drew any
  if (spots && r > 16 && !v.rings.length && !v.eyes.length && !v.mouth) for (const [i, [u, t, f]] of ([[0.3, -0.25, 0.26], [-0.28, 0.2, 0.34], [0.2, 0.42, 0.18]] as const).entries()) s.fill(ball(x + u * r, y + t * r, r * f, r * f * 0.7), mix(c, sky, 0.3), { mat: Material.object, detail: 0.6, flow: { mode: 'angle', at: [between(k, 20 + i, 0, 3)] } })
}

export function sun(s: Dusk, o: SceneObject, k: number) {
  const [x, y, r] = discOf(s, o), p = shapeIn(s, o, x, y, r), c = mix(hex('#d8cd98'), o.tint ? s.tint(o.tint) : hex('#d8b878'), 0.4), sky = s.behind(x, y)
  haze(s, k, x, y, r, c, 1.5)
  // the visitor's own rays, dry and short of breath; nobody else's
  for (const [i, q] of playing(s, o, 'ray').entries()) {
    // (a tick becomes one short pull of the brush away from the disc, or it would be a crumb)
    const mx = q.box.x + q.box.w / 2, my = q.box.y + q.box.h / 2, d = Math.hypot(mx - x, my - y) || 1, tick = Math.max(q.box.w, q.box.h) < r * 0.62, a = Math.max(r * 1.22, d - r * 0.24), z = Math.max(a + r * 0.42, d + r * 0.3), at = (t: number): [number, number] => [x + ((mx - x) / d) * t, y + ((my - y) / d) * t]
    s.line(tick ? [...at(a), ...at(z)] : Array.from(q.pts), clamp(r * 0.17, 3.5, 13), mix(sky, c, 0.62), { key: key(k, 10 + i), dry: 0.42, taper: 0.6, swell: 0.5, alpha: 0.8 })
  }
  s.fill(p, shade(c, 0.03), { mat: Material.object, detail: 0.45, to: mix(c, sky, 0.38), grad: [x - s.lee * r, y - r, x + s.lee * r, y + r], flow: { mode: 'swirl', at: [x, y], force: 0.8 } })
  dream(s, o, k, x, y, r, shade(c, 0.03), sky, false)
  s.edge(round(p), clamp(r * 0.035, 1.3, 3), { key: key(k, 1), alpha: 0.4, taper: 0 })
}

export function moon(s: Dusk, o: SceneObject, k: number) {
  const [x, y, r] = discOf(s, o), p = litMoon(s, o) ?? ball(x, y, r), c = mix(hex('#cfdcc8'), o.tint ? s.tint(o.tint) : hex('#d9d3a8'), 0.35), sky = s.behind(x, y), full = Math.abs(area(p)) > 0.86 * Math.PI * r * r
  haze(s, k, x, y, r, c, full ? 1.3 : 0.9)
  // the part of it that is only guessed
  if (!full) s.fill(ball(x, y, r * 1.02), mix(sky, c, 0.16), { mat: Material.object, detail: 0.4 })
  s.fill(p, c, { mat: Material.object, detail: 0.6, to: mix(c, sky, 0.28), grad: [x - s.lee * r, y - r * 0.6, x + s.lee * r, y + r * 0.6], flow: { mode: 'angle', at: [0.5], force: 0.7 } })
  dream(s, o, k, x, y, r, c, sky, full)
  s.edge(round(p), clamp(r * 0.04, 1.3, 3), { key: key(k, 1), alpha: 0.45, taper: 0 })
}

/** A star is a cross of four thin strokes of the brush, put down and lifted. */
export function star(s: Dusk, o: SceneObject, k: number) {
  const [x, y, d] = discOf(s, o), r = Math.max(6, d * 1.1), c = mix(hex('#dbe3cc'), o.tint ? s.tint(o.tint) : hex('#dbe3cc'), 0.4), a = between(k, 1, -0.25, 0.25), n = chance(k, 2) < 0.5 ? 4 : 3
  s.line([x - 0.5, y, x + 0.5, y + 0.5], r * 2.6, mix(s.behind(x, y), c, 0.5), { key: key(k, 3), dry: -1, alpha: 0.5, taper: 0, swell: 0 })
  for (let i = 0; i < n; i++) { const L = r * (i === 0 ? 1.15 : between(k, 4 + i, 0.6, 0.85)); s.line(turned([x, y - L, x + r * 0.04, y, x, y + L], x, y, a + (i / n) * TAU * 0.5), clamp(r * 0.34, 2.4, 9), c, { key: key(k, 8 + i), swell: 1, taper: 1, dry: 0.25 }) }
  s.line([x - 0.5, y, x + 0.5, y + 0.5], clamp(r * 0.55, 3, 14), shade(c, 0.04), { key: key(k, 12), taper: 0, swell: 0, dry: 0.1 })
}
