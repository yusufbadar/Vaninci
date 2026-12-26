/**
 * Boats in oil. The builder's hull lies on the water like a dish and leans with the hand that drew it. Here it is laid level,
 * made deep enough to carry its mast, let down to its water line, and seen once more in the sea below, darker and broken by the ripples.
 */
import { boxOf } from './sheet.ts'
import type { Role } from '../../style.ts'
import { Material as M, type Box, type Fill, type Line, type Path, type Scene } from '../../types.ts'
import { blend, type Glaze, type Lab, lab } from './glaze.ts'
import { clamp, hash, lerp, unit } from './hand.ts'
import { across } from './nature.ts'

export interface Hull { i: number; path: Path; b: Box; color: Lab; /** from the deck to the keel */ deep: number; sails: { path: Path; color: Lab }[]; /** what the hull is made of, laid level */ laid: (pts: Path) => Path; owns: (b: Box) => boolean }

export function hullsOf(scene: Scene, fills: Fill[]): Hull[] {
  const out: Hull[] = []
  for (const f of fills) {
    if (scene.objects[f.object ?? -1]?.kind !== 'boat' || f.mat !== M.wood || Math.abs((f.bulge ?? 0) - 0.42) > 0.01 || out.some((h) => h.i === f.object)) continue
    const p = f.paths[0]!, b = boxOf(f.paths), n = p.length / 2, end = (side: number) => { let s = 0, c = 0; for (let k = 0; k < n; k++) if (Math.abs(p[k * 2]! - (b.x + side * b.w)) < 0.05 * b.w) { s += p[k * 2 + 1]!; c++ } return s / Math.max(c, 1) }
    const l = end(0), r = end(1), m = (r - l) / b.w, xc = b.x + b.w / 2, yc = (l + r) / 2, over = (x: number) => yc + m * (x - xc); let thick = 1
    for (let k = 0; k < n; k++) thick = Math.max(thick, p[k * 2 + 1]! - over(p[k * 2]!))
    const lean = Math.abs(m) > 0.055 ? clamp(m, -0.03, 0.03) : m, s = clamp((0.21 * b.w) / thick, 1, 2.2)
    const laid = lean === m && s < 1.05 ? (q: Path) => q : (q: Path) => { const o = Float32Array.from(q); for (let k = 0; k < o.length; k += 2) { const d = o[k + 1]! - over(o[k]!); o[k + 1] = yc + lean * (o[k]! - xc) + (d > 0 ? d * s : d) } return o }
    const path = laid(p)
    out.push({ i: f.object!, path, b: boxOf([path]), color: lab(f.color), deep: thick * s, sails: fills.filter((q) => q.object === f.object && q.mat === M.cloth && (q.bulge ?? 0) > 0.3).map((q) => ({ path: q.paths[0]!, color: lab(q.color) })), laid, owns: (q) => q.y > b.y - 4 && q.y + q.h < b.y + b.h + 24 && q.w > 0.12 * b.w })
  }
  return out.sort((a, b) => a.b.y + a.b.h - b.b.y - b.b.h)
}
/** The hull's own pieces come level with it; mast, sails and people stay as they are. */
export const laidFill = (h: Hull, f: Fill): Fill => (h.owns(boxOf(f.paths)) ? { ...f, paths: f.paths.map(h.laid) } : f)
export const laidLine = (h: Hull, l: Line): Line => (h.owns(boxOf([l.pts])) ? { ...l, pts: h.laid(l.pts) } : l)

/** The lowest strake is under water. Below the water line the hull and the sails stand in the sea once more. */
export function afloat(z: Glaze, h: Hull, C: (r: Role) => Lab) {
  const { b, path, color } = h, seed = hash(b.x / 14, b.y / 14, 7), u = (...k: number[]) => unit(seed, ...k), y0 = b.y + b.h - Math.max(3, 0.20 * h.deep), T = h.deep * 1.15, S = clamp(b.w / 260, 0.35, 1.3)
  const deep = blend(C('waterDeep'), C('shadow'), 0.35), mirror: Lab = [color[0] * 0.46, color[1] * 0.62, color[2] * 0.62], light = blend(C('waterLight'), C('skyLow'), 0.4)
  // the sails first: pale, long, and hardly there
  for (const [n, s] of h.sails.entries()) {
    const q = boxOf([s.path]), long = Math.min(q.h * 0.42, 790 - y0 - T * 0.6)
    for (let t = 0.04, row = 0; t < 1 && long > 10; t += lerp(2.2, 4.6, u(n, row, 1)) / long, row++) {
      const [l, r] = across(s.path, q.y + q.h - 3 - t * (q.h - 6)); if (!(r - l > 4) || u(n, row, 2) < 0.22) continue
      const y = y0 + T * 0.6 + t * long, a = lerp(l, r, 0.35 * u(n, row, 3)), e = lerp(r, l, 0.35 * u(n, row, 4)), sway = (u(n, row, 5) - 0.5) * lerp(4, 26, t) * S
      z.line([a + sway, y, (a + e) / 2 + sway, y + 0.7, e + sway, y], lerp(1.5, 0.8, t) * lerp(0.7, 1, S), [0.2, 1, 0.8, 0.2], [s.color[0] * 0.82, s.color[1] * 0.8, s.color[2] * 0.8], 0.30 * (1 - t), [0.3, 1, 1, 0.3], 0.9)
    }
  }
  for (let y = y0, row = 0; y < y0 + 0.2 * h.deep + T; y += lerp(1.2, 1.9, u(row, 1)) * lerp(0.7, 1, S), row++) {
    const t = clamp((y - y0) / T), [l, r] = across(path, Math.max(b.y + 2, y0 - 0.6 - (y - y0) * 0.85)); if (!(r > l)) continue
    const d = lerp(3, 26, t) * S, over = lerp(10, 3, t) * S, a = l - over + (u(row, 2) - 0.5) * d, e = r + over + (u(row, 3) - 0.5) * d, w = lerp(1.7, 1.2, t) * lerp(0.75, 1, S)
    z.line([a, y, (a + e) / 2, y + 0.8 * (u(row, 4) - 0.5), e, y], w, [0.2, 1, 1, 1, 1, 1, 1, 0.2], blend(mirror, deep, clamp(0.42 + 0.5 * t)), 0.97 * (1 - t) ** 0.75, [0, 1, 1, 1, 1, 1, 1, 0], lerp(0.35, 0.9, t))
    // between the ripples the sky
    if (t > 0.10 && u(row, 5) < 0.30 + 0.45 * t) { const x = lerp(a, e, u(row, 6)), k = lerp(10, 46, u(row, 7)) * S; z.line([x - k, y + 0.7, x, y + 1, x + k, y + 0.6], w * 0.55, [0.1, 1, 0.1], light, 0.36 * (1 - 0.6 * t), [0, 1, 0], 0.9) }
  }
  // wet wood over the water, and the water's own edge along it: broken, white only at the stem
  const [l, r] = across(path, y0 - 1); if (!(r > l)) return
  z.line([l + 2, y0 - 1.8 * S, (l + r) / 2, y0 - 1.5 * S, r - 2, y0 - 1.8 * S], 2.6 * S, [0.6, 1, 0.6], [color[0] * 0.34, color[1] * 0.6, color[2] * 0.6], 0.50, [0.6, 1, 0.6], 1)
  for (let x = l - 3 * S, k = 0; x < r + 3 * S; k++) { const w = lerp(7, 34, u(k, 8)) * S; if (u(k, 9) < 0.66) z.line([x, y0 + 0.5, x + w / 2, y0 + 0.9 * u(k, 10), x + w, y0 + 0.4], lerp(0.45, 0.95, u(k, 11)) * lerp(0.7, 1, S), [0.2, 1, 0.3], light, lerp(0.35, 0.8, u(k, 12)), [0.2, 1, 0.4], 0.7); x += w * lerp(0.9, 1.7, u(k, 13)) }
  for (const [x, d] of [[l, -1], [r, 1]] as const) for (let k = 0; k < 4; k++) { const q = lerp(12, 44, u(k, d + 14)) * S, y = y0 + (0.6 + 2.0 * k) * S; z.line([x + d * 2 * k * S, y, x + d * (2 * k * S + q * 0.5), y + 0.8 * S, x + d * (2 * k * S + q), y + 1.9 * S], 0.9 * S, [1, 0.7, 0.2], light, 0.55 - 0.1 * k, [1, 0.6, 0], 0.8) }
}
