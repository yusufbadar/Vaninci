import { describe, expect, it, vi } from 'vitest'
import { interpret } from '../src/engine/interpret.ts'
import { monet } from '../src/engine/styles/monet.ts'
import { trails } from '../src/engine/styles/monet/lines.ts'
import { look } from '../src/engine/styles/monet/palette.ts'
import { stageOf } from '../src/engine/styles/monet/stage.ts'
import { FLOATS } from '../src/engine/styles/monet/studio.ts'
import { Material, type Drawing, type Line } from '../src/engine/types.ts'

const wave = Array.from({ length: 41 }, (_, i) => [120 + i * 19, 400 + 90 * Math.sin(i / 3), 0.5]).flat()
const drawing: Drawing = { v: 1, marks: [{ t: 'pencil', c: 0x111111, s: 6, o: 1, p: wave }] }

describe('Monet paints a line', () => {
  it('a ribbon that is hardly there costs no more than a thin one', () => {
    const { scene, comp } = interpret(drawing, monet, { mode: 'giverny' })
    const line: Line = { pts: new Float32Array(wave.filter((_, i) => i % 3 < 2)), width: 6, color: [0.1, 0.1, 0.1], role: 'ink' }
    const touches = (body: number) => trails({ ...comp, lines: [line] }, scene, look('giverny'), 'giverny', { place: 0, horizon: 480, rods: new Set(), heroes: new Map([[line, { plain: false, foot: 500, room: 99, body }]]) }, 1).n
    expect(touches(14)).toBeGreaterThan(50)
    expect(touches(0.0001)).toBe(touches(5))
    expect(touches(0)).toBeLessThan(4000)
  })
})

/** Somebody's quick campfire: flames in one line, and sticks. */
const FIRE = [
  [348,552,325,546,294,518,280,494,280,469,287,457,351,403,363,384,394,390,412,377,420,365,451,251,471,220,472,293,490,332,507,343,526,345,602,324,614,324,626,329,628,357,609,409,613,414,661,429,691,450,717,494,720,511,717,526,684,565,633,582,327,552,351,554,509,599,573,608,613,601,625,592,611,573,583,561,533,551,455,542,290,537,493,589,621,610,491,578,335,566,287,570,349,577,439,575,623,551,696,533,594,542,372,594,301,603,363,587,573,568,711,549,555,558,303,620,330,604,403,585,677,533],
  [422,532,389,500,370,461,368,445,384,433,422,424,458,383,471,424,486,440,559,443,581,455,588,481,576,523],
].map((q): Drawing['marks'][number] => ({ t: 'pencil', c: 0x111111, s: 5, o: 1, p: q.flatMap((v, i) => (i % 2 ? [v, 0.5] : [v])) }))

describe('Monet’s pond', () => {
  it('begins below the ring of stones round a fire, for no fire burns in a pond', () => {
    const { scene, comp } = interpret({ v: 1, marks: FIRE }, monet, { mode: 'giverny' }), fire = scene.objects.findIndex((o) => o.kind === 'campfire')
    expect(fire).toBeGreaterThan(-1)
    const lowest = (paths: ArrayLike<number>[]) => Math.max(...paths.flatMap((q) => Array.from(q).filter((_, i) => i % 2)))
    const stones = Math.max(...comp.fills.filter((f) => f.object === fire && f.mat !== Material.shadow).map((f) => lowest(f.paths)))
    const shore = Math.min(...comp.fills.filter((f) => f.mat === Material.water && f.object === undefined).map((f) => Math.min(...f.paths.flatMap((q) => Array.from(q).filter((_, i) => i % 2)))))
    expect(stones).toBeGreaterThan(300)
    expect(shore).toBeGreaterThan(stones) // or there is no pond at all
  })
})

/** A stick figure with a balloon on a string. */
const HELD = [
  [440,340,438,348,436,355,433,363,428,370,421,375,416,378,407,381,399,382,391,382,383,379,378,374,371,369,365,364,362,357,361,348,360,340,361,332,363,324,365,316,370,311,376,305,384,301,393,300,401,299,409,299,415,303,422,306,428,311,433,318,437,324,438,332,440,340],
  [401,380,401,391,400,404,401,414,401,426,400,437,401,450,401,461,401,474,402,487,401,499,402,510],
  [400,415,390,422,380,427,370,434,360,440,351,446,340,454,330,460],
  [399,414,409,422,420,427,430,433,440,441,449,448,459,455,470,462],
  [399,509,393,521,387,532,381,542,375,554,370,566,364,577,359,587,354,598,350,610],
  [400,511,406,521,412,533,418,545,424,556,429,568,435,579,439,591,446,600,451,611],
  [471,459,477,447,481,436,486,425,489,415,493,405,497,395,501,383,507,370,512,360,516,348,520,338,526,327,530,317,534,306,539,295,544,284,550,272,555,261,559,250],
  [630,180,630,194,627,207,620,219,614,228,605,237,595,243,584,248,574,250,564,249,554,246,544,239,536,229,529,219,525,206,521,194,519,181,520,167,524,153,529,142,536,131,544,122,554,116,564,111,574,110,585,110,597,114,606,121,615,130,622,141,628,154,632,166,632,179],
].map((q): Drawing['marks'][number] => ({ t: 'pencil', c: 0x111111, s: 5, o: 1, p: q.flatMap((v, i) => (i % 2 ? [v, 0.5] : [v])) }))

describe('Monet’s balloons', () => {
  it('hang on one unbroken thin line, from the knot into the hand that holds it', () => {
    const { scene, comp } = interpret({ v: 1, marks: HELD }, monet, { mode: 'giverny' }), balloon = scene.objects.findIndex((o) => o.kind === 'balloon')
    expect(balloon).toBeGreaterThan(-1)
    const { data, n } = stageOf(comp)!.afloat, string = Array.from({ length: n }, (_, k) => { const [x, y, len, wid, ang] = data.subarray(k * FLOATS, k * FLOATS + 5) as unknown as [number, number, number, number, number]; return { x, y, wid, dx: (Math.cos(ang) * len) / 2, dy: (Math.sin(ang) * len) / 2 } }).filter((q) => q.wid < 6)
    const away = (x: number, y: number) => Math.min(...string.map((q) => { const u = Math.max(-1, Math.min(1, ((x - q.x) * q.dx + (y - q.y) * q.dy) / (q.dx * q.dx + q.dy * q.dy))); return Math.hypot(x - q.x - q.dx * u, y - q.y - q.dy * u) }))
    const box = (p: ArrayLike<number>) => { const xs = Array.from(p).filter((_, i) => !(i % 2)), ys = Array.from(p).filter((_, i) => i % 2); return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)] as const }
    const middle = (p: ArrayLike<number>) => { const b = box(p); return [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2] as const }
    const [kx, ky] = middle(comp.fills.find((f) => f.object === balloon && f.detail === 0.9)!.paths[0]!), [hx, hy] = comp.fills.filter((f) => f.mat === Material.skin && f.detail === 0.95).map((f) => middle(f.paths[0]!)).sort((a, b) => b[0] - a[0])[0]!
    expect(hy - ky).toBeGreaterThan(150)
    // it was drawn almost straight, so a brushstroke lies on the way from the knot to the fist wherever one looks
    for (let u = 0; u <= 1; u += 0.02) { const x = kx + (hx - kx) * u, y = ky + (hy - ky) * u; expect(away(x, y), `at ${Math.round(x)}, ${Math.round(y)}`).toBeLessThan(8) }
    expect(comp.fills.some((f) => f.object === balloon && f.mat === Material.wood)).toBe(false) // it is no rod of wood
  })
})

describe('What Monet remembers of the last picture', () => {
  it('changes nothing: a drawing that grew looks like one seen for the first time', async () => {
    const busy = [...FIRE, ...HELD], last = busy.at(-1)!, rest = busy.slice(0, -1), grown = (n: number) => ({ ...last, p: last.p.slice(0, n * 3) })
    const seen = (paint: typeof interpret, by: typeof monet, stage: typeof stageOf, live?: Drawing['marks']) => { const { comp } = paint({ v: 1, marks: live ? rest : busy }, by, { mode: 'giverny', ...(live ? { live } : {}) }), { data, n } = stage(comp)!.afloat; return { fills: comp.fills, lines: comp.lines, hand: data.slice(0, n * FLOATS) } }
    for (const n of [4, 12, 20]) seen(interpret, monet, stageOf, [grown(n)])
    const kept = [seen(interpret, monet, stageOf, [grown(28)]), seen(interpret, monet, stageOf)]
    vi.resetModules() // somebody who has never seen it
    const [a, b, c] = await Promise.all([import('../src/engine/interpret.ts'), import('../src/engine/styles/monet.ts'), import('../src/engine/styles/monet/stage.ts')]), ended = seen(a.interpret, b.monet, c.stageOf)
    expect(kept[1]).toEqual(ended)
    expect(kept[0]).toEqual(seen(a.interpret, b.monet, c.stageOf, [grown(28)]))
  })
})
