/** Colour maths on the CPU. Mix, shade and compare paint in OKLab, never in RGB. */
import type { RGB } from './types.ts'

export type Lab = [number, number, number]

export const hex = (h: number | string): RGB => {
  const n = typeof h === 'number' ? h : parseInt(h.replace('#', ''), 16)
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]
}
export const toHex = (c: RGB): string => '#' + c.map((v) => Math.round(Math.min(1, Math.max(0, v)) * 255).toString(16).padStart(2, '0')).join('')

const lin = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
const gam = (c: number) => (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055)
const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v)

export function toLab(c: RGB): Lab {
  const r = lin(c[0]), g = lin(c[1]), b = lin(c[2])
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s]
}

export function fromLab(L: Lab): RGB {
  const l = (L[0] + 0.3963377774 * L[1] + 0.2158037573 * L[2]) ** 3
  const m = (L[0] - 0.1055613458 * L[1] - 0.0638541728 * L[2]) ** 3
  const s = (L[0] - 0.0894841775 * L[1] - 1.291485548 * L[2]) ** 3
  return [
    clamp01(gam(clamp01(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s))),
    clamp01(gam(clamp01(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s))),
    clamp01(gam(clamp01(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s))),
  ]
}

export const mix = (a: RGB, b: RGB, t: number): RGB => {
  const x = toLab(a), y = toLab(b)
  return fromLab([x[0] + (y[0] - x[0]) * t, x[1] + (y[1] - x[1]) * t, x[2] + (y[2] - x[2]) * t])
}
/** Lighten (+) or darken (-) by an amount of OKLab lightness; optionally scale chroma. */
export const shade = (c: RGB, dl: number, chroma = 1): RGB => {
  const l = toLab(c)
  return fromLab([clamp01(l[0] + dl), l[1] * chroma, l[2] * chroma])
}
export const lightness = (c: RGB) => toLab(c)[0]
export const chroma = (c: RGB) => { const l = toLab(c); return Math.hypot(l[1], l[2]) }
/** hue in degrees 0..360 */
export const hue = (c: RGB) => { const l = toLab(c); return ((Math.atan2(l[2], l[1]) * 180) / Math.PI + 360) % 360 }
export const lch = (L: number, C: number, h: number): RGB => fromLab([L, C * Math.cos((h * Math.PI) / 180), C * Math.sin((h * Math.PI) / 180)])
export const deltaE = (a: RGB, b: RGB) => { const x = toLab(a), y = toLab(b); return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]) }

/** Deterministic random stream: the same drawing always gives the same painting. */
export function rng(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
