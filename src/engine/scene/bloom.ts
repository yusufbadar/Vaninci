/**
 * What grows, told by how its strokes stand to one another: petals round a centre, a dome on a stalk, a crown on a trunk.
 * Taken out before anything else, because the order they were drawn in says nothing: three sunflowers in a vase are
 * forty strokes that all touch.
 */
import type { Ink } from './clean.ts'
import { bands, roundish, touches } from './find.ts'
import { holds, isTri, midX, midY, type Geo } from './geom.ts'
import { centred } from './group.ts'
import { lookAt, toneOf, unlikely } from './look.ts'
import type { Thing } from './split.ts'

/** More candidates than this are a pattern, not a garden; and it keeps a page full of dots from costing seconds. */
const MANY = 60

/** Everything that is certain about what grows in the picture. */
export function grown(inks: Ink[], ids: number[]): Thing[] {
  const out: Thing[] = [], used = new Set<number>()
  if (ids.length > 700) return out
  for (const find of [held, rosettes, blooms, umbrellas, balloons, toadstools, trees, posies]) for (const t of find(inks, ids.filter((i) => !used.has(i)))) { if (unlikely(t.kind, t.look)) continue; out.push(t); t.ids.forEach((i) => used.add(i)) }
  return out
}

/** What each stroke plays is known here, so nobody has to find it out again. */
function thing(inks: Ink[], kind: string, conf: number, parts: Record<string, number[]>): Thing {
  const extra = Object.entries(parts).flatMap(([role, ids]) => ids.map((i): [number, string] => [i, role])), ids = extra.map((e) => e[0]).sort((a, b) => a - b)
  return { ids, look: lookAt(ids.map((i) => inks[i]!)), kind, conf, extra }
}
const tone = (k: Ink) => (k.neutral ? 'none' : toneOf(k.color))
/** The upper and the lower end of a line. */
const ends = (k: Geo): [number, number, number, number] => { const a = k.y[0]! < k.y[k.n - 1]! ? 0 : k.n - 1, b = k.n - 1 - a; return [k.x[a]!, k.y[a]!, k.x[b]!, k.y[b]!] }

interface Ring { hub: number; x: number; y: number; r: number; /** petals that may be its own, and how far off they are */ petals: Map<number, number> }

/** Has a body, as petals do and rays do not. */
const leafy = (k: Geo) => (k.closed || k.gap < 0.45) && k.hullA > 0.22 * k.w * k.h && k.len > 1.22 * k.diag

/** Distance from a point to the nearest sample of a stroke, and how far out the stroke reaches. */
function reach(k: Geo, x: number, y: number): [number, number] {
  let near = Infinity, far = 0
  for (let i = 0; i < k.n; i++) { const d = Math.hypot(k.x[i]! - x, k.y[i]! - y); if (d < near) near = d; if (d > far) far = d }
  return [near, far]
}

function blooms(inks: Ink[], ids: number[]): Thing[] {
  const leaves = ids.filter((i) => leafy(inks[i]!.geo))
  if (leaves.length < 5 || leaves.length > 160) return []
  const rings: Ring[] = []
  for (const i of leaves) {
    const k = inks[i]!.geo
    if (k.closed && roundish(k) && k.diag > 12 && k.diag < 300 && Math.max(k.w, k.h) < 1.7 * Math.min(k.w, k.h)) rings.push({ hub: i, x: midX(k), y: midY(k), r: (k.w + k.h) / 4, petals: new Map() })
  }
  if (rings.length > MANY) return []
  for (const j of leaves) {
    const k = inks[j]!.geo
    for (const c of rings) {
      if (c.hub === j || k.diag < 0.45 * c.r || k.diag > 14 * c.r || k.diag > 260 || Math.hypot(midX(k) - c.x, midY(k) - c.y) < 0.9 * c.r) continue
      // on a full page most of them are far from one another, and their boxes say so
      const most = 1.7 * c.r + 8
      if (k.box[0] - c.x > most || c.x - k.box[2] > most || k.box[1] - c.y > most || c.y - k.box[3] > most) continue
      const [near, far] = reach(k, c.x, c.y)
      if (far >= 1.5 * c.r && near <= most) c.petals.set(j, near / most)
    }
  }
  // the fullest heads first; a petal between two of them goes to the one it springs from
  const heads: Ring[] = [], taken = new Set<number>()
  for (const c of rings.sort((a, b) => b.petals.size - a.petals.size)) if (!taken.has(c.hub) && c.petals.size > 3) { heads.push(c); taken.add(c.hub); for (const j of c.petals.keys()) taken.add(j) }
  for (const c of heads) for (const [j, cost] of c.petals) if (heads.some((o) => o !== c && (o.hub === j || (o.petals.get(j) ?? 9) < cost))) c.petals.delete(j)
  const used = new Set<number>(), out: Thing[] = []
  for (const c of heads) {
    if (used.has(c.hub)) continue
    let petals = [...c.petals.keys()].filter((j) => !used.has(j))
    if (petals.length < 4) continue
    const size = petals.map((j) => inks[j]!.geo.diag).sort((a, b) => a - b)[petals.length >> 1]!
    petals = petals.filter((j) => inks[j]!.geo.diag > 0.45 * size && inks[j]!.geo.diag < 2.2 * size)
    let round = 0
    for (const j of petals) round |= 1 << (((Math.atan2(midY(inks[j]!.geo) - c.y, midX(inks[j]!.geo) - c.x) + Math.PI) / (Math.PI / 4)) & 7)
    let sectors = 0
    for (let v = round; v; v &= v - 1) sectors++
    // five knobs round a big disc are a turtle, and triangles are the rays of a sun
    if (petals.length < 4 || sectors < Math.min(5, petals.length) || sectors < 4 || (size < 0.7 * c.r && petals.length < 8) || petals.filter((j) => { const k = inks[j]!.geo; return isTri(k) && k.corners.length >= 2 }).length > 0.5 * petals.length) continue
    const far = Math.max(...petals.map((j) => reach(inks[j]!.geo, c.x, c.y)[1])), group = [c.hub, ...petals], leaf: number[] = [], heart: number[] = [], stem = stalk(inks, ids.filter((i) => !used.has(i) && !group.includes(i)), c, far)
    if (petals.length < 5 && stem < 0) continue
    if (stem >= 0) {
      group.push(stem)
      const s = inks[stem]!.geo
      for (const j of leaves) { const k = inks[j]!.geo; if (!group.includes(j) && !used.has(j) && k.diag < 2.2 * size && midY(k) > c.y + 0.8 * far && touches(k, s)) { group.push(j); leaf.push(j) } }
    }
    // small marks inside the centre
    for (const i of ids) { const k = inks[i]!.geo; if (!group.includes(i) && !used.has(i) && k.diag < 1.9 * c.r && Math.hypot(midX(k) - c.x, midY(k) - c.y) < 0.8 * c.r) { group.push(i); heart.push(i) } }
    group.forEach((i) => used.add(i))
    out.push(thing(inks, 'flower', petals.length > 4 ? 0.95 : 0.85, { core: [c.hub, ...heart], petal: petals, stem: stem >= 0 ? [stem] : [], leaf }))
  }
  return out
}

/** The line that leads down from a head of petals; -1 if there is none. */
function stalk(inks: Ink[], ids: number[], c: Ring, far: number): number {
  let best = -1, cost = 1
  for (const i of ids) {
    const k = inks[i]!.geo, e = k.n - 1
    if (k.closed || k.straight < 0.75 || k.len < 0.6 * far) continue
    const a = k.y[0]! < k.y[e]! ? 0 : e, tx = k.x[a]! - c.x, ty = k.y[a]! - c.y, dx = k.x[e - a]! - k.x[a]!, dy = k.y[e - a]! - k.y[a]!, d = Math.hypot(tx, ty)
    if (dy < 0.55 * Math.abs(dx) || d > 1.45 * far || k.y[e - a]! < c.y + 0.9 * far) continue
    // it points back at the centre
    const off = Math.abs(tx * dy - ty * dx) / Math.hypot(dx, dy) / far, v = off + 0.4 * (d / far)
    if (off < 0.55 && v < cost) { cost = v; best = i }
  }
  return best
}

/** From the given end a straight line that curls to one side at its foot, as the handle of an umbrella does; a line that comes all the way back is a stalk. */
function crooked(k: Geo, from: number): boolean {
  const e = k.n - 1, at = (i: number) => (from ? e - i : i), half = Math.round(0.4 * e), x0 = k.x[at(0)]!, y0 = k.y[at(0)]!, dx = k.x[at(half)]! - x0, dy = k.y[at(half)]! - y0, d = Math.hypot(dx, dy)
  if (d < 0.37 * k.len || dy < 0.6 * d) return false
  let turn = 0, out = 0, low = 0, last = Math.atan2(dy, dx)
  const down = (i: number) => ((k.x[at(i)]! - x0) * dx + (k.y[at(i)]! - y0) * dy) / d
  for (let i = half; i + 3 <= e; i += 3) {
    let a = Math.atan2(k.y[at(i + 3)]! - k.y[at(i)]!, k.x[at(i + 3)]! - k.x[at(i)]!) - last
    a = Math.atan2(Math.sin(a), Math.cos(a)); turn += a; last += a
    out = Math.max(out, Math.abs((k.x[at(i + 3)]! - x0) * dy - (k.y[at(i + 3)]! - y0) * dx) / d); low = Math.max(low, down(i + 3))
  }
  return Math.abs(turn) > 1.4 && Math.abs(turn) < 7 && out > 0.09 * k.len && out < 0.5 * k.len && down(e) > 0.45 * low && k.y[at(e)]! > k.box[1] + 0.4 * k.h
}

/** The same drawn as a tube: as wide as a stalk all the way down, and then a foot to one side only. */
function booted(k: Geo): boolean {
  if (!column(k) || k.h < 0.8 * k.w) return false
  const { lo, hi } = bands([k], k.box, 10), a = Math.min(...lo.slice(1, 5)), b = Math.max(...hi.slice(1, 5)), l = a - Math.min(...lo.slice(7)), r = Math.max(...hi.slice(7)) - b, wide = b - a
  return wide < 0.4 * k.h && Math.max(l, r) > 0.8 * wide + 4 && Math.min(l, r) < 0.3 * Math.max(l, r)
}

/** A dome on one line with a crook at its foot. No tree, flower or mushroom has that; what lies inside the dome are its ribs. */
function umbrellas(inks: Ink[], ids: number[]): Thing[] {
  const out: Thing[] = [], used = new Set<number>()
  for (const h of ids) {
    const k = inks[h]!.geo, tube = k.diag > 40 && booted(k), from = tube ? 0 : k.closed || k.diag < 40 ? -1 : [0, 1].find((v) => crooked(k, v)) ?? -1
    if (from < 0) continue
    const x = k.x[from ? k.n - 1 : 0]!, y = tube ? k.box[1] : k.y[from ? k.n - 1 : 0]!
    const dome = ids.filter((i) => {
      const c = inks[i]!.geo, bow = !c.closed && c.w > 1.2 * c.h && c.revY < 2 && Math.min(c.y[0]!, c.y[c.n - 1]!) > c.box[1] + 0.5 * c.h
      return i !== h && !used.has(i) && (bow || (c.closed && c.solid > 0.7 && c.w > 0.8 * c.h)) && c.w > 0.45 * k.len && c.w < 4 * k.len && x > c.box[0] + 0.15 * c.w && x < c.box[2] - 0.15 * c.w && y > c.box[1] - 0.1 * c.h && y < c.box[3] + 0.12 * c.h && k.box[3] > c.box[3] + 0.25 * c.h
    }).sort((a, b) => inks[b]!.geo.hullA - inks[a]!.geo.hullA)[0]
    if (dome === undefined) continue
    const c = inks[dome]!.geo, rib = ids.filter((i) => { const r = inks[i]!.geo; return i !== h && i !== dome && !used.has(i) && r.diag < 0.8 * c.diag && midX(r) > c.box[0] && midX(r) < c.box[2] && midY(r) > c.box[1] - 0.2 * c.h && midY(r) < c.box[3] && r.box[3] < c.box[3] + 0.12 * c.h })
    // a bowl, fingers or lumps; eyes or spots in it; more that comes out of it: two legs, a trunk, a hull under a sail
    const { w } = bands([c], c.box, 10), dents = c.pockets.filter((q) => c.y[q.at]! < midY(c))
    if (w[1]! > 1.1 * w[6]! || dents.length > 2 || dents.filter((q) => q.depth > 0.1).length > 1 || rib.some((i) => inks[i]!.geo.closed && inks[i]!.geo.diag > 0.12 * c.diag)) continue
    if (ids.some((i) => { const r = inks[i]!.geo; return i !== h && i !== dome && !rib.includes(i) && r.diag > 0.12 * c.diag && (touches(r, c) || (r.w > 0.6 * c.w && touches(r, k)) || (midX(r) > c.box[0] && midX(r) < c.box[2] && r.box[1] < c.box[3] + 0.15 * c.h && r.box[3] > c.box[3] + 0.2 * c.h)) })) continue
    for (const i of [h, dome, ...rib]) used.add(i)
    out.push(thing(inks, 'umbrella', 0.9, { dome: [dome], handle: [h], rib }))
  }
  return out
}

/** A smooth ring on a long line that is not straight: a string. A trunk is, and so is the stick of a lollipop; but trees do not hang in the air over the line they should stand on. */
function balloons(inks: Ink[], ids: number[]): Thing[] {
  const out: Thing[] = [], ring = (k: Geo) => k.closed && k.diag > 30 && k.solid > 0.96 && k.circ > 0.85 && k.pockets.length < 2 && k.corners.length < 2 && k.w > 0.55 * k.h && k.w < 1.4 * k.h
  for (const b of ids.filter((i) => ring(inks[i]!.geo)).slice(0, MANY)) {
    const c = inks[b]!.geo, near = ids.filter((i) => i !== b && touches(inks[i]!.geo, c, 0.1 * c.diag + 6)), lines = near.filter((i) => { const k = inks[i]!.geo, [x, y] = ends(k); return !k.closed && k.h > 0.6 * c.h && k.h > 1.6 * k.w && y > c.box[3] - 0.15 * c.h && y < c.box[3] + 0.15 * c.h && Math.abs(x - midX(c)) < 0.25 * c.w })
    if (lines.length !== 1 || near.some((i) => i !== lines[0] && inks[i]!.geo.diag > 0.25 * c.diag)) continue
    const k = inks[lines[0]!]!.geo, [, , fx, fy] = ends(k), land = inks.filter((q) => !q.geo.closed && q.geo.w > 300 && q.geo.w > 2 * q.geo.h)
    const hangs = land.length > 0 && k.h > 0.75 * c.h && land.every((q) => q.geo.box[1] > fy + Math.max(40, 0.15 * (fy - c.box[1])))
    // a flame on its candle: what it stands on is wider than itself
    if (ids.some((i) => { const r = inks[i]!.geo; return i !== b && i !== lines[0] && r.w > 1.5 * c.w && r.box[0] < fx && r.box[2] > fx && r.box[3] > fy && r.box[1] < fy + 0.35 * k.h })) continue
    if ((k.straight > 0.95 && !hangs) || k.straight < 0.5 || ids.some((i) => { const r = inks[i]!.geo; return i !== b && i !== lines[0] && r.diag > 0.2 * c.diag && reach(r, fx, fy)[0] < 0.08 * c.diag + 6 })) continue
    out.push(thing(inks, 'balloon', 0.8, { outline: [b], string: lines, basket: [] }))
  }
  return out
}

/** Smooth rings over somebody's head, each on a line of its own that ends in that somebody's hand. Whoever holds them must be a person without them: a head on a body is a ring on a line too. */
function held(inks: Ink[], ids: number[]): Thing[] {
  const rings = ids.filter((i) => { const k = inks[i]!.geo; return k.closed && k.diag > 30 && k.solid > 0.95 && k.circ > 0.82 && k.corners.length < 2 && k.w > 0.5 * k.h && k.w < 1.4 * k.h })
  if (rings.length < 2 || rings.length > 14) return []
  const got: { b: number; s: number; knot: number[]; x: number; y: number }[] = []
  for (const b of rings) {
    const c = inks[b]!.geo, near = ids.filter((i) => i !== b && touches(inks[i]!.geo, c, 0.06 * c.diag + 5)), knot = near.filter((i) => inks[i]!.geo.diag < 0.3 * c.diag && midY(inks[i]!.geo) > midY(c)), big = near.filter((i) => !knot.includes(i))
    if (big.length !== 1) continue
    const k = inks[big[0]!]!.geo, [x, y, fx, fy] = ends(k)
    if (k.closed || k.straight < 0.75 || k.len < 0.9 * c.h || y < midY(c) || fy < c.box[3] + 0.4 * c.h || reach(c, x, y)[0] > 0.12 * c.diag + 6) continue
    got.push({ b, s: big[0]!, knot, x: fx, y: fy })
  }
  if (!got.length) return []
  return got.filter((q) => {
    // a bunch of them comes together in one hand
    const c = inks[q.b]!.geo, lim = 0.12 * c.diag + 8, own = new Set(got.filter((o) => Math.hypot(o.x - q.x, o.y - q.y) < 2 * lim).flatMap((o) => [o.b, o.s, ...o.knot])), rest = ids.filter((i) => !own.has(i)), who = rest.filter((i) => reach(inks[i]!.geo, q.x, q.y)[0] < lim)
    if (!who.length || who.filter((i) => { const [x, y] = ends(inks[i]!.geo); return Math.hypot(x - q.x, y - q.y) < lim }).length > 1) return false
    if (rest.some((i) => !who.includes(i) && touches(inks[i]!.geo, inks[q.s]!.geo))) return false
    for (let n = 0; n < who.length && who.length < 30; n++) for (const i of rest) if (!who.includes(i) && touches(inks[i]!.geo, inks[who[n]!]!.geo)) who.push(i)
    return who.length > 2 && lookAt(who.sort((a, b) => a - b).map((i) => inks[i]!)).fit('figure') >= 0.95
  }).map((q) => thing(inks, 'balloon', 0.85, { outline: [q.b], string: [q.s, ...q.knot], basket: [] }))
}

/** Flat below and round above; a roof is as flat but has straight sides, and a box is as wide at the top. */
function domed(k: Geo): boolean {
  if (!k.closed || k.w < 40 || k.w < 1.05 * k.h || k.h < 0.24 * k.w || k.solid < 0.92 || k.pockets.length > 2 || isTri(k)) return false
  let a = Infinity, b = -Infinity
  for (let i = 0; i < k.n; i++) if (k.y[i]! > k.box[3] - 0.1 * k.h) { a = Math.min(a, k.x[i]!); b = Math.max(b, k.x[i]!) }
  const { w } = bands([k], k.box, 8)
  return b - a > 0.71 * k.w && w[0]! < 0.85 && w[2]! > 0.58
}

/** One line that is a stalk by itself: down, across and up again, or a closed box. A hook is none. */
const column = (k: Geo) => k.closed || (k.gap < 0.42 && Math.abs(k.y[0]! - k.y[k.n - 1]!) < 0.35 * k.h && Math.max(k.y[0]!, k.y[k.n - 1]!) < k.box[1] + 0.5 * k.h)

/** Under this lid hang short lines, and three more of the same kind fall beside them: a cloud with its rain. */
export function dripping(lid: Geo, lines: Geo[], rest: Geo[]): boolean {
  const s = lines[0]
  return !!s && lines.every((k) => k.straight > 0.9) && rest.filter((k) => k.straight > 0.9 && k.h > k.w && k.diag > 0.5 * s.diag && k.diag < 2 * s.diag && k.box[1] > midY(lid) && midX(k) > lid.box[0] - 0.2 * lid.w && midX(k) < lid.box[2] + 0.2 * lid.w).length > 2
}

/** A dome on a stalk is a mushroom when the stalk is thick or the dome has spots; else it might be a lamp or an umbrella. */
function toadstools(inks: Ink[], ids: number[]): Thing[] {
  const out: Thing[] = [], used = new Set<number>()
  for (const c of ids.filter((i) => domed(inks[i]!.geo) && tone(inks[i]!) !== 'green').slice(0, MANY)) {
    const cap = inks[c]!.geo
    if (used.has(c)) continue
    const foot = cap.box[3], cx = midX(cap), near = ids.filter((i) => { const k = inks[i]!.geo; return i !== c && !used.has(i) && k.box[2] > cap.box[0] && k.box[0] < cap.box[2] && k.box[1] < foot + 0.3 * cap.h })
    const spots = near.filter((i) => { const k = inks[i]!.geo; return k.diag < 0.36 * cap.diag && k.box[3] < foot + 0.06 * cap.h && holds(cap, midX(k), midY(k)) && (k.closed || k.circ > 0.45 || k.diag < 0.08 * cap.diag) })
    const stalk = near.filter((i) => {
      const k = inks[i]!.geo
      return !spots.includes(i) && k.box[1] > foot - 0.45 * cap.h && k.box[3] > foot + 0.25 * cap.h && k.h < 2.6 * cap.w && k.w < 0.62 * cap.w && k.h > 0.9 * k.w && Math.abs(midX(k) - cx) < 0.3 * cap.w && (k.straight > 0.8 || k.closed || k.gap < 0.42)
    })
    // whatever else touches the dome makes it a car, a cow or a hat
    if (!stalk.length || stalk.length > 3 || near.some((i) => !stalk.includes(i) && !spots.includes(i) && !holds(cap, midX(inks[i]!.geo), midY(inks[i]!.geo)) && touches(inks[i]!.geo, cap))) continue
    const x0 = Math.min(...stalk.map((i) => inks[i]!.geo.box[0])), x1 = Math.max(...stalk.map((i) => inks[i]!.geo.box[2])), wide = x1 - x0
    if (wide > 0.62 * cap.w || Math.abs((x0 + x1) / 2 - cx) > 0.17 * cap.w || (spots.length < 2 && (wide < 0.13 * cap.w || (stalk.length < 2 && !column(inks[stalk[0]!]!.geo))))) continue
    // two drops that fall from a cloud among others
    if (!spots.length && dripping(cap, stalk.map((i) => inks[i]!.geo), ids.filter((i) => i !== c && !stalk.includes(i)).map((i) => inks[i]!.geo))) continue
    // legs would part, and an umbrella has a hook
    const [a, b] = stalk.length > 1 ? stalk.map((i) => ends(inks[i]!.geo)).sort((p, q) => p[0] - q[0]) : [], apart = a && b ? Math.abs(b[2] - a[2]) / Math.max(1, Math.abs(b[0] - a[0])) : 1
    if (apart > 3.2) continue
    for (const i of [c, ...stalk, ...spots]) used.add(i)
    out.push(thing(inks, 'mushroom', spots.length ? 0.93 : 0.85, { cap: [c], stem: stalk, spot: spots }))
  }
  return out
}

/** Lumps all round, like a cloud; it may be open where the trunk goes in. */
const bushy = (k: Geo) => (k.closed || k.gap < 0.16 || (k.gap < 0.24 && Math.min(k.y[0]!, k.y[k.n - 1]!) > k.box[1] + 0.6 * k.h)) && k.pockets.length >= 3 && k.pockets.length < 14 && k.solid > 0.74 && k.solid < 0.985 && k.w > 60 && k.h > 0.4 * k.w && k.w < 3 * k.h

/** A cloud on two uprights is a tree, and whatever touches its trunk or its branches belongs to it: roots, twigs, fruit. */
/** Petals in one running line, a heart in the middle and a stalk below: the crown of a tree has the same edge but no heart. */
function rosettes(inks: Ink[], ids: number[]): Thing[] {
  const out: Thing[] = [], used = new Set<number>()
  const lobed = (k: Geo) => (k.closed || k.gap < 0.16) && k.pockets.length + k.corners.length > 2 && k.solid < 0.985 && k.w > 36 && k.h > 0.5 * k.w && k.w < 2 * k.h
  for (const c of ids.filter((i) => lobed(inks[i]!.geo)).slice(0, MANY)) {
    const head = inks[c]!.geo, free = ids.filter((i) => i !== c && !used.has(i))
    const heart = free.filter((i) => { const k = inks[i]!.geo; return centred(head, k) && k.diag > 0.16 * head.diag && k.diag < 0.7 * head.diag })
    const stem = free.filter((i) => { const k = inks[i]!.geo, [x, y] = ends(k); return !k.closed && k.straight > 0.75 && k.h > 1.6 * k.w && k.h > 0.4 * head.h && k.h < 4 * head.h && k.box[3] > head.box[3] + 0.5 * k.h && y > midY(head) && y < head.box[3] + 0.15 * head.h && Math.abs(x - midX(head)) < 0.25 * head.w })
    if (used.has(c) || !heart.length || !stem.length || stem.length > 3 || Math.max(...stem.map((i) => inks[i]!.geo.box[2])) - Math.min(...stem.map((i) => inks[i]!.geo.box[0])) > 0.35 * head.w) continue
    const inn = free.filter((i) => { const k = inks[i]!.geo; return !heart.includes(i) && !stem.includes(i) && k.diag < 0.6 * head.diag && holds(head, midX(k), midY(k)) })
    const leaf = free.filter((i) => { const k = inks[i]!.geo; return !heart.includes(i) && !stem.includes(i) && !inn.includes(i) && k.diag < head.diag && midY(k) > head.box[3] && stem.some((j) => touches(k, inks[j]!.geo)) })
    const own = [c, ...heart, ...stem, ...inn, ...leaf]
    own.forEach((i) => used.add(i))
    out.push(thing(inks, 'flower', 0.9, { core: [...heart, ...inn], petal: [c], stem, leaf }))
  }
  return out
}

function trees(inks: Ink[], ids: number[]): Thing[] {
  const out: Thing[] = [], used = new Set<number>()
  for (const c of ids.filter((i) => bushy(inks[i]!.geo) && !['pink', 'purple', 'blue'].includes(tone(inks[i]!))).slice(0, MANY)) {
    const crown = inks[c]!.geo
    if (used.has(c)) continue
    const posts = ids.filter((i) => {
      const k = inks[i]!.geo
      if (i === c || used.has(i) || k.h < 0.3 * crown.h || k.h > 4 * crown.h || k.box[3] < crown.box[3] + 0.3 * k.h || k.box[1] < crown.box[1] + 0.25 * crown.h || k.box[1] > crown.box[3] + 0.2 * crown.h) return false
      return k.w < 0.6 * crown.w && midX(k) > crown.box[0] + 0.12 * crown.w && midX(k) < crown.box[2] - 0.12 * crown.w && (k.h > 2.6 * k.w || (k.h > 0.9 * k.w && (k.closed || k.gap < 0.47)))
    })
    if (!posts.length || posts.length > 4 || (posts.length < 2 && inks[posts[0]!]!.geo.straight > 0.6)) continue // on a single line it could be a flower
    const x0 = Math.min(...posts.map((i) => inks[i]!.geo.box[0])), x1 = Math.max(...posts.map((i) => inks[i]!.geo.box[2]))
    // a short or a narrow trunk is two upright lines and no more: neither wheels nor falling drops
    const long = Math.max(...posts.map((i) => inks[i]!.geo.h)), slight = x1 - x0 < 0.12 * crown.w || long < 0.45 * crown.h
    if (x1 - x0 < 0.05 * crown.w || x1 - x0 > 0.72 * crown.w || (slight && (posts.filter((i) => inks[i]!.geo.straight > 0.9).length < 2 || x1 - x0 > 0.3 * crown.w || ids.some((i) => { const k = inks[i]!.geo; return i !== c && !posts.includes(i) && !k.closed && midX(k) > crown.box[0] && midX(k) < crown.box[2] && k.box[1] > midY(crown) && k.box[3] > crown.box[3] + 0.1 * crown.h && k.h > 0.4 * long && k.h > k.w && !posts.some((j) => touches(k, inks[j]!.geo)) })))) continue
    if (Math.abs((x0 + x1) / 2 - midX(crown)) > 0.22 * crown.w || (x1 - x0 > 0.45 * crown.w && posts.every((i) => inks[i]!.geo.h < 0.6 * crown.h) && !posts.some((i) => Math.abs(midX(inks[i]!.geo) - midX(crown)) < 0.2 * crown.w))) continue // wheels under a car
    // a flower has a heart
    if (ids.some((i) => { const k = inks[i]!.geo; return i !== c && k.closed && roundish(k) && k.diag > 0.16 * crown.diag && k.diag < 0.6 * crown.diag && Math.hypot(midX(k) - midX(crown), midY(k) - midY(crown)) < 0.16 * crown.diag })) continue
    const sides = posts.filter((i) => inks[i]!.geo.straight > 0.9)
    if (sides.length > 1) { const e = sides.map((i) => ends(inks[i]!.geo)).sort((a, b) => a[0] - b[0]), a = e[0]!, b = e[e.length - 1]!; if (Math.abs(b[2] - a[2]) > 1.9 * Math.abs(b[0] - a[0]) + 0.06 * crown.w || (b[0] - a[0]) * (b[2] - a[2]) < 0) continue } // legs, or logs
    // twigs and roots, and what hangs on them
    const own = [c, ...posts], lim = Math.max(...posts.map((i) => inks[i]!.geo.h)) + crown.h
    for (let q = 0; q < own.length && own.length < 40; q++) for (const i of ids) {
      const k = inks[i]!.geo, p = inks[own[q]!]!.geo
      if (own.includes(i) || used.has(i) || k.diag > 0.8 * lim || (own[q] === c && !holds(crown, midX(k), midY(k)))) continue
      if (k.box[2] < p.box[0] - 14 || k.box[0] > p.box[2] + 14 || k.box[3] < p.box[1] - 14 || k.box[1] > p.box[3] + 14) continue
      if (own[q] === c || touches(k, p)) own.push(i)
    }
    const foot = Math.max(...posts.map((i) => inks[i]!.geo.box[3])), more = own.filter((i) => i !== c && !posts.includes(i)), base = more.filter((i) => inks[i]!.geo.w > 0.8 * (x1 - x0) && inks[i]!.geo.w < 1.3 * (x1 - x0) && inks[i]!.geo.h < 0.2 * crown.h), root = more.filter((i) => !base.includes(i) && inks[i]!.geo.box[3] > foot + 0.06 * crown.h), fruit = more.filter((i) => !base.includes(i) && !root.includes(i) && inks[i]!.geo.closed)
    const t = thing(inks, 'tree', 0.9, { crown: [c], trunk: [...posts, ...base], root, fruit, branch: more.filter((i) => ![...base, ...root, ...fruit].includes(i)) }), b = t.look.best[0]
    if (b?.kind === 'flower' && b.conf > 0.72) continue // petals can look like a crown, and the table knows them apart
    own.forEach((i) => used.add(i))
    out.push(t)
  }
  return out
}

/** A ring on a stem. One could be anything; with a green stem, or as one of a row, it is a flower. */
function posies(inks: Ink[], ids: number[]): Thing[] {
  const pairs: { parts: Record<string, number[]>; r: number; green: boolean }[] = [], used = new Set<number>()
  const rings = ids.filter((i) => { const k = inks[i]!.geo; return k.closed && roundish(k) && k.diag > 18 && k.diag < 190 && Math.max(k.w, k.h) < 1.6 * Math.min(k.w, k.h) && midY(k) > 300 })
  for (const c of rings.slice(0, MANY)) {
    const ring = inks[c]!.geo
    if (used.has(c)) continue
    const lim = 0.2 * ring.diag + 5, near = ids.filter((i) => { const k = inks[i]!.geo; return i !== c && !used.has(i) && k.box[0] < ring.box[2] + lim && k.box[2] > ring.box[0] - lim && k.box[1] < ring.box[3] + lim && k.box[3] > ring.box[1] - lim })
    const stem = near.filter((i) => { const k = inks[i]!.geo, [x, y] = ends(k); return !k.closed && k.straight > 0.8 && k.h > 1.6 * k.w && k.h > 0.5 * ring.h && k.h < 6 * ring.h && Math.abs(x - midX(ring)) < 0.36 * ring.w && Math.abs(y - ring.box[3]) < 0.4 * ring.h + 4 })
    if (stem.length !== 1) continue
    const s = inks[stem[0]!]!.geo, inn = near.filter((i) => { const k = inks[i]!.geo; return !stem.includes(i) && k.diag < 0.8 * ring.diag && holds(ring, midX(k), midY(k)) }), leaf = ids.filter((i) => { const k = inks[i]!.geo; return i !== c && !used.has(i) && !stem.includes(i) && !inn.includes(i) && k.diag < 1.2 * ring.diag && midY(k) > ring.box[3] && touches(k, s) })
    if (near.length > 1 + inn.length + leaf.length || leaf.length > 3) continue // limbs: somebody's head
    const own = [c, ...stem, ...inn, ...leaf]
    own.forEach((i) => used.add(i))
    pairs.push({ parts: { core: [c, ...inn], stem, leaf }, r: ring.diag, green: tone(inks[stem[0]!]!) === 'green' && tone(inks[c]!) !== 'green' })
  }
  const row = (p: { r: number }) => pairs.filter((q) => q.r > 0.5 * p.r && q.r < 2 * p.r).length
  return pairs.filter((p) => p.green || row(p) > 2).map((p) => thing(inks, 'flower', p.green ? 0.88 : 0.8, p.parts))
}
