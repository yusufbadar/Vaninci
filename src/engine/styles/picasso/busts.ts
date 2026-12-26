/**
 * People about 1910. A head is a stone worked with a chisel: brow, nose, cheek and chin are plates that meet in dark
 * edges, the eyes are two slanted hollows that do not match, the hair is a few parallel arcs. The visitor's outline,
 * eyes and mouth decide where all of it sits.
 */
import type { RGB, SceneObject } from '../../types.ts'
import { type Poly, band, beside, bounds, between, centre, chance, choose, clamp, crossings, curve, flipped, key, leaf, lerp, oval, scaled, simplify, size, within } from './geom.ts'
import { skullOf } from './beings.ts'
import { cutout, playing } from './cuts.ts'
import { type Shards, halo, tiles } from './shards.ts'
import { type Gaze, hex, mix, shade } from './stage.ts'
import { type Hat, headgear, locksOf, spikes, whoIs, worn, gesture, grin } from './people.ts'
import { loose } from './things.ts'

export type Build = (s: Shards, o: SceneObject, k: number) => void

/** light to dark: cream, sand, raw ochre, grey, shade, near black */
type Tones = [RGB, RGB, RGB, RGB, RGB, RGB]
const FLESH: string[][] = [
  ['#ece3d0', '#d0bb98', '#b08854', '#9b968e', '#5f5850', '#292523'], ['#e6dcc8', '#c6b395', '#a37d53', '#8f8d89', '#53514d', '#252422'],
  ['#efe2c6', '#d5b98e', '#ae7c49', '#9c9287', '#61544a', '#2c2420'], ['#dfd8ca', '#c0b39d', '#9a8463', '#8b8e8b', '#4c5351', '#222627'],
]
const COATS: string[][] = [
  ['#b1afa9', '#898681', '#a58a62', '#716f6a', '#494743', '#252422'], ['#c3b69f', '#9a8d78', '#a67c4b', '#746b5e', '#4b4339', '#28231e'], ['#a9b0a4', '#7f887c', '#a08a5e', '#656c62', '#40463f', '#222622'],
]
const tones = (s: Shards, set: string[], tint: RGB | null, much: number): Tones => set.map((h, i) => { const c = s.dusk(hex(h)); return tint ? mix(c, shade(tint, [0.2, 0.1, 0, -0.03, -0.15, -0.3][i]!), much * (i === 0 ? 0.6 : 1)) : c }) as Tones

interface Head { k: number; out: Poly; eyeL?: number[]; eyeR?: number[]; mouth?: number[]; tint: RGB | null; hair: boolean; hairTint: RGB | null; man?: boolean; long?: boolean }

/** A plate given by its place in the head, trimmed to it. */
type Place = (u: number, v: number) => [number, number]

export function head(s: Shards, h: Head) {
  const { k, out } = h, b = bounds(out), W = b.w, H = b.h, S = Math.min(W, H), e = s.lee, [cream, sand, ochre, grey, dim, dark] = tones(s, choose(k, 1, FLESH), h.tint, 0.55)
  if (S < 8) return
  const eL = h.eyeL ?? [b.cx - W * 0.18, b.y0 + H * 0.41], eR = h.eyeR ?? [b.cx + W * 0.18, b.y0 + H * 0.41], ve = clamp(((eL[1]! + eR[1]!) / 2 - b.y0) / H, 0.2, 0.58), m = h.mouth ?? [b.cx - W * 0.16, b.y0 + H * 0.72, b.cx, b.y0 + H * 0.735, b.cx + W * 0.16, b.y0 + H * 0.72]
  const vm = clamp(((m[1]! + m[3]! * 2 + m[5]!) / 4 - b.y0) / H, ve + 0.18, 0.9), vn = lerp(ve, vm, 0.6), x0 = clamp((eL[0]! + eR[0]!) / 2, b.cx - W * 0.16, b.cx + W * 0.16), lean = between(k, 2, -0.08, 0.08), w = clamp(S * 0.012, 1.8, 5.2), skin = scaled(out, b.cx, b.cy, 1.03)
  const P: Place = (u, v) => [x0 + e * u * W * 0.5 + (v - ve) * lean * W, b.y0 + v * H]
  // a plate, its corners a little off so that no two heads are built alike
  const plate = (n: number, c: RGB, deep: number, lift: number, from: [number, number] | null, ...at: number[]) => {
    const q: Poly = []
    for (let i = 0; i < at.length; i += 2) q.push(...P(at[i]! + between(k, 400 + n * 9 + i, -0.035, 0.035), at[i + 1]! + between(k, 401 + n * 9 + i, -0.016, 0.016)))
    for (const t of within(skin, q)) s.card(t, c, { k: key(k, 20 + n), deep, lift, from: from ? P(...from) : undefined, dir: 0.05 })
  }
  if (S < 62) {
    s.card(out, sand, { k: key(k, 3), deep: 0.22, lift: 0.1 })
    plate(1, dim, 0.12, 0.05, null, 0.1, -0.1, 1.2, -0.1, 1.2, 1.1, 0.2, 1.1)
    if (h.hair) plate(2, h.hairTint ?? dark, 0.05, 0.06, null, -1.2, -0.2, 1.2, -0.2, 1.2, 0.24, -1.2, 0.16)
    for (const [i, q] of [eL, eR].entries()) s.line([q[0]! - S * 0.05, q[1]! + S * 0.02 * i, q[0]! + S * 0.05, q[1]! - S * 0.02], Math.max(2, S * 0.07), dark, { taper: 0.2, swell: 0, dry: 0 })
    s.line(curve(grin(m)), Math.max(1.6, S * 0.05), dark, { taper: 0.4, dry: 0.1 })
    s.contour(out, Math.max(1.6, S * 0.04), key(k, 4), { gaps: 0.3 })
    return
  }
  const big = S > 150, style = h.long ? 3 : h.man === undefined ? Math.floor(chance(k, 5) * 5) : h.man ? Math.floor(chance(k, 5) * 3) : chance(k, 5) < 0.6 ? 3 : 4
  if (h.hair) hairBehind(s, k, style, P, W, H, w, h.hairTint ?? dark, grey)

  /* the block, then its plates */
  s.card(out, mix(grey, dim, 0.35), { k: key(k, 6), deep: 0.2, lift: 0.06, dir: 0.05 })
  plate(3, sand, 0.30, 0.09, [0, ve], -1.1, -0.05, -0.02, -0.05, 0.10, ve - 0.09, -0.46, ve - 0.05, -1.1, ve + 0.02)
  plate(4, mix(grey, ochre, 0.3), 0.34, 0.06, [0.2, ve], -0.02, -0.05, 1.1, -0.05, 1.1, ve + 0.0, 0.62, ve - 0.07, 0.10, ve - 0.09)
  if (big) { plate(5, cream, 0.26, 0.04, [0.0, ve], -0.40, 0.17, -0.06, 0.04, 0.24, 0.16, 0.02, ve - 0.07); plate(21, ochre, 0.24, 0.10, [0.2, 0.1], 0.18, 0.05, 0.52, 0.12, 0.44, ve - 0.09, 0.24, 0.17); plate(22, grey, 0.24, 0.10, [-0.5, 0.3], -0.98, 0.16, -0.62, 0.08, -0.52, ve - 0.08, -0.92, ve - 0.05) }
  // cheeks: bright where the light falls, folded once toward the jaw
  plate(6, cream, 0.34, 0.05, [-0.1, ve], -1.1, ve + 0.02, -0.10, ve + 0.05, -0.17, vn + 0.03, -0.36, vm + 0.01, -1.1, vn + 0.05)
  plate(7, sand, 0.36, 0.07, [-0.5, vn], -1.1, vn + 0.05, -0.36, vm + 0.01, -0.20, vm + 0.12, -0.42, 1.06, -1.1, 1.06)
  plate(8, mix(grey, dim, 0.45), 0.26, 0.08, [0.2, ve], 0.16, ve + 0.03, 1.1, ve + 0.02, 1.1, vn + 0.03, 0.38, vm, 0.22, vn + 0.03)
  plate(9, dim, 0.20, 0.10, [0.5, vn], 1.1, vn + 0.03, 0.38, vm, 0.22, vm + 0.12, 0.40, 1.06, 1.1, 1.06)
  if (big) {
    plate(10, mix(ochre, sand, 0.5), 0.30, 0.10, [-0.2, vn], -0.74, vn - 0.05, -0.30, vn - 0.09, -0.24, vm - 0.04, -0.56, vm + 0.02); plate(11, mix(dim, ochre, 0.45), 0.18, 0.18, [0.3, ve + 0.1], 0.40, ve + 0.10, 0.80, ve + 0.12, 0.66, vm - 0.05, 0.34, vn + 0.02)
    // and a few that slipped: the same tone a little lighter or darker, on their tips
    for (let i = 0; i < 7; i++) { const j = key(k, 70 + i), u = (i % 2 ? 1 : -1) * between(j, 1, 0.36, 0.98), v = 0.16 + (i / 7) * 0.72 + between(j, 2, -0.05, 0.05), [x, y] = P(u, v), r = W * between(j, 3, 0.11, 0.2); s.card(s.quad(x, y, r, r * between(j, 4, 0.7, 1.7), s.tilt + (chance(j, 5) < 0.4 ? 0.7 : 0) + between(j, 6, -0.25, 0.25), j), shade(s.seen(x, y), between(j, 7, -0.12, 0.10)), { k: j, deep: 0.26, lift: 0.06, fade: 0.5 }) }
  }
  // mouth and chin
  plate(12, sand, 0.28, 0.05, [0, vn], -0.17, vn + 0.03, 0.22, vn + 0.03, 0.36, vm, -0.34, vm)
  plate(13, grey, 0.32, 0.08, [0, vm], -0.34, vm, 0.36, vm, 0.20, vm + 0.10, -0.18, vm + 0.10)
  plate(14, cream, 0.38, 0.02, [0, vm], -0.20, vm + 0.10, 0.22, vm + 0.10, 0.34, 0.97, 0.02, 1.06, -0.32, 0.97)

  /* hollows of the eyes */
  plate(15, mix(ochre, dim, 0.7), 0.26, 0.16, [-0.1, ve - 0.1], -0.70, ve - 0.09, -0.08, ve - 0.07, -0.11, ve + 0.07, -0.56, ve + 0.10)
  plate(16, mix(dim, dark, 0.45), 0.16, 0.14, [0.1, ve - 0.1], 0.10, ve - 0.09, 0.74, ve - 0.10, 0.66, ve + 0.09, 0.15, ve + 0.08)
  // the nose is a long wedge: one light side, one dark, a black foot
  const jut = between(k, 7, 0.20, 0.32)
  plate(17, cream, 0.18, 0.04, [-0.2, vn], -0.10, ve - 0.09, 0.05, ve - 0.11, 0.08, vn, -0.17, vn + 0.012)
  plate(18, mix(dim, ochre, 0.25), 0.26, 0.20, [0.04, ve], 0.05, ve - 0.11, 0.13, ve - 0.02, jut, vn + 0.015, 0.08, vn)
  plate(19, dark, 0.02, 0.16, [0.05, vn], -0.17, vn + 0.012, 0.08, vn, jut, vn + 0.015, 0.05, vn + 0.05)

  /* two eyes that do not match */
  const gap = Math.abs(eR[0]! - eL[0]!), wide = clamp(gap * 0.66, W * 0.15, W * 0.29), [lit, lee] = e > 0 ? [eL, eR] : [eR, eL]
  openEye(s, key(k, 30), lit[0]!, lit[1]!, wide, between(k, 31, -0.12, 0.08) * e, [cream, ochre, dim, dark], w, big)
  hintedEye(s, key(k, 32), lee[0]!, lee[1]! - H * 0.012, wide * 0.92, between(k, 33, -0.34, -0.12) * e, [sand, dim, dark], w)

  /* the visitor's mouth, drawn once and firmly, and what hangs on it */
  const lips = curve(grin(m), false, 8), mw = Math.max(W * 0.2, m[4]! - m[0]!)
  if (big) s.card(leaf(m[0]! + mw * 0.12, m[1]! + 1, m[4]! - mw * 0.12, m[5]! + 1, H * 0.045, 0.5), mix(ochre, dark, 0.35), { k: key(k, 40), deep: 0.12, lift: 0.14 })
  s.line(lips, w * 1.5, dark, { key: key(k, 41), taper: 0.45, swell: 0.5, dry: 0.08 })
  if (big) s.line([...P(-0.12, vm + 0.075), ...P(0.02, vm + 0.09), ...P(0.15, vm + 0.075)], w * 0.8, dark, { key: key(k, 42), taper: 0.6, dry: 0.3 })
  const hairy = h.hair && chance(k, 43) < 0.3 && style < 3 && vm - vn > 0.09
  if (hairy) for (const q of [-1, 1]) { const y = lerp(vn, vm, 0.62); s.card([...P(0.03, y - 0.022), ...P(0.03 + q * 0.26, y - 0.004), ...P(0.03 + q * 0.46, y - 0.045), ...P(0.03 + q * 0.30, y + 0.032), ...P(0.03, y + 0.02)], dark, { k: key(k, 44, q), deep: 0.02, lift: 0.14 }) }

  /* lines that hold it: brow into nose, a cheek, a piece of jaw */
  s.bar(...P(0.05, ve - 0.11), ...P(0.08, vn), w * 0.9, key(k, 50), dark)
  s.line([...P(-0.17, vn + 0.012), ...P(0.05, vn + 0.05), ...P(jut, vn + 0.015)], w, dark, { key: key(k, 51), taper: 0.4, dry: 0.2 })
  s.line(curve([...P(-0.74, ve - 0.075), ...P(-0.44, ve - 0.135), ...P(-0.10, ve - 0.10)]), w * 1.25, dark, { key: key(k, 52), taper: 0.5, swell: 0.5, dry: 0.2 })
  s.line([...P(0.13, ve - 0.115), ...P(0.46, ve - 0.165), ...P(0.80, ve - 0.10)], w * 1.1, dark, { key: key(k, 53), taper: 0.5, dry: 0.25 })
  if (big) { s.bar(...P(-0.17, vn + 0.03), ...P(-0.40, vm + 0.03), w * 0.7, key(k, 54), dark); s.bar(...P(0.24, vn + 0.03), ...P(0.44, vm + 0.05), w * 0.7, key(k, 55), dark) }
  if (h.hair) hairOver(s, k, style, P, w, h.hairTint ?? dark, grey)
  // of the drawn outline two or three firm pieces are left
  s.contour(out, w, key(k, 56), { gaps: 0.9, dry: 0.4, alpha: 0.8 })
  // On the side of the light a third of it is open: the wall comes in at the temple and at the jaw, and between them the cheek runs on into the wall. A closed ring would be a mask.
  if (W > 90) for (const [i, [v0, v1, inside_, beyond]] of ([[0.24, 0.42, 0.13, 0.16], [0.47, 0.70, 0.22, 0.34], [0.74, 0.92, 0.17, 0.12]] as const).entries()) {
    const j = key(k, 400 + i), a = v0 + between(j, 1, -0.03, 0.03), z = v1 + between(j, 2, -0.03, 0.03), edge = (v: number): number => { const t = crossings(out, ...P(0, v), -e, 0).filter((q) => q > 0); return t.length ? t[t.length - 1]! / (W / 2) : 0.8 }, ea = edge(a), ez = edge(z), [x, y] = P(-(ea + ez) / 2 - 0.3, (a + z) / 2), wall = s.seen(x, y)
    if (i === 1) s.card([...P(-ea + inside_, a), ...P(-ea - beyond, a + 0.02), ...P(-ez - beyond * 0.7, z), ...P(-ez + inside_ * 1.2, z - 0.02)], mix(cream, sand, 0.35), { k: j, deep: 0.2, lift: 0.03, fade: 0.88, from: [b.cx, y] })
    else s.card([...P(-ea + inside_, a), ...P(-ea - beyond, a - 0.03), ...P(-ez - beyond, z), ...P(-ez + inside_ * 0.7, z + 0.02)], mix(wall, i ? sand : grey, 0.18), { k: j, deep: 0.22, lift: 0.05, fade: 0.6, from: [b.cx, y] })
  }
  // two or three cards slip out of the head into the room, or the room would end at its edge
  if (big) for (let i = 0; i < 3; i++) { const j = key(k, 60 + i), u = i === 1 ? -1.0 : 1.02, v = between(j, 1, 0.3, 0.85), [x, y] = P(u, v), r = W * between(j, 2, 0.12, 0.2); s.card(s.quad(x, y, r * 1.5, r * between(j, 3, 0.6, 1.2), s.tilt + between(j, 4, -0.3, 0.3), j), i === 1 ? sand : dim, { k: j, deep: 0.2, fade: 0.9, from: [b.cx, y] }) }
}

/** The open eye: straight cuts instead of an almond, a heavy lid, half the iris under it, light on one side only. */
function openEye(s: Shards, k: number, x: number, y: number, w: number, tilt: number, [cream, ochre, dim, dark]: [RGB, RGB, RGB, RGB], line: number, big: boolean, slit = false) {
  const c = Math.cos(tilt), v = Math.sin(tilt), at = (a: number, b: number): [number, number] => [x + (a * c - b * v) * w / 2, y + (a * v + b * c) * w / 2], up: Poly = [...at(-1, 0.08), ...at(-0.42, -0.42), ...at(0.36, -0.40), ...at(1, 0.04)], low: Poly = [...at(0.34, 0.36), ...at(-0.46, 0.34)], m = between(k, 2, -0.1, 0.12), e = s.lee
  s.card([...up, ...low], mix(cream, dim, 0.12), { k: key(k, 1), deep: 0.28, lift: 0.02, from: at(0, -1) })
  s.card(e > 0 ? [...at(m, -0.42), ...at(0.36, -0.40), ...at(1, 0.04), ...at(0.34, 0.36), ...at(m, 0.36)] : [...at(m, -0.42), ...at(-0.42, -0.42), ...at(-1, 0.08), ...at(-0.46, 0.34), ...at(m, 0.36)], mix(cream, dim, 0.5), { k: key(k, 8), deep: 0.2, lift: 0.04, from: at(0, -1) })
  const r = 0.34
  s.card([...at(m - r, -0.38), ...at(m + r, -0.38), ...at(m + r * 0.96, 0.05), ...at(m + r * 0.5, 0.29), ...at(m - r * 0.5, 0.29), ...at(m - r * 0.96, 0.05)], mix(ochre, dark, slit ? 0.15 : 0.62), { k: key(k, 3), deep: 0.12, lift: 0.08, from: at(m, -1) }); s.plane(slit ? leaf(...at(m, -0.4), ...at(m, 0.28), w * 0.13, 0.5) : oval(...at(m, -0.06), w * 0.085, w * 0.1), dark, { key: key(k, 4) })
  if (big) s.line([...at(m - 0.13 * e, -0.17), ...at(m - 0.08 * e, -0.19)], line * 1.2, cream, { taper: 0, swell: 0, dry: 0 })
  s.line(up, line * 1.7, dark, { key: key(k, 5), taper: 0.3, swell: 0.45, dry: 0.08 }); s.line([...at(1, 0.04), ...low, ...at(-1, 0.08)], line * 0.7, dark, { key: key(k, 6), taper: 0.6, dry: 0.35 })
  if (big) s.line([...at(-0.98, -0.32), ...at(-0.36, -0.78), ...at(0.46, -0.74), ...at(1.05, -0.3)], line * 0.7, dark, { key: key(k, 7), taper: 0.5, dry: 0.4 })
}
/** Eyes for whatever was cut elsewhere: the first of a pair is open, the other a slanted hollow. */
export function eyes(s: Shards, list: Gaze[], line: number, slit: boolean) {
  const [cream, sand, ochre, , dim, dark] = tones(s, FLESH[1]!, null, 0)
  for (const g of list) {
    const w = g.w * 1.12
    if (w < 11) s.line([g.x - w * 0.3, g.y, g.x + w * 0.3, g.y], Math.max(2.4, w * 0.4), dark, { taper: 0.2, swell: 0, dry: 0 })
    else if (g.round && !slit) shutEye(s, key(g.k, 1), g.x, g.y, w, g.tilt, [cream, sand, dim, dark], line, false)
    else openEye(s, key(g.k, 1), g.x, g.y, g.round ? w * 1.1 : w, g.tilt, [cream, ochre, dim, dark], line, w > 40, slit)
  }
}
/** The other one: a slanted lozenge, dark, with a splinter of light in it; or a lowered lid. */
function shutEye(s: Shards, k: number, x: number, y: number, w: number, tilt: number, [cream, sand, dim, dark]: [RGB, RGB, RGB, RGB], line: number, lid: boolean) {
  const c = Math.cos(tilt), v = Math.sin(tilt), at = (a: number, b: number): [number, number] => [x + (a * c - b * v) * w / 2, y + (a * v + b * c) * w / 2]
  if (lid) {
    s.card([...at(-1, 0), ...at(-0.4, -0.55), ...at(0.45, -0.5), ...at(1, 0.05), ...at(0.4, 0.42), ...at(-0.4, 0.42)], mix(sand, dim, 0.45), { k: key(k, 1), deep: 0.26, lift: 0.14, from: at(0, 1) })
    s.line(curve([...at(-1, 0), ...at(-0.4, 0.42), ...at(0.4, 0.42), ...at(1, 0.05)]), line * 1.8, dark, { key: key(k, 2), taper: 0.4, dry: 0.08 }); s.line(curve([...at(-0.9, -0.2), ...at(-0.3, -0.68), ...at(0.5, -0.64), ...at(1, -0.1)]), line * 0.8, dark, { key: key(k, 3), taper: 0.5, dry: 0.3 })
    return
  }
  s.card([...at(-1.05, 0.05), ...at(-0.1, -0.62), ...at(1.05, -0.08), ...at(0.1, 0.52)], dim, { k: key(k, 1), deep: 0.2, lift: 0.08, from: at(-0.4, -1) })
  s.card([...at(-0.62, 0.03), ...at(0.0, -0.36), ...at(0.45, -0.06), ...at(0.0, 0.3)], dark, { k: key(k, 2), deep: 0.03, lift: 0.04 }); s.card([...at(0.45, -0.06), ...at(0.82, -0.05), ...at(0.05, 0.36), ...at(0.0, 0.28)], cream, { k: key(k, 3), deep: 0.08, lift: 0.02 })
  s.line([...at(-1.05, 0.05), ...at(-0.1, -0.62), ...at(1.05, -0.08)], line * 1.5, dark, { key: key(k, 4), taper: 0.35, dry: 0.12 }); s.line([...at(-0.9, 0.12), ...at(0.1, 0.52), ...at(0.9, 0.0)], line * 0.7, dark, { key: key(k, 5), taper: 0.5, dry: 0.35 })
}

/** The far eye of a sitter is a hollow and one stroke of the lid; who looks for more has to add it. */
function hintedEye(s: Shards, k: number, x: number, y: number, w: number, tilt: number, [sand, dim, dark]: [RGB, RGB, RGB], line: number) {
  const c = Math.cos(tilt), v = Math.sin(tilt), at = (a: number, b: number): [number, number] => [x + (a * c - b * v) * w / 2, y + (a * v + b * c) * w / 2], m = between(k, 1, -0.12, 0.2)
  s.card([...at(-1.0, -0.05), ...at(-0.3, -0.52), ...at(1.05, -0.3), ...at(0.8, 0.34), ...at(-0.5, 0.4)], mix(sand, dim, 0.72), { k: key(k, 2), deep: 0.24, lift: 0.12, fade: 0.55, from: at(-0.2, -1) })
  s.card([...at(m - 0.34, -0.40), ...at(m + 0.36, -0.34), ...at(m + 0.16, 0.12), ...at(m - 0.20, 0.06)], mix(dim, dark, 0.7), { k: key(k, 3), deep: 0.05, lift: 0.18, fade: 0.5, from: at(m, -1) })
  s.line([...at(-0.92, -0.04), ...at(-0.3, -0.46), ...at(0.62, -0.36)], line * 1.3, dark, { key: key(k, 4), taper: 0.7, swell: 0.4, dry: 0.25 })
}

/** Hair behind the head: small cards of umber and grey, some of them already part of the wall; a knot, a fall, or only the sides. */
function hairBehind(s: Shards, k: number, style: number, P: Place, W: number, H: number, w: number, c: RGB, grey: RGB) {
  const long = style === 3, knot = style === 4, masses: Poly[] = [[...P(-1.08, 0.34), ...P(-0.98, 0.06), ...P(-0.5, -0.09), ...P(0.1, -0.12), ...P(0.72, -0.07), ...P(1.08, 0.10), ...P(1.16, 0.40), ...P(1.02, 0.58), ...P(-1.0, 0.56)]]
  // long hair falls on both sides, never under the chin, and not equally far
  if (long) for (const q of [-1, 1]) { const v = between(k, 90 + q, 0.92, 1.24); masses.push([...P(q * 0.72, 0.42), ...P(q * 1.12, 0.30), ...P(q * 1.30, v - 0.12), ...P(q * 1.02, v + 0.06), ...P(q * 0.66, v - 0.04)]) }
  for (const [i, t] of masses.flatMap((q, n) => tiles(q, Math.min(W, H) * 0.24, key(k, 100, n), s.tilt)).entries()) {
    const j = key(k, 101 + i), v = chance(j, 2)
    s.card(t, v < 0.22 ? mix(c, grey, 0.6) : v < 0.34 ? mix(c, s.dusk(hex('#a37d53')), 0.4) : shade(c, between(j, 1, -0.02, 0.07)), { k: j, deep: 0.14, lift: 0.14, fade: chance(j, 3) < 0.4 ? 0.75 : 0.1 })
  }
  if (knot) { const [x, y] = P(between(k, 120, -0.75, 0.75), -0.12), r = W * 0.17; s.card(oval(x, y, r, r * 0.9), shade(c, 0.05), { k: key(k, 121), deep: 0.12, lift: 0.18 }); for (let i = 0; i < 3; i++) s.line(curve([x - r * 0.7, y + r * (0.4 - i * 0.35), x, y - r * (0.1 + i * 0.3), x + r * 0.7, y + r * (0.3 - i * 0.35)]), w * 0.8, i & 1 ? grey : s.umber, { key: key(k, 122 + i), taper: 0.5, dry: 0.3 }) }
}
/** The hair in front: a parting, and on either side bands that run beside each other like the waves on a scroll. */
function hairOver(s: Shards, k: number, style: number, P: Place, w: number, c: RGB, grey: RGB) {
  const e = chance(k, 130) < 0.5 ? 1 : -1, p = between(k, 131, 0.1, 0.4), high = style === 2 ? 0.05 : 0.0
  if (style === 1) { // thin on top
    for (const q of [-1, 1]) s.card([...P(q * 0.80, 0.06), ...P(q * 1.08, 0.16), ...P(q * 1.08, 0.42), ...P(q * 0.88, 0.40)], shade(c, 0.05), { k: key(k, 132, q), deep: 0.08, lift: 0.16, fade: 0.4 })
    return
  }
  // bands of the parted side, dark and pale by turns
  const lo = (t: number): Poly => [...P(e * (p - t * 0.04), -0.11 + t * 0.22 + high * t), ...P(e * (p - 0.42), -0.09 + t * 0.18 + high * t), ...P(-e * 0.74, 0.01 + t * 0.20), ...P(-e * 1.06, 0.18 + t * 0.20)]
  for (let i = 0; i < 4; i++) { const a = curve(lo(i / 4), false, 4), z = curve(lo((i + 1) / 4), false, 4); s.card([...a, ...flipped(z)], i & 1 ? mix(c, grey, 0.55) : shade(c, 0.03), { k: key(k, 133 + i), deep: 0.16, lift: 0.14, dir: 0.1 }); s.line(z, w * (i & 1 ? 0.7 : 1.0), i & 1 ? mix(grey, s.cream, 0.4) : s.umber, { key: key(k, 140 + i), taper: 0.5, swell: 0.5, dry: 0.35 }) }
  s.card([...P(e * p, 0.10 + high), ...P(e * 0.84, 0.17), ...P(e * 1.06, 0.36), ...P(e * 1.08, 0.06), ...P(e * 0.6, -0.10), ...P(e * p, -0.12)], shade(c, 0.10), { k: key(k, 137), deep: 0.16, lift: 0.14, fade: 0.3 })
  s.bar(...P(e * p, -0.12), ...P(e * p, 0.11 + high), w * 0.8, key(k, 139), s.umber)
}

/** Neck, collar and coat below a big head; two hands if there is room for them. */
function bust(s: Shards, k: number, out: Poly, tint: RGB | null, she = false) {
  const b = bounds(out), W = b.w, H = b.h, e = s.lee, C = tones(s, choose(k, 201, COATS), tint, 0.5), F = tones(s, choose(k, 1, FLESH), null, 0), w = clamp(Math.min(W, H) * 0.012, 2, 5), X = (u: number) => b.cx + e * u * W * 0.5, y0 = b.y1 - H * 0.1, y1 = b.y1 + H * between(k, 202, 0.16, 0.24), wide = clamp(W * between(k, 203, 0.95, 1.2), 200, 400) / W * 2, drop = y1 + H * between(k, 204, 0.16, 0.26)
  const coat: Poly = [X(-0.52), y1 - H * 0.03, X(-wide * 0.72), drop - H * 0.05, X(-wide), drop + H * 0.16, X(-wide * 1.08), 850, X(wide * 1.08), 850, X(wide), drop + H * 0.12, X(wide * 0.74), drop - H * 0.07, X(0.52), y1 - H * 0.04]
  halo(s, coat, key(k, 205))
  for (const [i, t] of tiles(coat, clamp(W * 0.3, 60, 110), key(k, 206), s.tilt).entries()) {
    const j = key(k, 207, i), [x, y] = centre(t), side = ((x - b.cx) * e) / (wide * W * 0.5), v = chance(j, 1)
    // darkest under the chin, silver toward the shoulders
    s.card(t, v < 0.12 ? C[2] : mix(side < -0.35 ? C[1] : C[3], C[4], clamp(0.75 - Math.abs(side) * 0.7 + v * 0.3 - (y - drop) / 900)), { k: j, deep: between(j, 2, 0.16, 0.28), lift: 0.08, fade: Math.abs(side) > 0.8 || y > 740 ? 0.55 : 0 })
  }
  // neck: a short column
  s.card([X(-0.36), y0, X(0.05), y0, X(0.04), y1 + H * 0.05, X(-0.44), y1], F[1], { k: key(k, 220), deep: 0.26, lift: 0.08, from: [X(-0.1), y0] }); s.card([X(0.05), y0, X(0.38), y0, X(0.46), y1, X(0.04), y1 + H * 0.05], F[4], { k: key(k, 221), deep: 0.16, lift: 0.12, from: [X(0.2), y0] })
  if (she) {
    // an open neck with a string of beads on it, a shawl laid over the shoulders
    s.card([X(-0.5), y1, X(0.04), y1 + H * 0.02, X(0.02), y1 + H * 0.36, X(-0.3), y1 + H * 0.26], F[1], { k: key(k, 250), deep: 0.24, lift: 0.05 }); s.card([X(0.04), y1 + H * 0.02, X(0.52), y1 - H * 0.01, X(0.3), y1 + H * 0.25, X(0.02), y1 + H * 0.36], F[3], { k: key(k, 251), deep: 0.2, lift: 0.08 })
    for (const q of [-1, 1]) { s.card([X(q * 0.5), y1, X(q * 0.92), y1 + H * 0.15, X(q * 0.72), y1 + H * 0.42, X(q * 0.05), y1 + H * 0.62, X(q * 0.03), y1 + H * 0.35, X(q * 0.3), y1 + H * 0.25], q < 0 ? C[1] : C[4], { k: key(k, 252, q), deep: 0.24, lift: 0.08 }); s.bar(X(q * 0.5), y1, X(q * 0.03), y1 + H * 0.36, w * 0.9, key(k, 253, q)) }
    for (let i = 0; i < 9; i++) { const u = -0.4 + i * 0.1, [x, y] = [X(u), y1 + H * (0.04 + 0.13 * Math.cos(u * 3.4))]; s.line([x, y, x + 1, y], clamp(W * 0.032, 3, 9), i % 3 ? C[5] : F[2], { taper: 0, swell: 0, dry: 0 }) }
    s.trace([X(-0.52), y1 - H * 0.03, X(-wide * 0.72), drop - H * 0.05, X(-wide), drop + H * 0.16, X(-wide * 1.08), 850], w * 1.1, key(k, 230), 0.8); s.trace([X(wide * 1.08), 850, X(wide), drop + H * 0.12, X(wide * 0.74), drop - H * 0.07, X(0.52), y1 - H * 0.04], w * 1.1, key(k, 231), 0.8)
    if (800 - y1 > H * 0.5) hands(s, key(k, 240), X(between(k, 241, -0.5, 0.2)), 800 - clamp(H * 0.12, 26, 60), clamp(W * 0.34, 60, 130), F, w)
    return
  }
  // collar and lapels
  s.card([X(-0.46), y1 - H * 0.04, X(0.0), y1 + H * 0.05, X(-0.16), y1 + H * 0.16, X(-0.56), y1 + H * 0.04], F[0], { k: key(k, 222), deep: 0.18, lift: 0.02 }); s.card([X(0.46), y1 - H * 0.05, X(0.0), y1 + H * 0.05, X(0.18), y1 + H * 0.15, X(0.58), y1 + H * 0.03], F[3], { k: key(k, 223), deep: 0.2, lift: 0.08 })
  s.card([X(-0.05), y1 + H * 0.05, X(0.08), y1 + H * 0.06, X(0.15), y1 + H * 0.34, X(0.02), y1 + H * 0.42, X(-0.1), y1 + H * 0.33], C[5], { k: key(k, 224), deep: 0.02, lift: 0.14 })
  for (const q of [-1, 1]) { s.card([X(q * 0.56), y1 + H * 0.03, X(q * 0.84), y1 + H * 0.16, X(q * 0.46), y1 + H * 0.36, X(q * 0.12), y1 + H * 0.52, X(q * 0.2), y1 + H * 0.17], q < 0 ? C[1] : C[4], { k: key(k, 225, q), deep: 0.22, lift: 0.08 }); s.bar(X(q * 0.2), y1 + H * 0.16, X(q * 0.1), y1 + H * 0.54, w * 0.9, key(k, 226, q)) }
  s.trace([X(-0.52), y1 - H * 0.03, X(-wide * 0.72), drop - H * 0.05, X(-wide), drop + H * 0.16, X(-wide * 1.08), 850], w * 1.1, key(k, 230), 0.8); s.trace([X(wide * 1.08), 850, X(wide), drop + H * 0.12, X(wide * 0.74), drop - H * 0.07, X(0.52), y1 - H * 0.04], w * 1.1, key(k, 231), 0.8)
  const low = y1 + H * 0.56
  for (let i = 0; i < 3 && low + i * 34 < 790; i++) s.line([X(0.03), low + i * 34, X(0.04), low + i * 34 + 1], w * 1.6, i & 1 ? F[1] : C[5], { taper: 0, swell: 0, dry: 0 })
  // a watch chain: two small hanging arcs, the lightest thing on the coat
  if (low + 30 < 790 && chance(k, 232) < 0.6) for (const q of [-1, 1]) s.line(curve([X(0.03), low + 22, X(0.03 + q * 0.13), low + 40, X(0.03 + q * 0.28), low + 20]), w * 1.1, F[0], { key: key(k, 233, q), taper: 0.2, dry: 0.15 })
  if (800 - y1 > H * 0.5) hands(s, key(k, 240), X(between(k, 241, -0.5, 0.2)), 800 - clamp(H * 0.12, 26, 60), clamp(W * 0.34, 60, 130), F, w)
}

/** Two hands laid over each other: a block and four bars, twice. */
function hands(s: Shards, k: number, x: number, y: number, r: number, F: Tones, w: number) {
  for (const e of [-1, 1]) {
    const a = e * between(k, 1 + e, 0.25, 0.5), c = Math.cos(a), v = Math.sin(a), at = (u: number, t: number): [number, number] => [x + e * r * 0.4 + (u * c - t * v) * r * -e, y + (u * v * -e + t * c) * r]
    s.card([...at(-0.5, -0.36), ...at(0.12, -0.42), ...at(0.2, 0.28), ...at(-0.55, 0.34)], F[1], { k: key(k, 3, e), deep: 0.26, lift: 0.1 })
    for (let i = 0; i < 4; i++) { const t = -0.36 + i * 0.18; s.card([...at(0.10, t), ...at(0.66 - i * 0.05, t + 0.10), ...at(0.64 - i * 0.05, t + 0.23), ...at(0.12, t + 0.16)], i & 1 ? F[0] : F[1], { k: key(k, 4 + i, e), deep: 0.22, lift: 0.04, from: at(0.4, t + 0.3) }); s.bar(...at(0.12, t + 0.16), ...at(0.64 - i * 0.05, t + 0.22), w * 0.7, key(k, 10 + i, e), F[5]) }
  }
}

export const face: Build = (s, o, k) => {
  const f = skullOf(s, o), b = bounds(f.out), im = s.scene.imagination, big = s.scene.mood === 'portrait' && b.w > 150 && b.y1 < 785 && im > 0.3
  halo(s, f.out, key(k, 9), 1.2)
  // the drawing settles who sits here, or else the key: a coat goes with short hair, beads with long
  const locks = locksOf(s.scene, o, b.cy + b.h * 0.05), hats = headgear(s.scene, o, b), she = locks.long || (!hats.length && Math.floor(chance(k, 5) * 5) > 2)
  if (big) bust(s, k, f.out, null, she)
  for (const [i, t] of spikes(s.scene, o, b).entries()) { const c = t.q.neutral ? s.c('#2b2620') : shade(s.tint(t.q.color), -0.16); s.card(t.p, i & 1 ? shade(c, 0.12) : c, { k: key(k, 300 + i), deep: 0.22, lift: 0.08 }); s.trace(t.p, clamp(b.w * 0.012, 2, 5), key(k, 320 + i), 0.7) }
  head(s, { k, ...f, tint: o.tint ? s.tint(o.tint) : null, hair: im > 0.2, hairTint: locks.color ? shade(s.tint(locks.color), -0.12) : null, long: locks.long || undefined, man: hats.length && !locks.long ? true : undefined })
  const line = clamp(Math.max(b.w, b.h) * 0.012, 2, 5)
  if (hats.length) hat(s, key(k, 92), hats, f.out, tones(s, choose(k, 201, COATS), null, 0.6), tones(s, choose(k, 1, FLESH), null, 0), line, (p) => p)
  if (o.outline) loose(s, { ...o, strokes: o.strokes.filter((i) => !hats.some((h) => h.q === s.scene.strokes[i])) }, line, 'outline', 'eye', 'eyeL', 'eyeR', 'mouth', 'nose', 'hair', 'lock', 'shoulder', 'hat')
}

/**
 * The dark a limb stands out from. In his people of 1910 the room is deep just behind an arm and pale a little further
 * on; without it an arm would be one more card among cards.
 */
function deep(s: Shards, q: Poly, w: number, k: number) {
  const c = s.dusk(hex('#3b342c'), s.night * 0.5)
  for (let i = 0; i + 3 < q.length; i += 2) {
    const j = key(k, i), x0 = q[i]!, y0 = q[i + 1]!, x1 = q[i + 2]!, y1 = q[i + 3]!, L = Math.hypot(x1 - x0, y1 - y0) || 1, nx = -(y1 - y0) / L, ny = (x1 - x0) / L, e = nx * s.lee + ny * 0.5 > 0 ? 1 : -1, a = w * between(j, 1, 2.1, 2.7), b = -w * between(j, 2, 1.2, 1.7), u = between(j, 3, 0.02, 0.14)
    const at = (t: number, v: number): [number, number] => [lerp(x0, x1, t) + nx * v * e, lerp(y0, y1, t) + ny * v * e]
    for (const v of [a, b]) s.card([...at(-u, 0), ...at(1 + u, 0), ...at(1 + u * 0.4, v), ...at(-u * 0.3, v * 0.86)], mix(s.seen(...at(0.5, v)), c, v === a ? 0.86 : 0.62), { k: key(j, v === a ? 4 : 5), deep: 0.08, lift: 0.04, fade: 0.95, from: at(0.5, 0) })
  }
}

/** An arm or a leg: two or three prisms, each dark along one side, each a little out of line with the last. */
function limb(s: Shards, q: Poly, w0: number, w1: number, c: Tones, k: number, line: number) {
  const n = q.length >> 1
  for (let i = 0; i + 1 < n; i++) {
    const j = key(k, i), x0 = q[i * 2]!, y0 = q[i * 2 + 1]!, x1 = q[i * 2 + 2]!, y1 = q[i * 2 + 3]!, L = Math.hypot(x1 - x0, y1 - y0) || 1, nx = -(y1 - y0) / L, ny = (x1 - x0) / L, a = lerp(w0, w1, i / (n - 1)), z = lerp(w0, w1, (i + 1) / (n - 1)), slip = between(j, 1, -0.12, 0.12) * a, over = 0.06 * L
    const X0 = x0 + nx * slip - ny * over * -1, Y0 = y0 + ny * slip - nx * over, p: Poly = [X0 - nx * a, Y0 - ny * a, X0 + nx * a, Y0 + ny * a, x1 + nx * (z + slip), y1 + ny * (z + slip), x1 - nx * (z - slip), y1 - ny * (z - slip)]
    s.card(p, chance(j, 9) < 0.3 ? mix(c[1], c[2], 0.6) : i & 1 ? c[1] : c[0], { k: j, deep: 0.32, lift: 0.04 })
    // the far third of the prism turns away
    const far = nx * s.lee > 0 ? 1 : -1
    s.card([X0 + nx * a * far, Y0 + ny * a * far, X0 + nx * a * far * 0.2, Y0 + ny * a * far * 0.2, x1 + nx * z * far * 0.35, y1 + ny * z * far * 0.35, x1 + nx * z * far, y1 + ny * z * far], c[4], { k: key(j, 2), deep: 0.14, lift: 0.14 })
    s.trace(p, line, key(j, 3), 0.55)
  }
  // its two long sides are drawn once more in one go, past every joint: that is what one follows from shoulder to hand
  if (w0 > 18) for (const e of [-1, 1]) s.line(beside(q, (t) => e * lerp(w0, w1, t) * 0.98), line * (e * s.lee > 0 ? 1.5 : 1.05), s.umber, { key: key(k, 20 + e), taper: 0.3, swell: 0.4, dry: 0.28, alpha: 0.9 })
}

/** The skirt they drew, in a handful of facets: pale on the lit side, dark on the other, one plate of raw ochre at the hem. */
function gown(s: Shards, v: number[], k: number, nx: number, ny: number, W: number, C: Tones, F: Tones, line: number) {
  const turn = v[2]! > v[4]!, [lx, ly, rx, ry] = turn ? [v[4]!, v[5]!, v[2]!, v[3]!] : [v[2]!, v[3]!, v[4]!, v[5]!], low = (ly + ry) / 2, mid = (lx + rx) / 2, wy = lerp(ny, low, 0.42), wx = lerp(nx, mid, 0.42), ww = Math.max(W * 0.55, (rx - lx) * 0.17), e = s.lee
  const bell: Poly = [nx - W * 0.5, ny + W * 0.55, wx - ww, wy, lx, ly, lerp(lx, rx, 0.45), low + W * 0.2, rx, ry, wx + ww, wy, nx + W * 0.5, ny + W * 0.5]
  for (const [i, t] of tiles(bell, clamp((rx - lx) * 0.42, 22, 90), key(k, 1), s.tilt).entries()) { const j = key(k, 2 + i), [x] = centre(t), far = (x - mid) * e > 0; s.card(t, chance(j, 1) < 0.16 ? F[2] : far ? (chance(j, 2) < 0.5 ? C[4] : C[3]) : chance(j, 2) < 0.5 ? C[0] : C[1], { k: j, deep: between(j, 3, 0.2, 0.32), lift: 0.05, from: [mid, lerp(wy, low, 0.3)] }) }
  for (const [i, q] of within(bell, [lx - 9, low - W * 0.32, rx + 9, low - W * 0.4, rx + 9, low + 99, lx - 9, low + 99]).entries()) for (const [n, t] of tiles(q, clamp((rx - lx) * 0.36, 18, 80), key(k, 30, i), 0).entries()) s.card(t, n & 1 ? F[2] : F[1], { k: key(k, 31 + n, i), deep: 0.24, lift: 0.04 })
  s.trace(bell, line * 1.1, key(k, 40), 0.75)
}
/** Hair as it was drawn, in dark facets; a single line becomes a narrow fall of it. */
function locks(s: Shards, o: SceneObject, k: number, W: number, c: RGB, grey: RGB) {
  for (const [i, q] of playing(s, o, 'hair').entries()) {
    const p = cutout(q, 0.02), own = q.neutral ? c : mix(shade(s.tint(q.color), -0.14), c, 0.6)
    for (const [n, t] of tiles(p && size(p) > q.box.w * q.box.h * 0.3 && size(p) > W * W * 0.3 ? p : band(simplify(q.pts, 2.5), W * 0.3), clamp(W * 0.8, 16, 60), key(k, 1 + i), s.tilt).entries()) { const j = key(k, 9 + n, i); s.card(t, chance(j, 1) < 0.25 ? mix(own, grey, 0.45) : shade(own, between(j, 2, -0.02, 0.06)), { k: j, deep: 0.12, lift: 0.14 }) }
  }
}
/** A drawn hat: two or three dark plates, a ribbon of ochre, the brim a lath across the brow. */
function hat(s: Shards, k: number, hats: readonly Hat[], skull: Poly, C: Tones, F: Tones, line: number, place: (p: Poly) => Poly) {
  const c = bounds(skull), h = worn(hats, c, place)
  if (!h) return
  const b = bounds(h.crown), own = h.tint ? s.tint(h.tint) : null, y = h.rim ? h.low : b.y1, dim = (q: RGB, d: number) => (own ? mix(q, shade(own, d), 0.6) : q)
  for (const [i, t] of tiles(h.crown, Math.max(14, Math.sqrt(size(h.crown)) * 0.72), key(k, 1), s.tilt).entries()) s.card(t, i & 1 ? dim(C[3], 0) : dim(C[4], -0.1), { k: key(k, 2 + i), deep: 0.2, lift: 0.12 })
  for (const q of within(h.crown, [b.x0 - 9, y - b.h * 0.3, b.x1 + 9, y - b.h * 0.24, b.x1 + 9, y + 9, b.x0 - 9, y + 9])) s.card(q, F[2], { k: key(k, 12), deep: 0.22, lift: 0.05 })
  if (h.rim) { const r = bounds(h.rim), t = clamp(c.h * 0.05, 2, 9), lath: Poly = [r.x0, r.cy - t * 0.7, r.x1, r.cy - t, r.x1 + t, r.cy + t * 0.6, r.x0 - t * 0.5, r.cy + t]; s.card(lath, dim(C[5], -0.2), { k: key(k, 13), deep: 0.04, lift: 0.18 }); s.trace(lath, line, key(k, 14), 0.6) }
  for (const [i, p] of h.rest.entries()) s.card(p, F[1], { k: key(k, 15 + i), deep: 0.24, lift: 0.05 })
  s.trace(simplify(h.crown, 2, true), line * 1.1, key(k, 20), 0.8)
}

export const figure: Build = (s, o, k) => {
  const b = o.box, P = o.parts, [hx, hy, hr] = P.head ? [P.head[0]!, P.head[1]!, P.head[2]!] : [b.x + b.w / 2, b.y + b.h * 0.12, b.h * 0.1], [nx, ny, px, py] = P.body && P.body.length >= 4 ? (P.body as [number, number, number, number]) : [hx, hy + hr, hx, b.y + b.h * 0.62]
  const S = Math.max(b.w, b.h), foot = b.y + b.h, W = clamp(Math.max(hr, b.h * 0.085), S * 0.07, S * 0.16), line = clamp(S * 0.008, 1.8, 4), F = tones(s, choose(k, 1, FLESH), null, 0), C = tones(s, choose(k, 201, COATS), o.tint ? s.tint(o.tint) : null, 0.6), e = s.lee, big = b.h > 250, v = whoIs(s.scene, o, k)
  const arms = P.arms && P.arms.length >= 8 ? [P.arms.slice(0, 4), P.arms.slice(4, 8)] : [[nx, ny + W * 0.6, b.x, lerp(ny, py, 0.6)], [nx, ny + W * 0.6, b.x + b.w, lerp(ny, py, 0.6)]], legs = P.legs && P.legs.length >= 8 ? [P.legs.slice(0, 4), P.legs.slice(4, 8)] : [[px, py, px - W, foot], [px, py, px + W, foot]]
  const bent = (x0: number, y0: number, x1: number, y1: number, much: number): Poly => { const L = Math.hypot(x1 - x0, y1 - y0) || 1; return [x0, y0, lerp(x0, x1, 0.52) - ((y1 - y0) / L) * much, lerp(y0, y1, 0.52) + ((x1 - x0) / L) * much, x1, y1] }
  halo(s, [nx - W * 1.6, ny - W, nx + W * 1.6, ny - W, px + W * 2, foot, px - W * 2, foot], key(k, 9), 1.15)
  // arms and legs as they will be laid, and first of all the dark behind them
  const reach = arms.map((d, i) => { const q = Math.sign(d[2]! - nx) || (i ? 1 : -1), x = nx + q * W * 0.9, y = Math.min(d[1]!, ny + W * 0.5), a = gesture(s.scene, o, d, y); return { q, a, y, run: bent(x, y, a[2]!, a[3]!, q * W * 0.3 * (a[3]! > y ? 1 : -1)) } }), stride = legs.map((l, i) => bent(px + (i ? 1 : -1) * W * 0.5, l[1]! - W * 0.2, l[2]!, l[3]!, (i ? 1 : -1) * W * -0.16))
  if (big) { deep(s, [nx, ny + W * 0.2, px, py + W * 0.3], W * 0.9, key(k, 400)); for (const [i, q] of stride.entries()) deep(s, q, W * 0.42, key(k, 401 + i)); for (const [i, q] of reach.entries()) deep(s, q.run, W * 0.36, key(k, 403 + i)) }
  // under a skirt only thin pale legs show, from the hem down
  const she = (P.skirt?.length ?? 0) >= 6, hem = she ? Math.max(P.skirt![3]!, P.skirt![5]!) : 0
  legs.forEach((l, i) => { const q = i ? 1 : -1, t0 = she ? clamp((hem - W * 0.25 - l[1]!) / Math.max(1, l[3]! - l[1]!), 0, 0.8) : 0; if (she) limb(s, bent(lerp(px + q * W * 0.45, l[2]!, t0), lerp(l[1]!, l[3]!, t0), l[2]!, l[3]!, q * W * -0.08), W * 0.27, W * 0.17, q * e > 0 ? [F[2], F[3], F[3], F[4], F[4], F[5]] : [F[0], F[1], F[2], F[3], F[4], F[5]], key(k, 10 + i), line); else limb(s, stride[i]!, W * 0.62, W * 0.3, q * e > 0 ? [C[1], C[3], C[2], C[3], C[4], C[5]] : [C[0], C[1], C[2], C[3], C[3], C[5]], key(k, 10 + i), line); const x = l[2]!, y = l[3]!, f = Math.sign(x - px) || q; s.card([x - f * W * 0.3, y - W * 0.3, x + f * W * 0.3, y - W * 0.34, x + f * W * 0.95, y + W * 0.1, x - f * W * 0.35, y + W * 0.14], C[5], { k: key(k, 12 + i), deep: 0.02, lift: 0.16 }) })
  // the trunk: chest in two plates, belly, hips
  const at = (u: number, t: number): [number, number] => [lerp(nx, px, t) + e * u * W, lerp(ny, py, t)]
  const trunk = (n: number, c: RGB, deep: number, lift: number, from: [number, number], ...q: number[]) => { const p: Poly = []; for (let i = 0; i < q.length; i += 2) p.push(...at(q[i]! + between(k, 300 + n * 11 + i, -0.09, 0.09), q[i + 1]! + between(k, 301 + n * 11 + i, -0.03, 0.03))); s.card(p, c, { k: key(k, 20 + n), deep, lift, from: at(...from) }); if (big) s.trace(p, line * 0.9, key(k, 40 + n), 0.45) }
  trunk(0, C[3], 0.22, 0.12, [0.4, 0.6], -0.85, 0.5, 0.8, 0.5, she ? 0.8 : 1.05, she ? 0.9 : 1.16, she ? -0.8 : -1.0, she ? 0.92 : 1.18)
  trunk(1, C[0], 0.28, 0.04, [0, 0.4], -1.15, 0.10, -0.1, 0.0, 0.1, 0.46, -0.72, 0.58)
  trunk(2, C[3], 0.24, 0.12, [0.1, 0.2], -0.1, 0.0, 1.12, 0.10, 0.8, 0.56, 0.1, 0.46)
  trunk(3, C[1], 0.24, 0.08, [0, 0.5], -0.72, 0.56, 0.1, 0.46, 0.3, 0.82, -0.5, 0.98)
  trunk(4, C[4], 0.18, 0.12, [0.2, 0.6], 0.1, 0.46, 0.84, 0.54, 0.98, 1.1, 0.3, 0.86)
  if (big) { trunk(5, C[2], 0.18, 0.1, [0, 0.3], -0.2, 0.18, 0.2, 0.12, 0.34, 0.34, -0.06, 0.42); trunk(6, F[0], 0.18, 0.02, [0, 0.2], -0.32, 0.0, 0.3, 0.0, 0.02, 0.2) }
  // cards that belong to the coat and to the wall at once
  for (let i = 0; i < (she ? 3 : big ? 7 : 4); i++) { const j = key(k, 80 + i), t = between(j, 1, she ? -0.05 : 0.05, she ? 0.3 : 1.05), q = (i & 1 ? 1 : -1) * between(j, 2, 0.75, 1.5), x = lerp(nx, px, clamp(t)) + e * q * W, y = lerp(ny, py, t), r = W * between(j, 3, 0.55, 1.05); s.card(s.quad(x, y, r, r * between(j, 4, 0.8, 1.7), s.tilt + (chance(j, 5) < 0.45 ? 0.75 : 0) + between(j, 6, -0.2, 0.2), j), [C[1], C[2], F[1], C[4]][Math.floor(chance(j, 7) * 4)]!, { k: j, deep: 0.28, fade: 0.75, from: [lerp(nx, px, clamp(t)), y] }) }
  reach.forEach(({ q, a, y, run }, i) => { limb(s, run, W * 0.42, W * 0.24, q * e > 0 ? [C[1], C[3], C[2], C[3], C[4], C[5]] : [C[0], C[1], C[2], C[1], C[3], C[5]], key(k, 60 + i), line); const r = W * 0.36; s.card(s.quad(a[2]!, a[3]!, r * 2, r * 1.6, Math.atan2(a[3]! - y, a[2]! - run[0]!), key(k, 62 + i)), F[0], { k: key(k, 64 + i), deep: 0.28, lift: 0.02 }); if (big) for (let f = -1; f <= 1; f++) { const g = Math.atan2(a[3]! - y, a[2]! - run[0]!) + f * 0.4; s.bar(a[2]!, a[3]!, a[2]! + Math.cos(g) * r * 1.9, a[3]! + Math.sin(g) * r * 1.9, line, key(k, 66 + f, i), F[5]) } })
  if (she) gown(s, P.skirt!, key(k, 90), nx, ny, W, C, F, line)
  // a neck, and the head a little larger than it was drawn when it was drawn very small
  s.card([hx - W * 0.26, hy + hr * 0.6, hx + W * 0.28, hy + hr * 0.6, nx + W * 0.36, ny + W * 0.28, nx - W * 0.36, ny + W * 0.24], F[1], { k: key(k, 70), deep: 0.26, lift: 0.04 })
  const hq = playing(s, o, 'head')[0], r = Math.max(hr, W * 0.95), skull = (hr >= W * 0.95 && hq && cutout(hq, 0.01)) || oval(hx, hy - (r - hr) * 0.6, r * 0.92, r * 1.08)
  locks(s, o, key(k, 91), W, mix(F[5], C[5], 0.5), F[3])
  head(s, { k: key(k, 13), out: skull, eyeL: P.eyeL, eyeR: P.eyeR, mouth: P.mouth, tint: null, hair: s.scene.imagination > 0.2, hairTint: null, man: v.man })
  // a head enlarged takes its hat along
  const own = hr >= W * 0.95 && hq, f = own ? 1 : r / hr, up = own ? 0 : (r - hr) * 0.6
  hat(s, key(k, 92), v.hats, skull, C, F, line, (p) => (own ? p : p.map((q, i) => (i & 1 ? hy - up + (q - hy) * f : hx + (q - hx) * f))))
  loose(s, o, line, 'head', 'body', 'arm', 'leg', 'arms', 'legs', '', 'outline', 'dress', 'skirt', 'hair', 'hat', 'eye', 'mouth', 'nose')
}

