/**
 * Two things that are mostly drawn as one: a plant in its pot, somebody sitting for a portrait in a frame.
 * The table knows the pair when it sees it (it says -plant and -sitter); here it is taken apart.
 */
import { inkOf, type Ink } from './clean.ts'
import { bareFace } from './creatures.ts'
import { bands, bySize, madeOf, pieces, roundish, span, touches } from './find.ts'
import { holds, isQuad, midX, midY, type Edges, type Geo } from './geom.ts'
import { biggest, group, within } from './group.ts'
import { lookAt } from './look.ts'
import type { Thing } from './split.ts'

export interface Pair { things: Thing[]; loose: number[] }

const thing = (inks: Ink[], ids: number[], kind: string, conf: number): Thing => ({ ids, look: lookAt(ids.map((i) => inks[i]!)), kind, conf })

/** Which pair these strokes are, if they are one. */
export function pairOf(inks: Ink[], ids: number[]): Pair | null {
  if (ids.length < 2 || ids.length > 60) return null
  const b = lookAt(ids.map((i) => inks[i]!)).best[0]
  if (!b || b.conf < 0.5) return null
  return b.kind === '-plant' ? potted(inks, ids) : b.kind === '-sitter' ? sitting(inks, ids) : null
}

/** The vessel is the biggest shape that stands at the bottom, together with its rim; whatever rises out of it grows. */
function potted(inks: Ink[], ids: number[]): Pair | null {
  const g = group(ids.map((i) => inks[i]!.geo)), all = pieces(g)
  const pot = biggest(all.filter((k) => (k.closed || k.gap < 0.42) && k.box[3] > g.box[3] - 0.1 * g.h && midY(k) > g.cy && k.w > 0.2 * g.w && k.h > 0.14 * g.h && k.h < 0.75 * g.h && k.solid > 0.7 && k.w < 4 * k.h))
  if (!pot) return null
  const own = (k: Geo) => madeOf(pot, k), rim = all.filter((k) => !own(k) && !k.of?.some(own) && k.w > 0.6 * pot.w && k.w < 1.7 * pot.w && k.h < 0.55 * pot.h && Math.abs(midX(k) - midX(pot)) < 0.25 * pot.w && k.box[3] > pot.box[1] - 0.14 * pot.h && midY(k) < pot.box[1] + 0.35 * pot.h && k.box[1] > pot.box[1] - 0.5 * pot.h)
  const top = Math.min(pot.box[1], ...rim.map((k) => k.box[1])), vessel: number[] = [], plant: number[] = []
  for (const i of ids) { const k = inks[i]!.geo; (own(k) || rim.some((r) => madeOf(r, k)) || (k.box[1] > top + 0.02 * g.h && holds(pot, midX(k), midY(k))) ? vessel : plant).push(i) }
  if (!plant.length) return null
  const [x0, y0, x1, y1] = span(plant.map((i) => inks[i]!.geo))
  if ((y0 + y1) / 2 > top || y1 < top - 0.45 * (y1 - y0) || (x0 + x1) / 2 < pot.box[0] - 0.25 * pot.w || (x0 + x1) / 2 > pot.box[2] + 0.25 * pot.w || y1 - y0 < 0.25 * pot.h) return null
  return { things: [thing(inks, plant, 'flower', 0.82), thing(inks, vessel, 'vase', 0.82)], loose: [] }
}

/** Picture frames hold everything else; inside them a head, and below the head whatever the sitter wears. */
function sitting(inks: Ink[], ids: number[]): Pair | null {
  const frames: number[] = []
  let rest = ids
  for (;;) {
    const g = group(rest.map((i) => inks[i]!.geo)), k = bySize(g.loops)[0]
    if (!k || k.hullA < 0.55 * g.w * g.h || rest.length < 2) break
    const out = rest.filter((i) => !madeOf(k, inks[i]!.geo)), held = out.filter((i) => holds(k, midX(inks[i]!.geo), midY(inks[i]!.geo))).length
    // what holds a pair of eyes and nothing else is the head itself; a frame has a head in it, or somebody's whole height
    if (!out.length || held < 0.8 * out.length || (k.w < 1.35 * k.h && bareFace(group(out.map((i) => inks[i]!.geo)))) || !(out.some((i) => inks[i]!.geo.h > 0.4 * k.h) || group(out.map((i) => inks[i]!.geo)).loops.some((q) => roundish(q) && q.hullA > 0.02 * k.hullA && q.diag > 45))) break
    frames.push(...rest.filter((i) => !out.includes(i)))
    rest = out
  }
  if (!rest.length) return null
  const g = group(rest.map((i) => inks[i]!.geo)), seen = bySize(g.loops.filter((k) => k.solid > 0.76 && k.box[1] < g.box[1] + 0.4 * g.h && midY(k) < g.cy + 0.12 * g.h && k.w > 0.16 * g.w && Math.max(k.w, k.h) < 2.4 * Math.min(k.w, k.h) && k.diag > 40))[0]
  // nobody closed the head: it is the bulge over the neck, or the upper part of the hood
  const drawn = seen && !(isQuad(seen) && !frames.length) ? null : bulge(rest.map((i) => inks[i]!.geo), g.box), head = drawn ? drawn.geo : seen
  if (!head) return null
  const chin = head.box[3], r = (head.w + head.h) / 4, face: number[] = [], body: number[] = []
  for (const i of rest) { const k = inks[i]!.geo; (!madeOf(head, k) && !holds(head, midX(k), midY(k)) && (k.box[1] > midY(head) || midY(k) > chin + 0.3 * r || (k.box[3] > chin + 1.2 * r && k.w > 0.5 * r)) ? body : face).push(i) }
  // a person has something under the head, or a face in it; a box with odds and ends in it is no head
  if (!body.length && (within(g, head).length < (frames.length ? 1 : 2) || isQuad(head))) return null
  const extra = body.length ? { extra: body.map((i): [number, string] => [i, 'body']) } : {}
  if (drawn) return { things: [{ ids: rest, look: lookAt([...face.map((i) => inks[i]!).filter((k) => k.geo.diag < drawn.geo.diag), drawn]), kind: 'face', conf: 0.8, ...extra }], loose: frames }
  return { things: [{ ...thing(inks, face, 'face', 0.85), ...extra }], loose: frames }
}

/** The head in a silhouette of head and shoulders, as if somebody had drawn a ring there. */
function bulge(ks: Geo[], [x0, y0, x1, y1]: Edges): Ink | null {
  const N = 24, big = ks.filter((k) => k.diag > 0.25 * Math.hypot(x1 - x0, y1 - y0)), { lo, hi } = bands(big.length ? big : ks, [x0, y0, x1, y1], N), w = lo.map((a, i) => Math.max(0, hi[i]! - a)), step = (y1 - y0) / N
  let top = w.findIndex((v) => v > 0), wide = top, neck = -1
  if (top < 0) return null
  // down from the crown: it gets wider, then narrow at the neck, then wide again
  for (let i = top; i < 0.7 * N; i++) {
    if (w[i]! > w[wide]!) wide = i
    if (w[i]! < 0.84 * w[wide]! && w.slice(i + 1, i + 9).some((v) => v > 1.2 * w[i]!)) { neck = i; while (neck + 1 < N && w[neck + 1]! < w[neck]!) neck++; break }
  }
  let rx = w[wide]! / 2, cx = (lo[wide]! + hi[wide]!) / 2, ry = neck < 0 ? 0 : ((neck - top + 0.5) * step) / 2
  if (neck < 0) { const at = Math.min(N - 1, top + 5); rx = 0.4 * w[at]!; cx = (lo[at]! + hi[at]!) / 2; ry = 1.25 * rx }
  ry = Math.max(0.9 * rx, Math.min(1.5 * rx, ry))
  if (rx < 0.07 * (x1 - x0) || rx < 14 || 2 * ry > 0.8 * (y1 - y0)) return null
  const p: number[] = []
  for (let i = 0; i <= 28; i++) { const a = (i / 28) * Math.PI * 2 - Math.PI / 2; p.push(cx + Math.cos(a) * rx, y0 + top * step + ry + Math.sin(a) * ry, 0.5) }
  return inkOf({ t: 'pencil', c: 0x111111, s: 5, o: 1, p })
}

/** The one stroke that runs round everything else like a picture frame, or -1. Nothing but the line of the land may run up to it. */
export function frameOf(inks: Ink[], ids: number[]): number {
  if (ids.length < 2 || ids.length > 400) return -1
  const area = (i: number) => inks[i]!.geo.w * inks[i]!.geo.h, big = ids.reduce((a, b) => (area(b) > area(a) ? b : a)), k = inks[big]!.geo, [x0, y0, x1, y1] = k.box, lim = 0.02 * k.diag + 4, near = 0.006 * k.diag + 4
  // upright, with four corners and nothing cut out of it: the body of a fish has four sides too, and so has the hull round its tail
  if (!(k.closed || k.gap < 0.08) || !isQuad(k) || k.solid < 0.9 || k.hullA < 0.86 * k.w * k.h || k.w < 180 || k.h < 140) return -1
  const free = (i: number) => { const g = inks[i]!.geo, [a, b, c, d] = g.box; return a > x0 - lim && b > y0 - lim && c < x1 + lim && d < y1 + lim && (g.w > 0.85 * k.w || !touches(k, g, near)) }
  return ids.every((i) => i === big || free(i)) ? big : -1
}
