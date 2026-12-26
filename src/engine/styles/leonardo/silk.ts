/**
 * What goes with writing in oil. The letters stand in the country like things; a line drawn under them is a silk ribbon
 * laid on the grass, or a banderole where there is only air. Letters beside a heart that hangs in the window hang there
 * as well, cut from pear wood, each on its own thread.
 */
import type { Role } from '../../style.ts'
import type { CleanStroke, Path } from '../../types.ts'
import { blend, type Glaze, type Lab } from './glaze.ts'
import { drift, hash, lerp, rounded, runs, unit } from './hand.ts'
import { bandsOf, bodyOf } from './words.ts'

export const carved = (t: CleanStroke, W: number): Path[] => bandsOf(t, W).map(bodyOf)
export const PEAR: Lab = [0.70, 0.020, 0.066]
/** Madder, for a ribbon nobody chose a colour for. */
export const MADDER: Lab = [0.40, 0.115, 0.050]

/**
 * A ribbon twists as it lies: long stretches show its face, short ones its back, and between them it is narrow. `lying`:
 * there is ground under it, and it throws a shadow there.
 */
export function silk(z: Glaze, t: CleanStroke, half: number, c: Lab, key: number, lying: boolean, C: (r: Role) => Lab) {
  const legs = runs(t.pts, false).map(rounded).filter((r) => r.L > half * 2), seed = hash(t.pts[0]! / 9, t.pts[1]! / 9, 31), side = key > 0 ? -1 : 1, OPEN = 300, dark = C('shadow'), face = blend(c, dark, 0.10), back = blend(c, dark, 0.50), lit = blend([Math.min(0.90, c[0] + 0.20), c[1] * 0.78, c[2] * 0.78], C('sunGlow'), 0.22), deep = blend(c, dark, 0.78)
  /** stretches between two twists, with the way across at every place */
  const all: { p: number[]; n: number[]; front: boolean; open: [boolean, boolean] }[] = []
  let front = true
  legs.forEach((r, i) => {
    const L = r.L, cuts = [0]
    for (let k = 0, f = front; cuts.at(-1)! < L; k++, f = !f) cuts.push(cuts.at(-1)! + half * (f ? lerp(9, 17, unit(seed, i, k)) : lerp(3.4, 6, unit(seed, i, k))))
    // the last stretch may not be a scrap
    cuts.pop(); if (L - cuts.at(-1)! < half * 4 && cuts.length > 1) cuts.pop(); cuts.push(L)
    for (let k = 0; k + 1 < cuts.length; k++, front = !front) {
      const a = cuts[k]! - (k ? half * 0.5 : 0), b = cuts[k + 1]! + (k + 2 < cuts.length ? half * 0.5 : 0), m = Math.max(4, Math.ceil((b - a) / 7)), p: number[] = [], n: number[] = []
      for (let j = 0; j <= m; j++) { const at = lerp(a, b, j / m); r.at(at); const wave = (drift(at / (half * 7), seed + i) - 0.5) * half * 1.5; p.push(r.px - r.ty * wave, r.py + r.tx * wave); n.push(-r.ty, r.tx) }
      all.push({ p, n, front, open: [i === 0 && k === 0, i === legs.length - 1 && k + 2 === cuts.length] })
    }
  })
  const breadth = (open: readonly [boolean, boolean]) => Array.from({ length: 13 }, (_, j) => { const u = j / 12; return 0.20 + 0.80 * Math.min(open[0] ? 1 : Math.sin(Math.min(0.5, u * 1.5) * Math.PI) ** 0.7, open[1] ? 1 : Math.sin(Math.min(0.5, (1 - u) * 1.5) * Math.PI) ** 0.7) })
  if (lying) for (const { p } of all) { z.line(p.map((v, k) => v + (k % 2 ? half * 1.0 : side * half * 0.9)), half * 1.7, [1, 1], dark, 0.40, [0.7, 1, 1, 0.7], 1, OPEN); z.line(p.map((v, k) => v + (k % 2 ? half * 0.8 : side * half * 0.3)), half * 0.95, [1, 1], dark, 0.60, [0.9, 1, 1, 0.9], 0.7, OPEN) }
  // the backs lie under the faces
  for (const f of [false, true]) for (const q of all) if (q.front === f) {
    const { p, n, open } = q, w = breadth(open), down = n[1]! >= 0 ? 1 : -1, off = (d: number) => p.map((v, k) => { const j = k >> 1, u = (j / (p.length / 2 - 1)) * 12, a = Math.min(11, u | 0); return v + n[k]! * d * down * half * lerp(w[a]!, w[a + 1]!, u - a) }), main = f ? face : back
    z.line(p, half, w, main, 0.98, [1, 1], 0.12, OPEN, 3)
    for (const e of [0, 1] as const) if (open[e]) { const k = e ? p.length - 2 : 0, o = e ? 1 : -1, tx = n[k + 1]! * o, ty = -n[k]! * o; for (const g of [-1, 1]) z.line([p[k]! - tx * 2 + n[k]! * g * half * 0.5, p[k + 1]! - ty * 2 + n[k + 1]! * g * half * 0.5, p[k]! + tx * half * 1.1 + n[k]! * g * half * 0.62, p[k + 1]! + ty * half * 1.1 + n[k + 1]! * g * half * 0.62, p[k]! + tx * half * 2.3 + n[k]! * g * half * 0.98, p[k + 1]! + ty * half * 2.3 + n[k + 1]! * g * half * 0.98], half * 0.52, [1, 0.66, 0.05], g * down > 0 ? blend(main, deep, 0.35) : main, 0.98, [1, 1], 0.12, OPEN, 2) }
    if (f) {
      // the sheen lies along the middle where the face turns up, and the lower edge goes under
      z.line(off(0.55), half * 0.55, w, deep, 0.55, [0.8, 0.5, 0.8], 1, OPEN, 3)
      z.line(off(-0.28), half * 0.62, w, lit, 0.80, [0, 0.25, 0.9, 1, 0.55, 0.15, 0], 1, OPEN, 3)
      z.line(off(-0.88), half * 0.11, [1, 1], lit, 0.85, [0.3, 1, 0.8, 1, 0.3], 0.6, OPEN, 3)
    } else z.line(off(-0.5), half * 0.42, w, blend(back, lit, 0.35), 0.5, [0, 1, 0], 1, OPEN, 3)
    // toward a twist it turns away from the light
    for (const e of [0, 1] as const) if (!open[e]) { const k = e ? p.length - 2 : 0, o = e ? -1 : 1, tx = n[k + 1]! * o, ty = -n[k]! * o; z.dab(p[k]! + tx * half * 1.2, p[k + 1]! + ty * half * 1.2, half * 1.5, half * 0.62, Math.atan2(ty, tx), deep, f ? 0.62 : 0.5, 1, OPEN) }
  }
}
