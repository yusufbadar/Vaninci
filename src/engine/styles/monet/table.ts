/**
 * A table, as in his own still lifes (The Luncheon, the galettes, the jar of peaches): boards of a warm middle brown in long
 * strokes along their length, cool light from the window on the upper rim, violet brown under it, and never black. The thing on it
 * throws a soft shadow over the boards. Out of doors it is the same wood.
 */
import { lch, lightness, mix, shade } from '../../color.ts'
import type { Look } from '../../style.ts'
import { Material, type Fill, type Line, type Path, type RGB, type Scene } from '../../types.ts'
import { Mark } from './brushes.ts'
import type { Mode } from './palette.ts'
import { pull } from './pull.ts'
import { boxOf, girth, within } from './shapes.ts'
import type { Touches } from './studio.ts'

/** Lightness of boards, rim, apron, the shade under the rim, a leg and the light on it; then how strong and which way the brown leans. */
const DAY = { giverny: [0.70, 0.79, 0.55, 0.44, 0.41, 0.61, 0.056, 60], sunrise: [0.56, 0.63, 0.45, 0.37, 0.37, 0.49, 0.036, 62], haystack: [0.65, 0.75, 0.51, 0.42, 0.40, 0.56, 0.062, 48] } as const
const NIGHT = { giverny: [0.48, 0.58, 0.39, 0.33, 0.31, 0.43, 0.034, 44], sunrise: [0.42, 0.50, 0.36, 0.31, 0.28, 0.38, 0.028, 50], haystack: [0.48, 0.57, 0.40, 0.34, 0.31, 0.43, 0.038, 30] } as const

export function woods(scene: Scene, look: Look, mode: Mode) {
  const [top, rim, apron, under, leg, lit, C, H] = (scene.night < 0.5 ? DAY : NIGHT)[mode], cool = look.role('shadow', scene.night), own = look.role('wood', scene.night)
  const brown = (L: number, violet = 0) => { const c = mix(mix(lch(L, C, H), own, 0.15), cool, violet); return shade(c, L - lightness(c)) }
  return { brown, top: brown(top), rim: mix(brown(rim), look.role('skyLow', scene.night), 0.45), apron: brown(apron, 0.20), under: brown(under, 0.42), leg: brown(leg, 0.10), lit: brown(lit), far: brown(leg - 0.02, 0.32), farLit: brown((leg + lit) / 2 - 0.02, 0.24), L: top }
}

/** Where a shape begins and ends above one place. */
function span(p: Path, x: number): readonly [number, number] | undefined {
  let a = Infinity, b = -Infinity
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) { const x0 = p[j]!, x1 = p[i]!; if ((x0 <= x) === (x1 <= x)) continue; const y = p[j + 1]! + ((x - x0) / (x1 - x0)) * (p[i + 1]! - p[j + 1]!); a = Math.min(a, y); b = Math.max(b, y) }
  return b > a ? [a, b] : undefined
}

/** Boards, rim, apron and the shadows on them. The grid paints the wood (hand.ts, `plank`), the strokes one looks at are pulled by hand. */
export function boards(t: Touches, scene: Scene, look: Look, mode: Mode, i: number, fills: Fill[], lines: Line[], air: (c: RGB) => RGB, glow: number, gone: Set<Fill | Line>, as: Map<Fill, Fill>) {
  const wood = woods(scene, look, mode), [kx] = scene.key, rnd = t.from(scene.seed + 9311 + i), own = fills.filter((f) => f.object === i && f.mat === Material.wood && !f.bulge && (f.detail ?? 1) <= 0.65), top = own.filter((f) => f.detail === 0.5).sort((a, b) => girth(b.paths[0]!) - girth(a.paths[0]!))[0]
  if (!top) return
  const p = top.paths[0]!, [x0, y0, x1, y1] = boxOf(top), planks = own.filter((f) => f.detail === 0.65 && f.flow?.mode === 'angle' && f.flow.force === 0.9), edge = own.find((f) => f.detail === 0.6), last = fills.lastIndexOf(own[own.length - 1]!)
  const things = fills.slice(last + 1).filter((f) => f.object !== undefined && f.object !== i && f.mat !== Material.shadow && f.mat !== Material.light && f.mat !== Material.water).map((f) => ({ f, b: boxOf(f) }))
  const taken = (x: number, y: number) => things.some(({ f, b }) => x > b[0] - 4 && x < b[2] + 4 && y > b[1] - 3 && y < b[3] + 3 && f.paths.some((q) => within(q, x - 4, y) || within(q, x + 4, y) || within(q, x, y - 3) || within(q, x, y + 3)))
  /** one pull from a to b; it stops at whatever stands in its way, and at `ok` */
  const along = (a: number, b: number, y: (x: number) => number | undefined, w: number, c: RGB, ok: (x: number, y: number) => boolean = () => true, soft = 0) => {
    let run: number[] = []; const lay = () => { const n = run.length; if (n >= 6 && soft) t.put({ x: (run[0]! + run[n - 2]!) / 2, y: (run[1]! + run[n - 1]!) / 2, len: run[n - 2]! - run[0]! + w * 0.5, wid: w, ang: (rnd() - 0.5) * 0.05, bend: 0.1, brush: Mark.scrub, c: air(c), alpha: soft, dry: 0.4, height: 0.4 }); else if (n >= 6) pull(t, { pts: new Float32Array(run), closed: false }, 1, w, air(c), { seed: scene.seed + run.length, lift: 0.7, sink: 0 }); run = [] }
    for (let x = a; x <= b; x += 5) { const v = y(x); if (v === undefined || taken(x, v) || !ok(x, v)) lay(); else run.push(x, v) }
    lay()
  }
  const fine = (g: number) => Math.max(0.44, Math.min(0.74, 0.74 - (g - 10) * 0.025)), mean = planks.reduce((a, f) => a + lightness(f.color), 0) / Math.max(1, planks.length)
  for (const f of own) {
    const g = girth(f.paths[0]!), c = f === top ? shade(wood.top, -0.09) : planks.includes(f) ? shade(wood.top, Math.max(-0.02, Math.min(0.025, 0.4 * (lightness(f.color) - mean)))) : f === edge ? wood.apron : shade(wood.apron, -0.025)
    as.set(f, { ...f, color: c, color2: shade(mix(c, wood.under, f === top || planks.includes(f) ? 0.14 : 0.35), 0), glow, detail: fine(g) })
  }
  // long strokes along each board; most of its own brown, one in the light of the window, one in rose
  const rows = planks.length ? planks.map((f) => ({ q: f.paths[0]!, b: boxOf(f) })) : [{ q: p, b: [x0, y0, x1, y1] as const }]
  for (const { q, b } of rows) {
    const h = b[3] - b[1], w = Math.max(3.5, Math.min(11, h * 0.30)), long = b[2] - b[0]
    for (const v of h > 11 ? [0.25, 0.52, 0.78] : [0.5]) for (let x = b[0] + rnd() * long * 0.12; x < b[2] - 20; ) {
      const len = Math.min(b[2] - x, 70 + rnd() * 0.34 * long), r = rnd(), c = r < 0.20 ? mix(wood.top, wood.rim, 0.55) : r < 0.34 ? mix(wood.top, look.role('petal', scene.night), 0.16) : r < 0.50 ? wood.brown(wood.L - 0.06, 0.12) : shade(wood.top, (rnd() - 0.5) * 0.035)
      if (rnd() < 0.72) along(x + 3, x + len - 3, (u) => { const s = span(q, u); return s && s[0] + (s[1] - s[0]) * v }, w, c)
      x += len * 0.94
    }
  }
  // what stands on it keeps the light off the boards, on the side away from the window; softer at its rim
  const stands = new Map<number, [number, number, number, number]>()
  for (const { f, b } of things) { const s = stands.get(f.object!); if (!s) stands.set(f.object!, [...b]); else { s[0] = Math.min(s[0], b[0]); s[1] = Math.min(s[1], b[1]); s[2] = Math.max(s[2], b[2]); s[3] = Math.max(s[3], b[3]) } }
  const away = kx >= 0 ? -1 : 1
  for (const [a, , b, foot] of stands.values()) {
    const mid = (a + b) / 2, w = b - a, on = span(p, mid); if (!on || foot < on[0] || foot > on[1] + 14 || w > 0.9 * (x1 - x0)) continue
    const deep = Math.max(7, Math.min(0.20 * w, 0.42 * (on[1] - on[0]))), y = Math.min(foot - deep * 0.35, on[1] - deep * 0.5), wid = Math.max(5, deep * 0.72)
    for (const [v, far, k] of [[-0.62, 0.62, 0.45], [0.62, 0.52, 0.45], [-0.25, 0.80, 0.8], [0.22, 0.72, 0.9]] as const) { const e = mid + away * w * (0.5 + far * 0.62), s = mid - away * w * 0.42; along(Math.min(e, s), Math.max(e, s), () => y + v * deep, wid, mix(wood.top, wood.brown(wood.L - 0.20, 0.38), k), (u, z) => within(p, u, z), 0.45 + 0.35 * k) }
  }
  // the window lies on the rim; under it, on the apron, its shade
  const rim = (u: number) => span(p, u)?.[1], low = edge && ((u: number) => span(edge.paths[0]!, u)?.[1]), front = own.find((f) => f !== top && f !== edge && !planks.includes(f) && boxOf(f)[2] - boxOf(f)[0] > 0.5 * (x1 - x0)), thick = edge ? boxOf(edge)[3] - y1 : 0
  if (low && thick > 5) along(x0 + 3, x1 - 3, (u) => { const a = rim(u), b = low(u); return a === undefined || b === undefined ? undefined : a + (b - a) * 0.62 }, Math.max(5, thick * 0.62), wood.apron)
  if (front) { const [a, , b] = boxOf(front), q = front.paths[0]!, w = Math.max(4, girth(q) * 0.2); along(a + 2, b - 2, (u) => { const v = span(q, u)?.[1]; return v === undefined ? undefined : v - w * 0.4 }, w, wood.brown(lightness(wood.apron) - 0.05, 0.24)) } // its lower edge in one go: the grid leaves bare canvas there
  if (front && low) { const [a, , b, d] = boxOf(front); along(a + 3, b - 3, (u) => { const v = low(u); return v === undefined ? undefined : v + 3 }, 7, wood.under, (_, v) => v < d) }
  for (let x = x0 + 4; x < x1 - 12; ) { const len = 50 + rnd() * 0.3 * (x1 - x0), w = Math.max(3.2, Math.min(6, thick * 0.42)), c = mix(wood.rim, wood.top, 0.15 + 0.55 * rnd()); along(x, Math.min(x1 - 4, x + len), (u) => { const v = rim(u), a = rim(u - 5), b = rim(u + 5); return v === undefined || a === undefined || b === undefined || Math.abs(b - a) > 4 ? undefined : v - 1 }, w * (0.75 + 0.5 * rnd()), c); x += len * 0.97 }
  for (const l of lines) if (l.object === i) { gone.add(l); if (l.role === 'detail' && l.pts.length === 8 && !taken(l.pts[0]!, l.pts[1]!)) pull(t, l, 1, 3.2, air(wood.under), { seed: scene.seed, sink: 0 }) } // edges are where two colours meet; of the drawn lines only the drawer stays
}
