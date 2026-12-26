/**
 * People and animals: how much of a crowded drawing they take in. Whoever opens the wall waits for the painter, so
 * nothing here may grow with the number of strokes; and what is more than an animal or a person can use stays as drawn.
 */
import { describe, expect, it } from 'vitest'
import { compose, Easel } from '../src/engine/compose.ts'
import { feetOf, joinable, readBeast, stanceOf } from '../src/engine/objects/animals.ts'
import { at, breadths, into, lifelike, readFigure, readHead } from '../src/engine/objects/beings.ts'
import { analyze } from '../src/engine/scene/analyze.ts'
import type { Look } from '../src/engine/style.ts'
import type { CleanStroke, Mark } from '../src/engine/types.ts'
import { arc, hand, type Doodle } from './fixtures/doodles.ts'

const look: Look = { role: () => [0.6, 0.5, 0.4], tint: (c) => c, contour: () => [0.1, 0.1, 0.1] }
const read = (kind: 'dog' | 'figure', marks: Mark[], outline: number, roles: Record<number, string> = {}) => {
  const d: Doodle = { v: 1, mood: 'landscape', marks, hints: [{ kind, marks: marks.map((_, i) => i), outline, roles }] }, scene = analyze(d)
  return { scene, o: scene.objects[0]!, picture: compose(scene, look) }
}
const byRole = (strokes: CleanStroke[]) => { const by = new Map<string, CleanStroke[]>(); for (const s of strokes) if (s.role) by.set(s.role, [...(by.get(s.role) ?? []), s]); return by }

describe('a crowded drawing', () => {
  it('a cat tries to join lines only, and no more than the 24 longest', () => {
    const line = (i: number) => hand([200, 150 + i * 14, 420 + i * 12, 150 + i * 14], { shake: 0 }), band = (i: number) => hand([200, 200 + i * 60, 800, 200 + i * 60], { t: 'brush', s: 80 })
    const { strokes } = analyze({ v: 1, marks: [...Array.from({ length: 30 }, (_, i) => line(i)), band(0), band(1), band(2)] }), lines = strokes.slice(0, 30)
    const tried = joinable(strokes, { w: 600, h: 500 })
    expect(tried).toHaveLength(24)
    expect(tried.every((s) => s.thin)).toBe(true)
    expect(tried).toEqual(lines.slice(6))
    // a head drawn in two lines, the way people do it, is tried as it always was
    expect(joinable(lines.slice(0, 2), { w: 240, h: 200 })).toEqual(lines.slice(0, 2))
  })

  it('a zigzag under a dog is six legs, not one for every corner', () => {
    const zigzag = (corners: number) => hand(Array.from({ length: corners * 2 + 1 }, (_, i) => [330 + (i * 330) / (corners * 2), i % 2 ? 640 : 500]).flat(), { shake: 0 })
    const { strokes } = analyze({ v: 1, marks: [zigzag(2), zigzag(20)] })
    expect(feetOf(strokes[0]!, 6)).toHaveLength(2)
    const feet = feetOf(strokes[1]!, 6)
    expect(feet).toHaveLength(6)
    // from one end to the other
    expect(feet[5]![0] - feet[0]![0]).toBeGreaterThan(280)

    // the same body and head both times: the coat goes by where the first line begins
    const rest = [hand(arc(500, 440, 190, 90)), hand(arc(730, 330, 70, 66))], dog = (corners: number) => read('dog', [...rest, zigzag(corners)], 0, { 2: 'leg' }).picture.fills.filter((f) => f.object === 0).length
    expect(dog(20)).toBeLessThan(dog(6) + 4)
  })

  it('a stick figure has eight arms and eight legs at most, and the other strokes stay as they were drawn', () => {
    const person = (n: number) => {
      const spread = (i: number) => (n > 2 ? (i / (n - 1)) * 2 - 1 : i * 2 - 1)
      const arms = Array.from({ length: n }, (_, i) => hand([500, 340 + i * 3, 500 + 150 * (i % 2 ? 1 : -1), 300 + i * 9])), legs = Array.from({ length: n }, (_, i) => hand([500, 520, 500 + 130 * spread(i), 700]))
      const marks = [hand(arc(500, 230, 52, 56)), hand([500, 288, 500, 520]), ...arms, ...legs], roles = Object.fromEntries(marks.map((_, i) => [i, i ? (i < 2 ? 'body' : i < 2 + n ? 'arm' : 'leg') : 'head']))
      const { scene, o, picture } = read('figure', marks, 0, roles), limbs = scene.strokes.slice(2)
      return { ...readFigure(o, scene.strokes, byRole(scene.strokes)), asDrawn: limbs.filter((s) => picture.lines.some((l) => l.pts === s.pts)).length }
    }
    const usual = person(2), crowd = person(20)
    expect([usual.arms.length, usual.legs.length, usual.asDrawn]).toEqual([2, 2, 0])
    expect([crowd.arms.length, crowd.legs.length, crowd.asDrawn]).toEqual([8, 8, 24])
  })
})

describe('an animal from the side', () => {
  /** Where and how the painter will put the dog that somebody drew. */
  const stance = (marks: Mark[], roles: Record<number, string> = {}) => { const { scene, o } = read('dog', marks, 0, roles); return stanceOf(o.box, readBeast(new Easel(scene, look), o, 'dog'), false, o.strokes.map((i) => scene.strokes[i]!)) }
  /** Head, body and legs, in units of how deep the chest is. */
  const sound = (z: ReturnType<typeof stance>) => {
    const head = (z.R * 2) / (z.L * z.D)
    expect(head).toBeGreaterThan(0.2); expect(head).toBeLessThan(0.5)
    expect(z.L).toBeGreaterThan(1.9); expect(z.L).toBeLessThan(3.4)
    expect(z.H).toBeGreaterThan(1.4); expect(z.H).toBeLessThan(2.1)
  }

  it('one outline is enough: it looks where the head is, and has the measure of a dog', () => {
    const outline = [210, 320, 270, 385, 590, 372, 640, 285, 700, 262, 785, 305, 778, 345, 700, 362, 672, 440, 660, 620, 622, 620, 610, 476, 385, 470, 372, 620, 332, 618, 318, 455, 262, 420, 210, 320]
    for (const F of [1, -1]) {
      const z = stance([hand(outline.map((v, k) => (k % 2 || F > 0 ? v : 1000 - v)))])
      expect([z.F, z.pose]).toEqual([F, 'stands'])
      sound(z)
      // it stands where it was drawn
      expect(Math.abs(z.G - 620)).toBeLessThan(12); expect(Math.abs(z.x - (F > 0 ? 490 : 510))).toBeLessThan(70)
    }
  })

  it('a sausage with a tiny head on a long neck is still a dog, a long low one a dachshund', () => {
    const dog = (w: number, h: number, leg: number) => stance([hand(arc(480, 420, w / 2, h / 2)), hand(arc(520 + w / 2, 230, 26, 24)), ...[-0.4, -0.3, 0.3, 0.4].map((k) => hand([480 + k * w, 420 + h * 0.4, 480 + k * w, 420 + h / 2 + leg]))], { 0: 'body', 1: 'head', 2: 'leg', 3: 'leg', 4: 'leg', 5: 'leg' })
    const tall = dog(260, 120, 130), long = dog(480, 90, 60)
    sound(tall); sound(long)
    expect(long.low).toBeGreaterThan(tall.low + 0.4)
  })
})

describe('a family', () => {
  it('a child is not a small adult: four to five heads tall, its parents six to seven and a half', () => {
    const person = (x: number, top: number, h: number) => [hand(arc(x, top + h * 0.12, h * 0.11, h * 0.12)), hand([x, top + h * 0.24, x, top + h * 0.62]), hand([x, top + h * 0.62, x - h * 0.13, top + h]), hand([x, top + h * 0.62, x + h * 0.13, top + h]), hand([x - h * 0.2, top + h * 0.4, x + h * 0.2, top + h * 0.4])]
    const marks = [...person(330, 250, 430), ...person(560, 270, 410), ...person(740, 440, 240)], roles = { 0: 'head', 1: 'body', 2: 'leg', 3: 'leg', 4: 'arm' }
    const d: Doodle = { v: 1, mood: 'landscape', marks, hints: [0, 1, 2].map((k) => ({ kind: 'figure' as const, marks: [0, 1, 2, 3, 4].map((i) => k * 5 + i), outline: k * 5, roles: Object.fromEntries(Object.entries(roles).map(([i, r]) => [k * 5 + Number(i), r])) })) }
    const scene = analyze(d, { imagination: 1 }); compose(scene, { ...look })
    const heads = scene.objects.map((o) => o.box.h / (o.parts.skull![3]! * 2))
    expect(heads).toHaveLength(3)
    for (const n of heads.slice(0, 2)) { expect(n).toBeGreaterThan(6); expect(n).toBeLessThan(7.5) }
    expect(heads[2]).toBeGreaterThan(3.8); expect(heads[2]).toBeLessThan(5)
  })
})

describe('a face', () => {
  /** What becomes of a drawn face: the head as read, and the head as painted. */
  const face = (marks: Mark[], roles: Record<number, string>, imagination: number) => {
    const d: Doodle = { v: 1, mood: 'portrait', marks, hints: [{ kind: 'face', marks: marks.map((_, i) => i), outline: 0, roles }] }, scene = analyze(d, { imagination }), o = scene.objects[0]!
    const drawn = readHead(new Easel(scene, look), o.strokes.map((i) => scene.strokes[i]!), o.parts, o.outline, imagination), made = lifelike(drawn, imagination)
    return { drawn, made, wide: breadths(made, imagination) }
  }
  const dots = (gap: number, y = 330) => [500 - gap, 500 + gap].map((x) => hand([x, y, x + 1, y + 1], { shake: 0 }))
  const roles = { 0: 'outline', 1: 'eye', 2: 'eye', 3: 'mouth' }, ball = hand(arc(500, 400, 200, 200), { shake: 1 }), smile = hand([430, 480, 465, 505, 500, 514, 535, 505, 570, 480], { shake: 0 })

  it('two dots become eyes a fifth of the head wide, with room for a third between them', () => {
    for (const gap of [40, 70, 100]) {
      const { made, wide } = face([ball, ...dots(gap), smile], roles, 0.8), [a, b] = made.eyes, apart = Math.hypot(b!.x - a!.x, b!.y - a!.y)
      for (const w of wide) { expect(w / made.f.ax).toBeGreaterThan(0.15); expect(w / made.f.ax).toBeLessThan(0.25); expect(apart).toBeGreaterThanOrEqual(w * 4 - 0.01) }
    }
    expect(face([ball, ...dots(70), smile], roles, 0).wide[0]).toBeLessThan(face([ball, ...dots(70), smile], roles, 0.8).wide[0]!)
  })

  it('a gaping crescent becomes a warm smile, and stays as wide as it was drawn when nothing may be invented', () => {
    const crescent = hand([340, 440, 420, 500, 500, 520, 580, 500, 660, 440, 610, 540, 500, 580, 390, 540, 340, 440], { shake: 0 }), height = (h: ReturnType<typeof face>['made']) => (h.lips.open * h.lips.f.ax) / (h.f.ay * 2)
    const { drawn, made } = face([ball, ...dots(70), crescent], roles, 0.8), plain = face([ball, ...dots(70), crescent], roles, 0)
    expect(drawn.lips.f.ax / drawn.f.ax).toBeGreaterThan(0.7)
    expect(made.lips.f.ax / made.f.ax).toBeLessThanOrEqual(0.5)
    expect(height(made)).toBeLessThanOrEqual(0.1)
    expect(made.lips.smile).toBeGreaterThan(0.1)
    expect(plain.made).toBe(plain.drawn)
  })

  it('a ball gets a chin and its eyes at half height, a square head keeps its jaw', () => {
    const square = hand([300, 200, 700, 200, 700, 600, 300, 600, 300, 200], { shake: 1 }), jaw = (h: ReturnType<typeof face>['made']) => h.r[Math.round((h.r.length * 135) / 360)]!
    const round = face([ball, ...dots(70, 280), smile], roles, 0.9), box = face([square, ...dots(70, 280), smile], roles, 0.9)
    expect(round.made.f.ax / round.made.f.ay).toBeLessThan(round.drawn.f.ax / round.drawn.f.ay - 0.05)
    expect(jaw(round.made)).toBeLessThan(jaw(round.drawn) - 0.03)
    expect(jaw(box.made)).toBeGreaterThan(jaw(round.made) + 0.08)
    const eye = into(round.made.f, round.made.eyes[0]!.x, round.made.eyes[0]!.y)[1]
    expect(Math.abs(eye)).toBeLessThan(0.3)
    // it stays where it was drawn
    expect(Math.hypot(...at(round.made.f, 0, 0).map((v, i) => v - at(round.drawn.f, 0, 0)[i]!) as [number, number])).toBeLessThan(1)
  })
})
