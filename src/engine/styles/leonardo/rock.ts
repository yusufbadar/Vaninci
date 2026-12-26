/**
 * Mountains on the two papers. People draw one as a hump or as a zigzag; the Alps he drew from Milan are broken: the crest
 * goes up in steps, from every summit a ridge comes down, and each ridge has a face in the light, which stays paper, and
 * one in the shade, which is closed with strokes that run down it.
 */
import { Material as M, type Box, type Fill, type Line, type Path, type Scene } from '../../types.ts'
import { clamp, drift, ease, hash, lerp, type Nib, Run, runs, stroke, trace, unit } from './hand.ts'
import type { Vec } from './nature.ts'
import type { Ink } from './quill.ts'
import { boxOf } from './sheet.ts'

/** Sharp where it points up, round below. */
const tooth = (v: number, seed: number) => Math.abs(2 * drift(v, seed) - 1)

/** Where the ground in front of the mountains begins, at 65 places across the board. */
export function bankOf(fills: readonly Fill[]): Float32Array {
  const y = new Float32Array(65).fill(900)
  for (const f of fills) if (f.object === undefined && (f.mat === M.field || f.mat === M.ground)) for (const p of f.paths) {
    const b = boxOf([p]); if (b.w < 900) continue
    for (let i = 0, n = p.length; i < n; i += 2) { const j = (i + 2) % n, x0 = p[i]!, x1 = p[j]!, y0 = p[i + 1]!, y1 = p[j + 1]!; for (let k = Math.max(0, Math.ceil(Math.min(x0, x1) / 15.625)); k <= 64 && k * 15.625 <= Math.max(x0, x1); k++) { const t = x0 === x1 ? 0 : (k * 15.625 - x0) / (x1 - x0), v = lerp(y0, y1, t); if (v < y[k]!) y[k] = v } }
  }
  return y
}
export const bankAt = (bank: Float32Array, x: number) => { const t = clamp(x / 15.625, 0, 63.999), i = t | 0; return lerp(bank[i]!, bank[i + 1]!, t - i) }

const moved = new WeakMap<Fill, { key: number; f: Fill }>(), drawn = new WeakMap<Line, { key: number; l: Line }>()
/**
 * The same small shift for every piece and line of a mountain, so that its snow and its shade still fit its crest. At the
 * foot nothing moves, and what reaches down behind the ground in front is cut off there.
 */
export function rocky(scene: Scene, fills: readonly Fill[], lines: readonly Line[]): { fills: Map<Fill, Fill>; lines: Map<Line, Line> } {
  const out = { fills: new Map<Fill, Fill>(), lines: new Map<Line, Line>() }
  let bank: Float32Array | null = null, ground = 0
  scene.objects.forEach((o, i) => {
    if (o.kind !== 'mountain' && o.kind !== 'hill') return
    const its = fills.filter((f) => f.object === i && f.mat === M.stone); if (!its.length) return
    if (!bank) { bank = bankOf(fills); ground = hash(...Array.from(bank, (v) => Math.round(v))) }
    const at = bank, low = (x: number) => bankAt(at, x) + 1.5
    const b = boxOf(its.flatMap((f) => f.paths)), top = o.box.y, H = Math.max(20, o.box.h), foot = top + H, seed = hash(Math.round(o.box.x / 25), Math.round(o.box.w / 25), 83), A = clamp(H * 0.046, 2.4, 17), l = clamp(H * 0.17, 17, 66); if (b.w < 40) return
    const key = hash(ground, seed, Math.round(top * 4), Math.round(H * 4)), dx = (x: number, y: number) => A * 0.75 * (tooth((y - 0.3 * x) / (l * 0.62), seed + 3) + 0.5 * tooth((y + 0.2 * x) / (l * 0.24), seed + 4) - 0.75), dy = (x: number, y: number) => A * (1.15 * tooth((x + 0.25 * y) / l, seed) + 0.65 * tooth((x - 0.3 * y) / (l * 0.40), seed + 1) + 0.30 * tooth(x / (l * 0.17), seed + 2) - 0.95)
    const step = clamp(H * 0.018, 3.4, 6), hold = (y: number) => 1 - ease(foot - 0.30 * H, foot - 0.04 * H, y)
    const move = (p: Path, closed: boolean, from?: Path): [Path, Path | undefined] => {
      const n = p.length >> 1, a: number[] = [], c: number[] = [], put = (x: number, y: number, fx: number, fy: number) => { const w = hold(y), sx = dx(x, y) * w, sy = dy(x, y) * w, X = x + sx, Y = closed ? Math.min(y + sy, low(X)) : y + sy; a.push(X, Y); if (from) c.push(fx + sx, fy + sy) }
      for (let k = 0; k < (closed ? n : n - 1); k++) { const j = (k + 1) % n, x0 = p[k * 2]!, y0 = p[k * 2 + 1]!, x1 = p[j * 2]!, y1 = p[j * 2 + 1]!, m = Math.max(1, Math.min(200, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / step))); for (let q = 0; q < m; q++) { const t = q / m; put(lerp(x0, x1, t), lerp(y0, y1, t), from ? lerp(from[k * 2]!, from[j * 2]!, t) : 0, from ? lerp(from[k * 2 + 1]!, from[j * 2 + 1]!, t) : 0) } }
      if (!closed && n) put(p[n * 2 - 2]!, p[n * 2 - 1]!, from ? from[n * 2 - 2]! : 0, from ? from[n * 2 - 1]! : 0)
      // the legs of a line that was drawn on into the meadow
      let k0 = 0, k1 = a.length / 2; if (!closed) { while (k0 < k1 - 3 && a[k0 * 2 + 1]! > low(a[k0 * 2]!) + 3) k0++; while (k1 > k0 + 3 && a[k1 * 2 - 1]! > low(a[k1 * 2 - 2]!) + 3) k1-- }
      return [new Float32Array(a.slice(k0 * 2, k1 * 2)) as Path, from && (new Float32Array(c.slice(k0 * 2, k1 * 2)) as Path)]
    }
    for (const f of its) { let q = moved.get(f); if (q?.key !== key) moved.set(f, (q = { key, f: { ...f, paths: f.paths.map((p) => move(p, true)[0]) } })); out.fills.set(f, q.f) }
    for (const line of lines) if (line.object === i) { let q = drawn.get(line); if (q?.key !== key) { const [pts, from] = move(line.pts, !!line.closed, line.from?.length === line.pts.length ? line.from : undefined); drawn.set(line, (q = { key, l: { ...line, pts, ...(from && { from }) } })) } out.lines.set(line, q.l) }
  })
  return out
}

const crests = new WeakMap<Path, { key: number; open: Path[] }>()
/** The part of an outline that stands above the ground: a mountain has no line below. */
export function above(p: Path, bank: Float32Array): Path[] {
  const key = hash(...Array.from(bank, (v) => Math.round(v))), was = crests.get(p); if (was?.key === key) return was.open
  const n = p.length >> 1, up = (i: number) => p[i * 2 + 1]! < bankAt(bank, p[i * 2]!) - 1, open: Path[] = []
  let s = 0; while (s < n && up(s)) s++
  if (s === n) open.push(p)
  else for (let k = 1, run: number[] = []; k <= n; k++) { const i = (s + k) % n; if (up(i)) run.push(p[i * 2]!, p[i * 2 + 1]!); if (!up(i) || k === n) { if (run.length > 6) open.push(new Float32Array(run) as Path); run = [] } }
  crests.set(p, { key, open }); return open
}

/** The skyline of a piece, from left to right. */
export function skyOf(p: Path): Path {
  const b = boxOf([p]), n = Math.max(4, Math.ceil(b.w / 5)), y = new Float32Array(n + 1).fill(Infinity), out: number[] = []
  for (let i = 0, m = p.length; i < m; i += 2) { const j = (i + 2) % m, x0 = ((p[i]! - b.x) / b.w) * n, x1 = ((p[j]! - b.x) / b.w) * n; for (let k = Math.max(0, Math.ceil(Math.min(x0, x1))); k <= n && k <= Math.max(x0, x1); k++) y[k] = Math.min(y[k]!, lerp(p[i + 1]!, p[j + 1]!, x0 === x1 ? 0 : (k - x0) / (x1 - x0))) }
  y.forEach((v, k) => { if (v < Infinity) out.push(b.x + (b.w * k) / n, v) })
  return new Float32Array(out) as Path
}

/**
 * Ridges from the summits of a crest that is given from left to right. One comes down from each summit toward us and parts
 * the mountain into a face in the light and one in the shade; that one is closed with long strokes that run down it and
 * leave bays of light. Smaller ridges stand free in both faces.
 */
export function spurs(ink: Ink, crest: Path, b: Box, o: { nib: Nib; light: Vec; seed: number; metal: boolean; within: (x: number, y: number) => boolean }) {
  const all = new Run(); for (const q of runs(crest, false)) q.x.forEach((x, k) => all.push(x, q.y[k]!))
  const n = Math.max(12, Math.ceil(all.L / 6)), dark = o.light[0] < 0 ? 1 : -1, foot = b.y + b.h, X: number[] = [], Y: number[] = [], tops: number[] = []
  for (let i = 0; i <= n; i++) { all.at((all.L * i) / n); X.push(all.px); Y.push(all.py) }
  for (let i = 0; i <= n; i++) if (Y[i]! <= (Y[i - 1] ?? Infinity) && Y[i]! < (Y[i + 1] ?? Infinity)) tops.push(i)
  // the highest first, and none too near to another one; a notch in a flank is no summit
  const dip = (i: number, j: number) => { let v = 0; for (let k = Math.min(i, j); k <= Math.max(i, j); k++) v = Math.max(v, Y[k]!); return v }
  tops.sort((p, q) => Y[p]! - Y[q]!); const apart = clamp(b.w * 0.15, 40, 130), peaks: number[] = []; for (const t of tops) if (peaks.length < 7 && Y[t]! < foot - b.h * 0.24 && peaks.every((q) => { const far = Math.abs(X[q]! - X[t]!); return far > apart * lerp(0.8, 1.6, unit(o.seed, t, 3)) && (far > b.h * 0.62 || dip(q, t) - Y[t]! > b.h * 0.07) })) peaks.push(t)
  if (!peaks.length) return
  peaks.sort((p, q) => p - q)
  const size = clamp(b.h * 0.046, 7, 17), firm = o.metal ? 1.75 : 1, pitch = o.metal ? 3.1 : 4.4, valley = (i: number, j: number) => { let m = i; for (let k = i; k <= j; k++) if (Y[k]! > Y[m]!) m = k; return X[m]! }
  /** The way of a ridge from here to there, steep and level in turn, and never twice the same: what one step goes astray the next ones make good. */
  const way = (x: number, y: number, tx: number, ty: number, k: number, small: number) => {
    const u = (...m: number[]) => unit(o.seed, k, ...m), run = new Run(); run.push(x, y)
    for (let q = 0; q < 6 && !(o.within(x - size * 0.4, y) && o.within(x + size * 0.4, y)); q++) y += size * 0.5
    if (y > run.y[0]!) run.push(x, y)
    for (let j = 0; j < 60 && y < ty - 2; j++) {
      const m = (tx - x) / Math.max(8, ty - y), ledge = (j * 5 + k) % 7 < 2, s = size * lerp(0.5, 1.3, u(j, 2)) * small, px = x, py = y
      x += s * (ledge ? (Math.abs(m) > 0.12 ? Math.sign(m) : u(j, 3) - 0.5) * lerp(0.7, 1.25, u(j, 4)) : m * 0.55 + (u(j, 4) - 0.5) * 0.6); y += s * (ledge ? lerp(0.12, 0.4, u(j, 5)) : lerp(0.75, 1.15, u(j, 6)))
      // where a step would lead out of the rock the ridge goes straight down
      if (!o.within(x, y + 2)) { x = px; y = py + s * 0.9; if (!o.within(x, y + 2)) break }
      run.push(x, y)
    }
    return run
  }
  const line = (run: Run, k: number, w: number, from: number, to: number) => { if (run.L * (to - from) > 8) stroke(ink, run, run.L * from, run.L * to, { ...o.nib, w: o.nib.w * w, load: o.nib.load * firm * 1.15, seed: hash(o.seed, k, 77) }, (d) => (drift(d / 8, o.seed + k) - 0.5) * 2, [6, run.L * (to - from) * 0.55], 4) }
  /** Strokes that leave a ridge into its shade and run down there; `reach` says how far the shade goes at a height below the top. */
  const shade = (run: Run, k: number, reach: (down: number) => number, weight: number, a0: number, until: number) => {
    const y0 = run.y[0]!, H = Math.max(1, run.y.at(-1)! - y0), many = Math.floor((run.L * until) / pitch)
    for (let q = 1; q < many; q++) {
      const u = (m: number) => unit(o.seed, k, q, m), s = (q + 0.5 * (u(1) - 0.5)) * pitch; run.at(s); const down = (run.py - y0) / H, wave = drift(s / 19, o.seed + k), room = reach(run.py - y0)
      if (wave < 0.24 && down > 0.12) continue
      let l = room * lerp(0.30, 0.95, drift(s / 27, o.seed + k + 1)) * lerp(0.86, 1.1, u(2)); const a = a0 + (drift(s / 60, o.seed + k + 2) - 0.5) * 0.22 + (u(3) - 0.5) * 0.05, cs = dark * Math.cos(a), sn = Math.sin(a), x = run.px + dark * 1.2, y = run.py + 0.6
      for (let c = 0; c < 5 && !o.within(x + cs * l, y + sn * l); c++) l *= 0.72
      if (l < 4 || !o.within(x + cs * l, y + sn * l)) continue
      const tone = weight * lerp(1.05, 0.42, down) * lerp(0.7, 1.15, wave)
      trace(ink, [x, y, x + cs * l * 0.5 + dark * l * 0.02, y + sn * l * 0.5 - l * 0.012, x + cs * l, y + sn * l], { ...o.nib, w: o.nib.w * lerp(0.5, 0.86, tone), load: o.nib.load * firm * lerp(0.6, 1.05, tone), seed: hash(o.seed, k, q) }, [0.95, 0.9, 0.6, 0.2], 6)
    }
  }
  peaks.forEach((t, i) => {
    const u = (...m: number[]) => unit(o.seed, t, 50, ...m), x = X[t]!, y = Y[t]!, H = foot - y, l = Math.max(x - H * 0.95, i ? valley(peaks[i - 1]!, t) : X[0]!), r = Math.min(x + H * 0.95, i + 1 < peaks.length ? valley(t, peaks[i + 1]!) : X[n]!), tx = clamp(lerp(lerp(l, r, 0.5), x, 0.6) - dark * (0.02 + 0.16 * u(2)) * (r - l), l + 6, r - 6), main = way(x, y + 1, tx, foot - H * lerp(0.05, 0.2, u(1)), t * 40 + 1, 1), a = lerp(0.98, 1.2, u(3)), side = dark > 0 ? r - tx : tx - l
    shade(main, t * 40 + 1, (d) => 5 + (d / H) * side * 1.25 + size * 0.8, 1, a, 0.93)
    // near the top, where the air is clear, a second layer
    shade(main, t * 40 + 2, (d) => 4 + (d / H) * side * 0.6, 0.9, a + 0.26, lerp(0.42, 0.6, u(4)))
    line(main, t * 40 + 1, 1.05, 0, lerp(0.55, 0.85, u(5)))
    for (const s of [-1, 1] as const) {
      const wide = s < 0 ? tx - l : r - tx, count = Math.round(clamp((wide * H) / 16000, wide > 46 ? 1 : 0, 4) * lerp(0.7, 1.2, u(s, 6)))
      for (let k = 0; k < count; k++) {
        const v = (k + lerp(0.25, 0.8, u(s, k, 7))) / count, at = lerp(0.16, 0.62, u(s, k, 8)), sy = y + H * at, gone = clamp((sy - y) / H); main.at(main.L * at)
        const sx = main.px + s * wide * gone * lerp(0.25, 0.85, v), ey = Math.min(foot - H * 0.05, sy + H * lerp(0.16, 0.42, u(s, k, 9))), ex = sx + s * wide * lerp(0.05, 0.34, v), id = t * 40 + 5 + k * 2 + (s > 0 ? 1 : 0)
        if (!o.within(sx, sy)) continue
        const own = way(sx, sy, ex, ey, id, 0.8), small = lerp(0.45, 0.85, u(s, k, 10))
        shade(own, id, (d) => 4 + Math.min(size * 2.6, d * 0.42) * small, s === dark ? 1.05 : 0.8, a + (s === dark ? 0.2 : 0), 0.95); line(own, id, s === dark ? 0.9 : 0.72, 0, lerp(0.6, 0.95, u(s, k, 11)))
      }
    }
  })
}
