/**
 * The way to a door. Two lines that run down from a house and away from each other are its two sides: they become a road
 * like one the recogniser has named, and a road is bare earth between two edges, with ruts in it.
 */
import { Material, type CleanStroke, type Composition, type Fill, type Line, type Path, type RGB, type Scene, type SceneObject } from '../../types.ts'
import { mix, rng } from '../../color.ts'
import { curve, resample } from '../../shapes.ts'
import { area, holds, lerp } from './clay.ts'

const HOMES = new Set<string>(['house', 'castle', 'tent'])
/** its two ends, the upper one first */
const down = (s: CleanStroke): Path => { const p = s.pts, n = p.length; if (p[1]! <= p[n - 1]!) return p; const q = new Float32Array(n); for (let k = 0; k < n; k += 2) { q[k] = p[n - 2 - k]!; q[k + 1] = p[n - 1 - k]! } return q }

/** The same drawing with such a pair as one road; the very same one if there is none. */
export function trodden(scene: Scene, base: Composition, earth: RGB): { scene: Scene; base: Composition } {
  if (scene.mood !== 'landscape') return { scene, base }
  // one of the two may have been taken for a whole path already
  const sides = scene.objects.flatMap((o, i) => { const s = (o.kind === 'line' || o.kind === 'path') && o.strokes.length === 1 ? scene.strokes[o.strokes[0]!]! : null; return s && s.thin && !s.closed && s.tool !== 'eraser' && s.box.h > 34 && s.pts.length > 7 && s.box.h > s.box.w * 0.4 ? [{ i, p: down(s) }] : [] })
  for (const home of scene.objects) {
    if (!HOMES.has(home.kind)) continue
    const { x, y, w, h } = home.box, foot = y + h, from = sides.filter(({ p }) => Math.abs(p[1]! - foot) < 40 && p[0]! > x - 12 && p[0]! < x + w + 12 && p[p.length - 1]! > foot + 30).sort((a, b) => a.p[0]! - b.p[0]!)
    for (let k = 0; k + 1 < from.length; k++) {
      const a = from[k]!, b = from[k + 1]!, ea = [a.p[a.p.length - 2]!, a.p[a.p.length - 1]!] as const, eb = [b.p[b.p.length - 2]!, b.p[b.p.length - 1]!] as const, wide = b.p[0]! - a.p[0]!
      if (wide < 8 || wide > Math.max(170, w * 0.7) || eb[0] - ea[0] < wide * 0.55 || Math.abs(ea[1] - eb[1]) > 110) continue
      // a road that all but reaches the lower edge runs out of the picture
      const on = (p: Path, e: readonly [number, number]) => { if (e[1] < 690) return [...p]; const n = p.length, q = Math.max(0, n - 14), t = (830 - e[1]) / Math.max(12, e[1] - p[q + 1]!); return [...p, e[0] + (e[0] - p[q]!) * Math.min(t, 6) * 0.9, 830] }
      const left = on(a.p, ea), right = on(b.p, eb), path: number[] = [...left]
      for (let q = right.length - 2; q >= 0; q -= 2) path.push(right[q]!, right[q + 1]!)
      const road = Float32Array.from(path)
      if (Math.abs(area(road)) < 900 || scene.objects.some((o, i) => o !== home && i !== a.i && i !== b.i && holds(road, o.box.x + o.box.w / 2, o.box.y + o.box.h * 0.9))) continue
      const x0 = Math.min(...road.filter((_, q) => !(q & 1))), x1 = Math.max(...road.filter((_, q) => !(q & 1))), top = Math.min(a.p[1]!, b.p[1]!), i = Math.min(a.i, b.i), j = Math.max(a.i, b.i)
      const way: SceneObject = { ...scene.objects[i]!, kind: 'path', strokes: [...scene.objects[a.i]!.strokes, ...scene.objects[b.i]!.strokes], outline: null, box: { x: x0, y: top, w: x1 - x0, h: Math.min(800, Math.max(ea[1], eb[1])) - top }, parts: {} }
      const fills = base.fills.filter((f) => f.object !== i && f.object !== j), at = fills.findIndex((f) => (f.object ?? -1) >= 0 && f.mat !== Material.light && f.mat !== Material.cloud && f.mat !== Material.sky), fill: Fill = { type: 'fill', paths: [road], color: earth, mat: Material.ground, object: i, detail: 0.4 }
      fills.splice(at < 0 ? fills.length : at, 0, fill)
      return { scene: { ...scene, objects: scene.objects.map((o, q) => (q === i ? way : q === j ? { ...o, strokes: [], outline: null } : o)) }, base: { ...base, fills, lines: base.lines.filter((l) => l.object !== i && l.object !== j) } }
    }
  }
  return { scene, base }
}

/** The road itself among all that a builder lays on it: its largest piece. */
export function roadOf(fills: readonly Fill[], i: number): Fill | null {
  let best: Fill | null = null, most = 0
  for (const f of fills) if (f.object === i && (f.mat === Material.ground || f.mat === Material.field) && f.paths.length === 1) { const a = Math.abs(area(f.paths[0]!)); if (a > most * 1.02) { best = f; most = a } }
  return best
}

/** Both edges, the ruts that wheels have worn, and a few stones, fewer and smaller the farther away. */
export function worn(p: Path, seed: number, dark: RGB, earth: RGB, chalk: boolean): Line[] {
  const own = rng(seed * 3 + 19), lines: Line[] = [], ring = resample(p, 7, true), n = ring.length / 2
  let y0 = 1e9, y1 = -1e9
  for (let i = 1; i < p.length; i += 2) { y0 = Math.min(y0, p[i]!); y1 = Math.max(y1, p[i]!) }
  const across = (y: number): [number, number] | null => { let lo = 1e9, hi = -1e9; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) { const a = p[j + 1]!, b = p[i + 1]!; if (a > y !== b > y) { const x = p[j]! + ((p[i]! - p[j]!) * (y - a)) / (b - a); lo = Math.min(lo, x); hi = Math.max(hi, x) } } return hi > lo ? [lo, hi] : null }
  // the edge is broken by grass growing in, and it is no line across the threshold
  const wide = (y: number) => { const q = across(y); return q ? q[1] - q[0] : 0 }, near = (y: number) => lerp(0.45, 1, (y - y0) / Math.max(1, y1 - y0))
  for (let k = 0; k < n; ) {
    const m = Math.min(n - k, 6 + Math.floor(own() * 14)), pts = ring.slice(k * 2, (k + m + 1) * 2), mid = pts[Math.floor(pts.length / 4) * 2 + 1] ?? 0
    if (m > 3 && mid > y0 + 7 && mid < 812) lines.push({ pts, press: Float32Array.from({ length: pts.length / 2 }, (_, q) => 0.45 + 0.55 * Math.sin((Math.PI * (q + 0.5)) / (pts.length / 2))), width: (chalk ? 4.6 : 3.8) * near(mid), color: dark, alpha: chalk ? 0.95 : 0.62, role: chalk ? 'contour' : 'detail' })
    k += m
  }
  for (const v of [0.30, 0.68]) {
    let run: number[] = []
    const flush = () => { if (run.length > 7) lines.push({ pts: curve(run, false, 3), width: (chalk ? 2.6 : 6) * near(run[run.length - 1]!), color: chalk ? dark : mix(earth, dark, 0.42), alpha: chalk ? 0.6 : 0.42, role: 'detail' }); run = [] }
    for (let y = y0 + 10; y < Math.min(812, y1); y += 13) { const q = across(y); if (!q || own() < 0.12) { flush(); continue } run.push(lerp(q[0], q[1], v + 0.04 * Math.sin(y * 0.045 + v * 9) + 0.02 * (own() - 0.5)), y) }
    flush()
  }
  for (let k = 0; k < 16; k++) {
    const y = lerp(y0 + 14, Math.min(796, y1 - 4), Math.sqrt(own())), q = across(y), l = Math.min(13, wide(y) * 0.10) * (0.6 + 0.6 * own())
    if (!q || l < 2.2) continue
    const x = lerp(q[0], q[1], 0.10 + 0.80 * own())
    lines.push({ pts: Float32Array.of(x - l, y + 0.6, x, y - l * 0.16, x + l, y + 0.4), width: (chalk ? 2.6 : 3.6) * near(y), color: chalk ? dark : own() < 0.45 ? mix(earth, [1, 0.97, 0.88], 0.45) : mix(earth, dark, 0.5), alpha: chalk ? 0.6 : 0.6, role: 'detail' })
  }
  return lines
}
