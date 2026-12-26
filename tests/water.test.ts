/** Water mirrors the largest ponds and the strongest lights only, so that a board full of both does not take for ever. */
import { describe, expect, it } from 'vitest'
import { compose } from '../src/engine/compose.ts'
import { type Hint, staged } from '../src/engine/scene/staged.ts'
import { lookOf } from '../src/engine/styles/vangogh/paintbox.ts'
import { Material, type Kind, type Mark } from '../src/engine/types.ts'

const look = lookOf('saintremy')
const round = (x: number, y: number, a: number, b: number): Mark => ({ t: 'pencil', c: 0x333333, s: 4, o: 1, p: Array.from({ length: 33 }, (_, k) => [x + a * Math.cos(k / 5.1), y + b * Math.sin(k / 5.1), 0.5]).flat() })

/** so many ponds in rows, and so many suns above them; how many pieces of water are painted */
function water(ponds: number, suns: number): number {
  const marks: Mark[] = [], hints: Hint[] = [], add = (kind: Kind, m: Mark) => { hints.push({ kind, marks: [marks.length], outline: marks.length }); marks.push(m) }
  for (let i = 0; i < ponds; i++) add('water', round(70 + (i % 10) * 95, 520 + Math.floor(i / 10) * 24, 42 + (i % 3), 9))
  for (let i = 0; i < suns; i++) add('sun', round(70 + ((i * 7) % 10) * 95, 90 + (i % 4) * 30, 22, 22))
  const { fills } = compose(staged({ v: 1, marks, hints, mood: 'landscape' }, {}), look)
  return fills.filter((f) => f.mat === Material.water).length
}

describe('a board full of water and light', () => {
  it('shines no more for the hundredth sun than for the third', () => {
    const dark = water(100, 0), three = water(100, 3), many = water(100, 100)
    expect(three).toBeGreaterThan(dark)
    expect(many - dark).toBeLessThanOrEqual(6 * 3 * (water(1, 1) - water(1, 0)))
  })
})
