/** What each graphics context keeps between frames: the bodies, a kit of brushes that follows them, and what has changed since the last picture. */
import type { PaintContext } from '../../style.ts'
import type { Composition, Scene } from '../../types.ts'
import type { Fields } from '../../fields.ts'
import type { Gfx, Target } from '../../gl.ts'
import { Kit } from '../../kit.ts'
import { Body } from './body.ts'
import { askBust, carve } from './bust.ts'
import { carveArms } from './reach.ts'
import { Chalk } from './chalk.ts'
import { Fresco } from './fresco.ts'
import { Marble } from './marble.ts'
import { askPress, press } from './press.ts'
import { ramp } from './clay.ts'
import type { Carved, Stretch } from './stage.ts'
import { Tiles, around, askCopies, type Rect, type Run } from './turn.ts'

/** One of the three hands. */
export interface Hand {
  /** Work out the picture but for the lines still being drawn, or only a piece of it. Between two parts it may be left alone for a frame. */
  work(ctx: PaintContext, studio: Studio, patch: Rect | null): Generator<void>
  /** What each frame needs: broad paint in hand, lines in hand, going over from the old picture to the new. */
  paint(ctx: PaintContext, studio: Studio): void
  /** Give back every map of its own. */
  quit(): void
}

/** What a hand asks for when it has its bodies made. */
export interface Wishes {
  /** how much of the relief is the part's own, how much the whole mass's */
  weight: [number, number]
  /** how high a broad part and a broad mass may rise */
  tops: [number, number]
  /** how far beyond its edge a line still changes anything */
  beyond: number
}

export class Studio {
  readonly body: Body
  /** the shared brushes, except that strokes run the way his hand goes: round the limb, along the fold */
  readonly hand: Kit
  /** there is nothing to go over from: the new picture is to be seen at once */
  atOnce = false
  /** how far the picture goes toward its goal this frame; not at all while the next one is being worked out */
  k = 1
  /** broad paint is being laid on: all but this part of the picture is as it was */
  patch: Rect | null = null
  /** the lines still being drawn */
  late: readonly Stretch[] = []
  /** where such a line is, or was a moment ago: only there it is made again */
  redo: Rect[] = []
  /** what is under the visitor's hand right now, which may not come in slowly */
  trail: Run[] = []
  /** where the picture's weight lies: centre and spread, for the pool of light; and how bare the rest is, 0 with a figure to 1 with nothing but a line. It goes over with the picture */
  focus: number[] = [500, 400, 520, 440, 1]
  private aim = this.focus
  private comp: Composition | null = null
  /** the picture that is being worked out, or was last */
  private made: object | null = null
  /** and what is still to be done of it */
  private job: Generator<void> | null = null
  private wet: readonly Stretch[] = []
  private damp: Run[] = []
  private shapes = -1
  private mode = ''
  private size = ''
  private morph = 1
  private spots: Tiles | null = null
  private stone: Marble | null = null
  private plaster: Fresco | null = null
  private paper: Chalk | null = null
  private readonly features: Target
  /** the carved heads: slope, height, how open to the light */
  readonly heads: Target
  /** the slab with its veins and the bare wall: made once, and too slow to make again whenever somebody comes back to a mode */
  readonly kept: { slab?: Target; wall?: Target } = {}
  private carved = '-'
  private readonly g: Gfx

  constructor(g: Gfx, fields: Fields) {
    this.g = g
    const body = (this.body = new Body(g))
    this.features = g.target(1000, 800, ['rgba8', 'rg16f'])
    this.heads = g.target(1000, 800, [{ format: 'rgba16f', nearest: true }])
    const maps = { get flow() { return body.hand }, get albedo() { return fields.albedo }, get form() { return fields.form }, get ids() { return fields.ids }, get guide() { return fields.guide }, get sharp() { return fields.sharp } }
    this.hand = new Kit(g, maps as unknown as Fields)
    // asked for in the middle of drawing, each of these would hold up the picture; the arms of the empty board are never on their way to anything
    askBust(g, this.heads); askPress(g, this.features); askCopies(g)
  }

  get marble(): Marble { return (this.stone ??= new Marble(this.g)) }
  get fresco(): Fresco { return (this.plaster ??= new Fresco(this.g)) }
  get chalk(): Chalk { return (this.paper ??= new Chalk(this.g)) }

  /**
   * See what has changed, and bring the picture up to date if it is more than the stroke in hand. That is too much for one
   * frame: it is done in parts, a part for each, and until they are all there the old picture stays as it is, with the line
   * just drawn in it. Nobody waits longer than that: once the next change is here, all that is left is done at once.
   */
  sit(ctx: PaintContext, hand: Hand, wishes: Wishes) {
    const { fields, comp, mode, morph, paint } = ctx, { made = comp, wet = [], ...now } = comp as Carved, late: readonly Stretch[] = (mode === 'marble' ? now.cutting : now.late) ?? [], size = `${paint.w}x${paint.h}`, other = mode !== this.mode || size !== this.size
    // the other two have nothing to do now, and their maps are half of all there is
    if (mode !== this.mode) {
      if (this.stone !== hand) { this.stone?.quit(); this.stone = null }
      if (this.plaster !== hand) { this.plaster?.quit(); this.plaster = null }
      if (this.paper !== hand) { this.paper?.quit(); this.paper = null }
    }
    const next = other || made !== this.made, waiting = !!this.job
    this.patch = next || fields.shapes === this.shapes ? null : changed(this.wet, wet)
    this.hand.density = ctx.kit.density
    if (next) {
      this.atOnce = other || morph >= 1
      this.job = this.work(ctx, hand, wishes)
    }
    const whole = this.go(this.atOnce || morph >= 1 || (next && waiting) || late.length > 0 || wet.length > 0)
    // the painter's own clock: what is left of the old picture shrinks as `morph` grows
    const from = comp === this.comp ? this.morph : 0
    this.k = this.job ? 0 : morph >= 1 ? 1 : 1 - (1 - morph) / (1 - from)
    if (this.job) this.redo = this.trail = []
    else if (whole || this.patch || late.length !== this.late.length || late.some((l, i) => l !== this.late[i]) || (late.length && morph !== this.morph)) {
      const before = whole ? null : this.spots, lines = late.map((l) => ({ pts: run(l, morph), reach: l.width / 2 + 3 }))
      // once the pen is lifted broad paint belongs to the picture, and comes in with it
      if (whole) this.damp = []
      else if (this.patch) this.damp = wet.map((w) => ({ pts: w.pts, reach: w.width / 2 + 6 }))
      this.trail = [...lines, ...this.damp]
      this.spots = late.length ? new Tiles() : null
      for (const l of lines) this.spots!.mark(l.pts, l.reach + wishes.beyond)
      this.redo = this.spots?.rects(before) ?? before?.rects() ?? []
    } else this.redo = []
    this.focus = this.focus.map((v, i) => v + (this.aim[i]! - v) * this.k)
    this.comp = comp
    this.made = made
    this.late = late
    this.wet = wet
    this.shapes = fields.shapes
    this.mode = mode
    this.size = size
    this.morph = morph
  }

  /** Do the next part, or all that is left. True once the picture is there. */
  private go(all: boolean): boolean {
    while (this.job) {
      const { job } = this
      // should a part fail, the painter asks again and gets a picture from the beginning
      this.job = this.made = null
      if (job.next().done) return true
      this.job = job
      if (!all) break
    }
    return false
  }

  private *work(ctx: PaintContext, hand: Hand, { weight, tops }: Wishes): Generator<void> {
    const { g, fields, su, mode, comp } = ctx, { busts = [], arms = [], cuts = [] } = comp as Carved, key = JSON.stringify([busts, arms])
    this.aim = focus(ctx.scene)
    this.body.swell(fields, su, tops)
    if (key !== this.carved) {
      // a large one takes as long as all the bodies
      if (busts.some((b) => b.e > 26)) yield
      this.carved = '-'
      carve(g, this.heads, busts)
      if (arms.length) carveArms(g, this.heads, arms)
      this.carved = key
    }
    press(g, this.features, cuts)
    this.body.shaped(fields, su, weight, this.features.tex[1]!, this.heads.tex[0]!, mode === 'marble', mode === 'fresco' ? 1 : 0)
    yield
    yield* hand.work(ctx, this, null)
  }
}

/** as far as a brush stroke reaches that has its place in the paint */
const STROKE = 52
/** Where broad strokes have grown, moved or gone. */
function changed(was: readonly Stretch[], now: readonly Stretch[]): Rect | null {
  const spots = new Tiles()
  for (let i = 0; i < Math.max(was.length, now.length); i++) { const a = was[i], b = now[i]; for (const [p, q] of [[a, b], [b, a]] as const) if (p) spots.differ(p.pts, q?.pts ?? [], p.width / 2 + STROKE) }
  return around(spots.rects())
}

/** A line as it is drawn this moment, on its way from the hand's own to the cleaned one. */
function run({ pts, from }: Stretch, morph: number): Float32Array {
  return from && morph < 1 ? pts.map((v, i) => from[i]! + (v - from[i]!) * morph) : pts
}

function focus(scene: Scene): number[] {
  let x = 0, y = 0, n = 0, full = 0
  for (const o of scene.objects) { const a = o.box.w * o.box.h, w = Math.sqrt(a) + 1; x += w * (o.box.x + o.box.w / 2); y += w * (o.box.y + o.box.h / 2); n += w; full += o.kind === 'line' ? 0 : ((o.kind === 'form' ? 0.35 : 1) * a) / 8e5 }
  const bare = scene.mood === 'empty' ? 0 : (1 - ramp(0.03, 0.12, full)) * (1 - scene.night)
  return n ? [0.75 * (x / n) + 125, 0.75 * (y / n) + 90, 470, 400, bare] : [430, 350, 560, 460, bare]
}

const studios = new WeakMap<Gfx, Studio>()
export function studioOf(g: Gfx, fields: Fields): Studio {
  let s = studios.get(g)
  if (!s) studios.set(g, (s = new Studio(g, fields)))
  return s
}
