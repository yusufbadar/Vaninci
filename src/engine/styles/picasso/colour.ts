/**
 * The shared colour maths, with a memory. Every stroke asks the same few thousand questions about the same paints, and each
 * answer costs six roots or powers. An answer is only given again to exactly the same question, so the numbers are the same bit
 * for bit. What comes back is shared by everybody who asked: mix a new colour, never write into one.
 */
import type { RGB } from '../../types.ts'
import * as sum from '../../color.ts'
import type { Lab } from '../../color.ts'

/** answers that are kept, a power of two; a newer one takes the place of an older one */
const MANY = 8192
/** A function of three numbers that remembers what it said. */
function known(f: (v: [number, number, number]) => [number, number, number]) {
  const asked = new Float64Array(MANY * 3).fill(NaN), said: [number, number, number][] = new Array(MANY)
  return (v: [number, number, number]): [number, number, number] => {
    const a = v[0], b = v[1], c = v[2]
    let i = (a * 0x3d4d51cb + b * 0x1b873593 + c * 0x2545f491) | 0
    i = (Math.imul(i ^ (i >>> 15), 0x85ebca6b) >>> 19) * 3
    if (asked[i] === a && asked[i + 1] === b && asked[i + 2] === c) return said[i / 3]!
    asked[i] = a; asked[i + 1] = b; asked[i + 2] = c
    return (said[i / 3] = f(v))
  }
}
export const toLab: (c: RGB) => Lab = known(sum.toLab)
export const fromLab: (l: Lab) => RGB = known(sum.fromLab)

const names = new Map<string, RGB>()
/** A colour by its name in the source, `#rrggbb`. */
export const hex = (name: string): RGB => { let c = names.get(name); if (!c) names.set(name, (c = sum.hex(name))); return c }

// the rest as in color.ts, on top of these
const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v)
export const mix = (a: RGB, b: RGB, t: number): RGB => { const x = toLab(a), y = toLab(b); return fromLab([x[0] + (y[0] - x[0]) * t, x[1] + (y[1] - x[1]) * t, x[2] + (y[2] - x[2]) * t]) }
export const shade = (c: RGB, dl: number, chroma = 1): RGB => { const l = toLab(c); return fromLab([clamp01(l[0] + dl), l[1] * chroma, l[2] * chroma]) }
export const lightness = (c: RGB): number => toLab(c)[0]
export const chroma = (c: RGB): number => { const l = toLab(c); return Math.hypot(l[1], l[2]) }
export const hue = (c: RGB): number => { const l = toLab(c); return ((Math.atan2(l[2], l[1]) * 180) / Math.PI + 360) % 360 }
