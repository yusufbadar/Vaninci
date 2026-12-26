/**
 * Animals with a body. The shared builders know where a thigh, a tail and an ear go for whatever was scribbled; here
 * those parts become cut-outs laid over each other, light against dark, and the face looks at us with both eyes even
 * when the head is seen from the side.
 */
import { Material, type RGB, type SceneObject } from '../../types.ts'
import { lightness } from './colour.ts'
import { type Bounds, type Poly, between, bounds, centre, chance, choose, chorded, clamp, curve, hull, inside, key, length, lerp, oval, simplify, size, splitAlong, toward, within } from './geom.ts'
import { against, cutout, echo, facet, paintOf, playing, shapeOf, strokesOf, weight } from './cuts.ts'
import { eye } from './face.ts'
import type { Ladder } from './paintbox.ts'
import { type Herd, crowned, gazeOf, herdOf, muzzle } from './herd.ts'
import { type Stage, toLab } from './stage.ts'
import { type Recipe, loose } from './things.ts'

type Job = 'far' | 'torso' | 'skull' | 'snout' | 'ear' | 'leg' | 'tail' | 'patch'
export interface Part { p: Poly; b: Bounds; a: number; L: number; job: Job }
/** `muzzle`: the broad one of a cow, with the holes in it */
export interface Body { parts: Part[]; eyes: Bounds[]; nose: Bounds | null; muzzle: { p: Poly; b: Bounds; holes: Bounds[] } | null; S: number }

const holds = (o: Bounds, i: Bounds, by = 1.5) => i.x0 >= o.x0 - by && i.x1 <= o.x1 + by && i.y0 >= o.y0 - by && i.y1 <= o.y1 + by
/** The parts the shared builders made for a thing, back to front, each with the job its place gives it. */
export function bodyOf(s: Stage, o: SceneObject): Body | null {
  const at = s.scene.objects.indexOf(o), S = Math.max(o.box.w, o.box.h), all: { p: ArrayLike<number>; b: Bounds; a: number; L: number }[] = []
  for (const f of s.base?.alone?.(at) ?? s.base?.fills ?? []) if (f.object === at && f.mat === Material.object && f.paths[0] && f.paths[0].length > 7) { const p = f.paths[0], b = bounds(p); if (b.w < 990) all.push({ p, b, a: size(p), L: lightness(f.color) }) }
  if (all.length < 4) return null
  // an eye is a small dark thing in a small pale one: three or more shapes, each inside the last
  // (and it is round about its middle: a small head holds a cheek, an eye and a nostril, but never one within the other)
  let eyes: Bounds[] = []
  const used = new Set<number>(), spans: [number, number][] = [], midst = (o: Bounds, i: Bounds) => Math.abs(i.cx - o.cx) < o.w * 0.27 && Math.abs(i.cy - o.cy) < o.h * 0.33, tame = o.kind === 'cat' || o.kind === 'dog'
  for (let i = 0; i < all.length; i++) {
    let j = i, dark = all[i]!.L < 0.32
    while (j + 1 < all.length && holds(all[i]!.b, all[j + 1]!.b) && (tame || midst(all[i]!.b, all[j + 1]!.b)) && all[j + 1]!.a < all[i]!.a) { j++; if (all[j]!.L < 0.32) dark = true }
    if (j > i + 1 && dark && all[i]!.a < S * S * 0.02 && all[i]!.b.w < all[i]!.b.h * 2.6) { eyes.push(all[i]!.b); spans.push([i, j]); for (let q = i; q <= j; q++) used.add(q); i = j }
  }
  // (a muzzle with its nostrils is built like an eye too: of three the two that are alike are the eyes)
  if (!tame && eyes.length > 2) {
    let pair = [0, 1], least = Infinity
    for (let i = 0; i < eyes.length; i++) for (let j = i + 1; j < eyes.length; j++) { const a = eyes[i]!, b = eyes[j]!, m = Math.max(a.w, b.w), off = (Math.abs(a.w - b.w) + Math.abs(a.h - b.h) + Math.abs(a.cy - b.cy) * 0.5) / m; if (off < least) { least = off; pair = [i, j] } }
    for (const [i, [a, z]] of spans.entries()) if (!pair.includes(i)) for (let q = a; q <= z; q++) used.delete(q)
    eyes = pair.map((i) => eyes[i]!)
  }
  const near = (b: Bounds) => Math.min(...eyes.map((e) => Math.hypot(b.cx - e.cx, b.cy - e.cy)), 1e9), nose = all.filter((q, i) => !used.has(i) && q.a < S * S * 0.006 && q.a > S * S * 0.0002 && q.b.w < q.b.h * 2.4 && q.b.h < q.b.w * 2.4 && near(q.b) < S * 0.24).sort((q, z) => q.L - z.L)[0]?.b ?? null
  const big = all.filter((q, i) => !used.has(i) && q.a > S * S * 0.005), most = big.reduce((q, z) => (z.a > q.a ? z : q), big[0]!)
  if (!most) return null
  // (a teddy's head is larger than all the rest of it: then the body is the largest thing below)
  // (a dark knot in the tail is no eye: the first one that sits in some head counts)
  const e = (tame ? undefined : eyes.find((z) => big.some((q) => q !== most && inside(q.p, z.cx, z.cy) && q.a < most.a * 0.7))) ?? eyes[0], trunk = !tame && e && most.b.w < most.b.h * 1.5 && inside(most.p, e.cx, e.cy) ? big.filter((q) => q.b.w > most.b.w * 0.5 && q.b.cy > most.b.cy + most.b.h * 0.3 && q.a > most.a * 0.2 && !holds(most.b, q.b, most.b.w * 0.12)).sort((q, z) => z.a - q.a)[0] : undefined, torso = trunk ?? most
  const heads = e ? big.filter((q) => q !== torso && inside(q.p, e.cx, e.cy)).sort((q, z) => z.a - q.a) : [], skull = heads[0], parts: Part[] = []
  const ahead = skull && skull.b.cx < torso.b.cx ? -1 : 1
  // horns and ears of a small head are too small to count as parts of the animal, but it is known by them
  const tips = tame || !skull ? [] : all.filter((q, i) => !used.has(i) && q.a <= S * S * 0.005 && q.a > Math.max(S * S * 0.0008, skull.a * 0.035) && q.b.cy < skull.b.cy && q.b.y1 > skull.b.y0 - skull.b.h * 0.8 && q.b.cx > skull.b.x0 - skull.b.w * 0.7 && q.b.cx < skull.b.x1 + skull.b.w * 0.7 && !inside(skull.p, q.b.cx, q.b.cy))
  for (const q of tips.length ? all.filter((z) => big.includes(z) || tips.includes(z)) : big) {
    const b = q.b, p = simplify(q.p, Math.max(1.2, Math.hypot(b.w, b.h) * 0.02), true)
    if (p.length < 6) continue
    const low = b.y1 > torso.b.y1 - torso.b.h * 0.06, out = b.cx < torso.b.x0 + torso.b.w * 0.06 || b.cx > torso.b.x1 - torso.b.w * 0.06
    const job: Job = q === torso ? 'torso' : q === skull ? 'skull' : tips.includes(q) ? 'ear' : skull && holds(skull.b, b, skull.b.w * 0.12) ? 'snout' : !tame && skull && q.a < skull.a * 0.8 && (b.cx - skull.b.cx) * ahead > skull.b.w * 0.2 && b.cy > skull.b.y0 && b.y0 < skull.b.y1 && b.cy < skull.b.y1 + skull.b.h * 0.3 ? 'snout' : skull && b.y1 < skull.b.cy + skull.b.h * 0.3 && b.cx > skull.b.x0 - 8 && b.cx < skull.b.x1 + 8 && q.a < skull.a * 0.6 ? 'ear' : !tame && out && !low && (b.cx - torso.b.cx) * ahead < 0 && q.a < torso.a * 0.4 ? 'tail' : q.L < torso.L - 0.07 ? 'far' : low && b.h > b.w * 1.15 ? 'leg' : out && q.a < torso.a * 0.4 ? 'tail' : 'patch'
    parts.push({ p, b, a: q.a, L: q.L, job })
  }
  // (where nobody told us what a dog looks like, a nose is small, sits on the head and before the eye)
  const snub = tame || !skull || !e ? nose : all.filter((q, i) => !used.has(i) && q.L < skull.L - 0.12 && q.a > S * S * 0.0002 && q.b.w < skull.b.w * 0.3 && q.b.h < skull.b.h * 0.45 && (q.b.cx - e.cx) * ahead > skull.b.w * 0.1 && q.b.cy > e.y0 && q.b.y1 < skull.b.y1 + skull.b.h * 0.25 && near(q.b) < skull.b.w * 1.1).sort((q, z) => (z.b.cx - q.b.cx) * ahead)[0]?.b ?? null
  const holes = (m: { p: ArrayLike<number>; a: number; L: number }) => all.filter((q, i) => !used.has(i) && q.L < m.L - 0.15 && q.a < m.a * 0.12 && q.a > m.a * 0.006 && inside(m.p, q.b.cx, q.b.cy) && q.b.w < q.b.h * 2.2 && q.b.h < q.b.w * 2.6).map((q) => q.b)
  const broad = tame || !skull || eyes.length < 2 ? undefined : big.concat(all.filter((q, i) => !used.has(i) && q.a <= S * S * 0.005)).find((q) => q !== skull && q !== torso && q.a > skull.a * 0.1 && q.a < skull.a * 0.6 && q.b.w > skull.b.w * 0.5 && q.b.cy > skull.b.cy && inside(skull.p, q.b.cx, q.b.cy) && holes(q).length === 2)
  return { parts, eyes, nose: snub, muzzle: broad ? { p: simplify(broad.p, Math.max(1, broad.b.w * 0.03), true), b: broad.b, holes: holes(broad) } : null, S }
}

/** [coat, second colour, far legs, one loud patch] */
const PELTS: [string, string, string, string][] = [['#cba33f', '#ece9dd', '#1f1b18', '#c9552f'], ['#a8673a', '#e4d2a4', '#1c2b66', '#ecbd36'], ['#ece9dd', '#8fa6bd', '#1f1b18', '#d8423f'], ['#7d8a93', '#ece9dd', '#1f1b18', '#33705a']]

/**
 * An animal as it was drawn: the whole silhouette one sheet, folded once; its legs two and two in other colours, its
 * spots black paper pasted over the fold, and on the head from the side both eyes of the head from the front.
 */
const ox = (s: Stage, o: SceneObject, k: number, h: Herd) => {
  const { S, d } = h, w = weight(S), all = strokesOf(s, o), b = bounds(h.trunk), hb = bounds(h.head), pelt = choose(k, 71, h.spots.some(({ q }) => q.neutral) ? PIED : COATS).map((q) => s.c(q)) as [RGB, RGB, RGB, RGB], own = o.tint || all.some((q) => !q.neutral) ? paintOf(s, o, pelt[0]) : null, coat = own ?? pelt[0], st = s.steps(coat), second = own ? st.light : pelt[1], third = own ? st.partner : pelt[2], loud = own ? st.dark : pelt[3], big = S > 130
  const p = big ? chorded(h.trunk, k, 0.22, 0.012) : h.trunk
  echo(s, p, key(k, 60)); if (!h.whole) echo(s, h.head, key(k, 61), 0.8)
  if (h.tail) { s.plane(h.tail, s.black, { key: key(k, 62), under: coat, dir: 1 }); s.contour(h.tail, w * 0.4, key(k, 63)) }
  const leg = (q: Poly, i: number) => {
    const g = bounds(q), j = key(k, 100 + i), c = i % 2 ? second : loud, x = lerp(g.x0, g.x1, 0.5)
    s.plane(q, c, { key: j, under: coat, dir: 1.5, rough: 0.6 })
    for (const z of toward(q, x, g.cy, 0.1 * d, 1, x + s.lee * 999, g.cy)) s.plane(z, i % 2 ? st.dark : s.steps(c).dark, { key: key(j, 1), under: c, dir: 1.5, rough: 0.65 })
    const y = g.y1 - clamp(g.h * 0.26, 4, S * 0.05)
    for (const z of toward(q, g.cx, y, 1, 0.08 * d, g.cx, 9999)) s.plane(z, s.black, { key: key(j, 2), under: c, dir: 0.1 })
  }
  if (!h.whole) for (const [i, q] of h.legs.entries()) { leg(q, i); s.contour(q, w * 0.8, key(k, 110 + i)) }
  if (h.neck) { const n = facet(s, h.neck, st.dark, { k: key(k, 64), w: w * 0.9, lean: 0.2 * d }); if (big) s.stripes(n[0] ?? null, 0.5 * d, S * 0.045, w * 0.55, s.black, { late: 0.3 }) }
  facet(s, p, coat, { k: key(k, 65), w: 0, at: [lerp(b.x0, b.x1, 0.5 - d * 0.08), lerp(b.y0, h.belly, 0.5)], lean: between(k, 1, 0.15, 0.4) * -d, steps: st })
  // the belly is another sheet, ruled when it is large enough
  for (const q of toward(p, b.cx, lerp(b.y0, h.belly, 0.74), 1, between(k, 2, 0.03, 0.12) * d, b.cx, 9999)) { const z = s.plane(q, second, { key: key(k, 66), under: st.dark, dir: 0.1, rough: 0.65 }); if (big) s.stripes(z, between(k, 3, 1.2, 1.9), S * 0.045, w * 0.5, s.black, { late: 0.4, taper: 0.5 }) }
  if (h.whole) for (const [i, q] of h.legs.entries()) leg(q, i)
  const shin = big && h.whole ? h.legs : []
  // shoulder and haunch, each one curve that comes up out of its leg
  for (const [i, q] of [shin[0], shin[shin.length - 1]].entries()) if (q) { const g = bounds(q), e = i ? 1 : -1, y = lerp(b.y0, h.belly, i === (d > 0 ? 1 : 0) ? 0.62 : 0.4); s.ink(curve([g.cx - e * g.w * 0.5, h.belly + (g.y1 - h.belly) * 0.12, g.cx - e * g.w * 0.62, lerp(h.belly, y, 0.55), g.cx - e * g.w * 0.1, y, g.cx + e * g.w * 0.3, y + S * 0.02]), w * 0.85, { key: key(k, 120 + i), taper: 0.6 }) }
  const ink = toLab(coat)[0] < 0.4 ? s.cream : s.black
  for (const [i, { p: q, q: from }] of h.spots.entries()) {
    const c = from.neutral ? ink : s.tint(from.color), g = bounds(q)
    // (what hangs over the edge of the body is cut off with it)
    for (const z of within(p, hull(q))) { const at = s.plane(z, c, { key: key(k, 130 + i), under: coat, dir: between(k, 140 + i, 0.4, 1.4), rough: 0.7 }); if (at) for (const y of toward(z, g.cx, g.cy, -0.35 * d, 1, g.cx + s.lee * 999, g.cy)) s.plane(y, from.neutral ? (i % 2 ? s.c('#1c2b66') : s.c('#4a2a1e')) : s.steps(c).dark, { key: key(k, 150 + i), under: c, dir: 1.2, rough: 0.7 }) }
  }
  s.contour(p, w, key(k, 67), { gaps: 0.08 })
  // the head: one side of it seen from the front, the nose from the side
  const m = muzzle(h), [ex, ey, r] = gazeOf(h), drawnEars = h.ears.length > 0, extra = drawnEars || s.scene.imagination < 0.3 ? null : crowned(h), wide = clamp(r * 0.34, 7, 86)
  for (const [i, q] of (extra && h.spots.length ? extra.horns : []).entries()) s.shape(q, s.cream, { key: key(k, 160 + i), under: s.black }, w * 0.8)
  for (const [i, q] of (drawnEars ? h.ears : extra ? [extra.ear] : []).entries()) s.shape(q, i % 2 ? second : loud, { key: key(k, 164 + i), under: coat, dir: 0.6 }, w * 0.85)
  s.plane(h.head, third, { key: key(k, 68), under: coat, dir: 1.1, rough: 0.6 })
  for (const q of toward(h.head, ex - d * r * 0.1, ey, -0.32 * d, 1, ex - d * 999, ey)) s.plane(q, st.light, { key: key(k, 69), under: third, dir: 0.8, rough: 0.6 })
  for (const q of within(h.head, hull(m.p))) s.plane(q, own ? second : s.c('#e0ab9b'), { key: key(k, 70), under: third, dir: 0.3, rough: 0.6 })
  if (h.whole) s.contour(h.head, w * 0.9, key(k, 72), { gaps: 0.05 }); else s.contour(h.head, w, key(k, 72))
  if (r < 34) { s.ink([ex - 1, ey, ex + 1, ey + 0.4], Math.max(3, r * 0.16), { key: key(k, 73), taper: 0 }); return }
  const nx = m.x + d * m.b.w * 0.16, ny = lerp(m.b.y0, m.b.y1, 0.46), n = clamp(r * 0.05, 2, 13)
  for (const e of [0, 1]) s.plane(oval(nx - d * e * m.b.w * 0.36, ny - e * n * 0.8, n * 0.8, n * 1.15, 0.4 * d), s.black, { key: key(k, 74 + e) })
  s.ink(curve([hb.cx + d * hb.w * 0.47, lerp(m.b.y0, m.b.y1, 0.72), m.x, lerp(m.b.y0, m.b.y1, 0.82), m.x - d * m.b.w * 0.5, lerp(m.b.y0, m.b.y1, 0.7)]), w * 0.85, { key: key(k, 76), taper: 0.5 })
  const fx = ex - d * wide * 1.02, room = inside(h.head, fx, ey - wide * 0.2)
  if (room) eye(s, key(k, 77), fx, ey - wide * 0.16, wide * 0.8, wide * 0.62, 0.2 * d, d, 'round', s.c('#d9812c'), w * 0.85, S > 260)
  eye(s, key(k, 78), ex, ey, wide, wide * 0.66, -0.12 * d, d, 'almond', s.c('#5f9560'), w, S > 260)
  for (const q of all) if (q.thin && !h.used.has(q) && length(q.pts) > 9) s.ink(simplify(q.pts, 1.8), w * 0.7, { key: key(q.raw[0]!, q.raw[1]!), taper: 0.35 })
}
/** [body, belly and second legs, side of the head, first legs]; the first ones are pale enough for black spots */
const PIED: [string, string, string, string][] = [['#ece9dd', '#8fa6bd', '#cba33f', '#a8673a'], ['#cba33f', '#ece9dd', '#c9552f', '#1c2b66'], ['#ece9dd', '#d98f9b', '#8fbada', '#33705a'], ['#e4d2a4', '#8fbada', '#c9552f', '#4a2a1e']]
const COATS: [string, string, string, string][] = [...PIED, ['#a8673a', '#e4d2a4', '#ecbd36', '#1c2b66'], ['#8fa6bd', '#ece9dd', '#ecbd36', '#4a2a1e']]

export const beast: Recipe = (s, o, k) => {
  const drawn = herdOf(s.scene, o)
  if (drawn) return ox(s, o, k, drawn)
  const body = bodyOf(s, o), skull = body?.parts.find((q) => q.job === 'skull'), torso = body?.parts.find((q) => q.job === 'torso')
  // a head alone has no body to cut
  if (!body || !torso || body.S < 70 || (!skull && o.parts.eyeL && o.parts.eyeR)) return creature(s, o, k)
  const { parts, eyes, nose, S } = body, w = weight(S), pelt = choose(k, 71, PELTS).map((q) => s.c(q)) as [RGB, RGB, RGB, RGB], own = o.tint || strokesOf(s, o).some((q) => !q.neutral) ? paintOf(s, o, pelt[0]) : null, coat = own ?? pelt[0], st = s.steps(coat), second = own ? st.light : pelt[1], loud = own ? st.partner : pelt[3], d = skull && skull.b.cx < torso.b.cx ? -1 : 1
  echo(s, torso.p, key(k, 60)); if (skull) echo(s, skull.p, key(k, 61), 0.8)
  // (a mane and a tail are as dark as a far leg, but they do not stand on anything)
  const floor = Math.max(...parts.map((q) => q.b.y1))
  let patches = 0
  for (const [i, q] of parts.entries()) {
    const j = key(k, 100 + i), p = q.a > S * S * 0.02 ? chorded(q.p, j, 0.4, 0.03) : q.p, line = w * (q.a > S * S * 0.03 ? 1 : 0.8)
    switch (q.job) {
      case 'torso': {
        const f = facet(s, p, coat, { k: j, w: 0, at: [q.b.cx - d * q.b.w * 0.1, q.b.cy], lean: between(j, 1, -0.35, 0.35), steps: st })
        // the belly is another sheet, pale and hatched
        for (const h of toward(p, q.b.cx, q.b.y0 + q.b.h * between(j, 2, 0.56, 0.7), 1, between(j, 3, -0.14, 0.14), q.b.cx, 9999)) { const z = s.plane(h, second, { key: key(j, 4), under: st.dark, dir: 0.1, rough: 0.65 }); if (S > 150) s.stripes(z, between(j, 5, 1.1, 2), S * 0.045, w * 0.55, own ? st.dark : s.black, { late: 0.35, taper: 0.5 }) }
        if (S > 130) { if (chance(j, 6) < 0.5) s.dots(f[1]!, S * 0.085, S * 0.015, s.black); else s.stripes(f[1]!, between(j, 7, 0.2, 0.9), S * 0.055, w * 0.7, s.black, { late: 0.3, taper: 0.6 }) }
        break
      }
      case 'far': s.plane(p, own ? st.dark : pelt[2], { key: j, under: coat, dir: 1.4, rough: 0.6 }); break
      case 'leg': { s.plane(p, coat, { key: j, under: st.dark, dir: 1.5, rough: 0.6 }); for (const h of toward(p, q.b.cx, q.b.cy, 0.08, 1, q.b.cx + s.lee * 999, q.b.cy)) s.plane(h, st.dark, { key: key(j, 1), under: coat, dir: 1.5, rough: 0.65 }); break }
      case 'tail': { const z = s.plane(p, st.light, { key: j, under: st.dark, dir: 0.7, rough: 0.6 }); s.stripes(z, between(j, 1, 0.2, 1), S * 0.04, w, s.black, { late: 0.1, taper: 0.3 }); break }
      case 'skull': facet(s, p, coat, { k: j, w: 0, at: [q.b.cx + d * q.b.w * 0.05, q.b.cy], lean: between(j, 1, -0.3, 0.3), steps: st }); break
      case 'snout': s.plane(p, second, { key: j, under: coat, dir: 0.2, rough: 0.6 }); break
      case 'ear': s.plane(p, chance(j, 1) < 0.5 ? loud : s.black, { key: j, under: coat, dir: 1.2, rough: 0.6 }); break
      default: s.plane(p, patches++ % 2 ? st.light : loud, { key: j, under: coat, dir: 0.8, rough: 0.65 })
    }
    s.contour(p, line, key(j, 9), { gaps: q.job === 'patch' || q.job === 'snout' ? 0.35 : 0.1 })
    // a foot is a black wedge that points where the animal looks
    if ((q.job === 'leg' || q.job === 'far') && S > 110 && (o.kind === 'cat' || o.kind === 'dog' || q.b.y1 > floor - S * 0.09)) { const f = clamp(q.b.w * 0.5, 7, 30), x = lerp(q.b.x0, q.b.x1, 0.5), y = q.b.y1; s.plane([x - d * f * 0.8, y - f * 0.55, x + d * f * 0.4, y - f * 0.7, x + d * f * 1.35, y + f * 0.12, x - d * f * 0.8, y + f * 0.16], q.job === 'far' && !own ? s.c('#4a2a1e') : s.black, { key: key(j, 10), under: coat, dir: 0.1 }) }
  }
  if (!skull) return
  if (eyes.length > 1) mask(s, k, skull.p, eyes.slice(0, 2).map((e) => [e.cx, e.cy]).sort((a, z) => a[0]! - z[0]!) as [number[], number[]], skull.b, S, w, st, o, body.muzzle)
  else if (eyes[0]) {
    // the head from the side, the eyes from the front, as they are known to be
    // (on a small head with a thinner brush, or the lids run into one black spot)
    const e = eyes[0], b = skull.b, fine = Math.min(w, Math.max(1.6, b.w * 0.036)), wide = clamp(b.w * 0.34, 9, 80), up = Math.min(e.cy, b.cy), first = nose ? Math.sign(nose.cx - e.cx) || d : d
    for (const q of within(skull.p, [e.cx - first * wide * 0.5, b.y0 - 9, e.cx + first * b.w, b.y0 - 9, e.cx + first * b.w, e.cy + b.h * 0.1, e.cx - first * wide * 0.1, e.cy + b.h * 0.16])) s.plane(q, second, { key: key(k, 80), under: coat, dir: 0.9, rough: 0.6 })
    if (b.w > 60) eye(s, key(k, 81), e.cx - first * wide * 0.78, up - wide * 0.1, wide * 0.8, wide * 0.6, 0.2 * first, first, 'round', s.c('#d9812c'), fine * 0.85, S > 260 && b.w > 90)
    eye(s, key(k, 82), e.cx + first * wide * 0.12, up, wide, wide * 0.66, -0.12 * first, first, 'almond', s.c('#5f9560'), fine, S > 260 && b.w > 90)
    if (nose) {
      const r = Math.max(nose.w * 0.75, b.h * 0.11)
      s.plane(oval(nose.cx, nose.cy, r * 1.15, r), s.black, { key: key(k, 83) })
      s.ink(curve([nose.cx - first * r * 0.4, nose.cy + r, nose.cx - first * b.w * 0.16, nose.cy + r + b.h * 0.08, nose.cx - first * b.w * 0.42, nose.cy + r + b.h * 0.02]), w * 0.9, { key: key(k, 84), taper: 0.5 })
    }
  }
  if (o.kind === 'dog' && S > 110) { s.ink([skull.b.cx - d * skull.b.w * 0.32, skull.b.y1 + 4, skull.b.cx + d * skull.b.w * 0.05, skull.b.y1 + 9], w * 2, { key: key(k, 85), taper: 0.1 }) }
  loose(s, o, w * 0.7, 'outline', 'eye', 'eyeL', 'eyeR', 'nose', 'mouth', 'body', 'head', 'ear', 'leg', 'tail', 'detail', '')
}
/** A bird at rest: an egg in two colours, the wing a feathered sheet on it, a beak like a thorn, one round eye that has seen us. */
export const perched: Recipe = (s, o, k) => {
  // Where they drew a head of its own, everything that looks or pecks belongs to it: lines that stand out in front of it are the beak
  const P = o.parts, all = strokesOf(s, o), H = P.head, ring = H && all.find((q) => q.role === 'head' && q.closed), front = ring ? all.filter((q) => !q.closed && ['wing', 'detail', 'beak', ''].includes(q.role) && Math.max(q.box.w, q.box.h) < H[2]! * 3 && Math.abs(q.box.x + q.box.w / 2 - H[0]!) > H[2]! * 0.7 && Math.abs(q.box.y + q.box.h / 2 - H[1]!) < H[2]!) : []
  const soft = all.filter((q) => (ring ? ['outline', 'body'] : ['outline', 'body', 'wing', 'head', 'tail']).includes(q.role) && !front.includes(q)), wrap = hull((soft.length ? soft : all).flatMap((q) => Array.from(q.pts))), egg = playing(s, o, 'body', 'outline').map((q) => cutout(q, 0.012)).filter((q): q is Poly => !!q).sort((a, z) => size(z) - size(a))[0],
    // a wing held up or a tail far out would fill the sky between them: then the body alone is the bird
    // but a closed shape far above the legs is only the head
    stands = !egg || !P.legs || P.legs.length < 4 || P.legs[1]! < bounds(egg).y1 + Math.max(o.box.w, o.box.h) * 0.12,
    skin = egg && stands && size(egg) < size(wrap) * (ring ? 1.01 : 0.7) && (!ring || size(egg) > size(wrap) * 0.75) && size(egg) > o.box.w * o.box.h * 0.06 ? egg : wrap, apart_ = skin === egg, b = bounds(skin), S = apart_ ? Math.max(b.w, b.h) * 1.15 : Math.max(b.w, b.h), w = weight(S), thorn = playing(s, o, 'beak')[0], bill = front.length ? bounds(front.flatMap((q) => Array.from(q.pts))) : thorn ? bounds(Array.from(thorn.pts)) : null, eyeAt = P.eye ?? (ring ? [H![0]! + (Math.sign((bill?.cx ?? H![0]! - 1) - H![0]!) || 1) * H![2]! * 0.22, H![1]! - H![2]! * 0.12] : null) ?? [b.cx - s.lee * b.w * 0.2, b.y0 + b.h * 0.26]
  const face_ = Math.sign((bill ? bill.cx : eyeAt[0]!) - (ring && bill ? H![0]! : b.cx)) || 1, main = o.tint ? s.tint(o.tint) : against(s, b.cx, b.cy, k, ['#8fbada', '#ece9dd', '#ecbd36', '#e0ab9b', '#7d8a93']), st = s.steps(main), loud = s.c(choose(k, 1, ['#d8423f', '#2f63b4', '#33705a', '#c9552f'])), p = apart_ ? skin : chorded(skin, k, 0.35, 0.03)
  // (a foot drawn as a loop is a web)
  for (const [i, q] of playing(s, o, 'leg').entries()) if (ring && !q.closed && Math.min(q.box.w, q.box.h) > S * 0.06 && q.box.h < q.box.w * 1.6) s.shape(simplify(q.pts, 2), s.c('#d9812c'), { key: key(k, 2 + i), under: s.black }, w * 0.9); else s.ink(simplify(q.pts, 2), w * 1.15, { key: key(k, 2 + i), taper: 0.15 })
  // a head drawn as a ring of its own is joined to the breast
  for (const q of playing(s, o, 'outline', 'head')) { const h = q.closed ? cutout(q, 0.02) : null; if (!h || h === p || size(h) > size(p) * 0.7 || size(h) < size(p) * 0.06) continue
    const g = bounds(h), tx = b.cx + face_ * b.w * 0.2, ty = b.cy, dx = tx - g.cx, dy = ty - g.cy, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L, a = g.w * 0.36, z = b.h * 0.34, neck: Poly = [g.cx + nx * a, g.cy + ny * a, tx + nx * z, ty + ny * z, tx - nx * z, ty - ny * z, g.cx - nx * a, g.cy - ny * a]
    if (!inside(p, g.cx, g.cy + g.h * 0.5)) { const n = facet(s, neck, st.light, { k: key(k, 24), w, lean: 0.1 * face_, dir: Math.atan2(dy, dx) }); if (S > 130) s.stripes(n[0] ?? null, Math.atan2(dy, dx) + 1.57, S * 0.05, w * 0.55, null, { late: 0.3 }) } }
  echo(s, p, key(k, 20), 0.8)
  const f = facet(s, p, main, { k: key(k, 21), w: 0, at: [b.cx + face_ * b.w * 0.06, b.cy], lean: 0.3 * face_, steps: st, third: true })
  if (S > 130) s.dots(f[2] ?? null, S * 0.1, S * 0.016, s.black)
  // the head, where they drew one of its own
  for (const q of playing(s, o, 'outline', 'head')) { const h = q.closed ? cutout(q, 0.02) : null; if (h && size(h) < size(p) * 0.7 && size(h) > size(p) * 0.08) { const g = facet(s, h, st.light, { k: key(k, 22), w: w * 0.9, lean: -0.2 * face_ }); if (S > 130) s.stripes(g[1] ?? null, 0.9, S * 0.06, w * 0.6, null, { late: 0.3 }) } }
  for (const [i, h] of playing(s, o, 'wing', 'tail').map((q) => [q, cutout(q, 0.02)] as const).filter(([q, p]) => p && size(p) > S * S * (q.role === 'tail' ? 0.004 : 0.018)).map(([, p]) => p!).sort((a, z) => size(z) - size(a)).slice(0, 3).entries()) { const c = i ? (apart_ ? s.c('#ecbd36') : st.dark) : loud, g = facet(s, h, c, { k: key(k, 30 + i), w, lean: 0.4 * face_ }); s.stripes(g[0] ?? null, 1.1 * face_, S * 0.075, w * 0.7, i ? null : s.cream, { late: 0.15, taper: 0.5 }) }
  s.contour(p, w * 1.05, key(k, 40), { gaps: 0.15 })
  // quills, and whatever else has no body of its own
  for (const q of playing(s, o, 'wing', 'tail', 'detail', '')) if (q.thin && !front.includes(q) && size(cutout(q, 0.02) ?? []) <= S * S * (q.role === 'tail' ? 0.004 : 0.018)) s.ink(simplify(q.pts, 2.2), w * 0.9, { key: key(k, 60, q.raw[0]!, q.raw[1]!), taper: 0.35, dry: 0.15 })
  const t = bill, bx = t ? t.cx - face_ * t.w * 0.5 : eyeAt[0]! + face_ * S * 0.12, by = t ? t.cy : eyeAt[1]! + S * 0.03, bl = Math.max(t ? t.w : 0, S * 0.11), bh = Math.max(t ? Math.min(t.h, bl) : 0, S * 0.08)
  s.shape([bx, by - bh * 0.55, bx + face_ * bl, by + bh * 0.1, bx, by + bh * 0.5], s.c('#ecbd36'), { key: key(k, 41), under: s.black }, w * 0.8); s.plane([bx, by, bx + face_ * bl, by + bh * 0.1, bx, by + bh * 0.5], s.c('#b8622c'), { key: key(k, 42), under: s.black })
  const r = clamp(ring ? Math.min(H![2]! * 0.5, S * 0.06) : S * 0.06, 4, 24)
  if (s.gazes) s.gazes.push({ x: eyeAt[0]!, y: eyeAt[1]!, w: r * 2.4, tilt: 0, k: key(k, 43), round: false })
  else { s.shape(oval(eyeAt[0]!, eyeAt[1]!, r), s.cream, { key: key(k, 43), under: s.black }, w * 0.9); s.line([eyeAt[0]! + face_ * r * 0.15, eyeAt[1]!, eyeAt[0]! + face_ * r * 0.15 + 0.6, eyeAt[1]!], r * 0.95, s.black, { taper: 0, swell: 0, dry: 0 }) }
}

/** Anything with a pelt of which only a head, or only an outline, was drawn: cut in light and shade, and looking at us. */
const creature: Recipe = (s, o, k) => {
  const out = shapeOf(s, o), b = bounds(out), S = Math.max(b.w, b.h), w = weight(S), fur = paintOf(s, o, s.role('fur')), st = s.steps(fur), P = o.parts, d = chance(k, 1) < 0.5 ? 1 : -1, cat = o.kind === 'cat', hd = P.head
  const F = hd ? { cx: hd[0]!, cy: hd[1]!, w: hd[2]! * 2, h: hd[2]! * 2 } : cat && b.h < b.w * 1.5 ? b : { cx: b.cx + d * b.w * 0.3, cy: b.y0 + b.h * 0.3, w: Math.min(b.w, b.h) * 0.6, h: Math.min(b.w, b.h) * 0.6 }
  const p = S > 80 ? chorded(out, k, 0.45, 0.03) : out
  echo(s, p, key(k, 60))
  const f = facet(s, p, fur, { k: key(k, 2), w: 0, at: [b.cx + s.lee * b.w * 0.08, b.cy], lean: between(k, 3, -0.3, 0.3), steps: st, third: true })
  if (S > 90) { if (chance(k, 4) < 0.6) s.stripes(f[1]!, between(k, 5, 0.3, 1.0), S * 0.06, w * 0.9, s.black, { late: 0.4, taper: 0.6 }); else s.dots(f[1]!, S * 0.12, S * 0.022, s.black) }
  const seen = P.eyeL && P.eyeR ? [P.eyeL, P.eyeR] as [number[], number[]] : null
  if (seen || (S > 70 && s.scene.imagination > 0.3)) mask(s, k, p, seen ?? [[F.cx - F.w * 0.21, F.cy - F.h * 0.05], [F.cx + F.w * 0.21, F.cy - F.h * 0.05]], F, S, w, st, o, null, d)
  s.contour(p, w, key(k, 30), { lo: f[0] })
  loose(s, o, w * 0.7, 'outline', 'eye', 'eyeL', 'eyeR', 'nose', 'mouth')
}

/** The face: one side in another colour, down a nose drawn from the side; two eyes that do not match; whiskers. */
function mask(s: Stage, k: number, p: Poly, [eL, eR]: [number[], number[]], F: { w: number; h: number }, S: number, w: number, st: Ladder, o: SceneObject, muzzle: Body['muzzle'] = null, d = chance(k, 1) < 0.5 ? 1 : -1) {
  const x0 = (eL[0]! + eR[0]!) / 2, ey = (eL[1]! + eR[1]!) / 2, gap = Math.abs(eR[0]! - eL[0]!), M = F.h
  const nose = curve([x0 - d * gap * 0.05, ey - M * 0.9, x0, ey - M * 0.2, x0 - d * gap * 0.02, ey, x0 + d * gap * 0.34, ey + M * 0.24, x0 + d * gap * 0.02, ey + M * 0.29, x0 + d * gap * 0.12, ey + M * 0.36, x0, ey + M * 0.9], false, 5, new Set([3, 4])), cut = splitAlong(p, nose)
  if (cut) { const far = centre(cut[0])[0] * d > centre(cut[1])[0] * d ? cut[0] : cut[1]; s.plane(far, chance(k, 6) < 0.5 ? st.light : s.steps(st.partner).light, { key: key(k, 7), under: st.main, dir: 1.3 * d, rough: 0.7 }) }
  if (muzzle) {
    // a cow: the broad wet nose in two tones across the whole front, two holes in it that do not match, the mouth under it
    const { p: q, b, holes } = muzzle, rose = s.c('#e0ab9b'), dark = s.steps(rose).dark
    s.plane(q, rose, { key: key(k, 8), under: s.black, dir: 0.1 }); for (const h of toward(q, b.cx, b.cy, 0.2 * d, 1, b.cx + d * 999, b.cy)) s.plane(h, dark, { key: key(k, 30), under: rose, dir: 1.2, rough: 0.7 })
    s.contour(q, w * 0.75, key(k, 31), { gaps: 0.1 })
    for (const [i, h] of holes.entries()) { const r = Math.max(2.2, Math.max(h.w, h.h) * (i ? 0.62 : 0.8)); s.plane(oval(h.cx, h.cy, r, r * (i ? 0.62 : 0.95), 0.4 * (i ? -d : d)), s.black, { key: key(k, 32 + i) }) }
    s.ink(curve([b.x0 + b.w * 0.16, b.y1 - b.h * 0.24, b.cx, b.y1 - b.h * 0.13, b.x1 - b.w * 0.16, b.y1 - b.h * 0.26]), w * 0.7, { key: key(k, 34), taper: 0.6 })
  } else s.shape([x0 - d * gap * 0.1, ey + M * 0.13, x0 + d * gap * 0.34, ey + M * 0.235, x0 + d * gap * 0.02, ey + M * 0.29], s.c('#d98f9b'), { key: key(k, 8), under: s.black }, w * 0.6)
  s.ink(nose.slice(Math.floor(nose.length * 0.12) * 2, Math.floor(nose.length * 0.42) * 2), w * 0.85, { key: key(k, 9), taper: 0.5 })
  if (!muzzle) s.ink(curve([x0 - gap * 0.42, ey + M * 0.33, x0 - gap * 0.18, ey + M * 0.4, x0 + d * gap * 0.03, ey + M * 0.31, x0 + gap * 0.24, ey + M * 0.41, x0 + gap * 0.46, ey + M * 0.32]), w * 0.8, { key: key(k, 10), taper: 0.6 })
  const wide = clamp(gap * 0.66, 8, F.w * 0.4), [a, z] = d > 0 ? [eL, eR] : [eR, eL]
  eye(s, key(k, 11), a[0]!, a[1]!, wide * 1.1, wide * 0.72, -0.15 * d, d, 'almond', s.c('#5f9560'), w, S > 160)
  eye(s, key(k, 12), z[0]!, z[1]! - M * 0.03, wide * 0.8, wide * 0.6, 0.22 * d, d, 'round', s.c('#d9812c'), w * 0.9, S > 160)
  if (o.kind === 'cat' && !strokesOf(s, o).some((q) => q.role === 'whisker')) for (const e of [-1, 1]) for (let i = 0; i < 3; i++) s.ink([x0 + e * gap * 0.55, ey + M * (0.25 + i * 0.045), x0 + e * gap * 1.45, ey + M * (0.17 + i * 0.09)], w * 0.5, { key: key(k, 20 + i, e), taper: 0.6 })
}
