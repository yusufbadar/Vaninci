/**
 * Clothes. He dressed his people in few things, and each hangs from somewhere: a gown gathered under the breast, a tunic
 * held by a belt, a cloak that falls from the shoulders behind the legs, a puffed sleeve over a long one that wraps the
 * arm in rings (the Virgin with Saint Anne). The shapes are the same for pen, metal and brush; all lengths are shares of
 * the whole height, `u` across from the middle of the body and `h` down from the pit of the neck.
 */
import { box, path } from '../../shapes.ts'
import type { Path } from '../../types.ts'
import type { Limb, Line, P2 } from './body.ts'
import { along, clamp, curveAt, drift, ease, hash, lerp, type Nib, on, trace, unit } from './hand.ts'
import { inside } from './nature.ts'
import { GALL } from './quill.ts'
import type { Body } from './stance.ts'

export interface Fold { p: number[]; /** 0 a wrinkle .. 1 the whole cloth turns */ deep: number }
export interface Cloth { shape: Path; /** the lines of its edge, one by one */ edge: number[][]; folds: Fold[] }
export interface Attire {
  cloak: Cloth | null
  /** its two fronts, held together under the neck: right, and the left that lies over it */
  bands: Cloth[]
  gown: Cloth
  /** one long sleeve, or a puff and the long one that comes out of it, for every arm */
  sleeves: { side: number; upper: Cloth; lower: Cloth | null; to: number; /** the first piece of its edges: inside the gown it cannot be seen */ root: number[][] }[]
  /** neck and what the neckline leaves bare */
  chest: Path
  neckline: number[]
  hem: (t: number) => P2
  belt: number[]
  /** where the legs come out, in units of the board */
  below: number
}

type Row = readonly [h: number, l: number, r: number]
const rows = (l: readonly (readonly [number, number])[]): Row[] => l.map(([h, w]) => [h, w, w])
const TUNIC = rows([[-0.012, 0.036], [0.000, 0.066], [0.014, 0.096], [0.034, 0.112], [0.064, 0.108], [0.10, 0.102], [0.15, 0.092], [0.205, 0.080], [0.235, 0.092], [0.29, 0.106], [0.40, 0.119], [0.525, 0.130]])
const CHILD = rows([[-0.012, 0.040], [0.000, 0.060], [0.014, 0.076], [0.034, 0.086], [0.07, 0.082], [0.12, 0.077], [0.18, 0.075], [0.21, 0.084], [0.27, 0.095], [0.33, 0.104], [0.38, 0.112]])
const GOWN = rows([[0.000, 0.058], [0.012, 0.078], [0.032, 0.090], [0.062, 0.086], [0.095, 0.082], [0.130, 0.068], [0.160, 0.061], [0.20, 0.069], [0.26, 0.085], [0.34, 0.097], [0.50, 0.113], [0.68, 0.134], [0.812, 0.152]])

/** A smooth line through few points. */
export function smoothed(p: readonly number[], per: number): number[] { const o: number[] = [], n = (p.length / 2 - 1) * per; for (let i = 0; i <= n; i++) { curveAt(p, i / n); o.push(on.x, on.y) } return o }
const flip = (p: readonly number[]) => { const o: number[] = []; for (let i = p.length - 2; i >= 0; i -= 2) o.push(p[i]!, p[i + 1]!); return o }

/** The pieces of a line that nothing lies over. */
export function seen(p: readonly number[], over: readonly Path[], step = 3): { p: number[]; from: number; to: number }[] {
  const b = box(p as unknown as Path), near = over.filter((q) => { const c = box(q); return c.x < b.x + b.w + 1 && b.x < c.x + c.w + 1 && c.y < b.y + b.h + 1 && b.y < c.y + c.h + 1 })
  if (!near.length) return [{ p: [...p], from: 0, to: 1 }]
  let L = 0
  for (let i = 2; i < p.length; i += 2) L += Math.hypot(p[i]! - p[i - 2]!, p[i + 1]! - p[i - 1]!)
  const n = Math.max(4, Math.ceil(L / step)), out: { p: number[]; from: number; to: number }[] = []
  let run: number[] = [], from = 0
  const end = (t: number) => { if (run.length >= 6) out.push({ p: run, from, to: t }); run = [] }
  for (let i = 0; i <= n; i++) {
    const t = i / n
    curveAt(p, t)
    const x = on.x, y = on.y
    if (near.some((q) => inside(q, x, y))) { end(t - 1 / n); continue }
    if (!run.length) from = t
    run.push(x, y)
  }
  end(1)
  return out
}
/** The part of a list of pressures that belongs to a piece of the line. */
export const share = (press: readonly number[], from: number, to: number) => (from <= 0 && to >= 1 ? press : [0, 0.25, 0.5, 0.75, 1].map((t) => along(press, lerp(from, to, t))))

/** Cloth round a limb from s0 to s1, `wide` how far it stands off; it begins round, as a shoulder is, so that it closes with whatever it grows from. */
export function tube(m: Limb, s0: number, s1: number, wide: (s: number) => number, cap: boolean): { shape: Path; up: number[]; low: number[]; mouth: number[]; root: number[][] } {
  const n = Math.max(6, Math.round((s1 - s0) * 13)), up: number[] = [], low: number[] = [], round: number[] = []
  for (let i = 0; i <= n; i++) { const s = lerp(s0, s1, i / n); up.push(...m.at(s, 1, wide(s))); low.push(...m.at(s, -1, wide(s))) }
  if (cap) {
    const [cx, cy] = m.at(s0, 0), a0 = Math.atan2(low[1]! - cy, low[0]! - cx), r0 = Math.hypot(low[0]! - cx, low[1]! - cy), r1 = Math.hypot(up[0]! - cx, up[1]! - cy), [dx, dy] = m.way(s0)
    let turn = Math.atan2(up[1]! - cy, up[0]! - cx) - a0; while (turn < 0) turn += Math.PI * 2
    // the way round that leaves the arm behind
    const half = a0 + turn / 2; if (Math.cos(half) * dx + Math.sin(half) * dy > 0) turn -= Math.PI * 2
    for (let i = 1; i < 8; i++) { const a = a0 + (turn * i) / 8, r = lerp(r0, r1, i / 8); round.push(cx + Math.cos(a) * r, cy + Math.sin(a) * r) }
  }
  const e = m.at(s1 + 0.045, 0, 0), mouth = [...up.slice(-2), ...m.at(s1 + 0.034, 0.55, wide(s1) * 0.55), ...e, ...m.at(s1 + 0.034, -0.55, wide(s1) * 0.55), ...low.slice(-2)]
  // as far as the armpit
  const r = cap ? clamp(Math.round((0.32 / (s1 - s0)) * n), 1, n - 2) * 2 : 0
  return { shape: path([...up, ...mouth.slice(2, -2), ...flip(low), ...round]), up: up.slice(r), low: low.slice(r), mouth, root: cap ? [[...round.slice(4), ...up.slice(0, r + 2)], low.slice(0, r + 2)] : [] }
}

const worn = new WeakMap<Body, Attire>()
export function attire(b: Body): Attire { let a = worn.get(b); if (!a) worn.set(b, (a = cut(b))); return a }
function cut(b: Body): Attire {
  const { T, n, p, seed, sway, child, girl, man } = b, k = T, u = (...a: number[]) => unit(seed, 700, ...a), ground = b.q.foot, mx = clamp((b.legs[0]!.m.x.at(-1)! + b.legs[1]!.m.x.at(-1)!) / 2, p[0] - 0.05 * T, p[0] + 0.05 * T)
  const axis = (h: number): number => (h < 0.315 ? lerp(n[0], p[0], h / 0.315) : lerp(p[0], mx, clamp((h - 0.315) / 0.5))), at = (h: number, w: number): P2 => [axis(h) + w * k, n[1] + h * k]
  const floor = (ground - n[1]) / T, long = girl && !child, rows0 = long ? GOWN : child ? CHILD : TUNIC, last = rows0.at(-1)![0], to = long ? floor - 0.016 : girl ? 0.50 : last, q = b.q.dress ? box(b.q.dress) : null, full = girl && q ? clamp((q.w / 2 / T) * 1.05, 0.13, 0.19) : rows0.at(-1)![1]
  /* the hip stands out over the leg that carries, and the skirt falls straighter there; on the other side the free knee pushes it out */
  const widths = rows0.map(([h, l, r]): Row => {
    const t = clamp((h - 0.2) / Math.max(0.05, last - 0.2)), H = h <= 0.2 ? h : lerp(0.2, to, (h - 0.2) / (last - 0.2)), hip = 0.010 * Math.exp(-(((H - 0.30) / 0.07) ** 2)), free = 0.012 * Math.exp(-(((H - 0.52) / 0.12) ** 2)) + 0.010 * t, wide = 1 + (full / rows0.at(-1)![1] - 1) * t
    return [H, l * wide + (sway < 0 ? hip : sway > 0 ? free : 0), r * wide + (sway > 0 ? hip : sway < 0 ? free : 0)]
  })
  const side = (e: number) => smoothed(widths.flatMap(([h, l, r]) => at(h, e * (e < 0 ? l : r))), 4), left = side(-1), right = side(1), wl = widths.at(-1)![1], wr = widths.at(-1)![2]
  /* the hem hangs lower in the middle and goes up and down with the folds that end in it */
  const hem = (t: number): P2 => { const x = t * 2 - 1, sag = (long ? 0.010 : 0.017) * (1 - x * x) + (long ? 0.004 : 0.006) * Math.sin(t * 23 + u(1) * 6) + 0.004 * Math.sin(t * 51 + 2); return at(to + Math.min(sag, floor - 0.004 - to), lerp(-wl, wr, t)) }
  const [h0, w0] = widths[0]!, dip = long ? 0.056 : 0.032, neckline: number[] = []
  for (let i = 0; i <= 10; i++) { const x = (i / 10) * 2 - 1; neckline.push(...at(h0 + dip * (1 - Math.abs(x) ** (long ? 3.2 : 2.2)), x * w0)) }
  const hemline: number[] = []; for (let i = 0; i <= 26; i++) hemline.push(...hem(i / 26))
  const shape = path([...left, ...hemline.slice(2, -2), ...flip(right), ...flip(neckline).slice(2, -2)])
  /* folds: they gather where something holds the cloth, and spread where nothing does */
  const waist = long ? 0.158 : child ? 0.182 : 0.205, ww = widths.reduce((a, r) => (Math.abs(r[0] - waist) < Math.abs(a[0] - waist) ? r : a))[1], folds: Fold[] = [], fold = (deep: number, ...pts: P2[]) => folds.push({ p: pts.flat(), deep })
  const many = Math.round((long ? 12 : child ? 7 : 10) * lerp(0.7, 1, ease(120, 300, T))), knee = at(lerp(0.2, to, long ? 0.46 : 0.9), -sway * 0.050)
  for (let i = 0; i < many; i++) {
    const f = (i + 0.5 + 0.5 * (u(i, 1) - 0.5)) / many, x = f * 2 - 1, stop = i % 3 === 1 ? lerp(0.45, 0.8, u(i, 2)) : 1, [hx, hy] = hem(f), a = at(waist + 0.010, x * ww * 1.02), bow = (u(i, 3) - 0.5) * 0.018 * k + 0.012 * k * x
    // over the free knee the cloth lies close: folds go round it on either side
    const near = long && sway ? Math.exp(-(((lerp(a[0], hx, 0.5) - knee[0]) / (0.035 * k)) ** 2)) : 0, push = near * 0.030 * k * (lerp(a[0], hx, 0.5) < knee[0] ? -1 : 1)
    const v = (t: number): P2 => [lerp(a[0], hx, t ** 1.2) + (bow + push) * Math.sin(Math.PI * t), lerp(a[1], hy, t)]
    fold(lerp(0.55, 1, u(i, 4)) * (stop < 1 ? 0.7 : 1), v(0), v(stop * 0.25), v(stop * 0.5), v(stop * 0.75), v(stop))
  }
  if (long && sway) for (let i = 0; i < 3; i++) { const e = i - 1, [hx, hy] = hem(clamp(0.5 - sway * 0.26 + e * 0.10)); fold(0.8, [knee[0] + e * 0.014 * k, knee[1] + 0.035 * k], [lerp(knee[0], hx, 0.4) + e * 0.012 * k, lerp(knee[1], hy, 0.45)], [hx, hy]) }
  // above the belt they stand up from it
  const above = Math.round((long ? 7 : child ? 5 : 8) * lerp(0.7, 1, ease(120, 300, T)))
  for (let i = 0; i < above; i++) { const x = lerp(-0.86, 0.86, (i + 0.6 * u(i, 5)) / above), l = (long ? lerp(0.03, 0.07, u(i, 6)) : lerp(0.05, 0.13, u(i, 6))) * (1 - 0.35 * Math.abs(x)); fold(0.35, at(waist - 0.006, x * ww), at(waist - 0.006 - l * 0.5, x * ww * 1.08 + (u(i, 7) - 0.5) * 0.008), at(waist - 0.006 - l, x * ww * 1.24)) }
  // a gown is gathered on a band at the neck, a tunic pulls from the shoulders toward the breast
  if (long) for (let i = 0; i < 9; i++) { const x = lerp(-0.85, 0.85, i / 8), y = h0 + dip * (1 - Math.abs(x) ** 3.2) + 0.006; fold(0.25, at(y, x * w0), at(y + 0.018, x * w0 * 1.04), at(y + lerp(0.026, 0.046, u(i, 8)), x * w0 * 1.10)) }
  else for (const e of [-1, 1]) for (let i = 0; i < 3; i++) fold(0.3, at(0.030 - i * 0.004, e * (0.088 - i * 0.012)), at(0.066 + i * 0.008, e * (0.060 - i * 0.012)), at(0.098 + i * 0.022, e * (0.028 - i * 0.009)))
  const gown: Cloth = { shape, edge: [left, right, hemline], folds }, belt = [...at(waist - 0.002, -ww * 1.02), ...at(waist + 0.005, -ww * 0.5), ...at(waist + 0.007, 0), ...at(waist + 0.005, ww * 0.5), ...at(waist - 0.002, ww * 1.02)]

  /* the cloak of a man falls behind him to the calves, thrown back a little on the side of the light */
  let cloak: Cloth | null = null, bands: Cloth[] = []
  if (man && T > 60) {
    const e0 = u(20) < 0.5 ? -1 : 1, edgeOf = (e: number) => { const w = e === e0 ? 0.90 : 1.06, low = e === e0 ? 0.63 : 0.705; return smoothed([[-0.004, 0.058], [0.012, 0.098], [0.040, 0.128], [0.10, 0.136], [0.22, 0.146], [0.38, 0.160], [0.54, 0.178], [low, 0.192]].flatMap(([h, x], j) => at(h!, e * (x! * w + (j > 3 ? 0.014 * (drift(j * 0.9 + e, seed) - 0.5) : 0)))), 4) }
    const l = edgeOf(-1), r = edgeOf(1), lx = l.at(-2)!, ly = l.at(-1)!, rx = r.at(-2)!, ry = r.at(-1)!, low: number[] = []
    for (let i = 0; i <= 22; i++) { const t = i / 22; low.push(lerp(lx, rx, t), lerp(ly, ry, t) + (0.026 * Math.sin(Math.PI * t) + 0.007 * Math.sin(t * 19 + u(21) * 6)) * k) }
    const cf: Fold[] = []
    for (const [e, line] of [[-1, l], [1, r]] as const) for (let i = 0; i < 4; i++) { const f = 0.05 + 0.17 * i + 0.06 * u(i, 22), [hx, hy] = [lerp(e < 0 ? lx : rx, axis(0.66), f), lerp(line.at(-1)!, n[1] + 0.70 * k, f)], a = at(0.05 + 0.02 * i, e * (0.124 - 0.012 * i)); cf.push({ p: [...a, lerp(a[0], hx, 0.42) + e * 0.006 * k, lerp(a[1], hy, 0.34), lerp(a[0], hx, 0.78) - e * 0.004 * k, lerp(a[1], hy, 0.68), hx, hy], deep: 0.9 - 0.12 * i }) }
    cloak = { shape: path([...l, ...low.slice(2, -2), ...flip(r), ...at(-0.010, 0)]), edge: [l, r, low], folds: cf }
    // its two fronts are held together under the neck, one lies over the other
    const L = [at(-0.010, -0.040), at(0.012, -0.030), at(0.034, -0.004), at(0.046, 0.014)], B = [at(0.070, 0.004), at(0.061, -0.038), at(0.064, -0.084), at(0.068, -0.140), at(0.036, -0.143), at(0.010, -0.114), at(-0.004, -0.066)], R = [at(-0.010, 0.040), at(0.012, 0.032), at(0.030, 0.010), at(0.044, -0.008)], C = [at(0.070, 0.006), at(0.062, 0.040), at(0.066, 0.086), at(0.070, 0.142), at(0.036, 0.145), at(0.010, 0.115), at(-0.004, 0.066)]
    const a = smoothed(L.flat(), 4), c = smoothed(B.flat(), 3), d = smoothed(R.flat(), 4), f = smoothed(C.flat(), 3), bf: Fold[] = []
    for (const e of [-1, 1]) for (let i = 0; i < 3; i++) bf.push({ p: [...at(0.044 + 0.004 * i, e * 0.006), ...at(0.036 + 0.007 * i, e * 0.040), ...at(0.024 + 0.015 * i, e * 0.116)], deep: 0.4 })
    bands = [{ shape: path([...d, ...f]), edge: [d, f], folds: bf.slice(3) }, { shape: path([...a, ...c]), edge: [a, c], folds: bf.slice(0, 3) }]
  }

  /* sleeves */
  const sleeves = b.arms.map(({ m, side: e }): Attire['sleeves'][number] => {
    const v = (...a: number[]) => unit(seed, 800 + e, ...a), rings = (s0: number, s1: number, count: number, deep: number, slant: number): Fold[] => Array.from({ length: count }, (_, i) => {
      const s = lerp(s0, s1, (i + 0.5 + 0.5 * (v(i, 1) - 0.5)) / count), way = i % 2 ? 1 : -1, l = lerp(0.5, 1, v(i, 2)), d = slant * lerp(0.6, 1.3, v(i, 3))
      return { p: [...m.at(s - d * 0.5, way * 0.98, 0.004 * k), ...m.at(s - d * 0.1, way * 0.45), ...m.at(s + d * 0.35, way * (0.45 - l * 0.7)), ...m.at(s + d * 0.55, way * (0.45 - l * 1.25))], deep: deep * l }
    })
    /* inside the elbow the cloth is pushed together; from there the folds open like a fan and die before they reach the other side */
    const C: P2 = [(m.x[0]! + m.x.at(-1)!) / 2, (m.y[0]! + m.y.at(-1)!) / 2], q1 = m.at(1, 1), q2 = m.at(1, -1), bent = Math.hypot(q2[0] - C[0], q2[1] - C[1]) - Math.hypot(q1[0] - C[0], q1[1] - C[1]), inn = (Math.abs(bent) > 0.008 * k ? bent > 0 : Math.abs(q1[0] - axis(0.2)) < Math.abs(q2[0] - axis(0.2))) ? 1 : -1
    const fan = (count: number, reach: number, deep: number): Fold[] => Array.from({ length: count }, (_, i) => { const t = i / (count - 1) - 0.5, a = 1.0 + t * 0.09, z = 1.0 + t * 2 * reach * lerp(0.75, 1.15, v(i, 41)); return { p: [...m.at(a, inn * 0.97, 0.003 * k), ...m.at(lerp(a, z, 0.3), inn * 0.5), ...m.at(lerp(a, z, 0.7), 0), ...m.at(z, -inn * lerp(0.25, 0.75, v(i, 42)))], deep: deep * (1 - 0.5 * Math.abs(t)) * lerp(0.7, 1, v(i, 43)) } })
    // and long ones wind round the arm
    const wind = (s0: number, s1: number, deep: number, from = -0.7, to = 0.95): Fold => ({ p: [...m.at(s0, inn * from), ...m.at(lerp(s0, s1, 0.33), inn * lerp(from, to, 0.28)), ...m.at(lerp(s0, s1, 0.66), inn * lerp(from, to, 0.62)), ...m.at(s1, inn * to)], deep })
    if (long) {
      const puff = tube(m, 0, 0.60, (s) => (0.006 + 0.017 * Math.sin(Math.PI * clamp(s / 0.62) ** 0.8)) * k, true), pf: Fold[] = []
      // gathered at the shoulder and on the band above the elbow
      for (let i = 0; i < 7; i++) { const x = lerp(-0.85, 0.85, (i + 0.5 * v(i, 9)) / 6.5); pf.push({ p: [...m.at(0.59, x), ...m.at(0.44, x * 1.12, x * 0.004 * k), ...m.at(lerp(0.36, 0.2, v(i, 10)), x * 1.18, x * 0.006 * k)], deep: 0.45 }, { p: [...m.at(0.03, x * 0.9), ...m.at(0.12, x * 1.1), ...m.at(lerp(0.18, 0.30, v(i, 11)), x * 1.2)], deep: 0.35 }) }
      const l = tube(m, 0.56, 1.92, (s) => (0.005 + 0.004 * Math.exp(-(((s - 1.05) / 0.25) ** 2))) * k, false)
      return { side: e, to: 1.92, root: puff.root, upper: { shape: puff.shape, edge: [puff.up, puff.low, puff.mouth], folds: pf }, lower: { shape: l.shape, edge: [l.up, l.low, l.mouth], folds: [...rings(0.64, 0.88, 2, 0.5, 0.10), ...fan(4, 0.20, 0.75), ...rings(1.22, 1.88, Math.round(6 * lerp(0.6, 1, ease(120, 300, T))), 0.55, 0.08)] } }
    }
    if (child) { const t = tube(m, 0, 0.52, (s) => (0.008 + 0.006 * s) * k, true); return { side: e, to: 0.52, root: t.root, upper: { shape: t.shape, edge: [t.up, t.low, t.mouth], folds: rings(0.15, 0.48, 4, 0.4, 0.12) }, lower: null } }
    const t = tube(m, 0, 1.90, (s) => (0.011 - 0.004 * clamp(s - 0.3) + 0.007 * Math.exp(-(((s - 1.0) / 0.22) ** 2)) + 0.004 * ease(1.6, 1.9, s)) * k, true)
    return { side: e, to: 1.90, root: t.root, upper: { shape: t.shape, edge: [t.up, t.low, t.mouth], folds: [wind(0.16, 0.60, 0.60), wind(0.34, 0.84, 0.75, -0.55), wind(0.12, 0.40, 0.35, 0.1), ...fan(T > 200 ? 5 : 3, 0.27, 0.9), wind(1.55, 1.24, 0.5, -0.6), ...rings(1.70, 1.88, 3, 0.35, 0.05)] }, lower: null }
  })
  // the neck comes from under the head, wherever that was drawn
  const chest = path([b.headX - 0.026 * k, n[1] - 0.046 * k, ...at(-0.012, -0.040), ...at(-0.002, -Math.max(0.064, w0)), ...at(0.030, -Math.max(0.05, w0 * 0.96)), ...at(h0 + dip + 0.012, 0), ...at(0.030, Math.max(0.05, w0 * 0.96)), ...at(-0.002, Math.max(0.064, w0)), ...at(-0.012, 0.040), b.headX + 0.026 * k, n[1] - 0.046 * k])
  return { cloak, bands, gown, sleeves, chest, neckline, hem, belt, below: n[1] + to * k }
}

/* ------------------------------------------------------------------ with the pen */

const nibOf = (l: Line, w: number, load: number, n: number): Nib => ({ w: l.w * w * lerp(0.62, 1, l.sure), load: load * l.sure, color: GALL, mask: l.mask, seed: hash(l.seed, n) })

/** A line wherever nothing lies over it. A long one is made of several strokes that pass each other a little. */
export function pull(l: Line, p: readonly number[], w: number, load: number, n: number, press: readonly number[], over: readonly Path[] = l.over ?? [], step = 4) {
  for (const [k, q] of seen(p, over).entries()) {
    let L = 0
    for (let i = 2; i < q.p.length; i += 2) L += Math.hypot(q.p[i]! - q.p[i - 2]!, q.p[i + 1]! - q.p[i - 1]!)
    if (L < 2) continue
    const parts = L > 96 ? Math.round(L / 62) : 1
    for (let j = 0; j < parts; j++) {
      const a = clamp((j - (j ? 0.10 + 0.12 * unit(l.seed, n, k, j) : 0)) / parts), b = clamp((j + 1 + (j < parts - 1 ? 0.05 + 0.10 * unit(l.seed, n, k, j, 1) : 0)) / parts)
      if (parts === 1) { trace(l.ink, q.p, nibOf(l, w, load, n * 7 + k), share(press, q.from, q.to), step); continue }
      const o: number[] = [], m = Math.max(3, Math.round(((b - a) * L) / 14)), d0 = (unit(l.seed, n, k, j, 2) - 0.4) * 1.5, d1 = (unit(l.seed, n, k, j, 3) - 0.4) * 1.5
      for (let i = 0; i <= m; i++) {
        const t = i / m; curveAt(q.p, lerp(a, b, Math.max(0, t - 0.02))); const x0 = on.x, y0 = on.y; curveAt(q.p, lerp(a, b, t)); const x = on.x, y = on.y, g = Math.hypot(x - x0, y - y0) || 1, off = lerp(j ? d0 : 0, j < parts - 1 ? d1 : 0, t) * (1 - Math.sin(Math.PI * t))
        o.push(x + ((y - y0) / g) * off, y - ((x - x0) / g) * off)
      }
      const own = share(press, lerp(q.from, q.to, a), lerp(q.from, q.to, b)), swell = 0.85 + 0.3 * unit(l.seed, n, k, j, 4)
      trace(l.ink, o, nibOf(l, w * swell, load, n * 7 + k * 31 + j), own.map((v, i) => v * lerp(0.62, 1.08, Math.sin(Math.PI * clamp((i + 0.4) / own.length)))), step)
    }
  }
}

/** Edges, heavy away from the light and thin toward it. */
export function edges(l: Line, shape: Path, lines: readonly number[][], over: readonly Path[], w: number, n: number) {
  const b = box(shape), cx = b.x + b.w / 2, cy = b.y + b.h / 2
  for (const [i, p] of lines.entries()) {
    const m = p.length, k = (m >> 2) * 2, dx = (p[k]! - cx) / (b.w + 1), dy = (p[k + 1]! - cy) / (b.h + 1), far = (dx * l.light[0] + dy * l.light[1]) / (Math.hypot(dx, dy) || 1) < 0.1
    pull(l, p, w * (far ? 1.02 : 0.74), far ? 2.0 : 1.55, n + i, [0.65, 1.0, 0.95, 1.05, 0.9, 1.05, 0.75], over)
  }
}
/** The edges and folds of one piece. */
export function draw(l: Line, c: Cloth, over: readonly Path[], o: { w: number; n: number; /** folds no deeper than this are left out */ least?: number }) {
  edges(l, c.shape, c.edge, over, o.w, o.n)
  for (const [i, f] of c.folds.entries()) if (f.deep > (o.least ?? 0)) pull(l, f.p, o.w * lerp(0.42, 0.72, f.deep), lerp(1.05, 1.6, f.deep), o.n + 20 + i, f.deep > 0.5 ? [1.1, 0.75, 0.65, 0.7, 0.35] : [1.1, 0.7, 0.08], over, 3.4)
}
