/**
 * Takes a drawing apart into things.
 *
 * People draw one thing at a time, and the strokes of a thing touch, nearly touch or sit inside one another.
 * So: strokes that keep close form a cluster; if a cluster looks like one thing, it is one. If not, it is cut
 * along the order it was drawn in, wherever that makes the most ink look like something we know.
 */
import type { Kind } from '../types.ts'
import type { Ink } from './clean.ts'
import { hound } from './doubt.ts'
import { bareFace, headed, isTextbook } from './creatures.ts'
import { bands, rect, span, touches } from './find.ts'
import { dial, gazes, stares } from './people.ts'
import { holds, isPeak, isQuad, isRound, isTri, isUpright, midX, midY, peaks, type Geo } from './geom.ts'
import { biggest, waysIn } from './group.ts'
import { lookAt, toneOf, type Look } from './look.ts'
import { behind, bred, crested, dappled, goggled, leaning, seated, snouted, tamest, unmasked } from './heads.ts'
import { bonds } from './near.ts'
import { isAsterisk } from './parts.ts'
import { pairOf } from './sets.ts'
import { laidIn, stands } from './tables.ts'

/** Sure enough to say it out loud. */
export const SURE = 0.72

export interface Thing {
  /** places in the list of strokes, ascending */
  ids: number[]
  look: Look
  kind: string
  conf: number
  /** what single strokes play, over the word of its part finder; also strokes the finder never sees (a cat's body under its head) */
  extra?: [number, string][]
  /** parts it has besides the ones its finder knows */
  parts?: Record<string, number[]>
  /** strokes joined it after it had its name */
  grown?: boolean
}

export interface Ties { lists: number[][]; bond: (i: number, j: number) => number }

/** Which strokes keep close to which, as lists of places. */
export function clusters(inks: Ink[]): Ties {
  const n = inks.length, root = Array.from({ length: n }, (_, i) => i), link = new Float32Array(n * n)
  const top = (i: number): number => { while (root[i] !== i) i = root[i] = root[root[i]!]!; return i }
  const ray = bonds(inks.map((k) => k.geo), (i, j, v) => { link[i * n + j] = link[j * n + i] = v; if (root[i] !== root[j]) root[top(i)] = top(j) })
  const mx = inks.map((k) => midX(k.geo)), my = inks.map((k) => midY(k.geo))
  for (let i = 0; i < n && n > 4; i++) {
    const hub = inks[i]!.geo
    if (!hub.closed || !isRound(hub)) continue
    const reach = 2.7 * (hub.diag / 2.83), out: number[] = []
    let ways = 0
    for (let j = 0; j < n; j++) {
      const dx = Math.abs(mx[j]! - mx[i]!), dy = Math.abs(my[j]! - my[i]!)
      if (dx >= reach || dy >= reach || j === i || Math.hypot(dx, dy) >= reach) continue
      const way = ray(i, j)
      if (way >= 0) { out.push(j); ways |= 1 << way }
    }
    if (out.length >= 4 && waysIn(ways) >= 4) for (const j of out) { if (!link[i * n + j]) link[i * n + j] = link[j * n + i] = 0.3; root[top(i)] = top(j) }
  }
  const by = () => { const m = new Map<number, number[]>(); for (let i = 0; i < n; i++) { const r = top(i); if (!m.has(r)) m.set(r, []); m.get(r)!.push(i) } return [...m.values()] }
  let lists = by()
  // a ring made of several strokes holds what is inside it too
  let more = false
  for (const l of lists) {
    if (l.length < 2 || l.length > 14) continue
    for (const r of lookAt(l.map((i) => inks[i]!)).g.loops) if (r.of) for (let j = 0; j < n; j++) {
      const k = inks[j]!.geo
      if (top(j) !== top(l[0]!) && k.diag < r.diag && holds(r, midX(k), midY(k))) { for (const i of l) if (r.of.includes(inks[i]!.geo)) link[i * n + j] = link[j * n + i] = 0.5; root[top(j)] = top(l[0]!); more = true }
    }
  }
  if (more) lists = by()
  return { lists, bond: (i, j) => link[i * n + j]! }
}

const worth = (k: Ink) => Math.sqrt(k.geo.len + 4)
/** What it costs to tear apart strokes that end on one another. */
const TEAR = 0.75

/**
 * Where the finder is strict and finds everything, and the table knows nothing better, less trust in it is enough.
 * Measured on doodles kept aside: for the kinds not listed here this would be wrong more often than right.
 */
const AGREED: Record<string, number> = { bird: 0.35, flower: 0.6, butterfly: 0.66, vase: 0.4, castle: 0.5, car: 0.5, airplane: 0.6, cup: 0.51 }
/** The same for all the strokes of a heap together. */
const WHOLLY: Record<string, number> = { house: 0.68, cloud: 0.55, bridge: 0.55, candle: 0.55 }

/**
 * The table was told to be careful with what came to it later, and with bows, posts and stems. So when it thinks of one of these before
 * anything else, for all the strokes of a heap together, less is enough: at this confidence at least five in six were right.
 */
const FAIR: Record<string, number> = {
  chair: 0.6, table: 0.45, tent: 0.42, snail: 0.45, horse: 0.3, bear: 0.42, cow: 0.42, duck: 0.2, cake: 0.5, icecream: 0.5, campfire: 0.5, rabbit: 0.62,
  palm: 0.55, fence: 0.64, castle: 0.62, mushroom: 0.5, snowman: 0.5, rain: 0.62, sun: 0.55, dog: 0.5, bridge: 0.62, lightning: 0.62,
}

/** Animals the table hardly dares to name. */
const SHY = new Set<string>(['bear', 'cow', 'horse', 'elephant'])

/** What a run of strokes is, if we can name it. A head with ears on top is no person's, and not everything on four legs is a dog. */
function name(inks: Ink[], ids: number[], part = false): Thing | null {
  const t = read(inks, ids, part)
  if (t && ((t.kind === 'dog' && snouted(t.look.g)) || ((t.kind === 'face' || t.kind === 'cat') && goggled(t.look.g)))) return null
  const other = t?.kind === 'face' ? crested(t.look.g) : t?.kind === 'dog' ? (dappled(t.look) ? 'cow' : hound(t.look)) : null
  if (t?.kind === 'dog' && !other) return null
  return t && other && other !== t.kind ? { ids, look: t.look, kind: other, conf: 0.8 } : t
}

function read(inks: Ink[], ids: number[], part = false): Thing | null {
  const look = lookAt(ids.map((i) => inks[i]!))
  // two or three short lines through one point: how most people dot a night sky
  if (isAsterisk(look.g)) return look.g.diag < 110 && look.g.cy < 480 ? { ids, look, kind: 'star', conf: 0.85 } : null
  const oars = ids.length < 5 ? rowing(look) : null
  if (oars) return { ids, look, kind: 'boat', conf: 0.8, extra: ids.map((i): [number, string] => [i, oars.includes(inks[i]!.geo) ? 'oar' : 'hull']), parts: { hull: rect(look.g.m.find((k) => !oars.includes(k))!) } }
  const who = seated(look) ?? bred(look)
  if (who) return { ids, look, kind: who, conf: 0.95 }
  const b = (part ? look.among : look.best)[0], sure = b && b.kind[0] !== '-' && b.conf >= SURE && !absurd(b.kind, look), own = sure && b.conf > 0.86 ? null : complete(look, sure ? b.kind : '', part)
  // battlements and towers, and of a house not even the roof
  if (b?.kind === 'house' && b.conf >= SURE && fortified(look)) return { ids, look, kind: 'castle', conf: Math.max(0.75, b.conf) }
  if (own) return { ids, look, kind: own, conf: 0.8 }
  if (b?.kind === 'car' && !sure && !part && b.conf > 0.08 && boxy(look) && !absurd('car', look)) return { ids, look, kind: 'car', conf: 0.75 }
  // eyes and a mouth in one closed line and nothing outside it: a face, whatever that line looks like without them
  if (sure && OUTLINES.has(b.kind) && masked(look)) return { ids, look, kind: 'face', conf: 0.8 }
  // pointed ears or whiskers on four legs
  if (sure && b.kind === 'dog' && look.fit('cat') >= 1 && look.fit('dog') < 1 && (look.best.some((q) => q.kind === 'cat' && q.conf > 0.12) || [...(look.find('cat')?.roles.values() ?? [])].filter((r) => r === 'whisker').length > 2)) return { ids, look, kind: 'cat', conf: b.conf }
  if (sure) return { ids, look, kind: b.kind, conf: b.conf }
  // a tent with nothing in it is a mountain, a stem under a round top without a petal a tree
  if (b?.kind === 'tent' && absurd('tent', look) && look.best[1]?.kind === 'mountain' && look.best[1].conf > 0.3) return { ids, look, kind: 'mountain', conf: 0.75 }
  if (b?.kind === 'flower' && !part && look.fit('flower') < 0.25 && look.fit('tree') >= 1 && look.best[1]?.kind === 'tree' && look.best[1].conf > 0.15) return { ids, look, kind: 'tree', conf: 0.75 }
  // half sure of a dog, with some of its parts, or less sure with all of them: many a dog drawn in haste is no more than that, and nobody draws a zebra as often.
  // where the table is sure of four legs only, legs under a back drawn in one line are enough
  const dog = b?.kind === '-beast' ? look.best[1] : b
  if (dog?.kind === 'dog' && !part && !absurd('dog', look) && ((dog.conf >= 0.35 && look.fit('dog') >= 0.25) || (dog.conf >= 0.2 && look.fit('dog') >= (b!.kind === '-beast' && b!.conf + dog.conf >= 0.5 ? 0.6 : 1)))) return { ids, look, kind: 'dog', conf: 0.75 }
  // surely one of those on four legs, and more a cow than any other
  if (b?.kind === 'cow' && !part && b.conf >= 0.4 && look.fit('dog') >= 0.6 && look.best.reduce((s, q) => s + (HERD.has(q.kind) ? q.conf : 0), 0) >= SURE && !absurd('dog', look)) return { ids, look, kind: 'cow', conf: 0.75 }
  if (b?.kind === 'cat' && !part && b.conf >= 0.67) return { ids, look, kind: 'cat', conf: 0.75 }
  // a body and a tail, and the table leans that way too
  if (b?.kind === 'fish' && b.conf >= 0.65 && !part && look.fit('fish') >= 0.8) return { ids, look, kind: 'fish', conf: 0.75 }
  // balls that grow downward, and arms, a hat or a face to go with them; or balls alone, if the table leans that way
  if (b?.kind === 'snowman' && b.conf >= 0.4 && !part && built(look, true)) return { ids, look, kind: 'snowman', conf: 0.75 }
  if (!part && b && b.conf >= (FAIR[b.kind] ?? 2) && !absurd(b.kind, look) && !((b.kind === 'lightning' ? look.best[1]?.kind[0] === '-' : b.kind === 'rabbit') && look.best[1]!.conf > 0.15)) return { ids, look, kind: b.kind as Kind, conf: 0.75 }
  // the outline of a house drawn with a trembling hand, and what is in it: a door, a window
  if (b?.kind === 'house' && b.conf >= 0.55 && !part && crooked(look)) return { ids, look, kind: 'house', conf: 0.75 }
  // short lines that all fall the same way
  if (b?.kind === 'rain' && b.conf >= 0.4 && !part && look.fit('rain') >= 0.7 && !absurd('rain', look)) return { ids, look, kind: 'rain', conf: 0.75 }
  // as long as nothing else has all its parts too
  const next = look.best[1], alone = !part && !(next && next.conf > 0.25 && look.fit(next.kind) >= 1)
  // one wavy line may be both
  if (b?.kind === 'bird' && next?.kind === 'water' && next.conf > 0.3 && look.g.m.length === 1) return null
  return b && b.conf >= ((alone ? WHOLLY[b.kind] : null) ?? AGREED[b.kind] ?? 2) && look.fit(b.kind) >= (b.kind === 'mushroom' || b.kind === 'bird' || b.kind === 'flower' ? 0.8 : 1) && !absurd(b.kind, look) ? { ids, look, kind: b.kind, conf: 0.75 } : null
}

/** One line goes round it all, highest near the middle; two small things or more are inside, and nothing is outside. */
function crooked(look: Look): boolean {
  const g = look.g, k = biggest(g.m)
  if (!k || g.m.length < 3 || k.w < 0.9 * g.w || k.h < 0.9 * g.h || k.solid < 0.75) return false
  let top = 0
  for (let i = 1; i < k.n; i++) if (k.y[i]! < k.y[top]!) top = i
  return Math.abs(k.x[top]! - midX(k)) < 0.3 * k.w && g.m.every((o) => o === k || (o.diag < 0.5 * k.diag && o.box[0] > k.box[0] && o.box[2] < k.box[2] && o.box[1] > k.box[1] + 0.2 * k.h && o.box[3] < k.box[3] + 0.05 * k.h))
}

/** Nobody needs to ask what that is: round balls one on the other, the lower the bigger, and something that only a snowman has. */
function built(look: Look, bare = false): boolean {
  const f = look.find('snowman'), balls = f?.parts.balls ?? [], roles = [...(f?.roles ?? [])], n = (...r: string[]) => roles.filter(([, q]) => r.includes(q)).length
  if (!f || f.fit < 1 || balls.length < 6 || roles.some(([k, r]) => r === 'ball' && k.w > 1.45 * k.h)) return false
  for (let i = 5; i < balls.length; i += 3) if (balls[i]! < (bare ? 0.85 : 1.08) * balls[i - 3]!) return false
  return bare || n('arm') + n('hat') + n('eye') + n('nose') + n('button') > (balls.length > 6 ? 0 : 1)
}

/**
 * Walls, a roof and a door are a house, however unlike other people's it is; the same goes for four legs under a long body.
 * Only kinds whose anatomy next to nothing else shares: each of these finders is fooled by fewer than 1 in 150 other drawings.
 */
function complete(look: Look, rival: string, part: boolean): Kind | null {
  if (rival && look.fit(rival) >= 0.25) return null
  // the table has to think of it too: what it held for impossible was right 5 times in 150, on doodles kept aside
  const g = look.g, n = g.m.length, house = look.find('house'), said = (kind: string) => look.best.find((b) => b.kind === kind)?.conf ?? 0
  if (house && walled(look)) return 'house'
  if (house && house.fit >= 1 && (house.parts.door || house.parts.windows) && said('house') > (g.m.some((k) => !house.roles.has(k)) || (part && n < 4) ? 0.1 : 0.02) && !(look.best[0]?.kind === 'castle' && look.best[0].conf > 0.4)) return 'house'
  // arms and legs, but the table sees a bear in it: a stuffed one
  if (look.fit('figure') >= 0.95 && look.fit('cat') < 0.7) {
    // four legs and a tail are as many lines as two arms and two legs: if the table sees an animal and nobody else, it is none of us
    const pet = look.best[0]
    if (pet && pet.conf >= 0.3 && BEASTS.has(pet.kind) && pet.kind !== 'bear' && said('figure') < 0.05 && said('face') < 0.1) return pet.kind === 'cat' ? 'cat' : null
    return said('bear') > 0.35 && g.loops.length > 2 ? 'bear' : 'figure'
  }
  const walls = look.fit('castle') >= 1 && said('castle') > 0.2 && said('castle') > said('fence') // spread fingers have battlements too, and so have pickets
  if (n < 3) return look.fit('heart') >= 0.95 && said('heart') > 0.1 && g.m.every((k) => k.w < 1.8 * k.h || k.diag < 0.5 * g.diag) && !(look.best[0]?.kind === '-circle' && look.best[0].conf > 0.9) ? 'heart' : walls ? 'castle' : null
  if (isTextbook(look.find('butterfly'), g) || (said('butterfly') > 0.2 && mirrored(look))) return 'butterfly'
  if (n > 40) return null
  // what looks back at us is alive: ears are no towers, and eyes no wheels
  const alive = Math.max(look.fit('face'), look.fit('cat')) >= 0.7
  const flaps = [...(look.find('dog')?.roles.values() ?? [])].includes('ear') // legs they share with cows and turtles
  const first = look.best[0], beast = !!first && first.conf > 0.12 && BEASTS.has(first.kind), thought = (kind: string) => said(kind) > (THINGS.has(kind) ? (kind === 'castle' ? 0.2 : 0.5) : kind === 'bird' ? 0.15 : kind === 'fish' ? 1 : kind === 'dog' && flaps ? 0.24 : 0.3)
  for (const kind of ['bird', 'dog', 'cat', 'car', 'bicycle', 'castle', 'fish'] as const) if ((kind === 'castle' ? walls : look.fit(kind) >= 1) && !(alive && THINGS.has(kind)) && (kind !== 'bicycle' || rolls(look)) && (kind !== 'car' || stable(look)) && (thought(kind) || (!part && textbook(kind, look)))) return kind
  if (n < 8 && bareFace(g)) return 'face'
  // two rings and a line are on many a machine as well
  if (said('face') < 0.03 && said('-sitter') < 0.1 && !crested(g)) return null
  if (stares(look.find('face')) || (!beast && gazes(g)) || (first?.kind === 'face' && gazes(g))) return 'face'
  // a head with a smile in it, unless the table thinks of an animal
  if (!headed(g) || dial(g)) return null
  return !beast || first.kind === 'face' ? 'face' : first.kind === 'cat' && first.conf > 0.5 && look.fit('cat') >= 0.75 ? 'cat' : null
}

/** Four closed walls, a closed roof on them, a door or a window, and nothing left over: of 15,000 doodles kept aside one was like that and no house, a boat the table was sure of. */
function walled(look: Look): boolean {
  const f = look.find('house')
  if (!f || f.fit < 1 || !(f.parts.door || f.parts.windows) || look.g.m.some((k) => !f.roles.has(k))) return false
  const [wall, roof] = ['wall', 'roof'].map((r) => [...f.roles].filter(([, q]) => q === r).map(([k]) => k)) as [Geo[], Geo[]]
  return wall.length === 1 && roof.length === 1 && wall[0]!.closed && isQuad(wall[0]!) && roof[0]!.closed && isTri(roof[0]!)
}

/** A body, one closed wing on either side of it, as large as the other, and nothing else: of all doodles looked at only butterflies had that and a table that thought of one. */
function mirrored(look: Look): boolean {
  const f = look.find('butterfly'), wings = f && f.fit >= 1 && look.g.m.length === 3 ? [...f.roles].filter(([k, r]) => r === 'wing' && (k.closed || k.gap < 0.2)).map(([k]) => k) : [], [a, b] = wings
  return wings.length === 2 && Math.max(a!.w, b!.w) < 1.4 * Math.min(a!.w, b!.w) && Math.max(a!.h, b!.h) < 1.4 * Math.min(a!.h, b!.h)
}

/** What one closed line can be by itself. */
const OUTLINES = new Set(['conifer', 'heart', 'moon', 'mountain', 'hill', 'balloon', 'apple', 'cloud', 'tree', 'fish'])
function masked(look: Look): boolean {
  const f = look.fit('face') >= 1 ? look.find('face') : null, hub = f && [...f.roles].find(([, r]) => r === 'outline')?.[0], { eyeL: l, eyeR: r, mouth: m } = f?.parts ?? {}
  if (!hub || !hub.closed || !l || !r || !m || look.g.m.length > 12) return false
  const dx = Math.abs(l[0]! - r[0]!), pair = [l, r].map((e) => look.g.m.find((k) => k !== hub && Math.hypot(midX(k) - e[0]!, midY(k) - e[1]!) < 1))
  return look.g.m.every((k) => k === hub || fills(hub, k)) && dx > 0.14 * hub.w && Math.abs(l[1]! - r[1]!) < 0.25 * dx && m[4]! - m[0]! > 0.6 * dx && pair.every(Boolean) && (pair[0]!.diag + 8) / (pair[1]!.diag + 8) < 2 && (pair[1]!.diag + 8) / (pair[0]!.diag + 8) < 2
}

/** What never looks back at us. */
const THINGS = new Set(['car', 'bicycle', 'castle', 'balloon', 'chair', 'table', 'tent', 'campfire', 'cake', 'icecream'])
const HERD = new Set<string>(['cow', 'dog', 'horse', '-beast'])
const LANDS = new Set(['mountain', 'hill', 'water'])
/** Of these a part may well look like something else, and be complete. */
const LIVING = new Set(['face', 'figure', 'eye', 'cat', 'dog', 'bird', 'fish', 'butterfly', 'rabbit', 'horse', 'cow', 'bear', 'elephant', 'duck', 'snail', 'snowman', 'flower'])
/** What may have a head with a smile in it, and is no portrait. */
const BEASTS = new Set(['face', 'dog', 'cat', 'bird', 'rabbit', 'horse', 'bear', 'elephant', 'duck', 'snail', 'cow', '-rabbit', '-beast'])

/** A van, a bus, a truck: two wheels under a box without a notch. Roller skates have wheels as well, but they are cut like an L. */
function boxy(look: Look): boolean {
  const body = biggest(look.g.loops)
  return look.fit('car') >= 1 && !!body && body.solid > 0.95 && body.hullA > 0.72 * body.w * body.h && stable(look)
}

/** The wheels of a car stand well apart, two leaves on a stem do not; and they reach below its body, as the craters of a moon do not. */
function stable(look: Look): boolean {
  const f = look.find('car'), [ax, ay, ar, bx, by, br] = f?.parts.wheels ?? [], moon = [...(f?.roles ?? [])].some(([k, r]) => r === 'body' && k.closed && isRound(k) && k.w < 1.3 * k.h && Math.max(ay! + ar!, by! + br!) < k.box[3])
  return br !== undefined && bx! - ax! > 0.2 * look.g.w && !moon
}

/** A bird, a fish or a bicycle as in a book for children needs nobody else's word: every part in its place, and hardly anything besides. */
function textbook(kind: Kind, look: Look): boolean {
  const g = look.g, f = look.find(kind)!, n = (r: string) => [...f.roles].filter(([, q]) => q === r).length
  if (kind === 'bird') return n('head') === 1 && n('beak') > 0 && n('eye') > 0 && n('leg') < 3 && n('leg') + n('tail') + n('wing') > 1 && g.m.every((k) => f.roles.has(k) || k.diag < 0.15 * g.diag)
  // a head, a body and the legs under it, not a line left over, and nothing else that it might be: 2 of 15,000 doodles kept aside were like that and no animal
  if (kind === 'dog') return n('leg') > 2 && !!f.parts.head && !((look.best[0]?.conf ?? 0) > 0.35) && g.m.every((k) => f.roles.has(k) || k.diag < 0.12 * g.diag) && !absurd('dog', look)
  if (kind === 'fish') {
    // the tail at one end and nothing else outside; the eye towards the other
    const body = [...f.roles].find(([, r]) => r === 'outline')?.[0], out = body ? g.m.filter((k) => k !== body && !holds(body, midX(k), midY(k))) : [], way = out.length ? Math.sign(midX(out[0]!) - midX(body!)) : 0
    return !!way && body!.closed && body!.solid > 0.95 && body!.pockets.length < 2 && body!.w > 1.15 * body!.h && out.every((k) => (midX(k) - midX(body!)) * way > 0.4 * body!.w && Math.abs(midY(k) - midY(body!)) < 0.35 * body!.h) && g.m.some((k) => !out.includes(k) && k.diag < 0.35 * body!.diag && (midX(k) - midX(body!)) * way < 0)
  }
  const [ax, ay, ar, bx, by, br] = (kind === 'bicycle' && f.parts.wheels) || [], r = (ar! + br!) / 2
  if (br === undefined) return false
  // two wheels alike and level, and a frame that joins their hubs
  const near = (k: Geo) => Math.min(Math.hypot(midX(k) - ax!, midY(k) - ay!), Math.hypot(midX(k) - bx!, midY(k) - by!)) < 0.8 * r && k.diag < 3.4 * r, rest = g.m.filter((k) => !near(k)), rings = g.loops.filter((k) => !k.of && near(k) && isRound(k) && k.diag > 1.9 * r)
  if (rings.length < 2 || Math.max(ar!, br) > 1.4 * Math.min(ar!, br) || Math.abs(ay! - by!) > 0.4 * r || bx! - ax! < 2.6 * r || bx! - ax! > 9 * r || (rest.length < 3 && !rest.some((k) => k.closed))) return false
  const [x0, , x1, y1] = span(rest)
  return y1 < (ay! + by!) / 2 + 0.6 * r && x0 > ax! - 1.6 * r && x1 < bx! + 1.6 * r && [[ax!, ay!], [bx!, by!]].every(([x, y]) => rest.some((k) => [0, k.n - 1].some((i) => Math.hypot(k.x[i]! - x!, k.y[i]! - y!) < 1.2 * r)))
}

/** A flat bowl, wider above than below, and one or two straight lines that go in over its edge and out below it: a rowing boat and its oars. */
function rowing(look: Look): Geo[] | null {
  const { m } = look.g, hull = m.length > 1 ? biggest(m) : null
  if (!hull || !hull.closed || hull.w < 2.2 * hull.h || hull.w > 9 * hull.h || hull.solid < 0.85) return null
  const { w } = bands([hull], hull.box), oars = m.filter((k) => k !== hull)
  return w[1]! > 0.85 && w[8]! < 0.88 * w[1]! && w[8]! > 0.35 && oars.length < 3 && oars.every((k) => !k.closed && k.straight > 0.93 && k.h > 1.1 * hull.h && k.len < 1.2 * hull.w && k.box[1] < hull.box[1] - 0.2 * hull.h && k.box[3] > hull.box[1] + 0.7 * hull.h && k.w > 0.2 * k.h && k.box[0] > hull.box[0] - 0.2 * hull.w && k.box[2] < hull.box[2] + 0.2 * hull.w) ? oars : null
}

/** A pond under a tree and a hill has the parts of a boat. People do draw hulls as ovals, but then the table is sure of the boat. */
function lake(look: Look): boolean {
  const hull = [...(look.find('boat')?.roles ?? [])].find(([, r]) => r === 'hull')?.[0]
  return !!hull && hull.closed && hull.circ > 0.5 && hull.quadR < 0.72 && hull.corners.length < 3 && (look.best.find((b) => b.kind === 'boat')?.conf ?? 0) < 0.8
}

/** Wheels are round, wings are not. Each is a ring of its own, and no line runs around both: so two houses are none, and neither are eyes. */
function rolls(look: Look): boolean {
  const f = look.find('bicycle'), [ax, ay, ar, bx, by, br] = f?.parts.wheels ?? [], w = [...(f?.roles ?? [])].filter(([, r]) => r === 'wheel').map(([k]) => k), big = Math.max(0, ...w.map((k) => k.diag))
  const ring = (x: number, y: number, r: number) => w.some((k) => (k.closed ? isRound(k) : k.gap < 0.25) && k.diag > 1.9 * r && Math.hypot(midX(k) - x, midY(k) - y) < 0.4 * r)
  return br !== undefined && w.every((k) => !k.closed || k.diag < 0.7 * big || (k.circ > 0.74 && k.quadR < 0.8)) && ring(ax!, ay!, ar!) && ring(bx!, by!, br) && !look.g.loops.some((k) => holds(k, ax!, ay!) && holds(k, bx!, by!))
}

/**
 * What the whole looks like, if only half surely, when all the parts of such a thing are there. A part of it that goes by another
 * name is then nearly always a mistake: on doodles kept aside the part was right 3 times in 21, the whole 13 times.
 */
export function hunch(look: Look): { look: Look; kind: Kind; told: boolean } | null {
  const b = look.best[0]
  if (!b || b.kind[0] === '-' || b.conf < 0.3 || look.fit(b.kind) < 1 || absurd(b.kind, look) || (THINGS.has(b.kind) && look.fit('face') >= 1)) return null
  const f = look.find(b.kind)!
  let all = 0, said = 0
  for (const k of look.inks) { all += worth(k) ** 2; if (f.roles.has(k.geo)) said += worth(k) ** 2 }
  return { look, kind: b.kind as Kind, told: b.conf >= 0.45 && said > 0.95 * all }
}

/** What people do draw with two or three straight lines. */
const PLAIN = new Set(['mountain', 'bird', 'star', 'path', 'grass', 'rain', 'water', 'lightning', 'fence', 'airplane'])

/** How many of these rings stand side by side: a rim round a rim is one wheel. */
function apart(ks: Geo[]): number {
  const seen: number[] = []
  for (const k of ks) if (!seen.some((x) => Math.abs(x - midX(k)) < 0.5 * k.w)) seen.push(midX(k))
  return seen.length
}

/** Battlements and all, the table thinks of a castle too, and there is nothing of a house but the outline. */
const fortified = (look: Look) => look.fit('house') < 0.25 && look.fit('castle') >= 0.8 && look.best.some((q) => q.kind === 'castle' && q.conf > (look.fit('castle') >= 1 ? 0.05 : 0.08))

/** Drops fall in more rows than one, slanting, short or uneven. A few long upright lines from the underside of a body down to one level are its legs. */
function legged(g: Look['g']): boolean {
  const legs = g.m.filter((k) => !k.closed && k.straight > 0.85 && k.h > 2.5 * k.w && k.h > 0.25 * g.h), rest = g.m.filter((k) => !legs.includes(k))
  if (legs.length < 3 || legs.length > 6 || !rest.length || rest.length > 4) return false
  const [x0, , x1, y1] = span(rest), w = x1 - x0, foot = legs.map((k) => k.box[3]), h = Math.min(...legs.map((k) => k.h))
  return w > 0.7 * g.w && h > 0.2 * w && Math.max(...foot) - Math.min(...foot) < 0.25 * h && legs.every((k) => Math.abs(k.box[1] - y1) < 0.16 * w)
}

/** Lightning does not strike below the horizon, a mountain is bigger than a thumb, and one black bow is no rainbow. */
export function absurd(kind: string, look: Look): boolean {
  const g = look.g
  if (kind === 'house' && fortified(look)) return true
  // a line and a dot are no palm tree, whatever else is in the picture
  if (g.diag < 14 || (g.m.length < 4 && !PLAIN.has(kind) && g.m.every((k) => k.straight > 0.93 || k.diag < 14))) return true
  if (kind === 'rain') return legged(g)
  // a round head held out at one end of the arch, and nothing like it at the other: a turtle
  if (kind === 'bridge') { const ends = g.loops.filter((k) => isRound(k) && k.circ > 0.88 && k.w < 0.35 * g.w && k.h > 0.15 * g.h && (midX(k) < g.box[0] + 0.15 * g.w || midX(k) > g.box[2] - 0.15 * g.w)); return ends.length === 1 }
  // a bolt out of a cloud, not cloud and bolt
  if (kind === 'lightning') return g.cy > 500 || (g.m.length > 1 && g.m.some((k) => (k.closed || k.gap < 0.25) && k.w > 1.4 * k.h && k.hullA > 0.25 * g.w * g.h))
  // hair, an eye, an ear and a mouth are not what a crown is full of
  if (kind === 'tree') return g.m.length > 8 && look.fit('face') >= 0.7
  // a line that crosses itself again and again is a tangle, not a wave
  if (kind === 'water' && g.m.length === 1 && toneOf(look.inks[0]!.color) !== 'blue' && g.m[0]!.cross > 7 && g.m[0]!.revX > 1) return true
  // a cup with a small line well inside it, and little else of a cup, is a head with a mouth
  if (kind === 'cup' && look.fit('cup') < 0.5 && g.m.length < 5) { const c = biggest(g.m); if (c && g.m.some((k) => k !== c && !k.closed && k.w > 1.5 * k.h && k.w < 0.4 * c.w && k.box[0] > c.box[0] + 0.15 * c.w && k.box[2] < c.box[2] - 0.15 * c.w && midY(k) > c.box[1] + 0.35 * c.h && midY(k) < c.box[3] - 0.12 * c.h)) return true }
  if (kind === 'face') return dial(g)
  if (kind === 'car') {
    // more than three wheels side by side, or puffs of steam over the roof: a train
    const low = g.loops.filter((k) => isRound(k) && k.box[3] > g.box[3] - 0.22 * g.h && k.h < 0.6 * g.h), roof = Math.min(...g.m.filter((k) => low.every((r) => k !== r) && k.w > 0.4 * g.w).map((k) => k.box[1]))
    const puffs = g.loops.filter((k) => k.box[3] < roof - 2 && isRound(k))
    // a cab beside the body and taller than it: an engine with its boiler
    const body = biggest(g.loops), cab = !!body && g.loops.some((k) => k !== body && !isRound(k) && k.h > 1.2 * body.h && Math.min(k.box[2], body.box[2]) - Math.max(k.box[0], body.box[0]) < 0.3 * k.w)
    return cab || apart(low) > 3 || (puffs.length > 1 && puffs.some((k) => g.m.every((o) => puffs.includes(o) || !touches(o, k, 4))))
  }
  if (kind === 'candle') {
    // three stalks of different heights are reeds
    const top = g.m.filter((k) => !k.closed && k.straight > 0.93 && k.h > 0.4 * g.h && k.h > 3 * k.w).map((k) => k.box[1])
    return top.length > 2 && Math.max(...top) - Math.min(...top) > 0.15 * g.h
  }
  // a dog has a head: something closed, or at least eyes or ears
  if (kind === 'dog') return snouted(g) || !g.loops.some((k) => k.diag > 0.12 * g.diag) && ![...(look.find('dog')?.roles.values() ?? []), ...(look.find('cat')?.roles.values() ?? [])].some((r) => r === 'ear' || r === 'eye')
  // leaves over a bowl look like sails
  if (kind === 'boat') return lake(look) || look.best.some((q) => q.kind === '-plant' && q.conf > 0.1)
  // a spiral and no more: a snail has a foot
  if (kind === 'snail') return g.m.length === 1 && g.m[0]!.solid > 1.4
  // two triangles side by side, each with its own foot, are mountains; the door of a tent is inside it
  // three lines and nothing in them are a mountain
  if (kind === 'tent' && g.m.length < 5 && g.m.every((k) => (k.closed || k.gap < 0.05 ? isTri(k) && k.hullA > 0.35 * g.w * g.h : k.straight > 0.95 && k.diag > 0.6 * Math.min(g.w, g.h)))) return true
  if (kind === 'tent' && g.m.length === 2) { const [a, b] = g.m as [Geo, Geo]; if (a.closed && b.closed && isTri(a) && isTri(b) && Math.abs(midX(a) - midX(b)) > 0.55 * Math.min(a.w, b.w) && Math.min(a.w, b.w) > 0.4 * Math.max(a.w, b.w)) return true }
  // nor does it have a slot in it, like a toaster
  if (kind === 'rainbow' && look.inks.every((k) => k.neutral) && g.m.some((k) => k.gap < 0.05 && k.w > 4 * k.h && k.w > 0.15 * g.w)) return true
  if (kind === 'rainbow' && look.inks.every((k) => k.neutral) && g.m.filter((k) => k.straight < 0.9).length < 2 && g.m.some((k) => !k.closed && (!k.revX || k.len < 2 * k.w) && k.straight < 0.9)) return true
  // one line that never turns has no waves in it
  if (kind === 'water' && g.m.length === 1 && look.inks[0]!.neutral && !g.m[0]!.closed && g.m[0]!.revX + g.m[0]!.revY < 2) return true
  // the bows of a rainbow lie one within the other, those on a toaster side by side
  if (kind === 'rainbow' && look.inks.every((k) => k.neutral)) { const bows = g.m.filter((k) => k.w > 0.15 * g.w); if (bows.some((a) => bows.some((b) => b.box[0] > a.box[2]))) return true }
  // nor are peaks waves, or a line that lies and one that stands
  if (kind === 'water' && look.inks.every((k) => k.neutral) && (g.m.some(peaks) || (g.m.some((k) => k.w > 3 * k.h && k.straight > 0.9) && g.m.some((k) => k.h > 3 * k.w && k.straight > 0.9 && k.h > 0.2 * g.diag)))) return true
  // and water shuts nothing in, unless the table is sure of a river between two banks
  if (kind === 'water' && look.inks.every((k) => k.neutral) && look.best.every((b) => b.kind !== 'water' || b.conf < 0.9) && g.loops.some((k) => k.hullA > 0.1 * g.w * g.h)) return true
  // waves lie; lines that all climb the same way are something else
  if (kind === 'water' && g.m.length > 2 && g.m.filter((k) => k.h > 0.45 * k.w && k.straight > 0.9 && !k.closed).length > 0.6 * g.m.length) return true
  return (kind === 'mountain' || kind === 'rainbow' || kind === 'bridge') && g.diag < 130
}

/** How much of the ink the thing accounts for: strokes that play no part in it do not count. */
function told(t: Thing, inks: Ink[]): number {
  const f = t.look.find(t.kind), roles = f && f.fit >= 0.6 ? f.roles : null // a finder that found little has no say in it
  let w = 0
  for (const i of t.ids) w += worth(inks[i]!) * (!roles || roles.has(inks[i]!.geo) ? 1 : 0.2)
  return w
}

/** How long a run of strokes we try to read as one thing. Crowded scribbles get shorter ones, to stay quick. */
const reachOf = (n: number) => (n <= 24 ? 16 : n <= 60 ? 9 : n <= 140 ? 5 : 1)

export function split(inks: Ink[], skip?: (i: number) => boolean): { things: Thing[]; loose: number[] } {
  const { lists, bond } = clusters(inks), things: Thing[] = [], loose: number[] = [], open = (all: number[]) => (skip ? all.filter((i) => !skip(i)) : all)
  // a plant in its pot, a sitter in a frame: also when the parts do not touch
  const both = lists.length > 1 ? pairOf(inks, open(lists.flat()).sort((a, b) => a - b)) : null
  if (both) return { things: both.things, loose: [...both.loose, ...lists.flat().filter((i) => skip?.(i))].sort((a, b) => a - b) }
  // legs that hang a little lower than the top they belong to
  const set = lists.length > 1 && inks.length <= 40 ? served(inks, open(lists.flat()).sort((a, b) => a - b)) : null
  if (set) return { things: set.things, loose: [...set.loose, ...lists.flat().filter((i) => skip?.(i))].sort((a, b) => a - b) }
  for (const all of lists) {
    const list = open(all), pair = pairOf(inks, list)
    if (list.length < all.length) loose.push(...all.filter((i) => skip!(i)))
    if (!list.length) continue
    if (pair) { things.push(...pair.things); loose.push(...pair.loose); continue }
    const whole = list.length <= 40 ? name(inks, list) : null
    const set = !whole || whole.kind === 'table' || whole.conf < 0.9 ? served(inks, list) : null
    if (set) { things.push(...set.things); loose.push(...set.loose); continue }
    const many = whole && whole.look.fit(whole.kind) >= 0 && whole.look.fit(whole.kind) < 0.6 ? several(inks, list, bond) : null
    if (many) { things.push(...many.things); loose.push(...many.loose); continue }
    const core = whole && whole.conf < 0.9 && !LIVING.has(whole.kind) && whole.look.fit(whole.kind) < 0.6 ? cored(inks, list, bond) : null
    if (core) { things.push(core); loose.push(...list.filter((i) => !core.ids.includes(i))); continue }
    if (whole && whole.conf > (whole.kind === 'dog' ? 0.88 : 0.93) && told(whole, inks) > 0.9 * list.reduce((s, i) => s + worth(inks[i]!), 0)) { things.push(whole); continue }
    const got = cut(inks, list, bond), inner = got.things.length ? null : ringed(inks, list, bond) ?? dyed(inks, list) ?? curled(inks, list) ?? tapped(inks, list) ?? fronted(inks, list)
    // more strokes than cut() puts together
    if (whole && !got.things.length && !inner && (list.length > reachOf(list.length) || (whole.conf > 0.93 && whole.look.fit(whole.kind) >= 0.8))) { things.push(whole); continue }
    if (inner) { things.push(inner); loose.push(...list.filter((i) => !inner.ids.includes(i))); continue }
    // what it cannot be as a whole it is not without the mouth either
    const no = got.things.length === 1 && (got.things[0]!.kind === 'cup' || got.things[0]!.kind === 'tree') && list.length < 25 ? lookAt(list.map((i) => inks[i]!)) : null
    if (no && no.best[0]?.kind === got.things[0]!.kind && absurd(got.things[0]!.kind, no)) { loose.push(...list); continue }
    // half of it might be something else, but all of it is more of an animal than of anything: an elephant is no bird with a ball
    // where nothing has a name, a bear, a cow, a horse or an elephant with its ears is worth less doubt: they were right in four of five
    if (!got.things.length && !inner && list.length > 2 && list.length < 25) { const h = leaning(lookAt(list.map((i) => inks[i]!))); if (h && SHY.has(h.kind) && (h.kind !== 'elephant' || [...(h.look.find('dog')?.roles.values() ?? [])].includes('ear'))) { things.push({ ids: list, ...h, conf: 0.75 }); continue } }
    const herd = got.things.length === 1 && got.things[0]!.conf <= 0.8 && got.things[0]!.ids.length < list.length && list.length < 25 ? leaning(lookAt(list.map((i) => inks[i]!))) : null
    if (herd && herd.kind !== got.things[0]!.kind && (herd.kind !== 'dog' || hound(herd.look)) && (got.things[0]!.kind !== 'face' || herd.look.best[0]!.conf > 0.4)) { things.push({ ids: list, ...herd, conf: 0.75 }); continue }
    // a face at the end of a larger body, and not over it: an animal seen from the side
    const beast = got.things.find((t) => t.kind === 'face' && behind(t.look.g, list.filter((i) => !t.ids.includes(i) && got.loose.includes(i)).map((i) => inks[i]!.geo)))
    if (beast) { const all = [...beast.ids, ...got.loose].sort((a, b) => a - b), look = lookAt(all.map((i) => inks[i]!)); const who = tamest(look), named = who !== 'dog' || hound(look); if (!named) got.loose = unmasked(inks, [beast], got.loose); things.push(...got.things.filter((t) => t !== beast || (!named && t.kind !== 'face'))); if (named) things.push({ ids: all, look, kind: who, conf: 0.75 }); else loose.push(...(beast.kind === 'face' ? all : got.loose)); continue }
    const sum = got.things.length && list.length <= 40 ? hunch(lookAt(list.map((i) => inks[i]!))) : null
    // the finder for people counts signs until it is sure: it knows better than a hunch
    if (sum && !got.things.some((t) => t.kind === sum.kind || (t.kind === 'figure' && t.ids.length === list.length))) {
      if (sum.told) { things.push({ ids: list, look: sum.look, kind: sum.kind, conf: 0.75 }); continue }
      // a heart in a box is still a heart; anything less sure had better keep quiet
      // nor is a whole tree on a hill the reason why it is thought to be a mountain
      const own = sum.look.find(sum.kind)!.roles, aside = (t: Thing) => LANDS.has(sum.kind) && t.ids.length > 1 && t.conf >= SURE && t.look.fit(t.kind) >= 1 && t.ids.every((i) => !own.has(inks[i]!.geo))
      if (got.things.every((t) => t.conf < 0.93 && !firm(t) && !aside(t))) { loose.push(...list); continue }
    }
    things.push(...got.things)
    loose.push(...got.loose)
  }
  // whatever is surely something else stays what it is: the person under the cloud is not made of drops
  const strong = things.filter((t) => t.conf > 0.84 && t.ids.length > 3 && !SPARSE.has(t.kind)), one = scattered(inks, lists, things, loose, skip) ?? (strong.length ? scattered(inks, lists.map((l) => l.filter((i) => !strong.some((t) => t.ids.includes(i)))).filter((l) => l.length), things.filter((t) => !strong.includes(t)), loose, skip) : null)
  if (one) return { things: [...things.filter((t) => !t.ids.some((i) => one.ids.includes(i))), one], loose: loose.filter((i) => !one.ids.includes(i)).sort((a, b) => a - b) }
  // nothing has a name, and not everything touches: perhaps all of it together
  if (!things.length && lists.length > 1 && inks.length <= 40 && loose.length === inks.length && !(skip && inks.some((_, i) => skip(i)))) {
    const all = name(inks, inks.map((_, i) => i))
    // clouds over the drops have names of their own
    if (all && close(inks, lists, all.look.g.diag) && !(all.kind === 'rain' && all.look.g.loops.filter((k) => k.w > 1.3 * k.h).length > 1)) return { things: [all], loose: [] }
  }
  handOver(inks, things, bond)
  return { things, loose: lit(inks, things, loose).sort((a, b) => a - b) }
}

/** On a table the shape alone will do: something upright, narrower in one place than in another, and no ball, box or pyramid. */
function vessel(look: Look): { look: Look; kind: 'cup' | 'vase' } | null {
  const b = look.best[0], cup = look.best.some((q) => q.kind === 'cup' && q.conf > 0.1)
  if (look.fit('cup') >= 1 || (cup && look.fit('vase') >= 0.8)) return { look, kind: 'cup' }
  return look.fit('vase') >= 1 || (look.fit('vase') >= 0.8 && look.g.h > look.g.w && !(b && b.kind[0] === '-' && b.conf > 0.3)) ? { look, kind: 'vase' } : null
}

/** What stands on a table is read by itself, and what is left has to be a table without it. */
function served(inks: Ink[], list: number[]): { things: Thing[]; loose: number[] } | null {
  const laid = laidIn(inks, list)
  if (!laid || (!laid.bare && !laid.on.length)) return null
  const table = laid.bare ? { ids: laid.table, look: lookAt(laid.table.map((i) => inks[i]!)), kind: 'table', conf: 0.8 } : name(inks, laid.table)
  if (table?.kind !== 'table') return null
  const things: Thing[] = [table], loose: number[] = []
  for (const l of laid.on.length ? clusters(laid.on.map((i) => inks[i]!)).lists : []) {
    const ids = l.map((p) => laid.on[p]!)
    if (!stands(inks, ids, laid)) return null
    const sub = ids.map((i) => inks[i]!), read = split(sub), ware = read.things.length ? null : vessel(lookAt(sub)), kind = ware?.kind
    const got = kind ? { things: [{ ids: sub.map((_, p) => p), look: ware!.look, kind, conf: 0.75 } as Thing], loose: [] } : read
    // nobody drives over a table
    if (laid.bare && got.things.some((t) => t.kind === 'car' || t.kind === 'bicycle' || t.kind === 'boat' || t.kind === 'figure')) return null
    things.push(...got.things.map((t) => ({ ...t, ids: t.ids.map((p) => ids[p]!), ...(t.extra && { extra: t.extra.map(([p, r]): [number, string] => [ids[p]!, r]) }) })))
    loose.push(...got.loose.map((p) => ids[p]!))
  }
  return { things, loose }
}

/** A church with a wing: a roof, a wall under either end of it, and what lies between them. If that is a house beyond doubt, the rest was built on. */
function fronted(inks: Ink[], list: number[]): Thing | null {
  if (list.length < 5 || list.length > 24) return null
  for (const i of list) {
    const r = inks[i]!.geo
    if (!(isPeak(r) || (isTri(r) && r.gap < 0.47 && r.solid > 0.7))) continue
    const [x0, , x1, y] = r.box, at = (x: number) => list.filter((j) => { const k = inks[j]!.geo, q = k.y[0]! < k.y[k.n - 1]! ? 0 : k.n - 1; return j !== i && isUpright(k) && k.h > 0.6 * r.h && Math.abs(k.x[q]! - x) < 0.2 * r.w && Math.abs(k.y[q]! - y) < 0.25 * r.h }).sort((a, b) => Math.abs(midX(inks[a]!.geo) - x) - Math.abs(midX(inks[b]!.geo) - x))[0]
    const a = at(x0), b = at(x1)
    if (a === undefined || b === undefined || a === b) continue
    const l = inks[a]!.geo, k = inks[b]!.geo, foot = Math.max(l.box[3], k.box[3])
    if (Math.abs(l.box[3] - k.box[3]) > 0.2 * l.h) continue
    const slack = 0.08 * r.w, ids = list.filter((j) => { const o = inks[j]!.geo.box; return j === i || j === a || j === b || (o[0] > l.box[0] - slack && o[2] < k.box[2] + slack && o[1] > y - 0.25 * r.h && o[3] < foot + slack) })
    if (ids.length < 4 || ids.length === list.length) continue
    const look = lookAt(ids.map((j) => inks[j]!)), told = look.best[0]
    if (told?.kind !== 'house' || told.conf < 0.5 || look.fit('house') < 1) continue
    // an arched door as high as the walls would pass for the front of the house
    const wall = [midX(l), y, midX(k) - midX(l), foot - y], door = ids.find((j) => { const o = inks[j]!.geo; return ![i, a, b].includes(j) && o.w > 0.15 * wall[2]! && o.w < 0.85 * wall[2]! && o.hullA > 0.55 * o.w * o.h && o.box[3] > foot - 0.14 * wall[3]! && o.h > 0.8 * o.w })
    return { ids, look, kind: 'house', conf: Math.max(0.8, told.conf), extra: [[a, 'wall'], [b, 'wall'], [i, 'roof'], ...(door === undefined ? [] : [[door, 'door'] as [number, string]])], parts: { wall, ...(door === undefined ? {} : { door: rect(inks[door]!.geo) }) } }
  }
  return null
}

/** A drop of fire on the upper end of something slender: that is what a candle has, and no cup or vase. */
function lit(inks: Ink[], things: Thing[], loose: number[]): number[] {
  // without a name of its own the body needs a foot to stand on: a pencil has none
  const slim = loose.filter((i) => { const k = inks[i]!.geo, { w } = bands([k], k.box); return k.closed && k.h > 1.7 * k.w && Math.max(w[8]!, w[9]!) > 1.5 * w[3]! }).map((i) => [i])
  for (const own of [...things.filter((t) => (t.kind === 'cup' || t.kind === 'vase') && t.ids.length < 4).map((t) => t.ids), ...slim]) {
    const ks = own.map((i) => inks[i]!.geo), box = span(ks), h = box[3] - box[1]
    if (h < 1.7 * (box[2] - box[0])) continue
    const { lo, hi } = bands(ks, box), wide = hi[0]! - lo[0]!, x = (hi[0]! + lo[0]!) / 2
    const f = wide > 0.45 * h ? undefined : loose.find((i) => { const k = inks[i]!.geo; return !own.includes(i) && (k.closed || k.gap < 0.3) && k.h > 0.9 * k.w && k.h < 0.6 * h && k.w < 1.4 * wide + 6 && Math.abs(k.box[3] - box[1]) < 0.12 * h && Math.abs(midX(k) - x) < 0.6 * wide + 6 })
    if (f === undefined) continue
    const ids = [...own, f].sort((a, b) => a - b), body = biggest(ks)!, at = things.findIndex((t) => t.ids === own)
    things.splice(at < 0 ? things.length : at, at < 0 ? 0 : 1, { ids, look: lookAt(ids.map((i) => inks[i]!)), kind: 'candle', conf: 0.8, extra: ids.map((i): [number, string] => [i, i === f ? 'flame' : inks[i]!.geo === body ? 'outline' : 'wick']), parts: { body: rect(body), flame: rect(inks[f]!.geo) } })
    loose = loose.filter((i) => !ids.includes(i))
  }
  return loose
}

/** Shapes so much their own that a line round them changes nothing. What is found inside faces, wheels and flowers is not among them. */
const SOLO = new Set<string>(['heart', 'star', 'house', 'tree', 'conifer', 'palm', 'boat', 'fish', 'bird', 'butterfly', 'cat', 'car', 'airplane', 'bicycle', 'mushroom', 'snowman', 'guitar', 'umbrella', 'castle', 'apple', 'figure', 'rabbit', 'horse', 'cow', 'bear', 'elephant', 'duck', 'snail', 'chair', 'table', 'tent', 'campfire', 'cake', 'icecream'])

/** A heart in a ring is a heart: something beyond doubt inside a closed line that goes round it and never meets it. */
function ringed(inks: Ink[], list: number[], bond: Ties['bond']): Thing | null {
  if (list.length < 2 || list.length > 30) return null
  const hub = list.reduce((a, b) => (inks[b]!.geo.hullA > inks[a]!.geo.hullA ? b : a)), rest = list.filter((i) => i !== hub)
  if (!inks[hub]!.geo.closed || !rest.every((i) => bond(i, hub) === 0.5)) return null
  const t = name(inks, rest)
  return t && t.conf > 0.93 && SOLO.has(t.kind) && t.look.g.diag > 0.3 * inks[hub]!.geo.diag ? t : null
}

/** A moon with yellow scribbled into it is a moon: strokes of another crayon that lie inside an outline only give it their colour, and so does a scribble of the same. */
function dyed(inks: Ink[], list: number[]): Thing | null {
  if (list.length < 2 || list.length > 30) return null
  const own = list.filter((i) => { const k = inks[i]!; return (k.neutral && k.geo.len < 3 * k.geo.diag) || !list.some((j) => { const r = inks[j]!; return j !== i && (r.mark.c !== k.mark.c || k.geo.len > 3 * k.geo.diag) && r.geo.closed && r.geo.hullA > 0.9 * k.geo.hullA && fills(r.geo, k.geo) }) })
  if (!own.length || own.length === list.length) return null
  const t = name(inks, own)
  return t && t.conf > 0.86 ? t : null
}

/** The pen touched the paper once or twice by mistake: without these specks it may be something. */
function tapped(inks: Ink[], list: number[]): Thing | null {
  const own = list.filter((i) => inks[i]!.geo.diag > 7)
  return own.length && own.length < list.length && list.length - own.length < 5 && list.length <= 30 ? name(inks, own) : null
}

/** A cloud drawn bow by bow, with a bow or two more inside to make it look round. */
function curled(inks: Ink[], list: number[]): Thing | null {
  if (list.length < 3 || list.length > 12) return null
  const hub = biggest(lookAt(list.map((i) => inks[i]!)).g.loops)
  if (!hub?.of || hub.of.length < 3) return null
  const inn = list.filter((i) => { const k = inks[i]!.geo; return k !== hub && !hub.of!.includes(k) && !k.closed && k.bow > 0.08 && k.diag < 0.45 * hub.diag && fills(hub, k) })
  if (!inn.length || inn.length > 4) return null
  const b = lookAt(list.filter((i) => !inn.includes(i)).map((i) => inks[i]!)).best[0]
  return b?.kind === 'cloud' && b.conf >= 0.45 ? { ids: list, look: lookAt(list.map((i) => inks[i]!)), kind: 'cloud', conf: 0.75, extra: inn.map((i): [number, string] => [i, 'detail']) } : null
}

/** Does most of the second lie inside the first? The middle of what colours in a crescent need not. */
function fills(r: Geo, k: Geo): boolean {
  let n = 0, all = 0
  for (let i = 0; i < k.n; i += 5) { all++; if (holds(r, k.x[i]!, k.y[i]!)) n++ }
  return n > 0.66 * all
}

/** Drawn as strokes that need not touch. */
const SPARSE = new Set<string>(['rain', 'grass', 'fence', 'water', 'face', 'candle', 'cat', 'sun', 'bridge', 'castle', 'eye', 'figure'])

/** One thing whose parts do not quite meet: the hat floats over the snowman, the car over its wheels. Only when nothing else in the picture has a name. */
const PIECES = new Set<string>(['bicycle', 'boat', 'candle', 'balloon', 'bird', 'bridge', 'car', 'house', 'umbrella', 'snowman', 'airplane', 'butterfly', 'mushroom', 'castle', 'fence', 'eye', 'grass', 'guitar', 'fish', 'flower', 'tree', 'rabbit', 'horse', 'cow', 'bear', 'elephant', 'duck', 'snail', 'chair', 'table', 'tent', 'campfire', 'cake', 'icecream'])
/** Is every heap near another one? */
function close(inks: Ink[], lists: number[][], size: number): boolean {
  const boxes = lists.map((l) => span(l.map((i) => inks[i]!.geo))), gap = (a: number[], b: number[]) => Math.hypot(Math.max(0, a[0]! - b[2]!, b[0]! - a[2]!), Math.max(0, a[1]! - b[3]!, b[1]! - a[3]!))
  return boxes.every((a) => boxes.some((b) => b !== a && gap(a, b) < 0.15 * size))
}

/** Rain, a meadow, a picket fence: strokes that lie far apart and are one thing all the same. */
function scattered(inks: Ink[], lists: number[][], things: Thing[], loose: number[], skip?: (i: number) => boolean): Thing | null {
  const all = lists.flat().filter((i) => !skip?.(i)).sort((a, b) => a - b)
  if (lists.length < 2 || all.length < 2 || all.length > 40) return null
  let one = name(inks, all)
  // a cup does not come in pieces that keep apart; two eyes and a mouth do
  if (all.length < 8 && !(one && SPARSE.has(one.kind))) { const look = lookAt(all.map((i) => inks[i]!)); if (bareFace(look.g)) one = { ids: all, look, kind: 'face', conf: 0.8 } }
  if (one && !things.length && all.length <= 30 && PIECES.has(one.kind) && one.look.best[0]?.kind === one.kind && (one.look.best[0].conf >= SURE || (one.kind === 'snowman' && built(one.look))) && close(inks, lists, one.look.g.diag)) return one
  // a moon and a house, both beyond doubt, over a line are no bridge
  if (!one || !SPARSE.has(one.kind) || (one.conf < 0.93 && things.filter((t) => t.conf >= 0.93 && t.kind !== one.kind).length > 1)) return null
  const f = one.look.fit(one.kind)
  if (f >= 0 && f < 0.6) return null // so far apart, the parts have to be there
  // drops keep apart from one another; the cloud may be drawn in as many bows as it likes
  if (one.kind === 'rain' && lists.length < 0.45 * (all.length - Math.max(0, (biggest(one.look.g.loops)?.of?.length ?? 1) - 1))) return null
  const price = 0.35 * (all.reduce((s, i) => s + worth(inks[i]!), 0) / all.length), rest = loose.reduce((s, i) => s + (skip?.(i) ? 0 : 0.25 * worth(inks[i]!)), 0)
  return one.conf * told(one, inks) - price > things.reduce((s, t) => s + t.conf * told(t, inks) - price, rest) ? one : null
}

/** The trunk of the tree on the hill was drawn right after the hill, and went to it by mistake. */
function handOver(inks: Ink[], things: Thing[], bond: Ties['bond']) {
  const seen = (t: Thing) => t.look.find(t.kind), make = (t: Thing, ids: number[]): Thing => ({ ...t, ids, look: lookAt(ids.map((i) => inks[i]!)) })
  for (let q = 0; q < things.length; q++) {
    const roles = things[q]!.ids.length > 1 ? seen(things[q]!)?.roles : null
    if (!roles) continue
    for (const i of things[q]!.ids.filter((j) => !roles.has(inks[j]!.geo))) for (let r = 0; r < things.length; r++) {
      const u = things[r]!, was = r === q || !u.ids.some((j) => bond(i, j)) ? null : seen(u)
      if (!was) continue
      if (things[q]!.ids.length < 2) break // nothing gives its last line away
      const more = make(u, [...u.ids, i].sort((a, b) => a - b)), now = seen(more)
      if (!now || now.fit < was.fit || !now.roles.has(inks[i]!.geo)) continue
      things[r] = more
      things[q] = make(things[q]!, things[q]!.ids.filter((j) => j !== i))
      break
    }
  }
}

/** Do these strokes hang together on their own? */
function joined(ids: number[], bond: Ties['bond']): boolean {
  const seen = [ids[0]!], left = new Set(ids.slice(1))
  for (let k = 0; k < seen.length && left.size; k++) for (const j of left) if (bond(seen[k]!, j)) { seen.push(j); left.delete(j) }
  return left.size === 0
}

/** The table is sure of it by itself, and every part of it is there. */
const firm = (t: Thing) => t.look.best[0]?.kind === t.kind && t.look.best[0].conf >= 0.9 && t.look.fit(t.kind) >= 1

/** Four balloons near each other may pass for rain: but where a heap divides into things beyond doubt, with next to nothing left over, and as a whole has none of the parts it should have, it is several. */
function several(inks: Ink[], list: number[], bond: Ties['bond']): { things: Thing[]; loose: number[] } | null {
  const got = cut(inks, list, bond, true)
  // the cross on a church is no star
  const stuck = (t: Thing) => t.kind === 'star' && list.some((i) => !t.ids.includes(i) && t.ids.some((j) => bond(i, j)))
  return got.things.length > 1 && got.things.every((t) => firm(t) && !stuck(t)) && got.loose.reduce((s, i) => s + worth(inks[i]!), 0) < 0.1 * list.reduce((s, i) => s + worth(inks[i]!), 0) ? got : null
}

/** A house of which nobody can doubt, and a lane from its door: half a palm tree, if the table only looks at the whole. */
function cored(inks: Ink[], list: number[], bond: Ties['bond']): Thing | null {
  const all = list.reduce((s, i) => s + worth(inks[i]!), 0)
  return cut(inks, list, bond, true).things.find((t) => firm(t) && t.conf > 0.97 && t.ids.length > 3 && !LIVING.has(t.kind) && t.ids.reduce((s, i) => s + worth(inks[i]!), 0) > 0.6 * all) ?? null
}

/** `apart`: not as a whole, and it costs nothing that the pieces touch. */
function cut(inks: Ink[], list: number[], bond: Ties['bond'], apart = false): { things: Thing[]; loose: number[] } {
  const n = list.length, reach = reachOf(n), best = new Float64Array(n + 1), pick: (Thing | null)[] = [null], from = new Int32Array(n + 1)
  // every thing has to earn its place: two names for one drawing are worse than one
  const size = list.map((i) => worth(inks[i]!)), price = (0.35 * list.reduce((s, i) => s + worth(inks[i]!), 0)) / n
  // cutting through strokes that end on one another is a sign of having got it wrong
  const torn = (i: number, j: number) => { let s = 0; for (let a = i; a < j; a++) for (let b = 0; b < n; b++) if (b < i || b >= j) s += bond(list[a]!, list[b]!) * Math.min(size[a]!, size[b]!); return s }
  for (let j = 1; j <= n; j++) {
    best[j] = best[j - 1]! + 0.25 * worth(inks[list[j - 1]!]!)
    pick[j] = null
    from[j] = j - 1
    for (let i = j - 1, w = 0; i >= Math.max(0, j - reach); i--) {
      w += worth(inks[list[i]!]!)
      if (best[i]! + w - price <= best[j]!) continue // even full marks would not be enough
      const ids = list.slice(i, j)
      if (!joined(ids, bond) || (apart && ids.length === n)) continue
      const t = name(inks, ids, ids.length < n)
      if (!t) continue
      const v = best[i]! + t.conf * told(t, inks) - price - (apart ? 0 : TEAR * torn(i, j))
      if (v > best[j]!) { best[j] = v; pick[j] = t; from[j] = i }
    }
  }
  const things: Thing[] = []
  let loose: number[] = []
  for (let j = n; j > 0; j = from[j]!) if (pick[j]) things.push(pick[j]!); else loose.push(list[j - 1]!)
  things.reverse()
  loose.reverse()
  // a window or a chimney added later
  if (things.length) loose = loose.filter((i) => {
    for (let q = 0; q < things.length; q++) {
      const t = things[q]!
      if (t.ids.length > 40 || !t.ids.some((j) => bond(i, j))) continue
      const ids = [...t.ids, i].sort((a, b) => a - b), look = lookAt(ids.map((k) => inks[k]!)), b = look.best[0]
      if (b?.kind === t.kind && b.conf >= Math.max(SURE, t.conf - 0.12) && !((t.kind === 'car' || t.kind === 'candle' || t.kind === 'rainbow') && absurd(t.kind, look))) { things[q] = { ids, look, kind: t.kind, conf: b.conf }; return false }
    }
    return true
  })
  const none = things.filter((t) => gappy(t, inks, list) || beastly(t, inks, loose, bond) || slotted(t, inks, loose) || (t.kind === 'boat' && t.ids.length < n && n < 12 && absurd('boat', lookAt(list.map((i) => inks[i]!)))))
  return none.length ? { things: things.filter((t) => !none.includes(t)), loose: [...loose, ...none.flatMap((t) => t.ids)].sort((a, b) => a - b) } : { things, loose }
}

/** The rim of a toaster is a bow as well, but one with a ring lying in it: nothing touches a rainbow from within. */
function slotted(t: Thing, inks: Ink[], loose: number[]): boolean {
  const [x0, y0, x1, y1] = t.look.g.box
  return t.kind === 'rainbow' && t.look.inks.every((k) => k.neutral) && loose.some((i) => { const k = inks[i]!.geo; return k.gap < 0.05 && k.w > 4 * k.h && k.box[0] > x0 && k.box[2] < x1 && midY(k) > y0 && midY(k) < y1 })
}

/** Four legs and a back, and at one end something round is fastened to it: no table, but the body of an animal. */
function beastly(t: Thing, inks: Ink[], loose: number[], bond: Ties['bond']): boolean {
  if (t.kind !== 'table' && t.kind !== 'chair') return false
  const g = t.look.g
  return loose.some((i) => { const k = inks[i]!.geo; return (k.closed || k.gap < 0.25) && k.circ > 0.4 && k.diag > 0.15 * g.diag && midY(k) < g.cy + 0.2 * g.h && (midX(k) < g.box[0] + 0.15 * g.w || midX(k) > g.box[2] - 0.15 * g.w) && t.ids.some((j) => bond(i, j)) })
}

/** A face takes in all there is in its head. One that has to leave something out was a doughnut or a clock four times in five. */
function gappy(t: Thing, inks: Ink[], list: number[]): boolean {
  const hub = t.kind === 'face' ? biggest(t.look.g.loops) : null
  if (!hub) return false
  const out = list.filter((i) => !t.ids.includes(i) && inks[i]!.geo.diag < hub.diag && holds(hub, midX(inks[i]!.geo), midY(inks[i]!.geo))).length
  return out > 1 || (out === 1 && t.conf < 0.9 && t.look.fit('face') < 1)
}
