/**
 * What is put up for a night out of doors: tent, campfire.
 *
 * parts (all optional, board units; what is missing is read from the strokes or chosen by the painter):
 *
 *   tent      front    x, y three times        the face with the way in: left foot, top, right foot
 *             ridge    x, y, x, y              the ridge from the top of that face to its far end, for a tent seen from the side
 *             door     x, y, w, h              the way in
 *
 *   campfire  flame    x, y, w, h              the fire itself, without wood and stones
 *
 * roles on strokes, when known: front, side, door, rope, pole (tent); flame, log, stone, spark (campfire).
 */
import { mix, shade } from '../color.ts'
import type { Easel } from '../compose.ts'
import { box, curve, ellipse, path, resample } from '../shapes.ts'
import { Material, type Box, type RGB, type SceneObject } from '../types.ts'
import { arrive, band, clamp, clear, come, dice, dyeOf, floor, floorShadow, handmade, inkOf, lamp, lamplight, lerp, outdoors, ramp, rest, reversed, simplify, spar, straight, tone, toPolygon, within, wound, type Ink } from './plain.ts'

type Spot = [number, number]
const joined = (a: Box, b: Box): Box => { const x = Math.min(a.x, b.x), y = Math.min(a.y, b.y); return { x, y, w: Math.max(a.x + a.w, b.x + b.w) - x, h: Math.max(a.y + a.h, b.y + b.h) - y } }
const apart = (a: Spot, b: Spot) => Math.hypot(a[0] - b[0], a[1] - b[1])
/** The rubber band round a heap of spots. */
function hull(p: ArrayLike<number>): number[] {
  const v: Spot[] = []; for (let k = 0; k + 1 < p.length; k += 2) v.push([p[k]!, p[k + 1]!])
  v.sort((a, b) => a[0] - b[0] || a[1] - b[1])
  const half = (list: Spot[]) => { const h: Spot[] = []; for (const q of list) { while (h.length > 1) { const a = h[h.length - 2]!, b = h[h.length - 1]!; if ((b[0] - a[0]) * (q[1] - a[1]) - (b[1] - a[1]) * (q[0] - a[0]) <= 0) h.pop(); else break } h.push(q) } h.pop(); return h }
  return [...half(v), ...half(v.reverse())].flat()
}
/** How far a spot is from a line. */
const off = (p: ArrayLike<number>, x: number, y: number) => { let best = 1e9; for (let k = 0; k + 3 < p.length; k += 2) { const ax = p[k]!, ay = p[k + 1]!, dx = p[k + 2]! - ax, dy = p[k + 3]! - ay, t = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1), 0, 1), d = Math.hypot(ax + dx * t - x, ay + dy * t - y); if (d < best) best = d } return best }
/** Where a line that runs downhill is at this height. */
const xAt = (p: ArrayLike<number>, y: number) => { const n = p.length; for (let k = 0; k + 3 < n; k += 2) if (p[k + 1]! <= y && p[k + 3]! >= y) return lerp(p[k]!, p[k + 2]!, (y - p[k + 1]!) / (p[k + 3]! - p[k + 1]! || 1)); return y < p[1]! ? p[0]! : p[n - 2]! }
const evenly = (p: ArrayLike<number>, n: number): number[] => { let l = 0; for (let k = 2; k < p.length; k += 2) l += Math.hypot(p[k]! - p[k - 2]!, p[k + 1]! - p[k - 1]!); const q = l > 1 ? Array.from(resample(path(Array.from(p)), l / n)) : Array.from(p); q[q.length - 2] = p[p.length - 2]!; q[q.length - 1] = p[p.length - 1]!; return q }

/* ---------------------------------------------------------------- tent */

/** A stretch of a line that comes down from a top to a foot. */
interface Fall { k: number; p: number[]; top: Spot; foot: Spot; h: number; /** how far it bellies out, as a share of its height */ belly: number }

/** Every line taken apart at its tops and feet; long level stretches (a ridge, the ground) are left out. */
function fallsOf(ink: Ink[], D: number, H: number): Fall[] {
  const out: Fall[] = []
  for (const { k, s } of ink) {
    const q = simplify(s.closed ? [...s.pts, s.pts[0]!, s.pts[1]!] : s.pts, D * 0.022), n = q.length / 2, flat = new Uint8Array(n)
    for (let a = 0; a + 1 < n; ) { let z = a, l = 0; while (z + 1 < n && Math.abs(q[z * 2 + 3]! - q[z * 2 + 1]!) < 0.36 * Math.abs(q[z * 2 + 2]! - q[z * 2]!)) { l += Math.abs(q[z * 2 + 2]! - q[z * 2]!); z++ } if (l > D * 0.2) for (let j = a; j < z; j++) flat[j] = 1; a = Math.max(z, a + 1) }
    // from here on: runs of points between level stretches, cut again where they turn from up to down
    let run: Spot[] = []
    const cut = () => {
      let from = 0, dir = 0, ext = 0
      const put = (a: number, z: number) => { let p = run.slice(a, z + 1); if (p.length < 2) return; if (p[0]![1] > p[p.length - 1]![1]) p = p.reverse(); const top = p[0]!, foot = p[p.length - 1]!, h = foot[1] - top[1]; if (h < H * 0.2) return; let belly = 0; const l = apart(top, foot); for (const v of p) belly = Math.max(belly, Math.abs((v[0] - top[0]) * (foot[1] - top[1]) - (v[1] - top[1]) * (foot[0] - top[0])) / l); out.push({ k, p: p.flat(), top, foot, h, belly: belly / h }) }
      for (let j = 1; j < run.length; j++) { const y = run[j]![1], e = run[ext]![1]; if (dir === 0) { if (Math.abs(y - run[0]![1]) > H * 0.07) { dir = Math.sign(y - run[0]![1]); ext = j } } else if ((y - e) * dir >= 0) ext = j; else if ((e - y) * dir > H * 0.07) { put(from, ext); from = ext; dir = -dir; ext = j } }
      if (run.length > 1) put(from, dir ? ext : run.length - 1)
      run = []
    }
    for (let j = 0; j < n; j++) { run.push([q[j * 2]!, q[j * 2 + 1]!]); if (flat[j]) { cut() } }
    cut()
  }
  return out
}

interface Tent {
  /** the face with the way in, both edges from the top down */
  left: number[]; right: number[]; top: Spot; round: boolean
  /** the long side: which way it goes, far end of the ridge, far foot. `made`: only its ridge was drawn */
  side: { way: 1 | -1; u: Spot; v: Spot; made: boolean } | null
  /** which edge of the face nobody drew: the side was drawn as one shape */
  guess: 1 | -1 | 0
  door: { p: number[]; drawn: 'shape' | 'line' | null }
  ks: Set<number>
}

function readTent(o: SceneObject, ink: Ink[], B: Box, im: number): Tent {
  const D = Math.hypot(B.w, B.h), falls = fallsOf(ink, D, B.h), slopes = falls.filter((f) => f.top[1] < B.y + B.h * 0.45 && f.h > B.h * 0.38), passes = (k: Ink, p: Spot) => off(k.s.pts, p[0], p[1]) < D * 0.05
  let best: [Fall, Fall] | null = null, score = -1e9
  for (const l of slopes) for (const r of slopes) {
    if (l === r || l.foot[0] >= r.foot[0]) continue
    const h = Math.min(l.h, r.h), gap = apart(l.top, r.top), wide = r.foot[0] - l.foot[0], one = l.k === r.k, mx = (l.top[0] + r.top[0]) / 2
    if (gap > h * (one ? 0.46 : 0.26) || wide < h * 0.2 || l.top[0] > r.top[0] + h * 0.1 || mx < l.foot[0] - wide * 0.35 || mx > r.foot[0] + wide * 0.35) continue
    const v = Math.min(1.6, wide / h) + (one ? 0.55 : 0) + (ink.some((q) => passes(q, l.foot) && passes(q, r.foot)) ? 0.35 : 0) - (Math.abs(l.foot[1] - r.foot[1]) / h) * 1.6 - gap / h - 1.4 * (l.belly + r.belly) - (Math.min(l.top[1], r.top[1]) - B.y) / B.h * 2.6
    if (v > score) { score = v; best = [l, r] }
  }
  // one arch in one go, broad at the top, and nothing else that comes down from there: a round tent
  let arch: [Fall, Fall] | null = null
  for (const l of slopes) for (const r of slopes) {
    if (l === r || l.k !== r.k || l.foot[0] >= r.foot[0] || l.top[0] >= r.top[0]) continue
    const h = Math.min(l.h, r.h), gap = apart(l.top, r.top), wide = r.foot[0] - l.foot[0]
    if (gap > h * 1.25 || gap < h * 0.2 || Math.abs(l.top[1] - r.top[1]) > h * 0.35 || wide < B.w * 0.5 || wide < gap * 1.35 || falls.some((f) => f !== l && f !== r && f.h > h * 0.45 && Math.min(apart(f.top, l.top), apart(f.top, r.top)) < D * 0.13 && Math.min(off(l.p, ...f.foot), off(r.p, ...f.foot)) > D * 0.05)) continue
    if (!arch || wide > arch[1].foot[0] - arch[0].foot[0]) arch = [l, r]
  }
  if (arch) { const [l, r] = arch, mid: Spot = [(l.top[0] + r.top[0]) / 2, Math.min(l.top[1], r.top[1]) - apart(l.top, r.top) * 0.08]; best = [{ ...l, p: [...mid, ...l.p], top: mid }, { ...r, p: [...mid, ...r.p], top: mid }] }
  const ks = new Set<number>(), given = o.parts.front?.length === 6 ? o.parts.front : null
  let left: number[], right: number[], guess: Tent['guess'] = 0, side: Tent['side'] = null
  if (given) { const [ax, ay, tx, ty, bx, by] = given as [number, number, number, number, number, number]; left = [tx, ty, ax, ay]; right = [tx, ty, bx, by] }
  else if (best) { left = best[0].p; right = best[1].p; ks.add(best[0].k); ks.add(best[1].k) }
  else {
    // no face: a side alone, or something quite different. The outermost slopes hold it, and one end of it gets the face
    const l = slopes.slice().sort((a, b) => a.foot[0] - b.foot[0])[0], r = slopes.filter((f) => f !== l).sort((a, b) => b.foot[0] - a.foot[0])[0]
    if (l && r && r.top[0] - l.top[0] > B.w * 0.15) {
      ks.add(l.k); ks.add(r.k)
      const at = Math.abs(l.top[0] - l.foot[0]) >= Math.abs(r.top[0] - r.foot[0]) ? l : r, far = at === l ? r : l, way = at === l ? 1 : -1, lean = Math.max(Math.abs(at.top[0] - at.foot[0]), at.h * 0.3), foot: Spot = [at.top[0] + way * Math.min(lean * 0.8, Math.abs(far.foot[0] - at.top[0]) * 0.5), at.foot[1]], made = [...at.top, ...foot]
      left = at === l ? at.p : made; right = at === l ? made : at.p; guess = way; side = { way, u: far.top, v: far.foot, made: false }
    } else { const tip = highest(ink), foot = B.y + B.h; left = [...tip, B.x, foot]; right = [...tip, B.x + B.w, foot]; for (const { k } of ink) ks.add(k) }
  }
  const h = Math.max(left[left.length - 1]!, right[right.length - 1]!) - Math.min(left[1]!, right[1]!), top: Spot = [(left[0]! + right[0]!) / 2, Math.min(left[1]!, right[1]!)], face = [...reversed(left), ...right]
  /* the long side: ink that leaves the top about level and goes on for a while */
  const ridge = o.parts.ridge?.length === 4 ? o.parts.ridge : null
  if (!side) for (const way of [1, -1] as const) {
    const edge = way > 0 ? right : left, beyond: number[] = [], who = new Set<number>()
    for (const { k, s } of ink) { let n = 0; for (let j = 0; j < s.pts.length; j += 2) if ((s.pts[j]! - xAt(edge, s.pts[j + 1]!)) * way > h * 0.07 && s.pts[j + 1]! < top[1] + h * 1.25) { beyond.push(s.pts[j]!, s.pts[j + 1]!); n++ } if (n > 2) who.add(k) }
    let level = false
    for (let j = 0; j < beyond.length; j += 2) if ((beyond[j]! - top[0]) * way > h * 0.62 && beyond[j + 1]! < top[1] + h * 0.32 && beyond[j + 1]! > top[1] - h * 0.8) level = true
    if (!level && !(ridge && (ridge[2]! - ridge[0]!) * way > 0)) continue
    const far = (dy: number): Spot => { let at = 0, m = -1e9; for (let j = 0; j < beyond.length; j += 2) { const v = beyond[j]! * way + beyond[j + 1]! * dy; if (v > m) { m = v; at = j } } return [beyond[at]!, beyond[at + 1]!] }
    const u: Spot = ridge ? [ridge[2]!, ridge[3]!] : far(-1.2), low = beyond.length ? far(0.7) : u, foot: Spot = [edge[edge.length - 2]!, edge[edge.length - 1]!], made = low[1] - u[1] < h * 0.35, v: Spot = made ? [u[0] + (foot[0] - top[0]) * 0.8, lerp(u[1], u[1] + (foot[1] - top[1]), 0.86)] : low
    if (side && Math.abs(u[0] - top[0]) < Math.abs((side as { u: Spot }).u[0] - top[0])) continue
    side = { way, u, v, made }; for (const k of who) ks.add(k)
  }
  /* the way in */
  const foot = (x: number) => lerp(left[left.length - 1]!, right[right.length - 1]!, clamp((x - left[left.length - 2]!) / (right[right.length - 2]! - left[left.length - 2]! || 1), 0, 1)), x0 = left[left.length - 2]!, x1 = right[right.length - 2]!, wide = x1 - x0, spots: number[] = []
  for (const { k, s } of ink) {
    if (best && (k === best[0].k || k === best[1].k) && s.box.w > wide * 0.8) continue
    const p: number[] = []; for (let j = 0; j < s.pts.length; j += 2) if (within(face, s.pts[j]!, s.pts[j + 1]!) && Math.min(off(left, s.pts[j]!, s.pts[j + 1]!), off(right, s.pts[j]!, s.pts[j + 1]!)) > h * 0.035) p.push(s.pts[j]!, s.pts[j + 1]!)
    if (p.length < Math.max(6, s.pts.length * 0.4)) continue
    const b = box(p)
    if (b.h > h * 0.2 && b.y + b.h > top[1] + h * 0.62) { spots.push(...p); ks.add(k) }
  }
  const d = o.parts.door, b = d?.length === 4 ? { x: d[0]!, y: d[1]!, w: d[2]!, h: d[3]! } : spots.length ? box(spots) : null
  let door: Tent['door']
  if (b && (d || b.w > wide * 0.13)) {
    // down to the ground, whatever little was missing
    const p = d ? [b.x, b.y + b.h, b.x + b.w * 0.12, b.y + b.h * 0.3, b.x + b.w / 2, b.y, b.x + b.w * 0.88, b.y + b.h * 0.3, b.x + b.w, b.y + b.h] : spots, low = p.filter((_, j) => j % 2).reduce((m, v) => Math.max(m, v), -1e9), all = hull(p), a = [1e9, 0], z = [-1e9, 0]
    for (let j = 0; j < all.length; j += 2) if (all[j + 1]! > low - h * 0.16) { if (all[j]! < a[0]!) { a[0] = all[j]!; a[1] = all[j + 1]! } if (all[j]! > z[0]!) { z[0] = all[j]!; z[1] = all[j + 1]! } }
    const q = hull([...all, a[0]!, foot(a[0]!), z[0]!, foot(z[0]!)]), m = (a[0]! + z[0]!) / 2, much = Math.min(1, (wide * 0.62) / Math.max(1, z[0]! - a[0]!))
    for (let j = 0; j < q.length; j += 2) { q[j] = m + (q[j]! - m) * much; q[j + 1] = Math.min(q[j + 1]!, foot(q[j]!)) }
    door = { p: q, drawn: 'shape' }
  } else {
    // one line down the middle, or nothing: two cloths that meet, drawn a little apart by the painter
    const ty = b ? Math.max(b.y, top[1] + h * 0.07) : top[1] + h * 0.2, tx = b ? (() => { let x = b.x + b.w / 2, y = 1e9; for (let j = 0; j < spots.length; j += 2) if (spots[j + 1]! < y) { y = spots[j + 1]!; x = spots[j]! } return x })() : lerp(top[0], (x0 + x1) / 2, 0.2), bx = b ? (() => { let x = b.x + b.w / 2, y = -1e9; for (let j = 0; j < spots.length; j += 2) if (spots[j + 1]! > y) { y = spots[j + 1]!; x = spots[j]! } return x })() : lerp(top[0], (x0 + x1) / 2, 0.85), hw = wide * 0.15 * im + 0.5
    door = { p: [bx - hw, foot(bx - hw), lerp(bx - hw, tx, 0.5) + hw * 0.22, lerp(foot(bx), ty, 0.5), tx, ty, lerp(bx + hw, tx, 0.5) - hw * 0.22, lerp(foot(bx), ty, 0.5), bx + hw, foot(bx + hw)], drawn: b ? 'line' : null }
  }
  // seen as a dome when both edges belly out, or when the top is broad
  const tri = Math.abs((x0 - top[0]) * (right[right.length - 1]! - top[1]) - (x1 - top[0]) * (left[left.length - 1]! - top[1])) / 2; let area = 0; for (let j = 0; j < face.length; j += 2) { const n = (j + 2) % face.length; area += face[j]! * face[n + 1]! - face[n]! * face[j + 1]! }
  return { left, right, top, round: Math.abs(area / 2) > tri * 1.3, side, guess, door, ks }
}
const highest = (ink: Ink[]): Spot => { let x = 0, y = 1e9; for (const { s } of ink) for (let j = 0; j < s.pts.length; j += 2) if (s.pts[j + 1]! < y) { y = s.pts[j + 1]!; x = s.pts[j]! } return [x, y] }

/** An edge of canvas: what shook is pulled taut, and between its pole and its peg it hangs through by a hair. A round tent keeps its round. */
function taut(p: number[], im: number, round: boolean, inward: number): number[] {
  const q = evenly(p, 9), n = q.length / 2, ax = q[0]!, ay = q[1]!, bx = q[n * 2 - 2]!, by = q[n * 2 - 1]!, l = Math.hypot(bx - ax, by - ay) || 1
  if (round) { let a = q; for (let r = 0; r < 3; r++) { const b = a.slice(); for (let j = 2; j < a.length - 2; j++) b[j] = lerp(a[j]!, (a[j - 2]! + a[j + 2]!) / 2, 0.5 * im); a = b } return a }
  for (let k = 1; k < n - 1; k++) { const t = k / (n - 1), s = Math.sin(Math.PI * t) * l * 0.022 * inward; q[k * 2] = lerp(q[k * 2]!, lerp(ax, bx, t) + ((by - ay) / l) * s, 0.85 * im); q[k * 2 + 1] = lerp(q[k * 2 + 1]!, lerp(ay, by, t) - ((bx - ax) / l) * s, 0.85 * im) }
  return q
}

export function tent(e: Easel, o: SceneObject, i: number) {
  const ink = inkOf(e, o)
  if (!ink.length) return rest(e, o, i, e.role('sail'), () => false)
  const all = ink.map(({ s }) => s.box).reduce(joined), large = ink.filter(({ s }) => Math.hypot(s.box.w, s.box.h) > 0.07 * Math.hypot(all.w, all.h)), B = large.length ? large.map(({ s }) => s.box).reduce(joined) : all, im = arrive(e, 0.05, 0.5), g = arrive(e, 0.25, 0.65), r = dice(e, o), v = readTent(o, large.length ? large : ink, B, im), L = lamp(e), left = taut(v.left, im, v.round, -1), right = taut(v.right, im, v.round, 1), A: Spot = [left[left.length - 2]!, left[left.length - 1]!], Z: Spot = [right[right.length - 2]!, right[right.length - 1]!], top = v.top, foot = Math.max(A[1], Z[1]), H = Math.max(12, foot - top[1]), W = Math.max(10, Z[0] - A[0]), line = clamp(H * 0.016, 2.6, 5.5)
  const face = [...reversed(left), ...right], { side, door } = v, whole = side && (!side.made || im > 0.03) ? [face, [...top, ...side.u, ...side.v, ...(side.way > 0 ? Z : A)]] : [face]
  const inside = (x: number, y: number) => whole.some((p) => within(p, x, y) || toPolygon(p, x, y)[2] < 4), air = e.behind(top[1] + H * 0.4), lit = lamplight(e), dye = dyeOf(e, o, ink.map(({ k }) => k), inside) ?? (o.tint ? e.tinted(o.tint) : null)
  const canvas = clear(dye ?? mix(e.role('sail'), e.role((['sand', 'sun', 'roof'] as const)[Math.floor(r(1) * 3)]!), r(1) > 0.66 ? 0.24 : 0.34), air, 0.12), c = mix(canvas, e.role('sunGlow'), 0.2 * lit), contour = e.look.contour(canvas, e.scene.night), rope = mix(e.role('sand'), e.role('wood'), 0.35), timber = e.role('wood')

  floorShadow(e, whole, foot, 0.9)

  /* poles that look out at the top */
  const slim = !side && !v.round && W < H * 1.25, pole = clamp(H * 0.026, 3.5, 11)
  if (g > 0.05 && H > 60 && !v.round) {
    const out = H * (slim ? 0.11 : 0.05) * g
    if (slim) for (const [k, t] of [[0, -0.34], [1, 0.3], [2, 0.02]] as const) spar(e, top[0] - t * H * 0.1, top[1] + H * 0.09, top[0] + t * out * (1.5 + 0.4 * r(5 + k)), top[1] - out * (0.8 + 0.4 * r(8 + k)), pole * 0.9, tone(e, timber, k === 2 ? 0 : -0.25), air, g)
    else { spar(e, top[0], top[1] + H * 0.06, top[0], top[1] - out, pole, timber, air, g); if (side) spar(e, side.u[0], side.u[1] + H * 0.05, side.u[0], side.u[1] - out * 0.85, pole * 0.85, tone(e, timber, -0.3), air, g) }
  }

  /* the long side, in lengths of cloth from the ridge to the ground */
  const sideLit = side && L.side === side.way ? 0.4 : -0.45, faceLit = side ? (sideLit > 0 ? -0.3 : 0.4) : 0.1
  if (side) {
    const { u, way } = side, z = way > 0 ? Z : A, w = side.v, len = apart(top, u), sag = len * 0.02 * im, n = len > 60 ? Math.round(clamp(len / (H * 0.32), 3, 6)) : 1, drawn = side.made ? im : 1
    const up = (t: number): Spot => [lerp(top[0], u[0], t), lerp(top[1], u[1], t) + Math.sin(Math.PI * t) * sag], low = (t: number): Spot => [lerp(z[0], w[0], t), lerp(z[1], w[1], t) - Math.abs(Math.sin(Math.PI * t * n)) * H * 0.012 * im], dir = (t: number) => { const a = up(t), b = low(t); return Math.atan2(b[1] - a[1], b[0] - a[0]) }
    const outline: number[] = []; for (let k = 0; k <= 10; k++) outline.push(...up(k / 10)); for (let k = 10; k >= 0; k--) outline.push(...low(k / 10))
    const self = tone(e, c, sideLit)
    if (drawn > 0.03) e.fill({ paths: [path(outline)], color: come(air, tone(e, self, 0.3), drawn), color2: come(air, tone(e, self, -0.35), drawn), grad: [top[0], top[1], (z[0] + w[0]) / 2, (z[1] + w[1]) / 2], mat: Material.cloth, bulge: 0.12, detail: 0.5, flow: { mode: 'angle', at: [dir(0.5)], force: 0.85 } })
    if (n > 1 && im > 0.05) for (let k = 0; k < n; k++) {
      const a = k / n, b = (k + 1) / n, m = lerp(a, b, 0.5), t = k % 2 ? -0.22 : 0.2
      e.fill({ paths: [path([...up(m), ...up(b), ...low(b), ...low(m)])], color: come(self, tone(e, self, t * 0.6 - 0.12), im * drawn), color2: come(self, tone(e, self, t - 0.4), im * drawn), grad: [top[0], top[1], z[0], z[1]], mat: Material.cloth, detail: 0.65, flow: { mode: 'angle', at: [dir(b)], force: 0.9 } })
      if (k) e.line({ pts: path([...up(a), lerp(up(a)[0], low(a)[0], 0.5) + way * H * 0.008, lerp(up(a)[1], low(a)[1], 0.5), ...low(a)]), width: line * 0.6, color: mix(contour, c, 0.35), alpha: 0.7 * im, role: 'detail', object: i })
    }
    // the shade the cloth throws on itself under the ridge
    e.line({ pts: path(outline.slice(0, 22)), width: line * 1.05, color: contour, object: i })
    if (drawn > 0.03) e.line({ pts: path([...u, lerp(u[0], w[0], 0.5) - way * H * 0.012 * im, lerp(u[1], w[1], 0.5), ...w]), width: line, color: contour, alpha: drawn, object: i })
    if (drawn > 0.03) e.line({ pts: path(outline.slice(22)), width: line, color: contour, alpha: drawn, object: i })
  }

  /* the face, one cloth to each side of the way in */
  const angle = (p: number[]) => Math.atan2(p[p.length - 1]! - p[1]!, p[p.length - 2]! - p[0]!), base = tone(e, c, faceLit)
  e.fill({ paths: [path(face)], color: tone(e, base, 0.35), color2: tone(e, base, -0.3), grad: L.side < 0 ? [A[0], top[1], Z[0], foot] : [Z[0], top[1], A[0], foot], mat: Material.cloth, bulge: v.round ? 0.5 : 0.1, detail: 0.5, flow: { mode: 'angle', at: [Math.PI / 2], force: 0.7 } })
  const q = door.p, db = box(q), dt: Spot = (() => { let at = 0; for (let j = 0; j < q.length; j += 2) if (q[j + 1]! < q[at + 1]!) at = j; return [q[at]!, q[at + 1]!] })(), dl: Spot = [db.x, lerp(A[1], Z[1], (db.x - A[0]) / W)], dr: Spot = [db.x + db.w, lerp(A[1], Z[1], (db.x + db.w - A[0]) / W)]
  if (!v.round && im > 0.05) for (const [edge, d, s] of [[left, dl, -1], [right, dr, 1]] as const) {
    const t = side ? (s === L.side ? 0.12 : -0.16) : s === L.side ? 0.42 : -0.5, f = tone(e, base, t)
    e.fill({ paths: [path([...edge, ...d, ...dt])], color: come(base, tone(e, f, 0.25), im), color2: come(base, tone(e, f, -0.3), im), grad: [top[0], top[1], (edge[edge.length - 2]! + d[0]) / 2, foot], mat: Material.cloth, detail: 0.6, flow: { mode: 'angle', at: [lerp(angle(edge), Math.PI / 2, 0.35)], force: 0.9 } })
  }
  if (v.round && im > 0.05) {
    // the hoops that hold a round one up
    const flip = (u: number) => { const p: number[] = [], e_ = u < 0 ? left : right; for (let k = 0; k < e_.length; k += 2) p.push(top[0] + (e_[k]! - top[0]) * Math.abs(u), e_[k + 1]!); return p }
    for (const u of [-0.55, 0.55]) { const p = flip(u), s = u < 0 ? left : right; e.fill({ paths: [path([...s, ...reversed(p)])], color: come(base, tone(e, base, Math.sign(u) === L.side ? 0.55 : -0.55), im), color2: base, grad: [s[s.length - 2]!, 0, p[p.length - 2]!, 0], mat: Material.cloth, detail: 0.6, flow: { mode: 'contour', force: 0.8 } }); e.line({ pts: path(p), width: line * 0.7, color: mix(contour, c, 0.3), alpha: 0.75 * im, role: 'detail', object: i }) }
  }

  /* the way in: dark by day, and at night somebody has a lamp in there */
  const seen = door.drawn ? 1 : g, dark = mix(shade(base, -0.34), e.role('shadow'), 0.55), glow = mix(dark, e.role('windowLit'), 0.9 * lit)
  if (seen > 0.04 && db.w > 1.5) {
    e.fill({ paths: [path(q)], color: come(base, mix(dark, e.role('windowLit'), 0.55 * lit), seen), color2: come(base, glow, seen), grad: [dt[0], dt[1], (dl[0] + dr[0]) / 2, foot], mat: Material.cloth, glow: 0.7 * lit * seen, detail: 0.7, flow: { mode: 'angle', at: [Math.PI / 2], force: 0.7 } })
    // a rolled blanket just inside
    if (db.w > 44 && g > 0.05) { const w = db.w * 0.3, h = clamp(db.h * 0.13, 6, 30), x = lerp(dl[0], dr[0], 0.5 + 0.12 * L.side), y = lerp(dl[1], dr[1], 0.5) - h * 0.62, red = mix(e.role('roof'), e.role('windowLit'), 0.3 * lit); e.fill({ paths: [curve([x - w, y - h * 0.4, x, y - h * 0.62, x + w, y - h * 0.4, x + w * 1.08, y + h * 0.1, x + w, y + h * 0.5, x, y + h * 0.6, x - w, y + h * 0.5, x - w * 1.08, y + h * 0.1], true, 3)], color: come(mix(base, dark, seen), tone(e, red, 0.1), g), color2: come(mix(base, dark, seen), tone(e, red, -0.8), g), grad: [x, y - h * 0.6, x, y + h * 0.6], mat: Material.cloth, bulge: 0.3, detail: 0.9 }) }
    if (!v.round && db.h > 40 && g > 0.05) {
      // the cloth of the door, thrown back and tied
      for (const [d, s] of [[dl, -1], [dr, 1]] as const) {
        const w = clamp(db.w * 0.42, 5, W * 0.16) * g, my = lerp(dt[1], d[1], 0.56), mx = lerp(dt[0], d[0], 0.56), f = tone(e, mix(c, e.role('snow'), 0.25), s === L.side ? 0.25 : 0.7)
        const p = curve([dt[0], dt[1], lerp(dt[0], mx, 0.6) + s * w * 0.25, lerp(dt[1], my, 0.55), mx + s * w * 0.75, my, lerp(mx, d[0], 0.5) + s * w * 0.75, lerp(my, d[1], 0.5), d[0] + s * w * 1.05, d[1] - 1, d[0] + s * w * 0.1, d[1] - 1, lerp(mx, d[0], 0.4) - s * 1, lerp(my, d[1], 0.4), mx, my], true, 3)
        e.fill({ paths: [p], color: come(base, tone(e, f, 0.3), g), color2: come(base, tone(e, f, -0.45), g), grad: [mx, my, mx + s * w, my], mat: Material.cloth, bulge: 0.2, detail: 0.85, flow: { mode: 'angle', at: [Math.atan2(d[1] - dt[1], d[0] - dt[0])], force: 0.9 } })
        e.line({ pts: path(Array.from(p).slice(0, Math.floor(p.length * 0.34) & ~1)), width: line * 0.6, color: contour, alpha: 0.75 * g, role: 'detail', object: i })
      }
    }
    e.line({ pts: path([...dl, ...edgeOf(q, dl, dt, dr)]), width: line * (door.drawn ? 0.9 : 0.7), color: contour, alpha: seen, role: 'detail', object: i })
  }
  e.line({ pts: path([...reversed(left)]), width: line * 1.1, color: contour, alpha: v.guess === -1 ? 0.3 + 0.7 * im : 1, object: i })
  e.line({ pts: path(right), width: line * 1.1, color: contour, alpha: v.guess === 1 ? 0.3 + 0.7 * im : 1, object: i })
  for (const [a, b] of [[A, dl], [dr, Z]] as const) if (b[0] - a[0] > 6) e.line({ pts: path([...a, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - H * 0.006 * im, ...b]), width: line, color: contour, object: i })

  /* ropes and pegs, unless there are some already */
  const beside = ink.some(({ k, s }) => !v.ks.has(k) && Math.max(s.box.w, s.box.h) > H * 0.12 && !inside(s.box.x + s.box.w / 2, s.box.y + s.box.h / 2))
  if (g > 0.05 && H > 70 && !beside && outdoors(e)) {
    const ropes: [Spot, Spot][] = [], hold = (p: number[], t: number, s: number): Spot => { const y = lerp(p[1]!, p[p.length - 1]!, t); return [xAt(p, y) + s, y] }
    if (!side || side.way < 0) ropes.push([hold(right, 0.4, 0), [Z[0] + H * 0.22, Z[1] + H * 0.03]])
    if (!side || side.way > 0) ropes.push([hold(left, 0.4, 0), [A[0] - H * 0.22, A[1] + H * 0.03]])
    if (side) ropes.push([side.u, [side.v[0] + side.way * H * 0.3, side.v[1] + H * 0.01]])
    for (const [a, b] of ropes) {
      const t = lerp(0.15, 1, g), z: Spot = [lerp(a[0], b[0], t), lerp(a[1], b[1], t)], s = Math.sign(b[0] - a[0]) || 1
      e.line({ pts: path([...a, lerp(a[0], z[0], 0.5), lerp(a[1], z[1], 0.5) + H * 0.008, ...z]), width: clamp(H * 0.01, 2.4, 3.6), color: rope, alpha: g, role: 'detail', object: i })
      spar(e, b[0] + s * H * 0.012, b[1] - H * 0.035, b[0] - s * H * 0.008, b[1] + H * 0.03, clamp(H * 0.02, 3.5, 8), timber, floor(e, b[1]), g)
    }
  }
  rest(e, o, i, c, (k) => v.ks.has(k), { cord: rope })
}
/** The edge of the way in from its left foot over the top to its right foot. */
function edgeOf(q: number[], a: Spot, t: Spot, z: Spot): number[] {
  const up: Spot[] = [], down: Spot[] = []
  for (let j = 0; j < q.length; j += 2) { const p: Spot = [q[j]!, q[j + 1]!]; if (apart(p, a) < 3 || apart(p, z) < 3 || apart(p, t) < 1 || p[1] > Math.max(a[1], z[1]) - 2) continue; if ((p[0] - t[0]) * (z[1] - t[1]) < (p[1] - t[1]) * ((a[0] + z[0]) / 2 - t[0])) up.push(p); else down.push(p) }
  up.sort((p, q) => q[1] - p[1]); down.sort((p, q) => p[1] - q[1])
  return [...up, t, ...down, z].flat()
}

/* ---------------------------------------------------------------- campfire */

interface Log { a: Spot; b: Spot; w: number; ks: number[]; /** which end shows its cut face: 0 is a */ face: 0 | 1; drawn: boolean }
interface Stone { x: number; y: number; rx: number; ry: number; p: number[] | null }
interface Fire { /** closed outlines, the largest first */ tongues: number[][]; inner: number[][]; logs: Log[]; stones: Stone[]; ring: Box | null; sparks: Spot[]; heaps: Box[]; ground: number[]; ks: Set<number>; box: Box }

const area_ = (p: ArrayLike<number>) => { let a = 0; for (let k = 0, n = p.length; k < n; k += 2) { const j = (k + 2) % n; a += p[k]! * p[j + 1]! - p[j]! * p[k + 1]! } return Math.abs(a / 2) }
/** The long way through a heap of spots, and how thick it is across. */
function through(p: ArrayLike<number>): { a: Spot; b: Spot; w: number; l: number } {
  const n = p.length / 2; let mx = 0, my = 0, xx = 0, yy = 0, xy = 0
  for (let k = 0; k < p.length; k += 2) { mx += p[k]! / n; my += p[k + 1]! / n }
  for (let k = 0; k < p.length; k += 2) { const x = p[k]! - mx, y = p[k + 1]! - my; xx += x * x; yy += y * y; xy += x * y }
  const t = 0.5 * Math.atan2(2 * xy, xx - yy), c = Math.cos(t), s = Math.sin(t); let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9
  for (let k = 0; k < p.length; k += 2) { const x = p[k]! - mx, y = p[k + 1]! - my, u = x * c + y * s, v = y * c - x * s; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v) }
  const v = (v0 + v1) / 2
  return { a: [mx + u0 * c - v * s, my + u0 * s + v * c], b: [mx + u1 * c - v * s, my + u1 * s + v * c], w: v1 - v0, l: u1 - u0 }
}

function readFire(o: SceneObject, ink: Ink[], B: Box): Fire {
  const D = Math.hypot(B.w, B.h), at = (y: number) => (y - B.y) / B.h, v: Fire = { tongues: [], inner: [], logs: [], stones: [], ring: null, sparks: [], heaps: [], ground: [], ks: new Set(), box: B }, thin = D * 0.055, arcs: number[][] = [], loops: { x: number; y: number; r: number; k: number; p: number[] }[] = [], fires: { k: number; p: number[]; b: Box }[] = [], told = o.parts.flame
  for (const { k, s } of ink) {
    const b = s.box, d = Math.hypot(b.w, b.h), my = at(b.y + b.h / 2), p = Array.from(s.pts), n = p.length, gap = Math.hypot(p[0]! - p[n - 2]!, p[1]! - p[n - 1]!), role = s.role
    if (role === 'spark' || (!role && d < D * 0.07)) { if (role || my < 0.55) { v.sparks.push([b.x + b.w / 2, b.y + b.h / 2]); v.ks.add(k) } continue }
    const low = told ? b.y + b.h / 2 > told[1]! + told[3]! * 0.8 : my > 0.5, line = !s.closed && straight(s) > 0.9, t = through(p)
    if (role !== 'flame') {
      // a line under everything is the ground, a flat ring round everything the hearth
      if (line && b.w > B.w * 0.8 && b.h < B.h * 0.1 && at(b.y) > 0.9 && ink.length > 3) { v.ground.push(k); continue }
      if (!role && my > 0.55 && b.w > B.w * 0.6 && b.h < b.w * 0.55 && b.h > b.w * 0.12 && (s.closed || gap < d * 0.15) && !wound(s) && ink.filter((q) => q.k !== k && q.s.box.x + q.s.box.w / 2 > b.x && q.s.box.x + q.s.box.w / 2 < b.x + b.w && q.s.box.y + q.s.box.h > b.y).length > 2) { v.ring = b; v.ks.add(k); continue }
      if (low && !line && wound(s) && b.h < B.h * 0.45 && area_(hull(p)) > D * D * 0.01) { v.heaps.push(b); v.ks.add(k); continue }
      if (line && (role === 'log' || (my > 0.5 && (Math.abs(p[n - 2]! - p[0]!) > b.h * 0.35 || my > 0.62)))) { v.logs.push({ a: t.a, b: t.b, w: thin, ks: [k], face: 0, drawn: true }); v.ks.add(k); continue }
      const h = hull(p), full = area_(h)
      if (!line && full > D * D * 0.0015) {
        const long = t.l > t.w * 1.55, round = d < D * 0.3 && !long && (s.closed || gap < d * 0.5) || (d < D * 0.2 && t.l < t.w * 2.1 && (s.closed || gap < d * 0.5)), shut = s.closed || gap < d * 0.75
        if (role === 'stone' || (low && round && my > 0.6)) { loops.push({ x: b.x + b.w / 2, y: b.y + b.h / 2, r: (b.w + b.h) / 4, k, p }); continue }
        if (role === 'log' || (shut && at(b.y) > 0.2 && ((long && my > 0.52 && at(b.y + b.h) > 0.7) || (my > 0.62 && at(b.y) > 0.4)))) { if ((full / t.l) > D * 0.23 && !role) { v.heaps.push(b); v.ks.add(k); continue } v.logs.push({ a: t.a, b: t.b, w: clamp(Math.min(t.w, (full / t.l) * 1.12), thin * 0.8, t.l * 0.45), ks: [k], face: 0, drawn: true }); v.ks.add(k); continue }
      }
      if (my > 0.72 && b.h < B.h * 0.35) continue
    }
    fires.push({ k, p, b }); v.ks.add(k)
  }
  // small rings at the end of a log are its cut face, the others are stones
  for (const l of loops) {
    const of = v.logs.find((g) => Math.min(apart(g.a, [l.x, l.y]), apart(g.b, [l.x, l.y])) < Math.max(g.w, l.r * 1.4) && l.r < g.w * 1.1)
    if (of) { of.face = apart(of.a, [l.x, l.y]) < apart(of.b, [l.x, l.y]) ? 0 : 1; of.ks.push(l.k) } else v.stones.push({ x: l.x, y: l.y, rx: Math.max(l.r * 0.7, box(path(l.p)).w / 2), ry: Math.max(l.r * 0.6, box(path(l.p)).h / 2), p: l.p })
    v.ks.add(l.k)
  }
  for (const l of v.logs) if (!l.ks[1]) l.face = l.a[1] > l.b[1] + l.w * 0.2 ? 0 : l.b[1] > l.a[1] + l.w * 0.2 ? 1 : 1
  /* the fire */
  const F = fires.length ? fires.map((f) => f.b).reduce(joined) : told ? { x: told[0]!, y: told[1]!, w: told[2]!, h: told[3]! } : null
  if (F) v.box = F
  for (const { p, b } of fires) {
    const n = p.length, gap = Math.hypot(p[0]! - p[n - 2]!, p[1]! - p[n - 1]!), full = area_(p), len = Math.hypot(b.w, b.h), mid = F!.y + F!.h * 0.5
    if (full < len * len * 0.06) {
      // one line that goes up: a tongue licks along it
      const up = p[1]! > p[n - 1]! ? p : reversed(p), q = evenly(up, 10)
      v.tongues.push(band(q, (t) => clamp(len * 0.2, 7, 60) * Math.sin(Math.PI * Math.min(1, 0.22 + t * 0.78)) ** 0.9 + 0.6))
    } else if (gap < b.w * 0.5 || (p[1]! > mid && p[n - 1]! > mid)) v.tongues.push(p)
    else arcs.push(p)
  }
  if (arcs.length === 1 && !v.tongues.length) v.tongues.push(arcs.pop()!)
  if (arcs.length && F) {
    // drawn in pieces: what they stand round together
    const n = 36, top = new Float64Array(n).fill(1e9), foot = Math.max(...arcs.map((p) => Math.max(p[1]!, p[p.length - 1]!)), F.y + F.h * 0.9), A = arcs.map((p) => box(path(p))).reduce(joined)
    for (const p of arcs) for (let k = 0; k + 3 < p.length; k += 2) { const x0 = ((p[k]! - A.x) / A.w) * (n - 1), x1 = ((p[k + 2]! - A.x) / A.w) * (n - 1); for (let j = Math.ceil(Math.min(x0, x1)); j <= Math.min(n - 1, Math.max(x0, x1)); j++) top[j] = Math.min(top[j]!, lerp(p[k + 1]!, p[k + 3]!, x1 === x0 ? 0 : (j - x0) / (x1 - x0))) }
    const q: number[] = []; for (let j = 0; j < n; j++) if (top[j]! < 1e8) q.push(A.x + (j / (n - 1)) * A.w, top[j]!)
    if (q.length > 5) v.tongues.push([...q, A.x + A.w * 0.72, foot, A.x + A.w * 0.28, foot])
  }
  v.tongues.sort((p, q) => area_(q) - area_(p))
  // a flame within a flame is its heart
  const big = v.tongues[0]
  if (big) { const out = [big]; for (const p of v.tongues.slice(1)) { let n = 0, m = 0; for (let k = 0; k < p.length; k += 6) { m++; if (within(big, p[k]!, p[k + 1]!)) n++ } if (n > m * 0.75 && area_(p) < area_(big) * 0.75) v.inner.push(p); else out.push(p) } v.tongues = out }
  return v
}

/** The parts of an outline above a height, each from end to end: at its foot a fire has no edge. */
function open(p: number[], y: number): number[][] {
  const n = p.length / 2, low = (k: number) => p[(k % n) * 2 + 1]! > y, out: number[][] = []
  let from = 0; while (from < n && !low(from)) from++
  if (from === n) return [[...p, p[0]!, p[1]!]]
  let run: number[] = []
  for (let k = from; k <= from + n; k++) if (low(k)) { if (run.length > 5) out.push(run); run = [] } else run.push(p[(k % n) * 2]!, p[(k % n) * 2 + 1]!)
  return out
}

/** What of a line can still be seen when all these shapes from number `from` on lie in front of it. */
function bare(p: number[], solid: { p: number[]; b: Box }[], from: number): number[][] {
  const b = box(p), front = solid.slice(from).filter((s) => s.b.x < b.x + b.w && s.b.x + s.b.w > b.x && s.b.y < b.y + b.h && s.b.y + s.b.h > b.y), out: number[][] = []
  if (!front.length) return [p]
  let run: number[] = []
  for (let k = 0; k < p.length; k += 2) { const x = p[k]!, y = p[k + 1]!; if (front.some((s) => x > s.b.x && x < s.b.x + s.b.w && y > s.b.y && y < s.b.y + s.b.h && within(s.p, x, y))) { if (run.length > 2) out.push(run); run = [] } else run.push(x, y) }
  if (run.length > 2) out.push(run)
  return out
}

/** The outline of a fire: tips stay sharp, everything between them flows. */
function flicker(p: number[], im: number): number[] {
  const b = box(path(p)), q = Array.from(resample(path(p), Math.max(5, Math.hypot(b.w, b.h) / 34), true)), n = q.length / 2, y = (k: number) => q[(((k % n) + n) % n) * 2 + 1]!, tip = new Uint8Array(n)
  for (let k = 0; k < n; k++) if (y(k) <= y(k - 1) && y(k) < y(k + 1) && y(k - 3) - y(k) > b.h * 0.035 && y(k + 3) - y(k) > b.h * 0.035) tip[k] = 1
  let a = q
  for (let r = 0; r < 3; r++) { const c = a.slice(); for (let k = 0; k < n; k++) if (!tip[k]) for (const j of [0, 1]) c[k * 2 + j] = lerp(a[k * 2 + j]!, (a[((k + n - 1) % n) * 2 + j]! + a[((k + 1) % n) * 2 + j]!) / 2, 0.25 + 0.35 * im); a = c }
  return a
}

interface Licks { /** the outline, cut open between the tongues */ p: number[]; tips: { x: number; y: number; f: number }[]; /** where two tongues part, one fewer than the tips */ dips: Spot[]; b: Box; foot: Spot; half: number }
/** From a tip down to the place where two tongues part (or up again): narrow at the tip, full below, and all of them bent by the same wind. */
function lick(from: Spot, to: Spot, wide: number, sway: number, n: number): number[] {
  const up = to[1] < from[1], t = up ? to : from, d = up ? from : to, h = d[1] - t[1], s = Math.sign(d[0] - t[0]) || 1, bend = sway * Math.min(wide * 0.45, wide * 0.16 + h * 0.09), c1: Spot = [t[0] + wide * 0.02 * s - bend, t[1] + h * 0.4], c2: Spot = [d[0] - s * wide * 0.12 + bend * 0.75, d[1] - h * 0.36], q: number[] = []
  for (let k = 0; k <= n; k++) { const v = up ? 1 - k / n : k / n, u = 1 - v, a = u * u * u, b = 3 * u * u * v, c = 3 * u * v * v, z = v * v * v; q.push(a * t[0] + b * c1[0] + c * c2[0] + z * d[0], a * t[1] + b * c1[1] + c * c2[1] + z * d[1]) }
  return q
}
/**
 * A fire is not one body but tongues. The outline they drew stays the bound: the tips lie on it and its two sides stay,
 * but between the tips it opens far down. Where the outline has too few tips for its breadth, more come up to its edge.
 */
function licks(ring: number[], im: number, sway: number, r: (k: number) => number): Licks | null {
  const b = box(path(ring)), n = ring.length / 2, low = b.y + b.h * 0.84
  if (n < 16 || b.w < b.h * 0.34 || Math.min(b.w, b.h) < 24 || im < 0.02) return null
  let a = 0; for (let k = 0, j = n - 1; k < n; j = k++) a += ring[j * 2]! * ring[k * 2 + 1]! - ring[k * 2]! * ring[j * 2 + 1]!
  const p = a > 0 ? ring : reversed(ring), y_ = (k: number) => p[(k % n) * 2 + 1]!
  // the longest stretch above the foot, from left to right
  let from = -1, len = 0; for (let k = 0; k < n; k++) { if (y_(k) > low || y_(k + n - 1) <= low) continue; let m = 0; while (m < n && y_(k + m) <= low) m++; if (m > len) { len = m; from = k } }
  if (from < 0 || len < 9) return null
  const x = (k: number) => p[((from + k) % n) * 2]!, y = (k: number) => y_(from + k)
  if (x(len - 1) - x(0) < b.w * 0.2) return null
  let l = 0, z = len - 1; const tips: { k: number; f: number }[] = []
  for (let k = 2; k < len - 2; k++) if (y(k) <= y(k - 1) && y(k) < y(k + 1) && y(Math.max(0, k - 3)) - y(k) > b.h * 0.03 && y(Math.min(len - 1, k + 3)) - y(k) > b.h * 0.03) { const q = tips[tips.length - 1]; if (q && x(k) - x(q.k) < b.w * 0.1) { if (y(k) < y(q.k)) q.k = k } else tips.push({ k, f: 1 }) }
  if (!tips.length) { let k = 0; for (let j = 0; j < len; j++) if (y(j) < y(k)) k = j; tips.push({ k, f: 1 }) }
  for (let k = 0; k < tips[0]!.k; k++) if (x(k) < x(l)) l = k
  for (let k = len - 1; k > tips[tips.length - 1]!.k; k--) if (x(k) > x(z)) z = k
  // more of them where there is room; a new one opens little by little
  const G = clamp(b.h * 0.34, b.w * 0.17, b.w * 0.4)
  for (let round = 0; round < 2; round++) {
    const at = [{ k: l, f: 1, end: true }, ...tips.map((t) => ({ ...t, end: false })), { k: z, f: 1, end: true }]
    for (let j = 0; j + 1 < at.length; j++) {
      const u = at[j]!, v = at[j + 1]!, dx = x(v.k) - x(u.k), need = u.end || v.end ? G * 0.62 : G * 1.25, want = x(u.k) + dx * (u.end ? 0.3 : v.end ? 0.7 : 0.42 + 0.16 * r(j + round * 7)); if (dx < need) continue
      let k = u.k; while (k < v.k && x(k) < want) k++
      const f = ramp(need, need * 1.45, dx) * ramp(b.y + b.h * 0.68, b.y + b.h * 0.5, y(k)) * Math.min(u.f, v.f)
      if (f > 0.03 && k > u.k + 1 && k < v.k - 1 && tips.length < 8) tips.push({ k, f })
    }
    tips.sort((q, w) => q.k - w.k)
  }
  if (tips.length < 2) return null
  const out: number[] = [], dips: Spot[] = [], base = b.y + b.h, mx = b.x + b.w / 2
  for (let k = 0; k <= tips[0]!.k; k++) out.push(x(k), y(k))
  for (let j = 0; j + 1 < tips.length; j++) {
    const u = tips[j]!, v = tips[j + 1]!, A: Spot = [x(u.k), y(u.k)], Z: Spot = [x(v.k), y(v.k)], dx = Z[0] - A[0], top = Math.max(A[1], Z[1]); let drawn = 0; for (let k = u.k; k <= v.k; k++) drawn = Math.max(drawn, y(k))
    const V: Spot = [lerp(lerp(A[0], Z[0], 0.5 + 0.18 * clamp(((Z[1] - A[1]) / b.h) * 2, -1, 1)), mx, 0.14), lerp(top, base, 0.58 + 0.2 * r(20 + j))], deep = im * Math.min(u.f, v.f) * ramp(0, b.h * 0.12, V[1] - drawn)
    if (dx < 5 || deep < 0.02) { for (let k = u.k + 1; k <= v.k; k++) out.push(x(k), y(k)); dips.push([V[0], Math.max(drawn, V[1])]); continue }
    const goal = [...lick(A, V, dx, sway, 9), ...lick(V, Z, dx, sway, 9).slice(2)], m = goal.length / 2
    for (let k = 1; k < m; k++) { const s = u.k + (k / (m - 1)) * (v.k - u.k), q = Math.min(v.k - 1, Math.floor(s)), t = s - q; out.push(lerp(lerp(x(q), x(q + 1), t), goal[k * 2]!, deep), lerp(lerp(y(q), y(q + 1), t), goal[k * 2 + 1]!, deep)) }
    dips.push([V[0], lerp(drawn, V[1], deep)])
  }
  for (let k = tips[tips.length - 1]!.k + 1; k < len; k++) out.push(x(k), y(k))
  for (let k = len; k < n; k++) out.push(x(k), y(k))
  let fx = 0, fn = 0, f0 = 1e9, f1 = -1e9; for (let k = 0; k < n; k++) if (p[k * 2 + 1]! > base - b.h * 0.12) { fx += p[k * 2]!; fn++; f0 = Math.min(f0, p[k * 2]!); f1 = Math.max(f1, p[k * 2]!) }
  return { p: out, tips: tips.map((t) => ({ x: x(t.k), y: y(t.k), f: t.f })), dips, b, foot: [fx / Math.max(1, fn), base - b.h * 0.02], half: Math.max((f1 - f0) / 2, b.w * 0.12) }
}
/** The same tongues again, lower and slimmer, inside themselves: k is how high they reach. */
/** `down` is how far below the drawn fire the wood lies: its heart starts there. */
function kernel(v: Licks, k: number, sway: number, down: number): number[] {
  const { tips, dips, half, b } = v, foot: Spot = [v.foot[0], v.foot[1] + down], m = tips.length, wide = b.w / m, hw = half * (0.35 + 0.6 * k), q: number[] = [foot[0] - hw, foot[1]], root = (j: number) => ((j ? dips[j - 1]![0] : foot[0] - half) + (j < m - 1 ? dips[j]![0] : foot[0] + half)) / 2
  let last: Spot = [foot[0] - hw, foot[1] - b.h * 0.05]; q.push(...last)
  for (let j = 0; j < m; j++) {
    const t = tips[j]!, x0 = lerp(root(j), foot[0], 0.2), T: Spot = [lerp(x0, t.x, k), lerp(foot[1] - b.h * 0.06, t.y, k * (0.55 + 0.45 * t.f))], d = dips[j], next: Spot = d ? [lerp(d[0], foot[0], 0.15), Math.max(T[1] + b.h * 0.02, lerp(d[1], foot[1], 0.45 + 0.3 * (1 - k)))] : [foot[0] + hw, foot[1] - b.h * 0.05]
    q.push(...lick(last, T, wide * 0.7, sway, 7).slice(2), ...lick(T, next, wide * 0.7, sway, 7).slice(2)); last = next
  }
  q.push(foot[0] + hw, foot[1])
  return q
}

export function campfire(e: Easel, o: SceneObject, i: number) {
  const ink = inkOf(e, o)
  if (!ink.length) return rest(e, o, i, e.role('wood'), () => false)
  const B = ink.map(({ s }) => s.box).reduce(joined), D = Math.hypot(B.w, B.h), im = arrive(e, 0.05, 0.5), g = arrive(e, 0.2, 0.6), more = arrive(e, 0.4, 0.8), r = dice(e, o), v = readFire(o, ink, B), F = v.box, night = e.scene.night, power = 0.4 + 0.6 * night, foot = B.y + B.h, W = Math.max(F.w, B.w * 0.6, 14)
  const dyed = (ks: number[]) => { const q = ink.find(({ k, s }) => ks.includes(k) && !s.neutral); return q ? e.tinted(q.s.color) : null }, logInk = v.logs.flatMap((l) => l.ks), hot = dyed(ink.filter(({ k }) => v.ks.has(k) && !logInk.includes(k)).map(({ k }) => k)), warm = e.role('sunGlow'), fire = hot ? mix(hot, e.role('sun'), 0.2) : mix(e.role('sun'), e.role('heart'), 0.42), wood = dyed(logInk) ?? mix(e.role('wood'), e.role('trunk'), 0.22), line = clamp(D * 0.011, 2.6, 5)
  const base = v.tongues.length ? F.y + F.h : foot - B.h * 0.2, cx = F.x + F.w / 2, wood0 = v.logs.length ? v.logs.flatMap((l) => [l.a[1], l.b[1]]).reduce((m, y) => m + y / (v.logs.length * 2), 0) : base, hearth = clamp(Math.max(base, wood0), F.y + F.h * 0.7, foot), fy = hearth - Math.min(F.h, D * 0.4) * 0.45, land = floor(e, foot)

  /* its light on the ground, at night. What it does to the air is left to the painters, who know where the lamps are: fire stands before trees and tents, and a halo of ours would hide them */
  // hands that draw every edge (Leonardo, Michelangelo) would make a carpet of the light on the grass
  const dusk = handmade(e) ? 0 : ramp(0.25, 0.7, night), pool = clamp(W * 1.5, 40, 380), py = Math.min(foot, hearth + D * 0.1), soil = e.soil(cx, py)
  if (dusk > 0.03) e.shade({ paths: [curve(Array.from({ length: 11 }, (_, k) => { const a = (k / 11) * Math.PI * 2, q = pool * (0.9 + 0.2 * r(300 + k)); return [cx + Math.cos(a) * q, py + Math.sin(a) * q * 0.27] }).flat(), true, 4)], color: mix(soil, mix(warm, fire, 0.25), 0.6 * dusk), color2: soil, grad: [cx, py, pool * 0.12, pool * 0.92], radial: true, mat: Material.ground, detail: 0.35, flow: { mode: 'contour', force: 0.6 } })
  // ash
  const bed = clamp(W * 0.52, 14, 240)
  e.shade({ paths: [ellipse(cx, hearth + D * 0.02, bed, bed * 0.26, 0, 30)], color: mix(mix(land, e.role('shadow'), 0.62), fire, 0.3 * im), color2: mix(land, e.role('shadow'), 0.4), grad: [cx, hearth, bed * 0.2, bed], radial: true, mat: Material.shadow, detail: 0.5 })

  // whoever draws only lines would show every edge that the fire hides: each waits until all that lies in front of it is known
  const solid: { p: number[]; b: Box }[] = [], edges: { p: number[]; at: number; w: number; c: RGB; a: number; role?: 'detail' }[] = [], cover = (p: ArrayLike<number>) => { const q = Array.from(p); solid.push({ p: q, b: box(q) }) }, edge = (p: ArrayLike<number>, w: number, c: RGB, a = 1, role?: 'detail') => { edges.push({ p: Array.from(p), at: solid.length, w, c, a, role }) }

  /* stones: those that were drawn, else a ring of them */
  const stones: (Stone & { g: number; back: boolean })[] = v.stones.map((s) => ({ ...s, g: 1, back: s.y < hearth }))
  const ring = v.ring ? { x: v.ring.x + v.ring.w / 2, y: v.ring.y + v.ring.h / 2, rx: v.ring.w / 2, ry: v.ring.h / 2 } : !v.stones.length && D > 90 ? { x: cx, y: hearth + D * 0.035, rx: Math.max(bed * 1.08, B.w * 0.48), ry: Math.max(bed * 1.08, B.w * 0.48) * 0.27 } : null, rg = v.ring ? Math.max(0.5, im) : more
  if (ring && rg > 0.04) { const n = Math.round(clamp(ring.rx / 13, 9, 13)); for (let k = 0; k < n; k++) { const a = ((k + 0.5 + 0.3 * (r(70 + k) - 0.5)) / n) * Math.PI * 2, x = ring.x + Math.cos(a) * ring.rx, y = ring.y + Math.sin(a) * ring.ry, q = ((ring.rx * Math.PI) / n) * (0.62 + 0.3 * r(90 + k)) * (0.85 + 0.15 * Math.sin(a)); stones.push({ x, y, rx: q, ry: q * (0.62 + 0.14 * r(110 + k)), p: null, g: rg, back: Math.sin(a) < 0.1 }) } }
  const stone = (s: Stone & { g: number }, n: number) => {
    const c = tone(e, e.role('stone'), 0.3 * (r(130 + n) - 0.5)), p = s.p ? path(s.p) : curve(Array.from({ length: 7 }, (_, k) => { const a = (k / 7) * Math.PI * 2 + 0.4 * r(150 + n), q = 0.88 + 0.2 * r(160 + n * 7 + k); return [s.x + Math.cos(a) * s.rx * q, s.y + Math.sin(a) * s.ry * q] }).flat(), true, 3), dx = cx - s.x, dy = fy - s.y, l = Math.hypot(dx, dy) || 1, land_ = floor(e, s.y)
    e.fill({ paths: [p], color: come(land_, mix(tone(e, c, 0.3), mix(warm, fire, 0.3), 0.55 * power), s.g), color2: come(land_, tone(e, c, -0.95), s.g), grad: [s.x + (dx / l) * s.rx, s.y + (dy / l) * s.ry, s.x - (dx / l) * s.rx * 0.8, s.y - (dy / l) * s.ry * 0.8], mat: Material.stone, bulge: 0.55, detail: 0.75 })
    cover(p)
    if (s.rx > 7) edge([...p, p[0]!, p[1]!], line * 0.7, e.look.contour(c, night), 0.8 * s.g)
  }
  stones.sort((a, b) => a.y - b.y)
  for (const [n, s] of stones.entries()) if (s.back) stone(s, n)

  /* wood */
  const logs = v.logs.slice(), made: Log[] = [], lay = (x0: number, y0: number, x1: number, y1: number, w: number) => made.push({ a: [x0, y0], b: [x1, y1], w, ks: [], face: y0 > y1 ? 0 : 1, drawn: false })
  if (v.heaps.length) { const h = v.heaps.reduce(joined), w = clamp(h.h * 0.36, D * 0.045, D * 0.09); lay(h.x + h.w * 0.06, h.y + h.h * 0.3, h.x + h.w * 0.9, h.y + h.h * 0.62, w); lay(h.x + h.w * 0.95, h.y + h.h * 0.25, h.x + h.w * 0.12, h.y + h.h * 0.7, w * 0.95); lay(h.x + h.w * 0.02, h.y + h.h * 0.75, h.x + h.w * 0.98, h.y + h.h * 0.8, w) }
  else if (!logs.length) { const q = clamp(W * 0.46, 20, 200), w = clamp(D * 0.075, 8, 34), y = Math.max(hearth, Math.min(foot, hearth + w)); lay(cx - q, y + w * 0.55, cx + q * 0.55, y - w * 0.7, w); lay(cx + q * 1.02, y + w * 0.5, cx - q * 0.5, y - w * 0.75, w * 0.95); lay(cx - q * 0.62, y + w * 0.95, cx + q * 0.66, y + w * 1.02, w) }
  for (const l of made) logs.push(l)
  logs.sort((a, b) => a.a[1] + a.b[1] - b.a[1] - b.b[1])
  const front = logs.length > 1 ? logs[logs.length - 1]! : null
  const log = (l: Log, n: number) => {
    const s = l.drawn || v.heaps.length ? 1 : g
    if (s < 0.03) return
    const dx = l.b[0] - l.a[0], dy = l.b[1] - l.a[1], len = Math.hypot(dx, dy) || 1, ux = dx / len, uy = dy / len, nx = -uy, ny = ux, up = nx * (cx - (l.a[0] + l.b[0]) / 2) + ny * (fy - (l.a[1] + l.b[1]) / 2) > 0 ? 1 : -1, w = l.w, mx = (l.a[0] + l.b[0]) / 2, my = (l.a[1] + l.b[1]) / 2, c = tone(e, wood, 0.3 * (r(200 + n) - 0.6)), cut = Math.min(w * 0.24, len * 0.08), back = floor(e, my)
    const A: Spot = l.face === 0 ? [l.a[0] + ux * cut, l.a[1] + uy * cut] : l.a, Z: Spot = l.face === 1 ? [l.b[0] - ux * cut, l.b[1] - uy * cut] : l.b, bow = (r(220 + n) - 0.5) * w * 0.35 * im, half = w / 2, pt = (t: number, h: number): Spot => { const q = Math.sin(Math.PI * t) * bow, k = h * half * (1 + 0.07 * Math.sin(t * 9 + n) * im); return [lerp(A[0], Z[0], t) + nx * (k + q), lerp(A[1], Z[1], t) + ny * (k + q)] }
    const row = (h: number) => [0, 0.2, 0.4, 0.6, 0.8, 1].flatMap((t) => pt(t, h)), body = [...row(1), ...reversed(row(-1))], lit: Spot = [mx + nx * up * half, my + ny * up * half], dim: Spot = [mx - nx * up * half, my - ny * up * half]
    e.fill({ paths: [path(body)], color: come(back, mix(tone(e, c, 0.35), fire, 0.42 * power * im), s), color2: come(back, tone(e, c, -0.75), s), grad: [...lit, ...dim], mat: Material.wood, bulge: 0.45, detail: 0.7, flow: { mode: 'angle', at: [Math.atan2(uy, ux)], force: 0.9 } })
    cover(body)
    if (w > 9 && im > 0.05) for (const [h, t0, t1] of [[-0.3 * up, 0.08, 0.6], [0.35 * up, 0.35, 0.93]] as const) edge([0, 0.33, 0.66, 1].flatMap((t) => pt(lerp(t0, t1, t), h + 0.08 * Math.sin(t * 7))), line * 0.6, tone(e, c, -1.3), 0.7 * im * s, 'detail')
    for (const h of [1, -1]) edge(row(h), line * 0.85, e.look.contour(c, night), s)
    // the cut end with its rings
    const E = l.face === 0 ? A : Z, O = l.face === 0 ? Z : A, turn = Math.atan2(uy, ux), pale = mix(mix(c, e.role('sand'), 0.55), fire, 0.16 * power)
    if (w > 6) { const f = ellipse(E[0], E[1], w * 0.3, half * 1.02, turn, 18); e.fill({ paths: [f], color: come(back, tone(e, pale, 0.4), s), color2: come(back, tone(e, pale, -0.3), s), grad: [...lit, ...dim], mat: Material.object, detail: 0.9 }); cover(f); edge([...f, f[0]!, f[1]!], line * 0.8, e.look.contour(c, night), s); if (w > 13 && logs.length < 8) { const q = ellipse(E[0], E[1], w * 0.14, half * 0.5, turn, 14); edge([...q, q[0]!, q[1]!], line * 0.55, tone(e, c, -0.6), 0.75 * s * im, 'detail') } }
    edge([O[0] + nx * half, O[1] + ny * half, O[0] - ux * cut * (l.face === 0 ? -0.8 : 0.8), O[1] - uy * cut * (l.face === 0 ? -0.8 : 0.8), O[0] - nx * half, O[1] - ny * half], line * 0.8, e.look.contour(c, night), s)
  }
  for (const [n, l] of logs.entries()) if (l !== front) log(l, n)

  /* fire */
  const has = v.tongues.length > 0, air = e.behind(F.y + F.h * 0.4), fs = has ? 1 : g
  if (!has) v.tongues.push(curve([cx - W * 0.26, hearth, cx - W * 0.3, hearth - D * 0.14, cx - W * 0.17, hearth - D * 0.24, cx - W * 0.1, hearth - D * 0.16, cx, hearth - D * 0.4, cx + W * 0.1, hearth - D * 0.18, cx + W * 0.2, hearth - D * 0.28, cx + W * 0.28, hearth - D * 0.12, cx + W * 0.24, hearth], true, 3) as unknown as number[])
  // a lamp's light, not the sun's: that one goes down at night in every paintbox, and snow turns blue
  const blaze = hot ? mix(hot, e.role('windowLit'), 0.55) : e.role('windowLit'), white = e.role('star'), sway = r(230) < 0.5 ? -1 : 1, split = v.tongues.slice(0, 12).map((p, n) => { const q = flicker(p, im); return { q, v: licks(q, im, sway, (k) => r(600 + n * 40 + k)) } }), shapes = split.map(({ q, v: l }) => l?.p ?? q), warmest = mix(blaze, white, 0.4)
  // drawn above its wood: the foot of the fire goes down to it
  const big = split[0]!.v, sink = has && big ? clamp(hearth - big.b.y - big.b.h, 0, D * 0.4) * im : 0
  if (big && sink > 1) { const y1 = big.b.y + big.b.h, y0 = y1 - big.b.h * 0.3; shapes[0] = big.p.map((q, k) => (k % 2 && q > y0 ? q + sink * ((q - y0) / (y1 - y0)) ** 1.5 : q)) }
  // and if it is no body but a few licks, something of ours burns in the gap
  if (has && im > 0.05 && sink <= 1 && hearth > base + D * 0.015) { const w = Math.min(F.w * 0.3, bed * 0.8), q = curve([cx - w * 1.1, hearth + D * 0.01, cx - w * 1.15, lerp(hearth, base, 0.5), cx - w * 0.9, base - F.h * 0.12, cx, base - F.h * 0.2, cx + w * 0.9, base - F.h * 0.12, cx + w * 1.15, lerp(hearth, base, 0.5), cx + w * 1.1, hearth + D * 0.01], true, 3); e.fill({ paths: [q], color: come(air, mix(fire, blaze, 0.45), im), color2: come(air, mix(fire, blaze, 0.15), im), grad: [cx, hearth, cx, base], mat: Material.light, detail: 0.7, glow: 0.6 * im, flow: { mode: 'flame', at: [cx, hearth, F.y], force: 0.9 } }) }
  const sized = shapes.map((p, n) => ({ p, b: box(path(p)), v: split[n]!.v }))
  for (const { p } of sized) cover(p)
  for (const { p, b } of sized) { const mx = b.x + b.w / 2; e.fill({ paths: [path(p)], color: come(air, mix(fire, blaze, 0.5), fs), color2: come(air, tone(e, mix(fire, e.role('heart'), 0.32), 0.1), fs), grad: [mx, b.y + b.h, mx, b.y + b.h * 0.08], mat: Material.light, bulge: 0.2, detail: 0.7, glow: 0.8 * fs, flow: { mode: 'flame', at: [mx, b.y + b.h, b.y], force: 0.9 } }) }
  // brighter toward the wood: the same fire again, smaller, or the heart that they drew themselves
  const down = has ? Math.max(0, hearth - base) * im : 0, within_ = (p: number[], b: Box, x: number, y: number) => { const mx = lerp(b.x + b.w / 2, clamp(cx, b.x, b.x + b.w), 0.4), low = b.y + b.h; return p.map((q, k) => (k % 2 ? low + (q - low) * y - b.h * 0.015 : mx + (q - mx) * x)) }
  const heart = v.inner.slice(0, 4).map((p) => { const q = flicker(p, im), l = licks(q, im, sway, (k) => r(560 + k)); return { p: l?.p ?? q, b: box(path(q)) } })
  if (im > 0.05 || heart.length) {
    const mids = heart.length ? heart : sized.filter(({ b }) => b.w > 12).map(({ p, b, v: l }) => ({ p: l ? kernel(l, 0.7, sway, Math.min(down, Math.max(0, hearth - l.b.y - l.b.h))) : within_(p, b, 0.68, 0.7), b })), k = heart.length ? 1 : im
    for (const { p, b } of mids) { const q = box(path(p)), mx = q.x + q.w / 2; e.fill({ paths: [path(p)], color: come(fire, warmest, k), color2: come(fire, mix(mix(fire, blaze, 0.6), e.role('sun'), 0.3), k), grad: [mx, q.y + q.h, mx, q.y], mat: Material.light, detail: 0.8, glow: 0.95 * k, flow: { mode: 'flame', at: [mx, b.y + b.h, b.y], force: 0.9 } }) }
    if (sized.length < 6) for (const { p, b, v: l } of sized) if (b.h > 50 && b.w > 30) { const q = l ? kernel(l, 0.42, sway, Math.min(down, Math.max(0, hearth - l.b.y - l.b.h))) : within_(p, b, 0.36, 0.42), z = box(path(q)), mx = z.x + z.w / 2; e.fill({ paths: [path(q)], color: come(blaze, mix(warmest, white, 0.55), im), color2: come(blaze, warmest, im), grad: [mx, z.y + z.h, mx, z.y], mat: Material.light, detail: 0.85, glow: im, flow: { mode: 'flame', at: [mx, b.y + b.h, b.y], force: 0.9 } }) }
  }
  for (const { p, b } of [...sized, ...heart]) if (Math.hypot(b.w, b.h) > 16) for (const q of open(p, b.y + b.h * 0.86)) e.line({ pts: path(q), width: clamp(D * 0.0095, 2.2, 4), color: mix(fire, e.role('heart'), 0.16), alpha: 0.5 * fs, object: i })

  if (front) log(front, logs.length - 1)
  // small tongues that come up through the wood
  if (g > 0.05 && D > 80) for (const [k, u] of [[0, -0.5], [1, 0.08], [2, 0.56]] as const) { const x = cx + u * Math.min(bed, F.w * 0.6), h = D * (0.085 + 0.05 * r(240 + k)) * g, w = h * 0.5, y = hearth + D * (0.012 + 0.012 * r(245 + k)), tx = x + w * (r(250 + k) - 0.5) * 0.7; e.fill({ paths: [curve([x, y, x - w * 0.5, y - h * 0.24, x - w * 0.3, y - h * 0.6, tx, y - h, x + w * 0.34, y - h * 0.55, x + w * 0.5, y - h * 0.22], true, 3)], color: come(fire, blaze, g), color2: come(fire, mix(fire, blaze, 0.25), g), grad: [x, y, x, y - h], mat: Material.light, detail: 0.9, glow: 0.8 * g, flow: { mode: 'flame', at: [x, y, y - h], force: 0.9 } }) }
  for (const [n, s] of stones.entries()) if (!s.back) stone(s, n)

  for (const l of edges) for (const q of bare(l.p, solid, l.at)) if (q.length > 3) e.line({ pts: path(q), width: l.w, color: l.c, alpha: l.a, role: l.role ?? 'contour', object: i })

  /* sparks */
  const fly: Float32Array[] = v.sparks.map(([x, y], k) => ellipse(x, y, clamp(D * 0.011, 3, 7), clamp(D * 0.011, 3, 7), r(k), 8))
  if (more > 0.05 && D > 80) for (let k = 0; k < 9; k++) { const t = r(260 + k), a = (r(270 + k) - 0.5) * 1.1, q = F.h * (0.62 + 0.62 * t), s = clamp(D * 0.0065, 2, 4.5) * more * (1.1 - 0.5 * t); fly.push(ellipse(cx + Math.sin(a) * q * 0.75, hearth - Math.cos(a) * q, s, s * 1.3, a, 7) as Float32Array) }
  if (fly.length) e.fill({ paths: fly, color: mix(blaze, fire, 0.35), mat: Material.light, detail: 1, glow: 0.8 })
  rest(e, o, i, wood, (k) => v.ks.has(k))
}
