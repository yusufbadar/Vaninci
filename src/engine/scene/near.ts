/**
 * How closely strokes hang together. Every pair is measured once and remembered, so in a growing drawing only the newest
 * stroke's pairs are new; and only as much of a pair is measured as the answer needs.
 */
import { holds, midX, midY, type Geo } from './geom.ts'
import { ray } from './group.ts'

/** Loops hold what is inside them, also when they are not quite shut. */
const ring = (g: Geo) => g.closed || (g.gap < 0.3 && g.circ > 0.35)

/** The only answers there are. Their places in this list are what is remembered; 0 is for "not measured yet". */
const ANSWERS = [NaN, 0, 0.1, 0.35, 0.5, 0.7, 1]
const STRANGERS = 1, BESIDE = 2, CROSSING = 3, INSIDE = 4, ONE_END = 5, TWO_ENDS = 6

/** Samples are looked at in runs of this many, each with a box round it: most runs are too far away to matter. */
const RUN = 8

/** Strokes in one row of numbers, in the order they were first seen. */
class Rows {
  readonly place = new WeakMap<Geo, number>()
  count = 0
  private x = new Float64Array(4096)
  private y = new Float64Array(4096)
  /** where a stroke's samples begin; one more entry than there are strokes */
  private at = new Int32Array(257)
  /** left, top, right, bottom, diagonal */
  private frame = new Float64Array(256 * 5)
  private runs = new Float64Array(4096)
  /** where a stroke's runs begin */
  private runAt = new Int32Array(257)
  private readonly geos: Geo[] = []
  /** what is known of each pair: for stroke i a row with one entry for each stroke before it */
  known = new Uint8Array(1 << 12)
  /** for a round loop: which way every other stroke points away from it, plus 2; 0 is for "not asked yet" */
  private readonly fans = new Map<number, Uint8Array>()

  add(g: Geo): number {
    const i = this.count++, from = this.at[i]!, to = from + g.n, first = this.runAt[i]!, n = Math.ceil(g.n / RUN)
    this.place.set(g, i)
    this.geos.push(g)
    if (this.at.length <= i + 1) { this.at = grown(this.at, i + 2); this.runAt = grown(this.runAt, i + 2) }
    if (this.x.length < to) { this.x = grown(this.x, to); this.y = grown(this.y, to) }
    if (this.runs.length < (first + n) * 4) this.runs = grown(this.runs, (first + n) * 4)
    if (this.frame.length < (i + 1) * 5) this.frame = grown(this.frame, (i + 1) * 5)
    if (this.known.length < ((i + 1) * i) / 2) this.known = grown(this.known, ((i + 1) * i) / 2)
    this.at[i + 1] = to
    this.runAt[i + 1] = first + n
    this.x.set(g.n === g.x.length ? g.x : g.x.subarray(0, g.n), from)
    this.y.set(g.n === g.y.length ? g.y : g.y.subarray(0, g.n), from)
    this.frame.set([g.box[0], g.box[1], g.box[2], g.box[3], g.diag], i * 5)
    for (let r = 0; r < n; r++) {
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
      for (let k = r * RUN; k < g.n && k < (r + 1) * RUN; k++) { const x = g.x[k]!, y = g.y[k]!; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y }
      this.runs.set([x0, y0, x1, y1], (first + r) * 4)
    }
    return i
  }

  /** Which of eight ways stroke b points away from loop a, or -1. */
  ray(a: number, b: number): number {
    let fan = this.fans.get(a)
    if (!fan || fan.length <= b) this.fans.set(a, (fan = grown(fan ?? new Uint8Array(0), this.count)))
    return (fan[b] ||= ray(this.geos[b]!, this.geos[a]!) + 2) - 2
  }

  /** Is any sample of stroke b closer to a point than the square root of `t`? */
  private meets(px: number, py: number, b: number, t: number): boolean {
    const { x, y, runs } = this, from = this.at[b]!, to = this.at[b + 1]!
    for (let r = this.runAt[b]!, k = from; k < to; r++, k += RUN) {
      const o = r * 4, dx = px < runs[o]! ? runs[o]! - px : px > runs[o + 2]! ? px - runs[o + 2]! : 0, dy = py < runs[o + 1]! ? runs[o + 1]! - py : py > runs[o + 3]! ? py - runs[o + 3]! : 0
      if (dx * dx + dy * dy >= t) continue
      for (let j = k, e = Math.min(to, k + RUN); j < e; j++) { const ex = px - x[j]!, ey = py - y[j]!; if (ex * ex + ey * ey < t) return true }
    }
    return false
  }

  /** The answer for stroke a and the earlier stroke b. */
  measure(a: number, b: number): number {
    const f = this.frame, i = a * 5, j = b * 5, lim = Math.max(8, Math.min(45, 0.2 * Math.max(f[i + 4]!, f[j + 4]!)))
    if (f[i]! - f[j + 2]! > lim || f[j]! - f[i + 2]! > lim || f[i + 1]! - f[j + 3]! > lim || f[j + 1]! - f[i + 3]! > lim) return STRANGERS
    const A = this.geos[a]!, B = this.geos[b]!, [big, small] = A.diag > B.diag ? [A, B] : [B, A], tight = Math.max(6, Math.min(16, 0.06 * small.diag)), t = tight * tight, { x, y, at } = this
    // ends that arrive somewhere settle it
    let n = 0
    if (!A.closed) n = +this.meets(x[at[a]!]!, y[at[a]!]!, b, t) + +this.meets(x[at[a + 1]! - 1]!, y[at[a + 1]! - 1]!, b, t)
    if (n < 2 && !B.closed) n += +this.meets(x[at[b]!]!, y[at[b]!]!, a, t) + +this.meets(x[at[b + 1]! - 1]!, y[at[b + 1]! - 1]!, a, t)
    if (n) return n > 1 ? TWO_ENDS : ONE_END
    return ring(big) && holds(big, midX(small), midY(small)) ? INSIDE : this.passing(a, b, t, lim * lim)
  }

  /** Two strokes that end nowhere near one another: do they cross (closer than the root of `t`), run side by side (`l`), or neither? */
  private passing(a: number, b: number, t: number, l: number): number {
    const { x, y, runs } = this, a1 = this.at[a + 1]!, b1 = this.at[b + 1]!
    let beside = false
    for (let r = this.runAt[a]!, i0 = this.at[a]!; i0 < a1; r++, i0 += RUN) for (let q = this.runAt[b]!, j0 = this.at[b]!; j0 < b1; q++, j0 += RUN) {
      const u = r * 4, v = q * 4, dx = Math.max(0, runs[u]! - runs[v + 2]!, runs[v]! - runs[u + 2]!), dy = Math.max(0, runs[u + 1]! - runs[v + 3]!, runs[v + 1]! - runs[u + 3]!), d = dx * dx + dy * dy
      if (d >= (beside ? t : l)) continue
      for (let i = i0, ie = Math.min(a1, i0 + RUN); i < ie; i++) {
        const px = x[i]!, py = y[i]!
        for (let j = j0, je = Math.min(b1, j0 + RUN); j < je; j++) { const ex = px - x[j]!, ey = py - y[j]!, e = ex * ex + ey * ey; if (e < l) { if (e < t) return CROSSING; beside = true } }
      }
    }
    return beside ? BESIDE : STRANGERS
  }
}

function grown<T extends Int32Array | Float64Array | Uint8Array>(a: T, need: number): T {
  const b = new (a.constructor as new (n: number) => T)(Math.max(need, a.length * 2))
  b.set(a)
  return b
}

let rows = new Rows()

/**
 * Tells `tie` of every pair of strokes that hang together (i later than j, in the order of the list) and how closely:
 * 0.1 side by side, 0.35 touching or crossing, 0.5 one inside the other, and up to 1 when one ends on the other, which
 * is how the parts of one thing are drawn. Strangers are not mentioned. Hands back who tells of two of them which of eight
 * ways the second points away from the first, a loop, like a ray from a sun; -1 if it does not.
 */
export function bonds(geos: readonly Geo[], tie: (i: number, j: number, bond: number) => void): (hub: number, k: number) => number {
  // strokes that were undone are forgotten once they are in the majority
  if (rows.count > 2 * geos.length + 600) rows = kept(geos)
  const ids = geos.map((g) => rows.place.get(g) ?? rows.add(g)), { known } = rows
  for (let i = 1; i < ids.length; i++) {
    const a = ids[i]!, row = (a * (a - 1)) / 2
    for (let j = 0; j < i; j++) {
      const b = ids[j]!, at = b < a ? row + b : (b * (b - 1)) / 2 + a, v = a === b ? rows.measure(a, b) : known[at] || (known[at] = rows.measure(a, b))
      if (v > STRANGERS) tie(i, j, ANSWERS[v]!)
    }
  }
  const mine = rows
  return (hub, k) => mine.ray(ids[hub]!, ids[k]!)
}

/** The same strokes in new rows, with all that is known of them. */
function kept(geos: readonly Geo[]): Rows {
  const next = new Rows(), was: number[] = []
  for (const g of new Set(geos)) { const i = rows.place.get(g); if (i !== undefined) { next.add(g); was.push(i) } }
  for (let i = 1; i < was.length; i++) for (let j = 0; j < i; j++) { const a = Math.max(was[i]!, was[j]!), b = Math.min(was[i]!, was[j]!); next.known[(i * (i - 1)) / 2 + j] = rows.known[(a * (a - 1)) / 2 + b]! }
  return next
}
