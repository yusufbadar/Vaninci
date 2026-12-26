/**
 * Open air. The sky is a few tall shapes whose edges are the subject's own edges run on; the ground lies in level
 * bands, one of them ploughed. Loud colour is rationed: for every blue there is a grey, a cream or a black.
 */
import type { RGB } from '../../types.ts'
import { extend } from '../../compose.ts'
import { type Poly, between, bounds, box, chance, choose, clamp, curve, inside, key, lerp, simplify, size, toward, within } from './geom.ts'
import { type Plane, Skin } from './sheet.ts'
import { type Stage, hex, lightness, mix, shade, toLab } from './stage.ts'
import { type Cut, type Guide, type Pane, carve, guidesOf, lay } from './panes.ts'

/** Colours by the part they play: the main one, then deeper, paler, neutral, dark, and one from another key. */
interface Air { sky: string[]; far: string[]; land: string[]; stripe: string }
const AIRS: Air[] = [
  { sky: ['#7ba6c0', '#35608f', '#e9e3d1', '#a6a8ac', '#23273a', '#d8c062'], far: ['#6a6f8c', '#4f6f5c', '#dcd3ba'], land: ['#d6b260', '#8a4a2c', '#efe2bd', '#587d4c', '#1f1c1a', '#b8462e'], stripe: '#3a2a20' },
  { sky: ['#b4b1bd', '#74869f', '#ece9dd', '#8d8d88', '#2a2a32', '#9dc0cc'], far: ['#5d6a8a', '#8a7d6a', '#d9d3c4'], land: ['#8f9c62', '#3d5a49', '#e5d8ae', '#bd8c48', '#1d1b1a', '#c9694a'], stripe: '#274b3a' },
  { sky: ['#6b9fba', '#2f5a8a', '#f0ead8', '#c3b7a2', '#1f2a44', '#dea58e'], far: ['#8a5a4c', '#5f7d6e', '#ece0b8'], land: ['#dcb56a', '#a5532f', '#f1e5c3', '#3f7455', '#241d1a', '#8fa04e'], stripe: '#45291e' },
  { sky: ['#c9bd9e', '#8aa3b1', '#ebe7da', '#a98a5e', '#463f3c', '#5a92b2'], far: ['#7f86a4', '#8a5a3c', '#ece0b8'], land: ['#b5663a', '#5f3027', '#e6cfa0', '#6b8f55', '#262020', '#d9b45a'], stripe: '#45291e' },
]
/** Far hills, each: the lit side, the side in shade, the hatching. */
const HILLS: [string, string, string][] = [['#6a6f8c', '#4f6f5c', '#dcd3ba'], ['#7c8455', '#3f5a48', '#e6dcae'], ['#8a5a4c', '#5f7d6e', '#ece0b8'], ['#b98d4c', '#6b4a35', '#2c2522'], ['#4c7a80', '#2f4d5c', '#d9d3c4'], ['#9a958c', '#5c5a62', '#2b2a2e']]
const NIGHT: Air = { sky: ['#2b3a72', '#171f45', '#50709a', '#4b3f6b', '#0f1428', '#1f5257'], far: ['#4a4a7c', '#234a4c', '#7f86a8'], land: ['#3b3140', '#1c1a22', '#7a6a55', '#1f4a44', '#121016', '#5b2f48'], stripe: '#8f8470' }
/** Colours the visitor laid with a broad brush, top to bottom: they are not shapes on the picture, they are its sky and its field. */
const daubs = (s: Stage, role: string): RGB[] => s.scene.strokes.filter((q) => q.role === role && !q.thin && q.tool !== 'eraser').sort((a, b) => a.box.y - b.box.y).map((q) => s.tint(q.color))
/** Six panes' worth of colour out of one or two that were given. */
function family(s: Stage, given: RGB[], quiet: RGB, odd: RGB): RGB[] {
  const a = given[0]!, z = given[given.length - 1]!, p = s.steps(a), q = s.steps(z), mid = given[Math.floor(given.length / 2)]!
  return [given.length > 1 ? mid : a, p.dark, q.light, given.length > 1 ? z : mix(a, quiet, 0.55), mix(p.dark, s.black, 0.45), given.length > 2 ? given[1]! : mix(a, odd, 0.5)]
}
/** What a cut changes a colour to: most often a quieter neighbour, now and then the dark, rarely the odd one. */
const turn = (weights: number[]) => (old: number, k: number): number => { let r = chance(k, 9) * weights.reduce((a, w, i) => a + (i === old ? 0 : w), 0); for (let i = 0; i < weights.length; i++) { if (i === old) continue; r -= weights[i]!; if (r <= 0) return i } return (old + 1) % weights.length }

/** What stands in a landscape, the biggest first; what flies, flows or lies flat does not count. */
const FLAT = new Set(['sun', 'moon', 'star', 'cloud', 'bird', 'rain', 'rainbow', 'water', 'path', 'line', 'mass', 'grass', 'lightning', 'butterfly', 'airplane', 'balloon'])
const standing = (s: Stage) => s.scene.objects.filter((o) => !FLAT.has(o.kind) && Math.max(o.box.w, o.box.h) > 80).sort((a, z) => z.box.w * z.box.h - a.box.w * a.box.h)

/**
 * Colour is handed out by size: the widest pane gets the quietest paint, the loudest goes to the smallest. In his own
 * landscapes strong colour covers 3 to 12% of the picture. And no black pane right behind a figure, it would swallow it.
 */
function ration(panes: Pane[], paints: RGB[], k: number, heroes: { x: number; y: number; w: number; h: number }[] = []) {
  const frame = box(0, 0, 1000, 800), all = (p: Poly, f: Poly) => within(p, f).reduce((n, q) => n + size(q), 0), area = paints.map((_, i) => panes.reduce((n, q) => (q.c === i ? n + all(q.p, frame) : n), 0))
  const loud = paints.map((c, i) => { const [L, a, b] = toLab(c); return Math.hypot(a, b) + (L < 0.48 ? 0.11 : 0) + between(k, 300 + i, 0, 0.02) }), order = paints.map((_, i) => i)
  const big = [...order].sort((i, j) => area[j]! - area[i]!), calm = [...order].sort((i, j) => loud[i]! - loud[j]!), old = paints.slice()
  big.forEach((i, n) => { paints[i] = old[calm[n]!]! })
  const pale = order.filter((i) => lightness(paints[i]!) > 0.58).sort((i, j) => area[j]! - area[i]!)
  for (const q of panes) if (pale.length && lightness(paints[q.c]!) < 0.46 && heroes.some((h) => all(q.p, box(h.x, h.y, h.w, h.h)) > h.w * h.h * 0.06)) q.c = pale[Math.floor(chance(q.k, 21) * Math.min(3, pale.length))]!
}

/**
 * The air is folded with the slopes of whatever stands below it. The corners of a loose net wander, not the folds, so
 * neighbours share their edges; four come and go together, dense beside the thing and scarce far away. Each runs from
 * dark to light the same way: at a shared edge light stands against dark, and no line is needed.
 */
function net(s: Stage, y: number, fold: Fold) {
  standing(s).filter((o) => o.box.y < y + 40).slice(0, 2).forEach((o, rank) => {
    const j = s.keyOf(o), b = o.box, P = o.parts, cx = P.peak?.[0] ?? b.x + b.w / 2, top = P.peak?.[1] ?? b.y, L = clamp(Math.max(b.w, b.h) * 0.36, 66, 118), reach = rank ? 260 : 520
    const slope = clamp(P.wall ? Math.atan2(P.wall[1]! - top, P.wall[2]! / 2) : Math.atan2(b.h, b.w), 0.45, 1), a1 = slope + between(j, 801, -0.07, 0.07), a2 = Math.PI - slope + between(j, 802, -0.07, 0.07), ux = Math.cos(a1) * L, uy = Math.sin(a1) * L, vx = Math.cos(a2) * L, vy = Math.sin(a2) * L
    // no two folds of the air are equally wide, and none runs quite parallel to the next: narrow slivers beside broad boards
    const lane = (i: number, w: number) => between(key(j, 600 + i * 13 + w), 1, -0.36, 0.36), veer = (i: number, w: number) => between(key(j, 640 + i * 13 + w), 2, -0.018, 0.018)
    const V = (i: number, n: number): [number, number] => { const q = key(j, 900 + i * 37 + n * 11), a = i + lane(i, 0) + veer(i, 0) * n, e = n + lane(n, 7) + veer(n, 7) * i; return [cx + a * ux + e * vx + between(q, 1, -0.08, 0.08) * L, top + a * uy + e * vy + between(q, 2, -0.08, 0.08) * L] }
    const mid = (a: [number, number], z: [number, number]): [number, number] => [(a[0] + z[0]) / 2, (a[1] + z[1]) / 2]
    for (let i = -9; i <= 9; i++) for (let n = -9; n <= 9; n++) {
      const A = V(i, n), B = V(i + 1, n), C = V(i + 1, n + 1), D = V(i, n + 1), [x, z] = mid(A, C), d = Math.hypot(x - cx, z - top) / reach
      if (x < -90 || x > 1090 || z < -90 || z > y - 6) continue
      const q = key(j, 810 + i * 31 + n * 7), four = key(j, 700 + (i >> 1) * 31 + (n >> 1) * 7)
      if (chance(four, 1) > 1.05 - 0.75 * d || chance(q, 1) < 0.12) continue
      const along = chance(four, 2) < 0.6
      fold([...A, ...B, ...C, ...D], along ? mid(A, D) : mid(A, B), along ? mid(B, C) : mid(D, C), between(q, 5, 0.035, 0.07) * (1 - 0.4 * clamp(d)), along ? a1 : a2, q)
    }
  })
}

/** Broken light: wedges spread from the sun, or from the tip of what stands below, each cut across once or twice as if seen through ribbed glass. */
function fan(s: Stage, y: number, fold: Fold) {
  const sun = s.scene.objects.find((o) => o.kind === 'sun' || o.kind === 'moon'), o = sun ?? standing(s).find((q) => q.box.y < y + 40), j = key(s.seed, 812), x = sun ? sun.box.x + sun.box.w / 2 : o?.parts.peak?.[0] ?? (o ? o.box.x + o.box.w / 2 : between(j, 1, 200, 800)), z = sun ? sun.box.y + sun.box.h / 2 : o?.parts.peak?.[1] ?? o?.box.y ?? y, bare = sun ? Math.max(sun.box.w, sun.box.h) * 0.55 : 0
  const at = (a: number, r: number): [number, number] => [x + Math.cos(a) * r, z + Math.sin(a) * r], whole = Math.PI * (sun ? 2 : 1.1), start = sun ? between(j, 2, 0, 1) : -Math.PI * 1.05
  for (let i = 0, a = start; a < start + whole - 0.05; i++) {
    const q = key(j, 20 + i), e = Math.min(start + whole, a + between(q, 1, 0.13, 0.40)), far = [bare, bare + between(q, 2, 90, 230), bare + between(q, 3, 330, 560), 1500], m = (a + e) / 2
    for (let n = 0; n < 3; n++) {
      if (chance(q, 10 + n) < 0.24) continue
      const p = far[n]! < 1 ? [...at(a, 0), ...at(a, far[1]!), ...at(e, far[1]!)] : [...at(a, far[n]!), ...at(a, far[n + 1]!), ...at(e, far[n + 1]!), ...at(e, far[n]!)], r = Math.min(700, (far[n]! + far[n + 1]!) / 2), turn = (i + n) & 1
      fold(p, at(turn ? a : e, r), at(turn ? e : a, r), between(q, 14 + n, 0.035, 0.075) * [0.7, 1, 0.8][n]!, m, key(q, 17 + n))
    }
    a = e
  }
}

/** Set up in boards like a folding screen: every other one faces the light. */
function boards(s: Stage, y: number, fold: Fold) {
  const j = key(s.seed, 813), sway = between(j, 1, -0.2, 0.2)
  for (let i = 0, x = -90 - Math.abs(sway) * y; x < 1090 + Math.abs(sway) * y; i++) {
    const q = key(j, 30 + i), w = between(q, 1, 46, 158), a = sway + between(q, 2, -0.035, 0.035), e = sway + between(key(j, 31 + i), 2, -0.035, 0.035), y0 = chance(q, 3) < 0.55 ? -40 : y * between(q, 4, 0.04, 0.4), y1 = chance(q, 5) < 0.6 ? y + 60 : y * between(q, 6, 0.5, 0.92), up = (h: number, l: number, v: number): [number, number] => [l + v * (h - y), h + (l - 500) * sway * 0.25]
    if (chance(q, 7) > 0.2) { const p = [...up(y0, x, a), ...up(y0, x + w, e), ...up(y1, x + w, e), ...up(y1, x, a)], h = (y0 + y1) / 2; fold(p, up(h, i & 1 ? x : x + w, a), up(h, i & 1 ? x + w : x, a), between(q, 8, 0.035, 0.07), Math.PI / 2 - sway, q) }
    x += w
  }
}

/** Almost bare: a few long slants from rim to rim, and the paint itself. */
function slants(s: Stage, y: number, fold: Fold) {
  const j = key(s.seed, 814)
  for (let i = 0; i < 4; i++) {
    const q = key(j, 40 + i), x = between(q, 1, 80, 920), h = y * between(q, 2, 0.1, 0.8), a = (i & 1 ? -1 : 1) * between(q, 3, 0.35, 1.15), c = Math.cos(a), n = Math.sin(a), w = between(q, 4, 110, 330)
    fold([x - c * 1400, h - n * 1400, x + c * 1400, h + n * 1400, x + c * 1400 - n * w, h + n * 1400 + c * w, x - c * 1400 - n * w, h - n * 1400 + c * w], [x, h], [x - n * w, h + c * w], between(q, 5, 0.03, 0.055), a, q)
  }
}

/** Lays one fold over the air: the shape, where it is dark, where it is light, how much, which way the brush runs. */
type Fold = (p: Poly, from: [number, number], to: [number, number], step: number, dir: number, k: number) => void
/** No two skies are built alike. */
function rhyme(s: Stage, y: number, spare: Plane | null, own: boolean) {
  for (const q of s.planes) q.under = mix(q.under, q.color, 0.8)
  const sand = s.c('#c2a06a'), grey = s.c('#8d8a94'), way = chance(key(s.seed, 811), 1)
  const fold: Fold = (p, from, to, step, dir, k) => {
    const warm = own ? 1 : chance(k, 6)
    s.cross(p, 0, (r) => {
      if (r === spare || size(r.p) < 300) return null
      const c = warm < 0.2 ? mix(r.color, sand, 0.2) : warm < 0.45 ? mix(r.color, grey, 0.26) : r.color
      return { color: shade(c, -step), color2: shade(c, step * 0.7), grad: [...from, ...to], under: r.color, dir, key: key(k, 7), rough: r.rough }
    })
  }
  ;(way < 0.28 ? net : way < 0.56 ? fan : way < 0.8 ? boards : slants)(s, y, fold)
}

export interface Open { edge: Poly; sky: Plane[]; ground: Plane | null }

export function outdoors(s: Stage): Open {
  const { scene } = s, k = key(s.seed, 23), night = s.night > 0.5, f = night ? NIGHT : AIRS[Math.floor(chance(key(s.seed, 21), 1) * AIRS.length)]!, im = scene.imagination, y = scene.horizon, sea = scene.mood === 'seascape'
  const c = (h: string) => (night ? hex(h) : s.c(h)), above = daubs(s, 'sky'), below = daubs(s, 'ground'), airs = above.length ? family(s, above, c(f.sky[3]!), c(f.sky[5]!)) : f.sky.map(c)
  const drawn = scene.strokes.find((q) => q.role === 'horizon'), edge: Poly = drawn ? simplify(extend(drawn.pts), 5) : [-30, y + between(k, 1, -8, 8), lerp(200, 800, chance(k, 2)), y + (sea ? 0 : between(k, 3, -10, 6)), 1030, y + between(k, 4, -8, 8)]
  const under = (e: Poly, floor: number): Poly => [...e, e[e.length - 2]!, floor, e[0]!, floor]

  /* sky: upright shapes. Two cuts are his, the rest belong to what was drawn. */
  const guides: Guide[] = im > 0.3 ? [
    { x: between(k, 5, 180, 420), y: y - 4, a: -Math.PI / 2 + between(k, 6, -0.16, 0.16), k: key(k, 7), hops: 1 }, { x: between(k, 8, 600, 860), y: y - 4, a: -Math.PI / 2 + between(k, 9, -0.2, 0.2), k: key(k, 10), hops: 1 },
    { x: chance(k, 11) < 0.5 ? 8 : 992, y: y * between(k, 12, 0.22, 0.42), a: (chance(k, 11) < 0.5 ? 0 : Math.PI) + between(k, 13, -0.16, 0.16), k: key(k, 14), hops: 1 },
  ] : []
  const skyGuides = im > 0.15 ? [...guides, ...guidesOf(s)] : []
  let air: Pane[] = [{ p: [...edge, 1030, -30, -30, -30], c: 0, k }]
  const seams: Cut[] = []
  for (const g of skyGuides) air = carve(air, g, 11000, turn([2.8, 2.4, 2.2, 2.2, 1.2, 0.7]), seams)
  if (!above.length && !night) ration(air, airs, k, standing(s).slice(0, 4).map((o) => o.box))
  const sky = lay(s, air, seams, (i) => airs[i]!, (q) => ({ dir: between(q.k, 1, 1.1, 2.0), rough: 0.85, under: airs[(q.c + 2) % 6]! }))
  // one pane is ruled or scattered, no more, and that one is not folded
  const busy = im > 0.45 && (night || (chance(k, 16) < 0.55 && !scene.objects.some((o) => o.kind === 'rain'))) ? sky[Math.floor(chance(k, 15) * sky.length)] ?? null : null
  if (im > 0.35) rhyme(s, y, busy, above.length > 0)
  if (busy && night) s.dots(busy, 46, 3.2, c('#5f7fa8')); else if (busy) s.stripes(busy, 1.571 + between(k, 17, -0.05, 0.05), 40, 7, s.steps(busy.color).dark, { late: 0.3, dry: 0.45 })

  /* now and then all this is seen from indoors: the top of the window and one jamb, almost black */
  if (im > 0.5 && !sea && s.night < 0.5 && chance(k, 60) < 0.5) {
    const e = chance(k, 61) < 0.5 ? 1 : -1, x = e > 0 ? 1030 : -30, d = between(k, 62, 44, 78), h = between(k, 63, 26, 44), dark = s.c(choose(k, 64, ['#3a2a22', '#4b5054', '#2c2a2e']))
    s.shape([-30, -30, 1030, -30, 1030, e > 0 ? h * 1.4 : h * 0.6, -30, e > 0 ? h * 0.6 : h * 1.4], dark, { under: c(f.sky[3]!), dir: 0.03, key: key(k, 65), rough: 0.7, skin: Skin.crackle }, 5)
    s.shape([x, -30, x - e * (30 + d * 0.8), -30, x - e * (30 + d), y + 30, x, y + 40], c(f.land[1]!), { under: dark, dir: 1.55, key: key(k, 66), rough: 0.7 }, 5.5)
    s.ink([x - e * (30 + d * 0.42), -10, x - e * (30 + d * 0.5), y + 20], 3.4, { key: key(k, 67), dry: 0.4 })
  }

  /* far hills, when nobody drew any: two or three chords, a lit side and a dark one */
  const high = scene.objects.some((o) => o.kind === 'mountain' || o.kind === 'hill')
  if (im > 0.35 && !high && !sea && y > 170) {
    const top = clamp(y * 0.26, 34, 120) * im, x1 = between(k, 18, 130, 400), x2 = between(k, 19, 620, 900), e = s.lee
    const crest: Poly = [-30, y - top * 0.3, x1, y - top, x1 + between(k, 20, 120, 210), y - top * 0.34, lerp(x1, x2, 0.62), y - top * 0.42, x2, y - top * 0.78, 1030, y - top * 0.24], line = curve(crest, false, 6, new Set([1, 2, 4])), body = under(line, y + 40)
    const H = s.night > 0.4 ? f.far : HILLS[Math.floor(chance(k, 27) * HILLS.length)]!, bare = chance(k, 26) < 0.16, d = between(k, 72, 12, 30), strip: Poly = [-30, y - d, lerp(200, 800, chance(k, 73)), y - d - 5, 1030, y - d * between(k, 74, 0.6, 1.3)]
    // now and then there are none, only a far strip of woods or water
    const hill = s.plane(bare ? under(strip, y + 40) : body, c(H[bare ? 1 : 0]!), { under: c(f.land[4]!), dir: bare ? 0 : 0.35, key: key(k, 21), rough: 0.75 })
    if (!bare) for (const [x, h, i] of [[x1, top, 1], [x2, top * 0.78, 2]] as const) for (const q of toward(body, x, y - h, e * 0.7, 1, x + e * 999, y - h)) for (const r of toward(q, x + e * between(k, 22 + i, 150, 260), y, e * 0.3, 1, x, y)) s.plane(r, i === 1 ? c(H[1]!) : s.steps(c(H[0]!)).dark, { under: c(H[0]!), dir: 1.1, key: key(k, 25, i), rough: 0.75 })
    const fill = bare ? 1 : chance(k, 28)
    if (fill < 0.3) s.stripes(hill, between(k, 29, 0.4, 1.1) * -e, between(k, 31, 18, 34), 4, c(H[2]!), { late: 0.4, dry: 0.5 }); else if (fill < 0.45) s.dots(hill, 30, 3.4, c(H[2]!))
    s.ink(bare ? strip : line, 5, { key: key(k, 30), dry: 0.35, swell: 0.55 })
  }

  /* land or water */
  const floor = under(edge, 830)
  if (sea) return { edge, sky, ground: water(s, floor, edge, y, k) }
  const given = below.length ? below : drawn && !drawn.neutral ? [s.tint(drawn.color)] : [], lands = given.length ? family(s, given, c(f.land[1]!), c(f.land[0]!)) : f.land.map(c), H = 800 - y
  let land: Pane[] = [{ p: floor, c: 0, k: key(k, 31) }]
  const rows: Guide[] = [], left = chance(k, 32) < 0.5 ? 1 : -1
  if (H > 60) {
    rows.push({ x: left > 0 ? -20 : 1020, y: y + H * between(k, 33, 0.3, 0.5), a: (left > 0 ? 0 : Math.PI) + between(k, 34, -0.12, 0.12), k: key(k, 35), hops: 1 })
    if (im > 0.2) rows.push({ x: between(k, 36, 260, 740), y: 800, a: -Math.PI / 2 + between(k, 37, -0.7, 0.7), k: key(k, 38), hops: 1 }, { x: left > 0 ? 1020 : -20, y: y + H * between(k, 39, 0.55, 0.8), a: (left > 0 ? Math.PI : 0) + between(k, 40, -0.16, 0.16), k: key(k, 41), hops: 1 }, { x: between(k, 42, 100, 900), y: y + H * 0.36, a: Math.PI / 2 + between(k, 43, -0.9, 0.9), k: key(k, 44), hops: 1 })
  }
  const furrows: Cut[] = []
  for (const g of rows) land = carve(land, g, 9000, turn([2, 1.6, 1.6, 2, 1.1, 1.2]), furrows)
  if (!given.length && !night) ration(land, lands, key(k, 77))
  const ground = lay(s, land, furrows, (i) => lands[i]!, (q) => ({ dir: between(q.k, 1, -0.2, 0.3), rough: 0.65 }))
  let ploughed = 0
  land.forEach((q, i) => { if (ploughed < 2 && chance(q.k, 2) < 0.45 && ground[i]) { ploughed++; const b = bounds(q.p); s.stripes(ground[i]!, between(q.k, 3, -0.3, 0.3), clamp(b.h * 0.13, 20, 36), 5.5, chance(q.k, 5) < 0.65 ? s.steps(lands[q.c]!).dark : c(f.stripe), { late: 0.25, dry: 0.4 }) } })
  s.ink(edge, drawn ? clamp(drawn.size * 1.2, 6, 10) : 6, { key: key(k, 45), swell: 0.55, dry: 0.25 })
  return { edge, sky, ground: ground[0] ?? null }
}

/** The colour of a sea drawn as an object or as the horizon line. */
const scene_ = (s: Stage): RGB[] => { const w = s.scene.objects.find((o) => o.kind === 'water' && o.tint && o.box.w > 500)?.tint, l = s.scene.strokes.find((q) => q.role === 'horizon' && !q.neutral)?.color, c = w ?? l; return c ? [s.tint(c)] : [] }
/** Water: stacked bands with slanted ends, blues with a cream and a black among them (research, section 9). */
function water(s: Stage, floor: Poly, edge: Poly, y: number, k: number): Plane | null {
  const tones = s.night > 0.5 ? ['#1d3f70', '#12264c', '#5f7fa8', '#2c5a78', '#0f1526', '#3f6f78'] : ['#3f7fa6', '#235487', '#ece9dd', '#8fc0d2', '#1f2638', '#4f9a8c'], own = daubs(s, 'ground'), given = own.length ? own : scene_(s), paints = given.length ? family(s, given, s.c('#ece9dd'), s.c('#4f9a8c')) : tones.map((h) => (s.night > 0.5 ? hex(h) : s.c(h))), c = (i: number) => paints[i]!, H = 820 - y
  let panes: Pane[] = [{ p: floor, c: 0, k: key(k, 51) }]
  const n = clamp(Math.round(H / 46), 3, 8)
  for (let i = 1; i < n; i++) { const e = chance(k, 60 + i) < 0.5; panes = carve(panes, { x: e ? -20 : 1020, y: y + H * (i / n) ** 1.2, a: (e ? 0 : Math.PI) + between(k, 70 + i, -0.07, 0.07), k: key(k, 80 + i), hops: 1 }, 4000, turn([2.4, 2, 1.3, 1.8, 0.7, 1])) }
  for (let i = 0; i < 4; i++) panes = carve(panes, { x: between(k, 90 + i, 120, 880), y: y + H * between(k, 95 + i, 0.05, 0.6), a: Math.PI / 2 + (chance(k, 99 + i) < 0.5 ? 1 : -1) * between(k, 100 + i, 0.5, 1.05), k: key(k, 105 + i), hops: 1 }, 5000, turn([2, 2, 1.2, 1.8, 0.8, 1]))
  const laid = lay(s, panes, [], c, (q) => ({ dir: between(q.k, 1, -0.1, 0.1), rough: 0.8 }))
  panes.forEach((q, i) => { const p = laid[i], b = bounds(q.p), far = clamp((b.cy - y) / H); if (p && chance(q.k, 2) < 0.55) waves(s, p, q.p, lerp(6, 14, far), lerp(30, 66, far), q.c === 2 ? null : s.cream, q.k) })
  s.ink(edge, 5.5, { key: key(k, 110), dry: 0.3, swell: 0.55 })
  return laid[0] ?? null
}

/** Zigzags and scallops running along a band. */
export function waves(s: Stage, on: Plane | null, p: Poly, high: number, long: number, color: [number, number, number] | null, k: number) {
  if (!on) return
  const b = bounds(p), rows = clamp(Math.floor(b.h / (high * 3.4)), 1, 5), sharp = chance(k, 5) < 0.6
  for (let r = 0; r < rows; r++) {
    const y = b.y0 + ((r + 0.5) / rows) * b.h, x0 = lerp(Math.max(-20, b.x0), Math.min(1020, b.x1), between(key(k, r), 1, 0.02, 0.55)), len = between(key(k, r), 2, 3, 7) * long, q: Poly = []
    for (let x = x0, i = 0; x < Math.min(x0 + len, b.x1, 1020); x += long / 2, i++) q.push(x, y + (i & 1 ? high : -high) * 0.5 + (chance(key(k, r, i), 3) - 0.5) * 2)
    if (q.length < 6 || !inside(p, q[0]!, q[1]!)) continue
    s.line(sharp ? q : curve(q, false, 5), Math.max(3, high * 0.48), color, { on, key: key(k, r, 9), dry: 0.35, taper: 0.4, swell: 0.4 })
  }
}
