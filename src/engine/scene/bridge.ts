/**
 * An outline in several strokes whose ends do not quite meet: a cloud in five arcs, a loaf in three. To the eye it is closed,
 * so its gaps are bridged, half from either side.
 */
import type { Mark } from '../types.ts'
import type { Ink } from './clean.ts'
import { holds, measure, type Geo } from './geom.ts'

/** So many loose lines at most are looked at: more of them are grass or rain. */
const MOST = 40
type End = { i: number; last: boolean; x: number; y: number }

/** Lines inside a thing and lines well outside it never make one outline: the stripes of a bee and its feelers. */
function torn(ring: Ink[], solid: readonly Geo[]): boolean {
  return solid.some((s) => {
    let inside = 0, outside = 0
    for (const k of ring) {
      const h = Math.floor(k.pts.length / 4) * 2, x = k.pts[h]!, y = k.pts[h + 1]!
      if (holds(s, x, y)) inside++
      else if (s.x.every((v, i) => Math.hypot(v - x, s.y[i]! - y) > 0.06 * s.diag)) outside++
    }
    return inside > 1 && outside > 0
  })
}

/** Rings made of these lines: which end goes to which. */
function rings(inks: readonly Ink[], loose: readonly number[]): [End, End][][] {
  const own = loose.filter((i) => { const k = inks[i]!; return !k.closed && k.thin && k.geo.diag > 24 && k.geo.gap > 0.2 }), ends: End[] = own.flatMap((i) => { const p = inks[i]!.pts, n = p.length; return [{ i, last: false, x: p[0]!, y: p[1]! }, { i, last: true, x: p[n - 2]!, y: p[n - 1]! }] })
  if (own.length < 2 || own.length > MOST) return []
  const links: [number, number, number][] = [], mate = new Map<number, number>(), out: [End, End][][] = [], seen = new Set<number>()
  for (let a = 0; a < ends.length; a++) for (let b = (a | 1) + 1; b < ends.length; b++) {
    const d = Math.hypot(ends[a]!.x - ends[b]!.x, ends[a]!.y - ends[b]!.y), A = inks[ends[a]!.i]!.geo.diag, B = inks[ends[b]!.i]!.geo.diag
    if (d < 0.5 * Math.min(A, B) + 0.06 * Math.max(A, B)) links.push([d, a, b])
  }
  for (const [, a, b] of links.sort((p, q) => p[0] - q[0])) if (!mate.has(a) && !mate.has(b)) { mate.set(a, b); mate.set(b, a) }
  const solid = inks.filter((k) => k.closed && k.geo.diag > 60).map((k) => k.geo)
  for (let s = 0; s < ends.length; s += 2) {
    if (seen.has(s)) continue
    const pairs: [End, End][] = [], x: number[] = [], y: number[] = []
    let at = s, gaps = 0, wide = 0
    for (let n = 0; n < own.length; n++) {
      seen.add(at & ~1)
      const p = inks[ends[at]!.i]!.pts, m = p.length / 2, back = (at & 1) === 1
      for (let k = 0; k < m; k++) { const q = back ? m - 1 - k : k; x.push(p[q * 2]!); y.push(p[q * 2 + 1]!) }
      const next = mate.get(at ^ 1)
      if (next === undefined) { pairs.length = 0; break }
      const a = ends[at ^ 1]!, b = ends[next]!, d = Math.hypot(a.x - b.x, a.y - b.y)
      pairs.push([a, b]); gaps += d; wide = Math.max(wide, d)
      if ((next & ~1) === (s & ~1)) break
      at = next
      if (seen.has(at & ~1)) { pairs.length = 0; break }
    }
    if (pairs.length < 2) continue
    // round it goes, and most of the way there is a line
    const g = measure(x, y)
    if (g.diag > 60 && wide < 0.16 * g.diag && gaps < 0.3 * g.len && Math.abs(g.turn) > 4.4 && g.hullA > 0.3 * g.w * g.h && g.solid > 0.55 && !torn([...new Set(pairs.flatMap(([a, b]) => [inks[a.i]!, inks[b.i]!]))], solid)) out.push(pairs)
  }
  return out
}

const twins = new WeakMap<Mark, Map<string, Mark>>()
/** The same stroke with its ends led on to these points. */
function longer(m: Mark, first: End | undefined, last: End | undefined): Mark {
  const key = [first?.x, first?.y, last?.x, last?.y].map((v) => (v === undefined ? '' : v.toFixed(1))).join(), kept = twins.get(m) ?? new Map<string, Mark>()
  let t = kept.get(key)
  if (!t) {
    const n = m.p.length
    kept.set(key, (t = { ...m, p: [...(first ? [first.x, first.y, m.p[2]!] : []), ...m.p, ...(last ? [last.x, last.y, m.p[n - 1]!] : [])] }))
    twins.set(m, kept)
  }
  return t
}

/** The drawing with such outlines closed, or null if there are none. `loose` holds the lines it may take, `want` picks among the rings. */
export function bridged(marks: readonly Mark[], inks: readonly Ink[], loose: readonly number[], want: (ring: number[]) => boolean = () => true): { marks: Mark[]; rings: number[][] } | null {
  const of = (pairs: [End, End][]) => [...new Set(pairs.flatMap(([a, b]) => [a.i, b.i]))], all = rings(inks, loose).filter((pairs) => want(of(pairs)))
  if (!all.length) return null
  const to = new Map<number, { first?: End; last?: End }>()
  for (const pairs of all) for (const [a, b] of pairs) { const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; for (const e of [a, b]) to.set(e.i, { ...to.get(e.i), [e.last ? 'last' : 'first']: mid }) }
  return { marks: marks.map((m, i) => { const t = to.get(i); return t ? longer(m, t.first, t.last) : m }), rings: all.map(of) }
}
