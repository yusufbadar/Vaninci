/**
 * People and animals. In his poppy field a person is a hat, a light shoulder and a violet shadow; a face has
 * features only when it fills the picture, and even then nobody drew a rim round the eye.
 */
import { BEASTS } from '../../beasts.ts'
import { chroma, hue, lightness, mix, shade } from '../../color.ts'
import type { Look } from '../../style.ts'
import { hides, LOADED, patches, SHAGGY } from './hides.ts'
import type { Mode } from './palette.ts'
import { Material, type Fill, type Line, type RGB, type Scene } from '../../types.ts'
import { Mark } from './brushes.ts'
import { dusk, isNeck, limbs, mass, scale, spine, sweep, throat } from './limbs.ts'
import { boxOf, within, type Four } from './shapes.ts'
import type { Touches } from './studio.ts'

const HUMAN = new Set(['face', 'figure']), FURRED = BEASTS
/** below this a head has no features at all, below the second it has hints of them */
const SPECK = 60, HINT = 130
/** hand.ts tells hair from leaves by this faint glow */
export const HAIR = 0.02
interface Lips { x: number; y: number; /** from corner to corner, and how far the middle hangs below them */ w: number; sag: number }
/** Eyes and mouth as they were drawn, carried over from the drawn head into the painted one `b` and drawn halfway to where a face has them. */
function marks(scene: Scene, o: Scene['objects'][number], b: Four): { eyes: [number, number][] | null; mouth: Lips | null } {
  const own = o.strokes.map((k) => scene.strokes[k]!), is = (r: string) => own.filter((s) => s.role === r), head = [...is('head'), ...is('outline')].sort((p, q) => q.box.w * q.box.h - p.box.w * p.box.h)[0], w = b[2] - b[0], h = b[3] - b[1], within_ = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v))
  if (!head || head.box.w < 8 || head.box.h < 8) return { eyes: null, mouth: null }
  const { x, y, w: W, h: H } = head.box, eyes = is('eye').map((s) => [(s.box.x + s.box.w / 2 - x) / W, (s.box.y + s.box.h / 2 - y) / H] as [number, number]).sort((p, q) => p[0] - q[0]), l = eyes[0], r = eyes.at(-1)
  let two: [number, number][] | null = null
  if (l && r && r[0] - l[0] > 0.14) { const mid = within_((l[0] + r[0]) / 2, 0.42, 0.58), half = within_((r[0] - l[0]) / 2, 0.15, 0.23); two = [[-half, l[1]], [half, r[1]]].map(([u, v]) => [b[0] + w * (mid + u!), b[1] + h * within_(0.4 * v! + 0.6 * 0.46, 0.41, 0.50)] as [number, number]) }
  const m = is('mouth').sort((p, q) => q.box.w - p.box.w)[0]
  if (!m || m.box.w < 0.08 * W) return { eyes: two, mouth: null }
  const p = m.pts; let a = 0, z = 0, far = 0; for (let k = 2; k < p.length; k += 2) { if (p[k]! < p[a]!) a = k; if (p[k]! > p[z]!) z = k }
  for (let k = 0; k < p.length; k += 2) { const u = (p[k]! - p[a]!) / Math.max(1, p[z]! - p[a]!), off = p[k + 1]! - (p[a + 1]! + (p[z + 1]! - p[a + 1]!) * u); if (Math.abs(off) > Math.abs(far)) far = off }
  const wide = within_(m.box.w / W, 0.24, 0.60) * w, v = (m.box.y + m.box.h / 2 - y) / H
  return { eyes: two, mouth: { x: b[0] + w * within_((m.box.x + m.box.w / 2 - x) / W, 0.40, 0.60), y: b[1] + h * within_(0.5 * v + 0.5 * 0.76, 0.68, 0.80), w: wide, sag: within_(far / W, -0.13, 0.17) * w } }
}
/** and fur from cloth or clay by this one */
export const FUR = 0.04

/** an eye and nothing else, large: then the whole board is a face */
export const loneEye = (scene: Scene) => scene.objects.length === 1 && scene.objects[0]!.kind === 'eye' && scene.objects[0]!.box.w > 200

const middle = (f: Pick<Fill, 'paths'>) => { const [x0, y0, x1, y1] = boxOf(f); return [(x0 + x1) / 2, (y0 + y1) / 2] as const }
const holds = (b: Four, x: number, y: number) => x > b[0] && x < b[2] && y > b[1] && y < b[3]

/** Dresses the builders' beings in his paint and lays the few touches of the small faces by hand. */
export function beings(scene: Scene, look: Look, fills: Fill[], over: Fill[], lines: Line[], mine: (l: Line) => boolean, t: Touches, airOf: (foot: number) => (c: RGB) => RGB, mode: Mode) {
  const role = (r: Parameters<Look['role']>[0]) => look.role(r, scene.night), kindOf = (f: { object?: number }) => (f.object === undefined ? undefined : scene.objects[f.object])
  const hide = hides(scene, [...fills, ...over], mode, FUR), few = patches(t, scene, look, [...fills, ...over], airOf)
  const dress = (f: Fill): Fill => {
    const o = kindOf(f), skin = hide(f)
    if (!o || skin) return skin ?? f
    if (few.has(f.object!) && f.mat === Material.object && (f.detail ?? 0) <= 0.9 && f.bulge) return { ...f, glow: LOADED } // the ground of a small one
    if (HUMAN.has(o.kind)) {
      if (f.mat === Material.object && (f.detail ?? 0) <= 0.65) return { ...f, mat: Material.foliage, glow: HAIR } // hair is brushed like hair
      if (o.kind === 'figure' && f.mat === Material.cloth && f.detail === 0.85 && f.flow === undefined && chroma(f.color) > 0.045 && Math.abs(hue(f.color) - hue(role('skin'))) < 26 && !o.tint) { const blue = (c: RGB) => shade(role('cloth'), lightness(c) + 0.04 - lightness(role('cloth'))); return { ...f, color: blue(f.color), ...(f.color2 ? { color2: blue(f.color2) } : {}) } } // a scarf in the colour of skin would be a second neck
      if (o.kind === 'figure' && f.mat === Material.cloth && lightness(f.color) > 0.72 && boxOf(f)[3] > o.box.y + o.box.h * 0.72) { const tone = (c: RGB) => mix(c, role('cloth'), 0.6); return { ...f, color: tone(f.color), ...(f.color2 ? { color2: tone(f.color2) } : {}) } } // trousers in the tone of the coat
    }
    if (SHAGGY.has(o.kind) && f.mat === Material.object && (f.detail ?? 0) <= 0.9 && f.bulge !== undefined) return { ...f, glow: FUR, color: f.bulge > 0.3 ? f.color : mix(f.color, role('fur'), 0.35) } // the inside of an ear is fur too
    return f
  }
  // an eye that fills the board: flecks of colour instead of a wheel of rays, and the white of it in larger touches
  const giant = (f: Fill): Fill[] => { const o = kindOf(f); if (o?.kind !== 'eye' || f.mat !== Material.object) return [f]; if (f.paths.length > 12) return [] /* rays, and hairs of the brow */; const [x0, , x1] = boxOf(f), d = f.detail ?? 0; return x1 - x0 > 200 && d >= 0.7 && d < 0.9 ? [{ ...f, detail: d > 0.8 ? 0.55 : 0.60 }] : [f] }
  fills = fills.flatMap(giant).map(dress); over = over.flatMap(giant).map(dress)
  // the eye of a cat or a dog: two bent touches of green going gold below, a soft dark slit, a lid, a glint that hardly shows. A small one is a dark dab
  const eyeOf = (f: Fill) => { const o = kindOf(f); return !!o && FURRED.has(o.kind) && f.mat === Material.object && (f.detail ?? 0) >= 1 && (f.bulge ?? 0) <= 0 }, seeing = [...fills, ...over].filter((f) => eyeOf(f) && f.flow?.mode === 'swirl').map((f) => ({ f, b: boxOf(f) })), besides = (f: Fill) => !eyeOf(f) || !seeing.some(({ b }) => holds([b[0] - 8, b[1] - 8, b[2] + 8, b[3] + 8], ...middle(f)))
  fills = fills.filter(besides); over = over.filter(besides)
  for (const { f, b: [x0, y0, x1, y1] } of seeing) {
    const o = kindOf(f)!, air = airOf(o.box.y + o.box.h), w = x1 - x0, h = Math.max(y1 - y0, w * 0.5), x = (x0 + x1) / 2, y = (y0 + y1) / 2, [kx, ky] = scene.key, green = air(shade(mix(mix(f.color, role('foliageLight'), 0.40), role('pollen'), 0.30), mode === 'haystack' ? 0.08 : 0)), raw = air(mix(role('shadow'), role('hair'), 0.5)), dark = shade(mix(raw, air(role('hair')), 0.45), (scene.night < 0.5 ? 0.27 : 0.21) - lightness(raw)), pale = air(mix(role('cloud'), role('skyLow'), 0.4))
    t.from(scene.seed + Math.round(x) * 31 + Math.round(y) * 7)
    if (w < 24 || o.kind === 'dog') { // two dark plum dabs look out of the fur (the terrier of Madame Paul)
      const s = o.kind === 'dog' ? 1.12 : 0.95, d = Math.min(w, h * 1.25) * s
      if (w >= 14) {
        t.put({ x, y: y - h * 0.10, len: d * 1.55, wid: d * 1.15, ang: 0.1, bend: 0.3, brush: Mark.scrub, c: mix(dark, air(role('furShade')), 0.45), alpha: 0.85, dry: 0.45, height: 0.5 })
        for (const [u, v, l, q, a, b] of [[-0.05, 0, 1.18, 0.66, 0.32, 0.5], [0.10, 0.10, 0.80, 0.50, -0.5, -0.4]] as const) t.put({ x: x + d * u, y: y + d * v, len: d * l, wid: d * q, ang: a, bend: b, brush: Mark.touch, c: dark, c2: mix(dark, air(role('fur')), 0.16), dry: 0.35, height: 0.6 })
        t.put({ x: x + d * 0.06, y: y + d * 0.24, len: d * 0.52, wid: d * 0.20, ang: -0.12, bend: -0.8, brush: Mark.comma, c: mix(dark, air(role('fur')), 0.42), alpha: 0.7, dry: 0.45, height: 0.6 }) // brown where the light goes through
      } else t.put({ x, y, len: w * s, wid: h * 0.95 * s, ang: 0.1, brush: Mark.touch, c: dark, alpha: 0.96, dry: 0.15, height: 0.8 })
    }
    else {
      // no lids: a dark hollow in the fur, broken at its edge, and in it a few dabs of green that go gold below (the terrier of Madame Paul has two plum dabs and no more)
      const hollow = mix(dark, air(role('furShade')), 0.30)
      t.put({ x, y: y - h * 0.05, len: w * 1.20, wid: h * 1.04, ang: 0.05, bend: 0.25, brush: Mark.scrub, c: hollow, alpha: 0.9, dry: 0.42, height: 0.5 })
      t.put({ x, y: y - h * 0.30, len: w * 0.96, wid: h * 0.36, ang: -0.03, bend: 0.75, brush: Mark.comma, c: mix(hollow, dark, 0.5), alpha: 0.8, dry: 0.45, height: 0.6 })
      for (const [u, v, a, l, g] of [[-0.21, 0.03, 0.40, 0.46, 0], [0.21, 0.01, -0.40, 0.46, 0], [-0.13, 0.20, 0.16, 0.36, 1], [0.15, 0.21, -0.16, 0.36, 1], [0.02, -0.17, 0.05, 0.42, 2]] as const) t.put({ x: x + u * w, y: y + v * h, len: w * l, wid: h * 0.27, ang: a, bend: g === 1 ? -0.35 : 0.35, brush: g ? Mark.comma : Mark.touch, c: g === 1 ? mix(green, air(role('pollen')), 0.55) : g === 2 ? mix(green, hollow, 0.42) : green, c2: green, alpha: 0.94, dry: 0.36, height: 0.9 })
      t.put({ x, y: y + h * 0.02, len: h * 0.78, wid: w * 0.21, ang: 1.5, brush: Mark.comma, c: dark, alpha: 0.95, dry: 0.15, height: 0.8 })
    }
    t.put({ x: x + kx * w * 0.20, y: y + ky * h * 0.24, len: Math.max(2.6, w * 0.15), wid: Math.max(2.2, h * 0.15), ang: 0.4, brush: Mark.touch, c: o.kind === 'dog' ? mix(pale, dark, 0.52) : pale, alpha: o.kind === 'dog' ? 0.7 : 0.85, dry: 0.25, height: 1.1 })
  }
  /**
   * A face to look at. Its planes are colours, not regions, and the brush runs across them (hand.ts, `planes`); what is left to lay by hand
   * are the eyes: a dark slit, a dull blue-grey beside the iris, one light touch. Nobody in his portraits has white eyeballs, white teeth or drawn brows.
   */
  const portrait = (i: number, b: Four) => {
    const [bx0, by0, bx1, by1] = b, w = bx1 - bx0, h = by1 - by0, cx = (bx0 + bx1) / 2, cy = (by0 + by1) / 2, [kx, ky] = scene.key, day = scene.night < 0.5, all = [...fills, ...over].filter((f) => f.object === i && f.glow !== HAIR && holds(b, ...middle(f))), is = (f: Fill, mat: Fill['mat'], lo: number, hi: number) => f.mat === mat && (f.detail ?? 0) >= lo && (f.detail ?? 0) <= hi
    const sockets = all.filter((f) => is(f, Material.skin, 0.78, 0.82) && f.flow?.mode === 'angle' && middle(f)[1] < cy + h * 0.1 && boxOf(f)[2] - boxOf(f)[0] > w * 0.1).sort((p, q) => middle(p)[0] - middle(q)[0]), L = sockets[0], R = sockets.length > 1 ? sockets[sockets.length - 1] : undefined
    const eyes = L && R ? [middle(L), middle(R)] : [[cx - w * 0.17, cy - h * 0.12] as const, [cx + w * 0.17, cy - h * 0.12] as const], ey = (eyes[0]![1] + eyes[1]![1]) / 2
    const lips = all.filter((f) => is(f, Material.skin, 1, 1) && chroma(f.color) > 0.068 && middle(f)[1] > ey + h * 0.1).sort((p, q) => boxOf(q)[2] - boxOf(q)[0] - boxOf(p)[2] + boxOf(p)[0]), mouth = lips[0] ? middle(lips[0]) : ([cx, cy + h * 0.25] as const)
    const tip = all.find((f) => is(f, Material.skin, 0.88, 0.92) && !f.flow && Math.abs(middle(f)[0] - (eyes[0]![0] + eyes[1]![0]) / 2) < w * 0.15 && middle(f)[1] > ey && middle(f)[1] < mouth[1]), nose = tip ? middle(tip) : ([(eyes[0]![0] + eyes[1]![0]) / 2, ey + (mouth[1] - ey) * 0.6] as const)
    /** cloth that would only leave flecks: the inner collar our neck covers but for two corners, and creases narrower than the brush */
    const unseen = (f: Fill) => { const [x0, y0, x1, y1] = boxOf(f); return f.detail === 0.45 ? lightness(f.color) < 0.55 && y0 > cy && x1 - x0 < w * 1.1 && y1 - y0 < h * 0.45 : f.detail === 0.55 && Math.min(x1 - x0, y1 - y0) < 24 }
    const neck = [...fills, ...over].filter((f) => f.object === i && is(f, Material.skin, 0.78, 0.82) && f.flow?.mode === 'angle' && middle(f)[1] > by1), hidden = [...fills, ...over].filter((f) => f.object === i && f.mat === Material.cloth && unseen(f)), gone = new Set<Fill>([...sockets, ...neck, ...hidden]), lost: Four[] = [], tone = new Map<Fill, Fill>(), deep = shade(mix(role('shadow'), role('hair'), 0.55), mode === 'sunrise' ? -0.13 : day ? -0.24 : -0.06), plum = mix(role('shadow'), role('skinShade'), 0.4), skin = role('skin')
    const put = t.put.bind(t), sun = kx >= 0 ? 1 : -1, to = (c: RGB, L: number) => shade(c, L - lightness(c)); t.from(scene.seed + Math.round(cx) * 31 + Math.round(cy) * 7)
    /** fills a shape that lies across the face with sweeps along it; `paint` gives the colour at -1..1 from left to right and -0.5..0.5 from top to bottom */
    const band = (f: Fill, paint: (u: number, v: number) => RGB, solid: boolean) => {
      const s = spine(f, 13), thick = Math.max(...s.map((q) => q[2]), 1), rows = Math.max(1, Math.min(4, Math.round(thick / (h * 0.042))))
      if (s.length < 13) return
      for (let r = 0; r < rows; r++) for (let j = 0; j < 6; j++) {
        const k = Math.min(11, 1 + j * 2 + (r % 2)), m = Math.max(0, k - 2), n = Math.min(12, k + 2) /* each laps half over the next */, v = (r + 0.5) / rows - 0.5, at = (i: number) => [s[i]![0], s[i]![1] + v * s[i]![2]] as const, c = shade(paint((k - 6) / 6, v), ((j * 5 + r * 3) % 7) * 0.012 - 0.036)
        put({ ...sweep(at(m), at(k), at(n)), x: at(k)[0], y: at(k)[1], wid: Math.max(h * 0.013, (s[k]![2] / rows) * 1.5), brush: solid || j % 3 ? Mark.touch : Mark.drag, c, c2: shade(c, 0.05), alpha: solid ? 1 : 0.92, dry: solid ? 0.18 : 0.40, height: 0.9 })
      }
    }
    const inMouth = (f: Fill) => is(f, Material.object, 1, 1) && f.flow?.mode === 'angle' && middle(f)[1] > ey && boxOf(f)[2] - boxOf(f)[0] > w * 0.12, white = (f: Fill) => lightness(f.color) > 0.62 && chroma(f.color) < 0.045, grin = all.some((f) => inMouth(f) && white(f))
    for (const f of all) {
      if (is(f, Material.skin, 0.56, 0.69) || (is(f, Material.skin, 0.83, 0.87) && f.flow?.mode === 'angle' && (f.flow.force === 0.85 || f.flow.force === 0.8))) gone.add(f) // cheeks, jaw, folds, the bridge of the nose: `planes` has them
      else if (is(f, Material.object, 1, 1) && f.flow?.mode === 'angle' && f.flow.force === 0.9 && middle(f)[1] < ey) { // a brow: a few dry strokes of hair colour, not a pen line
        gone.add(f); const s = spine(f, 7), thick = Math.max(...s.map((q) => q[2])), raw = mix(role('hair'), role('shadow'), 0.35), c = shade(raw, (day ? 0.40 : lightness(raw)) - lightness(raw))
        for (const [m, n, o] of [[0, 3, 0], [1, 5, -0.22], [3, 6, 0.1], [2, 6, 0.3]] as const) { const p = s[m], q = s[n], k = s[(m + n) >> 1]; if (p && q && k) put({ x: k[0], y: k[1] + o * thick, ...sweep(p, k, q), wid: Math.max(thick * 1.3, h * 0.034), brush: o < 0 ? Mark.scrub : Mark.drag, c: shade(c, o * 0.12), alpha: 0.88, dry: 0.48, height: 0.7 }) }
      } else if (inMouth(f) || lips.includes(f)) { // the mouth: a few sweeps from corner to corner; teeth are one pale band on pale ground (a gap would be a missing tooth), the upper lip is dark, the lower one light
        const pale = white(f), lip = lips.indexOf(f), red = lip >= 0 || chroma(f.color) > 0.068, upper = lip >= 0 && middle(f)[1] <= Math.min(...lips.slice(0, 2).map((q) => middle(q)[1])), down = day ? 0 : 0.12
        if (lip > 1) { gone.add(f); continue } // the light on the lip is laid with it
        const c = pale ? to(mix(f.color, role(mode === 'sunrise' ? 'cloud' : 'cloudShade'), 0.35), (mode === 'sunrise' ? 0.69 : 0.76) - down) : upper ? to(mix(f.color, role('shadow'), 0.26), 0.47 - down) : lip >= 0 ? to(mix(f.color, role('petal'), 0.24), 0.655 - down) : red ? to(f.color, 0.55 - down) : to(mix(deep, role('lip'), 0.30), 0.37 - down * 0.5)
        if (pale || red || !grin) band(f, (u, v) => (pale ? shade(mix(c, role('shadow'), 0.30 * Math.max(0, 0.5 - v) + 0.22 * Math.max(0, -u * sun)), 0) : shade(c, (v > 0 ? 0.03 : -0.02) + 0.03 * u * sun)), pale)
        const l = lightness(c) + 0.04; tone.set(f, { ...f, mat: Material.object, bulge: 0, detail: 0.60, color: !day || mode === 'sunrise' ? c : to(c, mode === 'giverny' ? 0.68 + (l - 0.60) / (l < 0.60 ? 1.35 : 1.12) : 0.70 + (l - 0.62) / 1.18) }) // the ground beneath; hand.ts would set its lightness on his scale a second time
        if (lip >= 0 && !upper) { const s = spine(f, 9), a = s[sun > 0 ? 4 : 2], k = s[sun > 0 ? 5 : 3], b = s[sun > 0 ? 6 : 4]; if (a && k && b) put({ ...sweep(a, k, b), x: k[0], y: k[1], len: w * 0.13, wid: Math.max(h * 0.016, k[2] * 0.42), brush: Mark.touch, c: to(mix(c, role('cloud'), 0.45), 0.78 - down), alpha: 0.9, dry: 0.35, height: 1.1 }) }
      }
      else if (is(f, Material.skin, 0.78, 0.82) && f.flow?.mode === 'angle' && middle(f)[1] > mouth[1]) gone.add(f) // the shade under the lip is a plane too
      else if (is(f, Material.skin, 0.7, 1) && chroma(f.color) < 0.068) tone.set(f, { ...f, color: mix(shade(f.color, -0.07), role('shadow'), 0.10) })
    }
    const irises = all.filter((f) => is(f, Material.object, 1, 1) && f.flow?.mode === 'swirl').sort((p, q) => boxOf(q)[2] - boxOf(q)[0] - boxOf(p)[2] + boxOf(p)[0]), done: (readonly [number, number])[] = []
    for (const f of irises) {
      const [ix, iy] = middle(f), [i0, j0, i1, j1] = boxOf(f), iw = i1 - i0, ih = j1 - j0
      gone.add(f)
      if (done.some((e) => Math.hypot(e[0] - ix, e[1] - iy) < w * 0.12)) continue
      done.push([ix, iy])
      const ball = all.filter((g) => is(g, Material.skin, 1, 1) && lightness(g.color) > 0.56 && chroma(g.color) < 0.068 && holds(boxOf(g), ix, iy)).sort((p, q) => boxOf(q)[2] - boxOf(q)[0] - boxOf(p)[2] + boxOf(p)[0])[0], [ex0, ey0, ex1, ey1] = ball ? boxOf(ball) : [ix - iw, iy - ih * 0.6, ix + iw, iy + ih * 0.6], ew = ex1 - ex0, eh = Math.max(ey1 - ey0, ew * 0.24), area: Four = [ex0 - ew * 0.25, ey0 - eh * 1.1, ex1 + ew * 0.25, ey1 + eh * 0.9]
      for (const g of all) if ((is(g, Material.skin, 0.75, 1) || is(g, Material.object, 1, 1)) && chroma(g.color) < 0.068 && boxOf(g)[2] - boxOf(g)[0] < ew * 1.9 && holds(area, ...middle(g))) gone.add(g)
      lost.push(area)
      const s = ball ? spine(ball, 7) : [0, 1, 2, 3, 4, 5, 6].map((k) => [ex0 + (ew * k) / 6, iy, eh * Math.sin(Math.PI * (0.08 + 0.14 * k))] as const), top = (k: number, up = 0) => { const q = s[Math.min(k, s.length - 1)]!; return [q[0], q[1] - q[2] / 2 - up] as const }, low = (k: number) => { const q = s[Math.min(k, s.length - 1)]!; return [q[0], q[1] + q[2] / 2] as const }
      const dull = mix(mix(role('skinShade'), role('skyLow'), 0.45), role('shadow'), 0.12), iris = mix(f.color, deep, 0.35)
      for (const [m, k, n] of [[0, 2, 4], [2, 4, 6]] as const) put({ ...sweep(top(m, eh * 0.55), top(k, eh * 0.62), top(n, eh * 0.55)), x: top(k)[0], y: top(k, eh * 0.62)[1], wid: Math.max(3.4, eh * 0.42), brush: Mark.scrub, c: mix(plum, role('lip'), 0.2), alpha: 0.55, dry: 0.6, height: 0.5 })
      for (const o of [-1, 1]) put({ x: ix + o * (iw * 0.45 + ew * 0.14), y: iy + eh * 0.03, len: ew * 0.36, wid: eh * 0.70, ang: 0.10 * o, bend: 0.2, brush: Mark.touch, c: shade(dull, o === (kx >= 0 ? 1 : -1) ? 0.05 : -0.02), alpha: 0.85, dry: 0.35, height: 0.7 })
      for (const [ox, oy, a, k] of [[-0.10, 0.02, 1.35, 0], [0.12, 0.08, 1.85, 0.35], [0, -0.12, 0.2, 0.1]] as const) put({ x: ix + ox * iw, y: iy + oy * ih, len: ih * 0.98, wid: iw * 0.56, ang: a, bend: ox * 4, brush: k ? Mark.touch : Mark.comma, c: mix(iris, dull, k), c2: mix(iris, f.color, 0.6), alpha: 0.82, dry: 0.45, height: 0.7 })
      put({ x: ix + iw * 0.04, y: iy + ih * 0.02, len: iw * 0.70, wid: ih * 0.46, ang: 0.3, bend: 0.5, brush: Mark.comma, c: deep, alpha: 0.75, dry: 0.45, height: 0.8 })
      for (const [m, k, n, a] of [[0, 2, 4, 0.95], [2, 4, 6, 0.95], [1, 3, 5, 0.8]] as const) put({ ...sweep(top(m), top(k), top(n)), x: top(k)[0], y: top(k)[1] + eh * 0.04, wid: Math.max(4.2, eh * 0.42), brush: k === 3 ? Mark.touch : Mark.comma, c: k === 4 ? mix(deep, role('lip'), 0.28) : mix(deep, role('skinShade'), 0.12), alpha: a * 0.9, dry: 0.55, height: 0.8 })
      put({ ...sweep(low(1), low(3), low(5)), x: low(3)[0], y: low(3)[1] + eh * 0.16, wid: Math.max(2.8, eh * 0.24), brush: Mark.drag, c: mix(shade(skin, -0.06), role('lip'), 0.35), alpha: 0.6, dry: 0.6, height: 0.8 })
      if (w > 180) { // three short vermilion touches over the lid (Pere Paul and Madame Paul, 1882)
        const lit = (ix - cx) * kx > 0, red = to(mix(role('lip'), skin, 0.12), (lit ? 0.60 : 0.52) - (day ? 0 : 0.08)), fat = Math.max(3.2, w * 0.0150)
        for (const [k, up, a] of [[1, 0.70, 0.80], [3, 0.92, 0.72], [5, 0.74, 0.80]] as const) put({ ...sweep(top(k - 1, eh * up), top(k, eh * (up + 0.08)), top(k + 1, eh * up)), x: top(k)[0], y: top(k, eh * (up + 0.08))[1], wid: fat, brush: Mark.touch, c: red, c2: shade(red, 0.05), alpha: a, dry: 0.35, height: 0.9 })
      }
      put({ x: ix + kx * iw * 0.30, y: iy + ky * ih * 0.26, len: Math.max(3.4, eh * 0.26), wid: Math.max(2.2, eh * 0.15), ang: 0.5, brush: Mark.touch, c: mix(role('cloud'), role('skyLow'), 0.65), alpha: 0.8, dry: 0.4, height: 1 })
    }
    // the smile the visitor drew lies over the lips, dark at its corners
    const lipBox = lips.slice(0, 2).map(boxOf), smile = lines.filter((l) => !mine(l) && l.object === i && l.role !== 'contour' && l.pts.length > 7 && lipBox.some((q) => { const m = (l.pts.length >> 2) * 2; return holds([q[0] - 4, q[1] - h * 0.04, q[2] + 4, q[3] + h * 0.04], l.pts[m]!, l.pts[m + 1]!) && Math.abs(l.pts[l.pts.length - 2]! - l.pts[0]!) > 0.4 * (q[2] - q[0]) }))
    /** a drawn line, in a few strokes that lap over each other */
    const trace = (l: Line, c: RGB, wid: number, parts: number) => { const n = (l.pts.length >> 1) - 1, q = (u: number) => { const k = Math.round(Math.max(0, Math.min(1, u)) * n) * 2; return [l.pts[k]!, l.pts[k + 1]!] as const }; for (let j = 0; j < parts; j++) { const u = j / parts, k = q(u + 0.7 / parts); put({ ...sweep(q(u - 0.02), k, q(u + 1.5 / parts)), x: k[0], y: k[1], wid: wid * (j === 0 || j === parts - 1 ? 1.2 : 0.95), brush: j % 2 ? Mark.touch : Mark.comma, c: shade(c, (j % 3) * 0.02), alpha: 0.88, dry: 0.42, height: 0.7 }) } }
    for (const l of smile) trace(l, to(mix(deep, role('lip'), 0.35), day ? 0.37 : 0.28), Math.max(l.width * 1.25, h * 0.017), 7)
    { // the nose: one dark sweep down its far side with a clean edge, one light one beside it, a red wing, a dark nostril
      const [nx, ny] = nose, mx = (eyes[0]![0] + eyes[1]![0]) / 2, tall = Math.max(ny - ey, h * 0.08), down = day ? 0 : 0.10, p = (x: number, y: number) => [mx + (nx - mx) * y + sun * x * w, ey + tall * y] as const
      const flank = to(mix(mix(skin, role('shadow'), 0.42), role('lip'), 0.18), 0.50 - down), light = to(mix(skin, role('cloud'), 0.38), 0.765 - down), wing = to(mix(skin, role('lip'), 0.62), 0.60 - down)
      for (const [a, k, b, wid, c, al] of [[p(-0.026, 0.02), p(-0.036, 0.30), p(-0.050, 0.62), 0.036, flank, 0.80], [p(-0.034, 0.42), p(-0.055, 0.72), p(-0.082, 1.02), 0.056, shade(flank, 0.02), 0.85], [p(0.012, 0.12), p(0.016, 0.44), p(0.018, 0.78), 0.028, light, 0.85], [p(0.004, 0.72), p(0.022, 0.88), p(0.030, 1.0), 0.052, shade(light, 0.015), 0.9], [p(0.066, 0.76), p(0.092, 0.92), p(0.070, 1.06), 0.034, wing, 0.8]] as const) put({ ...sweep(a, k, b), x: k[0], y: k[1], wid: wid * w, brush: Mark.touch, c, c2: shade(c, 0.04), alpha: al, dry: 0.3, height: 0.9 })
      for (const [ox, l, a] of [[-0.046, 0.060, 0.85], [0.040, 0.044, 0.7]] as const) put({ x: nx + sun * ox * w, y: ny + h * 0.030, len: l * w, wid: h * 0.020, ang: sun * ox * 4, bend: -0.5 * sun * Math.sign(ox), brush: Mark.comma, c: to(mix(deep, role('lip'), w > 180 ? 0.78 : 0.35), (w > 180 ? 0.46 : 0.36) - down), alpha: a, dry: 0.3, height: 0.6 })
    }
    const kept = (f: Fill) => (gone.has(f) ? [] : [tone.get(f) ?? f]), shut = sockets.map(boxOf).filter((r) => !done.some((e) => holds(r, ...e))) // an eye without an iris is closed: its lid is all there is
    const lids = lines.filter((l) => { const m = (l.pts.length >> 2) * 2; return !mine(l) && l.object === i && l.role !== 'contour' && l.pts.length > 5 && shut.some((r) => holds(r, l.pts[m]!, l.pts[m + 1]!)) })
    for (const l of lids) trace(l, shade(deep, 0.02), Math.max(l.width * 1.4, h * 0.020), 4)
    fills = fills.flatMap(kept); over = over.flatMap(kept)
    lines = lines.flatMap((l) => { const m = (l.pts.length >> 2) * 2, x = l.pts[m]!, y = l.pts[m + 1]!; return smile.includes(l) ? [] : mine(l) || l.object !== i || l.role === 'contour' || !holds(b, x, y) ? [l] : lost.some((r) => holds(r, x, y)) || lids.includes(l) || lipBox.some(([x0, y0, x1, y1]) => holds([x0 - w * 0.05, y0 - h * 0.05, x1 + w * 0.05, y1 + h * 0.05], x, y)) || holds([nose[0] - w * 0.17, ey, nose[0] + w * 0.17, nose[1] + h * 0.08], x, y) || y < ey - h * 0.16 ? [] /* laid by hand already; and nobody draws a parting with a pen */ : [{ ...l, color: mix(shade(l.color, day ? -0.10 : 0), deep, 0.35) }] })
    return [cx, cy, w / 2, h / 2, ...eyes[0]!, ...eyes[1]!, ...mouth, ...nose]
  }
  /** big faces for the brush: middle and half sizes, both eyes, mouth, tip of the nose; or eight numbers for an eye alone */
  const faces: number[] = []
  const heads: { b: Four; object: number }[] = []
  scene.objects.forEach((o, i) => {
    if (loneEye(scene)) { // the tear says on which side the nose is; the planes around it are in hand.ts
      const own = fills.filter((f) => f.object === i && f.mat === Material.object), white = own[0] && boxOf(own[0]), tear = own.find((f) => chroma(f.color) > 0.07 && Math.abs(hue(f.color) - 26) < 22 && boxOf(f)[2] - boxOf(f)[0] < 0.3 * o.box.w)
      if (white) faces.push((white[0] + white[2]) / 2, (white[1] + white[3]) / 2, (white[2] - white[0]) / 2, (white[3] - white[1]) / 2, tear && middle(tear)[0] < (white[0] + white[2]) / 2 ? -1 : 1, 0, 0, 0)
    }
    if (!HUMAN.has(o.kind)) return
    const face = (f: Fill) => f.object === i && f.mat === Material.skin && (f.detail ?? 0) <= 0.55 && f.flow?.mode === 'contour', all = [...fills, ...over].filter(face).map(boxOf).sort((a, b) => (b[2] - b[0]) * (b[3] - b[1]) - (a[2] - a[0]) * (a[3] - a[1])), b = all[0]
    if (!b) return
    const w = b[2] - b[0], h = b[3] - b[1], size = Math.max(w, h)
    if (size >= HINT) { faces.push(...portrait(i, b)); return }
    heads.push({ b, object: i })
    // planes, features, the light on a forehead: all that goes; what stays is one patch of rose and tan, darker than the sky behind it (his boy of 1875: L 0.60 against 0.78)
    const cx = (b[0] + b[2]) / 2, cy = (b[1] + b[3]) / 2, side = scene.key[0] >= 0 ? 1 : -1, up = Math.PI / 2, air = airOf(o.box.y + o.box.h), low = mode === 'haystack' && scene.night < 0.5 ? 1 : 0 /* bare skin against a burning sky is darker than the sky, and half in shade */, room_ = scene.mood === 'portrait' && size > SPECK * 1.4 /* no sky behind it that it had to be darker than */, fog = mode === 'sunrise' && scene.night < 0.5 ? 1 : 0, tan = mix(shade(mix(shade(role('skin'), room_ ? -0.015 : -0.055 + 0.165 * fog), role('lip'), room_ ? 0.10 : 0.17 + 0.05 * fog), -0.015 * low), role('shadow'), (room_ ? 0.12 : 0.05) * low), green = hue(role('shadow')) > 120 && hue(role('shadow')) < 230 ? 0.42 : 0 /* the shadows of the harbour are teal: down a cheek that would be a tear */, shadeOf = air(mix(mix(role('skinShade'), role('shadow'), 0.40 - 0.16 * low), tan, Math.max(green, 0.25 * low))), plum = air(mix(mix(role('shadow'), role('skinShade'), 0.36), tan, green * 0.7)), rose = air(role('lip')), own = air(tan)
    const near = size > SPECK * 1.4, limbs_ = o.kind === 'figure', hat = [...fills, ...over].filter((f) => f.object === i && f.mat === Material.cloth && (f.detail ?? 0) >= 0.88).map(boxOf).filter((q) => q[3] < cy + h * 0.1 && q[1] < b[1] + 0.35 * h && q[2] - q[0] > 0.7 * w).sort((p, q) => q[2] - q[0] - p[2] + p[0])[0], tiny = limbs_ && size < SPECK * 0.8 && !hat /* a head goes into its hat, not over it */, flatly = (f: Fill): Fill[] => (limbs_ && f.object === i && f.mat === Material.skin && !holds(b, ...middle(f)) ? [{ ...f, color: mix(f.color, tan, 0.75), ...(f.color2 ? { color2: mix(f.color2, tan, 0.75) } : {}) }] : face(f) && boxOf(f)[3] > b[1] ? tiny ? [] : [{ ...f, color: tan, color2: mix(tan, role('shadow'), 0.16), bulge: 0.14 }] : f.object === i && f.mat === Material.skin && (f.detail ?? 0) > 0.55 && (f.detail ?? 0) < 0.7 && holds(b, ...middle(f)) ? [] : [f])
    const inside = [...fills, ...over].filter((f) => f.object === i && f.glow !== HAIR && (f.mat === Material.skin || f.mat === Material.object) && (f.detail ?? 0) >= 0.7 && holds(b, ...middle(f)))
    fills = fills.filter((f) => !inside.includes(f)).flatMap(flatly); over = over.filter((f) => !inside.includes(f)).flatMap(flatly)
    t.from(scene.seed + Math.round(cx) * 31 + Math.round(cy) * 7)
    const all2 = [...fills, ...over], long = all2.some((f) => f.object === i && f.glow === HAIR && boxOf(f)[3] > b[3] + h * 0.3)
    if (limbs_) { limbs(i, all2, t, scene.key, tan, role('shadow'), air, mode, scene.night); throat(i, b, all2, t, own, shadeOf, near ? side : 0, side, (c) => air(scale(c, mode, scene.night))); if (size < SPECK * 1.3 && !long) { fills = fills.filter((f) => !isNeck(f, i)); over = over.filter((f) => !isNeck(f, i)) } }
    const seen = Math.max(0, Math.min(1, (size - SPECK * 0.6) / (SPECK * 0.5)))
    if (tiny) t.put({ x: cx, y: cy, len: w * 1.02, wid: h * 1.02, ang: 0, brush: Mark.disc, c: mix(own, shadeOf, 0.22), c2: own, dry: 0.34, height: 0.5 }) // the brush of hand.ts is wider than such a head
    if (size >= SPECK * 0.55 && size < SPECK * 1.3) { // the jaw: long hair hangs behind it. On a larger head one touch would be a plaster
      t.put({ x: cx, y: cy + h * (tiny ? 0.16 : 0.20), len: w * (tiny ? 0.76 : 0.84), wid: h * (tiny ? 0.40 : 0.50), ang: 0.05 * side, brush: Mark.touch, c: mix(own, shadeOf, 0.12), c2: mix(own, rose, 0.2), dry: 0.2, height: 0.7 })
    }
    if (!tiny) for (const s of [-1, 1]) t.put({ x: cx + s * w * 0.29, y: cy + h * 0.29, ...sweep([cx + s * w * 0.41, cy + h * 0.02], [cx + s * w * 0.33, cy + h * 0.31], [cx + s * w * 0.02, cy + h * 0.43]), wid: w * 0.26, brush: Mark.touch, c: mix(own, shadeOf, s === side ? 0.10 : 0.30), c2: mix(own, shadeOf, 0.2), dry: 0.05, height: 0.5 }) // round the jaw
    if (!tiny) for (const s of [-1, 1]) t.put({ x: cx + s * w * 0.28, y: cy + h * 0.05, len: h * 0.66, wid: w * 0.38, ang: up + s * 0.16, bend: s * 0.4, brush: Mark.touch, c: mix(own, shadeOf, s === side ? 0.04 : 0.20), c2: mix(own, rose, 0.15), dry: 0.05, height: 0.5 }) // no sky between cheek and hair
    if (!hat) t.put({ x: cx + side * w * 0.10, y: cy - h * 0.20, len: w * 0.58, wid: h * 0.18, ang: 0.08 * side, brush: Mark.touch, c: mix(own, air(role('skin')), 0.75), alpha: 0.7, dry: 0.5, height: 0.9 })
    t.put({ x: cx - side * w * 0.27, y: cy + h * 0.12, len: h * 0.56, wid: w * (near ? 0.30 : 0.22), ang: up + side * 0.18, bend: side * 0.5, brush: Mark.scrub, c: mix(shadeOf, own, 0.55 * seen), c2: mix(shadeOf, own, 0.4 + 0.35 * seen), alpha: 0.66 - 0.16 * seen, dry: near ? 0.4 : 0.55, height: 0.5 }) // seen near, streaks of violet down a cheek would be a scar
    t.put({ x: cx + side * w * 0.22, y: cy + h * 0.14, len: h * 0.26, wid: w * 0.20, ang: up - side * 0.3, brush: Mark.touch, c: mix(own, rose, 0.42), alpha: 0.6, dry: 0.5, height: 0.9 })
    if (low || fog) for (const [u, v, l] of [[0.40, -0.10, 0.46], [0.36, 0.20, 0.34]] as const) t.put({ x: cx + side * w * u, y: cy + h * v, len: h * l, wid: Math.max(3, w * 0.11), ang: up + side * (v * 1.5), bend: -side * 0.35, brush: Mark.comma, c: air(mix(role('skin'), role('sun'), low ? 0.32 : 0.28)), alpha: 0.7, dry: 0.42, height: 1.1 })
    // where the visitor has put eyes and mouth in the head that was drawn, and how wide and how bent
    const drawn = marks(scene, o, b)
    const smile = ({ x, y, w: wide, sag }: Lips) => {
      const red = mix(role('lip'), role('skinShade'), 0.30), line = shade(mix(role('lip'), role('hair'), 0.32), -0.05) /* brown in it, not violet: that was lipstick */, lip = (u: number, dy: number, bow: number, wid: number, c: RGB, dry: number) => { // along its curve in four short touches, thin at the corners: one touch has two straight pieces, and bent that far it is a V
        const l = wide * u / 2, at = (v: number) => [x + l * v, y + dy + bow * (0.5 - v * v)] as const
        for (const v of [-0.66, 0.66, -0.24, 0.24]) { const k = at(v); t.put({ ...sweep(at(v - 0.36), k, at(v + 0.36)), x: k[0], y: k[1], wid: wid * (Math.abs(v) > 0.5 ? 0.72 : 1), brush: Mark.touch, c: air(c), dry, height: 0.8 }) }
      }
      const open = sag > wide * 0.16, thick = Math.max(2.4, h * 0.040)
      if (open) { lip(0.86, sag * 0.02, sag * 0.8, Math.max(thick, sag * 0.8), red, 0.15); if (size > SPECK) lip(0.66, -sag * 0.10, sag * 0.55, Math.max(2.4, sag * 0.34), mix(role('cloud'), role('skin'), 0.35), 0.2) } // it shows its teeth
      lip(1, open ? -sag * 0.32 : 0, open ? sag * 0.45 : sag, thick, line, 0.25)
      if (open) lip(0.92, sag * 0.22, sag * 1.0, thick, line, 0.3); else lip(0.7, thick * 0.9, sag * 0.8, thick, red, 0.35)
    }
    if (size >= SPECK * 0.55) { // two plum smudges in the hollows of the eyes; nothing else, no dot and no lid
      const eyes: (readonly [number, number])[] = []
      for (const f of inside) if (f.flow?.mode === 'swirl') { const m = middle(f); if (!eyes.some((e) => Math.hypot(e[0] - m[0], e[1] - m[1]) < size * 0.12)) eyes.push(m) }
      if (drawn.eyes) eyes.splice(0, eyes.length, ...drawn.eyes)
      if (eyes.length < 2) eyes.splice(0, eyes.length, [cx - w * 0.17 - side * w * 0.03, cy - h * 0.04], [cx + w * 0.19 - side * w * 0.03, cy - h * 0.03])
      for (const [x, y] of eyes.slice(0, 2)) { t.put({ x, y: y - h * 0.01, len: size * 0.24, wid: size * 0.13, ang: 0.08 * side, bend: 0.25, brush: Mark.scrub, c: fog ? mix(plum, own, 0.45) : plum, c2: mix(plum, shadeOf, 0.5), alpha: 0.75, dry: 0.45, height: 0.5 }); t.put({ x: x + side * size * 0.01, y: y + size * 0.008, len: size * 0.17, wid: size * 0.085, ang: 0.04, bend: 0.3, brush: Mark.comma, c: fog ? mix(plum, own, 0.35) : shade(plum, -0.05), alpha: fog ? 0.5 : 0.7, dry: 0.45, height: 0.6 }) }
      if (!near && seen > 0.3) { const k = air(mix(role('shadow'), role('hair'), 0.55)), ink = shade(k, (scene.night < 0.5 ? 0.33 : 0.25) - lightness(k)); for (const [x, y] of eyes.slice(0, 2)) for (const [dy, l, f, b] of [[-0.018, 0.15, 0.034, 0.7], [0.012, 0.088, 0.078, 0]] as const) t.put({ x, y: y + size * dy, len: size * l, wid: size * f, ang: 0.03, bend: b, brush: b ? Mark.comma : Mark.touch, c: ink, alpha: 0.9 * seen, dry: 0.25, height: 0.7 }) } // violet alone is a hollow; it takes something darker in it to look out
      if (near) { // a head as large as a hand's breadth looks back: a brow, a dark slit under it, a glint; the shade beside and below the nose
        const k = air(mix(role('shadow'), role('hair'), 0.55)), ink = shade(k, (scene.night < 0.5 ? 0.31 : 0.24) - lightness(k)), brow = mix(ink, air(role('hair')), 0.5)
        for (const [x, y] of eyes.slice(0, 2)) {
          const out = x < cx ? -1 : 1
          t.put({ x: x + out * size * 0.012, y: y - size * 0.088, len: size * 0.20, wid: size * 0.040, ang: out * 0.10, bend: 0.35, brush: Mark.comma, c: brow, alpha: 0.75, dry: 0.45, height: 0.7 })
          t.put({ x, y: y + size * 0.050, len: size * 0.16, wid: size * 0.036, ang: 0.02, bend: -0.35, brush: Mark.touch, c: mix(own, air(role('skin')), 0.8), alpha: 0.55, dry: 0.5, height: 0.8 })
          for (const [dy, l, f, b] of [[-0.020, 0.165, 0.030, 0.8], [0.008, 0.080, 0.070, 0]] as const) t.put({ x, y: y + size * dy, len: size * l, wid: size * f, ang: 0.02, bend: b, brush: b ? Mark.comma : Mark.touch, c: ink, alpha: 0.94, dry: 0.2, height: 0.8 }) // the lid, and under it the round of the eye; one long touch was a bar
          t.put({ x: x + side * size * 0.016, y: y - size * 0.004, len: size * 0.026, wid: size * 0.020, ang: 0.4, brush: Mark.touch, c: air(mix(role('cloud'), role('skyLow'), 0.4)), alpha: 0.8, dry: 0.2, height: 1 })
        }
        t.put({ x: cx - side * w * 0.055, y: cy + h * 0.035, len: h * 0.20, wid: w * 0.050, ang: up + side * 0.10, brush: Mark.comma, c: shadeOf, alpha: 0.6, dry: 0.5, height: 0.6 })
        t.put({ x: cx - side * w * 0.01, y: cy + h * 0.150, len: w * 0.15, wid: h * 0.034, ang: 0.03, bend: -0.4, brush: Mark.comma, c: mix(shadeOf, plum, 0.55), alpha: 0.8, dry: 0.35, height: 0.7 })
      }
      if (size > SPECK) t.put({ x: cx + side * w * 0.03, y: cy + h * 0.08, len: h * 0.17, wid: w * 0.09, ang: up, brush: Mark.touch, c: air(mix(role('skin'), role('fruit'), 0.25)), alpha: 0.7, dry: 0.5, height: 1 })
    }
    const tone = (c: RGB) => air(low ? dusk(c, role('shadow')) : scene.night < 0.5 ? shade(c, Math.min(0, 0.62 - lightness(c)) * 0.8) : c) /* white hair on a white cloud would be gone */, hair = all2.filter((f) => f.object === i && f.glow === HAIR), beard = hair.filter((f) => boxOf(f)[1] > cy - h * 0.25 && (boxOf(f)[1] + boxOf(f)[3]) / 2 > cy), cap = hair.filter((f) => !beard.includes(f) && boxOf(f)[3] < b[1] + h * 0.85)
    for (const f of beard) mass(f, t, side, tone, 'beard')
    if (drawn.mouth) smile(drawn.mouth)
    // one red touch for the mouth
    else if (near) for (const [y, l, f, b, c] of [[0.252, 0.30, 0.044, 0.45, mix(role('lip'), role('shadow'), 0.40)], [0.292, 0.21, 0.046, -0.4, mix(role('lip'), role('skin'), 0.30)]] as const) t.put({ x: cx + side * w * 0.02, y: cy + h * y, len: w * l, wid: h * f, ang: 0.03, bend: b, brush: Mark.comma, c: air(c), alpha: 0.88, dry: 0.35, height: 0.9 })
    else t.put({ x: cx + side * w * 0.02, y: cy + h * 0.27, len: w * 0.29, wid: h * 0.10, ang: 0.05, bend: 0.12, brush: Mark.touch, c: air(mix(role('lip'), role('shadow'), 0.14)), alpha: 0.85, dry: 0.4, height: 0.9 })
    const most = cap.map((f) => ({ f, b: boxOf(f) })).sort((p, q) => (q.b[2] - q.b[0]) * (q.b[3] - q.b[1]) - (p.b[2] - p.b[0]) * (p.b[3] - p.b[1]))[0]
    if (most && !hat) { mass(most.f, t, side, tone, size < SPECK ? 'all' : 'temples'); if (size < SPECK) { fills = fills.filter((f) => !cap.includes(f)); over = over.filter((f) => !cap.includes(f)) } }
  })
  // a cream hat on a cream cloud would be gone: he gives it the yellow of straw and a dark underside
  const hats = [...fills, ...over].filter((f) => f.mat === Material.cloth && f.object !== undefined && (f.detail ?? 0) >= 0.88 && lightness(f.color) > 0.80 && heads.some((h) => { const [x0, y0, x1, y1] = boxOf(f); return h.object === f.object && y1 < (h.b[1] + h.b[3]) / 2 && y0 < h.b[1] + 0.35 * (h.b[3] - h.b[1]) && x1 - x0 > 0.7 * (h.b[2] - h.b[0]) }))
  if (hats.length) {
    const straw = (f: Fill): Fill => (hats.includes(f) ? { ...f, color: mix(shade(f.color, -0.05), role('pollen'), 0.30), ...(f.color2 ? { color2: mix(shade(f.color2, -0.10), role('shadow'), 0.22) } : {}) } : f), wide = new Map<number, Four>()
    for (const f of hats) { const b = boxOf(f), w = wide.get(f.object!); if (!w || b[2] - b[0] > w[2] - w[0]) wide.set(f.object!, b) }
    fills = fills.map(straw); over = over.map(straw)
    for (const [i, [x0, , x1, y1]] of wide) { const o = scene.objects[i]!, c = airOf(o.box.y + o.box.h)(mix(role('shadow'), role('hair'), 0.45)), w = x1 - x0; t.from(scene.seed + 977 + i); for (const [u, l] of [[-0.24, 0.42], [0.02, 0.5], [0.27, 0.36]] as const) t.put({ x: (x0 + x1) / 2 + u * w, y: y1 - w * 0.015 + Math.abs(u) * w * 0.05, len: w * l, wid: w * 0.085, ang: u * -0.3, bend: 0.12, brush: Mark.touch, c, alpha: 0.85, dry: 0.4, height: 0.8 }) }
  }
  // hairs drawn one by one over brushed hair, and lids and brows on a head that small, are lines too many
  const wigs = [...fills, ...over].filter((f) => f.glow === HAIR)
  lines = lines.filter((l) => {
    if (mine(l) || l.object === undefined) return true
    const m = (l.pts.length >> 2) * 2, x = l.pts[m]!, y = l.pts[m + 1]!
    if (l.role === 'contour') return !heads.some((h) => h.object === l.object && (y < h.b[3] - 4 || (h.b[2] - h.b[0] < SPECK * 0.8 && holds([h.b[0] - 5, h.b[1] - 5, h.b[2] + 5, h.b[3] + 5], x, y)))) // the edge of a head is where two colours meet
    return !heads.some((h) => h.object === l.object && holds(h.b, x, y)) && !wigs.some((f) => f.object === l.object && f.paths.some((p) => within(p, x, y)))
  })
  return { fills, over, lines, faces: faces.slice(0, 48) }
}
