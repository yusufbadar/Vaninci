/**
 * Two hands reaching for each other: what stands on the board before anybody has drawn. Everybody knows the gesture;
 * the hands are ours, built as solids like the heads: bones of changing thickness that melt into one another, then
 * the tendons, veins and creases of the skin. Every finger melts into the palm but never into its neighbour.
 * Board units, z toward us. The same bones give the outlines for brush and chalk.
 */
import type { Gfx, Target } from '../../gl.ts'
import { HEAD } from '../../glsl/common.ts'
import { curve } from '../../shapes.ts'
import { mix, shade } from '../../color.ts'
import { type Clay, type P, Material, clamp, lerp } from './clay.ts'

type V = readonly [number, number, number]
/** from, to, the two radii, how softly it melts into the clay thrown before it */
type Bone = readonly [V, V, number, number, number]
/** something on the skin: half width and height (creases go down), either along a line from one point to another, or with a radius a ring round a joint: its middle, the way of the limb, the side it lies on */
type Mark = readonly [V, V, number, number, V?, number?]
interface Nail { c: V; /** along the finger */ t: V; /** away from the flesh */ n: V; long: number; wide: number }
interface Arm { /** palm and forearm, then the fingers from the far one to the near one, last the thumb */ parts: Bone[][]; /** a sleeve pushed back over it */ cloth: Bone[]; marks: Mark[]; nails: Nail[]; box: readonly [number, number, number, number]; way: 1 | -1 }

const plus = (a: V, b: V, k = 1): V => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], between = (a: V, b: V, t: number): V => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]
const one = (a: V): V => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l] }
const cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]

/** Three phalanges from the knuckle `m`: lengths, how far each is bent below the level (degrees), radii at the four joints. Thin in the shaft, thick at the joints, padded on the inside. */
function finger(arm: Arm, m: V, len: V, bend: V, r: readonly [number, number, number, number], lean = 0): Bone[] {
  const { way } = arm, at: V[] = [m], dir: V[] = [], pad: V[] = []
  for (let i = 0; i < 3; i++) { const a = (bend[i]! * Math.PI) / 180, d: V = one([way * Math.cos(a), Math.sin(a), lean]); dir.push(d); pad.push([-way * Math.sin(a), Math.cos(a), 0]); at.push(plus(at[i]!, d, len[i]!)) }
  const [A, B, C, D] = at as [V, V, V, V], z: V = [0, 0, 1]
  // creases on the inside of the joints, wrinkles over the knuckles
  for (const [J, i, R] of [[B, 0, r[1]], [C, 1, r[2]]] as const) {
    const p = one(plus(pad[i]!, pad[i + 1]!)), t = one(plus(dir[i]!, dir[i + 1]!)), up = plus([0, 0, 0], p, -1)
    arm.marks.push([plus(J, t, -0.05 * R), t, 0.13 * R, -0.052 * R, one(plus(p, z, 0.35)), R])
    for (const s of i ? [-0.15, 0.17] : [-0.34, -0.02, 0.30]) arm.marks.push([plus(J, t, s * R), t, 0.075 * R, -0.024 * R, one(plus(up, z, 0.25)), R])
  }
  arm.nails.push({ c: plus(plus(between(C, D, 0.80), pad[2]!, -r[3] * 0.93), z, r[3] * 0.42), t: dir[2]!, n: one(plus([0, 0, 0.45], pad[2]!, -1)), long: r[3] * 0.98, wide: r[3] * 0.78 })
  return [
    [A, between(A, B, 0.55), r[0], lerp(r[0], r[1], 0.55) * 0.93, 4], [between(A, B, 0.45), B, lerp(r[0], r[1], 0.5) * 0.93, r[1] * 0.96, 6], [plus(B, pad[0]!, -0.10 * r[1]), plus(B, dir[1]!, 0.18 * r[1]), r[1], r[1] * 0.97, 5],
    [plus(between(A, B, 0.30), pad[0]!, r[1] * 0.28), plus(between(A, B, 0.72), pad[0]!, r[1] * 0.26), r[1] * 0.84, r[1] * 0.80, 6],
    [B, between(B, C, 0.5), r[1] * 0.93, lerp(r[1], r[2], 0.5) * 0.93, 5], [between(B, C, 0.5), C, lerp(r[1], r[2], 0.5) * 0.93, r[2] * 0.96, 5], [plus(C, pad[1]!, -0.08 * r[2]), C, r[2], r[2], 4],
    [plus(between(B, C, 0.38), pad[1]!, r[2] * 0.30), plus(between(B, C, 0.68), pad[1]!, r[2] * 0.28), r[2] * 0.84, r[2] * 0.82, 5],
    [C, D, r[2] * 0.95, r[3], 4], [plus(between(C, D, 0.50), pad[2]!, r[3] * 0.30), plus(between(C, D, 0.86), pad[2]!, r[3] * 0.22), r[3] * 0.98, r[3] * 0.90, 5],
  ]
}

const arm = (way: 1 | -1, box: Arm['box'], build: (a: Arm) => void): Arm => { const a: Arm = { parts: [], cloth: [], marks: [], nails: [], box, way }; build(a); return a }

/** the one that is only just waking: a limp wrist, everything hanging from it, one finger lifting */
const LEFT = arm(1, [-40, 225, 515, 540], (a) => {
  a.parts.push([
    [[-90, 452, 0], [10, 412, 0], 80, 71, 0], [[10, 412, 0], [87, 373, 0], 71, 57, 10], [[87, 373, 0], [164, 319, 4], 56, 41, 16],
    [[-50, 384, 30], [74, 338, 26], 46, 25, 26], [[-40, 452, 14], [70, 408, 12], 46, 25, 24],
    [[156, 322, 17], [204, 312, 18], 35, 33, 16], [[156, 317, -18], [202, 307, -20], 35, 32, 18],
    [[202, 311, 18], [345, 326, 20], 29, 19, 12], [[202, 305, 2], [340, 305, -14], 29, 19.5, 9], [[200, 306, -16], [327, 300, -38], 27, 18.5, 9], [[198, 312, -32], [310, 307, -58], 25, 17, 9],
    [[214, 334, -10], [310, 334, -26], 25, 19, 16], [[236, 334, 30], [303, 338, 30], 20, 12.5, 12], [[192, 332, 20], [262, 360, 42], 28, 21, 14],
  ],
  finger(a, [310, 307, -58], [62, 36, 25], [50, 80, 92], [16, 13, 11, 8.6]),
  finger(a, [327, 300, -38], [79, 47, 29], [42, 72, 84], [18, 14.8, 12.6, 9.8]),
  finger(a, [340, 305, -14], [86, 50, 30], [28, 56, 68], [19, 15.8, 13.4, 10.4]),
  finger(a, [345, 326, 20], [80, 46, 28], [13, 35, 27], [19, 16.4, 13.8, 10.6], 0.02),
  [[[196, 332, 24], [267, 362, 47], 23, 20, 0], [[267, 362, 47], [269, 363, 48], 21.6, 21.6, 8], [[267, 362, 47], [313, 397, 56], 19, 16.8, 6], [[312, 396, 56], [314, 398, 56], 18.6, 18.6, 6], [[313, 397, 56], [338, 422, 60], 17.6, 13.6, 5], [[322, 412, 60], [335, 424, 61], 14.5, 12, 6]],
  )
  a.nails.push({ c: [339, 413, 71], t: one([0.68, 0.72, 0.05]), n: one([0.50, -0.42, 0.76]), long: 14.5, wide: 11.5 })
  a.marks.push(
    [[188, 318, 0], one([0.93, -0.36, 0]), 2.6, -2.2, one([0.20, 0.75, 0.62]), 42], [[178, 321, 0], one([0.90, -0.44, 0]), 2.2, -1.5, one([0.20, 0.75, 0.62]), 42], // where the wrist folds
    [[313, 397, 56], one([0.73, 0.68, 0]), 2.0, -1.5, one([0.45, -0.5, 0.75]), 19], [[309, 393.4, 56], one([0.75, 0.66, 0]), 1.6, -0.9, one([0.45, -0.5, 0.75]), 19], [[317, 400.6, 56], one([0.71, 0.70, 0]), 1.6, -0.9, one([0.45, -0.5, 0.75]), 19],
    [[214, 300, 46], [330, 312, 38], 5, 2.2], [[208, 292, 28], [326, 292, 6], 4.6, 2.4], [[206, 288, 6], [312, 287, -22], 4.4, 2.0], // tendons
    [[60, 344, 48], [110, 320, 46], 4.5, 2.3], [[110, 320, 46], [150, 300, 42], 4.0, 2.4], [[150, 300, 42], [196, 300, 48], 3.4, 2.0], [[196, 300, 48], [232, 318, 52], 3.0, 1.7], // a vein over the wrist
  )
})

/** the one that gives: the arm stretched, one finger straight, the others drawn in */
const RIGHT = arm(-1, [496, 215, 1040, 560], (a) => {
  a.parts.push([
    [[1090, 332, 0], [975, 350, 0], 92, 75, 0], [[975, 350, 0], [898, 354, 0], 75, 62, 10], [[898, 354, 0], [843, 358, 2], 62, 48, 16],
    [[1050, 300, 30], [916, 320, 28], 48, 28, 26], [[1030, 394, 12], [912, 386, 10], 46, 30, 24],
    [[850, 354, 18], [806, 366, 20], 40, 37, 16], [[850, 350, -18], [806, 360, -20], 40, 36, 18],
    [[812, 362, 18], [660, 372, 20], 33, 20, 12], [[810, 358, 2], [675, 374, 0], 32, 20, 9], [[810, 364, -14], [692, 382, -22], 30, 19, 9], [[810, 374, -30], [718, 396, -42], 28, 18, 9],
    [[800, 394, -6], [700, 398, -12], 32, 21, 16], [[802, 404, -14], [758, 426, -26], 30, 23, 14], [[782, 378, 34], [698, 386, 32], 24, 13.5, 12], [[802, 390, 22], [740, 408, 44], 32, 24, 14],
  ],
  finger(a, [718, 396, -42], [62, 36, 26], [62, 84, 96], [17, 14, 11.8, 9.4]),
  finger(a, [692, 382, -22], [80, 48, 29], [60, 82, 92], [19, 15.8, 13.4, 10.6]),
  finger(a, [675, 374, 0], [86, 51, 30], [56, 84, 95], [20, 16.8, 14.2, 11.2]),
  finger(a, [660, 372, 20], [73, 43, 27], [-3, 7, 13], [20.5, 17.6, 14.8, 11.2], 0.01),
  [[[792, 394, 26], [731, 409, 50], 28, 22.6, 0], [[731, 409, 50], [729, 410, 51], 24, 24, 8], [[731, 409, 50], [669, 430, 60], 21.4, 18.6, 6], [[670, 430, 60], [668, 431, 60], 20.4, 20.4, 6], [[669, 430, 60], [636, 451, 63], 19.4, 14.6, 5], [[656, 441, 63], [639, 452, 64], 16, 13, 6]],
  )
  a.nails.push({ c: [641, 442, 76], t: one([-0.82, 0.55, 0.05]), n: one([-0.34, -0.48, 0.81]), long: 15.5, wide: 12.5 })
  a.marks.push(
    [[669, 430, 60], one([-0.90, 0.44, 0]), 2.1, -1.6, one([-0.3, -0.5, 0.8]), 20.5], [[674, 427.7, 60], one([-0.92, 0.40, 0]), 1.7, -1.0, one([-0.3, -0.5, 0.8]), 20.5], [[664, 432.4, 60], one([-0.88, 0.47, 0]), 1.7, -1.0, one([-0.3, -0.5, 0.8]), 20.5],
    [[832, 358, 0], one([-0.99, 0.12, 0]), 2.8, -2.2, one([0, 0.80, 0.60]), 48], [[846, 357, 0], one([-0.99, 0.06, 0]), 2.4, -1.4, one([0, 0.80, 0.60]), 48],
    [[806, 344, 50], [676, 357, 38], 5, 2.6], [[806, 336, 28], [690, 354, 16], 4.8, 2.6], [[806, 336, 6], [704, 362, -8], 4.6, 2.0],
    [[960, 304, 58], [900, 322, 56], 5, 2.8], [[900, 322, 56], [856, 326, 52], 4.4, 3.0], [[856, 326, 52], [810, 346, 56], 3.8, 2.4], [[810, 346, 56], [768, 352, 54], 3.2, 2.1], [[856, 326, 52], [826, 318, 38], 3.4, 2.0],
  )
})
/** a point of the sleeve: how far along, and where round the arm (0 toward us, up is negative) */
const round = (x: number, a: number, out = 0): V => { const r = lerp(74, 104, (x - 915) / 145) + out; return [x, 355 - (x - 915) * 0.14 + Math.sin(a) * r, Math.cos(a) * r * 0.92] }
RIGHT.cloth.push([[926, 354, 0], [1070, 334, 0], 76, 106, 0])
for (let i = -5; i < 5; i++) { const a = i * 0.36, b = (i + 1) * 0.36, at = (t: number): V => round(918 + 11 * Math.sin(t * 1.3 + 0.6), t, 2); RIGHT.cloth.push([at(a), at(b), 13 + 1.2 * Math.sin(i * 1.1), 13 + 1.2 * Math.sin((i + 1) * 1.1), i === -5 ? 5 : 4]) }
for (const [x0, a0, x1, a1, w, h] of [[934, -1.30, 1060, -1.05, 7, 5], [930, -0.92, 1000, -0.80, 8, 5.5], [1000, -0.80, 1066, -0.52, 9, 6], [932, -0.50, 1060, -0.22, 8, 6], [930, -0.12, 990, 0.02, 7, 5], [932, 0.26, 1004, 0.30, 9, 6.5], [1004, 0.30, 1066, 0.12, 9, 6], [934, 0.66, 1062, 0.62, 9, 6.5], [934, 1.02, 1060, 1.0, 8, 5.5]] as const) RIGHT.marks.push([round(x0, a0, 1), round(x1, a1, 2), w, h])
for (const [a, l] of [[-0.95, 0.5], [-0.15, 0.62], [0.62, 0.45]] as const) RIGHT.marks.push([round(915, a, 13), round(927, a + l, 13), 3.0, -2.4])

/** the gap between the fingers is what everybody looks at: draw the giving hand back a little */
const GAP = 9, off = (v: V): V => [v[0] + GAP, v[1], v[2]], shift = (b: Bone): Bone => [off(b[0]), off(b[1]), b[2], b[3], b[4]]
RIGHT.parts = RIGHT.parts.map((q) => q.map(shift))
RIGHT.cloth = RIGHT.cloth.map(shift)
RIGHT.marks = RIGHT.marks.map(([a, b, w, h, side, r]) => [off(a), side ? b : off(b), w, h, side, r])
RIGHT.nails = RIGHT.nails.map((n) => ({ ...n, c: off(n.c) }))
const ARMS = [LEFT, RIGHT] as const

const num = (v: number) => { const t = v.toFixed(3); return t.includes('.') ? t : `${t}.0` }, vec = (v: V) => `vec3(${v.map(num).join(',')})`
const bone = ([a, b, r1, r2]: Bone) => `roll(q,${vec(a)},${vec(b)},${num(r1)},${num(r2)})`
const melt = (name: string, part: readonly Bone[]) => part.map((b, i) => (i ? `${name}=smin(${name},${bone(b)},${num(b[4])});` : `${name}=${bone(b)};`)).join('')
/** The tables written out as code: a phone has no room for so many uniforms. */
const code = (a: Arm) => `${HEAD}
in vec2 p; out vec4 o;
float roll(vec3 p, vec3 a, vec3 b, float r1, float r2){ vec3 d = b - a, q = p - a; float h = clamp(dot(q, d) / max(dot(d, d), 1e-4), 0.0, 1.0); return length(q - d * h) - mix(r1, r2, h); }
float smin(float a, float b, float k){ if (k <= 0.0) return min(a, b); float h = max(k - abs(a - b), 0.0) / k; return min(a, b) - h * h * k * 0.25; }
float bare(vec3 q){
  float palm, part, all; ${melt('palm', a.parts[0]!)} all = palm;
  ${a.parts.slice(1).map((f) => `${melt('part', f)}all=min(all,smin(palm,part,11.0));`).join('\n  ')}
  ${a.cloth.length ? `${melt('part', a.cloth)}all=min(all,part);` : ''} return all;
}
/* on the skin: d0 lies along a line, ring goes round a joint and fades toward the other side */
float along(vec3 q, vec3 a, vec3 b, float w, float h){ float e = roll(q, a, b, 0.0, 0.0) / w; return e < 3.0 ? h * exp(-e * e) : 0.0; }
float ring(vec3 q, vec3 m, vec3 t, float w, float h, vec3 side, float R){ vec3 r = q - m; float e = dot(r, t); r -= t * e; float l = length(r); if (l > R * 1.45) return 0.0; float c = dot(r / max(l, 1e-3), side); e = (abs(e) + 0.09 * R * (1.0 - c)) / w; return e < 3.0 ? h * smoothstep(0.05, 0.80, c) * exp(-e * e) : 0.0; }
float plate(vec3 q, vec3 c, vec3 t, vec3 n, float L, float W){ vec3 r = q - c; float v = dot(r, cross(n, t)) / W, u = dot(r, t) / L, h = dot(r, n) + 0.34 * W * v * v; return max(abs(h) - 1.5, (length(vec2(max(abs(u) - 0.35, 0.0) / 0.65, v)) - 1.0) * W * 0.7); }
float field(vec3 q){
  float d = bare(q); if (d > 9.0) return d - 2.0;
  ${a.marks.map(([m, t, w, h, side, r]) => (side && r ? `d-=ring(q,${vec(m)},${vec(t)},${num(w)},${num(h)},${vec(side)},${num(r)});` : `d-=along(q,${vec(m)},${vec(t)},${num(w)},${num(h)});`)).join('')}
  ${a.nails.map((k) => `d=min(d,plate(q,${vec(k.c)},${vec(k.t)},${vec(k.n)},${num(k.long)},${num(k.wide)}));`).join('')} return d;
}
void main(){
  float z = 128.0, best = 1e9, at = 0.0; bool hit = false;
  for (int i = 0; i < 64; i++) { float d = field(vec3(p, z)); if (d < best) { best = d; at = z; } if (d < 0.12) { hit = true; at = z; break; } z -= max(d * 0.82, 0.25); if (z < -110.0) break; }
  if (!hit && best > 6.0) discard;
  vec3 w = vec3(p, at), n = vec3(0.0);
  for (int i = 0; i < 4; i++) { vec3 s = vec3(i == 0 || i == 3 ? 1.0 : -1.0, i == 1 || i == 3 ? 1.0 : -1.0, i == 2 || i == 3 ? 1.0 : -1.0); n += s * field(w + s * 0.55); }
  n = normalize(n); float dark = 0.0, amp = 1.0; for (int i = 1; i <= 5; i++) { float h = 1.6 * float(i * i); dark += amp * max(h - bare(w + n * h), 0.0) / h; amp *= 0.66; }
  float up = at - (hit ? 0.0 : 2.2 * best); o = vec4(-n.xy / max(n.z, 0.13), max(up + 92.0, 2.0) * 0.0088, clamp(1.0 - 0.60 * dark, 0.06, 1.0) * (hit || best < 0.3 ? 1.0 : -1.0));
}`

/** Carve the arms into the map the heads live in (see bust.ts). */
export function carveArms(g: Gfx, into: Target, which: readonly number[]) {
  const { gl } = g
  gl.enable(gl.SCISSOR_TEST)
  for (const w of which) {
    const [x0, y0, x1, y1] = ARMS[w]!.box, prog = g.pass(`mb:reach${w}`, code(ARMS[w]!))
    gl.scissor(Math.max(0, x0), Math.max(0, y0), Math.min(1000, x1) - Math.max(0, x0), y1 - y0)
    g.quad(prog, into, {})
  }
  gl.disable(gl.SCISSOR_TEST)
}

/** The closed line where f = 0, on a grid; the longest there is. f < 0 inside. */
function trace(f: (x: number, y: number) => number, [x0, y0, x1, y1]: Arm['box'], s = 4): number[] {
  const nx = Math.ceil((x1 - x0) / s), ny = Math.ceil((y1 - y0) / s), w = nx + 1, v = new Float32Array(w * (ny + 1)), next = new Map<number, number>()
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) v[j * w + i] = i === 0 || j === 0 || i === nx || j === ny ? 1 : f(x0 + i * s, y0 + j * s)
  // an edge is named by the corner it starts from and whether it runs across (0) or down (1); inside lies to the left of the walk
  const TURN: Record<number, number[]> = { 1: [3, 0], 2: [0, 1], 3: [3, 1], 4: [1, 2], 5: [3, 0, 1, 2], 6: [0, 2], 7: [3, 2], 8: [2, 3], 9: [2, 0], 10: [0, 1, 2, 3], 11: [2, 1], 12: [1, 3], 13: [1, 0], 14: [0, 3] }
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const k = j * w + i, m = (v[k]! < 0 ? 1 : 0) | (v[k + 1]! < 0 ? 2 : 0) | (v[k + w + 1]! < 0 ? 4 : 0) | (v[k + w]! < 0 ? 8 : 0), t = TURN[m], id = (e: number) => (e === 0 ? k * 2 : e === 1 ? (k + 1) * 2 + 1 : e === 2 ? (k + w) * 2 : k * 2 + 1)
    if (t) for (let q = 0; q < t.length; q += 2) next.set(id(t[q]!), id(t[q + 1]!))
  }
  const point = (e: number): P => { const k = e >> 1, i = k % w, j = (k - i) / w, a = v[k]!, b = v[e & 1 ? k + w : k + 1]!, u = a / (a - b || 1); return e & 1 ? [x0 + i * s, y0 + (j + u) * s] : [x0 + (i + u) * s, y0 + j * s] }
  let best: number[] = []
  while (next.size) { const start = next.keys().next().value as number, line: number[] = []; for (let e: number | undefined = start; e !== undefined && next.has(e); ) { line.push(...point(e)); const to: number = next.get(e)!; next.delete(e); e = to } if (line.length > best.length) best = line }
  // the grid leaves a tremor
  const n = best.length / 2, out: number[] = []
  for (let i = 0; i < n; i++) { let x = 0, y = 0; for (const [d, k] of [[-2, 1], [-1, 2], [0, 3], [1, 2], [2, 1]] as const) { const q = ((i + d + n) % n) * 2; x += best[q]! * k; y += best[q + 1]! * k } out.push(x / 9, y / 9) }
  return out
}
const flat = (x: number, y: number, [a, b, r1, r2]: Bone) => { const dx = b[0] - a[0], dy = b[1] - a[1], qx = x - a[0], qy = y - a[1], h = clamp((qx * dx + qy * dy) / (dx * dx + dy * dy || 1)); return Math.hypot(qx - dx * h, qy - dy * h) - lerp(r1, r2, h) }
const smin = (a: number, b: number, k: number) => { if (k <= 0) return Math.min(a, b); const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25 }
const seen = (x: number, y: number, part: readonly Bone[]) => { let d = 1e4; for (let i = 0; i < part.length; i++) d = smin(d, flat(x, y, part[i]!), i ? part[i]![4] : 0); return d }

/** outlines, found once: the whole arm, the same a little wider, and part by part */
const kept: ({ all: number[]; wide: number[]; parts: number[][]; cloth: number[] } | undefined)[] = []
function outlines(which: 0 | 1) {
  let k = kept[which]
  if (!k) { const a = ARMS[which], whole = (x: number, y: number) => { const palm = seen(x, y, a.parts[0]!); return Math.min(...a.parts.slice(1).map((q) => smin(palm, seen(x, y, q), 11)), a.cloth.length ? seen(x, y, a.cloth) : 1e4) }; k = kept[which] = { all: trace(whole, a.box), wide: trace((x, y) => whole(x, y) - 5, a.box), parts: a.parts.map((q) => trace((x, y) => seen(x, y, q), a.box)), cloth: a.cloth.length ? trace((x, y) => seen(x, y, a.cloth) - 0.4, a.box) : [] } }
  return k
}

/** Put one arm on the board: 0 comes from the left, 1 from the right. */
export function reach(c: Clay, which: 0 | 1) {
  const a = ARMS[which], stone = c.mode === 'marble', o = outlines(which), skin = c.c(which ? '#d9ab88' : '#cfa273')
  c.arms.push(which)
  const flesh = c.body([curve(stone ? o.wide : o.all, true, 1)], skin, Material.skin, { bulge: 1, detail: 1, as: { head: true } })
  const hue = c.c('#a9486c'), cloth = o.cloth.length ? c.body([curve(o.cloth, true, 1)], hue, Material.cloth, { bulge: 1, detail: 0.9, as: { head: true } }) : null
  if (stone && !which) c.on(flesh, [curve([-60, 300, 24, 322, 40, 352, 22, 378, 62, 398, 38, 430, 58, 452, 30, 486, -60, 520], true, 3)], skin, { out: 0, detail: 0.01 })
  if (stone) return
  if (cloth) { c.edge(cloth.paths[0]!, 1.1); for (const [p, q, w, h] of a.marks) if (w > 6) { const s = h > 0 ? 0.55 * w : 0, m = between(p, q, 0.5); c.draw(curve([p[0], p[1] + s, m[0], m[1] + s, q[0], q[1] + s], false, 5), 0.62, { color: shade(hue, -0.2), alpha: 0.75 }) } }
  a.nails.forEach((n) => { const s = one(cross(n.n, n.t)), q: number[] = []; if (n.n[2] < 0.3) return; for (let i = 0; i < 10; i++) { const f = (i / 10) * Math.PI * 2, k = plus(plus(n.c, n.t, Math.cos(f) * n.long), s, Math.sin(f) * n.wide); q.push(k[0], k[1]) } c.on(flesh, [curve(q, true, 3)], mix(skin, c.c('#ecd9c4'), 0.5), { out: 0 }); c.draw(curve([...q, q[0]!, q[1]!], false, 3), 0.42, { color: mix(c.line, skin, 0.3), alpha: 0.8 }) })
  const dark = mix(shade(skin, -0.34), c.line, 0.45), P_ = o.parts
  // the palm shows between the fingers in front of it; a finger is hidden by those nearer to us and grows out of the palm without a seam
  P_.forEach((q, i) => c.edge(Float32Array.from(q), i ? 0.95 : 1.15, [...(i ? P_.filter((_, k) => k > i || k === 0) : P_.slice(1)), ...(o.cloth.length ? [o.cloth] : [])]))
  for (const [m, t, wide, high, side, r] of a.marks) if (high < 0 && side && r) {
    // the part of the ring we can see
    const s = cross(t, side), q: number[] = []
    for (let i = -5; i <= 5; i++) { const f = i * 0.21, k = plus(plus(m, side, Math.cos(f) * r * 0.99), s, Math.sin(f) * r * 0.99); if (k[2] > m[2] + 0.05 * r) q.push(k[0], k[1]) }
    if (q.length > 7) c.draw(curve(q, false, 3), clamp(wide * 0.24, 0.3, 0.62), { color: dark, alpha: clamp(-high * 0.42, 0.35, 0.85) })
  }
}
