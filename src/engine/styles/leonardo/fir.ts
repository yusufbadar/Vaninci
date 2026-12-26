/**
 * The drawn fir in oil, after the juniper behind Ginevra de' Benci: out of a nearly black mass stand sprays of needles, skirt
 * above skirt; only toward the light their tips turn golden green, and against the sky the outline is needles and nothing else.
 * What people hang on it in December comes last: pearls and glass with one soft light on them, a gilded star with fine rays.
 */
import type { Role } from '../../style.ts'
import { Material as M, type Box, type Fill, type Path, type RGB, type Scene } from '../../types.ts'
import { blend, type Glaze, lab, type Lab } from './glaze.ts'
import { clamp, ease, hash, lerp, unit } from './hand.ts'
import { across } from './nature.ts'
import { boxOf } from './sheet.ts'

export interface Fir { i: number; crown: Path; b: Box; deep: RGB; green: RGB; trunk: { b: Box; c: RGB } | null; /** glass balls: middle, radius, colour */ balls: { x: number; y: number; r: number; c: RGB }[]; /** chains of beads: x, y, r of each */ chains: { c: RGB; beads: number[] }[]; star: { x: number; y: number; R: number; path: Path; c: RGB } | null }

/** The builders' firs, with what hangs on them read back out of their pieces. */
export function firsOf(scene: Scene, fills: Fill[]): Map<number, Fir> {
  const out = new Map<number, Fir>()
  for (const [i, o] of scene.objects.entries()) if (o.kind === 'conifer') {
    const mine = fills.filter((f) => f.object === i && f.paths.length), leafy = mine.filter((f) => f.mat === M.foliage && (f.bulge ?? 0) > 0.1), body = leafy[0]; if (!body) continue
    const b = boxOf(body.paths); if (b.h < 34 || b.w < 14) continue
    const things = mine.filter((f) => f.mat === M.object && (f.bulge ?? 0) > 0.9), round = things.filter((f) => f.paths.length === 1 && f.color2 && boxOf(f.paths).y + boxOf(f.paths).h * 0.75 < b.y + b.h), lit = mine.find((f) => f.mat === M.light), wood = mine.find((f) => f.mat === M.wood)
    out.set(i, { i, crown: body.paths[0]!, b, deep: body.color, green: leafy[1]?.color ?? body.color, trunk: wood ? { b: boxOf(wood.paths), c: wood.color } : null,
      balls: round.map((f) => { const q = boxOf(f.paths); return { x: q.x + q.w / 2, y: q.y + q.h / 2, r: q.w / 2, c: f.color } }),
      chains: things.filter((f) => f.paths.length > 2).map((f) => ({ c: f.color, beads: f.paths.flatMap((p) => { const q = boxOf([p]); return [q.x + q.w / 2, q.y + q.h / 2, q.w / 2] }) })),
      star: lit ? (() => { const q = boxOf(lit.paths); return { x: q.x + q.w / 2, y: q.y + q.h / 2, R: Math.max(q.w, q.h) / 2, path: lit.paths[0]!, c: lit.color } })() : null })
  }
  return out
}

/** Of the builders' pieces only the trunk, the shadow and the dark inside stay, and that a little smaller: the outline is made of needles. */
export function barely(fir: Fir, f: Fill): Fill[] {
  if (f.mat === M.object || f.mat === M.light || (f.mat === M.foliage && f.paths[0] !== fir.crown)) return []
  if (f.paths[0] !== fir.crown) return [f]
  const { b, crown } = fir, less = spacing(b, 1) * 0.34, left: number[] = [], right: number[] = []
  for (let k = 0; k <= 48; k++) { const y = lerp(b.y + less * 2, b.y + b.h - 1.5, k / 48), [l, r] = across(crown, y); if (r - l > less * 2.4) { left.push(l + less, y); right.unshift(r - less, y) } }
  const ring = left.length > 8 ? Float32Array.from([...left, ...Array.from({ length: right.length / 2 }, (_, k) => [right[k * 2]!, right[k * 2 + 1]!]).flat()]) : crown
  return [{ ...f, paths: [ring as Path] }]
}

const spacing = (b: Box, many: number) => clamp(Math.sqrt((b.w * b.h * 0.5 * Math.max(1, many * 0.6)) / 560), 4.2, 15)

/** Where its skirts end: at the drawn teeth, or at even steps that grow toward the foot. */
function hems({ crown, b }: Fir): number[] {
  const n = 60, wide = Array.from({ length: n + 1 }, (_, k) => { const [l, r] = across(crown, b.y + b.h * clamp(k / n, 0.01, 0.99)); return r - l }), out: number[] = []
  for (let k = 3; k < n; k++) { const next = Math.min(...wide.slice(k + 1, k + 5)); if (wide[k]! >= wide[k - 1]! && next < 0.80 * wide[k]! && !(out.at(-1)! > k - 5)) out.push(k) }
  const drawn = out.map((k) => b.y + (b.h * k) / n); if (drawn.length > 1 || (drawn.length === 1 && b.h < 120)) return [...drawn, b.y + b.h]
  const m = b.h > 330 ? 7 : b.h > 180 ? 6 : 4; return Array.from({ length: m }, (_, k) => b.y + b.h * ((k + 1) / m) ** 0.92)
}

export function needles(z: Glaze, fir: Fir, many: number, mask: number, key: ArrayLike<number>, C: (r: Role) => Lab) {
  if (fir.trunk) bark(z, fir.trunk.b, lab(fir.trunk.c), key[0]! >= 0 ? 1 : -1, mask, C)
  const { b, crown } = fir, s = spacing(b, many), seed = hash(b.x / 16, b.y / 16, 31), u = (...k: number[]) => unit(seed, ...k), k_ = Math.hypot(key[0]!, key[1]!) || 1, lx = key[0]! / k_, deep = blend(lab(fir.deep), C('shadow'), 0.35), green = blend(lab(fir.green), C('foliageDark'), 0.25), gold = blend(green, [lerp(0.40, 0.68, clamp(C('sunGlow')[0])), 0.008, 0.108], 0.62), steps = hems(fir)
  const rows = Math.ceil(b.h / (s * 0.80))
  for (let j = rows; j >= 0; j--) {
    const y = b.y + (j + 0.3) * s * 0.80; if (y > b.y + b.h - 1) continue
    const [l, r] = across(crown, y); if (!(r > l)) continue
    const at = steps.findIndex((h) => h > y - 1), hem = steps[at] ?? b.y + b.h, from = at > 0 ? steps[at - 1]! : b.y - (hem - b.y) * 0.4, t = clamp((y - from) / Math.max(1, hem - from)), n = Math.max(1, Math.round((r - l) / (s * 0.92))), list = [...(n > 2 ? [-1, n] : []), ...Array.from({ length: n }, (_, i) => i)].sort((a, c) => Math.abs(c - (n - 1) / 2) - Math.abs(a - (n - 1) / 2))
    for (const i of list) {
      const v = (...k: number[]) => u(j, i, ...k), side = n > 1 ? clamp(((i + 0.5) / n) * 2 - 1, -1, 1) : 0, under = i < 0 || i >= n, edge = n > 2 && (i <= 0 || i >= n - 1), x = (edge ? (i > 0 ? r : l) : lerp(l, r, (i + 0.5 + (v(1) - 0.5) * 0.7) / n)) - side * s * (edge ? lerp(0.7, 1.1, v(1)) + (under ? 0.35 : 0) : 0.75), out = side * 1.25 + (v(2) - 0.5) * 0.5, long = s * lerp(1.25, 1.75, v(3)) * lerp(0.85, 1.15, t), dx = Math.sin(out), dy = Math.cos(out) * 0.85 + 0.10
      // dark where the skirt above hangs over it, light on the brow of the hem and on the side of the light
      const lit = (under ? 0.35 : 1) * clamp(0.50 + 0.38 * side * lx) * lerp(0.30, 1.05, ease(0.10, 0.75, t)) * lerp(0.62, 1.30, v(4)), tone = (q: number): Lab => (q < 0.5 ? blend(deep, green, clamp(q * 2)) : blend(green, gold, clamp((q - 0.5) * 1.7, 0, 0.85)))
      const m = under ? 5 : Math.round(lerp(5.6, 7.4, v(5))), ln = s * lerp(0.64, 0.80, v(6)), thin = clamp(s * 0.052, 0.42, 0.85), droop = long * 0.20 * Math.abs(dx), X = x + dx * long, Y = y + dy * long - droop
      z.dab(x + dx * long * 0.45, y + dy * long * 0.45 + s * 0.25, long * 0.62, s * 0.42, Math.atan2(dy, dx), deep, 0.52, 1, mask)
      z.line([x, y, x + dx * long * 0.5, y + dy * long * 0.5 - droop * 0.25, X, Y], thin * 1.1, [1.2, 0.9, 0.4], blend(tone(lit * 0.7), C('trunk'), 0.35), 0.85, [0.7, 1], 0.5, mask, 9)
      // thousands of needles: one quick row of numbers for every twig
      let q_ = 1 + ((seed ^ (j * 7919 + i * 104729 + 13)) >>> 1) % 2147483645; const w = () => (q_ = (q_ * 16807) % 2147483647) / 2147483647
      for (let k = 0; k < m; k++) for (let e = -1; e < 2; e += 2) {
        const q = (k + 0.35 + 0.4 * w()) / m, a = Math.atan2(dy * long - 2 * droop * (q + 0.04), dx * long) + e * lerp(0.62, 0.95, w()) * (1 - 0.45 * q), h = ln * lerp(0.8, 1.15, w()) * (1 - 0.38 * q), ca = Math.cos(a), sa = Math.sin(a), bright = lit * lerp(0.62, 1.25, w()) * lerp(0.72, 1.18, q) * (sa < 0 ? 1.12 : 0.86)
        z.dab(x + dx * long * q + ca * h * 0.5, y + dy * long * q - droop * q * q + sa * h * 0.5, h * 0.54, thin, a, tone(bright), lerp(0.74, 0.94, clamp(bright)), 0.55, mask)
      }
    }
  }
}

const GLINT: Lab = [0.97, 0.004, 0.030]
/** Glass and pearl: dark at the turning edge, a soft light on the side of the lamp, the colour glowing in the shade opposite, one small window of light. */
function bauble(z: Glaze, x: number, y: number, r: number, c: Lab, lx: number, mask: number, fine: boolean) {
  const low: Lab = [c[0] * 0.40, c[1] * 0.80, c[2] * 0.80], mid: Lab = [c[0] * 0.80, c[1] * 1.10, c[2] * 1.10], high: Lab = [Math.min(0.90, c[0] * 1.12 + 0.05), c[1] * 0.92, c[2] * 0.92]
  z.dab(x - lx * r * 0.35, y + r * 0.42, r * 1.32, r * 1.18, 0, [0.09, 0.004, 0.012], 0.62, 0.9, mask)
  z.dab(x, y, r, r, 0, low, 1, fine ? 0.10 : 0.25, mask)
  z.dab(x + lx * r * 0.12, y - r * 0.10, r * 0.88, r * 0.86, 0, mid, 0.92, 0.75, mask)
  z.dab(x + lx * r * 0.28, y - r * 0.28, r * 0.58, r * 0.54, 0, high, 0.80, 1, mask)
  if (fine) z.dab(x - lx * r * 0.40, y + r * 0.50, r * 0.44, r * 0.22, lx * 0.75, [Math.min(0.85, c[0] * 0.95), c[1] * 1.2, c[2] * 1.2], 0.42, 1, mask)
  z.dab(x + lx * r * 0.36, y - r * 0.40, r * (fine ? 0.17 : 0.26), r * (fine ? 0.12 : 0.22), -lx * 0.7, GLINT, 0.92, 0.7, mask)
}

export function trims(z: Glaze, fir: Fir, mask: number, key: ArrayLike<number>, C: (r: Role) => Lab) {
  const lx = key[0]! >= 0 ? 1 : -1, brass: Lab = [0.70, 0.030, 0.115], umber: Lab = [0.30, 0.030, 0.055], deep = blend(lab(fir.deep), C('shadow'), 0.35), green = blend(lab(fir.green), C('foliageDark'), 0.25), seed = hash(fir.b.x / 16, fir.b.y / 16, 37)
  for (const { c, beads } of fir.chains) {
    const tone = lab(c), line: number[] = []; for (let k = 0; k < beads.length; k += 3) line.push(beads[k]!, beads[k + 1]!)
    z.line(line.map((v, k) => (k % 2 ? v + 2.6 : v)), 2.6, [1, 1], [0.09, 0.004, 0.012], 0.45, [0.4, 1, 0.4], 1, mask); z.line(line, 0.7, [1, 1], [tone[0] * 0.66, tone[1], tone[2]], 0.95, [1, 1], 0.5, mask)
    // between two beads of the builders hang two small pearls
    for (let k = 0; k + 5 < beads.length; k += 3) for (const t of [0.34, 0.67]) bauble(z, lerp(beads[k]!, beads[k + 3]!, t), lerp(beads[k + 1]!, beads[k + 4]!, t), Math.max(1.3, beads[k + 2]! * 0.46), [Math.min(0.88, tone[0] * 1.02), tone[1] * 0.4, tone[2] * 0.45], lx, mask, false)
    for (let k = 0; k < beads.length; k += 3) bauble(z, beads[k]!, beads[k + 1]!, beads[k + 2]! * 0.86, tone, lx, mask, false)
  }
  for (const [n, { x, y, r, c }] of fir.balls.entries()) {
    const u = (k: number) => unit(seed, n, k), tone = lab(c); bauble(z, x, y, r, tone, lx, mask, true)
    z.line([x, y - r * 1.0, x + (u(1) - 0.5) * r * 0.3, y - r * 1.75], 0.55, [1, 1], umber, 0.9, [1, 0.6], 0.5, mask)
    z.dab(x, y - r * 0.98, r * 0.21, r * 0.15, 0, [brass[0] * 0.6, brass[1], brass[2]], 1, 0.3, mask); z.dab(x + lx * r * 0.06, y - r * 1.02, r * 0.10, r * 0.08, 0, [0.88, 0.012, 0.09], 0.9, 0.6, mask)
    // it hangs in the tree: one twig lies over its shoulder
    const e = u(3) < 0.5 ? -1 : 1, way = Math.PI / 2 - e * lerp(0.35, 0.8, u(4)); for (let k = 0; k < 6; k++) { const h = r * lerp(0.55, 0.95, u(k + 5)), a = way + (u(k + 13) - 0.5) * 0.7, bx = x + e * r * lerp(0.15, 1.05, k / 5), by = y - r * lerp(1.12, 0.55, k / 5) - r * 0.12; z.dab(bx + Math.cos(a) * h * 0.4, by + Math.sin(a) * h * 0.4, h * 0.5, 0.8, a, k % 3 ? blend(deep, green, 0.75) : blend(green, C('sunGlow'), 0.30), 0.94, 0.5, mask) }
  }
  if (fir.star) gilded(z, fir.star, lx, mask, umber)
}

/** Laid on like leaf gold: every arm has a ridge, with one side in the light and one turned away; rays of shell gold go out from it. */
function gilded(z: Glaze, { x, y, R, path, c }: NonNullable<Fir['star']>, lx: number, _mask: number, umber: Lab) {
  const own = lab(c), warm = own[2] > 0.06 && Math.abs(own[1]) < 0.06, mid: Lab = warm ? [0.74, 0.030, 0.128] : own, high: Lab = warm ? [0.95, 0.006, 0.085] : [Math.min(0.94, own[0] + 0.24), own[1] * 0.45, own[2] * 0.55], low: Lab = warm ? [0.45, 0.046, 0.092] : [own[0] * 0.55, own[1], own[2]]
  z.dab(x, y, R * 3.6, R * 3.6, 0, [0.93, 0.010, 0.060], 0.24, 1); z.dab(x, y, R * 1.9, R * 1.9, 0, [0.95, 0.010, 0.075], 0.34, 1)
  for (let k = 0; k < 20; k++) { const a = (k / 20) * Math.PI * 2 - Math.PI / 2, u = unit(71, k, 3), q0 = R * (k % 4 ? 0.62 : 1.06), q1 = R * (k % 2 ? lerp(1.35, 1.6, u) : lerp(1.9, 2.5, u)); z.line([x + Math.cos(a) * q0, y + Math.sin(a) * q0, x + Math.cos(a) * q1, y + Math.sin(a) * q1], 0.62, [1, 0.8, 0.25], blend(high, mid, 0.35), 0.70, [0.9, 0.8, 0], 0.5) }
  // its arms, as they were drawn; a star nobody can count gets five
  const n = path.length / 2, at = Array.from({ length: n }, (_, k) => ({ a: Math.atan2(path[k * 2 + 1]! - y, path[k * 2]! - x), r: Math.hypot(path[k * 2]! - x, path[k * 2 + 1]! - y) })), tips = at.filter((q, k) => q.r > 0.62 * R && Array.from({ length: 7 }, (_, j) => at[(k + j - 3 + n) % n]!).every((o) => o.r <= q.r)).sort((p, q) => p.a - q.a).filter((q, k, l) => !k || q.a - l[k - 1]!.a > 0.45)
  const arms = tips.length > 3 && tips.length < 9 ? tips : Array.from({ length: 5 }, (_, k) => ({ a: -Math.PI / 2 + (k * Math.PI * 2) / 5, r: R })), m = arms.length, inner = R * (m > 5 ? 0.46 : 0.41)
  for (const [k, { a, r }] of arms.entries()) {
    const tx = x + Math.cos(a) * r, ty = y + Math.sin(a) * r
    for (const e of [-1, 1]) {
      const o = arms[(k + e + m) % m]!, gap = Math.atan2(Math.sin(o.a - a), Math.cos(o.a - a)), half = a + (Math.abs(gap) > 0.2 ? gap / 2 : (e * Math.PI) / m), ix = x + Math.cos(half) * inner, iy = y + Math.sin(half) * inner
      // the side that looks to the upper left (or right) is in the light
      const nx = Math.cos(a + (e * Math.PI) / 2), ny = Math.sin(a + (e * Math.PI) / 2), lit = nx * lx * 0.62 - ny * 0.78, tone = lit > 0 ? blend(mid, high, 0.25 + 0.75 * lit) : blend(mid, low, 0.25 + 0.75 * -lit), many = 14, w = (Math.hypot(ix - x, iy - y) / many) * 0.85
      for (let j = 0; j < many; j++) { const t = (j + 0.5) / many, q = unit(73, k, j, e + 1); z.line([lerp(x, ix, t), lerp(y, iy, t), lerp(lerp(x, ix, t), tx, 0.5), lerp(lerp(y, iy, t), ty, 0.5), tx, ty], w, [1, 0.55, 0.06], [tone[0] * lerp(0.95, 1.05, q), tone[1], tone[2]], 1, [1, 1], 0.35) }
      z.line([ix, iy, tx, ty], 0.7, [1, 0.6], umber, 0.55, [0.8, 0.5], 0.6)
    }
    z.line([x, y, tx, ty], 0.75, [1, 0.35], high, 0.80, [1, 0.6], 0.6)
  }
  z.dab(x + lx * R * 0.10, y - R * 0.10, R * 0.20, R * 0.17, 0, GLINT, 0.75, 1)
}

/** Bark in long upright strokes round the trunk, lit on one side, with cracks; at the foot it spreads and the grass stands before it. */
function bark(z: Glaze, b: Box, c: Lab, lx: number, mask: number, C: (r: Role) => Lab) {
  const seed = hash(b.x / 12, b.y / 12, 41), u = (...k: number[]) => unit(seed, ...k), n = clamp(Math.round(b.w / 2.2), 8, 48), cx = b.x + b.w / 2, y1 = b.y + b.h - 2, night = C('sunGlow')[0] < 0.6, brown: Lab = [lerp(c[0], 0.44, 0.45), lerp(c[1], 0.030, 0.5), lerp(c[2], 0.062, 0.5)], low: Lab = [0.19, 0.016, 0.030], pale: Lab = [Math.min(night ? 0.45 : 0.68, brown[0] * 1.42), brown[1] * 0.75, brown[2] * 0.95], green = blend(C('shadow'), C('grass'), 0.62), on = Math.max(0, mask - 1)
  z.dab(cx - lx * b.w * 0.35, y1, b.w * 1.15, Math.max(5, b.w * 0.15), 0, low, 0.60, 1, on)
  for (let j = 0; j < 3; j++) for (let i = 0; i < n; i++) {
    const v = (k: number) => u(j, i, k), s = ((i + v(1)) / n) * 2 - 1, round = s * lx, lit = clamp(0.56 + 0.52 * round - 0.45 * Math.max(0, round - 0.70) + 0.40 * Math.max(0, -round - 0.72)) * lerp(0.74, 1.18, v(2)), y0 = lerp(b.y + b.h * 0.05, y1, (j + v(3) * 0.4) / 3.2), y2 = Math.min(y1, y0 + b.h * lerp(0.36, 0.60, v(4))), at = (y: number) => { const t = clamp((y - b.y) / b.h); return cx + s * b.w * (0.375 + 0.09 * t ** 5 + 0.02 * Math.sin(t * 9 + i)) }
    const x0 = at(y0), xm = at((y0 + y2) / 2), x2 = at(y2); z.line([x0, y0, xm, (y0 + y2) / 2, x2, y2], (b.w / n) * lerp(0.7, 1.1, v(5)), [0.5, 1, 0.8], lit < 0.5 ? blend(low, brown, lit * 2) : blend(brown, pale, (lit - 0.5) * 1.6), 0.86, [0.5, 1, 0.6], 0.6, on, 7)
    if (v(6) < 0.45) z.line([x0 + 1, lerp(y0, y2, 0.2), xm + 1, lerp(y0, y2, 0.5), x2 + 0.6, lerp(y0, y2, 0.8)], 0.7, [0.3, 1, 0.3], low, 0.55, [0.3, 1, 0.3], 0.6, on, 7)
  }
  z.dab(cx, b.y + b.h * 0.42, b.w * 0.62, b.h * 0.22, 0, [0.10, 0.006, 0.014], 0.72, 1, on)
  for (let k = 0; k < Math.round(b.w * 0.55); k++) { const x = cx + (u(k, 7) - 0.5) * b.w * 1.45, h = lerp(5, 15, u(k, 8)) * clamp(b.w / 60, 0.4, 1.2), a = (u(k, 9) - 0.5) * 0.9, y = y1 + 3 + u(k, 10) * 5; z.line([x, y, x + a * h * 0.4, y - h * 0.55, x + a * h, y - h], 0.8, [1, 0.8, 0.1], u(k, 11) < 0.3 ? blend(green, C('sunGlow'), 0.25) : green, 0.85, [0.7, 1, 0.9], 0.5, on, 6) }
}

/** A box under a tree that is trimmed is a present: which line on it was the ribbon, and its front and its lid. */
export interface Gift { front: Box; lid: Path; /** where the ribbon runs upright, and level if somebody drew it so */ x: number; y: number | null; warm: boolean }
export function giftsOf(scene: Scene, fills: Fill[], firs: Map<number, Fir>): { gifts: Map<number, Gift>; tied: Set<number> } {
  const gifts = new Map<number, Gift>(), tied = new Set<number>(), trees = [...firs.values()].filter((q) => q.star || q.balls.length || q.chains.length)
  if (trees.length) for (const [i, o] of scene.objects.entries()) if (o.kind === 'form' || o.kind === 'mass') {
    const q = o.box, foot = q.y + q.h; if (!trees.some(({ b }) => foot > b.y + b.h * 0.92 && q.h < b.h * 0.42 && q.w < b.w * 0.9 && Math.abs(q.x + q.w / 2 - b.x - b.w / 2) < b.w * 1.25)) continue
    const flat = fills.filter((f) => f.object === i && f.mat === M.object && (f.bulge ?? 0) < 0.3), front = flat.find((f) => (f.bulge ?? 0) > 0.05), lid = flat.find((f) => f !== front && boxOf(f.paths).w > q.w * 0.7 && boxOf(f.paths).h < q.h * 0.6); if (!front || !lid) continue
    const b = boxOf(front.paths), lines = scene.objects.flatMap((p, k) => (p.kind === 'line' && p.box.x > q.x - 8 && p.box.x + p.box.w < q.x + q.w + 8 && p.box.y > q.y - 12 && p.box.y + p.box.h < foot + 8 ? [{ k, b: p.box }] : [])), up = lines.find((l) => l.b.h > l.b.w * 2), level = lines.find((l) => l.b.w > l.b.h * 2)
    for (const l of lines) tied.add(l.k)
    gifts.set(i, { front: b, lid: lid.paths[0]!, x: clamp(up ? up.b.x + up.b.w / 2 : b.x + b.w * 0.48, b.x + b.w * 0.2, b.x + b.w * 0.8), y: level ? level.b.y + level.b.h / 2 : null, warm: lab(front.color)[1] > 0.02 })
  }
  return { gifts, tied }
}
/** Of a present the builders' second shape inside the box is left out: it was the ribbon. */
export const unwrapped = (g: Gift, f: Fill): Fill[] => (f.mat === M.object && (f.bulge ?? 0) > 0.5 && boxOf(f.paths).w < g.front.w * 0.85 ? [] : [f])

/** The ribbon: over the front, across the lid, and a bow with two loops and two ends. */
export function ribbon(z: Glaze, { front: b, lid, x, y, warm }: Gift, lx: number) {
  const c: Lab = warm ? [0.74, 0.014, 0.090] : [0.43, 0.120, 0.062], dark: Lab = [c[0] * 0.52, c[1], c[2] * 0.9], pale: Lab = [Math.min(0.95, c[0] * 1.2 + 0.05), c[1] * 0.7, c[2] * 0.75], w = clamp(b.w * 0.055, 1.6, 6), q = boxOf([lid]), t = (x - b.x) / b.w, seed = hash(b.x / 9, b.y / 9, 43)
  const band = (p: number[], up: boolean) => { const s = (d: number) => p.map((v, k) => (k % 2 === (up ? 0 : 1) ? v + d : v)); z.line(s(1.4), w * 1.25, [1, 1], [0.12, 0.01, 0.02], 0.45, [1, 1], 0.9); z.line(p, w, [1, 1], c, 1, [1, 1], 0.2); z.line(s(-w * 0.45 * (up ? lx : 1)), w * 0.32, [1, 1], pale, 0.65, [0.8, 1, 0.6], 0.9); z.line(s(w * 0.62 * (up ? lx : 1)), w * 0.36, [1, 1], dark, 0.62, [1, 1], 0.9) }
  if (y !== null) band([b.x + 1, y, b.x + b.w / 2, y + 0.5, b.x + b.w - 1, y], false)
  band([x, b.y + b.h - 1, x, b.y + b.h / 2, x, b.y + 1], true)
  // the lid lies back: its far edge is shifted to the side
  const lean = q.x + q.w - (b.x + b.w), kx = lerp(b.x, b.x + b.w, t) + (Math.abs(lean) > Math.abs(q.x - b.x) ? lean : q.x - b.x), top = q.y + 1.5; band([x, b.y + 1, (x + kx) / 2, (b.y + top) / 2, kx, top], true)
  const cx = (x + kx) / 2, cy = (b.y + top) / 2 - w * 0.5, R = clamp(b.w * 0.17, 5, 20)
  z.dab(cx, cy + R * 0.25, R * 1.5, R * 0.42, 0, [0.12, 0.01, 0.02], 0.45, 1)
  for (const e of [-1, 1]) {
    const u = (k: number) => unit(seed, e + 1, k), a = lerp(0.35, 0.6, u(1)), p = (r: number, d: number): [number, number] => [cx + e * Math.cos(a + d) * R * r, cy - Math.sin(a + d) * R * r]
    z.line([cx, cy, ...[cx + e * R * 0.7, cy + R * 0.42], cx + e * R * lerp(1.0, 1.35, u(2)), cy + R * lerp(0.75, 1.05, u(3))], w * 0.8, [0.5, 1, 0.9], c, 1, [1, 1], 0.25); z.line([cx, cy, cx + e * R * 0.7, cy + R * 0.42 - w * 0.3, cx + e * R * 1.1, cy + R * 0.85 - w * 0.3], w * 0.3, [0.5, 1, 0.4], pale, 0.6, [0.4, 1, 0.5], 0.9)
    const loop = [cx, cy, ...p(0.75, 0.42), ...p(1.35, 0.20), ...p(1.45, -0.12), ...p(0.95, -0.36), cx, cy]
    z.dab(...p(0.85, 0.02), R * 0.58, R * 0.30, -e * a, dark, 1, 0.45); z.line(loop, w * 0.62, [0.6, 1.1, 1.2, 1, 0.6], c, 1, [1, 1], 0.25, -1, 2); z.line(loop.slice(0, 8), w * 0.26, [0.4, 1, 1, 0.3], pale, 0.75, [0.3, 1, 1, 0.3], 0.8, -1, 2)
  }
  z.dab(cx, cy, w * 1.05, w * 0.95, 0, c, 1, 0.25); z.dab(cx + lx * w * 0.3, cy - w * 0.35, w * 0.5, w * 0.4, 0, pale, 0.8, 0.9)
}
