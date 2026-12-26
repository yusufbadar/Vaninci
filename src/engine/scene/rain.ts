/** Rain falls on what stands under it: whose are the drops, and which cloud do they fall from? */
import { touches } from './find.ts'
import { holds, midX, midY, type Geo } from './geom.ts'
import type { Ink } from './clean.ts'
import { lookAt } from './look.ts'
import type { Thing } from './split.ts'

/** They stand in the rain. Not a sun with its rays, a meadow, a fence, nor a head with its hair. */
const WET = new Set<string>(['house', 'castle', 'figure', 'tree', 'conifer', 'palm', 'flower', 'mushroom', 'umbrella', 'car', 'boat', 'snowman', 'mountain'])

const middle = (v: number[]) => v.sort((a, b) => a - b)[v.length >> 1]!
/** Which way it falls, from straight down. */
const lean = (g: Geo) => { const e = g.n - 1, s = g.y[e]! >= g.y[0]! ? 1 : -1; return Math.atan2(s * (g.x[e]! - g.x[0]!), s * (g.y[e]! - g.y[0]!)) }
const isDrop = (g: Geo) => !g.closed && g.straight > 0.86 && g.diag > 5 && g.diag < 150

/** Blades of grass are the same strokes as drops. But they stand in a row at the bottom of the paper, with a good deal of air over them. */
function mown(inks: Ink[], things: Thing[]) {
  const rain = things.find((t) => t.kind === 'rain')
  if (!rain) return
  const low = rain.ids.filter((i) => isDrop(inks[i]!.geo)).sort((a, b) => midY(inks[a]!.geo) - midY(inks[b]!.geo)), mid = (k: number) => midY(inks[low[k]!]!.geo), long = middle(low.map((i) => inks[i]!.geo.diag))
  let cut = 0
  for (let k = 4; k < low.length - 2; k++) if (mid(k) - mid(k - 1) > Math.max(150, 3 * long) && (!cut || mid(k) - mid(k - 1) > mid(cut) - mid(cut - 1))) cut = k
  const blades = low.slice(cut), feet = blades.map((i) => inks[i]!.geo.box[3])
  if (!cut || mid(cut) < 540 || Math.max(...feet) - Math.min(...feet) > 1.5 * long) return
  const made = (ids: number[], kind: Thing['kind']): Thing => { ids.sort((a, b) => a - b); return { ids, look: lookAt(ids.map((i) => inks[i]!)), kind, conf: kind === 'rain' ? rain.conf : 0.75 } }
  things.splice(things.indexOf(rain), 1, { ...made(rain.ids.filter((i) => !blades.includes(i)), 'rain'), ...(rain.extra && { extra: rain.extra.filter(([i]) => !blades.includes(i)) }) }, made(blades, 'grass'))
}

/** The cloud and its rain are one thing, whichever was found first; and a drop over a roof or beside a head is still a drop. Returns what is loose. */
export function soaked(inks: Ink[], things: Thing[], loose: number[]): number[] {
  mown(inks, things)
  const rain = things.filter((t) => t.kind === 'rain')
  if (rain.length !== 1) return loose
  let r = rain[0]!, left = loose
  const as = (role: string) => (i: number): [number, string] => [i, role], put = (ids: number[], extra: [number, string][]) => { const all = ids.sort((a, b) => a - b), t: Thing = { ids: all, look: lookAt(all.map((i) => inks[i]!)), kind: 'rain', conf: Math.max(r.conf, 0.85), extra }; things[things.indexOf(r)] = t; r = t }
  const over = r.extra ? r.extra.filter(([, role]) => role === 'cloud').map(([i]) => i) : r.ids.filter((i) => { const k = inks[i]!.geo; return k.closed && k.w > 1.2 * k.h && k.diag > 100 && midY(k) < r.look.g.cy }), drops = r.ids.filter((i) => !over.includes(i) && isDrop(inks[i]!.geo))
  if (drops.length < 4) return loose
  // what lies flat over most of them is what they fall from
  const geos = drops.map((i) => inks[i]!.geo), top = middle(geos.map(midY)), roof = over.length ? null : things.find((t) => { const g = t.look.g, [x0, , x1] = g.box; return t.kind === 'cloud' && g.w > 1.2 * g.h && midY({ box: g.box } as Geo) < top && geos.filter((k) => midX(k) > x0 - 0.1 * g.w && midX(k) < x1 + 0.1 * g.w).length > 0.7 * geos.length })
  if (roof) { things.splice(things.indexOf(roof), 1); over.push(...roof.ids); put([...r.ids, ...roof.ids], [...roof.ids.map(as('cloud')), ...r.ids.map(as('drop'))]) }
  if (!over.length) return left
  // the same length and slant, free of everything, in the column under the cloud and next to one that is known
  const sky = over.map((i) => inks[i]!.geo), x0 = Math.min(...sky.map((k) => k.box[0])), x1 = Math.max(...sky.map((k) => k.box[2])), y0 = Math.max(...sky.map(midY)), long = middle(geos.map((k) => k.diag)), way = middle(geos.map(lean))
  const next = (g: Geo, all: Geo[]) => Math.min(...all.filter((k) => k !== g).map((k) => Math.hypot(midX(k) - midX(g), midY(k) - midY(g)))), pace = middle(geos.map((g) => next(g, geos)))
  const free = (i: number) => { const g = inks[i]!.geo; return isDrop(g) && g.diag > 0.55 * long && g.diag < 1.8 * long && Math.abs(lean(g) - way) < 0.3 && midX(g) > x0 && midX(g) < x1 && midY(g) > y0 && inks.every((k, j) => j === i || (!touches(g, k.geo, 4) && !(k.geo.closed && holds(k.geo, midX(g), midY(g))))) }
  const mine = [...left.map((i) => ({ i, t: null as Thing | null })), ...things.filter((t) => WET.has(t.kind)).flatMap((t) => t.ids.map((i) => ({ i, t })))].filter(({ i }) => free(i))
  const won: typeof mine = []
  for (let more = true; more; ) { more = false; for (const m of mine) if (!won.includes(m) && next(inks[m.i]!.geo, geos) < 2.2 * pace) { won.push(m); geos.push(inks[m.i]!.geo); more = true } }
  if (!won.length) return left
  for (const t of new Set(won.flatMap((m) => (m.t ? [m.t] : [])))) {
    const ids = t.ids.filter((i) => !won.some((m) => m.i === i))
    // a thing that is made of drops has to give an account of itself elsewhere
    if (!ids.length) continue
    Object.assign(t, { ids, look: lookAt(ids.map((i) => inks[i]!)), ...(t.extra && { extra: t.extra.filter(([i]) => ids.includes(i)) }) })
  }
  const fresh = won.filter((m) => !m.t || !m.t.ids.includes(m.i)).map((m) => m.i), before = r.extra ?? r.ids.map((i) => as(over.includes(i) ? 'cloud' : 'drop')(i))
  left = left.filter((i) => !fresh.includes(i))
  put([...r.ids, ...fresh], [...before, ...fresh.map(as('drop'))])
  return left
}
