/** Whose head is it? People have no ears on top, and no four legs behind them. */
import { bands, madeOf, touches } from './find.ts'
import { holds, isPeak, isTri, midX, midY, type Geo } from './geom.ts'
import { biggest, group, type Group } from './group.ts'
import type { Ink } from './clean.ts'
import { lookAt, type Look } from './look.ts'
import type { Thing } from './split.ts'

/** Columns in which the upper edge of a head is looked at. */
const N = 48
const TAME = ['dog', 'bear', 'cat', 'cow', 'rabbit', 'horse', 'elephant'] as const
export type Beast = (typeof TAME)[number]

/** Two alike on top of a head, one on either side: no person has ears there. Round and small they are a bear's, pointed a cat's, long a rabbit's. */
export function crested(g: Group): Beast | null {
  const hub = biggest(g.loops)
  if (!hub || hub.diag < 60 || hub.h > 2.6 * hub.w || hub.w > 2.2 * hub.h) return null
  // hair that stands on end comes in greater numbers
  const up = g.m.filter((k) => !madeOf(hub, k) && k.diag > 0.12 * hub.diag && k.box[1] < hub.box[1] - 0.02 * hub.h && midY(k) < hub.box[1] + 0.26 * hub.h)
  if (up.filter((k) => !up.some((e) => e !== k && e.diag > k.diag && holds(e, midX(k), midY(k)))).length > 2) return null
  return pair(g, hub) ?? skyline(g, hub)
}

/** Each ear a stroke of its own. A person's sit at the height of the eyes. */
function pair(g: Group, hub: Geo): Beast | null {
  const cx = midX(hub), ears = g.m.filter((k) => !madeOf(hub, k) && k.straight < 0.8 && k.diag > 0.12 * hub.diag && k.diag < 0.75 * hub.diag && k.hullA > 0.2 * k.w * k.h && midY(k) < hub.box[1] + 0.26 * hub.h && k.box[1] < hub.box[1] + 0.12 * hub.h && !holds(hub, midX(k), midY(k)) && k.box[3] < midY(hub) && touches(k, hub, 0.08 * hub.diag))
  const at = (s: number) => biggest(ears.filter((k) => s * (midX(k) - cx) > 0.14 * hub.w)), l = at(-1), r = at(1)
  if (!l || !r || Math.max(l.diag, r.diag) > 2 * Math.min(l.diag, r.diag) || Math.abs(midY(l) - midY(r)) > 0.3 * hub.h) return null
  // locks of hair come in greater numbers
  if (g.m.some((k) => k !== l && k !== r && !madeOf(hub, k) && k.diag > 0.45 * Math.min(l.diag, r.diag) && k.box[1] < hub.box[1] - 0.02 * hub.h && midY(k) < hub.box[1] + 0.26 * hub.h && ![l, r].some((e) => holds(e, midX(k), midY(k))))) return null
  if (l.h > 0.55 * hub.h && r.h > 0.55 * hub.h && l.h > 1.3 * l.w && r.h > 1.3 * r.w) return 'rabbit'
  return isPeak(l) || isTri(l) || isPeak(r) || isTri(r) ? 'cat' : 'bear'
}

/** The ears are in the outline: seen from above it has two hills, and nothing as high between them. */
function skyline(g: Group, hub: Geo): Beast | null {
  // what is drawn inside, whiskers and a tail say nothing about it
  const edge = g.m.filter((k) => madeOf(hub, k) || (k.diag > 0.12 * hub.diag && k.diag < 1.1 * hub.diag && midY(k) < hub.box[1] + 0.35 * hub.h && k.straight < 0.8 && !(holds(hub, midX(k), midY(k)) && k.box[1] > hub.box[1] + 0.1 * hub.h) && touches(k, hub, 0.08 * hub.diag)))
  const x0 = Math.min(...edge.map((k) => k.box[0])), x1 = Math.max(...edge.map((k) => k.box[2])), y0 = Math.min(...edge.map((k) => k.box[1])), y1 = hub.box[3]
  const top = bands(edge.map((k) => ({ ...k, x: k.y, y: k.x })), [y0, x0, y1, x1], N).lo.map((v) => (v === Infinity ? y1 : v))
  const least = (a: number, b: number) => { let q = a; for (let i = a; i < b; i++) if (top[i]! < top[q]!) q = i; return q }, l = least(0, N / 2), r = least(N / 2, N)
  let dip = l
  for (let i = l; i <= r; i++) if (top[i]! > top[dip]!) dip = i
  const rise = top[dip]! - Math.max(top[l]!, top[r]!), H = y1 - y0, W = x1 - x0
  if (rise < 0.09 * H || l > 0.42 * N || r < 0.56 * N || Math.abs((l + r + 1) / 2 - N / 2) > 0.16 * N || Math.abs(top[l]! - top[r]!) > 0.8 * rise) return null
  // a third one in the middle: a crown, curls, a bow
  for (let i = l + 2, up = false, low = -Infinity; i < r - 1; i++) { low = Math.max(low, top[i]!); if (low - top[i]! > 0.45 * rise) up = true; if (up && top[i]! < top[dip]! - 0.45 * rise && r - i > 3 && Math.max(...top.slice(i, r)) - top[i]! > 0.45 * rise) return null }
  const wide = (p: number, share: number) => { const lim = top[p]! + share * rise; let a = p, b = p; while (a > 0 && top[a - 1]! < lim) a--; while (b < N - 1 && top[b + 1]! < lim) b++; return ((b - a + 1) * W) / N }
  const half = [wide(l, 0.5), wide(r, 0.5)], w = (half[0]! + half[1]!) / 2
  // two hairs, or the two halves of a heart
  if (Math.min(...half) < 0.05 * W || Math.max(...half) > 0.36 * W || Math.max(...half) > 2.6 * Math.min(...half)) return null
  const tip = (wide(l, 0.22) + wide(r, 0.22)) / (wide(l, 0.8) + wide(r, 0.8))
  return rise > 0.4 * H && rise > 1.4 * w ? 'rabbit' : tip < 0.55 ? 'cat' : 'bear'
}

/** The ears may have been left over when the face was found: then they are taken along. Returns what is still loose. */
export function unmasked(inks: Ink[], things: Thing[], loose: number[]): number[] {
  let left = loose
  for (const t of things) {
    const hub = t.kind === 'face' && !t.extra ? biggest(t.look.g.loops) : null, ears = hub ? left.filter((i) => { const k = inks[i]!.geo; return k.diag < 0.75 * hub.diag && midY(k) < midY(hub) && touches(k, hub, 0.08 * hub.diag) }) : []
    if (!hub) continue
    const ids = [...t.ids, ...ears].sort((a, b) => a - b), look = ears.length ? lookAt(ids.map((i) => inks[i]!)) : t.look, who = crested(look.g)
    if (who) { Object.assign(t, { ids, look, kind: who, conf: 0.8 }); left = left.filter((i) => !ears.includes(i)) }
  }
  return left
}

/** The body this head belongs to: closed, larger, beside it and not over or under it, and the two touch. */
export function behind(face: Group, others: Geo[]): Geo | null {
  const hub = biggest(face.loops)
  return hub ? biggest(others.filter((k) => (k.closed || k.gap < 0.3) && k.hullA > 1.15 * hub.hullA && Math.abs(midX(k) - midX(hub)) > 0.3 * (k.w + hub.w) && midY(k) > midY(hub) - 0.1 * hub.h && k.box[1] < hub.box[3] && k.box[3] < hub.box[3] + 2.5 * hub.h && touches(k, hub, 0.12 * hub.diag))) : null
}

/** Everything a dog has a cow has as well. What tells them apart: patches, an udder or a bell, a tassel at the tail; or the table, if it would rather have a cow. */
export function dappled(look: Look): boolean {
  const f = look.find('dog'), all = f && f.fit >= 1 ? [...f.roles] : [], body = biggest(all.filter(([, r]) => r === 'body').map(([k]) => k)), said = (kind: string) => look.best.find((b) => b.kind === kind)?.conf ?? 0
  if (!body) return false
  const free = look.g.m.filter((k) => !f!.roles.has(k) || (f!.roles.get(k) === 'body' && k !== body)), spots = free.filter((k) => k.len > 1.3 * k.diag && holds(body, midX(k), midY(k))).length
  const hangs = free.some((k) => k.len > 1.6 * k.diag && k.diag < 0.4 * body.diag && k.box[1] > midY(body) - 0.35 * body.h && k.box[3] > body.box[1] + 0.4 * body.h && !holds(body, midX(k), midY(k)) && midX(k) > body.box[0] - 0.12 * body.w && midX(k) < body.box[2] + 0.12 * body.w)
  return spots > 1 || said('cow') > said('dog') || (said('cow') > 0.07 && (spots > 0 || hangs || all.filter(([, r]) => r === 'tail').length > 2))
}

/** An animal comes before anything else, if not by much ink, then by twice as much as the next. */
export function leaning(look: Look): { look: Look; kind: Beast } | null {
  const [a, b] = look.best
  return a && a.conf > 0.24 && a.conf > 2 * (b?.conf ?? 0) && (TAME as readonly string[]).includes(a.kind) ? { look, kind: a.kind as Beast } : null
}

/** The animal on four legs that the table leans to; where it leans to none, most people meant a dog. */
export function tamest(look: Look): Beast {
  const b = look.best.find((q) => (TAME as readonly string[]).includes(q.kind))
  return b && b.conf > 0.12 ? (b.kind as Beast) : 'dog'
}

/** Two round balls, the smaller one on top, and ears on that: somebody small who sits there, seen from the front or from behind. Snow has no ears. */
export function seated(look: Look): Beast | null {
  const g = look.g, body = biggest(g.loops), balls = (k: Geo) => k.solid > 0.88 && k.w < 1.6 * k.h && k.h < 1.9 * k.w
  if (!body || !balls(body) || g.m.length > 24) return null
  const head = biggest(g.loops.filter((k) => k !== body && balls(k) && k.w > 0.4 * body.w && Math.abs(midX(k) - midX(body)) < 0.3 * body.w && midY(k) < body.box[1] + 0.1 * body.h && k.box[3] > body.box[1] - 0.08 * body.h && k.box[3] < body.box[1] + 0.4 * body.h))
  if (!head) return null
  // somebody with arms and legs may wear buns or a bow
  const kin = look.best.some((b) => b.conf > 0.1 && (TAME as readonly string[]).includes(b.kind))
  if (!kin && look.fit('figure') >= 0.95) return null
  const who = crested(group(g.m.filter((k) => !madeOf(body, k) && (madeOf(head, k) || (midY(k) < head.box[3] && k.diag < 1.6 * head.diag))))), like = look.best.find((b) => b.kind === 'bear' || b.kind === 'cat' || b.kind === 'rabbit')
  // where the ears are only hills in the outline, pointed or not is hard to tell: then it is what it looks like. Two ears with a tip of their own are a cat's
  return who === 'cat' && like && like.conf > 0.25 && look.fit('cat') < 1 && g.m.filter((k) => (isPeak(k) || isTri(k)) && k.box[1] < head.box[1] && k.box[3] < midY(head) && k.diag > 0.12 * head.diag).length < 2 ? like.kind as Beast : who
}

/** Two rings as big as goggles, each round its own pupil, a closed beak below and between them, and no whiskers: an owl. It has no name here, and it is no cat. */
export function goggled(g: Group): boolean {
  const hub = biggest(g.loops)
  if (!hub) return false
  const eyes = g.loops.filter((k) => k !== hub && k.circ > 0.8 && k.w > 0.22 * hub.w && k.w < 0.6 * hub.w && midY(k) < midY(hub) && g.m.some((p) => p !== k && p.diag < 0.7 * k.diag && Math.hypot(midX(p) - midX(k), midY(p) - midY(k)) < 0.25 * k.diag))
  if (eyes.length !== 2 || Math.abs(midY(eyes[0]!) - midY(eyes[1]!)) > 0.4 * eyes[0]!.h) return false
  const a = Math.min(...eyes.map(midX)), b = Math.max(...eyes.map(midX)), y = midY(eyes[0]!)
  return g.m.some((k) => (k.closed || isPeak(k)) && k.diag < 0.5 * hub.w && midX(k) > a && midX(k) < b && midY(k) > y && midY(k) < y + 1.6 * eyes[0]!.h) && g.m.filter((k) => k.straight > 0.8 && k.w > k.h && k.w > 0.15 * hub.w && midY(k) > y).length < 2
}

/** A round snout with two nostrils side by side in it: a pig, a cow or a bear, but no dog. */
export function snouted(g: Group): boolean {
  return g.loops.some((k) => {
    if (k.diag > 0.22 * g.diag || k.circ < 0.75) return false
    const inn = g.m.filter((p) => p !== k && p.diag < 0.45 * k.diag && holds(k, midX(p), midY(p)))
    return inn.length === 2 && Math.abs(midY(inn[0]!) - midY(inn[1]!)) < 0.25 * k.h && Math.abs(midX(inn[0]!) - midX(inn[1]!)) > 0.2 * k.w && inn.every((p) => Math.abs(midY(p) - midY(k)) < 0.3 * k.h) && g.loops.some((h) => h !== k && h.diag > 1.4 * k.diag && touches(k, h))
  })
}

/** Four legs, a body and a head are there, and one thing more that only one animal has: a trunk in front, hanging to the ground or held up, or a long head held up on a long neck. */
export function bred(look: Look): 'horse' | 'elephant' | null {
  const f = look.find('dog'), of = (role: string) => (f ? [...f.roles].filter(([, r]) => r === role).map(([k]) => k) : [])
  if (!f || f.fit < 0.7) return null
  const body = biggest(of('body')), head = of('head')[0], legs = of('leg')
  if (!body || !head || legs.length < 2) return null
  const side = midX(head) > midX(body) ? 1 : -1, foot = Math.max(...legs.map((k) => k.box[3])), rest = look.g.m.filter((k) => k !== head && k !== body && !legs.includes(k))
  // round body, round head, legs to stand on: only then is a line in front of the head more than a branch or a rope
  const built = head.closed && body.closed && head.solid > 0.9 && body.solid > 0.9 && legs.length > 2 && head.w > 0.25 * body.w
  if (built || look.best.some((b) => b.kind === 'elephant' && b.conf > 0.04)) {
    const front = rest.filter((k) => side * (midX(k) - midX(head)) > 0.1 * head.w && k.box[1] < head.box[3] + 0.1 * head.h)
    if (front.some((k) => k.h > 0.6 * head.h && k.h > 1.1 * k.w && k.box[1] > head.box[1] && k.box[3] > head.box[3] + 0.4 * head.h && k.box[3] > body.box[3] - 0.2 * body.h && k.box[3] < foot + 0.1 * body.h)) return 'elephant'
    // or held up: two long lines side by side that spring from the face
    const tube = front.filter((k) => !k.closed && k.len > 1.1 * head.h && side * (midX(k) - midX(head)) > 0.6 * head.w && [0, k.n - 1].some((i) => { for (let j = 0; j < head.n; j++) if (Math.hypot(head.x[j]! - k.x[i]!, head.y[j]! - k.y[i]!) < 0.15 * head.diag) return true; return false }))
    if (built && tube.length === 2 && Math.abs(midX(tube[0]!) - midX(tube[1]!)) + Math.abs(midY(tube[0]!) - midY(tube[1]!)) < 0.6 * head.diag) return 'elephant'
  }
  // a giraffe holds it higher still
  const up = (body.box[1] - midY(head)) / body.w, neck = rest.filter((k) => !k.closed && k.straight > 0.8 && k.h > 0.4 * head.h && k.box[1] < head.box[3] + 0.1 * head.h && k.box[3] > body.box[1] - 0.15 * body.h && side * (midX(k) - midX(body)) > 0.15 * body.w && Math.abs(midX(k) - midX(head)) < 0.9 * head.w + 0.2 * body.w)
  return neck.length && head.w > 1.45 * head.h && up > 0.12 && up < 0.6 ? 'horse' : null
}
