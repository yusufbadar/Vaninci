import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { decode, encode } from '../src/engine/codec.ts'
import type { Mark, Tool } from '../src/engine/types.ts'
import { settle } from '../src/studio/history.ts'
import { extent, Paper, paintMarks, puffs, rope, sparse, type Ctx, type Puff } from '../src/studio/raster.ts'

const mark = (p: number[], t: Tool = 'pen', s = 6): Mark => ({ t, c: 0, s, o: 1, p })
/** Greatest distance from the points of one line to the other line. */
const apart = (a: number[], b: number[]) => {
  let worst = 0
  for (let i = 0; i < a.length; i += 3) {
    let best = Infinity
    for (let j = 3; j < b.length; j += 3) {
      const x = b[j - 3]!, y = b[j - 2]!, dx = b[j]! - x, dy = b[j + 1]! - y, l = dx * dx + dy * dy, t = l ? Math.max(0, Math.min(1, ((a[i]! - x) * dx + (a[i + 1]! - y) * dy) / l)) : 0
      best = Math.min(best, Math.hypot(a[i]! - x - dx * t, a[i + 1]! - y - dy * t))
    }
    worst = Math.max(worst, best)
  }
  return worst
}

describe('the line through the points', () => {
  it('goes through every point and keeps corners sharp', () => {
    const square = [100, 100, 0.5, 300, 100, 0.5, 300, 300, 0.5, 100, 300, 0.5]
    expect(rope(mark(square), 2)).toEqual(square)
  })

  it('makes a round thing round from few points', () => {
    const p: number[] = []
    for (let i = 0; i <= 14; i++) p.push(500 + Math.cos((i / 14) * Math.PI * 2) * 100, 400 + Math.sin((i / 14) * Math.PI * 2) * 100, 0.5)
    const r = rope(mark(p), 2)
    for (let i = 0; i < r.length; i += 3) expect(Math.abs(Math.hypot(r[i]! - 500, r[i + 1]! - 400) - 100)).toBeLessThan(0.6)
  })

  it('does not bow a straight run because a bend follows it', () => {
    const r = rope(mark([0, 400, 0.5, 400, 400, 0.5, 414, 404, 0.5, 426, 412, 0.5, 436, 424, 0.5]), 2)
    for (let i = 0; i < r.length && r[i]! < 380; i += 3) expect(Math.abs(r[i + 1]! - 400)).toBeLessThan(0.3)
  })

  it('does not move when the finished stroke is thinned', () => {
    const p: number[] = []
    for (let i = 0; i < 500; i++) { const t = i / 50; p.push(500 + Math.sin(t) * 200 + Math.sin(t * 7) * 6, 400 + Math.cos(t * 0.7) * 150, 0.5 + Math.sin(t * 2) * 0.2) }
    const raw = mark(p), kept = settle(raw)
    expect(kept.p.length).toBeLessThan(p.length / 3)
    expect(apart(rope(raw, 3), rope(kept, 3))).toBeLessThan(0.45)
    expect(apart(rope(kept, 3), rope(raw, 3))).toBeLessThan(0.45)
  })
})

describe('spray', () => {
  const at = (m: Mark) => { const out: Puff[] = []; puffs(m, 0, m.p.length / 3, out); return out }
  it('puts the same dots everywhere: under the pen, after lifting it, and in a shared copy', () => {
    const m = settle(mark([100, 100, 0.5, 100, 100, 0.5, 131.3, 118.7, 0.5, 200.1, 150.2, 0.5, 200.1, 150.2, 0.5], 'spray', 60))
    const copy = decode(encode({ v: 1, marks: [m] })).marks[0]!
    expect(at(copy)).toEqual(at(m))
    expect(at(settle(copy))).toEqual(at(m))
  })
  it('adds to what is there and never changes it', () => {
    const long = mark([100, 100, 0.5, 140, 100, 0.5, 140, 100, 0.5, 190, 160, 0.5, 400, 160, 0.5], 'spray', 60), all = at(long), grown: Puff[] = []
    let count = 0
    for (let n = 0; n < 5; n++) count = puffs({ ...long, p: long.p.slice(0, n * 3 + 3) }, n, n + 1, grown, count)
    expect(grown).toEqual(all)
    expect(count).toBe(all.length)
  })
  it('gives every burst of an honest stroke, and a mark made to be endless only so many', () => {
    const run = (s: number, times: number) => at(mark(Array.from({ length: times }, (_, i) => [i % 2 ? 1000 : 0, i % 2 ? 800 : 0, 0.5]).flat(), 'spray', s)).length
    const step = (s: number) => Math.max(2, s * 0.11), all = (s: number, times: number) => 1 + (times - 1) * Math.ceil(1280.6 / step(s))
    // back and forth across the whole paper, thirty times with the usual can and with the widest
    for (const s of [30, 99, 220]) expect(run(s, 31), `${s}`).toBe(all(s, 31))
    for (const s of [2, 40, 99, 400]) expect(run(s, 390), `${s}`).toBeLessThan(45_000)
    expect(run(2, 390)).toBeLessThan(all(2, 390) / 5)
  })
  it('differs from stroke to stroke and leaves no gaps in a quick one', () => {
    const a = at(mark([100, 100, 0.5, 900, 100, 0.5], 'spray', 60)), b = at(mark([104, 100, 0.5, 904, 100, 0.5], 'spray', 60))
    expect(a.map((p) => p.turn)).not.toEqual(b.map((p) => p.turn))
    for (let i = 1; i < a.length; i++) expect(Math.hypot(a[i]!.x - a[i - 1]!.x, a[i]!.y - a[i - 1]!.y)).toBeLessThan(12)
  })
})

describe('where the ink is', () => {
  it('knows the box a mark can touch, for any tool', () => {
    for (const t of ['pencil', 'pen', 'brush', 'marker', 'spray', 'eraser', 'line', 'rect', 'ellipse', 'triangle', 'star'] as Tool[]) {
      const b = extent(mark([200, 300, 0.5, 400, 350, 1], t, 40))
      expect(b.x, t).toBeLessThanOrEqual(180)
      expect(b.y, t).toBeLessThanOrEqual(280)
      expect(b.x + b.w, t).toBeGreaterThanOrEqual(420)
      expect(b.y + b.h, t).toBeGreaterThanOrEqual(370)
      expect(b.w * b.h, t).toBeLessThan(400 * 250)
    }
  })
})

/** What setTransform() was last given; a small sheet lies somewhere on the page, and has to know where. */
const placed = (own: Record<string, unknown>, given: unknown[]) => { const [a, b, , , e, f] = given as number[]; own.place = given.length > 1 ? { a, b, e, f } : given[0] }
const place = (own: Record<string, unknown>) => own.place ?? { a: 1, b: 0, e: 0, f: 0 }

/** There are no canvases here. These only count what they are asked for. */
describe('how much work a drawing is', () => {
  let asked: Record<string, number> = {}, refuse = false, wide = 1000
  const context = (canvas: object) => new Proxy({ canvas } as Record<string, unknown>, {
    get: (own, key: string) => own[key] ?? ((...given: unknown[]) => {
      asked[key] = (asked[key] ?? 0) + 1
      if (key === 'setTransform') placed(own, given)
      if (key === 'getTransform') return place(own)
      if (key === 'createPattern') { if (refuse) throw new Error('no memory'); return { setTransform: () => {} } }
      return undefined
    }),
  }) as unknown as Ctx
  class Canvas extends EventTarget { width: number; height: number; constructor(w: number, h: number) { super(); this.width = w; this.height = h } getContext() { return context(this) } }
  class Picture { data: Uint8ClampedArray; constructor(w: number, h: number) { this.data = new Uint8ClampedArray(w * h * 4) } }
  beforeEach(() => { asked = {}; refuse = false; for (const [name, v] of Object.entries({ OffscreenCanvas: Canvas, ImageData: Picture, DOMMatrix: Object, Path2D: class { moveTo() {} lineTo() {} } })) vi.stubGlobal(name, v) })
  afterEach(() => { vi.unstubAllGlobals() })
  /** Every drawing gets a width of its own: what was made for one is of no use to the next. */
  const paint = (marks: Mark[]) => { asked = {}; paintMarks(context(new Canvas(wide, wide)), marks, wide++); return asked }
  const short = (i: number, t: Tool, s: number): Mark => ({ t, c: i * 4099, s, o: 1, p: [100 + i, 100, 0.5, 130 + i, 120, 0.5, 170 + i, 110, 0.5] })
  const some = (n: number, make: (i: number) => Mark) => Array.from({ length: n }, (_, i) => make(i))

  it('takes one paper for pencils of every colour, and one set of dots for cans of every colour', () => {
    expect(paint(some(200, (i) => short(i, 'pencil', 6))).createPattern).toBe(2)
    expect(paint(some(200, (i) => short(i, 'spray', 60))).putImageData).toBeLessThanOrEqual(6)
  })
  it('makes do with a few cans for all sizes', () => {
    const one = paint([short(0, 'spray', 60)]).putImageData!
    expect(paint(some(400, (i) => short(i, 'spray', 30 + i / 2))).putImageData).toBeLessThan(one * 60)
  })
  it('draws a stroke without its grain when the browser has none to give', () => {
    const line = [short(1, 'pencil', 6)], usual = paint(line)
    refuse = true
    expect(paint(line)).toMatchObject({ createPattern: 2, fill: usual.fill, drawImage: usual.drawImage })
  })
  it('leaves every point of an honest stroke, and of a crowd only those that make a difference', () => {
    const wave = (n: number, step: number) => mark(Array.from({ length: n }, (_, i) => [100 + i * step, 400 + Math.sin(i / 700) * 60, 0.5]).flat(), 'marker', 40)
    const long = wave(3000, 0.25), more = wave(9000, 0.08), thin = sparse(more)
    expect(sparse(long)).toBe(long.p)
    expect(thin.length).toBeLessThan(more.p.length / 40)
    expect(thin.slice(-3)).toEqual(more.p.slice(-3))
    expect(apart(more.p.slice(0, 3000), thin)).toBeLessThan(0.5)
  })
  it('does not compare the edge of a fill with every line for ever', () => {
    // a paper full of thin pen lines, whose paint has to reach under each of them
    const pens = (n: number) => some(40, (i) => ({ t: 'pen', c: 0, s: 10, o: 1, p: Array.from({ length: n }, (_, j) => [20 + (j * 960) / n, 30 + i * 18 + Math.sin(j / 3) * 4, 0.2]).flat() }) as Mark)
    const time = (marks: Mark[]) => { const from = process.cpuUsage(); paint([...marks, { t: 'fill', c: 0xff0000, s: 1, o: 1, p: [500, 780, 0.5] }]); return process.cpuUsage(from).user / 1000 }
    time(pens(20))
    expect(time(pens(1400))).toBeLessThan(1000)
  })
})

/** Nor here: these know which colours were put on them since they were last wiped. */
describe('the paper on screen', () => {
  let frames: (() => void)[] = [], clock = 0
  const seen = new WeakMap<object, Set<unknown>>()
  class Canvas extends EventTarget {
    width = 0
    height = 0
    private context = new Proxy({ canvas: this } as Record<string, unknown>, {
      get: (own, key: string) => own[key] ?? ((...given: unknown[]) => {
        const on = seen.get(this)!
        if (key === 'setTransform') placed(own, given)
        if (key === 'getTransform') return place(own)
        if (key === 'createPattern') return { setTransform: () => {} }
        if (key === 'clearRect' || own.globalCompositeOperation === 'source-atop') on.clear()
        if (/^(fill|stroke|fillRect)$/.test(key)) on.add(own.fillStyle)
        if (key === 'drawImage') for (const color of seen.get(given[0] as object)!) on.add(color)
        return undefined
      }),
    })
    constructor() { super(); seen.set(this, new Set()) }
    getContext() { return this.context }
  }
  class Picture { data: Uint8ClampedArray; constructor(w: number, h: number) { this.data = new Uint8ClampedArray(w * h * 4) } }
  beforeEach(() => {
    frames = []
    clock = 0
    const stubs = { document: { createElement: () => new Canvas() }, OffscreenCanvas: Canvas, ImageData: Picture, DOMMatrix: Object, Path2D: class { moveTo() {} lineTo() {} }, window: globalThis, requestAnimationFrame: (f: () => void) => frames.push(f), cancelAnimationFrame: () => { frames = [] }, performance: { now: () => (clock += 9) } }
    for (const [name, v] of Object.entries(stubs)) vi.stubGlobal(name, v)
  })
  afterEach(() => { vi.unstubAllGlobals() })

  it('shows nothing of a drawing that had to go, at whatever moment the next one came', () => {
    const line = (c: number, t: Tool, y: number, o = 1): Mark => ({ t, c, s: 12, o, p: Array.from({ length: 12 }, (_, i) => [100 + i * 20, y + (i % 2) * 9, 0.5]).flat() })
    // more than fits between two pauses
    const long: Mark = { t: 'marker', c: 0x00aa01, s: 40, o: 0.6, p: Array.from({ length: 900 }, (_, i) => [500 + Math.cos(i / 9) * 300, 400 + Math.sin(i / 7) * 300, 0.5]).flat() }
    const ring: Mark = { t: 'ellipse', c: 0x00aa02, s: 6, o: 1, p: [600, 300, 0.5, 800, 500, 0.5] }, paint: Mark = { t: 'fill', c: 0x00aa03, s: 1, o: 1, p: [700, 400, 0.5] }
    const all = [line(0x00aa04, 'pen', 100), line(0x00aa05, 'pencil', 200), line(0x00aa06, 'brush', 300, 0.7), line(0x00aa07, 'spray', 400), long, ring, paint, { ...paint, c: 0x00aa08 }]
    const next = [line(0x0000ff, 'pen', 600)], css = (m: Mark) => '#' + m.c.toString(16).padStart(6, '0'), moments = new Set<number>()
    // any of them may be the first
    for (const first of [0, 1, 2, 3, 4]) for (let after = 0, over = false; !over; after++) {
      const marks = [all[first]!, ...all.slice(5)], paper = new Paper()
      paper.size(800, 640)
      const has = (list: Mark[]) => list.filter((m) => seen.get((paper as unknown as { base: Ctx }).base.canvas)!.has(css(m))).length
      paper.show(marks)
      for (let i = 0; i < after && frames.length; i++) frames.shift()!()
      over = !frames.length
      if (over) expect(has(marks), 'all of it was there').toBe(marks.length)
      moments.add(has(marks))
      paper.show(next)
      while (frames.length) frames.shift()!()
      expect([has(marks), has(next)], `${marks[0]!.t}, after ${after} steps`).toEqual([0, 1])
      paper.dispose()
    }
    expect(moments.size).toBeGreaterThan(3)
  })
})
