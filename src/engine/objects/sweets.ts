/**
 * What is sweet: cake, ice cream.
 *
 * parts (all optional, board units; what is missing is read from the strokes or chosen by the painter):
 *
 *   cake      body     x, y, w, h              all tiers together, without candles and plate
 *             plate    x, y, w, h              what it stands on
 *             flame    x, y, w, h              all its flames together; with this (or with body) its candles light the picture at night
 *
 *   icecream  cone     x, y three times        left end of the rim, right end of the rim, tip
 *
 * roles on strokes, when known: tier, icing, candle, flame, plate (cake); cone, waffle, scoop (icecream).
 */
import { mix } from '../color.ts'
import type { Easel } from '../compose.ts'
import { box, curve, ellipse, path, resample } from '../shapes.ts'
import { Material, type Box, type RGB, type SceneObject } from '../types.ts'
import { across, arrive, band, clamp, come, dyeOf, floor, floorShadow, handmade, inkOf, lamp, lerp, on, ramp, rest, reversed, rows, simplify, straight, tone, turnsOf, walls, within, wound, type Ink, type Quad } from './plain.ts'

type Spot = [number, number]
interface Rim { x: number; y: number; rx: number; ry: number }
const cx_ = (b: Box) => b.x + b.w / 2, cy_ = (b: Box) => b.y + b.h / 2, low_ = (b: Box) => b.y + b.h
const joined = (a: Box, b: Box): Box => { const x = Math.min(a.x, b.x), y = Math.min(a.y, b.y); return { x, y, w: Math.max(a.x + a.w, b.x + b.w) - x, h: Math.max(a.y + a.h, b.y + b.h) - y } }
const middling = (v: number[]) => { const q = v.slice().sort((a, b) => a - b); return q[q.length >> 1] ?? 0 }
const closing = (p: ArrayLike<number>) => path([...Array.from(p), p[0]!, p[1]!])
const areaOf = (p: ArrayLike<number>) => { let a = 0; for (let k = 0, q = p.length - 2; k < p.length; q = k, k += 2) a += p[q]! * p[k + 1]! - p[k]! * p[q + 1]!; return Math.abs(a / 2) }
/** Part of a ring seen from above: from angle a to b, 0 is right, a quarter turn is the front. */
const lip = (r: Rim, a: number, b: number, k = 1, m = 18) => { const p: number[] = []; for (let j = 0; j <= m; j++) { const t = lerp(a, b, j / m); p.push(r.x + Math.cos(t) * r.rx * k, r.y + Math.sin(t) * r.ry * k) } return p }

/** The skin round a heap of points. */
function hull(p: number[]): number[] {
  const q: Spot[] = []; for (let k = 0; k < p.length; k += 2) q.push([p[k]!, p[k + 1]!])
  q.sort((a, b) => a[0] - b[0] || a[1] - b[1])
  const half = (list: Spot[]) => { const out: Spot[] = []; for (const c of list) { while (out.length > 1) { const [a, b] = [out[out.length - 2]!, out[out.length - 1]!]; if ((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) > 0) break; out.pop() } out.push(c) } return out.slice(0, -1) }
  return [...half(q), ...half(q.reverse())].flat()
}

/** Chance that belongs to one thing: slot in, 0..1 out. By which mark it was begun with, not by where: a line that closes is cleaned up and then begins somewhere else, and rose must not turn into chocolate at that moment. */
function lots(e: Easel, o: SceneObject): (slot: number) => number {
  const n = Math.imul((e.scene.strokes[o.strokes[0]!]?.mark ?? 0) + 11, 73856093) ^ Math.imul(e.scene.seed | 0, 83492791) ^ Math.imul(o.kind.length, 19349663)
  return (slot) => { let t = (n + Math.imul(slot + 1, 0x6d2b79f5)) | 0; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
}

/** What of a line can still be seen when all these shapes from number `from` on lie in front of it. */
interface Solid { p: number[]; b: Box }
function bare(p: number[], solid: Solid[], from: number): number[][] {
  const b = box(p), front = solid.slice(from).filter((s) => s.b.x < b.x + b.w && s.b.x + s.b.w > b.x && s.b.y < b.y + b.h && s.b.y + s.b.h > b.y), out: number[][] = []
  if (!front.length) return [p]
  let run: number[] = []
  for (let k = 0; k < p.length; k += 2) { const x = p[k]!, y = p[k + 1]!; if (front.some((s) => x > s.b.x && x < s.b.x + s.b.w && y > s.b.y && y < s.b.y + s.b.h && within(s.p, x, y))) { if (run.length > 2) out.push(run); run = [] } else run.push(x, y) }
  if (run.length > 2) out.push(run)
  return out
}
/** Whoever draws only lines would show every edge that something hides: each waits until all that lies in front of it is known. */
function edging(e: Easel, i: number) {
  const solid: Solid[] = [], edges: { p: number[]; at: number; w: number; c: RGB; a: number; detail: boolean }[] = []
  return {
    cover(p: ArrayLike<number>) { const q = Array.from(p); solid.push({ p: q, b: box(q) }) },
    edge(p: ArrayLike<number>, w: number, c: RGB, a = 1, detail = false) { if (a > 0.02) edges.push({ p: Array.from(p), at: solid.length, w, c, a, detail }) },
    done() { for (const l of edges) for (const q of bare(l.p, solid, l.at)) if (q.length > 3) e.line({ pts: path(q), width: l.w, color: l.c, alpha: l.a, role: l.detail ? 'detail' : 'contour', object: i }) },
  }
}

/* ---------------------------------------------------------------- cake */

interface Tier { x0: number; x1: number; y0: number; y1: number; /** both walls from the top down, x and y */ l: number[]; r: number[]; /** its top is a dome, not a level face */ dome: boolean; /** where the level face is */ level: number; rim: Rim | null }
interface Layer { k: number; p: number[]; wave: boolean; tier: number }
interface Stick { foot: Spot; top: Spot; fat: number; ks: number[]; flame: Box | null }
interface Cake { tiers: Tier[]; layers: Layer[]; sticks: Stick[]; plate: Box | null; body: number[]; ks: Set<number>; box: Box }

const ROWS = 32
function readCake(o: SceneObject, ink: Ink[], B: Box): Cake {
  const D = Math.hypot(B.w, B.h), ks = new Set<number>(), told = o.parts.body, toldPlate = o.parts.plate
  const own = (s: Ink['s']) => s.role === 'candle' || s.role === 'flame' || s.role === 'plate'
  // what goes a long way across makes the cake
  let body = ink.filter(({ s }) => s.role === 'tier' || s.role === 'icing' || (!own(s) && s.box.w > B.w * 0.36 && s.box.h < s.box.w * 2.4))
  if (!body.length) body = ink.filter(({ s }) => !own(s)).sort((a, b) => b.s.box.w * b.s.box.h - a.s.box.w * a.s.box.h).slice(0, 1)
  if (!body.length) body = ink.slice(0, 1)
  /* the plate: flat, low, and wider than what stands on it */
  let plate: Ink | null = body.find(({ s }) => s.role === 'plate') ?? ink.find(({ s }) => s.role === 'plate') ?? null
  if (!plate && !toldPlate && body.length > 1) for (const q of body) {
    const b = q.s.box, O = body.filter((k) => k !== q).map(({ s }) => s.box).reduce(joined), h = b.h / Math.max(1, b.w)
    if (q.s.role || h > 0.55 || O.h < B.h * 0.2 || b.w < O.w * 1.04 || b.y < O.y + O.h * 0.45 || low_(b) < low_(O) - O.h * 0.1) continue
    if (h < 0.2 || low_(O) > b.y + b.h * 0.24) { plate = q; break }
  }
  if (plate) body = body.filter((q) => q !== plate)
  let core: Box = told ? { x: told[0]!, y: told[1]!, w: told[2]!, h: told[3]! } : body.map(({ s }) => s.box).reduce(joined)
  const others = ink.filter((q) => !body.includes(q) && q !== plate), sticks: Stick[] = [], small: Ink[] = [], boxes: Ink[] = []
  // a box without its floor on top: a small tier, or a fat candle. Each may carry the next
  let high = core.y
  for (const q of others.slice().sort((a, b) => low_(b.s.box) - low_(a.s.box))) {
    const { s } = q, b = s.box, p = s.pts, n = p.length
    if (s.role || wound(s) || b.w < D * 0.05 || b.h < b.w * 0.3 || b.h > b.w * 3 || low_(b) < high - D * 0.07 || b.y > high + core.h * 0.1 || straight(s) > 0.75) continue
    if (s.closed ? areaOf(p) > b.w * b.h * 0.66 : Math.min(p[1]!, p[n - 1]!) > b.y + b.h * 0.6 && Math.abs(p[0]! - p[n - 2]!) > b.w * 0.5) { boxes.push(q); high = Math.min(high, b.y) }
  }
  for (const q of others) {
    if (boxes.includes(q)) continue
    const { s } = q, b = s.box, foot = low_(b), p = s.pts, n = p.length, sure = straight(s)
    if (s.role === 'flame' || (s.role !== 'candle' && wound(s))) { small.push(q); continue }
    if (s.role !== 'candle') {
      if (s.role === 'tier' || s.role === 'icing') { body.push(q); continue }
      // walls that were drawn by themselves
      const rim_ = Math.min(Math.abs(cx_(b) - core.x), Math.abs(cx_(b) - core.x - core.w)) < core.w * 0.07 && b.y > core.y - D * 0.02 && b.h > core.h * 0.25
      if (rim_ && foot > core.y + core.h * 0.4) { body.push(q); continue }
      if (foot > core.y + core.h * 0.7 && b.h > Math.max(core.h * 0.25, D * 0.12) && b.y > core.y - core.h * 0.2 && b.x < core.x + core.w * 1.1 && b.x + b.w > core.x - core.w * 0.1) { body.push(q); continue }
    }
    if (s.role === 'candle' || (b.h > b.w * 1.4 && b.h > D * 0.045 && b.y < core.y + core.h * 0.4 && foot > high - D * 0.14 && foot < core.y + core.h * 0.75 && cx_(b) > core.x - core.w * 0.08 && cx_(b) < core.x + core.w * 1.08 && (sure > 0.8 || b.h > b.w * 4 || (b.h > b.w * 1.9 && sure < 0.6)))) {
      let a = 0, z = 0; for (let k = 0; k < n; k += 2) { if (p[k + 1]! < p[a + 1]!) a = k; if (p[k + 1]! > p[z + 1]!) z = k }
      sticks.push({ foot: [p[z]!, p[z + 1]!], top: [p[a]!, p[a + 1]!], fat: 0, ks: [q.k], flame: null }); continue
    }
    small.push(q)
  }
  // a stroke that begins where a candle ends is its flame
  for (const s of sticks.slice()) { const q = ink.find((k) => k.k === s.ks[0])!, b = q.s.box, loop = straight(q.s) < 0.6; if (sticks.some((t) => t !== s && s.top[1] < t.top[1] && s.foot[1] - s.top[1] < (t.foot[1] - t.top[1]) * 1.3 && (Math.hypot(s.foot[0] - t.top[0], s.foot[1] - t.top[1]) < Math.max(7, D * 0.055) || (loop && t.top[0] > b.x - D * 0.02 && t.top[0] < b.x + b.w + D * 0.02 && t.top[1] > cy_(b) && t.top[1] < low_(b) + D * 0.03))) && q.s.role !== 'candle') { sticks.splice(sticks.indexOf(s), 1); small.push(q) } }
  for (const q of boxes) {
    // a loop at the tip of a candle is its flame
    if (sticks.some((s) => !s.fat && s.top[0] > q.s.box.x - 4 && s.top[0] < q.s.box.x + q.s.box.w + 4 && s.top[1] > cy_(q.s.box) && s.top[1] < low_(q.s.box) + q.s.box.h * 0.5)) { small.push(q); continue }
    const b = q.s.box, carries = sticks.some((s) => Math.abs(s.foot[1] - b.y) < D * 0.06 && s.foot[0] > b.x - 3 && s.foot[0] < b.x + b.w + 3) || boxes.some((k) => k !== q && Math.abs(low_(k.s.box) - b.y) < D * 0.06 && cx_(k.s.box) > b.x && cx_(k.s.box) < b.x + b.w)
    if (carries || b.w > core.w * 0.36) body.push(q)
    else sticks.push({ foot: [cx_(b), low_(b)], top: [cx_(b), b.y], fat: b.w, ks: [q.k], flame: null })
  }
  /* flames: each burns on the candle it is nearest to */
  for (const q of small) {
    const b = q.s.box, d = Math.hypot(b.w, b.h)
    if (d > D * 0.3 || (cy_(b) > core.y + core.h * 0.12 && q.s.role !== 'flame')) continue
    let best: Stick | null = null, near = Math.max(D * 0.14, d * 0.9)
    for (const s of sticks) { const m = Math.hypot(clamp(s.top[0], b.x, b.x + b.w) - s.top[0], clamp(s.top[1], b.y, b.y + b.h) - s.top[1]) + 0.3 * Math.abs(cx_(b) - s.top[0]); if (m < near && cy_(b) < s.top[1] + d * 0.6) { near = m; best = s } }
    if (best) { best.flame = best.flame ? joined(best.flame, b) : { ...b }; best.ks.push(q.k); ks.add(q.k) }
  }
  for (const s of sticks) for (const k of s.ks) ks.add(k)
  if (plate) ks.add(plate.k)

  /* the tiers: where it suddenly grows wider, the next one begins */
  if (!told) core = body.map(({ s }) => s.box).reduce(joined)
  const lines = body.map(({ s }) => (s.closed ? closing(s.pts) : s.pts)), y0 = core.y; let y1 = Math.max(y0 + 4, low_(core)); { const [a, z] = rows(lines, y0, y1, 24), wd = Array.from(a, (x, k) => z[k]! - x), most = Math.max(...wd); let k = 23; while (k > 19 && wd[k]! < most * 0.3 && wd[k - 1]! < most * 1.1) k--; if (k < 23 && wd[k]! > most * 0.7) y1 = y0 + ((k + 1) / 24) * (y1 - y0) }
  const H = y1 - y0, w = walls(lines, y0, y1, ROWS), n = ROWS + 2, at = (k: number) => y0 + ((k + 0.5) / ROWS) * H
  let lo = Array.from({ length: ROWS }, (_, k) => w[(k + 1) * 2] ?? core.x), hi = Array.from({ length: ROWS }, (_, k) => w[(2 * n - 2 - k) * 2] ?? core.x + core.w)
  // a wall that nobody drew runs from the last place where there was one to the next
  { const most = Math.max(...hi.map((x, k) => x - lo[k]!)); let a = -1; for (let k = 0; k < ROWS; k++) { if (hi[k]! - lo[k]! < most * 0.5) continue; if (a >= 0 && k - a > 1) for (let j = a + 1; j < k; j++) { const t = (j - a) / (k - a); lo[j] = Math.min(lo[j]!, lerp(lo[a]!, lo[k]!, t)); hi[j] = Math.max(hi[j]!, lerp(hi[a]!, hi[k]!, t)) } a = k }
    // one wall and the floor: the other wall is still to come
    const f = hi.findIndex((x, k) => x - lo[k]! >= most * 0.5); if (f > ROWS * 0.6 && lo.slice(0, f).every((x, k) => hi[k]! - x < most * 0.15 && Math.min(Math.abs(x - lo[f]!), Math.abs(hi[k]! - hi[f]!)) < most * 0.16)) for (let k = 0; k < f; k++) { lo[k] = lo[f]!; hi[k] = hi[f]! }
    // one side only: the other goes down with it
    if (a >= 0 && a < ROWS - 6) for (let j = a + 1; j < ROWS; j++) { lo[j] = Math.min(lo[j]!, lo[a]!); hi[j] = Math.max(hi[j]!, hi[a]!) } }
  const steady = (v: number[]) => v.map((_, k) => middling(v.slice(Math.max(0, k - 2), k + 3)))
  // a line of icing that shoots out over the edge does not make the cake wider
  const lo2 = steady(lo), hi2 = steady(hi), W = Math.max(8, Math.max(...hi2) - Math.min(...lo2)), wide = (k: number) => hi2[k]! - lo2[k]!
  lo = lo.map((x, k) => (k < 3 ? x : Math.max(x, lo2[k]! - W * 0.025))); hi = hi.map((x, k) => (k < 3 ? x : Math.min(x, hi2[k]! + W * 0.025)))
  /* the face on top, if they looked down on it: two lines that meet at both sides */
  const faceOn = (x0: number, x1: number, th: number): Rim | null => {
    const tw = x1 - x0, tops: number[] = [], seconds: number[] = [], gaps: number[] = []
    for (let c = 0; c < 9; c++) {
      const x = lerp(x0, x1, 0.1 + 0.1 * c), ys: number[] = []
      for (const p of lines) for (let k = 0; k + 3 < p.length; k += 2) { const a = p[k]!, b = p[k + 2]!; if ((a <= x) !== (b <= x)) ys.push(lerp(p[k + 1]!, p[k + 3]!, (x - a) / (b - a))) }
      ys.sort((a, b) => a - b)
      const top = ys[0], next = top === undefined ? undefined : ys.find((y) => y > top + Math.max(3, tw * 0.018))
      if (top === undefined && c > 1 && c < 7) return null
      tops.push(x, top ?? y0 + th * 0.2); seconds.push(x, next ?? 1e6); gaps.push(next === undefined ? 1e6 : next - top!)
    }
    // one side of it may have been left open
    const g0 = (gaps[3]! + gaps[4]! + gaps[5]!) / 3, g1 = (Math.min(gaps[0]!, g0) + Math.min(gaps[8]!, g0)) / 2, bow = (p: number[]) => (p[3]! + p[15]!) / 2 - (p[7]! + p[9]! + p[11]!) / 3
    if (g0 < tw * 0.035 || g0 > tw * 0.66 || g0 > th * 0.66 || g1 > g0 * 0.86 || gaps[1]! > g0 * 1.15 || gaps[7]! > g0 * 1.15 || turnsOf(seconds.slice(2, 16), tw * 0.035) > 1 || bow(tops) - bow(seconds) < g0 * 0.04) return null
    const yt = Math.min(tops[7]!, tops[9]!, tops[11]!), yb = Math.max(seconds[7]!, seconds[9]!, seconds[11]!)
    return { x: (x0 + x1) / 2, y: (yt + yb) / 2, rx: tw / 2, ry: (yb - yt) / 2 }
  }
  const whole = faceOn(middling(lo.slice(ROWS >> 1)), middling(hi.slice(ROWS >> 1)), H), below = whole ? ((whole.y + whole.ry - y0) / H) * ROWS + 1 : 4
  const cuts: number[] = [0]
  for (let k = Math.max(4, Math.ceil(below)); k < ROWS - 3; k++) {
    const from = cuts[cuts.length - 1]!, j = wide(k + 1) - wide(k - 2)
    // what stands above a step has walls of its own; a round top only grows
    if (whole && k < below + ROWS * 0.12) continue
    if (j > Math.min(W * 0.15, Math.max(W * 0.07, wide(k + 1) * 0.22)) && wide(k - 2) > W * 0.16 && k - from > 3 && wide(Math.min(ROWS - 1, k + 6)) < wide(k + 1) * 1.12 + 2 && wide(k - 2) < wide(from + Math.floor((k - from) * 0.35)) * 1.3 + 2) { let m = k - 1; for (let t = k - 1; t <= k + 2; t++) if (wide(t) - wide(t - 1) > wide(m) - wide(m - 1)) m = t; if (m - from > 3 && ((m - from) / ROWS) * H > wide(m - 1) * 0.15) { cuts.push(m); k = m + 3 } }
  }
  cuts.push(ROWS)
  const tiers: Tier[] = []
  for (let c = 0; c + 1 < cuts.length; c++) {
    const a = cuts[c]!, z = cuts[c + 1]!, half = a + Math.floor((z - a) / 2), L: number[] = [], R: number[] = []
    for (let k = a; k < z; k++) { L.push(lo[k]!, at(k)); R.push(hi[k]!, at(k)) }
    const from = z < ROWS ? a + Math.floor((z - a) * 0.3) : half, to = z < ROWS ? a + Math.ceil((z - a) * 0.8) : z, x0 = middling(lo.slice(from, to)), x1 = middling(hi.slice(from, to))
    tiers.push({ x0, x1: Math.max(x1, x0 + 4), y0: a ? y0 + (a / ROWS) * H : y0, y1: z === ROWS ? y1 : y0 + (z / ROWS) * H, l: L, r: R, dome: false, level: a ? y0 + (a / ROWS) * H : y0, rim: null })
  }
  const T = tiers[0]!
  T.rim = tiers.length === 1 ? whole : faceOn(T.x0, T.x1, T.y1 - T.y0)
  if (!T.rim) {
    // how its upper edge runs from wall to wall: slanted is a level top drawn in a hurry, round is a dome
    const tops: number[] = [], m0 = T.l.length / 2, q = Math.floor(m0 * 0.25), xa = Math.max(T.x0, T.l[q * 2]!), xb = Math.max(xa + 4, Math.min(T.x1, T.r[q * 2]!))
    for (let c = 0; c < 9; c++) { const x = lerp(xa, xb, 0.06 + 0.11 * c); let y = 1e9; for (const p of lines) for (let k = 0; k + 3 < p.length; k += 2) { const a = p[k]!, b = p[k + 2]!; if ((a <= x) !== (b <= x)) y = Math.min(y, lerp(p[k + 1]!, p[k + 3]!, (x - a) / (b - a))) } if (y < T.y0 + (T.y1 - T.y0) * 0.8) tops.push(y) }
    if (tops.length > 5) { const n = tops.length, m = n >> 1, up = Math.min(tops[0]!, tops[n - 1]!) - (tops[m - 1]! + tops[m]! + tops[m + 1]!) / 3; T.dome = up > (T.x1 - T.x0) * 0.07; T.level = middling(tops.slice(1, -1)) }
  }
  /* lines across it: icing that runs down in waves, layers of filling */
  const layers: Layer[] = []
  for (const { k, s } of body) {
    const b = s.box, mid = cy_(b); let c = tiers.findIndex((t) => mid >= t.y0 && mid <= t.y1); if (c < 0) c = tiers.length - 1
    const t = tiers[c]!, tw = t.x1 - t.x0, th = t.y1 - t.y0, front = t.rim ? t.rim.y + t.rim.ry : t.y0
    if (s.closed || wound(s) || b.w < tw * 0.34 || b.w > tw * 1.35 || b.h > Math.max(tw * 0.3, th * 0.4) || mid < front + th * 0.06 || mid > t.y1 - th * 0.07) continue
    if (t.rim && Math.abs(low_(b) - front) < th * 0.05 && b.h > t.rim.ry * 0.5) continue
    const p = across(Array.from(s.pts), t.x0, t.x1, 18); layers.push({ k, p, wave: turnsOf(p, Math.max(3.5, tw * 0.028)) >= 3, tier: c })
  }
  layers.sort((a, b) => a.p[19]! - b.p[19]!)
  for (const q of body) ks.add(q.k)
  return { tiers, layers, sticks, plate: toldPlate ? { x: toldPlate[0]!, y: toldPlate[1]!, w: toldPlate[2]!, h: toldPlate[3]! } : plate?.s.box ?? null, body: body.filter((q) => !layers.some((l) => l.k === q.k)).map((q) => q.k), ks, box: core }
}

/** A drop of fire: round below, drawn out to a tip that leans. */
const tongue = (x: number, y: number, w: number, tx: number, ty: number) => { const h = y - ty; return curve([x, y, x - w * 0.36, y - h * 0.1, x - w * 0.5, y - h * 0.32, lerp(x - w * 0.34, tx, 0.35), y - h * 0.62, tx, ty, lerp(x + w * 0.36, tx, 0.3), y - h * 0.58, x + w * 0.5, y - h * 0.3, x + w * 0.35, y - h * 0.08], true, 3) }

export function cake(e: Easel, o: SceneObject, i: number) {
  const ink = inkOf(e, o)
  if (!ink.length) return rest(e, o, i, e.role('snow'), () => false)
  const B = ink.map(({ s }) => s.box).reduce(joined), v = readCake(o, ink, B), im = arrive(e, 0.05, 0.5), g = arrive(e, 0.15, 0.5), more = arrive(e, 0.4, 0.8), r = lots(e, o), L = lamp(e), side = L.side < 0 ? 1 : -1, night = e.scene.night, last = v.tiers[v.tiers.length - 1]!, W = last.x1 - last.x0, foot = last.y1, line = clamp(W * 0.013, 2.8, 5), { cover, edge, done } = edging(e, i)
  const dyeAt = (k: number) => { const s = e.scene.strokes[k]!; return s.neutral ? null : e.tinted(s.color) }
  // three kinds a pastry cook would know: rose on cream, chocolate on sponge, white on rose
  const dyed = dyeOf(e, o, v.body, (x, y) => v.tiers.some((t) => x > t.x0 && x < t.x1 && y > t.y0 && y < t.y1)) ?? (o.tint && !ink.some(({ s }) => s.role) ? e.tinted(o.tint) : null), white = e.role('snow'), cream = mix(white, e.role('sunGlow'), 0.3), rose = mix(e.role('petal'), white, 0.3), kind = Math.floor(r(1) * 3), dark = mix(e.role('trunk'), e.role('heart'), 0.2)
  const c = dyed ?? [cream, mix(e.role('sand'), e.role('sunGlow'), 0.35), mix(rose, white, 0.25)][kind]!, iced0 = v.layers.find((l) => l.wave && dyeAt(l.k)), iced = iced0 ? dyeAt(iced0.k)! : dyed ? mix(dyed, white, 0.62) : [rose, dark, white][kind]!, jam = mix(e.role('heart'), iced, 0.15), ct = e.look.contour(c, night), warm = e.role('sunGlow'), power = 0.4 + 0.6 * night
  const eye = v.tiers[0]!.rim ? clamp(v.tiers[0]!.rim.ry / v.tiers[0]!.rim.rx, 0.08, 0.5) : 0.2 * im

  /* what it stands on */
  const pg = v.plate ? 1 : arrive(e, 0.3, 0.65), q: Rim = v.plate ? { x: cx_(v.plate), y: cy_(v.plate), rx: v.plate.w / 2, ry: clamp(v.plate.h / 2, v.plate.w * 0.04 * im + 1.5, v.plate.w * 0.2) } : { x: (last.x0 + last.x1) / 2, y: foot - W * 0.05, rx: W * lerp(0.52, 0.66, pg), ry: W * lerp(0.52, 0.66, pg) * clamp(eye, 0.13, 0.3) }
  if (v.plate) { const seat = foot - Math.min((W / 2) * eye * 0.95, (last.y1 - last.y0) * 0.3); q.y = clamp(q.y, seat - q.ry * 0.3, seat + q.ry * 0.3); const a = Math.min(q.x - q.rx, last.x0 - W * 0.05), z = Math.max(q.x + q.rx, last.x1 + W * 0.05); q.x = (a + z) / 2; q.rx = (z - a) / 2 }
  if (pg > 0.03) {
    const china = v.plate ? ink.find(({ s }) => s.box === v.plate && !s.neutral) : undefined, p = china ? e.tinted(china.s.color) : mix(white, e.role('water'), 0.16), land = floor(e, q.y), deep = q.ry * 0.22 + 2, whole = ellipse(q.x, q.y, q.rx, q.ry, 0, 40), under = ellipse(q.x, q.y + deep, q.rx * 0.97, q.ry, 0, 40)
    floorShadow(e, [under], q.y + q.ry + deep, 0.75 * pg)
    e.shade({ paths: [ellipse(q.x + L.side * -q.rx * 0.05, q.y + q.ry * 0.5 + deep, q.rx * 0.98, q.ry * 0.75, 0, 28)], color: mix(land, e.role('shadow'), 0.55 * pg), mat: Material.shadow, detail: 0.6 })
    e.fill({ paths: [under], color: come(land, tone(e, p, -0.85), pg), mat: Material.object, detail: 0.75, flow: { mode: 'angle', at: [0], force: 0.7 } })
    e.fill({ paths: [whole], color: come(land, tone(e, p, 0.7), pg), color2: come(land, tone(e, p, -0.3), pg), grad: [q.x - side * q.rx, 0, q.x + side * q.rx, 0], mat: Material.object, bulge: 0.12, detail: 0.7, flow: { mode: 'contour', force: 0.8 } })
    if (q.ry > 8) e.fill({ paths: [ellipse(q.x, q.y + q.ry * 0.06, q.rx * 0.84, q.ry * 0.8, 0, 36)], color: come(land, tone(e, p, -0.3), pg), color2: come(land, tone(e, p, 0.35), pg), grad: [q.x - side * q.rx, 0, q.x + side * q.rx, 0], mat: Material.object, detail: 0.75, flow: { mode: 'contour', force: 0.8 } })
    edge(closing(whole), line * 0.85, e.look.contour(p, night), pg)
    edge(lip({ ...q, y: q.y + deep }, 0.12, Math.PI - 0.12, 0.97, 24), line * 0.7, e.look.contour(p, night), 0.7 * pg)
  } else floorShadow(e, v.tiers.map((t) => [t.x0, t.y0, t.x1, t.y0, t.x1, t.y1, t.x0, t.y1]), foot, 0.8)

  /* tier upon tier, from the plate up */
  const tops: Rim[] = [], several = v.tiers.length > 1
  for (let n = v.tiers.length - 1; n >= 0; n--) {
    const t = v.tiers[n]!, w = t.x1 - t.x0, h = t.y1 - t.y0, mx = (t.x0 + t.x1) / 2, up = v.tiers[n - 1], on_ = n === v.tiers.length - 1 ? floor(e, foot) : c
    const rim: Rim = t.rim ?? { x: mx, y: t.dome ? t.y0 + h * 0.42 : t.level, rx: w / 2, ry: Math.min((w / 2) * eye * (t.dome ? 0.8 : 1), h * 0.4) }, sag = Math.min(rim.ry * 0.95, h * 0.3)
    // both walls: a hand's worth of what they drew, the rest a baker's tin
    const k0 = t.dome ? 0 : rim.y, wallL: number[] = [], wallR: number[] = [], m = t.l.length / 2, round = t.r[(m - 2) * 2]! - t.l[(m - 2) * 2]! < w * 0.84 && m > 6, end = t.y1 - (round ? 0 : sag), keep = t.dome || round ? 1 : lerp(1, 0.4, im), tl = t.l, tr = t.r, fitted = (v: number[]) => { const at = (f0: number, f1: number) => { const q: number[] = []; for (let k = Math.floor(m * f0); k < Math.max(Math.floor(m * f0) + 1, Math.floor(m * f1)); k++) q.push(v[k * 2]!); return middling(q) }, a = at(0.35, 0.6), b = at(0.62, 0.92), s = round || several ? 0 : clamp((b - a) / 0.29, -w * 0.4, w * 0.4); return (y: number) => a + s * ((y - t.y0) / h - 0.475) }, fl = fitted(tl), fr = fitted(tr), hold = (x: number, f: number, y: number) => (t.dome || (round && y > t.y0 + h * 0.5) ? x : lerp(f, clamp(x, f - w * 0.05, f + w * 0.05), keep))
    for (let k = 0; k < m; k++) { const y = tl[k * 2 + 1]!; if (y <= k0 + 2 || y >= end - 1) continue; wallL.push(hold(tl[k * 2]!, fl(y), y), y); wallR.push(hold(tr[k * 2]!, fr(y), y), y) }
    const a0 = t.dome ? wallL[0] ?? t.x0 : lerp(fl(rim.y), wallL[0] ?? t.x0, 0.5), a1 = t.dome ? wallR[0] ?? t.x1 : lerp(fr(rim.y), wallR[0] ?? t.x1, 0.5), z0 = wallL[wallL.length - 2] ?? t.x0, z1 = wallR[wallR.length - 2] ?? t.x1, base = round ? [] : lip({ x: (z0 + z1) / 2, y: end, rx: (z1 - z0) / 2, ry: sag }, Math.PI, 0, 1, 14)
    const head = t.dome ? [] : [a0, rim.y], tail = t.dome ? [] : [a1, rim.y], trunk = [...head, ...wallL, ...base, ...reversed([...tail, ...wallR])]
    rim.x = t.dome ? mx : (a0 + a1) / 2; if (!t.dome && !(t.rim && im < 0.05)) rim.rx = (a1 - a0) / 2
    const xL = (y: number) => { let x = a0; for (let k = 0; k < wallL.length; k += 2) if (wallL[k + 1]! <= y) x = wallL[k]!; return x }, xR = (y: number) => { let x = a1; for (let k = 0; k < wallR.length; k += 2) if (wallR[k + 1]! <= y) x = wallR[k]!; return x }
    // straight down its side, at u from -1 (left) to 1 (right)
    const strip = (u0: number, u1: number, y0: number, y1: number) => { const p: number[] = [], z: number[] = []; for (let k = 0; k <= 6; k++) { for (const [u, l] of [[u0, p], [u1, z]] as const) { const f = Math.sqrt(Math.max(0, 1 - u * u)), y = lerp(y0 + f * rim.ry, y1 - sag + f * sag, k / 6); l.push(lerp(xL(y), xR(y), (u + 1) / 2), y) } } return path([...p, ...reversed(z)]) }
    const hoops = { mode: 'angle' as const, at: [0] as [number], force: 0.55 }, sheen = { mode: 'angle' as const, at: [Math.PI / 2] as [number], force: 0.5 }
    e.fill({ paths: [path(trunk)], color: tone(e, c, 0.5), color2: tone(e, c, -0.55), grad: [side > 0 ? t.x0 : t.x1, t.y0, side > 0 ? t.x1 : t.x0, t.y0 + h * 0.3], mat: Material.object, bulge: 0.5, detail: 0.55, flow: hoops })
    cover(trunk); if (!t.dome) cover(ellipse(rim.x, rim.y, rim.rx, rim.ry, 0, 24))
    // a hand that models by itself would make a crease of the edge between two tones
    if (im > 0.05 && w > 24 && !t.dome && !handmade(e)) {
      e.fill({ paths: [strip(0.3 * side, 0.97 * side, rim.y, t.y1)], color: come(tone(e, c, -0.12), tone(e, c, -0.2), im), color2: come(tone(e, c, -0.5), tone(e, c, -1), im), grad: [lerp(mx, side > 0 ? t.x1 : t.x0, 0.3), 0, side > 0 ? t.x1 : t.x0, 0], mat: Material.object, bulge: 0.15, detail: 0.6, flow: sheen })
      if (w > 60) e.fill({ paths: [strip(-0.72 * side, -0.42 * side, rim.y, t.y1)], color: come(tone(e, c, 0.35), tone(e, c, 1), im), mat: Material.object, detail: 0.6, flow: sheen })
    }

    /* lines that were drawn across it */
    const mine = v.layers.filter((l) => l.tier === n), drip = mine.find((l) => l.wave && l.p[19]! < t.y0 + h * 0.75), ground = (y: number, u: number) => rim.y + Math.sqrt(Math.max(0, 1 - u * u)) * rim.ry + y
    for (const l of mine) if (l !== drip) {
      const col = dyeAt(l.k) ?? (l.wave ? iced : jam), thick = clamp(h * 0.055, 3, 13), my = l.p.reduce((s, y, k) => (k % 2 ? s + y / (l.p.length / 2) : s), 0), p = l.p.map((q_, k) => { if (k % 2 === 0) return lerp(xL(my), xR(my), 0.012 + 0.976 * (k / (l.p.length - 2))); const u = (k - 1) / (l.p.length - 2) * 2 - 1; return l.wave ? q_ : lerp(q_, my + (Math.sqrt(Math.max(0, 1 - u * u)) - 0.75) * sag * 0.9, im) })
      const line_ = curve(p, false, 2)
      e.fill({ paths: [path(band(line_, thick * (l.wave ? 1.25 : 1)))], color: come(tone(e, c, -0.4), tone(e, col, 0.25), 0.55 + 0.45 * im), color2: come(tone(e, c, -0.6), tone(e, col, -0.6), 0.55 + 0.45 * im), grad: [side > 0 ? t.x0 : t.x1, 0, side > 0 ? t.x1 : t.x0, 0], mat: Material.object, bulge: l.wave ? 0.5 : 0.2, detail: 0.85, flow: { mode: 'contour', force: 0.8 } })
      edge(Array.from(band(line_, 0, thick * 0.55)).slice(0, line_.length), line * 0.6, tone(e, mix(col, c, 0.2), -1.2), 0.75, true)
    }

    /* the face on top and the icing that runs down from it */
    const ig = drip ? 1 : g * (up && h < W * 0.1 ? 0 : 1), face = ellipse(rim.x, rim.y, rim.rx, rim.ry, 0, 40), ice = come(c, iced, drip ? Math.max(0.6, im) : ig)
    if (ig > 0.03 && h > 12) {
      const N = drip ? 0 : Math.round(clamp(w / 24, 4, 11)), edgeY: number[] = []
      if (drip) for (let k = drip.p.length - 2; k >= 0; k -= 2) { const u = clamp((drip.p[k]! - mx) / (w / 2), -1, 1); edgeY.push(clamp(drip.p[k]!, xL(drip.p[k + 1]!), xR(drip.p[k + 1]!)), Math.max(drip.p[k + 1]!, ground(h * 0.03, u))) }
      // each run has a round end, and no two are the same length
      else for (let k = N; k >= 0; k--) for (const [f, deep] of [[0.36, 1], [0, 1], [-0.36, 0.94], [-0.5, 0.12]] as const) { const u = clamp(((k + f * 0.8) / N) * 2 - 1, -1, 1), x = Math.sin(u * Math.PI * 0.5), d = Math.min(h * 0.5, w * 0.24) * ig * (0.24 + deep * (0.12 + 0.62 * r(20 + n * 30 + k))); if (k === 0 && f < 0) continue; edgeY.push(lerp(xL(rim.y), xR(rim.y), 0.5 + 0.5 * x), ground(d, x)) }
      const run = curve(edgeY, false, drip ? 4 : 3), first = t.dome ? [...reversed(wallR.filter((_, k) => wallR[(k & ~1) + 1]! < edgeY[1]!)), ...wallL.filter((_, k) => wallL[(k & ~1) + 1]! < edgeY[edgeY.length - 1]!)] : []
      const coat = t.dome ? [...reversed(first), ...reversed(Array.from(run))] : [...lip(rim, Math.PI, 0, 1, 16).map((q_, k) => (k % 2 ? 2 * rim.y - q_ : q_)), ...run]
      if (coat.length > 8) {
        e.fill({ paths: [path(coat)], color: tone(e, ice, 0.6), color2: tone(e, ice, -0.55), grad: [side > 0 ? t.x0 : t.x1, t.y0, side > 0 ? t.x1 : t.x0, t.y0 + h * 0.4], mat: Material.object, bulge: 0.55, detail: 0.75, flow: sheen })
        edge(run, line * 0.8, tone(e, mix(ice, ct, 0.35), -0.8), 0.9 * Math.max(ig, 0.4))
      }
    }
    if (!t.dome && rim.ry > 1.5) {
      e.fill({ paths: [face], color: tone(e, ice, 0.9), color2: tone(e, ice, 0.15), grad: [rim.x - side * rim.rx, rim.y - rim.ry, rim.x + side * rim.rx, rim.y + rim.ry], mat: Material.object, bulge: 0.08, detail: 0.65, flow: { mode: 'contour', force: 0.75 } })
      edge(closing(face), line * 0.8, ct, t.rim ? 0.85 : 0.75 * im)
    }
    edge(t.dome ? trunk.concat(trunk[0]!, trunk[1]!) : [...head, ...wallL, ...base, ...reversed([...tail, ...wallR])], line, ct)
    // it throws its shadow on the tier it stands on
    tops.unshift(t.dome ? { x: mx, y: t.y0 + h * 0.1, rx: w * 0.3, ry: h * 0.08 } : rim)
    if (up && im > 0.05) { const uw = up.x1 - up.x0; e.fill({ paths: [ellipse((up.x0 + up.x1) / 2 + side * uw * 0.09, rim.y + rim.ry * 0.12, uw * 0.56, Math.min(rim.ry * 0.82, uw * 0.14), 0, 26)], color: come(tone(e, ice, 0.5), tone(e, ice, -0.65), im), mat: Material.object, detail: 0.6 }) }
    // pearls of cream round its foot
    if (more > 0.05 && w > 70 && !round) { const N = Math.round(clamp(w / 17, 7, 17)), s = (w / N) * 0.56 * more, balls: Float32Array[] = []; for (let k = 0; k <= N; k++) { const a = Math.PI * (1 - k / N), x = mx + Math.cos(a) * (z1 - z0) / 2, y = end + Math.sin(a) * sag; balls.push(ellipse(x, y - s * 0.35, s * (0.92 + 0.16 * r(300 + n * 20 + k)), s * 0.86, 0, 9) as Float32Array) } e.fill({ paths: balls, color: come(on_, tone(e, ice, 0.75), more), color2: come(on_, tone(e, ice, -0.6), more), grad: [side > 0 ? t.x0 : t.x1, 0, side > 0 ? t.x1 : t.x0, 0], mat: Material.object, bulge: 0.7, detail: 0.9 }) }
  }

  /* rosettes and cherries on top, where the candles leave room */
  const top = tops[0]!, tw = top.rx * 2, T = v.tiers[0]!, few = v.sticks.length < 4
  if (more > 0.05 && tw > 60 && top.ry > 5 && !T.dome) {
    const N = Math.round(clamp(tw / 26, 6, 10)), s = clamp((tw / N) * 0.36, 5, 17) * more, puffs: Float32Array[] = [], fruit: Float32Array[] = [], shine: Float32Array[] = []
    for (const back of [true, false]) for (let k = 0; k < N; k++) {
      const a = ((k + 0.5) / N) * Math.PI * 2, x = top.x + Math.cos(a) * top.rx * 0.83, y = top.y + Math.sin(a) * top.ry * 0.8
      if (Math.sin(a) < 0 !== back || v.sticks.some((q_) => Math.abs(q_.foot[0] - x) < s * 0.9 + q_.fat / 2 && y > q_.foot[1] - s * 2.2 && y < q_.foot[1] + s * 1.5)) continue
      puffs.push(ellipse(x, y - s * 0.4, s, s * 0.78, 0, 10) as Float32Array)
      if (few && k % 2 === 0 && s > 7) { fruit.push(ellipse(x, y - s * 1.2, s * 0.62, s * 0.6, 0, 10) as Float32Array); shine.push(ellipse(x - side * s * 0.2, y - s * 1.4, s * 0.17, s * 0.14, 0, 6) as Float32Array) }
    }
    const pale = mix(iced, white, 0.55)
    if (puffs.length) e.fill({ paths: puffs, color: come(iced, tone(e, pale, 0.9), more), color2: come(iced, tone(e, pale, -0.45), more), grad: [top.x - side * top.rx, 0, top.x + side * top.rx, 0], mat: Material.object, bulge: 0.75, detail: 0.9 })
    if (fruit.length) { e.fill({ paths: fruit, color: come(iced, tone(e, e.role('heart'), 0.35), more), color2: come(iced, tone(e, e.role('heart'), -0.6), more), grad: [top.x - side * top.rx, 0, top.x + side * top.rx, 0], mat: Material.object, bulge: 0.85, detail: 0.95 }); e.fill({ paths: shine, color: come(e.role('heart'), mix(white, e.role('heart'), 0.2), more), mat: Material.object, detail: 1 }) }
  }

  /* candles, the farthest first */
  const ledge = (x: number) => { let y = 1e9; for (const [k, t] of v.tiers.entries()) if (x > t.x0 - 2 && x < t.x1 + 2) { if (!t.dome) y = Math.min(y, tops[k]!.y); else for (let j = 0; j < t.l.length; j += 2) if (t.l[j]! <= x && t.r[j]! >= x) { y = Math.min(y, t.l[j + 1]!); break } } return y < 1e8 ? Math.min(y, B.y + B.h) : 0 }
  const sticks = v.sticks.slice(0, 14).sort((a, b) => a.foot[1] - b.foot[1]), xs = sticks.map((s) => s.foot[0]).sort((a, b) => a - b), gapX = xs.length > 1 ? middling(xs.slice(1).map((x, k) => x - xs[k]!)) : 99, slim = clamp(Math.min(W * 0.042, gapX * 0.6), Math.min(9, 3 + W * 0.018), 16), stripes: Float32Array[] = [], paints = (['water', 'petal', 'sun', 'foliageLight'] as const).map((k) => mix(e.role(k), white, 0.35))
  const fires: { x: number; y: number; w: number; tx: number; ty: number; g: number }[] = []
  for (const [n, s] of sticks.entries()) {
    const w = s.fat || slim, dye = dyeAt(s.ks[0]!), col = dye ?? paints[ink.findIndex((q_) => q_.k === s.ks[0]) % 4]!, tall = Math.hypot(s.top[0] - s.foot[0], s.top[1] - s.foot[1]), F: Spot = [s.foot[0], Math.max(s.foot[1], ledge(s.foot[0]) + (s.fat ? 0.5 : 0.2) * top.ry * im)], U: Spot = s.top, dx = U[0] - F[0], dy = U[1] - F[1], l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l, p = path([F[0] + nx * w / 2, F[1] + ny * w / 2, U[0] + nx * w / 2, U[1] + ny * w / 2, U[0] - nx * w / 2, U[1] - ny * w / 2, F[0] - nx * w / 2, F[1] - ny * w / 2])
    e.fill({ paths: [p], color: tone(e, mix(col, warm, 0.12 * power), 0.7), color2: tone(e, col, -0.6), grad: [F[0] - side * w / 2, 0, F[0] + side * w / 2, 0], mat: Material.object, bulge: 0.5, detail: 0.9, flow: { mode: 'angle', at: [Math.atan2(dy, dx)], force: 0.8 } })
    cover(p); edge([p[0]!, p[1]!, p[2]!, p[3]!, p[4]!, p[5]!, p[6]!, p[7]!], line * 0.65, e.look.contour(col, night), 0.9)
    if (im > 0.1 && w > 5 && tall > w * 2) for (let k = 1; k * w * 1.5 < l - w * 0.7; k++) { const t = (k * w * 1.5) / l, z = t + (w * 0.7) / l, h = (w * 0.42) / l, pt = (t_: number, u: number): Spot => [F[0] + dx * t_ + nx * w * u * 0.48, F[1] + dy * t_ + ny * w * u * 0.48]; stripes.push(path([...pt(t, 1), ...pt(z, -1), ...pt(z + h, -1), ...pt(t + h, 1)])) }
    const f = s.flame, fh = f ? Math.max(f.h, w * 1.4) : clamp(w * 2.6, 10, 40), fg = f ? 1 : g
    if (fg > 0.04) { const x = f ? lerp(cx_(f), U[0], 0.35) : U[0], y = f ? Math.min(Math.max(low_(f), U[1] - fh * 0.3), U[1] + 1) : U[1] - fh * 0.12; fires.push({ x, y, w: f ? clamp(f.w, fh * 0.36, fh * 0.7) : fh * 0.46, tx: f ? cx_(f) : x + fh * 0.06 * (r(400 + n) - 0.5), ty: f ? Math.min(f.y, y - fh * 0.6) : y - fh * fg, g: fg }) }
    if (w > 5) e.line({ pts: path([U[0], U[1], U[0] + w * 0.04, U[1] - Math.min(fh * 0.3, w)]), width: clamp(w * 0.16, 2, 4), color: mix(e.role('shadow'), ct, 0.5), alpha: 0.9, object: i })
  }
  if (stripes.length) e.fill({ paths: stripes, color: come(paints[0]!, white, im), mat: Material.object, detail: 0.95 })
  if (fires.length) {
    // a lamp's light, not the sun's: that one goes down at night in every paintbox, and white turns blue
    const fire = mix(e.role('sun'), e.role('heart'), 0.3), blaze = e.role('windowLit'), hearts: Float32Array[] = []
    for (const f of fires) { const air = e.behind(f.ty); e.fill({ paths: [tongue(f.x, f.y, f.w, f.tx, f.ty)], color: come(air, mix(fire, blaze, 0.5), f.g), color2: come(air, tone(e, fire, 0.2), f.g), grad: [0, f.y, 0, f.ty], mat: Material.light, bulge: 0.2, detail: 0.85, glow: 0.85 * f.g, flow: { mode: 'flame', at: [f.x, f.y, f.ty], force: 0.9 } }); hearts.push(tongue(f.x, f.y - (f.y - f.ty) * 0.05, f.w * 0.55, lerp(f.x, f.tx, 0.7), lerp(f.y, f.ty, 0.68)) as Float32Array) }
    e.fill({ paths: hearts, color: mix(blaze, e.role('star'), 0.55), mat: Material.light, detail: 0.9, glow: fires[0]!.g })
    for (const f of fires) if (f.w > 7) e.line({ pts: closing(tongue(f.x, f.y, f.w, f.tx, f.ty)), width: clamp(f.w * 0.09, 2, 3.4), color: mix(fire, e.role('heart'), 0.2), alpha: 0.6 * f.g, closed: true, object: i })
  }
  done()
  rest(e, o, i, iced, (k) => v.ks.has(k))
}

/* ---------------------------------------------------------------- ice cream */

interface Scoop { p: number[]; b: Box; ks: number[]; swirl: boolean }
interface Cone { L: Spot; R: Spot; l: Spot; r: Spot; ks: Set<number>; scoops: Scoop[]; skirts: { p: number[]; k: number }[]; wafer: number[]; waffle: number[] }

function readIce(o: SceneObject, ink: Ink[], B: Box): Cone {
  const D = Math.hypot(B.w, B.h), foot = low_(B), ks = new Set<number>(), told = o.parts.cone
  let wafer = ink.filter(({ s }) => s.role === 'cone' || (!s.role && low_(s.box) > foot - B.h * 0.25 && s.box.h > B.h * 0.28))
  if (!wafer.length) wafer = ink.filter(({ s }) => s.role !== 'scoop').sort((a, b) => low_(b.s.box) - low_(a.s.box)).slice(0, 1)
  if (!wafer.length) wafer = ink.slice(0, 1)
  const pts = wafer.map(({ s }) => (s.closed ? closing(s.pts) : s.pts)), T = wafer.map(({ s }) => s.box).reduce(joined), fy = low_(T)
  let tip: Spot = [0, fy], tn = 0, x0 = 1e9, x1 = -1e9
  for (const p of pts) for (let k = 0; k < p.length; k += 2) if (p[k + 1]! > fy - T.h * 0.05) { tip[0] += p[k]!; tn++; x0 = Math.min(x0, p[k]!); x1 = Math.max(x1, p[k]!) }
  tip = [tip[0] / Math.max(1, tn), fy]
  /* where the wafer ends: the level line that fits best on two walls going down to the tip */
  const cands: { L: Spot; R: Spot; more: number }[] = [], add = (a: Spot, b: Spot, more = 0) => { cands.push(a[0] < b[0] ? { L: a, R: b, more } : { L: b, R: a, more }) }
  let el: Spot = tip, er: Spot = tip, ml = -1e9, mr = -1e9
  for (const p of pts) for (let k = 0; k < p.length; k += 2) { const x = p[k]! - tip[0], y = fy - p[k + 1]!, a = -x + y * 0.42, b = x + y * 0.42; if (a > ml) { ml = a; el = [p[k]!, p[k + 1]!] } if (b > mr) { mr = b; er = [p[k]!, p[k + 1]!] } }
  add(el, er)
  // one level line from wall to wall is where the ice begins; several are the pattern of the wafer
  const bars = ink.filter(({ s }) => !s.closed && !wafer.some((q) => q.s === s) && s.box.w > T.w * 0.45 && s.box.h < s.box.w * 0.45 && s.box.x > T.x - T.w * 0.15 && s.box.x + s.box.w < T.x + T.w * 1.15 && cy_(s.box) > T.y + T.h * 0.12 && cy_(s.box) < T.y + T.h * 0.7)
  if (bars.length === 1) { const p = bars[0]!.s.pts, n = p.length; add([p[0]!, p[1]!], [p[n - 2]!, p[n - 1]!], 0.3) }
  for (const { s } of ink) {
    if (s.box.w < T.w * 0.4 || wound(s)) continue
    const q = simplify(s.closed ? closing(s.pts) : s.pts, D * 0.035)
    for (let k = 0; k + 3 < q.length; k += 2) if (Math.abs(q[k + 2]! - q[k]!) > T.w * 0.4 && Math.abs(q[k + 3]! - q[k + 1]!) < 0.5 * Math.abs(q[k + 2]! - q[k]!) && Math.max(q[k + 1]!, q[k + 3]!) < fy - B.h * 0.22) add([q[k]!, q[k + 1]!], [q[k + 2]!, q[k + 3]!], wafer.length === 1 && s === wafer[0]!.s ? 0.28 : 0)
  }
  // drawn in one go with the ice: where the walls stop going straight
  const w = walls(pts, T.y, fy, 24), n = 26, lo = (k: number) => w[(k + 1) * 2]!, hi = (k: number) => w[(2 * n - 2 - k) * 2]!, yr = (k: number) => T.y + ((k + 0.5) / 24) * T.h
  for (let k = 17; k > 2; k--) { const s = (18 - k) / Math.max(1, 21 - 18), a = lo(18) + (lo(18) - lo(21)) * s, b = hi(18) + (hi(18) - hi(21)) * s; if (lo(k) < a - T.w * 0.1 || hi(k) > b + T.w * 0.1) { if (k < 16) add([lo(k + 1), yr(k + 1)], [hi(k + 1), yr(k + 1)], pts.length === 1 ? 0.3 : 0); break } }
  // or where the coil begins that sits on it
  if (pts.length === 1) for (let k = 17; k > 2; k--) { const y = yr(k), p = pts[0]!; let n_ = 0; for (let j = 0; j + 3 < p.length; j += 2) if ((p[j + 1]! <= y) !== (p[j + 3]! <= y)) n_++; if (n_ > 3) { if (k < 16) add([lo(k + 1), yr(k + 1)], [hi(k + 1), yr(k + 1)], 0.2); break } }
  let best = cands[0]!, score = -1e9
  for (const c of cands) {
    let off = 0, m = 0, above = 0, all = 0
    const mid = (x: number) => lerp(c.L[1], c.R[1], clamp((x - c.L[0]) / Math.max(1, c.R[0] - c.L[0]), 0, 1))
    for (const p of pts) for (let k = 0; k < p.length; k += 4) {
      const x = p[k]!, y = p[k + 1]!; all++
      if (y < mid(x) - B.h * 0.05) { above++; continue }
      const t = clamp((fy - y) / Math.max(1, fy - mid(x)), 0, 1), a = lerp(tip[0], c.L[0], t), b = lerp(tip[0], c.R[0], t); off += Math.min(Math.abs(x - a), Math.abs(x - b), Math.abs(y - mid(x))); m++
    }
    let far = 0; for (const c_ of [c.L, c.R]) { let d = 1e9; for (const p of pts) for (let k = 0; k < p.length; k += 2) d = Math.min(d, Math.hypot(p[k]! - c_[0], p[k + 1]! - c_[1])); far += Math.max(0, d - D * 0.03) }
    const v = c.more + (c.R[0] - c.L[0]) / B.w * 0.6 - (far / D) * 6 - (off / Math.max(1, m) / D) * 13 - (above / Math.max(1, all)) * 0.3
    if (v > score) { score = v; best = c }
  }
  let L = told ? [told[0]!, told[1]!] as Spot : best.L, R = told ? [told[2]!, told[3]!] as Spot : best.R
  if (told) tip = [told[4]!, told[5]!]
  if (R[0] - L[0] < 6) { L = [tip[0] - T.w / 2, T.y]; R = [tip[0] + T.w / 2, T.y] }
  const rw = R[0] - L[0], cup = !told && x1 - x0 > rw * 0.34, half = cup ? (x1 - x0) / 2 : rw * 0.035, bx = cup ? (x0 + x1) / 2 : tip[0]
  const rimAt = (x: number) => lerp(L[1], R[1], clamp((x - L[0]) / rw, 0, 1)), v: Cone = { L, R, l: [bx - half, tip[1]], r: [bx + half, tip[1]], ks, scoops: [], skirts: [], wafer: wafer.map((q) => q.k), waffle: [] }
  for (const q of wafer) ks.add(q.k)
  /* what lies above it */
  const pieces: Ink[] = []
  // the ice that hangs together with the cone
  for (const { k, s } of wafer) {
    const p = s.pts, up: number[] = []; let high = 1e9
    for (let j = 0; j < p.length; j += 2) if (p[j + 1]! < rimAt(p[j]!) - B.h * 0.035) { up.push(p[j]!, p[j + 1]!); high = Math.min(high, p[j + 1]!) }
    if (up.length > 7 && box(up).w > rw * 0.7 && Math.min(L[1], R[1]) - high > B.h * 0.12 && (areaOf(up) > rw * rw * 0.12 || up.length > 60)) { const b = box(up); let l = 0; for (let j = 2; j < up.length; j += 2) l += Math.hypot(up[j]! - up[j - 2]!, up[j + 1]! - up[j - 1]!); const coil = l > (b.w + b.h) * 3; v.scoops.push({ p: coil ? walls([up], b.y, low_(b), 14) : up, b, ks: [k], swirl: coil }) }
  }
  for (const q of ink) {
    if (wafer.includes(q)) continue
    const { s, k } = q, b = s.box, p = s.pts, m = p.length, d = Math.hypot(b.w, b.h), gap = Math.hypot(p[0]! - p[m - 2]!, p[1]! - p[m - 1]!), over = rimAt(cx_(b)) - cy_(b)
    if (s.role === 'waffle' || (s.role !== 'scoop' && over < -B.h * 0.03 && b.x > L[0] - rw * 0.12 && b.x + b.w < R[0] + rw * 0.12)) { v.waffle.push(k); ks.add(k); continue }
    if (b.h < b.w * 0.45 && Math.abs(over) < B.h * 0.12 && s.role !== 'scoop' && !s.closed && ink.length > 2 && turnsOf(across(Array.from(p), b.x, b.x + b.w, 14), Math.max(2.5, rw * 0.04)) >= 2) { v.skirts.push({ p: across(Array.from(p), b.x, b.x + b.w, 16), k }); ks.add(k); continue }
    // the line of the rim itself
    let level = 0; for (let j = 0; j < m; j += 2) if (Math.abs(p[j + 1]! - rimAt(p[j]!)) < B.h * 0.05) level++
    if (s.role !== 'scoop' && b.w > rw * 0.5 && ((Math.abs(over) < B.h * 0.045 && b.h < rw * 0.22) || level > m * 0.32)) { ks.add(k); continue }
    if (d < D * 0.13 || (straight(s) > 0.92 && !s.closed) || over < 0 && s.role !== 'scoop' && b.w < rw * 0.4) continue
    if (wound(s)) { v.scoops.push({ p: walls([p], b.y, low_(b), 14), b, ks: [k], swirl: true }); ks.add(k); continue }
    const hang = p[1]! > b.y + b.h * 0.45 && p[m - 1]! > b.y + b.h * 0.45
    if (b.w > rw * 0.26 && (s.closed || gap < d * 0.42 || (hang && gap < b.w * 1.05 && areaOf(p) > b.w * b.h * 0.4))) { v.scoops.push({ p: Array.from(p), b, ks: [k], swirl: false }); ks.add(k); continue }
    pieces.push(q)
  }
  // halves that only make a ball together
  if (pieces.length === 1) {
    // one ball, not finished yet: as soon as most of it is there it closes by itself, until then a ball of ours stands in for it
    const { s, k } = pieces[0]!, b = s.box, p = Array.from(s.pts), end = p.length - 2
    if (b.w > rw * 0.6 && b.h > rw * 0.3) { const at = p[1]! < p[end + 1]! ? 0 : end, other = at ? 0 : end, c = Math.abs(p[other]! - L[0]) < Math.abs(p[other]! - R[0]) ? R : L; p.splice(at ? p.length : 0, 0, c[0], c[1]); if (areaOf(p) > b.w * b.h * 0.42) { v.scoops.push({ p, b: box(p), ks: [k], swirl: false }); ks.add(k) } }
  } else if (pieces.length) { const b = pieces.map(({ s }) => s.box).reduce(joined), low = Math.max(low_(b), Math.min(L[1], R[1]) - B.h * 0.02); if (b.h > B.h * 0.1 && b.w > rw * 0.25) { v.scoops.push({ p: walls(pieces.map(({ s }) => s.pts), b.y, low, 16).map((q, k) => (k % 2 ? q : clamp(q, b.x, b.x + b.w))), b: { ...b, h: low - b.y }, ks: pieces.map((q) => q.k), swirl: false }); for (const q of pieces) ks.add(q.k) } }
  // one within the other is a mark on it
  v.scoops = v.scoops.filter((s) => { const inner = v.scoops.some((t) => t !== s && t.b.w * t.b.h > s.b.w * s.b.h * 2.6 && within(t.p, cx_(s.b), cy_(s.b))); if (inner) for (const k of s.ks) ks.delete(k); return !inner })
  for (const s of v.scoops) if (!s.swirl && s.b.h > s.b.w * 0.8) { const e_ = walls([closing(s.p)], s.b.y, low_(s.b), 18), wob = (at: (k: number) => number) => { const q: number[] = []; for (let k = 0; k < 18; k++) q.push(k, at(k)); return turnsOf(q, s.b.w * 0.035) }; if (wob((k) => e_[(k + 1) * 2]!) + wob((k) => e_[(38 - k) * 2]!) >= 4) s.swirl = true }
  v.scoops.sort((a, b) => low_(b.b) - low_(a.b))
  return v
}

/** The part of a round thing that is turned away from the light: thick in the middle, nothing at both ends. */
function rind(p: number[], cx: number, cy: number, dx: number, dy: number, deep: number): Float32Array | null {
  const out: number[] = [], back: number[] = [], n = p.length / 2, dot = (k: number) => { const x = p[(k % n) * 2]! - cx, y = p[(k % n) * 2 + 1]! - cy; return (x * dx + y * dy) / (Math.hypot(x, y) || 1) }
  let from = 0; while (from < n && dot(from) > 0.05) from++
  if (from === n) return null
  for (let k = from; k < from + n; k++) { const d = dot(k); if (d <= 0.05) { if (out.length > 10) break; out.length = 0; back.length = 0; continue } const x = p[(k % n) * 2]!, y = p[(k % n) * 2 + 1]!, t = deep * d; out.push(x, y); back.push(lerp(x, cx, t), lerp(y, cy, t)) }
  return out.length > 7 ? path([...out, ...reversed(back)]) : null
}

export function icecream(e: Easel, o: SceneObject, i: number) {
  const ink = inkOf(e, o)
  if (!ink.length) return rest(e, o, i, e.role('sand'), () => false)
  const B = ink.map(({ s }) => s.box).reduce(joined), v = readIce(o, ink, B), im = arrive(e, 0.05, 0.5), g = arrive(e, 0.12, 0.5), more = arrive(e, 0.4, 0.8), r = lots(e, o), L = lamp(e), side = L.side < 0 ? 1 : -1, night = e.scene.night, rw = Math.hypot(v.R[0] - v.L[0], v.R[1] - v.L[1]), H = B.h, line = clamp(rw * 0.024, 2.8, 4.8), { cover, edge, done } = edging(e, i), white = e.role('snow')
  const dyeAt = (ks: number[]) => { for (const k of ks) { const s = e.scene.strokes[k]!; if (!s.neutral) return e.tinted(s.color) } return null }
  const Q: Quad = [...v.L, ...v.R, ...v.r, ...v.l], biscuit = mix(mix(e.role('sand'), e.role('wood'), 0.35), e.role('sunGlow'), 0.25), dye = dyeOf(e, o, v.wafer.filter((k) => !v.scoops.some((s) => s.ks.includes(k))), (x, y) => within(Q, x, y)), one = dye && ink.every(({ s }) => s.color[0] === ink[0]!.s.color[0] && s.color[1] === ink[0]!.s.color[1] && s.color[2] === ink[0]!.s.color[2]), wafer = dye ? (one ? mix(biscuit, dye, 0.22) : dye) : biscuit, ct = e.look.contour(wafer, night), tip: Spot = [(v.l[0] + v.r[0]) / 2, v.l[1]]

  /* it needs something to stand in: a small block of wood with a hole */
  const sg = arrive(e, 0.35, 0.7), land = floor(e, tip[1]), bw = clamp(rw * 0.42, 14, 70), bh = clamp(H * 0.1, 8, 44), by = tip[1] + bh * 0.25, wood = e.role('wood'), block: Rim = { x: tip[0], y: by - bh * 0.62, rx: bw, ry: bw * 0.26 }
  floorShadow(e, [Q], sg > 0.5 ? by + block.ry * 0.5 : tip[1], 0.55)
  if (sg > 0.03) {
    e.shade({ paths: [ellipse(block.x - L.side * bw * 0.1, by + block.ry * 0.3, bw * 1.1, block.ry * 1.05, 0, 26)], color: mix(land, e.role('shadow'), 0.6 * sg), mat: Material.shadow, detail: 0.6 })
    const wall = [block.x - bw, block.y, ...lip({ ...block, y: by - block.ry * 0.2 }, Math.PI, 0, 1, 14), block.x + bw, block.y]
    e.fill({ paths: [path(wall)], color: come(land, tone(e, wood, 0.4), sg), color2: come(land, tone(e, wood, -0.9), sg), grad: [block.x - side * bw, 0, block.x + side * bw, 0], mat: Material.wood, bulge: 0.4, detail: 0.75, flow: { mode: 'angle', at: [Math.PI / 2], force: 0.7 } })
    cover(wall); edge(wall, line * 0.85, e.look.contour(wood, night), sg)
    const face = ellipse(block.x, block.y, bw, block.ry, 0, 30)
    e.fill({ paths: [face], color: come(land, tone(e, wood, 0.75), sg), color2: come(land, tone(e, wood, -0.1), sg), grad: [block.x - side * bw, 0, block.x + side * bw, 0], mat: Material.wood, detail: 0.75, flow: { mode: 'contour', force: 0.8 } })
    cover(face); edge(closing(face), line * 0.8, e.look.contour(wood, night), sg)
    e.fill({ paths: [ellipse(block.x, block.y + block.ry * 0.04, bw * 0.5, block.ry * 0.46, 0, 22)], color: come(land, tone(e, wood, -1.3), sg), mat: Material.shadow, detail: 0.9 })
  }

  /* the wafer; what of it stands in the block is not seen */
  const hid = sg > 0.5 ? clamp((tip[1] - block.y) / Math.max(1, tip[1] - (v.L[1] + v.R[1]) / 2), 0, 0.4) * ramp(0.5, 0.9, sg) : 0, qa = on(Q, 0, 1 - hid), qb = on(Q, 1, 1 - hid), ax = tip[0] - (v.L[0] + v.R[0]) / 2, ay = tip[1] - (v.L[1] + v.R[1]) / 2, al = Math.hypot(ax, ay) || 1, sagX = (ax / al) * rw * 0.1 * im, sagY = (ay / al) * rw * 0.1 * im, lean = Math.atan2(ay, ax)
  const cone = [...v.L, ...on([...v.L, ...v.R, ...qb, ...qa], 0, 0.5), ...qa, lerp(qa[0], qb[0], 0.5) + sagX * 0.4, lerp(qa[1], qb[1], 0.5) + sagY * 0.4, ...qb, ...on([...v.L, ...v.R, ...qb, ...qa], 1, 0.5), ...v.R]
  e.fill({ paths: [path(cone)], color: tone(e, wafer, 0.6), color2: tone(e, wafer, -0.6), grad: side > 0 ? [v.L[0], v.L[1], v.R[0], v.R[1]] : [v.R[0], v.R[1], v.L[0], v.L[1]], mat: Material.object, bulge: 0.5, detail: 0.7, flow: { mode: 'angle', at: [lean], force: 0.6 } })
  cover(cone)
  const N: Quad = [...v.L, ...v.R, ...qb, ...qa], at = (u: number, t: number) => on(N, u, t), u0 = side > 0 ? 0.6 : 0.4, u1 = side > 0 ? 1 : 0
  if (im > 0.05 && rw > 24 && !handmade(e)) e.fill({ paths: [path([...at(u0, 0.02), ...at(u1, 0.02), ...at(u1, 1), ...at(u0, 1)])], color: come(tone(e, wafer, -0.1), tone(e, wafer, -0.45), im), color2: come(tone(e, wafer, -0.6), tone(e, wafer, -1.1), im), grad: [...at(u0, 0.3), ...at(u1, 0.3)], mat: Material.object, bulge: 0.1, detail: 0.7, flow: { mode: 'angle', at: [lean], force: 0.6 } })
  // the pattern of the iron
  const groove = tone(e, wafer, -1.25)
  if (v.waffle.length > 1) for (const k of v.waffle) { const s = e.scene.strokes[k]!; e.line({ pts: s.pts, from: s.raw, press: s.press, width: line * 0.85, color: s.neutral ? groove : e.tinted(s.color), role: 'detail', object: i }) }
  else {
    for (const k of v.waffle) v.ks.delete(k)
    if (g > 0.04 && rw > 26) for (const way of [0, 1]) for (let k = 0; k < 6; k++) {
      // straight on the flat biscuit, bent once it is rolled up
      const a = -0.75 + k * 0.32, p: number[] = []
      for (let j = 0; j <= 8; j++) { const t = 0.1 + (j / 8) * 0.88, u = a + t * 0.9; if (u < 0.02 || u > 0.98) continue; p.push(...at(way ? 1 - u : u, t)) }
      if (p.length > 5) edge(p, line * 0.7, groove, 0.75 * g, true)
    }
  }
  edge([...qa, ...v.L], line, ct); edge([...v.R, ...qb], line, ct)

  /* the rolled edge */
  const cg = Math.max(im, 0.001), collar = (t: number) => { const p: number[] = []; for (let k = 0; k <= 10; k++) { const u = k / 10, f = 4 * u * (1 - u), [x, y] = at(u, t); p.push(x + sagX * f, y + sagY * f) } return p }, rimP = [...collar(0), ...reversed(collar(0.1 * cg))]
  if (im > 0.05 && rw > 24) { e.fill({ paths: [path(rimP)], color: come(wafer, tone(e, wafer, 0.9), im), color2: come(wafer, tone(e, wafer, -0.5), im), grad: side > 0 ? [v.L[0], v.L[1], v.R[0], v.R[1]] : [v.R[0], v.R[1], v.L[0], v.L[1]], mat: Material.object, bulge: 0.4, detail: 0.8 }); cover(rimP) }
  edge(collar(0.1 * cg), line * 0.8, ct, 0.8 * im); edge(collar(0), line * 0.9, ct)

  /* the ice */
  const flavours = [mix(e.role('petal'), white, 0.3), mix(white, e.role('sunGlow'), 0.42), mix(e.role('foliageLight'), white, 0.55), mix(e.role('trunk'), e.role('heart'), 0.18)], first = Math.floor(r(1) * 4), drawn = v.scoops.length > 0, ig = drawn ? 1 : g, mxr = (v.L[0] + v.R[0]) / 2, myr = (v.L[1] + v.R[1]) / 2
  if (!drawn) {
    // a ball of ours, flatter where the cone goes nearly up to the edge of the board
    const q = rw * 0.52, z = Math.min(q, Math.max(q * 0.3, (myr - 16) / 1.7))
    v.scoops.push({ p: Array.from(ellipse(mxr - (ax / al) * q * 0.72, myr - (ay / al) * z * 0.72, q, z * 0.94, 0, 30)), b: { x: mxr - q, y: myr - z * 1.7, w: q * 2, h: z * 1.9 }, ks: [], swirl: false })
  }
  // what fills the cone, up to the first ball
  if (ig > 0.03 && drawn) { const s = v.scoops[0]!, b = s.b, c = dyeAt(s.ks) ?? flavours[first]!, y = s.swirl ? lerp(cy_(b), low_(b), 0.8) : cy_(b), hx = b.w * 0.36, mx = cx_(b); if (low_(b) < Math.max(v.L[1], v.R[1]) + H * 0.05) { const q = [...collar(0.03), mx + hx, y, mx - hx, y]; e.fill({ paths: [path(q)], color: tone(e, c, 0.3), color2: tone(e, c, -0.6), grad: [mx - side * b.w * 0.5, 0, mx + side * b.w * 0.5, 0], mat: Material.object, detail: 0.7 }); cover(q); edge([v.L[0], v.L[1], mx - hx, y], line * 0.9, e.look.contour(c, night)); edge([v.R[0], v.R[1], mx + hx, y], line * 0.9, e.look.contour(c, night)) } }
  // several balls touch: no wall shows between them, only ice in the shade
  if (v.scoops.length > 1 && im > 0.03) {
    const near = v.scoops.slice(0, 7).filter(({ b }) => low_(b) < Math.max(v.L[1], v.R[1]) + H * 0.3), c = mix(dyeAt(near[0]?.ks ?? []) ?? flavours[first]!, dyeAt(near[1]?.ks ?? []) ?? flavours[(first + 1) % 4]!, 0.5)
    if (near.length > 1) { const q = hull([...collar(0.03), ...near.flatMap(({ b }) => [cx_(b), cy_(b)])]), b = box(path(q)), air = e.behind(cy_(b)); e.fill({ paths: [path(q)], color: come(air, tone(e, c, 0.25), im), color2: come(air, tone(e, c, -0.4), im), grad: [0, b.y, 0, low_(b)], mat: Material.object, bulge: 0.35, detail: 0.7 }); cover(q) }
  }
  if (ig > 0.03) for (const [n, s] of v.scoops.slice(0, 7).entries()) {
    const step = Math.max(4, Math.hypot(s.b.w, s.b.h) / 22), p0 = Array.from(resample(path(s.p), step, true)), m = p0.length / 2, b = s.b, cx = cx_(b), cy = cy_(b), c = dyeAt(s.ks) ?? flavours[(first + n) % 4]!, air = e.behind(cy), ice = come(air, c, ig), k_ = e.look.contour(c, night), sits = low_(b) > Math.min(v.L[1], v.R[1]) - H * 0.08
    // the shake goes, the lobes stay
    let p = p0; for (let t = 0; t < 2; t++) p = p.map((q, k) => lerp(q, (p[(k + m * 2 - 2) % (m * 2)]! + p[(k + 2) % (m * 2)]!) / 2, 0.45 * im))
    if (s.swirl && im > 0.05) {
      /* soft ice: one roll upon the other, each a little smaller */
      const w = walls([closing(p)], b.y, low_(b), 20), half = (t: number) => { const k = clamp(Math.round(t * 19), 0, 19); return [w[(k + 1) * 2]!, w[(42 - k) * 2]!] as Spot }, R = Math.round(clamp((b.h / Math.max(1, b.w)) * 3.2, 3, 5)), h = b.h / R
      p = p.map((q, k) => (k % 2 ? q : lerp(q, cx, 0.5 * im))); e.fill({ paths: [path(p)], color: tone(e, ice, -0.3), color2: tone(e, ice, -0.8), grad: [b.x, b.y, b.x, low_(b)], mat: Material.object, detail: 0.6 }); cover(p)
      for (let k = R - 1; k >= 0; k--) {
        const t = (k + 0.5) / R, [a, z] = half(t), x = (a + z) / 2, rx = Math.max(((z - a) / 2) * 1.02, b.w * 0.1), y = b.y + t * b.h, roll = k ? Array.from(ellipse(x, y, rx, h * 0.68, 0.13 * side, 22)) : Array.from(tongue(x, y + h * 0.55, rx * 2.05, lerp(x, half(0)[0] * 0.5 + half(0)[1] * 0.5, 0.8), b.y))
        e.fill({ paths: [path(roll)], color: tone(e, ice, 0.75), color2: tone(e, ice, -0.75), grad: [x - side * rx * 0.8, y - h * 0.5, x + side * rx * 0.8, y + h * 0.6], mat: Material.object, bulge: 0.75, detail: 0.7, flow: { mode: 'contour', force: 0.8 } })
        cover(roll); edge(closing(roll), line * 0.8, k_, 0.9 * ig)
      }
      continue
    }
    const dx = side * 0.8, dy = 0.6
    e.fill({ paths: [path(p)], color: tone(e, ice, 0.75), color2: tone(e, ice, -0.45), grad: [cx - dx * b.w * 0.42, cy - dy * b.h * 0.42, cx + dx * b.w * 0.42, cy + dy * b.h * 0.42], mat: Material.object, bulge: 0.85, detail: 0.6, flow: { mode: 'contour', force: 0.7 } })
    cover(p)
    if (im > 0.05 && b.w > 26) {
      const shade_ = rind(p, cx, cy, dx, dy, 0.42), light = rind(p.map((q, k) => lerp(q, k % 2 ? cy : cx, 0.2)), cx, cy, -dx, -dy, 0.3)
      if (shade_) e.fill({ paths: [shade_], color: come(tone(e, ice, -0.3), tone(e, ice, -0.95), im), color2: come(tone(e, ice, -0.2), tone(e, ice, -0.4), im), grad: [cx + dx * b.w * 0.5, cy + dy * b.h * 0.5, cx + dx * b.w * 0.2, cy + dy * b.h * 0.2], mat: Material.object, detail: 0.65, flow: { mode: 'contour', force: 0.8 } })
      if (light) e.fill({ paths: [light], color: come(tone(e, ice, 0.6), mix(tone(e, ice, 1), white, 0.4), im), mat: Material.object, detail: 0.75, flow: { mode: 'contour', force: 0.8 } })
    }
    /* the frill where the spoon let go of it */
    const skirt = n === 0 ? v.skirts[0] : undefined, fg = skirt ? 1 : g
    if (fg > 0.04 && b.w > 22 && (sits || v.scoops.length > 1)) {
      const y = skirt ? 0 : sits ? Math.min(low_(b), Math.max(v.L[1], v.R[1])) - b.h * 0.02 : low_(b) - b.h * 0.1, x0 = Math.max(b.x + b.w * 0.02, sits ? v.L[0] - rw * 0.08 : -1e9), x1 = Math.min(b.x + b.w * 0.98, sits ? v.R[0] + rw * 0.08 : 1e9), T = clamp(b.h * 0.13, 5, 26) * fg, M = Math.round(clamp((x1 - x0) / 15, 4, 9)), q: number[] = [], lean_ = (x: number) => (sits ? (lerp(v.L[1], v.R[1], clamp((x - v.L[0]) / Math.max(1, v.R[0] - v.L[0]), 0, 1)) - Math.max(v.L[1], v.R[1])) : 0)
      if (skirt) { const S = skirt.p; for (let k = 0; k < S.length; k += 2) q.push(S[k]!, S[k + 1]!); const top: number[] = []; for (let k = S.length - 2; k >= 0; k -= 4) top.push(S[k]!, S[k + 1]! - T * 1.5); q.push(...top) }
      else { for (let k = 0; k <= M * 2; k++) { const u = k / (M * 2), x = lerp(x0 - T * 0.2, x1 + T * 0.2, u); const y_ = y + lean_(x) + (sits ? 4 * u * (1 - u) * rw * 0.07 : 4 * u * (1 - u) * T * 0.5); if (k % 2) { const d = T * (0.45 + 0.6 * r(60 + n * 20 + k)), hw = ((x1 - x0) / M) * 0.27; q.push(x - hw, y_ + d * 0.9, x + hw, y_ + d) } else q.push(x, y_ + T * 0.08) } for (let k = 4; k >= 0; k--) { const u = k / 4, x = lerp(x0, x1, u); q.push(x, y + lean_(x) - T * (0.65 + 0.35 * Math.sin(u * Math.PI))) } }
      const f = curve(q, true, 3), fb = box(f)
      e.fill({ paths: [f], color: tone(e, ice, 0.85), color2: tone(e, ice, -0.6), grad: [fb.x + (side > 0 ? 0 : fb.w), fb.y, fb.x + (side > 0 ? fb.w : 0), low_(fb)], mat: Material.object, bulge: 0.6, detail: 0.85 })
      cover(f); edge(f.slice(0, Math.max(8, (skirt ? skirt.p.length : M * 6 + 2) * 3)), line * 0.8, k_, 0.9 * fg)
    }
    edge(closing(p), line, k_, ig)
    // scraped furrows, and crumbs of chocolate or nut
    if (more > 0.05 && b.w > 44) {
      for (let k = 0; k < 3; k++) { const q = 0.32 + 0.2 * k, a0 = (side > 0 ? Math.PI * 1.08 : Math.PI * 1.92) + 0.3 * (r(500 + n * 9 + k) - 0.5), a: number[] = []; for (let j = 0; j <= 6; j++) { const t = a0 + side * (j / 6) * (0.75 + 0.35 * r(510 + n * 9 + k)); a.push(cx + Math.cos(t) * b.w * 0.5 * q, cy + Math.sin(t) * b.h * 0.5 * q) } edge(a, line * 0.7, tone(e, c, k % 2 ? 0.95 : -0.5), 0.6 * more, true) }
      const bits: Float32Array[] = []
      if (r(540 + n) < 0.6) for (let k = 0; k < 9; k++) { const a = r(550 + n * 20 + k) * Math.PI * 2, q = 0.78 * Math.sqrt(r(570 + n * 20 + k)), x = cx + Math.cos(a) * b.w * 0.5 * q, y = cy + Math.sin(a) * b.h * 0.5 * q, z = clamp(b.w * 0.03, 2.4, 6) * more; if (within(p, x, y)) bits.push(path([x - z, y - z * 0.4, x + z * 0.6, y - z * 0.8, x + z, y + z * 0.4, x - z * 0.5, y + z * 0.7])) }
      if (bits.length) e.fill({ paths: bits, color: come(c, (first + n) % 4 === 3 ? tone(e, white, -0.2) : mix(e.role('trunk'), e.role('shadow'), 0.2), more), mat: Material.object, detail: 1 })
    }
  }
  done()
  rest(e, o, i, dyeAt(v.scoops[0]?.ks ?? []) ?? flavours[first]!, (k) => v.ks.has(k))
}
