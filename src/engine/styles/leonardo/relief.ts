/**
 * A sitter's form, kept as a small height map and lit here, so that the hatching knows where a cheek turns away
 * and what lies in the shadow of a nose. The engine inflates outlines, which is enough for an apple; a face needs
 * its features to stand up from the page.
 */
import type { Box } from '../../types.ts'
import { clamp, ease, hash, lerp, small } from './hand.ts'
import { GALL, type Ink } from './quill.ts'

/** A soft bump, 1 in the middle and 0 from q = 1 on; q is the squared distance in units of its reach. */
export const bump = (q: number) => (q >= 1 ? 0 : (1 - q) * (1 - q))
/** The same for something long and narrow: a ridge, a groove. */
export const swell = (x: number, y: number, rx: number, ry: number) => bump((x * x) / (rx * rx) + (y * y) / (ry * ry))

export class Relief {
  readonly box: Box
  readonly c: number
  readonly nx: number
  readonly ny: number
  /** height toward us in board units; below zero there is nothing */
  readonly z: Float32Array
  /** 0 in full light .. 1 in the deepest shade */
  readonly t: Float32Array

  constructor(box: Box, cell: number) {
    this.box = box; this.c = cell
    this.nx = Math.ceil(box.w / cell) + 1; this.ny = Math.ceil(box.h / cell) + 1
    this.z = new Float32Array(this.nx * this.ny).fill(-1)
    this.t = new Float32Array(this.nx * this.ny)
  }

  /** Put a form in; where two meet the nearer one stands in front. */
  form(b: Box, high: (x: number, y: number) => number) {
    const { box: o, c, nx, ny, z } = this
    const i0 = Math.max(0, Math.floor((b.x - o.x) / c)), i1 = Math.min(nx - 1, Math.ceil((b.x + b.w - o.x) / c)), j0 = Math.max(0, Math.floor((b.y - o.y) / c)), j1 = Math.min(ny - 1, Math.ceil((b.y + b.h - o.y) / c))
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const h = high(o.x + i * c, o.y + j * c), k = j * nx + i; if (h > z[k]!) z[k] = h }
  }

  /** Light from `key`: what faces it stays bare, what turns away darkens, noses and chins throw shadows, and the far edge gets a little light back. */
  light(key: readonly number[], o: { reach: number; cast?: number; from?: number; to?: number }) {
    const { nx, ny, z, t, c } = this, [lx, ly, lz] = key as [number, number, number], m = Math.hypot(lx, ly) || 1, dx = lx / m, dy = ly / m, rise = lz / m, from = o.from ?? 0.80, to = o.to ?? 0.05, cast = o.cast ?? 0.8
    const at = (i: number, j: number) => (i < 0 || j < 0 || i >= nx || j >= ny ? -1 : z[j * nx + i]!)
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const k = j * nx + i, h = z[k]!
      if (h < 0) { t[k] = 0; continue }
      // at the very edge the form falls away, which is what makes it look round
      const a = at(i - 1, j), b = at(i + 1, j), u = at(i, j - 1), v = at(i, j + 1)
      const gx = ((b < 0 ? h - c * 1.6 : b) - (a < 0 ? h - c * 1.6 : a)) / (2 * c), gy = ((v < 0 ? h - c * 1.6 : v) - (u < 0 ? h - c * 1.6 : u)) / (2 * c), n = 1 / Math.sqrt(gx * gx + gy * gy + 1)
      let s = 1 - ease(to, from, (-gx * lx - gy * ly + lz) * n)
      for (let q = 1.6, w = 0; q * c < o.reach && w < cast; q *= 1.45) {
        const X = i + dx * q, Y = j + dy * q, I = Math.floor(X), J = Math.floor(Y)
        if (I < 0 || J < 0 || I >= nx - 1 || J >= ny - 1) break
        const f = z[J * nx + I]! - (h + q * c * rise)
        if (f > 0) { w = Math.min(cast, f / (c * 1.2 + q * c * 0.10)); if (w > s) s = w }
      }
      // light thrown back from the shoulder and the page
      const slope = (gx * -lx + gy * -ly) * n
      t[k] = s * (1 - 0.34 * ease(0.62, 0.95, -slope))
    }
  }

  private read(m: Float32Array, x: number, y: number, none: number): number {
    const { box: o, c, nx, ny } = this, u = (x - o.x) / c, v = (y - o.y) / c, i = Math.floor(u), j = Math.floor(v)
    if (i < 0 || j < 0 || i >= nx - 1 || j >= ny - 1) return none
    const f = u - i, g = v - j, k = j * nx + i
    return (m[k]! * (1 - f) + m[k + 1]! * f) * (1 - g) + (m[k + nx]! * (1 - f) + m[k + nx + 1]! * f) * g
  }
  tone(x: number, y: number) { return this.read(this.t, x, y, 0) }
  high(x: number, y: number) { return this.read(this.z, x, y, -1) }
}

export interface Modelling {
  /** radians, y down */
  angle: number
  pitch: number
  /** half width of a middling line */
  w: number
  load: number
  mask: number
  seed: number
  color?: number
  /** how far lines climb over the form: board units aside per unit of height */
  bend: number
  /** a hand's reach */
  len: number
  /** tone that is left to the paper, and how strongly the rest counts */
  bare?: number
  gain?: number
  /** more or less tone here than the light alone would give */
  also?: (x: number, y: number) => number
  /** which end of a stroke the pen starts from: the dark one */
  light: readonly [number, number]
}

const pts = new Float32Array(6 * 256), tones = new Float32Array(256)

/** Hatching that follows a relief: parallel lines at an even pitch that climb over the form and carry its tone by their weight. */
export function model(ink: Ink, r: Relief, m: Modelling) {
  const c = Math.cos(m.angle), s = Math.sin(m.angle), { box: b } = r, bare = m.bare ?? 0.1, gain = m.gain ?? 1, step = Math.max(2.4, m.pitch * 0.9), color = m.color ?? GALL
  let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity
  for (const [x, y] of [[b.x, b.y], [b.x + b.w, b.y], [b.x, b.y + b.h], [b.x + b.w, b.y + b.h]] as const) { const u = x * c + y * s, v = y * c - x * s; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v) }
  const back = c * m.light[0] + s * m.light[1] < 0
  // a round form moves its lines aside, so the first and the last begin outside the box
  for (let k = Math.floor(v0 / m.pitch) - 24; k <= Math.ceil(v1 / m.pitch) + 24; k++) {
    const rnd = (n: number) => hash(k, m.seed, n) / 4294967296, v = (k + 0.26 * (rnd(1) - 0.5)) * m.pitch, slant = (rnd(2) - 0.5) * 0.03
    let n = 0, reach = m.len * (0.55 + 0.75 * rnd(3)), run = 0, skip = 0, q = 0
    const lay = () => {
      if (n > 2) {
        // the pen starts where it is dark and leaves the paper where it is light
        let a = 0, z = 0
        for (let i = 0; i < n; i++) { a = Math.max(a, tones[i]!); z += i < n / 2 ? tones[i]! : -tones[i]! }
        const L = (n - 1) * step, flip = Math.abs(z) < 0.02 * n ? back : z < 0
        for (let i = 0; i < n; i++) {
          const t = tones[i]!, e = i * step, near = flip ? L - e : e, far = L - near, o = i * 6
          pts[o + 4] = m.w * (0.42 + 0.78 * t) * Math.min(1, 0.5 + near / 5) * Math.min(1, 0.16 + far / (L * 0.34 + 4)); pts[o + 5] = m.load * lerp(0.55, 1.55, t)
        }
        // 0.12 marks a hatching line: with metal it is the finer one
        ink.line(pts, n, small(hash(k, q, m.seed)), color, m.mask, 0.12)
      }
      n = 0; run = 0; q++; reach = m.len * (0.55 + 0.75 * rnd(4 + q))
    }
    for (let u = u0 - (u0 % step); u <= u1; u += step) {
      const x0 = u * c - (v + slant * (u - u0) * 0.2) * s, y0 = u * s + (v + slant * (u - u0) * 0.2) * c, h0 = r.high(x0, y0), h1 = h0 > 0 ? h0 : 0
      // two steps find where the lifted line really runs
      let x = x0 - s * m.bend * h1, y = y0 + c * m.bend * h1
      const h2 = r.high(x, y)
      if (m.bend) { x = x0 - s * m.bend * Math.max(0, (h1 + Math.max(0, h2)) / 2); y = y0 + c * m.bend * Math.max(0, (h1 + Math.max(0, h2)) / 2) }
      const h = r.high(x, y)
      let t = h > 0 ? (r.tone(x, y) + (m.also ? m.also(x, y) : 0)) * gain : 0
      t = h > 0 ? t + (rnd(9) - 0.5) * 0.07 : 0
      if (skip > 0) { skip -= step; continue }
      if (t < (n ? bare * 0.62 : bare) || n > 250) { if (n) lay(); continue }
      const o = n * 6
      pts[o] = pts[o + 2] = x; pts[o + 1] = pts[o + 3] = y; tones[n] = clamp((t - bare * 0.5) / (1 - bare * 0.5)); n++
      run += step
      if (run > reach) { lay(); skip = 2 + 5 * rnd(20 + q) }
    }
    lay()
  }
}
