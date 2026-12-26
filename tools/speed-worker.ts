/** The painter's thread for tools/speed.mjs: the real one with a clock on all that comes in and all that goes out, and each step alone when asked. */
import '../src/engine/worker.ts'
import { interpret } from '../src/engine/interpret.ts'
import { Painter } from '../src/engine/painter.ts'
import { analyze } from '../src/engine/scene/analyze.ts'
import type { Style } from '../src/engine/style.ts'
import { loadStyle } from '../src/engine/styles/index.ts'
import type { ArtistId, Mark } from '../src/engine/types.ts'

/** The same clock as the page's. */
const wall = () => performance.timeOrigin + performance.now()
/** What the graphics chip needed is known a few frames later. */
interface Timer { TIME_ELAPSED_EXT: number }
const timerOf = (gl: WebGL2RenderingContext) => gl.getExtension('EXT_disjoint_timer_query_webgl2') as Timer | null

/* ------------------------------------------------------------------ the real painter, watched */

export interface Frame { from: number; to: number; /** how many messages it knew */ told: number; gpu: number }
const log = { got: [] as number[], frames: [] as Frame[] }
let live: { gl: WebGL2RenderingContext; timer: Timer | null } | null = null
const context = OffscreenCanvas.prototype.getContext as (this: OffscreenCanvas, kind: string, o?: unknown) => unknown
OffscreenCanvas.prototype.getContext = function (this: OffscreenCanvas, kind: string, o?: unknown) {
  const c = context.call(this, kind, o)
  if (kind === 'webgl2' && c) live ??= { gl: c as WebGL2RenderingContext, timer: timerOf(c as WebGL2RenderingContext) }
  return c
} as typeof OffscreenCanvas.prototype.getContext

const open: { query: WebGLQuery; frame: Frame }[] = [], next = self.requestAnimationFrame.bind(self)
self.requestAnimationFrame = (f) => next((now) => {
  const { gl, timer } = live ?? {}
  while (gl && open.length && gl.getQueryParameter(open[0]!.query, gl.QUERY_RESULT_AVAILABLE)) { const { query, frame } = open.shift()!; frame.gpu = gl.getQueryParameter(query, gl.QUERY_RESULT) / 1e6; gl.deleteQuery(query) }
  const frame: Frame = { from: wall(), to: 0, told: log.got.length, gpu: 0 }, query = gl && timer ? gl.createQuery() : null
  if (query) gl!.beginQuery(timer!.TIME_ELAPSED_EXT, query)
  f(now)
  if (query) { gl!.endQuery(timer!.TIME_ELAPSED_EXT); open.push({ query, frame }) }
  frame.to = wall()
  log.frames.push(frame)
})

/* ------------------------------------------------------------------ each step alone */

let gl: WebGL2RenderingContext, timer: Timer | null, painter: Painter, style: Style, mode: string, before: Mark[], own: Mark, restyle = 0
const W = 1280, H = 1024
const timed = <T>(f: () => T): [T, number] => { const t = performance.now(), v = f(); return [v, performance.now() - t] }

/** How long it keeps the processor, and then the graphics chip. */
async function painted(f: () => void) {
  const query = timer && gl.createQuery()
  if (query) gl.beginQuery(timer!.TIME_ELAPSED_EXT, query)
  const [, paint] = timed(f)
  let chip = 0
  if (query) {
    gl.endQuery(timer!.TIME_ELAPSED_EXT)
    gl.flush()
    for (let i = 0; i < 3000 && !gl.getQueryParameter(query, gl.QUERY_RESULT_AVAILABLE); i++) await new Promise((r) => setTimeout(r, 1))
    chip = gl.getQueryParameter(query, gl.QUERY_RESULT) / 1e6
    gl.deleteQuery(query)
  }
  return { paint, chip }
}
async function step(marks: Mark[], growing: Mark[], first = false) {
  restyle = 0
  const [, read] = timed(() => analyze({ v: 1, marks }, { live: growing })), [picture, rest] = timed(() => interpret({ v: 1, marks }, style, { mode, live: growing }))
  return { read, compose: rest - restyle, 'own share': restyle, ...(await painted(() => { painter.show(picture, first); painter.frame(first ? 10 : 1 / 60, 1, W, H) })) }
}
/** the stroke under the pen after a part of its way */
const grown = (part: number): Mark => ({ ...own, p: own.p.slice(0, 3 * Math.max(2, Math.round((part * own.p.length) / 3))) })
const known = new Set<Style>(), size = (w: number, h: number) => Object.assign(gl.canvas, { width: w, height: h })
let moved = 0

const jobs = {
  /** a drawing nobody has seen before, all but its last long stroke */
  async first(o: { marks: Mark[]; artist: ArtistId; mode?: string }) {
    if (!painter) {
      gl = new OffscreenCanvas(W, H).getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' }) as WebGL2RenderingContext
      timer = timerOf(gl)
      painter = new Painter(gl)
    }
    style = await loadStyle(o.artist)
    mode = o.mode ?? style.modes[0]!.id
    const { compose } = style
    if (compose && !known.has(style)) { known.add(style); style.compose = (...a) => { const [v, ms] = timed(() => compose.apply(style, a)); restyle += ms; return v } }
    painter.setStyle(style, mode)
    const last = o.marks.findLastIndex((m) => m.t !== 'fill' && m.p.length > 24)
    own = o.marks[last]!
    before = o.marks.filter((_, i) => i !== last)
    return step(before, [], true)
  },
  grows: (o: { part: number }) => step(before, [grown(o.part)]),
  ends: () => step([...before, own], []),
  /** the finished painting drifts, at a size of its own */
  async drifts({ w, h, many }: { w: number; h: number; many: number }) {
    if (!style.alive) return null
    const all = []
    size(w, h)
    for (let i = 0; i < many + 3; i++) all.push(await painted(() => painter.frame(i ? 1 / 30 : 10, 2 + i / 30, w, h)))
    size(W, H)
    return all.slice(3)
  },
  /** whole pictures. Every one lies a little further to the right, so that nothing an artist keeps from the last one helps with the next */
  async anew({ w, h, many }: { w: number; h: number; many: number }) {
    const all = []
    size(w, h)
    for (let i = 0; i < many + 1; i++) {
      const by = ++moved * 0.7, marks = [...before, own].map((m) => ({ ...m, p: m.p.map((v, k) => (k % 3 ? v : v + by)) })), picture = interpret({ v: 1, marks }, style, { mode })
      all.push(await painted(() => { painter.show(picture, true); painter.frame(10, 2, w, h) }))
    }
    size(W, H)
    return all.slice(1)
  },
  /** until a picture stands that knows everything the page has told */
  async stands() { while (log.frames.at(-1)?.told !== log.got.length || !log.got.length) await new Promise((r) => setTimeout(r, 20)) },
  /** what happened since it was asked last */
  log: () => { const out = { ...log }; log.got = []; log.frames = []; return out },
}
export type Jobs = typeof jobs

// the thread's first file sends for the painter, and that takes the place at the door later: so this one stands before the door
let real = self.onmessage as ((e: MessageEvent) => void) | null
self.onmessage = null
Object.defineProperty(self, 'onmessage', { get: () => real, set: (f) => { real = f } })
self.addEventListener('message', async (e: MessageEvent) => {
  const { speed, id, o } = e.data as { speed?: keyof Jobs; id: number; o: never }
  if (!speed) { real?.call(self, e); log.got.push(wall()); return }
  try { postMessage({ speed: id, ok: await jobs[speed](o) }) } catch (err) { postMessage({ speed: id, no: err instanceof Error ? err.stack : String(err) }) }
})
