/** Things he drew when nobody had asked for anything: a knot, a wing, birds, a compass figure, a pen being tried. */
import type { Path } from '../../types.ts'
import { clamp, drift, hash, hatch, lerp, type Nib, RAD, Run, stroke, trace, unit } from './hand.ts'
import { compass, rule, type Vec } from './nature.ts'
import { GALL, type Ink, Mask } from './quill.ts'

export interface Sheet { ink: Ink; light: Vec; hatch: number; firm: number; angle: number }
const pen = (seed: number) => (w: number, load: number, n = 0): Nib => ({ w, load, color: GALL, mask: Mask.open, seed: seed + n })

/* ------------------------------------------------------------------ interlace */

/** `under`: bit 1 the inner edge of the cord is covered here, bit 2 the outer one */
interface Weave { x: Float32Array; y: Float32Array; under: Uint8Array }
const woven = new Map<string, Weave>()

/** A closed cord that crosses itself, over and under in turn, as in the knots of his academy. */
function weave(turns: number, lobes: number, depth: number, cord: number): Weave {
  const key = [turns, lobes, depth, cord].join(), known = woven.get(key)
  if (known) return known
  const N = 1800, x = new Float32Array(N), y = new Float32Array(N), under = new Uint8Array(N)
  for (let i = 0; i < N; i++) {
    const t = (i / N) * Math.PI * 2, a = t * turns, b = t * lobes, r = 1 - depth + depth * Math.cos(b), w = (0.9 * Math.sin(b)) / lobes
    x[i] = Math.cos(a + w) * r; y[i] = Math.sin(a + w) * r
  }
  // find where the cord meets itself, then let it pass over and under in turn
  const hits: { i: number; j: number }[] = [], grid = new Map<number, number[]>(), C = 0.06, cell = (u: number, v: number) => Math.floor((u + 2) / C) * 100 + Math.floor((v + 2) / C)
  for (let i = 0; i < N; i++) { const k = cell(x[i]!, y[i]!); if (!grid.has(k)) grid.set(k, []); grid.get(k)!.push(i) }
  const cut = (i: number, j: number) => {
    const a = (i + 1) % N, b = (j + 1) % N, rx = x[a]! - x[i]!, ry = y[a]! - y[i]!, sx = x[b]! - x[j]!, sy = y[b]! - y[j]!, d = rx * sy - ry * sx
    if (Math.abs(d) < 1e-12) return false
    const t = ((x[j]! - x[i]!) * sy - (y[j]! - y[i]!) * sx) / d, u = ((x[j]! - x[i]!) * ry - (y[j]! - y[i]!) * rx) / d
    return t >= 0 && t < 1 && u >= 0 && u < 1
  }
  for (let i = 0; i < N; i++) for (const dx of [-C, 0, C]) for (const dy of [-C, 0, C]) for (const j of grid.get(cell(x[i]! + dx, y[i]! + dy)) ?? []) if (j > i + 4 && !(i < 4 && j > N - 5) && cut(i, j)) hits.push({ i, j })
  const stops = hits.flatMap((h) => [{ at: h.i, other: h.j }, { at: h.j, other: h.i }]).sort((a, b) => a.at - b.at)
  stops.forEach((s, k) => {
    if (k % 2) return
    // the cord below stops where the one above begins, each of its edges for itself
    const a = (s.other + 1) % N, tx = x[a]! - x[s.other]!, ty = y[a]! - y[s.other]!, m = Math.hypot(tx, ty) || 1, dist = (u: number, v: number) => Math.abs(((u - x[s.other]!) * -ty + (v - y[s.other]!) * tx) / m)
    for (const way of [1, -1]) for (let q = 0, i = s.at; q < 90; q++, i = (i + way + N) % N) {
      const n = (i + 1) % N, dx = x[n]! - x[i]!, dy = y[n]! - y[i]!, l = Math.hypot(dx, dy) || 1, ox = (-dy / l) * cord, oy = (dx / l) * cord
      const e0 = dist(x[i]! - ox, y[i]! - oy) < cord * 1.04, e1 = dist(x[i]! + ox, y[i]! + oy) < cord * 1.04
      if (e0) under[i]! |= 1
      if (e1) under[i]! |= 2
      if (!e0 && !e1 && dist(x[i]!, y[i]!) > cord * 1.04) break
    }
  })
  const w = { x, y, under }
  woven.set(key, w)
  return w
}

export function knot(s: Sheet, cx: number, cy: number, R: number, turns: number, lobes: number, depth: number, cord: number, seed: number, load = 1.3) {
  const nib = pen(seed), { x, y, under } = weave(turns, lobes, depth, cord), N = x.length, w = cord * R
  for (const e of [0, 1]) {
    const bit = e ? 2 : 1
    let start = 0, run = new Run(), n = 0
    while (start < N && !(under[start]! & bit)) start++
    const lay = () => { if (run.x.length > 2) stroke(s.ink, run, 0, run.L, nib(e ? 1.0 : 0.66, load * (e ? 1.12 : 0.92), n * 2 + e), undefined, [1.5, 3], 4); run = new Run(); n++ }
    for (let k = 0; k <= N; k += 2) {
      const i = (start + k) % N
      if (under[i]! & bit) { lay(); continue }
      const a = (i + 1) % N, b = (i - 1 + N) % N, tx = x[a]! - x[b]!, ty = y[a]! - y[b]!, m = Math.hypot(tx, ty) || 1, o = (e ? 1 : -1) * w
      run.push(cx + x[i]! * R - (ty / m) * o, cy + y[i]! * R + (tx / m) * o)
    }
    lay()
  }
  // it is dark where the cord dives under
  for (let i = 0; i < N; i++) {
    const out = under[i] === 0 && under[(i + 1) % N] !== 0 ? -1 : under[i] === 0 && under[(i - 1 + N) % N] !== 0 ? 1 : 0
    if (!out) continue
    for (let q = 0; q < 3; q++) {
      let j = i, d = 0
      while (d < 0.6 + q * 2.2) { const k = (j + out + N) % N; d += Math.hypot(x[k]! - x[j]!, y[k]! - y[j]!) * R; j = k }
      if (under[j]) break
      const a = (j + 1) % N, tx = x[a]! - x[j]!, ty = y[a]! - y[j]!, m = Math.hypot(tx, ty) || 1, ox = (-ty / m) * w, oy = (tx / m) * w, r = 0.95 - 0.28 * q
      rule(s.ink, cx + x[j]! * R + ox * 0.98, cy + y[j]! * R + oy * 0.98, cx + x[j]! * R + ox * (0.98 - 2 * r), cy + y[j]! * R + oy * (0.98 - 2 * r), nib(0.44, load * (0.95 - 0.2 * q), i + q))
    }
  }
}

/* ------------------------------------------------------------------ wings */

/** The wing of the machine: ribs of cane from one joint, silk between them. */
export function wing(s: Sheet, x: number, y: number, r: number, seed: number, way: 1 | -1 = 1) {
  const nib = pen(seed), { ink } = s, hx = x - way * r * 0.92, hy = y + r * 0.34, tips: Vec[] = [], ribs: Run[] = []
  const n = 6
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1), a = lerp(-0.62, 1.02, t ** 0.9), L = r * lerp(1.98, 0.82, t ** 0.75), run = new Run()
    for (let k = 0; k <= 14; k++) { const u = k / 14, b = a - 0.42 * (1 - t) * (1 - u) + 0.16 * u * u; run.push(hx + way * Math.cos(b) * L * u, hy + Math.sin(b) * L * u) }
    ribs.push(run); tips.push([run.x[run.x.length - 1]!, run.y[run.y.length - 1]!])
    stroke(ink, run, -3, run.L + 2, nib(i ? 0.8 : 1.35, 1.5, i), undefined, [3, 26]); stroke(ink, run, 0, run.L * 0.96, nib(0.5, 0.9, 20 + i), (q) => 2.4 * (1 - q / run.L) + 0.6, [2, 20])
  }
  for (let i = 0; i + 1 < n; i++) {
    // the silk hangs in between
    const [ax, ay] = tips[i]!, [bx, by] = tips[i + 1]!, run = new Run(), mx = (ax + bx) / 2, my = (ay + by) / 2, dx = hx - mx, dy = hy - my, m = Math.hypot(dx, dy) || 1, sag = Math.hypot(bx - ax, by - ay) * 0.26
    for (let k = 0; k <= 10; k++) { const u = k / 10, q = Math.sin(Math.PI * u) * sag; run.push(lerp(ax, bx, u) + (dx / m) * q, lerp(ay, by, u) + (dy / m) * q) }
    stroke(ink, run, -2, run.L + 2, nib(0.72, 1.25, 40 + i), undefined, [2, 6])
    const a = ribs[i]!, b = ribs[i + 1]!, many = 20
    for (let k = 3; k < many; k++) { const u = k / many; a.at(a.L * u); const px = a.px, py = a.py; b.at(b.L * u); const f = 0.32 + 0.3 * drift(k / 3, seed + i); const q = new Run(), bow = 0.10; for (let c = 0; c <= 4; c++) { const v = (c / 4) * f, hang = Math.sin(Math.PI * v) * bow; q.push(lerp(px, b.px, v) + (hx - px) * hang * 0.5, lerp(py, b.py, v) + (hy - py) * hang * 0.5) } stroke(ink, q, 0, q.L, nib(0.42, 0.9 - 0.25 * u, 60 + i * 30 + k), undefined, [1, q.L * 0.7], 4) }
  }
  compass(ink, hx, hy, 4.2, nib(0.8, 1.6, 90)); compass(ink, hx, hy, 1.4, nib(0.8, 1.8, 91))
  // the cord that pulls it
  const cord = new Run(); for (let k = 0; k <= 8; k++) { const u = k / 8; cord.push(hx + way * u * r * 0.9, hy + r * 0.62 * Math.sin(Math.PI * u * 0.62) + 4) } stroke(ink, cord, 0, cord.L, nib(0.45, 0.8, 92), undefined, [2, 14])
}

const spline = (pts: readonly (readonly [number, number])[], P: (u: number, v: number) => Vec): Run => {
  const run = new Run(), m = pts.length
  for (let i = 0; i < m - 1; i++) for (let k = i ? 1 : 0; k <= 6; k++) { const t = k / 6, f = (d: 0 | 1) => { const a = pts[Math.max(0, i - 1)]![d], b = pts[i]![d], e = pts[i + 1]![d], g = pts[Math.min(m - 1, i + 2)]![d]; return 0.5 * (2 * b + (e - a) * t + (2 * a - 5 * b + 4 * e - g) * t * t + (3 * b - a - 3 * e + g) * t * t * t) }; run.push(...P(f(0), f(1))) }
  return run
}

/** A kite in the air, drawn in a few strokes: `beat` 1 wings high .. -1 wings down. It flies to the left, as he writes. */
export function bird(s: Sheet, x: number, y: number, r: number, beat: number, lean: number, seed: number) {
  const nib = pen(seed), { ink } = s, c = Math.cos(lean), q = Math.sin(lean), P = (u: number, v: number): Vec => [x + ((u - 0.5) * c + v * q) * r, y + ((u - 0.5) * q - v * c) * r]
  const line = (pts: readonly (readonly [number, number])[], w: number, load: number, n: number, taper: [number, number] = [2, 7]) => { const run = spline(pts, P); stroke(ink, run, 0, run.L, nib(w, load, n), undefined, taper, 3) }
  // x along the body from the beak, y up from it; a wing is its leading edge, its tip and the feathers behind
  const feathers = (lead: readonly (readonly [number, number])[], rear: readonly (readonly [number, number])[], strong: boolean, n: number) => {
    const L = lead.map(([u, v]) => [u, v * beat] as const), T = rear.map(([u, v]) => [u, v * beat] as const), a = spline(L, P), b = spline(T, P), k = strong ? 1 : 0.62
    stroke(ink, a, -1, a.L + 1, nib(0.95 * k + 0.1, 1.75 * k, n), undefined, [2, 8], 3)
    const many = 13
    for (let i = 0; i < many; i++) {
      const t = (i + 0.4) / many
      b.at(b.L * t); const ex = b.px, ey = b.py; a.at(a.L * lerp(0.16, 1, t)); const f = 0.3 + 0.25 * drift(i / 2, seed + n), sx = lerp(ex, a.px, 1 - f), sy = lerp(ey, a.py, 1 - f), run = new Run()
      for (let e = 0; e <= 4; e++) { const v = e / 4, h = Math.sin(Math.PI * v) * 0.02 * r; run.push(lerp(sx, ex, v) + h, lerp(sy, ey, v) + h) }
      stroke(ink, run, 0, run.L, nib(0.5 * k + 0.12, (1.35 - 0.3 * t) * k, n + 3 + i), undefined, [1.5, run.L * 0.5], 4)
    }
    // the ends of the feathers, a broken edge
    for (let i = 0; i < 4; i++) stroke(ink, b, b.L * (i / 4 + 0.02), b.L * (i / 4 + 0.2), nib(0.5 * k + 0.1, 1.1 * k, n + 20 + i), undefined, [1, 5], 3)
  }
  feathers([[0.2, 0.04], [0.02, 0.26], [-0.04, 0.56], [0.1, 0.92]], [[0.34, 0.05], [0.3, 0.34], [0.26, 0.66], [0.1, 0.92]], false, 30)
  line([[0, 0.02], [0.05, 0.06], [0.12, 0.075], [0.3, 0.06], [0.55, 0.035], [0.78, 0.05], [1.02, 0.07]], 0.7, 1.6, 0)
  line([[0, 0.02], [0.06, -0.01], [0.16, -0.055], [0.36, -0.095], [0.56, -0.06], [0.76, 0], [1.03, -0.03]], 1.0, 1.75, 1)
  for (let i = 0; i < 4; i++) line([[0.74, 0.03 - i * 0.012], [0.9, 0.05 - i * 0.03], [1.04, 0.06 - i * 0.032]], 0.45, 1.2, 2 + i)
  for (let i = 0; i < 6; i++) line([[0.22 + i * 0.06, -0.07 - 0.01 * Math.sin(i)], [0.25 + i * 0.06, -0.035], [0.3 + i * 0.06, -0.01]], 0.4, 1, 8 + i, [1, 4])
  feathers([[0.24, 0.04], [0.2, 0.34], [0.34, 0.72], [0.74, 1.02]], [[0.5, 0.04], [0.6, 0.3], [0.7, 0.62], [0.74, 1.02]], true, 60)
}

/* ------------------------------------------------------------------ measure */

/** Circle and square on one base line, the square's side 1/1.2 of the diameter, with the points he pricked. */
export function measure(s: Sheet, cx: number, cy: number, R: number, seed: number, load = 0.62) {
  const nib = pen(seed), { ink } = s, a = (2 * R) / 1.2 / 2, by = cy + R, ty = by - 2 * a
  compass(ink, cx, cy, R, nib(0.85, load * 1.15), 1.2, 6.45); compass(ink, cx + 0.8, cy - 0.6, R * 1.004, nib(0.5, load * 0.7, 1), 3.6, 2.6)
  for (const [i, [x0, y0, x1, y1]] of ([[cx - a, by, cx + a, by], [cx - a, ty, cx + a, ty], [cx - a, by, cx - a, ty], [cx + a, by, cx + a, ty]] as const).entries()) rule(ink, x0, y0, x1, y1, nib(0.72, load, 3 + i), 10)
  rule(ink, cx, ty - 26, cx, by + 14, nib(0.45, load * 0.6, 9), 4)
  rule(ink, cx - R, cy, cx + R, cy, nib(0.45, load * 0.6, 10), 12)
  for (const e of [-1, 1]) rule(ink, cx - a * e, by, cx + a * e, ty, nib(0.4, load * 0.42, 12 + e), 6)
  for (let i = 0; i <= 6; i++) rule(ink, cx - a + (i * a) / 3, by + 12, cx - a + (i * a) / 3, by + (i % 3 ? 18 : 24), nib(0.5, load, 20 + i))
  rule(ink, cx - a, by + 12, cx + a, by + 12, nib(0.5, load, 30))
}

/** A new pen is tried: strokes of hatching, loops, a row of the same letter-stroke. */
export function trials(s: Sheet, x: number, y: number, w: number, seed: number) {
  const nib = pen(seed), { ink } = s
  for (let i = 0; i < 9; i++) { const X = x + i * 6.6 + 2 * unit(seed, i), l = 24 + 14 * unit(seed, i, 1); const r = new Run(); for (let k = 0; k <= 4; k++) r.push(X + (k / 4) * l * 0.79 + Math.sin(k * 0.8) * 0.8, y + (k / 4) * l * 0.62); stroke(ink, r, 0, r.L, nib(0.6 + 0.5 * (i / 8), 0.8 + (i / 8) * 1.1, i), undefined, [2, 12], 6) }
  const loop = new Run(), lx = x + w * 0.42
  for (let i = 0; i <= 90; i++) { const t = (i / 90) * 6 * Math.PI * 2; loop.push(lx + (t / 37.7) * w * 0.5 + Math.cos(t) * 7.5, y + 14 + Math.sin(t) * 11) }
  stroke(ink, loop, 0, loop.L, nib(0.75, 1.2, 40), undefined, [3, 16], 4)
  for (let i = 0; i < 6; i++) { const r = new Run(), X = x + 8 + i * 11; for (let k = 0; k <= 6; k++) r.push(X + Math.sin((k / 6) * 3.1) * 3 - k * 0.5, y + 44 + k * 3); stroke(ink, r, 0, r.L, nib(1.1, 1.7 - i * 0.2, 60 + i), undefined, [2, 4], 4) }
  const z = new Run(); for (let i = 0; i <= 13; i++) z.push(lx + i * 5.4, y + 48 + (i % 2 ? 12 : 0) + drift(i, seed) * 3); stroke(ink, z, 0, z.L, nib(0.65, 1.35, 80), undefined, [2, 8], 5)
}

/** A small hollow in the hills, as on the back of a letter: rocks, a stream, trees like brushes. */
export function valley(s: Sheet, x: number, y: number, w: number, h: number, seed: number) {
  const nib = pen(seed), { ink } = s
  const ridge = (y0: number, amp: number, n: number, load: number, wide: number, a: number, b: number) => { const r = new Run(); for (let i = 0; i <= 26; i++) { const t = lerp(a, b, i / 26); r.push(x + w * t, y + h * y0 - amp * h * (drift(t * 4.4 + n * 3, seed + n) * 0.8 + 0.4 * drift(t * 13, seed + n + 9))) } stroke(ink, r, 0, r.L, nib(wide, load, n), undefined, [8, 30]); return r }
  ridge(0.3, 0.2, 1, 0.5, 0.45, 0.12, 0.96); ridge(0.42, 0.22, 2, 0.72, 0.55, 0.3, 1)
  const near = ridge(0.62, 0.34, 3, 1.15, 0.85, -0.02, 0.56), other = ridge(0.74, 0.2, 4, 1.2, 0.9, 0.52, 1.03)
  for (const [k, r] of [near, other].entries()) for (let i = 0; i < 34; i++) { const t = i / 33; if (drift(t * 6, seed + 20 + k) < 0.38) continue; r.at(r.L * t); const l = h * (0.08 + 0.18 * drift(t * 5, seed + 30 + k)), q = new Run(), lean = 1.25 + 0.2 * (unit(seed, i, k) - 0.5); for (let c = 0; c <= 4; c++) q.push(r.px + Math.cos(lean) * l * (c / 4) + 1, r.py + 2 + Math.sin(lean) * l * (c / 4)); stroke(ink, q, 0, q.L, nib(0.5, 0.95, 100 + i + k * 50), undefined, [1, l * 0.6], 5) }
  for (let i = 0; i < 9; i++) { const u = unit(seed, i, 3), r = new Run(), yy = y + h * (0.78 + 0.022 * i), xx = x + w * (0.3 + 0.1 * u + 0.012 * i); for (let c = 0; c <= 6; c++) r.push(xx + w * (0.16 + 0.26 * unit(seed, i, 4)) * (c / 6), yy + Math.sin(c * 1.4 + i) * 1.2); stroke(ink, r, 0, r.L, nib(0.45, 0.8, 200 + i), undefined, [5, 16], 6) }
  for (let i = 0; i < 6; i++) { const t = 0.06 + 0.075 * i, r = near; r.at(r.L * t * 1.7); const X = r.px, Y = r.py + 1, H = h * (0.12 + 0.08 * unit(seed, i, 7)); rule(ink, X, Y, X, Y - H, nib(0.55, 1.2, 300 + i)); for (let k = 0; k < 6; k++) { const yy = Y - H * (0.4 + 0.12 * k), l = H * 0.34 * (1 - Math.abs(k - 2) * 0.16), q = new Run(); for (let c = 0; c <= 3; c++) q.push(X - l + (2 * l * c) / 3, yy + Math.sin((c / 3) * Math.PI) * -1.6); stroke(ink, q, 0, q.L, nib(0.5, 1.05, 320 + i * 9 + k), undefined, [1, 4], 4) } }
}
export type { Path }

/* ------------------------------------------------------------------ an eye */

/**
 * An eye turned upward, after the study in Washington: a heavy fold, the lid with its own thickness, the duct at the
 * inner corner a small ring, the ball given by a few broken arcs, and long hatching that goes round the socket.
 * Points are in units of about two widths of an iris, from its middle; the nose is on the side of `way`.
 */
const LINES: readonly (readonly [number, number, readonly number[], readonly number[]])[] = [
  // width, load, how it is pressed, points
  [1.25, 1.75, [0.7, 1.1, 1.2, 1.0, 0.7], [-0.60, 0.00, -0.46, -0.20, -0.14, -0.34, 0.20, -0.36, 0.52, -0.22, 0.76, 0.06, 0.93, 0.20]],
  [0.70, 1.25, [0.5, 0.9, 0.7, 0.8, 0.3], [-0.66, -0.10, -0.47, -0.37, -0.06, -0.55, 0.34, -0.52, 0.68, -0.29, 0.94, 0.08]],
  [1.30, 1.70, [0.9, 1.2, 0.8, 1.0, 1.4, 0.9], [-0.96, 0.02, -0.80, -0.42, -0.38, -0.75, 0.16, -0.85, 0.68, -0.69, 1.06, -0.34, 1.46, 0.10]],
  [0.75, 1.30, [0.9, 0.6, 0.9, 0.7], [-0.60, 0.00, -0.46, 0.28, -0.14, 0.50, 0.28, 0.56, 0.62, 0.43, 0.87, 0.28]],
  [0.55, 1.05, [0.2, 0.8, 0.7, 0.2], [-0.70, 0.22, -0.38, 0.62, 0.16, 0.76, 0.68, 0.60, 0.98, 0.40]],
  [0.60, 1.10, [0.8, 0.9, 0.5, 0.2], [-0.94, 0.40, -0.62, 0.84, -0.02, 1.02, 0.58, 0.92]],
  [1.15, 1.70, [0.6, 1.2, 0.8, 1.4], [-1.36, 1.28, -1.40, 0.92, -1.22, 0.52, -0.96, 0.14, -0.64, -0.04]],
  [0.90, 1.55, [1.0, 1.1, 0.8, 0.2], [-1.36, 1.28, -1.04, 1.45, -0.50, 1.50, -0.14, 1.46]],
  [0.75, 1.35, [0.5, 0.9, 1.0, 0.8], [-2.16, -1.24, -1.96, -0.66, -1.50, -0.14, -1.00, 0.02]],
  [0.60, 1.15, [0.2, 0.7, 0.9, 0.9], [-2.80, -0.76, -2.26, -0.20, -1.60, 0.12, -0.98, 0.10]],
  [0.50, 1.00, [0.2, 0.8, 0.6], [-2.55, 0.10, -1.90, 0.26, -1.24, 0.22]],
  [0.60, 1.15, [0.8, 0.9, 0.3], [-2.60, 1.40, -2.06, 0.80, -1.48, 0.62]],
  [0.60, 1.10, [0.3, 0.9, 0.5], [-2.14, 1.90, -1.74, 1.32, -1.36, 1.20]],
  [0.80, 1.45, [0.9, 1.1, 0.6], [-0.92, -1.58, -0.18, -1.82, 0.52, -2.08]],
  [0.60, 1.20, [0.4, 0.9, 0.2], [-0.56, -1.88, 0.02, -2.12, 0.46, -2.18]],
  [0.85, 1.50, [1.2, 0.9, 0.4], [0.82, -2.26, 1.22, -2.12, 1.60, -1.96]],
  [0.55, 1.15, [0.7, 0.8, 0.2], [0.90, -1.92, 1.30, -1.80, 1.78, -1.56]],
]
export function gaze({ ink, light, hatch: w, angle }: Sheet, x: number, y: number, r: number, seed: number, way: 1 | -1) {
  const nib = pen(seed), u = r / 2.75, fine = clamp(r / 110, 0.6, 1.2), at = (p: readonly number[]) => p.map((v, i) => (i % 2 ? y - 0.05 * r + v * u : x + 0.12 * way * r + v * u * way))
  for (const [i, [a, load, press, p]] of LINES.entries()) trace(ink, at(p), nib(a * fine, load, i), press, 3)
  // the duct, and the ball: rings that never close
  const ring = (cx: number, cy: number, R: number, from: number, to: number, a: number, load: number, n: number, press: readonly number[] = [0.6, 1, 0.5]) => { const p: number[] = []; for (let i = 0; i <= 12; i++) { const t = lerp(from, to, i / 12) * RAD; p.push(cx + Math.cos(t) * R, cy + Math.sin(t) * R) } trace(ink, at(p), nib(a * fine, load, 40 + n), press, 2) }
  ring(0.97, 0.29, 0.115, -200, 110, 0.6, 1.3, 0)
  ring(0, 0, 0.40, -42, 96, 0.8, 1.45, 1); ring(0, 0, 0.40, 118, 196, 0.7, 1.35, 2); ring(0, 0, 0.35, 10, 74, 0.45, 0.9, 3)
  for (let i = 0; i < 4; i++) ring(-0.05, -0.10, 0.17 - 0.045 * i, 30 + 40 * i, 330 + 40 * i, 1.1, 1.8, 4 + i, [1, 1, 1])
  // the lid throws its shade on the ball
  for (let i = 0; i < 9; i++) { const v = lerp(-0.42, 0.36, i / 8), top = -0.34 + 0.55 * (v + 0.05) ** 2, l = 0.28 + 0.1 * unit(seed, i, 3); trace(ink, at([v, top, v + 0.10, top + l * 0.6, v + 0.17, top + l]), nib(0.6 * fine, 1.25, 60 + i), [1, 0.7, 0.2], 2) }
  // hatching: round the outer socket and down the cheek, and a softer patch toward the nose
  const patch = (p: number[], tone: (a: number, b: number) => number, n: number, a: number) => { const q = new Float32Array(at(p)); hatch(ink, [q as Path], false, { angle: (way > 0 ? a : a) * RAD, pitch: clamp(r * 0.045, 3.4, 5.4), w: w * 0.62, mask: Mask.open, seed: seed + n, light, len: r * 0.62, bow: 0.05, tone: (X, Y) => tone(((X - x) * way) / u - 0.33, (Y - y) / u + 0.14) }) }
  const slant = lerp(angle, 54, 0.6)
  patch([-2.55, -1.30, -1.62, -2.20, -0.95, -2.25, -0.80, -1.10, -1.06, -0.40, -1.06, 0.20, -1.40, 0.70, -1.52, 1.50, -1.85, 2.10, -2.60, 1.70, -2.75, 0.30], (a, b) => 0.62 - 0.22 * Math.hypot((a + 1.25) * 0.8, (b + 0.1) * 0.55), 90, slant)
  patch([-1.30, -0.75, -0.80, -1.05, -0.95, -0.10, -1.60, 0.20, -1.95, -0.25], () => 0.62, 91, slant + 14)
  patch([-0.55, -1.02, 0.20, -1.30, 1.10, -1.45, 1.85, -0.60, 2.15, 0.60, 1.95, 1.30, 1.45, 0.55, 1.30, -0.15, 0.85, -0.70, 0.20, -1.00], (a, b) => 0.52 - 0.25 * Math.abs(a - 0.95) - 0.16 * Math.abs(b + 0.5), 92, slant - 4)
  patch([-0.60, 0.95, 0.10, 1.12, 0.62, 1.00, 0.95, 0.62, 1.20, 0.75, 0.80, 1.40, -0.30, 1.38], () => 0.34, 93, slant + 18)
}

/* ------------------------------------------------------------------ sketches no bigger than a thumb */

/** A few strokes between the lines of a note: what he was writing about, or nearly. */
export function jot(s: Sheet, x: number, y: number, r: number, seed: number) {
  const { ink, light, hatch: w, angle } = s, nib = pen(seed), k = clamp(r / 40, 0.6, 1.1), T = (p: number[], a = 0.62, load = 1.25, n = 0, press: readonly number[] = [0.6, 1, 0.5]) => trace(ink, p.map((v, i) => (i % 2 ? y : x) + v * r), nib(a * k, load, n), press, 2.6), shade = (p: number[], t: number, n: number, a = angle) => hatch(ink, [new Float32Array(p.map((v, i) => (i % 2 ? y : x) + v * r)) as Path], false, { angle: a * RAD, pitch: 3.3, w: w * 0.5, mask: Mask.open, seed: seed + n, light, len: 60, tone: () => t })
  const what = hash(seed, 3) % 6
  if (what === 0) {
    // two weights on a beam
    T([-0.9, -0.34, 0, -0.42, 0.92, -0.50], 0.9, 1.5, 1); T([-0.9, -0.28, 0, -0.36, 0.92, -0.44], 0.45, 1, 2); T([0, -0.40, -0.17, 0.02, 0.17, 0.0, 0.01, -0.40], 0.7, 1.4, 3, [1, 1, 1])
    for (const [i, [u, v, d]] of ([[-0.82, -0.30, 0.2], [0.62, -0.42, 0.13]] as const).entries()) { T([u, v, u + 0.01, v + 0.46], 0.4, 1, 5 + i); compass(ink, x + u * r, y + (v + 0.46 + d) * r, d * r, nib(0.7 * k, 1.4, 7 + i), 1); shade([u - d * 0.2, v + 0.46 + d * 0.3, u + d * 0.8, v + 0.46 + d * 0.5, u + d * 0.6, v + 0.46 + d * 1.7, u - d * 0.3, v + 0.46 + d * 1.9], 0.6, 9 + i) }
  } else if (what === 1) {
    // a pyramid of rays from the eye to a thing
    T([-0.92, -0.06, -0.74, -0.16, -0.60, 0.02, -0.74, 0.12, -0.92, 0.0], 0.7, 1.4, 1, [1, 1, 1]); for (let i = 0; i < 5; i++) T([-0.62, 0.0, 0.62, lerp(-0.62, 0.58, i / 4)], 0.38, 0.85, 2 + i, [0.6, 0.8]); T([0.62, -0.66, 0.64, 0, 0.62, 0.62], 0.9, 1.6, 9, [1, 1, 1]); T([0.62, -0.66, 0.84, -0.52, 0.86, 0.50, 0.62, 0.62], 0.55, 1.2, 10); shade([0.64, -0.62, 0.84, -0.50, 0.85, 0.49, 0.64, 0.58], 0.6, 11)
  } else if (what === 2) {
    // water going round a post
    T([-0.12, -0.72, -0.12, 0.30], 0.8, 1.5, 1); T([0.02, -0.72, 0.02, 0.34], 0.6, 1.3, 2)
    for (let i = 0; i < 5; i++) { const p: number[] = [-0.95, -0.02 + 0.13 * i, -0.45, -0.05 + 0.13 * i, 0.05, 0.12 + 0.11 * i]; for (let q = 0; q <= 14; q++) { const a = -1.7 + q * 0.5, c = (0.34 - 0.05 * i) * (1 - q / 17); p.push(0.42 + 0.07 * i + Math.cos(a) * c, 0.08 + 0.09 * i + Math.sin(a) * c * 0.8) } T(p, i ? 0.42 : 0.62, i ? 1 : 1.35, 3 + i, [0.3, 0.8, 1, 0.8, 0.3]) }
  } else if (what === 3) bird(s, x, y + 0.1 * r, r * 0.95, 0.7, 0.08, seed)
  else if (what === 4) {
    // a square and a circle that are to be equal
    compass(ink, x, y, r * 0.62, nib(0.55 * k, 1.25, 1), 2); for (const [i, p] of [[-0.55, -0.55, 0.56, -0.55], [0.55, -0.56, 0.55, 0.56], [0.56, 0.55, -0.55, 0.55], [-0.55, 0.56, -0.55, -0.56]].entries()) T(p, 0.55, 1.25, 2 + i, [0.8, 1]); T([-0.78, 0.0, 0.80, 0.0], 0.35, 0.8, 7); T([0.0, -0.80, 0.0, 0.78], 0.35, 0.8, 8); T([-0.55, 0.55, 0.55, -0.55], 0.35, 0.8, 9)
    shade([-0.55, -0.55, -0.02, -0.55, -0.55, 0.0], 0.5, 10)
  } else {
    // a sprig: every leaf turned another way
    T([0.02, 0.92, 0.06, 0.3, -0.04, -0.3, 0.08, -0.86], 0.75, 1.45, 1, [1.2, 0.9, 0.6])
    for (let i = 0; i < 6; i++) { const e = i % 2 ? 1 : -1, v = 0.55 - 0.24 * i, a = -0.55 - 0.1 * i, l = 0.62 - 0.05 * i, X = 0.03, bx = X + e * Math.cos(a) * l, by = v + Math.sin(a) * l; T([X, v, X + e * l * 0.35, v - l * 0.48, bx, by], 0.55, 1.3, 4 + i * 3, [0.5, 1, 0.5]); T([X, v, X + e * l * 0.55, v - l * 0.08, bx, by], 0.55, 1.3, 5 + i * 3, [0.5, 1, 0.5]); T([X, v, bx, by], 0.35, 0.9, 6 + i * 3); shade([X, v, X + e * l * 0.55, v - l * 0.10, bx, by], 0.5, 30 + i) }
  }
}
