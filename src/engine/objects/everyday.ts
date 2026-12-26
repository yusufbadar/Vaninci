/**
 * What stands about the house and the garden: chair (and a stool), table.
 *
 * parts (all optional, board units; what is missing is read from the strokes or chosen by the painter):
 *
 *   chair     seat     x, y, x, y              the edge of the seat nearest to us, from left to right, when it was drawn as a line
 *                      or x, y four times      its corners, going round, when it was drawn as a face
 *   table     top      x, y, x, y              the front edge of the top, from left to right, when it was drawn as a line
 *                      or x, y four times      its corners, going round, when it was drawn as a face
 *
 * roles on strokes, when known: seat, back, leg, rung (chair); top, leg, cloth (table).
 */
import { mix } from '../color.ts'
import type { Easel } from '../compose.ts'
import { box, ellipse, path, resample } from '../shapes.ts'
import { Material, type Box, type RGB, type SceneObject } from '../types.ts'
import { arrive, band, clamp, clear, come, dice, dyeOf, floor, floorShadow, inkOf, lamp, largest, lerp, on, profile, rest, rod, ruled, settleRound, shapeOf, shift, simplify, spar, tone, toPolygon, within, type Ink, type Quad } from './plain.ts'

type Spot = [number, number]
const cx_ = (b: Box) => b.x + b.w / 2
const joined = (a: Box, b: Box): Box => { const x = Math.min(a.x, b.x), y = Math.min(a.y, b.y); return { x, y, w: Math.max(a.x + a.w, b.x + b.w) - x, h: Math.max(a.y + a.h, b.y + b.h) - y } }
const middling = (v: number[]) => { const q = v.slice().sort((a, b) => a - b); return q[q.length >> 1] ?? 0 }

/* ---------------------------------------------------------------- joiner's work: uprights and levels */

/** A stretch of a line that keeps going one way. An upright runs from its top to its foot, a level one from left to right. */
interface Run { k: number; up: boolean; p: number[]; a: Spot; b: Spot; len: number; /** its neighbours along the line, if they go on from it */ from: number; to: number }

/** Every line taken apart where it turns: whether they drew a chair in one go or in nine, what comes out is the same. */
function runsOf(ink: Ink[], size: number): Run[] {
  const out: Run[] = [], tol = clamp(size * 0.026, 3.5, 15)
  for (const { k, s } of ink) {
    const p = s.closed ? [...s.pts, s.pts[0]!, s.pts[1]!] : Array.from(s.pts), c = simplify(p, tol), first = out.length, cut: number[] = []
    for (let q = 0, j = 0; q < c.length; q += 2) { while (j < p.length - 2 && (p[j] !== c[q] || p[j + 1] !== c[q + 1])) j += 2; cut.push(j) }
    const parts: { up: boolean; way: number; i: number; j: number }[] = []
    for (let q = 1; q < cut.length; q++) {
      const i = cut[q - 1]!, j = cut[q]!, dx = p[j]! - p[i]!, dy = p[j + 1]! - p[i + 1]!, up = Math.abs(dy) > 0.9 * Math.abs(dx), way = Math.sign(up ? dy : dx), last = parts[parts.length - 1]
      if (Math.hypot(dx, dy) < 1) continue
      if (last && last.up === up && last.way === way) last.j = j
      else parts.push({ up, way, i, j })
    }
    const lay = (up: boolean, way: number, q: number[]) => { if (way < 0) { const r: number[] = []; for (let z = q.length - 2; z >= 0; z -= 2) r.push(q[z]!, q[z + 1]!); q = r } const n = q.length; out.push({ k, up, p: q, a: [q[0]!, q[1]!], b: [q[n - 2]!, q[n - 1]!], len: Math.hypot(q[n - 2]! - q[0]!, q[n - 1]! - q[1]!), from: out.length - 1, to: out.length + 1 }) }
    // a closed line may have been begun in the middle of a side
    const z = parts[parts.length - 1], ring = s.closed && parts.length > 2, one = ring && z!.up === parts[0]!.up && z!.way === parts[0]!.way
    parts.forEach((r, n) => { if (one && n === parts.length - 1) return; lay(r.up, r.way, one && n === 0 ? [...p.slice(z!.i, z!.j), ...p.slice(r.i, r.j + 2)] : p.slice(r.i, r.j + 2)) })
    if (out.length > first) { out[first]!.from = ring ? out.length - 1 : -1; out[out.length - 1]!.to = ring ? first : -1 }
  }
  return out
}

/** As few of its points as still tell where it goes. */
const sparse = (r: Run): number[] => { const n = r.p.length / 2, step = Math.max(1, Math.ceil(n / 9)), q: number[] = []; for (let k = 0; k < n - 1; k += step) q.push(r.p[k * 2]!, r.p[k * 2 + 1]!); q.push(...r.b); return q }

/** How far a spot is from a line. */
function off(p: ArrayLike<number>, x: number, y: number): number {
  let best = 1e9
  for (let k = 2; k < p.length; k += 2) { const ax = p[k - 2]!, ay = p[k - 1]!, dx = p[k]! - ax, dy = p[k + 1]! - ay, t = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1), 0, 1); best = Math.min(best, Math.hypot(ax + dx * t - x, ay + dy * t - y)) }
  return best
}
/** The convex shape that holds all these points. */
function hull(p: ArrayLike<number>): number[] {
  const o = Array.from({ length: p.length / 2 }, (_, k) => k).sort((a, b) => p[a * 2]! - p[b * 2]! || p[a * 2 + 1]! - p[b * 2 + 1]!), h: number[] = [], turn = (a: number, b: number, c: number) => (p[b * 2]! - p[a * 2]!) * (p[c * 2 + 1]! - p[a * 2 + 1]!) - (p[b * 2 + 1]! - p[a * 2 + 1]!) * (p[c * 2]! - p[a * 2]!)
  for (const way of [o, o.slice().reverse()]) { const from = h.length; for (const k of way) { while (h.length >= from + 2 && turn(h[h.length - 2]!, h[h.length - 1]!, k) <= 0) h.pop(); h.push(k) } h.pop() }
  return h.flatMap((k) => [p[k * 2]!, p[k * 2 + 1]!])
}
/** Highest and lowest place of a shape at x; beyond its ends, that of the end. */
function column(p: ArrayLike<number>, x: number): Spot {
  const b = box(p), X = clamp(x, b.x + b.w * 0.05, b.x + b.w * 0.95)
  let hi = 1e9, lo = -1e9
  for (let k = 0; k < p.length; k += 2) { const j = (k + 2) % p.length, ax = p[k]!, bx = p[j]!; if (ax === bx || X < Math.min(ax, bx) || X > Math.max(ax, bx)) continue; const y = lerp(p[k + 1]!, p[j + 1]!, (X - ax) / (bx - ax)); hi = Math.min(hi, y); lo = Math.max(lo, y) }
  return hi > lo ? [b.y, b.y + b.h] : [hi, lo]
}
/** A board reaches as far as the uprights that meet it: where a leg or a back stands a little beside it, it goes on to there. */
function reached(pts: number[], runs: Run[], set: Run[], B: Box, most: number, slack = 3): number[] {
  const flat = pts.length <= 4, h = flat ? pts : hull(pts), b = box(h), out = pts.slice(), least = B.h * 0.2, [, l0] = flat ? [0, pts[1]!] : column(h, b.x), [, l1] = flat ? [0, pts[3]!] : column(h, b.x + b.w)
  let x0 = b.x, x1 = b.x + b.w
  for (const r of runs) {
    if (!r.up || r.len < least || set.includes(r)) continue
    const left = r.a[0] < b.x + b.w / 2, y = clamp(left ? l0! : l1!, r.a[1], r.b[1])
    if (Math.abs(y - (left ? l0! : l1!)) > B.h * 0.12) continue
    let x = r.a[0]
    // a post comes down to the board from far above it, a leg begins there
    if (r.a[1] < b.y - B.h * 0.1) for (let k = 2; k < r.p.length; k += 2) if (r.p[k - 1]! <= y && r.p[k + 1]! >= y) { x = r.p[k]!; break }
    if (x < x0 && x > b.x - most) x0 = x
    if (x > x1 && x < b.x + b.w + most) x1 = x
  }
  // the near edge goes on as it went, and so does the far one
  const levels = set.filter((r) => !r.up).sort((p, q) => p.a[1] + p.b[1] - q.a[1] - q.b[1]), hi = levels[0], lo = levels[levels.length - 1], [h0, m0] = flat || !hi || !lo ? [l0!, l0!] : [Math.min(hi.a[1], l0!), Math.max(lo.a[1], l0!)], [h1, m1] = flat || !hi || !lo ? [l1!, l1!] : [Math.min(hi.b[1], l1!), Math.max(lo.b[1], l1!)]
  // drawn in one go round its legs, the lower edge ends where the first leg begins
  if (lo && !flat) for (const r of runs) if (r.up && r.k === lo.k && !set.includes(r) && r.len > least && r.b[1] > lo.a[1] + B.h * 0.15) { if (r.b[0] > lo.b[0] + 4 && r.a[0] < b.x + b.w + 4) out.push(b.x + b.w, lo.b[1]); if (r.b[0] < lo.a[0] - 4 && r.a[0] > b.x - 4) out.push(b.x, lo.a[1]) }
  if (x0 < b.x - slack) out.push(x0, h0, x0, m0)
  if (x1 > b.x + b.w + slack) out.push(x1, h1, x1, m1)
  return out
}
/** Four corners put in order: near left, near right, far right, far left. */
function cornered(q: number[]): Quad {
  const c: Spot[] = [0, 2, 4, 6].map((k) => [q[k]!, q[k + 1]!]), mx = c.reduce((t, v) => t + v[0], 0) / 4, my = c.reduce((t, v) => t + v[1], 0) / 4, ring = c.sort((a, b) => Math.atan2(b[1] - my, b[0] - mx) - Math.atan2(a[1] - my, a[0] - mx))
  // the side nearest to us is the lowest one, and the longer of two that are as low
  let at = 0, best = -1e9
  for (let k = 0; k < 4; k++) { const a = ring[k]!, b = ring[(k + 1) % 4]!, l = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, v = (a[1] + b[1]) / 2 + 0.35 * Math.abs(a[0] - b[0]) * (Math.abs(a[0] - b[0]) / l); if (a[0] < b[0] && v > best) { best = v; at = k } }
  return [0, 1, 2, 3].flatMap((k) => ring[(at + k) % 4]!) as Quad
}

interface Leg { /** where it meets the board */ x: number; y: number; fx: number; fy: number; p: number[]; w: number; ks: number[]; /** which corner it belongs to */ at: number; g: number; hidden?: boolean }
/** The board of a table or the seat of a chair. */
interface Board { q: Quad; p: number[]; /** drawn as a line, seen from the side */ thin: boolean; round: boolean; ks: Set<number>; edge: number[] }

/** Runs that come down to the floor and end there. Two sides of one thick leg count as one. */
function legsDown(ink: Ink[], runs: Run[], long: (r: Run) => boolean, board: ArrayLike<number>, B: Box, wide: number): Leg[] {
  const D = Math.hypot(B.w, B.h), out: Leg[] = [], gone = new Set<Run>(), small = new Set(ink.filter(({ s }) => s.closed && s.box.w < wide * 0.4 && within(board, cx_(s.box), s.box.y + s.box.h / 2)).map(({ k }) => k))
  const down = runs.filter((r) => r.up && !small.has(r.k) && r.len > B.h * 0.09 && r.b[1] > column(board, r.b[0])[0] + 2 && !runs.some((l) => !l.up && long(l) && off(l.p, r.b[0], r.b[1]) < D * 0.05) && !(r.b[1] < column(board, r.b[0])[1] + B.h * 0.04 && !within(board, r.b[0], r.b[1]) && toPolygon(board, r.b[0], r.b[1])[2] < D * 0.05))
  for (const r of down) {
    if (gone.has(r)) continue
    const at = runs.indexOf(r)
    let mate: Run | undefined
    // down one side, across the foot and up the other
    for (const j of [r.to, r.from]) { const m = runs[j]; if (!m) continue; const n = m.up ? m : m.len < wide * 0.42 ? runs[j === r.to ? m.to : m.from] : undefined; if (n && n !== r && n.up && n.k === r.k && down.includes(n) && !gone.has(n) && Math.abs(n.b[1] - r.b[1]) < B.h * 0.12 && Math.hypot(n.b[0] - r.b[0], n.b[1] - r.b[1]) < wide * 0.4) { mate = n; break } }
    const cut = (u: Run): number[] => { const [hi, lo] = column(board, u.a[0]);  if (u.a[1] > hi - B.h * 0.05 || within(board, u.a[0], u.a[1]) || toPolygon(board, u.a[0], u.a[1])[2] < D * 0.06) return u.p; const q: number[] = []; for (let k = 0; k < u.p.length; k += 2) if (u.p[k + 1]! >= Math.min(lo, u.b[1] - 4) - 1) q.push(u.p[k]!, u.p[k + 1]!); return q.length >= 4 ? q : u.p.slice(-4) }
    const one = cut(r), two = mate ? cut(mate) : null, n = 6, pick = (q: number[], t: number): Spot => { const m = q.length / 2 - 1, f = t * m, k = Math.min(m - 1, Math.floor(f)), v = f - k; return [lerp(q[k * 2]!, q[k * 2 + 2]!, v), lerp(q[k * 2 + 1]!, q[k * 2 + 3]!, v)] }, p: number[] = []
    let w = 0
    for (let k = 0; k <= n; k++) { const a = pick(one, k / n), b = two ? pick(two, k / n) : a; p.push((a[0] + b[0]) / 2, (a[1] + b[1]) / 2); w = Math.max(w, Math.abs(a[0] - b[0])) }
    gone.add(r); if (mate) gone.add(mate)
    if (at < 0 || !strip(r.p, 8).some((_, k, q) => !(k % 2) && (within(board, q[k]!, q[k + 1]!) || toPolygon(board, q[k]!, q[k + 1]!)[2] < D * 0.09))) continue
    const fy = Math.max(r.b[1], mate?.b[1] ?? -1e9)
    out.push({ x: p[0]!, y: p[1]!, fx: p[n * 2]!, fy, p, w, ks: mate ? [r.k, mate.k] : [r.k], at: -1, g: 1, hidden: within(board, p[n * 2]!, fy) })
  }
  return out
}

/** Every corner gets a leg: the drawn ones first, then what a joiner would add behind them. */
function footed(b: Board, legs: Leg[], g: number, tall: number): Leg[] {
  // a leg drawn a little beside the board still belongs under it
  const { q } = b, c = (k: number): Spot => [q[k * 2]!, q[k * 2 + 1]!], free = new Set([0, 1, 2, 3]), S = Math.hypot(q[2] - q[0], q[3] - q[1])
  let own = legs.slice().sort((a, z) => z.fy - a.fy).slice(0, 8)
  const take = (l: Leg, k: number) => { l.at = k; free.delete(k) }, near = (l: Leg, from: Iterable<number>) => { let best = -1, d = 1e9; for (const k of from) { const v = Math.hypot(c(k)[0] - l.x, (c(k)[1] - (l.hidden ? l.y : Math.max(l.y, c(k)[1] - S))) * 0.6); if (v < d) { d = v; best = k } } return best }
  if (b.thin) {
    own = own.sort((a, z) => a.x - z.x)
    if (own.length === 1) take(own[0]!, Math.abs(own[0]!.x - q[0]) < Math.abs(own[0]!.x - q[2]) ? 0 : 1)
    else if (own.length === 2) { take(own[0]!, 0); take(own[1]!, 1) }
    else if (own.length) { const by = [0, 1, 2, 3].sort((a, z) => c(a)[0] - c(z)[0]); if (own.length > 3) own.forEach((l, k) => { if (k < 4) take(l, by[k]!); else l.at = 1 }); else for (const l of own) take(l, near(l, free)) }
  } else {
    const ymid = (q[1] + q[3] + q[5] + q[7]) / 4, before = own.filter((l) => !l.hidden && l.y > ymid - S * 0.1 && Math.min(Math.abs(l.x - q[0]), Math.abs(l.x - q[2])) < S * 0.34)
    // two legs at the front edge are the two front ones, wherever along it they stand
    if (own.length === 2 && before.length === 2) { before.sort((a, z) => a.x - z.x); take(before[0]!, 0); take(before[1]!, 1) }
    else for (const l of own) { const k = near(l, free.size ? free : [0, 1, 2, 3]); if (Math.abs(c(k)[0] - l.x) < S * 0.38) take(l, k) }
  }
  const seen = own.filter((l) => !l.hidden), lengths = seen.map((l) => l.fy - (l.at < 0 ? l.y : Math.max(l.y, c(l.at)[1]))).filter((v) => v > 4), longest = Math.max(0, ...lengths), L = lengths.length > 1 || longest > tall * 0.45 ? middling(lengths) : tall, top = Math.min(...[0, 1, 2, 3].map((k) => c(k)[1])), low = Math.max(...[0, 1, 2, 3].map((k) => c(k)[1]))
  for (const l of own) if (l.hidden) { const [x, y] = l.at < 0 ? [l.x, l.y] : c(l.at); l.fx = l.x + (l.x - x) * 0.2; l.fy = y + L * 0.9; l.p = [l.x, l.y, l.fx, l.fy] }
  if (own.length < 4) for (const k of free) {
    const mate = b.thin ? own.find((l) => l.at === (k === 3 ? 0 : 1)) : undefined, [x, y] = c(k), m = mate && k > 1 ? c(mate.at) : null, mx = (q[0] + q[2] + q[4] + q[6]) / 4, X = m ? mate!.x + (x - m[0]) : lerp(x, mx, 0.035), Y = m ? y : y + 1, l = L * (b.thin ? (k > 1 ? 0.93 : 1) : lerp(0.86, 1, (y - top) / Math.max(1, low - top))), over = m ? mate!.fx - mate!.x : own.length ? (Math.sign(x - mx) * Math.abs(middling(own.map((v) => (v.fx - v.x) * Math.sign(v.x - mx))))) * 0.8 : 0
    own.push({ x: X, y: Y, fx: X + over * 0.9, fy: Y + l, p: [X, Y, X + over * 0.45, Y + l * 0.5, X + over * 0.9, Y + l], w: 0, ks: [], at: k, g })
  }
  return own
}

/** A turned leg, or squared timber where they drew it thick. A little of the hand that drew it stays in it. */
function post(e: Easel, i: number, l: { p: number[]; g: number }, w: number, c: RGB, im: number, back: RGB, usual: number, a = 1, z = 0.78) {
  const p = l.p, n = p.length / 2, q: number[] = []
  if (l.g < 0.03) return
  for (let k = 0; k < n; k++) { const t = k / (n - 1); q.push(lerp(p[k * 2]!, lerp(p[0]!, p[n * 2 - 2]!, t), 0.7 * im), lerp(p[k * 2 + 1]!, lerp(p[1]!, p[n * 2 - 1]!, t), 0.7 * im)) }
  if (w < usual * 1.7) return rod(e, i, strip(q, 6), w, come(back, c, l.g), im * l.g, a, z, Material.wood)
  // two sides of it are seen, the narrow one is the darker unless the light stands there
  const m = strip(q, 4), L = lamp(e), s = -L.side, ang = Math.atan2(q[n * 2 - 1]! - q[1]!, q[n * 2 - 2]! - q[0]!), flow = { mode: 'angle' as const, at: [ang] as [number], force: 0.9 }, b = box(path(q)), wide = band(m, w), edge = band(m, w * 0.3, -s * w * 0.35 * Math.sign(Math.sin(ang) || 1))
  e.fill({ paths: [path(wide)], color: come(back, tone(e, c, 0.45 * im), l.g), color2: come(back, tone(e, c, -0.15 * im), l.g), grad: [b.x, b.y, b.x + b.w * 0.2, b.y + b.h], mat: Material.wood, detail: 0.7, flow })
  if (im > 0.05) e.fill({ paths: [path(edge)], color: come(back, tone(e, c, lerp(0.3, -0.65, im)), l.g), color2: come(back, tone(e, c, lerp(0.2, -0.9, im)), l.g), grad: [b.x, b.y, b.x, b.y + b.h], mat: Material.wood, detail: 0.75, flow })
  e.line({ pts: path([...wide, wide[0]!, wide[1]!]), width: clamp(w * 0.12, 2.6, 4.5), color: e.look.contour(c, e.scene.night), alpha: l.g, closed: true, object: i })
}
/** A line in n equal steps. */
function strip(p: ArrayLike<number>, n: number): number[] { const q: number[] = [], m = p.length / 2 - 1; for (let k = 0; k <= n; k++) { const f = (k / n) * m, j = Math.min(m - 1, Math.floor(f)), v = f - j; q.push(lerp(p[j * 2]!, p[j * 2 + 2]!, v), lerp(p[j * 2 + 1]!, p[j * 2 + 3]!, v)) } return q }
/** What of a leg comes out from under the board, `low` under its edge where it stands before it. */
function below(l: Leg, face: ArrayLike<number>, low = -3, before = true): Leg {
  const F = box(face), p = strip(l.p, 24), n = p.length, x = clamp(p[0]!, F.x + F.w * 0.02, F.x + F.w * 0.98), move = x - p[0]!, lo = column(face, x)[1] + low, front = before && l.fy > lo + 8
  let from = 0
  for (let k = 0; k < n; k += 2) { p[k] = p[k]! + move * (1 - k / (n - 2)); if (front ? p[k + 1]! < lo : within(face, p[k]!, p[k + 1]!)) from = k }
  const q = p.slice(Math.min(from, n - 4))
  if (front) q[1] = Math.min(q[1]!, lo)
  else if (!from) { const [bx, by] = toPolygon(face, q[0]!, q[1]!); q[0] = bx; q[1] = by }
  return { ...l, p: q }
}

/* ---------------------------------------------------------------- table */

/** The board a table offers: a line seen from the side, or a face seen from above. */
function readTop(o: SceneObject, runs: Run[], ink: Ink[], B: Box, long: (r: Run) => boolean, given: number[] | undefined, im: number): Board {
  const levels = runs.filter((r) => !r.up && long(r)), most = Math.max(0, ...levels.map((r) => r.len)), set = levels.filter((r) => r.len > most * 0.42 && !(r.a[1] + r.b[1] > 2 * (B.y + B.h * 0.93) && runs.filter((q) => q.k === r.k).length === 1 && levels.length > 1)), touch = (l: Run, x: number, y: number) => off(l.p, x, y) < B.w * 0.07
  if (set.length) {
    const y0 = Math.min(...set.map((r) => Math.min(r.a[1], r.b[1]))), y1 = Math.max(...set.map((r) => Math.max(r.a[1], r.b[1])))
    // what lies between its near and its far edge and leads from one line to the next goes round it; a loose end does not
    let ring = y1 - y0 > B.w * 0.055 ? runs.filter((r) => !set.includes(r) && r.len > B.w * 0.05 && Math.min(r.a[1], r.b[1]) > y0 - B.h * 0.06 && Math.max(r.a[1], r.b[1]) < y1 + B.h * 0.06) : []
    for (let n = -1; n !== ring.length; ) { n = ring.length; ring = ring.filter((r) => [r.a, r.b].every(([x, y]) => set.some((l) => touch(l, x, y)) || ring.some((l) => l !== r && touch(l, x, y)))) }
    set.push(...ring)
  }
  const ks = new Set(set.map((r) => r.k)), pts = set.flatMap(sparse)
  for (const { k, s } of ink) if ((s.closed || Math.hypot(s.pts[0]! - s.pts[s.pts.length - 2]!, s.pts[1]! - s.pts[s.pts.length - 1]!) < B.w * 0.12) && s.box.w > B.w * 0.4 && s.box.y < B.y + B.h * 0.3) { for (let j = 0; j < s.pts.length; j += 2 * Math.ceil(s.pts.length / 96)) pts.push(s.pts[j]!, s.pts[j + 1]!); ks.add(k) }
  if (!pts.length) pts.push(B.x, B.y, B.x + B.w, B.y)
  const make = (p: number[]) => boardOf(p, ks, (x0, y0, x1, y1) => { const w = x1 - x0, d = lerp(0.03, 0.085, im) * w; return [x0, y0, x1, y1, x1 - w * 0.085, y1 - d, x0 + w * 0.085, y0 - d] }, given?.length === 8, given ? [] : set)
  if (given) return make(given.slice())
  const b = make(pts)
  return b.thin ? make(reached(pts, runs, set, B, B.w * 0.16)) : b
}

/** What the reader says of a board: an edge or four corners. Anything else says nothing. */
const toldOf = (p: number[] | undefined) => (p && (p.length === 4 || p.length === 8) && p.every(Number.isFinite) ? p : undefined)

function boardOf(pts: number[], ks: Set<number>, deep: (x0: number, y0: number, x1: number, y1: number) => Quad, told: boolean, set: Run[], least = 0.055): Board {
  const h = pts.length > 4 ? hull(pts) : pts, b = box(h)
  // measured straight down, so that a board that slopes is not taken for one that has depth
  let thick = 0
  if (h.length > 4) for (const t of [0.15, 0.32, 0.5, 0.68, 0.85]) { const [hi, lo] = column(h, b.x + b.w * t); thick = Math.max(thick, lo - hi) }
  if (!told && (h.length < 8 || thick < Math.max(9, b.w * least))) {
    const best = set.slice().sort((p, q) => q.len - p.len)[0], p = best ? best.p : [pts[0]!, pts[1]!, pts[pts.length - 2]!, pts[pts.length - 1]!], n = p.length, q = deep(b.x, p[1]! + ((p[n - 1]! - p[1]!) * (b.x - p[0]!)) / Math.max(20, p[n - 2]! - p[0]!), b.x + b.w, p[1]! + ((p[n - 1]! - p[1]!) * (b.x + b.w - p[0]!)) / Math.max(20, p[n - 2]! - p[0]!))
    return { q, p: Array.from(q), thin: true, round: false, ks, edge: [q[0], q[1], ...p, q[2], q[3]] }
  }
  const four = h.length > 8 ? largest(h.length > 40 ? simplify([...h, h[0]!, h[1]!], b.w * 0.012).slice(0, -2) : h, 4) : h, size = (p: ArrayLike<number>) => { let a = 0; for (let k = 0; k < p.length; k += 2) { const j = (k + 2) % p.length; a += p[k]! * p[j + 1]! - p[j]! * p[k + 1]! } return Math.abs(a / 2) }, round = h.length > 10 && size(four) < 0.8 * size(h)
  const q = round ? [b.x + b.w * 0.17, b.y + b.h * 0.83, b.x + b.w * 0.83, b.y + b.h * 0.83, b.x + b.w * 0.8, b.y + b.h * 0.17, b.x + b.w * 0.2, b.y + b.h * 0.17] as Quad : cornered(four)
  return { q, p: h, thin: false, round, ks, edge: h }
}

/** What they drew settles onto the shape it was meant to be. */
function settled(b: Board, im: number, r: (k: number) => number): number[] {
  if (b.thin) return ruled(b.q, r, 60, true, 0.006)
  if (b.round) { const s = shapeOf(path(b.p), 60); settleRound(s, 0.75 * im); return Array.from(s.p) }
  const p = Array.from(resample(path(b.p), 11, true)), n = p.length, q = b.q, t = 0.85 * im
  for (let k = 0; k < n; k += 2) { const [x, y] = toPolygon(q, p[k]!, p[k + 1]!); p[k] = lerp(p[k]!, x, t); p[k + 1] = lerp(p[k + 1]!, y, t) }
  for (let c = 0; c < 8; c += 2) { let at = 0, best = 1e9; for (let k = 0; k < n; k += 2) { const d = Math.hypot(p[k]! - q[c]!, p[k + 1]! - q[c + 1]!); if (d < best) { best = d; at = k } } p[at] = lerp(p[at]!, q[c]!, t); p[at + 1] = lerp(p[at + 1]!, q[c + 1]!, t) }
  return p
}

export function table(e: Easel, o: SceneObject, i: number) {
  const ink = inkOf(e, o)
  if (!ink.length) return rest(e, o, i, e.role('wood'), () => false)
  const B = ink.map(({ s }) => s.box).reduce(joined), D = Math.hypot(B.w, B.h), im = arrive(e, 0.05, 0.5), r = dice(e, o), runs = runsOf(ink, D), y1 = B.y + B.h, long = (l: Run) => l.len > B.w * 0.25 && !(l.len < B.w * 0.42 && (l.a[1] + l.b[1]) / 2 > y1 - B.h * 0.12), b = readTop(o, runs, ink, B, long, toldOf(o.parts.top), im), W = Math.max(20, box(b.p).w), g = arrive(e, 0.2, 0.6), face = settled(b, im, r), F = box(face), L = lamp(e)
  const drawn = legsDown(ink, runs, long, b.p, B, W), only = drawn.length === 1 && Math.abs(drawn[0]!.x - cx_(F)) < W * 0.16 && drawn[0]!.fy - drawn[0]!.y > W * 0.2, legs = only ? [{ ...drawn[0]!, at: 1 }] : footed(b, drawn, g, clamp(W * 0.5, 12, Math.max(20, 780 - b.q[1]))), feet = Math.max(...legs.map((l) => l.fy)), long_ = Math.max(8, feet - (F.y + F.h))
  const w = clamp(W * 0.05, 5, 26), th = clamp(W * 0.03, 3.5, 15) * lerp(0.6, 1, im), used = new Set<number>([...b.ks, ...drawn.flatMap((l) => l.ks)]), inside = (x: number, y: number) => within(face, x, y) || toPolygon(face, x, y)[2] < 4
  const body = dyeOf(e, o, ink.filter(({ k }) => !b.ks.has(k)).map(({ k }) => k), () => false), top0 = dyeOf(e, o, [...b.ks], inside), back = e.behind(F.y + F.h / 2), plain = clear(o.tint ? e.tinted(o.tint) : mix(e.role('wood'), e.role('sun'), 0.14), floor(e, feet), 0.14), wood = body ?? plain, board = top0 ?? wood, line = clamp(W * 0.014, 2.6, 5), contour = e.look.contour(wood, e.scene.night)

  floorShadow(e, [face, ...legs.map((l) => band(l.p, l.w || w))], Math.max(...legs.map((l) => l.fy)), 0.85)
  for (const l of legs) e.shade({ paths: [ellipse(l.fx, l.fy - 1, w * 0.85, w * 0.3, 0, 16)], color: mix(floor(e, l.fy), e.role('shadow'), 0.6 * l.g), mat: Material.shadow, detail: 0.6 })

  /* legs, those behind first */
  const order = legs.slice().sort((p, q) => p.fy - q.fy), mid = (order[0]!.fy + feet) / 2
  const near = (l: Leg) => order.length < 3 || l.fy > mid + 1 || order.length - order.indexOf(l) <= 1
  const tread = (l: Leg) => post(e, i, below(l, face, near(l) ? th * 0.8 : -3, near(l)), clamp(l.w || w, 4, W * 0.17) * (near(l) ? 1 : 0.88), near(l) ? wood : tone(e, wood, -0.55 * im), im, back, w)
  for (const l of order) if (!near(l)) tread(l)
  // the frame under the board
  const A = b.round || only ? 0 : Math.min(W * 0.075, long_ * 0.3) * g
  if (A > 3) for (const [k, j] of [[3, 0], [1, 2], [0, 1]] as const) {
    const ax = b.q[k * 2]!, ay = b.q[k * 2 + 1]!, bx = b.q[j * 2]!, by = b.q[j * 2 + 1]!, l = Math.hypot(bx - ax, by - ay)
    // only a side that is turned to us shows its frame
    if (l < 8 || bx - ax < l * 0.2) continue
    const m = 0.015, x0 = lerp(ax, bx, m), y0 = lerp(ay, by, m), x3 = lerp(ax, bx, 1 - m), y3 = lerp(ay, by, 1 - m), turn = k === 0 ? 0 : (k === 3 ? -1 : 1) * L.side, c = tone(e, wood, k === 0 ? -0.3 : turn < 0 ? -0.15 : -0.75)
    e.fill({ paths: [path([x0, y0 + th * 0.4, x3, y3 + th * 0.4, x3, y3 + th + A, x0, y0 + th + A])], color: come(back, tone(e, c, -0.5), g), color2: come(back, c, g), grad: [x0, y0 + th, x0, y0 + th + A], mat: Material.wood, detail: 0.65, flow: { mode: 'angle', at: [Math.atan2(y3 - y0, x3 - x0)], force: 0.8 } })
    e.line({ pts: path([x0, y0 + th + A, x3, y3 + th + A]), width: line * 0.7, color: contour, alpha: 0.7 * g, role: 'detail', object: i })
    // a drawer, for bread knives and corks
    if (k === 0 && A > 13 && W > 190) { const u0 = 0.34, u1 = 0.66, d = arrive(e, 0.5, 0.75), p = (u: number, v: number): Spot => [lerp(x0, x3, u), lerp(y0, y3, u) + th + A * v]; if (d > 0.05) { e.line({ pts: path([...p(u0, 0.12), ...p(u0, 0.84), ...p(u1, 0.84), ...p(u1, 0.12)]), width: 2.6, color: contour, alpha: 0.7 * d, role: 'detail', object: i }); const [kx, ky] = p(0.5, 0.46); e.fill({ paths: [ellipse(kx, ky, A * 0.15, A * 0.14, 0, 14)], color: come(c, tone(e, mix(wood, e.role('metal'), 0.4), 0.8), d), mat: Material.object, detail: 0.95 }) } }
  }
  for (const l of order) if (near(l)) tread(l)
  if (only) { const l = legs[0]!, f = W * 0.2; e.fill({ paths: [ellipse(l.fx, l.fy - f * 0.12, f, f * 0.24, 0, 26)], color: tone(e, wood, 0.2), color2: tone(e, wood, -0.7), grad: [l.fx + L.side * f, 0, l.fx - L.side * f, 0], mat: Material.wood, bulge: 0.3, detail: 0.7 }) }

  /* the board: its edge first, then the face on top */
  const low = shift(face, 0, th), grain = Math.atan2(b.q[3] - b.q[1], b.q[2] - b.q[0]), under = path(hull([...face, ...low]))
  e.fill({ paths: [under], color: tone(e, board, L.side < 0 ? -0.1 : -0.6), color2: tone(e, board, L.side < 0 ? -0.6 : -0.1), grad: [F.x, 0, F.x + F.w, 0], mat: Material.wood, detail: 0.6, flow: { mode: 'angle', at: [grain], force: 0.8 } })
  e.fill({ paths: [path(face)], color: tone(e, board, 0.75), color2: tone(e, board, 0.05), grad: L.side < 0 ? [F.x, F.y, F.x + F.w, F.y + F.h] : [F.x + F.w, F.y, F.x, F.y + F.h], mat: Material.wood, detail: 0.5, flow: { mode: 'angle', at: [grain], force: 0.75 } })
  const n = b.round ? 0 : F.h > W * 0.3 ? 4 : F.h > W * 0.13 ? 3 : 2, d = arrive(e, 0.25, 0.65)
  if (n && d > 0.05 && F.h > 14) {
    // boards are never all of one tree
    for (let k = 0; k < n; k++) { const t = (r(20 + k) - 0.5) * 0.9 + (k % 2 ? -0.22 : 0.22), a = on(b.q, 0.012, (k + 0.05) / n), z = on(b.q, 0.988, (k + 0.05) / n), y = on(b.q, 0.988, (k + 0.95) / n), x = on(b.q, 0.012, (k + 0.95) / n), own = tone(e, board, 0.4); e.fill({ paths: [path([...a, ...z, ...y, ...x])], color: come(own, tone(e, own, 0.35 + t), d), color2: come(own, tone(e, own, -0.35 + t), d), grad: L.side < 0 ? [a[0], a[1], z[0], z[1]] : [z[0], z[1], a[0], a[1]], mat: Material.wood, detail: 0.65, flow: { mode: 'angle', at: [Math.atan2(z[1] - a[1], z[0] - a[0])], force: 0.9 } }) }
    for (let k = 1; k < n; k++) { const a = on(b.q, 0.01, k / n), m = on(b.q, 0.5, k / n), z = on(b.q, 0.99, k / n); e.line({ pts: path([...a, m[0], m[1] + (r(30 + k) - 0.5) * 3, ...z]), width: line * 0.62, color: mix(contour, board, 0.25), alpha: 0.75 * d, role: 'detail', object: i }) }
  }
  e.line({ pts: path([...face, face[0]!, face[1]!]), width: line, color: contour, closed: true, object: i })
  if (im > 0.1) { const u: number[] = []; for (let k = 0; k <= 12; k++) { const x = lerp(F.x + 1, F.x + F.w - 1, k / 12); u.push(x, column(under, x)[1]) } e.line({ pts: path(u), width: line * 0.85, color: contour, alpha: im, object: i }) }
  rest(e, o, i, wood, (k) => used.has(k))
}

/* ---------------------------------------------------------------- chair */

interface Rest { /** the two uprights from top to seat; the second one may be ours */ a: number[]; b: number[]; own: boolean; /** what joins them at the top, from a to b, when it was drawn */ crest: number[] | null; /** heights of the rungs they drew, 0 top .. 1 seat */ rungs: number[]; w: number; ks: Set<number>; /** an arrow, or two lines hardly apart: a board between posts of ours */ splat: [number[], number[]] | null }
interface Seat { b: Board; back: Rest | null; legs: Leg[]; ks: Set<number>; S: number; side: number }

function readChair(e: Easel, o: SceneObject, ink: Ink[], B: Box, im: number): Seat {
  const D = Math.hypot(B.w, B.h), runs = runsOf(ink, D), y1 = B.y + B.h, my = (r: Run) => (r.a[1] + r.b[1]) / 2, long = (l: Run) => l.len > B.w * 0.25 && !(l.len < B.w * 0.42 && my(l) > y1 - B.h * 0.12), given = toldOf(o.parts.seat), gy = given ? (given[1]! + given[3]!) / 2 : 0
  /* the seat: the lowest long level line that still has room for legs under it, and what belongs to it */
  const could = runs.filter((r) => !r.up && r.len > B.w * 0.3 && my(r) > B.y + B.h * 0.27 && (my(r) < B.y + B.h * 0.87 || runs.some((q) => !q.up && q.k === r.k && q.len > B.w * 0.3 && my(r) - my(q) > B.h * 0.05 && my(r) - my(q) < B.h * 0.3 && my(q) > B.y + B.h * 0.4))), most = Math.max(0, ...could.map((r) => r.len)), front = could.filter((r) => r.len > most * 0.5).sort((p, q) => (given ? Math.abs(my(p) - gy) - Math.abs(my(q) - gy) : my(q) - my(p)))[0]
  const yf = given ? gy : front ? my(front) : B.y + B.h * 0.56, roof = yf - 0.48 * (yf - B.y), under = yf + B.h * 0.1
  const set = front ? [front] : []
  for (let more = true; more; ) { more = false; for (const r of runs) { if (set.includes(r) || Math.min(r.a[1], r.b[1]) < roof || Math.max(r.a[1], r.b[1]) > under + Math.max(0, (front?.len ?? 0) * 0.12) || r.len < B.w * 0.12) continue; if (r.up && !runs.some((l) => l !== r && set.includes(l) && off(l.p, r.b[0], r.b[1]) < D * 0.06)) continue; if (set.some((l) => Math.min(off(l.p, r.a[0], r.a[1]), off(l.p, r.b[0], r.b[1]), off(r.p, l.a[0], l.a[1]), off(r.p, l.b[0], l.b[1])) < D * 0.07)) { set.push(r); more = true } } }
  // a line as long as the seat close above it is its other edge
  if (front) for (const r of runs) if (!r.up && !set.includes(r) && my(r) < yf && my(r) > roof - 4 && yf - my(r) < Math.max(front.len, r.len * 0.9) * 0.72 && r.len > front.len * 0.9 && Math.min(r.b[0], front.b[0]) - Math.max(r.a[0], front.a[0]) > front.len * 0.7) set.push(r)
  const raw = set.flatMap(sparse), pts = given ? given.slice() : raw.length ? reached(raw, runs, set, B, Math.max(box(raw).w * 0.75, B.w * 0.62), box(raw).h > box(raw).w * 0.15 ? box(raw).w * 0.1 : 3) : [B.x, yf, B.x + B.w, yf], ks = new Set(set.map((r) => r.k)), sb = box(pts), S = Math.max(20, sb.w)
  /* the back: uprights that rise above it */
  const rough = pts.length > 4 ? hull(pts) : pts, ridge = (x: number) => (rough.length > 4 ? column(rough, x)[0] : yf), above: { r: Run; p: number[]; x: number }[] = [], tall = Math.max(12, (rough.length > 4 ? sb.y : yf) - B.y)
  for (const r of runs) {
    if (!r.up || set.includes(r)) continue
    const p: number[] = []
    for (let k = 0; k < r.p.length; k += 2) if (r.p[k + 1]! < ridge(r.p[k]!) + S * 0.05) p.push(r.p[k]!, r.p[k + 1]!)
    if (p.length >= 4 && p[p.length - 1]! - p[1]! > tall * 0.3 && p[1]! < ridge(p[0]!) - tall * 0.5) above.push({ r, p, x: middling(p.filter((_, k) => !(k % 2))) })
  }
  above.sort((p, q) => p.x - q.x)
  const reach = Math.max(0, ...above.map(({ p }) => p[p.length - 1]! - p[1]!)), long2 = above.filter(({ p }) => p[p.length - 1]! - p[1]! > reach * 0.42), l = long2[0], z = long2[long2.length - 1], apart = l && z ? z.x - l.x : 0, bks = new Set(long2.map((q) => q.r.k))
  let thin: boolean, deep: Spot = [0, 0], side = 0
  const probe = boardOf(pts, ks, (a, b, c, d) => [a, b, c, d, c, d, a, b], given?.length === 8, given ? [] : set, 0.15)
  thin = probe.thin
  const frontal = thin && apart > S * 0.55
  if (l) side = (l.x + z!.x) / 2 < sb.x + S / 2 ? -1 : 1
  const spire = !!l && l !== z && apart > S * 0.06 && apart < S * 0.4 && Math.abs(l.p[0]! - z!.p[0]!) < Math.max(S * 0.03, 0.4 * Math.abs(l.p[l.p.length - 2]! - z!.p[z!.p.length - 2]!))
  const two = !!l && !spire && apart > S * 0.13, w = two || !l || spire ? 0 : apart
  if (thin && !frontal) { const dx = two ? clamp(apart, S * 0.2, S * 0.5) : S * 0.32; deep = [(side || -1) * -dx * lerp(two ? 1 : 0.3, 1, im), -clamp(S * 0.17, 0, (yf - B.y) * 0.4) * lerp(0.3, 1, im)] }
  const b = thin ? boardOf(pts, ks, (a, y, c, d) => (frontal ? [a, y, c, d, c - S * 0.05, d - S * 0.24 * lerp(0.4, 1, im), a + S * 0.05, y - S * 0.24 * lerp(0.4, 1, im)] : [a, y, c, d, c + deep[0], d + deep[1], a + deep[0], y + deep[1]]), false, given ? [] : set, 0.15) : probe
  let back: Rest | null = null
  if (l && z) {
    const face = b.p, tie = (p: number[], c: Spot): number[] => { const q = strip(p, 7), n = q.length, dx = c[0] - q[n - 2]!, dy = c[1] - q[n - 1]!; for (let k = 0; k < n; k += 2) { const t = (k / (n - 2)) ** 2; q[k] = q[k]! + dx * t; q[k + 1] = q[k + 1]! + dy * t } return q }
    const seatAt = (p: number[], far: boolean): Spot => { const x = clamp(p[p.length - 2]!, sb.x, sb.x + S), y = thin && !frontal ? lerp(b.q[1], b.q[3], clamp((x - b.q[0]) / (b.q[2] - b.q[0] || 1), 0, 1)) + (far ? deep[1] : 0) : column(face, x)[0] + S * 0.03; return [x, y] }
    if (two) {
      // the one nearer to us stands at the end of the seat
      const near = thin && !frontal ? (side < 0 ? l : z) : l, far = near === l ? z : l
      const crestRuns = runs.filter((r) => !r.up && r.len > apart * 0.4 && my(r) < Math.min(l.p[1]!, z.p[1]!) + (yf - B.y) * 0.22 && my(r) < yf - (yf - B.y) * 0.5 && r.b[0] > l.x - apart * 0.3 && r.a[0] < z.x + apart * 0.3)
      let crest: number[] | null = null
      if (crestRuns.length) { const [hi] = profile([...crestRuns.map((r) => r.p), l.p, z.p], l.p[0]!, Math.max(l.p[0]! + 4, z.p[0]!), 14); crest = near === l ? hi : flip(hi); for (const r of crestRuns) bks.add(r.k) }
      const height = (r: Run) => (my(r) - Math.min(l.p[1]!, z.p[1]!)) / Math.max(10, yf - Math.min(l.p[1]!, z.p[1]!)), rungs = runs.filter((r) => !r.up && !crestRuns.includes(r) && !set.includes(r) && r.len > apart * 0.4 && r.a[0] < z.x && r.b[0] > l.x && my(r) < roof + 4 && height(r) > 0.1 && height(r) < 0.9)
      for (const r of rungs) bks.add(r.k)
      back = { a: tie(near.p, seatAt(near.p, false)), b: tie(far.p, seatAt(far.p, true)), own: true, crest, rungs: rungs.map(height).sort((p, q) => p - q), w: 0, ks: bks, splat: null }
    } else {
      const p = tie(l === z ? l.p : strip(l.p, 7).map((v, k) => (v + strip(z.p, 7)[k]!) / 2), seatAt(l.p, false))
      let to: Spot = deep
      if (!thin) { // it stands on the side of the seat it is nearest to, and its fellow at the other end of that side
        const n = p.length, c = [0, 1, 2, 3].map((k): Spot => [b.q[k * 2]!, b.q[k * 2 + 1]!]), at = c.reduce((m, v, k) => (Math.hypot(v[0] - p[n - 2]!, v[1] - p[n - 1]!) < Math.hypot(c[m]![0] - p[n - 2]!, c[m]![1] - p[n - 1]!) ? k : m), 0), steep = (j: number) => Math.abs(c[j]![1] - c[at]![1]) / (Math.abs(c[j]![0] - c[at]![0]) + 1), j = steep((at + 1) % 4) > steep((at + 3) % 4) ? (at + 1) % 4 : (at + 3) % 4
        to = [c[j]![0] - c[at]![0], c[j]![1] - c[at]![1]]
        if (Math.hypot(...to) > S * 0.75) to = [to[0] * 0.6, to[1] * 0.6]
        // seen edge on it would be a bare pole: it turns a little toward us
        const least = S * 0.3 * lerp(0.2, 1, im), way = sb.x + S / 2 < p[n - 2]! ? -1 : 1
        if (Math.abs(to[0]) < least) to = [way * least, clamp(to[1], -S * 0.2, S * 0.2)]
      }
      if (spire) {
        // the posts go to both sides of it, straighter than the arrow and as high
        const wide = Math.min(S * 0.62, Math.max(Math.abs(to[0]), apart * 1.4 + Math.max(S, B.h * 0.4) * 0.2 * im)) / (Math.abs(to[0]) || 1), dx = to[0] * wide * 0.5, dy = to[1] * 0.5, q = strip([lerp(l.p[0]!, z.p[0]!, 0.5), Math.min(l.p[1]!, z.p[1]!), p[p.length - 2]!, p[p.length - 1]!], 7)
        back = { a: shift(q, -dx, -dy), b: shift(q, dx, dy), own: false, crest: null, rungs: [], w: 0, ks: bks, splat: [tie(l.p, seatAt(l.p, false)), tie(z.p, seatAt(z.p, false))] }
      } else back = { a: p, b: shift(p, to[0], to[1]), own: false, crest: null, rungs: [], w, ks: bks, splat: null }
      // posts of ours stand on the seat, not beside it and not in the air behind it
      const ends = back.splat ? [back.a, back.b] : [back.b], foot = ends.map((q) => q[q.length - 2]!), lo = sb.x + S * 0.05, hi = sb.x + S * 0.95, push = Math.max(0, lo - Math.min(...foot)) - Math.max(0, Math.max(...foot) - hi)
      for (const q of ends) { const x = clamp(q[q.length - 2]! + push, lo, hi), moved = shift(q, x - q[q.length - 2]!, 0), at = tie(moved, [x, Math.max(moved[moved.length - 1]!, column(face, x)[0] + S * 0.04)]); if (q === back.b) back.b = at; else back.a = at }
    }
  }
  const legs = legsDown(ink, runs, long, b.thin ? hull([...b.edge, ...shift(b.edge, 0, -3)]) : b.p, B, S)
  return { b, back, legs, ks: new Set([...ks, ...bks, ...legs.flatMap((v) => v.ks)]), S, side }
}
/** Lines lie over every surface, so each waits here until all that stands before it is known; only what can be seen of it is drawn. */
function screened(e: Easel): { e: Easel; done: () => void } {
  const solid: { p: ArrayLike<number>; b: Box }[] = [], queue: { l: Parameters<Easel['line']>[0]; at: number }[] = []
  const own = Object.create(e, {
    fill: { value: (f: Parameters<Easel['fill']>[0]) => { e.fill(f); if (f.mat !== Material.shadow) for (const p of f.paths) { const b = box(p); if (b.w > 6 && b.h > 6) solid.push({ p, b }) } } },
    line: { value: (l: Parameters<Easel['line']>[0]) => { queue.push({ l, at: solid.length }) } },
  }) as Easel
  return { e: own, done: () => { for (const { l: l0, at } of queue) {
    // a long straight edge gets points of its own, so that it ends where the thing before it begins
    const l = l0.press || l0.from || l0.pts.length > 60 ? l0 : { ...l0, pts: resample(l0.pts, 7) }, p = l.pts, n = p.length / 2, b = box(p), front = solid.slice(at).filter((s) => s.b.x < b.x + b.w && s.b.x + s.b.w > b.x && s.b.y < b.y + b.h && s.b.y + s.b.h > b.y)
    if (!front.length) { e.line(l); continue }
    const seen = Array.from({ length: n }, (_, k) => { const x = p[k * 2]!, y = p[k * 2 + 1]!; return !front.some((s) => x > s.b.x && x < s.b.x + s.b.w && y > s.b.y && y < s.b.y + s.b.h && within(s.p, x, y)) })
    if (seen.every(Boolean)) { e.line(l); continue }
    for (let a = 0; a < n; a++) { if (!seen[a]) continue; let z = a; while (z + 1 < n && seen[z + 1]) z++; if (z > a) e.line({ ...l, pts: path(Array.from(p).slice(a * 2, z * 2 + 2)), closed: false, ...(l.press ? { press: l.press.slice(a, z + 1) } : {}), ...(l.from ? { from: path(Array.from(l.from).slice(a * 2, z * 2 + 2)) } : {}) }); a = z }
  } } }
}
const flip = (p: number[]) => { const q: number[] = []; for (let k = p.length - 2; k >= 0; k -= 2) q.push(p[k]!, p[k + 1]!); return q }

export function chair(e0: Easel, o: SceneObject, i: number) {
  const ink = inkOf(e0, o)
  if (!ink.length) return rest(e0, o, i, e0.role('wood'), () => false)
  const { e, done } = screened(e0)
  const B = ink.map(({ s }) => s.box).reduce(joined), im = arrive(e, 0.05, 0.5), g = arrive(e, 0.15, 0.55), r = dice(e, o), v = readChair(e, o, ink, B, im), { b, back, S } = v, L = lamp(e), legs = footed(b, v.legs, g, clamp(S * 0.68, 12, Math.max(20, 780 - b.q[1]))), face = settled(b, im, r), F = box(face), feet = Math.max(...legs.map((l) => l.fy))
  const w = clamp(Math.max(S, B.h * 0.4) * lerp(0.062, 0.118, im), 5, 40), th = clamp(S * 0.15, 5, 38) * lerp(0.4, 1, im), inside = (x: number, y: number) => within(face, x, y) || toPolygon(face, x, y)[2] < 4, air = e.behind(F.y - S * 0.4), own = o.tint ? e.tinted(o.tint) : null, wood = clear(dyeOf(e, o, ink.map(({ k }) => k), () => false) ?? own ?? mix(e.role('wood'), e.role('sun'), 0.34), mix(air, floor(e, feet), 0.5), 0.14), pad = dyeOf(e, o, [], inside), straw = pad ?? (own ? mix(own, e.role('sunGlow'), 0.3) : mix(e.role('sand'), e.role('sun'), 0.3)), line = clamp(S * 0.022, 2.6, 5), contour = e.look.contour(wood, e.scene.night)
  const spine = back ? [...back.a, ...flip(back.b)] : null
  floorShadow(e, [face, ...(spine ? [spine] : []), ...legs.map((l) => band(l.p, l.w || w))], feet, 0.85)
  for (const l of legs) e.shade({ paths: [ellipse(l.fx, l.fy - 1, w * 0.85, w * 0.3, 0, 16)], color: mix(floor(e, l.fy), e.role('shadow'), 0.6 * l.g), mat: Material.shadow, detail: 0.6 })

  const width = (l: Leg) => clamp(l.w ? Math.max(l.w, w * 0.8) : w, 4, Math.max(w, S * 0.2)), behind = (l: Leg) => (b.thin ? l.at > 1 : l.fy < feet - Math.max(4, F.h * 0.45)), order = legs.slice().sort((p, q) => p.fy - q.fy)
  const at = (l: Leg, t: number): Spot => { const n = l.p.length / 2 - 1, f = t * n, k = Math.min(n - 1, Math.floor(f)); return [lerp(l.p[k * 2]!, l.p[k * 2 + 2]!, f - k), lerp(l.p[k * 2 + 1]!, l.p[k * 2 + 3]!, f - k)] }
  /** a rung between two legs */
  const rung = (p: number, q: number, t: number, far: boolean) => { const a = legs.find((l) => l.at === p && !l.hidden), z = legs.find((l) => l.at === q && !l.hidden), k = arrive(e, 0.35, 0.7) * Math.min(a?.g ?? 0, z?.g ?? 0); if (!a || !z || k < 0.04 || S < 70) return; const [x0, y0] = at(a, t), [x1, y1] = at(z, t); if (Math.hypot(x1 - x0, y1 - y0) < w * 1.6) return; spar(e, x0, y0, x1, y1, w * 0.42, tone(e, wood, far ? -0.6 : -0.05), floor(e, y0), k) }
  for (const l of order) if (behind(l)) post(e, i, below(l, face, 0, false), width(l) * 0.88, tone(e, wood, -0.5 * im), im, air, w)
  if (legs.every((l) => l.fy - l.y > S * 0.3)) { rung(3, 2, 0.52, true); rung(3, 0, 0.6, true); rung(1, 2, 0.6, false) }

  /* the back, which stands behind the seat */
  if (back && spine) {
    const { a, b: z } = back, tall = Math.max(...[a, z].map((p) => p[p.length - 1]! - p[1]!)), across = Math.hypot(z[0]! - a[0]!, z[1]! - a[1]!), y = (p: number[], t: number): Spot => { const n = p.length / 2 - 1, f = clamp(t, 0, 1) * n, k = Math.min(n - 1, Math.floor(f)); return [lerp(p[k * 2]!, p[k * 2 + 2]!, f - k), lerp(p[k * 2 + 1]!, p[k * 2 + 3]!, f - k)] }, sg = back.own ? 1 : g, pw = Math.min(w, Math.max(w * 0.6, across * 0.3))
    post(e, i, { p: z, g: sg }, pw * (back.own ? 1 : 0.92), tone(e, wood, back.own ? 0 : -0.35 * im), im, air, w, 0.85, 1)
    if (back.splat) {
      // a rail above and one low down, and what they drew is the board between them
      const [m, n] = back.splat, bend = -tall * 0.02 * im, bar = (t: number, k: number) => { const u = y(a, t), v_ = y(z, t), ang = Math.atan2(v_[1] - u[1], v_[0] - u[0]), ex = Math.cos(ang) * pw * 0.3, ey = Math.sin(ang) * pw * 0.3; if (sg > 0.03) rod(e, i, [u[0] - ex, u[1] - ey, lerp(u[0], v_[0], 0.5), lerp(u[1], v_[1], 0.5) + bend * k, v_[0] + ex, v_[1] + ey], pw * k * sg, come(air, tone(e, wood, 0.12), sg), im * sg, 1, 1, Material.wood) }
      bar(0.8, 0.8)
      const shape = [...m, ...flip(n)], sb = box(path(shape))
      e.fill({ paths: [path(shape)], color: tone(e, wood, 0.4), color2: tone(e, wood, -0.35), grad: [sb.x, sb.y, sb.x + sb.w, sb.y + sb.h * 0.2], mat: Material.wood, bulge: 0.2, detail: 0.75, flow: { mode: 'angle', at: [Math.PI / 2], force: 0.9 } })
      e.line({ pts: path([...m, ...flip(n), m[0]!, m[1]!]), width: line * 0.8, color: contour, closed: true, object: i })
      bar(0.035, 1.25)
    } else if (across > pw * 1.5) {
      // slats of a ladder back: they begin where one plain board would have been and draw apart
      const n = back.rungs.length || (tall > S * 0.95 ? 4 : tall > S * 0.45 ? 3 : 2), open = back.rungs.length ? 1 : lerp(back.crest ? 0 : 0.6, 1, im), hue = tone(e, wood, 0.1)
      for (let k = 0; k < n; k++) {
        const t = back.rungs[k] ?? (k + 0.36) / (n + 0.25), h = lerp(1.05 / n, back.rungs.length ? 0.1 : 0.15, open) / 2, bow = -tall * 0.022 * im, a0 = y(a, t - h), a1 = y(a, t + h), z0 = y(z, t - h), z1 = y(z, t + h), up = k === 0 && !back.rungs.length ? 1.6 : 1
        const p = [...a0, lerp(a0[0], z0[0], 0.3), lerp(a0[1], z0[1], 0.3) + bow * up, lerp(a0[0], z0[0], 0.7), lerp(a0[1], z0[1], 0.7) + bow * up, ...z0, ...z1, lerp(a1[0], z1[0], 0.7), lerp(a1[1], z1[1], 0.7) + bow * 0.4, lerp(a1[0], z1[0], 0.3), lerp(a1[1], z1[1], 0.3) + bow * 0.4, ...a1], s = back.rungs.length ? 1 : back.crest ? 1 : sg
        e.fill({ paths: [path(p)], color: come(air, tone(e, hue, 0.45), s), color2: come(air, tone(e, hue, -0.5), s), grad: [a0[0], a0[1], a1[0], a1[1] + 1], mat: Material.wood, detail: 0.75, flow: { mode: 'angle', at: [Math.atan2(z0[1] - a0[1], z0[0] - a0[0])], force: 0.9 } })
        if (S > 60) e.line({ pts: path([...a1, lerp(a1[0], z1[0], 0.5), lerp(a1[1], z1[1], 0.5) + bow * 0.5, ...z1]), width: line * 0.7, color: contour, alpha: 0.75 * s, role: 'detail', object: i })
      }
      if (back.crest) { const c = [a[0]!, a[1]!, ...back.crest, z[0]!, z[1]!]; rod(e, i, strip(c, 14), pw, tone(e, wood, 0.15), im, 1, 1, Material.wood) }
    }
    post(e, i, { p: a, g: back.splat ? sg : 1 }, Math.max(pw, Math.min(back.w, S * 0.2)), wood, im, air, w, 0.85, 1)
  }

  /* the seat: rush, wound over four rails toward the middle */
  const q = b.q, d = arrive(e, 0.2, 0.55), low = path(hull([...face, ...shift(face, 0, th)])), fa = Math.atan2(q[3] - q[1], q[2] - q[0]), ma: Spot = on(q, 0.5, 0), mz: Spot = on(q, 0.5, 1), sa = Math.atan2(mz[1] - ma[1], mz[0] - ma[0]), ed = e.look.contour(straw, e.scene.night)
  e.fill({ paths: [low], color: tone(e, straw, L.side < 0 ? -0.35 : -0.75), color2: tone(e, straw, L.side < 0 ? -0.75 : -0.35), grad: [F.x, 0, F.x + F.w, 0], mat: Material.object, bulge: 0.4, detail: 0.7, flow: { mode: 'angle', at: [Math.PI / 2], force: 0.8 } })
  e.fill({ paths: [path(face)], color: tone(e, straw, 0.5), color2: tone(e, straw, -0.05), grad: L.side < 0 ? [F.x, F.y, F.x + F.w, F.y + F.h] : [F.x + F.w, F.y, F.x, F.y + F.h], mat: Material.object, detail: 0.7, flow: { mode: 'angle', at: [sa], force: 0.8 } })
  if (d > 0.05 && S > 44 && F.h > 8 && !b.round) {
    const m = on(q, 0.5, 0.5), corner = (k: number) => on(q, k === 1 || k === 2 ? 0.985 : 0.015, k > 1 ? 0.985 : 0.015), own2 = tone(e, straw, 0.22)
    for (const [k, t] of [[0, 0.42], [1, L.side < 0 ? -0.2 : 0.45], [2, 0.1], [3, L.side < 0 ? 0.45 : -0.2]] as const) { const p = corner(k), z = corner((k + 1) % 4); e.fill({ paths: [path([...p, ...z, ...m])], color: come(own2, tone(e, straw, t), d), color2: come(own2, tone(e, straw, t - 0.25), d), grad: [(p[0] + z[0]) / 2, (p[1] + z[1]) / 2, m[0], m[1]], mat: Material.object, detail: 0.85, flow: { mode: 'angle', at: [k % 2 ? fa : sa], force: 1 } }) }
    if (S > 70) { for (const k of [0, 1, 2, 3]) { const p = corner(k); e.line({ pts: path([...p, lerp(p[0], m[0], 0.5), lerp(p[1], m[1], 0.5), ...m]), width: line * 0.62, color: mix(ed, straw, 0.25), alpha: 0.75 * d, role: 'detail', object: i }) } }
    // a few cords, each going over its rail
    if (S > 110) for (let k = 0; k < 5; k++) { const u = 0.18 + 0.16 * k, s = Math.min(u, 1 - u), p = on(q, u, 0), z = on(q, u, s * 0.86); e.line({ pts: path([p[0], p[1] + th * 0.7, ...p, ...z]), width: line * 0.5, color: mix(ed, straw, 0.4), alpha: 0.6 * d, role: 'detail', object: i }) }
  }
  e.line({ pts: path([...face, face[0]!, face[1]!]), width: line * 0.9, color: ed, closed: true, object: i })
  { const u: number[] = []; for (let k = 0; k <= 10; k++) { const x = lerp(F.x + 1, F.x + F.w - 1, k / 10); u.push(x, column(low, x)[1]) } e.line({ pts: path(u), width: line * 0.8, color: ed, alpha: im, object: i }) }

  /* what is nearest to us */
  if (legs.every((l) => l.fy - l.y > S * 0.3)) { rung(0, 1, 0.42, false); rung(0, 1, 0.72, false) }
  for (const l of order) if (!behind(l)) post(e, i, below(l, face, th * 0.9), width(l), wood, im, air, w)
  done()
  rest(e0, o, i, wood, (k) => v.ks.has(k))
}
