/** What hangs over a blue evening: clouds that are one more breath of the same sky, and thin rain that all falls one way. */
import { Material, type CleanStroke, type RGB, type SceneObject } from '../../types.ts'
import { type Poly, between, bounds, chance, clamp, curve, key, length, lerp, oval, scaled, simplify, size, within } from './geom.ts'
import { billow, cutout, playing, shapeOf, strokesOf } from './cuts.ts'
import { type Coat, type Dusk, night, paints } from './evening.ts'
import { hex, mix, shade } from './stage.ts'

/** One cloud inside the visitor's own line: heaped and pale above, a little violet below, with no border between the two; a wet one is dark and its belly is level. */
function bank(s: Dusk, raw: Poly, k: number, tint: RGB | null, wet: boolean) {
  const b = bounds(raw)
  if (b.w < 8 || b.h < 5) return
  const p = curve(simplify(raw, clamp(Math.max(b.w, b.h) * 0.012, 1.2, 6), true), true, 3), sky = s.behind(b.cx, b.cy)
  const light = night(s, wet ? hex('#7f93a2') : mix(hex('#b3c4cf'), paints(s)[4], 0.35)), low = night(s, hex(wet ? '#3d506c' : '#7a88a9')), up = mix(tint ? mix(light, tint, 0.4) : light, sky, 0.16), down = mix(tint ? mix(low, tint, 0.3) : low, sky, 0.3)
  // it has no beginning: the air round it is already half cloud
  for (const [i, f] of [1, 0.45].entries()) s.fill(scaled(p, b.cx + between(k, 50 + i, -8, 8) * f, b.cy, 1 + (56 * f) / (b.w + 20), 1 + (34 * f) / (b.h + 14)), mix(sky, mix(up, down, 0.35), i ? 0.5 : 0.26), { mat: Material.sky, detail: 0.35 })
  const soft: Coat = { mat: Material.cloud, part: s.volume(), bulge: 0.3, detail: clamp(0.75 - b.w / 700, 0.3, 0.7) }, body = mix(up, down, 0.42), lap = (x: number, y: number, rx: number, ry: number, c: RGB) => { for (const q of within(p, oval(x, y, rx, ry))) s.fill(q, c, { ...soft, to: body, radial: true, grad: [x, y, Math.min(rx, ry) * 0.35, Math.max(rx, ry) * 0.95] }) }
  s.fill(p, up, { ...soft, to: down, grad: [b.cx, b.y0 + b.h * 0.12, b.cx, b.y0 + b.h * (wet ? 0.62 : 0.95)] })
  // heaps toward the light, hollows under them; nowhere a straight edge
  const n = b.w > 170 ? 4 : b.w > 60 ? 3 : 2
  for (let i = 0; i < n; i++) lap(lerp(b.x0, b.x1, (i + between(k, 20 + i, 0.2, 0.8)) / n), lerp(b.y0, b.y1, between(k, 24 + i, 0.7, 0.95)), (b.w / n) * between(k, 28 + i, 0.6, 0.95), b.h * between(k, 32 + i, 0.2, 0.34), wet ? shade(down, -0.05) : down)
  for (let i = 0; i < n; i++) lap(lerp(b.x0, b.x1, (i + between(k, 10 + i, 0.3, 0.7)) / n) - s.lee * b.w * 0.04, lerp(b.y0, b.y1, between(k, 14 + i, 0.26, 0.42)), (b.w / n) * between(k, 36 + i, 0.45, 0.7), b.h * between(k, 40 + i, 0.22, 0.34), shade(up, 0.04))
  if (b.w > 40) s.edge([...p, p[0]!, p[1]!], clamp(b.w * 0.007, 1.21, 2.2), { key: key(k, 3), alpha: wet ? 0.24 : 0.15, taper: 0, dry: 0.6 })
}
const pale = (s: Dusk, x: number, y: number) => mix(s.behind(x, y), night(s, hex('#d3dfd9')), 0.62)
/** a curl or a crease that was drawn inside it */
const creases = (s: Dusk, list: CleanStroke[]) => { for (const q of list) if (q.thin && !q.closed && length(q.pts) > 8) s.line(simplify(q.pts, 1.4), clamp(q.size * 0.6, 2, 5), mix(s.behind(q.box.x, q.box.y), s.deep, 0.35), { key: key(q.raw[0]!, q.raw[1]!), dry: 0.5, taper: 0.7, alpha: 0.5 }) }

export function cloud(s: Dusk, o: SceneObject, k: number) {
  const one = strokesOf(s, o).filter((q) => q.thin), p = (one.length === 1 && billow(one[0]!)) || shapeOf(s, o), b = bounds(p)
  bank(s, p, k, o.tint ? s.tint(o.tint) : null, false)
  creases(s, strokesOf(s, o).filter((q) => q.role !== 'outline' || (q.box.w < b.w * 0.6 && q.box.h < b.h * 0.6)))
}

/** Thin pale lines, all leaning alike. Those that were drawn stand where they were drawn, a few more hang between them. */
export function rain(s: Dusk, o: SceneObject, k: number) {
  const banks = playing(s, o, 'cloud'), drops = strokesOf(s, o).filter((q) => q.role !== 'cloud' && q.tool !== 'eraser'), b = o.box, long = drops.filter((q) => !q.closed && q.box.h > Math.max(12, q.box.w * 1.4))
  const leans = long.map((q) => { const p = q.pts, n = p.length, d = p[n - 1]! - p[1]!; return Math.abs(d) < 6 ? 0 : clamp((p[n - 2]! - p[0]!) / d, -0.7, 0.7) }).sort((a, z) => a - z), lean = leans.length ? leans[leans.length >> 1]! : between(k, 1, 0.14, 0.28) * (chance(k, 2) < 0.5 ? -1 : 1)
  // nobody drew where it comes from: then the whole upper sky is wet
  if (!banks.length) { const y = clamp(b.y - 10, 40, 380), sky = s.behind(500, y * 0.5), wet = mix(sky, night(s, hex('#3d506b')), 0.62); s.fill(curve([-20, -20, 1020, -20, 1020, y - 18, 760, y + 14, 470, y - 12, 210, y + 16, -20, y - 8], true, 5, new Set([0, 1, 2, 6])), wet, { to: mix(sky, wet, 0.25), grad: [500, y * 0.35, 500, y + 16], mat: Material.sky, detail: 0.05 }) }
  // a line that does not close is a fold in the cloud it lies on, unless there is no other
  const whole = banks.filter((q) => cutout(q, 0.012) && (q.closed || size(cutout(q, 0.012)!) > q.box.w * q.box.h * 0.5)), heavy = whole.some((q) => q.closed) ? whole.filter((q) => q.closed) : whole
  for (const q of heavy) bank(s, billow(q) ?? cutout(q, 0.012)!, key(q.raw[0]!, q.raw[1]!), q.neutral ? null : s.tint(q.color), true)
  creases(s, banks.filter((q) => !heavy.includes(q)))
  const top = banks.length ? Math.max(...banks.map((q) => q.box.y + q.box.h * 0.8)) : b.y, low = Math.max(b.y + b.h, Math.min(790, s.scene.horizon + 40)), n = clamp(Math.round((b.w * (low - top)) / 3000), 14, 90)
  for (let i = 0; i < n; i++) {
    const j = key(k, 60 + i), x = b.x + b.w * ((i * 0.618034 + chance(k, 3)) % 1), y = lerp(top, low, chance(j, 1)), L = Math.min(between(j, 2, 38, 104), low - y + 20)
    s.line([x, y, x + lean * L, y + L], between(j, 3, 1.8, 3.2), pale(s, x, y + L / 2), { key: j, dry: 0.4, taper: 0.9, swell: 0.6, alpha: between(j, 4, 0.4, 0.8) })
  }
  for (const [i, q] of drops.entries()) {
    const x = q.box.x + q.box.w / 2, y = q.box.y + q.box.h / 2, L = clamp(Math.max(q.box.h, q.box.w) * 1.15, 24, 170), c = q.neutral ? pale(s, x, y) : mix(pale(s, x, y), s.tint(q.color), 0.35)
    s.line([x - lean * L / 2, y - L / 2, x, y, x + lean * L / 2, y + L / 2], clamp(L * 0.05, 3.4, 6.4), shade(c, 0.05), { key: key(k, 5, i), dry: 0.3, taper: 0.85, swell: 0.5, alpha: 0.95 })
  }
}
