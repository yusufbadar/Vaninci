/**
 * The horse, after his studies in silverpoint on blue paper: haunch, flank, shoulder and neck are each a form of their own with
 * a shade of its own, knees are joints, and a hoof is a wedge of horn.
 */
import { hash, hatch, clamp, ease, lerp, trace, unit } from './hand.ts'
import { rule } from './nature.ts'
import { GALL, type Ink, Mask } from './quill.ts'
import { spans } from './worked.ts'
import type { Box, Path } from '../../types.ts'

interface Tool { firm: number; hatch: number; load: number; angle: number; light: readonly [number, number]; metal?: boolean }

/** `p`: four corners. The crown is a line, the sole is firm, the horn runs down in fine strokes and is dark away from the light. */
export function hoof(ink: Ink, p: Path, part: number, seed: number, o: Tool) {
  const q = [0, 2, 4, 6].map((k): [number, number] => [p[k]!, p[k + 1]!]).sort((a, b) => a[1] - b[1]), [a, b] = q.slice(0, 2).sort((s, t) => s[0] - t[0]) as [[number, number], [number, number]], [c, d] = q.slice(2).sort((s, t) => s[0] - t[0]) as [[number, number], [number, number]]
  const nib = (w: number, load: number, n: number) => ({ w: o.firm * w, load: o.load * load, color: GALL, mask: Mask.edge(part), seed: hash(seed, n) }), h = c[1] - a[1]
  trace(ink, [...a, (a[0] + b[0]) / 2, Math.min(a[1], b[1]) + h * 0.12, ...b], nib(0.42, 1.1, 1), [0.5, 1, 0.5], 2, 0.3)
  trace(ink, [...a, lerp(a[0], c[0], 0.6), lerp(a[1], c[1], 0.55), ...c], nib(0.62, 1.4, 2), [0.6, 1, 1], 2, 0.3); trace(ink, [...b, lerp(b[0], d[0], 0.6), lerp(b[1], d[1], 0.55), ...d], nib(0.62, 1.4, 3), [0.6, 1, 1], 2, 0.3)
  trace(ink, [c[0] - 0.6, c[1], (c[0] + d[0]) / 2, Math.max(c[1], d[1]) + 0.8, d[0] + 0.6, d[1]], nib(0.95, 1.8, 4), [0.8, 1.1, 0.8], 2, 0.3)
  const n = Math.max(4, Math.round((d[0] - c[0]) / 3.4)); for (let i = 1; i < n; i++) { const t = i / n, dark = clamp(0.5 - (t * 2 - 1) * Math.sign(o.light[0]) * 0.5), f = 0.25 + 0.55 * (1 - dark) * unit(seed, i); rule(ink, lerp(lerp(a[0], b[0], t), lerp(c[0], d[0], t), f), lerp(a[1], c[1], f), lerp(c[0], d[0], t), c[1] - 0.5, nib(0.34, 0.7 + 0.8 * dark, 10 + i)) }
}

/** `b`: the body with the neck in it. `legs`: outlines of the legs with the numbers of their volumes. */
export function muscles(ink: Ink, b: Box, head: Box, part: number, legs: readonly { p: Path; part: number }[], seed: number, o: Tool) {
  const d = Math.sign(head.x + head.w / 2 - b.x - b.w / 2), at = (u: number, v: number): [number, number] => [d > 0 ? b.x + u * b.w : b.x + (1 - u) * b.w, b.y + v * b.h], g = Math.hypot(...o.light) || 1, lx = o.light[0] / g, ly = o.light[1] / g
  const nib = (w: number, load: number, n: number, m: number) => ({ w: o.firm * w, load: o.load * load, color: GALL, mask: Mask.inside(m), seed: hash(seed, n) })
  const form = (u: number, v: number, rx: number, ry: number, turn: number, deep: number, n: number) => {
    const [x, y] = at(u, v), X = rx * b.w, Y = ry * b.h, c = Math.cos(turn * d), s = Math.sin(turn * d), on = (a: number, r: number): [number, number] => { const p = Math.cos(a) * X * r, q = Math.sin(a) * Y * r; return [x + p * c - q * s, y + p * s + q * c] }, ring = new Float32Array(Array.from({ length: 28 }, (_, k) => on((k / 28) * Math.PI * 2, 1.12)).flat())
    // dark along the side away from the light, and lost toward the middle: one muscle, not a ball
    hatch(ink, [ring], false, { angle: o.angle, pitch: 4.6, w: o.hatch * 0.95, mask: Mask.inside(part), seed: hash(seed, n), light: [o.light[0], o.light[1]], len: 60, tone: (px, py) => { const dx = px - x, dy = py - y, p = (dx * c + dy * s) / X, q = (dy * c - dx * s) / Y, r = Math.hypot(p, q), away = -(p * lx + q * ly) / Math.max(r, 0.01); const t = deep * ease(-0.05, 0.75, away) * ease(0.36, 0.86, r) * (1 - ease(0.96, 1.12, r)); /* a pen has no pale tone: only the darkest third of it, broken off at uneven places */ return o.metal ? t : clamp(t * 1.25 - 0.38 - 0.24 * unit(seed, n, Math.round(px / 9), Math.round(py / 9))) } } as Parameters<typeof hatch>[3])
    const mid = Math.atan2(-ly * X, -lx * Y) - turn * d, arc = Array.from({ length: 13 }, (_, k) => on(mid + (k / 12 - 0.5) * 1.9, 1 + 0.02 * Math.sin(k))).flat(); trace(ink, arc, nib(0.40, 0.95, n + 1, part), [0.1, 0.8, 1, 0.7, 0.1], 4, 0.7)
  }
  form(0.15, 0.50, 0.150, 0.34, 0.20, 0.95, 1); form(0.345, 0.66, 0.065, 0.24, -0.35, 0.60, 5); form(0.61, 0.54, 0.105, 0.33, -0.28, 0.90, 9); form(0.79, 0.25, 0.070, 0.19, 0.60, 0.70, 13)
  // over the ribs a few short lines that follow them
  for (let i = 0; i < 5; i++) { const [x, y] = at(0.42 + i * 0.045, 0.50 + 0.02 * i); trace(ink, [x, y, x - d * b.w * 0.012, y + b.h * 0.11, x + d * b.w * 0.004, y + b.h * 0.22], nib(0.32, 0.70, 30 + i, part), [0.1, 1, 0.1], 4, 0.6) }
  // knee and hock: the bone lies close under the skin, light in front and a hollow behind it
  for (const [i, l] of legs.entries()) {
    const top = l.p.reduce((m, v, k) => (k & 1 ? Math.min(m, v) : m), 1e9), low = l.p.reduce((m, v, k) => (k & 1 ? Math.max(m, v) : m), -1e9), y = lerp(top, low, 0.63), q = spans(l.p, 0, y).at(-1); if (!q || q[1] - q[0] < 5 || q[1] - q[0] > (low - top) * 0.4) continue
    const [x0, x1] = q, w = x1 - x0, h = w * 0.62, m = (x0 + x1) / 2
    trace(ink, [x0 + w * 0.22, y - h, x0 + w * 0.10, y, x0 + w * 0.26, y + h], nib(0.42, 1.1, 50 + i, l.part), [0.2, 1, 0.2], 2, 0.4); trace(ink, [x1 - w * 0.22, y - h * 0.9, x1 - w * 0.10, y, x1 - w * 0.28, y + h * 0.95], nib(0.42, 1.1, 60 + i, l.part), [0.2, 1, 0.2], 2, 0.4)
    for (let k = 0; k < 4; k++) rule(ink, m + (k - 1.6) * w * 0.15, y + h * 0.95, m + (k - 1.6) * w * 0.15 - lx * w * 0.10, y + h * (1.5 + 0.2 * unit(seed, i, k)), nib(0.32, 0.9, 70 + i * 5 + k, l.part))
    // and the tendon behind the shank
    const y1 = lerp(top, low, 0.86), e = spans(l.p, 0, y1).at(-1); if (e) trace(ink, [d > 0 ? x0 + w * 0.36 : x1 - w * 0.36, y + h * 1.3, d > 0 ? e[0] + (e[1] - e[0]) * 0.36 : e[1] - (e[1] - e[0]) * 0.36, y1], nib(0.34, 0.85, 90 + i, l.part), [0.2, 1, 0.3], 4, 0.4)
  }
}
