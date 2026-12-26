/**
 * Long strokes that are a piece of country rather than a thing: where the land begins, a range of hills, the sea, a rainbow.
 * They are taken out first, because they run through everything else and would tie it all together.
 */
import { BEASTS } from '../beasts.ts'
import type { Ink } from './clean.ts'
import { crests } from './crafts.ts'
import { midX, midY, peaks, type Edges, type Geo } from './geom.ts'
import { lookAt, toneOf, unlikely } from './look.ts'
import { fences } from './rows.ts'
import { absurd } from './split.ts'
import { isTop } from './tables.ts'

export type Land = 'horizon' | 'hill' | 'mountain' | 'water' | 'rainbow' | 'bridge' | 'fence'
export interface Lie { kind: Land; ids: number[]; /** below split.SURE: only when something else in the picture is outdoors too */ conf: number; /** waves by their shape alone, in dark ink: see `ground` */ doubt?: boolean; /** what each stroke plays and where the parts are, if that is known already */ extra?: [number, string][]; parts?: Record<string, number[]> }

export function terrain(inks: Ink[], ids: number[]): Lie[] {
  const out: Lie[] = [], likely = (l: Lie | null) => (l && ((l.kind === 'mountain' && l.ids.every((i) => peaks(inks[i]!.geo))) || (!unlikely(l.kind, lookAt(l.ids.map((i) => inks[i]!))) && !(l.kind === 'rainbow' && absurd('rainbow', lookAt(l.ids.map((i) => inks[i]!)))))) ? l : null)
  const span = likely(bridge(inks, ids)) ?? likely(vaulted(inks, ids)), arcs = likely(rainbow(inks, span ? ids.filter((i) => !span.ids.includes(i)) : ids))
  if (span) out.push(span)
  if (arcs) out.push(arcs)
  out.push(...fences(inks, ids.filter((i) => !out.some((l) => l.ids.includes(i)))).filter((l) => !unlikely('fence', lookAt(l.ids.map((i) => inks[i]!)), l.ids.length < 4 ? 0.3 : undefined))) // pickets in one go are a sign of their own
  const gone = new Set(out.flatMap((l) => l.ids))
  for (const i of ids) {
    if (gone.has(i) || inks[i]!.geo.w < 460) continue
    const kind = landLine(inks[i]!)
    if (!kind || framed(inks, ids, i) || isTop(inks, ids, i) || (kind === 'horizon' && spoke(inks, ids, i)) || (kind === 'hill' && shutBelow(inks, ids, i))) continue
    const deck = kind === 'horizon' && !out.some((l) => l.kind === 'bridge') ? decked(inks, ids.filter((j) => !gone.has(j)), i) : null
    if (deck) { out.push(deck); deck.ids.forEach((j) => gone.add(j)); continue }
    if (likely({ kind, ids: [i], conf: 0 })) out.push({ kind, ids: [i], conf: kind === 'horizon' ? 0.85 : sure(inks[i]!, kind), doubt: kind === 'water' && !wet(inks[i]!) })
  }
  return snow(inks, ids, out)
}

/** How high a line that runs across is at some place along it. */
function heightAt(g: Geo, x: number): number {
  let b = 0
  for (let i = 1; i < g.n; i++) if (Math.abs(g.x[i]! - x) < Math.abs(g.x[b]! - x)) b = i
  return g.y[b]!
}

/** A line under a summit that begins and ends on its slopes is the edge of the snow. */
function snow(inks: Ink[], ids: number[], lies: Lie[]): Lie[] {
  for (const l of lies) {
    if (l.kind !== 'hill' && l.kind !== 'mountain') continue
    const g = inks[l.ids[0]!]!.geo, lim = 0.045 * g.w + 8
    for (const i of ids) {
      const k = inks[i]!.geo, e = k.n - 1
      if (l.ids.includes(i) || k.closed || k.w < 0.09 * g.w || k.w > 0.86 * g.w || k.w < 1.4 * k.h || k.box[1] < g.box[1] || k.box[3] > g.box[1] + 0.72 * g.h) continue
      if ([0, e].some((q) => { let d = Infinity; for (let j = 0; j < g.n; j++) d = Math.min(d, Math.hypot(g.x[j]! - k.x[q]!, g.y[j]! - k.y[q]!)); return d > lim })) continue
      const own = lies.find((o) => o !== l && o.ids.includes(i))
      if (own && own.ids.length > 1) continue
      l.ids = [...l.ids, i].sort((a, b) => a - b)
      l.kind = 'mountain'
      if (own) own.ids = []
    }
  }
  return lies.filter((l) => l.ids.length)
}

const wet = (k: Ink) => !k.neutral && toneOf(k.color) === 'blue'

/**
 * One dark line right across the paper is the ground, however wavy. It is water when it is blue, when there are several such
 * lines one below the other, when a boat or a fish is on it, or when it looks like other people's sea (`sea`), there is nothing
 * else, and it keeps clear of the edges: ground that something will stand on does not. Never when a house, a tree or a person
 * stands on it.
 */
export function ground(lies: Lie[], inks: Ink[], things: { kind: string; box: Edges }[], sea: boolean) {
  const line = (l: Lie) => inks[l.ids[0]!]!.geo, waves = lies.filter((l) => l.kind === 'water')
  for (const l of waves) {
    if (!l.doubt) continue
    const g = line(l), on = (t: { box: Edges }) => heightAt(g, (t.box[0] + t.box[2]) / 2)
    const stands = things.some((t) => STAND.has(t.kind) && Math.abs(t.box[3] - on(t)) < 0.3 * (t.box[3] - t.box[1]) + 12), swims = things.some((t) => (t.kind === 'boat' || t.kind === 'fish') && t.box[3] > on(t) - 40)
    const more = waves.some((o) => o !== l && Math.abs(midY(line(o)) - midY(g)) < 260) || things.some((t) => t.kind === 'water' && Math.abs((t.box[1] + t.box[3]) / 2 - midY(g)) < 260)
    if (!stands && (swims || more || (sea && !things.length && g.w < 800))) continue
    l.kind = g.h < Math.max(26, 0.052 * g.w) ? 'horizon' : 'hill'
    l.conf = Math.max(l.conf, g.w > 700 ? 0.85 : l.conf)
  }
}
const STAND = new Set(['house', 'castle', 'tree', 'conifer', 'palm', 'flower', 'figure', 'snowman', 'car', 'bicycle', 'mushroom', 'fence', 'grass', 'duck', 'snail', 'tent', 'campfire', 'chair', 'table', ...BEASTS])

/** The wider the surer; a shorter one has to look like other people's. */
function sure(k: Ink, kind: Land): number {
  if (kind === 'mountain' && zigzag(k)) return 0.66
  if (k.geo.w >= 700) return 0.85
  const b = lookAt([k]).best[0]
  return b && (b.kind === kind || (kind === 'hill' && b.kind === 'mountain')) ? Math.max(0.66, Math.min(0.85, b.conf)) : 0.66
}

/** Battlements all along the top: the wall of a castle. */
export const walled = (g: Geo) => crests(g).some((c) => c.n >= 5)

/** Up, across, down, across: more of it lies along its top and its bottom than between them, and a mountain has slopes. */
function stepped(g: Geo): boolean {
  let n = 0
  for (let i = 0; i < g.n; i++) if (Math.min(g.y[i]! - g.box[1], g.box[3] - g.y[i]!) < 0.2 * g.h) n++
  return g.revY >= 4 && n > 0.54 * g.n
}

/** Is this stroke the lie of the land? Only lines that run right across count. */
function landLine(k: Ink): Exclude<Land, 'rainbow' | 'bridge' | 'fence'> | null {
  const g = k.geo, e = g.n - 1
  if (g.closed || g.revX || g.w < 460 || walled(g) || g.h > 0.62 * g.w || g.len > 2.6 * g.w || Math.abs(g.x[e]! - g.x[0]!) < 0.9 * g.w) return null
  const blue = wet(k)
  if (g.h < Math.max(26, 0.052 * g.w)) return midY(g) > 150 ? 'horizon' : null
  if ((g.revY >= 7 || (g.revY >= 5 && regular(g))) && g.h < 0.16 * g.w) return 'water'
  if (blue && midY(g) > 330 && (g.revY >= 3 || g.h < 0.22 * g.w)) return 'water'
  // a valley with nothing above its ends is a smile, a hull or a hammock
  let top = 0
  for (let i = 1; i <= e; i++) if (g.y[i]! < g.y[top]!) top = i
  if (g.y[0]! - g.y[top]! < 0.3 * g.h && g.y[e]! - g.y[top]! < 0.3 * g.h && g.revY < 2) return null
  if (points(g) && g.h > 0.11 * g.w) return stepped(g) ? null : 'mountain'
  return g.box[3] > 260 && g.len < 1.6 * g.w ? 'hill' : null
}

/** Crests and troughs that come at an even pace and an even height: waves. Hills are never that tidy. */
function regular(g: Geo): boolean {
  const at: number[] = [0]
  let dir = 0, last = 0
  for (let i = 1; i < g.n; i++) { const d = g.y[i]! - g.y[last]!; if (dir <= 0 ? d < 0 : d > 0) { last = i; dir ||= Math.sign(d) } else if (Math.abs(d) > 0.18 * g.h) { at.push(last); dir = Math.sign(d); last = i } }
  const x = at.map((i) => g.x[i]!), y = at.map((i) => g.y[i]!), step = x.slice(2).map((v, i) => Math.abs(v - x[i + 1]!)), rise = y.slice(2).map((v, i) => Math.abs(v - y[i + 1]!))
  const even = (v: number[]) => { const m = v.reduce((a, b) => a + b, 0) / v.length; return Math.sqrt(v.reduce((a, b) => a + (b - m) ** 2, 0) / v.length) < 0.36 * m }
  return step.length > 2 && even(step) && even(rise)
}

/** Sharp tops along a ridge. */
export const points = (g: Geo) => g.corners.filter((i) => g.y[i]! < g.y[Math.max(0, i - 3)]! && g.y[i]! < g.y[Math.min(g.n - 1, i + 3)]!).length

/** The same steep V over and over is a pattern, not a range. */
const zigzag = (k: Ink) => { const b = lookAt([k]).best.find((g) => g.kind === 'mountain' || g.kind === '-zigzag'); return b?.kind === '-zigzag' || (k.geo.corners.length >= 5 && k.geo.len > 1.9 * k.geo.w) }

/** Inside a shape that is wider still: a line in a picture frame, a belt. */
const framed = (inks: Ink[], ids: number[], i: number) => { const g = inks[i]!.geo; return ids.some((j) => { const r = inks[j]!.geo; return j !== i && r.closed && r.w > g.w && midX(g) > r.box[0] && midX(g) < r.box[2] && midY(g) > r.box[1] && midY(g) < r.box[3] }) }

/** Another long line comes back from one end to the other below it: the upper half of an outline, not of a hill. */
function shutBelow(inks: Ink[], ids: number[], i: number): boolean {
  const g = inks[i]!.geo, ends = (k: Geo) => [0, k.n - 1].map((q) => [k.x[q]!, k.y[q]!] as const), [a, b] = ends(g), lim = 0.15 * g.w
  if (heightAt(g, midX(g)) > Math.min(a![1], b![1]) - 0.06 * g.w) return false
  return ids.some((j) => {
    const k = inks[j]!.geo, [c, d] = ends(k), meets = (p: readonly [number, number]) => { for (let q = 0; q < k.n; q++) if (Math.hypot(k.x[q]! - p[0], k.y[q]! - p[1]) < lim) return true; return false }
    return j !== i && !k.closed && k.w > 0.8 * g.w && k.w < 1.25 * g.w && k.h > 0.5 * g.h && k.box[3] > g.box[3] + 0.3 * g.h && heightAt(k, midX(k)) > Math.max(c![1], d![1]) + 0.06 * g.w && meets(a!) && meets(b!)
  })
}

/** Two more long lines through its middle: an asterisk, not a horizon. */
function spoke(inks: Ink[], ids: number[], i: number): boolean {
  const g = inks[i]!.geo, y = midY(g), r = 0.2 * g.w
  return ids.filter((j) => { const k = inks[j]!.geo; return j !== i && !k.closed && k.straight > 0.95 && k.len > 0.5 * g.w && k.box[1] < y - r && k.box[3] > y + r && Math.abs(midX(k) - midX(g)) < 0.15 * g.w }).length >= 2
}

/** A smooth bow standing on its two ends. */
function isBow(g: Geo): boolean {
  const e = g.n - 1, [high, low] = g.y[0]! < g.y[e]! ? [g.y[0]!, g.y[e]!] : [g.y[e]!, g.y[0]!]
  return !g.closed && g.w > 90 && g.h > 0.2 * g.w && g.h < 1.3 * g.w && !g.revX && g.revY < 2 && high > g.box[1] + 0.52 * g.h && low > g.box[1] + 0.72 * g.h && g.y[e >> 1]! < g.box[1] + 0.25 * g.h && Math.abs(g.x[e]! - g.x[0]!) > 0.75 * g.w
}

/** The distance between two lines that run across, the upper one first, if it stays the same all the way; otherwise 0. */
function apart(a: Geo, b: Geo): number {
  const x0 = Math.max(a.box[0], b.box[0]), x1 = Math.min(a.box[2], b.box[2]), w = Math.max(a.w, b.w)
  if (x1 - x0 < 0.75 * w) return 0
  let lo = Infinity, hi = -Infinity, s = 0
  for (let i = 0; i <= 8; i++) { const x = x0 + (x1 - x0) * (0.06 + 0.11 * i), d = heightAt(b, x) - heightAt(a, x); lo = Math.min(lo, d); hi = Math.max(hi, d); s += d / 9 }
  return s > 0.02 * w && s < 0.4 * w && hi - lo < 0.7 * s + 6 ? s : 0
}

/**
 * Bows that keep the same distance all the way, with posts from one to the next: rail and deck of a bridge.
 * The bows of a rainbow come together at their feet, and hills do not run side by side.
 */
function bridge(inks: Ink[], ids: number[]): Lie | null {
  const bows = ids.filter((i) => { const g = inks[i]!.geo; return !g.closed && !g.revX && g.revY < 2 && g.w > 160 && g.h > 0.05 * g.w && g.h < 0.42 * g.w && g.y[g.n >> 1]! < g.box[1] + 0.3 * g.h }).slice(0, 24).sort((a, b) => midY(inks[a]!.geo) - midY(inks[b]!.geo))
  for (let s = 0; s < bows.length - 1; s++) {
    const run = [bows[s]!], steps: number[] = []
    for (const t of bows.slice(s + 1)) { const d = apart(inks[run[run.length - 1]!]!.geo, inks[t]!.geo); if (d) { run.push(t); steps.push(d) } }
    if (run.length < 2) continue
    const posts = ids.filter((i) => {
      const k = inks[i]!.geo, x = midX(k)
      return !run.includes(i) && !k.closed && k.straight > 0.85 && k.h > 1.6 * k.w && steps.some((d, q) => { const up = heightAt(inks[run[q]!]!.geo, x), low = heightAt(inks[run[q + 1]!]!.geo, x), lim = 0.45 * d + 8; return x > inks[run[q]!]!.geo.box[0] - lim && x < inks[run[q]!]!.geo.box[2] + lim && Math.abs(k.box[1] - up) < lim && Math.abs(k.box[3] - low) < lim })
    })
    if (posts.length >= 2) return { kind: 'bridge', ids: [...run, ...posts].sort((a, b) => a - b), conf: 0.92 }
  }
  return null
}

/** A level road with an arch or several under it that come up to it: an old stone bridge. A rainbow stands on its line, and a hill rises from it. */
function vaulted(inks: Ink[], ids: number[]): Lie | null {
  for (const i of ids) {
    const r = inks[i]!.geo
    if (r.closed || r.revX || r.w < 160 || r.h > 0.12 * r.w || r.straight < 0.9 || wet(inks[i]!)) continue
    const under = ids.filter((j) => {
      const k = inks[j]!.geo, e = k.n - 1
      if (j === i || k.closed || k.revX || k.revY > 1 || !inks[j]!.neutral || k.w < 0.14 * r.w || k.h < 0.2 * k.w || k.h > 1.6 * k.w || k.box[0] < r.box[0] - 0.05 * r.w || k.box[2] > r.box[2] + 0.05 * r.w) return false
      const y = heightAt(r, midX(k)), top = k.y[e >> 1]!
      return top < k.box[1] + 0.25 * k.h && k.box[1] > y - 0.4 * k.h && k.box[1] < y + 0.3 * k.h && Math.min(k.y[0]!, k.y[e]!) > y + 0.45 * k.h && Math.abs(k.x[e]! - k.x[0]!) > 0.7 * k.w
    })
    if (!under.length || under.reduce((s, j) => s + inks[j]!.geo.w, 0) < 0.4 * r.w) continue
    return { kind: 'bridge', ids: [i, ...under].sort((a, b) => a - b), conf: 0.8 }
  }
  return null
}

const DWELLERS = new Set<string>(['house', 'castle', 'tree', 'conifer', 'palm', 'figure', 'fence', 'tent'])
/** Do houses or people stand on this line? Their roofs and heads sit on what stands there, or they are known by themselves. A deck carries posts and ropes, which are neither. */
function dwelt(inks: Ink[], all: number[], on: number[]): boolean {
  const meet = (a: number, b: number) => { const p = inks[a]!.geo.box, q = inks[b]!.geo.box; return p[0] <= q[2] + 6 && q[0] <= p[2] + 6 && p[1] <= q[3] + 6 && q[1] <= p[3] + 6 }
  const high = all.filter((j) => !on.includes(j) && inks[j]!.geo.w < 460)
  if (high.some((j) => on.some((k) => inks[j]!.geo.box[1] < inks[k]!.geo.box[1] && meet(j, k)))) return true
  const left = new Set(on)
  for (const first of on) {
    if (!left.delete(first)) continue
    const heap = [first]
    for (const a of heap) for (const b of left) if (meet(a, b)) { heap.push(b); left.delete(b) }
    const best = heap.length > 1 ? lookAt(heap.map((j) => inks[j]!)).best[0] : null
    if (best && best.conf >= 0.5 && DWELLERS.has(best.kind)) return true
  }
  return false
}

/** A level line that ends well before the edges, with posts, ropes and arches all along it, is no horizon but the deck of a bridge. */
function decked(inks: Ink[], ids: number[], i: number): Lie | null {
  const g = inks[i]!.geo, [x0, y0, x1, y1] = g.box
  if (x0 < 40 || x1 > 960 || ids.length > 80) return null
  const own = ids.filter((j) => { const k = inks[j]!.geo; return j === i || (k.box[0] > x0 - 0.06 * g.w && k.box[2] < x1 + 0.06 * g.w && k.box[1] > y0 - 0.45 * g.w && k.box[3] < y1 + 0.45 * g.w && k.box[1] < y1 + 0.2 * g.w && k.box[3] > y0 - 0.2 * g.w && !wet(inks[j]!)) })
  if (own.length < 4 || own.length > 40) return null
  if (dwelt(inks, ids, own.filter((j) => j !== i))) return null
  const look = lookAt(own.map((j) => inks[j]!)), b = look.best[0]
  return b?.kind === 'bridge' && b.conf >= 0.5 && look.fit('bridge') >= 1 ? { kind: 'bridge', ids: own, conf: Math.max(0.78, b.conf) } : null
}

/** What makes two dark bows a bridge: stones or posts from the one to the other, or the banks that lead up to either foot. Nothing of the kind is found at a rainbow. */
function masonry(inks: Ink[], ids: number[], bows: number[]): number[] {
  const [a, b] = bows.map((i) => inks[i]!.geo) as [Geo, Geo], gap = Math.max(12, b.box[1] - a.box[1]), lines = ids.filter((i) => !bows.includes(i) && !inks[i]!.geo.closed && inks[i]!.neutral)
  const near = (k: Geo, o: Geo, lim: number) => { for (let i = 0; i < k.n; i += 2) for (let j = 0; j < o.n; j++) if (Math.hypot(k.x[i]! - o.x[j]!, k.y[i]! - o.y[j]!) < lim) return true; return false }
  const ribs = lines.filter((i) => { const k = inks[i]!.geo, lim = 0.3 * gap + 4; return k.straight > 0.8 && k.len > 0.5 * gap && k.len < Math.max(2.6 * gap + 10, 0.4 * a.w) && near(k, a, lim) && near(k, b, lim) })
  if (ribs.length >= 2) return ribs
  const banks = lines.filter((i) => { const k = inks[i]!.geo; return k.w > 2 * k.h && k.w > 0.06 * a.w && k.w < 0.6 * a.w && k.revX === 0 })
  const [l, r] = [banks.filter((i) => { const k = inks[i]!.geo; return Math.abs(k.box[2] - a.box[0]) < 0.25 * a.w && midY(k) > midY(a) }), banks.filter((i) => { const k = inks[i]!.geo; return Math.abs(k.box[0] - a.box[2]) < 0.25 * a.w && midY(k) > midY(a) })]
  return l.length && r.length ? [...l, ...r] : []
}

/** Bows one inside the other. */
function rainbow(inks: Ink[], ids: number[]): Lie | null {
  const bows = ids.filter((i) => inks[i]!.thin && isBow(inks[i]!.geo)).slice(0, 40).sort((a, b) => inks[a]!.geo.box[1] - inks[b]!.geo.box[1])
  let best: number[] = []
  for (let s = 0; s < bows.length - 1; s++) {
    const run = [bows[s]!], out = inks[bows[s]!]!.geo
    for (let t = s + 1; t < bows.length; t++) {
      const a = inks[run[run.length - 1]!]!.geo, b = inks[bows[t]!]!.geo, drop = b.box[1] - a.box[1]
      if (Math.abs(midX(a) - midX(b)) < 0.14 * a.w && drop > 0.02 * a.h && drop < 0.62 * out.h && b.box[0] > a.box[0] - 0.07 * a.w && b.box[2] < a.box[2] + 0.07 * a.w && b.w > 0.3 * out.w) run.push(bows[t]!)
    }
    if (run.length > best.length) best = run
  }
  if (best.length < 2 || (best.length === 2 && inks[best[0]!]!.geo.w < 200)) return null
  // two bows can also be a bridge, above all when there is water or a post under them
  if (best.length === 2 && best.every((i) => inks[i]!.neutral)) {
    const more = masonry(inks, ids, best)
    if (more.length) return { kind: 'bridge', ids: [...best, ...more].sort((a, b) => a - b), conf: 0.8 }
    const g = inks[best[0]!]!.geo, under = ids.filter((i) => { const k = inks[i]!.geo; return !best.includes(i) && k.diag > 14 && midX(k) > g.box[0] && midX(k) < g.box[2] && midY(k) > midY(g) && k.box[1] < g.box[3] + 0.35 * g.w })
    const stream = (k: Geo) => !k.closed && k.revY >= 3 && k.h < 0.3 * k.w && k.w < 1.35 * g.w
    if (under.some((i) => (wet(inks[i]!) || stream(inks[i]!.geo)) && inks[i]!.geo.w > 0.4 * g.w)) return { kind: 'bridge', ids: best.sort((a, b) => a - b), conf: 0.8 }
    if (under.some((i) => inks[i]!.geo.straight > 0.85 && inks[i]!.geo.h > inks[i]!.geo.w)) return null
    const b = lookAt(best.map((i) => inks[i]!)).best[0]
    if (b && b.kind !== 'rainbow' && b.conf > 0.3) return null
  }
  return { kind: 'rainbow', ids: best.sort((a, b) => a - b), conf: best.length > 2 ? 0.95 : 0.85 }
}
