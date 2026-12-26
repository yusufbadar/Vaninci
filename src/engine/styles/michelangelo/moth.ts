/**
 * A butterfly in marble. The shared builders paint what is on its wings, and paint is what stone does not have: here the
 * wings keep the shape they were given, and veins, a scalloped border and an eye are cut into each of them.
 */
import { Material, type Composition, type Fill, type Path, type RGB, type Scene, type SceneObject } from '../../types.ts'
import { box, curve, ellipse } from '../../shapes.ts'
import { boxAll, clamp, far, holds, lerp, limb, ramp, sub, unit, type Clay, type P } from './clay.ts'
import { extra } from './worn.ts'

const middle = (p: Path): P => { let x = 0, y = 0; for (let i = 0; i < p.length; i += 2) { x += p[i]!; y += p[i + 1]! } return [(2 * x) / p.length, (2 * y) / p.length] }
/** how far it is from a place inside an outline to its farthest edge that way */
function reach(p: Path, [x, y]: P, a: number): number {
  const c = Math.cos(a), s = Math.sin(a)
  let best = 0
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
    const ax = p[j]! - x, ay = p[j + 1]! - y, bx = p[i]! - x, by = p[i + 1]! - y, u = ay * c - ax * s, v = by * c - bx * s
    if (u > 0 !== v > 0) { const t = u / (u - v); best = Math.max(best, (ax + (bx - ax) * t) * c + (ay + (by - ay) * t) * s) }
  }
  return best
}

interface Trunk { on: (t: number, v?: number) => P; long: number; w: number; down: P; side: P; H: P; turn: number; tail: Path; chest: Path; skull: Path }
/** The body that the builders gave it, slender: how it lies, how long it is, and its three parts. */
function trunkOf(trunk: readonly Fill[], size: number): Trunk {
  const belly = trunk[0]!.paths[0]!, H = middle(trunk[trunk.length - 1]!.paths[0]!)
  let T: P = H
  for (let i = 0; i < belly.length; i += 2) if (far([belly[i]!, belly[i + 1]!], H) > far(T, H)) T = [belly[i]!, belly[i + 1]!]
  const long = far(H, T), w = clamp(0.044 * size, 2.4, 0.075 * long), down = unit(sub(T, H)), side: P = [-down[1], down[0]], on = (t: number, v = 0): P => [H[0] + down[0] * long * t + side[0] * v, H[1] + down[1] * long * t + side[1] * v], turn = Math.atan2(down[1], down[0])
  return { on, long, w, down, side, H, turn, tail: limb([on(0.40), on(0.62), on(0.84), on(1)], [[0, 0.80, 0.80], [0.8, 0.86, 0.86], [1.8, 0.72, 0.72], [2.6, 0.44, 0.44], [3, 0.10, 0.10]], w, 7).path, chest: ellipse(...on(0.255), long * 0.185, w * 1.12, turn, 40), skull: ellipse(...on(0.055), Math.max(w * 0.80, long * 0.040), w * 0.78, turn, 32) }
}
const wingsOf = (own: readonly Fill[]) => [...new Map(own.filter((f) => (f.part ?? 0) >= 2).reverse().map((f) => [f.part, f] as const)).values()].reverse(), trunksOf = (own: readonly Fill[]) => own.filter((f) => f.part === undefined && (f.bulge ?? 0) > 0.6 && f.paths[0]!.length > 20)

/** The same body painted or drawn: the builders' is as thick as a skittle. */
export function slimmed(scene: Scene, base: Composition): Composition {
  let now = base
  scene.objects.forEach((o, i) => {
    if (o.kind !== 'butterfly') return
    const own = base.fills.filter((f) => f.object === i && f.mat === Material.object), single = own.filter((f) => f.paths.length === 1), wings = wingsOf(single), trunk = trunksOf(single)
    if (wings.length < 2 || trunk.length !== 3) return
    const all = boxAll(wings.map((f) => f.paths[0]!)), size = Math.max(all.w, all.h), b = trunkOf(trunk, size), { on, w } = b, old = trunk.map((f) => f.paths[0]!), next = [b.tail, b.chest, b.skull], bands = own.find((f) => f.part === undefined && !f.bulge && f.paths.length > 1 && own.indexOf(f) > own.indexOf(trunk[0]!)), was = boxAll([old[1]!])
    if (w * 2.2 > Math.min(was.w, was.h)) return
    // rings across the belly, each a narrow bow
    const rings = Array.from({ length: 6 }, (_, k) => { const y = 0.47 + 0.080 * k, v = w * lerp(0.86, 0.40, ramp(0.55, 1, y)), h = Math.min(0.017, (0.17 * w) / b.long); return curve([...on(y - 0.012, -v), ...on(y + 0.010, 0), ...on(y - 0.012, v), ...on(y - 0.012 + h * 1.4, v), ...on(y + 0.010 + h * 2, 0), ...on(y - 0.012 + h * 1.4, -v)], true, 3) })
    const runs = (l: Path) => { let hit = 0, n = 0; for (let k = 0; k < l.length; k += 2) { n++; if (old.some((p) => { for (let q = 0; q < p.length; q += 2) if (Math.hypot(p[q]! - l[k]!, p[q + 1]! - l[k + 1]!) < 7) return true; return holds(p, l[k]!, l[k + 1]!) })) hit++ } return hit > n * 0.7 }
    const edges = base.lines.filter((l) => l.object === i && l.role === 'contour' && runs(l.pts)), model = edges[0], top = on(0.055 - (0.7 * Math.max(w * 0.80, b.long * 0.040)) / b.long)
    const lines = now.lines.flatMap((l) => {
      if (l.object !== i || (l.role !== 'detail' && !edges.includes(l))) return [l]
      if (edges.includes(l)) return []
      // the feelers begin at the smaller head
      const p = l.pts, n = p.length, a = far([p[0]!, p[1]!], b.H), z = far([p[n - 2]!, p[n - 1]!], b.H), first = a < z
      if (Math.min(a, z) > size * 0.16 || Math.max(a, z) < size * 0.10) return [l]
      const way = p[first ? n - 2 : 0]! - top[0], from: P = [top[0] + w * 0.2 * Math.sign(way || 1), top[1]], keep = Array.from({ length: n / 2 }, (_, k) => k).filter((k) => far([p[k * 2]!, p[k * 2 + 1]!], b.H) > Math.min(a, z) + 6), pts = keep.flatMap((k) => [p[k * 2]!, p[k * 2 + 1]!]), press = keep.map((k) => l.press?.[k] ?? 1)
      if (keep.length < 3) return [l]
      return [{ ...l, pts: Float32Array.from(first ? [...from, ...pts] : [...pts, ...from]), from: undefined, press: Float32Array.from(first ? [press[0]!, ...press] : [...press, press[press.length - 1]!]) }]
    })
    if (model) for (const p of next) lines.push({ ...model, pts: Float32Array.from([...p, p[0]!, p[1]!]), from: undefined, press: undefined })
    now = { ...now, lines, fills: now.fills.map((f) => { const k = trunk.indexOf(f); return k >= 0 ? { ...f, paths: [next[k]!], grad: undefined, color2: undefined } : f === bands ? { ...f, paths: rings } : f }) }
  })
  return now
}

export function moth(c: Clay, scene: Scene, o: SceneObject, base: readonly Fill[]): boolean {
  const own = base.filter((f) => f.object === c.object && f.mat === Material.object && f.paths.length === 1), wings = wingsOf(own), trunk = trunksOf(own)
  if (wings.length < 2 || trunk.length < 2) return false
  const all = boxAll(wings.map((f) => f.paths[0]!)), size = Math.max(all.w, all.h), { on, long, w, down, side, H, turn, tail, chest: breast, skull: head } = trunkOf(trunk, size)
  const at = (q: P) => ((q[0] - H[0]) * down[0] + (q[1] - H[1]) * down[1]) / long, hand = (q: P) => Math.sign((q[0] - H[0]) * side[0] + (q[1] - H[1]) * side[1]) || 1
  const marks = o.strokes.map((k) => scene.strokes[k]!).filter((s) => s.role === '' && s.tool !== 'eraser' && s.box.w + s.box.h < size * 0.4), hubs = wings.map((f) => middle(f.paths[0]!))
  wings.forEach((f, i) => {
    const p = f.paths[0]!, m = hubs[i]!, low = hubs.some((q, j) => j !== i && hand(q) === hand(m) && at(q) < at(m)), R = on(low ? 0.42 : 0.27, hand(m) * w * 0.5), course = Math.atan2(m[1] - R[1], m[0] - R[0])
    const body = c.body([p], f.color, Material.object, { bulge: 0.42, detail: 0.6, as: { fold: 0 } })
    c.edge(body.paths[0]!, 0.9)
    // the part of the wing that lies open from its root
    const rays = Array.from({ length: 49 }, (_, k) => { const a = course + ((k - 24) / 24) * 1.5; return { a, r: reach(p, R, a) } }), most = Math.max(...rays.map((q) => q.r)), open = rays.filter((q) => q.r > most * 0.36)
    if (most < 34 || open.length < 8) return
    const a0 = open[0]!.a, a1 = open[open.length - 1]!.a, N = Math.round(clamp(((a1 - a0) * most) / 62, 4, 8)), fine = clamp(most / 200, 0.45, 1.25)
    // the outline again, smaller: `k` of the way from the root to the rim
    const rim = (t: number) => { const a = lerp(a0, a1, t), r = reach(p, R, a); return { a, r: Math.min(r, [-0.14, -0.07, 0.07, 0.14].reduce((v, d) => v + reach(p, R, a + d), r) / 5) } }, spot = (t: number, k: number): P => { const q = rim(t); return [R[0] + Math.cos(q.a) * q.r * k, R[1] + Math.sin(q.a) * q.r * k] }
    const vein = (t: number, from: number, to: number) => curve([...spot(lerp(0.5, t, 0.72), from), ...spot(lerp(0.5, t, 0.90), lerp(from, to, 0.4)), ...spot(t, lerp(from, to, 0.75)), ...spot(t, to)], false, 7)
    // what a wing laid over this one hides is not cut
    const over = wings.slice(i + 1).map((q) => q.paths[0]!), bare = (pts: Path): Path => { let from = 0, to = 0; for (let a = 0, n = pts.length / 2; a < n; ) { let b = a; while (b < n && !over.some((q) => holds(q, pts[b * 2]!, pts[b * 2 + 1]!))) b++; if (b - a > to - from) { from = a; to = b } a = Math.max(b, a) + 1 } return pts.subarray(from * 2, to * 2) }
    // between two veins the skin sinks in like a sail
    for (let j = 0; j < N; j++) { const t = (j + 0.5) / N, pts = bare(vein(t, 0.30, 0.80)), wide = ((a1 - a0) / N) * most * 0.62; if (pts.length > 7) c.crease(pts, wide, 5.6 * fine) }
    for (let j = 0; j <= N; j++) { const t = clamp(j / N, 0.05, 0.95), pts = bare(vein(t, 0.12, 0.81)); if (pts.length > 7) c.cuts.push({ pts, press: Float32Array.from({ length: pts.length / 2 }, (_, q) => lerp(1, 0.5, (2 * q) / pts.length)), width: 7.5 * fine, h: 6.4 * fine, tool: 'dome' }) }
    // the border: a groove in bows from vein to vein, and a bead in every bow
    const bows: number[] = []
    for (let j = 0; j < N; j++) for (let q = 0; q < 6; q++) bows.push(...spot(lerp(0.02, 0.98, (j + q / 6) / N), 0.815 + 0.035 * Math.sin((q / 6) * Math.PI)))
    bows.push(...spot(0.98, 0.815))
    const hem = bare(curve(bows, false, 2))
    if (hem.length > 7) c.cuts.push({ pts: hem, width: 7 * fine, h: -3.4 * fine, tool: 'groove', taper: 0.6 })
    if (most > 70) for (let j = 0; j < N; j++) { const t = (j + 0.5) / N, q = spot(t, 0.915), l = over.some((v) => holds(v, ...q)) ? 0 : far(spot(t, 0.875), spot(t, 0.955)); if (l) c.dome(q, l * 0.66, l * 0.46, 5.5 * fine, rim(t).a + Math.PI / 2) }
    // the eye, unless the visitor gave the wing its own
    if (most < 60 || marks.some((s) => s.closed && holds(p, s.box.x + s.box.w / 2, s.box.y + s.box.h / 2))) return
    const e = spot(low ? 0.5 : 0.46, 0.58)
    if (over.some((q) => holds(q, ...e))) return
    const r = clamp(most * 0.105, 7, 30), disc = (k: number) => ellipse(e[0], e[1], r * k, r * k, 0, 28), ring = (k: number) => { const q = disc(k); return Float32Array.from([...q, q[0]!, q[1]!]) }
    c.cuts.push({ pts: Float32Array.of(e[0] - 0.5, e[1], e[0] + 0.5, e[1]), width: r * 2.7, h: -2.2 * fine, tool: 'groove' }, { pts: ring(1), width: r * 0.42, h: 3.4 * fine, tool: 'cord' }, { pts: ring(0.72), width: r * 0.20, h: -2.6 * fine, tool: 'groove' })
    c.dome(e, r * 0.62, r * 0.62, 5.2 * fine)
  })
  for (const s of marks) extra(c, s, s.neutral ? wings[0]!.color : c.look.tint(s.color), clamp(size * 0.012, 3, 7))
  // a slender body: rings on the belly, down on the breast, a small head with two eyes
  const pale: RGB = trunk[1]!.color, t = c.body([tail], pale, Material.object, { bulge: 0.9, detail: 0.8, as: { fold: 0 } })
  c.edge(t.paths[0]!, 0.9)
  for (let k = 1; k < 8; k++) { const y = 0.42 + 0.071 * k, v = w * lerp(0.92, 0.42, ramp(0.55, 1, y)); c.cuts.push({ pts: curve([...on(y - 0.010, -v), ...on(y + 0.012, 0), ...on(y - 0.010, v)], false, 5), width: Math.max(2.2, w * 0.24), h: -0.16 * w, tool: 'groove', taper: 0.5 }) }
  const chest = c.body([breast], pale, Material.object, { bulge: 0.95, detail: 0.8, as: { fold: 0 } })
  c.edge(chest.paths[0]!, 0.95)
  for (const v of [-0.52, 0, 0.52]) for (const y of [0.15, 0.24, 0.32]) c.pleat(curve([...on(y, v * w), ...on(y + 0.05, v * w * 1.22), ...on(y + 0.10, v * w * 1.02)], false, 5), w * 0.52, 0.10 * w)
  const skull = c.body([head], pale, Material.object, { bulge: 1, detail: 0.9, as: { fold: 0 } })
  c.edge(skull.paths[0]!, 0.95)
  for (const s of [-1, 1]) c.dome(on(0.045, s * w * 0.50), w * 0.30, w * 0.26, 0.24 * w, turn)
  // two feelers in low relief; where the slab ends above the head they bend out to the sides
  const crown = on(0.055 - 0.7 * Math.max(w * 0.80, long * 0.040) / long), room = Math.max(0, down[1] > 0.3 ? (crown[1] - 74) / down[1] : 1e3), l = clamp(0.40 * long, 30, 190), rise = Math.min(l, room)
  for (const s of [-1, 1]) {
    const go = (y: number, x: number): P => [crown[0] - down[0] * y + side[0] * x * s, crown[1] - down[1] * y + side[1] * x * s], wide = l * lerp(0.95, 0.52, clamp(rise / l)), thin = clamp(w * 0.20, 1.9, 4.4), turns = [go(-0.2 * w, w * 0.20), go(rise * 0.46, wide * 0.20), go(rise * 0.84, wide * 0.58), go(rise, wide)]
    const f = c.body([limb(turns, [[0, 1.1, 1.1], [1.5, 0.85, 0.85], [2.55, 0.8, 0.8], [2.86, 1.7, 1.7], [2.97, 1.5, 1.5], [3, 0.3, 0.3]], thin, 9).path], pale, Material.object, { bulge: 1, detail: 0.9, as: { fold: 0 } })
    c.edge(f.paths[0]!, 0.8)
  }
  return true
}

/** Feelers that would end on the frame bend out to the sides below it. */
export function lowered(scene: Scene, base: Composition, frame: number): Composition {
  let now = base
  scene.objects.forEach((o, i) => {
    if (o.kind !== 'butterfly') return
    const own = base.fills.filter((f) => f.object === i && f.part === undefined && f.mat === Material.object && f.paths.length === 1), head = own.filter((f) => (f.bulge ?? 0) > 0.6 && f.paths[0]!.length > 20).pop()
    if (!head) return
    const h = boxAll(head.paths), lines = base.lines.filter((l) => l.object === i && l.role === 'detail'), top = Math.min(...lines.map((l) => box(l.pts).y), ...own.map((f) => boxAll(f.paths).y)), room = h.y - frame
    if (top >= frame || room < 12) return
    const k = room / (h.y - top), up = (p: Path): Path => p.map((v, q) => (q & 1 && v < h.y ? h.y + (v - h.y) * k : v))
    now = { ...now, fills: now.fills.map((f) => (own.includes(f) && boxAll(f.paths).y < h.y - 4 ? { ...f, paths: f.paths.map((p) => { const b = box(p), dy = h.y + (b.y + b.h / 2 - h.y) * k - b.y - b.h / 2; return p.map((v, q) => (q & 1 ? v + dy : v)) }) } : f)), lines: now.lines.map((l) => (lines.includes(l) && box(l.pts).y < h.y ? { ...l, pts: up(l.pts), from: l.from && up(l.from) } : l)) }
  })
  return now
}
