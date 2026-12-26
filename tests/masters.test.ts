import { describe, expect, it } from 'vitest'
import { MASTERS, master, modeOf } from '../src/app/masters.ts'
import { loadStyle } from '../src/engine/styles/index.ts'
import { moves } from '../src/engine/style.ts'

const hex = (c: number) => c.toString(16).padStart(6, '0')

describe('the artists as the interface knows them', () => {
  for (const m of MASTERS) {
    it(`${m.short}: the same manners in the same order as his painter, and the same ones move`, async () => {
      const style = await loadStyle(m.id)
      expect(style.id).toBe(m.id)
      expect(m.modes.map((x) => x.id)).toEqual(style.modes.map((x) => x.id))
      expect(m.modes.map((x) => x.name)).toEqual(style.modes.map((x) => x.name))
      expect(m.modes.filter((x) => x.moves).map((x) => x.id)).toEqual(style.modes.filter((x) => moves(style, x.id)).map((x) => x.id))
    })
    it(`${m.short}: twelve different paints, black first`, () => {
      expect(m.paints).toHaveLength(12)
      expect(new Set(m.paints.map(([, c]) => hex(c))).size).toBe(12)
      expect(new Set(m.paints.map(([n]) => n)).size).toBe(12)
      expect(hex(m.paints[0]![1])).toBe('111111')
    })
  }
  it('answers unknown names with something that works', () => {
    expect(master('nobody' as never).id).toBe('vangogh')
    expect(modeOf(master('monet'), 'nothing').id).toBe(master('monet').modes[0]!.id)
  })
})
