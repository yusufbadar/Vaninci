/**
 * While a stroke grows, all the others lie where they lay. What was found out about one of them holds until something changes that
 * touches it: the ledger compares the shapes of this picture with those of the last one and knows where that is. The answers are the
 * same as without it, they only come sooner.
 */
import type { CleanStroke, Path } from '../../types.ts'
import { boxOf, girth, type Four } from './shapes.ts'

/** `tag` is all else an answer may hang on */
export interface Shape { tag: string; b: Four; paths: readonly { p: Path; b: Four }[] }
/** stands for a shape through all pictures in which it stays the same */
export interface Slot<T> { at: T }

/** Finished outlines keep their identity, and with it their box and their thickness. */
const boxes = new WeakMap<Path, Four>(), thick = new WeakMap<Path, number>()
export const hull = (p: Path): Four => { let b = boxes.get(p); if (!b) boxes.set(p, (b = boxOf({ paths: [p] }))); return b }
export const breadthOf = (p: Path): number => { let g = thick.get(p); if (g === undefined) thick.set(p, (g = girth(p))); return g }
export const hulls = (paths: readonly Path[]) => paths.map((p) => ({ p, b: hull(p) }))
export const round = (parts: readonly { b: Four }[]): Four => { const o: Four = [1e9, 1e9, -1e9, -1e9]; for (const { b } of parts) { o[0] = Math.min(o[0], b[0]); o[1] = Math.min(o[1], b[1]); o[2] = Math.max(o[2], b[2]); o[3] = Math.max(o[3], b[3]) } return o }

const same = (a: Path, b: Path) => { if (a === b) return true; if (a.length !== b.length) return false; for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false; return true }
const alike = (a: Shape, b: Shape) => a.tag === b.tag && a.paths.length === b.paths.length && a.paths.every(({ p }, k) => same(p, b.paths[k]!.p))

/** When a stroke ends the drawing is read anew: each stroke is another object then, with the same points. */
interface Known<R> { s: CleanStroke; r: R }
const known = <R>(k: Known<R> | undefined, s: CleanStroke) => (k && (k.s === s || (k.s.closed === s.closed && k.s.box.w === s.box.w && k.s.box.h === s.box.h)) ? k : undefined)

/** `reach`: how far from a stroke a shape may lie and still matter to it. An answer must hang on nothing but the stroke and the shapes within reach, and names them by their slots. */
export class Ledger<T extends Shape, R> {
  slots: Slot<T>[] = []
  private news: Four[] = []
  private old = new Map<Path, Known<R>>()
  private now = new Map<Path, Known<R>>()
  private readonly reach: number
  constructor(reach: number) { this.reach = reach }
  open(shapes: readonly T[]): this {
    const was = this.slots, m = was.length, n = shapes.length; let a = 0, z = 0
    while (a < m && a < n && alike(was[a]!.at, shapes[a]!)) a++
    while (z < m - a && z < n - a && alike(was[m - 1 - z]!.at, shapes[n - 1 - z]!)) z++
    this.news = [...was.slice(a, m - z).map((s) => s.at.b), ...shapes.slice(a, n - z).map((s) => s.b)]
    this.slots = shapes.map((at, k) => { const s = k < a ? was[k]! : k >= n - z ? was[m - n + k]! : { at }; s.at = at; return s })
    this.old = this.now; this.now = new Map() // who is not asked about for a whole picture is forgotten
    return this
  }
  near(s: CleanStroke): Slot<T>[] { const b = hull(s.pts); return this.slots.filter((q) => this.meet(q.at.b, b)) }
  ask(s: CleanStroke, find: () => R): R {
    let k = known(this.now.get(s.pts), s); if (k) return k.r
    k = known(this.old.get(s.pts), s)
    if (k) { const b = hull(s.pts); if (this.news.some((q) => this.meet(q, b))) k = undefined }
    this.now.set(s.pts, (k ??= { s, r: find() })); return k.r
  }
  private meet(a: Four, b: Four) { const d = this.reach; return a[0] < b[2] + d && a[2] > b[0] - d && a[1] < b[3] + d && a[3] > b[1] - d }
}

/** what hangs on a stroke alone is found out once */
export function once<R>(find: (s: CleanStroke) => R): (s: CleanStroke) => R {
  const all = new WeakMap<Path, Known<R>>()
  return (s) => { let k = known(all.get(s.pts), s); if (!k) all.set(s.pts, (k = { s, r: find(s) })); return k.r }
}
