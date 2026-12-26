/**
 * Recipes for things out of doors and on the table. Each takes the visitor's own outline apart: a lit side, a side in
 * shade, one piece that belongs to the neighbour, one pattern, and black lines that hold it together.
 */
import type { CleanStroke, RGB, SceneObject } from '../../types.ts'
import { type Poly, TAU, along, band, beside, between, bounds, box, centre, chance, chorded, choose, clamp, crossings, curve, flipped, hull, inside, key, leaf, length, lerp, moved, outline, oval, resample, right, scaled, simplify, size, smooth, split, splitAlong, toward, turned, within } from './geom.ts'
import { against, billow, chained, chords, cutout, echo, facet, hugs, joined, paintOf, playing, pointsOf, shapeOf, strokesOf, weight } from './cuts.ts'
import { church, goblet, steam } from './craft.ts'
import { shut } from '../../objects/lump.ts'
import { waves } from './outdoors.ts'
import { Skin, type Plane, type PlaneOptions } from './sheet.ts'
import { type Stage, apart, clearest, mix, shade } from './stage.ts'

export type Recipe = (s: Stage, o: SceneObject, k: number) => void
const mid = (a: number, b: number) => (a + b) / 2
/** Rows of numbers: windows, fruit, spots. */
export const rows = (v: number[] | undefined, n: number): number[][] => { const o: number[][] = []; for (let i = 0; v && i + n <= v.length; i += n) o.push(v.slice(i, i + n)); return o }

/** The shadow a thing throws: one flat black or dark shape, never a blur. */
function thrown(s: Stage, p: Poly, k: number, color?: RGB) { const g = s.scene.imagination > 0.25 && s.plane(p, color ?? s.c('#2a2723'), { under: s.c('#33705a'), dir: 0.15, key: key(k, 900), rough: 0.8 }); if (g) s.ghosts.add(g) }

/** Every loose stroke of a thing that no recipe used, as a painted line. */
const mark = (s: Stage, q: CleanStroke, w: number) => { const n = s.lines.length; s.line(simplify(q.pts, 1.6), clamp(q.size, w * 0.7, w * 1.3), q.neutral ? null : shade(s.tint(q.color), -0.06), { key: key(k0(q), 5), swell: 0.4, taper: 0.25 }); if (s.lines.length > n) s.marks.add(s.lines[n]!) }
export function loose(s: Stage, o: SceneObject, w: number, ...not: string[]) {
  for (const q of strokesOf(s, o)) if (q.thin && !not.includes(q.role) && !hugs(s, q, w * 1.7 + 3)) mark(s, q, w)
}
/** The same for a thing that does not live: a closed shape with no name is still a shape, and gets a skin. Only what is large enough to hold the thing itself stays a line. */
export function pieces(s: Stage, o: SceneObject, w: number, ...not: string[]) {
  const b = o.box, solid = (q: CleanStroke) => q.thin && shut(q) && !not.includes(q.role) && Math.min(q.box.w, q.box.h) > 7 && q.box.w * q.box.h < b.w * b.h * 0.34 ? cutout(q, 0.015) : null
  for (const q of strokesOf(s, o).filter((q) => solid(q)).sort((p, z) => z.box.w * z.box.h - p.box.w * p.box.h)) { const p = solid(q)!, j = key(k0(q), 6), [x, y] = centre(p), c = q.neutral ? against(s, x, y, j, ['#ece9dd', '#8fbada', '#ecbd36', '#c9552f', '#1c2b66']) : s.tint(q.color); facet(s, p, c, { k: j, w: w * 0.95 }) }
  for (const q of strokesOf(s, o)) if (q.thin && !not.includes(q.role) && !solid(q) && !hugs(s, q, w * 1.7 + 3)) mark(s, q, w)
}
const k0 = (q: { raw: ArrayLike<number> }) => key(q.raw[0] ?? 0, q.raw[1] ?? 0)

/* ------------------------------------------------------------------ built */

export const house: Recipe = (s, o, k) => {
  if (church(s, o, k)) return
  const b = o.box, lee = s.lee, whole = shapeOf(s, o), S = Math.max(b.w, b.h), w = weight(S), im = s.scene.imagination
  // a wall drawn in two or three goes is whatever those lines stand round
  const walls = playing(s, o, 'wall'), wp = o.parts.wall, whole_ = walls.map((q) => [q, cutout(q)] as const).find(([q, p]) => p && (q.closed || size(p) > q.box.w * q.box.h * 0.7))?.[1] ?? null, round_ = whole_ || !walls.length ? null : chords(hull(walls.flatMap((q) => Array.from(q.pts))), 0.02), wallCut = whole_ ?? (round_ && size(round_) > 60 ? round_ : null)
  const [x, y, ww, h] = wp ? [wp[0]!, wp[1]!, wp[2]!, wp[3]!] : wallCut ? (({ x0, y0, w: a, h: c }) => [x0, y0, a, c])(bounds(wallCut)) : [b.x + b.w * 0.05, b.y + b.h * 0.42, b.w * 0.9, b.h * 0.58]
  if (S < 6 || !(ww! > 2 && h! > 2)) return
  // the front keeps the visitor's corners; without a wall of its own it is whatever lies under the eaves
  const under = wallCut ?? right(chords(whole, 0.02), x!, y!, 1, 0).sort((p, q) => size(q) - size(p))[0] ?? box(x!, y!, ww!, h!), front = size(under) > ww! * h! * 0.55 ? under : box(x!, y!, ww!, h!)
  const long = playing(s, o, 'side').filter((q) => q.thin && Math.max(q.box.w, q.box.h) > S * 0.2), roofLine = playing(s, o, 'roof')[0], pk = o.parts.peak, flat = !roofLine && !pk && !long.length && !!whole_, peak: [number, number] = pk ? [pk[0]!, pk[1]!] : [x! + ww! / 2, Math.min(b.y, y! - h! * 0.2)]
  const roofCut = roofLine ? cutout(roofLine, 0.03) : null, eave = ww! * 0.07
  const roof: Poly = roofCut && size(roofCut) > ww! * 4 && bounds(roofCut).w > ww! * 0.6 ? roofCut : [x! - eave, y! + eave * 0.5, peak[0], peak[1], x! + ww! + eave, y! + eave * 0.5]
  const wall = paintOf(s, o, s.role('wall'), 'wall', 'outline'), red = playing(s, o, 'roof').length || !o.tint ? paintOf(s, o, s.role('roof'), 'roof') : s.steps(wall).partner, ws = s.steps(wall), rs = s.steps(red)
  const x1 = lee > 0 ? x! + ww! : x!, foot = y! + h!, dep = lee * ww! * between(k, 1, 0.3, 0.44), rise = h! * between(k, 2, 0.05, 0.12), deep = im > 0.3 && S > 46

  if (deep) {
    echo(s, flat ? front : [...front, ...roof], key(k, 50))
    // its shadow lies on the grass like a dropped coat
    thrown(s, [x1 - dep * 0.1, foot - h! * 0.02, x1 + dep * 0.95, foot - rise - h! * 0.02, x1 + dep * 2.1, foot + h! * 0.05, x1 + dep * 1.2, foot + h! * 0.24, x1 - dep * 1.9, foot + h! * 0.12, x1 - dep * 2.2, foot], k)
    // the long side as it was drawn: its wall, and the slope above it, let into the corners of the front
    for (const q of [...long].sort((p, z) => z.box.y - p.box.y)) {
      const e = Math.sign(q.box.x + q.box.w / 2 - x! - ww! / 2) || lee, ex = e > 0 ? x! + ww! : x!, up = q.box.y + q.box.h / 2 < y! + h! * 0.12, near = (up ? [peak, [ex, y!]] : [[ex, y!], [ex, foot]]).filter(([u, v]) => u! > q.box.x - S * 0.14 && u! < q.box.x + q.box.w + S * 0.14 && v! > q.box.y - S * 0.14 && v! < q.box.y + q.box.h + S * 0.14).flat(), p = hull([...simplify(q.pts, 3), ...near]), j = key(k0(q), 8), g = bounds(p)
      if (size(p) < 60) continue
      if (!up) thrown(s, [g.x0, foot - 3, g.x1, g.y1 - 3, g.x1 + e * h! * 0.7, g.y1 + h! * 0.1, g.x1 + e * h! * 0.3, g.y1 + h! * 0.26, g.x0 + ww! * 0.3, foot + h! * 0.16], j)
      const z = facet(s, p, up ? rs.dark : s.c('#8f86b4'), { k: j, w, lean: up ? 0.7 * e : 0.05, dir: up ? 1.0 * e : 1.5, third: g.w > 120 })
      if (S > 110) s.stripes(z[up ? 0 : 1] ?? null, up ? Math.atan2(y! - peak[1], ex - peak[0]) : 1.571, up ? g.w * 0.1 : g.w * 0.08, w * 0.7, up ? rs.light : s.cream, { late: 0.15, dry: 0.3 })
    }
    // the side wall, unfolded, and the far slope of the roof
    // (reverse perspective: what is further away is larger, research section 9)
    const sideWall: Poly = [x1, y!, x1 + dep, y! - rise * 1.1, x1 + dep * 1.06, foot + rise * 0.5, x1, foot]
    if (!long.length) {
    const sd = s.shape(sideWall, s.c('#8f86b4'), { under: s.c('#46366f'), dir: 1.5, key: key(k, 3), rough: 0.65 }, w)
    const striped = chance(k, 4)
    if (S > 110) { if (striped < 0.4) s.stripes(sd, Math.atan2(-rise * 0.6, dep), h! * 0.13, w * 0.8, s.cream, { late: 0.1 }); else if (striped < 0.7) s.stripes(sd, 1.571, Math.abs(dep) * 0.24, w * 0.9, s.c('#2f63a8'), { late: 0.1 }) }
    for (const q of toward(sideWall, x1, y! + h! * 0.34, dep, -h! * between(k, 5, 0.1, 0.34), x1, y! - 999)) s.plane(q, s.c('#231f26'), { under: s.c('#46366f'), dir: 1.2, key: key(k, 6), rough: 0.7 })
    if (S > 110) window(s, [x1 + dep * 0.32, y! + h! * 0.5 - rise * 0.5, dep * 0.4, h! * 0.22], w * 0.8, key(k, 7), 0.06 * lee, true)
    // a roof nobody drew is flat, and one looks down on it
    if (flat) s.shape([x!, y!, x! + ww!, y!, x! + ww! + (lee > 0 ? dep : dep * 0.1), y! - rise * 1.1 - (lee > 0 ? 0 : 2), x! + (lee > 0 ? dep * 0.9 : dep), y! - rise * 1.5], ws.light, { under: s.black, dir: 0.1, key: key(k, 8), rough: 0.6 }, w)
    else {
    const slope: Poly = [peak[0], peak[1], peak[0] + dep * 1.1, peak[1] - rise * 1.3, x1 + dep * 1.16, y! + eave * 0.1 - rise * 1.0, x1 + lee * eave, y! + eave * 0.5], sl = s.shape(slope, rs.dark, { under: s.black, dir: lee * 1.0, key: key(k, 8), rough: 0.65 }, w)
    if (S > 110) s.stripes(sl, Math.atan2(y! - peak[1], x1 - peak[0]), Math.abs(dep) * 0.24, w * 0.8, chance(k, 9) < 0.5 ? null : rs.light, { late: 0.2 })
    }
    }
  }
  // chimney
  const ch = o.parts.chimney
  if (ch || (deep && !flat && S > 90 && chance(k, 10) < 0.35)) { const cw = ch?.[2] ?? ww! * 0.1, cx = ch?.[0] ?? peak[0] - lee * ww! * 0.24 - cw / 2, cy = ch?.[1] ?? lerp(peak[1], y!, 0.12), chh = ch?.[3] ?? (y! - peak[1]) * 0.5; facet(s, [cx, cy, cx + cw, cy, cx + cw, cy + chh * 1.3, cx, cy + chh * 1.3], s.c('#a8542f'), { k: key(k, 11), w: w * 0.8, lean: 0 }) }

  s.plane(front, wall, { under: s.c('#e0ab9b'), dir: 1.55, key: key(k, 12), rough: 0.6 })
  if (S > 40) {
    // light falls across the front in one slab; below it the wall takes the colour of the field
    for (const q of toward(front, x! + ww! * between(k, 13, 0.35, 0.65), y!, lee * 0.75, 1, x1 + lee * 999, foot)) s.plane(q, ws.dark, { under: wall, dir: 1.3, key: key(k, 14), rough: 0.75 })
    if (deep) for (const q of toward(front, x!, foot - h! * between(k, 15, 0.12, 0.2), 1, between(k, 16, -0.14, 0.14), x!, foot + 999)) s.plane(q, s.c(choose(k, 17, ['#cda257', '#8fbada', '#7d9f8d'])), { under: wall, dir: 0.1, key: key(k, 18), rough: 0.8 })
    // black under the eaves
    if (deep) for (const q of right(front, x!, y! + h! * 0.045, 1, -0.02 * lee).length ? split(front, x!, y! + h! * 0.05, ww!, h! * 0.07 * lee)[0] : []) if (bounds(q).cy < y! + h! * 0.12) s.plane(q, s.c('#231f26'), { under: ws.dark, dir: 0, key: key(k, 19), rough: 0.6 })
  }
  s.contour(front, w, key(k, 20))

  // roof: lit slope and shaded slope meet under the peak
  const rf = flat ? [] : facet(s, roof, red, { k: key(k, 21), w: w * 1.1, at: peak, lean: 0.04 * lee, dir: 0.75 * -lee, steps: rs })
  if (S > 110 && !flat) { s.stripes(chance(k, 22) < 0.5 ? rf[1]! : rf[0]!, Math.atan2(y! - peak[1], (x1 - peak[0]) * (chance(k, 22) < 0.5 ? 1 : -1)), ww! * 0.1, w * 0.75, rs.light, { late: 0.25, dry: 0.4 }) }

  const doors = playing(s, o, 'door').map((q) => cutout(q)).filter((q) => q) as Poly[], dp = o.parts.door
  // a door drawn in one open line, up from the ground and over
  const ajar = doors.length || dp ? undefined : strokesOf(s, o).find((q) => q.thin && (q.role === '' || q.role === 'detail') && !shut(q) && q.box.h > h! * 0.25 && q.box.h > q.box.w * 0.8 && q.box.w > ww! * 0.05 && q.box.y + q.box.h > foot - h! * 0.2 && q.box.x > x! && q.box.x + q.box.w < x! + ww!)
  const door: Poly | null = doors[0] ?? (ajar ? box(ajar.box.x, ajar.box.y, ajar.box.w, foot - ajar.box.y) : null) ?? (dp ? box(dp[0]!, dp[1]!, dp[2]!, dp[3]!) : deep && S > 60 && !playing(s, o, 'window').length ? box(x! + ww! * 0.42, foot - h! * 0.5, ww! * 0.18, h! * 0.5) : null)
  if (door) { const c = paintOf(s, { ...o, tint: null }, s.role('door'), 'door'), d = bounds(door); facet(s, door, c, { k: key(k, 23), w: w * 0.9, lean: 0.05, dir: 1.57 }); if (S > 100) s.line([d.cx - lee * d.w * 0.28, d.cy, d.cx - lee * d.w * 0.28 + 0.6, d.cy + d.h * 0.03], Math.max(2.5, d.w * 0.12), s.c('#ecbd36'), { taper: 0, swell: 0, dry: 0 }) }
  const wins = playing(s, o, 'window').map((q) => bounds(cutout(q) ?? Array.from(q.pts))).map((q) => [q.x0, q.y0, q.w, q.h]), given = wins.length ? wins : rows(o.parts.windows, 4)
  given.forEach((q, i) => window(s, q, w * 0.85, key(k, 30, i), between(k, 31 + i, -0.05, 0.05), i % 2 === 1))
  if (!given.length && deep && S > 110) window(s, [x! + ww! * (door && centre(door)[0] < x! + ww! / 2 ? 0.66 : 0.14), y! + h! * 0.2, ww! * 0.2, h! * 0.24], w * 0.85, key(k, 40), 0.04, false)
  // panes in the long side
  for (const [i, q] of strokesOf(s, o).entries()) if ((q.role === 'detail' || q.role === '') && q.thin && shut(q) && Math.min(q.box.w, q.box.h) > 8 && q.box.w * q.box.h < b.w * b.h * 0.1) window(s, [q.box.x, q.box.y, q.box.w, q.box.h], w * 0.85, key(k, 60, i), between(k, 61 + i, -0.05, 0.05), i % 2 === 1)
  for (const q of strokesOf(s, o)) if ((q.role === 'detail' || q.role === '') && q.thin && !shut(q) && q !== ajar) s.line(simplify(q.pts, 1.6), clamp(q.size, w * 0.55, w), q.neutral ? null : shade(s.tint(q.color), -0.06), { key: key(k0(q), 5), swell: 0.4, taper: 0.25 })
}

/** A wall with a toothed top. */
function toothed(x: number, y: number, w: number, h: number): Poly {
  const n = clamp(Math.round(w / (h * 0.1 + 14)), 2, 7), u = w / (2 * n - 1), t = Math.min(h * 0.12, u * 1.1), p: Poly = [x, y + h]
  for (let i = 0; i < n; i++) { const a = x + i * 2 * u; if (i) p.push(a, y + t); p.push(a, y, a + u, y); if (i < n - 1) p.push(a + u, y + t) }
  p.push(x + w, y + h)
  return p
}
/** The level stretches of a skyline, left to right, as [x0, x1, y]: a tower is a high one, a wall a low one. */
function stretches(p: Poly): [number, number, number][] {
  const b = bounds(p), n = 48, top: number[] = [], span = (a: number[], i: number) => a.slice(Math.max(0, i - 2), i + 3)
  for (let i = 0; i < n; i++) { const x = b.x0 + (b.w * (i + 0.5)) / n; let y = b.y1; for (let j = 0, q = p.length - 2; j < p.length; q = j, j += 2) { const x0 = p[q]!, x1 = p[j]!; if (x0 > x !== x1 > x) y = Math.min(y, lerp(p[q + 1]!, p[j + 1]!, (x - x0) / (x1 - x0))) } top.push(y) }
  // first the gaps between the teeth are closed
  const high = top.map((_, i) => Math.min(...span(top, i))), flat = high.map((_, i) => Math.max(...span(high, i))), out: [number, number, number][] = []
  let from = 0
  for (let i = 1; i <= n; i++) if (i === n || Math.abs(flat[i]! - flat[i - 1]!) > b.h * 0.1) {
    const ys = flat.slice(from, i).sort((a, z) => a - z), y = ys[ys.length >> 1]!, last = out[out.length - 1]
    // a sliver belongs to its neighbour
    if (last && (i - from < 4 || Math.abs(last[2] - y) < b.h * 0.12)) { if (i - from > (last[1] - last[0]) / (b.w / n)) last[2] = y; last[1] = b.x0 + (b.w * i) / n } else out.push([b.x0 + (b.w * from) / n, b.x0 + (b.w * i) / n, y])
    from = i
  }
  return out
}

/** [wall, tower, the side in shadow, one loud thing] */
const STONES: [string, string, string, string][] = [['#d3b173', '#ece5d2', '#6d5aa6', '#d8423f'], ['#b99a86', '#a9bccb', '#1c2b66', '#ecbd36'], ['#c9654a', '#e3b7a2', '#4a2a1e', '#2f63b4'], ['#9aa79a', '#e2dcc8', '#33404a', '#c9372a']]

/** A fortress in hard planes. The skyline is the visitor's own, tooth by tooth; behind each tower stands its side, turned to the front. */
export const castle: Recipe = (s, o, k) => {
  const b = o.box, S = Math.max(b.w, b.h), w = weight(S), e = s.lee, P = o.parts, foot = b.y + b.h, im = s.scene.imagination, set = choose(k, 1, STONES), own = o.tint ? s.steps(s.tint(o.tint)) : null
  const stone = own?.main ?? s.c(set[0]), pale = own?.light ?? s.c(set[1]), deep = own?.dark ?? s.c(set[2]), loud = own?.partner ?? s.c(set[3]), four = (v?: ArrayLike<number>) => rows(v as number[] | undefined, 4)
  const line = strokesOf(s, o).filter((q) => q.thin && !['gate', 'door', 'window', 'flag', 'roof'].includes(q.role) && q.box.w > b.w * 0.6 && q.box.h > b.h * 0.3).sort((p, q) => q.box.w * q.box.h - p.box.w * p.box.h)[0]
  let sky: Poly | null = null
  if (line) { const q = simplify(line.pts, S * 0.012), n = q.length; sky = line.closed ? cutout(line, 0.012) : q[0]! < q[n - 2]! ? [q[0]!, foot, ...q, q[n - 2]!, foot] : [q[0]!, foot, ...q, q[n - 2]!, foot]; if (sky && size(sky) < b.w * b.h * 0.25) sky = null }
  // towers and walls drawn one by one: each line that stands on the ground is a block of its own, teeth and all
  const holds = strokesOf(s, o).filter((q) => q.thin && !['window', 'flag', 'roof'].includes(q.role) && q.box.h > b.h * 0.3 && q.box.w > b.w * 0.1 && !(['gate', 'door'].includes(q.role) && q.box.w < b.w * 0.3 && q.box.h < b.h * 0.62)), low = (q: CleanStroke, i: number) => q.pts[(i < 0 ? q.pts.length : 0) + (i < 0 ? -1 : 1)]! > q.box.y + q.box.h * 0.55
  const stand = sky ? [] : holds.filter((q) => q.closed || (low(q, 0) && low(q, -1))).map((q) => { const p = simplify(q.pts, S * 0.01); return q.closed ? cutout(q, 0.012) ?? p : p[0]! < p[p.length - 2]! ? [p[0]!, foot, ...p, p[p.length - 2]!, foot] : [p[p.length - 2]!, foot, ...flipped(p), p[0]!, foot] }).filter((p) => size(p) > b.w * b.h * 0.03)
  const top = sky ? [] : strokesOf(s, o).filter((q) => q.thin && !q.closed && !['window', 'flag', 'roof', 'gate', 'door'].includes(q.role) && q.box.w > b.w * 0.24 && q.box.h < q.box.w * 0.34 && q.box.y + q.box.h < foot - b.h * 0.15).map((q) => { const p = across(simplify(q.pts, S * 0.008)); return [p[0]!, foot, ...p, p[p.length - 2]!, foot] }), parts_ = [...top, ...stand]
  let towers = four(P.towers), wall = P.wall ? Array.from(P.wall) : null
  if (sky) { const run = stretches(sky), low = Math.max(...run.map((r) => r[2])); if (!towers.length && run.length > 1) towers = run.filter((r) => foot - r[2] > (foot - low) * 1.18).map(([x0, x1, y]) => [x0, y, x1 - x0, foot - y]); wall ??= [b.x, low, b.w, foot - low] }
  wall ??= [b.x, b.y + b.h * 0.44, b.w, b.h * 0.56]
  if (!towers.length && !sky && im > 0.3) towers = [[b.x, b.y + b.h * 0.12, b.w * 0.24, b.h * 0.88], [b.x + b.w * 0.76, b.y, b.w * 0.24, b.h]]

  const [wx, wy, ww, wh] = wall as [number, number, number, number]
  if (S > 60) echo(s, sky ?? toothed(b.x, b.y, b.w, b.h), key(k, 2))
  if (im > 0.3 && S > 60) { const x1 = e > 0 ? b.x + b.w : b.x; thrown(s, [x1 - e * b.w * 0.5, foot - 4, x1 + e * b.w * 0.24, foot - b.h * 0.03, x1 + e * b.w * 0.36, foot + b.h * 0.1, x1 - e * b.w * 0.3, foot + b.h * 0.13], k) }
  const block = (x: number, y: number, w1: number, h: number, c: RGB, j: number, tower: boolean, own?: Poly) => {
    const cut = own ?? (sky ? within(sky, box(x - 0.5, b.y - 9, w1 + 1, b.h + 12)).sort((p, q) => size(q) - size(p))[0] : undefined), front = cut && size(cut) > w1 * h * 0.5 ? cut : toothed(x, y, w1, h), X = e > 0 ? x + w1 : x, dep = e * Math.min(w1 * 0.42, S * 0.12), rise = Math.min(h * 0.07, S * 0.04), t = Math.min(h * 0.1, S * 0.05)
    // the side: two teeth on it, a cold colour, hatched
    if (S > 70 && (tower || !towers.length)) { const d = s.shape([X, y, X + dep * 0.36, y - rise * 0.4, X + dep * 0.36, y - rise * 0.4 + t, X + dep * 0.64, y - rise * 0.7 + t, X + dep * 0.64, y - rise * 0.7, X + dep, y - rise, X + dep * 1.05, foot + rise * 0.4, X, foot], deep, { key: key(j, 1), under: s.black, dir: 1.5, rough: 0.65 }, w * 0.9); if (S > 130) s.stripes(d, chance(j, 2) < 0.5 ? 0.15 : 1.571, Math.max(9, h * 0.09), w * 0.6, chance(j, 3) < 0.5 ? s.black : s.cream, { late: 0.15, taper: 0.4 }) }
    const f = facet(s, front, c, { k: key(j, 4), w: 0, at: [x + w1 * (0.5 + e * between(j, 5, -0.06, 0.16)), y + h * 0.5], lean: between(j, 6, -0.12, 0.12), dir: 1.5, third: !tower, steps: { light: pale, main: c, dark: mix(c, deep, 0.62), partner: pale } })
    // courses of stone on the shaded half only
    if (S > 110) s.stripes(f[1] ?? null, 0.02, Math.max(12, h * 0.105), w * 0.5, s.black, { late: 0.35, taper: 0.4, dry: 0.4 })
    s.contour(front, w * 1.05, key(j, 7), { gaps: 0.08 })
    return front
  }
  // the tall ones behind, what stands low in front of them
  const mine = parts_.length > 1 || (parts_.length === 1 && top.length) ? parts_.map((p) => ({ p, q: bounds(p) })).sort((m, n) => m.q.y0 - n.q.y0) : []
  if (mine.length) towers = mine.filter(({ q }) => q.h > q.w * 0.9).map(({ q }) => [q.x0, q.y0, q.w, q.h])
  else block(wx, wy, ww, wh, stone, key(k, 10), false)
  const tall = towers.reduce((p, q) => (q[1]! < p[1]! ? q : p), towers[0] ?? wall)
  for (const [i, { p, q }] of mine.entries()) { const high = q.h > q.w * 0.9 && q.y1 > foot - S * 0.2; block(q.x0, q.y0, q.w, q.h, high ? (i & 1 ? mix(stone, pale, 0.45) : pale) : stone, key(k, 11, Math.round(q.x0 / 12)), high, p) }
  if (!mine.length) for (const [i, q] of towers.entries()) block(q[0]!, q[1]!, q[2]!, q[3]!, q === tall ? pale : i & 1 ? mix(stone, pale, 0.45) : pale, key(k, 11, Math.round(q[0]! / 12)), true)
  for (const [i, q] of playing(s, o, 'roof').entries()) { const p = cutout(q, 0.03); if (p) facet(s, p, loud, { k: key(k, 20 + i), w, lean: 0.1, third: false }) }

  // the gateway is a hole: black, a pale jamb on the lit side, bars
  // (whatever fills half the wall is no gate, it is more wall)
  const drawn = playing(s, o, 'gate', 'door').filter((q) => q.box.w < ww * 0.42).map((q) => cutout(q, 0.02)).filter((p): p is Poly => !!p && size(p) > S * S * 0.002)[0], g = [P.gate, P.door].find((q) => q && q[2]! < ww * 0.42)
  const arch = (x: number, y: number, a: number, h: number): Poly => [x, y + h, ...curve([x, y + h * 0.45, x + a * 0.14, y + h * 0.13, x + a * 0.5, y, x + a * 0.86, y + h * 0.13, x + a, y + h * 0.45], false, 3), x + a, y + h]
  const free = towers.length ? [towers[0]![0]! + towers[0]![2]!, towers[towers.length - 1]![0]!] : [wx, wx + ww], mid = free[1]! - free[0]! > ww * 0.24 ? (free[0]! + free[1]!) / 2 : (tall[0]! > b.x + b.w * 0.4 ? wx + (tall[0]! - wx) / 2 : (tall[0]! + tall[2]! + b.x + b.w) / 2)
  const gate = drawn ?? (g ? arch(g[0]!, g[1]!, g[2]!, g[3]!) : im > 0.3 ? arch(mid - ww * 0.075, foot - wh * 0.58, ww * 0.15, wh * 0.58) : null)
  if (gate) {
    const q = bounds(gate), jamb = Math.max(3, q.w * 0.2)
    s.plane(moved(gate, -e * jamb, 0), s.cream, { key: key(k, 30), under: stone, dir: 1.5 })
    const z = s.plane(gate, s.black, { key: key(k, 31), under: s.c('#4a2a1e'), dir: 1.5, rough: 0.5 })
    if (q.w > 26) { s.stripes(z, 1.571, q.w * 0.24, w * 0.55, s.c('#a08a62'), { late: 0, taper: 0.1 }); s.stripes(z, 0, q.h * 0.2, w * 0.45, s.c('#a08a62'), { late: 0.1, taper: 0.1 }) }
    s.contour(gate, w * 0.8, key(k, 32), { gaps: 0.1 })
  }
  const slits = [...playing(s, o, 'window').map((q) => bounds(Array.from(q.pts))).map((q) => [q.x0, q.y0, q.w, q.h]), ...(playing(s, o, 'window').length ? [] : four(P.windows))], lit = s.night > 0.4 ? s.role('windowLit') : s.black
  const holes = slits.length ? slits : S > 80 && im > 0.3 ? towers.map((q) => [q[0]! + q[2]! * 0.4, q[1]! + q[3]! * 0.3, q[2]! * 0.17, Math.min(q[3]! * 0.16, q[2]! * 0.5)]) : []
  for (const [i, q] of holes.entries()) if (q[2]! > 2 && q[3]! > 3) { s.plane(box(q[0]! - e * q[2]! * 0.4, q[1]!, q[2]!, q[3]!), pale, { key: key(k, 40 + i), under: deep }); s.shape(box(q[0]!, q[1]!, q[2]!, q[3]!), lit, { key: key(k, 41 + i), under: deep, dir: 1.5 }, w * 0.5) }
  // a pennant on the tallest tower, or where they drew one
  const f = P.flag, pole = f ? [f[0]!, f[1]! + f[3]!, f[1]!] : im > 0.4 && S > 90 && towers.length && !playing(s, o, 'roof').length ? [tall[0]! + tall[2]! * 0.5, tall[1]! + 4, tall[1]! - S * 0.13] : null
  if (pole) { const [x, y0, y1] = pole as [number, number, number], l = f ? Math.max(f[2]!, 14) : S * 0.1, h = f ? Math.max(f[3]! * 0.42, 10) : S * 0.055, d = f ? 1 : e; s.ink([x, y0, x + 0.6, y1], w * 0.8, { key: key(k, 50), taper: 0.1 }); s.shape([x, y1, x + d * l, y1 + h * 0.42, x, y1 + h], loud, { key: key(k, 51), under: s.black, dir: 0.1 }, w * 0.7) }
}

/** A hole in the wall, one dark shape and nothing in it but a sliver of the sky; lit, it is one yellow shape. */
function window(s: Stage, [x, y, w, h]: number[], line: number, k: number, tilt: number, odd: boolean) {
  if (!(Math.abs(w!) > 3 && h! > 3)) return
  if (w! < 0) { x = x! + w!; w = -w! }
  const cx = x! + w! / 2, cy = y! + h! / 2, lit = s.night > 0.4, outer = turned(box(x!, y!, w!, h!), cx, cy, tilt), dark = lit ? s.role('windowLit') : s.c(odd ? '#1f2f4a' : '#211d1c')
  s.sign(s.plane(outer, dark, { under: s.cream, dir: 1.4, key: key(k, 1), rough: 0.6 }))
  if (w! > 11) for (const q of toward(outer, cx - s.lee * w! * 0.27, cy, 0.12, 1, cx - s.lee * 999, cy)) s.sign(s.plane(q, lit ? mix(dark, [0.75, 0.25, 0.1], 0.4) : s.c(odd ? '#8fbada' : '#6f7f8c'), { under: dark, dir: 1.5, key: key(k, 2), rough: 0.7 }))
  if (chance(k, 3) < 0.5) s.ink(turned([x! - 2, y! + h!, x! + w! + 3, y! + h! + 1], cx, cy, tilt), line * 0.5, { key: key(k, 4), taper: 0.2 })
}

/* ------------------------------------------------------------------ growing */

/** Where the trunk is: [x, top, foot, width]. */
export function trunkOf(s: Stage, o: SceneObject, cx: number, top: number, foot: number, w: number): [number, number, number, number] {
  const t = o.parts.trunk
  if (t && t.length >= 4 && o.kind !== 'palm') return [t[0]!, t[1]!, t[2]!, Math.max(4, t[3]!)]
  const q = playing(s, o, 'trunk', 'stem')
  if (q.length) { const b = bounds(q.flatMap((e) => Array.from(e.pts))); return [b.cx, b.y0, b.y1, Math.max(w * 0.6, b.w)] }
  return [cx, top, foot, w]
}

/**
 * What grows out of the wood, as it was drawn: each branch and root runs from the trunk, where it is thick and let into
 * the wood, to its tip. A scribble at the end of a bough is leaves, and comes as an outline.
 */
export function growth(list: readonly CleanStroke[], tx: number, top: number, foot: number, hw: number): { q: CleanStroke; leaves: Poly | null; run: Poly; fat: number; wide: (t: number) => number }[] {
  const gap = (x: number, y: number) => Math.hypot(Math.max(0, Math.abs(x - tx) - hw), Math.max(0, top - y, y - foot)), out: ReturnType<typeof growth> = []
  for (const q of [...list].sort((a, z) => Math.max(z.box.w, z.box.h) - Math.max(a.box.w, a.box.h)).slice(0, 60)) {
    const S = Math.max(q.box.w, q.box.h), L = length(q.pts)
    if (S < 5) continue
    if (S > 12 && (q.closed || L > S * 2.6)) { out.push({ q, leaves: (q.closed && cutout(q, 0.03)) || chords(hull(q.pts), 0.05), run: [], fat: 0, wide: () => 0 }); continue }
    let p = simplify(q.pts, 2.6)
    const n = p.length
    if (gap(p[n - 2]!, p[n - 1]!) < gap(p[0]!, p[1]!)) p = flipped(p)
    const d = gap(p[0]!, p[1]!), low = p[1]! > (top + foot) / 2
    // its own weight goes by its length: a twig is no bough
    const fat = clamp(hw * 0.72, 6, 24) * clamp(L / (hw * 2.4 + 40), 0.5, 1.1)
    if (d < Math.max(L * 0.5, hw)) p = [clamp(p[0]!, tx - hw * 0.45, tx + hw * 0.45), clamp(p[1]! + (low ? -1 : 1) * fat * 0.7, Math.min(top, p[1]!), Math.max(foot, p[1]!)), ...p]
    out.push({ q, leaves: null, run: p.length < 6 ? resample(p, Math.max(6, L / 5)) : p, fat, wide: (t: number) => fat * lerp(1.2, 0.16, t ** 0.62) })
  }
  return out
}
/** Bark nobody chose a colour for: warm in the light and nearly black in the shade. (His greens and greys would make a machine of it.) */
const bark = (s: Stage, wood: RGB, chosen: boolean) => (chosen ? s.steps(wood) : { ...s.steps(wood), light: s.c('#a06f48'), main: s.c('#74492f'), dark: s.c('#2b1d17') })
/** The same in hard planes: one side of each limb in light and one in shade. */
function limbs(s: Stage, list: readonly CleanStroke[], tx: number, top: number, foot: number, hw: number, wood: RGB, chosen: boolean, green: RGB, w: number) {
  const st = bark(s, wood, chosen)
  for (const { q, leaves, run, fat, wide } of growth(list, tx, top, foot, hw)) {
    const j = k0(q)
    if (leaves) { facet(s, leaves, q.neutral ? green : s.tint(q.color), { k: j, w: w * 0.7, lean: 0.4 * s.lee }); continue }
    const thin = clamp(fat * 0.17, 1.5, w * 0.6), a = Math.atan2(run[run.length - 1]! - run[1]!, run[run.length - 2]! - run[0]!), c = q.neutral ? wood : s.tint(q.color), side = Math.cos(a) * s.lee > 0.2 || Math.abs(Math.cos(a)) <= 0.2 ? 1 : -1
    s.shape(band(run, wide), q.neutral ? st.light : s.steps(c).light, { key: j, under: st.dark, dir: a, rough: 0.6 }, thin)
    if (fat > 9) s.plane([...beside(run, (t) => side * wide(t) * 0.08), ...flipped(beside(run, (t) => side * wide(t) * 0.5))], q.neutral ? st.dark : s.steps(c).dark, { key: key(j, 1), under: wood, dir: a, rough: 0.6 })
  }
}

export const tree: Recipe = (s, o, k) => {
  const b = o.box, S = Math.max(b.w, b.h), im = s.scene.imagination, cp = o.parts.crown, own = playing(s, o, 'crown', 'outline').map((q) => cutout(q, 0.012)).filter((q) => q) as Poly[]
  const best = own.sort((p, q) => size(q) - size(p))[0], ow = shapeOf(s, o), crownRaw = best ?? (cp ? oval(cp[0]!, cp[1]!, cp[2]!, cp[3]!) : bounds(ow).h > b.h * 0.8 ? oval(b.x + b.w / 2, b.y + b.h * 0.34, b.w / 2, b.h * 0.34) : ow)
  const c = bounds(crownRaw), w = weight(S), crown = S > 90 ? chorded(crownRaw, k, 0.4, 0.045) : crownRaw
  const [tx, ty, foot, tw] = trunkOf(s, o, c.cx, c.y1 - c.h * 0.1, Math.max(b.y + b.h, c.y1 + c.h * 0.4), c.w * 0.16)
  const green = paintOf(s, o, s.role('foliage'), 'crown', 'outline', 'leaf'), g = s.steps(green), chosen = playing(s, o, 'trunk').some((q) => !q.neutral), wood = chosen ? paintOf(s, o, s.role('trunk'), 'trunk') : s.role('trunk'), wd = bark(s, wood, chosen)
  const fork: [number, number] = [tx, lerp(c.cy, c.y1, 0.35)], lean = between(k, 1, -0.06, 0.06) * c.h, hw = clamp(tw, S * 0.05, S * 0.16) / 2
  if (im > 0.3 && S > 50) thrown(s, [tx - hw, foot - 2, tx + hw, foot - 2, tx + s.lee * c.w * 0.75, foot + c.h * 0.10, tx + s.lee * c.w * 0.3, foot + c.h * 0.2, tx - s.lee * hw, foot + c.h * 0.05], k)
  if (S > 80) echo(s, crownRaw, key(k, 60), 0.9, s.c(chance(k, 61) < 0.5 ? '#1f2f66' : '#1c2b22'))
  // trunk: one lit face, one black. Two sides or a box that somebody drew are the trunk, however crooked
  const sides = playing(s, o, 'trunk'), box_ = sides.map((q) => (q.closed ? cutout(q, 0.02) : null)).find(Boolean) ?? joined(sides, 1.2, 0.02), mine = box_ && bounds(box_), given = mine && mine.h > (foot - ty) * 0.6 && mine.w > 7 && mine.w < Math.max(c.w, S * 0.4) ? box_ : null, limb = strokesOf(s, o).filter((q) => q.thin && !['crown', 'outline', 'trunk', 'fruit', 'leaf'].includes(q.role)), bough = limb.filter((q) => q.box.y + q.box.h / 2 < lerp(ty, foot, 0.72))
  if (given && mine!.y0 > fork[1]) s.plane([mine!.x0 + mine!.w * 0.1, mine!.y0 + 6, mine!.cx - hw * 0.6, fork[1], mine!.cx + hw * 0.6, fork[1], mine!.x1 - mine!.w * 0.1, mine!.y0 + 6], wd.main, { key: key(k, 62), under: s.black, dir: 1.55 })
  const trunk: Poly = given ? given : [tx - hw * 1.5, foot, tx - hw + lean * 0.1, lerp(foot, ty, 0.4), tx - hw * 0.8 + lean * 0.3, fork[1], tx + hw * 0.8 + lean * 0.3, fork[1], tx + hw + lean * 0.1, lerp(foot, ty, 0.4), tx + hw * 1.7, foot]
  facet(s, trunk, wd.light, { k: key(k, 2), w: w * 0.9, at: [tx - s.lee * hw * 0.1, mid(ty, foot)], lean: 0.02, dir: 1.55, steps: { ...wd, dark: s.c('#2b1d17') } })
  // crown: fans opening from the fork, each its own green
  const whole = s.plane(crown, green, { under: g.dark, dir: between(k, 3, 0.6, 1.2), key: key(k, 4), rough: 0.7 }), fan = S > 60 ? [-2.62, -1.98, -1.30, -0.62].map((a, i) => a + between(k, 5 + i, -0.16, 0.16)) : [-1.75], ray = (a: number): [number, number] => [Math.cos(a), Math.sin(a)]
  const colors = [g.dark, g.light, green, s.c(choose(k, 10, ['#2f63a8', '#1f1b18', '#c9552f'])), g.dark]
  if (s.lee < 0) colors.reverse()
  const slices: (Plane | null)[] = []
  fan.forEach((a, i) => {
    const [dx, dy] = ray(a), [ex, ey] = ray(fan[i + 1] ?? a + 1.2)
    const m = ray(mid(a, fan[i + 1] ?? a + 1.2)), tx1 = fork[0] + m[0] * 999, ty1 = fork[1] + m[1] * 999
    let part: Poly[] = toward(crown, fork[0], fork[1], dx, dy, tx1, ty1)
    if (fan[i + 1] !== undefined) part = part.flatMap((q) => toward(q, fork[0], fork[1], ex, ey, tx1, ty1))
    for (const q of part) slices[i] = s.plane(q, colors[(i + 1) % colors.length]!, { under: i & 1 ? green : g.dark, dir: a + 0.25, key: key(k, 11 + i), rough: 0.8 })
  })
  // a heavy shadow along the belly of the crown
  for (const q of toward(crown, c.cx, lerp(c.cy, c.y1, 0.5), 1, between(k, 16, 0.08, 0.3) * s.lee, c.cx, c.y1 + 999)) s.plane(q, S > 60 ? s.c('#1f2f22') : g.dark, { under: g.dark, dir: 0.4, key: key(k, 17), rough: 0.8 })
  if (S > 90) {
    const lit = slices[s.lee > 0 ? 0 : 2] ?? whole
    if (chance(k, 18) < 0.55) s.leaves(lit, c.w * 0.15, s.black, between(k, 19, 0, 1.2)); else s.stripes(lit, fan[1]! + 0.2, c.w * 0.07, w * 0.55, null, { late: 0.35, dry: 0.4 })
    const two = slices[s.lee > 0 ? 1 : 0]; if (two && chance(k, 20) < 0.6) s.stripes(two, fan[2]! - 0.3, c.w * 0.08, w * 0.5, s.cream, { late: 0.4, dry: 0.5 })
  }
  // branches: strokes that start in the wood and give out in the leaves
  const span = Math.hypot(c.w, c.h) * 0.42
  if (bough.length < 2) for (const [i, a] of fan.entries()) s.ink(curve([fork[0] - Math.cos(a) * hw * 0.2, fork[1] + hw, fork[0] + Math.cos(a) * span * 0.4, fork[1] + Math.sin(a) * span * 0.42, fork[0] + Math.cos(a + 0.12) * span * between(k, 21 + i, 0.75, 1.05), fork[1] + Math.sin(a + 0.12) * span * between(k, 21 + i, 0.75, 1.05)]), w * (i === 1 ? 1.1 : 0.75), { key: key(k, 25 + i), taper: 0.8, dry: 0.25, swell: 0.4 })
  s.contour(crown, w, key(k, 30))
  limbs(s, limb, given ? mine!.cx : tx, given ? Math.min(ty, mine!.y0) : ty, foot, given ? mine!.w / 2 : hw, wood, chosen, green, w)
  const fruits = rows(o.parts.fruit, 3)
  for (const [i, f] of (fruits.length ? fruits : playing(s, o, 'fruit').map((q) => { const e = bounds(Array.from(q.pts)); return [e.cx, e.cy, (e.w + e.h) / 4] })).entries()) ball(s, f[0]!, f[1]!, Math.max(4, f[2]!), paintOf(s, { ...o, tint: null }, s.role('fruit'), 'fruit'), key(k, 40, i), w * 0.7)
}

/** A round thing: lit half, dark half, one line round it. */
function ball(s: Stage, x: number, y: number, r: number, c: RGB, k: number, w: number) { facet(s, oval(x, y, r, r * 0.96), c, { k, w, lean: 0.35 * s.lee, at: [x + s.lee * r * 0.15, y] }) }

export const conifer: Recipe = (s, o, k) => {
  const b = o.box, S = Math.max(b.w, b.h), w = weight(S), cr = o.parts.crown, [cx, top, bot, wide] = cr ? [cr[0]!, cr[1]!, cr[2]!, cr[3]!] : [b.x + b.w / 2, b.y, b.y + b.h * 0.86, b.w]
  const [tx, , foot, tw] = trunkOf(s, o, cx, bot, b.y + b.h, wide * 0.16), green = paintOf(s, o, s.role('foliageDark'), 'crown', 'outline'), g = s.steps(green), own = playing(s, o, 'crown', 'outline').map((q) => cutout(q, 0.012)).find((q) => q && bounds(q).h > (bot - top) * 0.6)
  if (s.scene.imagination > 0.3) thrown(s, [tx - wide * 0.1, foot - 2, tx + s.lee * wide * 0.9, foot + wide * 0.08, tx + s.lee * wide * 0.2, foot + wide * 0.16], k)
  facet(s, box(tx - Math.max(3, tw / 2), bot - 4, Math.max(6, tw), Math.max(8, foot - bot + 4)), s.role('trunk'), { k: key(k, 1), w: w * 0.8, lean: 0, dir: 1.5 })
  const tiers = own ? 1 : clamp(Math.round((bot - top) / Math.max(20, wide * 0.42)), 2, 5)
  for (let i = tiers - 1; i >= 0; i--) {
    const y0 = lerp(top, bot, (i / tiers) * 0.86), y1 = lerp(top, bot, (i + 1) / tiers), hw = (wide / 2) * lerp(0.5, 1, tiers > 1 ? i / (tiers - 1) : 1), tilt = between(k, 5 + i, -0.05, 0.05) * hw, p = own ?? [cx, y0, cx + hw, y1 + tilt, cx - hw, y1 - tilt]
    const f = facet(s, p, i & 1 ? g.light : apart(green, g.dark, 0.1), { k: key(k, 10 + i), w, at: [cx, y0], lean: between(k, 20 + i, -0.05, 0.05), dir: 1.0, steps: { ...g, dark: i & 1 ? g.dark : s.c('#1c2f33') } })
    if (S > 90) s.stripes(f[0]!, 2.05, hw * 0.24, w * 0.5, i & 1 ? null : s.cream, { late: 0.35, dry: 0.5 })
  }
  loose(s, o, w * 0.7, 'crown', 'outline', 'trunk', 'star', 'fruit', 'garland')
  // what hangs on it: chains like bent wire, balls half in the light, and a paper star. Black ones get the colours of the box they come from
  const box_ = [s.role('fruit'), s.role('sun'), s.c('#2f63a8')], own_ = (q: CleanStroke, c: RGB) => (q.neutral ? c : s.tint(q.color)), H = foot - top
  for (const [i, q] of playing(s, o, 'garland').entries()) s.line(simplify(q.pts, 1.6), clamp(w * 1.1, 2.4, 7), own_(q, s.role('sun')), { key: key(k, 50 + i), dry: 0.2, taper: 0.1 })
  for (const [i, q] of playing(s, o, 'fruit').entries()) { const [x, y] = [q.box.x + q.box.w / 2, q.box.y + q.box.h / 2]; ball(s, x, y, clamp(Math.max(q.box.w, q.box.h) / 2, Math.max(4, H * 0.022), H * 0.075), own_(q, box_[i % 3]!), key(k, 70 + i), w * 0.7) }
  topping(s, o, k, H)
}
/** The paper star at the tip of a fir that is `H` high. */
export function topping(s: Stage, o: SceneObject, k: number, H: number) {
  const tip = playing(s, o, 'star')
  if (tip.length) { const e = bounds(tip.flatMap((q) => Array.from(q.pts))), r = clamp(Math.max(e.w, e.h) / 2, H * 0.05, H * 0.2); star(s, { ...o, kind: 'star', strokes: [], tint: tip[0]!.neutral ? s.role('sun') : s.tint(tip[0]!.color), parts: { disc: [e.cx, e.cy, r] } }, key(k, 90)) }
}

/** A few strokes of a thing as a thing of their own: a second palm that was read with the first. */
const piece = (o: SceneObject, all: readonly CleanStroke[], list: readonly CleanStroke[]): SceneObject => {
  const x = Math.min(...list.map((q) => q.box.x)), y = Math.min(...list.map((q) => q.box.y))
  return { ...o, outline: null, parts: {}, strokes: o.strokes.filter((_, i) => list.includes(all[i]!)), box: { x, y, w: Math.max(...list.map((q) => q.box.x + q.box.w)) - x, h: Math.max(...list.map((q) => q.box.y + q.box.h)) - y } }
}
export const palm: Recipe = (s, o, k) => {
  const all = strokesOf(s, o), stems = playing(s, o, 'trunk').filter((q) => q.thin)
  // two trunks far apart are two palms, and each takes the leaves that hang nearest to it
  if (stems.length > 1) {
    const top = (q: CleanStroke): [number, number] => { const p = q.pts, n = p.length; return p[1]! < p[n - 1]! ? [p[0]!, p[1]!] : [p[n - 2]!, p[n - 1]!] }, spots: { x: number; y: number; list: CleanStroke[] }[] = []
    for (const q of stems) { const [x, y] = top(q), at = spots.find((e) => Math.abs(e.x - x) < Math.max(46, o.box.w * 0.13)); if (at) at.list.push(q); else spots.push({ x, y, list: [q] }) }
    if (spots.length > 1 && spots.length < 6) {
      for (const q of all) if (!stems.includes(q)) spots.reduce((a, z) => { const d = (e: typeof a) => Math.hypot(clamp(e.x, q.box.x, q.box.x + q.box.w) - e.x, clamp(e.y, q.box.y, q.box.y + q.box.h) - e.y) + Math.hypot(q.box.x + q.box.w / 2 - e.x, q.box.y + q.box.h / 2 - e.y) * 0.2; return d(z) < d(a) ? z : a }).list.push(q)
      spots.sort((a, z) => a.y - z.y).forEach((e, i) => palm(s, piece(o, all, e.list), key(k, 400 + i)))
      return
    }
  }
  const b = o.box, S = Math.max(b.w, b.h), w = weight(S), t = stems[0], whole = t && stems.length === 1 && !playing(s, o, 'frond').length && length(t.pts) > Math.hypot(t.box.w, t.box.h) * 1.7
  let line = o.parts.trunk && o.parts.trunk.length >= 4 ? Array.from(o.parts.trunk) : t ? simplify(t.pts, 6) : [b.x + b.w / 2, b.y + b.h, b.x + b.w * 0.46, b.y + b.h * 0.6, b.x + b.w / 2, b.y + b.h * 0.28], head_: Poly | null = null
  if (whole) {
    // stem and leaves in one go: from the foot up to the leaves it is trunk, the rest goes round them
    const p = t.pts[1]! > t.pts[t.pts.length - 1]! ? Array.from(t.pts) : flipped(t.pts), up = p.findIndex((v, i) => !!(i & 1) && v < b.y + b.h * 0.62)
    if (up > 3 && up < p.length - 8) { line = simplify(p.slice(0, up + 1), 5); const c = outline(p.slice(up - 1)); head_ = c && simplify(c, 3, true) }
  } else if (stems.length === 2) { const [p, q] = stems.map((e) => (e.pts[1]! > e.pts[e.pts.length - 1]! ? simplify(e.pts, 5) : flipped(simplify(e.pts, 5)))) as [Poly, Poly]; line = Array.from({ length: 10 }, (_, i) => { const [x0, y0] = along(p, (i >> 1) / 4), [x1, y1] = along(q, (i >> 1) / 4); return i & 1 ? mid(y0, y1) : mid(x0, x1) }) }
  const up = line[1]! > line[line.length - 1]! ? line : flipPairs(line), n = up.length, hx = up[n - 2]!, hy = up[n - 1]!, wide = clamp(b.w * 0.09, 6, 34), g = s.steps(paintOf(s, o, s.role('foliage'), 'frond', 'crown', 'outline'))
  if (s.scene.imagination > 0.3) thrown(s, oval(up[0]! + s.lee * b.w * 0.2, up[1]! + 4, b.w * 0.3, b.w * 0.05), k)
  const two = stems.length > 1 ? joined(stems, 1.2, 0.02) : null, shut = stems.map((q) => (q.closed ? cutout(q, 0.02) : null)).find((p) => p && size(p) > wide * wide) ?? (two && bounds(two).w < b.w * 0.4 ? two : null), body = shut || band(curve(up, false, 5), (q) => wide * lerp(1.25, 0.75, q)), f = facet(s, body, s.role('fur'), { k: key(k, 1), w: w * 0.9, at: [mid(up[0]!, hx), mid(up[1]!, hy)], lean: Math.atan2(hx - up[0]!, up[1]! - hy) })
  s.stripes(f[0]!, 0.15 * s.lee, wide * 0.75, w * 0.6, null, { late: 0.02 })
  const own = strokesOf(s, o).filter((q) => q.thin && q.role !== 'trunk' && Math.max(q.box.w, q.box.h) > S * 0.12), four = [g.main, g.light, g.dark, s.c('#2f63a8')], nuts = own.filter((q) => q.closed && q.box.w < b.w * 0.24 && q.box.h < b.w * 0.24 && Math.max(q.box.w, q.box.h) < Math.min(q.box.w, q.box.h) * 1.7), leaves = own.filter((q) => !nuts.includes(q))
  /** A leaf that has an outline keeps it; ribs run out to its points. */
  const sheet = (p: Poly, c: RGB, j: number) => { const e = facet(s, p, c, { k: j, w: w * 0.85, at: [hx, hy], lean: between(j, 1, -0.2, 0.2), steps: g, third: true }); for (let i = 0, m = 0; i < p.length && m < 9; i += 2) { const x = p[i]!, y = p[i + 1]!, l = p.length, a = Math.hypot(x - hx, y - hy); if (a > S * 0.16 && a > Math.hypot(p[(i + 2) % l]! - hx, p[(i + 3) % l]! - hy) && a > Math.hypot(p[(i + l - 2) % l]! - hx, p[(i + l - 1) % l]! - hy)) { m++; s.ink([hx, hy, lerp(hx, x, 0.86), lerp(hy, y, 0.86)], w * 0.6, { lo: e[0] ?? undefined, key: key(j, 20 + m), taper: 0.7 }) } } }
  const fan = (x: number, y: number, rib: Poly, i: number, j: number) => {
    const l = length(rib), blade = band(rib, (q) => l * 0.32 * Math.sin(Math.PI * Math.min(0.96, 0.12 + q * 0.86)) + 2), m = rib.length
    const c = four[i % 4]!, h = s.shape(blade, c, { key: j, under: g.dark, dir: Math.atan2(y - hy, x - hx), rough: 0.7 }, w * 0.75), half = splitAlong(blade, [hx * 2 - rib[2]!, hy * 2 - rib[3]!, ...rib, x * 2 - rib[m - 4]!, y * 2 - rib[m - 3]!])
    if (half) s.plane(half[i & 1]!, i & 1 ? g.dark : s.steps(c).dark, { key: key(j, 1), under: c, rough: 0.8 })
    s.ink(rib, w * 0.7, { lo: h, key: key(j, 2), taper: 0.7 })
  }
  if (head_) sheet(head_, g.main, key(k, 20))
  else if (leaves.length) for (const [i, q] of leaves.entries()) {
    const cut = cutout(q, 0.02), j = k0(q)
    if (cut && size(cut) > q.box.w * q.box.h * 0.24) { sheet(cut, four[i % 3]!, j); continue }
    // a leaf that is only a line grows its blade round that line
    let p = simplify(q.pts, 4)
    const m = p.length; if (Math.hypot(p[0]! - hx, p[1]! - hy) > Math.hypot(p[m - 2]! - hx, p[m - 1]! - hy)) p = flipped(p)
    fan(p[m - 2]!, p[m - 1]!, curve([...(Math.hypot(p[0]! - hx, p[1]! - hy) > 9 ? [hx, hy] : []), ...p], false, 4), i, j)
  }
  if (!head_ && leaves.length < 3 && s.scene.imagination > 0.15) {
    const tips = rows(o.parts.fronds, 2).length > 2 ? rows(o.parts.fronds, 2) : [-2.95, -2.4, -1.85, -1.3, -0.75, -0.2].map((a) => [hx + Math.cos(a) * b.w * 0.5, hy + Math.sin(a) * b.w * 0.34 + Math.abs(Math.cos(a)) * b.w * 0.12])
    if (!leaves.length) tips.forEach(([x, y], i) => fan(x!, y!, curve([hx, hy, mid(hx, x!), Math.min(hy, y!) - Math.hypot(x! - hx, y! - hy) * 0.12, x!, y!], false, 7), i, key(k, 20, i)))
  }
  for (const [i, q] of nuts.entries()) ball(s, q.box.x + q.box.w / 2, q.box.y + q.box.h / 2, Math.max(4, (q.box.w + q.box.h) / 4), s.c('#a8542f'), key(k, 50, i), w * 0.7)
  if (!nuts.length) for (const i of [0, 1]) ball(s, hx + (i ? 1 : -1) * wide * 0.5, hy + wide * 0.55, wide * 0.42, s.c('#a8542f'), key(k, 50, i), w * 0.7)
}
const flipPairs = (p: ArrayLike<number>): Poly => flipped(p)

/** A leaf: one half in light, one in shade, a spine and a few veins. */
export function blade(s: Stage, x0: number, y0: number, x1: number, y1: number, wide: number, c: RGB, k: number, w: number) {
  const p = leaf(x0, y0, x1, y1, wide, 0.42, 8), st = s.steps(c), f = s.shape(p, c, { key: k, under: st.dark, dir: Math.atan2(y1 - y0, x1 - x0), rough: 0.6 }, w)
  const ax = x1 - x0, ay = y1 - y0
  for (const q of split(p, x0, y0, ax, ay)[chance(k, 1) < 0.5 ? 0 : 1]) s.plane(q, chance(k, 2) < 0.4 ? s.c('#1f1b18') : st.dark, { key: key(k, 3), under: c, rough: 0.7 })
  s.ink([x0, y0, x0 + ax * 0.95, y0 + ay * 0.95], w * 0.7, { lo: f, key: key(k, 4), taper: 0.7 })
}

/** One line may draw several petals in a row: between two of them it comes back to the heart. */
const lobes = (p: ArrayLike<number>, cx: number, cy: number, rc: number, r: number): Poly[] => {
  const out: Poly[] = [], n = p.length / 2, d = (i: number) => Math.hypot(p[i * 2]! - cx, p[i * 2 + 1]! - cy)
  let from = 0, far = 0
  for (let i = 1; i < n; i++) {
    far = Math.max(far, d(i))
    if (far > r * 0.62 && (i === n - 1 || (d(i) < Math.max(rc * 1.7, r * 0.5) && d(i) <= d(i - 1) && d(i) < d(i + 1)))) { out.push(simplify(Array.from(p).slice(from * 2, i * 2 + 2), Math.max(1.5, r * 0.04), true)); from = i; far = 0 }
  }
  return out.filter((q) => q.length >= 6 && size(q) > r * r * 0.03)
}
/** What was drawn of a flower: its heart, the petals one by one or the one line round all of them, stem and leaves. */
export function bloomOf(s: Stage, o: SceneObject, k: number) {
  const b = o.box, drawn = playing(s, o, 'petal'), hp = o.parts.head, core = playing(s, o, 'core')[0], coreBox = core && bounds(Array.from(core.pts)), stem = playing(s, o, 'stem')[0]
  // a petal need not be closed: its ends meet at the heart
  const loopsOf = drawn.map((q) => { const p = cutout(q, 0.03); return p && (q.closed || size(p) > q.box.w * q.box.h * 0.25) ? p : null }).filter((q): q is Poly => !!q), ring = drawn.map((q) => cutout(q, 0.012)).filter((p): p is Poly => !!p), pb = drawn.length ? bounds(drawn.flatMap((q) => Array.from(q.pts))) : null
  // (a pot counted among the leaves makes the reader's head as large as the whole plant)
  const [cx, cy, r] = hp && !(pb && coreBox && hp[2]! > Math.max(pb.w, pb.h) * 0.8) ? [hp[0]!, hp[1]!, hp[2]!] : coreBox ? [coreBox.cx, coreBox.cy, pb ? Math.max(pb.w, pb.h) / 2 : coreBox.w * 1.6] : pb ? [pb.cx, pb.cy, Math.max(pb.w, pb.h) / 2] : [b.x + b.w / 2, b.y + Math.min(b.w * 0.5, b.h * 0.3), Math.min(b.w * 0.5, b.h * 0.3)]
  const rc = o.parts.core?.[2] ?? (coreBox ? (coreBox.w + coreBox.h) / 4 : r * 0.34), foot = o.parts.foot ?? (stem ? tail(stem.pts, cy) : [cx + b.w * 0.02, b.y + b.h])
  let line = stem ? simplify(stem.pts, 5) : o.parts.stem && o.parts.stem.length >= 4 ? o.parts.stem : [cx, cy + rc, lerp(cx, foot[0]!, 0.4) + r * 0.08, lerp(cy, foot[1]!, 0.55), foot[0]!, foot[1]!], leaves = playing(s, o, 'leaf').map((q) => cutout(q, 0.03)).filter((q): q is Poly => !!q)
  // a box at the end of the stem is no leaf: the flower stands in a pot, and the stem ends at its rim
  const [fx, fy] = tail(line, cy), box = leaves.findIndex((p) => { const q = bounds(p); return size(p) > q.w * q.h * 0.62 && q.cy > cy + r && fx > q.x0 + q.w * 0.15 && fx < q.x1 - q.w * 0.15 && fy > q.y0 - q.h * 0.35 && fy < q.y0 + q.h * 0.8 }), pot = box < 0 ? null : leaves.splice(box, 1)[0]!, clay = pot && playing(s, o, 'leaf').find((q) => { const p = bounds(Array.from(q.pts)), b = bounds(pot); return Math.abs(p.cx - b.cx) < 9 && Math.abs(p.cy - b.cy) < 9 })
  if (pot) { const rim = bounds(pot).y0 + 5, down = line[1]! < line[line.length - 1]! ? line : flipped(line), over: number[] = []; for (let i = 0; i < down.length && down[i + 1]! < rim - 2; i += 2) over.push(down[i]!, down[i + 1]!); line = [...over, fx, rim] }
  const tulip = o.parts.type?.[0] === 1 || (!drawn.length && !core && !!o.outline && r > 6 && !!o.parts.type)
  const cup: Poly | null = !tulip ? null : o.outline ? chords(shapeOf(s, o), 0.02) : [cx - r, cy - r * 0.8, cx - r * 0.45, cy - r * 0.2, cx, cy - r, cx + r * 0.45, cy - r * 0.2, cx + r, cy - r * 0.8, cx + r * 0.8, cy + r * 0.6, cx, cy + r, cx - r * 0.8, cy + r * 0.6]
  // petals drawn in a row by one line count when they stand all round the heart
  const lobed = drawn.length > 1 ? drawn.flatMap((q) => lobes(q.pts, cx, cy, rc, r)) : [], ways = lobed.map((q) => { const [x, y] = centre(q); return Math.atan2(y - cy, x - cx) }).sort((a, z) => a - z)
  const rows_ = lobed.length > Math.max(2, loopsOf.length) && ways.every((a, i) => (i ? a - ways[i - 1]! : a + TAU - ways[ways.length - 1]!) < 2.4), own = rows_ ? lobed : loopsOf
  // or one line runs round all of them: the corolla is theirs, scallop by scallop
  const crown = rows_ ? undefined : ring.filter((p) => inside(p, cx, cy) && size(p) > rc * rc * 5 && size(p) > r * r * 0.55).sort((a, z) => size(z) - size(a))[0], eye = crown && !core ? ring.filter((p) => p !== crown && inside(p, cx, cy) && size(p) < size(crown) * 0.6)[0] : null
  const heart = eye ?? (coreBox && core && core.closed ? cutout(core, 0.02) ?? oval(cx, cy, rc) : oval(cx, cy, rc)), petals: Poly[] = [], notches: [number, number][] = []
  if (crown) {
    // cut from the heart to every notch in it; between two notches lies one petal
    const n = crown.length / 2, far = Array.from({ length: n }, (_, i) => Math.hypot(crown[i * 2]! - cx, crown[i * 2 + 1]! - cy)), notch: number[] = []
    for (let i = 0; i < n; i++) if (far[i]! < far[(i + 1) % n]! && far[i]! <= far[(i + n - 1) % n]! && far[i]! < r * 0.97) notch.push(i)
    const at = notch.length > 3 && notch.length < 26 ? notch : Array.from({ length: 6 }, (_, i) => Math.floor((i / 6) * n)).filter((v, i, l) => l.indexOf(v) === i)
    for (const [i, a] of at.entries()) {
      const z = at[(i + 1) % at.length]!, p: Poly = [cx, cy]
      for (let q = a; ; q = (q + 1) % n) { p.push(crown[q * 2]!, crown[q * 2 + 1]!); if (q === z || p.length > n * 2 + 4) break }
      petals.push(p); notches.push([crown[a * 2]!, crown[a * 2 + 1]!])
    }
  } else if (own.length > 2) petals.push(...own)
  else {
    // the visitor's own when they are loops, otherwise lozenges set round the heart
    const n = clamp(o.parts.petals ? o.parts.petals.length / 2 : drawn.length > 2 ? drawn.length : 8, 5, 14)
    for (let i = 0; i < n; i++) { const a = o.parts.petals?.[i * 2] ?? (i / n) * TAU + between(k, 21, 0, 1), reach = o.parts.petals?.[i * 2 + 1] ?? r * between(key(k, 20, i), 1, 0.88, 1.08); petals.push(leaf(cx + Math.cos(a) * rc * 0.6, cy + Math.sin(a) * rc * 0.6, cx + Math.cos(a) * reach, cy + Math.sin(a) * reach, ((r * TAU) / n) * 0.72, 0.6, 7)) }
  }
  return { cx, cy, r, rc, line, leaves, cup, crown, petals, notches, heart, pot, clay: clay && !clay.neutral ? clay.color : null }
}

export const flower: Recipe = (s, o, k) => {
  const S = Math.max(o.box.w, o.box.h), w = weight(S) * 0.95, { cx, cy, r, rc, line, leaves: drawnLeaves, cup, crown, petals, notches, heart: heart_, pot, clay } = bloomOf(s, o, k)
  const petal = paintOf(s, o, s.role('petal'), 'petal'), ps = s.steps(petal), alt = s.role('petalAlt'), green = paintOf(s, { ...o, tint: null }, s.role('stem'), 'stem', 'leaf'), gs = s.steps(green)
  if (pot) jar(s, pot, clay ? s.tint(clay) : s.role('vase'), key(k, 90))
  // the stem is one black stroke with a green one leaning on it
  const run = curve(line, false, 5), sw = clamp(r * 0.13, 3, 16)
  s.line(run, sw, green, { key: key(k, 1), swell: 0.3, taper: 0, dry: 0.1 })
  s.ink(beside(run, sw * 0.55 * s.lee), sw * 0.5, { key: key(k, 2), taper: 0.3, dry: 0.15 })
  const leaves = rows(o.parts.leaves, 4), L = length(run)
  if (drawnLeaves.length) drawnLeaves.forEach((p, i) => facet(s, p, green, { k: key(k, 5, i), w: w * 0.8, steps: gs }))
  else if (leaves.length) leaves.forEach((l, i) => blade(s, l[0]!, l[1]!, l[2]!, l[3]!, Math.hypot(l[2]! - l[0]!, l[3]! - l[1]!) * 0.42, i & 1 ? gs.light : green, key(k, 5, i), w * 0.8))
  else if (s.scene.imagination > 0.3 && L > r * 1.1) for (const [i, t] of [0.55, 0.72].entries()) { const [x, y] = along(run, t), side = i ? 1 : -1, l = Math.min(L * 0.36, r * 1.05); blade(s, x, y, x + side * l * 0.92, y - l * between(k, 6 + i, 0.25, 0.7), l * 0.42, i ? gs.light : green, key(k, 8, i), w * 0.8) }
  if (cup) { const f = facet(s, cup, petal, { k: key(k, 10), w, at: [cx, cy], lean: 0.12, steps: ps, third: true }); if (r > 30) s.stripes(f[0]!, 1.5, r * 0.24, w * 0.5, ps.light, { late: 0.5, dry: 0.5 }); return }

  if (crown) s.plane(crown, petal, { key: key(k, 20), under: ps.dark, dir: 0.6, rough: 0.65 })
  const paints = crown ? [petal, ps.light, petal, alt, ps.light] : [petal, ps.light, petal, alt]
  for (const [i, p] of petals.entries()) {
    const j = key(k, 20, i), n = i % paints.length, c = paints[n]!, [px, py] = centre(p), ang = Math.atan2(py - cy, px - cx), o: PlaneOptions = { key: j, under: ps.dark, dir: ang, rough: 0.65 }
    if (crown) s.plane(p, c, o); else s.shape(p, c, o, w * 0.8)
    for (const q of toward(p, cx, cy, Math.cos(ang), Math.sin(ang), px - Math.sin(ang) * 99 * s.lee, py + Math.cos(ang) * 99 * s.lee)) s.plane(q, n === 3 ? s.c('#8d75bd') : ps.dark, { key: key(j, 2), under: c, dir: ang + 0.3, rough: 0.75 })
    if (crown && r > 40) { const [x, y] = notches[i]!; s.ink([lerp(cx, x, 0.4), lerp(cy, y, 0.4), lerp(cx, x, 0.97), lerp(cy, y, 0.97)], w * 0.55, { key: key(j, 3), taper: 0.5, dry: 0.2 }) }
    else if (!crown && r > 60) s.ink([cx + Math.cos(ang) * rc, cy + Math.sin(ang) * rc, lerp(cx, px, 1.25), lerp(cy, py, 1.25)], w * 0.5, { key: key(j, 3), taper: 0.7, dry: 0.3 })
  }
  if (crown) s.contour(crown, w, key(k, 19), { gaps: 0.06 })
  // the heart looks back at you
  const yellow = paintOf(s, { ...o, tint: null }, s.role('pollen'), 'core')
  const h = s.shape(heart_, yellow, { key: key(k, 40), under: s.c('#c9552f'), dir: 0.5, rough: 0.6 }, w)
  s.sign(h)
  if (rc > 9) { for (const q of toward(heart_, cx, cy, 0.3, 1, cx + s.lee * 99, cy)) s.sign(s.plane(q, s.c('#d9812c'), { key: key(k, 41), under: yellow, rough: 0.7 })); if (rc > 16) s.dots(h, rc * 0.42, rc * 0.075, s.black, { hi: undefined }); s.line(oval(cx, cy, rc * 0.42), Math.max(2.5, rc * 0.2), s.black, { closed: true, key: key(k, 42), dry: 0.2 }) }
}
const tail = (p: ArrayLike<number>, cy: number): [number, number] => { const n = p.length; return Math.abs(p[1]! - cy) > Math.abs(p[n - 1]! - cy) ? [p[0]!, p[1]!] : [p[n - 2]!, p[n - 1]!] }

export const mushroom: Recipe = (s, o, k) => {
  const b = o.box, S = Math.max(b.w, b.h), w = weight(S), q = playing(s, o, 'cap').map((e) => cutout(e, 0.02)).find(Boolean), c = o.parts.cap, whole = shapeOf(s, o), cap = q ?? (c ? toward(oval(c[0]!, c[1]!, c[2]!, c[3]!), c[0]!, c[1]! + c[3]! * 0.4, 1, 0.03, c[0]!, c[1]! - 999)[0]! : toward(whole, b.x, b.y + b.h * 0.5, 1, 0, b.x, b.y - 999)[0] ?? whole), cb = bounds(cap)
  const [tx, , foot, tw] = trunkOf(s, o, cb.cx, cb.y1, b.y + b.h, cb.w * 0.3), red = paintOf(s, o, s.role('mushroom'), 'cap'), hw = Math.max(4, tw / 2)
  if (s.scene.imagination > 0.3) thrown(s, oval(tx + s.lee * cb.w * 0.3, foot, cb.w * 0.42, cb.w * 0.07), k)
  const stalk = playing(s, o, 'stem', 'trunk'), own_ = stalk.map((q) => (q.closed ? cutout(q, 0.02) : null)).find(Boolean) ?? joined(stalk, 1.2, 0.02)
  if (own_ && size(own_) > cb.w * 8) facet(s, own_, s.cream, { k: key(k, 1), w, lean: 0.04, dir: 1.5 })
  else facet(s, curve([tx - hw * 0.8, cb.y1 - cb.h * 0.15, tx + hw * 0.8, cb.y1 - cb.h * 0.15, tx + hw * 1.15, foot, tx - hw * 1.2, foot], true, 3, new Set([0, 1, 2, 3])), s.cream, { k: key(k, 1), w, lean: 0.04, dir: 1.5 })
  const f = facet(s, cap, red, { k: key(k, 2), w: w * 1.1, at: [cb.cx + s.lee * cb.w * 0.1, cb.cy], lean: 0.3 * s.lee, third: true }), spots = rows(o.parts.spots, 3), own = playing(s, o, 'spot').map((e) => { const d = bounds(Array.from(e.pts)); return [d.cx, d.cy, (d.w + d.h) / 4] })
  for (const [i, p] of (own.length ? own : spots.length ? spots : cb.w > 40 && s.scene.imagination > 0.3 ? [[-0.24, 0.1, 0.09], [0.08, -0.2, 0.08], [0.27, 0.16, 0.07]].map(([u, v, r]) => [cb.cx + u! * cb.w, cb.cy + v! * cb.h, r! * cb.w]) : []).entries()) s.shape(oval(p[0]!, p[1]!, Math.max(2.5, p[2]!), Math.max(2.2, p[2]! * 0.85)), s.cream, { key: key(k, 5, i), under: s.black }, w * 0.6)
  if (cb.w > 80) s.stripes(f[1]!, 1.2 * s.lee, cb.w * 0.07, w * 0.5, null, { late: 0.4 })
  pieces(s, o, w * 0.6, 'cap', 'stem', 'outline', 'spot', 'trunk')
}

export const apple: Recipe = (s, o, k) => {
  const sides = playing(s, o, 'body', 'outline'), body = (sides.some((q) => q.closed) ? null : joined(sides, 0.3, 0.012)) ?? sides.map((q) => cutout(q, 0.015)).filter((p): p is Poly => !!p).sort((p, q) => size(q) - size(p))[0] ?? shapeOf(s, o), b = bounds(body), bitten = size(body) < size(hull(body)) * 0.86, w = weight(Math.max(b.w, b.h)), red = paintOf(s, o, s.role('fruit'), 'body', 'outline'), p = o.parts
  if (s.scene.mood !== 'abstract') thrown(s, oval(b.cx + s.lee * b.w * 0.28, b.y1 - b.h * 0.03, b.w * 0.55, b.h * 0.1), k, s.c('#231f1c'))
  // the straight cuts of the knife would close a bite
  facet(s, bitten ? body : chorded(body, k, 0.4), red, { k: key(k, 1), w: w * 1.1, at: [b.cx + s.lee * b.w * 0.12, b.cy], lean: 0.25, third: true })
  if (b.w > 60) { s.hatch(b.cx - s.lee * b.w * 0.2, b.cy, 1.2, 4, b.w * 0.07, b.h * 0.3, w * 0.6, s.steps(red).light, {}, key(k, 2)); s.ink(curve([b.cx - b.w * 0.16, b.y0 + b.h * 0.12, b.cx, b.y0 + b.h * 0.2, b.cx + b.w * 0.18, b.y0 + b.h * 0.11]), w * 0.8, { taper: 0.6 }) }
  const st = p.stem ?? [b.cx, b.y0 + b.h * 0.16, b.cx + b.w * 0.08, b.y0 - b.h * 0.14], lf = p.leaf ?? (s.scene.imagination > 0.3 || playing(s, o, 'leaf').length ? [st[2]! - b.w * 0.02, st[3]! + b.h * 0.08, st[2]! + b.w * 0.34, st[3]! - b.h * 0.04] : null)
  s.ink([st[0]!, st[1]!, mid(st[0]!, st[2]!) - 1, mid(st[1]!, st[3]!), st[2]!, st[3]!], w * 1.1, { key: key(k, 3) })
  if (lf) blade(s, lf[0]!, lf[1]!, lf[2]!, lf[3]!, b.w * 0.17, s.role('foliage'), key(k, 4), w * 0.8)
}

/** Blades. A lone upright stroke is a sheaf; what stands together stands in one hatched piece of field (after the nature builder's recipe). */
export const grass: Recipe = (s, o, k) => {
  const c = paintOf(s, o, s.role('foliage')), g = s.steps(c), w = weight(Math.max(o.box.w, o.box.h)), im = s.scene.imagination, corn = c[0] > 0.6 && c[2] < c[1] * 0.8 && c[0] > c[1]
  const all = strokesOf(s, o).filter((q) => q.thin).map((q) => ({ q, p: simplify(q.pts, 4) })), low = s.c('#1f2f22'), four = [c, g.light, g.dark, corn ? s.c('#5a3d1c') : low]
  // what stands together stands in one piece of field, hatched like cloth
  if (im > 0.3) {
    const beds: [number, number, number, number, number][] = []
    for (const { q } of [...all].sort((m, n) => m.q.box.x - n.q.box.x)) { const b = q.box; const l = beds[beds.length - 1]; if (l && b.x - l[2] < 110) { l[1] = Math.min(l[1], b.y); l[2] = Math.max(l[2], b.x + b.w); l[3] = Math.max(l[3], b.y + b.h) } else beds.push([b.x, b.y, b.x + b.w, b.y + b.h, k0(q)]) }
    for (const [x0, y0, x1, y1, first] of beds) { const h = y1 - y0, j = key(first, 700); if (h < 24) continue; const bed = s.shape([x0 - h * 0.42, y1 + h * 0.12, x0 - h * 0.2, y0 + h * 0.46, x1 + h * 0.34, y0 + h * 0.34, x1 + h * 0.46, y1 + h * 0.2], mix(chance(j, 1) < 0.5 ? g.dark : g.light, s.role('ground'), 0.45), { key: j, under: g.dark, dir: 0.2, rough: 0.75 }, w * 0.7); s.stripes(bed, between(j, 2, 1.05, 1.35), clamp(h * 0.15, 11, 22), w * 0.5, null, { late: 0.35, dry: 0.4 }) }
  }
  for (const [i, { p }] of all.entries()) {
    const n = p.length, first = p[1]!, last = p[n - 1]!, h0 = Math.abs(last - first)
    // one upright stroke is a sheaf: stalks from one foot, fanned, with ears when it is corn, and a tie round the middle
    const near = all.reduce((d, m) => (m.p === p ? d : Math.min(d, Math.abs(m.p[0]! - p[0]!))), 999)
    if (im > 0.15 && n <= 8 && h0 > 26 && near > h0 * 0.45 && Math.abs(p[n - 2]! - p[0]!) < h0 * 0.7) {
      const up = last < first, [bx, by, tx, ty] = up ? [p[0]!, first, p[n - 2]!, last] : [p[n - 2]!, last, p[0]!, first], t = clamp((im - 0.15) / 0.5)
      for (const [m, v] of [-1, 1, -0.52, 0.5, 0].entries()) {
        const j = key(k, i, 40 + m), x1 = tx + v * h0 * 0.36 * t, y1 = ty + Math.abs(v) * h0 * between(j, 1, 0.1, 0.2), x0 = bx + v * h0 * 0.13 * t, wide = clamp(h0 * 0.1, 3.5, 12), col = four[(i + m) % 4]!
        if (m < 4 && t < 0.1) continue
        s.shape(band([x0, by, lerp(x0, x1, 0.42) - v * h0 * 0.07 * t, lerp(by, y1, 0.45), x1, y1], (u) => wide * (1 - u * (corn ? 0.6 : 0.95))), col, { key: j, under: g.dark, dir: 1.4, rough: 0.6 }, w * 0.45)
        if (corn) s.shape(leaf(lerp(x1, x0, 0.1), y1 + h0 * 0.1, x1 + v * h0 * 0.07, y1 - h0 * 0.24, clamp(h0 * 0.13, 5, 17)), four[(i + m + 1) % 3]!, { key: key(j, 3), under: g.dark, dir: 1.2, rough: 0.5 }, w * 0.45)
      }
      const x = lerp(bx, tx, 0.36), y = lerp(by, ty, 0.36), r = h0 * 0.13 * t + 3
      if (corn) s.ink([x - r, y - 1, x, y + 3, x + r, y - 2], w * 1.05, { key: key(k, i, 60), swell: 0.2, taper: 0.2 })
      continue
    }
    // each upstroke of a scribble becomes a blade
    for (let j = 0; j + 3 < n && j < 80; j += 2) { const [x0, y0, x1, y1] = [p[j]!, p[j + 1]!, p[j + 2]!, p[j + 3]!], up = y1 < y0; if (Math.hypot(x1 - x0, y1 - y0) < 12) continue; const [bx, by, tx, ty] = up ? [x0, y0, x1, y1] : [x1, y1, x0, y0], h = Math.hypot(tx - bx, ty - by); s.shape(band([bx, by, mid(bx, tx), mid(by, ty) - 2, tx, ty], (t) => clamp(h * 0.16, 4, 16) * (1 - t * 0.96)), four[(i + (j >> 1)) % 4]!, { key: key(k, i, j), under: g.dark, dir: 1.4, rough: 0.6 }, w * 0.55) }
  }
}

/* ------------------------------------------------------------------ earth and water */

/** A drawn line as a ridge: left to right, down to the foot where it was closed, never back under itself. */
function ridgeOf(raw: ArrayLike<number>, closed: boolean): Poly | null {
  const h = bounds(raw)
  let p = simplify(raw, Math.max(3, h.h * 0.025))
  if (closed) { const b = bounds(p), top = p.filter((_, i) => !(i & 1)).map((x, i) => [x, p[i * 2 + 1]!] as const).filter(([, y]) => y < b.y1 - b.h * 0.1).sort((a, c) => a[0] - c[0]); p = [b.x0, b.y1, ...top.flat(), b.x1, b.y1] }
  const out = across(p)
  return out.length >= 6 ? out : null
}
/**
 * One thing may be several hills. Pieces that run on from one another are one skyline; what lies on a hill is the edge
 * of its snow or a crease in it; whatever else rises is a hill of its own, and the highest stands furthest away.
 */
function ranges(s: Stage, o: SceneObject): { ridge: Poly; k: number; on: Poly[] }[] {
  const b = o.box, S = Math.max(b.w, b.h), all = strokesOf(s, o).filter((q) => q.thin && q.pts.length >= 4), snow = all.filter((q) => q.role === 'snow'), own = all.filter((q) => q.role !== 'snow')
  const lines = [...own.filter((q) => q.closed).map((q) => [q.pts, true] as const), ...chained(own.filter((q) => !q.closed), S * 0.1).map((p) => [p, false] as const)].sort((p, q) => bounds(q[0]).w * (bounds(q[0]).h + 9) - bounds(p[0]).w * (bounds(p[0]).h + 9)).slice(0, 12)
  const hills: { ridge: Poly; k: number; on: Poly[] }[] = [], lies = (p: ArrayLike<number>) => hills.find(({ ridge }) => { const n = p.length >> 1, foot = bounds(ridge).y1 + 12; let m = 0; for (let i = 0; i < n; i++) { const x = p[i * 2]!, y = p[i * 2 + 1]!; if (x > ridge[0]! - 9 && x < ridge[ridge.length - 2]! + 9 && y > heightAt(ridge, x) - 9 && y < foot) m++ } return m > n * 0.72 })
  for (const [p, closed] of lines) {
    const on = lies(p), e = bounds(p), ridge = ridgeOf(p, closed)
    if (on) on.on.push(Array.from(p)); else if (ridge && (!hills.length || (e.h > S * 0.08 && e.w > S * 0.1))) hills.push({ ridge, k: hills.length, on: [] })
  }
  if (!hills.length) hills.push({ ridge: [b.x, b.y + b.h, b.x + b.w / 2, b.y, b.x + b.w, b.y + b.h], k: 0, on: [] })
  for (const q of snow) lies(q.pts)?.on.push(Array.from(q.pts))
  return hills.sort((p, q) => bounds(p.ridge).y0 - bounds(q.ridge).y0)
}

export const mountain: Recipe = (s, o, k) => { for (const h of ranges(s, o)) massif(s, o, h.k ? key(k, 500 + h.k) : k, h.ridge, h.on) }
function massif(s: Stage, o: SceneObject, k: number, ridge: Poly, on: Poly[]) {
  const hilly = o.kind === 'hill', b = bounds(ridge), foot = Math.max(b.y1, s.scene.horizon + 6), w = weight(b.w * 0.7), own = clearest(s, [b.x0 + b.w * 0.2, lerp(b.y0, foot, 0.7), b.cx, b.y0 + 8, b.cx, lerp(b.y0, foot, 0.45), b.x1 - b.w * 0.2, lerp(b.y0, foot, 0.7), b.x1 + 12, lerp(b.y0, foot, 0.6), b.x0 - 12, lerp(b.y0, foot, 0.6)], paintOf(s, o, s.role(hilly ? 'hill' : 'mountain')), s.night > 0.4 ? 0.16 : 0.09), st = s.steps(own)
  const line = hilly ? curve(ridge, false, 6) : ridge, body: Poly = [...line, b.x1 + 0.1, foot, b.x0 - 0.1, foot], whole = s.plane(body, own, { under: st.dark, dir: 0.9, key: key(k, 1), rough: 0.7 })
  const lined = on.filter((l) => bounds(l).w > b.w * 0.14 && bounds(l).w > bounds(l).h)
  if (hilly) {
    for (const q of toward(body, b.cx + s.lee * b.w * 0.1, b.y0, s.lee * 0.8, 1, b.cx + s.lee * 999, b.y0)) s.plane(q, st.dark, { under: own, dir: 1.2, key: key(k, 2), rough: 0.7 })
    if (b.w > 160) s.stripes(whole, between(k, 3, 0.7, 1.1) * -s.lee, clamp(b.w * 0.05, 18, 40), 4.5, chance(k, 4) < 0.5 ? st.light : null, { late: 0.4, dry: 0.4 })
  } else {
    // every summit throws one side into the dark; the colour of that dark changes from peak to peak
    const tops: number[] = [], n = ridge.length / 2, py = (i: number) => ridge[i * 2 + 1]!
    for (let i = 1; i < n - 1; i++) if (py(i) <= py(i - 1) && py(i) < py(i + 1)) tops.push(i)
    const tones = [st.dark, s.c('#2f5f86'), s.c('#33705a'), s.c('#5b2f3c')], snowY = o.parts.snow?.[0]
    tops.slice(0, 12).forEach((i, j) => {
      const X = ridge[i * 2]!, Y = py(i), e = s.lee
      let z = i
      while (z + e > 0 && z + e < n - 1 && py(z + e) >= py(z)) z += e
      if (z === i) z = i + e
      const side: Poly = [X, Y]
      for (let q = i + e; e > 0 ? q <= z : q >= z; q += e) side.push(ridge[q * 2]!, py(q))
      const fx = ridge[z * 2]!, h = foot - Y
      side.push(fx, foot, X + e * h * between(k, 5 + j, -0.12, 0.16), foot, X + e * h * between(k, 9 + j, 0.05, 0.16), Y + h * 0.5)
      const p = s.plane(side, tones[(j + Math.floor(chance(k, 15) * 2)) % tones.length]!, { under: own, dir: 1.1 * e, key: key(k, 20 + j), rough: 0.75 })
      if (h > 130 && chance(k, 25 + j) < 0.5) s.stripes(p, 1.15 * e, clamp(h * 0.08, 14, 30), 4, st.light, { late: 0.4, dry: 0.5 })
      // snow: a torn paper cap, cream in the light and lilac in the shade
      const cold = snowY ?? Y + h * between(k, 30 + j, 0.2, 0.3)
      if (!lined.some((l) => bounds(l).x0 < X && bounds(l).x1 > X) && (snowY !== undefined || s.scene.imagination > 0.45) && h > 90 && cold > Y + 8) {
        const cap = toward(body, X, cold, 1, 0, X, Y - 9).find((q) => inside(q, X, Y + 3) || bounds(q).y0 <= Y + 4 && bounds(q).x0 <= X && bounds(q).x1 >= X)
        if (cap) { const c = bounds(cap), jag: Poly = []; for (let q = 0; q <= 6; q++) jag.push(lerp(c.x0 - 6, c.x1 + 6, q / 6), cold + (q & 1 ? -1 : 0.55) * (cold - Y) * 0.22); const cutCap = splitAlong(cap, jag), up = cutCap ? (bounds(cutCap[0]).y0 < bounds(cutCap[1]).y0 ? cutCap[0] : cutCap[1]) : cap; s.plane(up, s.cream, { under: s.c('#8fbada'), dir: 1, key: key(k, 35 + j), rough: 0.8 }); for (const q of toward(up, X, Y, e * 0.12, 1, X + e * 99, Y)) s.plane(q, s.c('#a9a6c8'), { under: s.cream, dir: 1.3, key: key(k, 40 + j), rough: 0.8 }); if (cutCap) s.ink(jag.filter((_, q) => q > 1 && q < 12), w * 0.5, { lo: whole, key: key(k, 45 + j), dry: 0.4 }) }
      }
      s.ink([X, Y, X + e * h * 0.1, Y + h * 0.3, X + e * h * 0.06, Y + h * between(k, 50 + j, 0.5, 0.8)], w * 0.8, { lo: whole, key: key(k, 55 + j), taper: 0.6, dry: 0.3 })
    })
  }
  // the edge of the snow, where they drew one: all above it is cream in the light and lilac in the shade
  for (const [i, l] of lined.entries()) {
    const q = across(simplify(l, 2.6)), n = q.length, out = (x: number, y: number, e: number) => { let m = 0; while (m++ < 60 && inside(body, x, y)) x += e * 9; return x + e * 12 }
    if (n < 4) continue
    const cut = splitAlong(body, [out(q[0]!, q[1]!, -1), q[1]!, ...q, out(q[n - 2]!, q[n - 1]!, 1), q[n - 1]!]), cap = cut && (bounds(cut[0]).y0 <= bounds(cut[1]).y0 ? cut[0] : cut[1])
    if (cap && size(cap) < size(body) * 0.85) {
      const u = bounds(cap); let tx = u.cx, ty = u.y1; for (let v = 0; v < cap.length; v += 2) if (cap[v + 1]! < ty) { ty = cap[v + 1]!; tx = cap[v]! }
      const lit = s.plane(cap, s.night > 0.5 ? s.c('#b9c4dc') : s.cream, { under: s.c('#8fbada'), dir: 1, key: key(k, 80 + i), rough: 0.8 }), e = s.lee
      for (const h of toward(cap, tx, ty, e * between(k, 81 + i, 0.2, 0.5), 1, tx + e * 999, ty)) s.plane(h, s.c('#a9a6c8'), { under: s.cream, dir: 1.3, key: key(k, 82 + i), rough: 0.8 })
      for (const h of toward(cap, tx - e * u.w * 0.22, lerp(u.y0, u.y1, 0.5), -e * 0.5, 1, tx - e * 999, u.y1)) s.plane(h, s.c('#cfdbe2'), { under: s.cream, dir: 0.7, key: key(k, 83 + i), rough: 0.8 })
      s.ink(q, w * 0.75, { lo: lit ?? whole, key: key(k, 84 + i), swell: 0.4, dry: 0.15 })
    } else s.ink(q, w * 0.75, { lo: whole, key: key(k, 84 + i), dry: 0.2 })
  }
  s.ink(line, w * 1.1, { key: key(k, 60), swell: 0.5, dry: 0.15 })
  for (const [i, q] of on.entries()) if (!lined.includes(q)) s.ink(simplify(q, 2.5), w * 0.6, { key: key(k, 90 + i), dry: 0.3 })
}

/** Water seen from above: bands of blue, its dark, cream and green, and a zigzag here and there. */
function flow(s: Stage, p: Poly, blue: RGB, k: number): Plane | null {
  const b = bounds(p), st = s.steps(blue), base = s.plane(p, blue, { under: st.dark, dir: 0.05, key: key(k, 1), rough: 0.7 }), n = clamp(Math.round(b.h / 40), 1, 6), tones = [st.light, st.dark, s.c('#ece9dd'), s.c('#4f9a8c')], first = Math.floor(chance(k, 9) * 4)
  let rest: Poly[] = [p]
  for (let i = 1; i <= n; i++) {
    const y = lerp(b.y0, b.y1, i / (n + 1)), lean = between(k, 2 + i, -0.12, 0.12), c = tones[(i + first) % 4]!
    rest = rest.flatMap((q) => toward(q, b.cx, y, 1, lean, b.cx, y + 999))
    for (const q of rest) { const z = s.plane(q, i & 1 ? c : blue, { under: blue, dir: 0.05, key: key(k, 10 + i), rough: 0.75 }); if (chance(k, 20 + i) < 0.7) waves(s, z, q, clamp(b.h * 0.05, 4, 10), clamp(b.w * 0.06, 18, 46), i & 1 ? null : s.cream, key(k, 30 + i)) }
  }
  return base
}
/** Where a bridge stands there is a river: it comes out from under the arch and widens toward our feet. Laid before anything stands on it. */
export function river(s: Stage, o: SceneObject, k: number) {
  const b = o.box, water = s.scene.objects.find((q) => q.kind === 'water' && q.tint), e = between(k, 80, -0.12, 0.12), foot = b.y + b.h
  if (s.scene.imagination < 0.3 || foot > 740) return
  const p: Poly = [b.x + b.w * 0.08, foot - b.h * 0.12, b.x + b.w * 0.92, foot - b.h * 0.12, b.x + b.w * (1.08 + e), 830, b.x - b.w * (0.08 - e), 830], base = flow(s, p, water?.tint ? s.tint(water.tint) : s.role('water'), key(k, 81))
  s.ink([p[0]!, p[1]!, p[6]!, p[7]!], 5, { lo: base, key: key(k, 82), dry: 0.3 }); s.ink([p[2]!, p[3]!, p[4]!, p[5]!], 6, { lo: base, key: key(k, 83), dry: 0.2 })
}

export const pond: Recipe = (s, o, k) => {
  basin(s, o, k)
  for (const q of playing(s, o, 'lily')) {
    const p = cutout(q, 0.02), j = k0(q)
    if (!p) continue
    const b = bounds(p), g = s.role('foliage'), e = chance(j, 3) < 0.5 ? 1 : -1, w = weight(b.w)
    s.plane(moved(p, s.lee * b.w * 0.06, b.h * 0.22), s.role('waterDeep'), { key: key(j, 1), under: s.black, dir: 0.05 })
    facet(s, p, g, { k: j, w, lean: 0.9 * e, third: true, steps: { ...s.steps(g), light: s.c('#a9c79a') } })
    // the notch every leaf has, down to the water
    s.plane([b.cx, b.cy, b.cx + e * b.w * 0.56, b.cy - b.h * 0.26, b.cx + e * b.w * 0.56, b.cy + b.h * 0.06], s.role('waterDeep'), { key: key(j, 2), under: s.black }); s.ink([b.cx + e * b.w * 0.5, b.cy - b.h * 0.24, b.cx, b.cy, b.cx + e * b.w * 0.5, b.cy + b.h * 0.05], w * 0.6, { key: key(j, 4), taper: 0.2 })
  }
  for (const q of playing(s, o, 'blossom')) {
    const p = cutout(q, 0.02), j = k0(q)
    if (!p) continue
    const b = bounds(p), r = Math.max(b.w, b.h) * 0.62, w = Math.max(1.6, weight(b.w) * 0.7), pink = q.neutral ? s.c('#e6909a') : s.tint(q.color)
    for (const [i, a] of [-2.75, -0.4, -2.2, -0.95, -1.57].entries()) s.shape(leaf(b.cx, b.y1, b.cx + Math.cos(a) * r, b.y1 + Math.sin(a) * r * 1.15, r * 0.52, 0.55, 5), i & 1 ? pink : i === 4 ? s.steps(pink).dark : s.c('#ead0dc'), { key: key(j, 10 + i), under: s.black }, w)
    s.contour(p, w, key(j, 20)); s.line([b.cx - 1, b.y1 - r * 0.2, b.cx + 1, b.y1 - r * 0.2], Math.max(3, r * 0.3), s.c('#ecbd36'), { taper: 0, swell: 0, dry: 0 })
  }
}
const basin: Recipe = (s, o, k) => {
  const banks = o.parts.banks, own = playing(s, o, 'shore', 'bank', 'outline').map((q) => (q.closed ? cutout(q, 0.012) : null)).find(Boolean), blue = paintOf(s, o, s.role('water'))
  let p: Poly | null = own ?? null
  if (!p && banks && banks.length > 9) { const n = banks[0]!, a = banks.slice(1, 1 + n * 2), z = banks.slice(1 + n * 2); p = [...a, ...flipped(z)] }
  const open = strokesOf(s, o).filter((q) => q.thin && !q.closed && q.role !== 'lily' && q.role !== 'blossom')
  if (!p && open.length === 2 && open.every((q) => q.box.h > 60)) { const [a, z] = open.map((q) => simplify(q.pts, 4)) as [Poly, Poly]; p = [...a, ...((a[a.length - 1]! - z[1]!) ** 2 < (a[a.length - 1]! - z[z.length - 1]!) ** 2 ? z : flipped(z))] }
  if (!p && o.outline) p = shapeOf(s, o)
  if (!p || size(p) < 900) {
    // only waves were drawn. Where nothing stands lower the water runs right across; else each wave becomes a strip cut along that line, a paler one laid under it
    const b = o.box, wide = open.length > 0 && s.scene.mood === 'landscape' && b.w > 180 && !s.scene.objects.some((q) => q !== o && q.kind !== 'cloud' && q.box.y + q.box.h > b.y + b.h * 0.3)
    if (wide) { const y = Math.max(b.y - 12, s.scene.horizon + 30), t = between(k, 80, -14, 14); flow(s, [-20, y - t, 1020, y + t, 1020, 820, -20, 820], blue, k); s.ink([-20, y - t, 480, y + between(k, 81, -4, 4), 1020, y + t], 5, { key: key(k, 82), taper: 0 }) }
    for (const [i, q] of open.entries()) {
      const l = simplify(q.pts, 2.2), L = Math.max(q.box.w, q.box.h), h = clamp(L * 0.024 + 3, 5, 15), c = q.neutral ? (i & 1 ? s.cream : s.role('waterLight')) : s.tint(q.color), j = key(k, i)
      if (L < 24) { s.line(l, clamp(q.size, 4.5, 10), c, { key: j, taper: 0.4 }); continue }
      s.plane(band(moved(l, L * between(j, 1, 0.03, 0.08) * s.lee, h * 1.7), (t) => h * (0.4 + 0.5 * Math.sin(Math.PI * t))), i & 1 ? s.c('#1c2b66') : s.cream, { key: key(j, 2), under: s.role('waterDeep'), dir: 0.1 })
      s.plane(band(l, (t) => h * (0.35 + 0.75 * Math.sin(Math.PI * clamp(t * 0.9 + 0.05)))), c, { key: key(j, 3), under: s.steps(c).dark, dir: 0.1, rough: 0.6 })
      s.ink(moved(l, 0, h * 0.75), h * 0.42, { key: key(j, 4), taper: 0.6, dry: 0.25 })
    }
    return
  }
  const b = bounds(p), base = flow(s, p, blue, k)
  s.contour(p, weight(b.w), key(k, 40), { lo: base })
  for (const q of open) if (q.role === 'wave') s.line(simplify(q.pts, 1.6), clamp(q.size, 4, 8), s.cream, { key: k0(q) })
}

export const road: Recipe = (s, o, k) => {
  // the two longest lines are its sides (the one longest its middle, where nothing else is nearly as long); what lies between them are its ruts
  const banks = o.parts.banks, mine = strokesOf(s, o).filter((q) => q.thin), far = mine.length > 2 ? [...mine].sort((p, q) => length(q.pts) - length(p.pts)).slice(0, 2) : mine, open = mine.length > 2 && length(far[1]!.pts) < length(far[0]!.pts) * 0.5 ? far.slice(0, 1) : far, w = weight(o.box.h), c = paintOf(s, o, s.role('path'))
  let p: Poly | null = null
  if (banks && banks.length > 9) { const n = banks[0]!; p = [...banks.slice(1, 1 + n * 2), ...flipped(banks.slice(1 + n * 2))] }
  else if (open.length === 2) { const [a, z] = open.map((q) => simplify(q.pts, 4)) as [Poly, Poly]; p = [...a, ...((a[a.length - 2]! - z[0]!) ** 2 + (a[a.length - 1]! - z[1]!) ** 2 < (a[a.length - 2]! - z[z.length - 2]!) ** 2 + (a[a.length - 1]! - z[z.length - 1]!) ** 2 ? z : flipped(z))] }
  else if (open.length === 1) { let a = simplify(open[0]!.pts, 5); if (a[1]! > a[a.length - 1]!) a = flipped(a); p = band(curve(a, false, 4), (t) => lerp(14, 120, t * t)) }
  if (!p || size(p) < 200) return loose(s, o, w)
  const b = bounds(p), base = s.plane(p, c, { under: s.c('#8a3d3a'), dir: 1.2, key: key(k, 1), rough: 0.65 })
  for (const q of toward(p, b.cx, b.cy, 1, between(k, 2, 0.2, 0.5) * s.lee, b.cx, b.y1 + 999)) s.plane(q, s.steps(c).light, { under: c, dir: 0.4, key: key(k, 3), rough: 0.7 })
  s.stripes(base, between(k, 4, -0.2, 0.2), 30, 4, null, { late: 0.35, dry: 0.45 })
  s.ink(p, w, { closed: true, lo: base, key: key(k, 5), dry: 0.2 })
  if (!banks) for (const q of mine) if (!open.includes(q)) s.line(simplify(q.pts, 1.6), clamp(q.size, 3, 7), s.cream, { key: k0(q) })
}

/** A line as `n` equal steps. */
const evenly = (p: Poly, n: number): Poly => Array.from({ length: n + 1 }, (_, i) => along(p, i / n).slice(0, 2)).flat()
/** From left to right, never back: a deck, a rail, a ridge. */
const across = (p: ArrayLike<number>): Poly => { const q = p[0]! > p[p.length - 2]! ? flipped(p) : Array.from(p), out: Poly = []; for (let i = 0; i < q.length; i += 2) if (!out.length || q[i]! > out[out.length - 2]! + 2) out.push(q[i]!, q[i + 1]!); return out }
const heightAt = (p: Poly, x: number) => { const n = p.length; if (x <= p[0]!) return p[1]!; for (let i = 2; i < n; i += 2) if (x <= p[i]!) return lerp(p[i - 1]!, p[i + 1]!, (x - p[i - 2]!) / Math.max(1e-3, p[i]! - p[i - 2]!)); return p[n - 1]! }

/**
 * The way across is a row of leaning planes, no two alike. What you look through is black and cream by turns, a ring of
 * wedges holds the arch, and the river runs under it in stripes.
 */
export const bridge: Recipe = (s, o, k) => {
  const P = o.parts, b = o.box, w = weight(b.w), im = s.scene.imagination, c = paintOf(s, o, s.c('#b9774a')), st = s.steps(c), mine = strokesOf(s, o).filter((q) => q.thin), level = (p: Poly) => { let y = 0; for (let i = 1; i < p.length; i += 2) y += p[i]!; return y / (p.length / 2) }
  const long = mine.filter((q) => q.box.w > b.w * 0.55 && q.role !== 'cable'), arcs = long.map((q) => across(simplify(q.pts, 2.5))).filter((p) => p.length >= 4).sort((p, q) => level(p) - level(q)), posts = mine.filter((q) => q.box.w < b.w * 0.14 && q.box.h > 14 && q.box.h > q.box.w * 1.4).sort((p, q) => p.box.x - q.box.x), towers = rows(P.towers, 4)
  if (!arcs.length) arcs.push(P.deck && P.deck.length >= 4 ? across(P.deck) : [b.x, b.y + b.h * 0.4, b.x + b.w, b.y + b.h * 0.4])
  // a handrail on posts, the boards, their underside; or only the boards
  const top = arcs[0]!, x0 = top[0]!, x1 = top[top.length - 2]!, W = Math.max(20, x1 - x0), railed = posts.length > 2 && !towers.length && posts.filter((q) => q.box.y < heightAt(top, q.box.x) + W * 0.06).length > posts.length / 2, tall = railed ? posts.reduce((n, q) => n + q.box.h, 0) / posts.length : 0
  const deck = railed ? arcs[1] ?? moved(top, 0, tall) : top, under = arcs.length > (railed ? 2 : 1) ? arcs[arcs.length - 1]! : moved(deck, 0, clamp(W * 0.085, 9, 60)), foot = Math.max(b.y + b.h, deck[1]!, deck[deck.length - 1]!) + (arcs.length < 3 ? W * 0.02 : 0), crown = Math.min(...under.filter((_, i) => i & 1)), humped = Math.max(under[1]!, under[under.length - 1]!) - crown > W * 0.05
  const river = s.role('water'), rs = s.steps(river)

  /* what you see through it */
  if (humped) {
    const hole: Poly = [...under, under[under.length - 2]!, foot + W * 0.03, under[0]!, foot + W * 0.03], z = bounds(hole), split_ = z.cx + s.lee * W * between(k, 1, 0.02, 0.12)
    const water = s.plane(hole, rs.dark, { key: key(k, 2), under: s.black, dir: 0.05, rough: 0.7 })
    for (const q of toward(hole, split_, z.cy, between(k, 3, -0.4, 0.4), 1, split_ - s.lee * 999, z.cy)) { const pale = s.plane(q, s.cream, { key: key(k, 4), under: river, dir: 0.1, rough: 0.7 }); if (W > 120) s.stripes(pale, 0.03, clamp(z.h * 0.16, 12, 26), w * 0.9, river, { late: 0.3 }) }
    if (W > 120) s.stripes(water, 0.03, clamp(z.h * 0.18, 13, 28), w * 0.8, rs.light, { late: 0.35 })
  }
  /** What stands open in a wall that is flat below. The visitor's own arch where there is one; cut after the wall is up. */
  const open = () => { const own = mine.filter((q) => q.role === 'arch' && !long.includes(q) && q.box.w > 12); if (own.length) for (const q of own) { const l = across(simplify(q.pts, 2.4)), n = l.length; if (n < 6) continue; const y = Math.max(l[1]!, l[n - 1]!, foot - 2), hole: Poly = [...l, l[n - 2]!, y, l[0]!, y], z = bounds(hole), j = k0(q)
      const wet = s.plane(hole, s.black, { key: key(j, 1), under: rs.dark, dir: 0.05, rough: 0.6 }); for (const h of toward(hole, z.cx + s.lee * z.w * between(k, 1, 0.04, 0.18), z.cy, between(k, 3, -0.4, 0.4), 1, z.cx - s.lee * 999, z.cy)) { const pale = s.plane(h, s.cream, { key: key(j, 2), under: river, dir: 0.1, rough: 0.7 }); if (z.w > 90) s.stripes(pale, 0.03, clamp(z.h * 0.2, 10, 22), w * 0.8, river, { late: 0.3 }) }
      if (z.w > 90) s.stripes(wet, 0.03, clamp(z.h * 0.24, 12, 26), w * 0.7, rs.main, { late: 0.35 })
      const ring = clamp(z.w * 0.07, 6, 26), m = clamp(Math.round(z.w / 30), 5, 15), out = evenly(l, m); for (let i = 0; i + 3 < out.length; i += 2) { const [ax, ay, bx, by] = [out[i]!, out[i + 1]!, out[i + 2]!, out[i + 3]!], L = Math.hypot(bx - ax, by - ay) || 1, ux = ((by - ay) / L) * ring, uy = (-(bx - ax) / L) * ring; s.plane([ax, ay, bx, by, bx + ux, by + uy, ax + ux, ay + uy], i & 2 ? s.black : s.cream, { key: key(j, 40 + i), under: c, dir: Math.atan2(uy, ux), rough: 0.6 }) }
      s.ink(l, w, { key: key(j, 3), swell: 0.4 }) }
  else for (const [i, [ax, ay, aw, ah]] of rows(P.arches, 4).filter((a) => a[2]! < b.w * 0.8 && a[2]! > 12).entries()) {
    const hole = [...Array.from({ length: 13 }, (_, n) => [ax! + aw! / 2 - Math.cos((n / 12) * Math.PI) * aw! * 0.5, ay! + ah! * 0.55 - Math.sin((n / 12) * Math.PI) * ah! * 0.55]).flat(), ax! + aw!, ay! + ah!, ax!, ay! + ah!]
    facet(s, hole, s.black, { k: key(k, 5, i), w, lean: between(k, 6 + i, -0.3, 0.3), steps: { ...st, dark: s.cream } })
  } }
  if (im > 0.3 && s.scene.mood !== 'landscape' && !s.scene.objects.some((q) => q.kind === 'water')) { const y = foot + W * 0.02, p = [x0 + W * 0.03, y, x1 - W * 0.04, y - 4, x1 - W * 0.12, y + W * 0.12, x0 + W * 0.1, y + W * 0.1], q = s.plane(p, river, { key: key(k, 8), under: rs.dark, dir: 0.03, rough: 0.7 }); waves(s, q, p, clamp(W * 0.02, 5, 12), clamp(W * 0.08, 26, 60), s.cream, key(k, 9)) }

  /* the way across, cut where the posts stand */
  const box_ = (l: number, r: number, lean: number): Poly => [l - lean, b.y - 200, r + lean * 0.4, b.y - 200, r - lean * 0.4, foot + 200, l + lean, foot + 200], body: Poly = [...deck, ...flipped(under)], n = railed ? posts.length + 1 : clamp(Math.round(W / 95), 3, 7), at = railed ? [x0, ...posts.map((q) => q.box.x + q.box.w / 2), x1] : Array.from({ length: n + 1 }, (_, i) => lerp(x0, x1, i / n)), box = [c, st.dark, s.cream, st.light, st.partner, s.c('#2a2725')]
  const first = s.plane(body, c, { key: key(k, 10), under: st.dark, dir: 0.1, rough: 0.6 })
  for (let i = 0; i + 1 < at.length; i++) {
    const j = key(k, 20 + i), l = i ? at[i]! : x0 - 50, r = i + 2 < at.length ? at[i + 1]! : x1 + 50, lean = W * 0.03 * between(j, 1, -1, 1)
    // every other gap under the rail is closed by a sheet of colour, the rest is air
    if (railed && im > 0.25 && i % 2 === Math.floor(chance(k, 11) * 2)) for (const q of within([...top, ...flipped(deck)], box_(l, r, lean * 0.4))) { const z = s.plane(q, [st.light, s.c('#8fbada'), s.cream, st.partner][(i >> 1) % 4]!, { key: key(j, 2), under: st.dark, dir: 1.4, rough: 0.7 }); if (chance(j, 3) < 0.45) s.stripes(z, 0.05, clamp(tall * 0.22, 9, 20), w * 0.5, null, { late: 0.3 }) }
    for (const q of within(body, box_(l, r, lean))) { const z = s.plane(q, box[(i + Math.floor(chance(k, 12) * 6)) % 6]!, { key: j, under: c, dir: between(j, 4, -0.2, 1.4), rough: 0.6 }); if (W > 200 && b.h > 130 && chance(j, 5) < 0.4) s.stripes(z, between(j, 6, 1.0, 2.0), clamp(W * 0.022, 8, 18), w * 0.55, null, { late: 0.2 }) }
  }
  if (!humped) open()
  // a ring of wedge stones, black and cream
  if (humped && !railed) { const ring = clamp(W * 0.05, 7, 34), m = clamp(Math.round(W / 34), 7, 17), out = evenly(under, m); for (let i = 0; i + 3 < out.length; i += 2) { const [ax, ay, bx, by] = [out[i]!, out[i + 1]!, out[i + 2]!, out[i + 3]!], L = Math.hypot(bx - ax, by - ay) || 1, ux = ((by - ay) / L) * ring, uy = (-(bx - ax) / L) * ring; s.plane([ax, ay, bx, by, bx + ux * 1.05 + (bx - ax) * 0.12, by + uy * 1.05, ax + ux * 1.05 - (bx - ax) * 0.12, ay + uy * 1.05], i & 2 ? s.black : s.cream, { key: key(k, 40 + i), under: c, dir: Math.atan2(uy, ux), rough: 0.6 }) } }
  for (const [i, [tx, ty, tw, th]] of towers.entries()) facet(s, [tx!, ty!, tx! + tw!, ty! - 3, tx! + tw! * 1.08, Math.max(ty! + th!, foot), tx! - tw! * 0.08, Math.max(ty! + th!, foot)], i & 1 ? st.light : c, { k: key(k, 60, i), w, lean: 0.03, third: true })

  /* lines that carry it */
  for (const q of posts) if (railed) { const x = q.box.x + q.box.w / 2, y = heightAt(top, x) - w, z = heightAt(deck, x) + 3, t = clamp(W * 0.016, 4.5, 13), j = k0(q); s.shape([x - t / 2 + between(j, 1, -3, 3), y, x + t / 2 + between(j, 2, -3, 3), y, x + t / 2, z, x - t / 2, z], chance(j, 3) < 0.5 ? s.black : st.dark, { key: j, under: c, dir: 1.5 }, 0) }
  if (railed) { s.line(top, w * 2.3, st.dark, { key: key(k, 70), swell: 0.25, dry: 0.15 }); s.ink(moved(top, 0, -w * 0.9), w * 0.7, { key: key(k, 71), dry: 0.3 }) }
  s.ink(deck, w * 1.2, { key: key(k, 72), swell: 0.5 }); s.ink(under, w * 1.05, { key: key(k, 73), swell: 0.45, lo: first })
  if (!railed) for (const x of [x0, x1]) s.ink([x, heightAt(deck, x) - w, x + 1, foot], w, { key: key(k, 74, x === x0 ? 0 : 1), taper: 0.2 })
  // struts and ties: whatever else was drawn on it is a beam, black on its under side
  for (const q of mine) if (!long.includes(q) && !posts.includes(q) && ['deck', 'rail', 'post'].includes(q.role) && Math.max(q.box.w, q.box.h) > 16) s.ink(simplify(q.pts, 2.6), w * 0.85, { key: k0(q), swell: 0.3, taper: 0.1 })
  loose(s, o, w * 0.7, 'deck', 'arch', 'post', 'rail', 'tower')
}

/* ------------------------------------------------------------------ in the sky */

export const discOf = (s: Stage, o: SceneObject): [number, number, number] => {
  const d = o.parts.disc, q = playing(s, o, 'outline', 'disc')[0]
  if (d) return [d[0]!, d[1]!, Math.max(4, d[2]!)]
  if (q) { const b = bounds(Array.from(q.pts)); return [b.cx, b.cy, (b.w + b.h) / 4] }
  const b = o.box; return [b.x + b.w / 2, b.y + b.h / 2, Math.max(4, Math.min(b.w, b.h) / 2)]
}

/** What was drawn on a disc: marks side by side are eyes, a line below them is a mouth, something between is a nose, rings are craters. */
export interface Visage { eyes: [number, number][]; mouth: Poly | null; nose: [number, number] | null; rings: CleanStroke[]; rest: CleanStroke[] }
export function visageOf(s: Stage, o: SceneObject, cx: number, cy: number, r: number): Visage {
  const mid = (q: CleanStroke): [number, number] => [q.box.x + q.box.w / 2, q.box.y + q.box.h / 2], big = (q: CleanStroke) => Math.max(q.box.w, q.box.h), P = o.parts, v: Visage = { eyes: [], mouth: null, nose: null, rings: [], rest: [] }
  let on = strokesOf(s, o).filter((q) => q.thin && !['ray', 'outline', 'disc'].includes(q.role) && Math.hypot(mid(q)[0] - cx, mid(q)[1] - cy) < r * 0.98 && big(q) < r * 1.7)
  if (!on.length) return v
  const take = (q: CleanStroke) => { on = on.filter((e) => e !== q) }
  const mouth = on.filter((q) => q.role === 'mouth' || (!['eye', 'nose', 'crater'].includes(q.role) && !q.closed && q.box.w > r * 0.16 && q.box.w > q.box.h * 0.9 && mid(q)[1] > cy - r * 0.05)).sort((a, z) => Number(z.role === 'mouth') - Number(a.role === 'mouth') || z.box.w - a.box.w)[0]
  if (mouth) { take(mouth); v.mouth = simplify(mouth.pts, 2); if (v.mouth[0]! > v.mouth[v.mouth.length - 2]!) v.mouth = flipped(v.mouth) }
  const roof = mouth ? mid(mouth)[1] - r * 0.12 : cy + r * 0.12, marks = on.filter((q) => q.role === 'eye' || (q.role !== 'crater' && q.role !== 'nose' && big(q) < r * 0.5 && mid(q)[1] < roof)).sort((a, z) => mid(a)[0] - mid(z)[0])
  // a pair at one height, or a single one above a mouth; several rings of all sizes are craters
  let pair: [CleanStroke, CleanStroke] | null = null
  for (const a of marks) for (const z of marks) { const [ax, ay] = mid(a), [zx, zy] = mid(z); if (zx - ax > r * 0.3 && Math.abs(zy - ay) < r * 0.22 && (!pair || zx - ax > mid(pair[1])[0] - mid(pair[0])[0]) && (mouth || a.role === 'eye' || marks.length === 2)) pair = [a, z] }
  if (pair) { v.eyes = pair.map(mid); pair.forEach(take) } else if (P.eyeL && P.eyeR) v.eyes = [[P.eyeL[0]!, P.eyeL[1]!], [P.eyeR[0]!, P.eyeR[1]!]]
  else if (mouth && marks.length) { v.eyes = [mid(marks[0]!)]; take(marks[0]!) }
  if (pair || mouth) { const nose = on.find((q) => q.role === 'nose' || (big(q) < r * 0.6 && mid(q)[1] < roof + r * 0.1 && (!pair || (mid(q)[0] > v.eyes[0]![0] && mid(q)[0] < v.eyes[1]![0])))); if (nose) { v.nose = [mid(nose)[0], nose.box.y + nose.box.h]; take(nose) } }
  // what lies on the eyes (pupils, lids) belongs to them
  on = on.filter((q) => !v.eyes.some(([x, y]) => Math.hypot(mid(q)[0] - x, mid(q)[1] - y) < r * 0.16))
  v.rings = on.filter((q) => q.closed && big(q) > 5); v.rest = on.filter((q) => !v.rings.includes(q))
  return v
}
/** A face on a sun or a moon: the disc is parted by a profile, light against dark, with one eye in each half and the mouth across both. */
function countenance(s: Stage, k: number, cx: number, cy: number, r: number, own: Poly, v: Visage, dark: RGB, under: RGB, w: number) {
  const e = s.lee, both = v.eyes.length === 2, x0 = both ? clamp((v.eyes[0]![0] + v.eyes[1]![0]) / 2, cx - r * 0.3, cx + r * 0.3) : cx, ye = v.eyes.length ? v.eyes.reduce((a, q) => a + q[1], 0) / v.eyes.length : cy - r * 0.18, mouth = v.mouth ?? curve([x0 - r * 0.24, cy + r * 0.44, x0, cy + r * 0.54, x0 + r * 0.26, cy + r * 0.42]), mb = bounds(mouth), ym = Math.max(mb.cy, ye + r * 0.3), yn = v.nose ? clamp(v.nose[1], ye + r * 0.12, ym - r * 0.08) : lerp(ye, ym, 0.58), gap = ym - yn
  const profile = curve([x0 - r * 0.02, cy - r * 1.1, x0 + e * r * 0.03, ye - r * 0.2, x0 - e * r * 0.02, ye + r * 0.04, x0 + e * r * 0.26, yn, x0 + e * r * 0.03, yn + gap * 0.18, x0 + e * r * 0.13, ym - gap * 0.22, x0 + e * r * 0.03, ym, x0 + e * r * 0.11, ym + gap * 0.26, x0, cy + r * 1.1], false, 5, new Set([3, 4])), halves = splitAlong(own, profile)
  if (halves) s.plane(centre(halves[0])[0] * e > centre(halves[1])[0] * e ? halves[0] : halves[1], dark, { under, dir: 1.2, key: key(k, 3), rough: 0.7 })
  s.ink(profile.filter((_, i) => { const y = profile[i | 1]!; return y > ye - r * 0.24 && y < ym - gap * 0.2 }), w * 0.8, { key: key(k, 4), taper: 0.5 })
  for (const [i, [x, y]] of (v.eyes.length ? v.eyes : ([[x0 - r * 0.4, cy - r * 0.18 - e * r * 0.04], [x0 + r * 0.4, cy - r * 0.18 + e * -r * 0.04]] as [number, number][])).entries()) gaze(s, key(k, 5 + i), x, y, r * (i ? 0.25 : 0.28), w)
  // lips in two reds that change at the profile
  const thick = clamp(r * 0.085, 2, 16), lips: Poly = [...beside(mouth, (q) => -thick * Math.sin(Math.PI * q) ** 0.8), ...flipped(beside(mouth, (q) => thick * 1.2 * Math.sin(Math.PI * q) ** 0.8))]
  s.plane(lips, s.c('#d8423f'), { key: key(k, 8), under: s.black, dir: 0.1, rough: 0.5 })
  for (const q of toward(lips, x0, ym, 0.05, 1, x0 + e * 9999, ym)) s.plane(q, s.c('#8c2b2a'), { key: key(k, 9), under: s.black, dir: 0.1, rough: 0.5 })
  s.ink(mouth, w * 0.8, { key: key(k, 10), taper: 0.5 })
}
/** One open eye, looking at us. */
function gaze(s: Stage, k: number, x: number, y: number, h: number, w: number) {
  if (s.gazes) { s.gazes.push({ x, y, w: h * 1.9, tilt: 0, k, round: false }); return }
  s.shape(leaf(x - h, y + h * 0.08, x + h, y, h * 1.15, 0.5, 6), s.cream, { key: k, under: s.black }, w * 0.65); s.line([x - 1, y, x + 1, y + 0.5], h * 0.72, s.black, { swell: 0, taper: 0, dry: 0, key: key(k, 1) })
}
/** Craters: rings with a dark side; loose lines on the disc stay lines. */
function craters(s: Stage, k: number, v: Visage, c: RGB, dark: RGB, w: number) {
  for (const [i, q] of v.rings.entries()) { const p = cutout(q, 0.03); if (!p) continue; const b = bounds(p); s.shape(p, c, { key: key(k, 40 + i), under: dark, rough: 0.8 }, w * 0.6); for (const z of toward(p, b.cx - s.lee * b.w * 0.12, b.cy, 0.3, 1, b.cx - s.lee * 999, b.cy)) s.plane(z, dark, { key: key(k, 60 + i), under: c, dir: 1.2, rough: 0.8 }) }
  for (const q of v.rest) s.line(simplify(q.pts, 1.6), w * 0.8, q.neutral ? null : shade(s.tint(q.color), -0.06), { key: key(k0(q), 5), taper: 0.3 })
}

export const sun: Recipe = (s, o, k) => {
  const [cx, cy, r] = discOf(s, o), w = weight(r * 2.4), all = strokesOf(s, o).filter((q) => q.thin && q.role !== 'disc'), corona = all.filter((q) => Math.max(q.box.w, q.box.h) > r * 2.05 && length(q.pts) > r * 7).map((q) => cutout(q, 0.008)).find((p) => p && inside(p, cx, cy) && size(p) > r * r * 3.4), rays = corona ? [] : all.filter((q) => q.role === 'ray' || (q.role !== 'outline' && !q.closed && Math.hypot(q.box.x + q.box.w / 2 - cx, q.box.y + q.box.h / 2 - cy) > r * 1.05)), own = playing(s, o, 'outline', 'disc').map((q) => cutout(q, 0.01)).find((p) => p && p !== corona && size(p) < r * r * 4.4) ?? oval(cx, cy, r), gold = paintOf(s, o, s.role('sun'), 'outline', 'disc'), st = s.steps(gold), hot = s.role('sunGlow')
  // rays: darts, long and short, in two colours; the visitor's own when they drew them
  const n = rays.length || (corona ? 0 : s.scene.imagination > 0.25 ? 13 : 0)
  if (corona) {
    // a disc inside one jagged line: each point is a flame, lit on one side
    echo(s, corona, key(k, 62), 0.7, s.c('#c9552f')); s.plane(corona, hot, { key: key(k, 63), under: s.black, dir: 0.6, rough: 0.6 })
    for (let i = 0, m = corona.length; i < m; i += 2) { const x = corona[i]!, y = corona[i + 1]!, a = Math.hypot(x - cx, y - cy), px = corona[(i + m - 2) % m]!, py = corona[(i + m - 1) % m]!, qx = corona[(i + 2) % m]!, qy = corona[(i + 3) % m]!; if (a > Math.hypot(px - cx, py - cy) && a >= Math.hypot(qx - cx, qy - cy)) s.plane([cx, cy, x, y, qx, qy], i & 2 ? gold : st.light, { key: key(k, 64, i), under: hot, dir: Math.atan2(y - cy, x - cx), rough: 0.65 }) }
    s.contour(corona, w * 0.85, key(k, 65), { gaps: 0.05 })
  }
  for (let i = 0; i < n; i++) {
    const q = rays[i], j = key(k, 10, i)
    let a = (i / n) * TAU + between(k, 9, 0, 1) + (chance(j, 1) - 0.5) * 0.12, r0 = r * 1.16, r1 = r * between(j, 2, 1.45, 1.8)
    if (q) { const p = q.pts, m = p.length, d0 = Math.hypot(p[0]! - cx, p[1]! - cy), d1 = Math.hypot(p[m - 2]! - cx, p[m - 1]! - cy), [fx, fy] = d0 > d1 ? [p[0]!, p[1]!] : [p[m - 2]!, p[m - 1]!]; a = Math.atan2(fy - cy, fx - cx); r0 = Math.min(d0, d1) * 0.94; r1 = Math.max(d0, d1) * 1.04 }
    const half = clamp(r * 0.15, 3, 20), c = Math.cos(a), v = Math.sin(a), dart: Poly = i & 1 ? [cx + c * r0 - v * half, cy + v * r0 + c * half, cx + c * r1, cy + v * r1, cx + c * r0 + v * half, cy + v * r0 - c * half] : [cx + c * r0 - v * half * 0.5, cy + v * r0 + c * half * 0.5, cx + c * (r0 + r1) / 2 - v * half, cy + v * (r0 + r1) / 2 + c * half, cx + c * r1, cy + v * r1, cx + c * (r0 + r1) / 2 + v * half, cy + v * (r0 + r1) / 2 - c * half, cx + c * r0 + v * half * 0.5, cy + v * r0 - c * half * 0.5]
    s.shape(dart, i & 1 ? hot : gold, { key: j, under: s.black, dir: a, rough: 0.6 }, w * 0.7)
  }
  if (r > 30) echo(s, own, key(k, 60), 0.8, s.c(chance(k, 61) < 0.5 ? '#c9552f' : '#1f2f66'))
  s.plane(own, gold, { under: hot, dir: 0.7, key: key(k, 1), rough: 0.6 })
  const lean = between(k, 2, -0.35, 0.35), v = visageOf(s, o, cx, cy, r), drawn = v.eyes.length > 0 || !!v.mouth
  // a big sun has a face, his ceramics are full of them; a small one only when the visitor gave it one
  if (r > (drawn ? 22 : 62) && s.scene.imagination > 0.35) countenance(s, k, cx, cy, r, own, v, o.tint ? st.dark : s.c('#e08a30'), gold, w)
  else {
    const halves = splitAlong(own, [cx - Math.sin(lean) * r * 2, cy - Math.cos(lean) * r * 2, cx + Math.sin(lean) * r * 2, cy + Math.cos(lean) * r * 2])
    if (halves) { const dark = centre(halves[0])[0] * s.lee > centre(halves[1])[0] * s.lee ? halves[0] : halves[1]; s.plane(dark, o.tint ? st.dark : s.c('#e08a30'), { under: gold, dir: 1.2, key: key(k, 3), rough: 0.7 }) }
  }
  craters(s, k, v, st.light, st.dark, w)
  s.contour(own, w * 1.1, key(k, 9))
}

/** The lit part of a moon as it was drawn: one closed line, or what lies between two arcs. */
export const litMoon = (s: Stage, o: SceneObject): Poly | null => { const list = playing(s, o, 'outline', 'disc').filter((q) => q.thin); return (list.some((q) => q.closed) ? null : joined(list, 0.4, 0.012)) ?? list.sort((a, z) => Number(z.closed) - Number(a.closed)).map((e) => cutout(e, 0.01)).find(Boolean) ?? null }
export const moon: Recipe = (s, o, k) => {
  const [cx, cy, r] = discOf(s, o), w = weight(r * 2.2), q = litMoon(s, o) ?? shapeOf(s, o), pale = paintOf(s, o, s.role('moon'), 'outline'), b = bounds(q), fat = size(q) / (Math.PI * r * r), v = visageOf(s, o, cx, cy, r), violet = s.c('#c9b3e0')
  // the dark of the moon: a disc of deeper blue behind the lit part
  if (r > 14 && fat < 0.75) s.plane(oval(cx, cy, r * 1.12), s.c('#6f86b8'), { under: s.c('#1c2b66'), dir: 0.8, key: key(k, 1), rough: 0.9 })
  else if (r > 14) s.plane(oval(cx + r * 0.1, cy + r * 0.05, r * 1.42), s.c('#6f86b8'), { under: s.c('#1c2b66'), dir: 0.8, key: key(k, 1), rough: 0.9 })
  if (fat >= 0.75 && r > 22 && (v.eyes.length || v.mouth)) {
    // a face on the full moon: half of it lies in the blue
    s.plane(q, pale, { key: key(k, 2), under: violet, dir: 1.2, rough: 0.6 })
    countenance(s, k, cx, cy, r, q, v, s.c('#8fa3d6'), pale, w); craters(s, k, v, violet, s.c('#8f7fb8'), w); s.contour(q, w, key(k, 12))
    return
  }
  facet(s, q, pale, { k: key(k, 2), w, at: [cx + (b.cx - cx) * 0.4, lerp(cy, b.y1, 0.35)], lean: 1.25, dir: 1.2, steps: { light: s.cream, main: pale, dark: violet, partner: s.c('#ecbd36') } })
  craters(s, k, v, violet, s.c('#8f7fb8'), w)
  // a crescent looks at you: with the eye it was given, or else with one of mine
  if (fat < 0.75 && (r > 30 || v.eyes.length)) { const [mx, my] = centre(q), d = Math.sign(cx - mx) || 1; if (v.eyes.length) for (const [i, e] of v.eyes.entries()) gaze(s, key(k, 5 + i), e[0], e[1], r * 0.15, w); else gaze(s, key(k, 5), mx + d * r * 0.1, my - r * 0.11, r * 0.16, w) }
  if (v.mouth) { const t = clamp(r * 0.05, 1.6, 9); s.plane([...beside(v.mouth, (u) => -t * Math.sin(Math.PI * u)), ...flipped(beside(v.mouth, (u) => t * 1.3 * Math.sin(Math.PI * u)))], s.c('#d8423f'), { key: key(k, 8), under: s.black }); s.ink(v.mouth, w * 0.8, { key: key(k, 10), taper: 0.5 }) }
}

export const star: Recipe = (s, o, k) => {
  const d = o.parts.disc, b = o.box, cx = d?.[0] ?? b.x + b.w / 2, cy = d?.[1] ?? b.y + b.h / 2, r = Math.max(5, (d?.[2] ?? Math.min(b.w, b.h) / 2) * 1.15), c = paintOf(s, o, s.role('star')), st = s.steps(c), n = 5, t = between(k, 1, -0.2, 0.2) - Math.PI / 2, w = Math.max(1.8, weight(r) * 0.75)
  const P = (i: number, q: number): [number, number] => [cx + Math.cos(t + (i / (n * 2)) * TAU) * r * q, cy + Math.sin(t + (i / (n * 2)) * TAU) * r * q], p: Poly = []
  for (let i = 0; i < n * 2; i++) p.push(...P(i, i & 1 ? 0.42 : between(k, 2 + i, 0.92, 1.12)))
  if (r > 11 && s.night > 0.4 && !s.gazes) s.plane(turned(box(cx - r, cy - r, r * 2, r * 2), cx, cy, between(k, 20, 0.2, 1.2)), s.c('#28396f'), { under: s.c('#1c2b66'), key: key(k, 21), rough: 0.9 })
  s.plane(p, c, { under: st.dark, key: key(k, 22), dir: 0.8, rough: 0.5 })
  // cut like a paper star: one side of every point is folded away from the light
  if (r > 9) for (let i = 0; i < n * 2; i += 2) s.plane([cx, cy, ...P(i, between(k, 2 + i, 0.92, 1.12)), ...P(i + (s.lee > 0 ? 1 : 2 * n - 1), 0.42)], s.night > 0.4 ? s.c('#e08a30') : st.dark, { under: c, key: key(k, 30 + i), dir: t + i, rough: 0.6 })
  s.contour(p, w, key(k, 40))
}

export const cloud: Recipe = (s, o, k) => {
  const one = strokesOf(s, o).filter((q) => q.thin), raw = (one.length === 1 && billow(one[0]!)) || shapeOf(s, o), b = bounds(raw), p = b.w > 90 ? chorded(raw, k, 0.35, 0.05) : raw, w = weight(b.w * 0.8), c = paintOf(s, o, s.role('cloud')), white = lum(c) > 0.7
  const all = s.plane(p, c, { under: s.c('#8fbada'), dir: 0.3, key: key(k, 1), rough: 0.9 })
  for (const q of toward(p, b.cx, lerp(b.cy, b.y1, between(k, 2, 0.0, 0.35)), 1, between(k, 3, -0.3, 0.3), b.cx, b.y1 + 999)) { const z = s.plane(q, white ? s.c('#9d9fb8') : s.steps(c).dark, { under: c, dir: 0.1, key: key(k, 4), rough: 0.8 }); if (b.w > 120) s.stripes(z, 0.05, b.h * 0.11, w * 0.5, chance(k, 5) < 0.5 ? s.c('#3a72c0') : null, { late: 0.35, dry: 0.45 }) }
  for (const q of toward(p, b.cx + s.lee * b.w * 0.22, b.cy, 0.35 * s.lee, 1, b.cx + s.lee * 999, b.cy)) s.plane(q, white ? s.c('#cfc1e6') : s.steps(c).light, { under: c, dir: 1.2, key: key(k, 6), rough: 0.85 })
  s.contour(p, w, key(k, 7), { lo: all })
  loose(s, o, w * 0.75, 'outline')
}
const lum = (c: RGB) => c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11

export const bird: Recipe = (s, o, k) => {
  const b = o.box, S = b.w, w = Math.max(3, weight(S * 1.4)), closed = o.outline && size(shapeOf(s, o)) > 200
  if (closed) { const p = chords(shapeOf(s, o), 0.02), c = paintOf(s, o, s.cream), f = facet(s, p, c, { k, w, third: true }); if (S > 70) { s.stripes(f[1]!, 0.5, b.h * 0.12, w * 0.5, null, { late: 0.3 }); const e = b.x + b.w * (chance(k, 5) < 0.5 ? 0.82 : 0.18); s.line([e, b.y + b.h * 0.26, e + 1, b.y + b.h * 0.26], S * 0.05, s.black, { taper: 0, swell: 0 }) } return loose(s, o, w * 0.6, 'outline') }
  for (const [i, q] of strokesOf(s, o).entries()) {
    const p = simplify(q.pts, Math.max(2, q.box.h * 0.12))
    if (p.length < 6) { s.ink(p, w, { key: key(k, i) }); continue }
    // two wings meeting at the lowest point between the tips, cream above and black below
    const smoothLine = curve(p, false, 5), wing = [...smoothLine, ...flipped(beside(smoothLine, (t) => (p[0]! < p[p.length - 2]! ? 1 : -1) * S * 0.1 * Math.sin(Math.PI * t)))]
    if (S > 30) s.shape(wing, i & 1 ? s.c('#8fbada') : s.cream, { key: key(k, i), under: s.black, rough: 0.5 }, 0)
    s.ink(smoothLine, w, { key: key(k, i, 1), taper: 0.75, swell: 0.3 })
  }
}

export const rainbow: Recipe = (s, o, k) => {
  const a = o.parts.arc, b = o.box, S = Math.max(b.w, b.h), bands = strokesOf(s, o).filter((q) => q.thin && q.box.w > b.w * 0.12), w = weight(b.w * 0.5)
  const [cx, cy, R, r] = a && a.length >= 6 ? a as [number, number, number, number] : [b.x + b.w / 2, b.y + b.h, b.w / 2, b.w * 0.3]
  // every line they drew is the edge between two colours; the outermost comes first
  const N = 25, even = (p: Poly): Poly => { const q = p[0]! > p[p.length - 2]! ? flipped(p) : p; return evenly(q, N - 1) }
  const long = bands.filter((q) => q.box.w > b.w * 0.55).map((q) => Array.from(q.pts)), bits = bands.filter((q) => q.box.w <= b.w * 0.55)
  // a short piece runs on from the end it touches; two whole bands that meet at the foot stay two
  for (const q of bits) {
    const p = q.pts, n = p.length
    let best = S * 0.07, at = -1, how = 0
    for (const [i, l] of long.entries()) { const m = l.length, d = [Math.hypot(l[m - 2]! - p[0]!, l[m - 1]! - p[1]!), Math.hypot(l[m - 2]! - p[n - 2]!, l[m - 1]! - p[n - 1]!), Math.hypot(l[0]! - p[n - 2]!, l[1]! - p[n - 1]!), Math.hypot(l[0]! - p[0]!, l[1]! - p[1]!)]; d.forEach((v, h) => { if (v < best) { best = v; at = i; how = h } }) }
    if (at < 0) { if (q.box.w > b.w * 0.3) long.push(Array.from(p)) } else long[at] = how === 0 ? [...long[at]!, ...p] : how === 1 ? [...long[at]!, ...flipped(p)] : how === 2 ? [...p, ...long[at]!] : [...flipped(p), ...long[at]!]
  }
  const arcs = long.map((p) => even(simplify(p, 1.6))).sort((p, q) => bounds(q).w * bounds(q).h - bounds(p).w * bounds(p).h).slice(0, 8)
  if (!arcs.length) arcs.push(Array.from({ length: N * 2 }, (_, i) => { const t = Math.PI * ((i >> 1) / (N - 1)) - Math.PI; return i & 1 ? cy + Math.sin(t) * R : cx + Math.cos(t) * R }))
  if (arcs.length === 1) arcs.push(scaled(arcs[0]!, cx, Math.max(cy, bounds(arcs[0]!).y1), clamp(r / Math.max(1, R), 0.45, 0.72)))
  const L = arcs.length, per = Math.max(1, Math.round(5 / (L - 1))), n = (L - 1) * per, own = bands.filter((q) => !q.neutral), paint = own.length > 1 ? own.map((q) => s.tint(q.color)) : ['#d8423f', '#df7a32', '#ecbd36', '#3f8c5c', '#3a72c0', '#8d75bd'].map((h) => s.c(h))
  const line = (u: number): Poly => { const i = Math.min(L - 2, Math.floor(u)), p = arcs[i]!, q = arcs[i + 1]!, t = u - i; return p.map((v, j) => lerp(v, q[j]!, t)) }, edges = Array.from({ length: n + 1 }, (_, i) => line(i / per))
  // along its way each colour turns twice: light, itself, dark
  const cuts = [0, Math.round(N * between(k, 1, 0.24, 0.4)), Math.round(N * between(k, 2, 0.58, 0.76)), N - 1]
  for (let i = 0; i < n; i++) for (let q = 0; q < 3; q++) {
    const p = [...edges[i]!.slice(cuts[q]! * 2, cuts[q + 1]! * 2 + 2), ...flipped(edges[i + 1]!.slice(cuts[q]! * 2, cuts[q + 1]! * 2 + 2))], c = paint[(i + (q === 1 ? 0 : between(k, 3, 0, 1) < 0.5 ? 0 : 1)) % paint.length]!
    s.shape(p, q === 1 ? c : q ? s.steps(c).dark : s.steps(c).light, { key: key(k, q, i), under: s.cream, dir: 0.4 + q * 0.6, rough: 0.65 }, 0)
  }
  for (let i = 0; i <= n; i++) s.ink(edges[i]!, w * (i % per ? 0.5 : 1), { key: key(k, 40 + i), swell: 0.4, dry: 0.15, taper: 0.1 })
}

/** Rain may be blue or grey and take any of his rain colours; whatever was drawn in yellow or red keeps it. */
const cold = (c: RGB) => c[2] >= Math.max(c[0], c[1]) - 0.04
export const rain: Recipe = (s, o, k) => {
  for (const [i, q] of strokesOf(s, o).entries()) if (q.role !== 'cloud') {
    const p = simplify(q.pts, 2), b = q.box
    // a drop is a drop, closed or not; only a long stroke is a ruled line
    if (!q.closed && b.w > 9 && b.h < b.w * 2.4 && b.h > 9) { const cx = b.x + b.w / 2, r = Math.min(b.w, b.h) / 2; facet(s, curve([cx + r * 0.2, b.y, cx + r * 0.72, b.y + b.h * 0.56, cx, b.y + b.h, cx - r * 0.72, b.y + b.h * 0.6], true, 4, new Set([0])), q.neutral || cold(q.color) ? s.c('#8fbada') : s.tint(q.color), { k: key(k, i), w: 2.8 }); continue }
    if (q.closed && b.w > 6) facet(s, cutout(q) ?? p, i & 1 ? s.c('#8fbada') : s.role('waterLight'), { k: key(k, i), w: 2.6 })
    else { s.line(p, clamp(q.size * 1.3, 5, 11), q.neutral || cold(q.color) ? (i % 3 === 1 ? s.cream : i % 3 ? s.c('#2f63b4') : s.black) : s.tint(q.color), { key: key(k, i), taper: 0.6, dry: 0.2 }) }
  }
  // the air behind it is ruled too
  if (s.scene.imagination > 0.5) { const f = o.parts.fall, a = f ? Math.atan2(f[1]!, f[0]!) : 1.35, b = o.box; for (let i = 0; i < 26; i++) { const x = b.x + b.w * (chance(key(k, i), 1) * 1.1 - 0.05), y = b.y + b.h * chance(key(k, i), 2), l = 30 + 40 * chance(key(k, i), 3); s.line([x, y, x + Math.cos(a) * l, y + Math.sin(a) * l], 2.6, chance(key(k, i), 4) < 0.5 ? s.cream : s.black, { key: key(k, 50 + i), taper: 0.6, dry: 0.4, alpha: 0.85 }) } }
  for (const q of playing(s, o, 'cloud')) { const p = billow(q) ?? cutout(q); if (p) facet(s, p, s.role('cloudShade'), { k: key(k, 90), w: weight(q.box.w), lean: 1.3 }) }
}

export const lightning: Recipe = (s, o, k) => {
  const own = o.outline ? chords(shapeOf(s, o), 0.02) : null, line = o.parts.bolt && o.parts.bolt.length >= 4 ? o.parts.bolt : (() => { const q = strokesOf(s, o).sort((a, b) => b.box.h - a.box.h)[0]; return q ? simplify(q.pts, 8) : [] })(), w = weight(o.box.h), c = paintOf(s, o, s.role('star'))
  if (line.length < 4 && !own) return
  const p = own && size(own) > 300 ? own : band(line, (t) => clamp(o.box.h * 0.12, 8, 34) * (1 - 0.85 * t))
  s.plane(moved(p, 9 * s.lee, 6), s.c('#1c2b66'), { key: key(k, 1), rough: 0.8 })
  facet(s, p, c, { k: key(k, 2), w, lean: 0.2, steps: { light: s.cream, main: c, dark: s.cream, partner: c } })
}

/* ------------------------------------------------------------------ on the water, on the table */

const skinOf = (p: Poly): Poly => hull(p)
/** What was drawn of a boat: hull, mast, sails, whatever flies from the masthead, whatever stands on deck. */
export function rigOf(s: Stage, o: SceneObject) {
  const b = o.box, hp = o.parts.hull, [hx, hy, hw, hh] = hp ? [hp[0]!, hp[1]!, hp[2]!, hp[3]!] : [b.x, b.y + b.h * 0.72, b.w, b.h * 0.28]
  const hull: Poly = playing(s, o, 'hull').map(keel).find(Boolean) ?? (o.outline && !hp ? toward(shapeOf(s, o), b.x, b.y + b.h * 0.62, 1, 0, b.x, b.y + 9999)[0] : null) ?? [hx, hy, hx + hw, hy, hx + hw * 0.84, hy + hh, hx + hw * 0.15, hy + hh]
  const m = o.parts.mast ?? [hx + hw / 2, b.y], mastX = m[0]!, topY = m[1]!, more = rows(m.slice(2), 2).filter(([x, y]) => x! > hx && x! < hx + hw * 1.05 && y! < hy - hh * 0.3 && Math.abs(x! - mastX) > hw * 0.12) as [number, number][],
    // where the mast meets the deck, however crooked the hull was drawn
    deck = clamp((crossings(hull, mastX, -999, 0, 1)[0] ?? hy + 999) - 999, hy, hy + hh), foot = deck - Math.min(hh * 0.2, 16), flags = playing(s, o, 'sail', 'flag').filter((q) => topY < hy - 20 && q.box.h < (deck - topY) * 0.34 && q.box.y < topY + (deck - topY) * 0.3), sails = playing(s, o, 'sail').filter((q) => !flags.includes(q)).map((q) => cutout(q, 0.03)).filter((q) => q) as Poly[], cabins = playing(s, o, 'cabin').filter((q) => q.thin), sailing = sails.length > 0 || (!cabins.length && !flags.length)
  // nothing drawn on the masts: each gets a sail as wide as there is room before the next one
  const masts: [number, number][] = [[mastX, topY], ...more].sort((p, q) => p[0] - q[0]) as [number, number][], set: Poly[] = sails.length ? sails : sailing && topY < hy - 20 && s.scene.imagination > 0.2 ? masts.map(([x, y], i) => { const room = Math.min(hw * 0.42, (masts[i + 1] ? masts[i + 1]![0] - x : hx + hw * 1.08 - x) * 0.9), wide = Math.max(room, hw * 0.13); return [x + 2, y + 8, x + wide, foot - Math.min(hh * 0.1, 8), x + 2, foot] }) : []
  return { hull, sails: set, masts, flags, cabins, sailing, mastX, topY, deck, foot, hx, hy, hw, hh }
}
/** A boat's side drawn as one bowed line from bow to keel: the stern is where it stopped, and goes up from there to the deck. */
function keel(q: CleanStroke): Poly | null {
  const p = cutout(q, 0.02), n = q.pts.length, ax = q.pts[0]!, ay = q.pts[1]!, zx = q.pts[n - 2]!, zy = q.pts[n - 1]!, rise = Math.abs(ay - zy)
  if (!p || q.closed || rise < q.box.h * 0.35 || q.box.w < q.box.h) return p
  const [lx, hx, top] = ay > zy ? [ax, zx, zy] : [zx, ax, ay]
  return [...simplify(q.pts, Math.max(2, q.box.w * 0.012)), lx + Math.sign(lx - hx) * q.box.w * 0.08, top + rise * 0.05]
}
export const boat: Recipe = (s, o, k) => {
  const { hull, sails: own, masts, flags, cabins, sailing, mastX, topY, deck, hx, hy, hw, hh } = rigOf(s, o), S = Math.max(o.box.w, o.box.h), w = weight(S), im = s.scene.imagination, white = s.role('sail'), red = paintOf(s, o, s.role('hull'), 'hull'), rs = s.steps(red), H = bounds(hull)
  // its double in the water, in broken bars
  if (im > 0.3) for (let i = 0; i < 4; i++) { const y = H.y1 + hh * (0.18 + i * 0.26), l = H.w * (0.42 - i * 0.07); s.line([H.cx - l + between(k, i, -8, 8), y, H.cx + between(k, 10 + i, -8, 8), y + 5, H.cx + l, y - 2], Math.max(4, hh * 0.13), i & 1 ? s.c('#1c2b66') : rs.dark, { key: key(k, 20 + i), dry: 0.35, taper: 0.5 }) }
  // sails: every one cut from masthead to foot, one half in light, one patched
  if (im > 0.4) echo(s, sailing ? [mastX, topY, hx + hw * 0.96, hy - hh * 0.2, hx + hw * 0.04, hy - hh * 0.2] : [...hull, ...cabins.flatMap((q) => Array.from(q.pts))], key(k, 60), 0.7)
  const only = own.length === 1 ? centre(own[0]!)[0] - mastX : 0
  if (own.length === 1 && im > 0.4 && S > 80) { const sb = bounds(own[0]!), e = -Math.sign(only || 1), jib: Poly = [mastX - e * 2, lerp(sb.y0, sb.y1, 0.14), mastX + e * hw * 0.34, sb.y1 - 2, mastX - e * 2, sb.y1 - sb.h * 0.03], f = facet(s, jib, s.c(choose(k, 1, ['#8fbada', '#e0ab9b', '#ecbd36'])), { k: key(k, 2), w, lean: -0.3 * e }); s.stripes(f[0]!, -1.1 * e, hw * 0.05, w * 0.6, null, { late: 0.2 }) }
  own.forEach((p, i) => {
    const c = playing(s, o, 'sail').some((q) => !q.neutral) ? paintOf(s, o, white, 'sail') : i ? s.c('#e0ab9b') : white, q = bounds(p), f = facet(s, p, c, { k: key(k, 3 + i), w, at: [lerp(q.cx, mastX, 0.35), q.cy], lean: Math.sign(q.cx - mastX) * 0.42, steps: { ...s.steps(c), dark: s.c('#9b93bf') }, third: true })
    if (S > 110) { s.stripes(f[1]!, Math.sign(q.cx - mastX) * 1.05, q.w * 0.12, w * 0.6, s.c('#2f63a8'), { late: 0.15 }); for (const z of within(p, [q.x0, q.y1 - q.h * 0.36, q.x1, q.y1 - q.h * 0.42, q.x1, q.y1 - q.h * 0.26, q.x0, q.y1 - q.h * 0.2])) s.plane(z, s.c('#c9552f'), { key: key(k, 6 + i), under: s.cream, dir: 0.1, rough: 0.6 }); s.ink(p, w, { closed: true, key: key(k, 8 + i) }) }
  })
  for (const [i, [x, y]] of masts.entries()) if (x !== mastX) s.ink([x, y - 6, x - 1.2, mid(y, deck), x, deck + 4], w * 1.15, { key: key(k, 70 + i), swell: 0.2 })
  if (topY < hy) { s.ink([mastX, topY - 6, mastX + 1.5, mid(topY, deck), mastX, deck + 4], w * 1.25, { key: key(k, 12), swell: 0.2 }); for (const [i, q] of flags.entries()) { const p = cutout(q, 0.02); if (p) facet(s, p, q.neutral ? s.c('#d8423f') : s.tint(q.color), { k: key(k, 40 + i), w: w * 0.8, lean: 0.3 }) } if (!flags.length && im > 0.4 && S > 80) { const e = -Math.sign(only || 1); s.shape([mastX, topY - 4, mastX + e * hw * 0.16, topY + 4, mastX, topY + hh * 0.26], s.c('#d8423f'), { key: key(k, 13), under: s.black }, w * 0.6) } }
  // the wheelhouse stands on the deck, with a lid on it and somebody's windows
  if (cabins.length) {
    const main = cabins.filter(shut).sort((p, q) => q.box.w * q.box.h - p.box.w * p.box.h)[0], raw = (main && cutout(main, 0.02)) ?? skinOf(cabins.flatMap((q) => Array.from(q.pts))), c = bounds(raw), p = raw.map((v, i) => (i & 1 && v > c.y1 - c.h * 0.25 ? Math.max(v, hy + hh * 0.12) : v)), paint = main && !main.neutral ? s.tint(main.color) : s.c(choose(k, 41, ['#ece9dd', '#ecbd36', '#8fbada'])), panes = cabins.filter((q) => q !== main && q.box.w < c.w * 0.8 && q.box.h < c.h * 0.8)
    facet(s, p, paint, { k: key(k, 42), w, lean: 0.05, dir: 1.5 })
    if (c.w > 26) { s.shape([c.x0 - c.w * 0.08, c.y0 - c.h * 0.05, c.x1 + c.w * 0.08, c.y0 - c.h * 0.08, c.x1 + c.w * 0.05, c.y0 + c.h * 0.12, c.x0 - c.w * 0.05, c.y0 + c.h * 0.13], rs.dark, { key: key(k, 43), under: s.black, dir: 0.05 }, w * 0.85); for (const [i, q] of (panes.length ? panes.map((q) => [q.box.x, q.box.y, q.box.w, q.box.h]) : [[c.x0 + c.w * 0.16, c.y0 + c.h * 0.32, c.w * 0.26, c.h * 0.32], [c.x0 + c.w * 0.58, c.y0 + c.h * 0.32, c.w * 0.26, c.h * 0.32]]).entries()) window(s, q, w * 0.75, key(k, 44, i), 0, i % 2 === 1) }
  }
  // hull: planks above, shadow below
  const f = facet(s, hull, red, { k: key(k, 14), w: w * 1.15, at: [H.cx, H.y0 + H.h * 0.52], lean: 1.5, dir: 0.05, steps: rs })
  for (const q of within(hull, [H.x0, H.y0 - 2, H.x1, H.y0 - 2, H.x1, H.y0 + H.h * 0.26, H.x0, H.y0 + H.h * 0.22])) { s.plane(q, s.cream, { key: key(k, 15), under: red, dir: 0.03, rough: 0.6 }); s.ink([H.x0 + H.w * 0.03, H.y0 + H.h * 0.25, H.x1 - H.w * 0.04, H.y0 + H.h * 0.28], w * 0.7, { lo: f[0], key: key(k, 16) }) }
  for (const q of toward(hull, H.cx - s.lee * H.w * 0.2, H.y1, 0.5 * s.lee, -1, H.cx - s.lee * 9999, H.cy)) if (S > 100) s.plane(q, rs.light, { key: key(k, 17), under: red, dir: 0.2, rough: 0.6 })
  s.ink(hull, w * 1.15, { closed: true, key: key(k, 18) })
  pieces(s, o, w * 0.7, 'hull', 'mast', 'sail', 'outline', 'cabin', 'flag')
}

export const vase: Recipe = (s, o, k) => { jar(s, shapeOf(s, o), paintOf(s, o, s.role('vase')), k); pieces(s, o, weight(Math.max(o.box.w, o.box.h)) * 0.6, 'outline') }
function jar(s: Stage, raw: Poly, c: RGB, k: number) {
  const p = chords(raw, 0.02), b = bounds(p), w = weight(Math.max(b.w, b.h)), st = s.steps(c)
  if (s.scene.mood !== 'abstract' && s.scene.imagination > 0.2) thrown(s, [b.cx, b.y1 - b.h * 0.08, b.cx + s.lee * b.w * 1.2, b.y1 - b.h * 0.02, b.cx + s.lee * b.w * 0.9, b.y1 + b.h * 0.08, b.cx - s.lee * b.w * 0.3, b.y1 + b.h * 0.05], k, s.c('#231f1c'))
  const f = facet(s, p, c, { k: key(k, 1), w: w * 1.15, at: [b.cx + s.lee * b.w * 0.04, b.cy], lean: 0.03, dir: 1.5, steps: { ...st, dark: apart(st.dark, c, 0.2) } })
  // a painted belt that does not agree across the fold
  const y0 = b.y0 + b.h * between(k, 2, 0.4, 0.5), y1 = y0 + b.h * 0.24, off = b.h * 0.05, ring = (e: number, c2: RGB, j: number) => { for (const q of within(p, [b.x0 - 5, y0 + off * e, b.x1 + 5, y0 + off * e, b.x1 + 5, y1 + off * e, b.x0 - 5, y1 + off * e])) for (const r of toward(q, b.cx + s.lee * b.w * 0.04, b.cy, Math.sin(0.03), -1, b.cx + e * 999, b.cy)) { const z = s.plane(r, c2, { key: key(k, j), under: c, dir: 0.05, rough: 0.6 }); if (b.w > 60) s.stripes(z, e > 0 ? 1.0 : 2.1, b.w * 0.11, w * 0.6, null, { late: 0.02 }) } }
  ring(-1, s.c('#ecbd36'), 5); ring(1, s.c('#c9552f'), 6)
  s.contour(p, w * 1.15, key(k, 7), { lo: f[0] })
  // the mouth, tipped up so that you see into it
  const mouth = oval(b.cx, b.y0 + b.h * 0.02, Math.max(6, topWidth(p, b.y0 + b.h * 0.06) / 2), Math.max(4, b.h * 0.075), between(k, 8, -0.08, 0.08)); s.shape(mouth, s.c('#1f1b18'), { key: key(k, 9), under: st.dark }, w * 0.9)
  if (b.w > 60) s.line(scaled(mouth, b.cx, b.y0 + b.h * 0.02, 0.98, 0.9), w * 0.6, st.light, { closed: true, key: key(k, 10), dry: 0.4 })
}

/** How wide the moulding of a picture frame is. */
export const moulding = (b: { w: number; h: number }) => clamp(Math.min(b.w, b.h) * 0.1, 7, 42)

/** An aeroplane, a fish of sheet metal: the far wing dark, the belly ruled, a row of windows, the propeller a pale disc of nothing. */
export const airplane: Recipe = (s, o, k) => {
  const b = o.box, P = o.parts, S = Math.max(b.w, b.h), w = weight(S), own = playing(s, o, 'outline', 'body').map((q) => cutout(q, 0.015)).filter((q): q is Poly => !!q).sort((p, q) => size(q) - size(p))[0]
  const nose = P.nose ?? [b.x + b.w * (s.lee > 0 ? 0 : 1), b.y + b.h * 0.5], tail = P.tail ?? [b.x + b.w * (s.lee > 0 ? 1 : 0), b.y + b.h * 0.5], e = Math.sign(nose[0]! - tail[0]!) || 1, L = Math.hypot(nose[0]! - tail[0]!, nose[1]! - tail[1]!) || S, hull_ = own && size(own) > L * L * 0.03 ? own : leaf(tail[0]!, tail[1]!, nose[0]!, nose[1]!, L * 0.2, 0.62, 9), B = bounds(hull_), a = Math.atan2(nose[1]! - tail[1]!, nose[0]! - tail[0]!), c = Math.cos(a), v = Math.sin(a), up = e, at = (t: number, h: number): [number, number] => [lerp(tail[0]!, nose[0]!, t) + v * h * up, lerp(tail[1]!, nose[1]!, t) - c * h * up]
  const main = o.tint ? s.tint(o.tint) : against(s, B.cx, B.cy, k, ['#ece9dd', '#8fbada', '#ecbd36', '#d8423f', '#7d8a93']), st = s.steps(main), loud = s.c(choose(k, 1, ['#d8423f', '#2f63b4', '#ecbd36', '#33705a'])), T = B.h
  const wings = playing(s, o, 'wing').map((q) => cutout(q, 0.03)).filter((q): q is Poly => !!q && size(q) > S * S * 0.004), high = wings.filter((q) => bounds(q).cy < B.cy), low = wings.filter((q) => bounds(q).cy >= B.cy)
  if (!wings.length) { high.push([...at(0.62, T * 0.3), ...at(0.44, T * 0.3), ...at(0.3, T * 1.5), ...at(0.42, T * 1.5)]); low.push([...at(0.66, -T * 0.1), ...at(0.4, -T * 0.12), ...at(0.2, -T * 1.5), ...at(0.36, -T * 1.5)]) }
  if (S > 60) echo(s, hull_, key(k, 2), 0.9)
  for (const [i, q] of high.entries()) { const z = s.shape(q, s.c('#1f1b18'), { key: key(k, 3 + i), under: st.dark, dir: 1.2, rough: 0.6 }, w * 0.9); if (S > 110) s.stripes(z, a + 1.1, S * 0.03, w * 0.6, s.cream, { late: 0.2 }) }
  // the fin and the little wing under it
  if (!playing(s, o, 'tail').length) s.shape([...at(0.2, T * 0.2), ...at(-0.02, T * 0.1), ...at(-0.07, T * 0.92), ...at(0.05, T * 0.95)], loud, { key: key(k, 8), under: s.black, dir: 1.3 }, w * 0.95)
  for (const [i, q] of playing(s, o, 'tail').entries()) { const p = cutout(q, 0.03); if (p) facet(s, p, loud, { k: key(k, 9 + i), w }) }
  s.plane(hull_, main, { key: key(k, 12), under: st.dark, dir: a, rough: 0.55 })
  for (const q of toward(hull_, ...at(0.5, -T * 0.05), c, v, ...at(0.5, -T * 9))) { const z = s.plane(q, st.dark, { key: key(k, 13), under: main, dir: a, rough: 0.6 }); if (S > 120) s.stripes(z, a, T * 0.16, w * 0.55, s.black, { late: 0.3, taper: 0.4 }) }
  for (const q of toward(hull_, ...at(0.86, 0), v, -c, ...at(3, 0))) s.plane(q, loud, { key: key(k, 14), under: s.black, dir: a + 1.3 })
  s.contour(hull_, w * 1.1, key(k, 15), { gaps: 0.05 })
  const drawn = strokesOf(s, o).filter((q) => (q.role === 'window' || q.role === '') && q.box.w < L * 0.3 && q.box.h < T && q.box.x > B.x0 && q.box.x + q.box.w < B.x1 && q.box.y > B.y0 - T * 0.2 && q.box.y + q.box.h < B.y1 + T * 0.2), ww = clamp(L * 0.055, 4, 30), wh = clamp(T * 0.3, 4, 34)
  const holes = drawn.length ? drawn.map((q) => [q.box.x + q.box.w / 2, q.box.y + q.box.h / 2, Math.max(ww, q.box.w * 0.8), Math.max(wh * 0.8, q.box.h * 0.8)]) : S > 50 ? [0.36, 0.5, 0.64].map((t) => [...at(t, T * 0.14), ww, wh]) : []
  for (const [i, q] of holes.entries()) { const [x, y, a1, h] = q as [number, number, number, number], z = s.shape([x - a1 / 2, y - h / 2, x + a1 / 2, y - h * 0.44, x + a1 * 0.46, y + h / 2, x - a1 * 0.5, y + h * 0.46], i & 1 ? s.c('#8fbada') : s.night > 0.4 ? s.role('windowLit') : s.c('#1c2b66'), { key: key(k, 20 + i), under: s.black }, w * 0.8); if (a1 > 14) for (const h1 of toward(z?.p ?? [], x, y, 0.6, 1, x + 99, y)) s.plane(h1, s.cream, { key: key(k, 30 + i), under: s.black }) }
  for (const [i, q] of low.entries()) { const f = facet(s, q, i ? st.light : loud, { k: key(k, 40 + i), w: w * 1.05, lean: 0.3 * e, third: false }); if (S > 110) s.stripes(f[0] ?? null, a + 1.0, S * 0.034, w * 0.65, s.black, { late: 0.15 }) }
  if (S > 70) { const [x, y] = at(1.01, 0); s.plane(oval(x + c * T * 0.12, y + v * T * 0.12, T * 0.14, T * 0.8, a), s.c('#b5aec9'), { key: key(k, 50), under: s.cream, rough: 0.9 }); s.ink([x + c * T * 0.12 - v * T * 0.72, y + v * T * 0.12 + c * T * 0.72, x + c * T * 0.12 + v * T * 0.72, y + v * T * 0.12 - c * T * 0.72], w * 1.3, { key: key(k, 51), taper: 0.5 }); s.shape(oval(x + c * T * 0.08, y + v * T * 0.08, T * 0.13), s.black, { key: key(k, 52) }, 0) }
}

/** Two wheels, one of them turned to look at us, three-cornered sails for a frame, a saddle and a pair of horns. */
export const bicycle: Recipe = (s, o, k) => {
  const P = o.parts, wheels = rows(P.wheels, 3).sort((a, z) => a[0]! - z[0]!), b = o.box, S = Math.max(b.w, b.h), w = weight(S), [l, r] = [wheels[0]!, wheels[1]!] as [number[], number[]], bars = P.bars, seat = P.saddle
  const e = bars ? (Math.abs(bars[0]! - r[0]!) <= Math.abs(bars[0]! - l[0]!) ? 1 : -1) : seat ? (Math.abs(seat[0]! - l[0]!) <= Math.abs(seat[0]! - r[0]!) ? 1 : -1) : s.lee, [R, F] = e > 0 ? [l, r] : [r, l], rad = Math.max(R[2]!, F[2]!), hub = (R[1]! + F[1]!) / 2, at = (t: number, up: number): [number, number] => [lerp(R[0]!, F[0]!, t), hub - rad * up]
  const crank = at(0.42, 0.02), sit = seat ? [seat[0]!, Math.min(seat[1]!, hub - rad * 1.1)] as [number, number] : at(0.26, 1.7), head = bars && Math.abs(bars[1]! - hub) > rad * 0.8 && Math.abs(bars[0]! - sit[0]) > rad ? [bars[0]!, bars[1]!] as [number, number] : at(0.84, 1.75), top = (p: [number, number], down: number): [number, number] => [lerp(p[0], p === sit ? crank[0] : F[0]!, down), lerp(p[1], p === sit ? crank[1] : F[1]!, down)]
  const set = choose(k, 1, [['#d8423f', '#ecbd36', '#2f63b4'], ['#2f63b4', '#ece9dd', '#d8423f'], ['#33705a', '#ecbd36', '#c9552f'], ['#8d75bd', '#e0ab9b', '#1c2b66']]).map((h) => s.c(h)) as [RGB, RGB, RGB], main = o.tint ? s.tint(o.tint) : set[0]
  if (s.scene.imagination > 0.3) thrown(s, [R[0]! - e * rad * 0.7, hub + rad * 0.94, F[0]! + e * rad * 1.1, hub + rad * 0.9, F[0]! + e * rad * 1.5, hub + rad * 1.16, R[0]! + e * rad * 0.2, hub + rad * 1.2], k)
  for (const [i, q] of [R, F].entries()) {
    const [x, y, r0] = q as [number, number, number], rx = i ? r0 * between(k, 2, 0.62, 0.8) : r0, j = key(k, 3 + i), tyre = oval(x, y, rx, r0, i ? 0.08 * e : 0), inner = oval(x, y, rx * 0.8, r0 * 0.82, i ? 0.08 * e : 0)
    s.plane(tyre, s.black, { key: j, under: s.c('#6b4a36') }); s.plane(inner, i ? s.c('#8fbada') : s.cream, { key: key(j, 1), under: s.black, rough: 0.6 })
    for (const h of toward(inner, x, y, 0.4 * e, 1, x + s.lee * 999, y)) s.plane(h, i ? s.cream : set[1], { key: key(j, 2), under: s.black, rough: 0.6 })
    if (r0 > 14) for (let n = 0; n < 5; n++) { const a = (n / 5) * Math.PI + between(j, 3, 0, 0.6), c = Math.cos(a) * rx * 0.8, v = Math.sin(a) * r0 * 0.82; s.ink([x - c, y - v, x + c, y + v], Math.max(1.4, w * 0.4), { key: key(j, 4 + n), taper: 0.1, dry: 0.3 }) }
    s.contour(tyre, w * 0.8, key(j, 10)); s.shape(oval(x, y, Math.max(3, r0 * 0.12)), set[2], { key: key(j, 11), under: s.black }, w * 0.5)
  }
  const back: Poly = [R[0]!, R[1]!, ...crank, ...top(sit, 0.22)], front: Poly = [...crank, ...top(sit, 0.2), ...top(head, 0.14), ...top(head, 0.36)]
  facet(s, back, set[1], { k: key(k, 20), w: w * 1.15, lean: 0.5 * e }); const f = facet(s, front, main, { k: key(k, 21), w: w * 1.25, lean: -0.3 * e, third: true }); if (S > 180) s.stripes(f[1] ?? null, 0.6, S * 0.035, w * 0.6, null, { late: 0.2 })
  s.ink([...head, F[0]!, F[1]!], w * 1.7, { key: key(k, 22), taper: 0.1 }); s.ink([...sit, ...crank], w * 1.2, { key: key(k, 23), taper: 0.1 })
  const h = rad * 0.5
  s.ink(curve([head[0] - e * h * 0.5, head[1] - h * 0.3, head[0] + e * h * 0.1, head[1] - h * 0.12, head[0] + e * h * 0.75, head[1] - h * 0.35, head[0] + e * h * 0.8, head[1] + h * 0.3]), w * 1.8, { key: key(k, 24), taper: 0.15 })
  s.shape([sit[0] - e * h * 0.75, sit[1] - h * 0.32, sit[0] + e * h * 0.7, sit[1] - h * 0.12, sit[0] + e * h * 0.1, sit[1] + h * 0.1, sit[0] - e * h * 0.62, sit[1] + h * 0.16], s.c('#4a2a1e'), { key: key(k, 25), under: s.black }, w)
  s.shape(oval(...crank, Math.max(4, rad * 0.2)), s.cream, { key: key(k, 26), under: s.black }, w * 0.8); s.ink([crank[0] - h * 0.34, crank[1] + h * 0.55, crank[0] + h * 0.34, crank[1] - h * 0.55], w, { key: key(k, 27) })
}

/** Cup, tumbler, goblet: the wall seen from the side, the mouth from above, because he knew both. */
export const cup: Recipe = (s, o, k) => {
  if (goblet(s, o, k)) return
  const P = o.parts, b = o.box, S = Math.max(b.w, b.h), w = weight(S), stem = P.stem, [x, y, W, H] = (P.body ?? [b.x, b.y, b.w, stem ? b.h * 0.5 : b.h]) as [number, number, number, number], cx = x + W / 2, im = s.scene.imagination
  const drawn = playing(s, o, 'bowl', 'outline', 'body').map((q) => cutout(q, 0.02)).filter((p): p is Poly => !!p && size(p) > W * H * 0.35).sort((p, q) => size(q) - size(p))[0]
  const bowl = drawn ?? (stem ? [x, y, ...curve([x, y, x + W * 0.05, y + H * 0.5, x + W * 0.38, y + H, x + W * 0.62, y + H, x + W * 0.95, y + H * 0.5, x + W, y], false, 4)] : [x, y, x + W, y, x + W * 0.9, y + H, x + W * 0.1, y + H]), q = bounds(bowl)
  const tint = o.tint ? s.tint(o.tint) : null, glass = !!stem || (!tint && W < H * 1.05 && chance(k, 1) < 0.6), c = glass ? s.c('#ccd8d8') : tint ?? s.c(choose(k, 2, ['#ece9dd', '#2f63b4', '#ecbd36', '#d8423f'])), st = s.steps(c), e = s.lee, dark = glass ? s.c(chance(k, 3) < 0.5 ? '#1f1b18' : '#1c2b66') : apart(st.dark, c, 0.2), fold = q.cx + e * q.w * between(k, 4, -0.04, 0.12)
  if (!glass && im > 0.3 && s.scene.mood === 'still' && W > 50) { const p = oval(cx, y + H - 2, W * 0.86, W * 0.15, between(k, 5, -0.05, 0.05)); s.shape(p, s.cream, { key: key(k, 6), under: s.black, dir: 0.1 }, w * 0.8); for (const h of toward(p, cx, y + H, 0.2, -1, cx + e * 999, y + H)) s.plane(h, s.c('#8fa6bd'), { key: key(k, 7), under: s.cream, dir: 0.1 }) }
  echo(s, bowl, key(k, 8), 0.8)
  if (stem) {
    const [x0, y0, x1, y1] = stem as [number, number, number, number], r = clamp(W * 0.045, 2.5, 9), foot = oval(x1, y1, W * 0.4, W * 0.1, between(k, 9, -0.06, 0.06))
    s.shape(foot, s.cream, { key: key(k, 10), under: s.black, dir: 0.1 }, w * 0.8); for (const h of toward(foot, x1, y1, 0.25, -1, x1 + e * 999, y1)) s.plane(h, dark, { key: key(k, 11), under: s.cream, dir: 0.1 })
    s.shape([x0 - r, y0 - 3, x0 + r, y0 - 3, x1 + r * 1.5, y1, x1 - r * 1.5, y1], dark, { key: key(k, 12), under: s.cream, dir: 1.5 }, w * 0.6); s.line([x0 - e * r * 0.4, y0, x1 - e * r * 0.6, y1 - r], r * 0.7, s.cream, { key: key(k, 13), taper: 0.3, dry: 0.2 })
  }
  for (const [i, h] of playing(s, o, 'handle').entries()) { const run = simplify(h.pts, 2); if (run.length > 5) { s.shape(band(run, () => clamp(S * 0.03, 3, 13)), i & 1 ? dark : c, { key: key(k, 14 + i), under: st.dark }, w * 0.8) } else s.ink(run, w, { key: key(k, 14 + i) }) }
  s.plane(bowl, c, { key: key(k, 20), under: st.dark, dir: 1.5, rough: 0.6 })
  const shade_ = toward(bowl, fold, q.cy, 0.05, -1, fold + e * 999, q.cy).map((h) => s.plane(h, dark, { key: key(k, 21), under: c, dir: 1.4, rough: 0.6 }))[0] ?? null
  if (glass) {
    // what is in it stands at two heights, one for each side
    const mark = strokesOf(s, o).find((e) => e.thin && !e.closed && e.box.w > W * 0.5 && e.box.h < W * 0.2 && e.box.y > y + H * 0.08 && e.box.y < y + H * 0.92), level = mark ? mark.box.y + mark.box.h / 2 : y + H * (stem ? between(k, 22, 0.3, 0.45) : between(k, 22, 0.4, 0.6)), wine = tint ?? (stem ? s.c('#c9372a') : s.c('#d9a544')), off = H * (mark ? 0.03 : 0.09)
    for (const [n, side] of [-e, e].entries()) for (const h of toward(bowl, cx, level + off * n, 1, 0.02 * side, cx, 9999)) for (const r of toward(h, fold, q.cy, 0.05, -1, fold + side * 999, q.cy)) s.plane(r, n ? s.steps(wine).dark : wine, { key: key(k, 23, n), under: c, dir: 0.1, rough: 0.55 })
  } else if (S > 70) for (const h of within(bowl, [q.x0 - 9, q.y0 + q.h * 0.44, q.x1 + 9, q.y0 + q.h * 0.38, q.x1 + 9, q.y0 + q.h * 0.66, q.x0 - 9, q.y0 + q.h * 0.7])) { const z = s.plane(h, s.cream, { key: key(k, 24), under: c, dir: 0.1, rough: 0.6 }); s.stripes(z, between(k, 25, 0.9, 1.9), W * 0.09, w * 0.6, s.black, { late: 0.1, taper: 0.3 }) }
  else if (shade_) s.stripes(shade_, 0.3, W * 0.12, w * 0.5, s.cream, { late: 0.2 })
  s.contour(bowl, w * 1.1, key(k, 26))
  // the mouth is tipped toward us, and its far half has slipped
  const ry = Math.min(W * 0.17, H * 0.26), lip = oval(cx, y + ry * 0.1, W * 0.5, ry, between(k, 27, -0.07, 0.07))
  s.shape(lip, glass ? s.cream : s.c('#33251f'), { key: key(k, 28), under: dark, dir: 0.1, rough: 0.5 }, w * 0.95)
  for (const h of toward(lip, fold, y, 0.2, -1, fold + e * 999, y)) s.plane(h, glass ? st.main : tint ? st.dark : s.c('#6b4a36'), { key: key(k, 29), under: s.cream, dir: 0.1 })
  if (S > 80) s.ink(curve([cx + e * W * 0.06, y - ry * 0.95, cx + e * W * 0.62, y - ry * 0.5, cx + e * W * 0.56, y + ry * 0.55]), w * 0.7, { key: key(k, 30), taper: 0.5 })
  steam(s, playing(s, o, 'steam').filter((g) => g.thin && g.box.y + g.box.h * 0.5 < y), key(k, 31), w)
  loose(s, o, w * 0.6, 'outline', 'bowl', 'body', 'stem', 'foot', 'handle', 'steam', '')
}
function topWidth(p: Poly, y: number): number { let a = Infinity, z = -Infinity; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) { const y0 = p[j + 1]!, y1 = p[i + 1]!; if (y0 > y === y1 > y) continue; const x = lerp(p[j]!, p[i]!, (y - y0) / (y1 - y0)); a = Math.min(a, x); z = Math.max(z, x) } return z > a ? z - a : 20 }

export { smooth, Skin, pointsOf }
