/**
 * Analytic mode, about 1910. The thing is taken apart into small tilted cards that overlap, slip and open into the
 * room; a few pieces of its outline, an eye, the neck of a bottle stay whole, and those are what you read it by.
 * Faces and figures are built here piece by piece; everything else is first cut the cubist way and then broken up.
 */
import type { Look, Role } from '../../style.ts'
import type { CleanStroke, Composition, Kind, RGB, Scene, SceneObject } from '../../types.ts'
import { type Poly, band, beside, bounds, between, centre, chance, choose, chorded, clamp, hull, key, length, lerp, scaled, simplify, size } from './geom.ts'
import type { Ladder } from './paintbox.ts'
import { type CubistComposition, type Plane, type StripeOptions, composed } from './sheet.ts'
import { kin, reread, script, skyline } from './reading.ts'
import { stillLife } from './rooms.ts'
import { furniture, skirting } from './herd.ts'
import { Shards, air, scraps, tiles, verge } from './shards.ts'
import { drawnFloor, facet, stacked } from './cuts.ts'
import { type Gaze, Stage, fromLab, hex, mix, seedOf, shade, toLab } from './stage.ts'
import { type Lent, Memory, parted } from './memo.ts'
import { RECIPES } from './cubist.ts'
import { arrangement } from './faces.ts'
import { borrowed } from './borrowed.ts'
import * as p from './plain.ts'
import { topping } from './things.ts'
import * as who from './busts.ts'
import { type Lump, lump, lumpOf, tangled, wires } from './gather.ts'

/** How far a thing sinks into the night, against the wall behind it. */
const MOONLIT = 0.5

/** A stage where every loud paint turns to earth and patterns are left out. What is cut on it is broken up afterwards. */
class Quarry extends Stage {
  override gazes: Gaze[] = []
  override twice = false
  /** sun, moon and stars keep their light at night */
  bright = false
  /** how much of its colour a thing keeps: in 1910 even a sun is only a warmer ochre */
  colour = 1
  private hush(c: RGB): RGB { if (this.colour >= 1) return c; const [L, a, b] = toLab(c); return fromLab([L, a * this.colour, b * this.colour]) }
  override dusk(c: RGB, much = this.night): RGB { return super.dusk(c, this.bright ? 0 : much * MOONLIT) }
  override role(r: Role): RGB { return this.hush(this.look.role(r, this.bright ? 0 : this.night * MOONLIT)) }
  override tint(c: RGB): RGB { return this.hush(super.tint(c)) }
  override c(day: string): RGB { const [L, a, b] = toLab(hex(day)); return this.dusk(fromLab([0.24 + 0.66 * L, 0.13 * a + 0.004, 0.16 * b + 0.026])) }
  override steps(c: RGB): Ladder { return { light: shade(c, 0.12), main: c, dark: shade(c, -0.17), partner: mix(c, this.c('#a89a86'), 0.65) } }
  override get cream() { return this.dusk(hex('#e4d9c3')) }
  override flame(day: string): RGB { const was = this.bright; this.bright = true; const c = this.c(day); this.bright = was; return shade(c, 0.05 * this.night) }
  override stripes() {}
  override dots() {}
  override lozenges() {}
  override checks() {}
  override net() {}
  override leaves() {}
  override paper() {}
}

/** One thing, cut the cubist way on the quarry, broken up and laid on the picture. `whole`: what is only a dark shape before a pale facet may not open into it. */
function shatter(s: Shards, q: Quarry, k: number, cx: number, cy: number, S: number, whole = false, plain = false, warm = false) {
  const want = clamp(S * (plain ? 0.36 : 0.2), 30, plain ? 110 : 78), kept = new Map<Plane, [Plane, Plane]>()
  for (const [i, f] of q.planes.entries()) {
    const A = size(f.p), first = s.planes.length, j = key(k, i)
    if (A < Math.max(520, S * S * 0.016)) s.card(f.p, f.color, { k: j, deep: 0.09, lift: 0.03, dir: 0 })
    else for (const [n, t] of tiles(f.p, want, j, s.tilt).entries()) {
      const m = key(j, n), [x, y] = centre(t), out = clamp(Math.hypot(x - cx, y - cy) / (S * 0.55)), c = f.color, v = chance(m, 1)
      // neighbours differ: a lighter one, a darker one, one of raw ochre, one of cold grey
      const tone = whole ? (v < 0.42 ? shade(c, between(m, 2, 0.02, 0.10)) : v < 0.78 ? shade(c, -between(m, 2, 0.02, 0.10)) : mix(c, s.dusk(hex(v < 0.9 ? '#b08c5a' : '#807d78')), 0.42)) : v < 0.34 ? shade(c, between(m, 2, 0.02, 0.08)) : v < 0.62 ? shade(c, -between(m, 2, 0.02, 0.10)) : v < 0.8 ? mix(c, s.dusk(hex('#c29a62')), 0.45) : warm ? mix(c, s.dusk(hex('#8d6c45')), 0.42) : mix(c, s.dusk(hex('#908d87')), 0.5), slip = !whole && chance(m, 3) < 0.2 + 0.3 * out ? S * between(m, 4, 0.015, 0.05) : 0, a = Math.atan2(y - cy, x - cx)
      s.card(slip ? t.map((e, g) => e + (g & 1 ? Math.sin(a) : Math.cos(a)) * slip) : t, tone, { k: m, deep: between(m, 5, 0.14, 0.27), lift: 0.05, fade: !whole && chance(m, 6) < 0.25 * out ? 0.85 : 0 })
    }
    if (s.planes.length > first) kept.set(f, [s.planes[first]!, s.planes[s.planes.length - 1]!])
  }
  for (const [i, l] of q.lines.entries()) {
    const j = key(k, 900 + i), hi = l.hi ? kept.get(l.hi)?.[1] ?? s.top : s.top, lo = l.lo ? kept.get(l.lo)?.[0] ?? null : null, o: StripeOptions = { ...l, lo, hi, on: undefined, dry: 0.3, alpha: 0.92, taper: Math.max(l.taper, 0.2) }
    // the visitor's own marks stay whole and stand out from the facet they lie on; only outlines may break and sink
    if (q.marks.has(l)) {
      const m = (l.p.length >> 2) << 1, c = l.color ?? s.umber, under = toLab(s.seen(l.p[m]!, l.p[m + 1]!))[0], off = toLab(c)[0] - under
      s.line(l.p, clamp(l.width * 0.8, 3.2, 6.2), Math.abs(off) > 0.2 ? c : shade(c, (under < 0.5 ? 0.24 : -0.24) - off), { ...o, closed: l.closed, key: j, taper: 0.15 })
      continue
    }
    s.sketch(l.p, l.closed, l.width < 3.2 ? clamp(l.width * 1.25, 1.8, 3.6) : clamp(l.width * 0.66, 3.2, 6.2), l.color ?? s.umber, j, o, l.width > 3 ? 0.9 : 0.94)
  }
}

/** A dark thing on dark ground cannot be found: then two pale facets stand open behind it, the larger on the side of the light. */
function lift(s: Shards, q: Quarry, k: number, x: number, y: number, w: number, h: number): boolean {
  let L = 0, A = 0, B = 0
  for (const f of q.planes) { const a = size(f.p); L += toLab(f.color)[0] * a; A += a }
  // what stands round it, not only what lies under its middle
  for (let i = 0; i < 10; i++) { const a = i * 0.628; B += toLab(s.seen(x + Math.cos(a) * w * 0.62, y + Math.sin(a) * h * 0.5))[0] / 10 }
  if (!A || L / A > 0.41 || Math.abs(L / A - B) > 0.2) return false
  const pale = s.dusk(hex('#d6cdb9'), s.night * 0.4), e = -s.lee, lean = s.tilt + between(k, 1, -0.2, 0.2)
  const ochre = s.dusk(hex('#b08c5a'), s.night * 0.4), grey = s.dusk(hex('#a9a79f'), s.night * 0.4)
  for (const [n, q] of [s.quad(x + e * w * 0.36, y - h * 0.10, w * 0.84 + 36, h * 0.8 + 22, lean, k), s.quad(x - e * w * 0.36, y + h * 0.18, w * 0.6 + 28, h * 0.48 + 18, lean + between(k, 2, 0.3, 0.6), key(k, 3))].entries()) {
    const want = Math.sqrt(size(q) / (n ? 2 : 4)), lit = Math.floor(chance(k, 5 + n) * 3)
    for (const [i, t] of tiles(q, want * 0.92, key(k, 6, n), s.tilt).entries()) {
      const j = key(k, 7 + i, n), v = (i + lit) % 4, [cx, cy] = centre(t), a = Math.atan2(cy - y, cx - x), out = between(j, 1, 0, 0.05) * Math.max(w, h)
      s.card(t.map((c, m) => c + (m & 1 ? Math.sin(a) : Math.cos(a)) * out), v === 0 ? pale : v === 1 ? mix(pale, ochre, 0.62) : v === 2 ? mix(pale, grey, 0.7) : mix(s.seen(cx, cy), pale, 0.45), { k: j, deep: between(j, 2, 0.16, 0.28), lift: 0.05, fade: chance(j, 3) < 0.5 ? 0.6 : 0.15, from: [x, y + h * 0.3] })
    }
  }
  return true
}

const OWN: Partial<Record<Kind, who.Build>> = { face: who.face, figure: who.figure }
const QUIET: Partial<Record<Kind, number>> = { sun: 0.5, tree: 0.66, conifer: 0.66, palm: 0.66, apple: 0.7, flower: 0.66, grass: 0.66, rainbow: 0.7, heart: 0.75, car: 0.62, cup: 0.66, boat: 0.75, balloon: 0.7, umbrella: 0.7, butterfly: 0.75, bicycle: 0.75, airplane: 0.68, castle: 0.75 }
const HIGH: Partial<Record<Kind, true>> = { sun: true, moon: true, star: true, cloud: true, bird: true, rainbow: true, rain: true, lightning: true, water: true, path: true, mountain: true, hill: true }

const memory = new Memory<Shards>()
export function analytic(given: Scene, base: Composition, look: Look): CubistComposition {
  const [stands, growing] = parted(given), seed = seedOf(given)
  return composed(memory.ready(given, stands, look, seed, base), () => {
    const s = memory.of(stands, look, seed, base, (lent) => standing(stands, lent, look, seed))
    s.back()
    for (const g of p.together(s, [...s.free, ...growing])) written(s, g)
    return s.seal()
  })
}

/** The whole picture but for the line that is growing. */
function standing(given: Scene, base: Lent, look: Look, seed: number): Shards {
  const { scene } = reread(given), s = new Shards(scene, look, null, seed), q = new Quarry(scene, look, base, seed), word = script(scene), order = stacked(scene.objects).filter((o) => !word.has(o)), floor = drawnFloor(scene), sits = furniture(scene)
  s.tilt = between(key(s.seed, 50), 1, -0.06, 0.06)
  benches.set(s, { q, word: new Set([...word].flatMap((o) => o.strokes.map((i) => scene.strokes[i]!))) })
  s.depth = lerp(between(key(s.seed, 54), 1, -0.03, 0.24), 0.03, s.night)
  // lines and shapes without a name lie on the wall as it is, a few cards deep round its middle: it must not jump when a first ring is finished
  const named = order.filter((o) => o.kind !== 'line' && o.kind !== 'form'), heroes = named.filter((o) => !HIGH[o.kind])
  if (named.length) {
    // where the weight of the drawing lies: big things decide, so a small mark in a corner does not swing the lamps
    let x = 0, y = 0, rx = 0, ry = 0, all = 0
    const boxes = (heroes.length ? heroes : named).map((o) => o.box), heavy = boxes.map((b) => (b.w + 12) * (b.h + 12)), most = heavy.reduce((a, v) => Math.max(a, v), 0), y0 = boxes.reduce((a, b, i) => (heavy[i]! > 0.05 * most ? Math.min(a, b.y) : a), 800)
    boxes.forEach((b, i) => { all += heavy[i]!; x += (b.x + b.w / 2) * heavy[i]!; y += (b.y + b.h / 2) * heavy[i]! }); x /= all; y /= all
    boxes.forEach((b, i) => { rx += (Math.abs(b.x + b.w / 2 - x) + b.w / 2) * heavy[i]!; ry += (Math.abs(b.y + b.h / 2 - y) + b.h / 2) * heavy[i]! })
    s.focus = { x: clamp(x, 150, 850), y: clamp(y, 130, 670), rx: clamp((rx / all) * 1.1, 90, 380), ry: clamp((ry / all) * 1.1, 90, 330) }
    s.crowd = all ** 2 / heavy.reduce((a, v) => a + v * v, 0)
    // a portrait is lit round the head, not round the whole canvas
    if (scene.mood === 'portrait') s.focus = { ...s.focus, y: clamp(y0 + (s.focus.rx) * 1.35, 200, 520), rx: s.focus.rx * 0.95, ry: clamp(s.focus.rx * 1.35, 120, 330) }
  }
  for (const o of named) {
    if (HIGH[o.kind] && heroes.length && !(o.kind === 'bird' && o.parts.legs)) continue
    const b = o.box, thin = o.kind === 'figure' ? 0.62 : 1
    s.things.push([b.x + b.w / 2, b.y + b.h / 2, Math.max(24, (b.w / 2) * thin), Math.max(24, b.h / 2), !!o.outline && size(o.outline) > b.w * b.h * 0.45])
  }
  // with a board full of ticks only the biggest things shape the air round them
  if (s.things.length > 40) s.things = s.things.sort((a, z) => z[2] * z[3] - a[2] * a[3]).slice(0, 40)
  if (scene.mood === 'empty') s.things.push([500, 430, 330, 250, false])
  // a horizon and nothing else: then it is the subject
  const line = order.length ? null : skyline(scene), middle = key(s.seed, 56)
  if (line) s.things.push([(line[0]! + line[line.length - 2]!) / 2, line[1]!, (line[line.length - 2]! - line[0]!) / 2.4, 46, false])
  else if (!s.things.length && scene.mood === 'abstract') s.things.push([500 + between(middle, 1, -70, 70), 410 + between(middle, 2, -40, 40), between(middle, 3, 200, 270), between(middle, 4, 150, 210), false])
  air(s)
  for (const m of p.masses(s, scene)) for (const [i, t] of tiles(m.p, 90, m.k, s.tilt).entries()) s.card(t, m.c, { k: key(m.k, i), deep: 0.12 })
  if (sits.length) planks(s, sits, skirting(sits, floor))
  else if (scene.mood === 'still') tabletop(s, floor ?? clamp(Math.min(scene.horizon, s.focus.y + s.focus.ry - 60), 330, 600))
  if (scene.mood === 'empty') { stillLife(q); shatter(s, q, key(s.seed, 55), 500, 430, 520) }
  // a shape somebody drew in one line and left empty: a scrap of light with that line on it, as it was under the pen
  const lone = (o: SceneObject) => { const q = o.kind === 'form' && o.strokes.length === 1 && !o.tint && !o.parts.frame && !kin(scene, o) ? scene.strokes[o.strokes[0]!]! : null; return q?.thin && q.neutral ? q : null }, last = order.findLastIndex((o) => o.kind !== 'line' && !lone(o))
  s.moonlit = MOONLIT
  for (const [i, o] of order.entries()) {
    const single = lone(o)
    const all = lumpOf(o) ?? (single ? lump([single]) : null)
    if (all) { raise(s, q, all, s.keyOf(o), o.tint); for (const n of o.strokes) s.taken.add(scene.strokes[n]!); continue }
    if (single) { if (i < last) { const from = s.planes.length; written(s, [single]); s.spared.push([from, s.planes.length, 0.2, 0]) } continue }
    const k = s.keyOf(o), own = OWN[o.kind], b = o.box, S = Math.max(b.w, b.h)
    const from = s.planes.length
    if (own) { own(s, o, k); s.spared.push([from, s.planes.length, 0.15, 0]); continue }
    if (o.kind === 'line' || o.kind === 'mass') continue
    q.planes = []; q.lines = []; q.bright = o.kind === 'moon' || o.kind === 'star' || o.kind === 'sun'; q.colour = QUIET[o.kind] ?? 1
    ;(RECIPES[o.kind] ?? borrowed)(q, o, k)
    const dark = !HIGH[o.kind] && S > 60 && lift(s, q, key(k, 70), b.x + b.w / 2, b.y + b.h / 2, b.w, b.h), body = s.planes.length
    // what has no name can only be known by its outline: that stays, and the cards in it are few
    const plain = o.kind === 'form'
    shatter(s, q, k, b.x + b.w / 2, b.y + b.h / 2, S, dark || plain, plain)
    if (plain && o.outline && S > 40) s.sketch(simplify(o.outline, 1.4, true), true, clamp(S * 0.018, 2.8, 5.4), s.umber, key(k, 71), {}, 0.86)
    // the star on a fir is a light, not a bough: it is laid once more in its own ochre
    if (o.kind === 'conifer') { q.planes = []; q.lines = []; q.bright = true; q.colour = 1; topping(q, o, k, b.h); shatter(s, q, key(k, 72), b.x + b.w / 2, b.y, S * 0.2, true) }
    who.eyes(s, q.gazes, clamp(S * 0.011, 1.6, 4.4), o.kind === 'cat')
    s.spared.push([body, s.planes.length, HIGH[o.kind] ? 0.8 : 0.4, HIGH[o.kind] || s.night > 0.5 ? 0 : dark ? 0.44 : 0.58])
    q.gazes = []
  }
  s.free = scene.strokes.filter((l) => l.thin && l.tool !== 'eraser' && l.role !== 'horizon' && !q.taken.has(l) && !s.taken.has(l) && (l.object < 0 || scene.objects[l.object]!.kind === 'line' || word.has(scene.objects[l.object]!)))
  s.moonlit = 1
  s.sink()
  for (const o of order.slice(last + 1)) { const q = lone(o); if (q && !s.taken.has(q)) written(s, [q]) }
  s.rest()
  return s
}

const EARTH = ['#b3976c', '#b08d5e', '#bb9f76', '#a98b66']
/**
 * A thing nobody named. It is built like the ones that have a name: its limbs are narrow boards, its body is cut and broken
 * into cards of the colours round it, dark on the side of the shade, and here and there it opens into the wall. Of the
 * visitor's lines a few pieces stay, now heavy, now thin; what they drew on it stays whole, or nobody would know it.
 */
function raise(s: Shards, q: Quarry, l: Lump, k: number, tint: RGB | null) {
  const { S, box: b } = l, from = s.planes.length, c = tint ? q.tint(tint) : q.dusk(hex(choose(k, 1, EARTH))), ochre = q.dusk(hex('#a5794a')), grey = q.dusk(hex('#8f8c85')), tone = (z: CleanStroke, j: number) => (z.neutral ? [shade(c, -0.12), mix(c, grey, 0.6), shade(c, 0.07), mix(c, ochre, 0.5)][j % 4]! : q.tint(z.color))
  q.planes = []; q.lines = []; q.gazes = []; q.bright = false; q.colour = 0.8
  for (const [i, z] of l.limbs.entries()) p.board(q, z.line, z.w * (i === l.flat ? 1.8 : 1.15), tone(z.q, i), z.k, 0)
  const sticks = q.planes; q.planes = []
  for (const [i, raw] of l.body.entries()) facet(q, S > 90 ? chorded(raw, key(k, 20, i), 0.35, 0.02) : raw, i ? tone(l.rim[0]!, 1) : c, { k: key(k, 30, i), w: 0, third: S > 60 })
  for (const [i, z] of l.parts.entries()) facet(q, simplify(z.p, S * 0.01, true), tone(z.q, i), { k: z.k, w: 0, third: false, slip: 0 })
  const bulk = q.planes; q.planes = [...sticks, ...bulk]; q.lines = []
  const dark = S > 60 && lift(s, q, key(k, 70), b.cx, b.cy, b.w, b.h), body = s.planes.length
  // (a limb is a plane for every straight piece of it, and along the side of the shade a darker one)
  for (const [i, z] of l.limbs.entries()) { const w = z.w * (i === l.flat ? 1.8 : 1.15), base = tone(z.q, i); for (const [n, t] of straights(z.line, w).entries()) { const a = Math.atan2(t[3]! - t[1]!, t[2]! - t[0]!), j = key(z.k, 9, n), c = shade(base, between(j, 2, -0.04, 0.05)); s.card(band(t, w), c, { k: j, deep: 0.16, lift: 0.05, dir: a }); s.card(band(beside(t, (Math.cos(a) > 0 ? 1 : -1) * w * 0.27), w * 0.46), shade(c, -0.13), { k: key(j, 1), deep: 0.12, lift: 0, dir: a }) } }
  q.planes = bulk
  shatter(s, q, k, b.cx, b.cy, S, dark || S < 90, false, !tint)
  s.spared.push([from, body, 0.6, 0], [body, s.planes.length, 0.4, s.night > 0.5 ? 0 : dark ? 0.46 : 0.59])
  // the edge, in pieces that swell and stop
  const w = clamp(S * 0.0105, 2.2, 5)
  for (const z of l.rim) { const j = s.known(z); if (Math.max(z.box.w, z.box.h) < S * 0.05) s.line(Array.from(z.pts), w, null, { key: j, closed: z.closed }); else s.sketch(simplify(z.pts, 1.4, z.closed), z.closed, w, z.neutral ? s.umber : mix(s.tint(z.color), s.umber, 0.45), j, {}, 0.74) }
  for (const z of l.limbs) { const n = z.line.length, a = band(z.line, z.w * 0.98), e = s.lee > 0 ? a.slice(0, n) : a.slice(n); if (chance(z.k, 5) < 0.75) s.sketch(e, false, w * 0.7, s.umber, key(z.k, 6), {}, 0.85) }
  for (const z of l.marks) {
    const x = z.box.x + z.box.w / 2, y = z.box.y + z.box.h / 2, j = s.known(z), light = toLab(s.seen(x, y))[0], ink = z.neutral ? (light < 0.4 ? s.dusk(hex('#cdbb98'), s.night * 0.5) : s.umber) : mix(s.tint(z.color), s.umber, 0.3)
    if (p.dotted(z, S)) s.line([x - 1, y, x + 1, y], clamp(S * 0.03, 6, 14), ink, { key: j, taper: 0, swell: 0, dry: 0.08 }); else s.line(simplify(z.pts, 1.2), clamp(w * between(j, 1, 1.05, 1.6), 3, 7), ink, { key: j, closed: z.closed, swell: 0.5, taper: 0.35, dry: 0.2, alpha: 0.92 })
  }
}

/** The straight pieces of a line, each a little longer than it was, so that they overlap at the corners; a long one is broken once. */
function straights(line: Poly, w: number): Poly[] {
  const p = simplify(line, w * 0.45), out: Poly[] = []
  for (let i = 0; i + 3 < p.length; i += 2) {
    const x0 = p[i]!, y0 = p[i + 1]!, x1 = p[i + 2]!, y1 = p[i + 3]!, L = Math.hypot(x1 - x0, y1 - y0) || 1, e = i ? (w * 0.3) / L : 0, f = i + 5 < p.length ? (w * 0.3) / L : 0, n = L > 170 ? 2 : 1
    for (let m = 0; m < n; m++) { const a = m / n - (m ? 0.02 : e), z = (m + 1) / n + (m < n - 1 ? 0.02 : f); out.push([lerp(x0, x1, a), lerp(y0, y1, a), lerp(x0, x1, z), lerp(y0, y1, z)]) }
  }
  return out
}
/** Where the loose lines of a picture are built, and which of them are writing. */
const benches = new WeakMap<Shards, { q: Quarry; word: Set<CleanStroke> }>()
/** Letters and loose lines. What lies together gets a pale sheet behind it, like a scrap of newspaper, and stands on it in firm umber. */
function written(s: Shards, list: CleanStroke[]) {
  // (on a board without a name whatever is no writing and no tangle is built, also while it is still growing)
  // (writing stays writing, and so does the letter that is just being added to it)
  const bench = benches.get(s), bare = bench && s.scene.imagination > 0.15 && !list.some((q) => bench.word.has(q) || (bench.word.size > 0 && q.object < 0)) && !s.papered(list.flatMap((q) => simplify(q.pts, 5))) && !tangled(list), named = s.scene.mood !== 'abstract', build = () => { const got = lump(list), all = named ? (got && got.full > 0.36 ? got : null) : got ?? wires(list); if (all) raise(s, bench!.q, all, s.known(list[0]!), all.tint); return !!all }
  if (bare && !named && build()) return
  const k = key(s.known(list[0]!), 7), all: Poly = list.flatMap((q) => simplify(q.pts, 5)), b = bounds(all), S = Math.max(b.w, b.h)
  // (a line that holds nothing together gets a whole sheet of its own, or it would sink into the dark)
  const round = hull(all), lean = Math.min(b.w, b.h) < S * 0.35 || size(round) < S * S * 0.16, m = clamp(S * 0.2, 46, 84), at = (u: number, v: number, i: number): [number, number] => [b.cx + u * (b.w / 2 + m * between(k, 30 + i, 0.8, 1.25)) - v * s.tilt * b.h, b.cy + v * (b.h / 2 + m * between(k, 40 + i, 0.75, 1.15)) + u * s.tilt * b.w]
  const cut = s.papered(all) || list.some((q) => s.letters.has(q) || bench?.word.has(q)) ? null : arrangement(s.scene, list, k, 1.3)
  if (cut) {
    // the pieces a scribble cuts out of the wall: pale against umber, all the way through, each broken once more
    verge(s, cut.sheet, k); s.papers.push(cut.sheet)
    const tints = cut.lines.map((q) => (q.neutral ? null : s.tint(q.color)))
    for (const f of cut.faces) {
      const j = key(k, f.k), mine = f.by.slice(0, 2).map((i) => tints[i]).find((c) => c), v = chance(j, 1), base = s.dusk(hex(f.odd ? (v < 0.4 ? '#5b4a37' : v < 0.7 ? '#8a6b45' : '#55524d') : named ? (v < 0.4 ? '#e2d8c5' : v < 0.75 ? '#cdb793' : '#b9b2a5') : v < 0.4 ? '#cfc0a2' : v < 0.75 ? '#b99f76' : '#a8a194'), s.night * 0.5), c = f.odd && mine ? mix(base, mine, 0.38) : base
      for (const [t, m] of size(f.p) > 9000 ? scraps(f.p, clamp(S * 0.24, 70, 150), j, s.tilt) : [[f.p, j] as [Poly, number]]) { const u = chance(m, 2); s.card(t, u < 0.3 ? shade(c, 0.05) : u < 0.6 ? shade(c, -0.05) : c, { k: m, deep: between(m, 3, 0.12, 0.26), lift: 0.04, fade: f.rim > 0.35 && chance(m, 4) < 0.4 ? 0.7 : 0 }) }
    }
    for (const [i, q] of cut.on.entries()) if (length(q) > 12) s.line(q, 2.6, s.umber, { key: key(k, 300 + i), taper: 0.6, dry: 0.4, alpha: 0.8 })
    for (const q of list) s.line(simplify(q.pts, 1.4), cut.lines.includes(q) ? cut.w * 0.85 : cut.w * 0.6, q.neutral ? null : mix(s.tint(q.color), s.umber, 0.35), { closed: q.closed, key: s.known(q), swell: 0.45, taper: 0.2, dry: 0.14 })
    return
  }
  const sheet = s.papered(all) ? false : lean ? s.scene.mood === 'abstract' && S < (bench?.word.has(list[0]!) ? 960 : 640) && !s.scene.objects.some((o) => o.kind !== 'line' && o.kind !== 'mass' && !list.some((q) => s.scene.objects[q.object] === o) && o.box.x < b.x1 + 9 && o.box.x + o.box.w > b.x0 - 9 && o.box.y < b.y1 + 9 && o.box.y + o.box.h > b.y0 - 9) : S > 26 && b.w * b.h < 330000
  if (sheet && bare && named && build()) return
  if (sheet) {
    const skin = lean ? [...at(-1, -1, 0), ...at(1, -1, 1), ...at(1, 1, 2), ...at(-1, 1, 3)] : scaled(round, b.cx, b.cy, 1 + 26 / Math.max(b.w, 30), 1 + 26 / Math.max(b.h, 30))
    verge(s, skin, k); s.papers.push(skin)
    for (const [t, j] of scraps(skin, (S < 150 ? 58 : 122) * (lean ? 1 : 0.72), key(k, 1), s.tilt)) {
      const v = chance(j, 1), [x, y] = centre(t), out = clamp(Math.hypot((x - b.cx) / b.w, (y - b.cy) / b.h) * 2)
      s.card(t, s.dusk(hex(v < (lean ? 0.5 : 0.4) ? '#e2d8c5' : v < 0.66 ? '#cdb793' : v < 0.86 ? '#b9b2a5' : v < 0.95 ? '#b08c5a' : '#8f8a80'), s.night * 0.5), { k: j, deep: between(j, 2, 0.12, 0.26), lift: 0.03, fade: chance(j, 3) < 0.5 * out ? 0.6 : 0 })
    }
  }
  for (const q of list) {
    const own = Math.max(q.box.w, q.box.h), m = (q.pts.length >> 2) << 1, dim = !sheet && toLab(s.seen(q.pts[m]!, q.pts[m + 1]!))[0] < 0.45, own_ = q.neutral ? null : s.tint(q.color), c = dim ? (own_ ? shade(own_, 0.18) : s.dusk(hex('#c2ab84'), s.night * 0.4)) : own_, w = clamp(Math.min(S * 0.055, q.size * 1.7), 3.4, 13), j = s.known(q)
    if (own < 12) { const x = q.box.x + q.box.w / 2, y = q.box.y + q.box.h / 2; s.line([x, y, x + s.lee * 17, y + 14], 6, s.umber, { key: j, taper: 0.5, swell: 0, dry: 0.4, alpha: 0.5 }); s.line([x - 1, y, x + 1, y + 1], Math.max(13, w * 1.2), c ?? s.umber, { taper: 0, swell: 0, dry: 0.1 }); continue }
    s.line(Array.from(q.pts), w, c ? shade(c, -0.10) : s.umber, { from: q.raw.length === q.pts.length ? q.raw : undefined, closed: q.closed, key: j, swell: 0.35, taper: 0.1, dry: 0.12 })
  }
}

/** The floor under a chair: long cards running to the front, each broken once, and a wedge of shadow leaning away from the light. */
function planks(s: Shards, list: SceneObject[], y: number) {
  const k = key(s.seed, 57), { x, rx } = s.focus, wide = clamp(rx * 1.7 + 130, 300, 560), low = Math.min(800, Math.max(...list.map((o) => o.box.y + o.box.h)) + between(k, 1, 50, 96)), lean = between(k, 2, -9, 9), n = 6, up = (u: number) => x + (u - 0.5) * wide * 1.7, down = (u: number) => x + (u - 0.5) * wide * 2.25
  for (let i = 0; i < n; i++) {
    const j = key(k, 10, i), a = i / n, b = (i + 1) / n, m = lerp(y, low, between(j, 1, 0.35, 0.7)), t = (m - y) / (low - y), l = lerp(up(a), down(a), t), r = lerp(up(b), down(b), t), v = chance(j, 2), c = v < 0.35 ? '#9a8a70' : v < 0.7 ? '#b3a68d' : '#7c705e'
    s.card([up(a) - 5, y + lean, up(b) + 5, y - lean, r + 5, m + 9, l - 5, m - 7], s.dusk(hex(c)), { k: j, deep: 0.2, lift: 0.05, fade: chance(j, 3) < 0.3 ? 0.7 : 0 })
    s.card([l - 6, m - 6, r + 6, m + 8, down(b) + 4, low + between(j, 4, -16, 12), down(a) - 4, low + between(j, 5, -16, 12)], s.dusk(hex(v < 0.5 ? '#81755f' : '#a3957c')), { k: key(j, 6), deep: 0.2, lift: 0.05, fade: 0.55 })
  }
  s.trace([up(0) - 20, y + lean, up(1) + 20, y - lean], 3.4, key(k, 20), 0.85)
  for (const o of list) {
    const b = o.box, j = key(s.keyOf(o), 91), e = s.lee, foot = b.y + b.h, S = Math.max(b.w, b.h), x0 = e > 0 ? b.x + b.w * 0.08 : b.x + b.w * 0.92
    s.card(hull([x0, foot + 2, b.x + b.w * (e > 0 ? 1 : 0), foot + 6, x0 + e * (b.w * 0.8 + S * 0.6), foot - S * 0.05, x0 + e * (b.w * 0.6 + S * 0.45), Math.max(y + 8, foot - S * 0.17), x0 + e * b.w * 0.3, Math.max(y + 6, foot - b.w * 0.3)]), s.dusk(hex('#3a312a')), { k: j, deep: 0.1, lift: 0.04, fade: 0.55 })
  }
}

/** A table, tipped up toward us: a few warm cards, a dark edge under them. It keeps bottles and apples from floating. Under a guitar it is a grey one, or wood would lie on wood. */
function tabletop(s: Shards, y: number) {
  const wood = s.scene.objects.filter((o) => o.kind === 'guitar'), foot = Math.max(0, ...s.scene.objects.filter((o) => o.kind !== 'line').map((o) => o.box.y + o.box.h)), tones = wood.length ? ['#8b8479', '#a59d8e', '#6d665c', '#7d7a74'] : ['#b8986a', '#c9b088', '#94785a', '#a29c90']
  const k = key(s.seed, 54), { x, rx } = s.focus, wide = clamp(rx * 1.35 + 110, 280, 470), l = x - wide * between(k, 1, 0.9, 1.1), r = x + wide * between(k, 2, 0.9, 1.1), low = Math.min(792, Math.max(y + between(k, 3, 170, 230), foot + 38)), lean = between(k, 4, -16, 16), top: Poly = [l + 46, y + lean, r - 30, y - lean, r + 20, low - 20, x + wide * 0.3, low, l - 16, low - 26]
  s.card([l - 10, low - 40, r + 14, low - 34, r - 14, low + 46, l + 18, low + 40], s.dusk(hex('#4d443c')), { k: key(k, 5), deep: 0.1, lift: 0.08, fade: 0.7, from: [x, low - 60] })
  for (const [i, t] of tiles(top, 120, key(k, 6), s.tilt).entries()) { const j = key(k, 7, i), v = chance(j, 1); s.card(t, s.dusk(hex(tones[v < 0.45 ? 0 : v < 0.7 ? 1 : v < 0.88 ? 2 : 3]!)), { k: j, deep: 0.2, lift: 0.06, fade: chance(j, 2) < 0.3 ? 0.7 : 0 }) }
  // where it lies flat, its shadow is on the side turned from the light
  for (const o of wood) if (o.box.w > o.box.h * 1.6) { const b = o.box, S = Math.max(b.w, b.h), e = s.lee; s.card(hull([b.x + S * 0.04, b.y + b.h * 0.5, b.x + b.w * 0.5, b.y + b.h + S * 0.07, b.x + b.w * (e > 0 ? 1.06 : 0.9), b.y + b.h + S * 0.05, b.x + b.w * (e > 0 ? 1.1 : 0.96), b.y + b.h * 0.45, b.x + b.w * 0.5 + e * S * 0.06, b.y + b.h * 0.3]), s.dusk(hex('#38302a')), { k: key(s.keyOf(o), 93), deep: 0.1, lift: 0.05, fade: 0.4 }) }
  s.trace([l + 46, y + lean, r - 30, y - lean, r + 20, low - 20], 3.6, key(k, 8), 0.8); s.bar(l + 40, low + 6, l + 34, 830, 3.4, key(k, 9)); s.bar(r - 34, low + 2, r - 26, 830, 3, key(k, 10))
}
