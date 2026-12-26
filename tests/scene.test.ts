/** What kind of picture a drawing becomes: under the open sky or in a room, on which land, and how far its lines may be tidied. */
import { describe, expect, it } from 'vitest'
import { compose, Easel } from '../src/engine/compose.ts'
import { analyze } from '../src/engine/scene/analyze.ts'
import { inkOf } from '../src/engine/scene/clean.ts'
import { openAir } from '../src/engine/scene/stage.ts'
import { loadStyle } from '../src/engine/styles/index.ts'
import { Material, type Drawing, type Mark } from '../src/engine/types.ts'
import { arc, hand } from './fixtures/doodles.ts'
import { firs } from './fixtures/firs.ts'
import { people } from './fixtures/people.ts'

const marksOf = (name: string) => structuredClone(people[name]!.marks) as Mark[]
const drawing = (...marks: Mark[]): Drawing => ({ v: 1, marks })
const ring = (cx: number, cy: number, r: number) => hand(arc(cx, cy, r, r, 0, 2 * Math.PI, 26))
const sun = [ring(900, 90, 34), ...[0, 1, 2, 3, 4, 5, 6, 7].map((k) => { const a = (k * Math.PI) / 4 + 0.2, c = Math.cos(a), s = Math.sin(a); return hand([900 + 48 * c, 90 + 48 * s, 900 + 74 * c, 90 + 74 * s]) })]

describe('under the open sky', () => {
  it('stands a cat or a dog as soon as a sun is drawn beside it, however large it is; a face stays a portrait, with a sky behind it', () => {
    for (const [name, alone, with_] of [['cat2', 'portrait', 'landscape'], ['dog', 'portrait', 'landscape'], ['face2', 'portrait', 'portrait']] as const) {
      const room = analyze(drawing(...marksOf(name))), out = analyze(drawing(...marksOf(name), ...sun))
      expect([name, room.mood, openAir(room)]).toEqual([name, alone, false])
      expect(out.objects.map((o) => o.kind), name).toContain('sun')
      expect([name, out.mood, openAir(out)]).toEqual([name, with_, true])
    }
  })
})

describe('the land', () => {
  it('lies where it lay when the first ring closes: its luck hangs on the mark, not on the tidied line', async () => {
    const { look } = await loadStyle('leonardo'), first = ring(300, 300, 90), pen = analyze(drawing(), { live: [first] }), lifted = analyze(drawing(first))
    expect(lifted.strokes[0]!.closed).toBe(true)
    expect(Array.from(lifted.strokes[0]!.raw.slice(0, 2)), 'tidied, it begins somewhere else').not.toEqual(Array.from(pen.strokes[0]!.raw.slice(0, 2)))
    expect(new Easel(lifted, look('sfumato')).place).toBe(new Easel(pen, look('sfumato')).place)
    expect(new Easel(analyze(drawing(ring(420, 300, 90))), look('sfumato')).place, 'another drawing, another land').not.toBe(new Easel(pen, look('sfumato')).place)
  })
})

describe('a loop', () => {
  /** How far the tidied line strays from what was drawn, point for point, as a share of the size. */
  const far = (m: Mark) => { const k = inkOf(m); let d = 0; for (let i = 0; i < k.pts.length; i += 2) d = Math.max(d, Math.hypot(k.pts[i]! - k.raw[i]!, k.pts[i + 1]! - k.raw[i + 1]!)); return d / k.geo.diag }
  it('that wobbles becomes round, one with dents keeps them', () => {
    const wobbly = hand(Array.from({ length: 60 }, (_, i) => { const a = (i / 59) * 2 * Math.PI, r = 200 * (1 + 0.05 * Math.sin(3 * a)); return [500 + r * Math.cos(a), 400 + r * Math.sin(a)] }).flat(), { shake: 0 })
    const dented = hand([200, 300, 300, 230, 480, 260, 660, 220, 740, 330, 690, 480, 520, 540, 360, 500, 230, 520, 200, 300], { shake: 0 })
    expect(inkOf(wobbly).prim.type).toBe('ellipse')
    expect(far(wobbly)).toBeGreaterThan(0.015)
    expect(inkOf(dented).geo.solid).toBeLessThan(0.95)
    expect(far(dented)).toBeLessThan(0.02)
  })
  it('that winds outward is a spiral and shuts nothing in, whichever way it was drawn; a cup drawn in one line with its rim does', () => {
    const spiral = Array.from({ length: 150 }, (_, i) => [500 + (12 + 0.9 * i) * Math.cos(i * 0.13), 400 + (12 + 0.9 * i) * Math.sin(i * 0.13)] as const)
    for (const way of [spiral, spiral.toReversed()]) {
      const s = analyze(drawing(hand(way.flat())))
      expect(s.strokes[0]!.closed).toBe(false)
      expect(s.objects.map((o) => o.kind)).toEqual(['line'])
    }
    const cup = [150, 425, 169, 647, 185, 690, 226, 738, 312, 709, 369, 712, 425, 722, 469, 695, 493, 649, 525, 498, 528, 428, 520, 423, 412, 447, 285, 458, 223, 458, 158, 436, 172, 487, 199, 504, 447, 501, 514, 490, 523, 436, 517, 425] // a real player's (Quick, Draw!)
    expect(inkOf(hand(cup)).closed).toBe(true)
  })
  it('stays in step with what was drawn, wherever the pen began, so that nothing twists while it settles', () => {
    // a square and a triangle, begun in a corner, in the middle of a side, and just before a corner
    for (const [name, p] of Object.entries({ square: [300, 200, 600, 200, 600, 500, 300, 500], triangle: [450, 180, 640, 520, 260, 520] })) for (const at of [0, 0.5, 0.94]) {
      const n = p.length / 2, x = p[0]! + (p[2]! - p[0]!) * at, y = p[1]! + (p[3]! - p[1]!) * at, round = Array.from({ length: n - 1 }, (_, i) => [p[i * 2 + 2]!, p[i * 2 + 3]!]).flat()
      const m = hand([x, y, ...round, p[0]!, p[1]!, x + 0.01, y]), k = inkOf(m)
      expect([name, at, k.closed]).toEqual([name, at, true])
      expect(far(m), `${name} begun at ${at}`).toBeLessThan(0.08)
    }
    for (const [name, d] of Object.entries(people)) for (const m of d.marks as Mark[]) if (m.t !== 'eraser' && m.t !== 'fill' && inkOf(m).closed) expect(far(m), name).toBeLessThan(0.15)
  })
})

describe('a Christmas tree', () => {
  for (const [name, marks, balls, chains] of firs) {
    it(`${name}: star, balls and chains hang on it, and are neither crown nor trunk`, async () => {
      const s = analyze(drawing(...marks)), tree = s.objects.find((o) => o.kind === 'conifer')!, count = (r: string) => tree.strokes.filter((k) => s.strokes[k]!.role === r).length
      expect(s.objects.filter((o) => !['form', 'line'].includes(o.kind)).map((o) => o.kind)).toEqual(['conifer'])
      expect([count('star'), count('fruit'), count('garland'), count('trunk')]).toEqual([1, balls, chains, 1])
      // the tree begins under its star, and presents stand beside it
      expect(tree.parts.crown![1]).toBeGreaterThan(115)
      expect(s.objects.length - 1).toBe(name === 'with presents' ? 2 : 0)
      const { look, modes } = await loadStyle('vangogh'), i = s.objects.indexOf(tree), own = compose(s, look(modes[0]!.id)).fills.filter((f) => f.object === i)
      expect(own.filter((f) => f.mat === Material.light).length, 'a star that shines').toBeGreaterThan(0)
      const stem = own.find((f) => f.mat === Material.wood)!.paths.flatMap((p) => Array.from(p).filter((_, k) => !(k % 2)))
      expect(Math.max(...stem) - Math.min(...stem), 'a trunk, no barrel').toBeLessThan(110)
      expect(own.filter((f) => f.mat === Material.object).flatMap((f) => f.paths).length, 'the balls').toBeGreaterThanOrEqual(balls)
    })
  }
})
