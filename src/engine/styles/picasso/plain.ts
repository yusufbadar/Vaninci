/**
 * Everything without a name, which is most of what people draw. Loops of a scribble turn into shapes, the scribble
 * itself is the black line that holds them, shapes that overlap change colour where they cross.
 */
import type { CleanStroke, RGB, Scene, SceneObject } from '../../types.ts'
import { type Poly, axis, band, beside, between, bounds, centre, chance, chorded, choose, clamp, hull, inside, key, length, lerp, loops, moved, oval, simplify, size, split, toward, turned, walked, within } from './geom.ts'
import { cutout, echo, facet, paintOf, shapeOf, strokesOf, weight } from './cuts.ts'
import { kin } from './reading.ts'
import type { Plane } from './sheet.ts'
import { lightness } from './colour.ts'
import { type Arrangement, arrangement } from './faces.ts'
import type { Stage } from './stage.ts'
import { type Recipe, loose, moulding } from './things.ts'
import { type Lump, lumpOf } from './gather.ts'

const FAMILY = ['#d8423f', '#2f63b4', '#ecbd36', '#ece9dd', '#3f8c5c', '#8d75bd', '#e0ab9b', '#c9552f', '#1f1b18', '#8fbada']
/** A colour for a shape nobody named, that is not its neighbours' colour. */
export const own = (s: Stage, k: number, not?: RGB | null): RGB => {
  for (let i = 0; i < 5; i++) { const c = s.c(FAMILY[Math.floor(chance(k, 60 + i) * FAMILY.length)]!); if (!not || Math.hypot(c[0] - not[0], c[1] - not[1], c[2] - not[2]) > 0.35) return c }
  return s.c('#ece9dd')
}

/** Give a shape something to do: one of his fillings, or nothing at all. */
function fill(s: Stage, p: Plane | null, span: number, k: number, w: number) {
  if (!p || span < 80) return
  const t = chance(k, 70), st = s.steps(p.color)
  if (t < 0.22) s.stripes(p, between(k, 71, 0, 3.1), span * 0.07 + 6, w * 0.7, chance(k, 72) < 0.5 ? null : st.light, { late: 0.15 })
  else if (t < 0.36) s.lozenges(p, span * 0.13 + 14, span * 0.2 + 18, [st.light, st.partner, st.dark], between(k, 73, -0.3, 0.3))
  else if (t < 0.48) s.dots(p, span * 0.09 + 12, span * 0.014 + 2.5, chance(k, 74) < 0.5 ? null : s.cream)
  else if (t < 0.56) s.net(p, 0.7, 2.3, span * 0.07 + 9, w * 0.45, null)
  else if (t < 0.64) s.leaves(p, span * 0.12 + 18, st.dark, between(k, 75, 0, 1.5))
}

/** A picture in the picture: four mitred lengths of moulding, each in another light, and a quiet wall in it for whoever sits there. */
function framed(s: Stage, o: SceneObject, k: number) {
  const q = shapeOf(s, o), b = bounds(q), w = weight(Math.max(b.w, b.h)), m = moulding(b)
  // their own crooked corners
  const near = (x: number, y: number): [number, number] => { let d = Infinity, r: [number, number] = [x, y]; for (let i = 0; i < q.length; i += 2) { const e = Math.abs(q[i]! - x) + Math.abs(q[i + 1]! - y); if (e < d) { d = e; r = [q[i]!, q[i + 1]!] } } return d < (b.w + b.h) * 0.12 ? r : [x, y] }
  const c = [near(b.x0, b.y0), near(b.x1, b.y0), near(b.x1, b.y1), near(b.x0, b.y1)], n = c.map(([x, y], i): [number, number] => [x + (i === 0 || i === 3 ? m : -m), y + (i < 2 ? m : -m)]), O = c.flat(), I = n.flat(), e = s.lee
  echo(s, O, key(k, 90), 0.7)
  const wall = choose(k, 1, [['#33705a', '#1c2b66', '#a9c79a'], ['#4f6485', '#8c2b2a', '#a3bccb'], ['#8c5a3a', '#33404a', '#e6cf86'], ['#6d5aa6', '#4a2a1e', '#ead0dc']])
  s.plane(I, s.c(wall[0]!), { key: key(k, 2), under: s.black, dir: 1.2, rough: 0.6 })
  for (const h of toward(I, lerp(b.x0, b.x1, 0.5 - e * between(k, 3, 0.1, 0.24)), b.cy, between(k, 4, -0.2, 0.2), 1, b.cx - e * 999, b.cy)) s.plane(h, s.c(wall[2]!), { key: key(k, 5), under: s.c(wall[0]!), dir: 1.6, rough: 0.65 })
  for (const h of toward(I, b.cx, lerp(b.y0, b.y1, between(k, 6, 0.62, 0.74)), 1, between(k, 7, -0.1, 0.1), b.cx, b.y1 + 999)) s.plane(h, s.c(wall[1]!), { key: key(k, 8), under: s.black, dir: 0.1, rough: 0.6 })
  const gold = s.steps(o.tint ? s.tint(o.tint) : s.c(choose(k, 9, ['#c9a05e', '#d9a53a', '#a8703f']))), tone = [gold.light, e > 0 ? s.steps(gold.dark).dark : gold.main, gold.dark, e > 0 ? gold.main : s.steps(gold.dark).dark]
  for (let i = 0; i < 4; i++) { const j = (i + 1) % 4, z = s.shape([...c[i]!, ...c[j]!, ...n[j]!, ...n[i]!], tone[i]!, { key: key(k, 10 + i), under: s.c('#4a2a1e'), dir: i & 1 ? 1.571 : 0.02, rough: 0.5 }, w * 0.8); if (m > 15) s.stripes(z, i & 1 ? 0.6 : 0.95, m * 0.62, w * 0.6, i === 2 ? s.black : s.c('#6b4a36'), { late: 0.12 }) }
  s.ink(I, w * 0.75, { closed: true, key: key(k, 15) }); s.contour(O, w * 1.15, key(k, 16), { gaps: 0.05 })
}

export const form: Recipe = (s, o, k) => {
  if (o.parts.frame && Math.min(o.box.w, o.box.h) > 60) return framed(s, o, k)
  const all = lumpOf(o)
  if (all) return block(s, all, k, o.tint ? s.tint(o.tint) : null)
  const raw = shapeOf(s, o), b = bounds(raw), first = kin(s.scene, o), clan = first && s.steps(own(s, s.keyOf(first)))
  whole(s, raw, k, o.tint ? s.tint(o.tint) : clan ? [clan.main, clan.light, clan.dark, clan.main][first === o ? 0 : Math.floor(chance(k, 81) * 4)]! : null)
  loose(s, o, weight(Math.max(b.w, b.h)) * 0.8, 'outline')
}
/** A limb as a narrow board: one half of it lies in the shade. */
export function board(s: Stage, line: Poly, w: number, c: RGB, k: number, ink: number) {
  const p = band(line, (t) => w * (1.08 - 0.2 * t)), a = axis(p), st = s.steps(c), e = Math.cos(a.a) * s.lee > 0 ? 1 : 0, n = line.length, bent = length(line) > Math.hypot(line[n - 2]! - line[0]!, line[n - 1]! - line[1]!) * 1.12
  if (size(p) < 20) return
  s.plane(p, c, { key: k, under: st.dark, dir: a.a, rough: 0.55 })
  if (w > 8) for (const q of bent ? [band(beside(line, s.lee * w * 0.25), (t) => w * (0.52 - 0.1 * t))] : split(p, a.cx, a.cy, Math.cos(a.a + 0.05), Math.sin(a.a + 0.05))[e]) s.plane(q, st.dark, { key: key(k, 1), under: c, dir: a.a, rough: 0.6 })
  if (ink > 0) s.contour(p, ink, key(k, 2), { gaps: 0.1 })
}
/** What a mark on a thing was meant to be: a dot is an eye, everything else a line. */
export const dotted = (q: CleanStroke, S: number) => Math.max(q.box.w, q.box.h) < S * 0.035
/** A thing nobody named, in many strokes: its limbs behind, one body cut in light and shade, its parts each in a colour that belongs to it, and on top what was drawn on it. */
function block(s: Stage, l: Lump, k: number, given: RGB | null) {
  const { S } = l, w = weight(S), c = given ?? own(s, k, s.at(l.box.cx, l.box.cy)?.color), st = s.steps(c), family = [st.dark, st.partner, st.light, st.dark], drawn = (q: CleanStroke, not: RGB) => (q.neutral ? not : s.tint(q.color))
  const { flat } = l
  for (const [i, q] of l.limbs.entries()) if (i !== flat) board(s, q.line, q.w, drawn(q.q, family[i % 2]!), q.k, w * 0.8)
  if (flat >= 0) { const q = l.limbs[flat]!; board(s, q.line, q.w * 1.7, drawn(q.q, c), q.k, w) }
  for (const [i, raw] of l.body.entries()) {
    const j = key(k, 20, i), b = bounds(raw), p = S > 90 ? chorded(raw, j, 0.4, 0.03) : raw
    if (!i) echo(s, p, key(k, 90))
    const f = facet(s, p, i ? st.partner : c, { k: j, w: 0, third: S > 60 })
    if (!i && l.parts.length < 3) fill(s, f[Math.floor(chance(k, 76) * 3)] ?? f[0]!, Math.max(b.w, b.h), k, w)
    s.contour(p, w * 1.1, key(j, 6))
  }
  for (const [i, { p, k: j, q }] of l.parts.entries()) {
    const f = facet(s, simplify(p, S * 0.012, true), drawn(q, family[i % 4]!), { k: j, w: w * 0.85, third: false }), b = bounds(p)
    if (i === 1) fill(s, f[0]!, Math.max(b.w, b.h), j, w)
  }
  for (const q of l.marks) {
    const x = q.box.x + q.box.w / 2, y = q.box.y + q.box.h / 2, j = s.known(q), ink = q.neutral ? null : s.tint(q.color)
    if (dotted(q, S)) s.plane(oval(x, y, clamp(S * 0.018, 4, 9)), ink ?? s.black, { key: j, under: s.black }); else s.line(simplify(q.pts, 1.4), clamp(w * 0.72, 2.6, 6), ink, { closed: q.closed, key: j, swell: 0.45, taper: 0.25, dry: 0.12 })
  }
}
/** One closed shape: a sheet of colour cut in light and shade. */
function whole(s: Stage, raw: Poly, k: number, given: RGB | null) {
  const b = bounds(raw), S = Math.max(b.w, b.h), w = weight(S), c = given ?? own(s, k, s.at(b.cx, b.cy)?.color), below = s.planes.slice(), p = S > 90 ? chorded(raw, k, 0.45, 0.04) : raw
  echo(s, p, key(k, 90))
  const f = facet(s, p, c, { k, w: 0, third: S > 60 })
  fill(s, f[Math.floor(chance(k, 76) * 3)] ?? f[0]!, S, k, w)
  // where it lies over an earlier shape both give way to a third colour
  const skin = hull(p), convex = size(p) > size(skin) * 0.86
  if (convex) for (const q of below) if (q.key && q.b.w < 700 && q.b.x0 < b.x1 && q.b.x1 > b.x0 && q.b.y0 < b.y1 && q.b.y1 > b.y0 && FORMS.has(q)) for (const r of within(q.p, skin)) if (size(r) > 60) s.plane(r, s.steps(q.color).partner, { key: key(k, 80), under: c, dir: 0.7, rough: 0.7 })
  if (f[0]) FORMS.add(f[0])
  s.contour(p, w * 1.1, key(k, 6))
}
const FORMS = new WeakSet<Plane>()

/** These are always sheets, however open they were left. */
const WINGS = new Set(['wing', 'tail', 'fin', 'ear', 'roof', 'sail', 'flame', 'basket', 'canopy'])
/** Strokes that close make shapes, big ones first; what stays open is line. Good for any thing seen from outside: cars, cups, robots. */
export const thing: Recipe = (s, o, k) => {
  const all = strokesOf(s, o), S = Math.max(o.box.w, o.box.h), w = weight(S)
  // a line that nearly comes back to where it began goes round something too: the breast of a bird, a sleeve
  const round_ = (q: CleanStroke, p: Poly) => { const n = q.pts.length, L = Math.max(q.box.w, q.box.h); return Math.hypot(q.pts[0]! - q.pts[n - 2]!, q.pts[1]! - q.pts[n - 1]!) < L * 0.72 && size(p) > q.box.w * q.box.h * 0.42 && L > S * 0.22 }
  const shapes = all.filter((q) => q.thin).map((q) => [q, cutout(q, 0.018)] as const).filter(([q, p]) => p && (q.closed || WINGS.has(q.role) || round_(q, p))).sort((a, z) => size(z[1]!) - size(a[1]!))
  const main = paintOf(s, o, own(s, k)), st = s.steps(main)
  if (shapes.length) echo(s, shapes[0]![1]!, key(k, 90))
  if (!shapes.length || size(shapes[0]![1]!) < o.box.w * o.box.h * 0.2) { const p = shapeOf(s, o); if (o.outline || shapes.length) facet(s, S > 90 ? chorded(p, k, 0.45) : p, main, { k, w, third: S > 60 }) }
  for (const [i, [q, p]] of shapes.entries()) {
    const b = bounds(p!), j = key(k, 3, i), c = !q.neutral ? s.tint(q.color) : i === 0 ? main : [st.partner, st.light, s.black, s.cream, st.dark][(i - 1) % 5]!, L = Math.max(b.w, b.h)
    if (L > 26) { const f = facet(s, p!, c, { k: j, w: q.closed ? w * (i ? 0.85 : 1.05) : 0, third: L > 90 }); if (i < 3) fill(s, f[1] ?? null, L, j, w) } else s.shape(p!, c, { key: j, under: s.black }, w * 0.8)
  }
  for (const q of all) if (q.thin && !q.closed) s.line(simplify(q.pts, 1.6), clamp(q.size * 1.1, w * 0.75, w * 1.4), q.neutral ? null : s.tint(q.color), { key: key(q.raw[0]!, q.raw[1]!), swell: 0.4, taper: 0.25 })
}

const knots = new WeakMap<CleanStroke, Poly[]>()
export const loopsOf = (q: CleanStroke): Poly[] => { let f = knots.get(q); if (!f) knots.set(q, (f = loops(q.pts, true, 140, 16))); return f }
/** Does it wander round anything, or is it only on its way somewhere? */
export const plainLine = (q: CleanStroke) => { const S = Math.max(q.box.w, q.box.h); return q.thin && (length(q.pts) < S * 1.9 || !loopsOf(q).some((p) => size(p) > S * S * 0.06)) }

/** A line under the pen that has come back to where it began is the shape already that it will be when the pen is lifted. (Measured as in scene/geom.ts.) */
function ringOf(q: CleanStroke): Poly | null {
  if (q.closed || q.object >= 0) return null
  const p = q.pts, n = p.length >> 1, m = Math.ceil(n * 0.2)
  let gap = Infinity, a = 0, b = n - 1
  for (let i = 0; i < m; i += 2) for (let j = n - m; j < n; j += 2) { const d = Math.hypot(p[i * 2]! - p[j * 2]!, p[i * 2 + 1]! - p[j * 2 + 1]!); if (d < gap) { gap = d; a = i; b = j } }
  const r = Array.from(p.subarray(a * 2, b * 2 + 2)), L = length(r) + gap
  if (gap > 0.12 * L) return null
  const [first, second] = loops(r, true, 140, 4)
  return first && size(first) * 12.6 > 0.3 * L * L && (!second || size(second) < 0.12 * size(first)) ? first : null
}

/**
 * Letters, arrows and lone lines: not scratches but slabs of paint, cut from board and pasted on a piece of paper,
 * with a black side to them. Read from across the room, whatever stands behind.
 */
/** The pieces a scribble cuts: pale ones that keep quiet, and between them never two loud ones side by side. */
const CALM = ['#ece5d2', '#d8c9a2', '#8fbada', '#c9c5ba', '#e0ab9b', '#a9b7a2'], LOUD = ['#d8423f', '#2f63b4', '#33705a', '#ecbd36', '#c9552f', '#1c2b66'], HEAVY = ['#211d1c', '#1c2b66', '#4a2a1e']
function arranged(s: Stage, a: Arrangement, k: number) {
  const { sheet, faces: all, S, w } = a, whole_ = size(sheet), tints = a.lines.map((q) => (q.neutral ? null : s.tint(q.color)))
  s.plane(moved(sheet, s.lee * w * 1.7, w * 1.2), s.c('#211d1c'), { key: key(k, 85), under: s.c('#6b4a36'), rough: 0.75, dir: 1.4 })
  let odd = 0, even = 0, ruled = 0, dotted = 0
  for (const f of all) {
    const A = size(f.p), j = key(k, f.k), b = bounds(f.p), mine = f.by.slice(0, 2).map((i) => tints[i]).find((c) => c), first = f.odd ? odd++ : even++
    // the largest dark is heavy, the largest light is bare paper; a chosen colour goes where its own line runs
    const c = f.odd ? (mine ? (first % 2 && A > whole_ * 0.05 ? s.steps(mine).dark : mine) : s.c(first ? choose(j, 1, LOUD) : choose(j, 1, HEAVY))) : s.c(first < 2 ? CALM[first]! : choose(j, 1, CALM))
    const at = s.plane(f.p, c, { key: j, under: s.c(f.odd ? '#ece5d2' : '#c9a05e'), rough: 0.68, dir: between(j, 2, 0, 3) })
    if (!at) continue
    const st = s.steps(c), small = Math.min(b.w, b.h)
    // a wide piece is folded once, along a line of its own
    if (A > whole_ * 0.09) { const [x, y] = centre(f.p), t = between(j, 3, -0.6, 0.6); for (const q of toward(f.p, x + between(j, 4, -0.15, 0.15) * b.w, y, Math.sin(t), -Math.cos(t), x + s.lee * 999, y)) s.plane(q, f.odd && lightness(c) < 0.45 ? st.light : st.dark, { key: key(j, 5), under: c, rough: 0.7, dir: between(j, 6, 0, 3) }) }
    if (small > S * 0.1 && A < whole_ * 0.2) { if (!f.odd && ruled < 1 && first > 0) { ruled++; s.stripes(at, between(j, 7, 0.2, 1.4), clamp(small * 0.16, 9, 24), w * 0.5, s.black, { late: 0.25, taper: 0.4 }) } else if (f.odd && dotted < 1 && first > 0) { dotted++; s.dots(at, clamp(small * 0.24, 13, 40), clamp(small * 0.045, 2.4, 7), s.cream) } }
  }
  // where a line was not led to the end, the eye goes on: thin, and broken off
  for (const [i, q] of a.on.entries()) if (length(q) > w * 2) s.ink(q, w * 0.42, { key: key(k, 300 + i), taper: 0.7, dry: 0.4 })
  s.contour(sheet, w * 0.5, key(k, 89))
}
function slabs(s: Stage, list: CleanStroke[], k: number, sheet_ = true) {
  const cut = sheet_ && !list.some((q) => s.letters.has(q)) ? arrangement(s.scene, list, k) : null
  if (cut) {
    arranged(s, cut, k)
    for (const q of list) s.ink(simplify(q.pts, 1.4), cut.lines.includes(q) ? cut.w : cut.w * 0.7, { closed: q.closed, key: key(s.known(q), 7), swell: 0.5, taper: 0.25, dry: 0.12 })
    return
  }
  const all: Poly = list.flatMap((q) => Array.from(q.pts)), b = bounds(all), S = Math.max(b.w, b.h), h = clamp(S * 0.05 + 3, 6, 17), w = weight(S * 0.8) * 0.8, tint = list.find((q) => !q.neutral), lettered = (o: SceneObject) => o.strokes.every((i) => s.letters.has(s.scene.strokes[i]!))
  // (never over something that is already there)
  if (sheet_ && S > 40 && s.scene.imagination > 0.15 && s.scene.mood === 'abstract' && !s.scene.objects.some((o) => o.kind !== 'line' && o.kind !== 'mass' && !lettered(o) && o.box.x < b.x1 - 4 && o.box.x + o.box.w > b.x0 + 4 && o.box.y < b.y1 + 40 && o.box.y + o.box.h > b.y0 - 40)) {
    // the paper: torn a little askew, quiet, its shadow black
    const m = h * 2.2 + 18, t = between(k, 80, -0.05, 0.05), level = s.scene.objects.filter((o) => o.kind !== 'line' && o.kind !== 'mass' && !lettered(o) && o.box.y < b.y1 + m && o.box.y + o.box.h > b.y0 - m), left = level.reduce((x, o) => (o.box.x + o.box.w / 2 < b.cx ? Math.max(x, o.box.x + o.box.w + 6) : x), -1e3), right = level.reduce((x, o) => (o.box.x + o.box.w / 2 > b.cx ? Math.min(x, o.box.x - 8 - h * 1.3) : x), 2e3)
    const L = (x: number) => Math.min(b.x0 - 6, Math.max(x, left)), R = (x: number) => Math.max(b.x1 + 6, Math.min(x, right)), paper = turned([L(b.x0 - m), b.y0 - m * between(k, 81, 0.8, 1.2), R(b.x1 + m * between(k, 82, 0.9, 1.4)), b.y0 - m, R(b.x1 + m), b.y1 + m * between(k, 83, 0.8, 1.3), L(b.x0 - m * between(k, 84, 0.8, 1.2)), b.y1 + m], b.cx, b.cy, t)
    s.plane(moved(paper, s.lee * h * 1.3, h * 0.9), s.c('#211d1c'), { key: key(k, 85), under: s.c('#6b4a36'), rough: 0.75, dir: 1.4 })
    const sheet = s.plane(paper, s.c(chance(k, 86) < 0.65 ? '#ece5d2' : '#d8c9a2'), { key: key(k, 87), under: s.c('#c9a05e'), rough: 0.8, dir: 0.1 })
    if (chance(k, 88) < 0.45) s.stripes(sheet, t, clamp(b.h * 0.12, 14, 30), 1.8, s.c('#8f8878'), { late: 0.5, dry: 0.6 })
    s.contour(paper, w * 0.6, key(k, 89))
  }
  const c = tint ? null : own(s, key(k, 90), s.c('#ece5d2'))
  // a bent line is several bars, one laid over the end of the other
  const bars: { p: Poly; q: CleanStroke; n: number }[] = []
  for (const q of list) {
    // a small m has three uprights in the room of one capital: its bars are narrower, or they and their black sides run together
    const long = length(q.pts), wide = s.letters.has(q) && long > Math.max(q.box.w, q.box.h) * 4.4 ? Math.min(h, Math.max(5, (q.box.w * q.box.h / long) * 0.6)) : h, tight = wide < h
    const line = simplify(q.closed ? [...q.pts, q.pts[0]!, q.pts[1]!] : q.pts, Math.max(2.2, h * 0.3), false)
    if (length(line) < h * 1.2) { bars.push({ p: oval(centre(line)[0], centre(line)[1], h * 1.15), q, n: 0 }); continue }
    let from = 0
    for (let i = 2, n = 0; i < line.length; i += 2) {
      const ux = line[i]! - line[i - 2]!, uy = line[i + 1]! - line[i - 1]!, vx = (line[i + 2] ?? line[i]!) - line[i]!, vy = (line[i + 3] ?? line[i + 1]!) - line[i + 1]!, last = i + 2 >= line.length
      if (!last && ux * vx + uy * vy > 0.55 * Math.hypot(ux, uy) * Math.hypot(vx, vy)) continue
      // (and no bar there is shorter than it is wide)
      if (tight && !last && length(line.slice(from, i + 2)) < wide * 1.5) continue
      if (bars.length < 160) bars.push({ p: band(line.slice(from, i + 2), (t) => wide * (1 + 0.12 * Math.sin(t * 5 + ((k + n) & 7)))), q, n: n++ })
      from = i
    }
  }
  // (beside a colour that was chosen, black was chosen too: such a bar stays black, with a brown side and one grey face)
  const jet = (q: CleanStroke) => q.neutral && !c
  for (const [i, { p, q }] of bars.entries()) s.plane(moved(p, s.lee * h * 0.75, h * 0.55), jet(q) ? s.c('#8a6a4c') : s.black, { key: key(k, 91, i), under: s.c('#6b4a36'), rough: 0.5 })
  for (const { p, q, n } of bars) {
    const j = key(k, 92 + n, q.raw[0]!, q.raw[1]!), paint = q.neutral ? c ?? s.black : s.tint(q.color), st = jet(q) ? { ...s.steps(paint), dark: s.c('#4b4f57'), light: s.c('#4b4f57') } : s.steps(paint), a = axis(p)
    const f = s.plane(p, paint, { key: j, under: st.dark, dir: a.a, rough: 0.55 })
    if (h > 8 && f) for (const r of split(p, a.cx, a.cy, Math.cos(a.a + 0.12), Math.sin(a.a + 0.12))[chance(j, 1) < 0.5 ? 0 : 1]) s.plane(r, chance(j, 2) < 0.6 ? st.dark : st.light, { key: key(j, 3), under: paint, dir: a.a, rough: 0.65 })
    s.contour(p, w * 0.75, key(j, 4), { gaps: 0 })
  }
}

/** Lines lying together (a word, a sum, an arrow) are one piece of work. */
export function together(s: Stage, list: readonly CleanStroke[]): CleanStroke[][] {
  const groups: { b: [number, number, number, number]; list: CleanStroke[] }[] = [], word = s.scene.mood === 'abstract' ? 0.6 : 0.2
  for (const q of list) {
    const own_ = Math.max(q.box.w, q.box.h), g = groups.find(({ b }) => { const near = 44 + word * Math.max(own_, b[2] - b[0], b[3] - b[1]); return q.box.x < b[2] + near && q.box.x + q.box.w > b[0] - near && q.box.y < b[3] + near && q.box.y + q.box.h > b[1] - near })
    if (g) { g.list.push(q); g.b = [Math.min(g.b[0], q.box.x), Math.min(g.b[1], q.box.y), Math.max(g.b[2], q.box.x + q.box.w), Math.max(g.b[3], q.box.y + q.box.h)] }
    else groups.push({ b: [q.box.x, q.box.y, q.box.x + q.box.w, q.box.y + q.box.h], list: [q] })
  }
  return groups.map((g) => g.list)
}
/** Every line that belongs to no thing. */
export function lines(s: Stage, list: CleanStroke[]) {
  const plain: CleanStroke[] = [], wandering: CleanStroke[] = []
  // (a round letter is a letter, also while it is being written)
  for (const q of list) (s.letters.has(q) || (q.object < 0 && s.letters.size > 0) || plainLine(q) ? plain : wandering).push(q)
  // the paper under a line goes down before anything that lies across it; but what was drawn into a loop lies in it, not under it
  const later: CleanStroke[][] = []
  for (const g of together(s, plain)) {
    const x0 = Math.min(...g.map((q) => q.box.x)), x1 = Math.max(...g.map((q) => q.box.x + q.box.w)), y0 = Math.min(...g.map((q) => q.box.y)), y1 = Math.max(...g.map((q) => q.box.y + q.box.h)), at = list.indexOf(g[0]!)
    if (wandering.some((q) => list.indexOf(q) < at && loopsOf(q).some((p) => inside(p, (x0 + x1) / 2, (y0 + y1) / 2)))) later.push(g); else slabs(s, g, s.known(g[0]!))
  }
  for (const q of wandering) { const ring = ringOf(q); if (ring) whole(s, ring, s.known(q), q.neutral ? null : s.tint(q.color)); else thread(s, q, s.known(q)) }
  for (const g of later) slabs(s, g, s.known(g[0]!), false)
}

/** One wandering line: what it encloses is painted, and it is drawn over that with weight. */
export function thread(s: Stage, q: CleanStroke, k: number) {
  const L = length(q.pts), S = Math.max(q.box.w, q.box.h), w = clamp(weight(S) * 1.15, 4, 11)
  const found = loopsOf(q), c = q.neutral ? null : s.tint(q.color)
  // a nearly straight line encloses nothing worth painting
  if (S > 24 && L > S * 1.08) for (const [i, p] of found.entries()) {
    const b = bounds(p), [cx, cy] = centre(p), j = key(k, 5, cx / 6, cy / 6), color = c && i % 3 === 0 ? c : own(s, j, s.at(cx, cy)?.color), f = facet(s, simplify(p, 1.4, true), color, { k: j, w: 0, third: b.w > 90 && b.h > 90 })
    fill(s, chance(j, 9) < 0.6 ? f[0]! : f[1]!, Math.min(b.w, b.h), j, w)
  }
  s.line(simplify(q.pts, 1.2), clamp(q.size * 1.5, w * 0.8, w * 1.5), c && !found.length ? c : null, { closed: q.closed, key: key(k, 7), swell: 0.5, taper: 0.35, dry: 0.18 })
}

/* ------------------------------------------------------------------ paint laid with a broad brush */

const CELL = 8, GW = 125, GH = 100
/**
 * Areas the visitor painted. The strokes are laid into a coarse grid in the order they were made, rubbing out
 * included, and the patches of each colour are cut out of it again as shapes with straightened sides.
 */
export function masses(s: Stage, scene: Scene): { p: Poly; c: RGB; k: number }[] {
  const wide = scene.strokes.filter((q) => (!q.thin && q.role !== 'sky' && q.role !== 'ground' && (q.object < 0 || scene.objects[q.object]!.kind === 'mass')) || q.tool === 'eraser')
  if (!wide.some((q) => q.tool !== 'eraser')) return []
  const grid = new Uint8Array(GW * GH), colors: { c: RGB; k: number }[] = [], index = new Map<number, number>()
  const spent = wide.reduce((n, q) => n + q.pts.length, 0), skip = Math.max(1, Math.ceil(spent / 60000))
  for (const q of wide) {
    let v = 0
    if (q.tool !== 'eraser') { const id = (Math.round(q.color[0] * 15) << 8) | (Math.round(q.color[1] * 15) << 4) | Math.round(q.color[2] * 15); v = index.get(id) ?? 0; if (!v) { if (colors.length > 60) continue; colors.push({ c: s.tint(q.color), k: key(s.seed, id, 77) }); v = colors.length; index.set(id, v) } }
    if (q.regions) { pour(grid, q.regions, v); continue }
    const r = Math.max(CELL * 0.7, q.size / 2), step = Math.max(1, Math.floor(r / 14)) * 2 * skip
    for (let i = 0; i < q.pts.length; i += step) {
      const x = q.pts[i]!, y = q.pts[i + 1]!, y0 = Math.max(0, Math.ceil((y - r) / CELL - 0.5)), y1 = Math.min(GH - 1, Math.floor((y + r) / CELL - 0.5))
      for (let gy = y0; gy <= y1; gy++) { const dy = (gy + 0.5) * CELL - y, h = Math.sqrt(Math.max(0, r * r - dy * dy)), a = Math.max(0, Math.ceil((x - h) / CELL - 0.5)), z = Math.min(GW - 1, Math.floor((x + h) / CELL - 0.5)); if (z >= a) grid.fill(v, gy * GW + a, gy * GW + z + 1) }
    }
  }
  const out: { p: Poly; c: RGB; k: number }[] = []
  for (let v = 1; v <= colors.length; v++) for (const p of trace(grid, v)) { const q = colors[v - 1]!; out.push({ p, c: q.c, k: q.k }) }
  return out.sort((a, z) => size(z.p) - size(a.p)).slice(0, 60)
}

/** A bucket fill: everything inside its contours, holes left out (non-zero winding). */
function pour(grid: Uint8Array, regions: readonly ArrayLike<number>[], v: number) {
  const hit: [number, number][] = []
  for (let gy = 0; gy < GH; gy++) {
    const y = (gy + 0.5) * CELL
    hit.length = 0
    for (const p of regions) for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) { const a = p[j + 1]!, b = p[i + 1]!; if (a > y !== b > y) hit.push([p[j]! + ((p[i]! - p[j]!) * (y - a)) / (b - a), a < b ? 1 : -1]) }
    hit.sort((a, b) => a[0] - b[0])
    for (let i = 0, n = 0; i + 1 < hit.length; i++) { n += hit[i]![1]; if (!n) continue; const a = Math.max(0, Math.ceil(hit[i]![0] / CELL - 0.5)), z = Math.min(GW - 1, Math.floor(hit[i + 1]![0] / CELL - 0.5)); if (z >= a) grid.fill(v, gy * GW + a, gy * GW + z + 1) }
  }
}

/** Outlines of one value in the grid; what is too small to be a patch is dropped. */
const trace = (grid: Uint8Array, v: number): Poly[] => walked(grid, GW, GH, v).map((p) => simplify(p.map((c) => c * CELL), CELL * 1.15, true)).filter((q) => size(q) > 380)

/** Paint them: cut in light and shade like anything else, but calm, for they are the visitor's own flat colour. */
export function patch(s: Stage, m: { p: Poly; c: RGB; k: number }) {
  const b = bounds(m.p), S = Math.max(b.w, b.h), st = s.steps(m.c), k = key(m.k, b.x0 / 40, b.y0 / 40), w = weight(S) * 0.9
  const all = s.plane(m.p, m.c, { key: k, under: st.dark, dir: b.w > b.h ? 0.08 : 1.5, rough: 0.7 })
  let last: Plane | null = null
  for (const q of toward(m.p, b.cx + between(k, 1, -0.2, 0.2) * b.w, b.cy, between(k, 2, -0.7, 0.7), 1, b.cx + s.lee * 9999, b.cy)) last = s.plane(q, st.dark, { key: key(k, 3), under: m.c, dir: 0.3, rough: 0.7 })
  if (S > 160) for (const q of toward(m.p, b.cx, b.cy + between(k, 4, -0.2, 0.25) * b.h, 1, between(k, 5, -0.35, 0.35), b.cx, b.y0 - 999)) for (const r of toward(q, b.cx + between(k, 6, -0.3, 0.3) * b.w, b.cy, 0.5, 1, b.cx - s.lee * 9999, b.cy)) s.plane(r, st.light, { key: key(k, 7), under: m.c, dir: 0.2, rough: 0.75 })
  if (S > 200 && chance(k, 8) < 0.5) s.stripes(last, between(k, 9, 0, 3), 26, 5, chance(k, 10) < 0.5 ? null : st.light, { late: 0.3 })
  s.ink(m.p, w, { closed: true, lo: all, key: key(k, 11), swell: 0.5, dry: 0.35 })
}
