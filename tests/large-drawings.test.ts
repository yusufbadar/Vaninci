import { describe, expect, it } from 'vitest'
import { LIMITS, decode, encode } from '../src/engine/codec.ts'
import { floods } from '../src/engine/flood.ts'
import { analyze } from '../src/engine/scene/analyze.ts'
import { inkOf, isShape, most } from '../src/engine/scene/clean.ts'
import { survivors } from '../src/engine/scene/erase.ts'
import { markPath } from '../src/engine/shapes.ts'
import type { Drawing, Mark, Tool } from '../src/engine/types.ts'
import { people } from './fixtures/people.ts'

/* Drawings as large as a link may carry: they are read right, and in a time that a busy computer keeps too. */

const mark = (t: Tool, xy: number[], s = 5, c = 0x111111): Mark => ({ t, c, s, o: 1, p: xy.flatMap((v, i) => (i % 2 ? [v, 0.5] : [v])) })
const times = <T>(n: number, f: (i: number) => T): T[] => Array.from({ length: n }, (_, i) => f(i))
/** As it arrives from a link or from the gallery; what is too large does not get this far. */
const sent = (...marks: Mark[]): Drawing => decode(encode({ v: 1, marks }))
/** To and fro over a piece of the paper: `n` points, `far` units of way. */
function toAndFro(n: number, far: number, x = 0, y = 0, w = 1000, h = 800): number[] {
  const step = far / n, row = Math.max(2, Math.floor(w / step)), down = h / Math.ceil(n / row)
  return times(n, (i) => { const r = Math.floor(i / row), c = i % row; return [x + (r % 2 ? row - 1 - c : c) * step, y + (r + 0.5) * down] }).flat()
}
/** So many places in rows, with the room there is for each. */
function places(n: number): [number, number, number, number][] {
  const across = Math.ceil(Math.sqrt(n * 1.25)), w = 1000 / across, h = 800 / Math.ceil(n / across)
  return times(n, (i) => [(i % across) * w, Math.floor(i / across) * h, w, h])
}
const area = (p: ArrayLike<number>) => { let a = 0; for (let i = 0, n = p.length; i < n; i += 2) a += p[i]! * p[(i + 3) % n]! - p[(i + 2) % n]! * p[i + 1]!; return Math.abs(a / 2) }

/** nearly all that is allowed; the rest is for the ways from row to row */
const POINTS = LIMITS.points * 0.9, INK = LIMITS.ink * 0.9
const way = (size: number) => Math.min(INK, (LIMITS.paint * 0.9) / size)

describe('what the eraser leaves', () => {
  /** The rule, word for word: every place on a stroke against every move of the erasers that came after it. */
  function rule(m: Mark, by: Mark[]): Mark[] {
    const under = (x: number, y: number) => by.some(({ p, s }) => {
      let best = (p[0]! - x) ** 2 + (p[1]! - y) ** 2
      for (let i = 3; i < p.length; i += 3) {
        const ax = p[i - 3]!, ay = p[i - 2]!, dx = p[i]! - ax, dy = p[i + 1]! - ay, l = dx * dx + dy * dy, t = l ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / l)) : 0
        best = Math.min(best, (ax + dx * t - x) ** 2 + (ay + dy * t - y) ** 2)
      }
      return best < (s / 2) ** 2
    })
    const { pts, closed } = markPath(m), n = pts.length / 2, pieces: number[][] = [[]], press = (i: number) => (isShape(m) ? 0.5 : m.p[i * 3 + 2]!)
    let all = 0, gone = 0
    const see = (x: number, y: number, q: number) => { all++; if (!under(x, y)) pieces[pieces.length - 1]!.push(x, y, q); else { gone++; pieces.push([]) } }
    see(pts[0]!, pts[1]!, press(0))
    for (let i = 1; i < (closed ? n + 1 : n); i++) {
      const a = i % n, u = pts[i * 2 - 2]!, v = pts[i * 2 - 1]!, x = pts[a * 2]!, y = pts[a * 2 + 1]!, r = press(i - 1), k = Math.max(1, Math.ceil(Math.hypot(x - u, y - v) / 5))
      for (let s = 1; s <= k; s++) see(u + ((x - u) * s) / k, v + ((y - v) * s) / k, r + ((press(a) - r) * s) / k)
    }
    if (!gone) return [m]
    if (m.s >= 15 || m.t === 'spray') return gone > 0.88 * all ? [] : [m]
    const left = pieces.filter((p) => p.length)
    if (left.length > 1 && closed && !under(pts[0]!, pts[1]!)) { const end = left.pop()!; left[0] = [...end, ...left[0]!.slice(3)] }
    const long = (p: number[]) => { let l = 0; for (let i = 3; i < p.length; i += 3) l += Math.hypot(p[i]! - p[i - 3]!, p[i + 1]! - p[i - 2]!); return l }
    return left.filter((p) => long(p) > Math.max(9, m.s * 1.6)).map((p) => ({ ...m, t: isShape(m) ? 'pen' : m.t, p }))
  }

  it('is what the plain rule says, for the drawings of people', () => {
    let cut = 0
    for (const [name, d] of Object.entries(people)) for (const size of [12, 40, 180]) {
      const x = d.marks.flatMap((m) => m.p.filter((_, i) => i % 3 === 0)), y = d.marks.flatMap((m) => m.p.filter((_, i) => i % 3 === 1)), [a, b, u, v] = [Math.min(...x), Math.max(...x), Math.min(...y), Math.max(...y)]
      const erasers = [mark('eraser', times(9, (i) => [a + ((b - a) * i) / 8, u + (v - u) * (0.5 + 0.3 * Math.sin(i * 2))]).flat(), size), mark('eraser', [(a + b) / 2, u], size)], left = survivors([...d.marks, ...erasers])
      d.marks.forEach((m, i) => { const meant = m.t === 'eraser' || m.t === 'fill' ? [m] : rule(m, erasers); expect(left[i], `${name}, stroke ${i}, eraser ${size}`).toEqual(meant); if (meant[0] !== m) cut++ })
    }
    expect(cut).toBeGreaterThan(50)
  })

  it('does not depend on how long the eraser rested on one spot', () => {
    const line = mark('pencil', [100, 400, 900, 400]), rested = mark('eraser', times(POINTS, () => [500, 400]).flat(), 60), tapped = mark('eraser', [500, 400], 60)
    expect(survivors([line, rested])[0]).toEqual(survivors([{ ...line }, tapped])[0])
    expect(survivors([line, rested])[0]).toHaveLength(2)
  })

  it('stays within the number of strokes a drawing may have, and keeps the long ones', () => {
    // a comb of thin erasers makes some 5,800 pieces of 200 lines
    const whole = mark('pencil', [20, 20, 20, 780]), lines = times(200, (i) => mark('pencil', [50, 20 + i * 3.8, 950, 20 + i * 3.8], 1)), comb = times(28, (i) => mark('eraser', [80 + i * 30, 0, 80 + i * 30, 800], 1))
    const left = survivors([whole, ...lines, ...comb]), pieces = left.slice(1, 201).flat()
    expect(left[0]).toEqual([whole])
    expect(pieces.length).toBeGreaterThan(LIMITS.marks / 2)
    expect(left.flat().length).toBeLessThanOrEqual(LIMITS.marks + 300)
    // the end of every line sticks out at the right
    expect(pieces.filter((m) => m.p.at(-3) === 950)).toHaveLength(200)
  })
})

describe('how closely a drawing is read', () => {
  const points = (d: Drawing) => analyze(d).strokes.reduce((n, s) => n + s.pts.length / 2, 0)

  it('leaves the drawings of people as they are', () => {
    for (const [name, d] of Object.entries(people)) { const n = most(d.marks); for (const m of d.marks) expect(inkOf(m, n), name).toBe(inkOf(m)) }
  })
  it('takes longer steps along endless scribbles, not along the small things beside them', () => {
    const small = mark('pencil', times(20, (i) => [900 + Math.cos(i / 3) * 40, 700 + Math.sin(i / 3) * 40]).flat()), d = sent(...times(4, (i) => mark('pencil', toAndFro(POINTS / 5, INK / 4, (i % 2) * 500, (i >> 1) * 400, 480, 380))), small), n = most(d.marks)
    expect(points(d)).toBeLessThanOrEqual(30_000)
    expect(points(d)).toBeGreaterThan(20_000)
    expect(inkOf(d.marks[4]!, n)).toBe(inkOf(d.marks[4]!))
  })
  it('does the same while the pen is still down', () => {
    const live = (far: number) => analyze(sent(), { live: [mark('pencil', toAndFro(1000, far))] }).strokes[0]!.pts.length / 2
    expect(live(INK)).toBe(30_000)
    expect(live(6000)).toBeGreaterThan(900)
  })
})

describe('the largest drawings there can be', () => {
  /** Processor time in milliseconds: other programs on the machine must not decide this. */
  const cpu = (work: () => void) => { const now = () => { const u = (process.threadCpuUsage ?? process.cpuUsage)(); return (u.user + u.system) / 1000 }, from = now(); work(); return now() - from }
  const N = LIMITS.marks, F = LIMITS.fills, rooms = places(F), turned = (xy: number[]) => xy.map((_, i) => xy[i % 2 ? i - 1 : i + 1]!)
  const painted = () => sent(...rooms.map(([x, y, w, h]) => mark('rect', [x + 3, y + 3, x + w - 3, y + h - 3])), ...rooms.map(([x, y, w, h], i) => mark('fill', [x + w / 2, y + h / 2], 1, 0x204060 + i)))
  const DRAWINGS: [string, () => Drawing][] = [
    ['one line over the whole paper', () => sent(mark('pencil', toAndFro(POINTS, way(5))))],
    ['a line rubbed out with the widest eraser', () => sent(mark('pencil', toAndFro(POINTS / 2, way(5) / 2)), mark('eraser', toAndFro(POINTS / 2, way(400) * 0.8), 400))],
    ['a line cut thousands of times by the thinnest', () => sent(mark('pencil', toAndFro(POINTS / 2, way(5) / 2)), mark('eraser', turned(toAndFro(POINTS / 2, way(1) / 2.2)), 1))],
    ['strokes and erasers in turn', () => sent(...times(N, (i) => mark(i % 2 ? 'eraser' : 'pencil', toAndFro((POINTS / N) | 0, way(12) / N / 2, 200 + (i % 90), 200, 90, 90), i % 2 ? 12 : 5)))],
    ['a room for every fill', painted],
    ['every fill in the same place', () => sent(...places(N - F).map(([x, y, w, h]) => mark('pencil', [x + w * 0.3, y + h * 0.3, x + w * 0.7, y + h * 0.7])), ...times(F, (i) => mark('fill', [1, 1], 1, 0x204060 + i)))],
    ['a fill beside one endless line', () => sent(mark('brush', toAndFro(POINTS, way(200)), 200), mark('fill', [1, 1], 1, 0xd63f26))],
  ]
  // the slowest needs one second on a laptop that is busy with ten other things
  it.each(DRAWINGS)('%s: read in time', (_, make) => { const d = make(); expect(cpu(() => { analyze(d) })).toBeLessThan(4000) }, 120_000)

  it('pours every colour into its own room', () => {
    const d = painted(), poured = floods(d.marks)
    expect(poured.size).toBe(F)
    rooms.forEach(([, , w, h], i) => { const { paths } = poured.get(F + i)!; expect(paths).toHaveLength(1); expect(Math.abs(area(paths[0]!) / ((w - 6) * (h - 6)) - 1)).toBeLessThan(0.12) })
  })
})
