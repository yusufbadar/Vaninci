/**
 * The recogniser: what it has to read, what it must never claim, and how long it may take.
 *
 * A wrong name is worse than none. What has no name is painted as the shape it is; what has the wrong one is painted
 * as something else. So every test here is stricter about wrong names than about missing ones.
 */
import { readdirSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { unpack } from '../src/engine/codec.ts'
import { rng } from '../src/engine/color.ts'
import { readBeast } from '../src/engine/objects/animals.ts'
import { readHouse } from '../src/engine/objects/built.ts'
import { analyze } from '../src/engine/scene/analyze.ts'
import type { Drawing, Kind, Mark, Scene, Tool } from '../src/engine/types.ts'
import { NIGHT } from './fixtures/night.ts'
import { everything, judge, read } from '../tools/score.ts'
import { arc, hand } from './fixtures/doodles.ts'
import { people } from './fixtures/people.ts'
import { board, called, draw, kept, NAMES, tuned } from './fixtures/quickdraw/board.ts'
import { careful, judged, TYPICAL } from './fixtures/typical.ts'

const drawing = (...marks: Mark[]): Drawing => ({ v: 1, marks })
const kinds = (s: Scene) => s.objects.map((o) => o.kind as string)
const named = (s: Scene) => kinds(s).filter((k) => !['form', 'line', 'mass'].includes(k))
const count = (s: Scene, k: Kind) => s.objects.filter((o) => o.kind === k).length
const mark = (t: Tool, p: number[], c = 0x111111, s = 5): Mark => ({ t, c, s, o: 1, p })
/** A broad band from edge to edge, the way people lay in a sky. */
const band = (y: number, c: number, s = 80) => hand([12, y, 340, y + 8, 660, y - 6, 990, y + 4], { t: 'brush', c, s, shake: 2 })
const BLUE = 0x2f6fd0

const all = await everything(), night = (await unpack(NIGHT)).marks

/* ------------------------------------------------------------------ our own test drawings */

describe('the gallery, a drawing of the evening and the doodles of real people', () => {
  /** What we cannot read yet. Everything else has to stay as good as it is. */
  const OPEN: Record<string, { missing?: number; loose?: number }> = {
    umbrella: { missing: 1 }, // four strokes nobody here could agree on
  }
  for (const [name, d, want] of all) {
    it(`${name}: ${want || 'nothing that has a name'}`, () => {
      const v = judge(read(d), want), open = OPEN[name] ?? {}
      expect(v.wrong, 'wrong names').toEqual([])
      expect(v.missing.length, `missing: ${v.missing.join(', ')}`).toBeLessThanOrEqual(open.missing ?? 0)
      expect(v.loose, 'marks left over').toBeLessThanOrEqual(open.loose ?? 0)
    })
  }
})

describe('the drawing the studio opens with', () => {
  const PLACE = ['hill', 'moon', 'house', 'conifer', 'tree', 'star']

  it('says the right thing after every single mark, and never water', () => {
    for (let n = 1; n <= night.length; n++) {
      const s = analyze(drawing(...night.slice(0, n)))
      expect(s.mood, `mark ${n}`).toBe('landscape')
      expect(kinds(s), `mark ${n}`).toContain('hill')
      expect(named(s).filter((k) => !PLACE.includes(k)), `mark ${n}`).toEqual([])
    }
  })

  it('is night, lit by a moon and three stars', () => {
    const s = analyze(drawing(...night))
    expect(s.night).toBe(1)
    expect(s.lights.map((l) => l.kind).sort()).toEqual(['moon', 'star', 'star', 'star'])
  })

  // however somebody draws that first line, it is the land
  const LINES: Record<string, number[]> = {
    'as it is': [15, 610, 170, 560, 330, 585, 500, 540, 690, 585, 850, 545, 988, 590],
    'two waves': [12, 622, 130, 560, 270, 520, 420, 566, 560, 596, 700, 556, 850, 528, 988, 580],
    'one hill': [12, 640, 180, 590, 400, 545, 620, 536, 820, 566, 990, 612],
    'a slope': [12, 560, 160, 540, 330, 556, 520, 598, 700, 606, 860, 582, 990, 570],
    'high hills': [12, 610, 120, 520, 250, 470, 390, 520, 500, 590, 640, 540, 800, 500, 990, 585],
  }
  const REST = [
    hand([...arc(806, 232, 64, 64, -2.35, 2.05), ...arc(777, 224, 56, 58, 1.35, -1.55)], { c: 0xf3c11b }),
    hand([560, 565, 562, 445, 725, 440, 730, 570]), hand([538, 448, 640, 352, 752, 440, 540, 447]), hand([625, 566, 624, 505, 662, 503, 664, 566]),
    hand([172, 640, 140, 520, 168, 360, 205, 205, 236, 370, 262, 520, 228, 642, 172, 640]),
  ]
  for (const [name, line] of Object.entries(LINES)) {
    it(`with another first line, ${name}`, () => {
      const marks = [hand(line), ...REST]
      for (let n = 1; n <= marks.length; n++) {
        const s = analyze(drawing(...marks.slice(0, n)))
        expect(kinds(s), `mark ${n}`).not.toContain('water')
        expect(s.mood, `mark ${n}`).toBe('landscape')
        expect(kinds(s).includes('hill') || s.horizonDrawn, `mark ${n}`).toBe(true)
      }
      expect(named(analyze(drawing(...marks)))).toEqual(expect.arrayContaining(['moon', 'house']))
    })
  }
})

/* ------------------------------------------------------------------ people and animals */

describe('people and animals, without being told', () => {
  const FOLDER = new URL('./fixtures/beings/', import.meta.url)
  /** Where we settle for something else: of somebody sitting in a frame only the face is named, the rest hangs on it. */
  const OTHER: Record<string, string> = { 'figure-in-frame-seated': 'face' }
  for (const file of readdirSync(FOLDER).filter((f) => f.endsWith('.json'))) {
    const name = file.slice(0, -5), { marks, hints } = JSON.parse(readFileSync(new URL(file, FOLDER), 'utf8')) as Drawing & { hints: { kind: string }[] }, want = OTHER[name] ?? hints.map((h) => h.kind).join(', ')
    it(`${name}: ${want}`, () => {
      const v = judge(read(drawing(...marks)), `${want}, ?form, ?line`)
      expect([v.missing, v.wrong]).toEqual([[], []])
    })
  }
  it('takes no clock, no doughnut and no ball for a face', () => {
    const ring = hand(arc(500, 400, 190, 190)), dot = (x: number, y: number) => hand(arc(x, y, 9, 9))
    const clock = drawing(ring, hand([500, 270, 498, 402, 590, 430]), dot(500, 240), dot(660, 400), dot(500, 560), dot(340, 400))
    const doughnut = drawing(ring, hand(arc(500, 395, 80, 76)), hand([400, 280, 418, 268]), hand([590, 270, 606, 284]), hand([420, 520, 440, 532]))
    const ball = drawing(ring, hand([312, 402, 500, 396, 688, 404]), hand([420, 232, 470, 400, 424, 566]))
    for (const d of [clock, doughnut, ball]) expect(named(analyze(d))).not.toContain('face')
    expect(named(analyze(drawing(ring, dot(430, 340), dot(570, 342), hand([415, 460, 500, 510, 585, 458]))))).toEqual(['face'])
  })
})

/* ------------------------------------------------------------------ frames, and lines gone over twice */

/** How far a drawing reaches. */
function extent(d: Drawing): [number, number, number, number] {
  const xs = d.marks.flatMap((m) => m.p.filter((_, i) => i % 3 === 0)), ys = d.marks.flatMap((m) => m.p.filter((_, i) => i % 3 === 1))
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]
}
const framed = (d: Drawing, gap = 22): Drawing => { const [a, b, c, e] = extent(d); return drawing(...d.marks, hand([a - gap, b - gap, a - gap, e + gap, c + gap, e + gap, c + gap, b - gap, a - gap, b - gap], { shake: 3 })) }

describe('a drawing in its frame', () => {
  it('is read as if there were no frame', () => {
    let found = 0, of = 0
    const wrong: string[] = []
    for (const [name, d, want] of all) {
      const [a, b, c, e] = extent(d)
      if (c - a > 960 || e - b > 740) continue
      const v = judge(read(framed(d)), `${want}, ?form, ?line`)
      found += v.found
      of += v.of
      wrong.push(...v.wrong.map((k) => `${name}: ${k}`))
    }
    expect(wrong).toEqual([])
    expect(found / of).toBeGreaterThan(0.95)
  }, 120_000)
  it('does not get a name from the frame', () => {
    for (const name of ['hello', 'scribble', 'hand']) for (const gap of [14, 30, 55]) expect(named(analyze(framed(people[name]!, gap))), `${name}, ${gap} away`).toEqual([])
  })
})

describe('lines gone over twice', () => {
  /** The same line again with a hand that wanders a little to either side. */
  const second = (m: Mark, r: () => number): Mark => {
    const a = r() * 6.3, b = r() * 6.3, f = 0.008 + r() * 0.01, p = [...m.p]
    for (let i = 0, along = 0; i < p.length; i += 3) { if (i) along += Math.hypot(m.p[i]! - m.p[i - 3]!, m.p[i + 1]! - m.p[i - 2]!); p[i]! += 3 * Math.sin(along * f + a); p[i + 1]! += 3 * Math.sin(along * f * 1.3 + b) }
    return { ...m, p }
  }
  const lines = (m: Mark) => (m.t === 'pencil' || m.t === 'pen' || m.t === 'line') && m.s < 16

  it('makes a mountain of three lines, however often each is drawn', () => {
    const sides = [mark('pencil', [150, 620, 0.5, 500, 180, 0.5]), mark('pencil', [500, 180, 0.5, 850, 620, 0.5]), mark('pencil', [850, 620, 0.5, 150, 620, 0.5])], r = rng(3)
    for (const marks of [sides, [...sides, ...sides.map((m) => ({ ...m }))], sides.flatMap((m) => [m, { ...m }, { ...m }])]) expect(named(analyze(drawing(...marks)))).toEqual(['mountain'])
    // gone round in one closed line it is a triangle, and a triangle has no name
    expect(['', 'mountain']).toContain(named(analyze(drawing(...sides, hand([150, 620, 500, 180, 850, 620, 150, 620], { shake: 2 })))).join())
    expect(second(sides[0]!, r).p).not.toEqual(sides[0]!.p)
  })
  it('finds nearly everything in drawings where every line was gone over', () => {
    const r = rng(11)
    let found = 0, of = 0, wrong = 0
    for (const [, d, want] of all) { const v = judge(read(drawing(...d.marks.flatMap((m) => (lines(m) ? [m, second(m, r)] : [m])))), `${want}, ?form, ?line`); found += v.found; of += v.of; wrong += v.wrong.length }
    expect(found / of).toBeGreaterThan(0.94)
    expect(wrong).toBeLessThanOrEqual(2)
  }, 120_000)
  it('keeps lines apart that only lie close together, and the floor of a house on the ground', () => {
    const strings = Array.from({ length: 6 }, (_, i) => hand([300, 300 + i * 7, 700, 300 + i * 7], { shake: 0 }))
    expect(analyze(drawing(...strings)).strokes).toHaveLength(6)
    const site = [hand([20, 600, 980, 602], { shake: 1 }), hand([380, 602, 382, 420], { shake: 1 }), hand([380, 601, 620, 600], { shake: 1 }), hand([620, 600, 618, 420], { shake: 1 }), hand([360, 424, 500, 300, 642, 424, 360, 424], { shake: 1 })]
    expect(analyze(drawing(...site)).strokes).toHaveLength(5)
  })
  it('takes another colour for another line', () => {
    const ring = arc(500, 400, 150, 150)
    expect(analyze(drawing(hand(ring), hand(ring, { c: 0xe8442a }))).strokes).toHaveLength(2)
  })
})

/* ------------------------------------------------------------------ what kind of picture it is */

describe('land, sea and sky', () => {
  it('reads a sunset laid in with broad bands as sky over water', () => {
    const s = analyze(drawing(band(73, 0x6a3d9a), band(234, 0xf0803c), band(383, 0xf8d040), band(560, 0x1f3f7a, 100), band(680, 0x1f3f7a, 100)))
    expect(s.strokes.slice(0, 3).map((k) => k.role)).toEqual(['sky', 'sky', 'sky'])
    expect(kinds(s)).not.toContain('mass')
    expect(s.mood).toBe('seascape')
  })
  it('takes a band above a drawn horizon for sky in any colour, and below it for ground', () => {
    const s = analyze(drawing(hand([10, 520, 500, 516, 990, 522]), band(430, 0x57b04a), band(640, 0xe8c030)))
    expect(s.strokes.map((k) => k.role)).toEqual(['horizon', 'sky', 'ground'])
  })
  it('reads a steep blue zigzag along the lower edge as water, a green one as grass', () => {
    const zig = Array.from({ length: 60 }, (_, i) => [48 + i * 15, i % 2 ? 625 : 772]).flat()
    expect(named(analyze(drawing(hand(zig, { c: BLUE }))))).toEqual(['water'])
    expect(named(analyze(drawing(hand(zig, { c: 0x2e8b2e }))))).toEqual(['grass'])
  })
  it('puts a palm tree over waves on an island', () => {
    expect(analyze(people.island!).mood).toBe('seascape')
  })
  it('sees the night in a lone star, and the moon in a pale disc on a dark sky', () => {
    const star = hand([500, 250, 540, 390, 680, 392, 565, 470, 610, 600, 500, 520, 390, 600, 435, 470, 320, 392, 460, 390, 500, 250], { shake: 2 })
    const lone = analyze(drawing(star))
    expect([lone.mood, lone.night, named(lone)]).toEqual(['landscape', 1, ['star']])
    // drawn as a ring, or filled in with one scribble
    const ring = arc(740, 150, 60, 60), rings = Array.from({ length: 9 }, (_, k) => arc(740, 150, 60 - k * 6, 60 - k * 6)).flat()
    for (const disc of [ring, rings]) {
      const pale = hand(disc, { c: 0xf8e890, s: 8, shake: 1 }), dark = analyze(drawing(band(60, 0x14204a, 110), band(170, 0x14204a, 110), band(280, 0x14204a, 110), pale))
      expect([dark.night, named(dark)]).toEqual([1, ['moon']])
      expect(named(analyze(drawing(pale)))).toEqual(['sun'])
    }
  })
  it('makes rain of a cloud with closed drops under it', () => {
    const cloud = hand([310, 300, 330, 235, 400, 215, 450, 170, 540, 165, 590, 210, 660, 215, 700, 270, 690, 320, 620, 335, 500, 338, 380, 335, 310, 300], { shake: 3 })
    const drop = (x: number, y: number) => hand([x, y, x + 14, y + 30, x, y + 44, x - 14, y + 30, x, y], { shake: 1 })
    const s = analyze(drawing(cloud, drop(380, 400), drop(480, 440), drop(600, 410)))
    expect(named(s)).toEqual(['rain'])
    expect(s.objects[0]!.strokes).toHaveLength(4)
  })
  it('never lets a road begin under a face', () => {
    for (const [name, d] of all) {
      const s = analyze(d), heads = s.objects.filter((o) => o.kind === 'face' || o.kind === 'figure')
      for (const p of s.objects.filter((o) => o.kind === 'path')) for (const h of heads) {
        const under = p.box.y > h.box.y && p.box.y < h.box.y + 1.3 * h.box.h && p.box.x < h.box.x + h.box.w && p.box.x + p.box.w > h.box.x
        expect(under, name).toBe(false)
      }
    }
  })
})

/* ------------------------------------------------------------------ paint, tools and the visitor's word */

const WALL = [330, 330, 332, 565, 585, 560, 580, 335, 328, 332], ROOF = [300, 338, 455, 205, 612, 335], DOOR = [425, 562, 424, 455, 485, 452, 488, 560]
const house = [hand(WALL), hand(ROOF), hand(DOOR)]

describe('paint, erasers and shapes', () => {
  it('gives a poured colour to the wall it fills, and a poured sky to the sky', () => {
    const s = analyze(drawing(...house, mark('fill', [370, 500, 0.5], 0xe8442a), mark('fill', [60, 60, 0.5], 0x9ad0f5)))
    expect(named(s)).toEqual(['house'])
    expect(s.objects[0]!.strokes).toContain(3)
    expect(s.objects[0]!.tint![0]).toBeGreaterThan(0.7)
    expect(['sky', 'ground']).toContain(s.strokes[4]!.role)
  })
  it('leaves nothing where the eraser went', () => {
    const wipe = mark('eraser', [180, 420, 0.5, 740, 420, 0.5], 0xffffff, 600)
    const s = analyze(drawing(...house, wipe))
    expect(named(s)).toEqual([])
    expect(named(analyze(drawing(...house, mark('eraser', [60, 80, 0.5, 200, 80, 0.5], 0xffffff, 40))))).toEqual(['house'])
  })
  it('takes a sprayed patch for paint, not for a thing', () => {
    const s = analyze(drawing(mark('spray', [500, 600, 0.5, 560, 620, 0.5, 520, 660, 0.5], 0xe8442a, 90)))
    expect(kinds(s)).toEqual(['mass'])
  })
  it('knows a house made with the shape tools, and does not bend its lines', () => {
    const s = analyze(drawing(mark('rect', [320, 340, 0.5, 600, 580, 0.5]), mark('triangle', [290, 200, 0.5, 630, 340, 0.5]), mark('rect', [430, 470, 0.5, 490, 580, 0.5])))
    expect(named(s)).toEqual(['house'])
    const xs = [...s.strokes[0]!.pts].filter((_, i) => i % 2 === 0)
    expect(Math.min(...xs)).toBeCloseTo(320, 0)
    expect(Math.max(...xs)).toBeCloseTo(600, 0)
  })
  it('lets the visitor say that it is no house', () => {
    const key = 'house:0'
    for (const s of [analyze(drawing(...house), { ignore: [key] }), analyze({ ...drawing(...house), not: [key] })]) {
      expect(kinds(s)).not.toContain('house')
      expect(s.strokes).toHaveLength(3)
    }
    expect(named(analyze(drawing(...house)))).toEqual(['house'])
  })
  it('lights the room with a candle', () => {
    const lamp = all.map(([, d]) => analyze(d)).find((s) => count(s, 'candle'))!
    expect(lamp.lights.some((l) => l.kind === 'lamp')).toBe(true)
  })
  it('paints what is inside a shape after the shape, unless the shape is a picture frame', () => {
    const heart = hand([500, 520, 380, 400, 400, 320, 470, 310, 500, 360, 530, 310, 600, 320, 620, 400, 500, 520], { c: 0xe8442a }), z = (s: Scene, k: string) => s.objects.find((o) => o.kind === k)!.z
    const plate = analyze(drawing(heart, hand(arc(500, 400, 330, 280))))
    expect(z(plate, 'heart')).toBeGreaterThan(z(plate, 'form'))
    // changed on purpose: a box round a thing we know is its frame. The painter tells a frame from a solid by what it holds not being lifted
    const framed = analyze(drawing(heart, hand([200, 150, 205, 650, 800, 645, 795, 155, 200, 150])))
    expect(framed.objects.find((o) => o.kind === 'form')!.parts.frame).toEqual([1])
    expect(framed.strokes[1]!.role).toBe('frame')
    expect(z(framed, 'heart')).toBeLessThan(z(framed, 'form'))
  })
})

/* ------------------------------------------------------------------ calm while somebody draws */

const plain = (s: Scene) => JSON.stringify({ o: s.objects.map((o) => [o.kind, o.conf, o.box, o.strokes, o.outline && [...o.outline], o.parts, o.z]), m: s.mood, n: s.night, h: s.horizon, k: s.strokes.map((k) => [k.role, k.object, k.mark]) })

describe('steady', () => {
  it('changes nothing that is recognised while the next stroke is still under the pen', () => {
    for (const name of ['cottage', 'cat', 'sailing', 'night', 'flower']) {
      const marks = people[name]!.marks
      for (let n = 1; n < Math.min(marks.length, 9); n++) {
        const done = drawing(...marks.slice(0, n)), was = analyze(done), next = marks[n]!, points = next.p.length / 3
        for (let k = 1; k <= points; k += Math.max(1, points >> 3)) {
          const now = analyze(done, { live: [{ ...next, p: next.p.slice(0, k * 3) }] })
          expect(now.objects.map((o) => [o.kind, o.strokes]), `${name}, mark ${n + 1}`).toEqual(was.objects.map((o) => [o.kind, o.strokes]))
        }
      }
    }
  })
  it('reads the same drawing the same way, whatever was read before it', () => {
    const picks = all.filter((_, i) => i % 6 === 0), first = picks.map(([, d]) => plain(analyze(structuredClone(d))))
    for (const [, d] of all.slice().reverse()) analyze(d)
    picks.forEach(([name, d], i) => expect(plain(analyze(structuredClone(d))), name).toBe(first[i]))
  })
  it('gives the same after an undo as before', () => {
    const marks = people.cottage!.marks, before = plain(analyze(drawing(...marks.slice(0, 8))))
    analyze(drawing(...marks))
    expect(plain(analyze(drawing(...marks.slice(0, 8))))).toBe(before)
  })
})

/* ------------------------------------------------------------------ whatever comes in */

describe('nonsense', () => {
  const sound = (s: Scene, n: number) => {
    for (const o of s.objects) {
      expect(o.strokes.length).toBeGreaterThan(0)
      for (const i of o.strokes) expect(s.strokes[i]).toBeDefined()
      for (const v of [o.box.x, o.box.y, o.box.w, o.box.h, o.z, o.conf, ...Object.values(o.parts).flat(), ...(o.outline ?? [])]) expect(Number.isFinite(v)).toBe(true)
    }
    for (const k of s.strokes) { expect(k.mark).toBeLessThan(n); expect(k.pts.length % 2).toBe(0); for (const v of k.pts) if (!Number.isFinite(v)) throw new Error('a point that is no number') }
    expect(Number.isFinite(s.horizon)).toBe(true)
  }

  it('survives anything a hand, a bug or a joker can put on the board', () => {
    const r = rng(77), pick = <T>(l: readonly T[]) => l[Math.floor(r() * l.length)]!, TOOLS: Tool[] = ['pencil', 'pen', 'brush', 'marker', 'spray', 'eraser', 'fill', 'line', 'rect', 'ellipse', 'triangle', 'star']
    for (let round = 0; round < 80; round++) {
      const marks = Array.from({ length: 1 + Math.floor(r() * 14) }, () => {
        const way = r(), n = way < 0.12 ? 1 : way < 0.2 ? 2 : 2 + Math.floor(r() * 90), step = pick([0, 1, 12, 90, 900]), p: number[] = []
        let x = r() * 1000, y = r() * 800
        for (let i = 0; i < n; i++) { p.push(x, y, r()); x += (r() - 0.5) * step; y += (r() - 0.5) * step }
        return mark(pick(TOOLS), p, Math.floor(r() * 0xffffff), pick([1, 5, 18, 90, 300]))
      })
      sound(analyze(drawing(...marks)), marks.length)
    }
  }, 120_000)
  it('gives no name to letters, a scribble, a circle or a square', () => {
    for (const d of [people.hello!, people.scribble!, people.hand!, drawing(hand(arc(500, 400, 150, 150))), drawing(hand([350, 250, 352, 550, 650, 552, 648, 248, 350, 250]))]) expect(named(analyze(d))).toEqual([])
  })
  it('gives nothing for nothing', () => {
    expect(analyze(drawing()).mood).toBe('empty')
    expect(analyze(drawing()).objects).toEqual([])
  })
})

/* ------------------------------------------------------------------ the habits of people who do not draw */

describe('the habits of people who do not draw', () => {
  /** Hatching: one line back and forth between two edges. */
  const hatch = (x0: number, y0: number, x1: number, y1: number, c: number, gap = 9): Mark => {
    const p: number[] = []
    for (let y = y0, i = 0; y <= y1; y += gap, i++) for (const q of [i % 2, 1 - (i % 2)]) p.push(q ? x1 : x0, y, 0.5)
    return mark('pencil', p, c)
  }
  const dot = (x: number, y: number, q = 9) => hand(arc(x, y, q, q)), smile = [430, 490, 460, 520, 500, 530, 540, 520, 572, 488]
  const only = (kind: string, ...marks: Mark[]) => { const s = analyze(drawing(...marks)); expect(named(s)).toEqual([kind]); return s }

  it('takes blue and green hatching for sky and ground, and finds the house between them', () => {
    const s = only('house', hand([40, 600, 960, 600]), hand([300, 600, 300, 400, 520, 400, 520, 600]), hand([270, 400, 410, 270, 550, 400]), hatch(20, 20, 985, 240, 0x2a5fb0, 3), hatch(20, 620, 985, 780, 0x2f8f5b, 3))
    expect(s.strokes.map((k) => k.role)).toEqual(['horizon', 'wall', 'roof', 'sky', 'ground'])
    expect(kinds(s)).not.toContain('line')
  })
  it('keeps the name of what was coloured in', () => {
    const yellow = 0xf3b51b, green = 0x2f8f3b, red = 0xd8322a, rays = [0, 1, 2, 3, 4, 5, 6, 7].map((k) => { const a = (k * Math.PI) / 4, x = Math.cos(a), y = Math.sin(a); return hand([500 + 110 * x, 380 + 110 * y, 500 + 165 * x, 380 + 165 * y], { c: yellow }) })
    only('sun', hand(arc(500, 380, 90, 90), { c: yellow }), ...rays, hatch(445, 320, 555, 442, yellow))
    only('heart', hand([500, 560, 380, 440, 345, 350, 390, 280, 460, 290, 500, 350, 540, 290, 612, 282, 655, 350, 620, 440, 500, 560], { c: red }), hatch(400, 340, 600, 440, red))
    only('tree', hand([470, 640, 474, 480]), hand([530, 640, 526, 480]), hand(arc(500, 380, 130, 115), { c: green }), hatch(420, 310, 580, 450, green))
  })
  it('finds the face in a head that is open at the top, in one full of hair, and with rings for eyes', () => {
    const open = [350, 260, 345, 400, 372, 520, 440, 596, 505, 610, 575, 590, 634, 510, 655, 400, 652, 262]
    only('face', hand(open), dot(440, 370), dot(565, 372), hand(smile))
    only('face', hand(open), dot(440, 370, 30), dot(565, 372, 30), hand(smile))
    only('face', hand(arc(500, 400, 190, 190)), dot(430, 345, 32), dot(570, 345, 32), hand([410, 460, 450, 500, 500, 512, 550, 500, 590, 458]))
    const s = only('face', hand([330, 640, 318, 420, 360, 240, 500, 180, 640, 236, 688, 420, 672, 640]), hand(arc(500, 420, 130, 170)), dot(452, 380), dot(550, 382), hand([450, 490, 500, 515, 552, 488]))
    expect(s.strokes[0]!.role).toBe('hair')
    expect(s.strokes[1]!.role).toBe('outline')
  })
  it('finds a fish drawn in one line, and takes its outline for no picture frame', () => {
    const line = [720, 300, 640, 380, 560, 330, 450, 300, 340, 330, 270, 400, 340, 470, 450, 500, 560, 470, 640, 405, 720, 500], round = [262, 400, 330, 325, 450, 290, 560, 320, 640, 385, 735, 300, 712, 400, 738, 502, 642, 418, 560, 482, 450, 512, 330, 478, 262, 400]
    for (const p of [line, [...line, 722, 300], round]) expect(only('fish', hand(p), dot(340, 385, 7)).strokes.map((k) => k.role)).not.toContain('frame')
  })
  it('takes a crescent at a cup for its handle, and the cross on a church for no star', () => {
    const cup = analyze(drawing(hand([400, 320, 415, 540, 590, 540, 605, 320, 400, 320], { shake: 1 }), hand([...arc(606, 420, 60, 60, -1.3, 1.3), ...arc(588, 420, 42, 42, 1.2, -1.2), 622, 362], { shake: 1 })))
    expect(kinds(cup)).not.toContain('moon')
    expect(cup.night).toBe(0)
    expect(only('house', hand([350, 420, 350, 640, 600, 640, 600, 420, 350, 420]), hand([350, 420, 475, 280, 600, 420]), hand([475, 200, 475, 280]), hand([445, 225, 505, 225])).night).toBe(0)
  })
})

/* ------------------------------------------------------------------ what was misread once */

describe('what was misread once', () => {
  const fixture = (path: string) => (JSON.parse(readFileSync(new URL(`./fixtures/${path}.json`, import.meta.url), 'utf8')) as Drawing).marks
  /** Every name there has to be, in alphabetical order, and no other. */
  const reads = (marks: Mark[], want: string) => { const s = analyze(drawing(...marks)); expect(named(s).sort().join(' ')).toBe(want); return s }

  it('a full page: a mountain, a church, a house and a tree are no bicycle, and a dog between flowers is none of them', () => {
    // the third flower, stem and petals in one go, is only half sure: it stays a drawing
    reads(board('full'), 'bird car cat cloud cloud figure figure figure flower flower house house mountain sun tree tree')
  })
  it('wheels are rings that stand apart, not eyes, petals, craters or the windows of an airplane', () => {
    reads(board('smallface'), 'face')
    reads(board('flowers3'), 'flower flower flower')
    reads(board('airplane'), 'airplane')
    reads(fixture('nature/real-moons'), 'moon moon moon moon moon')
  })
  it('a pond under a mountain and a tree is no hull, and a ring over a castle no heart', () => {
    reads(fixture('nature/lake'), 'mountain sun tree water')
    reads(fixture('made/castle-night'), 'castle sun')
  })
  it('a whole cow, though it has spots, eyes and an udder, is painted whole and not as a head', () => {
    const s = reads(board('cow'), 'cow'), beast = (r: Scene) => readBeast({ scene: r } as never, r.objects[0]!, 'dog')
    expect(beast(s).whole).not.toBeNull()
    // two ears that hang to the chin have a gap between them as well
    const ears = analyze(drawing(hand([440, 340, 420, 470, 370, 590, 320, 605, 270, 540, 262, 400, 320, 280, 430, 225, 500, 218, 575, 225, 690, 285, 742, 400, 735, 540, 680, 605, 632, 590, 580, 470, 560, 340]), hand([420, 380, 412, 500, 440, 610, 500, 640, 560, 610, 588, 500, 580, 380]), hand(arc(460, 330, 11, 11)), hand(arc(540, 330, 11, 11)), hand(arc(500, 610, 26, 18))))
    for (const o of ears.objects.filter((q) => q.kind === 'dog')) expect(readBeast({ scene: ears } as never, o, 'dog').whole).toBeNull()
  })
  it('a fish and a bicycle by the book, though the table has no idea', () => {
    for (const i of [2, 20]) reads(draw(tuned('fish')[i]!), 'fish')
    reads(draw(tuned('bicycle')[9]!), 'bicycle')
  })
  const roles = (s: Scene, role: string) => s.strokes.flatMap((k, i) => (k.role === role ? [i] : []))
  it('a head with a flat top is no cup, and shut eyes are long lines', () => {
    reads(board('flat'), 'face')
  })
  it('a snowman whose hat, head and belly do not meet', () => {
    // the table alone is not sure enough; balls that grow downward and something only a snowman has are
    reads(board('snowman'), 'snowman')
  })
  it('raised eyebrows are brows and no horns, and the rings round the pupils are the eyes', () => {
    const s = reads(fixture('beings/face-oh'), 'face')
    expect([roles(s, 'brow'), roles(s, 'eye'), roles(s, 'pupil'), roles(s, 'hair')]).toEqual([[5, 6], [1, 2], [3, 4], []])
  })
  it('one green pencil for the whole head is a line colour, a second pencil is a wish', () => {
    const s = reads(board('green'), 'face')
    expect(s.objects[0]!.tint).toBeNull()
    expect(s.strokes.every((k) => k.neutral)).toBe(true)
    const two = analyze(drawing(...board('green').map((m, i) => (i === 5 ? { ...m, c: 0xb5402f } : m))))
    expect(two.strokes.some((k) => !k.neutral)).toBe(true)
  })
  it('bows with posts, stones, banks or a road are a bridge, neither hills nor a rainbow', () => {
    reads(fixture('made/bridge-planks'), 'bridge water')
    reads(fixture('made/bridge-stone'), 'bridge')
    const bow = (r: number) => hand(arc(500, 420, r, r, Math.PI, 2 * Math.PI)), rib = (a: number) => hand([500 + 250 * Math.cos(a), 420 + 250 * Math.sin(a), 500 + 200 * Math.cos(a), 420 + 200 * Math.sin(a)])
    reads([bow(250), bow(200)], 'rainbow')
    reads([bow(250), bow(200), rib(3.6), rib(4.2), rib(4.8), rib(5.5)], 'bridge')
    reads([bow(250), bow(200), hand([120, 424, 190, 422, 250, 420]), hand([750, 420, 820, 424, 890, 422])], 'bridge')
  })
  it('a dome on a line with a crook is an umbrella, on two lines a tree or a mushroom', () => {
    reads(board('umbrella'), 'umbrella')
    const dome = hand([300, 400, 320, 300, 400, 220, 500, 200, 600, 220, 680, 300, 700, 400, 600, 385, 500, 400, 400, 385, 300, 400]), crook = [500, 400, 500, 480, 500, 560, 500, 620, 488, 650, 460, 660, 436, 645, 430, 620]
    expect(called([dome, hand(crook)])).toBe('umbrella')
    expect(called([dome, hand([450, 400, 455, 500, 450, 640]), hand([550, 400, 545, 500, 552, 640])])).not.toBe('umbrella')
  })
  it('rings on strings that float over the ground are balloons, and lollipops stand on it', () => {
    reads(fixture('made/balloon-toys'), 'balloon balloon balloon')
    const s = analyze(drawing(hand([20, 600, 300, 604, 700, 598, 980, 602]), hand(arc(500, 330, 90, 100)), hand([500, 430, 501, 520, 500, 602])))
    expect(named(s)).not.toContain('balloon')
  })
  it('a flame on a slender foot is a candle and no cup', () => {
    const s = reads(board('candle'), 'candle')
    expect(roles(s, 'flame')).toEqual([1])
  })
  it('clouds: flat ones over falling drops, and some drawn bow by bow', () => {
    reads(board('rain'), 'cloud cloud cloud rain')
    reads(fixture('nature/clouds-in-pieces'), 'cloud cloud')
  })
  it('battlements are a castle, not a range of hills', () => {
    reads(board('castle8'), 'castle')
  })
  it('three trees side by side: a crown may be open where the trunk goes in, and the trunk short', () => {
    reads(fixture('nature/real-trees-2'), 'tree tree tree')
  })
  it('hair that stands on end is hair all round the head', () => {
    expect(roles(reads(board('spiky'), 'face'), 'hair')).toEqual([4, 5, 6, 7, 8])
  })
  it('a row of posts with a rail through them is a fence, even where the rails run right across; grass on the ground is none', () => {
    for (const [file, rail] of [['fence-pickets', [0, 10, 11]], ['fence-posts', [0, 1]]] as const) expect(roles(reads(fixture(`made/${file}`), 'fence'), 'rail')).toEqual(rail)
    reads(fixture('made/fence-tiny'), 'fence fence fence')
    reads(fixture('made/fence-zigzag'), 'fence')
    const blades = Array.from({ length: 9 }, (_, i) => hand([300 + 44 * i, 604, 296 + 44 * i + (i % 3) * 9, 556, 306 + 44 * i + (i % 2) * 12, 520]))
    expect(named(analyze(drawing(hand([20, 600, 500, 604, 980, 602]), ...blades)))).not.toContain('fence')
  })
  it('a flat bowl with an oar over its edge is a rowing boat', () => {
    expect(roles(reads(fixture('made/boat-row'), 'boat'), 'oar')).toEqual([1])
  })
  it('two wheels under a lumpy body are no trunk', () => {
    reads(fixture('made/car-ugly'), 'car hill')
  })
  it('things that stand well apart, each with every part it should have, are not one thing that looks like none of them', () => {
    reads(fixture('made/balloon-fleet'), 'balloon balloon balloon balloon') // a rain of balloons
    reads(fixture('nature/mountain-two'), 'mountain mountain')
    reads(fixture('nature/rainbow'), 'rainbow tree')
  })
  it('steep peaks with straight flanks are mountains, and a few lines by themselves no water', () => {
    reads(fixture('nature/mountain-green'), 'mountain sun')
    reads(fixture('nature/mountain-zigzag'), 'mountain')
    reads(fixture('nature/sea-waves'), 'water')
    expect(named(analyze(drawing(...fixture('made/lines-table'))))).not.toContain('water')
    expect(named(analyze(drawing(...fixture('made/lines-sea'))))).not.toContain('water')
  })
  it('two banks that run down from the horizon are a river, two lines from the door to the foot of the picture a road', () => {
    reads(fixture('nature/river'), 'water')
    const land = hand([10, 420, 300, 424, 700, 418, 990, 422])
    reads([land, hand([430, 424, 380, 500, 440, 580, 330, 680, 260, 780]), hand([520, 420, 500, 500, 590, 580, 540, 680, 610, 780])], 'water')
    reads([land, hand([400, 424, 340, 560, 220, 780]), hand([600, 420, 660, 560, 790, 780])], 'path')
    // a board on two legs
    expect(named(analyze(drawing(hand([200, 420, 500, 424, 800, 418]), hand([230, 422, 232, 600, 228, 780]), hand([770, 420, 768, 600, 772, 780]))))).not.toContain('water')
  })
  it('two hills and a tree on one of them, whatever else is on the paper', () => {
    reads(fixture('nature/hills'), 'hill hill tree')
  })
  it('a house has walls that close, a roof on them and a door: a tower on it, a porch or a lane change nothing about that', () => {
    expect(named(analyze(drawing(...fixture('made/house-tower'))))).toContain('house')
    const front = [hand([360, 400, 362, 640, 640, 642, 638, 398, 360, 400]), hand([335, 402, 500, 250, 665, 400, 335, 402]), hand([470, 640, 468, 540, 530, 540, 532, 640])]
    reads(front, 'house')
    expect(named(analyze(drawing(...front, hand([468, 644, 430, 700, 330, 770]), hand([532, 644, 520, 700, 470, 772]))))).toContain('house')
  })
  it('two peaks side by side are mountains and no camp', () => {
    for (const f of ['nature/mountain-two', 'nature/mountain-triangles']) expect(named(analyze(drawing(...fixture(f))))).not.toContain('tent')
    const peak = (x: number, w: number, h: number) => hand([x - w, 600, x, 600 - h, x + w, 602, x - w, 600])
    expect(named(analyze(drawing(peak(380, 170, 260), peak(640, 150, 220))))).not.toContain('tent')
  })
  it('what stands on four legs is no dog without a head, and an animal no table', () => {
    const legs = [hand([330, 520, 328, 700]), hand([660, 520, 664, 700]), hand([420, 480, 418, 650]), hand([740, 480, 744, 655])], seat = hand([330, 520, 420, 470, 742, 472, 662, 522, 330, 520])
    for (const marks of [[seat, ...legs], [seat, ...legs, hand([420, 470, 418, 240, 742, 238, 742, 472])]]) expect(named(analyze(drawing(...marks)))).not.toContain('dog')
    expect(named(analyze(drawing(...fixture('beings/dog-side'))))).not.toContain('table')
  })
  it('a spiral is no snail, a triangle of bare lines no tent, a plant in a pot no boat', () => {
    expect(named(analyze(drawing(...fixture('made/abstract-spiral'))))).toEqual([])
    const pot = hand([300, 452, 330, 600, 420, 645, 580, 645, 670, 600, 704, 454, 300, 452]), stem = (x: number, y: number) => hand([x, 452, x + 6, y])
    const leaf = (x: number, y: number) => hand([x, y + 90, x - 50, y + 30, x, y - 40, x + 50, y + 30, x, y + 90])
    expect(named(analyze(drawing(pot, stem(420, 320), stem(540, 300), leaf(420, 240), leaf(540, 215))))).not.toContain('boat')
    // and with both: the outline once, and three lines on it
    expect(named(analyze(drawing(hand([300, 600, 500, 250, 700, 602], { shake: 1 }), hand([298, 600, 702, 602], { shake: 1 }))))).not.toContain('tent')
  })
  it('waves inside a closed shape are no water', () => {
    const loaf = hand(arc(500, 400, 260, 110)), wave = hand([330, 400, 380, 370, 430, 410, 480, 372, 530, 412, 580, 374, 630, 410, 670, 384])
    expect(named(analyze(drawing(loaf, wave)))).not.toContain('water')
  })
  it('towers with battlements are a castle, though the whole has the outline of a house', () => {
    reads([hand([189, 639, 200, 536, 193, 492, 202, 356, 196, 312, 233, 308, 232, 335, 267, 332, 270, 304, 303, 314, 298, 348, 324, 342, 330, 367, 325, 410, 334, 472, 321, 564, 319, 648]), hand([321, 440, 352, 433, 354, 467, 390, 472, 403, 471, 411, 438, 455, 438, 462, 473, 503, 463, 498, 435, 538, 440, 545, 474, 586, 474, 593, 443, 634, 443]), hand([617, 645, 614, 602, 628, 449, 622, 389, 634, 260, 682, 178, 700, 124, 722, 183, 781, 283, 794, 421, 785, 574, 796, 646]), hand([627, 261, 772, 291]), hand([700, 122, 711, 61, 772, 76, 718, 93]), hand([420, 642, 434, 558, 450, 533, 468, 526, 494, 538, 510, 569, 515, 598, 505, 658]), hand([237, 420, 238, 476, 263, 475, 253, 425, 222, 427]), hand([684, 350, 674, 408, 710, 410, 705, 359, 664, 365]), hand([120, 646, 178, 647, 240, 662, 308, 666, 505, 636, 552, 645, 895, 646])], 'castle')
  })
  /** Careful drawings by our own critics: colour, width, then x and y in turn. */
  const doubt = (name: string): Mark[] => (JSON.parse(readFileSync(new URL('./fixtures/doubts.json', import.meta.url), 'utf8')) as Record<string, number[][]>)[name]!.map(([c, s, ...p]) => mark('pencil', p.flatMap((v, i) => (i % 2 ? [v, 0.5] : [v])), c, s))
  const beasts = JSON.parse(readFileSync(new URL('./fixtures/menagerie/doodles.json', import.meta.url), 'utf8')) as Record<string, number[][][]>
  const beast = (kind: string, n: number, mirror = false) => beasts[kind]![n]!.map((p) => mark('pencil', p.flatMap((v, i) => (i % 2 ? [v, 0.5] : [mirror ? 1000 - v : v]))))

  it('a face at the end of a larger body, beside it, is an animal\'s; over a body it is a person\'s', () => {
    // whose it is nobody can tell: better no name than a dog's
    for (const m of [false, true]) expect(named(analyze(drawing(...beast('bear', 0, m))))).not.toContain('dog')
    const face = [hand(arc(500, 250, 80, 84)), hand([470, 230, 472, 246]), hand([528, 230, 530, 246]), hand([465, 280, 500, 300, 535, 280])], body = (x: number, y: number) => hand(arc(x, y, 190, 110))
    expect(named(analyze(drawing(...face, body(765, 320))))).not.toContain('face')
    expect(named(analyze(drawing(...face, hand(arc(500, 440, 100, 112)))))).not.toContain('dog')
    // nor is somebody with a balloon at some distance
    expect(named(analyze(drawing(...face, body(820, 320))))).toContain('face')
  })
  it('ears on top of a head are no person\'s: round ones a bear\'s, pointed ones a cat\'s, long ones a rabbit\'s', () => {
    for (const m of [false, true]) reads(beast('bear', 1, m), 'bear')
    const head = [hand(arc(500, 430, 130, 128)), hand([450, 400, 452, 416]), hand([548, 400, 550, 416]), hand([450, 480, 500, 508, 550, 480])], of = (...ears: Mark[]) => named(analyze(drawing(...head, ...ears))).join(' ')
    expect(of()).toBe('face')
    expect(of(hand(arc(405, 312, 42, 42)), hand(arc(595, 312, 42, 42)))).toBe('bear')
    expect(of(hand([382, 372, 392, 262, 462, 304]), hand([538, 304, 608, 262, 618, 372]))).toBe('cat')
    expect(of(hand([440, 312, 410, 200, 430, 110, 470, 200, 474, 304]), hand([526, 304, 530, 200, 570, 110, 590, 200, 560, 312]))).toBe('rabbit')
    // a person's are at the height of the eyes, and hair comes in greater numbers
    expect(of(hand(arc(362, 430, 26, 40)), hand(arc(638, 430, 26, 40)))).toBe('face')
    expect(of(...[400, 450, 500, 550, 600].map((x) => hand([x, 322, x - 14, 270, x + 12, 236])))).toBe('face')
  })
  it('patches, an udder or a tassel make a cow of what else could be a dog, and a dog on its lead stays one', () => {
    for (const n of [0, 1, 2, 4, 5]) for (const m of [false, true]) reads(beast('cow', n, m), 'cow')
    reads(doubt('walk'), 'dog figure sun')
  })
  it('an elephant with large ears is no bird with a ball', () => {
    for (const m of [false, true]) reads(beast('elephant', 1, m), 'elephant')
  })
  it('what stands on a table is read by itself, and the table without it, from the side, with a thick top or from above', () => {
    const legs = (y: number) => [hand([260, y, 262, 680]), hand([745, y, 748, 682])]
    const tables: [Mark[], number][] = [[[hand([230, 430, 780, 432]), ...legs(432)], 428], [[hand([230, 420, 780, 422, 782, 452, 232, 450, 230, 420]), ...legs(452)], 418], [[hand([290, 400, 720, 402, 800, 500, 210, 498, 290, 400]), hand([215, 500, 216, 700]), hand([795, 500, 794, 702]), hand([300, 500, 302, 640]), hand([710, 500, 712, 642])], 450]]
    const on = (y: number, x = 490): Record<string, Mark[]> => ({
      cup: [hand([x - 50, y - 90, x - 42, y, x + 40, y, x + 48, y - 90, x - 50, y - 90]), hand(arc(x + 55, y - 48, 26, 26, -1.4, 1.5))],
      apple: [hand(arc(x, y - 45, 45, 45)), hand([x, y - 90, x + 10, y - 118])],
      vase: [hand([x - 30, y - 130, x - 50, y - 60, x - 25, y, x + 30, y, x + 55, y - 60, x + 35, y - 130, x - 30, y - 130])],
    })
    for (const [table, y] of tables) {
      reads(table, 'table')
      for (const [kind, marks] of Object.entries(on(y))) { reads([...table, ...marks], [kind, 'table'].sort().join(' ')); reads([...marks, ...table], [kind, 'table'].sort().join(' ')) }
      reads([...table, ...on(y, 360).cup!, ...on(y, 620).apple!], 'apple cup table')
    }
  })
  it('a line on two posts is no table where the water runs under it, and none with long legs', () => {
    const top = hand([230, 430, 780, 432]), legs = [hand([260, 432, 262, 600]), hand([745, 432, 748, 602])]
    expect(named(analyze(drawing(top, ...legs, hand([280, 640, 340, 625, 400, 642, 460, 626, 520, 642, 580, 626, 640, 640, 720, 628], { c: BLUE }))))).not.toContain('table')
    expect(named(analyze(drawing(hand([400, 200, 600, 202]), hand([410, 202, 412, 700]), hand([590, 202, 588, 702]))))).not.toContain('table')
  })
  it('a mouth in a head without a rim is not in a cup, and a profile full of hair no crown of a tree', () => {
    reads(doubt('face1'), '')
    reads(doubt('profile'), '')
  })
  it('the flame belongs to the fire: what is one thing beyond doubt with a scribble in it is no star without it', () => {
    reads(doubt('campfire'), 'campfire')
  })
  it('the upper half of an outline is no hill, and a line that may be a wave as well as a bird is neither', () => {
    reads(doubt('brain'), '')
    reads(fixture('made/lines-sky'), '')
  })
  it('a house with a trembling hand, a truck, six drops, and a cloud over its lightning', () => {
    reads(fixture('made/house-ugly'), 'house')
    reads(doubt('truck'), 'car')
    reads(doubt('rain1'), 'rain')
    // four sticks under a body are its legs, whichever way they lean
    for (const lean of [-8, 0, 8]) for (const y of [600, 660]) expect(named(analyze(drawing(hand(arc(500, 380, 150, 150, Math.PI * 1.04, Math.PI * 1.96)), hand([360, 400, 420, 440, 580, 440, 640, 400]), ...[400, 450, 550, 600].map((x) => hand([x, 442, x + lean, y])))))).not.toContain('rain')
    reads(fixture('nature/storm'), 'cloud lightning lightning')
  })
  it('the head of a horse, an elephant with its trunk and a smiling bear are no dogs', () => {
    for (const name of ['horsehead', 'trunk', 'bearsmile']) for (const mirror of [1, -1]) expect(named(analyze(drawing(...doubt(name).map((m) => ({ ...m, p: m.p.map((v, i) => (i % 3 || mirror > 0 ? v : 1000 - v)) })))))).not.toContain('dog')
  })
  it('one name for a small part of a larger drawing is no name, but what stands on a table leaves it a table', () => {
    // a wheel on a box, a wave across a body
    const box = hand([260, 300, 740, 300, 742, 560, 258, 560, 260, 300]), wave = hand([262, 430, 320, 400, 380, 440, 440, 400, 500, 440, 560, 400, 620, 440, 680, 400, 738, 430])
    expect(named(analyze(drawing(box, wave, hand([260, 300, 500, 180, 740, 300]), hand([420, 560, 380, 700]), hand([580, 560, 620, 700]))))).not.toContain('water')
    const top = [hand([230, 430, 780, 432]), hand([260, 430, 262, 680]), hand([745, 430, 748, 682])]
    expect(named(analyze(drawing(...top, hand([460, 428, 420, 380, 500, 330, 470, 290, 540, 300, 520, 428]))))).toContain('table')
  })
  it('small houses in a street, each with a tree that touches it', () => {
    expect(named(analyze(drawing(...doubt('street')))).filter((k) => k === 'house')).toHaveLength(2)
  })
  it('drops over a roof or beside a head belong to the rain, and the cloud to its drops', () => {
    for (const [name, kind, own] of [['wet-house', 'house', 4], ['wet-man', 'figure', 6]] as const) {
      const s = reads(doubt(name), [kind, 'rain'].sort().join(' '))
      expect(s.objects.find((o) => o.kind === 'rain')!.strokes, name).toHaveLength(15)
      expect(s.objects.find((o) => o.kind === kind)!.strokes, name).toHaveLength(own)
    }
    // hair, rays, whiskers and a fence look like drops and stay where they are
    const cloud = hand(arc(500, 130, 210, 60)), drops = [330, 390, 450, 510, 570, 630].map((x, i) => hand([x, 220 + (i % 2) * 18, x + 4, 256 + (i % 2) * 18]))
    const head = [hand(arc(500, 520, 110, 110)), hand([462, 495, 464, 510]), hand([538, 495, 540, 510]), hand([455, 565, 500, 590, 545, 565])], hair = [430, 465, 500, 535, 570].map((x) => hand([x, 425 - 20 * Math.cos((x - 500) / 60), x + 3, 385 - 20 * Math.cos((x - 500) / 60)]))
    const face = analyze(drawing(cloud, ...drops, ...head, ...hair)).objects.find((o) => o.kind === 'face')
    expect(face?.strokes.length).toBe(9)
  })
  it('grass at the bottom of the paper is no rain, though its blades are the same strokes', () => {
    const cloud = hand(arc(500, 120, 210, 60)), drops = Array.from({ length: 10 }, (_, i) => { const x = 370 + (i % 5) * 75, y = 205 + (i > 4 ? 60 : 0) + (i % 3) * 10; return hand([x, y, x - 9, y + 36]) })
    const s = reads([cloud, ...drops, ...Array.from({ length: 11 }, (_, i) => hand([250 + i * 50, 700, 258 + i * 50, 640]))], 'grass rain')
    expect(s.objects.map((o) => o.strokes.length)).toEqual([11, 11])
  })
  it('a cat with four legs and a tail is no person, though that is as many lines as arms and legs', () => {
    const body = [hand(arc(480, 330, 90, 80)), hand([410, 280, 410, 200, 455, 255]), hand([505, 255, 550, 200, 552, 280]), hand(arc(450, 310, 8, 8)), hand(arc(510, 310, 8, 8)), ...[[420, 345, 330, 330], [420, 357, 328, 360], [540, 345, 630, 330], [540, 357, 632, 360]].map((w) => hand(w)), hand(arc(520, 490, 150, 80))]
    const legs = [440, 480, 560, 600].map((x) => hand([x, 562, x, 660])), tail = hand([660, 480, 690, 440, 715, 425, 744, 450])
    for (const more of [legs, [...legs, tail], [legs[0]!, legs[3]!, tail]]) reads([...body, ...more], 'cat')
    // and a person stays one
    reads([hand(arc(480, 330, 90, 80)), hand(arc(450, 310, 8, 8)), hand(arc(510, 310, 8, 8)), hand([455, 360, 480, 372, 505, 360]), hand(arc(480, 520, 100, 115)), hand([440, 630, 440, 750]), hand([520, 630, 520, 750]), hand([385, 480, 290, 560]), hand([575, 480, 670, 560])], 'figure')
  })
  it('strokes that do not touch may be one animal all the same, where none of them has a name', () => {
    reads(draw(tuned('dog')[20]!), 'dog')
    reads(beast('horse', 1), 'horse')
    reads(beast('duck', 0), 'duck')
    reads(beast('snail', 1), 'snail')
  })
  it('a house seen from its corner: front, long wall, an edge between them, and the window on the long wall', () => {
    const s = reads(fixture('made/house-corner'), 'house'), p = readHouse({ scene: s, tinted: (c: unknown) => c } as never, s.objects[0]!)
    expect(roles(s, 'window')).toEqual([5])
    expect(p.wall[1]).toBeLessThan(440) // the eaves are where the walls end, not down at the windows
    expect(p.wall[2]).toBeGreaterThan(730)
    expect(p.split).toBeCloseTo(0.43, 1)
    expect(p.gabled).toBe(-1)
    expect(p.windows).toHaveLength(1)
  })
})

/* ------------------------------------------------------------------ strangers' doodles */

/**
 * Sixty doodles of each kind from Quick, Draw!, from the half that nothing was tuned on: how many must get the right
 * name, and how many may get a wrong one. The rest stay without a name. Many are unfinished: the game stops its players
 * as soon as it guesses what they draw.
 */
const KEPT: Record<string, [right: number, wrong: number]> = {
  sun: [57, 0], moon: [34, 0], star: [57, 0], cloud: [55, 0], rain: [47, 2], rainbow: [36, 1], lightning: [36, 4], mountain: [43, 0],
  ocean: [36, 0], river: [36, 2], grass: [30, 4], tree: [49, 5], 'palm-tree': [48, 4], flower: [50, 3], mushroom: [45, 4], house: [55, 0],
  church: [54, 0], castle: [38, 2], bridge: [31, 9], fence: [33, 6], sailboat: [52, 0], car: [50, 0], bicycle: [54, 1], airplane: [49, 1],
  'hot-air-balloon': [52, 3], face: [51, 0], 'smiley-face': [49, 0], 'the-mona-lisa': [36, 1], eye: [52, 0], cat: [45, 3], dog: [21, 6], bird: [20, 7],
  fish: [56, 0], butterfly: [52, 1], snowman: [57, 0], apple: [51, 1], vase: [41, 2], 'house-plant': [51, 2], candle: [47, 4], cup: [37, 2],
  'wine-glass': [51, 0], guitar: [52, 0], umbrella: [51, 3],
}
/** The names that came later, on 30 doodles each (60 of the rabbit). An animal on four legs is hard to tell from another when it was drawn in twenty seconds: then no name is the right answer. */
const LATER: Record<string, [right: number, wrong: number]> = {
  rabbit: [43, 5], horse: [3, 4], cow: [11, 8], 'teddy-bear': [14, 4], elephant: [9, 3], duck: [1, 8], snail: [21, 1],
  chair: [28, 0], table: [21, 2], tent: [15, 5], campfire: [22, 3], cake: [17, 2], 'ice-cream': [24, 4],
}
/** Shapes, scribbles and a hand have no name here. At most so many of sixty may get one. */
const NAMELESS: Record<string, number> = { hand: 2, line: 14, circle: 0, square: 0, triangle: 4, squiggle: 11, zigzag: 6 }

describe('doodles of strangers that nothing was tuned on', () => {
  const known = new Map<string, (string | null)[]>(), names = (file: string) => { if (!known.has(file)) known.set(file, kept(file).map((s) => called(draw(s)))); return known.get(file)! }
  const right = (file: string) => names(file).filter((k) => k && NAMES[file]!.includes(k)).length, wrong = (file: string) => names(file).filter((k) => k && !NAMES[file]!.includes(k)).length

  for (const [file, [most, least]] of Object.entries({ ...KEPT, ...LATER })) {
    it(`${file}: ${most} of ${kept(file).length} right, ${least} wrong`, () => {
      // two drawings of play, so that a change that helps elsewhere need not touch this table
      expect(right(file), 'right').toBeGreaterThanOrEqual(most - 2)
      expect(wrong(file), names(file).filter((k) => k && !NAMES[file]!.includes(k)).join(', ')).toBeLessThanOrEqual(least + 2)
    }, 120_000)
  }
  it('all kinds together: hardly ever a wrong name', () => {
    const files = Object.keys(KEPT), share = (f: (file: string) => number) => files.reduce((s, file) => s + f(file), 0) / (60 * files.length)
    expect([...files, ...Object.keys(LATER)].sort()).toEqual(Object.keys(NAMES).sort())
    expect(share(right)).toBeGreaterThan(0.74)
    expect(share(wrong)).toBeLessThan(0.04)
  }, 300_000)
  for (const [file, most] of Object.entries(NAMELESS)) it(`${file}: at most ${most} of 60 get a name`, () => { expect(names(file).filter(Boolean).length).toBeLessThanOrEqual(most) }, 120_000)
  it('keeps quiet about most things it does not know', () => {
    const files = readdirSync(new URL('./fixtures/quickdraw/distractors/', import.meta.url)).map((f) => f.slice(0, -5)).filter((f) => !['beach', 'garden', 'pond', 'angel', 'yoga'].includes(f))
    let said = 0, n = 0
    for (const f of files) { const got = names(`distractors/${f}`); said += got.filter(Boolean).length; n += got.length }
    expect(files).toHaveLength(23)
    expect(said / n).toBeLessThan(0.3)
  }, 300_000)
  it('finds three things side by side', () => {
    const r = rng(21), files = Object.keys(KEPT).filter((f) => KEPT[f]![0] > 40 && !['ocean', 'river', 'rain', 'house-plant', 'the-mona-lisa'].includes(f)), pick = <T>(l: readonly T[]) => l[Math.floor(r() * l.length)]!
    let found = 0, of = 0, said = 0, wrong = 0
    for (let round = 0; round < 80; round++) {
      const things = [180, 500, 820].map((x) => { const file = pick(files); return { file, marks: draw(pick(kept(file)), 210 + r() * 70, x, 330 + r() * 160) } }), s = analyze(drawing(...things.flatMap((t) => t.marks)))
      let from = 0
      for (const t of things) {
        const mine = (o: Scene['objects'][number]) => o.strokes.filter((i) => s.strokes[i]!.mark >= from && s.strokes[i]!.mark < from + t.marks.length).length
        const here = s.objects.filter((o) => !['form', 'line', 'mass'].includes(o.kind) && mine(o) > 0.5 * o.strokes.length), ok = here.filter((o) => NAMES[t.file]!.includes(o.kind))
        of++
        said += here.length
        wrong += here.length - ok.length
        if (ok.some((o) => mine(o) >= 0.5 * t.marks.length)) found++
        from += t.marks.length
      }
    }
    expect(found / of).toBeGreaterThan(0.8)
    expect(wrong / said).toBeLessThan(0.08)
  }, 300_000)
})

/* ------------------------------------------------------------------ time */

/** Processor time in milliseconds: other programs on the machine must not decide this. */
function cpu(work: () => void): number { const t = process.cpuUsage(); work(); const d = process.cpuUsage(t); return (d.user + d.system) / 1000 }

describe('fast enough to follow the pen', () => {
  const warm = () => { for (const [, d] of all) analyze(structuredClone(d)) }

  it('costs next to nothing while a stroke grows, and a few milliseconds when it is finished', () => {
    warm()
    const marks = structuredClone(people.family!.marks)
    let finished = 0, moves = 0, n = 0
    for (let i = 0; i < marks.length; i++) {
      const done = drawing(...marks.slice(0, i))
      analyze(done)
      moves += cpu(() => { for (let k = 0; k < 10; k++) analyze(done, { live: [{ ...marks[i]!, p: marks[i]!.p.slice(0, 3 * (k + 2)) }] }) })
      n += 10
      finished += cpu(() => { analyze(drawing(...marks.slice(0, i + 1))) })
    }
    expect(moves / n).toBeLessThan(1)
    expect(finished / marks.length).toBeLessThan(8)
  }, 120_000)
  it('does not choke on a drawing that was made to be expensive', () => {
    const r = rng(5), spot = Array.from({ length: 1500 }, () => { const x = 480 + r() * 40, y = 380 + r() * 40; return mark('pencil', [x, y, 0.5, x + r() * 18 - 9, y + r() * 18 - 9, 0.5, x + r() * 18 - 9, y + r() * 18 - 9, 0.5]) })
    const rings = Array.from({ length: 700 }, () => { const x = 60 + r() * 880, y = 60 + r() * 680, q = 8 + r() * 14; return mark('pencil', Array.from({ length: 13 }, (_, k) => [x + Math.cos(k * 0.52) * q, y + Math.sin(k * 0.52) * q, 0.5]).flat()) })
    const lines = Array.from({ length: 900 }, (_, i) => mark('pencil', [10 + (i % 60) * 16, 20 + Math.floor(i / 60) * 50, 0.5, 14 + (i % 60) * 16, 58 + Math.floor(i / 60) * 50, 0.5]))
    const at = (x: number, y: number, ...p: number[]) => mark('pencil', p.flatMap((v, i) => (i % 2 ? [y + v, 0.5] : [x + v])))
    // forty houses in a crowd of ticks: every tick could belong to every house
    const village = Array.from({ length: 40 }, (_, q) => { const x = 20 + (q % 8) * 122, y = 60 + Math.floor(q / 8) * 145; return [at(x, y, 0, 40, 0, 100, 90, 100, 90, 40, 0, 40), at(x, y, -8, 42, 45, 0, 98, 42), at(x, y, 35, 100, 35, 65, 55, 65, 55, 100), ...Array.from({ length: 14 }, () => { const a = r() * 100 - 5, b = 100 * r(); return at(x, y, a, b, a + 9 * r() - 4, b + 9 * r() - 4, a + 9 * r() - 4, b + 9 * r() - 4) })] }).flat()
    const over = Array.from({ length: 900 }, (_, i) => mark('pencil', Array.from({ length: 60 }, (_, k) => [20 + k * 16, 300 + (i % 7) * 9 + r() * 3, 0.5]).flat()))
    for (const [name, marks] of Object.entries({ spot, rings, lines, village, over })) expect(cpu(() => { analyze(drawing(...marks)) }), name).toBeLessThan(2500)
  }, 120_000)
})

describe('drawings by people who take their time', () => {
  const read = (name: string, hand: number) => analyze(careful(name, hand), { imagination: 1 }).objects.map((o) => o.kind as string).filter((k) => !['line', 'form', 'mass'].includes(k))
  // a duck is a bird, and with pointed ears a dog can be a cat; nothing else may get a wrong name, and an owl and a pig have none
  const MAY = new Set(['duck', 'dog pointed smile right']), QUIET = new Set(['horse one outline', 'girl umbrella', 'cow side'])
  const all = Object.keys(TYPICAL).flatMap((name) => [0, 1, 2].map((hand) => ({ name, how: judged(name, read(name, hand)) })))
  it('nearly all are what they are meant to be, whoever draws them', () => {
    expect(all.filter((q) => q.how === 'right').length).toBeGreaterThanOrEqual(251)
    expect(all.filter((q) => q.how === 'wrong' && !MAY.has(q.name)).map((q) => q.name)).toEqual([])
    expect(all.filter((q) => q.how === 'quiet' && !MAY.has(q.name) && !QUIET.has(q.name)).map((q) => q.name)).toEqual([])
  })
  it.each([['bunny', 'rabbit'], ['cat back', 'cat'], ['cat sitting feet', 'cat'], ['elephant', 'elephant'], ['elephant right', 'elephant'], ['elephant left small', 'elephant'], ['elephant one ear trunk up', 'elephant'], ['horse left', 'horse'], ['horse', 'horse'], ['horse right mane', 'horse'], ['dog side long tail smile', 'dog'], ['castle', 'castle'], ['cup saucer', 'cup']])('%s', (name, kind) => {
    for (const hand of [0, 1, 2, 3, 4]) expect(read(name, hand)).toEqual([kind])
  })
  it('what somebody holds on a string is a thing of its own, and the somebody is still there', () => {
    for (const name of ['person balloon', 'person balloon left', 'person three balloons']) {
      const { objects, strokes } = analyze(careful(name), { imagination: 1 }), who = objects.find((o) => o.kind === 'figure')!, held = objects.filter((o) => o.kind === 'balloon')
      expect(held.length).toBe(name.includes('three') ? 3 : 1)
      expect(who.strokes.length).toBe(6)
      for (const b of held) expect(b.strokes.map((i) => strokes[i]!.role)).toEqual(expect.arrayContaining(['outline', 'string']))
    }
  })
  it('a head on its body is no balloon, and a ball in the air nobody holds is none either', () => {
    expect(read('person kite', 0)).toEqual(['figure'])
    const d = careful('person balloon'), cut = { ...d, marks: d.marks.filter((_, i) => i !== 6) }
    expect(analyze(cut, { imagination: 1 }).objects.map((o) => o.kind)).not.toContain('balloon')
  })
})
