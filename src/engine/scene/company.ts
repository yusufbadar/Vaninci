/**
 * What a stroke is also depends on what is around it: a ring high above a house is the sun, among stars it is the moon,
 * a row of dashes under a cloud is rain, and two lines that wind down side by side are a road or a river.
 */
import type { Kind } from '../types.ts'
import { bodies, lilies } from './belong.ts'
import { dripping } from './bloom.ts'
import { seated } from './heads.ts'
import type { Ink } from './clean.ts'
import { holds, isQuad, isRound, isTri, midX, midY, type Edges, type Geo } from './geom.ts'
import { touches } from './find.ts'
import { biggest, group, within } from './group.ts'
import { lookAt, thought, toneOf, type Look } from './look.ts'
import { FIND, isAsterisk, isGull, through } from './parts.ts'
import { absurd, clusters, hunch, SURE, type Thing } from './split.ts'
import { points, walled } from './terrain.ts'

const OUTSIDE = new Set<string>(['sun', 'moon', 'star', 'cloud', 'bird', 'rainbow', 'rain', 'lightning', 'balloon', 'house', 'castle', 'bridge', 'fence', 'path', 'tree', 'conifer', 'palm', 'flower', 'grass', 'mushroom', 'mountain', 'hill', 'water', 'boat', 'car', 'bicycle', 'airplane', 'snowman', 'figure', 'butterfly', 'rabbit', 'horse', 'cow', 'elephant', 'duck', 'snail', 'tent', 'campfire'])
/** Things that come in numbers. */
const TWICE = new Set<string>(['star', 'cloud', 'bird', 'house', 'tree', 'conifer', 'palm', 'flower', 'grass', 'mushroom', 'mountain', 'hill', 'boat', 'fish', 'figure', 'heart', 'apple', 'balloon', 'butterfly', 'fence', 'car', 'rabbit', 'cow', 'duck', 'snail', 'tent', 'chair', 'icecream'])
const INSIDE = new Set<string>(['vase', 'apple', 'cup', 'candle', 'guitar', 'umbrella', 'flower', 'chair', 'table', 'cake', 'icecream'])
export const isOutside = (kind: string) => OUTSIDE.has(kind)

/** What one stroke can be by itself, if nothing hangs on it. */
const LONE = new Set<string>(['moon', 'cloud', 'mountain', 'hill', 'path', 'heart', 'water', 'lightning', 'fish', 'boat'])

const thing = (inks: Ink[], ids: number[], kind: Kind, conf: number): Thing => ({ ids, look: lookAt(ids.map((i) => inks[i]!)), kind, conf })
const tone = (k: Ink) => (k.neutral ? 'none' : toneOf(k.color))

/** A second look at what was not recognised by itself. `land`: heights of the lines that run right across; `open`: there is country in the picture. Returns what is still unknown. */
export function company(inks: Ink[], things: Thing[], loose: number[], land: number[], open: boolean): number[] {
  // nobody draws a lone eye among trees and houses, unless it is a big one
  for (const t of things.filter((o) => o.kind === 'eye' && o.look.g.diag < 200 && (land.length > 0 || things.some((q) => q !== o && OUTSIDE.has(q.kind))))) { things.splice(things.indexOf(t), 1); loose = [...loose, ...t.ids].sort((a, b) => a - b) }
  // two drops under a cloud are no stalk when more of them fall beside it
  for (const t of things.filter((o) => o.kind === 'mushroom')) { const lid = biggest(t.look.g.loops); if (lid && dripping(lid, t.look.g.m.filter((k) => k !== lid), loose.map((i) => inks[i]!.geo))) { things.splice(things.indexOf(t), 1); loose = [...loose, ...t.ids].sort((a, b) => a - b) } }
  // a crescent, a bow or a loop that other loose strokes hold on to is an ear or a leg, not a moon or a cloud
  for (const t of things.filter((o) => o.ids.length === 1 && LONE.has(o.kind) && inks[o.ids[0]!]!.neutral)) {
    const k = inks[t.ids[0]!]!.geo
    if (loose.filter((i) => inks[i]!.neutral && inks[i]!.geo.diag > 0.12 * k.diag && touches(k, inks[i]!.geo, 0.03 * k.diag + 5)).length < 2) continue
    things.splice(things.indexOf(t), 1)
    loose = [...loose, ...t.ids].sort((a, b) => a - b)
  }
  for (const t of things) if ((t.kind === 'mushroom' || t.kind === 'tree') && !t.look.best.some((b) => b.kind === t.kind && b.conf >= SURE) && floats(t.look, things)) { t.kind = 'balloon'; t.conf = 0.8 }
  const left = bodies(inks, things, adopt(inks, things, tails(inks, things, loose)))
  return left.length ? secondLook(inks, things, left, land, open) : left
}

/** A bag with a basket under it flies, high up or among clouds: no mushroom does. */
function floats(look: Look, things: Thing[]): boolean {
  const g = look.g, near = things.some((t) => t.kind === 'cloud' && Math.abs(t.look.g.cy - g.cy) < 0.6 * g.h)
  return g.m.length < 6 && (near || g.cy < 480) && thought(look, 'balloon') > (near ? 0.05 : 0.2) && !!look.find('balloon')?.parts.basket && look.fit('balloon') >= 1
}

/** Last touches, once everything has a name. Returns what is still unknown. */
export function tidy(inks: Ink[], things: Thing[], loose: number[]): number[] {
  for (const t of things) {
    // a peak without a point is a hill
    if (t.kind === 'mountain' && t.look.g.h < 0.6 * t.look.g.w && t.look.g.m.every((k) => !k.closed && !k.corners.length)) t.kind = 'hill'
    // and a small one much higher than wide is a cypress or a fir
    if (t.kind === 'mountain' && t.look.g.h > 1.3 * t.look.g.w && t.look.g.h < 330 && t.ids.length < 4) t.kind = 'conifer'
    // no grass is blue
    if (t.kind === 'grass' && t.look.g.w > 1.2 * t.look.g.h && t.ids.every((i) => tone(inks[i]!) === 'blue')) t.kind = 'water'
    if ((t.kind === 'water' || t.kind === 'path') && t.ids.length === 2 && sideBySide(inks[t.ids[0]!]!.geo, inks[t.ids[1]!]!.geo)) t.kind = courseOf(t.ids.map((i) => inks[i]!), things)
  }
  // a cloud or an apple on a stick is something else
  for (const t of things.filter((o) => ['cloud', 'apple', 'moon', 'heart'].includes(o.kind))) {
    const g = t.look.g, pole = loose.filter((i) => { const k = inks[i]!.geo, top = k.y[0]! < k.y[k.n - 1]! ? 0 : k.n - 1; return !k.closed && k.h > 0.45 * g.h && k.h > 1.3 * k.w && k.box[1] > g.box[1] + 0.3 * g.h && k.box[1] < g.box[3] + 0.08 * g.h && Math.abs(k.x[top]! - g.cx) < 0.25 * g.w })
    if (!pole.length || pole.length > 3) continue
    const ids = [...t.ids, ...pole].sort((a, b) => a - b), look = lookAt(ids.map((i) => inks[i]!)), all = look.again({ umbrella: 1, tree: 1, mushroom: 0.5, cloud: -4, apple: -4, moon: -4, heart: -4 })
    // the likeliest, or the first that has all its parts
    const b = all[0] && all[0].conf > 0.5 ? all[0] : all.find((q) => q.conf > 0.3 && look.fit(q.kind) >= 1)
    if (b && ['umbrella', 'tree', 'mushroom', 'flower'].includes(b.kind)) { things[things.indexOf(t)] = { ids, look, kind: b.kind, conf: Math.max(0.75, b.conf) }; loose = loose.filter((i) => !pole.includes(i)) }
    else if (t.kind !== 'cloud') { things.splice(things.indexOf(t), 1); loose = [...loose, ...t.ids].sort((a, b) => a - b) }
  }
  // the star on the tip of a fir belongs to it, however sure we are of the star; one that hangs in the sky above does not
  for (const s of things.filter((o) => o.kind === 'star')) {
    const k = s.look.g, t = things.find((o) => o.kind === 'conifer' && Math.abs(k.box[3] - o.look.g.box[1]) < 0.7 * k.h && Math.abs(k.cx - o.look.g.cx) < 0.2 * o.look.g.w)
    if (!t) continue
    const ids = [...t.ids, ...s.ids].sort((a, b) => a - b), look = lookAt(ids.map((i) => inks[i]!)), roles = look.find('conifer')?.roles
    if (!s.ids.every((i) => roles?.get(inks[i]!.geo) === 'star')) continue
    things[things.indexOf(t)] = { ids, look, kind: 'conifer', conf: t.conf }
    things.splice(things.indexOf(s), 1)
  }
  // and the cross on the tip of a roof belongs to the church
  for (const s of things.filter((o) => o.kind === 'star' && isAsterisk(o.look.g))) {
    const k = s.look.g, t = things.find((o) => o.kind === 'house' && Math.abs(k.box[3] - o.look.g.box[1]) < 0.25 * k.h && Math.abs(k.cx - o.look.g.cx) < 0.3 * o.look.g.w && k.diag < 0.6 * o.look.g.diag)
    if (!t) continue
    const ids = [...t.ids, ...s.ids].sort((a, b) => a - b)
    things[things.indexOf(t)] = { ...t, ids, look: lookAt(ids.map((i) => inks[i]!)) }
    things.splice(things.indexOf(s), 1)
  }
  // a zigzag of its own colour among the drops, or out of the cloud, is lightning
  for (const t of things.filter((o) => (o.kind === 'rain' || o.kind === 'cloud') && o.ids.length > 1)) {
    const f = t.look.find(t.kind), bolt = t.ids.filter((i) => isBolt(inks[i]!.geo) && tone(inks[i]!) !== 'blue' && (!f?.roles.get(inks[i]!.geo) || !inks[i]!.neutral))
    if (!bolt.length || bolt.length === t.ids.length) continue
    things[things.indexOf(t)] = { ...thing(inks, t.ids.filter((i) => !bolt.includes(i)), t.kind as Kind, t.conf) }
    for (const i of bolt) things.push(thing(inks, [i], 'lightning', 0.85))
  }
  merge(inks, things, 'water', 'grass', 'rain')
  return loose.length ? adopt(inks, things, lilies(inks, things, loose)) : loose
}

function secondLook(inks: Ink[], things: Thing[], loose: number[], land: number[], country: boolean): number[] {
  const open = loose.filter((i) => !detail(inks[i]!.geo, things)), used = new Set<number>()
  const has = (...k: string[]) => things.some((t) => k.includes(t.kind)), take = (ids: number[], kind: Kind, conf: number) => { things.push(thing(inks, ids, kind, conf)); ids.forEach((i) => used.add(i)) }
  const lists = clusters(open.map((i) => inks[i]!)).lists.map((l) => l.map((j) => open[j]!)), looks = lists.map((ids) => ({ ids, look: lookAt(ids.map((i) => inks[i]!)) }))
  const outdoors = () => country || things.some((t) => OUTSIDE.has(t.kind))
  // a sheet of circles, squares and triangles is a sheet of shapes
  const rings = open.filter((i) => inks[i]!.geo.closed && inks[i]!.geo.diag > 60) // asked once, not again for each of a thousand marks
  const pattern = !outdoors() && open.filter((i) => { const g = inks[i]!.geo; return g.closed && (isRound(g) || isTri(g) || isQuad(g)) }).length > 3

  // crosses, asterisks and dots high up
  const stars = looks.filter((l) => l.look.g.diag < 105 && l.look.g.cy < 470 && isAsterisk(l.look.g))
  if (stars.length > 1 || (stars.length && outdoors())) for (const s of stars) take(s.ids, 'star', 0.85)
  const night = has('star', 'moon') && !has('sun')
  if (night) for (const { ids, look: { g } } of looks) if (!used.has(ids[0]!) && ids.length === 1 && g.diag < 26 && g.cy < 380 && g.m[0]!.len < 90) take(ids, 'star', 0.75)

  weather(inks, things, open.filter((i) => !used.has(i)), take)
  lanes(inks, things, open.filter((i) => !used.has(i)), land, take)
  for (const { ids, look } of looks) {
    if (ids.some((i) => used.has(i))) continue
    const g = look.g, ink = inks[ids[0]!]!, k = ink.geo, out = outdoors()
    // what the whole looks like goes before a rule that wants to see something else in it, but does not speak up by itself
    const like = ids.length > 1 ? hunch(look) : null, say = (kind: Kind, conf: number) => take(ids, like?.told && like.kind !== 'eye' ? like.kind : kind, conf)
    if (g.diag < 190 && g.cy < 430 && isGull(g) && out) { say('bird', 0.8); continue }
    if (flats(g)) { say('house', 0.85); continue }
    if (g.cy > 460 && tuft(g) && (out || tone(ink) === 'green')) { say('grass', 0.78); continue }
    const first = look.best[0], other = !!first && first.kind[0] !== '-' && first.kind !== 'cloud' && first.conf >= SURE // peaks have three dents as well
    if (out && g.cy < 330 && g.w > 1.1 * g.h && ids.length < 3 && g.w < 520 && ['none', 'grey', 'blue'].includes(tone(ink)) && (!other || like?.told) && look.fit('cloud') >= 1) { say('cloud', 0.78); continue }
    if (floats(look, things)) { say('balloon', 0.8); continue }
    // no road comes out from under a face or a person
    const worn = things.some((t) => { const b = t.look.g.box, w = b[2] - b[0]; return (t.kind === 'face' || t.kind === 'figure') && g.box[1] > b[1] && g.box[1] < b[3] + 0.4 * (b[3] - b[1]) && g.box[2] > b[0] - 0.5 * w && g.box[0] < b[2] + 0.5 * w })
    const two = !worn && ids.length < 4 && g.box[3] > 600 && g.cy > 400 ? tracks(ids, inks) : null
    // two lines with sharp turns side by side are the edges of a bolt
    if (ids.length === 2 && g.cy < 500 && ids.every((i) => { const q = inks[i]!.geo; return !q.closed && q.corners.length >= 1 && q.h > 1.1 * q.w && q.straight > 0.55 }) && sideBySide(inks[ids[0]!]!.geo, inks[ids[1]!]!.geo) && look.fit('lightning') > 0) { say('lightning', 0.78); continue }
    // two lines by themselves are a river if they look like other people's; a road leads to something
    if (two && (out || thought(look, 'water') > 0.5) && two.some((i) => inks[i]!.geo.corners.length < 2) && (!land.length || g.box[1] > Math.min(...land) - 40)) { say(courseOf(two.map((i) => inks[i]!), things), 0.8); continue }
    const kind = ids.length === 1 && !pattern ? single(ink, k, out, night, rings.some((i) => i !== ids[0] && !used.has(i)) ? [] : land, land, has) : null
    if (kind && !(worn && kind === 'path')) {
      take(ids, kind, 0.8)
      if ((kind === 'sun' || kind === 'moon') && filled(k)) Object.assign(things[things.length - 1]!, { extra: [[ids[0]!, kind === 'sun' ? 'disc' : 'outline']], parts: { disc: [midX(k), midY(k), (k.w + k.h) / 4] } })
      if (kind === 'snowman') Object.assign(things[things.length - 1]!, { extra: [[ids[0]!, 'ball']], parts: { balls: eight(k)! } })
      continue
    }
    // a ring among stars, whatever marks it has on it
    if (night && !has('moon') && g.cy < 400 && g.diag < 420 && ids.length < 12 && !['red', 'green', 'pink'].includes(tone(ink)) && g.loops.some((q) => isRound(q) && q.w > 0.86 * g.w && q.h > 0.86 * g.h)) { say('moon', 0.8); continue }
    // one moon in a picture, unless it shows how they grow
    if (craters(g) && !has('sun') && things.every((t) => t.kind !== 'moon' || (t.look.g.diag > 0.5 * g.diag && t.look.g.diag < 2 * g.diag)) && g.cy < 400 && ['none', 'yellow', 'grey'].includes(tone(ink))) { say('moon', 0.8); continue }
    const inside = !out && things.some((t) => INSIDE.has(t.kind))
    if (!out && !inside) continue
    // and what is there already may well be there twice
    const more: Record<string, number> = { ...nudge(out ? OUTSIDE : INSIDE) }
    for (const t of things) if (TWICE.has(t.kind)) more[t.kind] = 1.8
    const b = look.again(more)[0]
    if (b && b.kind[0] !== '-' && b.conf >= SURE && !absurd(b.kind, look) && !(b.kind === 'eye' && g.diag < 200)) { things.push({ ids, look, kind: b.kind, conf: b.conf }); ids.forEach((i) => used.add(i)) }
  }
  // triangles side by side, or among other things that stand outdoors
  const tri = open.filter((i) => !used.has(i) && inks[i]!.geo.closed && upright(inks[i]!.geo)), wide = tri.filter((i) => inks[i]!.geo.w > 0.95 * inks[i]!.geo.h && inks[i]!.geo.diag > 200)
  if (!pattern) for (const i of tri) {
    const g = inks[i]!.geo, t = tone(inks[i]!)
    if (wide.includes(i) ? (wide.length > 1 && open.length === wide.length) || has('mountain', 'hill') || (land.length && g.w > 260) : g.h > 1.1 * g.w && (t === 'green' || has('conifer', 'tree', 'mountain', 'hill'))) take([i], wide.includes(i) ? 'mountain' : 'conifer', 0.78)
  }
  pots(inks, things, open.filter((i) => !used.has(i)), take)
  return loose.filter((i) => !used.has(i))
}

/**
 * Two long lines side by side that run down from the horizon: the banks of a river when they wind, a road when they are straight and
 * open out towards us. From a house to the foot of the picture they are a road too. They may lie too far apart to be one heap.
 */
function lanes(inks: Ink[], things: Thing[], open: number[], land: number[], take: (ids: number[], kind: Kind, conf: number) => void) {
  const long = open.filter((i) => { const k = inks[i]!.geo; return !k.closed && k.box[3] > 600 && k.h > 150 })
  if (long.length !== 2) return
  const two = long.map((i) => inks[i]!), [a, b] = two.map((k) => k.geo) as [Geo, Geo], top = Math.min(a.box[1], b.box[1]), x = (midX(a) + midX(b)) / 2
  if (!sideBySide(a, b, 1.6)) return
  const home = things.some((t) => (t.kind === 'house' || t.kind === 'castle') && Math.abs(t.look.g.box[3] - top) < 60 && Math.abs(t.look.g.cx - x) < 0.6 * t.look.g.w)
  if (home) { if (a.corners.length < 2 && b.corners.length < 2) take(long, courseOf(two, things), 0.8); return }
  if (!land.some((y) => Math.abs(a.box[1] - y) < 40 && Math.abs(b.box[1] - y) < 40)) return
  const end = (k: Geo, low: boolean) => k.x[(k.y[0]! > k.y[k.n - 1]!) === low ? 0 : k.n - 1]!, gap = (low: boolean) => Math.abs(end(a, low) - end(b, low))
  // the legs of a table are straight as well, but as far apart above as below
  if (Math.min(a.straight, b.straight) > 0.93) { if (gap(true) > 1.5 * gap(false)) take(long, courseOf(two, things), 0.8) } else take(long, ['none', 'blue'].includes(tone(two[0]!)) ? 'water' : courseOf(two, things), 0.8)
}

/** A disc that was filled in with one long scribble. */
const filled = (k: Geo) => !k.closed && k.len > 5 * Math.max(k.w, k.h) && Math.max(k.w, k.h) < 1.3 * Math.min(k.w, k.h) && k.hullA > 0.68 * k.w * k.h && k.hullA < 0.9 * k.w * k.h

/** A ring on a bigger ring in one go: the two balls of a snowman, x, y and radius each. */
function eight(k: Geo): number[] | null {
  if (k.h < 1.15 * k.w || k.h > 2.3 * k.w || !(k.closed || k.gap < 0.2)) return null
  // a notch on either side, where the head sits on the body
  const deep = (s: number) => k.pockets.filter((p) => p.depth > 0.1 && s * (k.x[p.at]! - midX(k)) > 0).sort((a, b) => b.depth - a.depth)[0], l = deep(-1), r = deep(1)
  if (!l || !r || Math.abs(k.y[l.at]! - k.y[r.at]!) > 0.14 * k.h) return null
  const neck = (k.y[l.at]! + k.y[r.at]!) / 2, half = (up: boolean) => { let a = Infinity, b = -Infinity; for (let i = 0; i < k.n; i++) if (k.y[i]! < neck === up) { a = Math.min(a, k.x[i]!); b = Math.max(b, k.x[i]!) } return [(a + b) / 2, b - a] as const }
  const [ux, up] = half(true), [lx, low] = half(false), top = neck - k.box[1], rest = k.box[3] - neck
  // and each half about as high as it is wide
  if (low < 1.05 * up || k.x[r.at]! - k.x[l.at]! > 0.95 * up || top < 0.6 * up || top > 1.5 * up || rest < 0.55 * low || rest > 1.5 * low) return null
  return [ux, neck - top / 2, (up + top) / 4, lx, neck + rest / 2, (low + rest) / 4]
}

/** One lone stroke, given its colour, its place and the company it keeps. `edge`: the horizon, when no other plain shapes stand about on it. */
function single(ink: Ink, k: Geo, out: boolean, night: boolean, edge: number[], land: number[], has: (...k: string[]) => boolean): Kind | null {
  const t = tone(ink), warm = t === 'yellow' || t === 'orange', y = midY(k)
  if (((k.closed && isRound(k) && k.corners.length < 3) || (warm && filled(k))) && k.diag > 34 && k.diag < 420 && !has('sun', 'moon')) {
    const dips = edge.some((l) => Math.abs(l - y) < 0.62 * k.h) // it rises or sets
    if (warm && (y < 480 || dips)) return night ? 'moon' : 'sun'
    if (dips && (t === 'none' || t === 'red' || t === 'pink')) return night ? 'moon' : 'sun'
    if (out && y < 330 && !night && (t === 'none' || t === 'red')) return 'sun'
    if (out && y < 330 && night && t !== 'red' && t !== 'green') return 'moon'
  }
  if (!has('sun', 'moon') && t !== 'green' && t !== 'blue' && cornerSun(k)) return 'sun'
  // a flat ring on the ground is a lake
  if (k.closed && k.w > 1.8 * k.h && k.w > 130 && k.quadR < 0.9 && k.solid > 0.8 && y > 440 && (t === 'blue' || (out && (t === 'none' || t === 'green') && (y > 540 || land.some((l) => y > l))))) return 'water'
  if (out && !has('snowman') && (t === 'none' || t === 'blue') && (land.length ? k.box[3] > Math.min(...land) - 40 : y > 400) && eight(k)) return 'snowman'
  if (k.closed) return null
  if (t === 'blue' && k.revX >= 5 && k.w > 240 && k.w > 1.5 * k.h && y > 380) return 'water'
  if (t === 'green' && k.revX + k.revY >= 6 && k.w > 1.8 * k.h && y > 480) return 'grass'
  if (k.revX >= 5 && k.w > 420 && k.w > 2 * k.h && y > 460 && t === 'none' && has('boat', 'fish')) return 'water'
  if (walled(k)) return null
  if (out && !k.revX && k.w > 200 && k.w > 1.5 * k.h && y > 200 && k.h > 0.12 * k.w && points(k) && Math.min(k.y[0]!, k.y[k.n - 1]!) > k.box[1] + 0.4 * k.h) return 'mountain'
  if (out && !k.revX && k.revY < 3 && k.w > 180 && !k.corners.length && Math.min(k.y[0]!, k.y[k.n - 1]!) > k.box[1] + 0.45 * k.h) {
    // a bow with its feet in the air is a rainbow, with its feet on the ground a hill
    if (y < 420 && k.h > 0.22 * k.w && k.w > 1.1 * k.h && k.box[3] < (land.length ? Math.min(...land) : 520) - 0.2 * k.h) return has('rainbow') ? null : 'rainbow'
    if (k.w > 260 && k.w > 1.6 * k.h && k.h > 0.14 * k.w && k.box[3] > 400) return 'hill'
  }
  if (k.w > 1.8 * k.h && k.revY >= 2 && k.revX <= 1 && y > 400 && (t === 'blue' || (has('boat', 'fish', 'water') && t === 'none'))) return 'water'
  return lane(ink, land)
}

/** One line that runs down to the lower edge, winding as it comes. */
function lane(ink: Ink, land: number[]): Kind | null {
  const k = ink.geo, t = tone(ink), top = k.box[1], from = land.length ? Math.min(...land) - 20 : 380
  if (k.closed || k.box[3] < 700 || top < from || k.h < 150 || k.w > 1.6 * k.h || k.revY > 1 || (k.straight > 0.97 && k.h > 3 * k.w)) return null
  return t === 'blue' ? 'water' : t === 'green' ? null : 'path'
}

const upright = (k: Geo) => { if (!isTri(k)) return false; let t = 0; for (let i = 1; i < k.n; i++) if (k.y[i]! < k.y[t]!) t = i; return k.x[t]! > k.box[0] + 0.25 * k.w && k.x[t]! < k.box[2] - 0.25 * k.w && k.tri.filter((i) => k.y[i]! > k.box[1] + 0.75 * k.h).length === 2 }

/** A box with rows of windows: a block of flats. */
function flats(g: ReturnType<typeof group>): boolean {
  const wall = g.loops.find((k) => isQuad(k) && k.w > 0.9 * g.w && k.h > 0.85 * g.h)
  if (!wall || g.diag < 90) return false
  const holes = within(g, wall).filter((q) => q.k.closed && q.s < 0.4 && isQuad(q.k))
  return holes.length >= 4 && new Set(holes.map((q) => Math.round(q.v * 5))).size >= 2 && new Set(holes.map((q) => Math.round(q.u * 5))).size >= 2
}

/** Blades that spring from one spot, or one small jagged line. */
function tuft(g: ReturnType<typeof group>): boolean {
  if (g.m.length === 1) { const k = g.m[0]!; return !k.closed && g.diag < 170 && k.corners.length >= 4 && k.h > 0.5 * k.w && k.revY >= 3 }
  if (g.m.length < 4 || g.m.some((k) => k.closed || k.gap < 0.3) || g.h > 1.8 * g.w) return false
  const e = (k: Geo) => (k.y[0]! > k.y[k.n - 1]! ? 0 : k.n - 1), foot = g.m.map((k) => k.x[e(k)]!), tip = g.m.map((k) => k.x[k.n - 1 - e(k)]!), wide = (v: number[]) => Math.max(...v) - Math.min(...v)
  return wide(foot) < 0.4 * wide(tip) && g.m.filter((k) => k.y[e(k)]! > g.box[1] + 0.55 * g.h).length >= 0.8 * g.m.length
}

/** A disc with three rings in it that are not a face. */
function craters(g: ReturnType<typeof group>): boolean {
  const disc = g.loops.find((k) => k.closed && isRound(k) && k.w > 0.9 * g.w && k.h > 0.9 * g.h)
  if (!disc || g.m.length < 4) return false
  const inn = within(g, disc)
  return inn.length === g.m.length - 1 && inn.filter((q) => q.k.closed && q.s < 0.6).length >= 3 && (FIND.face?.(g)?.fit ?? 0) < 0.75
}

/** What a flower stands in. */
function pots(inks: Ink[], things: Thing[], open: number[], take: (ids: number[], kind: Kind, conf: number) => void) {
  for (const i of open) {
    const k = inks[i]!.geo
    if (!(k.closed || k.gap < 0.35) || k.solid < 0.7 || k.w > 3 * k.h) continue
    if (things.some((t) => { const f = t.look.g; return (t.kind === 'flower' || t.kind === 'tree') && k.box[1] > f.box[1] + 0.45 * f.h && f.box[3] > k.box[1] - 0.06 * f.h && f.box[3] < k.box[3] + 0.05 * k.h && f.cx > k.box[0] - 0.2 * k.w && f.cx < k.box[2] + 0.2 * k.w && k.diag < 1.3 * f.diag && k.diag > 0.15 * f.diag && (t.kind === 'flower' || isQuad(k)) })) take([i], 'vase', 0.82)
  }
}

const nudges = new Map<Set<string>, Record<string, number>>()
function nudge(set: Set<string>): Record<string, number> {
  let n = nudges.get(set)
  if (!n) nudges.set(set, (n = Object.fromEntries([...set].map((k) => [k, 0.8]))))
  return n
}

/** Lies on or in something we know: a detail of it, not a thing of its own. */
export function detail(k: Geo, things: Thing[]): boolean {
  const x = midX(k), y = midY(k)
  return things.some(({ look: { g } }) => x > g.box[0] && x < g.box[2] && y > g.box[1] && y < g.box[3] && k.diag < 0.8 * g.diag && g.w * g.h < 420000)
}

/** Kinds whose finder says what a stroke is for; the others would adopt anything. */
const FUSSY = new Set<string>(['house', 'sun', 'moon', 'face', 'cat', 'tree', 'conifer', 'flower', 'boat', 'mountain', 'figure', 'snowman', 'car', 'castle', 'mushroom', 'umbrella', 'candle'])

/** A window drawn later, one more ray, snow on a peak: strokes join a thing when they play a part in it. */
/** A line that begins and ends beside the round body of somebody who sits, low down, is a tail, though it does not quite touch. */
function tails(inks: Ink[], things: Thing[], loose: number[]): number[] {
  for (const t of things) {
    if (t.kind !== 'cat' || t.extra || !seated(t.look)) continue
    const g = t.look.g, lim = 0.13 * g.diag, near = (x: number, y: number) => g.m.some((k) => { for (let i = 0; i < k.n; i++) if (Math.hypot(k.x[i]! - x, k.y[i]! - y) < lim) return true; return false })
    const own = loose.filter((i) => { const k = inks[i]!.geo, e = k.n - 1; return !k.closed && k.diag > 0.15 * g.diag && k.diag < 0.7 * g.diag && midY(k) > g.cy && (near(k.x[0]!, k.y[0]!) || near(k.x[e]!, k.y[e]!)) })
    if (own.length !== 1) continue
    const ids = [...t.ids, own[0]!].sort((a, b) => a - b)
    things[things.indexOf(t)] = { ids, look: lookAt(ids.map((i) => inks[i]!)), kind: 'cat', conf: t.conf, extra: [[own[0]!, 'tail']] }
    loose = loose.filter((i) => i !== own[0])
  }
  return loose
}

function adopt(inks: Ink[], things: Thing[], loose: number[]): number[] {
  let tries = 150 // each means looking at the whole thing again; ordinary drawings need a handful
  return loose.filter((i) => {
    const k = inks[i]!.geo, x = midX(k), y = midY(k)
    for (let q = 0; q < things.length; q++) {
      const t = things[q]!, g = t.look.g, pad = 0.16 * g.diag
      if (!FUSSY.has(t.kind) || t.extra || t.ids.length > 40 || k.diag > 0.7 * g.diag || x < g.box[0] - pad || x > g.box[2] + pad || y < g.box[1] - pad || y > g.box[3] + pad) continue
      if (tries-- <= 0) return true
      const ids = [...t.ids, i].sort((a, b) => a - b), look = lookAt(ids.map((j) => inks[j]!)), was = FIND[t.kind as Kind]!(g), now = FIND[t.kind as Kind]!(look.g)
      if (!was || !now || now.fit < was.fit || !now.roles.get(k) || (t.kind === 'conifer' && now.roles.get(k) === 'crown')) continue
      things[q] = { ids, look, kind: t.kind, conf: t.conf, grown: true }
      return false
    }
    return true
  })
}

/** The two strokes of these that run side by side. */
function tracks(ids: number[], inks: Ink[]): number[] | null {
  const all = ids.slice().sort((a, b) => inks[b]!.geo.len - inks[a]!.geo.len), long = all.slice(0, 2)
  // three lines side by side are no road; a few dashes down the middle are
  if (all.length > 2 && inks[all[2]!]!.geo.len > 0.6 * inks[all[1]!]!.geo.len) return null
  return long.length === 2 && sideBySide(inks[long[0]!]!.geo, inks[long[1]!]!.geo) ? long : null
}

/** Two lines that wind down side by side: water between banks, or a road. The colour decides, then where it leads. */
export function courseOf(two: Ink[], things: Thing[]): Kind {
  const c = tone(two[0]!) === 'none' ? tone(two[1]!) : tone(two[0]!), top = Math.min(...two.map((k) => k.geo.box[1])), x = (midX(two[0]!.geo) + midX(two[1]!.geo)) / 2
  if (c === 'blue') return 'water'
  if (c !== 'none' && c !== 'green') return 'path'
  if (things.some((t) => (t.kind === 'house' || t.kind === 'castle') && Math.abs(t.look.g.box[3] - top) < 60 && Math.abs(t.look.g.cx - x) < t.look.g.w + 160)) return 'path'
  return things.some((t) => t.kind === 'mountain' || t.kind === 'boat' || t.kind === 'bridge') ? 'water' : 'path'
}

/** Two open lines that go the same way, one beside the other, without crossing. */
export function sideBySide(a: Geo, b: Geo, wide = 0.75): boolean {
  if (a.closed || b.closed || a.h < 90 || b.h < 90 || Math.min(a.len, b.len) < 0.55 * Math.max(a.len, b.len)) return false
  const down = (g: Geo) => g.y[0]! <= g.y[g.n - 1]!, at = (g: Geo, t: number, p: Float64Array) => p[Math.round((down(g) ? t : 1 - t) * (g.n - 1))]!
  let side = 0, far = 0
  for (let i = 0; i <= 8; i++) { const dx = at(a, i / 8, a.x) - at(b, i / 8, b.x), dy = at(a, i / 8, a.y) - at(b, i / 8, b.y); if (Math.abs(dy) > 0.35 * Math.max(a.h, b.h)) return false; side += Math.sign(dx); far = Math.max(far, Math.abs(dx)) }
  return Math.abs(side) >= 7 && far < wide * Math.max(a.len, b.len)
}

/** Three waves are one sea, and a row of tufts is one meadow; two ponds far apart on a full page are two. */
function merge(inks: Ink[], things: Thing[], ...kinds: Kind[]) {
  for (const kind of kinds) {
    const own = things.filter((t) => t.kind === kind && (kind === 'water' ? t.look.g.m.some((k) => !k.closed && k.revY > 1) : t.look.g.m.every((k) => !k.closed)))
    while (own.length) {
      const sea = [own.pop()!]
      for (const a of sea) for (let i = own.length - 1; i >= 0; i--) if (kind !== 'water' || besides(a.look.g.box, own[i]!.look.g.box)) sea.push(...own.splice(i, 1))
      if (sea.length < 2) continue
      const lead = things.find((t) => sea.includes(t))!, ids = sea.flatMap((t) => t.ids).sort((a, b) => a - b)
      things[things.indexOf(lead)] = { ids, look: lookAt(ids.map((i) => inks[i]!)), kind, conf: Math.max(...sea.map((t) => t.conf)) }
      for (const t of sea) if (t !== lead) things.splice(things.indexOf(t), 1)
    }
  }
}

/** No further apart than the wider of the two is wide, or 200. */
function besides(a: Edges, b: Edges): boolean {
  const far = Math.max(200, a[2] - a[0], b[2] - b[0])
  return Math.max(a[0], b[0]) - Math.min(a[2], b[2]) < far && Math.max(a[1], b[1]) - Math.min(a[3], b[3]) < far
}

/** A quarter of a disc in a corner of the paper. */
export function cornerSun(k: Geo): boolean {
  if (k.closed || k.straight > 0.96 || k.corners.length > 1 || k.diag < 60 || k.diag > 420 || k.revX || k.revY) return false
  const e = k.n - 1, side = (i: number) => k.x[i]! < 45 || k.x[i]! > 955, top = (i: number) => k.y[i]! < 45
  if (!((side(0) && top(e)) || (side(e) && top(0)))) return false
  const c = through(k.x[0]!, k.y[0]!, k.x[e >> 1]!, k.y[e >> 1]!, k.x[e]!, k.y[e]!)
  return !!c && c[1] < 60 && (c[0] < 60 || c[0] > 940)
}

/** Drops and the cloud they fall from are one thing. */
function shower(inks: Ink[], things: Thing[], cloud: Thing, drops: number[], take: (ids: number[], kind: Kind, conf: number) => void) {
  take(drops, 'rain', 0.85)
  const own = things.pop()!, ids = [...cloud.ids, ...own.ids].sort((a, b) => a - b)
  things[things.indexOf(cloud)] = { ...thing(inks, ids, 'rain', 0.85), extra: [...cloud.ids.map((i): [number, string] => [i, 'cloud']), ...drops.map((i): [number, string] => [i, 'drop'])] }
}

/** Two or three sharp turns on the way down. */
/** Down in a zigzag. A line that turns up again at its end is a trunk with a foot, or a walking stick. */
const isBolt = (k: Geo): boolean => !k.closed && k.corners.length >= 2 && k.corners.length <= 7 && k.h > 1.1 * k.w && k.revX >= 1 && k.revY <= 1 && (k.revX > 1 || !k.revY) && k.straight > 0.45 && k.diag > 60

/** Many short strokes that lean the same way: rain in the sky, grass on the ground. */
function weather(inks: Ink[], things: Thing[], loose: number[], take: (ids: number[], kind: Kind, conf: number) => void) {
  // a few drops under a cloud are enough, if they are blue or closed
  for (const t of things.filter((o) => o.kind === 'cloud')) {
    const [x0, , x1, y1] = t.look.g.box, w = x1 - x0, below = loose.filter((i) => { const g = inks[i]!.geo; return midX(g) > x0 - 0.5 * w && midX(g) < x1 + 0.5 * w && midY(g) > t.look.g.cy && g.box[1] < y1 + 1.6 * w && g.diag < 1.7 * w && g.h > 0.8 * g.w })
    const wet = below.filter((i) => { const g = inks[i]!.geo; return (tone(inks[i]!) === 'blue' && g.diag < 0.6 * w) || (inks[i]!.neutral && (g.closed || g.gap < 0.2) && g.diag < 0.26 * w && g.h > 1.05 * g.w && midY(g) > y1 - 0.1 * w) })
    if (wet.length > 2 || (wet.length > 1 && wet.every((i) => tone(inks[i]!) === 'blue'))) { shower(inks, things, t, wet, take); loose = loose.filter((i) => !wet.includes(i)); continue }
    const bolt = below.filter((i) => isBolt(inks[i]!.geo) && inks[i]!.geo.h > 0.3 * w && inks[i]!.geo.box[1] < y1 + 0.3 * w)
    if (bolt.length && bolt.length < 4) { for (const i of bolt) take([i], 'lightning', 0.8); loose = loose.filter((i) => !bolt.includes(i)) }
  }
  const short = loose.filter((i) => { const g = inks[i]!.geo; return g.straight > 0.86 && g.diag < 150 && g.diag > 5 && g.h > 0.7 * g.w })
  if (short.length < 4) return
  const lean = (i: number) => { const g = inks[i]!.geo, e = g.n - 1, s = g.y[e]! >= g.y[0]! ? 1 : -1; return Math.atan2(s * (g.x[e]! - g.x[0]!), s * (g.y[e]! - g.y[0]!)) }
  const mid = (v: number[]) => v.sort((a, b) => a - b)[v.length >> 1]!, way = mid(short.map(lean)), long = mid(short.map((i) => inks[i]!.geo.diag))
  const alike = short.filter((i) => Math.abs(lean(i) - way) < 0.55 && inks[i]!.geo.diag < 2.6 * long && inks[i]!.geo.diag > 0.3 * long)
  const cloud = things.filter((t) => t.kind === 'cloud').find((t) => { const b = t.look.g.box; return alike.filter((i) => { const g = inks[i]!.geo; return midX(g) > b[0] - 50 && midX(g) < b[2] + 50 && midY(g) > (b[1] + b[3]) / 2 }).length >= 4 })
  const wet = alike.filter((i) => { const t = tone(inks[i]!); return (t === 'none' || t === 'blue' || t === 'grey') && midY(inks[i]!.geo) < 640 })
  if (cloud && wet.length >= 4) return shower(inks, things, cloud, wet, take)
  // whiskers in a head are no lawn, and neither are trunks under their crowns
  const caged = (g: Geo) => loose.some((j) => { const r = inks[j]!.geo; return r.closed && r !== g && ((r.diag > 2.5 * g.diag && holds(r, midX(g), midY(g))) || (r.diag > 0.8 * g.diag && touches(g, r, 4))) })
  const blades = alike.filter((i) => { const t = tone(inks[i]!), g = inks[i]!.geo; return midY(g) > 480 && !caged(g) && g.h > 1.2 * g.w && ['green', 'none', 'yellow', 'orange', 'brown'].includes(t) })
  if (blades.length >= 5 && blades.length > 0.6 * alike.length) return take(blades, 'grass', 0.78)
  // drops hang in the air: trunks, whiskers and table legs end on something
  if (!wet.length || wet.filter((i) => inks.every((k, j) => j === i || !touches(inks[i]!.geo, k.geo, 4))).length < 0.75 * wet.length) return
  const box = (f: (g: Geo) => number) => wet.map((i) => f(inks[i]!.geo))
  const meadow = lookAt(wet.map((i) => inks[i]!)).best[0]
  if (wet.length >= 6 && meadow?.kind === 'grass' && meadow.conf > 0.35) return take(wet, 'grass', 0.75)
  if (wet.length >= 6 && Math.max(...box(midX)) - Math.min(...box(midX)) > 1.5 * long && box(midY).reduce((a, b) => a + b, 0) / wet.length < 480) {
    take(wet, 'rain', 0.78)
    // what lies flat over the drops is what they fall from
    const under = (k: Geo) => wet.filter((i) => { const g = inks[i]!.geo; return midX(g) > k.box[0] - 0.1 * k.w && midX(g) < k.box[2] + 0.1 * k.w && midY(g) > midY(k) }).length
    for (const i of loose) { const k = inks[i]!.geo; if (!wet.includes(i) && k.closed && k.w > 1.3 * k.h && k.w > 1.2 * long && k.quadR < 0.9 && under(k) > 1 && midY(k) < Math.min(...box(midY)) + 0.5 * k.h) take([i], 'cloud', 0.75) }
  }
}
