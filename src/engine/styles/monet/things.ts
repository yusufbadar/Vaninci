/**
 * Things the recogniser has no name for. The builder that serves every style (objects/plain.ts) answers them with bodies, rods and
 * fat letters. Here is decided what he takes of that: a body stays a body and whatever lies on it is a part of it; a head with an
 * eye in it is somebody who sits for him; and only writing, tangles and lines that lead nowhere are strokes of his brush.
 */
import { chroma, lightness, mix, shade } from '../../color.ts'
import type { Look } from '../../style.ts'
import { Material, type CleanStroke, type Fill, type Path, type RGB, type Scene } from '../../types.ts'
import { hull } from '../../scene/geom.ts'
import { curve, path } from '../../shapes.ts'
import { Mark } from './brushes.ts'
import { sweep } from './limbs.ts'
import { fullness } from './mend.ts'
import { HAIR } from './people.ts'
import { breadth, LOADED } from './hides.ts'
import { breadthOf, hulls, Ledger, once, round, type Shape, type Slot } from './kept.ts'
import { amid, around, boxOf, girth, type Four, within } from './shapes.ts'
import type { Touches } from './studio.ts'

type Thing = Scene['objects'][number]
/** Nothing but a line, and nothing round it that could tell what it might be: he answers it with a line of his own. */
export const loosely = (scene: Scene, o: Thing) => scene.mood === 'abstract' && (o.kind === 'line' || ((o.kind === 'form' || o.kind === 'heart') && !o.outline))
/** bodies that lines shut in, their limbs, and letters: things, whatever they were made of */
export const bodily = (f: Fill) => f.object !== undefined && f.mat === Material.object && (f.bulge ?? 0) > 0
/** the builder bends letters after the hand with this force and gives them this fineness; an arm or an ear is a stiffer rod, a ball of wool finer or coarser */
export const penned = (f: Fill) => bodily(f) && f.flow?.mode === 'contour' && f.flow.force === 0.95 && (f.detail === 0.75 || (f.detail === 0.7 && f.bulge === 0.4))
/** writing and ribbons arrive as flat shapes that follow the hand: they keep their colour, but the brush runs along the line once more */
export const lettering = (scene: Scene, f: Fill) => penned(f) && scene.objects[f.object!]?.kind === 'line'
const ribbon = (scene: Scene, f: Fill) => f.object !== undefined && scene.objects[f.object]?.kind === 'line' && f.mat === Material.object && !(f.bulge ?? 0) && (f.detail ?? 0) < 0.5
export const inked = (scene: Scene, f: Fill) => lettering(scene, f) || ribbon(scene, f)
/** an arm, a leg, a stalk: a thin body along a stroke */
const rodlike = (f: Fill) => bodily(f) && f.detail === 0.7 && f.bulge === 0.5 && !!f.flow && f.flow.mode !== 'ambient' && f.flow.force === 0.85 // a straight one has an angle, a bent one follows its edge
const inBox = (b: Four, x: number, y: number, d: number) => x > b[0] - d && x < b[2] + d && y > b[1] - d && y < b[3] + d
const loose = (o: Thing | undefined) => o?.kind === 'line' || o?.kind === 'form'

/** Round and round, or to and fro so often that nobody would call it a shape. Many people draw a circle twice round; that is still a circle. */
export const wound = once((s: CleanStroke): boolean => {
  const p = s.pts, n = p.length
  let run = 0, turn = 0
  for (let k = 2; k < n; k += 2) {
    const ax = p[k]! - p[k - 2]!, ay = p[k + 1]! - p[k - 1]!
    run += Math.hypot(ax, ay)
    if (k + 3 < n) { const bx = p[k + 2]! - p[k]!, by = p[k + 3]! - p[k + 1]!; turn += Math.atan2(ax * by - ay * bx, ax * bx + ay * by) }
  }
  return Math.abs(turn) > 2.6 * 2 * Math.PI || run > 5.4 * Math.max(40, Math.hypot(s.box.w, s.box.h))
})

/** The core shuts a spiral with a straight line from its end back to its beginning. How many points come before that line? 0: it is no spiral. */
export const uncoiled = once((s: CleanStroke): number => {
  const p = s.pts, n = p.length >> 1, size = Math.max(s.box.w, s.box.h)
  if (!s.closed || n < 24) return 0
  let turn = 0
  for (let k = 2; k + 3 < n * 2; k += 2) { const ax = p[k]! - p[k - 2]!, ay = p[k + 1]! - p[k - 1]!, bx = p[k + 2]! - p[k]!, by = p[k + 3]! - p[k + 1]!; turn += Math.atan2(ax * by - ay * bx, ax * bx + ay * by) }
  if (Math.abs(turn) < 1.55 * 2 * Math.PI) return 0
  let k = n - 2, dx = p[2 * n - 2]! - p[2 * n - 4]!, dy = p[2 * n - 1]! - p[2 * n - 3]!
  const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l
  while (k > 0) { const ax = p[2 * k]! - p[2 * k - 2]!, ay = p[2 * k + 1]! - p[2 * k - 1]!, m = Math.hypot(ax, ay) || 1; if ((ax * dx + ay * dy) / m < 0.985) break; k-- }
  return Math.hypot(p[2 * n - 2]! - p[2 * k]!, p[2 * n - 1]! - p[2 * k + 1]!) > 0.10 * size ? k + 1 : 0
})

export interface Unknown {
  /** strokes that stay strokes */
  threads: Set<number>
  /** somebody has written something */
  words: boolean
  /** marks that one body carries together, and the object whose fills that body is made of */
  parts: Map<number, number>
  /** open lines that grow out of a body or run across it, and whose colour they take */
  limbs: Map<number, number>
  /** those of them that shut in a corner with the body, both ends on it: a beak, an ear, the plates of a dragon */
  caps: Map<number, Path>
  /** the box of every body that carries parts */
  bodies: Map<number, Four>
  /** rounds in a row under a body, and how large that body is */
  wheels: Set<number>
  /** puffs that rise one after the other out of a chimney or a funnel, lowest first; `from`: the mouth of it */
  steam: { of: number[]; /** puffs that are strokes of a larger thing, not things themselves */ loose?: number[]; from: readonly [number, number] }[]
  /** stalks that stand side by side by the water, with whatever sits on their tips */
  reeds: Set<number>
  /** level strokes on the open sea */
  ripples: Set<number>
  /** a scribble the core has read as a pond, but it runs over a thing: the pencil once more, to and fro between its two edges */
  scrawls: Map<number, Path>
  /** strokes the builder has made into rods so thin that the brush of hand.ts loses them, and their colour: they are pulled by hand instead */
  rods: Map<number, RGB>
  /** bodies the builder has taken for letters */
  stout: { of: number; p: Path; c: RGB }[]
  /** what the builder made that he can do without: letters where there is a body, rods along the edge of one */
  gone: Set<Fill>
  bust: Bust | null
}
/** a head seen from the side */
interface Bust {
  /** the object it is made of, and its outline */
  of: number; body: Path
  /** a point in the eye */
  eye: readonly [number, number]
  /** the stroke that is forehead, nose and chin */
  face: Path | null
  /** strokes over the brow: hair, and the colour it was drawn in */
  locks: Path[]; dye: RGB | null
  /** box of the ear, and the stroke if somebody drew it */
  ear: Four; heard: Path | null
}

/** An almond with a dot in it, on a body taller than wide: nobody draws a fish or a car like that, it is a head. `all`: the marks on that body. */
function aside({ objects, strokes }: Scene, of: number, { p: body, b: [x0, y0, x1, y1] }: { p: Path; b: Four }, all: number[]): Bust | null {
  const w = x1 - x0, h = y1 - y0
  if (h <= 240 || h <= 0.9 * w) return null
  const mid = (o: Thing) => [o.box.x + o.box.w / 2, o.box.y + o.box.h / 2] as const, dot = (o: Thing) => Math.max(o.box.w, o.box.h) < 14, marks = all.flatMap((j) => objects[j]!.strokes).map((k) => ({ s: strokes[k]!, p: strokes[k]!.pts, b: boxOf({ paths: [strokes[k]!.pts] }) }))
  for (const i of all) {
    const { box: q, outline } = objects[i]!, [x, y] = mid(objects[i]!)
    if (!outline || q.w <= 1.25 * q.h || q.w >= 0.3 * w || y >= y0 + 0.62 * h || !all.some((j) => dot(objects[j]!) && within(outline, ...mid(objects[j]!)))) continue
    // two of them look at you, and that is no profile
    if (all.some((j) => { const r = objects[j]!.box; return j !== i && !!objects[j]!.outline && r.w > 0.45 * q.w && r.w < 2.2 * q.w && r.h < 2.5 * q.h && r.h < 0.9 * r.w && Math.abs(r.y + r.h / 2 - y) < 0.8 * Math.max(q.h, r.h) && Math.abs(r.x + r.w / 2 - x) < 0.6 * w && within(body, ...mid(objects[j]!)) })) continue
    // of all the strokes round the head the one that passes in front of the eye, close by, is the face; a small one behind the eye is the ear
    const away = (p: Path) => { let d = 1e9; for (let k = 0; k < p.length; k += 2) if (Math.abs(p[k + 1]! - y) < 14) d = Math.min(d, Math.abs(p[k]! - x)); return d }, back = x < (x0 + x1) / 2 ? 1 : -1, nook = x + back * 0.33 * h
    const face = marks.filter(({ b }) => b[1] < y && b[3] > y + 0.15 * h && b[3] - b[1] > 0.3 * h).sort((a, b) => away(a.p) - away(b.p))[0]
    const ear = marks.find(({ b }) => { const wide = b[2] - b[0], tall = b[3] - b[1], u = (b[0] + b[2]) / 2, v = (b[1] + b[3]) / 2; return tall > 0.05 * h && tall < 0.24 * h && wide < 0.2 * h && (u - x) * back > 0.12 * h && Math.abs(v - y) < 0.2 * h && amid(body, u, v, 0) })
    const locks = marks.filter(({ p, b }) => { let on = 0; for (let k = 0; k < p.length; k += 2) if (amid(body, p[k]!, p[k + 1]!, 5)) on += 2; return Math.max(b[2] - b[0], b[3] - b[1]) > 0.22 * w && (b[1] + b[3]) / 2 < y - 0.06 * h && on > 0.5 * p.length })
    return { of, body, eye: [x, y], face: face?.p ?? null, locks: locks.map((l) => l.p), dye: locks.find((l) => !l.s.neutral)?.s.color ?? null, ear: ear?.b ?? [nook - 0.035 * h, y - 0.02 * h, nook + 0.035 * h, y + 0.10 * h], heard: ear?.p ?? null }
  }
  return null
}

/** a body a stroke may lie on, and who lies on whom: before the closed shapes in a word are counted, and after */
type Body = Shape & { of: number; f?: Fill }
const bodiesBefore = new Ledger<Body, Slot<Body> | null>(7), bodiesAfter = new Ledger<Body, Slot<Body> | null>(7), rodsUnder = new Ledger<Body, Slot<Body>[]>(6)

/** Reads the drawing once more, with the eyes of somebody who wants to paint it. */
export function unknown(scene: Scene, fills: Fill[]): Unknown {
  const out: Unknown = { threads: new Set(), words: false, parts: new Map(), limbs: new Map(), caps: new Map(), bodies: new Map(), wheels: new Set(), steam: [], reeds: new Set(), ripples: new Set(), scrawls: new Map(), rods: new Map(), stout: [], gone: new Set(), bust: null }, { objects, strokes } = scene, { threads, parts, limbs } = out
  funnel(out, scene, fills)
  if (scene.mood === 'portrait' || !objects.some(loose)) return out
  const letters = fills.filter((f) => penned(f) && loose(objects[f.object!])), things = objects.filter((q) => !loose(q)), of = new Map<number, Fill[]>()
  out.words = objects.filter(loose).length > 1 && letters.length > 0 // the letters of a word are one shape and belong to one of its strokes
  for (const f of fills) if (f.object !== undefined && f.mat !== Material.shadow) { const l = of.get(f.object); if (l) l.push(f); else of.set(f.object, [f]) }
  const tangled = (o: Thing) => o.strokes.some((k) => wound(strokes[k]!)), thin = (o: Thing) => o.strokes.length > 0 && o.strokes.every((k) => strokes[k]!.thin), mid = (o: Thing) => [o.box.x + o.box.w / 2, o.box.y + o.box.h / 2] as const
  const body = (of: number, given: readonly Path[], f?: Fill): Body => { const paths = hulls(given); return { of, ...(f ? { f } : {}), paths, b: round(paths), tag: '' } }, solid = fills.filter((f) => bodily(f) && !penned(f)).map((f) => body(f.object!, f.paths, f))
  const lies = (s: Body, x: number, y: number, d: number) => s.paths.some(({ p, b }) => inBox(b, x, y, d) && around(p, x, y, d)), under = (x: number, y: number, d: number) => solid.find((s) => lies(s, x, y, d))
  const spots = (k: number, m = 10) => { const p = strokes[k]!.pts, n = p.length >> 1; return Array.from({ length: m }, (_, q) => { const i = Math.round((q / (m - 1)) * (n - 1)) * 2; return [p[i]!, p[i + 1]!] as const }) }
  /** whose body lies under most of every stroke of it */
  const bearer = (o: Thing) => { let by: number | undefined; for (const k of o.strokes) { const s = strokes[k]!, q = below.ask(s, () => { let on = 0, last: Slot<Body> | null = null; const close = below.near(s); for (const [x, y] of spots(k)) { const s = close.find((s) => lies(s.at, x, y, 7)); if (s) { on++; last = s } } return on < 6 ? null : last }); if (!q) return undefined; by = q.at.of } return by }
  let below = bodiesBefore.open(solid)
  // a letter holds nothing: a closed shape that has an eye or a wing in it is an animal, even with reeds beside it that look like writing
  if (out.words) objects.forEach((o, i) => { if (o.kind === 'form' && o.outline && thin(o) && !tangled(o) && breadthOf(o.outline) > 45 && bearer(o) === undefined && ((breadthOf(o.outline) > 70 && !o.parts.word) /* thicker than any letter, and not read as one */ || objects.some((q, j) => { const [x, y] = mid(q); return j !== i && loose(q) && Math.max(q.box.w, q.box.h) < 0.6 * Math.max(o.box.w, o.box.h) && within(o.outline!, x, y) }))) out.stout.push({ of: i, p: o.outline, c: letters[0]!.color }) })
  if (out.stout.length) { for (const { of, p } of out.stout) solid.push(body(of, [p])); below = bodiesAfter.open(solid) }
  if (out.stout.length) for (const f of letters) out.gone.add(f)
  objects.forEach((o, i) => { // a pond with a thing on top of it is one more loop of that thing
    if (o.kind !== 'water' || !o.outline) return
    const { x, y, w, h } = o.box; let n = 0, on = 0, by = -1
    for (let k = 0; k < 80; k++) { const u = x + w * ((k % 10) + 0.5) / 10, v = y + h * (Math.floor(k / 10) + 0.5) / 8; if (!within(o.outline, u, v)) continue; n++; const s = under(u, v, 0); if (s && s.of !== i && loose(objects[s.of])) { on++; by = s.of } }
    if (!n || on < 0.6 * n) return
    limbs.set(i, by); for (const f of of.get(i) ?? []) out.gone.add(f)
    const q = o.outline, to: number[] = []
    for (let u = x + 8, k = 0; u < x + w - 6; u += Math.max(15, w / 26), k++) { let lo = 1e9, hi = -1e9; for (let j = 0, m = q.length; j < m; j += 2) { const ax = q[j]!, bx = q[(j + 2) % m]!; if (ax > u !== bx > u) { const v = q[j + 1]! + ((q[(j + 3) % m]! - q[j + 1]!) * (u - ax)) / (bx - ax); lo = Math.min(lo, v); hi = Math.max(hi, v) } } if (hi > lo) { const v = k % 2 ? hi - 4 : lo + 4, l = to.length; if (l) for (let j = 1; j < 6; j++) to.push(to[l - 2]! + ((u - to[l - 2]!) * j) / 6, to[l - 1]! + ((v - to[l - 1]!) * j) / 6); to.push(u, v) } }
    if (to.length > 8) out.scrawls.set(i, path(to))
  })
  const crew = new Map<number, number[]>(), said = (o: Thing | undefined) => !!o?.parts.word /* read as a letter by scene/writing.ts */, plain = (o: Thing | undefined) => (loose(o) && !said(o)) || o?.kind === 'heart'
  if (solid.length) objects.forEach((o, i) => { const by = plain(o) && o.strokes.length ? bearer(o) : undefined; if (by !== undefined && plain(objects[by])) { const l = crew.get(by); if (l) l.push(i); else crew.set(by, [i]) } })
  // the loop of an a with a rod beside it is still handwriting: a thing has a closed shape in it, or a body of some size
  const real = new Set<number>(); for (const s of solid) if (s.paths.some(({ p }) => breadthOf(p) > 45) || crew.get(s.of)?.some((i) => objects[i]!.outline)) real.add(s.of)
  for (const [by, all] of crew) if (!real.has(by)) crew.delete(by); else if (all.length > 1) { for (const i of all) parts.set(i, by); out.bodies.set(by, solid.filter((s) => s.of === by).flatMap((s) => s.paths.map((q) => q.b)).reduce((a, b) => [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])])) }
  habits(out, scene, objects.map((o) => thin(o) && !tangled(o) && !said(o)))
  for (const i of [...out.wheels, ...out.steam.flatMap((s) => s.of)]) { parts.delete(i); for (const f of of.get(i) ?? []) out.gone.add(f) }
  for (const i of out.ripples) { parts.delete(i); const { x, y, w, h } = objects[i]!.box; for (const s of solid) if (s.f && rodlike(s.f) && s.paths.every(({ b }) => b[0] > x - 20 && b[2] < x + w + 20 && b[1] > y - 20 && b[3] < y + h + 20)) out.gone.add(s.f) }
  // what touches a body, or a line that does, belongs to it as long as it is no larger than the body itself
  const reach = new Map<number, number>(); for (const s of solid) for (const { b } of s.paths) reach.set(s.of, Math.max(reach.get(s.of) ?? 0, Math.hypot(b[2] - b[0], b[3] - b[1])))
  const free = objects.flatMap((o, i) => (o.kind === 'line' && !said(o) && !parts.has(i) && !out.ripples.has(i) && !out.reeds.has(i) && thin(o) && !tangled(o) ? [i] : []))
  for (let more = solid.length > 0 && free.length < 60, pass = 0; more && pass < 3; pass++) {
    more = false
    for (const i of free) if (!limbs.has(i)) {
      const o = objects[i]!, dots = o.strokes.flatMap((k) => spots(k, 7)), size = Math.hypot(o.box.w, o.box.h)
      let by = dots.map(([x, y]) => under(x, y, 13)?.of).find((q) => q !== undefined && plain(objects[q]) && size > 14)
      if (by === undefined) for (const [j, q] of limbs) { const { x, y, w, h } = objects[j]!.box; if (dots.some(([a, b]) => a > x - 13 && a < x + w + 13 && b > y - 13 && b < y + h + 13 && objects[j]!.strokes.some((k) => spots(k, 16).some(([c, d]) => Math.hypot(a - c, b - d) < 15)))) { by = q; break } }
      if (by === undefined || !real.has(by) || size > 1.7 * (reach.get(by) ?? 0)) continue
      limbs.set(i, by); more = true
      const p = strokes[o.strokes[0]!]!.pts, last = p.length - 2
      if (o.strokes.length === 1 && size < 0.3 * (reach.get(by) ?? 0) && under(p[0]!, p[1]!, 15) && under(p[last]!, p[last + 1]!, 15) && breadthOf(p) > 5) out.caps.set(i, p)
    }
  }
  const slim = solid.filter((s) => s.f && rodlike(s.f) && !out.gone.has(s.f) && s.paths.length === 1 && breadthOf(s.paths[0]!.p) < 9)
  rodsUnder.open(slim)
  if (slim.length) objects.forEach((o, i) => {
    if (!plain(o) || o.strokes.length !== 1 || out.wheels.has(i) || out.ripples.has(i) || out.reeds.has(i) || out.caps.has(i) || Math.max(o.box.w, o.box.h) < 40) return
    const [k] = o.strokes as [number], s = strokes[k]!, long = Math.hypot(o.box.w, o.box.h), along = rodsUnder.ask(s, () => { const near = rodsUnder.near(s), all = near.length ? spots(k) : []; return near.filter(({ at: { paths: [q] } }) => { let off = 0; return all.every(([x, y]) => (inBox(q!.b, x, y, 6) && around(q!.p, x, y, 6)) || ++off < 3) }) }) // eight spots of ten
    const mine = along.map((q) => q.at).filter(({ b }) => Math.abs(Math.hypot(b[2] - b[0], b[3] - b[1]) - long) < 0.25 * long + 8)
    if (!mine.length) return
    parts.delete(i); limbs.set(i, mine[0]!.of); out.rods.set(i, mine[0]!.f!.color); for (const m of mine) out.gone.add(m.f!)
    for (const s of solid) if (s.f && rodlike(s.f) && s.paths.length === 1 && mine.some(({ paths: [q] }) => q!.b.every((v, k) => Math.abs(v - s.paths[0]!.b[k]!) < 8))) out.gone.add(s.f) // its dark underside, a little thicker
  })
  objects.forEach((o, i) => {
    if (parts.has(i) || limbs.has(i) || out.wheels.has(i) || out.ripples.has(i) || out.reeds.has(i) || out.steam.some((s) => s.of.includes(i)) || !loose(o) || !thin(o)) return
    if (said(o)) { threads.add(i); return }
    const own = of.get(i) ?? [], [cx, cy] = mid(o)
    if (o.kind === 'form' ? tangled(o) || (out.words && !out.stout.some((s) => s.of === i) /* a body, and a body has no line round it */ && (!own.length || own.some(penned)))
      : scene.mood === 'abstract' || (own.length ? own.every((f) => f.mat === Material.object) : !things.some((q) => cx > q.box.x && cx < q.box.x + q.box.w && cy > q.box.y && cy < q.box.y + q.box.h))) threads.add(i) // a scratch on a wall is part of the wall
  })
  for (const [by, all] of crew) {
    if (all.length < 2) continue
    const own = solid.filter((s) => s.of === by), body = own.flatMap((s) => s.paths).sort((a, b) => breadthOf(b.p) - breadthOf(a.p))[0]
    if (!body) continue
    // where the body did not quite follow the pencil the builder has laid a rod: along the edge of a thing that would be an outline
    for (const s of own) if (s.f && rodlike(s.f)) { let on = 0, n = 0; for (const { p } of s.paths) for (let k = 0; k < p.length; k += 4) { n++; if (around(body.p, p[k]!, p[k + 1]!, 20) && !amid(body.p, p[k]!, p[k + 1]!, 20)) on++ } if (on > n * 0.8) out.gone.add(s.f) }
    out.bust ??= aside(scene, by, body, all)
  }
  return out
}

/** What a child knows and no recogniser has to: rounds under a body are wheels, puffs over a chimney are steam, stalks by the water reeds, and a level stroke on the sea is a ripple. `clean`: thin strokes that are no tangle. */
function habits(out: Unknown, scene: Scene, clean: boolean[]) {
  const { objects, mood } = scene, open = mood === 'landscape' || mood === 'seascape'
  const ring = (p: Path) => { let r = 0; for (let q = 0, w = p.length - 2; q < p.length; w = q, q += 2) r += Math.hypot(p[q]! - p[w]!, p[q + 1]! - p[w + 1]!); return (4 * Math.PI * breadthOf(p)) / Math.max(r, 1) } // a circle has 1, a square .79
  const all = objects.map((o, i) => { const { x, y, w, h } = o.box; return { i, o, x: x + w / 2, y: y + h / 2, w, h, top: y, foot: y + h, s: Math.max(w, h) } }), shut = all.filter((c) => c.o.kind === 'form' && !!c.o.outline && clean[c.i]! && c.s < 200)
  const rolls = shut.filter((c) => c.s > 18 && c.w < 1.35 * c.h && c.h < 1.35 * c.w && ring(c.o.outline!) > 0.8 && all.some((b) => b !== c && b.o.kind === 'form' && !!b.o.outline && b.s > 1.4 * c.s && Math.abs(c.x - b.x) < b.w / 2 + 0.3 * c.s && Math.abs(c.y - b.foot) < 0.75 * c.s))
  for (const c of rolls) if (rolls.some((d) => d !== c && Math.abs(d.y - c.y) < 0.5 * c.s && d.s < 1.8 * c.s && c.s < 1.8 * d.s)) out.wheels.add(c.i)
  const stalks = !open ? [] : all.filter((c) => c.o.kind === 'line' && clean[c.i]! && c.h > 60 && c.h < 420 && c.h > 4.5 * Math.max(c.w, 8) && c.foot > scene.horizon - 30 && !all.some((b) => b.o.kind !== 'line' && b.s > 0.6 * c.h && Math.abs(b.x - c.x) < b.w / 2 + 8 && Math.abs(b.y - c.y) < (b.h + c.h) / 2) && !all.some((b) => b !== c && b.o.kind === 'line' && b.s > c.h && b.top < c.top + 10 && b.foot > c.top - 10 && c.x > b.x - b.w / 2 - 8 && c.x < b.x + b.w / 2 + 8)) // its tip is free: what hangs from a cable is a bridge
  for (const c of stalks) if (stalks.some((d) => d !== c && Math.abs(d.x - c.x) < 90 && Math.abs(d.foot - c.foot) < 80)) { out.reeds.add(c.i); for (const d of shut) if (d.s < 0.45 * c.h && Math.abs(d.x - c.x) < d.w + 8 && Math.abs(d.y - c.top) < d.h) out.reeds.add(d.i) }
  // a puff is round and rises over the one before it; a candle is slender, a flame is yellow, and both stand side by side
  const hot = (c: (typeof all)[number]) => c.o.strokes.some((k) => { const s = scene.strokes[k]!; return !s.neutral && s.color[0] > s.color[2] + 0.18 }), owners = new Set(out.parts.values())
  const puffs = shut.filter((c) => c.w < 1.9 * c.h && c.h < 1.6 * c.w && c.s > 16 && ring(c.o.outline!) > 0.55 && !hot(c) && !owners.has(c.i) && !out.parts.has(c.i) && !out.wheels.has(c.i) && !out.reeds.has(c.i) && !all.some((b) => b !== c && b.o.kind !== 'sun' && Math.abs(b.x - c.x) < (b.w + c.w) / 2 && Math.abs(b.y - c.y) < (b.h + c.h) / 2 - 6)), sources = all.filter((b) => ['form', 'line', 'house', 'castle', 'car', 'boat', 'mountain'].includes(b.o.kind) && !puffs.includes(b) && (mood !== 'abstract' || owners.has(b.i))) // rings over a square on an empty sheet are rings
  for (const c of [...puffs].sort((a, b) => b.foot - a.foot)) {
    if (out.steam.some((s) => s.of.includes(c.i))) continue
    const near = (a: (typeof all)[number], b: (typeof all)[number]) => Math.hypot(a.x - b.x, a.y - b.y) < 0.8 * (a.s + b.s) + 10, chain = [c]
    for (let more = true; more;) { more = false; for (const d of puffs) if (!chain.includes(d) && chain.every((q) => q.y - d.y > 0.18 * d.s) && chain.some((q) => near(q, d))) { chain.push(d); more = true } }
    // the lowest of them is often taken for the sun
    const low = all.find((d) => d.o.kind === 'sun' && d.s < 1.3 * c.s && near(d, c) && d.y > c.y); if (low && chain.length > 1) chain.unshift(low)
    const first = chain[0]!, from = sources.find((b) => b.top - first.foot > -12 && b.top - first.foot < 1.6 * first.s + 12 && Math.abs(first.x - b.x) < b.w / 2 + first.s)
    if (from && chain.length > 1) out.steam.push({ of: chain.map((q) => q.i), from: [Math.abs(first.x - from.x) < from.w / 2 && from.o.kind !== 'line' ? first.x : from.x, from.top] })
  }
  if (mood === 'seascape') for (const c of all) if (c.o.kind === 'line' && clean[c.i]! && c.w > 110 && c.h < 0.22 * c.w && c.y > scene.horizon - 14) out.ripples.add(c.i)
}

/** An engine is read as a car, and the rings that rise from its funnel as windows of it, the lowest perhaps as the sun: no window hangs in the air above a roof. */
function funnel(out: Unknown, { objects, strokes }: Scene, fills: Fill[]) {
  const mid = (b: { x: number; y: number; w: number; h: number }) => [b.x + b.w / 2, b.y + b.h / 2, Math.max(b.w, b.h)] as const
  for (const [i, o] of objects.entries()) {
    if (o.kind !== 'car' || o.strokes.length < 4) continue
    const own = o.strokes.map((k) => ({ k, s: strokes[k]!, b: strokes[k]!.box })), roof = own.find((q) => q.s.role === 'body')?.b.y ?? o.box.y + o.box.h * 0.5
    const rings = own.filter(({ k, s, b }) => s.role === 'window' && s.closed && b.y + b.h < roof - 6 && b.w < 1.9 * b.h && b.h < 1.6 * b.w && !own.some((q) => q.k !== k && q.b.x < b.x && q.b.y < b.y && q.b.x + q.b.w > b.x + b.w && q.b.y + q.b.h > b.y + b.h)).sort((p, q) => q.b.y + q.b.h - p.b.y - p.b.h)
    const chain = rings.filter(({ b }, j) => { const [x, y, d] = mid(b), before = rings[j - 1]; if (!before) return true; const [u, v, e] = mid(before.b); return v - y > 0.18 * d && Math.hypot(x - u, y - v) < 0.9 * (d + e) + 10 })
    if (!chain.length) continue
    const [x, y, d] = mid(chain[0]!.b), sun = objects.findIndex((q) => { const [u, v, e] = mid(q.box); return q.kind === 'sun' && e < 1.3 * d && v > y && Math.hypot(x - u, y - v) < 0.9 * (d + e) + 10 })
    if (chain.length + (sun < 0 ? 0 : 1) < 2) continue
    const low = sun < 0 ? chain[0]!.b : objects[sun]!.box, [lx, , ls] = mid(low), pipe = own.filter((q) => !chain.includes(q) && Math.abs(mid(q.b)[0] - lx) < ls && q.b.y > low.y + low.h - 12).sort((p, q) => p.b.y - q.b.y)[0]
    out.steam.push({ of: sun < 0 ? [] : [sun], loose: chain.map((q) => q.k), from: [pipe ? mid(pipe.b)[0] : lx, pipe ? pipe.b.y : roof] })
    for (const f of fills) if (f.object === i && f.mat === Material.object) { const [x0, y0, x1, y1] = boxOf(f); if (chain.some(({ b }) => x0 > b.x - 8 && y0 > b.y - 8 && x1 < b.x + b.w + 8 && y1 < b.y + b.h + 8)) out.gone.add(f) }
  }
}

/** Steam as it hangs under the roof of the Gare Saint-Lazare (1877): scrubbed on, blue and violet below, cream where the light goes through, one cloud running into the next. */
export function vapour(t: Touches, scene: Scene, look: Look, { of, loose: rings = [], from }: Unknown['steam'][number], air: (c: RGB) => RGB, foggy: boolean) {
  const role = (r: Parameters<Look['role']>[0]) => look.role(r, scene.night), [kx, ky] = scene.key, rnd = t.from(scene.seed + 7100 + (of[0] ?? rings[0]!)), puffs = [...of.map((i) => { const { box, strokes, kind } = scene.objects[i]!; return { box, s: scene.strokes[strokes[0] ?? -1], sun: kind === 'sun' } }), ...rings.map((k) => ({ box: scene.strokes[k]!.box, s: scene.strokes[k], sun: false }))].map(({ box, s, sun }) => ({ x: box.x + box.w / 2, y: box.y + box.h / 2, rx: box.w / 2, ry: box.h / 2, c: !s || s.neutral || sun ? null : look.tint(s.color) }))
  /** `lit` from -1, the violet belly of a cloud, to 1, its crown */
  const wisp = (x: number, y: number, len: number, wid: number, a: number, lit: number, own: RGB | null, wide: boolean) => { const v = Math.max(0, Math.min(1, 0.5 + 0.5 * lit)), c = foggy ? mix(mix(role('shadow'), role('hillFar'), 0.35), role('skyLow'), 0.5 * v) /* over his harbour it was coal smoke */ : mix(mix(role('cloudShade'), role('shadow'), 0.34), mix(role('cloud'), role('cloudShade'), 0.12), v); t.put({ x, y, len, wid, ang: a, bend: 0.7 * (rnd() - 0.4), brush: wide || rnd() < 0.4 ? Mark.scrub : rnd() < 0.6 ? Mark.touch : Mark.comma, c: air(own ? mix(own, c, 0.5) : c), c2: air(mix(c, role('cloud'), foggy ? 0.1 : 0.45)), sink: foggy ? 0.25 : v > 0.55 ? -0.10 : 0, alpha: (wide ? 0.95 : 0.9) * (foggy ? 0.72 : 1), dry: wide ? 0.34 : 0.46, height: wide ? 0.7 : 1 + 0.6 * v }) }
  let [px, py] = from, pr = 8
  for (const { x, y, rx, ry, c } of puffs) {
    const r = Math.min(rx, ry), n = Math.max(3, Math.round(Math.hypot(x - px, y - py) / 9)), rise = Math.atan2(y - py, x - px)
    for (let k = 0; k < n; k++) { const u = (k + rnd()) / n, w = pr + (r - pr) * u; wisp(px + (x - px) * u + (rnd() - 0.5) * w * 0.5, py + (y - py) * u + (rnd() - 0.5) * w * 0.4, Math.max(12, w * 1.5), Math.max(7, w * 0.8), rise + (rnd() - 0.5) * 1.2, rnd() * 1.2 - 0.7, c, k % 3 < 2) } // it rises
    for (let k = 0; k < 11; k++) { const a = k * 2.39996, d = Math.sqrt((k + 0.4) / 11) * 0.72, dy = Math.sin(a) * d; wisp(x + Math.cos(a) * d * rx, y + dy * ry, r * 1.25, r * 0.72, (rnd() - 0.5) * 1.1, -dy * 1.1 - 0.15 + (rnd() - 0.5) * 0.4, c, true) }
    for (let k = 0, m = Math.round(12 + Math.min(22, (rx * ry) / 130)); k < m; k++) { const a = k * 2.39996 + 1, d = Math.sqrt((k + 0.5) / m), dx = Math.cos(a) * d, dy = Math.sin(a) * d; wisp(x + dx * rx, y + dy * ry, r * (0.55 + 0.4 * rnd()), Math.max(4, r * (0.22 + 0.14 * rnd())), a + 1.2 + (rnd() - 0.5) * 1.3, (dx * kx + dy * ky) * 0.8 - dy * 0.9 + (rnd() - 0.5) * 0.6, c, false) }
    px = x; py = y; pr = r
  }
}

/** Reeds at the edge of the pond: blades that bend out of one tuft, slender stalks between them, a cob of brown on the tip, and all of it once more below in broken bars. */
export function rushes(t: Touches, scene: Scene, look: Look, reeds: ReadonlySet<number>, wet: (y: number) => boolean, air: (c: RGB) => RGB) {
  const role = (r: Parameters<Look['role']>[0]) => look.role(r, scene.night), dark = mix(role('foliageDark'), role('waterDeep'), 0.25), green = mix(role('foliage'), role('foliageDark'), 0.35), light = mix(role('foliage'), role('foliageLight'), 0.55), cork = shade(mix(role('trunk'), role('fur'), 0.45), -0.16 * (1 - scene.night))
  const of = [...reeds].map((i) => { const o = scene.objects[i]!, s = scene.strokes[o.strokes[0]!]!; return { i, o, s, own: s.neutral ? null : look.tint(s.color) } }), stalks = of.filter((r) => r.o.kind === 'line')
  for (const { i, o: { box: { x, y, w, h } }, own } of stalks) {
    const rnd = t.from(scene.seed + 7700 + i), foot = y + h
    for (let k = 0; k < 9; k++) { const s = rnd() < 0.5 ? 1 : -1, tall = h * (0.35 + 0.55 * rnd()), lean = s * (0.04 + 0.26 * rnd()), a = -Math.PI / 2 + lean, bx = x + w / 2 + s * 9 * rnd(), c = k < 4 ? dark : k < 7 ? green : light; t.put({ x: bx + Math.cos(a) * tall * 0.48, y: foot - 2 + Math.sin(a) * tall * 0.48, len: tall, wid: 5 + 3.5 * rnd(), ang: a, bend: s * (0.15 + 0.5 * rnd()), brush: Mark.comma, c: air(own ? mix(c, own, 0.5) : c), c2: air(green), dry: 0.42, height: 0.9 }) }
    if (wet(foot)) for (let k = 0; k < 9; k++) { const down = 5 + k * h * 0.07 + 5 * rnd(); if (foot + down < 794) t.put({ x: x + w / 2 + (rnd() - 0.5) * (8 + down * 0.12), y: foot + down, len: 16 + 14 * rnd(), wid: 4 + 2.5 * rnd(), ang: (rnd() - 0.5) * 0.14, brush: rnd() < 0.5 ? Mark.touch : Mark.slab, c: air(mix(own ?? dark, role('water'), 0.15 + down / 500)), alpha: 0.9 - down / 480, dry: 0.45, height: 0.7, move: 4 }) }
  }
  for (const { i, s, own } of stalks) { // the stalk itself, as the hand drew it
    const p = s.pts, n = p.length >> 1, rnd = t.from(scene.seed + 7800 + i), at = (u: number) => { const k = Math.round(u * (n - 1)) * 2; return [p[k]!, p[k + 1]!] as const }, parts = Math.max(1, Math.round(Math.hypot(s.box.w, s.box.h) / 90))
    for (let k = 0; k < parts; k++) { const a = at(k / parts), m = at((k + 0.5) / parts), b = at((k + 1) / parts); for (const [o, wid, c] of [[0, 8.5, dark], [-1.8, 3.4, light]] as const) t.put({ ...sweep(a, m, b), x: (a[0] + b[0]) / 2 + o, y: (a[1] + b[1]) / 2, wid: wid * (0.9 + 0.2 * rnd()), brush: Mark.touch, c: air(own ? shade(own, o ? 0.08 : -0.06) : c), dry: o ? 0.5 : 0.25, height: o ? 1.3 : 1 }) }
  }
  for (const { i, o: { kind, box: { x, y, w, h } }, own } of of) if (kind !== 'line') {
    const rnd = t.from(scene.seed + 7900 + i), up = h > w ? Math.PI / 2 : 0, long = Math.max(w, h), wide = Math.max(8, Math.min(w, h)), c = own ?? cork
    for (const [o, l, q, d] of [[0, 1.05, 1.05, 0], [-0.22, 0.7, 0.5, 0.09], [0.24, 0.8, 0.45, -0.08]] as const) t.put({ x: x + w / 2 + (up ? o * wide : 0), y: y + h / 2 + (up ? 0 : o * wide), len: long * l, wid: wide * q, ang: up + (rnd() - 0.5) * 0.12, brush: Mark.touch, c: air(shade(c, d)), c2: air(shade(c, d + 0.04)), dry: 0.24, height: 1.3 })
  }
}

/** A wheel: a dark tyre, something lighter inside, broken spokes. */
export function wheel(scene: Scene, look: Look, i: number, body: RGB): Fill[] {
  const role = (r: Parameters<Look['role']>[0]) => look.role(r, scene.night), o = scene.objects[i]!, s = scene.strokes[o.strokes[0]!]!, p = o.outline!, { x, y, w, h } = o.box, cx = x + w / 2, cy = y + h / 2, tyre = s.neutral ? mix(role('shadow'), role('trunk'), 0.5) : look.tint(s.color), inner = (k: number) => p.map((v, q) => (q % 2 ? cy + (v - cy) * k : cx + (v - cx) * k)) as Path
  const dark = shade(tyre, Math.min(0, 0.42 - lightness(tyre))), rim = mix(mix(body, role('stone'), 0.45), role('cloudShade'), 0.2)
  return [[p, dark, 0.35, 0.6], [inner(0.64), rim, 0.2, 0.72], [inner(0.2), dark, 0.3, 0.85]].map(([q, c, bulge, detail]) => ({ type: 'fill', paths: [q as Path], color: shade(c as RGB, 0.03), color2: shade(c as RGB, -0.07), grad: [x, y, x + w, y + h], mat: Material.object, object: i, bulge: bulge as number, detail: detail as number, flow: { mode: 'swirl', at: [cx, cy] } }) satisfies Fill)
}
export function spokes(t: Touches, scene: Scene, look: Look, i: number, air: (c: RGB) => RGB) {
  const role = (r: Parameters<Look['role']>[0]) => look.role(r, scene.night), { x, y, w, h } = scene.objects[i]!.box, cx = x + w / 2, cy = y + h / 2, rnd = t.from(scene.seed + 7300 + i), turn = rnd() * 3, c = air(mix(role('shadow'), role('trunk'), 0.4))
  for (let k = 0; k < 6; k++) { const a = turn + (k * Math.PI) / 3; if (rnd() < 0.82) t.put({ x: cx + Math.cos(a) * w * 0.17, y: cy + Math.sin(a) * h * 0.17, len: Math.max(6, w * 0.27), wid: Math.max(2.4, w * 0.055), ang: a, brush: Mark.touch, c, alpha: 0.85, dry: 0.4, height: 0.9 }) }
  const [kx, ky] = scene.key, a = Math.atan2(ky, kx); t.put({ x: cx + Math.cos(a) * w * 0.40, y: cy + Math.sin(a) * h * 0.40, len: w * 0.42, wid: Math.max(3, w * 0.09), ang: a + Math.PI / 2, bend: 0.9, brush: Mark.comma, c: air(mix(role('shadow'), role('skyLow'), 0.45)), alpha: 0.85, dry: 0.45, height: 1.1 }) // the light on the iron
}

/** A wave somebody drew over the sea: flecks that follow it, dark in the trough, a glint above, the way his ripples lie. */
export function ripple(t: Touches, scene: Scene, look: Look, i: number, air: (c: RGB) => RGB) {
  const role = (r: Parameters<Look['role']>[0]) => look.role(r, scene.night)
  for (const q of scene.objects[i]!.strokes) {
    const s = scene.strokes[q]!, p = s.raw ?? s.pts, rnd = t.from(scene.seed + 7500 + Math.round(p[0]! * 3) + Math.round(p[1]! * 3) * 4099), own = s.neutral ? mix(role('waterDeep'), role('shadow'), 0.4) : look.tint(s.color), dark = shade(mix(own, role('waterDeep'), 0.45), -0.05), glint = mix(role('waterLight'), role('skyLow'), 0.4)
    let gone = 0, next = 4
    for (let k = 2; k < p.length; k += 2) {
      const ax = p[k - 2]!, ay = p[k - 1]!, dx = p[k]! - ax, dy = p[k + 1]! - ay, d = Math.hypot(dx, dy)
      for (; next <= gone + d; next += 9 + 9 * rnd()) {
        const u = (next - gone) / d, r = rnd(), v = rnd(), x = ax + dx * u, y = ay + dy * u, ang = Math.atan2(dy, dx), lie = Math.atan(Math.tan(ang) * 0.7)
        t.put({ x, y: y + (r - 0.4) * 9, len: 22 + 34 * v, wid: 5 + 4 * r, ang: lie, bend: (v - 0.5) * 0.3, brush: r < 0.55 ? Mark.touch : r < 0.8 ? Mark.comma : Mark.drag, c: air(v < 0.45 ? dark : own), c2: air(mix(own, role('water'), 0.35)), sink: -0.07, alpha: 0.92, dry: 0.42, height: 1, move: 3 })
        if (v > 0.62) t.put({ x: x + 10 * r, y: y - 8 - 4 * r, len: 16 + 24 * r, wid: 3.4 + 2 * v, ang: lie, brush: Mark.drag, c: air(glint), alpha: 0.85, dry: 0.5, height: 1.2, move: 3 })
      }
      gone += d
    }
  }
}

/** A body for a closed shape that got none: lighter toward the light, in two layers, as the builder would have made it. */
export const solidly = (p: Path, c: RGB, object: number, [kx, ky]: Scene['key']): Fill[] => {
  const [x0, y0, x1, y1] = boxOf({ paths: [p] }), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, w = x1 - x0, h = y1 - y0, inner = p.map((v, i) => (i % 2 ? cy + ky * h * 0.07 + (v - cy) * 0.80 : cx + kx * w * 0.07 + (v - cx) * 0.80)) as Path
  const layer = (q: Path, a: RGB, b: RGB, detail: number): Fill => ({ type: 'fill', paths: [q], color: a, color2: b, grad: [cx + kx * w * 0.5, cy + ky * h * 0.5, cx - kx * w * 0.5, cy - ky * h * 0.5], mat: Material.object, object, bulge: 0.85, detail, flow: { mode: 'contour', force: 0.9 } })
  return [layer(p, c, shade(c, -0.12), 0.35), layer(inner, shade(c, 0.05), shade(c, -0.04), 0.45)]
}

/**
 * The builder cuts every outline that has corners into a gem, a plane to each side and a table on top. With eight sides and far
 * from convex it is no stone but a hand, a rabbit, a leaf: he models it round, and what hangs on it is of the same stuff.
 */
export function supple(fills: Fill[], { limbs, rods }: Unknown, key: Scene['key']): Fill[] {
  const soft = new Map<number, RGB>(), out: Fill[] = []
  for (let i = 0; i < fills.length; i++) {
    const f = fills[i]!, of = f.object, p = f.paths[0]; out.push(f)
    if (of === undefined || !p || !bodily(f) || f.bulge !== 0.15 || f.detail !== 0.4) continue
    let k = i + 1; while (fills[k]?.object === of && fills[k]!.detail === 0.45 && !fills[k]!.bulge && fills[k]!.flow?.mode === 'angle') k++
    if (k - i < 9 || fills[k]?.object !== of || fills[k]!.bulge !== 0.08 || fullness(p) > 0.82) continue
    out[out.length - 1] = solidly(p, f.color, of, key)[0]!; soft.set(of, f.color); i = k // one layer: a smaller one inside would close the gaps between the fingers
  }
  if (!soft.size) return fills
  for (const [i, of] of limbs) if (soft.has(of) && rods.has(i)) rods.set(i, soft.get(of)!)
  return out.map((f) => { const c = f.object === undefined ? undefined : soft.get(f.object); return c && rodlike(f) ? { ...f, color: shade(c, lightness(f.color) < 0.6 ? -0.12 : 0), color2: undefined } : f })
}

/** A round thing with lines in it is a clock, a coin, a wheel of cheese, not a ball: it stays flat, with a rim round it, and the lines can be read. An egg with stripes keeps half its belly. */
export function dials(fills: Fill[], { objects, strokes }: Scene, { parts, bust }: Unknown): Fill[] {
  const ruled = new Map<number, Four[]>()
  for (const [i, by] of parts) { const o = objects[i]!; if (o.kind === 'line' && by !== bust?.of && o.strokes.some((k) => !strokes[k]!.closed)) { const l = ruled.get(by), b: Four = [o.box.x, o.box.y, o.box.x + o.box.w, o.box.y + o.box.h]; if (l) l.push(b); else ruled.set(by, [b]) } }
  if (!ruled.size) return fills
  const out: Fill[] = [], flat = new Set<Fill['part']>()
  for (const f of fills) {
    if (f.part !== undefined && flat.has(f.part)) continue // the light and the shade that made a ball of it
    const p = f.paths[0], in_ = f.object === undefined ? undefined : ruled.get(f.object)
    if (!in_ || !p || !bodily(f) || f.bulge !== 0.85 || f.part === undefined || girth(p) < 60 || fullness(p) < 0.93) { out.push(f); continue }
    const [x0, y0, x1, y1] = boxOf(f), w = x1 - x0, h = y1 - y0, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, size = Math.min(w, h)
    if (Math.max(w, h) > 1.5 * size || !in_.some((b) => Math.max(b[2] - b[0], b[3] - b[1]) > 0.2 * size && within(p, (b[0] + b[2]) / 2, (b[1] + b[3]) / 2))) { out.push(f); continue }
    flat.add(f.part)
    const lie: Fill['flow'] = { mode: 'angle', at: [-0.6], force: 0.8 }
    if (Math.max(w, h) > 1.18 * size) out.push({ ...f, color2: shade(f.color, -0.09), bulge: 0.45 })
    else out.push({ ...f, color: shade(f.color, -0.07), color2: shade(f.color, -0.15), bulge: 0.35 }, { ...f, paths: [p.map((v, i) => (i % 2 ? cy + (v - cy) * 0.87 : cx + (v - cx) * 0.87)) as Path], color: shade(f.color, 0.05), color2: shade(f.color, -0.03), bulge: 0.1, flow: lie })
  }
  return out
}

/** Whoever goes round a thing twice leaves slivers between the two lines, and the builder gives each a colour of its own. What is thin and hugs the edge of a large body belongs to it. */
export function slivers(fills: Fill[], { objects, strokes }: Scene): Fill[] {
  const trunks = new Map<number, { f: Fill; p: Path; g: number }>()
  for (const f of fills) { const p = f.paths[0]; if (f.object === undefined || !p || f.bulge !== 0.85 || !bodily(f) || objects[f.object]!.kind !== 'form') continue; const g = girth(p), t = trunks.get(f.object); if (g > 60 && (!t || g > t.g) && objects[f.object]!.strokes.every((k) => strokes[k]!.neutral)) trunks.set(f.object, { f, p, g }) }
  if (!trunks.size) return fills
  return fills.map((f) => {
    const t = f.object === undefined ? undefined : trunks.get(f.object), p = f.paths[0]
    if (!t || !p || f.mat !== Material.object || penned(f) || girth(p) > 15) return f
    for (let k = 0, hop = 2 * Math.max(1, p.length >> 4); k < p.length; k += hop) { const x = p[k]!, y = p[k + 1]!; let near = false; for (let q = 0; q < t.p.length && !near; q += 2) near = Math.abs(t.p[q]! - x) + Math.abs(t.p[q + 1]! - y) < 44; if (!near) return f }
    const own = (c: RGB) => shade(t.f.color, Math.max(-0.16, Math.min(0.08, lightness(c) - 0.72)))
    return { ...f, color: own(f.color), ...(f.color2 ? { color2: own(f.color2) } : {}) }
  })
}

/** Marks a body without a name for a broad brush (hand.ts, `broad`) and tells it by the fineness how large the thing is. */
export function broadly(fills: Fill[], scene: Scene): Fill[] {
  let size = 0
  return fills.map((f) => {
    const o = f.object === undefined ? undefined : scene.objects[f.object], p = f.paths[0]
    if (o && (o.kind === 'table' || o.kind === 'chair') && f.mat === Material.wood && !f.glow && (f.detail ?? 1) < 0.62 && !(f.bulge ?? 0)) return { ...f, glow: LOADED }
    if (!p || !o || (o.kind !== 'heart' && !loose(o)) || f.mat !== Material.object || f.glow || (f.detail ?? 1) > 0.45 || inked(scene, f) || penned(f)) return f
    const own = girth(p); size = f.bulge ? own : Math.max(own, size * 0.75) // a plane of a cut stone goes by the stone
    return { ...f, glow: LOADED, detail: breadth(size) }
  })
}

/** What he adds to such a head by hand. The line from forehead to chin is the likeness: strokes of flesh run along it inside, strokes of the wall outside. And an eye: a dull light, a dark dab that looks ahead, a lid. */
export function features(t: Touches, scene: Scene, { body, eye: [ex, ey], face, ear: [e0, e1, e2, e3], heard }: Bust, look: Look) {
  const role = (r: Parameters<Look['role']>[0]) => look.role(r, scene.night), [x0, y0, x1, y1] = boxOf({ paths: [body] }), h = y1 - y0, cx = (x0 + x1) / 2, cy = y0 + h * 0.42, [kx, ky] = scene.key, skin = role('skin'), dim = role('skinShade'), day = scene.night < 0.5
  const deep = mix(role('shadow'), role('hair'), 0.55), ink = shade(deep, (day ? 0.32 : 0.24) - lightness(deep)), ahead = ex < cx ? -1 : 1, s = h / 580, rnd = t.from(scene.seed + 515)
  if (face) for (const out of [true, false]) {
    let gone = 0, next = 6
    for (let k = 2; k < face.length; k += 2) {
      const ax = face[k - 2]!, ay = face[k - 1]!, d = Math.hypot(face[k]! - ax, face[k + 1]! - ay)
      for (; next <= gone + d; next += (out ? 17 : 11) * s * (0.8 + 0.4 * rnd())) {
        const m = Math.min(face.length - 2, k + 4), n = Math.max(0, k - 4), u = (next - gone) / d, a = Math.atan2(face[m + 1]! - face[n + 1]!, face[m]! - face[n]!), x = ax + (face[k]! - ax) * u, y = ay + (face[k + 1]! - ay) * u, side = -Math.sin(a) * (cx - x) + Math.cos(a) * (cy - y) > 0 ? 1 : -1, nx = -Math.sin(a) * side, ny = Math.cos(a) * side, lit = -nx * kx - ny * ky, r = rnd(), o = (out ? -9.5 : 5 + 3 * r) * s
        if (out) t.put({ x: x + nx * o, y: y + ny * o, len: 34 * s, wid: 14 * s, ang: a + (r - 0.5) * 0.12, brush: Mark.touch, c: role('wallpaper'), sink: 0.86, alpha: 0.62, dry: 0.5, height: 0.6 })
        else t.put({ x: x + nx * o, y: y + ny * o, len: (17 + 9 * r) * s, wid: 11 * s, ang: a + (r - 0.5) * 0.16, brush: r < 0.6 ? Mark.touch : Mark.comma, c: shade(mix(skin, dim, 0.30 - 0.30 * lit), 0.03 * lit + (r - 0.5) * 0.03), c2: mix(skin, role('cheek'), 0.3), dry: 0.28, height: 0.9 })
      }
      gone += d
    }
  }
  if (heard) { // an ear: a warm leaf with a dark hollow and a light rim
    const x = (e0 + e2) / 2, y = (e1 + e3) / 2, w = Math.max(e2 - e0, h * 0.06), l = Math.max(e3 - e1, h * 0.10), warm = mix(skin, role('cheek'), 0.4)
    t.put({ x, y, len: l * 1.12, wid: w * 1.05, ang: Math.PI / 2 + ahead * 0.16, brush: Mark.leaf, c: warm, c2: mix(warm, dim, 0.35), dry: 0.16, height: 0.8 })
    t.put({ x: x + ahead * w * 0.06, y: y + l * 0.02, len: l * 0.56, wid: w * 0.42, ang: Math.PI / 2 + ahead * 0.2, brush: Mark.comma, c: mix(dim, role('lip'), 0.4), c2: mix(dim, role('shadow'), 0.4), alpha: 0.85, dry: 0.3, height: 0.6 })
    t.put({ ...sweep([x + ahead * w * 0.40, y - l * 0.22], [x - ahead * w * 0.10, y - l * 0.62], [x - ahead * w * 0.46, y + l * 0.08]), x: x - ahead * w * 0.12, y: y - l * 0.30, wid: w * 0.26, brush: Mark.comma, c: shade(warm, 0.06), dry: 0.3, height: 1 })
  }
  const w = 46 * s, e = 21 * s, dull = mix(mix(dim, role('skyLow'), 0.45), role('shadow'), 0.10), iris = mix(role('iris'), ink, 0.45)
  t.put({ x: ex, y: ey - e * 0.95, len: w * 1.5, wid: e * 0.8, ang: 0.06 * ahead, bend: 0.25, brush: Mark.scrub, c: mix(dim, role('shadow'), 0.28), alpha: 0.6, dry: 0.55, height: 0.5 })
  t.put({ x: ex, y: ey, len: w * 1.02, wid: e * 0.92, ang: 0.02, brush: Mark.leaf, c: dull, c2: shade(dull, 0.06), dry: 0.2, height: 0.7 })
  t.put({ x: ex + ahead * w * 0.16, y: ey + e * 0.02, len: e * 1.02, wid: e * 0.78, ang: 1.5, brush: Mark.touch, c: iris, c2: role('iris'), dry: 0.3, height: 0.8 })
  t.put({ x: ex + ahead * w * 0.18, y: ey, len: e * 0.52, wid: e * 0.42, ang: 0.4, brush: Mark.touch, c: ink, dry: 0.25, height: 0.8 })
  t.put({ ...sweep([ex + ahead * w * 0.56, ey + e * 0.04], [ex + ahead * w * 0.08, ey - e * 0.50], [ex - ahead * w * 0.58, ey + e * 0.06]), x: ex, y: ey - e * 0.36, wid: e * 0.34, brush: Mark.comma, c: ink, alpha: 0.92, dry: 0.35, height: 0.9 })
  t.put({ ...sweep([ex + ahead * w * 0.40, ey + e * 0.40], [ex, ey + e * 0.58], [ex - ahead * w * 0.42, ey + e * 0.36]), x: ex, y: ey + e * 0.52, wid: e * 0.20, brush: Mark.drag, c: mix(dim, role('lip'), 0.35), alpha: 0.75, dry: 0.5, height: 0.8 })
  t.put({ x: ex + ahead * w * 0.24, y: ey - e * 0.18, len: 5.5 * s, wid: 4 * s, ang: 0.4, brush: Mark.touch, c: mix(role('cloud'), role('skyLow'), 0.3), dry: 0.2, height: 1.2 })
}

/** The head of somebody drawn from the side: flesh, hair, and a dress down to the edge of the canvas, so that nobody floats. */
export function sitter(fills: Fill[], bust: Bust, look: Look, night: number): Fill[] {
  const role = (r: Parameters<Look['role']>[0]) => look.role(r, night), skin = role('skin'), locks = bust.dye ? mix(role('hair'), look.tint(bust.dye), 0.75) : role('hair'), [x0, y0, x1, y1] = boxOf({ paths: [bust.body] }), h = y1 - y0, out: Fill[] = []
  const own = fills.filter((f) => f.object === bust.of && bodily(f)), base = own.find((f) => f.paths.some((p) => girth(p) > 0.9 * girth(bust.body)))
  for (const f of fills) {
    if ((f.object === bust.of && (f.mat === Material.shadow || rodlike(f))) || (f.object === undefined && f.mat === Material.backdrop && f.paths.length)) continue // nobody stands on a floor here, and his walls are one tone in many strokes
    const b = boxOf(f)
    if (f.object === bust.of && b[3] - b[1] < h * 0.12 && Math.hypot((b[0] + b[2]) / 2 - bust.eye[0], (b[1] + b[3]) / 2 - bust.eye[1]) < h * 0.05) continue // the eye is laid by hand
    if (!base || f.object !== bust.of || !bodily(f)) { out.push(f); continue }
    const same = Math.abs(chroma(f.color) - chroma(base.color)) < 0.02 && b[3] - b[1] > h * 0.4, dress = (c: RGB, to: RGB, k: number) => shade(to, (lightness(c) - lightness(base.color)) * k)
    if (same) out.push({ ...f, mat: Material.skin, detail: 0.5, color: dress(f.color, skin, 0.6), ...(f.color2 ? { color2: mix(dress(f.color2, skin, 0.6), role('skinShade'), 0.3) } : {}) })
    else if ((b[1] + b[3]) / 2 < y0 + h * 0.45 && b[2] - b[0] > (x1 - x0) * 0.2) out.push({ ...f, mat: Material.foliage, glow: HAIR, detail: 0.5, color: mix(locks, f.color, 0.2), color2: mix(shade(locks, -0.08), role('shadow'), 0.2) })
    else out.push(f)
  }
  // what the pencil says of nose, lips and chin, before the builder smoothed it
  if (bust.face && base) { const at = out.findLastIndex((f) => f.object === bust.of && f.mat === Material.skin); out.splice(at + 1, 0, { type: 'fill', paths: [bust.face], color: shade(skin, 0.01), color2: mix(skin, role('skinShade'), 0.25), grad: [x0, y0, x0, y1], mat: Material.skin, object: bust.of, bulge: 0.2, detail: 0.6, flow: { mode: 'contour', force: 0.9 } }) }
  // hair is a mass: all that lies between the strokes that mean hair and the crown of the head, and behind the ear down to the nape
  if (bust.locks.length && base) {
    const b = boxOf({ paths: bust.locks }), px: number[] = [], py: number[] = [], p = bust.locks.reduce((a, q) => (q.length > a.length ? q : a)), m = p.length - 2, body = bust.body, n = body.length >> 1, [e0, e1, e2, e3] = bust.ear
    for (const q of bust.locks) for (let k = 0; k < q.length; k += 2) { px.push(q[k]!); py.push(q[k + 1]!) }
    const to = bust.eye[0] < (x0 + x1) / 2 ? 1 : -1, front = px.reduce((a, x, k) => (x * to < px[a]! * to ? k : a), 0), fx = px[front]!, fy = py[front]!, back = to > 0 ? e2 : e0, before = to > 0 ? e0 : e2, low = e3 + h * 0.05
    for (let k = 0; k < body.length; k += 2) if (body[k]! > b[0] - 6 && body[k]! < b[2] + 6 && body[k + 1]! < b[1] + (b[3] - b[1]) * 0.35) { px.push(body[k]!); py.push(body[k + 1]!) }
    const order = px.map((_, k) => k).sort((q, r) => px[q]! - px[r]! || py[q]! - py[r]!), sx = order.map((k) => px[k]!), sy = order.map((k) => py[k]!)
    // round the skull from where the hair begins to the nape, and back over the ear
    let start = 0, nape = 0, far = 1e9, near = 1e9
    for (let k = 0; k < n; k++) { const x = body[k * 2]!, y = body[k * 2 + 1]!, d = Math.hypot(x - fx, y - fy), q = (x - back) * to > 0 ? Math.abs(y - low) : 1e9; if (d < near) { near = d; start = k } if (q < far) { far = q; nape = k } }
    const way = (d: number) => { const out: number[] = []; for (let k = start, i = 0; i <= n; k = (k + d + n) % n, i++) { out.push(body[k * 2]!, body[k * 2 + 1]!); if (k === nape) break } return out }, mean = (q: number[]) => q.reduce((v, y, i) => v + (i % 2 ? y : 0), 0) / q.length, a = way(1), z = way(-1), skull = mean(a) < mean(z) ? a : z, nx = body[nape * 2]!, ny = body[nape * 2 + 1]!, tx = before - to * h * 0.07, ty = e1 - h * 0.02
    const cap = [...skull, nx - to * h * 0.09, ny + h * 0.012, back + to * h * 0.03, e3 + h * 0.015, back + to * h * 0.012, e1 + h * 0.03, (e0 + e2) / 2, e1 - h * 0.018, before - to * h * 0.008, e1 + h * 0.015, before - to * h * 0.03, e1 + (e3 - e1) * 0.65, tx, ty, fx + (tx - fx) * 0.45, fy + (ty - fy) * 0.58]
    const at = out.findLastIndex((f) => f.object === bust.of && f.mat === Material.skin), hair = (path: Path, flow: Fill['flow']): Fill => ({ type: 'fill', paths: [path], color: shade(locks, 0.02), color2: mix(shade(locks, -0.08), role('shadow'), 0.2), grad: [fx, fy, nx, ny], mat: Material.foliage, glow: HAIR, object: bust.of, bulge: 0.5, detail: 0.5, flow: flow! })
    out.splice(at + 1, 0, ...(far < h * 0.12 && near < h * 0.12 ? [hair(curve(cap, true, 3), { mode: 'contour', force: 0.9 })] : []), hair(curve(hull(sx, sy, 0, sx.length - 1).flatMap((k) => [sx[k]!, sy[k]!]), true, 4), { mode: 'angle', at: [Math.atan2(p[m + 1]! - p[1]!, p[m]! - p[0]!)], force: 0.8 }))
  }
  // the neck runs into the dress wherever it was cut off
  let lo = 1e9, hi = -1e9; for (let k = 0; k < bust.body.length; k += 2) if (bust.body[k + 1]! > y1 - h * 0.05) { lo = Math.min(lo, bust.body[k]!); hi = Math.max(hi, bust.body[k]!) }
  const w = Math.max(hi - lo, h * 0.16), m = (lo + hi) / 2, top = y1 - h * 0.05, c = role('cloth')
  if (y1 > 440) out.push({ type: 'fill', paths: [curve([m - w * 0.62, top + 4, m - w * 0.2, top + h * 0.06, m + w * 0.3, top + h * 0.05, m + w * 0.64, top - 2, m + w * 1.15, top + h * 0.10, m + w * 1.75, top + h * 0.24, m + w * 2.1, 830, m - w * 2.0, 830, m - w * 1.6, top + h * 0.24, m - w * 1.05, top + h * 0.12], true, 6)], color: shade(c, 0.03), color2: mix(shade(c, -0.10), role('shadow'), 0.25), grad: [m - w * 2, top, m + w * 2, 830], mat: Material.cloth, object: bust.of, bulge: 0.4, detail: 0.3 })
  return out
}
