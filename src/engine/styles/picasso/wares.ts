/** Things people make and carry about: a balloon, an umbrella, a car, a candle. Each is cut along its own seams and shows one side more than it could. */
import type { RGB, SceneObject } from '../../types.ts'
import { type Poly, band, between, bounds, box, centre, chance, choose, clamp, crossings, curve, envelope, flipped, hull, key, leaf, lerp, moved, oval, resample, scaled, simplify, size, splitAlong, toward, turned, within } from './geom.ts'
import { against, cutout, echo, facet, playing, shapeOf, strokesOf, weight } from './cuts.ts'
import type { Stage } from './stage.ts'
import { type Recipe, loose, pieces } from './things.ts'

/**
 * The gores of a balloon, the panels of an umbrella: any outline cut along lines of longitude, `us` from its left edge
 * (-1) to its right (1), `turn` leaning the poles. Gives the panels from left to right and the seams between them.
 */
function gores(p: Poly, us: number[], turn = 0): { parts: Poly[]; seams: Poly[] } {
  const [cx, cy] = centre(p), q = turned(p, cx, cy, -turn), b = bounds(q), left: number[] = [], right: number[] = [], ys: number[] = [], n = 12
  for (let i = 0; i <= n; i++) { const y = lerp(b.y0, b.y1, clamp(i / n, 0.012, 0.988)), at = crossings(q, b.x0 - 9, y, 1, 0); if (at.length < 2) continue; ys.push(y); left.push(b.x0 - 9 + at[0]!); right.push(b.x0 - 9 + at[at.length - 1]!) }
  const parts: Poly[] = [], seams: Poly[] = [], back = (r: Poly) => turned(r, cx, cy, turn)
  let rest = q
  for (const u of us) {
    if (ys.length < 3) break
    const line = ys.flatMap((y, i) => { const m = (left[i]! + right[i]!) / 2; return [m + (right[i]! - m) * u, y] }), n1 = line.length, cut = splitAlong(rest, [line[0]!, b.y0 - 6, ...line, line[n1 - 2]!, b.y1 + 6])
    if (!cut) continue
    const [l, r] = centre(cut[0])[0] < centre(cut[1])[0] ? cut : [cut[1], cut[0]]
    parts.push(back(l)); seams.push(back(line)); rest = r
  }
  parts.push(back(rest))
  return { parts, seams }
}
/** Lines of longitude as they fall on something round that has been turned a little. */
const meridians = (k: number, n: number) => Array.from({ length: n - 1 }, (_, i) => Math.sin(((i + 1) / n - 0.5) * Math.PI + between(k, 1, -0.22, 0.22) + between(k, 2 + i, -0.05, 0.05))).filter((u) => Math.abs(u) < 0.93).sort((a, z) => a - z)

/** A balloon with a basket, its gores in turn loud and pale, one belt round the middle where every colour changes places. Without a basket it is a toy: one bright skin with a window in it. */
/** A bag drawn as a lying egg over long ropes hangs like a drum; what flies is a drop: round above, drawn together to a mouth over the basket. */
export function drop(p: Poly, basket: number[]): Poly {
  const b = bounds(p), [x, y, w] = basket as [number, number, number], room = y - b.y1, cx = lerp(b.cx, x + w / 2, 0.6), m = Math.min(w * 0.36, b.w * 0.2), low = b.y1 + room * 0.58
  if (b.h > b.w * 0.92 || room < b.w * 0.1 || Math.abs(x + w / 2 - b.cx) > b.w * 0.3) return p
  // (a little fuller than straight, as cloth is with air in it)
  const side = (e: number, t: number) => [lerp(b.cx + e * b.w * 0.5, cx + e * m, t) + e * b.w * 0.05 * Math.sin(t * Math.PI), lerp(b.cy, low, t)]
  return hull([...p, ...[0.3, 0.6, 0.85, 1].flatMap((t) => [...side(-1, t), ...side(1, t)])])
}
export const balloon: Recipe = (s, o, k) => {
  const b = o.box, S = Math.max(b.w, b.h), w = weight(S), e = s.lee, P = o.parts.basket, own = playing(s, o, 'outline').map((q) => cutout(q, 0.014)).filter((q): q is Poly => !!q).sort((p, q) => size(q) - size(p))[0] ?? shapeOf(s, o)
  const c = o.tint ? s.tint(o.tint) : against(s, b.x + b.w / 2, b.y + b.h * 0.35, k, ['#d8423f', '#2f63b4', '#ecbd36', '#ece9dd', '#33705a']), st = s.steps(c)
  // drawn in one line with its basket the bag stops short of it, to leave room for the ropes
  const joined = !!P && bounds(own).y1 > P[1]! + P[3]! * 0.6, neck = joined ? P[1]! - b.h * 0.07 : 0, bag = joined ? (toward(own, b.x, neck, 1, 0, b.x, -9999).sort((p, q) => size(q) - size(p))[0] ?? own) : P ? drop(own, P) : own, longer = bag !== own && !joined, B = bounds(bag)
  echo(s, bag, key(k, 90))
  if (!P) {
    facet(s, bag, c, { k, w: 0, third: S > 60, at: [B.cx + e * B.w * 0.12, B.cy] })
    if (S > 50) for (const h of toward(toward(scaled(bag, B.cx, B.cy, 0.72), B.cx - e * B.w * 0.16, B.cy, 0.3 * e, -1, B.cx - e * 999, B.cy)[0] ?? [], B.cx, B.cy, 1, 0, B.cx, -999)) s.plane(h, s.cream, { key: key(k, 1), under: st.light })
    s.contour(bag, w * 1.1, key(k, 2)); const [x, y] = [B.cx, B.y1], r = Math.max(4, S * 0.05)
    s.shape([x, y - r * 0.4, x + r, y + r, x - r, y + r * 0.9], st.dark, { key: key(k, 3), under: s.black }, w * 0.8)
    return pieces(s, o, w * 0.7, 'outline')
  }
  const n = S > 220 ? 7 : S > 90 ? 5 : 3, { parts, seams } = gores(bag, meridians(k, n)), loud = s.c(choose(k, 11, ['#ecbd36', '#1c2b66', '#d8423f', '#33705a'])), pale = o.tint ? s.cream : st.light
  const belt: Poly = [B.x0 - 9, B.y0 + B.h * between(k, 12, 0.4, 0.48), B.x1 + 9, B.y0 + B.h * between(k, 13, 0.36, 0.5), B.x1 + 9, B.y0 + B.h * between(k, 14, 0.58, 0.68), B.x0 - 9, B.y0 + B.h * between(k, 15, 0.62, 0.7)]
  parts.forEach((p, i) => {
    const far = e > 0 ? i / parts.length : 1 - (i + 1) / parts.length, odd = i & 1, own_: RGB = odd ? (far > 0.55 ? s.c('#b5aec9') : pale) : far > 0.5 ? st.dark : c, on = s.plane(p, own_, { key: key(k, 20 + i), under: odd ? c : st.dark, dir: 1.5 + (i / parts.length - 0.5) * 0.9, rough: 0.6 })
    if (S > 90) for (const q of within(p, belt)) { const z = s.plane(q, odd ? (far > 0.55 ? s.steps(loud).dark : loud) : far > 0.5 ? s.black : s.cream, { key: key(k, 40 + i), under: own_, dir: 0.1, rough: 0.6 }); if (S > 200 && i === (e > 0 ? 2 : parts.length - 3)) s.stripes(z, 1.2, S * 0.032, w * 0.7, null, { late: 0.1 }) }
    if (S > 200 && i === (e > 0 ? parts.length - 2 : 1)) s.stripes(on, 0.5 * e, S * 0.04, w * 0.6, odd ? null : s.cream, { late: 0.2 })
  })
  for (const [i, q] of seams.entries()) s.ink(q, w * (i & 1 ? 0.5 : 0.8), { key: key(k, 60 + i), taper: 0.35, dry: 0.3 })
  s.contour(bag, w * 1.15, key(k, 2), { gaps: 0.06 })
  // ropes to the four corners, and a basket that shows its side
  const [x, y, W, H] = P as [number, number, number, number], y0 = joined ? y + H * 0.12 : y, d = e * W * 0.2
  const mouth = crossings(bag, B.x0 - 9, B.y1 - B.h * 0.05, 1, 0), m0 = mouth.length > 1 ? B.x0 - 9 + mouth[0]! : B.cx - W / 2, m1 = mouth.length > 1 ? B.x0 - 9 + mouth[mouth.length - 1]! : B.cx + W / 2
  if (joined || longer || !playing(s, o, 'rope').length) for (const [i, [a, z]] of [[m0, x], [m1, x + W], [lerp(m0, m1, 0.4), x + W * 0.45]].entries()) s.ink([a!, B.y1 - B.h * 0.04, z!, y0 + 2], w * (i === 2 ? 0.5 : 0.75), { key: key(k, 70 + i), taper: 0.1 })
  pieces(s, o, w * 0.75, 'outline', 'basket', longer ? 'rope' : 'basket')
  const wicker = s.c('#a8703f'), front: Poly = [x, y0, x + W, y0 + H * 0.02, x + W * 0.92, y + H, x + W * 0.07, y + H * 0.98], X = e > 0 ? x + W : x
  if (S > 90) s.shape([X, y0, X + d, y0 - H * 0.1, X + d * 0.8, y + H * 0.86, X - e * W * 0.08, y + H], s.c('#4a2a1e'), { key: key(k, 80), under: s.black, dir: 1.4 }, w * 0.8)
  const f = s.shape(front, wicker, { key: key(k, 81), under: s.c('#4a2a1e'), dir: 0.1, rough: 0.7 }, w * 0.95)
  if (W > 34) s.checks(f, Math.max(8, W * 0.15), s.c('#d9b27a'), 0.03)
  s.plane([x - W * 0.04, y0 - H * 0.04, x + W * 1.04, y0 - H * 0.02, x + W * 1.02, y0 + H * 0.17, x - W * 0.02, y0 + H * 0.15], s.cream, { key: key(k, 82), under: wicker }); s.ink([x - W * 0.03, y0 + H * 0.16, x + W * 1.03, y0 + H * 0.18], w * 0.7, { key: key(k, 83) })
}

/** An umbrella seen from the side and from below at once: panels round a tip, the dark hollow under the rim, a stick with a hook. */
export const umbrella: Recipe = (s, o, k) => {
  const b = o.box, S = Math.max(b.w, b.h), w = weight(S), all = strokesOf(s, o).filter((q) => q.thin), e = s.lee, rowsN = 40
  // the roof ends at the last wide row, whatever is narrow below it is the stick, though both may be one line
  const { lo, hi } = envelope(all.length ? all : strokesOf(s, o), b.y, b.y + b.h, rowsN), wide = Array.from(lo, (l, i) => (hi[i]! >= l ? hi[i]! - l : 0)), most = wide.reduce((a, v) => Math.max(a, v), 0), Y = (i: number) => b.y + (b.h * i) / (rowsN - 1)
  let row = rowsN - 1; while (row > 2 && wide[row]! < most * 0.55) row--
  const rimY = Y(row), rough: Poly = []; for (let i = 0; i <= row; i++) if (wide[i]! > 0) rough.push(lo[i]!, Y(i)); for (let i = row; i >= 0; i--) if (wide[i]! > 0) rough.push(hi[i]!, Y(i))
  const drawn = all.filter((q) => q.box.w > most * 0.6).map((q) => cutout(q, 0.014)).filter((q): q is Poly => !!q).map((q) => (bounds(q).y1 > rimY + b.h * 0.08 ? (toward(q, b.x, rimY + b.h * 0.03, 1, 0, b.x, -9999).sort((p, r) => size(r) - size(p))[0] ?? q) : q)).sort((p, q) => size(q) - size(p))[0]
  const dome = drawn && size(drawn) > size(rough) * 0.6 ? drawn : rough.length >= 6 ? rough : shapeOf(s, o), D = bounds(dome)
  // the two tips of the rim say how it leans
  const tip = (side: number): [number, number] => { let x = 0, y = -Infinity; for (let i = 0; i < dome.length; i += 2) if ((side < 0 ? dome[i]! - D.x0 : D.x1 - dome[i]!) < D.w * 0.05 && dome[i + 1]! > y) { x = dome[i]!; y = dome[i + 1]! } return [x, y] }
  const [lx, ly] = tip(-1), [rx, ry] = tip(1), turn = clamp(Math.atan2(ry - ly, rx - lx), -0.6, 0.6), mx = (lx + rx) / 2, my = (ly + ry) / 2, a = Math.max(6, Math.hypot(rx - lx, ry - ly) / 2), out = (p: Poly) => { const c = Math.cos(turn), v = Math.sin(turn), q: Poly = new Array(p.length); for (let i = 0; i < p.length; i += 2) { q[i] = mx + p[i]! * c - p[i + 1]! * v; q[i + 1] = my + p[i]! * v + p[i + 1]! * c } return q }
  const flat = moved(turned(dome, mx, my, -turn), -mx, -my), F = bounds(flat), roof = (x: number) => { const at = crossings(flat, x, F.y0 - 9, 0, 1); return at.length ? Math.min(-2, F.y0 - 9 + at[0]!) : -2 }
  let ax = 0; for (const t of [-0.3, -0.2, -0.1, 0.1, 0.2, 0.3]) if (roof(t * a) < roof(ax) - a * 0.02) ax = t * a
  const ay = Math.min(roof(ax), -a * 0.3), low = clamp(Math.max(F.y1, a * 0.2), a * 0.14, a * 0.42)
  const c = o.tint ? s.tint(o.tint) : against(s, D.cx, D.cy, k, ['#d8423f', '#2f63b4', '#ecbd36', '#33705a', '#1f1b18']), st = s.steps(c), pale = o.tint ? st.partner : s.cream
  echo(s, dome, key(k, 90), 0.8)
  // the hollow under it, with its ribs, though the roof is seen from above
  const lens: Poly = []; for (let i = 0; i <= 12; i++) { const t = (i / 12) * Math.PI; lens.push(-Math.cos(t) * a * 0.985, Math.sin(t) * low) }; lens.push(a * 0.4, -a * 0.12, -a * 0.4, -a * 0.12)
  if (S > 44) { const z = s.plane(out(lens), s.black, { key: key(k, 1), under: st.dark, dir: turn, rough: 0.5 }); if (S > 90) for (let i = 1; i < 6; i++) { const t = (i / 6) * Math.PI + between(k, 60 + i, -0.08, 0.08); s.line(out([ax * 0.3, low * 0.1, -Math.cos(t) * a * 0.94, Math.sin(t) * low * 0.9]), w * 0.55, s.c('#b9b3a6'), { on: z, key: key(k, 61 + i), taper: 0.3, dry: 0.3 }) } }
  /* the stick: down from the rim along the ink, and always a crook to carry it by */
  const r = clamp(S * 0.014, 1.8, 7), shaft: Poly = []
  for (let i = row + 1; i < rowsN; i += 2) if (wide[i]! > 0 && wide[i]! < most * 0.2) shaft.push((lo[i]! + hi[i]!) / 2, Y(i))
  const long = all.filter((q) => q.box.y + q.box.h > rimY + (b.y + b.h - rimY) * 0.6).sort((p, q) => q.box.y + q.box.h - p.box.y - p.box.h)[0]
  let hook: Poly = []
  if (long && !long.closed) {
    // the end of the line that turns up again is the crook they drew
    const p = simplify(long.pts, 1.4); let at = 1; for (let i = 1; i < p.length; i += 2) if (p[i]! > p[at]!) at = i
    const tail = p.slice(at - 1), head = p.slice(0, at + 1), up = (q: Poly) => q.reduce((m, v, i) => (i & 1 ? Math.min(m, v) : m), 1e9), end = p[1]! < p[p.length - 1]! ? tail : flipped(head)
    if (end.length >= 4 && p[at]! - up(end) > b.h * 0.012 && p[at]! - up(end) < (p[at]! - rimY) * 0.7) hook = end
  }
  const axis = Math.max(-0.5, Math.min(0.5, turn)), fromX = out([ax * 0.4, 0]), bottom = Math.max(b.y + b.h, rimY + a * 0.7), foot: [number, number] = shaft.length >= 4 ? [shaft[shaft.length - 2]!, shaft[shaft.length - 1]!] : [fromX[0]! - Math.sin(axis) * a * 1.1, bottom]
  if (hook.length) { while (shaft.length > 4 && shaft[shaft.length - 1]! > hook[1]! - b.h * 0.05) shaft.length -= 2 } else { const R = clamp(a * 0.13, 4, 30), d = -e, [x, y] = foot; for (let i = 0; i <= 6; i++) { const t = (i / 6) * Math.PI * 1.08; hook.push(x + d * R * (1 - Math.cos(t)), y + R * Math.sin(t)) } if (shaft.length < 4) shaft.push(foot[0], foot[1]) }
  // a stick is straight, however the hand shook; a crook is large enough for a hand
  const [ex, ey] = [shaft[shaft.length - 2]!, shaft[shaft.length - 1]!], hb = bounds(hook), grip = clamp((a * 0.24) / Math.max(1, hb.w, hb.h), 1, 5), way: Poly = []
  for (let i = 0; i < shaft.length; i += 2) { const t = clamp((shaft[i + 1]! - fromX[1]!) / Math.max(1, ey - fromX[1]!)); way.push(lerp(lerp(fromX[0]!, ex, t), shaft[i]!, 0.3), shaft[i + 1]!) }
  hook = scaled(hook, hook[0]!, hb.y1, grip)
  const rod = resample(curve([fromX[0]!, fromX[1]!, ...simplify(way, 3)], false, 3), Math.max(4, S * 0.03)), crook = curve([...rod.slice(-2), ...hook], false, 3)
  if (S > 70) {
    s.shape(band(rod, () => r * 2), s.c('#6b4a36'), { key: key(k, 2), under: s.black, dir: turn + 1.5 }, w * 0.75); s.line(moved(rod, -e * r * 0.4, 0), r * 0.8, s.cream, { key: key(k, 3), taper: 0.3, dry: 0.3 })
    s.shape(band(crook, () => r * 2.7), s.c(choose(k, 4, ['#ecbd36', '#d8423f', '#2f63b4'])), { key: key(k, 5), under: s.black }, w * 0.85)
  } else { s.ink(rod, w * 1.15, { key: key(k, 2), taper: 0 }); s.ink(crook, w * 1.3, { key: key(k, 5), taper: 0.1 }) }
  /* the panels: from the top to their two points on the rim, the cloth sagging between them */
  const n = S > 200 ? 6 : S > 70 ? 5 : 3, X = Array.from({ length: n + 1 }, (_, i) => (i === 0 ? -a : i === n ? a : -Math.cos((i / n) * Math.PI + between(k, 11, -0.16, 0.16)) * a)), sag = (x: number) => low * 0.42 * Math.sqrt(Math.max(0, 1 - (x / a) ** 2)), busy = Math.floor(chance(k, 6) * n)
  const seam = (i: number): Poly => { const q: Poly = []; for (let j = 0; j <= 8; j++) { const t = (j / 8) * Math.PI * 0.5, x = lerp(ax, X[i]!, Math.sin(t)), y = lerp(sag(X[i]!), ay, Math.cos(t)); q.push(x, i === 0 || i === n ? (j === 8 ? 0 : Math.min(roof(x), y * 0.6)) : Math.max(y, roof(x) * 0.985)) } return q }, seams = X.map((_, i) => seam(i))
  const hem = (i: number): Poly => { const q: Poly = [], x0 = X[i]!, x1 = X[i + 1]!, h = Math.min((x1 - x0) * 0.2, a * 0.13); for (let j = 1; j < 6; j++) { const u = j / 6; q.push(lerp(x0, x1, u), lerp(sag(x0), sag(x1), u) - h * Math.sin(Math.PI * u)) } return q }
  const outline: Poly = [...flipped(seams[0]!).slice(0, -2), ...seams[n]!]
  for (let i = 0; i < n; i++) {
    const p = out([...seams[i]!, ...hem(i), ...flipped(seams[i + 1]!)]), far = e > 0 ? (i + 0.5) / n : 1 - (i + 0.5) / n, odd = i & 1, z = s.plane(p, odd ? (far > 0.6 ? s.steps(pale).dark : pale) : far > 0.55 ? st.dark : far < 0.25 ? st.light : c, { key: key(k, 20 + i), under: st.dark, dir: turn + 1.5 + (0.5 - i / n) * 1.1, rough: 0.6 })
    if (S > 150 && i === busy) { if (chance(k, 7) < 0.5) s.dots(z, S * 0.07, S * 0.012 + 1.5, null); else s.stripes(z, turn + 0.2, S * 0.045, w * 0.6, null, { late: 0.15 }) }
  }
  for (let i = 1; i < n; i++) s.ink(out(seams[i]!), w * 0.8, { key: key(k, 40 + i), taper: 0.2 })
  for (let i = 0; i < n; i++) s.ink(out([X[i]!, i ? sag(X[i]!) : 0, ...hem(i), X[i + 1]!, i + 1 < n ? sag(X[i + 1]!) : 0]), w * 0.95, { key: key(k, 50 + i), taper: 0.1 })
  s.ink(out(outline), w * 1.2, { key: key(k, 8), taper: 0.05 })
  // the points of the ribs stand out beyond the cloth, and the spike on top
  if (S > 90) for (let i = 0; i <= n; i++) { const y = i && i < n ? sag(X[i]!) : 0; s.ink(out([X[i]!, y, X[i]! * 1.03, y + a * 0.055]), w * 0.9, { key: key(k, 70 + i), taper: 0.2 }) }
  s.ink(out([ax, ay + 2, ax, ay - a * 0.14]), w * 1.4, { key: key(k, 9), taper: 0.3 })
  // whatever lies neither on the roof nor along the stick
  for (const q of all) if (q !== long && (q.box.x > D.x1 + a * 0.1 || q.box.x + q.box.w < D.x0 - a * 0.1)) s.line(simplify(q.pts, 1.6), w * 0.8, q.neutral ? null : s.tint(q.color), { key: key(q.raw[0]!, q.raw[1]!), taper: 0.25 })
}

/** Wheels as they were drawn: rings and half rings low on the thing. A car that got only one gets its fellow. */
function wheelsOf(s: Stage, o: SceneObject, B: ReturnType<typeof bounds>): number[][] {
  const b = o.box, P = o.parts.wheels, out: number[][] = [], put = (x: number, y: number, r: number) => { const q = out.find((v) => Math.hypot(v[0]! - x, v[1]! - y) < Math.max(v[2]!, r) * 1.1); if (!q) out.push([x, y, r]); else if (r > q[2]!) { q[0] = x; q[1] = y; q[2] = r } }
  for (let i = 0; P && i + 2 < P.length; i += 3) put(P[i]!, P[i + 1]!, P[i + 2]!)
  for (const q of strokesOf(s, o)) { const { x, y, w, h } = q.box, d = Math.max(w, h); if (q.thin && q.role !== 'body' && q.role !== 'window' && Math.min(w, h) > d * 0.45 && d > b.h * 0.12 && d < b.h * 0.62 && y + h / 2 > b.y + b.h * 0.56 && size(q.pts) > w * h * 0.3) put(x + w / 2, y + h / 2, (w + h) / 4) }
  const least = Math.max(b.h * 0.11, 3); for (const q of out) q[2] = clamp(q[2]!, least, b.h * 0.42)
  out.sort((p, q) => p[0]! - q[0]!)
  if (out.length && out[out.length - 1]![0]! - out[0]![0]! < B.w * 0.26) { const q = out.reduce((p, v) => (v[2]! > p[2]! ? v : p)), far = q[0]! > B.cx ? Math.min(B.cx - B.w * 0.22, 2 * B.cx - q[0]!) : Math.max(B.cx + B.w * 0.22, 2 * B.cx - q[0]!); out.length = 0; out.push(...[q, [far, q[1]!, q[2]!]].sort((p, v) => p[0]! - v[0]!)) }
  return out
}

export const car: Recipe = (s, o, k) => {
  const b = o.box, S = Math.max(b.w, b.h), w = weight(S), P = o.parts, wheels = wheelsOf(s, o, bounds([b.x, b.y, b.x + b.w, b.y + b.h]))
  const axle = wheels.length ? wheels.reduce((y, q) => y + q[1]!, 0) / wheels.length : b.y + b.h * 0.86, rad = wheels.length ? wheels.reduce((r, q) => Math.max(r, q[2]!), 0) : b.h * 0.16
  const own = playing(s, o, 'body').map((q) => cutout(q, 0.014)).filter((q): q is Poly => !!q && size(q) > b.w * b.h * 0.18).sort((p, q) => size(q) - size(p))[0], raw = own ?? shapeOf(s, o), body = own ? raw : (toward(raw, b.x, axle, 1, 0, b.x, -9999).sort((p, q) => size(q) - size(p))[0] ?? raw), B = bounds(body)
  const c = o.tint ? s.tint(o.tint) : against(s, B.cx, B.cy, k, ['#d8423f', '#2f63b4', '#ecbd36', '#33705a', '#ece9dd']), st = s.steps(c), roof = (t: number) => { const x = lerp(B.x0, B.x1, t), at = crossings(body, x, B.y0 - 9, 0, 1); return at.length ? at[0]! : 0 }
  // the bonnet is the low end
  const l = roof(0.14), r = roof(0.86), e = Math.abs(l - r) > B.h * 0.07 ? (r > l ? 1 : -1) : chance(k, 1) < 0.5 ? 1 : -1, X = (t: number) => B.cx + e * (t - 0.5) * B.w
  if (s.scene.imagination > 0.25) s.plane([B.x0 - B.w * 0.03, axle + rad * 0.8, B.x1 - B.w * 0.02, axle + rad * 0.74, B.x1 + s.lee * B.w * 0.12, axle + rad * 1.16, B.x0 + s.lee * B.w * 0.14, axle + rad * 1.22], s.c('#2a2723'), { key: key(k, 2), under: s.c('#33705a'), dir: 0.1, rough: 0.8 })
  echo(s, body, key(k, 90), 0.8)
  s.plane(body, c, { key: key(k, 3), under: st.dark, dir: 0.12, rough: 0.55 })
  const drawn = playing(s, o, 'window').map((q) => cutout(q, 0.02)).filter((q): q is Poly => !!q && size(q) > 30), given: Poly[] = []
  for (let i = 0; !drawn.length && P.windows && i + 3 < P.windows.length; i += 4) given.push(box(P.windows[i]!, P.windows[i + 1]!, P.windows[i + 2]!, P.windows[i + 3]!))
  const low = [...drawn, ...given].reduce((y, q) => Math.max(y, bounds(q).y1), 0), belt = low ? Math.min(low + B.h * 0.06, B.y0 + B.h * 0.72) : B.y0 + B.h * 0.5
  // the skirt lies in shade, the rear quarter is another tin
  for (const q of toward(body, B.cx, lerp(belt, B.y1, 0.52), 1, 0.03 * e, B.cx, 9999)) s.plane(q, st.dark, { key: key(k, 4), under: c, dir: 0.1, rough: 0.65 })
  for (const q of toward(toward(body, X(0.24), B.cy, 0.12 * e, -1, X(-9), B.cy)[0] ?? [], B.cx, belt, 1, 0, B.cx, 9999)) { const z = s.plane(q, st.partner, { key: key(k, 5), under: c, dir: 1.3, rough: 0.6 }); if (S > 200) s.stripes(z, 1.1 * e, S * 0.03, w * 0.6, null, { late: 0.2 }) }
  for (const q of toward(toward(body, X(0.72), B.cy, -0.2 * e, -1, X(9), B.cy)[0] ?? [], B.cx, lerp(belt, B.y1, 0.45), 1, 0, B.cx, -9999)) s.plane(q, st.light, { key: key(k, 6), under: c, dir: 0.2, rough: 0.6 })
  // glass: theirs, or a greenhouse cut out of the upper half
  let glass = drawn.length ? drawn : given
  if (!glass.length && S > 34) { const post = X(between(k, 7, 0.44, 0.52)), g = S * 0.012 + w * 0.5; glass = within(scaled(body, B.cx, belt, 0.8, 0.76), box(B.x0, B.y0 - 9, B.w, belt - B.y0 + 9)).flatMap((q) => [...toward(q, post - g, belt, 0.1 * e, -1, B.x0 - 99, belt), ...toward(q, post + g, belt, 0.1 * e, -1, B.x1 + 99, belt)]).filter((q) => size(q) > 60) }
  glass.forEach((q, i) => {
    const g = bounds(q), z = s.plane(q, s.night > 0.4 ? s.role('windowLit') : s.c('#1f2636'), { key: key(k, 10 + i), under: s.black, dir: 1.2, rough: 0.5 })
    if (g.w > 16 && i === 0) for (const h of toward(z?.p ?? q, g.cx + e * g.w * 0.2, g.cy, 0.5, 1, g.cx - s.lee * 999, g.cy)) s.plane(h, s.c('#7d97a6'), { key: key(k, 20 + i), under: s.c('#8fbada'), dir: 0.9, rough: 0.6 })
  })
  s.contour(body, w * 1.2, key(k, 8), { gaps: 0.05 })
  if (S > 90) {
    const d = X(between(k, 41, 0.44, 0.52))
    s.ink([X(0.03), belt + 1, X(0.95), belt + B.h * 0.03], w * 0.7, { key: key(k, 40), taper: 0.3 }); s.ink([d, belt, d + e * B.w * 0.015, B.y1 - B.h * 0.06], w * 0.6, { key: key(k, 42), taper: 0.2 }); s.ink([d - e * B.w * 0.08, belt + B.h * 0.12, d - e * B.w * 0.03, belt + B.h * 0.115], w * 0.9, { key: key(k, 43) })
    // the front, turned to us: a pale plate with a grille and two unequal lamps
    const top = Math.max(B.y0 - 9 + (roof(e > 0 ? 0.95 : 0.05) || B.h * 0.5), belt + B.h * 0.04), x = X(0.965), dep = e * clamp(B.w * 0.1, 8, 60), foot = B.y1, h = foot - top
    if (h > 10) {
      const p: Poly = [x, top, x + dep, top + h * 0.1, x + dep * 0.94, foot + h * 0.02, x, foot], z = s.shape(p, s.cream, { key: key(k, 50), under: st.dark, dir: 1.5 }, w)
      s.stripes(z, 0.05, h * 0.15, w * 0.55, s.black, { late: 0.06, taper: 0.1 })
      for (const [i, t] of [0.3].entries()) { const R = h * 0.25, q = oval(x + dep * t, top + h * 0.3, R * (i ? 0.7 : 0.95), R); s.shape(q, s.c('#ecbd36'), { key: key(k, 51 + i), under: s.c('#c9552f') }, w * 0.8); s.plane(oval(x + dep * t + e * R * 0.12, top + h * 0.3, R * 0.34), i ? s.cream : s.black, { key: key(k, 53 + i), under: s.c('#ecbd36') }) }
      s.ink([x - dep * 0.5, foot - h * 0.06, x + dep * 1.14, foot], w * 1.7, { key: key(k, 55), taper: 0.1 })
    }
  }
  const rounds = wheels.length ? wheels : S > 40 ? [[X(0.22), B.y1, B.h * 0.17], [X(0.78), B.y1, B.h * 0.17]] : []
  rounds.forEach((q, i) => {
    const [x, y, r0] = q as [number, number, number], j = key(k, 60 + i), rx = r0 * (i % 2 ? between(j, 1, 0.66, 0.82) : 1), hub = oval(x, y, rx * 0.5, r0 * 0.52)
    // (a wheel is a black disc; half of one of them is lit, and that is all that turns)
    s.sign(s.plane(oval(x, y, rx, r0), s.black, { key: key(j, 2), under: s.c('#6b4a36'), rough: 0.5 }))
    if (r0 > 9) for (const h of toward(hub, x, y, 0.5 * e, 1, x + s.lee * 999, y)) s.sign(s.plane(h, i & 1 ? s.c('#6b5a4c') : s.cream, { key: key(j, 4), under: s.black }))
  })
  loose(s, o, w * 0.6, 'body', 'wheel', 'window', '')
}

/** A candle whose light is as solid as the wax: hard rays, cut from paper, and a pane of the room that has turned warm. */
export const candle: Recipe = (s, o, k) => {
  const b = o.box, P = o.parts, S = Math.max(b.w, b.h), w = weight(S), e = s.lee, [x, y, W, H] = (P.body ?? [b.x + b.w * 0.2, b.y + b.h * 0.3, b.w * 0.6, b.h * 0.7]) as [number, number, number, number]
  const wax = playing(s, o, 'outline', 'body').map((q) => cutout(q, 0.02)).filter((q): q is Poly => !!q && size(q) > W * H * 0.3).sort((p, q) => size(q) - size(p))[0] ?? box(x, y, W, H), B = bounds(wax)
  const f = P.flame ?? [B.cx - W * 0.22, B.y0 - W * 1.1, W * 0.44, W * 0.8], fw = clamp(f[2]!, S * 0.05, W * 0.9), fh = clamp(f[3]!, fw * 1.7, Math.max(fw * 1.7, H * 0.7)), fx = f[0]! + f[2]! / 2, fy = f[1]! + f[3]!, my = fy - fh * 0.45, im = s.scene.imagination
  const c = o.tint ? s.tint(o.tint) : against(s, B.cx, B.cy, k, ['#ece9dd', '#ecbd36', '#d8423f', '#8fbada']), st = s.steps(c)
  if (im > 0.3 && S > 60) {
    // the warm pane, then the rays: every other one long
    const R = clamp(fh * 1.9, S * 0.28, 170), n = 9, t0 = between(k, 1, 0, 0.6)
    s.cross(turned(box(fx - R * 0.8, my - R * 0.8, R * 1.6, R * 1.6), fx, my, 0.785 + between(k, 2, -0.2, 0.2)), 0, (q) => (size(q.p) < 200 ? null : { color: warmed(s, q.color), under: q.color, dir: q.dir + 0.6, key: key(q.key, 77), rough: Math.min(1, q.rough + 0.1) }))
    for (let i = 0; i < n; i++) {
      const a = t0 + (i / n) * Math.PI * 2 + between(k, 3 + i, -0.12, 0.12)
      if (Math.sin(a) > 0.72) continue
      const r0 = fh * 0.72, r1 = R * (i & 1 ? 0.62 : 0.95) * between(k, 20 + i, 0.85, 1.1), t = 0.17
      s.shape([fx + Math.cos(a - t) * r0, my + Math.sin(a - t) * r0, fx + Math.cos(a) * r1, my + Math.sin(a) * r1, fx + Math.cos(a + t) * r0, my + Math.sin(a + t) * r0], i % 3 === 0 ? s.cream : i % 3 === 1 ? s.c('#ecbd36') : s.c('#d99a2b'), { key: key(k, 40 + i), under: s.c('#c9552f'), dir: a, rough: 0.5 }, i & 1 ? w * 0.55 : 0)
    }
  }
  // the dish and anything else that was drawn round it
  for (const [i, q] of strokesOf(s, o).entries()) if (!['outline', 'body', 'flame', 'wick'].includes(q.role)) { const p = cutout(q, 0.02); if (p && size(p) > W * W * 0.2 && size(p) < b.w * b.h * 0.6) facet(s, p, s.c(chance(k, 60) < 0.5 ? '#8fbada' : '#c9a05e'), { k: key(k, 61 + i), w, lean: 1.2, dir: 0.1 }); else s.ink(simplify(q.pts, 2), w * 0.8, { key: key(k, 61 + i) }) }
  echo(s, wax, key(k, 90), 0.7)
  facet(s, wax, c, { k, w: 0, lean: between(k, 4, -0.06, 0.1), at: [B.cx + e * B.w * between(k, 5, -0.05, 0.15), B.cy], dir: 1.5, third: S > 90 })
  if (S > 100) for (const q of toward(wax, B.cx + e * B.w * 0.1, B.y0 + B.h * 0.62, 1, 0.3 * e, B.cx, 9999)) s.stripes(s.plane(q, st.dark, { key: key(k, 6), under: c, dir: 1.4, rough: 0.6 }), 0.32 * e, S * 0.035, w * 0.55, chance(k, 7) < 0.5 ? s.cream : null, { late: 0.2 })
  // wax run down the lit side
  if (B.w > 14) { const X = B.cx - e * B.w * 0.26, d = B.w * 0.13; s.shape(curve([X - d, B.y0, X + d, B.y0, X + d * 0.9, B.y0 + B.h * 0.14, X + d * 0.2, B.y0 + B.h * between(k, 8, 0.24, 0.4), X - d * 0.7, B.y0 + B.h * 0.16], true, 3), st.light, { key: key(k, 9), under: s.cream, dir: 1.5 }, w * 0.55) }
  s.contour(wax, w * 1.1, key(k, 10), { gaps: 0.05 })
  s.shape(oval(B.cx, B.y0 + 1, B.w * 0.5, clamp(B.w * 0.17, 2, 22), between(k, 11, -0.08, 0.08)), s.cream, { key: key(k, 12), under: st.light, dir: 0.1 }, w * 0.8)
  s.ink([B.cx, B.y0 + 2, lerp(B.cx, fx, 0.6), lerp(B.y0, fy, 0.6), fx, fy - fh * 0.2], w * 1.1, { key: key(k, 13), taper: 0.2 })
  // the flame leans a little: red outside, then yellow, and a pale heart
  const top: [number, number] = [fx + e * fw * 0.12, fy - fh], out = leaf(fx, fy, ...top, fw * 1.05, 0.34, 7)
  s.shape(out, s.c('#d8623a'), { key: key(k, 14), under: s.c('#c9372a'), dir: 1.4 }, w * 0.95); for (const h of toward(out, fx, my, 0.1, -1, fx - e * 999, my)) s.plane(h, s.c('#ecbd36'), { key: key(k, 15), under: s.cream, dir: 1.5 })
  if (fw > 8) s.plane(leaf(fx, fy - fh * 0.08, lerp(fx, top[0], 0.5), fy - fh * 0.52, fw * 0.42, 0.4, 5), s.cream, { key: key(k, 16), under: s.c('#ecbd36') })
}
/** Any paint under lamplight. */
const warmed = (s: Stage, c: RGB): RGB => { const y = s.c('#ecbd36'), t = 0.26; return [Math.min(1, c[0] + (y[0] - c[0]) * t + 0.05), Math.min(1, c[1] + (y[1] - c[1]) * t + 0.03), c[2] + (y[2] - c[2]) * t * 0.7] }
