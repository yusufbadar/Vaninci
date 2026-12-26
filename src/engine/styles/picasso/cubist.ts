/** Cubist mode: from a scene to a sheet of shapes and lines. */
import type { Look } from '../../style.ts'
import type { Composition, Kind, Scene, SceneObject } from '../../types.ts'
import { lumpOf } from './gather.ts'
import { type Poly, axis, bounds, centre, clamp, hull, key, size } from './geom.ts'
import { cutout, drawnFloor, playing, pointsOf, shapeOf, stacked, strokesOf, through, weight } from './cuts.ts'
import { outdoors } from './outdoors.ts'
import { boards, guitar, room, stillLife, studio, table } from './rooms.ts'
import { reread, script } from './reading.ts'
import { Stage, seedOf } from './stage.ts'
import { furniture, openAir, skirting } from './herd.ts'
import { type Lent, Memory, parted } from './memo.ts'
import { type CubistComposition, composed } from './sheet.ts'
import * as t from './things.ts'
import * as b from './beings.ts'
import { beast, perched } from './beasts.ts'
import { borrowed } from './borrowed.ts'
import { fence } from './craft.ts'
import { gatesOf, open } from './gates.ts'
import * as p from './plain.ts'
import * as w from './wares.ts'

const strings: t.Recipe = (s, o, k) => {
  // the body is the loop they drew; the neck is whatever runs out of it
  const all = strokesOf(s, o).filter((e) => e.thin), loop = playing(s, o, 'outline', 'body').map((e) => cutout(e, 0.014)).filter((p): p is Poly => !!p).sort((p, r) => size(r) - size(p))[0], skin = hull(pointsOf(s, o))
  if (loop && all.length > 1 && size(loop) < size(skin) * 0.86) {
    const [cx, cy] = centre(loop)
    let far = 0, ux = 1, uy = 0
    for (let i = 0; i < skin.length; i += 2) { const d = Math.hypot(skin[i]! - cx, skin[i + 1]! - cy); if (d > far) { far = d; ux = (skin[i]! - cx) / d; uy = (skin[i + 1]! - cy) / d } }
    let t0 = 0, t1 = 0, v = 0
    for (let i = 0; i < loop.length; i += 2) { const x = loop[i]! - cx, y = loop[i + 1]! - cy, t = x * ux + y * uy; t0 = Math.min(t0, t); t1 = Math.max(t1, t); v = Math.max(v, Math.abs(y * ux - x * uy)) }
    if (far > t1 * 1.12) return guitar(s, cx + ux * t0, cy + uy * t0, cx + ux * far, cy + uy * far, v * 2, k, weight(far - t0), o.tint ? s.tint(o.tint) : undefined, { p: loop, l: t1 - t0, hole: o.parts.hole })
  }
  const q = shapeOf(s, o), a = axis(q), c = Math.cos(a.a) * a.l / 2, v = Math.sin(a.a) * a.l / 2, up = v > 0 ? -1 : 1
  // the wide end is the body
  guitar(s, a.cx - c * up, a.cy - v * up, a.cx + c * up, a.cy + v * up, clamp(a.w, a.l * 0.25, a.l * 0.6), k, weight(a.l), o.tint ? s.tint(o.tint) : undefined)
}
/** What each kind of thing is cut from. Anything not listed is taken apart loop by loop. */
/** What is not named here is borrowed: the shared builder's parts, cut and painted his way. */
export const RECIPES: Partial<Record<Kind, t.Recipe>> = {
  house: t.house, castle: t.castle, tree: t.tree, conifer: t.conifer, palm: t.palm, flower: t.flower, mushroom: t.mushroom, apple: t.apple, grass: t.grass, vase: t.vase, cup: t.cup,
  fence, mountain: t.mountain, hill: t.mountain, water: t.pond, path: t.road, sun: t.sun, moon: t.moon, star: t.star, cloud: t.cloud, bird: (s, o, k) => (Math.max(o.box.w, o.box.h) > 100 && o.strokes.length > 3 ? perched : t.bird)(s, o, k), rainbow: t.rainbow, rain: t.rain, lightning: t.lightning,
  boat: t.boat, bridge: t.bridge, face: b.face, figure: b.figure, cat: beast, dog: beast, fish: b.fish, butterfly: b.butterfly, snowman: b.snowman, eye: b.bigEye, heart: b.heart, guitar: strings,
  bicycle: (s, o, k) => ((o.parts.wheels?.length ?? 0) > 5 ? t.bicycle : p.thing)(s, o, k),
  airplane: t.airplane, balloon: w.balloon, umbrella: w.umbrella, car: w.car, candle: w.candle, form: p.form, line: () => {}, mass: () => {},
}

/** Where a thing is folded: the line at which a sheet of colour enters it. */
const mid_ = (o: SceneObject) => o.box.x + o.box.w / 2
const FOLD: Partial<Record<Kind, (o: SceneObject) => number>> = {
  house: (o) => o.parts.peak?.[0] ?? mid_(o), castle: mid_, boat: (o) => o.parts.mast?.[0] ?? mid_(o), vase: mid_, cup: mid_, form: mid_, car: mid_, airplane: mid_, umbrella: mid_, candle: mid_, balloon: mid_, guitar: mid_, heart: mid_, fish: mid_, bridge: mid_, apple: mid_,
}

const memory = new Memory<Stage>()
export function cubist(given: Scene, base: Composition, look: Look): CubistComposition {
  const [stands, growing] = parted(given), seed = seedOf(given)
  return composed(memory.ready(given, stands, look, seed, base), () => {
    const s = memory.of(stands, look, seed, base, (lent) => standing(stands, lent, look, seed))
    s.back()
    // a letter belongs to its word from the first touch, so all loose lines are laid together
    p.lines(s, [...s.free, ...growing])
    return s.seal()
  })
}

/** The whole picture but for the line that is growing. */
function standing(given: Scene, base: Lent, look: Look, seed: number): Stage {
  const { scene } = reread(given), s = new Stage(scene, look, base, seed), { mood } = scene, word = script(scene), order = stacked(scene.objects).filter((o) => !word.has(o)), floor = drawnFloor(scene), sits = furniture(scene)
  if (mood === 'empty') stillLife(s)
  else if (openAir(scene)) outdoors(s)
  else if (mood === 'portrait') { const f = scene.objects.find((o) => o.kind === 'face') ?? scene.objects[0]; room(s, f ? bounds(b.skullOf(s, f).out) : { x0: 290, y0: 190, x1: 710, y1: 610, w: 420, h: 420, cx: 500, cy: 400 }, floor ?? undefined, floor !== null) }
  else if (sits.length) { const y = skirting(sits, floor); studio(s, y); boards(s, sits, y) }
  else if (mood === 'still') { const low = scene.objects.reduce((y, o) => Math.max(y, o.box.y + o.box.h), 0); table(s, 500, floor === null ? clamp(Math.min(scene.horizon, low - 60), 330, 560) : clamp(floor, 250, 700), floor !== null) }
  else studio(s, floor)
  const span = mood === 'landscape' && scene.objects.find((o) => o.kind === 'bridge')
  if (span) t.river(s, span, s.keyOf(span))
  for (const m of p.masses(s, scene)) p.patch(s, m)
  const ground = s.planes.length
  for (const o of order) {
    const gates = openAir(scene) ? gatesOf(s, o, ground) : [], n = s.lines.length
    s.begun = s.planes.length
    ;((lumpOf(o) ? RECIPES.form : RECIPES[o.kind]) ?? borrowed)(s, o, s.keyOf(o))
    open(s, gates, n)
  }
  // one or two sheets of colour run through the biggest things and what stands behind them
  const stage = order.filter((o) => (o.kind in FOLD || !(o.kind in RECIPES)) && o.kind !== 'campfire' && Math.max(o.box.w, o.box.h) > 110).sort((a, z) => z.box.w * z.box.h - a.box.w * a.box.h || s.keyOf(a) - s.keyOf(z)).slice(0, 2)
  for (const o of stage) through(s, key(s.keyOf(o), 700), bounds(shapeOf(s, o)), (FOLD[o.kind] ?? mid_)(o))
  // whatever belongs to nothing is still painted, last, so that it can be read
  s.free = scene.strokes.filter((q) => q.thin && !s.taken.has(q) && q.tool !== 'eraser' && q.role !== 'horizon' && (q.object < 0 || scene.objects[q.object]!.kind === 'line' || word.has(scene.objects[q.object]!)))
  for (const q of s.free) if (q.object >= 0 && word.has(scene.objects[q.object]!)) s.letters.add(q)
  s.rest()
  return s
}
