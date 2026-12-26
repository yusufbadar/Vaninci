/**
 * The people of `robes.ts` in oil. The body shader models each piece of cloth as a volume; this gives it the pieces in his
 * colours, and lays with a small brush what one sees close by: folds, the gold on a hem, the fingers of a hand.
 */
import type { Easel } from '../../compose.ts'
import { fromLab } from '../../color.ts'
import { crayon } from '../../objects/beings.ts'
import { type CleanStroke, type Fill, Material as M, type Path, type Scene } from '../../types.ts'
import type { Sitting } from './flesh.ts'
import { blend, type Glaze, type Lab, lab } from './glaze.ts'
import { clamp, hash, lerp, unit } from './hand.ts'
import { inside } from './nature.ts'
import { type Attire, attire, type Cloth, smoothed } from './robes.ts'
import { bystander } from './seat.ts'
import type { Foot, Hand, Limb } from './body.ts'
import { type Body, bodyOf } from './stance.ts'

/** Parts from here on belong to these people; nothing else is seated on them or in them. */
export const OWN = 3000
const PER = 16, [CLOAK, LEGS, SHOES, CHEST, GOWN, UPPER, LOWER, BAND, HAND] = [0, 1, 2, 3, 4, 5, 7, 9, 11] as const

/** Colours of his cloth, measured on Saint Anne, the Annunciation and the Virgin of the Rocks: tunic, cloak, hose. */
const MEN: readonly [Lab, Lab, Lab][] = [[[0.45, -0.022, 0.042], [0.41, 0.098, 0.048], [0.42, 0.024, 0.040]], [[0.53, 0.022, 0.064], [0.37, -0.014, -0.042], [0.41, 0.074, 0.040]], [[0.48, -0.012, -0.026], [0.37, 0.046, 0.050], [0.42, 0.012, 0.036]]]
/** gown, long sleeves */
const WOMEN: readonly [Lab, Lab][] = [[[0.49, 0.118, 0.056], [0.61, 0.018, 0.078]], [[0.45, -0.018, -0.044], [0.53, 0.094, 0.050]], [[0.62, 0.052, 0.034], [0.48, -0.020, 0.040]]]
const CHILDREN: readonly Lab[] = [[0.64, 0.022, 0.082], [0.50, 0.094, 0.050], [0.52, -0.022, 0.036]]
const LEATHER: Lab = [0.29, 0.018, 0.030], GOLD: Lab = [0.68, 0.016, 0.104]

export interface Dressed { i: number; b: Body; worn: Attire; head: Sitting; fills: Fill[]; /** colours of the pieces, by their key */ dye: Map<number, Lab>; skin: Lab; /** what else was drawn on them: a stick, a hat */ loose: CleanStroke[] }

const turned = (p: Path): Path => { let a = 0; const n = p.length; for (let i = 0; i < n; i += 2) a += p[i]! * p[(i + 3) % n]! - p[(i + 2) % n]! * p[i + 1]!; if (a >= 0) return p; const q = new Float32Array(n); for (let i = 0; i < n; i += 2) { q[i] = p[n - 2 - i]!; q[i + 1] = p[n - 1 - i]! } return q as Path }

const known = new WeakMap<Body, { key: string; d: Dressed | null }>()
/** `nth` of those who stand in the picture, so that no two next to each other wear the same. */
export function dressed(scene: Scene, i: number, nth: number, e: Easel): Dressed | null {
  const b = bodyOf(scene, i, { circle: false, loose: true }), key = [nth, scene.seed, scene.night, scene.mood, ...scene.key].join(), was = known.get(b)
  if (was?.key === key) return was.d
  const d = dress(scene, i, nth, e, b)
  known.set(b, { key, d })
  return d
}
function dress(scene: Scene, i: number, nth: number, e: Easel, b: Body): Dressed | null {
  const o = scene.objects[i]!, { T, q, arms, legs, child, girl } = b
  const ay = (b.hs * T) / 2, head = bystander(scene, i, e, [b.headX, b.top + ay, ay * 0.8, ay], q.used); if (!head) return null
  const worn = attire(b), own = o.tint ? crayon(e, b.strokes.filter((s) => q.used.has(s))) : null, seed = scene.seed + nth, pick = <A,>(l: readonly A[]) => l[(nth + Math.floor(unit(scene.seed, 77) * l.length)) % l.length]!
  // whatever colour the visitor chose for them is the colour of the tunic or the gown
  const chosen = ((): Lab | null => { const c = own && lab(own); if (!c || Math.hypot(c[1], c[2]) < 0.03) return null; const C = Math.hypot(c[1], c[2]), k = Math.min(1, 0.135 / C); return [clamp(c[0], 0.36, 0.66), c[1] * k, c[2] * k] })()
  const [cloth, cloak, hose] = girl && !child ? [pick(WOMEN)[0], pick(WOMEN)[1], LEATHER] : child ? [pick(CHILDREN), LEATHER, LEATHER] : pick(MEN), gown = chosen ?? cloth, long = girl && !child
  const t = head.tint, skin: Lab = t[2] > 0 ? [0.71, 0.017 + 0.45 * t[0], 0.047 + 0.45 * t[1]] : [0.80, 0.030, 0.072], dye = new Map<number, Lab>(), fills: Fill[] = [], at = (k: number) => OWN + i * PER + k
  const put = (k: number, paths: Path[], c: Lab, mat: Fill['mat'], bulge: number, way: number) => { dye.set(at(k), c); fills.push({ type: 'fill', paths: paths.map(turned), color: fromLab(c), mat, bulge, object: i, part: at(k), flow: { mode: 'angle', at: [way], force: 0.85 } }) }
  const down = Math.PI / 2, over = (m: { x: number[]; y: number[] }, a: number, z: number) => Math.atan2(m.y[z]! - m.y[a]!, m.x[z]! - m.x[a]!) + Math.PI / 2
  // soled hose, a shade paler than the leg, so that a foot is seen on a dark meadow
  const shoe: Lab = child ? skin : long ? [0.47, 0.090, 0.046] : [Math.max(0.49, hose[0] + 0.05), hose[1], hose[2]]
  if (worn.cloak) put(CLOAK, [worn.cloak.shape], cloak, M.cloth, 0.12, down)
  if (!long) put(LEGS, legs.map(({ m }) => m.outline()), child ? skin : hose, child ? M.skin : M.object, 0.7, down)
  put(SHOES, legs.map(({ f }) => f.shape), shoe, child ? M.skin : M.object, 0.6, 0)
  put(CHEST, [worn.chest], skin, M.skin, 0.35, down)
  put(GOWN, [worn.gown.shape], gown, M.cloth, 0.42, down)
  // hands lie on top of everything, except where they come out of a sleeve
  for (const [k, { m }] of arms.entries()) {
    const z = worn.sleeves[k]!
    if (z.lower) put(LOWER + k, [z.lower.shape], cloak, M.cloth, 0.6, over(m, 24, 38))
    put(UPPER + k, [z.upper.shape], gown, M.cloth, 0.6, long ? over(m, 2, 12) - Math.PI / 2 : over(m, 6, 30))
  }
  for (const [k, z] of worn.bands.entries()) put(BAND + k, [z.shape], cloak, M.cloth, 0.5, 0.25 * (k ? -1 : 1))
  // the hand itself is brushwork, finer than any map of pieces; only a bare forearm is a body
  for (const [k, { m }] of arms.entries()) { const to = worn.sleeves[k]!.to; if (to < 1.6) put(HAND + k, [m.outline(to - 0.02, 2)], skin, M.skin, 0.45, over(m, 24, 40) - Math.PI / 2) }
  return { i, b, worn, head: { ...head, seed: hash(seed, 5) }, fills, dye, skin, loose: b.strokes.filter((s) => !q.used.has(s) && s.thin) }
}

/** A hand, laid stroke by stroke over whatever is there: out of the dark of the sleeve comes the wrist, then fingers, each round by itself, and the palm over their roots. */
function open(z: Glaze, h: Hand, m: Limb, to: number, cuff: Lab | null, skin: Lab, top: number, lx: number, ly: number, dark: Lab) {
  const S = h.size, at = (...uv: number[]) => uv.flatMap((_, i) => (i % 2 ? [] : h.at(uv[i]!, uv[i + 1]!))), rim = blend([skin[0] * 0.46, skin[1] * 1.25, skin[2] * 0.85], dark, 0.25), half: Lab = [skin[0] * 0.80, skin[1] * 1.1, skin[2]], lit: Lab = [Math.min(0.92, skin[0] + 0.11), skin[1] * 0.75, skin[2] * 0.9]
  // a stroke with a dark edge, its body, and the light along the side that has it
  const round = (p: readonly number[], r: number, press: readonly number[]) => { z.line(shifted(p, -lx * r * 0.14, -ly * r * 0.14), r * 1.10, press, rim, 0.96, [1, 1], 0.22, top, 2); z.line(shifted(p, lx * r * 0.10, ly * r * 0.10), r * 0.96, press, half, 0.97, [1, 1], 0.55, top, 2); z.line(shifted(p, lx * r * 0.30, ly * r * 0.30), r * 0.62, press, lit, 0.80, [0.7, 1, 0.9], 0.95, top, 2) }
  const c = m.at(to, 0), e = m.at(to, 1), wide = Math.hypot(e[0] - c[0], e[1] - c[1])
  if (cuff) z.line([...m.at(to + 0.004, -1.12), ...m.at(to + 0.014, 0), ...m.at(to + 0.004, 1.12)], S * 0.060, [0.7, 1, 0.7], blend(cuff, dark, 0.86), 0.95, [1, 1], 0.45, top, 2)
  round([...c, ...at(-0.02, 0, 0.12, 0)], Math.max(S * 0.125, wide * 0.72), [0.94, 0.92, 1.1])
  // the cuff in front of the wrist
  if (cuff) z.line([...m.at(to - 0.012, -1.06), ...m.at(to - 0.004, 0), ...m.at(to - 0.012, 1.06)], S * 0.030, [0.7, 1, 0.7], blend(cuff, [0.80, 0.01, 0.06], 0.30), 0.92, [0.8, 1, 0.8], 0.5, top, 2)
  for (const { l } of h.fingers) {
    const n = l.length >> 1, mid: number[] = []; for (let j = 0; j < n >> 1; j++) mid.push((l[j * 2]! + l[(n - 1 - j) * 2]!) / 2, (l[j * 2 + 1]! + l[(n - 1 - j) * 2 + 1]!) / 2)
    const r = Math.max(0.5 * Math.hypot(l[2]! - l[(n - 2) * 2]!, l[3]! - l[(n - 2) * 2 + 1]!), S * 0.046), x = mid.at(-2)!, y = mid.at(-1)!; z.dab(x - lx * r * 0.1, y - ly * r * 0.1, r * 0.86, r * 0.86, 0, rim, 0.9, 0.3, top); round(mid, r, [1.08, 1, 0.96, 0.9, 0.80]); z.dab(x + lx * r * 0.12, y + ly * r * 0.12, r * 0.70, r * 0.70, 0, half, 0.95, 0.6, top); z.dab(x + lx * r * 0.3, y + ly * r * 0.3, r * 0.4, r * 0.4, 0, lit, 0.6, 1, top)
  }
  const body = at(0.02, 0.0, 0.16, 0.0, 0.32, -0.005, 0.46, -0.005, 0.54, -0.005); z.line(shifted(body, -lx * S * 0.012, -ly * S * 0.012), S * 0.178, [0.76, 1, 1.05, 1, 0.86], rim, 0.80, [0.4, 1, 1, 0.9, 0], 0.30, top, 2); z.line(shifted(body, lx * S * 0.012, ly * S * 0.012), S * 0.166, [0.80, 1, 1.05, 1, 0.86], half, 0.96, [0.8, 1, 1, 1, 0], 0.42, top, 2); z.dab(...h.at(0.28, -0.03), S * 0.20, S * 0.13, 0, lit, 0.62, 1, top)
  // the ball of the thumb, the hollow beside it, two creases
  z.dab(...h.at(0.20, 0.10), S * 0.11, S * 0.085, 0, lit, 0.45, 1, top); z.dab(...h.at(0.31, 0.0), S * 0.10, S * 0.07, 0, rim, 0.30, 1, top)
  if (S > 16) for (const [p, a] of [[at(0.45, 0.1, 0.32, 0.075, 0.2, 0.0, 0.08, -0.03), 0.40], [at(0.47, 0.13, 0.43, 0.02, 0.4, -0.1, 0.36, -0.17), 0.32]] as const) z.line(p, S * 0.010, [0.4, 1, 0.8, 0.1], rim, a, [0.4, 1, 0.8, 0], 0.9, top, 2)
}

/** A soft shoe with a sharp sole, and under it the dark where it touches the ground. A child goes barefoot. */
function shod(z: Glaze, f: Foot, c: Lab, T: number, top: number, lx: number, ly: number, dark: Lab, bare: boolean) {
  const at = (...uv: number[]) => uv.flatMap((_, i) => (i % 2 ? [] : f.at(uv[i]!, uv[i + 1]!))), low: Lab = blend([c[0] * 0.5, c[1], c[2] * 0.8], dark, 0.35), lit: Lab = [Math.min(0.88, c[0] + 0.15), c[1] * 0.8, c[2] * 0.95], H = 0.047 * T, [gx, gy] = f.at(f.side ? 0.34 : 0, 1.05), reach = f.side ? Math.abs(f.at(1, 0)[0] - f.at(0, 0)[0]) : f.size
  for (const [rx, ry, a] of [[0.95, 0.018, 0.45], [0.66, 0.010, 0.75]] as const) z.dab(gx - lx * T * 0.012, gy + T * 0.003, reach * rx, T * ry, 0, [dark[0] * 0.8, dark[1], dark[2]], a, 0.9, top)
  const body = f.side ? at(-0.05, 0.52, 0.10, 0.52, 0.30, 0.62, 0.56, 0.76, 0.84, 0.86) : at(0, -0.10, 0, 0.20, -0.03, 0.52, -0.04, 0.84), w = f.side ? H * 0.45 : f.size * 0.44, press = f.side ? [0.96, 1.06, 0.86, 0.54, 0.30] : [0.60, 0.70, 0.92, 1.0]
  for (const [o, k, col, a, soft] of [[-0.10, 1.06, low, 0.96, 0.2], [0.10, 0.92, c, 0.96, 0.5], [0.36, 0.50, lit, 0.45, 1]] as const) z.line(shifted(body, lx * w * o, ly * w * o), w * k, press, col, a, f.side ? [1, 1] : [0, 1, 1, 1], soft, top, 2)
  if (f.side) { const [x, y] = f.at(-0.055, 0.60), [u, v] = f.at(0.85, 0.87); z.dab(x, y, H * 0.40, H * 0.40, 0, blend(c, low, 0.45), 0.92, 0.4, top); z.dab(u, v, H * 0.17, H * 0.14, 0, c, 0.92, 0.4, top); z.dab(...f.at(0, 0.05), reach * 0.10, H * 0.42, 0, c, 0.75, 1, top) }
  // the sole is a thread of dark, thickest under heel and ball
  z.line(f.side ? at(-0.15, 0.93, -0.08, 1.0, 0.2, 1.0, 0.45, 0.95, 0.7, 1.0, 0.88, 0.97) : at(-0.46, 0.92, -0.2, 1.03, 0.15, 1.04, 0.42, 0.94), Math.max(0.5, T * 0.0022), [0.3, 1, 0.9, 0.5, 1, 0.3], [dark[0] * 0.7, dark[1], dark[2]], 0.95, [1, 1], 0.4, top, 2)
  // a seam runs round below the ankle
  if (!bare && T > 200) z.line(f.side ? at(-0.13, 0.16, 0.02, 0.30, 0.20, 0.12) : at(-0.30, 0.16, 0, 0.30, 0.30, 0.16), T * 0.0013, [0.6, 1, 0.6], low, 0.55, [0.5, 1, 0.5], 0.8, top, 2)
}

const shifted = (p: readonly number[], x: number, y: number) => p.map((v, k) => v + (k & 1 ? y : x))
/** `part`: from the key of a piece to its number on the page. */
export function stitch(z: Glaze, d: Dressed, part: (key: number) => number, key: readonly number[], dark: Lab, age: number) {
  const { b, worn, dye, skin, i } = d, { T, seed, arms } = b, g = Math.hypot(key[0]!, key[1]!) || 1, lx = key[0]! / g, ly = key[1]! / g, at = (k: number) => OWN + i * PER + k
  const mask = (k: number) => 1000 + part(at(k)), shade = (c: Lab, to: number): Lab => blend([c[0] * 0.40, c[1] * 0.62, c[2] * 0.70], dark, to), light = (c: Lab): Lab => [Math.min(0.90, c[0] + 0.17), c[1] * 0.86, c[2] * 0.94 + 0.014]
  /* a fold: light on the ridge, a soft hollow beside it, and in the hollow a thinner line that is nearly black */
  const folds = (k: number, c: Cloth, wide: number, a: number) => {
    const col = dye.get(at(k)); if (!col || part(at(k)) < 0) return
    const m = mask(k), low = shade(col, 0.25), deep = shade(col, 0.7), high = light(col)
    for (const [j, f] of c.folds.entries()) {
      const w = T * wide * lerp(0.0035, 0.0100, f.deep) * lerp(0.8, 1.25, unit(seed, k, j, 1)), ends = f.deep > 0.5 ? [0.25, 0.9, 1, 1, 0.7] : [1, 0.8, 0.1], press = f.deep > 0.5 ? [0.45, 0.7, 0.9, 1.1, 1.25] : [1.1, 0.8, 0.5], q = a * lerp(0.55, 1, f.deep)
      z.line(shifted(f.p, -lx * w * 0.9, -ly * w * 0.9), w * 1.5, press, low, 0.50 * q, ends, 1, m)
      z.line(shifted(f.p, lx * w * 0.75, ly * w * 0.75), w * 0.95, press, high, 0.42 * q, ends, 1, m)
      if (f.deep > 0.4) z.line(shifted(f.p, -lx * w * 0.35, -ly * w * 0.35), w * 0.42, press, deep, 0.55 * q, ends, 0.8, m)
    }
  }
  const seam = (p: readonly number[], k: number, c: Lab, half: number, a: number) => z.line(p, half, [0.8, 1, 0.9, 1, 0.8], c, a, [0.7, 1, 1, 1, 0.7], 0.5, mask(k))
  /* whatever lies on top throws a soft shadow on what is under it: that is also how one piece of paint passes into the next */
  const cast = (p: readonly number[], k: number, half: number, a: number) => { const c = dye.get(at(k)); if (c && part(at(k)) >= 0) z.line(shifted(p, -lx * half * T * 0.6, -ly * half * T * 0.6), half * T, [0.8, 1, 1, 0.9], shade(c, 0.55), a, [0.6, 1, 1, 1, 0.7], 1, mask(k)) }
  const [gl, gr, hemline] = worn.gown.edge as [number[], number[], number[]], hem = smoothed(hemline, 3), man = !!worn.cloak, trim = clamp(T * 0.0016, 0.45, 0.85)
  if (worn.cloak) {
    folds(CLOAK, worn.cloak, 1.5, 0.95)
    // one looks into it behind the legs, and there it is dark
    const c = shade(dye.get(at(CLOAK))!, 0.6), [x, y] = [b.p[0], b.n[1] + 0.50 * T]
    for (const [dy, r, a] of [[0, 0.075, 0.8], [0.06, 0.070, 0.6], [0.12, 0.060, 0.45]] as const) z.dab(x, y + dy * T, r * T, 0.07 * T, 0, c, a, 1, mask(CLOAK))
    for (const e of [gl, gr]) cast(e, CLOAK, 0.018, 0.7)
    cast(hem, CLOAK, 0.022, 0.6)
    // the map of the pieces has steps of one unit: a thin veil along the edge takes them away
    for (const e of [gl, gr]) z.line(e, 1.5, [1, 1], blend(shade(dye.get(at(GOWN))!, 0.4), c, 0.5), 0.55, [0.3, 1, 1, 1, 0.6], 1, part(at(GOWN)))
    for (const { m } of b.legs) for (const e of [-1, 1]) z.line([0.8, 1.0, 1.2, 1.4, 1.6].flatMap((s) => m.at(s, e)), 1.4, [1, 1], blend(shade(dye.get(at(LEGS))!, 0.5), c, 0.5), 0.45, [0.5, 1, 1, 0.6, 0.1], 1, part(at(LEGS)))
    for (const [p, e] of [[worn.cloak.edge[0]!, 1], [worn.cloak.edge[1]!, -1]] as const) seam(shifted(p, e * 0.010 * T, 0), CLOAK, light(dye.get(at(CLOAK))!), T * 0.0030, 0.30)
  }
  for (const { m } of b.legs) if (dye.has(at(LEGS))) {
    const lit = (() => { const [x, y] = m.at(1.4, 1), [u, v] = m.at(1.4, 0); return (x - u) * lx + (y - v) * ly > 0 ? 1 : -1 })(), c = dye.get(at(LEGS))!, run = (e: number, s0: number, s1: number) => [0, 0.25, 0.5, 0.75, 1].flatMap((t) => m.at(lerp(s0, s1, t), e))
    z.line(run(lit * 0.36, 1.02, 1.86), T * 0.010, [0.7, 1, 0.8, 0.5], light(c), 0.42, [0.2, 1, 0.8, 0.5, 0.1], 1, mask(LEGS)); z.line(run(-lit * 0.72, 0.9, 1.9), T * 0.012, [0.8, 1, 0.8, 0.6], shade(c, 0.5), 0.50, [0.4, 1, 1, 0.8, 0.4], 1, mask(LEGS))
  }
  cast(hem, LEGS, 0.026, 0.7); cast(hem, SHOES, 0.014, 0.6)
  folds(GOWN, worn.gown, 1.25, 1)
  const gold: Lab = age ? GOLD : [GOLD[0] * 0.94, GOLD[1], GOLD[2]], gownC = dye.get(at(GOWN))!
  // a thread of gold on the edges: it shines on the ridges of the folds and is lost between them
  const thread = (p: readonly number[], k: number, a: number, waves = 0) => { const n = p.length >> 1; z.line(p, trim, waves ? Array.from({ length: n }, (_, j) => 0.55 + 0.55 * Math.sin((j / n) * waves + seed)) : [0.7, 1, 0.8, 1, 0.7], gold, a, waves ? Array.from({ length: n }, (_, j) => 0.45 + 0.55 * Math.sin((j / n) * waves + seed) ** 2) : [0.6, 1, 0.8, 1, 0.6], 0.6, mask(k)) }
  for (const [p, y, w] of [[worn.neckline, 0.009, 0], [hem, -0.009, 40]] as const) { seam(shifted(p, 0, y * T), GOWN, shade(gownC, 0.4), T * 0.0058, 0.40); thread(shifted(p, 0, y * T), GOWN, 0.55, w) }
  if (b.girl && !b.child) { seam(worn.belt, GOWN, shade(gownC, 0.3), T * 0.0050, 0.6); thread(shifted(worn.belt, 0, -T * 0.003), GOWN, 0.5) } else { seam(worn.belt, GOWN, shade(LEATHER, 0.4), T * 0.0068, 0.85); seam(shifted(worn.belt, lx * T * 0.003, ly * T * 0.003), GOWN, light(LEATHER), T * 0.0016, 0.5) }
  for (const [k, s] of worn.sleeves.entries()) {
    const m = arms[k]!.m, round = (to: number) => [0.92, 0.45, 0, -0.45, -0.92].flatMap((e) => m.at(to - 0.035 * Math.abs(e), e))
    for (const c of [s.upper, ...(s.lower ? [s.lower] : [])]) for (const p of c.edge.slice(0, 2)) cast(p, GOWN, 0.014, 0.6)
    if (s.lower) { folds(LOWER + k, s.lower, 0.95, 1); cast(round(0.63), LOWER + k, 0.014, 0.6); seam(round(s.to - 0.03), LOWER + k, light(dye.get(at(LOWER + k))!), T * 0.0026, 0.5); folds(UPPER + k, s.upper, 1.0, 1); thread(round(0.575), UPPER + k, 0.5) }
    else { folds(UPPER + k, s.upper, 1.0, 1); seam(round(s.to - 0.03), UPPER + k, light(gownC), T * 0.0026, 0.5) }
  }
  // the mantle, over breast and shoulders
  for (const [k, c] of worn.bands.entries()) { const low = c.edge[1]!; cast(low, GOWN, 0.016, 0.7); for (const j of [0, 1]) cast(low, UPPER + j, 0.014, 0.6); if (!k) cast(worn.bands[1]!.edge[0]!, BAND, 0.008, 0.6); folds(BAND + k, c, 1.1, 0.9); seam(shifted(low, 0, -0.006 * T), BAND + k, light(dye.get(at(BAND + k))!), T * 0.0026, 0.35) }
  const top = Math.max(...d.fills.map((f) => part(f.part!)))
  /* the map of the pieces has steps of one unit; where one cloth lies on another a fine dark line on the very edge, as wide as they are, takes their place */
  const lap = (p: readonly number[], under: readonly Path[], on: readonly Path[], c: Lab) => { let run: number[] = []; const end = () => { if (run.length > 5) z.line(run, 1.25, [0.7, 1, 1, 0.7], c, 0.72, [0.1, 1, 1, 0.1], 0.85, top, 3); run = [] }; for (let i = 0; i < p.length; i += 2) { const x = p[i]! - lx * 0.5, y = p[i + 1]! - ly * 0.5; if (under.some((q) => inside(q, x, y)) && !on.some((q) => inside(q, x, y))) run.push(x, y); else end() } end() }
  const gownLow = shade(gownC, 0.30), mantle = worn.bands.map((q) => q.shape), sleeveShapes = worn.sleeves.flatMap((q) => [q.upper.shape, ...(q.lower ? [q.lower.shape] : [])])
  if (worn.cloak) for (const e of [gl, gr]) lap(e, [worn.cloak.shape], [...sleeveShapes, ...mantle], shade(dye.get(at(CLOAK))!, 0.35))
  for (const q of worn.sleeves) for (const c of [q.upper, ...(q.lower ? [q.lower] : [])]) for (const e of c.edge.slice(0, 2)) lap(e, [worn.gown.shape], mantle, gownLow)
  for (const c of worn.bands) lap(c.edge[1]!, [worn.gown.shape, ...sleeveShapes], [], gownLow)
  // under a long gown only the tip of a shoe looks out: the hem lies over it
  const under = part(at(LEGS)) < 0 ? mask(SHOES) : top; for (const { f } of b.legs) shod(z, f, dye.get(at(SHOES))!, T, under, lx, ly, dark, b.child)
  for (const [k, { m, h }] of arms.entries()) {
    // the shadow of the hand on the gown; then its own light, because a hand is never lost in the dark
    cast([...h.palm, h.palm[0]!, h.palm[1]!], GOWN, 0.010, 0.45); if (!man) for (const f of h.fingers) cast(f.l, GOWN, 0.006, 0.35)
    const to = worn.sleeves[k]!.to; open(z, h, m, to < 1.6 ? 1.86 : to, to < 1.6 ? null : dye.get(at(worn.sleeves[k]!.lower ? LOWER + k : UPPER + k))!, skin, top, lx, ly, dark)
  }
  if (T < 220) return
  // here and there the paint of the cloth turns: broad soft lights on breast, hip and knee
  const spot = (h: number, u: number, rx: number, ry: number, a: number) => { const c = dye.get(at(GOWN))!, x = lerp(b.n[0], b.p[0], clamp(h / 0.315)) + (u + lx * 0.02) * T, y = b.n[1] + h * T; z.dab(x, y, rx * T, ry * T, 0, light(c), a, 1, mask(GOWN)) }
  spot(0.10, lx * 0.03, 0.050, 0.045, 0.22); spot(0.33, b.sway * 0.045, 0.045, 0.075, 0.20); if (b.girl && !b.child) spot(0.50, -b.sway * 0.050, 0.030, 0.085, 0.26)
}
