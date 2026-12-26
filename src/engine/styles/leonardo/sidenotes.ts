/**
 * More of what stands in the margins of his sheets: joints and pulleys, a table top in perspective, a pitcher, wheels that
 * drive each other, and of beasts the hoof, the skull and one leg in three positions of a stride.
 */
import type { Path } from '../../types.ts'
import { clamp, ease, hash, hatch, lerp, trace, unit } from './hand.ts'
import { compass, rule } from './nature.ts'
import { GALL, type Ink, Mask } from './quill.ts'

export interface Pad { ink: Ink; light: readonly [number, number]; hand: { hatch: number; angle: number } }
type P = readonly [number, number]
export const SIDENOTES = ['joint', 'pulley', 'top', 'pitcher', 'gear', 'hoof', 'skull', 'stride', 'shell'] as const
export type Sidenote = (typeof SIDENOTES)[number]

export function sidenote(m: Pad, what: Sidenote, x: number, y: number, r: number, s: number) {
  const { ink, light, hand } = m, nib = (w: number, load: number, n = 0) => ({ w, load, color: GALL, mask: Mask.open, seed: hash(s, n) }), at = (u: number, v: number): P => [x + u * r, y + v * r]; let n = 0
  const line = (q: readonly P[], w = 0.8, load = 1.4, press: number[] = [0.6, 1, 0.7]) => trace(ink, q.flat(), nib(w, load, ++n), press, 3, 0.5)
  const to = (a: P, b: P, w = 0.8, load = 1.4) => rule(ink, a[0], a[1], b[0], b[1], nib(w, load, ++n), 1.5)
  const shade = (q: readonly P[], deep: number, angle = (hand.angle * Math.PI) / 180, tone?: (u: number, v: number) => number, pitch = 4.2) => hatch(ink, [new Float32Array(q.flat()) as Path], false, { angle, pitch, w: hand.hatch * 0.7, mask: Mask.open, seed: hash(s, ++n), light: [light[0], light[1]], len: 60, tone: tone ? (X: number, Y: number) => deep * tone((X - x) / r, (Y - y) / r) : () => deep } as Parameters<typeof hatch>[3])
  const ring = (c: P, rx: number, ry: number, k = 36, a0 = 0, a1 = Math.PI * 2): P[] => Array.from({ length: k + 1 }, (_, i) => { const a = lerp(a0, a1, i / k); return [c[0] + Math.cos(a) * rx, c[1] + Math.sin(a) * ry] })
  /* a squared timber: the near face, the top and the side that lies in the shade */
  const timber = (a: P, along: P, up: P, deep: P) => {
    const add = (...v: P[]): P => v.reduce((q, w) => [q[0] + w[0], q[1] + w[1]] as const, [0, 0] as P), b = add(a, along), c = add(b, up), d = add(a, up), e = add(d, deep), f = add(c, deep), g = add(b, deep)
    to(a, b, 0.95, 1.6); to(b, c); to(c, d, 0.7); to(d, a); to(d, e, 0.6); to(e, f, 0.6); to(f, c, 0.6); to(f, g, 0.7); to(g, b, 0.9, 1.6); shade([b, c, f, g], 0.85, 1.35)
    for (let i = 0; i < 3; i++) { const t = 0.25 + 0.25 * i + 0.08 * unit(s, n, i), h = 0.1 + 0.3 * unit(s, n, i, 2); to(add(a, [along[0] * h, along[1] * h], [up[0] * t, up[1] * t]), add(a, [along[0] * (h + 0.45), along[1] * (h + 0.45)], [up[0] * t, up[1] * t]), 0.35, 0.8) }
  }
  if (what === 'joint') {
    // the post with its mortise, the rail drawn a little out of it, and the peg that will hold both
    const post = at(-0.62, 0.92); timber(post, [0, -r * 1.78], [r * 0.34, 0], [r * 0.16, -r * 0.10]); const hole = [at(-0.21, -0.33), at(-0.12, -0.39), at(-0.12, -0.03), at(-0.21, 0.03)]; for (let i = 0; i < 4; i++) to(hole[i]!, hole[(i + 1) % 4]!, 0.7, 1.6); shade(hole, 1.5, 1.2, undefined, 2.4)
    timber(at(0.02, 0.02), [r * 0.26, 0], [0, -r * 0.24], [r * 0.07, -r * 0.05]); timber(at(0.26, 0.16), [r * 0.70, 0], [0, -r * 0.52], [r * 0.10, -r * 0.08])
    compass(ink, ...at(0.14, -0.10), r * 0.035, nib(0.6, 1.6, 90)); compass(ink, ...at(-0.45, -0.17), r * 0.035, nib(0.6, 1.6, 91))
    line([at(0.10, -0.72), at(0.10, -0.42)], 0.7); line([at(0.18, -0.72), at(0.17, -0.42)], 0.95, 1.7); line(ring(at(0.14, -0.73), r * 0.045, r * 0.022, 12)); line([at(0.10, -0.42), at(0.135, -0.38), at(0.17, -0.42)]); for (let i = 0; i < 4; i++) to(at(0.14, -0.33 + i * 0.05), at(0.14, -0.305 + i * 0.05), 0.4, 0.9)
  } else if (what === 'pulley') {
    // two wheels, one rope: the weight hangs from the lower one and weighs only half
    to(at(-0.62, -0.92), at(0.62, -0.92), 1.0, 1.7); to(at(-0.62, -0.84), at(0.62, -0.84), 0.6); for (let i = 0; i < 13; i++) to(at(-0.58 + i * 0.095, -0.92), at(-0.63 + i * 0.095, -1.0), 0.4, 0.9)
    for (const [c, R] of [[at(0, -0.46), r * 0.25], [at(-0.13, 0.22), r * 0.16]] as const) { compass(ink, c[0], c[1], R, nib(0.95, 1.6, 60 + R)); compass(ink, c[0], c[1], R * 0.86, nib(0.5, 1, 61 + R)); compass(ink, c[0], c[1], R * 0.14, nib(0.8, 1.8, 62 + R)); for (let i = 0; i < 6; i++) { const a = i * 1.047 + 0.3; to([c[0] + Math.cos(a) * R * 0.2, c[1] + Math.sin(a) * R * 0.2], [c[0] + Math.cos(a) * R * 0.84, c[1] + Math.sin(a) * R * 0.84], 0.45, 1) } shade(ring(c, R, R, 24), 0.9, undefined, (u, v) => ease(0.15, 0.95, -((u * r + x - c[0]) * light[0] + (v * r + y - c[1]) * light[1]) / R)) }
    for (const d of [-0.03, 0.03]) to(at(d, -0.84), at(d, -0.46), 0.7)
    for (const d of [0, 0.022]) { to(at(0.25 + d, -0.46), at(0.27 + d, 0.78), 0.45, 1.1); to(at(-0.25 - d, -0.46), at(-0.27 - d, 0.22), 0.45, 1.1); to(at(0.01 + d, 0.20), at(0.01 + d, -0.20), 0.45, 1.1) } for (let i = 0; i < 26; i++) to(at(0.25 + i * 0.0008, -0.42 + i * 0.045), at(0.275 + i * 0.0008, -0.44 + i * 0.045), 0.35, 0.9)
    line([at(-0.13, 0.22), at(-0.13, 0.46), at(-0.08, 0.50), at(-0.12, 0.55), at(-0.17, 0.51)], 0.8, 1.6); const bob: P[] = [at(-0.18, 0.56), at(-0.08, 0.56), at(0.05, 0.92), at(-0.31, 0.92)]; for (let i = 0; i < 4; i++) to(bob[i]!, bob[(i + 1) % 4]!, 0.9, 1.6); shade(bob, 1.2, undefined, (u) => ease(-0.30, 0.05, u)); line(ring(at(0.29, 0.83), r * 0.05, r * 0.06, 14), 0.8, 1.6)
  } else if (what === 'top') {
    // how a square top is foreshortened: every line of depth runs to one point, and the diagonal finds the rest
    const eye = at(0.10, -0.78), a = at(-0.92, 0.80), b = at(0.88, 0.80), depth = 0.56, on = (p: P, t: number): P => [lerp(p[0], eye[0], t), lerp(p[1], eye[1], t)], row = (t: number) => { const k = 0.9 * t; return depth * (k * 1.9) / (1 + k) }
    to(at(-1, -0.78), at(1, -0.78), 0.45, 0.8); compass(ink, eye[0], eye[1], r * 0.022, nib(0.8, 1.8, 80)); for (let i = 0; i <= 6; i++) { const p: P = [lerp(a[0], b[0], i / 6), a[1]]; to(p, on(p, row(1)), i % 6 ? 0.5 : 0.9, i % 6 ? 1.1 : 1.6); to(on(p, row(1)), on(p, 0.97), 0.3, 0.6) }
    for (let j = 0; j <= 6; j++) { const t = row(j / 6); to(on(a, t), on(b, t), j % 6 ? 0.5 : 0.9, j % 6 ? 1.1 : 1.6) } to(a, on(b, row(1)), 0.4, 0.9)
    for (const p of [a, b]) to(p, [p[0], p[1] + r * 0.10], 0.8); to([a[0], a[1] + r * 0.10], [b[0], b[1] + r * 0.10], 0.9, 1.6); shade([a, b, [b[0], b[1] + r * 0.10], [a[0], a[1] + r * 0.10]], 0.9, 1.3)
    for (let j = 0; j < 6; j++) for (let i = j % 2; i < 6; i += 2) if (unit(s, i, j) < 0.7) { const t0 = row(j / 6), t1 = row((j + 1) / 6), p: P = [lerp(a[0], b[0], i / 6), a[1]], q: P = [lerp(a[0], b[0], (i + 1) / 6), a[1]]; shade([on(p, t0), on(q, t0), on(q, t1), on(p, t1)], 0.55, 0.12) }
  } else if (what === 'pitcher') {
    const w = [0.26, 0.24, 0.20, 0.19, 0.24, 0.38, 0.49, 0.53, 0.50, 0.41, 0.30, 0.24, 0.26, 0.31], Y = (i: number) => lerp(-0.82, 0.86, i / (w.length - 1)), L = w.map((q, i) => at(-0.10 - q, Y(i))), R = w.map((q, i) => at(-0.10 + q, Y(i))); line(L, 0.8, 1.4, [0.7, 1, 0.8, 1]); line(R, 1.15, 1.8, [0.7, 1, 1.2, 0.9])
    line(ring(at(-0.10, -0.82), r * 0.26, r * 0.06), 0.7); line([at(-0.36, -0.82), at(-0.46, -0.90), at(-0.30, -0.70)], 0.7); line(ring(at(-0.10, 0.86), r * 0.31, r * 0.07, 20, 0, Math.PI), 1.1, 1.7); for (const [i, k] of [[3, 0.19], [6, 0.49], [10, 0.30]] as const) line(ring(at(-0.10, Y(i)), r * k, r * k * 0.2, 20, 0.05, Math.PI - 0.05), 0.42, 1)
    line([at(0.10, -0.60), at(0.40, -0.72), at(0.62, -0.50), at(0.58, -0.10), at(0.41, 0.08)], 0.9, 1.6, [0.6, 1, 1, 0.6]); line([at(0.10, -0.50), at(0.36, -0.60), at(0.52, -0.44), at(0.49, -0.12), at(0.36, 0.0)], 0.6)
    shade([...L, ...R.slice().reverse()], 1.0, undefined, (u, v) => { const k = clamp((v + 0.82) / 1.68) * (w.length - 1), i = Math.floor(k), q = lerp(w[i]!, w[Math.min(w.length - 1, i + 1)]!, k - i); return ease(0.05, 0.95, ((u + 0.10) / q) * -Math.sign(light[0] || -1)) })
  } else if (what === 'gear') {
    const wheel = (c: P, R: number, teeth: number, off: number) => { const q: P[] = []; for (let i = 0; i < teeth; i++) for (const [d, k] of [[-0.25, 0.86], [-0.17, 1], [0.17, 1], [0.25, 0.86]] as const) { const a = ((i + d + off) / teeth) * Math.PI * 2; q.push([c[0] + Math.cos(a) * R * k, c[1] + Math.sin(a) * R * k]) } for (let i = 0; i < q.length; i++) to(q[i]!, q[(i + 1) % q.length]!, 0.72, 1.4); compass(ink, c[0], c[1], R * 0.70, nib(0.6, 1.2, 70 + teeth)); compass(ink, c[0], c[1], R * 0.13, nib(0.9, 1.8, 71 + teeth)); for (let i = 0; i < 4; i++) for (const e of [-0.09, 0.09]) { const a = (i * Math.PI) / 2 + 0.4 + off; to([c[0] + Math.cos(a + e * 2) * R * 0.16, c[1] + Math.sin(a + e * 2) * R * 0.16], [c[0] + Math.cos(a + e) * R * 0.69, c[1] + Math.sin(a + e) * R * 0.69], 0.5, 1.1) } shade(ring(c, R * 0.86, R * 0.86, 30), 0.8, undefined, (u, v) => ease(0.2, 0.9, -((u * r + x - c[0]) * light[0] + (v * r + y - c[1]) * light[1]) / R)) }
    wheel(at(-0.28, 0.16), r * 0.64, 18, 0); wheel(at(0.545, -0.36), r * 0.33, 9, 0.62)
    to(at(-0.28, 0.16), at(0.545, -0.36), 0.35, 0.7)
  } else if (what === 'hoof') {
    // the pastern comes down, the crown is a band of hair, the horn slopes like a cut cone
    line([at(-0.22, -0.95), at(-0.30, -0.62), at(-0.42, -0.42), at(-0.36, -0.20), at(-0.22, -0.02)], 0.9); line([at(0.16, -0.95), at(0.14, -0.62), at(0.26, -0.40), at(0.30, -0.14), at(0.36, 0.0)], 0.8)
    line([at(-0.24, 0.0), at(0.05, 0.10), at(0.38, 0.02)], 0.9, 1.6); line([at(-0.24, 0.0), at(-0.42, 0.36), at(-0.60, 0.74)], 1.1, 1.8); line([at(0.38, 0.02), at(0.47, 0.34), at(0.54, 0.70)], 1.0, 1.7); line([at(-0.60, 0.74), at(-0.10, 0.86), at(0.54, 0.70)], 1.25, 1.9)
    for (let i = 0; i < 4; i++) { const t = 0.22 + i * 0.19; line([at(lerp(-0.24, -0.60, t), lerp(0, 0.74, t)), at(lerp(0.05, -0.10, t), lerp(0.10, 0.86, t)), at(lerp(0.38, 0.54, t), lerp(0.02, 0.70, t))], 0.36, 0.85) }
    for (let i = 0; i < 17; i++) { const t = (i + 0.5) / 17, X = lerp(-0.24, 0.38, t), Yy = 0.02 + 0.08 * Math.sin(t * Math.PI); line([at(X, Yy - 0.10 - 0.05 * unit(s, i)), at(X + 0.01, Yy + 0.02), at(X + 0.03 * (t - 0.5), Yy + 0.10 + 0.05 * unit(s, i, 2))], 0.42, 1.1) }
    shade([at(-0.24, 0.02), at(0.05, 0.12), at(0.38, 0.04), at(0.54, 0.70), at(-0.10, 0.86), at(-0.60, 0.74)], 1.1, 1.25, (u) => ease(-0.05, 0.50, u * -Math.sign(light[0] || -1))); shade([at(-0.22, -0.95), at(0.16, -0.95), at(0.14, -0.62), at(0.30, -0.14), at(0.36, 0), at(0.05, 0.08), at(-0.24, 0), at(-0.40, -0.40)], 0.9, undefined, (u) => ease(-0.10, 0.30, u * -Math.sign(light[0] || -1)))
    for (let i = 0; i < 7; i++) line([at(0.24 + 0.01 * i, -0.36 + 0.03 * i), at(0.36 + 0.01 * i, -0.26 + 0.045 * i), at(0.40, -0.14 + 0.05 * i)], 0.4, 1, [1, 0.6, 0.1])
  } else if (what === 'skull') {
    // a horse's skull from the side
    const top: P[] = [at(0.80, -0.30), at(0.62, -0.52), at(0.34, -0.55), at(0.02, -0.42), at(-0.40, -0.16), at(-0.78, 0.06), at(-0.94, 0.20)], jaw: P[] = [at(0.80, -0.30), at(0.86, -0.06), at(0.80, 0.30), at(0.58, 0.46), at(0.22, 0.38), at(-0.20, 0.34), at(-0.62, 0.40), at(-0.92, 0.34)]
    line(top, 0.95, 1.6); line([at(-0.94, 0.20), at(-0.90, 0.28), at(-0.66, 0.24), at(-0.20, 0.14), at(0.24, 0.10), at(0.52, 0.02)], 0.8); line(jaw, 1.1, 1.8, [0.7, 1, 1.2, 1, 0.8]); line([at(-0.92, 0.34), at(-0.88, 0.29), at(-0.60, 0.29), at(-0.16, 0.20), at(0.26, 0.16)], 0.6)
    const eye = ring(at(0.34, -0.26), r * 0.13, r * 0.115, 24); line(eye, 0.95, 1.7); shade(eye, 1.6, undefined, undefined, 2.4); line([at(0.18, -0.12), at(0.40, -0.09), at(0.72, -0.20)], 0.7); line([at(-0.76, 0.08), at(-0.56, -0.02), at(-0.46, 0.04), at(-0.62, 0.12), at(-0.76, 0.08)], 0.8, 1.6); shade([at(-0.76, 0.08), at(-0.56, -0.02), at(-0.46, 0.04), at(-0.62, 0.12)], 1.5, undefined, undefined, 2.4)
    for (let i = 0; i < 8; i++) { const X = -0.24 + i * 0.066, Yy = 0.15 - i * 0.008; to(at(X, Yy - 0.05), at(X + 0.005, Yy + 0.06), 0.55, 1.3) } for (let i = 0; i < 4; i++) to(at(-0.88 + i * 0.045, 0.20), at(-0.89 + i * 0.05, 0.31), 0.55, 1.3)
    shade([...top, ...jaw.slice().reverse()], 0.95, undefined, (u, v) => ease(0.00, 0.45, v - 0.10 * u) * 0.9 + 0.5 * ease(0.15, 0, Math.hypot(u - 0.52, (v + 0.02) * 1.4))); line([at(0.64, -0.16), at(0.68, 0.06), at(0.58, 0.28)], 0.42, 1)
  } else if (what === 'stride') {
    // one hind leg thrice, and the arcs its joints describe
    const hip = at(0.06, -0.88); for (const [i, [a, b, c, d]] of ([[-0.52, 0.55, -0.35, 0.20], [-0.10, 0.62, -0.06, 0.05], [0.34, 0.95, 0.30, 0.75]] as const).entries()) {
      const step = (p: P, t: number, l: number): P => [p[0] + Math.sin(t) * l * r, p[1] + Math.cos(t) * l * r], k = step(hip, a, 0.52), h = step(k, b, 0.50), f = step(h, c, 0.50), e = step(f, d, 0.17), light_ = i === 1 ? 1 : 0.62, wide = [0.17, 0.085, 0.05, 0.042, 0.055]
      const chain = [hip, k, h, f, e]; for (const g of [-1, 1]) line(chain.map((p, j) => { const q = chain[Math.min(j + 1, 4)]!, o = chain[Math.max(j - 1, 0)]!, L = Math.hypot(q[0] - o[0], q[1] - o[1]) || 1; return [p[0] + (g * (q[1] - o[1]) * wide[j]! * r) / L, p[1] - (g * (q[0] - o[0]) * wide[j]! * r) / L] as P }), (g < 0 ? 0.9 : 0.65) * light_, 1.5 * light_, [0.4, 1, 0.9, 1, 0.9])
      const u = (d + c) / 2, X = Math.cos(u) * r, Z = -Math.sin(u) * r; to([e[0] - X * 0.06, e[1] - Z * 0.06], [e[0] + X * 0.08 + Math.sin(u) * r * 0.10, e[1] + Z * 0.08 + Math.cos(u) * r * 0.10], 0.8 * light_); to([e[0] + X * 0.05, e[1] + Z * 0.05], [e[0] + X * 0.15 + Math.sin(u) * r * 0.10, e[1] + Z * 0.15 + Math.cos(u) * r * 0.10], 0.8 * light_); to([e[0] + X * 0.07 + Math.sin(u) * r * 0.10, e[1] + Z * 0.07 + Math.cos(u) * r * 0.10], [e[0] + X * 0.16 + Math.sin(u) * r * 0.10, e[1] + Z * 0.16 + Math.cos(u) * r * 0.10], 1.1 * light_, 1.7)
      for (const p of [k, h, f]) compass(ink, p[0], p[1], r * 0.022, nib(0.6, 1.5 * light_, 40 + i)); if (i === 1) shade([hip, [k[0] + r * 0.12, k[1]], [h[0] + r * 0.07, h[1]], [h[0] - r * 0.06, h[1]], [k[0] - r * 0.1, k[1]]], 0.7)
    }
    for (const R of [0.52, 0.86]) compass(ink, hip[0], hip[1], r * R, nib(0.38, 0.6, 50 + R * 10), 0.75, 1.7); line([at(-0.34, -0.80), at(-0.06, -0.98), at(0.34, -0.94), at(0.62, -0.74)], 0.8)
  } else {
    // a shell: each turn as much wider than the last as that was wider than the one before
    const T = 3.1, c = at(-0.10, 0.02), on = (t: number, k: number): P => { const a = t * Math.PI * 2, R = r * 0.88 * Math.exp((t - T) * 0.62) * k; return [c[0] + Math.cos(a) * R, c[1] - Math.sin(a) * R * 0.94] }; line(Array.from({ length: 120 }, (_, i) => on((T * i) / 119, 1)), 0.95, 1.6, [0.4, 0.8, 1, 1.2])
    for (let i = 0; i < 34; i++) { const t = T - 0.045 - i * 0.052 - 0.0006 * i * i; if (t < 0.9) break; const p = on(t, 1), q = on(t - 1, 1); line([p, [lerp(p[0], q[0], 0.5) - (p[1] - q[1]) * 0.10, lerp(p[1], q[1], 0.5) + (p[0] - q[0]) * 0.10], q], 0.42, 1.05, [1, 0.7, 0.4]) }
    line([on(T, 1), at(0.62, -0.42), at(0.42, -0.36), on(T - 1, 1)], 0.8, 1.5); shade(ring(c, r * 0.8, r * 0.72), 0.75, undefined, (u, v) => ease(0.1, 0.9, -(u * light[0] + v * light[1]) / 0.75))
  }
}
