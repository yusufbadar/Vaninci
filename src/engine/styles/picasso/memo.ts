/**
 * While a line grows under the pen, everything else on the board is as it was a moment ago. What was painted of that is
 * kept, one picture for each hand, and only the new line is laid on top. The kept part never sees that line, so a kept
 * picture and a fresh one are the same picture.
 */
import type { CleanStroke, Composition, Fill, Scene } from '../../types.ts'
import type { Look } from '../../style.ts'
import { alone } from '../../compose.ts'

/** What stands, and the lines at the end of the list that belong to nothing yet. */
export function parted(given: Scene): [stands: Scene, growing: CleanStroke[]] {
  const all = given.strokes
  let n = all.length
  while (n > 0) { const q = all[n - 1]!; if (q.object >= 0 || !q.thin || q.tool === 'eraser' || q.role) break; n-- }
  return n === all.length ? [given, []] : [{ ...given, strokes: all.slice(0, n) }, all.slice(n)]
}

const twins = <T>(a: readonly T[], b: readonly T[]) => a.length === b.length && a.every((v, i) => v === b[i])
/** Whether somebody else built the same things: a builder that arrives late changes them although the drawing is the same. */
function sameThings(a: readonly Fill[], b: readonly Fill[]): boolean {
  const p = a.filter((f) => f.object !== undefined), q = b.filter((f) => f.object !== undefined)
  return p.length === q.length && p.every((f, i) => { const g = q[i]!; return f === g || (f.object === g.object && f.mat === g.mat && f.paths.length === g.paths.length && f.paths[0]?.length === g.paths[0]?.length) })
}

/** What the shared builders make, all of it or one thing by itself. */
export interface Lent extends Composition { alone?(at: number): readonly Fill[] | null }

export class Memory<T> {
  /** `leans`: whether anything the shared builders made was looked at for it */
  private last: { scene: Scene; look: Look; seed: number; base: Composition; leans: boolean; made: T } | null = null

  /** Whether nothing in what stands has changed since last time. */
  knows(scene: Scene, look: Look, seed: number, base: Composition): boolean {
    const z = this.last, a = z?.scene
    return !!z && !!a && z.look === look && z.seed === seed && a.mood === scene.mood && a.night === scene.night && a.horizon === scene.horizon && a.horizonDrawn === scene.horizonDrawn && a.imagination === scene.imagination && twins(a.key, scene.key) && twins(a.objects, scene.objects) && twins(a.strokes, scene.strokes) && (!z.leans || (sameThings(z.base.fills, base.fills) && sameThings(z.base.over, base.over)))
  }

  /**
   * Whether this is to be composed at once: the pen is on the paper, or nothing has changed. If not, there is a frame for it to come, and
   * whatever the last picture needed of the shared builders is made now, while the drawing is read, or that frame would have both to do.
   */
  ready(given: Scene, stands: Scene, look: Look, seed: number, base: Composition): { now: boolean; anew: boolean } {
    const anew = !this.knows(stands, look, seed, base), now = !!given.live || !anew
    if (!now && this.last?.leans) void base.fills
    return { now, anew }
  }

  /** The picture of what stands: the one from last time as long as nothing in it has changed. */
  of(scene: Scene, look: Look, seed: number, base: Composition, make: (base: Lent) => T): T {
    if (this.last && this.knows(scene, look, seed, base)) return this.last.made
    this.last = null
    let leans = false
    const lent = () => { leans = true; return base }, made = make({ get fills() { return lent().fills }, get lines() { return lent().lines }, get over() { return lent().over }, alone: alone(scene, look) })
    this.last = { scene, look, seed, base, leans, made }
    return made
  }
}
