/** Loose lines nobody has a name for: what they go round is one body in every hand, and nothing else becomes one. */
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { compose } from '../src/engine/compose.ts'
import { lump } from '../src/engine/objects/lump.ts'
import { analyze } from '../src/engine/scene/analyze.ts'
import type { Look } from '../src/engine/style.ts'
import { loadStyle } from '../src/engine/styles/index.ts'
import { type Mark, Material } from '../src/engine/types.ts'

const mark = (...p: number[]): Mark => ({ t: 'pencil', c: 0x111111, s: 4, o: 1, p: Array.from({ length: p.length / 2 }, (_, i) => [p[i * 2]!, p[i * 2 + 1]!, 0.5]).flat() })
/** a line through these corners, as a hand draws it: many points */
const line = (...c: number[]) => { const p: number[] = []; for (let i = 2; i < c.length; i += 2) for (let k = 0; k <= 12; k++) p.push(c[i - 2]! + ((c[i]! - c[i - 2]!) * k) / 12, c[i - 1]! + ((c[i + 1]! - c[i - 1]!) * k) / 12); return mark(...p) }
const arc = (x: number, y: number, rx: number, ry: number, from: number, to: number) => mark(...Array.from({ length: 25 }, (_, i) => { const a = from + ((to - from) * i) / 24; return [x + Math.cos(a) * rx, y + Math.sin(a) * ry] }).flat())
/** back, belly, neck twice, head, four legs and a tail: ten strokes, none of them meets the next */
const horse = [arc(470, 400, 170, 84, Math.PI * 1.03, Math.PI * 1.9), arc(470, 406, 170, 72, Math.PI * 0.96, Math.PI * 0.1), line(630, 366, 676, 282), line(660, 410, 712, 330), arc(716, 290, 52, 34, Math.PI * 0.9, Math.PI * 2.7), line(350, 462, 344, 610), line(410, 478, 412, 612), line(540, 478, 538, 612), line(600, 458, 612, 608), line(290, 392, 240, 470)]

const area = (p: ArrayLike<number>) => { let a = 0; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) a += p[j]! * p[i + 1]! - p[i]! * p[j + 1]!; return Math.abs(a / 2) }
const look = async (id = 'vangogh') => { const style = await loadStyle(id as 'vangogh'); return style.look(style.modes[0]!.id) }
/** the painted areas of a drawing, the largest first */
const areas = (marks: Mark[], l: Look) => { const c = compose(analyze({ v: 1, marks }, { imagination: 1 }), Object.create(l) as Look); return [...c.fills, ...c.over].filter((f) => f.mat !== Material.shadow && (f.object ?? -1) >= 0).map((f) => area(f.paths[0]!)).sort((a, b) => b - a) }

/** real ones, drawn by strangers: a horse and a hare whose lines leave gaps */
const doodles = JSON.parse(readFileSync(new URL('./fixtures/menagerie/doodles.json', import.meta.url), 'utf8')) as Record<string, number[][][]>
const drawn = (d: number[][]) => { const x = d.flatMap((p) => p.filter((_, i) => !(i & 1))), y = d.flatMap((p) => p.filter((_, i) => i & 1)), x0 = Math.min(...x), y0 = Math.min(...y), w = Math.max(...x) - x0, h = Math.max(...y) - y0, f = 440 / Math.max(w, h); return d.map((p) => mark(...p.map((v, i) => (i & 1 ? 400 + (v - y0 - h / 2) * f : 500 + (v - x0 - w / 2) * f)))) }
const real = { horse: drawn(doodles.horse![2]!), hare: drawn(doodles.rabbit![0]!) }
const placed = (marks: Mark[], f: number, dx: number, dy: number) => marks.map((m) => ({ ...m, p: m.p.map((v, k) => (k % 3 === 2 ? v : v * f + (k % 3 ? dy : dx))) }))

describe('lines that do not meet', () => {
  it('make one body with limbs: a horse in ten strokes', async () => {
    const l = lump(analyze({ v: 1, marks: horse }, { imagination: 1 }).strokes)!
    expect(l.body.length).toBe(1)
    expect(l.limbs.length).toBeGreaterThanOrEqual(3)
    expect(areas(horse, await look())[0]).toBeGreaterThan(30_000)
  })
  it('are a body in every hand', async () => {
    for (const id of ['vangogh', 'leonardo', 'monet', 'michelangelo']) for (const [name, marks] of Object.entries(real)) expect(areas(marks, await look(id))[0], `${name}, ${id}`).toBeGreaterThan(30_000)
  })
  it('stay two things when they are two', async () => {
    const l = await look(), one = areas(placed(real.horse, 0.7, -100, 120), l)[0]!, two = areas([...placed(real.horse, 0.7, -100, 120), ...placed(real.horse, 0.7, 380, 120)], l)
    expect(two[0]).toBeLessThan(1.15 * one)
    expect(two[1]).toBeGreaterThan(0.85 * one)
  })
  it('leave a scribble and a lonely bow what they are', async () => {
    const scribble = [mark(...Array.from({ length: 160 }, (_, i) => [500 + Math.cos(i * 0.9) * (90 + 70 * Math.sin(i * 0.37)), 400 + Math.sin(i * 1.13) * (80 + 60 * Math.cos(i * 0.29))]).flat()), line(320, 300, 690, 520, 330, 500, 680, 290)]
    expect(lump(analyze({ v: 1, marks: scribble }, { imagination: 1 }).strokes)).toBeNull()
    expect(areas([line(500, 330, 506, 366), arc(500, 400, 110, 60, Math.PI * 0.9, Math.PI * 0.1)], await look())[0]).toBeLessThan(5_000)
  })
  it('never cover paint the visitor laid down first, nor a heart that is the nose', async () => {
    const l = await look(), wash: Mark = { t: 'brush', c: 0xc03028, s: 46, o: 1, p: Array.from({ length: 20 }, (_, i) => [300 + i * 16, 370 + (i % 2) * 6, 0.6]).flat() }
    expect(areas([wash, ...real.horse], l)[0]).toBeLessThan(25_000)
    expect(areas([...real.horse, wash], l)[0]).toBeGreaterThan(30_000)
    const scene = analyze({ v: 1, marks: real.hare }, { imagination: 1 }), k = scene.objects.findIndex((o) => o.kind === 'heart'), fills = compose(scene, Object.create(l) as Look).fills, body = fills.findIndex((f) => area(f.paths[0] ?? []) > 80_000)
    expect(k).toBeGreaterThanOrEqual(0)
    expect(fills.findLastIndex((f) => f.object === k || (f.paths[0] && area(f.paths[0]) > 300 && area(f.paths[0]) < 1.3 * area(scene.objects[k]!.outline!) && Math.abs(f.paths[0][0]! - scene.objects[k]!.box.x) < 60))).toBeGreaterThan(body)
  })
  it('become a body once while the drawing grows, not back and forth', async () => {
    const l = await look()
    for (const [name, marks] of Object.entries({ ...real, horse10: horse })) {
      const big = marks.map((_, k) => areas(marks.slice(0, k + 1), l)[0] ?? 0)
      for (let k = 1; k < big.length; k++) expect(big[k], `${name}, stroke ${k + 1}: ${big.map(Math.round).join()}`).toBeGreaterThan(0.5 * big[k - 1]!)
      expect(big.at(-1), name).toBeGreaterThan(30_000)
    }
  })
})
