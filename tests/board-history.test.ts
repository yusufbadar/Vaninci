import { describe, expect, it } from 'vitest'
import { decode, encode, LIMITS, pack, wayOf } from '../src/engine/codec.ts'
import { rng } from '../src/engine/color.ts'
import type { Mark } from '../src/engine/types.ts'
import { FREE, History, Room, settle, STEPS } from '../src/studio/history.ts'

const mark = (x = 0, over: Partial<Mark> = {}): Mark => ({ t: 'pen', c: 0x112233, s: 6, o: 1, p: [x, 10, 0.5, x + 40, 60, 0.5], ...over })
/** A long, wandering stroke of the kind that fills a link quickly. */
const wander = (n: number, seed = 1, t: Mark['t'] = 'pen'): Mark => {
  const r = rng(seed), p: number[] = []
  let x = 500, y = 400, a = 0
  for (let i = 0; i < n; i++) { a += (r() - 0.5) * 1.4; x = Math.min(990, Math.max(10, x + Math.cos(a) * 9)); y = Math.min(790, Math.max(10, y + Math.sin(a) * 9)); p.push(x, y, 0.2 + r() * 0.6) }
  return { t, c: 0, s: 6, o: 1, p }
}

describe('undo and redo', () => {
  it('goes back and forth through strokes, two at a time when the mirror was on', () => {
    const h = new History(), a = mark(1), b = mark(2), twin = mark(3)
    h.push([a])
    h.push([a, b, twin])
    expect(h.can).toEqual({ undo: true, redo: false, empty: false })
    expect(h.undo()).toBe(true)
    expect(h.marks).toEqual([a])
    expect(h.redo()).toBe(true)
    expect(h.marks[2]).toBe(twin)
  })

  it('brings back what was cleared', () => {
    const h = new History(), a = mark()
    h.push([a])
    h.push([])
    expect(h.can).toEqual({ undo: true, redo: false, empty: true })
    h.undo()
    expect(h.marks[0]).toBe(a)
  })

  it('forgets the undone future as soon as something new is drawn', () => {
    const h = new History()
    h.push([mark(1)])
    h.undo()
    h.push([mark(2)])
    expect(h.can.redo).toBe(false)
    expect(h.redo()).toBe(false)
    expect(h.marks[0]!.p[0]).toBe(2)
  })

  it('says so when there is nothing to undo', () => {
    const h = new History()
    expect(h.undo()).toBe(false)
    expect(h.redo()).toBe(false)
    expect(h.can).toEqual({ undo: false, redo: false, empty: true })
  })

  it('remembers at least 200 steps and never more than it promised', () => {
    const h = new History(), all: Mark[] = []
    for (let i = 0; i < STEPS + 150; i++) { all.push(mark(i)); h.push([...all]) }
    let steps = 0
    while (h.undo()) steps++
    expect(steps).toBe(STEPS)
    expect(STEPS).toBeGreaterThanOrEqual(200)
    expect(h.marks).toHaveLength(150)
  })

  it('puts a whole drawing in the place of a blank sheet, and on top of any other', () => {
    const h = new History(), a = [mark(1)], b = [mark(2)]
    h.lay(a)
    expect([h.marks, h.can]).toEqual([a, { undo: false, redo: false, empty: false }])
    h.lay(b)
    expect(h.marks).toBe(b)
    h.undo()
    expect([h.marks, h.can]).toEqual([a, { undo: false, redo: true, empty: false }])
  })

  it('puts drawings from before under a blank sheet: Undo brings them back, the last one first', () => {
    const h = new History(), a = [mark(1)], b = [mark(2)], c = [mark(3)]
    h.under([a, b])
    expect(h.can).toEqual({ undo: true, redo: false, empty: true })
    expect(h.undo() && h.marks).toBe(b)
    expect(h.undo() && h.marks).toBe(a)
    expect([h.undo(), h.redo() && h.marks]).toEqual([false, b])
    expect(h.redo() && h.marks).toEqual([])
    // the same when something was already drawn by the time they were found
    const late = new History()
    late.push(c)
    late.under([a, b])
    expect([late.marks, late.undo() && late.marks, late.undo() && late.marks]).toEqual([c, [], b])
  })

  it('starts over without a trace', () => {
    const h = new History()
    h.push([mark()])
    h.reset([mark(9)])
    expect(h.can).toEqual({ undo: false, redo: false, empty: false })
  })

  it('can go back as if nothing had happened', () => {
    const h = new History(), a = [mark(1)]
    h.push(a); h.push([...a, mark(2)]); h.push([...a, mark(3)])
    h.forget(a)
    expect(h.marks).toBe(a)
    expect(h.can).toMatchObject({ undo: true, redo: false })
    h.forget([mark(1)])
    expect(h.marks).toBe(a)
  })

  it('knows how many presses away an earlier state is', () => {
    const h = new History(), a = [mark(1)], b = [...a, mark(2)]
    h.push(a); h.push(b); h.push([])
    expect(h.far(b)).toBe(1)
    expect(h.far(a)).toBe(2)
    expect(h.far([mark(1)])).toBe(Infinity)
  })
})

describe('what a finished stroke becomes', () => {
  it('is exactly what a shared copy will hold', () => {
    const m = settle(wander(400))
    expect(decode(encode({ v: 1, marks: [m] })).marks[0]).toEqual(m)
  })

  it('drops the points nobody would miss', () => {
    const p = Array.from({ length: 300 }, (_, i) => [100 + i * 2, 100 + Math.sin(i / 40) * 60, 0.5]).flat()
    const m = settle({ ...mark(), p })
    expect(m.p.length).toBeLessThan(p.length / 6)
    expect(m.p.slice(0, 2)).toEqual([100, 100])
  })

  it('keeps every puff of a spray, and where the pencil turned back', () => {
    const p = [100, 100, 0.5, 100, 100, 0.5, 100, 100, 0.5, 130, 100, 0.5, 130, 100, 0.5]
    expect(settle({ ...mark(), t: 'spray', p }).p).toEqual(p)
    const hatch = [0, 0, 0.5, 50, 1, 0.5, 100, 0, 0.5, 100, 0, 0.5, 50, 9, 0.5, 0, 10, 0.5]
    expect(settle({ ...mark(), t: 'pencil', p: hatch }).p.join()).toContain('100,0,0.5,100,0,0.5')
  })

  it('keeps the swelling of a broad stroke as exactly as its line', () => {
    const weight = (x: number) => 0.5 + Math.sin(x / 90) * 0.3, p = Array.from({ length: 160 }, (_, i) => [100 + i * 5, 400, weight(i * 5)]).flat()
    for (const s of [14, 100]) {
      const out = settle({ ...mark(), t: 'brush', s, p }).p
      for (let i = 3; i < out.length; i += 3) for (let t = 0; t <= 1; t += 0.25) {
        const w = out[i - 1]! + (out[i + 2]! - out[i - 1]!) * t, x = out[i - 3]! + (out[i]! - out[i - 3]!) * t
        expect(Math.abs(w - weight(x - 100)) * 0.5 * s).toBeLessThan(0.75)
      }
      expect(out.length).toBeLessThan(p.length / 2)
    }
  })

  it('grows coarser to fit into the room that is left', () => {
    const long = wander(3000), whole = settle(long), tight = settle(long, { ...FREE, points: 900 })
    expect(tight.p.length / 3).toBeLessThanOrEqual(900)
    expect(tight.p.length).toBeLessThan(whole.p.length)
    expect(tight.p.slice(0, 2)).toEqual(whole.p.slice(0, 2))
    expect(tight.p.slice(-3, -1)).toEqual(whole.p.slice(-3, -1))
    expect(settle(wander(900, 2, 'spray'), { ...FREE, points: 400 }).p.length / 3).toBeLessThanOrEqual(400)
  })

  it('keeps the beginning of a stroke when there is no room for all of it, and never nothing', () => {
    // across the whole paper three hundred times: no corner of it can be left out
    const p = Array.from({ length: 300 }, (_, i) => [i % 2 ? 980 : 20, 20 + i * 2, 0.5]).flat(), long = { ...mark(), p }
    const few = settle(long, { ...FREE, points: 200 })
    expect(few.p).toEqual(p.slice(0, 600))
    const short = settle(long, { ...FREE, text: 800 }).p
    expect(short).toEqual(p.slice(0, short.length))
    expect(short.length / 3).toBeGreaterThan(100)
    expect(settle(long, { ...FREE, ink: 50_000 }).p.length / 3).toBe(53)
    expect(settle(wander(900, 2, 'spray'), { ...FREE, points: 100 }).p.length / 3).toBe(100)
    expect(settle(long, { ...FREE, text: 5 }).p).toEqual(p.slice(0, 3))
  })
})

/** An ordinary stroke: a few bends, slowly changing pressure. */
const stroke = (seed: number): Mark => {
  const r = rng(seed), p: number[] = [], n = 60 + Math.floor(r() * 180), cx = 200 + r() * 600, cy = 200 + r() * 400, a = r() * 6, b = r() * 6, size = 60 + r() * 220
  for (let i = 0; i < n; i++) { const t = i / 60; p.push(cx + Math.sin(a + t * 2.1) * size, cy + Math.cos(b + t * 1.7) * size * 0.8, 0.45 + Math.sin(a + t * 3) * 0.15) }
  return { t: 'pen', c: Math.floor(r() * 0xffffff), s: 6, o: 1, p }
}

describe('the size of a drawing', () => {
  it('has plenty of room at first, and none after the last mark or point', () => {
    const room = new Room()
    expect(room.next([])).toMatchObject({ tolerance: 0.25, points: LIMITS.points })
    const full = Array.from({ length: LIMITS.marks }, (_, i) => mark(i % 900))
    expect(room.next(full)).toBe(null)
    expect(room.next(full.slice(1))).not.toBe(null)
    expect(room.next(full.slice(1), 2)).toBe(null)
    expect(room.next([mark(0, { p: new Array(LIMITS.points * 3).fill(0.5) })])).toBe(null)
  })

  /** Back and forth, so far in all. */
  const zigzag = (far: number): Mark => mark(0, { p: Array.from({ length: Math.ceil(far / 1000) + 1 }, (_, i) => [Math.min(far - i * 1000, 0) + (i % 2 ? 1000 : 0), 0, 0.5]).flat() })

  it('runs out of ink, paint and fills before a drawing holds more than others will accept', () => {
    const room = new Room(), all = LIMITS.ink, fills = Array.from({ length: LIMITS.fills }, () => mark(0, { t: 'fill', p: [1, 1, 0.5] }))
    expect(room.next([])).toMatchObject({ ink: all })
    expect(room.next([zigzag(all - 100_000)])!.ink).toBe(100_000)
    expect(room.next([zigzag(all - 100_000)], 2)!.ink).toBe(50_000)
    // a wide brush covers more on the same way
    expect(room.next([], 1, { size: 100 })!.ink).toBe(LIMITS.paint / 100)
    expect(room.next([{ ...zigzag(100_000), s: 200 }], 1, { size: 100 })!.ink).toBe(LIMITS.paint / 100 - 200_000)
    expect(room.next([zigzag(all - 9000)])!.ink).toBe(9000)
    expect(room.next([zigzag(all - 9000)], 2)).toBe(null)
    expect(room.next([zigzag(all - 4000)])).toBe(null)
    expect(room.next(fills)).not.toBe(null)
    expect(room.next(fills, 1, { fill: true })).toBe(null)
    expect(room.next(fills.slice(1), 1, { fill: true })).not.toBe(null)
    expect(room.next(fills.slice(1), 2, { fill: true })).toBe(null)
  })

  it('finishes whatever shape it lets someone begin, even one that runs off the paper on all sides', () => {
    const before = [zigzag(LIMITS.ink - 5600)], terms = new Room().next(before)!, widest = settle(mark(0, { t: 'rect', p: [-200, -200, 0.5, 1200, 1200, 0.5] }), terms)
    expect(widest.p).toHaveLength(6)
    expect(() => decode(encode({ v: 1, marks: [...before, widest] }))).not.toThrow()
  })

  it('never keeps a stroke that is longer than the ink that is left', () => {
    const long = wander(400), ink = wayOf(long.p) * 0.96
    expect(wayOf(settle(long, { ...FREE, ink }).p)).toBeLessThanOrEqual(ink)
    expect(wayOf(settle(wander(400, 1, 'spray'), { ...FREE, ink: 50 }).p)).toBeLessThanOrEqual(50)
  })

  it('never promises more than the packed text allows', async () => {
    const room = new Room(), marks: Mark[] = [], real = async (m: Mark[]) => LIMITS.text - (await pack({ v: 1, marks: m })).length
    for (let i = 0; i < 40; i++) marks.push(settle(wander(500, i)))
    const guess = room.left(marks).text
    expect(guess).toBeLessThanOrEqual(await real(marks))
    await room.measure(marks)
    expect(room.left(marks).text).toBeGreaterThan(guess)
    expect(room.left(marks).text).toBeLessThanOrEqual(await real(marks))
    const more = [...marks, settle(wander(500, 99))]
    expect(room.left(more).text).toBeLessThanOrEqual(await real(more))
    // after an undo the measured drawing is no longer part of this one
    expect(room.left(marks.slice(0, 20)).text).toBeLessThanOrEqual(await real(marks.slice(0, 20)))
  })

  it('lets someone draw for hours, never refuses a stroke it let them start, and can still share the result', async () => {
    const room = new Room()
    let marks: Mark[] = [], coarse = 0
    for (let i = 0; i < 1700; i++) {
      const next = room.next(marks)
      if (!next) break
      const m = settle(stroke(i), next)
      // to its very end
      expect(m.p.at(-3)).toBeCloseTo(stroke(i).p.at(-3)!, 0)
      marks = [...marks, m]
      coarse = next.tolerance
      await room.measure(marks, 12_000)
    }
    expect(marks.length).toBeGreaterThan(400)
    expect(coarse).toBeLessThanOrEqual(2)
    expect((await pack({ v: 1, marks })).length).toBeLessThanOrEqual(LIMITS.text)
    expect(encode({ v: 1, marks }).length).toBeLessThanOrEqual(LIMITS.bytes)
    expect(decode(encode({ v: 1, marks })).marks).toHaveLength(marks.length)
  }, 30000)
})
