/**
 * Palms in oil. He knew the branch: on the back of Ginevra's portrait it lies beside the laurel, a stiff light rib with
 * narrow leaflets close to one another, each a single touch of the brush, dark first and then the ones that catch the light.
 */
import type { Role } from '../../style.ts'
import { Material as M, type Fill, type Path, type Scene } from '../../types.ts'
import { blend, type Glaze, lab, type Lab } from './glaze.ts'
import { clamp, hash, lerp, unit } from './hand.ts'
import { across } from './nature.ts'
import { boxOf } from './sheet.ts'

export interface Palm { heart: [number, number]; /** from the heart to the tip, the lowest first */ ribs: Path[]; green: Lab; /** where it stands and how thick it is there */ foot: [number, number, number] }

/** The palms of a picture, read from what the builder made of them. */
export function palmsOf(scene: Scene, fills: readonly Fill[]): Map<number, Palm> {
  const out = new Map<number, Palm>()
  for (const [i, o] of scene.objects.entries()) {
    if (o.kind !== 'palm') continue
    const mine = fills.filter((f) => f.object === i), leaves = mine.filter(isFrond), trunk = mine.find((f) => f.mat === M.wood && (f.bulge ?? 0) > 0.5); if (leaves.length < 2 || !trunk) continue
    // every frond has the heart of the crown at one of its two ends
    const ends = leaves.flatMap(({ paths: [p] }) => [[p![0]!, p![1]!], [p![p!.length - 2]!, p![p!.length - 1]!]] as [number, number][])
    const heart = ends.reduce((a, b) => (sum(ends, b) < sum(ends, a) ? b : a)), t = boxOf(trunk.paths), y0 = t.y + t.h, wide = t.w * 0.5
    const ribs = leaves.map(({ paths: [p] }) => { const n = p!.length, first = Math.hypot(p![0]! - heart[0], p![1]! - heart[1]) <= Math.hypot(p![n - 2]! - heart[0], p![n - 1]! - heart[1]), r = new Float32Array(16); for (let k = 0; k < 8; k++) { const q = first ? k * 2 : n - 2 - k * 2; r[k * 2] = p![q]!; r[k * 2 + 1] = p![q + 1]! } return r })
      // a line down to the foot is the trunk's own
      .filter((r) => r[15]! < lerp(heart[1], y0, 0.8) || Math.abs(r[14]! - heart[0]) > Math.abs(r[15]! - heart[1]) * 0.5)
    ribs.sort((a, b) => b[15]! - a[15]!)
    const [l, r] = across(trunk.paths[0]!, y0 - Math.max(3, t.h * 0.02))
    out.set(i, { heart, ribs, green: lab(leaves[0]!.color), foot: r > l ? [(l + r) / 2, y0, r - l] : [t.x + wide, y0, wide] })
  }
  return out
}
const sum = (all: [number, number][], q: [number, number]) => all.reduce((s, a) => s + Math.min(20, Math.hypot(a[0] - q[0], a[1] - q[1])), 0)
export const isFrond = (f: Fill) => f.mat === M.foliage && f.paths.length === 1 && (f.bulge ?? 0) > 0.1
/** What stays of the builder's palm: the trunk, the nuts and the grass, not the leaves, and no shadow like a hole. In the sea it stands on a little land. */
export function bared(p: Palm, f: Fill, sea: Fill | null): Fill[] {
  if ((f.mat === M.foliage && f.paths.length === 1) || f.mat === M.shadow) return []
  return sea && f.mat === M.wood && (f.bulge ?? 0) > 0.5 ? [sea, f] : [f]
}
/** A low back of sand and turf under a palm that was drawn straight into the water. */
export function islet({ foot: [x, y, w], ribs, heart }: Palm, object: number, color: Fill['color']): Fill {
  const R = Math.max(...ribs.map((r) => Math.hypot(r[14]! - heart[0], r[15]! - heart[1]))), wide = clamp(R * 0.9, w * 1.6, 210), seed = hash(x / 9, y / 9, 29), n = 28
  const path = Float32Array.from({ length: n * 2 }, (_, i) => { const k = i >> 1, a = (k / n) * Math.PI * 2, r = 1 + 0.10 * (unit(seed, k) - 0.5) + 0.07 * Math.sin(a * 3 + seed % 7); return i % 2 ? y + 1 + Math.sin(a) * wide * (Math.sin(a) < 0 ? 0.13 : 0.10) * r : x + w * 0.2 + Math.cos(a) * wide * r })
  return { type: 'fill', paths: [path], color, mat: M.ground, bulge: 0.35, object }
}

/** One feathered branch along `rib`, eight points from the heart to the tip. `key`: the light comes from the right above 0. */
export function branch(z: Glaze, rib: ArrayLike<number>, o: { green: Lab; dark: Lab; gold: Lab; key: number; seed: number; mask: number; deep?: number; hang?: number; long?: number }) {
  const n = rib.length / 2, u = (...k: number[]) => unit(o.seed, ...k), at = (t: number): [number, number, number] => { const v = clamp(t) * (n - 1), k = Math.min(n - 2, v | 0), f = v - k, x0 = rib[k * 2]!, y0 = rib[k * 2 + 1]!, x1 = rib[k * 2 + 2]!, y1 = rib[k * 2 + 3]!; return [lerp(x0, x1, f), lerp(y0, y1, f), Math.atan2(y1 - y0, x1 - x0)] }
  let L = 0; for (let k = 1; k < n; k++) L += Math.hypot(rib[k * 2]! - rib[k * 2 - 2]!, rib[k * 2 + 1]! - rib[k * 2 - 1]!)
  const deep = o.deep ?? 0, hang = o.hang ?? 0.34, long = (o.long ?? 0.30) * L, w = clamp(L * 0.0088, 0.7, 2.3), count = Math.round(clamp(L / 4.4, 9, 46)), up: [number, number] = [o.key > 0 ? 0.5 : -0.5, -0.86]
  for (const pass of [0, 1] as const) for (let k = 0; k < count; k++) for (const s of [-1, 1] as const) {
    const t = lerp(0.07, 0.985, (k + 0.6 * u(k, s, pass)) / count), [x, y, a] = at(t); if (pass && u(k, s, 2) < 0.34) continue
    const l = long * Math.sin(Math.PI * lerp(0.16, 0.93, t ** 0.85)) ** 0.8 * lerp(0.82, 1.12, u(k, s, 3)), b = a + s * lerp(1.12, 0.42, t) * lerp(0.86, 1.14, u(k, s, 4)), dx = Math.cos(b), dy = Math.sin(b), drop = l * hang * lerp(0.7, 1.3, u(k, s, 5)) * Math.abs(Math.cos(b)) ** 0.5
    // the side of the branch that looks up is in the light
    const lit = clamp(0.44 + 0.56 * (dx * up[0] + dy * up[1]) + 0.24 * (u(k, s, 6) - 0.5) - 0.45 * deep), c = pass ? blend(blend(o.dark, o.green, 0.9), o.gold, 0.12 + 0.42 * lit * lit) : blend(o.dark, o.green, lerp(0.22, 0.62, lit))
    z.line([x, y, x + dx * l * 0.52, y + dy * l * 0.52 + drop * 0.22, x + dx * l, y + dy * l + drop], w * (pass ? 0.62 : 1.15), [0.65, 1, 0.12], c, pass ? 0.30 + 0.62 * lit : 0.94, [1, 1, 0.9], 0.45, o.mask)
  }
  const spine = Array.from({ length: 9 }, (_, k) => at(k / 8 * 0.95)).flatMap(([x, y]) => [x, y])
  z.line(spine, w * 1.5, [1.2, 1, 0.8, 0.5, 0.2], blend(o.dark, o.green, 0.5), 0.95, [1, 1], 0.5, o.mask)
  z.line(spine.map((v, k) => (k % 2 ? v - w * 0.5 : v)), w * 0.6, [1.2, 1, 0.7, 0.4, 0.1], blend(o.green, o.gold, 0.5 - 0.3 * deep), 0.8 - 0.4 * deep, [1, 0.9, 0.6, 0.2], 0.5, o.mask)
}

export function crown(z: Glaze, p: Palm, mask: number, key: ArrayLike<number>, C: (r: Role) => Lab) {
  const { heart: [x, y], ribs, green, foot: [fx, fy, fw] } = p, seed = hash(x / 9, y / 9, 23), dark = blend(C('shadow'), C('trunk'), 0.25), gold = C('sun'), side = (key[0] ?? -1) > 0 ? -1 : 1, R = Math.max(...ribs.map((r) => Math.hypot(r[14]! - x, r[15]! - y)))
  // it throws its shadow on the ground, away from the light
  z.dab(fx + side * fw * 1.4, fy + 1, fw * 2.3, fw * 0.20, 0, C('shadow'), 0.42, 1); z.dab(fx, fy, fw * 0.8, fw * 0.16, 0, C('shadow'), 0.5, 1)
  // behind first, then the ones that come forward; old leaves hang brown under the heart
  if (fw < R * 0.36) for (let k = 0; k < 5; k++) { const a = Math.PI * lerp(0.22, 0.78, (k + 0.5) / 5), l = R * lerp(0.20, 0.34, unit(seed, k, 1)); branch(z, bow(x, y, x + Math.cos(a) * l * 0.8, y + Math.sin(a) * l, 0), { green: blend(C('trunk'), dark, 0.4), dark, gold: C('path'), key: key[0] ?? -1, seed: hash(seed, k, 2), mask, deep: 0.5, long: 0.22 }) }
  const order = ribs.map((r, k) => ({ r, k, back: unit(seed, k, 3) + (r[15]! < y - R * 0.5 ? 0.35 : 0) })).sort((a, b) => b.back - a.back)
  for (const { r, k, back } of order) branch(z, r, { green, dark, gold, key: key[0] ?? -1, seed: hash(seed, k, 4), mask, deep: clamp(back - 0.55) })
  z.dab(x, y + fw * 0.05, fw * 0.34, fw * 0.30, 0, dark, 0.75, 0.9, mask)
}
/** eight points in a slight arc */
export const bow = (x0: number, y0: number, x1: number, y1: number, rise: number) => Float32Array.from({ length: 16 }, (_, k) => { const t = (k >> 1) / 7; return k % 2 ? lerp(y0, y1, t) - rise * 4 * t * (1 - t) : lerp(x0, x1, t) })
