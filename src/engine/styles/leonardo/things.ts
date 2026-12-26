/**
 * Things nobody can name, in oil: a dog's head, letters, a knot of lines. They are made of one pale stuff, stand in the
 * country where they were drawn, and touch the ground with a dark edge and a soft shadow. A dot on the ground is a
 * flower; what is only a line high up in the air is a skein of birds. Beside things with a name a loose line is a twig, a
 * low wall of stones or a wave, as the builders have it.
 */
import type { Box, CleanStroke, Composition, Fill, Kind, Path, Scene } from '../../types.ts'
import { Material as M } from '../../types.ts'
import { fromLab } from '../../color.ts'
import { blend, type Glaze, type Lab, lab } from './glaze.ts'
import { clamp, hash, lerp, unit } from './hand.ts'
import { inside } from './nature.ts'
import { boxOf } from './sheet.ts'

/** Where the meadow begins while nothing in the drawing has a name. It is the same height under the first stroke as after it, so the country never moves; it is also where the engine puts a horizon that nobody drew. */
export const MEADOW = 480
const NAMELESS = new Set<Kind>(['form', 'mass', 'line']), LOOSE = new Set<Scene['mood']>(['landscape', 'seascape', 'still'])
/** Things that touch or nearly do, by the numbers of their objects. */
export interface Heap { of: Set<number>; b: Box; /** nothing in it is closed or broad */ thin: boolean; /** only a dot */ dot: boolean; /** how far it sinks until it rests on what is under it */ down: number }
export interface Standing {
  /** nothing in the drawing has a name */ whole: boolean
  heaps: Heap[]
  /** where the ground begins, null without one */ ground: number | null
  /** lines and dots in the air */ birds: number[]
  /** lines on water */ waves: number[]
  /** what the ground has to come up to */ up: Box[]
  /** lines that became a twig, and its blossoms: middle and size */ twigs: Set<number>; blooms: [number, number, number][]
}

const foot = (b: Box) => b.y + b.h, near = (a: Box, b: Box, by: number) => a.x < b.x + b.w + by && b.x < a.x + a.w + by && a.y < foot(b) + by && b.y < foot(a) + by
const join = (a: Box, b: Box): Box => { const x = Math.min(a.x, b.x), y = Math.min(a.y, b.y); return { x, y, w: Math.max(a.x + a.w, b.x + b.w) - x, h: Math.max(foot(a), foot(b)) - y } }
const reach = (s: CleanStroke) => { const p = s.pts; let l = 0; for (let k = 2; k < p.length; k += 2) l += Math.hypot(p[k]! - p[k - 2]!, p[k + 1]! - p[k - 1]!); return l }

/** The lines of a thing as at most fifty places. */
const thin = (ps: Path[]) => { const all: number[] = [], n = ps.reduce((m, p) => m + p.length / 2, 0), step = Math.max(1, n / 50); for (const p of ps) for (let k = 0; k < p.length / 2; k += step) all.push(p[Math.floor(k) * 2]!, p[Math.floor(k) * 2 + 1]!); return all }
/** Whether two things come closer than `by`, or one lies inside the other. */
function apart(a: number[], b: number[], by: number): boolean {
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9, hits = 0
  for (let k = 0; k < a.length; k += 2) { x0 = Math.min(x0, a[k]!); x1 = Math.max(x1, a[k]!); y0 = Math.min(y0, a[k + 1]!); y1 = Math.max(y1, a[k + 1]!) }
  for (let k = 0; k < b.length; k += 2) if (b[k]! > x0 && b[k]! < x1 && b[k + 1]! > y0 && b[k + 1]! < y1) hits++
  if (hits > 0.45 * b.length) return true
  for (let k = 0; k < a.length; k += 2) for (let j = 0; j < b.length; j += 2) if (Math.hypot(a[k]! - b[j]!, a[k + 1]! - b[j + 1]!) < by) return true
  return false
}

/** Things without a name among others that have one: `lines` as well, or only what is closed. */
export function heapsAmong(scene: Scene, skip: (i: number) => boolean, lines: boolean): Heap[] {
  const at = scene.objects.flatMap((o, i) => ((NAMELESS.has(o.kind) || (lines && o.kind === 'water')) && o.strokes.length && !skip(i) ? [i] : [])), few = at.length < 90, line = new Map(at.map((i) => [i, thin(scene.objects[i]!.strokes.map((k) => scene.strokes[k]!.pts))])), heaps: Heap[] = []
  for (const i of at) {
    const o = scene.objects[i]!; let h: Heap = { of: new Set([i]), b: o.box, thin: o.kind !== 'form' && o.kind !== 'mass', dot: Math.max(o.box.w, o.box.h) < 12, down: 0 }
    for (let k = heaps.length - 1; k >= 0; k--) { const q = heaps[k]!; if (near(q.b, h.b, 8) && [...q.of].some((a) => [...h.of].some((b) => near(scene.objects[a]!.box, scene.objects[b]!.box, 8) && (!few || apart(line.get(a)!, line.get(b)!, 9))))) { h = { of: new Set([...q.of, ...h.of]), b: join(q.b, h.b), thin: q.thin && h.thin, dot: false, down: 0 }; heaps.splice(k, 1) } }
    heaps.push(h)
  }
  return heaps.filter((h) => lines ? !h.dot : !h.thin && !h.dot && Math.max(h.b.w, h.b.h) > 40)
}

/** Null when there are no such things, or when they are left as they were drawn. */
export function standing(scene: Scene): Standing | null {
  const none = { ground: null, birds: [], waves: [], up: [], twigs: new Set<number>(), blooms: [] }
  if (scene.imagination <= 0.02 || !scene.objects.length) return null
  if (scene.mood !== 'abstract' || !scene.objects.every((o) => NAMELESS.has(o.kind))) return LOOSE.has(scene.mood) && scene.objects.some((o) => o.kind === 'line') ? { ...none, whole: false, heaps: scene.objects.flatMap((o, i) => (o.kind === 'line' ? [{ of: new Set([i]), b: o.box, thin: true, dot: false, down: 0 }] : [])) } : null
  const heaps: Heap[] = [], line = scene.objects.map((o) => thin(o.strokes.map((k) => scene.strokes[k]!.pts))), few = scene.objects.length < 90
  // boxes that touch may still belong to things that do not, as a raised arm beside a head
  const meet = (a: Set<number>, i: number, b: Box) => [...a].some((k) => near(scene.objects[k]!.box, b, 16) && (!few || apart(line[k]!, line[i]!, 17)))
  scene.objects.forEach((o, i) => {
    let h: Heap = { of: new Set([i]), b: o.box, thin: o.kind === 'line', dot: Math.max(o.box.w, o.box.h) < 30 && o.strokes.every((k) => reach(scene.strokes[k]!) < 40), down: 0 }
    for (let k = heaps.length - 1; k >= 0; k--) { const q = heaps[k]!; if (near(q.b, h.b, 16) && (meet(q.of, i, o.box) || h.of.size > 1 && [...h.of].some((j) => j !== i && meet(q.of, j, scene.objects[j]!.box)))) { h = { of: new Set([...q.of, ...h.of]), b: join(q.b, h.b), thin: q.thin && h.thin, dot: false, down: 0 }; heaps.splice(k, 1) } }
    heaps.push(h)
  })
  // what stands a little higher gets a hillock under it; only a thing up in the sky has no ground at all
  const low = Math.max(...heaps.map((h) => foot(h.b))), solid = heaps.filter((h) => !h.thin && !h.dot), ground = low < (solid.length ? 262 : 60) ? null : MEADOW
  const beside = (h: Heap) => { const by = h.dot ? 26 : 0; return heaps.filter((q) => q !== h && !q.dot && q.b.x < h.b.x + h.b.w + by && h.b.x < q.b.x + q.b.w + by) }, under = (h: Heap) => beside(h).filter((q) => foot(q.b) > foot(h.b))
  const air = heaps.filter((h) => foot(h.b) < (ground === null ? 1e3 : h.thin && h.b.w > 60 ? 385 : ground - 4)), held = new Set(heaps.filter((h) => under(h).some((q) => q.b.y - foot(h.b) < 110)))
  // a head drawn just above its body comes down onto it
  const topIn = (q: Heap, a: number, b: number) => { let y = Infinity; for (const i of q.of) for (const k of scene.objects[i]!.strokes) { const p = scene.strokes[k]!.pts; for (let j = 0; j < p.length; j += 2) if (p[j]! > a && p[j]! < b) y = Math.min(y, p[j + 1]!) } return y }
  for (const h of heaps) if (!h.thin && !h.dot) { const gap = Math.min(...under(h).map((q) => topIn(q, h.b.x, h.b.x + h.b.w) - foot(h.b))); if (gap > 0 && gap < Math.min(46, 0.55 * h.b.h)) h.down = gap + 7 }
  // the dot over an i and the one under an exclamation mark belong to them
  for (const h of heaps) if (h.dot && (held.has(h) || beside(h).some((q) => q.b.h > 40 && h.b.y - foot(q.b) < 0.7 * q.b.h && h.b.y > foot(q.b) - 4))) h.dot = false
  return { ...none, whole: true, heaps, ground, birds: air.filter((h) => (h.thin || h.dot) && !held.has(h)).flatMap((h) => [...h.of]), up: ground === null ? [] : heaps.filter((h) => foot(h.b) < ground + 8 && !held.has(h) && !h.dot && !(h.thin && air.includes(h))).map((h) => h.b) }
}

/** Without a colour of its own such a thing is cut from pale wood or stone, its parts hardly different from each other. */
const STUFF: readonly Lab[] = [[0.80, 0.004, 0.036], [0.72, 0.008, 0.044], [0.77, 0.013, 0.034], [0.68, 0.010, 0.048]], WOOD: Lab = [0.60, 0.030, 0.080]
/** What becomes of a piece the builders made; null when it is not one of these things. */
export function stuffOf(scene: Scene, base: Composition, s: Standing): (f: Fill) => Fill[] | null {
  const parts = new Map<string, number>(), deep = Math.max(...s.heaps.map((h) => foot(h.b))), loose = (f: Fill, m: number) => f.mat === m && scene.objects[f.object ?? -1]?.kind === 'line'
  for (const f of base.fills) {
    if (loose(f, M.wood)) s.twigs.add(f.object!)
    if (!s.whole) { if (loose(f, M.sky) && !s.birds.includes(f.object!)) s.birds.push(f.object!); if (loose(f, M.water) && !s.waves.includes(f.object!)) s.waves.push(f.object!) }
  }
  return (f) => {
    const i = f.object!, o = scene.objects[i]!, h = s.heaps.find((q) => q.of.has(i)), b = boxOf(f.paths)
    if (!h) return null
    // what lies under everything that was drawn is an ornament of the builders: a flourish below a word, a ledge
    if (s.whole ? f.mat === M.shadow || b.y > Math.min(792, deep + 6) : f.mat === M.water) return []
    // letters and the like are laid on one member of their group
    const shared = b.w > o.box.w + 60 || b.h > o.box.h + 60
    if ((h.dot && !shared) || (s.birds.includes(i) && (!shared || s.heaps.every((q) => [...q.of].every((k) => s.birds.includes(k)))))) return []
    if (s.twigs.has(i)) {
      // its blossoms are painted one by one
      if (f.mat !== M.object || f.paths.length < 3) return [f]
      if (f.bulge) for (const p of f.paths) { const q = boxOf([p]); s.blooms.push([q.x + q.w / 2, q.y + q.h / 2, (q.w + q.h) / 4]) }
      return []
    }
    const g = { ...f, paths: f.paths.map((p) => soft(h.down ? moved(p, 0, h.down) : p)) }
    if (f.mat !== M.object || [...h.of].some((k) => scene.objects[k]!.tint)) return [g]
    const id = `${i}:${f.part ?? 'x'}:${f.part === undefined ? `${b.x | 0},${b.y | 0}` : ''}`
    if (!parts.has(id)) parts.set(id, parts.size)
    const c = STUFF[parts.get(id)! % STUFF.length]!, { color2: _c, grad: _g, ...bare } = g
    return [{ ...bare, ...(o.kind === 'line' ? { mat: M.wood, color: fromLab(blend(c, WOOD, 0.72)) } : { mat: M.stone, color: fromLab(c) }), bulge: Math.max(0.5, f.bulge ?? 0) }]
  }
}
const moved = (p: Path, x: number, y: number) => p.map((v, i) => v + (i & 1 ? y : x))
/** Corners come from the hand, or from a line that is known by few points: they are taken off, a long side keeps its place. */
export function soft(p: Path): Path {
  let q: ArrayLike<number> = p
  for (const most of [15, 5]) {
    const n = q.length, out: number[] = []
    if (n < 6 || n > 900) return p
    for (let k = 0; k < n; k += 2) { const j = (k + 2) % n, dx = q[j]! - q[k]!, dy = q[j + 1]! - q[k + 1]!, l = Math.hypot(dx, dy); if (l < 0.01) continue; const t = Math.min(0.27, most / l); out.push(q[k]! + dx * t, q[k + 1]! + dy * t, q[j]! - dx * t, q[j + 1]! - dy * t) }
    q = out
  }
  return new Float32Array(q)
}

const OPEN = 300 // the brush only reaches what no body covers

/** What stands on the ground: every place where it comes down gets a dark edge and throws its shadow away from the light. */
export function shadows(z: Glaze, comp: Composition, s: Standing, lying: readonly Path[], dark: Lab, key: readonly number[]) {
  if (!s.ground) return
  const C = 8, way = key[0]! < 0 ? 1 : -1, low = new Float32Array(125).fill(-1e3), top = new Float32Array(125).fill(1e3)
  for (const f of comp.fills) if (f.mat !== M.shadow && f.mat !== M.foliage) for (const p of f.paths) sweep(p, C, low, top)
  for (const p of lying) sweep(p, C, low, top)
  for (let i = 0; i < 125; i++) {
    if (low[i]! < s.ground + 2 || low[i]! > 797) continue
    // the lowest place far and wide, and how far to both sides the thing still is close to the ground
    let least = true; for (let k = Math.max(0, i - 6); k <= Math.min(124, i + 6) && least; k++) if (low[k]! > low[i]! || (low[k] === low[i] && k < i)) least = false
    if (!least) continue
    const y = low[i]!; let a = i, b = i, give = 9
    while (a > 0 && low[a - 1]! > y - give) { a--; give = Math.min(17, give + 0.3) }
    while (b < 124 && low[b + 1]! > y - give) { b++; give = Math.min(17, give + 0.3) }
    const x0 = a * C, x1 = (b + 1) * C, w = (x1 - x0) / 2, x = (x0 + x1) / 2, tall = clamp(y - Math.min(...top.subarray(a, b + 1)), 6, 420), far = 0.42 * tall, flat = lerp(0.10, 0.22, clamp((y - 370) / 430)), high = (v: number) => Math.min(v, 0.32 * tall + 3)
    z.dab(x + way * far * 0.55, y + 1, w + far * 0.75, high((w + far) * flat + 3), 0, dark, 0.34, 1, OPEN)
    z.dab(x + way * far * 0.28, y + 1, w + far * 0.40, high((w + far * 0.4) * flat + 2.5), 0, dark, 0.46, 0.9, OPEN)
    z.dab(x + way * 3, y - 1, w * 1.06 + 5, high(w * flat * 0.7 + 3.5), 0, dark, 0.80, 0.8, OPEN)
  }
}
/** The lowest and the highest point of an outline in every column. */
function sweep(p: Path, C: number, low: Float32Array, top: Float32Array) {
  for (let k = 0, n = p.length; k < n; k += 2) {
    const j = (k + 2) % n, x0 = p[k]!, y0 = p[k + 1]!, x1 = p[j]!, y1 = p[j + 1]!, m = Math.max(1, Math.ceil(Math.abs(x1 - x0) / C))
    for (let q = 0; q < m; q++) { const t = q / m, c = Math.floor(lerp(x0, x1, t) / C), y = lerp(y0, y1, t); if (c < 0 || c > 124) continue; low[c] = Math.max(low[c]!, y); top[c] = Math.min(top[c]!, y) }
  }
}

/** An eye or a nose: deep, wet, with a point of light. */
export function bead(z: Glaze, cx: number, cy: number, rx: number, ry: number, c: Lab, dark: Lab, pale: Lab) {
  // what is large and black is a nose: dull leather, lit broadly from above
  if (Math.max(rx, ry) >= 15) { z.dab(cx + rx * 0.1, cy + ry * 0.14, rx * 1.25, ry * 1.25, 0, dark, 0.40, 1); z.dab(cx, cy, rx, ry * 0.94, 0, c, 0.94, 0.38); z.dab(cx - rx * 0.10, cy - ry * 0.40, rx * 0.66, ry * 0.30, -0.12, blend(c, pale, 0.55), 0.62, 1); z.dab(cx - rx * 0.22, cy - ry * 0.50, rx * 0.30, ry * 0.11, -0.15, blend(c, pale, 0.85), 0.50, 0.9); for (const e of [-1, 1]) z.dab(cx + e * rx * 0.42, cy + ry * 0.22, rx * 0.20, ry * 0.14, e * 0.5, blend(c, dark, 0.8), 0.9, 0.6); return }
  z.dab(cx + rx * 0.12, cy + ry * 0.16, rx * 1.35, ry * 1.35, 0, dark, 0.45, 1); z.dab(cx, cy, rx, ry, 0, c, 0.95, 0.30)
  z.dab(cx + rx * 0.22, cy + ry * 0.42, rx * 0.52, ry * 0.26, 0.2, blend(c, pale, 0.45), 0.42, 1); z.dab(cx - rx * 0.32, cy - ry * 0.36, rx * 0.20, ry * 0.17, -0.4, blend(pale, [0.92, 0, 0.01], 0.6), 0.92, 0.5)
}

/**
 * The visitor's own lines on such a body are cut into it: a dark groove with one lit edge. Small marks and what was
 * scribbled black are eyes and noses: deep, wet, with a point of light.
 */
export function cuts(z: Glaze, scene: Scene, comp: Composition, s: Standing, made: ReadonlySet<number>, dark: Lab, pale: Lab) {
  const bodies = comp.fills.filter((f) => f.mat !== M.shadow && f.mat !== M.foliage).map((f) => ({ ps: f.paths, b: boxOf(f.paths) }))
  if (bodies.length) for (const h of s.heaps) if (![...h.of].some((i) => made.has(i))) {
    const on = (x: number, y: number) => bodies.some((q) => x > q.b.x && x < q.b.x + q.b.w && y > q.b.y && y < foot(q.b) && q.ps.some((p) => inside(p, x, y))), deep = (x: number, y: number, r = 6) => on(x - r, y) && on(x + r, y) && on(x, y - r) && on(x, y + r)
    for (const i of h.of) for (const k of scene.objects[i]!.strokes) {
      const t = scene.strokes[k]!, b = t.box, p = h.down ? moved(t.pts, 0, h.down) : t.pts, n = p.length >> 1, big = Math.max(b.w, b.h), cx = b.x + b.w / 2, cy = b.y + b.h / 2 + h.down, c = t.neutral ? dark : blend(dark, lab(t.color), 0.7), L = reach(t)
      if (!t.thin) continue
      if (big < 30 || (big < 130 && L > 3.2 * (b.w + b.h))) {
        // a dot that became a ball is that ball, not a hole in it
        if (big < 30 && bodies.some((q) => Math.max(q.b.w, q.b.h) < 66 && Math.hypot(q.b.x + q.b.w / 2 - cx, q.b.y + q.b.h / 2 - cy) < 6)) continue
        if (!deep(cx, cy, 3) || (big < 30 && [[-1, 0], [1, 0], [0, -1], [0, 1]].filter(([x, y]) => on(cx + x! * (big / 2 + 15), cy + y! * (big / 2 + 15))).length < 3)) continue
        const rx = Math.max(4.6, b.w * 0.5), ry = Math.max(4.6, b.h * 0.5)
        bead(z, cx, cy, rx, ry, c, dark, pale)
        continue
      }
      let run: number[] = [], slim = 0, seen = 0
      const all: number[][] = [], end = () => { if (run.length >= 8) all.push(run); run = [] }
      for (let q = 1, far = 0; q < n; q++) {
        const x0 = p[q * 2 - 2]!, y0 = p[q * 2 - 1]!, dx = p[q * 2]! - x0, dy = p[q * 2 + 1]! - y0, l = Math.hypot(dx, dy)
        for (; far < l; far += 5) {
          const x = x0 + (dx * far) / l, y = y0 + (dy * far) / l
          if (!deep(x, y)) { end(); continue }
          // the stuff may have been laid along this very line: then there is nothing to cut
          run.push(x, y); seen++; if ([1, -1].every((e) => [11, 24, 38].some((d) => !on(x - (dy / l) * d * e, y + (dx / l) * d * e)))) slim++
        }
        far -= l
      }
      end()
      if (slim > 0.3 * seen) continue
      const w = clamp(t.size * 0.34, 1.3, 2.6)
      for (const r of all) { z.line(r.map((v, j) => v + (j & 1 ? w : w * 0.8)), w * 0.9, [0.3, 1, 1, 0.3], pale, 0.50, [0, 1, 1, 0], 0.8); z.line(r, w, [0.25, 1, 0.85, 1, 0.25], c, 0.80, [0.4, 1, 1, 0.4], 0.45) }
    }
  }
}

/** The side shoots of a twig, behind its blossoms and leaves. */
export function shoots(z: Glaze, comp: Composition, s: Standing, dark: Lab, pale: Lab) {
  for (const l of comp.lines) if (l.role === 'contour' && s.twigs.has(l.object ?? -1) && l.pts.length > 5) {
    const c = blend(lab(l.color), pale, 0.10), w = l.width * 0.42
    z.line(l.pts, w, [1.1, 0.8, 0.45], blend(c, dark, 0.35), 0.94, [1, 1], 0.35, OPEN); z.line(Float32Array.from(l.pts, (v, i) => v - (i & 1 ? w * 0.4 : w * 0.3)), w * 0.34, [1, 0.8, 0.5], blend(c, pale, 0.45), 0.60, [0.6, 1, 0.5], 0.7, OPEN)
  }
}

/** A single flower with five petals, turned a little away from us; `r` how far its petals reach. */
export function bloom(z: Glaze, x: number, y: number, r: number, c: Lab, dark: Lab, gold: Lab, seed: number) {
  const u = (q: number) => unit(seed, q), turn = u(1) * 6.3, tilt = lerp(0.62, 0.96, u(2)), way = u(3) * 3.1, cs = Math.cos(way), sn = Math.sin(way)
  const at = (a: number, d: number): [number, number] => { const p = Math.cos(a) * d, q = Math.sin(a) * d * tilt; return [x + p * cs - q * sn, y + p * sn + q * cs] }, order = [0, 1, 2, 3, 4].sort((a, b) => u(10 + a) - u(10 + b))
  for (const k of order) {
    const a = turn + (k / 5) * Math.PI * 2 + (u(20 + k) - 0.5) * 0.22, d = r * lerp(0.90, 1.06, u(30 + k)), [mx, my] = at(a, d * 0.56), [tx, ty] = at(a, d * 0.74), [hx, hy] = at(a, d * 0.16), rot = Math.atan2(ty - hy, tx - hx), lit = clamp(0.55 - 0.45 * (Math.cos(rot) * 0.6 + Math.sin(rot) * 0.8)), wide = Math.hypot(tx - hx, ty - hy) / (d * 0.58)
    z.dab(mx + r * 0.05, my + r * 0.08, d * 0.50 * wide, d * 0.40, rot, blend(c, dark, 0.62), 0.55, 0.7)
    z.dab(mx, my, d * 0.47 * wide, d * 0.36, rot, blend(c, dark, lerp(0.34, 0.08, lit)), 0.95, 0.32)
    z.dab(tx - r * 0.03, ty - r * 0.04, d * 0.23 * wide, d * 0.24, rot, blend(c, [0.95, 0, 0.02], 0.25 + 0.6 * lit), 0.42 + 0.4 * lit, 0.8)
    if (r > 7) for (const e of [-1, 0, 1]) { const [px, py] = at(a + e * 0.16, d * lerp(0.56, 0.70, e ? 0 : 1)); z.line([hx, hy, (hx + px) / 2, (hy + py) / 2, px, py], Math.max(0.35, r * 0.018), [1, 0.8, 0.3], blend(c, dark, 0.5), 0.34, [1, 0.8, 0], 0.7, -1, 3) }
  }
  z.dab(x, y, r * 0.21, r * 0.21 * lerp(tilt, 1, 0.4), way, blend(gold, dark, 0.42), 0.85, 0.7)
  if (r > 5) for (let k = 0; k < 9; k++) { const [px, py] = at(k * 0.7 + u(40), r * lerp(0.14, 0.30, u(41 + k))); z.line([x, y, px, py], Math.max(0.3, r * 0.013), [1, 0.7], blend(c, gold, 0.4), 0.6, [0.4, 1], 0.6, -1, 3); z.dab(px, py, Math.max(0.55, r * 0.045), Math.max(0.5, r * 0.036), k, gold, 0.92, 0.35) }
}

/** Blades that come out of the ground: the soil is dark where they do, and short ones stand among the long. */
export function roots(z: Glaze, blades: Path[], dark: Lab, green: Lab, pale: Lab) {
  const feet = blades.map((p) => { let y = -1e9, x = 0, n = 0; for (let k = 0; k < p.length; k += 2) y = Math.max(y, p[k + 1]!); for (let k = 0; k < p.length; k += 2) if (p[k + 1]! > y - 5) { x += p[k]!; n++ } const b = boxOf([p]); return { x: x / n, y, h: b.h } }).filter((q) => q.h > 14)
  for (const { x, y, h } of feet) { z.dab(x + h * 0.10, y + 0.5, h * 0.30 + 5, h * 0.045 + 2.2, 0, dark, 0.62, 0.9); const seed = seedOf({ x, y, w: 0, h: 0 }), u = (...k: number[]) => unit(seed, ...k); for (let k = 0; k < 7; k++) { const a = -Math.PI / 2 + (u(k, 1) - 0.5) * 1.7, l = h * lerp(0.10, 0.34, u(k, 2)), bx = x + (u(k, 3) - 0.5) * h * 0.34, by = y + u(k, 4) * 3, lit = u(k, 5); z.line([bx, by, bx + Math.cos(a) * l * 0.4, by + Math.sin(a) * l * 0.6, bx + Math.cos(a) * l * 1.05, by + Math.sin(a) * l * 0.9], clamp(h * 0.011, 0.6, 1.8), [1, 0.9, 0.1], blend(blend(dark, green, 0.5 + 0.5 * lit), pale, 0.25 * lit), 0.9, [0.8, 1, 0.9], 0.5, -1, 3) } }
}

/** A dot on the ground is a flower that opened just there: its blades and its stem come up from below. */
export function sprout(z: Glaze, x: number, y: number, size: number, c: Lab, [dark, green, pale, gold]: [Lab, Lab, Lab, Lab]) {
  const seed = seedOf({ x, y, w: 0, h: 0 }), u = (...k: number[]) => unit(seed, ...k), H = size * lerp(3.0, 3.6, u(1)), bend = (u(2) - 0.5) * size, fx = x + bend, fy = Math.min(796, y + H)
  z.dab(fx + size * 0.8, fy + 1, size * 2.6, size * 0.42, 0, dark, 0.55, 1, OPEN)
  for (let k = 0; k < 13; k++) { const a = -Math.PI / 2 + ((k + 0.5) / 13 - 0.5) * 2.1 + (u(k, 3) - 0.5) * 0.25, l = H * lerp(0.42, 0.95, u(k, 4)) * (1 - 0.25 * Math.abs(k - 6) / 6), bx = fx + (u(k, 5) - 0.5) * size * 0.7, tip = Math.sign(Math.cos(a)) * l * 0.16, lit = u(k, 6); z.line([bx, fy, bx + Math.cos(a) * l * 0.45, fy + Math.sin(a) * l * 0.62, bx + Math.cos(a) * l * 0.95 + tip, fy + Math.sin(a) * l * (0.96 - 0.1 * Math.abs(Math.cos(a)))], size * 0.085, [0.8, 1, 0.1], blend(blend(dark, green, 0.55 + 0.45 * lit), pale, 0.30 * lit), 0.92, [0.7, 1, 0.95], 0.45, -1, 3) }
  z.line([fx, fy, lerp(fx, x, 0.35) + bend * 0.2, lerp(fy, y, 0.5), x, y], size * 0.065, [1.2, 0.9, 0.8], blend(green, pale, 0.22), 0.95, [0.8, 1], 0.4, -1, 3)
  bloom(z, x, y, size, c, dark, gold, seed)
}

/** Birds along a line, one after the other as it is drawn; a dot is a single one, nearer to us. */
export function skein(z: Glaze, pts: ArrayLike<number>, seed: number, dark: Lab, air: Lab, /** half the span of a single one */ span = 17) {
  const n = pts.length >> 1, at: [number, number, number][] = []
  let s = 0, next = 0
  for (let i = 1; i < n; i++) {
    const x0 = pts[i * 2 - 2]!, y0 = pts[i * 2 - 1]!, dx = pts[i * 2]! - x0, dy = pts[i * 2 + 1]! - y0, l = Math.hypot(dx, dy)
    while (next <= s + l && l > 0) { const t = (next - s) / l; at.push([x0 + dx * t, y0 + dy * t, dx < 0 ? -1 : 1]); next += 19 + 7 * unit(seed, at.length, 1) }
    s += l
  }
  const lone = s < 12
  if (lone && span > 24) return kite(z, pts[0]!, pts[1]!, span, seed, dark, air)
  if (lone) { at.length = 0; at.push([pts[0]!, pts[1]!, 1]) }
  for (const [k, [x, y, way]] of at.slice(0, 160).entries()) {
    const u = (q: number) => unit(seed, k, q + 2), r = lone ? 17 : lerp(6.2, 9.4, u(1)), beat = lone ? 0.5 : u(2), tilt = way * (0.10 + 0.25 * (u(3) - 0.5)), up = lerp(0.62, -0.10, beat), c = blend(dark, air, lone ? 0.10 : lerp(0.10, 0.34, u(4)))
    for (const e of [-1, 1]) {
      // the wing goes up to its joint and from there out and down
      const R = r * (e === way ? 0.86 : 1), jx = x + e * R * 0.42, jy = y - R * (0.30 + 0.35 * up) + e * tilt * R * 0.42, tx = x + e * R * 1.02, ty = y - R * (0.10 + 0.55 * up) + e * tilt * R
      z.line([x, y, jx, jy, tx, ty], Math.max(0.55, r * 0.115), [0.9, 1, 0.12], c, 0.86, [1, 1, 0.8], 0.45, -1, 2)
    }
    z.dab(x + way * r * 0.06, y + r * 0.04, r * 0.34, r * 0.115, tilt, c, 0.92, 0.4)
  }
}
/** The kite of his earliest memory, soaring: the fingers of its wings are spread, its tail is forked. He watched how it steers with it. */
function kite(z: Glaze, x: number, y: number, r: number, seed: number, dark: Lab, air: Lab) {
  const u = (...k: number[]) => unit(seed, 400, ...k), a = lerp(-0.42, 0.42, u(1)), cs = Math.cos(a), sn = Math.sin(a), at = (p: number, q: number): [number, number] => [x + (p * cs - q * sn) * r, y + (p * sn + q * cs) * r]
  const c = blend(dark, [0.30, 0.030, 0.045], 0.45), rust: Lab = [0.42, 0.062, 0.070], pale = blend([0.58, 0.022, 0.058], air, 0.25)
  // the tail opens like a fan with a notch in it
  for (let k = 0; k < 6; k++) { const f = k / 2.5 - 1; z.line([...at(0.01 * f, 0.10), ...at(0.075 * f, 0.30), ...at(0.155 * f, 0.42 + 0.12 * Math.abs(f))], r * 0.030, [0.7, 1, 0.8], blend(rust, c, 0.25 + 0.3 * u(k, 2)), 0.92, [1, 1, 0.9], 0.5, -1, 2) }
  for (const e of [-1, 1]) {
    // from the shoulder up to the wrist, and out
    const lift = 0.05 * e * (u(3) - 0.5), edge = (t: number): [number, number] => (t < 0.45 ? [e * lerp(0.05, 0.40, t / 0.45), lerp(-0.05, -0.20, t / 0.45) + lift] : [e * lerp(0.40, 0.80, (t - 0.45) / 0.55), lerp(-0.20, -0.13, (t - 0.45) / 0.55) + lift])
    for (let k = 0; k < 15; k++) { const t = lerp(0, 0.88, k / 14), [p, q] = edge(t), deep = lerp(0.25, 0.20, t); z.line([...at(p, q), ...at(p + e * 0.012, q + deep * 0.55), ...at(p + e * 0.035, q + deep * lerp(0.92, 1.05, u(e, k, 4)))], r * 0.046, [1, 1.1, 0.8], blend(c, pale, 0.06 + 0.22 * u(e, k, 5)), 0.94, [1, 1, 0.9], 0.5, -1, 2) }
    for (let k = 0; k < 6; k++) { const f = k / 5, [p, q] = edge(lerp(0.92, 0.66, f)), w = lerp(-0.02, 1.02, f), l = lerp(0.30, 0.25, f); z.line([...at(p, q), ...at(p + e * Math.cos(w) * l * 0.55, q + Math.sin(w) * l * 0.55), ...at(p + e * Math.cos(w * 0.86) * l, q + Math.sin(w * 0.86) * l)], r * 0.022, [1, 1, 0.25], blend(dark, c, 0.3 * u(e, k, 6)), 0.94, [1, 1, 0.9], 0.45, -1, 2) }
    z.line([...at(...edge(0)), ...at(...edge(0.45)), ...at(...edge(1))], r * 0.036, [1.1, 1, 0.6], c, 0.95, [1, 1, 1], 0.5, -1, 2)
    // light through the long feathers, as every kite has it
    z.dab(...at(e * 0.62, -0.02), r * 0.11, r * 0.055, a + e * 0.3, pale, 0.40, 1)
  }
  z.line([...at(0, -0.20), ...at(0, 0), ...at(0, 0.18)], r * 0.066, [0.6, 1.1, 0.5], c, 0.96, [1, 1, 1], 0.5, -1, 2); z.dab(...at(0, -0.22), r * 0.052, r * 0.060, a, blend(pale, c, 0.35), 0.92, 0.5)
  z.line([...at(-0.02, -0.18), ...at(-0.03, 0.02)], r * 0.022, [0.5, 1, 0.3], rust, 0.45, [0.3, 1, 0.2], 1, -1, 2)
}
export const seedOf = (b: Box) => hash(b.x / 9, b.y / 9)
