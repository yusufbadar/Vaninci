/**
 * How he draws: contours searched for with several lines, tone in parallel strokes falling from upper left to
 * lower right. Every stroke is a pure function of its own shape and of a lattice fixed to the page, so nothing
 * moves because something else was added. Numbers: docs/research/leonardo.md, sections 4 to 6.
 */
import type { Path } from '../../types.ts'
import { GALL, type Ink, Mask } from './quill.ts'

export const RAD = Math.PI / 180
export const clamp = (v: number, a = 0, b = 1) => (v < a ? a : v > b ? b : v)
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t
export const ease = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t) }

/** A number from numbers: the same shape gets the same seed for ever. */
export function hash(...n: number[]): number {
  let h = 2166136261
  for (const v of n) { h = Math.imul(h ^ Math.round(v), 16777619); h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); h ^= h >>> 12 }
  return h >>> 0
}
export const unit = (...n: number[]) => hash(...n) / 4294967296
/** Shader seeds must survive a trip through a float. */
export const small = (h: number) => h % 65521

/** Smooth noise along a line, 0..1. */
export function drift(x: number, seed: number): number {
  const i = Math.floor(x), f = x - i, t = f * f * (3 - 2 * f)
  return lerp(cheap(i, seed), cheap(i + 1, seed), t)
}
function cheap(i: number, s: number): number { let h = Math.imul((i + 7919) ^ Math.imul(s, 0x9e3779b1), 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); return ((h ^ (h >>> 16)) >>> 0) / 4294967296 }

/* ------------------------------------------------------------------ lines */

/** A piece of line with its arc length, and where each point came from before it was cleaned up. */
export class Run {
  readonly x: number[] = []
  readonly y: number[] = []
  readonly fx: number[] = []
  readonly fy: number[] = []
  readonly s: number[] = []
  /** filled by at() */
  px = 0; py = 0; qx = 0; qy = 0; tx = 1; ty = 0
  private i = 0

  push(x: number, y: number, fx = x, fy = y) {
    const n = this.x.length, d = n ? Math.hypot(x - this.x[n - 1]!, y - this.y[n - 1]!) : 0
    if (n && d < 0.05) return
    this.x.push(x); this.y.push(y); this.fx.push(fx); this.fy.push(fy); this.s.push(n ? this.s[n - 1]! + d : 0)
  }
  get L() { return this.s[this.s.length - 1] ?? 0 }

  /** The point s along the line; beyond an end it runs on straight, as a pen that overshoots does. */
  at(s: number) {
    const { x, y, fx, fy } = this, S = this.s, n = x.length
    let i = Math.min(this.i, n - 2)
    while (i > 0 && S[i]! > s) i--
    while (i < n - 2 && S[i + 1]! < s) i++
    this.i = i
    const l = S[i + 1]! - S[i]! || 1, t = (s - S[i]!) / l
    this.px = lerp(x[i]!, x[i + 1]!, t); this.py = lerp(y[i]!, y[i + 1]!, t)
    this.qx = lerp(fx[i]!, fx[i + 1]!, t); this.qy = lerp(fy[i]!, fy[i + 1]!, t)
    // the direction is taken over a few points, so that a polygon of short sides does not twitch
    const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 2), dx = x[b]! - x[a]!, dy = y[b]! - y[a]!, m = Math.hypot(dx, dy) || 1
    this.tx = dx / m; this.ty = dy / m
  }
}

/** Cut a line where it turns sharply: nobody bends a quill round a corner. */
export function runs(p: Path, closed: boolean, from?: Path): Run[] {
  let n = p.length >> 1
  // a repeated first point would look like a corner
  if (closed && n > 2 && Math.hypot(p[0]! - p[n * 2 - 2]!, p[1]! - p[n * 2 - 1]!) < 0.5) n--
  if (n < 2) return []
  const at = (i: number) => (closed ? ((i % n) + n) % n : clamp(i, 0, n - 1))
  const turn = new Float32Array(n)
  for (let i = closed ? 0 : 1; i < (closed ? n : n - 1); i++) {
    // look about nine units to either side
    const X = p[i * 2]!, Y = p[i * 2 + 1]!
    let a = i, b = i, da = 0, db = 0
    for (let k = 0; k < 12 && da < 9; k++) { const q = at(a - 1); if (q === a) break; a = q; da = Math.hypot(p[a * 2]! - X, p[a * 2 + 1]! - Y) }
    for (let k = 0; k < 12 && db < 9; k++) { const q = at(b + 1); if (q === b) break; b = q; db = Math.hypot(p[b * 2]! - X, p[b * 2 + 1]! - Y) }
    if (da < 1 || db < 1) continue
    turn[i] = Math.acos(clamp(((X - p[a * 2]!) * (p[b * 2]! - X) + (Y - p[a * 2 + 1]!) * (p[b * 2 + 1]! - Y)) / (da * db), -1, 1))
  }
  const cuts: number[] = []
  for (let i = 0; i < n; i++) {
    if (turn[i]! < 0.82) continue
    // a built shape with long sides (a window, battlements): every right angle of it is a corner, whatever its neighbours do
    if (closed && turn[i]! > 1.1 && [-1, 1].every((d) => { const q = at(i + d) * 2; return Math.hypot(p[q]! - p[i * 2]!, p[q + 1]! - p[i * 2 + 1]!) > 9 })) { cuts.push(i); continue }
    let top = true
    for (let k = -2; k <= 2 && top; k++) if (k && (turn[at(i + k)]! > turn[i]! || (turn[at(i + k)] === turn[i] && k < 0 && at(i + k) !== i))) top = false
    if (top) cuts.push(i)
  }
  const out: Run[] = [], piece = (a: number, b: number) => {
    const r = new Run()
    for (let i = a; i <= b; i++) { const k = at(i) * 2; r.push(p[k]!, p[k + 1]!, from ? from[k]! : p[k]!, from ? from[k + 1]! : p[k + 1]!) }
    if (r.x.length > 1 && r.L > 1.5) out.push(r)
  }
  if (closed) {
    if (cuts.length < 2) piece(cuts[0] ?? 0, (cuts[0] ?? 0) + n)
    else cuts.forEach((c, k) => piece(c, k + 1 < cuts.length ? cuts[k + 1]! : cuts[0]! + n))
  } else [0, ...cuts, n - 1].forEach((c, k, all) => { if (k + 1 < all.length) piece(c, all[k + 1]!) })
  return out
}

/** Reused for every stroke, so drawing makes no garbage. */
const buf = new Float32Array(6 * 2048)

export interface Nib {
  /** half width in board units at normal pressure, and how much ink it carries (1 = hatch, 2 = firm contour) */
  w: number
  load: number
  color: number
  mask: number
  seed: number
  dry?: number
  /** which side is outside: +1 left of travel, -1 right, 0 unknown. The shaded side gets the pressure. */
  out?: number
  /** toward the light, in the plane of the page */
  light?: readonly [number, number]
  /** where along its way the stroke is pressed hardest, 0..1: it begins and ends as a hair line */
  swell?: number
}

/** Lay one stroke along a run from sa to sb. `side` moves it sideways by an amount in board units. */
export function stroke(ink: Ink, r: Run, sa: number, sb: number, nib: Nib, side: (s: number) => number = () => 0, taper: [number, number] = [5, 14], step = 6.5) {
  const len = sb - sa
  if (len < 1.5 || ink.spent) return
  const n = Math.min(2047, Math.max(2, Math.ceil(len / step) + 1)), o = nib.out ?? 0, L = nib.light
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1), s = sa + len * t, k = i * 6
    r.at(s)
    const nx = r.ty, ny = -r.tx, d = side(s)
    let w = nib.w * (0.86 + 0.3 * drift(s / 42, nib.seed)), load = nib.load * (0.82 + 0.36 * drift(s / 75, nib.seed + 5))
    // a quill is broad across its slit and narrow along it: strokes that run with the hatching stay thin
    w *= 0.74 + 0.42 * Math.abs(r.tx * 0.616 - r.ty * 0.788)
    if (o && L) { const lit = o * (nx * L[0] + ny * L[1]); w *= lit > 0 ? 1 - 0.38 * lit : 1 - 0.62 * lit; load *= lit > 0 ? 1 - 0.3 * lit : 1 - 0.12 * lit }
    if (nib.swell) { const h = t < nib.swell ? t / nib.swell : (1 - t) / (1 - nib.swell); w *= 0.40 + 0.76 * h * (2 - h) * (0.55 + 0.45 * h); load *= 0.86 + 0.18 * h }
    w *= Math.min(1, 0.45 + (len * t) / Math.max(1, taper[0])) * Math.min(1, 0.25 + (0.75 * len * (1 - t)) / Math.max(1, taper[1]))
    buf[k] = r.px + nx * d; buf[k + 1] = r.py + ny * d; buf[k + 2] = r.qx + nx * d; buf[k + 3] = r.qy + ny * d; buf[k + 4] = w; buf[k + 5] = load
  }
  ink.line(buf, n, small(nib.seed), nib.color, nib.mask, nib.dry ?? 0.06)
}

/** Between two values of a list that is read from 0 to 1. */
export const along = (w: readonly number[], t: number) => { const q = clamp(t) * (w.length - 1), i = Math.min(w.length - 2, Math.floor(q)); return w.length < 2 ? w[0]! : lerp(w[i]!, w[i + 1]!, q - i) }

/** A point on the smooth curve through p (x, y, x, y ...), t from 0 to 1; the answer waits in `on`. */
export const on = { x: 0, y: 0 }
export function curveAt(p: ArrayLike<number>, t: number) {
  const n = p.length >> 1, q = clamp(t) * (n - 1), i = Math.min(n - 2, Math.floor(q)), f = q - i, a = Math.max(0, i - 1) * 2, b = i * 2, c = b + 2, d = Math.min(n - 1, i + 2) * 2, f2 = f * f, f3 = f2 * f
  const g = (k: number) => 0.5 * (2 * p[b + k]! + (p[c + k]! - p[a + k]!) * f + (2 * p[a + k]! - 5 * p[b + k]! + 4 * p[c + k]! - p[d + k]!) * f2 + (3 * p[b + k]! - p[a + k]! - 3 * p[c + k]! + p[d + k]!) * f3)
  on.x = g(0); on.y = g(1)
}

/**
 * A line that is known by few points without their corners. A corner is cut no further than a quarter of the shorter
 * side next to it, so a wall stays a wall and the bevel of a small window a bevel.
 */
export function rounded(r: Run): Run {
  if (r.x.length < 3 || r.L / r.x.length < 14) return r
  let q = r
  for (const most of [16, 6]) {
    const o = new Run(), { x, y, fx, fy, s } = q, n = x.length
    const at = (i: number, j: number, d: number) => { const t = d / Math.max(Math.abs(s[j]! - s[i]!), 0.1); o.push(lerp(x[i]!, x[j]!, t), lerp(y[i]!, y[j]!, t), lerp(fx[i]!, fx[j]!, t), lerp(fy[i]!, fy[j]!, t)) }
    at(0, 1, 0)
    for (let i = 1; i < n - 1; i++) { const d = Math.min(most, 0.27 * Math.min(s[i]! - s[i - 1]!, s[i + 1]! - s[i]!)); at(i, i - 1, d); at(i, i + 1, d) }
    at(n - 1, n - 2, 0)
    q = o
  }
  return q
}

/** One line through a few points, pressed the way `press` says along its length (1 = the full width of the nib). */
export function trace(ink: Ink, p: ArrayLike<number>, nib: Nib, press: readonly number[] = [0.45, 1, 0.4], step = 4, shake = 1) {
  const m = p.length >> 1
  if (m < 2 || ink.spent) return
  let L = 0
  for (let i = 1; i < m; i++) L += Math.hypot(p[i * 2]! - p[i * 2 - 2]!, p[i * 2 + 1]! - p[i * 2 - 1]!)
  const n = Math.min(2047, Math.max(m > 2 ? 5 : 3, Math.ceil(L / step) + 1)), off = Math.min(1.1, L * 0.012) * shake
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1), k = i * 6, s = t * L, w = along(press, t)
    curveAt(p, t)
    buf[k] = buf[k + 2] = on.x + (drift(s / 26, nib.seed) - 0.5) * off * 2; buf[k + 1] = buf[k + 3] = on.y + (drift(s / 26, nib.seed + 3) - 0.5) * off * 2
    buf[k + 4] = nib.w * w * (0.88 + 0.24 * drift(s / 30, nib.seed + 5)); buf[k + 5] = nib.load * (0.55 + 0.45 * Math.min(1.2, w)) * (0.85 + 0.3 * drift(s / 60, nib.seed + 7))
  }
  ink.line(buf, n, small(nib.seed), nib.color, nib.mask, nib.dry ?? 0.05)
}

/** A length in steps of the square root of two: what is planned for the whole of a growing line changes seldom. */
export const tread = (L: number) => 64 * 2 ** (Math.ceil(2 * Math.log2(Math.max(L, 16) / 64)) / 2)

export interface Contour {
  /** half width of the firm line */
  w: number
  load?: number
  color?: number
  seed: number
  /** region mask; `inner` for a line shifted outward by d is found by shifting back */
  mask: (inner: number) => number
  out?: number
  light?: readonly [number, number]
  /** how many pale lines search beside the firm one, and how far they stray */
  search: number
  stray: number
  /** units a line runs past its corners */
  over: number
  /** 0..1: how pale the whole thing is; distance and second thoughts */
  faint?: number
  dry?: number
  /** units over which both ends of the whole line are lost: where a limb runs into the body */
  fade?: number
  /** units from point to point; more on a crowded page */
  step?: number
  /** 0..1 at a place and the direction out of the body: how readily the line is left out there */
  open?: (x: number, y: number, nx: number, ny: number) => number
  /** for every run the stretches of it that nothing covers, from and to; without it the mask alone decides */
  seen?: readonly (readonly (readonly [number, number])[])[]
}

/**
 * An outline in metal. The point cannot press harder, so what matters is gone over again: long easy swings that lie on
 * each other in the middle and part at their ends, three to six deep where the form turns from the light. Toward the
 * light a single one is left, and it is lifted for a finger's breadth.
 */
function swings(ink: Ink, r: Run, spans: readonly (readonly [number, number])[], o: { c: Contour; seed: number; out: number; ring: boolean; nib: Nib; first: boolean; last: boolean }) {
  const { c, seed, out, ring, nib } = o, L = r.L, many = c.step || L < 34 ? 1 : L < 100 ? 2 : L < 260 ? 3 : 4, fade = c.fade ?? 0
  const outward = (s: number) => { r.at(ring ? ((s % L) + L) % L : clamp(s, 0, L)); return c.light && out ? out * (r.ty * c.light[0] - r.tx * c.light[1]) : 0 }
  for (let g = 0; g < many; g++) for (const [A, B] of spans) {
    const u = (j: number, n: number) => unit(seed, g, j, n), over = Math.min(c.over * (0.3 + 0.5 * u(0, 1)), L * 0.15), at0 = A <= 0.5, at1 = B >= L - 0.5, step = c.step ? 190 : (g ? 78 : 60) * (B - A < 90 ? 0.8 : 1)
    let a = g ? A + step * 0.5 * u(0, 2) : A - (at0 ? (ring ? 4 : over) : 0)
    for (let j = 1; a < B - 4 && j < 200; j++) {
      let b = a + step * (0.62 + 0.76 * u(j, 3))
      if (B - b < step * 0.36) b = B
      const lit = outward((a + b) / 2), end = b >= B, bare = lit > 0.10, stop = end ? (at1 ? (ring ? 6 + 8 * u(j, 4) : over) : -0.5) : 0
      // open where something says so: at a throat the fur is the edge
      r.at(clamp((a + b) / 2, 0, L))
      const loose = c.open ? c.open(r.px, r.py, r.ty * out, -r.tx * out) : 0
      if (g ? lit < 0.06 - 0.16 * (g - 1) && u(j, 5) > loose : u(j, 5) > loose * 0.8) {
        const way = out || 1, amp = g ? 1.5 : 0.8, e0 = way * amp * lerp(-0.8, 1.5, u(j, 6)), e1 = way * amp * lerp(-0.8, 1.5, u(j, 7)), sb = b + stop, sa = a, wob = Math.min(1, L * 0.006)
        const side = (s: number) => { const t = clamp((s - sa) / (sb - sa)) * 2 - 1; return (t < 0 ? e0 : e1) * t * t + (drift(s / 34, seed) - 0.5) * 2 * wob }
        const n: Nib = { ...nib, load: nib.load * (g ? 0.82 : bare ? 0.86 : 1) * (0.86 + 0.28 * u(j, 8)), seed: seed + g * 997 + j * 13 }
        const t: [number, number] = [j === 1 && !g && fade && o.first && at0 ? fade : 7, end && fade && o.last && at1 ? fade * 1.5 : 17]
        if (ring && sb > L && sa < L) { stroke(ink, r, sa, L, n, side, [t[0], 0.5], c.step); stroke(ink, r, 0, sb - L, n, (s) => side(s + L), [0.5, t[1]], c.step) } else if (ring && sa >= L) stroke(ink, r, sa - L, sb - L, n, (s) => side(s + L), t, c.step); else stroke(ink, r, sa, sb, n, side, t, c.step)
      }
      if (end) break
      a = b + (bare && !g ? lerp(3, 30, clamp(lit)) * (0.5 + 0.8 * u(j, 9)) : -(5 + 12 * u(j, 10)))
    }
  }
}

/**
 * One firm line and two or three pale ones beside it. The pale ones come first, wander across the firm one,
 * cover only part of the way and run past the corners. The firm one is a chain of short strokes: on six of his sheets
 * the pen is lifted every 3 to 20 mm (an outline of ours is 290 mm for 1000 units), each stroke swells from .3 to .9 mm
 * and thins out again, the next begins beside its end; toward the light they do not meet.
 */
export function contour(ink: Ink, all: Run[], closed: boolean, c: Contour) {
  if (ink.spent) return
  const { seed } = c, faint = c.faint ?? 0, color = c.color ?? GALL
  all.forEach((r, k) => {
    const L = r.L, s0 = seed + k * 101, ring = closed && all.length === 1, out = c.out ?? 0
    // the region lies to the left of the pen when "out" is right, and the other way round
    const nib = (w: number, load: number, seedOf: number, astray = 0): Nib => ({ w, load: load * (1 - 0.55 * faint), color, mask: c.seen ? Mask.all : c.mask(out * (Math.min(2, L * 0.08) + astray)), seed: seedOf, dry: c.dry, out, light: c.light }), spans = c.seen?.[k], open = !!spans && !(spans.length === 1 && spans[0]![0] <= 0 && spans[0]![1] >= L)
    const many = L < 26 ? 0 : ink.metal ? (L > 150 && c.search > 1 ? 1 : 0) : L < 90 ? Math.min(1, c.search) : c.search
    for (let i = 0; i < many; i++) {
      const u = (j: number) => unit(s0, i, j), stray = c.stray * (0.55 + 0.9 * u(1)) * Math.min(1, 0.3 + L / 170), way = (i % 2 ? -1 : 1) * (u(2) < 0.8 ? 1 : -1)
      const wave = (s: number) => stray * (way * 0.42 + 1.5 * (drift(s / (70 + 60 * u(3)) + 9 * u(4), s0 + i) - 0.5))
      const T = ring ? L : tread(L), part = 0.42 + 0.58 * u(5), a = ring ? L * u(6) : (T * (1 - part)) * u(7), over = c.over * (0.5 + 1.1 * u(8))
      const from = ring ? a : a < 12 ? -over : a, to = ring ? a + L * Math.min(1.06, part + 0.3) : a + T * part > L - 12 ? L + over : a + T * part
      if (to - from < 12) continue
      const thin = nib(c.w * (0.42 + 0.22 * u(9)), 0.72 + 0.4 * u(10), s0 + i * 7 + 3, stray * 0.6)
      if (open) { for (const [A, B] of spans) { const x = Math.max(from, A <= 0.5 ? from : A + 3), y = Math.min(to, B >= L - 0.5 ? to : B - 3); if (y - x > 12) stroke(ink, r, x, y, thin, wave, [6, 18], c.step) } }
      else if (ring && to > L) { stroke(ink, r, from, L, thin, wave, [3, 1], c.step); stroke(ink, r, 0, to - L, thin, (s) => wave(s + L), [1, 18], c.step) } else stroke(ink, r, from, to, thin, wave, [3, 18], c.step)
    }
    if (ink.metal) return swings(ink, r, spans ?? [[0, L]], { c, seed: s0, out, ring: ring && !open, nib: nib(c.w, c.load ?? 1.7, s0), first: k === 0, last: k === all.length - 1 })
    // the line he settled on
    const load = c.load ?? 1.95, turn = ring && !open, start = turn ? L * (0.1 + 0.2 * unit(s0, 2)) : 0, over = Math.min(c.over * (0.35 + 0.5 * unit(s0, 3)), L * 0.2), wob = Math.min(1.1, L * 0.006)
    const lost = c.fade ?? 0, first = lost && k === 0 ? lost : 4, final = lost && k === all.length - 1 ? lost * 1.5 : 0
    const outward = (s: number) => { r.at(ring ? ((s % L) + L) % L : s); return c.light && out ? out * (r.ty * c.light[0] - r.tx * c.light[1]) : 0 }
    let j = 0
    for (const [A, B] of open ? spans : [[start, start + L] as const]) {
      // a sheet that may run out of points gets long strokes, and what is short is one stroke
      const real = [!open || A <= 0.5, !open || B >= L - 0.5], step = c.step ? 190 : 68
      let a = A, gap = 0
      while (a < B - 1) {
        let b = a + step * (0.68 + 0.64 * unit(s0, 11, j))
        if (B - b < step * 0.42 || (a === A && B - A < 84)) b = B
        const head = a === A, last = b >= B, lit = outward(b), bare = !last && lit > 0.22 && unit(s0, 19, j) < 0.84, lap = 5 + 11 * unit(s0, 12, j)
        const sa = a + (head ? (real[0] ? -(turn ? 5 : over) : 0.5) : gap ? gap : -lap * 0.6), sb = b + (last ? (real[1] ? (turn ? 8 + 10 * unit(s0, 4) : over) : -0.5) : bare ? 0 : lap * 0.4)
        gap = bare ? lerp(3, 15, clamp(lit)) * (0.5 + 0.8 * unit(s0, 18, j)) : 0
        // each stroke swings out of the line a little at both ends, more to the outside
        const way = out || 1, d0 = way * lerp(-0.7, 1.7, unit(s0, 13, j)) * (head && !turn ? 0.4 : 1), d1 = way * lerp(-0.7, 1.7, unit(s0, 14, j)) * (last && !turn ? 0.4 : 1)
        if (c.open) { r.at(clamp((sa + sb) / 2, 0, L)); if (unit(s0, 23, j) < 0.7 * c.open(r.px, r.py, r.ty * out, -r.tx * out)) { a = b; j++; continue } }
        const n = nib(c.w * (0.92 + 0.26 * unit(s0, 15, j)), load * (0.85 + 0.3 * unit(s0, 16, j)), s0 + j * 13 + 40)
        n.swell = 0.30 + 0.42 * unit(s0, 20, j)
        const side = (s: number) => lerp(d0, d1, clamp((s - sa) / (sb - sa))) * (1 - Math.sin(Math.PI * clamp((s - sa) / (sb - sa)))) + (drift(s / 34, s0) - 0.5) * 2 * wob
        const t: [number, number] = [head && real[0] ? first : 5, last && real[1] ? final || 11 : 12]
        if (ring && sb > L && sa < L) { const cut = (L - sa) / (sb - sa), h = n.swell; stroke(ink, r, sa, L, { ...n, swell: Math.min(0.999, h / cut) }, side, [t[0], 0.5], c.step); stroke(ink, r, 0, sb - L, { ...n, swell: Math.max(0.001, (h - cut) / (1 - cut)) }, (s) => side(s + L), [0.5, t[1]], c.step) } else if (ring && sa >= L) stroke(ink, r, sa - L, sb - L, n, (s) => side(s + L), t, c.step); else stroke(ink, r, sa, sb, n, side, t, c.step)
        a = b
        j++
      }
    }
  })
}

/* ------------------------------------------------------------------ tone */

export interface Hatching {
  /** radians, y down: 38 degrees falls like a backslash */
  angle: number
  pitch: number
  /** half width of a middling line */
  w: number
  mask: number
  seed: number
  color?: number
  /** tone the page asks for at a point, 0..1; below zero nothing is drawn unless the volume is in shade */
  tone: (x: number, y: number) => number
  /** how much the light on the inflated form adds, and how far lines climb over it */
  volume?: number
  bend?: number
  /** on open paper: how far a stroke bows, as a share of its length */
  bow?: number
  /** a hand's reach: longer spans are worked in patches of about this length */
  len?: number
  /** toward the light, to know which end is dark */
  light: readonly [number, number]
  /** one layer, also with a metal point */
  once?: boolean
}

const cross: { u: number; w: number; gap: number }[][] = []

/** Parallel strokes across a region, each worked out exactly against the outline. `gaps` are left bare: eyes, highlights. */
export function hatch(ink: Ink, paths: Path[], evenOdd: boolean, h: Hatching, gaps: Path[] = [], pass = 0) {
  if (ink.worked) return
  // a metal point leaves hardly a line: two short combed layers, the second turned by 8 to 12 degrees, touch and become a tone
  if (ink.metal && !pass && !h.once) { const g = { ...h, len: Math.min(h.len ?? 95, 54) }; hatch(ink, paths, evenOdd, g, gaps, 1); hatch(ink, paths, evenOdd, { ...g, angle: h.angle - 0.14 - 0.07 * unit(h.seed, 7), seed: h.seed + 71 }, gaps, 2); return }
  const c = Math.cos(h.angle), s = Math.sin(h.angle), { pitch } = h
  let v0 = Infinity, v1 = -Infinity
  for (const p of paths) for (let i = 0; i < p.length; i += 2) { const v = p[i + 1]! * c - p[i]! * s; if (v < v0) v0 = v; if (v > v1) v1 = v }
  if (!(v1 > v0)) return
  const k0 = Math.floor(v0 / pitch), k1 = Math.min(k0 + 900, Math.ceil(v1 / pitch))
  // the lattice belongs to the page, and no line is ever more than a sixth of a pitch off it
  const row = (k: number) => (k + 0.3 * (cheap(k, 77) - 0.5)) * pitch
  for (let k = k0; k <= k1; k++) (cross[k - k0] ??= []).length = 0
  for (const [q, p] of [...paths, ...gaps].entries()) {
    const n = p.length, gap = q >= paths.length
    for (let i = 0; i < n; i += 2) {
      const j = (i + 2) % n, ax = p[i]!, ay = p[i + 1]!, bx = p[j]!, by = p[j + 1]!
      const va = ay * c - ax * s, vb = by * c - bx * s, ua = ax * c + ay * s, ub = bx * c + by * s
      if (va === vb) continue
      const lo = Math.min(va, vb), hi = Math.max(va, vb), w = va < vb ? 1 : -1
      for (let k = Math.max(k0, Math.floor(lo / pitch)); k <= k1; k++) { const v = row(k); if (v < lo) continue; if (v >= hi) break; cross[k - k0]!.push({ u: ua + ((ub - ua) * (v - va)) / (vb - va), w: gap ? 0 : w, gap: gap ? w : 0 }) }
    }
  }
  const away = c * h.light[0] + s * h.light[1] < 0, reach = h.len ?? 95, volume = h.volume ?? 0, bend = h.bow ?? h.bend ?? 0, color = h.color ?? GALL
  const mark = (u0: number, u1: number, v: number, k: number, j: number) => {
    const r = cheap(k * 7 + j, h.seed), tilt = (cheap(k, h.seed + 3) - 0.5) * 0.05 + (cheap(k * 5 + j, h.seed + 4) - 0.5) * 0.03
    if (u1 - u0 < 3) return
    const um = (u0 + u1) / 2, ends = [away ? u1 : u0, away ? u0 : u1] as const
    const vA = v + (ends[0] - um) * tilt, vB = v + (ends[1] - um) * tilt
    const ax = ends[0] * c - vA * s, ay = ends[0] * s + vA * c, bx = ends[1] * c - vB * s, by = ends[1] * s + vB * c
    const ta = h.tone(ax, ay), tb = h.tone(bx, by)
    if (volume <= 0 && ta <= 0.02 && tb <= 0.02) return
    ink.hatch(ax, ay, bx, by, ta, tb, volume, bend, small(hash(k, j, h.seed)), color, h.mask, h.w * (0.86 + 0.28 * r))
  }
  for (let k = k0; k <= k1; k++) {
    const list = cross[k - k0]!
    if (list.length < 2) continue
    list.sort((a, b) => a.u - b.u)
    const v = row(k)
    let wind = 0, hole = 0
    for (let i = 0; i + 1 < list.length; i++) {
      wind += evenOdd ? Math.abs(list[i]!.w) : list[i]!.w
      hole += list[i]!.gap
      if (hole !== 0 || (evenOdd ? wind % 2 === 0 : wind === 0)) continue
      const u0 = list[i]!.u, u1 = list[i + 1]!.u
      if (u1 - u0 < 2) continue
      if (u1 - u0 < reach * 1.45) { mark(u0, u1, v, k, 0); continue }
      // neighbouring strokes stop near each other: combed patches with a ragged seam
      const seam = (m: number) => (m + 0.9 * drift(k / 6.5 + m * 3.7, h.seed) + 0.22 * cheap(k * 3 + m, h.seed + 9)) * reach
      let m = Math.floor(u0 / reach) - 1, a = u0
      while (seam(m) <= u0 + reach * 0.3) m++
      for (let guard = 0; guard < 40; guard++, m++) { const b = seam(m); if (b >= u1 - reach * 0.3) { mark(a, u1, v, k, m); break } mark(a, b + 9 * cheap(k + m, h.seed + 21), v, k, m); a = b - 3 - 14 * cheap(k - m, h.seed + 22) }
    }
  }
}

/**
 * Strokes that start at a silhouette and die away into the paper: the body stays bare and the page round it is worked.
 * `reach` in front of and behind the body along the hatching, longest in the middle of its height.
 */
export function halo(ink: Ink, bodies: Path[], h: Omit<Hatching, 'tone' | 'len'> & { dark: number; pale: number; strength: number; /** only the rows from here to there, 0 at the top right .. 1 at the lower left */ rows?: readonly [number, number] }) {
  const c = Math.cos(h.angle), s = Math.sin(h.angle), { pitch } = h, spans = new Map<number, [number, number][]>()
  let k0 = Infinity, k1 = -Infinity
  for (const p of bodies) {
    const own = new Map<number, number[]>()
    for (let i = 0, n = p.length; i < n; i += 2) {
      const j = (i + 2) % n, va = p[i + 1]! * c - p[i]! * s, vb = p[j + 1]! * c - p[j]! * s, ua = p[i]! * c + p[i + 1]! * s, ub = p[j]! * c + p[j + 1]! * s
      for (let k = Math.ceil(Math.min(va, vb) / pitch); k * pitch < Math.max(va, vb); k++) { const u = ua + ((ub - ua) * (k * pitch - va)) / (vb - va); if (!own.has(k)) own.set(k, []); own.get(k)!.push(u) }
    }
    for (const [k, us] of own) { us.sort((a, b) => a - b); if (!spans.has(k)) spans.set(k, []); spans.get(k)!.push([us[0]!, us[us.length - 1]!]); k0 = Math.min(k0, k); k1 = Math.max(k1, k) }
  }
  const away = c * h.light[0] + s * h.light[1] < 0
  for (const [k, list] of spans) {
    let u0 = Infinity, u1 = -Infinity
    for (const [a, b] of list) { u0 = Math.min(u0, a); u1 = Math.max(u1, b) }
    const all = (k - k0) / Math.max(1, k1 - k0), [r0, r1] = h.rows ?? [0, 1], t = (all - r0) / (r1 - r0)
    if (t < 0 || t > 1) continue
    const swell = Math.sin(Math.PI * clamp(t * 0.96 + 0.02)) ** 0.55, v = k * pitch
    for (const end of [0, 1]) {
      const shade = (end === 1) === away, reach = (shade ? h.dark : h.pale) * swell * (0.35 + 1.05 * drift(k / 5.5, h.seed + end * 9) + 0.35 * cheap(k, h.seed + end))
      if (reach < 14 || cheap(k, h.seed + 31 + end) < 0.04) continue
      const from = end ? u1 + 1 + 4 * cheap(k, h.seed + 41) : u0 - 1 - 4 * cheap(k, h.seed + 42), to = from + (end ? reach : -reach), slip = (cheap(k, h.seed + 51 + end) - 0.5) * 0.05 * reach
      ink.hatch(from * c - v * s, from * s + v * c, to * c - (v + slip) * s, to * s + (v + slip) * c, h.strength * (shade ? 0.95 : 0.8), 0.02, 0, 0, small(hash(k, end, h.seed)), GALL, h.mask, h.w * (0.8 + 0.4 * cheap(k, h.seed + 61)))
    }
  }
}
