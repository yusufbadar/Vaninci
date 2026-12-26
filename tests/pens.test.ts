/**
 * Any pen will do: what is drawn with a thick pencil or a broad brush is the same thing as with a thin line.
 * And what is painted with the brush stays paint.
 */
import { describe, expect, it } from 'vitest'
import { rng } from '../src/engine/color.ts'
import { analyze } from '../src/engine/scene/analyze.ts'
import type { Mark, Scene, Tool } from '../src/engine/types.ts'
import { hand } from './fixtures/doodles.ts'
import { people } from './fixtures/people.ts'

type Lines = number[][]
const PENS: [Tool, number][] = [['pencil', 3], ['pencil', 18], ['pen', 22], ['brush', 14], ['brush', 31], ['brush', 60], ['marker', 34]]
const with_ = ([t, s]: [Tool, number], lines: Lines, c = 0x111111): Mark[] => lines.map((p) => hand(p, { t, s, c, shake: 1 }))
const names = (s: Scene) => s.objects.map((o) => o.kind as string).filter((k) => !['form', 'line', 'mass'].includes(k)).sort().join(' ')
const roles = (s: Scene, kind: string) => { const o = s.objects.find((q) => q.kind === kind); return (o?.strokes ?? []).map((i) => s.strokes[i]!.role).sort().join(' ') }

/** Drawn by the first visitor of this site, with the thickest pencil: the house was a house and the person a ball on wires. */
const HOUSE: Lines = [[102, 343, 96, 413, 91, 506, 91, 593], [81, 594, 125, 581, 187, 577, 281, 590, 362, 599], [395, 353, 386, 434, 374, 527, 362, 605], [110, 348, 198, 349, 291, 348, 389, 351], [102, 343, 151, 297, 208, 239, 269, 182, 322, 242, 363, 299, 400, 362]]
const HEAD: Lines = [[684, 306, 648, 302, 614, 320, 600, 356, 610, 392, 643, 419, 689, 433, 724, 413, 748, 382, 765, 346, 757, 318, 726, 307, 682, 307]], FACE: Lines = [[638, 339, 645, 339], [700, 343, 712, 344], [648, 366, 658, 387, 684, 405, 705, 407, 719, 392, 719, 374]]
const LIMBS: Lines = [[684, 436, 682, 486, 677, 553], [604, 448, 643, 470, 682, 508], [682, 508, 726, 486, 777, 469, 846, 460], [679, 553, 632, 600, 571, 663], [682, 553, 736, 600, 812, 672]]

describe('a house and a person', () => {
  for (const pen of PENS) it(`with the ${pen.join(' ')}, in any order`, () => {
    for (const lines of [[...HOUSE, ...HEAD, ...FACE, ...LIMBS], [...HOUSE, ...HEAD, ...LIMBS, ...FACE], [...HEAD, ...FACE, ...LIMBS, ...HOUSE], [...LIMBS, ...HEAD, ...FACE, ...HOUSE]]) {
      const s = analyze({ v: 1, marks: with_(pen, lines) })
      expect(names(s)).toBe('figure house')
      expect(roles(s, 'figure')).toBe('arm arm body eye eye head leg leg mouth')
    }
  })
})

describe('stick figures', () => {
  /** A ring, a line and limbs, each a little off. */
  const figure = (seed: number, much: number): Lines => {
    const r = rng(seed), g = (s: number) => s * (r() + r() + r() - 1.5), H = 260 + r() * 330, cx = 320 + r() * 360, top = 400 - H / 2, R = H * (0.12 + 0.07 * r()), at = (x: number, y: number) => [cx + x * H + g(much * 9), top + y * H + g(much * 9)]
    const ring = Array.from({ length: 14 }, (_, i) => { const a = -1.4 + (i / 13) * 6.28; return [cx + Math.cos(a) * R * (1 + g(0.1 * much)), top + R + Math.sin(a) * R * (1 + g(0.1 * much))] }).flat()
    const neck = (2 * R) / H, sh = neck + (0.66 - neck) * (0.2 + 0.25 * r()), wide = 0.12 + 0.12 * r(), up = r() < 0.5 ? -0.12 - 0.1 * r() : 0.1 + 0.1 * r(), reach = 0.18 + 0.12 * r()
    const arms = r() < 0.4 ? [[...at(-reach, sh + up), ...at(0, sh), ...at(reach, sh + up)]] : [[...at(0, sh), ...at(-reach, sh + up)], [...at(0, sh), ...at(reach, sh + up)]]
    const legs = r() < 0.4 ? [[...at(-wide, 1), ...at(0, 0.66), ...at(wide, 1)]] : [[...at(0, 0.66), ...at(-wide, 1)], [...at(0, 0.66), ...at(wide, 1)]]
    return [ring, [...at(0, neck), ...at(0, 0.66)], ...arms, ...legs]
  }
  for (const pen of PENS) it(`are people, drawn with the ${pen.join(' ')}`, () => {
    const lost: string[] = []
    for (let k = 0; k < 40; k++) { const s = analyze({ v: 1, marks: with_(pen, figure(k + 1, k % 2 ? 1 : 0.5)) }); if (names(s) !== 'figure') lost.push(`${k + 1}: ${names(s)}`) }
    expect(lost).toEqual([])
  })
})

it('every drawing of ours keeps its names with a thick pencil', () => {
  const other = Object.entries(people).filter(([, d]) => d.marks.every((m) => ['pencil', 'pen'].includes(m.t))).flatMap(([name, d]) => { const thin = names(analyze(d)), thick = names(analyze({ ...d, marks: d.marks.map((m) => ({ ...m, s: 18 })) })); return thin === thick ? [] : [`${name}: ${thin} / ${thick}`] })
  expect(other).toEqual([])
})

describe('paint stays paint', () => {
  const brush = (p: number[], c: number, s = 70) => hand(p, { t: 'brush', c, s, shake: 1 })
  const SKY = [120, 200, 280].map((y) => brush([10, y, 500, y + 6, 990, y], 0x3f78d0)), MEADOW = [620, 690, 760].map((y) => brush([10, y, 500, y - 6, 990, y], 0x4c9a4a))
  const of = (s: Scene) => s.strokes.map((k) => `${k.role}${k.thin ? ' line' : ''}`)

  it('a sky over a meadow', () => { expect(of(analyze({ v: 1, marks: [...SKY, ...MEADOW] }))).toEqual(['sky', 'sky', 'sky', 'ground', 'ground', 'ground']) })
  it('patches of colour next to each other', () => {
    const s = analyze({ v: 1, marks: [brush([200, 200, 420, 260], 0xd8423f), brush([500, 480, 760, 420], 0x2f63b4), brush([300, 600, 520, 640], 0xecbd36)] })
    expect([names(s), s.strokes.some((k) => k.thin)]).toEqual(['', false])
  })
  it('with somebody drawn into it by the same brush', () => {
    const s = analyze({ v: 1, marks: [...SKY, ...MEADOW, ...with_(['brush', 24], [...HEAD, ...LIMBS])] })
    expect([names(s), of(s).slice(0, 6)]).toEqual(['figure', ['sky', 'sky', 'sky', 'ground', 'ground', 'ground']])
  })
  it('colour laid into a drawn house', () => {
    const s = analyze({ v: 1, marks: [...with_(['pencil', 5], HOUSE), brush([150, 470, 330, 470], 0xe2b13c, 60), brush([210, 290, 330, 300], 0xb8452f, 40)] })
    expect([names(s), s.strokes.slice(5).some((k) => k.thin)]).toEqual(['house', false])
  })
})

it('a thing never gives its last line away', () => {
  // a stranger's kangaroo, on which the reader once broke down
  const KANGAROO: Lines = [[406, 515, 406, 515], [529, 298, 504, 291, 467, 293, 439, 344, 439, 357, 454, 359, 509, 359, 531, 351, 544, 335, 542, 307, 485, 293], [454, 326, 408, 221, 401, 133, 414, 120, 432, 144, 467, 250], [513, 291, 579, 179, 581, 236, 575, 287, 566, 300], [441, 351, 392, 430, 368, 548, 370, 660, 379, 673, 406, 673], [357, 638, 375, 656, 421, 680, 480, 678, 520, 643], [509, 643, 509, 656, 522, 671, 537, 673, 566, 673, 579, 665, 581, 649, 630, 651, 643, 647, 634, 616, 599, 592], [623, 603, 570, 581, 513, 537], [524, 342, 557, 524, 557, 566, 546, 599], [370, 533, 553, 524], [362, 533, 362, 564, 373, 586, 406, 603, 441, 608, 496, 608, 511, 601, 546, 559], [469, 467, 460, 449, 445, 454, 441, 474, 465, 485, 485, 478, 500, 460, 487, 449, 454, 447]]
  for (let n = 1; n <= KANGAROO.length; n++) expect(() => analyze({ v: 1, marks: KANGAROO.slice(0, n).map((p) => ({ t: 'pencil', c: 0x111111, s: 5, o: 1, p: p.flatMap((v, i) => (i % 2 ? [v, 0.5] : [v])) })) })).not.toThrow()
})
