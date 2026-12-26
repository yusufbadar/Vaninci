/**
 * Steam over a cup: people add it as a few wavy lines above the rim, which are neither twigs nor cords. He drew vapour as
 * he drew water, in bundles of lines that climb together, part, and roll up where they slow down. In oil it is a veil
 * folded over itself. "Smoke", he notes, "looks lighter than a dark ground and darker than a light one."
 */
import type { Role } from '../../style.ts'
import type { Box, Fill, Path, RGB, Scene } from '../../types.ts'
import { Material as M } from '../../types.ts'
import { blend, type Glaze, type Lab } from './glaze.ts'
import { clamp, drift, ease, hash, lerp, type Nib, Run, stroke, unit } from './hand.ts'
import { spine, type Vec } from './nature.ts'
import { GALL, type Ink, Mask, packed, sign } from './quill.ts'
import type { Hand } from './sheet.ts'

/** One wisp, upward from the rim: where it runs, how wide the bundle gets, and where the drink lies that it comes from. */
export interface Wisp { run: Run; w: number; from: Vec; neutral: boolean; color: RGB; seed: number }
export interface Steam { /** things made of nothing but steam */ objects: Set<number>; /** its lines, tidied and as they were drawn */ lines: Set<Path>; cups: Set<number>; wisps: Wisp[]; sig: number }

const known = new WeakMap<Scene, Steam>()
const long = (p: ArrayLike<number>) => { let l = 0; for (let k = 2; k < p.length; k += 2) l += Math.hypot(p[k]! - p[k - 2]!, p[k + 1]! - p[k - 1]!); return l }

/** One line without corners, from the foot upward: air knows no zigzag. */
function flowing(pts: Path, raw: Path, up: boolean): Run {
  const n = pts.length >> 1, r = new Run(), q = Array.from({ length: n * 4 }, (_, k) => { const i = k >> 2, j = (up ? i : n - 1 - i) * 2; return (k & 2 ? raw : pts)[j + (k & 1)]! })
  for (let pass = 0; pass < 5; pass++) { const o = q.slice(); for (let i = 1; i < n - 1; i++) for (let c = 0; c < 4; c++) q[i * 4 + c] = (o[i * 4 - 4 + c]! + 2 * o[i * 4 + c]! + o[i * 4 + 4 + c]!) / 4 }
  for (let i = 0; i < n; i++) r.push(q[i * 4]!, q[i * 4 + 1]!, q[i * 4 + 2]!, q[i * 4 + 3]!)
  return r
}

/** Which lines of the drawing are steam: thin, open and higher than wide, they stand over a cup and do not reach into it. */
export function steamOf(scene: Scene): Steam {
  let s = known.get(scene); if (s) return s
  const objects = new Set<number>(), lines = new Set<Path>(), cups = new Set<number>(), found: { k: number; c: Box; i: number; bent: number }[] = []
  scene.objects.forEach((o, i) => {
    if (o.kind !== 'cup' || o.strokes.some((k) => scene.strokes[k]!.role === 'stem')) return
    const [x, y, w, h] = o.parts.body?.length === 4 ? o.parts.body as [number, number, number, number] : [o.box.x, o.box.y, o.box.w, o.box.h]
    scene.strokes.forEach((t, k) => {
      const b = t.box, foot = b.y + b.h, mid = b.x + b.w / 2, home = scene.objects[t.object]
      if (!t.thin || t.closed || t.tool === 'eraser' || t.pts.length < 8 || found.some((q) => q.k === k)) return
      if (home === o ? t.role !== 'steam' : home && (home.kind === 'cup' || home.kind === 'bird' || home.kind === 'sun' || home.kind === 'rain')) return
      if (foot > y + 0.24 * h || foot < y - Math.max(0.9 * h, 130) || mid < x - 0.1 * w || mid > x + 1.1 * w || b.h < Math.max(18, 0.13 * h) || b.h < 0.72 * b.w) return
      found.push({ k, c: { x, y, w, h }, i, bent: 1 - Math.hypot(t.pts[0]! - t.pts.at(-2)!, t.pts[1]! - t.pts.at(-1)!) / (long(t.pts) || 1) })
    })
  })
  // one straight line over a cup is a spoon or a straw
  const all = found.filter((q) => q.bent > 0.012 || found.filter((p) => p.i === q.i).length > 1), wisps: Wisp[] = []
  for (const { k, c, i } of all) {
    const t = scene.strokes[k]!, home = scene.objects[t.object]
    // a thing that has other lines as well keeps all of them
    if (home && home !== scene.objects[i] && !home.strokes.every((n) => all.some((q) => q.k === n))) continue
    if (home && home !== scene.objects[i]) objects.add(t.object)
    cups.add(i); lines.add(t.pts); lines.add(t.raw)
    const up = t.pts[1]! > t.pts.at(-1)!, mid = t.box.x + t.box.w / 2, gap = Math.min(...all.filter((q) => q.k !== k).map((q) => { const b = scene.strokes[q.k]!.box; return Math.abs(b.x + b.w / 2 - mid) }), c.w * 0.5)
    wisps.push({ run: flowing(t.pts, t.raw, up), w: clamp(gap * 0.32, 5, Math.max(9, c.w * 0.085)), from: [lerp(t.pts[up ? 0 : t.pts.length - 2]!, c.x + c.w / 2, 0.25), c.y + 2], neutral: t.neutral, color: t.color, seed: hash(t.box.x / 7, t.box.y / 7, 5) })
  }
  known.set(scene, (s = { objects, lines, cups, wisps, sig: hash(sign([...lines]), ...wisps.flatMap((q) => [q.w * 8, packed(q.color), q.from[0], q.from[1]])) }))
  return s
}

/**
 * Places beside a wisp. The way across is taken over a hand's breadth, or lines beside a bend would fly apart; and the
 * bundle may not spread at its foot, nor where the line turns more tightly than the bundle is wide.
 */
function beside(r: Run, w: number): (s: number, d: number) => { x: number; y: number; fx: number; fy: number } {
  const n = Math.max(6, Math.ceil(r.L / 4)), ds = r.L / n, X = new Float32Array(n + 1), Y = new Float32Array(n + 1), P = new Float32Array(n + 1), Q = new Float32Array(n + 1), ax = new Float32Array(n + 1), ay = new Float32Array(n + 1), wide = new Float32Array(n + 1), reach = Math.max(2, Math.round(15 / ds))
  for (let i = 0; i <= n; i++) { r.at(i * ds); X[i] = r.px; Y[i] = r.py; P[i] = r.qx; Q[i] = r.qy }
  for (let i = 0; i <= n; i++) { let x = 0, y = 0; for (let k = 1; k <= reach; k++) { const a = Math.max(0, i - k), b = Math.min(n, i + k), g = 1 - (k / (reach + 1)) ** 2; x += (X[b]! - X[a]!) * g; y += (Y[b]! - Y[a]!) * g } const m = Math.hypot(x, y) || 1; ax[i] = y / m; ay[i] = -x / m }
  for (let i = 0; i <= n; i++) { const a = Math.max(0, i - 2), b = Math.min(n, i + 2), k = Math.abs(Math.asin(clamp(ax[a]! * ay[b]! - ay[a]! * ax[b]!, -1, 1))) / ((b - a) * ds); wide[i] = Math.min(w * (0.10 + 0.90 * (i / n) ** 1.2), 0.55 / Math.max(k, 1e-4)) }
  for (let q = 0; q < 6; q++) for (let i = 1; i < n; i++) wide[i] = Math.min(wide[i]!, (wide[i - 1]! + wide[i]! + wide[i + 1]!) / 3 + 0.25)
  const o = { x: 0, y: 0, fx: 0, fy: 0 }
  return (s, d) => { const t = clamp(s / (r.L || 1)) * n, i = Math.min(n - 1, t | 0), f = t - i, at = (a: Float32Array) => lerp(a[i]!, a[i + 1]!, f), h = d * at(wide), nx = at(ax) * h, ny = at(ay) * h; o.x = at(X) + nx; o.y = at(Y) + ny; o.fx = at(P) + nx; o.fy = at(Q) + ny; return o }
}

/** The line goes on, turning ever more tightly, until it has rolled up. */
function rollUp(r: Run, R: number, way: number, turns: number) {
  r.at(r.L)
  let a = Math.atan2(r.ty, r.tx), x = r.x.at(-1)!, y = r.y.at(-1)!, left = turns * Math.PI * 2
  const dx = r.fx.at(-1)! - x, dy = r.fy.at(-1)! - y, all = left, ds = Math.max(1.6, R * 0.2)
  for (let i = 0; left > 0 && i < 90; i++) { const k = 1 / (R * (0.26 + 0.74 * (left / all))); a += way * k * ds; left -= k * ds; x += Math.cos(a) * ds; y += Math.sin(a) * ds; r.push(x, y, x + dx, y + dy) }
}

/** On the two papers. */
export function vapour({ ink, hand }: { ink: Ink; hand: Hand }, st: Steam) {
  const metal = !!hand.metal, sides = metal ? [-1, -0.62, -0.3, 0.34, 0.66, 1] : [-1, -0.5, 0.5, 1]
  for (const [i, { run: r, w, from, neutral, color, seed }] of st.wisps.entries()) {
    const u = (...k: number[]) => unit(seed, i, ...k), by = beside(r, w), hue = neutral || metal ? GALL : packed(color), nib = (width: number, load: number, n: number): Nib => ({ w: hand.firm * width, load, color: hue, mask: Mask.all, seed: hash(seed, n), swell: 0.45 })
    for (const [n, v0] of sides.entries()) {
      const v = v0 + (u(n) - 0.5) * 0.24, q = new Run(), a = r.L * (0.02 + 0.13 * Math.abs(v) * u(n, 1)), b = r.L * (1 - (0.10 + 0.34 * u(n, 2)) * Math.abs(v)), m = Math.max(5, Math.ceil((b - a) / 5))
      for (let j = 0; j <= m; j++) { const s = lerp(a, b, j / m), o = by(s, v + (drift(s / 34, hash(seed, n, 3)) - 0.5) * 0.6); q.push(o.x, o.y, o.fx, o.fy) }
      // the outer ones roll up, each to its own side
      if (u(n, 4) < (Math.abs(v) > 0.45 ? 0.85 : 0.35)) rollUp(q, w * lerp(0.34, 0.72, u(n, 5)), v > 0 ? 1 : -1, lerp(0.62, 1.3, u(n, 6)))
      stroke(ink, q, 0, q.L, nib(lerp(0.42, 0.30, Math.abs(v)), lerp(1.25, 0.85, Math.abs(v)), n + 10), undefined, [16, 34], 4)
    }
    // the line that was drawn is the firmest of them, and it comes out of the cup
    for (const [n, off] of (metal ? [0, 0.7, -0.6] : [0, 0.8]).entries()) stroke(ink, r, n ? r.L * 0.08 * n : 0, r.L * (n ? 0.9 - 0.12 * n : 1), nib(n ? 0.45 : 0.74, n ? 1.1 : hand.load * 0.92, n), (s) => off * ease(0, 40, s) + (n ? (drift(s / 40, seed + n) - 0.5) * 1.6 : 0), [12, 26], 4)
    for (let n = 0; n < (metal ? 4 : 3); n++) { const x = lerp(from[0], r.x[0]!, u(n, 21)) + (u(n, 22) - 0.5) * w * 2.2, y = lerp(from[1], r.y[0]!, 0.35 + 0.4 * u(n, 23)), h = w * lerp(1.0, 2.0, u(n, 24)), q = new Run(), lean = (u(n, 25) - 0.5) * 0.7; for (let j = 0; j <= 5; j++) { const t = j / 5; q.push(x + h * (lean * t + 0.16 * Math.sin(t * 3.4 + u(n, 26) * 6)), y - h * t) } stroke(ink, q, 0, q.L, nib(0.28, 0.8, 30 + n), undefined, [6, 14], 3) }
    // vapour is lighter than the blue sheet: the white goes between the lines, on the side of the light
    if (metal) for (let n = 0; n < 3; n++) { const q = new Run(); for (let j = 0; j <= 30; j++) { const o = by(r.L * lerp(0.08 + 0.1 * n, 0.92 - 0.16 * u(n, 31), j / 30), 0.24 + 0.22 * n); q.push(o.x, o.y, o.fx, o.fy) } stroke(ink, q, 0, q.L, { w: lerp(1.5, 2.4, u(n, 32)), load: 0.42, color: 0xf4f1e8, mask: Mask.all, seed: hash(seed, 40, n), dry: 0.55 }, undefined, [20, 40], 4) }
  }
}

/** The builders' own wisps, where nobody drew any: their middle line is what we need. */
export function breath(fills: readonly Fill[], cups: ReadonlySet<number>, scene: Scene): Wisp[] {
  return fills.flatMap((f) => {
    const o = scene.objects[f.object ?? -1]; if (o?.kind !== 'cup' || f.mat !== M.cloud || cups.has(f.object!)) return []
    const r = f.paths[0] ? spine(f.paths[0]) : null; if (!r || r.L < 12) return []
    const run = new Run(), up = r.y[0]! > r.y.at(-1)!; for (let k = 0; k < r.x.length; k++) { const j = up ? k : r.x.length - 1 - k; run.push(r.x[j]!, r.y[j]!) }
    return [{ run, w: clamp(o.box.w * 0.06, 5, 14), from: [run.x[0]!, run.y[0]!] as const, neutral: true, color: f.color, seed: hash(run.x[0]! / 9, run.y[0]! / 9, 6) }]
  })
}

/**
 * In oil: a thin veil that hangs in the air and folds as it climbs. Many hair lines share one wisp, each at its own depth
 * of the fold, so that they crowd together where the veil is seen edge on and lose themselves where it lies open.
 */
export function mist(z: Glaze, q: Wisp, strength: number, key: number, C: (r: Role) => Lab, mask: number) {
  const { run: r, from, seed } = q, w = q.w * 1.5, by = beside(r, w), u = (...k: number[]) => unit(seed, ...k), white: Lab = blend(C('snow'), C('skyLow'), 0.20), pale = white, grey = blend(C('mountain'), C('skyLow'), 0.35), L = r.L
  /** at a share t of the way up, off by d widths; below 0 it is still on its way out of the cup, where it lies broad on the drink */
  const at = (t: number, d: number): Vec => { const o = by(Math.max(0, t) * L, d); if (t >= 0) return [o.x, o.y]; const k = -t / 0.16; return [lerp(o.x, from[0] + d * w * 0.9, k), lerp(o.y, from[1], k)] }
  const path = (d: (t: number) => number, a = -0.16, b = 1, n = 26) => { const p: number[] = []; for (let j = 0; j <= n; j++) { const t = lerp(a, b, j / n); p.push(...at(t, d(t))) } return p }
  // round touches: a strip that is wider than the bend it follows would fold over itself like a fan
  const veil = Math.ceil(L / (w * 0.28)) + 5; for (const [c, off, size, a] of [[pale, 0, 1.55, 0.085], [grey, key > 0 ? -0.55 : 0.55, 0.85, 0.055]] as const) for (let j = 0; j <= veil; j++) { const t = lerp(-0.12, 1, j / veil), [x, y] = at(t, off), g = clamp(t); z.dab(x, y, w * size * lerp(0.6, 1.2, g), w * size * lerp(0.6, 1.2, g), 0, c, a * strength * Math.min(1, 0.3 + (t + 0.12) * 5) * (1 - g ** 1.5) , 1, mask) }
  const N = 26, turn = lerp(1.6, 2.6, u(1)) * (u(2) < 0.5 ? 1 : -1), p0 = u(3) * 6.3
  for (let k = 0; k < N; k++) {
    const g = k / (N - 1), depth = g * 2.5, end = lerp(0.72, 1, u(4, k)), f = (t: number) => Math.sin(p0 + depth + turn * Math.max(0, t) * 1.5) * (0.55 + 0.45 * Math.sin(t * 2.6 + g * 1.4))
    z.line(path(f, -0.16 * u(5, k), end), w * lerp(0.05, 0.13, u(6, k)), [1, 1.3, 1.9], white, lerp(0.10, 0.26, u(7, k)) * strength, [0, 0.8, 1, 0.75, 0.4, 0], 0.9, mask, 5)
  }
  // where it slows down it rolls up
  for (let k = 0; k < 5; k++) { const run = new Run(), a = lerp(0.55, 0.9, u(8, k)), side = k % 2 ? 1 : -1; for (let j = 0; j <= 8; j++) { const [x, y] = at(lerp(a, Math.min(1, a + 0.22), j / 8), side * (0.4 + 0.5 * (j / 8))); run.push(x, y) } rollUp(run, w * lerp(0.4, 0.8, u(9, k)), side, lerp(0.6, 1.1, u(10, k))); const p: number[] = []; run.x.forEach((x, j) => p.push(x, run.y[j]!)); z.line(p, w * 0.12, [1, 1.5, 1], white, 0.17 * strength, [0, 1, 0.8, 0], 1, mask) }
}
