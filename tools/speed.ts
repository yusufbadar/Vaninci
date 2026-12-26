/** The page for tools/speed.mjs: the studio's own paper and painter, side by side, with a clock on everything that passes between them. */
import '../src/styles/tokens.css'
import { Engine } from '../src/engine/client.ts'
import type { ArtistId, Mark } from '../src/engine/types.ts'
import { Board } from '../src/studio/board.ts'
import type { Frame, Jobs } from './speed-worker.ts'

/** The same clock as the painter's thread. */
const wall = () => performance.timeOrigin + performance.now()
const sent: { type: string; at: number }[] = [], events: { hand: number; from: number; to: number; frame: number }[] = [], jams: number[] = []

let thread: Worker, count = 0
const waiting = new Map<number, [(v: unknown) => void, (e: Error) => void]>(), post = Worker.prototype.postMessage as (this: Worker, m: { type?: string }, o?: unknown) => void
Worker.prototype.postMessage = function (this: Worker, m: { type?: string }, o?: unknown) {
  if (!thread) { thread = this; thread.addEventListener('message', ({ data }) => { const w = waiting.get(data?.speed); if (w) { waiting.delete(data.speed); if (data.no) w[1](new Error(data.no)); else w[0](data.ok) } }) }
  const at = wall()
  post.call(this, m, o)
  if (m.type) sent.push({ type: m.type, at })
}
const ask = <K extends keyof Jobs>(speed: K, o?: Parameters<Jobs[K]>[0]) => new Promise((ok, no) => { waiting.set(++count, [ok, no]); post.call(thread, { speed, id: count, o } as object) }) as Promise<Awaited<ReturnType<Jobs[K]>>>

new PerformanceObserver((l) => { for (const e of l.getEntries()) jams.push(e.duration) }).observe({ type: 'longtask' })
const [paper, wallside] = ['paper', 'painting'].map((id) => document.getElementById(id)!), canvas = document.createElement('canvas')
wallside!.append(canvas)
const engine = new Engine(canvas, { failed: (why) => console.error('the painter says', why) })
engine.size(1280, 1024)
const board = new Board(paper!, { tool: 'pencil', color: 0x111111, size: 4, opacity: 1, mirror: false }, {
  live: (m, mirror) => engine.live(m, mirror), more: (p) => engine.more(p), drag: (x, y) => engine.drag(x, y), change: (marks, why) => engine.marks(marks, why === 'load'),
})
// first and last to hear of the pen: in between the board has told the painter, and in the event of the frame it has drawn
for (const type of ['pointermove', 'pointerrawupdate'] as const) {
  addEventListener(type, (e) => { events.push({ hand: performance.timeOrigin + e.timeStamp, from: wall(), to: 0, frame: 0 }) }, true)
  addEventListener(type, () => { const e = events.at(-1)!; e.to = wall(); if (type === 'pointermove') requestAnimationFrame(() => { e.frame = wall() }) })
}

export interface Seen { sent: typeof sent; events: typeof events; jams: number[]; got: number[]; frames: Frame[] }
Object.assign(globalThis, {
  speed: {
    ask,
    show(marks: Mark[], artist: ArtistId, mode?: string) { engine.style(artist, mode, true); board.load(marks, { undoable: false }) },
    /** everything since it was asked last */
    // what was sent before the question arrives before it, so both lists are equally long
    seen: async (): Promise<Seen> => { const mine = { sent: sent.splice(0), events: events.splice(0), jams: jams.splice(0) }; return { ...(await ask('log')), ...mine } },
  },
})
