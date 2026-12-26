/**
 * What is on the paper, what was on it before, and how much more a shared drawing can carry.
 * Marks never change once they are finished, so a state is just a list of them.
 */
import { decode, encode, inkOf, LIMITS, pack, simplify } from '../engine/codec.ts'
import type { Mark } from '../engine/types.ts'
import { HALF } from './raster.ts'

export const STEPS = 300

export interface Can { undo: boolean; redo: boolean; empty: boolean }

export class History {
  private states: (readonly Mark[])[] = [[]]
  private at = 0

  get marks(): readonly Mark[] { return this.states[this.at]! }
  get can(): Can { return { undo: this.at > 0, redo: this.at < this.states.length - 1, empty: !this.marks.length } }

  push(marks: readonly Mark[]) {
    this.states.length = this.at + 1
    this.states.push(marks)
    if (this.at < STEPS) this.at++; else this.states.shift()
  }
  undo(): boolean { if (!this.can.undo) return false; this.at--; return true }
  redo(): boolean { if (!this.can.redo) return false; this.at++; return true }
  reset(marks: readonly Mark[]) { this.states = [marks]; this.at = 0 }
  /** A whole drawing. It takes the place of a blank sheet; anything else stays one step back. */
  lay(marks: readonly Mark[]) { if (this.marks.length) this.push(marks); else { this.states.length = this.at; this.states.push(marks) } }
  /** Drawings from before, the oldest first, go under all there is: Undo comes to them last. */
  under(states: readonly (readonly Mark[])[]) { this.states.unshift(...states); this.at += states.length }
  /** Back to an earlier moment, as if nothing had happened since. */
  forget(since: readonly Mark[]) {
    const i = this.states.lastIndexOf(since)
    if (i >= 0) this.states.length = (this.at = i) + 1
  }

  /** How many steps away the moment is when the paper held exactly this list. */
  far(marks: readonly Mark[]): number {
    const i = this.states.indexOf(marks)
    return i < 0 ? Infinity : Math.abs(i - this.at)
  }
}

/* ------------------------------------------------------------------ finishing a stroke */

/** Fine enough that nobody sees the raw stroke turn into the kept one. */
const FINE = 0.25

/** What the next mark may cost. `ink` is how far the pen may travel, in board units. */
export interface Terms { tolerance: number; points: number; text: number; ink: number }
export const FREE: Terms = { tolerance: FINE, points: Infinity, text: Infinity, ink: Infinity }

function thin(m: Mark, tolerance: number): number[] {
  // every point of a spray is a burst of dots, not a bend in a line
  if (m.t === 'spray') { const every = Math.max(1, Math.round(tolerance / 2)); return m.p.filter((_, i) => Math.floor(i / 3) % every === 0 || i >= m.p.length - 3) }
  // simplify() takes a weight for eight units of width; in a broad stroke it is more
  const half = HALF[m.t], more = half ? Math.max(1, ((half(1) - half(0)) * m.s) / 8) : 1, weigh = (p: number[], by: number) => (by === 1 ? p : p.map((v, i) => (i % 3 === 2 ? v * by : v)))
  const out: number[] = [], p = weigh(m.p, more)
  // a point given twice is where a pencil turned back; it has to survive, so each run is thinned by itself
  for (let a = 0, i = 3; i <= p.length; i += 3) {
    if (i < p.length && (p[i] !== p[i - 3] || p[i + 1] !== p[i - 2])) continue
    out.push(...simplify(p.slice(a, i), tolerance))
    a = i
  }
  return weigh(out, 1 / more)
}

/**
 * The mark as everyone will see it: thinned, and rounded exactly as the shared copy is, so that what is
 * painted here is what is painted there. Coarser when it has to be, and when even that is too much, as much
 * of its beginning as there is room for.
 */
export function settle(m: Mark, terms: Terms = FREE): Mark {
  const kept = (p: number[]) => decode(encode({ v: 1, marks: [{ ...m, p }] }), { ...LIMITS, points: Infinity, ink: Infinity, paint: Infinity }).marks[0]!
  const fits = (out: Mark) => out.p.length / 3 <= terms.points && weigh(out) <= terms.text && inkOf(out) <= terms.ink
  let p: number[] = []
  for (let { tolerance } = terms; tolerance < 9; tolerance *= 2) {
    const out = kept(p = thin(m, tolerance))
    if (fits(out)) return out
  }
  let n = 1
  for (let step = 2 ** Math.floor(Math.log2(p.length / 3)); step >= 1; step /= 2) if ((n + step) * 3 <= p.length && fits(kept(p.slice(0, (n + step) * 3)))) n += step
  return kept(p.slice(0, n * 3))
}

/* ------------------------------------------------------------------ how much fits */

/** Finished marks never change: each is measured once. */
function once(measure: (m: Mark) => number) {
  const known = new WeakMap<Mark, number>()
  return (m: Mark): number => { let v = known.get(m); if (v === undefined) known.set(m, v = measure(m)); return v }
}
/** Characters a mark adds to a link when nothing about it packs well. */
const weigh = once((m) => Math.ceil((encode({ v: 1, marks: [m] }).length * 4) / 3))
const way = once(inkOf)
/** Adding to a packed text can cost a little more than the addition itself. */
const TEXT = LIMITS.text * 0.97

/** Keeps a drawing small enough for a link and for the gallery (LIMITS in codec.ts). */
export class Room {
  private known: { marks: readonly Mark[]; text: number } = { marks: [], text: 0 }

  left(marks: readonly Mark[]) {
    const { known } = this, same = known.marks.length <= marks.length && known.marks.every((m, i) => m === marks[i])
    let { points, ink, paint, fills } = LIMITS, guess = 0
    marks.forEach((m, i) => { points -= m.p.length / 3; ink -= way(m); paint -= way(m) * m.s; if (m.t === 'fill') fills--; if (!same || i >= known.marks.length) guess += weigh(m) })
    return { points, ink, paint, fills, text: TEXT - guess - (same ? known.text : 0), guess }
  }

  /** Terms for the next `count` marks, or null when the drawing is full. Past the middle, strokes are kept more and more coarsely. */
  next(marks: readonly Mark[], count = 1, { size = 1, fill = false } = {}): Terms | null {
    const { points, text, fills, ...left } = this.left(marks), free = Math.min(points / LIMITS.points, text / TEXT), ink = Math.min(left.ink, left.paint / size)
    // whatever may be begun can be finished: a shape as far off the paper on all sides as a mark can go always fits
    if (marks.length + count > LIMITS.marks || points < 200 * count || text < 800 * count || (fill ? fills < count : ink < 5600 * count)) return null
    return { tolerance: FINE * Math.min(8, Math.max(1, 0.7 / free)), points: Math.floor(points / count), text: text / count, ink: ink / count }
  }

  /** Replace guesses by the truth once they add up to more than `slack` characters. */
  async measure(marks: readonly Mark[], slack = 0) {
    if (this.left(marks).guess > slack) this.known = { marks, text: (await pack({ v: 1, marks: [...marks] })).length }
  }
}
