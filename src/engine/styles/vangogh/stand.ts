/**
 * What nobody could name, but what plainly is a thing: a body with legs, a box, a head with ears. It keeps its body whatever its parts
 * look like, it gets ground when it has something to stand on, colours of earth and fur, and strokes that run along its limbs.
 */
import { joined } from '../../objects/plain.ts'
import { deltaE, hex, mix, rng } from '../../color.ts'
import { curve, path } from '../../shapes.ts'
import { BOARD_H, BOARD_W, Material, type Composition, type Fill, type Line, type Path, type RGB, type Scene, type SceneObject } from '../../types.ts'
import { runOf } from './letters.ts'
import { boxOf, holds, inside, pieces, rims, winds } from './marks.ts'
import type { ModeId } from './paintbox.ts'

type Rect = SceneObject['box']
const near = (a: Rect, b: Rect, d: number) => a.x - d < b.x + b.w && b.x - d < a.x + a.w && a.y - d < b.y + b.h && b.y - d < a.y + a.h
/** Do two lines come closer than this anywhere? */
export function meet(a: Path, b: Path, d: number): boolean {
  for (let i = 0; i < a.length; i += 4) for (let j = 0; j < b.length; j += 4) if (Math.abs(a[i]! - b[j]!) < d && Math.hypot(a[i]! - b[j]!, a[i + 1]! - b[j + 1]!) < d) return true
  return false
}
/** A whirl in the air, and not the paw, the shell or the eye of something: it touches no shape and lies in none; and when it is closed itself, it touches nothing at all. A stick may hold it, but no handle that comes back. */
export const free = (scene: Scene, i: number): boolean => {
  const o = scene.objects[i]!, p = scene.strokes[o.strokes[0]!]!.pts
  return !scene.objects.some((q, k) => k !== i && near(q.box, o.box, 26) && (q.kind === 'line' ? q.strokes.some((s) => { const t = scene.strokes[s]!.pts, n = t.length; return o.outline ? meet(t, p, 10) : meet(t.subarray(0, 2), p, 26) && meet(t.subarray(n - 2), p, 26) }) : !q.outline || inside(q.outline, o.box.x + o.box.w / 2, o.box.y + o.box.h / 2) || meet(q.outline, p, 8 + 0.05 * Math.max(q.box.w, q.box.h))))
}

/** Its edge, if it has one. A line that comes back almost to where it began was meant to be closed, and so was one whose gap other lines close. */
const edges = new WeakMap<Scene, (Path | null | undefined)[]>()
function edgeOf(scene: Scene, i: number): Path | null {
  let all = edges.get(scene)
  if (!all) edges.set(scene, (all = []))
  return (all[i] ??= findEdge(scene, i))
}
/** What a line goes round, even when it stays open below: a bush, a hood. A rainbow goes round nothing. */
export function around(scene: Scene, i: number): Path | null {
  const o = scene.objects[i]!, p = o.strokes.length === 1 ? scene.strokes[o.strokes[0]!]!.pts : null
  return edgeOf(scene, i) ?? (p && p.length > 24 && Math.hypot(p[0]! - p[p.length - 2]!, p[1]! - p[p.length - 1]!) < 0.7 * Math.hypot(o.box.w, o.box.h) && fills(p) > 0.3 * o.box.w * o.box.h ? p : null)
}
function findEdge(scene: Scene, i: number): Path | null {
  const o = scene.objects[i]!, s = scene.strokes[o.strokes[0]!]
  if (o.outline || o.kind !== 'line' || o.strokes.length !== 1 || !s?.thin) return o.outline
  const p = s.pts, n = p.length, d = Math.hypot(o.box.w, o.box.h), gap = Math.hypot(p[0]! - p[n - 2]!, p[1]! - p[n - 1]!)
  if (n < 26 || o.box.w * o.box.h < 1600 || gap > 0.8 * d || fills(p) < 0.45 * o.box.w * o.box.h) return null
  if (gap < 0.3 * d) return p
  // the lines that close it belong to its edge
  const near = (x: number, y: number) => scene.objects.flatMap((q, k) => (k !== i && q.kind === 'line' ? q.strokes.map((z) => scene.strokes[z]!.pts).filter((t) => { for (let j = 0; j < t.length; j += 2) if (Math.hypot(t[j]! - x, t[j + 1]! - y) < 14 + 0.09 * d) return true; return false }) : [])), a = near(p[0]!, p[1]!), b = near(p[n - 2]!, p[n - 1]!)
  return a.length && b.length ? hull([p, ...a, ...b].flatMap((t) => { const q: [number, number][] = []; for (let j = 0; j < t.length; j += 2) if (t[j]! > o.box.x - 0.2 * d && t[j]! < o.box.x + o.box.w + 0.2 * d && t[j + 1]! < o.box.y + o.box.h + 0.2 * d) q.push([t[j]!, t[j + 1]!]); return q })) : null
}
/** A band round all of these places. */
function hull(q: [number, number][]): Path {
  q.sort((a, b) => a[0] - b[0] || a[1] - b[1])
  const half = (s: [number, number][]) => { const h: [number, number][] = []; for (const c of s) { while (h.length > 1) { const [ax, ay] = h.at(-2)!, [bx, by] = h.at(-1)!; if ((bx - ax) * (c[1] - ay) - (by - ay) * (c[0] - ax) > 0) break; h.pop() } h.push(c) } return h.slice(0, -1) }
  return curve([...half(q), ...half([...q].reverse())].flat(), true, 4)
}
const fills = (p: Path) => { let a = 0; for (let i = 0, u = p[p.length - 2]!, v = p[p.length - 1]!; i < p.length; i += 2) { a += u * p[i + 1]! - p[i]! * v; u = p[i]!; v = p[i + 1]! } return Math.abs(a) / 2 }
const MOST = 40, NAMELESS = new Set<string>(['form', 'line', 'mass'])
/** What hangs together, a leg drawn a finger's breadth too low as well, and has a closed shape in it, or was built of bars like a swing: a thing with a body. */
export interface Thing { objects: Set<number>; x0: number; x1: number; top: number; foot: number; pts: Path[] }
export function thingsOf(scene: Scene, comp: Composition, skip: ReadonlySet<number>): Thing[] {
  const own = scene.mood === 'abstract' ? scene.objects.flatMap((o, i) => (skip.has(i) || !NAMELESS.has(o.kind) ? [] : [i])) : []
  if (!own.length || own.length > MOST) return []
  const lead = new Map(own.map((i) => [i, i])), find = (i: number): number => { while (lead.get(i) !== i) i = lead.get(i)!; return i }, lines = (i: number) => scene.objects[i]!.strokes.map((k) => scene.strokes[k]!.pts), size = (i: number) => Math.hypot(scene.objects[i]!.box.w, scene.objects[i]!.box.h), within = (i: number, k: number) => { const e = edgeOf(scene, k), b = scene.objects[i]!.box; return !!e && inside(e, b.x + b.w / 2, b.y + b.h / 2) }
  own.forEach((i, a) => { for (const k of own.slice(a + 1)) { const d = Math.min(44, Math.max(14, 0.15 * Math.max(size(i), size(k)))); if (find(i) !== find(k) && near(scene.objects[i]!.box, scene.objects[k]!.box, d) && (within(i, k) || within(k, i) || lines(i).some((p) => lines(k).some((q) => meet(p, q, d))))) lead.set(find(k), find(i)) } })
  return [...new Set(own.map(find))].flatMap((root) => {
    const all = own.filter((i) => find(i) === root), pts = all.flatMap(lines), t: Thing = { objects: new Set(all), x0: 1e9, x1: -1e9, top: 1e9, foot: -1e9, pts }
    if (!all.some((i) => { const { w, h } = scene.objects[i]!.box; return w * h > 3000 && edgeOf(scene, i) }) && !(all.length > 2 && comp.fills.some((f) => (f.mat === Material.object || (f.paths[0] && joined.has(f.paths[0]))) && all.includes(f.object ?? -1)))) return []
    for (const p of pts) { const b = boxOf(p); t.x0 = Math.min(t.x0, b[0]); t.top = Math.min(t.top, b[1]); t.x1 = Math.max(t.x1, b[2]); t.foot = Math.max(t.foot, b[3]) }
    return [t]
  })
}

/** `y`: where the ground begins, a little behind the feet. */
export interface Floor { y: number; things: Thing[] }
/** Two feet or more, or one flat one, tell where the ground is; without them it lies a little higher than the lowest edge. */
export function floorOf(things: Thing[]): Floor | null {
  const on = things.filter(({ x0, x1, top, foot, pts }) => {
    const w = x1 - x0, h = foot - top, spans = (tol: number) => { const x = pts.flatMap((p) => { const q: number[] = []; for (let k = 0; k < p.length; k += 2) if (p[k + 1]! > foot - tol) q.push(p[k]!); return q }).sort((a, b) => a - b), out: [number, number][] = []; for (const v of x) { const last = out.at(-1); if (last && v - last[1] < Math.max(13, 0.025 * w)) last[1] = v; else out.push([v, v]) } return out }
    const apart = (tol: number) => { const q = spans(tol); return q.length > 1 && q.at(-1)![1] - q[0]![0] > 0.24 * w }
    // a base: a stretch of its lower edge that runs level, which no ball has
    let base = 0
    for (const p of pts) for (let a = 0, b = 2; b < p.length; b += 2) { const dx = Math.abs(p[b]! - p[a]!), dy = Math.abs(p[b + 1]! - p[a + 1]!); if (Math.hypot(dx, dy) < Math.max(14, 0.06 * w)) continue; if (dy < 0.2 * dx && Math.min(p[a + 1]!, p[b + 1]!) > foot - 5 - 0.12 * h) base += dx; a = b }
    return foot > 260 && w > 40 && h > 30 && (base > 0.36 * w || apart(4 + 0.03 * h) || apart(Math.max(5 + 0.1 * h, Math.min(38, 6 + 0.17 * h))))
  })
  // the land lies at one height, and only for what stands higher up in wide steps, so that it rests while the drawing grows
  const land = (t: Thing[]) => Math.min(448, Math.floor((Math.min(...t.map((q) => q.foot)) - 26 - 448) / 96) * 96 + 448)
  if (on.length) return { y: land(on), things: on }
  // the rest stands as well, for in his pictures nothing hangs in the air: the land comes up under the lowest of it. What fills the sheet has
  // no land, nor has a scribble, and what is in the upper half may fly
  const fit = things.length > 0 && Math.max(...things.map((t) => t.foot)) > 474 && things.every(({ x0, x1, top, foot, pts }) => foot < 772 && x1 - x0 < 780 && foot - top < 620 && x1 - x0 + foot - top > 70 && pts.every((p) => { const b = boxOf(p); return runOf(p) < 3.4 * (b[2] - b[0] + b[3] - b[1]) }))
  if (!fit) return null
  const low = Math.max(...things.map((t) => t.foot)), beside = things.filter((t) => t.foot > low - 60)
  return { y: land(beside), things: beside }
}

/** His plain ground: one field from edge to edge, darker where it begins, and on it the shadow of what stands there. */
export function lay(floor: Floor, shadows: Fill[], mode: ModeId, night: number, seed: number): Fill[] {
  const r = rng(seed * 31 + 57), y = floor.y, dark = night > 0.5, wave = Array.from({ length: 9 }, (_, i) => [-40 + i * 135, y + (r() - 0.5) * 5]).flat()
  const [far, front, edge, shade] = (mode === 'reed' ? ['#be9b25', '#d2ae3e', '#937000', '#7d6a3a'] : dark ? ['#4f6f43', '#7c8a42', '#2c4a42', '#263454'] : ['#ba991c', '#ceab38', '#8f6e00', '#6d5a6a']).map(hex) as [RGB, RGB, RGB, RGB]
  const top = curve(wave), back = (d: number) => { const q: number[] = []; for (let i = top.length - 2; i >= 0; i -= 2) q.push(top[i]!, top[i + 1]! + d); return q }
  const out: Fill[] = [{ type: 'fill', paths: [path([...top, BOARD_W + 40, BOARD_H + 20, -40, BOARD_H + 20])], color: far, color2: front, grad: [0, y, 0, BOARD_H], mat: Material.wood, detail: 0.3, flow: { mode: 'angle', at: [0.02], force: 0.8 } }, { type: 'fill', paths: [path([...top, ...back(9)])], color: edge, mat: Material.wood, detail: 0.7, flow: { mode: 'angle', at: [0.01] } }]
  for (const s of shadows) {
    const t = floor.things.find((q) => q.objects.has(s.object ?? -1))
    if (!t) continue
    // it lies on the ground and ends where the ground does
    const high = t.foot - Math.min(...s.paths.map((p) => boxOf(p)[1])), k = Math.min(1, (t.foot - y - 5) / Math.max(1, high)), { object: _, ...rest } = s
    out.push({ ...rest, paths: s.paths.map((p) => p.map((v, i) => (i & 1 && v < t.foot ? t.foot - (t.foot - v) * k : v))), ...(mode !== 'reed' && { color: mix(front, shade, s.color2 && deltaE(s.color, s.color2) > 0.08 ? 0.75 : 0.45), color2: mix(front, shade, 0.3) }) })
  }
  return out
}

/** Ochre, sienna, straw, rust, tan and fawn: what a thing is made of that nobody coloured. On his yellow field by day the redder half of them. */
export const EARTH = ['#cf9540', '#b9632f', '#d7a748', '#a65a36', '#c67c36', '#b0824c'].map(hex), RUST = ['#b8662f', '#9c4a30', '#c47a38', '#8f4f33', '#ad5a2c', '#a3683f'].map(hex)

/** a place in a body: which way the limb runs there, how wide it is, and how far it is to the edge */
interface Hair { x: number; y: number; angle: number; wide: number; rim: number; cell: number }
const SKIN = hex('#e2ae74')
/** patches of a coat: they say which way the hair runs and have no edge of their own */
export const patches = new WeakSet<Fill>()
const coats = new WeakMap<Path, Hair[]>(), K = 12, COS = Float32Array.from({ length: K }, (_, c) => Math.cos((c * Math.PI) / K)), SIN = Float32Array.from({ length: K }, (_, c) => Math.sin((c * Math.PI) / K))
/** The way in which there is most room on both sides is the way of the limb; near the edge it is the way of the edge. */
function hairs(p: Path): Hair[] {
  const known = coats.get(p)
  if (known) return known
  const [x0, y0, x1, y1] = boxOf(p), n = p.length / 2, every = Math.max(1, Math.ceil(n / 72)), q: number[] = [], out: Hair[] = []
  for (let i = 0; i < n; i += every) q.push(p[i * 2]!, p[i * 2 + 1]!)
  const cell = Math.max(11, Math.sqrt(((x1 - x0) * (y1 - y0)) / 900)), m = q.length
  for (let j = Math.floor(y0 / cell); j * cell < y1; j++) for (let i = Math.floor(x0 / cell); i * cell < x1; i++) {
    const r = rng(i * 7919 + j * 104729 + 17), x = (i + 0.2 + 0.6 * r()) * cell, y = (j + 0.2 + 0.6 * r()) * cell
    if (!holds(p, x, y)) continue
    const ahead = new Float32Array(K * 2).fill(1e4)
    let rim = 1e9, ex = 1, ey = 0
    for (let a = 0, u = q[m - 2]!, v = q[m - 1]!; a < m; a += 2) {
      const s = q[a]!, t = q[a + 1]!, dx = s - u, dy = t - v, k = Math.min(1, Math.max(0, ((x - u) * dx + (y - v) * dy) / (dx * dx + dy * dy || 1))), d = Math.hypot(u + dx * k - x, v + dy * k - y)
      if (d < rim) { rim = d; ex = dx; ey = dy }
      for (let c = 0; c < K; c++) { const cx = COS[c]!, cy = SIN[c]!, det = cx * dy - cy * dx; if (Math.abs(det) < 1e-6) continue; const w = ((x - u) * cy - (y - v) * cx) / -det, l = ((u - x) * dy - (v - y) * dx) / det; if (w < 0 || w > 1) continue; const g = l > 0 ? c : c + K; ahead[g] = Math.min(ahead[g]!, Math.abs(l)) }
      u = s; v = t
    }
    let most = 0, wide = 1e9, cc = 0, ss = 0
    const room = Array.from({ length: K }, (_, c) => { const a = Math.min(900, ahead[c]!), b = Math.min(900, ahead[c + K]!); wide = Math.min(wide, a + b); return 2 * Math.min(a, b) + 0.12 * (a + b) })
    for (const l of room) most = Math.max(most, l)
    room.forEach((l, c) => { const k = (l / most) ** 5; cc += k * Math.cos((2 * c * Math.PI) / K); ss += k * Math.sin((2 * c * Math.PI) / K) })
    const e = 2 * Math.atan2(ey, ex), edge = 1.8 * Math.max(0, 1 - rim / Math.max(9, wide * 0.3)) + 0.3
    out.push({ x, y, angle: Math.atan2(ss + edge * Math.sin(e), cc + edge * Math.cos(e)) / 2, wide, rim, cell })
  }
  coats.set(p, out)
  return out
}

const WAYS = 8, close = (a: readonly number[], b: Rect) => Math.abs(a[0]! - b.x) + Math.abs(a[2]! - b.x - b.w) < 0.16 * b.w + 8 && Math.abs(a[1]! - b.y) + Math.abs(a[3]! - b.y - b.h) < 0.16 * b.h + 8
/**
 * The coat: over the smooth body lie small patches of it that tell the brush which way the limb runs, gold where the light falls and in a
 * second colour, violet by night and wine-red by day, on the side that turns away. Patches of one tone and one way make one fill.
 */
function coat(p: Path, base: Fill, sun: readonly [number, number], dark: boolean, depth = 1): Fill[] {
  const [x0, y0, x1, y1] = boxOf(p), c = mix(base.color, base.color2 ?? base.color, 0.35), lit = hex(dark ? '#efcf80' : '#f4d674'), dim = hex(dark ? '#4d4270' : '#8a3a3c'), by = new Map<number, Path[]>(), w = Math.max(40, x1 - x0), h = Math.max(40, y1 - y0)
  const tones = [mix(c, lit, 0.5), mix(c, lit, 0.24), c, mix(c, dim, 0.26 * depth), mix(c, dim, 0.5 * depth)], r = rng(Math.round(x0) * 31 + Math.round(y0))
  let thin = 0
  const all = hairs(p)
  for (const q of all) {
    const R = Math.min(q.cell * 0.78, q.rim * 0.9), turn = ((q.x - (x0 + x1) / 2) / w) * sun[0] + ((q.y - (y0 + y1) / 2) / h) * sun[1]
    if (q.wide < 60) thin++
    if (R < 3) continue
    const tone = Math.min(4, Math.max(0, Math.round(2 - turn * 3.4 + (r() - 0.5) * 1.5))), way = ((Math.round((q.angle / Math.PI) * WAYS) % WAYS) + WAYS) % WAYS, k = tone * WAYS + way, list = by.get(k), patch = new Float32Array(12).map((_, i) => (i & 1 ? q.y + Math.sin((i >> 1) * 1.0472) * R : q.x + Math.cos((i >> 1) * 1.0472) * R))
    if (list) list.push(patch); else by.set(k, [patch])
  }
  const { color2: _c, grad: _g, radial: _r, ...rest } = base
  return [...by].map(([k, paths]) => { const f: Fill = { ...rest, paths, color: tones[Math.floor(k / WAYS)]!, detail: thin > all.length * 0.4 ? 0.6 : 0.45, flow: { mode: 'angle', at: [((k % WAYS) * Math.PI) / WAYS], force: 0.95 } }; patches.add(f); return f })
}

/** A line, or two that meet at the top, arching over a shape and coming down on both sides of it: hair about a face. */
function overhead(scene: Scene, t: Thing[], skip: ReadonlySet<number>): { of: number[]; over: number; edge: Path }[] {
  const lines = scene.objects.flatMap((o, i) => { const s = o.kind === 'line' && !skip.has(i) && o.strokes.length === 1 ? scene.strokes[o.strokes[0]!]! : null; return s && s.thin && s.object >= 0 && Math.hypot(s.box.w, s.box.h) > 90 ? [{ i, p: s.pts }] : [] }), out: ReturnType<typeof overhead> = []
  if (lines.length > 14) return out
  const turned = (p: Path) => { const q = new Float32Array(p.length); for (let k = 0; k < p.length; k += 2) { q[k] = p[p.length - 2 - k]!; q[k + 1] = p[p.length - 1 - k]! } return q }, both = lines.map(({ i, p }) => ({ of: [i], p: p as Path }))
  lines.forEach((a, k) => { for (const b of lines.slice(k + 1)) for (const u of [a.p, turned(a.p)]) for (const v of [b.p, turned(b.p)]) if (Math.hypot(u[u.length - 2]! - v[0]!, u[u.length - 1]! - v[1]!) < 34) both.push({ of: [a.i, b.i], p: path([...u, ...v]) }) })
  for (const k of new Set(t.flatMap((q) => [...q.objects]))) {
    const f = edgeOf(scene, k), b = scene.objects[k]!.box
    if (!f || b.w * b.h < 3000) continue
    for (const { of, p } of both) {
      const [x0, y0, x1, y1] = boxOf(p), n = p.length, mid = b.x + b.w / 2, low = Math.max(p[1]!, p[n - 1]!)
      if (of.includes(k) || y0 > b.y + 2 || (x1 - x0) * (y1 - y0) > 7 * b.w * b.h || Math.min(p[1]!, p[n - 1]!) < b.y + 0.4 * b.h || (p[0]! - mid) * (p[n - 2]! - mid) > 0 || out.some((q) => q.of.some((i) => of.includes(i)))) continue
      let held = 0, all = 0
      for (let q = 0; q < f.length; q += 6) { all++; if (f[q + 1]! > low ? f[q]! > x0 && f[q]! < x1 : holds(p, f[q]!, f[q + 1]!)) held++ }
      if (held > 0.85 * all) out.push({ of, over: k, edge: p })
    }
  }
  return out
}

/**
 * What a nameless thing is made of, once the builders have done their part: every closed shape in it gets a body and its coat, an arch
 * over a face is a mass of hair, and what was drawn on a body stays to be seen, all of it: lines dark and firm, a small shape a dark spot.
 */
export function embody(scene: Scene, comp: Composition, things: Thing[], skip: ReadonlySet<number>, dark: boolean, pen: boolean, sun: readonly [number, number], behind: (l: Line, fills: Fill[]) => Line[]) {
  // (what the core has put together from loose lines has its body, its limbs and its marks already)
  const whole = new Set(comp.fills.flatMap((f) => (f.paths[0] && joined.has(f.paths[0]) ? [f.object ?? -1] : [])))
  if (whole.size) things = things.filter((t) => ![...t.objects].some((i) => whole.has(i)))
  if (!things.length) return
  const inThings = [...new Set(things.flatMap((t) => [...t.objects]))], forms = inThings.filter((i) => edgeOf(scene, i)), arches = overhead(scene, things, skip), hair = new Set(arches.flatMap((a) => a.of)), faces = new Set(arches.map((a) => a.over)), INK = hex(dark ? '#16213f' : '#1f2b54')
  const size = (i: number) => scene.objects[i]!.box.w * scene.objects[i]!.box.h, host = new Map(inThings.flatMap((i) => { const o = scene.objects[i]!, p = o.outline ?? scene.strokes[o.strokes[0]!]!.pts, n = p.length / 2, h = hair.has(i) ? undefined : [...forms].sort((a, b) => size(a) - size(b)).find((k) => { const q = scene.objects[k]!; if (k === i || hair.has(k) || q.box.w * q.box.h < 1.2 * o.box.w * o.box.h || !near(q.box, o.box, 0)) return false; let hit = 0; for (let j = 0; j < 8; j++) { const a = Math.floor((j / 8) * n) * 2; if (inside(edgeOf(scene, k)!, p[a]!, p[a + 1]!)) hit++ } return hit > 6 }); return h === undefined ? [] : [[i, h] as const] }))
  const holding = new Set(host.values())
  // one line laid over another in a small place closes into a single dark patch, the darkest there is (La Mousmé's eye); nobody follows its lines any more
  const blots: { p: Path; of: Set<number>; at: number }[] = []
  for (const [i, h] of [...host].sort((a, b) => size(b[0]) - size(a[0]))) {
    const b = scene.objects[i]!.box; if (blots.some((q) => q.of.has(i)) || size(i) > 0.12 * size(h) || holding.has(h) && host.has(h)) continue
    const of = [...host.keys()].filter((k) => { const c = scene.objects[k]!.box; return k === i || (size(k) < 0.12 * size(h) && c.x + c.w / 2 > b.x - 2 && c.x + c.w / 2 < b.x + b.w + 2 && c.y + c.h / 2 > b.y - 2 && c.y + c.h / 2 < b.y + b.h + 2) }), all = of.flatMap((k) => scene.objects[k]!.strokes.map((j) => scene.strokes[j]!.pts))
    const spots = all.flatMap((p) => Array.from({ length: p.length / 2 }, (_, j): [number, number] => [p[j * 2]!, p[j * 2 + 1]!])), [x0, y0, x1, y1] = boxOf(path(spots.flat())), run = all.reduce((q, p) => q + runOf(p), 0)
    if (Math.min(x1 - x0, y1 - y0) > 9 && Math.max(x1 - x0, y1 - y0) < (all.length > 1 ? 130 : 70) && run > (all.length > 1 ? 2.7 : 2.1) * (x1 - x0 + y1 - y0)) blots.push({ p: curve([...hull(spots)], true, 3), of: new Set(of), at: i })
  }
  const lost = new Set(blots.flatMap((q) => [...q.of]))
  // the builders took it for a sign and drew a flourish under it
  const low = new Map(things.flatMap((t) => [...t.objects].map((i) => [i, t.foot + 5] as const))), kept = (i: number | undefined, p: Path | undefined) => !p || !(boxOf(p)[1] > (low.get(i ?? -1) ?? 1e9))
  comp.fills = comp.fills.filter((f) => f.mat === Material.shadow || kept(f.object, f.paths[0])); comp.lines = comp.lines.filter((l) => !hair.has(l.object ?? -1) && kept(l.object, l.pts))
  if (hair.size) comp.fills = comp.fills.filter((f) => !hair.has(f.object ?? -1))
  for (const i of forms) {
    if (hair.has(i) || lost.has(i)) continue
    const o = scene.objects[i]!, p = edgeOf(scene, i)!, cx = o.box.x + o.box.w / 2, cy = o.box.y + o.box.h / 2, body = (f: Fill) => (f.object ?? -1) >= 0 && f.mat === Material.object && f.paths.length === 1 && close(boxOf(f.paths[0]!), o.box)
    const h = host.get(i), big = o.box.w * o.box.h, part = h === undefined ? 0 : big / Math.max(1, size(h)), marked = holding.has(i)
    // no golden pane: a small shape in a body is a mouth or a button, dark; with marks of its own it is an eye, and pale, so that each of them shows
    if (h !== undefined && !o.tint && (part < 0.05 || (marked && part < 0.2))) {
      const [to, at] = marked ? [hex(pen ? '#f4efdf' : dark ? '#dcdcb8' : '#efe8c8'), 0.94] : [INK, 0.85]
      if (!comp.fills.some(body)) comp.fills.push({ type: 'fill', paths: [p], color: to, mat: Material.object, detail: 0.7, part: 820 + i, object: i })
      else comp.fills = comp.fills.map((f) => (body(f) || ((f.object ?? -1) >= 0 && f.paths.length === 1 && f.mat === Material.object && f.bulge === undefined && near({ x: boxOf(f.paths[0]!)[0], y: boxOf(f.paths[0]!)[1], w: 1, h: 1 }, o.box, 2) && boxOf(f.paths[0]!)[2] < o.box.x + o.box.w + 5 && boxOf(f.paths[0]!)[3] < o.box.y + o.box.h + 5) ? { ...f, color: mix(f.color, to, at), color2: mix(f.color2 ?? f.color, to, at - 0.1) } : f))
      continue
    }
    if (big < 1600) continue
    if (!comp.fills.some((f) => (h === undefined ? (f.object ?? -1) >= 0 && f.mat === Material.object && f.paths.some((q) => inside(q, cx, cy)) : body(f)))) {
      const at = h === undefined ? comp.fills.findIndex((f) => things.some((t) => t.objects.has(i) && t.objects.has(f.object ?? -1)) && f.mat !== Material.shadow) : comp.fills.length, c = o.tint ?? (h === undefined ? comp.fills[at]?.color : SKIN) ?? EARTH[i % EARTH.length]!
      comp.fills.splice(at < 0 ? comp.fills.length : at, 0, { type: 'fill', paths: [p], color: c, mat: Material.object, bulge: 0.85, detail: 0.4, part: 820 + i, flow: { mode: 'contour', force: 0.9 }, object: i })
    }
    // smooth ones only: what has corners was built from planes, and each plane knows its way
    const first = comp.fills.findIndex((f) => body(f) && f.flow?.mode === 'contour' && (f.bulge ?? 0) > 0.8)
    if (first < 0) continue
    const [x0, y0, x1, y1] = boxOf(comp.fills[first]!.paths[0]!)
    let last = first
    while (last + 1 < comp.fills.length) { const f = comp.fills[last + 1]!, b = f.paths.length ? boxOf(f.paths[0]!) : null; if (!b || f.object !== comp.fills[first]!.object || (f.bulge ?? 0) < 0.8 || b[0] < x0 - 4 || b[1] < y0 - 4 || b[2] > x1 + 4 || b[3] > y1 + 4) break; last++ }
    // under hair there is skin, and a body with marks on it is light enough for them to be read from afar
    const was = comp.fills[first]!, fair = o.tint ? 0 : faces.has(i) ? 1 : marked ? 0.5 : 0, skin = fair ? { ...was, color: mix(was.color, SKIN, fair), color2: mix(was.color2 ?? was.color, hex('#c98a5e'), fair) } : was
    comp.fills.splice(first, last - first + 1, { ...skin, flow: { mode: 'contour', force: 0.9 } }, ...coat(p, skin, sun, dark, marked ? 0.6 : 1))
  }
  for (const { of, over, edge } of arches) {
    const s = scene.strokes[scene.objects[of[0]!]!.strokes[0]!]!, at = comp.fills.findIndex((f) => f.paths.length > 0 && close(boxOf(f.paths[0]!), scene.objects[over]!.box)), skin: Fill = { type: 'fill', paths: [edge], color: s.neutral ? hex(dark ? '#7b3f22' : '#8a4521') : scene.objects[of[0]!]!.tint ?? s.color, mat: Material.object, bulge: 0.85, detail: 0.5, part: 820 + of[0]!, flow: { mode: 'contour', force: 0.9 }, object: of[0]! }
    comp.fills.splice(at < 0 ? comp.fills.length : at, 0, skin, ...coat(edge, skin, sun, dark))
  }
  const own = new Set(inThings)
  // where a hand went over its own line there are slivers left between the two, and the builders cut a gem out of each: a pane in a paw
  const held = (b: readonly number[], by: number) => (p: Path) => { const q = boxOf(p); return q[0] > b[0]! - by && q[1] > b[1]! - by && q[2] < b[2]! + by && q[3] < b[3]! + by }
  for (const g of comp.fills.filter((f) => f.bulge === 0.15 && f.mat === Material.object && f.paths.length === 1 && own.has(f.object ?? -1) && !patches.has(f))) {
    const p = g.paths[0]!, b = boxOf(p), n = p.length / 2, on = held(b, 4), mid = [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2] as const
    if (forms.some((i) => close(b, scene.objects[i]!.box) || (host.has(i) && inside(edgeOf(scene, i)!, ...mid))) || !forms.some((i) => { const e = edgeOf(scene, i)!, q = scene.objects[i]!.box; if ((b[2] - b[0]) * (b[3] - b[1]) > 0.3 * q.w * q.h || !comp.fills.some((f) => own.has(f.object ?? -1) && (f.bulge ?? 0) > 0.8 && f.paths.some((t) => close(boxOf(t), q)))) return false; let hit = 0; for (let k = 0; k < 9; k++) { const j = Math.floor((k / 9) * n) * 2; if (inside(e, p[j]!, p[j + 1]!) || rims(e, p[j]!, p[j + 1]!, 9)) hit++ } return hit > 6 })) continue
    comp.fills = comp.fills.filter((f) => patches.has(f) || f.object !== g.object || (f.bulge ?? 0) > 0.2 || !f.paths.every(on)); comp.lines = comp.lines.filter((l) => !own.has(l.object ?? -1) || !on(l.pts))
  }
  // and where the end of a line ran past its beginning, the flap between them is no edge. A star or a cloud of loops crosses itself more often
  for (const i of forms) if (scene.objects[i]!.strokes.length === 1) comp.lines = comp.lines.flatMap((l) => {
    const p = l.pts, m = p.length / 2; if (l.role !== 'contour' || m < 24 || !own.has(l.object ?? -1) || !close(boxOf(p), scene.objects[i]!.box)) return [l]
    const flap = Array.from({ length: m }, (_, k) => { const a = (k ? k - 1 : m - 1) * 2, b = ((k + 1) % m) * 2, u = p[a]! - p[b]!, v = p[a + 1]! - p[b + 1]!, q = 5 / (Math.hypot(u, v) || 1), x = p[k * 2]!, y = p[k * 2 + 1]!; return winds(p, x - v * q, y + u * q) !== 0 && winds(p, x + v * q, y - u * q) !== 0 }), from = flap.flatMap((v, k) => (v && !flap[(k + m - 1) % m] ? [k] : []))
    return from.length > 0 && from.length < 3 && from.every((k) => Math.min(k, m - k) < 0.35 * m) && flap.filter(Boolean).length < 0.5 * m ? pieces(l, (k) => flap[k]!) : [l]
  })
  // of the outlines only what can be seen: a limb hides the edge of the body behind it
  const solid = comp.fills.flatMap((f, j) => (own.has(f.object ?? -1) && f.mat === Material.object && !patches.has(f) && f.paths.length === 1 ? [{ f, j, p: f.paths[0]! }] : [])), bodies = solid.filter(({ f }) => (f.bulge ?? 0) >= 0.8)
  if (bodies.length > 1 && solid.length < 160) comp.lines = comp.lines.flatMap((l) => {
    if (l.role !== 'contour' || !own.has(l.object ?? -1)) return [l]
    const n = l.pts.length / 2, on = (p: Path) => { let hit = 0; for (let k = 0; k < 7; k++) { const j = Math.round((k / 6) * (n - 1)) * 2; if (rims(p, l.pts[j]!, l.pts[j + 1]!, 5)) hit++ } return hit > 5 }, mine = solid.findLast(({ p }) => on(p))
    const front = mine ? bodies.filter(({ j, p }) => j > mine.j && !on(p) && boxOf(p).some((v, k) => Math.abs(v - boxOf(mine.p)[k]!) > 6)) : bodies.filter(({ p }) => !on(p))
    return front.length ? behind(l, front.map(({ f, p }) => ({ ...f, paths: [p] }))) : [l]
  })
  for (const { p, of, at } of blots) {
    const [x0, y0, x1, y1] = boxOf(p), s = [...of].map((k) => scene.strokes[scene.objects[k]!.strokes[0]!]!).find((q) => !q.neutral), deep = hex(pen ? '#1c1512' : dark ? '#2a1a20' : '#2f1c1c')
    comp.fills = comp.fills.filter((f) => !of.has(f.object ?? -1) && !(own.has(f.object ?? -1) && !patches.has(f) && f.paths.length > 0 && (f.bulge ?? 0) < 0.8 && f.paths.every((q) => boxOf(q).every((v, k) => (k < 2 ? v > [x0, y0][k]! - 5 : v < [x1, y1][k - 2]! + 5)))))
    const lead = [...of].map((k) => host.get(k)).find((k) => k !== undefined) ?? at, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, w = x1 - x0, h = y1 - y0, patch: Fill = { type: 'fill', paths: [p], color: s ? mix(s.color, deep, 0.4) : deep, color2: s ? mix(s.color, deep, 0.6) : hex(pen ? '#1c1512' : '#5b3026'), grad: [x0, y0, x1, y1], mat: Material.object, detail: 0.86, part: 860 + at, flow: { mode: 'contour', force: 0.6 }, object: lead }, about = (k: number, dx = 0, dy = 0) => p.map((v, q) => (q & 1 ? cy + dy * h + (v - cy) * k : cx + dx * w + (v - cx) * k))
    // with the brush a large one would be a hole: it is an eye, brown about the dark, and a light is left in it
    if (pen || Math.max(w, h) < 34) comp.fills.push(patch)
    else comp.fills.push({ ...patch, color: s ? mix(s.color, deep, 0.1) : hex(dark ? '#a8683f' : '#a5603a'), color2: s ? mix(s.color, deep, 0.3) : hex('#7d4430'), detail: 0.9 }, { ...patch, paths: [about(0.62, 0.02, 0.04)], detail: 0.95 }, { ...patch, paths: [about(0.17, -0.12, -0.14)], color: hex('#f1e2b4'), color2: hex('#f1e2b4'), detail: 1 })
  }
  comp.lines = comp.lines.filter((l) => !host.has(l.object ?? -1))
  for (const i of host.keys()) if (!lost.has(i)) for (const k of scene.objects[i]!.strokes) {
    const s = scene.strokes[k]!, [x0, y0, x1, y1] = boxOf(s.pts), dot = Math.hypot(x1 - x0, y1 - y0) < 12, x = (x0 + x1) / 2, y = (y0 + y1) / 2
    comp.lines.push({ pts: dot ? path([x - 3, y - 1, x, y, x + 3, y + 1]) : s.pts, width: dot ? 11 : Math.min(8, Math.max(5, Math.min(s.size * 1.2, 0.07 * Math.sqrt(scene.objects[host.get(i)!]!.box.w * scene.objects[host.get(i)!]!.box.h)))), color: s.neutral || pen ? INK : mix(s.color, INK, 0.35), closed: s.closed && !dot, role: pen ? 'contour' : 'detail', object: i })
  }
}
