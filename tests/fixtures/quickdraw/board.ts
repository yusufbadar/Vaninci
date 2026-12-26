/** Drawings by players of Quick, Draw! (see README.md), put on our board the way a visitor would have drawn them. */
import { readFileSync } from 'node:fs'
import { analyze } from '../../../src/engine/scene/analyze.ts'
import type { Mark } from '../../../src/engine/types.ts'

/** Strokes, each as all its x and all its y, 0 to 255. */
export type Sketch = [x: number[], y: number[]][]

const read = <T>(file: string): T => JSON.parse(readFileSync(new URL(`${file}.json`, import.meta.url), 'utf8')) as T
/** The half that was kept aside: for measuring, never for tuning. */
export const kept = (file: string): Sketch[] => read<{ test: Sketch[] }>(file).test
/** The other half: every rule may look at it. */
export const tuned = (file: string): Sketch[] => read<{ tune: Sketch[] }>(file).tune
/** Whole boards that were misread once, put together from the same doodles. Each mark: colour, width, then x and y in turn. */
export const board = (name: string): Mark[] => read<Record<string, number[][]>>('boards')[name]!.map(([c, s, ...p]) => ({ t: 'pencil', c: c!, s: s!, o: 1, p: p.flatMap((v, i) => (i % 2 ? [v, 0.5] : [v])) }))

/** In black pencil, `size` across, round one point of the board. */
export function draw(sketch: Sketch, size = 460, cx = 500, cy = 420): Mark[] {
  const xs = sketch.flatMap(([x]) => x), ys = sketch.flatMap(([, y]) => y), a = Math.min(...xs), b = Math.min(...ys), c = Math.max(...xs), d = Math.max(...ys), k = size / Math.max(c - a, d - b, 1)
  const round = (v: number) => Math.round(v * 100) / 100
  return sketch.map(([x, y]) => {
    const p: number[] = []
    for (let i = 0; i < x.length; i++) {
      const u = cx + (x[i]! - (a + c) / 2) * k, v = cy + (y[i]! - (b + d) / 2) * k, u0 = i ? p.at(-3)! : u, v0 = i ? p.at(-2)! : v, n = i ? Math.max(1, Math.round(Math.hypot(u - u0, v - v0) / 8)) : 1
      for (let q = 1; q <= n; q++) p.push(round(u0 + ((u - u0) * q) / n), round(v0 + ((v - v0) * q) / n), 0.5)
    }
    return { t: 'pencil', c: 0x111111, s: 5, o: 1, p }
  })
}

/** What a drawing of one thing is called: the name of most of its ink, or nothing. */
export function called(marks: Mark[]): string | null {
  const { objects, strokes } = analyze({ v: 1, marks }), ink = (i: number) => strokes[i]!.pts.length
  const all = strokes.reduce((s, k) => s + (k.role === 'frame' ? 0 : k.pts.length), 0)
  for (const o of objects) if (!['form', 'line', 'mass'].includes(o.kind) && o.strokes.reduce((s, i) => s + ink(i), 0) > 0.5 * all) return o.kind
  return strokes.some((k) => k.role === 'horizon' && k.pts.length > 0.4 * all) ? 'horizon' : null
}

/** What we ought to say. More than one name where people draw either, and `horizon` where a sea is one level line. */
export const NAMES: Record<string, string[]> = {
  sun: ['sun'], moon: ['moon'], star: ['star'], cloud: ['cloud'], rain: ['rain', 'cloud'], rainbow: ['rainbow'], lightning: ['lightning'],
  mountain: ['mountain', 'hill'], ocean: ['water', 'hill', 'horizon'], river: ['water', 'path', 'horizon'], grass: ['grass'], tree: ['tree', 'conifer'], 'palm-tree': ['palm', 'tree'], flower: ['flower'], mushroom: ['mushroom'],
  house: ['house'], church: ['house', 'castle'], castle: ['castle'], bridge: ['bridge'], fence: ['fence'],
  sailboat: ['boat'], car: ['car'], bicycle: ['bicycle'], airplane: ['airplane'], 'hot-air-balloon': ['balloon'],
  face: ['face'], 'smiley-face': ['face'], 'the-mona-lisa': ['face', 'figure'], eye: ['eye'], cat: ['cat'], dog: ['dog'], bird: ['bird'], fish: ['fish'], butterfly: ['butterfly'], snowman: ['snowman'],
  apple: ['apple'], vase: ['vase'], 'house-plant': ['flower', 'vase'], candle: ['candle'], cup: ['cup'], 'wine-glass': ['cup'], guitar: ['guitar'], umbrella: ['umbrella'],
  rabbit: ['rabbit'], horse: ['horse'], cow: ['cow'], 'teddy-bear': ['bear'], elephant: ['elephant'], duck: ['duck'], snail: ['snail'],
  chair: ['chair'], table: ['table'], tent: ['tent'], campfire: ['campfire'], cake: ['cake'], 'ice-cream': ['icecream'],
}
