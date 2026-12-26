/**
 * Small figures. The boy beside the lady with the parasol (1875) is one closed shape made of a handful of touches: one for the upper arm,
 * one for the lower, one for the hand, the hair in one mass. So the limbs of a small body are laid by hand, each touch lapping over
 * the last: no sky shows through an elbow, a wrist or a throat.
 */
import { lightness, mix, shade } from '../../color.ts'
import { Material, type Fill, type Path, type RGB } from '../../types.ts'
import { Mark } from './brushes.ts'
import type { Mode } from './palette.ts'
import { boxOf, within, type Four } from './shapes.ts'
import type { Touches } from './studio.ts'

type Dot = readonly [x: number, y: number, wide: number]
/** a limb this wide is a job for the brush of hand.ts */
const THICK = 27

/** one bent stroke from a over k to b */
export const sweep = (a: readonly number[], k: readonly number[], b: readonly number[]) => { const u = Math.atan2(k[1]! - a[1]!, k[0]! - a[0]!), v = Math.atan2(b[1]! - k[1]!, b[0]! - k[0]!); return { ang: Math.atan2(b[1]! - a[1]!, b[0]! - a[0]!), bend: Math.max(-1.2, Math.min(1.2, Math.atan2(Math.sin(v - u), Math.cos(v - u)))), len: Math.max(4, Math.hypot(b[0]! - a[0]!, b[1]! - a[1]!) * 1.06) } }
/** at `n` places from left to right: where the middle of a shape lies and how high it is there */
export const spine = (f: Fill, n: number) => { const p = f.paths[0]!, m = p.length, [x0, , x1] = boxOf(f), out: Dot[] = []; for (let k = 0; k < n; k++) { const x = x0 + (x1 - x0) * (0.05 + (0.90 * k) / (n - 1)); let lo = 1e9, hi = -1e9; for (let i = 0; i < m; i += 2) { const ax = p[i]!, ay = p[i + 1]!, bx = p[(i + 2) % m]!, by = p[(i + 3) % m]!; if (ax > x !== bx > x) { const y = ay + ((by - ay) * (x - ax)) / (bx - ax); lo = Math.min(lo, y); hi = Math.max(hi, y) } } if (hi >= lo) out.push([x, (lo + hi) / 2, hi - lo]) } return out }

/** the middle line of a limb: the builders draw one as a ribbon, down one side and back up the other, pointed at both ends */
const axis = (p: Path): Dot[] | null => {
  const n = p.length / 2, m = n >> 1, out: Dot[] = []
  for (let i = 0; i < m; i++) { const j = n - 1 - i; out.push([(p[i * 2]! + p[j * 2]!) / 2, (p[i * 2 + 1]! + p[j * 2 + 1]!) / 2, Math.hypot(p[i * 2]! - p[j * 2]!, p[i * 2 + 1]! - p[j * 2 + 1]!)]) }
  return m > 6 && out[0]![2] < 1 && out[m - 1]![2] < 1 ? out : null
}
const gap = (a: Dot, b: Dot) => Math.hypot(a[0] - b[0], a[1] - b[1])

/** hand.ts sets the lightness of cloth on his scale; a touch laid by hand has to do that for itself */
export const scale = (c: RGB, mode: Mode, night: number) => { const l = lightness(c); return mode === 'sunrise' ? c : shade(c, ((mode === 'giverny' ? 0.60 + (l - 0.68) * (l < 0.68 ? 1.35 : 1.12) : 0.62 + (l - 0.70) * 1.18) - l) * (1 - night)) }

/** Arms, hands and legs of one small person. `skin` is the tone of the face; `air` puts the colour at its distance. */
export function limbs(i: number, all: Fill[], t: Touches, key: readonly number[], skin: RGB, shadow: RGB, air: (c: RGB) => RGB, mode: Mode, night: number) {
  const boxes = all.map(boxOf), ends = all.flatMap((f) => { const a = f.object === i && f.paths.length === 1 && f.flow?.mode === 'angle' && f.flow.force === 0.85 ? axis(f.paths[0]!) : null; return a ? [a[a.length - 1]!] : [] }), flesh = (f: Fill, c: RGB) => (f.mat === Material.skin ? mix(c, skin, 0.75) : scale(c, mode, night)), area = (b: Four) => (b[2] - b[0]) * (b[3] - b[1]), limb = (f: Fill) => f.flow?.mode === 'angle' && f.flow.force === 0.85 && !!axis(f.paths[0]!)
  const coat = all.flatMap((f, k) => (f.object === i && f.mat === Material.cloth && f.paths.length === 1 && !limb(f) ? [{ p: f.paths[0]!, b: boxes[k]! }] : [])).sort((p, q) => area(q.b) - area(p.b))[0], rnd = t.from(Math.round((coat?.b[0] ?? 0) * 3) + Math.round((coat?.b[1] ?? 0) * 3) * 4099)
  /** how far the coat reaches to either side at this height */
  const edge = (y: number): readonly [number, number] | null => { if (!coat) return null; const p = coat.p, m = p.length; let lo = 1e9, hi = -1e9; for (let k = 0; k < m; k += 2) { const ay = p[k + 1]!, by = p[(k + 3) % m]!; if (ay > y !== by > y) { const x = p[k]! + ((p[(k + 2) % m]! - p[k]!) * (y - ay)) / (by - ay); lo = Math.min(lo, x); hi = Math.max(hi, x) } } return hi >= lo ? [lo, hi] : null }
  all.forEach((f, at) => {
    if (f.object !== i || f.paths.length !== 1 || (f.mat !== Material.skin && f.mat !== Material.cloth)) return
    const b = boxes[at]!, w = b[2] - b[0], h = b[3] - b[1], lit = flesh(f, f.color), dim = flesh(f, f.color2 ?? shade(f.color, -0.12))
    if (f.mat === Material.skin && f.detail === 0.95 && Math.max(w, h) < 40) { // a hand is one touch
      const m = [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2] as const, arm = ends.slice().sort((p, q) => Math.hypot(p[0] - m[0], p[1] - m[1]) - Math.hypot(q[0] - m[0], q[1] - m[1]))[0], near = arm && Math.hypot(arm[0] - m[0], arm[1] - m[1]) < Math.max(w, h) * 1.2 ? arm : undefined, ang = near ? Math.atan2(m[1] - near[1], m[0] - near[0]) : h > w ? Math.PI / 2 : 0, reach = Math.max(w, h) * 0.55
      // it begins in the cuff
      const far = [m[0] + Math.cos(ang) * reach, m[1] + Math.sin(ang) * reach] as const, from = near ? [near[0] - Math.cos(ang) * reach * 0.9, near[1] - Math.sin(ang) * reach * 0.9] as const : [m[0] - Math.cos(ang) * reach, m[1] - Math.sin(ang) * reach] as const
      t.put({ x: (far[0] + from[0]) / 2, y: (far[1] + from[1]) / 2, len: Math.hypot(far[0] - from[0], far[1] - from[1]) * 1.04, wid: Math.min(w, h) * 0.98, ang, brush: Mark.touch, c: air(mix(lit, dim, 0.3)), c2: air(lit), dry: 0.2, height: 0.8 })
      return
    }
    const a = f.flow?.mode === 'angle' && f.flow.force === 0.85 ? axis(f.paths[0]!) : null, fat = a ? Math.max(...a.map((d) => d[2])) : 0
    if (!a || fat > THICK || fat < 3) return
    /** whatever is painted later hides it: a coat the leg, a sleeve the elbow, a bush the shoe */
    const hidden = (d: Dot) => { for (let k = at + 1; k < all.length; k++) { const q = boxes[k]!; if (d[0] > q[0] && d[0] < q[2] && d[1] > q[1] && d[1] < q[3] && all[k]!.mat !== Material.shadow && all[k]!.mat !== Material.light && all[k]!.paths.some((p) => within(p, d[0], d[1]))) return true } return false }
    const free = a.map((d) => !hidden(d))
    for (let s = 0; s < a.length; s++) {
      if (!free[s]) continue
      let e = s; while (e + 1 < a.length && free[e + 1]) e++
      const run = [0]; for (let k = s + 1; k <= e; k++) run.push(run[run.length - 1]! + gap(a[k]!, a[k - 1]!))
      const long = run[run.length - 1]!, pos = (d: number): Dot => { let k = 0; while (k < run.length - 2 && run[k + 1]! < d) k++; const u = Math.max(-1, Math.min(2, (d - run[k]!) / Math.max(run[k + 1]! - run[k]!, 0.01))), p = a[s + k]!, q = a[Math.min(s + k + 1, e)]!; return [p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u, p[2] + (q[2] - p[2]) * u] }
      if (long > fat * 0.4) {
        const cloth = f.mat === Material.cloth, tone = (u: number) => shade(mix(lit, dim, u), 0), dir = (d: number) => { const p = pos(Math.max(0, d - 2)), q = pos(Math.min(long, d + 2)); return Math.atan2(q[1] - p[1], q[0] - p[0]) }
        /** is it an arm, and does it begin here: then `out` says to which side it hangs */
        const out = cloth && coat && s < 3 && a[0]![1] < coat.b[1] + (coat.b[3] - coat.b[1]) * 0.35 ? (a[0]![0] < (coat.b[0] + coat.b[2]) / 2 ? -1 : 1) : 0
        if (out) { // no sky in the armpit: there sleeve and coat are one shade
          for (const u of [0.10, 0.22, 0.34, 0.46, 0.58]) { const m = pos(u * long), e = edge(m[1]), g = e ? (m[0] - e[out > 0 ? 1 : 0]) * out - m[2] * 0.5 : 99; if (g > -fat && g < fat * (1.5 - 1.6 * u)) t.put({ x: m[0] - out * (m[2] * 0.5 + g * 0.5), y: m[1] + fat * 0.12, len: Math.max(g, 0) + fat * 1.35, wid: fat * 0.74, ang: Math.PI / 2 + out * (0.75 - 0.5 * u), bend: 0.15 * out, brush: u > 0.4 ? Mark.scrub : Mark.touch, c: air(mix(shade(dim, -0.02), shadow, 0.30)), c2: air(dim), alpha: 0.94, dry: 0.30, height: 0.6 }) }
          const [sx, sy] = a[0]!, k = pos(Math.min(long * 0.24, fat * 1.1)), from = [sx - out * fat * 1.25, sy - fat * 0.10] as const
          t.put({ ...sweep(from, [sx + out * fat * 0.05, sy - fat * 0.02], k), x: (from[0] + k[0]) / 2 + out * fat * 0.18, y: (from[1] + k[1]) / 2 - fat * 0.06, wid: fat * 1.25, brush: Mark.touch, c: air(tone(0.35)), c2: air(tone(0.1)), dry: 0.26, height: 0.7 })
        }
        // the ground: as few pulls as the bend allows, so that nothing marks a joint
        const n = Math.max(1, Math.round(long / (fat * (cloth ? 3.4 : 4.6)))), each = long / n, over = Math.min(fat * 0.55, each * 0.4)
        for (let k = 0; k < n; k++) {
          const u = Math.max(0, k * each - over), v = Math.min(long + (cloth ? 0 : fat * 0.35) /* into the hand, into the shoe */, (k + 1) * each + over), p = pos(u), m = pos((u + v) / 2), q = pos(v), wide = Math.max(m[2], fat * 0.7) * (cloth ? 1.42 - 0.26 * ((u + v) / 2 / long) : 1.10)
          t.put({ ...sweep(p, m, q), x: m[0] - out * wide * 0.06, y: m[1], wid: wide, brush: Mark.touch, c: air(tone(0.40)), c2: air(tone(0.15)), dry: 0.24, height: 0.7 })
        }
        if (cloth) for (let k = 0, m = Math.max(3, Math.round(long / (fat * 0.55))); k <= m; k++) { // the folds run slantwise round the arm and break its edge
          const u = k / m, p = pos(u * long), ang = dir(u * long), sun = -Math.sin(ang) * key[0]! + Math.cos(ang) * key[1]! > 0 ? 1 : -1, o = ((k % 3) - 1) * 0.30 + (rnd() - 0.5) * 0.14, wide = Math.max(p[2], fat * 0.7), lie = o * sun, c = lie > 0.12 ? shade(tone(0.05), 0.03) : lie < -0.12 ? mix(shade(tone(0.85), -0.03), shadow, 0.24) : tone(0.3 + 0.4 * rnd())
          t.put({ x: p[0] - Math.sin(ang) * o * wide, y: p[1] + Math.cos(ang) * o * wide, len: wide * (1.05 + 0.5 * rnd()), wid: Math.max(3, wide * (0.36 + 0.14 * rnd())), ang: ang + (out || 1) * (0.28 + 0.34 * rnd()), bend: (rnd() - 0.5) * 0.6, brush: rnd() < 0.6 ? Mark.touch : Mark.scrub, c: air(c), c2: air(tone(0.4)), alpha: 0.9, dry: 0.38, height: 0.9 })
        }
        else { // a bare arm: one long shade, one long light
          const p = pos(long * 0.06), m = pos(long * 0.5), q = pos(long * 0.94), wide = Math.max(m[2], fat * 0.7), g = sweep(p, m, q), side = -Math.sin(g.ang) * key[0]! + Math.cos(g.ang) * key[1]! > 0 ? 1 : -1, nx = -Math.sin(g.ang) * side, ny = Math.cos(g.ang) * side
          if (wide > 6) t.put({ ...g, len: g.len * 0.98, x: m[0] - nx * wide * 0.30, y: m[1] - ny * wide * 0.30, wid: wide * 0.40, brush: Mark.touch, c: air(mix(shade(dim, -0.05), shadow, 0.25)), alpha: 0.8, dry: 0.42, height: 0.8 })
          if (wide > 8) t.put({ ...g, len: g.len * 0.62, x: m[0] + nx * wide * 0.22, y: m[1] + ny * wide * 0.22, wid: wide * 0.36, brush: Mark.comma, c: air(shade(lit, 0.05)), alpha: 0.85, dry: 0.42, height: 1 })
        }
      }
      s = e
    }
  })
}

/** The throat: from under the jaw into the collar, in one touch, or in two lying ones where the collar comes close to the chin. */
export const isNeck = (f: Fill, i: number) => f.object === i && f.mat === Material.skin && f.flow?.mode === 'angle' && f.flow.force === undefined && f.detail === 0.8
export function throat(i: number, b: Four, all: Fill[], t: Touches, own: RGB, dark: RGB, near: number, near0: number, cloth: (c: RGB) => RGB) {
  const w = b[2] - b[0], h = b[3] - b[1], at = all.findIndex((f) => { if (!isNeck(f, i)) return false; const n = boxOf(f); return n[1] < b[3] && n[3] > b[3] && n[0] > b[0] - w * 0.6 && n[2] < b[2] + w * 0.6 })
  if (at < 0) return
  const neck = boxOf(all[at]!), x = (neck[0] + neck[2]) / 2, worn = all.filter((f, k) => k > at && f.object === i && f.mat === Material.cloth)
  let collar = b[3]; while (collar < neck[3] && !worn.some((f) => f.paths.some((p) => within(p, x, collar)))) collar += 1.5 // down to the scarf, or into the neck of a dress
  const top = b[3] - h * 0.12, foot = Math.max(collar + h * 0.05, b[3] + h * 0.06), wide = Math.min(neck[2] - neck[0], w * 0.46), cx = (b[0] + b[2]) / 2, from = [cx + (x - cx) * 0.45, top] as const, tall = foot - top
  if (near) { // the neck of a head seen near is brushed like all skin; by hand come the shade the chin throws, the dark side and one light touch
    const deep = Math.max(collar - b[3], h * 0.08), mid = b[3] + deep * 0.5
    t.put({ x: x - near * wide * 0.27, y: mid + h * 0.02, len: deep * 1.05, wid: wide * 0.40, ang: Math.PI / 2 + near * 0.10, bend: near * 0.15, brush: Mark.scrub, c: mix(own, dark, 0.62), alpha: 0.7, dry: 0.5, height: 0.5 })
    t.put({ x: x + near * wide * 0.20, y: mid + h * 0.05, len: deep * 0.62, wid: wide * 0.24, ang: Math.PI / 2 - near * 0.12, brush: Mark.touch, c: mix(own, dark, 0.10), alpha: 0.7, dry: 0.45, height: 0.8 })
    for (const [u, v, l] of [[-0.12, 0.035, 0.95], [0.14, 0.075, 0.70]] as const) t.put({ x: x + near * u * wide, y: b[3] + h * v, len: wide * l, wid: h * 0.075, ang: -near * 0.12, bend: -0.45, brush: Mark.touch, c: mix(own, dark, 0.80 - v * 3), alpha: 0.8, dry: 0.38, height: 0.7 })
  } else if (tall > wide * 0.75) {
    const slim = Math.min(wide, w * 0.40), bare = foot - b[3], stuff = worn.find((f) => f.paths.some((p) => within(p, x, collar + 1))) ?? worn[0]
    t.put({ ...sweep(from, [(from[0] + x) / 2, (top + foot) / 2], [x, foot]), x: (from[0] + x) / 2, y: (top + foot) / 2, wid: slim, brush: Mark.touch, c: mix(own, dark, 0.52), c2: mix(own, dark, 0.28), dry: 0.26, height: 0.6 })
    t.put({ x: cx + (x - cx) * 0.6, y: b[3] + bare * 0.16, len: slim * 1.05, wid: Math.max(4, bare * 0.42), ang: 0.05, bend: -0.3, brush: Mark.touch, c: mix(own, dark, 0.82), alpha: 0.8, dry: 0.42, height: 0.7 })
    if (stuff) for (const o of [-1, 1]) t.put({ ...sweep([x + o * slim * 1.05, foot + h * 0.10], [x + o * slim * 0.62, foot - bare * 0.18], [x + o * slim * 0.40, b[3] + bare * 0.36]), x: x + o * slim * 0.66, y: foot - bare * 0.18, wid: Math.max(5, slim * 0.44), brush: Mark.touch, c: cloth(o * near0 > 0 ? stuff.color : (stuff.color2 ?? shade(stuff.color, -0.10))), c2: cloth(stuff.color), dry: 0.3, height: 0.9 })
  }
  else for (const [v, l, k] of [[0.72, 1.0, 0.35], [0.30, 1.25, 0.62]] as const) t.put({ x: from[0] + (x - from[0]) * v, y: top + tall * v, len: wide * l, wid: Math.max(4, tall * 0.72), ang: 0.04, bend: 0.12, brush: Mark.slab, c: mix(own, dark, k), dry: 0.2, height: 0.6 })
}

/** Hair is one mass: a few broad touches that follow it from ear to ear, one lighter where the light falls, one darker. */
export function mass(hair: Fill, t: Touches, side: number, tone: (c: RGB) => RGB, part: 'all' | 'beard' | 'temples') {
  const s = spine(hair, 9), [x0, , x1] = boxOf(hair), w = x1 - x0, c = tone(mix(hair.color, hair.color2 ?? hair.color, 0.3)), light = shade(c, 0.07), dark = shade(c, -0.07)
  if (s.length < 9) return
  if (part === 'beard') for (const k of [1, 7, 2, 6, 4]) { const d = s[k]!; t.put({ x: d[0] - (k - 4) * w * 0.012, y: d[1], len: Math.max(d[2] * 1.1, w * 0.24), wid: w * 0.24, ang: Math.PI / 2 + (k - 4) * 0.12, bend: (k - 4) * 0.12, brush: Mark.touch, c: (k - 4) * side > 0 ? light : k === 4 ? c : dark, c2: c, dry: 0.42, height: 0.8 }) }
  else if (part === 'temples') for (const k of [0, 8]) for (const [v, l, a] of [[-0.10, 0.85, 0.85], [0.14, 0.6, 0.55]] as const) { const d = s[k]!, h = Math.max(d[2], w * 0.2); t.put({ x: d[0] + (4 - k) * w * (0.010 + 0.02 * v), y: d[1] + h * v, len: h * l, wid: w * 0.085, ang: Math.PI / 2 + (4 - k) * 0.03, bend: (4 - k) * 0.08, brush: Mark.comma, c: k * side > 4 * side ? light : c, c2: light, alpha: a, dry: 0.55, height: 0.6 }) } // two dry wisps that thin out downward: a full dark touch on either side was a pair of headphones
  else {
    const thick = Math.max(w * 0.18, (s[3]![2] + s[4]![2] + s[5]![2]) / 3), at = (k: number) => [s[k]![0], s[k]![1] - s[k]![2] / 2 + thick * 0.52] as const, foot = (k: number) => [s[k]![0], s[k]![1] + s[k]![2] * 0.5] as const, lit = side > 0 ? 6 : 2, far = 8 - lit
    for (const k of [0, 8]) { const m = k ? 7 : 1, x = s[k]![0] + (4 - k) * w * 0.008; if (s[k]![2] > thick * 0.8) t.put({ ...sweep([s[m]![0], at(m)[1] - thick * 0.3], [x, at(k)[1]], [x, foot(k)[1]]), x: x + (4 - k) * w * 0.004, y: (at(m)[1] + foot(k)[1]) / 2, wid: w * 0.15, brush: Mark.comma, c: k * side > 4 * side ? c : dark, c2: c, dry: 0.3, height: 0.7 }) }
    for (const [m, k, n] of [[0, 2, 4], [4, 6, 8], [2, 4, 6]] as const) t.put({ ...sweep(at(m), at(k), at(n)), x: at(k)[0], y: at(k)[1], wid: thick * 1.12, brush: Mark.touch, c: shade(c, k === lit ? 0.025 : k === far ? -0.025 : 0), c2: k === lit ? light : c, dry: 0.25, height: 0.8 })
    t.put({ ...sweep(at(lit - 1), at(lit), at(lit + 1)), len: w * 0.34, x: at(lit)[0], y: at(lit)[1] - thick * 0.12, wid: Math.max(3, thick * 0.34), brush: Mark.comma, c: light, alpha: 0.9, dry: 0.4, height: 1 })
    t.put({ ...sweep(at(far - 1), at(far), at(far + 1)), len: w * 0.34, x: at(far)[0], y: at(far)[1] + thick * 0.18, wid: Math.max(3, thick * 0.34), brush: Mark.comma, c: dark, alpha: 0.9, dry: 0.4, height: 0.8 })
  }
}

/** against a burning sky every head is darker than what is behind it */
export const dusk = (c: RGB, shadow: RGB) => { const l = lightness(c); return mix(shade(c, Math.min(l, 0.34 + (l - 0.30) * 0.28) - l), shadow, 0.22) }
