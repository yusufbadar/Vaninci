import { describe, expect, it } from 'vitest'
import * as shared from '../src/engine/color.ts'
import { alone, compose } from '../src/engine/compose.ts'
import { interpret } from '../src/engine/interpret.ts'
import { Painter } from '../src/engine/painter.ts'
import { analyze } from '../src/engine/scene/analyze.ts'
import { picasso } from '../src/engine/styles/picasso.ts'
import { borrowed, piecesOf } from '../src/engine/styles/picasso/borrowed.ts'
import * as mine from '../src/engine/styles/picasso/colour.ts'
import { RECIPES } from '../src/engine/styles/picasso/cubist.ts'
import { arrangement, faces } from '../src/engine/styles/picasso/faces.ts'
import { bounds, left, right, size, split, within } from '../src/engine/styles/picasso/geom.ts'
import { lumpOf } from '../src/engine/styles/picasso/gather.ts'
import { herdOf, openAir } from '../src/engine/styles/picasso/herd.ts'
import { lookOf } from '../src/engine/styles/picasso/paintbox.ts'
import { bodyOf } from '../src/engine/styles/picasso/beasts.ts'
import { reread, script } from '../src/engine/styles/picasso/reading.ts'
import { type CubistComposition, MOST_LINES, MOST_PLANES, type Plane } from '../src/engine/styles/picasso/sheet.ts'
import { Stage } from '../src/engine/styles/picasso/stage.ts'
import { drop } from '../src/engine/styles/picasso/wares.ts'
import { KINDS } from '../src/engine/codec.ts'
import { Material, type Drawing, type Fill, type Mark } from '../src/engine/types.ts'
import { DOODLES } from './fixtures/doodles.ts'
import { driver } from './fixtures/driver.ts'
import { people } from './fixtures/people.ts'

const MODES = picasso.modes.map((m) => m.id)
/** Reading fifteen hundred marks for the first time takes the recogniser a while on a busy machine. */
const SLOW = 120_000
const mark = (p: number[], over: Partial<Mark> = {}): Mark => ({ t: 'pencil', c: 0x111111, s: 6, o: 1, p, ...over })
const draw = (marks: Mark[]): Drawing => ({ v: 1, marks })
const paint = (d: Drawing, mode: string, o = {}) => { const r = interpret(d, picasso, { mode, ...o }); return { scene: r.scene, comp: r.comp as CubistComposition } }
/** The same luck on every machine. */
const dice = (seed: number) => () => { seed = (Math.imul(seed ^ (seed >>> 15), 0x2c1b3c6d) + 0x6d2b79f5) | 0; return ((seed ^ (seed >>> 14)) >>> 0) / 4294967296 }
const scribble = (n: number, seed: number, x = 0, y = 0, w = 1000, h = 800) => { const r = dice(seed), p: number[] = []; for (let i = 0; i < n; i++) p.push(x + r() * w, y + r() * h, 0.5); return p }

const HOSTILE: Record<string, Drawing> = {
  'nothing at all': draw([]),
  'one dot': draw([mark([500, 400, 0.5])]),
  'the same point a hundred times': draw([mark(Array.from({ length: 300 }, (_, i) => (i % 3 === 0 ? 420 : i % 3 === 1 ? 333 : 0.5)))]),
  'a level line and an upright one': draw([mark([100, 400, 0.5, 900, 400, 0.5]), mark([500, 100, 0.5, 500, 700, 0.5])]),
  'far outside the board': draw([mark([-250, -250, 0.5, 1250, 1050, 0.5, -250, 1050, 0.5, 1250, -250, 0.5])]),
  'a scribble that crosses itself 600 times': draw([mark(scribble(600, 5))]),
  'three fat scribbles over one another': draw([1, 2, 3].map((i) => mark(scribble(160, i, 200, 150, 600, 500), { t: 'brush', s: 60, c: [0xd8423f, 0x2f63b4, 0xecbd36][i - 1]! }))),
  'fifteen hundred little ticks': draw(Array.from({ length: 1500 }, (_, i) => mark(scribble(3, i + 9, (i % 50) * 20, Math.floor(i / 50) * 26, 14, 14)))),
  'eighty loops': draw(Array.from({ length: 80 }, (_, i) => { const p: number[] = [], x = 60 + (i % 10) * 95, y = 60 + Math.floor(i / 10) * 95; for (let a = 0; a <= 20; a++) p.push(x + Math.cos(a / 3.2) * 34, y + Math.sin(a / 3.2) * 34, 0.5); return mark(p) })),
  'a spiral': draw([mark(Array.from({ length: 900 }, (_, i) => { const a = Math.floor(i / 3) / 6, r = a * 7; return i % 3 === 0 ? 500 + Math.cos(a) * r : i % 3 === 1 ? 400 + Math.sin(a) * r : 0.5 }))]),
  'only the eraser': draw([mark(scribble(40, 3), { t: 'eraser', s: 50 })]),
  'a hairline and a whole board of paint': draw([mark([0, 0, 0.5, 1000, 800, 0.5], { s: 0.5 }), mark([0, 400, 1, 1000, 400, 1], { t: 'marker', s: 800, c: 0x3fae49 })]),
}

const sound = (p: ArrayLike<number>) => { for (let i = 0; i < p.length; i++) if (!Number.isFinite(p[i]!)) return false; return true }
/** Nothing in it may upset the painter. */
function check(c: CubistComposition) {
  const { planes, lines } = c.sheet
  expect(planes.length).toBeLessThanOrEqual(MOST_PLANES)
  // cutting black lines into cream ones may add a few
  expect(lines.length).toBeLessThanOrEqual(MOST_LINES * 1.5)
  for (const s of planes) if (!(s.p.length >= 6 && sound(s.p) && sound(s.color) && sound(s.under) && Number.isFinite(s.dir) && (!s.grad || sound(s.grad)))) throw new Error('unsound shape ' + JSON.stringify(s).slice(0, 300))
  for (const l of lines) if (!(l.p.length >= 4 && sound(l.p) && l.width > 0 && Number.isFinite(l.width) && l.color && sound(l.color))) throw new Error('unsound line ' + JSON.stringify(l).slice(0, 300))
  for (const f of [...c.fills, ...c.over]) for (const p of f.paths) if (!sound(p)) throw new Error('unsound fill')
}

describe('Picasso lays out', () => {
  for (const mode of MODES) {
    it(`${mode}: every fixture, by day and with every degree of imagination`, () => {
      for (const d of [...Object.values(DOODLES), ...Object.values(people)]) check(paint(draw(d.marks), mode).comp)
      for (const name of ['family', 'face', 'cat', 'still', 'castle', 'mona', 'airplane']) for (const imagination of [0, 0.35, 1]) check(paint(people[name]!, mode, { imagination }).comp)
    }, SLOW)
    it.each(Object.keys(HOSTILE))(`${mode}: %s`, (name) => { check(paint(HOSTILE[name]!, mode).comp) }, SLOW)
    it(`${mode}: a drawing at every moment of its making`, () => {
      const { marks } = people.family!
      for (let i = 1; i <= marks.length; i += 3) check(paint(draw(marks.slice(0, i)), mode).comp)
      // the pen is still down: half a stroke, then a bit more
      const last = marks[marks.length - 1]!
      for (const part of [6, 9, 30]) check(paint(draw(marks.slice(0, -1)), mode, { live: [{ ...last, p: last.p.slice(0, part) }] }).comp)
    }, SLOW)
  }
})

describe('Picasso holds still', () => {
  const name = (s: Plane) => `${s.key}|${s.color.map((v) => v.toFixed(3)).join()}|${s.p.slice(0, 6).map((v) => v.toFixed(1)).join()}`
  const place = (s: Plane) => `${s.key}|${s.p.slice(0, 6).map((v) => v.toFixed(1)).join()}`
  /** the share of shapes that stay where they were and show no change of tone the eye could see */
  const kept = (d: Drawing, more: Mark, mode: string) => { const a = paint(d, mode).comp.sheet.planes, b = new Map(paint(draw([...d.marks, more]), mode).comp.sheet.planes.map((s) => [place(s), s])); return a.filter((s) => { const t = b.get(place(s)); return t && s.color.every((v, i) => Math.abs(v - t.color[i]!) < 0.025) }).length / a.length }
  // a tick in an empty corner, which changes nothing about what is there
  const tick = mark([930, 716, 0.5, 938, 728, 0.5, 951, 702, 0.5])

  it('the same drawing gives the same picture', () => {
    // another drawing in between, or the second picture would only be the first one remembered
    for (const mode of MODES) { const a = paint(people.family!, mode).comp.sheet.planes.map(name); void paint(people.cat!, mode).comp.sheet; expect(paint(people.family!, mode).comp.sheet.planes.map(name)).toEqual(a) }
  })
  // (a word in the Blue Period has no shapes, only paint and lines)
  const first = (c: CubistComposition) => c.sheet.planes[0] ?? c.sheet.lines[0]
  it.each(MODES)('%s: while a line grows the rest is kept, and is what it would be painted afresh', (mode) => {
    for (const d of [people.family!, people.cottage!, people.hello!]) {
      const last = d.marks[d.marks.length - 1]!, rest = draw(d.marks.slice(0, -1)), at = (n: number) => paint(rest, mode, { live: [{ ...last, p: last.p.slice(0, n * 3) }] }).comp
      const before = at(3), kept = at(8)
      void paint(people.cat!, mode).comp.sheet
      const fresh = at(8)
      // the very same shapes as a moment ago: that is how the painter knows what it need not send to the graphics card again
      expect(first(kept)).toBeDefined()
      expect(first(kept)).toBe(first(before))
      expect(first(fresh)).not.toBe(first(kept))
      expect([fresh.sheet, fresh.fills, fresh.over]).toEqual([kept.sheet, kept.fills, kept.over])
    }
  }, SLOW)
  it.each(['cottage', 'cat', 'face', 'still', 'castle', 'flower'])('cubist: a mark in the corner leaves the shapes of %s where they were', (d) => { expect(kept(people[d]!, tick, 'cubist')).toBeGreaterThan(0.97) })
  it.each(['cottage', 'cat', 'still'])('analytic: a mark in the corner leaves most facets of %s where they were', (d) => { expect(kept(people[d]!, tick, 'analytic')).toBeGreaterThan(0.85) })
  it('two visitors never get the same room or the same sitter', () => {
    const face = (dx: number) => paint(draw(people.smiley!.marks.map((m) => ({ ...m, p: m.p.map((v, i) => (i % 3 === 0 ? v + dx : v)) }))), 'cubist').comp.sheet.planes.map((s) => s.color.join()).join()
    expect(new Set([0, 3, 9, 14, 22, 31].map(face)).size).toBe(6)
  })
})

describe('the visitor stays the hero', () => {
  for (const mode of ['cubist', 'analytic']) it(`${mode}: everything they drew gets shapes of its own on top of the room`, () => {
    for (const [who, d] of Object.entries(people)) {
      const { scene, comp } = paint(d, mode)
      for (const o of scene.objects) {
        if (['line', 'mass', 'rain', 'water', 'path'].includes(o.kind) || o.box.w * o.box.h < 1500) continue
        const b = o.box, own = comp.sheet.planes.filter((s) => { const q = bounds(s.p); return q.cx > b.x - 12 && q.cx < b.x + b.w + 12 && q.cy > b.y - 12 && q.cy < b.y + b.h + 12 && q.w < b.w * 1.6 && q.h < b.h * 1.6 }).length
        if (own < 2) throw new Error(`${who}: ${o.kind} got ${own} shapes`)
      }
    }
  })
  it('a red apple stays red', () => {
    const { comp, scene } = paint(people.still!, 'cubist'), a = scene.objects.find((o) => o.kind === 'apple')!.box
    const top = comp.sheet.planes.filter((s) => { const q = bounds(s.p); return q.cx > a.x && q.cx < a.x + a.w && q.cy > a.y && q.cy < a.y + a.h && q.w < a.w * 1.3 && size(s.p) > a.w * a.h * 0.08 }), red = top.filter((s) => s.color[0] > s.color[1] + 0.2 && s.color[0] > s.color[2] + 0.2)
    expect(red.length).toBeGreaterThan(0)
  })
})

describe('a name', () => {
  /** straight lines from corner to corner, as a slow hand draws them */
  const pen = (...c: number[]) => { const p: number[] = []; for (let i = 0; i + 3 < c.length; i += 2) for (let t = 0; t < 1; t += 0.05) p.push(c[i]! + (c[i + 2]! - c[i]!) * t, c[i + 1]! + (c[i + 3]! - c[i + 1]!) * t, 0.5); return mark([...p, c[c.length - 2]!, c[c.length - 1]!, 0.5]) }
  const MIA = draw([pen(200, 450, 210, 250, 270, 390, 330, 250, 342, 450), pen(400, 250, 402, 452), pen(460, 450, 520, 250, 580, 450), pen(486, 382, 556, 380)])
  const read = (d: Drawing) => reread(paint(d, 'cubist').scene).scene

  it('is a word, though its letters look like mountains, a post and a fir', () => {
    const scene = read(MIA)
    expect(scene.mood).toBe('abstract')
    expect([...script(scene)].flatMap((o) => o.strokes).sort()).toEqual([0, 1, 2, 3])
  })
  it.each(MODES)('%s: is painted from every stroke of every letter', (mode) => {
    // painted lines and the outlines of painted bars; the ruled lines belong to their sheet of paper
    // (and what hangs on the wall behind is there without the name as well)
    const wall = new Set(paint(draw([mark([200, 450, 0.5, 200.4, 450, 0.5])]), mode).comp.sheet.lines.map((l) => l.p.join())), lines = paint(MIA, mode).comp.sheet.lines.filter((l) => (l.width > 2.5 || !l.on) && !wall.has(l.p.join()))
    const on = (x: number, y: number) => lines.some(({ p }) => { for (let i = 0; i + 3 < p.length; i += 2) { const ux = p[i + 2]! - p[i]!, uy = p[i + 3]! - p[i + 1]!, u = Math.max(0, Math.min(1, ((x - p[i]!) * ux + (y - p[i + 1]!) * uy) / (ux * ux + uy * uy || 1))); if (Math.hypot(p[i]! + ux * u - x, p[i + 1]! + uy * u - y) < 15) return true } return false })
    for (const [x, y] of [[205, 350], [240, 320], [300, 320], [336, 350], [401, 350], [490, 350], [550, 350], [520, 381]] as const) expect(on(x, y), `${x},${y}`).toBe(true)
    // and nothing where they wrote nothing
    for (const [x, y] of [[370, 350], [436, 320], [270, 280]] as const) expect(on(x, y), `${x},${y}`).toBe(false)
  })
  it('is not seen where things stand in a row', () => { for (const [who, d] of Object.entries(people)) if (who !== 'hello') expect(script(read(d)).size, who).toBe(0) })
})

describe('a word that is no mode', () => {
  it('is painted in the first mode', () => {
    const first = lookOf('cubist')
    for (const word of ['constructor', 'pastel']) { const look = lookOf(word); expect(look.role('stone', 0)).toEqual(first.role('stone', 0)); expect(look.tint([0.8, 0.2, 0.2])).toEqual(first.tint([0.8, 0.2, 0.2])) }
  })
})

describe('Picasso is quick', () => {
  // time on the processor, not on the wall: whatever else the machine is busy with does not count
  let nudge = 0
  const cpu = () => { const u = (process.threadCpuUsage ?? process.cpuUsage)(); return (u.user + u.system) / 1000 }
  // every time a breath darker, or it would only be asked what it remembers
  const time = (d: Drawing, mode: string, n = 8) => { const { scene, comp } = paint(d, mode), look = picasso.look(mode), run = () => (picasso.compose!({ ...scene, night: scene.night + (nudge = nudge ? 0 : 1e-9) }, comp, look, mode) as CubistComposition).sheet; for (let i = 0; i < 4; i++) run(); const t = cpu(); for (let i = 0; i < n; i++) run(); return (cpu() - t) / n }
  it.each(MODES)('%s: ordinary drawings within a pointer move', (mode) => {
    const all = Object.values(people).map((d) => time(d, mode)).sort((a, b) => a - b)
    // 2 ms is the aim on the laptop it was made on; the test leaves room for slower ones
    expect(all[all.length >> 1]!).toBeLessThan(6)
    expect(all[all.length - 1]!).toBeLessThan(24)
  }, SLOW)
  it.each(MODES)('%s: a line that grows costs next to nothing', (mode) => {
    const { marks } = people.family!, last = marks[marks.length - 1]!, look = picasso.look(mode)
    const scenes = Array.from({ length: 24 }, (_, i) => interpret(draw(marks.slice(0, -1)), picasso, { mode, live: [{ ...last, p: last.p.slice(0, 9 + i * 3) }] }))
    void (picasso.compose!(scenes[0]!.scene, scenes[0]!.comp, look, mode) as CubistComposition).sheet
    const t = cpu()
    for (const { scene, comp } of scenes) void (picasso.compose!(scene, comp, look, mode) as CubistComposition).sheet
    expect((cpu() - t) / scenes.length).toBeLessThan(2)
  }, SLOW)
  it.each(MODES)('%s: even fifteen hundred ticks', (mode) => { expect(time(HOSTILE['fifteen hundred little ticks']!, mode, 3)).toBeLessThan(120) }, SLOW)
})

describe('a finished stroke', () => {
  /** A drawing on the wall, then its last stroke. How often each frame draws. */
  const watch = (mode: string) => {
    const { gl, seen } = driver(), painter = new Painter(gl), { marks } = people.cottage!, read = (n: number) => interpret(draw(marks.slice(0, n)), picasso, { mode }), frame = (dt: number) => { const was = seen.draws; painter.frame(dt, 0, 320, 256); return seen.draws - was }
    painter.setStyle(picasso, mode)
    painter.show(read(marks.length - 1), true)
    const whole = frame(10)
    painter.show(read(marks.length))
    return { whole, frame }
  }
  it('is composed when the painter asks for it, one that is still growing at once', () => {
    const { marks } = people.cottage!, last = marks[marks.length - 1]!, rest = draw(marks.slice(0, -1))
    for (const mode of ['cubist', 'analytic']) {
      void paint(people.cat!, mode).comp.sheet
      const done = paint(people.cottage!, mode).comp
      expect([done.now, done.took]).toEqual([false, 0])
      expect(done.sheet).toBe(done.sheet)
      expect(done.took).toBeGreaterThan(0)
      expect(paint(rest, mode, { live: [{ ...last, p: last.p.slice(0, 9) }] }).comp.now).toBe(true)
    }
  })
  it.each(MODES)('%s: is worked in over a few short frames, and there is an end to it', (mode) => {
    const { whole, frame } = watch(mode), each = Array.from({ length: 12 }, () => frame(0.001))
    // the last picture is laid out again in every frame, whatever else is done in it
    expect(Math.min(...each)).toBeGreaterThan(0)
    expect(Math.max(...each)).toBeLessThan(whole)
    expect(each[11]).toBeLessThan(each.reduce((a, b) => Math.max(a, b)))
  })
})

describe('colours', () => {
  it('are the shared ones bit for bit, asked for once or twice', () => {
    const r = dice(7), some = Array.from({ length: 20_000 }, () => [r(), r(), r()] as [number, number, number]), same = (a: number[], b: number[]) => a.every((v, i) => Object.is(v, b[i]))
    let wrong = 0
    for (const list of [some.slice(0, 500), some, some.slice(0, 500)]) for (const c of list) if (!same(mine.toLab(c), shared.toLab(c)) || !same(mine.fromLab(c), shared.fromLab(c)) || !same(mine.shade(c, -0.1, 0.8), shared.shade(c, -0.1, 0.8)) || !same(mine.mix(c, some[0]!, 0.3), shared.mix(c, some[0]!, 0.3))) wrong++
    expect(wrong).toBe(0)
  })
})

describe('cutting', () => {
  it('loses nothing, however often the line runs through', () => {
    const comb: number[] = [100, 100, ...Array.from({ length: 9 }, (_, i) => [140 + i * 60, 100 + (i & 1 ? 0 : 300), 160 + i * 60, 100 + (i & 1 ? 0 : 300)]).flat(), 700, 500, 100, 500]
    for (const [x, y, dx, dy] of [[0, 250, 1, 0], [0, 200, 1, 0.2], [400, 0, 0, 1], [100, 100, 1, 1], [0, 900, 1, 0]] as const) {
      const [l, r] = split(comb, x, y, dx, dy)
      expect([...l, ...r].reduce((a, p) => a + size(p), 0)).toBeCloseTo(size(comb), 1)
      expect(left(comb, x, y, dx, dy)).toEqual(l)
      expect(right(comb, x, y, dx, dy)).toEqual(r)
    }
  })
  it('leaves a shape inside another as it is', () => { const p = [100, 100, 200, 100, 200, 200, 100, 200], q = within(p, [0, 0, 500, 0, 500, 500, 0, 500]); expect(q).toHaveLength(1); expect(size(q[0]!)).toBeCloseTo(10000, 0) })
  it('survives shapes without any area', () => { for (const p of [[], [1, 1], [1, 1, 2, 2], [5, 5, 5, 5, 5, 5], [0, 0, 100, 0, 200, 0]]) expect(() => within(p, [0, 0, 50, 0, 50, 50, 0, 50])).not.toThrow() })
})

describe('what one thing looks like by itself', () => {
  it('is what the shared builders make of it among all the others', () => {
    let seen = 0
    for (const d of [people.cat!, people.dog!, people.family!, people.cottage!]) {
      const scene = analyze(d), look = lookOf('cubist'), all = compose(scene, look).fills, one = alone(scene, look), body = (f: Fill) => f.mat === Material.object
      for (const [at, o] of scene.objects.entries()) if (o.kind === 'cat' || o.kind === 'dog') { seen++; expect(one(at)!.filter(body)).toEqual(all.filter((f) => f.object === at && body(f))) }
    }
    expect(seen).toBeGreaterThan(1)
  })
})

describe('an open line that stands on a shape', () => {
  const base = mark([300, 500, 0.5, 700, 500, 0.5, 700, 640, 0.5, 300, 640, 0.5, 300, 500, 0.5]), kinds = (...more: Mark[]) => { const { scene } = paint(draw([base, ...more]), 'cubist'); return reread(scene).scene.objects.map((o) => o.kind) }
  it('with both feet is the next tier of a cake, in one stroke or in three', () => {
    expect(kinds(mark([360, 498, 0.5, 362, 410, 0.5, 640, 412, 0.5, 642, 497, 0.5]))).toEqual(['form', 'form'])
    expect(kinds(mark([360, 498, 0.5, 361, 412, 0.5]), mark([362, 408, 0.5, 640, 410, 0.5]), mark([641, 413, 0.5, 642, 497, 0.5])).filter((k) => k === 'form')).toHaveLength(2)
  })
  it('is no tier where it is narrow, at the side, or has something in it', () => {
    const forms = (...m: Mark[]) => kinds(...m).filter((k) => k === 'form').length
    expect(forms(mark([440, 498, 0.5, 442, 420, 0.5, 540, 420, 0.5, 542, 497, 0.5]))).toBeLessThan(2)
    expect(forms(mark([702, 510, 0.5, 780, 512, 0.5, 782, 620, 0.5, 703, 622, 0.5]))).toBeLessThan(2)
  })
})

/** [x, y, x, y ...] as one stroke of the pencil */
const line = (...p: number[]): Mark => mark(p.flatMap((v, i) => (i % 2 ? [v, 0.5] : [v])))
/** An animal in one round of the pencil: head to the left, two stout legs. */
const COW = line(300, 240, 230, 260, 200, 320, 210, 380, 265, 420, 290, 520, 300, 630, 370, 620, 380, 540, 560, 540, 575, 640, 640, 630, 690, 540, 690, 420, 640, 390, 420, 385, 385, 350, 375, 270, 300, 240)

describe('a thing nobody here has painted before', () => {
  const chair = [line(400, 200, 404, 420, 402, 610), line(404, 420, 600, 420), line(598, 420, 600, 612)]
  it.each(['cubist', 'analytic'])('%s: is planes, not only the lines it was drawn with, whatever kind it is', (mode) => {
    for (const kind of KINDS) {
      const d = { ...draw([...chair, COW]), hints: [{ kind, marks: [0, 1, 2, 3] }] } as Drawing, scene = analyze(d, { imagination: 1 }), look = lookOf(mode), at = scene.objects.findIndex((o) => o.kind === kind), s = new Stage(scene, look, { ...compose(scene, look), alone: alone(scene, look) }, 7)
      expect(at, kind).toBeGreaterThanOrEqual(0)
      ;(RECIPES[kind] ?? borrowed)(s, scene.objects[at]!, 5)
      // (a hill is two: the lit side and the other)
      expect(s.planes.length, kind).toBeGreaterThan(1)
    }
  }, SLOW)
  it('a chair keeps its legs and its back, each one sheet, and its room', () => {
    const d = { ...draw(chair), hints: [{ kind: 'chair', marks: [0, 1, 2] }] } as Drawing, scene = analyze(d, { imagination: 1 }), look = lookOf('cubist'), s = new Stage(scene, look, { ...compose(scene, look), alone: alone(scene, look) }, 7), parts = piecesOf(s, scene.objects[0]!)
    expect(parts.filter((q) => q.b.h > q.b.w * 3).length).toBeGreaterThan(2)
    expect(new Set(parts.map((q) => q.family)).size).toBeLessThan(5)
    expect(openAir(scene)).toBe(false)
  })
})

describe('an animal in one round of the pencil', () => {
  // a body in one line says little; with a tail it is more of a dog than of anything
  const seen = (...more: Mark[]) => { const { scene } = reread(analyze(draw([COW, line(690, 430, 740, 400, 770, 340), ...more]), { imagination: 1 })), o = scene.objects.find((q) => q.kind === 'dog'); return { scene, h: o ? herdOf(scene, o) : null } }
  it('stays the body that was drawn, with its head where it was drawn', () => {
    const { scene, h } = seen(line(250, 300, 262, 300, 262, 312, 250, 312, 250, 300))
    expect(h?.whole).toBe(true)
    expect(h!.d).toBe(-1)
    expect(h!.legs.length).toBe(2)
    expect(bounds(h!.head).x1).toBeLessThan(430)
    expect(h!.eye![0]).toBeCloseTo(256, -1)
    expect(openAir(scene)).toBe(true)
    expect(Math.abs(scene.horizon - h!.foot)).toBeLessThan(60)
  })
  it('is not what the well-known dog is: that one has its own builder', () => { const { scene } = reread(analyze(draw(people.dog!.marks), { imagination: 1 })); for (const o of scene.objects) expect(herdOf(scene, o)).toBeNull() })
})

describe('a scribble', () => {
  const sheet = [0, 0, 1000, 0, 1000, 800, 0, 800], S = [500, 100, 300, 250, 640, 420, 420, 700], Z = [100, 600, 300, 380, 420, 640, 600, 360, 760, 620, 900, 500]
  it('cuts its sheet without loss, and never two dark pieces side by side', () => {
    const all = faces(sheet, [S, Z], 2, 0)
    expect(all.length).toBeGreaterThan(5)
    expect(all.reduce((n, f) => n + size(f.p), 0)).toBeCloseTo(800000, -2)
    const edge = (f: (typeof all)[number]) => f.p.flatMap((x, i) => (i % 2 ? [] : [[x, f.p[i + 1]!, f.p[(i + 2) % f.p.length]!, f.p[(i + 3) % f.p.length]!].map((v) => v.toFixed(1))]))
    for (const a of all) for (const b of all) if (a !== b && a.odd === b.odd) for (const [x, y, u, v] of edge(a)) expect(edge(b).some(([p, q, r, t]) => p === u && q === v && r === x && t === y)).toBe(false)
  })
  it('is planes where it wanders or crosses, and bars where somebody built something', () => {
    const of = (...m: Mark[]) => { const s = analyze(draw(m), { imagination: 1 }); return arrangement({ ...s, mood: 'abstract', objects: [] }, s.strokes, 3) }
    expect(of(line(...S), line(...Z))).not.toBeNull()
    expect(of(line(400, 200, 404, 420, 402, 610), line(404, 420, 600, 420), line(598, 420, 600, 612))).toBeNull()
  })
})

describe('a stick figure', () => {
  const ring = (x: number, y: number, r: number) => line(...Array.from({ length: 25 }, (_, i) => [x + Math.cos(i / 3.82) * r, y + Math.sin(i / 3.82) * r]).flat()), man = [ring(500, 250, 60), line(480, 235, 482, 240), line(520, 235, 522, 240), line(470, 270, 485, 290, 515, 290, 530, 270), line(500, 310, 500, 450), line(500, 350, 410, 290), line(500, 350, 590, 290), line(500, 450, 440, 560), line(500, 450, 560, 560)]
  it('gets the smile and the eyes that were drawn on it', () => {
    const { scene } = reread(analyze(draw(man), { imagination: 1 })), o = scene.objects.find((q) => q.kind === 'figure')!
    expect(o.parts.mouth?.length).toBe(6)
    expect(o.parts.mouth![3]).toBeGreaterThan(o.parts.mouth![1]!)
    expect(o.parts.eyeL![0]).toBeLessThan(o.parts.eyeR![0]!)
  })
})

describe('a head on its own among people standing', () => {
  it('is painted in every manner', () => {
    const ring = (x: number, y: number, r: number) => line(...Array.from({ length: 25 }, (_, i) => [x + Math.cos(i / 3.82) * r, y + Math.sin(i / 3.82) * r]).flat())
    const man = (x: number) => [ring(x, 420, 30), line(x, 450, x, 560), line(x - 50, 480, x + 50, 480), line(x, 560, x - 35, 660), line(x, 560, x + 35, 660)], all = [ring(200, 420, 90), line(170, 400, 172, 404), line(230, 400, 232, 404), line(160, 450, 200, 470, 240, 450), ...man(480), ...man(640), ...man(800)]
    const d = { ...draw(all), hints: [{ kind: 'face', marks: [0, 1, 2, 3] }, ...[4, 9, 14].map((i) => ({ kind: 'figure', marks: [i, i + 1, i + 2, i + 3, i + 4] }))] } as Drawing
    expect(analyze(d, { imagination: 1 }).objects.map((o) => o.kind).sort()).toEqual(['face', 'figure', 'figure', 'figure'])
    for (const mode of MODES) check(paint(d, mode).comp)
  })
})

describe('what hung in the air', () => {
  const ring = (x: number, y: number, r: number, q = r) => line(...Array.from({ length: 25 }, (_, i) => [x + Math.cos(i / 3.82) * r, y + Math.sin(i / 3.82) * q]).flat())
  it('a bloom over a pot gets a stalk that ends in the opening, and is painted after the pot', () => {
    const { scene } = reread(analyze(draw(people.plant!.marks), { imagination: 1 })), pot = scene.objects.find((o) => o.kind === 'vase')!, bloom = scene.objects.find((o) => o.kind === 'flower')!
    expect(bloom.z).toBeGreaterThan(pot.z)
    expect(bloom.parts.foot![1]).toBeGreaterThan(pot.box.y)
    expect(bloom.parts.head![1]! + bloom.parts.head![2]!).toBeLessThan(pot.box.y - 20)
  })
  it('a balloon drawn as a lying egg comes down to a mouth over its basket, a round one stays as it is', () => {
    const egg = Array.from(ring(500, 280, 160, 100).p.filter((_, i) => i % 3 < 2)), low = bounds(drop(egg, [430, 520, 140, 90])), tall = Array.from(ring(500, 280, 150, 160).p.filter((_, i) => i % 3 < 2))
    expect(low.y1).toBeGreaterThan(430)
    expect(low.y1).toBeLessThan(520)
    expect(low.h).toBeGreaterThan(low.w * 0.75)
    expect(drop(tall, [430, 520, 140, 90])).toBe(tall)
  })
})

describe('what is served', () => {
  it('stands in a room, a fire in the open and red about its yellow heart', () => {
    const told = (kind: string, ...m: Mark[]) => analyze({ ...draw(m), hints: [{ kind, marks: m.map((_, i) => i) }] } as Drawing, { imagination: 1 })
    expect(openAir(told('icecream', line(430, 420, 440, 330, 520, 300, 590, 340, 600, 420, 430, 420), line(440, 425, 515, 640, 595, 425)))).toBe(false)
    const scene = told('campfire', line(420, 560, 410, 440, 450, 480, 490, 330, 530, 460, 570, 420, 590, 560, 420, 560), line(400, 620, 600, 570), line(400, 570, 600, 620)), look = lookOf('cubist'), s = new Stage(scene, look, { ...compose(scene, look), alone: alone(scene, look) }, 7)
    expect(openAir(scene)).toBe(true)
    borrowed(s, scene.objects[0]!, 5)
    const like = (q: string) => { const [L, a, b] = shared.toLab(shared.hex(q)); return s.planes.some((p) => { const [l, x, y] = shared.toLab(p.color); return Math.hypot(l - L, x - a, y - b) < 0.04 }) }
    expect(like('#d8502f')).toBe(true)
  })
})

describe('what the shared builders finish like toys', () => {
  const told = (kind: string, ...m: Mark[]): Drawing => ({ ...draw(m), hints: [{ kind, marks: m.map((_, i) => i) }] }) as Drawing
  const ring = (x: number, y: number, r: number, q = r) => line(...Array.from({ length: 25 }, (_, i) => [x + Math.cos(i / 3.82) * r, y + Math.sin(i / 3.82) * q]).flat())
  const chair = told('chair', line(380, 220, 380, 640), line(380, 440, 560, 440), line(560, 440, 560, 640)), fire = told('campfire', line(420, 560, 410, 440, 450, 480, 490, 330, 530, 460, 570, 420, 590, 560, 420, 560), line(400, 620, 600, 570), line(400, 570, 600, 620))
  const cow = told('cow', ring(500, 340, 120, 150), line(420, 230, 390, 130, 440, 160), line(580, 230, 610, 130, 560, 160), ring(455, 310, 14), ring(545, 310, 14), ring(500, 430, 80, 45), ring(470, 430, 8), ring(530, 430, 8))
  const light = (f: Fill) => shared.toLab(f.color)[0]
  it('in the blue years wood is as brown as the guitar and nothing glints', () => {
    const wood = paint(chair, 'blue').comp.fills!.filter((f) => f.mat === Material.wood)
    expect(wood.length).toBeGreaterThan(4)
    for (const f of wood) expect(light(f)).toBeLessThan(0.5)
    const small = paint(cow, 'blue').comp.fills!.filter((f) => f.mat === Material.object && f.paths[0] && size(f.paths[0]) < 200)
    for (const f of small) expect(light(f)).toBeLessThan(0.6)
  })
  it('a fire there has a pale heart and no line round it', () => {
    const { comp } = paint(fire, 'blue'), flames = comp.fills!.filter((f) => f.mat === Material.object && shared.toLab(f.color)[2] > 0.06)
    expect(flames.some((f) => light(f) > 0.75)).toBe(true)
    expect(comp.sheet.lines.some((l) => { const b = bounds(l.p); return b.y0 < 380 && b.y1 > 420 && b.x0 > 380 && b.x1 < 620 })).toBe(false)
  })
  it('a chair stands on a floor that begins behind its feet', () => {
    for (const mode of ['cubist', 'analytic']) check(paint(chair, mode).comp)
    const floor = paint(chair, 'cubist').comp.sheet.planes.filter((p) => p.b.w > 990 && p.b.y1 > 790 && p.b.y0 > 440 && p.b.y0 < 630)
    expect(floor.length).toBeGreaterThan(0)
  })
  it('a cow keeps its two eyes and a muzzle with two holes in every manner', () => {
    for (const mode of MODES) {
      const scene = analyze(cow, { imagination: 1 }), look = lookOf(mode), body = bodyOf(new Stage(scene, look, { ...compose(scene, look), alone: alone(scene, look) }, 7), scene.objects[0]!)
      expect(body?.eyes.length).toBe(2)
      expect(body?.muzzle?.holes.length).toBe(2)
      check(paint(cow, mode).comp)
    }
  })
  it('somebody alone wears the dark robe and does not grin', () => {
    const man = draw([ring(500, 200, 60), line(478, 190, 480, 194), line(522, 190, 524, 194), line(470, 220, 500, 242, 530, 220), line(500, 260, 500, 460), line(500, 320, 400, 220), line(500, 320, 600, 220), line(500, 460, 450, 620), line(500, 460, 550, 620)]), { scene, comp } = paint(man, 'blue')
    expect(scene.objects[0]!.kind).toBe('figure')
    const robe = comp.fills!.filter((f) => f.mat === Material.cloth).sort((a, b) => size(b.paths[0]!) - size(a.paths[0]!))[0]!
    expect(light(robe)).toBeLessThan(0.42)
  })
})

describe('a drawing nobody named', () => {
  const arc = (x: number, y: number, r: number, from: number, to: number) => mark(Array.from({ length: 25 }, (_, i) => { const a = from + ((to - from) * i) / 24; return [x + Math.cos(a) * r, y + Math.sin(a) * r, 0.5] }).flat())
  // a body in two lines that do not quite meet, four sticks under it
  const beast = [arc(500, 380, 150, Math.PI * 1.04, Math.PI * 1.96), line(360, 400, 420, 440, 580, 440, 640, 400), line(400, 440, 396, 600), line(450, 445, 448, 602), line(550, 445, 553, 600), line(600, 440, 606, 598)]
  const things = (d: Drawing) => reread(analyze(d, { imagination: 1 })).scene.objects.flatMap((o) => lumpOf(o) ?? [])
  it('becomes one body with limbs, in every manner', () => {
    const all = things(draw(beast))
    expect(all.length).toBe(1)
    expect(all[0]!.body.length).toBeGreaterThan(0)
    expect(all[0]!.limbs.length).toBeGreaterThanOrEqual(3)
    for (const mode of MODES) check(paint(draw(beast), mode).comp)
  })
  it('is the same picture whatever was drawn before it', () => {
    const planes = (d: Drawing) => paint(d, 'analytic').comp.sheet.planes.map((p) => Array.from(p.p).join())
    const first = planes(draw(beast))
    planes(draw(beast.slice(0, 4))); planes(draw([...beast, line(100, 100, 180, 120)]))
    expect(planes(draw(beast))).toEqual(first)
  })
  it('leaves a name alone', () => {
    const letters = draw([line(200, 300, 200, 480), line(200, 390, 290, 390), line(290, 300, 290, 480), line(350, 300, 350, 480), line(420, 300, 420, 480), line(420, 390, 500, 390), line(500, 300, 500, 480)])
    expect(script(analyze(letters, { imagination: 1 })).size).toBeGreaterThan(0)
    expect(things(letters).length).toBe(0)
  })
})
