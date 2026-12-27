import { afterEach, describe, expect, it, vi } from 'vitest'
import { rng } from '../src/engine/color.ts'
import { inkOf } from '../src/engine/scene/clean.ts'
import type { Mark } from '../src/engine/types.ts'
import { constrain, type Form, formOf, Hand, into, lift, movedOn, pace, poured, PUFF, pulled, SHAKE, SprayCan, whenStill } from '../src/studio/board.ts'
import { settle } from '../src/studio/history.ts'
import { nearest } from '../src/studio/raster.ts'

describe('holding Shift', () => {
  it('turns lines in steps of 45 degrees and keeps their reach', () => {
    expect(constrain('line', 100, 100, 300, 108)).toEqual([expect.closeTo(300.2, 0), expect.closeTo(100, 6)])
    const [x, y] = constrain('line', 100, 100, 210, 190)
    expect(x - 100).toBeCloseTo(y - 100, 6)
    expect(constrain('line', 100, 100, 96, 20)[0]).toBeCloseTo(100, 6)
  })
  it('makes boxes square towards the corner being dragged', () => {
    expect(constrain('rect', 100, 100, 300, 150)).toEqual([300, 300])
    expect(constrain('ellipse', 100, 100, 80, 40)).toEqual([40, 40])
    expect(constrain('star', 100, 100, 100, 160)).toEqual([160, 160])
  })
})

const last = (p: number[], i = 2) => p[p.length - 3 + i]!
type Spot = [x: number, y: number, t: number, press?: number]
/** What a hand makes of these places, given `every` at a time; `lift`: when the pen leaves the paper. */
function follow(h: Hand, spots: Spot[], every = 1, lift?: number) {
  const [x, y, t, press = 0.5] = spots[0]!, out = h.start(x, y, t, press)
  spots.slice(1).forEach(([x, y, t, press = 0.5], i) => { h.move(x, y, t, press); if (i % every === 0) out.push(...h.flow()) })
  return [...out, ...h.end(lift)]
}
/** A straight line at so many screen pixels a millisecond, reported every 8 ms. */
const run = (speed: number, { ms = 600, press = 0.5, shake = 0, k = 0.64 } = {}) => Array.from({ length: ms / 8 + 1 }, (_, i): Spot => [100 + (speed * i * 8) / k, 300 + (shake * Math.sin((i * 8 * 2 * Math.PI * 9) / 1000)) / k, i * 8, press])
const mouse = (tool: 'pen' | 'pencil' | 'brush' | 'marker', k = 0.64) => new Hand(tool, k, false, SHAKE.mouse!)
const stylus = (tool: 'pen' | 'pencil' = 'pen') => new Hand(tool, 0.64, true, SHAKE.pen!)

describe('the weight of the hand', () => {
  it('presses harder when slow and lighter when fast, around the usual weight', () => {
    const [slow, usual, fast] = [0.1, 0.6, 3].map((v) => last(follow(mouse('pen'), run(v)))) as [number, number, number]
    expect(slow).toBeGreaterThan(usual)
    expect(usual).toBeGreaterThan(fast)
    expect(usual).toBeGreaterThan(0.42)
    expect(usual).toBeLessThan(0.58)
    expect(fast).toBeGreaterThan(0.15)
    expect(slow).toBeLessThan(0.8)
  })
  it('swells gradually: no two neighbours differ in a way one could see', () => {
    let x = 100
    const p = follow(mouse('pen'), Array.from({ length: 120 }, (_, i): Spot => [(x += i % 40 < 20 ? 1 : 24), 300, i * 8]))
    for (let i = 3; i < p.length; i += 3) expect(Math.abs(p[i + 2]! - p[i - 1]!)).toBeLessThan(0.02 + Math.abs(p[i]! - p[i - 3]!) * 0.012)
  })
  it('does not leave a blob where the hand rests', () => {
    const go = run(0.6, { ms: 400 }), [x, y, t] = go.at(-1)!, before = last(follow(mouse('pen'), go))
    expect(Math.abs(last(follow(mouse('pen'), [...go, ...Array.from({ length: 200 }, (_, i): Spot => [x, y, t + i * 8 + 8])])) - before)).toBeLessThan(0.05)
  })
  it('believes a real pen, and holds the marker level', () => {
    expect(last(follow(stylus(), run(0.6, { press: 0.9 })))).toBeGreaterThan(0.85)
    expect(last(follow(stylus(), run(0.6, { press: 0.1 })))).toBeLessThan(0.3)
    for (const [i, w] of follow(mouse('marker'), run(2), 1, 600).entries()) if (i % 3 === 2) expect(w).toBeCloseTo(0.5, 9)
  })
  it('believes a pen whose first touch has no weight yet, and knows one that never has any', () => {
    const go = (press: (i: number) => number, speed = 0.6) => follow(stylus(), Array.from({ length: 60 }, (_, i): Spot => [100 + (speed * i * 8) / 0.64, 300, i * 8, press(i)]))
    const soft = go((i) => Math.min(0.12, i * 0.02))
    expect(soft[2]).toBeLessThan(0.2)
    expect(last(soft)).toBeLessThan(0.35)
    expect(last(go((i) => Math.min(0.95, i * 0.2)))).toBeGreaterThan(0.85)
    // half pressure all the time is how a browser says that it cannot tell
    expect(last(go(() => 0.5, 0.1))).toBeGreaterThan(last(go(() => 0.5, 3)) + 0.2)
  })
  it('runs out thin when the pen leaves the paper in flight, and not when it stopped before or was real', () => {
    const go = run(1.2), end = go.at(-1)![2], w = (p: number[]) => p.filter((_, i) => i % 3 === 2), flick = w(follow(mouse('pen'), go, 1, end + 4)), stop = w(follow(mouse('pen'), go, 1, end + 200))
    expect(flick.at(-1)).toBeLessThan(stop.at(-1)! * 0.2)
    // only the last bit of it, and evenly
    expect(flick.slice(0, -14)).toEqual(stop.slice(0, -14))
    for (let i = flick.length - 14; i < flick.length; i++) expect(flick[i]! - flick[i - 1]!).toBeLessThan(0.01)
    expect(w(follow(stylus(), run(1.2, { press: 0.8 }), 1, end + 4)).at(-1)).toBeGreaterThan(0.7)
    expect(w(follow(mouse('pen'), run(0.2), 1, end + 4)).at(-1)).toBeGreaterThan(0.5)
  })
})

describe('the line of the hand', () => {
  const ys = (p: number[]) => p.filter((_, i) => i % 3 === 1), swing = (p: number[]) => { const y = ys(p).slice(4, -4); return Math.max(...y) - Math.min(...y) }
  it('loses its tremble but begins and ends where the hand did', () => {
    const shaky = run(0.25, { ms: 2400, shake: 1.5 }), p = follow(mouse('pencil'), shaky)
    expect(swing(shaky.flatMap(([x, y]) => [x, y, 0.5]))).toBeGreaterThan(4.5)
    expect(swing(p)).toBeLessThan(1.6)
    expect(p.slice(0, 2)).toEqual([100, 300])
    expect(p.slice(-3, -1)).toEqual(shaky.at(-1)!.slice(0, 2))
  })
  it('is the same whether it is followed event by event or all at once', () => {
    const wild = Array.from({ length: 500 }, (_, i): Spot => [500 + Math.cos(i / 9) * (60 + i / 3) + (i % 7) / 3, 400 + Math.sin(i / 7) * 90 - (i % 5) / 4, i * 8 + (i > 250 ? 700 : 0)])
    const slow = follow(mouse('brush'), wild)
    expect(follow(mouse('brush'), wild, 9)).toEqual(slow)
    expect(follow(mouse('brush'), wild, 1e9)).toEqual(slow)
  })
  it('keeps what was meant: corners, small teeth and loops', () => {
    const along = (pts: [number, number][], speed: number): Spot[] => { const out: Spot[] = []; let t = 0; for (let i = 1; i < pts.length; i++) { const [a, b] = [pts[i - 1]!, pts[i]!], n = Math.max(1, Math.round((Math.hypot(b[0] - a[0], b[1] - a[1]) * 0.64) / speed / 8)); for (let j = 0; j < n; j++) out.push([a[0] + ((b[0] - a[0]) * j) / n, a[1] + ((b[1] - a[1]) * j) / n, (t += 8)]) } return [...out, [...pts.at(-1)!, t + 8]] }
    const near = (p: number[], [x, y]: [number, number]) => { let d = Infinity; for (let i = 0; i < p.length; i += 3) d = Math.min(d, Math.hypot(p[i]! - x, p[i + 1]! - y)); return d }
    const corner = follow(mouse('pen'), along([[100, 100], [400, 100], [400, 400]], 0.3))
    expect(near(corner, [400, 100])).toBeLessThan(0.1)
    const teeth = Array.from({ length: 12 }, (_, i): [number, number] => [100 + i * 14, 300 - (i % 2) * 28]), saw = follow(mouse('pen'), along(teeth, 0.25))
    for (const tip of teeth) expect(near(saw, tip)).toBeLessThan(2)
    // round and round, five times a second, a dozen pixels wide
    const loops = follow(mouse('pen'), Array.from({ length: 200 }, (_, i): Spot => [100 + i + 10 * Math.cos((i * 8 * 2 * Math.PI) / 200), 300 + 10 * Math.sin((i * 8 * 2 * Math.PI) / 200), i * 8]))
    expect(swing(loops)).toBeGreaterThan(18)
  })
  it('keeps only its last bit open, however long it gets', () => {
    const h = mouse('pen')
    let most = 0, t = 0
    const go = (n: number, at: (i: number) => [number, number]) => { for (let i = 0; i < n; i++) { h.move(...at(i), (t += 4), 0.5); if (i % 4) continue; h.flow(); most = Math.max(most, h.loose.length / 3) } }
    h.start(800, 400, 0, 0.5)
    go(2000, (i) => [500 + Math.cos(i / 40) * 300, 400 + Math.sin(i / 33) * 300])
    expect(most).toBeLessThan(80)
    // nor when it goes round in tiny circles, or stands still and trembles
    go(800, (i) => [500 + Math.cos(i / 3) * 4, 400 + Math.sin(i / 3) * 4])
    go(800, (i) => [504 + (i % 3) / 9, 400 + (i % 5) / 9])
    expect(most).toBeLessThan(330)
  })
  it('survives a clock that only knows tenths of a second', () => {
    const p = follow(mouse('pen'), run(0.8).map(([x, y, t]): Spot => [x, y, Math.floor(t / 100) * 100]))
    expect(p.length / 3).toBeGreaterThan(20)
    for (const y of ys(p)) expect(y).toBeCloseTo(300, 6)
    for (let i = 3; i < p.length; i += 3) expect(p[i]! - p[i - 3]!).toBeGreaterThanOrEqual(0)
  })
})

describe('the tip of the ink', () => {
  it('is where the pen will be in ten milliseconds, on a line and in a bend', () => {
    const h = stylus()
    h.start(100, 300, 0, 0.5)
    expect(h.ahead(10)).toEqual([])
    for (const [x, y, t] of run(0.8).slice(1)) h.move(x, y, t, 0.5)
    const [x, y] = h.ahead(10) as [number, number]
    expect(x - h.x).toBeCloseTo(8 / 0.64, 1)
    expect(y).toBeCloseTo(300, 6)
    const ring = stylus(), at = (t: number) => [500 + 90 * Math.cos(t / 150), 400 + 90 * Math.sin(t / 150)] as const
    ring.start(...at(0), 0, 0.5)
    for (let t = 8; t < 900; t += 8) {
      ring.move(...at(t), t, 0.5)
      if (t < 50) continue
      const [x, y] = ring.ahead(10) as [number, number], [tx, ty] = at(t + 10)
      expect(Math.hypot(x - tx, y - ty) * 0.64).toBeLessThan(1)
    }
  })
  it('never runs far, and not at all once the pen has slowed down to nothing', () => {
    const h = stylus()
    h.start(100, 300, 0, 0.5)
    for (const [x, y, t] of run(6).slice(1)) h.move(x, y, t, 0.5)
    expect((h.ahead(10)[0]! - h.x) * 0.64).toBeCloseTo(16, 6)
    for (let i = 1; i < 6; i++) h.move(h.x + 0.05, 300, 600 + i * 16, 0.5)
    expect((h.ahead(10)[0]! - h.x) * 0.64).toBeLessThan(0.1)
  })
})

describe('holding still', () => {
  /** A shape as a shaky hand draws it. */
  const shaky = (pts: [number, number][], seed = 5) => { const r = rng(seed), p: number[] = []; for (let i = 1; i < pts.length; i++) { const [a, b] = [pts[i - 1]!, pts[i]!], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 6); for (let k = 0; k < n; k++) p.push(a[0] + ((b[0] - a[0]) * k) / n + (r() - 0.5) * 4 + 2 * Math.sin(p.length / 40), a[1] + ((b[1] - a[1]) * k) / n + (r() - 0.5) * 4 + 2 * Math.cos(p.length / 33), 0.4 + r() * 0.2) } return p }
  const oval = (rx: number, ry: number) => Array.from({ length: 40 }, (_, i): [number, number] => [500 + rx * Math.cos((i / 38) * 2 * Math.PI), 400 + ry * Math.sin((i / 38) * 2 * Math.PI)])
  const form = (p: number[]) => formOf(inkOf({ t: 'pen', c: 0, s: 6, o: 1, p }).prim, p)
  const square = [[200, 200], [402, 208], [396, 401], [203, 396], [201, 203]] as [number, number][]

  it('sees a line, a circle, an oval, a rectangle and a triangle, and leaves everything else alone', () => {
    const drawn = shaky([[100, 300], [700, 360]]), line = form(drawn)!
    expect(line.closed).toBe(false)
    expect(line.p).toEqual([drawn[0], drawn[1], drawn.at(-3), drawn.at(-2)])
    const circle = form(shaky(oval(150, 143)))!, r = (i: number) => Math.hypot(circle.p[i * 2]! - 500, circle.p[i * 2 + 1]! - 400)
    expect(circle.p).toHaveLength(96)
    for (let i = 0; i < 48; i++) expect(Math.abs(r(i) - 146)).toBeLessThan(7)
    const wide = form(shaky(oval(220, 110)))!.p.filter((_, i) => i % 2 === 0)
    expect(Math.max(...wide) - Math.min(...wide)).toBeGreaterThan(400)
    expect(form(shaky([[400, 150], [600, 450], [200, 455], [398, 160]]))!.p).toHaveLength(6)
    for (const free of [[[200, 200], [350, 500], [500, 200]], [[100, 500], [250, 330], [400, 500]], oval(200, 200).slice(20, 39)] as [number, number][][]) expect(form(shaky(free))).toBe(null)
  })
  it('makes a square of what is nearly one: level sides of the same length', () => {
    const { p } = form(shaky(square))!, x = p.filter((_, i) => i % 2 === 0), y = p.filter((_, i) => i % 2)
    expect(p).toHaveLength(8)
    expect(new Set(x.map((v) => v.toFixed(6))).size).toBe(2)
    expect(new Set(y.map((v) => v.toFixed(6))).size).toBe(2)
    expect(Math.max(...x) - Math.min(...x)).toBeCloseTo(Math.max(...y) - Math.min(...y), 6)
  })
  it('lets the end of a line follow the hand, and helps it to be level', () => {
    const line: Form = { p: [100, 300, 500, 306], closed: false }
    expect(pulled(line, [500, 306], [503, 309], 8)).toEqual([100, 300, expect.closeTo(503, 0), expect.closeTo(300, 6)])
    expect(pulled(line, [500, 306], [500, 506], 8)).toEqual([100, 300, expect.closeTo(500, 6), expect.closeTo(506, 6)])
    const [, , cx, cy] = pulled(line, [500, 306], [420, 640], 8, true) as [number, number, number, number]
    expect(cx - 100).toBeCloseTo(cy - 300, 6)
  })
  it('lets everything else grow and turn about its middle, but not for a tremble', () => {
    const box: Form = { p: [400, 300, 600, 300, 600, 500, 400, 500], closed: true }
    expect(pulled(box, [600, 500], [603, 504], 8)).toEqual(box.p)
    const big = pulled(box, [600, 500], [708, 608], 8)
    expect(big[2]! - big[0]!).toBeGreaterThan(395)
    expect(big[1]).toBeCloseTo(big[3]!, 6)
    const round = pulled(box, [600, 500], [500, 541], 0)
    expect(Math.abs(round[1]! - round[3]!)).toBeGreaterThan(80)
  })
  it('goes from the hand\'s own line to the clean one without a jump', () => {
    const raw = shaky(square), { p, closed } = form(raw)!, far = (a: number[], b: number[]) => Math.max(...a.map((v, i) => (i % 3 === 2 ? 0 : Math.abs(v - b[i]!))))
    expect(into(raw, p, closed, 0)).toEqual(raw)
    expect(far(into(raw, p, closed, 0.5), raw)).toBeLessThan(12)
    const clean = into(raw, p, closed, 1)
    expect(clean.slice(0, 2)).toEqual(clean.slice(-3, -1))
    expect(new Set(clean.filter((_, i) => i % 3 === 2)).size).toBe(1)
    // the points on their way are nearly there before the last step
    const almost = into(raw, p, closed, 0.999)
    for (let i = 0; i < almost.length; i += 3) expect(nearest(p, 2, true, almost[i]!, almost[i + 1]!)[0]).toBeLessThan(0.05)
    // and what is kept is exactly that shape
    expect(settle({ t: 'pen', c: 0, s: 6, o: 1, p: clean }).p.length / 3).toBe(8)
  })
})

describe('the pace of a drawing that draws itself', () => {
  const line = Array.from({ length: 101 }, (_, i) => [i * 6, 0, 0.5]).flat()
  it('starts and ends gently and is quick in between', () => {
    const t = pace(line), step = (i: number) => t[i]! - t[i - 1]!
    expect(t).toHaveLength(101)
    expect(t[0]).toBe(0)
    expect(step(1)).toBeGreaterThan(step(50) * 1.8)
    expect(step(100)).toBeGreaterThan(step(50) * 1.8)
    expect(t[100]).toBeGreaterThan(500)
    expect(t[100]).toBeLessThan(1600)
  })
  it('slows down for a corner', () => {
    const p: number[] = []
    for (let i = 0; i <= 50; i++) p.push(i * 6, 0, 0.5)
    for (let i = 1; i <= 50; i++) p.push(300, i * 6, 0.5)
    const t = pace(p), step = (i: number) => t[i]! - t[i - 1]!
    expect(step(51)).toBeGreaterThan(step(25) * 2)
  })
  it('draws faster when asked and lets spray come out while held still', () => {
    expect(pace(line, 2)[100]).toBeLessThan(pace(line)[100]! * 0.62)
    const t = pace([10, 10, 0.5, 10, 10, 0.5, 10, 10, 0.5])
    expect(t[1]! - t[0]!).toBeGreaterThan(15)
    expect(t[2]! - t[1]!).toBeGreaterThan(15)
  })
  it('does not lose itself in sixty thousand points on one spot', () => {
    const began = process.cpuUsage(), t = pace(new Array(180_000).fill(0.5))
    expect(t).toHaveLength(60_000)
    expect(process.cpuUsage(began).user / 1000).toBeLessThan(400)
  })
  it('lifts the pen briefly, longer for a longer way', () => {
    expect(lift(20)).toBeLessThan(lift(500))
    expect(lift(0)).toBeGreaterThan(80)
    expect(lift(5000)).toBeLessThanOrEqual(420)
  })
})

describe('the spray can', () => {
  const held = (c: SprayCan, from: number, to: number, every: number) => { const out: number[] = []; for (let t = from; t <= to; t += every) out.push(...c.hold(t)); return out }
  it('keeps painting while it is held still, as fast as any screen refreshes, and not for ever', () => {
    for (const every of [4, 8, 16.7]) {
      const can = new SprayCan(99), p = [...can.move(300, 200, 0), ...held(can, every, 1000, every)]
      expect(p.length / 3).toBeGreaterThan(26)
      expect(p.length / 3).toBeLessThan(1000 / PUFF + 2)
      expect(new Set(p)).toEqual(new Set([300, 200, 0.5]))
    }
    const can = new SprayCan(99)
    can.move(300, 200, 0)
    expect(held(can, 0, 120_000, 16).length / 3).toBeLessThan(2000)
  })
  it('paints thicker where the hand is slow, however many events the mouse sends', () => {
    const per = (speed: number, every: number) => { const can = new SprayCan(99), p = can.move(100, 200, 0); for (let t = every; t <= 1000; t += every) p.push(...can.move(100 + speed * t, 200, t)); return p.length / 3 / (speed * 1000) }
    expect(per(0.1, 8)).toBeGreaterThan(per(0.8, 8) * 2.5)
    expect(per(0.1, 1)).toBeLessThan(per(0.1, 8) * 1.4)
  })
  it('leaves points that are kept to the last digit', () => {
    const can = new SprayCan(40), p = can.move(100.13, 200.61, 0)
    for (let t = 8; t < 900; t += 8) p.push(...can.move(100.13 + t * 0.37, 200.61 + Math.sin(t / 50) * 33, t))
    expect(settle({ t: 'spray', c: 0x2a62d8, s: 40, o: 0.8, p }).p).toEqual(p)
  })
})

// a loaded machine takes its time over the floods
describe('the bucket', { timeout: 30_000 }, () => {
  const line = (x: number): Mark => ({ t: 'pen', c: 0x111111, s: 6, o: 1, p: [x, -20, 0.5, x, 820, 0.5] })
  const fill = (x: number, c: number, o = 1): Mark => ({ t: 'fill', c, s: 1, o, p: [x, 300, 0.5] })
  const middle = line(500), pour = (...fills: Mark[]) => fills.reduce<readonly Mark[]>(poured, [middle])

  it('keeps one mark however many colours are tried out in one place', () => {
    const [a, b, c] = [fill(200, 1), fill(220, 2), fill(90, 3)]
    expect(pour(a, b, c)).toEqual([middle, c])
  })
  it('keeps both when the paint went somewhere else, or something was drawn in between', () => {
    const [a, b] = [fill(200, 1), fill(800, 2)]
    expect(pour(a, b)).toEqual([middle, a, b])
    const cut = line(250), again = fill(200, 3)
    expect(poured([middle, a, cut], again)).toEqual([middle, a, cut, again])
    // the old colour lies under a see-through one
    expect(pour(a, fill(200, 3, 0.5))).toHaveLength(3)
  })
  it('knows the pair that the mirror pours', () => {
    const [a, twin, b, other] = [fill(200, 1), fill(800, 1), fill(200, 2), fill(800, 2)]
    expect(pour(a, twin, b, other)).toEqual([middle, b, other])
  })
  it('does not take a neighbour for the same place', () => {
    // red on both sides of a line; a hole in the line joins them only as long as both are red
    const a = fill(200, 1), b = fill(800, 1), gap: Mark = { t: 'eraser', c: 0, s: 160, o: 1, p: [500, 100, 0.5, 500, 700, 0.5] }
    const all = [middle, gap, a]
    expect(poured(all, b).length).toBeGreaterThanOrEqual(3)
  })
  it('pours nothing where nothing can be poured', () => {
    const marks: Mark[] = [middle]
    expect(poured(marks, { ...fill(200, 1), p: [2000, 2000, 0.5] }).length).toBeLessThanOrEqual(2)
  })
})

describe('telling a hand that holds still from a computer that does', () => {
  afterEach(() => vi.unstubAllGlobals())
  /** Pictures at these moments, in ms. Says at which one it was taken for holding still; `moves`: when the hand moved on. */
  const heldAt = (pictures: number[], moves = Infinity) => {
    let now = 0, next: (() => void) | null = null, held = -1
    vi.stubGlobal('performance', { now: () => now })
    vi.stubGlobal('requestAnimationFrame', (f: () => void) => { next = f; return 1 })
    vi.stubGlobal('cancelAnimationFrame', () => { next = null })
    const stop = whenStill(500, () => { held = now })
    for (now of pictures) { if (now >= moves) stop(); const f = next as (() => void) | null; next = null; f?.() }
    return held
  }
  const every = (ms: number, count: number, from = 0) => Array.from({ length: count }, (_, i) => from + (i + 1) * ms)

  it('takes half a second at any usual pace', () => {
    for (const ms of [8, 16, 33, 90]) { const held = heldAt(every(ms, 100)); expect(held).toBeGreaterThanOrEqual(500); expect(held).toBeLessThan(500 + ms) }
  })
  it('does not take a computer that stood still for a second for a hand that did', () => {
    expect(heldAt([16, 32, 1032])).toBe(-1)
    // the hand had moved on meanwhile, which is told before the first picture after it
    expect(heldAt([16, 32, 1032, ...every(16, 60, 1032)], 1032)).toBe(-1)
    // and if it did hold still, it is only a little later
    expect(heldAt([16, 32, 1032, ...every(16, 60, 1032)])).toBeLessThan(1032 + 400)
  })
  it('goes by when a hand moved on, not by when that was heard', () => {
    const from = { x: 100, y: 100, t: 1000 }, at = (clientX: number, timeStamp: number) => ({ clientX, clientY: 100, timeStamp })
    expect(movedOn(from, [at(130, 1016)], 500)).toBe(true)
    expect(movedOn(from, [at(130, 1700)], 500)).toBe(false)
    // a tremble is not a way, and of several places the first one away counts
    expect(movedOn(from, [at(103, 1200)], 500)).toBe(null)
    expect(movedOn(from, [at(102, 1010), at(140, 1030), at(400, 1900)], 500)).toBe(true)
    expect(movedOn(from, [at(102, 1010), at(140, 1640)], 500)).toBe(false)
  })
  it('says nothing once it is told to stop', () => expect(heldAt(every(16, 60), 300)).toBe(-1))
})
