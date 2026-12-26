import { describe, expect, it } from 'vitest'
import { floods } from '../src/engine/flood.ts'
import { markPath, mirrored } from '../src/engine/shapes.ts'
import type { Mark, Path, Tool } from '../src/engine/types.ts'

const mark = (pts: number[], t: Tool = 'pencil', c = 0x111111, s = 5): Mark => ({ t, c, s, o: 1, p: pts.flatMap((v, i) => (i % 2 ? [v, 0.5] : [v])) })
const fill = (x: number, y: number, c = 0xff0000) => mark([x, y], 'fill', c)
const area = (p: Path) => { let a = 0; for (let i = 0, n = p.length / 2; i < n; i++) { const j = (i + 1) % n; a += p[i * 2]! * p[j * 2 + 1]! - p[j * 2]! * p[i * 2 + 1]! } return a / 2 }
const inside = (paths: Path[], x: number, y: number) => {
  let w = 0
  for (const p of paths) for (let i = 0, n = p.length / 2; i < n; i++) {
    const j = (i + 1) % n, ay = p[i * 2 + 1]!, by = p[j * 2 + 1]!, side = (p[j * 2]! - p[i * 2]!) * (y - ay) - (x - p[i * 2]!) * (by - ay)
    if (ay <= y && by > y && side > 0) w++
    else if (ay > y && by <= y && side < 0) w--
  }
  return w !== 0
}
const box = (x: number, y: number, w: number, h: number) => mark([x, y, x + w, y, x + w, y + h, x, y + h, x, y])

describe('bucket fill', () => {
  it('fills a closed shape and nothing else', () => {
    const f = floods([box(300, 200, 200, 200), fill(400, 300)]).get(1)!
    expect(f.paths).toHaveLength(1)
    expect(inside(f.paths, 400, 300)).toBe(true)
    expect(inside(f.paths, 310, 210)).toBe(true)
    expect(inside(f.paths, 290, 300)).toBe(false)
    expect(Math.abs(area(f.paths[0]!))).toBeGreaterThan(195 * 195)
    expect(Math.abs(area(f.paths[0]!))).toBeLessThan(206 * 206)
  })

  it('does not leak through the small gap an unsteady hand leaves', () => {
    const gap = mark([300, 200, 500, 200, 500, 400, 300, 400, 300, 224])
    const f = floods([gap, fill(400, 300)]).get(1)!
    expect(f.area).toBeLessThan(0.07)
    expect(inside(f.paths, 400, 300)).toBe(true)
    expect(inside(f.paths, 100, 100)).toBe(false)
  })

  it('treats a wide opening as open', () => {
    const f = floods([mark([300, 200, 300, 400, 500, 400, 500, 200]), fill(400, 300)]).get(1)!
    expect(inside(f.paths, 100, 100)).toBe(true)
  })

  it('stops at a ground line that does not quite reach the edges of the paper', () => {
    const f = floods([mark([14, 560, 500, 550, 984, 562]), fill(500, 700)]).get(1)!
    expect(inside(f.paths, 500, 700)).toBe(true)
    expect(inside(f.paths, 500, 200)).toBe(false)
    expect(f.area).toBeGreaterThan(0.26)
    expect(f.area).toBeLessThan(0.34)
  })

  it('goes round the things standing in the way and leaves them as holes', () => {
    const f = floods([box(300, 200, 200, 200), fill(100, 100)]).get(1)!
    expect(f.paths.length).toBe(2)
    expect(inside(f.paths, 100, 100)).toBe(true)
    expect(inside(f.paths, 400, 300)).toBe(false)
    expect(Math.sign(area(f.paths[0]!))).toBe(-Math.sign(area(f.paths[1]!)))
  })

  it('recolours an area that was already filled, and leaves the rest alone', () => {
    const m = [box(300, 200, 200, 200), fill(100, 100, 0x3366ff), fill(400, 300, 0xff0000), fill(410, 310, 0x00aa00)]
    const f = floods(m)
    expect(f.get(3)!.area).toBeCloseTo(f.get(2)!.area, 1)
    expect(inside(f.get(3)!.paths, 100, 100)).toBe(false)
  })

  it('is not held back by spray or by what was rubbed out', () => {
    const wall = mark([500, -10, 500, 810], 'pen', 0, 8)
    expect(floods([wall, fill(100, 100)]).get(1)!.area).toBeLessThan(0.52)
    expect(floods([mark([500, -10, 500, 810], 'spray', 0, 60), fill(100, 100)]).get(1)!.area).toBeGreaterThan(0.98)
    expect(floods([wall, mark([500, 300, 500, 420], 'eraser', 0, 60), fill(100, 100)]).get(2)!.area).toBeGreaterThan(0.95)
  })

  it('follows the shape tools', () => {
    for (const t of ['rect', 'ellipse', 'triangle', 'star'] as Tool[]) {
      const f = floods([mark([300, 200, 600, 500], t), fill(450, 380)]).get(1)!
      expect(f.area, t).toBeLessThan(0.13)
      expect(f.area, t).toBeGreaterThan(0.03)
    }
  })

  it('does not creep over the line when the same shape is filled again and again', () => {
    const marks: Mark[] = [mark([400, 300, 600, 500], 'ellipse')], sizes: number[] = []
    for (let i = 0; i < 6; i++) { marks.push(fill(500, 400, 0xff0000 + i)); sizes.push(Math.abs(area(floods(marks).get(i + 1)!.paths[0]!))) }
    for (const x of sizes) expect(x).toBeCloseTo(sizes[0]!, 0)
  })

  it('gives the same answer every time and keeps finished work', () => {
    const m = [box(300, 200, 200, 200), fill(400, 300), box(600, 200, 200, 200), fill(700, 300)]
    const a = floods(m), b = floods([...m]), c = floods(m.map((x) => ({ ...x, p: [...x.p] })))
    expect(b.get(1)).toBe(a.get(1))
    expect([...c.get(3)!.paths[0]!]).toEqual([...a.get(3)!.paths[0]!])
  })

  it('is quick enough to run while the pointer is moving', () => {
    const m: Mark[] = []
    for (let i = 0; i < 24; i++) m.push(box(20 + (i % 6) * 160, 20 + Math.floor(i / 6) * 190, 130, 150), fill(80 + (i % 6) * 160, 90 + Math.floor(i / 6) * 190))
    floods(m)
    const t0 = performance.now()
    for (let i = 0; i < 10; i++) floods(m)
    expect((performance.now() - t0) / 10).toBeLessThan(12)
  })
})

describe('mark outlines', () => {
  it('shapes fill the box that was dragged, in any direction', () => {
    for (const t of ['rect', 'ellipse', 'triangle', 'star'] as Tool[]) for (const [w, h] of [[300, 300], [400, 160], [120, 500]] as const) {
      const { pts, closed } = markPath(mark([300 + w, 200 + h, 300, 200], t))
      const xs = [...pts].filter((_, i) => i % 2 === 0), ys = [...pts].filter((_, i) => i % 2)
      expect(closed).toBe(true)
      expect(Math.min(...xs), t).toBeCloseTo(300, 0); expect(Math.max(...xs), t).toBeCloseTo(300 + w, 0)
      expect(Math.min(...ys), t).toBeCloseTo(200, 0); expect(Math.max(...ys), t).toBeCloseTo(200 + h, 0)
    }
  })
  it('mirrors across the middle of the board', () => {
    expect(mirrored(mark([100, 50, 300, 60])).p).toEqual([900, 50, 0.5, 700, 60, 0.5])
  })
})
