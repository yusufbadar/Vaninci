/**
 * A fire in the open. Nothing about it has an edge: it is laid in licks from the wood up, red ones first, then orange,
 * then yellow, each layer shorter than the one beneath, so that the tips glow through and the heart is nearly white. What
 * stands round it is lit from its side and dark on the other; by day the same flame is thinner and lights hardly anything.
 */
import { type Box, type Composition, Material as M, type Path, type Scene } from '../../types.ts'
import type { Glaze, Lab } from './glaze.ts'
import { clamp, ease, hash, lerp, trace, unit } from './hand.ts'
import { GALL, type Ink } from './quill.ts'
import { boxOf } from './sheet.ts'
import { spans } from './worked.ts'

export interface Fire { object: number; tongues: Path[]; sparks: Path[]; b: Box; /** what lies next below the flames: whatever is above that hides them */ under: Path | null; seed: number }

/** The builder's flames, to be painted here and not there. */
export function firesOf(scene: Scene, comp: Composition): Map<number, Fire> {
  const all = new Map<number, Fire>(); if (scene.imagination <= 0.02) return all
  let last: Path | null = null
  for (const f of comp.fills) {
    const i = f.object ?? -1; if (scene.objects[i]?.kind !== 'campfire' || !f.paths.length) { continue }
    if (f.mat !== M.light) { if (!all.has(i) && f.mat !== M.shadow) last = f.paths[0]!; continue }
    let q = all.get(i); if (!q) all.set(i, (q = { object: i, tongues: [], sparks: [], b: { x: 0, y: 0, w: 0, h: 0 }, under: last, seed: 0 }))
    if (f.flow?.mode === 'flame' && f.bulge !== undefined) q.tongues.push(...f.paths); else if (f.paths.length > 2) q.sparks.push(...f.paths)
  }
  for (const [i, q] of all) { if (!q.tongues.length) { all.delete(i); continue } q.b = boxOf(q.tongues); q.seed = hash(q.b.x / 11, q.b.y / 11, 77) }
  return all
}

/** one layer: how high and how wide of the flame, colour at night, how strong */
const LAYERS: readonly (readonly [high: number, wide: number, c: Lab, alpha: number])[] = [
  [1.04, 1.00, [0.47, 0.135, 0.095], 0.42], [0.97, 0.94, [0.58, 0.140, 0.125], 0.46], [0.80, 0.84, [0.70, 0.105, 0.145], 0.48], [0.60, 0.68, [0.81, 0.050, 0.150], 0.48], [0.40, 0.50, [0.90, 0.012, 0.115], 0.50], [0.24, 0.34, [0.96, 0.000, 0.070], 0.42],
]

export interface Around { part: number; b: Box; size: number; own: boolean; wood: boolean }
export function blaze(z: Glaze, q: Fire, o: { night: number; mask: number; dark: Lab; around: readonly Around[] }) {
  const { night, dark } = o, { b, seed } = q, u = (...k: number[]) => unit(seed, ...k), W = Math.max(b.w, b.h * 0.6), cx = b.x + b.w / 2, foot = b.y + b.h, heart = foot - b.h * 0.28, power = lerp(0.30, 1, ease(0.1, 0.8, night))
  /* the air is full of it, and so is the grass */
  const warm: Lab = [0.60, 0.085, 0.115]
  for (const [r, a] of [[3.6, 0.10], [2.3, 0.14], [1.45, 0.20], [0.95, 0.26]] as const) z.dab(cx, heart, W * r, W * r * 0.94, 0, warm, a * power, 1)
  for (const [r, a] of [[3.0, 0.30], [1.9, 0.40], [1.1, 0.50]] as const) z.dab(cx, foot + W * 0.10, W * r, W * r * 0.24, 0, [0.52, 0.070, 0.105], a * power ** 1.3, 1, 300)
  const blades = Math.round(150 * power); for (let k = 0; k < blades; k++) { const a = u(k, 1) * 6.283, d = Math.sqrt(u(k, 2)) * 2.3, x = cx + Math.cos(a) * W * d, y = foot + W * 0.12 + Math.sin(a) * W * d * 0.24, h = clamp(W * 0.055, 3, 11) * lerp(0.7, 1.4, u(k, 3)); z.line([x, y, x + h * 0.12, y - h * 0.6, x + (u(k, 4) - 0.3) * h * 0.7, y - h], clamp(W * 0.005, 0.5, 1.1), [1, 0.7, 0.1], [0.70, 0.050, 0.125], 0.55 * power * (1 - d / 2.6), [0.4, 1], 0.6, 300, 3) }
  /* what stands near it: bright and red on this side, lost in the dark on the other */
  for (const t of o.around) {
    const mx = t.b.x + t.b.w / 2, my = t.b.y + t.b.h / 2, dx = cx - mx, dy = heart - my, d = Math.hypot(dx, dy) || 1, far = Math.max(0, d - t.size * 0.5) / W, a = (t.own ? 1 : ease(5, 0.6, far)) * power; if (a < 0.04) continue
    const ex = (dx / d) * t.b.w * 0.5, ey = (dy / d) * t.b.h * 0.5, R = t.own ? 0.62 : 0.8
    z.dab(mx - ex * 0.9, my - ey * 0.9 + t.b.h * 0.10, t.b.w * 0.75, t.b.h * 0.75, 0, dark, 0.62 * a, 1, 1000 + t.part)
    z.dab(mx + ex * 0.95, my + ey * 0.95, t.b.w * R, t.b.h * R, 0, [0.62, 0.095, 0.115], (t.own ? 0.85 : 0.60) * a, 1, 1000 + t.part)
    // a log in the midst of it is coal already: red and dark, or it would be a white block
    const amid = t.own && t.wood && Math.abs(dx) < b.w * 0.30 && my < foot && my > b.y
    if (amid) z.dab(mx, my, t.b.w * 0.7, t.b.h * 0.9, 0, [0.30, 0.075, 0.060], 0.80, 0.8, 1000 + t.part)
    else if (t.own) z.dab(mx + ex * 1.0, my + ey * 1.0, t.b.w * 0.34, t.b.h * 0.34, 0, [0.82, 0.050, 0.135], 0.75 * a, 1, 1000 + t.part)
    // the wood glows in its cracks
    if (t.own && t.wood && far < 0.6) for (let k = 0; k < 5; k++) { const s = u(t.part, k), x = lerp(mx, clamp(cx, t.b.x, t.b.x + t.b.w), 0.7) + (s - 0.5) * t.b.w * 0.5, y = my + (u(t.part, k, 1) - 0.5) * t.b.h * 0.5; z.dab(x, y, clamp(t.size * 0.16, 2, 9), clamp(t.size * 0.05, 1, 3), 0.3 * (s - 0.5), [0.66, 0.150, 0.130], 0.7 * lerp(0.6, 1, night), 0.9, 1000 + t.part) }
  }
  z.dab(cx, foot - 1, b.w * 0.44, b.h * 0.10, 0, [0.62, 0.155, 0.130], 0.8, 0.9, o.mask)
  /* smoke, only guessed */
  for (let k = 0; k < 3; k++) { const x = cx + (u(k, 9) - 0.5) * b.w * 0.5, s = (u(k, 10) - 0.4) * W * 0.5; z.line([x, b.y + b.h * 0.22, x + s * 0.5, b.y - b.h * 0.30, x + s * 0.2, b.y - b.h * 0.85, x + s, b.y - b.h * 1.5], W * 0.12, [0.5, 0.9, 1.2, 1.9], night > 0.5 ? [0.40, 0.030, 0.045] : [0.62, 0.008, 0.026], 0.16, [0, 1, 0.6, 0], 1, 300, 8) }
  /* the flames, lick by lick. A lick leans to the nearest tip, so that the drawn tongues stay what they were */
  for (const [n, p] of q.tongues.entries()) {
    const t = boxOf([p]), many = Math.round(clamp(t.w / clamp(b.w * 0.032, 2.2, 5.2), 5, 46)), gap = t.w / many, cols: { x: number; top: number; low: number }[] = []
    for (let k = 0; k < many; k++) { const x = t.x + (k + 0.5) * gap; let one: (typeof cols)[number] | null = null; /* a drawn line across the foot of a flame does not cut it in two */ for (const [y0, y1] of spans(p, Math.PI / 2, -x)) if (one && y0 - one.low < t.h * 0.14) one.low = y1; else if (y1 - y0 > 3) cols.push((one = { x, top: y0, low: y1 })) }
    for (const [m, [high, wide, c, alpha]] of LAYERS.entries()) for (const [k, col] of cols.entries()) {
      const v = Math.abs(col.x - t.x - t.w / 2) / (t.w / 2); if (v > wide) continue
      let tip = col; for (const e of cols) if (Math.abs(e.x - col.x) < Math.max(gap * 3.2, t.w * 0.10) && e.top < tip.top) tip = e
      const L = col.low - col.top, share = high * lerp(0.84, 1.05, u(n, m, k)) * (1 - 0.42 * (m / 5) * (v / wide) ** 2), up = Math.min(L * 1.08, lerp(L, col.low - tip.top, 0.35)) * share, X = lerp(col.x, tip.x, 0.55 * share), sway = Math.sin(k * 0.9 + n * 2 + m) * Math.min(gap * 1.6, up * 0.05), x0 = lerp(col.x, t.x + t.w / 2, 0.10 + 0.05 * m)
      z.line([x0, col.low + 1, lerp(x0, col.x, 0.8) + sway, col.low - up * 0.36, lerp(col.x, X, 0.5) - sway, col.low - up * 0.70, X, col.low - up], gap * lerp(1.9, 1.35, m / 5), [0.8, 1.15, 0.9, 0.12], c, alpha * lerp(0.72, 1, night), [0.75, 1, 0.85, 0.10], 0.85, o.mask, 3)
    }
  }
  // sparks are carried off, the farther the smaller
  for (const [k, p] of q.sparks.entries()) { const s = boxOf([p]), r = clamp(s.w * 0.5, 0.8, 2.6), x = s.x + s.w / 2, y = s.y + s.h / 2; z.dab(x, y, r * 3.4, r * 3.4, 0, [0.62, 0.130, 0.120], 0.30 * power, 1); z.dab(x, y, r, r * lerp(1, 2, u(k, 20)), 0.4 * (u(k, 21) - 0.5), [0.86, 0.060, 0.140], 0.9, 0.7) }
}

/**
 * The same with a pen, as in his sheets of the Deluge: what moves has no outline. For every tip of the drawn flame a bundle of
 * lines springs from the wood, swells and runs together again, and some curl over; nothing closes them below.
 */
export function licks(ink: Ink, p: Path, o: { mask: number; w: number; load: number; seed: number; many: number }) {
  const b = boxOf([p]), { seed, many } = o, u = (...k: number[]) => unit(seed, ...k), n = 72, foot = b.y + b.h, root = b.x + b.w / 2
  // the upper edge of the flame; its tops, and the lowest places between them
  const top = Array.from({ length: n }, (_, k) => { const x = b.x + b.w * ((k + 0.5) / n); return Math.min(foot, ...spans(p, Math.PI / 2, -x).map((q) => q[0])) }), X = (k: number) => b.x + b.w * ((k + 0.5) / n), tips: number[] = [], lows: number[] = []
  let high = 0, low = 0, up = true
  for (let k = 0; k < n; k++) {
    if (up) { if (top[k]! < top[high]!) high = k; else if (top[k]! > top[high]! + b.h * 0.09) { tips.push(high); low = k; up = false } }
    else if (top[k]! > top[low]!) low = k; else if (top[k]! < top[low]! - b.h * 0.09) { lows.push(low); high = k; up = true }
  }
  if (up || !tips.length) tips.push(high)
  const own = tips.map((t, i) => { const l = i ? X(lows[i - 1]!) : b.x, r = i < lows.length ? X(lows[i]!) : b.x + b.w; return { x: X(t), y: top[t]!, l, r } }).flatMap((t) => {
    // a shoulder without a tip of its own gets one: broad fire always parts into tongues
    const out = [t], at = (x: number) => top[clamp(Math.floor(((x - b.x) / b.w) * n), 0, n - 1)]!
    for (const s of [-1, 1]) for (let room = s < 0 ? t.x - t.l : t.r - t.x, from = t; room > b.w * 0.24; ) { const step = Math.min(b.w * 0.24, room * 0.62), x = from.x + s * step, y = at(x); if (y > foot - b.h * 0.22) break; const cut = from.x + s * step * 0.5, one = s < 0 ? { x, y: y - b.h * 0.04, l: t.l === from.l ? from.l : from.l, r: cut } : { x, y: y - b.h * 0.04, l: cut, r: from.r }; if (s < 0) from.l = cut; else from.r = cut; out.push(one); from = one; room -= step }
    return out
  }), sum = own.reduce((a, t) => a + Math.sqrt((t.r - t.l) * (foot - t.y)), 0)
  for (const [m, t] of own.entries()) {
    const H = foot - t.y, count = Math.max(3, Math.round((many * Math.sqrt((t.r - t.l) * H)) / sum)), rows = 34, W = t.r - t.l
    // how far the tongue reaches to either side at every height: it narrows upward and is never cut off straight
    const side = Array.from({ length: rows + 1 }, (_, k) => { const y = lerp(foot - H * 0.02, t.y, k / rows), q = spans(p, 0, y).map(([a, c]): [number, number] => [Math.max(a, t.l), Math.min(c, t.r)]).filter(([a, c]) => c > a); if (!q.length) return null; return q.reduce((a, c) => (Math.max(c[0] - t.x, t.x - c[1], 0) < Math.max(a[0] - t.x, t.x - a[1], 0) ? c : a)) })
    for (let k = rows; k >= 0; k--) side[k] ??= side[k + 1] ?? [t.x, t.x]
    // no corner in it, and near the wood only what it is a little higher up
    const calm = side.map((_, k): [number, number] => { let l = 0, r = 0, w = 0; for (let j = -7; j <= 7; j++) { const e = side[clamp(Math.max(k, 9) + j, 0, rows)]!, g = Math.exp(-j * j / 18); l += e[0] * g; r += e[1] * g; w += g } const near = ease(0.72, 1, k / rows); return [lerp(l / w, t.x, near), lerp(r / w, t.x, near)] })
    const way = (v: number, from: number, to: number) => {
      const q: number[] = [], first = Math.floor(from * rows), last = Math.ceil(to * rows), bow = W * 0.07 * Math.sin(seed % 11 + m * 2.4 + v)
      for (let k = first; k <= last; k++) { const h = k / rows, e = calm[Math.min(k, rows)]!, x = lerp(e[0], e[1], v), spring = ease(0, 0.42, h); q.push(lerp(lerp(root, t.x, 0.35) + (v - 0.5) * W * 0.34, x, spring) + bow * Math.sin(h * 4.4) * ease(0.1, 0.6, h), lerp(foot - H * 0.02, t.y, h)) }
      return q
    }
    // many small flames together would clot into black tufts
    const fine = clamp(W / count / 5.5, 0.42, 1)
    for (let i = 0; i < count; i++) {
      const v = clamp((i + 0.5) / count + (u(m, i, 1) - 0.5) * 0.5 / count, 0.02, 0.98), rim = Math.abs(v - 0.5) * 2, s = seed + m * 97 + i * 7
      // those at the sides run to the tip, those in the heart stay short: there it is brightest
      const main = way(v, 0.18 * u(m, i, 3), clamp(lerp(0.52, 1.02, rim ** 0.7) + 0.26 * (u(m, i, 2) - 0.5), 0.36, 1)); if (main.length < 10) continue
      const x = main.at(-2)!, y = main.at(-1)!, dx = x - main.at(-8)!, dy = y - main.at(-7)!, l = Math.hypot(dx, dy) || 1, hand = v < 0.5 ? -1 : 1, curl = u(m, i, 4) < 0.40 ? clamp(b.w * 0.032 * lerp(0.7, 1.5, u(m, i, 5)), 2.5, 12) : 0, ux = dx / l, uy = dy / l, nx = -uy * hand, ny = ux * hand
      // wound up like the hair of his water
      if (curl) for (let k = 1; k <= 16; k++) { const a = (k / 16) * 5.6, c = curl * (1 - 0.050 * k); main.push(x + nx * curl + (-nx * Math.cos(a) + ux * Math.sin(a)) * c, y + ny * curl + (-ny * Math.cos(a) + uy * Math.sin(a)) * c) }
      trace(ink, main, { w: o.w * lerp(0.62, 1.10, rim) * fine, load: o.load * lerp(0.75, 1.5, rim) * fine, color: GALL, mask: o.mask, seed: s }, curl ? [0.35, 1, 0.8, 0.5, 0.35] : [0.35, 1, 0.75, 0.15], 4, 0.6)
      // finer ones keep it company for a while
      if (fine > 0.75) for (let j = 1; j <= 2; j++) { const a = lerp(0.04, 0.40, u(m, i, j, 7)); trace(ink, way(clamp(v + (j === 1 ? 1 : -1) * lerp(0.16, 0.36, u(m, i, j, 6)) / count, 0.01, 0.99), a, clamp(a + lerp(0.25, 0.60, u(m, i, j, 8)), 0, 0.96)), { w: o.w * 0.5, load: o.load * 0.75, color: GALL, mask: o.mask, seed: s + j }, [0.2, 1, 0.2], 5, 0.6) }
    }
  }
}
/** Whether a line only goes round a flame. */
export function girds(l: ArrayLike<number>, flames: readonly Path[]): boolean {
  let on = 0; const n = l.length >> 1, every = Math.max(1, Math.floor(n / 24)); let seen = 0
  for (let i = 0; i < n; i += every) { seen++; const x = l[i * 2]!, y = l[i * 2 + 1]!; if (flames.some((p) => { for (let k = 0, m = p.length; k < m; k += 2) { const j = (k + 2) % m, ax = p[k]!, ay = p[k + 1]!, ex = p[j]! - ax, ey = p[j + 1]! - ay, t = clamp(((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey || 1)); if (Math.hypot(ax + ex * t - x, ay + ey * t - y) < 7) return true } return false })) on++ }
  return on > seen * 0.6
}
