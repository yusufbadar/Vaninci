/** Single loaded touches, placed on the CPU and laid over the woven strokes: rings of light, stars, poppies, pupils. */
import { fromLab, hex, toLab, type Lab } from '../../color.ts'
import type { RGB } from '../../types.ts'
import { DAB_FLOATS } from './hand.ts'

/** where a dab may fall: anywhere, on air, water or land; painted air counts as air */
export const On = { any: 0, air: 1, water: 2, land: 3, sky: 4 } as const
export interface Dab { x: number; y: number; angle: number; bend?: number; len: number; wid: number; foot: readonly [number, number]; dry?: number; color: RGB; color2?: RGB; height?: number; soft?: number; spin?: [cx: number, cy: number, speed: number]; on?: number }

/** Three times what the fullest drawing we have asks for: a crowd of lights and marks stops growing here. */
export const MOST_DABS = 24_000

export class Dabs {
  private readonly out: number[] = []
  /** each light, touch and flower draws from its own sequence, so adding one never disturbs another */
  rnd: () => number
  constructor(rnd: () => number) { this.rnd = rnd }
  get full() { return this.out.length >= MOST_DABS * DAB_FLOATS }
  add(d: Dab) {
    if (this.full) return
    const c = d.color, e = d.color2 ?? c, r = this.rnd
    this.out.push(d.x, d.y, d.angle, d.bend ?? 0, d.len, d.wid, d.foot[0] + Math.floor(r() * d.foot[1] * 0.999), d.dry ?? 0.1, c[0], c[1], c[2], d.height ?? 1, e[0], e[1], e[2], d.soft ?? 0.2, d.spin?.[0] ?? d.x, d.spin?.[1] ?? d.y, d.spin?.[2] ?? 0, r(), d.on ?? On.any)
  }
  get length() { return this.out.length }
  since(at: number) { return this.out.slice(at) }
  arriving(at: number) { for (let i = at + DAB_FLOATS - 1; i < this.out.length; i += DAB_FLOATS) this.out[i] = this.out[i]! + 10 }
  get data() { const f = Float32Array.from(this.out); if (f.length % DAB_FLOATS) throw new Error('dab size'); return f }
}

const WARM = toLab(hex('#f4ecb8')), COOL = toLab(hex('#7fa3b4')), labs = new WeakMap<RGB, Lab>()
const labOf = (c: RGB) => { let l = labs.get(c); if (!l) labs.set(c, (l = toLab(c))); return l }
/** The same tube, a little lighter and warmer or darker and cooler. Called for every dab, so it goes through OKLab only once. */
export const jit = (c: RGB, r: () => number, l = 0.05, w = 0.02): RGB => {
  const v = (r() - 0.5) * 2, t = r() * w * 8, a = labOf(c), b = v > 0 ? WARM : COOL, L = Math.min(1, Math.max(0, a[0] + v * l))
  return fromLab([L + (b[0] - L) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t])
}
