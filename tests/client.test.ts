/** A painter who hangs is replaced, and nobody waits for one. The workers here are played: they answer until they are shown a drawing that is too much for them. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Engine } from '../src/engine/client.ts'
import type { FromEngine, ToEngine, Trouble } from '../src/engine/protocol.ts'
import type { Mark } from '../src/engine/types.ts'

type Marks = Extract<ToEngine, { type: 'marks' }>
const line = (x: number): Mark => ({ t: 'pencil', c: 0x222222, s: 4, o: 1, p: [x, 10, 0.5, x + 50, 60, 0.5] })
const house = [line(1), line(2)], trap = [line(66), line(67)], harmless = [line(5)]
const hard = (marks: readonly Mark[]) => marks.some((m) => m.p[0] === 66)

class Painter {
  static all: Painter[] = []
  onmessage: ((e: { data: FromEngine }) => void) | null = null
  onerror: (() => void) | null = null
  readonly heard: ToEngine[] = []
  ended = false
  /** how long the first picture in a new hand takes, in ms */
  static shaders = 0
  private hangs = false
  private on = false
  private hand = ''
  private painted = ''
  private busy: ToEngine[] | null = null
  private marks: Mark[] = []
  constructor() { Painter.all.push(this) }
  private say(m: FromEngine) { setTimeout(() => { if (!this.ended) this.onmessage?.({ data: m }) }, 1) }
  postMessage(m: ToEngine) {
    if (this.ended || this.hangs) return
    if (this.busy) { this.busy.push(m); return }
    this.heard.push(structuredClone(m))
    if (m.type === 'canvas') this.say({ type: 'ready' })
    if (m.type === 'ping') this.say({ type: 'pong' })
    if (m.type === 'visible') this.on = m.on
    if (m.type === 'marks') this.marks = [...this.marks.slice(0, m.keep ?? 0), ...m.marks]
    if (m.type === 'style') { this.hand = m.artist; if (m.cut) this.painted = '' }
    if (['marks', 'visible', 'style'].includes(m.type) && this.on && this.hand) this.paint()
    if (m.type === 'still') {
      this.say({ type: 'at', id: m.id })
      if (hard(m.drawing.marks)) this.hangs = true; else this.say({ type: 'still', id: m.id, blob: new Blob(['a picture']) })
    }
  }
  private paint() {
    if (hard(this.marks)) { this.hangs = true; return }
    this.say({ type: 'seen', things: [] })
    if (this.painted === this.hand) return
    this.painted = this.hand
    this.say({ type: 'warming' })
    this.busy = []
    setTimeout(() => {
      const missed = this.busy!
      this.busy = null
      this.say({ type: 'painted', artist: this.hand as 'monet', mode: '' })
      for (const m of missed) this.postMessage(m)
    }, Painter.shaders)
  }
  terminate() { this.ended = true }
  told<K extends ToEngine['type']>(type: K) { return this.heard.filter((m): m is Extract<ToEngine, { type: K }> => m.type === type) }
}
class Canvas {
  static wall: Canvas | null = null
  given = false
  transferControlToOffscreen() { if (this.given) throw new Error('A canvas can be given away only once'); this.given = true; return { canvas: true } }
  cloneNode() { return new Canvas() }
  replaceWith(next: Canvas) { if (Canvas.wall === this) Canvas.wall = next }
}
beforeEach(() => {
  vi.useFakeTimers()
  Painter.all = []
  Painter.shaders = 0
  vi.stubGlobal('Worker', Painter)
  vi.stubGlobal('OffscreenCanvas', class {})
  vi.stubGlobal('HTMLCanvasElement', Canvas)
})
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals() })

const still = (marks: Mark[]) => ({ drawing: { v: 1 as const, marks: structuredClone(marks) }, artist: 'monet' as const, width: 100, height: 80 })
/** a visitor's page, with everything told that a page tells */
function page(marks: Mark[]) {
  const troubles: Trouble[] = [], back = vi.fn(), painted = vi.fn(), canvas = Canvas.wall = new Canvas(), engine = new Engine(canvas as unknown as HTMLCanvasElement, { failed: (t) => { troubles.push(t) }, back, painted })
  engine.size(640, 512)
  engine.options({ imagination: 0.5, alive: true })
  engine.options({ calm: true })
  engine.style('picasso', 'blue')
  engine.marks(marks, true)
  engine.visible(true)
  return { engine, troubles, back, painted }
}
const over = 30_000

describe('marks on their way to the painter', () => {
  it('are sent only once', async () => {
    const { engine } = page(house), [first, second] = house, third = line(3)
    await vi.advanceTimersByTimeAsync(100)
    engine.marks([first!, second!, third])
    engine.marks([first!, second!])
    engine.marks([second!])
    engine.marks([second!])
    expect(Painter.all[0]!.told('marks').map((m: Marks) => [m.keep, m.marks.map((k) => k.p[0])])).toEqual([[0, [1, 2]], [2, [3]], [2, []], [0, [2]], [1, []]])
  })
})

describe('a painter who hangs', () => {
  it('over a picture for the wall is replaced, and the picture is refused from then on', async () => {
    const { engine, troubles, back } = page(house), lost = expect(engine.image(still(trap))).rejects.toThrow('does not answer')
    await vi.advanceTimersByTimeAsync(over)
    await lost
    const [one, two] = Painter.all
    expect([Painter.all.length, one!.ended, two!.ended]).toEqual([2, true, false])
    expect(back).toHaveBeenCalledOnce()
    // the next one knows all that was told before, on a canvas of its own that hangs in the same place
    expect(two!.told('size')[0]).toMatchObject({ width: 640, height: 512 })
    expect(two!.told('options')[0]).toEqual({ type: 'options', imagination: 0.5, alive: true, calm: true })
    expect(two!.told('style')[0]).toMatchObject({ artist: 'picasso', mode: 'blue' })
    expect(two!.told('marks')[0]).toMatchObject({ keep: 0, marks: house, instant: true })
    expect(two!.told('visible').at(-1)).toEqual({ type: 'visible', on: true })
    expect(Canvas.wall).toBe(engine.canvas)
    // the same drawing does not reach it, whoever asks; others do
    await expect(engine.pair({ ...still(trap), paper: 50 })).rejects.toThrow('does not answer')
    expect(two!.told('still')).toEqual([])
    const fine = engine.image(still(harmless))
    await vi.advanceTimersByTimeAsync(10)
    expect(await (await fine).text()).toBe('a picture')
    expect(troubles).toEqual([])
  })
  it('over the drawing on the paper is replaced, and rests until the drawing is another one', async () => {
    const { engine, troubles, painted } = page(house)
    await vi.advanceTimersByTimeAsync(100)
    engine.marks(trap)
    await vi.advanceTimersByTimeAsync(over)
    const two = Painter.all[1]!
    expect(troubles).toEqual(['stuck'])
    expect(two.told('marks')).toEqual([])
    expect(two.told('visible').every((m) => !m.on)).toBe(true)
    // a stroke that was under way meanwhile, or any other: nothing of the drawing is lost
    painted.mockClear()
    engine.marks([...harmless, ...house])
    expect(two.told('marks')).toMatchObject([{ keep: 0, marks: [...harmless, ...house] }])
    await vi.advanceTimersByTimeAsync(over)
    expect(two.told('style').at(-1)).toMatchObject({ artist: 'picasso', cut: true })
    expect(two.told('visible').at(-1)).toEqual({ type: 'visible', on: true })
    expect(painted).toHaveBeenCalled()
    expect(Painter.all.length).toBe(2)
    // and back to the one that was too much, with Undo: said at once, not tried again
    engine.marks(trap)
    expect(troubles).toEqual(['stuck', 'stuck'])
    await vi.advanceTimersByTimeAsync(over)
    expect(Painter.all.length).toBe(2)
  })
  it('gets another try with the same drawing when somebody picks another artist', async () => {
    const { engine, troubles } = page(trap)
    await vi.advanceTimersByTimeAsync(over)
    expect([Painter.all.length, troubles]).toEqual([2, ['stuck']])
    engine.style('monet', 'sunrise', true) // a page that opens is no such wish
    expect(Painter.all[1]!.told('marks')).toEqual([])
    engine.style('vangogh', 'arles')
    expect(Painter.all[1]!.told('marks')).toMatchObject([{ keep: 0, marks: trap }])
  })
  it('is replaced three times and no more', async () => {
    const { engine, troubles } = page(house)
    for (let i = 0; i < 6; i++) { engine.image(still([...trap, line(100 + i)])).catch(() => {}); await vi.advanceTimersByTimeAsync(over) }
    expect(Painter.all.length).toBe(4)
    expect(Painter.all.every((p) => p.ended)).toBe(true)
    expect(troubles).toEqual(['lost'])
    await expect(engine.image(still(harmless))).rejects.toThrow('does not answer')
  })
})

describe('a painter who is there', () => {
  it('is never replaced, however long nothing is asked of it', async () => {
    const { engine, troubles } = page(house)
    for (let i = 0; i < 10; i++) { engine.marks([...house, line(200 + i)]); await vi.advanceTimersByTimeAsync(over) }
    expect(Painter.all.length).toBe(1)
    expect(troubles).toEqual([])
    // and is not asked all the time either
    expect(Painter.all[0]!.told('ping').length).toBeLessThan(25)
  })
  it('may take two minutes for its first shaders, but not for ever', async () => {
    Painter.shaders = 120_000
    const { engine, troubles, painted } = page(house), wanted = engine.image(still(harmless))
    await vi.advanceTimersByTimeAsync(over)
    engine.marks([...house, line(3)])
    await vi.advanceTimersByTimeAsync(121_000 - over)
    expect(painted).toHaveBeenCalledOnce()
    expect(await (await wanted).text()).toBe('a picture')
    expect(Painter.all[0]!.told('marks').at(-1)).toMatchObject({ keep: 2, marks: [line(3)] })
    expect([Painter.all.length, troubles]).toEqual([1, []])
    Painter.shaders = 1e8
    engine.style('monet', undefined, true)
    await vi.advanceTimersByTimeAsync(160_000)
    expect([Painter.all.length, troubles]).toEqual([2, ['stuck']])
  })
})

describe('an engine that is thrown away', () => {
  it('leaves no picture waiting for ever', async () => {
    const { engine } = page(house), wanted = expect(engine.image(still(harmless))).rejects.toThrow('does not answer')
    engine.dispose()
    await wanted
  })
})
