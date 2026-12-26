/**
 * What stands in a row: uprights of one height, evenly spaced, and a rail that runs through them.
 * Found before the picture is taken apart, because a rail right across the paper would pass for the horizon.
 */
import type { Ink } from './clean.ts'
import { rect, span } from './find.ts'
import { holds, midX, midY, type Geo } from './geom.ts'
import { lookAt } from './look.ts'
import type { Lie } from './terrain.ts'

const middle = (v: number[]) => [...v].sort((a, b) => a - b)[v.length >> 1] ?? 0

/** One pale: a line that stands, or a narrow board with a point or a round top. */
function pale(k: Geo): boolean {
  if (k.h < 18 || k.h > 420 || k.h < 1.25 * k.w) return false
  if (!k.closed && k.straight > 0.88) return k.h > 2.2 * k.w
  return k.closed ? k.solid > 0.8 : Math.min(k.y[0]!, k.y[k.n - 1]!) > k.box[1] + 0.55 * k.h && k.revX < 3 && k.solid > 0.8
}

/** How high a line runs at some place along it; NaN beyond its ends. */
function levelAt(k: Geo, x: number): number {
  if (x < k.box[0] - 4 || x > k.box[2] + 4) return NaN
  let b = 0
  for (let i = 1; i < k.n; i++) if (Math.abs(k.x[i]! - x) < Math.abs(k.x[b]! - x)) b = i
  return k.y[b]!
}

/** Pickets in one go: the sides stand upright and only the tops slant, four times over or more. Grass slants all the way up, and battlements are flat on top. */
function pickets(k: Geo): boolean {
  if (k.closed || k.revX > 2 || k.revY < 7 || k.w < 1.3 * k.h || k.h < 24) return false
  let low = 0, stands = 0, high = 0, slants = 0
  for (let i = 1; i < k.n; i++) {
    const dx = Math.abs(k.x[i]! - k.x[i - 1]!), dy = Math.abs(k.y[i]! - k.y[i - 1]!), d = Math.hypot(dx, dy), v = ((k.y[i]! + k.y[i - 1]!) / 2 - k.box[1]) / k.h
    if (v > 0.45) { low += d; if (dx < 0.27 * dy) stands += d } else if (v < 0.3) { high += d; if (dx > 0.27 * dy && dy > 0.36 * dx) slants += d }
  }
  return stands > 0.83 * low && slants > 0.6 * high
}

export function fences(inks: Ink[], ids: number[]): Lie[] {
  const out: Lie[] = [], used = new Set<number>()
  // with the rail along their feet, if there is one: the table wants to see both
  for (const i of ids) if (!used.has(i) && pickets(inks[i]!.geo)) {
    const k = inks[i]!.geo, foot = ids.filter((j) => { const r = inks[j]!.geo; return j !== i && !r.closed && r.h < 0.12 * r.w && r.w > 0.8 * k.w && r.w < 1.2 * k.w && Math.abs(midX(r) - midX(k)) < 0.12 * k.w && midY(r) > midY(k) && midY(r) < k.box[3] + 0.1 * k.h }), own = [i, ...foot].sort((a, b) => a - b)
    out.push({ kind: 'fence', ids: own, conf: 0.8, ...(foot.length ? { extra: own.map((j): [number, string] => [j, j === i ? 'post' : 'rail']) } : {}) })
    own.forEach((j) => used.add(j))
  }
  const rails = ids.filter((i) => { const k = inks[i]!.geo; return !k.closed && k.w > 60 && k.h < 0.3 * k.w && !k.revX && k.len < 1.4 * k.w })
  if (!rails.length || ids.length > 400) return out
  const up = ids.filter((i) => pale(inks[i]!.geo)).sort((a, b) => midX(inks[a]!.geo) - midX(inks[b]!.geo))
  for (const r of rails) {
    if (used.has(r)) continue
    const line = inks[r]!.geo
    // the rail goes through them, not under them as the ground does under grass
    const through = up.filter((i) => { const k = inks[i]!.geo, y = levelAt(line, midX(k)); return !used.has(i) && y > k.box[1] - 0.06 * k.h - 4 && y < k.box[3] - 0.06 * k.h })
    if (through.length < 3) continue
    const tall = middle(through.map((i) => inks[i]!.geo.h)), at = middle(through.map((i) => midY(inks[i]!.geo) - levelAt(line, midX(inks[i]!.geo)))), row = through.filter((i) => { const k = inks[i]!.geo; return k.h > 0.55 * tall && k.h < 1.8 * tall && Math.abs(midY(k) - levelAt(line, midX(k)) - at) < 0.4 * tall })
    if (row.length < 3) continue
    const x = row.map((i) => midX(inks[i]!.geo)), gaps = x.slice(1).map((v, q) => v - x[q]!), gap = middle(gaps), wide = x[x.length - 1]! - x[0]!
    if (gap < 6 || gap > 2.4 * tall || Math.max(...gaps) > 3.2 * gap || gaps.filter((v) => v < 0.3 * gap).length > 0.2 * gaps.length || line.w < 0.6 * wide || line.w > 1.5 * (wide + gap)) continue
    const all = rails.filter((i) => { const k = inks[i]!.geo; return !row.includes(i) && !used.has(i) && k.w > 0.6 * wide && k.w < 1.5 * (wide + gap) && row.filter((j) => { const p = inks[j]!.geo, y = levelAt(k, midX(p)); return y > p.box[1] - 0.12 * p.h - 4 && y < p.box[3] + 0.12 * p.h + 4 }).length >= 0.7 * row.length })
    if (row.length < 4 && all.length < 2) continue
    const own = [...row, ...all].sort((a, b) => a - b), cx = (x[0]! + x[x.length - 1]!) / 2, cy = levelAt(line, cx)
    // teeth in a skull and strings on a guitar are inside something
    if (inks.some((k, i) => !own.includes(i) && (k.geo.closed || k.geo.gap < 0.2) && k.geo.w > 0.7 * wide && holds(k.geo, cx, cy))) continue
    // the railing of a bridge has the bridge under it, or its banks at either end, or it is bent like the bridge
    const [x0, y0, x1, y1] = span(own.map((i) => inks[i]!.geo)), pad = 0.12 * (x1 - x0), by = ids.filter((i) => { const [a, b, c, d] = inks[i]!.geo.box; return !own.includes(i) && a < x1 + pad && c > x0 - pad && b < y1 + pad && d > y0 - pad })
    if (own.length + by.length < 40 && (by.length || all.some((i) => inks[i]!.geo.bow > 0.07 && inks[i]!.geo.revY < 2))) { const look = lookAt([...own, ...by].sort((a, b) => a - b).map((i) => inks[i]!)), says = (kind: string) => look.best.find((b) => b.kind === kind)?.conf ?? 0; if (says('bridge') > 0.3 && says('bridge') > says('fence')) continue }
    own.forEach((i) => used.add(i))
    const ends = (k: Geo) => { const l = k.x[0]! < k.x[k.n - 1]! ? 0 : k.n - 1, r = k.n - 1 - l; return [k.x[l]!, k.y[l]!, k.x[r]!, k.y[r]!] }
    out.push({ kind: 'fence', ids: own, conf: 0.88, extra: own.map((i) => [i, all.includes(i) ? 'rail' : 'post']), parts: { posts: row.flatMap((i) => rect(inks[i]!.geo)), rails: all.flatMap((i) => ends(inks[i]!.geo)) } })
  }
  return out
}
