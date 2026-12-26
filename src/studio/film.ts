/**
 * A short film for friends: the doodle draws itself, and the painting grows under it. Nothing is filmed off the screen.
 * The film is painted picture by picture with a clock of its own, so it runs as smoothly from a slow telephone as from a
 * fast computer, and nothing on the page has to move for it. It is made on this device and goes nowhere by itself.
 */
import { master } from '../app/masters.ts'
import { painter } from '../app/painter.ts'
import { name } from '../engine/card.ts'
import type { ArtistId, Drawing, Mark } from '../engine/types.ts'
import { perform } from './board.ts'
import { mp4, type Shot } from './mp4.ts'
import { Paper } from './raster.ts'

/** Four to five, the tallest picture that every feed shows whole. Even numbers, because encoders count in pairs. */
export const FILM = { width: 1080, height: 1350, rate: 30, bits: 8e6 }
/** The painting fills the width; the sheet hangs in the white above it, as far from the edges as from the painting. */
export const PAINTING = { x: 0, y: 486, w: 1080, h: 864 }
export const SHEET = { x: 543, y: 47, w: 490, h: 392 }

/* ---------------------------------------------------------------- when */

/** The pace of "Watch it being made". */
const SPEED = 1.4
/** In ms: the empty sheet, the longest that drawing may take, the finished painting (whose last strokes need half a second to dry). */
const BEFORE = 450, MOST = 9000, AFTER = 2500

export interface Plan {
  /** of the film, in ms */
  length: number
  /** where the pen is in its work, at a moment of the film */
  pen(ms: number): number
}
/** `work`: how long a hand needs for the drawing. What takes too long is drawn at a hand's pace first and last, and time flies in between. */
export function plan(work: number): Plan {
  const long = Math.min(work, MOST), over = work - long
  return { length: BEFORE + long + AFTER, pen: (ms) => { const t = Math.min(1, Math.max(0, (ms - BEFORE) / long)); return t * long + over * t ** 3 * (t * (6 * t - 15) + 10) } }
}

/** Lets the page go on for a moment. Not a timer: those crawl in a hidden tab. */
const breathe = () => new Promise<void>((r) => { const { port1, port2 } = new MessageChannel(); port1.onmessage = () => { port1.close(); r() }; port2.postMessage(0) })

/** How long a hand needs for these marks, in ms. */
export async function work(marks: readonly Mark[], signal?: AbortSignal): Promise<number> {
  const nobody = () => {}, draw = perform(marks, SPEED, { begin: nobody, more: nobody, drag: nobody, end: nobody })
  let ms = 0
  for (let since = performance.now(); !draw(ms); ms += 40) if (performance.now() - since > 8) { await breathe(); signal?.throwIfAborted(); since = performance.now() }
  return ms
}

/**
 * Says how many whole seconds are left, whenever another picture is done (`share`: how much of the film there is, 0 to 1;
 * `ms`: the time). Null while it is too early to tell or there is nothing new to say. A single picture that took very long,
 * because the painter had to fetch something, does not count; and the number goes up only when it was quite wrong.
 */
export function countdown(): (share: number, ms: number) => number | null {
  let first = -1, from = 0, last = 0, worst = 0, n = 0, said = Infinity
  return (share, ms) => {
    if (first < 0) { first = last = ms; from = share; return null }
    worst = Math.max(worst, ms - last)
    last = ms
    if (++n < 12 || ms - first < 400) return null
    const each = (ms - first - worst) / (n - 1), s = Math.max(1, Math.round((each * n * (1 - share)) / (share - from) / 1000))
    return s < said || s > said + 2 ? said = s : null
  }
}

/* ---------------------------------------------------------------- cameras */

/** Whatever is on its canvas can be filmed. */
interface Camera {
  canvas: HTMLCanvasElement | OffscreenCanvas
  /** Films it. Says at what moment of the film, in ms, the next picture will be. */
  take(): Promise<number>
  done(): Promise<Blob>
  stop(): void
}

/** H.264, the finest first. Every telephone and every chat plays it. */
const CODECS = ['avc1.640028', 'avc1.4d0028', 'avc1.42e028']
/** What the camera that films in real time writes: H.264 again, if it can. Plain video/mp4 says nothing about what is in it, so other browsers' WebM comes first. */
const TYPES = ['video/mp4;codecs=avc1.640028', 'video/mp4;codecs=avc1.42e028', 'video/mp4;codecs=avc1', 'video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/mp4', 'video/webm']
export const format = (can: (type: string) => boolean) => TYPES.find(can)

/** Throws once the same number has come too often. Counts looks, not seconds: a telephone that is put away stops both the encoder and us. */
function patience(looks: number): (sign: number) => void {
  let was = NaN, still = 0
  return (sign) => {
    if (sign !== was) { was = sign; still = 0 } else if (++still >= looks) throw new Error('The encoder does not answer')
  }
}
/** Waits for something as long as `sign` changes now and then. By itself an encoder that has gone silent would keep us waiting for good. */
export async function answered<T>(job: Promise<T>, sign: () => number, looks = 100, pause = 40): Promise<T> {
  const look = patience(looks), over = job.then(() => true, () => true)
  while (!(await Promise.race([over, new Promise<false>((r) => setTimeout(r, pause, false))]))) look(sign())
  return job
}

/** Lets an encoder catch up before it gets the next picture. */
async function room(encoder: VideoEncoder, looks = 100, broken = () => false): Promise<void> {
  const look = patience(looks)
  while (!broken() && encoder.encodeQueueSize > 3) {
    await new Promise((r) => { encoder.addEventListener('dequeue', r, { once: true }); setTimeout(r, 40) })
    look(encoder.encodeQueueSize)
  }
}

/** Some encoders make the first few pictures, take in four more and never answer again. */
const SAMPLE = 8
let chosen: VideoEncoderConfig | undefined
/** The finest H.264 that this browser really makes. All of them say that they can, so each has to show it first. */
export async function encoding(looks = 80): Promise<VideoEncoderConfig | null> {
  if (chosen) return chosen
  const { width, height, rate, bits } = FILM
  for (const codec of CODECS) {
    const c: VideoEncoderConfig = { codec, width, height, framerate: rate, bitrate: bits, latencyMode: 'quality', avc: { format: 'avc' } }
    if (!(await VideoEncoder.isConfigSupported(c).then((s) => s.supported, () => false))) continue
    let made = 0
    const encoder = new VideoEncoder({ output: () => { made++ }, error: () => {} })
    try {
      encoder.configure(c)
      const canvas = new OffscreenCanvas(width, height)
      canvas.getContext('2d', { alpha: false })
      for (let n = 0; n < SAMPLE; n++) {
        const picture = new VideoFrame(canvas, { timestamp: Math.round((n * 1e6) / rate) })
        try { encoder.encode(picture, { keyFrame: !n }) } finally { picture.close() }
        await room(encoder, looks)
      }
      await answered(encoder.flush(), () => made, looks)
      if (made === SAMPLE) return chosen = c
    } catch { /* the next one, then */ } finally { if (encoder.state !== 'closed') encoder.close() }
  }
  return null
}

/** Takes as long as it needs for every picture, and all of them are there in the end. */
async function patient(): Promise<Camera | null> {
  if (typeof VideoEncoder === 'undefined' || typeof OffscreenCanvas === 'undefined') return null
  const { width, height, rate } = FILM, config = await encoding()
  if (!config) return null
  const canvas = new OffscreenCanvas(width, height), shots: Shot[] = []
  let n = 0, known: VideoDecoderConfig | undefined, wrong: Error | null = null
  const encoder = new VideoEncoder({
    output: (chunk, about) => {
      known ??= about?.decoderConfig
      const data = new Uint8Array(chunk.byteLength)
      chunk.copyTo(data)
      shots.push({ data, key: chunk.type === 'key', at: Math.round((chunk.timestamp * rate) / 1e6) })
    },
    error: (e) => { wrong = e },
  })
  encoder.configure(config)
  return {
    canvas,
    async take() {
      const picture = new VideoFrame(canvas, { timestamp: Math.round((n * 1e6) / rate), duration: Math.round(1e6 / rate) })
      try { if (!wrong) encoder.encode(picture, { keyFrame: n % (2 * rate) === 0 }) } finally { picture.close() }
      await room(encoder, 100, () => !!wrong)
      if (wrong) throw wrong
      return (++n * 1000) / rate
    },
    async done() {
      await answered(encoder.flush(), () => shots.length)
      if (wrong || !known?.description || shots.length !== n) throw wrong ?? new Error('Pictures are missing')
      const d = known.description, setup = ArrayBuffer.isView(d) ? new Uint8Array(d.buffer as ArrayBuffer, d.byteOffset, d.byteLength) : new Uint8Array(d as ArrayBuffer)
      return mp4({ width, height, rate, setup, color: known.colorSpace, shots })
    },
    stop() { if (encoder.state !== 'closed') encoder.close() },
  }
}

/** Films in real time, where there is nothing better. It leaves out what happens while the page is hidden. */
async function quick(): Promise<Camera | null> {
  const canvas = document.createElement('canvas'), type = typeof MediaRecorder !== 'undefined' && 'captureStream' in canvas && format((t) => MediaRecorder.isTypeSupported(t))
  if (!type) return null
  canvas.width = FILM.width
  canvas.height = FILM.height
  const parts: Blob[] = [], off = new AbortController()
  let tape: MediaRecorder | null = null, end: Promise<void>, n = 0, zero = 0, hid = 0
  const look = () => {
    if (tape?.state === 'inactive') return
    if (document.hidden) { tape?.pause(); hid = performance.now() } else if (hid) { zero += performance.now() - hid; hid = 0; tape?.resume() }
  }
  const start = () => {
    tape = new MediaRecorder(canvas.captureStream(FILM.rate), { mimeType: type, videoBitsPerSecond: FILM.bits })
    tape.ondataavailable = (e) => { if (e.data.size) parts.push(e.data) }
    end = new Promise((ok, no) => { tape!.onstop = () => ok(); tape!.onerror = () => no(new Error('The recorder stopped')) })
    end.catch(() => {})
    tape.start()
    zero = performance.now()
    document.addEventListener('visibilitychange', look, { signal: off.signal })
    look()
  }
  return {
    canvas,
    async take() {
      // only now is there something to see: a tape that starts with an empty canvas starts black
      if (!tape) start()
      if (tape!.state === 'inactive') { await end; throw new Error('The recorder stopped') }
      n++
      do await new Promise(requestAnimationFrame); while (performance.now() - zero < (n * 1000) / FILM.rate - 4)
      return performance.now() - zero
    },
    async done() {
      tape!.stop()
      await answered(end, () => parts.length)
      off.abort()
      if (!parts.length) throw new Error('Nothing was recorded')
      return new Blob(parts, { type: tape!.mimeType || type })
    },
    stop() { off.abort(); if (tape && tape.state !== 'inactive') tape.stop(); tape?.stream.getTracks().forEach((t) => t.stop()) },
  }
}

/* ---------------------------------------------------------------- the film */

export interface Script {
  drawing: Drawing
  artist: ArtistId
  mode?: string
  imagination?: number
  signal: AbortSignal
  /** whole seconds until it is done, whenever that number changes */
  progress?: (seconds: number) => void
}

export async function film(s: Script): Promise<Blob> {
  s.signal.throwIfAborted()
  const length = plan(await work(s.drawing.marks, s.signal))
  for (const load of [patient, quick]) {
    const camera = await load()
    if (!camera) continue
    try {
      s.signal.throwIfAborted()
      return await shoot(s, length, camera)
    } catch (e) {
      // an encoder may promise more than it can do; the other camera is there for that
      if (s.signal.aborted || load === quick || (e as Error).name === 'PainterError') throw e
    } finally { camera.stop() }
  }
  throw new Error('This browser cannot film')
}

async function shoot({ drawing, artist, mode, imagination, signal, progress }: Script, { length, pen }: Plan, camera: Camera): Promise<Blob> {
  const { x, y, w, h } = PAINTING, paper = new Paper(), ctx = camera.canvas.getContext('2d', { alpha: false }) as CanvasRenderingContext2D
  const reel = painter().engine.reel({ artist, mode, imagination, not: drawing.not, width: w, height: h })
  let done: Mark[] = [], fresh: Mark[] = [], live: Mark | null = null, pixels: ArrayBuffer | undefined
  const draw = perform(drawing.marks, SPEED, {
    begin: (m, first) => { live = { ...m, p: first } },
    more: (p) => { for (const v of p) live!.p.push(v) },
    drag: (a, b) => { live!.p.splice(3, 3, a, b, 0.5) },
    end: (m) => { fresh.push(m); live = null },
  })
  try {
    const hang = title(ctx, artist), count = countdown()
    // on screen a heavy drawing appears bit by bit; a film has to wait for all of it
    paper.size(SHEET.w, SHEET.h)
    paper.finish()
    for (let at = 0, last = 0; at < length - 1; last = at, at = await camera.take()) {
      signal.throwIfAborted()
      draw(pen(at))
      if (fresh.length) { paper.show(done = [...done, ...fresh]); paper.finish() }
      if (live) paper.ink([live], null)
      pixels = await reel.next((at - last) / 1000, fresh, live, pixels).catch((e: Error) => { throw Object.assign(e, { name: 'PainterError' }) })
      fresh = []
      ctx.putImageData(new ImageData(new Uint8ClampedArray(pixels), w, h), x, y)
      hang(paper.view)
      const s = count(at / length, performance.now())
      if (s) progress?.(s)
    }
    return await camera.done()
  } finally { reel.end(); paper.dispose() }
}

/** Puts down all that stands still: white paper, our name, and whose manner it is. Returns how to hang the drawing beside it. */
function title(ctx: CanvasRenderingContext2D, artist: ArtistId): (sheet: CanvasImageSource) => void {
  const css = getComputedStyle(document.documentElement), token = (t: string) => css.getPropertyValue(t).trim()
  const { x, y, w, h } = SHEET, edge = FILM.width - x - w, room = x - 2 * edge, tall = 80
  ctx.fillStyle = token('--canvas-paper')
  ctx.fillRect(0, 0, FILM.width, FILM.height)
  name(ctx, edge - (7.4 * tall) / 64, y - (8.5 * tall) / 64, tall)
  const lines = ['In the manner of', master(artist).name], font = (size: number) => { ctx.font = `400 ${size}px ${token('--font-sans')}` }
  font(38)
  const size = Math.floor(38 * Math.min(1, room / Math.max(...lines.map((l) => ctx.measureText(l).width))))
  font(size)
  lines.forEach((l, i) => { ctx.fillStyle = token(i ? '--canvas-ink' : '--canvas-muted'); ctx.fillText(l, edge, y + h - 2 - (1 - i) * Math.round(size * 1.3)) })
  ctx.fillStyle = token('--canvas-paper')
  // two pixels wide, so that the line is still there when the film is shown small
  ctx.strokeStyle = token('--canvas-press')
  ctx.lineWidth = 2
  return (sheet) => {
    ctx.fillRect(x, y, w, h)
    ctx.save()
    ctx.beginPath()
    ctx.roundRect(x, y, w, h, 18)
    ctx.clip()
    ctx.drawImage(sheet, x, y)
    ctx.restore()
    ctx.beginPath()
    ctx.roundRect(x + 1, y + 1, w - 2, h - 2, 17)
    ctx.stroke()
  }
}
