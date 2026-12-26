/**
 * The rocks of the Fall: low grey violet blocks that lean on each other. Each has a light plane on top and a dark one on
 * the side away from the light, the two meet at an edge, and between the blocks it is nearly black. They stand on the
 * meadow, one further back than the other, and never higher than somebody's hip.
 */
import { Material, type Scene, type SceneObject } from '../../types.ts'
import { mix, rng } from '../../color.ts'
import { type Clay, type P, limb } from './clay.ts'
import { Grain } from './body.ts'

/** along the group from the edge of the picture inward, width, height, how far below the horizon it stands; the last ones stand in front */
const PILE = [[0.10, 0.40, 1.0, 0.10], [0.42, 0.34, 0.76, 0.12], [0.70, 0.27, 0.50, 0.10], [0.20, 0.36, 0.62, 0.34], [0.53, 0.30, 0.44, 0.38], [0.01, 0.26, 0.44, 0.52], [0.83, 0.20, 0.27, 0.32], [0.36, 0.20, 0.24, 0.56], [1.00, 0.10, 0.12, 0.40]] as const

/** Where the dead tree stands among the rocks: only where nothing that was drawn stands before it. */
export function trunkAt(scene: Scene, o: SceneObject): { u: number; tall: number; foot: number; luck: () => number } | null {
  const [, right, high, top, reach] = o.parts.crag as [number, number, number, number, number], luck = rng(scene.seed + 43), u = 0.66 + (luck() - 0.5) * 0.10, tall = high * (1.18 + 0.16 * luck()), foot = top + high * 0.16, x = right ? 1000 - u * reach : u * reach, out = right ? 1 : -1, x0 = x + Math.min(-0.14 * out, 0.44 * out) * tall - 8, x1 = x + Math.max(-0.14 * out, 0.44 * out) * tall + 8
  return high > 48 && scene.objects.every(({ parts, box: b }) => parts.crag || b.x > x1 || b.x + b.w < x0 || b.y > foot || b.y + b.h < foot - 1.12 * tall) ? { u, tall, foot, luck } : null
}

export function outcrop(c: Clay, scene: Scene, o: SceneObject): boolean {
  const [, right, high, top, reach, low] = o.parts.crag as [number, number, number, number, number, number], own = rng(scene.seed + 41), j = (a: number) => (own() - 0.5) * 2 * a, lit = c.sun, pen = Math.min(1, high / 90)
  const dim = scene.night, pale = c.c('#b3b0b6'), face = c.c('#625e69'), dark = c.c('#35313b'), gap = c.c('#2c2930'), rim = c.c('#c6c3c6')
  const at = (u: number) => (right ? 1000 - u * reach : u * reach)
  /** an edge that broke, not one that was ruled */
  const rough = (a: P, b: P, amp: number): number[] => { const n = Math.max(2, Math.min(7, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 17))), dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, out: number[] = [a[0], a[1]]; for (let k = 1; k < n; k++) { const t = (k + 0.5 * j(0.6)) / n, d = j(amp); out.push(a[0] + dx * t - (dy / l) * d, a[1] + dy * t + (dx / l) * d) } return out }
  const back = (p: number[], end: P): number[] => { const q = [...p, ...end], r: number[] = []; for (let k = q.length - 2; k >= 0; k -= 2) r.push(q[k]!, q[k + 1]!); return r }
  const made = PILE.map(([u, w, h, z]) => {
    const W = w * reach * (0.92 + 0.2 * own()) * 0.5, H = high * h * (0.9 + 0.2 * own()), cx = at(u + j(0.02)), foot = Math.min(low - 6 + j(3), top + high * z + 5 + j(3)), turn = j(0.09), cos = Math.cos(turn), sin = Math.sin(turn), amp = Math.min(3.4, H * 0.045)
    // from the side of the light (-1) to the other (1), and up
    const q = (a: number, b: number): P => { const x = a * W * -lit, y = -b * H; return [cx + x * cos - y * sin, foot + x * sin + y * cos] }
    return { foot, W, H, amp, p0: q(-0.98 + j(0.05), 0), p1: q(-1.02 + j(0.07), 0.60 + j(0.10)), p2: q(-0.60 + j(0.14), 0.94 + j(0.05)), p3: q(0.26 + j(0.16), 1 + j(0.04)), p4: q(0.88 + j(0.07), 0.80 + j(0.07)), p5: q(1.02 + j(0.05), 0), in_: q(0.20 + j(0.30), 0.68 + j(0.07)), m: q(0.26 + j(0.2), -0.02), q }
  })
  // the dead tree of the Flood and of the Fall: a bare trunk, broken off, that leans out of the rocks toward the edge of the picture
  const tree = trunkAt(scene, o)
  if (tree) {
    const { u, tall, foot, luck } = tree, out = right ? 1 : -1, w = high * 0.085, p = (a: number, b: number): P => [at(u) + out * a * tall, foot - b * tall], bark = c.c('#97876c'), shade = c.c('#4a3c2d'), sap = c.c('#c9b893')
    const twig = (a: P, b: P, z: P, size: number) => { const f = c.body([limb([a, b, z], [[0, 1, 1], [1, 0.72, 0.72], [2, 0.16, 0.16]], size, 6).path], bark, Material.wood, { color2: shade, grad: [a[0] - lit * -size, a[1], a[0] + lit * -size, a[1]], bulge: 0.8, detail: 0.7, as: { fold: 0 } }); c.edge(f.paths[0]!, 0.7) }
    twig(p(0.13, 0.56), p(-0.03, 0.74), p(-0.10, 0.90), w * 0.36); twig(p(0.18, 0.72), p(0.36, 0.86), p(0.40, 1.03), w * 0.40)
    const t = limb([p(-0.02, 0), p(0.05, 0.30), p(0.15, 0.62), p(0.20, 0.96)], [[0, 1.5, 1.4], [0.7, 1, 0.95], [2, 0.80, 0.84], [3, 0.62, 0.60]], w, 7), tip = t.at(2.96, 0), f = c.body([t.path], bark, Material.wood, { bulge: 0.9, detail: 0.75, as: { fold: 0 } })
    // the break: splinters, light inside
    const a = t.at(2.93, -1), z = t.at(2.93, 1), up = (q: P, h: number): P => [q[0] + out * 0.22 * h, q[1] - h], crown = c.body([[...a, ...up([a[0] * 0.8 + z[0] * 0.2, tip[1]], w * 0.9), ...up([a[0] * 0.62 + z[0] * 0.38, tip[1]], w * 0.35), ...up([a[0] * 0.4 + z[0] * 0.6, tip[1]], w * 1.5), ...up([a[0] * 0.2 + z[0] * 0.8, tip[1]], w * 0.3), ...z]], sap, Material.wood, { bulge: 0.3, detail: 0.8, as: { fold: 0 } })
    c.edge(crown.paths[0]!, 0.7); c.edge(f.paths[0]!, 0.9)
    for (let k = 0; k < 9; k++) { const v = -0.75 + 1.5 * luck(), s0 = 0.15 + 2 * luck(), s1 = Math.min(2.8, s0 + 0.35 + 0.6 * luck()); c.draw([...t.at(s0, v), ...t.at((s0 + s1) / 2, v + (luck() - 0.5) * 0.16), ...t.at(s1, v)], 0.8, { color: v * -lit > 0.1 ? shade : mix(bark, shade, 0.6), alpha: 0.65 }) }
  }
  // what one sees between them is nearly black
  const floor = Math.max(...made.map((b) => b.foot)), heap: number[] = [at(-0.08), floor - 4, at(-0.08), top - high * 0.52]
  for (const [u, h] of [[0.12, 0.56], [0.28, 0.44], [0.44, 0.36], [0.60, 0.22], [0.74, 0.08], [0.84, -0.06]] as const) heap.push(at(u), top - high * h)
  heap.push(at(0.94), top + high * 0.26, at(0.60), floor - 8, at(0.3), floor)
  c.body([heap], gap, Material.stone, { bulge: 0.15, detail: 0.5, as: { fold: 0, grain: Grain.plain } })
  for (const { foot, W, H, amp, p0, p1, p2, p3, p4, p5, in_, m, q } of made) {
    if (H < 7) continue
    const a = rough(p0, p1, amp), b = rough(p1, p2, amp), t = rough(p2, p3, amp * 0.8), d = rough(p3, p4, amp), e = rough(p4, p5, amp), g = rough(p5, m, amp * 0.7), h = rough(m, p0, amp * 0.7), l = rough(p1, in_, amp * 0.8), r = rough(in_, p4, amp * 0.8), v = rough(in_, m, amp)
    // where it stands the grass lies in its shade
    const lie: number[] = []
    for (let k = 0; k < 18; k++) { const w = (k / 18) * 2 * Math.PI, z = 1 + j(0.07); lie.push(...q(0.24 + 1.26 * z * Math.cos(w), -0.02 + 0.13 * z * Math.sin(w))) }
    c.body([lie], c.c('#3a3f2c'), Material.shadow, { bulge: 0, detail: 0.3 })
    const body = c.body([[...a, ...b, ...t, ...d, ...e, ...g, ...h]], face, Material.stone, { color2: mix(face, dark, 0.6), grad: [...p1, ...m], bulge: 0.45, detail: 0.6, as: { fold: 0, grain: Grain.plain } })
    c.on(body, [[...b, ...t, ...d, ...back(r, p4), ...back(l, in_)]], pale, { soft: true })
    c.on(body, [[...v, ...back(g, m), ...back(e, p5), ...back(r, p4)]], dark, { soft: true })
    if (W > 24) {
      const x = -0.55 + j(0.2)
      c.draw([...q(x, 0.52), ...q(x + 0.05, 0.40), ...q(x - 0.02, 0.27), ...q(x + 0.08, 0.14)], 0.7, { color: gap, alpha: 0.75 })
    }
    // planes are laid in with the brush, along their fall; the edge between them catches the light
    for (let k = 0; k < Math.min(7, W / 8); k++) { const u = -0.86 + 0.95 * own(), y = 0.10 + 0.36 * own(), s = 0.10 + 0.10 * own(); c.draw([...q(u, y + s), ...q(u + 0.04, y), ...q(u + 0.05, y - s * 0.6)], 1.3, { color: own() < 0.5 ? pale : mix(face, dark, 0.7), alpha: 0.30 }) }
    for (let k = 0; k < Math.min(6, W / 9); k++) { const u = -0.7 + 1.3 * own(), y = 0.66 + 0.24 * own(), s = 0.12 + 0.16 * own(); c.draw([...q(u - s, y - 0.02), ...q(u, y + 0.01), ...q(u + s, y - 0.01)], 1.5, { color: own() < 0.6 ? rim : face, alpha: 0.34 }) }
    c.draw([...l, ...r, ...p4], 0.9, { color: rim, alpha: 0.6 })
    c.edge(body.paths[0]!, 0.8 * pen + 0.2, [], { color: mix(gap, c.c('#1f1a22'), 0.5) })
    void foot
  }
  // grass grows up in front of them
  const green = mix(c.c('#5f6a35'), c.c('#26304a'), 0.35 * dim)
  for (const { W, H, q } of made) if (H > 7) for (let k = 0; k < W / 3.4; k++) { const u = -1.04 + 2.1 * own(), h = 4 + 7 * own(), [x, y] = q(u, 0.01), s = j(4); c.draw([x, y + 5, x + s * 0.4, y - h * 0.5, x + s, y - h], 1.0, { color: own() < 0.35 ? mix(green, c.c('#9aa04c'), 0.6) : green, alpha: 0.85 }) }
  return true
}
