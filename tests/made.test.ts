/**
 * Made things and nameless ones on a very full board. What is over a ceiling is still painted, it is only no longer
 * compared with everything else, so that no drawing takes long (MOST in objects/plain.ts holds the numbers).
 */
import { describe, expect, it } from 'vitest'
import { compose } from '../src/engine/compose.ts'
import { MOST, facesOf } from '../src/engine/objects/plain.ts'
import { analyze } from '../src/engine/scene/analyze.ts'
import { lookOf } from '../src/engine/styles/vangogh/paintbox.ts'
import { careful } from './fixtures/typical.ts'
import { Material, type Box, type Composition, type Kind, type Mark, type Scene, type SceneObject } from '../src/engine/types.ts'

const look = lookOf('saintremy')
const line = (...p: number[]): Mark => { const q: number[] = []; for (let k = 0; k + 3 < p.length; k += 2) for (let j = k ? 1 : 0; j <= 8; j++) q.push(p[k]! + ((p[k + 2]! - p[k]!) * j) / 8, p[k + 1]! + ((p[k + 3]! - p[k + 1]!) * j) / 8, 0.5); return { t: 'pencil', c: 0x111111, s: 5, o: 1, p: q } }
const ring = (cx: number, cy: number, r: number): Mark => { const p: number[] = []; for (let k = 0; k <= 24; k++) p.push(cx + Math.cos((k / 24) * Math.PI * 2) * r, cy + Math.sin((k / 24) * Math.PI * 2) * r, 0.5); return { t: 'pencil', c: 0x111111, s: 5, o: 1, p } }
const round = (b: Box[]): Box => { const x = Math.min(...b.map((q) => q.x)), y = Math.min(...b.map((q) => q.y)); return { x, y, w: Math.max(...b.map((q) => q.x + q.w)) - x, h: Math.max(...b.map((q) => q.y + q.h)) - y } }
const range = (n: number) => Array.from({ length: n }, (_, k) => k)

/** These marks, read as we say and not as the finder would. */
function scene(marks: Mark[], mood: Scene['mood'], sort: (s: Scene) => SceneObject[]): Scene {
  const s = analyze({ v: 1, marks }, { imagination: 1, seed: 3 }), objects = sort(s)
  return { ...s, mood, objects, lights: [], strokes: s.strokes.map((q, k) => ({ ...q, object: objects.findIndex((o) => o.strokes.includes(k)), role: '' })) }
}
const one = (kind: Kind, parts: Record<string, number[]> = {}) => (s: Scene): SceneObject[] => [{ kind, conf: 1, box: round(s.strokes.map((q) => q.box)), strokes: range(s.strokes.length), outline: null, tint: null, parts, z: 1 }]
const nameless = (s: Scene): SceneObject[] => s.strokes.map((q, k) => ({ kind: q.closed ? 'form' : 'line', conf: 0.4, box: q.box, strokes: [k], outline: q.closed ? q.pts : null, tint: null, parts: {}, z: k }))
const own = (c: Composition) => c.fills.filter((f) => (f.object ?? -1) >= 0)

describe('a board as full as it can be', () => {
  it('fence: at most so many boards, and the other lines still show', () => {
    const c = compose(scene(range(90).map((k) => line(40 + k * 10, 420, 41 + k * 10, 560)), 'landscape', one('fence')), look)
    const boards = own(c).filter((f) => f.mat === Material.wood && f.bulge === 0.15)
    expect(boards.length).toBeGreaterThan(MOST.boards * 0.8)
    expect(boards.length).toBeLessThanOrEqual(MOST.boards + 14)
    expect(c.lines.filter((l) => l.object === 0).length).toBeGreaterThan(90)
  })

  it('castle: the largest towers stand, the crumbs beyond the ceiling change nothing', () => {
    const tall = range(MOST.towers).flatMap((k) => [100 + k * 22, 300 + (k % 3) * 20, 20, 300 - (k % 3) * 20])
    const marks = range(MOST.towers).map((k) => { const x = tall[k * 4]!, y = tall[k * 4 + 1]!; return line(x, 600, x, y, x + 20, y, x + 20, 600) }), crumbs = range(70).flatMap((k) => [110 + k * 11, 540, 6, 55])
    const plain = compose(scene(marks, 'landscape', one('castle', { towers: tall })), look), crowded = compose(scene(marks, 'landscape', one('castle', { towers: [...tall, ...crumbs] })), look)
    expect(own(crowded).length).toBeGreaterThan(MOST.towers)
    expect(crowded.fills.length).toBe(plain.fills.length)
    expect(crowded.lines.length).toBe(plain.lines.length)
  })

  it('lettering: a word with a great deal of ink in it is followed in longer steps', () => {
    const coil = line(...range(1200).flatMap((k) => [150 + (k % 2) * 60 + k * 0.02, 300 + ((k * 37) % 100)]))
    const c = compose(scene([line(60, 300, 60, 400, 110, 400), coil, line(270, 300, 270, 400, 320, 330), line(380, 300, 340, 400, 420, 400)], 'abstract', nameless), look)
    const points = own(c).filter((f) => f.mat === Material.object).reduce((n, f) => n + f.paths.reduce((m, p) => m + p.length / 2, 0), 0)
    expect(points).toBeGreaterThan(200)
    // both sides of every letter, once for its body and once for the light on it
    expect(points).toBeLessThan(MOST.letters * 4 * 1.2)
  })

  it('writing: a row of signs is a word, a row far longer than a word is a pattern', () => {
    const row = (n: number) => { const w = 900 / n; return compose(scene(range(n).map((k) => line(50 + k * w, 400, 50 + (k + 0.35) * w, 440, 50 + (k + 0.7) * w, 402)), 'abstract', nameless), look) }
    const written = (c: Composition) => Math.max(...own(c).map((f) => f.paths.length))
    expect(written(row(20))).toBe(20)
    expect(written(row(MOST.row + 25))).toBeLessThan(MOST.row)
  })

  it('outlines: every one of far too many beads on a string is painted', () => {
    const beads = range(110).map((k) => ring(60 + (k % 22) * 40, 200 + Math.floor(k / 22) * 80, 14)), strings = range(5).map((k) => line(30, 200 + k * 80, 970, 200 + k * 80))
    const c = compose(scene([...beads, ...strings], 'abstract', nameless), look), bodies = own(c).filter((f) => f.mat === Material.object).flatMap((f) => f.paths).map((p) => { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (let k = 0; k < p.length; k += 2) { x0 = Math.min(x0, p[k]!); x1 = Math.max(x1, p[k]!); y0 = Math.min(y0, p[k + 1]!); y1 = Math.max(y1, p[k + 1]!) } return { x0, y0, x1, y1 } })
    const bare = range(110).filter((k) => { const x = 60 + (k % 22) * 40, y = 200 + Math.floor(k / 22) * 80; return !bodies.some((b) => b.x0 < x && b.x1 > x && b.y0 < y && b.y1 > y && b.x1 - b.x0 < 60) })
    expect(bare).toEqual([])
  })

  it('chains: three hundred lines that touch end to end are one thing', () => {
    const at = (k: number): [number, number] => [60 + (k % 60) * 14, 150 + Math.floor(k / 60) * 90 + (k % 2) * 34], links = range(300).filter((k) => k % 60 !== 59).map((k) => line(...at(k), ...at(k + 1)))
    const c = compose(scene([...links, line(60, 140, 60, 560)], 'abstract', nameless), look)
    expect(Math.max(...own(c).map((f) => f.paths.length))).toBe(links.length + 1)
  })
})

describe('what somebody drew is somewhere', () => {
  const edges = (p: ArrayLike<number>) => { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (let k = 0; k < p.length; k += 2) { x0 = Math.min(x0, p[k]!); x1 = Math.max(x1, p[k]!); y0 = Math.min(y0, p[k + 1]!); y1 = Math.max(y1, p[k + 1]!) } return { x0, y0, x1, y1 } }

  it('boat: two loose strokes over a hull are mast and leech of one tall sail, not a flag at the masthead', () => {
    const c = compose(scene([line(400, 480, 430, 530, 590, 530, 620, 480), line(500, 240, 504, 380), line(610, 210, 616, 340)], 'seascape', one('boat')), look)
    const sail = own(c).filter((f) => f.mat === Material.cloth).flatMap((f) => f.paths).map(edges).sort((p, q) => (q.x1 - q.x0) * (q.y1 - q.y0) - (p.x1 - p.x0) * (p.y1 - p.y0))[0]!
    // the deck lies at 480
    expect(sail.y1).toBeGreaterThan(425)
    expect(sail.y1).toBeLessThan(475)
    expect(sail.y1 - sail.y0).toBeGreaterThan(180)
  })

  it('balloon: a rope that hangs beside the basket is still a rope', () => {
    const c = compose(scene([ring(500, 260, 110), line(470, 420, 530, 420, 530, 460, 470, 460, 470, 420), line(450, 360, 475, 420), line(550, 360, 525, 420), line(380, 380, 350, 470)], 'landscape', one('balloon')), look)
    const near = c.lines.filter((l) => l.object === 0).some((l) => { for (let k = 0; k < l.pts.length; k += 2) if (Math.hypot(l.pts[k]! - 365, l.pts[k + 1]! - 425) < 14) return true; return false })
    expect(near).toBe(true)
  })

  it('balloon: its string leaves the knot in one bow and ends where they let it end', () => {
    // it was begun at the lower left of the bag, not under the middle of it
    const c = compose(scene([ring(580, 180, 70), line(552, 244, 530, 310, 500, 390, 471, 459)], 'landscape', one('balloon')), look)
    const cord = c.lines.filter((l) => l.object === 0).map((l) => l.pts).find((p) => Math.hypot(p[p.length - 2]! - 471, p[p.length - 1]! - 459) < 2)!
    expect(Math.abs(cord[0]! - 580)).toBeLessThan(8)
    let sharpest = 0
    for (let k = 2; k + 3 < cord.length; k += 2) { const a = Math.atan2(cord[k + 1]! - cord[k - 1]!, cord[k]! - cord[k - 2]!), b = Math.atan2(cord[k + 3]! - cord[k + 1]!, cord[k + 2]! - cord[k]!); sharpest = Math.max(sharpest, Math.abs(Math.atan2(Math.sin(b - a), Math.cos(b - a)))) }
    expect(sharpest).toBeLessThan(0.45)
  })

  it('balloon: a small knot between bag and string is no basket', () => {
    const marks = careful('person balloon left').marks, { objects, strokes } = analyze({ v: 1, marks }, { imagination: 1 }), k = objects.findIndex((o) => o.kind === 'balloon'), b = objects[k]!
    expect(b.strokes.map((i) => strokes[i]!.role).sort()).toEqual(['outline', 'string', 'string'])
    expect(b.parts.basket).toBeUndefined()
    // one skin and one string, no wicker and no ropes
    const c = compose(analyze({ v: 1, marks }, { imagination: 1 }), look)
    expect(c.lines.filter((l) => l.object === k && !l.closed && l.pts.length > 4 && Math.abs(l.pts[1]! - l.pts[l.pts.length - 1]!) > 100)).toHaveLength(1)
    expect(c.fills.some((f) => f.object === k && f.mat === Material.wood)).toBe(false)
  })
})

describe('what is built holds together', () => {
  type Shape = ArrayLike<number>
  const edges = (p: Shape) => { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (let k = 0; k < p.length; k += 2) { x0 = Math.min(x0, p[k]!); x1 = Math.max(x1, p[k]!); y0 = Math.min(y0, p[k + 1]!); y1 = Math.max(y1, p[k + 1]!) } return { x0, y0, x1, y1 } }
  const covers = (p: Shape, x: number, y: number) => { let odd = false; for (let k = 0, n = p.length; k < n; k += 2) { const ax = p[k]!, ay = p[k + 1]!, bx = p[(k + 2) % n]!, by = p[(k + 3) % n]!; if ((ay > y) !== (by > y) && x < ax + ((bx - ax) * (y - ay)) / (by - ay)) odd = !odd } return odd }

  it('house: the shade under the eaves stays on the wall, and no daylight comes in under the roof', () => {
    // the walls lean outwards, so that whatever hangs straight down from the eaves leaves them
    const c = compose(scene([line(370, 420, 420, 600, 600, 600, 650, 420, 370, 420), line(345, 420, 510, 300, 675, 420, 345, 420)], 'landscape', one('house')), look), parts = own(c).filter((f) => f.paths.length === 1).map((f) => ({ mat: f.mat, p: f.paths[0]!, ...edges(f.paths[0]!) }))
    const [front, side] = parts.filter((f) => f.mat === Material.wall && f.p.length > 12).sort((f, g) => g.x1 - g.x0 - f.x1 + f.x0) as [(typeof parts)[0], (typeof parts)[0]]
    const shade = parts.find((f) => f.p.length === 8 && f.x1 - f.x0 > 150 && f.y0 < 430 && f.y1 - f.y0 < 50)!
    // Material.shadow is what lies on the ground
    expect(shade.mat).toBe(Material.wall)
    for (let k = 0; k < 8; k += 2) { const x = shade.p[k]!, y = Math.max(shade.p[k + 1]!, front.y0 + 6); expect(covers(front.p, x + Math.sign(510 - x) * 0.6, y), `corner ${k / 2}`).toBe(true) }
    const eaves = Math.max(...parts.filter((f) => f.mat === Material.wood && f.y0 < 330).map((f) => f.x0 < 400 ? f.x1 : 0)), solid = parts.filter((f) => f.mat === Material.wall || f.mat === Material.wood), gaps: string[] = []
    expect(side.x1).toBeGreaterThan(eaves + 10)
    // from the roof downwards it is roof, then wall, and nothing in between
    for (let x = eaves + 2; x < side.x1 - 1; x += 3) { let below = false; for (let y = 300; y < 470; y++) { const built = solid.some((f) => covers(f.p, x, y + 0.5)); if (below && !built) gaps.push(`${Math.round(x)},${y}`); below ||= built } }
    expect(gaps).toEqual([])
  })

  it('bridge: posts under a hanging road are piers that carry it, and hangers are no towers', () => {
    const road = line(150, 420, 850, 420), posts = [250, 500, 750], stone = (c: Composition) => own(c).filter((f) => f.mat === Material.stone).flatMap((f) => f.paths).map(edges)
    const c = compose(scene([road, line(320, 420, 320, 260), line(680, 420, 680, 260), line(150, 420, 320, 260, 500, 390, 680, 260, 850, 420), ...posts.map((x) => line(x, 420, x, 520))], 'landscape', one('bridge')), look), water = Math.max(...stone(c).map((q) => q.y1))
    for (const x of posts) {
      expect(stone(c).some((q) => q.x0 < x - 5 && q.x1 > x + 5 && q.x1 - q.x0 < 60 && q.y0 < 435 && q.y1 > water - 3), `pier at ${x}`).toBe(true)
      expect(c.lines.some((l) => { const q = edges(l.pts); return l.object === 0 && q.x0 > x - 5 && q.x1 < x + 5 && q.y1 > 480 }), `loose stick at ${x}`).toBe(false)
    }
    // the finder calls every hanger a tower; the cable runs over them, and hangs from its two ends
    const hangers = [[260, 330], [380, 385], [620, 385], [740, 330]] as const
    const h = compose(scene([road, line(150, 250, 260, 330, 380, 385, 500, 400, 620, 385, 740, 330, 850, 250), ...hangers.map(([x, y]) => line(x, y, x, 420))], 'landscape', one('bridge', { towers: hangers.flatMap(([x, y]) => [x - 4, y, 8, 420 - y]) })), look)
    const towers = stone(h).filter((q) => q.y0 < 400 && q.y1 - q.y0 > 60).map((q) => Math.round((q.x0 + q.x1) / 2))
    expect(towers.length).toBeGreaterThan(0)
    expect(towers.filter((x) => x > 200 && x < 800)).toEqual([])
  })

  it('car, aeroplane, bicycle: a painter whose look says handmade gets a wagon, a hull with canvas wings and wooden wheels, without lamps or rows of panes', () => {
    const car = [line(300, 520, 300, 440, 400, 430, 440, 370, 580, 370, 630, 430, 720, 440, 720, 520, 300, 520), ring(390, 525, 34), ring(630, 525, 34)]
    const plane = [line(300, 300, 340, 275, 640, 270, 700, 290, 640, 325, 340, 325, 300, 300), line(450, 325, 390, 440, 440, 440, 540, 325), line(620, 270, 680, 200, 700, 285), ring(430, 298, 9)]
    const bike = [ring(360, 500, 80), ring(640, 500, 80), line(360, 500, 450, 390, 590, 390, 500, 500, 360, 500), line(640, 500, 580, 350, 550, 340), line(500, 500, 440, 360), line(410, 358, 470, 358)]
    const paint = (kind: Kind, marks: Mark[], handmade: boolean) => own(compose({ ...scene(marks, 'landscape', one(kind)), night: 1 }, { ...look, handmade } as typeof look)), lamps = (f: ReturnType<typeof own>) => f.filter((q) => q.mat === Material.light)
    // as we know them: they carry lights by night
    for (const [kind, marks] of [['car', car], ['airplane', plane], ['bicycle', bike]] as const) { expect(lamps(paint(kind, marks, false)).length, kind).toBeGreaterThan(0); expect(paint(kind, marks, false).some((f) => f.mat === Material.wood && f.paths.length > 9), kind).toBe(false) }
    const wagon = paint('car', car, true), flyer = paint('airplane', plane, true), wheels = paint('bicycle', bike, true)
    expect(lamps(wagon)).toEqual([])
    expect(lamps(wheels)).toEqual([])
    // spokes
    for (const f of [wagon, wheels]) expect(f.some((q) => q.mat === Material.wood && q.paths.length >= 12)).toBe(true)
    // the one window they drew is lit, and no other
    expect(lamps(flyer).flatMap((f) => f.paths).map(edges).map((q) => [Math.round((q.x0 + q.x1) / 60), Math.round((q.y0 + q.y1) / 60)])).toEqual([[14, 10]])
    expect(flyer.some((f) => f.mat === Material.cloth)).toBe(true)
    expect(flyer.some((f) => f.mat === Material.wood && (f.bulge ?? 0) >= 0.5)).toBe(true)
  })
})

describe('areas that lines shut in', () => {
  it('know their lines again after an earlier one was taken away', () => {
    const side = (...p: number[]) => { const out: number[] = []; for (let k = 0; k <= 20; k++) out.push(p[0]! + ((p[2]! - p[0]!) * k) / 20, p[1]! + ((p[3]! - p[1]!) * k) / 20); return out }
    const lines = [side(200, 200, 500, 200), side(500, 200, 500, 500), side(500, 500, 200, 500), side(200, 500, 200, 200)]
    const by = (first: number) => facesOf(lines.map((p, j) => ({ k: first + j, p, closed: false }))).faces.map((f) => [...f.by.keys()].sort())
    expect(by(3)).toEqual([[3, 4, 5, 6]])
    expect(by(2)).toEqual([[2, 3, 4, 5]])
  })
})
