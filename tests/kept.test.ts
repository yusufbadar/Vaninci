/** While a stroke grows, the composition is kept and only what the stroke changes is done again. It has to be what a fresh one would be. */
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { compose } from '../src/engine/compose.ts'
import { analyze } from '../src/engine/scene/analyze.ts'
import type { Look } from '../src/engine/style.ts'
import { loadStyle } from '../src/engine/styles/index.ts'
import type { Mark } from '../src/engine/types.ts'
import { people } from './fixtures/people.ts'

const line = (x0: number, y0: number, x1: number, y1: number, bow = 0, o: Partial<Mark> = {}): Mark => ({ t: 'pencil', c: 0x111111, s: 4, o: 1, p: Array.from({ length: 24 }, (_, i) => { const t = i / 23; return [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t - bow * Math.sin(Math.PI * t), 0.5] }).flat(), ...o })
/** strokes that go where something may give way to them: over the horizon, into the grass, under a rainbow, across the water */
const strokes = [line(60, 700, 940, 640), line(300, 660, 640, 660, 70), line(330, 330, 690, 330, 110), line(500, 60, 520, 780), line(20, 420, 980, 400), line(700, 200, 760, 460, 0, { t: 'brush', s: 60, c: 0x4aa3ff }), line(200, 600, 800, 500, 0, { t: 'eraser', s: 30 })]

/** Nothing may change what is shared between pictures. */
function frozen<T>(v: T): T {
  if (v && typeof v === 'object' && !ArrayBuffer.isView(v) && !Object.isFrozen(v)) { Object.freeze(v); for (const k of Object.values(v)) frozen(k) }
  return v
}

/** Where two compositions differ, or null. `toEqual` says the same, but takes minutes for so many numbers. */
function differ(a: unknown, b: unknown, at = 'it'): string | null {
  if (Object.is(a, b)) return null
  if (typeof a !== 'object' || typeof b !== 'object' || !a || !b) return `${at}: ${String(a)} is not ${String(b)}`
  if (ArrayBuffer.isView(a) || Array.isArray(a)) {
    const p = a as ArrayLike<unknown>, q = b as ArrayLike<unknown>
    if (p.length !== q.length) return `${at} has ${p.length} parts, not ${q.length}`
    for (let i = 0; i < p.length; i++) if (p[i] !== q[i]) { const d = differ(p[i], q[i], `${at}[${i}]`); if (d) return d }
    return null
  }
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) { const d = differ((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k], `${at}.${k}`); if (d) return d }
  return null
}

const ARTISTS = ['vangogh', 'leonardo', 'picasso', 'monet', 'michelangelo'] as const

describe('a kept composition', () => {
  it('is what a fresh one would be, and is of use', { timeout: 60_000 }, async () => {
    const styles = await Promise.all(ARTISTS.map((id) => loadStyle(id)))
    let same = 0, all = 0
    for (const [d, [name, drawing]] of Object.entries(people).filter((_, i) => i % 7 === 0).entries()) {
      const style = styles[d % 5]!, mode = style.modes[d % style.modes.length]!.id, look = style.look(mode)
      const shown = (what: string, marks: Mark[], live: Mark[] = []) => {
        // a look nobody has seen before gets a composition of its own
        const scene = analyze({ v: 1, marks }, { live }), kept = compose(scene, look), fresh = compose(scene, Object.create(look) as Look)
        for (const f of [...kept.fills, ...kept.over, ...kept.lines]) frozen(f)
        expect(differ(kept, fresh), `${name}, ${style.id}, ${what}`).toBeNull()
        style.compose?.(scene, kept, look, mode)
        return kept
      }
      let last = shown('finished', drawing.marks)
      for (const k of [d % strokes.length, (d + 3) % strokes.length]) {
        const s = strokes[k]!
        for (const n of [2, 13, 24]) {
          const next = shown(`stroke ${k} grown to ${n}`, drawing.marks, [{ ...s, p: s.p.slice(0, n * 3) }])
          all++
          if (next.fills.length === last.fills.length && next.fills.every((f, i) => f === last.fills[i])) same++
          last = next
        }
        shown(`stroke ${k} finished`, [...drawing.marks, s])
        last = shown(`stroke ${k} undone`, drawing.marks)
      }
    }
    expect(same / all).toBeGreaterThan(0.5)
  })

  it('follows a sky and a horizon that are only just being drawn', async () => {
    for (const [name, id] of [['painted-land', 'vangogh'], ['horizon-3', 'monet']] as const) {
      const { marks } = JSON.parse(readFileSync(path.join(import.meta.dirname, `fixtures/nature/${name}.json`), 'utf8')) as { marks: Mark[] }, style = await loadStyle(id), look = style.look(style.modes[0]!.id)
      for (const [k, s] of marks.slice(0, 3).entries()) for (let n = 1; n <= 12; n++) {
        const scene = analyze({ v: 1, marks: marks.slice(0, k) }, { live: [{ ...s, p: s.p.slice(0, 3 * Math.ceil((n * s.p.length) / 36)) }] })
        expect(differ(compose(scene, look), compose(scene, Object.create(look) as Look)), `${name}, stroke ${k}, ${n} of 12`).toBeNull()
      }
    }
  })
})
