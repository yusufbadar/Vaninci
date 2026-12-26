/**
 * One painter at work: keeps the drawing, decides when to repaint, holds the frame rate.
 * Runs in a worker (normally) or in the page (where OffscreenCanvas WebGL is missing).
 */
import { buildersFor, complete, interpret } from './interpret.ts'
import { CARD, CARD_PAINTING, drawCard } from './card.ts'
import { drawPaper } from './paper.ts'
import { type Change, Painter, type Picture } from './painter.ts'
import type { Target } from './gl.ts'
import type { FromEngine, ReelRequest, StillRequest, ToEngine } from './protocol.ts'
import { type Style, moves, validMode } from './style.ts'
import { rubbedOut } from './scene/stage.ts'
import { mirrored } from './shapes.ts'
import { loadStyle } from './styles/index.ts'
import { TRIAL, TRIALS } from './trial.ts'
import type { ArtistId, Drawing, Mark } from './types.ts'

type Surface = OffscreenCanvas | HTMLCanvasElement
/** A canvas nobody sees. Where there are none for threads, this code runs in the page and takes one of the page's. */
const hidden = (width: number, height: number): Surface => (typeof OffscreenCanvas === 'undefined' ? Object.assign(document.createElement('canvas'), { width, height }) : new OffscreenCanvas(width, height))
const flat = (c: Surface) => c.getContext('2d') as OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D
const blobOf = (c: Surface, type: string, quality?: number) => ('convertToBlob' in c ? c.convertToBlob({ type, quality }) : new Promise<Blob>((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('The picture could not be packed'))), type, quality)))
/** 'none' only warms the shaders up */
type Job = Omit<Extract<ToEngine, { type: 'still' }>, 'as'> & { as: 'bitmap' | 'png' | 'jpeg' | 'none' }
type Post = (m: FromEngine, transfer?: Transferable[]) => void
/**
 * A film being made: a drawing, a hand and a clock of its own, and the target its pictures are painted on.
 * `stale`: something is drawn that the painting does not know yet. `rest`: how many pictures it can wait for it.
 */
interface Reel { style: Style; mode: string; imagination: number; drawing: Drawing; live: Mark[]; stale: boolean; rest: number; clock: number; on: Painter; out: Target }

/** Living pictures drift at this rate, or slower where the graphics chip cannot keep up; drawing always gets every frame the display has. */
const DRIFT_FPS = 30, SLOWEST_DRIFT = 8
/** From one picture to the next on most displays, in ms. */
const BEAT = 1000 / 60
/** ms of reading after which there is no time left for painting before the next picture is due */
const LONG = 5
/** A living picture falls asleep after this many idle seconds, to spare the battery. */
const DROWSY = 45

/**
 * Marks arrive as copies. Hand back the ones we already had wherever nothing changed, so that
 * everything worked out for a mark (its cleaned path, what a bucket filled) is found again.
 */
function keep(old: readonly Mark[], fresh: readonly Mark[]): Mark[] {
  return fresh.map((m, i) => {
    const k = old[i]
    return k && k.t === m.t && k.c === m.c && k.s === m.s && k.o === m.o && k.p.length === m.p.length && k.p.every((v, j) => v === m.p[j]) ? k : m
  })
}

export class Session {
  private painter: Painter | null = null
  private surface: Surface | null = null
  private style: Style | null = null
  private mode: string | undefined
  private marks: Mark[] = []
  private live: Mark[] = []
  private imagination = 1
  private ignore: string[] = []
  private alive = true
  private calm = false
  /** nothing was on the paper when the canvas was last painted, so it is bare */
  private bare = true
  private readonly known = new Set<string>()
  private visible = true
  private width = 0
  private height = 0
  private stale = true
  private instant = true
  private raf = 0
  private last = 0
  private idle = 0
  private clock = 0
  /** how large the picture is while somebody draws, against the full one */
  private quality = 1
  private pace: number[] = []
  /** from one picture to the next on this display, as far as we know, in ms */
  private beat = BEAT
  /** the pace before the picture was made smaller; 0 while it is whole */
  private before = 0
  /** how many good spells there were since the last change of size, and how many it takes until a larger one is tried again */
  private good = 0
  private care = 1
  /** good spells on a display that seems to be slow until that is tried out once more: perhaps only the beginning was slow */
  private doubt = 8
  private trying = false
  /** the size of the picture on the wall now, against the full one */
  private sharp = 1
  private drift = DRIFT_FPS
  /** how late the pictures of a drifting painting come, against how often they are wanted */
  private lag = 1
  private painted = false
  /** some builders did not come; they are asked for again in a moment */
  private waiting = false
  /** pictures in a row that could not be painted */
  private misses = 0
  private wanted = 0
  private readonly post: Post
  private readonly queue: Job[] = []
  private working = false
  private reel: Promise<Reel> | null = null

  constructor(post: Post) { this.post = post }

  handle(m: ToEngine) {
    switch (m.type) {
      case 'canvas': this.open(m.canvas); break
      case 'size': this.width = m.width; this.height = m.height; this.care = 1; this.touch(); break
      case 'style': void this.choose(m.artist, m.mode, m.cut); break
      case 'prepare': void this.prepare(m.artist, m.mode); break
      case 'marks': this.marks = [...this.marks.slice(0, m.keep ?? 0), ...keep(this.marks.slice(m.keep ?? 0), m.marks)]; this.instant ||= !!m.instant; this.stale = true; this.touch(); break
      case 'live': this.live = m.mark ? [{ ...m.mark, p: [...m.mark.p] }, ...(m.mirror ? [mirrored(m.mark)] : [])] : []; this.stale = true; this.touch(); break
      case 'more':
        this.live.forEach((l, twin) => m.pts.forEach((v, i) => l.p.push(twin && i % 3 === 0 ? 1000 - v : v)))
        if (this.live.length) { this.stale = true; this.touch() }
        break
      case 'drag':
        this.live.forEach((l, twin) => { const n = l.p.length; if (n < 6) l.p.push(0, 0, 0.5); const k = l.p.length - 3; l.p[k] = twin ? 1000 - m.x : m.x; l.p[k + 1] = m.y })
        if (this.live.length) { this.stale = true; this.touch() }
        break
      case 'options':
        if (m.imagination !== undefined && m.imagination !== this.imagination) { this.imagination = m.imagination; this.stale = true }
        if (m.ignore) { this.ignore = m.ignore; this.stale = true }
        if (m.alive !== undefined) this.alive = m.alive
        if (m.calm !== undefined) this.calm = m.calm
        this.touch()
        break
      case 'visible': this.visible = m.on; if (m.on) this.touch(); break
      case 'still': this.queue.push(m); void this.drain(); break
      case 'ping': this.post({ type: 'pong' }); break
      case 'reel': this.roll(m.of); break
      case 'frame': void this.frame(m); break
    }
  }

  open(surface: Surface) {
    this.surface = surface
    this.width ||= surface.width
    this.height ||= surface.height
    // not `desynchronized`: that mode may tear, and glass lies on top of the painting
    const gl = surface.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' }) as WebGL2RenderingContext | null
    if (!gl) return this.post({ type: 'failed', reason: 'browser' })
    surface.addEventListener('webglcontextlost', ((e: Event) => {
      e.preventDefault()
      this.painter = null
      cancelAnimationFrame(this.raf)
      this.raf = 0
      // the browser gives it back within a second or two, or not at all
      setTimeout(() => { if (!this.painter) this.post({ type: 'failed', reason: 'stuck' }) }, 6000)
    }) as EventListener)
    surface.addEventListener('webglcontextrestored', (() => { this.bare = false; this.start(gl) }) as EventListener)
    this.start(gl)
  }

  private start(gl: WebGL2RenderingContext) {
    try {
      this.painter = new Painter(gl)
      this.known.clear()
      if (this.style) this.painter.setStyle(this.style, this.mode)
      this.stale = this.instant = true
      this.painted = false
      this.post({ type: 'ready' })
      this.touch()
    } catch (e) {
      console.error('Vaninci: the painter could not begin', e)
      this.post({ type: 'failed', reason: 'browser' })
    }
  }

  private async choose(artist: ArtistId, mode?: string, cut = false) {
    const ticket = ++this.wanted, style = await loadStyle(artist).catch(() => null)
    if (ticket !== this.wanted) return // someone already picked another artist
    if (!style) return this.post({ type: 'failed', reason: 'artist' })
    mode = validMode(style, mode)
    await this.rehearse(style, mode) // the hand before goes on painting meanwhile
    // as long as nothing is drawn there is time for the stamp that `prepare` paints
    if (this.painter && !this.drawn && !this.known.has(`${artist}:${mode}`)) await this.still({ drawing: TRIAL, artist, mode, width: 100, height: 80 }).catch(() => {})
    if (ticket !== this.wanted) return
    try {
      if (this.stale && this.style && this.painter && !cut) this.interpret() // the old picture must be up to date before it is painted over
      if (cut || this.bare) this.painter?.cut(style, mode); else this.painter?.turn(style, mode, this.change(this.calm ? 'fade' : 'strokes'))
    } catch { this.painter?.cut(style, mode) } // that one cannot be painted, which has been said; the new one can do without it
    if (cut) this.bare = false // whatever is drawn is there at once
    this.style = style
    this.mode = mode
    this.known.add(`${artist}:${mode}`)
    this.care = 1 // this hand may be quicker, or slower
    this.painted = false
    this.stale = this.instant = true
    this.touch()
  }

  /** Shaders for this hand, made in the background: for this picture, or what is on the paper, and for whatever may be drawn next. */
  private async rehearse(style: Style, mode: string, picture?: Picture, width = this.width || 100, height = this.height || 80) {
    if (this.known.has(`${style.id}:${mode}`)) return
    const read = (d: Drawing, live: Mark[] = []) => this.fetch(interpret(d, style, { mode, imagination: this.imagination, live }))
    await this.painter?.rehearse(style, mode, () => [...TRIALS.map((t) => read(t.drawing, t.live)), ...(picture ? [picture] : this.marks.length ? [read(this.drawing())] : [])], width, height)
  }

  /** Make an artist's shaders, then paint a stamp-sized picture nobody sees: the driver keeps something back until it has to draw. */
  private async prepare(artist: ArtistId, mode?: string) {
    const style = await loadStyle(artist).catch(() => null)
    if (!style) return // picking the artist asks again
    const id = validMode(style, mode), name = `${artist}:${id}`
    await this.rehearse(style, id)
    if (this.known.has(name) || !this.painter || this.live.length) return // somebody is drawing: no hiccup now
    this.known.add(name)
    this.queue.push({ type: 'still', id: 0, as: 'none', drawing: this.marks.length ? this.drawing() : TRIAL, artist, mode: id, width: 100, height: 80 })
    void this.drain()
  }

  /** Something changed: make sure frames are coming. */
  private touch() {
    this.idle = 0
    if (!this.raf && this.painter && this.visible && !this.reel) { this.last = 0; this.raf = requestAnimationFrame(this.tick) }
  }

  private readonly tick = (now: number) => {
    this.raf = 0
    const { painter, style, surface } = this
    if (!painter || !surface || !this.visible) return
    const again = () => { this.raf = requestAnimationFrame(this.tick) }
    if (!style || !this.width) return // whoever brings what is missing calls again
    const dt = this.last ? Math.min(0.1, (now - this.last) / 1000) : 1 / 60
    const drifting = painter.resting && !this.stale
    const lively = this.alive && !this.bare && moves(style, this.mode) && this.idle < DROWSY
    const gap = this.last && now - this.last
    if (drifting) {
      // at rest a painting is always whole: a slow machine gets less movement, never a coarse picture.
      // Held still it is left alone once it is whole and as large as the page now wants it
      if (!lively) { if (this.sharp === 1 && this.fits()) return }
      else if (gap && gap < 1000 / this.drift - 2) return again()
    }
    this.last = now
    // quiet seconds are counted as they pass, however far apart the pictures come
    this.idle += gap ? Math.min(1, gap / 1000) : dt
    if (lively) this.clock += dt
    try {
      if (this.stale) {
        const since = performance.now(), wait = this.painted && !this.instant && !this.live.length
        this.interpret()
        // reading a large drawing takes as long as painting it: after a finished stroke each gets a picture's time of its own
        if (wait && performance.now() - since > LONG) return again()
      }
      if (!this.painted) this.post({ type: 'warming' })
      this.paintAt(dt, drifting ? 1 : this.quality)
      this.misses = 0
    } catch (e) {
      // a graphics chip short of memory refuses now and then: a moment later it has some
      if (!this.misses++) console.error('Vaninci: a picture failed', e)
      painter.cut(style, this.mode!) // whatever the picture can do without
      this.stale = this.instant = true
      this.painted = this.bare = false
      if (this.misses === 4) this.post({ type: 'failed', reason: 'stuck' })
      setTimeout(() => this.touch(), Math.min(5000, 60 * 2 ** this.misses))
      return
    }
    if (!this.painted) {
      this.painted = true
      this.post({ type: 'painted', artist: style.id, mode: this.mode! })
      this.fetch()
    }
    if (!drifting) this.watch(now)
    else if (gap && lively) this.sway(gap)
    again()
  }

  private interpret() {
    const painter = this.painter!, { instant, bare, live, marks } = this
    this.stale = this.instant = false
    const pic = this.drawn ? interpret(this.drawing(), this.style!, { mode: this.mode, imagination: this.imagination, ignore: this.ignore, live }) : null
    this.bare = !pic || rubbedOut(pic.scene.strokes)
    if (!pic || this.bare) {
      painter.clear(bare || instant ? null : this.change('fade'))
      return this.post({ type: 'seen', things: [], rubbed: !!pic })
    }
    // the first stroke on a bare canvas may be over before we hear of it. A whole drawing comes from the side of the paper
    if (bare) painter.begin(this.change(this.calm ? 'fade' : 'strokes'), (live.length ? live : marks.length < 3 ? marks : []).map(({ p }) => [p[0]!, p[1]!]))
    painter.show(this.fetch(pic), instant || bare)
    if (!live.length) this.post({ type: 'seen', things: pic.seen })
  }
  private change(manner: Change['manner']): Change { return { manner, time: this.clock, width: this.surface!.width, height: this.surface!.height } }

  /** What has no builder yet is painted as the lines it is made of, and again when its builder is here. Without a picture: fetches them all. */
  private fetch<T extends Picture | undefined>(p?: T): T {
    void buildersFor(p)?.then((came) => {
      const again = () => { this.waiting = false; this.stale = true; this.touch() }
      if (came) again()
      else if (!this.waiting) { this.waiting = true; setTimeout(again, 4000) } // no connection, or a server that is just being started
    })
    return p as T
  }

  /** How many pixels the picture has at this share of the full size. */
  private pixels(k: number): [number, number] { return [Math.max(64, Math.round((this.width * k) / 4) * 4), Math.max(64, Math.round((this.height * k) / 4) * 4)] }

  private fits() { const [w, h] = this.pixels(1); return this.surface!.width === w && this.surface!.height === h }

  private paintAt(dt: number, k: number) {
    const s = this.surface!, [w, h] = this.pixels(k)
    this.sharp = k
    if (s.width !== w || s.height !== h) { s.width = w; s.height = h }
    this.painter!.frame(dt, this.clock, w, h)
  }

  /**
   * Trade resolution for speed where the graphics chip cannot keep up, and give it back when there is room. Each try that
   * was in vain makes the next one wait twice as long, so that a chip that nearly manages does not go back and forth.
   */
  private watch(now: number) {
    this.pace.push(now)
    if (this.pace.length < 24) return
    const gaps = this.pace.slice(1).map((t, i) => t - this.pace[i]!).sort((a, b) => a - b)
    const ms = gaps[Math.floor(gaps.length * 0.6)]!
    this.pace = []
    if (ms < this.beat) this.beat = Math.max(BEAT, ms)
    const tried = this.trying
    this.trying = false
    if (tried && ms > this.before * 0.85) {
      this.quality = 1 // no faster with a quarter of the pixels: it is the display
      this.before = 0
    } else if (ms > this.beat * 1.25) {
      this.before ||= ms
      this.good = 0
      if (this.quality > 0.5) {
        this.quality = Math.max(0.5, this.quality * 0.82)
        this.care = Math.min(32, this.care * 2)
      } else if (ms > this.before * 0.85) {
        // a quarter of the pixels, and they come no faster: this display shows no more pictures (a phone that saves its
        // battery shows 30 a second), or it is not the size that takes the time. Then it may as well be whole
        this.beat = ms
        this.quality = 1
        this.before = 0
      }
    } else if (this.quality < 1 && ++this.good >= this.care) {
      this.good = 0
      this.quality = Math.min(1, this.quality * 1.08)
      if (this.quality === 1) this.before = 0
    } else if (this.quality === 1 && this.beat > BEAT * 1.25 && ++this.good >= this.doubt) {
      this.good = 0
      this.doubt = Math.min(128, this.doubt * 2)
      this.before = ms
      this.quality = 0.5
      this.trying = true
    }
    this.post({ type: 'pace', ms, quality: this.quality })
  }

  /** A drifting painting that comes late moves more slowly; now and then it tries again how fast it can. */
  private sway(gap: number) {
    this.lag += ((gap * this.drift) / 1000 - this.lag) * 0.1
    if (this.lag > 1.5) { this.drift = Math.max(SLOWEST_DRIFT, this.drift / 1.5); this.lag = 1 }
    // a display shows pictures only at its own beat, so one beat (17 ms) late is no reason to stay slow
    else if (this.lag - 0.017 * this.drift < 1.15) this.drift = Math.min(DRIFT_FPS, this.drift * 1.004)
  }

  private drawing(): Drawing { return { v: 1, marks: this.marks, not: this.ignore } }
  private get drawn() { return this.marks.length + this.live.length > 0 }

  /* ---------------------------------------------------------------- pictures off screen */

  private async drain() {
    if (this.working) return
    this.working = true
    while (this.queue.length) {
      const job = this.queue.shift()!
      try {
        if (job.id) this.post({ type: 'at', id: job.id })
        if (job.card) Object.assign(job, CARD_PAINTING)
        const px = await this.still(job)
        if (job.as === 'none') continue
        const image = new ImageData(px, job.width, job.height)
        if (job.as === 'bitmap') { const bitmap = await createImageBitmap(image); this.post({ type: 'still', id: job.id, bitmap }, [bitmap]) }
        else {
          let c = hidden(job.width, job.height)
          flat(c).putImageData(image, 0, 0)
          if (job.card) {
            const card = hidden(CARD.width, CARD.height)
            drawCard(flat(card), c, job.drawing)
            c = card
          }
          let quality = job.quality ?? 0.86, blob = await blobOf(c, job.as === 'png' ? 'image/png' : 'image/jpeg', quality)
          while (job.as === 'jpeg' && job.most && blob.size > job.most && quality > 0.3) blob = await blobOf(c, 'image/jpeg', quality -= 0.12)
          let paper: Blob | undefined
          if (job.paper) {
            const sheet = hidden(job.paper, Math.round(job.paper * 0.8))
            drawPaper(flat(sheet), job.drawing, job.paper)
            paper = await blobOf(sheet, 'image/png')
          }
          this.post({ type: 'still', id: job.id, blob, paper })
        }
      } catch (e) { if (job.as !== 'none') this.post({ type: 'still', id: job.id, error: e instanceof Error ? e.message : String(e) }) }
      await new Promise((r) => setTimeout(r)) // let messages in between pictures
    }
    this.working = false
  }

  /** A lost graphics context usually returns within a second or two. */
  private async back() { for (let i = 0; i < 40 && !this.painter; i++) await new Promise((r) => setTimeout(r, 100)) }

  /** Paint any drawing in any hand at any size, then put the visible picture back. */
  private async still(r: StillRequest, again = true): Promise<Uint8ClampedArray<ArrayBuffer>> {
    const style = await loadStyle(r.artist)
    if (!this.painter && this.surface) await this.back()
    if (!this.painter) {
      if (this.surface) throw new Error('The painter is not ready')
      this.open(hidden(16, 16))
      if (!this.painter) throw new Error('This browser cannot paint')
    }
    const painter = this.painter as Painter, { g } = painter, { gl } = g, lost = () => painter !== this.painter || gl.isContextLost()
    const mode = validMode(style, r.mode), read = await complete(r.drawing, style, { mode, imagination: r.imagination ?? 1 })
    await this.rehearse(style, mode, read, r.width, r.height)
    if (!this.known.has(`${style.id}:${mode}`)) this.post({ type: 'warming' })
    const out = g.target(r.width, r.height, ['rgba8'])
    const px = new Uint8ClampedArray(r.width * r.height * 4)
    try {
      painter.setStyle(style, mode)
      painter.show(read, true)
      painter.frame(10, 0, r.width, r.height, out)
      gl.bindFramebuffer(gl.FRAMEBUFFER, out.fbo)
      gl.readPixels(0, 0, r.width, r.height, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(px.buffer))
    } catch (e) { if (!lost()) throw e } finally {
      g.freeTarget(out)
      // the picture on the wall is in another hand, and it goes on even if this one failed
      if (this.style && !lost()) { painter.setStyle(this.style, this.mode); this.stale = this.instant = true; this.touch() }
    }
    if (lost()) { // what came back is black
      if (painter === this.painter) this.painter = null
      if (again) return this.still(r, false)
      throw new Error('The graphics chip is busy elsewhere')
    }
    return px
  }

  /* ---------------------------------------------------------------- a film, picture by picture */

  /** Begins a film, or ends it. The live picture only rests meanwhile: what it is told is kept, and shown afterwards. */
  private roll(of: ReelRequest | null) {
    this.reel?.then((r) => this.painter?.g.freeTarget(r.out), () => {})
    this.reel = of && this.load(of)
    this.reel?.catch(() => {}) // whoever asks for a picture hears of it
    this.stale = this.instant = true
    cancelAnimationFrame(this.raf)
    this.raf = 0
    if (!this.reel && this.style) this.painter?.setStyle(this.style, this.mode)
    this.touch()
  }
  private async load(r: ReelRequest): Promise<Reel> {
    const [style, all] = await Promise.all([loadStyle(r.artist), buildersFor()])
    if (!this.painter) await this.back()
    if (!this.painter || all === false) throw new Error('The painter is not ready')
    return { style, mode: validMode(style, r.mode), imagination: r.imagination ?? 1, drawing: { v: 1, marks: [], not: r.not }, live: [], stale: true, rest: 0, clock: 0, on: this.painter, out: this.painter.g.target(r.width, r.height, ['rgba8']) }
  }

  /** The film's next picture. It eases on from the last one, unless something else was painted in between: `instant` tells. */
  private async frame({ id, dt, add, live, into }: Extract<ToEngine, { type: 'frame' }>) {
    try {
      const { reel } = this, r = await reel, { painter } = this, anew = this.instant
      if (!r || reel !== this.reel || !painter) throw new Error('There is no film')
      // the graphics context was lost and came back: what the film was painted on went with it
      if (r.on !== painter) { r.out = painter.g.target(r.out.w, r.out.h, ['rgba8']); r.on = painter; r.stale = true }
      const { style, mode, imagination, drawing, out } = r, { gl } = painter.g
      this.instant = false
      r.clock += dt
      drawing.marks.push(...add)
      if (anew) painter.setStyle(style, mode)
      r.stale ||= anew || !!add.length || !!live || !!r.live.length
      r.live = live ? [live] : []
      r.rest--
      // hundreds of marks take long to read. Then not every picture reads them, and the painting eases on from what it knows; when the pen rests, it knows all
      if (r.stale && (anew || !(add.length || live) || r.rest < 0)) {
        const since = performance.now()
        painter.show(interpret(drawing, style, { mode, imagination, live: r.live }), anew)
        r.stale = false
        r.rest = Math.min(12, (performance.now() - since) / 40 - 1)
      }
      painter.frame(anew ? 10 : dt, r.clock, out.w, out.h, out)
      const pixels = into ?? new ArrayBuffer(out.w * out.h * 4)
      gl.bindFramebuffer(gl.FRAMEBUFFER, out.fbo)
      gl.readPixels(0, 0, out.w, out.h, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(pixels))
      if (gl.isContextLost()) throw new Error('The graphics chip is busy elsewhere')
      this.post({ type: 'still', id, pixels }, [pixels])
    } catch (e) { this.post({ type: 'still', id, error: e instanceof Error ? e.message : String(e) }) }
  }
}
