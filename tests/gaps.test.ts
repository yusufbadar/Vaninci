import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { analyze } from '../src/engine/scene/analyze.ts'
import type { Mark } from '../src/engine/types.ts'

/** Real doodles whose outlines are drawn in several strokes that do not quite meet. */
const GAPS = JSON.parse(readFileSync(new URL('./fixtures/gaps.json', import.meta.url), 'utf8')) as Record<string, number[][]>
const line = (xy: number[], c = 0x1d1d1f, s = 5): Mark => ({ t: 'pencil', c, s, o: 1, p: xy.flatMap((v, i) => (i % 2 ? [v, 0.5] : [v])) })
const arc = (cx: number, cy: number, r: number, from: number, to: number) => Array.from({ length: 24 }, (_, i) => from + ((to - from) * i) / 23).flatMap((a) => [cx + r * Math.cos(a), cy + r * Math.sin(a)])
const read = (marks: Mark[]) => analyze({ v: 1, marks })

describe('an outline in several strokes', () => {
  it('a cloud in seven bows with rain under it', () => {
    const { objects } = read(GAPS.rain!.map((p) => line(p)))
    expect(objects.map((o) => o.kind)).toEqual(['rain'])
    expect(objects[0]!.strokes.length).toBe(GAPS.rain!.length)
  })

  it('a loaf in four strokes is one body and no water', () => {
    const { objects } = read(GAPS.hotdog!.map((p) => line(p)))
    expect(objects.map((o) => o.kind)).toEqual(['form'])
    expect(objects[0]!.outline).not.toBeNull()
  })

  it('a ring in two halves, the gaps as wide as a finger', () => {
    const { objects } = read([line(arc(500, 400, 150, 0.12, Math.PI - 0.12)), line(arc(500, 400, 150, Math.PI + 0.12, 2 * Math.PI - 0.12))])
    expect(objects.length).toBe(1)
    expect(objects[0]!.outline).not.toBeNull()
  })

  it('two lines side by side stay two lines', () => {
    const { objects } = read([line([300, 200, 310, 400, 300, 600]), line([700, 200, 690, 400, 700, 600])])
    expect(objects.every((o) => !o.outline)).toBe(true)
  })

  it('changes nothing about the lines the visitor drew', () => {
    const marks = GAPS.rain!.map((p) => line(p)), was = JSON.stringify(marks)
    read(marks)
    expect(JSON.stringify(marks)).toBe(was)
  })
})

describe('a small coloured part', () => {
  const RED = 0xd4351f, box = [300, 300, 300, 600, 700, 600, 700, 300, 300, 300], roof = [280, 300, 500, 130, 720, 300, 280, 300], door = [470, 600, 470, 480, 540, 480, 540, 600]
  const house = (roofed: number, doored: number) => read([line(box), line(roof, roofed), line(door, doored)]).objects.find((o) => o.kind === 'house')

  it('a red door does not paint the house', () => {
    expect(house(0x1d1d1f, RED)?.tint).toBeNull()
  })

  it('a house drawn in red is a red house', () => {
    const o = read([line(box, RED), line(roof, RED), line(door, RED)]).objects.find((q) => q.kind === 'house')
    expect(o?.tint?.[0]).toBeGreaterThan(0.6)
  })
})

describe('what is told by its parts alone', () => {
  it('a fish of two lines that cross where its tail begins', () => {
    const { objects } = read(GAPS.fish!.map((p) => line(p)))
    expect(objects.map((o) => o.kind)).toEqual(['fish'])
    expect(objects[0]!.parts.eye).toBeDefined()
  })

  it('three balls and two arms, the smallest ball in the air', () => {
    const { objects } = read(GAPS.snowman!.map((p) => line(p)))
    expect(objects.map((o) => o.kind)).toEqual(['snowman'])
  })

  const kinds = (name: string) => read(GAPS[name]!.map((p) => line(p))).objects.map((o) => o.kind as string)
  it('reeds beside a duck are no candle, a toaster no rainbow', () => {
    expect(kinds('reeds')).not.toContain('candle')
    expect(kinds('toaster')).not.toContain('rainbow')
  })

  it('a church is a house, although its porch was drawn in between', () => {
    const { objects } = read(GAPS.church!.map((p) => line(p)))
    expect(objects.find((o) => o.kind === 'house')?.strokes).toEqual(expect.arrayContaining([0, 1, 4, 5, 6]))
  })

  it('the stripes of a bee and its feelers are no wing, an engine and its cab no car', () => {
    expect(read(GAPS.bee!.map((p) => line(p))).objects.filter((o) => o.kind === 'form')).toHaveLength(1)
    const { objects } = read(GAPS.train!.map((p) => line(p)))
    expect(objects.filter((o) => o.kind === 'car')).toHaveLength(1)
    // the cab is a body of its own
    expect(objects.some((o) => o.kind === 'form' && o.strokes.length === 1 && o.strokes[0] === 1)).toBe(true)
  })
})
