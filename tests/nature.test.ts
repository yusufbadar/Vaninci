/** Sky and land have ceilings, so that a crowded drawing does not keep its visitors waiting. An ordinary one never meets them. */
import { describe, expect, it } from 'vitest'
import { compose } from '../src/engine/compose.ts'
import { heightOf } from '../src/engine/objects/land.ts'
import { corners } from '../src/engine/objects/sky.ts'
import { staged } from '../src/engine/scene/staged.ts'
import { path, resample } from '../src/engine/shapes.ts'
import type { Look } from '../src/engine/style.ts'
import { Material, type Path } from '../src/engine/types.ts'
import { arc, type Doodle, hand } from './fixtures/doodles.ts'

/** How high a line lies at x, word for word: walk along it until it has come that far. */
function walked(line: Path, beyond: number, x: number): number {
  if (x <= line[0]!) return line[1]!
  for (let k = 2; k < line.length; k += 2) if (line[k]! >= x) {
    const t = Math.max(0, Math.min(1, (x - line[k - 2]!) / (line[k]! - line[k - 2]! || 1)))
    return line[k - 1]! + (line[k + 1]! - line[k - 1]!) * t
  }
  return beyond
}

const grey: Look = { role: () => [0.5, 0.5, 0.5], tint: (c) => c, contour: (c) => c }
/** A rainbow for which every crayon in turn goes round `times`, the first one outermost. */
function rainbow(crayons: number[], times: number): Doodle {
  const n = crayons.length * times
  const marks = Array.from({ length: n }, (_, k) => { const r = 330 - (k * 190) / n; return hand(arc(500, 560, r, r, Math.PI, Math.PI * 2, 40), { c: crayons[Math.floor(k / times)]!, s: 6 }) })
  return { v: 1, marks, mood: 'landscape', hints: [{ kind: 'rainbow', marks: marks.map((_, k) => k) }] }
}
const bands = (d: Doodle) => compose(staged(d, { imagination: 1 }), grey).fills.filter((f) => f.mat === Material.light && f.flow?.mode === 'swirl')

describe('ceilings of sky and land', () => {
  it('looks the snow line of a mountain up, and finds what walking along it finds', () => {
    // a line that wanders up and down and turns back now and then
    const p: number[] = []
    for (let k = 0, x = 200; k < 900; k++) { p.push(x, 300 + 40 * Math.sin(k / 9)); x += k % 11 < 3 ? -1.5 : 1.7 }
    const line = path(p), high = heightOf(line, 777)
    for (let x = 150; x < 1100; x += 0.9) expect(high(x)).toBe(walked(line, 777, x))
  })

  it('finds the corners of a bolt however finely it was drawn, and never more than 600', () => {
    const bolt = [500, 100, 420, 300, 520, 290, 440, 520]
    for (const step of [18, 5, 0.2]) {
      const found = corners(resample(path(bolt), step), 12)
      expect(found.length).toBe(bolt.length)
      found.forEach((v, k) => expect(Math.abs(v - bolt[k]!)).toBeLessThan(step + 2))
    }
    const teeth = path(Array.from({ length: 2000 }, (_, k) => [100 + k * 0.4, k % 2 ? 340 : 300]).flat())
    expect(corners(teeth, 5).length / 2).toBeLessThanOrEqual(600)
  })

  it('gives a rainbow a band for every crayon, whether it went round once or three times, and never more than 12', () => {
    const six = [0xe23b30, 0xf0862c, 0xf4cf3e, 0x4faa55, 0x3f7fd0, 0x7a56b0], once = bands(rainbow(six, 1))
    expect(once.length).toBe(6)
    const thrice = bands(rainbow(six, 3))
    expect(thrice.length).toBe(6)
    // the same crayons in the same order; the hand shakes a little differently, so not to the last digit
    thrice.forEach((f, k) => f.color.forEach((v, j) => expect(v).toBeCloseTo(once[k]!.color[j]!, 3)))
    expect(bands(rainbow(Array.from({ length: 30 }, (_, k) => six[k % 6]!), 1)).length).toBe(12)
  })
})
