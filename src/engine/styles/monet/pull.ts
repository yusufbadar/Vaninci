/**
 * One loaded stroke. A line drawn on a thing, the leg of a chair, a tusk, the groove of a shell: he pulls a full brush along it in one
 * go, so it has one colour, no gaps, and it is thick where the hand rests and thin where it lifts.
 */
import { chroma, hue, lch, lightness, mix, shade } from '../../color.ts'
import type { Line, Path, RGB } from '../../types.ts'
import { Mark } from './brushes.ts'
import type { Touches } from './studio.ts'

/** One stretch of a line between two corners, to be painted along: position and pressure at any distance from its start. */
export interface Run { len: number; at(s: number): readonly [number, number, number] }
const GAP = 3
export const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))

/** The brush stops at every sharp corner and starts again, as a hand does. */
export function runs(l: Line, morph: number): Run[] {
  const p = l.pts, from = l.from, n = p.length >> 1, X: number[] = [], Y: number[] = [], W: number[] = []
  const at = (i: number): [number, number, number] => { const k = (i % n) * 2, m = from && morph < 1 ? morph : 1; return [m < 1 ? from![k]! + (p[k]! - from![k]!) * m : p[k]!, m < 1 ? from![k + 1]! + (p[k + 1]! - from![k + 1]!) * m : p[k + 1]!, l.press ? (l.press[Math.min(i % n, l.press.length - 1)] ?? 1) : 1] }
  let far = 0
  for (let i = 1, q = at(0); i < n + (l.closed ? 1 : 0); i++) { const b = at(i); far += Math.hypot(b[0] - q[0], b[1] - q[1]); q = b }
  const gap = Math.max(GAP, far / 24000)
  let [ax, ay, aw] = at(0), rest = 0
  X.push(ax); Y.push(ay); W.push(aw)
  for (let i = 1; i < n + (l.closed ? 1 : 0); i++) { // even spacing, always counted from where the line began
    const [bx, by, bw] = at(i), d = Math.hypot(bx - ax, by - ay)
    let s = gap - rest
    for (; s <= d; s += gap) { const t = s / d; X.push(ax + (bx - ax) * t); Y.push(ay + (by - ay) * t); W.push(aw + (bw - aw) * t) }
    rest = d - (s - gap); ax = bx; ay = by; aw = bw
  }
  const N = X.length, cut = [0], turn = (i: number) => Math.abs(wrap(Math.atan2(Y[i + 3]! - Y[i]!, X[i + 3]! - X[i]!) - Math.atan2(Y[i]! - Y[i - 3]!, X[i]! - X[i - 3]!)))
  for (let i = 4, last = 0; i < N - 4; i++) { const a = turn(i); if (a < 0.95) continue; if (i - cut[cut.length - 1]! < 7 && cut.length > 1) { if (a > last) { cut[cut.length - 1] = i; last = a } } else { cut.push(i); last = a } }
  cut.push(N - 1)
  return cut.slice(1).map((b, k): Run => {
    const a = cut[k]!, m = b - a
    return { len: Math.max(m * gap, 1), at: (s) => { const u = Math.max(0, Math.min(m, s / gap)), i = a + Math.min(Math.floor(u), Math.max(m - 1, 0)), j = Math.min(i + 1, b), t = u - (i - a); return [X[i]! + (X[j]! - X[i]!) * t, Y[i]! + (Y[j]! - Y[i]!) * t, W[i]!] } }
  })
}

/** The shallow arc that follows a run from s0 to s1; a stroke that would have to turn too far is cut short. */
export function arc(run: Run, s0: number, s1: number, off: number) {
  for (;;) {
    const [ax, ay] = run.at(s0), [mx, my, press] = run.at((s0 + s1) / 2), [bx, by] = run.at(s1), chord = Math.hypot(bx - ax, by - ay)
    const bend = chord < 2 ? 0 : wrap(Math.atan2(by - my, bx - mx) - Math.atan2(my - ay, mx - ax)), ang = Math.atan2(by - ay, bx - ax)
    if (Math.abs(bend) > 0.75 && s1 - s0 > 12) { s1 = s0 + (s1 - s0) * 0.65; continue }
    return { x: mx - Math.sin(ang) * off, y: my + Math.cos(ang) * off, ang, bend, len: Math.max(chord * (1 + (bend * bend) / 6), 3), press, end: s1 }
  }
}

/** The middle line of a long shape, from tip to tip along both sides at once, and how wide it is there. */
export function middleOf(p: Path, m = 14): { pts: Float32Array; wide: Float32Array } {
  const n = p.length >> 1, X = (i: number) => p[(((i % n) + n) % n) * 2]!, Y = (i: number) => p[(((i % n) + n) % n) * 2 + 1]!
  let cx = 0, cy = 0; for (let i = 0; i < n; i++) { cx += X(i) / n; cy += Y(i) / n }
  const far = (x: number, y: number) => { let at = 0, d = -1; for (let i = 0; i < n; i++) { const e = Math.hypot(X(i) - x, Y(i) - y); if (e > d) { d = e; at = i } } return at }
  let a = far(cx, cy), b = far(X(a), Y(a)); if (a > b) [a, b] = [b, a]
  const side = (u: number, from: number, to: number) => { // by the way gone, not by the number of corners
    const way = Math.abs(to - from), step = Math.sign(to - from), len = [0]; for (let k = 0; k < way; k++) len.push(len[k]! + Math.hypot(X(from + (k + 1) * step) - X(from + k * step), Y(from + (k + 1) * step) - Y(from + k * step)))
    const want = u * len[way]!; let k = 0; while (k < way - 1 && len[k + 1]! < want) k++
    const q = Math.max(0, Math.min(1, (want - len[k]!) / Math.max(1e-6, len[k + 1]! - len[k]!))), i = from + k * step; return [X(i) + (X(i + step) - X(i)) * q, Y(i) + (Y(i + step) - Y(i)) * q] as const
  }
  const pts = new Float32Array((m + 1) * 2), wide = new Float32Array(m + 1)
  for (let k = 0; k <= m; k++) { const [ax, ay] = side(k / m, a, b), [bx, by] = side(k / m, a + n, b); pts[k * 2] = (ax + bx) / 2; pts[k * 2 + 1] = (ay + by) / 2; wide[k] = Math.hypot(ax - bx, ay - by) }
  return { pts, wide }
}

/** the colour of a line on a body: the body's own, in deep shade. Black would lie on it like a pen */
export const deepOf = (c: RGB, shadow: RGB): RGB => { const l = lightness(c); return mix(lch(l < 0.40 ? Math.max(0.16, l - 0.16) : Math.max(0.25, 0.42 * l + 0.07), Math.min(0.125, chroma(c) * 1.2 + 0.012), hue(c)), shadow, 0.12) }

/** `w` its width; `sun`: a rod has a sunny side, a line on a thing has not; `lift` says how thin it ends; a `sink` below zero sets it off from what it lies on. */
export function pull(t: Touches, l: Pick<Line, 'pts' | 'from' | 'press' | 'closed'>, morph: number, w: number, c: RGB, { sun, seed = 0, lift = 0.5, light, sink = -0.18 }: { sun?: readonly [number, number] | undefined; seed?: number; lift?: number; light?: RGB; sink?: number } = {}) {
  const rnd = t.from(seed + Math.round(l.pts[0]! * 3) + Math.round(l.pts[1]! * 3) * 4099), all = runs(l as Line, morph), long = all.reduce((a, r) => a + r.len, 0)
  for (const o of sun ? [0, 1] : [0]) { // a rod gets its light laid along it afterwards
    let gone = 0
    for (const run of all) {
      for (let s = 0; s < run.len; ) {
        const a = arc(run, s, Math.min(run.len, s + Math.max(w * 4.2, 34)), 0), u = Math.min(1, (gone + (s + a.end) / 2) / long), body = sun ? 1 : 0.80 + 0.34 * Math.sin(Math.PI * Math.min(1, 0.18 + u * 0.95)) - (1 - lift) * Math.max(0, (u - 0.62) / 0.38), nx = -Math.sin(a.ang), ny = Math.cos(a.ang), off = o && sun ? (nx * sun[0] + ny * sun[1] >= 0 ? 0.26 : -0.26) * w : 0
        t.put({ ...a, len: a.len * 1.12 + w * 0.3, x: a.x + nx * off, y: a.y + ny * off, wid: w * body * (0.6 + 0.4 * a.press) * (o ? 0.44 : 1.12), brush: Mark.touch, c: o ? (light ?? shade(c, 0.07)) : c, c2: shade(o && light ? light : c, 0.035), sink, alpha: 1, dry: o ? 0.34 : 0.12, height: o ? 0.8 : 1 })
        if (a.end >= run.len - 0.5) break
        s += Math.max((a.end - s) * (0.40 + 0.08 * rnd()), 3)
      }
      gone += run.len
    }
  }
}
