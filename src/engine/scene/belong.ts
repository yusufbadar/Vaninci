/**
 * What hangs on a thing belongs to it: the shoulders under a face, the body behind a cat's head, lily pads on a pond,
 * and whatever lies inside something we know, or joins it, without being a part we have a word for.
 */
import type { Ink } from './clean.ts'
import { strand } from './creatures.ts'
import { madeOf, rect, span, touches } from './find.ts'
import { holds, isQuad, midX, midY, type Geo } from './geom.ts'
import { lookAt, toneOf } from './look.ts'
import type { Thing } from './split.ts'

const tone = (k: Ink) => (k.neutral ? 'none' : toneOf(k.color))

/** The stroke or loop a thing's finder took for its head. */
function headOf(t: Thing): Geo | null {
  const f = t.look.find(t.kind), names = ['head', 'outline']
  if (!f) return null
  let best: Geo | null = null
  for (const k of [...t.look.g.loops, ...t.look.g.m]) { const r = f.roles.get(k.of?.[0] ?? k); if (names.includes(r ?? '') && (!best || k.hullA > best.hullA)) best = k }
  return best
}

/** A head has something under it. Returns what is still loose. */
export function bodies(inks: Ink[], things: Thing[], loose: number[]): number[] {
  for (const t of things) {
    if (t.extra || !['face', 'cat', 'dog'].includes(t.kind)) continue
    const head = headOf(t), f = t.look.find(t.kind)
    if (!head || !f || [...f.roles.values()].includes('body')) continue
    // its own strokes without a part to play may be the body too
    const idle = t.ids.filter((i) => { const k = inks[i]!.geo; return !madeOf(head, k) && midY(k) > head.box[3] - 0.05 * head.h && ['', 'beard', 'hair', 'ear'].includes(f.roles.get(k) ?? '') }), free = [...loose, ...idle]
    const own = t.kind === 'face' ? shoulders(inks, head, free) : carcass(inks, head, free)
    if (!own) continue
    t.extra = own.extra
    if (own.line) t.parts = { ...t.parts, shoulders: own.line }
    const gone = new Set(own.extra.map((e) => e[0]))
    loose = loose.filter((i) => !gone.has(i))
  }
  return loose
}

type Own = { extra: [number, string][]; line?: number[] }

/** Lines that begin beside the chin and lead down and out on both sides, and what lies between them. */
function shoulders(inks: Ink[], head: Geo, free: number[]): Own | null {
  const [x0, y0, x1, chin] = head.box, cx = (x0 + x1) / 2, w = x1 - x0, h = chin - y0
  const upper = (k: Geo) => { let t = 0; for (let i = 1; i < k.n; i++) if (k.y[i]! < k.y[t]!) t = i; return k.x[t]! }
  const main = free.filter((i) => { const k = inks[i]!.geo; return k.box[1] > y0 + 0.5 * h && k.box[1] < chin + 0.6 * h && k.box[3] > chin + 0.14 * h && k.diag > 0.3 * h && Math.abs(upper(k) - cx) < 1.1 * w && k.w < 5 * w })
  if (!main.length) return null
  // a spine straight down from the chin is a stick man's
  if (main.some((i) => { const k = inks[i]!.geo; return k.straight > 0.93 && k.h > 3 * k.w && k.h > 0.7 * h && Math.abs(upper(k) - cx) < 0.14 * w })) return null
  const [a, b, c, d] = span(main.map((i) => inks[i]!.geo))
  if (a > cx - 0.34 * w || c < cx + 0.34 * w) return null
  const more = free.filter((i) => { const k = inks[i]!.geo; return !main.includes(i) && midX(k) > a - 0.05 * w && midX(k) < c + 0.05 * w && k.box[1] > chin - 0.12 * h && k.box[3] < d + 0.1 * h && b < k.box[3] })
  return { extra: [...main, ...more].map((i): [number, string] => [i, 'body']), line: slope(main.map((i) => inks[i]!.geo), cx) }
}

/** The line of the shoulders from the lower left over the neck to the lower right. */
function slope(ks: Geo[], cx: number): number[] {
  const out: number[] = [], walk = (k: Geo, from: number) => { const step = Math.max(1, Math.floor(k.n / 14)); for (let i = 0; i < k.n; i += step) { const q = from ? k.n - 1 - i : i; out.push(k.x[q]!, k.y[q]!) } }
  const both = ks.find((k) => k.box[0] < cx - 0.3 * k.w && k.box[2] > cx + 0.3 * k.w)
  if (both) { walk(both, both.x[0]! < both.x[both.n - 1]! ? 0 : 1); return out }
  const side = (s: number) => ks.filter((k) => (midX(k) - cx) * s > 0).sort((p, q) => q.len - p.len)[0], l = side(-1), r = side(1)
  // up on the left, down on the right
  if (l) walk(l, l.y[0]! > l.y[l.n - 1]! ? 0 : 1)
  if (r) walk(r, r.y[0]! < r.y[r.n - 1]! ? 0 : 1)
  return out
}

/** The body joins the head, legs stand in or under the body, and a line that leaves its side is the tail. */
function carcass(inks: Ink[], head: Geo, free: number[]): Own | null {
  const near = free.filter((i) => { const k = inks[i]!.geo; return midY(k) > head.box[1] + 0.3 * head.h && k.diag > 0.7 * head.diag && k.diag < 5 * head.diag && (k.closed || k.gap < 0.42 || k.circ > 0.3) && touches(head, k, 0.12 * head.diag) })
  const main = near.sort((p, q) => inks[q]!.geo.hullA - inks[p]!.geo.hullA)[0]
  if (main === undefined || inks[main]!.geo.hullA < 0.35 * head.hullA) return null
  const body = inks[main]!.geo, extra: [number, string][] = [[main, 'body']]
  for (let q = 0; q < extra.length; q++) {
    const p = inks[extra[q]![0]]!.geo
    for (const i of free) {
      const k = inks[i]!.geo
      if (extra.some((e) => e[0] === i) || k.diag > 1.3 * body.diag || k.box[3] < head.box[1]) continue
      const within = holds(body, midX(k), midY(k))
      if (!within && !touches(k, p)) continue
      const leg = k.h > 1.1 * k.w && k.box[3] > body.box[3] - 0.3 * body.h
      extra.push([i, leg && (within || midX(k) > body.box[0]) && midX(k) < body.box[2] ? 'leg' : within ? 'detail' : k.closed || q ? 'detail' : 'tail'])
    }
  }
  return { extra }
}

/** Flat rings among waves are lily pads, and what sits on them is their blossom. */
export function lilies(inks: Ink[], things: Thing[], loose: number[]): number[] {
  for (const t of things) {
    if (t.kind !== 'water') continue
    if (!t.look.g.m.some((k) => !k.closed && k.revY > 1)) continue
    // some may have been taken for a part of the water already
    const own = t.ids.filter((i) => inks[i]!.geo.closed), free = [...loose, ...own]
    const [x0, y0, x1, y1] = t.look.g.box, flat = (k: Geo) => k.closed && !isQuad(k) && k.w > 1.15 * k.h && k.diag < 230 && k.diag < 0.6 * Math.max(300, x1 - x0) && midX(k) > x0 - 80 && midX(k) < x1 + 80 && midY(k) > y0 - 70 && midY(k) < y1 + 80
    const pads = free.filter((i) => flat(inks[i]!.geo)).filter((i, _, all) => !all.some((j) => j !== i && inks[j]!.geo.w > 1.4 * inks[i]!.geo.w && on(inks[i]!.geo, inks[j]!.geo)))
    if (!pads.length) continue
    const buds = free.filter((i) => !pads.includes(i) && pads.some((p) => inks[i]!.geo.diag < 0.75 * inks[p]!.geo.diag && on(inks[i]!.geo, inks[p]!.geo)))
    t.extra = [...(t.extra ?? []), ...pads.map((i): [number, string] => [i, 'lily']), ...buds.map((i): [number, string] => [i, 'blossom'])]
    loose = loose.filter((i) => !pads.includes(i) && !buds.includes(i))
  }
  return loose
}
/** One small thing sitting on a flat one. */
const on = (k: Geo, pad: Geo) => midX(k) > pad.box[0] && midX(k) < pad.box[2] && k.box[3] > pad.box[1] - 0.25 * pad.h && midY(k) < pad.box[3] && midY(k) > pad.box[1] - 1.1 * pad.h

/**
 * A bowl, or half of one, right on the line of the sea, with upright lines above it: a boat and its masts, when nothing else explains
 * them. `seas`: how high the water stands.
 */
export function afloat(inks: Ink[], things: Thing[], loose: number[], seas: number[]): number[] {
  if (!seas.length || loose.length > 40) return loose
  for (const h of loose) {
    const k = inks[h]!.geo, [x0, y0, x1, y1] = k.box
    if (k.w < 70 || k.w > 620 || k.h > 0.95 * k.w || k.closed || k.straight > 0.985 || k.revX > 1 || k.revY > 1 || !seas.some((y) => y0 < y + 20 && y1 > y - 40)) continue
    // it hangs: its middle lies below the straight line between its ends
    const e = k.n - 1, m = e >> 1, t = (k.x[m]! - k.x[0]!) / ((k.x[e]! - k.x[0]!) || 1)
    if (k.y[m]! < k.y[0]! + (k.y[e]! - k.y[0]!) * t) continue
    const mast = loose.filter((i) => { const p = inks[i]!.geo; return i !== h && !p.closed && p.straight > 0.9 && p.h > 2.2 * p.w && p.h > 0.25 * k.w && midX(p) > x0 - 0.12 * k.w && midX(p) < x1 + 0.12 * k.w && p.box[1] < y0 && p.box[3] < y1 && p.box[3] > y0 - 1.2 * p.h })
    if (!mast.length || mast.length > 4) continue
    const ids = [h, ...mast].sort((a, b) => a - b), tops = mast.map((i) => inks[i]!.geo).sort((a, b) => midX(a) - midX(b)).slice(0, 3)
    things.push({ ids, look: lookAt(ids.map((i) => inks[i]!)), kind: 'boat', conf: 0.75, extra: [[h, 'hull'], ...mast.map((i): [number, string] => [i, 'mast'])], parts: { hull: [x0, y0, k.w, k.h], mast: tops.flatMap((p) => { const q = p.y[0]! < p.y[p.n - 1]! ? 0 : p.n - 1; return [p.x[q]!, p.y[q]!] }) } })
    return loose.filter((i) => !ids.includes(i))
  }
  return loose
}

/** Country is no host: whatever stands on a hill is not a part of it. */
const LAND = new Set(['hill', 'mountain', 'water', 'path', 'rainbow', 'grass', 'rain', 'line', 'form', 'mass'])

/** A box on the long wall of a house seen from its corner is a window too. */
function paned(t: Thing, k: Geo): boolean {
  const f = t.look.find('house'), [x, y, w, h] = f?.parts.wall ?? [], side = f && w ? [...f.roles].filter(([, r]) => r === 'side').map(([g]) => g) : []
  if (!side.length || !(k.closed || k.gap < 0.2) || k.w < 0.08 * w! || k.h < 0.08 * h! || k.box[1] < y! || k.box[3] > y! + h! || (midX(k) > x! && midX(k) < x! + w!)) return false
  t.parts = { ...t.parts, windows: [...(t.parts?.windows ?? f!.parts.windows ?? []), ...rect(k)] }
  return true
}

/** One more line beside a head that has several like it standing out from it already. */
function shaggy(t: Thing, k: Geo): boolean {
  const roles = [...(t.look.find('face')?.roles ?? [])], hub = roles.find(([, r]) => r === 'outline')?.[0]
  return !!hub && !!strand(hub, roles.filter(([, r]) => r === 'hair').map(([g]) => g))?.(k)
}

/** The last loose ends: strokes inside something we know, or joined to it, go to it. A colour of its own makes a closed shape a thing of its own. */
export function details(inks: Ink[], things: Thing[], loose: number[]): number[] {
  // a crescent at a cup is its handle, and the cross on a church no star: only a yellow one shines there, or one in the open sky
  for (const t of things.filter((o) => (o.kind === 'moon' || o.kind === 'star') && o.ids.length < 3 && !o.ids.some((i) => tone(inks[i]!) === 'yellow'))) {
    const host = things.find((o) => o !== t && !LAND.has(o.kind) && !['moon', 'star', 'cloud'].includes(o.kind) && t.look.g.diag < 0.7 * o.look.g.diag && t.look.g.m.some((k) => o.look.g.m.some((m) => (m.closed && holds(m, midX(k), midY(k))) || touches(k, m, Math.max(7, 0.03 * o.look.g.diag)))))
    if (!host) {
      const g = t.look.g, body = loose.filter((i) => { const m = inks[i]!.geo; return m.closed && m.diag > 1.2 * g.diag && (holds(m, g.cx, g.cy) || g.m.some((k) => touches(k, m, Math.max(7, 0.06 * m.diag)))) })
      if (!body.length) continue
      const ids = [...t.ids, ...body].sort((a, b) => a - b), look = lookAt(ids.map((i) => inks[i]!)), at = things.indexOf(t)
      if (t.kind === 'moon' && look.fit('cup') >= 0.6) { things[at] = { ids, look, kind: 'cup', conf: 0.75 }; loose = loose.filter((i) => !body.includes(i)) } else { things.splice(at, 1); loose = [...loose, ...t.ids].sort((a, b) => a - b) }
      continue
    }
    host.extra = [...(host.extra ?? []), ...t.ids.map((i): [number, string] => [i, 'detail'])]
    things.splice(things.indexOf(t), 1)
  }
  const hosts = things.filter((t) => !LAND.has(t.kind)).map((t) => { const ks = [...t.look.g.m, ...(t.extra ?? []).map((e) => inks[e[0]]!.geo)], box = span(ks), size = new Map<string, number>(); for (const k of t.look.inks) size.set(tone(k), (size.get(tone(k)) ?? 0) + k.geo.len); return { t, ks, box, diag: Math.hypot(box[2] - box[0], box[3] - box[1]), tone: [...size].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 'none' } })
  if (!hosts.length || loose.length * hosts.reduce((s, h) => s + h.ks.length, 0) > 60000) return loose
  return loose.filter((i) => {
    const k = inks[i]!.geo, c = tone(inks[i]!)
    let best: (typeof hosts)[number] | null = null, most = 0.6
    for (const h of hosts) {
      if (k.diag > 0.85 * h.diag || h.diag > 1000 || (c !== 'none' && c !== h.tone && k.closed && k.diag > 40)) continue
      const [x0, y0, x1, y1] = h.box, pad = 0.03 * h.diag
      if (k.box[0] >= x1 + pad || k.box[2] <= x0 - pad || k.box[1] >= y1 + pad || k.box[3] <= y0 - pad) continue
      let inn = 0
      for (let q = 0; q < k.n; q++) if (k.x[q]! > x0 - pad && k.x[q]! < x1 + pad && k.y[q]! > y0 - pad && k.y[q]! < y1 + pad) inn++
      inn /= k.n
      // in the box is not enough: near its ink, or inside one of its shapes
      const small = k.diag < 0.3 * h.diag && c === h.tone, joins = inn > 0.25 && h.ks.some((o) => touches(k, o, Math.max(7, (k.diag < 0.04 * h.diag ? 0.07 : 0.04) * h.diag))), held = h.ks.some((o) => o.closed && o.diag > k.diag && holds(o, midX(k), midY(k))), v = held ? 1 + inn : joins ? 0.62 + 0.4 * inn : small && inn > 0.9 ? 0.61 : 0
      if (v > most || (v === most && best && h.diag < best.diag)) { most = v; best = h }
    }
    if (!best) return true
    best.t.extra = [...(best.t.extra ?? []), [i, best.t.kind === 'house' && paned(best.t, k) ? 'window' : best.t.kind === 'face' && shaggy(best.t, k) ? 'hair' : 'detail']]
    return false
  })
}
