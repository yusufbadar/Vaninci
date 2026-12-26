/**
 * Things we did not recognise. These matter most: they are most of what people draw.
 *
 *   form   a closed outline   -> a solid resting in soft light: ball, block, pyramid, cut stone, pebble
 *   heart  the same, polished
 *   line   an open line       -> what a painter would make of it there: a twig, a ribbon, wind, ripples, a ball of wool
 *   mass   the visitor's own paint -> left as it is, with a shadow under it and light on it
 *
 * Lines and shapes that touch are one thing, and it is painted in one go. Every area that lines shut in, however many
 * of them it took and even if they do not quite meet, becomes a body with its own colour, light and volume; what sticks
 * out becomes a limb of it, what runs across it is cut into it. Strokes in a row like writing are written with a brush.
 *
 * No parts are needed here: everything is worked out from the outlines and the strokes.
 *
 * The second half of the file is the workshop the built things share (built.ts, travel.ts, things.ts).
 */
import { chroma, mix, rng, shade, toLab, type Lab } from '../color.ts'
import type { Easel } from '../compose.ts'
import { type Lump, MOST as CROWD, close, lump, shut } from './lump.ts'
import { hull } from '../scene/geom.ts'
import { box, curve, ellipse, loop, path, resample } from '../shapes.ts'
import type { Look, Role } from '../style.ts'
import { Material, type Box, type CleanStroke, type Fill, type Flow, type Path, type RGB, type SceneObject } from '../types.ts'

const FORMS: Role[] = ['formA', 'formB', 'formC', 'formD', 'formE', 'formF']

export function form(e: Easel, o: SceneObject, i: number) {
  const t = gathering(e).things.get(o)
  if (t && t.lead === o) thing(e, t)
}

/** An open line. Things that nobody has a builder for come here too, with all their strokes. */
export function line(e: Easel, o: SceneObject, i: number) {
  if (o.kind !== 'line' && o.kind !== 'form') return thing(e, unnamed(e, o, i))
  const g = gathering(e), t = g.things.get(o), known = g.guests.get(o)
  if (known) return scored(e, o, i, known)
  if (t && t.lead === o) thing(e, t)
}

export function heart(e: Easel, o: SceneObject, i: number) {
  if (!o.outline) return line(e, o, i)
  const s = shapeOf(o.outline, 72), c = e.color(o, 'heart'), im = arrive(e, 0.05, 0.6)
  pebble(e, o, s, c, im, o.box.y + o.box.h, true)
  contour(e, s, c, i)
  engrave(e, o, i, c, (k) => isOutline(e, o, k))
}

/** Paint the visitor laid down themselves stays theirs (it is in the ink layer). It gets a shadow under it and light on it. */
export function mass(e: Easel, o: SceneObject, i: number) {
  const c = o.tint ? e.tinted(o.tint) : e.role('formC'), im = arrive(e, 0.1, 0.65), edge = im > 0 ? painted(e, o) : null
  if (edge) {
    const s = shapeOf(edge), L = lamp(e), part = e.part(), k = im * (1 - ramp(0.1, 0.26, s.area / 8e5)) * ramp(9, 24, s.R)
    if (k > 0.02) {
      floorShadow(e, s.p, o.box.y + o.box.h, k)
      const ring = (by: (f: number) => number, from: RGB, to: RGB) => e.fill({ paths: [s.p, path(shrink(s, L, by))], evenOdd: true, color: from, color2: to, grad: [s.cx + L.x * s.R, s.cy + L.y * s.R, s.cx - L.x * s.R, s.cy - L.y * s.R], mat: Material.paint, bulge: 0.6, detail: 0.4, part, flow: { mode: 'contour', force: 0.8 } }, true)
      ring((f) => k * 0.5 * ramp(0.35, -0.9, f), c, tone(e, c, -0.8 * k))
      ring((f) => k * 0.34 * ramp(-0.1, 0.95, f), tone(e, c, 0.65 * k), c)
    }
  }
  engrave(e, o, i, c, () => false)
}

/** The edge of an area laid down with a broad brush. */
function painted(e: Easel, o: SceneObject): Path | null {
  if (o.outline) return o.outline
  const broad = o.strokes.map((k) => e.scene.strokes[k]!).filter((s) => !s.thin && s.tool !== 'eraser')
  return broad.length && o.box.w * o.box.h <= 2.6e5 ? swollen(broad.map((s) => ({ p: s.pts, r: s.size / 2 })), o.box) : null
}

/** The outer edge of lines so and so thick: the level line of the distance to them. */
function swollen(lines: { p: ArrayLike<number>; r: number }[], b: Box): Path | null {
  const pad = Math.max(...lines.map((s) => s.r)), x0 = b.x - pad, y0 = b.y - pad, w = b.w + pad * 2, h = b.h + pad * 2, cell = clamp(Math.max(w, h) / 44, 4, 14)
  const W = Math.ceil(w / cell) + 3, H = Math.ceil(h / cell) + 3, f = new Float32Array(W * H).fill(-cell)
  for (const { p, r } of lines) {
    const step = Math.max(2, Math.round(r / 12)) * 2, n = p.length
    for (let k = 0; ; k = Math.min(n - 2, k + step)) {
      const x = (p[k]! - x0) / cell + 1, y = (p[k + 1]! - y0) / cell + 1, q = r / cell + 1
      for (let v = Math.max(0, Math.ceil(y - q)); v <= Math.min(H - 1, y + q); v++) for (let u = Math.max(0, Math.ceil(x - q)); u <= Math.min(W - 1, x + q); u++) { const d = r - Math.hypot(u - x, v - y) * cell; if (d > f[v * W + u]!) f[v * W + u] = d }
      if (k >= n - 2) break
    }
  }
  // walk the zero line, keep the longest way round
  const done = new Uint8Array(W * H), val = (u: number, v: number) => f[v * W + u]!, turn = [[0, -1], [1, 0], [0, 1], [-1, 0]] as const
  let best: number[] = []
  for (let v = 1; v < H - 1; v++) for (let u = 1; u < W - 1; u++) {
    if (val(u, v) < 0 || val(u, v - 1) >= 0 || done[v * W + u]) continue
    const out: number[] = []
    let a = u, b2 = v, d = 0
    for (let guard = 0; guard < 4000; guard++) {
      // the cell in direction d is outside; note where the edge lies between here and there
      const [dx, dy] = turn[d]!, z = val(a + dx, b2 + dy), t = val(a, b2) / (val(a, b2) - z || 1)
      if (d === 0) done[b2 * W + a] = 1
      out.push(x0 + (a + dx * t - 1) * cell, y0 + (b2 + dy * t - 1) * cell)
      const [ex, ey] = turn[(d + 1) % 4]!
      if (val(a + ex + dx, b2 + ey + dy) >= 0) { a += ex + dx; b2 += ey + dy; d = (d + 3) % 4 } else if (val(a + ex, b2 + ey) >= 0) { a += ex; b2 += ey } else d = (d + 1) % 4
      if (a === u && b2 === v && d === 0) break
    }
    if (out.length > best.length) best = out
  }
  return best.length > 12 ? path(best) : null
}

const isOutline = (e: Easel, o: SceneObject, k: number) => { const s = e.scene.strokes[k]!; return s.pts === o.outline || s.role === 'outline' || along(s, o.outline!, Math.max(10, (o.box.w + o.box.h) * 0.035)) }

/** Fills made on this easel land in front of the visitor's own paint. */
const raised = (e: Easel): Easel => Object.create(e, { fill: { value: (f: Parameters<Easel['fill']>[0]) => e.fill(f, true) } })

/* ------------------------------------------------------------------ who belongs to whom */

/** A shape: one the visitor closed, or an area that several lines shut in, which gets an object of its own here. */
interface Body { o: SceneObject; i: number }
/** A stretch of an open line that is not the edge of anything. */
interface Run { o: SceneObject; i: number; k: number; s: CleanStroke; a: number; b: number; /** the body it lies on */ on: Body | null; /** are its ends fastened to a body (2), to another line (1) or to nothing (0) */ from: number; to: number }
interface Thing { lead: SceneObject; i: number; forms: Body[]; patches: Body[]; panels: Map<SceneObject, Body[]>; runs: Run[]; word: boolean; box: Box; /** loose lines that go round something together: painted from what they go round */ lump?: Lump }

interface Gathering {
  /** what holds what */
  host: Map<SceneObject, SceneObject>; inside: Map<SceneObject, [SceneObject, number][]>; frames: Set<SceneObject>
  /** by every shape and line that belongs to it */
  things: Map<SceneObject, Thing>
  /** lines on something we do know */
  guests: Map<SceneObject, SceneObject>
  paints: Map<SceneObject, RGB>
  /** every thing that has a body, with its largest one */
  solids?: { n: number; list: { q: Thing; big: SceneObject }[] }
}
const gatherings = new WeakMap<object, Gathering>()

const holds = (a: Box, b: Box) => b.x > a.x - 4 && b.y > a.y - 4 && b.x + b.w < a.x + a.w + 4 && b.y + b.h < a.y + a.h + 4 && b.w * b.h < a.w * a.h * 0.8
const apart = (a: Box, b: Box) => Math.max(a.x - b.x - b.w, b.x - a.x - a.w, a.y - b.y - b.h, b.y - a.y - a.h)
const diag = (b: Box) => Math.hypot(b.w, b.h)
const round = (a: Box, b: Box): Box => { const x = Math.min(a.x, b.x), y = Math.min(a.y, b.y); return { x, y, w: Math.max(a.x + a.w, b.x + b.w) - x, h: Math.max(a.y + a.h, b.y + b.h) - y } }
/** How many of so many points of p, from 0 to 1, lie inside q? */
const share = (p: ArrayLike<number>, q: ArrayLike<number>, m = 8) => { let hit = 0; for (let k = 0; k < m; k++) { const at = Math.floor((k / m) * (p.length / 2)) * 2; if (within(q, p[at]!, p[at + 1]!)) hit++ } return hit / m }

/** What no single shape knows: who holds whom, who touches whom, what is writing, which colours are taken. Worked out once per picture. */
function gathering(e: Easel): Gathering {
  let g = gatherings.get(e.fills)
  if (g) return g
  g = { host: new Map(), inside: new Map(), frames: new Set(), things: new Map(), guests: new Map(), paints: new Map() }
  gatherings.set(e.fills, g)
  const all = e.scene.objects, plain = (o: SceneObject) => (o.kind === 'form' && !!o.outline) || o.kind === 'line'
  // small shapes inside a large one belong to it: eyes, windows, buttons, holes. Smallest first: the first that holds it is its own
  const hosts = biggest(all.map((h, k) => ({ h, k, a: h.box.w * h.box.h })).filter(({ h }) => h.kind === 'form' && !!h.outline), MOST.hosts, (v) => v.a).sort((p, q) => p.a - q.a || q.k - p.k), known = all.filter((h) => !plain(h) && !SCENERY.has(h.kind)).reverse()
  all.forEach((o, j) => {
    const first = e.scene.strokes[o.strokes[0]!]?.pts, pts = o.outline ?? first, best = pts && hosts.find(({ h }) => h !== o && holds(h.box, o.box) && share(pts, h.outline!) > 0.8)?.h
    if (best) {
      if (plain(o)) { g!.host.set(o, best); if (o.kind === 'form' && !wound(e.scene.strokes[o.strokes[0]!]!)) into(g!.inside, best, [o, j]) } else if (o.z <= best.z) g!.frames.add(best) // it would be buried: the outline round it is a frame, not a solid
    } else if (o.kind === 'line') {
      // a mark on a house or a face is a mark on it, not a thing of its own
      const on = known.find((h) => holds(h.box, o.box) && (!h.outline || share(first!, h.outline) > 0.6))
      if (on) g!.guests.set(o, on)
    }
  })
  const tops = new Map<SceneObject, SceneObject>(), top = (o: SceneObject): SceneObject => { let t = tops.get(o); if (!t) { const h = g!.host.get(o); t = h ? top(h) : o; tops.set(o, t) } return t }
  const held = new Map<SceneObject, Body[]>()
  all.forEach((o, i) => { if (plain(o) && g!.host.has(o)) into(held, top(o), { o, i }) })
  const free: Body[] = all.map((o, i) => ({ o, i })).filter(({ o }) => plain(o) && !g!.host.has(o) && !g!.guests.has(o))
  // a closed shape with a deep dent, or with something in it, is a thing: a duck beside three reeds spells nothing
  const holds_ = new Set(g.host.values()), letterlike = ({ o }: Body) => !o.outline || (!holds_.has(o) && areaOf(o.outline) > 0.8 * hullOf(o.outline))
  const words = wordsIn(e, free.filter(letterlike)), written = new Set(words.flat()), left = free.filter((m) => !written.has(m))
  // what touches is one thing, as long as there is an open line in it; two balls that overlap are two balls
  const up = left.map((_, k) => k), purse = { n: MOST.meets }, root = (k: number): number => { while (up[k] !== k) k = up[k] = up[up[k]!]!; return k }
  for (let a = 0; a < left.length; a++) for (let b = a + 1; b < left.length; b++) if ((left[a]!.o.kind === 'line' || left[b]!.o.kind === 'line') && root(a) !== root(b) && touching(e, left[a]!.o, left[b]!.o, purse)) up[root(b)] = root(a)
  const groups = new Map<number, Body[]>()
  left.forEach((m, k) => into(groups, root(k), m))
  const read = [...words, ...[...groups].sort((p, q) => p[0] - q[0]).map(([, l]) => l)].map((group, k): Read => {
    const mine = group.flatMap((w) => held.get(w.o) ?? []).sort((p, q) => p.i - q.i)
    return { all: [...group, ...mine], t: thingOf(e, group, mine, k < words.length) }
  })
  for (const { all: mine, t } of bodied(e, read)) for (const m of mine) g.things.set(m.o, t)
  colours(e, g)
  return g
}

interface Read { all: Body[]; t: Thing }
/** A beam with posts under it, and little else: the front of a table. */
function trestled(l: Lump): boolean {
  const top = l.limbs[l.flat]?.line
  if (!top || l.limbs.length < 3) return false
  const y = (top[1]! + top[top.length - 1]!) / 2, posts = l.limbs.filter(({ line: p }) => { const n = p.length, h = Math.abs(p[n - 1]! - p[1]!); return p !== top && Math.abs(p[n - 2]! - p[0]!) < 0.5 * h && Math.abs(Math.min(p[1]!, p[n - 1]!) - y) < 0.16 * l.S && h > 0.25 * l.S })
  return posts.length > 1 && posts.length >= 0.6 * (l.limbs.length - 1)
}
/** How much of an edge was really drawn, 0..1: a smile or an arch goes round nothing. */
function inked(edge: ArrayLike<number>, lines: ArrayLike<number>[], S: number): number {
  const q = resample(loop(path(edge)), Math.max(8, S / 24)), r = (0.045 * S) ** 2
  let n = 0
  for (let k = 0; k < q.length; k += 2) if (lines.some((p) => { for (let j = 2; j < p.length; j += 2) { const x = p[j - 2]!, y = p[j - 1]!, u = p[j]! - x, v = p[j + 1]! - y, t = clamp(((q[k]! - x) * u + (q[k + 1]! - y) * v) / (u * u + v * v || 1), 0, 1); if ((q[k]! - x - u * t) ** 2 + (q[k + 1]! - y - v * t) ** 2 < r) return true } return false })) n++
  return n / Math.max(1, q.length / 2)
}
/**
 * Lines that leave gaps wider than a pen, and go round something all the same: a horse in ten strokes, a hare whose ears
 * are not closed. A ball is rolled round them (lump.ts); where the body it finds is clearly more than the areas they shut
 * in, all of them are one thing. What had a body of its own keeps it, and so does what only stands beside another.
 */
function bodied(e: Easel, read: Read[]): Read[] {
  // (what lies about a sitter is hair and cloth)
  if (e.scene.mood === 'portrait') return read
  const { strokes } = e.scene, own = ({ all }: Read) => all.flatMap((m) => m.o.strokes)
  const able = read.map((v) => { const ids = own(v); return !(v.t.word && v.all.some((m) => m.o.parts.word)) && ids.length > 0 && ids.length <= CROWD && ids.every((k) => { const s = strokes[k]!; return s.thin && s.tool !== 'eraser' && (diag(s.box) < 0.45 * diag(v.t.box) || !wound(s)) }) ? { v, ids, row: v.t.word, open: ids.some((k) => !shut(strokes[k]!)) } : null }).filter((v) => !!v)
  if (!able.some((a) => a.open) || able.length > CROWD) return read
  const near = able.map(({ ids }) => { const p = ids.flatMap((k) => Array.from(strokes[k]!.pts)), l = ids.reduce((n, k) => n + runOf(strokes[k]!.pts), 0), b = box(path(p)); return { b: { x0: b.x, y0: b.y, x1: b.x + b.w, y1: b.y + b.h, w: b.w, h: b.h, cx: b.x + b.w / 2, cy: b.y + b.h / 2 }, r: ids.flatMap((k) => Array.from(resample(strokes[k]!.pts, Math.max(7, l / 40)))) } })
  const washes = strokes.map((s, i) => ({ s, i })).filter(({ s }) => !s.thin && s.tool !== 'eraser')
  const covered = ({ t }: Read) => [...t.forms, ...t.patches].reduce((n, m) => n + areaOf(m.o.outline!), 0), whole = (l: Lump) => l.body.reduce((n, p) => n + areaOf(p), 0)
  const found = (of: number[]) => {
    const ids = of.flatMap((k) => able[k]!.ids).sort((p, q) => p - q), got = of.reduce((n, k) => n + covered(able[k]!.v), 0)
    if (ids.length < 2 || ids.length > CROWD || !of.some((k) => able[k]!.open)) return null
    // paint of the visitor's own that lies under these lines would vanish under a body
    if (washes.some(({ s, i }) => i < ids.at(-1)! && of.some((k) => apart(s.box, able[k]!.v.t.box) < s.size / 2))) return null
    // (no body can be larger than the skin round everything)
    if (got > 0.52 * hullOf(ids.flatMap((k) => Array.from(strokes[k]!.pts)))) return null
    const l = lump(ids.map((k) => strokes[k]!))
    if (!l || (l.body.length && inked(l.body[0]!, ids.map((k) => strokes[k]!.pts), l.S) < (ids.length < 3 ? 0.82 : 0.72))) return null
    // strokes in a row that nobody could read are writing only as long as they do not go round one thing together
    if (of.some((k) => able[k]!.row) && (l.body.length > 1 || (l.body.length && (box(path(l.body[0]!)).w < 0.55 * l.box.w || l.full < 0.28)) || ids.length > 24)) return null
    return (l.body.length ? got < 0.52 * whole(l) : trestled(l) && !got) ? l : null
  }
  // shapes that are closed join only what they touch or lie in
  const up = able.map((_, k) => k), root = (k: number): number => { while (up[k] !== k) k = up[k]!; return k }
  for (let a = 0; a < able.length; a++) for (let b = a + 1; b < able.length; b++) if ((able[a]!.open || able[b]!.open) && root(a) !== root(b) && close(near[a]!, near[b]!, able[a]!.open && able[b]!.open ? 1 : 0.4)) up[Math.max(root(a), root(b))] = Math.min(root(a), root(b))
  const out = new Map<Read, Read>(), gone = new Set<Read>()
  const make = (of: number[], l: Lump) => {
    const mine = of.map((k) => able[k]!.v), all = mine.flatMap((v) => v.all).sort((p, q) => p.i - q.i), last = mine.map((v) => v.t).reduce((p, q) => (q.lead.z >= p.lead.z ? q : p)), t: Thing = { lead: last.lead, i: last.i, forms: [], patches: [], panels: new Map(), runs: [], word: false, box: mine.map((v) => v.t.box).reduce(round), lump: l }
    t.patches = l.body.map((p) => { const outline = loop(path(p)); return { i: t.i, o: { ...t.lead, kind: 'form', outline, box: box(outline), strokes: t.lead.strokes, tint: l.tint, parts: {} } as SceneObject } })
    out.set(mine[0]!, { all, t }); for (const v of mine.slice(1)) gone.add(v)
  }
  for (let r = 0; r < able.length; r++) {
    const of = able.flatMap((_, k) => (root(k) === r ? [k] : []))
    if (!of.length) continue
    const l = found(of), alone = of.length > 1 && !(l && l.body.length < 2) ? of.map((k) => found([k])) : []
    // two that are something each for themselves stay two, however close they stand
    const big = of.filter((k, j) => alone[j]?.body.length || covered(able[k]!.v) > 0.5 * able[k]!.v.t.box.w * able[k]!.v.t.box.h).map((k) => diag(able[k]!.v.t.box)).sort((p, q) => q - p)
    if (l && !(l.body.length > 1 && big.length > 1 && big[1]! > 0.4 * big[0]!)) make(of, l)
    else of.forEach((k, j) => { const a = alone[j]; if (a) make([k], a) })
  }
  return out.size ? read.flatMap((v) => (gone.has(v) ? [] : [out.get(v) ?? v])) : read
}

/**
 * Ceilings for a board as full as a board can be (1500 strokes). No ordinary drawing comes near them. Beyond them everything
 * is still painted, it is only no longer compared with everything else, so that no picture takes long.
 */
export const MOST = { hosts: 200, row: 40, looks: 1.5e6, meets: 3e6, rings: 90, tests: 1e7, kin: 120, letters: 6000, boards: 60, rails: 24, towers: 36 }
/** The n largest of them, in the order they had. */
export function biggest<T>(list: T[], n: number, size: (v: T) => number): T[] {
  if (list.length <= n) return list
  return list.map((v, k) => ({ v, k, a: size(v) })).sort((p, q) => q.a - p.a || p.k - q.k).slice(0, n).sort((p, q) => p.k - q.k).map(({ v }) => v)
}
const inBox = (b: Box, x: number, y: number, t = 0) => x >= b.x - t && x <= b.x + b.w + t && y >= b.y - t && y <= b.y + b.h + t
const into = <K, V>(m: Map<K, V[]>, k: K, v: V) => { const l = m.get(k); if (l) l.push(v); else m.set(k, [v]) }

/** Too large, or made of air: nothing is a mark on these. */
const SCENERY = new Set<SceneObject['kind']>(['mountain', 'hill', 'water', 'path', 'rainbow', 'rain', 'cloud', 'mass', 'bridge', 'fence', 'grass'])

function touching(e: Easel, a: SceneObject, b: SceneObject, purse: { n: number }): boolean {
  if (apart(a.box, b.box) > 32) return false // the farthest any two may be: most pairs on a full board end here
  // two open lines need not quite meet to be one construction
  const both = !a.outline && !b.outline, tol = clamp((both ? 0.085 : 0.045) * Math.max(diag(a.box), diag(b.box)), 7, both ? 32 : 18)
  if (apart(a.box, b.box) > tol) return false
  for (const j of a.strokes) for (const k of b.strokes) {
    const p = e.scene.strokes[j]!.pts, q = e.scene.strokes[k]!.pts, n = p.length, m = q.length, near = e.scene.strokes[k]!.box
    for (let u = 0; u < n + 2; u += 4) {
      const g = Math.min(u, n - 2), x = p[g]!, y = p[g + 1]!
      if (!inBox(near, x, y, tol + 3)) continue
      if ((purse.n -= m / 4) < 0) return false
      for (let v = 0; v < m + 2; v += 4) { const h = Math.min(v, m - 2); if (Math.hypot(x - q[h]!, y - q[h + 1]!) < tol + 3) return true }
    }
  }
  return false
}

/** Round and round, always farther out (or in). */
const coils = new WeakMap<object, boolean>()
const coiled = (s: CleanStroke): boolean => {
  const old = coils.get(s.pts)
  if (old !== undefined) return old
  // steps wide enough that a shaking hand does not count as turning
  const p = s.pts.length < 60 ? s.pts : resample(s.pts, Math.max(14, runOf(s.pts) / 110)), n = p.length / 2, q = Math.floor(n / 4), w = gait(p)
  // seen from the middle of its innermost part, every part of the way lies farther out than the one before
  const opens = (part: (v: number) => [number, number]) => { const [a, b] = part(0); let x = 0, y = 0; for (let k = a; k < b; k++) { x += p[k * 2]! / (b - a); y += p[k * 2 + 1]! / (b - a) } const r = [0, 1, 2, 3].map((v) => { const [i, j] = part(v); let t = 0; for (let k = i; k < j; k++) t += Math.hypot(p[k * 2]! - x, p[k * 2 + 1]! - y); return t / Math.max(1, j - i) }); return r[0]! < 0.6 * r[3]! && r[1]! > r[0]! * 1.1 && r[2]! > r[1]! && r[3]! > r[2]! }
  const yes = s.pts.length >= 60 && s.box.w < 1.6 * s.box.h && s.box.h < 1.6 * s.box.w && Math.abs(w.turn) > 7 && Math.abs(w.turn) > 0.7 * w.bend && (opens((v) => [v * q, (v + 1) * q]) || opens((v) => [n - (v + 1) * q, n - v * q]))
  coils.set(s.pts, yes)
  return yes
}
/** Back and forth so often that it covers ground. */
const tangled = (s: CleanStroke) => runOf(s.pts) > 4.3 * Math.max(40, diag(s.box))
const runOf = (p: ArrayLike<number>) => { let l = 0; for (let k = 2; k < p.length; k += 2) l += Math.hypot(p[k]! - p[k - 2]!, p[k + 1]! - p[k - 1]!); return l }
const areaOf = (p: ArrayLike<number>) => { let a = 0; for (let k = 0, q = p.length - 2; k < p.length; q = k, k += 2) a += p[q]! * p[k + 1]! - p[k]! * p[q + 1]!; return Math.abs(a / 2) }

const hullOf = (p: ArrayLike<number>) => { const n = p.length >> 1, x = Array.from({ length: n }, (_, k) => p[k * 2]!), y = Array.from({ length: n }, (_, k) => p[k * 2 + 1]!); return areaOf(hull(x, y, 0, n - 1).flatMap((k) => [x[k]!, y[k]!])) }

/** Something with a name but without a builder: its strokes are read as if nobody had named it. */
function unnamed(e: Easel, o: SceneObject, i: number): Thing {
  const own = o.strokes.map((k) => { const s = e.scene.strokes[k]!; return { i, o: { ...o, kind: s.closed ? 'form' : 'line', strokes: [k], outline: s.closed ? s.pts : null, tint: s.neutral ? o.tint : s.color, box: s.box } as SceneObject, thin: s.thin } }).filter((m) => m.thin)
  const t = thingOf(e, own, [], false), g = gathering(e)
  for (const m of own) g.things.set(m.o, t)
  colours(e, g)
  return t
}

/** Lines that shut nothing in, though they cross themselves all the time: they are thread. */
export const wound = (s: CleanStroke) => tangled(s) || coiled(s)

/** Read one thing: its shapes, the areas its lines shut in, and what is left of the lines. */
function thingOf(e: Easel, all: Body[], held: Body[], word: boolean): Thing {
  const strokes = e.scene.strokes, solidly = (m: Body) => !!m.o.outline && !wound(strokes[m.o.strokes[0]!]!), forms = all.filter(solidly), last = (forms.length ? forms : all).reduce((a, b) => (b.o.z >= a.o.z ? b : a))
  const t: Thing = { lead: last.o, i: last.i, forms, patches: [], panels: new Map(), runs: [], word, box: all.map((m) => m.o.box).reduce(round) }, whole = [...all, ...held]
  const open = whole.filter((m) => !solidly(m)), size = diag(t.box)
  if (!open.length) return t
  // a stroke that closes on itself is a shape, whatever it was filed under
  if (!word) for (const m of open) for (const k of m.o.strokes) { const s = strokes[k]!; if (s.thin && s.closed && !wound(s)) t.patches.push({ i: m.i, o: { ...m.o, kind: 'form', strokes: [k], outline: s.pts, tint: s.neutral ? null : s.color, box: s.box } }) }
  const mine: Body[] = [], ropes: Rope[] = []
  for (const m of whole) for (const k of m.o.strokes) { const s = strokes[k]!; if (s.thin && !wound(s) && !word) { ropes.push({ k, p: s.pts, closed: s.closed }); mine.push(m) } }
  const { faces, at } = ropes.length ? facesOf(ropes) : { faces: [], at: [] }, edge = ropes.map((r) => new Uint8Array(r.p.length / 2))
  const ring = (m: Body) => ({ m, p: m.o.outline!, a: areaOf(m.o.outline!), b: box(m.o.outline!) }), size_ = (r: { a: number }) => r.a
  const rings = biggest([...whole.filter(solidly), ...t.patches].map(ring), MOST.rings, size_).sort((a, b) => a.a - b.a)
  for (const f of faces) {
    for (const q of f.keys) { let r = 0; while (at[r + 1]! <= q) r++; edge[r]![q - at[r]!] = 1 }
    const mx = f.box.x + f.box.w / 2, my = f.box.y + f.box.h / 2, core = f.p.map((v, k) => lerp(v, k % 2 ? my : mx, 0.16)), holder = rings.find((r) => apart(f.box, r.b) <= 0 && share(core, r.p, 12) > 0.7)
    if (holder && f.area > 0.76 * holder.a) continue
    const ids = [...f.by].sort((a, b) => b[1] - a[1]), dyed = ids.find(([k, part]) => part > 0.25 && !strokes[k]!.neutral)
    const o: SceneObject = { kind: 'form', conf: 0.4, box: f.box, strokes: ids.map(([k]) => k), outline: loop(path(f.p)), tint: dyed ? strokes[dyed[0]]!.color : null, parts: {}, z: 0 }, b = { o, i: t.i }
    if (holder) t.panels.set(holder.m.o, [...(t.panels.get(holder.m.o) ?? []), b]); else t.patches.push(b)
  }
  // when lines divide a whole shape, its largest part keeps the colour of the shape
  for (const [h, l] of t.panels) { l.sort((a, b) => areaOf(b.o.outline!) - areaOf(a.o.outline!)); if (l.reduce((s, b) => s + areaOf(b.o.outline!), 0) > 0.7 * areaOf(h.outline!)) l.shift() }
  t.patches.sort((a, b) => areaOf(b.o.outline!) - areaOf(a.o.outline!))
  // what the lines do where they are not an edge
  const known = new Set(rings.map((r) => r.m)), solid = biggest([...t.patches.filter((m) => !known.has(m)).map(ring), ...rings], MOST.rings, size_).sort((a, b) => a.a - b.a), tol = clamp(size * 0.03, 7, 16), spans = ropes.map((r) => strokes[r.k]!.box)
  let purse = MOST.meets
  const fast = (x: number, y: number, r: number) => (solid.some((q) => inBox(q.b, x, y, tol) && toPolygon(q.p, x, y)[2] < tol) ? 2 : ropes.some((q, j) => { if (j === r || !inBox(spans[j]!, x, y, tol) || (purse -= q.p.length / 2) < 0) return false; for (let k = 0; k < q.p.length; k += 2) if (Math.hypot(q.p[k]! - x, q.p[k + 1]! - y) < tol) return true; return false }) ? 1 : 0)
  // on a crowded board not every point is looked at
  const work = ropes.reduce((v, r, j) => (r.closed ? v : v + solid.reduce((w, q) => (apart(q.b, spans[j]!) > 0 ? w : w + (q.p.length / 2) * (r.p.length / 2)), 0)), 0), stride = Math.max(1, Math.ceil(work / MOST.tests))
  ropes.forEach((r, j) => {
    const s = strokes[r.k]!, n = r.p.length / 2, on = new Int16Array(n), m = mine[j]!
    if (s.closed) return
    for (let k = 0; k < n; k++) { const x = r.p[k * 2]!, y = r.p[k * 2 + 1]!; on[k] = edge[j]![k] ? -1 : k % stride && on[k - 1]! >= 0 ? on[k - 1]! : solid.findIndex((q) => inBox(q.b, x, y) && within(q.p, x, y)) + 1 }
    for (let k = 1; k < n - 1; k++) if (on[k] !== on[k - 1] && on[k] !== on[k + 1]) on[k] = on[k - 1]!
    for (let a = 0; a < n; ) {
      let b = a
      while (b < n - 1 && on[b + 1] === on[a]) b++
      const l = runOf(s.pts.subarray(a * 2, b * 2 + 2)), whole_ = a === 0 && b === n - 1
      // an end that shoots past its corner is not worth keeping
      if (on[a]! >= 0 && (whole_ || l > clamp(size * 0.045, 9, 22))) t.runs.push({ o: m.o, i: m.i, k: r.k, s, a, b, on: on[a] ? solid[on[a]! - 1]!.m : null, from: a ? 2 : fast(r.p[0]!, r.p[1]!, j), to: b < n - 1 ? 2 : fast(r.p[n * 2 - 2]!, r.p[n * 2 - 1]!, j) })
      a = b + 1
    }
  })
  for (const m of whole) for (const k of m.o.strokes) { const s = strokes[k]!; if (s.thin && (word ? !m.o.outline : wound(s))) t.runs.push({ o: m.o, i: m.i, k, s, a: 0, b: s.pts.length / 2 - 1, on: null, from: 0, to: 0 }) }
  return t
}

export function within(p: ArrayLike<number>, x: number, y: number): boolean {
  let odd = false
  for (let k = 0, q = p.length - 2; k < p.length; q = k, k += 2) if (p[k + 1]! > y !== p[q + 1]! > y && x < ((p[q]! - p[k]!) * (y - p[k + 1]!)) / (p[q + 1]! - p[k + 1]!) + p[k]!) odd = !odd
  return odd
}

/** Nothing drawn on it: there is room for a surface of our own. */
const isPlain = (e: Easel, o: SceneObject) => { const t = gathering(e).things.get(o); return !gathering(e).inside.has(o) && !(t && (t.patches.length || t.runs.length || t.panels.size)) && o.strokes.every((k) => isOutline(e, o, k)) }

/**
 * Writing: what the scene has read as such (scene/writing.ts), and strokes in a row, about as tall as each other, standing
 * on one line, made from left to right: the letters of another alphabet. A row of balls is not writing, nor a row of posts.
 */
function wordsIn(e: Easel, all: Body[]): Body[][] {
  const read = new Map<number, Body[]>(), at = (m: Body) => m.o.strokes[0]!
  for (const m of all) if (m.o.parts.word) into(read, m.o.parts.word[0]!, m)
  const out: Body[][] = [...read.values()], used = new Set<Body>(out.flat())
  let looks = MOST.looks
  for (const seed of all) {
    if (used.has(seed) || seed.o.box.h < 26 || seed.o.box.h > 340) continue
    const row = [seed], has = new Set(row)
    let H = seed.o.box.h, b = seed.o.box
    for (let grew = true; grew && looks > 0; ) {
      grew = false
      looks -= all.length
      for (const m of all) {
        const q = m.o.box, cy = q.y + q.h / 2
        if (q.h > 1.7 * H || q.w > 1.9 * H || cy < b.y - 0.35 * H || cy > b.y + b.h + 0.2 * H || Math.max(q.x - b.x - b.w, b.x - q.x - q.w) > 0.62 * H || has.has(m) || used.has(m)) continue
        row.push(m); has.add(m); b = round(b, q); H = Math.max(H, q.h); grew = true
      }
    }
    // a longer row is a hedge or a pattern, and so is every part of it
    if (row.length > MOST.row) { for (const m of row) used.add(m); continue }
    const tall = row.filter((m) => m.o.box.h > 0.42 * H).sort((p, q) => p.o.box.x - q.o.box.x)
    if (row.length < 3 || tall.length < 2 || b.w < 0.75 * H || b.h > 1.7 * H) continue
    const rise_ = slopeOf(tall.map((m) => [m.o.box.x + m.o.box.w / 2, m.o.box.y + m.o.box.h])), stand = Math.abs(rise_[0]) < 0.42 ? tall.filter((m) => Math.abs(m.o.box.y + m.o.box.h - rise_[1] - rise_[0] * (m.o.box.x + m.o.box.w / 2)) < 0.2 * H).length / tall.length : 0, order = tall.slice(1).filter((m, k) => at(m) > at(tall[k]!)).length / (tall.length - 1)
    const shut = tall.filter((m) => m.o.outline).length / tall.length, bars = row.filter((m) => !m.o.outline && m.o.box.h > 4 * m.o.box.w).length
    if (stand < 0.7 || order < 0.65 || shut > 0.6 || bars === row.length) continue
    for (const m of row) used.add(m)
    out.push(row.sort((p, q) => at(p) - at(q)))
  }
  return out
}

/** The straight line nearest to these points: its slope, and its height at 0. */
function slopeOf(p: [number, number][]): [number, number] { let x = 0, y = 0, xx = 0, xy = 0; for (const [u, v] of p) { x += u / p.length; y += v / p.length } for (const [u, v] of p) { xx += (u - x) ** 2; xy += (u - x) * (v - y) } const k = p.length > 2 ? xy / (xx || 1) : 0; return [k, y - k * x] }

/** An outline with a picture in it stays an outline: a moulding, light on one edge. */
function frame(e: Easel, o: SceneObject, i: number, c: RGB) {
  const s = shapeOf(o.outline!, 72), corners = polygon(s)
  if (corners) settle(s, corners, 0.9 * arrive(e, 0.05, 0.6))
  contour(e, s, c, i)
}

/* ------------------------------------------------------------------ painting one thing */

function thing(e: Easel, t: Thing) {
  if (t.word) return letters(e, t.runs, t.forms, t.box, true)
  if (t.lump) return loosely(e, t, t.lump)
  const g = gathering(e), im = arrive(e, 0.05, 0.6), solid = [...t.patches, ...t.forms], limbs = t.runs.filter((r) => !r.on && solid.length && Math.max(r.from, r.to) === 2), loose = new Set(limbs), free = t.runs.filter((r) => !r.on && !loose.has(r))
  const foot = t.box.y + t.box.h, alone = solid.length === 1 && !limbs.length, size = diag(t.box), c0 = pigment(e, t.lead)
  if (!solid.length && free.length > 1 && !free.some((r) => wound(r.s))) return letters(e, free, [], t.box, false)
  // whatever else was scribbled over a tangle is more of the same thread
  const ball = free.find((r) => tangled(r.s) && !coiled(r.s) && r.s.box.w * r.s.box.h > 0.5 * t.box.w * t.box.h)
  if (ball) return wool(e, ball, ball.s.neutral ? c0 : e.tinted(ball.s.color), im, [...new Set([...t.runs.map((r) => r.s), ...solid.flatMap((b) => b.o.strokes.map((k) => e.scene.strokes[k]!))])].filter((s) => s.thin && s !== ball.s))
  // one shadow for all of it, falling from its own foot
  const w = clamp(size * 0.034, 5.5, 14), bone = mix(shade(pigment(e, t.lead, 1), -0.05), e.role('wood'), 0.3), arms = limbs.map((r) => ({ r, p: limbLine(r, w) }))
  if (!alone && solid.length) floorShadow(e, [...solid.map((b) => b.o.outline!), ...arms.map((a) => band(a.p, w))], foot, im)
  for (const { r, p } of arms) rod(e, r.i, p, w * lerp(0.8, 1, im), r.s.neutral ? bone : e.tinted(r.s.color), im, r.from === 2 ? 1 : 0.55, r.to === 2 ? 1 : 0.55)
  for (const b of t.patches) build(e, b.o, b.i, pigment(e, b.o), null, solid.length > 1)
  for (const b of t.forms.slice().sort((p, q) => p.o.z - q.o.z)) {
    const c = b.o === t.lead ? c0 : pigment(e, b.o)
    if (g.frames.has(b.o)) { frame(e, b.o, b.i, c); continue }
    build(e, b.o, b.i, c, alone ? foot : null, false)
    inlay(e, t, b, c, im)
    for (const [q, j] of g.inside.get(b.o) ?? []) hollow(e, q, j, b.o, c)
  }
  for (const r of t.runs) if (r.on) groove(e, r, pigment(e, r.on.o))
  for (const r of free) {
    const c = r.o.kind === 'line' ? pigment(e, r.o) : c0, by = wound(r.s) ? null : beside(e, t, r)
    if (by) rod(e, r.i, limbLine(r, w), clamp(diag(by.box) * 0.034, 5.5, 14) * lerp(0.8, 1, im), r.s.neutral ? mix(shade(pigment(e, by, 1), -0.05), e.role('wood'), 0.3) : e.tinted(r.s.color), im, 0.7, 0.7); else gesture(e, r, c)
  }
}

/** Paths of things put together from loose lines here: a style that closes shapes by itself can leave them alone. */
export const joined = new WeakSet<Path>()
/**
 * A thing whose lines leave gaps: what they go round is one body under one light, what sticks out of it is a narrow solid
 * (the legs in front lighter than those behind), a ring in it is a part of its own, and what was drawn on it stays drawn.
 */
function loosely(e: Easel, t: Thing, l: Lump) {
  const im = arrive(e, 0.05, 0.6), i = t.i, S = l.S, foot = t.box.y + t.box.h, c = l.tint ? e.tinted(l.tint) : pigment(e, t.lead), low = Math.max(...l.body.map((p) => box(path(p))).map((b) => b.y + b.h * 0.7), -1e9)
  const limbs = l.limbs.map((q) => { const n = q.line.length, y0 = q.line[1]!, y1 = q.line[n - 1]!; return { q, foot: Math.max(y0, y1), x: (q.line[0]! + q.line[n - 2]!) / 2, leg: Math.max(y0, y1) > low, p: calm(Array.from(resample(path(q.line), Math.max(6, runOf(q.line) / 24))), 0.5, 2), w: q.w * lerp(0.6, 1, im) } })
  const legs = limbs.filter((a) => a.leg).sort((a, b) => a.x - b.x), ground = legs.reduce((n, a) => n + a.foot / legs.length, 0), level = legs.every((a) => Math.abs(a.foot - ground) < 0.035 * S), behind_ = new Set(legs.filter((a, k) => (level ? k % 2 === 1 : a.foot < ground)))
  const from = [e.fills, e.over].map((l) => l.length)
  floorShadow(e, [...l.body, ...limbs.map((a) => band(a.p, a.w))], foot, im)
  const own = () => [e.fills, e.over].forEach((list, k) => { for (const f of list.slice(from[k])) if (f.paths[0]) joined.add(f.paths[0]) })
  if (!l.body.length) { trestle(e, i, l, limbs, l.tint ? c : mix(e.role('wood'), c, 0.25), im); return own() }
  for (const a of limbs.sort((p, q) => +behind_.has(q) - +behind_.has(p))) rod(e, i, a.p, a.w, tone(e, a.q.q.neutral ? c : e.tinted(a.q.q.color), a.leg ? (behind_.has(a) ? -0.75 : -0.05) : -0.25), im, 1, 0.8)
  for (const { o } of t.patches) {
    const s = shapeOf(o.outline!, 84), q = polygon(s)
    if (q) { settle(s, q, 0.6 * im); slab(e, o, s, q, c, im) } else pebble(e, o, s, c, im, null)
    contour(e, s, c, i, 1, true)
  }
  for (const z of l.parts) {
    if (z.open) continue
    const o = { ...t.lead, kind: 'form', outline: loop(path(z.p)), box: box(path(z.p)), strokes: [], parts: {} } as SceneObject, s = shapeOf(o.outline!, 48), own = z.q.neutral ? tone(e, c, 0.3) : e.tinted(z.q.color)
    pebble(e, o, s, own, im, null, false, true); contour(e, s, own, i, 1, true)
  }
  for (const q of [...l.marks, ...l.rim.filter((r) => Math.max(r.box.w, r.box.h) < 0.09 * S)]) drawn(e, t, i, q, c, S)
  // (a heart is a thing by itself and was painted before the lines: one that sits on the body, a nose, comes up again)
  for (const [k, o] of e.scene.objects.entries()) if (o.kind === 'heart' && l.body.some((p) => areaOf(p) > 3 * o.box.w * o.box.h && within(p, o.box.x + o.box.w / 2, o.box.y + o.box.h / 2))) heart(e, o, k)
  own()
}

/** What was drawn on a body: a ring is cut into it, a dot is an eye, a line a groove. */
function drawn(e: Easel, t: Thing, i: number, q: CleanStroke, c: RGB, S: number) {
  const b = q.box, n = q.pts.length
  if (Math.max(b.w, b.h) < Math.max(7, S * 0.03)) return e.fill({ paths: [ellipse(b.x + b.w / 2, b.y + b.h / 2, clamp(S * 0.018, 4, 9), clamp(S * 0.018, 4, 9), 0, 14)], color: q.neutral ? e.look.contour(c, e.scene.night) : e.tinted(q.color), mat: Material.object, detail: 1 })
  if (q.closed && areaOf(q.pts) > 60) return hollow(e, { ...t.lead, kind: 'form', outline: q.pts, box: b, tint: q.neutral ? null : q.color, parts: {}, strokes: [] }, i, t.lead, c)
  cut(e, i, q.raw.length === n ? q : { ...q, raw: q.pts, press: new Float32Array(n / 2).fill(0.7) }, c)
}

/** Posts under a beam: a table seen from the front. Boards, not pipes: flat faces, sharp edges, the light along the top. */
function trestle(e: Easel, i: number, l: Lump, limbs: { p: number[]; w: number }[], c: RGB, im: number) {
  const L = lamp(e), order = l.limbs.map((q, k) => ({ q, a: limbs[k]!, top: k === l.flat })).sort((p, q) => +p.top - +q.top)
  for (const { q, a, top } of order) {
    const w = a.w * (top ? 1.45 : 1.05), p = q.line, k = top ? 0.1 : -0.35, b = box(path(p)), mat = l.tint ? Material.object : Material.wood, at: [number] = [Math.atan2(p[p.length - 1]! - p[1]!, p[p.length - 2]! - p[0]!)], face = band(p, w), lay = (shape: number[], u: RGB, v: RGB) => e.fill({ paths: [path(shape)], color: u, color2: v, grad: [b.x, b.y, b.x + b.w * 0.6, b.y + b.h + 1], mat, detail: 0.7, flow: { mode: 'angle', at, force: 0.9 } })
    lay(face, tone(e, c, k * im), tone(e, c, (k - 0.35) * im))
    lay(band(shift(p, L.x * w * 0.3 * im, L.y * w * 0.3 * im), w * 0.38), tone(e, c, (k + 0.6) * im), tone(e, c, (k + 0.25) * im))
    e.line({ pts: loop(path(face)), width: clamp(w * 0.16, 2.6, 5), color: e.look.contour(c, e.scene.night), closed: true, alpha: lerp(0.6, 0.9, im), object: i })
  }
}

/** A line close by a shape is a stick that goes with it: a candle over a cake, the back of a chair. */
function beside(e: Easel, t: Thing, r: Run): SceneObject | null {
  const b = r.s.box, g = gathering(e)
  if (g.solids?.n !== g.things.size) g.solids = { n: g.things.size, list: [...new Set(g.things.values())].filter((q) => !q.word && q.forms.length + q.patches.length > 0).map((q) => ({ q, big: [...q.forms, ...q.patches].reduce((p, c) => (diag(c.o.box) > diag(p.o.box) ? c : p)).o })) }
  let best: SceneObject | null = null, size = 0
  for (const { q, big } of g.solids!.list) {
    if (diag(big.box) <= size || diag(q.box) < 0.45 * diag(b) || (q !== t && apart(q.box, b) > Math.max(14, 0.17 * diag(q.box)))) continue
    size = diag(big.box); best = big
  }
  return best
}

/** One solid. `foot`: where its shadow begins; null when the whole thing has thrown its shadow already. */
function build(under: Easel, o: SceneObject, i: number, c: RGB, foot: number | null, joined: boolean) {
  // when the visitor has coloured it in, the solid goes over their paint, in their colour
  const e = o.strokes.some((k) => !under.scene.strokes[k]!.thin) ? raised(under) : under
  const s = shapeOf(o.outline!), im = arrive(e, 0.05, 0.6), corners = polygon(s), n = corners ? corners.length / 2 : 0
  let q = corners
  // what leans on others keeps to its edge, or gaps would open between them
  if (q) { if (n === 3 && restsFlat(q) && !joined) q = withFront(e, q, im); settle(s, q, (joined ? 0.6 : 0.92) * im) } else if (s.round > 0.8) settleRound(s, (joined ? 0.4 : 0.75) * im)
  if (q && joined) slab(e, o, s, q, c, im)
  else if (q && n === 4 && restsFlat(q)) block(e, o, s, q, c, im, i, foot)
  else if (q && n === 3 && restsFlat(corners!)) pyramid(e, o, s, q, c, im, foot)
  else if (q) gem(e, o, s, q, c, im, foot)
  else pebble(e, o, s, c, im, foot)
  contour(e, s, c, i, 1, joined)
  if (!joined) engrave(e, o, i, c, (k) => under.scene.strokes[k]!.thin)
}

/** The parts into which lines divide a shape: each swells by itself, like the panels of a ball. */
function inlay(e: Easel, t: Thing, h: Body, c: RGB, im: number) {
  const list = t.panels.get(h.o)
  if (!list) return
  const mate = pigment(e, h.o, 1), some: RGB[] = [mate, mix(c, e.role('snow'), 0.5), shade(c, -0.12)], done: { b: Body; k: number }[] = []
  for (const b of list) {
    // the first of the three that no neighbour wears
    const near = done.filter((d) => apart(d.b.o.box, b.o.box) < 6 && d.b.o.strokes.some((k) => b.o.strokes.includes(k))), k = [0, 1, 2].find((j) => near.every((d) => d.k !== j)) ?? 0
    done.push({ b, k })
    const own = b.o.tint ? e.tinted(b.o.tint) : some[k]!, s = shapeOf(b.o.outline!, 40)
    pebble(e, b.o, s, mix(c, own, im), im * 0.9, null, true, list.length > 6)
    contour(e, s, own, b.i, 0.4)
  }
}

/** A shape inside a shape is cut into it: the edge toward the light throws a shadow on its floor. */
function hollow(e: Easel, o: SceneObject, i: number, host: SceneObject, hc: RGB) {
  const s = shapeOf(o.outline!, 40), im = arrive(e, 0.05, 0.6), L = lamp(e), small = 1 - ramp(0.02, 0.14, (o.box.w * o.box.h) / (host.box.w * host.box.h))
  const corners = polygon(s)
  if (corners) settle(s, corners, 0.85 * im); else if (s.round > 0.8) settleRound(s, 0.75 * im)
  const own = o.tint ? e.tinted(o.tint) : mix(pigment(e, o), mix(tone(e, hc, -0.9), e.role('shadow'), 0.55), small)
  const lay = (p: ArrayLike<number>, a: RGB, z: RGB) => e.fill({ paths: [path(p)], color: a, color2: z, grad: [s.cx + L.x * s.R, s.cy + L.y * s.R, s.cx - L.x * s.R, s.cy - L.y * s.R], mat: Material.object, detail: 0.6, flow: { mode: 'contour', force: 0.8 } })
  lay(s.p, tone(e, own, -0.95 * im), tone(e, own, -0.3 * im))
  if (s.R > 7) lay(shrink(s, L, (f) => im * 0.34 * ramp(-0.35, 0.8, f)), tone(e, own, -0.12 * im), tone(e, own, 0.3 * im))
  contour(e, s, hc, i, -1)
  for (const [q, j] of gathering(e).inside.get(o) ?? []) hollow(e, q, j, o, own)
}

/** Lines on a solid are cut into it: a dark groove with a lit lip on the side away from the light. */
function cut(e: Easel, i: number, s: CleanStroke, c: RGB, a = 0, b = s.pts.length / 2 - 1) {
  const L = lamp(e), im = arrive(e, 0.1, 0.6), w = clamp(s.size * 1.1, 4.5, 8), dark = s.neutral ? e.look.contour(c, e.scene.night) : shade(e.tinted(s.color), -0.08), p = s.pts.slice(a * 2, b * 2 + 2)
  if (im > 0.02) e.line({ pts: path(shift(p, -L.x * w * 0.75, -L.y * w * 0.75)), width: w * 0.8, color: tone(e, c, 0.75), alpha: 0.75 * im, role: 'detail', object: i })
  e.line({ pts: p, from: s.raw.slice(a * 2, b * 2 + 2), press: s.press.slice(a, b + 1), width: w, color: dark, closed: s.closed && !a && b === s.pts.length / 2 - 1, object: i })
}
const groove = (e: Easel, r: Run, c: RGB) => cut(e, r.i, r.s, c, r.a, r.b)
function engrave(e: Easel, o: SceneObject, i: number, c: RGB, skip: (k: number) => boolean) { for (const k of o.strokes) if (!skip(k) && e.scene.strokes[k]!.thin) cut(e, i, e.scene.strokes[k]!, c) }

/** A mark on something we know: a line of paint, as fine as that thing can carry. */
function scored(e: Easel, o: SceneObject, i: number, on: SceneObject) {
  const c = on.tint ? e.tinted(on.tint) : e.role('wall'), most = clamp(diag(on.box) * 0.022, 3.5, 9)
  for (const k of o.strokes) { const s = e.scene.strokes[k]!; if (s.thin) e.line({ pts: s.pts, from: s.raw, press: s.press, width: Math.min(most, Math.max(4, s.size)), color: s.neutral ? e.look.contour(c, e.scene.night) : shade(e.tinted(s.color), -0.08), closed: s.closed, object: i }) }
}

/* ------------------------------------------------------------------ limbs */

/** How far the points of p lie from the line q at most. Both run the same way, so only the part of q nearby is looked at. */
function strays(p: number[], q: number[]): number {
  const n = p.length / 2, m = q.length / 2, near = Math.ceil(m / 12) + 2
  let far = 0
  for (let i = 0; i < n; i += 2) {
    const c = Math.round((i / (n - 1)) * (m - 1)), x = p[i * 2]!, y = p[i * 2 + 1]!
    let best = Infinity
    for (let k = Math.max(1, c - near); k <= Math.min(m - 1, c + near); k++) { const ax = q[k * 2 - 2]!, ay = q[k * 2 - 1]!, dx = q[k * 2]! - ax, dy = q[k * 2 + 1]! - ay, t = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1), 0, 1); best = Math.min(best, Math.hypot(ax + dx * t - x, ay + dy * t - y)) }
    far = Math.max(far, best)
  }
  return far
}

/** A run as a smooth line, its fastened ends pushed a little under what they are fastened to. */
function limbLine(r: Run, w: number): number[] {
  let p = Array.from(r.s.pts.subarray(r.a * 2, r.b * 2 + 2))
  // as smooth as it can be without losing what was drawn: an arm needs a few points, a curl many
  if (p.length > 40) for (const n of [22, 44, 88, 176]) { const q = calm(Array.from(resample(path(p), Math.max(n > 22 ? 5 : 9, runOf(p) / n))), 0.5, 2); if (n === 176 || strays(p, q) < Math.max(4, 0.6 * w)) { p = q; break } }
  else if (p.length >= 8) p = calm(p, 0.5, 2)
  const n = p.length, dive = (x: number, y: number, u: number, v: number): [number, number] => { const l = Math.hypot(x - u, y - v) || 1; return [x + ((x - u) / l) * w * 0.7, y + ((y - v) / l) * w * 0.7] }
  if (n >= 4) { if (r.from === 2) p.unshift(...dive(p[0]!, p[1]!, p[2]!, p[3]!)); if (r.to === 2) { const m = p.length; p.push(...dive(p[m - 2]!, p[m - 1]!, p[m - 4]!, p[m - 3]!)) } }
  return p
}

/** A line with thickness: a leg, a handle, a stick. a and b: how thick its two ends are. */
export function rod(e: Easel, i: number, p: number[], w: number, c: RGB, im: number, a = 1, b = 1, mat: Fill['mat'] = Material.object) {
  const L = lamp(e), n = p.length / 2, bx = box(path(p)), wide = (t: number) => w * lerp(1, Math.min(lerp(a, 1, ramp(0, 0.3, t)), lerp(b, 1, ramp(1, 0.7, t))), im), ln = Math.atan2(p[n * 2 - 1]! - p[1]!, p[n * 2 - 2]! - p[0]!)
  const flow: Flow = Math.hypot(p[n * 2 - 2]! - p[0]!, p[n * 2 - 1]! - p[1]!) > 0.9 * runOf(p) ? { mode: 'angle', at: [ln], force: 0.85 } : { mode: 'contour', force: 0.85 }
  const lay = (shape: number[], u: RGB, v: RGB) => e.fill({ paths: [path(shape)], color: u, color2: v, grad: [bx.x, bx.y, bx.x + bx.w * 0.3, bx.y + bx.h + 1], mat, bulge: 0.5, detail: 0.7, flow })
  lay(band(p, wide), tone(e, c, -0.35 * im), tone(e, c, -0.7 * im))
  if (im > 0.05) lay(band(shift(p, L.x * w * 0.17, L.y * w * 0.17), (t) => wide(t) * 0.55), tone(e, c, 0.55 * im), tone(e, c, 0.1 * im))
  // an edge on the side away from the light, strongest where it is turned from it
  const pts = band(p, wide), press = new Float32Array(n), side = new Float32Array(n * 2)
  for (let k = 0; k < n; k++) { const l = k * 2, r = (2 * n - 1 - k) * 2, dl = (pts[l]! - pts[r]!) * L.x + (pts[l + 1]! - pts[r + 1]!) * L.y, j = dl < 0 ? l : r; side[k * 2] = pts[j]!; side[k * 2 + 1] = pts[j + 1]!; press[k] = clamp(0.35 + (0.65 * Math.abs(dl)) / wide(k / (n - 1)), 0.35, 1) }
  if (w > 6 && n > 2) { let jump = false; for (let k = 1; k < n; k++) if (Math.hypot(side[k * 2]! - side[k * 2 - 2]!, side[k * 2 + 1]! - side[k * 2 - 1]!) > w + 26) jump = true; if (!jump) e.line({ pts: side, press, width: clamp(w * 0.3, 2.6, 4.5), color: e.look.contour(c, e.scene.night), alpha: 0.85 * im, object: i }) }
}

/* ------------------------------------------------------------------ what a loose line becomes */

export interface Track { len: number; at(t: number): [number, number, number, number] }
/** A line to walk along: t from 0 to 1 gives the place and the direction there. */
export function track(p: ArrayLike<number>): Track {
  const n = p.length / 2, run = new Float32Array(n)
  for (let k = 1; k < n; k++) run[k] = run[k - 1]! + Math.hypot(p[k * 2]! - p[k * 2 - 2]!, p[k * 2 + 1]! - p[k * 2 - 1]!)
  const len = run[n - 1] || 1
  return { len, at(t) { const d = clamp(t, 0, 1) * len; let k = 1; while (k < n - 1 && run[k]! < d) k++; const f = clamp((d - run[k - 1]!) / (run[k]! - run[k - 1]! || 1), 0, 1), a = Math.max(0, k - 2) * 2, b = Math.min(n - 1, k + 1) * 2, dx = p[b]! - p[a]!, dy = p[b + 1]! - p[a + 1]!, l = Math.hypot(dx, dy) || 1; return [lerp(p[k * 2 - 2]!, p[k * 2]!, f), lerp(p[k * 2 - 1]!, p[k * 2 + 1]!, f), dx / l, dy / l] } }
}

/** A pointed leaf, or one touch of a small brush: from x, y in direction a. */
export const leaf = (x: number, y: number, a: number, l: number, w: number): Path => { const c = Math.cos(a), v = Math.sin(a), u = [0, 0.2, 0.55, 0.85, 1, 0.85, 0.55, 0.2], h = [0, 0.4, 0.5, 0.26, 0, -0.26, -0.5, -0.4]; return path(u.flatMap((q, k) => [x + c * q * l - v * h[k]! * w, y + v * q * l + c * h[k]! * w])) }
/** Five petals. */
export const blossom = (x: number, y: number, r: number, turn: number): Path => path(Array.from({ length: 20 }, (_, k) => { const a = (k / 20) * Math.PI * 2, q = r * (0.62 + 0.42 * Math.abs(Math.cos(2.5 * a))); return [x + Math.cos(a + turn) * q, y + Math.sin(a + turn) * q] }).flat())

/** How a line moves: its length, how straight it is, how much it turns, and how often it turns back. */
function gait(p: ArrayLike<number>) {
  const n = p.length / 2, len = runOf(p)
  let turn = 0, bend = 0, sharp = 0
  for (let j = 2; j < n - 2; j++) { const ax = p[j * 2]! - p[j * 2 - 4]!, ay = p[j * 2 + 1]! - p[j * 2 - 3]!, bx = p[j * 2 + 4]! - p[j * 2]!, by = p[j * 2 + 5]! - p[j * 2 + 1]!, t = Math.atan2(ax * by - ay * bx, ax * bx + ay * by); turn += t / 2; bend += Math.abs(t) / 2; if (Math.abs(t) > 1.1) sharp++ }
  return { len, chord: Math.hypot(p[n * 2 - 2]! - p[0]!, p[n * 2 - 1]! - p[1]!) / Math.max(1, len), turn, bend, sharp }
}

/** The setting decides, then the line itself, then chance that belongs to it alone. */
function gesture(e: Easel, r: Run, c: RGB) {
  const { scene } = e, { s } = r, p = s.pts.subarray(r.a * 2, r.b * 2 + 2) as Path, im = arrive(e, 0.08, 0.6), w = gait(p), b = box(p), d = dice(e, r.o), seed = (k: number) => d(k + r.k * 0)
  const ink = s.neutral ? c : e.tinted(s.color), tall = b.h > 0.85 * b.w, flat = b.h < 0.4 * b.w, even = w.chord > 0.62 && w.bend < 4.6, foot = b.y + b.h, g = e.ground.at(clamp(b.x + b.w / 2, 0, 1000)), low = foot > g - 8
  if (w.len < 18) return bead(e, r.i, b.x + b.w / 2, b.y + b.h / 2, Math.max(7, s.size * 1.5), ink, im)
  if (coiled(s)) return shell(e, r, ink, im)
  if (tangled(s)) return wool(e, r, ink, im)
  if (w.len < 76 && w.chord > 0.75) return dab(e, r.i, p, ink, im)
  if (scene.mood === 'seascape' && foot > g + 6) return tall && even ? post(e, r.i, p, s, ink, im) : flat || b.y > g ? ripple(e, r.i, p, s, im) : ribbon(e, r, p, ink, im)
  if (outdoors(e)) {
    const enters = p[0]! < 50 || p[0]! > 950 || p[1]! < 40 || p[p.length - 2]! < 50 || p[p.length - 2]! > 950
    if (low && tall && even) return bough(e, r.i, p, s, ink, im, seed, true)
    if (low && flat && even) return w.len > 190 ? stones(e, r.i, p, s, ink, im, seed) : rod(e, r.i, Array.from(p), clamp(w.len * 0.1, 9, 20), s.neutral ? e.role('trunk') : ink, im, 0.9, 0.8, Material.wood)
    if (!low && even) return enters ? bough(e, r.i, p, s, ink, im, seed, false) : wind(e, r.i, p, s, ink, im)
    return ribbon(e, r, p, ink, im)
  }
  // loops that travel along are handwriting, whatever they say
  if (w.bend > 7 && w.sharp < 0.3 * w.bend + 3 && b.w > 0.9 * b.h && turnsOf(p, b.h * 0.22) >= 4 && Math.abs(p[p.length - 2]! - p[0]!) > 0.55 * b.w) return letters(e, [r], [], b, false)
  if (even && seed(61) < 0.6) return bough(e, r.i, p, s, ink, im, seed, false)
  ribbon(e, r, p, ink, im)
}

/** Which end is the root: the lower one, or the one that comes in from outside the picture. */
function rooted(p: ArrayLike<number>): number[] {
  const n = p.length, edge = (x: number, y: number) => Math.min(x, 1000 - x, y, 800 - y), a = edge(p[0]!, p[1]!), b = edge(p[n - 2]!, p[n - 1]!)
  const back = Math.min(a, b) < 50 && Math.abs(a - b) > 40 ? b < a : p[n - 1]! > p[1]!
  return back ? reversed(p) : Array.from(p)
}

/** A twig: bark that thins toward the tip, side shoots that reach for the light, leaves or blossom. */
function bough(e: Easel, i: number, p0: ArrayLike<number>, s: CleanStroke, ink: RGB, im: number, r: (k: number) => number, stands: boolean) {
  const p = calm(Array.from(resample(path(rooted(p0)), Math.max(8, runOf(p0) / 26))), 0.4, 2), tr = track(p), L = lamp(e), N = tr.len, w = clamp(N * 0.036, 6, 17), bark = s.neutral ? mix(e.role('trunk'), ink, 0.18) : ink
  const shoots = Math.round(clamp(N / 62, 2, 7)), size = clamp(N * 0.062, 11, 25), flowers = r(70) < 0.45 && !stands, grow = arrive(e, 0.15, 0.7), thick = (t: number) => w * lerp(1, 0.16 + 0.84 * (1 - t) ** 0.75, im)
  const b = box(path(p)), foot = b.y + b.h
  if (stands) e.castShadow(p[0]!, p[1]!, w * 2.4, w * 0.9, b.h * 0.6, 0.6); else floorShadow(e, [band(p, thick)], foot + (e.scene.mood === 'still' ? 4 : size), im)
  e.fill({ paths: [path(band(p, thick))], color: tone(e, bark, -0.2 * im), color2: tone(e, bark, -0.6 * im), grad: [b.x, b.y, b.x + b.w * 0.2, foot], mat: Material.wood, bulge: 0.5, detail: 0.75, flow: { mode: 'contour', force: 0.8 } })
  e.fill({ paths: [path(band(shift(p, L.x * w * 0.16, L.y * w * 0.16), (t) => thick(t) * 0.45))], color: tone(e, bark, 0.6 * im), color2: tone(e, bark, 0.2 * im), grad: [b.x, b.y, b.x, foot], mat: Material.wood, detail: 0.8, flow: { mode: 'contour', force: 0.8 } })
  if (grow < 0.03) return
  // tips: where leaves sit, and which way they point
  const tips: [number, number, number][] = [], sky = -Math.PI / 2, lean = (a: number, k: number) => { const d = Math.atan2(Math.sin(sky - a), Math.cos(sky - a)); return a + d * k }
  const [ex, ey, etx, ety] = tr.at(1), ea = Math.atan2(ety, etx)
  tips.push([ex, ey, ea], [ex, ey, ea + 0.75], [ex, ey, ea - 0.7])
  for (let k = 0; k < shoots; k++) {
    const t = 0.2 + (0.72 * (k + 0.25 + 0.5 * r(80 + k))) / shoots, [x, y, dx, dy] = tr.at(t), side = (k + (r(71) < 0.5 ? 0 : 1)) % 2 ? 1 : -1, a = lean(Math.atan2(dy, dx) + side * (0.62 + 0.4 * r(90 + k)), 0.22), l = clamp(N * 0.17 * (1.15 - 0.7 * t) * (0.7 + 0.6 * r(100 + k)), 14, 84) * grow
    const a2 = lean(a, 0.25), mx = x + Math.cos(a) * l * 0.5, my = y + Math.sin(a) * l * 0.5, tx = mx + Math.cos(a2) * l * 0.5, ty = my + Math.sin(a2) * l * 0.5
    e.line({ pts: curve([x, y, mx, my, tx, ty], false, 3), press: Float32Array.from({ length: 7 }, (_, j) => 1 - 0.6 * (j / 6)), width: clamp(thick(t) * 0.55, 2.8, 8), color: tone(e, bark, -0.35), object: i })
    tips.push([tx, ty, a2], [tx, ty, a2 + 0.8], [mx, my, a2 - side * 0.9]); if (l > 40) tips.push([lerp(mx, tx, 0.5), lerp(my, ty, 0.5), a2 + side * 0.9])
  }
  if (flowers) {
    const buds = tips.filter((_, k) => k % 3 !== 2), shown = buds.map(([x, y, a], k): Path => blossom(x + Math.cos(a) * size * 0.3, y + Math.sin(a) * size * 0.3, size * (0.5 + 0.3 * r(120 + k)) * grow, r(140 + k) * 6)), petal = s.neutral ? mix(e.role('snow'), e.role('heart'), 0.1) : mix(ink, e.role('snow'), 0.55)
    e.fill({ paths: shown, color: tone(e, petal, 0.3), color2: tone(e, petal, -0.45), grad: [b.x, b.y, b.x + b.w * 0.3, foot], mat: Material.object, bulge: 0.3, detail: 0.9 })
    e.fill({ paths: buds.map(([x, y, a], k) => ellipse(x + Math.cos(a) * size * 0.3, y + Math.sin(a) * size * 0.3, size * 0.13 * grow, size * 0.13 * grow, k, 8)), color: mix(e.role('pollen'), e.role('heart'), 0.2), mat: Material.object, detail: 1 })
    const young = tips.filter((_, k) => k % 3 === 2)
    if (young.length) e.fill({ paths: young.map(([x, y, a]) => leaf(x, y, a, size * 0.85 * grow, size * 0.34 * grow)), color: e.role('foliageLight'), mat: Material.foliage, detail: 0.9 })
    return
  }
  const green = s.neutral ? e.role('foliage') : mix(ink, e.role('foliage'), 0.25), tones: RGB[] = [mix(green, e.role('foliageDark'), 0.55), green, mix(green, e.role('foliageLight'), 0.7)]
  for (let v = 0; v < 3; v++) {
    const mine = tips.filter((_, k) => (k * 2 + Math.floor(r(72) * 3)) % 3 === v)
    if (mine.length) e.fill({ paths: mine.map(([x, y, a], k) => { const l = size * (0.95 + 0.5 * r(160 + k * 3 + v)) * grow; return leaf(x, y, a + (r(190 + k * 3 + v) - 0.5) * 0.5, l, l * 0.4) }), color: tone(e, tones[v]!, v === 0 ? -0.1 : 0.15), color2: tone(e, tones[v]!, v === 0 ? -0.35 : -0.1), grad: [b.x, b.y, b.x + b.w * 0.3, foot], mat: Material.foliage, detail: 0.9 })
  }
}

/** One touch of a loaded brush. */
function dab(e: Easel, i: number, p: ArrayLike<number>, c: RGB, im: number) {
  const L = lamp(e), n = p.length, l = runOf(p), w = clamp(l * 0.36, 8, 20) * lerp(0.6, 1, im), q = n > 8 ? Array.from(resample(path(p), l / 6)) : Array.from(p), full = (t: number) => w * (0.42 + 0.58 * Math.sin(Math.PI * clamp(0.12 + 0.76 * t, 0, 1)) ** 0.6), b = box(path(p)), at = Math.atan2(p[n - 1]! - p[1]!, p[n - 2]! - p[0]!)
  const lay = (shape: number[], u: RGB, v: RGB) => e.fill({ paths: [path(shape)], color: u, color2: v, grad: [b.x + b.w / 2 + L.x * l * 0.5, b.y + b.h / 2 + L.y * l * 0.5, b.x + b.w / 2 - L.x * l * 0.5, b.y + b.h / 2 - L.y * l * 0.5], mat: Material.object, bulge: 0.6, detail: 0.8, flow: { mode: 'angle', at: [at], force: 0.9 } })
  if (im > 0.05) e.shade({ paths: [path(band(shift(q, -L.x * w * 0.5 * im, w * 0.42 * im), full))], color: mix(floor(e, b.y + b.h), e.role('shadow'), 0.34 * im), mat: Material.shadow, detail: 0.6 })
  lay(band(q, full), tone(e, c, 0.05), tone(e, c, -0.6 * im))
  if (im > 0.05) lay(band(shift(q, L.x * w * 0.14, L.y * w * 0.14), (t) => full(t) * 0.5), tone(e, c, 0.75 * im), tone(e, c, 0.25 * im))
}

/** A line on water is a swell: light on its crest, dark under it, and it is not alone. */
function ripple(e: Easel, i: number, p: ArrayLike<number>, s: CleanStroke, im: number) {
  const q = Array.from(resample(path(p), Math.max(8, runOf(p) / 24))), l = runOf(q), b = box(path(p)), w = clamp(l * 0.03, 5, 12), sea = e.land(b.y + b.h / 2), light = s.neutral ? e.role('waterLight') : e.tinted(s.color), lens = (t: number) => w * (0.1 + 0.9 * Math.sin(Math.PI * clamp(t, 0, 1)) ** 0.7)
  const lay = (shapes: number[][], c: RGB) => e.fill({ paths: shapes.map((v) => path(v)), color: c, mat: Material.water, detail: 0.6, flow: { mode: 'angle', at: [0], force: 0.8 } })
  if (im > 0.05) lay([band(shift(q, 0, w * 0.75), (t) => lens(t) * 1.5)], mix(sea, e.role('waterDeep'), 0.7 * im))
  lay([band(q, lens)], mix(light, e.role('snow'), 0.25 * im))
  const part = (t0: number, t1: number, dy: number) => { const m = q.length / 2, a = Math.floor(t0 * (m - 1)), z = Math.ceil(t1 * (m - 1)); return shift(q.slice(a * 2, z * 2 + 2), 0, dy) }, more = arrive(e, 0.3, 0.8), gap = clamp(l * 0.055, 13, 30)
  if (more > 0.05) { lay([part(0.14, 0.62, -gap), part(0.36, 0.9, gap * 1.15), part(0.2, 0.52, gap * 2.2)].map((v) => band(v, (t) => lens(t) * 0.62)), mix(sea, light, 0.6 * more)); lay([part(0.5, 0.86, -gap * 0.9), part(0.1, 0.42, gap * 1.2)].map((v) => band(v, (t) => lens(t) * 0.7)), mix(sea, e.role('waterDeep'), 0.55 * more)) }
}

/** Upright in the water: a mooring post, with a ring of light where it goes in. */
function post(e: Easel, i: number, p: ArrayLike<number>, s: CleanStroke, ink: RGB, im: number) {
  const q = rooted(p), x = q[0]!, y = q[1]!, l = runOf(q), w = clamp(l * 0.09, 8, 17), wood = s.neutral ? e.role('trunk') : ink, sea = e.land(y), g = arrive(e, 0.2, 0.6)
  const pool = (k: number, c: RGB) => e.fill({ paths: [path(ellipse(x, y + 1, w * k, w * k * 0.24, 0, 18))], color: c, mat: Material.water, detail: 0.7, flow: { mode: 'angle', at: [0], force: 0.8 } })
  if (g > 0.03) { pool(2.4, mix(sea, e.role('waterDeep'), 0.5 * g)); pool(1.7, mix(sea, e.role('waterLight'), 0.7 * g)); pool(1.15, mix(sea, e.role('waterDeep'), 0.7 * g)) }
  // what it leaves in the water under it, broken by the swell
  if (g > 0.03) e.fill({ paths: [0, 1, 2].map((k) => ellipse(x + (k % 2 ? 3 : -2), y + 10 + k * w * 0.75, w * (0.5 - 0.09 * k), w * 0.22, 0, 12)), color: mix(sea, mix(wood, e.role('waterDeep'), 0.55), 0.8 * g), mat: Material.water, detail: 0.7, flow: { mode: 'angle', at: [0], force: 0.8 } })
  rod(e, i, Array.from(resample(path(q), Math.max(8, l / 12))), w, wood, im, 1, 0.9, Material.wood)
  const n = q.length; e.fill({ paths: [ellipse(q[n - 2]!, q[n - 1]!, w * 0.45 * im, w * 0.2 * im, 0, 12)], color: tone(e, wood, 0.9), mat: Material.wood, detail: 0.9 })
}

/** A line in the air is wind: rows of short strokes that follow it. */
function wind(e: Easel, i: number, p: ArrayLike<number>, s: CleanStroke, ink: RGB, im: number) {
  const tr = track(p), l = tr.len, b = box(path(p)), air = e.behind(b.y + b.h / 2), w = clamp(l * 0.03, 7, 13), step = clamp(l * 0.13, 30, 54), more = arrive(e, 0.2, 0.7), own = s.neutral ? mix(e.role('cloud'), e.role('sunGlow'), 0.35) : ink
  const row = (off: number, from: number, to: number, start: number) => { const out: Path[] = []; for (let d = l * from + start; d < l * to; d += step) { const q: number[] = []; for (let j = 0; j <= 4; j++) { const [x, y, dx, dy] = tr.at((d + (j / 4) * step * 0.76) / l); q.push(x - dy * off, y + dx * off) } const near = Math.sin(Math.PI * clamp(d / l, 0.08, 0.92)) ** 0.6; out.push(path(band(q, (t) => w * near * (0.2 + 0.8 * Math.sin(Math.PI * clamp(t, 0, 1)) ** 0.7)))) } return out }
  const lay = (paths: Path[], c: RGB) => { if (paths.length) e.fill({ paths, color: c, mat: Material.sky, detail: 0.75, flow: { mode: 'contour', force: 0.9 } }) }
  lay(row(0, 0, 0.97, 0), own)
  if (more < 0.05) return
  lay(row(-w * 1.5, 0.08, 0.85, step * 0.4), mix(air, own, 0.62 * more))
  lay(row(w * 1.5, 0.16, 0.94, step * 0.2), mix(air, mix(own, e.role('skyHigh'), 0.4), 0.6 * more))
  lay(row(w * 3, 0.3, 0.8, step * 0.6), mix(air, mix(e.role('skyHigh'), e.role('shadow'), 0.25), 0.5 * more))
}

/** A level line on the land is a low wall of loose stones, with a little grass at its foot. */
function stones(e: Easel, i: number, p: ArrayLike<number>, s: CleanStroke, ink: RGB, im: number, r: (k: number) => number) {
  const tr = track(ends({ pts: path(p) } as CleanStroke)), l = tr.len, far = e.depth(tr.at(0.5)[1]), h = clamp(l * 0.05, 9, 21) * (1 - 0.35 * far), rock = s.neutral ? e.role('stone') : mix(ink, e.role('stone'), 0.25), L = lamp(e), g = e.soil(tr.at(0.5)[0], tr.at(0.5)[1])
  const dark: Path[] = [], mid: Path[] = [], lit: Path[] = [], top = arrive(e, 0.25, 0.7)
  const stone = (x: number, y: number, rx: number, ry: number, k: number) => { const q = blobOf(x, y, rx, ry, k, r), light = q.map((v, j) => (j % 2 ? y + (v - y) * 0.62 + L.y * ry * 0.28 : x + (v - x) * 0.7 + L.x * rx * 0.24)); dark.push(path(q)); (r(300 + k) < 0.45 ? mid : lit).push(path(light)) }
  const n = Math.min(26, Math.max(3, Math.round(l / (h * 1.75)))), w = l / n
  for (let k = 0; k < n; k++) { const [x, y] = tr.at((k + 0.5) / n); stone(x, y, w * (0.48 + 0.1 * r(210 + k)), h * (0.42 + 0.14 * r(240 + k)), k) }
  if (top > 0.1) for (let k = 0; k < n - 1; k++) { if (r(270 + k) < 0.16) continue; const [x, y] = tr.at((k + 1) / n); stone(x, y - h * 0.72 * top, w * (0.34 + 0.16 * r(290 + k)), h * (0.34 + 0.12 * r(330 + k)) * top, k + 40) }
  const line_: number[] = []
  for (let k = 0; k <= 12; k++) { const [x, y] = tr.at(k / 12); line_.push(x - L.x * h * 0.5 * im, y + h * 0.45) }
  e.shade({ paths: [path(band(line_, h * 1.1))], color: mix(g, e.role('shadow'), 0.42 * im), mat: Material.shadow, detail: 0.5 })
  e.fill({ paths: dark, color: tone(e, rock, -0.75 * im), mat: Material.stone, bulge: 0.4, detail: 0.8, flow: { mode: 'contour', force: 0.7 } })
  if (im > 0.05) { e.fill({ paths: mid, color: tone(e, rock, 0.05), mat: Material.stone, detail: 0.8 }); e.fill({ paths: lit, color: tone(e, mix(rock, e.role('sunGlow'), 0.12), 0.6 * im), mat: Material.stone, detail: 0.8 }) }
  const blades = Math.round(n * 0.7 * top), grass: Path[] = []
  for (let k = 0; k < blades; k++) { const [x, y] = tr.at((k + r(360 + k)) / blades); for (const a of [-0.35, 0.05, 0.4]) grass.push(leaf(x + a * 9, y + h * 0.7, -Math.PI / 2 + a + (r(380 + k) - 0.5) * 0.3, h * (0.7 + 0.5 * r(400 + k)), 3.4)) }
  if (grass.length) e.fill({ paths: grass, color: mix(e.role('grass'), e.role('foliageDark'), 0.3), mat: Material.foliage, detail: 0.9 })
}
const blobOf = (x: number, y: number, rx: number, ry: number, k: number, r: (k: number) => number): number[] => Array.from({ length: 8 }, (_, j) => { const a = (j / 8) * Math.PI * 2, q = 0.86 + 0.26 * r(500 + ((k * 13 + j * 7) % 97)); return [x + Math.cos(a) * rx * q, y + Math.sin(a) * ry * q] }).flat()

/** A tangle is a ball of wool: the thread is the visitor's own line, over and under itself, light where it comes round to the light. */
function wool(e: Easel, r: Run, c: RGB, im: number, more: CleanStroke[] = []) {
  const { s } = r, threads = [s, ...more], b = threads.map((q) => q.box).reduce(round), R0 = diag(b), edge = swollen(threads.map((q) => ({ p: q.pts, r: clamp(R0 * 0.06, 9, 34) })), b)
  if (!edge) return ribbon(e, r, s.pts, c, im)
  const S = shapeOf(edge), L = lamp(e), mate = pigment(e, r.o, 1), w = clamp(R0 * 0.034, 6, 15), pick = dice(e, r.o)
  if (S.round > 0.6) settleRound(S, 0.5 * im)
  pebble(e, r.o, S, shade(c, -0.13), im, b.y + b.h, true, true)
  // in the order it was wound, a few lengths at a time: first the dark beside each thread, then the threads
  const l = threads.reduce((t, q) => t + runOf(q.pts), 0), step = Math.max(15, l / 432), pieces = threads.flatMap((q) => { const p = resample(q.pts, step), out: number[][] = []; for (let k = 0; k + 3 < p.length; k += 8) out.push(Array.from(p.subarray(k, k + 10))); return out }), n = pieces.length, turns = Math.min(6, Math.ceil(n / 7)), lens = (t: number) => 0.4 + 0.6 * Math.sin(Math.PI * clamp(t, 0.03, 0.97)) ** 0.5
  for (let v = 0; v < turns; v++) {
    const under: Path[] = [], lit: Path[] = [], dim: Path[] = []
    for (let k = Math.floor((v * n) / turns); k < Math.floor(((v + 1) * n) / turns); k++) {
      const m = pieces[k]!
      if (m.length < 6) continue
      const up = ((m[2]! - S.cx) * L.x + (m[3]! - S.cy) * L.y) / S.R + (pick(600 + (k % 40)) - 0.5) * 0.7
      under.push(path(band(m, (t) => w * 1.5 * lens(t)))); (up > 0 ? lit : dim).push(path(band(shift(m, L.x * w * 0.12, L.y * w * 0.12), (t) => w * lens(t))))
    }
    const own = v % 3 === 1 ? mix(c, mate, 0.3 * im) : c, lay = (paths: Path[], u: RGB, d: number) => { if (paths.length) e.fill({ paths, color: u, mat: Material.object, detail: d, bulge: 0.2, flow: { mode: 'contour', force: 0.95 } }) }
    lay(under, tone(e, shade(c, -0.1), -0.9 * im), 0.7); lay(dim, tone(e, own, -0.2 * im), 0.85); lay(lit, tone(e, own, 0.75 * im), 0.85)
  }
}

/** A line that winds outward is a shell: a tube that grows as it goes. */
function shell(e: Easel, r: Run, c: RGB, im: number) {
  const p0 = r.s.pts, n0 = p0.length, b = r.s.box, cx = b.x + b.w / 2, cy = b.y + b.h / 2, back = Math.hypot(p0[0]! - cx, p0[1]! - cy) > Math.hypot(p0[n0 - 2]! - cx, p0[n0 - 1]! - cy), run = runOf(p0)
  const p = Array.from(resample(path(back ? reversed(p0) : p0), run / 84)), turns = Math.abs(gait(p0).turn) / (2 * Math.PI), W = (Math.max(b.w, b.h) / 2 / Math.max(1, turns)) * lerp(0.2, 0.98, im), L = lamp(e), wide = (k: number) => (t: number) => W * k * (0.3 + 0.7 * ramp(-0.1, 0.75, t)) * lerp(0.75, 1, ramp(1, 0.94, t)), foot = b.y + b.h
  const lay = (dx: number, k: number, u: RGB, v: RGB) => e.fill({ paths: [oneWay(band(shift(p, L.x * W * dx, L.y * W * dx), wide(k)))], color: u, color2: v, grad: [cx + L.x * b.w * 0.5, cy + L.y * b.h * 0.5, cx - L.x * b.w * 0.5, cy - L.y * b.h * 0.5], mat: Material.object, detail: 0.5, bulge: 0.35, flow: { mode: 'contour', force: 0.95 } })
  floorShadow(e, swollen([{ p, r: W * 0.4 }], b) ?? band(p, wide(1)), foot + W * 0.4, im)
  lay(0, 1, tone(e, c, -0.4 * im), tone(e, c, -0.85 * im))
  if (im > 0.05) { lay(0.08, 0.72, tone(e, c, 0.2), tone(e, c, -0.25)); lay(0.17, 0.36, tone(e, c, 0.85 * im), tone(e, c, 0.3 * im)) }
  // the seam between one turn and the next, and the growth lines of a shell
  const rim = band(p, wide(1)), n = p.length / 2, ink = e.look.contour(c, e.scene.night)
  for (const side of [0, 1]) e.line({ pts: path(side ? rim.slice(n * 2) : rim.slice(0, n * 2)), press: Float32Array.from({ length: n }, (_, k) => lerp(0.5, 1, side ? 1 - k / n : k / n)), width: clamp(W * 0.14, 2.8, 6), color: ink, alpha: 0.9, object: r.i })
  const ribs = arrive(e, 0.35, 0.8)
  if (W > 16 && ribs > 0.05) for (let k = 14; k < n - 3; k += 5) { const l = k * 2, q = (2 * n - 1 - k) * 2, u: [number, number] = [lerp(rim[l]!, rim[q]!, 0.14), lerp(rim[l + 1]!, rim[q + 1]!, 0.14)], v: [number, number] = [lerp(rim[l]!, rim[q]!, 0.86), lerp(rim[l + 1]!, rim[q + 1]!, 0.86)], m = Math.min(n - 1, k + 1) * 2; e.line({ pts: curve([...u, (u[0] + v[0]) / 2 + (p[m]! - p[l]!) * 0.5, (u[1] + v[1]) / 2 + (p[m + 1]! - p[l + 1]!) * 0.5, ...v], false, 3), press: Float32Array.from([0.3, 0.7, 1, 1, 1, 0.7, 0.3]), width: 3, color: tone(e, c, -0.75), alpha: 0.6 * ribs, role: 'detail', object: r.i }) }
}

/**
 * A line as a band swept by a broad nib. Where the line turns against the nib the band shows its other face, so a
 * zigzag folds, a curl loops and a squiggle weaves, all from the visitor's own movement.
 */
function ribbon(e: Easel, u: Run, p: ArrayLike<number>, c: RGB, im: number) {
  const { s, i, o } = u, n = p.length / 2, L = lamp(e), b = box(path(p)), run = runOf(p)
  const loose = run / Math.max(1, diag(b)), W = clamp(0.42 * Math.max((1.7 * b.w * b.h) / run, (30 + 0.07 * run) / Math.max(1, loose ** 1.3)) * lerp(1, 1.45, ramp(5, 14, loose)), 9, outdoors(e) ? 34 : 50) * lerp(0.25, 1, im)
  // choose the nib that suits this line, then walk along it
  const step = Math.max(1, Math.round(clamp(W * 0.5, 7, 14) / (run / (n - 1)))), idx: number[] = []
  for (let k = 0; k < n - 1; k += step) idx.push(k)
  idx.push(n - 1)
  const m = idx.length, X = (k: number) => p[idx[k]! * 2]!, Y = (k: number) => p[idx[k]! * 2 + 1]!
  let nib = -0.62, best = -1
  for (const a of [-0.62, 0.85, -1.45]) { let v = 0; for (let k = 1; k < m; k++) v += Math.abs((X(k) - X(k - 1)) * Math.sin(a) - (Y(k) - Y(k - 1)) * Math.cos(a)); v *= a === -0.62 ? 1.5 : 1; if (v > best) { best = v; nib = a } }
  const nx = Math.cos(nib), ny = Math.sin(nib), wide = (k: number) => { const t = k / (m - 1); return W * (0.12 + 0.88 * Math.min(1, ramp(0, 0.16, t) * 1.02, ramp(1, 0.86, t) * 1.02)) }
  const runs: { a: number; b: number; face: number }[] = []
  let a = 0, face = 0
  for (let k = 1; k < m; k++) {
    const x = (X(k) - X(k - 1)) * ny - (Y(k) - Y(k - 1)) * nx, f = Math.abs(x) < 0.12 * Math.hypot(X(k) - X(k - 1), Y(k) - Y(k - 1)) ? face : Math.sign(x)
    if (face && f !== face) { runs.push({ a, b: k - 1, face }); a = k - 1 }
    face = f || 1
  }
  runs.push({ a, b: m - 1, face: face || 1 })
  const sweep = (r: { a: number; b: number; face: number }, dx: number, dy: number, ox: number, oy: number): Path => {
    const top: number[] = [], low: number[] = []
    for (let k = r.a; k <= r.b; k++) { const w = wide(k); top.push(X(k) + ox + dx * w * 0.5, Y(k) + oy + dy * w * 0.5); low.push(X(k) + ox - dx * w * 0.5, Y(k) + oy - dy * w * 0.5) }
    return path(r.face > 0 ? [...top, ...reversed(low)] : [...low, ...reversed(top)])
  }
  if (!afloat(e, b.y + b.h)) {
    const g = floor(e, b.y + b.h), away = clamp(-L.x * L.flat, -1, 1) * W * 0.9 + W * 0.25, dark = mix(g, e.role('shadow'), 0.42 * im)
    e.shade({ paths: runs.map((r) => sweep(r, nx, ny, away, W * 0.62)), color: dark, color2: mix(g, dark, 0.7), grad: [b.x, b.y, b.x, b.y + b.h], mat: Material.shadow, detail: 0.4 })
  }
  const r = dice(e, o), many = runs.length > 9, other = many ? pigment(e, o, 1) : c, lump = Math.ceil(runs.length / 24)
  const turn = (k: number) => { const d = Math.min(m - 1, k + 1), q = Math.max(0, d - 2), dx = X(d) - X(q), dy = Y(d) - Y(q), l = Math.hypot(dx, dy) || 1; return Math.abs((dy / l) * L.x - (dx / l) * L.y) }
  for (let j = 0; j < runs.length; j += lump) {
    const group = runs.slice(j, j + lump), q = group[0]!, roll = r(20 + j), base = many ? (roll < 0.3 ? other : mix(c, other, roll < 0.5 ? 0.35 : 0)) : c, back = q.face < 0
    const t0 = back ? -0.75 + 0.35 * turn(q.a) : 0.15 + 0.5 * turn(q.a), t1 = back ? -0.75 + 0.35 * turn(q.b) : 0.15 + 0.5 * turn(q.b)
    e.fill({ paths: group.map((v) => sweep(v, nx, ny, 0, 0)), color: tone(e, base, t0), color2: tone(e, base, t1), grad: [X(q.a), Y(q.a), X(q.b), Y(q.b)], mat: Material.object, detail: 0.45, flow: { mode: 'angle', at: [Math.atan2(Y(q.b) - Y(q.a), X(q.b) - X(q.a))], force: 0.75 } })
  }
  // its two edges
  for (const side of [-1, 1]) {
    const pts = new Float32Array(m * 2), press = new Float32Array(m)
    for (let k = 0; k < m; k++) { const w = wide(k) * 0.5 * side; pts[k * 2] = X(k) + nx * w; pts[k * 2 + 1] = Y(k) + ny * w; press[k] = 0.5 + 0.5 * (side > 0 ? 1 - turn(k) : turn(k)) }
    e.line({ pts, press, width: clamp(W * 0.16, 3, 6), color: s.neutral ? e.look.contour(c, e.scene.night) : shade(e.tinted(s.color), -0.12), alpha: lerp(1, 0.55, ramp(5, 12, loose)), object: i })
  }
}

/** A band whose ends are cut at the angle at which the brush is held. */
function quill(p: number[], w: (t: number) => number, nib: number): number[] {
  const out = band(p, w), n = p.length / 2, nx = Math.cos(nib), ny = Math.sin(nib)
  for (const [k, q] of [[0, 1], [n - 1, n - 2]] as const) {
    if (n < 3) break
    const l = k * 2, r = (2 * n - 1 - k) * 2, h = Math.hypot(out[l]! - out[r]!, out[l + 1]! - out[r + 1]!) / 2, s = Math.sign((out[l]! - out[r]!) * nx + (out[l + 1]! - out[r + 1]!) * ny) || 1, dx = p[k * 2]! - p[q * 2]!, dy = p[k * 2 + 1]! - p[q * 2 + 1]!, d = Math.hypot(dx, dy) || 1, along_ = Math.abs((nx * dx + ny * dy) / d)
    if (along_ > 0.86) continue
    const m = Math.min(1.5, 1 / Math.sqrt(1 - along_ * along_))
    out[l] = p[k * 2]! + s * nx * h * m; out[l + 1] = p[k * 2 + 1]! + s * ny * h * m; out[r] = p[k * 2]! - s * nx * h * m; out[r + 1] = p[k * 2 + 1]! - s * ny * h * m
  }
  return out
}

/** Paths that overlap in one fill must all run the same way round, or they cut holes into each other. */
const oneWay = (p: number[]): Path => { let a = 0; for (let k = 0, q = p.length - 2; k < p.length; q = k, k += 2) a += p[q]! * p[k + 1]! - p[k]! * p[q + 1]!; return path(a < 0 ? reversed(p) : p) }

/**
 * Writing, and signs made of lines that touch: a broad brush held at one angle, heavy going down, light coming up,
 * with the light on its raised edge. Every stroke stays where the visitor put it, so it reads as it did.
 */
function letters(e: Easel, runs: Run[], forms: Body[], b: Box, word: boolean) {
  const im = arrive(e, 0.05, 0.6), L = lamp(e), all = [...runs.map((r) => ({ s: r.s, i: r.i, p: Array.from(r.s.pts.subarray(r.a * 2, r.b * 2 + 2)) })), ...forms.flatMap((f) => f.o.strokes.map((k) => ({ s: e.scene.strokes[k]!, i: f.i }))).filter((q) => q.s.thin).map((q) => ({ ...q, p: [...q.s.pts, ...q.s.pts.subarray(0, 6)] }))]
  const first = runs[0]?.o ?? forms[0]!.o, c = pigment(e, first), mate = pigment(e, first, 1), len = all.reduce((t, q) => t + runOf(q.p), 0), H = Math.max(...all.map((q) => q.s.box.h)), size = word ? H : Math.min(diag(b), 420) * 0.6
  const W = clamp(Math.min(size * 0.15, (0.36 * Math.max(b.w, 60) * Math.max(b.h, 60)) / Math.max(1, len)), 7, 32) * lerp(0.3, 1, im), nib = -0.7, foot = b.y + b.h
  const dots = all.filter((q) => runOf(q.p) < W * 0.9), small = new Set(dots), long = all.filter((q) => !small.has(q)).map((q) => {
    let p = Array.from(resample(path(q.p), Math.max(5, W * 0.36, len / MOST.letters)))
    if (p.length > 6) p = calm(p, 0.4, 2)
    const n = p.length / 2, w = new Float32Array(n)
    for (let k = 0; k < n; k++) { const a = Math.max(0, k - 1) * 2, z = Math.min(n - 1, k + 1) * 2, at = Math.atan2(p[z + 1]! - p[a + 1]!, p[z]! - p[a]!), t = k / Math.max(1, n - 1), ends_ = q.s.closed ? 1 : Math.min(lerp(0.86, 1, ramp(0, 0.1, t)), lerp(0.6, 1, ramp(1, 0.84, t))); w[k] = W * lerp(0.8, (0.3 + 0.78 * Math.abs(Math.sin(at - nib))) * ends_, im) }
    for (let k = 1; k < n - 1; k++) w[k] = (w[k - 1]! + w[k]! * 2 + w[k + 1]!) / 4
    return { ...q, p, w, n, c: q.s.neutral ? c : e.tinted(q.s.color) }
  })
  const wide = (q: { w: Float32Array; n: number }, k: number, add = 0) => (t: number) => q.w[Math.round(t * (q.n - 1))]! * k + add
  if (im > 0.05 && !afloat(e, foot)) { const g = floor(e, foot), dark = mix(g, e.role('shadow'), 0.42 * im), dx = -L.x * W * 0.55, dy = W * 0.5; if (long.length) e.shade({ paths: long.map((q) => oneWay(quill(shift(q.p, dx, dy), wide(q, 1.05), nib))), color: dark, mat: Material.shadow, detail: 0.5 }) }
  for (const own of [...new Set(long.map((q) => q.c))]) {
    const mine = long.filter((q) => q.c === own), lay = (paths: Path[], u: RGB, v: RGB, bulge: number) => e.fill({ paths, color: u, color2: v, grad: [b.x, b.y, b.x + b.w * 0.12, foot], mat: Material.object, bulge, detail: 0.75, flow: { mode: 'contour', force: 0.95 } })
    lay(mine.map((q) => oneWay(quill(q.p, wide(q, 1), nib))), tone(e, own, 0), tone(e, own, -0.55 * im), 0.5)
    if (im > 0.05) lay(mine.map((q) => oneWay(band(shift(q.p, L.x * W * 0.13, L.y * W * 0.13), wide(q, 0.5)))), tone(e, own, 0.75 * im), tone(e, own, 0.15 * im), 0.3)
  }
  // the edge that turns from the light, broken where another stroke crosses it; small squares tell which strokes come by where
  const R = W * 0.42, cell = (x: number, y: number) => Math.floor(x / R) * 4096 + Math.floor(y / R), squares = new Map<number, number[]>()
  if (long.length > 1) long.forEach((q, j) => { for (let k = 0; k < q.p.length; k += 2) { const x = q.p[k]!, y = q.p[k + 1]!, at = cell(x, y), l = squares.get(at); if (!l) squares.set(at, [j, x, y]); else if (l.length < 72) l.push(j, x, y) } })
  const crossed = (near: Set<number>, x: number, y: number) => { for (let u = -1; u < 2; u++) for (let v = -1; v < 2; v++) { const l = squares.get(cell(x + u * R, y + v * R)); if (l) for (let k = 0; k < l.length; k += 3) if (near.has(l[k]!) && Math.hypot(l[k + 1]! - x, l[k + 2]! - y) < R) return true } return false }
  for (const q of long) {
    const rim = quill(q.p, wide(q, 1), nib), near = new Set(long.flatMap((z, j) => (z !== q && apart(z.s.box, q.s.box) < W ? [j] : []))), pts: number[] = [], press: number[] = []
    const flush = () => { if (pts.length > 6) e.line({ pts: path(pts), press: Float32Array.from(press), width: clamp(W * 0.17, 2.6, 5), color: q.s.neutral ? e.look.contour(q.c, e.scene.night) : shade(q.c, -0.16), alpha: 0.9 * im, object: q.i }); pts.length = press.length = 0 }
    let was = 0
    for (let k = 0; k < q.n; k++) {
      const l = k * 2, r = (2 * q.n - 1 - k) * 2, d = (rim[l]! - rim[r]!) * L.x + (rim[l + 1]! - rim[r + 1]!) * L.y, side = d < 0 ? 1 : -1, j = d < 0 ? l : r, x = rim[j]!, y = rim[j + 1]!, under = near.size > 0 && crossed(near, x, y)
      if (side !== was || under) flush()
      if (!under) { pts.push(x, y); press.push(clamp(0.3 + (0.7 * Math.abs(d)) / Math.max(1, q.w[k]!), 0.3, 1)) }
      was = side
    }
    flush()
  }
  for (const q of dots) bead(e, q.i, q.p[0]!, q.p[1]!, W * 0.62, q.s.neutral ? mate : e.tinted(q.s.color), im)
  // a flourish under it, when nothing stands there
  const g = word ? arrive(e, 0.45, 0.85) * e.free(b.x + 10, foot + 6, b.x + b.w - 10, foot + H * 0.42, 30) : 0
  if (g > 0.05) {
    const y = foot + H * 0.2, x0 = b.x - H * 0.04, x1 = b.x + b.w + H * 0.12, p = Array.from(curve([x1, y - H * 0.03, lerp(x0, x1, 0.72), y + H * 0.05, lerp(x0, x1, 0.36), y + H * 0.01, x0, y + H * 0.07, lerp(x0, x1, 0.2), y + H * 0.15, lerp(x0, x1, 0.55), y + H * 0.13], false, 5)), f = (t: number) => W * 0.62 * g * (0.14 + 0.86 * Math.sin(Math.PI * clamp(t * 0.94 + 0.03, 0, 1)))
    e.fill({ paths: [oneWay(band(p, f))], color: tone(e, mate, 0.25), color2: tone(e, mate, -0.3), grad: [x0, y, x0, y + H * 0.18], mat: Material.object, bulge: 0.4, detail: 0.7, flow: { mode: 'contour', force: 0.95 } })
  }
}

/** A dot is a small ball. */
function bead(e: Easel, i: number, x: number, y: number, r: number, c: RGB, im: number) {
  const L = lamp(e)
  if (im > 0.05) e.shade({ paths: [ellipse(x - L.x * r * 0.9 * im, y + r * 0.7, r * 1.15, r * 0.5, 0, 16)], color: mix(floor(e, y), e.role('shadow'), 0.45 * im), mat: Material.shadow, detail: 0.6 })
  e.fill({ paths: [ellipse(x, y, r, r, 0, 18)], color: tone(e, c, 0.35 * im), color2: tone(e, c, -0.7 * im), grad: [x + L.x * r, y + L.y * r, x - L.x * r, y - L.y * r], mat: Material.object, bulge: 0.8, detail: 0.8, flow: { mode: 'swirl', at: [x, y] } })
}

/* ------------------------------------------------------------------ colour */

const apartIn = (a: Lab, b: Lab) => Math.hypot((a[0] - b[0]) * 0.85, (a[1] - b[1]) * 1.25, (a[2] - b[2]) * 1.25)
const schemes = new WeakMap<object, RGB[]>()
/** One harmony for the picture: four of the artist's six pigments, one that the board settles on and the three that answer it best. */
function scheme(e: Easel): RGB[] {
  let out = schemes.get(e.fills)
  if (out) return out
  const paints = FORMS.map((r) => e.role(r)), labs = paints.map(toLab), pick = [Math.floor(rng(e.place + 71)() * 6)]
  let spread = 0
  while (pick.length < 4) {
    let best = -1, far = -1
    for (let j = 0; j < 6; j++) { if (pick.includes(j)) continue; const v = Math.min(...pick.map((q) => apartIn(labs[j]!, labs[q]!))); if (v > far) { far = v; best = j } }
    pick.push(best); spread += far / 3
  }
  // who paints in one colour tells things apart by their depth
  const flat = ramp(0.15, 0.05, spread), step = [0, -0.13, 0.05, -0.07]
  out = pick.map((j, k) => (flat > 0.01 ? shade(paints[j]!, step[k]! * flat) : paints[j]!))
  schemes.set(e.fills, out)
  return out
}

/** What a thing at that height is seen against. */
const behind = (e: Easel, y: number): RGB => (y < e.ground.y ? e.behind(y) : e.land(y))

/** The same colour, but darker (or lighter at night) if it would melt into what is behind it. */
export function clear(c: RGB, back: RGB, by = 0.2): RGB {
  const l = toLab(c)[0], b = toLab(back)[0]
  return Math.abs(l - b) >= by ? c : shade(c, (b > 0.5 ? b - by : b + by) - l)
}

/** A pole that holds something up is a body, not a line: some painters leave lines out. */
export function spar(e: Easel, xa: number, ya: number, xb: number, yb: number, w: number, c: RGB, back: RGB, g = 1) {
  const wood = clear(c, back), d = Math.hypot(xb - xa, yb - ya) || 1, nx = (-(yb - ya) / d) * w * 0.5, ny = ((xb - xa) / d) * w * 0.5, L = lamp(e), s = nx * L.x + ny * L.y < 0 ? -1 : 1
  e.fill({ paths: [path([xa + nx, ya + ny, xb + nx * 0.72, yb + ny * 0.72, xb - nx * 0.72, yb - ny * 0.72, xa - nx, ya - ny])], color: come(back, tone(e, wood, 0.35), g), color2: come(back, tone(e, wood, -0.55), g), grad: [xa + nx * s, ya + ny * s, xa - nx * s, ya - ny * s], mat: Material.wood, detail: 0.9, flow: { mode: 'angle', at: [Math.atan2(yb - ya, xb - xa)], force: 0.95 } })
}

/** A colour of our own choosing: where the dice fall, or else the next one along that stands off from what is behind the thing. */
export function choice(e: Easel, roles: readonly Parameters<Easel['role']>[0][], at: number, ...heights: number[]): RGB {
  const n = roles.length, first = Math.min(n - 1, Math.floor(at * n)), back = heights.map((y) => toLab(behind(e, y)))
  let best = e.role(roles[first]!), far = -1
  for (let k = 0; k < n; k++) {
    const c = e.role(roles[(first + k) % n]!), l = toLab(c), d = Math.min(...back.map((b) => apartIn(l, b)))
    if (d > 0.12) return c
    if (d > far + 0.02) { far = d; best = c }
  }
  return best
}

/** In the order they came into being, each shape takes the pigment least like the ones around it and the ground behind it. */
function colours(e: Easel, g: Gathering) {
  const paints = scheme(e), labs = paints.map(toLab), loud = paints.map(chroma), done: { far: number[]; b: Box; c: RGB; short: boolean }[] = [], used = new Map<RGB, number[]>(), list: { o: SceneObject; born: number }[] = []
  for (const [o, t] of g.things) if (!t.word || o === t.lead) list.push({ o, born: o.strokes[0]! })
  for (const t of new Set(g.things.values())) for (const m of t.patches) list.push({ o: m.o, born: Math.max(...m.o.strokes) + 0.5 })
  list.sort((a, b) => a.born - b.born)
  // how far a colour is from each of our paints is worked out once, not again for every shape that comes after it
  const put = (c: RGB, b: Box, short: boolean) => { let far = used.get(c); if (!far) { const l = toLab(c); used.set(c, far = labs.map((p) => apartIn(p, l) * 4)) } done.push({ far, b, c, short }) }
  for (const { o: q } of list) {
    const old = g.paints.get(q) ?? (q.tint ? e.tinted(q.tint) : null), b = q.box, short = q.kind === 'line' && diag(b) < 380
    if (old) { g.paints.set(q, old); put(old, b, false); continue }
    // short lines close together are hatching: one colour
    if (done.length > MOST.kin) done.splice(0, done.length - MOST.kin)
    const kin = short ? done.find((d) => d.short && apart(d.b, b) < 120) : undefined
    if (kin) { g.paints.set(q, kin.c); put(kin.c, b, short); continue }
    const y = b.y + b.h / 2, back = toLab(behind(e, y)), big = (b.w * b.h) / 5e5
    let best = 0, score = -1e9
    for (let j = 0; j < paints.length; j++) {
      const l = labs[j]!
      let s = 1.2
      for (const d of done) if (d.far[j]! < s) s = Math.min(s, d.far[j]! + Math.hypot(d.b.x + d.b.w / 2 - b.x - b.w / 2, d.b.y + d.b.h / 2 - y) / 1400)
      s -= j * 0.03 + 0.8 * big * loud[j]! + 5 * Math.max(0, 0.16 - apartIn(l, back))
      if (s > score) { score = s; best = j }
    }
    g.paints.set(q, paints[best]!)
    put(paints[best]!, b, short)
  }
}

function pigment(e: Easel, o: SceneObject, other = 0): RGB {
  const g = gathering(e), t = g.things.get(o), own = o.tint ? e.tinted(o.tint) : (g.paints.get(o) ?? (t ? g.paints.get(t.lead) : undefined) ?? scheme(e)[0]!)
  if (!other) return own
  // a partner for it: the pigment nearest in weight and farthest in hue
  const a = toLab(own), f = (c: RGB) => { const l = toLab(c); return Math.hypot(l[1] - a[1], l[2] - a[2]) - 0.6 * Math.abs(l[0] - a[0]) }
  return scheme(e).reduce((p, q) => (f(q) > f(p) ? q : p))
}

/* ------------------------------------------------------------------ solids */

/** Anything round or soft: a ball, a pebble, a fruit without a name. Modelled in four tones that follow its edge. */
function pebble(e: Easel, o: SceneObject, s: Shape, c: RGB, im: number, foot: number | null, polished = false, few = false) {
  const L = lamp(e), part = e.part(), R = s.R, r = dice(e, o), b = o.box
  if (foot !== null) floorShadow(e, s.p, foot, im)
  const bounce = mix(tone(e, c, -0.35), floor(e, b.y + b.h), 0.3 * im)
  const lay = (p: ArrayLike<number>, a: RGB, z: RGB, detail = 0.35) => e.fill({ paths: [path(p)], color: a, color2: z, grad: [s.cx + L.x * R, s.cy + L.y * R, s.cx - L.x * R, s.cy - L.y * R], mat: Material.object, bulge: 0.85, detail, part, flow: { mode: 'contour', force: 0.9 } })
  lay(s.p, tone(e, c, 0.1), mix(tone(e, c, -0.3), bounce, im))
  if (R < 14 || im <= 0) return
  if (few) return lay(shrink(s, L, (f) => im * (0.1 + 0.5 * ramp(0.8, -0.8, f))), tone(e, c, 0.5), tone(e, c, -0.1))
  lay(shrink(s, L, (f) => im * 0.17 * ramp(0.2, -0.7, f)), tone(e, c, 0.1), tone(e, c, -0.9))
  lay(shrink(s, L, (f) => im * 0.62 * ramp(0.8, -0.9, f)), tone(e, c, 0.2), tone(e, c, -0.25))
  lay(shrink(s, L, (f) => im * (0.08 + 0.92 * ramp(1, -0.7, f))), tone(e, c, 0.65), tone(e, c, 0.15), 0.45)
  if (R < 34) return
  if (!polished && r(2) < 0.72 && isPlain(e, o)) {
    // a pale vein runs round it, as on a stone from the beach; now and then two
    const v = spindle(s.p, (r(3) - 0.5) * 1.1, 1), pale = mix(c, e.role('snow'), 0.4), lower = 0.5 + 0.22 * r(4)
    for (const [t, k] of r(2) < 0.24 ? [[lower, 0.035], [lower - 0.13, 0.018]] as const : [[lower, 0.05 + 0.05 * r(5)]] as const) {
      const up = v.ring(t - k * im, -1, 1, 0.2), low = v.ring(t + k * im, -1, 1, 0.2)
      if ([4, 8, 12, 16, 20].every((j) => within(s.p, up[j]!, up[j + 1]!))) lay([...up, ...reversed(low)], tone(e, pale, 0.35), tone(e, pale, -0.75), 0.65)
    }
  }
  // the window it was painted beside
  const a = Math.atan2(L.y, L.x) + Math.PI / 2, glint = (x: number, y: number, k: number) => { if (within(s.p, x, y)) lay(ellipse(x, y, R * 0.2 * k * im, R * 0.1 * k * im, a, 14), mix(tone(e, c, 1), e.role('snow'), 0.7 * im), mix(tone(e, c, 0.8), e.role('snow'), 0.4 * im), 0.8) }
  if (polished) { glint(b.x + b.w * (L.side < 0 ? 0.24 : 0.76), b.y + b.h * 0.2, 1.1); glint(b.x + b.w * (L.side < 0 ? 0.7 : 0.3), b.y + b.h * 0.17, 0.7) } else glint(s.cx + L.x * R * 0.56, s.cy + L.y * R * 0.56, 1)
}

/** Four corners on a level base: a block, seen a little from above, its far side in shade. */
function block(e: Easel, o: SceneObject, s: Shape, q: number[], c: RGB, im: number, i: number, foot: number | null) {
  const L = lamp(e), [ax, ay, bx, by, cx, cy, dx, dy] = ordered(q), w = (bx - ax + cx - dx) / 2, h = (dy - ay + cy - by) / 2, r = dice(e, o)
  const d = Math.min(w, h, 170) * 0.36 * im, away = -L.side, above = outdoors(e) ? ay > e.ground.y - h * 0.3 : true
  const up = above ? -0.55 : 0.12, far = (x: number, y: number, k = 1): [number, number] => [x + away * d * k, y + d * up * k]
  const [nx0, ny0, nx1, ny1] = away > 0 ? [bx, by, cx, cy] : [ax, ay, dx, dy], [fx0, fy0] = far(nx0, ny0), [fx1, fy1] = far(nx1, ny1, 0.95), back = far(away > 0 ? ax : bx, away > 0 ? ay : by, 0.95)
  const flow = (a: number): Flow => ({ mode: 'angle', at: [a], force: 0.8 })
  if (foot !== null) floorShadow(e, d > 1 ? path(away > 0 ? [ax, ay, ...back, fx0, fy0, fx1, fy1, cx, cy, dx, dy] : [bx, by, cx, cy, dx, dy, fx1, fy1, fx0, fy0, ...back]) : s.p, foot, im)
  if (d > 1.5) {
    e.fill({ paths: [path([nx0, ny0, fx0, fy0, fx1, fy1, nx1, ny1])], color: tone(e, c, -0.85), color2: mix(tone(e, c, -0.65), floor(e, cy), 0.3), grad: [0, ny0, 0, ny1], mat: Material.object, detail: 0.4, flow: flow(Math.PI / 2 - 0.1 * away) })
    if (above) e.fill({ paths: [path([ax, ay, ...(away > 0 ? [...back, fx0, fy0] : [fx0, fy0, ...back]), bx, by])], color: tone(e, c, 0.85), color2: tone(e, c, 0.6), grad: [ax, ay, bx, by], mat: Material.object, detail: 0.45, flow: flow(-0.5 * away) })
  }
  e.fill({ paths: [s.p], color: tone(e, c, 0.25), color2: tone(e, c, -0.25), grad: [L.side < 0 ? ax : bx, ay, L.side < 0 ? cx : dx, cy], mat: Material.object, bulge: 0.1, detail: 0.35, flow: flow(Math.PI / 2 + 0.35 * away) })
  if (d > 9 && r(2) < 0.6 && isPlain(e, o)) {
    // the vein goes round the corner with the stone
    const t0 = 0.3 + 0.4 * r(3), t1 = clamp(t0 + (r(4) - 0.5) * 0.5, 0.18, 0.85), k = 0.03 + 0.03 * r(5), pale = mix(c, e.role('snow'), 0.4), on = (t: number, u: number): [number, number] => [lerp(lerp(ax, bx, u), lerp(dx, cx, u), t), lerp(lerp(ay, by, u), lerp(dy, cy, u), t)]
    const u1 = away > 0 ? 1 : 0, m = (t0 + t1) / 2 + 0.03, turn: [number, number] = [lerp(nx0, nx1, t1), lerp(ny0, ny1, t1)], end = clamp(t1 - 0.12 * (r(6) - 0.2), 0.1, 0.9)
    e.fill({ paths: [path([...on(t0 - k, 1 - u1), ...on(m - k * 1.3, 0.5), ...on(t1 - k, u1), ...on(t1 + k, u1), ...on(m + k * 0.7, 0.5), ...on(t0 + k, 1 - u1)])], color: tone(e, pale, 0.25), color2: tone(e, pale, -0.15), grad: [ax, ay, cx, cy], mat: Material.object, detail: 0.7, flow: flow(Math.atan2(turn[1] - on(t0, 1 - u1)[1], turn[0] - on(t0, 1 - u1)[0])) })
    e.fill({ paths: [path([lerp(nx0, nx1, t1 - k), lerp(ny0, ny1, t1 - k), lerp(fx0, fx1, end - k), lerp(fy0, fy1, end - k), lerp(fx0, fx1, end + k), lerp(fy0, fy1, end + k), lerp(nx0, nx1, t1 + k), lerp(ny0, ny1, t1 + k)])], color: tone(e, pale, -0.8), mat: Material.object, detail: 0.7, flow: flow(0) })
  }
  if (d > 6) {
    const far = resample(path(away > 0 ? [ax, ay, ...back, fx0, fy0, fx1, fy1, nx1, ny1] : [nx1, ny1, fx1, fy1, fx0, fy0, ...back, bx, by]), 12), n = far.length / 2
    seen(e, i, { pts: far, press: Float32Array.from({ length: n }, (_, k) => lerp(0.35, 1, away > 0 ? k / n : 1 - k / n)), width: clamp(s.R * 0.06, 3, 7), color: e.look.contour(c, e.scene.night), alpha: ramp(6, 16, d) })
  }
}

/** Three corners on a level base: a pyramid, one face to the light and one from it. */
function pyramid(e: Easel, o: SceneObject, s: Shape, q: number[], c: RGB, im: number, foot: number | null) {
  const L = lamp(e), [tx, ty, rx, ry, fx, fy, lx, ly] = q as [number, number, number, number, number, number, number, number]
  if (foot !== null) floorShadow(e, s.p, foot, im)
  const face = (p: number[], a: RGB, z: RGB, at: number) => e.fill({ paths: [path(p)], color: a, color2: z, grad: [tx, ty, fx, fy], mat: Material.object, bulge: 0.08, detail: 0.4, flow: { mode: 'angle', at: [at], force: 0.85 } })
  e.fill({ paths: [s.p], color: tone(e, c, 0.1), color2: tone(e, c, -0.2), grad: [lx, ty, rx, ry], mat: Material.object, bulge: 0.2, detail: 0.4, flow: { mode: 'contour', force: 0.8 } })
  if (im < 0.02) return
  const a = Math.atan2(fy - ty, fx - tx), left = L.side < 0, r = dice(e, o)
  face([tx, ty, fx, fy, left ? lx : rx, left ? ly : ry], tone(e, c, 0.7 * im), tone(e, c, 0.2 * im), a - 0.25 * L.side)
  face([tx, ty, left ? rx : lx, left ? ry : ly, fx, fy], tone(e, c, -0.75 * im), mix(tone(e, c, -0.75 * im), floor(e, fy), 0.25 * im), a + 0.25 * L.side)
  if (s.R > 30 && r(2) < 0.6 && isPlain(e, o)) {
    const t = 0.52 + 0.25 * r(3), k = (0.035 + 0.03 * r(4)) * im, pale = mix(c, e.role('snow'), 0.4), at = (x: number, y: number, v: number): [number, number] => [lerp(tx, x, v), lerp(ty, y, v)]
    const [ax, ay, bx, by] = left ? [lx, ly, rx, ry] : [rx, ry, lx, ly]
    face([...at(ax, ay, t - k), ...at(fx, fy, t - k), ...at(fx, fy, t + k), ...at(ax, ay, t + k)], tone(e, pale, 0.4), tone(e, pale, 0.2), 0.1)
    face([...at(bx, by, t - k), ...at(fx, fy, t - k), ...at(fx, fy, t + k), ...at(bx, by, t + k)], tone(e, pale, -0.75), tone(e, pale, -0.75), -0.1)
  }
}

/** The near corner of a pyramid's base comes a little toward us. */
function withFront(e: Easel, q: number[], im: number): number[] {
  const [tx, ty, rx, ry, lx, ly] = peaked(q), f = lamp(e).side < 0 ? 0.64 : 0.36
  return [tx, ty, rx, ry, lerp(lx, rx, f), lerp(ly, ry, f) + (rx - lx) * 0.075 * im, lx, ly]
}

/** Any other straight-sided shape: a cut stone with a table and a facet to every side. A star needs no table. */
function gem(e: Easel, o: SceneObject, s: Shape, q: number[], c: RGB, im: number, foot: number | null, bevel = 0.5) {
  const L = lamp(e), n = q.length / 2, r = dice(e, o)
  if (foot !== null) floorShadow(e, s.p, foot, im)
  e.fill({ paths: [s.p], color: tone(e, c, 0.05), mat: Material.object, bulge: 0.15, detail: 0.4, flow: { mode: 'contour', force: 0.8 } })
  if (im < 0.02) return
  let bends = 0
  for (let j = 0; j < n; j++) { const a = ((j + n - 1) % n) * 2, b = j * 2, d = ((j + 1) % n) * 2; if (((q[b]! - q[a]!) * (q[d + 1]! - q[b + 1]!) - (q[b + 1]! - q[a + 1]!) * (q[d]! - q[b]!)) * s.way < 0) bends++ }
  const star = bends >= 3 && bends * 2 >= n - 1, table: number[] = []
  for (let j = 0; j < n; j++) {
    let at = 0, best = 1e9
    for (let k = 0; k < s.nx.length; k++) { const d = Math.hypot(s.p[k * 2]! - q[j * 2]!, s.p[k * 2 + 1]! - q[j * 2 + 1]!); if (d < best) { best = d; at = k } }
    const v = (star ? 1 : bevel * (1 + (r(j + 10) - 0.5) * 0.32)) * im, x = star ? s.cx : lerp(s.core[at * 2]!, s.cx, 0.4) + L.x * s.R * 0.4 * bevel, y = star ? s.cy : lerp(s.core[at * 2 + 1]!, s.cy, 0.4) + L.y * s.R * 0.4 * bevel
    table.push(lerp(q[j * 2]!, x, v), lerp(q[j * 2 + 1]!, y, v))
  }
  for (let j = 0; j < n; j++) {
    const a = j * 2, b = ((j + 1) % n) * 2, ex = q[b]! - q[a]!, ey = q[b + 1]! - q[a + 1]!, l = Math.hypot(ex, ey) || 1, f = ((s.way * ey) / l) * L.x + ((-s.way * ex) / l) * L.y, t = (f > 0 ? 0.8 : 0.95) * f * im
    e.fill({ paths: [path([q[a]!, q[a + 1]!, q[b]!, q[b + 1]!, table[b]!, table[b + 1]!, table[a]!, table[a + 1]!])], color: tone(e, c, t + 0.08), color2: tone(e, c, t - 0.14), grad: [q[a]!, q[a + 1]!, table[b]!, table[b + 1]!], mat: Material.object, detail: 0.45, flow: { mode: 'angle', at: [Math.atan2(ey, ex) + 0.5], force: 0.85 } })
  }
  if (!star) e.fill({ paths: [path(table)], color: tone(e, c, 0.55 * im), color2: tone(e, c, 0), grad: [s.cx + L.x * s.R * 0.6, s.cy + L.y * s.R * 0.6, s.cx - L.x * s.R * 0.5, s.cy - L.y * s.R * 0.5], mat: Material.object, bulge: 0.08, detail: 0.4, flow: { mode: 'angle', at: [Math.atan2(L.y, L.x) + 0.4], force: 0.8 } })
}

/** A straight-sided part of something larger: a board with its edges planed off. */
function slab(e: Easel, o: SceneObject, s: Shape, q: number[], c: RGB, im: number) { gem(e, o, s, q, c, im, null, clamp(9 / s.R, 0.13, 0.3)) }

/** The line round a solid: thin where light falls on it, heavy where it turns away. `way` -1 for a hollow. */
function contour(e: Easel, s: Shape, c: RGB, i: number, way = 1, joined = false) {
  const L = lamp(e), n = s.nx.length, press = new Float32Array(n + 1)
  for (let k = 0; k <= n; k++) { const j = k % n; press[k] = 0.76 - 0.34 * way * (s.nx[j]! * L.x + s.ny[j]! * L.y) }
  seen(e, i, { pts: loop(s.p), from: loop(s.drawn), press, width: clamp(s.R * 0.075, 3.5, joined ? 6 : 9), color: e.look.contour(c, e.scene.night), closed: true }, joined)
}

/** A contour is hidden where a nearer solid stands in front of it. */
function seen(e: Easel, i: number, l: { pts: Path; from?: Path; press: Float32Array; width: number; color: RGB; closed?: boolean; alpha?: number }, joined = false) {
  const me = e.scene.objects[i]!, b = box(l.pts), n = l.pts.length / 2, g = gathering(e), mine = g.things.get(me)
  const front = g.host.has(me) ? [] : e.scene.objects.filter((q, j) => q.box.x < b.x + b.w && q.box.x + q.box.w > b.x && q.box.y < b.y + b.h && q.box.y + q.box.h > b.y && (q.z > me.z || (q.z === me.z && j > i)) && (q.kind === 'form' || q.kind === 'heart') && q.outline && !(joined && mine && g.things.get(q) === mine) && !g.host.has(q) && !g.frames.has(q))
  if (!front.length) return e.line({ ...l, object: i })
  const hid = new Uint8Array(n)
  for (let k = 0; k < n; k++) for (const q of front) if (within(q.outline!, l.pts[k * 2]!, l.pts[k * 2 + 1]!)) { hid[k] = 1; break }
  for (let a = 0; a < n; a++) {
    if (hid[a]) continue
    let z = a
    while (z < n - 1 && !hid[z + 1]) z++
    if (z > a) e.line({ ...l, pts: l.pts.slice(a * 2, z * 2 + 2), from: l.from?.slice(a * 2, z * 2 + 2), press: l.press.slice(a, z + 1), closed: l.closed && a === 0 && z === n - 1, object: i })
    a = z
  }
}

/* ================================================================== the workshop */

/** 0..1: how far an invented detail has arrived at this imagination. Grow or tint things by it, never switch. Where a visitor starts (0.8) all of them are there: nothing hangs in the air half painted. */
export const arrive = (e: Easel, from: number, to = from + 0.25) => { const late = Math.max(0, to - 0.77); return ramp(from - late, to - late, e.scene.imagination) }

export const ramp = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t
export const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v)
export const reversed = (p: ArrayLike<number>): number[] => { const out: number[] = []; for (let k = p.length - 2; k >= 0; k -= 2) out.push(p[k]!, p[k + 1]!); return out }

/** Chance that belongs to one thing: slot in, 0..1 out. Seeded by where its first stroke began, so it never jumps. */
export function dice(e: Easel, o: SceneObject): (slot: number) => number {
  const s = e.scene.strokes[o.strokes[0]!], x = s ? s.raw[0]! : o.box.x, y = s ? s.raw[1]! : o.box.y
  let n = Math.imul(Math.round(x / 2), 73856093) ^ Math.imul(Math.round(y / 2), 19349663) ^ Math.imul(e.scene.seed | 0, 83492791)
  for (let k = 0; k < o.kind.length; k++) n = Math.imul(n ^ o.kind.charCodeAt(k), 16777619)
  return (slot) => {
    let t = (n + Math.imul(slot + 1, 0x6d2b79f5)) | 0
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Where the light comes from, on the board. side: -1 lit from the left, 1 from the right. */
export function lamp(e: Easel) {
  const [kx, ky, kz] = e.scene.key, m = Math.hypot(kx, ky) || 1
  return { x: kx / m, y: ky / m, side: kx <= 0 ? -1 : 1, flat: m / Math.max(0.2, kz) }
}
export type Lamp = ReturnType<typeof lamp>

/** The same paint turned toward the light (t up to 1) or away from it (down to -1). */
export const tone = (e: Easel, c: RGB, t: number): RGB => (t >= 0 ? shade(mix(c, e.role('sunGlow'), 0.1 * t), 0.14 * t) : mix(shade(c, 0.12 * t), e.role('shadow'), -0.4 * t))

/** What a thing at height y stands on, as a colour to throw shadows on and to bounce light from. */
export const floor = (e: Easel, y: number): RGB => (e.scene.mood === 'still' && y < e.ground.y ? e.behind(y) : e.land(y))

/** In a landscape, whatever ends above the horizon hangs in the air. */
export const afloat = (e: Easel, foot: number) => outdoors(e) && foot < e.ground.y - 6

/** The silhouette itself (or several that belong together), laid down on the floor away from the light and fading as it goes. */
export function floorShadow(e: Easel, shape: ArrayLike<number> | ArrayLike<number>[], foot: number, amount = 1) {
  if (amount <= 0.01 || afloat(e, foot)) return
  const all = (Array.isArray(shape) && typeof shape[0] !== 'number' ? shape : [shape]) as ArrayLike<number>[], L = lamp(e), g = floor(e, foot), dark = mix(g, e.role('shadow'), 0.62 * amount), b = all.map(box).reduce(round), sx = clamp(-L.x * L.flat * 0.9, -1.1, 1.1), sy = 0.2, mx = b.x + b.w / 2
  const lay = (grow: number, c: RGB, z: RGB) => {
    const paths = all.map((p) => { const out: number[] = []; for (let k = 0; k < p.length; k += 2) { const up = foot - p[k + 1]!; out.push(mx + (p[k]! - mx) * (1 + grow) + sx * up, foot + 3 - up * sy + grow * b.w * 0.1) } return oneWay(out) })
    e.shade({ paths, color: c, color2: z, grad: [mx, foot, mx + sx * b.h * 1.05, foot - b.h * sy], mat: Material.shadow, detail: 0.35, flow: { mode: 'angle', at: [Math.atan2(-sy, sx)], force: 0.7 } })
  }
  lay(0.12, mix(g, dark, 0.45), mix(g, dark, 0.08))
  lay(0, dark, mix(g, dark, 0.35))
}

/** Does a stroke run along this edge? Then the edge already shows it. */
export function along(s: CleanStroke, edge: ArrayLike<number>, tol: number): boolean {
  const n = s.pts.length / 2, m = Math.min(12, n)
  let hit = 0
  for (let k = 0; k < m; k++) { const j = Math.round((k / Math.max(1, m - 1)) * (n - 1)) * 2; if (toPolygon(edge, s.pts[j]!, s.pts[j + 1]!)[2] < tol) hit++ }
  return hit >= m * 0.85
}

/** Straight sides as a practised hand rules them: corners exact, each side bowed by a hair. */
export function ruled(q: ArrayLike<number>, r: (slot: number) => number, slot: number, closed = true, give = 0.012): number[] {
  const n = q.length / 2, out: number[] = []
  for (let k = 0; k < (closed ? n : n - 1); k++) {
    const a = k * 2, b = ((k + 1) % n) * 2, dx = q[b]! - q[a]!, dy = q[b + 1]! - q[a + 1]!, l = Math.hypot(dx, dy)
    out.push(q[a]!, q[a + 1]!)
    if (l < 26) continue
    const bow = clamp((r(slot + k) - 0.5) * 2 * give * l, -5, 5) / l, turn = ((r(slot + k + 40) - 0.5) * give * l) / l
    for (let j = 1; j < 4; j++) { const t = j / 4, s = Math.sin(Math.PI * t) * bow + Math.sin(2 * Math.PI * t) * turn; out.push(q[a]! + dx * t - dy * s, q[a + 1]! + dy * t + dx * s) }
  }
  if (!closed) out.push(q[n * 2 - 2]!, q[n * 2 - 1]!)
  return out
}

/** A band along a line: w wide, or as wide as w(t) says on the way from 0 to 1; moved sideways by `shift`. */
export function band(p: ArrayLike<number>, w: number | ((t: number) => number), shift = 0): number[] {
  const n = p.length / 2, left: number[] = [], right: number[] = []
  for (let k = 0; k < n; k++) {
    const a = Math.max(0, k - 1) * 2, b = Math.min(n - 1, k + 1) * 2, c = k * 2
    let ax = p[c]! - p[a]!, ay = p[c + 1]! - p[a + 1]!, bx = p[b]! - p[c]!, by = p[b + 1]! - p[c + 1]!
    const la = Math.hypot(ax, ay) || 1, lb = Math.hypot(bx, by) || 1
    if (k === 0) { ax = bx; ay = by } else { ax /= la; ay /= la }
    if (k === n - 1) { bx = ax; by = ay } else { bx /= lb; by /= lb }
    if (k === 0) { ax = bx; ay = by }
    let nx = -(ay + by), ny = ax + bx
    const l = Math.hypot(nx, ny) || 1
    nx /= l; ny /= l
    const m = Math.min(1.7, 1 / Math.max(0.3, Math.abs(nx * -by + ny * bx))), h = (typeof w === 'number' ? w : w(k / (n - 1))) / 2
    left.push(p[c]! + nx * (shift + h) * m, p[c + 1]! + ny * (shift + h) * m); right.push(p[c]! + nx * (shift - h) * m, p[c + 1]! + ny * (shift - h) * m)
  }
  return [...left, ...reversed(right)]
}

/** Their colour for this part if they gave it one, the colour of the whole when nobody said which part is which, else the artist's. */
export function hueOf(e: Easel, o: SceneObject, r: Role, part: string, main = false): RGB {
  let known = false
  for (const k of o.strokes) { const s = e.scene.strokes[k]!; if (s.role !== part) continue; known = true; if (!s.neutral) return e.tinted(s.color) }
  return main && !known && o.tint ? e.tinted(o.tint) : e.role(r)
}

/** An invented thing arriving: from the colour behind it to its own. */
export const come = (behind: RGB, c: RGB, g: number): RGB => (g >= 1 ? c : mix(behind, c, g))

/** A small mark that goes round something, even if its ends do not meet. */
export function ringlike(s: CleanStroke): boolean {
  if (s.closed) return true
  const p = s.pts, n = p.length, m = Math.max(s.box.w, s.box.h)
  let l = 0
  for (let k = 2; k < n; k += 2) l += Math.hypot(p[k]! - p[k - 2]!, p[k + 1]! - p[k - 1]!)
  return l > 2 * m && Math.hypot(p[0]! - p[n - 2]!, p[1]! - p[n - 1]!) < m * 0.6 && Math.min(s.box.w, s.box.h) > m * 0.4
}

/** What a thing may say about its leftovers: strokes it has moved on purpose, and what loose ends beside it are made of. */
export interface Leftovers { moved?: (stroke: number, s: CleanStroke) => boolean; /** rope of this colour instead of rods */ cord?: RGB }

/** Does anything painted so far stand for this stroke: a shape or line of its size in about its place, or one that runs along it? */
function shown(e: Easel, o: SceneObject, i: number): (s: CleanStroke) => boolean {
  const big = diag(o.box), tol = clamp(big * 0.035, 8, 22), air = new Set<number>([Material.shadow, Material.sky, Material.ground])
  let made: { p: ArrayLike<number>; b: Box; d: number; round: boolean }[] | null = null
  const all = () => {
    if (made) return made
    made = []
    for (let q = e.fills.length - 1; q >= 0; q--) { const f = e.fills[q]!; if (f.object !== undefined && f.object !== i) break; if (!air.has(f.mat)) for (const p of f.paths) if (p.length > 3) { const b = box(p); made.push({ p, b, d: diag(b), round: true }) } }
    for (let q = e.lines.length - 1; q >= 0; q--) { const l = e.lines[q]!; if (l.object !== i) break; if (l.pts.length > 3) { const b = box(l.pts); made.push({ p: l.pts, b, d: diag(b), round: !!l.closed }) } }
    return made
  }
  return (s) => {
    const p = s.pts, n = p.length / 2, b = s.box, d = diag(b), x = b.x + b.w / 2, y = b.y + b.h / 2, list = all()
    for (const m of list) if (m.d > d * 0.6 && m.d < d * 1.7 + 6 && Math.hypot(m.b.x + m.b.w / 2 - x, m.b.y + m.b.h / 2 - y) < Math.min(b.w, b.h) * 0.25 + d * 0.1 + tol && Math.abs(m.b.w - b.w) < d * 0.42 + 5 && Math.abs(m.b.h - b.h) < d * 0.42 + 5) return true
    const step = Math.max(1, Math.floor(n / 12))
    let near = 0, count = 0, last: ArrayLike<number> | null = null
    for (let k = 0; k < n; k += step) {
      count++
      const px = p[k * 2]!, py = p[k * 2 + 1]!, a = Math.max(0, k - 2) * 2, z = Math.min(n - 1, k + 2) * 2, ux = p[z]! - p[a]!, uy = p[z + 1]! - p[a + 1]!, ul = Math.hypot(ux, uy) || 1
      const along = (q: ArrayLike<number>, round: boolean) => { const c = q.length; for (let j = round ? 0 : 2, v = round ? c - 2 : 0; j < c; v = j, j += 2) { const ax = q[v]!, ay = q[v + 1]!, dx = q[j]! - ax, dy = q[j + 1]! - ay; if (Math.max(ax, ax + dx) < px - tol || Math.min(ax, ax + dx) > px + tol || Math.max(ay, ay + dy) < py - tol || Math.min(ay, ay + dy) > py + tol || Math.abs(dx * ux + dy * uy) < 0.7 * ul * Math.hypot(dx, dy)) continue; const t = clamp(((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1), 0, 1); if (Math.hypot(px - ax - dx * t, py - ay - dy * t) < tol) return true } return false }
      if (last && along(last, true)) { near++; continue }
      for (const m of list) if (px > m.b.x - tol && px < m.b.x + m.b.w + tol && py > m.b.y - tol && py < m.b.y + m.b.h + tol && along(m.p, m.round)) { near++; last = m.round ? m.p : null; break }
    }
    return near > count * 0.3
  }
}

/**
 * What no part of the thing explains must still show, but never as a wire. Lying on the thing it is a joint or a seam in
 * it; beside it, a closed shape is a piece of its own and an open line a rod of the same stuff.
 */
export function rest(e: Easel, o: SceneObject, i: number, c: RGB, used: (stroke: number, s: CleanStroke) => boolean, how: Leftovers = {}) {
  // a stroke can be taken for a part that was never painted: somebody drew it, so it has to be somewhere
  const seen = shown(e, o, i), left = o.strokes.map((k) => ({ k, s: e.scene.strokes[k]! })).filter(({ k, s }) => s.thin && s.tool !== 'eraser' && (!used(k, s) || !(how.moved?.(k, s) || seen(s))))
  if (!left.length) return
  const im = arrive(e, 0.05, 0.5), big = diag(o.box), tol = clamp(Math.min(o.box.w, o.box.h) * 0.07, 6, 15), air = new Set<number>([Material.shadow, Material.cloud, Material.light, Material.sky, Material.water, Material.ground])
  // the large shapes of this thing, as painted so far; what reaches far beyond it is the country behind
  const w0 = o.box.w * 0.35 + 24, h0 = o.box.h * 0.35 + 24, inHouse = (b: Box) => b.x > o.box.x - w0 && b.y > o.box.y - h0 && b.x + b.w < o.box.x + o.box.w + w0 && b.y + b.h < o.box.y + o.box.h + h0
  const mine: { p: ArrayLike<number>; b: Box }[] = []
  for (let q = e.fills.length - 1; q >= 0; q--) {
    const f = e.fills[q]!
    if (f.object !== undefined && f.object !== i) break
    if (!air.has(f.mat)) for (const p of f.paths) if (p.length > 5) { const b = box(p); if (diag(b) > big * 0.16 && inHouse(b)) mine.push({ p, b }) }
  }
  mine.sort((p, q) => q.b.w * q.b.h - p.b.w * p.b.h); mine.length = Math.min(mine.length, 12)
  const covered = (x: number, y: number) => mine.some(({ p, b }) => x > b.x - tol && x < b.x + b.w + tol && y > b.y - tol && y < b.y + b.h + tol && (within(p, x, y) || toPolygon(p, x, y)[2] < tol))
  const looks = left.length > 150 ? 2 : 8
  for (const { s } of left) {
    const n = s.pts.length / 2, d = diag(s.box), dye = s.neutral ? null : e.tinted(s.color)
    let on_ = 0
    for (let j = 0; j <= looks; j++) { const at = Math.round((j / looks) * (n - 1)) * 2; if (covered(s.pts[at]!, s.pts[at + 1]!)) on_++ }
    if (on_ > looks * 0.75 || d < Math.max(12, big * 0.036) || n < 3) { e.line({ pts: s.pts, from: s.raw, press: s.press, width: clamp(s.size * 0.7, 2.8, 4.8), color: dye ? shade(dye, -0.1) : tone(e, c, -1.15), closed: s.closed, role: 'detail', object: i }); continue }
    if (how.cord && !s.closed) { e.line({ pts: s.pts, from: s.raw, press: s.press, width: clamp(s.size * 0.6, 2.6, 4.2), color: dye ?? how.cord, role: 'detail', object: i }); continue }
    const col = dye ?? tone(e, c, 0.05), w = lerp(clamp(s.size, 3, 9), clamp(big * 0.02, 5, 12), im)
    if (ringlike(s) && s.box.w > 10 && s.box.h > 10) {
      const L = lamp(e), q = s.box, side = L.side < 0
      e.fill({ paths: [s.pts], color: tone(e, col, 0.5 * im), color2: tone(e, col, -0.6 * im), grad: [side ? q.x : q.x + q.w, q.y, side ? q.x + q.w : q.x, q.y + q.h], mat: Material.object, bulge: 0.55 * im, detail: 0.6 })
      e.line({ pts: s.pts, from: s.raw, press: s.press, width: clamp(d * 0.03, 3, 5.5), color: e.look.contour(col, e.scene.night), closed: true, object: i })
    } else rod(e, i, Array.from(resample(s.pts, Math.max(8, runOf(s.pts) / 24))), w, col, im, 0.8, 0.8)
  }
}

/* ---------------------------------------------------------------- reading an outline */

export interface Shape {
  /** the outline, evenly spaced; it may be settled into the shape it was meant to be */
  p: Path
  /** the same points as the visitor drew them */
  drawn: Path
  /** outward normals, softened */
  nx: Float32Array
  ny: Float32Array
  /** for every point, the middle of the shape straight in from it */
  core: Float32Array
  /** 1 or -1: which way round it was drawn */
  way: number
  area: number
  cx: number
  cy: number
  /** radius of a ball of the same area */
  R: number
  /** 1 for a circle, 0.79 for a square, 0.6 for a triangle */
  round: number
  /** largest triangle and quadrilateral it holds, and its area, each over its hull: these name a figure however shaky */
  tri: number
  quad: number
  solid: number
}

/**
 * What an outline comes to is worked out once, for as long as its stroke is there: of the thousand shapes on a full board
 * only one is ever new. Whoever asks may let its copy settle, which writes into these three lists.
 */
const own = (s: Shape): Shape => ({ ...s, nx: s.nx.slice(), ny: s.ny.slice(), core: s.core.slice() })
const shapes = new WeakMap<Path, Map<number, Shape>>(), figures = new WeakMap<Path, { q: number[] | null }>(), settled = new WeakMap<Path, { q: number[] | null; t: number; s: Shape }>()

export function shapeOf(outline: Path, n = 56): Shape {
  let all = shapes.get(outline)
  if (!all) shapes.set(outline, all = new Map())
  let s = all.get(n)
  if (!s) all.set(n, s = taken(outline, n))
  return own(s)
}

function taken(outline: Path, n: number): Shape {
  let per = 0
  for (let k = 0; k < outline.length; k += 2) { const q = (k + 2) % outline.length; per += Math.hypot(outline[q]! - outline[k]!, outline[q + 1]! - outline[k + 1]!) }
  const ring = resample(outline, per / n, true), m = ring.length / 2 - 1, p = ring.slice(0, m * 2)
  const s: Shape = { p, drawn: p, nx: new Float32Array(m), ny: new Float32Array(m), core: new Float32Array(m * 2), way: 1, area: 1, cx: 0, cy: 0, R: 1, round: 1, tri: 0, quad: 0, solid: 1 }
  measure(s)
  s.round = (4 * Math.PI * s.area) / (per * per)
  // every other point is plenty
  const q = Math.floor(m / 2), cross = (a: number, b: number, c: number) => (p[b * 4]! - p[a * 4]!) * (p[c * 4 + 1]! - p[a * 4 + 1]!) - (p[c * 4]! - p[a * 4]!) * (p[b * 4 + 1]! - p[a * 4 + 1]!)
  let tri = 0, quad = 0
  for (let a = 0; a < q; a++) for (let b = a + 1; b < q; b++) {
    let hi = 0, lo = 0
    for (let c = 0; c < q; c++) { const v = cross(a, b, c); if (v > hi) hi = v; else if (v < lo) lo = v }
    tri = Math.max(tri, hi, -lo); quad = Math.max(quad, hi - lo)
  }
  const order = Array.from({ length: q }, (_, k) => k).sort((a, b) => p[a * 4]! - p[b * 4]! || p[a * 4 + 1]! - p[b * 4 + 1]!), hull: number[] = []
  for (const way of [order, order.slice().reverse()]) { const from = hull.length; for (const k of way) { while (hull.length >= from + 2 && cross(hull[hull.length - 2]!, hull[hull.length - 1]!, k) <= 0) hull.pop(); hull.push(k) } hull.pop() }
  let round = 1e-6
  for (let k = 1; k < hull.length - 1; k++) round += cross(hull[0]!, hull[k]!, hull[k + 1]!)
  s.tri = tri / round; s.quad = quad / round; s.solid = Math.min(1, (2 * s.area) / round)
  return s
}

/** Normals, middle and size, again after the outline has moved. */
function measure(s: Shape) {
  const { p, nx, ny, core } = s, m = nx.length
  let area = 0, cx = 0, cy = 0
  for (let k = 0; k < m; k++) { const q = (k + 1) % m, w = p[k * 2]! * p[q * 2 + 1]! - p[q * 2]! * p[k * 2 + 1]!; area += w; cx += (p[k * 2]! + p[q * 2]!) * w; cy += (p[k * 2 + 1]! + p[q * 2 + 1]!) * w }
  const way = area < 0 ? -1 : 1
  s.way = way
  s.area = Math.max(1, Math.abs(area / 2))
  s.cx = (way * cx) / (6 * s.area); s.cy = (way * cy) / (6 * s.area); s.R = Math.sqrt(s.area / Math.PI)
  for (let k = 0; k < m; k++) {
    const a = ((k - 2 + m) % m) * 2, b = ((k + 2) % m) * 2, dx = p[b]! - p[a]!, dy = p[b + 1]! - p[a + 1]!, l = Math.hypot(dx, dy) || 1
    nx[k] = (way * dy) / l; ny[k] = (-way * dx) / l
  }
  for (let k = 0; k < m; k++) {
    const ox = p[k * 2]!, oy = p[k * 2 + 1]!, dx = -nx[k]!, dy = -ny[k]!
    let near = 1e9, ax = p[0]! - ox, ay = p[1]! - oy, sa = ax * dy - ay * dx
    for (let q = 0; q < m; q++) { // where a side ends the next begins, so each corner is asked once on which side of the ray it lies
      const r = q + 1 === m ? 0 : q + 1, bx = p[r * 2]! - ox, by = p[r * 2 + 1]! - oy, sb = bx * dy - by * dx
      if (sa > 0 !== sb > 0 && q !== k && r !== k) {
        const t = sa / (sa - sb), d = (ax + (bx - ax) * t) * dx + (ay + (by - ay) * t) * dy
        if (d > 1 && d < near) near = d
      }
      ax = bx; ay = by; sa = sb
    }
    if (near > 1e8) near = 0
    core[k * 2] = ox + (dx * near) / 2; core[k * 2 + 1] = oy + (dy * near) / 2
  }
  // the middle line wanders at corners: let neighbours agree
  for (let round = 0; round < 3; round++) for (let a = 0; a < 2; a++) {
    const old = core.slice()
    let sum = 0
    for (let k = -4; k <= 4; k++) sum += old[((k + m) % m) * 2 + a]!
    for (let k = 0; k < m; k++) { core[k * 2 + a] = sum / 9; sum += old[((k + 5) % m) * 2 + a]! - old[((k - 4 + m) % m) * 2 + a]! }
  }
}

/** The outline drawn in toward its middle, by an amount that depends on how squarely it faces the light (1 to -1). */
export function shrink(s: Shape, L: { x: number; y: number }, by: (facing: number) => number): number[] {
  const n = s.nx.length, out: number[] = new Array(n * 2)
  for (let k = 0; k < n; k++) {
    const t = by(s.nx[k]! * L.x + s.ny[k]! * L.y)
    out[k * 2] = lerp(s.p[k * 2]!, s.core[k * 2]!, t); out[k * 2 + 1] = lerp(s.p[k * 2 + 1]!, s.core[k * 2 + 1]!, t)
  }
  return out
}

/** Corner points of a line after its wobble is ignored (Douglas and Peucker). */
export function simplify(p: ArrayLike<number>, tol: number): number[] {
  const n = p.length / 2, keep = new Uint8Array(n), stack = [0, n - 1]
  keep[0] = keep[n - 1] = 1
  while (stack.length) {
    const b = stack.pop()!, a = stack.pop()!, ax = p[a * 2]!, ay = p[a * 2 + 1]!, dx = p[b * 2]! - ax, dy = p[b * 2 + 1]! - ay, l = Math.hypot(dx, dy)
    let far = tol, at = -1
    for (let k = a + 1; k < b; k++) { const x = p[k * 2]! - ax, y = p[k * 2 + 1]! - ay, d = l > 1e-3 ? Math.abs(x * dy - y * dx) / l : Math.hypot(x, y); if (d > far) { far = d; at = k } }
    if (at > 0) { keep[at] = 1; stack.push(a, at, at, b) }
  }
  const out: number[] = []
  for (let k = 0; k < n; k++) if (keep[k]) out.push(p[k * 2]!, p[k * 2 + 1]!)
  return out
}

/** The straight-sided figure the outline was meant to be, or null when it was never meant to be one. */
export function polygon(s: Shape): number[] | null {
  if (s.p !== s.drawn) return figure(s)
  let f = figures.get(s.drawn)
  if (!f) figures.set(s.drawn, f = { q: figure(s) })
  return f.q
}
function figure(s: Shape): number[] | null {
  const { p } = s, n = p.length / 2
  // begin at the point farthest from the middle: that is a corner if there are any
  let a = 0, b = 0, far = 0
  for (let k = 0; k < n; k++) { const d = Math.hypot(p[k * 2]! - s.cx, p[k * 2 + 1]! - s.cy); if (d > far) { far = d; a = k } }
  far = 0
  for (let k = 0; k < n; k++) { const d = Math.hypot(p[k * 2]! - p[a * 2]!, p[k * 2 + 1]! - p[a * 2 + 1]!); if (d > far) { far = d; b = k } }
  const run = (from: number, to: number) => { const out: number[] = []; for (let k = from; ; k = (k + 1) % n) { out.push(p[k * 2]!, p[k * 2 + 1]!); if (k === to) break } return out }
  const tol = s.R * 0.13
  let q = [...simplify(run(a, b), tol).slice(0, -2), ...simplify(run(b, a), tol).slice(0, -2)]
  // a rounded corner shows up as two; run the long sides on until they meet
  for (let guard = 0; guard < 8 && q.length > 6; guard++) {
    const m = q.length / 2, at = (k: number): [number, number] => [q[((k + m) % m) * 2]!, q[((k + m) % m) * 2 + 1]!]
    let short = -1, best = s.R * 0.62
    for (let k = 0; k < m; k++) { const u = at(k), v = at(k + 1), l = Math.hypot(v[0] - u[0], v[1] - u[1]); if (l < best) { best = l; short = k } }
    if (short < 0) break
    const u = at(short - 1), v = at(short), w = at(short + 1), z = at(short + 2), x1 = v[0] - u[0], y1 = v[1] - u[1], x2 = w[0] - z[0], y2 = w[1] - z[1], det = x1 * y2 - y1 * x2
    let mid: [number, number] = [(v[0] + w[0]) / 2, (v[1] + w[1]) / 2]
    if (Math.abs(det) > 1e-3) { const t = ((z[0] - u[0]) * y2 - (z[1] - u[1]) * x2) / det, x = u[0] + x1 * t, y = u[1] + y1 * t; if (Math.hypot(x - mid[0], y - mid[1]) < best * 1.3) mid = [x, y] }
    const next: number[] = []
    for (let k = 0; k < m; k++) { if (k === short) next.push(...mid); else if (k !== (short + 1) % m) next.push(...at(k)) }
    q = next
  }
  // corners that hardly turn are not corners
  for (let k = 0; k < q.length && q.length > 6; ) {
    const m = q.length, ax = q[k]! - q[(k - 2 + m) % m]!, ay = q[k + 1]! - q[(k - 1 + m) % m]!, bx = q[(k + 2) % m]! - q[k]!, by = q[(k + 3) % m]! - q[k + 1]!
    if (Math.abs(Math.atan2(ax * by - ay * bx, ax * bx + ay * by)) < 0.4) q.splice(k, 2); else k += 2
  }
  const sides = s.tri > 0.68 && s.solid > 0.74 ? 3 : s.quad > 0.8 && s.tri < 0.66 && s.solid > 0.84 ? 4 : 0
  if (sides && q.length > sides * 2) q = largest(q, sides)
  if (sides && q.length === sides * 2 && misfit(p, q) < s.R * (sides === 3 ? 0.19 : 0.15)) return q
  if (q.length < 6 || q.length > 24) return null
  // a figure turns at its corners, a ring turns all the way round
  const close = new Uint8Array(n)
  let bent = 0, all = 0, room = 0
  for (let k = 0; k < q.length; k += 2) { let at = 0, near = 1e9; for (let j = 0; j < n; j++) { const d = Math.hypot(p[j * 2]! - q[k]!, p[j * 2 + 1]! - q[k + 1]!); if (d < near) { near = d; at = j } } for (let j = -2; j <= 2; j++) close[(at + j + n) % n] = 1 }
  for (let k = 0; k < n; k++) {
    const a = ((k + n - 1) % n) * 2, b = ((k + 1) % n) * 2, ax = p[k * 2]! - p[a]!, ay = p[k * 2 + 1]! - p[a + 1]!, bx = p[b]! - p[k * 2]!, by = p[b + 1]! - p[k * 2 + 1]!, turn = Math.abs(Math.atan2(ax * by - ay * bx, ax * bx + ay * by))
    all += turn
    if (close[k]) { bent += turn; room++ }
  }
  return misfit(p, q) < s.R * 0.12 && (bent / all - room / n) / (1 - room / n) > 0.55 ? q : null
}

/** How far points lie from a closed polygon; the worst ones count most, so a notch is not mistaken for a wobble. */
function misfit(p: Path, q: ArrayLike<number>): number { let off = 0; for (let k = 0; k < p.length; k += 2) off += toPolygon(q, p[k]!, p[k + 1]!)[2] ** 4; return ((off * 2) / p.length) ** 0.25 }

/** The k of these corners that enclose the most. */
export function largest(q: number[], k: number): number[] {
  const n = q.length / 2
  let best = 0, take: number[] = []
  const go = (from: number, picked: number[]) => {
    if (picked.length === k) { let a = 0; for (let j = 0; j < k; j++) { const u = picked[j]! * 2, v = picked[(j + 1) % k]! * 2; a += q[u]! * q[v + 1]! - q[v]! * q[u + 1]! } if (Math.abs(a) > best) { best = Math.abs(a); take = picked.slice() } return }
    for (let j = from; j < n; j++) go(j + 1, [...picked, j])
  }
  go(0, [])
  return take.flatMap((j) => [q[j * 2]!, q[j * 2 + 1]!])
}

/** Nearest place on a closed polygon, and how far away it is. */
export function toPolygon(q: ArrayLike<number>, x: number, y: number): [number, number, number] {
  let bx = 0, by = 0, best = 1e9
  for (let k = 0; k < q.length; k += 2) {
    const r = (k + 2) % q.length, dx = q[r]! - q[k]!, dy = q[r + 1]! - q[k + 1]!, t = clamp(((x - q[k]!) * dx + (y - q[k + 1]!) * dy) / (dx * dx + dy * dy || 1), 0, 1), px = q[k]! + dx * t, py = q[k + 1]! + dy * t, d = Math.hypot(px - x, py - y)
    if (d < best) { best = d; bx = px; by = py }
  }
  return [bx, by, best]
}

/** Let a shaky outline settle onto its corners; a little of the hand stays in the sides. */
export function settle(s: Shape, q: number[], t: number) {
  if (before(s, q, t)) return
  const p = s.drawn.slice(), n = p.length / 2
  for (let k = 0; k < n; k++) { const [x, y] = toPolygon(q, p[k * 2]!, p[k * 2 + 1]!); p[k * 2] = lerp(p[k * 2]!, x, t); p[k * 2 + 1] = lerp(p[k * 2 + 1]!, y, t) }
  for (let c = 0; c < q.length; c += 2) {
    let at = 0, best = 1e9
    for (let k = 0; k < n; k++) { const d = Math.hypot(p[k * 2]! - q[c]!, p[k * 2 + 1]! - q[c + 1]!); if (d < best) { best = d; at = k } }
    p[at * 2] = lerp(p[at * 2]!, q[c]!, t); p[at * 2 + 1] = lerp(p[at * 2 + 1]!, q[c + 1]!, t)
  }
  s.p = p
  measure(s)
  settled.set(s.drawn, { q, t, s: own(s) })
}
/** The picture before this one has let the same outline settle in the same way. */
function before(s: Shape, q: number[] | null, t: number): boolean {
  const old = settled.get(s.drawn)
  if (!old || old.q !== q || old.t !== t) return false
  Object.assign(s, own(old.s))
  return true
}

/** Let a lumpy ring settle toward the ellipse that fits it. */
export function settleRound(s: Shape, by: number) {
  if (before(s, null, by)) return
  const n = s.nx.length
  let xx = 0, xy = 0, yy = 0
  for (let k = 0; k < n; k++) { const x = s.drawn[k * 2]! - s.cx, y = s.drawn[k * 2 + 1]! - s.cy; xx += x * x; xy += x * y; yy += y * y }
  const a = Math.atan2(2 * xy, xx - yy) / 2, c = Math.cos(a), v = Math.sin(a), rx = Math.sqrt((2 * (xx * c * c + 2 * xy * c * v + yy * v * v)) / n), ry = Math.sqrt((2 * (xx * v * v - 2 * xy * c * v + yy * c * c)) / n)
  const p = s.drawn.slice()
  let off = 0
  for (let k = 0; k < n; k++) { const x = p[k * 2]! - s.cx, y = p[k * 2 + 1]! - s.cy; off += Math.abs(1 - Math.hypot((x * c + y * v) / rx, (y * c - x * v) / ry)) }
  const t = by * (1 - ramp(0.05, 0.11, off / n))
  for (let k = 0; k < n; k++) {
    const x = p[k * 2]! - s.cx, y = p[k * 2 + 1]! - s.cy, u = x * c + y * v, w = y * c - x * v, m = 1 / (Math.hypot(u / rx, w / ry) || 1)
    p[k * 2] = lerp(p[k * 2]!, s.cx + x * m, t); p[k * 2 + 1] = lerp(p[k * 2 + 1]!, s.cy + y * m, t)
  }
  s.p = p
  measure(s)
  settled.set(s.drawn, { q: null, t: by, s: own(s) })
}

/** Does it stand on a level side? */
function restsFlat(q: number[]): boolean {
  const n = q.length / 2
  let low = -1e9, tilt = 9
  for (let k = 0; k < n; k++) { const r = (k + 1) % n, y = (q[k * 2 + 1]! + q[r * 2 + 1]!) / 2; if (y > low) { low = y; tilt = Math.abs(Math.atan((q[r * 2 + 1]! - q[k * 2 + 1]!) / (q[r * 2]! - q[k * 2]! || 1e-3))) } }
  return tilt < 0.3
}

/** Top left, top right, bottom right, bottom left. */
export type Quad = [number, number, number, number, number, number, number, number]

/** The four corners of anything roughly box-shaped, however many points it has and wherever it was begun. */
export function ordered(q: ArrayLike<number>): Quad {
  const at = [0, 0, 0, 0], best = [1e9, 1e9, 1e9, 1e9]
  for (let k = 0; k < q.length; k += 2) {
    const x = q[k]!, y = q[k + 1]!, v = [x + y, y - x, -x - y, x - y]
    for (let j = 0; j < 4; j++) if (v[j]! < best[j]!) { best[j] = v[j]!; at[j] = k }
  }
  return at.flatMap((k) => [q[k]!, q[k + 1]!]) as Quad
}

/** A place on a four-cornered face: u across 0..1, v down 0..1. */
export const on = (q: Quad, u: number, v: number): [number, number] => [lerp(lerp(q[0], q[2], u), lerp(q[6], q[4], u), v), lerp(lerp(q[1], q[3], u), lerp(q[7], q[5], u), v)]

/** A four-cornered face made larger (or smaller) by so many units on each side. */
export function grown(q: Quad, x: number, y = x, low = y): Quad {
  const w = Math.max(1, Math.hypot(q[2] - q[0], q[3] - q[1])), h = Math.max(1, Math.hypot(q[6] - q[0], q[7] - q[1])), a = x / w, b = y / h, c = low / h
  return [...on(q, -a, -b), ...on(q, 1 + a, -b), ...on(q, 1 + a, 1 + c), ...on(q, -a, 1 + c)] as Quad
}

/** A face with the shake taken out of it. Half of its lean stays: slightly off is alive. */
export function upright(q: Quad, t: number, stay = 0.5): Quad {
  const w = (q[2] - q[0] + q[4] - q[6]) / 2 || 1, h = (q[7] - q[1] + q[5] - q[3]) / 2 || 1, cx = (q[0] + q[2] + q[4] + q[6]) / 4, cy = (q[1] + q[3] + q[5] + q[7]) / 4
  const slope = ((q[3] - q[1] + q[5] - q[7]) / 2) * stay, lean = ((q[0] - q[6] + q[2] - q[4]) / 2) * stay
  const to = [-1, -1, 1, -1, 1, 1, -1, 1].map((_, k, s) => (k % 2 ? cy + (s[k]! * h) / 2 + (s[k - 1]! * slope) / 2 : cx + (s[k]! * w) / 2 - (s[k + 1]! * lean) / 2))
  return q.map((v, k) => lerp(v, to[k]!, t)) as Quad
}

/** An opening in a face: square, with a round arch on top, or a full round. */
export type Cut = 'square' | 'arch' | 'round'
export function cutOf(q: Quad, cut: Cut): number[] {
  if (cut === 'square') return q.slice()
  const out: number[] = [], h = Math.max(1, Math.hypot(q[6] - q[0], q[7] - q[1])), rise = Math.min(0.55, Math.hypot(q[2] - q[0], q[3] - q[1]) / 2 / h)
  if (cut === 'round') { for (let k = 0; k < 16; k++) { const a = (k / 16) * Math.PI * 2; out.push(...on(q, 0.5 + 0.5 * Math.cos(a), 0.5 + 0.5 * Math.sin(a))) } return out }
  out.push(...on(q, 1, 1), ...on(q, 0, 1))
  for (let k = 0; k <= 8; k++) { const a = Math.PI * (1 - k / 8); out.push(...on(q, 0.5 + 0.5 * Math.cos(a), rise * (1 - Math.sin(a)))) }
  return out
}

/** The left and right edge of a closed shape at height y, or null where it does not reach. */
export function span(p: ArrayLike<number>, y: number): [number, number] | null {
  let lo = 1e9, hi = -1e9
  for (let k = 0; k < p.length; k += 2) {
    const r = (k + 2) % p.length, a = p[k + 1]!, b = p[r + 1]!
    if (a > y === b > y) continue
    const x = p[k]! + ((p[r]! - p[k]!) * (y - a)) / (b - a)
    if (x < lo) lo = x
    if (x > hi) hi = x
  }
  return hi > lo ? [lo, hi] : null
}

export const outdoors = (e: Easel) => e.scene.mood === 'landscape' || e.scene.mood === 'seascape'

/** How things recede here. The far side of a thing is the side away from the light; level lines run to the horizon. */
export function recede(e: Easel, top: number, foot: number) {
  const L = lamp(e), away = -L.side, eye = outdoors(e) ? Math.min(e.ground.y, foot - (foot - top) * 0.25) : foot - (foot - top) * 0.6
  return { L, away, eye, back: (x: number, y: number, d: number): [number, number] => [x + away * d, y + ((eye - y) * d) / (d + 520)] }
}

/** What the time of a painter did not know. A look may carry it beside its colours, like the Habits in compose.ts. */
export interface Age {
  /** all things are made by hand: a car is a wagon of boards on spoked wheels, an aeroplane a hull of planks with canvas over ribs, and nothing has lamps, bumpers, rims, engines or a row of panes */
  handmade?: boolean
}
export const handmade = (e: Easel) => (e.look as Look & Age).handmade === true

/** How brightly windows and lamps burn: only when it is dark outside. */
export const lamplight = (e: Easel) => ramp(0.2, 0.6, e.scene.night) * (0.3 + 0.7 * arrive(e, 0, 0.3))

export interface Pane { cut?: Cut; /** how the wall around it is turned to the light, -1..1 */ t?: number; wall: RGB; frame?: RGB; /** 0..1 while it is being invented */ grow?: number; bars?: boolean; sill?: boolean; shutters?: RGB | null }

/** A window: frame, glass with the sky in it, bars, a sill, shutters. At night somebody is at home. */
export function pane(e: Easel, i: number, q0: Quad, o: Pane) {
  const g = o.grow ?? 1, t = o.t ?? 0, cut = o.cut ?? 'square'
  if (g < 0.02) return
  const mx = (q0[0] + q0[2] + q0[4] + q0[6]) / 4, my = (q0[1] + q0[3] + q0[5] + q0[7]) / 4, k = 0.4 + 0.6 * g, q = q0.map((v, j) => (j % 2 ? my + (v - my) * k : mx + (v - mx) * k)) as Quad
  const w = Math.hypot(q[2] - q[0], q[3] - q[1]), h = Math.hypot(q[6] - q[0], q[7] - q[1]), m = Math.min(w, h), lit = lamplight(e), L = lamp(e)
  const day = mix(e.role('window'), e.role('skyLow'), t < -0.4 ? 0.06 : 0.16), high = come(o.wall, mix(day, e.role('windowLit'), lit), g), low = come(o.wall, mix(shade(day, -0.07), shade(e.role('windowLit'), -0.05), lit), g)
  const edge = e.look.contour(o.wall, e.scene.night), frame = tone(e, o.frame ?? mix(o.wall, e.role('snow'), 0.55), t)
  if (m < 11) {
    // a touch of the brush is enough
    e.line({ pts: path([...on(q, 0.5, w > h ? 0.5 : 0.12), ...on(q, w > h ? 0.88 : 0.5, w > h ? 0.5 : 0.88)]), width: Math.max(4, m), color: lit > 0.5 ? high : mix(high, edge, 0.4), alpha: g, role: 'detail', object: i })
    return
  }
  const sh = o.shutters ? ramp(17, 30, w) * g : 0, b = clamp(m * 0.11, 2, 6)
  if (sh > 0.05) for (const s of [0, 1]) {
    const sw = (w * 0.42 * sh + b) / w, u0 = s ? 1 : -sw, leaf: Quad = [...on(q, u0, -0.04), ...on(q, u0 + sw, -0.04), ...on(q, u0 + sw, 1.03), ...on(q, u0, 1.03)] as Quad, c = tone(e, o.shutters!, t + (s === (L.side < 0 ? 0 : 1) ? 0.25 : -0.15))
    e.fill({ paths: [path(leaf)], color: come(o.wall, c, sh), color2: come(o.wall, shade(c, -0.05), sh), grad: [leaf[0], leaf[1], leaf[6], leaf[7]], mat: Material.wood, detail: 0.85, flow: { mode: 'angle', at: [Math.PI / 2], force: 0.8 } })
    if (w > 34) for (const v of [0.3, 0.62]) e.line({ pts: path([...on(leaf, 0.14, v), ...on(leaf, 0.86, v)]), width: 2.6, color: shade(c, -0.12), alpha: 0.7 * sh, role: 'detail', object: i })
  }
  if (b > 2.4) e.fill({ paths: [path(cutOf(grown(q, b), cut))], color: come(o.wall, frame, g), mat: Material.wood, detail: 0.9 })
  e.fill({ paths: [path(cutOf(q, cut))], color: high, color2: low, grad: [q[0], q[1], q[6], q[7]], mat: Material.object, glow: 0.75 * lit * g, detail: 0.9, flow: { mode: 'angle', at: [lit > 0.5 ? 1.2 : 0.6] } })
  if (m > 20 && lit < 0.5) e.fill({ paths: [path([...on(q, 0.12, 0.2), ...on(q, 0.3, 0.2), ...on(q, 0.16, 0.62), ...on(q, 0.12, 0.66)])], color: mix(high, e.role('snow'), 0.35 * g * (t < -0.4 ? 0.4 : 1)), mat: Material.object, detail: 0.95, flow: { mode: 'angle', at: [1.9] } })
  if (o.bars !== false && m > 13) {
    const bw = clamp(m * 0.085, 2.6, 4.5), c = come(high, frame, g), v = h > w * 1.25 && cut !== 'round' ? 0.36 : 0.5
    e.line({ pts: path([...on(q, 0.5, 0.02), ...on(q, 0.5, 0.98)]), width: bw, color: c, alpha: g, role: 'detail', object: i })
    e.line({ pts: path([...on(q, 0.03, v), ...on(q, 0.97, v)]), width: bw, color: c, alpha: g, role: 'detail', object: i })
  }
  e.line({ pts: loop(path(cutOf(grown(q, b * 0.9), cut))), width: clamp(m * 0.09, 2.6, 4.5), color: edge, alpha: 0.9 * g, closed: true, object: i })
  if (o.sill !== false && cut !== 'round' && w > 15) e.line({ pts: path([...on(q, -0.12, 1 + (b + 1) / h), ...on(q, 1.12, 1 + (b + 1) / h)]), width: clamp(m * 0.14, 3.5, 7), color: tone(e, mix(o.wall, e.role('stone'), 0.5), t + 0.35), alpha: g, role: 'accent', object: i })
}

/** Three corners as top, bottom right, bottom left. */
function peaked(q: number[]): [number, number, number, number, number, number] {
  const c = [0, 1, 2].map((k) => [q[k * 2]!, q[k * 2 + 1]!] as const).sort((a, b) => a[1] - b[1]), [l, r] = c[1]![0] < c[2]![0] ? [c[1]!, c[2]!] : [c[2]!, c[1]!]
  return [c[0]![0], c[0]![1], r[0], r[1], l[0], l[1]]
}

/* ---------------------------------------------------------------- things with an axis */

/** A shape read the way a turner reads it: an axis, and how far it reaches to either side along the way. */
export interface Spindle {
  /** t 0 top .. 1 bottom, u -1 left edge .. 1 right edge */
  at(t: number, u: number): [number, number]
  half(t: number): number
  len: number
  tilt: number
  /** region between two meridians */
  band(u0: number, u1: number, t0?: number, t1?: number, n?: number): number[]
  /** a line round it at t; `sag` bends it like a hoop seen from above */
  ring(t: number, u0: number, u1: number, sag: number, n?: number): number[]
}

/** keep: 1 follows both edges exactly, 0 is perfectly symmetrical. tilt: angle of the axis from upright. */
export function spindle(p: ArrayLike<number>, tilt = 0, keep = 0.3, n = 28): Spindle {
  const cs = Math.cos(tilt), sn = Math.sin(tilt), m = p.length / 2, a = new Float32Array(m), d = new Float32Array(m)
  let d0 = 1e9, d1 = -1e9
  for (let k = 0; k < m; k++) { const x = p[k * 2]!, y = p[k * 2 + 1]!; a[k] = x * cs + y * sn; d[k] = y * cs - x * sn; d0 = Math.min(d0, d[k]!); d1 = Math.max(d1, d[k]!) }
  const len = Math.max(1, d1 - d0), lo = new Float32Array(n + 1).fill(1e9), hi = new Float32Array(n + 1).fill(-1e9), eps = 0.012
  const level = (k: number) => clamp(k / n, eps, 1 - eps) * len + d0
  for (let k = 0; k < m; k++) {
    const q = (k + 1) % m
    let y0 = d[k]!, y1 = d[q]!, x0 = a[k]!, x1 = a[q]!
    if (y0 > y1) [y0, y1, x0, x1] = [y1, y0, x1, x0]
    if (y1 - y0 < 1e-4) continue
    for (let j = Math.max(0, Math.floor(((y0 - d0) / len) * n) - 1); j <= n; j++) { const y = level(j); if (y < y0) continue; if (y > y1) break; const x = x0 + ((x1 - x0) * (y - y0)) / (y1 - y0); if (x < lo[j]!) lo[j] = x; if (x > hi[j]!) hi[j] = x }
  }
  const mid = new Float32Array(n + 1), half = new Float32Array(n + 1)
  let sw = 0, st = 0, sm = 0, stt = 0, stm = 0
  for (let j = 0; j <= n; j++) {
    if (hi[j]! < lo[j]!) { const near = j ? j - 1 : 1; lo[j] = lo[near]! < 1e8 ? lo[near]! : (a[0] ?? 0); hi[j] = hi[near]! > -1e8 ? hi[near]! : (a[0] ?? 0) }
    mid[j] = (lo[j]! + hi[j]!) / 2; half[j] = (hi[j]! - lo[j]!) / 2
    const w = half[j]! + 0.1, t = j / n
    sw += w; st += w * t; sm += w * mid[j]!; stt += w * t * t; stm += w * t * mid[j]!
  }
  const slope = (sw * stm - st * sm) / (sw * stt - st * st || 1), base = (sm - slope * st) / sw
  for (let j = 0; j <= n; j++) mid[j] = lerp(base + (slope * j) / n, mid[j]!, keep)
  const read = (v: Float32Array, t: number) => { const f = clamp(t, 0, 1) * n, j = Math.min(n - 1, Math.floor(f)); return lerp(v[j]!, v[j + 1]!, f - j) }
  const at = (t: number, u: number): [number, number] => { const s = read(mid, t) + u * read(half, t), y = d0 + t * len; return [s * cs - y * sn, s * sn + y * cs] }
  return {
    at, len, tilt, half: (t) => read(half, t),
    band(u0, u1, t0 = 0, t1 = 1, k = 14) { const out: number[] = []; for (let j = 0; j <= k; j++) out.push(...at(lerp(t0, t1, j / k), u0)); for (let j = k; j >= 0; j--) out.push(...at(lerp(t0, t1, j / k), u1)); return out },
    ring(t, u0, u1, sag, k = 12) { const out: number[] = [], h = (read(half, t) * sag) / len; for (let j = 0; j <= k; j++) { const u = lerp(u0, u1, j / k); out.push(...at(t + h * (Math.sqrt(Math.max(0, 1 - u * u)) - 0.5), u)) } return out },
  }
}

/* ---------------------------------------------------------------- reading strokes */

export interface Opening { q: Quad; round: boolean; arch: boolean }

export const area = (b: Box) => b.w * b.h
/** How much two boxes share. */
export const overlap = (a: Box, b: Box) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y))
/** A flat list of x, y, w, h as boxes. */
export const four = (p: number[] | undefined): Box[] => { const out: Box[] = []; if (p) for (let k = 0; k + 3 < p.length; k += 4) out.push({ x: p[k]!, y: p[k + 1]!, w: p[k + 2]!, h: p[k + 3]! }); return out }
export const cornersOf = (b: Box): Quad => [b.x, b.y, b.x + b.w, b.y, b.x + b.w, b.y + b.h, b.x, b.y + b.h]
/** Largest quadrilateral in an outline over its own area: 0.64 for a ring, near 1 for a box however shaky. */
export function holdsQuad(p: ArrayLike<number>): number {
  const n = p.length / 2, m = Math.min(24, n), x: number[] = [], y: number[] = []
  let all = 0, best = 0
  for (let k = 0; k < m; k++) { const j = Math.floor((k / m) * n) * 2; x.push(p[j]!); y.push(p[j + 1]!) }
  for (let k = 0; k < m; k++) { const j = (k + 1) % m; all += x[k]! * y[j]! - x[j]! * y[k]! }
  for (let a = 0; a < m; a++) for (let b = a + 2; b < m; b++) {
    let hi = 0, lo = 0
    for (let c = 0; c < m; c++) { const v = (x[b]! - x[a]!) * (y[c]! - y[a]!) - (x[c]! - x[a]!) * (y[b]! - y[a]!); if (v > hi) hi = v; else if (v < lo) lo = v }
    if (hi - lo > best) best = hi - lo
  }
  return best / Math.max(1, Math.abs(all))
}

/** 1 for a ruled line, less for one that wanders. */
export const straight = (s: CleanStroke) => { let l = 0; const p = s.pts, n = p.length; for (let k = 2; k < n; k += 2) l += Math.hypot(p[k]! - p[k - 2]!, p[k + 1]! - p[k - 1]!); return Math.hypot(p[n - 2]! - p[0]!, p[n - 1]! - p[1]!) / Math.max(1, l) }

/** A door or window as they drew it: square, round, or with an arch, leaning if it leans. */
export function opening(b: Box, strokes: CleanStroke[]): Opening {
  const near = strokes.filter((s) => overlap(s.box, b) > 0.55 * Math.max(area(s.box), area(b) * 0.6)).sort((p, q) => area(q.box) - area(p.box))[0]
  if (!near) return { q: cornersOf(b), round: false, arch: false }
  // corners and curves are read from the raw ink: taking the shake out rounds small corners off
  const q = ordered(near.raw), { x, y, w, h } = near.box, crown = (q[1] + q[3]) / 2 - y
  if (near.closed && holdsQuad(near.raw) < 0.76 && Math.max(q[5], q[7]) < y + h * 0.95) return { q: cornersOf(near.box), round: true, arch: false }
  const arch = crown > h * 0.16 && (q[2] - q[0] > w * 0.7 || q[4] - q[6] > w * 0.7)
  if (arch) { q[1] = q[3] = y; q[0] = x; q[2] = x + w }
  return { q, round: false, arch }
}

/** Small strokes that cover each other or meet end to end are one thing: a window with its bars, a door with its knob. */
export function heapsOf(e: Easel, o: SceneObject, wanted: (s: CleanStroke) => boolean, pad: number): { b: Box; ids: number[] }[] {
  const heaps: { b: Box; ids: number[]; open: boolean }[] = [], fat = (q: Box): Box => ({ x: q.x - pad / 2, y: q.y - pad / 2, w: q.w + pad, h: q.h + pad })
  for (const k of o.strokes) {
    const s = e.scene.strokes[k]!
    if (!s.thin || !wanted(s)) continue
    const mine = { b: { ...s.box }, ids: [k], open: !s.closed }
    for (let j = heaps.length - 1; j >= 0; j--) {
      const h = heaps[j]!, m = mine.b, u = fat(h.b), v = fat(m)
      if (overlap(u, v) < (mine.open && h.open ? 0.12 : 0.5) * Math.min(area(u), area(v))) continue
      const x = Math.min(h.b.x, m.x), y = Math.min(h.b.y, m.y)
      mine.b = { x, y, w: Math.max(h.b.x + h.b.w, m.x + m.w) - x, h: Math.max(h.b.y + h.b.h, m.y + m.h) - y }
      mine.ids.push(...h.ids); mine.open &&= h.open; heaps.splice(j, 1)
    }
    heaps.push(mine)
  }
  return heaps
}

/** The outer edge of a cloud of points, for shadows. */
export function silhouette(p: number[]): Float32Array {
  const at = Array.from({ length: p.length / 2 }, (_, k) => k * 2).sort((a, b) => p[a]! - p[b]! || p[a + 1]! - p[b + 1]!), out: number[] = [], turn = (a: number, b: number, c: number) => (p[b]! - p[a]!) * (p[c + 1]! - p[a + 1]!) - (p[c]! - p[a]!) * (p[b + 1]! - p[a + 1]!)
  for (const way of [at, at.slice().reverse()]) { const from = out.length; for (const k of way) { while (out.length >= from + 2 && turn(out[out.length - 2]!, out[out.length - 1]!, k) <= 0) out.pop(); out.push(k) } out.pop() }
  return path(out.flatMap((k) => [p[k]!, p[k + 1]!]))
}

/** A stroke's points from left to right. */
export const ends = (s: CleanStroke): number[] => { const p = Array.from(s.pts); return p[0]! <= p[p.length - 2]! ? p : reversed(p) }
/** A line made of `n` evenly spaced points, read left to right by x. */
export function across(p: ArrayLike<number>, x0: number, x1: number, n: number): number[] {
  const out: number[] = []
  for (let k = 0; k <= n; k++) {
    const x = lerp(x0, x1, k / n)
    let y = p[1]!, best = 1e9
    for (let j = 0; j + 3 < p.length; j += 2) { const a = p[j]!, b = p[j + 2]!; if (a <= x === b >= x && a !== b) { y = lerp(p[j + 1]!, p[j + 3]!, (x - a) / (b - a)); best = 0; break } const d = Math.abs(a - x); if (d < best) { best = d; y = p[j + 1]! } }
    out.push(x, y)
  }
  return out
}

/** How much higher the middle is than the ends. */
export const rise = (p: ArrayLike<number>) => { const n = p.length / 2, m = Math.floor(n / 2); return (p[1]! + p[n * 2 - 1]!) / 2 - p[m * 2 + 1]! }
/** Take the shake out of a left-to-right line, ends held. */
export const calm = (p: number[], t: number, rounds = 6) => { let a = p.slice(); for (let k = 0; k < rounds; k++) { const b = a.slice(); for (let j = 3; j < a.length - 2; j += 2) b[j] = lerp(a[j]!, (a[j - 2]! + a[j + 2]!) / 2, t); a = b } return a }

export const odd = (p: ArrayLike<number>) => { const out: number[] = []; for (let k = 1; k < p.length; k += 2) out.push(p[k]!); return out.length ? out : [0] }
export const mean = (p: ArrayLike<number>) => { let t = 0; for (let k = 1; k < p.length; k += 2) t += p[k]!; return t / (p.length / 2) }
export const yAt = (p: ArrayLike<number>, x: number) => { const n = p.length / 2; for (let k = 0; k + 1 < n; k++) if (p[k * 2]! <= x && p[k * 2 + 2]! >= x) return lerp(p[k * 2 + 1]!, p[k * 2 + 3]!, (x - p[k * 2]!) / (p[k * 2 + 2]! - p[k * 2]! || 1)); return x < p[0]! ? p[1]! : p[n * 2 - 1]! }
export const shift = (p: ArrayLike<number>, dx: number, dy: number) => Array.from(p, (v, k) => v + (k % 2 ? dy : dx))
/** How many times a line turns back in height by more than `least`. */
export function turnsOf(p: ArrayLike<number>, least: number): number { let c = 0, dir = 0, ext = p[1]!; for (let k = 3; k < p.length; k += 2) { const v = p[k]!; if (dir >= 0) { if (v > ext) { ext = v; dir = 1 } else if (ext - v > least) { if (dir) c++; dir = -1; ext = v } } else if (v < ext) ext = v; else if (v - ext > least) { c++; dir = 1; ext = v } } return c }
/** The high points of a line that goes up and down, each standing out by at least `least`. */
export function highs(p: ArrayLike<number>, least: number): [number, number][] {
  const out: [number, number][] = []
  let up = 0, down = 0, rising = true
  for (let k = 2; k < p.length; k += 2) {
    const y = p[k + 1]!
    if (rising) { if (y < p[up + 1]!) up = k; else if (y - p[up + 1]! > least) { if (up > 2) out.push([p[up]!, p[up + 1]!]); rising = false; down = k } } else if (y > p[down + 1]!) down = k; else if (p[down + 1]! - y > least) { rising = true; up = k }
  }
  return out
}

/** Water where there is none, for a bridge that needs a reason or a boat on dry land; `body` is seen in it upside down. */
export function stream(e: Easel, xa: number, xb: number, y: number, body: ArrayLike<number>[], c: RGB) {
  const g = arrive(e, 0.3, 0.75), w = xb - xa
  if (g < 0.03 || e.scene.mood !== 'landscape' || w < 40 || y < e.ground.y + 6 || e.scene.objects.some((k) => k.kind === 'water')) return
  const h = clamp(w * 0.13, 12, 60), near = e.land(y + h), wet = e.role('water'), mid = (xa + xb) / 2, bank = (k: number) => curve([xa - w * 0.1 * k, y + h * 0.1, mid - w * 0.24, y - h * 0.32, mid + w * 0.26, y - h * 0.3, xb + w * 0.1 * k, y + h * 0.16, xb + w * 0.2 * k, y + h * 0.95, mid + w * 0.12, y + h * 1.5 * k, mid - w * 0.22, y + h * 1.42 * k, xa - w * 0.22 * k, y + h * 0.9], true, 4)
  e.shade({ paths: [bank(1.12)], color: mix(near, mix(e.role('groundFar'), e.role('shadow'), 0.3), 0.7 * g), mat: Material.ground, detail: 0.5 })
  e.shade({ paths: [bank(0.96)], color: come(near, mix(wet, e.role('waterDeep'), 0.45), g), color2: come(near, mix(wet, e.role('waterLight'), 0.3), g), grad: [0, y - h * 0.3, 0, y + h * 1.4], mat: Material.water, detail: 0.5, flow: { mode: 'angle', at: [0.02], force: 0.8 } })
  // darker than itself and only half as tall
  const shadow = mix(wet, mix(c, e.role('waterDeep'), 0.5), 0.75)
  for (const p of body) { const m = Array.from(p, (v, k) => (k % 2 ? y + h * 0.2 + clamp((y + h * 0.1 - v) * 0.42, 0, h * 1.1) : clamp(v, xa, xb))); e.shade({ paths: [path(m)], color: come(near, shadow, g), color2: come(near, mix(shadow, wet, 0.6), g), grad: [0, y, 0, y + h * 1.2], mat: Material.water, detail: 0.6, flow: { mode: 'angle', at: [0], force: 0.8 } }) }
  for (let k = 0; k < 4; k++) { const u = 0.16 + 0.2 * k, yy = y + h * (0.3 + 0.24 * k), l = w * (0.14 + 0.05 * (k % 2)); e.line({ pts: curve([xa + w * u - l / 2, yy, xa + w * u, yy + 2, xa + w * u + l / 2, yy - 1], false, 2), width: 3.4, color: come(near, e.role('waterLight'), g), alpha: 0.8 * g, role: 'accent' }) }
}

export interface Ink { k: number; s: CleanStroke }
/** Their lines, with the number each has in the scene; broad paint left out. */
export const inkOf = (e: Easel, o: SceneObject): Ink[] => o.strokes.map((k) => ({ k, s: e.scene.strokes[k]! })).filter(({ s }) => s.thin)

/** The crayon a part was coloured in with, or drawn with; null when they left it black. */
export function dyeOf(e: Easel, o: SceneObject, drawn: number[], inside: (x: number, y: number) => boolean): RGB | null {
  for (let j = o.strokes.length - 1; j >= 0; j--) {
    const s = e.scene.strokes[o.strokes[j]!]!, p = s.regions?.[0] ?? s.pts, n = p.length / 2, m = Math.min(16, n), cx = s.box.x + s.box.w / 2, cy = s.box.y + s.box.h / 2, pull = s.regions ? 0.3 : 0
    if (s.thin) continue
    let hit = 0
    for (let k = 0; k < m; k++) { const q = Math.floor((k / m) * n) * 2; if (inside(lerp(p[q]!, cx, pull), lerp(p[q + 1]!, cy, pull))) hit++ }
    if (hit > m * 0.5) return e.tinted(s.color)
  }
  for (const k of drawn) { const s = e.scene.strokes[k]!; if (!s.neutral) return e.tinted(s.color) }
  return null
}

/** Points turned by `a` around a place. */
export function turnedBy(p: ArrayLike<number>, cx: number, cy: number, a: number): Float32Array { const c = Math.cos(a), s = Math.sin(a), q = new Float32Array(p.length); for (let k = 0; k + 1 < p.length; k += 2) { const x = p[k]! - cx, y = p[k + 1]! - cy; q[k] = cx + x * c - y * s; q[k + 1] = cy + x * s + y * c } return q }

/** The same easel held askew: whatever is painted on it comes out turned by `a` around a point. */
export function askew(e: Easel, cx: number, cy: number, a: number): Easel {
  if (!a) return e
  const spin = (p: ArrayLike<number>) => turnedBy(p, cx, cy, a)
  const turn = (f: Parameters<Easel['shade']>[0]) => { const g = f.grad && spin(f.radial ? [f.grad[0], f.grad[1]] : f.grad), w = f.flow; return ({ ...f, paths: f.paths.map(spin), ...(g ? { grad: (f.radial ? [g[0]!, g[1]!, f.grad![2], f.grad![3]] : [g[0]!, g[1]!, g[2]!, g[3]!]) as [number, number, number, number] } : {}), ...(w && w.mode === 'angle' ? { flow: { ...w, at: [w.at[0] + a] as [number] } } : w && (w.mode === 'rays' || w.mode === 'swirl') ? { flow: { ...w, at: Array.from(spin(w.at)) as [number, number] } } : {}) }) }
  const line: Easel['line'] = (l) => e.line({ ...l, pts: spin(l.pts), ...(l.from ? { from: spin(l.from) } : {}) })
  return Object.assign(Object.create(e) as Easel, { fill: (f: Parameters<Easel['fill']>[0], onTop?: boolean) => e.fill(turn(f), onTop), shade: (f: Parameters<Easel['shade']>[0]) => e.shade(turn(f)), line, part: () => e.part() })
}

/** Their strokes turned back by `a`, so that a thing that leans can be read as if it stood straight. */
export function levelled(ink: Ink[], cx: number, cy: number, a: number): Ink[] {
  if (!a) return ink
  return ink.map(({ k, s }) => { const pts = turnedBy(s.pts, cx, cy, -a); return { k, s: { ...s, pts, raw: turnedBy(s.raw, cx, cy, -a), box: box(pts) } } })
}

/** How a long thing leans: the angle of its axis from upright, by where its ink lies; 0 for something as wide as it is tall. */
export function leaning(lines: ArrayLike<number>[]): number {
  let n = 0, x = 0, y = 0, xx = 0, xy = 0, yy = 0
  for (const p of lines) for (let k = 0; k < p.length; k += 2) { n++; x += p[k]!; y += p[k + 1]! }
  x /= n || 1; y /= n || 1
  for (const p of lines) for (let k = 0; k < p.length; k += 2) { const u = p[k]! - x, v = p[k + 1]! - y; xx += u * u; xy += u * v; yy += v * v }
  const d = Math.hypot(xx - yy, 2 * xy)
  return d < 0.25 * (xx + yy) ? 0 : -Math.atan2(2 * xy, yy - xx) / 2
}

/** Highest and lowest ink in n + 1 columns from x0 to x1, as two lines with the same x; empty columns take from their neighbours. */
export function profile(lines: ArrayLike<number>[], x0: number, x1: number, n: number): [number[], number[]] {
  const hi = new Float32Array(n + 1).fill(1e9), lo = new Float32Array(n + 1).fill(-1e9), w = Math.max(1, x1 - x0), at = (k: number) => x0 + w * clamp(k / n, 0.012, 0.988)
  for (const p of lines) for (let j = 0; j + 3 < p.length; j += 2) {
    let ax = p[j]!, ay = p[j + 1]!, bx = p[j + 2]!, by = p[j + 3]!
    if (ax > bx) [ax, ay, bx, by] = [bx, by, ax, ay]
    for (let k = Math.max(0, Math.floor(((ax - x0) / w) * n) - 1); k <= n; k++) { const x = at(k); if (x < ax) continue; if (x > bx) break; const y = bx > ax ? lerp(ay, by, (x - ax) / (bx - ax)) : Math.min(ay, by), z = bx > ax ? y : Math.max(ay, by); if (y < hi[k]!) hi[k] = y; if (z > lo[k]!) lo[k] = z }
  }
  for (const v of [hi, lo]) for (let k = 0; k <= n; k++) {
    if (Math.abs(v[k]!) < 1e8) continue
    let a = k - 1, z = k + 1
    while (z <= n && Math.abs(v[z]!) > 1e8) z++
    v[k] = a >= 0 ? (z <= n ? lerp(v[a]!, v[z]!, 1 / (z - a)) : v[a]!) : z <= n ? v[z]! : 0
  }
  const line = (v: Float32Array) => { const out: number[] = []; for (let k = 0; k <= n; k++) out.push(x0 + (w * k) / n, v[k]!); return out }
  return [line(hi), line(lo)]
}

/** Left and right end of the ink in n rows from y0 to y1; a row without ink has right < left. */
export function rows(lines: ArrayLike<number>[], y0: number, y1: number, n: number): [Float32Array, Float32Array] {
  const lo = new Float32Array(n).fill(1e9), hi = new Float32Array(n).fill(-1e9), h = Math.max(1, y1 - y0), row = (y: number) => ((y - y0) / h) * n, put = (r: number, x: number) => { if (x < lo[r]!) lo[r] = x; if (x > hi[r]!) hi[r] = x }
  for (const p of lines) for (let k = 0; k < p.length; k += 2) {
    const x = p[k]!, y = p[k + 1]!, r = Math.floor(row(y))
    if (r >= 0 && r < n) put(r, x)
    if (k + 3 >= p.length) continue
    const u = p[k + 2]!, v = p[k + 3]!
    if (v !== y) for (let r = Math.max(0, Math.ceil(row(Math.min(y, v)) - 0.5)); r <= Math.min(n - 1, Math.floor(row(Math.max(y, v)) - 0.5)); r++) put(r, x + ((u - x) * (y0 + ((r + 0.5) / n) * h - y)) / (v - y))
  }
  return [lo, hi]
}

/** The parts of a line that do not lie behind a shape (or any of several). */
export function outside(p: ArrayLike<number>, ...shapes: ArrayLike<number>[]): number[][] {
  const out: number[][] = []
  let run: number[] = []
  for (let k = 0; k < p.length; k += 2) { if (shapes.some((s) => { const q = span(s, p[k + 1]!); return q && p[k]! > q[0] && p[k]! < q[1] })) { if (run.length > 2) out.push(run); run = [] } else run.push(p[k]!, p[k + 1]!) }
  if (run.length > 2) out.push(run)
  return out
}

/** Left and right wall of a hollow thing, row by row, whatever strokes it was drawn with; an arm that ends early is carried on. */
export function walls(lines: ArrayLike<number>[], y0: number, y1: number, n = 30, open = false): number[] {
  const [lo, hi] = rows(lines, y0, y1, n), wide = (k: number) => hi[k]! - lo[k]!, mid = n >> 1
  let good = -1
  for (let d = 0; d < n; d++) for (const k of [mid - d, mid + d]) if (good < 0 && k >= 0 && k < n && wide(k) > 1) good = k
  if (good < 0) return []
  const most = Math.max(...Array.from({ length: n }, (_, k) => wide(k)))
  for (const [from, to, d] of [[good, -1, -1], [good, n, 1]] as const) for (let k = from + d; k !== to; k += d) {
    const j = k - d, i = j - d, up = d < 0
    // only one side is there: the other one goes on as it went; at the bottom a bowl may well close
    if (wide(k) < 0 || (up && k < n * 0.45 && wide(k) < 0.55 * wide(j) && wide(j) > most * 0.3) || (open && up && k < n * 0.26 && wide(k) < wide(j) - most * 0.012)) {
      const l = lo[k]! < 1e8 ? lo[k]! : NaN, far = i >= 0 && i < n ? [lo[j]! * 2 - lo[i]!, hi[j]! * 2 - hi[i]!] : [lo[j]!, hi[j]!], a = lerp(lo[j]!, far[0]!, open ? 0.5 : 0.6), z = lerp(hi[j]!, far[1]!, open ? 0.5 : 0.6)
      if (open && up && wide(k) > 0) { lo[k] = Math.min(lo[k]!, a); hi[k] = Math.max(hi[k]!, z); continue }
      if (Number.isNaN(l) || !up) { lo[k] = up ? a : lo[j]!; hi[k] = up ? z : hi[j]! } else if (Math.abs(l - lo[j]!) < Math.abs(l - hi[j]!)) hi[k] = z
      else lo[k] = a
    }
  }
  const at = (k: number) => y0 + ((k + 0.5) / n) * (y1 - y0), left: number[] = [lo[0]!, y0], right: number[] = [hi[0]!, y0]
  for (let k = 0; k < n; k++) { left.push(lo[k]!, at(k)); right.push(hi[k]!, at(k)) }
  left.push(lo[n - 1]!, y1); right.push(hi[n - 1]!, y1)
  return [...left, ...reversed(right)]
}

/* ---------------------------------------------------------------- what lines enclose */

export interface Rope { /** number of the stroke */ k: number; p: ArrayLike<number>; closed: boolean }
/** An area shut in by lines, one or several, with small gaps bridged. Its edge runs along the visitor's own ink. */
export interface Face { p: number[]; box: Box; area: number; /** strokes along its edge, and how much of the edge each one makes, 0..1 */ by: Map<number, number>; /** points of ink on its edge: stroke and index */ keys: number[] }
export interface Faces { faces: Face[]; /** ink point numbers: where each rope begins */ at: number[] }

/** A drawing that has not changed keeps the areas that were found in it. They know their lines by number, and those move up when an earlier line is taken away. */
const known = new WeakMap<object, { sig: { k: number; p: ArrayLike<number> }[]; found: Faces }>()

/**
 * Work out, on a small grid, how far every place is from the ink; let water in from outside; what stays dry is enclosed.
 * Three times over, each time holding wider gaps shut, for what the time before did not find. The edges are then read
 * off the ink itself, so nothing of the grid is left in them.
 */
export function facesOf(ropes: Rope[]): Faces {
  const key = ropes[0]?.p as object | undefined, old = key && known.get(key)
  if (old && old.sig.length === ropes.length && old.sig.every(({ k, p }, j) => p === ropes[j]!.p && k === ropes[j]!.k)) return old.found
  const found = search(ropes)
  if (key) known.set(key, { sig: ropes.map(({ k, p }) => ({ k, p })), found })
  return found
}

function search(ropes: Rope[]): Faces {
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9, m = 0
  const at: number[] = []
  for (const { p } of ropes) { at.push(m); m += p.length / 2; for (let j = 0; j < p.length; j += 2) { x0 = Math.min(x0, p[j]!); x1 = Math.max(x1, p[j]!); y0 = Math.min(y0, p[j + 1]!); y1 = Math.max(y1, p[j + 1]!) } }
  at.push(m)
  const w = x1 - x0, h = y1 - y0, diag = Math.hypot(w, h), out: Faces = { faces: [], at }
  if (m < 4 || diag < 16) return out
  const X = new Float32Array(m), Y = new Float32Array(m), S = new Int16Array(m)
  ropes.forEach(({ p }, s) => { for (let j = 0; j < p.length; j += 2) { const q = at[s]! + j / 2; X[q] = p[j]!; Y[q] = p[j + 1]!; S[q] = s } })
  const c = clamp(Math.max(w, h) / 68, 2.6, 12), gaps = [Math.max(3.4, c * 0.8), clamp(diag * 0.03, 5, 14), clamp(diag * 0.055, 8, 24)], pad = Math.ceil(gaps[2]! / c) + 2, W = Math.ceil(w / c) + pad * 2 + 1, H = Math.ceil(h / c) + pad * 2 + 1, N = W * H, ox = x0 - pad * c, oy = y0 - pad * c
  // the nearest ink to every cell
  const near = new Int32Array(N).fill(-1), far = new Float32Array(N).fill(1e12), try_ = (q: number, f: number, x: number, y: number) => { if (f < 0) return; const d = (X[f]! - x) ** 2 + (Y[f]! - y) ** 2; if (d < far[q]!) { far[q] = d; near[q] = f } }
  for (let f = 0; f < m; f++) { const u = Math.round((X[f]! - ox) / c), v = Math.round((Y[f]! - oy) / c); try_(v * W + u, f, ox + u * c, oy + v * c) }
  for (const way of [1, -1]) for (let r = 0; r < H; r++) {
    const v = way > 0 ? r : H - 1 - r, y = oy + v * c, back = v - way
    for (let u = 0; u < W; u++) { const q = v * W + u, x = ox + u * c; if (back >= 0 && back < H) { try_(q, near[back * W + u]!, x, y); if (u) try_(q, near[back * W + u - 1]!, x, y); if (u < W - 1) try_(q, near[back * W + u + 1]!, x, y) } if (u) try_(q, near[q - 1]!, x, y) }
    for (let u = W - 2; u >= 0; u--) try_(v * W + u, near[v * W + u + 1]!, ox + u * c, y)
  }
  // 0 dry and not looked at, 1 wet, 2 and up the areas found
  const mark = new Int16Array(N), stack = new Int32Array(N * 4), pour = (from: number, t2: number, name: number) => {
    let top = 0, n = 0, deep = 0
    stack[top++] = from
    while (top) {
      const q = stack[--top]!
      if (mark[q] !== 0 || far[q]! < t2) continue
      mark[q] = name; n++; deep = Math.max(deep, far[q]!)
      const u = q % W
      if (u) stack[top++] = q - 1
      if (u < W - 1) stack[top++] = q + 1
      if (q >= W) stack[top++] = q - W
      if (q < N - W) stack[top++] = q + W
    }
    return [n, Math.sqrt(deep)] as const
  }
  let name = 2
  for (const t of gaps) {
    for (let q = 0; q < N; q++) if (mark[q] === 1) mark[q] = 0
    pour(0, t * t, 1)
    for (let q = 0; q < N && name < 60; q++) {
      if (mark[q] !== 0 || far[q]! < t * t) continue
      const [n, deep] = pour(q, t * t, name)
      // a sliver between two lines is not an area
      if ((n * c * c < 60 && deep < 9) || deep < Math.max(4.5, t * 1.25)) { for (let j = q; j < N; j++) if (mark[j] === name) mark[j] = -1; continue }
      const f = edge(q, name)
      if (f) out.faces.push(f)
      name++
    }
  }
  return out

  /** Walk round an area, ask each cell for the ink next to it, and join that ink up. */
  function edge(start: number, id: number): Face | null {
    const turn = [-W, 1, W, -1], keys: number[] = []
    let q = start, d = 0
    for (let guard = 0; guard < 6000; guard++) {
      const f = near[q]!
      if (keys[keys.length - 1] !== f) keys.push(f)
      const right = q + turn[(d + 1) % 4]!, diagonal = right + turn[d]!
      if (mark[diagonal] === id && mark[right] === id) { q = diagonal; d = (d + 3) % 4 } else if (mark[right] === id) q = right; else d = (d + 1) % 4
      if (q === start && d === 0) break
    }
    while (keys.length > 1 && keys[0] === keys[keys.length - 1]) keys.pop()
    if (keys.length < 3) return null
    // between two points of ink: along the stroke, round the corner where two strokes meet, or straight across a gap
    const line: number[] = [], n = (s: number) => at[s + 1]! - at[s]!, near2 = (a: number, b: number) => Math.hypot(X[a]! - X[b]!, Y[a]! - Y[b]!)
    const walk = (a: number, b: number) => { const s = S[a]!, len = n(s), loop = ropes[s]!.closed; let k = b - a; if (loop && Math.abs(k) > len / 2) k -= Math.sign(k) * len; const way = Math.sign(k); for (let j = 0; j !== k; j += way) line.push(at[s]! + (((a - at[s]! + j) % len) + len) % len) }
    const reach = (a: number, b: number) => { const s = S[a]!; let k = Math.abs(b - a); if (ropes[s]!.closed) k = Math.min(k, n(s) - k); return k }
    for (let j = 0; j < keys.length; j++) {
      const a = keys[j]!, b = keys[(j + 1) % keys.length]!, gap = near2(a, b), span_ = Math.max(4, Math.ceil((gap * 3 + 14) / 6))
      if (S[a] === S[b] && reach(a, b) <= span_) { walk(a, b); continue }
      let ba = a, bb = b, best = gap
      const m1 = Math.min(span_, 16)
      for (let u = -m1; u <= m1; u++) {
        const s = S[a]!, p = a - at[s]! + u, i = ropes[s]!.closed ? at[s]! + ((p % n(s)) + n(s)) % n(s) : at[s]! + clamp(p, 0, n(s) - 1)
        for (let v = -m1; v <= m1; v++) { const z = S[b]!, r = b - at[z]! + v, k = ropes[z]!.closed ? at[z]! + ((r % n(z)) + n(z)) % n(z) : at[z]! + clamp(r, 0, n(z) - 1), l = near2(i, k); if (S[i] === S[k] && Math.abs(i - k) < 4) continue; if (l + (Math.abs(u) + Math.abs(v)) * 0.25 < best) { best = l + (Math.abs(u) + Math.abs(v)) * 0.25; ba = i; bb = k } }
      }
      walk(a, ba); line.push(ba)
      if (bb !== ba) { if (bb !== b) walk(bb, b) }
    }
    // lines that end inside it are walked up and down again: leave those out
    const seen = new Map<number, number>(), path_: number[] = []
    const areaOf = (from: number) => { let a = 0; for (let j = from; j < path_.length; j++) { const p = path_[j]!, q2 = path_[j + 1 < path_.length ? j + 1 : from]!; a += X[p]! * Y[q2]! - X[q2]! * Y[p]! } return Math.abs(a / 2) }
    for (const k of line) {
      const s = seen.get(k)
      if (s !== undefined && path_[s] === k && areaOf(s) < Math.max(30, (path_.length - s) * 9)) { while (path_.length > s + 1) { const z = path_.pop()!; if (seen.get(z) === path_.length) seen.delete(z) } continue }
      seen.set(k, path_.length); path_.push(k)
    }
    if (path_.length < 6) return null
    const p: number[] = [], by = new Map<number, number>()
    for (const k of path_) { p.push(X[k]!, Y[k]!); const s = ropes[S[k]!]!.k; by.set(s, (by.get(s) ?? 0) + 1 / path_.length) }
    const area = areaOf(0)
    return area < 40 ? null : { p, box: box(p), area, by, keys: path_ }
  }
}
