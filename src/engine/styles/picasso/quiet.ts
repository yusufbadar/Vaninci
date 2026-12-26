/**
 * Things in the blue years. First what he leaves out of them: frames, shutters, handles, hub caps, boards, glints; in his
 * canvases of 1901 to 1903 whatever stands in a room is one dark mass. Then the few that are painted from scratch.
 */
import { type CleanStroke, type Fill, type Kind, type Line, Material, type RGB, type Scene, type SceneObject } from '../../types.ts'
import { lightness } from './colour.ts'
import { type Poly, band, beside, between, bounds, chance, choose, clamp, curve, inside, key, length, lerp, moved, simplify, size } from './geom.ts'
import { paintOf, shapeOf } from './cuts.ts'
import { kin } from './reading.ts'
import { type Dusk, ball, cast, night } from './evening.ts'
import { dotted, loopsOf, plainLine } from './plain.ts'
import type { Lump } from './gather.ts'
import { hex, mix, shade, toLab } from './stage.ts'
import { rigOf } from './things.ts'

/** What a mason or a carpenter made. */
export const BUILT = new Set<Kind>(['house', 'castle', 'bridge', 'fence'])
/** What was put together from sheet metal. */
const ROLLED = new Set<Kind>(['car', 'airplane'])

const spanOf = (p: ArrayLike<number>) => { const b = bounds(p); return Math.max(b.w, b.h) }
const areaOf = (f: Fill) => f.paths.reduce((a, p) => a + size(p), 0)
/** Twice the area by the length of its rim: how thick a strip is. */
const thickOf = (p: ArrayLike<number>) => { let L = 0; for (let i = 0, n = p.length; i < n; i += 2) L += Math.hypot(p[(i + 2) % n]! - p[i]!, p[(i + 3) % n]! - p[i + 1]!); return L ? (2 * size(p)) / L : 0 }

/** The fills of the shared builders that he would not have painted, by their number; and the one lamp of a car. */
export function trifles(fills: readonly Fill[], scene: Scene): { out: Set<number>; lamps: Set<number> } {
  const out = new Set<number>(), lamps = new Set<number>(), mass = new Map<number, { a: number; L: number }>(), lit = new Map<number, { n: number; L: number }>()
  for (const f of fills) if (f.object !== undefined && f.paths.length && f.mat !== Material.shadow) { const a = areaOf(f), m = mass.get(f.object); if (!m || a > m.a) mass.set(f.object, { a, L: lightness(f.color) }) }
  for (const [n, f] of fills.entries()) {
    const o = f.object === undefined ? undefined : scene.objects[f.object]
    if (!o || !f.paths.length || f.mat === Material.shadow) continue
    if (o.kind === 'tree') { if (f.mat === Material.sky) out.add(n); continue } // (gaps between the leaves look like eyes)
    if (o.kind === 'water') { if (f.mat === Material.foliage && !o.strokes.some((i) => ['lily', 'pad', 'blossom', 'flower', 'reed'].includes(scene.strokes[i]!.role) || (scene.strokes[i]!.closed && scene.strokes[i]!.box.w < 200))) { out.add(n); const was = fills[n - 1]; if (was && was.object === f.object && was.paths.length === f.paths.length && was.mat === Material.water) out.add(n - 1) } continue }
    // (a glazed cup has bands round it: his are plain ware)
    if (o.kind === 'cup' && f.mat === Material.object && f.paths.length === 1) { const main = mass.get(f.object!)!, b = bounds(f.paths[0]!); if (b.w > o.box.w * 0.5 && b.h < o.box.h * 0.26 && b.y0 > o.box.y + o.box.h * 0.1 && lightness(f.color) > main.L + 0.04) out.add(n); continue }
    const built = BUILT.has(o.kind), S = Math.max(o.box.w, o.box.h)
    if (!built && !ROLLED.has(o.kind)) continue
    const most = Math.max(...f.paths.map(spanOf)), thick = Math.max(...f.paths.map(thickOf)), L = lightness(f.color), a = areaOf(f), b = bounds(f.paths[0]!), glass = f.mat === Material.object, main = mass.get(f.object!)!
    if (built) {
      const next = fills[n + 1], g = next && next.object === f.object && next.paths[0]?.length ? bounds(next.paths[0]) : null
      // a pale board that shows only as a frame round what lies on it
      const frame = !!g && L > lightness(next!.color) + 0.08 && areaOf(next!) > a * 0.5 && g.x0 > b.x0 - 2 && g.x1 < b.x1 + 2 && g.y0 > b.y0 - 2 && g.y1 < b.y1 + 2 && a < main.a * 0.5
      if (frame || f.mat === Material.foliage || most < (glass ? 14 : 25) || thick < 5 || (!glass && f.bulge === undefined && a < main.a * 0.035 && b.h < b.w * 2.4)) out.add(n)
    } else {
      if (most < S * 0.1 && L > 0.7) { const was = lit.get(f.object!); if (!was || L > was.L) lit.set(f.object!, { n, L }) }
      if (most < Math.max(25, S * 0.085) || (L > main.L + 0.05 && (thick < S * 0.03 || a < main.a * 0.1))) out.add(n)
    }
  }
  for (const { n } of lit.values()) { out.delete(n); lamps.add(n) }
  // behind one window of a house somebody has lit a lamp: the one warm place in the picture
  for (const [at, o] of scene.objects.entries()) {
    if (o.kind !== 'house') continue
    const all = o.box.w * o.box.h, panes = fills.flatMap((f, n) => { if (f.object !== at || out.has(n) || f.mat !== Material.object || !f.paths.length) return []; const b = bounds(f.paths[0]!); return b.w * b.h < all * 0.07 && b.h < b.w * 1.7 ? [{ n, b }] : [] }).sort((a, z) => z.b.w * z.b.h - a.b.w * a.b.h), one = panes.find(({ b }) => b.w > 9)
    if (one) for (const { n, b } of panes) if (b.cx > one.b.x0 && b.cx < one.b.x1 && b.cy > one.b.y0 && b.cy < one.b.y1) lamps.add(n)
  }
  return { out, lamps }
}

/** Whether he would have drawn this line of theirs. What the visitor drew stays in any case. */
export function silent(l: Line, o: SceneObject | undefined): boolean {
  // (a flame gives light, it does not send out little strokes)
  if (o?.kind === 'candle' && l.role === 'accent' && !l.closed && !l.from) return true
  if (!o || l.from) return false
  const S = Math.max(o.box.w, o.box.h), L = spanOf(l.pts)
  if (BUILT.has(o.kind)) return l.role !== 'contour' || L < Math.max(62, S * 0.16)
  if (ROLLED.has(o.kind)) return l.role !== 'contour' || L < S * 0.17
  // (a ladder of frets is no more than a rhythm to him; the strings stay)
  if (o.kind === 'guitar') return l.role !== 'contour' && L < S * 0.4
  return false
}

const WOOD = ['#1d1613', '#432e20', '#6f4d2d', '#9a7443', '#b99258'].map(hex)
/** Whether a crayon colour is that of some wood. */
export const timber = (c: RGB): boolean => { const [, a, b] = toLab(c); return b > 0.02 && a > -0.035 && a < b * 1.6 }
/** The guitar is the one brown thing in a blue room: the same lights and darks, in wood. */
export const wooden = (c: RGB): RGB => { const t = clamp((lightness(c) - 0.2) / 0.13, 0, 3.999), i = Math.floor(t); return mix(WOOD[i]!, WOOD[i + 1]!, t - i) }
/** Walls are blue air made solid, windows and doors are holes in them. */
export function heavier(f: Fill, o: SceneObject, deep: RGB): Fill {
  const L = lightness(f.color), turn = (c: RGB): RGB => {
    if (f.mat === Material.object) return L > 0.6 ? c : mix(c, deep, 0.55) // (a lit pane stays lit)
    const small = areaOf(f) < o.box.w * o.box.h * 0.22 && L < 0.4 && f.mat === Material.wood
    if (small) return mix(c, deep, 0.45)
    const l = lightness(c), low = l > 0.5 ? shade(c, (0.5 - l) * 0.6) : c
    return o.tint ? low : mix(low, hex('#41707e'), l > 0.44 ? 0.38 : 0.15)
  }
  return { ...f, color: turn(f.color), color2: f.color2 && turn(f.color2) }
}

/** A boat before the evening: the sail one tired sheet, the hull one dark mass, and now and then somebody in it who does not row. */
export function boat(s: Dusk, o: SceneObject, k: number) {
  const { hull, sails: hung, masts, mastX, topY, deck, flags, cabins, hh } = rigOf(s, o), H = bounds(hull), S = Math.max(o.box.w, o.box.h), w = clamp(S * 0.0105, 1.4, 5), im = s.scene.imagination, e = s.lee
  const tarred = o.strokes.some((i) => !s.scene.strokes[i]!.neutral && s.scene.strokes[i]!.role !== 'sail'), wood = tarred ? mix(paintOf(s, o, s.role('hull'), 'hull'), s.deep, 0.42) : s.dusk(hex(choose(k, 1, ['#21323a', '#2b3029', '#1a2f3e']))), dyed = s.scene.strokes.some((q, i) => q.role === 'sail' && !q.neutral && o.strokes.includes(i)), cloth = dyed ? mix(paintOf(s, o, s.role('sail'), 'sail'), hex('#5d7f86'), 0.35) : s.dusk(hex(choose(k, 2, ['#9ba08a', '#8a9c9b', '#a8986f'])), s.night * 0.7)
  // what it leaves on the water
  if (im > 0.3) for (let i = 0; i < 5; i++) { const y = H.y1 + hh * (0.06 + i * 0.2), l = H.w * (0.46 - i * 0.055); s.line(curve([H.cx - l + between(k, 20 + i, -9, 9), y, H.cx - l * 0.3, y + 2.5, H.cx + l * 0.4, y - 1.5, H.cx + l + between(k, 30 + i, -9, 9), y + 1]), clamp(hh * between(k, 40 + i, 0.09, 0.17), 2, 13), mix(wood, s.behind(H.cx, y), 0.12 + i * 0.13), { key: key(k, 50 + i), dry: 0.45, taper: 0.75, swell: 0.7, alpha: 0.8 }) }
  for (const [i, p] of hung.entries()) {
    const b = bounds(p), mx = masts.reduce((a, [x]) => (Math.abs(x - b.cx) < Math.abs(a - b.cx) && (x <= b.x0 + 9 || x >= b.x1 - 9) ? x : a), mastX), side = Math.sign(b.cx - mx) || 1, V = s.volume(), sheet = { mat: Material.cloth, part: V, bulge: 0.3, flow: { mode: 'angle' as const, at: [1.5 - side * 0.12] as [number], force: 0.75 } }
    s.fill(p, shade(cloth, i ? -0.03 : 0.02), { ...sheet, detail: 0.25, to: mix(cloth, s.deep, 0.42), grad: [b.cx - e * b.w * 0.45, b.y0 + b.h * 0.6, b.cx + e * b.w * 0.55, b.cy] })
    // it hangs from the mast in two or three long folds
    if (b.h > 60) for (let n = 0; n < 3; n++) { const t = 0.22 + n * 0.27 + between(k, 60 + n + i * 5, -0.06, 0.06), fold: Poly = curve([lerp(mx, b.cx, 0.12 + t * 0.2), lerp(b.y0, b.y1, 0.12 + t * 0.3), lerp(mx, side > 0 ? b.x1 : b.x0, t * 0.62), lerp(b.y0, b.y1, 0.6), lerp(mx, side > 0 ? b.x1 : b.x0, t), b.y1 - b.h * 0.05], false, 4); s.line(fold, clamp(b.w * 0.05, 2.5, 13), n & 1 ? shade(cloth, 0.05) : mix(cloth, s.deep, 0.5), { key: key(k, 70 + n + i * 5), dry: 0.6, taper: 0.8, swell: 0.8, alpha: 0.55 }) }
    s.edge([...p, p[0]!, p[1]!], w, { key: key(k, 80 + i), taper: 0.1, alpha: 0.85 })
  }
  if (topY < H.y0) { for (const [i, [x, y]] of masts.entries()) s.line([x - 0.4, y - 5, x + 1, lerp(y, deck, 0.5), x, deck + 3], clamp(S * 0.012, 2.2, 7), mix(s.deep, hex('#2a2620'), 0.4), { key: key(k, 100 + i), swell: 0.3, taper: 0.15, dry: 0.1 }); for (const [i, q] of flags.entries()) { const p = Array.from(q.pts); if (p.length > 6) s.fill(p, q.neutral ? mix(cloth, s.deep, 0.5) : mix(s.tint(q.color), s.deep, 0.2), { mat: Material.cloth, detail: 0.8 }); s.edge(p, w * 0.7, { key: key(k, 91 + i) }) } }
  if (cabins.length) { const p = cabins.flatMap((q) => Array.from(q.pts)), b = bounds(p), box = [b.x0, b.y0, b.x1, b.y0 + 1, b.x1, H.y0 + hh * 0.3, b.x0, H.y0 + hh * 0.3]; s.fill(box, mix(cloth, s.deep, 0.5), { mat: Material.wood, detail: 0.5, to: mix(cloth, s.deep, 0.72), grad: [b.x0, b.cy, b.x1, b.cy] }); for (const q of cabins) if (q.closed && q.box.w < b.w * 0.7) s.fill(Array.from(q.pts), s.deep, { mat: Material.object, detail: 0.8 }); s.edge([...box, box[0]!, box[1]!], w * 0.9, { key: key(k, 95) }) }
  else if (im > 0.55 && H.w > 120 && chance(k, 3) < 0.7) {
    // somebody sits in the stern, wrapped up, the head let down
    const free = Math.abs(H.x0 - masts[0]![0]) > Math.abs(H.x1 - masts[masts.length - 1]![0]) ? -1 : 1, h = clamp(H.w * 0.24, 26, 92), x = lerp(masts[free > 0 ? masts.length - 1 : 0]![0], free > 0 ? H.x1 : H.x0, 0.46), y = (topAt(hull, x) ?? H.y0) + h * 0.16, d = -free, wool = s.dusk(hex(choose(k, 4, ['#17384c', '#1f3f52', '#2b2f33'])))
    const body = curve([x + d * h * 0.02, y - h * 0.92, x - d * h * 0.20, y - h * 0.74, x - d * h * 0.31, y - h * 0.34, x - d * h * 0.34, y + 4, x + d * h * 0.32, y + 4, x + d * h * 0.24, y - h * 0.36, x + d * h * 0.21, y - h * 0.70], true, 5, new Set([3, 4]))
    s.fill(body, wool, { mat: Material.cloth, bulge: 0.6, part: s.volume(), detail: 0.6, to: shade(wool, -0.08), grad: [x - e * h * 0.3, y, x + e * h * 0.3, y] })
    s.fill(ball(x + d * h * 0.12, y - h * 0.68, h * 0.075, h * 0.10), s.dusk(hex('#7f9a92')), { mat: Material.skin, detail: 1 })
    s.edge([...body, body[0]!, body[1]!], w * 0.9, { key: key(k, 5), taper: 0 })
  }
  s.fill(hull, wood, { mat: Material.object, bulge: 0.35, part: s.volume(), detail: 0.35, to: mix(wood, s.deep, 0.6), grad: [H.cx, H.y0, H.cx, H.y1], flow: { mode: 'angle', at: [0.03], force: 0.8 } })
  // the wale, rubbed bare by ropes: the one light on it
  s.line(curve([H.x0 + H.w * 0.03, H.y0 + H.h * 0.14, H.cx, H.y0 + H.h * 0.24, H.x1 - H.w * 0.04, H.y0 + H.h * 0.12]), clamp(H.h * 0.11, 1.8, 9), mix(wood, hex('#8fa69d'), 0.5), { key: key(k, 6), dry: 0.6, taper: 0.7, alpha: 0.7, swell: 0.6 })
  s.edge([...hull, hull[0]!, hull[1]!], w * 1.35, { key: key(k, 7), taper: 0 })
}

/** The upper edge of a shape at x. */
export const topAt = (p: Poly, x: number): number | null => { let y = Infinity; for (let i = 0, n = p.length; i < n; i += 2) { const x0 = p[i]!, x1 = p[(i + 2) % n]!; if (x0 > x === x1 > x) continue; y = Math.min(y, lerp(p[i + 1]!, p[(i + 3) % n]!, (x - x0) / (x1 - x0))) } return y < Infinity ? y : null }
const STONES = ['#7f9a94', '#2f5263', '#6f7b69', '#8a8f78', '#3f6a78', '#a3ab90', '#1f3b4b']
/** Something without a name: heavy and silent, a stone, a loaf, an animal asleep. Shapes that touch are one body in one colour. */
export function stone(s: Dusk, o: SceneObject, k: number) {
  const p = shapeOf(s, o), b = bounds(p), S = Math.max(b.w, b.h), w = clamp(S * 0.013, 1.4, 5.5), e = s.lee, first = kin(s.scene, o), kk = first ? s.keyOf(first) : k, L = lightness(s.behind(b.cx, b.cy)), clear = STONES.filter((h) => Math.abs(lightness(hex(h)) - L) > 0.1)
  const c = o.tint ? s.tint(o.tint) : shade(s.dusk(hex(choose(kk, 1, clear.length > 1 ? clear : STONES)), s.night * 0.5), first ? between(k, 2, -0.03, 0.03) : 0)
  s.fill(p, shade(c, 0.035), { mat: Material.object, bulge: 0.5, part: s.volume(), detail: 0.35, to: mix(c, s.deep, 0.52), grad: [b.cx - e * b.w * 0.4, b.y0 + b.h * 0.2, b.cx + e * b.w * 0.55, b.y0 + b.h * 0.85] })
  s.edge([...p, p[0]!, p[1]!], w * 1.3, { key: key(k, 3), taper: 0 }); s.bodies.push(p)
  for (const i of o.strokes) { const q = s.scene.strokes[i]!; if (q.thin && q.role !== 'outline' && q.pts !== o.outline) s.edge(Array.from(q.pts), w * 0.9, { key: key(q.raw[0]!, q.raw[1]!), closed: q.closed }) }
}

/** A thing nobody named, in many strokes: one body with its limbs, all of one stuff, as heavy as his people. What was drawn on it lies on it in dark blue. */
export function bulk(s: Dusk, o: SceneObject, k: number, l: Lump) {
  const { S, box: b } = l, w = clamp(S * 0.013, 1.4, 5.5), e = s.lee, L = lightness(s.behind(b.cx, b.cy)), clear = STONES.filter((h) => Math.abs(lightness(hex(h)) - L) > 0.13), wood = !l.body.length || !!l.timber
  const c = o.tint ? s.tint(o.tint) : s.dusk(hex(wood ? '#6a5140' : choose(k, 1, clear.length ? clear : STONES)), s.night * 0.5), V = s.volume(), W = Math.max(b.w, 60)
  const lay = (p: Poly, t: RGB, part: number, bulge = 0.5) => { const q = bounds(p); s.fill(p, shade(t, 0.035), { mat: wood ? Material.wood : Material.object, bulge, part, detail: 0.35, to: mix(t, s.deep, 0.5), grad: [q.cx - e * q.w * 0.4, q.y0 + q.h * 0.2, q.cx + e * q.w * 0.55, q.y0 + q.h * 0.85] }) }, round = (p: Poly) => [...p, p[0]!, p[1]!], soft = (p: Poly) => (p.length < 20 ? p : curve(p, true, 3))
  if (s.scene.mood === 'abstract') cast(s, b.cx, b.y1 - 4, W * 0.46)
  const { flat } = l
  for (const [i, q] of [...l.limbs.entries()].sort(([i], [j]) => +(i === flat) - +(j === flat))) { const p = band(q.line, (t) => q.w * (i === flat ? 1.7 : 1.1 - 0.25 * t)); if (size(p) < 20) continue; lay(p, q.q.neutral ? shade(c, i === flat ? 0.02 : -0.045) : s.tint(q.q.color), s.volume()); s.edge(round(p), w * 0.9, { key: q.k, taper: 0 }) }
  for (const [i, p] of l.body.entries()) { const q = soft(p); lay(q, c, V); s.edge(round(q), w * 1.3, { key: key(k, 3, i), taper: 0 }); s.bodies.push(q) }
  for (const { p, k: j, q, open } of l.parts) { if (open) continue; lay(soft(p), q.neutral ? shade(c, between(j, 2, -0.06, 0.03)) : s.tint(q.color), s.volume(), 0.4); s.edge(round(soft(p)), w * 0.8, { key: j, taper: 0, alpha: 0.75 }) }
  for (const q of l.marks) { const x = q.box.x + q.box.w / 2, y = q.box.y + q.box.h / 2; if (dotted(q, S)) s.line([x - 1, y, x + 1, y], clamp(S * 0.034, 7, 15), s.deep, { taper: 0, swell: 0, dry: 0 }); else s.edge(Array.from(q.pts), clamp(w * 0.75, 1.6, 4), { key: s.known(q), closed: q.closed }) }
}

/** A loose line on the sea is a wave: a pale crest, half dry, and a little of the deep under it. */
export function crest(s: Dusk, q: CleanStroke) {
  const p = Array.from(q.pts), S = Math.max(q.box.w, q.box.h), k = s.known(q), under = s.behind(q.box.x + q.box.w / 2, Math.min(q.box.y, s.scene.horizon + (800 - s.scene.horizon) * 0.5)), c = q.neutral ? shade(under, 0.13) : mix(shade(s.tint(q.color), 0.12), under, 0.25), W = clamp(S * 0.012, 3, 8), all = { from: q.raw.length === q.pts.length ? q.raw : undefined, closed: q.closed }
  s.line(moved(p, 0, W * 1.1), W * 1.8, shade(under, -0.06), { key: key(k, 4), dry: -1, swell: 0.3, taper: 0.4, alpha: 0.6 })
  s.line(p, W, c, { ...all, key: k, swell: 0.7, taper: 0.5, dry: 0.35, alpha: 0.95 }); s.line(beside(p, () => W * 0.35), W * 0.4, shade(c, 0.12), { key: key(k, 6), swell: 0.7, taper: 0.6, dry: 0.6, alpha: 0.7 })
}
/**
 * A line that belongs to nothing. Straight it is a staff against the wall, bent it is a cord; where it goes round and round
 * it is a shawl that somebody let fall, and the line runs along its folds. A dot is a light, the only one in the room.
 */
export function strand(s: Dusk, q: CleanStroke, lone: boolean, growing: boolean) {
  const p = Array.from(q.pts), { x: bx, y: by, w: bw, h: bh } = q.box, S = Math.max(bw, bh), k = s.known(q), e = s.lee, x = bx + bw / 2, y = by + bh / 2, on = s.bodies.some((h) => inside(h, x, y)), all = { from: q.raw.length === q.pts.length ? q.raw : undefined, closed: q.closed }
  if (S < 12) {
    const dot: Poly = [x - 1, y, x + 1, y + 1], c = q.neutral ? night(s, hex('#e2d6a6')) : shade(s.tint(q.color), 0.08)
    if (on) { s.line(dot, 13, s.deep, { taper: 0, swell: 0, dry: 0 }); s.line([x - e * 2 - 1, y - 3, x - e * 2, y - 3], 3.4, hex('#c9d3bd'), { taper: 0, swell: 0, dry: 0 }); return }
    if (lone) for (const [r, a] of [[270, 0.2], [150, 0.24], [70, 0.3]] as const) s.line(dot, r, mix(c, hex('#6fa0a0'), r / 400), { taper: 0, swell: 0, dry: -1, alpha: a })
    else s.line(dot, 34, s.deep, { taper: 0, swell: 0, dry: -1, alpha: 0.6 })
    s.line(dot, lone ? 20 : 16, c, { taper: 0, swell: 0, dry: 0.08 }); return
  }
  if (on) { if (S < 26) s.line(p, 9, s.deep, { taper: 0.2, swell: 0, dry: 0 }); else s.edge(p, clamp(q.size * 0.9, 2.4, 6), { ...all, key: k }); return }
  if (s.scene.mood === 'seascape' && by > s.scene.horizon - 8 && bw > bh * 2.2) { crest(s, q); return }
  // (under the pen it is only a line yet, and on a dark wall a dark one could not be seen)
  const rounds = plainLine(q) || (growing && toLab(s.behind(x, y))[0] < 0.4) ? [] : loopsOf(q)
  if (rounds.length) {
    const c = q.neutral ? night(s, hex(choose(k, 1, ['#6f9aa3', '#86a6a0', '#4f7f98', '#93a99a']))) : s.tint(q.color), w = clamp(S * 0.012, 2, 6), V = s.volume()
    if (!growing) {
      if (S > 70) cast(s, x, by + bh - 4, bw * 0.46)
      for (const r of rounds) { const b = bounds(r), j = key(k, 5, b.cx / 6, b.cy / 6), t = shade(c, between(j, 1, -0.11, 0.07)), u = between(j, 2, 0.3, 0.6); s.fill(simplify(r, 1.4, true), t, { mat: Material.cloth, part: V, bulge: 0.42, detail: 0.3, to: mix(t, s.deep, u), grad: [b.cx - e * b.w * 0.45, b.cy - b.h * 0.35, b.cx + e * b.w * 0.5, b.cy + b.h * 0.5] }) }
    }
    s.edge(p, w * 1.7, { ...all, key: k, swell: 0.8, taper: 0.3 }); return
  }
  const n = p.length, staff = !q.closed && Math.hypot(p[n - 2]! - p[0]!, p[n - 1]! - p[1]!) > length(p) * 0.975, W = clamp(S * 0.034, 5, 14), c = q.neutral ? night(s, hex(staff ? '#8d7750' : '#a9b7a0')) : shade(s.tint(q.color), 0.04), up = (p[0]! < p[n - 2]! ? -1 : 1) * (bw > bh ? 1 : e)
  // its shadow on the wall, the dark round it, itself, and the light that runs along it
  s.line(moved(p, e * W * 1.7, W * 1.1), W * 2.2, s.deep, { closed: q.closed, key: key(k, 4), dry: -1, swell: 0.2, taper: 0.1, alpha: 0.5 })
  s.line(p, W + clamp(W * 0.5, 2, 6), s.deep, { ...all, key: k, swell: 0.3, taper: 0.1, dry: 0.1, alpha: 0.9 }); s.line(p, W, c, { ...all, key: k, swell: 0.3, taper: 0.1, dry: 0.12 })
  s.line(beside(p, () => W * 0.2 * up), W * 0.36, shade(c, 0.17), { key: key(k, 6), swell: 0.7, taper: 0.5, dry: 0.45, alpha: 0.85 })
}

/** One touch of a loaded brush: thick where it lands, ragged where it lifts. */
export const dab = (s: Dusk, x0: number, y0: number, x1: number, y1: number, wide: number, c: RGB, k: number, dry = 0.35, alpha = 0.95) => s.line([x0, y0, lerp(x0, x1, 0.5) + (y1 - y0) * 0.04, lerp(y0, y1, 0.5) - (x1 - x0) * 0.04, x1, y1], wide, c, { key: k, dry, taper: 0.45, swell: 0.35, alpha })

