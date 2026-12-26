/**
 * The long hands of the Blue Period. Palm and fingers are one shape: a finger is an eighth of the hand wide where it
 * leaves the knuckles and a tenth at its tip (measured on the canvas of 1903), two or three of them lie side by side,
 * and all give way joint by joint. Lines part them, light lies along their backs.
 */
import { Material } from '../../types.ts'
import { type Poly, along, between, chance, curve, flipped, key, lerp, turned } from './geom.ts'
import type { Dusk } from './evening.ts'
import { mix } from './stage.ts'
import type { Flesh } from './visage.ts'

/** Where along a finger its side is looked up; close together toward the round tip. */
const STEPS = [0, 0.12, 0.24, 0.36, 0.47, 0.57, 0.67, 0.76, 0.84, 0.9, 0.95, 0.985, 1]
/** How wide a finger is there: a knob at each joint, thinner between them. */
const girth = (t: number) => (1 - 0.22 * t) * (1 + 0.07 * Math.exp(-(((t - 0.44) / 0.07) ** 2)) + 0.06 * Math.exp(-(((t - 0.74) / 0.06) ** 2))) * (t > 0.88 ? Math.sqrt(Math.max(0, 1 - ((t - 0.88) / 0.125) ** 2)) : 1)

/** (x, y) the wrist, `a` where the arm points, `j` the side the thumb is on, L from wrist to fingertip. */
export function hand(s: Dusk, k: number, x: number, y: number, L: number, a: number, j: number, F: Flesh, w: number) {
  // how far it hangs: an arm held out lets it fall, one that points up or down does not
  const fall = Math.cos(a) * between(k, 60, 0.35, 0.75), aim = a + fall * 0.5, g = Math.abs(fall) > 0.15 ? Math.sign(fall) : chance(k, 61) < 0.5 ? j : -j, V = s.volume(), small = L < 42
  /** t along the hand, n across it toward the thumb */
  const Q = (t: number, n: number): [number, number] => { const [qx, qy] = turned([t * L, n * L * j], 0, 0, aim); return [x + qx!, y + qy!] }, C = (p: number[], closed = true, per = 5): Poly => { const q: Poly = []; for (let i = 0; i < p.length; i += 2) q.push(...Q(p[i]!, p[i + 1]!)); return curve(q, closed, per) }
  const skin = { mat: Material.skin, part: V, bulge: 0.55, detail: 0.8, flow: { mode: 'angle' as const, at: [aim] as [number], force: 0.8 } }, lit = Math.sin(aim) * j * 0.5 - Math.cos(aim) * j > 0 ? -1 : 1
  const back = turned([-0.5 * L, 0], 0, 0, a), cuff = turned([0, 0.082 * L], 0, 0, a)
  s.fill(curve([x + back[0]! - cuff[0]!, y + back[1]! - cuff[1]!, ...Q(0.03, -0.10 * j), ...Q(0.03, 0.10 * j), x + back[0]! + cuff[0]!, y + back[1]! + cuff[1]!], true, 3), F.base, { ...skin, to: F.half, grad: [...Q(0, -0.12 * lit), ...Q(0, 0.14 * lit)] })

  /* fingers, little one first: which of them keep together is this hand's own */
  const open = between(k, 64, 0.5, 1.15), pose = Math.floor(chance(k, 65) * 3), fan = ([[-0.20, -0.02, 0.0, 0.16], [-0.05, -0.02, 0.0, 0.20], [-0.22, -0.10, 0.02, 0.04]] as const)[pose]!, first = between(k, 62, 0.08, 0.3), then = between(k, 63, 0.16, 0.38)
  const sides: { l: Poly; r: Poly; mid: Poly; W: number }[] = []
  const finger = (t0: number, n0: number, W: number, len: number, dir: number, bend: readonly [number, number, number]) => {
    const [fx, fy] = Q(t0, n0), bones: Poly = [fx, fy]
    let px = fx, py = fy, at = aim + dir * j
    for (const [i, part] of [0.44, 0.31, 0.25].entries()) { at += bend[i]!; px += Math.cos(at) * len * part * L; py += Math.sin(at) * len * part * L; bones.push(px, py) }
    const line = curve(bones, false, 6), l: Poly = [], r: Poly = [], mid: Poly = []
    for (const t of STEPS) { const [cx, cy, c] = along(line, t), h = W * L * 0.5 * girth(t); l.push(cx - Math.sin(c) * -h, cy + Math.cos(c) * -h); r.push(cx - Math.sin(c) * h, cy + Math.cos(c) * h); mid.push(cx, cy) }
    sides.push({ l, r, mid, W: W * L })
  }
  for (const [i, [n, len]] of ([[-0.158, 0.40], [-0.054, 0.51], [0.052, 0.545], [0.155, 0.475]] as const).entries()) { const own = between(k, 70 + i, -0.03, 0.03), much = 1.18 - 0.12 * i; finger(0.40 - Math.abs(i - 1.8) * 0.02, n, [0.108, 0.120, 0.125, 0.122][i]!, len + 0.05, fan[i]! * open + own, [g * first * much, g * then * much, g * 0.6 * then * much]) }
  finger(0.13, 0.10, 0.135, 0.45, 0.62, [-0.16 * j, -0.22 * j, -0.1 * j])

  const palm = C([-0.04, -0.088, 0.12, -0.135, 0.34, -0.205, 0.46, -0.200, 0.50, -0.06, 0.505, 0.06, 0.465, 0.205, 0.36, 0.225, 0.20, 0.205, 0.08, 0.135, -0.04, 0.088])
  if (small) {
    // from afar: one shape with two cuts in it
    for (const f of sides) s.fill([...f.l, ...flipped(f.r)], F.light, skin)
    s.fill(palm, F.light, { ...skin, to: F.base, grad: [...Q(0.3, -0.18 * lit), ...Q(0.3, 0.2 * lit)] })
    for (const f of [sides[0]!, sides[2]!, sides[4]!]) s.edge(f.r.slice(6), w * 0.8, { key: key(k, 20), alpha: 0.8, taper: 0.5 })
    s.edge(sides[3]!.l.slice(4), w * 0.8, { key: key(k, 21), alpha: 0.8, taper: 0.5 }); s.edge([...C([0, -0.112, 0.14, -0.150, 0.34, -0.205], false), ...sides[0]!.l.slice(4)], w * 0.8, { key: key(k, 22), alpha: 0.8 })
    return
  }
  // (a finger that lies further back has less light)
  for (const [i, f] of sides.entries()) { const c = mix(F.base, F.light, i === 4 ? 0.9 : 0.45 + 0.4 * chance(k, 50 + i)); s.fill([...f.l, ...flipped(f.r)], c, { ...skin, to: mix(c, F.half, 0.55), grad: [f.mid[0]!, f.mid[1]!, f.mid[f.mid.length - 2]!, f.mid[f.mid.length - 1]!] }) }
  s.fill(palm, F.light, { ...skin, to: F.base, grad: [...Q(0.3, -0.18 * lit), ...Q(0.3, 0.22 * lit)] })
  // blue in the valley between thumb and hand and toward the wrist
  s.fill(C([0.16, 0.20, 0.30, 0.15, 0.46, 0.17, 0.44, 0.10, 0.28, 0.07, 0.12, 0.13]), F.half, { ...skin, detail: 0.6 })
  for (const [i, f] of sides.entries()) {
    const n = f.l.length, dark = lit > 0 ? f.l : f.r, pale = lit > 0 ? f.r : f.l, shift = (p: Poly, u: number): Poly => p.map((v, q) => lerp(v, f.mid[q]!, u))
    s.line(shift(dark, 0.42).slice(4, n - 4), f.W * 0.34, F.half, { key: key(k, 80 + i), taper: 0.5, dry: 0.2, alpha: 0.6 }); s.line(shift(pale, 0.5).slice(i === 4 ? 4 : 2, n - 5 & ~1), f.W * 0.32, mix(F.light, F.hi, 0.8), { key: key(k, 85 + i), taper: 0.7, swell: 0.3, dry: 0.3, alpha: 0.75 })
  }
  // sinews from the wrist to the knuckles
  for (const i of [1, 2, 3]) { const f = sides[i]!; s.line(curve([...Q(0.10, 0.02 * (i - 2)), ...Q(0.28, 0.07 * (i - 2) - 0.0), f.mid[0]!, f.mid[1]!]), L * 0.022, i === 2 ? F.hi : F.half, { key: key(k, 90 + i), alpha: 0.4, dry: 0.4, taper: 0.8 }) }
  // the outline goes round every finger, and begins where one parts from the next (no blue haze between them, or they would drown in it)
  const cut = (p: Poly, n: number, alpha = 0.9) => s.line(p, w * 1.1, s.deep, { key: key(k, n), alpha, taper: 0.35, swell: 0.7, dry: 0.2 })
  for (const [i, f] of sides.entries()) { const from = i === 4 ? 4 : i ? 6 : 4; cut([...f.l.slice(from), ...flipped(f.r).slice(2, f.r.length - (i === 4 ? 6 : i === 3 ? 4 : 6))], 10 + i) }
  s.edge([...C([-0.03, -0.092, 0.12, -0.137, 0.30, -0.195], false), ...sides[0]!.l.slice(2, 6)], w, { key: key(k, 21), alpha: 0.85, taper: 0.3 }); s.edge(C([-0.03, 0.092, 0.07, 0.13, 0.16, 0.18], false), w, { key: key(k, 22), alpha: 0.85, taper: 0.3 })
}
