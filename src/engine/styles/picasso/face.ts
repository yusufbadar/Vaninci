/**
 * One face seen twice: a profile line runs down through the front view, and each half gets its own eye, its own
 * colour and its own idea of where the light is. The visitor's outline, eyes and mouth stay where they were put;
 * the profile threads between them. Order of work follows the researcher's nine steps (docs/research/picasso.md, 9).
 * Who it is (sitter.ts: hair, hat, beard, clothes) belongs to the drawing, so no two visitors get the same person.
 */
import type { RGB } from '../../types.ts'
import { type Bounds, type Poly, area, beside, between, bounds, centre, chance, chorded, clamp, curve, flipped, hull, inside, key, lerp, oval, right, scaled, splitAlong, toward, turned, within } from './geom.ts'
import type { Plane } from './sheet.ts'
import { grin } from './people.ts'
import { type Stage, shade } from './stage.ts'
import { beard, bust, ear, hairBehind, hairOver, ownHair, sitterOf } from './sitter.ts'

export interface Head {
  key: number
  out: Poly
  eyeL?: number[]
  eyeR?: number[]
  /** left corner, middle, right corner */
  mouth?: number[]
  tint: RGB | null
  /** neck, shoulders and dress below it */
  bust: boolean
  hair: boolean
  /** settled by the drawing; without it the key decides */
  man?: boolean
  /** no hat but one that was drawn */
  bare?: boolean
  /** the colour they gave the hair */
  dye?: RGB
  /** what the visitor drew of it themselves: hair as one shape, the line over either shoulder, a mouth wide open */
  mane?: Poly
  left?: Poly
  right?: Poly
  cry?: Poly
}

/** Skin on the near side, skin on the far side, and what plays against them. Day colours. */
interface Flesh { near: string; near2: string; far: string; far2: string; nose: string; socket: string; cheek: string; lip: string; lip2: string; iris: string; iris2: string }
const FLESH: Flesh[] = [
  { near: '#ecd3dd', near2: '#c7a2c6', far: '#ecbd36', far2: '#d9812c', nose: '#3f8c5c', socket: '#8fbada', cheek: '#d8423f', lip: '#c2281d', lip2: '#5f2a5c', iris: '#2f7f5f', iris2: '#2a5fb0' },
  { near: '#efc0a8', near2: '#d08c7c', far: '#7fb2cf', far2: '#2f63a8', nose: '#ece9dd', socket: '#a9c79a', cheek: '#c9482a', lip: '#a02a22', lip2: '#1c2b66', iris: '#2a5fb0', iris2: '#8c2b2a' },
  { near: '#f1efe6', near2: '#aeb0c4', far: '#e39a62', far2: '#b9502c', nose: '#3a72c0', socket: '#cfc1e6', cheek: '#e6909a', lip: '#b8231c', lip2: '#5c2030', iris: '#3a72c0', iris2: '#2f7f5f' },
  { near: '#f0d59a', near2: '#cf9a4a', far: '#7fae8c', far2: '#33705a', nose: '#d8423f', socket: '#ead0dc', cheek: '#e08a62', lip: '#b8231c', lip2: '#46366f', iris: '#7a3a1c', iris2: '#2a5470' },
  { near: '#dccde1', near2: '#a48fc4', far: '#ece9dd', far2: '#9d9fb4', nose: '#d8423f', socket: '#ecbd36', cheek: '#e6909a', lip: '#c2281d', lip2: '#1f1b18', iris: '#2f7f5f', iris2: '#3a72c0' },
  { near: '#efe0b4', near2: '#cba35e', far: '#34457c', far2: '#1c2349', nose: '#d98f9b', socket: '#7fae8c', cheek: '#c9482a', lip: '#b8231c', lip2: '#e6909a', iris: '#2f63a8', iris2: '#ecbd36' },
  { near: '#bcd0d8', near2: '#6f93ab', far: '#8a3a30', far2: '#4a1f22', nose: '#ece9dd', socket: '#ecbd36', cheek: '#d9812c', lip: '#c2281d', lip2: '#f0c0b0', iris: '#33705a', iris2: '#1c2b66' },
  { near: '#ead7cf', near2: '#b98d86', far: '#55765e', far2: '#263c33', nose: '#ecbd36', socket: '#c9b3e0', cheek: '#c9482a', lip: '#a02a22', lip2: '#ece9dd', iris: '#1c2b66', iris2: '#a8542f' },
]
/** Share of the head's height at which hands usually put eyes and mouth; used only when the visitor left them out. */
const EYES = 0.40, MOUTH = 0.70

/** Everything the parts of a head need to know about each other. */
export interface Skull {
  k: number
  b: Bounds
  out: Poly
  /** which way the profile looks */
  d: number
  /** a point by its place in the head: u from the profile line, 1 at the far edge; v down the height */
  P: (u: number, v: number) => [number, number]
  /** heights of eyes, nose tip and mouth */
  ve: number
  vn: number
  vm: number
  /** line weight */
  w: number
  /** the colour that was given to the hair */
  dye?: RGB
}

export function head(s: Stage, h: Head) {
  const k = h.key, b = bounds(h.out), W = b.w, H = b.h, S = Math.min(W, H)
  if (S < 8) return
  const big = S > 150, mid = S > 62
  // the drawn features decide, within reason
  const eL = h.eyeL ?? [b.cx - W * 0.17, b.y0 + H * EYES], eR = h.eyeR ?? [b.cx + W * 0.17, b.y0 + H * EYES]
  const ve = clamp(((eL[1]! + eR[1]!) / 2 - b.y0) / H, 0.2, 0.58), m = h.mouth ?? [b.cx - W * 0.17, b.y0 + H * MOUTH, b.cx, b.y0 + H * (MOUTH + 0.03), b.cx + W * 0.17, b.y0 + H * MOUTH]
  const vm = clamp(((m[1]! + m[3]! * 2 + m[5]!) / 4 - b.y0) / H, ve + 0.16, 0.9), vn = lerp(ve, vm, 0.62)
  const d = chance(k, 1) < 0.5 ? 1 : -1, x0 = clamp((eL[0]! + eR[0]!) / 2, b.cx - W * 0.16, b.cx + W * 0.16), lean = between(k, 2, -0.07, 0.07)
  const P = (u: number, v: number): [number, number] => [x0 + d * u * W * 0.5 + (v - ve) * lean * W, b.y0 + v * H]
  const f = FLESH[Math.floor(chance(k, 3) * FLESH.length)]!, out = big ? chorded(h.out, k, 0.5, 0.045) : h.out, w = clamp(S * 0.02, 2.4, 9.5), n0 = s.planes.length
  const z: Skull = { k, b, out, d, P, ve, vn, vm, w, dye: h.dye }, born = sitterOf(k, h.man), someone = h.bare ? { ...born, hat: '' as const } : born, who = h.mane ? { ...someone, hat: '' as const, beard: someone.beard && bounds(h.mane).y1 < b.cy + H * 0.1 } : h.cry ? { ...someone, beard: false } : someone
  const t = h.tint ? s.steps(s.tint(h.tint)) : null
  const C = { near: t ? t.light : s.c(f.near), near2: t ? t.dark : s.c(f.near2), far: t ? t.main : s.c(f.far), far2: t ? t.dark : s.c(f.far2), nose: t ? t.partner : s.c(f.nose), socket: s.c(f.socket) }

  if (h.mane && mid) ownHair(s, z, who, h.mane); else if (h.hair && mid) hairBehind(s, z, who)
  if (h.bust) bust(s, z, who, C, h.left, h.right)

  /* the two halves */
  const jut = between(k, 4, 0.27, 0.38)
  const profile = curve([
    ...P(-0.10, -0.08), ...P(-0.05, 0.02), ...P(0.02, ve * 0.45), ...P(0.07, ve - 0.10), ...P(-0.01, ve + 0.005), ...P(jut, vn), ...P(0.08, vn + 0.035), ...P(0.19, vm - 0.035), ...P(0.09, vm + 0.005), ...P(0.17, vm + 0.05),
    ...P(0.05, vm + 0.085), ...P(0.13, lerp(vm, 1, 0.72)), ...P(0.02, 1.02), ...P(0.0, 1.1),
  ], false, 6, new Set([5, 6, 8]))
  const dirFar = d > 0 ? 1.2 : 1.9, dirNear = d > 0 ? 1.85 : 1.25
  const whole = s.plane(out, C.far, { under: s.cream, dir: dirFar, key: key(k, 10), rough: 0.55 })
  const cut = splitAlong(out, profile)
  let near = cut ? cut.find((q) => inside(q, ...P(-0.6, 0.5))) ?? cut[0] : null
  const far = cut ? cut.find((q) => q !== near)! : out
  if (cut && !inside(near!, ...P(-0.45, 0.5)) && Math.abs(area(near!)) < Math.abs(area(far)) * 0.12) near = null

  if (big) {
    // the far side turns away: its edge falls into shadow, its jaw into another colour
    for (const q of right(far, ...P(0.66 + between(k, 5, -0.08, 0.06), 0.5), ...dirOf(P, [0.72, 0], [0.54, 1], d))) { const e = s.plane(q, C.far2, { under: C.far, dir: dirFar, key: key(k, 11), rough: 0.7 }); if (chance(k, 130) < 0.4) s.stripes(e, 1.571 + 0.9 * d, W * 0.05, w * 0.6, null, { late: 0.25 }) }
    const jaw = splitAlong(far, curve([...P(0.02, vm + 0.02), ...P(0.34, vm - 0.01), ...P(0.8, vn - 0.04), ...P(1.4, vn - 0.13)]))
    if (jaw) s.plane(centre(jaw[0])[1] > centre(jaw[1])[1] ? jaw[0] : jaw[1], chance(k, 6) < 0.5 ? C.nose : s.steps(C.far).light, { under: s.black, dir: 0.5 * d, key: key(k, 12), rough: 0.6 })
    // a socket of another colour round the far eye
    for (const q of within(far, [...P(0.03, ve - 0.13), ...P(0.45, ve - 0.17), ...P(1.3, ve - 0.10), ...P(1.3, ve + 0.05), ...P(0.42, ve + 0.135), ...P(0.1, ve + 0.08)])) s.plane(q, C.socket, { under: s.cream, dir: 0.15 * d, key: key(k, 13), rough: 0.75 })
  }
  let nearPlane: Plane | null = null
  if (near) {
    nearPlane = s.plane(near, C.near, { under: shade(C.near2, -0.1), dir: dirNear, key: key(k, 14), rough: 0.5 })
    if (big) {
      const brow = splitAlong(near, curve([...P(-1.5, ve - 0.02), ...P(-0.75, ve - 0.13), ...P(-0.3, ve - 0.17), ...P(0.4, ve - 0.06)]))
      if (brow) s.plane(centre(brow[0])[1] < centre(brow[1])[1] ? brow[0] : brow[1], shade(C.near, 0.05), { under: C.near2, dir: 0.25 * d, key: key(k, 15), rough: 0.7 })
      const jaw = splitAlong(near, curve([...P(0.4, vm + 0.03), ...P(-0.12, vm + 0.015), ...P(-0.5, vm + 0.02), ...P(-0.8, vn - 0.02), ...P(-1.5, ve + 0.1)]))
      if (jaw) s.plane(centre(jaw[0])[1] > centre(jaw[1])[1] ? jaw[0] : jaw[1], C.near2, { under: s.black, dir: 2.4 * d, key: key(k, 16), rough: 0.7 })
      if (chance(k, 131) < 0.3) {
        // the cheek: one round thing among the angles
        const [qx, qy] = P(-0.42, lerp(ve, vm, 0.56)), r = W * between(k, 7, 0.07, 0.09)
        s.plane(oval(qx, qy, r * 1.08, r, 0.3), s.c(f.cheek), { under: C.near, dir: 0.8, key: key(k, 17), rough: 0.85 })
      } else for (const q of within(near, [...P(-0.98, ve + 0.10), ...P(-0.56, ve + 0.135), ...P(-0.13, vn + 0.01), ...P(-0.34, vm - 0.015), ...P(-0.8, vn + 0.07)])) {
        // or a plate of bone, scored with a comb
        const e = s.plane(q, chance(k, 132) < 0.5 ? s.c(f.cheek) : s.steps(C.near).dark, { under: C.near, dir: 0.9 * d, key: key(k, 17), rough: 0.8 })
        if (chance(k, 133) < 0.65) s.stripes(e, 1.571 - 0.75 * d, W * 0.042, w * 0.6, null, { late: 0.35, dry: 0.3 })
      }
    }
    // the shadow side of the nose: a wedge from the brow to the wing
    const manner = chance(k, 134)
    if (mid) for (const q of within(near, [...P(0.0, ve - 0.03), ...P(jut * 0.98, vn - 0.004), ...P(0.07, vn + 0.032), ...P(-0.17, vn + 0.012)])) {
      const p = s.plane(q, C.nose, { under: C.near, dir: 1.3, key: key(k, 18), rough: 0.6 })
      if (!big || !p) continue
      if (manner < 0.45) s.hatch(...P(-0.04, lerp(ve, vn, 0.68)), d > 0 ? 0.55 : Math.PI - 0.55, 5, H * 0.030, W * 0.12, w * 0.55, chance(k, 8) < 0.5 ? s.black : s.c(f.cheek), { lo: nearPlane, hi: p }, key(k, 19))
      else if (manner < 0.75) s.stripes(p, 1.571 - 0.34 * d, W * 0.045, w * 0.62, null, { late: 0.1 })
      else for (const r of toward(q, ...P(0.0, ve), ...dirOf(P, [0, ve], [jut * 0.55, vn], d), ...P(0.9, vn))) s.plane(r, s.steps(C.nose).light, { under: C.nose, dir: 1.2, key: key(k, 135), rough: 0.7 })
    }
  }
  if (h.hair && mid && who.beard) beard(s, z, who)
  if (h.cry && mid) scream(s, z, h.cry, f); else mouth(s, z, m, near, f, big, mid)

  /* the eyes: never a pair */
  const [eA, eB] = d > 0 ? [eL, eR] : [eR, eL], gap = Math.abs(eR[0]! - eL[0]!), wide = clamp(gap * 0.84, W * 0.17, W * 0.36)
  if (mid) {
    eye(s, key(k, 30), eA[0]!, eA[1]! + H * 0.012, wide, wide * between(k, 31, 0.46, 0.60), between(k, 32, -0.14, 0.10) * d, d, 'almond', s.c(f.iris), w, big, C.socket)
    eye(s, key(k, 33), eB[0]! - d * W * 0.01, eB[1]! - H * between(k, 34, 0.02, 0.055), wide * between(k, 35, 0.60, 0.76), wide * between(k, 36, 0.36, 0.50), between(k, 37, -0.5, -0.12) * d, d, chance(k, 38) < 0.62 ? 'wedge' : 'round', s.c(f.iris2), w * 0.95, big, C.far2)
  } else for (const [i, e] of [eA, eB].entries()) { s.line(oval(e[0]!, e[1]!, Math.max(1.6, S * 0.03)), Math.max(2.2, S * 0.05), s.black, { closed: true, dry: 0 }); if (S > 34) s.line([e[0]! - S * 0.1, e[1]! - S * (0.09 + i * 0.03), e[0]! + S * 0.1, e[1]! - S * (0.09 + i * 0.05)], Math.max(1.4, S * 0.028), s.black) }

  /* the lines that hold it: brow and nose are one sweep, lips bulge on the same line */
  if (near && mid) {
    const inner = curve([...P(-0.80, ve - 0.06), ...P(-0.46, ve - 0.155), ...P(-0.12, ve - 0.13), ...P(-0.01, ve + 0.02), ...P(jut * 0.55, lerp(ve, vn, 0.55)), ...P(jut, vn), ...P(0.17, vn + 0.032), ...P(0.05, vn + 0.026)], false, 6, new Set([5]))
    s.ink(big ? inner : inner.slice(Math.floor(inner.length / 4) * 2), w * 1.1, { key: key(k, 40), swell: 0.5, taper: 0.5 })
    if (big) { s.ink(slice(profile, -Infinity, P(0, ve - 0.09)[1]), w * 0.7, { key: key(k, 41), swell: 0.5, dry: 0.4, taper: 0.4 }); if (!who.beard) s.ink(slice(profile, b.y0 + H * (vn + 0.045), b.y0 + H * 0.985), w * 0.85, { key: key(k, 42), swell: 0.45, taper: 0.3 }) }
    // both nostrils, though a profile has only one
    for (const [u, v] of [[jut * 0.42, vn + 0.006], [-0.02, vn + 0.004]] as const) { const [x, y] = P(u, v); s.line([x - d * W * 0.022, y + H * 0.006, x, y - H * 0.008, x + d * W * 0.02, y + H * 0.004], w * 0.95, s.black, { key: key(k, 43), taper: 0.6, dry: 0 }) }
    s.ink(curve([...P(0.40, ve - 0.175), ...P(0.62, ve - 0.225), ...P(0.94, ve - 0.17)]), w * 1.15, { key: key(k, 44), taper: 0.7 })
  } else if (near) s.ink(slice(profile, b.y0 + H * (ve - 0.06), b.y0 + H * (vn + 0.03)), Math.max(1.8, w * 0.8), { taper: 0.3 })
  if (h.hair && mid) hairOver(s, z, who)
  if (big) ear(s, z, who, C.near2)
  // under a beard nobody sees the chin
  if (h.hair && mid && who.beard) s.ink(crown(out, b.y0 + H * (vm - 0.12)), w * 1.3, { key: key(k, 46), swell: 0.4, dry: 0.15, taper: 0.2 }); else s.contour(out, w * 1.3, key(k, 46), { lo: s.planes[n0] ?? whole })
}

/** Direction from one point of the face to another, turned so that `right()` keeps the far side. */
const dirOf = (P: Skull['P'], a: [number, number], c: [number, number], d: number): [number, number] => { const p = P(...a), q = P(...c); return d > 0 ? [p[0] - q[0], p[1] - q[1]] : [q[0] - p[0], q[1] - p[1]] }
/** The part of a line between two heights. */
function slice(line: Poly, y0: number, y1: number): Poly { const o: Poly = []; for (let i = 0; i < line.length; i += 2) if (line[i + 1]! >= y0 && line[i + 1]! <= y1) o.push(line[i]!, line[i + 1]!); return o }

/** The part of an outline above a height, as one line over the top. */
function crown(p: Poly, y: number): Poly {
  const n = p.length / 2
  let i = 0
  while (i < n && !(p[i * 2 + 1]! > y && p[((i + 1) % n) * 2 + 1]! <= y)) i++
  const o: Poly = []
  for (let j = 1; j <= n; j++) { const v = ((i + j) % n) * 2; if (p[v + 1]! > y) break; o.push(p[v]!, p[v + 1]!) }
  return o
}

/** A mouth wide open: lips all round it in two reds, teeth above and below, a tongue in the dark. */
function scream(s: Stage, { k, d, w }: Skull, p: Poly, f: Flesh) {
  const c = bounds(p), t = clamp(Math.min(c.w, c.h) * 0.16, 3, 22), lips = scaled(p, c.cx, c.cy, 1 + (t * 2) / c.w, 1 + (t * 2.2) / c.h)
  s.plane(lips, s.c(f.lip), { under: s.black, dir: 0.4, key: key(k, 20), rough: 0.5 })
  for (const q of toward(lips, c.cx, c.cy, 0.1, 1, c.cx + d * 9999, c.cy)) s.plane(q, s.c(f.lip2), { under: s.black, dir: 0.4, key: key(k, 21), rough: 0.5 })
  s.contour(lips, w * 0.8, key(k, 22), { gaps: 0 })
  const hole = s.plane(p, s.black, { under: s.c('#5f1f24'), dir: 0.2, key: key(k, 23), rough: 0.5 }), white = s.dusk([0.95, 0.94, 0.9], s.night * 0.35)
  for (const q of within(oval(c.cx - d * c.w * 0.06, c.y1 - c.h * 0.12, c.w * 0.3, c.h * 0.24), hull(p))) s.plane(q, s.c('#c2281d'), { under: s.black, dir: 0.2, key: key(k, 24), rough: 0.6 })
  for (const [i, q] of [...toward(p, c.cx, c.y0 + c.h * 0.24, 1, 0.03, c.cx, -9999), ...(c.h > c.w * 0.7 ? toward(p, c.cx, c.y1 - c.h * 0.13, 1, -0.04, c.cx, 9999) : [])].entries()) { const row = s.plane(q, white, { under: s.black, dir: 0.1, key: key(k, 25 + i), rough: 0.5 }); s.stripes(row, 1.571, Math.max(7, c.w * 0.15), w * 0.55, s.black, { late: 0, taper: 0 }) }
  s.ink(p, w * 0.9, { closed: true, lo: hole, key: key(k, 27), swell: 0.3 })
}

/** The visitor's smile, or their frown: two reds that change at the profile line, or, on a broad one, a row of teeth. */
function mouth(s: Stage, { k, b, d, w }: Skull, m: number[], near: Poly | null, f: Flesh, big: boolean, mid: boolean) {
  const { w: W, h: H } = b, span = Math.abs(m[4]! - m[0]!) / W, teeth = big && span > 0.36 && chance(k, 120) < 0.45
  const g = grin(m), smile = g.length > 6 ? curve(g, false, 5) : curve([m[0]!, m[1]!, (m[0]! + m[2]! * 2) / 3 - (m[4]! - m[0]!) * 0.02, (m[1]! + m[3]! * 3) / 4, m[2]!, m[3]!, (m[4]! + m[2]! * 2) / 3 + (m[4]! - m[0]!) * 0.02, (m[5]! + m[3]! * 3) / 4, m[4]!, m[5]!], false, 5)
  const thick = clamp(H * 0.05 * (span > 0.45 ? 0.8 : 1), 1.5, 24), bow = (q: number) => Math.sin(Math.PI * q) ** 0.8, dip = (q: number) => 1 - 0.42 * Math.exp(-(((q - 0.5) / 0.09) ** 2))
  if (!mid) { s.ink(smile, Math.max(2, w), { key: key(k, 45), taper: 0.45, swell: 0.4 }); return }
  if (teeth) {
    const lip = (e: number): Poly => [...beside(smile, (q) => -thick * (0.75 + e) * bow(q) * dip(q)), ...flipped(beside(smile, (q) => thick * (1.15 + e) * bow(q)))]
    s.plane(lip(0.75), s.c(f.lip), { under: s.black, dir: 0.1, key: key(k, 20), rough: 0.5 })
    const row = s.plane(lip(0), s.dusk([0.95, 0.94, 0.9], s.night * 0.35), { under: s.black, dir: 0.1, key: key(k, 21), rough: 0.5 })
    s.stripes(row, 1.571, W * span * 0.095, w * 0.55, s.black, { late: 0, taper: 0 })
    s.ink(smile, w * 0.6, { key: key(k, 45), taper: 0.3, swell: 0.3 })
    s.contour(lip(0.75), w * 0.75, key(k, 22), { gaps: 0 })
    return
  }
  const up = beside(smile, (q) => -thick * bow(q) * dip(q)), low = beside(smile, (q) => thick * 1.25 * bow(q)), lips: Poly = [...up, ...flipped(low)]
  s.plane(lips, s.c(f.lip), { under: s.black, dir: 0.1, key: key(k, 20), rough: 0.5 })
  if (near) for (const q of within(lips, d > 0 ? [b.cx, b.y0, b.x1 + 9, b.y0, b.x1 + 9, b.y1, b.cx + W * 0.06, b.y1] : [b.x0 - 9, b.y0, b.cx, b.y0, b.cx - W * 0.06, b.y1, b.x0 - 9, b.y1])) s.plane(q, s.c(f.lip2), { under: s.black, dir: 0.1, key: key(k, 21), rough: 0.5 })
  if (big) { s.ink(up, w * 0.55, { key: key(k, 22), taper: 0.6 }); s.ink(low, w * 0.7, { key: key(k, 23), taper: 0.6 }) }
  s.ink(smile, w * 0.85, { key: key(k, 45), taper: 0.45, swell: 0.4 })
}

type EyeKind = 'almond' | 'wedge' | 'round'
/**
 * An eye: two lids that meet in points, a heavy line above and a thin one below, a coloured hollow over it and
 * another under it, and a gaze. `d` is the side its owner looks to.
 */
export function eye(s: Stage, k: number, x: number, y: number, w: number, h: number, tilt: number, d: number, kind: EyeKind, iris: RGB, line: number, big: boolean, hollow?: RGB) {
  if (s.gazes) { s.gazes.push({ x, y, w, tilt, k, round: kind === 'round' }); return }
  const at = (p: Poly) => turned(p, x, y, tilt), R = (u: number, v: number): [number, number] => [x + u * w * 0.5, y + v * h * 0.5], white = s.dusk([0.955, 0.945, 0.915], s.night * 0.35)
  const [up, low] = kind === 'almond' ? [curve([...R(-1.06, 0.12), ...R(-0.52, -0.78), ...R(0.12, -1), ...R(0.68, -0.6), ...R(1.1, 0.1)], false, 5), curve([...R(1.1, 0.1), ...R(0.44, 0.74), ...R(-0.28, 0.82), ...R(-1.06, 0.12)], false, 5)]
    : kind === 'wedge' ? [curve([...R(-d * 0.92, 0.1), ...R(-d * 0.62, -1.02), ...R(d * 0.12, -0.92), ...R(d * 1.12, -0.12)], false, 5), curve([...R(d * 1.12, -0.12), ...R(d * 0.12, 0.72), ...R(-d * 0.62, 0.95), ...R(-d * 0.92, 0.1)], false, 5)]
      : [curve([...R(-0.86, 0.1), ...R(-0.5, -0.92), ...R(0.18, -1.08), ...R(0.78, -0.5), ...R(0.94, 0.12)], false, 5), curve([...R(0.94, 0.12), ...R(0.5, 0.94), ...R(-0.24, 1.06), ...R(-0.86, 0.1)], false, 5)]
  const lid = at([...up, ...low.slice(2, -2)]), out = kind === 'wedge' && d < 0 ? -1 : 1, puff = (q: number) => Math.sin(Math.PI * q) ** 0.7, kohl = chance(k, 1)
  if (big) {
    // hollows: black, or a colour from the other half of the face
    const above: Poly = [...beside(up, (q) => -out * h * 0.44 * puff(q)), ...flipped(up)], below: Poly = [...beside(low, (q) => -out * h * 0.34 * puff(q)), ...flipped(low)], c = hollow ?? iris
    s.plane(at(above), kohl < 0.4 ? s.black : c, { key: key(k, 2), rough: 0.7, under: iris, dir: tilt })
    s.plane(at(below), kohl < 0.18 ? s.black : s.steps(c).dark, { key: key(k, 3), rough: 0.75, under: iris, dir: tilt })
    if (kohl >= 0.4) s.line(at(beside(up, (q) => -out * h * 0.46 * puff(q))), line * 0.7, s.black, { key: key(k, 4), taper: 0.5, dry: 0.2 })
  }
  s.plane(lid, white, { key: key(k, 5), under: s.black, dir: 0.2 })
  const [ix, iy] = R(kind === 'wedge' ? -d * 0.34 : d * between(k, 6, -0.12, 0.26), -0.12), r = h * (kind === 'round' ? 0.40 : 0.45), ball = at(oval(ix, iy, r * (kind === 'wedge' ? 0.74 : 1), r)), [gx, gy] = turned([ix, iy], x, y, tilt) as [number, number]
  for (const q of within(lid, ball)) s.plane(q, iris, { key: key(k, 7), under: s.black, dir: 1 })
  if (big) for (const q of within(lid, turned(oval(ix + d * r * 0.1, iy + r * 0.1, r * 0.7 * (kind === 'wedge' ? 0.74 : 1), r * 0.7), x, y, tilt))) s.plane(q, s.steps(iris).dark, { key: key(k, 8), under: iris, dir: 2 })
  s.line([gx - 0.5, gy, gx + 0.5, gy + 0.3], r * 0.92, s.black, { key: key(k, 9), swell: 0, taper: 0, dry: 0 })
  if (big) { s.line([gx - r * 0.36, gy - r * 0.42, gx - r * 0.22, gy - r * 0.46], r * 0.26, white, { key: key(k, 10), swell: 0, taper: 0, dry: 0 }) }
  s.line(at(up), line * (big ? 1.5 : 1), s.black, { key: key(k, 11), swell: 0.35, taper: 0.3, dry: 0 })
  s.line(at(low), line * 0.7, s.black, { key: key(k, 12), swell: 0.4, taper: 0.2, dry: 0 })
  if (!big) return
  // lashes on one eye only: he was never even-handed
  if (kind === 'almond') for (let i = 0; i < 6; i++) { const q = 0.16 + i * 0.145 + (chance(k, 20 + i) - 0.5) * 0.04, j = Math.min(up.length / 2 - 1, Math.round(q * (up.length / 2 - 1))) * 2, lx = up[j]!, ly = up[j + 1]!, a = Math.atan2((ly - y) * 1.5, lx - x), l = h * between(k, 30 + i, 0.3, 0.46); s.line(at([lx, ly, lx + Math.cos(a) * l, ly + Math.sin(a) * l]), line * 0.62, kohl < 0.4 ? s.black : null, { key: key(k, 40 + i), taper: 0.5, dry: 0.1 }) }
  if (kind !== 'almond' || kohl > 0.5) for (let i = 0; i < 3; i++) { const j = Math.round((0.3 + i * 0.2) * (low.length / 2 - 1)) * 2, lx = low[j]!, ly = low[j + 1]!, a = Math.atan2((ly - y) * 1.4, lx - x); s.line(at([lx, ly, lx + Math.cos(a) * h * 0.24, ly + Math.sin(a) * h * 0.24]), line * 0.5, null, { key: key(k, 50 + i), taper: 0.5, dry: 0.1 }) }
}
