/**
 * Bodies on four legs that were drawn whole: a cow, a sheep, whatever a hand makes in one round of the pencil. The
 * shared builders know one good dog and put it in the place of all of them. Here the visitor's own silhouette is the
 * body: this file only finds what is leg, head, tail and spot in it, and each manner paints that in its own way.
 */
import type { CleanStroke, Kind, Scene, SceneObject } from '../../types.ts'
import { type Bounds, type Poly, band, bounds, centre, clamp, crossings, curve, hull, inside, length, lerp, scaled, simplify, size, split } from './geom.ts'
import { cutout, joined } from './cuts.ts'
import { openAir as outside } from '../../scene/stage.ts'

export interface Herd {
  /** the body, with its legs and head in it when they were drawn in one line */
  trunk: Poly
  /** what is needed to hang a head that was drawn apart on it */
  neck: Poly | null
  head: Poly
  legs: Poly[]
  /** the legs and the head are part of the trunk's own outline */
  whole: boolean
  spots: { p: Poly; q: CleanStroke }[]
  /** drawn ears and horns: closed ones and pointed ones are shapes, the rest stay lines */
  ears: Poly[]
  tail: Poly | null
  eye: [number, number] | null
  /** where the belly ends and the legs begin */
  belly: number
  foot: number
  /** 1 when it looks to the right */
  d: 1 | -1
  S: number
  /** every stroke this accounts for */
  used: Set<CleanStroke>
}

const known = new WeakMap<SceneObject, Herd | null>()
/** The animal as it was drawn, or null when the shared builder's dog is the better answer. */
export function herdOf(scene: Scene, o: SceneObject): Herd | null {
  if (o.kind !== 'dog') return null
  const was = known.get(o)
  if (was !== undefined) return was
  const h = read(scene, o)
  known.set(o, h)
  return h
}
/** Drawn with its legs in one line: it stands in a field, not in a parlour. */
const grazing = (scene: Scene) => scene.objects.some((o) => herdOf(scene, o)?.whole)
/** Furniture and what is served on it: alone or among themselves these stand in a room, unless somebody drew the ground or anything of the open. */
const HOMELY = new Set<Kind>(['chair', 'table', 'cake', 'icecream', 'cup', 'candle', 'guitar', 'vase', 'apple', 'form', 'line', 'mass']), housed = (scene: Scene) => !scene.horizonDrawn && scene.objects.some((o) => o.kind === 'chair' || o.kind === 'table' || o.kind === 'cake' || o.kind === 'icecream') && scene.objects.every((o) => HOMELY.has(o.kind))
export const openAir = (scene: Scene) => (outside(scene) ? !housed(scene) : grazing(scene))
/** Chairs and tables indoors, from the back to the front: they need a floor to stand on. */
export const furniture = (scene: Scene): SceneObject[] => (openAir(scene) ? [] : scene.objects.filter((o) => (o.kind === 'chair' || o.kind === 'table') && Math.max(o.box.w, o.box.h) > 50).sort((a, z) => a.box.y + a.box.h - z.box.y - z.box.h))
/** Where the wall behind them ends: above their far feet, and never where the visitor drew the floor otherwise. */
export const skirting = (list: SceneObject[], drawn: number | null): number => drawn ?? clamp(Math.min(...list.map((o) => o.box.y + o.box.h - clamp(Math.min(o.box.h * 0.42, o.box.w * 0.6), 44, 150))), 260, 690)
/** The field lies under its feet, wherever on the board it was drawn, and its back is against the sky. */
export function pastured(scene: Scene): Scene {
  if (outside(scene) || !grazing(scene)) return scene
  const y = Math.min(...scene.objects.map((o) => { const h = herdOf(scene, o); return h ? h.foot - (h.foot - h.belly) * 0.4 : o.box.y + o.box.h }))
  return { ...scene, horizon: clamp(y, 240, 690) }
}

const backwards = (p: ArrayLike<number>): Poly => { const o: Poly = []; for (let i = p.length - 2; i >= 0; i -= 2) o.push(p[i]!, p[i + 1]!); return o }

/** The legs of a silhouette: what hangs below the first height, from the ground up, at which it is one broad body. */
function limbs(p: Poly): { legs: Poly[]; belly: number } | null {
  const b = bounds(p), broad = (y: number) => { const x = crossings(p, b.x0 - 9, y, 1, 0); for (let j = 0; j + 1 < x.length; j += 2) if (x[j + 1]! - x[j]! > b.w * 0.42) return true; return false }
  let belly = 0, up = 0
  for (let i = 1; i < 30 && !up; i++) { const y = b.y1 - (b.h * i) / 30; if (broad(y)) up = y; else belly = y }
  if (!up || !belly) return null
  // as high as the gap between the legs goes, and not a hair higher
  for (let i = 0; i < 4; i++) { const y = (up + belly) / 2; if (broad(y)) up = y; else belly = y }
  const deep = b.y1 - belly
  if (deep < b.h * 0.14 || deep > b.h * 0.72) return null
  // (cut a little below that, where two that stand close have parted)
  const legs = split(p, 0, belly + deep * 0.2, 1, 0).flat().filter((q) => { const g = bounds(q); return g.cy > belly && g.h > deep * 0.4 && g.w < b.w * 0.4 && g.h > g.w * 0.35 })
  return legs.length && legs.length < 8 ? { legs, belly } : null
}

/** Where a head comes off: the narrowest place, for its size, at that end of the silhouette. */
function headed(p: Poly, d: number, belly: number, eye: [number, number] | null): { head: Poly; tight: number } | null {
  const b = bounds(p), all = size(p)
  let best: { head: Poly; tight: number } | null = null
  for (const lean of [0, 0.5, 1]) for (let i = 1; i < 10; i++) {
    // the cut leans away from the head like a neck does
    const x = d > 0 ? b.x1 - b.w * 0.05 * i : b.x0 + b.w * 0.05 * i, y = lerp(b.y0, belly, 0.5), dx = lean * d, dy = lean === 1 ? 0.6 : 1
    for (const q of split(p, x, y, dx, dy).flat()) {
      const g = bounds(q), A = size(q)
      if ((g.cx - x) * d <= 0 || A < all * 0.05 || A > all * 0.38 || g.y1 > belly + (b.y1 - belly) * 0.45 || g.w > b.w * 0.5) continue
      if (eye && !inside(q, eye[0], eye[1])) continue
      const at = crossings(p, x, y, dx, dy), m = Math.hypot(dx, dy)
      let cut = 1e9
      // the piece of the cut that belongs to this shape is the one next to it
      for (let j = 0; j + 1 < at.length; j += 2) { const mx = x + dx * (at[j]! + at[j + 1]!) / 2, my = y + dy * (at[j]! + at[j + 1]!) / 2; if (mx > g.x0 - 3 && mx < g.x1 + 3 && my > g.y0 - 3 && my < g.y1 + 3) cut = Math.min(cut, (at[j + 1]! - at[j]!) * m) }
      const tight = cut / Math.sqrt(A)
      if (!best || tight < best.tight) best = { head: q, tight }
    }
  }
  return best
}

const scribbled = (q: CleanStroke) => q.closed || length(q.pts) > 2.1 * Math.hypot(q.box.w, q.box.h)
const mid = (q: CleanStroke): [number, number] => [q.box.x + q.box.w / 2, q.box.y + q.box.h / 2]
/** One pull of the pencil becomes a leg; a leg with two sides is filled between them. `up`: how far it reaches into the body. */
function grown(q: CleanStroke, w: number, up: number): Poly {
  const n = q.pts.length, two = q.closed || (q.box.w > w * 0.9 && Math.hypot(q.pts[0]! - q.pts[n - 2]!, q.pts[1]! - q.pts[n - 1]!) < q.box.h * 0.7), own = two ? hull(Array.from(q.pts)) : null
  if (own && size(own) > w * q.box.h * 0.4) { const b = bounds(own); return hull([...own, b.x0 + b.w * 0.1, b.y0 - up, b.x1 - b.w * 0.1, b.y0 - up]) }
  const p = simplify(q.pts, 2), down = p[1]! < p[p.length - 1]! ? p : backwards(p)
  return band([down[0]!, down[1]! - up, ...down], (t) => w * (1.25 - 0.45 * t))
}

function read(scene: Scene, o: SceneObject): Herd | null {
  const all = o.strokes.map((i) => scene.strokes[i]!).filter((q) => q?.thin), S = Math.max(o.box.w, o.box.h), used = new Set<CleanStroke>()
  if (S < 60 || !all.length || all.length > 80) return null
  const areas = all.filter((q) => q.closed).map((q) => ({ q, p: cutout(q, 0.008) })).filter((e): e is { q: CleanStroke; p: Poly } => !!e.p).sort((a, z) => size(z.p) - size(a.p)), first = areas[0], room = o.box.w * o.box.h
  // one silhouette with legs in it, in one line or in a few that meet
  let trunk: Poly | null = null, found: ReturnType<typeof limbs> = null
  if (first && size(first.p) > room * 0.24) { found = limbs(first.p); if (found) { trunk = first.p; used.add(first.q) } }
  if (!found && first?.q.role !== 'head') {
    const long = all.filter((q) => !q.closed && length(q.pts) > S * 0.16 && length(q.pts) < 5 * Math.hypot(q.box.w, q.box.h) && !['tail', 'whisker'].includes(q.role)), p = long.length > 1 && long.length < 7 ? joined(long, 0.12, 0.008) : null
    if (p && size(p) > room * 0.34 && bounds(p).w > o.box.w * 0.7) { found = limbs(p); if (found) { trunk = p; for (const q of long) used.add(q) } }
  }
  if (found && trunk) {
    // a leg may have been added with a line of its own. Two at least, and not all under one end, or it is no body on legs.
    const b = bounds(trunk), y = found.belly
    for (const q of all) if (!used.has(q) && q.box.y + q.box.h > b.y1 - (b.y1 - y) * 0.4 && q.box.h > (b.y1 - y) * 0.6 && q.box.h > q.box.w * 1.1 && q.box.y > b.y0 + b.h * 0.2 && !['tail', 'ear'].includes(q.role)) { found.legs.push(grown(q, clamp(b.w * 0.075, 5, 40), 0)); used.add(q) }
    const x = found.legs.map((p) => bounds(p).cx)
    if (x.length < 2 || Math.max(...x) - Math.min(...x) < b.w * 0.25) { found = trunk = null; used.clear() }
    else found.legs.sort((a, z) => bounds(a).cx - bounds(z).cx)
  }
  const whole = !!found
  if (!trunk) {
    // a barrel, a ring for the head and sticks: only its spots tell it from a dog
    if (!first || size(first.p) < room * 0.14 || first.q.role === 'head') return null
    trunk = first.p; used.add(first.q)
  }
  const b = bounds(trunk), body = trunk, on = (q: CleanStroke) => inside(body, ...mid(q)), spots: Herd['spots'] = []
  let belly = found?.belly ?? b.y1 - b.h * 0.2
  // an eye is small and lies near one end; a spot is rubbed in, or closed, and lies on the body
  const small = all.filter((q) => !used.has(q) && on(q) && Math.max(q.box.w, q.box.h) < S * (q.closed ? 0.1 : 0.05)), far = (q: CleanStroke) => Math.abs(mid(q)[0] - b.cx) / b.w, given = o.parts.eye ?? o.parts.eyeL
  const eyed = small.filter((q) => far(q) > 0.24 && mid(q)[1] < lerp(b.y0, belly, 0.72)).sort((p, q) => (q.role === 'eye' ? 1 : 0) - (p.role === 'eye' ? 1 : 0) || mid(p)[1] - mid(q)[1])[0]
  for (const q of all) if (!used.has(q) && q !== eyed && on(q) && scribbled(q) && q.box.w * q.box.h > size(body) * 0.006 && Math.max(q.box.w, q.box.h) < S * 0.45) {
    const p = q.closed ? cutout(q, 0.03) : simplify(hull(Array.from(q.pts)), Math.max(2, S * 0.008), true)
    if (p && p.length >= 6 && size(p) < size(body) * 0.3) { spots.push({ p, q }); used.add(q) }
  }
  let eye: Herd['eye'] = eyed ? mid(eyed) : given ? [given[0]!, given[1]!] : null, head: Poly | null = null, neck: Poly | null = null, d: 1 | -1 = 1, legs = found?.legs ?? []
  if (eyed) used.add(eyed)
  // a head drawn as a ring of its own
  const ring = areas.find((e) => e.q !== first?.q && !spots.some((s) => s.q === e.q) && size(e.p) > size(body) * 0.05 && size(e.p) < size(body) * 0.9 && Math.min(e.q.box.w, e.q.box.h) > S * 0.09 && mid(e.q)[1] < b.y1 && !on(e.q) && !['leg', 'ear', 'tail'].includes(e.q.role))
  if (ring) {
    head = ring.p; used.add(ring.q)
    const g = bounds(head), skull = head; d = g.cx < b.cx ? -1 : 1
    const tx = clamp(g.cx, b.x0 + b.w * 0.2, b.x1 - b.w * 0.2), ty = lerp(b.y0, b.y1, 0.42), dx = tx - g.cx, dy = ty - g.cy, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L, r = Math.min(g.w, g.h) * 0.36, z = b.h * 0.32
    if (L > Math.min(g.w, g.h) * 0.4) neck = [g.cx + nx * r, g.cy + ny * r, tx + nx * z, ty + ny * z, tx - nx * z, ty - ny * z, g.cx - nx * r, g.cy - ny * r]
    if (eye && !inside(skull, eye[0], eye[1])) eye = null
    const inner = eye ? undefined : all.find((q) => !used.has(q) && inside(skull, ...mid(q)) && Math.max(q.box.w, q.box.h) < Math.min(g.w, g.h) * 0.4 && (q.closed || q.role === 'eye'))
    if (inner) { eye = mid(inner); used.add(inner) }
  } else if (whole) {
    // the head is at the end that reaches out over the legs, and is narrow where it leaves the body
    const L = bounds(legs[0]!), R = bounds(legs[legs.length - 1]!), top = (x0: number, x1: number) => { let y = 1e9; for (let i = 0; i < body.length; i += 2) if (body[i]! >= x0 && body[i]! <= x1) y = Math.min(y, body[i + 1]!); return Math.min(y, b.y1) }
    const l = headed(body, -1, belly, eye), r = headed(body, 1, belly, eye), lean = ((b.x1 - R.x1) - (L.x0 - b.x0)) / b.w * 2.2 + (top(b.x0, b.x0 + b.w * 0.25) - top(b.x1 - b.w * 0.25, b.x1)) / b.h * 1.5 + ((l?.tight ?? 3) - (r?.tight ?? 3)) * 0.5 + (eye ? Math.sign(eye[0] - b.cx) * 2 : 0)
    d = r && (lean > 0 || !l) ? 1 : -1
    head = (d > 0 ? r : l)?.head ?? null
  }
  if (!head || (!whole && !spots.length)) return null
  // legs that were drawn as sticks or loops grow out of the belly
  if (!whole) {
    const low = all.filter((q) => !used.has(q) && q.box.y + q.box.h > b.y1 + b.h * 0.12 && q.box.y > b.cy && q.box.h > q.box.w * 0.5 && mid(q)[0] > b.x0 - S * 0.05 && mid(q)[0] < b.x1 + S * 0.05 && q.role !== 'tail')
    for (const q of low) { legs.push(grown(q, clamp(b.w * 0.075, 5, 40), Math.max(0, q.box.y - lerp(b.cy, b.y1, 0.5)))); used.add(q) }
    legs = legs.sort((p, q) => bounds(p).cx - bounds(q).cx).slice(0, 8)
    if (legs.length < 2) return null
    belly = b.y1
  }
  const h = bounds(head), ears: Poly[] = []
  for (const q of all) {
    if (used.has(q)) continue
    const [x, y] = mid(q), big = Math.max(q.box.w, q.box.h)
    // what stands on the head and has two sides is an ear or a horn
    if (x < h.x0 - h.w * 0.3 || x > h.x1 + h.w * 0.3 || y > h.cy || big > Math.max(h.w, h.h) * 1.3 || big < S * 0.025 || inside(head, x, y) || !(q.closed || Math.min(q.box.w, q.box.h) > big * 0.2)) continue
    const p = q.closed ? cutout(q, 0.03) : simplify(Array.from(q.pts), 2)
    if (p && p.length >= 6 && size(p) > 20) { ears.push(p); used.add(q) }
  }
  const back = d > 0 ? b.x0 : b.x1, tailed = all.filter((q) => !used.has(q) && !q.closed && (q.role === 'tail' || ((mid(q)[0] - back) * d < S * 0.1 && !on(q))) && length(q.pts) > S * 0.06 && q.box.y < belly).sort((p, q) => length(q.pts) - length(p.pts))[0]
  let tail: Poly | null = null
  if (tailed) {
    const p = simplify(tailed.pts, 2), near = Math.abs(p[0]! - back) < Math.abs(p[p.length - 2]! - back) ? p : backwards(p), w = clamp(S * 0.022, 3, 13)
    // it is sewn to the body, and ends in a tuft
    tail = band(curve([...joint(body, near[0]!, near[1]!), ...near]), (t) => w * (t > 0.72 ? 1 + 1.5 * Math.sin(Math.min(1, (t - 0.72) / 0.28) * 2.6) : 1.15 - 0.3 * t)); used.add(tailed)
  }
  return { trunk: body, neck, head, legs, whole, spots, ears, tail, eye, belly, foot: o.box.y + o.box.h, d, S, used }
}
/** The place on a shape next to a point, a little inside it; nothing when the point is in it already. */
function joint(p: Poly, x: number, y: number): Poly {
  if (inside(p, x, y)) return []
  let best = 1e18, at: Poly = [x, y]
  for (let i = 0; i < p.length; i += 2) { const j = (i + 2) % p.length; for (const t of [0, 0.33, 0.67]) { const px = lerp(p[i]!, p[j]!, t), py = lerp(p[i + 1]!, p[j + 1]!, t), v = (px - x) ** 2 + (py - y) ** 2; if (v < best) { best = v; at = [px, py] } } }
  const [cx, cy] = centre(p)
  return [lerp(at[0]!, cx, 0.05), lerp(at[1]!, cy, 0.05)]
}

/** The far end of the head, where nostrils and mouth are: the third of it that lies away from the body. */
export function muzzle(h: Herd): { p: Poly; b: Bounds; x: number; y: number } {
  const b = bounds(h.head), x = b.cx + h.d * b.w * 0.16, q = split(h.head, x, b.cy, -0.35 * h.d, 1).flat().sort((a, z) => (bounds(z).cx - bounds(a).cx) * h.d)[0] ?? scaled(h.head, b.cx + h.d * b.w * 0.25, b.cy, 0.5), g = bounds(q)
  return { p: q, b: g, x: g.cx, y: lerp(g.y0, g.y1, 0.62) }
}

/** Two horns, where nobody drew any and its spots say it is a cow; and one ear behind them. Each: root, root, tip. */
export function crowned(h: Herd): { horns: Poly[]; ear: Poly } {
  const b = bounds(h.head), r = Math.min(b.w, b.h), x = b.cx - h.d * b.w * 0.12, at = (u: number): [number, number] => { const v = clamp(u, b.x0 + b.w * 0.06, b.x1 - b.w * 0.06), y = crossings(h.head, v, b.y0 - 9, 0, 1)[0]; return [v, y === undefined ? b.y0 + 2 : b.y0 - 9 + y] }
  const horn = (u: number, out: number): Poly => { const [px, py] = at(u), w = r * 0.075, l = r * 0.34; return curve([px - out * w, py + r * 0.05, px + out * (l * 0.42 - w * 0.9), py - l * 0.42, px + out * l * 0.36, py - l, px + out * (l * 0.72 + w * 0.5), py - l * 0.42, px + out * w, py + r * 0.05], true, 4, new Set([0, 2, 4])) }
  const [ex, ey] = at(b.cx - h.d * b.w * 0.36), l = r * 0.38, y = ey + r * 0.1
  return { horns: [horn(x - r * 0.13, -1), horn(x + r * 0.17, 1)], ear: curve([ex + h.d * r * 0.05, y - r * 0.07, ex - h.d * l * 0.5, y - r * 0.14, ex - h.d * l, y + r * 0.03, ex - h.d * l * 0.45, y + r * 0.13, ex + h.d * r * 0.05, y + r * 0.09], true, 4, new Set([0, 2, 4])) }
}
/** Its eye: where it was drawn, or high on the head and a little towards the nose. */
export function gazeOf(h: Herd): [x: number, y: number, r: number] { const b = bounds(h.head), r = Math.min(b.w, b.h); return h.eye ? [h.eye[0], h.eye[1], r] : [b.cx + h.d * b.w * 0.04, b.y0 + b.h * 0.38, r] }
