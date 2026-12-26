/**
 * The ground a subject stands on, cut by the subject's own edges. A cut starts at the thing it belongs to and runs
 * until it meets another edge, where it usually stops: real pictures are full of T-junctions, only fakes are grids.
 * One side of a cut keeps its colour, so a new mark never reshuffles what was already there.
 */
import type { RGB } from '../../types.ts'
import { type Poly, between, bounds, chance, clamp, crossings, inside, key, simplify, size, split } from './geom.ts'
import type { Plane, PlaneOptions } from './sheet.ts'
import type { Stage } from './stage.ts'
import { shapeOf } from './cuts.ts'

/** Where a cut starts, which way it runs, how many shapes it goes through before it stops. A quiet one is seen by its colours only. */
export interface Guide { x: number; y: number; a: number; k: number; hops: number; quiet?: boolean }
export interface Pane { p: Poly; c: number; k: number }
/** The part of a guide that really became an edge. */
export interface Cut { p: Poly; k: number }

/** `pick` says which colour the changed side gets, from its old one and a number that belongs to the cut. */
export function carve(panes: Pane[], g: Guide, least: number, pick: (old: number, k: number) => number, cuts?: Cut[]): Pane[] {
  if (panes.length > 30) return panes
  const dx = Math.cos(g.a), dy = Math.sin(g.a), hit: [number, Pane][] = []
  for (const q of panes) { const t = crossings(q.p, g.x, g.y, dx, dy), i = t.findIndex((v) => v > 4); if (i >= 0) hit.push([i & 1 ? 0 : t[i]!, q]) }
  hit.sort((a, b) => a[0] - b[0])
  const chosen = new Set(hit.slice(0, g.hops).map((h) => h[1])), out: Pane[] = [], big = (a: Poly[]) => a.reduce((n, p) => n + size(p), 0)
  for (const q of panes) {
    if (!chosen.has(q)) { out.push(q); continue }
    const [l, r] = split(q.p, g.x, g.y, dx, dy)
    if (big(l) < least || big(r) < least) { out.push(q); continue }
    if (cuts && !g.quiet) { const t = crossings(q.p, g.x, g.y, dx, dy), i = t.findIndex((v) => v > 4), t0 = Math.max(i & 1 ? t[i - 1]! : t[i]!, -30), t1 = i & 1 ? t[i]! : t[i + 1] ?? t[i]!; if (t1 - t0 > 20) cuts.push({ p: [g.x + dx * t0, g.y + dy * t0, g.x + dx * (t0 + t1) / 2, g.y + dy * (t0 + t1) / 2, g.x + dx * t1, g.y + dy * t1], k: key(g.k, cuts.length) }) }
    const j = key(g.k, q.k), [keep, change] = (big(l) > big(r) ? chance(j, 1) < 0.8 : chance(j, 1) < 0.2) ? [l, r] : [r, l], c = pick(q.c, j)
    for (const p of keep) out.push({ p, c: q.c, k: q.k })
    for (const p of change) out.push({ p, c, k: key(j, c) })
  }
  return out
}

/** Edges worth running on into the ground: roof slopes, a mast, the long sides of whatever was drawn. */
export function guidesOf(s: Stage, most = 7): Guide[] {
  const out: Guide[] = [], add = (x: number, y: number, a: number, k: number, hops = 1, quiet = false) => { if (Number.isFinite(x + y + a) && out.length < most) out.push({ x, y, a, k, hops, quiet }) }
  for (const o of s.scene.objects) {
    const k = s.keyOf(o), b = o.box, cx = b.x + b.w / 2, cy = b.y + b.h / 2, S = Math.max(b.w, b.h), P = o.parts
    if (S < 70 || out.length >= most) continue
    switch (o.kind) {
      case 'house': case 'castle': {
        const peak = P.peak ?? [cx, b.y], wall = P.wall ?? [b.x, b.y + b.h * 0.42, b.w, b.h * 0.58], e = s.lee
        // one slope runs on past the ridge, one wall goes straight up
        add(peak[0]!, peak[1]!, Math.atan2(peak[1]! - wall[1]!, e * wall[2]! * 0.5), key(k, 1), 2)
        add(e > 0 ? wall[0]! : wall[0]! + wall[2]!, wall[1]!, -Math.PI / 2 + between(k, 2, -0.07, 0.07), key(k, 2))
        break
      }
      case 'sun': case 'moon': add(cx, cy, Math.PI / 2 + (cx > 500 ? 1 : -1) * between(k, 1, 0.12, 0.4), key(k, 3)); if (S > 110) add(cx, cy, cx > 500 ? Math.PI + between(k, 4, -0.2, 0.12) : between(k, 4, -0.12, 0.2), key(k, 4)); break
      case 'boat': { const m = P.mast ?? [cx, b.y]; add(m[0]!, m[1]!, -Math.PI / 2 + between(k, 5, -0.06, 0.06), key(k, 5)); add(m[0]!, m[1]!, Math.atan2(m[1]! - (b.y + b.h * 0.7), (chance(k, 6) < 0.5 ? 1 : -1) * b.w * 0.4), key(k, 6), 2); break }
      case 'mountain': case 'hill': add(cx, b.y, -Math.PI / 2 + between(k, 7, -0.3, 0.3), key(k, 7)); break
      case 'tree': case 'conifer': case 'palm': add(cx + b.w * 0.42 * (cx > 500 ? -1 : 1), b.y + b.h * 0.2, -Math.PI / 2 + between(k, 8, -0.16, 0.16), key(k, 8)); break
      case 'cloud': case 'path': case 'water': case 'star': case 'rain': case 'bird': case 'grass': case 'mass': case 'line': break
      // (what has no name yet leaves the wall as it was, or the whole room would jump when a first ring is finished)
      case 'form': break
      default: {
        // the two longest straight runs of its outline
        const p = simplify(shapeOf(s, o), S * 0.06, true), runs: [number, number, number, number][] = []
        for (let i = 0; i < p.length; i += 2) { const j = (i + 2) % p.length, ex = p[j]! - p[i]!, ey = p[j + 1]! - p[i + 1]!; runs.push([Math.hypot(ex, ey), p[j]!, p[j + 1]!, Math.atan2(ey, ex)]) }
        runs.sort((q, r) => r[0] - q[0])
        // a black line that starts at a figure's head would make it a puppet
        for (const [i, r] of runs.slice(0, 2).entries()) add(r[1], r[2], r[3], key(k, 9 + i), i ? 1 : 2, o.kind === 'figure' || o.kind === 'snowman')
      }
    }
  }
  return out
}

/** Lay the panes, and draw most of the cuts: black bars of different weight, some dry, some left out. */
export function lay(s: Stage, panes: Pane[], cuts: Cut[], color: (c: number) => RGB, o: (q: Pane) => PlaneOptions, bold = 1): Plane[] {
  const out: Plane[] = []
  for (const q of panes) { const c = color(q.c), p = s.plane(q.p, c, { under: s.steps(c).dark, key: q.k, rough: 0.7, ...o(q) }); if (p) out.push(p) }
  for (const c of cuts) { const t = chance(c.k, 5); if (t > 0.22) s.ink(c.p, (t < 0.5 ? between(c.k, 6, 2.6, 3.6) : t < 0.84 ? between(c.k, 6, 4.2, 6) : between(c.k, 6, 7, 9.5)) * bold, { key: c.k, dry: t < 0.5 ? 0.45 : 0.2, taper: 0.12, swell: 0.5 }) }
  return out
}
/** The pane at a point. */
export const paneAt = (panes: Plane[], x: number, y: number) => panes.find((q) => x >= q.b.x0 && x <= q.b.x1 && y >= q.b.y0 && y <= q.b.y1 && inside(q.p, x, y)) ?? null
export { bounds, clamp }
