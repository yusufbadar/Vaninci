/**
 * Things that strangers draw in a hundred ways: a stemmed glass, a fence, a church. Names of parts are no help there, so
 * these look at the ink itself: how wide a thing is at each height, where its lines run steep, how its skyline steps.
 */
import type { CleanStroke, SceneObject } from '../../types.ts'
import { type Poly, band, between, bounds, box, chance, choose, clamp, curve, envelope, flipped, hull, inside, key, lerp, moved, oval, simplify, size, toward, turned, within } from './geom.ts'
import { echo, facet, playing, strokesOf, weight } from './cuts.ts'
import type { Stage } from './stage.ts'
import type { Recipe } from './things.ts'

/* ------------------------------------------------------------------ a glass on a stem */

/**
 * In his still lifes of 1914 to 1924 a glass stays a glass because its profile, the round of its rim and its foot are all
 * there, only seen from different sides. Paints one if there is a stem in the drawing, and says whether it did.
 */
export function goblet(s: Stage, o: SceneObject, k: number): boolean {
  const b = o.box, all = strokesOf(s, o).filter((q) => q.thin && q.role !== 'handle'), n = 44
  if (!all.length || b.h < 24 || playing(s, o, 'handle').length) return false
  const { lo, hi } = envelope(all, b.y, b.y + b.h, n), wide = Array.from(lo, (l, i) => (hi[i]! >= l ? hi[i]! - l : -1)), W = wide.reduce((a, v) => Math.max(a, v), 0), Y = (i: number) => b.y + (b.h * i) / (n - 1)
  // the stem: the longest narrow stretch with something wide above it
  let a = 0, z = -1
  for (let i = 0, from = -1, seen = 0; i <= n; i++) {
    const v = i < n ? wide[i]! : 1e9
    if (v < W * 0.36 && seen >= 5) { if (from < 0) from = i } else { if (from >= 0 && i - from > z - a + 1) { a = from; z = i - 1 } from = -1 }
    if (v > W * 0.5) seen++
  }
  // rows without ink at its end are only the lift of a pen
  while (z > a && wide[z]! < 0) z--
  if (z - a + 1 < n * 0.12 || a < n * 0.2) return false
  const X = (i: number) => (lo[i]! + hi[i]!) / 2, solid = (from: number, to: number) => { const v: number[] = []; for (let i = from; i <= to; i++) if (wide[i]! >= 0) v.push(X(i)); return v.length ? v.reduce((p, q) => p + q, 0) / v.length : b.x + b.w / 2 }
  const xs = solid(a, Math.min(z, a + 3)), xe = solid(Math.max(a, z - 3), z), ys = Y(a), ye = Y(z)
  // the mouth is where the bowl stops growing: a drawn rim starts as a point
  let m = 0; while (m < a - 3 && (wide[m]! < W * 0.3 || wide[m + 1]! - wide[m]! > W * 0.07)) m++
  const L: Poly = [], R: Poly = [], half = (i: number) => Math.max(Math.abs(lo[i]! - xs), Math.abs(hi[i]! - xs)), lone = wide.slice(m, a).filter((v) => v >= 0 && v < W * 0.3).length > (a - m) * 0.5, step = Math.max(1, Math.round((a - m) / 9))
  for (let i = m; i < a; i += step) { if (wide[i]! < 0) continue; const [l, r] = lone ? [xs - half(i), xs + half(i)] : [lo[i]!, hi[i]!]; L.push(l, Y(i)); R.push(r, Y(i)) }
  if (L.length < 6) return false
  const stem = clamp(solid2(wide, a, z), W * 0.07, W * 0.17) / 2, last = a - 1; if (wide[last]! >= 0 && !lone) { L.push(lo[last]!, Y(last)); R.push(hi[last]!, Y(last)) }
  L.push(xs - stem, ys); R.push(xs + stem, ys)
  const bowl: Poly = curve([...L, ...flipped(R)], true, 2, new Set([0, L.length / 2 - 1, L.length / 2, L.length - 1])), q = bounds(bowl), xm = (L[0]! + R[0]!) / 2, ym = L[1]!, rx = Math.max(W * 0.2, (R[0]! - L[0]!) / 2), lean = clamp(Math.atan2(xm - xs, ys - ym), -0.6, 0.6), ry = clamp(rx * 0.3, 2, (ys - ym) * 0.3)
  const e = s.lee, w = weight(Math.max(b.w, b.h)), S = Math.max(b.w, b.h), im = s.scene.imagination, tint = o.tint ? s.tint(o.tint) : null, pale = s.c('#dfe6e0'), dark = s.c(chance(k, 1) < 0.55 ? '#1f1b18' : '#1c2b66'), cold = s.c('#8fa6bd'), fx = (t: number) => lerp(xs, xe, t), fy = (t: number) => lerp(ys, ye, t)
  // foot: as wide as it was drawn, or as wide as a glass needs
  const below = wide.slice(z + 1).reduce((p, v) => Math.max(p, v), 0), fr = clamp(below / 2, W * 0.3, W * 0.62), foot = oval(xe + (below > W * 0.3 ? clamp(solid(Math.min(n - 1, z + 1), n - 1) - xe, -fr * 0.4, fr * 0.4) : 0), Math.max(ye, b.y + b.h - fr * 0.25), fr, fr * 0.27, between(k, 2, -0.05, 0.05)), f = bounds(foot)
  if (im > 0.25) s.plane([f.cx, f.cy, f.cx + e * fr * 0.7, f.cy - fr * 0.1, f.cx + e * fr * 2.5, f.cy + fr * 0.2, f.cx + e * fr * 2.2, f.cy + fr * 0.62, f.cx + e * fr * 0.2, f.cy + fr * 0.42], s.c('#2a2723'), { key: key(k, 3), under: s.c('#33705a'), dir: 0.15, rough: 0.8 })
  // the same glass seen from the other side: half a profile, slipped out behind the first
  if (im > 0.3 && S > 60) for (const h of toward(moved(turned(bowl, xs, ys, -0.10 * e), e * W * 0.17, -W * 0.02), xs + e * W * 0.17, ym, 0.02, 1, e * 9999, ym)) { s.plane(h, cold, { key: key(k, 4), under: s.black, dir: 1.4, rough: 0.7 }); s.contour(h, w * 0.7, key(k, 5), { gaps: 0.35 }) }
  s.shape(foot, s.cream, { key: key(k, 6), under: s.black, dir: 0.1 }, w * 0.95)
  for (const h of toward(foot, xe, f.cy, 0.3, -1, xe + e * 999, f.cy)) s.plane(h, dark, { key: key(k, 7), under: s.cream, dir: 0.1 })
  const post = (t: number) => stem * (1 + 0.9 * Math.abs(t - 0.42) ** 1.6) * 2, rod = band([xs, ys - 2, fx(0.33), fy(0.33), fx(0.66), fy(0.66), xe, f.cy], post)
  s.shape(rod, s.cream, { key: key(k, 8), under: dark, dir: 1.5 }, w * 0.8)
  for (const h of toward(rod, xs + e * stem * 0.1, ys, xe - xs, f.cy - ys, xs + e * 999, ys)) s.plane(h, dark, { key: key(k, 9), under: s.cream, dir: 1.5 })
  if (S > 130) { const g = oval(fx(0.42), fy(0.42), stem * 1.9, stem * 1.15); s.shape(g, cold, { key: key(k, 10), under: dark }, w * 0.7) }
  // the bowl: one half in the light, one in the dark, and the wine stands at two heights
  s.plane(bowl, pale, { key: key(k, 11), under: cold, dir: 1.5, rough: 0.6 })
  const fold = q.cx + e * q.w * between(k, 12, 0.0, 0.1), halfOf = (p: Poly, side: number) => toward(p, fold, q.cy, (xm - xs) * 0.4 + 0.02 * W, -(ys - ym), fold + side * 9999, q.cy)
  for (const h of halfOf(bowl, e)) s.plane(h, dark, { key: key(k, 13), under: pale, dir: 1.4, rough: 0.6 })
  const mark = all.find((g) => !g.closed && g.box.w > W * 0.4 && g.box.h < W * 0.24 && g.box.y + g.box.h / 2 > ym + (ys - ym) * 0.14 && g.box.y + g.box.h / 2 < ys - (ys - ym) * 0.12), level = mark ? mark.box.y + mark.box.h / 2 : lerp(ym, ys, between(k, 14, 0.36, 0.5)), wine = tint ?? s.c(choose(k, 15, ['#c9372a', '#c9372a', '#d9a544', '#8c2b2a'])), slip = (ys - ym) * (mark ? 0.04 : 0.1)
  for (const side of [-e, e]) for (const h of halfOf(bowl, side)) for (const g of toward(h, xs, level + (side === e ? slip : -slip), 1, 0, xs, 9999)) s.plane(g, side === e ? s.steps(wine).dark : wine, { key: key(k, 16, side), under: dark, dir: 0.1, rough: 0.55 })
  if (S > 70) {
    // the wine's own round face, seen from above in the lit half; and the cuts in the glass that run together at the stem
    for (const h of halfOf(oval(fold, level - slip, q.w * 0.46, ry * 0.8, lean * 0.5), -e)) for (const g of insideOf(h, bowl)) s.plane(g, s.steps(wine).light, { key: key(k, 18), under: wine, dir: 0.1 })
    for (let i = 0; i < 3; i++) { const u = -e * (0.16 + i * 0.24), y0 = lerp(ym, ys, 0.62 + i * 0.05), x = xs + (u * W) / 2; if (inside(bowl, x, y0)) s.ink([x, y0, lerp(x, xs, 0.72), lerp(y0, ys, 0.86)], w * 0.6, { key: key(k, 19 + i), taper: 0.5 }) }
    const gx = lerp(fold, e > 0 ? q.x1 : q.x0, 0.6); s.line([gx, lerp(ym, ys, 0.2), gx - e * W * 0.02, lerp(ym, ys, 0.5)], w * 0.9, s.cream, { key: key(k, 22), taper: 0.5, dry: 0.25 })
  }
  s.contour(bowl, w * 1.15, key(k, 23), { gaps: 0.04 })
  // and the whole round of the rim, though from here one would hardly see it
  const rim = oval(xm, ym, rx * 1.02, ry, lean * 0.9)
  s.shape(rim, s.cream, { key: key(k, 24), under: dark, dir: 0.1, rough: 0.5 }, w)
  for (const h of toward(rim, xm + e * rx * 0.1, ym, 0.4, -1, xm + e * 999, ym)) s.plane(h, cold, { key: key(k, 25), under: s.cream, dir: 0.1 })
  if (S > 90) s.ink(oval(xm, ym + ry * 0.1, rx * 0.8, ry * 0.62, lean * 0.9), w * 0.55, { key: key(k, 26), closed: true, dry: 0.35 })
  return true
}
/** middle width of a run of rows */
const solid2 = (wide: number[], a: number, z: number) => { const v = wide.slice(a, z + 1).filter((x) => x >= 0).sort((p, q) => p - q); return v.length ? v[v.length >> 1]! : 0 }
/** a small convex shape trimmed to a larger one */
const insideOf = (small: Poly, large: Poly) => within(large, small)

/** What rises from a cup: pale ribbons, one side of each in shade. */
export function steam(s: Stage, list: readonly CleanStroke[], k: number, w: number) {
  for (const [i, q] of list.entries()) { const run = curve(simplify(q.pts, 3), false, 3), t = clamp(Math.hypot(q.box.w, q.box.h) * 0.09, 3, 15); s.shape(band(run, (u) => t * (0.45 + 0.9 * Math.sin(Math.PI * clamp(u * 0.9 + 0.05)))), i & 1 ? s.c('#c9c4d4') : s.cream, { key: key(k, 1 + i), under: s.c('#8fa6bd'), rough: 0.7 }, w * 0.7) }
}

/* ------------------------------------------------------------------ a fence */

interface Post { x0: number; y0: number; x1: number; y1: number }
/** Every stretch of ink that runs steeply up or down, from its top to its foot. */
function steep(list: readonly CleanStroke[], least: number): Post[] {
  const out: Post[] = []
  for (const q of list) {
    const p = simplify(q.pts, 2.2)
    let from = -1, sign = 0
    const end = (i: number) => { if (from >= 0) { const [ax, ay, bx, by] = [p[from]!, p[from + 1]!, p[i]!, p[i + 1]!]; if (Math.abs(by - ay) >= least) out.push(ay < by ? { x0: ax, y0: ay, x1: bx, y1: by } : { x0: bx, y0: by, x1: ax, y1: ay }) } from = -1; sign = 0 }
    for (let i = 0; i + 3 < p.length; i += 2) { const dx = p[i + 2]! - p[i]!, dy = p[i + 3]! - p[i + 1]!, up = Math.abs(dy) > Math.abs(dx) * 2.2 ? Math.sign(dy) : 0; if (!up || (sign && up !== sign)) end(i); if (up && from < 0) { from = i; sign = up } }
    end(p.length - 2)
  }
  return out.sort((a, z) => a.x0 + a.x1 - z.x0 - z.x1)
}

/** Pickets in two or three tones, pointed as they were drawn, each with a side in shade; two brown rails behind them. */
export const fence: Recipe = (s, o, k) => {
  const b = o.box, S = Math.max(b.w, b.h), H = b.h, w = weight(S) * 0.9, all = strokesOf(s, o).filter((q) => q.thin), e = s.lee, im = s.scene.imagination
  let posts = steep(all, H * 0.24).slice(0, 400)
  // the same line gone over twice is one line
  posts = posts.filter((p, i) => !posts.slice(0, i).some((q) => Math.abs(p.x0 - q.x0) + Math.abs(p.x1 - q.x1) < b.w * 0.02 + 3 && Math.min(p.y1, q.y1) - Math.max(p.y0, q.y0) > 0))
  if (posts.length < 2) { const n = clamp(Math.round(b.w / (H * 0.4 + 12)), 3, 9); posts = Array.from({ length: n }, (_, i) => { const x = b.x + (b.w * (i + 0.5)) / n; return { x0: x, y0: b.y, x1: x, y1: b.y + H } }) }
  posts = posts.slice(0, 60)
  const gaps = posts.slice(1).map((p, i) => (p.x0 + p.x1 - posts[i]!.x0 - posts[i]!.x1) / 2), mid = [...gaps].sort((a, z) => a - z)[gaps.length >> 1] ?? b.w * 0.3
  // two neighbours whose tops are joined by ink are the two sides of one board, and that ink is its head
  const heads = posts.slice(1).map((r, i) => {
    const l = posts[i]!, top = Math.max(l.y0, r.y0), g = gaps[i]!
    if (g < 4 || g > Math.max(mid * 2.3, H * 0.2) || g > b.w * 0.56) return null
    let peak: [number, number] | null = null, x0 = Infinity, x1 = -Infinity
    for (const q of all) if (q.box.x < r.x0 && q.box.x + q.box.w > l.x0 && q.box.y < top + H * 0.09) for (let j = 0; j < q.pts.length; j += 2) { const x = q.pts[j]!, y = q.pts[j + 1]!; if (x > l.x0 + g * 0.12 && x < r.x0 - g * 0.12 && y < top + H * 0.09) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); if (!peak || y < peak[1]) peak = [x, y] } }
    return peak && (x1 - x0 >= g * 0.3 || peak[1] < top - H * 0.02) ? peak : null
  })
  const planks: { p: Poly; k: number }[] = [], slim = clamp(Math.min(mid * 0.52, H * 0.13), 3, 40), used = new Set<number>()
  for (const [i, h] of heads.entries()) {
    if (!h) continue
    const l = posts[i]!, r = posts[i + 1]!, peak = h, flat = peak[1] > Math.min(l.y0, r.y0) - gaps[i]! * 0.12
    used.add(i).add(i + 1)
    planks.push({ p: flat ? [l.x0, l.y0, r.x0, r.y0, r.x1, r.y1, l.x1, l.y1] : [l.x0, l.y0, peak[0], peak[1], r.x0, r.y0, r.x1, r.y1, l.x1, l.y1], k: key(k, 10, Math.round(l.x0)) })
  }
  for (const [i, p] of posts.entries()) if (!used.has(i)) { const j = key(k, 11, Math.round(p.x0)), t = slim * between(j, 1, 0.85, 1.15), y = p.y0 + t * 0.55; planks.push({ p: [p.x0 - t / 2, y, p.x0 + between(j, 2, -0.1, 0.1) * t, p.y0 - t * 0.3, p.x0 + t / 2, y, p.x1 + t / 2, p.y1, p.x1 - t / 2, p.y1], k: j }) }
  planks.sort((a, z) => a.p[0]! - z.p[0]!)
  const top = posts.map((p) => p.y0).sort((a, z) => a - z)[posts.length >> 1]!, low = posts.map((p) => p.y1).sort((a, z) => a - z)[posts.length >> 1]!, tall = Math.max(10, low - top)
  // rails: long level lines, or the two that every fence has
  const rails: [number, number, number, number][] = []
  for (const q of all) { const p = q.pts, n = p.length; if (q.box.w < b.w * 0.42 || q.box.h > Math.max(q.box.w * 0.3, 8)) continue; const [ax, ay, bx, by] = p[0]! < p[n - 2]! ? [p[0]!, p[1]!, p[n - 2]!, p[n - 1]!] : [p[n - 2]!, p[n - 1]!, p[0]!, p[1]!]; if ((ay + by) / 2 > top + tall * 0.06 && !rails.some((r) => Math.abs((r[1] + r[3] - ay - by) / 2) < tall * 0.09)) rails.push([ax, ay, bx, by]) }
  if (!rails.length) for (const t of [0.3, 0.72]) rails.push([b.x - slim * 0.4, lerp(top, low, t) + between(k, 3, -3, 3), b.x + b.w + slim * 0.4, lerp(top, low, t) + between(k, 4, -3, 3)])
  const tint = o.tint ? s.tint(o.tint) : null, wood = choose(k, 5, [['#ece9dd', '#cda257', '#b9c9d6'], ['#cda257', '#ece0c2', '#a8622c'], ['#ece9dd', '#8fbada', '#ecbd36'], ['#d8b27a', '#ece9dd', '#7d9f8d']] as const), bar = s.c('#6b4a36'), thick = clamp(tall * 0.075, 3, 20)
  if (im > 0.25) for (const p of planks) { const q = bounds(p.p), L = Math.min(tall * 0.4, 90); s.plane([q.x0, low - 1, q.x1, low - 1, q.x1 + e * L * 1.1, low + L * 0.36, q.x0 + e * L * 1.1, low + L * 0.36], s.c('#2a2723'), { key: key(p.k, 9), under: s.c('#33705a'), dir: 0.3, rough: 0.8 }) }
  for (const [i, r] of rails.entries()) { const q = band([r[0], r[1], r[2], r[3]], thick); s.shape(q, bar, { key: key(k, 6 + i), under: s.black, dir: Math.atan2(r[3] - r[1], r[2] - r[0]) }, w * 0.75); if (thick > 6) for (const h of toward(q, r[0], r[1], r[2] - r[0], r[3] - r[1], r[0], 9999)) s.plane(h, s.c('#3a261c'), { key: key(k, 8 + i), under: bar, dir: 0.05 }) }
  for (const [i, { p, k: j }] of planks.entries()) {
    const c = tint ? (i % 3 === 1 ? s.steps(tint).light : i % 3 === 2 ? s.steps(tint).partner : tint) : s.c(wood[i % 3]!), st = s.steps(c), q = bounds(p), z = s.plane(p, c, { key: j, under: st.dark, dir: 1.52, rough: 0.6 })
    for (const h of toward(p, q.cx + e * q.w * 0.14, q.cy, 0.02, 1, q.cx + e * 999, q.cy)) s.plane(h, st.dark, { key: key(j, 3), under: c, dir: 1.5, rough: 0.65 })
    // the grain of the wood on every third
    if (q.w > 15 && i % 3 === 0) s.stripes(z, 1.52, Math.max(6, q.w * 0.24), w * 0.45, st.dark, { late: 0.3, dry: 0.4, taper: 0.4 })
    s.contour(p, w, key(j, 4), { gaps: 0.03 })
    if (q.w > 12) for (const r of rails) { const y = lerp(r[1], r[3], clamp((q.cx - r[0]) / Math.max(1, r[2] - r[0]))); if (y > q.y0 + 4 && y < q.y1 - 4) s.line([q.cx - e * q.w * 0.12, y, q.cx - e * q.w * 0.12 + 0.6, y], clamp(q.w * 0.14, 2.4, 6), s.black, { taper: 0, swell: 0, dry: 0 }) }
  }
}

/* ------------------------------------------------------------------ a church */

/** Two short strokes across each other, one upright and one level: where, how high, how wide. */
function crossOf(list: readonly CleanStroke[], S: number): { x: number; y: number; w: number; h: number; q: CleanStroke[] } | null {
  const small = list.filter((q) => q.thin && Math.max(q.box.w, q.box.h) < S * 0.5 && Math.max(q.box.w, q.box.h) > S * 0.02).sort((a, z) => a.box.y - z.box.y).slice(0, 24)
  for (const a of small) for (const z of small) {
    if (a === z || a.box.h < a.box.w * 1.25 || z.box.w < z.box.h * 1.1) continue
    const x = a.box.x + a.box.w / 2, y = z.box.y + z.box.h / 2, g = S * 0.02
    if (x > z.box.x - g && x < z.box.x + z.box.w + g && y > a.box.y - g && y < a.box.y + a.box.h * 0.8 && z.box.w < S * 0.42) return { x, y, w: z.box.w, h: a.box.h, q: [a, z] }
  }
  return null
}

/** Their church, block by block as its skyline steps: the nave, the tower with its hat, the cross, and a side turned to the front. */
export function church(s: Stage, o: SceneObject, k: number): boolean {
  const b = o.box, S = Math.max(b.w, b.h), all = strokesOf(s, o).filter((q) => q.thin && q.tool !== 'eraser'), holes = all.filter((q) => q.closed && q.box.w * q.box.h < b.w * b.h * 0.2)
  // the bars of a window are no cross
  const pane = (q: CleanStroke) => { const x = q.box.x + q.box.w / 2, y = q.box.y + q.box.h / 2; return q.role === 'window' || holes.some((c) => c !== q && x > c.box.x && x < c.box.x + c.box.w && y > c.box.y && y < c.box.y + c.box.h) }, cross = crossOf(all.filter((q) => q.box.y < b.y + b.h * 0.45 && !pane(q)), S), body = all.filter((q) => !cross?.q.includes(q) && !['chimney', 'smoke', 'window', 'door'].includes(q.role))
  if (S < 46 || !body.length) return false
  const base = Math.max(...body.map((q) => q.box.y + q.box.h)), x0 = Math.min(...body.map((q) => q.box.x)), x1 = Math.max(...body.map((q) => q.box.x + q.box.w)), n = 64, W = x1 - x0, { lo } = envelope(body, x0, x1, n, true), H = base - Math.min(...Array.from(lo)), X = (i: number) => x0 + (W * i) / (n - 1)
  if (!(W > 20 && H > 30)) return false
  // columns nobody drew over take the height of their neighbours
  let last = Array.from(lo).find((v) => v < 1e6) ?? base; const top = Array.from(lo, (v) => (v < 1e6 ? (last = v) : last))
  // blocks end where the skyline jumps
  const blocks: { a: number; z: number }[] = []
  for (let i = 1, from = 0; i <= n; i++) if (i === n || Math.abs(top[i]! - top[i - 1]!) > H * 0.11) { if (i - from >= 3 || !blocks.length) blocks.push({ a: from, z: i - 1 }); else blocks[blocks.length - 1]!.z = i - 1; from = i }
  const shapes = blocks.map(({ a, z }) => {
    const run = simplify(Array.from({ length: z - a + 1 }, (_, i) => [X(a + i), top[a + i]!]).flat(), H * 0.014), peak = Math.min(...top.slice(a, z + 1)), l = top[a]!, r = top[z]!
    // a spire on a wide wall: its shoulders are the level most of the block has
    const level = [...top.slice(a, z + 1)].sort((p, q) => p - q)[Math.floor((z - a) * 0.72)]!, wide = X(z) - X(a), ends = Math.max(l, r), eave = Math.max(ends, level) - peak > wide * 0.1 ? Math.min(ends - level < (ends - peak) * 0.25 ? level : ends, base - 6) : null
    return { x0: X(a), x1: X(z), wide, peak, eave, p: [...run, X(z), base, X(a), base] as Poly, spire: eave !== null && top.slice(a, z + 1).filter((v) => v < lerp(eave, peak, 0.3)).length < (z - a + 1) * 0.45 && eave - peak > wide * 0.35 }
  }), tallest = shapes.reduce((p, q) => (q.peak < p.peak ? q : p)), others = shapes.filter((q) => q !== tallest), tower = others.length > 0 && tallest.wide < W * 0.6 && Math.min(...others.map((q) => q.peak)) - tallest.peak > H * 0.22
  if (!cross && !(tower && tallest.eave !== null) && !tallest.spire) return false
  const w = weight(S), e = s.lee, im = s.scene.imagination, tint = o.tint ? s.tint(o.tint) : null, stones = choose(k, 1, [['#ece5d2', '#d3b173', '#8f86b4', '#c9372a'], ['#e3b7a2', '#ece9dd', '#5d7f8c', '#1c2b66'], ['#ecd9a8', '#b9c9d6', '#6d5aa6', '#33705a'], ['#ece9dd', '#cda257', '#46366f', '#a8542f']] as const), roof = s.c(stones[3])
  if (im > 0.3) {
    echo(s, shapes.flatMap((q) => q.p), key(k, 2)); const y = H * 0.16
    s.plane([e > 0 ? x1 : x0, base - 2, (e > 0 ? x1 : x0) + e * W * 0.46, base + y * 0.4, (e > 0 ? x1 : x0) + e * W * 0.3, base + y, x0 + W * 0.3, base + y * 0.8, x0 + W * 0.2, base], s.c('#2a2723'), { key: key(k, 3), under: s.c('#33705a'), dir: 0.15, rough: 0.8 })
  }
  // low ones first, the tower stands in front of them
  for (const [i, q] of [...shapes].sort((a, z) => z.peak - a.peak).entries()) {
    const j = key(k, 10, Math.round(q.x0)), c = tint && i === 0 ? tint : s.c(q === tallest && shapes.length > 1 ? stones[1] : stones[0]), st = s.steps(c), edge = e > 0 ? q.x1 : q.x0, high = q.eave ?? q.peak, dep = e * clamp(q.wide * 0.26, 8, W * 0.2)
    if (im > 0.3 && S > 70) { const side: Poly = [edge, high, edge + dep, high - Math.abs(dep) * 0.22, edge + dep * 1.04, base + Math.abs(dep) * 0.12, edge, base], z = s.shape(side, s.c(stones[2]), { key: key(j, 1), under: s.black, dir: 1.5, rough: 0.65 }, w * 0.9); if (S > 150 && chance(j, 2) < 0.6) s.stripes(z, 1.5, Math.abs(dep) * 0.3, w * 0.7, s.cream, { late: 0.1 }) }
    facet(s, q.p, c, { k: key(j, 3), w, at: [lerp(q.x0, q.x1, between(j, 4, 0.42, 0.62)), base], lean: 0.05 * e, dir: 1.5, steps: { ...st, light: c } })
    if (q.eave !== null) {
      // its hat: a lit side and a dark one that meet under the point
      const cap = toward(q.p, q.x0, q.eave, 1, 0, q.x0, -9999).sort((a, z) => size(z) - size(a))[0]
      if (cap && size(cap) > 30) { const g = bounds(cap), at = cap.findIndex((v, m) => m & 1 && v === g.y0), f = facet(s, cap, roof, { k: key(j, 5), w: w * 1.05, at: [cap[at - 1] ?? g.cx, g.y0], lean: 0.02 }); if (S > 130) s.stripes(f[0] ?? null, 0.12, Math.max(9, g.h * 0.17), w * 0.6, s.steps(roof).light, { late: 0.15 }) }
      else s.ink([q.x0, q.eave, q.x1, q.eave], w * 0.8, { key: key(j, 6) })
    }
    // a bell window in the tower
    if (q === tallest && shapes.length > 1 && q.wide > 26) { const y = lerp(high, base, 0.16), a = q.wide * 0.17, h = Math.min(q.wide * 0.62, (base - high) * 0.24), c0 = (q.x0 + q.x1) / 2; s.shape(arch(c0, y + h, a, h), s.night > 0.4 ? s.role('windowLit') : s.black, { key: key(j, 7), under: s.c('#1c2b66') }, w * 0.7); if (S > 150) for (let r = 1; r < 3; r++) s.line([c0 - a * 0.8, y + (h * r) / 3 + h * 0.1, c0 + a * 0.8, y + (h * r) / 3 + h * 0.02], w * 0.6, s.cream, { key: key(j, 8 + r) }) }
  }
  // what was drawn on the walls: the door under its arch, windows
  const inner = all.filter((q) => !cross?.q.includes(q) && q.box.w < W * 0.5 && q.box.h < H * 0.6 && q.box.y > b.y + b.h * 0.3 && q.box.x > x0 + W * 0.03 && q.box.x + q.box.w < x1 - W * 0.03), doors = inner.filter((q) => (q.role === 'door' || (q.box.y + q.box.h > base - H * 0.12 && q.box.h > q.box.w * 0.7)) && q.box.h > H * 0.08).sort((a, z) => z.box.w * z.box.h - a.box.w * a.box.h)
  const nave = shapes.reduce((p, q) => (q.wide > p.wide ? q : p)), d = doors[0]?.box, dw = d ? Math.max(d.w, H * 0.06) / 2 : clamp(nave.wide * 0.11, 5, 40), dh = d ? Math.max(d.h, dw * 1.6) : dw * 3.4, dx = d ? d.x + d.w / 2 : (nave.x0 + nave.x1) / 2, dy = d ? Math.min(base, d.y + d.h) : base
  if (d || S > 80) { const p = arch(dx, dy, dw, dh); facet(s, p, s.c(tint ? '#1f1b18' : chance(k, 4) < 0.5 ? '#46291e' : '#1c2b66'), { k: key(k, 5), w: w * 0.9, lean: 0.02, dir: 1.55 }); if (dw > 12) s.ink([dx, dy, dx, dy - dh * 0.96], w * 0.6, { key: key(k, 6) }) }
  for (const [i, q] of inner.filter((g) => g.role !== 'door' && !(d && g.box.x > d.x - 6 && g.box.x + g.box.w < d.x + d.w + 6 && g.box.y > d.y - 6)).filter((g) => g !== doors[0] && Math.min(g.box.w, g.box.h) > 7 && (g.closed || size(hull(g.pts)) > g.box.w * g.box.h * 0.4)).slice(0, 8).entries()) { const r = bounds(hull(q.pts)); s.shape(arch(r.cx, r.y1, r.w / 2, r.h), s.night > 0.4 ? s.role('windowLit') : i & 1 ? s.c('#8fbada') : s.c('#1c2b66'), { key: key(k, 40 + i), under: s.black }, w * 0.8); s.line([r.cx, r.y1, r.cx, r.y0 + r.h * 0.1], w * 0.6, s.cream, { key: key(k, 50 + i) }) }
  if (cross) {
    // the cross stands in black before the sky, its bar where they put it
    const t = clamp(S * 0.022, 3, 13), at = Math.max(tallest.peak, cross.q[0]!.box.y + cross.h), u = Math.max(cross.w / 2, t * 2)
    s.line([cross.x, Math.min(cross.q[0]!.box.y, cross.y - t * 2), cross.x, at + 2], t * 1.5, s.black, { key: key(k, 7), taper: 0, swell: 0.15, dry: 0.05 }); s.line([cross.x - u, cross.y + between(k, 9, -1, 1), cross.x + u, cross.y], t * 1.5, s.black, { key: key(k, 8), taper: 0, swell: 0.15, dry: 0.05 })
    s.line([cross.x - e * t * 0.35, cross.y - t * 1.6, cross.x - e * t * 0.35, at - t], t * 0.45, s.c('#ecbd36'), { key: key(k, 11), taper: 0.2 }); s.line([cross.x - u * 0.8, cross.y - t * 0.3, cross.x + u * 0.8, cross.y - t * 0.3], t * 0.45, s.c('#ecbd36'), { key: key(k, 12), taper: 0.2 })
  }
  return true
}
const arch = (x: number, y: number, w: number, h: number): Poly => (h > w * 1.4 ? curve([x - w, y, x - w, y - h + w, x - w * 0.62, y - h + w * 0.3, x, y - h, x + w * 0.62, y - h + w * 0.3, x + w, y - h + w, x + w, y], false, 3, new Set([0, 1, 5, 6])) : box(x - w, y - h, w * 2, h))
