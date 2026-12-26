/** Rabbits, horses and what else came after cats and dogs, as strangers drew them (Quick, Draw!, see README). */
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { compose, type Easel } from '../src/engine/compose.ts'
import { readBear } from '../src/engine/objects/bears.ts'
import { readTusker } from '../src/engine/objects/elephant.ts'
import { readHare, flankOf } from '../src/engine/objects/menagerie.ts'
import { analyze } from '../src/engine/scene/analyze.ts'
import type { Staged } from '../src/engine/scene/staged.ts'
import { box } from '../src/engine/shapes.ts'
import type { Look } from '../src/engine/style.ts'
import { Material, type Box, type Composition, type Drawing, type Kind, type Mark, type RGB } from '../src/engine/types.ts'
import { arc, hand } from './fixtures/doodles.ts'
import { readDuck, readSnail } from '../src/engine/objects/pond.ts'
import { readBeast, standsOn } from '../src/engine/objects/animals.ts'
import { readCow } from '../src/engine/objects/cow.ts'

const doodles = JSON.parse(readFileSync(new URL('./fixtures/menagerie/doodles.json', import.meta.url), 'utf8')) as Record<string, number[][][]>
const KINDS: Record<string, Kind> = { rabbit: 'rabbit', horse: 'horse', bear: 'bear', teddy: 'bear', elephant: 'elephant', duck: 'duck', snail: 'snail', cow: 'cow' }
/** every role has a colour of its own, the visitor's colours stay as they are */
const look: Look = { role: (r) => (r === 'eyeWhite' ? [0.95, 0.93, 0.9] : r === 'pupil' ? [0.05, 0.05, 0.05] : r === 'shadow' ? [0.2, 0.2, 0.3] : [0.6, 0.45, 0.3]), tint: (c) => c, contour: () => [0.1, 0.1, 0.1] }
type Told = Drawing & Staged
const pencil = (p: number[], c = 0x111111): Mark => ({ t: 'pencil', c, s: 5, o: 1, p: p.flatMap((v, i) => (i % 2 ? [v, 0.5] : [v])) })
const told = (kind: Kind, marks: Mark[], roles?: Record<number, string>): Told => ({ v: 1, marks, mood: 'landscape', night: 0, hints: [{ kind, marks: marks.map((_, i) => i), ...(roles ? { roles } : {}) }] })
const paint = (d: Told, imagination = 0.8) => { const s = analyze(d, { imagination }); return { s, o: s.objects[0]!, c: compose(s, { ...look }) } }
const AIR = new Set<number>([Material.shadow, Material.backdrop, Material.ground, Material.sky])
const own = (c: Composition) => c.fills.filter((f) => f.object === 0 && !AIR.has(f.mat))
const round = (b: Box[]): Box => { const x = Math.min(...b.map((q) => q.x)), y = Math.min(...b.map((q) => q.y)); return { x, y, w: Math.max(...b.map((q) => q.x + q.w)) - x, h: Math.max(...b.map((q) => q.y + q.h)) - y } }
const size = (c: Composition) => round(own(c).flatMap((f) => f.paths.map(box)))
const near = (a: RGB, b: RGB) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])

describe.each(Object.keys(KINDS))('%s, as strangers draw it', (name) => {
  const kind = KINDS[name]!, all = doodles[name]!.map((g) => g.map((p) => pencil(p)))

  it('is more than its lines, but never a heap', () => {
    for (const marks of all) { const f = own(paint(told(kind, marks)).c); expect(f.length).toBeGreaterThan(9); expect(f.length).toBeLessThanOrEqual(60) }
  })

  it('stands where it was drawn, about as large as it was drawn', () => {
    for (const marks of all) {
      const { o, c } = paint(told(kind, marks)), b = size(c), x = Math.max(0, Math.min(b.x + b.w, o.box.x + o.box.w) - Math.max(b.x, o.box.x)), y = Math.max(0, Math.min(b.y + b.h, o.box.y + o.box.h) - Math.max(b.y, o.box.y))
      expect((x * y) / (o.box.w * o.box.h)).toBeGreaterThan(0.6)
      for (const f of own(c)) for (const p of f.paths) expect(p.every(Number.isFinite)).toBe(true)
    }
  })

  it('shows only what was drawn when nothing may be made up', () => {
    for (const marks of all) { const { s, c } = paint(told(kind, marks), 0), long = s.strokes.filter((q) => q.box.w + q.box.h > 90); for (const q of long) expect(c.lines.some((l) => l.pts === q.pts)).toBe(true) }
  })

  it('has the colour of the crayon', () => {
    const c = paint(told(kind, all[0]!.map((m) => ({ ...m, c: 0xe07aa8 })))).c, big = own(c).sort((p, q) => { const a = box(p.paths[0]!), b = box(q.paths[0]!); return b.w * b.h - a.w * a.h })[0]!
    expect(big.color[0]).toBeGreaterThan(big.color[1] + 0.12); expect(big.color[2]).toBeGreaterThan(big.color[1])
  })

  it('does not grow with the number of strokes', () => {
    const more = Array.from({ length: 400 }, (_, i) => pencil([380 + (i % 20) * 12, 380 + Math.floor(i / 20) * 9, 386 + (i % 20) * 12, 384 + Math.floor(i / 20) * 9]))
    expect(own(paint(told(kind, [...all[0]!, ...more])).c).length).toBeLessThan(75)
  })
})

describe('a rabbit', () => {
  const head = hand(arc(500, 430, 110, 105)), ears = [hand(arc(450, 230, 34, 100)), hand(arc(550, 230, 34, 100))], face = [hand(arc(460, 410, 9, 9)), hand(arc(540, 410, 9, 9))]
  const read = (marks: Mark[]) => { const { s, o } = paint(told('rabbit', marks)); return readHare(o, o.strokes.map((k) => s.strokes[k]!)) }

  it('has its ears where they were drawn, however long', () => {
    for (const long of [60, 100, 130]) {
      const R = read([head, hand(arc(450, 330 - long, 30, long)), hand(arc(550, 330 - long, 30, long)), ...face])
      expect(R.view).toBe('head'); expect(R.ears).toHaveLength(2)
      for (const e of R.ears) expect(Math.abs(Math.min(e.y0, e.y1) - (330 - long * 2))).toBeLessThan(22)
      expect(Math.abs(R.f.x - 500)).toBeLessThan(10); expect(Math.abs(R.f.ax - 110)).toBeLessThan(12)
    }
  })

  it('of two rings the upper is the head, before there are ears', () => {
    const R = read([hand(arc(500, 330, 80, 78)), hand(arc(500, 530, 125, 120))])
    expect(Math.abs(R.f.y - 330)).toBeLessThan(20)
  })

  it('keeps the hat on, and the crayon of the hat', () => {
    const brim = [420, 332, 580, 332, 580, 312, 545, 312, 545, 250, 455, 250, 455, 312, 420, 312, 420, 332], hat: RGB = [0x20 / 255, 0x50 / 255, 0xd0 / 255]
    const c = paint(told('rabbit', [head, ...ears, ...face, pencil(brim, 0x2050d0)])).c
    expect(own(c).some((f) => near(f.color, hat) < 0.3 && box(f.paths[0]!).w > 120)).toBe(true)
    // and one in plain pencil is no ear either
    const black = paint(told('rabbit', [head, ...ears, ...face, pencil(brim)])).c
    expect(own(black).some((f) => { const b = box(f.paths[0]!); return b.w > 140 && b.h > 60 && b.h < 100 && b.y > 230 && b.y < 270 })).toBe(true)
  })
})

describe('a horse', () => {
  const body = [330, 400, 420, 380, 560, 385, 620, 300, 650, 250, 740, 300, 730, 330, 670, 325, 650, 400, 640, 470, 640, 640, 610, 640, 600, 480, 440, 480, 430, 640, 400, 640, 390, 480, 330, 460, 330, 400], tail = [330, 400, 290, 460, 280, 560]
  const flank = (marks: Mark[]) => { const { s, o } = paint(told('horse', marks)); return flankOf(o, o.strokes.map((k) => s.strokes[k]!)) }

  it('looks where its head is, whichever way it was drawn', () => {
    for (const F of [1, -1]) {
      const R = flank([body, tail].map((p) => pencil(p.map((v, k) => (k % 2 || F > 0 ? v : 1000 - v)))))
      expect(R.F).toBe(F); expect(R.bust).toBe(false); expect(R.legged).toBe(true)
      expect(Math.abs(R.high[1] - 250)).toBeLessThan(20); expect(Math.abs(R.G - 640)).toBeLessThan(20); expect(Math.abs(R.back - 385)).toBeLessThan(25)
    }
  })

  it('may be a head and a neck alone', () => {
    const { s, o, c } = paint(told('horse', doodles.horse![5]!.map((p) => pencil(p))))
    expect(flankOf(o, o.strokes.map((k) => s.strokes[k]!)).bust).toBe(true)
    // the neck goes on to the edge of the picture
    expect(size(c).y + size(c).h).toBeGreaterThan(800)
  })

  it('has the mane and the tail in the crayon they were drawn with', () => {
    const gold: RGB = [0xe8 / 255, 0xc0 / 255, 0x40 / 255], c = paint(told('horse', [pencil(body, 0x7a4a28), pencil([640, 250, 590, 290, 620, 310, 575, 330, 600, 350, 555, 370], 0xe8c040), pencil([330, 400, 290, 460, 300, 470, 270, 540, 290, 560], 0xe8c040)])).c
    const hair = own(c).filter((f) => near(f.color, gold) < 0.12).map((f) => box(f.paths[0]!))
    expect(hair.some((b) => b.x + b.w < 380)).toBe(true); expect(hair.some((b) => b.x > 480)).toBe(true)
  })

  it('carries a rider, and a stick figure on its back is a person', () => {
    const horse = [pencil(body), pencil(tail)], rider = [hand(arc(480, 200, 35, 35)), hand([480, 236, 480, 372]), hand([480, 372, 520, 450]), hand([480, 280, 560, 300])]
    const alone = paint(told('horse', horse)).c, both = paint(told('horse', [...horse, ...rider])).c
    expect(own(both).length).toBeGreaterThan(own(alone).length + 8)
    expect(size(both).y).toBeLessThan(185); expect(size(alone).y).toBeGreaterThan(200)
    // astride: a shoe hangs beside the flank, well above the ground and well below the back, and casts no shadow there
    const more = own(both).slice(own(alone).length).map((f) => round(f.paths.map(box))), low = Math.max(...more.map((b) => b.y + b.h))
    expect(low).toBeGreaterThan(450); expect(low).toBeLessThan(600)
    expect(both.fills.filter((f) => f.mat === Material.shadow).length).toBe(alone.fills.filter((f) => f.mat === Material.shadow).length)
  })
})

describe('while it is being drawn', () => {
  /** the first so many points of a drawing */
  const upTo = (all: number[][], t: number) => { let left = Math.round(all.reduce((n, p) => n + p.length, 0) * t / 2); const out: Mark[] = []; for (const p of all) { const k = Math.min(left, p.length / 2); if (k < 2) break; out.push(pencil(p.slice(0, k * 2))); left -= k } return out }

  it('seldom turns round', () => {
    let turns = 0, all = 0
    for (const kind of ['horse', 'elephant'] as const) for (const d of doodles[kind]!) {
      const way: number[] = []
      for (let k = 2; k <= 16; k++) { const { s, o } = paint(told(kind, upTo(d, k / 16))), l = o.strokes.map((n) => s.strokes[n]!); if (kind === 'horse') way.push(flankOf(o, l).F); else { const T = readTusker(o, l); if (T.view === 'side') way.push(T.F) } }
      turns += way.filter((F, k) => k && F !== way[k - 1]).length; all++
    }
    expect(turns / all).toBeLessThan(1.3)
  })
})

describe('a bear', () => {
  const ring = (x: number, y: number, a: number, b = a) => hand(arc(x, y, a, b))
  const teddy = [ring(500, 250, 110, 95), ring(410, 165, 38), ring(590, 165, 38), ring(500, 460, 125, 130), ring(360, 420, 60, 35), ring(640, 420, 60, 35), ring(410, 610, 60, 45), ring(590, 610, 60, 45), ring(465, 235, 8), ring(535, 235, 8)]
  const read = (marks: Mark[]) => { const { s, o } = paint(told('bear', marks)); return readBear(o, o.strokes.map((k) => s.strokes[k]!)) }

  it('sits as the teddy was drawn: head, ears, belly, paws', () => {
    const B = read(teddy)
    expect(B.view).toBe('front'); expect(Math.hypot(B.f.x - 500, B.f.y - 250)).toBeLessThan(25)
    for (const [k, x] of [[0, 410], [1, 590]] as const) expect(Math.hypot(B.ears[k]![0] - x, B.ears[k]![1] - 165)).toBeLessThan(30)
  })

  it('may be a head alone, and walks when it was drawn from the side', () => {
    expect(read(teddy.slice(0, 3).concat(teddy.slice(8))).view).toBe('head')
    expect(read(doodles.bear![3]!.map((p) => pencil(p))).view).toBe('side')
  })

  it('keeps what it wears in the crayon it was drawn with', () => {
    const red: RGB = [0xd0 / 255, 0x40 / 255, 0x40 / 255], c = paint(told('bear', [...teddy, pencil([500, 500, 460, 450, 480, 430, 500, 450, 520, 430, 540, 450, 500, 500], 0xd04040)])).c
    expect(own(c).some((f) => { const b = box(f.paths[0]!); return near(f.color, red) < 0.2 && Math.abs(b.x + b.w / 2 - 500) < 12 && Math.abs(b.y + b.h / 2 - 465) < 15 })).toBe(true)
  })
})

describe('an elephant', () => {
  const body = [350, 400, 420, 330, 560, 320, 620, 360, 630, 300, 690, 260, 750, 290, 770, 350, 790, 450, 800, 540, 775, 545, 760, 460, 730, 390, 700, 420, 660, 430, 650, 620, 590, 620, 585, 490, 450, 490, 445, 620, 385, 620, 375, 480, 350, 400]
  const read = (marks: Mark[]) => { const { s, o } = paint(told('elephant', marks)); return readTusker(o, o.strokes.map((k) => s.strokes[k]!)) }

  it('looks where its trunk is, whichever way it was drawn', () => {
    for (const F of [1, -1]) {
      const T = read([body, [350, 400, 320, 470]].map((p) => pencil(p.map((v, k) => (k % 2 || F > 0 ? v : 1000 - v)))).concat(hand(arc(F > 0 ? 650 : 350, 350, 45, 65)))), tip = T.nose[T.nose.length - 1]!
      expect(T.view).toBe('side'); expect(T.F).toBe(F); expect(Math.hypot(tip[0] - (F > 0 ? 787 : 213), tip[1] - 540)).toBeLessThan(45)
    }
  })

  it('looks at you when there is an ear on either side of the trunk', () => {
    const T = read([hand(arc(330, 330, 120, 130)), hand(arc(670, 330, 120, 130)), hand(arc(500, 330, 85, 95)), hand([480, 420, 485, 620, 515, 620, 520, 420])])
    expect(T.view).toBe('front'); expect(T.ears).toHaveLength(2); expect(Math.abs(T.nose[T.nose.length - 1]![1] - 620)).toBeLessThan(25)
  })

  it('is the same whatever was painted before it', () => {
    const one = told('elephant', doodles.elephant![2]!.map((p) => pencil(p))), two = told('elephant', doodles.elephant![1]!.map((p) => pencil(p))), first = JSON.stringify(own(paint(one).c))
    paint(two); expect(JSON.stringify(own(paint(one).c))).toBe(first)
  })
})

describe('a duck', () => {
  const drawn = (m = false, c = 0x111111) => { const f = (p: number[]) => (m ? p.map((v, i) => (i % 2 ? v : 1000 - v)) : p); return [pencil(f([400, 300, 380, 350, 330, 365, 280, 350, 262, 300, 280, 250, 330, 235, 380, 250, 400, 300]), c), pencil(f([262, 300, 190, 320, 265, 335]), c), pencil(f([370, 355, 385, 430, 330, 480, 360, 560, 480, 600, 640, 570, 740, 430, 620, 470, 480, 450, 400, 360]), c)] }
  const read = (marks: Mark[]) => { const { s, o } = paint(told('duck', marks)); return readDuck(o, o.strokes.map((k) => s.strokes[k]!)) }

  it('looks where its bill is, whichever way it was drawn', () => {
    expect(read(drawn()).F).toBe(-1); expect(read(drawn(true)).F).toBe(1)
  })

  it('swims without legs and stands on the ones that were drawn', () => {
    const legs = [pencil([450, 590, 450, 700, 420, 705]), pencil([540, 590, 545, 700, 515, 705])]
    expect(read(drawn()).afloat).toBe(true); expect(read([...drawn(), ...legs]).afloat).toBe(false)
    expect(paint(told('duck', drawn())).c.fills.some((f) => f.mat === Material.water)).toBe(true); expect(paint(told('duck', [...drawn(), ...legs])).c.fills.some((f) => f.mat === Material.water)).toBe(false)
  })

  it('has a bill in the crayon of the bill', () => {
    const yellow = 0xe8c040, orange = 0xe04010, marks = drawn(false, yellow); marks[1] = pencil([262, 300, 190, 320, 265, 335], orange)
    expect(read(marks).F).toBe(-1); expect(own(paint(told('duck', marks)).c).some((f) => f.color[0] > 0.8 && f.color[1] < 0.4 && f.color[2] < 0.25)).toBe(true)
  })
})

describe('a snail', () => {
  const coil = (cx: number, cy: number, r: number) => Array.from({ length: 90 }, (_, k) => { const a = 1.2 + k * 0.2, q = r * (1 - k / 98); return [cx + q * Math.cos(a), cy + q * Math.sin(a)] }).flat(), foot = [230, 600, 300, 575, 560, 575, 640, 500, 655, 420, 700, 400, 740, 430, 730, 500, 690, 600, 230, 600], horns = [[680, 402, 660, 320], [715, 405, 740, 325]], flip = (p: number[]) => p.map((v, i) => (i % 2 ? v : 1000 - v))
  const read = (marks: Mark[]) => { const { s, o } = paint(told('snail', marks)); return readSnail(o, o.strokes.map((k) => s.strokes[k]!)) }

  it('carries its shell where it was drawn, and its head on the side of the horns', () => {
    const marks = [coil(430, 420, 150), foot, ...horns], Q = read(marks.map((p) => pencil(p))), M = read(marks.map((p) => pencil(flip(p))))
    expect(Q.F).toBe(1); expect(M.F).toBe(-1); expect(Math.hypot(Q.x - 430, Q.y - 420)).toBeLessThan(45); expect(Q.horns.length).toBe(2)
  })

  it('has a house and a body in two crayons', () => {
    const c = paint(told('snail', [pencil(coil(430, 420, 150), 0xd03030), pencil(foot, 0x30a040), ...horns.map((p) => pencil(p, 0x30a040))])).c, f = own(c)
    expect(f.some((z) => z.color[0] > 0.6 && z.color[1] < 0.45)).toBe(true); expect(f.some((z) => z.color[1] > z.color[0] + 0.15)).toBe(true)
  })
})

describe('a cow', () => {
  const square = (x: number, y: number, w: number, h: number) => [x, y, x + w, y, x + w, y + h, x, y + h, x, y], legs = [330, 390, 570, 630].map((x) => [x, 520, x, 660])
  const ring = (x: number, y: number, rx: number, ry: number) => { const p: number[] = []; for (let k = 0; k <= 24; k++) p.push(x + rx * Math.cos((k / 12) * Math.PI), y + ry * Math.sin((k / 12) * Math.PI)); return p }
  // a box on four sticks with a face that looks at us: most people draw it like this
  const drawn = [square(300, 330, 360, 190), ...legs, [300, 350, 250, 420, 255, 500], ring(700, 320, 60, 75), [665, 262, 640, 200, 660, 170], [735, 262, 760, 200, 740, 170], ring(680, 305, 7, 7), ring(722, 305, 7, 7)]
  const read = (marks: Mark[]) => { const { s, o } = paint(told('cow', marks)); return readCow(o, o.strokes.map((n) => s.strokes[n]!)) }

  it('is seen from the side while its face looks at you, whichever way it was drawn', () => {
    for (const flip of [false, true]) { const K = read(drawn.map((p) => pencil(flip ? p.map((v, i) => (i % 2 ? v : 1000 - v)) : p))); expect(K.F).toBe(flip ? -1 : 1); expect(K.view).toBe('side'); expect(K.f).not.toBeNull(); expect(Math.abs(K.f!.x - (flip ? 300 : 700))).toBeLessThan(20); expect(K.horns.length).toBe(2) }
  })
  it('may be a head alone', () => {
    const K = read([ring(500, 420, 130, 180), [420, 280, 360, 200, 390, 130], [580, 280, 640, 200, 610, 130], ring(450, 370, 14, 16), ring(550, 370, 14, 16), ring(500, 530, 95, 55)].map((p) => pencil(p)))
    expect(K.view).toBe('face'); expect(K.snout).not.toBeNull()
  })
  it('has its patches where they were drawn, in their own crayon', () => {
    const red = 0xc03020, spot = ring(400, 400, 45, 35), { c } = paint(told('cow', [...drawn.map((p) => pencil(p)), pencil(spot, red)])), f = own(c).filter((q) => near(q.color, [0.75, 0.19, 0.13]) < 0.15).map((q) => round(q.paths.map(box)))
    expect(f.some((b) => Math.abs(b.x + b.w / 2 - 400) < 25 && Math.abs(b.y + b.h / 2 - 400) < 30)).toBe(true)
  })
})

describe('a dog or cat with legs', () => {
  const read = (kind: 'dog' | 'cat', p: number[][]) => { const { s, o } = paint(told(kind, p.map((q) => pencil(q)))); return { B: readBeast({ scene: s } as unknown as Easel, o, kind), under: standsOn(o.strokes.map((n) => s.strokes[n]!), o.box) } }
  it('is never painted as a head, though it has no face', () => {
    const whole = [250, 300, 330, 250, 400, 300, 700, 300, 720, 360, 720, 640, 680, 640, 675, 500, 430, 500, 425, 640, 385, 640, 380, 460, 330, 400, 250, 370, 250, 300]
    for (const kind of ['dog', 'cat'] as const) { const { B, under } = read(kind, [whole]); expect(under.feet).toBe(2); expect(B.whole).not.toBeNull(); expect(B.steps).toBe(2) }
  })
  it('but a face with ears is a head', () => {
    const eye = (x: number) => [x - 9, 380, x, 371, x + 9, 380, x, 389, x - 9, 380], face: number[] = []; for (let k = 0; k <= 24; k++) face.push(500 + 150 * Math.cos((k / 12) * Math.PI), 400 + 150 * Math.sin((k / 12) * Math.PI))
    const { B } = read('dog', [face, eye(450), eye(550), [380, 300, 330, 330, 320, 470, 365, 460], [620, 300, 670, 330, 680, 470, 635, 460]]); expect(B.whole).toBeNull()
  })
})

describe('a face that looks at you, on an animal seen from the side', () => {
  const ring = (x: number, y: number, rx: number, ry = rx) => { const p: number[] = []; for (let k = 0; k <= 24; k++) p.push(x + rx * Math.cos((k / 12) * Math.PI), y + ry * Math.sin((k / 12) * Math.PI)); return p }
  // a long body on four sticks, a round head at its end
  const beast = [[260, 380, 620, 380, 620, 530, 260, 530, 260, 380], ...[290, 350, 540, 600].map((x) => [x, 530, x, 660]), ring(690, 330, 80)], two = [ring(662, 312, 8), ring(720, 312, 8)], one = [ring(715, 312, 8)], smile = [650, 355, 668, 378, 692, 386, 716, 378, 734, 355]
  const made = (kind: Kind, lines: number[][]) => paint(told(kind, lines.map((p) => pencil(p)))).c
  /** the middles of the painted eyes, from left to right: only an eye is as black as a pupil */
  const eyes = (c: Composition) => own(c).filter((f) => near(f.color, [0.05, 0.05, 0.05]) < 0.01).map((f) => box(f.paths[0]!)).map((b) => [b.x + b.w / 2, b.y + b.h / 2]).sort((a, b) => a[0]! - b[0]!)

  it.each(['bear', 'horse', 'elephant', 'rabbit'] as const)('is kept by the %s; from the side it has one eye', (kind) => {
    const kept = eyes(made(kind, [...beast, ...two])); expect(kept).toHaveLength(2)
    expect(kept[0]![0]).toBeLessThan(690); expect(kept[1]![0]).toBeGreaterThan(690); for (const q of kept) expect(Math.abs(q[1]! - 312)).toBeLessThan(75)
    expect(eyes(made(kind, [...beast, ...one]))).toHaveLength(1)
  })

  it('a bear smiles when a smile was drawn, and not of its own accord', () => {
    const lips = (c: Composition) => c.lines.filter((l) => l.object === 0 && l.role === 'detail').map((l) => l.pts).filter((p) => { const b = box(p); return b.x > 640 && b.x + b.w < 740 && b.y > 330 && b.w > 8 }), lift = (c: Composition) => Math.max(...lips(c).map((p) => box(p).y + box(p).h - Math.min(p[1]!, p[p.length - 1]!)))
    expect(lift(made('bear', [...beast, ...two, smile]))).toBeGreaterThan(lift(made('bear', [...beast, ...two])) + 2)
  })
  it('a rabbit has teeth only when they were drawn', () => {
    const white = (c: Composition) => own(c).filter((f) => { const b = box(f.paths[0]!); return near(f.color, [0.95, 0.93, 0.9]) < 0.12 && b.y > 335 && b.x > 640 && b.x + b.w < 740 && b.w > 3 }).length, teeth = [[680, 372, 680, 396, 690, 396, 690, 372, 680, 372], [692, 372, 692, 396, 702, 396, 702, 372, 692, 372]]
    expect(white(made('rabbit', [...beast, ...two]))).toBe(0); expect(white(made('rabbit', [...beast, ...two, ...teeth]))).toBe(2)
  })
  it('a horse lets its tail hang, or flies it as it was drawn', () => {
    const top = (c: Composition) => Math.min(...own(c).map((f) => box(f.paths[0]!)).filter((b) => b.x + b.w < 330 && b.h > 20).map((b) => b.y))
    expect(top(made('horse', [...beast, [262, 385, 215, 330, 170, 270]]))).toBeLessThan(330); expect(top(made('horse', beast))).toBeGreaterThan(350)
  })
  it('an elephant holds its trunk up as it was drawn, else it hangs', () => {
    const tip = (c: Composition) => Math.min(...own(c).flatMap((f) => f.paths).flatMap((p) => { const l: number[] = []; for (let k = 0; k < p.length; k += 2) if (p[k]! > 870) l.push(p[k + 1]!); return l }), 999)
    const trunk = [700, 370, 760, 400, 830, 380, 880, 320, 900, 240, 880, 232, 855, 300, 815, 350, 760, 365, 705, 345]
    expect(tip(made('elephant', [...beast, ...two, trunk]))).toBeLessThan(275); expect(tip(made('elephant', [...beast, ...two]))).toBeGreaterThan(300)
  })
})

describe('a bill', () => {
  it('stands open when it was drawn open, and is closed otherwise', () => {
    const read = (bill: number[][]) => { const { s, o } = paint(told('duck', [[400, 300, 380, 350, 330, 365, 280, 350, 262, 300, 280, 250, 330, 235, 380, 250, 400, 300], ...bill, [370, 355, 385, 430, 330, 480, 360, 560, 480, 600, 640, 570, 740, 430, 620, 470, 480, 450, 400, 360]].map((p) => pencil(p)))); return readDuck(o, o.strokes.map((k) => s.strokes[k]!)).gape }
    expect(read([[262, 300, 190, 320, 265, 335]])).toBe(0); expect(read([[264, 290, 165, 262], [266, 318, 170, 352]])).toBeGreaterThan(0.2)
  })
})

describe('a bird close by', () => {
  const head = [281, 174, 279, 269, 324, 304, 371, 316, 418, 316, 426, 304, 426, 207, 411, 179, 369, 160, 333, 160, 281, 174], bill = [277, 210, 199, 250, 255, 252, 284, 262], loop = (x: number, y: number) => [x, y, x + 2, y + 70, x + 24, y + 82, x + 66, y + 46, x + 68, y - 8]
  const body = (x: number) => [411, 330, 629, 330, 693 + x, 347, 790 + x, 387, 801 + x, 413, 797 + x, 465, 740 + x, 496, 700, 505, 478, 503, 317, 470, 305, 399, 326, 344, 411, 330], wires = (c: Composition) => c.lines.filter((l) => l.object === 0 && c.fills.length > 0 && l.role !== 'detail')
  it('keeps a tail that nobody drew within the picture', () => {
    for (const x of [0, 60, 120]) { const c = paint(told('bird', [head, body(x), bill, [388, 500, 388, 668], [584, 500, 584, 652]].map((p) => pencil(p)))).c, b = size(c); expect(b.x + b.w).toBeLessThan(980); expect(b.x + b.w).toBeGreaterThan(810 + x) }
  })
  it('stands on the feet that were drawn, and a line before its face is no wing', () => {
    const feet = [loop(420, 500), loop(590, 500)], { s, c } = paint(told('bird', [head, body(0), ...feet, [199, 235, 284, 235], [195, 262, 285, 290]].map((p) => pencil(p)), { 2: 'leg', 3: 'leg', 4: 'wing', 5: 'wing' }))
    // none of these lines is left over as a wire
    for (const k of [2, 3, 4, 5]) { const b = s.strokes[k]!.box; expect(wires(c).some((l) => { const q = box(l.pts); return Math.abs(q.x - b.x) + Math.abs(q.y - b.y) + Math.abs(q.w - b.w) + Math.abs(q.h - b.h) < 12 })).toBe(false) }
    for (const x of [454, 624]) expect(own(c).some((f) => f.paths.map(box).some((q) => Math.abs(q.x + q.w / 2 - x) < 34 && Math.abs(q.y + q.h - 582) < 16 && q.h < 40))).toBe(true)
  })
})
