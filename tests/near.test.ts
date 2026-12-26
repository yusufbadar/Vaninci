import { describe, expect, it } from 'vitest'
import { inkOf } from '../src/engine/scene/clean.ts'
import { holds, midX, midY, type Geo } from '../src/engine/scene/geom.ts'
import { bonds } from '../src/engine/scene/near.ts'
import type { Mark } from '../src/engine/types.ts'
import { people } from './fixtures/people.ts'

/** What a bond is, word for word: every sample of the one stroke against every sample of the other. */
const ring = (g: Geo) => g.closed || (g.gap < 0.3 && g.circ > 0.35)
function plain(a: Geo, b: Geo): number {
  const [big, small] = a.diag > b.diag ? [a, b] : [b, a], lim = Math.max(8, Math.min(45, 0.2 * big.diag)), tight = Math.max(6, Math.min(16, 0.06 * small.diag))
  if (a.box[0] - b.box[2] > lim || b.box[0] - a.box[2] > lim || a.box[1] - b.box[3] > lim || b.box[1] - a.box[3] > lim) return 0
  const least = (g: Geo, i: number, h: Geo) => { let d = Infinity; for (let j = 0; j < h.n; j++) d = Math.min(d, (g.x[i]! - h.x[j]!) ** 2 + (g.y[i]! - h.y[j]!) ** 2); return d }
  let near = Infinity
  for (let i = 0; i < a.n; i++) near = Math.min(near, least(a, i, b))
  const t = tight * tight, ends = (g: Geo, h: Geo) => (g.closed ? 0 : +(least(g, 0, h) < t) + +(least(g, g.n - 1, h) < t)), n = ends(a, b) + ends(b, a)
  const touch = n > 1 ? 1 : n ? 0.7 : near < t ? 0.35 : near < lim * lim ? 0.1 : 0
  return ring(big) && holds(big, midX(small), midY(small)) ? Math.max(0.5, touch) : touch
}

const said = (geos: Geo[]) => { const out: string[] = []; bonds(geos, (i, j, v) => out.push(`${i} ${j} ${v}`)); return out }
const meant = (geos: Geo[]) => { const out: string[] = []; geos.forEach((a, i) => geos.slice(0, i).forEach((b, j) => { const v = plain(a, b); if (v) out.push(`${i} ${j} ${v}`) })); return out }

/** Strokes all over the place: short and long, straight and curled, open and shut. */
function scribble(count: number, seed: number): Mark[] {
  const rnd = () => { seed = (seed * 48271) % 2147483647; return seed / 2147483647 }
  return Array.from({ length: count }, () => {
    const p: number[] = [], n = 4 + Math.floor(rnd() * 60), step = 1 + rnd() * 14, curl = (rnd() - 0.5) * (rnd() < 0.4 ? 0.9 : 0.1)
    let x = rnd() * 1000, y = rnd() * 800, a = rnd() * 6.3
    for (let i = 0; i < n; i++) { p.push(x, y, 0.5); x += Math.cos(a) * step; y += Math.sin(a) * step; a += curl }
    return { t: 'pencil', c: 0, s: 4, o: 1, p }
  })
}

describe('which strokes hang together', () => {
  it('is what the plain comparison of all samples says, for the drawings of people', () => {
    for (const [name, d] of Object.entries(people)) { const geos = d.marks.map((m) => inkOf(m).geo); expect(said(geos), name).toEqual(meant(geos)) }
  })

  it('is the same for strokes all over the place, and does not change when asked again', () => {
    const geos = scribble(260, 7).map((m) => inkOf(m).geo), want = meant(geos)
    expect(want.length).toBeGreaterThan(400)
    expect(said(geos)).toEqual(want)
    expect(said(geos)).toEqual(want)
  })

  it('stays right while a drawing grows, is undone, and is asked about in parts', () => {
    const all = scribble(90, 99).map((m) => inkOf(m).geo)
    for (const n of [1, 2, 30, 29, 28, 60, 90, 5, 90]) { const geos = all.slice(0, n); expect(said(geos)).toEqual(meant(geos)) }
    const some = all.filter((_, i) => i % 3 !== 1)
    expect(said(some)).toEqual(meant(some))
    // the pieces an eraser leaves are new strokes in old places
    const cut = [...all.slice(0, 20), ...scribble(3, 5).map((m) => inkOf(m).geo), ...all.slice(21)]
    expect(said(cut)).toEqual(meant(cut))
  })

  it('forgets strokes that are gone and keeps what it knows of the others', () => {
    const base = scribble(40, 3).map((m) => inkOf(m).geo)
    for (let round = 0; round < 12; round++) said([...base, ...scribble(120, 1000 + round).map((m) => inkOf(m).geo)])
    expect(said(base)).toEqual(meant(base))
    expect(said([base[3]!, base[3]!, base[9]!])).toEqual(meant([base[3]!, base[3]!, base[9]!]))
  })
})
