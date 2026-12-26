/**
 * Still and running water on land, as behind Ginevra: a dark mirror that holds the sky, and on its far bank whatever stands there.
 * The mirror itself is painted where the bodies are joined to the country (JOIN_FS in oil.ts); here are its shapes and its banks.
 */
import { boxOf } from './sheet.ts'
import type { Role } from '../../style.ts'
import { Material as M, type Box, type Fill, type Path, type Scene } from '../../types.ts'
import { blend, type Glaze, type Lab } from './glaze.ts'
import { clamp, curveAt, hash, lerp, on, unit } from './hand.ts'
import { across } from './nature.ts'

export interface Pool { part: number; object: number; path: Path; b: Box; /** running water: it mirrors only the sky */ river: boolean }

/** The builders' water shapes, one for every lake and river; their ripples, beds and reeds are left out. */
export function poolsOf(scene: Scene, fills: Fill[]): Map<Fill, Pool> {
  const out = new Map<Fill, Pool>()
  if (scene.mood !== 'seascape') for (const f of fills) if (scene.objects[f.object ?? -1]?.kind === 'water' && f.mat === M.water && f.color2 && Math.abs((f.detail ?? 0) - 0.35) < 0.01) out.set(f, { part: 8100 + out.size, object: f.object!, path: f.paths[0]!, b: boxOf(f.paths), river: f.flow?.mode === 'contour' })
  return out
}

/** Earth breaks off dark over the far edge, at the near one the grass stands before the water, and here and there reeds grow out of it. */
export function banks(z: Glaze, { path, b, river }: Pool, C: (r: Role) => Lab) {
  const seed = hash(b.x / 14, b.y / 14, 11), u = (...k: number[]) => unit(seed, ...k), n = path.length / 2, S = clamp(Math.min(b.w / 420, b.h / 110), 0.45, 1.4), earth = blend(C('shadow'), C('trunk'), 0.35), soil = blend(C('ground'), C('path'), 0.35), green = blend(C('shadow'), C('grass'), 0.62), pale = blend(C('grass'), C('sun'), 0.30)
  // is the water above or below this place of the edge
  const below = (x: number, y: number) => { const [l, r] = across(path, y + 4); return l < x && x < r }, ring = Float32Array.from([...path, path[0]!, path[1]!])
  let L = 0; for (let k = 0; k < n; k++) L += Math.hypot(ring[k * 2 + 2]! - ring[k * 2]!, ring[k * 2 + 3]! - ring[k * 2 + 1]!)
  for (let at = 0, k = 0; at < 1; k++) {
    const long = lerp(16, 48, u(k, 1)) * S, t1 = Math.min(1, at + long / L), pts: number[] = []; for (let j = 0; j <= 4; j++) { curveAt(ring, lerp(at, t1, j / 4)); pts.push(on.x, on.y + (u(k, j, 2) - 0.5) * 1.6 * S) }
    const x = pts[4]!, y = pts[5]!, far = below(x, y), move = (d: number) => pts.map((v, j) => (j % 2 ? v + d : v))
    if (far) { z.line(move(-1.6 * S), lerp(2.4, 4.6, u(k, 3)) * S, [0.6, 1, 0.8, 0.6], earth, 0.72, [0.5, 1, 1, 0.5], 0.8); z.line(move(-5.0 * S), 1.7 * S, [0.3, 1, 0.3], soil, 0.50 * u(k, 4), [0.2, 1, 0.2], 0.9); z.line(move(3.0 * S), 2.6 * S, [0.6, 1, 0.6], [earth[0] * 0.8, earth[1], earth[2]], 0.42, [0.3, 1, 0.3], 1) }
    else { z.line(move(1.2 * S), 2.6 * S, [0.6, 1, 0.8, 0.6], earth, 0.60, [0.4, 1, 1, 0.4], 0.9); z.line(move(-0.8 * S), 0.8 * S, [0.3, 1, 0.3], C('waterLight'), 0.42 * u(k, 5), [0, 1, 0], 0.7) }
    // short grass hangs over the near edge
    if (!far && !(river && u(k, 6) < 0.4)) for (let j = 0, m = 3 + Math.round(4 * u(k, 7)); j < m; j++) { curveAt(ring, lerp(at, t1, u(k, j, 8))); const h = lerp(4, 12, u(k, j, 9)) * S * (0.7 + 0.6 * clamp((on.y - 420) / 300)), a = -Math.PI / 2 + (u(k, j, 10) - 0.5) * 1.3, fx = on.x, fy = on.y + 3 * S; z.line([fx, fy, fx + Math.cos(a) * h * 0.4, fy + Math.sin(a) * h * 0.6, fx + Math.cos(a) * h * 1.1, fy + Math.sin(a) * h], 0.75 * S, [1, 0.8, 0.1], u(k, j, 11) < 0.25 ? pale : green, 0.8, [0.6, 1, 0.9], 0.5) }
    at = t1
  }
  if (b.w < 110 || river) return
  // two clumps of reeds, one of them small, where the shore turns
  for (const [k, side] of [u(20) < 0.5 ? 0.06 : 0.94, u(20) < 0.5 ? 0.84 : 0.15].entries()) {
    const x0 = b.x + b.w * side, [q, H] = [across(path, b.y + b.h * 0.62), clamp(b.h * 0.5, 22, 62) * (k ? 0.62 : 1)], y0 = b.y + b.h * 0.66, mid = side < 0.5 ? Math.max(x0, q[0] + 4) : Math.min(x0, q[1] - 4)
    z.dab(mid, y0 + 2, H * 0.55, H * 0.10, 0, earth, 0.55, 1)
    for (let j = 0; j < 17 - k * 5; j++) {
      const v = (i: number) => u(k, j, i + 30), h = H * lerp(0.45, 1.05, v(1)), x = mid + (v(2) - 0.5) * H * 0.75, y = y0 + (v(3) - 0.4) * H * 0.14, a = (v(4) - 0.5) * 0.55, tip = Math.sign(a) * h * 0.14 * v(5), c = v(6) < 0.22 ? pale : blend(green, C('shadow'), 0.4 * v(7))
      z.line([x, y, x + a * h * 0.4, y - h * 0.55, x + a * h + tip, y - h * (1 - 0.18 * v(5))], lerp(0.7, 1.25, v(8)) * S, [0.9, 1, 0.12], c, 0.88, [0.8, 1, 0.9], 0.45)
      // it stands in the water once more
      z.line([x, y + 1, x + a * h * 0.2, y + h * 0.22, x + a * h * 0.4, y + h * 0.42], 0.9 * S, [1, 0.8, 0.2], [c[0] * 0.7, c[1], c[2]], 0.38, [1, 0.6, 0], 0.9)
      if (v(9) < 0.16) z.line([x + a * h + tip * 0.2, y - h * 1.02, x + a * h * 0.8, y - h * 0.80], 1.9 * S, [0.6, 1, 0.6], blend(C('trunk'), C('shadow'), 0.3), 0.95, [1, 1], 0.5)
    }
  }
}

/** Where the outline ends below a place, or nothing. */
const under = (p: Path, x: number) => { let y = -Infinity; for (let i = 0, n = p.length / 2; i < n; i++) { const j = (i + 1) % n, ax = p[i * 2]!, bx = p[j * 2]!; if ((ax > x) !== (bx > x)) y = Math.max(y, p[i * 2 + 1]! + ((p[j * 2 + 1]! - p[i * 2 + 1]!) * (x - ax)) / (bx - ax)) } return y }

/** An island: its foot is dark and wet, a thin light line runs where it meets the water, and below that it stands on its head among the ripples. */
export function isle(z: Glaze, path: Path, b: Box, C: (r: Role) => Lab) {
  const seed = hash(b.x / 14, b.y / 14, 17), u = (...k: number[]) => unit(seed, ...k), S = clamp(Math.min(b.w / 420, b.h / 110), 0.45, 1.4), earth = blend(C('shadow'), C('trunk'), 0.35), deep = blend(C('waterDeep'), C('shadow'), 0.35), green = blend(C('shadow'), C('grass'), 0.62), light = blend(C('waterLight'), C('skyLow'), 0.4)
  const along = (x0: number, x1: number, d: number) => Array.from({ length: 5 }, (_, k) => lerp(x0, x1, k / 4)).flatMap((x) => { const y = under(path, x); return Number.isFinite(y) ? [x, y + d] : [] }), D = clamp(b.h * 0.5, 14, 52)
  for (let d = 0, row = 0; d < D; d += lerp(1.3, 2.1, u(row, 1)) * S, row++) {
    const t = d / D, inset = b.w * 0.5 * (1 - Math.sqrt(1 - Math.min(1, t * 0.94) ** 2))
    for (let x = b.x + 2 + inset; x < b.x + b.w - 2 - inset;) {
      const long = lerp(70, 26, t) * S * lerp(0.6, 1.4, u(row, x | 0, 2)), e = Math.min(b.x + b.w - 2 - inset, x + long), pts = along(x, e, d + 1)
      if (pts.length > 5 && u(row, x | 0, 3) > t * 0.62) z.line(pts, lerp(1.7, 1.1, t) * S, [0.3, 1, 1, 0.3], blend(earth, deep, clamp(0.25 + 0.7 * t)), 0.92 * (1 - t) ** 0.8, [0.1, 1, 1, 0.1], lerp(0.5, 0.9, t))
      x = e + lerp(1, 16, t) * S * u(row, x | 0, 4)
    }
  }
  for (let x = b.x + 1, k = 0; x < b.x + b.w - 1; k++) {
    const e = Math.min(b.x + b.w - 1, x + lerp(16, 44, u(k, 5)) * S), foot = along(x, e, -1.8 * S), edge = along(x, e, 1.1 * S)
    if (foot.length > 5) { z.line(foot, lerp(2.4, 4.2, u(k, 6)) * S, [0.6, 1, 0.8, 0.6], earth, 0.70, [0.4, 1, 1, 0.4], 0.8); if (u(k, 7) < 0.72) z.line(edge, 0.75 * S, [0.3, 1, 0.3], light, 0.50 * u(k, 8) + 0.12, [0, 1, 0], 0.6) }
    for (let j = 0, m = Math.round(5 * u(k, 9)); j < m; j++) { const fx = lerp(x, e, u(k, j, 10)), fy = under(path, fx) - 3 * S, h = lerp(4, 11, u(k, j, 11)) * S, a = -Math.PI / 2 + (u(k, j, 12) - 0.5) * 1.2; if (Number.isFinite(fy)) z.line([fx, fy, fx + Math.cos(a) * h * 0.4, fy + Math.sin(a) * h * 0.6, fx + Math.cos(a) * h, fy + Math.sin(a) * h], 0.7 * S, [1, 0.8, 0.1], green, 0.8, [1, 1, 0.8], 0.5) }
    x = e
  }
}
