/**
 * What open lines shut in between them is a body like any other: the tiers of a cake, a beak, a box made of four strokes. It
 * takes the place of the line that makes most of its edge, the lines beside it go into it, and whatever a line does
 * beyond that stays a line.
 */
import { type Box, type CleanStroke, type Scene, type SceneObject } from '../../types.ts'
import { type Face, type Rope, facesOf, wound } from '../../objects/plain.ts'
import { box, length } from '../../shapes.ts'
import { area, clamp, holds, lerp } from './clay.ts'
import { wordOf } from './script.ts'

/** Crowded sheets keep their lines: so many of them, and so many points in one thing, are looked at. */
const MOST = 48, POINTS = 3000

const apart = (a: Box, b: Box) => Math.max(a.x - b.x - b.w, b.x - a.x - a.w, a.y - b.y - b.h, b.y - a.y - a.h)
const diag = (b: Box) => Math.hypot(b.w, b.h)
/** what part of a line lies inside an outline */
const share = (p: ArrayLike<number>, q: ArrayLike<number>, m = 12) => { let hit = 0; for (let k = 0; k < m; k++) { const at = Math.min(p.length / 2 - 1, Math.floor(((k + 0.5) / m) * (p.length / 2))) * 2; if (holds(q, p[at]!, p[at + 1]!)) hit++ } return hit / m }
const near = (p: ArrayLike<number>, q: ArrayLike<number>, b: Box, tol: number) => {
  for (let u = 0; u < p.length + 2; u += 4) {
    const g = Math.min(u, p.length - 2), x = p[g]!, y = p[g + 1]!
    if (x < b.x - tol || x > b.x + b.w + tol || y < b.y - tol || y > b.y + b.h + tol) continue
    for (let v = 0; v < q.length + 2; v += 4) { const h = Math.min(v, q.length - 2); if (Math.hypot(x - q[h]!, y - q[h + 1]!) < tol) return true }
  }
  return false
}
/** An edge read off the ink runs in and out again where a stroke ends on it: such slits and spikes are left out. */
function mend(p: number[]): Float32Array {
  let q = Array.from({ length: p.length / 2 }, (_, i) => [p[i * 2]!, p[i * 2 + 1]!] as const)
  // twice, the second time beginning on the far side
  for (let pass = 0; pass < 2; pass++) {
    const out: (readonly [number, number])[] = []
    for (let i = 0; i < q.length; i++) {
      const a = q[i]!
      let run = 0, to = i
      for (let j = i + 1; j < q.length && run < 90; j++) { const b = q[j]!, c = q[j - 1]!, d = Math.hypot(b[0] - a[0], b[1] - a[1]); run += Math.hypot(b[0] - c[0], b[1] - c[1]); if (d < 9 && run > d * 2.4 + 8) to = j }
      out.push(a)
      if (to > i) i = to - 1
    }
    const h = out.length >> 1
    q = [...out.slice(h), ...out.slice(0, h)]
  }
  return Float32Array.from(q.flat())
}
/** What there is to know of an area by itself. It stays as long as nobody draws on its edge (`facesOf` keeps it). */
interface Plot { core: number[]; rim: number; outline?: Float32Array }
const plots = new WeakMap<Face, Plot>()
function plotOf(f: Face): Plot {
  let t = plots.get(f)
  if (!t) {
    const { p, box: b } = f, cx = b.x + b.w / 2, cy = b.y + b.h / 2
    let rim = 0
    for (let k = 0, j = p.length - 2; k < p.length; j = k, k += 2) rim += Math.hypot(p[k]! - p[j]!, p[k + 1]! - p[j + 1]!)
    plots.set(f, (t = { rim, core: p.map((v, k) => lerp(v, k & 1 ? cy : cx, 0.16)) }))
  }
  return t
}
/** Two strokes that touch, or do not, go on doing so. */
const met = new WeakMap<object, WeakMap<object, number>>()
function touch(a: CleanStroke, b: CleanStroke, tol: number): boolean {
  let row = met.get(a.pts)
  if (!row) met.set(a.pts, (row = new WeakMap()))
  // the sign says whether they touched, the size at which tolerance
  const old = row.get(b.pts)
  if (old !== undefined && Math.abs(old) === tol) return old > 0
  const hit = near(a.pts, b.pts, b.box, tol)
  row.set(b.pts, hit ? tol : -tol)
  return hit
}
/** How far the ends of two lines stay away from the other one; nothing beyond the widest gap is measured. */
const WIDEST = 30, gaps = new WeakMap<object, WeakMap<object, number>>()
function gapOf(a: CleanStroke, b: CleanStroke): number {
  if (apart(a.box, b.box) > WIDEST) return Infinity
  let row = gaps.get(a.pts)
  if (!row) gaps.set(a.pts, (row = new WeakMap()))
  let d = row.get(b.pts)
  if (d === undefined) {
    d = Infinity
    for (const [p, q] of [[a.pts, b.pts], [b.pts, a.pts]] as const) for (const e of [0, p.length - 2]) for (let k = 0; k < q.length; k += 2) d = Math.min(d, Math.hypot(p[e]! - q[k]!, p[e + 1]! - q[k + 1]!))
    row.set(b.pts, d)
  }
  return d
}
/** Does this line lie on a shape? Then it is a mark on it. */
export const rests = (scene: Scene, o: SceneObject): boolean => { const p = scene.strokes[o.strokes[0] ?? -1]?.pts; return !!p && scene.objects.some((q) => q !== o && !!q.outline && (q.kind === 'form' || q.kind === 'heart') && apart(q.box, o.box) < 0 && share(p, q.outline) > 0.6) }

/** The shape that a line is stuck into with one of its ends, or -1: an arm, a leg, a handle, the stem of a reed. */
export function socket(scene: Scene, i: number): number {
  const o = scene.objects[i]!, s = scene.strokes[o.strokes[0] ?? -1]
  if (o.strokes.length !== 1 || !s || !s.thin || s.closed || s.tool === 'eraser' || s.pts.length < 6 || wound(s)) return -1
  const p = s.pts, n = p.length, len = length(p), ends = [[p[0]!, p[1]!], [p[n - 2]!, p[n - 1]!]] as const
  if (len < 22) return -1
  let best = -1, least = 1e9
  scene.objects.forEach((q, j) => {
    const e = q.outline
    if (j === i || q.kind !== 'form' || !e || wordOf(scene, q) || apart(q.box, o.box) > 18) return
    const tol = clamp(0.07 * Math.max(diag(q.box), diag(o.box)), 7, 18)
    // a line along the ground under a thing is no limb of it, nor is a long one that only begins there
    if (len > 2.6 * diag(q.box) + 60 || (o.box.h < 0.2 * o.box.w && o.box.w > q.box.w * 0.8 && o.box.y > q.box.y + q.box.h * 0.8)) return
    let off = 1e9
    for (const [x, y] of ends) for (let k = 0, h = e.length - 2; k < e.length; h = k, k += 2) { const ux = e[k]! - e[h]!, uy = e[k + 1]! - e[h + 1]!, t = clamp(((x - e[h]!) * ux + (y - e[h + 1]!) * uy) / (ux * ux + uy * uy || 1)); off = Math.min(off, Math.hypot(e[h]! + ux * t - x, e[h + 1]! + uy * t - y)) }
    if (off < tol && off < least - 0.5 && share(p, e) < 0.45) { best = j; least = off }
  })
  return best
}

/** Does an open line come back to where it began, or to some other part of itself? */
function comes(p: ArrayLike<number>): boolean {
  const n = p.length, b = box(p as Float32Array), wide = Math.max(26, 0.14 * diag(b))
  if (Math.hypot(p[0]! - p[n - 2]!, p[1]! - p[n - 1]!) < wide) return true
  for (const [e, way] of [[0, 2], [n - 2, -2]] as const) {
    let run = 0
    for (let k = e + way; k >= 0 && k < n; k += way) { run += Math.hypot(p[k]! - p[k - way]!, p[k + 1]! - p[k - way + 1]!); if (run > 60 && Math.hypot(p[k]! - p[e]!, p[k + 1]! - p[e + 1]!) < 16) return true }
  }
  return false
}
/** An outline with many arms, an octopus or a hand, is as long as a tangle, but it goes round once and shuts in a good part of its box. */
function armed(p: ArrayLike<number>): boolean {
  const n = p.length, b = box(p as Float32Array)
  return Math.hypot(p[0]! - p[n - 2]!, p[1]! - p[n - 1]!) < Math.max(26, 0.14 * diag(b)) && turning(p) < 9.5 && length(p as Float32Array) < 9 * diag(b) && Math.abs(area(p)) > 0.25 * b.w * b.h
}
/** A loop at the side of a thing that ends as broad as it began is a handle, and one can put a hand through it; a beak runs to a point. */
function handle(p: ArrayLike<number>, size: number, sides: readonly [number, number][], objects: readonly SceneObject[]): boolean {
  const n = p.length, dx = p[n - 2]! - p[0]!, dy = p[n - 1]! - p[1]!, tall = Math.abs(dy), body = objects[sides.find(([i, v]) => v > 0.06 && objects[i]!.kind === 'form')?.[0] ?? -1]?.outline
  if (!body || Math.abs(dx) > 0.6 * tall || size > 0.5 * Math.abs(area(body))) return false
  const off = Array.from({ length: n / 2 }, (_, k) => p[k * 2]! - p[0]! - (dx * (p[k * 2 + 1]! - p[1]!)) / dy), most = off.reduce((m, v) => (Math.abs(v) > Math.abs(m) ? v : m), 0)
  let y0 = 1e9, y1 = -1e9
  off.forEach((v, k) => { if (v / most > 0.8) { y0 = Math.min(y0, p[k * 2 + 1]!); y1 = Math.max(y1, p[k * 2 + 1]!) } })
  return Math.abs(most) < 1.2 * tall && y1 - y0 > 0.3 * tall
}

export interface Shut { scene: Scene; /** which objects are such bodies, and what lies on each of them */ bodies: Map<number, Set<number>>; /** a line that shuts in more than one area holds the others here */ more: Map<number, Float32Array[]> }

/** How far a line goes round its own middle: once for any plain shape, however many arms it has, and many times for a coil. */
function turning(p: ArrayLike<number>): number {
  const n = p.length
  let x = 0, y = 0, sum = 0
  for (let k = 0; k < n; k += 2) { x += (2 * p[k]!) / n; y += (2 * p[k + 1]!) / n }
  for (let k = 2; k < n; k += 2) { const ux = p[k - 2]! - x, uy = p[k - 1]! - y, vx = p[k]! - x, vy = p[k + 1]! - y; sum += Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy) }
  return Math.abs(sum)
}
/** A coil whose ends happen to meet is no disc: it is the line it was. The very same scene if there is none. */
export function unrolled(scene: Scene): Scene {
  const coil = (o: SceneObject) => o.kind === 'form' && o.strokes.length === 1 && !wordOf(scene, o) && wound(scene.strokes[o.strokes[0]!]!) && turning(scene.strokes[o.strokes[0]!]!.pts) > 9.5
  if (!scene.objects.some(coil)) return scene
  const strokes = [...scene.strokes], objects = scene.objects.map((o): SceneObject => {
    if (!coil(o)) return o
    const k = o.strokes[0]!, s = strokes[k]!, p = s.pts, n = p.length / 2, way = (i: number) => Math.atan2(p[i * 2 + 1]! - p[i * 2 - 1]!, p[i * 2]! - p[i * 2 - 2]!), last = way(n - 1)
    // the straight way home from the outer end to the inner one was put in when the ring was closed
    let end = n - 1
    while (end > n / 2) { const d = Math.abs(way(end) - last); if (Math.min(d, Math.PI * 2 - d) > 0.45) break; end-- }
    if (n - end > 6) strokes[k] = { ...s, pts: p.slice(0, end * 2), raw: (s.raw.length === p.length ? s.raw : p).slice(0, end * 2), press: s.press.slice(0, end), closed: false }
    return { ...o, kind: 'line', outline: null }
  })
  return { ...scene, strokes, objects }
}

/** What was drawn on a body and touches nothing, a smile or a spot, is a mark on it and no part of its edge. */
function marked(ropes: Rope[]): Rope[] {
  if (ropes.length < 3) return ropes
  const boxes = ropes.map((r) => box(r.p)), size = diag(box(Float32Array.from(boxes.flatMap((b) => [b.x, b.y, b.x + b.w, b.y + b.h])))), free = clamp(0.035 * size, 8, 20)
  // on all four sides there is something else
  const within = (i: number) => {
    const b = boxes[i]!, p = ropes[i]!.p, m = (p.length >> 2) << 1, x = p[m]!, y = p[m + 1]!, hit = [false, false, false, false]
    if (ropes[i]!.closed || diag(b) > 0.4 * size) return false
    ropes.forEach(({ p: q, closed }, j) => {
      if (j === i || diag(boxes[j]!) < 1.5 * diag(b)) return
      for (let k = closed ? 0 : 2, h = closed ? q.length - 2 : 0; k < q.length; h = k, k += 2) {
        const ax = q[h]!, ay = q[h + 1]!, bx = q[k]!, by = q[k + 1]!
        if (ay > y !== by > y) hit[ax + ((bx - ax) * (y - ay)) / (by - ay) < x ? 0 : 1] = true
        if (ax > x !== bx > x) hit[ay + ((by - ay) * (x - ax)) / (bx - ax) < y ? 2 : 3] = true
      }
    })
    return hit.every(Boolean)
  }
  const inner = new Set(ropes.flatMap((_, i) => (within(i) ? [i] : [])))
  // whatever ends on the edge, or on something that does, divides the body
  for (let again = inner.size > 0; again; ) {
    again = false
    for (const i of inner) { const p = ropes[i]!.p, n = p.length; if (ropes.some(({ p: q }, j) => { if (inner.has(j)) return false; for (let k = 0; k < q.length; k += 2) if (Math.hypot(q[k]! - p[0]!, q[k + 1]! - p[1]!) < free || Math.hypot(q[k]! - p[n - 2]!, q[k + 1]! - p[n - 1]!) < free) return true; return false })) { inner.delete(i); again = true } }
  }
  return inner.size ? ropes.filter((_, i) => !inner.has(i)) : ropes
}

/** The same scene with such areas as shapes. Null if there are none. */
export function shut(scene: Scene): Shut | null {
  const { objects, strokes } = scene, path = (k: number) => strokes[k]!.pts, thin = (o: SceneObject) => o.strokes.length > 0 && o.strokes.every((k) => { const s = strokes[k]!; return s.thin && s.tool !== 'eraser' && s.pts.length > 5 }), shapes = objects.flatMap((o, i) => (o.kind === 'form' && o.outline && thin(o) && !wordOf(scene, o) ? [{ o, i, loose: false }] : []))
  const loose = objects.flatMap((o, i) => (o.kind === 'line' && thin(o) && !wordOf(scene, o) && !o.strokes.some((k) => wound(strokes[k]!) && !armed(path(k))) && !rests(scene, o) ? [{ o, i, loose: true }] : []))
  if (!loose.length || loose.length > MOST) return null
  // what touches is one thing, as long as there is an open line in it
  const all = [...loose, ...shapes], up = all.map((_, k) => k), root = (k: number): number => { while (up[k] !== k) k = up[k] = up[up[k]!]!; return k }
  for (let a = 0; a < loose.length; a++) for (let b = a + 1; b < all.length; b++) {
    const p = all[a]!.o, q = all[b]!.o, both = all[b]!.loose, tol = clamp((both ? 0.085 : 0.045) * Math.max(diag(p.box), diag(q.box)), 7, both ? 32 : 18)
    if (root(a) === root(b) || apart(p.box, q.box) > tol) continue
    if (p.strokes.some((j) => q.strokes.some((k) => touch(strokes[j]!, strokes[k]!, tol + 3)))) up[root(b)] = root(a)
  }
  // in a large thing of many strokes a gap may be wider than beside the two that it lies between: 5 % of the whole
  if (all.length > 2) {
    const far = all.map((_, k) => k), top = (k: number): number => { while (far[k] !== k) k = far[k] = far[far[k]!]!; return k }, pairs: [number, number, number][] = []
    for (let a = 0; a < loose.length; a++) for (let b = a + 1; b < all.length; b++) {
      const d = apart(all[a]!.o.box, all[b]!.o.box) > WIDEST ? Infinity : Math.min(...all[a]!.o.strokes.flatMap((j) => all[b]!.o.strokes.map((k) => gapOf(strokes[j]!, strokes[k]!))))
      if (d < WIDEST) { pairs.push([a, b, d]); far[top(b)] = top(a) }
    }
    const size = new Map<number, number>()
    for (const [a] of pairs) { const r = top(a); if (!size.has(r)) size.set(r, diag(box(Float32Array.from(all.flatMap(({ o: { box: q } }, k) => (top(k) === r ? [q.x, q.y, q.x + q.w, q.y + q.h] : [])))))) }
    for (const [a, b, d] of pairs) if (root(a) !== root(b) && d < clamp(0.05 * size.get(top(a))!, 7, WIDEST)) up[root(b)] = root(a)
  }
  // a frame round people or a house stays a frame
  const frames = (p: ArrayLike<number>) => objects.some((o) => o.kind !== 'form' && o.kind !== 'line' && o.kind !== 'heart' && holds(p, o.box.x + o.box.w / 2, o.box.y + o.box.h / 2)), on_ = (i: number, p: ArrayLike<number>, b: Box) => new Set(objects.flatMap((q, k) => (k !== i && apart(q.box, b) < 0 && holds(p, q.box.x + q.box.w / 2, q.box.y + q.box.h / 2) ? [k] : [])))
  const groups = new Map<number, typeof all>(), bodies: Shut['bodies'] = new Map(), more: Shut['more'] = new Map(), next = [...objects], lines = [...strokes]
  all.forEach((m, k) => { const g = groups.get(root(k)); if (g) g.push(m); else groups.set(root(k), [m]) })
  for (const group of groups.values()) {
    if (!group.some((m) => m.loose) || (group.length < 2 && !group[0]!.o.strokes.some((k) => comes(strokes[k]!.pts)))) continue
    // the last one first: the builders keep what they find under their own first line, and ours is not to push it out
    const ropes: Rope[] = marked(group.sort((a, b) => b.i - a.i).flatMap(({ o }) => o.strokes.map((k) => ({ k, p: strokes[k]!.pts, closed: strokes[k]!.closed })))), whose = new Map(group.flatMap((m) => m.o.strokes.map((k) => [k, m] as const)))
    if (ropes.reduce((n, r) => n + r.p.length / 2, 0) > POINTS) continue
    const { faces, at } = facesOf(ropes)
    // how much of each line is the edge of something; a loop in the middle of a line that runs on is a loop, no body
    const edges = new Map<number, number>()
    for (const f of faces) for (const q of f.keys) { let r = 0; while (at[r + 1]! <= q) r++; const { k, p } = ropes[r]!; edges.set(k, (edges.get(k) ?? 0) + 2 / p.length) }
    let kept = faces.map((f) => {
      const by = new Map<number, number>()
      for (const [k, v] of f.by) { const m = whose.get(k)!; by.set(m.i, (by.get(m.i) ?? 0) + v) }
      return { ...f, plot: plotOf(f), sides: [...by].sort((a, b) => b[1] - a[1] || a[0] - b[0]) }
    }).filter(({ p, area: size, plot: { core, rim }, sides, by }) => {
      // no slivers, nothing inside a shape that was closed by itself
      if (size < 420 || size < rim * 4.2 || sides.every(([i]) => objects[i]!.kind !== 'line')) return false
      if (group.some((m) => !m.loose && share(core, m.o.outline!) > 0.5)) return false
      const own = [...by].filter(([, v]) => v > 0.06)
      if (own.length < 2 && edges.get(own[0]![0])! < 0.72) return false
      return !frames(p)
    }).sort((a, b) => b.area - a.area)
    // one line is most of it, or every line of it is nothing but its edge: between the stems of flowers or the legs of a table there is only air
    const uses = new Map<number, number>()
    for (const f of kept) for (const q of f.keys) { let r = 0; while (at[r + 1]! <= q) r++; const { k, p } = ropes[r]!; uses.set(k, (uses.get(k) ?? 0) + 2 / p.length) }
    const single = kept.filter((f) => { const [[i, v]] = f.sides.filter(([i]) => objects[i]!.kind === 'line') as [[number, number]]; return v > 0.44 && !handle(path(objects[i]!.strokes[0]!), f.area, f.sides, objects) })
    const chain = kept.filter((f) => !single.includes(f) && f.sides.reduce((v, [i, a]) => v + (objects[i]!.kind === 'line' ? 0 : a), 0) < 0.12 && f.sides[0]![1] <= 0.44 && [...f.by].every(([k, v]) => v < 0.06 || uses.get(k)! > 0.7 || !whose.get(k)!.loose))
    kept = chain.length < 3 ? kept.filter((f) => single.includes(f) || chain.includes(f)) : single
    if (!kept.length) continue
    const edge = ropes.map((r) => new Uint8Array(r.p.length / 2))
    for (const f of kept) {
      for (const q of f.keys) { let r = 0; while (at[r + 1]! <= q) r++; edge[r]![q - at[r]!] = 1 }
      const mine = f.sides.filter(([i]) => objects[i]!.kind === 'line'), i = (mine.find(([k]) => !bodies.has(k)) ?? mine[0]!)[0], outline = (f.plot.outline ??= mend(f.p))
      if (bodies.has(i)) { more.set(i, [...(more.get(i) ?? []), outline]); continue }
      const dyed = [...f.by].sort((a, b) => b[1] - a[1]).find(([k, v]) => v > 0.25 && !strokes[k]!.neutral), o = objects[i]!
      next[i] = { ...o, kind: 'form', box: f.box, outline, tint: dyed ? strokes[dyed[0]]!.color : null, parts: {} }
      bodies.set(i, on_(i, outline, f.box))
    }
    // the lines beside them are used up, but for what sticks out
    const least = clamp(diag(box(Float32Array.from(ropes.flatMap((r) => [...path(r.k)])))) * 0.045, 9, 22)
    // a stroke that ran a little further along the edge of the body is no stub
    const rims = kept.map((f) => f.plot.outline!), hugs = (p: Float32Array) => rims.some((e) => { for (let k = 0; k < p.length; k += 2) { let d = 1e9; for (let h = 0; h < e.length; h += 2) d = Math.min(d, Math.hypot(e[h]! - p[k]!, e[h + 1]! - p[k + 1]!)); if (d > 13) return false } return true })
    ropes.forEach(({ k, closed }, r) => {
      const m = whose.get(k)!, on = edge[r]!, n = on.length, s = strokes[k]!, p = s.pts
      if (!m.loose || closed || !on.includes(1)) return
      if (!bodies.has(m.i)) next[m.i] = { ...next[m.i]!, strokes: next[m.i]!.strokes.filter((v) => v !== k) }
      for (let a = 0; a < n; ) {
        let b = a
        while (b < n - 1 && on[b + 1] === on[a]) b++
        const from = Math.max(0, a - 1), to = Math.min(n, b + 2), pts = p.slice(from * 2, to * 2)
        if (!on[a] && length(pts) > least && !(length(pts) < least * 2.5 && hugs(pts))) {
          const whole = s.raw.length === s.pts.length, rest: CleanStroke = { ...s, pts, raw: whole ? s.raw.slice(from * 2, to * 2) : pts, press: s.press.slice(from, to), object: next.length, box: box(pts) }
          next.push({ ...m.o, box: rest.box, strokes: [lines.length] })
          lines.push(rest)
        }
        a = b + 1
      }
    })
  }
  // a leg in one line, down and up again, is shut by the body it hangs from
  for (const { o, i } of loose) {
    if (next[i] !== o || o.strokes.length !== 1 || o.box.h < 30) continue
    const s = strokes[o.strokes[0]!]!, p = s.pts, n = p.length, x0 = p[0]!, x1 = p[n - 2]!, top = Math.max(p[1]!, p[n - 1]!), gap = Math.hypot(x0 - x1, p[1]! - p[n - 1]!)
    if (top > o.box.y + 0.3 * o.box.h || gap < 10 || gap > 0.75 * o.box.h || Math.abs(area(p)) < 0.4 * o.box.w * o.box.h || turning(p) > 7) continue
    if (!next.some((q, j) => j !== i && q.kind === 'form' && !!q.outline && diag(q.box) > 1.4 * diag(o.box) && q.box.y + 0.5 * q.box.h < top && [[x0, p[1]!], [x1, p[n - 1]!]].every(([x, y]) => holds(q.outline!, x!, y!) || holds(q.outline!, x!, y! - 26)))) continue
    next[i] = { ...o, kind: 'form', outline: p, tint: s.neutral ? null : s.color, parts: {} }
    bodies.set(i, on_(i, p, o.box))
  }
  // an outline that all but closes was meant to
  for (const { o, i } of loose) {
    if (next[i] !== o || o.strokes.length !== 1 || diag(o.box) < 40) continue
    const p = path(o.strokes[0]!), n = p.length, gap = Math.hypot(p[0]! - p[n - 2]!, p[1]! - p[n - 1]!), s = strokes[o.strokes[0]!]!
    if (gap > Math.min(0.2 * diag(o.box), 0.12 * length(p)) || Math.abs(area(p)) < 0.28 * o.box.w * o.box.h || turning(p) > 9.5 || frames(p)) continue
    next[i] = { ...o, kind: 'form', outline: p, tint: s.neutral ? null : s.color, parts: {} }
    bodies.set(i, on_(i, p, o.box))
  }
  return bodies.size ? { scene: { ...scene, objects: next, strokes: lines }, bodies, more } : null
}
