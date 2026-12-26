/**
 * A head of the Blue Period, turned a little to one side. The proportions were measured on two heads of 1903: with its
 * hair a head is .87 as wide as high; from the crown down the hair ends at .28, the brow sits at .52, the eye at .59, the
 * wing of the nose at .76, the mouth at .84. A doodle has its eyes at a quarter of its height and no skull above them, so
 * the crown is raised and the features come half way to where the bones would have them. The mouth keeps its mood.
 */
import { Material, type RGB } from '../../types.ts'
import { type Poly, along, axis, beside, between, bounds, chance, clamp, crossings, curve, flipped, hull, key, leaf, lerp, oval, scaled, toward, within } from './geom.ts'
import { type Coat, type Dusk, ball } from './evening.ts'
import { hex, mix, shade } from './stage.ts'
import { type Hat, worn } from './people.ts'
import { hand } from './hands.ts'

/** Flesh in seven steps: green in the light, Prussian blue in the shade. */
export interface Flesh { hi: RGB; light: RGB; base: RGB; half: RGB; shade: RGB; deep: RGB; lip: RGB; lip2: RGB }
export interface Bust { hair: 'crop' | 'bun' | 'long' | 'mantle' | 'cap'; beard: boolean; shut: boolean; cloth: [RGB, RGB]; dark: RGB; /** a child: round, upright, and its smile is not quietened */ child?: boolean }
export interface Mask { hats?: readonly Hat[]; tufts?: readonly Poly[]; out: Poly; eyeL?: number[]; eyeR?: number[]; mouth?: number[] }
/** where something that was drawn on the face goes on the painted one */
export type Warp = (x: number, y: number) => [number, number]
type Draw = (uv: number[], closed?: boolean, sharp?: number[], per?: number) => Poly

/** Straight from knot to knot, and on at the same pace beyond the last. */
const through = (x: number, a: number[], z: number[]): number => { const n = a.length - 1; let i = 0; while (i < n - 1 && x > a[i + 1]!) i++; return x < a[0]! ? z[0]! + x - a[0]! : x > a[n]! ? z[n]! + x - a[n]! : lerp(z[i]!, z[i + 1]!, (x - a[i]!) / (a[i + 1]! - a[i]! || 1)) }

/** `bust`: how far down and to the side the coat may go, if there is one */
export function portrait(s: Dusk, k: number, m: Mask, F: Flesh, who: Bust, bust: [number, number] | null, im: number): Warp {
  const b = bounds(m.out), d = chance(k, 1) < 0.5 ? 1 : -1, e = s.lee * d, big = b.w > 120, mid = b.w > 23, fine = b.w > 74, hat = !!m.hats?.length, she = !who.beard && who.hair !== 'crop' && who.hair !== 'cap'
  const kid = who.child ? 1 : 0, up = hat ? b.h * 0.03 * im : Math.min(b.h * (kid ? 0.08 : 0.16) * im, Math.max(b.y0 - 12, b.h * 0.05 * im)), y0 = b.y0 - up, H = b.y1 - y0, W = lerp(b.w, clamp(b.w * 1.08, H * 0.70, H * 0.9), clamp(im * 1.3)), bow = d * between(k, 2, 0.06, 0.20) * im * (kid ? 0.3 : 1), px = b.cx, py = y0 + H * 0.8, c = Math.cos(bow), n = Math.sin(bow), w = clamp(H * 0.0105, 1.4, 6)
  /** a point of the head: u -1 the near side .. 1 the far one, v 0 crown .. 1 chin */
  const at = (u: number, v: number): [number, number] => { const x = d * u * W * 0.5, y = y0 + v * H - py; return [px + x * c - y * n, py + x * n + y * c] }
  const P = (uv: ArrayLike<number>): Poly => { const q: Poly = []; for (let i = 0; i < uv.length; i += 2) q.push(...at(uv[i]!, uv[i + 1]!)); return q }
  const C: Draw = (uv, closed = true, sharp = [], per = 5) => curve(P(uv), closed, per, new Set(sharp))
  const own = (x: number, y: number): [number, number] => [(d * (x - px)) / (W / 2), (y - y0) / H]

  /* the features: from where they were drawn toward where they belong */
  const drawn = [m.eyeL, m.eyeR].filter((q): q is number[] => !!q).map((q) => own(q[0]!, q[1]!)).sort((p, q) => p[0] - q[0]), [p0, p1] = drawn.length > 1 ? drawn as [[number, number], [number, number]] : drawn.length ? [drawn[0]!, [drawn[0]![0] + 0.55, drawn[0]![1]] as [number, number]] : [[-0.24, 0.5] as [number, number], [0.36, 0.5] as [number, number]]
  const um = lerp(0.02, 0.16, between(k, 3, 0.3, 1) * im), v0 = (p0[1] + p1[1]) / 2, ve = clamp(lerp(v0, 0.55, 0.66 * im), 0.36, 0.60), near = clamp(lerp(p0[0], um - 0.345, im), -0.5, -0.1), far = clamp(lerp(p1[0], um + 0.265, im), 0.16, 0.52)
  const q = m.mouth ?? [px - b.w * 0.17, b.y0 + b.h * 0.76, px, b.y0 + b.h * 0.77, px + b.w * 0.17, b.y0 + b.h * 0.76], A = own(q[0]!, q[1]!), B = own(q[2]!, q[3]!), Z = own(q[4]!, q[5]!), [m0, m1] = A[0] < Z[0] ? [A, Z] : [Z, A]
  const mood = B[1] - (m0[1] + m1[1]) / 2, vb = (A[1] + 2 * B[1] + Z[1]) / 4, vm = clamp(lerp(vb, kid ? 0.80 : 0.835, 0.6 * im), ve + 0.2, 0.885), vn = lerp(ve, vm, 0.68), hl = ve * (hat ? 0.3 : 0.43), mu = lerp(clamp(B[0], -0.3, 0.3), um + 0.03, 0.75 * im), hw = clamp(lerp((m1[0] - m0[0]) / 2, kid ? 0.26 : 0.20, 0.78 * im), 0.12, 0.40),
    // (nobody grins in those years: of a drawn smile a short level mouth is left, its corners barely lifted)
    sag = clamp(mood * lerp(1, kid ? 0.6 : 0.45, im), -0.036, lerp(0.09, kid ? 0.016 : 0.008, im))
  const us = [-1, p0[0], p1[0], 1], vs = [0, v0, vb, 1].map((v, i, l) => (i ? Math.max(v, l[i - 1]! + 0.02) : v)), warp: Warp = (x, y) => { const [u, v] = own(x, y); return at(through(u, us, [-1, near, far, 1]), through(v, vs, [0, ve, vm, 1])) }

  // the bones, and a fifth of the outline that was drawn. Far side: forehead, socket, cheekbone, hollow cheek, chin; near side: the corner of the jaw, up past the ear
  const jaw = she ? 0 : 0.035, T = [0.06, 0.04, 0.42, 0.07, 0.66, 0.165, 0.745, 0.30, 0.74, ve - 0.11, 0.695, ve - 0.035, 0.672, ve + 0.018, 0.71, ve + 0.085, 0.69, ve + 0.145, 0.615, lerp(vn, vm, 0.4), 0.54 + jaw * 0.6, vm + 0.022, 0.42 + jaw, 0.935, 0.28 + jaw, 0.984, 0.09, 1, -0.11 - jaw * 0.6, 0.986, -0.31 - jaw, 0.93, -0.505 - jaw, vm + 0.0, -0.64 - jaw * 0.4, lerp(ve, vm, 0.62), -0.70, ve + 0.07, -0.745, ve - 0.06, -0.78, 0.31, -0.66, 0.135, -0.32, 0.055], shell: number[] = []
  const mx = px, my = y0 + H * 0.56
  for (let i = 0; i < T.length; i += 2) { const x = d * T[i]! * W * 0.5, y = y0 + T[i + 1]! * H - my, hit = crossings(m.out, mx, my, x, y), t = hit.length ? clamp(Math.max(...hit), 0.72, 1.3) : 1, r = lerp(t, 1, lerp(0.15, kid ? 0.55 : 0.94, im ** 0.6)); shell.push(T[i]! * r, 0.56 + (T[i + 1]! - 0.56) * r) }
  const skull = C(shell, true, [], 6), V = s.volume(), skin: Coat = { mat: Material.skin, part: V, bulge: big ? 0.42 : 0.7, flow: { mode: 'angle', at: [Math.PI / 2 + bow], force: 0.65 } }

  const onto = (p: Poly): Poly => { const q: Poly = []; for (let i = 0; i < p.length; i += 2) q.push(...warp(p[i]!, p[i + 1]!)); return q }
  if (mid) behind(s, k, who, C, at, W, w, ve)
  // hair that stands on end
  for (const [i, t] of (m.tufts ?? []).entries()) { const p = onto(t); s.fill(p, mix(who.dark, hex('#2c6f8c'), 0.12 * chance(k, 700 + i)), HAIR); s.edge([...p, p[0]!, p[1]!], w * 0.9, { key: key(k, 710 + i), alpha: 0.6 }) }
  if (bust) shoulders(s, k, at, W, H, d, e, F, who, w, bust)
  s.fill(skull, mix(F.base, F.light, 0.35), { ...skin, to: mix(F.half, F.base, 0.35), grad: [...at(-0.7 * e, 0.42), ...at(0.8 * e, 0.62)], detail: big ? 0.35 : 0.7 })
  // a patch of light or shade is stroked along its own length, and none leaves the head
  // (the far socket is a notch in the outline: above and below it the head is round, and each half can be trimmed by itself)
  const [ex, ey] = at(0.672, ve + 0.018), [fx, fy] = at(-0.9, ve + 0.018), halves = [at(0, 0), at(0, 1)].map(([x, y]) => hull(toward(skull, ex, ey, fx - ex, fy - ey, x, y).flat()))
  const put = (p: Poly, col: RGB, o: { to?: RGB; from?: [number, number]; till?: [number, number]; detail?: number } = {}) => { for (const half of halves) for (const q of within(p, half)) s.fill(q, col, { ...skin, flow: { mode: 'angle', at: [axis(p).a], force: 0.92 }, detail: o.detail ?? (big ? 0.5 : 0.85), to: o.to, grad: o.to && o.from && o.till ? [...at(...o.from), ...at(...o.till)] : undefined }) }
  /** one patch that comes out of the skin round it in three steps, for a large head has room between light and shade */
  const soft = (uv: number[], col: RGB, round: RGB, grow = 0.42) => { const p = C(uv), g = bounds(p), steps = big ? 3 : fine ? 2 : 1; for (let i = 1; i <= steps; i++) put(scaled(p, g.cx, g.cy, 1 + grow * (1 - i / steps)), mix(round, col, i / steps), { detail: 0.32 }) }
  const dusk = mix(F.half, F.shade, 0.6), day = mix(F.base, F.light, 0.35)

  if (mid) {
    /* the side that is turned away: temple, cheek and jaw as one plane, and it runs in under the cheekbone */
    const lee = (g: number): Poly => C(e > 0 ? [0.85, 0.14, 0.60 - g, 0.19, 0.545 - g, ve - 0.1, 0.60 - g, ve - 0.02, 0.585 - g, ve + 0.075, 0.46 - g, vn - 0.045, 0.40 - g, vm - 0.02, 0.37 - g, vm + 0.06, 0.20 - g, 0.95, 0.10 - g, 1.03, 0.5, 1.03, 0.9, 0.8] : [-0.9, 0.14, -0.50 + g, 0.19, -0.42 + g, ve - 0.1, -0.46 + g, ve - 0.0, -0.44 + g, ve + 0.085, -0.29 + g, vn - 0.03, -0.20 + g, vm - 0.03, -0.17 + g, vm + 0.06, -0.08 + g, 0.95, 0.02 + g, 1.03, -0.5, 1.03, -0.95, 0.8])
    for (const [i, g] of (big ? [0.075, 0.035, -0.01, -0.07] : [0.03, -0.05]).entries()) put(lee(g), mix(F.half, i ? dusk : F.base, i ? 0.25 + 0.25 * i : 0.35), { detail: 0.34 })
    soft([0.80 * e, vm - 0.12, 0.62 * e, vm - 0.0, 0.40 * e, 0.93, 0.14 * e, 0.975, 0.16 * e, 1.02, 0.5 * e, 1.0, 0.9 * e, 0.8], F.shade, dusk, 0.2)
    // the hollow of the cheek, on the lit side only a breath; a child has colour there instead
    if (kid) for (const j of [-1, 1]) soft([um + j * 0.52 - 0.17, vn - 0.01, um + j * 0.50, vn - 0.05, um + j * 0.50 + 0.17, vn - 0.01, um + j * 0.50 + 0.12, vn + 0.055, um + j * 0.50 - 0.12, vn + 0.055], mix(j === e ? F.half : F.base, hex('#b9705a'), 0.42), j === e ? dusk : day, 0.5)
    else soft([-0.60 * e, vn - 0.04, -0.40 * e + um * 0.4, vn + 0.0, -0.28 * e + um * 0.6, vm - 0.05, -0.34 * e + um * 0.6, vm + 0.05, -0.48 * e, vm + 0.02, -0.56 * e, vm - 0.06], mix(F.half, F.base, who.beard || !she ? 0.1 : 0.45), day)
    // what the lamp finds: the forehead, the cheekbone, the chin
    const f = e > 0 ? [-0.46, hl + 0.085, -0.22, hl + 0.03, 0.10, hl + 0.02, 0.30, hl + 0.04, 0.26, ve - 0.125, 0.02, ve - 0.115, -0.38, ve - 0.115] : [0.62, hl + 0.09, 0.44, hl + 0.035, 0.18, hl + 0.02, -0.06, hl + 0.035, -0.04, ve - 0.115, 0.26, ve - 0.12, 0.62, ve - 0.12]
    soft(f, F.light, day, 0.25); if (big) soft(f.map((v, i) => (i & 1 ? lerp(v, (hl + ve) / 2 - 0.04, 0.45) : lerp(v, -0.16 * e + 0.1, 0.45))), mix(F.light, F.hi, 0.75), F.light, 0.5)
    soft(e > 0 ? [-0.53, ve + 0.085, -0.34, ve + 0.072, -0.13, ve + 0.095, -0.15, ve + 0.135, -0.34, ve + 0.155, -0.53, ve + 0.135] : [0.34, ve + 0.078, 0.52, ve + 0.068, 0.655, ve + 0.09, 0.62, ve + 0.135, 0.48, ve + 0.15, 0.35, ve + 0.125], mix(F.light, F.hi, 0.55), day, 0.5)
  }

  /* sockets, lids, a gaze that goes past us to the floor */
  const lid = who.shut || !m.eyeL
  for (const j of [-1, 1] as const) {
    const u = j < 0 ? near : far, r = j < 0 ? 0.17 : 0.14, shut = lid || (chance(k, 5) < 0.12 && j > 0), dark = j === e, X = (t: number) => u - j * t * r // (t 1 at the nose, -1 at the temple)
    if (!mid) { s.edge(P([X(-0.9), ve - 0.005, X(0), ve + 0.02, X(0.9), ve - 0.005]), Math.max(1.6, b.w * 0.05), { taper: 0.3 }); continue }
    // a hollow from the brow to the cheek, deepest beside the nose
    soft([X(1.35), ve - 0.035, X(0.9), ve - 0.072, X(0), ve - 0.082, X(-1.1), ve - 0.066, X(-1.45), ve - 0.018, X(-1.15), ve + 0.028, X(0), ve + 0.052, X(1.1), ve + 0.038], dark ? mix(F.shade, F.deep, 0.25) : mix(F.half, F.shade, 0.7), dark ? dusk : F.base, 0.24)
    soft([X(0.95), ve - 0.058, X(1.55), ve - 0.052, X(1.72), ve + 0.0, X(1.35), ve + 0.034, X(1.0), ve + 0.012], dark ? F.deep : F.shade, dark ? F.shade : F.half, 0.4)
    const low = shut ? 0.022 : -0.012, crease = C([X(-1.15), ve + 0.004, X(-0.62), ve - 0.030, X(-0.05), ve - 0.040, X(0.55), ve - 0.031, X(1.02), ve - 0.004], false), lash = shut ? C([X(-1.1), ve + 0.008, X(-0.55), ve + low - 0.002, X(0), ve + low + 0.003, X(0.55), ve + low - 0.002, X(1.0), ve + 0.005], false) : C([X(-1.18), ve + 0.011, X(-0.62), ve - 0.012, X(-0.02), ve - 0.022, X(0.55), ve - 0.014, X(1.0), ve + 0.007], false)
    if (!shut && fine) {
      const under = C([X(1.0), ve + 0.008, X(0.5), ve + 0.021, X(-0.05), ve + 0.025, X(-0.62), ve + 0.020, X(-1.12), ve + 0.011], false), white = [...lash, ...under], [ix, iy] = at(X(-0.05 - j * between(k, 6, 0.02, 0.20)), ve - 0.004), R = H * 0.0265
      put(white, dark ? mix(F.shade, F.half, 0.7) : mix(F.half, F.base, 0.7), { detail: 1 })
      for (const z of within(white, oval(ix, iy, R, R * 1.05, 0, 18))) s.fill(z, hex('#0b1f2b'), { mat: Material.object, detail: 1 })
      if (big) s.line([ix - e * d * R * 0.34 - 0.5, iy - R * 0.10, ix - e * d * R * 0.34 + 0.5, iy - R * 0.10], R * 0.3, F.half, { taper: 0, swell: 0, dry: 0, key: key(k, 71 + j), alpha: 0.85 })
      s.edge(under, w * 0.7, { key: key(k, 72 + j), alpha: 0.42, taper: 0.9 })
    } else if (!shut) { const [ix, iy] = at(X(-0.05), ve + 0.002); s.line([ix - 0.5, iy, ix + 0.5, iy], Math.max(1.8, H * 0.044), hex('#0a1c28'), { taper: 0, swell: 0, dry: 0, key: key(k, 70 + j) }) }
    // the lid is heavy: it catches a little light and hangs over the eye
    if (fine) { put([...crease, ...flipped(lash)], dark ? mix(F.shade, F.half, 0.55) : mix(F.half, F.base, 0.75), { to: dark ? F.shade : F.half, from: [X(-0.3), ve - 0.02], till: [X(1.1), ve - 0.01], detail: 0.95 }); s.edge(crease, w * 0.75, { key: key(k, 74 + j), alpha: 0.6, taper: 0.8 }) }
    s.edge(lash, w * (fine ? 2.1 : 1.5), { key: key(k, 76 + j), taper: 0.6, alpha: 1 })
    if (big) { s.line(C([X(-0.85), ve + 0.046, X(-0.1), ve + 0.054, X(0.7), ve + 0.044], false), w * 1.4, dark ? F.half : F.light, { key: key(k, 78 + j), alpha: 0.3, dry: 0.5, taper: 0.9 }); s.edge(C([X(-0.7), ve + 0.052, X(0), ve + 0.066, X(0.8), ve + 0.050], false), w * 0.6, { key: key(k, 80 + j), alpha: 0.3, taper: 0.9 }) }
    // the brow lies close above it, thick where it leaves the nose, and rises toward the middle
    const br = C([X(1.42), ve - 0.050, X(0.85), ve - 0.066, X(0), ve - 0.075, X(-0.85), ve - 0.069, X(-1.6), ve - 0.040], false), fat = Math.max(2, H * 0.028)
    s.line(br, fat, mix(who.dark, s.deep, 0.35), { key: key(k, 82 + j), taper: 0.7, swell: 0.4, dry: 0.35, alpha: 0.86 }); if (big) s.line(br.slice(0, br.length >> 1 & ~1), fat * 0.8, s.deep, { key: key(k, 83 + j), taper: 0.8, dry: 0.4, alpha: 0.75 })
  }

  /* one line from the brow to the wing of the nose */
  if (mid) {
    if (e < 0) soft([um + 0.0, ve - 0.045, um + 0.05, ve, um + 0.085, vn - 0.06, um + 0.06, vn - 0.004, um - 0.08, vn + 0.010, um - 0.15, vn - 0.020, um - 0.10, vn - 0.075, um - 0.055, ve + 0.02], mix(F.half, F.shade, 0.5), F.half, 0.16)
    else { soft([um + 0.12, ve - 0.03, um + 0.17, ve + 0.03, um + 0.26, vn - 0.05, um + 0.29, vn + 0.004, um + 0.20, vn + 0.012, um + 0.15, vn - 0.05], F.shade, dusk, 0.2); soft([um - 0.03, ve - 0.0, um + 0.02, ve + 0.05, um + 0.0, vn - 0.05, um - 0.08, vn - 0.05, um - 0.09, ve + 0.05], mix(F.half, F.base, 0.35), day, 0.3) }
    put(P([um + 0.030, ve - 0.062, um + 0.085, ve - 0.045, um + 0.105, ve + 0.02, um + 0.195, vn - 0.028, um + 0.175, vn - 0.002, um + 0.105, vn - 0.002, um + 0.075, vn - 0.045, um + 0.035, ve + 0.03]), F.light, { to: F.hi, from: [um, ve - 0.05], till: [um + 0.15, vn - 0.02], detail: big ? 0.6 : 0.9 })
    put(C([um + 0.205, vn - 0.008, um + 0.12, vn + 0.004, um - 0.04, vn + 0.003, um - 0.12, vn + 0.008, um - 0.05, vn + 0.026, um + 0.08, vn + 0.030, um + 0.17, vn + 0.020]), F.shade, { detail: 0.7 })
    if (fine) soft([um - 0.09, vn + 0.024, um + 0.14, vn + 0.024, um + 0.12, vm - 0.026, um - 0.09, vm - 0.026], mix(F.half, F.shade, 0.2), e > 0 ? F.base : F.half, 0.2)
    s.edge(C([um + 0.13, ve - 0.082, um + 0.088, ve - 0.030, um + 0.105, ve + 0.02, um + 0.15, lerp(ve, vn, 0.55), um + 0.212, vn - 0.028, um + 0.200, vn + 0.002, um + 0.13, vn + 0.014], false, [], 7), w * 1.15, { key: key(k, 84), taper: 0.5 })
    s.edge(C([um - 0.085, vn - 0.044, um - 0.140, vn - 0.018, um - 0.120, vn + 0.010, um - 0.055, vn + 0.011], false), w * 0.8, { key: key(k, 85), taper: 0.8, alpha: 0.7 })
    for (const u of [0.105, -0.045]) s.edge(C([um + u - 0.042, vn + 0.017, um + u - 0.005, vn + 0.009, um + u + 0.032, vn + 0.013], false), w * 1.4, { key: key(k, 86 + Math.round(u * 50)), taper: 0.8 })
  } else s.edge(P([um + 0.1, ve - 0.05, um + 0.14, vn, um - 0.02, vn + 0.02]), Math.max(1.3, b.w * 0.03), { taper: 0.5, alpha: 0.7 })

  /* the mouth: small, full, and still in the mood it was drawn in */
  const vl = vm - sag * 0.6, vc = vm + sag * 0.4, ml = [mu - hw, vl] as const, mr = [mu + hw * 0.94, vl - 0.002] as const, seam = C([...ml, mu - hw * 0.52, lerp(vl, vc, 0.72), mu - 0.045, vc - 0.004, mu + 0.012, vc + 0.003, mu + 0.07, vc - 0.004, mu + hw * 0.52, lerp(vl, vc, 0.72), ...mr], false)
  if (mid) {
    const sg = d, bowed = (t: number) => Math.sin(Math.PI * t), top = H * 0.024, low = H * 0.036, lip = mix(F.lip, F.shade, 0.45), lip2 = mix(F.lip2, F.base, 0.35)
    if (who.beard) { const hairs = mix(who.dark, F.deep, 0.45); soft([mu - hw * 1.35, vm + 0.03, mu - hw * 0.8, vm - 0.026, mu, vm - 0.048, mu + hw * 0.8, vm - 0.028, mu + hw * 1.25, vm + 0.03, mu + hw * 0.9, vm + 0.012, mu, vm - 0.012, mu - hw * 0.95, vm + 0.012], mix(hairs, F.shade, 0.25), dusk, 0.12) }
    s.fill([...beside(seam, (t) => -sg * top * bowed(t) ** 0.8 * (1 - 0.32 * Math.exp(-(((t - 0.52) / 0.09) ** 2)))), ...flipped(seam)], lip, { mat: Material.skin, part: V, bulge: 0.5, detail: 0.9 })
    s.fill([...seam, ...flipped(beside(seam, (t) => sg * low * bowed(t) ** 1.5))], lip2, { mat: Material.skin, part: V, bulge: 0.5, detail: 0.9, to: e > 0 ? mix(lip2, F.half, 0.6) : lip2, grad: [...at(mu - 0.05, vm), ...at(mu + hw, vm)] })
    if (fine) { soft([mu - hw * 0.6, vc + 0.046, mu, vc + 0.040, mu + hw * 0.6, vc + 0.046, mu + hw * 0.3, vc + 0.070, mu - hw * 0.3, vc + 0.070], mix(F.half, F.shade, 0.55), F.half, 0.2); if (!who.beard) soft([mu - 0.13, vc + 0.092, mu, vc + 0.080, mu + 0.13, vc + 0.090, mu + 0.08, vc + 0.122, mu - 0.08, vc + 0.124], F.light, F.base, 0.4) }
    if (big) { s.line(C([mu - hw * 0.45, vc + 0.017, mu, vc + 0.021, mu + hw * 0.35, vc + 0.016], false), H * 0.013, mix(F.base, lip2, 0.4), { key: key(k, 89), alpha: 0.5, dry: 0.5, taper: 0.9 }); for (const q of [ml, mr]) s.edge(C([q[0] - 0.012, q[1] + 0.012, q[0], q[1] - 0.002, q[0] + 0.012, q[1] + 0.010], false), w * 1.6, { alpha: 0.5, taper: 0.9 }) }
  }
  s.edge(seam, Math.max(1.7, w * (mid ? 1.4 : 1)), { key: key(k, 87), taper: 0.6, alpha: 0.95 })

  if (mid && who.beard && im > 0.2) beard(s, k, C, soft, F, who, w, vm, um, big)
  s.edge([...skull, skull[0]!, skull[1]!], w * 1.2, { key: key(k, 88), swell: 0.9, alpha: 0.85, taper: 0 })
  if (mid && im > 0.15) hair(s, k, who, C, at, F, V, { d, W, H, w, ve, hl, big, fine })
  const h = hat ? worn(m.hats!, b, (p) => p) : null
  if (h) felted(s, k, h, onto, F, who, b.h, bow, e * d, w)
  return warp
}

/** The hat they drew, of felt, let down with the head. */
function felted(s: Dusk, k: number, h: NonNullable<ReturnType<typeof worn>>, bend: (p: Poly) => Poly, F: Flesh, who: Bust, high: number, bow: number, lee: number, w: number) {
  const felt = h.tint ? s.tint(h.tint) : mix(who.dark, who.cloth[0], 0.35), t = bounds(h.crown), low = h.rim ? h.low : t.y1, wool = { mat: Material.cloth, bulge: 0.6, detail: 0.4, part: s.volume() } as const, crown = bend(h.crown), side = lee > 0
  s.line(bend([t.x0 + t.w * 0.06, low + high * 0.05, t.cx, low + high * 0.075, t.x1 - t.w * 0.06, low + high * 0.05]), clamp(high * 0.07, 6, 30), F.deep, { dry: -1, alpha: 0.6, taper: 0.4, key: key(k, 300) })
  s.fill(crown, shade(felt, side ? 0.05 : -0.09), { ...wool, to: shade(felt, side ? -0.09 : 0.05), grad: bend([t.x0, t.cy, t.x1, t.cy]) as [number, number, number, number], flow: { mode: 'angle', at: [Math.PI / 2 + bow], force: 0.6 } })
  for (const q of within(h.crown, [t.x0 - 9, low - t.h * 0.3, t.x1 + 9, low - t.h * 0.27, t.x1 + 9, low + 9, t.x0 - 9, low + 9])) s.fill(bend(q), shade(felt, -0.16), { mat: Material.cloth, detail: 0.6 })
  s.line(bend([lerp(t.x0, t.x1, side ? 0.24 : 0.7), t.y0 + t.h * 0.16, lerp(t.x0, t.x1, side ? 0.2 : 0.74), t.y0 + t.h * 0.56]), clamp(t.w * 0.1, 3, 26), shade(felt, 0.13), { key: key(k, 301), dry: 0.7, alpha: 0.6, taper: 0.7 })
  s.edge([...crown, crown[0]!, crown[1]!], w * 1.15, { key: key(k, 302), taper: 0 })
  if (h.rim) { const r = bounds(h.rim), v = clamp(high * 0.04, 2.5, 16), brim = bend(oval(r.cx, low, r.w / 2, v, 0, 26)); s.fill(brim, shade(felt, -0.05), { ...wool, to: shade(felt, -0.17), grad: bend([r.cx, low - v, r.cx, low + v]) as [number, number, number, number] }); s.edge([...brim, brim[0]!, brim[1]!], w * 1.1, { key: key(k, 303), taper: 0 }) }
  for (const [i, p] of h.rest.entries()) { const q = bend(p); s.fill(q, mix(felt, F.light, 0.35), { ...wool }); s.edge([...q, q[0]!, q[1]!], w * 0.9, { key: key(k, 304 + i), taper: 0 }) }
}

/** Three weeks old: rubbed into the cheeks with a dry brush, thicker at the chin, and ragged below. */
function beard(s: Dusk, k: number, C: Draw, soft: (uv: number[], col: RGB, round: RGB, grow?: number) => void, F: Flesh, who: Bust, w: number, vm: number, um: number, big: boolean) {
  const dark = mix(who.dark, F.deep, 0.35), end = between(k, 110, 1.0, 1.045)
  soft([-0.66, vm - 0.11, -0.55, vm - 0.02, -0.36, vm + 0.055, um - 0.10, vm + 0.075, um + 0.04, vm + 0.082, um + 0.18, vm + 0.072, 0.40, vm + 0.05, 0.56, vm - 0.03, 0.66, vm - 0.12, 0.72, vm - 0.0, 0.5, 0.96, 0.2, 1.04, -0.2, 1.04, -0.55, 0.95, -0.72, vm], mix(dark, F.shade, 0.34), mix(F.shade, F.half, 0.4), 0.14)
  // (a few hairs leave the chin, most of them only make its outline ragged)
  for (let i = 0; i < (big ? 9 : 4); i++) { const t = between(k, 120 + i, 0.06, 0.94), u = lerp(-0.46, 0.5, t), rim = 0.995 - Math.abs(t - 0.52) ** 2 * 0.6, tip = (end - 1) * between(k, 160 + i, 0.1, 1), lean = between(k, 140 + i, -0.05, 0.05); s.line(C([u, rim - 0.035, u * 0.97 + lean * 0.4, rim - 0.008, u * 0.92 + lean, rim + tip], false), w * between(k, 180 + i, 1.4, 3), mix(dark, hex('#06121a'), 0.6), { key: key(k, 200 + i), alpha: 0.6, dry: 0.4, taper: 0.9 }) }
}

const HAIR = { mat: Material.object, bulge: 0.4, detail: 0.5, flow: { mode: 'contour', force: 0.8 } } as const

/** What hangs behind the face: a knot, loose hair, or the shawl. */
function behind(s: Dusk, k: number, who: Bust, C: Draw, at: (u: number, v: number) => [number, number], W: number, w: number, ve: number) {
  if (who.hair === 'bun') { const [x, y] = at(-1.03, ve + between(k, 100, 0.03, 0.12)), r = W * between(k, 101, 0.16, 0.20); s.fill(ball(x, y, r, r * 1.08), who.dark, HAIR); s.edge([...ball(x, y, r, r * 1.08), x + r, y], w, { key: key(k, 102) }); for (let i = 0; i < 3; i++) s.line(curve([x - r * 0.6, y - r * (0.5 - i * 0.4), x, y - r * (0.75 - i * 0.45), x + r * 0.6, y - r * (0.45 - i * 0.4)]), w * 1.6, mix(who.dark, hex('#2c6f8c'), 0.5), { key: key(k, 103 + i), alpha: 0.5, dry: 0.5, taper: 0.8 }) }
  else if (who.hair === 'long') s.fill(C([-0.4, 0.0, -0.9, 0.12, -1.08, 0.38, -1.06, 0.78, -1.16, 1.18, -0.84, 1.32, -0.4, 1.18, 0.42, 1.10, 0.80, 1.18, 0.94, 0.98, 0.92, 0.6, 0.88, 0.32, 0.66, 0.08]), who.dark, HAIR)
  else if (who.hair === 'mantle') { const c = who.cloth[0]; s.fill(C([0.02, -0.075, -0.52, -0.05, -0.95, 0.10, -1.12, 0.40, -1.10, 0.82, -1.5, 1.42, 1.36, 1.42, 1.02, 0.92, 1.0, 0.46, 0.88, 0.12, 0.52, -0.05], true, [5, 6]), shade(c, -0.10), { mat: Material.cloth, bulge: 0.5, detail: 0.25 }) }
}

/** The head's own hair, and the ear that looks out of it. */
function hair(s: Dusk, k: number, who: Bust, C: Draw, at: (u: number, v: number) => [number, number], F: Flesh, V: number, z: { d: number; W: number; H: number; w: number; ve: number; hl: number; big: boolean; fine: boolean }) {
  const { d, H, w, ve, hl, big, fine } = z, D = who.dark, curls = who.hair === 'crop', cap = who.hair === 'cap', hood = who.hair === 'mantle', part = between(k, 121, 0.0, 0.3), blue = hex('#2c6f8c'), mass = s.volume()
  // from the near ear over the crown to the far temple, and back along the brow
  const outer = curls ? [-0.68, ve + 0.085, -0.84, ve + 0.06, -0.97, ve - 0.06, -1.0, 0.34, -0.95, 0.18, -0.76, 0.07, -0.40, 0.0, 0.05, -0.012, 0.48, 0.012, 0.79, 0.09, 0.93, 0.22, 0.91, 0.36, 0.79, ve - 0.05] : hood ? [-0.74, ve + 0.12, -0.86, ve - 0.08, -0.82, 0.20, -0.56, 0.08, 0, 0.05, 0.46, 0.08, 0.76, 0.20, 0.82, ve - 0.12, 0.75, ve - 0.05] : [-0.70, ve + 0.14, -0.90, ve + 0.06, -1.0, ve - 0.10, -0.96, 0.24, -0.79, 0.09, -0.44, 0.005, 0.0, -0.015, 0.42, 0.01, 0.71, 0.10, 0.84, 0.23, 0.84, ve - 0.14, 0.76, ve - 0.06]
  const inner = curls || cap ? [0.735, ve - 0.10, 0.70, hl + 0.10, 0.60, hl + 0.030, 0.36, hl, 0.08, hl - 0.012, -0.20, hl + 0.008, -0.40, hl + 0.055, -0.48, hl + 0.13, -0.51, ve - 0.07, -0.575, ve - 0.025, -0.60, ve + 0.05] : [0.72, ve - 0.10, 0.69, hl + 0.10, 0.54, hl + 0.018, part + 0.18, hl - 0.055, part, hl - 0.085, part - 0.22, hl - 0.045, -0.34, hl + 0.045, -0.52, ve - 0.12, -0.61, ve - 0.04, -0.64, ve + 0.05]
  /** a row of locks along a line */
  const lumps = (p: Poly, count: number, a: number, j: number): Poly => { const f = chance(k, j); return beside(p, (t) => -d * a * Math.abs(Math.sin(Math.PI * (count * t + f))) ** 0.6 * (0.62 + 0.38 * Math.sin(t * 17 + f * 9)) * Math.min(1, 9 * t, 9 * (1 - t))) }
  const over0 = C(outer, false, [], 8), brow0 = C(inner, false, [], 8), over = over0, brow = curls ? lumps(brow0, 8, H * 0.016, 131) : brow0, back = flipped(brow0)
  // it grows out of the skin: a rubbed shadow under it
  s.line(beside(brow0, -d * H * 0.012), w * 6, mix(F.shade, D, 0.35), { key: key(k, 187), dry: -1, alpha: 0.5, taper: 0.5 })
  if (!cap) s.fill([...over, ...brow], D, { ...HAIR, part: mass })
  /** a line that runs with the hair or the cloth, q of the way from one edge to the other */
  const run = (p: Poly, r: Poly, q: number, a: number, z: number, wave: number, f: number): Poly => { const o: Poly = []; for (let i = 0; i <= 8; i++) { const t = lerp(a, z, i / 8), [x0, y0] = along(p, t), [x1, y1] = along(r, t); o.push(lerp(x0, x1, q) + Math.sin(i * 1.7 + f) * wave, lerp(y0, y1, q) + Math.cos(i * 1.7 + f) * wave) } return curve(o) }
  if (fine && !cap) {
    if (curls) for (const [row, q, count] of [[0, 0.16, 11], [1, 0.52, 7], [2, 0.86, 8]] as const) for (let i = 0; i < count; i++) {
      // locks: they make the outline of the mass, and a dull blue light lies along each on the side of the lamp
      const j = row * 20 + i, t = clamp((i + between(k, 140 + j, 0.25, 0.75)) / count, 0.04, 0.95), [x0, y0] = along(over0, t), [x1, y1] = along(back, t), u = q + between(k, 200 + j, -0.08, 0.08), x = lerp(x0, x1, u), y = lerp(y0, y1, u), r = H * [0.062, 0.058, 0.036][row]! * between(k, 260 + j, 0.8, 1.25), a = Math.atan2(-1, -s.lee * 0.8) + between(k, 320 + j, -0.5, 0.5), o: Poly = []
      s.fill(oval(x, y, r, r * between(k, 380 + j, 0.62, 0.9), between(k, 390 + j, 0, 3)), mix(D, blue, 0.09 * chance(k, 440 + j)), { ...HAIR, bulge: 0.18, part: mass })
      for (let n = -2; n <= 2; n++) o.push(x + Math.cos(a + n * 0.42) * r * 0.55, y + Math.sin(a + n * 0.42) * r * 0.5)
      if (chance(k, 500 + j) < 0.75) s.line(curve(o), r * between(k, 510 + j, 0.7, 1.3), mix(D, blue, between(k, 560 + j, 0.35, 0.8)), { key: key(k, 620 + j), alpha: 0.3, dry: -1, taper: 0.5 })
      if (big && chance(k, 530 + j) < 0.6) s.line(curve(o.map((v, n) => (n & 1 ? y + (v - y) * 1.35 : x + (v - x) * 1.35))), w * between(k, 540 + j, 0.7, 1.8), hex('#0a1822'), { key: key(k, 700 + j), alpha: 0.55, dry: 0.4, taper: 0.9, swell: 0.6 })
    }
    else for (let i = 0; i < (big ? 11 : 5); i++) { const q = lerp(0.12, 0.9, (i + 0.5) / (big ? 11 : 5)), a = between(k, 140 + i, 0.04, 0.4); s.line(run(over0, back, q, a, a + between(k, 170 + i, 0.25, 0.55), H * 0.004, i), w * between(k, 260 + i, 1.0, 3.4), i % 3 === 2 ? hex('#0a1822') : mix(D, blue, between(k, 290 + i, 0.3, 0.75)), { key: key(k, 320 + i), alpha: 0.6, dry: 0.6, taper: 0.9, swell: 0.8 }) }
    if (!curls) for (let i = 0; i < 5; i++) { const t = between(k, 350 + i, 0.15, 0.9), [x, y, g] = along(brow0, t); s.line(curve([x, y, x + Math.cos(g + d * -0.7) * H * 0.02, y + Math.sin(g + d * -0.7) * H * 0.02, x + Math.cos(g + d * -0.3) * H * 0.045, y + Math.sin(g + d * -0.3) * H * 0.045]), w * 0.8, D, { key: key(k, 360 + i), taper: 0.95, dry: 0.4, alpha: 0.7 }) }
  }
  // no knife cut between hair and skin
  if (!cap) s.line(brow, w * 2.6, D, { key: key(k, 159), alpha: 0.75, dry: 0.45, taper: 0.4, swell: 0.6 })
  if (!cap && !hood && !curls) s.edge(over, w * 0.9, { key: key(k, 160), alpha: 0.6 })
  if (who.hair !== 'long' && !hood) {
    const v = ve + 0.045, lit = z.d * -s.lee < 0
    s.fill(C([-0.585, v - 0.050, -0.65, v - 0.078, -0.725, v - 0.072, -0.770, v - 0.028, -0.745, v + 0.022, -0.69, v + 0.066, -0.635, v + 0.080, -0.59, v + 0.05]), lit ? F.half : F.base, { mat: Material.skin, part: V, bulge: 0.4, detail: 0.7, to: lit ? F.shade : F.half, grad: [...at(-0.78, v), ...at(-0.6, v)] })
    if (fine) { s.line(C([-0.655, v - 0.046, -0.71, v - 0.040, -0.722, v - 0.006, -0.69, v + 0.018, -0.672, v + 0.044], false), H * 0.022, F.shade, { key: key(k, 163), alpha: 0.8, dry: 0.15, taper: 0.7 }); s.edge(C([-0.66, v - 0.058, -0.735, v - 0.050, -0.742, v - 0.008, -0.70, v + 0.012, -0.685, v + 0.040], false), w * 0.8, { key: key(k, 161), alpha: 0.8, taper: 0.7 }) }
    s.edge(C([-0.60, v - 0.053, -0.655, v - 0.082, -0.73, v - 0.076, -0.776, v - 0.028, -0.75, v + 0.024, -0.69, v + 0.070, -0.63, v + 0.084], false), w * 0.9, { key: key(k, 162) })
  }
  if (cap) {
    // hair at the nape and the temple, and a soft cap pulled over it
    s.fill([...C([-0.65, ve + 0.08, -0.78, ve + 0.05, -0.88, ve - 0.08, -0.92, 0.27, -0.5, 0.17, 0.6, 0.16, 0.86, 0.23, 0.82, ve - 0.15], false), ...brow0], D, HAIR)
    const c = mix(D, mix(who.cloth[0], who.cloth[1], 0.3), 0.5), cloth = { mat: Material.cloth, bulge: 0.6, detail: 0.3, part: s.volume() } as const, q = C([-0.98, 0.262, -1.07, 0.14, -0.88, 0.0, -0.28, -0.062, 0.44, -0.045, 0.95, 0.04, 1.01, 0.175, 0.74, 0.20, 0.2, 0.168, -0.36, 0.182, -0.76, 0.228], true, [0, 6])
    s.fill(q, shade(c, 0.03), { ...cloth, to: shade(c, -0.10), grad: [...at(-0.8 * s.lee * d, 0), ...at(0.9 * s.lee * d, 0.1)] })
    s.fill(C([-0.99, 0.262, -0.76, 0.215, -0.36, 0.168, 0.2, 0.153, 0.74, 0.186, 1.0, 0.165, 0.93, 0.235, 0.7, 0.245, 0.2, 0.214, -0.36, 0.230, -0.74, 0.278, -0.94, 0.312], true, [0, 5, 6, 11]), mix(D, c, 0.25), { mat: Material.cloth, detail: 0.6 })
    s.edge([...q, q[0]!, q[1]!], w * 1.1, { key: key(k, 120), taper: 0 }); for (const t of [-0.6, -0.05, 0.5]) s.edge(C([t * 0.8, -0.01, t * 1.05, 0.06, t * 1.0, 0.14], false), w * 0.9, { key: key(k, 122 + Math.round(t * 10)), alpha: 0.4, taper: 0.9 })
  }
  if (hood) {
    // the shawl comes forward over the hair and falls straight down beside the cheeks
    const c = who.cloth[0], V2 = s.volume(), rim = C([-1.42, 1.40, -1.08, 0.86, -1.10, 0.42, -0.94, 0.12, -0.52, -0.045, 0.02, -0.07, 0.52, -0.045, 0.87, 0.13, 0.98, 0.46, 1.0, 0.92, 1.30, 1.40], false), edge = C([0.72, 1.24, 0.83, 0.88, 0.83, 0.52, 0.76, 0.27, 0.50, 0.13, 0.02, 0.085, -0.50, 0.125, -0.79, 0.28, -0.88, 0.52, -0.84, 0.90, -0.70, 1.26], false), hem = flipped(edge)
    s.fill([...rim, ...edge], shade(c, 0.05), { mat: Material.cloth, bulge: 0.7, detail: 0.35, part: V2, to: shade(c, -0.09), grad: [...at(-0.9 * s.lee * d, 0.3), ...at(1.0 * s.lee * d, 0.5)] })
    for (let i = 0; i < 7; i++) { const a = between(k, 400 + i, 0.02, 0.7); s.line(run(rim, hem, between(k, 410 + i, 0.2, 0.8), a, a + between(k, 420 + i, 0.14, 0.3), 0, 0), H * between(k, 430 + i, 0.012, 0.034), shade(c, i % 3 ? -0.13 : 0.11), { key: key(k, 440 + i), alpha: 0.7, dry: 0.4, taper: 0.8, swell: 0.7 }) }
    s.edge(rim, w * 1.2, { key: key(k, 103) }); s.edge(edge, w * 1.05, { key: key(k, 104), alpha: 0.8 })
  }
}

/** Narrow shoulders in a coat or a shawl, a long neck, and now and then a hand holding the cloth shut. */
export function shoulders(s: Dusk, k: number, at: (u: number, v: number) => [number, number], W: number, H: number, d: number, e: number, F: Flesh, who: Bust, w: number, [foot, wide]: [number, number]) {
  const [nx, ny] = at(-0.08, 1.0), sh = Math.min(W * 0.98, 470, wide / 1.13), y = ny + H * 0.10, main = who.cloth[0], other = who.cloth[1], lee = s.lee, X = (u: number) => nx + u * sh, V = s.volume(), cloth = { mat: Material.cloth, part: V, bulge: 0.75, detail: 0.2 } as const
  // neck first, then the coat over it
  const nw = Math.min(W * 0.225, sh * 0.25), neck: Poly = curve([nx - nw * 0.98, ny - H * 0.2, nx + nw * 0.98, ny - H * 0.2, nx + nw * 1.0, y, nx + nw * 1.5, y + H * 0.10, nx, y + H * 0.36, nx - nw * 1.5, y + H * 0.10, nx - nw * 1.0, y], true, 4, new Set([0, 1, 4]))
  const throat = { mat: Material.skin, bulge: 0.6, part: s.volume() }
  s.fill(neck, mix(F.base, F.half, 0.4), { ...throat, detail: 0.5, to: F.shade, grad: [nx - lee * nw, y, nx + lee * nw * 0.8, y] })
  for (const j of [-1, 1]) s.edge(curve([nx + j * nw * 0.98, ny - H * 0.1, nx + j * nw * 0.98, y - H * 0.02, nx + j * nw * 1.3, y + H * 0.08]), w * 1.1, { key: key(k, 172 + j), alpha: 0.8, taper: 0.4 })
  // the jaw's own shadow falls across it, longer on the far side of the lamp
  for (const [i, g] of [0.05, 0.022, 0].entries()) s.fill(curve([nx - lee * nw, ny - H * 0.2, nx + lee * nw, ny - H * 0.2, nx + lee * nw * 1.02, y + H * (0.03 + g), nx + lee * nw * 0.45, ny + H * (0.085 + g), nx - lee * nw * 0.3, ny + H * (0.035 + g), nx - lee * nw * 1.0, ny + H * (0.0 + g)], true, 4, new Set([0, 1, 2, 5])), mix(F.half, mix(F.shade, F.deep, 0.35), (i + 1) / 3), { ...throat, detail: 0.32 })
  s.edge(curve([nx + lee * nw * 0.55, ny + H * 0.05, nx + lee * nw * 0.30, y + H * 0.06, nx + lee * nw * 0.08, y + H * 0.15]), w * 0.9, { key: key(k, 170), alpha: 0.6 })
  const drop = between(k, 171, 0.0, 0.05) * H, body = curve([X(-0.24), y - H * 0.005, X(-0.6), y + H * 0.12 + drop, X(-0.94), y + H * 0.32, X(-1.12), foot, X(1.12), foot, X(0.94), y + H * 0.30, X(0.6), y + H * 0.10 - drop, X(0.24), y - H * 0.01, X(0.12), y + H * 0.12, X(0.0), y + H * 0.24, X(-0.12), y + H * 0.12], true, 5, new Set([0, 3, 4, 7, 9]))
  s.fill(body, shade(main, 0.03), { ...cloth, to: shade(main, -0.12), grad: [X(-lee), y, X(lee), y + H * 0.3] })
  // folds fall from the shoulders toward the hands
  for (let i = 0; i < 7; i++) { const t = -0.86 + i * 0.28 + between(k, 180 + i, -0.05, 0.05), dark = (i + (lee > 0 ? 1 : 0)) % 2 === 0; s.fill(leaf(X(t * 0.62), y + H * (0.10 + 0.13 * Math.abs(t)), X(t * 0.9 - d * 0.08), foot, sh * between(k, 190 + i, 0.05, 0.12), 0.55, 9), shade(main, dark ? -0.13 : 0.075), { ...cloth, detail: 0.3, flow: { mode: 'angle', at: [Math.PI / 2 + t * 0.25], force: 0.7 } }) }
  if (who.hair !== 'mantle') {
    // a collar turned up against the cold
    for (const j of [-1, 1]) { const p = curve([X(j * 0.225), y - H * 0.065, X(j * 0.36), y - H * 0.02, X(j * 0.50), y + H * 0.14, X(j * 0.12), y + H * 0.41, X(-j * 0.03), y + H * 0.27, X(j * 0.15), y + H * 0.10], true, 4, new Set([0, 3, 4])); s.fill(p, j === lee ? shade(main, -0.07) : mix(main, other, 0.35), { ...cloth, detail: 0.4 }); s.edge([...p, p[0]!, p[1]!], w * 0.95, { key: key(k, 200 + j), alpha: 0.8 }) }
  } else for (const j of [1, -1]) { const p = curve([X(j * 0.30), y - H * 0.12, X(j * 0.62), y + H * 0.08, X(j * 0.2), y + H * 0.42, X(-j * 0.18), y + H * 0.62, X(-j * 0.06), y + H * 0.36, X(j * 0.1), y + H * 0.16], true, 4, new Set([0, 3])); s.fill(p, j === lee ? shade(main, -0.05) : shade(main, 0.07), { ...cloth, detail: 0.35 }); s.edge([...p, p[0]!, p[1]!], w * 0.9, { key: key(k, 200 + j), alpha: 0.75 }) }
  s.edge(curve([X(-1.12), foot, X(-0.94), y + H * 0.32, X(-0.6), y + H * 0.12 + drop, X(-0.42), y + H * 0.055 + drop * 0.5]), w * 1.3, { key: key(k, 203) }); s.edge(curve([X(0.42), y + H * 0.05 - drop * 0.5, X(0.6), y + H * 0.10 - drop, X(0.94), y + H * 0.30, X(1.12), foot]), w * 1.3, { key: key(k, 204) })
  if (y + H * 0.42 < foot - 30 && chance(k, 205) < 0.7) { const j = -e * d || 1; hand(s, key(k, 206), X(j * 0.62), Math.min(foot - 30, y + H * 0.56), H * 0.46, Math.atan2(-H * 0.20, -j * sh * 0.5), j, F, w * 0.8) }
}
