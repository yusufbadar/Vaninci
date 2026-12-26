/**
 * What is too fine for the grid of touches: the visitor's lines and every small shape a builder adds.
 * He owned no black and drew no outlines. A line the visitor drew becomes light: separate dabs of three or
 * four neighbouring colours strung along it. Lines a builder adds sink into what they lie on, and a small
 * shape is a few touches laid by hand.
 */
import { BEASTS } from '../../beasts.ts'
import { chroma, hue, lch, lightness, mix, shade } from '../../color.ts'
import type { Look } from '../../style.ts'
import { Material, type Composition, type Fill, type Line, type RGB, type Scene } from '../../types.ts'
import { Mark } from './brushes.ts'
import { Place } from './hand.ts'
import { keyed, type Mode } from './palette.ts'
import { FUR, HAIR } from './people.ts'
import { boxOf, paintAt, within, type Four } from './shapes.ts'
import { arc, pull, runs, wrap, type Run } from './pull.ts'
import type { Hero, Stage } from './stage.ts'
import { Touches, type Put } from './studio.ts'

/** What a line is painted with: the deep colours of its body, the darkest of them for its middle, the lights on its sunny side. */
interface Thread { body: RGB[]; core: RGB; light: RGB[] }
type Three = [number, number, number]
const thread = (body: Three[], core: Three, light: Three[]): Thread => ({ body: body.map((c) => lch(...c)), core: lch(...core), light: light.map((c) => lch(...c)) })
const MOONLIT = thread([[0.60, 0.065, 262], [0.57, 0.075, 298], [0.63, 0.050, 205], [0.62, 0.055, 345]], [0.74, 0.045, 245], [[0.88, 0.050, 92], [0.80, 0.060, 280]])
/** Black pencil says nothing about colour, so he picks what he mixed for posts, branches and their reflections: violet, blue, green. */
const THREADS: Record<Mode, { water: Thread; air: Thread; night: Thread }> = {
  giverny: {
    water: thread([[0.36, 0.080, 282], [0.37, 0.085, 266], [0.35, 0.062, 238], [0.37, 0.078, 292]], [0.26, 0.062, 275], [[0.71, 0.070, 286], [0.78, 0.055, 48]]),
    air: thread([[0.53, 0.098, 298], [0.54, 0.100, 257], [0.54, 0.074, 168], [0.51, 0.076, 228]], [0.41, 0.088, 278], [[0.78, 0.055, 286], [0.86, 0.062, 60]]),
    night: MOONLIT,
  },
  sunrise: {
    water: thread([[0.40, 0.050, 200], [0.41, 0.050, 238], [0.40, 0.050, 184], [0.42, 0.045, 262]], [0.29, 0.040, 206], [[0.63, 0.040, 232], [0.73, 0.120, 50]]),
    air: thread([[0.42, 0.050, 200], [0.43, 0.050, 240], [0.42, 0.050, 186], [0.45, 0.045, 266]], [0.31, 0.040, 210], [[0.66, 0.040, 232], [0.76, 0.105, 54]]),
    night: thread([[0.60, 0.036, 240], [0.57, 0.042, 268], [0.63, 0.034, 195], [0.60, 0.045, 40]], [0.72, 0.034, 232], [[0.87, 0.055, 88], [0.78, 0.100, 62]]),
  },
  haystack: {
    water: thread([[0.40, 0.090, 300], [0.41, 0.100, 270], [0.39, 0.080, 320], [0.42, 0.085, 285]], [0.30, 0.078, 288], [[0.76, 0.065, 300], [0.84, 0.090, 72]]),
    air: thread([[0.42, 0.080, 304], [0.43, 0.092, 276], [0.41, 0.066, 340], [0.44, 0.080, 290]], [0.31, 0.070, 292], [[0.78, 0.065, 300], [0.80, 0.105, 68]]),
    night: MOONLIT,
  },
}
/** a coloured crayon keeps its colour, with its neighbours on the wheel beside it */
const turn = (c: RGB, dl: number, deg: number, k = 1) => lch(Math.max(0.2, Math.min(0.94, lightness(c) + dl)), chroma(c) * k, hue(c) + deg)
const crayon = (c: RGB, cream: RGB, violet: RGB): Thread => ({ body: [turn(c, 0, 0, 1.06), turn(c, -0.03, -24), turn(c, 0.04, 22), turn(c, 0.02, 0, 0.8)], core: mix(turn(c, -0.09, 0, 1.05), violet, 0.18), light: [mix(c, cream, 0.5), mix(c, cream, 0.7)] })

/** A wild drawing may be slow to look at but never slow to paint: touches in one layer of one line, touches in all lines together. Ordinary ones stay far below. */
const WALK = 4000, ALL = 48000
/** the same direction, but never upside down: how a touch lies on water */
const level = (a: number) => (a > Math.PI / 2 ? a - Math.PI : a < -Math.PI / 2 ? a + Math.PI : a)

/** He owned no black: what is darker than his darkest violet or umber is brought up to it. */
const unblack = (c: RGB): RGB => { const L = lightness(c), C = chroma(c); return L > 0.38 ? c : lch(0.38 - (0.38 - L) * 0.4, Math.max(C, 0.055), C < 0.03 ? 288 : hue(c)) }

/**
 * Eyes, lips, window panes, raindrops, limbs: shapes that would fall between the touches of the grid, so each is painted by hand.
 * Thin ones get strokes down their middle, compact ones a few rows of touches that stop at their outline.
 */
export function small(comp: Composition, scene: Scene, look: Look, mode: Mode, plants: Plant[]): Touches {
  const t = new Touches(), lay = t.put.bind(t); if (mode === 'giverny' && scene.night < 0.5) t.put = (q) => lay({ ...q, c: keyed(q.c), ...(q.c2 ? { c2: keyed(q.c2) } : {}) })
  const all = [...comp.fills, ...comp.over], boxes = all.map(boxOf), role = (r: Parameters<Look['role']>[0]) => look.role(r, scene.night), [kx, ky] = scene.key
  const rusty = role('fruit'), pale = role('cloud'), cool = role('shadow'), rose = role('petal'), sky = role('skyLow'), day = scene.night < 0.5 && mode !== 'sunrise', evening = mode === 'haystack' && scene.night < 0.5
  /** something painted later lies over it here: a chin over a neck, a face over a collar */
  const mates = new Map<number | undefined, { i: number; p: Fill['paths'][number]; b: Four }[]>()
  all.forEach((f, i) => { let m = mates.get(f.object); if (!m) mates.set(f.object, (m = [])); for (const p of f.paths) m.push({ i, p, b: boxOf({ paths: [p] }) }) })
  const above: { p: Fill['paths'][number]; b: Four }[][] = [] // of its later parts only those that come near it
  const hidden = (i: number, x: number, y: number) => {
    const [x0, y0, x1, y1] = boxes[i]!
    for (const { p, b } of (above[i] ??= mates.get(all[i]!.object)!.filter((m) => m.i > i && m.b[0] < x1 + 60 && m.b[2] > x0 - 60 && m.b[1] < y1 + 60 && m.b[3] > y0 - 60))) if (x > b[0] && x < b[2] && y > b[1] && y < b[3] && within(p, x, y)) return true
    return false
  }
  petals(plants, scene, look, t, mode !== 'giverny')
  const most = t.n + 1100 // so many are worth a hand's work; the rest is left to the grid
  /** what a glass lets through: the wall, and the table from its edge down; and its own cold tint, the same in every light (the low sky is orange at the stacks) */
  const BLUE = lch(0.76, 0.045, 235)
  const room = comp.fills.filter((f) => f.object === undefined && (f.mat === Material.backdrop || f.mat === Material.wood))
  const behind = (x: number, y: number) => { let c = role('wallpaper'); for (const f of room) { const [x0, y0, x1, y1] = boxOf(f); if (!f.paths.length || (x > x0 && x < x1 && y > y0 && y < y1)) c = paintAt(f, x, y) } return c }
  all.forEach((f, index) => {
    const fine = f.detail ?? 0, limb = f.mat === Material.object && fine >= 0.68 && (f.bulge ?? 0) > 0.4 && (f.bulge ?? 0) < 0.56, wetly = f.object !== undefined && scene.objects[f.object]?.kind === 'rain'
    const lock = f.glow === HAIR && boxes[index]![3] - boxes[index]![1] < 100 && fine < 0.75 // the hair of a small head: one dark mass first, or the sky shows through it
    if (f.object === undefined || f.glow === FUR || (fine < 0.75 && !limb && !lock) || f.mat === Material.water || f.mat === Material.sky || f.mat === Material.shadow || (f.mat === Material.skin && fine < 0.78) || t.n > most) return
    const own = lock && all.find((q) => q.object === f.object && q.mat === Material.skin && (q.detail ?? 0) <= 0.55 && q.flow?.mode === 'contour'), cheeks = own ? boxOf(own) : undefined
    for (const p of f.paths) {
      if (t.n > most * 2) return
      const n = p.length >> 1, X = (i: number) => p[(i % n) * 2]!, Y = (i: number) => p[(i % n) * 2 + 1]!, [x0, y0, x1, y1] = boxOf({ ...f, paths: [p] }), wide = Math.max(x1 - x0, y1 - y0), slim = Math.min(x1 - x0, y1 - y0)
      let area = 0, rim = 0
      for (let i = 0; i < n; i++) { area += X(i) * Y(i + 1) - X(i + 1) * Y(i); rim += Math.hypot(X(i + 1) - X(i), Y(i + 1) - Y(i)) }
      const thick = Math.abs(area) / Math.max(rim, 1), long = rim / 2 > thick * 3.2, sinew = f.mat === Material.skin && fine < 0.95, /* a bare arm */ cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, broad = Math.max(0, Math.min(1, (wide - 12) / 24)), glass = long && f.mat === Material.object && (f.bulge ?? 0) > 0.3 && scene.objects[f.object]?.kind === 'cup'
      if (n < 3 || wide < 2.5 || (sinew && (!long || thick > 16)) || (limb && !long) || (f.mat === Material.light && wide > 30) || (f.mat === Material.foliage && !long && !lock)) continue
      const rnd = t.from(scene.seed + Math.round(cx * 5) + Math.round(cy * 5) * 6007), base = (x: number, y: number) => { const c = lock ? mix(paintAt(f, x, y), role('hair'), 0.3) : paintAt(f, x, y), d = day ? unblack(c) : c; return lock && lightness(d) < 0.42 ? shade(d, 0.42 - lightness(d)) : d }
      /** `g`: how far toward the light it lies, -1 to 1; the larger the shape, the more its colour breaks up */
      const touch = (x: number, y: number, ang: number, len: number, wid: number, bend = 0, brush: Put['brush'] = Mark.touch, g = ((x - cx) * kx + (y - cy) * ky) / (wide / 2)) => {
        if (hidden(index, x, y)) return
        if (lock) for (const o of [0.5, -0.5]) if (hidden(index, x - Math.sin(ang) * wid * o, y + Math.cos(ang) * wid * o)) { x += Math.sin(ang) * wid * o * 0.7; y -= Math.cos(ang) * wid * o * 0.7; wid *= 0.45; break }
        if (cheeks && Math.abs(2 * x - cheeks[0] - cheeks[2]) < 1.04 * (cheeks[2] - cheeks[0]) && y > cheeks[1] * 0.62 + cheeks[3] * 0.38 && y < cheeks[3]) return // a strand across a cheek that small is a beard
        let c = turn(base(x, y), (rnd() - 0.5) * (0.04 + 0.04 * broad), (rnd() - 0.5) * (10 + 34 * broad))
        const white = lightness(c) > 0.74 && chroma(c) < 0.06 && mode === 'giverny' ? 1 : 0, r = rnd() // nothing white is white: cream in the sun, blue in the shade, rose and sky in between
        c = g < 0 ? mix(c, cool, Math.min(0.24 + 0.14 * white, (-0.26 - 0.22 * white) * g) * broad) : mix(c, pale, Math.min(0.2, 0.22 * g) * broad)
        if (white && r < 0.3) c = mix(c, r < 0.17 ? rose : sky, 0.45 * broad)
        if (glass) c = shade(mix(behind(x, y), BLUE, mode === 'giverny' ? 0.62 : 0.34), 0.03 - 0.05 * g)
        else if (evening && f.mat !== Material.skin && (f.glow ?? 0) < 0.01) c = shade(c, 0.62 + (lightness(c) - 0.70) * 1.18 - lightness(c)) // the same evening scale as in hand.ts, or a small wheel is paler than a large one
        t.put({ x, y, len, wid, ang, bend, brush, c, c2: shade(c, 0.035), sink: wetly ? 0.25 : 0, alpha: wetly ? 0.85 : 1, dry: glass ? 0.04 : 0.18 + 0.2 * broad, height: 0.9 })
      }
      if (slim < 26 && !limb && Math.abs(area) / 2 > 0.62 * (x1 - x0) * (y1 - y0) && f.mat === Material.object && fine >= 1 && !f.flow) { // the pupil of a cat: a few soft dabs, not a patch
        const way = y1 - y0 > x1 - x0 ? Math.PI / 2 : 0, c = base(cx, cy)
        for (let k = 0; k < 4; k++) t.put({ x: cx + (k - 1.5) * slim * 0.10, y: cy + (k % 2 ? 1 : -1) * wide * 0.05, len: wide * (k < 2 ? 1.02 : 0.8), wid: slim * (k < 2 ? 0.92 : 0.55), ang: way + (k % 2 ? Math.PI : 0) + (rnd() - 0.5) * 0.1, brush: Mark.comma, c: shade(c, k < 2 ? 0.02 : -0.03), c2: shade(c, 0.08), alpha: 0.72, dry: 0.45, height: 0.8 })
        continue
      }
      if (long && (lock ? thick <= 6 : thick <= 13 || (thick <= 28 && wide > 96) || limb)) { // from tip to tip along both sides at once: the way between them is the middle
        const far = (x: number, y: number) => { let at = 0, d = -1; for (let i = 0; i < n; i++) { const e = Math.hypot(X(i) - x, Y(i) - y); if (e > d) { d = e; at = i } } return at }
        let a = far(cx, cy), b = far(X(a), Y(a))
        if (a > b) [a, b] = [b, a]
        const m = Math.max(4, Math.min(24, Math.round(rim / 14))), pts = new Float32Array((m + 1) * 2), press = new Float32Array(m + 1), side = (u: number, from: number, to: number) => { const s = from + (to - from) * u, i = Math.floor(s), q = s - i; return [X(i) + (X(i + 1) - X(i)) * q, Y(i) + (Y(i + 1) - Y(i)) * q] as const }
        for (let k = 0; k <= m; k++) { const [ax, ay] = side(k / m, a, b), [bx, by] = side(k / m, a + n, b); pts[k * 2] = (ax + bx) / 2; pts[k * 2 + 1] = (ay + by) / 2; press[k] = Math.max(0.35, Math.min(1.5, Math.hypot(ax - bx, ay - by) / thick)) }
        for (const run of runs({ pts, press, width: thick, color: f.color, role: 'detail' }, 1)) for (let s = 0; s < run.len; ) {
          const q = arc(run, Math.max(0, s - 1), Math.min(run.len, s + (sinew ? 38 : 18) + 14 * rnd() + thick * 0.5), 0), W = Math.max(2.4, thick * (sinew ? 1.32 : 1.12) * q.press), lanes = Math.max(1, Math.round(W / 7)), toward = Math.sin(q.ang) * -kx + Math.cos(q.ang) * ky
          for (let k = 0; k < lanes; k++) { const o = ((k + 0.5) / lanes - 0.5) * W + (lanes > 1 ? (rnd() - 0.5) * W * 0.12 : 0); touch(q.x - Math.sin(q.ang) * o, q.y + Math.cos(q.ang) * o, q.ang + (lanes > 1 ? (rnd() - 0.5) * 0.16 : 0), q.len, lanes > 1 ? (W / lanes) * 1.4 : W, q.bend, lanes > 1 || W > 5 ? (rnd() < 0.7 ? Mark.touch : Mark.drag) : Mark.line, lanes > 1 ? (2.2 * toward * o) / W : 0) }
          if (q.end >= run.len - 0.5) break
          s += Math.max((q.end - s) * 0.55, 3)
        }
        // the stem of a glass shows what stands behind it; that it is glass is told by a cold light down one side and a dark one down the other
        if (glass) for (const [u, l, lit] of [[0.24, 0.40, 1], [0.70, 0.34, 1], [0.46, 0.62, -1]] as const) {
          const k = Math.round(u * m), h = Math.max(0, k - 1), e = Math.min(m, k + 1), dx = pts[e * 2]! - pts[h * 2]!, dy = pts[e * 2 + 1]! - pts[h * 2 + 1]!, d = Math.max(1e-3, Math.hypot(dx, dy)), w = thick * press[k]!, o = (lit * (-dy * kx + dx * ky >= 0 ? 1 : -1) * w * 0.32) / d
          t.put({ x: pts[k * 2]! - dy * o, y: pts[k * 2 + 1]! + dx * o, len: (rim / 2) * l, wid: Math.max(2.6, w * 0.26), ang: Math.atan2(dy, dx), brush: Mark.touch, c: lit > 0 ? mix(pale, BLUE, 0.12) : shade(mix(behind(pts[k * 2]!, pts[k * 2 + 1]!), BLUE, 0.45), -0.13), alpha: lit > 0 ? 0.9 : 0.75, dry: 0.15, height: 1 })
        }
        continue
      }
      const heart = f.flow?.mode === 'swirl' && !long
      if (wide > (heart ? 170 : 96)) continue
      if (wide < 9) { touch(cx, cy, y1 - y0 > x1 - x0 ? 1.57 : 0.1, wide * 1.15, slim * 1.1, 0, Mark.bead); continue }
      if (heart) {
        const r = slim / 2, rx = (x1 - x0) / 2, ry = (y1 - y0) / 2
        if (r > 9 && scene.objects[f.object]?.kind === 'flower') { // the heart: a small scribble of brown and orange, gold only where the sun reaches it
          const m = Math.min(40, 10 + Math.round((rx + ry) * 0.36)), umber = mix(shade(rusty, -0.17), cool, 0.30), amber = mix(shade(f.color, -0.20), rusty, 0.55)
          t.put({ x: cx, y: cy, len: rx * 1.7, wid: ry * 1.5, ang: 0.3, bend: 0.4, brush: Mark.scrub, c: umber, dry: 0.4, height: 0.6 })
          for (let k = 0; k < m; k++) { const d = Math.sqrt(1 - k / m) * 0.76, a = k * 2.39996, u = Math.cos(a) * d, v = Math.sin(a) * d, g = u * kx + v * ky + (rnd() - 0.5) * 0.8; t.put({ x: cx + u * rx, y: cy + v * ry, len: Math.max(5, r * 0.62), wid: Math.max(3, r * 0.21), ang: a + 1.5 + (rnd() - 0.5) * 1.1, bend: 0.4 + rnd() * 0.7, brush: k % 3 ? Mark.comma : Mark.touch, c: g < -0.12 ? umber : g < 0.34 ? turn(amber, (rnd() - 0.5) * 0.08, (rnd() - 0.5) * 24) : mix(f.color, amber, 0.25), dry: 0.45, height: 1.1 }) }
          continue
        }
        const ring = Math.max(6, Math.round(r / 2)) // an iris goes round
        for (let k = 0; k < ring; k++) { const a = ((k + 0.3 * rnd()) / ring) * Math.PI * 2; touch(cx + Math.cos(a) * r * 0.62, cy + Math.sin(a) * r * 0.62, a + Math.PI / 2, r * 1.05, r * 0.72, 0.8) }
        touch(cx, cy, 0.3, r * 1.3, r * 1.1)
        continue
      }
      if (f.flow?.mode === 'contour' && wide > 18 && wide < 1.4 * slim && Math.abs(area) / 2 > 0.70 * (x1 - x0) * (y1 - y0)) { // what is round is painted round, from the middle out; the last touches make the rim
        const rx = (x1 - x0) / 2, ry = (y1 - y0) / 2, r = (rx + ry) / 2
        touch(cx, cy, 0.2, r * 1.7, r * 1.7, 0, Mark.leaf)
        for (const d of [0.30, 0.58, 0.82]) { const m = Math.max(4, Math.round(d * 13)), off = rnd() * 6; for (let k = 0; k < m; k++) { const a = off + ((k + 0.3 * rnd()) / m) * 2 * Math.PI, len = (2 * Math.PI * r * d / m) * 1.5; touch(cx + Math.cos(a) * rx * d, cy + Math.sin(a) * ry * d, Math.atan2(ry * Math.cos(a), -rx * Math.sin(a)) + (rnd() - 0.5) * 0.12, len, r * 0.37, Math.min(0.9, len / (r * d))) } }
        continue
      }
      // rows that run the long way, or the way the builder meant
      const ang = f.flow?.mode === 'angle' ? f.flow.at?.[0] ?? 0 : x1 - x0 >= y1 - y0 ? 0 : Math.PI / 2, ux = Math.cos(ang), uy = Math.sin(ang)
      let lo = 1e9, hi = -1e9
      for (let i = 0; i < n; i++) { const o = -X(i) * uy + Y(i) * ux; lo = Math.min(lo, o); hi = Math.max(hi, o) }
      if (Math.abs(area) / 2 > 0.70 * (x1 - x0) * (y1 - y0)) touch(cx, cy, y1 - y0 > x1 - x0 ? Math.PI / 2 : 0, wide, slim * 1.05, 0, Mark.leaf) // a first coat, so that no ground shows between the rows
      const rows = Math.max(2, Math.round((hi - lo) / Math.max(3.2, Math.min(8.5, (hi - lo) / 3)))), step = (hi - lo) / rows
      for (let k = 0; k < rows; k++) {
        const o = lo + (k + 0.5) * step, cuts: number[] = []
        for (let i = 0; i < n; i++) { const oa = -X(i) * uy + Y(i) * ux - o, ob = -X(i + 1) * uy + Y(i + 1) * ux - o; if (oa > 0 !== ob > 0) { const q = oa / (oa - ob); cuts.push((X(i) + (X(i + 1) - X(i)) * q) * ux + (Y(i) + (Y(i + 1) - Y(i)) * q) * uy) } }
        cuts.sort((a, b) => a - b)
        for (let c = 0; c + 1 < cuts.length; c += 2) {
          const s0 = cuts[c]!, len = cuts[c + 1]! - s0, parts = Math.max(1, Math.round(len / 26))
          if (len > 1) for (let q = 0; q < parts; q++) { const s = s0 + ((q + 0.5) / parts) * len; touch(s * ux - o * uy, s * uy + o * ux, ang + (rnd() - 0.5) * (0.10 + 0.4 * broad), (len / parts) * (parts > 1 ? 1.3 : 1.06) + 1, step * 1.45) }
        }
      }
    }
  })
  return t
}

/** A flower as he meets it: a heart, and petals as they lie one over the other. */
export interface Plant { heart: readonly [number, number, number]; petals: { path: Fill['paths'][number]; color: RGB; back: boolean }[] }

/** The petals the builder drew, before their fills turn into the shade under them (stage.ts). */
export function petalsOf(scene: Scene, fills: Fill[]): Plant[] {
  const by = new Map<number, Fill[]>()
  for (const f of fills) if (f.object !== undefined && f.mat === Material.object && scene.objects[f.object]?.kind === 'flower') by.set(f.object, [...(by.get(f.object) ?? []), f])
  return [...by.values()].flatMap((all) => {
    const leafy = all.filter((f) => f.flow?.mode !== 'swirl' && !((f.detail ?? 0) >= 0.88 && f.flow?.mode === 'rays')), mid = all.find((f) => f.flow?.mode === 'swirl'), [x0, y0, x1, y1] = mid ? boxOf(mid) : boxOf({ paths: leafy.flatMap((f) => f.paths) })
    return leafy.length ? [{ heart: [(x0 + x1) / 2, (y0 + y1) / 2, mid ? Math.min(x1 - x0, y1 - y0) / 2 : 0] as const, petals: leafy.flatMap((f) => f.paths.map((path) => ({ path, color: f.color, back: f.paths.length > 1 }))) }] : []
  })
}

/**
 * A petal is a loaded stroke or two from the heart outward. No two are equally long, they bend and lie over each other, and
 * between them stand strokes of blue-green and red-brown (Jerusalem artichokes, 1880: L 0.34, 0.59 and 0.79 side by side).
 */
function petals(plants: Plant[], scene: Scene, look: Look, t: Touches, foggy: boolean) {
  const role = (r: Parameters<Look['role']>[0]) => look.role(r, scene.night), [kx, ky] = scene.key, rust = role('fruit'), cool = role('shadow'), teal = mix(role('waterDeep'), role('foliageDark'), 0.5), sun = role('pollen'), cream = role('cloud'), many = plants.reduce((n, p) => n + p.petals.length, 0)
  for (const { heart: [cx, cy, r], petals: all } of plants) if (t.n < 3000) for (const gaps of [true, false]) for (const { path, color, back } of all) { // what shows between the petals goes on first
    let L = 0, tx = cx, ty = cy
    for (let i = 0; i < path.length; i += 2) { const d = Math.hypot(path[i]! - cx, path[i + 1]! - cy); if (d > L) { L = d; tx = path[i]!; ty = path[i + 1]! } }
    const a = Math.atan2(ty - cy, tx - cx), ux = Math.cos(a), uy = Math.sin(a), rnd = t.from(scene.seed + Math.round(tx * 5) + Math.round(ty * 5) * 6007 + (gaps ? 91 : 0))
    let lo = 1e9, hi = -1e9
    for (let i = 0; i < path.length; i += 2) { const o = -(path[i]! - cx) * uy + (path[i + 1]! - cy) * ux; lo = Math.min(lo, o); hi = Math.max(hi, o) }
    const W = hi - lo, mid = (lo + hi) / 2, from = Math.min(r * 0.7, L * 0.4), reach = L * (back ? 0.98 + 0.22 * rnd() : 0.88 + 0.28 * rnd()), sway = (rnd() < 0.5 ? -1 : 1) * (0.15 + 0.55 * rnd()), sunny = ux * kx + uy * ky
    /** from `s0` to `s1` along the petal, `o` beside its middle */
    const stroke = (s0: number, s1: number, o: number, wid: number, c: RGB, brush: Put['brush'], height: number, dry: number, alpha = 1, bend = sway) => { const s = (s0 + s1) / 2; t.put({ x: cx + ux * s - uy * (mid + o), y: cy + uy * s + ux * (mid + o), len: Math.max(s1 - s0, wid), wid, ang: a + (rnd() - 0.5) * 0.14, bend, brush, c, c2: shade(c, 0.04), alpha, dry, height }) }
    if (gaps) {
      if (W > 7 && rnd() < 0.8) stroke(from * 1.1, Math.min(reach, L) * (0.50 + 0.24 * rnd()), (rnd() < 0.5 ? -1 : 1) * W * 0.46, Math.max(3, W * 0.24), rnd() < 0.55 ? shade(mix(teal, color, foggy ? 0.55 : 0), -0.04) : mix(rust, cool, foggy ? 0.25 : 0.55), Mark.comma, 0.9, 0.5, 0.95, sway * 0.7)
      continue
    }
    if (W < 4 || L < 7) { stroke(from, reach, 0, Math.max(2.4, W * 0.9), color, Mark.touch, 1.1, 0.3); continue }
    const tone = back ? mix(shade(color, -0.10), rust, 0.16) : sunny < -0.3 ? mix(shade(color, -0.07), rust, 0.14) : color, n = Math.max(1, Math.min(many > 60 ? 2 : many > 30 ? 4 : 6, Math.round(W / 14)))
    if (many < 90) stroke(from * 0.9, reach * 0.95, 0, W * 0.78, mix(shade(tone, -0.13), rust, 0.30), Mark.scrub, 0.5, 0.55, 0.85)
    for (let k = 0; k < n; k++) stroke(from + (L - from) * 0.12 * rnd(), reach * (n > 1 ? 0.78 + 0.24 * rnd() : 1), n > 1 ? ((k + 0.5) / n - 0.5) * W * 0.72 : (rnd() - 0.5) * W * 0.12, (W / n) * (n > 1 ? 0.92 : 0.70), turn(tone, (rnd() - 0.5) * 0.08, (rnd() - 0.5) * 26), k % 2 ? Mark.comma : Mark.touch, 1.2, 0.46)
    if (!back && sunny > -0.35 && W > 6) stroke(from + (L - from) * (0.25 + 0.2 * rnd()), reach * (0.92 + 0.1 * rnd()), (-uy * kx + ux * ky >= 0 ? 1 : -1) * W * 0.18, W * 0.30, mix(shade(tone, 0.08), chroma(color) > 0.05 ? sun : cream, 0.28), Mark.drag, 1.4, 0.55)
  }
}

/** Every line of the picture. Chance belongs to the place where a line begins, so one that is still growing keeps the touches it has. */
export function trails(comp: Composition, scene: Scene, look: Look, mode: Mode, set: Pick<Stage, 'place' | 'horizon' | 'heroes' | 'rods'>, morph: number): Touches {
  const t = new Touches(), n = scene.night, role = (r: Parameters<Look['role']>[0]) => look.role(r, n), { place, horizon, heroes } = set, [kx, ky] = scene.key
  const cool = role('shadow'), leaf = role('foliageDark'), warm = role('fruit'), cream = role('cloud')
  /** a loose line alone becomes a garland; among houses and cars it stays the line that was drawn, or it would grow over them */
  const wild = scene.imagination > 0.3 && scene.objects.filter((o) => o.kind !== 'line' && o.kind !== 'form').length < 3
  const solid = new Set([...comp.fills, ...comp.over].map((f) => f.object))

  /**
   * The visitor's own line, painted the way he paints a mooring post, a branch or the edge of a boat: a soft run of
   * long strokes that overlap, darkest in the middle, frayed on both sides into whatever lies behind it, a broken light
   * along the sunny side. In the water its image follows below it, in flat bars.
   */
  const string = (l: Line, h: Hero) => {
    if (h.word && scene.mood !== 'abstract' && scene.mood !== 'empty') { signed(l, h, h.word); return }
    const [x0, y0, x1, y1] = boxOf({ paths: [l.pts] }), wide = x1 - x0, tall = y1 - y0, all = runs(l, morph), long = all.reduce((a, r) => a + r.len, 0), portrait = place === Place.portrait, wet = place === Place.pond || (place === Place.sea && Math.max(y1, h.thread ? h.foot : 0) > horizon + 6)
    // as broad as there is room for: neighbours of a scribble, spokes of a wheel must stay apart
    const room = Math.min(h.room * 0.66, l.closed || long > 1.5 * Math.hypot(wide, tall) ? Math.min(wide, tall) * 0.32 : 99), W = h.word ? Math.max(5, l.width * 1.2, Math.min(22, h.word * 0.125)) : h.thread ? Math.max(14, Math.min(25, Math.max(l.width * 3.8, 20), h.room * 0.9)) /* the threads of a tangle may touch, as branches do */ : h.body ? Math.max(7, h.body * 1.25) : Math.max(7, Math.min(portrait ? 10 : 25, Math.max(l.width * (portrait ? 1.7 : 3.8), 20), room)), k = W / 22
    const base = THREADS[mode], T0 = h.plain ? (n > 0.5 ? base.night : portrait ? { body: [mix(role('skinShade'), cool, 0.45), mix(role('skinShade'), role('lip'), 0.35), mix(role('skinShade'), cool, 0.65)], core: mix(role('skinShade'), cool, 0.75), light: [role('skin')] } : wet ? base.water : base.air) : crayon(l.color, cream, cool), T = mode === 'sunrise' && n < 0.5 && !h.plain && place !== Place.portrait ? (wet && h.thread && shines(l, h) ? { body: T0.body.map((c) => turn(c, Math.max(0, 0.77 - lightness(c)), -6, Math.min(3, 0.115 / Math.max(0.03, chroma(c))))), core: turn(l.color, 0.66 - lightness(l.color), -16, Math.min(3, 0.12 / Math.max(0.03, chroma(l.color)))), light: T0.light } /* it glows as the sun does, and the water round it goes dark (still) */ : { ...T0, body: T0.body.map((c) => turn(c, Math.min(0, 0.50 - lightness(c)) * 0.75, -10, 1.7)) }) /* in the fog a colour is lost unless it goes darker */ : h.thread && mode === 'haystack' && !h.plain && place !== Place.portrait && n < 0.5 ? (lightness(l.color) < 0.75 ? { ...T0, body: T0.body.map((c) => turn(c, Math.min(0, (lightness(l.color) < 0.66 ? 0.42 : 0.52) - lightness(c)), 0, 1.15)), core: turn(T0.core, Math.min(0, (lightness(l.color) < 0.66 ? 0.31 : 0.40) - lightness(T0.core)), 0, 1.1) } : { ...T0, core: turn(l.color, 0.56 - lightness(l.color), -26, 1.05) }) /* the snow is at .66 */ : h.thread && mode === 'haystack' && h.plain && n < 0.5 ? { ...T0, body: T0.body.map((c) => shade(c, -0.07)) } /* bare wood against the snow */ : !h.plain && mode === 'giverny' && wet && !portrait && n < 0.5 ? (!shines(l, h) ? { ...T0, body: T0.body.map((c) => turn(c, Math.min(0, 0.35 - lightness(c)), 0, 0.95)), core: turn(T0.core, Math.min(0, 0.25 - lightness(T0.core)), 0) } : { ...T0, body: T0.body.map((c) => turn(c, Math.max(0, 0.76 - lightness(c)), 0, 1.05)), core: turn(l.color, 0.66 - lightness(l.color), -8, 1.05) }) /* the pond is at .45 to .50, and so is a blue pencil: a dark one goes darker, a yellow one shines */ : h.word && h.plain && wet && mode === 'giverny' && n < 0.5 ? { ...T0, body: T0.body.map((c) => shade(c, -0.07)), core: shade(T0.core, -0.04) } : T0
    const key = scene.seed + Math.round(l.pts[0]! * 3) + Math.round(l.pts[1]! * 3) * 4099, slide = t.from(key)() * 40, N = T.body.length, tube = (u: number) => T.body[((Math.floor(u) % N) + N) % N]!
    // the colour drifts into the next tube so slowly that a line stays one line
    const pick = (s: number, r: number) => { const u = s * 0.0042 + slide + (r - 0.5) * 0.3, f = u - Math.floor(u); return mix(tube(u), tube(u + 1), Math.max(0, Math.min(1, (f - 0.35) * 2.6))) }
    /** strokes along every stretch, `reach` long, about `step` apart; each layer throws its own dice, so a line still growing keeps the strokes it has */
    let layers = 0
    const ease = h.thread ? Math.max(1, Math.min(1.35, long / 3600)) : 1 // a long tangle covers itself many times: fewer strokes for each stretch of it
    const walk = (wish: number, reach: number, each: (a: ReturnType<typeof arc>, s: number, r: number, q: number, v: number, end: number) => void) => {
      const layer = ++layers, step = Math.max(wish * ease, long / WALK)
      let gone = 0
      all.forEach((run, i) => {
        const rnd = t.from(key + layer * 7717 + i * 131)
        for (let s = Math.min(step * 0.4, run.len / 2); s < run.len; s += step * (0.7 + 0.6 * rnd())) { const r = rnd(), half = reach * (0.7 + 0.6 * r) * 0.5; each(arc(run, Math.max(0, s - half), Math.min(run.len, s + half), 0), gone + s, r, rnd(), rnd(), Math.min(gone + s, long - gone - s)) }
        gone += run.len
      })
    }
    const beside = (a: ReturnType<typeof arc>, o: number) => ({ x: a.x - Math.sin(a.ang) * o * W, y: a.y + Math.cos(a.ang) * o * W, len: Math.max(a.len, 9 * k), ang: a.ang, bend: a.bend }), sun = (a: number) => (-Math.sin(a) * kx + Math.cos(a) * ky >= 0 ? 1 : -1)
    // lost and found: here it stands thick and dark, there it nearly goes back into the air
    const found = (s: number) => 0.5 + 0.5 * Math.sin(s * 0.0190 + slide * 2.1) * Math.cos(s * 0.0074 + slide), lift = portrait ? 0.35 : 0
    if (long < 14) { // a dot: three strokes laid across each other
      const [x, y] = all[0]!.at(0), r = h.word ? Math.max(6, W * 1.05) : Math.max(10, l.width * 1.9), rnd = t.from(key + 5)
      for (let i = 0; i < 6; i++) t.put({ x: x + (rnd() - 0.5) * r * (i < 3 ? 0.8 : 0.4), y: y + (rnd() - 0.5) * r * (i < 3 ? 0.7 : 0.35), len: r * (i < 3 ? 1.9 : 1.4), wid: r * (i < 3 ? 0.85 : 0.6), ang: -0.5 + rnd() * 1.1, bend: rnd() - 0.5, brush: i < 3 ? Mark.scrub : Mark.touch, c: i < 5 ? mix(pick(i * 60, rnd()), T.core, i < 3 ? 0 : 0.6) : T.light[0]!, sink: i < 3 ? 0.25 : lift, alpha: i < 3 ? 0.8 : 1, dry: 0.45, height: 1 })
      return
    }
    if (h.thread && !wet && place === Place.land && h.foot > horizon + 12) walk(15 * k, 44 * k, (a, s, r, q, v) => { // it stands on the ground: blue beside it
      const up = Math.max(0, h.foot - a.y), lean = kx < 0 ? 1 : -1, dx = Math.cos(a.ang) - lean * Math.sin(a.ang) * 0.95, dy = Math.sin(a.ang) * 0.13
      if (up < 340 && v > up / 520) t.put({ x: a.x + lean * up * 0.95, y: h.foot - up * 0.13 + 4 + (v - 0.5) * 6, len: Math.max(14, a.len * Math.hypot(dx, dy)), wid: (9 + 7 * r) * k, ang: level(Math.atan2(dy, dx)), brush: q < 0.5 ? Mark.scrub : Mark.drag, c: mode === 'haystack' ? mix(role('shadow'), lch(0.50, 0.115, 272), 0.6 - 0.4 * n) : role('shadow'), sink: 0.1, alpha: 0.9, dry: 0.55, height: 0.5 })
    })
    // One pull of the brush after the other, each a good hand long and lapping far over the last: so his masts stand in the fog of 1872, so the bars of the gate in The Magpie
    walk(26 * k, 96 * k, (a, s, r, q, v) => t.put({ ...beside(a, (q < 0.5 ? -1 : 1) * (0.14 + 0.32 * v)), wid: (7 + 4 * r) * k, ang: a.ang + (r - 0.5) * 0.10, brush: r < 0.6 ? Mark.scrub : Mark.drag, c: pick(s, q), sink: 0.20 + 0.35 * v, alpha: 0.7, dry: 0.72, height: 0.5, mirror: !wet && q < 0.4 }))
    walk(27 * k, 132 * k, (a, s, r, q, v, end) => { const lost = 1 - found(s); t.put({ ...beside(a, (v - 0.5) * 0.34), wid: (10.5 + 5 * q) * k * a.press * Math.min(1, 0.55 + end / (80 * k)) * (1.08 - 0.34 * lost), ang: a.ang + (r - 0.5) * 0.05, brush: q < 0.5 ? Mark.touch : q < 0.75 ? Mark.comma : Mark.drag, c: shade(pick(s, q), (v - 0.5) * 0.08), c2: pick(s + 90, v), sink: wet && h.plain ? -0.12 : lift, alpha: 0.95 - 0.14 * lost, dry: 0.36 + 0.24 * lost, height: 0.9, mirror: !wet }) })
    if (wet && !portrait && !h.body) walk(9 * k, 42 * k, (a, s, r, q, v) => { // a body is mirrored by the water itself (hand.ts)
      // its image: flat bars, fewer and thinner and farther apart as they go down, swinging out of line. Under a level line there are no others, so they lie loose
      const c = shade(pick(s, q), (v - 0.5) * 0.07), deep = 11 + (h.foot - a.y) * 0.66 + 58 * r * r * Math.max(0, 1 - tall / 150)
      if (v > 0.02 + deep / 420 && h.foot + deep < 792 && h.foot > horizon) t.put({ x: a.x + (r - 0.5) * (7 + deep * 0.13), y: h.foot + deep, len: (20 + 22 * q + a.len * 0.35 * Math.abs(Math.cos(a.ang))) * k, wid: (4.6 + 2.6 * r) * k, ang: (q - 0.5) * 0.13, brush: r < 0.4 ? Mark.slab : r < 0.75 ? Mark.touch : Mark.drag, c: mix(mix(c, T.core, q * 0.6), role('water'), (h.plain ? 0.06 : 0.24) + deep / 800), sink: h.plain ? -0.07 : 0, alpha: (h.plain ? 0.95 : 0.82) - deep / 560, dry: 0.45, height: 0.7, move: 5 })
    })
    // dark along the side that turns from the light, and on the other side now and then a thin run of it
    walk(38 * k, 120 * k, (a, s, r, q, v, end) => { if (q < 0.45 + 0.55 * found(s)) t.put({ ...beside(a, -sun(a.ang) * (0.12 + 0.12 * v)), wid: (4.6 + 2.6 * r) * k * a.press * Math.min(1, 0.5 + end / (60 * k)), ang: a.ang + (r - 0.5) * 0.03, brush: r < 0.6 ? Mark.touch : Mark.drag, c: mix(T.core, pick(s, q), 0.10 + 0.25 * v), c2: mix(T.core, pick(s, q), 0.6), sink: wet && h.plain ? -0.17 : lift, alpha: 0.9, dry: 0.4, height: 1.1, mirror: !wet }) })
    if (!portrait) walk(56 * k, 58 * k, (a, s, r, q, v) => { if (r > 1.05 - 0.8 * found(s + 90)) t.put({ ...beside(a, sun(a.ang) * (0.26 + 0.12 * v)), wid: (2.8 + 1.8 * q) * k, ang: a.ang + (v - 0.5) * 0.05, brush: q < 0.5 ? Mark.drag : Mark.touch, c: T.light[q < 0.65 ? 0 : 1] ?? T.light[0]!, sink: 0.12, alpha: 0.9, dry: 0.55, height: 1.4 }) })
    if (h.thread && wild) dress(l, h, all, long, W, key, slide, T.core, wet)
  }

  /**
   * What grows on a line, or lies on it. In the garden wisteria hung from his bridge and roses climbed over his arches
   * (Glycines, 1919; Les Arceaux fleuris, 1913): bunches and leaves, the blossom in the colour of the pencil. In winter
   * snow lies on a branch and its shadow is blue, as on the fence of The Magpie (1869). In the harbour a rope is a rope.
   */
  const dress = (l: Line, h: Hero, all: Run[], long: number, W: number, key: number, slide: number, core: RGB, wet: boolean) => {
    let layers = 40
    /** small things strung along it, one every `step` */
    const strew = (step: number, each: (x: number, y: number, ang: number, s: number, r: () => number) => void) => {
      const rnd = t.from(key + ++layers * 7717), hop = Math.max(step * Math.max(1, Math.min(1.35, long / 3600)), long / WALK)
      let gone = 0
      for (const run of all) { for (let s = hop * (0.2 + 0.6 * rnd()); s < run.len; s += hop * (0.6 + 0.8 * rnd())) { const a = arc(run, Math.max(0, s - 6), Math.min(run.len, s + 6), 0); each(a.x, a.y, a.ang, gone + s, rnd) } gone += run.len }
    }
    if (mode === 'giverny') {
      const green = Math.abs(wrap((hue(l.color) - 135) * Math.PI / 180)) < 0.75 && chroma(l.color) > 0.04, tone = (L: number, C: number, H: number) => mix(lch(L, C, H), cool, 0.45 * n)
      const leaves = [tone(0.50, 0.090, 148), tone(0.62, 0.105, 132), tone(0.72, 0.110, 118), tone(0.42, 0.060, 190), tone(0.58, 0.075, 75)]
      const petal = h.plain ? [tone(0.90, 0.030, 320), tone(0.78, 0.070, 308), tone(0.66, 0.105, 303), tone(0.53, 0.130, 299), tone(0.44, 0.120, 290)] : green ? [mix(l.color, cream, 0.55), turn(l.color, 0.12, -14), turn(l.color, 0.04, 0), turn(l.color, -0.04, 14), turn(l.color, -0.10, 22)] : [mix(l.color, cream, 0.72), turn(mix(l.color, cream, 0.45), 0.05, 10), turn(l.color, 0.10, 0), turn(l.color, -0.03, -12, 1.05), turn(l.color, -0.12, -20)]
      const blooms = (s: number) => 0.5 + 0.5 * Math.sin(s * 0.031 + slide) * Math.cos(s * 0.0113 + slide * 1.7), tight = Math.min(1, Math.max(0.45, h.room / 60)), sparse = h.word ? Math.max(0, Math.min(0.24, (h.word - 90) / 500)) : tight < 0.95 ? 0.42 : 0.62 // in handwriting the letter comes first and the blossom second
      strew(6.5, (x, y, ang, s, r) => { if (r() > (0.35 + 0.65 * blooms(s)) * sparse) return; const side = r() < 0.5 ? -1 : 1, d = ang + side * (0.5 + 0.8 * r()), len = (11 + 12 * r()) * (0.6 + 0.4 * tight), q = r(); t.put({ x: x + Math.cos(d) * len * 0.45 - Math.sin(ang) * side * W * 0.2, y: y + Math.sin(d) * len * 0.45 + Math.cos(ang) * side * W * 0.2, len, wid: 4.4 + 3.4 * r(), ang: d, bend: side * 0.5, brush: q < 0.6 ? Mark.comma : Mark.leaf, c: leaves[Math.floor(r() * 5)]!, c2: leaves[Math.floor(r() * 3)], dry: 0.42, height: 1.2, mirror: !wet }) })
      strew(21, (x, y, ang, s, r) => { // a bunch hangs, whatever the branch does: pale at the stalk, dark at the tip
        if (r() > (0.18 + 0.82 * blooms(s)) * sparse) return
        const big = r() ** 2.2, m = Math.round((2.5 + 8.5 * big) * tight), sway = (r() - 0.5) * 0.6, fat = (5.8 + 4.4 * big) * (0.8 + 0.2 * tight), deep = r() * 1.3
        if (wet) for (let k = 0; k < 3; k++) { const down = 10 + (h.foot - y) * 0.62 - k * 9 * tight; if (down > 6 && h.foot + down < 792) t.put({ x: x + (r() - 0.5) * 12, y: h.foot + down, len: 13 + 16 * r(), wid: 4 + 2.4 * r(), ang: (r() - 0.5) * 0.12, brush: r() < 0.5 ? Mark.touch : Mark.slab, c: mix(petal[1 + k]!, role('water'), 0.25 + down / 600), alpha: 0.9 - down / 420, dry: 0.45, height: 0.7, move: 5 }) }
        for (let k = 0; k <= m; k++) { const u = k / Math.max(m, 1), g = fat * (1.25 - 0.62 * u); for (const e of u < 0.5 ? [-1, 1] : [0]) t.put({ x: x + sway * k * 5.6 + e * g * 0.42 + (r() - 0.5) * 3, y: y + W * 0.16 + k * 5.8 + (r() - 0.5) * 2.4, len: g * (1.15 + 0.5 * r()), wid: g * (0.72 + 0.3 * r()), ang: 1.2 + (r() - 0.5) * 1.5, brush: r() < 0.6 ? Mark.touch : Mark.comma, c: petal[Math.max(0, Math.min(4, Math.round(u * 2.6 + deep + (r() - 0.5) * 1.7)))]!, c2: petal[Math.min(4, Math.round(1 + u * 3))], dry: 0.36, height: 1.6, mirror: !wet }) }
      })
      return
    }
    if (mode === 'haystack' && place === Place.land) {
      if (h.room > 30) strew(84, (x, y, ang, s, r) => { const side = r() < 0.5 ? -1 : 1, d = ang + side * (0.35 + 0.45 * r()), len = 26 + 34 * r(); t.put({ x: x + Math.cos(d) * len * 0.52, y: y + Math.sin(d) * len * 0.52, len, wid: 2.5 + 1.3 * r(), ang: d, bend: side * 0.35, brush: Mark.comma, c: core, dry: 0.4, height: 1, mirror: true }) })
      strew(24, (x, y, ang, s, r) => { const flat = Math.abs(Math.cos(ang)), q = r(), lies = Math.sin(s * 0.021 + slide) + 0.5 * Math.sin(s * 0.057 + slide * 2); if (q < 1.3 * flat - 0.3 && lies > -0.15) t.put({ x: x + (r() - 0.5) * 6, y: y - W * (0.30 + 0.12 * r()), len: 26 + 40 * r(), wid: W * (0.24 + 0.22 * r() * Math.min(1, lies + 0.3)) * (0.5 + 0.5 * flat), ang: level(ang) + (r() - 0.5) * 0.08, brush: r() < 0.6 ? Mark.touch : Mark.comma, c: q < 0.25 ? mix(lch(0.80, 0.060, 285), cool, 0.6 * n) : mix(lch(0.94, 0.026, 62), cool, 0.6 * n), c2: mix(role('snow'), cool, 0.2), dry: 0.32, height: 1.8 }) })
    }
  }

  /**
   * A word in a corner of the picture is a signature: a thin brush, fluid paint, one dark tone (light by night), and nothing
   * grows on it. A large one he writes with a loaded brush, and then two or three tubes lie side by side in every stroke.
   */
  const signed = (l: Line, h: Hero, tall: number) => {
    const all = runs(l, morph), big = Math.max(0, Math.min(1, (tall - 80) / 90)), W = Math.max(4.2, l.width * 1.15, Math.min(15 + 6 * big, tall * 0.105)), key = scene.seed + Math.round(l.pts[0]! * 3) + Math.round(l.pts[1]! * 3) * 4099, rnd = t.from(key), day = n < 0.5
    const own = h.plain ? (day ? lch(0.25 + 0.03 * big, 0.055, 312) : lch(0.86, 0.05, 85)) : turn(l.color, day ? Math.min(0, 0.36 + 0.05 * big - lightness(l.color)) : Math.max(0, 0.72 - lightness(l.color)), 0, 1.05)
    const tubes = [own, turn(own, 0.02 + 0.03 * big, h.plain && day ? -38 : 16, 1.1), turn(own, -0.03 * big, h.plain && day ? -70 : -16, 1.1)], tube = (u: number) => tubes[((Math.floor(u) % 3) + 3) % 3]!, start = (key % 97) * 0.31
    let gone = 0
    for (const run of all) {
      if (run.len < 14) { const [x, y] = run.at(run.len / 2); for (let k = 0; k < 2; k++) t.put({ x, y, len: W * 1.7, wid: W * 1.25, ang: 0.4 + k, brush: Mark.touch, c: own, sink: -0.2, dry: 0.12, height: 1 }); continue }
      for (const o of [0, 1]) for (let s = 0; s < run.len; ) { // twice over the same line: the brush is loaded only once
        const r = rnd(), q = rnd(), a = arc(run, Math.max(0, s - 4), Math.min(run.len, s + W * (2.2 + 2.2 * r) * (1 + 0.6 * big)), 0), u = (gone + s) * 0.006 + start, f = u - Math.floor(u), c = big ? mix(tube(u), tube(u + 1), Math.max(0, Math.min(1, f * 2.4 - 0.9))) : own
        t.put({ ...a, x: a.x + (q - 0.5) * W * 0.12, wid: W * a.press * (0.92 + 0.22 * q) * (o ? 0.72 : 1), brush: Mark.touch, c: shade(c, (r - 0.5) * 0.05), c2: turn(c, 0.04, 20), sink: -0.2, alpha: 0.97, dry: (o ? 0.28 : 0.12) + 0.12 * big, height: 0.9 })
        if (a.end >= run.len - 0.5) break
        s += Math.max((a.end - s) * 0.62, 2)
      }
      if (big > 0.2) for (const side of [-1, 1]) for (let s = W * 1.5 * rnd(); s < run.len - W; s += W * (2.4 + 3.2 * rnd())) { // the edge toward the light and the one in shade
        const r = rnd(), a = arc(run, s, Math.min(run.len, s + W * (2.6 + 3 * r)), 0), nx = -Math.sin(a.ang) * side, ny = Math.cos(a.ang) * side, lit = nx * scene.key[0] + ny * scene.key[1], c = tube((gone + s) * 0.006 + start + 1)
        t.put({ ...a, x: a.x + nx * W * 0.27, y: a.y + ny * W * 0.27, wid: W * a.press * (0.30 + 0.16 * r), brush: Mark.drag, c: turn(c, (day ? 0.13 : 0.07) * lit + 0.02 * r, 10 * lit, 1.1), sink: -0.14, alpha: 0.5 + 0.35 * big * r, dry: 0.42, height: 1 })
      }
      gone += run.len
    }
  }

  /** a light pencil stands light on dark water, a dark one dark on light water; in the fog only yellow and rose are light enough to glow */
  const shines = (l: Line, h: Hero) => { if (h.plain) return false; const L = lightness(l.color), a = hue(l.color); return mode === 'sunrise' ? L > 0.5 && ((a > 70 && a < 120) || a > 325 || a < 15) : L >= 0.622 }
  /**
   * Where somebody writes on the pond the sky lies on the water: still and pale round a dark line, still and deep round a
   * light one, as in his Nymphéas of 1907 the clouds lie between the islands. So a name can be read at a glance. It hangs
   * on a net over the whole board: one more letter adds to it and moves nothing.
   */
  const still = () => {
    const DX = 52, DY = 8.5, net = new Map<number, { d: number; pale: boolean }>()
    for (const [l, h] of heroes) if (h.thread) {
      const pale = !shines(l, h)
      if (pale && mode === 'sunrise') continue // dark on his grey-green harbour needs no help
      const hop = 4 * Math.max(1, Math.ceil(l.pts.length / 2400))
      for (let k = 0; k < l.pts.length; k += hop) {
        const x = l.pts[k]!, y = l.pts[k + 1]!, i0 = Math.round(x / DX), j0 = Math.round(y / DY)
        for (let j = Math.max(j0 - 4, Math.ceil((horizon + 8) / DY)); j <= j0 + 4; j++) for (let i = i0 - 1; i <= i0 + 1; i++) { const d = Math.hypot(((i + ((j * 0.382) % 1)) * DX - x) * 0.5, j * DY - y), key = (j + 20) * 256 + i + 20, old = net.get(key); if (d < 38 && (!old || d < old.d)) net.set(key, { d, pale }) }
      }
    }
    const lights = [lch(0.70, 0.052, 246), lch(0.74, 0.046, 282), lch(0.79, 0.034, 318)].map((c) => mix(c, role('waterLight'), 0.25)), deeps = [role('waterDeep'), mix(role('waterDeep'), cool, 0.4), shade(role('waterDeep'), -0.04)]
    for (const key of [...net.keys()].sort((a, b) => a - b)) {
      const { d, pale } = net.get(key)!, j = Math.floor(key / 256) - 20, i = (key % 256) - 20, rnd = t.from(scene.seed + 40000 + key * 13), r = rnd(), q = rnd(), near = 1 - d / 38, c = (pale ? lights : deeps)[Math.floor(rnd() * 3)]!
      if (q > 0.35 + 1.3 * near) continue // it frays out into the pond
      t.put({ x: (i + ((j * 0.382) % 1) + (rnd() - 0.5) * 0.9) * DX, y: j * DY + (rnd() - 0.5) * 7, len: 34 + 92 * r * r + 30 * near, wid: 8 + 9 * rnd(), ang: (rnd() - 0.5) * 0.16, bend: (rnd() - 0.5) * 0.35, brush: q < 0.3 ? Mark.scrub : q < 0.7 ? Mark.touch : Mark.comma, c: mix(c, role('water'), 0.42 * (1 - near) + 0.16 * rnd()), c2: c, alpha: 0.62 + 0.32 * near, dry: 0.42 + 0.2 * (1 - near), height: 0.5, move: 4 })
    }
  }

  /** A tube, a tyre, a railing, a cable: short overlapping touches of its own colour that keep their distance from whatever is behind, dark violet-blue on light and light on dark. */
  const rod = (l: Line) => {
    const W = Math.max(l.role === 'detail' ? 2.8 : 4.8, l.width * 1.12), lanes = Math.max(1, Math.round(W / 6.5)), rnd = t.from(scene.seed + Math.round(l.pts[0]! * 3) + Math.round(l.pts[1]! * 3) * 4099 + Math.round(l.width * 50)), edge = l.role === 'contour', tone = n < 0.5 && mode !== 'sunrise' ? unblack(l.color) : l.color
    const body = edge ? mix(tone, cool, 0.35) : tone, apart = l.role === 'detail' ? -0.17 : edge ? -0.22 : -0.14, low = edge ? Math.min(3, W * 0.19) : 0 // the dark below a tube is its shaded side, not a line round it
    for (const run of runs(l, morph)) for (let s = 0; s < run.len; ) {
      const r = rnd(), a = arc(run, Math.max(0, s - (edge ? 7 : 3)), Math.min(run.len, s + (edge ? 30 + 1.4 * W : 14 + 34 * r * r + W)), 0)
      for (let k = 0; k < lanes; k++) {
        const q = rnd(), v = rnd(), off = lanes > 1 ? ((k + 0.5) / lanes - 0.5) * W + (v - 0.5) * 1.4 : 0, up = lanes > 1 ? (-Math.sin(a.ang) * kx + Math.cos(a.ang) * ky) * Math.sign(off) : 0
        if (l.role === 'detail' && q > 0.88) continue
        t.put({ ...a, x: a.x - Math.sin(a.ang) * off - kx * low, y: a.y + Math.cos(a.ang) * off - ky * low, wid: (lanes > 1 ? (W / lanes) * 1.5 : W) * a.press * (0.82 + 0.36 * q), ang: a.ang + (v - 0.5) * (lanes > 1 ? 0.24 : 0.10), brush: W < 3.6 ? Mark.line : edge ? Mark.scrub : q < 0.7 ? Mark.touch : Mark.drag, c: up > 0.3 && v < 0.5 ? mix(body, cream, 0.35) : turn(body, (q - 0.5) * 0.08, (v - 0.5) * 34), c2: turn(body, 0.03, 12), sink: apart, alpha: (l.alpha ?? 1) * 0.96, dry: edge ? 0.25 : 0.42, height: edge ? 0.6 : 1.1, mirror: l.role !== 'detail' && r < (edge ? 0.6 : 0.35) })
      }
      if (a.end >= run.len - 0.5) break
      s += Math.max((a.end - s) * (edge ? 0.5 : 0.62 + 0.3 * rnd()), 2.5)
    }
  }

  /** A line drawn on a thing: a mouth, a rib, the writing in a book. A few soft dark drags that lap over each other, a dot two of them. */
  const inlay = (l: Line, thick = 1, mark = 0, round = false) => {
    const rnd = t.from(scene.seed + Math.round(l.pts[0]! * 3) + Math.round(l.pts[1]! * 3) * 4099), all = runs(l, morph), long = all.reduce((a, r) => a + r.len, 0), W = Math.max(5.5, Math.min(11, l.width * 1.7)) * thick, c = n < 0.5 && mode !== 'sunrise' && !mark ? unblack(l.color) : l.color
    if (mark && long >= 14) return pull(t, l, morph, mark, c, { sun: round ? [kx, ky] : undefined, seed: scene.seed })
    if (long < 14) { const [x, y] = all[0]!.at(all[0]!.len / 2), r = Math.max(9, l.width * 1.5); for (let k = 0; k < 3; k++) t.put({ x: x + (rnd() - 0.5) * r * 0.3, y: y + (rnd() - 0.5) * r * 0.3, len: r * (1.7 - 0.3 * k), wid: r * (1.05 - 0.2 * k), ang: 0.3 + 0.7 * k + rnd() * 0.5, bend: rnd() - 0.5, brush: k ? Mark.touch : Mark.comma, c: shade(c, -0.03 * k), sink: -0.16, alpha: 0.92, dry: 0.36, height: 0.9 }); return }
    for (const run of all) for (let s = 0; s < run.len; ) {
      const r = rnd(), q = rnd(), a = arc(run, Math.max(0, s - 5), Math.min(run.len, s + 24 + 40 * r), 0)
      t.put({ ...a, wid: W * a.press * (0.75 + 0.5 * q), ang: a.ang + (r - 0.5) * 0.08, brush: q < 0.5 ? Mark.touch : q < 0.75 ? Mark.comma : Mark.drag, c: turn(c, (q - 0.5) * 0.06, (r - 0.5) * 26), c2: turn(c, 0.05, 14), sink: -0.12, alpha: 0.9, dry: 0.44, height: 0.9 })
      if (a.end >= run.len - 0.5) break
      s += Math.max((a.end - s) * (0.62 + 0.25 * rnd()), 3)
    }
  }

  /** All other lines: waves, banks, edges, brows, whiskers, the courses of a roof. */
  const thin = (l: Line) => {
    const o = l.object !== undefined && l.object >= 0 ? scene.objects[l.object] : undefined, wave = o?.kind === 'water' && !solid.has(l.object), detail = l.role !== 'contour'
    if (!o && l.role === 'contour') return // no drawn horizon in his pictures
    const rnd = t.from(scene.seed + Math.round(l.pts[0]! * 3) + Math.round(l.pts[1]! * 3) * 4099), w = Math.max(2, l.width), slide = rnd() * 6.3
    const day = n < 0.5 && mode !== 'sunrise', being = !!o && LIVING.has(o.kind), skin = o?.kind === 'face' || o?.kind === 'eye', tone = day && !(skin && detail) ? unblack(l.color) : l.color /* a closed lid in violet on violet shade would be no eye at all */, cx = o ? o.box.x + o.box.w / 2 : 0, cy = o ? o.box.y + o.box.h / 2 : 0
    for (const run of runs(l, morph)) for (let s = 0; s < run.len; ) {
      const r = rnd(), q = rnd(), a = arc(run, Math.max(0, s - 1.5), Math.min(run.len, s + (wave ? 32 : detail ? 15 : 24) * (0.7 + 0.6 * r)), 0), W = w * a.press
      if (wave) { // a drawn wave is a crest: light on its back, dark in its lap, every touch lying nearly flat
        const c = mix(l.color, role('waterLight'), 0.35), b = Math.max(W, 6) * (0.8 + 0.45 * q)
        t.put({ ...a, y: a.y + b * 0.55, len: a.len * 1.2, wid: b * 1.1, ang: level(a.ang) * 0.5, bend: a.bend * 0.6, brush: Mark.comma, c: mix(l.color, role('waterDeep'), 0.6), c2: c, alpha: 0.8, dry: 0.5, height: 0.7, move: 4 })
        if (r > 0.12) t.put({ ...a, y: a.y - b * 0.25, wid: b * (0.7 + 0.5 * r), ang: level(a.ang) * 0.6, bend: a.bend * 0.6, brush: q < 0.6 ? Mark.touch : Mark.drag, c: mix(c, cream, 0.45 + 0.4 * r), c2: c, dry: 0.55, height: 1.15, move: 4 })
      } else if (o?.kind === 'water') { // a bank: grass and shade, here and there
        if (r < 0.4) t.put({ ...a, wid: W * (0.6 + 0.4 * q), ang: a.ang + (r - 0.5) * 0.12, brush: Mark.drag, c: mix(l.color, q < 0.6 ? leaf : role('foliageLight'), 0.75), alpha: 0.7, dry: 0.7, height: 1 })
      } else if (!detail) { // the edge of a thing: lost toward the light, found again as a few cool accents in the shade
        const shaded = (a.x - cx) * kx + (a.y - cy) * ky < 0
        if (r < (shaded ? (skin ? 0.35 : 0.5) : 0.06) * (mode === 'haystack' ? 1.3 : 1)) t.put({ ...a, x: a.x + (q - 0.5) * 3, len: a.len * 0.9, wid: Math.max(2.4, W * (0.7 + 0.4 * q)), ang: a.ang + (r - 0.5) * 0.3, brush: Mark.drag, c: mix(tone, cool, 0.35), sink: 0.25, alpha: 0.8, dry: 0.7, height: 0.9 })
      } else if (being || r > 0.24) { // a brow, a whisker, the courses of a roof: touches that take on what they lie on
        const lanes = Math.max(1, Math.round(W / 6.5)), pen = place === Place.portrait && being && lanes < 2, slow = Math.sin(s * 0.04 + slide), /* what is a thin line in a drawn face is a soft stroke in a painted one */ c = shade(mix(tone, r < 0.5 ? cool : warm, 0.08 + 0.08 * slow), (q - 0.5) * 0.06)
        for (let k = 0; k < lanes; k++) {
          const off = lanes > 1 ? ((k + 0.5) / lanes - 0.5) * W : 0
          t.put({ ...a, x: a.x - Math.sin(a.ang) * off, y: a.y + Math.cos(a.ang) * off, wid: lanes > 1 ? (W / lanes) * 1.45 : W * (0.75 + 0.5 * q) * (pen ? 1.7 : 1), ang: a.ang + (r - 0.5) * (lanes > 1 ? 0.2 : 0.06), brush: lanes > 1 ? Mark.touch : pen ? Mark.comma : W < 3.4 ? Mark.line : Mark.drag, c: k % 2 ? turn(c, 0.05, 18) : c, c2: shade(c, 0.05), sink: being ? 0.16 : 0.42, alpha: (l.alpha ?? 1) * 0.94, dry: lanes > 1 ? 0.35 : 0.5, height: 0.7, mirror: !detail })
        }
      }
      if (a.end >= run.len - 0.5) break
      s += Math.max((a.end - s) * (wave ? 0.5 : detail ? 0.72 : 0.9), 2.5)
    }
  }

  if ((place === Place.pond || (mode === 'sunrise' && place === Place.sea)) && n < 0.5) still()
  for (const l of comp.lines) {
    if (t.n > ALL) break
    if (l.role === 'guide') continue
    const ready = laid.get(l), first = t.n
    if (ready) { t.add(ready); continue }
    const hero = heroes.get(l)
    if (hero?.on) inlay(l, hero.body, hero.mark && Math.min(hero.mark, Math.max(6, hero.room * 0.6)), !!hero.body)
    else if (hero) string(l, hero)
    else if (set.rods.has(l)) rod(l)
    else thin(l)
    if (!l.from && morph < 1) laid.set(l, t.since(first))
  }
  return t
}
/** While one picture turns into the next, only lines that change their shape are worked out again. */
const laid = new WeakMap<Line, Float32Array>()
const LIVING = new Set<string>([...BEASTS, 'duck', 'snail', 'face', 'figure', 'eye', 'fish', 'bird', 'butterfly', 'snowman'])
