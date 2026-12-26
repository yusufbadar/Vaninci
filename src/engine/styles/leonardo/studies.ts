/**
 * A sheet of studies: many separate things of about one size, in rows, with nothing that holds them together. He filled
 * such sheets himself (Washington 1980.63.1): every thing stands on its own bit of shadow, and there is no land, no
 * water and no sky round them.
 */
import type { Box, Fill, Kind, Scene } from '../../types.ts'
import { blend, type Glaze, type Lab } from './glaze.ts'
import { clamp, drift, hash, lerp, trace, unit } from './hand.ts'
import { compass, rule } from './nature.ts'
import { GALL, type Ink, Mask } from './quill.ts'

/** A box drawn round somebody, however small: a picture in its frame. */
export interface Picture { i: number; x: number; y: number; w: number; h: number; /** middle and half sizes of the head in it */ head: [number, number, number, number]; /** the objects drawn inside */ inner: Set<number>; seed: number }
export interface Studies { pictures: Picture[]; /** the separate things */ things: Box[] }

const AIR = new Set<Kind>(['sun', 'moon', 'star', 'cloud', 'bird', 'rain', 'rainbow'])
const joined = (a: Box, b: Box): Box => { const x = Math.min(a.x, b.x), y = Math.min(a.y, b.y); return { x, y, w: Math.max(a.x + a.w, b.x + b.w) - x, h: Math.max(a.y + a.h, b.y + b.h) - y } }
const near = (a: Box, b: Box, by: number) => a.x < b.x + b.w + by && b.x < a.x + a.w + by && a.y < b.y + b.h + by && b.y < a.y + a.h + by

const known = new WeakMap<Scene['objects'], Studies | null>()
export function studiesOf(scene: Scene): Studies | null {
  let s = known.get(scene.objects); if (s === undefined) known.set(scene.objects, (s = find(scene))); return s
}
function find(scene: Scene): Studies | null {
  if (scene.imagination <= 0.02 || scene.objects.length < 8 || scene.objects.length > 400) return null
  // where the visitor drew, not where the builders would put it
  const drawn = scene.objects.map((o) => o.strokes.map((k) => scene.strokes[k]!.box).reduce<Box | null>((a, b) => (a ? joined(a, b) : b), null))
  // stroke by stroke, because a word such as "water" may gather lines from all over the board
  let all: Box[] = []; for (const o of scene.objects) if (!AIR.has(o.kind)) for (const j of o.strokes) { let b = scene.strokes[j]!.box; for (let k = all.length - 1; k >= 0; k--) if (near(all[k]!, b, 10)) { b = joined(all[k]!, b); all.splice(k, 1); k = all.length } all.push(b) }
  all = all.filter((b) => Math.max(b.w, b.h) > 26); if (all.length < 8) return null
  const size = all.map((b) => Math.max(b.w, b.h)).sort((a, b) => a - b), mid = size[size.length >> 1]!, like = all.filter((b) => { const m = Math.max(b.w, b.h); return m > 0.4 * mid && m < 2.2 * mid })
  if (mid > 330 || like.length < 8 || size.at(-1)! > 3.2 * mid) return null
  // things in a landscape share a ground: here their feet stand at three heights at least, each of them with several
  const feet = like.map((b) => b.y + b.h).sort((a, b) => a - b), rows: number[] = []; let from = feet[0]!, n = 0
  for (const [k, y] of feet.entries()) { if (k && y - feet[k - 1]! > 0.42 * mid) { rows.push(n); n = 0; from = y } n++ } if (n) rows.push(n)
  if (rows.length < 3 && !(rows.length === 2 && rows.every((q) => q > 3)) || feet.at(-1)! - feet[0]! < 220 || from < 300) return null
  const kinds = new Set(scene.objects.filter((o) => !AIR.has(o.kind)).map((o) => o.kind)), nameless = scene.objects.filter((o) => o.kind === 'form' || o.kind === 'line' || o.kind === 'mass').length
  if (kinds.size < 4 && nameless < 0.5 * scene.objects.length) return null
  return { things: all, pictures: picturesOf(scene, drawn) }
}

function picturesOf(scene: Scene, drawn: readonly (Box | null)[]): Picture[] {
  return scene.objects.flatMap((o, i): Picture[] => {
    const b = drawn[i]; if (!b || (o.kind !== 'form' && o.kind !== 'mass') || !o.outline || Math.min(b.w, b.h) < 34 || Math.max(b.w, b.h) > 1.8 * Math.min(b.w, b.h)) return []
    const p = o.outline, n = p.length; let area = 0; for (let k = 0; k < n; k += 2) area += p[k]! * p[(k + 3) % n]! - p[(k + 2) % n]! * p[k + 1]!
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (let k = 0; k < n; k += 2) { x0 = Math.min(x0, p[k]!); x1 = Math.max(x1, p[k]!); y0 = Math.min(y0, p[k + 1]!); y1 = Math.max(y1, p[k + 1]!) }
    if (Math.abs(area) / 2 < 0.76 * (x1 - x0) * (y1 - y0)) return []
    // where its sides run, whatever end of a line sticks out at a corner
    const side = (e: 0 | 1, low: boolean, a: number, z: number) => { const c = (a + z) / 2, [m0, m1] = e ? [x0, x1] : [y0, y1], v: number[] = []; for (let k = 0; k < n; k += 2) { const q = p[k + e]!, o = p[k + 1 - e]!; if (q < c === low && o > lerp(m0!, m1!, 0.2) && o < lerp(m0!, m1!, 0.8)) v.push(q) } v.sort((s, t) => s - t); return v.length ? v[v.length >> 1]! : low ? a : z }
    ;[x0, x1, y0, y1] = [side(0, true, x0, x1), side(0, false, x0, x1), side(1, true, y0, y1), side(1, false, y0, y1)]; const w = x1 - x0, h = y1 - y0
    const held = (q: Box) => q.x > x0 - 2 && q.y > y0 - 2 && q.x + q.w < x1 + 2 && q.y + q.h < y1 + 2 && q.w < 0.9 * w, inner = new Set(scene.objects.flatMap((_, k) => (k !== i && drawn[k] && held(drawn[k]!) ? [k] : [])))
    // a head is a ring in the middle of it, with something under it
    const strokes = [i, ...inner].flatMap((k) => scene.objects[k]!.strokes.map((s) => scene.strokes[s]!)).filter((s) => held(s.box))
    const rings = strokes.filter((s) => { const q = s.box, t = s.pts, m = t.length; return q.w > 0.12 * w && q.w < 0.6 * w && q.h > 0.12 * h && q.h < 0.62 * h && q.w < 1.7 * q.h && q.h < 2 * q.w && Math.hypot(t[0]! - t[m - 2]!, t[1]! - t[m - 1]!) < 0.55 * Math.max(q.w, q.h) && Math.abs(q.x + q.w / 2 - x0 - w / 2) < 0.24 * w && q.y + q.h / 2 < y0 + 0.62 * h }), r = rings.sort((a, c) => c.box.w * c.box.h - a.box.w * a.box.h)[0]
    if (!r || !strokes.some((s) => s !== r && s.box.y + s.box.h > r.box.y + r.box.h + 2)) return []
    return [{ i, x: x0, y: y0, w, h, head: [r.box.x + r.box.w / 2, r.box.y + r.box.h / 2, r.box.w / 2, r.box.h / 2], inner, seed: hash(x0 / 9, y0 / 9, 57) }]
  })
}

/** On such a sheet nothing spreads beyond the place where it was drawn: no lake under a wave, no hill behind a line. */
export const strays = (scene: Scene, f: Fill, b: Box) => { if (f.object === undefined) return true; const o = scene.objects[f.object]!.strokes.map((k) => scene.strokes[k]!.box).reduce<Box | null>((a, q) => (a ? joined(a, q) : q), null); return !!o && b.w * b.h > 2.6 * (o.w + 30) * (o.h + 30) }

/** A half figure before a far country, no bigger than a playing card, in a gilded frame. */
export function hangPicture(z: Glaze, q: Picture, lx: number, ly: number, dark: Lab, skin: Lab, mask = -1) {
  const { x, y, w, h, seed } = q, cx = x + w / 2, y1 = y + h, rx = clamp(q.head[2], 0.11 * w, 0.17 * w), ry = rx * 1.34, hx = clamp(q.head[0], x + 0.36 * w, x + 0.64 * w), hy = clamp(q.head[1], y + 0.28 * h, y + 0.42 * h), u = (n: number) => unit(seed, n)
  const band = (a: number, b: number, c: Lab, veil: number[]) => z.line([cx, lerp(y, y1, a), cx, lerp(y, y1, b)], w / 2, [1, 1], c, 0.98, veil, 0.03, mask, 3)
  const t = clamp(Math.min(w, h) * 0.13, 4, 16); z.dab(cx - lx * t, y + h / 2 - ly * t * 1.4, w / 2 + t * 1.8, h / 2 + t * 1.9, 0, dark, 0.7, 0.35, 300)
  band(0, 1, [0.30, 0.016, 0.050], [1, 1]); band(0, 0.62, [0.66, -0.012, 0.056], [1, 1, 1, 0.2]); band(0.26, 0.62, [0.50, -0.030, -0.022], [0, 0.8, 1, 0.1])
  // mountains, thinner the farther away, and a path
  for (let i = 0; i < 9; i++) { const X = lerp(x + 0.06 * w, x + 0.94 * w, (i + 0.5) / 9), H = h * lerp(0.06, 0.17, u(i + 5)); z.line([X, y + 0.46 * h - H, X + (u(i + 20) - 0.5) * 0.04 * w, y + 0.52 * h], w * 0.055, [0.1, 1], [0.44, -0.024, -0.030], 0.55, [0.6, 1], 0.7, mask, 2) }
  z.line([x + 0.1 * w, y + 0.74 * h, x + 0.22 * w, y + 0.66 * h, x + 0.12 * w, y + 0.58 * h, x + 0.2 * w, y + 0.52 * h], w * 0.015, [1.3, 1, 0.6, 0.3], [0.60, 0.020, 0.070], 0.6, [1, 0.6], 0.7, mask, 2)
  const hair: Lab = [0.17, 0.016, 0.028], gown: Lab = u(1) < 0.5 ? [0.20, -0.012, 0.022] : [0.27, 0.060, 0.034], rim = blend([skin[0] * 0.5, skin[1] * 1.2, skin[2] * 0.9], dark, 0.2), lit: Lab = [Math.min(0.9, skin[0] + 0.08), skin[1] * 0.8, skin[2]]
  z.line([hx, hy + ry * 0.9, lerp(hx, cx, 0.5), hy + ry * 1.7, cx, y1 - h * 0.15, cx, y1], w * 0.36, [0.30, 0.82, 1, 1.05], gown, 0.98, [1, 1], 0.12, mask, 2)
  z.line([hx, hy - ry * 0.55, hx, hy + ry * 1.75], rx * 1.36, [0.95, 1.05, 1.02, 0.8], hair, 0.98, [1, 1, 0.9], 0.3, mask, 2); z.dab(hx, hy - ry * 0.45, rx * 1.3, ry * 0.92, 0, hair, 0.98, 0.25, mask)
  z.line([hx, hy + ry * 0.6, hx, hy + ry * 1.75], rx * 0.62, [0.8, 0.85, 1.5], blend(skin, rim, 0.25), 0.97, [1, 1, 0.8], 0.4, mask, 2)
  z.dab(hx, hy, rx * 0.98, ry, 0, blend(skin, rim, 0.30), 0.98, 0.25, mask); z.dab(hx + lx * rx * 0.10, hy + ly * ry * 0.06, rx * 0.90, ry * 0.94, 0, lit, 0.95, 0.55, mask)
  for (const e of [-1, 1]) { z.dab(hx + e * rx * 0.40, hy - ry * 0.10, rx * 0.24, ry * 0.075, 0, rim, 0.55, 0.8, mask); z.dab(hx + e * rx * 0.40, hy - ry * 0.09, rx * 0.10, ry * 0.05, 0, dark, 0.9, 0.6, mask) }
  z.line([hx + rx * 0.10, hy - ry * 0.12, hx + rx * 0.16, hy + ry * 0.26, hx - rx * 0.06, hy + ry * 0.30], rx * 0.06, [0.4, 1, 0.8], rim, 0.55, [0.3, 1, 0.8], 0.9, mask, 1.5); z.line([hx - rx * 0.30, hy + ry * 0.52, hx, hy + ry * 0.56, hx + rx * 0.32, hy + ry * 0.50], rx * 0.065, [0.4, 1, 0.3], [0.44, 0.07, 0.04], 0.8, [0.5, 1, 0.5], 0.7, mask, 1.5)
  z.line([cx + w * 0.18, y1 - h * 0.10, cx, y1 - h * 0.13, cx - w * 0.16, y1 - h * 0.09], h * 0.040, [0.7, 1, 0.7], blend(skin, rim, 0.25), 0.95, [1, 1], 0.4, mask, 2)
  // the frame: four mitred bars, a bright bead on the edges that face the light
  const gold: Lab = [0.52, 0.026, 0.092], bright: Lab = [0.84, 0.004, 0.110]
  for (const [ax, ay, bx, by, nx, ny] of [[x - t, y - t / 2, x + w + t, y - t / 2, 0, -1], [x - t, y1 + t / 2, x + w + t, y1 + t / 2, 0, 1], [x - t / 2, y, x - t / 2, y1, -1, 0], [x + w + t / 2, y, x + w + t / 2, y1, 1, 0]] as const) {
    const to = nx * lx + ny * ly, at = (o: number) => [ax + nx * t * o, ay + ny * t * o, (ax + bx) / 2 + nx * t * o, (ay + by) / 2 + ny * t * o, bx + nx * t * o, by + ny * t * o]
    z.line(at(0), t / 2, [1, 1], [gold[0] + 0.12 * to, gold[1], gold[2]], 0.98, [1, 1], 0.08, mask, 3); z.line(at(0.12), t * 0.13, [1, 1], blend(gold, dark, 0.62), 0.8, [1, 1], 0.5, mask, 3); z.line(at(-0.40), t * 0.08, [1, 1], to > 0 ? dark : bright, 0.7, [0.8, 1, 0.7, 1, 0.8], 0.5, mask, 3); z.line(at(0.40), t * 0.08, [1, 1], to > 0 ? bright : blend(gold, dark, 0.7), 0.85, [1, 0.7, 1, 0.8, 1], 0.5, mask, 3)
  }
  for (const [X, Y, a, b] of [[x, y, -1, -1], [x + w, y, 1, -1], [x, y1, -1, 1], [x + w, y1, 1, 1]] as const) z.line([X, Y, X + a * t, Y + b * t], t * 0.05, [1, 1], dark, 0.7, [1, 1], 0.6, mask, 2)
}

/** A frame of four mitred bars; however the visitor drew it, a frame is a true rectangle. */
export function mould(ink: Ink, q: { x: number; y: number; w: number; h: number }, t: number, o: { firm: number; load: number; light: readonly [number, number] }) {
  const { x, y, w, h } = q, x1 = x + w, y1 = y + h, seed = hash(x / 9, y / 9), nib = (k: number, load: number, n: number) => ({ w: o.firm * k, load: o.load * load, color: GALL, mask: Mask.all, seed: hash(seed, n) })
  for (const [k, e] of [[0, 0.6], [1, 0.95], [0.72, 0.35]] as const) { const d = t * k; for (const [a, b, c, d_] of [[x - d, y - d, x1 + d, y - d], [x1 + d, y - d, x1 + d, y1 + d], [x1 + d, y1 + d, x - d, y1 + d], [x - d, y1 + d, x - d, y - d]] as const) rule(ink, a, b, c, d_, nib(e, 1.5, a + b * 3 + k * 7), 1.5) }
  for (const [X, Y, a, b] of [[x, y, -1, -1], [x1, y, 1, -1], [x, y1, -1, 1], [x1, y1, 1, 1]] as const) rule(ink, X, Y, X + a * t, Y + b * t, nib(0.4, 1.1, X + Y))
  // the two dark bars of the moulding, and the air behind the head on its shaded side
  for (let i = 1, n = Math.floor(w / 3.4); i < n; i++) rule(ink, x + (w * i) / n, y1 + t * 0.1, x + (w * i) / n - t * 0.3, y1 + t * 0.7, nib(0.34, 0.9, i)); for (let i = 1, n = Math.floor(h / 3.4); i < n; i++) { const X = o.light[0] < 0 ? x1 : x - t; rule(ink, X + t * 0.1, y + (h * i) / n, X + t * 0.7, y + (h * i) / n + t * 0.25, nib(0.34, 0.9, i + 200)) }
}
/** One person in a drawn frame: the moulding, and behind the shoulders the country of his portraits, a few lines of it. */
export function window(ink: Ink, q: { x: number; y: number; w: number; h: number }, o: { firm: number; load: number; light: readonly [number, number]; /** where the head with its hair is */ head: { x: number; y: number; w: number; h: number } | null }) {
  const { x, y, w, h } = q, x1 = x + w, k0 = o.head, free = (X: number, Y: number) => !k0 || Math.hypot((X - k0.x - k0.w / 2) / k0.w / 0.86, (Y - k0.y - k0.h * 0.5) / k0.h / 0.80) > 1, t = clamp(Math.min(w, h) * 0.065, 5, 24), seed = hash(x / 9, y / 9), nib = (k: number, load: number, n: number) => ({ w: o.firm * k, load: o.load * load, color: GALL, mask: Mask.open, seed: hash(seed, n) }), side = o.light[0] < 0 ? 1 : -1
  mould(ink, q, t, o)
  // the wall of the loggia, two far ranges, the water between them and a winding road
  for (const d of [0, 0.018]) rule(ink, x + 2, y + h * (0.74 + d), x1 - 2, y + h * (0.74 + d), nib(d ? 0.4 : 0.6, 1.2, 1 + d * 100))
  for (const [k, base, high] of [[0, 0.40, 0.17], [1, 0.52, 0.10]] as const) { const p: number[] = []; for (let i = 0; i <= 44; i++) { const e = i / 44, m = drift(e * 5 + k * 3, seed + k) * 0.6 + drift(e * 13, seed + k + 9) * 0.28 + drift(e * 31, seed + k + 5) * 0.12; p.push(lerp(x + 2, x1 - 2, e), y + h * (base - high * m)) } const runs: number[][] = [[]]; for (let i = 0; i < p.length; i += 2) if (free(p[i]!, p[i + 1]!)) runs.at(-1)!.push(p[i]!, p[i + 1]!); else if (runs.at(-1)!.length) runs.push([]); for (const r of runs) if (r.length > 5) trace(ink, r, nib(0.42, 1.05, 10 + k), [0.6, 1, 0.7, 1, 0.6], 3, 0.6)
    for (let i = 2; i < 44; i++) if (p[i * 2 + 1]! < p[i * 2 - 1]!) continue; else if (unit(seed, i, k) < 0.62 && free(p[i * 2]!, p[i * 2 + 1]!) && free(p[i * 2]! + 8, p[i * 2 + 1]! + 8)) { const l = h * high * lerp(0.16, 0.42, unit(seed, i, k, 2)); rule(ink, p[i * 2]!, p[i * 2 + 1]! + 1, p[i * 2]! + l * 0.55, p[i * 2 + 1]! + l, nib(0.30, 0.85, 20 + i + k * 50)) } }
  for (let i = 0; i < 9; i++) { const Y = y + h * lerp(0.55, 0.62, unit(seed, i, 3)), X = x + w * unit(seed, i, 4) * 0.86; if (free(X, Y) && free(X + w * 0.1, Y)) rule(ink, X, Y, Math.min(x1 - 2, X + w * lerp(0.05, 0.16, unit(seed, i, 5))), Y, nib(0.30, 0.8, 140 + i)) }
  { const X = side > 0 ? x : x1, p: number[] = [], r: number[] = []; for (let i = 0; i <= 12; i++) { const e = i / 12, c = X + side * w * (0.12 + 0.07 * Math.sin(e * 7) * (1 - 0.4 * e)), g = w * lerp(0.022, 0.007, e); p.push(c - g, y + h * lerp(0.73, 0.57, e)); r.push(c + g, y + h * lerp(0.73, 0.57, e)) } for (const l of [p, r]) trace(ink, l, nib(0.38, 1, 160 + (l === p ? 0 : 1)), [1, 0.4], 3, 0.4) }
  // the air is darker beside the lit cheek's far side
  for (let i = 0, n = Math.round(h / 5.2); i < n; i++) { const Y = y + 4 + ((h * 0.70) * i) / n, a = side > 0 ? x1 - 3 : x + 3, l = w * lerp(0.10, 0.27, unit(seed, i, 6)) * (1 - 0.5 * (i / n)); if (free(a - side * l, Y)) rule(ink, a, Y, a - side * l, Y - 2, nib(0.32, 0.8, 200 + i)) }
}

/** The same with a pen: a moulded frame, the shoulders, a small head between two falls of hair, and strokes behind it. */
export function sketchPicture(ink: Ink, q: Picture, o: { firm: number; load: number; light: readonly [number, number] }) {
  const { x, y, w, h, seed } = q, x1 = x + w, y1 = y + h, t = clamp(Math.min(w, h) * 0.12, 4, 14), nib = (k: number, load: number, n: number) => ({ w: o.firm * k, load: o.load * load, color: GALL, mask: Mask.all, seed: hash(seed, n) }), rx = clamp(q.head[2], 0.11 * w, 0.18 * w), ry = rx * 1.32, hx = clamp(q.head[0], x + 0.34 * w, x + 0.66 * w), hy = clamp(q.head[1], y + 0.28 * h, y + 0.44 * h), at = (u: number, v: number) => [hx + u * rx, hy + v * ry]
  mould(ink, q, t, o)
  for (let i = 0; i < 16; i++) { const Y = lerp(y + 3, y + 0.62 * h, i / 15), side = o.light[0] < 0 ? 1 : -1, a = hx + side * rx * 1.75, b = side > 0 ? x1 - 3 : x + 3; if ((b - a) * side > 4) rule(ink, a, Y, b, Y + 3, nib(0.32, 0.85, i + 400)) }
  trace(ink, [...at(-0.95, 1.35), x + 0.20 * w, y + 0.70 * h, x + 0.10 * w, y1 - 2], nib(0.62, 1.5, 11), [0.5, 1, 0.8], 3); trace(ink, [...at(0.95, 1.35), x + 0.80 * w, y + 0.70 * h, x + 0.90 * w, y1 - 2], nib(0.70, 1.6, 12), [0.5, 1, 0.9], 3); trace(ink, [...at(-0.7, 1.5), ...at(0, 1.95), ...at(0.7, 1.5)], nib(0.45, 1.3, 13), [0.4, 1, 0.4], 3)
  trace(ink, [...at(-0.92, -0.35), ...at(-0.9, 0.3), ...at(-0.45, 0.88), ...at(0, 1.02), ...at(0.5, 0.86), ...at(0.92, 0.25), ...at(0.94, -0.35)], nib(0.52, 1.5, 14), [0.6, 0.9, 1, 1.1, 1, 0.8, 0.6], 2)
  for (const e of [-1, 1]) for (let i = 0; i < 4; i++) trace(ink, [...at(e * 0.05, -1.08 - 0.08 * i), ...at(e * (0.85 + 0.12 * i), -0.62 - 0.05 * i), ...at(e * (1.05 + 0.14 * i), 0.3), ...at(e * (1.0 + 0.2 * i), 1.25 + 0.12 * unit(seed, i, e))], nib(0.42, 1.2, 20 + i * 2 + e), [0.4, 1, 0.8, 0.4], 3)
  for (const e of [-1, 1]) { trace(ink, [...at(e * 0.62, -0.10), ...at(e * 0.40, -0.18), ...at(e * 0.18, -0.08)], nib(0.42, 1.4, 30 + e), [0.5, 1, 0.5], 1.5); compass(ink, at(e * 0.40, 0)[0]!, at(0, -0.06)[1]!, Math.max(0.5, rx * 0.06), nib(0.5, 1.8, 33 + e)) }
  trace(ink, [...at(0.12, -0.1), ...at(0.2, 0.28), ...at(-0.04, 0.32)], nib(0.36, 1.2, 36), [0.4, 1, 0.7], 1.5); trace(ink, [...at(-0.3, 0.55), ...at(0, 0.59), ...at(0.32, 0.52)], nib(0.42, 1.4, 37), [0.5, 1, 0.4], 1.5)
}
