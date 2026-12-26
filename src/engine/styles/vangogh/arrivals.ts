/**
 * Lights come and go while the visitor draws. A new halo is painted in dab by dab over two thirds of a second, and
 * one that lost its light dries out, so nothing ever pops. The clock is the wall's: the painter keeps painting for
 * 0.9 seconds after a change, which covers both.
 */
import type { Light, Scene } from '../../types.ts'

export const GROW = 700, DRY = 500
interface Known { x: number; y: number; kind: Light['kind']; born: number; dabs: number[] }
export interface Arrivals { known: Known[]; gone: { dabs: number[]; at: number }[] }

const books = new Map<string, Arrivals>()
/** the empty board: a first mark brings its own luck, and the lights of the blank canvas hand over to the new ones */
let blank: { mode: string; book: Arrivals } | null = null
/** One book per drawing and mode, so that a thumbnail rendered in between does not disturb the picture on the easel. */
export function bookOf(scene: Scene, mode: string): Arrivals {
  const key = `${scene.seed}:${mode}`
  let b = books.get(key)
  if (!b) { if (books.size > 12) books.clear(); books.set(key, (b = { known: blank?.mode === mode ? [...blank.book.known] : [], gone: [] })) }
  if (scene.mood === 'empty') blank = { mode, book: b }
  return b
}

/** Find this light among those of the last picture, or enter it as newly born. */
export function meet(book: Arrivals, before: Known[], l: Light, now: number): Known {
  const i = before.findIndex((k) => k.kind === l.kind && Math.hypot(k.x - l.x, k.y - l.y) < l.r + 60), old = i >= 0 ? before.splice(i, 1)[0]! : null
  const k: Known = { x: l.x, y: l.y, kind: l.kind, born: old?.born ?? now, dabs: [] }
  book.known.push(k)
  return k
}
