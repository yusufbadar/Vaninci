/**
 * Lines gone over twice. Many people draw a line, do not trust it and draw it again on top: for us that is one line.
 * Only a stroke of the same crayon counts, and only if nearly all of it runs along what is there already.
 */
import type { Ink } from './clean.ts'

/** Distances measured in one drawing at most. An ordinary one needs a hundredth of it. */
const BUDGET = 4e6

/** How far beside the first line the second may run: a pen's width and a little for the hand, less in small drawings. */
const reach = (k: Ink) => Math.min(5 + k.mark.s / 2, 10, 0.1 * k.geo.diag)

/** The last few drawings and what was found in them, so that in a growing one only the newest stroke has to be compared. */
const recent: { inks: Ink[]; on: Map<number, Ink[]>; left: number }[] = []

/** The strokes, by their place in the list, that only repeat others. */
export function again(inks: readonly Ink[]): Set<number> {
  const old = recent.filter((r) => r.inks.length <= inks.length && r.inks.every((k, i) => k === inks[i])).sort((a, b) => b.inks.length - a.inks.length)[0]
  /** the repeats, and what they repeat */
  const on = new Map(old?.on)
  let left = old?.left ?? BUDGET

  /** The strokes that `a` runs along with at least so much of its length; none if it does not, or if it keeps to one side of them like the next string of a guitar. */
  const along = (a: Ink, others: Ink[], t: number, enough: number): Ink[] => {
    const p = a.pts, n = p.length / 2, step = Math.max(1, Math.floor(n / 40)), hits = new Map<Ink, number>(), order = [n >> 1, 0, n - 1]
    for (let i = step; i < n - 1; i += step) order.push(i)
    let missed = 0, side = 0, off = 0
    for (const i of order) {
      const x = p[i * 2]!, y = p[i * 2 + 1]!, i0 = Math.max(0, i - 1) * 2, i1 = Math.min(n - 1, i + 1) * 2, tx = p[i1]! - p[i0]!, ty = p[i1 + 1]! - p[i0 + 1]!, L = Math.hypot(tx, ty) || 1
      // samples lie six apart, so the nearest one is up to three further along
      let best = t * t + 9, hit: Ink | null = null, v = 0
      for (const b of others) {
        if (x < b.box.x - t || y < b.box.y - t || x > b.box.x + b.box.w + t || y > b.box.y + b.box.h + t) continue
        const q = b.pts
        left -= q.length / 2
        for (let j = 0; j < q.length; j += 2) { const dx = q[j]! - x, dy = q[j + 1]! - y, d = dx * dx + dy * dy; if (d < best) { best = d; hit = b; v = (tx * dy - ty * dx) / L } }
      }
      if (hit) { hits.set(hit, (hits.get(hit) ?? 0) + 1); side += v; off += Math.abs(v) } else if (++missed > (1 - enough) * order.length) return []
    }
    const m = order.length - missed
    return Math.abs(side) > 3.5 * m && Math.abs(side) > 0.85 * off ? [] : [...hits].filter(([, k]) => k > 0.1 * order.length).map(([b]) => b)
  }
  const meets = (a: Ink, b: Ink, t: number) => b.thin && !b.wash && a.mark.c === b.mark.c && a.box.x < b.box.x + b.box.w + t && b.box.x < a.box.x + a.box.w + t && a.box.y < b.box.y + b.box.h + t && b.box.y < a.box.y + a.box.h + t

  for (let i = Math.max(1, old?.inks.length ?? 0); i < inks.length && left > 0; i++) {
    const a = inks[i]!, t = reach(a)
    if (!a.thin || a.wash || a.geo.diag < 24) continue
    const before: number[] = []
    for (let j = 0; j < i; j++) if (!on.has(j) && meets(a, inks[j]!, t)) before.push(j)
    const by = before.length ? along(a, before.map((j) => inks[j]!), t, 0.94) : []
    if (by.length) { on.set(i, by); continue }
    // or it is the first try that was gone over, by a longer line
    for (const j of before) { const b = inks[j]!, one = left > 0 && b.geo.diag >= 24 && b.geo.len < a.geo.len ? along(b, [a], reach(b), 0.94) : []; if (one.length) on.set(j, one) }
  }
  recent.unshift({ inks: inks.slice(), on: new Map(on), left })
  recent.length = Math.min(recent.length, 4)
  // a short stroke along a long one may be anything, like the floor of a house on the ground; a second pass goes over most of the first
  const over = new Map<Ink, number[]>()
  for (const [i, by] of on) for (const b of by) { const l = over.get(b); if (l) l.push(i); else over.set(b, [i]) }
  for (const [first, more] of over) {
    const now = more.filter((i) => on.has(i))
    if (now.length && !along(first, now.map((i) => inks[i]!), reach(first), 0.5).length) for (const i of now) on.delete(i)
  }
  return new Set(on.keys())
}
