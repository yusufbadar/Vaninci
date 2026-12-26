/**
 * The star on a fir. The strokes of his skies are longer than its points and would leave a spider of it, so it is laid on at the
 * end like one of his flowers: two loaded strokes to every point, meeting at the tip, pale toward the light and ochre away from
 * it, and round it a few dashes with air between them, as round all his lights. With the pen: its outline, and ticks.
 */
import { hex, mix } from '../../color.ts'
import type { Path, RGB } from '../../types.ts'
import { jit, type Dabs } from './dabs.ts'
import { Foot } from './hand.ts'

const INK = hex('#3d3120'), PALE = hex('#fcee9f'), LEMON = hex('#fadc45'), OCHRE = hex('#c8761f'), RIM = hex('#8a4f1c')
const apart = (a: number, b: number) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)))

/** `p`: the outline it has from the builder, round (`x`, `y`); `sun`: where the light comes from. */
export function starOnTop(d: Dabs, p: Path, [x, y]: readonly number[], gold: RGB, night: number, pen: boolean, sun: readonly number[]) {
  const r = d.rnd, all = Array.from({ length: p.length / 2 }, (_, i) => ({ a: Math.atan2(p[i * 2 + 1]! - y!, p[i * 2]! - x!), q: Math.hypot(p[i * 2]! - x!, p[i * 2 + 1]! - y!), i }))
  const R = all.reduce((m, v) => Math.max(m, v.q), 0), own = all.filter((v) => v.q > R * 0.6 && all.every((o) => o === v || apart(o.a, v.a) > 0.6 || o.q < v.q || (o.q === v.q && o.i > v.i)))
  // the points the visitor gave it, or five if there is no telling
  const tips = own.length > 2 && own.length < 9 && all.some((v) => v.q < R * 0.7) ? own : Array.from({ length: 5 }, (_, k) => ({ a: k * 1.2566 - 1.5708, q: R })), half = Math.PI / tips.length
  const sides = tips.flatMap(({ a, q }) => [-1, 1].map((e) => ({ a, q, e, lit: Math.cos(a + e * 1.5708) * sun[0]! + Math.sin(a + e * 1.5708) * sun[1]! })))
  const lay = (e: number, a: number, q: number, by: number) => { const v = q * 0.44, x0 = x! + Math.cos(a + e * half) * v, y0 = y! + Math.sin(a + e * half) * v, x1 = x! + Math.cos(a) * q, y1 = y! + Math.sin(a) * q, w = Math.atan2(y1 - y0, x1 - x0), k = -e * by; return { x: (x0 + x1) / 2 - Math.sin(w) * k, y: (y0 + y1) / 2 + Math.cos(w) * k, angle: w, len: Math.hypot(x1 - x0, y1 - y0) } }
  if (pen) {
    for (const { a, q, e, lit } of sides) { const s = lay(e, a, q, 0); d.add({ ...s, len: s.len * 1.1, bend: (r() - 0.5) * 0.16, wid: lit < 0 ? 3.6 : 2.7, foot: Foot.pen, color: INK, height: 0, soft: 0.16 }) }
    for (const { a, q, e, lit } of sides) if (lit < 0) d.add({ ...lay(e, a, q * 0.8, q * 0.1), wid: 1.8, foot: Foot.pen, color: INK, height: 0, soft: 0.16, dry: 0.2 })
  } else {
    // from the middle out along each point, side by side at the root and together at the tip
    const arm = (a: number, q: number, from: number, to: number, side: number): { x: number; y: number; angle: number; len: number } => { const c = Math.cos(a), n = Math.sin(a), x0 = c * from - n * side, y0 = n * from + c * side, x1 = c * to - n * side * 0.1, y1 = n * to + c * side * 0.1; return { x: x! + ((x0 + x1) / 2) * q, y: y! + ((y0 + y1) / 2) * q, angle: Math.atan2(y1 - y0, x1 - x0), len: Math.hypot(x1 - x0, y1 - y0) * q } }
    for (const { a, q, e, lit } of sides.sort((u, v) => u.lit - v.lit)) {
      const c = lit > 0 ? mix(gold, LEMON, 0.45 + 0.4 * lit) : mix(gold, OCHRE, -0.55 * lit)
      d.add({ ...arm(a, q, 0, 1.06, e * 0.17), bend: (r() - 0.5) * 0.12, wid: q * 0.30, foot: Foot.butter, color: jit(c, r, 0.04), color2: jit(mix(c, lit > 0 ? PALE : OCHRE, 0.4), r, 0.04), height: 1.5, dry: 0.02, soft: 0.17 })
    }
    for (const { a, q } of tips) d.add({ ...arm(a, q, 0.3, 1.22, 0), wid: q * 0.14, foot: Foot.bristle, color: jit(mix(LEMON, PALE, 0.4), r, 0.05), height: 1.6, dry: 0.05, soft: 0.2 })
    for (const { a, q, e, lit } of sides) if (lit < -0.3) d.add({ ...lay(e, a, q * 1.06, -q * 0.04), wid: Math.max(1.8, q * 0.06), foot: Foot.line, color: RIM, height: 0.8, dry: 0.2, soft: 0.22 })
    d.add({ x: x! + sun[0]! * R * 0.05, y: y! + sun[1]! * R * 0.05, angle: r() * 3, len: R * 0.42, wid: R * 0.34, foot: Foot.dab, color: jit(mix(gold, PALE, 0.5), r, 0.03), color2: PALE, height: 1.6 })
  }
  // it shines: not down into the tree, and at night further
  for (let ring = 0; ring < (night > 0.5 ? 3 : 2); ring++) for (let k = 0, n = 13 + 4 * ring; k < n; k++) {
    const a = ((k + 0.5 * (ring & 1) + 0.5 * (r() - 0.5)) / n) * 6.2832, q = R * (1.42 + 0.42 * ring + 0.1 * r()), L = R * (0.3 - 0.04 * ring) * (0.8 + 0.4 * r())
    if (Math.sin(a) > 0.45 || r() < 0.1 + 0.16 * ring) continue
    d.add({ x: x! + Math.cos(a) * q, y: y! + Math.sin(a) * q, angle: a + 0.2 * (r() - 0.5), len: L, wid: pen ? 2.2 : Math.max(2.6, R * 0.1), foot: pen ? Foot.pen : Foot.bristle, color: pen ? INK : jit(mix(gold, PALE, 0.35 + 0.3 * r()), r, 0.05), height: pen ? 0 : 1.2, dry: 0.1, soft: 0.2 })
  }
}
