/** A head on the board: its solid is carved in bust.ts; here are its regions of colour, and the lines a brush or a stick of chalk puts on it. */
import type { RGB } from '../../types.ts'
import { curve, ellipse } from '../../shapes.ts'
import { mix, shade } from '../../color.ts'
import { type Cover, View } from './bust.ts'
import { type Clay, type P, type Shaped, Material, clamp, holds, lerp, ramp } from './clay.ts'

export interface HeadSpec {
  /** midway between the eyes */
  o: P
  /** half the distance between the pupils, in units */
  e: number
  /** turn to the right (+) or left (-), nod (+ looks down), tilt; radians */
  yaw: number
  pitch?: number
  roll?: number
  /** a broad (>1) or a narrow head */
  wide?: number
  style: Cover
  hair: RGB
  cloth: RGB
  skin: RGB
  /** -1 sorrow .. 1 joy */
  smile: number
  /** 0 closed .. 1 */
  open?: number
  /** where the eyes look: -1 left .. 1 right */
  gaze?: number
  iris?: RGB
  brow?: number
  /** 0 a hero .. 1 a girl or a child */
  soft?: number
  seed: number
}
type V = readonly [number, number, number]

/** The solid behind a head, and how it is seen. */
export const viewOf = (s: HeadSpec): View => new View({ o: s.o, e: s.e, yaw: Math.round(s.yaw * 50) / 50, pitch: Math.round((s.pitch ?? 0) * 50) / 50, roll: s.roll ?? 0, wide: s.wide ?? 1, cover: s.style, smile: s.smile, open: s.open ?? 0, gaze: s.gaze ?? 0, brow: s.brow ?? 0, soft: s.soft ?? 0, seed: s.seed, skin: s.skin, dye: s.style === 'cloth' ? s.cloth : s.hair })
/** The face with whatever covers the crown. Returns the face, so that a neck can be fitted under it. */
export function head(c: Clay, s: HeadSpec): Shaped {
  const k = viewOf(s), { b } = k, stone = c.mode === 'marble', as = { head: true }
  c.busts.push(b)
  // hair or cloth first, whole; the face is laid over it. In stone the solid cuts its own outline out of a generous patch
  const over = { curls: stone ? 0.66 : 0.40, cloth: 0.42, braids: stone ? 0.72 : 0.56 }[s.style], cover = s.style === 'cloth' ? s.cloth : s.hair
  const curls = s.style === 'curls' && !stone, mass = c.body([curls ? curve(k.tress(132).flatMap((q) => [...q]), true, 1) : curve(k.rim(over, 48).flatMap((q) => [...q.p]), true, 2)], cover, s.style === 'cloth' ? Material.cloth : Material.foliage, { bulge: 0.9, detail: 0.9, as })
  if (c.mode === 'chalk') strandsOf(c, k, s)
  const brink = k.brink(), low = k.rim(0, 72, stone ? 0.012 : 0), n = low.length, arc: P[] = []
  for (let i = 0; i < n; i++) { const q = low[(i + Math.round(n * 0.75)) % n]!; if (q.part > 0.02) arc.push(q.p) }
  const face = c.body([curve([...brink, ...arc].flatMap((q) => [...q]), true, 2)], s.skin, Material.skin, { bulge: 1, detail: 1, as })
  if (s.style === 'cloth') folds(c, k, s)
  if (c.mode === 'fresco' && s.style === 'curls' && s.e >= 6.5) ends(c, s, mass.paths[0]!, face.paths[0]!)
  if (!stone) { c.edge(mass.paths[0]!, s.e < 6.5 ? 0.8 : 1, [face.paths[0]!], c.mode === 'fresco' && s.style === 'curls' ? { alpha: 0.35 } : {}); c.edge(curve(arc.flatMap((q) => [...q]), false, 2), s.e < 6.5 ? 0.8 : 1.05, [], { open: true }); features(c, k, s, face) }
  return face
}

/** The tips of locks that will not lie down: they follow the outline the way the hair grows, lift off it by a hair's breadth and end in nothing. */
function ends(c: Clay, s: HeadSpec, rim: ArrayLike<number>, face: ArrayLike<number>) {
  const n = rim.length / 2, r = (k: number) => { const v = Math.sin((s.seed % 997) * 12.9898 + k * 78.233) * 43758.5453; return v - Math.floor(v) }
  let mx = 0, my = 0, round = 0
  for (let i = 0; i < n; i++) { mx += rim[i * 2]! / n; my += rim[i * 2 + 1]! / n; round += Math.hypot(rim[((i + 1) % n) * 2]! - rim[i * 2]!, rim[((i + 1) % n) * 2 + 1]! - rim[i * 2 + 1]!) }
  const on = (q: number): [number, number] => { const w = ((q % n) + n) % n, a = Math.floor(w), b = (a + 1) % n; return [lerp(rim[a * 2]!, rim[b * 2]!, w - a), lerp(rim[a * 2 + 1]!, rim[b * 2 + 1]!, w - a)] }
  for (let k = 0; k < 20; k++) {
    const i = Math.floor(((k + 0.8 * r(k)) / 20) * n) % n, x = rim[i * 2]!, y = rim[i * 2 + 1]!, ox = x - mx, oy = y - my, d = Math.hypot(ox, oy) || 1, nx = ox / d, ny = oy / d, next = on(i + 1), way = (nx > 0 ? 1 : -1) * ((next[0] - x) * -ny + (next[1] - y) * nx > 0 ? 1 : -1), len = s.e * (0.80 + 0.70 * r(k + 40)), pts: number[] = []
    for (let j = 0; j <= 8; j++) { const u = j / 8, along = len * u, out = len * ((ny < -0.35 ? 0.25 : 0.34) * u * u - 0.16 + 0.10 * Math.sin(u * 4.2 + 1.5)), [px, py] = on(i + (way * (along - 0.35 * len) * n) / round), far = Math.hypot(px - mx, py - my) || 1; pts.push(px + ((px - mx) / far) * out, py + ((py - my) / far) * out) }
    let clear = true
    for (let j = 0; j < pts.length; j += 2) if (holds(face, pts[j]!, pts[j + 1]!) || holds(face, pts[j]! - nx * 0.25 * s.e, pts[j + 1]! - ny * 0.25 * s.e)) clear = false
    if (clear) c.draw(curve(pts, false, 3), clamp((0.36 * s.e) / c.pen, 0.9, 9), { color: shade(s.hair, r(k + 9) < 0.45 ? -0.06 : -0.20), alpha: 0.92, press: Float32Array.from({ length: 25 }, (_, j) => Math.max(0.06, (1 - j / 24) ** 0.8) * Math.min(1, 0.45 + j / 9)) })
  }
}

/** how far the pit between the eyes lies from the top of the neck once the head has turned, in units of e */
export const ahead = (yaw: number) => 2.55 * Math.sin(yaw)

/** the turban's folds, wound from one temple over the crown to the other */
function folds(c: Clay, k: View, s: HeadSpec) {
  const at = (v: V[]) => curve(v.flatMap((q) => [...k.at(...q)]), false, 6), { e } = s
  // each turn runs in a tilted plane round the skull: the lower the plane, the nearer to the brow
  const turn = (up: number, tilt: number, from: number, to: number) => { const v: V[] = []; for (let i = 0; i <= 10; i++) { const a = lerp(from, to, i / 10), y = -0.95 - up + tilt * Math.cos(a), r = Math.sqrt(Math.max(0.05, 1 - ((y + 0.95) / 2.85) ** 2)); v.push([Math.cos(a) * 2.62 * r, y, -0.35 + Math.sin(a) * 3.2 * r]) } return v }
  for (const [up, tilt, w, h] of [[0.55, 0.35, 0.55, 0.20], [0.98, 0.50, 0.60, 0.22], [1.45, 0.62, 0.62, 0.22], [1.95, 0.60, 0.60, 0.20], [2.38, 0.40, 0.50, 0.16]] as const) { const p = at(turn(up, tilt, Math.PI * 1.02, 0.02)); c.pleat(p, w * e, h * e); if (c.mode !== 'marble' && e > 8) c.draw(p, 0.6, { color: shade(s.cloth, -0.24), alpha: 0.7 }) }
  for (const [up, tilt] of [[0.76, 0.10], [1.22, 1.0], [1.72, 0.2]] as const) c.crease(at(turn(up, tilt, Math.PI * 0.95, 0.1)), 0.22 * e, 0.07 * e)
}

/** Combed hair is drawn strand by strand; curls are hatched along their own slope (chalk.ts). */
function strandsOf(c: Clay, k: View, s: HeadSpec) {
  const { e } = s, tiny = e < 6.5, pen = c.pen, W = (v: number, lo: number, hi: number) => clamp((v * e) / pen, lo, hi), to = (v: readonly V[], closed = false, per = 5) => curve(v.flatMap((q) => [...k.at(...q)]), closed, per)
  const deep = shade(s.hair, -0.24), lit = shade(s.hair, 0.13)
  if (s.style === 'braids' && !tiny) for (const x of [-1, 1]) for (let i = 0; i < 9; i++) { const v: V[] = []; for (let j = 0; j <= 8; j++) { const t = 0.12 + (j / 8) * 2.0, a = 0.25 + i * 0.19 - 0.10 * t * t - 0.055 * Math.sin(5.2 * t), r = Math.sqrt(Math.max(0.02, 1 - (t / 2.42) ** 2)); v.push([x * t, -0.95 - Math.cos(a) * 2.62 * r, -0.35 + Math.sin(a) * 3.02 * r]) } c.draw(to(v, false, 3), W(0.05, 0.4, 1), { color: i % 2 ? lit : deep, alpha: 0.8 }) }
}

/** What is drawn on it: lids, brows, the line of the nose, the mouth. */
function features(c: Clay, k: View, s: HeadSpec, face: Shaped) {
  const { e } = s, big = e > 13, tiny = e < 6.5, dark = mix(shade(s.skin, -0.36), c.line, 0.4), pen = c.pen, W = (v: number, lo: number, hi: number) => clamp((v * e) / pen, lo, hi), to = (v: readonly V[], closed = false, per = 5) => curve(v.flatMap((q) => [...k.at(...q)]), closed, per), lee = (c.sun < 0 ? 1 : -1) * k.m
  if (big) for (const x of [-1.25, 1.15]) c.on(face, [to([[x - 0.42, 0.95, 1.8], [x, 0.62, 1.9], [x + 0.42, 0.95, 1.8], [x, 1.35, 1.85]], true)], mix(s.skin, c.c('#d0755a'), 0.34), { soft: true })
  // mouth: the corners go where the smile pulls them in the solid
  const sm = s.smile, gape = s.open ?? 0, pull = (x: number, y: number, z: number): V => { const f = Math.exp(-(((Math.abs(x) - 0.64) / 0.34) ** 2) - ((y - 1.94) / 0.50) ** 2), g = Math.exp(-((x / 0.42) ** 2) - ((y - 2.1) / 0.55) ** 2); return [x + Math.sign(x) * 0.04 * Math.max(0, sm) * f, y - 0.17 * sm * f + 0.05 * sm * g, z] }
  const line = [pull(-0.57, 2.0, 2.32), pull(-0.32, 1.99, 2.56), pull(-0.12, 2.0, 2.67), pull(0, 2.03, 2.68), pull(0.12, 2.0, 2.67), pull(0.32, 1.99, 2.56), pull(0.57, 2.0, 2.32)], fresco = c.mode === 'fresco', rose = mix(s.skin, c.c('#a5402c'), fresco ? 0.54 : 0.60), melt = fresco && big ? { out: 1 / 7, soft: true } : { out: 0 }
  if (tiny) c.draw(to(line, false, 3), 0.85, { color: mix(dark, c.c('#8c3a28'), 0.5) })
  else {
    const top = [pull(0.57, 2.0, 2.32), pull(0.30, 1.79, 2.57), pull(0.11, 1.74, 2.64), pull(0, 1.79, 2.65), pull(-0.11, 1.74, 2.64), pull(-0.30, 1.79, 2.57), pull(-0.57, 2.0, 2.32)], low = [pull(0.57, 2.0, 2.32), pull(0.30, 2.28 + 0.2 * gape, 2.55), pull(0.11, 2.36 + 0.24 * gape, 2.62), pull(-0.11, 2.36 + 0.24 * gape, 2.62), pull(-0.30, 2.28 + 0.2 * gape, 2.55), pull(-0.57, 2.0, 2.32)]
    c.on(face, [Float32Array.from([...to(line, false, 4), ...to(top, false, 4)])], shade(rose, -0.05), melt)
    c.on(face, [Float32Array.from([...to(line, false, 4), ...to(low, false, 4)])], shade(rose, 0.05), melt)
    c.draw(to(line, false, 5), W(0.075, 0.7, 2.2), { color: mix(dark, c.c('#5a1f16'), 0.5), press: Float32Array.from({ length: 31 }, (_, i) => { const t = Math.abs(i / 15 - 1); return 0.55 + 0.45 * (1 - t) + 0.35 * ramp(0.75, 0.95, t) }) })
  }
  for (const x of [-1, 1]) {
    // a lid is where a plane through the middle of the ball cuts its shell; toward the corners both run straight into one point
    const lid = (a: number, r = 0.605): V[] => [-1.12, -0.62, 0, 0.62, 1.12].map((t) => [x * 0.98 + r * Math.sin(t), -r * Math.cos(t) * Math.sin(a), 1.62 + r * Math.cos(t) * Math.cos(a)]), high = 0.207, deep = 0.605 * Math.sin(0.30 - 0.06 * Math.max(0, sm))
    const apart = (d: number) => { const q = Math.abs(d) / 0.60; return q < 0.708 ? Math.sqrt(1 - (q / 0.842) ** 2) : Math.max(0, 1 - q) * 1.852 }, rim = (h: number): V[] => [-0.60, -0.51, -0.425, -0.24, 0, 0.24, 0.425, 0.51, 0.60].map((d) => { const y = h * apart(d); return [x * 0.98 + d, y - 0.01, 1.62 + Math.sqrt(Math.max(0, 0.366 - d * d - y * y))] }), up = rim(-high), low = rim(deep)
    const seen = (s.gaze ?? 0) * 0.30 * k.m, dab = () => { const l = Math.hypot(seen, 1), [gx, gy] = k.at(x * 0.98 + (0.535 * seen) / l, 0.02, 1.62 + 0.535 / l); c.draw(Float32Array.of(gx, gy - 0.10 * e, gx, gy, gx, gy + 0.12 * e), W(0.26, 0.7, 3), { color: c.c('#231913') }) }
    if (tiny) {
      dab(); c.draw(to(up, false, 3), W(0.13, 0.7, 1.6), { color: dark })
      c.draw(to([[x * 0.42, -0.42, 2.28], [x * 0.95, -0.60, 2.12], [x * 1.62, -0.30, 1.48]], false, 4), W(0.13, 0.6, 1.6), { color: mix(dark, s.hair, 0.4), alpha: 0.75 }); continue
    }
    c.on(face, [Float32Array.from([...to(up, false, 5), ...to([...low].reverse(), false, 5)])], c.c('#e6dfcc'), { out: 0 })
    const g = (s.gaze ?? 0) * 0.30 * k.m, l = Math.hypot(g, 1), m: V = [x * 0.98 + (0.535 * g) / l, -0.01, 1.62 + 0.535 / l], ring = (q: number): V[] => Array.from({ length: 16 }, (_, i) => { const a = (i / 16) * Math.PI * 2, u = m[0] + Math.cos(a) * q, w = apart(u - x * 0.98); return [u, Math.min(0.97 * deep * w, Math.max(-0.80 * high * w, m[1] + Math.sin(a) * q)), m[2] - 0.02] }), fine = e > 60 ? 5 : 2
    c.on(face, [to(ring(0.225), true, fine)], s.iris ?? c.c('#6f6a4c'), { mat: Material.object, out: 0 })
    c.on(face, [to(ring(0.11), true, fine)], c.c('#231913'), { mat: Material.object, out: 0 })
    if (!big) dab()
    if (big) { const [gx, gy] = k.at(m[0], m[1], m[2]); c.on(face, [ellipse(gx + c.sun * 0.10 * e, gy - 0.07 * e, 0.050 * e, 0.036 * e, -0.5 * c.sun, 28)], c.c('#f7f1e4'), { mat: Material.light }) }
    // on the eye of a giant the edge of the lid is a mass of its own and no line, and the brow is made of hairs
    const vast = e > 90 && c.mode !== 'marble', ease = (h: number) => up.map(([a, b, z], i): V => [a, b + h * Math.sin((i / 8) * Math.PI) ** 0.7, z])
    if (vast && fresco) c.on(face, [Float32Array.from([...to(ease(-0.018), false, 5), ...to(ease(0.034).reverse(), false, 5)])], mix(dark, c.c('#2a1710'), 0.6), { out: 0 })
    else c.draw(to(up, false, 5), W(0.10, 0.8, 3), { color: dark, press: Float32Array.from({ length: 41 }, (_, i) => 0.5 + 0.5 * Math.sin((i / 40) * 2.4 + 0.5)) })
    if (e > 9) { c.draw(to(low, false, 4), W(0.036, 0.35, 0.9), { color: mix(dark, s.skin, 0.25) }); if (c.mode !== 'fresco') c.draw(to(lid(0.62, 0.64), false, 4), W(0.045, 0.35, 1), { color: mix(dark, s.skin, 0.2) }) }
    if (vast) {
      const any = (n: number) => { const v = Math.sin((n + x * 0.31) * 12.9898) * 43758.5453; return v - Math.floor(v) }, arc = [[0.34, -0.44, 2.32], [0.8, -0.62, 2.22], [1.25, -0.62, 1.95], [1.74, -0.30, 1.40]] as const
      for (let i = 0; i < 112; i++) {
        const t = clamp(((i * 5) % 112 + any(i)) / 112), q = Math.min(2, Math.floor(t * 3)), f = t * 3 - q, on = (n: 0 | 1 | 2) => lerp(arc[q]![n], arc[q + 1]![n], f), a = on(0), b = on(1), z = on(2), wide = 0.13 * Math.sin(Math.PI * clamp(0.16 + 0.80 * t)), up_ = lerp(1.15, -0.45, t ** 0.7) + 0.30 * (any(i + 40) - 0.5), l = 0.22 * (0.7 + 0.6 * any(i + 80)), y = b + wide * (any(i + 120) * 1.3 - 0.4), dx = Math.cos(up_) * l, dy = -Math.sin(up_) * l
        c.draw(to([[x * a, y, z], [x * (a + dx * 0.5), y + dy * 0.62, z - dx * 0.25], [x * (a + dx), y + dy, z - dx * 0.6]], false, 4), W(0.019, 0.8, 6), { color: mix(dark, s.hair, (0.75 * i) / 112), alpha: 0.75, press: Float32Array.of(0.5, 0.8, 1, 1, 0.95, 0.85, 0.7, 0.45, 0.2) })
      }
      continue
    }
    c.draw(to([[x * 0.38, -0.38, 2.3], [x * 0.8, -0.55, 2.22], [x * 1.25, -0.56, 1.95], [x * 1.70, -0.26, 1.42]], false, 5), W(0.12, 0.7, 3.4), { color: mix(dark, s.hair, 0.4), alpha: 0.6, press: Float32Array.from({ length: 16 }, (_, i) => 0.45 + 0.6 * Math.sin((i / 15) * 2.7 + 0.25)) })
  }
  if (!tiny) {
    c.draw(to([[0.28, -0.52, 2.24], [0.17, -0.08, 2.33], [0.19, 0.45, 2.52], [0.21, 0.9, 2.76], [0.235, 1.12, 2.80], [0.12, 1.36, 2.72]], false, 5), W(0.055, 0.6, 1.5), { color: dark, alpha: 0.85, press: Float32Array.from({ length: 26 }, (_, i) => 0.25 + 0.75 * ramp(4, 22, i)) })
    for (const x of [-1, 1]) { c.draw(to([[x * 0.40, 1.06, 2.42], [x * 0.47, 1.24, 2.38], [x * 0.36, 1.41, 2.5]], false, 4), W(0.045, 0.5, 1.2), { color: dark, alpha: x === lee * k.m ? 0.95 : 0.6 }); c.draw(to([[x * 0.27, 1.42, 2.6], [x * 0.17, 1.40, 2.7], [x * 0.08, 1.45, 2.72]], false, 4), W(0.085, 0.6, 2.2), { color: dark }) }
  } else c.draw(to([[0.2, 0.9, 2.7], [0.24, 1.25, 2.8], [-0.12, 1.42, 2.7]], false, 3), 0.7, { color: dark, alpha: 0.8 })
}
