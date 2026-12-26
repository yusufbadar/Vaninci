/** The page's handle on the painter. Same methods whether it lives in a worker or not. */
import type { FromEngine, ReelRequest, Seen, StillRequest, ToEngine, Trouble } from './protocol.ts'
import type { ArtistId, Drawing, Mark } from './types.ts'

export interface EngineEvents {
  painted?: (what: { artist: ArtistId; mode: string }) => void
  seen?: (things: Seen[], rubbed: boolean) => void
  pace?: (ms: number, quality: number) => void
  failed?: (reason: Trouble) => void
  /** The graphics chip was taken away and is back. Every other canvas of the page may have lost its picture too. */
  back?: () => void
}

type Still = Extract<FromEngine, { type: 'still' }>
/** A film on its way: one picture after the other, RGBA, first row on top. */
export interface Reel {
  /** The picture `dt` seconds after the last one. `add`: marks finished since then, `live`: the stroke being drawn, `into`: a buffer to use again. */
  next(dt: number, add: Mark[], live: Mark | null, into?: ArrayBuffer): Promise<ArrayBuffer>
  /** The film is over; the live picture goes on where it was. */
  end(): void
}

/** A painter that says nothing for so long (in ms) is not coming, or hangs. The slowest graphics driver we met needs four seconds to begin. */
const PATIENCE = 25_000
/** The first picture in a hand waits for its shaders, and a weak graphics chip may need a minute or two for them. */
const WARMING = 150_000
/** How often we look whether the painter has answered. */
const LOOK = 2500
/** How many painters who hang may be replaced on one page. */
const SPARE = 3

/** One and the same drawing, wherever it comes from? */
const same = (a: readonly Mark[], b: readonly Mark[]) => a.length === b.length && a.every((m, i) => {
  const n = b[i]!
  return m === n || (m.t === n.t && m.c === n.c && m.s === n.s && m.o === n.o && m.p.length === n.p.length && m.p.every((v, k) => v === n.p[k]))
})

const canOffscreen = () => typeof OffscreenCanvas !== 'undefined' && typeof HTMLCanvasElement.prototype.transferControlToOffscreen === 'function' && typeof Worker !== 'undefined'

export class Engine {
  private send: (m: ToEngine, transfer?: Transferable[]) => void = () => {}
  private worker: Worker | null = null
  private held: ToEngine[] | null = []
  private nextId = 1
  private readonly waiting = new Map<number, { ok: (m: Still) => void; no: (e: Error) => void; marks?: readonly Mark[] }>()
  private readonly events: EngineEvents
  /** when the painter was last heard of, whether this one has ever said a word, and whether we have given up on it */
  private heard = 0
  private met = false
  private gone = false
  private begun = false
  /** the finished marks, and those the painter has */
  private drawing: readonly Mark[] = []
  private there: readonly Mark[] = []
  /** everything else that was told and still holds */
  private readonly holds: { size?: ToEngine; options?: Extract<ToEngine, { type: 'options' }>; style?: Extract<ToEngine, { type: 'style' }> } = {}
  private on = false
  /** drawings that a painter hung over; none of them is shown to the next one */
  private bad: (readonly Mark[])[] = []
  /** the drawing on the paper is one of them, so the painter rests */
  private sick = false
  private spare = SPARE
  /** the marks of the still that is being painted */
  private at: readonly Mark[] | null = null
  /** while a `ping` is out: who looks for the answer, how often in vain, and whether something was told since */
  private dog: ReturnType<typeof setInterval> | null = null
  private silent = 0
  private told = false
  private patience = PATIENCE
  /** The canvas in the page. A new painter brings a new one, in the same place: the old one stays with whoever hangs. Without one the engine only makes stills. */
  canvas: HTMLCanvasElement | null

  constructor(canvas: HTMLCanvasElement | null, events: EngineEvents = {}) {
    this.events = events
    this.canvas = canvas
    if (canOffscreen()) {
      this.held = null
      this.hire()
    } else {
      import('./session.ts').then(({ Session }) => {
        const session = new Session((m) => this.receive(m))
        this.send = (m) => session.handle(m)
        if (canvas) session.open(canvas)
        for (const m of this.held ?? []) session.handle(m)
        this.held = null
      }).catch(() => this.give('lost'))
    }
  }

  private hire() {
    const worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module', name: 'painter' }), silent = () => { if (worker === this.worker && !this.met) this.give('lost') }
    worker.onmessage = (e: MessageEvent<FromEngine>) => { if (worker === this.worker) this.receive(e.data) }
    worker.onerror = silent
    setTimeout(silent, PATIENCE)
    this.worker = worker
    this.met = false
    this.send = (m, t) => worker.postMessage(m, t ?? [])
    if (this.canvas) { const off = this.canvas.transferControlToOffscreen(); this.tell({ type: 'canvas', canvas: off }, [off]) }
  }

  /**
   * Whoever is told something is also asked whether they are still there, and only somebody who hangs does not answer.
   * We count how often we looked in vain, not the time: a computer that slept has not waited.
   */
  private watch() {
    if (!this.worker) return
    if (this.dog) { this.told = true; return }
    this.told = false
    this.silent = 0
    this.dog = setInterval(() => { if (this.met && ++this.silent > this.patience / LOOK) this.replace() }, LOOK)
    this.send({ type: 'ping' })
  }
  private rest() { clearInterval(this.dog!); this.dog = null }

  /** This painter hangs. It is sent away, and the next one is told all that still holds, but not what this one hung over. */
  private replace() {
    const over = this.at ?? this.drawing
    if (over.length) this.bad.push(over) // an empty sheet is nobody's fault
    this.rest()
    this.worker!.terminate()
    this.worker = this.at = null
    this.there = []
    this.refuse()
    if (!this.spare--) { this.send = () => {}; return this.give('lost') }
    if (this.canvas) { const next = this.canvas.cloneNode() as HTMLCanvasElement; this.canvas.replaceWith(next); this.canvas = next }
    this.hire()
    const { size, options, style } = this.holds
    for (const m of [size, options, style && { ...style, cut: true }]) if (m) this.tell(m)
    this.sick = false
    this.lay(true)
    this.visible(this.on)
  }

  private tell(m: ToEngine, transfer?: Transferable[]) {
    if (this.held) this.held.push(m)
    else { this.send(m, transfer); this.watch() }
  }

  /** Nobody may wait for a painter who does not answer. */
  private give(why: Trouble) {
    this.gone = why === 'lost' || why === 'browser'
    if (this.gone) this.refuse()
    this.events.failed?.(why)
  }
  private refuse() {
    const all = [...this.waiting.values()]
    this.waiting.clear()
    for (const w of all) w.no(new Error('The painter does not answer'))
  }

  private receive(m: FromEngine) {
    this.met = true
    this.silent = 0
    this.patience = m.type === 'warming' ? WARMING : PATIENCE
    if (m.type === 'pong') {
      this.rest()
      if (this.told) setTimeout(() => { if (!this.dog) this.watch() }, 1000)
      return
    }
    this.heard = performance.now()
    if (m.type === 'at') { this.at = this.waiting.get(m.id)?.marks ?? null; return }
    if (m.type !== 'failed') this.gone = false
    if (m.type === 'ready') { if (this.begun) this.events.back?.(); this.begun = true }
    else if (m.type === 'painted') this.events.painted?.(m)
    else if (m.type === 'seen') this.events.seen?.(m.things, !!m.rubbed)
    else if (m.type === 'pace') this.events.pace?.(m.ms, m.quality)
    else if (m.type === 'failed') this.give(m.reason)
    else if (m.type === 'still') {
      this.at = null
      const w = this.waiting.get(m.id)
      this.waiting.delete(m.id)
      if (!w) m.bitmap?.close() // nobody waits for it any more
      else if (m.error) w.no(new Error(m.error)); else w.ok(m)
    }
  }

  size(width: number, height: number) { this.tell(this.holds.size = { type: 'size', width, height }) }
  style(artist: ArtistId, mode?: string, cut = false) {
    this.tell(this.holds.style = { type: 'style', artist, mode, cut })
    if (!this.sick || cut) return
    // somebody who was told that the painter had to stop picks another hand: it may get along with this drawing
    this.bad = this.bad.filter((b) => !same(b, this.drawing))
    this.lay(true)
  }
  prepare(artist: ArtistId, mode?: string) { this.tell({ type: 'prepare', artist, mode }) }
  marks(marks: readonly Mark[], instant = false) {
    this.drawing = marks.slice()
    this.lay(instant)
  }
  /** Lay the drawing before the painter. Only marks it does not have go over: a mark never changes, it is replaced. */
  private lay(instant: boolean) {
    const { drawing, there, sick } = this, most = Math.min(there.length, drawing.length)
    this.sick = this.known(drawing)
    if (this.sick) { this.visible(this.on); this.events.failed?.('stuck'); return }
    let keep = 0
    while (keep < most && there[keep] === drawing[keep]) keep++
    this.there = drawing
    this.tell({ type: 'marks', keep, marks: drawing.slice(keep), instant })
    if (!sick) return
    // the painter may look again; told its hand once more, it says when there is something to see
    if (this.holds.style) this.tell({ ...this.holds.style, cut: true })
    this.visible(this.on)
  }
  private known(marks: readonly Mark[]) { return this.bad.some((b) => same(b, marks)) }
  live(mark: Mark | null, mirror = false) { this.tell({ type: 'live', mark, mirror }) }
  more(pts: Float32Array) { this.tell({ type: 'more', pts }, [pts.buffer]) }
  drag(x: number, y: number) { this.tell({ type: 'drag', x, y }) }
  options(o: { imagination?: number; alive?: boolean; calm?: boolean; ignore?: string[] }) {
    this.holds.options = { ...this.holds.options, type: 'options', ...o }
    this.tell({ type: 'options', ...o })
  }
  visible(on: boolean) { this.on = on; this.tell({ type: 'visible', on: on && !this.sick }) }

  private ask(what: (id: number) => ToEngine, transfer?: Transferable[], drawing?: Drawing) {
    if (this.gone || (drawing && this.known(drawing.marks))) return Promise.reject(new Error('The painter does not answer'))
    const id = this.nextId++, asked = performance.now()
    // whoever hangs has been replaced by then; this is for a painter who is there and yet has no answer
    const look = () => { if (this.waiting.has(id)) { if (performance.now() - Math.max(asked, this.heard) > this.patience + 3 * LOOK) this.refuse(); else setTimeout(look, 2 * LOOK) } }
    setTimeout(look, PATIENCE)
    return new Promise<Still>((ok, no) => { this.waiting.set(id, { ok, no, marks: drawing?.marks }); this.tell(what(id), transfer) })
  }
  private still(as: 'bitmap' | 'png' | 'jpeg', r: StillRequest) { return this.ask((id) => ({ type: 'still', id, as, ...r }), undefined, r.drawing) }
  async bitmap(r: StillRequest): Promise<ImageBitmap> { return (await this.still('bitmap', r)).bitmap! }
  async image(r: StillRequest, as: 'png' | 'jpeg' = 'png'): Promise<Blob> { return (await this.still(as, r)).blob! }
  /** A JPEG of at most `most` bytes for the cards that other sites make of a link. */
  async card(r: Omit<StillRequest, 'width' | 'height'> & { most: number }): Promise<Blob> { return (await this.still('jpeg', { ...r, card: true, width: 0, height: 0 })).blob! }
  /** The painting, and the drawing it was made from. */
  async pair(r: StillRequest & { paper: number }): Promise<{ painting: Blob; paper: Blob }> { const { blob, paper } = await this.still('jpeg', r); return { painting: blob!, paper: paper! } }

  /** Begin a film. The live picture rests until its `end`; what it is told meanwhile it shows afterwards. */
  reel(of: ReelRequest): Reel {
    this.tell({ type: 'reel', of })
    return {
      next: async (dt, add, live, into) => (await this.ask((id) => ({ type: 'frame', id, dt, add, live, into }), into && [into])).pixels!,
      end: () => this.tell({ type: 'reel', of: null }),
    }
  }

  dispose() { this.rest(); this.worker?.terminate(); this.worker = null; this.refuse() }
}
