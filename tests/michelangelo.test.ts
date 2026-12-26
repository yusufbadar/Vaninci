import { readFileSync } from 'node:fs'
import { describe, expect, it, vi } from 'vitest'
import { compose } from '../src/engine/compose.ts'
import { analyze } from '../src/engine/scene/analyze.ts'
import { michelangelo } from '../src/engine/styles/michelangelo.ts'
import { holds } from '../src/engine/styles/michelangelo/clay.ts'
import { cuts, type Carved } from '../src/engine/styles/michelangelo/stage.ts'
import { Material, type Drawing, type Mark, type Path } from '../src/engine/types.ts'
import { arc, hand } from './fixtures/doodles.ts'
import { people } from './fixtures/people.ts'
import { careful } from './fixtures/typical.ts'

const { yes: words } = JSON.parse(readFileSync(new URL('./fixtures/writing.json', import.meta.url), 'utf8')) as { yes: Record<string, Mark[]> }
const line = (...pts: number[]) => hand(pts, { shake: 0 })
const read = (name: string) => JSON.parse(readFileSync(new URL(`./fixtures/${name}.json`, import.meta.url), 'utf8'))
/** What somebody was asked to draw, and said so. */
function told(kind: string, n: number): Drawing {
  const file = read('everyday/doodles')[kind] ? 'everyday' : 'menagerie', raw = read(`${file}/doodles`)[kind][n] as (number[] | number[][])[]
  const paths = raw.map((g) => (Array.isArray(g[0]) ? (g as number[][])[0]!.flatMap((x, i) => [x, (g as number[][])[1]![i]!]) : (g as number[]))), xs = paths.flatMap((p) => p.filter((_, i) => !(i & 1))), ys = paths.flatMap((p) => p.filter((_, i) => i & 1))
  const x = (Math.min(...xs) + Math.max(...xs)) / 2, y = Math.max(...ys), s = 440 / Math.max(Math.max(...xs) - Math.min(...xs), y - Math.min(...ys)), marks = paths.map((p) => line(...p.map((v, i) => (i & 1 ? 620 + (v - y) * s : 500 + (v - x) * s))))
  return { v: 1, marks, hints: [{ kind, marks: marks.map((_, i) => i) }] } as Drawing
}
function carved(marks: Mark[] | Drawing, mode: string) {
  const scene = analyze(Array.isArray(marks) ? { v: 1, marks } : marks), look = michelangelo.look(mode), base = compose(scene, look), before = JSON.stringify(scene), comp = michelangelo.compose!(scene, base, look, mode) as Carved
  expect(JSON.stringify(scene) === before, 'what comes in from the scene is not written to').toBe(true)
  return { scene, look, comp, /** the things that have a body at this place */ at: (x: number, y: number) => [...new Set(comp.fills.filter((f) => (f.object ?? -1) >= 0 && f.paths.some((p) => holds(p, x, y))).map((f) => f.object))] }
}

describe('michelangelo', () => {
  it('paints in his first manner when a drawing names one he does not have', () => {
    const first = michelangelo.look(michelangelo.modes[0]!.id)
    expect(michelangelo.look('constructor')).toBe(first)
    expect(michelangelo.look('watercolour')).toBe(first)
    expect(michelangelo.look('fresco')).not.toBe(first)
  })

  it('keeps people from picture to picture, and they are what a fresh start would give', { timeout: 60_000 }, async () => {
    type Marks = (typeof people)['family']['marks']
    const picture = (style: typeof michelangelo, mode: string, marks: Marks) => {
      const scene = analyze({ v: 1, marks }), look = style.look(mode), { fills, over, lines, cuts, busts } = style.compose!(scene, compose(scene, look), look, mode) as unknown as Record<string, unknown>
      return { fills, over, lines, cuts, busts }
    }
    // drawn from the first stroke to the last: everybody was a trunk without arms for a while
    const drawn = [people.waving!, people.dress!, people.face!].flatMap(({ marks }) => michelangelo.modes.map((m) => {
      let last: unknown
      for (let n = 1; n <= marks.length; n++) last = picture(michelangelo, m.id, marks.slice(0, n))
      return { marks, mode: m.id, last: JSON.stringify(last) }
    }))
    vi.resetModules()
    const { michelangelo: fresh } = await import('../src/engine/styles/michelangelo.ts')
    expect(fresh).not.toBe(michelangelo)
    for (const { marks, mode, last } of drawn) expect(JSON.stringify(picture(fresh, mode, marks)) === last, `${mode}, ${marks.length} strokes`).toBe(true)
  })

  it('leaves a name the lines it was written in', () => {
    for (const { id } of michelangelo.modes) for (const word of ['LEO', 'NOAH', 'signed']) {
      const { scene, at } = carved(words[word]!, id), O = scene.objects.find((o) => o.kind === 'form' && o.parts.word)!
      // an O is a ring, and what is in the middle of it is the ground
      expect(at(O.box.x + O.box.w / 2, O.box.y + O.box.h / 2), `${word}, ${id}`).toEqual([])
    }
    const { comp, look } = carved(words.LEO!, 'marble'), ribs = cuts(comp.scene!, comp, look).filter((c) => c.h > 0)
    expect(ribs).toHaveLength(words.LEO!.length)
    expect(new Set(ribs.map((c) => c.width)).size).toBe(1) // all of one weight
  })

  it('makes a body of what open lines shut in, but not of the hole in a handle or the air between two stems', () => {
    const cake = [hand(arc(500, 560, 260, 24), { shake: 0 }), line(310, 545, 310, 450, 690, 450, 690, 545), line(380, 450, 380, 370, 620, 370, 620, 450)]
    const cup = [line(350, 300, 370, 560, 590, 560, 610, 300, 350, 300), line(608, 350, 700, 360, 720, 430, 690, 500, 595, 510)]
    const flowers = [hand(arc(350, 250, 45, 45), { shake: 0 }), hand(arc(500, 220, 45, 45), { shake: 0 }), line(350, 296, 420, 620), line(500, 266, 424, 620)]
    for (const { id } of michelangelo.modes) {
      expect([carved(cake, id).at(500, 500), carved(cake, id).at(500, 410)], id).toEqual([[1], [2]])
      expect([carved(cup, id).at(480, 430), carved(cup, id).at(655, 430)], id).toEqual([[0], []])
      expect(carved(flowers, id).at(425, 400), id).toEqual([])
    }
  })

  const angel = [line(500, 285, 390, 620, 610, 620, 500, 285), hand(arc(500, 235, 50, 48), { shake: 0 }), hand(arc(500, 165, 52, 11), { shake: 0 }), line(455, 390, 290, 330, 330, 540, 440, 450), line(545, 390, 710, 330, 670, 540, 560, 450)]
  const man = (x: number, down = 620) => [hand(arc(x, 270, 44, 46), { shake: 0 }), line(x, 318, x, 480), line(x, 480, x - 46, down), line(x, 480, x + 46, down), line(x, 350, x - 84, 430), line(x, 350, x + 96, 370)]

  it('leaves nothing out that somebody was given: robe, wings, halo, hat, sword', () => {
    const knight = [...man(480), line(420, 226, 540, 226), line(446, 224, 446, 160, 516, 160, 516, 224), line(578, 170, 577, 380), line(550, 330, 608, 330)]
    for (const { id } of michelangelo.modes) for (const [marks, from] of [[angel, 0], [knight, 6]] as const) {
      const { comp, scene } = carved(marks, id), who = scene.objects.findIndex((o) => o.kind === 'figure'), theirs = comp.fills.filter((f) => f.object === who).flatMap((f) => f.paths)
      expect(who, id).toBeGreaterThanOrEqual(0)
      const near = (x: number, y: number) => theirs.some((p) => holds(p, x, y) || p.some((v, i) => !(i & 1) && Math.hypot(v - x, p[i + 1]! - y) < 40)) // a hat sits on his head and a sword in his hand, not quite where they were drawn
      for (const s of scene.strokes.filter((q) => q.mark >= from)) {
        let kept = 0
        for (let i = 0; i < s.pts.length; i += 2) kept += Number(near(s.pts[i]!, s.pts[i + 1]!))
        expect(kept / (s.pts.length / 2), `${id}, stroke ${s.mark} of ${marks.length}`).toBeGreaterThan(0.7)
      }
    }
  })

  it('makes one body of an animal whose lines do not quite meet', () => {
    const cow = [line(262, 320, 240, 260, 262, 226, 300, 270), line(330, 290, 410, 284), line(438, 276, 452, 214, 474, 280), line(264, 346, 268, 430, 330, 500, 450, 512), line(500, 290, 640, 276, 706, 340, 700, 440, 640, 506, 478, 514), line(480, 516, 500, 626), line(556, 516, 554, 636), line(600, 510, 626, 634), hand(arc(396, 400, 42, 28), { shake: 0 })]
    for (const { id } of michelangelo.modes) for (const [x, y] of [[320, 420], [500, 420], [640, 420]] as const) expect(carved(cow, id).at(x, y), id).toHaveLength(1)
  })

  it('draws the sea one edge, behind the boat', () => {
    const boat = [line(20, 560, 980, 564), line(400, 485, 440, 545, 600, 545, 650, 485, 400, 485), line(520, 485, 520, 285), line(524, 295, 620, 455, 524, 455)]
    const { comp } = carved(boat, 'chalk'), across = (p: Path, k: number) => { const v = p.filter((_, i) => (i & 1) === k); return [Math.min(...v), Math.max(...v)] as const }
    const brim = Math.min(...comp.fills.filter((f) => f.mat === Material.water).map((f) => across(f.paths[0]!, 1)[0]))
    expect(brim).toBeLessThan(545) // it lies behind the hull, not under the keel
    expect(comp.lines.filter((l) => { const [x0, x1] = across(l.pts, 0), [y0, y1] = across(l.pts, 1); return x1 - x0 > 500 && y1 - y0 < 30 && y0 > brim + 30 })).toEqual([])
  })

  it('keeps the edge of a slope away from the feet that stand on it', () => {
    for (const [x, down] of [[400, 560], [480, 560], [480, 620], [560, 620], [560, 680], [300, 620]] as const) {
      const { comp } = carved(man(x, down), 'fresco'), land = comp.fills.filter((f) => f.object === undefined && (f.mat === Material.ground || f.mat === Material.field))
      expect(land.length).toBeGreaterThan(0)
      for (const f of land) for (const by of [-60, -46, -32, 32, 46, 60]) expect(f.paths.some((p) => holds(p, x + by, down - 12)), `${x}, ${down}, ${by}`).toBe(f.paths.some((p) => holds(p, x + by, down + 8)))
    }
  })

  it('makes a road of two lines that run down from a door', () => {
    const home = [line(330, 330, 330, 520, 620, 520, 620, 330, 330, 330), line(310, 330, 475, 210, 640, 330, 310, 330), line(440, 520, 440, 430, 510, 430, 510, 520), line(20, 520, 980, 522), line(440, 526, 400, 640, 360, 790), line(512, 526, 570, 640, 640, 790)]
    for (const { id } of michelangelo.modes) {
      const { comp, scene } = carved(home, id)
      expect(scene.objects.some((o) => o.kind === 'house'), id).toBe(true)
      expect(comp.scene!.objects.some((o) => o.kind === 'path' && o.strokes.length === 2), id).toBe(true)
    }
  })

  it('builds a fire of single tongues, and never paints the whole board by mistake', () => {
    for (const { id } of michelangelo.modes) for (const n of [0, 2, 4, 6, 9, 11]) {
      const { comp, scene } = carved(told('campfire', n), id), fire = scene.objects.findIndex((o) => o.kind === 'campfire'), own = comp.fills.filter((f) => f.object === fire)
      expect(fire, `${n}`).toBeGreaterThanOrEqual(0)
      expect(own.filter((f) => (f.mat === Material.light || f.mat === Material.object) && !!f.bulge).length, `${id}, ${n}`).toBeGreaterThanOrEqual(3)
      for (const f of [...comp.fills, ...comp.over]) if (f.object !== undefined) expect(f.paths.length, `${id}, ${n}`).toBeGreaterThan(0)
    }
  })

  it('puts what stands on a ledge of its own in marble', () => {
    for (const kind of ['chair', 'table', 'tent', 'cake', 'icecream', 'horse', 'bear', 'elephant', 'cow']) {
      const { comp, scene } = carved(told(kind, 0), 'marble'), i = scene.objects.findIndex((o) => o.kind === kind), feet = Math.max(...comp.fills.filter((f) => f.object === i).flatMap((f) => f.paths.flatMap((p) => [...p].filter((_, k) => k & 1))))
      const ledge = comp.fills.filter((f) => f.object === undefined && f.mat === Material.ground)
      for (const x of [40, 960]) expect(ledge.some((f) => f.paths.some((p) => holds(p, x, Math.min(770, feet + 30)) && !holds(p, x, feet - 60))), `${kind}, ${feet}`).toBe(true)
    }
  })

  it('gives a butterfly a slender body in every manner', () => {
    const { marks } = read('beings/butterfly-tilt') as Drawing
    for (const { id } of michelangelo.modes) {
      const { comp, scene } = carved(marks, id), i = scene.objects.findIndex((o) => o.kind === 'butterfly')
      const wide = (p: Path) => { let w = Infinity; for (let a = 0; a < Math.PI; a += 0.1) { const v = Array.from({ length: p.length / 2 }, (_, k) => p[k * 2]! * Math.cos(a) + p[k * 2 + 1]! * Math.sin(a)); w = Math.min(w, Math.max(...v) - Math.min(...v)) } return w }
      const body = comp.fills.filter((f) => f.object === i && f.part === undefined && (f.bulge ?? 0) > 0.6 && f.paths.length === 1 && f.paths[0]!.length > 20).map((f) => wide(f.paths[0]!)), size = Math.max(scene.objects[i]!.box.w, scene.objects[i]!.box.h)
      expect(body.length, id).toBeGreaterThanOrEqual(3)
      expect(Math.max(...body) / size, id).toBeLessThan(0.13)
    }
  })

  it('hangs the nuts of a palm to one side', () => {
    const { marks } = read('nature/palms') as Drawing
    for (const { id } of michelangelo.modes) {
      const { comp, scene } = carved(marks, id), palms = scene.objects.flatMap((o, i) => (o.kind === 'palm' ? [i] : []))
      expect(palms.length).toBeGreaterThan(0)
      for (const i of palms) {
        const nuts = comp.fills.filter((f) => f.object === i && f.mat === Material.object && f.bulge === 1).flatMap((f) => f.paths.map((p) => p.filter((_, k) => !(k & 1)).reduce((a, v, _, all) => a + v / all.length, 0)))
        if (nuts.length === 3) expect(Math.max(...nuts) - Math.min(...nuts), id).toBeLessThan(26)
      }
    }
  })

  it('lets the arm that was drawn on a snowman take the place of an invented one', () => {
    const ball = (x: number, y: number, r: number) => hand(arc(x, y, r, r), { shake: 0 }), body = [ball(500, 590, 120), ball(500, 410, 85), ball(500, 280, 58), line(480, 270, 482, 272), line(520, 270, 522, 272)], arm = line(580, 390, 690, 320)
    for (const { id } of michelangelo.modes) {
      const without = carved(body, id), withArm = carved([...body, arm], id), man = (c: typeof without) => c.scene.objects.findIndex((o) => o.kind === 'snowman')
      expect(man(withArm), id).toBeGreaterThanOrEqual(0)
      const out = (c: typeof without) => c.comp.fills.filter((f) => f.object === man(c)).some((f) => f.paths.some((p) => p.some((v, k) => !(k & 1) && v > 632 && p[k + 1]! < 470)))
      if (out(without) && withArm.scene.objects.some((o) => o.kind === 'line')) expect(out(withArm), id).toBe(false)
    }
  })

  it('draws the fur of a cat with strokes, not with notches in its outline', () => {
    const { comp } = carved(people.cat!.marks, 'chalk'), wide = (p: Path) => { const x = p.filter((_, k) => !(k & 1)); return Math.max(...x) - Math.min(...x) }, turns = (p: Path) => { const n = p.length / 2; let most = 0; for (let k = 0; k < n; k++) { const at = (j: number) => [p[((k + j + n) % n) * 2]!, p[((k + j + n) % n) * 2 + 1]!] as const, [a, b, c] = [at(-2), at(0), at(2)], t = Math.atan2(c[1] - b[1], c[0] - b[0]) - Math.atan2(b[1] - a[1], b[0] - a[0]); most = Math.max(most, Math.abs(Math.atan2(Math.sin(t), Math.cos(t)))) } return most }
    const head = comp.fills.find((f) => f.object === 0 && f.paths.length === 1 && f.flow && wide(f.paths[0]!) > 300 && wide(f.paths[0]!) < 420 && holds(f.paths[0]!, 402, 440) && holds(f.paths[0]!, 550, 440))!
    expect(head).toBeDefined()
    expect(turns(head.paths[0]!)).toBeLessThan(0.55)
    const over = comp.lines.filter((l) => l.object === 0 && l.role === 'detail' && holds(head.paths[0]!, l.pts[0]!, l.pts[1]!) && !holds(head.paths[0]!, l.pts[l.pts.length - 2]!, l.pts[l.pts.length - 1]!))
    expect(over.length).toBeGreaterThan(24)
  })

  it('sets the windows of a painted house into stone, and one on the roof into a dormer', () => {
    const { comp, scene, look } = carved(people.cottage!.marks, 'fresco'), i = scene.objects.findIndex((o) => o.kind === 'house'), before = compose(scene, look).fills.filter((f) => f.object === i), after = comp.fills.filter((f) => f.object === i)
    const panes = (fills: typeof after) => fills.filter((f) => f.mat === Material.object && f.paths.length === 1).length, stones = (fills: typeof after) => fills.filter((f) => f.mat === Material.stone).length
    expect(panes(before)).toBeGreaterThan(0)
    expect(stones(after)).toBeGreaterThanOrEqual(stones(before) + 3 * 5)
    // the gable of the dormer breaks through the slope above the window on the roof
    expect(after.some((f) => f.mat === Material.wall && f.paths.some((p) => p.length === 10 && holds(p, 611, 350)))).toBe(true)
  })

  it('brings the string of a balloon over to the hand that holds it, and lays it in stone as a cord', () => {
    const end = (p: Path) => (p[1]! > p[p.length - 1]! ? [p[0]!, p[1]!] : [p[p.length - 2]!, p[p.length - 1]!])
    for (const mode of ['fresco', 'chalk']) {
      const { comp, scene, look } = carved(careful('person three balloons'), mode), i = scene.objects.findIndex((o) => o.kind === 'figure'), held = (lines: typeof comp.lines) => lines.filter((l) => scene.objects[l.object ?? -1]?.kind === 'balloon' && l.role === 'contour' && !l.closed).map((l) => end(l.pts))
      const drawn = held(compose(scene, look).lines), now = held(comp.lines), skin = comp.fills.filter((f) => f.object === i && f.mat === Material.skin)
      expect(now).toHaveLength(3)
      // one hand holds all three, and it is not where they had drawn it
      for (const [x, y] of now) { expect(Math.hypot(x! - now[0]![0]!, y! - now[0]![1]!)).toBeLessThan(4); expect(skin.some((f) => f.paths.some((p) => holds(p, x!, y!))), mode).toBe(true) }
      expect(Math.hypot(now[0]![0]! - drawn[0]![0]!, now[0]![1]! - drawn[0]![1]!)).toBeGreaterThan(4)
    }
    for (const drawing of [careful('person balloon'), careful('person balloon left'), read('made/balloon-toys') as Drawing]) {
      const { comp, scene } = carved(drawing, 'marble')
      scene.objects.forEach((o, i) => { if (o.kind === 'balloon') expect(comp.fills.some((f) => f.object === i && f.paths.length === 1 && f.paths[0]!.length > 40 && f.paths[0]!.every((v, k) => !(k & 1) || v > o.box.y + o.box.h * 0.3)), 'a cord').toBe(true) })
      expect(comp.lines.some((l) => scene.objects[l.object ?? -1]?.kind === 'balloon' && !l.closed && l.pts.length > 50), 'and no line').toBe(false)
    }
  })
})
