/** A drawn face becomes a bust: the head sits where the face was drawn, chin on chin, and neck and shoulders grow out of the block under it. */
import type { Scene, SceneObject } from '../../types.ts'
import { curve } from '../../shapes.ts'
import { mix, rng, shade } from '../../color.ts'
import { openAir } from '../../scene/stage.ts'
import { type Clay, type P, Material, clamp, grinOf, lerp, setOf } from './clay.ts'
import type { Cover } from './bust.ts'
import type { ModeId } from './pigments.ts'
import { ahead, head, viewOf, type HeadSpec } from './head.ts'
import { beard, clothOf, falls, hat, readBust, spectacles } from './worn.ts'

/** The lower edge of a small bust, from the shoulder to the foot: the arm sawn off square, and from there the chest draws in. */
const SAWN: P[] = [[6.75, 8.4], [6.95, 9.5], [6.85, 10.35], [6.65, 10.55], [5.35, 10.85], [5.05, 11.02], [4.0, 11.85], [2.9, 12.65], [1.6, 13.15]]

/** How high the ground lies that a small bust can stand on, or 0. Stone keeps none under a head alone; on paper a line drawn under it is enough. */
export const footing = (scene: Scene, mode: ModeId): number =>
  (mode === 'marble' ? scene.mood === 'landscape' : openAir(scene) || (mode === 'chalk' && scene.strokes.some((s) => s.role === 'ground' || s.role === 'horizon'))) ? scene.horizon + 34 : 0

export function portrait(c: Clay, scene: Scene, o: SceneObject, ground: number) {
  const b = o.box, st = o.strokes.map((k) => scene.strokes[k]!), of = (r: string) => st.filter((s) => s.role === r), seed = scene.strokes[o.strokes[0] ?? 0]?.mark ?? 0, rnd = rng(seed * 104729 + 5)
  const set = setOf(o), shell = set ? { x: set.x - set.w, y: set.y - set.h, w: set.w * 2, h: set.h * 2 } : of('outline')[0]?.box ?? (o.outline && o.outline.length > 12 ? b : null), { nose } = o.parts, eyeL = set?.eyes[0] ?? o.parts.eyeL, eyeR = set?.eyes[1] ?? o.parts.eyeR, mouth = set ? set.mouth.flat() : o.parts.mouth
  const cx = shell ? shell.x + shell.w / 2 : b.x + b.w / 2, chin = shell ? shell.y + shell.h : Math.max(b.y + b.h + 30, mouth ? Math.max(mouth[1]!, mouth[3]!, mouth[5]!) + b.h * 0.16 : 0), top = shell ? shell.y : b.y - b.h * 0.3
  // eyes drawn too high are the rule: meet them halfway
  const canon = chin - ((chin - top) / 6.9) * 3.28, seen = eyeL && eyeR ? (eyeL[1]! + eyeR[1]!) / 2 : canon, wide = shell ? shell.w : b.w * 1.1, e = clamp((chin - lerp(seen, canon, 0.62)) / 3.28, wide / 6.6, wide / 4.5), eyes: P = [cx, chin - 3.28 * e]
  const slope = eyeL && eyeR ? Math.atan2(eyeR[1]! - eyeL[1]!, eyeR[0]! - eyeL[0]!) : 0, aside = nose && eyeL && eyeR ? (nose[0]! - (eyeL[0]! + eyeR[0]!) / 2) / Math.max(20, eyeR[0]! - eyeL[0]!) : 0, way = Math.abs(aside) > 0.04 ? Math.sign(aside) : seed % 2 ? 1 : -1, yaw = way * clamp(0.30 + Math.abs(aside) * 0.6, 0.28, 0.5)
  const grin = mouth ? grinOf([mouth[0]!, mouth[1]!], [mouth[2]!, mouth[3]!], [mouth[4]!, mouth[5]!]) : 0.2, gape = of('mouth').some((s) => s.closed) ? 0.6 : 0
  const worn = readBust(st, shell ?? { x: b.x, y: top, w: b.w, h: chin - top }), hairS = of('hair').filter((s) => !worn.hat.includes(s) && !worn.beard.includes(s)), long = hairS.some((s) => s.box.y + s.box.h > eyes[1] + 2.4 * e), tint = hairS.find((s) => !s.neutral)?.color, style: Cover = long ? 'braids' : (['curls', 'cloth', 'curls', 'braids'] as const)[Math.abs(seed) % 4]!
  const wish = clothOf(o.tint, st, [...hairS, ...worn.hat, ...worn.beard, ...worn.glasses]), own = wish ? c.look.tint(wish) : null, robe = own ?? c.c(['#c96a35', '#5872a4', '#a94a35', '#8f9f57'][Math.floor(rnd() * 4)]!), cloak = own && c.mode !== 'marble' ? mix(own, c.c('#d9a23f'), 0.8) : c.mode === 'marble' ? robe : c.c(['#8fa062', '#d9a23f', '#6f86a8', '#c9727a'][Math.floor(rnd() * 4)]!), skin = c.c('#d6b086'), roll = clamp(slope * 0.8, -0.35, 0.35) + way * 0.03

  // --- neck and shoulders, in units of e below the eyes
  const nape = -ahead(yaw) * 0.82, X = (x: number) => cx + (x - Math.sin(roll) * 3 + nape * Math.max(0, 1 - Math.abs(x) / 9)) * e, Y = (y: number) => eyes[1] + y * e, pit = 6.0, room = Math.max(9.5, (840 - eyes[1]) / e), along = (l: P[], s: number) => l.flatMap(([x, y]) => [X(s * x), Y(y)])
  // a small head would wear a coat down to the edge of the picture: it is cut off under the chest instead and set on a foot, as his Brutus
  const cut = room > 15.4, low = cut ? 9.4 : room, stone = c.c('#d9d2c2')
  if (cut) pedestal(c, X, Y, e, room, ground)
  const neck = c.body([curve([X(-1.28), Y(1.9), X(-1.22), Y(3.4), X(-1.34), Y(4.5), X(-2.1), Y(5.3), X(-3.5), Y(5.95), X(-3.55), Y(6.7), X(-3.4), Y(low), X(3.4), Y(low), X(3.55), Y(6.7), X(3.5), Y(5.95), X(2.1), Y(5.3), X(1.36), Y(4.5), X(1.24), Y(3.4), X(1.3), Y(1.9)], true, 6)], shade(skin, -0.02), Material.skin, { bulge: 0.95, detail: 0.85 })
  c.edge(neck.paths[0]!, 1.1)
  c.ridge(curve([X(-way * 1.15), Y(2.6), X(-way * 0.75), Y(4.2), X(-way * 0.18), Y(5.85)], false, 6), 0.95 * e, 0.42 * e)
  c.ridge(curve([X(way * 1.0), Y(3.4), X(way * 0.55), Y(4.8), X(way * 0.14), Y(5.85)], false, 6), 0.55 * e, 0.16 * e)
  c.dome([X(0), Y(pit)], 0.5 * e, 0.42 * e, -0.30 * e)
  for (const s of [-1, 1]) { c.ridge(curve([X(s * 0.35), Y(pit + 0.12), X(s * 1.6), Y(pit - 0.1), X(s * 3.2), Y(pit - 0.25)], false, 6), 0.62 * e, 0.20 * e); c.crease(curve([X(s * 0.8), Y(pit - 0.55), X(s * 1.8), Y(pit - 0.65)], false, 6), 0.7 * e, 0.12 * e) }
  // the shirt with a gathered neckline, and a cloak over one shoulder
  const shirt = c.body([curve([X(-2.3), Y(5.45), X(-4.4), Y(5.95), X(-5.9), Y(6.9), ...(cut ? [...along(SAWN, -1), X(0), Y(13.3), ...along([...SAWN].reverse(), 1)] : [X(-6.7), Y(8.6), X(-6.9), Y(10.2), X(-6.9), Y(low + 1), X(6.9), Y(low + 1), X(6.9), Y(10.2), X(6.7), Y(8.6)]), X(5.9), Y(6.9), X(4.4), Y(5.95), X(2.3), Y(5.45), X(1.7), Y(6.5), X(0.75), Y(7.25), X(-0.2), Y(7.4), X(-1.1), Y(7.1), X(-1.9), Y(6.35)], true, 6)], own ? robe : stone, Material.cloth, { bulge: 0.7, detail: 0.7, as: { fold: 0 } })
  c.edge(shirt.paths[0]!, 1.05)
  c.ridge(curve([X(-2.2), Y(5.7), X(-1.75), Y(6.6), X(-0.9), Y(7.3), X(-0.1), Y(7.55), X(0.8), Y(7.42), X(1.8), Y(6.7), X(2.25), Y(5.75)], false, 6), 0.42 * e, 0.16 * e)
  for (let i = 0; i < 13; i++) { const t = i / 12, a = lerp(Math.PI * 0.98, 0.02, t), x0 = Math.cos(a) * 2.1, y0 = 5.75 + Math.sin(a) * 1.75, spread = 1.75 + 0.35 * rnd(); c.pleat(curve([X(x0), Y(y0), X(x0 * 1.4), Y(y0 + 1.0), X(x0 * spread), Y(y0 + 2.6 + Math.abs(x0) * 0.1)], false, 6), (0.55 + 0.25 * rnd()) * e, (0.15 + 0.07 * rnd()) * e) }
  // the bare half of a long shirt falls in a few quiet folds
  const S = way, hem = (x: number) => { const l = [...SAWN].reverse(); for (let i = 1; i < l.length; i++) if (x <= l[i]![0]) return lerp(l[i - 1]![1], l[i]![1], clamp((x - l[i - 1]![0]) / Math.max(0.01, l[i]![0] - l[i - 1]![0]))) ; return 10.4 }
  if (low > 12) for (const [a, w, h] of [[0.06, 0.8, 0.20], [0.24, 1.0, 0.27], [0.45, 1.1, 0.30], [0.66, 1.0, 0.26], [0.88, 0.9, 0.22]] as const) c.pleat(curve([X(S * lerp(0.5, 5.2, a)), Y(lerp(8.6, 7.6, a)), X(S * lerp(0.2, 5.9, a)), Y(11.5), X(S * lerp(0.5, 5.6, a)), Y(lerp(11.5, low, 0.5)), X(S * lerp(0.1, 6.3, a)), Y(low + 0.8)], false, 8), w * e, h * e)
  if (cut) for (const [a, w, h] of [[0.10, 0.8, 0.20], [0.42, 1.0, 0.26], [0.78, 0.9, 0.20]] as const) c.pleat(curve([X(S * lerp(1.4, 5.7, a)), Y(lerp(8.7, 8.2, a)), X(S * lerp(1.0, 5.4, a)), Y(lerp(10.6, 9.5, a)), X(S * lerp(0.6, 4.6, a)), Y(hem(lerp(0.6, 4.6, a)) - 0.25)], false, 8), w * e, h * e)
  const mantle = c.body([curve([X(-S * 1.9), Y(5.0), X(-S * 3.2), Y(5.2), X(-S * 5.2), Y(5.9), X(-S * 6.8), Y(7.2), ...(cut ? [...along(SAWN.map(([x, y]): P => [x + 0.5, y + 0.4]), -S), X(-S * 0.75), Y(13.62), X(-S * 0.5), Y(13.3), X(-S * 0.45), Y(12.0)] : [X(-S * 7.6), Y(9.4), X(-S * 7.7), Y(11.2), X(-S * 7.6), Y(low + 2), X(-S * 0.2), Y(low + 2), X(-S * 0.7), Y(11.4)]), X(-S * 0.9), Y(9.6), X(-S * 1.9), Y(7.8), X(-S * 2.35), Y(6.4)], true, 6)], cloak, Material.cloth, { bulge: 0.8, detail: 0.7, as: { fold: 0 } })
  c.edge(mantle.paths[0]!, 1.15)
  if (cut) { const pin = c.body([ring_(X(-S * 3.5), Y(6.45), 0.66 * e)], c.c('#a97c34'), Material.object, { bulge: 0.8, detail: 0.9 }); c.edge(pin.paths[0]!, 0.9) }
  for (const [a, w, h] of [[0.05, 0.75, 0.24], [0.27, 0.95, 0.30], [0.50, 1.05, 0.32], [0.74, 1.0, 0.28], [0.95, 0.9, 0.22]] as const) { c.pleat(curve([X(-S * lerp(2.2, 5.0, a)), Y(lerp(5.4, 5.9, a)), X(-S * lerp(2.5, 6.0, a)), Y(lerp(7.0, 7.6, a)), X(-S * lerp(1.6, 6.4, a)), Y(lerp(9.2, cut ? 9.4 : 10.4, a)), ...(cut ? [X(-S * lerp(1.1, 6.6, a)), Y(hem(lerp(1.1, 6.6, a)) + 0.2)] : [X(-S * lerp(0.6, 6.6, a)), Y(low + 1.4)])], false, 8), w * e, h * e) }
  const hair = tint ? c.look.tint(tint) : c.c(rnd() < 0.5 ? '#8a5c2a' : '#b5822f'), skull = { eyes, e, roll, yaw }
  if (worn.tress.length) falls(c, worn.tress, worn.oval.x, skull, (x, y) => [x, y], hair)
  const spec: HeadSpec = { o: eyes, e, yaw, pitch: 0.05, roll, wide: clamp(wide / (e * 5.5), 0.96, 1.12), style, hair, cloth: own ?? c.c('#8fa3ad'), skin, smile: grin * 0.9, open: gape, gaze: way * 0.5, soft: style === 'curls' ? 0.1 : 0.7, seed }
  head(c, spec)
  const colored = (l: typeof st) => l.find((s) => !s.neutral)?.color
  if (worn.beard.length) { const dye = colored(worn.beard), low = Math.max(...worn.beard.map((s) => s.box.y + s.box.h)); beard(c, viewOf(spec), 3.3 + (low - chin) / e, dye ? c.look.tint(dye) : shade(hair, -0.03)) }
  if (worn.glasses.length) { const dye = colored(worn.glasses); spectacles(c, viewOf(spec), dye ? c.look.tint(dye) : c.c('#3b2a20')) }
  if (worn.hat.length) { const dye = colored(worn.hat); hat(c, worn.hat, worn.oval, skull, dye ? c.look.tint(dye) : c.c('#5a4636'), c.c('#a9462f')) }
}

const ring_ = (x: number, y: number, r: number) => Float32Array.from(Array.from({ length: 48 }, (_, i) => (i % 2 ? y + r * Math.sin(((i >> 1) / 24) * Math.PI * 2) : x + r * Math.cos(((i >> 1) / 24) * Math.PI * 2))))

/** What a bust stands on: its own turned foot, and under that a pillar on the ground, or a bracket on the wall if there is no ground. */
function pedestal(c: Clay, X: (x: number) => number, Y: (y: number) => number, e: number, room: number, ground: number) {
  const stone = c.c('#d9d2c2'), turned = (l: P[], detail = 0.7) => { const f = c.body([curve([...l.flatMap(([x, y]) => [X(-x), Y(y)]), ...[...l].reverse().flatMap(([x, y]) => [X(x), Y(y)])], true, 5)], stone, Material.object, { bulge: 0.8, detail }); c.edge(f.paths[0]!, 1); return f }
  const land = ground ? (ground - Y(0)) / e : 0, tall = Math.min(room - 1, land > 17.4 ? land : 0), hangs = land ? 0 : Math.min(6.4, room - 17.6)
  if (tall > 17.4) {
    turned([[2.55, 17.3], [2.5, 17.7], [2.35, 18.0], [2.3, 19], [2.3, tall - 1.4], [2.35, tall - 0.9], [2.9, tall - 0.6], [3.0, tall - 0.2], [2.95, tall]])
    turned([[2.5, 16.1], [3.1, 16.3], [3.2, 16.6], [3.15, 17.0], [2.6, 17.35], [2.4, 17.5]])
  } else if (hangs > 2) {
    turned([[2.35, 16.9], [2.45, 17.5], [2.3, 16.9 + hangs * 0.42], [1.65, 16.9 + hangs * 0.68], [1.25, 16.9 + hangs * 0.84], [1.0, 16.9 + hangs * 0.95], [0.5, 16.9 + hangs]])
    for (const s of [-1, 0, 1]) c.crease(curve([X(s * 0.95), Y(17.4), X(s * 0.9), Y(16.9 + hangs * 0.45), X(s * 0.45), Y(16.9 + hangs * 0.86)], false, 6), 0.5 * e, 0.16 * e)
    turned([[2.9, 16.0], [3.25, 16.2], [3.3, 16.6], [3.0, 16.85], [2.6, 17.1], [2.4, 17.2]])
  }
  turned([[1.5, 12.7], [1.12, 13.6], [1.08, 14.2], [1.3, 14.6], [2.0, 14.85], [2.35, 15.05], [2.45, 15.4], [2.4, 15.75], [2.5, 16.0], [2.5, 16.2]])
}
