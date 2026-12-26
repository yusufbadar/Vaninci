import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { analyze } from '../src/engine/scene/analyze.ts'
import { inkOf } from '../src/engine/scene/clean.ts'
import { joinedUp, letterOf, rowsOf, wordsOf } from '../src/engine/scene/writing.ts'
import type { Mark } from '../src/engine/types.ts'
import { arc, hand } from './fixtures/doodles.ts'
import { people } from './fixtures/people.ts'

// names printed and joined up by a wobbly hand; yoga, the butterfly, the posts and the bicycle are real players' (Quick, Draw!, CC BY 4.0)
const { yes, no } = JSON.parse(readFileSync(new URL('./fixtures/writing.json', import.meta.url), 'utf8')) as { yes: Record<string, Mark[]>; no: Record<string, Mark[]> }
const inks = (marks: Mark[]) => marks.map((m) => inkOf(m))
const read = (marks: Mark[]) => analyze({ v: 1, marks })
const strange = (marks: Mark[]) => read(marks).objects.map((o) => o.kind).filter((k) => !['line', 'form', 'mass'].includes(k))

describe('writing', () => {
  it('reads a name as a name and as nothing else', () => {
    for (const [word, marks] of Object.entries(yes)) {
      if (word === 'signed') continue
      expect(strange(marks), word).toEqual([])
      expect(wordsOf(inks(marks)).length, word).toBe(1) // words that stand close together count as one row
    }
  })
  it('gives every stroke of a word the role of a letter and says which word it belongs to', () => {
    for (const word of ['ANNA', 'NOAH', 'hello', 'Emma', 'ELLA', 'yoga'] as const) {
      const s = read(yes[word]!), letters = s.strokes.filter((k) => k.role === 'letter')
      expect(letters.length, word).toBeGreaterThanOrEqual(yes[word]!.length - 1) // a line under the name is none
      for (const k of letters) expect(s.objects[k.object]!.parts.word, word).toEqual([0])
    }
    expect(read(yes.LEO!).objects.map((o) => o.kind)).toContain('form') // the O is closed
  })
  it('finds the letters of printed names', () => {
    const spelled = (w: string) => rowsOf(inks(yes[w]!)).map((r) => r.map((s) => s.name).join('')).join(' ')
    for (const w of ['ANNA', 'NOAH', 'SOPHIE', 'LEO', 'MAMA', 'HAPPY', 'ELLA', 'I LOVE MOM']) expect(spelled(w).toUpperCase().replace('1', 'I')).toBe(w.replaceAll(' ', ''))
  })
  it('leaves the picture beside a signature alone', () => {
    const s = read(yes.signed!)
    expect(s.objects.map((o) => o.kind).filter((k) => k !== 'line' && k !== 'form')).toEqual(['house', 'tree', 'sun'])
    expect(s.strokes.filter((k) => k.role === 'letter')).toHaveLength(4)
  })
  it('takes no drawing for writing', () => {
    for (const [name, marks] of Object.entries(no)) expect(wordsOf(inks(marks)), name).toEqual([])
    for (const [name, d] of Object.entries(people)) if (name !== 'hello') expect(wordsOf(inks(d.marks)), name).toEqual([])
    // a row of balls, a row of posts, waves, teeth, a coil
    expect(wordsOf(inks([200, 350, 500, 650].map((x) => hand(arc(x, 400, 50, 50, -90, 280)))))).toEqual([])
    expect(wordsOf(inks([200, 300, 400, 500, 600].map((x) => hand([x, 300, x + 4, 420]))))).toEqual([])
    expect(joinedUp(inkOf(hand(Array.from({ length: 90 }, (_, i) => [100 + i * 8, 400 + 40 * Math.sin(i / 3)]).flat())).pts)).toBe(0)
    expect(joinedUp(inkOf(hand(Array.from({ length: 24 }, (_, i) => [100 + i * 30, i % 2 ? 400 : 480]).flat())).pts)).toBe(0)
    expect(joinedUp(inkOf(hand(Array.from({ length: 200 }, (_, i) => [200 + i * 3 + 70 * Math.sin(i / 5), 400 + 70 * Math.cos(i / 5)]).flat())).pts)).toBe(0)
  })
  it('knows a letter whatever its size, its width and the way it was drawn', () => {
    const E = (w: number, h: number) => [[0, 0, 0, 1], [0, 0, 1, 0], [0, 0.48, 0.8, 0.48], [0, 1, 1, 1]].map((l) => Float32Array.from(l.map((v, i) => (i % 2 ? 100 + v * h : 100 + v * w))))
    for (const [w, h] of [[30, 60], [110, 230], [180, 200]] as const) expect(letterOf(E(w, h))).toMatchObject({ name: 'E' })
    expect(letterOf(E(60, 100).map((l) => Float32Array.from([l[2]!, l[3]!, l[0]!, l[1]!])).reverse()).name).toBe('E')
  })
  it('is quick, and gives up on a sheet full of marks', () => {
    const many = Array.from({ length: 400 }, (_, i) => hand([(i * 37) % 900, (i * 61) % 700, ((i * 37) % 900) + 30, ((i * 61) % 700) + 40]))
    const at = performance.now()
    expect(wordsOf(inks(many))).toEqual([])
    expect(performance.now() - at).toBeLessThan(400)
  })
})
