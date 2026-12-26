/**
 * Glass in oil. One sees the country through it, so it is hardly painted at all: two walls that gather a dark and a light
 * line, a lip, a window in the side that faces the lamp, and wine that glows where the light leaves it again. The vase
 * beside the Madonna of the Carnation is done like this, and its lights are the only hard touches in the picture.
 */
import type { Role } from '../../style.ts'
import { Material as M, type Box, type Fill, type Path, type Scene } from '../../types.ts'
import { blend, type Glaze, type Lab, lab } from './glaze.ts'
import { clamp, lerp } from './hand.ts'
import { across } from './nature.ts'
import { boxOf } from './sheet.ts'

export interface Glass { i: number; bowl: Path; b: Box; lip: Box | null; foot: Box | null; stem: Box | null; wine: Fill | null; top: Fill | null; seen: Set<Fill> }

const grown = (b: Box, k: number): Box => ({ x: b.x - b.w * (k - 1) / 2, y: b.y - b.h * (k - 1) / 2, w: b.w * k, h: b.h * k })

/** The builders make a glass of opaque pieces in the colour of a wall: found again by the way they are laid. */
export function glassesOf(scene: Scene, fills: readonly Fill[]): Map<number, Glass> {
  const out = new Map<number, Glass>()
  scene.objects.forEach((o, i) => {
    if (o.kind !== 'cup') return
    const its = fills.filter((f) => f.object === i && f.mat !== M.shadow), stuff = its.filter((f) => f.mat === M.object), by = (bulge: number | undefined, detail: number, force?: number) => stuff.find((f) => f.bulge === bulge && f.detail === detail && (force === undefined || (f.flow !== undefined && f.flow.mode !== 'ambient' && f.flow.force === force))), bowl = by(0.25, 0.6, 0.5); if (!bowl) return
    const lip = by(undefined, 0.75, 0.7), foot = by(0.2, 0.75, 0.8), stem = by(0.4, 0.85), wine = its.find((f) => f.mat === M.water && f.bulge === 0.3) ?? null, top = its.find((f) => f.mat === M.water && f.bulge === undefined) ?? null
    out.set(i, { i, bowl: bowl.paths[0]!, b: boxOf(bowl.paths), lip: lip ? grown(boxOf(lip.paths), 1 / 0.96) : null, foot: foot ? boxOf(foot.paths) : null, stem: stem ? boxOf(stem.paths) : null, wine, top, seen: new Set(its) })
  })
  return out
}

/** Left and right side of the bowl at a height. */
function wallsOf({ b, bowl }: Glass, y: number): [number, number] { const [l, r] = across(bowl, clamp(y, b.y + 0.6, b.y + b.h - 0.6)); return Number.isFinite(l) && r > l ? [l, r] : [b.x + b.w / 2, b.x + b.w / 2] }

/** What stays of it as a body: the wine, which fills the bowl up to the wall. */
export function drunk(g: Glass, f: Fill): Fill[] {
  if (f !== g.wine && f !== g.top) return g.seen.has(f) ? [] : [f]
  const t = g.top ? boxOf(g.top.paths) : g.b, y = t.y + t.h / 2, d = clamp(g.b.w * 0.022, 1, 5), p: number[] = [], n = 26
  if (f === g.top) { const [l, r] = wallsOf(g, y), a = (r - l) / 2 - d; for (let k = 0; k < 40; k++) { const q = (k / 40) * Math.PI * 2; p.push((l + r) / 2 + Math.cos(q) * a, y + Math.sin(q) * t.h * 0.5) } return [{ ...f, paths: [new Float32Array(p) as Path], mat: M.object }] }
  const end = g.b.y + g.b.h - d * 1.2, left: number[] = []
  for (let k = 0; k <= n; k++) { const Y = lerp(y, end, k / n), [l, r] = wallsOf(g, Y); if (r - l > d * 2.4) { p.push(r - d, Y); left.unshift(Y); left.unshift(l + d) } }
  return p.length > 4 ? [{ ...f, paths: [new Float32Array([...p, ...left]) as Path], mat: M.object, bulge: 0.9, detail: 0.5 }] : []
}

export function crystal(z: Glaze, g: Glass, key: number, C: (r: Role) => Lab, mask: number) {
  const { b, bowl, lip, foot, stem } = g, side = key > 0 ? 1 : -1, W = b.w, y0 = lip ? lip.y + lip.h / 2 : b.y, y1 = b.y + b.h, H = y1 - y0, fine = clamp(W * 0.010, 0.9, 2.4), snow = C('snow'), dark = blend(C('shadow'), C('trunk'), 0.35), sea: Lab = [0.60, -0.018, 0.012], lit = blend(snow, C('sunGlow'), 0.18), sky = blend(snow, C('skyLow'), 0.45)
  const walls = (y: number) => wallsOf(g, y)
  /** along the wall: u from -1 the left one to 1 the right one, between two shares of its height */
  const down = (u: number, t0: number, t1: number, n = 16) => { const p: number[] = []; for (let k = 0; k <= n; k++) { const y = y0 + H * lerp(t0, t1, k / n), [l, r] = walls(y); p.push(lerp(l, r, (u + 1) / 2), y) } return p }
  const ring = (q: Box, a: number, e: number, k = 1, n = 22) => { const p: number[] = []; for (let j = 0; j <= n; j++) { const t = lerp(a, e, j / n); p.push(q.x + q.w / 2 + Math.cos(t) * q.w * 0.5 * k, q.y + q.h / 2 + Math.sin(t) * q.h * 0.5 * k) } return p }
  const PI = Math.PI, warm = side < 0 ? 0 : PI, red = g.wine ? lab(g.wine.color) : null
  if (foot) {
    z.dab(foot.x + foot.w / 2, foot.y + foot.h / 2, foot.w / 2, foot.h / 2, 0, sea, 0.22, 0.10, mask)
    z.dab(foot.x + foot.w / 2 - side * foot.w * 0.16, foot.y + foot.h * 0.56, foot.w * 0.27, foot.h * 0.30, 0, red ? blend(red, C('sunGlow'), 0.35) : lit, 0.26, 1, mask)
    z.line(ring(foot, PI, 2 * PI), fine * 0.8, [1, 1], dark, 0.42, [0.8, 0.4, 0.8], 0.8, mask); z.line(ring(foot, 0, PI), fine * 1.5, [1, 1.3, 1], dark, 0.55, [0.5, 1, 0.5], 0.8, mask)
    z.line(ring(foot, 0.06 * PI, 0.94 * PI, 0.955), fine * 0.9, [0.6, 1, 0.6], sky, 0.75, side < 0 ? [0.1, 0.35, 0.9, 1, 0.5] : [0.5, 1, 0.9, 0.35, 0.1], 0.7, mask)
    z.line(ring(foot, warm + PI + 0.35 * side, warm + PI - 0.5 * side, 0.93), fine * 1.1, [0.5, 1, 0.5], lit, 0.85, [0, 1, 0], 0.8, mask)
  }
  if (stem) {
    const x = stem.x + stem.w / 2, w = clamp(stem.w * 0.34, 1.6, 9), p = (d: number, a = 0, e = 1) => { const q: number[] = []; for (let k = 0; k <= 10; k++) { const t = lerp(a, e, k / 10); q.push(x + d * w * read(t), lerp(Math.max(stem.y, y1 - W * 0.012), foot ? foot.y + foot.h * 0.45 : stem.y + stem.h, t)) } return q }
    // it spreads where it leaves the bowl and where it meets the foot
    const read = (t: number) => 0.62 + 0.8 * Math.max(0, 1 - t * 9) ** 2 + 1.5 * Math.max(0, 1 - (1 - t) * 8) ** 2, press = Array.from({ length: 21 }, (_, k) => read(k / 20))
    z.line(p(0), w, press, sea, 0.34, [1, 1], 0.12, mask)
    for (const s of [-1, 1]) z.line(p(s * 0.92), fine * 0.85, [1, 1], dark, s === side ? 0.45 : 0.72, [1, 0.8, 1], 0.7, mask)
    z.line(p(side * 0.36, 0.04, 0.95), w * 0.24, [1, 0.8, 1.2], lit, 0.82, [0.3, 1, 0.75, 1, 0.4], 0.7, mask); z.line(p(-side * 0.45, 0.02, 0.97), w * 0.26, [1, 1], red ? blend(red, sky, 0.55) : sky, 0.40, [1, 0.5, 0.9], 0.9, mask)
  }
  // the bowl: a breath of green in it, more where the wall is seen along its length
  const prof = Array.from({ length: 17 }, (_, k) => { const [l, r] = walls(y0 + (H * k) / 16); return (r - l) / W }), spine = Array.from({ length: 17 }, (_, k) => { const [l, r] = walls(y0 + (H * k) / 16); return [(l + r) / 2, y0 + (H * k) / 16] }).flat()
  z.line(spine, W / 2, prof, sea, 0.11, [1, 1], 0.03, mask)
  for (const s of [-1, 1] as const) {
    const near = s === side
    z.line(down(s * 0.90, 0, 0.97), W * 0.075, [1, 1.1, 0.8], blend(sea, dark, 0.45), near ? 0.22 : 0.34, [0.6, 1, 1], 1, mask)
    z.line(down(s * 0.992, 0, 0.945), fine, [1, 1, 1.2], dark, near ? 0.55 : 0.80, [0.7, 1, 0.9, 1], 0.7, mask)
    z.line(down(s * 0.945, 0.02, 0.92), fine * 0.8, [1, 1], sky, near ? 0.80 : 0.55, near ? [0.4, 1, 0.8, 0.3, 0] : [0.3, 0.6, 0.35, 0.8, 0.2], 0.7, mask)
  }
  // and they meet below
  const under: [number, number][] = [], mx = b.x + W / 2, my = y0 + H * 0.86; for (let k = 0; k < bowl.length; k += 2) if (bowl[k + 1]! > y0 + H * 0.93) under.push([bowl[k]!, bowl[k + 1]!])
  if (under.length > 2) { const round = (q: [number, number]) => Math.atan2(q[0] - mx, q[1] - my), p = under.sort((a, c) => round(a) - round(c)).flat(); z.line(p, fine, [1, 1.3, 1], dark, 0.62, [0.8, 1, 0.8], 0.7, mask); z.line(p.map((v, k) => (k % 2 ? v - fine * 2.2 : v)), fine * 0.8, [1, 1], sky, 0.5, [0.3, 1, 0.3], 0.8, mask) }
  // the lip: its far half shows through, the near one takes the light at both ends
  if (lip) {
    z.line(ring(lip, PI, 2 * PI), fine * 0.8, [1, 1], dark, 0.50, [1, 0.45, 1], 0.7, mask); z.line(ring(lip, PI, 2 * PI, 0.96), fine * 0.7, [1, 1], sky, 0.55, [1, 0.5, 1], 0.7, mask)
    z.line(ring(lip, 0, PI), fine * 1.05, [1, 1], dark, 0.55, [1, 0.6, 1], 0.7, mask); z.line(ring(lip, 0.03, PI - 0.03, 0.975), fine, [1.2, 0.8, 1.2], lit, 0.9, side < 0 ? [0.5, 0.25, 0.45, 1, 1] : [1, 1, 0.45, 0.25, 0.5], 0.7, mask)
  }
  if (g.top) {
    const t = boxOf(g.top.paths), r = red!
    z.line(ring(t, 0.04, PI - 0.04), fine * 1.1, [1, 1], blend(r, lit, 0.55), 0.85, side < 0 ? [0.35, 0.3, 0.7, 1] : [1, 0.7, 0.3, 0.35], 0.8, mask)
    z.line(ring(t, PI, 2 * PI, 0.985), fine * 1.2, [1, 1], blend(r, dark, 0.6), 0.7, [1, 0.6, 1], 0.9, mask)
    // light that came through the wine gathers low on the far side of it
    const q = boxOf(g.wine!.paths), ty = (q.y + q.h * 0.62 - y0) / H, glow: Lab = [Math.min(0.66, r[0] + 0.26), r[1] * 1.35 + 0.02, r[2] * 1.3 + 0.035]
    z.line(down(-side * 0.60, Math.max(0, ty - 0.20), Math.min(0.96, ty + 0.16)), W * 0.13, [0.7, 1, 0.9], glow, 0.62, [0, 1, 0.8, 0], 1, mask); z.line(down(-side * 0.80, Math.max(0, ty - 0.16), Math.min(0.95, ty + 0.14)), W * 0.035, [1, 1], blend(glow, C('sunGlow'), 0.5), 0.6, [0, 1, 0.7, 0], 1, mask)
  }
  // the window: four panes, bent with the wall
  for (const [t0, t1, a] of [[0.13, 0.30, 0.78], [0.335, 0.50, 0.60]] as const) for (const [u, w] of [[0.70, 0.030], [0.55, 0.050]] as const) z.line(down(side * u, t0, t1, 8), W * w, [0.9, 1, 0.9], blend(snow, sky, 0.3), a, [0.8, 1, 0.75], 0.28, mask)
  z.line(down(-side * 0.70, 0.20, 0.55, 8), W * 0.030, [0.6, 1, 0.6], sky, 0.30, [0, 1, 0], 1, mask)
  // and one spark
  const [l, r] = walls(y0 + H * 0.10); z.dab(lerp(l, r, 0.5 + side * 0.40), y0 + H * 0.10, W * 0.022, W * 0.013, 0.4 * side, [0.985, 0, 0.012], 0.95, 0.5, mask)
}
