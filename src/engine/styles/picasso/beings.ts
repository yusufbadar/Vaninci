/** Whoever walks, swims or flies. Limbs swell and taper like his bathers; every creature gets two different eyes. */
import type { CleanStroke, RGB, SceneObject } from '../../types.ts'
import { type Poly, TAU, along, axis, band, between, bounds, box, centre, chance, chorded, choose, clamp, curve, flipped, hull, inside, key, length, leaf, lerp, moved, oval, scaled, simplify, size, split, splitAlong, toward, within } from './geom.ts'
import { against, chords, cutout, echo, facet, joined, paintOf, playing, shapeOf, strokesOf, weight } from './cuts.ts'
import { eye, head } from './face.ts'
import { type Person, gesture, headgear, spikes, whoIs } from './people.ts'
import { shut } from '../../objects/lump.ts'
import { topper } from './sitter.ts'
import type { Plane } from './sheet.ts'
import { type Stage, lightness, shade } from './stage.ts'
import { type Recipe, loose, moulding } from './things.ts'

/** Two marks and a curve are a face. When nobody drew the head, find them and build it round them. */
function loneFace(s: Stage, o: SceneObject): { out: Poly; eyeL?: number[]; eyeR?: number[]; mouth?: number[] } | null {
  let { eyeL, eyeR, mouth } = o.parts
  if (!mouth) {
    const q = strokesOf(s, o).filter((e) => e.thin).sort((a, z) => z.box.w - a.box.w)[0]
    if (q) { const b = q.box, low: number[] = []; for (let i = 0; i < q.pts.length; i += 2) if (Math.abs(q.pts[i]! - b.x - b.w / 2) < b.w * 0.12) low.push(q.pts[i + 1]!); const y = low.length ? low.reduce((a, v) => a + v, 0) / low.length : b.y + b.h / 2; mouth = [b.x, y > b.y + b.h / 2 ? b.y + b.h * 0.1 : b.y + b.h * 0.9, b.x + b.w / 2, y, b.x + b.w, y > b.y + b.h / 2 ? b.y + b.h * 0.1 : b.y + b.h * 0.9] }
  }
  if (!eyeL || !eyeR) {
    // small loose marks above the mouth, one to each side
    const m = mouth, near = s.scene.strokes.filter((q) => q.thin && m && Math.max(q.box.w, q.box.h) < (m[4]! - m[0]!) * 0.7 && q.box.y + q.box.h / 2 < m[1]! && (q.object < 0 || s.scene.objects[q.object]!.kind === 'line')).sort((a, z) => a.box.x - z.box.x), l = near[0], r = near[near.length - 1]
    if (l && r && l !== r) { eyeL = [l.box.x + l.box.w / 2, l.box.y + l.box.h / 2]; eyeR = [r.box.x + r.box.w / 2, r.box.y + r.box.h / 2]; s.taken.add(l).add(r) }
  }
  if (!mouth && !(eyeL && eyeR)) return null
  // anything else drawn inside the mouth is part of it
  if (mouth) for (const q of s.scene.strokes) if (q.thin && q.object >= 0 && s.scene.objects[q.object]!.kind === 'line' && q.box.x > mouth[0]! - 30 && q.box.x + q.box.w < mouth[4]! + 30 && Math.abs(q.box.y - mouth[1]!) < 60) s.taken.add(q)
  const ex = eyeL && eyeR ? (eyeL[0]! + eyeR[0]!) / 2 : mouth![2]!, gap = eyeL && eyeR ? eyeR[0]! - eyeL[0]! : 0, my = mouth ? (mouth[1]! + mouth[3]!) / 2 : eyeL![1]! + gap * 1.1, ey = eyeL && eyeR ? (eyeL[1]! + eyeR[1]!) / 2 : my - (mouth![4]! - mouth![0]!) * 0.7
  const H = clamp((my - ey) / 0.36, 60, 640), W = clamp(Math.max(gap * 2.5, mouth ? (mouth[4]! - mouth[0]!) * 1.42 : 0), H * 0.72, H * 1.05), y = ey - H * 0.38
  return { eyeL, eyeR, mouth, out: curve([ex - W * 0.46, y + H * 0.18, ex, y, ex + W * 0.46, y + H * 0.18, ex + W * 0.5, y + H * 0.5, ex + W * 0.36, y + H * 0.82, ex, y + H, ex - W * 0.36, y + H * 0.82, ex - W * 0.5, y + H * 0.5], true, 6) }
}
/** The head a portrait is hung round: also needed by the room behind it. */
export const skullOf = (s: Stage, o: SceneObject) => (o.outline ? null : o.parts.skull && o.parts.mouth && o.parts.eyeL && Math.abs(o.parts.mouth[4]! - o.parts.mouth[0]!) < o.parts.skull[2]! * 1.1 ? { out: oval(o.parts.skull[0]!, o.parts.skull[1]!, o.parts.skull[2]!, o.parts.skull[3]!, 0, 24), eyeL: o.parts.eyeL, eyeR: o.parts.eyeR, mouth: o.parts.mouth } : loneFace(s, o)) ?? { out: shapeOf(s, o), eyeL: o.parts.eyeL, eyeR: o.parts.eyeR, mouth: o.parts.mouth }

/** The line from the neck out over the shoulder, on either side, as it was drawn; and what of the body is left. */
function slopes(s: Stage, o: SceneObject, b: ReturnType<typeof bounds>): { left?: Poly; right?: Poly; rest: CleanStroke[] } {
  const out: { left?: Poly; right?: Poly; rest: CleanStroke[] } = { rest: [] }, put = (p: Poly): boolean => {
    const n = p.length, q = p[1]! <= p[n - 1]! ? p : flipped(p), dx = q[n - 2]! - b.cx, side = dx < 0 ? 'left' : 'right'
    if (n < 6 || Math.abs(q[0]! - b.cx) > b.w * 0.8 || Math.abs(dx) < b.w * 0.42 || q[n - 1]! - q[1]! < b.h * 0.1 || (q[0]! - b.cx) * dx < -b.w * b.w * 0.02) return false
    if (!out[side] || length(q) > length(out[side]!)) out[side] = q
    return true
  }
  for (const q of playing(s, o, 'body', 'shoulder')) {
    if (!q.thin || q.closed) continue
    const p = simplify(q.pts, 3), x0 = q.box.x - b.cx, x1 = x0 + q.box.w
    // one line over both shoulders is two, parted under the chin
    if (x0 < -b.w * 0.5 && x1 > b.w * 0.5) { let m = 0; for (let i = 0; i < p.length; i += 2) if (Math.abs(p[i]! - b.cx) < Math.abs(p[m]! - b.cx)) m = i; const low = Math.max(p[1]!, p[p.length - 1]!); if (p[m + 1]! < low - b.h * 0.1) { put(p.slice(0, m + 2)); put(p.slice(m)); continue } }
    if (!put(p)) out.rest.push(q)
  }
  return out
}

export const face: Recipe = (s, o, k) => {
  const f = skullOf(s, o), b = bounds(f.out)
  const torso = playing(s, o, 'body', 'arm'), bust = s.scene.mood === 'portrait' && b.w > 150 && b.y1 < 785 && s.scene.imagination > 0.3
  if (torso.length && !bust && b.w > 24) coat(s, o, k, b, torso)
  // hair, shoulders and an open mouth that were drawn are kept
  const locks = o.outline ? playing(s, o, 'hair').filter((q) => q.thin) : [], mane = locks.length ? joined(locks, 0.4, 0.01) ?? locks.map((q) => cutout(q, 0.01)).filter((p): p is Poly => !!p).sort((p, q) => size(q) - size(p))[0] : undefined, set = bust ? slopes(s, o, b) : undefined
  const cry = playing(s, o, 'mouth').filter((q) => q.closed && q.box.h > q.box.w * 0.3 && q.box.w > b.w * 0.14).map((q) => cutout(q, 0.012)).find(Boolean) ?? undefined
  const hats = headgear(s.scene, o, b), tufts = spikes(s.scene, o, b), dye = [...locks, ...tufts.map((t) => t.q)].find((q) => !q.neutral)
  { const c = dye ? s.tint(dye.color) : s.c('#33404a'), st = s.steps(c); for (const [i, t] of tufts.entries()) s.shape(t.p, [st.main, s.black, st.dark, st.light][i % 4]!, { key: key(k, 60 + i), under: s.black, dir: axis(t.p).a, rough: 0.6 }, weight(b.w) * 0.9) }
  // ears lie behind the cheeks
  if (o.outline) for (const [i, q] of playing(s, o, 'ear').entries()) { const p = q.closed ? cutout(q, 0.02) : hull(q.pts); if (!p || size(p) < 40) continue; const c = q.neutral ? s.c('#e39a62') : s.tint(q.color), e = bounds(p), lw = weight(b.w); s.shape(p, c, { key: key(k, 40 + i), under: s.black }, lw * 0.9); s.ink(curve([lerp(e.x0, e.x1, 0.3), e.y0 + e.h * 0.3, lerp(e.x0, e.x1, 0.7), lerp(e.y0, e.y1, 0.42), lerp(e.x0, e.x1, 0.35), e.y0 + e.h * 0.68], false, 4), lw * 0.6, { key: key(k, 44 + i), taper: 0.5 }) }
  head(s, { key: k, ...f, tint: o.tint, bare: hats.length > 0 || tufts.length > 0, man: (hats.length > 0 || tufts.length > 0) && !(mane && bounds(mane).y1 > b.cy + b.h * 0.1) ? true : undefined, dye: dye ? s.tint(dye.color) : undefined, bust, hair: s.scene.imagination > 0.2, mane: mane && size(mane) > b.w * b.h * 0.12 ? mane : undefined, left: set?.left, right: set?.right, cry })
  if (hats.length) topper(s, key(k, 95), hats, b, weight(b.w))
  if (set) for (const q of set.rest) s.ink(simplify(q.pts, 2.4), weight(b.w) * 1.2, { key: key(q.raw[0]!, q.raw[1]!), swell: 0.4, dry: 0.15 })
  // whatever else they drew on it stays: spectacles, a beard, freckles
  if (o.outline) loose(s, { ...o, strokes: o.strokes.filter((i) => !hats.some((h) => h.q === s.scene.strokes[i])) }, weight(Math.max(b.w, b.h)) * 0.75, 'outline', 'eye', 'eyeL', 'eyeR', 'mouth', 'nose', 'body', 'arm', 'ear', 'hat', 'lock', ...(mane && size(mane) > b.w * b.h * 0.12 ? ['hair'] : []))
}

const COSTUMES: [string, string, string, string][] = [
  ['#d8423f', '#ecbd36', '#2f63b4', '#1f1b18'], ['#2f63b4', '#ece9dd', '#d8423f', '#1c2b66'], ['#ecbd36', '#33705a', '#1f1b18', '#c9552f'], ['#e0ab9b', '#6d5aa6', '#ece9dd', '#8c2b2a'],
]
/** The left leg is always the pale one: between two people there is a light leg against a dark one. */
const LEG: Record<string, string> = { '#d8423f': '#ece9dd', '#2f63b4': '#e6c56a', '#ecbd36': '#8fbada', '#e0ab9b': '#d3c7e6' }
/** What to wear beside the others: the order of drawing decides, so a newcomer changes nobody. And is there room on the dark side? */
function among(s: Stage, o: SceneObject, k: number): { costume: [string, string, string, string]; alone: boolean } {
  const all = s.scene.objects.filter((q) => q.kind === 'figure'), at = Math.max(0, all.indexOf(o)), first = all[0] ? Math.floor(chance(s.keyOf(all[0]), 1) * COSTUMES.length) : 0, b = o.box, edge = s.lee > 0 ? b.x + b.w : b.x
  return { costume: COSTUMES[all.length > 1 ? (first + at) % COSTUMES.length : Math.floor(chance(k, 1) * COSTUMES.length)]!, alone: !all.some((q) => q !== o && q.box.x < edge + (s.lee > 0 ? b.h * 0.3 : 0) && q.box.x + q.box.w > edge - (s.lee > 0 ? 0 : b.h * 0.3) && q.box.y < b.y + b.h && q.box.y + q.box.h > b.y + b.h * 0.5) }
}
/** A limb: heavy where it leaves the body, light at the end, cut in two along its length. */
function limb(s: Stage, q: number[], w0: number, w1: number, c: RGB, k: number, line: number, foot: 'hand' | 'foot', lead: number) {
  const [x0, y0, x1, y1] = q as [number, number, number, number], L = Math.hypot(x1 - x0, y1 - y0)
  if (L < 3) return
  const bend = between(k, 1, 0.05, 0.12) * L * lead, nx = -(y1 - y0) / L, ny = (x1 - x0) / L, run = curve([x0, y0, lerp(x0, x1, 0.5) + nx * bend, lerp(y0, y1, 0.5) + ny * bend, x1, y1], false, 5), p = band(run, (t) => lerp(w0, w1, t) * (1 + 0.22 * Math.sin(Math.PI * clamp(t * 1.25)))), st = s.steps(c)
  if (foot === 'foot') { const e = Math.sign(x1 - x0) || lead, l = w0 * 1.15; s.shape([x1 - e * w1 * 0.7, y1 - w1 * 0.7, x1 + e * w1 * 0.4, y1 - w1 * 0.6, x1 + e * l, y1 + w1 * 0.35, x1 - e * w1 * 0.8, y1 + w1 * 0.45], s.black, { key: key(k, 2), under: c }, line * 0.6) }
  else for (let i = -1; i <= 1; i++) { const a = Math.atan2(y1 - y0, x1 - x0) + i * 0.5; s.ink([x1, y1, x1 + Math.cos(a) * w0 * 0.75, y1 + Math.sin(a) * w0 * 0.75], Math.max(2.2, w1 * 0.42), { key: key(k, 3 + i), taper: 0.4 }) }
  const f = s.shape(p, c, { key: key(k, 6), under: st.dark, dir: Math.atan2(y1 - y0, x1 - x0), rough: 0.55 }, line), half = splitAlong(p, [x0 - (x1 - x0) * 0.1, y0 - (y1 - y0) * 0.1, ...run, x1 + (x1 - x0) * 0.1, y1 + (y1 - y0) * 0.1])
  if (half && w0 > 9) { const dark = centre(half[0])[0] * s.lee > centre(half[1])[0] * s.lee ? half[0] : half[1]; s.plane(dark, st.dark, { key: key(k, 7), under: c, dir: Math.atan2(y1 - y0, x1 - x0), rough: 0.6 }) }
  return f
}

/** A dress is the bell they drew with shoulders of its own: two cloths that meet in a seam, a dark belt, and a loud band along the hem. */
function gown(s: Stage, o: SceneObject, k: number, nx: number, ny: number, W: number, [main, other, third]: [RGB, RGB, RGB], line: number) {
  const v = o.parts.skirt!, turn = v[2]! > v[4]!, [lx, ly, rx, ry] = turn ? [v[4]!, v[5]!, v[2]!, v[3]!] : [v[2]!, v[3]!, v[4]!, v[5]!], low = (ly + ry) / 2, mid = (lx + rx) / 2, wy = lerp(ny, low, 0.4), wx = lerp(nx, mid, 0.4), ww = Math.max(W * 0.6, (rx - lx) * 0.16)
  const bell = curve([nx - W * 0.92, ny + W * 0.4, wx - ww, wy, lx, ly, lerp(lx, rx, 0.34), low + W * 0.26, lerp(lx, rx, 0.7), low + W * 0.18, rx, ry, wx + ww, wy, nx + W * 0.92, ny + W * 0.34], true, 4, new Set([0, 1, 2, 5, 6, 7]))
  s.plane(bell, main, { key: key(k, 50), under: s.black, dir: 1.5, rough: 0.55 })
  const cut = splitAlong(bell, curve([nx, ny - W, wx + s.lee * W * 0.1, wy, mid - s.lee * (rx - lx) * 0.06, low + W], false, 5)), dark = cut && (centre(cut[0])[0] * s.lee > centre(cut[1])[0] * s.lee ? cut[0] : cut[1])
  if (dark) { const z = s.plane(dark, other, { key: key(k, 51), under: main, dir: 1.4, rough: 0.6 }); if (W > 16) { if (chance(k, 52) < 0.5) s.lozenges(z, W * 0.7, W * 1.05, [main, third, s.black], 0.05); else s.stripes(z, 1.5, W * 0.5, line * 0.8, s.black, { late: 0.08 }) } }
  for (const q of toward(bell, mid, low - W * 0.42, rx - lx, ry - ly, mid, low + 999)) { const z = s.plane(q, third, { key: key(k, 53), under: s.black, dir: 0.1, rough: 0.6 }); if (W > 9) s.stripes(z, 1.45, W * 0.55, line * 0.85, s.cream, { late: 0 }) }
  s.line([wx - ww, wy, wx, wy + W * 0.08, wx + ww, wy - W * 0.04], Math.max(line * 1.3, W * 0.2), s.black, { key: key(k, 54), taper: 0 })
  s.contour(bell, line, key(k, 55), { gaps: 0.06 })
}

/** Whoever was given shoulders under the face sits for it: a coat of two cloths, sleeves, and two hands laid one on the other. */
function coat(s: Stage, o: SceneObject, k: number, b: ReturnType<typeof bounds>, lines: CleanStroke[]) {
  const t = bounds(lines.flatMap((q) => Array.from(q.pts))), hung = s.scene.objects.find((q) => q !== o && q.parts.frame && q.box.x < b.x0 && q.box.x + q.box.w > b.x1 && q.box.y < b.y0 && q.box.y + q.box.h > b.y1), m = hung ? moulding(hung.box) : 0
  const y1 = hung ? hung.box.y + hung.box.h - m : Math.max(t.y1, b.y1 + b.h * 0.7), half = clamp(Math.max(t.w / 2, b.w * 0.95), 0, hung ? hung.box.w / 2 - m : 999), cx = b.cx, H = y1 - b.y1, w = weight(b.w * 2.4), g = choose(k, 300, COSTUMES), main = o.tint ? s.steps(s.tint(o.tint)).dark : s.c(g[2]), other = s.c(g[0]), e = s.lee, nw = b.w * 0.2, flesh = s.c('#efc0a8')
  if (H < b.h * 0.25) return
  const y0 = b.y1 + H * 0.08, body = curve([cx - nw * 1.3, y0, cx - half * 0.72, y0 + H * 0.16, cx - half * 0.96, y0 + H * 0.42, cx - half, y1, cx + half, y1, cx + half * 0.96, y0 + H * 0.4, cx + half * 0.7, y0 + H * 0.14, cx + nw * 1.3, y0], true, 4, new Set([0, 3, 4, 7]))
  const f = facet(s, body, main, { k: key(k, 301), w, lean: 0.05, at: [cx + e * nw * 0.4, y1], steps: { ...s.steps(main), dark: other }, third: false }); s.stripes(f[1] ?? null, 1.5 + 0.2 * e, half * 0.16, w * 0.7, s.black, { late: 0.1 })
  s.shape([cx - nw, b.y1 - b.h * 0.14, cx + nw, b.y1 - b.h * 0.14, cx + nw * 1.1, y0 + H * 0.05, cx, y0 + H * 0.17, cx - nw * 1.1, y0 + H * 0.05], flesh, { key: key(k, 302), under: s.black, dir: 1.5 }, w * 0.8)
  for (const d of [-1, 1]) s.shape([cx + d * nw, y0 - H * 0.02, cx + d * nw * 2.3, y0 + H * 0.12, cx + d * nw * 0.9, y0 + H * 0.34, cx, y0 + H * 0.17], d === e ? s.c('#a9a6c0') : s.cream, { key: key(k, 303 + d), under: s.black }, w * 0.7)
  // the sleeves come in from both sides, one hand over the other
  const hy = y1 - H * 0.17, L = half * 0.3
  for (const d of [e, -e]) { s.shape(band(curve([cx + d * half * 0.86, y0 + H * 0.5, cx + d * half * 0.7, hy + H * 0.03, cx + d * L * 0.5, hy], false, 4), (u) => lerp(H * 0.13, H * 0.075, u)), d === e ? s.steps(other).dark : main, { key: key(k, 306 + d), under: s.black }, w * 0.85); const h = s.shape(leaf(cx + d * L * 0.62, hy, cx - d * L * 0.75, hy + H * 0.045, H * 0.15, 0.45, 7), d === e ? s.steps(flesh).dark : flesh, { key: key(k, 309 + d), under: s.black, dir: 0.1 }, w * 0.8); if (L > 22) for (let i = 0; i < 3; i++) s.ink([cx - d * L * 0.12, hy + H * (i - 1) * 0.034, cx - d * L * 0.62, hy + H * (0.03 + (i - 1) * 0.028)], w * 0.5, { on: h, key: key(k, 312 + i, d), taper: 0.3 }) }
}

/**
 * A small figure is not a large one made smaller. Seven or eight shapes that read from across the room: two-coloured
 * head, a coat cut down the middle, thick arms and legs, its black double.
 */
function mannikin(s: Stage, o: SceneObject, k: number, v: Person, hx: number, hy: number, hr: number, n: number[], arms: number[][], legs: number[][]) {
  const b = o.box, [nx, ny, px, py] = n as [number, number, number, number], H = b.h, W = clamp(H * 0.115, 6, 26), line = clamp(H * 0.022, 2.6, 4.6), { costume: c, alone } = among(s, o, k), own = o.tint ? s.steps(s.tint(o.tint)) : null, main = own ? own.main : s.c(c[0]), other = own ? own.dark : s.c(c[2]), e = s.lee, foot = b.y + b.h
  if (s.scene.imagination > 0.3 && alone) s.plane([nx + e * W * 0.6, ny - W * 0.4, px + e * W * 2.4, lerp(ny, py, 0.5), px + e * W * 2.1, foot + W * 0.1, px, foot + W * 0.1, px - e * W * 0.3, py], s.c('#231f1f'), { key: key(k, 2), under: s.c('#33705a'), dir: 1.5, rough: 0.8 })
  legs.forEach((l, i) => s.shape(band([px + (i ? 1 : -1) * W * 0.45, l[1]! - W * 0.4, lerp(px, l[2]!, 0.55) + (i ? 1 : -1) * W * 0.3, lerp(l[1]!, l[3]!, 0.5), l[2]!, l[3]!], (t) => W * lerp(0.62, 0.4, t)), i ? s.c('#1f1b18') : own ? own.light : s.c(LEG[c[0]] ?? '#ece9dd'), { key: key(k, 3 + i), under: main, dir: 1.5 }, line * 0.8))
  const bell = (o.parts.skirt?.length ?? 0) >= 6, hem = W * 1.55, body: Poly = [nx - W * 1.15, ny + W * 0.3, nx + W * 1.15, ny + W * 0.2, px + hem, py + W * 0.75, px - hem, py + W * 0.95]
  arms.forEach((a, i) => { const x = nx + Math.sign(a[2]! - nx || (i ? 1 : -1)) * W * 0.75; s.shape(band([x, Math.min(a[1]!, ny + W * 0.7), lerp(x, a[2]!, 0.55), lerp(a[1]!, a[3]!, 0.5) + W * 0.25, a[2]!, a[3]!], (t) => W * lerp(0.56, 0.42, t)), (a[2]! - nx) * e > 0 ? other : main, { key: key(k, 6 + i), under: s.black }, line * 0.8); s.plane(oval(a[2]!, a[3]!, W * 0.4), s.c('#efc0a8'), { key: key(k, 8 + i) }) })
  if (bell) gown(s, o, k, nx, ny, W, [main, other, s.c(c[1])], line)
  else {
    s.plane(body, main, { key: key(k, 10), under: s.c(c[3]), dir: 1.5 })
    for (const q of toward(body, nx, ny, px - nx + W * 0.1, py - ny, nx + e * 999, ny)) { const z = s.plane(q, other, { key: key(k, 11), under: main, dir: 1.4, rough: 0.6 }); if (H > 120) s.stripes(z, 0.12, W * 0.75, line * 0.8, s.cream, { late: 0 }) }
    s.contour(body, line, key(k, 12), { gaps: 0 })
  }
  // the head a little larger than life, or nobody would be at home
  const r = Math.max(hr, W * 1.0), hyy = Math.min(hy, ny + W * 0.1 - r * 0.8), skull = oval(hx, hyy, r * 0.94, r * 1.06), far = s.c(choose(k, 13, ['#7fb2cf', '#ecbd36', '#7fae8c', '#e39a62'])), mane = s.c(choose(k, 17, ['#1f1b18', '#8c2b2a', '#1c2b66', '#45291e']))
  // long hair for every woman
  if (!v.man) for (const d of [-1, 1]) s.shape([hx + d * r * 0.3, hyy - r * 1.05, hx + d * r * 1.15, hyy - r * 0.3, hx + d * r * between(k, 21 + d, 1.25, 1.6), hyy + r * 1.35, hx + d * r * 0.5, hyy + r * 1.0], d === e ? shade(mane, 0.1) : mane, { key: key(k, 23 + d), under: main, dir: 1.5 }, line * 0.7)
  s.plane(skull, s.c('#f1dcc8'), { key: key(k, 14), under: s.black })
  for (const q of toward(skull, hx, hyy, 0.14, 1, hx + e * 99, hyy)) s.plane(q, far, { key: key(k, 15), under: s.cream })
  for (const q of toward(skull, hx, hyy - r * 0.42, 1, between(k, 16, -0.4, 0.4), hx, hyy - 99)) s.plane(q, mane, { key: key(k, 18), under: main })
  s.contour(skull, line * 0.9, key(k, 19), { gaps: 0 })
  if (r > 7) { for (const q of [-1, 1]) s.line([hx + q * r * 0.36 - 0.4, hyy + r * (q * e > 0 ? -0.08 : 0.04), hx + q * r * 0.36 + 0.4, hyy + r * (q * e > 0 ? -0.08 : 0.04)], Math.max(2.4, r * 0.24), s.black, { taper: 0, swell: 0, dry: 0 }); s.line([hx - r * 0.24, hyy + r * 0.52, hx + r * 0.28, hyy + r * 0.48], Math.max(2, r * 0.17), s.c('#b8231c'), { taper: 0.4, dry: 0, key: key(k, 20) }) }
  topper(s, key(k, 24), v.hats, bounds(skull), line * 0.8, (p) => p.map((q, i) => (i & 1 ? hyy + ((q - hy) * r) / hr : hx + ((q - hx) * r) / hr)))
}

/** Someone drawn as one outline: the outline is their coat, cut down the middle; feet, hands and the head are added to it. */
function robed(s: Stage, o: SceneObject, k: number, v: Person, cloth: Poly, [hx, hy, hr]: [number, number, number], [main, other, third]: [RGB, RGB, RGB], line: number) {
  const b = bounds(cloth), W = b.w, e = s.lee, all = strokesOf(s, o).filter((q) => q.thin)
  echo(s, cloth, key(k, 80), 0.9)
  for (const q of all) if (q.box.y + q.box.h > b.y1 - 4 && q.box.w < W * 0.4 && q.box.h > 8 && q.box.h < b.h * 0.5) { const p = simplify(q.pts, 2.4), [x, y] = p[1]! > p[p.length - 1]! ? [p[0]!, p[1]!] : [p[p.length - 2]!, p[p.length - 1]!], f = Math.sign(x - b.cx) || 1, l = clamp(W * 0.07, 7, 22); s.shape(band(p, l), s.c('#ece9dd'), { key: key(k, 81, q.raw[0]!), under: main, dir: 1.5 }, line * 0.8); s.shape([x - f * l * 0.6, y - l * 0.5, x + f * l * 0.5, y - l * 0.5, x + f * l * 1.8, y + l * 0.4, x - f * l * 0.6, y + l * 0.5], s.black, { key: key(k, 82, q.raw[0]!), under: main }, line * 0.6) }
  const f = s.plane(cloth, main, { key: key(k, 6), under: s.black, dir: 1.5, rough: 0.55 }), top = Math.max(b.y0, hy + hr * 0.8), seam = curve([hx, top - hr, hx - e * W * 0.04, lerp(top, b.y1, 0.4), b.cx + e * W * 0.05, lerp(top, b.y1, 0.72), b.cx, b.y1 + hr], false, 5), cut = splitAlong(cloth, seam)
  if (cut) { const dark = centre(cut[0])[0] * e > centre(cut[1])[0] * e ? cut[0] : cut[1], z = s.plane(dark, other, { key: key(k, 7), under: main, dir: 1.4, rough: 0.6 }); if (chance(k, 8) < 0.55) s.lozenges(z, W * 0.12, W * 0.19, [main, third, s.black], 0); else s.stripes(z, 1.45, W * 0.08, line * 0.9, third, { late: 0.05 }) }
  for (const q of toward(cloth, b.cx, b.y1 - b.h * 0.14, 1, 0.03 * e, b.cx, 9999)) { const z = s.plane(q, third, { key: key(k, 53), under: s.black, dir: 0.1, rough: 0.6 }); s.stripes(z, 1.45, W * 0.07, line * 0.8, s.cream, { late: 0 }) }
  if (cut) s.ink(seam, line * 0.8, { lo: f, key: key(k, 9) })
  s.contour(cloth, line * 1.05, key(k, 10), { gaps: 0.05 })
  s.shape([hx - hr * 0.7, top + hr * 0.02, hx, top + hr * 0.55, hx + hr * 0.7, top - hr * 0.02, hx, top - hr * 0.2], s.cream, { key: key(k, 12), under: third }, line * 0.7)
  const hq = playing(s, o, 'head')[0], skull = (hq && cutout(hq, 0.01)) || oval(hx, hy, hr * 0.96, hr * 1.04)
  head(s, { key: key(k, 13), out: skull, eyeL: o.parts.eyeL, eyeR: o.parts.eyeR, mouth: o.parts.mouth, tint: null, bust: false, hair: s.scene.imagination > 0.2 && hr > 24, man: v.man, bare: v.bare })
  topper(s, key(k, 24), v.hats, bounds(skull), line * 0.9)
}

export const figure: Recipe = (s, o, k) => {
  const b = o.box, P = o.parts, [hx, hy, hr] = P.head ? [P.head[0]!, P.head[1]!, P.head[2]!] : [b.x + b.w / 2, b.y + b.h * 0.12, b.h * 0.1], [nx, ny, px, py] = P.body && P.body.length >= 4 ? [P.body[0]!, P.body[1]!, P.body[2]!, P.body[3]!] : [hx, hy + hr, hx, b.y + b.h * 0.62]
  const S = Math.max(b.w, b.h), line = weight(S) * 0.9, W = clamp(hr, S * 0.07, S * 0.15), { costume: c, alone } = among(s, o, k), own = o.tint ? s.steps(s.tint(o.tint)) : null, main = own ? own.main : s.c(c[0]), other = own ? own.light : s.c(c[1]), third = own ? own.partner : s.c(c[2]), last = s.c(c[3]), im = s.scene.imagination, v = whoIs(s.scene, o, k)
  const arms = P.arms && P.arms.length >= 8 ? [P.arms.slice(0, 4), P.arms.slice(4, 8)] : [[nx, ny + W * 0.6, b.x, lerp(ny, py, 0.6)], [nx, ny + W * 0.6, b.x + b.w, lerp(ny, py, 0.6)]], legs = P.legs && P.legs.length >= 8 ? [P.legs.slice(0, 4), P.legs.slice(4, 8)] : [[px, py, px - W, b.y + b.h], [px, py, px + W, b.y + b.h]]
  if (b.h < 250) return mannikin(s, o, k, v, hx, hy, hr, [nx, ny, px, py], arms, legs)
  // its double: the same body as one black shape, a step to the side
  if (im > 0.3 && alone) s.plane([nx + s.lee * W * 0.5, ny - W * 0.1, px + s.lee * W * 2.3, lerp(ny, py, 0.45), px + s.lee * W * 1.8, py + W * 0.7, px + s.lee * W * 2.6, b.y + b.h + W * 0.25, px + s.lee * W * 0.3, b.y + b.h + W * 0.2, px, py], lightness(other) < 0.42 ? s.c(choose(k, 30, ['#7d6f9c', '#9a6a44', '#5d7f8c', '#a5553c'])) : s.c('#231f1f'), { key: key(k, 2), under: s.c('#33705a'), dir: 1.5, rough: 0.8 })
  // coat, arms and all in one line: that line is the coat
  const cloth = strokesOf(s, o).filter((q) => q.thin && ['', 'dress', 'skirt', 'body', 'outline'].includes(q.role) && q.box.h > b.h * 0.34 && q.box.w > b.w * 0.45 && q.box.y > hy).map((q) => cutout(q, 0.01)).filter((p): p is Poly => !!p && size(p) > b.w * b.h * 0.2).sort((p, q) => size(q) - size(p))[0]
  if (cloth) return robed(s, o, k, v, cloth, [hx, hy, hr], [main, other, third], line)
  const byX = (a: number[], z: number[]) => (a[2]! - z[2]!) * -s.lee, [farArm, nearArm] = [...arms].sort(byX) as [number[], number[]], [farLeg, nearLeg] = [...legs].sort(byX) as [number[], number[]]
  const hip = (l: number[], e: number) => [l[0]! + e * W * 0.42, l[1]! - W * 0.1, l[2]!, l[3]!], shoulder = (a: number[], e: number) => { const y = Math.min(a[1]!, ny + W * 0.55); return [a[0]! + e * W * 0.72, y, a[2]!, gesture(s.scene, o, a, y)[3]!] }
  limb(s, shoulder(farArm, s.lee), W * 0.62, W * 0.3, third, key(k, 3), line * 0.85, 'hand', s.lee)
  limb(s, hip(farLeg, s.lee), W * 0.95, W * 0.4, last, key(k, 4), line * 0.85, 'foot', s.lee)
  const near = limb(s, hip(nearLeg, -s.lee), W * 1.0, W * 0.42, third, key(k, 5), line * 0.9, 'foot', -s.lee)
  if (W > 24) s.stripes(near ?? null, 0.1, W * 0.42, line * 0.55, null, { late: 0.05 })
  // the trunk in two cloths: an hourglass, or a jacket that hangs straight
  const body = v.man ? curve([nx - W * 0.3, ny - W * 0.05, nx - W * 1.14, ny + W * 0.36, nx - W * 1.04, lerp(ny, py, 0.5), px - W * 0.96, lerp(ny, py, 0.8), px - W * 1.06, py + W * 0.66, px + W * 1.06, py + W * 0.58, px + W * 0.96, lerp(ny, py, 0.8), nx + W * 1.04, lerp(ny, py, 0.5), nx + W * 1.14, ny + W * 0.34, nx + W * 0.3, ny - W * 0.05], true, 4, new Set([1, 4, 5, 8])) : curve([nx - W * 0.3, ny - W * 0.05, nx - W * 1.05, ny + W * 0.42, nx - W * 0.92, lerp(ny, py, 0.45), px - W * 0.66, lerp(ny, py, 0.72), px - W * 1.12, py + W * 0.42, px + W * 1.12, py + W * 0.38, px + W * 0.66, lerp(ny, py, 0.72), nx + W * 0.92, lerp(ny, py, 0.45), nx + W * 1.05, ny + W * 0.4, nx + W * 0.3, ny - W * 0.05], true, 4, new Set([1, 4, 5, 8]))
  if ((P.skirt?.length ?? 0) >= 6) gown(s, o, k, nx, ny, W, [main, other, third], line)
  else {
  const whole = s.plane(body, main, { key: key(k, 6), under: last, dir: 1.5, rough: 0.55 }), seam = curve([nx, ny - W, nx - s.lee * W * 0.2, lerp(ny, py, 0.4), px + s.lee * W * 0.16, lerp(ny, py, 0.75), px, py + W * 1.4], false, 5), cut = splitAlong(body, seam)
  if (cut) { const dark = centre(cut[0])[0] * s.lee > centre(cut[1])[0] * s.lee ? cut[0] : cut[1], z = s.plane(dark, other, { key: key(k, 7), under: main, dir: 1.4, rough: 0.6 }); if (W > 22) { if (chance(k, 8) < 0.6) s.lozenges(z, W * 0.62, W * 1.0, [main, last, third], 0); else s.stripes(z, 0.15, W * 0.36, line * 0.8, last, { late: 0.05 }) } s.ink(seam, line * 0.8, { lo: whole, key: key(k, 9) }) }
  s.contour(body, line, key(k, 10))
  }
  limb(s, shoulder(nearArm, -s.lee), W * 0.66, W * 0.32, main, key(k, 11), line * 0.85, 'hand', -s.lee)
  if (W > 20) { s.shape([nx - W * 0.62, ny + W * 0.12, nx, ny + W * 0.62, nx + W * 0.62, ny + W * 0.08, nx, ny - W * 0.1], s.cream, { key: key(k, 12), under: last }, line * 0.7) }
  if (W > 20 && v.man) {
    // a tie, and buttons down the seam
    const tie = s.c(choose(k, 25, ['#d8423f', '#ecbd36', '#33705a', '#2f63b4', '#1f1b18'])), len = Math.min(W * 1.5, (py - ny) * 0.62)
    s.shape([nx - W * 0.12, ny + W * 0.34, nx + W * 0.13, ny + W * 0.32, nx + W * 0.23, ny + len * 0.86, nx + W * 0.02, ny + len, nx - W * 0.2, ny + len * 0.84], tie, { key: key(k, 26), under: s.black, dir: 1.5 }, line * 0.65)
    for (let i = 0; i < 2; i++) { const y = lerp(ny + len, py + W * 0.3, 0.3 + i * 0.42), x = lerp(nx, px, (y - ny) / Math.max(1, py - ny)) + s.lee * W * 0.06; s.line([x - 0.5, y, x + 0.5, y], W * 0.2, s.cream, { taper: 0, swell: 0, dry: 0, key: key(k, 27 + i) }) }
  }
  const hq = playing(s, o, 'head')[0], skull = (hq && cutout(hq, 0.01)) || oval(hx, hy, hr * 0.96, hr * 1.04)
  head(s, { key: key(k, 13), out: skull, eyeL: P.eyeL, eyeR: P.eyeR, mouth: P.mouth, tint: null, bust: false, hair: im > 0.2 && hr > 24, man: v.man, bare: v.bare })
  topper(s, key(k, 24), v.hats, bounds(skull), line * 0.9)
  loose(s, o, line * 0.7, 'head', 'body', 'arm', 'leg', 'arms', 'legs', '', 'outline', 'dress', 'skirt', 'hair', 'eye', 'mouth', 'nose', 'hat')
}

export const fish: Recipe = (s, o, k) => {
  const out = shapeOf(s, o), b = bounds(out), S = Math.max(b.w, b.h), w = weight(S), c = paintOf(s, o, s.role('fish')), st = s.steps(c), P = o.parts
  // the tail is where the outline is narrow; the head is at the other end
  const at = (x: number) => { let a = Infinity, z = -Infinity; for (let i = 0, j = out.length - 2; i < out.length; j = i, i += 2) { const x0 = out[j]!, x1 = out[i]!; if (x0 > x === x1 > x) continue; const y = lerp(out[j + 1]!, out[i + 1]!, (x - x0) / (x1 - x0)); a = Math.min(a, y); z = Math.max(z, y) } return z - a }
  const d = P.eye ? Math.sign(P.eye[0]! - b.cx) || 1 : at(lerp(b.x0, b.x1, 0.28)) >= at(lerp(b.x0, b.x1, 0.72)) ? -1 : 1, hx = b.cx + d * b.w * 0.24, p = S > 80 ? chorded(out, k, 0.4, 0.025) : out
  echo(s, p, key(k, 60))
  // what was drawn outside the body: a tail in two colours with its rays, fins with theirs
  const more = playing(s, o, '').filter((q) => q.thin && shut(q) && q.box.w * q.box.h < o.box.w * o.box.h * 0.55 && !inside(out, q.box.x + q.box.w / 2, q.box.y + q.box.h / 2))
  for (const [i, q] of [...playing(s, o, 'fin', 'tail'), ...more].entries()) {
    const own = cutout(q, 0.02), skin = hull(q.pts), t = own && size(own) > size(skin) * 0.4 ? own : q.closed ? skin : own, j = key(k, 40 + i)
    if (!t || size(t) < S * S * 0.002) { s.ink(simplify(q.pts, 2), w * 0.8, { key: j, taper: 0.4 }); continue }
    const v = bounds(t), back = (v.cx - b.cx) * -d > b.w * 0.36, c0 = !q.neutral ? s.tint(q.color) : back ? against(s, v.cx, v.cy - v.h * 0.2, j, ['#d8423f', '#1f1b18', '#ece9dd']) : st.light, z = s.plane(t, c0, { key: j, under: c, dir: back ? 0.2 : 1.2, rough: 0.6 })
    if (back) for (const h of toward(t, v.cx, v.cy, 1, 0.1 * d, v.cx, 9999)) s.stripes(s.plane(h, st.main, { key: key(j, 2), under: s.black, dir: 0.4, rough: 0.6 }), 0.35 * -d, S * 0.035, w * 0.6, s.black, { late: 0.1, taper: 0.5 })
    else s.stripes(z, 1.35 * d, S * 0.04, w * 0.55, st.dark, { late: 0.15, taper: 0.5 })
    s.contour(t, w * 0.9, key(j, 3), { lo: z })
  }
  const f = s.plane(p, c, { key: key(k, 1), under: st.dark, dir: 0.1, rough: 0.6 })
  for (const q of toward(p, b.cx, b.cy + b.h * 0.06, 1, 0.05 * d, b.cx, b.y1 + 999)) { const z = s.plane(q, st.light, { key: key(k, 2), under: c, dir: 0.1, rough: 0.65 }); if (S > 90) s.stripes(z, 1.2 * d, S * 0.05, w * 0.55, st.dark, { late: 0.3 }) }
  if (S > 80) s.net(f, 0.8, 2.35, S * 0.075, w * 0.45, null)
  for (const q of toward(p, hx, b.cy, 0.12 * d, 1, b.cx + d * 9999, b.cy)) s.plane(q, s.c(choose(k, 3, ['#2f63b4', '#d8423f', '#33705a'])), { key: key(k, 4), under: c, dir: 1.4, rough: 0.6 })
  for (const q of toward(p, b.cx - d * b.w * 0.26, b.cy, 0.2 * d, 1, b.cx - d * 9999, b.cy)) { const z = s.plane(q, s.c('#1f1b18'), { key: key(k, 5), under: c, dir: 0.4, rough: 0.6 }); s.stripes(z, 0.1, b.h * 0.12, w * 0.6, s.cream, { late: 0.2 }) }
  s.ink(curve([hx + b.w * 0.02, b.cy - b.h * 0.34, hx - d * b.w * 0.05, b.cy, hx + b.w * 0.02, b.cy + b.h * 0.34]), w, { lo: f, key: key(k, 6) })
  const e = P.eye ?? [b.cx + d * b.w * 0.34, b.cy - b.h * 0.09], r = clamp(Math.max(b.h * 0.13, e[2] ?? 0), 4, 40)
  s.shape(oval(e[0]!, e[1]!, r), s.cream, { key: key(k, 7), under: s.black }, w * 0.8); s.line([e[0]! - 0.5, e[1]!, e[0]! + 0.5, e[1]!], r * 0.95, s.black, { taper: 0, swell: 0, dry: 0 })
  if (!playing(s, o, 'mouth').length) s.ink([b.cx + d * b.w * 0.5, b.cy + b.h * 0.06, b.cx + d * b.w * 0.38, b.cy + b.h * 0.12], w * 0.9, { lo: f, key: key(k, 8) })
  s.contour(p, w * 1.1, key(k, 9), { lo: f })
  loose(s, { ...o, strokes: o.strokes.filter((i) => !more.includes(s.scene.strokes[i]!)) }, w * 0.6, 'outline', 'eye', 'pupil', 'body', 'fin', 'tail')
}

export const butterfly: Recipe = (s, o, k) => {
  const out = shapeOf(s, o), b = bounds(out), S = Math.max(b.w, b.h), w = weight(S), c = paintOf(s, o, s.role('wing')), st = s.steps(c), sharp = [s.c('#d8423f'), s.c('#ecbd36'), s.c('#2f63b4'), s.c('#1f1b18')]
  const drawn = strokesOf(s, o).filter((q) => (q.closed || q.role === 'wing') && q.role !== 'body' && q.box.w > b.w * 0.15).map((q) => cutout(q, 0.02)).filter((q) => q && size(q) > b.w * b.h * 0.03) as Poly[], bx = P0(o, b.cx)
  // one wing is enough to know the other by
  const list = drawn.length > 1 ? drawn : drawn[0] && Math.abs(bounds(drawn[0]).cx - bx) > b.w * 0.12 ? [drawn[0], drawn[0].map((v, i) => (i & 1 ? v : 2 * bx - v))] : drawn[0] ? drawn : [-1, 1].flatMap((e) => [curve([bx, b.cy, bx + e * b.w * 0.16, b.y0 + b.h * 0.06, bx + e * b.w * 0.5, b.y0 + b.h * 0.02, bx + e * b.w * 0.46, b.cy], true, 4), curve([bx, b.cy, bx + e * b.w * 0.42, b.cy + b.h * 0.06, bx + e * b.w * 0.3, b.y1 - b.h * 0.05, bx + e * b.w * 0.06, b.y1 - b.h * 0.16], true, 4)])
  list.forEach((p, i) => { const q = bounds(p), e = q.cx < bx ? -1 : 1, f = facet(s, S > 90 ? chorded(p, key(k, i), 0.35) : p, e < 0 ? c : st.light, { k: key(k, 1, i), w: 0, at: list.length > 1 ? undefined : [bx, b.cy], lean: list.length > 1 ? 0.8 * e : 0.05, third: true }); if (S > 80) { s.lozenges(e * s.lee > 0 ? f[1]! : f[0]!, S * 0.12, S * 0.17, [sharp[i % 4]!, sharp[(i + 1) % 4]!, st.dark], 0.5 * e, 1); s.dots(f[2]!, S * 0.1, S * 0.016, s.black) } s.ink(p, w, { closed: true, key: key(k, 2, i) }) })
  s.shape(leaf(bx - 1, b.y0 + b.h * 0.18, bx + 1, b.y1 - b.h * 0.08, Math.max(8, b.w * 0.1), 0.35, 8), s.black, { key: key(k, 9), under: c }, w * 0.8)
  for (const e of [-1, 1]) s.ink(curve([bx, b.y0 + b.h * 0.2, bx + e * b.w * 0.06, b.y0 + b.h * 0.04, bx + e * b.w * 0.15, b.y0 - b.h * 0.03]), w * 0.7, { key: key(k, 10, e), taper: 0.5 })
}
const P0 = (o: SceneObject, x: number) => o.parts.body?.[0] ?? x

export const snowman: Recipe = (s, o, k) => {
  // every ball that was seen: the drawn one where it closes, a round one where it does not
  const at = o.parts.balls ?? [], balls: Poly[] = []
  for (let i = 0; i + 2 < at.length; i += 3) { const [x, y, r] = [at[i]!, at[i + 1]!, at[i + 2]!], own = strokesOf(s, o).filter((q) => Math.abs(q.box.x + q.box.w / 2 - x) < r * 0.5 && Math.abs(q.box.y + q.box.h / 2 - y) < r * 0.5 && q.box.w > r * 1.2).map((q) => cutout(q, 0.01)).find((q) => q && size(q) > r * r * 1.8); if (r > 3) balls.push(own ?? oval(x, y, r, r * 0.96)) }
  if (!balls.length) {
    const round = strokesOf(s, o).filter((q) => q.thin && q.role !== 'hat' && q.box.w > o.box.w * 0.4 && q.box.h > q.box.w * 0.45 && q.box.h < q.box.w * 1.5)
    // where a ball goes on behind the one above it only its lower part was drawn
    if (round.length > 1) for (const { box: q, closed } of round) balls.push(closed ? oval(q.x + q.w / 2, q.y + q.h / 2, q.w / 2, q.h / 2) : oval(q.x + q.w / 2, q.y + q.h - Math.max(q.w, q.h) / 2, q.w / 2, Math.max(q.w * 0.96, q.h) / 2))
  }
  const w = weight(o.box.h), list = (balls.length ? balls : [oval(o.box.x + o.box.w / 2, o.box.y + o.box.h * 0.7, o.box.w / 2, o.box.h * 0.3), oval(o.box.x + o.box.w / 2, o.box.y + o.box.h * 0.22, o.box.w * 0.34, o.box.h * 0.2)]).sort((a, z) => bounds(z).cy - bounds(a).cy), white = o.tint ? s.tint(o.tint) : s.role('snow'), top = bounds(list[list.length - 1]!), below = bounds(list[Math.max(0, list.length - 2)]!)
  if (o.box.h > 80) echo(s, list.flat(), key(k, 60), 0.8)
  list.forEach((p, i) => facet(s, bounds(p).w > 90 ? chorded(p, key(k, i), 0.3) : p, white, { k: key(k, 1, i), w: w * 1.05, lean: 0.25 * (i & 1 ? 1 : -1), at: [bounds(p).cx + s.lee * bounds(p).w * 0.16, bounds(p).cy], steps: { light: s.cream, main: white, dark: s.c('#9b93bf'), partner: s.c('#2f63b4') }, third: true }))
  if (s.scene.imagination > 0.3) { const y = top.y1 - top.h * 0.04, sc = s.shape([top.cx - top.w * 0.46, y - top.h * 0.1, top.cx + top.w * 0.46, y - top.h * 0.13, top.cx + top.w * 0.5, y + top.h * 0.1, top.cx - top.w * 0.5, y + top.h * 0.13], s.c('#d8423f'), { key: key(k, 5), under: s.black }, w * 0.9); s.stripes(sc, 1.4, top.w * 0.13, w * 0.7, s.c('#ecbd36'), { late: 0 }); s.shape([top.cx + s.lee * top.w * 0.2, y, top.cx + s.lee * top.w * 0.44, y, top.cx + s.lee * top.w * 0.52, y + top.h * 0.62, top.cx + s.lee * top.w * 0.28, y + top.h * 0.6], s.c('#c9372a'), { key: key(k, 6), under: s.black }, w * 0.8); for (let i = 1; i <= 3; i++) s.line([below.cx, below.y0 + below.h * (0.2 + i * 0.19), below.cx + 1, below.y0 + below.h * (0.2 + i * 0.19) + 1], Math.max(4, below.w * 0.06), s.black, { taper: 0, swell: 0 }) }
  const P = o.parts, x = top.cx, y = top.cy
  eye(s, key(k, 7), P.eyeL?.[0] ?? x - top.w * 0.2, P.eyeL?.[1] ?? y - top.h * 0.12, top.w * 0.24, top.w * 0.15, 0.1, 1, 'almond', s.c('#2f63b4'), w * 0.8, false); eye(s, key(k, 8), P.eyeR?.[0] ?? x + top.w * 0.2, (P.eyeR?.[1] ?? y - top.h * 0.12) - top.h * 0.04, top.w * 0.17, top.w * 0.14, 0, 1, 'round', s.black, w * 0.8, false)
  facet(s, [x - top.w * 0.02, y - top.h * 0.04, x + s.lee * top.w * 0.52, y + top.h * 0.12, x, y + top.h * 0.14], s.c('#df7a32'), { k: key(k, 9), w: w * 0.8, lean: 1.4 })
  const hats = playing(s, o, 'hat').filter((q) => q.thin && Math.max(q.box.w, q.box.h) > top.w * 0.25).map((q) => ({ p: q.closed ? Array.from(q.pts) : q.box.h < q.box.w * 0.22 ? band(q.pts, () => Math.max(3, top.w * 0.06)) : hull(q.pts), q }))
  if (hats.length) topper(s, key(k, 11), hats, top, w)
  loose(s, o, w * 0.7, 'outline', 'ball', 'head', 'body', 'eye', 'nose', 'hat')
}

/**
 * One eye as large as a face. Lid, iris and lashes are the visitor's own; his are the piece of face it is set in: a
 * brow like a black wing, the bridge of a nose seen from the side, a cheek in another colour.
 */
export const bigEye: Recipe = (s, o, k) => {
  const lids = playing(s, o, 'outline'), lid = (lids.some((q) => q.closed) ? null : joined(lids, 0.5, 0.008)) ?? shapeOf(s, o), b = bounds(lid), S = b.w, w = weight(S), d = chance(k, 1) < 0.5 ? 1 : -1, e = s.lee, P = o.parts
  const set = choose(k, 2, [['#ecbd36', '#7fb2cf', '#ece9dd', '#8d75bd'], ['#e0ab9b', '#33705a', '#ecbd36', '#c9552f'], ['#ecd3dd', '#d9812c', '#3f8c5c', '#2f63b4'], ['#e6c56a', '#8a3a30', '#8fbada', '#1c2b66']]).map((h) => s.c(h)) as [RGB, RGB, RGB, RGB], own = o.tint ? s.steps(s.tint(o.tint)) : null
  const lash = playing(s, o, 'lash').filter((q) => q.thin), top = Math.min(b.y0 - b.h * 0.42, ...lash.map((q) => q.box.y)), X = (u: number) => b.cx + u * b.w, Y = (v: number) => b.cy + v * b.h, hi = top - b.h * 0.34, lo = Math.min(792, b.y1 + b.h * between(k, 3, 0.72, 0.95))
  if (S > 60 && s.scene.imagination > 0.1) {
    // the piece of face: temple and cheek, parted where the lids meet, and the nose coming down beside it
    const head_: Poly = [X(-0.6), Y(0.02), X(-0.5), lerp(hi, b.y0, 0.45), X(-0.12), hi, X(0.34), hi + b.h * 0.08, X(0.6), lerp(hi, b.y0, 0.5), X(0.63), Y(0.1), X(0.44), lerp(b.y1, lo, 0.62), X(0.06), lo, X(-0.42), lerp(b.y1, lo, 0.55)]
    echo(s, head_, key(k, 4)); s.plane(head_, own?.light ?? set[0], { key: key(k, 5), under: s.c('#c9552f'), dir: 1.1, rough: 0.6 })
    for (const q of toward(head_, b.cx, Y(0.05), 1, between(k, 6, -0.12, 0.12), b.cx, 9999)) { const z = s.plane(q, own?.partner ?? set[1], { key: key(k, 7), under: set[0], dir: 0.4 * d, rough: 0.65 }); if (S > 160) s.stripes(z, 0.9 * d, b.h * 0.13, w * 0.7, null, { late: 0.3, dry: 0.3 }) }
    const nose: Poly = [X(d * 0.52), hi + b.h * 0.2, X(d * 0.66), Y(-0.1), X(d * 0.84), lerp(b.y1, lo, 0.55), X(d * 0.8), lerp(b.y1, lo, 0.8), X(d * 0.56), lerp(b.y1, lo, 0.74), X(d * 0.47), Y(0.1)], ns = s.shape(nose, set[2], { key: key(k, 8), under: s.black, dir: 1.5, rough: 0.6 }, w)
    if (S > 160) s.hatch(X(d * 0.6), lerp(b.y1, lo, 0.42), d > 0 ? 0.55 : Math.PI - 0.55, 5, b.h * 0.07, b.w * 0.09, w * 0.6, s.black, { on: ns }, key(k, 9)); s.ink([X(d * 0.62), lerp(b.y1, lo, 0.68), X(d * 0.72), lerp(b.y1, lo, 0.62)], w * 1.3, { key: key(k, 10), taper: 0.5 })
    s.contour(head_, w, key(k, 11))
    // a socket, dark under the brow and coloured below the eye
    const hollow = scaled(lid, b.cx, b.cy, 1.13, 1.42), z = s.plane(hollow, set[3], { key: key(k, 12), under: s.black, dir: 0.2, rough: 0.65 }); for (const q of toward(hollow, b.cx, b.cy, 1, 0, b.cx, -9999)) s.plane(q, chance(k, 13) < 0.5 ? s.black : s.steps(set[3]).dark, { key: key(k, 14), under: set[3], dir: 0.1, rough: 0.6 }); s.contour(hollow, w * 0.6, key(k, 15), { lo: z })
  }
  if (s.gazes) { s.shape(lid, s.cream, { key: key(k, 20), under: s.black, dir: 0.2 }, w); s.gazes.push({ x: b.cx, y: b.cy, w: b.w * 0.9, tilt: 0, k: key(k, 21), round: false }); for (const q of [...lash, ...playing(s, o, 'brow')]) s.ink(simplify(q.pts, 2.4), w, { key: key(k, 22, q.raw[0]!), taper: 0.4 }); return }
  const white = s.dusk([0.955, 0.945, 0.915], s.night * 0.35)
  s.plane(lid, white, { key: key(k, 20), under: s.black, dir: 0.15, rough: 0.5 })
  for (const q of toward(lid, b.cx + e * b.w * 0.24, b.cy, e * 0.35, 1, b.cx + e * 9999, b.cy)) s.plane(q, s.c('#b5bccb'), { key: key(k, 23), under: white, dir: 1.2, rough: 0.7 })
  for (const q of toward(lid, b.cx, b.y1 - b.h * 0.16, 1, -0.08 * e, b.cx, 9999)) s.plane(q, s.c('#e0b7ac'), { key: key(k, 24), under: white, dir: 0.1, rough: 0.7 })
  // the iris is theirs when they drew one; else it hangs from the upper lid and looks to the side of the nose
  const ring = playing(s, o, 'iris').map((q) => cutout(q, 0.01)).filter((p): p is Poly => !!p).sort((p, q) => size(q) - size(p))[0], ir = P.iris, at: [number, number, number] = ring ? (({ cx, cy, w: a, h }) => [cx, cy, (a + h) / 4])(bounds(ring)) as [number, number, number] : ir ? [ir[0]!, ir[1]!, ir[2]!] : [b.cx + d * b.w * 0.06, b.cy - b.h * 0.05, b.h * 0.4]
  const [x, y, r] = at, iris = o.tint ? s.tint(o.tint) : s.c(choose(k, 25, ['#2f63b4', '#3f8c5c', '#a8542f', '#2f7f8f'])), is = s.steps(iris), balls = ring ? [ring] : within(lid, oval(x, y, r))
  for (const p of balls) {
    const f = facet(s, p, iris, { k: key(k, 26), w: 0, at: [x + e * r * 0.1, y], lean: 0.5 * e, steps: is, third: true, slip: 0 })
    for (let i = 0; i < 13; i++) { const a = (i / 13) * TAU + chance(k, 27) * 6, c = Math.cos(a), v = Math.sin(a); s.line([x + c * r * 0.52, y + v * r * 0.52, x + c * r * between(k, 28 + i, 0.8, 0.96), y + v * r * between(k, 28 + i, 0.8, 0.96)], w * 0.5, i % 3 ? is.dark : is.light, { on: f[0] ?? undefined, key: key(k, 30 + i), taper: 0.5 }) }
    s.contour(p, w * 1.15, key(k, 45), { gaps: 0 })
  }
  const pup = playing(s, o, 'pupil').map((q) => (q.closed ? cutout(q, 0.02) : null)).find(Boolean) ?? oval(x, y, r * 0.42, r * 0.46)
  s.plane(pup, s.black, { key: key(k, 46), under: iris, dir: 1 }); s.plane(oval(x - e * r * 0.24, y - r * 0.3, r * 0.15, r * 0.12, 0.4), white, { key: key(k, 47), under: white })
  // the upper lid weighs more than the lower, with a crease above it
  let l = 0, m = 0; for (let i = 0; i < lid.length; i += 2) { if (lid[i]! < lid[l]!) l = i; if (lid[i]! > lid[m]!) m = i }
  const walk = (i: number, j: number) => { const p: Poly = []; for (let q = i, n = 0; n++ <= lid.length; q = (q + 2) % lid.length) { p.push(lid[q]!, lid[q + 1]!); if (q === j) break } return p }, [one, two] = [walk(l, m), flipped(walk(m, l))], [up, down] = centre(one)[1] < centre(two)[1] ? [one, two] : [two, one]
  s.ink(up, w * 2.1, { key: key(k, 48), swell: 0.5, taper: 0.35, dry: 0.1 }); s.ink(down, w * 1.15, { key: key(k, 49), swell: 0.4, taper: 0.2, dry: 0.15 })
  // lashes are wedges of black paint. Three will do, if three were drawn
  if (lash.length) for (const q of lash) { let p = simplify(q.pts, 2); const n = p.length; if (Math.hypot(p[0]! - b.cx, (p[1]! - b.cy) * 2) > Math.hypot(p[n - 2]! - b.cx, (p[n - 1]! - b.cy) * 2)) p = flipped(p); s.plane(band(p, (t) => lerp(w * 2.4, w * 0.6, t)), s.black, { key: key(k, 50, q.raw[0]!, q.raw[1]!), under: s.c('#6b4a36'), dir: 1.5 }) }
  else if (S > 60) for (let i = 0; i < 7; i++) { const [px, py] = along(up, 0.14 + i * 0.12), a = Math.atan2((py - b.cy) * 1.3 - b.h * 0.2, px - b.cx), h = b.h * between(k, 51 + i, 0.26, 0.42); s.plane(band([px, py, px + Math.cos(a) * h, py + Math.sin(a) * h], (t) => lerp(w * 2.2, w * 0.6, t)), s.black, { key: key(k, 60 + i), under: s.c('#6b4a36'), dir: 1.5 }) }
  const brow = playing(s, o, 'brow')[0], arch = brow ? simplify(brow.pts, 2.4) : S > 60 && s.scene.imagination > 0.1 ? curve([X(-d * 0.52), lerp(hi, b.y0, 0.62), X(-d * 0.3), lerp(hi, top, 0.35), X(d * 0.1), hi + b.h * 0.06, X(d * 0.47), lerp(hi, b.y0, 0.3)], false, 6) : null
  if (arch) { const f = s.shape(band(arch, (t) => b.h * 0.15 * Math.sin(Math.PI * clamp(0.12 + t * 0.82)) + 3), s.c('#2b1d17'), { key: key(k, 70), under: s.black, dir: 0.2 }, w * 0.7); s.stripes(f, 1.1 * d, b.h * 0.07, w * 0.5, s.c('#a8542f'), { late: 0.2, dry: 0.4 }) }
  loose(s, o, w * 0.8, 'outline', 'pupil', 'iris', 'eye', 'lash', 'brow')
}

export const heart: Recipe = (s, o, k) => {
  const p = shapeOf(s, o), b = bounds(p), w = weight(b.w), c = paintOf(s, o, s.role('heart')), st = s.steps(c), notch = [b.cx, b.y0] as const, seam = curve([notch[0], b.y0 - 20, b.cx + s.lee * b.w * 0.05, lerp(b.y0, b.y1, 0.35), b.cx - s.lee * b.w * 0.04, lerp(b.y0, b.y1, 0.7), b.cx, b.y1 + 20])
  echo(s, p, key(k, 60))
  const all = s.plane(S90(b.w) ? chorded(p, k, 0.35) : p, c, { key: key(k, 1), under: st.dark, dir: 1.0, rough: 0.55 }), cut = splitAlong(p, seam)
  let dark: Plane | null = null
  if (cut) { const q = centre(cut[0])[0] * s.lee > centre(cut[1])[0] * s.lee ? cut[0] : cut[1]; dark = s.plane(q, chance(k, 2) < 0.5 ? st.dark : st.partner, { key: key(k, 3), under: c, dir: 2.0, rough: 0.6 }) }
  if (b.w > 110) { if (chance(k, 4) < 0.5) s.lozenges(dark, b.w * 0.16, b.w * 0.24, [st.light, s.black, c], 0.1); else s.stripes(dark, 0.7, b.w * 0.09, w * 0.8, s.cream, { late: 0.15 }) }
  for (const q of within(p, scaled(oval(b.cx - s.lee * b.w * 0.24, b.y0 + b.h * 0.27, b.w * 0.13, b.h * 0.16, 0.5), b.cx, b.cy, 1))) s.plane(q, st.light, { key: key(k, 5), under: c, rough: 0.9 })
  if (cut) s.ink(seam, w * 0.8, { lo: all, key: key(k, 6) })
  s.contour(p, w * 1.15, key(k, 7))
  loose(s, o, w * 0.7, 'outline')
}
const S90 = (w: number) => w > 90

export { TAU, axis, box, chords, moved, simplify, size, split, shade }
