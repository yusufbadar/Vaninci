import { describe, expect, it } from 'vitest'
import { decode, encode, inkOf, KINDS, LIMITS, pack, simplify, unpack, wayOf } from '../src/engine/codec.ts'
import { length, loop, markPath } from '../src/engine/shapes.ts'
import type { Drawing, Kind, Mark } from '../src/engine/types.ts'
import { DOODLES } from './fixtures/doodles.ts'

const mark = (over: Partial<Mark> = {}): Mark => ({ t: 'pencil', c: 0x112233, s: 6, o: 1, p: [10, 20, 0.5, 30.25, 40.5, 0.5, 990, 790, 0.5], ...over })

describe('codec', () => {
  it('gives back every mark, tool, colour and point', () => {
    const d: Drawing = { v: 1, marks: [mark(), mark({ t: 'marker', o: 0.5, s: 41.5, c: 0xff0080 }), mark({ t: 'fill', p: [500, 400, 0.5] })] }
    expect(decode(encode(d))).toEqual(d)
  })

  it('keeps pen pressure to within 2%', () => {
    const d: Drawing = { v: 1, marks: [mark({ p: [1, 1, 0.1, 5, 5, 0.42, 9, 9, 0.97] })] }
    const back = decode(encode(d)).marks[0]!.p
    for (const i of [2, 5, 8]) expect(Math.abs(back[i]! - d.marks[0]!.p[i]!)).toBeLessThan(0.02)
  })

  it('packs a whole scene into a short, link-safe string', async () => {
    const s = await pack({ v: 1, marks: DOODLES.house!.marks.map((m) => ({ ...m, p: simplify(m.p, 0.6) })) })
    expect(s).toMatch(/^[A-Za-z0-9_-]+$/)
    expect(s.length).toBeLessThan(4000)
    expect((await unpack(s)).marks).toHaveLength(DOODLES.house!.marks.length)
  })

  it('round-trips the empty drawing', async () => {
    expect(await unpack(await pack({ v: 1, marks: [] }))).toEqual({ v: 1, marks: [] })
  })

  it('clamps points that fall far outside the board', () => {
    const back = decode(encode({ v: 1, marks: [mark({ p: [-9999, 9999, 0.5, 20, 20, 0.5] })] }))
    expect(back.marks[0]!.p[0]).toBeGreaterThanOrEqual(-250)
    expect(back.marks[0]!.p[1]).toBeLessThanOrEqual(1250)
  })

  it.each([
    ['rubbish', new Uint8Array([9, 9, 9, 9])],
    ['nothing', new Uint8Array([])],
    ['a cut-off drawing', encode({ v: 1, marks: [mark(), mark()] }).slice(0, 14)],
    ['trailing bytes', new Uint8Array([...encode({ v: 1, marks: [] }), 1, 2, 3])],
    ['an absurd number of marks', new Uint8Array([1, 0xff, 0xff, 0xff, 0x7f])],
  ])('refuses %s', (_name, bytes) => { expect(() => decode(bytes)).toThrow() })

  it('keeps what the visitor said a thing is not', async () => {
    const d: Drawing = { v: 1, marks: [mark(), mark(), mark()], not: ['house:0', 'guitar:2'] }
    expect(await unpack(await pack(d))).toEqual(d)
  })

  it('writes drawings without corrections as it always did', () => {
    expect(encode({ v: 1, marks: [mark()] })[0]).toBe(1)
    expect(encode({ v: 1, marks: [mark()], not: [] })).toEqual(encode({ v: 1, marks: [mark()] }))
  })

  it('leaves out corrections that mean nothing', () => {
    expect(decode(encode({ v: 1, marks: [mark()], not: ['house:7', 'nonsense:0', 'house', 'house:-1', 'house:x', 'tree:0'] })).not).toEqual(['tree:0'])
  })

  it('refuses corrections that point nowhere, and too many of them', () => {
    const head = [...encode({ v: 1, marks: [mark()] })], withNot = (...rest: number[]) => Uint8Array.from([2, ...head.slice(1), ...rest])
    expect(decode(withNot(1, 9, 0)).not).toEqual(['house:0'])
    for (const wrong of [withNot(), withNot(1), withNot(1, 9), withNot(1, 9, 1), withNot(1, 200, 0), withNot(1, 9, 0, 0), withNot(LIMITS.not + 1, ...Array(2 * LIMITS.not + 2).fill(0))]) expect(() => decode(wrong)).toThrow(/valid/)
  })

  it('has a place for everything the painter can take a line for', () => {
    // fails to compile when a kind is missing
    const all: Exclude<Kind, (typeof KINDS)[number] | 'form' | 'mass' | 'line'> extends never ? true : never = true
    expect(all).toBe(true)
    expect(new Set(KINDS).size).toBe(KINDS.length)
    expect(KINDS.length).toBeLessThan(128)
  })

  it('refuses text that is not a drawing', async () => {
    await expect(unpack('not*base64')).rejects.toThrow()
    await expect(unpack('AAAA')).rejects.toThrow()
  })

  it('refuses a decompression bomb without inflating all of it', async () => {
    const zeros = new Blob([new Uint8Array(40_000_000)]).stream().pipeThrough(new CompressionStream('deflate-raw'))
    const bomb = Buffer.from(await new Response(zeros).arrayBuffer()).toString('base64url')
    expect(bomb.length).toBeLessThan(LIMITS.text * 2)
    await expect(unpack(bomb)).rejects.toThrow(/large|valid/)
  })
})

describe('simplify', () => {
  it('drops points a straight line does not need and keeps the ends', () => {
    const p = Array.from({ length: 50 }, (_, i) => [i * 10, 100, 0.5]).flat()
    expect(simplify(p, 0.5)).toEqual([0, 100, 0.5, 490, 100, 0.5])
  })
  it('keeps corners', () => {
    expect(simplify([0, 0, 0.5, 50, 0, 0.5, 100, 0, 0.5, 100, 50, 0.5, 100, 100, 0.5], 0.5)).toEqual([0, 0, 0.5, 100, 0, 0.5, 100, 100, 0.5])
  })
  it('keeps a change of pressure on a straight line', () => {
    expect(simplify([0, 0, 0.1, 50, 0, 0.9, 100, 0, 0.1], 0.5)).toHaveLength(9)
  })

  it('lets nobody hide a hundred kilometres of line in a few bytes', () => {
    const back = (n: number) => Array.from({ length: n }, (_, i) => (i % 2 ? [1000, 800, 0.5] : [0, 0, 0.5])).flat(), one = (p: number[]): Mark => ({ t: 'spray', c: 1, s: 40, o: 1, p })
    const way = Math.hypot(1000, 800), most = Math.floor(LIMITS.ink / way)
    expect(wayOf(back(3))).toBeCloseTo(way * 2)
    expect(decode(encode({ v: 1, marks: [one(back(most + 1))] })).marks).toHaveLength(1)
    expect(() => decode(encode({ v: 1, marks: [one(back(most + 2))] }))).toThrow(/too much ink/)
    expect(() => decode(encode({ v: 1, marks: Array(LIMITS.fills + 1).fill({ ...one([5, 5, 0.5]), t: 'fill' }) }))).toThrow(/too many fills/)
  })

  it('counts what a shape draws, not the way between its two corners', () => {
    const all = (t: Mark['t'], n: number) => encode({ v: 1, marks: Array(n).fill({ t, c: 1, s: 4, o: 1, p: [0, 0, 0.5, 1000, 800, 0.5] }) }), way = Math.hypot(1000, 800)
    expect(decode(all('line', Math.floor(LIMITS.ink / way))).marks.length).toBeGreaterThan(700)
    for (const t of ['rect', 'ellipse', 'triangle', 'star'] as const) {
      for (const [w, h] of [[1000, 800], [800, 800], [1000, 20], [20, 800]] as const) {
        const m = mark({ t, p: [0, 0, 0.5, w, h, 0.5] }), drawn = length(loop(markPath(m).pts))
        expect(inkOf(m)).toBeGreaterThan(drawn * 0.98)
        expect(inkOf(m)).toBeLessThan(drawn * 2)
      }
      expect(() => decode(all(t, 700))).toThrow(/too much ink/)
    }
  })
})
