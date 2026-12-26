/**
 * Composition: from "what they probably drew" to "what a painter would put there".
 *
 * Every kind of object has a builder that keeps the visitor's own outline, place, size and colour,
 * and adds what a trained hand would add: volume, light, a door in the house, shoulders under a head.
 * Styles receive the result and may rework it. Pure functions of (scene, look): no GL, no randomness
 * beyond seeded streams, so the same drawing always gives the same painting.
 *
 * The picture is laid in from the back, as on an easel:
 *   sky or wall | sun, moon, falling rain, clouds | far hills | mountains | fields, sea or table | roads, lightning |
 *   shadows | lakes, and what they mirror | everything that stands, by its feet | birds, drops close to us
 *
 * Each of these takes its chance from its own place on the board, never from a shared counter: drawing one more tree
 * cannot move a hill.
 *
 * Stroke roles read here: horizon; sky and ground (broad paint, it colours ours); in a sea, a low wide arc with the role
 * '', ground or island, or a hill something stands on, is an island. A builder that fails is replaced by plain lines and
 * reported once; with globalThis.__STRICT__ set, as in tests, the error comes through.
 */
import { lightness, mix, rng, shade } from './color.ts'
import type { Look, Role } from './style.ts'
import { BUILDERS } from './objects/index.ts'
import { leafy, lying, reeds, ripe, road, tuft, waterShape } from './objects/land.ts'
import { area, blob, clamp, cloudOver, cloudPaint, cumulus, ease, heap, inside, lens, lerp, noise, reversed, ribbon, span, under, wound } from './objects/sky.ts'
export { under }
import { box, circle, curve, ellipse, loop, path, resample } from './shapes.ts'
import { BOARD_H, BOARD_W, Material, type Box, type CleanStroke, type Composition, type Fill, type Kind, type Line, type Path, type RGB, type Scene, type SceneObject } from './types.ts'

/** Habits of a painter that change how a view is laid in. A look may carry them beside its colours. */
export interface Habits {
  /** where open water is deepest in colour: along the horizon (the default) or at our feet */
  deepWater?: 'far' | 'near'
}

/** Where land, sea or table begins. */
export interface Ground {
  /** its height on the board, taken all together */
  y: number
  /** its far edge from left to right, running off both sides of the board */
  edge: Path
  /** that edge at x */
  at(x: number): number
  /** the horizon as the visitor drew it, if they did */
  drawn: CleanStroke | null
}

/** An island as it was drawn: its back from left to right, and the crayon if it had a colour. */
export interface Isle { line: Path; tint: RGB | null; object: number }

const outdoors = (s: Scene) => s.mood === 'landscape' || s.mood === 'seascape'
const seedOf = (...n: number[]) => n.reduce((h, v) => { h = Math.imul(h ^ Math.round(v), 0x5bd1e995); return h ^ (h >>> 15) }, 0x2f1b) >>> 0

/** What an object builder gets to work with. */
export class Easel {
  readonly fills: Fill[] = []
  readonly over: Fill[] = []
  readonly lines: Line[] = []
  /** shadows that lie on the ground, and those that lie on the visitor's own paint */
  readonly shades: Fill[] = []
  readonly shadesOver: Fill[] = []
  readonly scene: Scene
  readonly look: Look
  /** Chance that belongs to the thing being painted: it depends on where that thing was begun and on nothing else. */
  readonly rnd: () => number = () => this.stream()
  readonly ground: Ground
  /** 0 fair weather .. 1 a storm was drawn */
  readonly storm: number
  /** a number for this board, settled by where the first stroke began */
  readonly place: number
  /** open water: deep, plain and light, tinted by whatever blue the visitor used for it */
  readonly wet: { deep: RGB; plain: RGB; light: RGB; near: boolean }
  /** the colour the visitor gave the land, by painting it or by the crayon they drew the horizon with */
  readonly own: RGB | null
  /** what exactly grows at a place, once the fields are laid out */
  crop: ((x: number, y: number) => RGB) | null = null
  /** false while the backdrop is laid in: its own shadows go straight down */
  settled = false
  /** true while painting something that stands on top of the visitor's own paint */
  raised = false
  /** loose strokes that some builder has made part of its own thing */
  readonly taken = new Set<number>()
  /** islands that were drawn in the sea */
  isles: Isle[] = []
  /** strokes at the end that belong to nothing: as a rule the one under the pen */
  readonly late: readonly CleanStroke[]
  /** what was asked about them, and the answer (see `compose`) */
  readonly asked: [question: (late: readonly CleanStroke[]) => unknown, answer: unknown][] = []
  private stream: () => number
  private root = 0
  private parts = 0
  private readonly paints = new Map<Role, RGB>()
  private readonly air: { high: RGB; mid: RGB; low: RGB }

  constructor(scene: Scene, look: Look) {
    this.scene = scene
    this.look = look
    this.late = scene.strokes.slice(settledOf(scene))
    const first = scene.from ?? scene.strokes[0]?.raw
    this.place = first ? seedOf(scene.seed, first[0]!, first[1]!) : scene.seed
    this.stream = rng(scene.seed + 1)
    this.storm = Math.max(0, ...scene.objects.map((o) => (o.kind === 'lightning' ? 0.95 : o.kind === 'rain' ? 0.6 : 0)))
    this.ground = lie(scene, this.place)
    // a low sun warms the bottom of the sky, a storm takes the light out of the top
    const sun = scene.lights.find((l) => l.kind === 'sun'), H = Math.max(this.ground.y, 60), low = sun && outdoors(scene) ? ease(0.6, 0.05, (H - sun.y) / H) * (1 - scene.night) : 0, st = this.storm
    // a sky or a field the visitor painted gives its colour to ours, from the top one down
    const daubs = (r: string, dye: (c: RGB) => RGB) => scene.strokes.filter((s) => s.role === r && !s.thin && s.tool !== 'eraser').sort((a, b) => a.box.y - b.box.y).map((s) => dye(s.color))
    const above = daubs('sky', look.tint), below = daubs('ground', (c) => this.tinted(c)), top = above[0], last = above[above.length - 1]
    const high = mix(top ? mix(top, this.role('skyHigh'), 0.14) : this.role('skyHigh'), this.role('shadow'), 0.42 * st), pale0 = last ? mix(last, this.role('skyLow'), above.length > 1 ? 0.2 : 0.52) : this.role('skyLow'), pale = mix(mix(pale0, mix(this.role('sunGlow'), this.role('sun'), 0.35), 0.62 * low), this.role('cloudShade'), 0.25 * st)
    this.air = { high, mid: mix(high, pale, 0.52 + 0.1 * low), low: pale }
    this.own = below.length ? below[below.length - 1]! : this.ground.drawn && !this.ground.drawn.neutral ? this.tinted(this.ground.drawn.color) : null
    const shore = scene.mood === 'seascape' ? this.ground.drawn : null, sea = scene.mood === 'seascape' ? scene.objects.find((o) => o.kind === 'water' && o.tint)?.tint : null, own = sea ? this.tinted(sea) : shore && !shore.neutral ? this.tinted(shore.color) : null
    const plain = own ? mix(own, this.role('water'), 0.25) : this.role('water')
    this.wet = { plain, deep: own ? mix(shade(own, -0.13), this.role('waterDeep'), 0.45) : this.role('waterDeep'), light: mix(this.role('waterLight'), plain, 0.18), near: (look as Look & Habits).deepWater === 'near' }
  }

  /** Start the stream of chance for one thing. */
  begin(o: SceneObject) {
    const s = this.scene.strokes[Math.min(...o.strokes)]?.raw
    this.root = s ? seedOf(this.scene.seed, s[0]!, s[1]!, o.kind.length * 31 + o.kind.charCodeAt(0)) : this.place
    this.stream = rng(this.root)
  }

  /** Chance for one part of the thing being painted, so that a part which comes or goes leaves the others as they are. */
  fork(k: number): () => number { return rng((this.root + k * 7919) >>> 0) }

  /** A colour for a thing nobody coloured. */
  role(r: Role): RGB {
    let c = this.paints.get(r)
    if (!c) this.paints.set(r, (c = this.look.role(r, this.scene.night)))
    return c
  }

  /**
   * Colour for a part of an object: the visitor's own crayon if they used one for the strokes
   * playing `part` (or for the object as a whole), otherwise the artist's default for `r`.
   */
  color(o: SceneObject, r: Role, part?: string): RGB {
    const dyed = (c: RGB) => (GROWN.has(o.kind) ? this.tinted(c) : this.look.tint(c))
    if (part) {
      const s = o.strokes.map((i) => this.scene.strokes[i]!).find((s) => s.role === part && !s.neutral)
      if (s) return dyed(s.color)
      // only the main body inherits the object's overall tint
      return this.role(r)
    }
    return o.tint ? dyed(o.tint) : this.role(r)
  }

  /** The visitor's own colour as this artist mixes it. By night it sinks with everything else, but keeps its hue. */
  tinted(c: RGB): RGB {
    const t = this.look.tint(c), n = this.scene.night
    return n > 0 ? mix(shade(t, -0.27 * n * lightness(t), 1 - 0.1 * n), this.role('shadow'), 0.12 * n) : t
  }

  /** What is behind things at that height on the board: sky outdoors, wall indoors. */
  behind(y: number): RGB {
    if (!outdoors(this.scene)) return mix(this.role('wallpaper'), this.role('wallpaperAlt'), 0.4)
    const t = y / Math.max(this.ground.y, 1), { high, mid, low } = this.air
    return t < 0.55 ? mix(high, mid, clamp(t / 0.55)) : mix(mid, low, clamp((t - 0.55) / 0.45))
  }

  /** The colour distance fades into. */
  get haze(): RGB { return mix(this.air.low, this.role('hillFar'), 0.32) }

  /** Open water from the horizon (0) to our feet (1). */
  sea(t: number): RGB {
    const { deep, plain, light, near } = this.wet, k = 0.42
    const far = near ? mix(light, this.haze, 0.3) : mix(deep, this.haze, 0.16), here = near ? mix(deep, plain, 0.12) : mix(deep, plain, 0.35)
    return t < k ? mix(far, plain, clamp(t / k)) : mix(plain, here, clamp((t - k) / (1 - k)))
  }

  /** The land, sea or table at that height on the board. */
  land(y: number): RGB {
    const { ground, scene } = this, d = (y - ground.y) / Math.max(1, BOARD_H - ground.y)
    if (scene.mood === 'still') return this.role('table')
    if (scene.mood === 'seascape') return this.sea(d)
    if (!outdoors(scene)) return this.behind(y)
    const own = this.own, t = clamp(d / 0.62)
    return own ? mix(shade(own, 0.05), shade(own, -0.03), t) : mix(this.role('groundFar'), this.role('ground'), t)
  }

  /** The colour of the ground right where something stands. */
  soil(x: number, y: number): RGB { return this.crop && y > this.ground.y ? this.crop(x, y) : this.scene.mood === 'seascape' ? this.role('sand') : this.land(y) }

  /** 0 at our feet .. 1 on the horizon */
  depth(y: number): number { return outdoors(this.scene) ? clamp(1 - (y - this.ground.y) / Math.max(1, (BOARD_H - this.ground.y) * 0.55)) : 0 }

  /** The same colour through that much air: paler, bluer, calmer. */
  far(c: RGB, d: number): RGB { const t = 0.62 * d * ease(0, 0.5, this.scene.imagination); return t > 0.01 ? mix(c, this.haze, t) : c }

  /** 1 where there is room for something of our own, 0 where the visitor has drawn. */
  free(x0: number, y0: number, x1: number, y1: number, soft = 46): number {
    let gap = Infinity
    const near = (far: number, b: Box) => Math.min(far, Math.max(b.x - x1, x0 - b.x - b.w, b.y - y1, y0 - b.y - b.h)), { objects, strokes } = this.scene
    for (const o of objects) if (!WIDE.has(o.kind)) gap = near(gap, o.box)
    for (let k = strokes.length - this.late.length - 1; k >= 0; k--) { const s = strokes[k]!; if (s.object < 0 && s.role !== 'horizon' && s.tool !== 'eraser') gap = near(gap, s.box) }
    return this.ask((late) => ease(-soft * 0.35, soft, late.reduce((far, s) => (s.tool === 'eraser' ? far : near(far, s.box)), gap)))
  }

  /**
   * Whatever depends on strokes that belong to nothing has to be asked through here, or the picture stays as it was while
   * one is being drawn. An answer that can never hold again is a new object.
   */
  ask<T>(question: (late: readonly CleanStroke[]) => T): T {
    const answer = question(this.late)
    this.asked.push([question, answer])
    return answer
  }

  /** A fresh number for regions that should swell as one volume. */
  part(): number { return ++this.parts }

  fill(f: Omit<Fill, 'type'>, onTop = false) { (onTop || this.raised ? this.over : this.fills).push({ type: 'fill', ...f }) }

  /**
   * A shadow lying on whatever is there. All of them go down together, after the backdrop and before the first
   * thing that stands, so the shadow of a near thing never covers the feet of something behind it.
   */
  readonly shade = (f: Omit<Fill, 'type'> & { type?: 'fill' }) => { (this.raised ? this.shadesOver : this.settled ? this.shades : this.fills).push({ ...f, type: 'fill' }) }

  line(l: Omit<Line, 'role'> & { role?: Line['role'] }) { this.lines.push({ role: 'contour', ...l }) }

  /** Outline a region in the artist's contour colour. */
  outline(p: Path, width: number, c: RGB, object = -1, closed = true) {
    this.line({ pts: closed ? loop(p) : p, width, color: this.look.contour(c, this.scene.night), closed, object })
  }

  /** The visitor's own strokes, cleaned up, as painted contour lines. */
  trace(o: SceneObject, index: number, c: RGB, only?: (s: CleanStroke) => boolean, width?: number) {
    for (const i of o.strokes) {
      const s = this.scene.strokes[i]!
      if (!s.thin || (only && !only(s))) continue
      this.line({ pts: s.pts, from: s.raw, press: s.press, width: width ?? Math.max(5, s.size), color: s.neutral ? this.look.contour(c, this.scene.night) : shade(this.look.tint(s.color), -0.12), closed: s.closed, object: index })
    }
  }

  /** From the foot of something `tall` units high to where its shadow ends on the ground. */
  falls(x: number, y: number, tall: number): [number, number] {
    const { scene, ground } = this, sun = outdoors(scene) ? scene.lights.find((l) => (l.kind === 'sun' || l.kind === 'moon') && l.y < y - 10) : undefined
    if (!sun) return [-scene.key[0] * tall * 0.8, tall * 0.07]
    // a light seen in the picture stands behind things, so their shadows come toward us, longer as it sinks
    const high = clamp((ground.y - sun.y) / Math.max(60, ground.y)), long = tall * lerp(0.98, 0.45, high), side = clamp((x - sun.x) / 420, -1, 1)
    return [long * side * 0.92, long * (0.36 - 0.24 * Math.abs(side)) * lerp(1, 0.45, this.depth(y))]
  }

  /** Shade where a thing stands: close and dark at its foot, wider and paler as it falls away from the light; `taper` 1 ends in a point. */
  castShadow(cx: number, y: number, w: number, h = w * 0.14, tall = w * 0.75, taper = 0) {
    const { scene } = this
    if (scene.mood === 'abstract' || scene.mood === 'empty' || scene.mood === 'portrait') return
    const g = this.soil(cx, y), [dx, dy] = this.falls(cx, y, tall), flat = h * (outdoors(scene) ? 1.05 - 0.4 * this.depth(y) : 1), dark = mix(shade(g, -0.085), this.role('shadow'), 0.36 * (1 - 0.4 * this.storm))
    // an ellipse at the foot drawn out to another one at the tip
    const lay = (rx: number, ry: number, k: number, c: RGB, c2: RGB) => {
      const pts: number[] = []
      for (let i = 0; i < 18; i++) { const a = (i / 18) * Math.PI * 2, u = Math.cos(a), v = Math.sin(a), out = (u / rx) * dx + (v / ry) * dy > 0; pts.push(cx + u * rx * (out ? lerp(0.86, 0.1, taper) : 1) + (out ? dx * k : 0), y + 1 + v * ry * (out ? 1 - 0.8 * taper : 1) + (out ? dy * k : 0)) }
      this.shade({ paths: [wound(curve(pts, true, 2))], color: c, color2: c2, grad: [cx, y, cx + dx * k + Math.sign(dx || 1) * rx, y + dy * k], mat: Material.shadow, detail: 0.4, flow: { mode: 'angle', at: [Math.atan2(dy, dx || 1)], force: 0.5 } })
    }
    if (w > 60) lay(w * 0.5, flat * 0.85, 1, mix(g, dark, 0.55), mix(g, dark, 0.4))
    lay(w * 0.46, flat * 0.55, w > 60 ? 0.62 : 0.85, dark, mix(g, dark, 0.8))
  }
}

/** Things too large or too thin to be in the way of anything. */
const WIDE = new Set<Kind>(['mountain', 'hill', 'rainbow', 'rain', 'mass'])

/* ------------------------------------------------------------------ the lie of the land */

const STANDING = new Set<Kind>(['house', 'castle', 'fence', 'tree', 'conifer', 'palm', 'flower', 'mushroom', 'figure', 'cat', 'dog', 'snowman', 'car', 'bicycle', 'candle', 'umbrella', 'vase', 'cup', 'guitar', 'apple',
  'rabbit', 'horse', 'bear', 'elephant', 'cow', 'snail', 'chair', 'table', 'tent', 'campfire', 'cake'])

/** What grows, flows or lies in the open, and so darkens with the evening. */
const GROWN = new Set<Kind>(['cloud', 'rain', 'mountain', 'hill', 'water', 'tree', 'conifer', 'palm', 'flower', 'grass', 'mushroom', 'apple', 'path'])

/** What hangs in the air is seen, whole or for the greater part: nobody draws a cloud or a sun to have it buried. */
const HANGING: Partial<Record<Kind, number>> = { sun: 1, moon: 1, star: 1, cloud: 1, bird: 1, balloon: 1, airplane: 1, lightning: 0.9, rain: 0.6 }

/** A bird drawn with its feet on the land stands there. Higher up it sits on a bough, or it flies. */
const landed = (o: SceneObject, horizon: number) => o.kind === 'bird' && (o.parts.legs?.length ?? 0) > 3 && o.box.y + o.box.h >= horizon - 10

/** How far down the land gives way to what hangs above it: a strip of it always stays. */
const LOWEST = 736

/** Whether it stands on a hill or a mountain that was drawn, which needs no other rise under it. */
function carried(scene: Scene, o: SceneObject): boolean {
  const x = o.box.x + o.box.w / 2, foot = o.box.y + o.box.h + Math.max(30, o.box.h * 0.3)
  return scene.objects.some((h) => (h.kind === 'hill' || h.kind === 'mountain') && x > h.box.x && x < h.box.x + h.box.w && h.strokes.some((k) => {
    const { pts: p, box: b } = scene.strokes[k]!
    if (b.y >= foot || x < b.x || x > b.x + b.w) return false
    for (let i = 2; i < p.length; i += 2) { const a = p[i - 2]!, b = p[i]!; if (a <= x !== b <= x && lerp(p[i - 1]!, p[i + 1]!, (x - a) / (b - a)) < foot) return true }
    return false
  }))
}

function lie(scene: Scene, place: number): Ground {
  const drawn = scene.strokes.find((s) => s.role === 'horizon') ?? null, sea = scene.mood === 'seascape', im = scene.imagination
  let y = scene.horizon, edge: Path
  if (drawn) {
    edge = extend(drawn.pts)
    // the line of a sea or of a table is level, however it was drawn
    if (sea || scene.mood === 'still') { const k = 0.92 * ease(0, 0.5, im), m = drawn.box.y + drawn.box.h / 2; edge = edge.map((v, i) => (i % 2 ? lerp(v, m, k) : v)) as Path }
  } else {
    // mountains and rainbows stand on the horizon, so their feet say where it is
    if (outdoors(scene)) for (const o of scene.objects) if (o.kind === 'mountain' || o.kind === 'hill' || (o.kind === 'rainbow' && o.box.y + o.box.h > y - 40)) y = Math.max(y, Math.min(o.box.y + o.box.h, 690))
    // what was drawn low in the sky pushes the land down, as far as the things standing on it allow
    if (outdoors(scene)) {
      const feet = Math.min(LOWEST, ...scene.objects.map((o) => (STANDING.has(o.kind) || landed(o, scene.horizon) ? o.box.y + o.box.h - 24 : o.kind === 'water' || o.kind === 'path' || o.kind === 'boat' ? o.box.y + (o.kind === 'boat' ? o.box.h * 0.8 : -8) : LOWEST)))
      for (const o of scene.objects) if (HANGING[o.kind] && !landed(o, scene.horizon)) y = Math.max(y, Math.min(o.box.y + o.box.h * HANGING[o.kind]! + 16 + (o.kind === 'cloud' ? o.box.h * 0.11 : 0), feet))
    }
    // and roads and water lie on the land, so the land begins no lower than where they do
    if (scene.mood === 'landscape' && !scene.objects.some((o) => o.kind === 'mountain' || o.kind === 'hill')) for (const o of scene.objects) if (o.kind === 'water' || o.kind === 'path') y = Math.min(y, Math.max(o.box.y - (o.box.h > o.box.w * 0.25 ? 2 : 26), 250))
    const n = noise(place + 3), wave = scene.mood === 'landscape' ? 13 : 0, p: number[] = []
    for (let x = -30; x <= BOARD_W + 30; x += 53) p.push(x, y + wave * (n(x / 230) - 0.5) + wave * 0.35 * (n(x / 71 + 9) - 0.5))
    edge = curve(p, false, 2)
  }
  if (sea) {
    // a boat rides in the water: if it was drawn on the line, the line is the swell it floats on and the horizon lies behind it
    let lift = 0
    for (const o of scene.objects) if (o.kind === 'boat') { const h = o.parts.hull, top = h ? h[1]! + h[3]! * 0.3 : o.box.y + o.box.h * 0.84; lift = Math.max(lift, y + 6 - top) }
    // and an island has water behind it
    for (const o of scene.objects) if (STANDING.has(o.kind)) lift = Math.max(lift, Math.min(110, y + 10 - o.box.y - o.box.h))
    lift = clamp(lift, 0, Math.min(170, y - 80))
    if (lift > 0) { y -= lift; edge = edge.map((v, i) => (i % 2 ? v - lift : v)) as Path }
  }
  const table = new Float32Array(52).fill(NaN)
  for (let i = 0; i < edge.length - 2; i += 2) {
    const x0 = edge[i]!, y0 = edge[i + 1]!, x1 = edge[i + 2]!, y1 = edge[i + 3]!
    for (let k = Math.max(0, Math.ceil(x0 / 20)); k * 20 <= x1 && k < 52; k++) { const v = x1 > x0 ? lerp(y0, y1, (k * 20 - x0) / (x1 - x0)) : y0; if (!(table[k]! <= v)) table[k] = v }
  }
  for (let k = 0; k < 52; k++) if (Number.isNaN(table[k]!)) table[k] = k ? table[k - 1]! : y
  if (drawn) y = clamp(y, 40, 790)
  return { y, edge, drawn, at: (x) => { const t = clamp(x / 20, 0, 50.99), i = Math.floor(t); return lerp(table[i]!, table[i + 1]!, t - i) } }
}

/** Rolling line across the whole board, left to right. */
export function ridge(e: Easel, y: number, amp: number, bumps: number): number[] {
  const out: number[] = [], phase = e.rnd() * 9
  for (let i = 0; i <= 12; i++) {
    const x = (i / 12) * (BOARD_W + 80) - 40
    out.push(x, y - amp * (0.5 + 0.5 * Math.sin((i / 12) * bumps * Math.PI + phase)) * (0.6 + 0.4 * Math.sin(i * 1.7 + phase * 3)))
  }
  return out
}


/** Run a drawn line out to both edges of the board. */
export function extend(p: Path): Path {
  const n = p.length
  const flip = p[0]! > p[n - 2]!
  const pts: number[] = []
  for (let i = 0; i < n; i += 2) { const k = flip ? n - 2 - i : i; pts.push(p[k]!, p[k + 1]!) }
  const slope = (a: number, b: number) => { const dx = pts[b * 2]! - pts[a * 2]!; return dx ? Math.max(-0.35, Math.min(0.35, (pts[b * 2 + 1]! - pts[a * 2 + 1]!) / dx)) : 0 }
  const m = n / 2, k = Math.min(6, m - 1)
  if (pts[0]! > -20) pts.unshift(-20, pts[1]! - slope(0, k) * (pts[0]! + 20) * 0.5)
  const e = pts.length / 2
  if (pts[pts.length - 2]! < BOARD_W + 20) pts.push(BOARD_W + 20, pts[pts.length - 1]! + slope(e - 1 - k, e - 1) * (BOARD_W + 20 - pts[pts.length - 2]!) * 0.5)
  return path(pts)
}

/* ------------------------------------------------------------------ behind everything: sky, wall, paper */

/** Air in two breaths, thin high cloud, a bank or two of heaped cloud where the sky is empty, stars at night. */
function skies(e: Easel) {
  const { scene, ground } = e, im = scene.imagination, H = Math.max(ground.y, 60), part = e.part(), m = H * 0.55, r = rng(e.place + 11)
  e.fill({ paths: [], color: e.behind(0), color2: e.behind(m), grad: [0, 0, 0, m], mat: Material.sky, detail: 0.12, part })
  e.fill({ paths: [path([-10, m, BOARD_W + 10, m, BOARD_W + 10, BOARD_H + 10, -10, BOARD_H + 10])], color: e.behind(m), color2: e.behind(H), grad: [0, m, 0, H], mat: Material.sky, detail: 0.12, part })
  const drawn = scene.objects.some((o) => o.kind === 'cloud'), t = ease(0.25, 0.85, im), dim = scene.night
  const [lit, dark] = cloudPaint(e, null, e.storm)
  const streak = [0.2, 0.52, 0.86].map((u, k) => lens(BOARD_W * (u + 0.1 * (r() - 0.5)), H * (0.7 + 0.075 * k + 0.05 * (r() - 0.5)), (300 + 200 * r()) * t, clamp(H * 0.026, 4, 13), 2))
  if (t > 0.04 && H > 130) e.fill({ paths: streak, color: mix(e.behind(H * 0.78), lit, 0.42 * t * (1 - 0.5 * dim)), mat: Material.cloud, detail: 0.2, flow: { mode: 'angle', at: [0], force: 0.5 } })
  if (dim > 0.3 && im > 0.3) {
    const s: Path[] = [], some = scene.objects.some((o) => o.kind === 'star')
    for (let k = 0; k < 22; k++) { const x = 20 + r() * 960, y = H * (0.04 + 0.66 * r() ** 1.3), q = (some ? 1.7 : 2.2) + (some ? 1.4 : 3) * r() ** 3; if (scene.lights.every((l) => Math.hypot(l.x - x, l.y - y) > l.r * 2.2 + 16)) s.push(circle(x, y, q * ease(0.3, 0.8, im), 8)) }
    if (s.length) e.fill({ paths: s, color: mix(e.role('star'), e.behind(H * 0.3), 0.25), mat: Material.light, glow: 0.7, detail: 1 })
  }
  // the weight of cloud sits away from where the land opens; what kind of day it is belongs to the board
  const g = focus(e), away = g.x > 500 ? -1 : 1, room = clamp((H - 150) / 260), day = Math.floor(noise(e.place + 12)(1) * 4)
  const kinds: [number, number, number, number][][] = [
    [[230, 0.42, 420, 0.3], [-330, 0.63, 250, 0.17], [60, 0.79, 190, 0.1]], // one great cloud and two that follow it
    [[330, 0.9, 520, 0.26], [-60, 0.94, 380, 0.15], [-390, 0.88, 300, 0.12]], // a wall of them far off, a clear sky above
    [[-250, 0.3, 300, 0.17], [140, 0.46, 270, 0.17], [370, 0.64, 230, 0.13], [-120, 0.7, 180, 0.09]], // fair weather, in a row toward the horizon
    [[290, 0.5, 560, 0.21], [-280, 0.84, 340, 0.13]], // a long low bank
  ]
  if (!drawn) kinds[day]!.forEach(([dx, v, w0, h0], k) => {
    const x = 500 + away * dx + 90 * (r() - 0.5), w = w0 * (0.85 + 0.35 * r()), h = clamp(H * h0, 14, 130) * (0.85 + 0.3 * r()), base = H * (v + 0.05 * (r() - 0.5)), shape = rng(e.place + 40 + k)
    const free = e.free(x - w * 0.5, base - h, x + w * 0.5, base, 60), s = t * room * free, air = clamp((v - 0.35) / 0.6)
    if (s < 0.12) return
    const c0 = mix(e.behind(base - h), lit, 0.82 - 0.42 * dim - 0.34 * air), c1 = mix(e.behind(base), dark, 0.62 - 0.34 * air)
    cumulus(e, heap(x, base, w * (0.5 + 0.5 * s), h * s, shape), mix(e.behind(base - h * 0.5), c0, s), mix(e.behind(base), c1, s), 0.8 - 0.25 * air)
  })
}

/** Where the picture opens and the eye goes: a house the visitor drew, else one of the two golden sections. */
function focus(e: Easel): Focus {
  const { scene, ground } = e, home = scene.objects.find((o) => o.kind === 'house' || o.kind === 'castle')
  if (home) { const d = home.parts.door, x = d ? d[0]! + d[2]! / 2 : home.box.x + home.box.w / 2, y = home.box.y + home.box.h; if (y > ground.at(x) - 30) return { x, y: y - 1, door: true } }
  const u = noise(e.place + 1)(0.5), x = (u < 0.5 ? 340 : 660) + 80 * (noise(e.place + 2)(0.5) - 0.5)
  return { x, y: ground.at(clamp(x, 0, 1000)) + 2, door: false }
}

/** A skyline of low land: broad swells, smaller ones riding on them, sinking toward the opening. */
function swell(e: Easel, salt: number, y: number, amp: number, wide: number, rough: number, give: (x: number) => number): number[] {
  const a = noise(e.place + salt), b = noise(e.place + salt + 57), out: number[] = []
  for (let k = 0; k <= 38; k++) { const x = k * 29 - 50, v = a(x / wide + 20) * (1 - rough) + b(x / (wide * 0.29) + 20) * rough; out.push(x, y - amp * (0.12 + 1.05 * v) * give(x)) }
  return out
}

/** Far hills in overlapping planes, each paler than the one before it, palest at the foot where the next one meets it. */
function distance(e: Easel) {
  const { scene, ground } = e, im = scene.imagination, H = ground.y, g = focus(e), { crags } = country(e), land = 0.62 + 0.75 * noise(e.place + 5)(0.5), A = clamp(H * 0.24, 26, 118) * land
  // make room for what was drawn: mountains keep their skyline, a low sun its place between the hills
  const peaks = scene.objects.filter((o) => o.kind === 'mountain' || o.kind === 'hill'), low = scene.lights.filter((l) => l.kind !== 'star' && l.y + l.r > H - A * 2.2)
  const give = (x: number) => {
    let k = 0.34 + 0.66 * ease(0, 330, Math.abs(x - g.x))
    for (const o of peaks) k *= 1 - 0.66 * ease(110, -30, Math.max(o.box.x - x, x - o.box.x - o.box.w))
    for (const l of low) k *= 1 - 0.72 * Math.exp(-(((x - l.x) / (l.r * 2 + 40)) ** 2))
    return k
  }
  const far = e.role('hillFar'), near = e.role('hill'), haze = e.haze, t1 = ease(0.2, 0.7, im), t2 = ease(0.32, 0.82, im)
  if (scene.mood === 'seascape') {
    // a headland on the side away from the light, and a fainter one beyond it
    if (t1 < 0.03) return
    const s = scene.lights[0] ? (scene.lights[0].x > 500 ? -1 : 1) : g.x > 500 ? -1 : 1, r1 = 420 * land, r2 = 240 * land
    const cape = (salt: number, reach: number, amp: number) => { const a = noise(e.place + salt), out: number[] = []; for (let k = 0; k <= 24; k++) { const u = k / 24, x = 500 + s * (540 - reach * u); out.push(x, H + 3 - amp * (1 - u ** 1.7) * (0.55 + 0.75 * a(u * 5 + 3))) } return s > 0 ? reversed(path(out)) : path(out) }
    e.fill({ paths: [under(cape(71, r1, A * 0.62 * t1), H + 4)], color: mix(far, haze, 0.55), color2: mix(far, haze, 0.8), grad: [0, H - A * 0.6, 0, H], mat: Material.stone, detail: 0.35, flow: { mode: 'angle', at: [-0.1], force: 0.5 } })
    const f = e.free(s > 0 ? 1000 - r2 : 0, H - 60, s > 0 ? 1000 : r2, H + 2, 70) * t2
    if (f > 0.05) e.fill({ paths: [under(cape(73, r2, A * 0.95 * f), H + 5)], color: mix(near, haze, 0.28), color2: mix(near, haze, 0.55), grad: [0, H - A, 0, H + 4], mat: Material.stone, bulge: 0.15, detail: 0.4, flow: { mode: 'angle', at: [s * 0.5], force: 0.5 } })
    return
  }
  // a sun that was drawn is never half behind a hill of ours
  const clear = (pts: number[]) => { for (const l of low) if (l.y + l.r < H) for (let k = 0; k < pts.length; k += 2) pts[k + 1] = lerp(pts[k + 1]!, Math.max(pts[k + 1]!, l.y + l.r * 1.12), ease(l.r * 4.2 + 40, l.r * 1.5, Math.abs(pts[k]! - l.x))); return pts }
  const plane = (pts: number[], c: RGB, foot: RGB, a: number, base: number, more: Partial<Fill> = {}) => e.fill({ paths: [under(path(clear(pts)), base)], color: c, color2: foot, grad: [0, base - a * 1.05 - 24, 0, base - 12], mat: Material.stone, detail: 0.32, flow: { mode: 'angle', at: [-0.08], force: 0.5 }, ...more })
  // on some boards a jagged range stands behind the hills, pale as a cloud; it comes in from one side and runs out before the other
  if (crags && t2 > 0.03 && !peaks.length) {
    const left = noise(e.place + 66)(1) < 0.5, u = (x: number) => (left ? x : 1000 - x)
    const top = swell(e, 64, H + 4, A * 1.85 * t2, 210, 0.5, (x) => (0.45 + 0.55 * give(x)) * ease(800, 430, u(x))), kept: number[] = []
    for (let k = 0; k < top.length; k += 2) if (u(top[k]!) < 815) kept.push(top[k]!, top[k + 1]!)
    plane(kept, mix(far, haze, 0.62), mix(far, haze, 0.93), A * 1.75, H + 22)
  }
  if (t1 > 0.03) plane(swell(e, 60, H + 6, A * t1, 330, 0.3, give), mix(far, haze, 0.42), mix(far, haze, 0.86), A, H + 24)
  if (t2 > 0.03) plane(swell(e, 61, H + 8, A * 0.66 * t2, 260, 0.26, (x) => give(1000 - x) * 0.4 + give(x) * 0.6), mix(far, near, 0.42), mix(mix(far, near, 0.3), haze, 0.62), A * 0.66, H + 26, { mat: Material.foliage })
}

/* ------------------------------------------------------------------ land */

/** The far edge of a field, as a height for every x. */
type Seam = (x: number) => number
interface Focus { x: number; y: number; door: boolean }

/** Four kinds of country, by what the near fields are: where their edges run (depth, lean, bend), and what else belongs there. */
const COUNTRY = {
  plough: { seams: [[0.075, 0.075, 0.06], [0.2, -0.17, 0.07], [0.44, 0.26, 0.1]], road: 0.85, wide: 165 },
  harvest: { seams: [[0.06, -0.05, 0.05], [0.15, 0.13, 0.06], [0.31, -0.12, 0.12]], road: 0.45, wide: 135 },
  meadow: { seams: [[0.085, -0.07, 0.05], [0.23, 0.2, 0.1], [0.5, -0.17, 0.16]], road: 0.9, wide: 96 },
  strips: { seams: [[0.05, 0.05, 0.04], [0.135, -0.09, 0.05], [0.255, 0.14, 0.06], [0.47, -0.24, 0.09]], road: 0.35, wide: 140 },
} as const
type Crop = keyof typeof COUNTRY

/** Which country this board shows, and with what in it. Settled by the board alone: nothing drawn later can change it. */
function country(e: Easel) {
  const n = noise(e.place + 201), crop = (Object.keys(COUNTRY) as Crop[])[Math.floor(n(1) * 4)]!
  return { crop, ...COUNTRY[crop], dir: n(2) < 0.5 ? 1 : -1, way: n(3) < COUNTRY[crop].road, poplars: n(5) < 0.55, stand: n(8) < 0.7, village: n(6) < 0.45 ? 2 : n(6) < 0.75 ? 1 : 0, crags: n(7) < 0.3 ? 1 : 0 }
}

function fields(e: Easel) {
  const { scene, ground } = e, im = scene.imagination, H = ground.y, room = BOARD_H - H, g = focus(e), drawn = ground.drawn, haze = e.haze, land = country(e), { dir } = land
  const own = e.own, wheat = scene.objects.find(ripe)?.tint ?? null, grass = own ? mix(own, e.role('grass'), 0.3) : e.role('grass'), gold = wheat ? mix(e.tinted(wheat), e.role('ground'), 0.4) : own ? shade(own, 0.07, 0.92) : e.role('ground'), pale = e.land(H), dust = e.role('path')
  const st = 1 - 0.3 * e.storm
  /* the near side of the distance: woods and meadows just behind the edge, carrying whatever stands above it */
  const lifted = scene.objects.filter((o) => STANDING.has(o.kind) && o.box.y + o.box.h < ground.at(o.box.x + o.box.w / 2) - 3 && o.box.y + o.box.h > 60 && !carried(scene, o))
  const t0 = ease(0.1, 0.6, im), rise = clamp(H * 0.05, 6, 24) * t0
  const knoll = (x: number) => { let up = 0; for (const o of lifted) { const cx = o.box.x + o.box.w / 2, h = ground.at(cx) - (o.box.y + o.box.h) + 4, d = Math.abs(x - cx), flat = o.box.w * 0.55; up = Math.max(up, h * (1 - ease(flat, flat + 90 + h * 2.6, d))) } return up }
  if (t0 > 0.03 || lifted.length) {
    const mid = noise(e.place + 62), back: number[] = []
    for (let k = 0; k <= 60; k++) { const x = k * 17.6 - 28; back.push(x, Math.min(ground.at(x) + 2, ground.at(x) + 5 - rise * (0.5 + 1.1 * mid(x / 190 + 4))) - knoll(x)) }
    const c = mix(mix(e.role('hill'), grass, 0.4), haze, 0.18)
    e.fill({ paths: [under(path(back), H + 60)], color: lifted.length ? mix(c, pale, 0.45) : c, color2: mix(pale, haze, 0.2), grad: [0, H - rise * 1.6 - Math.max(0, ...lifted.map((o) => ground.at(o.box.x) - o.box.y - o.box.h)), 0, H + 14], mat: Material.field, bulge: lifted.length ? 0.15 : 0, detail: 0.35, flow: { mode: 'contour', force: 0.4 } })
  }
  if (im > 0.3) woods(e, g, haze, land)
  /* the ground itself */
  e.fill({ paths: [under(ground.edge, BOARD_H + 20)], color: mix(pale, haze, 0.12 * t0), color2: e.land(BOARD_H), grad: [0, H, 0, H + room * 0.62], mat: Material.field, detail: 0.3 })
  // fields lean one way, then the other: the eye goes back in a zigzag
  const big = ease(60, 200, room), seams = land.seams.map(([t, lean, bend], k): Seam => { const w = noise(e.place + 81 + k); return (x) => { const u = x / 1000 - 0.5; return Math.max(ground.at(clamp(x, 0, 1000)) + 3, H + room * (t + dir * lean * u + bend * (w(u * 2.6 + 7) - 0.5))) } })
  const corn = mix(gold, dust, 0.3), lush = mix(grass, e.role('foliageLight'), 0.22), sown = mix(grass, e.role('hill'), 0.25), fallow = mix(gold, e.role('trunk'), 0.14)
  const sorts: Record<Crop, [RGB, RGB][]> = { plough: [[corn, gold], [sown, grass], [mix(gold, pale, 0.22), mix(gold, grass, 0.22)]], harvest: [[sown, grass], [mix(gold, grass, 0.4), mix(gold, grass, 0.55)], [mix(gold, dust, 0.42), mix(gold, dust, 0.2)]], meadow: [[corn, mix(gold, dust, 0.15)], [mix(sown, gold, 0.3), sown], [lush, grass]], strips: [[sown, grass], [corn, gold], [lush, sown], [mix(fallow, pale, 0.2), fallow]] }, crops = wheat ? land.seams.map((_, k): [RGB, RGB] => (k === 1 ? [mix(gold, grass, 0.45), mix(gold, grass, 0.3)] : [mix(gold, dust, 0.2), shade(gold, -0.02)])) : sorts[land.crop]
  const laid: { f: Seam; a: RGB; b: RGB; y0: number; y1: number }[] = []
  seams.forEach((f, k) => {
    const a = ease(0.13 + 0.1 * k, 0.5 + 0.1 * k, im) * big, t = land.seams[k]![0], y0 = H + room * (t - 0.03), y1 = H + room * Math.min(1, (land.seams[k + 1]?.[0] ?? 0.86) + 0.1), air = 0.26 * (1 - clamp(t / 0.42)), [c, d] = crops[k]!
    if (a < 0.03) return
    const p: number[] = []
    for (let q = 0; q <= 26; q++) { const x = q * 41 - 30; p.push(x, f(x)) }
    const one = { f, a: mix(e.land(y0), mix(c, haze, air), a * st), b: mix(e.land(y1), mix(d, haze, air * 0.45), a * st), y0, y1 }
    laid.push(one)
    e.fill({ paths: [under(curve(p, false, 2), BOARD_H + 20)], color: one.a, color2: one.b, grad: [0, y0, 0, y1], mat: Material.field, detail: 0.32 })
  })
  e.crop = (x, y) => { let c = e.land(y); for (const l of laid) if (y > l.f(x)) c = mix(l.a, l.b, clamp((y - l.y0) / (l.y1 - l.y0))); return c }
  if (big > 0.1 && seams.length) {
    const near = seams[seams.length - 1]!
    hedges(e, seams[0]!, seams[seams.length - 2]!, big)
    if (land.crop === 'meadow' && !wheat) bloom(e, near, grass, big)
    else furrows(e, g, near, land.crop === 'harvest' ? mix(gold, dust, 0.3) : gold, big * (land.crop === 'harvest' ? 0.55 : 1), dir)
    if (land.crop === 'harvest' && !wheat) ricks(e, g, near, gold, big)
    if (land.stand) stand(e, g, seams[1]!, big)
    if (land.way) way(e, g, big, land)
    foreground(e, grass, dir, big)
  }
  if (drawn?.thin) e.line({ pts: ground.edge, width: Math.max(3, drawn.size * lerp(0.8, 0.55, ease(0.2, 0.8, im))), color: own ? shade(own, -0.14) : e.look.contour(mix(pale, e.role('foliageDark'), 0.4), scene.night), alpha: lerp(1, 0.5, ease(0.2, 0.8, im)), object: -1 })
}

/** A clump of trees or bushes: a lumpy top over a level foot. With it, the tops of its lumps where light falls. */
function thicket(x0: number, x1: number, foot: (x: number) => number, h: number, rnd: () => number, side: number): { all: Path; lit: Path[] } {
  const w = x1 - x0, n = Math.max(2, Math.round(w / (h * 0.95))), lumps = Array.from({ length: n }, (_, k) => { const t = (k + 0.5) / n; return { x: x0 + w * (t + (0.4 * (rnd() - 0.5)) / n), r: (w / n) * (0.66 + 0.34 * rnd()), h: h * (0.56 + 0.44 * rnd()) * (0.34 + 0.66 * Math.sin(Math.PI * t) ** 0.55) } }), out: number[] = [], m = Math.min(44, n * 7)
  for (let k = 0; k <= m; k++) {
    const x = lerp(x0 - h * 0.12, x1 + h * 0.12, k / m)
    let up = 0
    for (const l of lumps) { const d = (x - l.x) / l.r; if (Math.abs(d) < 1) up = Math.max(up, l.h * (1 - d * d) ** 0.45) }
    out.push(x, foot(x) - up)
  }
  for (let k = 5; k >= 0; k--) { const x = lerp(x0, x1, k / 5); out.push(x, foot(x) + 2) }
  return { all: wound(path(out)), lit: lumps.filter((l) => l.h > h * 0.5).map((l) => { const x = l.x + side * l.r * 0.3; return ellipse(x, foot(x) - l.h * 0.7, l.r * 0.46, l.h * 0.17, -side * 0.25, 10) }) }
}

/** Trees along the edge of the land, and beside the opening a few roofs, no bigger than a fingernail. */
function woods(e: Easel, g: Focus, haze: RGB, land: ReturnType<typeof country>) {
  const { scene, ground } = e, im = scene.imagination, r = rng(e.place + 90), t = ease(0.3, 0.8, im), s = clamp(ground.y / 480, 0.35, 1.1) * clamp((BOARD_H - ground.y) / 200, 0.45, 1), dark = mix(mix(e.role('foliageDark'), e.role('hill'), 0.45), haze, 0.3), side = scene.key[0] > 0 ? 1 : -1
  const at = (x: number) => ground.at(clamp(x, 0, 1000)) + 3, free = (x: number, w: number) => e.free(x - w / 2, at(x) - 37 * s, x + w / 2, at(x) + 1, 34) * t
  const crowns: Path[] = [], lit: Path[] = [], away = g.x > 500 ? -1 : 1
  for (const [d, w0, h] of [[215, 190, 30], [-170, 120, 23], [430, 170, 25], [-330, 80, 20]] as const) {
    const x = g.x + away * d + 70 * (r() - 0.5), w = w0 * (0.65 + 0.7 * r()), f = free(x, w), one = rng(e.place + 300 + d)
    if (f < 0.12) continue
    const c = thicket(x - w / 2, x + w / 2, at, h * s * f, one, side)
    crowns.push(c.all); lit.push(...c.lit)
  }
  // poplars: the one upright in all this lying land
  const px = g.x + away * 74, pf = land.poplars ? free(px, 90) : 0
  for (let q = 0; q < 4; q++) { const h = (40 + 26 * r()) * s * pf, x = px + (q - 1.5) * 17 * s + 5 * r(); if (h < 8) continue; const y = at(x); crowns.push(path([x - h * 0.02, y, x - h * 0.1, y - h * 0.2, x - h * 0.125, y - h * 0.55, x - h * 0.05, y - h * 0.88, x, y - h, x + h * 0.06, y - h * 0.86, x + h * 0.125, y - h * 0.52, x + h * 0.1, y - h * 0.18, x + h * 0.02, y])) }
  const built = scene.objects.some((o) => o.kind === 'house' || o.kind === 'castle'), hx = g.x - away * 34, hf = built || !land.village ? 0 : free(hx, 120) * ease(0.62, 0.95, im)
  if (hf > 0.15) {
    // a village with its spire, or one long farm
    const walls: Path[] = [], roofs: Path[] = [], lamps: Path[] = [], u = s * hf, spire = land.village === 2
    for (const [dx, w, h] of spire ? [[-30, 23, 11], [2, 30, 13], [33, 20, 10]] : [[-14, 46, 12], [30, 22, 9]] as const) { const x = hx + dx! * s, b = at(x); walls.push(path([x - w! * u * 0.5, b, x - w! * u * 0.5, b - h! * u, x + w! * u * 0.5, b - h! * u, x + w! * u * 0.5, b])); roofs.push(path([x - w! * u * 0.58, b - h! * u, x - w! * u * 0.38, b - h! * u * 1.85, x + w! * u * 0.38, b - h! * u * 1.85, x + w! * u * 0.58, b - h! * u])); lamps.push(circle(x + w! * u * 0.12, b - h! * u * 0.5, 2.1 * u, 7)) }
    if (spire) { const tx = hx - 11 * s, b = at(tx); walls.push(path([tx - 4.5 * u, b, tx - 4.5 * u, b - 27 * u, tx + 4.5 * u, b - 27 * u, tx + 4.5 * u, b])); roofs.push(path([tx - 6 * u, b - 26 * u, tx, b - 50 * u, tx + 6 * u, b - 26 * u])) }
    e.fill({ paths: walls, color: mix(e.role('wall'), haze, 0.3), mat: Material.wall, detail: 0.95 })
    e.fill({ paths: roofs, color: mix(e.role('roof'), haze, 0.32), mat: Material.wood, detail: 0.95 })
    if (scene.night > 0.45) e.fill({ paths: lamps, color: e.role('windowLit'), mat: Material.light, glow: 0.9, detail: 1 })
  }
  if (crowns.length) e.fill({ paths: crowns.map(wound), color: dark, mat: Material.foliage, bulge: 0.5, detail: 0.75, flow: { mode: 'angle', at: [-Math.PI / 2] } })
  if (lit.length) e.fill({ paths: lit, color: mix(dark, e.role('foliageLight'), 0.4), mat: Material.foliage, bulge: 0.4, detail: 0.85, flow: { mode: 'angle', at: [-1.2] } })
}

/** Hedges and bushes along the seams between the fields, larger as they come nearer. */
function hedges(e: Easel, f1: Seam, f2: Seam, big: number) {
  const { ground, scene } = e, t = ease(0.45, 0.85, scene.imagination) * big, room = BOARD_H - ground.y
  if (t < 0.1) return
  const r = rng(e.place + 91), out: Path[] = [], lit: Path[] = [], start = r(), side = scene.key[0] > 0 ? 1 : -1
  for (const [f, k, size, u0, u1] of [[f1, 5, 0.03, 0.02 + 0.3 * start, 0.55 + 0.3 * start], [f2, 4, 0.05, 0.6 - 0.4 * start, 1.02 - 0.35 * start]] as const)
    for (let q = 0; q < k; q++) {
      const x = 1000 * lerp(u0, u1, (q + 0.7 * r()) / k), h = room * size * (0.6 + 0.8 * r()), w = h * (1.5 + 3.4 * r() ** 2), one = rng(e.place + 400 + q + k * 20)
      const s = e.free(x - w * 0.6, f(x) - h * 1.2, x + w * 0.6, f(x) + 3, 24) * t
      if (s < 0.2) continue
      const c = thicket(x - (w / 2) * s, x + (w / 2) * s, (v) => f(v) + h * 0.12, h * s, one, side)
      out.push(c.all); lit.push(...c.lit)
    }
  const c = e.far(mix(e.role('foliageDark'), e.role('foliage'), 0.4), 0.5)
  if (out.length) e.fill({ paths: out, color: c, color2: mix(c, e.role('shadow'), 0.2), grad: [0, ground.y, 0, ground.y + room * 0.3], mat: Material.foliage, bulge: 0.6, detail: 0.65, flow: { mode: 'contour', force: 0.4 } })
  if (lit.length) e.fill({ paths: lit, color: mix(c, e.role('foliageLight'), 0.5), mat: Material.foliage, bulge: 0.5, detail: 0.75 })
}

/** Ploughed or planted rows running to one point behind the horizon. */
function furrows(e: Easel, g: Focus, top: Seam, c: RGB, big: number, dir: number) {
  const t = ease(0.4, 0.9, e.scene.imagination) * big
  if (t < 0.05) return
  const H = e.ground.y, room = BOARD_H - H, vy = H - room * 0.12, vx = g.x + dir * 40, rows: Path[] = [], r = noise(e.place + 23)
  // rows open like a fan; each is a wedge from the seam of the field to the bottom of the board
  for (let k = -7; k <= 9; k++) {
    const m = (k + 0.5 + 0.42 * (r(k + 20) - 0.5)) * 0.34 * dir, w = 0.06 + 0.08 * r(k + 50), at = (y: number, q: number) => vx + (m + q) * (y - vy)
    let y = H + room * 0.5
    for (let q = 0; q < 3; q++) y = clamp(top(at(y, 0)), H + 4, 900)
    y += room * 0.02
    const x = at(y, 0)
    if (y > 790 || x < -120 || x > 1120) continue
    rows.push(wound(path([at(y, 0), y, at(y, w), y, at(815, w), 815, at(815, 0), 815])))
  }
  const row = mix(c, mix(e.role('grass'), e.role('trunk'), 0.35), 1)
  if (rows.length) e.fill({ paths: rows, color: mix(c, row, 0.3 * t), color2: mix(c, row, 0.46 * t), grad: [0, H + room * 0.4, 0, 800], mat: Material.field, detail: 0.36, flow: { mode: 'rays', at: [vx, vy], force: 0.9 } })
}

/** A meadow in flower: drifts of colour far off, single heads close by, and tufts of longer grass between. */
function bloom(e: Easel, top: Seam, grass: RGB, big: number) {
  const t = ease(0.4, 0.9, e.scene.imagination) * big, r = rng(e.place + 96), drift = noise(e.place + 97), heads: Path[][] = [[], []], tufts: Path[] = []
  if (t < 0.05) return
  for (let k = 0; k < 74; k++) {
    const u = r(), v = r() ** 1.5, x = -10 + 1020 * u, y0 = top(x) + 10, y = lerp(y0, 806, v), d = clamp((y - e.ground.y) / (BOARD_H - e.ground.y)), z = r(), pick = r()
    if (drift(x / 130 + y / 90) < 0.44) continue
    if (pick > 0.8) tufts.push(...tuft(x, y, 26 * d, 30 * d * t, 3, r, 4 * d + 1)); else heads[z < 0.62 ? 0 : 1]!.push(ellipse(x, y, (1.4 + 4.6 * d * d) * t * (0.8 + 0.5 * z), (1 + 3.4 * d * d) * t * (0.8 + 0.5 * z), 0, 8))
  }
  if (tufts.length) e.fill({ paths: tufts, color: mix(grass, e.role('foliageDark'), 0.4), mat: Material.foliage, detail: 0.9, flow: { mode: 'angle', at: [-Math.PI / 2] } })
  heads.forEach((h, k) => { if (h.length) e.fill({ paths: h, color: mix(e.role(k ? 'heart' : 'petal'), grass, 0.16 + 0.3 * e.scene.night), mat: Material.object, bulge: 0.5, detail: 1 }) })
}

/** Ricks on a mown field, one near and two far, all lit from the same side. */
function ricks(e: Easel, g: Focus, top: Seam, gold: RGB, big: number) {
  const t = ease(0.5, 0.92, e.scene.imagination) * big, H = e.ground.y, room = BOARD_H - H, r = rng(e.place + 98), away = g.x > 500 ? -1 : 1, side = e.scene.key[0] > 0 ? 1 : -1
  if (t < 0.1) return
  const body: Path[] = [], dark: Path[] = [], cap: Path[] = [], c = e.far(shade(mix(gold, e.role('sun'), 0.24), 0.02), 0.28)
  for (const [d, v, k] of [[250, 0.05, 0.62], [345, 0.12, 0.85], [-235, 0.16, 0.95]] as const) {
    const x = g.x + away * d + 60 * (r() - 0.5), y = top(x) + room * v, h = clamp(room * 0.21, 26, 84) * k * (0.85 + 0.3 * r()), w = h * 1.12, f = e.free(x - w * 0.6, y - h, x + w * 0.6, y + 4, 40) * t
    if (f < 0.25 || y > 760) continue
    const X = (u: number) => x + u * w * f, Y = (u: number) => y - u * h * f
    e.castShadow(x, y, w * f, w * f * 0.16, h * f)
    body.push(wound(curve([X(-0.4), Y(-0.02), X(-0.5), Y(0.4), X(-0.3), Y(0.76), X(-0.02), Y(1), X(0.28), Y(0.78), X(0.5), Y(0.41), X(0.4), Y(-0.02), X(0), Y(-0.06)], true, 3)))
    dark.push(wound(curve([X(-side * 0.02), Y(0.98), X(-side * 0.29), Y(0.77), X(-side * 0.5), Y(0.4), X(-side * 0.4), Y(-0.02), X(side * 0.02), Y(-0.05), X(-side * 0.1), Y(0.42)], true, 3)))
    cap.push(wound(curve([X(side * 0.04), Y(0.94), X(side * 0.27), Y(0.74), X(side * 0.44), Y(0.46), X(side * 0.2), Y(0.55)], true, 3)))
  }
  const straw = { mat: Material.field, detail: 0.7, flow: { mode: 'angle' as const, at: [Math.PI / 2] as [number], force: 0.8 } }
  if (body.length) { e.fill({ ...straw, paths: body, color: c, bulge: 0.8 }); e.fill({ ...straw, paths: dark, color: mix(shade(c, -0.12), e.role('shadow'), 0.24) }); e.fill({ ...straw, paths: cap, color: shade(c, 0.07) }) }
}

/** A road from our feet to the opening, or to the door of the house. It keeps out of the way of what stands there. */
function way(e: Easel, g: Focus, big: number, land: ReturnType<typeof country>) {
  const { scene, ground } = e, t = ease(0.45, 0.85, scene.imagination) * big
  // a river that was drawn, or a lake of any size, leads the eye already
  if (t < 0.05 || scene.objects.some((o) => o.kind === 'path' || (o.kind === 'water' && (o.box.w > 200 || o.box.h > 90)))) return
  const H = ground.y, room = BOARD_H + 60 - g.y, r = noise(e.place + 33), feet = scene.objects.filter((o) => STANDING.has(o.kind) && o.kind !== 'house' && o.box.y + o.box.h > g.y + 8)
  if (room < 60) return
  const route = (k: number) => {
    const end = k % 2 ? lerp(620, 860, r(k + 0.5)) : lerp(140, 380, r(k + 0.5)), amp = (70 + 70 * r(k + 7.5)) * (k % 2 ? 1 : -1), pts: number[] = []
    // bends crowd together with distance, as they do on a plain
    for (let q = 0; q <= 16; q++) { const u = (q / 16) ** 1.7; pts.push(lerp(g.x, end, u ** 0.9) + amp * Math.sin(2.1 * Math.log(u * 9 + 1) + 0.2) * u * 1.15, g.y + room * u) }
    return pts
  }
  const wide = (y: number) => lerp(g.door ? 0.09 : 0.02, 1, clamp((y - H) / (BOARD_H - H)) ** 1.15) * land.wide
  const cross = (p: number[], y: number) => { for (let q = 0; q < p.length - 2; q += 2) if (p[q + 1]! <= y && p[q + 3]! >= y) return lerp(p[q]!, p[q + 2]!, (y - p[q + 1]!) / (p[q + 3]! - p[q + 1]! || 1)); return null }
  const clash = (p: number[]) => {
    let n = 0
    for (const o of feet) { const fy = o.box.y + o.box.h, x = cross(p, fy); if (x !== null && Math.abs(x - o.box.x - o.box.w / 2) < wide(fy) / 2 + Math.min(o.box.w * 0.3, 60)) n++ }
    return n
  }
  const first = g.x > 500 ? 0 : 1, best = [first, first + 2, 1 - first, 3 - first].map(route).reduce((a, b) => (clash(b) < clash(a) ? b : a))
  if (clash(best) > 1) return
  e.begin({ kind: 'path', strokes: [], parts: {}, box: { x: 0, y: 0, w: 0, h: 0 }, conf: 1, outline: null, tint: null, z: 0 })
  road(e, lying(path(best), (y) => wide(y) * (0.4 + 0.6 * t), 24, 0), mix(e.land(H + room * 0.5), e.role('path'), 0.9 * t))
}

/** A stand of trees in the middle distance, across from the opening: the weight that keeps an empty view in balance. */
function stand(e: Easel, g: Focus, floor: Seam, big: number) {
  const { scene, ground } = e, H = ground.y, room = BOARD_H - H, r = rng(e.place + 94), away = g.x > 500 ? -1 : 1, side = scene.key[0] > 0 ? 1 : -1, x0 = g.x + away * (250 + 110 * r()), y0 = clamp(floor(x0) - room * 0.04, H + 8, H + room * 0.24), tall = clamp((y0 - H) * 3.1, 54, 168) * (0.85 + 0.3 * r())
  const t = ease(0.35, 0.85, scene.imagination) * big * e.free(x0 - tall * 0.8, y0 - tall, x0 + tall * 0.8, y0 + 4, 150)
  const trees = [[-0.52, 0.72, 0.2], [0.62, 0.62, 0.18], [0.26, 0.92, 0.27], [-0.18, 1, 0.3], [0.02, 0.5, 0.19]].map(([dx, h, w], k) => ({ x: x0 + (dx! * tall * 0.8 + 8 * (r() - 0.5)) * t, y: y0 + (k === 4 ? 3 : k * 0.8), h: tall * h! * (0.86 + 0.28 * r()) * t, w: tall * w! * (0.85 + 0.3 * r()) * t, rnd: rng(e.place + 600 + k) }))
  if (t < 0.12) return
  const [sx, sy] = e.falls(x0, y0, tall * 0.8 * t), earth = e.soil(x0, y0), shadow = mix(shade(earth, -0.08), e.role('shadow'), 0.34), patch = rng(e.place + 610)
  for (const [k, c] of [[1.16, mix(earth, shadow, 0.5)], [0.92, shadow]] as const) e.shade({ paths: [blob(x0 + sx * 0.42, y0 + 3 + sy * 0.4, (tall * 0.56 * t + Math.abs(sx) * 0.3) * k, (tall * 0.062 * t + Math.abs(sy) * 0.4) * k, patch, 12, 0.3)], color: c, mat: Material.shadow, detail: 0.5, flow: { mode: 'angle', at: [0], force: 0.5 } })
  const d = 0.34, dark = e.far(mix(e.role('foliageDark'), e.role('foliage'), 0.22), d), leaf = e.far(e.role('foliage'), d), lit = e.far(mix(e.role('foliageLight'), e.role('foliage'), 0.3), d * 0.8), light: Path[] = []
  e.fill({ paths: trees.map((q) => ribbon([q.x, q.y + 2, q.x + q.w * 0.06, q.y - q.h * 0.3, q.x - q.w * 0.05, q.y - q.h * 0.72], (u) => clamp(q.w * 0.2, 2, 7) * (1.15 - 0.6 * u))), color: e.far(mix(e.role('trunk'), e.role('shadow'), 0.2), d), mat: Material.wood, detail: 0.95 })
  for (const q of trees) {
    const cy = q.y - q.h * 0.62, rx = q.w * 1.05, ry = q.h * 0.4, size = clamp(q.w * 0.15, 1.5, 7)
    e.fill({ paths: [leafy(blob(q.x, cy, rx, ry, q.rnd, 9, 0.18), size, q.rnd)], color: mix(leaf, lit, 0.35), color2: dark, grad: [q.x + side * rx, cy - ry * 0.8, q.x - side * rx * 0.7, cy + ry * 0.7], mat: Material.foliage, bulge: 0.85, detail: 0.7, flow: { mode: 'contour', force: 0.5 } })
    for (const [u, v, k] of [[0.3, -0.52, 0.42], [-0.18, -0.26, 0.3], [0.52, 0.02, 0.3]] as const) light.push(blob(q.x + side * rx * u, cy + ry * v, rx * k, ry * k * 0.55, q.rnd, 7, 0.32))
  }
  e.fill({ paths: light, color: lit, mat: Material.foliage, bulge: 0.55, detail: 0.8, flow: { mode: 'contour', force: 0.4 } })
}

/** What lies at our feet: a dark bank in one corner with grass and flowers standing up against the light field. */
function foreground(e: Easel, grass: RGB, dir: number, big: number) {
  const { scene } = e, t = ease(0.5, 0.95, scene.imagination) * big, H = e.ground.y, room = BOARD_H - H
  if (t < 0.05) return
  const r = rng(e.place + 95), h = clamp(room * 0.3, 26, 104), c = mix(mix(grass, e.role('foliageDark'), 0.42), e.role('shadow'), 0.1)
  for (const [side, k] of [[dir, 1], [-dir, 0.55]] as const) {
    const wide = 460 * k, x0 = side > 0 ? 1000 : 0, a = noise(e.place + (side > 0 ? 7 : 8)), f = e.free(side > 0 ? 1000 - wide * 0.6 : 0, BOARD_H - h * 0.7 * k, side > 0 ? 1000 : wide * 0.6, BOARD_H, 60) * t
    if (f < 0.08) { for (let q = 0; q < 20; q++) r(); continue }
    const at = (u: number) => BOARD_H + 6 - h * k * f * (1 - u) ** 1.25 * (0.82 + 0.4 * a(u * 5)), top: number[] = []
    for (let q = 0; q <= 14; q++) { const u = q / 14; top.push(x0 - side * wide * u + side * 14, at(u)) }
    const bank = wound(path([...top, x0 - side * wide, BOARD_H + 20, x0 + side * 14, BOARD_H + 20])), dark: Path[] = [], lit: Path[] = [], heads: Path[] = []
    e.fill({ paths: [bank], color: mix(c, grass, 0.25), color2: c, grad: [0, BOARD_H - h, 0, BOARD_H], mat: Material.field, bulge: 0.15, detail: 0.4, flow: { mode: 'angle', at: [-1.35], force: 0.5 } })
    for (let q = 0; q < Math.round(7 * k + 1); q++) {
      const u = ((q + 0.7 * r()) / (7 * k + 1)) * 0.86, x = x0 - side * wide * u, y = at(u) + 7, l = h * (0.34 + 0.3 * r()) * (1 - 0.5 * u) * f
      ;(q % 2 ? lit : dark).push(...tuft(x, y, l * 1.1, l, 4, r, 3.6))
      if (r() > 0.3) heads.push(circle(x + (r() - 0.5) * 34, y - l * (0.55 + 0.5 * r()), 3.2 + 3.4 * r(), 9))
    }
    const up = { mat: Material.foliage, detail: 0.9, flow: { mode: 'angle' as const, at: [-Math.PI / 2] as [number] } }
    if (dark.length) e.fill({ ...up, paths: dark, color: c })
    if (lit.length) e.fill({ ...up, paths: lit, color: mix(grass, e.role('foliageLight'), 0.4) })
    if (heads.length) e.fill({ paths: heads, color: mix(e.role(side === dir ? 'heart' : 'petal'), grass, 0.12 + 0.3 * scene.night), mat: Material.object, bulge: 0.5, detail: 1 })
  }
}

/* ------------------------------------------------------------------ sea */

/**
 * Out at sea a low wide arc is an island: the one something stands on, or one by itself. It comes to us as a hill, as a
 * line of the thing on top of it, or as a line of nothing; here it is taken out and becomes part of the sea.
 */
function landfall(scene: Scene): { scene: Scene; isles: Isle[]; gone: Set<number>; loose: number[]; adrift: (s: CleanStroke) => boolean } {
  const isles: Isle[] = [], gone = new Set<number>(), loose: number[] = []
  if (scene.mood !== 'seascape') return { scene, isles, gone, loose, adrift: () => false }
  const low = (s: CleanStroke) => {
    const b = s.box, p = s.pts, n = p.length
    if (!s.thin || s.role === 'wave' || s.role === 'horizon' || n < 12 || b.w < 110 || b.w > 900 || b.w < b.h * 1.9 || b.y + b.h < scene.horizon + 8) return false
    let mid = Infinity
    for (let k = 0; k < n; k += 2) if (Math.abs(p[k]! - b.x - b.w / 2) < b.w * 0.2) mid = Math.min(mid, p[k + 1]!)
    return s.closed || mid < (p[1]! + p[n - 1]!) / 2 - b.h * 0.4
  }
  const bears = (b: Box, but: number) => scene.objects.some((o, i) => { const x = o.box.x + o.box.w / 2, y = o.box.y + o.box.h; return i !== but && STANDING.has(o.kind) && x > b.x && x < b.x + b.w && y > b.y - 30 && y < b.y + b.h + 14 })
  const keep = (s: CleanStroke, object: number) => {
    // a ring gives its upper half
    let p = s.pts
    if (s.closed) { const m = resample(p, 12, true), r: number[] = []; let a = 0, z = 0; for (let k = 0; k < m.length; k += 2) { if (m[k]! < m[a]!) a = k; if (m[k]! > m[z]!) z = k } const walk = (d: number) => { const q: number[] = []; for (let k = a; ; k = (k + d + m.length) % m.length) { q.push(m[k]!, m[k + 1]!); if (k === z) return q } }, u = walk(2), v = walk(-2), up = (q: number[]) => q.reduce((n, y, k) => (k % 2 ? n + y : n), 0) / q.length; r.push(...(up(u) < up(v) ? u : v)); p = path(r) }
    isles.push({ line: p[0]! > p[p.length - 2]! ? reversed(p) : p, tint: s.neutral ? null : s.color, object })
  }
  const objects = scene.objects.map((o, i): SceneObject => {
    const own = o.strokes.filter((k) => low(scene.strokes[k]!))
    if (!own.length) return o
    if ((o.kind === 'hill' && (scene.horizonDrawn || bears(o.box, i))) || ((o.kind === 'line' || o.kind === 'form') && own.length === o.strokes.length && bears(o.box, i))) {
      own.forEach((k) => keep(scene.strokes[k]!, i)); gone.add(i)
      return { ...o, kind: 'form' }
    }
    if (!STANDING.has(o.kind) || own.length === o.strokes.length) return o
    // the arc passes under the foot of what stands on it
    const rest = o.strokes.filter((k) => !own.includes(k)).map((k) => scene.strokes[k]!.box), x0 = Math.min(...rest.map((b) => b.x)), y0 = Math.min(...rest.map((b) => b.y)), x1 = Math.max(...rest.map((b) => b.x + b.w)), y1 = Math.max(...rest.map((b) => b.y + b.h))
    const under = own.filter((k) => { const b = scene.strokes[k]!.box; return ['', 'ground', 'island'].includes(scene.strokes[k]!.role) && b.x < (x0 + x1) / 2 && b.x + b.w > (x0 + x1) / 2 && b.y > lerp(y0, y1, 0.6) && b.y + b.h > y1 - 14 })
    if (!under.length) return o
    under.forEach((k) => keep(scene.strokes[k]!, i))
    return { ...o, strokes: o.strokes.filter((k) => !under.includes(k)), box: { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }, z: y1 }
  })
  const adrift = (s: CleanStroke) => s.object < 0 && low(s) && (bears(s.box, -1) || !s.closed)
  scene.strokes.forEach((s, k) => { if (adrift(s)) { keep(s, -1); loose.push(k) } })
  return { scene: isles.length ? { ...scene, objects } : scene, isles, gone, loose, adrift }
}

/** Dry sand with a back that catches the light, a wet rim, foam where the water ends, and grass on its crest. */
function island(e: Easel, l: Isle) {
  const p = resample(l.line, 9), n = p.length, x0 = p[0]!, y0 = p[1]!, x1 = p[n - 2]!, y1 = p[n - 1]!, w = x1 - x0, cx = (x0 + x1) / 2, b = box(p), im = e.scene.imagination, { deep, plain, light } = e.wet, belly = clamp(w * 0.036, 4, 20), wave = noise(Math.round(x0) + 7), side = e.scene.key[0] > 0 ? 1 : -1
  const sand = l.tint ? mix(e.tinted(l.tint), e.role('sand'), 0.55) : mix(e.role('sand'), plain, 0.06), object = l.object < 0 ? undefined : l.object
  const shape = (k: number, dy: number) => {
    const q: number[] = []
    for (let i = 0; i < n; i += 2) q.push(cx + (p[i]! - cx) * k, p[i + 1]! + dy * 0.35)
    for (let i = 1; i < 12; i++) { const u = i / 12; q.push(cx + (lerp(x1, x0, u) - cx) * k, lerp(y1, y0, u) + dy + belly * Math.sin(Math.PI * u) ** 0.7 * (0.7 + 0.6 * wave(i * 0.8))) }
    return wound(path(q))
  }
  const lay = { mat: Material.ground, detail: 0.5, flow: { mode: 'contour' as const, force: 0.6 }, object }
  e.fill({ paths: [lens(cx, Math.max(y0, y1) + belly + 9, w * 0.96, clamp(w * 0.035, 6, 20), 3)], color: mix(plain, mix(deep, sand, 0.3), 0.7), mat: Material.water, detail: 0.6, flow: { mode: 'angle', at: [0] }, object })
  e.fill({ paths: [shape(1.035, 8)], color: mix(light, e.role('cloud'), 0.55), mat: Material.water, detail: 0.7, flow: { mode: 'contour', force: 0.8 }, object })
  e.fill({ ...lay, paths: [shape(1.015, 4)], color: mix(sand, deep, 0.34) })
  e.fill({ ...lay, paths: [shape(1, 0)], color: shade(sand, 0.045), color2: mix(shade(sand, -0.08), e.role('shadow'), 0.12), grad: [cx + side * w * 0.3, b.y, cx - side * w * 0.5, b.y + b.h + belly], bulge: 0.35 })
  const t = ease(0.3, 0.8, im)
  if (t < 0.05 || w < 140) return
  const stands = e.scene.objects.filter((o) => STANDING.has(o.kind)).map((o) => o.box.x + o.box.w / 2), blades: Path[] = [], r = rng(seedOf(e.place, x0, y0)), k = 0.6 + 0.7 * clamp((b.y + b.h - e.ground.y) / 200)
  for (const u of [0.16, 0.27, 0.42, 0.63, 0.78]) { const q = Math.round((n / 2 - 1) * u) * 2, x = p[q]!, many = 3 + Math.floor(r() * 3), h = (18 + 12 * r()) * k * t; if (stands.every((s) => Math.abs(s - x) > 30)) blades.push(...tuft(x, p[q + 1]! + 4, h * 1.1, h, many, r, 3.2 * k)) }
  // the wind has combed the sand
  e.fill({ ...lay, paths: [0.3, 0.52, 0.72].map((v, q) => lens(lerp(x0, x1, 0.32 + 0.2 * q + 0.1 * r()), lerp(b.y, b.y + b.h, 0.5 + 0.42 * v), w * (0.16 + 0.1 * r()), 2.6 * k * t, 2)), color: mix(shade(sand, -0.07), e.role('shadow'), 0.1), detail: 0.8 })
  if (blades.length) e.fill({ paths: blades, color: mix(e.role('grass'), sand, 0.28), mat: Material.foliage, detail: 0.9, flow: { mode: 'angle', at: [-Math.PI / 2] }, object })
}

/** Swell that grows as it comes in, light on the water, a strip of shore, land under whatever cannot swim. */
function seaside(e: Easel) {
  const { scene, ground } = e, im = scene.imagination, H = ground.y, room = BOARD_H - H, r = rng(e.place + 70), part = e.part(), { deep, plain, light } = e.wet, warm = scene.lights.find((l) => l.kind !== 'star'), m = H + room * 0.42
  e.fill({ paths: [under(ground.edge, BOARD_H + 20)], color: e.sea(0), color2: plain, grad: [0, H, 0, m], mat: Material.water, detail: 0.3, part, flow: { mode: 'angle', at: [0], force: 0.55 } })
  e.fill({ paths: [path([-10, m, BOARD_W + 10, m, BOARD_W + 10, BOARD_H + 10, -10, BOARD_H + 10])], color: plain, color2: e.sea(1), grad: [0, m, 0, BOARD_H], mat: Material.water, detail: 0.28, part })
  // swell: long shadows that swell and fade, each row nearer, wider apart and taller
  const t = ease(0.1, 0.6, im), dark: Path[] = [], pale: Path[] = [], foam: Path[] = [], rows = clamp(Math.round(room / 42), 3, 9)
  for (let k = 0; k < rows; k++) {
    const u = ((k + 0.6) / rows) ** 1.55, y = H + room * u, tall = lerp(2.5, clamp(room * 0.075, 8, 30), u), off = r()
    for (let q = 0; q < 3; q++) {
      const w = lerp(250, 520, u) * (0.6 + 0.6 * r()), x = ((q + off + 0.35 * r()) / 2.6) * 1100 - 60, dy = (r() - 0.5) * room * 0.05
      dark.push(lens(x, y + dy, w, tall * t, tall * 0.5))
      if (q !== 1 || k % 2) pale.push(lens(x + w * 0.13, y + dy - tall * 0.8, w * 0.62, tall * 0.42 * t, tall * 0.4))
      if (u > 0.3 && r() > 0.52) foam.push(lens(x - w * 0.08, y + dy - tall * 0.95, w * 0.24 * (0.7 + 0.6 * r()), tall * 0.3, tall * 0.32))
    }
  }
  if (t > 0.04) {
    e.fill({ paths: dark, color: mix(e.sea(0.1), deep, 0.45 * t), color2: mix(e.sea(1), deep, 0.7 * t), grad: [0, H, 0, BOARD_H], mat: Material.water, detail: 0.42, flow: { mode: 'contour', force: 0.4 } })
    e.fill({ paths: pale, color: mix(e.sea(0.1), light, 0.34 * t), color2: mix(e.sea(0.9), light, 0.46 * t), grad: [0, H, 0, BOARD_H], mat: Material.water, detail: 0.5, flow: { mode: 'contour', force: 0.4 } })
  }
  const f = ease(0.4, 0.85, im)
  if (f > 0.05 && foam.length) e.fill({ paths: foam, color: mix(plain, mix(light, e.role('cloud'), 0.45), 0.85 * f), mat: Material.water, detail: 0.8, flow: { mode: 'contour', force: 0.5 } })
  if (warm) glitter(e, warm.x, warm.r, warm.kind === 'sun', H + 2, BOARD_H + 6, () => [-20, BOARD_W + 20], plain)
  /* the shore lies across from the headland; it draws back from anything in its way */
  const s = scene.lights[0] ? (scene.lights[0].x > 500 ? 1 : -1) : focus(e).x > 500 ? 1 : -1, b = ease(0.55, 0.95, im) * ease(110, 260, room)
  const ashore = (o: SceneObject) => e.isles.some(({ line }) => { const x = o.box.x + o.box.w / 2, b = box(line); return x > b.x - 10 && x < b.x + b.w + 10 && o.box.y + o.box.h > b.y - 40 && o.box.y + o.box.h < b.y + b.h + 30 })
  const dry = scene.objects.filter((o) => STANDING.has(o.kind) && o.box.y + o.box.h > H - 40 && !ashore(o)), sand = mix(e.role('sand'), plain, 0.06), damp = mix(sand, deep, 0.36), edge = mix(light, e.role('cloud'), 0.55)
  const reach = dry.length || e.isles.length ? 0 : b * e.free(s > 0 ? 640 : 0, BOARD_H - 100, s > 0 ? 1000 : 360, BOARD_H, 70)
  if (reach > 0.06) {
    const n = noise(e.place + 77), cove = (k: number) => { const p: number[] = []; for (let q = 0; q <= 16; q++) { const u = q / 16; p.push(500 + s * (520 - 640 * u * k * (0.7 + 0.3 * reach)), BOARD_H + 14 - room * 0.42 * reach * k * (1 - u) ** 1.5 * (0.86 + 0.3 * n(u * 4))) } return wound(path([...p, 500 + s * 520, BOARD_H + 20])) }
    e.fill({ paths: [cove(1.12)], color: edge, mat: Material.water, detail: 0.7, flow: { mode: 'contour', force: 0.8 } })
    e.fill({ paths: [cove(1.05)], color: damp, mat: Material.ground, detail: 0.5, flow: { mode: 'contour', force: 0.7 } })
    e.fill({ paths: [cove(0.88)], color: shade(sand, 0.02), color2: shade(sand, -0.05), grad: [500 + s * 200, BOARD_H - 160, 500 + s * 520, BOARD_H], mat: Material.ground, detail: 0.35, flow: { mode: 'contour', force: 0.5 } })
  }
  for (const l of e.isles) island(e, l)
  if (dry.length) {
    const isle = (k: number, dy: number) => dry.map((o) => {
      const x = o.box.x + o.box.w / 2, y = o.box.y + o.box.h, near = clamp((y - H) / room), w = Math.max(o.box.w * 0.62, 56) + 80 * near, n = noise(Math.round(o.box.x) + 11), p: number[] = []
      // a long low back, higher where the thing stands, that runs out into the water at both ends
      for (let q = 0; q <= 12; q++) { const u = q / 6 - 1; p.push(x + u * w * 1.3 * k, y + 5 + dy * 0.4 - (7 + 13 * near) * (1 - u * u) ** 1.4 * (0.75 + 0.5 * n(q * 0.5))) }
      for (let q = 11; q > 0; q--) { const u = q / 6 - 1; p.push(x + u * w * 1.3 * k, y + 5 + dy + (10 + 24 * near) * (1 - u * u) ** 0.8 * (0.7 + 0.6 * n(q * 0.45 + 20))) }
      return wound(curve(p, true, 2))
    })
    e.fill({ paths: isle(1.06, 8), color: edge, mat: Material.water, detail: 0.7, flow: { mode: 'contour', force: 0.8 } })
    e.fill({ paths: isle(1.03, 4), color: damp, mat: Material.ground, detail: 0.5, flow: { mode: 'contour', force: 0.7 } })
    e.fill({ paths: isle(0.97, 0), color: shade(sand, 0.03), color2: shade(sand, -0.05), grad: [0, H, 0, BOARD_H], mat: Material.ground, bulge: 0.2, detail: 0.4, flow: { mode: 'contour', force: 0.5 } })
    const blades = im > 0.4 ? dry.flatMap((o) => { const q = rng(e.place + Math.round(o.box.x)), y = o.box.y + o.box.h, k = 0.5 + 0.8 * clamp((y - H) / room); return [-0.5, -0.36, 0.48].flatMap((u) => tuft(o.box.x + o.box.w / 2 + u * (Math.max(o.box.w * 0.62, 56) + 30) * 1.2, y + 2, 26 * k, 26 * k * ease(0.4, 0.8, im), 4, q, 3.4 * k)) }) : []
    if (blades.length) e.fill({ paths: blades, color: mix(e.role('grass'), sand, 0.3), mat: Material.foliage, detail: 0.9, flow: { mode: 'angle', at: [-Math.PI / 2] } })
  }
  // a sail or two where the eye comes to rest
  const go = scene.objects.some((o) => o.kind === 'boat') ? 0 : ease(0.7, 0.98, im)
  if (go > 0.1) {
    const x = focus(e).x, k = clamp(H / 420, 0.5, 1.15) * go, sails: Path[] = [], hulls: Path[] = []
    for (const [dx, y0, z] of [[0, room * 0.05, 1], [-74, room * 0.018, 0.6]] as const) {
      const q = z * k * e.free(x + dx - 20, H - 40, x + dx + 24, H + 14, 24), y = H + 5 + y0 * 0.5
      if (q < 0.2) continue
      sails.push(path([x + dx + 1, y - 40 * q, x + dx + 17 * q, y - 5 * q, x + dx + 1, y - 5 * q]), path([x + dx - 1.5, y - 33 * q, x + dx - 1.5, y - 5 * q, x + dx - 11 * q, y - 5 * q]))
      hulls.push(path([x + dx - 14 * q, y - 4 * q, x + dx + 19 * q, y - 4 * q, x + dx + 13 * q, y + 2 * q, x + dx - 9 * q, y + 2 * q]))
    }
    if (sails.length) { e.fill({ paths: sails.map(wound), color: mix(e.role('sail'), e.haze, 0.18), mat: Material.cloth, detail: 1 }); e.fill({ paths: hulls, color: mix(e.role('hull'), e.haze, 0.25), mat: Material.wood, detail: 1 }) }
  }
  if (ground.drawn?.thin) { const k = 1 - ease(0.1, 0.6, im); if (k > 0.03) e.line({ pts: ground.edge, width: Math.max(3, ground.drawn.size * 0.7), color: ground.drawn.neutral ? e.look.contour(deep, scene.night) : shade(e.look.tint(ground.drawn.color), -0.12), alpha: k, object: -1 }) }
}

/** Light lying on water under a sun or a moon, in slats that widen toward us. */
function glitter(e: Easel, x: number, r: number, day: boolean, top: number, bottom: number, across: (y: number) => [number, number] | null, water: RGB) {
  const t = ease(0.05, 0.45, e.scene.imagination), n = clamp(Math.round((bottom - top) / 15), 4, 20), q = rng(seedOf(e.place, 5)), slats: Path[] = [], wide: Path[] = []
  if (t < 0.04) return
  for (let k = 0; k < n; k++) {
    const u = ((k + 0.5) / n) ** 1.35, y = lerp(top, bottom, u), s = across(y), w = r * (0.75 + 1.5 * u) * (0.55 + 0.75 * q()), dx = (q() - 0.5) * r * (0.3 + 1.1 * u), h = lerp(2.6, 9, u)
    if (!s || x + dx < s[0] || x + dx > s[1]) continue
    const a = Math.max(s[0], x + dx - w), b = Math.min(s[1], x + dx + w)
    if (b - a > 6) { slats.push(lens((a + b) / 2, y, (b - a) * t, h, 0)); wide.push(lens((a + b) / 2, y + h * 0.4, Math.min(b - a, w * 2) * 1.5 * t, h * 2, 0)) }
  }
  const c = mix(e.role(day ? 'sun' : 'moon'), e.role('waterLight'), 0.35), flat = { mat: Material.water, detail: 0.7, flow: { mode: 'angle' as const, at: [0] as [number] } }
  if (wide.length) e.fill({ ...flat, paths: wide, color: mix(water, mix(c, e.role(day ? 'sunGlow' : 'moonGlow'), 0.5), 0.34 * t) })
  if (slats.length) e.fill({ ...flat, paths: slats, color: mix(water, c, 0.82 * t), glow: 0.35 })
}

/* ------------------------------------------------------------------ indoors */

/** A wall that lightens away from the window, a table with an edge, a cloth thrown over one end, fruit in its folds. */
function table(e: Easel) {
  const { scene, ground } = e, im = scene.imagination, y = ground.y, kx = scene.key[0] > 0 ? 1 : -1, near = kx > 0 ? 1000 : 0, r = rng(e.place + 50), a = e.role('wallpaper'), b = e.role('wallpaperAlt'), t = ease(0.2, 0.7, im)
  e.fill({ paths: [], color: shade(a, -0.05 * t), color2: shade(mix(a, b, 0.75), 0.02 * t), grad: [near, 0, 1000 - near, y * 0.9], mat: Material.backdrop, detail: 0.15 })
  // the light of a window we do not see leaves a slant on the wall
  if (t > 0.05) { const x = 500 - kx * 150, w = 260; e.fill({ paths: [wound(path([x - w * 0.55, -10, x + w * 0.6, -10, x + w * 0.6 - kx * 210, y + 4, x - w * 0.55 - kx * 210, y + 4]))], color: mix(mix(a, b, 0.55), e.role('cloud'), 0.13 * t), color2: mix(mix(a, b, 0.7), e.role('cloud'), 0.05 * t), grad: [0, 0, 0, y], mat: Material.backdrop, detail: 0.15 }) }
  const wood = e.role('table'), floor = Math.max(0, ...scene.objects.filter((o) => o.kind !== 'form' && o.kind !== 'line').map((o) => o.box.y + o.box.h)), front = Math.max(y + 60, 752, floor + 24)
  e.fill({ paths: [under(ground.edge, BOARD_H + 20)], color: shade(wood, 0.045), color2: shade(wood, -0.07), grad: [near, y, 1000 - near, BOARD_H], mat: Material.wood, detail: 0.25, flow: { mode: 'angle', at: [0.02] } })
  // where wall and table meet it is a little darker
  if (t > 0.05) e.fill({ paths: [path([...ground.edge, ...reversed(ground.edge.map((v, i) => (i % 2 ? v + clamp((BOARD_H - y) * 0.05, 4, 15) : v)) as Path)])], color: mix(wood, e.role('shadow'), 0.26 * t), mat: Material.wood, detail: 0.4, flow: { mode: 'angle', at: [0.02] } })
  if (front < 794) {
    e.fill({ paths: [path([-10, front, 1010, front + 5, 1010, 820, -10, 820])], color: mix(wood, e.role('tableEdge'), 0.85 * t), color2: mix(e.role('tableEdge'), e.role('shadow'), 0.35 * t), grad: [0, front, 0, 805], mat: Material.wood, detail: 0.4, flow: { mode: 'angle', at: [0.02] } })
    e.fill({ paths: [path([-10, front - 5, 1010, front, 1010, front + 6, -10, front + 1])], color: mix(wood, e.role('cloud'), 0.22 * t), mat: Material.wood, detail: 0.7, flow: { mode: 'angle', at: [0.02] } })
  }
  const side = noise(e.place + 6)(0.5) < 0.5 ? -1 : 1, X = (u: number) => 500 + side * u, room = BOARD_H - y, V = (v: number) => y + room * v
  const f = ease(0.4, 0.85, im) * e.free(side > 0 ? 690 : 0, V(0.25), side > 0 ? 1000 : 310, BOARD_H, 90) * ease(90, 200, room)
  if (f < 0.05) return
  const linen = mix(e.role('sail'), wood, 0.1), dark = mix(linen, mix(e.role('shadow'), a, 0.5), 0.42), g = lerp(1.6, 1, f), P = (...p: number[]) => p.map((v, i) => (i % 2 ? V(v) : X(520 - (520 - v) / g)))
  const cloth = wound(curve([X(530), V(0.1), ...P(400, 0.13, 318, 0.24, 236, 0.4, 214, 0.62, 176, 0.86, 196, 1.08), X(530), V(1.1)], true, 5)), hang = { mode: 'flame' as const, at: [X(470), V(1.5), V(0)] as [number, number, number], force: 0.8 }
  e.fill({ paths: [cloth.map((v, i) => (i % 2 ? v + 9 : v - side * 10)) as Path], color: mix(wood, e.role('shadow'), 0.42 * f), mat: Material.shadow, detail: 0.4 })
  e.fill({ paths: [cloth], color: shade(linen, 0.02), color2: mix(linen, dark, 0.4), grad: [X(200), V(0.2), X(540), V(1)], mat: Material.cloth, bulge: 0.35, detail: 0.35, flow: hang })
  const fold = (q: readonly number[], wide: (u: number) => number) => ribbon(curve(P(q[0]!, q[1]!, q[2]!, q[3]!, q[4]!, q[5]!), false, 5), wide)
  e.fill({ paths: [[330, 0.24, 300, 0.6, 244, 1.06, 30], [402, 0.18, 400, 0.6, 352, 1.08, 36], [476, 0.16, 486, 0.62, 462, 1.08, 34]].map((q) => fold(q, (u) => q[6]! * (0.15 + 1.1 * u))), color: mix(linen, dark, 0.8), color2: dark, grad: [0, V(0.2), 0, V(1)], mat: Material.cloth, bulge: 0.3, detail: 0.45, flow: hang })
  e.fill({ paths: [[366, 0.22, 352, 0.6, 300, 1.06, 13], [440, 0.18, 444, 0.6, 410, 1.08, 15]].map((q) => fold(q, (u) => q[6]! * (0.2 + 0.9 * u))), color: mix(linen, e.role('cloud'), 0.55), mat: Material.cloth, detail: 0.5, flow: hang })
  if (scene.objects.some((o) => o.kind === 'apple')) return
  const go = ease(0.6, 0.95, im) * f
  for (const [u, v, s, k] of [[410, 0.47, 38, 0], [336, 0.62, 41, 1], [262, 0.8, 33, 2]] as const) { const w = s * clamp(room / 320, 0.6, 1.1) * go * (0.93 + 0.14 * r()); if (w > 7) fruit(e, X(u), V(v), w, k === 1 ? mix(e.role('sun'), e.role('fruit'), 0.18) : k ? mix(e.role('foliageLight'), e.role('sun'), 0.35) : e.role('fruit')) }
}

/** One round fruit resting on y. */
function fruit(e: Easel, x: number, y: number, r: number, c: RGB) {
  const kx = e.scene.key[0] > 0 ? 1 : -1, cy = y - r * 0.9
  e.castShadow(x, y - r * 0.06, r * 1.5, r * 0.24)
  e.fill({ paths: [ellipse(x, cy, r, r * 0.94, 0, 30)], color: shade(c, 0.06), color2: mix(shade(c, -0.13), e.role('shadow'), 0.2), grad: [x + kx * r * 0.5, cy - r * 0.6, x - kx * r * 0.7, cy + r * 0.8], mat: Material.object, bulge: 1, detail: 0.55, flow: { mode: 'contour', force: 0.8 } })
  e.fill({ paths: [lens(x + r * 0.08, cy - r * 0.68, r * 0.56, r * 0.2, -3)], color: mix(shade(c, -0.14), e.role('foliageDark'), 0.4), mat: Material.object, detail: 0.9 })
  e.fill({ paths: [ribbon([x + r * 0.08, cy - r * 0.62, x + r * 0.13, cy - r * 0.95, x + r * 0.26, cy - r * 1.18], () => clamp(r * 0.1, 2.4, 5))], color: e.role('trunk'), mat: Material.wood, detail: 1 })
}

/** Behind a head: darker on the lit side of the face, lighter on the shaded side, so that both edges read. */
function wall(e: Easel) {
  const { scene } = e, im = scene.imagination, t = ease(0.05, 0.6, im), a = e.role('wallpaper'), b = e.role('wallpaperAlt'), kx = scene.key[0] > 0 ? 1 : -1
  const head = scene.objects.filter((o) => o.kind === 'face' || o.kind === 'cat' || o.kind === 'dog').sort((p, q) => q.box.w * q.box.h - p.box.w * p.box.h)[0]?.box ?? { x: 330, y: 180, w: 340, h: 400 }
  const cx = head.x + head.w / 2, cy = head.y + head.h / 2, R = Math.max(head.w, head.h)
  e.fill({ paths: [], color: mix(a, mix(b, e.role('cloud'), 0.12 * t), 0.4 + 0.5 * t), color2: shade(a, -0.055 * t), grad: [clamp(cx - kx * R * 0.6, 60, 940), cy - R * 0.15, R * 0.25, R * 0.9 + 420], radial: true, mat: Material.backdrop, detail: 0.15 })
  // the head throws a shadow on the wall, too soft to have an edge
  if (t > 0.05) soft(e, (k) => ellipse(cx - kx * head.w * 0.34, cy + head.h * 0.12, head.w * 0.66 * k, head.h * 0.62 * k, 0, 32), mix(a, mix(b, e.role('cloud'), 0.12 * t), 0.4 + 0.42 * t), mix(mix(a, b, 0.6), e.role('shadow'), 0.17 * t))
  // a curtain at the edge closes the picture on the lit side
  const f = ease(0.45, 0.9, im) * ease(30, 190, kx > 0 ? 1000 - head.x - head.w : head.x)
  if (f < 0.05) return
  const X = (u: number) => (kx > 0 ? 1000 - u : u), w = 190 * f, c = mix(e.role('clothAlt'), a, 0.35), d = mix(c, e.role('shadow'), 0.42), down = { mat: Material.cloth, flow: { mode: 'angle' as const, at: [Math.PI / 2 - kx * 0.06] as [number], force: 0.9 } }
  const fold = (u0: number, u1: number, q0: number, q1: number) => wound(curve([X(w * u0), -20, X(w * (u0 + 0.05)), 270, X(w * (q0 + 0.02)), 560, X(w * q0), 830, X(w * q1), 830, X(w * (q1 + 0.03)), 560, X(w * (u1 + 0.05)), 270, X(w * u1), -20], true, 4))
  e.fill({ ...down, paths: [wound(path([X(-10), -20, X(w * 1.12), -20, X(w * 1.02), 250, X(w * 0.78), 540, X(w * 0.92), 830, X(-10), 830]))], color: mix(mix(a, b, 0.3), c, 0.85), color2: mix(c, d, 0.5), grad: [X(w), 0, X(0), 0], bulge: 0.2, detail: 0.3 })
  e.fill({ ...down, paths: [fold(0.1, 0.3, 0.06, 0.24), fold(0.44, 0.62, 0.32, 0.49), fold(0.8, 0.94, 0.58, 0.71)], color: mix(c, d, 0.42), bulge: 0.2, detail: 0.3 })
  e.fill({ ...down, paths: [fold(0.14, 0.2, 0.1, 0.15), fold(0.49, 0.55, 0.37, 0.42), fold(0.85, 0.9, 0.63, 0.67)], color: mix(c, d, 0.85), detail: 0.35 })
}

/** A patch without an edge: the same shape again and again, each time a little smaller and a little stronger. */
function soft(e: Easel, shape: (k: number) => Path, from: RGB, to: RGB, steps = 5) {
  for (let k = 1; k <= steps; k++) e.fill({ paths: [shape(1.3 - (0.62 * k) / steps)], color: mix(from, to, k / steps), mat: Material.backdrop, detail: 0.12 })
}

/** For marks that stand for nothing: broad planes that lean on each other, each with one edge that is found and one that is lost. */
function planes(e: Easel) {
  const t = ease(0.1, 0.7, e.scene.imagination), a = e.role('wallpaper'), b = e.role('wallpaperAlt'), r = rng(e.place + 30), s = r() < 0.5 ? 1 : -1, X = (u: number) => 500 + s * u, m = mix(a, b, 0.5), d = 60 * (r() - 0.5), q = 60 * (r() - 0.5)
  e.fill({ paths: [], color: mix(m, a, t), color2: mix(m, b, 0.8 * t), grad: [X(-300), 80, X(300), 720], mat: Material.backdrop, detail: 0.15 })
  if (t < 0.04) return
  // each plane is strongest along its own edge and melts into the ground on its far side
  const lay = (p: number[], c: RGB, k: number, g: [number, number, number, number], at: number) => { const x = (g[2] + g[0]) / 2, y = (g[3] + g[1]) / 2, u = clamp((((x - X(-300)) * s * 600) + (y - 80) * 640) / (600 ** 2 + 640 ** 2)), base = mix(mix(m, a, t), mix(m, b, 0.8 * t), u); e.fill({ paths: [wound(path(p))], color: mix(base, c, k * t), color2: base, grad: g, mat: Material.backdrop, detail: 0.15, flow: { mode: 'angle', at: [at], force: 0.35 } }) }
  lay([X(-540), 560 + d, X(-60), 520 + q, X(540), 632 + d, X(540), 820, X(-540), 820], shade(a, -0.09), 0.9, [X(0), 540, X(-60), 830], 0.09 * s)
  lay([X(120 + d), -20, X(540), -20, X(540), 640, X(268 + d), 575 + q], mix(shade(b, 0.05), e.role('cloud'), 0.12), 0.85, [X(180 + d), 260, X(520), 200], 1.35)
  lay([X(-540), -20, X(-190 + q), -20, X(-330 + q), 545, X(-540), 560 + d], mix(b, shade(a, 0.03), 0.4), 0.7, [X(-250 + q), 250, X(-530), 300], 1.75)
  lay([X(-540), 330 + q, X(-300 + d), 250, X(150 + d), 470, X(-80), 527, X(-540), 560 + d], shade(mix(a, b, 0.3), -0.05), 0.55, [X(-90), 370, X(-220), 560], -0.45 * s)
}

/** A board nobody has touched: a toned ground with the light of the studio across it. */
function paper(e: Easel) {
  const c = e.role('paper'), lit = shade(c, 0.035, 0.9), low = shade(c, -0.045, 1.05)
  e.fill({ paths: [], color: lit, color2: low, grad: [330, 220, 60, 900], radial: true, mat: Material.backdrop, detail: 0.08 })
  // the first rubbing-in: a breath of light above, a breath of ground below, nothing decided
  soft(e, (k) => ellipse(330, 215, 360 * k, 150 * k, -0.12, 36), mix(lit, low, 0.04), shade(c, 0.062, 0.85), 4)
  for (const [y, k] of [[548, 0.35], [600, 0.6], [672, 1]] as const) e.fill({ paths: [wound(path([...curve([-30, y + 14, 210, y - 6, 470, y + 16, 760, y - 14, 1030, y + 4], false, 6), 1030, 830, -30, 830]))], color: mix(mix(lit, low, 0.5), shade(c, -0.075), k), color2: mix(low, shade(c, -0.1), k), grad: [200, y, 700, 820], mat: Material.backdrop, detail: 0.08, flow: { mode: 'angle', at: [0.04], force: 0.25 } })
}

/* ------------------------------------------------------------------ putting it together */

/** Paint order: smaller is farther. Things that stand are sorted among themselves by where their feet are. */
const RANK: Partial<Record<Kind, number>> = { star: 0, sun: 1, moon: 1, rainbow: 2, rain: 3.9, cloud: 4, mountain: 10, hill: 11, path: 20, lightning: 20.5, water: 21, bird: 40 }
const STAND = 30
const holds = (a: Box, b: Box) => b.x > a.x - 4 && b.y > a.y - 4 && b.x + b.w < a.x + a.w + 4 && b.y + b.h < a.y + a.h + 4
const meet = (a: Box, b: Box, by = 0) => a.x - by < b.x + b.w && a.x + a.w + by > b.x && a.y - by < b.y + b.h && a.y + a.h + by > b.y

interface Job { o: SceneObject; i: number; rank: number; z: number; first: number }

function order(scene: Scene, H: number): Job[] {
  const jobs = scene.objects.map((o, i): Job => ({ o, i, rank: RANK[o.kind] ?? STAND, z: o.z, first: o.strokes.length ? Math.min(...o.strokes) : 0 }))
  const heights = jobs.filter((m) => m.o.kind === 'mountain' || m.o.kind === 'hill'), standing = jobs.filter((m) => m.rank === STAND), room = (b: Box) => b.w * b.h, most = standing.reduce((a, m) => Math.max(a, room(m.o.box)), 0)
  for (const j of jobs) {
    // clouds and lights drawn on top of a mountain hang in front of it
    if (j.rank < 10) for (const m of heights) if (m.first < j.first && m.o.outline && inside(m.o.outline, j.o.box.x + j.o.box.w / 2, j.o.box.y + j.o.box.h / 2)) j.rank = 12
    // something small drawn on something large belongs on it, wherever its feet are; a thousand dots are all small, and none is asked about the others
    const least = room(j.o.box) * 1.6
    if (j.rank === STAND && most > least) for (const m of standing) if (m.first < j.first && room(m.o.box) > least && holds(m.o.box, j.o.box)) j.z = Math.max(j.z, m.z + 0.5)
  }
  // a cloud that hangs low, and the rain that brings its own, drifts in front of our far hills: behind them it would lose its base
  for (const j of jobs) if (j.rank < 9 && (j.o.kind === 'cloud' || j.o.kind === 'rain')) {
    const foot = j.o.kind === 'cloud' ? j.o.box.y + j.o.box.h : j.o.strokes.reduce((m, k) => { const s = scene.strokes[k]!; return s.role === 'cloud' ? Math.max(m, s.box.y + s.box.h) : m }, -Infinity)
    if (foot > H - 260) j.rank = 9 + j.rank / 10
  }
  // rain is painted just before the cloud it falls out of, so that it begins inside it
  for (const j of jobs) if (j.o.kind === 'rain') { const over = cloudOver(scene.objects, j.o), k = over && jobs.find((m) => m.o === over); if (k) j.rank = k.rank - 0.1 }
  return jobs.sort((a, b) => a.rank - b.rank || a.z - b.z || a.first - b.first)
}

/** One painted thing: where its fills lie in `fills`, or in `over` when it stands on the visitor's paint. */
interface Piece extends Job { from: number; to: number; on: boolean }

/** The few largest shapes of a thing: enough to mirror it, or to know what it hides. */
function masses(e: Easel, p: Piece, most: number, least: number): Fill[] {
  return (p.on ? e.over : e.fills).slice(p.from, p.to).filter((f) => f.mat !== Material.shadow && f.paths.length && f.paths.length < 4).map((f) => ({ f, a: Math.max(...f.paths.map((q) => Math.abs(area(q)))) })).filter((q) => q.a > least).sort((x, y) => y.a - x.a).slice(0, most).map((q) => q.f)
}

/** Upside down in the water, squashed, broken by the ripples; kept inside the shore when there is one. */
function mirrored(p: Path, y0: number, k: number, shore: Path | null): Path | null {
  const q = resample(p, Math.max(9, Math.hypot(box(p).w, box(p).h) / 22), true), b = shore ? box(shore) : null, out = new Float32Array(q.length)
  let wet = false
  for (let i = 0; i < q.length; i += 2) {
    let y = y0 + (y0 - q[i + 1]!) * k, x = q[i]! + Math.sin(y * 0.16 + y0) * clamp((y - y0) * 0.07, 0, 7)
    if (b && shore) { if (y > b.y + 1 && y < b.y + b.h - 1) wet = true; y = clamp(y, b.y + 0.5, b.y + b.h - 0.5); const s = span(shore, y); if (s) x = clamp(x, s[0], s[1]) }
    out[i] = x; out[i + 1] = y
  }
  return !shore || (wet && Math.abs(area(out)) > 60) ? wound(out) : null
}

interface Lake { shape: Path; c: RGB; i: number }

/** The so many that weigh most, in their old order, which decides what lies on top. */
function most<T>(all: readonly T[], many: number, weight: (t: T) => number): readonly T[] {
  if (all.length <= many) return all
  const top = new Set([...all].sort((a, b) => weight(b) - weight(a)).slice(0, many))
  return all.filter((t) => top.has(t))
}

/** What stands in or behind water is seen in it a second time. */
function reflections(e: Easel, pieces: Piece[], all: Lake[]): Fill[] {
  const { scene } = e, t = ease(0.08, 0.5, scene.imagination), out: Fill[] = []
  if (t < 0.05) return out
  // a hundred puddles under a hundred lamps would be ten thousand glimmers
  const lakes = most(all, 6, (l) => Math.abs(area(l.shape))), lights = most(scene.lights.filter((l) => l.kind !== 'star'), 3, (l) => l.r + (l.kind === 'lamp' ? 0 : 1000))
  const flat = { type: 'fill' as const, mat: Material.water, detail: 0.5, flow: { mode: 'angle' as const, at: [0] as [number], force: 0.8 } }
  const show = (p: Piece, shore: Path | null, c: RGB, y0: number, k: number, most: number, object?: number) => {
    for (const f of masses(e, p, most, 260)) { const q = f.paths.map((s) => mirrored(s, y0, k, shore)).filter((s) => s !== null); if (q.length) out.push({ ...flat, paths: q, color: mix(c, shade(mix(f.color, f.color2 ?? f.color, 0.5), -0.03), 0.52 * t), object }) }
  }
  for (const p of pieces) {
    const { box: b, kind } = p.o, foot = b.y + b.h, high = kind === 'mountain' || kind === 'hill'
    if (p.on) continue
    if (scene.mood === 'seascape' && kind === 'boat') { const h = p.o.parts.hull; show(p, null, e.land(foot + 30), foot - (h ? h[3]! * 0.16 : 6), 0.62, 3) }
    if (high || (p.rank === STAND && kind !== 'form' && kind !== 'line' && kind !== 'mass')) for (const { shape, c, i } of lakes) {
      const w = box(shape)
      if (b.x < w.x + w.w && b.x + b.w > w.x && foot < w.y + w.h * 0.7 && foot + b.h * 0.8 > w.y) show(p, shape, c, Math.max(foot, high ? e.ground.y : 0) - 2, 0.8, kind === 'mountain' ? 4 : 2, i)
    }
  }
  // the light too
  for (const l of lights) for (const { shape, c, i } of lakes) {
    const w = box(shape), at = e.fills.length
    if (l.x < w.x - 10 || l.x > w.x + w.w + 10) continue
    glitter(e, l.x, Math.min(l.r, w.w * 0.12), l.kind === 'sun', w.y + w.h * 0.1, w.y + w.h * 0.96, (y) => span(shape, y), c)
    out.push(...e.fills.splice(at).map((f) => ({ ...f, object: i })))
  }
  return out
}

/** Take away the parts of a line that pass behind something nearer. */
function unhidden(l: Line, hides: (x: number, y: number) => boolean): Line[] {
  const n = l.pts.length >> 1, out: Line[] = []
  let from = -1, whole = true
  const keep = (a: number, b: number) => { if (b - a >= 2) out.push({ ...l, pts: l.pts.slice(a * 2, b * 2), from: l.from?.slice(a * 2, b * 2), press: l.press?.slice(a, b), closed: false }) }
  for (let i = 0; i < n; i++) {
    if (hides(l.pts[i * 2]!, l.pts[i * 2 + 1]!)) { whole = false; if (from >= 0) keep(from, i); from = -1 } else if (from < 0) from = i
  }
  if (whole) return [l]
  if (from >= 0) keep(from, n)
  return out
}

/** What has failed so far, so that each is reported once and not on every pointer move. */
const failed = new Set<string>()

/**
 * One thing that fails must never take the painting down: the easel is put back as it was and the next, simpler way
 * is tried; when none is left, the thing is left out. Tests want to see the error: they set `globalThis.__STRICT__`.
 */
function attempt(e: Easel, name: string, ...ways: (() => void)[]) {
  const piles: unknown[][] = [e.fills, e.over, e.shades, e.shadesOver, e.lines], was = piles.map((p) => p.length)
  for (const way of ways) {
    try { return way() } catch (err) {
      report(name, err)
      piles.forEach((p, k) => { p.length = was[k]! })
    }
  }
}

/** Say once what went wrong; tests want to hear it loudly. */
function report(name: string, err: unknown) {
  if ((globalThis as { __STRICT__?: boolean }).__STRICT__) throw err
  if (!failed.has(name)) { failed.add(name); console.error(`Vaninci: could not paint "${name}"`, err) }
}

/** The islands in this sea; when they cannot be made out, the scene stays as it was seen. */
function islands(seen: Scene): ReturnType<typeof landfall> {
  try { return landfall(seen) } catch (err) { report('islands', err); return { scene: seen, isles: [], gone: new Set(), loose: [], adrift: () => false } }
}

/** How many strokes there are before the late ones: those at the end that belong to nothing and play no part. */
function settledOf(scene: Scene): number {
  let n = scene.strokes.length
  while (n && scene.strokes[n - 1]!.object < 0 && !scene.strokes[n - 1]!.role) n--
  return n
}

/** Two scenes that differ in nothing but their late strokes. Finished strokes and things keep their identity, so this is quick. */
function alike(a: Scene, b: Scene, n: number): boolean {
  if (a.mood !== b.mood || a.night !== b.night || a.horizon !== b.horizon || a.horizonDrawn !== b.horizonDrawn || a.lights !== b.lights || a.key !== b.key || a.imagination !== b.imagination || a.seed !== b.seed || a.from?.[0] !== b.from?.[0] || a.from?.[1] !== b.from?.[1] || a.objects.length !== b.objects.length) return false
  if (!n && !a.from && (a.strokes[0]?.raw[0] !== b.strokes[0]?.raw[0] || a.strokes[0]?.raw[1] !== b.strokes[0]?.raw[1])) return false
  for (let i = 0; i < n; i++) if (a.strokes[i] !== b.strokes[i]) return false
  return a.objects.every((o, i) => o === b.objects[i])
}

/** A composition without its late strokes, what was asked about those, and which strokes other things have made their own. */
interface Laid { scene: Scene; look: Look; asked: Easel['asked']; taken: Set<number>; comp: Composition }
const kept: Laid[] = []

/** A stroke that belongs to nothing, painted as the line it is. */
const loosely = (s: CleanStroke, scene: Scene, look: Look): Line => ({ pts: s.pts, from: s.raw, press: s.press, width: Math.max(5, s.size), color: s.neutral ? look.contour(look.role('wallpaper', scene.night), scene.night) : look.tint(s.color), closed: s.closed, role: 'ink' })

/**
 * While a stroke grows, sixty times a second, nothing in the scene changes but that stroke, and it seldom matters to
 * anything else. So the last compositions are kept with all that was asked about late strokes (Easel.ask): as long as the
 * answers are the same, so is the rest of the picture. Fills and lines are shared between pictures: never change them in place.
 */
export function compose(scene: Scene, look: Look): Composition {
  const settled = settledOf(scene), late = scene.strokes.slice(settled)
  let at = kept.findIndex((k) => k.look === look && settledOf(k.scene) === settled && alike(k.scene, scene, settled) && k.asked.every(([ask, was]) => Object.is(ask(late), was)))
  if (at < 0) {
    const old = kept.findIndex((k) => k.look === look)
    if (old >= 0) kept.splice(old, 1)
    at = kept.push(lay(scene, look)) - 1
  }
  const [k] = kept.splice(at, 1) as [Laid]
  kept.unshift(k)
  kept.length = Math.min(kept.length, 4)
  const { fills, over, lines } = k.comp
  return { fills: fills.slice(), over: over.slice(), lines: [...lines, ...late.filter((s, i) => s.thin && s.tool !== 'eraser' && !k.taken.has(settled + i)).map((s) => loosely(s, scene, look))] }
}

/**
 * What single things look like, without the page round them: for a hand that builds nearly everything itself. Gives the fills `compose` would
 * have among its own, or null where the page has a say in them: paint it may lie on, a sea with islands, a builder that is still on its way.
 */
export function alone(scene: Scene, look: Look): (at: number) => readonly Fill[] | null {
  const bound = scene.mood === 'seascape' || scene.strokes.some((s) => !s.thin && s.tool !== 'eraser' && (s.object < 0 || scene.objects[s.object]!.kind === 'mass'))
  let e: Easel | null = null
  return (at) => {
    const o = scene.objects[at], by = o && BUILDERS[o.kind]
    if (bound || !by) return null
    try {
      e ??= new Easel(scene, look)
      e.settled = true
      const from = e.fills.length
      e.begin(o)
      by(e, o, at)
      for (let i = from; i < e.fills.length; i++) e.fills[i]!.object ??= at
      return e.fills.slice(from)
    } catch { return (e = null) } // `compose` knows a simpler way, and says what went wrong
  }
}

function lay(seen: Scene, look: Look): Laid {
  const { scene, isles, gone, loose, adrift } = islands(seen), e = new Easel(scene, look), jobs = order(scene, e.ground.y).filter((j) => !gone.has(j.i)), pieces: Piece[] = [], out = outdoors(scene), piles = [e.fills, e.over, e.shades, e.shadesOver], H = e.ground.y
  e.isles = isles
  loose.forEach((k) => e.taken.add(k))
  e.ask((late) => (late.some(adrift) ? {} : null))
  // paint of the visitor's own lies over ours, so whatever they drew on top of it has to go over that again
  const washes = scene.strokes.map((s, i) => ({ s, i, o: scene.objects[s.object] })).filter(({ s, o }) => !s.thin && s.tool !== 'eraser' && (!o || o.kind === 'mass')), above: Piece[] = []
  const bare = () => e.fill({ paths: [], color: [0.87, 0.84, 0.77], mat: Material.backdrop })
  const build = (a: number, b: number) => {
    for (const j of jobs) {
      if (j.rank < a || j.rank >= b) continue
      const on = j.o.kind !== 'mass' && (washes.some(({ s, i }) => i < j.first && meet(s.box, j.o.box, s.size / 2)) || above.some((p) => meet(p.o.box, j.o.box)))
      const list = on ? e.over : e.fills, from = list.length, was = piles.map((p) => p.length)
      e.raised = on
      const by = (kind: Kind) => () => { e.begin(j.o); BUILDERS[kind]!(e, j.o, j.i) }
      // its builder may still be on the way (objects/parcels.ts); when it is here, this composition is out of date
      if (!BUILDERS[j.o.kind]) e.ask(() => !BUILDERS[j.o.kind])
      attempt(e, j.o.kind, by(BUILDERS[j.o.kind] ? j.o.kind : 'line'), by('line'))
      e.raised = false
      // every fill knows whose it is
      piles.forEach((p, k) => { for (let q = was[k]!; q < p.length; q++) p[q]!.object ??= j.i })
      const piece: Piece = { ...j, from, to: list.length, on }
      pieces.push(piece)
      if (on) above.push(piece)
    }
  }
  if (out) {
    attempt(e, 'sky', () => skies(e), () => e.fill({ paths: [], color: e.behind(0), color2: e.behind(H), grad: [0, 0, 0, H], mat: Material.sky }), bare)
    // Styles lay their haloes behind the first thing that is not air. This speck, off the board, marks that place.
    e.fill({ paths: [path([-9, -9, -8, -9, -8, -8])], color: e.behind(0), mat: Material.ground })
    build(0, 9)
    attempt(e, 'distance', () => distance(e))
    build(9, 20)
    const sea = scene.mood === 'seascape'
    attempt(e, sea ? 'sea' : 'land', () => (sea ? seaside : fields)(e), () => { e.crop = null; e.fill({ paths: [under(e.ground.edge, BOARD_H + 20)], color: e.land(H), color2: e.land(BOARD_H), grad: [0, H, 0, BOARD_H], mat: sea ? Material.water : Material.ground }) })
    build(20, 21)
  } else {
    const [name, lay] = ({ empty: ['paper', paper], portrait: ['wall', wall], still: ['table', table] } as Partial<Record<Scene['mood'], [string, (e: Easel) => void]>>)[scene.mood] ?? ['planes', planes]
    attempt(e, name, () => lay(e), () => e.fill({ paths: [], color: e.behind(0), mat: Material.backdrop }), bare)
  }
  // shadows lie on fields and roads, not on water
  const dry = e.fills.length
  e.settled = true
  if (out) build(21, STAND)
  const floor = e.fills.length
  if (!out) build(0, STAND)
  build(STAND, 60)
  const low: Fill[] = []
  if (out) attempt(e, 'reflections', () => {
    low.length = 0
    const lakes = scene.objects.map((o, i) => ({ o, i })).filter(({ o }) => o.kind === 'water').map(({ o, i }) => ({ shape: waterShape(e, o).shape, c: e.color(o, 'water'), i })).filter((l): l is Lake => l.shape !== null)
    low.push(...reflections(e, pieces, lakes))
    for (const l of lakes) {
      const at = e.fills.length
      e.begin(scene.objects[l.i]!)
      reeds(e, l.shape)
      low.push(...e.fills.splice(at).map((f) => ({ ...f, object: l.i })))
    }
  }, () => { low.length = 0 })
  e.fills.splice(floor, 0, ...low)
  e.fills.splice(dry, 0, ...e.shades)
  e.over.unshift(...e.shadesOver)
  for (const p of pieces) { const by = p.on ? e.shadesOver.length : (p.from >= floor ? low.length : 0) + (p.from >= dry ? e.shades.length : 0); p.from += by; p.to += by }
  // lines are painted last of all, so the ones that run behind something have to stop at its edge
  let lines = e.lines
  attempt(e, 'contours', () => {
    const fronts = pieces.flatMap((p, k) => (p.rank >= 10 && p.o.kind !== 'rain' ? masses(e, p, 3, 700).flatMap((f) => f.paths).filter((q) => q.length < 900).map((q) => ({ k, q, b: box(q) })) : [])), at = new Map(pieces.map((p, k) => [p.i, k]))
    lines = e.lines.flatMap((l) => {
      const k = l.object === undefined || l.object < 0 ? -1 : (at.get(l.object) ?? -1), mine = pieces[k], kind = mine?.o.kind
      if (kind === 'line' || kind === 'form' || kind === 'mass') return [l]
      const land = out && !!mine && mine.rank < 20 && !mine.on, b = box(l.pts), hit = fronts.filter((f) => f.k > k && meet(f.b, b))
      if (!hit.length && !land) return [l]
      return unhidden(l, (x, y) => (land && y > e.ground.at(x) + 1) || hit.some(({ q, b }) => x > b.x && x < b.x + b.w && y > b.y && y < b.y + b.h && inside(q, x, y)))
    })
  })
  // anything that belongs to nothing is still painted; the late strokes follow in `compose`
  for (const [k, s] of scene.strokes.slice(0, scene.strokes.length - e.late.length).entries()) if (s.object < 0 && s.role !== 'horizon' && s.thin && s.tool !== 'eraser' && !e.taken.has(k)) lines.push(loosely(s, scene, look))
  return { scene: seen, look, asked: e.asked, taken: e.taken, comp: { fills: e.fills, lines, over: e.over } }
}

/** Keep a shape readable against what is behind it. */
export function standOut(c: RGB, behind: RGB, by = 0.14): RGB {
  const d = lightness(c) - lightness(behind)
  return Math.abs(d) >= by ? c : shade(c, (d >= 0 ? 1 : -1) * (by - Math.abs(d)))
}
