/**
 * Hair by hair with the point of the brush, over the dark brown that `flesh.ts` lays under it: combed from the parting
 * like satin, and then ringlets as on Ginevra, each a few fine gold spirals that shine where they turn to the light, or
 * the long waves of the Mona Lisa, that he compared with running water.
 */
import { ROWS, type Sitting } from './flesh.ts'
import type { Glaze, Lab } from './glaze.ts'
import { clamp, lerp, unit } from './hand.ts'

const step = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t) }
const bump = (x: number, y: number, cx: number, cy: number, rx: number, ry: number) => Math.exp(-(((x - cx) / rx) ** 2) - ((y - cy) / ry) ** 2)

export function locks(z: Glaze, s: Sitting, lx: number, age: number) {
  const { H, side, seed } = s
  if (s.cut > 1.5 || H < 9) return
  const cs = Math.cos(s.rot), sn = Math.sin(s.rot), way = lx * side < 0 ? 1 : -1, shorn = s.cut > 0.5, u = (...k: number[]) => unit(seed, ...k), big = H > 52
  const put = (p: number[], a: number, v: number) => { const x = a * side * H, y = v * H; p.push(s.x + cs * x - sn * y, s.y + sn * x + cs * y) }
  const row = (t: Float32Array, k: number, v: number) => { const i = clamp((v + 1.1) * 10, 0, ROWS - 1.001), j = Math.floor(i); return lerp(t[j * 4 + k]!, t[j * 4 + 4 + k]!, i - j) }
  // the same outlines as in the shader
  const inner = (e: number, v: number) => row(s.b, e < 0 ? 0 : 1, v)
  const outer = (e: number, v: number) => { const d = (v + 0.42) / 0.6, cap = 0.7 * Math.sqrt(Math.max(1 - d * d, 0)), top = step(-0.45, -0.70, v); let o = row(s.a, e < 0 ? 2 : 3, v); if (shorn) o = lerp(o, Math.max(inner(e, v) + (e < 0 ? 0.05 : 0.10), o * 0.86), step(-0.5, 0.4, v)); return lerp(o, cap + (e < 0 ? -0.215 : 0.235), top) }
  const wide = (e: number, w: number, v: number) => { const o = outer(e, v), i = inner(e, v), w0 = clamp((-0.70 - v) / 0.32), crown = step(-0.52, -0.82, v); return lerp(i + w * (o - i), o * clamp((w - w0) / Math.max(1e-3, 1 - w0)) ** (1 / 1.7), crown) }
  const shine = (x: number, v: number) => bump(x * way, v, -0.20, -0.70, 0.27, 0.30) + 0.42 * bump(x * way, v, 0.38, -0.76, 0.32, 0.20)
  // colours: the brown itself, gold where it shines, and in the honey of an old varnish less of both
  const c = s.hair, rich = Math.hypot(c[1], c[2]) > 0.02, tone = (l: number, red = 0): Lab => { const b = clamp((l - 0.24) / 0.42), k = lerp(0.8, 1.30, b), pale = b * b * 0.35; return [l, c[1] * k * (1 - pale) + (rich ? red : 0), c[2] * k * (1 - pale * 0.4) + (rich ? red * 0.4 : 0)] }
  const fresh = age ? 1 : 0.70, hair = clamp(0.0042 * H, 0.22, 0.75), from = -0.1

  // combed from the parting, out and down
  const N = big ? 30 : H > 22 ? 9 : 5
  for (const e of [-1, 1]) for (let k = 0; k < N; k++) {
    const w = clamp((k + 0.2 + 0.6 * u(e, k)) / N, 0.03, 0.97), v0 = -0.70 - 0.32 * w, v1 = shorn ? lerp(-0.56, 0.02, w) + 0.30 * (u(e, k, 1) - 0.4) : from + 0.45 * (u(e, k, 1) - 0.5) + 0.35 * u(e, k, 5), p: number[] = [], veil: number[] = [], a = u(e, k, 2) * 0.3
    for (let j = 0; j <= 14; j++) { const t = lerp(a, 1, j / 14), v = lerp(v0, v1, t ** 1.8), x = e * wide(e, w, v); put(p, x + 0.006 * Math.sin(t * 9 + k), v); if (j % 2 === 0) veil.push((0.05 + 0.95 * clamp(shine(x, v))) * Math.sin(Math.PI * clamp(j / 14, 0.05, 0.96)) ** 0.5) }
    const bright = u(e, k, 3) ** 1.5
    z.line(p, hair * lerp(0.9, 1.5, u(e, k, 4)), [0.4, 1, 1, 0.4], tone(c[0] + lerp(0.10, 0.36, bright) * lerp(0.75, 1, fresh)), lerp(0.30, 0.62, bright) * fresh, veil, 0.7, -1, 6)
  }

  /** One ringlet: fine spirals round a dark heart. Every hair is gold, and nearly white where it runs over the lit shoulder. */
  const ringlet = (x: number, v: number, R: number, start: number, turn: number, gleam: number, id: number) => {
    const n = big ? 12 : H > 22 ? 5 : 3, at: number[] = [], top = way > 0 ? -2.0 : -1.14
    put(at, x, v); z.dab(at[0]!, at[1]!, R * H * 1.08, R * H * 1.0, 0, tone(c[0] * 0.60, 0.010), 0.85, 0.45)
    for (let k = 0; k < n; k++) {
      const q = (j: number) => u(id, k, j), f = (k + 0.6 * q(1)) / n, r0 = R * lerp(1.08, 0.34, f), sweep = lerp(3.6, 5.6, q(2)), a0 = start + (q(3) - 0.5) * 0.5, p: number[] = [], lit: number[] = [], all: number[] = []
      for (let j = 0; j <= 12; j++) {
        const t = j / 12, a = a0 + turn * sweep * t, r = r0 * (1 - 0.40 * t); put(p, x + Math.cos(a) * r, v + Math.sin(a) * r * 0.92)
        if (j % 2 === 0) { const on = clamp(Math.cos(a - top)), ends = Math.sin(Math.PI * clamp(t, 0.05, 0.95)) ** 0.5; lit.push(on ** 1.3 * ends); all.push(ends * (0.55 + 0.45 * on)) }
      }
      z.line(p, hair * 1.25, [0.5, 1, 1, 0.6, 0.2], tone(c[0] + (0.05 + 0.10 * q(8)) * gleam, 0.006), 0.80, all, 0.7, -1, 3)
      z.line(p, hair * lerp(0.9, 1.7, q(5)), [0.3, 1, 1, 0.5, 0.15], tone(c[0] + lerp(0.22, 0.50, q(6)) * gleam), lerp(0.60, 1, q(7)) * lerp(0.6, 1, gleam), lit, 0.5, -1, 3)
    }
  }
  if (s.man) {
    /* a shaven chin and brows */
    const at: number[] = [], lay = (x: number, v: number, rx: number, ry: number, col: Lab, a: number) => { at.length = 0; put(at, x, v); z.dab(at[0]!, at[1]!, rx * H, ry * H, s.rot, col, a, 1) }
    for (const [x, v] of [[-0.19, 0.70], [-0.10, 0.82], [0.02, 0.88], [0.15, 0.88], [0.28, 0.82], [0.40, 0.72], [0.50, 0.60]] as const) lay(x, v, 0.15, 0.12, tone(c[0] * 0.75), 0.13)
    lay(0.02, 0.505, 0.15, 0.040, tone(c[0] * 0.75), 0.12)
    for (const [x0, x1, y] of [[-0.36, -0.12, -0.135], [0.12, 0.46, -0.155]] as const) for (let k = 0; k < (big ? 9 : 3); k++) { const p: number[] = [], q = u(k, 5, x0 > 0 ? 1 : 2) * 0.05; put(p, x0 + q, y + 0.030 * q * 20 * 0.3 + 0.02); put(p, (x0 + x1) / 2, y - 0.030 + q * 0.5); put(p, x1 - q, y + 0.018); z.line(p, H * 0.012, [0.5, 1, 0.5], tone(c[0] * 0.70), big ? 0.34 : 0.55, [0.4, 1, 0.3], 1) }
    if (s.beard) {
      // a short beard, thick on the chin and open round the mouth
      const top = (x: number) => 0.735 - 0.30 * ((x - 0.06) / 0.42) ** 2, low = (x: number) => 1.15 - 0.62 * ((x - 0.14) / 0.46) ** 2
      for (let k = 0; k < 13; k++) { const x = lerp(-0.28, 0.54, k / 12), a = top(x), b = Math.max(a + 0.1, low(x)); lay(x, (a + b) / 2 + 0.03, 0.085, (b - a) * 0.52, tone(c[0] * 0.70, 0.006), 0.72) }
      for (const d of [-1, 1]) lay(0.015 + d * 0.085, 0.525, 0.10, 0.026, tone(c[0] * 0.70), 0.55)
      for (let k = 0, m = big ? 110 : H > 22 ? 46 : 20; k < m; k++) {
        const q = (j: number) => u(k, j + 130), x = lerp(-0.30, 0.56, (k + q(0)) / m), a = top(x) + 0.02 + 0.16 * q(1), b = Math.max(a + 0.10, low(x) * lerp(0.90, 1.05, q(2))), p: number[] = [], bend = (q(3) - 0.5) * 0.10
        put(p, x, a); put(p, lerp(x, 0.14, 0.10) + bend, lerp(a, b, 0.5)); put(p, lerp(x, 0.14, 0.26) + bend * 0.4, b)
        z.line(p, hair * lerp(1.0, 1.9, q(4)), [0.5, 1, 0.2], tone(c[0] + lerp(-0.06, 0.20, q(5) ** 2) * fresh, 0.004), lerp(0.45, 0.8, q(6)), [0.3, 1, 0.6], 0.7, -1, 3)
      }
    }
  }
  if (shorn) {
    const rows: [number, number, number, number, number][] = []
    for (const e of [-1, 1]) {
      const R0 = big ? 0.082 : 0.115, gap = R0 * 1.12
      // they begin at the temples and leave the back of the head smooth
      for (let v = -0.54, k = 0; v < s.end; v += gap, k++) {
        const i = inner(e, v), o = outer(e, v), n = Math.max(1, Math.round((o - i + 0.06) / (R0 * 1.30)))
        for (let m = 0; m < n; m++) { const q = (j: number) => u(e, k, m, j + 20), x = lerp(i + 0.015, o + 0.02, (m + 0.5 + 0.6 * (q(0) - 0.5)) / n); if ((v > s.end - 0.30 && q(5) < 0.35) || v < lerp(-0.56, -0.16, (m + 0.5) / n) + 0.12 * (q(6) - 0.5)) continue; rows.push([e * x, v + (q(1) - 0.5) * gap * 0.9 + (m % 2) * gap * 0.5, R0 * lerp(0.80, 1.30, q(2)), q(3), e * 100 + k * 7 + m]) }
      }
    }
    // the higher lock lies over the lower one
    rows.sort((a, b) => b[1] - a[1])
    if (s.man) {
      // the hair falls over the forehead as on the Musician
      const at: number[] = [], lay = (x: number, v: number, rx: number, ry: number, col: Lab, a: number) => { at.length = 0; put(at, x, v); z.dab(at[0]!, at[1]!, rx * H, ry * H, s.rot, col, a, 1) }
      for (let k = 0; k < 11; k++) { const x = lerp(-0.34, 0.60, k / 10), v = -0.86 + 0.26 * ((x - 0.12) / 0.5) ** 2 * 0.6; lay(x, v, 0.13, 0.17, tone(c[0] * 0.66, 0.008), 0.8) }
      const n = big ? 54 : H > 22 ? 24 : 12
      for (let k = 0; k < n; k++) {
        const q = (j: number) => u(k, j + 90), w = (k + q(0)) / n, x = lerp(-0.37, 0.64, w), v0 = -1.0 + 0.30 * Math.abs(w - 0.42), v1 = lerp(-0.62, -0.40, q(1)) + 0.10 * Math.abs(w - 0.45), bend = (q(2) - 0.4) * 0.16 * -way, p: number[] = [], bright = q(3)
        put(p, lerp(x, 0.12, 0.35), v0); put(p, x + bend * 0.2, lerp(v0, v1, 0.4)); put(p, x + bend, lerp(v0, v1, 0.8)); put(p, x + bend * 0.4 + 0.03, v1)
        z.line(p, hair * lerp(1.4, 2.6, q(4)), [0.6, 1, 0.9, 0.15], tone(c[0] + lerp(-0.08, 0.22, bright * bright) * fresh, 0.004), lerp(0.5, 0.85, q(5)), [0.3, 1, 1, 0.8], 0.8, -1, 4)
      }
    }
    for (const [x, v, R, r, id] of rows) ringlet(x, v, R, -Math.PI / 2 + (r - 0.5) * 1.2 - Math.sign(x) * 0.9, (x < 0 ? 1 : -1) * (r < 0.75 ? 1 : -1), (x * way > 0 ? 0.68 : 1) * lerp(0.6, 1, fresh), id)
    return
  }
  // single hairs stand off from the outline, so that no edge is closed
  for (const e of [-1, 1]) for (let k = 0, m = big ? 22 : H > 22 ? 7 : 0; k < m; k++) {
    const q = (j: number) => u(e, k, j + 160), v0 = lerp(-0.86, 0.75, (k + q(0)) / m), v1 = Math.min(s.end + 0.12, v0 + lerp(0.25, 0.75, q(1))), off = lerp(0.006, 0.050, q(2) ** 2) + 0.004, p: number[] = []
    for (let j = 0; j <= 8; j++) { const t = j / 8, v = lerp(v0, v1, t); put(p, e * (outer(e, v) - 0.012 + off * Math.sin(Math.PI * Math.min(1, t * 1.15)) + 0.008 * Math.sin(v * 13 + k)), v) }
    z.line(p, hair * lerp(0.7, 1.1, q(3)), [0.3, 1, 0.9, 0.3], tone(c[0] + 0.12 * q(4), 0.006), lerp(0.25, 0.55, q(5)), [0.2, 1, 0.9, 0.1], 0.7, -1, 5)
  }
  // toward the ends the hair falls into loose curls
  if (s.end > 0.9) for (const e of [-1, 1]) for (let k = 0, m = big ? 8 : H > 22 ? 4 : 2; k < m; k++) {
    const q = (j: number) => u(e, k, j + 190), at = (k + 0.3 + 0.4 * q(0)) / m, v0 = lerp(0.15, 0.62, q(1)), v1 = s.end + lerp(-0.18, 0.16, q(2)), amp = lerp(0.022, 0.052, q(3)), ph = q(4) * 6.3, turns = lerp(8.5, 12.5, q(5)), n = big ? 9 : 4
    for (let h = 0; h < n; h++) {
      const g = n > 1 ? (h / (n - 1)) * 2 - 1 : 0, p: number[] = [], veil: number[] = []
      for (let j = 0; j <= 20; j++) { const t = j / 20, v = lerp(v0, v1, t), y = v * turns + ph + 0.5 * g, i = inner(e, v), o = outer(e, v), grow = step(0, 0.45, t); put(p, e * (lerp(i, o + 0.03, at) + amp * grow * Math.sin(y) + g * 0.030 * (1 - 0.6 * t) * (0.45 + 0.55 * Math.abs(Math.cos(y)))), v); if (j % 2 === 0) veil.push((0.18 + 0.82 * clamp(Math.cos(y + 0.5 * way * e)) ** 1.4) * Math.sin(Math.PI * clamp(t, 0.06, 0.95)) ** 0.5) }
      const lit = 1 - Math.abs(g + 0.25 * way) * 0.8, dim = e * way > 0 ? 0.55 : 1
      z.line(p, hair * lerp(0.9, 1.5, u(e, k, h, 6)), [0.4, 1, 1, 0.7, 0.2], tone(c[0] + lerp(-0.02, 0.26, clamp(lit)) * dim * lerp(0.75, 1, fresh), age ? 0.006 : 0.020), lerp(0.35, 0.72, clamp(lit)) * lerp(0.75, 1, dim), veil, 0.7, -1, 4)
    }
  }
  // long hair: threads that wander together from side to side, red-brown, bright on the crest of a wave
  const M = big ? 26 : H > 22 ? 9 : 5
  for (const e of [-1, 1]) for (let k = 0; k < M; k++) {
    const q = (j: number) => u(e, k, j + 60), w = (k + 0.2 + 0.6 * q(0)) / M, lock = Math.floor(w * 5), v0 = -0.05 + 0.6 * q(1), v1 = Math.min(s.end + 0.1, v0 + 0.7 + 1.1 * q(2)), p: number[] = [], veil: number[] = [], ph = u(e, lock, 7) * 6 + w * 3
    for (let j = 0; j <= 18; j++) { const t = j / 18, v = lerp(v0, v1, t), i = inner(e, v), o = outer(e, v), swing = 0.050 * step(-0.1, 0.8, v) + 0.030 * step(0.8, 1.7, v), y = v * 8.6 + ph; put(p, e * (i + (w + (swing * Math.sin(y) + swing * 0.3 * Math.sin(y * 2.3 + 1)) / Math.max(0.12, o - i)) * (o - i)), v); if (j % 2 === 0) veil.push((0.10 + 0.90 * clamp(Math.cos(y + 0.6)) ** 1.6) * Math.sin(Math.PI * clamp(t, 0.04, 0.96)) ** 0.5) }
    const near = e * way > 0 ? 0.55 : 1, bright = q(3)
    z.line(p, hair * lerp(0.9, 1.6, q(4)), [0.3, 1, 0.8, 1, 0.3], tone(c[0] + lerp(0.03, 0.24, bright * bright) * near * lerp(0.75, 1, fresh), age ? 0.006 : 0.026), lerp(0.35, 0.75, q(5)) * near, veil, 0.7, -1, 5)
  }
}
