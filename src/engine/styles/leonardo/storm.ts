/**
 * Rain with a pen, after his storm over an alpine valley: one great cloud of rolling arcs, dark underneath, and the water
 * falling out of it in long slanting strokes that hide whatever lies behind them.
 */
import { box } from '../../shapes.ts'
import { Material as M, type Composition, type Path, type Scene } from '../../types.ts'
import { clamp, ease, hash, hatch, lerp, trace, unit } from './hand.ts'
import { GALL, type Ink, Mask } from './quill.ts'
import { spans } from './worked.ts'

/** The drawn cloud of rain as one: its upper and lower edge from left to right. */
export interface Storm { x: number; w: number; top: number[]; low: number[]; foot: number; object: number }
const N = 72
export function stormsOf(scene: Scene, comp: Composition): Storm[] {
  return scene.objects.flatMap((o, i): Storm[] => {
    if (o.kind !== 'rain') return []
    const paths = comp.fills.filter((f) => f.object === i && f.mat === M.cloud).flatMap((f) => f.paths); if (!paths.length) return []
    const b = paths.map(box).reduce((a, c) => { const x = Math.min(a.x, c.x), y = Math.min(a.y, c.y); return { x, y, w: Math.max(a.x + a.w, c.x + c.w) - x, h: Math.max(a.y + a.h, c.y + c.h) - y } }); if (b.w < 40) return []
    const raw = Array.from({ length: N }, (_, k) => { const x = b.x + b.w * ((k + 0.5) / N), q = paths.flatMap((p) => spans(p, Math.PI / 2, -x)); return q.length ? [Math.min(...q.map((s) => s[0])), Math.max(...q.map((s) => s[1]))] as const : null })
    // no cloud is thicker than it is long, and gaps between drawn strokes are cloud as well
    const calm = (e: 0 | 1) => raw.map((_, k) => { let s = 0, w = 0; for (let j = -6; j <= 6; j++) { const q = raw[k + j]; if (q) { const g = Math.exp(-j * j / 14); s += q[e] * g; w += g } } return w ? s / w : b.y + b.h / 2 }), top = calm(0), low = calm(1).map((y, k) => Math.min(y, top[k]! + b.w * 0.27))
    // it hangs level: the underside is nearly flat, as air of one height rains at one height, and the ends run out thin
    const level = low.reduce((a, y) => a + y, 0) / N; for (let k = 0; k < N; k++) { const u = Math.abs((k + 0.5) / N * 2 - 1), y = lerp(low[k]!, level, 0.72), t = Math.min(top[k]!, y - b.w * 0.09); low[k] = y - b.w * 0.05 * u ** 6; top[k] = lerp(t, low[k]! - 4, u ** 5) }
    return [{ x: b.x, w: b.w, top, low, foot: Math.max(scene.horizon + 26, o.box.y + o.box.h, Math.max(...low) + 60), object: i }]
  })
}
/** Whether something of the country lies behind the falling water. */
export const veiled = (s: Storm, b: { x: number; y: number; w: number; h: number }) => b.x < s.x + s.w + 20 && b.x + b.w > s.x - 50 && b.y + b.h < s.foot + 40

export function pour(ink: Ink, s: Storm, o: { firm: number; hatch: number; load: number; light: readonly [number, number]; metal: boolean }) {
  const seed = hash(s.x / 20, s.w / 20, s.object), u = (...k: number[]) => unit(seed, ...k), at = (e: number[], x: number) => { const k = clamp(((x - s.x) / s.w) * N - 0.5, 0, N - 1), i = Math.floor(k); return lerp(e[i]!, e[Math.min(N - 1, i + 1)]!, k - i) }
  const nib = (w: number, load: number, n: number, mask: number = Mask.all) => ({ w: o.firm * w, load: o.load * load, color: GALL, mask, seed: hash(seed, n) }), ring: number[] = [], back: number[] = []
  for (let k = 0; k < N; k++) { const x = s.x + s.w * ((k + 0.5) / N); ring.push(x, s.top[k]!); back.unshift(x, s.low[k]!) }
  const body: Path = new Float32Array([...ring, ...back]), tall = Math.max(...s.low.map((y, k) => y - s.top[k]!))
  // arcs roll over each other along the upper edge, and smaller ones again inside; each begins under the one before
  for (const [row, depth, size] of [[0, 0, 1], [1, 0.30, 0.82], [2, 0.58, 0.66]] as const) {
    let x = s.x + s.w * (row ? 0.05 + 0.06 * row * u(row, 1) : 0.005), n = 0
    while (x < s.x + s.w * (row ? 0.95 : 0.99)) {
      const wide = clamp(s.w * lerp(0.085, 0.17, u(row, n, 2)) * size, 16, 150), x1 = Math.min(x + wide, s.x + s.w * 0.995), H = (q: number) => at(s.low, q) - at(s.top, q), y0 = at(s.top, x) + H(x) * depth, y1 = at(s.top, x1) + H(x1) * depth, r = (x1 - x) * lerp(0.36, 0.56, u(row, n, 3)), p: number[] = []
      if (!row || u(row, n, 4) < 0.78) {
        for (let k = 0; k <= 14; k++) { const a = lerp(-0.12, 1.10, k / 14) * Math.PI, c = (1 - Math.cos(a)) / 2; p.push(lerp(x, x1, c), lerp(y0, y1, c) - Math.sin(a) * r) }
        // some roll in at their end
        if (u(row, n, 5) < 0.4) { const e = r * 0.34, X = p.at(-2)!, Y = p.at(-1)!; for (let k = 1; k <= 12; k++) { const a = (k / 12) * 4.6, c = e * (1 - 0.06 * k); p.push(X - e + Math.cos(a) * c, Y + Math.sin(a) * c) } }
        trace(ink, p, nib(row ? 0.50 : 0.82, row ? 1.15 : 1.6, row * 100 + n), [0.35, 1, 1.1, 0.7, 0.35], 3, 0.8)
      }
      x = lerp(x, x1, row ? 1.12 : 0.86); n++
    }
  }
  // the belly: flat waves, and shade that thickens downward
  for (let i = 0; i < 5; i++) { const a = s.x + s.w * lerp(0.06, 0.62, u(i, 7)), b = Math.min(s.x + s.w * 0.96, a + s.w * lerp(0.18, 0.40, u(i, 8))), p: number[] = []; for (let k = 0; k <= 18; k++) { const x = lerp(a, b, k / 18); p.push(x, lerp(at(s.top, x), at(s.low, x), lerp(0.80, 1.0, i / 4)) + Math.sin(k * 0.9 + i * 2) * tall * 0.018) } trace(ink, p, nib(0.55, 1.2, 400 + i), [0.2, 1, 0.8, 0.2], 4, 0.8) }
  const tone = (x: number, y: number) => { const t = clamp((y - at(s.top, x)) / Math.max(at(s.low, x) - at(s.top, x), 1)); return 0.95 * ease(0.34, 0.98, t) + 0.12 * ease(0.2, 0.6, t) * clamp(0.5 - ((x - s.x) / s.w - 0.5) * Math.sign(o.light[0]) * 1.4) }
  hatch(ink, [body], false, { angle: 0.66, pitch: 5.2, w: o.hatch, mask: Mask.all, seed, light: [o.light[0], o.light[1]], tone, len: 80 } as Parameters<typeof hatch>[3])
  hatch(ink, [body], false, { angle: 0.10, pitch: 5.6, w: o.hatch * 0.9, mask: Mask.all, seed: seed + 5, light: [o.light[0], o.light[1]], tone: (x, y) => clamp(tone(x, y) * 1.9 - 1.0), len: 110 } as Parameters<typeof hatch>[3])
  // the water: long strokes with one slant, close together where the cloud is darkest, broken off at different heights
  const slant = -0.20 * (u(9) < 0.5 ? 1 : -1), many = Math.round(clamp(s.w / 4.2, 24, 150))
  for (let i = 0; i < many; i++) {
    const t = (i + 0.9 * u(i, 11)) / many, x = s.x + s.w * lerp(0.05, 0.95, t), y0 = at(s.low, x) - 6 + 14 * u(i, 12), y1 = s.foot + 34 * (u(i, 13) - 0.4), gust = 0.55 + 0.45 * Math.sin(t * 9 + u(10) * 6); let y = lerp(y0, y1, 0.30 * u(i, 14) * u(i, 15))
    for (let j = 0; j < 3 && y < y1 - 12; j++) {
      const l = (y1 - y0) * lerp(0.22, 0.62, u(i, j, 16)), e = Math.min(y1, y + l); trace(ink, [x + slant * (y - y0), y, x + slant * ((y + e) / 2 - y0) + 0.8, (y + e) / 2, x + slant * (e - y0), e], nib(0.36 + 0.18 * u(i, j, 17), lerp(0.75, 1.35, gust), 500 + i * 3 + j), [0.5, 1, 0.25], 8, 0.5)
      y = e + (y1 - y0) * lerp(0.05, 0.30, u(i, j, 18)); if (u(i, j, 19) > 0.35 + 0.6 * gust) break
    }
    // where it strikes the ground it leaps up again
    if (u(i, 20) < 0.24) { const X = x + slant * (y1 - y0), r = 2.5 + 3 * u(i, 21); trace(ink, [X - r, y1 + 3, X - r * 0.4, y1 + 5, X + r, y1 + 3.4], nib(0.4, 0.95, 900 + i), [0.3, 1, 0.3], 2, 0.3); for (const g of [-1, 1]) trace(ink, [X + g, y1 + 2, X + g * r * 1.1, y1 - r * 1.1], nib(0.34, 0.9, 1100 + i * 2 + g), [1, 0.3], 2, 0.3) }
  }
}
