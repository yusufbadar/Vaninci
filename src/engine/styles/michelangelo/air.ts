/** What hangs in the air: smoke that rolls, and the light that goes out from a sun. */
import type { Line, Path, Scene } from '../../types.ts'
import { ellipse } from '../../shapes.ts'
import { rng } from '../../color.ts'
import { type Cut, type Shaped, clamp, lerp, wound } from './clay.ts'

/**
 * The builders' smoke is a ribbon. Here it is rolled up like his clouds: ball upon ball from the chimney upward, each
 * lying over the one before. `rims` are the stem and their outlines, `laps` the undersides, away from the light.
 */
export function billow(f: Shaped, seed: number, key: readonly [number, number, number]): { fill: Shaped; cuts: Cut[]; rims: Path[]; laps: Path[] } | null {
  const p = f.paths[0], n = p ? Math.floor(p.length / 4) : 0
  if (!p || f.paths.length !== 1 || n < 4) return null
  // a ribbon runs up one side and down the other: opposite points make its middle
  const mid = Array.from({ length: n }, (_, i) => { const a = i * 2, b = (2 * n - 1 - i) * 2; return [(p[a]! + p[b]!) / 2, (p[a + 1]! + p[b + 1]!) / 2, Math.hypot(p[a]! - p[b]!, p[a + 1]! - p[b + 1]!) / 2] as const }), run = [0]
  for (let i = 1; i < n; i++) run.push(run[i - 1]! + Math.hypot(mid[i]![0] - mid[i - 1]![0], mid[i]![1] - mid[i - 1]![1]))
  const long = run[n - 1]!, rnd = rng(seed * 131 + 7), balls: [number, number, number][] = []
  if (long < 14) return null
  const spot = (s: number) => { let i = 0; while (i < n - 2 && run[i + 1]! < s) i++; const a = mid[i]!, b = mid[i + 1]!, t = clamp((s - run[i]!) / (run[i + 1]! - run[i]! || 1)), l = run[i + 1]! - run[i]! || 1; return { x: lerp(a[0], b[0], t), y: lerp(a[1], b[1], t), w: lerp(a[2], b[2], t), nx: -(b[1] - a[1]) / l, ny: (b[0] - a[0]) / l } }
  for (let s = 0, side = rnd() < 0.5 ? -1 : 1; s <= long && balls.length < 26; side = -side) {
    const q = spot(s), t = s / long, r = clamp(q.w * (0.9 + 1.3 * t) * (0.8 + 0.5 * rnd()), 5, 54) * (t > 0.86 ? 0.75 : 1), out = side * r * (0.10 + 0.40 * rnd())
    if (t > 0.12) balls.push([q.x + q.nx * out, q.y + q.ny * out, r])
    if (t > 0.25 && r > 9) balls.push([q.x - q.nx * side * r * 0.80, q.y - q.ny * side * r * 0.80 + r * 0.3 * (rnd() - 0.5), r * (0.45 + 0.3 * rnd())])
    s += r * 1.05
  }
  const rims = [wound(p), ...balls.map(([x, y, r]) => wound(ellipse(x, y, r, r * 0.94, 0, 28)))], lee = Math.atan2(-key[1], -key[0]), laps = balls.map(([x, y, r]) => Float32Array.from({ length: 24 }, (_, i) => { const a = lee + ((i >> 1) / 11 - 0.5) * 2.5; return i & 1 ? y + Math.sin(a) * r * 0.9 : x + Math.cos(a) * r * 0.96 }))
  const cuts = balls.map(([x, y, r]): Cut => ({ pts: Float32Array.of(x - r * 1.05, y, x, y, x + r * 1.05, y), width: r * 2.1, h: r * 0.34, tool: 'dome', alpha: 0.95 }))
  return { fill: { ...f, paths: rims, bulge: 0.7, detail: 0.4, as: { fold: 0 } }, cuts, rims, laps }
}

/** On paper a sun is what is left bare: strokes go out from it on all sides, long and short by turns. */
export function glory(scene: Scene): Line[] {
  const color = [0.65, 0.38, 0.29] as const, rays = 52
  return scene.lights.filter((l) => l.kind === 'sun').flatMap((l) => Array.from({ length: rays }, (_, i): Line => {
    const rnd = rng(i * 31 + 5), a = ((i + 0.7 * (rnd() - 0.5)) / rays) * Math.PI * 2, r0 = l.r * (1.10 + 0.10 * rnd()), r1 = l.r * (i % 2 ? 1.42 : 1.95) * (0.85 + 0.35 * rnd()), bow = 0.05 * (rnd() - 0.5), pts = new Float32Array(12)
    for (let k = 0; k < 6; k++) { const t = k / 5, r = lerp(r0, r1, t), b = a + bow * t * t; pts[k * 2] = l.x + Math.cos(b) * r; pts[k * 2 + 1] = l.y + Math.sin(b) * r }
    return { pts, press: Float32Array.of(0.6, 1, 0.9, 0.7, 0.45, 0.2), width: 2.3, alpha: 0.62, color: [...color], role: 'ink' }
  }))
}
