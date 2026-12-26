/** Who sits there: hair in stripes, a plait, a bun, a beard, three kinds of hat, and clothes cut from contrary cloths. */
import type { RGB } from '../../types.ts'
import { type Bounds, type Poly, along, band, between, bounds, centre, chance, choose, chorded, clamp, curve, flipped, inside, key, leaf, lerp, oval, scaled, simplify, split, splitAlong, toward, within } from './geom.ts'
import type { Skull } from './face.ts'
import { type Hat, worn } from './people.ts'
import type { Stage } from './stage.ts'

export interface Sitter { hair: 'long' | 'bob' | 'bun' | 'plait' | 'curls' | 'short'; hat: '' | 'boater' | 'beret' | 'bicorne'; beard: boolean; ring: boolean; collar: 'points' | 'ruff' | 'beads' | 'scarf'; paint: [string, string] }
const HAIRS: [string, string][] = [['#1f1b18', '#3a72c0'], ['#45291e', '#d9812c'], ['#1f1b18', '#3f8c5c'], ['#1c2b66', '#8fbada'], ['#8c2b2a', '#e39a62'], ['#b0842c', '#f0d98a'], ['#2b1d17', '#a8542f'], ['#46366f', '#c9b3e0'], ['#33705a', '#d3d692']]
export function sitterOf(k: number, man = chance(k, 60) < 0.3): Sitter {
  return {
    hair: man ? 'short' : choose(k, 61, ['long', 'bob', 'bun', 'plait', 'curls', 'long'] as const),
    hat: chance(k, 62) < (man ? 0.6 : 0.34) ? choose(k, 63, ['boater', 'beret', 'bicorne', 'boater'] as const) : '',
    beard: man && chance(k, 64) < 0.5, ring: !man && chance(k, 65) < 0.75, collar: choose(k, 66, ['points', 'ruff', 'beads', 'scarf'] as const), paint: choose(k, 67, HAIRS),
  }
}

/* ------------------------------------------------------------------ hair */

/** The colour the visitor gave the hair and its lighter step, or two of the sitter's own. */
const dyed = (s: Stage, z: Skull, who: Sitter): [RGB, RGB] => (z.dye ? [z.dye, s.steps(z.dye).light] : [s.c(who.paint[0]), s.c(who.paint[1])])

/** Round the skull from above the brow to the nape, and on down when it is long. `r` is the distance, 1 at the skull. */
function lock({ b, d }: Skull, r: number, down: number): Poly {
  const rx = b.w / 2, ry = b.h / 2, p: Poly = []
  for (let a = -1.32; a >= -3.3; a -= 0.33) p.push(b.cx + d * Math.cos(a) * rx * r, b.cy + Math.sin(a) * ry * r)
  if (down > 0) p.push(b.cx - d * rx * (r + 0.0), b.cy + ry * lerp(0.2, 0.6, down), b.cx - d * rx * (r + 0.05), b.cy + ry * lerp(0.35, 0.98, down), b.cx - d * rx * (r + 0.2), b.cy + ry * lerp(0.42, 1.24, down))
  return curve(p, false, 4)
}

export function hairBehind(s: Stage, z: Skull, who: Sitter) {
  const { k, b, d, w } = z, [a, c] = dyed(s, z, who), rx = b.w / 2, ry = b.h / 2, big = b.w > 150
  if (who.hair === 'curls') {
    // one round lock after another, each with its spiral
    for (let i = 0; i < 9; i++) {
      const t = -0.95 - i * 0.32, r = rx * between(k, 70 + i, 0.2, 0.27), x = b.cx + d * Math.cos(t) * rx * 1.08, y = b.cy + Math.sin(t) * ry * 1.06, q = s.shape(chorded(oval(x, y, r, r * 0.94, t), key(k, 80 + i), 0.3), i & 1 ? c : a, { key: key(k, 90 + i), under: i & 1 ? a : c, dir: t, rough: 0.7 }, w * 0.85)
      if (big) s.ink(curl(x, y, r * 0.68, d), w * 0.55, { lo: q, key: key(k, 100 + i), taper: 0.5 })
    }
    return
  }
  const down = who.hair === 'long' ? 1 : who.hair === 'short' ? 0 : 0.35, n = who.hair === 'short' ? 2 : 6, r0 = 0.94, r1 = who.hair === 'short' ? 1.09 : 1.3
  // striped hair is a mark of the thirties portraits (research, section 9): bands in two colours and black in turn
  for (let i = n - 1; i >= 0; i--) {
    const outer = lock(z, lerp(r0, r1, (i + 1) / n), down), inner = lock(z, lerp(r0, r1, i / n), down)
    s.shape([...inner, ...flipped(outer)], i % 3 === 1 ? c : i % 3 === 2 ? s.steps(c).dark : a, { key: key(k, 110 + i), under: i & 1 ? a : c, dir: 1.2 * d, rough: 0.7 }, w * (i === n - 1 ? 1 : 0.6))
  }
  if (who.hair === 'bun') {
    const x = b.cx - d * rx * 1.08, y = b.cy - ry * 0.74, r = rx * between(k, 120, 0.34, 0.44), q = s.shape(chorded(oval(x, y, r, r * 0.9, 0.4), key(k, 121), 0.4), a, { key: key(k, 122), under: c, rough: 0.7 }, w)
    s.line(curl(x, y, r * 0.72, d), w * 0.8, c, { lo: q, key: key(k, 123), taper: 0.4 })
  }
  if (who.hair === 'plait') {
    // a rope of leaves over the shoulder, tied with a ribbon
    const run = curve([b.cx - d * rx * 1.12, b.cy + ry * 0.2, b.cx - d * rx * 1.26, b.cy + ry * 0.8, b.cx - d * rx * 1.08, b.cy + ry * 1.5], false, 6), fat = rx * 0.17
    for (let i = 0; i < 7; i++) { const [x, y, t] = along(run, 0.05 + i * 0.135), e = i & 1 ? 1 : -1; s.shape(leaf(x - Math.cos(t + e * 0.7) * fat * 0.95, y - Math.sin(t + e * 0.7) * fat * 0.95, x + Math.cos(t + e * 0.7) * fat * 1.25, y + Math.sin(t + e * 0.7) * fat * 1.25, fat * 1.35, 0.5, 6), i % 3 === 1 ? c : i & 1 ? s.steps(c).dark : a, { key: key(k, 130 + i), under: c, dir: t, rough: 0.6 }, w * 0.75) }
    const [x, y] = along(run, 1), red = s.c(choose(k, 140, ['#d8423f', '#ecbd36', '#2f63b4']))
    for (const e of [-1, 1]) s.shape([x, y - fat * 0.1, x + e * fat * 1.35, y - fat * 0.65, x + e * fat * 1.2, y + fat * 0.6], red, { key: key(k, 141 + e), under: s.black }, w * 0.7)
  }
}
/** Hair that was drawn keeps its outline. Lock lies within lock, two colours and black in turn, down to the skull. */
export function ownHair(s: Stage, z: Skull, who: Sitter, p: Poly) {
  const { k, b, d, w } = z, [a, c] = dyed(s, z, who), h = bounds(p), n = clamp(Math.round((h.w - b.w) / (b.w * 0.07)), 2, 5), kx = Math.min(0.96, (b.w * 0.97) / h.w), ky = clamp((h.y1 - b.y0) / Math.max(1, h.h), 0.5, 0.97)
  for (let i = 0; i < n; i++) { const t = i / n, q = scaled(p, b.cx, h.y1, lerp(1, kx, t), lerp(1, ky, t)); s.shape(q, i % 3 === 1 ? c : i % 3 === 2 ? s.steps(c).dark : a, { key: key(k, 110 + i), under: i & 1 ? a : c, dir: 1.3 * d, rough: 0.7 }, w * (i ? 0.6 : 1.1)) }
  // where it hangs beside the neck it is dark, and combed
  if (h.y1 > b.cy + b.h * 0.2) for (const q of toward(scaled(p, b.cx, h.y1, kx, ky), b.cx, b.y1 - b.h * 0.2, 1, 0, b.cx, 9999)) s.stripes(s.plane(q, s.steps(a).dark, { key: key(k, 118), under: c, dir: 1.5, rough: 0.7 }), 1.5 + 0.12 * d, b.w * 0.07, w * 0.7, c, { late: 0.2, dry: 0.35 })
}
const curl = (x: number, y: number, r: number, d: number): Poly => { const p: Poly = []; for (let i = 0; i <= 13; i++) { const a = i * 0.72, q = r * (1 - i / 14.5); p.push(x + Math.cos(a) * q * d, y + Math.sin(a) * q) } return curve(p, false, 3) }

/** What falls over the forehead, or the hat. */
export function hairOver(s: Stage, z: Skull, who: Sitter) {
  const { k, b, out, d, P, ve, w } = z, [a, c] = dyed(s, z, who)
  if (who.hat) return (who.hat === 'boater' ? boater : who.hat === 'beret' ? beret : bicorne)(s, z)
  const part = between(k, 150, -0.35, 0.3), high = who.hair === 'short' ? 0.75 : 1
  const cut = splitAlong(out, curve([...P(-1.5, ve * high + 0.02), ...P(-0.8, ve * 0.62 * high), ...P(-0.3, ve * 0.38 * high), ...P(part, ve * 0.19), ...P(0.45, ve * 0.42 * high), ...P(0.85, ve * 0.64 * high), ...P(1.5, ve * 0.8 * high)], false, 5, new Set([3])))
  if (!cut) return
  const cap = centre(cut[0])[1] < centre(cut[1])[1] ? cut[0] : cut[1], [px, py] = P(part, 0), [one, two] = split(cap, px, py, between(k, 151, -0.15, 0.15), 1), side = d > 0 ? [two, one] : [one, two]
  side.forEach((list, i) => { for (const q of list) { const p = s.shape(q, i ? c : a, { key: key(k, 152 + i), under: i ? a : c, dir: (i ? -0.5 : 0.5) * d, rough: 0.7 }, w * 0.85); s.stripes(p, (d > 0) === !i ? 2.5 : 0.62, b.w * 0.052, w * 0.75, i ? null : c, { late: 0.2, dry: 0.35 }) } })
}

/** Beard and moustache, combed in waves. The mouth stays in sight. */
export function beard(s: Stage, z: Skull, who: Sitter) {
  const { k, P, vm, w, b } = z, [a, c] = dyed(s, z, who), long = between(k, 160, 1.08, 1.26)
  const p = curve([...P(-0.93, vm - 0.2), ...P(-0.9, 0.86), ...P(-0.5, lerp(1, long, 0.7)), ...P(0.02, long), ...P(0.55, lerp(1, long, 0.7)), ...P(0.92, 0.86), ...P(0.95, vm - 0.18), ...P(0.6, vm - 0.0), ...P(0.38, vm + 0.12), ...P(0, vm + 0.135), ...P(-0.38, vm + 0.12), ...P(-0.6, vm - 0.0)], true, 4, new Set([0, 6]))
  const q = s.shape(p, a, { key: key(k, 161), under: c, dir: 1.55, rough: 0.75, }, w)
  if (b.w > 110) for (let i = 0; i < 9; i++) { const u = -0.82 + i * 0.205, [x0, y0] = P(u * 0.95, vm + 0.13 - Math.abs(u) * 0.2), [x1, y1] = P(u * 0.62, lerp(1, long, 1 - Math.abs(u) * 0.75) - 0.02), g = b.w * 0.022; if (inside(p, (x0 + x1) / 2, (y0 + y1) / 2)) s.line(curve([x0, y0, lerp(x0, x1, 0.33) + g, lerp(y0, y1, 0.33), lerp(x0, x1, 0.66) - g, lerp(y0, y1, 0.66), x1, y1], false, 4), w * 0.75, i % 3 === 1 ? c : null, { on: q, key: key(k, 170 + i), taper: 0.5, dry: 0.25 }) }
  for (const e of [-1, 1]) s.shape(leaf(...P(e * 0.02, vm - 0.055), ...P(e * 0.52, vm - 0.02 + between(k, 162 + e, -0.05, 0.03)), b.w * 0.085, 0.35, 7), e > 0 ? c : a, { key: key(k, 164 + e), under: s.black, dir: 0.3 * e }, w * 0.8)
}

export function ear(s: Stage, { k, P, d, w, b, ve, vn }: Skull, who: Sitter, c: RGB) {
  const { w: W, h: H } = b, [x, y] = P(-0.985, lerp(ve, vn, 0.4)), rx = W * 0.058, ry = H * 0.085
  s.shape(curve([x + d * rx * 0.6, y - ry, x - d * rx, y - ry * 0.9, x - d * rx * 1.25, y - ry * 0.1, x - d * rx * 0.5, y + ry * 0.75, x + d * rx * 0.5, y + ry], true, 5, new Set([0, 4])), c, { key: key(k, 50), under: s.black }, w * 0.8)
  s.ink(curve([x + d * rx * 0.3, y - ry * 0.5, x - d * rx * 0.6, y - ry * 0.35, x - d * rx * 0.3, y + ry * 0.25, x + d * rx * 0.2, y + ry * 0.3]), w * 0.6, { key: key(k, 51), taper: 0.6 })
  if (!who.ring) return
  const t = chance(k, 53), long = rx * between(k, 52, 1.1, 2.4), gold = s.c(choose(k, 54, ['#ecbd36', '#d8423f', '#8fbada', '#3f8c5c'])), ex = x - d * rx * 0.1, ey = y + ry * 1.3
  if (t < 0.4) s.shape(oval(ex, ey + rx * 0.5, rx * 0.62), gold, { key: key(k, 55), under: s.black }, w * 0.6)
  else if (t < 0.7) s.shape([ex, ey - rx * 0.3, ex + rx * 0.7, ey + long * 0.5, ex, ey + long, ex - rx * 0.7, ey + long * 0.5], gold, { key: key(k, 55), under: s.black }, w * 0.6)
  else s.line(oval(ex, ey + rx * 0.9, rx * 0.85, rx * 1.15), w * 0.8, gold, { closed: true, key: key(k, 55), dry: 0 })
}

/* ------------------------------------------------------------------ hats */

const FELT = ['#2f63b4', '#c9372a', '#1f1b18', '#33705a', '#46366f', '#d9a53a'] as const
function boater(s: Stage, { k, b, d, P, w }: Skull) {
  const main = s.c(choose(k, 90, FELT)), ribbon = s.c(choose(k, 91, ['#ecbd36', '#ece9dd', '#d8423f'])), st = s.steps(main), tip = between(k, 92, -0.05, 0.05), crown: Poly = [...P(-0.72, 0.12), ...P(-0.62, -0.13 + tip), ...P(-0.1, -0.21), ...P(0.5, -0.15 - tip), ...P(0.66, 0.10)]
  s.shape(crown, main, { key: key(k, 93), under: s.black, dir: 1.4, rough: 0.6 }, w)
  for (const q of split(crown, ...P(0.18, 0), 0.1, 1)[d > 0 ? 0 : 1]) s.plane(q, st.light, { key: key(k, 94), under: main, dir: 1.7, rough: 0.7 })
  s.shape([...P(-0.73, 0.12), ...P(-0.70, 0.045), ...P(0.63, 0.03), ...P(0.66, 0.10)], ribbon, { key: key(k, 95), under: s.black }, w * 0.8)
  const brim = s.shape(curve([...P(-1.32, 0.17), ...P(-0.7, 0.105), ...P(0.6, 0.085), ...P(1.28, 0.10), ...P(1.22, 0.15), ...P(0.5, 0.165), ...P(-0.6, 0.19), ...P(-1.26, 0.225)], true, 4, new Set([0, 3, 4, 7])), main, { key: key(k, 96), under: s.black, dir: 0.1, rough: 0.6 }, w)
  s.stripes(brim, 1.2, b.w * 0.07, w * 0.7, st.light, { dry: 0.4 })
  if (chance(k, 89) < 0.35) return
  // a flower or a feather stuck in the band
  const [x, y] = P(0.44, 0.02), q = b.w * 0.075
  if (chance(k, 88) < 0.4) { const f = s.shape(leaf(x, y + q, ...P(0.95, -0.34), q * 1.5, 0.45, 8), s.c('#3f8c5c'), { key: key(k, 97), under: s.black }, w * 0.7); s.stripes(f, 0.5 * d, q * 0.5, w * 0.5, s.cream, { late: 0.1 }); return }
  for (let i = 0; i < 5; i++) { const a = i * 1.257 + chance(k, 97); s.shape(leaf(x, y, x + Math.cos(a) * q * 1.5, y + Math.sin(a) * q * 1.5, q * 0.95, 0.6, 5), s.c(i & 1 ? '#ead0dc' : '#d8423f'), { key: key(k, 98 + i), under: s.black }, w * 0.5) }
  s.line([x - 1, y, x + 1, y + 1], q * 0.8, s.c('#ecbd36'), { taper: 0, swell: 0, dry: 0 })
}
function beret(s: Stage, { k, b, d, P, w }: Skull) {
  const main = s.c(choose(k, 90, FELT)), st = s.steps(main), tip = between(k, 92, -0.04, 0.05)
  const p = curve([...P(-1.02, 0.17), ...P(-1.22, 0.0 + tip), ...P(-0.72, -0.17 + tip), ...P(0.12, -0.215), ...P(0.86, -0.08 - tip), ...P(0.86, 0.13)], true, 5, new Set([0, 5]))
  s.shape(p, main, { key: key(k, 93), under: s.black, dir: 0.4 * d, rough: 0.65 }, w * 1.1)
  for (const q of toward(p, ...P(-0.05, -0.05), 0.55 * d, 1, ...P(-3, 0))) { const e = s.plane(q, st.dark, { key: key(k, 94), under: main, dir: 1.0 * d, rough: 0.7 }); s.stripes(e, 0.5 * d, b.w * 0.075, w * 0.8, st.light, { late: 0.3, dry: 0.35 }) }
  s.shape([...P(-0.99, 0.18), ...P(-0.9, 0.10), ...P(0.84, 0.06), ...P(0.9, 0.14)], s.c(choose(k, 91, ['#1f1b18', '#ecbd36', '#ece9dd'])), { key: key(k, 95), under: main }, w * 0.8)
  s.ink([...P(-0.05, -0.2), ...P(0.02, -0.29)], w * 1.4, { key: key(k, 96), taper: 0 })
}
function bicorne(s: Stage, { k, b, P, w }: Skull) {
  const main = s.c(choose(k, 90, ['#1f1b18', '#1c2b66', '#1f1b18', '#8c2b2a'])), p = curve([...P(-1.42, 0.20), ...P(-0.85, 0.0), ...P(-0.1, -0.29), ...P(0.72, -0.08), ...P(1.4, 0.12), ...P(0.7, 0.115), ...P(-0.05, 0.075), ...P(-0.8, 0.155)], true, 5, new Set([0, 4])), hat = s.shape(p, main, { key: key(k, 93), under: s.c('#6b4a36'), dir: 0.2, rough: 0.6 }, w)
  s.line(curve([...P(-1.3, 0.165), ...P(-0.8, 0.02), ...P(-0.08, -0.235), ...P(0.68, -0.045), ...P(1.26, 0.105)], false, 5), w * 0.8, s.c(choose(k, 91, ['#ece9dd', '#ecbd36'])), { on: hat, key: key(k, 94), dry: 0.2 })
  const [x, y] = P(between(k, 95, -0.2, 0.35), 0.0), r = b.w * 0.075
  s.shape(oval(x, y, r), s.c('#d8423f'), { key: key(k, 96), under: s.black }, w * 0.7); s.shape(oval(x, y, r * 0.5), s.c('#ece9dd'), { key: key(k, 97), under: s.black }, w * 0.5)
}

/** The hat they drew: crown and brim one thing, two colours that meet in the middle, and a loud ribbon. */
export function topper(s: Stage, k: number, hats: readonly Hat[], skull: Bounds, w: number, place: (p: Poly) => Poly = (p) => p) {
  const h = worn(hats, skull, place)
  if (!h) return
  const b = bounds(h.crown), main = h.tint ? s.tint(h.tint) : s.c(choose(k, 90, FELT)), st = s.steps(main), loud = [s.c('#ecbd36'), s.c('#ece9dd'), s.c('#d8423f')].filter((c) => Math.hypot(c[0] - main[0], c[1] - main[1], c[2] - main[2]) > 0.4), ribbon = loud[Math.floor(chance(k, 91) * loud.length)] ?? s.cream
  s.shape(h.crown, main, { key: key(k, 93), under: s.black, dir: 1.4, rough: 0.6 }, w)
  for (const q of toward(h.crown, b.cx + s.lee * b.w * 0.06, b.cy, 0.1, 1, b.cx - s.lee * 9999, b.cy)) s.plane(q, st.light, { key: key(k, 94), under: main, dir: 1.7, rough: 0.7 })
  const y = h.rim ? h.low : b.y1, t = clamp(b.h * 0.26, w * 1.6, skull.h * 0.16)
  for (const q of within(h.crown, [b.x0 - 9, y - t * 1.15, b.x1 + 9, y - t * 0.95, b.x1 + 9, y + 9, b.x0 - 9, y + 9])) s.shape(q, ribbon, { key: key(k, 95), under: s.black }, w * 0.8)
  if (h.rim) {
    const r = bounds(h.rim), n = h.rim.length >> 1, half = clamp(skull.h * 0.055, w * 0.9, 11), run: Poly = []
    for (let i = 0; i < 5; i++) { const x = r.x0 + (r.w * i) / 4; let y0 = r.cy, d = 1e9; for (let j = 0; j < n; j++) { const e = Math.abs(h.rim[j * 2]! - x); if (e < d) { d = e; y0 = h.rim[j * 2 + 1]! } } run.push(x, y0) }
    const f = s.shape(band(curve(run, false, 3), (u) => half * (0.75 + 0.5 * Math.sin(Math.PI * u))), st.dark, { key: key(k, 96), under: s.black, dir: 0.1, rough: 0.6 }, w)
    if (skull.w > 60) s.stripes(f, 1.2, skull.w * 0.09, w * 0.7, st.light, { dry: 0.4 })
  }
  // a feather, a bobble, a flower: whatever else was on it
  for (const [i, p] of h.rest.entries()) s.shape(simplify(p, 1.5, true), i & 1 ? main : ribbon, { key: key(k, 97 + i), under: s.black }, w * 0.8)
}

/* ------------------------------------------------------------------ clothes */

const DRESS: [main: string, other: string, trim: string, line: string][] = [
  ['#c9372a', '#1f1b18', '#ece9dd', '#ece9dd'], ['#2f63b4', '#1f1b18', '#ecbd36', '#ece9dd'], ['#33705a', '#46291e', '#ead0dc', '#ecbd36'], ['#6d5aa6', '#1c2b66', '#ecbd36', '#ece9dd'], ['#1f1b18', '#8c2b2a', '#ece9dd', '#d9812c'], ['#d9a53a', '#2f63a8', '#1f1b18', '#8c2b2a'], ['#ece9dd', '#1f1b18', '#d8423f', '#2f63b4'], ['#5f7d8c', '#2b2430', '#e39a62', '#ece9dd'],
]
/** Neck, collar and a dress whose two halves were not cut from the same bolt. */
export function bust(s: Stage, { k, b, d, w }: Skull, who: Sitter, C: { near: RGB; near2: RGB; far: RGB; far2: RGB }, ownL?: Poly, ownR?: Poly) {
  const { w: W, h: H, cx, y1 } = b, ys = Math.min(y1 + H * 0.13, 770), sh = Math.min(W * 0.86, 330), foot = 850, g = choose(k, 200, DRESS), main = s.c(g[0]), other = s.c(g[1]), trim = s.c(g[2]), slope = between(k, 201, -0.03, 0.05) * H, L = cx - sh, R = cx + sh, mx = cx + d * W * between(k, 202, 0.02, 0.1)
  // shoulders that were drawn are worn as they are; one side alone is mirrored
  const mirror = (p?: Poly) => p?.map((v, i) => (i & 1 ? v : 2 * cx - v)), oL = ownL ?? mirror(ownR), oR = ownR ?? mirror(ownL), worn = (p: Poly): Poly => [mx, ys + H * 0.10, ...p, p[p.length - 2]!, foot, mx - d * W * 0.04, foot]
  const left: Poly = oL ? worn(oL) : curve([mx, ys + H * 0.10, cx - W * 0.2, ys - H * 0.005, cx - W * 0.5, ys + H * 0.05 + slope, L, ys + H * 0.17 + slope, L - W * 0.1, foot, mx - d * W * 0.04, foot], true, 4, new Set([0, 1, 4, 5]))
  const rightSide: Poly = oR ? worn(oR) : curve([mx, ys + H * 0.10, cx + W * 0.2, ys - H * 0.005, cx + W * 0.5, ys + H * 0.045 - slope, R, ys + H * 0.15 - slope, R + W * 0.12, foot, mx - d * W * 0.04, foot], true, 4, new Set([0, 1, 4, 5]))
  const [near, far] = d > 0 ? [left, rightSide] : [rightSide, left], p = s.shape(near, main, { key: key(k, 203), under: s.black, dir: d > 0 ? 1.9 : 1.2, rough: 0.55 }, w * 1.15)
  s.shape(far, other, { key: key(k, 204), under: main, dir: d > 0 ? 1.1 : 2.0, rough: 0.55 }, w * 1.15)
  const cloth = chance(k, 205)
  if (cloth < 0.36) s.stripes(p, d > 0 ? 1.95 : 1.2, W * 0.088, w * 1.2, s.c(g[3]), { late: 0.03 })
  else if (cloth < 0.56) s.checks(p, W * 0.12, other, 0.35 * d)
  else if (cloth < 0.8) s.lozenges(p, W * 0.17, W * 0.26, [other, trim, s.c('#8fbada')], 0.1 * d)
  else s.dots(p, W * 0.13, W * 0.026, s.c(g[3]))
  for (const q of split(far, cx + d * W * 0.52, ys, d * 0.18, 1)[d > 0 ? 0 : 1]) { const e = s.plane(q, s.steps(main).dark, { key: key(k, 206), under: other, dir: 1.4, rough: 0.6 }); if (chance(k, 207) < 0.7) s.stripes(e, d > 0 ? 0.5 : 2.6, W * 0.075, w * 0.9, trim, { late: 0.15 }) }
  // neck: a column with a lit and a shaded side, set in at an angle
  const nw = oL && oR ? clamp((Math.abs(oL[0]! - cx) + Math.abs(oR[0]! - cx)) / 2, W * 0.1, W * 0.32) : W * 0.17, top = y1 - H * 0.16, lean = between(k, 208, -0.04, 0.04) * W, neck: Poly = [cx - nw * 1.02 + lean, top, cx + nw + lean, top, cx + nw * 1.12, ys + H * 0.03, mx, ys + H * 0.12, cx - nw * 1.18, ys + H * 0.03], nk = s.shape(neck, C.near2, { key: key(k, 209), under: s.black, dir: 1.5, rough: 0.6 }, w)
  for (const a of split(neck, mx + lean, top, -0.06 * d, 1)[d > 0 ? 0 : 1]) s.plane(a, C.far2, { key: key(k, 210), under: s.black, dir: 1.6, rough: 0.7 })
  s.hatch(cx - d * nw * 0.45, ys - H * 0.03, 0.25, 4, H * 0.022, nw * 0.7, w * 0.5, null, { lo: nk }, key(k, 211))
  const kind = who.beard && who.collar === 'beads' ? 'points' : who.collar
  if (kind === 'ruff') {
    // a pleated ring, dark in every second fold
    for (let i = 0; i < 9; i++) { const a = lerp(Math.PI - 0.12, 0.12, i / 8), z0 = lerp(Math.PI - 0.12, 0.12, (i + 1) / 8), c = (t: number, r: number): [number, number] => [cx + Math.cos(t) * W * r, ys - H * 0.03 + Math.sin(t) * H * r * 0.42]; if (i < 8) s.shape([...c(a, 0.17), ...c(z0, 0.17), ...c(z0, 0.42), ...c((a + z0) / 2, 0.47), ...c(a, 0.42)], i & 1 ? s.c('#a9a6c0') : s.cream, { key: key(k, 220 + i), under: s.black, dir: a, rough: 0.6 }, w * 0.7) }
  } else if (kind === 'beads') {
    const run = curve([cx - nw * 1.25, ys - H * 0.0, cx - nw * 0.7, ys + H * 0.10, mx, ys + H * 0.155, cx + nw * 0.8, ys + H * 0.10, cx + nw * 1.25, ys - H * 0.0], false, 5), c = s.c(choose(k, 212, ['#ecbd36', '#d8423f', '#8fbada', '#ece9dd']))
    for (let i = 0; i < 9; i++) { const [x, y] = along(run, (i + 0.5) / 9); s.shape(oval(x, y, W * 0.028 * between(k, 213 + i, 0.85, 1.2)), i % 3 === 1 ? s.steps(c).dark : c, { key: key(k, 220 + i), under: s.black }, w * 0.55) }
  } else if (kind === 'scarf') {
    const c = s.c(choose(k, 212, ['#d8423f', '#ecbd36', '#3f8c5c', '#2f63b4'])), q = s.shape([cx - nw * 1.35, ys - H * 0.055, cx + nw * 1.3, ys - H * 0.07, cx + nw * 1.45, ys + H * 0.03, cx - nw * 1.4, ys + H * 0.05], c, { key: key(k, 213), under: s.black, dir: 0.1 }, w)
    s.dots(q, W * 0.055, W * 0.01, s.cream)
    for (const e of [-1, 1]) s.shape([mx, ys + H * 0.01, mx + e * W * 0.17, ys + H * between(k, 214 + e, 0.16, 0.24), mx + e * W * 0.04, ys + H * 0.22], e > 0 ? c : s.steps(c).dark, { key: key(k, 216 + e), under: s.black, rough: 0.6 }, w * 0.85)
  } else for (const e of [-1, 1]) s.shape([cx + e * nw * 1.05, ys - H * 0.03, cx + e * W * 0.36, ys + H * 0.045, cx + e * W * 0.17 + (mx - cx) * 0.5, ys + H * 0.18, mx, ys + H * 0.10], e === d ? s.steps(trim).light : trim, { key: key(k, 111 + e), under: s.black, dir: 0.4 * e, rough: 0.6 }, w * 0.9)
}
