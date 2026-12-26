/**
 * The painter: takes a scene, keeps the maps up to date and lays a finished picture on a canvas.
 * Owns the GL context. Knows nothing about pointers, React or workers.
 */
import { Cover, type Manner, type Spot } from './cover.ts'
import { Fields, SETTLE, sceneUniforms, type InkMark } from './fields.ts'
import { type GL, Gfx, type Target } from './gl.ts'
import { Kit } from './kit.ts'
import type { Style } from './style.ts'
import type { Composition, Scene } from './types.ts'

export interface Picture { scene: Scene; comp: Composition; ink: InkMark[] }
/** A change in view of the visitor: how, at what time of the living picture, and on what size of canvas. */
export interface Change { manner: Manner; time: number; width: number; height: number }

/**
 * A driver that has not finished a single shader for so many ms is not waited for: the first picture then takes as long as it
 * takes. One that was given up like that may never say when it is done, so the next time it gets much less.
 */
const PATIENCE = 8000, SECOND_CHANCE = 400

/**
 * All hands together hold more memory than a phone likes to give. So only two tables stay laid: the one of the hand at work and
 * the one before it, and going to and fro between two artists takes no time. Pictures for the gallery change hands all the
 * time; after those the tables are cleared once nobody has painted there for so many ms.
 */
const LAID = { tables: 2, time: 20_000 }

/** What a picture goes through in a rehearsal: seconds since the one before, how far it has come, and whether something covers it. */
const STAGES: [dt: number, morph: number, covered: boolean][] = [[0.05, 0.1, true], [0.05, 0.3, false], [0.1, 0.6, false], [0.2, 1, false], [3, 1, false], [0.1, 1, false], [0.1, 1, false]]

export class Painter {
  readonly g: Gfx
  readonly fields: Fields
  readonly kit: Kit
  private readonly cover: Cover
  private paint: Target | null = null
  private style: Style | null = null
  private mode = ''
  /** every hand works at a table of its own, see LAID */
  private readonly tables = new Map<Style, { g: Gfx; last: number }>()
  private tidy: ReturnType<typeof setTimeout> | undefined
  private picture: Picture | null = null
  private morph = 1
  private dirty = false
  /** seconds since the last change; the picture is at rest once this passes SETTLE */
  private since = Infinity
  /** the last frame in view was this picture alone, with nothing left of the one before */
  private alone = false
  private patience = PATIENCE

  constructor(gl: GL) {
    this.g = new Gfx(gl)
    this.fields = new Fields(this.g)
    this.kit = new Kit(this.g, this.fields)
    this.cover = new Cover(this.g)
  }

  setStyle(style: Style, mode = style.modes[0]!.id) {
    if (this.style !== style) { clearTimeout(this.tidy); this.tidy = setTimeout(() => this.clearAway(LAID.time), LAID.time + 50) }
    this.style = style
    this.mode = mode
    this.fields.setAmbient(`${style.id}:${mode}`, style.ambient(mode))
    this.since = 0
  }

  /** The table of the hand at work. */
  private table(style: Style): Gfx {
    let t = this.tables.get(style)
    if (!t) this.tables.set(style, (t = { g: this.g.table(), last: 0 }))
    t.last = performance.now()
    return t.g
  }
  /** Clears the tables that nobody has worked at for so many ms, all but the last two. */
  private clearAway(since = 0) {
    if (this.style) this.table(this.style)
    const old = [...this.tables].sort(([, a], [, b]) => b.last - a.last).slice(LAID.tables)
    for (const [style, { g, last }] of old) if (performance.now() - last >= since) { g.dispose(); this.tables.delete(style) }
  }

  /**
   * Have all shaders made that these pictures need in this hand, by painting them once where nothing is drawn. Left to the first
   * real picture, the driver makes one after the other, and nobody can draw for a second or two. This never fails and never
   * waits for ever: a shader that cannot be made is done as well, and the real picture says what is wrong with it.
   */
  async rehearse(style: Style, mode: string, pictures: () => Picture[], width: number, height: number): Promise<void> {
    const { gl } = this.g
    if (gl.isContextLost()) return
    const g = this.g.rehearsal()
    try {
      const fields = new Fields(g), kit = new Kit(g, fields), paint = g.target(width, height, ['rgba8', 'rg16f']), wall = g.target(width, height, ['rgba8'])
      fields.setAmbient(`${style.id}:${mode}`, style.ambient(mode))
      for (const { scene, comp, ink } of pictures()) {
        fields.lay(comp, ink)
        // the way a picture comes: first behind a cover, then alone, moving on from the one before until it rests
        for (const [dt, morph, out] of STAGES) {
          const su = sceneUniforms(scene, (g.hour += dt * 1000) / 1000)
          fields.ease(dt, su, style.eases)
          style.paint({ g, kit, fields, scene, comp, su, paint, out: out ? wall : null, morph, mode })
        }
        g.order() // while the next one is on, the driver is at work already
      }
      Cover.rehearse(g)
      g.order()
    } catch (e) { console.warn('Vaninci: a rehearsal failed', e) }
    const bare = () => !this.picture && !this.cover.running
    for (let left = g.finish(bare()), late = performance.now() + this.patience; left && !gl.isContextLost();) {
      if (performance.now() >= late) { this.patience = SECOND_CHANCE; break }
      await new Promise((r) => setTimeout(r, 4))
      const { making } = g, now = g.finish(bare())
      if (g.making < making) this.patience = PATIENCE // this one says when it is done
      if (now < left) late = performance.now() + this.patience // a weak chip takes its time, but it is working
      left = now
    }
  }

  /** Change hands at once, dropping any change that was still on its way. */
  cut(style: Style, mode: string) { this.cover.stop(); this.setStyle(style, mode); this.clearAway() }

  /** Change hands in view of the visitor: the next picture is painted over this one. */
  turn(style: Style, mode: string, o: Change) { this.leave(o); this.setStyle(style, mode); this.clearAway() }

  /** Nothing is drawn any more: the picture goes, in view of the visitor or at once, and leaves the canvas bare. */
  clear(o: Change | null = null) {
    if (o) this.leave(o); else this.cover.stop()
    this.picture = null
  }

  /** The next picture is the first on a bare canvas. Its paint spreads from the pens, or without any from the side the drawing is on. */
  begin({ manner, width, height }: Change, pens: readonly Spot[] = []) { this.cover.begin(null, width, height, manner, pens) }

  /** Whatever is on the canvas gives way to what is painted next. */
  private leave({ manner, time, width: w, height: h }: Change) {
    if (this.picture) this.cover.begin((into) => { this.frame(0, time, w, h, this.cover.running ? this.cover.canvas(w, h) : into); if (this.cover.running) this.cover.lay(0, into) }, w, h, manner)
  }

  /** `instant` skips the easing: thumbnails, export, first paint. */
  show(picture: Picture, instant = false) {
    this.picture = picture
    this.dirty = true
    this.since = 0
    this.morph = instant ? 1 : 0
    if (instant) this.fields.reset()
  }

  get resting() { return this.alone && !this.cover.running && (!this.picture || (!this.dirty && this.since > SETTLE)) }

  /** Paint one frame: the picture, or the bare canvas without one. dt in seconds, time in seconds (drives living pictures). */
  frame(dt: number, time: number, width: number, height: number, out: Target | null = null) {
    const { picture, style, g } = this, covering = !out && this.cover.running
    if (!out) {
      this.alone = !covering
      g.dots()
    }
    if (!picture || !style) {
      g.bind(covering ? this.cover.canvas(width, height) : out)
      g.clear(0, [1, 1, 1, 1])
      if (covering) this.cover.lay(dt, null)
      return
    }
    if (this.dirty) {
      this.fields.lay(picture.comp, picture.ink)
      this.dirty = false
    }
    this.since += dt
    this.morph = Math.min(1, this.morph + dt / 0.35)
    const su = sceneUniforms(picture.scene, time)
    this.fields.ease(dt, su, style.eases)
    if (!this.paint || this.paint.w !== width || this.paint.h !== height) {
      if (this.paint) g.freeTarget(this.paint)
      this.paint = null // should there be no room for the new one, the old one must not be painted on again
      this.paint = g.target(width, height, ['rgba8', 'rg16f'])
    }
    g.bind(this.paint)
    g.clear(0, [0, 0, 0, 1])
    g.clear(1, [0, 0, 0, 0])
    const m = this.morph
    style.paint({ g: this.table(style), kit: this.kit, fields: this.fields, scene: picture.scene, comp: picture.comp, su, paint: this.paint, out: covering ? this.cover.canvas(width, height) : out, morph: 1 - (1 - m) ** 3, mode: this.mode })
    if (covering) this.cover.lay(dt, null)
  }

  dispose() {
    clearTimeout(this.tidy)
    this.kit.dispose()
    this.fields.dispose()
    this.g.dispose()
  }
}
