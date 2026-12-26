/** A table and what stands on it are drawn into one another, and as one heap they are only a table. Here they are taken apart. */
import type { Ink } from './clean.ts'
import { span } from './find.ts'
import { isUpright, midX, midY, type Geo } from './geom.ts'
import { toneOf } from './look.ts'

export interface Laid { /** the top and the legs, and what is between the legs */ table: number[]; /** what stands on it, together */ on: number[]; /** the top is a mere line, seen straight from the side */ bare: boolean }

const shut = (k: Geo) => k.closed || k.gap < 0.3
const upper = (k: Geo): [number, number] => { let t = 0; for (let i = 1; i < k.n; i++) if (k.y[i]! < k.y[t]!) t = i; return [k.x[t]!, k.y[t]!] }

/** The legs under this stroke if it is the top of a table: one near either end, plainly shorter than it is long. */
function legsOf(inks: Ink[], list: number[], i: number): { legs: number[]; bare: boolean } | null {
  const k = inks[i]!.geo, bare = !k.closed && k.straight > 0.95 && k.w > 8 * k.h
  if (k.w < 140 || !(bare || (shut(k) && k.solid > (k.w > 8 * k.h ? 0.55 : 0.8) && k.w > 1.6 * k.h && k.hullA > 0.55 * k.w * k.h))) return null
  const [x0, y0, x1, y1] = k.box, slack = 0.05 * k.w + 6, legs = list.filter((j) => {
    const q = inks[j]!.geo, [x, y] = upper(q)
    return j !== i && (isUpright(q) || (q.closed && q.h > 2.2 * q.w)) && q.w < 0.16 * k.w && q.h > 0.18 * k.w && q.h < 0.8 * k.w && x > x0 - slack && x < x1 + slack && y > (bare ? y0 - slack : y0 + 0.3 * k.h) && y < y1 + slack && q.box[3] > y1 + 0.15 * k.w
  })
  const xs = legs.map((j) => upper(inks[j]!.geo)[0]), near = (bare ? 0.16 : 0.22) * k.w, hs = legs.map((j) => inks[j]!.geo.box[3] - y1)
  if (legs.length < 2 || legs.length > (bare ? 4 : 6) || Math.min(...xs) > x0 + near || Math.max(...xs) < x1 - near) return null
  if (!bare) return { legs, bare }
  // what is wet under it, or as wide as an arch, makes a bridge of it
  const foot = Math.max(...legs.map((j) => inks[j]!.geo.box[3])), odd = inks.some((q, j) => j !== i && !legs.includes(j) && ((toneOf(q.color) === 'blue' && !q.neutral) || (q.geo.w > 0.2 * k.w && midY(q.geo) > y1 && midY(q.geo) < foot + 0.3 * k.w && midX(q.geo) > x0 && midX(q.geo) < x1)))
  return Math.min(...hs) < 0.6 * Math.max(...hs) || odd ? null : { legs, bare }
}

/** This long level line has two legs: it is no horizon. */
export const isTop = (inks: Ink[], ids: number[], i: number) => !!legsOf(inks, ids, i)?.bare

/** A long top, a leg near either end of it, and nothing else but what stands on it. */
export function laidIn(inks: Ink[], list: number[]): Laid | null {
  if (list.length < 3 || list.length > 40) return null
  for (const i of list) {
    const found = legsOf(inks, list, i)
    if (!found) continue
    const { legs, bare } = found, k = inks[i]!.geo, [x0, , x1, y1] = k.box, slack = 0.05 * k.w + 6, foot = Math.max(...legs.map((j) => inks[j]!.geo.box[3])), rest = list.filter((j) => j !== i && !legs.includes(j))
    const under = rest.filter((j) => { const q = inks[j]!.geo; return q.box[1] > y1 - slack && q.box[3] < foot + slack && q.box[0] > x0 - slack && q.box[2] < x1 + slack && !shut(q) && q.straight > 0.9 }), on = rest.filter((j) => !under.includes(j))
    if (on.some((j) => { const q = inks[j]!.geo; return q.box[3] > y1 + slack || midX(q) < x0 || midX(q) > x1 || q.w > 0.9 * k.w })) continue
    return { table: [i, ...legs, ...under].sort((a, b) => a - b), on, bare }
  }
  return null
}

/** Does this stand on the table: something closed, with its foot on the top? */
export function stands(inks: Ink[], ids: number[], { table, bare }: Laid): boolean {
  const [, y0, , y1] = inks[table.reduce((a, b) => (inks[b]!.geo.w > inks[a]!.geo.w ? b : a))]!.geo.box, b = span(ids.map((i) => inks[i]!.geo)), slack = 0.1 * (b[3] - b[1]) + 10
  return ids.some((i) => shut(inks[i]!.geo)) && b[3] > y0 - slack && b[3] < y1 + slack && (bare || b[1] < y1 - 10)
}
