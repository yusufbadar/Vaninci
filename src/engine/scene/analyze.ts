/**
 * Drawing -> Scene. Shaky strokes are cleaned, sorted into things, and the things into a picture. No network and no
 * neural net: geometry, and a table of weights that a regression drew from thousands of doodles (weights.ts).
 *
 *   clean.ts    one stroke, steadied                       geom.ts      what can be measured about it
 *   split.ts    which strokes belong together              features.ts  a group of strokes as a list of numbers
 *   look.ts     what a group looks like                    match.ts     weighed with the table
 *   parts.ts    where its roof, eyes or mast are (the finders are in find.ts, creatures.ts and crafts.ts)
 *   company.ts  what the neighbours say                    belong.ts    what hangs on a thing: shoulders, tails, lilies
 *   terrain.ts  horizon, hills, sea, rainbow, bridge       stage.ts     hour, light, mood, depth
 *   bloom.ts    flowers, trees, mushrooms by their build   sets.ts      a plant in its pot, a sitter in a frame
 *   erase.ts    what an eraser left
 *   writing.ts  names and words, looked for before everything else
 *   again.ts    lines gone over twice count once           hatch.ts     scribbles that colour something in
 *
 * This runs on every pointer move. Finished marks keep their identity, so whatever was worked out for them is found
 * again, and while a stroke is still under the pen nothing that was already recognised can change.
 */
import { BEASTS } from '../beasts.ts'
import { toLab } from '../color.ts'
import { floods, type Flood } from '../flood.ts'
import { box } from '../shapes.ts'
import type { Box, CleanStroke, Drawing, Kind, Mark, Mood, Path, Scene, SceneObject } from '../types.ts'
import { afloat, details } from './belong.ts'
import { bridged } from './bridge.ts'
import { grown } from './bloom.ts'
import { BROAD, inkOf, inkOfLive, lineOf, most, type Ink } from './clean.ts'
import { company, isOutside, tidy } from './company.ts'
import { headed } from './creatures.ts'
import { again } from './again.ts'
import { survivors } from './erase.ts'
import { holds, midX, midY, type Geo } from './geom.ts'
import { doubted } from './doubt.ts'
import { unmasked } from './heads.ts'
import { soaked } from './rain.ts'
import { lookAt, toneOf } from './look.ts'
import type { Guess } from './match.ts'
import { frameOf, pairOf } from './sets.ts'
import { clusters, split, SURE, type Thing } from './split.ts'
import { depth, horizonOf, inside, keyOf, lightsOf, moodOf, nightOf, rubbedOut } from './stage.ts'
import { isStaged, staged, type Staged } from './staged.ts'
import { strokeOf } from './stroke.ts'
import { ground, terrain, type Lie } from './terrain.ts'
import { wordsOf } from './writing.ts'

export type { Hint } from './staged.ts'

export interface AnalyzeOptions {
  /** 0 paint only what was drawn .. 1 complete the scene */
  imagination?: number
  seed?: number
  /** keys (see interpret.keyOf) of guesses the visitor waved away */
  ignore?: string[]
  /** strokes still under the pen (two with the mirror on). Their points grow between calls, so never cache them. */
  live?: readonly Mark[]
}

/**
 * Every drawing has luck of its own: which side the cypress stands on, how the clouds lie. It follows from
 * where the first mark begins, so it stays the same while the drawing grows and for everyone who opens it.
 */
function luck(marks: readonly Mark[], live: readonly Mark[]): Pick<Scene, 'seed' | 'from'> {
  const m = marks.find((k) => k.t !== 'eraser') ?? live.find((k) => k.t !== 'eraser')
  if (!m) return { seed: 7 }
  const from = [m.p[0]!, m.p[1]!] as const
  return { from, seed: ((Math.imul(Math.round(from[0]) + 7, 73856093) ^ Math.imul(Math.round(from[1]) + 3, 19349663)) >>> 9) + 1 }
}

type Read = Omit<Scene, 'imagination' | 'seed' | 'from'>
/** What has no name of its own. */
const DULL = new Set<Kind>(['form', 'line', 'mass'])
const ALIVE = new Set<string>([...BEASTS, 'bird', 'fish', 'butterfly', 'snowman', 'duck', 'snail'])

export function analyze(d: Drawing & Staged, o: AnalyzeOptions = {}): Scene {
  if (isStaged(d)) return staged(d, o)
  const base = settle(d.marks, o.ignore ?? d.not ?? []), live = o.live ?? [], strokes = base.strokes.slice()
  // who has drawn with the brush so far is drawing now as well
  const draws = strokes.some((s) => s.thin && s.tool !== d.marks[s.mark]?.t)
  live.forEach((m, j) => { if (m.p.length > 2 && m.t !== 'fill') strokes.push(strokeOf(inkOfLive(draws && BROAD.has(m.t) ? { ...m, t: 'pencil' } : m), d.marks.length + j)) })
  // the very first stroke is still under the pen: most of them mean nothing yet when it is lifted, and the picture must not jump then
  const first: Mood = strokes.some((s) => !s.thin && s.tool !== 'eraser') ? 'landscape' : 'abstract'
  return { ...base, strokes, objects: base.objects.slice(), mood: base.mood === 'empty' && !rubbedOut(strokes) ? first : base.mood, imagination: o.imagination ?? 1, live: live.length, ...luck(d.marks, live), ...(o.seed !== undefined && { seed: o.seed }) }
}

/** The last few readings: the drawing itself, and the one before an undo. */
const recent: { marks: Mark[]; ignore: string; read: Read }[] = []

/** Everything about the finished marks. Costs nothing until one is added, removed or changed. */
function settle(marks: readonly Mark[], ignore: readonly string[]): Read {
  const waved = ignore.join('|'), at = recent.findIndex((r) => r.ignore === waved && r.marks.length === marks.length && r.marks.every((m, i) => m === marks[i]))
  if (at >= 0) { const [r] = recent.splice(at, 1); recent.unshift(r!); return r!.read }
  // a guess that was waved away leaves its strokes as plain lines, whatever else they might look like
  const plain = new Set<number>()
  let read = closely(marks, plain)
  for (let k = 0; k < Math.min(ignore.length, 8); k++) {
    const gone = read.objects.filter((o) => ignore.includes(`${o.kind}:${read.strokes[o.strokes[0]!]!.mark}`))
    if (!gone.length) break
    for (const o of gone) for (const s of o.strokes) plain.add(read.strokes[s]!.mark)
    read = closely(marks, plain)
  }
  recent.unshift({ marks: marks.slice(), ignore: waved, read })
  recent.length = Math.min(recent.length, 4)
  return read
}

/** Does it mean something: a part of a thing with a name, the sky, the ground? */
const means = (s: CleanStroke, read: Read) => s.role === 'sky' || s.role === 'ground' || s.role === 'horizon' || (s.object >= 0 && !DULL.has(read.objects[s.object]!.kind))

/** What a bridged gap makes too easily; the second list only when half sure. */
const EASY: Kind[] = ['fence', 'rainbow', 'water', 'airplane'], LOOSE: Kind[] = ['dog', 'cat', 'cloud']
/**
 * Outlines whose strokes do not quite meet are closed, if the drawing means more then, or fewer lines are left over for nothing.
 * And if its strokes went to several things, as a cloud's did to a tree and the rain, when closed they are one thing beyond doubt.
 */
function closely(marks: readonly Mark[], refused: Set<number>): Read {
  const read = broadly(marks, refused)
  if (marks.length > CROWD) return read
  const open = read.strokes.filter((s) => s.thin && !s.closed && s.role !== 'letter' && !refused.has(s.mark)), idle = open.filter((s) => !means(s, read)).map((s) => s.mark), inks = open.length > 1 ? marks.map((m) => inkOf(m)) : []
  const count = (r: Read, k: Kind, least = 0) => r.objects.filter((o) => o.kind === k && o.conf >= least).length, fair = (now: Read) => EASY.every((k) => count(now, k) <= count(read, k)) && LOOSE.every((k) => count(now, k) <= Math.max(count(read, k), count(now, k, 0.8)))
  const sum = (r: Read) => new Set(r.strokes.filter((s) => means(s, r)).map((s) => s.mark)).size
  const near = idle.length > 1 ? bridged(marks, inks, idle) : null
  if (near) {
    const now = broadly(near.marks, refused)
    if (fair(now) && keeps(read, now) && (sum(now) > sum(read) || (sum(now) === sum(read) && count(now, 'line') < count(read, 'line')))) return now
  }
  const owner = (r: Read, mark: number) => r.objects.findIndex((o) => o.strokes.some((i) => r.strokes[i]!.mark === mark)), torn = open.length > 2 ? bridged(marks, inks, open.map((s) => s.mark), (ring) => ring.length > 2 && new Set(ring.map((m) => owner(read, m))).size > 1) : null
  if (!torn) return read
  const now = broadly(torn.marks, refused)
  return now.objects.length < read.objects.length && sum(now) >= sum(read) && torn.rings.every((ring) => { const o = now.objects[owner(now, ring[0]!)]; return !!o && o.conf > 0.9 && ring.every((m) => now.objects[owner(now, m)] === o) }) ? now : read
}

/**
 * A broad brush lays paint: a sky, a meadow, a patch of red. But many draw with it as with any pen, and then a leg is short and
 * fat and no patch at all. So where broad strokes are left over that mean nothing, the drawing is read again with them as lines,
 * and it stays that way if more of it means something then.
 */
function broadly(marks: readonly Mark[], refused: Set<number>): Read {
  const read = understand(marks, refused)
  if (marks.length > CROWD) return read
  const broad = read.strokes.filter((s) => !s.thin && BROAD.has(s.tool) && !inkOf(marks[s.mark]!).thin), idle = broad.filter((s) => !means(s, read))
  if (!idle.length) return read
  let best = read, most = new Set(read.strokes.filter((s) => means(s, read)).map((s) => s.mark)).size
  for (const some of idle.length < broad.length ? [idle, broad] : [idle]) {
    const lines = new Set(some.map((s) => s.mark)), now = understand(marks.map((m, i) => (lines.has(i) ? lineOf(m) : m)), refused)
    const n = new Set(now.strokes.filter((s) => means(s, now) && (!lines.has(s.mark) || (s.role !== '' && s.role !== 'detail'))).map((s) => s.mark)).size
    if (n > most) { best = now; most = n }
  }
  return best
}

/** What a scribble does: it colours something in, it is a line like any other (the crown of a tree, hair, grass), a tangle nobody asks about, or mere shading in black. */
type Part = 'paint' | 'line' | 'plain' | 'shade'
type Parts = ReadonlyMap<Ink, Part>
interface Scribble { ink: Ink; mark: number; part: Part }

/**
 * Reads a drawing in which something may have been coloured in with the crayon. A scribble that colours nothing we know may be
 * a thing itself or a part of one, so then the picture is read again with it as a line; but the grass scribbled under a house
 * must not turn the house into something else.
 */
function understand(marks: readonly Mark[], refused: Set<number>): Read {
  const pieces = survivors(marks), limit = most(pieces.flat()), seen = pieces.flatMap((l, mark) => l.map((m) => ({ ink: inkOf(m, limit), mark }))), inks = seen.map((k) => k.ink)
  const first: Scribble[] = seen.filter((k) => k.ink.wash && !refused.has(k.mark)).map((k) => ({ ...k, part: firstGuess(k.ink, inks) }))
  const look = (l: Scribble[]) => readAll(marks, refused, [], new Map(l.map((k) => [k.ink, k.part]))), as = (l: Scribble[], those: Scribble[], part: (k: Scribble) => Part) => l.map((k) => (those.some((q) => q.ink === k.ink) ? { ...k, part: part(k) } : k))
  let read = look(first), now = first
  if (seen.length > CROWD) return read
  const open = first.filter((k) => k.part !== 'line' && !settled(k, read))
  if (open.length) {
    const lines = as(first, open, () => 'line'), tried = look(lines), known = keeps(read, tried), one = tried.objects.length === 1 && tried.objects[0]!.conf > 0.95 && read.objects.every((o) => o.conf < 0.85) && read.objects.filter((o) => !DULL.has(o.kind)).length < 2 // all of it together is a thing beyond doubt
    // a black scribble in the middle of something is a part of it: an eye, a door. What has a name only as long as we look away has none.
    if (one || (!known && open.every((k) => plays(k, tried))) || open.some((k) => k.part === 'shade' && spoils(k, read, tried))) { read = tried; now = lines } else {
      now = as(first, open, (k) => (known && (plays(k, tried) || (k.part === 'shade' && named(k, tried))) ? 'line' : lastGuess(k, read)))
      if (now.some((k, i) => k.part !== first[i]!.part)) { const last = now.every((k, i) => k.part === lines[i]!.part) ? tried : look(now); if (keeps(read, last)) read = last; else now = first }
    }
  }
  // loops and zigzags that are no part of anything may be colour after all
  const idle = now.filter((k) => k.part === 'line' && !plays(k, read))
  if (idle.length) { const laid = as(now, idle, (k) => (k.ink.neutral ? 'shade' : 'paint')), other = look(laid); if (keeps(read, other) && laid.every((k, i) => k === now[i] || settled(k, other))) return other }
  // a black scribble on a head may be the hair
  const hair = now.filter((k) => k.part === 'shade' && ['face', 'figure'].includes(hostOf(k.ink.wash!.box, read.objects, k.ink.wash!)?.kind ?? ''))
  if (hair.length) { const other = look(as(now, hair, () => 'line')); if (keeps(read, other) && hair.every((k) => plays(k, other))) return other }
  return read
}

const sizeOf = (b: Box) => Math.max(1, b.w * b.h)
const midOf = (b: Box): [number, number] => [b.x + b.w / 2, b.y + b.h / 2]
const inBox = (b: Box, [x, y]: [number, number]) => x > b.x && x < b.x + b.w && y > b.y && y < b.y + b.h
/** A band of colour across a good part of the picture. */
const BAND = 400
/** Drawings with more strokes than this are read once, not in several ways. */
const CROWD = 600

function firstGuess(k: Ink, others: Ink[]): Part {
  const w = k.wash!, b = w.box
  if (w.covers!.blades && toneOf(k.color) === 'green') return 'line'
  if (!w.covers!.even && !others.some((q) => q !== k && q.closed && sizeOf(b) > 0.35 * sizeOf(q.box) && b.x > q.box.x - 12 && b.y > q.box.y - 12 && b.x + b.w < q.box.x + q.box.w + 12 && b.y + b.h < q.box.y + q.box.h + 12)) return 'line'
  // black is the colour of who chose none: it shades. Only a black sky is the night.
  return k.neutral && !(b.w > 620 && b.y + b.h / 2 < 300) ? 'shade' : 'paint'
}

/** It colours nothing in, and it is no part of anything either. */
const lastGuess = (k: Scribble, read: Read): Part => (k.part !== 'shade' || (read.horizonDrawn && k.ink.wash!.box.w > BAND / 2 && k.ink.wash!.box.y > read.horizon - 30) ? k.part : 'plain')

/** Does it colour the sky, the ground or a good part of something, or shade most of a thing we know? */
function settled(k: Scribble, read: Read): boolean {
  const b = k.ink.wash!.box, s = read.strokes.find((q) => q.mark === k.mark && q.regions)
  if (s && (s.role === 'sky' || s.role === 'ground')) return true
  const o = !s ? hostOf(b, read.objects, k.ink.wash!) : s.object >= 0 && read.objects[s.object]!.strokes.length > 1 ? read.objects[s.object]! : null
  if (!o || (k.part === 'shade' && (DULL.has(o.kind) || sizeOf(b) < 0.12 * sizeOf(o.box)))) return false
  const rings = [...o.strokes.map((i) => read.strokes[i]!).filter((q) => q.thin && q.closed).map((q) => q.pts), ...(o.outline ? [o.outline] : [])].filter((p) => lies(k.ink.wash!.pts, p))
  return sizeOf(b) > 0.3 * Math.min(sizeOf(o.box), ...rings.map((p) => sizeOf(box(p))))
}

const marksOf = (r: Read, o: SceneObject) => o.strokes.filter((i) => r.strokes[i]!.thin).map((i) => r.strokes[i]!.mark)
/** Is this thing still what it was? */
const stays = (o: SceneObject, was: Read, now: Read) => { const m = marksOf(was, o); return !m.length || now.objects.some((q) => q.kind === o.kind && marksOf(now, q).filter((i) => m.includes(i)).length >= 0.5 * m.length) }
const keeps = (was: Read, now: Read) => was.objects.every((o) => DULL.has(o.kind) || stays(o, was, now))
const spoils = (k: Scribble, was: Read, now: Read) => was.objects.some((o) => !DULL.has(o.kind) && inBox(o.box, midOf(k.ink.wash!.box)) && sizeOf(k.ink.wash!.box) < 0.3 * sizeOf(o.box) && !stays(o, was, now))

/** Does it belong to something with a name, if only as a detail? */
const named = (k: Scribble, read: Read) => read.strokes.some((s) => s.mark === k.mark && s.object >= 0 && !DULL.has(read.objects[s.object]!.kind))
/** Is it a real part of it, and not only something that lies on it? */
const plays = (k: Scribble, read: Read) => read.strokes.some((s) => s.mark === k.mark && (s.role === 'horizon' || (s.object >= 0 && !DULL.has(read.objects[s.object]!.kind) && s.role !== '' && s.role !== 'detail')))

/** The table is sure of what all the strokes are together, and it is not this: the hull of a boat is no hill, nor an arch of a bridge a rainbow. */
function partOf(l: Lie, sole: Guess | undefined, inks: Ink[]): boolean {
  if (!sole || l.kind === 'horizon' || l.kind === sole.kind || ['mountain', 'water'].includes(sole.kind)) return false
  // what runs from one side of the paper to the other is the land, almost whatever stands on it
  return sole.conf > (l.kind === 'rainbow' ? 0.6 : l.ids.length === 1 && inks[l.ids[0]!]!.geo.w > 800 ? 0.95 : 0.8)
}

/** Is this peak a pair of legs? Then its top hangs on the end of a line, and that line on a head. */
function carries(l: { ids: number[]; kind: string }, inks: Ink[], lines: number[]): boolean {
  if ((l.kind !== 'mountain' && l.kind !== 'hill') || l.ids.length > 2) return false
  const own = l.ids.map((i) => inks[i]!.geo), w = Math.max(...own.map((k) => k.box[2])) - Math.min(...own.map((k) => k.box[0]))
  let x = 0, y = Infinity
  for (const k of own) for (let i = 0; i < k.n; i++) if (k.y[i]! < y) { y = k.y[i]!; x = k.x[i]! }
  if (Math.max(...own.map((k) => k.box[3])) - y < 0.5 * w) return false // hills are flatter than that
  const rest = lines.filter((i) => !l.ids.includes(i)).map((i) => inks[i]!.geo)
  return rest.some((k) => {
    const a = k.y[0]! < k.y[k.n - 1]! ? 0 : k.n - 1, b = k.n - 1 - a
    if (k.closed || k.h < 1.2 * k.w || k.h < 12 || Math.hypot(k.x[b]! - x, k.y[b]! - y) > 0.3 * w) return false
    return rest.some((r) => r !== k && r.circ > 0.5 && r.gap < 0.35 && r.w < 1.6 * w && r.w > 0.2 * w && Math.abs(midX(r) - k.x[a]!) < 0.6 * r.w && Math.abs(r.box[3] - k.y[a]!) < 0.4 * r.h)
  })
}

/** `frame`: the strokes that run round the whole picture. What they hold is read as if they were not there. */
function readAll(marks: readonly Mark[], refused: Set<number>, frame: number[] = [], as: Parts = new Map()): Read {
  const inks: Ink[] = [], strokes: CleanStroke[] = [], pieces = survivors(marks), limit = most(pieces.flat()), plain = new Set(refused)
  const seen = pieces.flatMap((l, mark) => l.flatMap((m) => { const ink = inkOf(m, limit), part = as.get(ink); if (part === 'plain') plain.add(mark); return part === 'shade' ? [] : [{ ink: part === 'paint' ? ink.wash! : ink, mark }] })), twice = again(seen.map((k) => k.ink))
  seen.forEach((k, i) => { if (!twice.has(i)) { inks.push(k.ink); strokes.push(strokeOf(k.ink, k.mark)) } })
  const thin = strokes.map((_, i) => i).filter((i) => strokes[i]!.thin && !frame.includes(i))
  // writing first, or a name would be a fence, a fir or a tuft of grass
  const words = wordsOf(thin.map((i) => inks[i]!)).map((w) => w.map((p) => thin[p]!)), said = new Set(words.flat()), lines = said.size ? thin.filter((i) => !said.has(i)) : thin, things: Thing[] = [], flat: number[] = []
  // a box with eyes and a mouth in it and no other head is a head with corners
  const edge = frame.length < 3 ? frameOf(inks, lines) : -1, boxed = edge >= 0 && lines.length < 30 && inks[edge]!.geo.w < 1.35 * inks[edge]!.geo.h && headed(lookAt(lines.map((i) => inks[i]!)).g)?.head === inks[edge]!.geo
  if (edge >= 0 && !boxed) {
    const inner = readAll(marks, refused, [...frame, edge], as)
    const who = inner.objects.filter((o) => !DULL.has(o.kind)), known = who.some((o) => o.kind === 'figure' || (o.kind === 'face' && o.outline) || ALIVE.has(o.kind))
    // somebody who sits in it for a portrait is told by the box as much as by the lines
    if (known || (!(who.length < 2 && pairOf(inks, lines)) && (who.some((o) => o.kind !== 'face') || lookAt(lines.map((i) => inks[i]!)).fit('face') < 0.7))) return inner
  }

  // the lie of the land first
  const bare = lines.filter((i) => !plain.has(strokes[i]!.mark)), sole = lines.length && lines.length <= 40 ? lookAt(lines.map((i) => inks[i]!)).best[0] : undefined
  const lies = terrain(inks, bare).filter((l) => !partOf(l, sole, inks) && !carries(l, inks, lines)), taken = new Set(lies.flatMap((l) => l.ids)), rest = lines.filter((i) => !taken.has(i))
  const sub = rest.map((i) => inks[i]!), skip = (p: number) => plain.size > 0 && plain.has(strokes[rest[p]!]!.mark), all = sub.map((_, p) => p), sprung = grown(sub, all.filter((p) => !skip(p)))
  // the rest is taken apart by touch and by the order it was drawn in
  const gone = new Set(sprung.flatMap((t) => t.ids)), left = all.filter((p) => !gone.has(p)), cut = split(left.map((p) => sub[p]!), (q) => skip(left[q]!))
  const found = { things: [...sprung, ...cut.things.map((t) => moved(t, (q) => left[q]!))], loose: cut.loose.map((q) => left[q]!) }, waved = found.loose.filter(skip)
  ground(lies, inks, found.things.map((t) => ({ kind: t.kind, box: t.look.g.box })), sole?.kind === 'water' && sole.conf > 0.75)
  const sure = lies.filter((l) => l.conf >= SURE || found.things.some((t) => isOutside(t.kind)) || lies.some((q) => q !== l && q.conf >= SURE))
  const loose = soaked(sub, found.things, company(sub, found.things, found.loose.filter((p) => !waved.includes(p)), sure.filter((l) => l.kind !== 'rainbow' && l.kind !== 'bridge' && l.kind !== 'fence').map((l) => midY(inks[l.ids[0]!]!.geo)), sure.length > 0))
  for (const l of sure) if (l.kind === 'horizon') flat.push(...l.ids); else things.push({ ids: l.ids, look: lookAt(l.ids.map((i) => inks[i]!)), kind: l.kind, conf: Math.max(l.conf, 0.75), extra: l.extra, parts: l.parts })
  for (const t of found.things) things.push(moved(t, (p) => rest[p]!))
  const seas = [...sure.filter((l) => l.kind === 'water' || (l.kind === 'horizon' && toneOf(inks[l.ids[0]!]!.color) === 'blue' && !inks[l.ids[0]!]!.neutral)).map((l) => midY(inks[l.ids[0]!]!.geo)), ...things.filter((t) => t.kind === 'water').map((t) => t.look.g.box[1])]
  const penned = bottled(inks, lines, things)
  const over = doubted(inks, things, details(inks, things, tidy(inks, things, afloat(inks, things, unmasked(inks, things, loose.map((p) => rest[p]!)), seas))))
  things.sort((a, b) => a.ids[0]! - b.ids[0]!)

  const objects: SceneObject[] = things.map((t) => build(t, inks, strokes))
  unknown([...over, ...penned, ...waved.map((p) => rest[p]!), ...lies.filter((l) => !sure.includes(l)).flatMap((l) => l.ids), ...frame].sort((a, b) => a - b), inks, strokes, objects)
  words.forEach((w, n) => { for (const i of w) { const s = strokes[i]!; s.role = 'letter'; objects.push({ kind: s.closed ? 'form' : 'line', conf: 0.4, box: s.box, strokes: [i], outline: s.closed ? s.pts : null, tint: tintOf([i], inks, strokes), parts: { word: [n] }, z: 0 }) } })
  frames(strokes, objects, frame)
  const sea = horizon(flat, strokes, objects, inks)
  paint(marks, inks, strokes, objects)
  objects.forEach((o, i) => { for (const s of o.strokes) strokes[s]!.object = i; plainly(o, inks, strokes) })

  const mood = moodOf(objects, strokes, sea), drawn = strokes.find((s) => s.role === 'horizon'), lights = lightsOf(objects)
  depth(objects, mood)
  return { strokes, objects, mood, night: nightOf(objects, strokes), horizon: drawn ? level(drawn.pts) : horizonOf(objects, mood), horizonDrawn: !!drawn, lights, key: keyOf(lights) }
}

/** Waves in black inside a closed shape are the lines on a postcard or the meat in a bun, never the sea: they lose their name. */
function bottled(inks: Ink[], lines: number[], things: Thing[]): number[] {
  const out: number[] = []
  for (let n = things.length - 1; n >= 0; n--) {
    const t = things[n]!
    if (t.kind !== 'water' || lines.length > 40 || !t.ids.every((i) => inks[i]!.neutral)) continue
    const rest = lines.filter((i) => !t.ids.includes(i) && inks[i]!.geo.diag > 0.5 * t.look.g.w)
    if (rest.length && lookAt(rest.map((i) => inks[i]!)).g.loops.some((k) => k.w > 0.95 * t.look.g.w && t.ids.every((i) => holds(k, midX(inks[i]!.geo), midY(inks[i]!.geo))))) { out.push(...t.ids); things.splice(n, 1) }
  }
  return out
}

const level = (p: Path) => { let s = 0; for (let i = 1; i < p.length; i += 2) s += p[i]!; return (2 * s) / p.length }

function boxOf(ids: number[], strokes: CleanStroke[]): Box {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
  for (const i of ids) { const b = strokes[i]!.box; x0 = Math.min(x0, b.x); y0 = Math.min(y0, b.y); x1 = Math.max(x1, b.x + b.w); y1 = Math.max(y1, b.y + b.h) }
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }
}

/** The crayon most of it was drawn with; the main body counts double. */
const MAIN = new Set(['crown', 'wall', 'petal', 'outline', 'hull', 'body', 'cap', 'dome', 'ridge', 'ball'])
function tintOf(ids: number[], inks: Ink[], strokes: CleanStroke[], kind?: Kind): SceneObject['tint'] {
  const by = new Map<number, number>()
  let best: Ink | null = null, most = 0, all = 0, laid = false
  for (const i of ids) {
    const k = inks[i]!, w = (k.geo.len + 4) * (MAIN.has(strokes[i]!.role) ? 2 : 1)
    all += w
    // yellow hair makes nobody yellow
    if (k.neutral || (kind && SKIN.has(kind) && (strokes[i]!.role === 'hair' || strokes[i]!.role === 'mane'))) continue
    if (!k.thin) laid = true
    const v = (by.get(k.mark.c) ?? 0) + w
    by.set(k.mark.c, v)
    if (v > most) { most = v; best = k }
  }
  // a small red flag does not paint the castle: thin lines colour the whole only from a fifth of its ink
  return best && (laid || most > 0.2 * all) ? best.color : null
}

/** Whoever draws a whole head with one green pencil has not asked for green skin: a line colour and no more. Skin, straw and fur colours may stay a wish. */
const SKIN = new Set<string>(['face', 'figure', 'eye', ...BEASTS])
function plainly(o: SceneObject, inks: Ink[], strokes: CleanStroke[]) {
  const first = inks[o.strokes[0]!]!, t = toneOf(first.color)
  if (!SKIN.has(o.kind) || o.strokes.length < 3 || first.neutral || !['green', 'blue', 'purple', 'red'].includes(t) || !o.strokes.every((i) => strokes[i]!.thin && inks[i]!.mark.c === first.mark.c)) return
  o.tint = null
  for (const i of o.strokes) strokes[i]!.neutral = true
}

/** A stroke's own path if it is the whole outline, so that builders can tell; otherwise the loop closed with a straight line. */
function outlineOf(o: Geo | Path | null, ids: number[], inks: Ink[], strokes: CleanStroke[]): Path | null {
  if (!o || o instanceof Float32Array) return o
  const one = ids.find((i) => inks[i]!.geo === o)
  if (one !== undefined) { const s = strokes[one]!; return s.closed ? s.pts : Float32Array.from([...s.pts, s.pts[0]!, s.pts[1]!]) }
  const p: number[] = []
  for (let i = o.i0; i <= o.i1; i++) p.push(o.x[i]!, o.y[i]!)
  p.push(p[0]!, p[1]!)
  return Float32Array.from(p)
}

function build(t: Thing, inks: Ink[], strokes: CleanStroke[]): SceneObject {
  const kind = t.kind as Kind, f = t.look.find(kind), more = t.extra ?? [], ids = [...new Set([...t.ids, ...more.map((e) => e[0])])].sort((a, b) => a - b)
  if (f) for (const i of t.ids) strokes[i]!.role = f.roles.get(inks[i]!.geo) ?? ''
  for (const [i, role] of more) strokes[i]!.role = role
  return { kind, conf: t.conf, box: boxOf(ids, strokes), strokes: ids, outline: f ? outlineOf(f.outline, t.ids, inks, strokes) : null, tint: tintOf(ids, inks, strokes, kind), parts: { ...f?.parts, ...t.parts }, z: 0 }
}

/** The same thing with its strokes counted another way. */
const moved = (t: Thing, to: (i: number) => number): Thing => ({ ...t, ids: t.ids.map(to), ...(t.extra ? { extra: t.extra.map(([i, role]): [number, string] => [to(i), role]) } : {}) })

/** What we cannot name is painted as what it is: a closed shape gets a body, a line stays a line. */
function unknown(free: number[], inks: Ink[], strokes: CleanStroke[], objects: SceneObject[]) {
  const sub = free.map((i) => inks[i]!), used = new Set<number>()
  const add = (kind: Kind, ids: number[], outline: Path | null) => { ids.forEach((i) => used.add(i)); if (outline) strokes[ids[0]!]!.role = 'outline'; objects.push({ kind, conf: 0.4, box: boxOf(ids, strokes), strokes: ids, outline, tint: tintOf(ids, inks, strokes), parts: {}, z: 0 }) }
  for (const l of clusters(sub).lists) {
    const ids = l.map((p) => free[p]!), loops = ids.length > 1 && ids.length < 15 ? lookAt(ids.map((i) => inks[i]!)).g.loops : []
    for (const k of loops) if (k.of) { const own = ids.filter((i) => k.of!.includes(inks[i]!.geo)); if (own.every((i) => !used.has(i))) add('form', own, outlineOf(k, own, inks, strokes)) }
    for (const i of ids) if (!used.has(i)) { if (strokes[i]!.closed && inks[i]!.geo.diag > 9) add('form', [i], strokes[i]!.pts); else add('line', [i], null) }
  }
}

/** A box round the whole picture is its frame, and so is one round somebody and nothing else. */
function frames(strokes: CleanStroke[], objects: SceneObject[], frame: number[]) {
  if (objects.every((o) => DULL.has(o.kind))) return
  const who = objects.filter((o) => o.kind === 'face' || o.kind === 'figure')
  for (const o of objects) {
    if (o.kind !== 'form' || !o.outline) continue
    if (o.strokes.some((s) => frame.includes(s))) { o.parts = { frame: [1] }; for (const s of o.strokes) if (frame.includes(s)) strokes[s]!.role = 'frame'; continue }
    const b = o.box, within = (q: SceneObject) => q.box.x > b.x - 8 && q.box.y > b.y - 8 && q.box.x + q.box.w < b.x + b.w + 8 && q.box.y + q.box.h < b.y + b.h + 8
    if (!who.some(within) || objects.some((q) => q !== o && q.kind !== 'form' && !who.includes(q))) continue
    o.parts = { ...o.parts, frame: [1] }
    for (const s of o.strokes) strokes[s]!.role = 'frame'
  }
}

/** One level line is the horizon: the longest. Returns whether what lies below it is the sea. */
function horizon(flat: number[], strokes: CleanStroke[], objects: SceneObject[], inks: Ink[]): boolean {
  if (!flat.length) return false
  const main = flat.reduce((a, b) => (strokes[b]!.box.w > strokes[a]!.box.w * 1.05 ? b : a)), s = strokes[main]!
  s.role = 'horizon'
  for (const i of flat) if (i !== main) objects.push({ kind: 'line', conf: 0.4, box: strokes[i]!.box, strokes: [i], outline: null, tint: tintOf([i], inks, strokes), parts: {}, z: 0 })
  return (!s.neutral && toneOf(s.color) === 'blue') || objects.some((o) => o.kind === 'boat' || (o.kind === 'water' && !o.outline && !o.parts.banks && o.box.w > 1.5 * o.box.h && o.box.y > s.box.y - 20)) || (s.box.h > 7 && inks[main]!.geo.revY >= 7)
}

/** What spans the sky without filling it. */
const AIR = new Set<Kind>(['rainbow', 'rain'])

/** The largest outline of a fill as a closed line, and its box. The same as long as the fill is, and others are drawn after it. */
const mains = new WeakMap<Flood, { pts: Path; box: Box }>()
function mainOf(f: Flood): { pts: Path; box: Box } {
  let k = mains.get(f)
  if (!k) {
    const boxes = f.paths.map(box), areas = boxes.map((b) => b.w * b.h), at = areas.indexOf(Math.max(...areas)), p = f.paths[at]!
    mains.set(f, (k = { pts: Float32Array.from([...p, p[0]!, p[1]!]), box: boxes[at]! }))
  }
  return k
}

/** Bucket fills, sprays and broad brushes: the colour of something we know, of the sky or the ground, or a patch of paint. */
function paint(marks: readonly Mark[], inks: Ink[], strokes: CleanStroke[], objects: SceneObject[]) {
  const poured = marks.some((m) => m.t === 'fill') ? floods(marks) : null, drawn = strokes.find((s) => s.role === 'horizon'), edge = drawn ? level(drawn.pts) : null
  strokes.forEach((s, i) => {
    if (s.thin || s.tool === 'eraser') return
    const f = poured?.get(s.mark)
    if (f) {
      if (!f.paths.length) return
      const main = mainOf(f)
      s.pts = s.raw = main.pts
      Object.assign(s, { regions: f.paths, press: new Float32Array(main.pts.length / 2).fill(1), closed: true, box: { ...main.box }, prim: { type: 'free' } })
      if (f.area > 0.16 && (s.box.y < 12 || s.box.y + s.box.h > 788) && s.box.w > 700) { s.role = s.box.y < 12 ? 'sky' : 'ground'; return }
      const host = hostOf(s.box, objects)
      if (host) { join(host, i, s, strokes, f.area); return }
    } else {
      const k = inks[i]!, tone = k.neutral ? 'none' : toneOf(k.color), b = s.box, y = b.y + b.h / 2, wash = k.covers, about = hostOf(b, objects, wash ? k : undefined)
      // what fills most of a shape is the colour of that shape, however wide it is
      if (wash && about && !AIR.has(about.kind) && sizeOf(b) > 0.3 * sizeOf(about.box)) { join(about, i, s, strokes, wash.area); return }
      if (b.w > (wash ? BAND : 620)) {
        // a broad band right across: sky above the horizon, in any colour; and one band of a sunset lies under the other
        const field = tone === 'green' || tone === 'brown', under = strokes.some((q) => q.role === 'sky' && q.box.y + q.box.h > b.y - 2 * s.size && q.box.y < b.y)
        if (edge !== null ? y < edge - 8 : !field && (y < 330 || (y < 470 && under))) { s.role = 'sky'; return }
        if (y > (edge ?? 470) && tone !== 'blue') { s.role = 'ground'; return }
      }
      if (about) { join(about, i, s, strokes, wash ? wash.area : (b.w * b.h) / 800000); return }
      // a little grass scribbled under something
      if (wash && (tone === 'green' || tone === 'brown') && b.w > b.h && y > (edge ?? 470)) { s.role = 'ground'; return }
      const guess: Kind | null = tone === 'blue' && y > 440 && b.w > 260 && b.w > 1.3 * b.h ? 'water' : (tone === 'yellow' || tone === 'orange') && y < 330 && b.w < 340 && b.h < 340 && b.w < 1.6 * (b.h + s.size) && b.h < 1.6 * (b.w + s.size) ? 'sun' : null
      if (guess) {
        s.role = 'outline'
        const r = Math.max(b.w, b.h) / 2 + s.size * 0.3
        objects.push({ kind: guess, conf: 0.75, box: b, strokes: [i], outline: guess !== 'water' ? null : wash ? s.pts : around(k.geo, s.size / 2), tint: s.color, parts: guess === 'sun' ? { disc: [b.x + b.w / 2, y, r] } : {}, z: 0 })
        return
      }
    }
    objects.push({ kind: 'mass', conf: 0.4, box: s.box, strokes: [i], outline: f || inks[i]!.covers ? s.pts : null, tint: s.color, parts: {}, z: 0 })
  })
  // a disc without rays in a dark sky is the moon
  if (strokes.some((s) => s.role === 'sky' && toLab(s.color)[0] < 0.42)) for (const o of objects) if (o.kind === 'sun' && o.strokes.length < 3) o.kind = 'moon'
}

/** The outline of an area that was scribbled over. */
function around(g: Geo, pad: number): Path {
  const cx = midX(g), cy = midY(g), N = 28, r = new Float64Array(N), out: number[] = []
  for (let i = 0; i < g.n; i++) { const dx = g.x[i]! - cx, dy = g.y[i]! - cy, a = Math.floor((Math.atan2(dy, dx) / (2 * Math.PI) + 0.5) * N) % N; r[a] = Math.max(r[a]!, Math.hypot(dx, dy)) }
  for (let a = 0; a < N; a++) { const v = Math.max(r[a]!, 0.6 * (r[(a + 1) % N]! + r[(a + N - 1) % N]!)) + pad, t = ((a + 0.5) / N - 0.5) * 2 * Math.PI; out.push(cx + Math.cos(t) * v, cy + Math.sin(t) * v) }
  out.push(out[0]!, out[1]!)
  return Float32Array.from(out)
}

/** The smallest thing this patch of colour lies on. */
function hostOf(b: Box, objects: SceneObject[], wash?: Ink): SceneObject | null {
  const x = b.x + b.w / 2, y = b.y + b.h / 2
  let best: SceneObject | null = null
  for (const o of objects) {
    const q = o.box, pad = 0.1 * Math.max(q.w, q.h) + 6
    if (o.kind === 'mass' || o.kind === 'line' || b.x < q.x - pad || b.y < q.y - pad || b.x + b.w > q.x + q.w + pad || b.y + b.h > q.y + q.h + pad) continue
    if (o.outline && (wash ? !lies(wash.pts, o.outline) : b.w * b.h > 0.5 * q.w * q.h && !inside(o.outline, x, y))) continue
    if (!best || q.w * q.h < best.box.w * best.box.h) best = o
  }
  return best
}

/** Points spread over a coloured area. */
const spread = new WeakMap<Path, number[]>()
function pointsIn(area: Path): number[] {
  let k = spread.get(area)
  if (!k) {
    const b = box(area), N = 9
    spread.set(area, (k = []))
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const x = b.x + ((i + 0.5) / N) * b.w, y = b.y + ((j + 0.5) / N) * b.h; if (inside(area, x, y)) k.push(x, y) }
  }
  return k
}

/** Does most of a coloured area lie within an outline? */
function lies(area: Path, outline: Path): boolean {
  const p = pointsIn(area)
  let hit = 0
  for (let i = 0; i < p.length; i += 2) if (inside(outline, p[i]!, p[i + 1]!)) hit++
  return hit > 0.6 * (p.length / 2)
}

/** Colour laid on a part of something: it plays the same part. */
function join(o: SceneObject, i: number, s: CleanStroke, strokes: CleanStroke[], area: number) {
  const x = s.box.x + s.box.w / 2, y = s.box.y + s.box.h / 2
  let size = Infinity
  s.role = ''
  for (const j of o.strokes) { const k = strokes[j]!, a = k.box.w * k.box.h; if (k.thin && k.closed && a < size && inside(k.pts, x, y)) { size = a; s.role = k.role } }
  if (!s.role && o.parts.wall) s.role = y < o.parts.wall[1]! ? 'roof' : 'wall'
  if (!s.role && o.kind === 'tree') s.role = y > o.box.y + 0.7 * o.box.h && s.box.w < 0.5 * o.box.w ? 'trunk' : 'crown'
  if (!o.tint || MAIN.has(s.role) || area * 800000 > 0.4 * o.box.w * o.box.h) o.tint = s.color
  o.strokes.push(i)
}
