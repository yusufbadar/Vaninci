/** From regions and lines to a page of pen strokes: which mark he would use for what. */
import { hue, lightness as weigh } from '../../color.ts'
import { box, path } from '../../shapes.ts'
import { BEASTS } from '../../beasts.ts'
import { Material as M, type Box, type Composition, type Fill, type Kind, type Light, type Line, type Path, type RGB, type Scene } from '../../types.ts'
import { clamp, contour, drift, ease, halo, hash, hatch, type Hatching, lerp, type Nib, RAD, rounded, Run, runs, stroke, trace, tread, unit } from './hand.ts'
import { licks } from './fire.ts'
import { asterisk, billows, compass, crags, crown, florets, fur, hair, inside, leaf, ribs, rick, pad, ripples, rule, scallops, slim, spine, tuft, type Vec } from './nature.ts'
import { margin, Room } from './notes.ts'
import { type Beast, beastOf, features, isBeast, skin } from './beasts.ts'
import { type Chunk, GALL, Ink, Mask, MOST, packed, sign, Worked } from './quill.ts'
import { Sight, type Span } from './sight.ts'
import type { Stage } from './head.ts'
import type { Sitter } from './sitters.ts'
import { above, bankOf, skyOf, spurs } from './rock.ts'
import type { Crafted } from './craft.ts'
import { steamOf, vapour } from './steam.ts'
import { hairsOf, isMane } from './manes.ts'
import { hoof, muscles } from './horse.ts'
import { type Storm, pour } from './storm.ts'
import { type Picture, sketchPicture, window as view } from './studies.ts'
import { worked } from './worked.ts'
import { inscribe, wordsOf } from './words.ts'

/** What compose() leaves behind for paint(). */
export interface Plan {
  scene: Scene
  /** the picture in its own colours; the page itself only gets washes */
  base: Composition
  /** 0..1 per fill and line: how much of its colour is the visitor's own */
  tint: { fills: number[]; over: number[]; lines: number[] }
  /** strokes that fall from the page's own scenery are drawn paler; true per fill, in order */
  back: boolean[]
  /** those who draw themselves */
  sitters: Sitter[]
  /** things without a name, each of one stuff */
  made?: Crafted | null
  /** small pictures in frames, on a sheet of many studies */
  pictures?: Picture[]
  /** one person in a drawn frame */
  frame?: Box | null
  /** clouds that rain */
  storms?: Storm[]
}

/** What differs between pen on rag paper and metal on blue. */
export interface Hand {
  angle: number
  pitch: number
  hatch: number
  firm: number
  load: number
  search: number
  bend: number
  curved: boolean
  /** 1 for a metal point, which cannot swell */
  metal?: number
  /** how crowded the page is, 0..2 (see crowd), and units from point to point of a contour */
  full?: number
  step?: number
}
export const PEN: Hand = { angle: 38, pitch: 7, hatch: 1.15, firm: 1.7, load: 1.95, search: 3, bend: 0.26, curved: true }
/** How a sheet lay before him: always falling from upper left to lower right, but steeper on one day than on the next (0 to 57 degrees, six sheets). */
export function slantOf(seed: number, metal: boolean): number { const t = unit(seed, 61); return metal ? 42 + 6 * t : t < 0.36 ? 38 : t < 0.62 ? 50 : t < 0.87 ? 25 : 9 }

export interface Region {
  f: Fill; k: number; part: number; b: Box; size: number; seed: number; over: boolean; tint: number; back: boolean
  /** lies on a larger piece of the same stuff: modelling, not a thing with an edge */
  under?: Region
  /** lips and cheeks: rubbed with red chalk, left alone by the pen */
  rosy?: boolean
  /** lightness of the brightest piece of the same stuff */
  bright: number
  /** the nearest of the pieces that model it: its contour runs on top of those */
  face: number
  /** which one of its thing's regions it is */
  nth: number
}

export const area = (p: Path) => { let a = 0; for (let i = 0, n = p.length; i < n; i += 2) a += p[i]! * p[(i + 3) % n]! - p[(i + 2) % n]! * p[i + 1]!; return a / 2 }
const boxes = new WeakMap<Path[], Box>()
export const boxOf = (ps: Path[]): Box => {
  const known = boxes.get(ps)
  if (known) return known
  if (!ps.length) return { x: 0, y: 0, w: 1000, h: 800 }
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
  for (const p of ps) { const b = box(p); x0 = Math.min(x0, b.x); y0 = Math.min(y0, b.y); x1 = Math.max(x1, b.x + b.w); y1 = Math.max(y1, b.y + b.h) }
  const b = { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }
  boxes.set(ps, b)
  return b
}
const meets = (a: Box, b: Box, by = 0) => a.x < b.x + b.w + by && b.x < a.x + a.w + by && a.y < b.y + b.h + by && b.y < a.y + a.h + by
export const within = (a: Box, b: Box, by = 3) => a.x >= b.x - by && a.y >= b.y - by && a.x + a.w <= b.x + b.w + by && a.y + a.h <= b.y + b.h + by

const lights = new WeakMap<RGB, number>()
/** Colours are never changed in place, so each is weighed once. */
const lightness = (c: RGB): number => { let v = lights.get(c); if (v === undefined) lights.set(c, (v = weigh(c))); return v }

/** Lightness of a fill at a point, gradient included. */
function lightAt(f: Fill): (x: number, y: number) => number {
  const a = lightness(f.color)
  if (!f.color2 || !f.grad) return () => a
  const b = lightness(f.color2), [g0, g1, g2, g3] = f.grad
  if (f.radial) return (x, y) => lerp(a, b, clamp((Math.hypot(x - g0, y - g1) - g2) / Math.max(g3 - g2, 1e-3)))
  const dx = g2 - g0, dy = g3 - g1, l = dx * dx + dy * dy || 1
  return (x, y) => lerp(a, b, clamp(((x - g0) * dx + (y - g1) * dy) / l))
}

/** Remembers where contours already run, so that the same edge is not drawn twice at full strength. */
class Trod {
  private readonly cells = new Uint8Array(200 * 160)
  /** the cells of every line that ran, in order */
  readonly log: Uint16Array[] = []
  /** where a line runs, open and closed */
  private static readonly ways = [new Worked<Uint16Array>(), new Worked<Uint16Array>()] as const
  /** as it is now */
  still(): Trod { const t = new Trod(); t.cells.set(this.cells); return t }
  private i(x: number, y: number) { const cx = Math.floor(x / 5), cy = Math.floor(y / 5); return cx < 0 || cy < 0 || cx > 199 || cy > 159 ? -1 : cy * 200 + cx }
  /** Places along an outline at even distances: a stick has six corners, and all of them touch other lines, but four hundred units of edge. */
  private static readonly probes = new Worked<Float32Array>()
  share(p: Path): number {
    const at = Trod.probes.of(p, () => {
      const n = p.length, out: number[] = []
      let L = 0
      for (let k = 0; k < n; k += 2) L += Math.hypot(p[(k + 2) % n]! - p[k]!, p[(k + 3) % n]! - p[k + 1]!)
      const step = Math.max(6, L / 72)
      let next = 0
      for (let k = 0; k < n; k += 2) { const x = p[k]!, y = p[k + 1]!, dx = p[(k + 2) % n]! - x, dy = p[(k + 3) % n]! - y, l = Math.hypot(dx, dy); for (; next < l; next += step) out.push(x + (dx * next) / l, y + (dy * next) / l); next -= l }
      return Float32Array.from(out)
    })
    let hit = 0
    for (let k = 0; k < at.length; k += 2) search: for (let dy = -5; dy <= 5; dy += 5) for (let dx = -5; dx <= 5; dx += 5) { const c = this.i(at[k]! + dx, at[k + 1]! + dy); if (c >= 0 && this.cells[c]) { hit++; break search } }
    return at.length ? (hit * 2) / at.length : 0
  }
  mark(p: Path, closed: boolean) {
    this.again(Trod.ways[closed ? 1 : 0].of(p, () => {
      const seen = new Set<number>()
      for (let k = 0; k < p.length; k += 2) {
        const j = k + 2 < p.length ? k + 2 : closed ? 0 : k, x = p[k]!, y = p[k + 1]!, dx = p[j]! - x, dy = p[j + 1]! - y, m = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 4))
        for (let q = 0; q < m; q++) { const c = this.i(x + (dx * q) / m, y + (dy * q) / m); if (c >= 0) seen.add(c) }
      }
      return Uint16Array.from(seen)
    }))
  }
  again(way: Uint16Array) { this.log.push(way); for (let i = 0; i < way.length; i++) this.cells[way[i]!] = 1 }
}

const PROBES = [0.5, 0.5, 0.12, 0.15, 0.85, 0.2, 0.2, 0.82, 0.88, 0.9, 0.5, 0.06, 0.05, 0.55, 0.95, 0.5, 0.45, 0.95]
/** Hatching depends on its outlines, its numbers and its tone, and a tone is known by what it says in a few places. */
function shadeIn(ink: Ink, paths: Path[], evenOdd: boolean, h: Hatching, gaps: Path[] = []) {
  const b = boxOf(paths), t: number[] = []
  for (let i = 0; i < PROBES.length; i += 2) t.push(Math.round(h.tone(b.x + b.w * PROBES[i]!, b.y + b.h * PROBES[i + 1]!) * 60))
  ink.keep(['h', sign(paths), sign(gaps), evenOdd, h.light, h.angle.toFixed(4), h.pitch.toFixed(2), h.w.toFixed(2), h.mask, h.seed, h.volume, h.bend, h.bow, h.len, h.color, t].join(), () => hatch(ink, paths, evenOdd, h, gaps))
}

/** Does this line run along the edge of that region? A few points are enough to know. */
function follows(l: Path, r: Region): boolean {
  const n = l.length >> 1
  for (const t of [0.5, 0.15, 0.85, 0.3, 0.7]) {
    const i = Math.min(n - 1, Math.round(t * (n - 1))) * 2, x = l[i]!, y = l[i + 1]!
    let near = false
    for (const p of r.f.paths) {
      for (let a = 0, m = p.length; a < m && !near; a += 2) {
        const b = (a + 2) % m, ax = p[a]!, ay = p[a + 1]!, dx = p[b]! - ax, dy = p[b + 1]! - ay
        if (Math.min(ax, ax + dx) - 4 > x || Math.max(ax, ax + dx) + 4 < x || Math.min(ay, ay + dy) - 4 > y || Math.max(ay, ay + dy) + 4 < y) continue
        const u = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1))
        near = Math.hypot(x - ax - dx * u, y - ay - dy * u) < 4
      }
      if (near) break
    }
    if (!near) return false
  }
  return true
}

const numbered = new WeakMap<Fill[], Region[]>()
/** By thing and stuff: how bright the brightest neighbour of each piece is, and which one it lies on. It hangs on the boxes and the brightness alone, so it is these that are compared: some hands make their pieces anew for every point. */
const families = new Map<number, { sign: Float64Array; bright: number[]; under: number[] }>()
/** The numbers Fields.compose gives to the regions, in the same order. */
/** Chance hangs on where a line begins, not on how far it has come: so what is drawn stays where it is while the line grows. */
const startOf = (p: ArrayLike<number>, n = 0) => hash((p[0] ?? 0) / 5, (p[1] ?? 0) / 5, n)

export function regionsOf(plan: Plan): Region[] {
  const known = numbered.get(plan.base.fills)
  if (known) return known
  const { base, back } = plan, named = new Map<number, number>(), count = new Map<number, number>()
  let part = 1
  const all: Region[] = [...base.fills, ...base.over].map((f, k) => {
    let p: number
    if (f.part === undefined) p = part = part >= 240 ? 1 : part + 1
    else { p = named.get(f.part) ?? (part = part >= 240 ? 1 : part + 1); named.set(f.part, p) }
    const b = boxOf(f.paths), over = k >= base.fills.length
    return { f, k, part: p, b, size: Math.min(b.w, b.h), seed: startOf(f.paths[0] ?? [], f.mat), over, tint: over ? plan.tint.over[k - base.fills.length]! : plan.tint.fills[k]!, back: !over && back[k]!, bright: lightness(f.color), face: p, nth: -1 }
  })
  const kin = new Map<number, Region[]>()
  for (const r of all) {
    const o = ownerOf(r), n = count.get(o) ?? 0
    r.nth = n
    count.set(o, n + 1)
    if (r.back && r.f.mat !== M.cloud) continue
    const key = (o + 2) * 64 + r.f.mat, same = kin.get(key)
    if (same) same.push(r); else kin.set(key, [r])
  }
  // pieces of one thing and one stuff that touch. A thing may have a thousand of them, so they are compared once and then remembered
  if (families.size > 3000) families.clear()
  for (const [key, same] of kin) {
    if (same.length < 2) continue
    let old = families.get(key)
    if (!old || old.sign.length !== same.length * 5 || same.some(({ b, bright }, i) => { const s = old!.sign, k = i * 5; return s[k] !== b.x || s[k + 1] !== b.y || s[k + 2] !== b.w || s[k + 3] !== b.h || s[k + 4] !== bright })) {
      old = { sign: Float64Array.from(same.flatMap((r) => [r.b.x, r.b.y, r.b.w, r.b.h, r.bright])), bright: same.map((r) => r.bright), under: same.map(() => -1) }
      for (let j = 1; j < same.length; j++) for (let i = 0; i < j; i++) {
        const low = same[i]!, top = same[j]!
        if (!meets(top.b, low.b, 8)) continue
        old.bright[i] = Math.max(old.bright[i]!, top.bright)
        old.bright[j] = Math.max(old.bright[j]!, low.bright)
        if (within(top.b, low.b, 6)) old.under[j] = i
      }
      families.set(key, old)
    }
    for (let i = 0; i < same.length; i++) { const r = same[i]!, u = old.under[i]!; r.bright = old.bright[i]!; if (u >= 0) r.under = same[u]! }
  }
  for (const r of all) {
    for (let q = r.under; q; q = q.under) q.face = Math.max(q.face, r.part)
    const own = lightness(r.f.color)
    r.rosy = r.f.mat === M.skin && !!r.under && hue(r.f.color) < 62 && own < r.bright - 0.02 && own > r.bright - 0.36
  }
  numbered.set(base.fills, all)
  return all
}
/** Whose region this is: the number of the thing, -1 for the page's own scenery, -2 for what nobody claims. */
const ownerOf = (r: Region) => (r.back ? -1 : r.f.object ?? -2)

/** Everything the pen reads from a fill, as one number. Fills are never changed in place. */
const faces = new WeakMap<Fill, number>()
function faceOf(f: Fill): number {
  let n = faces.get(f)
  if (n === undefined) faces.set(f, (n = hash(sign(f.paths), f.mat, f.evenOdd ? 1 : 0, f.radial ? 1 : 0, (f.bulge ?? 0) * 500, (f.glow ?? 0) * 500, ...f.color.map((v) => v * 999), ...(f.color2 ?? [2]).map((v) => v * 999), ...(f.grad ?? [9]).map((v) => v * 8))))
  return n
}
/** A thing as a whole: a number that changes when anything about it does, and the number of its first region. */
interface Whole { sig: number; base: number }
function wholes(regions: Region[], scene: Scene): Map<number, Whole> {
  const all = new Map<number, Whole>()
  for (const r of regions) {
    const o = ownerOf(r)
    let w = all.get(o)
    if (!w) { const t = scene.objects[o]; all.set(o, (w = { base: r.part, sig: t ? hash(o, ...[...t.kind].map((c) => c.charCodeAt(0)), t.box.x * 8, t.box.y * 8, t.box.w * 8, t.box.h * 8) : o })) }
    w.sig = hash(w.sig, faceOf(r.f), r.part - w.base, r.over ? 1 : 0, r.tint * 200)
  }
  return all
}

/** What he would turn over in his mind first: the thing the page is about. The first one drawn stays it. */
export const SUBJECT = new Set<Kind>(['face', 'figure', 'cat', 'dog', 'fish', 'butterfly', 'bird', 'house', 'castle', 'boat', 'car', 'bicycle', 'airplane', 'vase', 'flower', 'mushroom', 'apple', 'heart', 'cup', 'guitar', 'eye', 'snowman', 'form', 'umbrella', 'candle', 'balloon', ...BEASTS, 'duck', 'snail', 'chair', 'table', 'tent', 'campfire', 'cake', 'icecream'] as Kind[])
/** Worth a study only when there is nothing better. */
const PLAIN = new Set<Kind>(['vase', 'cup', 'form', 'balloon', 'candle'])
const BEING = new Set<string | undefined>([...BEASTS, 'face', 'figure', 'snowman', 'duck', 'snail'])

/** How many points a pen needs to go round these outlines once. They are measured once for each `of`. */
const needs = new WeakMap<object, number>()
function need(ps: Path[], closed: boolean, of: object = ps): number {
  let n = needs.get(of)
  if (n !== undefined) return n
  n = 0
  for (const p of ps) { let L = 0; const m = p.length; for (let i = closed ? 0 : 2; i < m; i += 2) { const j = i ? i - 2 : m - 2; L += Math.hypot(p[i]! - p[j]!, p[i + 1]! - p[j + 1]!) } n += L / 6.5 + 4 }
  needs.set(of, n)
  return n
}
/** The light on a painted cord: a second line beside the drawn one, which says nothing to a pen. */
const gleam = (l: Line, scene: Scene) => l.role === 'detail' && !l.from && scene.objects[l.object ?? -1]?.kind === 'line'

/**
 * Hundreds of lines on one sheet. full: 0 as ever; 1 every line once, without looking for it; 2 with longer steps as well.
 * cover: how much of the sheet the lines alone would cover. Only the drawing decides, so the same drawing always looks the same.
 */
function crowd(plan: Plan, hand: Hand): { full: number; cover: number } {
  const { scene, base } = plan
  let every = 0, once = 0, line = 0
  for (const l of base.lines) { const L = need([l.pts], !!l.closed, l), light = gleam(l, scene); every += L * (light ? 1 : 1 + 0.5 * hand.search); if (!light) { once += L; line += L } }
  for (const t of scene.strokes) if (t.tool !== 'eraser' && (!t.thin || t.regions)) { const L = need(t.regions ?? [t.pts], !!t.regions || t.closed, t); every += L * 1.7; if (!t.regions) once += L }
  const cover = (line * 6.5 * 2 * hand.firm * 0.7) / 800_000
  return { full: every < MOST.points * 0.75 && cover < 0.4 ? 0 : once < MOST.points * 0.75 ? 1 : 2, cover }
}

export function penSheet(plan: Plan, given: Hand): Ink {
  const { full, cover } = crowd(plan, given)
  for (let k = full; ; k++) {
    const ink = sheet(plan, given, k)
    // as on his own reworked sheets, where the last thought stands in dark ink over the pale tangle of the others
    if (k) { const faint = Math.min(1, 0.3 / cover); ink.press = given.metal ? [1, Math.max(0.12, faint ** 1.4), ink.press[2]] : [Math.max(0.55, faint ** 0.4), Math.max(0.3, faint ** 0.7), ink.press[2]] }
    if (!ink.spent || k >= 2) return ink
    ink.done()
  }
}

function sheet(plan: Plan, given: Hand, full: number): Ink {
  const hand: Hand = { ...given, angle: slantOf(plan.scene.seed, !!given.metal), ...(full && { full, search: 0, pitch: given.pitch * (full > 1 ? 1.8 : 1.3), step: full > 1 ? 13 : 6.5 }) }
  const { scene, base } = plan, ink = new Ink(), trod = new Trod(), regions = regionsOf(plan), front = regions.filter((r) => !r.back)
  ink.metal = !!hand.metal
  const m = Math.hypot(scene.key[0], scene.key[1]) || 1, light = [scene.key[0] / m, scene.key[1] / m] as const
  // the nearest region of every thing: its loose lines go under whatever was painted later
  const last = new Map<number, number>()
  for (const r of front) if (r.f.object !== undefined) last.set(r.f.object, Math.max(last.get(r.f.object) ?? 0, r.part))

  const things = wholes(regions, scene), every = hash(...[...things].flatMap(([o, w]) => [o, w.sig, w.base]))
  const lineOf = (l: Line, k: number) => {
    const p = l.pts, b = box(p), long = Math.max(b.w, b.h)
    if (p.length < 4 || long < 2 || scene.objects[l.object ?? -1]?.kind === 'star' || gleam(l, scene)) return
    const own = plan.tint.lines[k]!, seed = startOf(p, l.role.charCodeAt(0)), o = l.object ?? -1
    const home = homeOf(l)
    // a cloud is made of moving air: it has no line round it
    if (home?.f.mat === M.cloud && own < 0.3) return
    if (home && isMane(home.f)) return
    // the outline of a beast is drawn once, by skin(), which knows where it is lost in the fur
    if (l.role === 'contour' && isBeast(scene.objects[o]?.kind) && (home ? home.f.mat === M.object && !home.under && !home.back && Math.max(home.b.w, home.b.h) >= 34 : long >= 34 && within(b, page.beast(o)?.head?.b ?? { x: 0, y: 0, w: 0, h: 0 }, 18))) return
    const leafy = home?.f.mat === M.foliage && !BEING.has(scene.objects[o]?.kind)
    const top = last.get(o) ?? 0, mask = (inner: number) => (home ? Mask.edge(home.f.mat === M.stone ? home.face : home.part, inner) : top ? Mask.edge(top) : Mask.all)
    const heavy = l.role === 'detail' ? (scene.objects[o]?.kind === 'flower' ? 0.36 : 0.62) : l.role === 'accent' ? 0.55 : 1, w = hand.firm * heavy * clamp(0.62 + long / 420, 0.55, 1.12)
    const rs = wayOf(l), out = home ? turnOf(p, !!l.closed, home) : 0, seen = seenOf(l)
    // a very broad line is a thing with two edges: a rope, a beam, the thickness of a roof
    if (l.width > 13) {
      for (const side of [-0.5, 0.5]) for (const r of rs) for (let q = 0; q < 2; q++) stroke(ink, r, -4 * q, r.L + 5 - 3 * q, { w: w * (q ? 0.5 : 0.85), load: q ? 0.8 : hand.load * 0.85, color: GALL, mask: mask(0), seed: seed + q * 3 + (side > 0 ? 1 : 0) }, (s) => side * l.width * 0.8 + q * 1.6 + (drift(s / 40, seed + q) - 0.5) * 2.4)
      return trod.mark(p, !!l.closed)
    }
    if (own > 0.3 && !hand.metal) for (const r of rs) stroke(ink, r, 0, r.L, { w: clamp(l.width * 0.5, 2.2, 5), load: 0.95, color: packed(l.color), mask: mask(0), seed: seed + 9, dry: 0.75 }, (s) => (drift(s / 60, seed) - 0.5) * 5, [2, 4])
    if (leafy) {
      // round leaves the line only looks for the mass; the scallops are the edge
      for (const [q, r] of rs.entries()) for (let i = 0; i < 2; i++) { const a = r.L * 0.5 * unit(seed, q, i); stroke(ink, r, a, a + r.L * (0.3 + 0.35 * unit(seed, q, i, 1)), { w: w * 0.42, load: 0.8, color: GALL, mask: mask(0), seed: seed + q + i }, (s) => (drift(s / 60, seed + i) - 0.5) * 9, [4, 22]) }
      return
    }
    contour(ink, rs, !!l.closed, {
      w, load: hand.load * (own > 0.3 ? 0.8 : 1), seed, mask, out, light, faint: home?.back ? 0.25 : 0,
      search: Math.floor(Math.min(hand.search, long > 190 ? 3 : long > 80 ? 2 : long > 34 ? 1 : 0) * (l.role === 'contour' || l.role === 'ink' ? 1 : 0.34)),
      stray: clamp(tread(long) * 0.022, 2, 10), over: clamp(tread(long) * 0.06, 2.5, 24), step: hand.step, seen: seen ?? undefined,
    })
    trod.mark(p, !!l.closed)
  }
  /* the piece whose edge a line of the drawing is, and how much of the line can be seen */
  const nearest = new Map<number, Region>(); for (const r of front) if (r.f.object !== undefined && r.f.mat !== M.shadow && r.f.paths.length) nearest.set(r.f.object, r)
  const homeOf = (l: Line): Region | undefined => {
    const o = l.object ?? -1, sig = o < 0 ? every : things.get(o)?.sig ?? 0, was = homes.get(l)
    if (was?.sig === sig) return regions.find((r) => ownerOf(r) === was.of && r.nth === was.nth)
    const b = box(l.pts); let home: Region | undefined
    for (const r of o < 0 ? regions : front) if ((o < 0 || r.f.object === o) && r.f.paths.length && within(b, r.b, 5) && follows(l.pts, r)) home = r
    homes.set(l, { sig, of: home ? ownerOf(home) : -9, nth: home?.nth ?? -1 })
    return home
  }
  const sight = full ? null : new Sight(regions), seenOf = (l: Line) => {
    if (!sight || l.object === undefined || l.pts.length < 4) return null
    const home = homeOf(l), r = home ?? nearest.get(l.object); if (!r) return null
    return sight.along(r, wayOf(l), home ? turnOf(l.pts, !!l.closed, home) : 0)
  }

  const beasts = new Map<number, Beast>(), page: Page = {
    ink, scene, regions, trod, light, hand, sight, written: new Room(), things, flood: regions.some((q) => q.f.mat === M.water && q.b.w > 700 && q.b.y + q.b.h > 700),
    beast: (i) => { if (!isBeast(scene.objects[i]?.kind)) return undefined; let b = beasts.get(i); if (!b) beasts.set(i, (b = beastOf(regions, i, scene.objects[i]!.kind !== 'cow'))); return b },
    furry: new Set(plan.made?.pieces.flatMap((q) => (q.stuff === 'fur' ? [q.part] : []))),
    /* what every mark on the page depends on */
    all: hash(hand.angle * 100, hand.pitch * 100, hand.hatch * 100, hand.firm * 100, hand.load * 100, hand.search, hand.bend * 100, hand.metal ?? 0, full, ...scene.key.map((v) => v * 1000), scene.seed, scene.horizon * 8, scene.imagination * 100, scene.night * 100, scene.mood.length * 31 + scene.mood.charCodeAt(0)),
  }
  // on a sheet that may run out, the line of this moment comes first and lies over everything, so that it is always there
  const now = full ? scene.strokes.at(-1) : undefined
  if (now?.thin && now.tool !== 'eraser' && !now.regions) {
    const long = Math.max(now.box.w, now.box.h)
    contour(ink, runs(now.pts, now.closed, now.raw).map(rounded), now.closed, { w: hand.firm * clamp(0.75 + long / 420, 0.75, 1.3), load: hand.load * 1.2, seed: hash(now.box.x / 5, now.box.y / 5), mask: () => Mask.all, search: hand.metal ? 4 : 0, stray: 4, over: 4 })
    ink.press[2] = ink.nq
  }
  const words = wordsOf(scene), spelt = new Set(words.flatMap((w) => [...w.objects, ...w.beneath]))
  for (const w of words) kept(page, `word,${w.sig}`, [], 0, () => inscribe({ ink, light, hand, seed: scene.seed }, w))
  const steam = steamOf(scene)
  if (steam.wisps.length) kept(page, `steam,${steam.sig}`, [], 0, () => vapour({ ink, hand }, steam))
  for (const [k, l] of base.lines.entries()) {
    const o = l.object ?? -1, w = o < 0 ? undefined : things.get(o), sig = o < 0 ? every : w?.sig ?? 0, own = plan.tint.lines[k]!, was = laid.get(l), seen = spelled(seenOf(l))
    // nearly every line of a full page is the very one it was a moment ago
    if (was && was.sig === sig && was.all === page.all && was.own === own && was.seen === seen) { ink.lay(was.c, w?.base ?? 0); again(page, was.c.value as Did); continue }
    kept(page, ['l', seen, sign(l.from ? [l.pts, l.from] : [l.pts]), l.width.toFixed(2), packed(l.color), l.role, l.closed ? 1 : 0, plan.tint.lines[k]!.toFixed(3), o, scene.objects[o]?.kind, sig].join(), [], w?.base ?? 0, () => lineOf(l, k))
    if (ink.last) laid.set(l, { c: ink.last, sig, all: page.all, own, seen })
  }
  page.lined = trod.still()
  const seated = new Set(plan.sitters.map((q) => q.object))
  for (const r of front) if (!spelt.has(r.f.object ?? -1) && (!seated.has(r.f.object ?? -1) || r.f.mat === M.shadow) && r.f.paths.length && Math.max(r.b.w, r.b.h) >= 2) { const w = things.get(ownerOf(r))!; kept(page, `r,${w.sig},${r.nth},${sight && r.f.mat !== M.shadow ? r.f.paths.map((p) => spelled(edgeSeen(sight, r, p))).join(';') : ''}`, r.f.paths, w.base, () => region(page, r)) }
  // a style may copy a fill to wash it, so sitters are found again by their outlines
  const stage: Stage = { ink, light, key: scene.key, firm: hand.firm, hatch: hand.hatch, load: hand.load, angle: hand.angle, metal: hand.metal ?? 0 }
  for (const q of plan.sitters) q.draw(stage, (f) => regions.find((r) => r.f.paths === f.paths)?.part ?? 0)
  scene.objects.forEach((o, i) => { const w = isBeast(o.kind) && things.get(i); if (w) kept(page, `beast,${w.sig}`, [], w.base, () => {
    const q = page.beast(i)!; features(page, q, hash(i, 91))
    if (o.kind !== 'horse' || !q.body || !q.head) return
    const B = q.body.b, H = q.head.b; if (B.w < 90 || B.w < 1.15 * B.h || Math.abs(H.x + H.w / 2 - B.x - B.w / 2) < 0.34 * B.w) return
    muscles(ink, B, H, q.body.part, regions.filter((r) => r.f.object === i && r.f.mat === M.object && r.f.paths.length === 1 && r.b.h > 1.25 * r.b.w && r.b.y + r.b.h > B.y + 1.25 * B.h && r.b.y + r.b.h > o.box.y + 0.8 * o.box.h && r.f.paths[0]!.length > 60 && r.f.bulge).map((r) => ({ p: r.f.paths[0]!, part: r.part })), hash(i, 95), { firm: hand.firm, hatch: hand.hatch, load: hand.load * 0.8, angle: hand.angle * RAD, light, metal: !!hand.metal })
  }) })
  if (plan.made) { const at = new Map(regions.map((r) => [r.f.part ?? -1, r.part])); worked(ink, plan.made, { partOf: (k) => at.get(k) ?? -1, light, firm: hand.firm, load: hand.load * 0.62, metal: !!hand.metal, sign: page.all }) }
  for (const q of plan.pictures ?? []) kept(page, ['picture', q.x.toFixed(0), q.y.toFixed(0), q.w.toFixed(0), q.h.toFixed(0), ...q.head.map((v) => v.toFixed(0))].join(), [], 0, () => sketchPicture(ink, q, { firm: hand.firm, load: hand.load * 0.6, light }))
  if (plan.frame) { const q = plan.frame; kept(page, ['frame', q.x, q.y, q.w, q.h].map((v) => (typeof v === 'number' ? v.toFixed(0) : v)).join(), [], 0, () => { const face = plan.sitters[0]?.fills.filter((f) => f.mat === M.skin && f.paths.length).map((f) => boxOf(f.paths)).sort((a, b) => a.y - b.y)[0] ?? null; view(ink, q, { firm: hand.firm, load: hand.load * 0.6, light, head: face }) }) }
  for (const s of plan.storms ?? []) kept(page, ['storm', s.x.toFixed(0), s.w.toFixed(0), s.foot.toFixed(0), ...s.top.map((v) => v.toFixed(0)), ...s.low.map((v) => v.toFixed(0))].join(), [], 0, () => pour(ink, s, { firm: hand.firm, hatch: hand.hatch, load: hand.load * (hand.metal ? 0.95 : 0.62), light, metal: !!hand.metal }))
  masses(page)
  const sky = regions.find((r) => r.back && r.f.mat === M.sky)
  if (scene.lights.length && !hand.metal) kept(page, ['lamps', ...scene.lights.flatMap((l) => [l.kind, l.x.toFixed(1), l.y.toFixed(1), l.r.toFixed(1)]), !!sky].join(), [], sky?.part ?? 0, () => lamps(page))
  const { main, reach } = aura(page, front, new Set(plan.sitters.filter((q) => q.round).map((q) => q.object))), room = new Room()
  if (!hand.metal) ghost(page, front, main, plan.sitters.some((q) => q.measure))
  for (const q of plan.sitters) if (q.measure) { const { x, y, r } = q.measure, a = r / 1.21; room.disc(x, y, r + 10); room.rect({ x: x - a, y: y + r - 2 * a, w: 2 * a, h: 2 * a + 20 }, 8) }
  // what is taken: everything drawn, the land, the rays of a lamp, the strokes round the subject
  // with the metal point the stroke of this moment pushes nothing away: only once it is lifted things make room for it
  const held = new Set(scene.objects.flatMap((o) => o.strokes)), live = new Set(hand.metal ? scene.strokes.flatMap((s, k) => (held.has(k) || s.role ? [] : [s.pts, s.raw])) : [])
  for (const r of regions) {
    if (!r.f.paths.length || r.f.mat === M.sky || r.f.mat === M.backdrop || (live.size && r.f.object === undefined && !r.back)) continue
    const about = r.f.object === main && main >= 0 ? reach * 0.42 : 0
    for (const p of r.f.paths) if (p.length >= 6) { if (r.b.w * r.b.h > 160) room.shape(p, about); else room.line(p, true, about) }
  }
  for (const l of base.lines) if ((!full || !gleam(l, scene)) && !live.has(l.pts) && !(l.from && live.has(l.from))) room.line(l.pts, !!l.closed)
  for (const w of words) for (const t of w.under) room.line(t.pts, false, 4)
  for (const p of steam.lines) if (!live.has(p)) room.line(p, false, 12)
  for (const t of scene.strokes) if (live.has(t.pts)) continue; else if (t.regions) room.shapes(t.regions); else if (!t.thin) room.line(t.pts, false, t.size * 0.5)
  for (const q of plan.pictures ?? []) room.rect(q, 16)
  if (plan.frame) room.rect(plan.frame, 34)
  for (const s of plan.storms ?? []) { const y = Math.min(...s.top); room.rect({ x: s.x - 10, y: y - s.w * 0.09, w: s.w + 20, h: s.foot - y + s.w * 0.09 }, 8) }
  for (const l of scene.lights) room.disc(l.x, l.y, l.kind === 'star' ? l.r + 6 : l.kind === 'moon' ? l.r * 1.2 : l.r * 1.9 + 26)
  room.settle()
  margin({ origin: hash(...[...(scene.strokes[0]?.pts.slice(0, 2) ?? [])].map((v) => Math.round(v / 3))), ink, room, written: page.written, light, hand, seed: scene.seed, im: scene.imagination, objects: scene.objects, regions, main, empty: scene.mood === 'empty', live: live.size > 0, stage, words, made: plan.made ?? null, sitter: plan.sitters.find((q) => q.object === main) })
  // the land and the night sky come last, because they leave room for what is written
  const land = things.get(-1), hush = land && page.written.sum()
  // near what was written the sky stays bare, and here the numbers of the regions are seeds as well
  for (const r of regions) if (r.back) { const top = r.f.paths[0] && r.b.w > 500 ? skyline(r.f.paths[0]) : null; kept(page, ['b', land!.sig, land!.base, r.nth, page.grazed, page.dusk, page.rutted, page.flood, r.f.mat === M.light || r.f.mat === M.sky || r.f.mat === M.backdrop ? hush : 0].join(), top ? [...r.f.paths, top] : r.f.paths, 0, () => behind(page, r)) }
  return ink
}

/**
 * Something that depends on `key`, on the hand, the light and the scene, and on how much of its edges is drawn already.
 * It is worked out once and laid down again on every later page, and what it drew counts as drawn each time.
 */
function kept(page: Page, key: string, edges: Path[], base: number, draw: () => void) {
  const { trod } = page
  again(page, page.ink.keep<Did>(`${key},${page.all}|${edges.map((p) => Math.round(trod.share(p) * 40))}`, () => { const from = trod.log.length; draw(); return { ran: trod.log.slice(from), grazed: page.grazed, dusk: page.dusk, rutted: page.rutted } }, base))
}
/** What a drawn piece has to tell the rest of the page. */
interface Did { ran: Uint16Array[]; grazed?: boolean; dusk?: boolean; rutted?: boolean }
function again(page: Page, did: Did) {
  for (const way of did.ran) page.trod.again(way)
  page.grazed ||= did.grazed; page.dusk ||= did.dusk; page.rutted ||= did.rutted
}
/** The strokes a line of the drawing got the last time, and what they depended on besides the line itself. */
const laid = new WeakMap<Line, { c: Chunk; sig: number; all: number; own: number; seen: string }>()
/** Which piece a line belongs to, as the number of its owner and its place among the pieces of that. */
const homes = new WeakMap<Line, { sig: number; of: number; nth: number }>()
const spelled = (s: Span[][] | null) => (s ? s.map((r) => r.map((q) => `${Math.round(q[0])}-${Math.round(q[1])}`).join()).join('/') : '-')
const skylines = new Worked<Path>(400)
/** The upper edge of a stretch of land: its outline without the way back below the board. */
const skyline = (p: Path): Path => skylines.of(p, () => p.slice(0, -4) as Path)

/** The sides of a road, or its ruts: pieces of line with nothing between them, shorter and paler as it goes away. */
function way(page: Page, r: Region, sides: boolean) {
  const { ink, hand, scene } = page, H = scene.horizon
  if (!sides) page.rutted = true
  for (const [i, p] of r.f.paths.entries()) {
    const lines = sides ? runs(p, true).filter((q) => q.L > r.b.h * 0.55) : [spine(p)].filter((q) => !!q)
    for (const [j, q] of lines.entries()) {
      let s = 20 * unit(r.seed, i, j)
      for (let k = 0; s < q.L - 4 && k < 40; k++) {
        const u = (n: number) => unit(r.seed, i, j, k, n)
        q.at(s)
        const near = clamp((q.py - H) / Math.max(60, 800 - H)), len = lerp(16, 84, near) * (0.5 + u(1)) * (sides ? 1 : 0.55), e = Math.min(q.L, s + len)
        stroke(ink, q, s, e, { w: hand.firm * lerp(0.32, 0.62, near) * (sides ? 1 : 0.7), load: lerp(0.6, 1.15, near) * (sides ? 1 : 0.75), color: GALL, mask: Mask.edge(r.part), seed: hash(r.seed, i, j, k) }, (d) => (drift(d / 40, r.seed + i) - 0.5) * 3, [4, len * 0.45])
        s = e + lerp(4, 30, near) * (0.4 + 1.3 * u(2)) * (sides ? 1 : 3.4)
      }
    }
  }
}

/** How much of the outline `p` of a piece can be seen. */
export const edgeSeen = (sight: Sight | null, r: Region, p: Path): Span[][] | null => (sight && p.length >= 6 ? sight.along(r, round(p), area(p) > 0 ? 1 : -1) : null)
const rounds = new Worked<Run[]>(6000), ways = new WeakMap<Line, Run[]>()
/** The runs of an outline, and those of a line of the drawing: asked for with every new point, so they are kept. */
const round = (p: Path) => rounds.of(p, () => runs(p, true).map(rounded)), openly = (p: Path) => rounds.of(p, () => runs(p, false).map(rounded)), wayOf = (l: Line) => { let r = ways.get(l); if (!r) ways.set(l, (r = runs(l.pts, !!l.closed, l.from).map(rounded))); return r }

export interface Page { /** the bodies with a coat, by the number of their volume */ furry?: Set<number>; /** null on a crowded page */ sight: Sight | null; /** where the lines of the drawing run, without the outlines of its pieces */ lined?: Trod; beast(object: number): Beast | undefined; things: Map<number, Whole>; /** where the ground begins that mountains stand behind */ bank?: Float32Array; /** wide water at the foot of the page */ flood: boolean; all: number; rutted?: boolean; ink: Ink; scene: Scene; regions: Region[]; trod: Trod; light: Vec; hand: Hand; written: Room; grazed?: boolean; dusk?: boolean }

const ring = (x: number, y: number, rx: number, ry: number): Path => Float32Array.from({ length: 48 }, (_, i) => (i & 1 ? y + Math.sin(((i >> 1) / 24) * Math.PI * 2) * ry : x + Math.cos(((i >> 1) / 24) * Math.PI * 2) * rx)) as Path
/** The page round the subject is worked with long strokes, so that the subject itself can stay bare. */
function aura({ ink, scene, light, hand, all }: Page, front: Region[], worked: Set<number>): { main: number; reach: number } {
  let main = -1, best = 0
  scene.objects.forEach((o, i) => { const rank = (PLAIN.has(o.kind) ? 1 : 2) * (o.box.w * o.box.h > 9000 ? 1 : 0); if (rank > best && SUBJECT.has(o.kind)) { best = rank; main = i } })
  if (main < 0 || scene.mood === 'empty') return { main, reach: 0 }
  if (worked.has(main) && !hand.metal) return { main, reach: 90 }
  // behind a man it stands at his head, not at the tips of his fingers
  const o = scene.objects[main]!, k = hand.metal && o.kind === 'figure' ? o.parts.skull : undefined, bodies = k ? [ring(k[0]!, k[1]!, k[2]! * 1.5, k[3]! * 1.5)] : front.filter((r) => r.f.object === main && r.f.mat !== M.shadow && r.f.mat !== M.light && r.f.mat !== M.sky && r.size > 12).flatMap((r) => r.f.paths)
  if (!bodies.length || unit(scene.seed, 62) < (hand.metal ? 0.2 : 0.4)) return { main, reach: 0 }
  const size = Math.sqrt(o.box.w * o.box.h), reach = clamp(size * 0.42, 44, 150)
  // with metal one slanting field of long lines, on the side of the light and behind the head (120 to 250 units on the Sforza sheet)
  if (hand.metal) {
    const far = clamp(size * 0.62, 110, 205), low = k ? 0 : 0.16 + 0.16 * unit(scene.seed, 67)
    ink.keep(['field', sign(bodies), main, far.toFixed(1), all].join(), () => halo(ink, bodies, { angle: hand.angle * RAD, pitch: hand.pitch, w: hand.hatch, mask: Mask.open, seed: hash(main, 78), light, dark: 0, pale: far, strength: 0.62, rows: [low, k ? 1 : low + 0.50] }))
    return { main, reach: 40 }
  }
  ink.keep(['halo', sign(bodies), main, reach.toFixed(1), all].join(), () => halo(ink, bodies, { angle: (hand.angle + (unit(hash(o.box.x / 9, o.box.y / 9), 8) - 0.5) * 6) * RAD, pitch: hand.pitch * 1.02, w: hand.hatch, mask: Mask.open, seed: hash(main, 77), light, dark: reach * 0.25 * unit(scene.seed, 63), pale: reach, strength: 0.72 }))
  return { main, reach }
}

/** What he had tried before with grey chalk and rubbed out badly: the same outline, larger and somewhere beside. */
function ghost({ ink, scene, light }: Page, front: Region[], main: number, drawn: boolean) {
  const o = scene.objects[main]
  if (!o || scene.imagination < 0.3 || drawn) return
  const seed = hash(scene.seed, 64), u = (n: number) => unit(seed, n), cx = o.box.x + o.box.w / 2, cy = o.box.y + o.box.h / 2, k = 1.08 + 0.2 * u(1), a = (u(2) - 0.5) * 0.16, c = Math.cos(a) * k, s = Math.sin(a) * k
  const dx = (u(3) < 0.5 ? -1 : 1) * lerp(0.10, 0.24, u(4)) * o.box.w, dy = -lerp(0.02, 0.16, u(5)) * o.box.h, big = front.filter((r) => r.f.object === main && r.f.mat !== M.shadow && r.f.mat !== M.light && r.f.paths.length && r.size > 26).sort((p, q) => q.b.w * q.b.h - p.b.w * p.b.h).slice(0, 5)
  ink.keep(['ghost', seed, main, k.toFixed(4), dx.toFixed(1), dy.toFixed(1), o.box.x, o.box.y, o.box.w, o.box.h, light, sign(big.flatMap((r) => r.f.paths))].join(), () => { for (const [i, r] of big.entries()) for (const p of r.f.paths) {
    const q = new Float32Array(p.length)
    for (let j = 0; j < p.length; j += 2) { const x = p[j]! - cx, y = p[j + 1]! - cy; q[j] = cx + dx + x * c - y * s; q[j + 1] = cy + dy + x * s + y * c }
    for (const [j, run] of runs(q as Path, true).entries()) for (let n = 0; n < 2; n++) { const from = run.L * 0.5 * unit(seed, i, j, n), to = Math.min(run.L, from + run.L * lerp(0.35, 0.8, unit(seed, i, j, n + 3))); stroke(ink, run, from, to, { w: 2.1, load: 0.10 + 0.08 * u(6 + n), color: packed([0.43, 0.41, 0.385]), mask: Mask.open, seed: hash(seed, i, j, n), dry: 0.8, light }, (d) => (drift(d / 90, seed + n) - 0.5) * 12, [12, 40], 9) }
  } })
}

/** Areas the visitor painted: the brush has been there already, so the pen looks for their edge and shades one side. */
function masses(page: Page) {
  const { ink, scene, hand, light } = page
  // on a crowded sheet the edge of a flooded field is the line that holds it, and that one is drawn already
  scene.strokes.forEach((t, k) => { if (!ink.spent && t.tool !== 'eraser' && (hand.full ? !t.thin && !t.regions : !t.thin || t.regions)) kept(page, ['mass', k, t.size, t.closed ? 1 : 0, sign(t.regions ?? [t.pts, t.raw])].join(), [], 0, () => {
    const seed = hash(t.box.x / 5, t.box.y / 5, k), rims: Run[] = []
    if (t.regions) for (const p of t.regions) rims.push(...runs(p, true))
    else {
      const all = runs(t.pts, t.closed, t.raw), h = t.size / 2
      for (const r of all) for (const e of [-1, 1]) { const o = new Run(), n = Math.max(2, Math.ceil(r.L / 7)); for (let i = 0; i <= n; i++) { r.at((r.L * i) / n); o.push(r.px + r.ty * e * h, r.py - r.tx * e * h) } if (o.x.length > 1) rims.push(o) }
      const p = t.pts, m = p.length
      if (!t.closed && m >= 4) for (const [x, y, u, v] of [[p[0]!, p[1]!, p[2]!, p[3]!], [p[m - 2]!, p[m - 1]!, p[m - 4]!, p[m - 3]!]] as const) { const a = Math.atan2(y - v, x - u), o = new Run(); for (let i = 0; i <= 10; i++) { const c = a - 1.57 + (i / 10) * 3.14; o.push(x + Math.cos(c) * h, y + Math.sin(c) * h) } rims.push(o) }
    }
    contour(ink, rims, false, { w: hand.firm * 0.8, load: hand.load * 0.85, seed, mask: () => Mask.rim, light, search: hand.full ? 0 : 1, stray: 3.4, over: 6, step: hand.step })
  }) })
  for (const o of scene.objects) {
    if (ink.worked) break
    const area = o.strokes.map((i) => scene.strokes[i]!).filter((t) => t.tool !== 'eraser' && (!t.thin || t.regions)), b = o.box
    if (!area.length || Math.min(b.w, b.h) < 24) continue
    const g = area.reduce((m, t) => Math.max(m, t.regions ? 0 : t.size / 2), 0), B = { x: b.x - g, y: b.y - g, w: b.w + 2 * g, h: b.h + 2 * g }, wide = B.w > B.h * 2.4, cx = B.x + B.w / 2, cy = B.y + B.h / 2, reach = 0.5 * (Math.abs(light[0]) * B.w + Math.abs(light[1]) * B.h)
    // something broad is sky, field or water: a few level lines low down. Anything else is a body and turns from the light
    shadeIn(ink, [path([B.x, B.y, B.x + B.w, B.y, B.x + B.w, B.y + B.h, B.x, B.y + B.h])], false, { angle: (wide ? 2 : hand.angle) * RAD, pitch: hand.pitch * (wide ? 1.1 : 0.95), w: hand.hatch, mask: Mask.inside(250), seed: hash(b.x / 8, b.y / 8), light, len: wide ? 170 : 90, tone: wide ? (x, y) => 0.5 * ease(0.5, 1, (y - B.y) / B.h) * ease(0.35, 0.7, drift(x / 120 + y / 40, 5)) - 0.03 : (x, y) => { const u = -((x - cx) * light[0] + (y - cy) * light[1]) / reach; return 0.9 * ease(-0.05, 0.95, u) - 0.05 } })
  }
}

/** Sun, moon and stars are studied, not adorned: compass rings, measured rays, sight lines. */
function lamps({ ink, scene, hand, regions }: Page) {
  // what surrounds a lamp is sky, and goes down with it behind the hills
  const sky = regions.find((r) => r.back && r.f.mat === M.sky)
  // as a rule the disc alone; a ring and rays are for the sheets on which he thinks about light
  const nib = (seed: number, load = 0.75, w = 0.62): Nib => ({ w: hand.firm * w, load, color: GALL, mask: sky ? Mask.inside(sky.part) : Mask.open, seed }), im = scene.imagination, beams = unit(scene.seed, 63) < 0.2
  const stars: Light[] = []
  for (const l of scene.lights) {
    const { x, y, r } = l, seed = hash(x / 6, y / 6, 3)
    if (l.kind === 'star') { stars.push(l); continue }
    if (l.kind === 'sun' && im > 0.1 && beams) {
      compass(ink, x, y, r * 1.36, nib(seed, 0.55, 0.42), 1 + unit(seed, 1) * 4)
      const n = 28
      for (let i = 0; i < n; i++) {
        const a = ((i + 0.3 * (unit(seed, i) - 0.5)) / n) * Math.PI * 2, long = i % 4 === 0 ? 1 : i % 2 ? 0.36 : 0.62, a0 = r * 1.36 + 7, a1 = a0 + (r * 0.55 + 26) * long * (0.4 + 0.6 * im) * (0.85 + 0.3 * unit(seed, i, 2))
        rule(ink, x + Math.cos(a) * a0, y + Math.sin(a) * a0, x + Math.cos(a) * a1, y + Math.sin(a) * a1, nib(seed + i, 0.7, 0.42))
      }
    }
    if (l.kind === 'moon' && im > 0.1) compass(ink, x, y, r * 1.12, nib(seed, 0.55, 0.42), 2.2 + unit(seed, 1), 3.6)
  }
  // three stars joined, as when an angle is taken
  if (stars.length > 2 && im > 0.4) for (const [a, b] of [[0, 1], [1, 2]] as const) { const p = stars[a]!, q = stars[b]!, d = Math.hypot(q.x - p.x, q.y - p.y) || 1, g = 9; rule(ink, p.x + ((q.x - p.x) / d) * (p.r + g), p.y + ((q.y - p.y) / d) * (p.r + g), q.x - ((q.x - p.x) / d) * (q.r + g), q.y - ((q.y - p.y) / d) * (q.r + g), nib(41 + a, 0.42, 0.36)) }
}

/** Where open water begins: a drawn sea line may lie higher than the eye. */
export const brimOf = (scene: Scene, fills: Fill[]) => fills.reduce((y, f) => { if (f.mat !== M.water || f.object !== undefined || !f.paths.length) return y; const b = boxOf(f.paths); return b.w > 900 ? Math.min(y, b.y) : y }, scene.horizon)

/** Sky, far land and near ground: paler and thinner with distance, and mostly paper. */
function behind(page: Page, r: Region) {
  const { ink, scene, trod, light, hand } = page, { f, b, part } = r, mat = f.mat, H = scene.horizon, night = scene.night
  if (mat === M.light) { for (const [i, p] of f.paths.entries()) { const c = box(p); if (page.written.free(c.x, c.y, 8)) asterisk(ink, c.x + c.w / 2, c.y + c.h / 2, clamp((c.w + c.h) / 3, 2.2, 6), { w: hand.firm * 0.4, load: 1.3, color: GALL, mask: Mask.edge(part), seed: hash(i, 7) }) } return }
  if (mat === M.sky || mat === M.backdrop) {
    if (night < 0.25 || scene.mood === 'empty' || page.dusk) return
    page.dusk = true
    // night is drawn with long level strokes that leave room round every light
    const board = path([0, 0, 1000, 0, 1000, 800, 0, 800]), deep = scene.mood === 'landscape' || scene.mood === 'seascape' ? H : 620
    shadeIn(ink, [board], false, { angle: 1.5 * RAD, pitch: 7, w: hand.hatch * 0.95, mask: Mask.inside(part), seed: 5, light: [-1, 0], len: 190, tone: (x, y) => { let t = night * lerp(0.62, 0.02, ease(0, deep, y)); for (const l of scene.lights) t *= 1 - Math.exp(-(((x - l.x) ** 2 + (y - l.y) ** 2) / (l.r * (l.kind === 'star' ? 3 : 2.4) + 12) ** 2)); return (t - 0.03) * ease(8, 26, page.written.at(x, y)) } })
    return
  }
  const line = f.paths[0]
  if (!line) return
  if (mat === M.cloud) return region(page, r)
  if (mat === M.water) { ink.keep(['sea', sign([[b.x, b.y, b.w, b.h, part, H]]), page.all].join(), () => ripples(ink, b, { part, horizon: Math.min(H, b.y), seed: 11, hush: 0.52, w: hand.firm * 0.62, load: 0.95, swell: 1 })); return }
  if (mat === M.wood) {
    // a table: a few level strokes under the things on it
    ripples(ink, b, { part, horizon: b.y, seed: 12, hush: 0.2, w: hand.firm * 0.5, load: 0.62, swell: 0.15 })
    return
  }
  const many = f.paths.length > 1, H1 = Math.max(60, 800 - H), away = clamp((H + H1 * 0.5 - b.y) / (H1 * 0.5 + 60)), land = mat === M.field || mat === M.ground
  // hay stands in ricks; their shade and their light are other fills on top, which the pen does not need
  if (land && (f.bulge ?? 0) > 0.7) { for (const [i, p] of f.paths.entries()) { const c = box(p); ink.keep(['rick', sign([p]), part, page.all].join(), () => rick(ink, c, { nib: { w: hand.firm * 0.46, load: 1.05, color: GALL, mask: Mask.edge(part + 2), seed: hash(i, 81) }, light, seed: hash(c.x / 5, c.y / 5, 82) })) } return }
  if (land && page.regions.some((q) => q.back && q.k < r.k && (q.f.bulge ?? 0) > 0.7 && (q.f.mat === M.field || q.f.mat === M.ground) && within(b, q.b, 3))) return
  // a road is two edges that are lost and found again, and a rut or two
  const roads = page.regions.filter((q) => q.back && (q.f.mat === M.field || q.f.mat === M.ground) && q.f.paths.length === 1 && q.b.w <= 500 && q.b.h > 60 && q.b.y + q.b.h > 790), road = roads[0]
  if (road && land && within(b, road.b, 8)) return road === r || (many && mat === M.ground && !page.rutted) ? way(page, r, road === r) : undefined
  if (many) {
    // nobody litters a study with pebbles
    if (mat === M.stone) return
    // woods, hedges and tufts: a touch of the pen each
    const far = clamp((b.y - H) / (H1 * 0.4)), w = hand.firm * lerp(0.4, 0.62, far), load = lerp(0.6, 1.15, far)
    for (const [i, p] of f.paths.entries()) {
      const c = box(p), sl = slim(p), nib: Nib = { w, load: load * (0.75 + 0.5 * unit(i, part, 3)), color: GALL, mask: Mask.edge(part), seed: hash(i, part, 2) }
      // grass stands in a few places, not in a row
      if (sl.width < 7 && sl.long > sl.width * 4) { if (mat === M.foliage && unit(i, part, 5) > 0.85 * ease(0.46, 0.70, drift(c.x / 95, part + 7))) continue; const run = spine(p); if (run) stroke(ink, run, 0, run.L, { ...nib, w: w * 0.9 }, undefined, [2, run.L * 0.6]) }
      else if (mat === M.foliage && Math.max(c.w, c.h) > 7) scallops(ink, p, { size: clamp(Math.min(c.w, c.h) * 0.34, 3.5, 10), nib, light, seed: i + part, round: 0.5 })
      else contour(ink, runs(p, true), true, { w, load, seed: nib.seed, mask: () => Mask.edge(part), out: area(p) > 0 ? 1 : -1, light, search: 0, stray: 1, over: 2 })
      if (mat === M.foliage && c.w > 9 && sl.width > 7) shadeIn(ink, [p], false, { angle: hand.angle * RAD, pitch: 4.6, w: hand.hatch * 0.62, mask: Mask.inside(part), seed: i, light, tone: (x, y) => 0.55 * load * ease(-0.2, 0.7, ((x - c.x - c.w / 2) / c.w) * -light[0] * 2 + ((y - c.y - c.h / 2) / c.h) * -light[1] * 2), len: 60 })
    }
    return
  }
  const near = mat === M.field || mat === M.ground, top = skyline(line), first = near && b.y < H + 26
  if (b.w > 500 && trod.share(top) < 0.5) {
    const far = near ? (first ? 0.12 : 0.72) : 0.6 + 0.2 * away
    contour(ink, runs(top, false), false, { w: hand.firm * lerp(0.95, 0.42, far), load: hand.load * lerp(1, 0.42, far), seed: hash(1, part), mask: (inner) => Mask.edge(part, inner), out: 1, light, search: first ? 1 : 0, stray: 5, over: 0 })
    trod.mark(top, false)
  } else if (b.w <= 500 && b.h > 30 && !page.regions.some((q) => q.back && q.k < r.k && q.b.w <= 500 && q.b.h > 30 && within(b, q.b, 8))) for (const p of f.paths) if (trod.share(p) < 0.5) { contour(ink, runs(p, true), true, { w: hand.firm * 0.46, load: 0.9, seed: hash(2, part), mask: () => Mask.edge(part), out: area(p) > 0 ? 1 : -1, light, search: 0, stray: 3, over: 3 }); trod.mark(p, true) }
  if (!near) { shadeIn(ink, f.paths, false, { angle: (mat === M.stone ? 70 : 34) * RAD, pitch: 7.4, w: hand.hatch * 0.72, mask: Mask.inside(part), seed: part, light, len: 60, tone: (x, y) => { const d = y - edgeAt(top, x); return 0.26 * ease(2, 14, d) * (1 - ease(16, 52, d)) * ease(0.35, 0.75, drift(x / 46, 60 + part)) - 0.04 } }); return }
  if (!first || page.grazed || page.flood) return
  page.grazed = true
  // the ground itself: broken level strokes, thinning toward the viewer, and a few tufts of grass
  const mask = Mask.open
  for (let k = 0; k < 40; k++) for (let i = 0; i < 12; i++) {
    const u = (n: number) => unit(k, i, 31, n), t = k / 40, y = H + 8 + H1 * t ** 1.35, x = (i + u(0)) * 90 - 30
    // in drifts, where the ground dips; the rest is paper
    if (u(1) > 0.72 * ease(0.52, 0.78, drift(x / 170 + t * 2, 40 + (k >> 2))) || y < edgeAt(top, x) + 4) continue
    const len = lerp(26, 92, t) * (0.4 + 1.1 * u(2)), lean = (drift(x / 260, 71 + (k >> 3)) - 0.5) * 0.26 + (u(3) - 0.5) * 0.05, run = new Run()
    for (let q = 0; q <= 6; q++) { const v = q / 6; run.push(x + len * v, y + len * v * lean + Math.sin(v * 3.1) * len * 0.03 * (u(4) - 0.3)) }
    stroke(ink, run, 0, run.L, { w: hand.firm * lerp(0.34, 0.52, t), load: lerp(0.5, 0.95, t), color: GALL, mask, seed: hash(k, i, 4) }, undefined, [4, 26], 8)
  }
  if (scene.imagination > 0.25) for (let i = 0; i < 26; i++) {
    const x = (i + unit(i, 91)) * 40, y = lerp(H + 60, 792, unit(i, 92) ** 0.7)
    if (unit(i, 93) > 0.24 || y < edgeAt(top, x) + 26) continue
    tuft(ink, x, y, lerp(8, 24, clamp((y - H) / H1)), hash(i, 94), { w: hand.firm * 0.42, load: 0.9, color: GALL, mask, seed: 0 })
  }
}

/** Height of a left-to-right line at x. */
function edgeAt(p: Path, x: number): number {
  let y = Infinity
  for (let i = 0; i + 3 < p.length; i += 2) if (p[i]! <= x && p[i + 2]! >= x) y = Math.min(y, lerp(p[i + 1]!, p[i + 3]!, (x - p[i]!) / (p[i + 2]! - p[i]! || 1)))
  return y === Infinity ? p[1] ?? 0 : y
}

/** +1 when the outside of the region is to the left of a line that runs along its edge (y down). */
function turnOf(p: Path, closed: boolean, home: Region): number {
  if (closed) return area(p) > 0 ? 1 : -1
  // an open line follows part of the outline: compare its direction with the outline's
  const n = p.length, i = (n >> 2) & ~1, x = p[i]!, y = p[i + 1]!, a0 = Math.max(0, i - 2), a1 = Math.min(n - 2, i + 2), dx = p[a1]! - p[a0]!, dy = p[a1 + 1]! - p[a0 + 1]!
  let best = Infinity, dir = 0
  for (const q of home.f.paths) {
    const s = area(q) > 0 ? 1 : -1
    for (let a = 0; a < q.length; a += 2) { const b = (a + 2) % q.length, ex = q[b]! - q[a]!, ey = q[b + 1]! - q[a + 1]!, u = clamp(((x - q[a]!) * ex + (y - q[a + 1]!) * ey) / (ex * ex + ey * ey || 1)), d = Math.hypot(x - q[a]! - ex * u, y - q[a + 1]! - ey * u); if (d < best) { best = d; dir = (ex * dx + ey * dy > 0 ? 1 : -1) * s } }
  }
  return dir
}

/** One region: its edge if nobody drew it yet, its shade, and the marks he kept for leaves, hair, water and cloud. */
function region(page: Page, r: Region) {
  const { ink, scene, regions, trod, light, hand } = page, { f, b, size, seed, part } = r, mat = f.mat, L = lightAt(f), bulge = f.bulge ?? 0
  if (!f.paths.length || Math.max(b.w, b.h) < 2) return
  const kind = f.object === undefined ? undefined : scene.objects[f.object]?.kind, being = BEING.has(kind), beast = page.beast(f.object ?? -1)
  if (beast?.mine.has(r)) return
  // whatever shares this volume and is not simply a darker patch of it stays free of its hatching: eyes, lips
  const { under, bright } = r, gaps: Path[] = []
  for (const q of regions) if (!q.back && q !== r && q.f.object === f.object && q.part === part && q.k > r.k && (q.f.mat !== mat || q.rosy && q.b.h < q.b.w * 0.6 || lightness(q.f.color) > lightness(f.color) + 0.02)) for (const p of q.f.paths) if (!gaps.some((g) => within(box(p), box(g), 1))) gaps.push(p)
  if (beast && r.part === beast.head?.part) gaps.push(...beast.bare)
  const cx = b.x + b.w / 2, cy = b.y + b.h / 2, own = lightness(f.color)
  const nib = (w: number, load: number, n = 0): Nib => ({ w: hand.firm * w, load, color: GALL, mask: Mask.edge(part), seed: seed + n })

  // the crease of a petal is one fine line, however broadly the others paint it, and it lies on top of all petals
  if (kind === 'flower' && mat === M.object && f.flow?.mode === 'rays' && f.detail === 0.9) {
    const top = Math.max(part, ...regions.filter((q) => !q.back && q.f.object === f.object && q.k < r.k).map((q) => q.part))
    for (const [i, p] of f.paths.entries()) { const run = spine(p); if (run && run.L > 6) stroke(ink, run, 0, run.L, { w: hand.firm * 0.4, load: 1, color: GALL, mask: Mask.edge(top), seed: seed + i }, undefined, [3, run.L * 0.55], 5) }
    return
  }

  // leaves on a pond: one oval with a notch each, however many layers the others paint, and a petal is two quick strokes
  if (kind === 'water' && mat === M.foliage && !(f.flow?.mode === 'contour' && b.w > 900)) {
    const flock = regions.filter((q) => !q.back && q.f.object === f.object && q.f.mat === M.foliage && q.b.w < 900), flat = (p: Path) => { const c = box(p); return c.w > 12 && c.h < c.w * 0.72 }
    if (bulge) { const top = Math.max(part, ...flock.filter((q) => q.f.bulge).map((q) => q.part)); if (!flock.some((q) => q.f.bulge && q.k < r.k)) for (const [i, p] of f.paths.entries()) { const run = runs(p, true)[0]; if (run && run.L > 9) stroke(ink, run, 0, run.L * 0.94, { ...nib(0.36, 1.15, i), mask: Mask.edge(top) }, undefined, [2, run.L * 0.3], 3) } return }
    const pads = f.paths.filter(flat)
    if (pads.length > f.paths.length * 0.6) {
      const top = Math.max(part, ...flock.filter((q) => !q.f.bulge && q.f.paths.some(flat)).map((q) => q.part)), first = !flock.some((q) => q.k < r.k && q.f.paths.filter(flat).length >= pads.length)
      if (first) for (const [i, p] of pads.entries()) pad(ink, box(p), { ...nib(0.5, 1.25, i), mask: Mask.edge(top) }, hash(seed, i))
      return
    }
  }

  // the light of a fire on the grass has no edge
  if (kind === 'campfire' && mat === M.ground) return
  // a flame is what rises, not what goes round it
  if (kind === 'campfire' && mat === M.light && f.flow?.mode === 'flame') {
    const all = f.paths.reduce((a, p) => a + box(p).w, 0)
    if (bulge) for (const [i, p] of f.paths.entries()) licks(ink, p, { mask: Mask.edge(part), w: hand.firm * 0.72, load: hand.metal ? 1.25 : 1.35, seed: hash(seed, i), many: Math.max(4, Math.round((22 * box(p).w) / all)) })
    return
  }

  // long thin things are one stroke, not two edges: rays, stems, blades, ripples, bolts
  const bodies: Path[] = []
  const comb = mat === M.foliage && kind !== undefined && f.paths.length > 8
  for (const [i, p] of f.paths.entries()) {
    const s = slim(p)
    // a row of grass is a few blades here and there, not the teeth of a comb
    if (comb && s.width < 4.6 && unit(seed, i, 12) > 0.75 * ease(0.35, 0.7, drift(i / 3.3, seed))) continue
    if (s.width < (mat === M.light ? 9 : 4.6) && s.long > s.width * 5) { const run = spine(p); if (run) stroke(ink, run, 0, run.L, nib(clamp(s.width * 0.22, 0.34, 1), mat === M.sky || mat === M.water ? 0.75 : lerp(1.7, 0.9, clamp((own - 0.4) * 2)), i), undefined, [3, run.L * 0.4], 6) } else bodies.push(p)
  }
  if (!bodies.length) return

  if (mat === M.light) {
    // of a moon the lit part is what was drawn, a crescent or a disc, and its dark side one faint line
    const lit = (f.glow ?? 0) > 0.3, moon = kind === 'moon'
    for (const [i, p] of bodies.entries()) {
      const c = box(p), rr = (c.w + c.h) / 4
      if (kind === 'star') { asterisk(ink, c.x + c.w / 2, c.y + c.h / 2, clamp(rr * 0.8, 6, 19), { ...nib(0.62, 1.75, i), mask: Mask.edge(part) }); continue }
      // a flame is a tongue within a tongue, not a disc
      // a spark is a flick of the pen
      if (kind === 'campfire') { trace(ink, [c.x + c.w * 0.3, c.y + c.h + 2, c.x + c.w * 0.6, c.y - 2 - 3 * unit(seed, i, 31)], { ...nib(0.45, 1.1, i), mask: Mask.open }, [0.3, 1, 0.2]); continue }
      if (kind === 'candle' || kind === 'cake') { if (rr > 2 && trod.share(p) < 0.5) contour(ink, runs(p, true), true, { w: hand.firm * 0.45, load: lit ? 1 : 0.6, seed: seed + i, mask: (inner) => Mask.edge(part, inner), out: area(p) > 0 ? 1 : -1, light, search: 0, stray: 1.5, over: 3 }); continue }
      if (rr < 7) { compass(ink, c.x + c.w / 2, c.y + c.h / 2, Math.max(1.2, rr), nib(0.5, 1.1)); continue }
      if (moon && !lit) { compass(ink, c.x + c.w / 2, c.y + c.h / 2, rr, nib(0.4, 0.5, 1), 0.7 + unit(seed, 2) * 3); continue }
      if (lit && f.color2 && !(moon && Math.abs(area(p)) < c.w * c.h * 0.66)) { compass(ink, c.x + c.w / 2, c.y + c.h / 2, rr, nib(0.72, 1.55, 1), 0.7 + unit(seed, 2) * 3); compass(ink, c.x + c.w / 2 + 1.6, c.y + c.h / 2 - 1.2, rr * 1.02, nib(0.4, 0.7, 2), 3 + unit(seed, 3) * 3, 5); compass(ink, c.x + c.w / 2, c.y + c.h / 2, 1.1, nib(0.5, 1.6, 3)) }
      else contour(ink, runs(p, true), true, { w: hand.firm * 0.6, load: 1.4, seed, mask: (inner) => Mask.edge(part, inner), out: area(p) > 0 ? 1 : -1, light, search: 0, stray: 2, over: 4 })
    }
    if (!lit && !moon && kind !== 'candle') shadeIn(ink, bodies, false, { angle: hand.angle * RAD, pitch: 5.6, w: hand.hatch * 0.9, mask: Mask.inside(part), seed, light, tone: () => 0.42, len: 80 })
    return
  }
  if (mat === M.water && kind === 'duck') {
    // the water it swims on has no shore: rings that go out from the breast, open where they meet the light
    if (!regions.some((q) => q.k < r.k && q.f.object === f.object && q.f.mat === M.water)) for (let i = 0; i < 6; i++) for (let j = 0; j < 3; j++) { const rx = b.w * (0.40 + 0.055 * i), ry = b.h * (0.26 + 0.13 * i), a0 = 0.15 + j * 1.0 + 0.5 * unit(seed, i, j), a1 = a0 + 0.35 + 0.65 * unit(seed, i, j, 2); trace(ink, Array.from({ length: 11 }, (_, k) => { const a = lerp(a0, a1, k / 10); return [cx + Math.cos(a) * rx, b.y + b.h * 0.30 + Math.sin(a) * ry + 0.8 * Math.sin(k * 1.3 + i)] }).flat(), { ...nib(0.42, 1.15, i * 5 + j), mask: Mask.open }, [0.2, 1, 0.2], 4, 0.6) }
    return
  }
  if (mat === M.water) {
    for (const p of bodies) if (trod.share(p) < 0.6) { contour(ink, runs(p, true), true, { w: hand.firm * 0.62, load: 1.35, seed, mask: (inner) => Mask.edge(part, inner), out: area(p) > 0 ? 1 : -1, light, search: 1, stray: 4, over: 6 }); trod.mark(p, true) }
    return ripples(ink, b, { part, horizon: Math.min(b.y - 4, scene.horizon), seed: 13, hush: 0.6, w: hand.firm * 0.55, load: 0.9, swell: 0.7 })
  }
  if (mat === M.sky) return
  if (mat === M.cloud) {
    // one cloud is enough for the page's own sky, and it stays far away; what the visitor drew is drawn
    if (r.back && (hand.metal || regions.some((q) => q.back && q.f.mat === M.cloud && q.k < r.k))) return
    const wind = unit(scene.seed, 71) < 0.5 ? -1 : 1, whole = Math.max(...regions.filter((q) => q.back === r.back && q.f.object === f.object && q.f.mat === M.cloud && meets(q.b, b)).map((q) => q.part))
    if (hand.metal && !r.back && f.object !== undefined && scene.objects[f.object]!.kind !== 'cloud' && scene.objects[f.object]!.kind !== 'rain') { if (!under) for (const p of bodies) ink.keep(['smoke', sign([p]), whole, page.all].join(), () => smoke(ink, p, { mask: Mask.edge(whole), seed, metal: nib(0.36, 0.8) })); return }
    if (!under && Math.min(b.w, b.h) > 9) for (const p of bodies) { const c = box(p); ink.keep(['cloud', sign([p]), whole, page.all, wind].join(), () => billows(ink, p, c, { curl: unit(page.scene.seed, 64) < 0.34, nib: { ...nib(r.back ? 0.36 : 0.48, r.back ? 0.62 : 1.0), mask: Mask.edge(whole) }, light, seed, wind, slight: r.back })) }
    return
  }
  // an iris: a ring, spokes in the shade of the lid, the pupil comes after
  if (being && !beast && mat === M.object && size > 9 && size < 90 && Math.abs(b.w - b.h) < size * 0.35 && regions.some((q) => q.k > r.k && q.f.object === f.object && q.f.mat === M.object && within(q.b, b, 1))) {
    const R = size / 2
    compass(ink, cx, cy, R * 0.97, nib(0.52, 1.7), -2.6, 5.2)
    for (let i = 0, n = Math.round(clamp(R * 1.7, 14, 40)); i < n; i++) { const a = (i / n) * Math.PI * 2 + 0.12 * unit(seed, i), lit = -Math.sin(a), l = lerp(0.28, 0.55, clamp(lit + 0.3)); if (lit > -0.72) rule(ink, cx + Math.cos(a) * R * 0.95, cy + Math.sin(a) * R * 0.95, cx + Math.cos(a) * R * (1 - l), cy + Math.sin(a) * R * (1 - l), nib(0.3, 0.7 + 0.7 * clamp(lit), i + 3)) }
    return
  }
  if (beast && f.paths.length === 1 && f.paths[0]!.length === 8 && b.w > b.h * 1.2 && b.w > 9 && (kind === 'horse' || kind === 'cow')) return hoof(ink, f.paths[0]!, part, seed, { firm: hand.firm, hatch: hand.hatch, load: hand.load * 0.62, angle: 0, light })
  // the opening at the end of a trunk is a curved slit, not a button
  if (kind === 'elephant' && beast && size < 40 && own < 0.8 && f.paths.length === 1 && !(beast.head && b.y + b.h / 2 < beast.head.b.y + beast.head.b.h * 0.6) && Math.abs(b.w - b.h) < size * 0.35) return trace(ink, [b.x + b.w * 0.16, cy + b.h * 0.10, cx, cy + b.h * 0.34, b.x + b.w * 0.86, cy + b.h * 0.02], nib(0.55, 1.5), [0.3, 1, 0.3], 2, 0.3)
  // a small dark thing is simply blacked in
  if (size < 26 && own < 0.5 && Math.max(b.w, b.h) < 60 && mat !== M.shadow && mat !== M.foliage) { for (const p of bodies) blot(ink, p, part, seed); return }

  const lean = (x: number, y: number) => clamp(-((x - cx) * light[0] + (y - cy) * light[1]) / (0.5 * (Math.abs(light[0]) * b.w + Math.abs(light[1]) * b.h) + 1))
  // the limbs of one beast are hatched in one direction
  const pitch = lerp(4.8, hand.pitch, ease(40, 230, size)), base = hand.angle + (unit(being ? hash(f.object!, 3) : seed, 5) - 0.5) * 26
  const angle0 = clamp(hand.angle + 24, 30, 74), common = { mask: Mask.inside(part), seed, light, w: hand.hatch * lerp(0.8, 1, ease(30, 200, size)) }
  if (mat === M.shadow) return shadeIn(ink, bodies, !!f.evenOdd, { ...common, angle: 7 * RAD, pitch: 5.4, tone: (x, y) => 0.42 + 0.4 * clamp(1 - Math.hypot((x - cx) / b.w, (y - cy) / b.h) * 2), len: 120 })

  if (mat === M.foliage && being) {
    for (const p of bodies) edge(page, r, p, 0.9)
    const head = regions.find((q) => q.f.object === f.object && q.f.mat === M.skin && (q.f.bulge ?? 0) > 0.5 && meets(q.b, b, 2) && q.b.w > b.w * 0.4)
    for (const p of bodies) ink.keep(['hair', sign([p]), part, head ? sign(head.f.paths) : 0, page.all].join(), () => hair(ink, p, head ? [head.b.x + head.b.w / 2, head.b.y + head.b.h / 2] : [cx, b.y + b.h], { nib: { ...nib(0.5, 1.3), mask: Mask.inside(part) }, seed, light }))
    return
  }
  if (mat === M.foliage && !LEAFY.has(kind) && kind !== undefined) {
    // a single leaf: an edge, a rib, and ribs from the rib
    for (const p of bodies) { edge(page, r, p, 0.8); if (!under) leaf(ink, p, { nib: { ...nib(0.4, 1.15), mask: Mask.inside(part) }, light, seed }) }
    return shadeIn(ink, bodies, false, { ...common, angle: base * RAD, pitch: 5, volume: 0.8, bend: 0.1, tone: (x, y) => 0.55 * lean(x, y) + 0.5 * Math.max(0, bright - own) - 0.12, len: 50 })
  }
  if (mat === M.foliage) {
    const root = foot(scene, f.object, b), tall = kind === 'conifer'
    for (const [i, p] of bodies.entries()) {
      const c = box(p), s = Math.min(c.w, c.h)
      if (s < 12) { edge(page, r, p, 0.5); continue }
      ink.keep(['crown', sign([p]), part, i, under ? 1 : 0, own < bright - 0.05, root.map(Math.round), tall, page.all].join(), () => crown(ink, p, c, { nib: { ...nib(0.5, own < bright - 0.05 ? 1.5 : 1.2), mask: Mask.edge(part) }, light, seed: seed + i, root, cell: clamp(s * (under ? 0.26 : 0.15), 11, 25), open: under ? 0.25 : 0.42, tall }))
    }
    return
  }

  // the mane is hair: rooted in the crest, open below
  if (kind === 'horse' && mat === M.object) {
    if (isMane(f)) { ink.keep(['mane', sign(f.paths), part, page.all].join(), () => { const { hairs, crest } = hairsOf(f, hand.metal ? 2.6 : 3.1, seed); for (const [i, h] of hairs.entries()) trace(ink, h.p, { ...nib(lerp(0.36, 0.60, h.deep), lerp(0.9, 1.7, h.deep * 0.6 + h.lock * 0.4)), mask: Mask.edge(part), seed: hash(seed, i) }, [0.8, 1, 0.8, 0.1], 3); if (crest.length > 5) trace(ink, crest, { ...nib(0.5, 1.2), mask: Mask.edge(part), seed: seed + 7 }, [0.3, 1, 0.6, 1, 0.3], 5) }); return }
    if (regions.some((q) => q.part === part && q !== r && isMane(q.f))) return
  }

  // a petal that swells is a petal, also where a broader layer lies under it
  const patch = !!under && !(kind === 'flower' && mat === M.object && bulge > 0.4)
  // petals lie in layers: the lower one keeps its outline only where something of it can be seen
  const buried = (p: Path) => {
    if (kind !== 'flower' || mat !== M.object) return false
    const c = box(p), mx = c.x + c.w / 2, my = c.y + c.h / 2, on = regions.filter((q) => q.k > r.k && q.part > part && q.f.object === f.object && q.f.mat === M.object && (q.f.bulge ?? 0) > 0.4 && meets(q.b, c)), step = Math.max(1, (p.length / 48) | 0) * 2
    let n = 0, hid = 0
    if (on.length) for (let i = 0; i < p.length; i += step) { const dx = mx - p[i]!, dy = my - p[i + 1]!, d = Math.max(7, Math.hypot(dx, dy)), x = p[i]! + (dx / d) * 7, y = p[i + 1]! + (dy / d) * 7; n++; if (on.some((q) => q.f.paths.some((w) => inside(w, x, y)))) hid++ }
    return hid > n * 0.92
  }
  if (!patch && mat === M.stone && (kind === 'mountain' || kind === 'hill')) { page.bank ??= bankOf(regions.flatMap((q) => (q.back ? [q.f] : []))); for (const p of bodies) for (const q of above(p, page.bank)) edge(page, r, q, 1, q === p) }
  else if (page.furry?.has(f.part ?? -1)) for (const p of bodies) coat(page, r, p)
  else if (!patch) for (const p of bodies) if (!buried(p) && !(beast && mat === M.object && skin(page, r, p, beast))) edge(page, r, p, 1)
  if (r.rosy) return
  if (mat === M.stone && !patch && (kind === 'mountain' || kind === 'hill')) for (const p of bodies) {
    // the crest is whatever part of the outline faces the sky
    const n = p.length >> 1, up: number[] = [], out = area(p) > 0 ? 1 : -1
    for (let i = 0, s = 0; i < n; i++) { const j = (i + 1) % n, dx = (p[j * 2]! - p[i * 2]!) * out; if (dx > 0.2 && p[i * 2 + 1]! < b.y + b.h * 0.86) { up.push(p[i * 2]!, p[i * 2 + 1]!); s++ } }
    // of a whole mountain the ridges are drawn, of a rock only the cracks
    if (b.h > 90 && !under) ink.keep(['spurs', sign([p]), r.face, page.all].join(), () => spurs(ink, skyOf(p), b, { nib: { ...nib(0.42, 1.1), mask: Mask.edge(r.face) }, light, seed, metal: !!hand.metal, within: (x, y) => inside(p, x, y) }))
    else if (up.length > 8) ink.keep(['crags', sign([p]), r.face, hand.angle, page.all].join(), () => crags(ink, new Float32Array(up) as Path, b, { nib: { ...nib(0.42, 1.1), mask: Mask.edge(r.face) }, light, seed, angle: angle0 * RAD, within: (x, y) => inside(p, x, y) }))
  }
  // petals and shells are ribbed from where they grow; what sits in the middle is the seed head
  const petal = kind === 'flower' && mat === M.object && bulge > 0.4, disc = petal && bulge > 0.7 && Math.abs(b.w - b.h) < size * 0.35 && bodies.length === 1
  if (kind === 'flower' && mat === M.object && bulge > 0.4 && !patch) { const o = regions.filter((q) => q.f.object === f.object && q.f.mat === M.object && !q.back), m = boxOf(o.flatMap((q) => q.f.paths)); if (disc) for (const p of bodies) florets(ink, p, box(p), { nib: { ...nib(0.44, 1.3), mask: Mask.inside(part) }, light, seed }); else for (const p of bodies) ribs(ink, p, [m.x + m.w / 2, m.y + m.h / 2], { nib: { ...nib(0.36, 1.05), mask: Mask.inside(part) }, seed }) }
  // tone by the darkness of the thing itself; a door or a window is a hole and takes the shadow of its frame
  const top = Math.max(bright, own), hole = bulge < 0.1 && !patch && (mat === M.wood || mat === M.object) && regions.some((q) => q.k < r.k && q.f.object === f.object && q.f.mat === M.wall && within(b, q.b, 3))
  const dark = (x: number, y: number) => {
    const l = L(x, y), d = 0.86 - l
    // a thing nobody coloured is paper: its own darkness is only the engine's guess
    const guess = mat === M.object || mat === M.cloth || mat === M.stone ? 1 - ease(0.05, 0.4, r.tint) : 0
    return Math.max(d > 0 ? (bulge > 0.5 ? 1.05 : 1.75) * d * (1 - 0.8 * r.tint) * lerp(0.8, 0.45, guess) - 0.08 * guess : 0, top - l > 0.035 ? (0.16 + 2.4 * (top - l - 0.035)) * lerp(1, 0.5, guess) : 0) + (hole ? 0.5 * Math.exp(-(y - b.y) / (6 + b.h * 0.10)) + 0.35 * Math.exp(-(light[0] < 0 ? x - b.x : b.x + b.w - x) / (4 + b.w * 0.09)) : 0)
  }
  const angle = mat === M.stone ? 76 + (unit(seed, 6) - 0.5) * 10 : base, flat = bulge < 0.15 ? 0.3 : 0.05, volume = bulge > 0.1 && !patch ? Math.min(1, 0.45 + bulge * 0.6) : 0
  // toward the light also a dark thing is left to the paper: he hatches the half that lies in the shade, not a colour from edge to edge
  const bare = hole ? 1 : petal || flat > 0.1 ? 0.30 : 0.75, share = (x: number, y: number) => dark(x, y) * lerp(bare, 1.1, ease(0.15, 0.75, lean(x, y)))
  const tone = hand.metal ? (x: number, y: number) => share(x, y) + (petal ? 0.42 : flat > 0.1 ? 0.34 : 0.26) * ease(petal ? 0.3 : 0.25, 1, lean(x, y)) - 0.10 : (x: number, y: number) => share(x, y) + (petal ? 0.26 : flat) * ease(0.35, 1, lean(x, y)) - 0.03
  shadeIn(ink, bodies, !!f.evenOdd, { ...common, angle: angle * RAD, pitch, volume, bend: hand.curved ? hand.bend * bulge : 0, tone, len: 95 }, gaps)
  // metal gets its depth from layers, each a little turned and further into the shade: .12 to .15 below the ground on the horse on blue
  if (hand.metal) { if (size > 26 && !hand.full) for (const [q, [turn, near, from]] of ([[13, 0.86, 0.20], [-20, 0.80, 0.34], [6, 0.74, 0.50]] as const).slice(0, size > 60 ? 3 : 2).entries()) shadeIn(ink, bodies, !!f.evenOdd, { ...common, seed: seed + 11 + q, angle: (angle + turn) * RAD, pitch: pitch * near, volume: volume * 1.2, bend: hand.curved ? hand.bend * bulge * 0.8 : 0, tone: (x, y) => tone(x, y) - from, len: 62 - 8 * q, once: true }, gaps) }
  // only the deepest tenth is crossed, almost square to the first layer
  else if (volume && size > 60) shadeIn(ink, bodies, !!f.evenOdd, { ...common, w: common.w * 0.85, seed: seed + 1, angle: (angle + 11) * RAD, pitch: pitch * 0.92, volume: 2.6, bend: hand.curved ? hand.bend * bulge * 0.8 : 0, tone: () => -2.0, len: 70 }, gaps)
  if (hole && size > 14) shadeIn(ink, bodies, !!f.evenOdd, { ...common, w: common.w * 0.85, seed: seed + 2, angle: (angle - 9) * RAD, pitch: pitch * 0.8, tone: (x, y) => tone(x, y) - 0.38, len: 70 })
}

/** Smoke with the metal point: strands of lead white that rise together, drift apart and roll in at the end; the metal only says where two of them turn. */
function smoke(ink: Ink, p: Path, o: { mask: number; seed: number; metal: Nib }) {
  const n = p.length / 2; let low = 0, far = 0, d = -1
  for (let i = 1; i < n; i++) if (p[i * 2 + 1]! > p[low * 2 + 1]!) low = i
  for (let i = 0; i < n; i++) { const e = Math.hypot(p[i * 2]! - p[low * 2]!, p[i * 2 + 1]! - p[low * 2 + 1]!); if (e > d) { d = e; far = i } }
  // the two sides of the plume, from the chimney to its tip
  const N = 16, steps = [(far - low + n) % n, (low - far + n) % n], side = (w: 0 | 1, t: number): Vec => { const at = t * steps[w]!, i = Math.floor(at), f = at - i, q = (k: number) => (((low + (w ? -k : k)) % n) + n) % n, a = q(i), b = q(Math.min(i + 1, steps[w]!)); return [lerp(p[a * 2]!, p[b * 2]!, f), lerp(p[a * 2 + 1]!, p[b * 2 + 1]!, f)] }
  const mid = Array.from({ length: N + 1 }, (_, i) => { const a = side(0, i / N), b = side(1, i / N); return { x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, w: clamp(Math.hypot(a[0] - b[0], a[1] - b[1]) / 2, d * 0.02, d * 0.13) } })
  for (let i = 1; i <= N; i++) mid[i]!.w = Math.max(mid[i]!.w, mid[i - 1]!.w) // it only widens as it rises
  // the drawn plume ends in a blunt corner: they let go of it a little before
  const tip = N - 3, last = mid[tip]!, prev = mid[tip - 3]!, way = Math.atan2(last.y - prev.y, last.x - prev.x), white = packed([0.97, 0.96, 0.93])
  for (let j = 0; j < 9; j++) {
    const u = (k: number) => unit(o.seed, j, k), v = (j - 4) / 4, stop = j % 3 === 1 ? Math.round(N * lerp(0.5, 0.75, u(1))) : tip, out: number[] = []
    for (let i = Math.round(N * 0.4 * u(2) * Math.abs(v)); i <= stop; i++) { const m = mid[i]!, a = mid[Math.max(0, i - 1)]!, b = mid[Math.min(N, i + 1)]!, l = Math.hypot(b.x - a.x, b.y - a.y) || 1, k = v * m.w * lerp(0.6, 1.5, i / N); out.push(m.x - ((b.y - a.y) / l) * k, m.y + ((b.x - a.x) / l) * k) }
    if (out.length < 6) continue
    if (stop === tip) { const s = v < 0 ? -1 : 1, R = d * lerp(0.07, 0.15, Math.abs(v)), x = out[out.length - 2]!, y = out[out.length - 1]!, a0 = way - (s * Math.PI) / 2, cx = x - Math.cos(a0) * R, cy = y - Math.sin(a0) * R, turn = Math.PI * lerp(1.1, 2.3, u(3)); for (let i = 1; i <= 14; i++) { const a = a0 + s * turn * (i / 14), q = R * (1 - 0.62 * (i / 14)); out.push(cx + Math.cos(a) * q, cy + Math.sin(a) * q) } }
    trace(ink, out, { w: lerp(0.8, 1.5, u(4)), load: lerp(0.55, 1.0, u(5)), color: white, mask: o.mask, seed: hash(o.seed, j) }, [0.2, 0.9, 1, 0.8, 0.1], 5, 0.8)
    if (j === 1 || j === 7) trace(ink, out, { ...o.metal, mask: o.mask, seed: hash(o.seed, j, 1) }, [0.1, 0.7, 0.4, 1, 0.1], 5, 0.8)
  }
}

const LEAFY = new Set<Kind | undefined>(['tree', 'conifer', 'grass', 'hill', 'mountain', 'fence', 'house', 'castle', 'path', 'water', 'bridge'])

/** Where the boughs of a tree set out from: the top of its trunk. */
function foot(scene: Scene, object: number | undefined, b: Box): Vec {
  const o = object === undefined ? undefined : scene.objects[object]
  return o ? [o.box.x + o.box.w / 2, Math.min(o.box.y + o.box.h * 0.72, b.y + b.h + 30)] : [b.x + b.w / 2, b.y + b.h]
}

/** The contour of a region, unless a line of the drawing already runs there. */
function edge({ ink, trod, lined, scene, light, hand, sight }: Page, r: Region, p: Path, weight: number, closed = true) {
  if (p.length < 6) return
  const b = box(p), long = Math.max(b.w, b.h)
  if (long < 6) return
  // the next layer of petals has its own outline, however close it runs to the one below
  const known = (r.f.mat === M.object && scene.objects[r.f.object ?? -1]?.kind === 'flower' ? lined ?? trod : trod).share(p)
  if (known > 0.72) return
  contour(ink, closed ? round(p) : openly(p), closed, {
    seen: closed ? edgeSeen(sight, r, p) ?? undefined : undefined, w: hand.firm * weight * clamp(0.5 + long / 420, 0.42, 1.05), load: hand.load * (known > 0.4 ? 0.7 : 0.95), seed: startOf(p), mask: (inner) => Mask.edge(r.part, inner), out: area(p) > 0 ? 1 : -1, light,
    search: known > 0.4 ? 0 : Math.min(hand.search, long > 190 ? 2 : long > 70 ? 1 : 0), stray: clamp(long * 0.02, 1.8, 9), over: clamp(long * 0.05, 2, 20),
  })
  trod.mark(p, closed)
}

/** The edge of a furry thing without a name: a thin line, lost and found again, and tufts that lie the way the body does. */
function coat(page: Page, r: Region, p: Path) {
  const { ink, light, hand } = page, size = clamp(Math.min(r.b.w, r.b.h) * 0.075, 5, 13), wide = r.b.w > r.b.h * 1.4
  edge(page, r, p, 0.5)
  for (const [i, q] of round(p).entries()) fur(ink, q, { nib: { w: hand.firm * 0.44, load: hand.metal ? 1.3 : 1.2, color: GALL, mask: Mask.edge(r.part), seed: r.seed + i }, seed: hash(r.seed, i, 41), out: area(p) > 0 ? 1 : -1, lie: wide ? [1, 0.45] : [0.35, 1], size, light })
  // inside, long hairs in locks where it turns from the light; the lit side is left to the paper
  const step = size * 1.5, span = Math.min(r.b.w, r.b.h); for (let y = r.b.y + step / 2, j = 0; y < r.b.y + r.b.h; y += step, j++) for (let x = r.b.x + step / 2, i = 0; x < r.b.x + r.b.w; x += step, i++) {
    const u = (n: number) => unit(r.seed, i, j, n, 43), X = x + (u(1) - 0.5) * step, Y = y + (u(2) - 0.5) * step, dark = -((X - r.b.x) / r.b.w - 0.5) * light[0] - ((Y - r.b.y) / r.b.h - 0.5) * light[1]; if (u(3) > ease(-0.05, 0.5, dark + 0.35 * (drift(X / 38 + 9, r.seed) + drift(Y / 38, r.seed + 1) - 1)) || !inside(p, X, Y)) continue
    const a = (wide ? 0.4 : 1.2) + (drift(X / 70, r.seed) + drift(Y / 70, r.seed + 2) - 1) * 1.3, many = span > 60 ? 4 : 2
    for (let m = 0; m < many; m++) { const l = size * (1.5 + 1.1 * unit(r.seed, i, j, m)), o = (m - (many - 1) / 2) * 2.6, k = (unit(r.seed, i, j, m, 2) - 0.5) * size, b = a + 0.22, X0 = X - Math.sin(a) * o + Math.cos(a) * k, Y0 = Y + Math.cos(a) * o + Math.sin(a) * k; trace(ink, [X0, Y0, X0 + Math.cos(a) * l * 0.5, Y0 + Math.sin(a) * l * 0.5, X0 + Math.cos(a) * l * 0.5 + Math.cos(b) * l * 0.5, Y0 + Math.sin(a) * l * 0.5 + Math.sin(b) * l * 0.5], { w: hand.firm * 0.32, load: 0.95, color: GALL, mask: Mask.inside(r.part), seed: hash(r.seed, i, j, m) }, [0.4, 1, 0.15], 4) }
  }
}

/** Pupils, keyholes, a far window: a full pen wound round until it is black. */
function blot(ink: Ink, p: Path, part: number, seed: number) {
  const b = box(p), rx = b.w / 2, ry = b.h / 2, cx = b.x + rx, cy = b.y + ry, run = new Run(), turns = Math.max(1, Math.min(rx, ry) / 1.7), n = Math.ceil(turns * 12)
  for (let i = 0; i <= n; i++) { const t = 1 - i / n, a = (i / 12) * Math.PI * 2 + unit(seed) * 6; run.push(cx + Math.cos(a) * Math.max(0.3, (rx - 1.1) * t), cy + Math.sin(a) * Math.max(0.3, (ry - 1.1) * t)) }
  if (run.x.length > 1) stroke(ink, run, 0, run.L, { w: 1.35, load: 2, color: GALL, mask: Mask.edge(part), seed }, undefined, [1, 2], 2)
}
