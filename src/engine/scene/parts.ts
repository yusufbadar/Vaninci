/**
 * Part finders. The table says "this looks like a house"; these look for the walls, the roof and the
 * door, tell each stroke what it plays, and say how much of the thing is really there.
 * On their own they would be terrible judges: "trunk and crown" also describes most mushrooms.
 *
 * Names of parts and roles are the ones the builders ask for; see the tables at the top of objects/*.ts.
 * Here: sky and land. Living things are in creatures.ts, whatever people make in crafts.ts.
 */
import type { Kind } from '../types.ts'
import { CRAFTS, topped } from './crafts.ts'
import { CREATURES } from './creatures.ts'
import { apex, bands, bySize, disc, found, leadLoop, longest, madeOf, outer, pieces, roundish, span, spikes, touches, type Finder, type Found } from './find.ts'
import { holds, isPeak, isRound, isTri, isUpright, midX, midY, type Geo } from './geom.ts'
import { biggest, group, rays, type Group } from './group.ts'

export type { Found } from './find.ts'
export { isGull } from './creatures.ts'

/* ------------------------------------------------------------------ sky */

const sun: Finder = (g) => {
  for (const hub of bySize(g.loops).slice(0, 2)) {
    if (!roundish(hub)) continue
    const r = rays(g, hub), outside = g.m.filter((k) => !madeOf(hub, k) && !holds(hub, midX(k), midY(k))).length
    if (r.n >= 3 && r.n >= 0.5 * outside) return found(r.n >= 4 && r.sectors >= 3 ? 1 : 0.6, hub, { disc: disc(hub) }, ['outline', [hub]], ['ray', r.ids])
    const ring = g.m.find((k) => !madeOf(hub, k) && k.diag > 1.1 * hub.diag && k.box[0] < midX(hub) && k.box[2] > midX(hub) && spikes(k, midX(hub), midY(hub)) >= 5)
    if (ring) return found(1, hub, { disc: disc(hub) }, ['outline', [hub]], ['ray', [ring]])
  }
  // the disc first, then the pen runs on round it in spikes, often the other way
  const k = longest(g), j = k.len > 3 * k.diag ? leadLoop(k) : 0
  if (!j) return null
  let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity
  for (let i = 0; i <= j; i++) { a = Math.min(a, k.x[i]!); b = Math.min(b, k.y[i]!); c = Math.max(c, k.x[i]!); d = Math.max(d, k.y[i]!) }
  if (spikes(k, (a + c) / 2, (b + d) / 2, j) < 5) return null
  return found(0.9, null, { disc: [(a + c) / 2, (b + d) / 2, (c - a + d - b) / 4] }, ['ray', [k]])
}

/** Circle through three points: the whole disc a crescent was cut from. */
export function through(ax: number, ay: number, bx: number, by: number, cx: number, cy: number): [number, number, number] | null {
  const d = 2 * (ax * (by - cy) + bx * (cy - ay) + cx * (ay - by))
  if (Math.abs(d) < 1e-6) return null
  const a = ax * ax + ay * ay, b = bx * bx + by * by, c = cx * cx + cy * cy, x = (a * (by - cy) + b * (cy - ay) + c * (ay - by)) / d, y = (a * (cx - bx) + b * (ax - cx) + c * (bx - ax)) / d
  return [x, y, Math.hypot(ax - x, ay - y)]
}

const moon: Finder = (g) => {
  const k = outer(g), p = k.pockets.reduce<Geo['pockets'][number] | null>((a, b) => (!a || b.depth > a.depth ? b : a), null), others = g.m.filter((s) => !madeOf(k, s))
  if (p && p.depth > 0.1 && p.width > 0.45 && k.solid < 0.88 && k.gap < 0.24) {
    const ax = k.x[p.a]!, ay = k.y[p.a]!, bx = k.x[p.b]!, by = k.y[p.b]!, l = Math.hypot(bx - ax, by - ay) || 1
    let far = 0, at = p.a
    for (let i = k.i0; i <= k.i1; i++) { const d = Math.abs((k.x[i]! - ax) * (by - ay) - (k.y[i]! - ay) * (bx - ax)) / l; if (d > far) { far = d; at = i } }
    const c = through(ax, ay, bx, by, k.x[at]!, k.y[at]!), big = Math.max(k.w, k.h)
    const one = k.pockets.filter((q) => q.depth > 0.4 * p.depth).length === 1
    return found(one && others.length < 2 ? 1 : 0.4, k, { disc: c && c[2] < big ? c : [midX(k), midY(k), big / 2] }, ['outline', [k]])
  }
  if (k.closed && isRound(k)) return found(0.15, k, { disc: disc(k) }, ['outline', [k]], ['crater', others])
  return null
}

/** The farthest ink in each direction where the ink sticks out: the points of a star. */
function tipsOf(g: Group): [number, number][] {
  const N = 40, r = new Float64Array(N), at: [number, number][] = Array.from({ length: N }, () => [g.cx, g.cy])
  for (const k of g.m) for (let i = 0; i < k.n; i++) { const dx = k.x[i]! - g.cx, dy = k.y[i]! - g.cy, d = Math.hypot(dx, dy), a = Math.floor(((Math.atan2(dy, dx) / Math.PI + 1) / 2) * N) % N; if (d > r[a]!) { r[a] = d; at[a] = [k.x[i]!, k.y[i]!] } }
  const out: [number, number][] = []
  for (let a = 0; a < N; a++) { let top = r[a]! > 0; for (let b = 1; b <= 3 && top; b++) if (r[(a + b) % N]! > r[a]! || r[(a + N - b) % N]! >= r[a]!) top = false; if (top) out.push(at[a]!) }
  return out
}

/** Two to four short straight strokes through one point: how most people dot a night sky. */
export function isAsterisk(g: Group): boolean {
  if (g.m.length < 2 || g.m.length > 4 || Math.max(g.w, g.h) > 1.7 * Math.min(g.w, g.h)) return false
  return g.m.every((k) => k.straight > 0.9 && k.diag > 0.5 * g.diag && Math.hypot(midX(k) - g.cx, midY(k) - g.cy) < 0.16 * g.diag)
}

const star: Finder = (g) => {
  const k = outer(g), deep = k.pockets.filter((p) => p.depth > 0.07).length, tips = tipsOf(g), whole = isAsterisk(g) || (g.m.length <= 2 && ((k.closed && deep >= 4 && deep <= 7) || (k.cross >= 4 && k.cross <= 7 && k.corners.length >= 3)))
  if (tips.length < 3) return null
  const cx = tips.reduce((a, t) => a + t[0], 0) / tips.length, cy = tips.reduce((a, t) => a + t[1], 0) / tips.length
  return found(whole ? 1 : 0.3, null, { disc: [cx, cy, tips.reduce((a, t) => a + Math.hypot(t[0] - cx, t[1] - cy), 0) / tips.length] }, ['outline', g.m.length < 3 && k.closed && deep >= 4 ? [k] : g.m])
}

const cloud: Finder = (g) => {
  const k = outer(g), bumps = k.pockets.length, main = k.diag > 0.8 * g.diag
  return found(!main ? 0 : bumps >= 3 && k.solid > 0.78 && k.gap < 0.3 ? 1 : bumps >= 2 && k.gap < 0.4 ? 0.7 : 0.2, k, {}, ['outline', [k]])
}

const rainbow: Finder = (g) => {
  const arcs = g.m.filter((k) => !k.closed && k.w > 0.45 * g.w && isPeak(k) && k.corners.length < 2)
  return found(arcs.length >= 2 && arcs.length >= 0.6 * g.m.length ? 1 : arcs.length === 1 && g.m.length === 1 ? 0.3 : 0, null, {}, ['band', arcs])
}

/** Straight down. Under a cloud one such line may well run into the next. */
const falls = (k: Geo) => k.straight > 0.93 && k.h > 2.5 * k.w
const rain: Finder = (g) => {
  const c = biggest(g.loops.filter((k) => k.w > 0.3 * g.w && k.w > 1.1 * k.h && midY(k) < g.cy)), rest = g.m.filter((k) => !(c && madeOf(c, k)) && !(c && holds(c, midX(k), midY(k)))), long = rest.map((k) => k.diag).sort((a, b) => a - b)[rest.length >> 1] ?? 0
  // drops are all of a kind: little lines or little loops, none much longer than the rest
  // and they fall from the cloud, one beside the other: strokes that hold on to each other are something else
  const under = (k: Geo) => !c || (midY(k) > midY(c) && midX(k) > c.box[0] - 0.3 * c.w && midX(k) < c.box[2] + 0.3 * c.w)
  const drops = rest.filter((k) => k.diag < 0.4 * g.diag && k.diag < 2.4 * long && (k.straight > 0.75 || k.closed || k.gap < 0.2 || k.diag < 0.06 * g.diag) && under(k) && !rest.some((o) => o !== k && !(c && falls(k) && falls(o)) && touches(k, o, 3))), all = drops.length >= 0.8 * rest.length
  return found(drops.length >= (c && drops.every((k) => k.gap < 0.2) ? 3 : 4) && all ? (c ? 1 : 0.7) : 0, null, {}, ['drop', drops], ['cloud', c ? [c] : []])
}

const lightning: Finder = (g) => { const k = longest(g); return found(g.m.length <= 2 && k.corners.length >= 2 && k.h > 1.15 * k.w ? 1 : 0.2, k.closed ? k : null, {}, ['bolt', g.m]) }

/* ------------------------------------------------------------------ land */

const tree: Finder = (g) => {
  const low = g.m.filter((k) => k.box[3] > g.box[3] - 0.16 * g.h && k.h > 1.15 * k.w && k.w < 0.55 * g.w && midY(k) > g.cy && k.h > 0.18 * g.h)
  const top = g.m.filter((k) => !low.includes(k) && midY(k) < g.cy + 0.08 * g.h && k.diag > 0.3 * g.diag)
  if (low.length && top.length) {
    const loop = biggest(g.loops.filter((l) => !low.some((k) => madeOf(l, k)))), crown = loop && loop.w > 0.5 * g.w ? loop : biggest(top)!, [x0, , x1] = span(low)
    if (crown.w > 1.15 * (x1 - x0) || crown.w > 0.6 * g.w) {
      const extra = g.m.filter((k) => !low.includes(k) && !top.includes(k) && !madeOf(crown, k)), fruit = extra.filter((k) => k.closed && k.diag < 0.3 * crown.diag && holds(crown, midX(k), midY(k)))
      return found(low.length <= 3 ? 1 : 0.6, crown.closed ? crown : null, {}, ['trunk', low], ['crown', [crown, ...top]], ['fruit', fruit], ['branch', extra])
    }
  }
  // crown and trunk in a single line: the shape narrows toward the foot
  const { w } = bands(g.m, g.box, 12)
  return g.m.length <= 2 && Math.max(w[10]!, w[11]!) < 0.55 && Math.max(w[2]!, w[3]!, w[4]!, w[5]!) > 0.85 ? found(0.8, biggest(g.loops), {}, ['crown', g.m]) : null
}

/** What people hang on a fir: a star at the tip, balls among the boughs, chains from side to side. All the rest is the tree itself. */
function trimmings(g: Group): { star: Geo[]; balls: Geo[]; chains: Geo[]; tree: Geo[] } {
  const small = g.m.filter((k) => k.diag < 0.24 * g.diag), large = g.m.filter((k) => !small.includes(k)), flat = large.filter((k) => !k.closed && k.w > 1.8 * k.h), tall = large.filter((k) => !flat.includes(k)), none = { star: [], balls: [], chains: [], tree: g.m }
  if (!tall.length || tall.length === g.m.length) return none
  const box = span(tall), W = box[2] - box[0], H = box[3] - box[1], N = 14, { lo, hi } = bands(tall, box, N)
  if (H < 0.5 * g.h) return none
  /** is this place among the boughs? */
  const among = (x: number, y: number, pad: number) => { const r = Math.floor(((y - box[1]) / H) * N); return r >= 0 && r < N && x > lo[r]! - pad && x < hi[r]! + pad }
  const top = apex(biggest(tall)!)[0], star = small.filter((k) => midY(k) < box[1] + 0.07 * H && Math.abs(midX(k) - top) < 0.2 * W && k.w < 0.45 * W)
  const balls = small.filter((k) => !star.includes(k) && (k.closed || k.gap < 0.3 || k.diag < 3) && k.diag < 0.3 * W && among(midX(k), midY(k), 0.4 * k.diag))
  // the line under the lowest boughs is their hem, no chain; and a chain runs from one side to the other, needles do not
  const wide = (y: number) => { const r = Math.floor(((y - box[1]) / H) * N); return r >= 0 && r < N ? hi[r]! - lo[r]! : Infinity }
  const chains = [...flat, ...small.filter((k) => !star.includes(k) && !balls.includes(k) && !k.closed && k.w > 1.8 * k.h)].filter((k) => midY(k) < box[3] - 0.07 * H && k.w > 0.5 * wide(midY(k)) && [0, k.n - 1].every((i) => among(k.x[i]!, k.y[i]!, 0.07 * W)))
  if (!star.length && !balls.length && !chains.length) return none
  return { star, balls, chains, tree: g.m.filter((k) => !star.includes(k) && !balls.includes(k) && !chains.includes(k)) }
}

/** Narrow at the top, widest low down: tiers, one triangle, a spine with sloping branches, or a tall dark cypress. */
const conifer: Finder = (all) => {
  const { star, balls, chains, tree } = trimmings(all), g = tree.length < all.m.length ? group(tree) : all, { w, lo, hi } = bands(g.m, g.box, 12), at = w.indexOf(Math.max(...w))
  if (!(w[0]! < 0.45 && w[1]! < 0.62 && at >= 5 && w[4]! > w[1]! - 0.05)) return null
  // the trunk stands under the middle; what stands beside it is a present
  const base = biggest(pieces(g).filter((k) => k.box[1] < g.box[1] + 0.15 * g.h && k.w > 0.6 * g.w)), mid = base ? midX(base) : g.cx, trunk = g.m.filter((k) => !(base && madeOf(base, k)) && k.box[1] > g.box[1] + 0.6 * g.h && k.w < 0.45 * g.w && Math.abs(midX(k) - mid) < 0.24 * (base ?? g).w)
  const spine = g.m.find((k) => isUpright(k) && k.h > 0.8 * g.h && !k.closed), sprigs = spine ? g.m.filter((k) => k !== spine && k.straight > 0.8 && k.diag < 0.6 * g.diag).length : 0
  const tiers = base ? Math.max(base.pockets.length / 2, g.loops.filter(isTri).length - 1) : 0, slim = !!base && base.closed && g.h > 2.3 * g.w && g.m.length <= 3
  const fit = sprigs >= 5 || slim || ((tiers >= 1 || (base && base.triR > 0.72)) && (trunk.length || (star.length && balls.length > 1))) ? 1 : tiers >= 2 ? 0.7 : 0.2
  const foot = trunk.length ? span(trunk)[1] : g.box[3], wide = Math.max(...w.map((_, i) => hi[i]! - lo[i]!))
  return found(fit, null, { crown: [g.cx, g.box[1], Math.max(foot, g.box[1] + 0.6 * g.h), wide] }, ['star', star], ['fruit', balls], ['garland', chains], ['trunk', trunk], ['crown', g.m])
}

const palm: Finder = (g) => {
  const post = g.m.filter((k) => k.h > 1.3 * k.w && k.h > 0.35 * g.h && k.box[3] > g.box[3] - 0.15 * g.h).sort((a, b) => b.h - a.h)[0]
  if (!post) return null
  const up = post.y[0]! < post.y[post.n - 1]! ? 0 : post.n - 1, tx = post.x[up]!, ty = post.y[up]!, fan: Geo[] = [], tips: number[] = []
  for (const k of g.m) {
    if (k === post || midY(k) > g.cy + 0.1 * g.h) continue
    const a = Math.hypot(k.x[0]! - tx, k.y[0]! - ty), b = Math.hypot(k.x[k.n - 1]! - tx, k.y[k.n - 1]! - ty), e = a > b ? 0 : k.n - 1
    if (Math.min(a, b) < 0.18 * g.diag && k.diag > 0.15 * g.diag) { fan.push(k); tips.push(k.x[e]!, k.y[e]!) }
  }
  const nuts = g.loops.filter((k) => k.diag < 0.2 * g.diag && Math.hypot(midX(k) - tx, midY(k) - ty) < 0.3 * g.diag)
  return found(fan.length >= 3 ? 1 : 0.4, null, fan.length >= 3 ? { fronds: tips } : {}, ['trunk', [post, ...g.m.filter((k) => k !== post && isUpright(k) && midY(k) > g.cy)]], ['coconut', nuts], ['frond', fan])
}

/** Stem and petals in one go: up the stem, all round the head and back to it, with a heart in the middle. */
function blossom(g: Group): Found | null {
  const k = longest(g)
  if (k.closed || k.h < 1.5 * k.w || k.diag < 0.7 * g.diag || !k.cross || g.m.length > 6) return null
  const { w } = bands([k], k.box), neck = w.findIndex((_, i) => i > 2 && w.slice(i).every((v) => v < 0.3))
  if (neck < 0 || neck > 7) return null
  const y = k.box[1] + (neck * k.h) / 10, [x0, y0, x1] = k.box, r = Math.max(x1 - x0, y - y0) / 2, x = (x0 + x1) / 2, m = (y0 + y) / 2, core = g.m.find((q) => q !== k && q.diag < 1.2 * r && Math.hypot(midX(q) - x, midY(q) - m) < 0.4 * r)
  if (!core || Math.max(x1 - x0, y - y0) > 1.6 * Math.min(x1 - x0, y - y0)) return null
  const e = k.y[0]! > k.y[k.n - 1]! ? 0 : k.n - 1
  return found(0.8, null, { head: [x, m, r], core: disc(core), foot: [k.x[e]!, k.y[e]!] }, ['petal', [k]], ['core', [core]], ['leaf', g.m.filter((q) => q !== k && q !== core)])
}

const flower: Finder = (g) => {
  const one = blossom(g)
  if (one) return one
  const stem = g.m.filter((k) => !k.closed && k.h > 1.3 * k.w && k.h > 0.25 * g.h && k.box[3] > g.box[3] - 0.2 * g.h && k.straight > 0.6).sort((a, b) => b.h - a.h)[0]
  const top = stem ? stem.box[1] : g.box[3], up = g.m.filter((k) => k !== stem && midY(k) < top + 0.14 * g.h)
  if (!up.length) return null
  const [a, b, c, d] = span(up), hx = (a + c) / 2, hy = (b + d) / 2, r = Math.max(c - a, d - b) / 2
  // the core is the round thing nearest the middle; petals go round it one by one, or in one running line
  const core = up.filter((k) => (k.closed || k.gap < 0.2) && k.diag < 1.6 * r && Math.hypot(midX(k) - hx, midY(k) - hy) < 0.35 * r && isRound(k)).sort((p, q) => p.hullA - q.hullA)[0]
  const rest = up.filter((k) => k !== core), ring = rest.find((k) => k.diag > 1.1 * r && spikes(k, core ? midX(core) : hx, core ? midY(core) : hy) >= 4), around = rest.filter((k) => k !== ring && (!core || k.diag > 0.25 * core.diag))
  const parts: Record<string, number[]> = { head: [hx, hy, r] }
  if (core) parts.core = disc(core)
  if (stem) { const e = stem.y[0]! > stem.y[stem.n - 1]! ? 0 : stem.n - 1; parts.foot = [stem.x[e]!, stem.y[e]!] }
  const foot = parts.foot?.[1] ?? Infinity, leaf = g.m.filter((k) => k.box[3] < foot + 0.04 * g.h && k.diag < 0.5 * g.diag)
  return found(core && (ring || around.length >= 3) ? 1 : ring || around.length >= 4 ? 0.7 : core && stem ? 0.35 : 0.1, null, parts, ['core', core ? [core] : []], ['petal', rest], ['stem', stem ? [stem] : []], ['leaf', leaf])
}

/** Cap and stalk, or both in one line: wide, and all at once narrow down to the foot. */
const capped = topped('cap', 'stem', true)
const mushroom: Finder = (g) => {
  const f = capped(g), k = longest(g)
  if ((f && f.fit >= 0.6) || g.m.length > 2 || k.h < 0.5 * k.w || k.h > 2.2 * k.w || k.w < 0.85 * g.w || k.h < 0.85 * g.h) return f
  const N = 20, { lo, hi, w } = bands([k], k.box, N)
  for (let i = 5; i < 16; i++) {
    const foot = w.slice(i), wide = Math.max(...foot), a = lo[i]!, b = hi[i]!
    if (wide > 0.62 || Math.min(...foot) < 0.12 || w[i - 2]! < 0.72 || Math.abs((a + b) / 2 - midX(k)) > 0.2 * k.w) continue
    return found(w.indexOf(Math.max(...w)) >= 0.4 * i ? 1 : 0.8, k, {}, ['cap', [k]])
  }
  return f
}

const mountain: Finder = (g) => {
  const k = longest(g), e = k.n - 1, low = Math.min(k.y[0]!, k.y[e]!) > g.box[1] + 0.45 * g.h, sharp = k.corners.length >= 1 || k.triR > 0.7
  const snow = g.m.filter((s) => s !== k && s.w < 0.75 * k.w && s.box[1] > g.box[1] + 0.04 * g.h && s.box[3] < g.box[1] + 0.75 * g.h && s.w > s.h && (s.revY >= 1 || s.straight > 0.6))
  return found(!k.closed && low && sharp && k.w > 0.6 * g.w && k.w > 0.7 * k.h ? 1 : k.closed && isTri(k) ? 0.5 : 0.2, null, {}, ['snow', snow], ['ridge', g.m.filter((s) => s === k || (!s.closed && s.w > 0.18 * g.w && s.h < 1.8 * s.w) || (s.closed && isTri(s)))])
}
const hill: Finder = (g) => { const k = longest(g); return found(isPeak(k) && !k.corners.length ? 1 : 0.3, null, {}, ['ridge', g.m.filter((s) => s === k || (!s.closed && s.w > 0.25 * g.w && s.w > s.h))]) }
const grass: Finder = (g) => found(g.m.every((k) => !k.closed) ? 1 : 0.2, null, {}, ['blade', g.m])
const water: Finder = (g) => {
  const pond = g.m.length <= 3 ? biggest(g.loops) : null, wavy = g.m.filter((k) => !k.closed && k.revY >= 2 && k.w > k.h).length
  return found(g.m.length === 1 ? (wavy ? 1 : pond ? 0.3 : 0) : g.m.every((k) => !k.closed) && (wavy || g.m.length > 2) ? 1 : 0.4, pond, {}, ['shore', pond ? [pond] : []], ['wave', g.m.filter((k) => !k.closed && (k.circ < 0.35 || k.revY > 1))])
}

const apple: Finder = (g) => {
  const k = outer(g), rest = g.m.filter((s) => !madeOf(k, s)), top = rest.filter((s) => midY(s) < k.box[1] + 0.25 * k.h), leaf = top.filter((s) => s.closed || s.hullA > 0.2 * s.w * s.h)
  // a stalk as long as the fruit is a flower's
  const short = k.box[1] - Math.min(k.box[1], ...top.map((s) => s.box[1])) < 0.55 * k.h
  return found(k.closed && top.length && rest.length === top.length && short ? 1 : 0.2, k, {}, ['body', [k]], ['leaf', leaf], ['stem', top])
}

export const FIND: Partial<Record<Kind, Finder>> = {
  sun, moon, star, cloud, rainbow, rain, lightning, tree, conifer, palm, flower, grass, mushroom, apple, mountain, hill, water, ...CREATURES, ...CRAFTS,
}
