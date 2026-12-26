/**
 * The figure he would have seen in a stick man. Place, height, gesture and the drawn dress stay; the rest is his canon:
 * weight on one leg, the hips tilted one way and the shoulders the other, the head turned aside. Measures are in `u`,
 * a head's height (research section 9.2). Muscles are pressed in as swellings; cloth always covers the hips.
 */
import type { Composition, Line, Path, RGB, Scene, SceneObject } from '../../types.ts'
import { box, curve, ellipse } from '../../shapes.ts'
import { chroma, mix, rng, shade } from '../../color.ts'
import { type Clay, type P, type Shaped, Material, Place, add, grinOf, setOf, clamp, far, holds, joint, lerp, limb, mid, ramp, sub, unit, wound } from './clay.ts'
import { ahead, head } from './head.ts'
import { type Worn, type Warp, clothOf, extra, falls, halo, hat, moved, readWorn, tool, wing } from './worn.ts'

export interface Pose {
  top: number
  foot: number
  head: P
  /** crown to chin, if the builders said so */
  long: number
  neck: P
  hip: P
  arms: [P, P][]
  legs: [P, P][]
  dress: { half: number; bottom: number } | null
  tint: RGB | null
  smile: number
  /** smaller than the others beside it */
  child: boolean
  seed: number
  /** what was drawn on somebody besides head, body, arms and legs; null if nothing was */
  worn: Worn | null
}

const pairs = (v: number[] | undefined): [P, P][] => { const o: [P, P][] = []; for (let i = 0; v && i + 3 < v.length; i += 4) o.push([[v[i]!, v[i + 1]!], [v[i + 2]!, v[i + 3]!]]); return o }

/** smaller than the others beside it */
export const isChild = (scene: Scene, o: SceneObject) => o.box.h < Math.max(...scene.objects.filter((q) => q.kind === 'figure').map((q) => q.box.h)) * 0.72

export function readPose(scene: Scene, o: SceneObject): Pose {
  // somebody whom the recogniser knew by the head alone has bones all the same
  const worn = readWorn(scene, o), B = o.parts.body ? null : worn?.bones
  const st = o.strokes.map((k) => scene.strokes[k]!), b = o.box, of = (...r: string[]) => st.filter((s) => r.includes(s.role ?? ''))
  const set = setOf(o), hs = of('head')[0], [hx, hy, hr] = (set ? [set.x, set.y, set.h] : o.parts.head ?? (hs ? [hs.box.x + hs.box.w / 2, hs.box.y + hs.box.h / 2, (hs.box.w + hs.box.h) / 4] : [b.x + b.w / 2, b.y + b.h * 0.12, b.h * 0.12])) as [number, number, number]
  const legs = pairs(o.parts.legs ?? B?.legs.flat()).sort((p, q) => p[1][0] - q[1][0]), arms = pairs(o.parts.arms ?? B?.arms.flat()), low = legs.length ? Math.max(...legs.map((l) => l[1][1])) : b.y + b.h, foot = Math.max(low, b.y + b.h * 0.92), top = hy - hr
  const [nx, ny, px, py] = (o.parts.body ?? (B ? [B.nx, B.ny, B.px, B.py] : [hx, hy + hr, hx, lerp(hy + hr, foot, 0.5)])) as [number, number, number, number]
  const ds = of('dress', 'skirt')[0] ?? of('body').find((s) => s.closed), sk = o.parts.skirt, loose = B?.dress ?? (B?.wings.length ? B.trunk : null), db = loose ? box(loose) : ds ? ds.box : sk && sk.length >= 6 ? box(sk) : null
  const m = of('mouth')[0]?.pts, n = m ? m.length / 2 : 0
  // drawn with one crayon the skin keeps its own colour, but the cloth takes that one
  const line = !o.tint && st.length && chroma(st[0]!.color) > 0.06 && st.every((s) => String(s.color) === String(st[0]!.color)) ? st[0]!.color : null
  let smile = set ? grinOf(...set.mouth) : 0.25
  if (!set && m && n > 4) { const w = Math.abs(m[n * 2 - 2]! - m[0]!) || 1, i = Math.floor(n / 2); smile = clamp(((m[i * 2 + 1]! - (m[1]! + m[n * 2 - 1]!) / 2) / w) * 2.6, -1, 1) }
  return { top, foot, head: [hx, hy], long: set ? set.h * 2 : 0, neck: [nx, ny], hip: [px, py], arms, legs, tint: worn ? clothOf(o.tint, st, [...worn.hair, ...worn.hat, ...worn.wings, ...worn.loose, ...worn.held.flatMap((h) => h.strokes), ...(worn.halo ? [worn.halo] : [])]) ?? line : o.tint ?? line, dress: db || worn?.wings.length ? { half: db ? db.w / 2 : 0, bottom: db ? db.y + db.h : foot } : null, smile, child: isChild(scene, o), seed: scene.strokes[o.strokes[0] ?? 0]?.mark ?? 0, worn }
}

/** An open or a resting hand. x runs from the wrist to the finger tips, y toward the thumb; 1 is the length of the hand. */
export function hand(c: Clay, wrist: P, way: P, size: number, thumb: 1 | -1, open: boolean): Path[] {
  const a = Math.atan2(way[1], way[0]), F = new Place(wrist, size, thumb > 0 ? a : a + Math.PI, thumb), out: Path[] = [F.path([-0.06, -0.125, 0.12, -0.165, 0.34, -0.215, 0.49, -0.20, 0.55, -0.05, 0.55, 0.10, 0.48, 0.19, 0.30, 0.20, 0.10, 0.155, -0.06, 0.125])]
  const fingers: [number, number, number, number, number][] = open ? [[0.47, 0.145, 0.40, 0.17, 0.05], [0.51, 0.045, 0.45, 0.03, 0.02], [0.49, -0.055, 0.42, -0.10, -0.03], [0.43, -0.150, 0.33, -0.27, -0.08]] : [[0.46, 0.135, 0.40, 0.05, -0.24], [0.50, 0.045, 0.44, -0.02, -0.32], [0.48, -0.050, 0.41, -0.10, -0.38], [0.42, -0.140, 0.32, -0.18, -0.42]]
  const lines: Path[] = []
  fingers.forEach(([x, y, l, turn, curl], i) => {
    const j: P[] = [F.at(x - 0.10, y)]
    let q = turn, px = x - 0.02, py = y
    for (const part of [0.46, 0.31, 0.23]) { px += Math.cos(q) * l * part; py += Math.sin(q) * l * part; j.push(F.at(px, py)); q += curl }
    const w = 1 - 0.14 * (i === 3 ? 1 : 0), f = limb(j, [[0, 0.062 * w, 0.062 * w], [1, 0.056 * w, 0.056 * w], [1.5, 0.049 * w, 0.049 * w], [2, 0.050 * w, 0.050 * w], [2.65, 0.041 * w, 0.041 * w], [2.92, 0.026, 0.026], [3, 0.008, 0.008]], size, 6)
    out.push(f.path)
    c.dome(f.at(0.62, 0), 0.075 * size, 0.055 * size, 0.030 * size, Math.atan2(f.way(0.6)[1], f.way(0.6)[0]))
    c.dome(f.at(1.0, 0), 0.05 * size, 0.045 * size, 0.018 * size)
    if (i) lines.push(Float32Array.from([...F.at(x - 0.06, y + 0.050), ...f.at(0.6, thumb > 0 ? 1 : -1), ...f.at(1.4, thumb > 0 ? 1 : -1), ...f.at(2.2, thumb > 0 ? 1 : -1)]))
  })
  const t = limb(open ? [F.at(0.08, 0.10), F.at(0.24, 0.27), F.at(0.38, 0.40), F.at(0.47, 0.52)] : [F.at(0.08, 0.10), F.at(0.26, 0.235), F.at(0.44, 0.27), F.at(0.58, 0.255)], [[0, 0.09, 0.09], [1, 0.075, 0.075], [1.7, 0.055, 0.055], [2.2, 0.058, 0.058], [2.75, 0.042, 0.042], [3, 0.010, 0.010]], size, 6)
  out.push(t.path)
  c.dome(F.at(0.24, 0.17), 0.17 * size, 0.09 * size, 0.045 * size, Math.atan2(t.way(0.4)[1], t.way(0.4)[0]))
  if (size > 34) { for (const l of lines) c.draw(curve(l, false, 4), 0.55, { alpha: 0.85 }); c.draw(curve([...F.at(0.20, 0.13), ...F.at(0.34, 0.20), ...F.at(0.46, 0.205)], false, 5), 0.5, { alpha: 0.7 }) }
  for (const f of out.slice(1)) c.edge(f, 0.8, out.filter((q) => q !== f))
  c.edge(out[0]!, 0.8, out.slice(1))
  return out
}

/** A foot turned out, seen from the front and a little from inside. */
function footOf(c: Clay, ankle: P, u: number, s: 1 | -1, turn: number, long: number): Path[] {
  const F = new Place(ankle, u, turn * s, s), k = long, p = F.path([-0.135, -0.16, 0.125, -0.16, 0.17, 0.04, 0.32 * k, 0.15, 0.47 * k, 0.205, 0.60 * k, 0.245, 0.645 * k, 0.295, 0.60 * k, 0.335, 0.36 * k, 0.345, 0.12, 0.315, -0.08, 0.345, -0.195, 0.29, -0.185, 0.10])
  const toes = [[0.605, 0.292, 0.060], [0.575, 0.243, 0.044], [0.525, 0.214, 0.041], [0.470, 0.192, 0.038]].map(([x, y, r]) => { const [cx, cy] = F.at(x! * k, y!); return ellipse(cx, cy, r! * u * 1.25, r! * u, 0.35 * s, 14) })
  c.dome(F.at(0.24, 0.12), 0.24 * u, 0.11 * u, 0.055 * u, 0.55 * s)
  c.dome(F.at(-0.02, -0.03), 0.10 * u, 0.09 * u, 0.045 * u)
  for (const t of toes) { const b = box(t); c.dome([b.x + b.w / 2, b.y + b.h / 2], b.w * 0.55, b.h * 0.55, 0.030 * u) }
  c.crease(F.path([-0.06, 0.20, 0.12, 0.22, 0.28, 0.27], false), 0.10 * u, 0.02 * u)
  if (u > 34) for (const [x, y] of [[0.545, 0.265], [0.50, 0.232], [0.445, 0.208]]) c.draw(F.path([x! * k - 0.06, y! - 0.035, x! * k + 0.02, y! + 0.01, x! * k + 0.05, y! + 0.045], false), 0.5, { alpha: 0.8 })
  c.edge(p, 0.95, toes)
  for (const t of toes) c.edge(t, 0.6, [p, ...toes.filter((q) => q !== t)])
  return [p, ...toes]
}

const flip = (l: number[], s: number) => (s > 0 ? l : l.map((v, i) => (i % 2 ? v : -v)))

/** How somebody stands, and where the arms go: what the drawing says, set right by his canon. */
function stance(p: Pose) {
  const { worn } = p, H = p.foot - p.top, u = H / (p.child ? 6.0 : 7.1), woman = !!p.dress, soft = woman || p.child, M = p.child ? 0.86 : woman ? 0.90 : 1.06
  const lean = clamp((p.hip[0] - p.neck[0]) / Math.max(20, p.hip[1] - p.neck[1]), -0.35, 0.35)
  // the leg nearer to the middle carries the weight
  const feet: [P, P] = p.legs.length >= 2 ? [p.legs[0]![1], p.legs[p.legs.length - 1]![1]] : [[p.hip[0] - 0.55 * u, p.foot], [p.hip[0] + 0.6 * u, p.foot]], dl = p.hip[0] - feet[0][0], dr = feet[1][0] - p.hip[0], S: 1 | -1 = Math.abs(dl - dr) < 0.3 * u ? (p.seed % 2 ? 1 : -1) : dl < dr ? -1 : 1
  const twist = soft ? 0.7 : 1, pit: P = [lerp(p.neck[0], p.head[0], 0.4), p.top + 1.50 * u], hips: P = [pit[0] + Math.tan(lean) * 2.0 * u + S * 0.13 * u * twist, pit[1] + 2.05 * u]
  const C = new Place(pit, u, -lean * 0.6 + S * 0.085 * twist), Q = new Place(hips, u, -lean * 0.6 - S * 0.13 * twist), w = (woman ? 0.86 : p.child ? 0.80 : 1) * 1

  // --- where everything goes
  const side = (s: 1 | -1) => {
    // the hand drawn on this side; one drawn arm leaves the other to me: hanging, or on the hip
    const mine = p.arms.filter((a) => (a[1][0] - pit[0]) * s >= 0).sort((a, b) => (b[1][0] - a[1][0]) * s)[0], hold = mine && worn?.held.find((h) => far([worn.bones.arms[h.arm]![2]!, worn.bones.arms[h.arm]![3]!], mine[1]) < 2), J0 = C.at(s * 0.83 * w, 0.27)
    const to: P = mine ? mine[1] : [J0[0] + s * 0.35 * u, J0[1] + 2.35 * u], from: P = mine ? mine[0] : J0, d = unit(sub(to, from)), raised = to[1] < J0[1] - 0.15 * u, J = raised ? C.at(s * 0.80 * w, 0.17) : J0
    const near = add(to, d, -0.32 * u), gap = far(J, near), dir = gap < 0.9 * u ? d : unit(add(unit(sub(near, J)), d, 0.35)), k = p.child ? 0.92 : 1, W = add(J, dir, (raised ? clamp(gap, 1.75 * u, 2.30 * u) : clamp(gap * 1.15, 2.20 * u, 2.37 * u)) * k)
    const e1 = joint(J, W, 1.28 * u * k, 1.14 * u * k, 1), e2 = joint(J, W, 1.28 * u * k, 1.14 * u * k, -1), E = e1[0] * s + e1[1] * 0.55 > e2[0] * s + e2[1] * 0.55 ? e1 : e2
    const o = (a: number, b: number): [number, number] => (s > 0 ? [a * M, b * M] : [b * M, a * M])
    // for an arm hanging down the outer side of the board is its left; the profiles name outer and inner
    const upper = limb([J, E], ([[0, 0.24, 0.20], [0.22, 0.29, 0.235], [0.48, 0.225, 0.245], [0.75, 0.205, 0.205], [1, 0.175, 0.175]] as [number, number, number][]).map(([t, a, b]) => [t, ...o(a, b)] as [number, number, number]), u, 14), fore = limb([E, W], ([[0, 0.180, 0.175], [0.22, 0.222, 0.200], [0.50, 0.180, 0.165], [0.82, 0.118, 0.112], [1, 0.108, 0.104]] as [number, number, number][]).map(([t, a, b]) => [t, ...o(a, b)] as [number, number, number]), u, 14)
    return { s, J, E, W, upper, fore, raised, hold, drawn: mine?.[1], ball: ellipse(...add(J, [s * 0.05 * u, 0.02 * u]), 0.285 * u * M, 0.30 * u * M, 0, 26), elbow: ellipse(E[0], E[1], 0.182 * u * M, 0.182 * u * M, 0, 20) }
  }
  const arms = [side(-1), side(1)]
  return { u, woman, soft, M, feet, S, pit, hips, C, Q, w, arms }
}
/** where a hand closes round something, in lengths of the hand */
const GRIP = 0.52, handOf = (u: number, soft: boolean) => 0.80 * u * (soft ? 0.92 : 1)

/** What crosses a thing in somebody's hand belongs to it, even where the recogniser left it lying about: the guard of a sword. */
export function gathered(scene: Scene): Scene {
  const taken = new Map<number, number>()
  scene.objects.forEach((o, i) => {
    if (o.kind !== 'figure' || o.box.h < 60) return
    const own = o.strokes.map((k) => scene.strokes[k]!).filter((s) => !LIMBS.has(s.role) && s.thin && !s.closed && s.pts.length > 5), long = own.map((s) => Math.hypot(s.box.w, s.box.h))
    if (own.length) scene.objects.forEach((q, j) => {
      const s = q.kind === 'line' && q.strokes.length === 1 ? scene.strokes[q.strokes[0]!]! : null
      if (!s || s.closed || !s.thin || s.tool === 'eraser' || taken.has(j)) return
      const l = Math.hypot(s.box.w, s.box.h), m = s.pts.length >> 2 << 1, x = s.pts[m]!, y = s.pts[m + 1]!
      if (own.some((h, n) => { if (l > long[n]! * 0.55 || long[n]! < o.box.h * 0.25) return false; for (let k = 0; k < h.pts.length; k += 2) if (Math.hypot(h.pts[k]! - x, h.pts[k + 1]! - y) < Math.max(7, l * 0.28)) return true; return false })) taken.set(j, i)
    })
  })
  if (!taken.size) return scene
  return { ...scene, objects: scene.objects.map((o, i) => (taken.has(i) ? { ...o, strokes: [] } : [...taken.values()].includes(i) ? { ...o, strokes: [...o.strokes, ...[...taken].filter(([, f]) => f === i).map(([j]) => scene.objects[j]!.strokes[0]!)] } : o)) }
}
const LIMBS = new Set(['head', 'body', 'arm', 'leg', 'dress', 'skirt', 'eye', 'mouth', 'nose', 'hair', 'wing', 'halo'])

const tip = (p: Path, end: boolean): P => (end ? [p[p.length - 2]!, p[p.length - 1]!] : [p[0]!, p[1]!])
/** One end of a line comes along, the other one stays, and what is between them follows. */
function pulled(p: Path, by: P, end: boolean): Path {
  const m = p.length / 2, run = [0]
  for (let i = 1; i < m; i++) run.push(run[i - 1]! + Math.hypot(p[i * 2]! - p[i * 2 - 2]!, p[i * 2 + 1]! - p[i * 2 - 1]!))
  return p.map((v, i) => { const t = run[i >> 1]! / (run[m - 1]! || 1); return v + by[i & 1]! * (end ? t : 1 - t) })
}
/** The strings of balloons: the one open contour that the builders lay under a toy (a balloon with a basket starts with its bag), or else the line laid along what was read as a string. */
function stringsOf(scene: Scene, base: Composition): Map<number, Line> {
  const out = new Map<number, Line>(), seen = new Set<number>()
  if (scene.objects.some((o) => o.kind === 'balloon')) for (const l of base.lines) {
    const i = l.object ?? -1, o = scene.objects[i], first = !seen.has(i)
    if (o?.kind !== 'balloon' || out.has(i)) continue
    seen.add(i)
    if (l.closed || l.pts.length < 8) continue
    if (first ? l.role === 'contour' : o.strokes.some((k) => { const s = scene.strokes[k]!; return s.role === 'string' && far(tip(s.pts, false), tip(l.pts, false)) < 6 && far(tip(s.pts, true), tip(l.pts, true)) < 6 })) out.set(i, l)
  }
  return out
}
/** Somebody's hand is not quite where it was drawn: the string of a balloon comes along to it, on its own or tied to its balloon. */
export function grasped(scene: Scene, base: Composition): { scene: Scene; base: Composition; strings: Map<number, Line> } {
  const hands: { drawn: P; to: P; near: number }[] = [], people = scene.objects.filter((o) => o.kind === 'figure' && o.box.h > 60 && o.parts.arms), strings = stringsOf(scene, base), tied = people.length ? [...strings] : []
  const loose = people.length ? scene.objects.flatMap((o) => (o.kind === 'line' && o.strokes.length === 1 ? [scene.strokes[o.strokes[0]!]!.pts] : [])) : [], ends = [...loose, ...tied.map(([, l]) => l.pts)].flatMap((p) => [tip(p, false), tip(p, true)])
  for (const o of people) { const reach = Math.max(14, o.box.h * 0.06); if (!pairs(o.parts.arms).some((a) => ends.some((e) => far(a[1], e) < reach))) continue
    const { arms, u, soft } = stance(readPose(scene, o))
    for (const a of arms) if (a.drawn && !a.hold) hands.push({ drawn: a.drawn, to: add(a.W, unit(sub(a.W, a.E)), GRIP * handOf(u, soft)), near: reach })
  }
  if (!hands.length) return { scene, base, strings }
  const held = (p: Path): { by: P; end: boolean } | null => {
    const a = tip(p, false), z = tip(p, true), h = hands.find((q) => Math.min(far(q.drawn, a), far(q.drawn, z)) < q.near && far(a, z) > q.near * 3)
    if (!h) return null
    const end = far(h.drawn, a) >= far(h.drawn, z)
    return { by: sub(h.to, end ? z : a), end }
  }
  const strokes = scene.strokes.slice(), objects = scene.objects.map((o) => {
    if (o.kind !== 'line' || o.strokes.length !== 1) return o
    const k = o.strokes[0]!, s = strokes[k]!, h = s.closed || !s.thin ? null : held(s.pts)
    if (!h) return o
    const pts = pulled(s.pts, h.by, h.end), b = box(pts)
    strokes[k] = { ...s, pts, raw: pulled(s.raw, h.by, h.end), box: b }
    return { ...o, box: b, parts: { ...o.parts, string: [1] } }
  })
  const moved = new Map<Line, Line>()
  for (const [i, l] of tied) { const h = held(l.pts); if (!h) continue; const now: Line = { ...l, pts: pulled(l.pts, h.by, h.end), from: undefined }; moved.set(l, now); strings.set(i, now) }
  return { scene: { ...scene, strokes, objects }, base: moved.size ? { ...base, lines: base.lines.map((l) => moved.get(l) ?? l) } : base, strings }
}

export function figure(c: Clay, p: Pose) {
  const { scene } = c, { worn } = p, shirt = !!worn?.loose.some((s) => { const B = worn.bones, y = s.box.y + s.box.h / 2; return y > B.hy + B.hh && y < B.py && Math.abs(s.box.x + s.box.w / 2 - lerp(B.nx, B.px, clamp((y - B.ny) / (B.py - B.ny || 1)))) < B.hw * 1.2 }), { u, woman, soft, M, feet, S, pit, hips, C, Q, w, arms } = stance(p), rnd = rng(p.seed * 7919 + 17), big = u > 34
  const dome = (F: Place, x: number, y: number, rx: number, ry: number, h: number, turn = 0) => c.dome(F.at(x, y), rx * u, ry * u, h * u * M, F.turn + turn)
  const leg = (s: 1 | -1) => {
    // a child's legs are only as long as the way down: with grown-up legs it would squat
    const stand = s === S, f = s < 0 ? feet[0] : feet[1], J = Q.at(s * 0.40, 0.08), A: P = [lerp(J[0] + s * 0.02 * u, f[0], stand ? 0.30 : 0.82), p.foot - (stand ? 0.345 : 0.385) * u], short = p.child ? Math.min(1, (Math.hypot(A[0] - J[0], A[1] - J[1]) * 1.03) / (3.22 * u)) : 1, l1 = 1.66 * u * short, l2 = 1.56 * u * short, k1 = joint(J, A, l1, l2, 1), k2 = joint(J, A, l1, l2, -1), K = k1[0] * s > k2[0] * s ? k1 : k2
    const o = (a: number, b: number): [number, number] => (s > 0 ? [a * M, b * M] : [b * M, a * M])
    const thigh = limb([J, K], ([[0, 0.44, 0.38], [0.25, 0.43, 0.37], [0.55, 0.355, 0.325], [0.85, 0.252, 0.262], [1, 0.228, 0.236]] as [number, number, number][]).map(([t, a, b]) => [t, ...o(a, b)] as [number, number, number]), u, 14), shin = limb([K, A], ([[0, 0.228, 0.232], [0.12, 0.222, 0.215], [0.30, 0.262, 0.225], [0.44, 0.232, 0.245], [0.68, 0.158, 0.168], [0.90, 0.118, 0.120], [1, 0.128, 0.132]] as [number, number, number][]).map(([t, a, b]) => [t, ...o(a, b)] as [number, number, number]), u, 16)
    return { s, stand, J, K, A, thigh, shin, knee: ellipse(K[0], K[1], 0.236 * u * M, 0.25 * u * M, 0, 22) }
  }
  const legs = [leg(-S as 1 | -1), leg(S)] // free one, standing one

  const up = arms.filter((a) => a.raised), yaw = (up.length === 1 ? up[0]!.s : -S) * (0.34 + 0.12 * rnd())
  // the head first: the neck has to run up into the skull behind the jaw, wherever the drawing put it
  const own = u * (p.child ? 1.18 : 1.06), hu = p.long ? lerp(own, clamp(p.long, own * 0.8, own * 1.6), 0.4) : own, e = hu / 6.55, eyes: P = [lerp(pit[0], p.head[0], 0.3) + ahead(yaw) * 0.8 * e, p.top + 3.62 * e]
  const [nx, ny] = C.from([eyes[0] - ahead(yaw) * e, eyes[1] + 1.1 * e]), slim = p.child ? 0.86 : woman ? 0.88 : 1, neck = (y: number) => nx * clamp((-0.08 - y) / (-0.08 - ny))
  const half = [0.27, -0.54, 0.30, -0.28, 0.52, -0.10, 0.84, 0.05, 1.0, 0.24, 0.96, 0.52, 0.83, 0.82, 0.80, 1.06, 0.73, 1.34].map((v, i) => (i % 2 ? v : v * w)), lower = [0.63, -0.80, 0.645, -0.52, 0.735, -0.20, 0.79, 0.10, 0.77, 0.34, 0.42, 0.44].map((v, i) => (i % 2 ? v : v * (woman ? 1.03 : p.child ? 0.86 : 0.97)))
  const down = (F: Place, l: number[], s: number) => { const o: number[] = []; for (let i = 0; i < l.length; i += 2) o.push(...F.at(l[i]! * s, l[i + 1]!)); return o }, turned = (l: number[]) => { const o: number[] = []; for (let i = l.length - 2; i >= 0; i -= 2) o.push(l[i]!, l[i + 1]!); return o }
  const throat = (s: 1 | -1) => { const q = down(C, half, s); q.splice(0, 4, ...([[ny, 0.215], [-0.55, 0.235], [-0.28, 0.285]] as const).flatMap(([y, w_]) => C.at(neck(y) + w_ * slim * s, y))); return q }
  const torso = curve([...throat(1), ...down(Q, lower, 1), ...Q.at(0, 0.36), ...turned([...throat(-1), ...down(Q, lower, -1)])], true, 5)

  const skin = c.c('#d3ab80'), cloth = garments(c, p, rnd)
  // where a drawn place lies on this figure: head on head, trunk on trunk, and what is far out stays there
  const warp: Warp = (x, y) => {
    const B = worn!.bones, rows = [[B.hy - B.hh, p.top], [B.hy + B.hh, eyes[1] + 3.3 * e], [Math.max(B.py, B.hy + B.hh + 1), hips[1]], [Math.max(p.foot, B.py + 2), p.foot]] as const
    let i = 0
    while (i < 2 && rows[i + 1]![0] < y) i++
    const [a, b] = [rows[i]!, rows[i + 1]!], t = (y - a[0]) / (b[0] - a[0] || 1), y1 = t < 0 ? a[1] + (y - a[0]) : lerp(a[1], b[1], t), low = ramp(B.hy + B.hh * 0.6, B.hy + B.hh * 1.6, y), axis = lerp(B.hx, lerp(B.nx, B.px, clamp((y - B.ny) / (B.py - B.ny || 1))), low), mine = lerp(eyes[0], lerp(pit[0], hips[0], clamp((y1 - pit[1]) / (hips[1] - pit[1] || 1))), low), d = x - axis, k = lerp((2.75 * e) / B.hw, clamp((0.75 * u) / (0.6 * B.hh), 0.5, 1.3), low), near = 2 * B.hw
    return [mine + (Math.abs(d) < near ? d * k : Math.sign(d) * (near * k + (Math.abs(d) - near) * lerp(k, 1, ramp(near, near * 2.2, Math.abs(d))))), y1]
  }
  const dye = worn?.dye ? c.look.tint(worn.dye) : null, light: () => void = worn?.halo ? halo(c, worn.halo, (x, y) => [eyes[0] + (x - worn.halo!.box.x - worn.halo!.box.w / 2) * clamp((3.9 * e) / (worn.halo!.box.w / 2), 0.4, 1), y], u, worn.halo.neutral ? c.c('#d2a13c') : c.look.tint(worn.halo.color)) : () => {}
  for (const w of worn?.wings ?? []) { const s = w.box.x + w.box.w / 2 < worn!.bones.hx ? -1 : 1; wing(c, w, C.at(s * 0.30, 0.10), C.at(s * 0.34, 1.35), u, w.neutral ? c.c('#d9d3c6') : c.look.tint(w.color)) }
  const mantle = (F: () => void) => { if (big && scene.imagination > 0.35) F() }
  if (!p.child && !woman) mantle(() => backCloth(c, C, Q, u, -S as 1 | -1, p.foot, cloth.mantle))

  // --- legs
  for (const l of legs) {
    const feetPaths = footOf(c, l.A, u * (p.child ? 0.9 : 1), l.s, l.stand ? 0 : 0.16, l.stand ? 0.86 : 1.05), all = [l.thigh.path, l.knee, l.shin.path, ...feetPaths]
    const f = c.body(all, l.stand ? skin : shade(skin, -0.012), Material.skin, { bulge: 1, detail: 0.9 })
    if (!soft) {
      const a1 = Math.atan2(l.thigh.way(0.5)[1], l.thigh.way(0.5)[0]), a2 = Math.atan2(l.shin.way(0.5)[1], l.shin.way(0.5)[0]), out = l.s > 0 ? -1 : 1 // which side of the limb is its outside
      c.dome(l.thigh.at(0.46, 0.05 * out), 0.66 * u, 0.20 * u, 0.085 * u, a1)
      c.dome(l.thigh.at(0.62, 0.62 * out), 0.46 * u, 0.13 * u, 0.055 * u, a1)
      c.dome(l.thigh.at(0.84, -0.52 * out), 0.21 * u, 0.13 * u, 0.080 * u, a1)
      c.crease([...l.thigh.at(0.10, 0.75 * out), ...l.thigh.at(0.45, 0.1 * out), ...l.thigh.at(0.80, -0.45 * out)], 0.13 * u, 0.028 * u)
      c.dome(l.shin.at(0.30, 0.58 * out), 0.42 * u, 0.13 * u, 0.060 * u, a2)
      c.dome(l.shin.at(0.36, -0.62 * out), 0.38 * u, 0.12 * u, 0.065 * u, a2)
      c.ridge([...l.shin.at(0.10, -0.05 * out), ...l.shin.at(0.5, -0.12 * out), ...l.shin.at(0.92, -0.10 * out)], 0.15 * u, 0.045 * u)
    }
    c.dome(l.K, 0.135 * u, 0.150 * u, 0.070 * u)
    c.crease([...l.shin.at(0.07, -0.7), ...l.shin.at(0.11, 0), ...l.shin.at(0.07, 0.7)], 0.13 * u, 0.035 * u)
    c.edge(l.thigh.path, 1.1, [l.knee, l.shin.path, torso])
    c.edge(l.shin.path, 1.1, [l.knee, ...feetPaths])
    c.edge(l.knee, 1, [l.thigh.path, l.shin.path])
    void f
  }

  // --- trunk and arms: one skin
  const lot = rnd() < 0.5, style = worn?.wings.length ? 'curls' : worn?.tress.length ? 'braids' : woman ? (lot ? 'cloth' : 'braids') : 'curls', hair = dye ?? c.c(worn?.wings.length ? '#c08f45' : p.child ? '#b9853a' : (woman ? rnd() : lot ? 0 : 1) < 0.5 ? '#7c5226' : '#a87a35')
  const crossing = (a: (typeof arms)[number]) => { let n = 0; for (let i = 0; i <= 8; i++) { const [x, y] = a.fore.at(0.15 + (0.85 * i) / 8, 0); if (holds(torso, x, y)) n++ } return n > 2 }
  const over = arms.map(crossing), trunk: Path[] = [torso], late: (() => void)[] = []
  arms.forEach((a, i) => {
    const holds_ = !!a.hold, thumb: 1 | -1 = (() => { const d = unit(sub(a.W, a.E)); return -d[1] * -a.s + d[0] * -0.7 > 0 ? 1 : -1 })(), size = handOf(u, soft)
    const layHand = () => hand(c, a.W, unit(add(unit(sub(a.W, a.E)), [0, a.raised ? -0.25 : 0.12])), size, thumb, a.raised)
    muscleArm(c, a, u * (soft ? 0.9 : 1), soft ? 0.4 : 1)
    trunk.push(a.ball, a.upper.path, a.elbow)
    if (holds_) {
      // the palm behind the thing it holds, the fingers round it
      late.push(() => {
        const f = c.body([], skin, Material.skin, { bulge: 1, detail: 0.95 }), way = unit(add(unit(sub(a.W, a.E)), [0, 0.12])), h = hand(c, a.W, way, size, thumb, false)
        f.paths = [a.fore.path, a.elbow, ...h].map(wound)
        c.edge(a.fore.path, 1.05, h); c.edge(a.elbow, 0.9, [a.upper.path, a.fore.path])
        tool(c, a.hold!, a.drawn!, add(a.W, way, GRIP * size), u)
        const fist = h.slice(1), g = c.body(fist, skin, Material.skin, { bulge: 1, detail: 0.95 })
        for (const q of g.paths) c.edge(q, 0.8, g.paths.filter((r) => r !== q))
      })
    } else if (!over[i]) { const h = layHand(); trunk.push(a.fore.path, ...h); c.edge(a.fore.path, 1.05, [a.elbow, a.upper.path, ...h]) } else late.push(() => { const h = layHand(); c.body([a.fore.path, a.elbow, ...h], skin, Material.skin, { bulge: 1, detail: 0.95 }); c.edge(a.fore.path, 1.05, [...h]); c.edge(a.elbow, 0.9, [a.upper.path, a.fore.path]) })
    c.edge(a.upper.path, 1.05, [torso, a.ball, a.elbow, a.fore.path])
    c.edge(a.ball, 1.05, [torso, a.upper.path])
    c.edge(a.elbow, 1, [a.upper.path, a.fore.path])
  })
  c.body(trunk, skin, Material.skin, { bulge: 1, detail: 0.85 })
  c.edge(torso, 1.1, [...arms.flatMap((a) => [a.ball, a.upper.path]), ...legs.map((l) => l.thigh.path)])
  if (!woman) chest(c, C, Q, u, dome, soft ? 0.45 : 1, big)

  // --- cloth
  if (woman) robe(c, C, Q, u, p, legs, arms, cloth, big)
  else if (p.child || cloth.tunic || shirt) tunic(c, C, Q, u, p, arms, cloth, big, S)
  else loin(c, C, Q, u, S, cloth.main, big, p.foot)
  for (const f of late) f()

  if (worn) for (const s of worn.loose) extra(c, { ...s, pts: moved(s.pts, warp) }, s.neutral ? c.c('#8a5a30') : c.look.tint(s.color), clamp(0.10 * u, 4, 12))
  if (worn?.tress.length) falls(c, worn.tress, worn.bones.hx, { eyes, e, roll: C.turn * 0.6 + S * 0.05, yaw }, warp, dye ?? hair)

  // --- neck and head: turned toward the raised hand, or away from the leg that stands
  c.ridge([...C.at(neck(-0.6) - 0.18 * Math.sign(yaw), -0.60), ...C.at(-0.12 * Math.sign(yaw), -0.24), ...C.at(-0.03 * Math.sign(yaw), 0.0)], 0.17 * u, 0.055 * u)
  c.dome(C.at(0, -0.03), 0.10 * u, 0.08 * u, -0.045 * u)
  head(c, { o: eyes, e, yaw, pitch: up.length ? -0.04 : 0.09, roll: C.turn * 0.6 + S * 0.05, style, hair, cloth: cloth.head, skin: c.c('#d8b087'), smile: p.smile * 0.7, gaze: Math.sign(yaw) * 0.6, wide: p.child ? 1.06 : 1, soft: p.child ? 1 : woman ? 0.7 : 0, seed: p.seed })
  if (worn?.hat.length) { const B = worn.bones, s = worn.hat.find((q) => !q.neutral); hat(c, worn.hat, { x: B.hx, y: B.hy, w: B.hw, h: B.hh }, { eyes, e, roll: C.turn * 0.6 + S * 0.05, yaw }, s ? c.look.tint(s.color) : c.c('#5a4636'), c.c('#a9462f')) }
  light()
}

/** Biceps, forearm and the bones of elbow and wrist. */
function muscleArm(c: Clay, a: { s: 1 | -1; upper: ReturnType<typeof limb>; fore: ReturnType<typeof limb>; E: P; W: P }, u: number, k: number) {
  const a1 = Math.atan2(a.upper.way(0.5)[1], a.upper.way(0.5)[0]), a2 = Math.atan2(a.fore.way(0.5)[1], a.fore.way(0.5)[0]), out = a.s > 0 ? -1 : 1
  c.dome(a.upper.at(0.14, 0.18 * out), 0.36 * u, 0.24 * u, 0.110 * u * k, a1)
  c.dome(a.upper.at(0.60, -0.22 * out), 0.36 * u, 0.15 * u, 0.090 * u * k, a1)
  c.dome(a.upper.at(0.56, 0.62 * out), 0.32 * u, 0.10 * u, 0.050 * u * k, a1)
  c.crease([...a.upper.at(0.30, 0.95 * out), ...a.upper.at(0.42, 0.30 * out), ...a.upper.at(0.36, -0.25 * out)], 0.12 * u, 0.045 * u * k)
  c.dome(a.fore.at(0.24, 0.35 * out), 0.36 * u, 0.13 * u, 0.065 * u * k, a2)
  c.dome(a.fore.at(0.28, -0.42 * out), 0.36 * u, 0.12 * u, 0.055 * u * k, a2)
  c.crease([...a.fore.at(0.08, 0.05), ...a.fore.at(0.45, 0.0), ...a.fore.at(0.8, 0.05)], 0.08 * u, 0.022 * u * k)
  c.dome(a.fore.at(0.96, 0.55 * out), 0.07 * u, 0.055 * u, 0.028 * u)
}

/** Collar bones, breast, ribs, the ladder of the belly and the line of the hips. */
function chest(c: Clay, C: Place, Q: Place, u: number, dome: (F: Place, x: number, y: number, rx: number, ry: number, h: number, turn?: number) => void, k: number, big: boolean) {
  for (const s of [-1, 1]) {
    dome(C, s * 0.42, 0.50, 0.46, 0.33, 0.150 * k, s * 0.12)
    dome(C, s * 0.70, 0.36, 0.26, 0.20, 0.060 * k, s * -0.5)
    c.crease(C.path([s * 0.05, 0.82, s * 0.30, 0.875, s * 0.58, 0.80, s * 0.80, 0.56], false), 0.17 * u, 0.065 * u * k)
    c.ridge(C.path([s * 0.09, 0.03, s * 0.36, -0.03, s * 0.62, 0.00, s * 0.84, 0.09], false), 0.13 * u, 0.055 * u * k)
    c.crease(C.path([s * 0.22, 0.11, s * 0.45, 0.09, s * 0.66, 0.15], false), 0.14 * u, 0.030 * u * k)
    dome(C, s * 0.20, 1.04, 0.27, 0.19, 0.055 * k)
    dome(C, s * 0.21, 1.30, 0.27, 0.19, 0.055 * k)
    dome(Q, s * 0.19, -0.54, 0.25, 0.19, 0.050 * k)
    dome(Q, s * 0.17, -0.14, 0.22, 0.34, 0.050 * k)
    for (const [x, y] of [[0.70, 0.90], [0.71, 1.07], [0.67, 1.23]]) dome(C, s * x!, y!, 0.19, 0.075, 0.036 * k, s * -0.75)
    dome(Q, s * 0.56, -0.60, 0.21, 0.34, 0.085 * k, s * 0.15)
    for (const y of [1.17, 1.43]) c.crease(C.path([s * 0.03, y, s * 0.20, y - 0.015, s * 0.38, y - 0.05], false), 0.085 * u, 0.022 * u * k)
    c.crease(C.path([s * 0.05, 0.92, s * 0.22, 1.05, s * 0.40, 1.24, s * 0.50, 1.44], false), 0.12 * u, 0.045 * u * k)
    c.crease(Q.path([s * 0.72, -0.30, s * 0.52, -0.16, s * 0.30, 0.06, s * 0.14, 0.26], false), 0.13 * u, 0.055 * u * k)
    if (big) {
      c.draw(C.path([s * 0.16, 0.855, s * 0.34, 0.875, s * 0.58, 0.81, s * 0.76, 0.63], false), 0.6, { alpha: 0.6 })
      c.draw(C.path([s * 0.86, 0.80, s * 0.80, 0.62, s * 0.83, 0.42], false), 0.75, { alpha: 0.8 })
      c.dome(C.at(s * 0.47, 0.64), 0.035 * u, 0.03 * u, 0.022 * u)
      c.draw(Q.path([s * 0.70, -0.27, s * 0.52, -0.15, s * 0.34, 0.03], false), 0.55, { alpha: 0.55 })
    }
  }
  c.crease(C.path([0, 0.14, 0, 0.5, 0, 0.86], false), 0.13 * u, 0.075 * u * k)
  c.crease([...C.at(0, 0.92), ...C.at(0, 1.3), ...Q.at(0, -0.50)], 0.085 * u, 0.045 * u * k)
  c.dome(Q.at(0, -0.42), 0.050 * u, 0.042 * u, -0.050 * u)
  if (big) { c.draw(Q.path([-0.045, -0.435, 0, -0.455, 0.045, -0.43], false), 0.7, { alpha: 0.9 }); c.draw(C.path([0, 0.30, 0.008, 0.55, 0, 0.80], false), 0.45, { alpha: 0.5 }) }
}

interface Wardrobe { main: RGB; mantle: RGB; under: RGB; head: RGB; belt: RGB; tunic: boolean }
/** One really strong cloth to a figure: the visitor's crayon if there was one, otherwise a pair he used himself. */
function garments(c: Clay, p: Pose, rnd: () => number): Wardrobe {
  const pairs: [string, string, string][] = [['#d9832a', '#8e9f62', '#dcd6c6'], ['#c8656c', '#c9b45c', '#dcd6c6'], ['#4f6ca3', '#d08a3c', '#dfd9ca'], ['#8f9f57', '#c46a3a', '#d9cdb8'], ['#b4482f', '#8fa3ad', '#dcd6c6']], [a, b, w] = pairs[Math.floor(rnd() * pairs.length)]!
  const own = p.tint ? c.look.tint(p.tint) : null, main = own ?? c.c(a)
  return { main, mantle: own ? mix(own, c.c(b), c.mode === 'marble' ? 0 : 0.85) : c.c(b), under: c.c(w), head: c.c(own ? '#8fa3ad' : b), belt: c.c('#c08a35'), tunic: rnd() < (c.scene.objects.filter((q) => q.kind === 'figure').length > 1 ? 0.5 : 0.18) }
}

/** A cloak behind the back: from the shoulder down the outer side of the free leg, its hem folded to and fro. The ground between the legs stays open. */
function backCloth(c: Clay, C: Place, Q: Place, u: number, s: 1 | -1, foot: number, color: RGB) {
  const g = foot - 0.55 * u, x0 = Q.at(s * 0.55, 0)[0], X = (v: number) => x0 + v * s * u
  const f = c.body([curve([...C.at(s * 0.20, -0.10), ...C.at(s * 0.62, -0.10), ...C.at(s * 1.02, 0.10), ...C.at(s * 1.22, 0.60), ...Q.at(s * 1.22, -0.55), ...Q.at(s * 1.34, 0.40), X(1.02), g - 1.5 * u, X(1.16), g - 0.62 * u, X(1.10), g - 0.22 * u, X(0.96), g - 0.30 * u, X(0.90), g + 0.02 * u, X(0.70), g - 0.10 * u, X(0.62), g + 0.20 * u, X(0.40), g + 0.04 * u, X(0.30), g + 0.30 * u, X(0.10), g + 0.10 * u, X(0.02), g - 0.6 * u, X(0.0), g - 1.6 * u, ...Q.at(s * 0.30, 0.3), ...C.at(s * 0.1, 0.8)], true, 6)], shade(color, -0.03), Material.cloth, { bulge: 0.7, detail: 0.6, as: { fold: 0 } })
  c.edge(f.paths[0]!, 1.05)
  for (const [a, b, d, w, h] of [[1.02, 1.16, 1.02, 0.36, 0.14], [0.90, 0.98, 0.76, 0.34, 0.13], [0.74, 0.80, 0.48, 0.36, 0.15], [0.60, 0.62, 0.20, 0.34, 0.12]] as const) c.pleat(curve([...C.at(s * a, 0.30), ...Q.at(s * b, 0.1), X(d), g - 1.2 * u, X(d + 0.02), g + 0.1 * u], false, 8), w * u, h * u)
}

/** Cloth round the hips, knotted over the standing leg, its end falling to the calf. */
function loin(c: Clay, C: Place, Q: Place, u: number, S: 1 | -1, color: RGB, big: boolean, foot: number) {
  void C
  const at = (x: number, y: number) => Q.at(x * S, y), g = foot, fall = Math.min(2.45, (g - Q.o[1]) / u - 0.35)
  const tail = c.body([curve([...at(0.52, -0.36), ...at(0.86, -0.34), ...at(1.06, 0.15), ...at(1.10, 0.95), ...at(1.20, fall - 0.35), ...at(1.10, fall), ...at(0.96, fall - 0.12), ...at(0.84, fall + 0.04), ...at(0.70, fall - 0.16), ...at(0.74, 1.05), ...at(0.60, 0.30)], true, 6)], shade(color, -0.02), Material.cloth, { bulge: 0.8, detail: 0.85, as: { fold: 0 } })
  c.edge(tail.paths[0]!, 1)
  for (const [x, y, w, h] of [[0.76, 0.90, 0.20, 0.10], [0.92, 1.05, 0.20, 0.11], [1.05, 1.14, 0.17, 0.09]]) c.pleat(curve([...at(0.72, -0.22), ...at(x!, 0.55), ...at(x! + (y! - 0.9) * 0.3, fall - 0.05)], false, 7), w! * u, h! * u)
  if (big) for (const [x, d] of [[0.80, 0.02], [0.97, 0.05]]) c.draw(curve([...at(0.74, -0.10), ...at(x!, 0.6), ...at(x! + d!, fall - 0.2)], false, 7), 0.6, { color: shade(color, -0.26), alpha: 0.8 })
  const wrap = c.body([curve([...at(0.88, -0.44), ...at(0.45, -0.24), ...at(0, -0.13), ...at(-0.45, -0.12), ...at(-0.86, -0.20), ...at(-0.99, 0.20), ...at(-0.98, 0.72), ...at(-0.86, 1.06), ...at(-0.62, 0.98), ...at(-0.40, 1.12), ...at(-0.14, 0.92), ...at(0.10, 1.08), ...at(0.34, 0.80), ...at(0.62, 0.84), ...at(0.92, 0.58), ...at(0.95, 0.10)], true, 6)], color, Material.cloth, { bulge: 0.95, detail: 0.85, as: { fold: 0 } })
  c.edge(wrap.paths[0]!, 1.1)
  c.dome(at(-0.44, 0.44), 0.46 * u, 0.50 * u, 0.17 * u); c.dome(at(0.42, 0.36), 0.40 * u, 0.42 * u, 0.12 * u)
  // each fold: where it leaves the knot, where it sags, where it ends; width, height
  const from = at(0.74, -0.20), springs: [number, number, number, number, number, number][] = [[0.10, -0.02, -0.80, -0.08, 0.17, 0.075], [0.16, 0.17, -0.94, 0.22, 0.26, 0.120], [0.22, 0.40, -0.92, 0.62, 0.30, 0.135], [0.28, 0.58, -0.58, 0.94, 0.30, 0.135], [0.40, 0.56, -0.05, 0.98, 0.26, 0.115], [0.56, 0.36, 0.46, 0.78, 0.22, 0.095]]
  springs.forEach(([mx, my, ex, ey, w, h], i) => {
    const p = curve([...from, ...at(mx, my), ...at(lerp(mx, ex, 0.55), lerp(my, ey, 0.55) + 0.05), ...at(ex, ey)], false, 9), press = Float32Array.from({ length: p.length / 2 }, (_, k) => 0.42 + 0.58 * Math.min(1, (k / (p.length / 2)) * 1.8))
    c.pleat(p, w * u, h * u, press)
    if (big && i) c.draw(p.slice(6, -6), 0.6, { color: shade(color, -0.26), alpha: 0.8 })
  })
  for (const [x0, y0, x1, y1] of [[-0.30, 0.10, -0.80, 0.42], [0.02, 0.36, -0.40, 0.76]] as const) c.crease(curve([...at(x0, y0), ...at((x0 + x1) / 2, (y0 + y1) / 2 + 0.06), ...at(x1, y1)], false, 6), 0.15 * u, 0.055 * u)
  // the knot
  const k = c.body([ellipse(...at(0.76, -0.24), 0.15 * u, 0.12 * u, 0.5 * S, 18)], shade(color, 0.03), Material.cloth, { bulge: 1, detail: 1, as: { fold: 0 } })
  c.edge(k.paths[0]!, 0.9)
  c.dome(at(0.70, -0.26), 0.09 * u, 0.05 * u, 0.04 * u, 0.9 * S)
}

/** A belted shirt to the knee: prophets of modest size, and children. */
function tunic(c: Clay, C: Place, Q: Place, u: number, p: Pose, arms: { s: 1 | -1; J: P; E: P; upper: ReturnType<typeof limb> }[], w: Wardrobe, big: boolean, S: 1 | -1) {
  const k = p.child ? 0.84 : 1, long = p.child ? 1.0 : 1.35
  for (const a of arms) sleeve(c, a, u * k, w.main, 0.5)
  const f = c.body([curve([...C.at(0.24 * k, -0.10), ...C.at(0.62 * k, -0.04), ...C.at(0.98 * k, 0.14), ...C.at(0.92 * k, 0.75), ...C.at(0.78 * k, 1.25), ...Q.at(0.72 * k, -0.62), ...Q.at(0.90 * k, 0.05), ...Q.at(1.02 * k, long - 0.12), ...Q.at(0.70 * k, long + 0.04), ...Q.at(0.38 * k, long - 0.10), ...Q.at(0.05, long + 0.06), ...Q.at(-0.36 * k, long - 0.10), ...Q.at(-0.72 * k, long + 0.05), ...Q.at(-1.02 * k, long - 0.10), ...Q.at(-0.90 * k, 0.05), ...Q.at(-0.72 * k, -0.62), ...C.at(-0.78 * k, 1.25), ...C.at(-0.92 * k, 0.75), ...C.at(-0.98 * k, 0.14), ...C.at(-0.62 * k, -0.04), ...C.at(-0.24 * k, -0.10), ...C.at(0, 0.16)], true, 6)], w.main, Material.cloth, { bulge: 0.9, detail: 0.85, as: { fold: 0 } })
  c.edge(f.paths[0]!, 1.1, arms.map((a) => a.upper.path))
  for (const i of [-3, -2, -1, 0, 1, 2, 3]) {
    const x = i * 0.245 * k + 0.05 * S
    c.pleat(curve([...Q.at(x * 0.72, -0.58), ...Q.at(x, 0.2), ...Q.at(x * 1.12, long)], false, 8), (i % 2 ? 0.24 : 0.30) * u * k, (i % 2 ? 0.075 : 0.10) * u * k)
    if (big) c.draw(curve([...Q.at(x * 0.72 + 0.07, -0.52), ...Q.at(x + 0.09, 0.2), ...Q.at(x * 1.12 + 0.10, long - 0.12)], false, 8), 0.55, { color: shade(w.main, -0.26), alpha: 0.75 })
  }
  for (const s of [-1, 1]) for (const [a, b] of [[0.62, 0.10], [0.80, 0.34]]) c.pleat(curve([...C.at(s * a! * k, 0.02), ...C.at(s * (a! * 0.7) * k, 0.55), ...C.at(s * b! * k, 1.28)], false, 7), 0.20 * u * k, 0.065 * u * k)
  belt(c, Q, u * k, -0.66, 0.74, w.belt)
  if (!p.child && big) sash(c, C, Q, u, S, w.mantle)
}

function sleeve(c: Clay, a: { J: P; E: P }, u: number, color: RGB, long: number) {
  const f = limb([add(a.J, sub(a.J, a.E), 0.10), mid(a.J, a.E, long)], [[0, 0.26, 0.26], [0.3, 0.335, 0.335], [0.7, 0.32, 0.32], [1, 0.335, 0.335]], u, 14), g = c.body([f.path], shade(color, -0.01), Material.cloth, { bulge: 0.9, detail: 0.85, as: { fold: 0 } })
  c.edge(g.paths[0]!, 1)
  for (const v of [-0.5, 0.1, 0.6]) c.pleat(curve([...f.at(0.05, v * 0.4), ...f.at(0.5, v), ...f.at(0.98, v * 1.1)], false, 6), 0.17 * u, 0.06 * u)
}

function belt(c: Clay, F: Place, u: number, y: number, half: number, color: RGB) {
  const p = F.path([-half * 1.02, y - 0.07, -half * 0.5, y - 0.02, 0, y + 0.01, half * 0.5, y - 0.02, half * 1.02, y - 0.07, half * 1.02, y + 0.05, half * 0.5, y + 0.10, 0, y + 0.13, -half * 0.5, y + 0.10, -half * 1.02, y + 0.05]), f = c.body([p], color, Material.cloth, { bulge: 0.9, detail: 0.9, as: { fold: 0 } })
  c.edge(f.paths[0]!, 0.75)
}

/** A cloak across the body, from one shoulder to the other hip. */
function sash(c: Clay, C: Place, Q: Place, u: number, S: 1 | -1, color: RGB) {
  const f = c.body([curve([...C.at(-S * 0.30, -0.14), ...C.at(-S * 0.92, 0.02), ...C.at(-S * 1.06, 0.42), ...C.at(-S * 0.50, 0.95), ...Q.at(S * 0.10, -0.35), ...Q.at(S * 0.92, 0.35), ...Q.at(S * 1.02, 0.02), ...Q.at(S * 0.86, -0.45), ...C.at(S * 0.35, 1.05), ...C.at(-S * 0.10, 0.45)], true, 6)], color, Material.cloth, { bulge: 0.85, detail: 0.85, as: { fold: 0 } })
  c.edge(f.paths[0]!, 1.05)
  for (const v of [0.0, 0.33, 0.66, 0.95]) c.pleat(curve([...C.at(-S * lerp(0.34, 0.98, v), lerp(-0.06, 0.24, v)), ...C.at(-S * lerp(-0.02, 0.42, v), lerp(0.62, 0.90, v)), ...Q.at(S * lerp(0.86, 0.94, v), lerp(-0.36, 0.26, v))], false, 9), 0.24 * u, 0.085 * u)
}

/** A sibyl's robe on the drawn dress: high belt, a flounce under it, long folds, one knee pressing through. */
function robe(c: Clay, C: Place, Q: Place, u: number, p: Pose, legs: { s: 1 | -1; stand: boolean; J: P; K: P; A: P }[], arms: { s: 1 | -1; J: P; E: P; upper: ReturnType<typeof limb> }[], w: Wardrobe, big: boolean) {
  const g = p.foot - 0.13 * u, cx = Q.o[0], half = clamp((p.dress?.half || 1.3 * u) / u, 0.95, p.worn?.bones.dress ? 2.1 : 1.75) * u, X = (v: number) => cx + v * half, dark = shade(w.main, -0.26)
  for (const a of arms) sleeve(c, a, u, w.under, 0.55)
  const skirt = c.body([curve([...C.at(0.52, 1.02), ...Q.at(0.72, -0.55), ...Q.at(0.92, 0.10), X(0.92), g - 1.3 * u, X(1.0), g - 0.12 * u, X(0.80), g + 0.05 * u, X(0.58), g - 0.08 * u, X(0.34), g + 0.06 * u, X(0.10), g - 0.06 * u, X(-0.16), g + 0.05 * u, X(-0.42), g - 0.07 * u, X(-0.66), g + 0.05 * u, X(-0.86), g - 0.05 * u, X(-1.0), g - 0.02 * u, X(-0.92), g - 1.3 * u, ...Q.at(-0.92, 0.10), ...Q.at(-0.72, -0.55), ...C.at(-0.52, 1.02)], true, 6)], w.main, Material.cloth, { bulge: 0.85, detail: 0.8, as: { fold: 0 } })
  c.edge(skirt.paths[0]!, 1.1)
  const free = legs.find((l) => !l.stand)!
  c.ridge([...free.J, ...mid(free.J, free.K, 0.6), ...free.K, ...mid(free.K, free.A, 0.4)], 0.95 * u, 0.20 * u)
  c.dome(free.K, 0.34 * u, 0.36 * u, 0.12 * u)
  ;[-0.86, -0.62, -0.38, -0.14, 0.12, 0.36, 0.60, 0.84].forEach((v, i) => {
    const pts = curve([...C.at(v * 0.50, 1.15), ...Q.at(v * 0.86, 0.10), X(v * 0.95), g - 1.2 * u, X(v), g], false, 10)
    c.pleat(pts, (i % 2 ? 0.27 : 0.34) * u, (i % 2 ? 0.10 : 0.135) * u)
    if (big) { const q = pts.slice(6); for (let k = 0; k < q.length; k += 2) q[k]! += 0.12 * u * ((k / q.length) * 0.8 + 0.2); c.draw(q, 0.6, { color: dark, alpha: 0.75 }) }
  })
  // the flounce
  const over = c.body([curve([...C.at(0.52, 1.02), ...Q.at(0.76, -0.55), ...Q.at(0.88, -0.02), ...Q.at(0.62, 0.10), ...Q.at(0.38, -0.02), ...Q.at(0.12, 0.10), ...Q.at(-0.14, -0.01), ...Q.at(-0.40, 0.11), ...Q.at(-0.64, 0.0), ...Q.at(-0.88, 0.06), ...Q.at(-0.76, -0.55), ...C.at(-0.52, 1.02)], true, 6)], shade(w.main, 0.02), Material.cloth, { bulge: 0.8, detail: 0.85, as: { fold: 0 } })
  c.edge(over.paths[0]!, 0.95)
  for (const v of [-0.72, -0.46, -0.2, 0.06, 0.32, 0.58]) { c.pleat(curve([...C.at(v * 0.66, 1.12), ...Q.at(v * 0.92, -0.45), ...Q.at(v * 1.08, 0.04)], false, 7), 0.22 * u, 0.085 * u); if (big) c.draw(curve([...C.at(v * 0.66 + 0.09, 1.16), ...Q.at(v * 0.92 + 0.10, -0.45), ...Q.at(v * 1.08 + 0.11, -0.04)], false, 7), 0.5, { color: dark, alpha: 0.7 }) }
  // the bodice
  const top = c.body([curve([...C.at(0.30, -0.10), ...C.at(0.66, -0.03), ...C.at(0.84, 0.18), ...C.at(0.80, 0.62), ...C.at(0.62, 1.06), ...C.at(0.30, 1.13), ...C.at(-0.30, 1.13), ...C.at(-0.62, 1.06), ...C.at(-0.80, 0.62), ...C.at(-0.84, 0.18), ...C.at(-0.66, -0.03), ...C.at(-0.30, -0.10), ...C.at(-0.14, 0.13), ...C.at(0.14, 0.13)], true, 6)], shade(w.main, 0.015), Material.cloth, { bulge: 0.9, detail: 0.85, as: { fold: 0 } })
  c.edge(top.paths[0]!, 1, arms.map((a) => a.upper.path))
  for (const s of [-1, 1]) {
    c.dome(C.at(s * 0.36, 0.66), 0.34 * u, 0.31 * u, 0.135 * u)
    for (const [a, b] of [[0.34, 0.06], [0.52, 0.20], [0.72, 0.42]]) c.pleat(curve([...C.at(s * a!, 0.0), ...C.at(s * (a! * 0.78), 0.55), ...C.at(s * b!, 1.08)], false, 7), 0.17 * u, 0.055 * u)
    if (big) c.draw(C.path([s * 0.44, 0.03, s * 0.34, 0.45, s * 0.14, 0.98], false), 0.5, { color: dark, alpha: 0.7 })
  }
  c.on(top, [C.path([0.32, -0.12, 0.20, 0.07, 0, 0.17, -0.20, 0.07, -0.32, -0.12, -0.26, 0.10, 0, 0.26, 0.26, 0.10])], w.under, { out: 0.25 })
  belt(c, C, u, 1.08, 0.60, w.belt)
  void flip; void ramp
}
export type { Shaped }
