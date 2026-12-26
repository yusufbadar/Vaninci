/** Reworks the standard composition into something he could paint or carve: what is a body, what rides on it, what is flat ground. */
import { Material, type Box, type CleanStroke, type Composition, type Fill, type Line, type Path, type RGB, type Scene, type SceneObject } from '../../types.ts'
import type { Look } from '../../style.ts'
import { box, curve } from '../../shapes.ts'
import { chroma, fromLab, hex, lightness, mix, rng, toLab } from '../../color.ts'
import { BEASTS } from '../../beasts.ts'
import { openAir } from '../../scene/stage.ts'
import { Grain, pack } from './body.ts'
import { cast } from './cast.ts'
import { gathered, grasped } from './figure.ts'
import { lowered, moth, slimmed } from './moth.ts'
import { blaze } from './blaze.ts'
import { coat } from './coat.ts'
import { casements } from './casement.ts'
import { armed } from './frost.ts'
import { roadOf, trodden, worn } from './road.ts'
import { trace } from './sinopia.ts'
import { rests, shut, socket, unrolled } from './shut.ts'
import { isDot, penOf, stick, wordOf } from './script.ts'
import { walls } from './arch.ts'
import type { Bust } from './bust.ts'
import { billow, glory } from './air.ts'
import { bunched, FOLIAGE, boughs } from './boughs.ts'
import { Clay, area, boxAll, boxOf, dense, forget, hides, holds, laidOf, ramp, type Cut, type Laid, type Shaped } from './clay.ts'
import { skyline } from './forms.ts'
import type { ModeId } from './pigments.ts'

const { backdrop, sky, cloud, light, water, ground, field, foliage, stone, wall, wood, skin, cloth, object, shadow } = Material
const FLAT = new Set<number>([backdrop, sky, water, ground, field, shadow])
/** how much a region swells when its builder left it flat and nothing carries it */
const SWELL: Partial<Record<number, number>> = { [cloud]: 0.6, [light]: 0.4, [foliage]: 0.6, [stone]: 0.2, [wall]: 0.2, [wood]: 0.4, [skin]: 0.7, [cloth]: 0.6, [object]: 0.6 }
/** kinds cut from dressed stone */
export const BUILT = new Set<string>(['house', 'castle', 'bridge', 'fence'])
/** kinds whose "foliage" is hair, whose foliage is a crown of leaves, and which have a muzzle */
const HAIRY = new Set<string>(['face', 'figure', ...BEASTS]), LEAFY = new Set(['tree', 'grass']), MUZZLED = new Set<string>([...BEASTS, 'fish', 'bird', 'snowman', 'duck', 'snail'])

/** The direction a shape is longest in, as an angle. */
export function axis(p: Path): number {
  const n = p.length / 2
  let mx = 0, my = 0, a = 0, b = 0, c = 0
  for (let i = 0; i < p.length; i += 2) { mx += p[i]! / n; my += p[i + 1]! / n }
  for (let i = 0; i < p.length; i += 2) { const x = p[i]! - mx, y = p[i + 1]! - my; a += x * x; b += x * y; c += y * y }
  return 0.5 * Math.atan2(2 * b, a - c)
}

/** Hatching crosses a limb and otherwise rises to the right at 25 degrees; in steps, so that a wobble of the outline does not turn every line. The force carries half the width of the body. */
function rails(p: Path, least: number, most: number): Fill['flow'] {
  let a = -0.44
  if (most > least * 1.7) { a = axis(p) + Math.PI / 2; while (a > Math.PI / 2) a -= Math.PI; while (a <= -Math.PI / 2) a += Math.PI; if (Math.abs(a) > 1.25) a = -0.44; a = Math.round(a / 0.13) * 0.13 }
  return { mode: 'angle', at: [a], force: Math.min(1, Math.max(0.08, least / 600)) }
}

interface Bod { fill: Fill; volume: number; swell: number; paths: Path[]; area: number; hatch?: { flow: Fill['flow'] } }

/** What the painters need beyond a composition: marks of the modelling tool, and how far each body stands out of the block, by rank. */
export interface Carved extends Composition { cuts: Cut[]; rise: number[]; busts: Bust[]; arms: number[]; /** how much higher each body stands because there is a shelf under it, by rank */ stand: number[]; /** what the visitor's drawing of each body covers (x, y, w, h), by rank */ boxes: number[]; /** 1 for a beast with a coat, by rank */ fur: number[]; /** where the step under a lone thing begins; far below the picture if there is none */ floor: number; /** the crest of the dark bank in the fresco, at 64 places from left to right */ crest?: number[]; /** in the fresco, whatever stands on the ground and throws its own outline there, eight numbers each: foot, edge of the land behind it, height, rank, left and right end, thickness, and how steeply the shadow comes toward us (0: it runs back) */ thrown: number[]; /** in the fresco by night, the light that falls out of a door, four numbers each: middle, half the width of the door, threshold, how far it reaches */ spills: number[]; /** the scene it was made for, without the strokes that are still being drawn */ scene?: Scene; /** all but those strokes: the same object as long as nothing else has changed */ made?: Carved; /** the lines among them, for the brush and for the chisel */ late?: Line[]; cutting?: Cut[]; /** and the broad ones, which the maps have in them already */ wet?: Stretch[] }
/** Whether a line passes through a place. */
export function meets(l: Pick<Line, 'pts' | 'width'>, r: Box): boolean {
  const b = box(l.pts), w = l.width * 2 + 8
  return b.x < r.x + r.w + w && r.x < b.x + b.w + w && b.y < r.y + r.h + w && r.y < b.y + b.h + w
}
/** anything that runs along a path */
export type Stretch = Pick<Line, 'pts' | 'from' | 'width'>

/** Near things come out to meet you, far ones are barely scratched into the ground. */
const RISE: Partial<Record<string, number>> = { sun: 0.62, moon: 0.60, star: 0.40, cloud: 0.42, bird: 0.60, rainbow: 0.34, rain: 0.25, lightning: 0.5, balloon: 0.85, mountain: 0.62, hill: 0.56, water: 0.35, path: 0.2, grass: 0.35, fence: 0.5, bridge: 0.62, house: 0.85, castle: 0.9, tree: 0.92, conifer: 0.88, palm: 0.88, boat: 0.85, bicycle: 0.5, airplane: 0.8, figure: 1.05, face: 1.1, cat: 1.0, dog: 1.0, butterfly: 0.7, mass: 0.45, line: 0.6 }

/** In stone the ground is a shelf left standing at the foot of the picture, its upper edge the horizon somebody drew: the way he leaves rock under his figures. Nothing else of the scenery is kept, it would compete with them. */
const LAND = new Set<string>(['mountain', 'hill', 'path', 'grass', 'tree', 'conifer', 'palm', 'house', 'castle', 'bridge', 'fence', 'flower', 'car', 'bicycle', 'snowman'])
/** what stands on its feet, and would hang in the air if the ground were lower */
const STANDS = new Set<string>(['house', 'castle', 'bridge', 'fence', 'tree', 'conifer', 'palm', 'flower', 'grass', 'car', 'bicycle', 'figure', ...BEASTS, 'duck', 'snail', 'snowman', 'mushroom', 'vase', 'umbrella', 'chair', 'table', 'tent', 'campfire'])
/** what does not stand on the shelf but behind or above it */
const ALOFT = new Set<string>(['mountain', 'hill', 'sun', 'moon', 'star', 'cloud', 'bird', 'rainbow', 'rain', 'lightning', 'balloon', 'airplane', 'butterfly', 'water'])
/** what throws a shadow on the ground it stands on. The light falls through a bicycle: it keeps the shadow its builder drew, spoke by spoke */
const THROWS = new Set<string>([...STANDS, 'face', 'apple', 'cup', 'candle', 'guitar', 'form'].filter((k) => k !== 'bicycle'))
const LEDGE = pack.swell(1)
/** What needs something under its feet even where nobody drew a ground: in stone a low shelf is left standing for it. People may stand before the bare block, as his slaves do. */
const RESTS = new Set<string>([...STANDS, ...THROWS, 'cake', 'icecream'].filter((k) => k !== 'figure' && k !== 'face'))
const grounded = (scene: Scene) => scene.objects.some((o) => LAND.has(o.kind) || (o.kind === 'face' && scene.mood === 'landscape')) || scene.strokes.some((s) => s.role === 'ground' || s.role === 'sky' || s.role === 'horizon')
const wide = (f: Shaped) => { if (f.paths.length !== 1 || (f.mat !== field && f.mat !== ground)) return false; const b = boxOf(f.paths[0]!); return b.w > 980 && b.y + b.h > 780 && b.y > 60 }
/** a bank of sand in the sea that carries whoever stands on it */
const shoal = (f: Shaped) => { if ((f.object ?? -1) >= 0 || f.mat !== ground || f.paths.length !== 1) return false; const b = boxOf(f.paths[0]!); return b.w > 120 && b.h > 14 && b.h < 110 }
const BEDDED = new Set<string>(['bicycle', 'snowman'])
function calm(scene: Scene, fills: Shaped[]): Shaped[] {
  // somebody standing alone stands before the bare stone
  let shelf = scene.mood === 'still' || (scene.mood === 'landscape' && scene.objects.some((o) => RESTS.has(o.kind))) || grounded(scene) ? -1 : 1e4
  let sea = false
  return fills.filter((f) => {
    if (f.mat === shadow) return false
    // the sea is a slab with waves; what is mirrored in it would lie on it like torn paper
    if (f.mat === water) { const kind = scene.objects[f.object ?? -1]?.kind, b = boxAll(f.paths); if (kind) return kind === 'water'; if (f.paths.length === 1) { if (sea || b.w < 900) return false; sea = true } return b.w > 900 }
    if ((f.object ?? -1) >= 0 || !f.paths.length) return true
    if (f.mat === sky && f.paths.length === 1) return true
    // the shelf, and further down one or two steps toward us
    if (!wide(f)) return sea && shoal(f)
    const y = boxOf(f.paths[0]!).y
    if (shelf >= 0 && y - shelf < 90) return false
    shelf = y
    return true
  })
}

/** The middle of a star and the points of its outline. */
function pointed(p: Path) {
  const n = p.length / 2, cx = p.reduce((s, v, k) => (k & 1 ? s : s + v), 0) / n, cy = p.reduce((s, v, k) => (k & 1 ? s + v : s), 0) / n
  const far = Array.from({ length: n }, (_, k) => Math.hypot(p[k * 2]! - cx, p[k * 2 + 1]! - cy)), R = Math.max(...far), near = Math.max(1, Math.floor(n / 16)), tips: number[] = []
  for (let k = 0; k < n; k++) { let top = far[k]! > R * 0.45; for (let j = 1; j <= near; j++) if (far[(k + j) % n]! > far[k]! || far[(k - j + n) % n]! >= far[k]!) top = false; if (top) tips.push(k) }
  return { cx, cy, far, R, tips }
}

/** The star on a fir in chalk: paper cannot shine, so it is a body like the balls, with a ridge running out to every point and a valley between two. */
function starred(scene: Scene, fills: Shaped[], marks: Cut[]): Shaped[] {
  const done = new Set<number>()
  return fills.flatMap((f): Shaped[] => {
    const i = f.object ?? -1
    if (f.mat !== light || scene.objects[i]?.kind !== 'conifer' || f.paths.length !== 1 || f.paths[0]!.length < 12) return [f]
    if (done.has(i)) return []
    done.add(i)
    const p = f.paths[0]!, n = p.length / 2, { cx, cy, far, R, tips } = pointed(p)
    for (const [q, t] of tips.entries()) {
      const next = tips[(q + 1) % tips.length]!
      let low = t
      for (let k = t; k !== next; k = (k + 1) % n) if (far[k]! < far[low]!) low = k
      marks.push({ pts: Float32Array.of(cx, cy, p[t * 2]!, p[t * 2 + 1]!), width: R * 0.34, h: R * 0.16, tool: 'cord' }, { pts: Float32Array.of(cx, cy, p[low * 2]!, p[low * 2 + 1]!), width: R * 0.30, h: -R * 0.14, tool: 'groove' })
    }
    return [{ ...f, mat: object, bulge: 1, detail: 0.9, glow: undefined, flow: undefined }]
  })
}

/** A table in stone is the ledge that is left standing under whatever was drawn on it. */
function ledged(scene: Scene, fills: Shaped[]): Shaped[] {
  const still = scene.mood === 'still', at = still ? fills.findIndex((f) => (f.object ?? -1) < 0 && f.mat === wood && f.paths.length === 1 && boxOf(f.paths[0]!).w > 900) : scene.mood === 'landscape' && !grounded(scene) ? fills.findIndex((f) => (f.object ?? -1) < 0 && wide(f)) : -1
  if (at < 0) return fills
  // where they really stand: the builders give a head a body that runs out of the picture, and legs to what had none
  const feet = scene.objects.flatMap((o, i) => {
    if (!RESTS.has(o.kind) || wordOf(scene, o)) return []
    const own = still ? [] : fills.filter((f) => f.object === i && !FLAT.has(f.mat) && f.mat !== light && f.paths.length > 0).map((f) => boxAll(f.paths)), b = around(own) ?? o.box, stones = o.kind === 'campfire' ? around(fills.filter((f) => f.object === i && f.mat === stone).flatMap((f) => f.paths.map(boxOf))) : null
    // a ring of stones is seen from above: the rock begins behind it
    if (stones && stones.y + 40 < b.y + b.h) return [Math.max(b.y + b.h * 0.6, stones.y + 6)]
    const foot = b.y + b.h
    return !still && foot > 770 ? [] : [foot - Math.min(22, Math.max(9, b.h * 0.09))]
  })
  if (!feet.length) return still ? fills : fills.filter((f, k) => k !== at || grounded(scene))
  // whatever was drawn higher up than the rest leans or hangs: the ledge comes to those that stand
  const low = Math.max(...feet), y = Math.max(120, Math.min(...feet.filter((v) => v > low - 90)))
  // a rock is not planed
  const own = rng(scene.seed * 53 + 11), edge = still ? [-12, y, 1012, y] : Array.from({ length: 15 }, (_, k) => [-12 + (k * 1024) / 14, y + 9 * (own() - 0.5)]).flat()
  return fills.flatMap((f, k) => (k === at ? [{ ...f, paths: [still ? Float32Array.of(...edge, 1012, 824, -12, 824) : Float32Array.from([...curve(edge, false, 5), 1012, 824, -12, 824])], mat: ground, color: hex('#d8cfc4'), color2: undefined }] : !still && (f.object ?? -1) < 0 && wide(f) ? [] : [f]))
}

/** Small talk of the builders that he would leave out in any material: a row of grass blades at the foot of a flower, plaster that came off a wall, holes in a crown. */
function terse(scene: Scene, fills: Shaped[]): Shaped[] {
  const cast_ = new Set<number>()
  return fills.flatMap((f) => {
    // the dappled shade of a crown looks like cobblestones: one soft oval says the same
    if (f.mat !== shadow || !LEAFY.has(scene.objects[f.object ?? -1]?.kind ?? '')) return [f]
    if (cast_.has(f.object!)) return []
    cast_.add(f.object!)
    const b = boxAll(f.paths)
    return [{ ...f, paths: [Float32Array.from({ length: 80 }, (_, i) => { const a = ((i >> 1) / 40) * Math.PI * 2; return i & 1 ? b.y + b.h * (0.5 + 0.42 * Math.sin(a)) : b.x + b.w * (0.5 + 0.47 * Math.cos(a)) })] }]
  }).filter((f) => {
    const kind = scene.objects[f.object ?? -1]?.kind
    if (!kind || !f.paths.length) return true
    if (kind === 'tree' && f.mat === sky) return false
    // the dark side of a crescent is air
    if (kind === 'moon' && f.mat === light && (f.glow ?? 1) < 0.2) return false
    // reeds, pebbles and glints on a pond
    if (kind === 'water') return f.mat === water || f.mat === ground || f.mat === field
    const b = boxAll(f.paths)
    return !(f.mat === foliage && f.paths.length > 4 && b.h < 46 && kind !== 'grass') && !(BUILT.has(kind) && f.mat === stone && f.flow?.mode === 'angle' && f.flow.force === 0.8 && b.w < 90)
  })
}

/** A piece of stone has one colour: the light and shade the builders paint on it would be there twice. A crown of leaves is cut from one piece. */
function quarried(scene: Scene, fills: Shaped[]): Shaped[] {
  const crowns = new Map<number, RGB>()
  return fills.map((f) => {
    if (f.as || !f.color2 || FLAT.has(f.mat)) return f
    const i = f.object ?? -1, c = fromLab(toLab(f.color).map((v, k) => 0.7 * v + 0.3 * toLab(f.color2!)[k]!) as RGB)
    if (f.mat !== foliage || !LEAFY.has(scene.objects[i]?.kind ?? '')) return { ...f, color: c, color2: undefined }
    const own = crowns.get(i) ?? c
    crowns.set(i, own)
    const [l, a, b] = toLab(own)
    return { ...f, color: fromLab([l + 0.35 * (lightness(c) - l), a, b]), color2: undefined }
  })
}

/** A sheet of paper has no scenery: what was drawn, the shadow it throws on the ground, and the edge of the land where somebody drew one (sculpt adds it as a line). */
function sheet(scene: Scene, fills: Shaped[]): Shaped[] {
  const land = fills.find((f) => (f.object ?? -1) < 0 && wide(f)), paper = fills[0]?.color
  return fills.filter((f) => ((f.object ?? -1) >= 0 && !(f.mat === wood && f.paths.length === 1 && boxOf(f.paths[0]!).w > 980)) || !f.paths.length || f.mat === water || f === land || (scene.mood === 'seascape' && shoal(f)) || (f.mat === sky && f.paths.length === 1)).map((f) => (f === land && paper && scene.night < 0.5 ? { ...f, color: paper, color2: undefined } : scene.mood === 'seascape' && shoal(f) ? { ...f, mat: backdrop } : f))
}

/** What the shared builders nail together from boards (`handmade` in pigments.ts). */
const BOARDED = new Set<string>(['car', 'airplane'])
/** The brush runs along boards, not round them like a pelt; and wood that nobody chose the colour of is as warm as the walls of his Ark. */
function planked(scene: Scene, look: Look, f: Shaped): Shaped {
  const o = scene.objects[f.object ?? -1]
  if (!o || f.as || !BOARDED.has(o.kind) || !f.bulge || (f.mat !== object && f.mat !== wood) || f.paths.length !== 1) return f
  const b = boxOf(f.paths[0]!)
  if (Math.max(b.w, b.h) < Math.max(o.box.w, o.box.h) * 0.6 || b.w > 980) return f
  const raw = toLab(look.role('wood', scene.night)), bare = (c: RGB) => { const l = toLab(c); return Math.hypot(l[1] - raw[1], l[2] - raw[2]) < 0.035 }
  const theirs = o.strokes.some((k) => { const s = scene.strokes[k]!; return !s.neutral && bare(look.tint(s.color)) }), warm = (c: RGB): RGB => (!theirs && bare(c) ? mix(c, look.role('wall', scene.night), 0.6) : c)
  return { ...f, mat: wood, color: warm(f.color), color2: f.color2 && warm(f.color2) }
}

/** what comes off a wheel or out of a mould: the builders lay bands of light on it */
const TURNED = new Set<string>(['cup', 'candle', 'vase', 'apple'])
/** what lies beyond the picture's frame never comes forward over it, as a figure may */
const FAR = new Set<string>(['mountain', 'hill', 'line', 'water', 'rainbow', 'path', 'cloud', 'rain', 'lightning', 'sun', 'moon', 'star'])
/** how many of them the painter looks at */
export const MANY = 24
/** the inner edge of the painted border */
const RIM = 42

/** A closed shape less what lies outside the frame. */
function framed(p: Path): Path {
  const b = box(p)
  if (b.x >= RIM && b.y >= RIM && b.x + b.w <= 1000 - RIM && b.y + b.h <= 800 - RIM) return p
  let q = [...p]
  for (const [k, at, keep] of [[0, RIM, 1], [0, 1000 - RIM, -1], [1, RIM, 1], [1, 800 - RIM, -1]] as const) {
    const n = q.length, out: number[] = []
    for (let i = 0, j = n - 2; i < n; j = i, i += 2) {
      const a = (q[j + k]! - at) * keep, c = (q[i + k]! - at) * keep
      if (a >= 0 !== c >= 0) { const t = a / (a - c); out.push(q[j]! + (q[i]! - q[j]!) * t, q[j + 1]! + (q[i + 1]! - q[j + 1]!) * t) }
      if (c >= 0) out.push(q[i]!, q[i + 1]!)
    }
    q = out
  }
  return Float32Array.from(q)
}

/** The same for a line. */
function within(l: Line): Line[] {
  const b = box(l.pts), hide = l.width / 2 + 1
  if (b.x >= RIM + hide && b.y >= RIM + hide && b.x + b.w <= 1000 - RIM - hide && b.y + b.h <= 800 - RIM - hide) return [l]
  const { pts: p, press } = dense(l, 5), n = p.length / 2, out: Line[] = []
  let run: number[] = []
  const flush = () => { if (run.length > 2) out.push({ ...l, from: undefined, pts: Float32Array.from(run.flatMap((i) => [p[i * 2]!, p[i * 2 + 1]!])), press: press ? Float32Array.from(run.map((i) => press[i]!)) : undefined }); run = [] }
  for (let i = 0; i < n; i++) { const x = p[i * 2]!, y = p[i * 2 + 1]!; if (x < RIM + hide || y < RIM + hide || x > 1000 - RIM - hide || y > 800 - RIM - hide) flush(); else run.push(i) }
  flush()
  return out
}

/** The lowest a building comes at x, or -1 beside it. */
function footing(parts: readonly Path[], x: number): number {
  let low = -1
  for (const p of parts) for (let i = 0, n = p.length, j = n - 2; i < n; j = i, i += 2) { const x0 = p[j]!, x1 = p[i]!; if (x0 === x1 || (x - x0) * (x - x1) > 0) continue; low = Math.max(low, p[j + 1]! + ((p[i + 1]! - p[j + 1]!) * (x - x0)) / (x1 - x0)) }
  return low
}
/** The plain rises under whatever stands above its edge, so that nothing hangs in the air: its new outline, where its edge runs now, and by how much it has moved there. */
function rising(scene: Scene, land: Path, fills: readonly Shaped[]): { path: Path; edge: (x: number) => number; moved: (x: number) => number } {
  const top = skyline(land, 9), was = top.map((q) => q[1]), y = was.slice(), at = (list: readonly number[], x: number) => { let i = 0; while (i < top.length - 2 && top[i + 1]![0] < x) i++; const a = top[i]!, b = top[i + 1] ?? a, t = Math.min(1, Math.max(0, (x - a[0]) / (b[0] - a[0] || 1))); return list[i]! + ((list[i + 1] ?? list[i]!) - list[i]!) * t }
  for (const o of scene.objects) {
    const { x, w, h } = o.box, foot = o.box.y + h, gap = at(was, x + w / 2) - foot
    if (!STANDS.has(o.kind) || gap < -9 || gap > 190) continue
    const reach = 110 + gap * 1.6 + w * 0.2, want = foot - Math.min(13, Math.max(5, h * 0.05))
    top.forEach((q, k) => { const t = 1 - Math.max(0, x - q[0], q[0] - x - w) / reach; if (t > 0) y[k] = Math.min(y[k]!, was[k]! + (want - was[k]!) * t * t * (3 - 2 * t)) })
  }
  scene.objects.forEach((o, i) => {
    if (!BUILT.has(o.kind) || o.kind === 'bridge' || o.kind === 'fence') return
    const parts = fills.filter((f) => f.object === i && (f.mat === wall || f.mat === stone || f.mat === wood)).flatMap((f) => f.paths)
    if (!parts.length) return
    // the builders add a side wall that nobody drew
    const { x, y: y0, w, h } = boxAll(parts), foot = Math.min(y0 + h, o.box.y + o.box.h + 12)
    top.forEach((q, k) => { const off = Math.max(0, x - q[0], q[0] - x - w); if (off >= 40) return; const low = footing(parts, Math.min(x + w - 3, Math.max(x + 3, q[0]))); if (low > foot - Math.min(70, h * 0.3)) y[k] = Math.min(y[k]!, low - 5 + off * 0.5) })
  })
  const calm = (l: readonly number[]) => l.map((_, k) => { let s = 0, n = 0; for (let j = -3; j <= 3; j++) { const v = l[k + j]; if (v !== undefined) { s += v * (4 - Math.abs(j)); n += 4 - Math.abs(j) } } return s / n }), even = calm(y), before = calm(was)
  return { moved: (x) => at(even, x) - at(before, x), path: Float32Array.from([-12, even[0]!, ...top.flatMap((q, k) => [q[0], even[k]!]), 1012, even[even.length - 1]!, 1012, 824, -12, 824]), edge: (x) => at(even, x) }
}

const SAND: RGB = hex('#cdb383'), GOLD: RGB = hex('#efc258'), OCHRE: RGB = hex('#a86a24')
/**
 * Land as on the ceiling (Fall, Deluge, Adam): a bright plain, before it a dark bank that runs down to one corner, and nothing else: no road, no furrows,
 * no stones or flowers, no cloud nobody drew. His sun is one great disc brushed round in broken rings, brown in the middle and yellow at the rim; the visitor's rays become strokes of gold leaf.
 */
/** The slope Adam lies on, and the blue one beyond it: how high above its foot, at so many hundredths of the width from the edge of the picture. */
const NEAR = [-2, 0.95, 8, 1.0, 17, 0.97, 27, 0.87, 37, 0.71, 46, 0.58, 54, 0.44, 61, 0.27, 67, 0.10, 71, 0.0], BEYOND = [-2, 0.93, 6, 0.97, 13, 1.0, 17, 0.96, 22, 0.83, 27, 0.67, 33, 0.55, 40, 0.46, 46, 0.34, 52, 0.17, 57, 0.0]
const LUSH = new Set<string>(['tree', 'conifer', 'palm', 'flower', 'grass']), LAMPS = new Set<string>(['sun', 'moon', 'star'])
const along_ = (k: readonly number[], u: number) => { let i = 0; while (i < k.length - 4 && k[i + 2]! < u) i += 2; const t = Math.min(1, Math.max(0, (u - k[i]!) / (k[i + 2]! - k[i]!))); return k[i + 1]! + (k[i + 3]! - k[i + 1]!) * t }

/** Two more ranges of blue hills, so that not every sheet has the same one: a long one with its peak in the middle, and one on either side with air between them. */
const RIDGE = [-2, 0.44, 7, 0.52, 14, 0.46, 24, 0.66, 32, 0.90, 37, 1.0, 43, 0.84, 51, 0.58, 58, 0.60, 66, 0.44, 77, 0.20, 88, 0.05, 94, 0.0], VALE = [-2, 0.84, 6, 0.95, 12, 0.90, 20, 0.62, 29, 0.40, 38, 0.17, 45, 0.04, 52, 0.02, 60, 0.05, 68, 0.20, 77, 0.40, 86, 0.60, 94, 0.72, 102, 0.68]
/** The rock behind Eve: it goes down in steps. */
const CRAG = [-6, 0.90, 5, 0.97, 10, 1.0, 14, 0.96, 16.5, 0.79, 23, 0.75, 26, 0.71, 28, 0.50, 35, 0.46, 38, 0.41, 40, 0.20, 46, 0.15, 50, 0.0]
const RANGES = [BEYOND, RIDGE, VALE] as const
interface Site { right: boolean; high: number; /** what lies in front: the slope Adam lies on, a knoll, or flat land with a rock behind it */ form: number; far: number }
const last_ = (k: readonly number[]) => k[k.length - 2]!

/** Which side the land climbs on: behind whoever is lit, so that light stands on dark there and dark on light on the other side, as Adam does. Null where somebody drew hills, or where the sun is in the way. */
function climb(scene: Scene, top: number): Site | null {
  const im = scene.imagination, tall = (top - 42) * 0.44 * Math.min(1, 0.4 + 0.75 * im)
  if (im < 0.25 || tall < 34 || scene.mood !== 'landscape' || scene.objects.some((o) => o.kind === 'mountain' || o.kind === 'hill')) return null
  // the luck of the picture: it hangs on the first stroke, and stays
  const luck = rng(scene.seed * 7 + 5), form = Math.floor(luck() * 3), far = Math.floor(luck() * 3), whim = luck() - 0.5, shape = form === 2 ? CRAG : RANGES[far]!, end = last_(shape)
  const sides = [false, true].map((right) => {
    let good = (right === scene.key[0] > 0 ? 0.35 : 0) + (right ? whim : -whim), high = form === 2 ? tall * 1.12 : tall
    for (const { box: o, kind } of scene.objects) {
      const x = right ? 1000 - o.x - o.w : o.x, part = Math.max(0, Math.min(470, x + o.w) - Math.max(0, x)) / 470 * Math.min(1, o.h / 180)
      if (LAMPS.has(kind)) for (let u = Math.max(0, x / 10); u <= Math.min(end, (x + o.w) / 10); u += 2) high = Math.min(high, (top - o.y - o.h - 16) / Math.max(0.05, along_(shape, u)))
      else if (!ALOFT.has(kind)) good += LUSH.has(kind) ? -0.8 * part : part
    }
    return { right, high, form, far, good: good - (high < tall * 0.5 ? 2 : 0) }
  }).sort((a, b) => b.good - a.good)
  return sides[0]!.high > 30 ? sides[0]! : null
}

/** The scene with rocks in it that nobody drew (stones.ts). They end before whoever stands there. */
function rocky(scene: Scene, { right, high }: Site, top: number): Scene {
  const model = scene.strokes[0]
  if (!model) return scene
  const near = scene.objects.reduce((m, { box: o, kind }) => (ALOFT.has(kind) || LUSH.has(kind) ? m : Math.min(m, right ? 1000 - o.x - o.w : o.x)), 1e3), reach = Math.min(390, Math.max(250, near + 24)), tall = Math.min(high * 0.56, reach * 0.36)
  // whoever stands among them stands before them
  const low = scene.objects.reduce((m, { box: o, kind }) => (ALOFT.has(kind) || kind === 'line' || kind === 'path' || (right ? 1000 - o.x - o.w : o.x) > reach || o.y + o.h < top + 4 ? m : Math.min(m, o.y + o.h)), 900)
  const pts = Float32Array.of(right ? 1000 - reach : 0, top, right ? 1000 : reach, top - tall), b = box(pts), k = scene.strokes.length
  const stroke: CleanStroke = { ...model, pts, raw: pts, press: new Float32Array(2).fill(1), closed: false, thin: true, role: '', tool: 'pencil', object: scene.objects.length, box: b, color: WHITE, neutral: true }
  return { ...scene, strokes: [...scene.strokes, stroke], objects: [...scene.objects, { kind: 'mountain', strokes: [k], box: b, outline: null, tint: null, parts: { crag: [1, right ? 1 : 0, tall, top, reach, low] }, conf: 1, z: 0 }] }
}

function country(scene: Scene, look: Look, fills: Shaped[], over: Shaped[], hill: Site | null, rock: number): { fills: Shaped[]; over: Shaped[]; lines: Line[]; crest?: number[]; edge?: (x: number) => number } {
  const land = fills.find((f) => (f.object ?? -1) < 0 && wide(f)), top = land ? boxOf(land.paths[0]!).y : 800, lines: Line[] = [], rnd = rng(scene.seed + 77), foam: RGB = scene.night > 0.5 ? hex('#8f9ab8') : hex('#f3f2ec'), dark = look.role('foliageDark', scene.night)
  const deep = fills.find((f) => f.mat === water && (f.object ?? -1) < 0 && f.paths.length === 1 && boxOf(f.paths[0]!).w > 900), brim = deep ? boxOf(deep.paths[0]!).y : 800
  let crest: number[] | undefined
  // the bank lies where nobody stands
  const taken = (a: number, b: number, y: number) => scene.objects.reduce((s, { box: o, kind }) => s + (kind !== 'water' && !ALOFT.has(kind) && o.y + o.h > y ? Math.max(0, Math.min(b, o.x + o.w) - Math.max(a, o.x)) : 0), 0)
  const soft = (y: (u: number) => number, right: boolean, last: number): number[] => { const a = rnd() * 6.3, b = rnd() * 6.3, pts: number[] = []; for (let q = 0; q <= 72; q++) { const u = (q / 72) * (last + 2) - 2; pts.push(right ? 1000 - u * 10 : u * 10, y(u) + 3.6 * Math.sin(u * 0.36 + a) + 1.7 * Math.sin(u * 0.95 + b) + 0.7 * Math.sin(u * 2.7 + a)) } return pts }
  /** the blue slope far behind, paler toward its foot; beyond a rock it is low, and on the other side */
  const beyond = (): Shaped[] => {
    if (!hill) return []
    const low = hill.form === 2, shape = low ? BEYOND : RANGES[hill.far]!, high = low ? Math.min(hill.high * 0.40, 90) : hill.high, p = soft((u) => top + 12 - (high + 12) * along_(shape, u), low ? !hill.right : hill.right, Math.min(102, last_(shape) + 1)), n = p.length
    return [{ type: 'fill', paths: [Float32Array.from([...p, p[n - 2]!, top + 60, p[0]!, top + 60])], color: fromLab([0.635 - 0.24 * scene.night, -0.006, -0.030]), color2: fromLab([0.745 - 0.265 * scene.night, -0.007, -0.020]), grad: [0, top - high * 0.9, 0, top + 6], mat: field, detail: 0.3 }]
  }
  // its edge never runs through a foot or a wheel: whoever stands there stands on it, or on the plain
  const feet = scene.objects.flatMap(({ box: o, kind }, i) => (i === rock || ALOFT.has(kind) || kind === 'line' || kind === 'path' || o.y + o.h < top ? [] : [{ a: o.x - 20, b: o.x + o.w + 20, y: Math.min(806, o.y + o.h) }]))
  const trod = (y: (x: number) => number, onlyBelow = false) => feet.reduce((s, f) => { let on = true, off = true; for (let k = 0; k <= 6; k++) { const v = y(f.a + ((f.b - f.a) * k) / 6) - f.y; if (v > -9) on = false; if (v < 11) off = false } return s + (off || (on && !onlyBelow) ? 0 : 1) }, 0)
  const bodies = scene.objects.flatMap(({ box: o, kind }, i) => (i === rock || LAMPS.has(kind) || kind === 'cloud' || kind === 'line' || kind === 'path' || kind === 'rainbow' || kind === 'rain' || o.h < 60 ? [] : [o]))
  const struck = (y: (x: number) => number) => bodies.reduce((s, o) => { let a = 1e4, z = -1e4; for (let k = 0; k <= 24; k++) { const v = y(o.x + (o.w * k) / 24); if (v < o.y + o.h - 6 && v > o.y) { a = Math.min(a, v); z = Math.max(z, v) } } return s + (z - a > Math.min(26, Math.max(16, o.h * 0.09)) ? 1 : 0) }, 0)
  const front = (y: (x: number) => number): Shaped => {
    const a = rnd() * 6.3, b = rnd() * 6.3, wavy = (x: number) => y(x) + 3.2 * Math.sin(x * 0.036 + a) + 1.6 * Math.sin(x * 0.095 + b) + 0.7 * Math.sin(x * 0.27 + a), pts: number[] = []
    for (let q = 0; q <= 96; q++) { const x = -20 + (q * 1040) / 96; pts.push(x, Math.min(830, wavy(x))) }
    crest = Array.from({ length: 64 }, (_, k) => wavy(k * (1000 / 63)))
    return { type: 'fill', paths: [Float32Array.from([...pts, 1020, 834, -20, 834])], color: dark, mat: ground, detail: 0.3 }
  }
  /** the green one everybody stands on; it stays under a horizon that somebody drew */
  const slope = (): Shaped | null => {
    if (!hill || hill.form === 2 || scene.horizonDrawn || scene.objects.some((o) => BUILT.has(o.kind))) return null
    const lift = hill.high * 0.50
    if (hill.form === 0) {
      const at = (wide_: number) => (x: number) => 818 - (lift + 818 - top) * Math.min(1, 0.25 + wide_) * along_(NEAR, Math.min(71, (hill.right ? 1000 - x : x) / 10 / wide_))
      // nor does it run through a body from the shoulder to the foot: it comes down before whoever is there, or not at all
      const best = [1, 0.9, 0.8, 0.7, 0.6, 0.52, 0.45].map((w) => ({ y: at(w), bad: trod(at(w)) + struck(at(w)) })).reduce((m, q) => (q.bad < m.bad ? q : m))
      return best.bad ? null : front(best.y)
    }
    // a knoll: it rises under whoever stands there and falls away on both sides
    const cx = feet.length ? feet.reduce((s, f) => s + (f.a + f.b) / 2, 0) / feet.length : hill.right ? 690 : 310, first = Math.min(740, ...feet.map((f) => f.y)), high = Math.min(first - 30, top + (first - top) * 0.42) - hill.high * 0.10, lean = hill.right ? 0.86 : 1.16
    const at = (half: number) => (x: number) => { const t = Math.min(1, Math.abs(x - cx) / (half * (x < cx ? lean : 1 / lean))); return high + (830 - high) * (0.35 * t * t + 0.65 * t ** 4) }
    return front([600, 680, 760, 860, 1000, 1300].map((w) => ({ y: at(w), bad: trod(at(w)) })).reduce((m, q) => (q.bad < m.bad ? q : m)).y)
  }
  /** a dark bank along the lower edge: out of one corner, out of both, or a swell in the middle. It lies below all feet. */
  const bank = (from: number, high: number, reach: number): Shaped | null => {
    const room = 800 - from, y0 = 800 - room * high, l = taken(0, reach * 900, y0), r = taken(1000 - reach * 900, 1000, y0), luck = rng(scene.seed * 5 + 3), right = Math.abs(r - l) < 60 ? luck() < 0.5 : r < l, form = !land ? 0 : Math.floor(luck() * 3)
    if (room < 70 || (!land && Math.min(l, r) > 0)) return null
    const a = rnd() * 6.3, b = rnd() * 6.3, rise = (u: number) => { const t = Math.min(1, Math.max(0, (u - 0.02) / (reach - 0.02))); return 1 - t ** 2.1 }, hump = (u: number, m: number, w: number) => { const t = Math.min(1, Math.abs(u - m) / w); return 1 - t * t * (3 - 2 * t) }
    const at = (form: number, k: number) => (x: number) => { const v = right ? 1 - x / 1000 : x / 1000, s = form === 1 ? Math.max(hump(v, -0.04, 0.50), 0.74 * hump(v, 1.05, 0.44)) : form === 2 ? 0.80 * hump(v, 0.64, 0.62) : rise(v); return 814 - (room * high * k + 14) * s - room * high * k * (0.075 * Math.sin(v * 8.5 + a) + 0.022 * Math.sin(v * 27 + b)) * Math.min(1, s * 3) }
    for (const f of [form, (form + 1) % 3, (form + 2) % 3]) for (const k of [1, 0.88, 0.76, 0.64, 0.52, 0.42]) if (!trod(at(f, k), true)) return front(at(f, k))
    return null
  }
  // of a pond or a river only the water itself, without the glints the builders lay on it
  const ponds = new Map<number, Shaped>(), broad = (f: Shaped) => f.paths.reduce((s, p) => s + Math.abs(area(p)), 0)
  for (const f of fills) if (f.mat === water && f.object !== undefined && scene.objects[f.object]?.kind === 'water') { const had = ponds.get(f.object); if (!had || broad(f) > broad(had)) ponds.set(f.object, f) }
  const risen = land ? rising(scene, land.paths[0]!, fills) : null
  let sea = false
  /** The sun as he painted it: a disc of rings, brown at the heart and yellow at the rim, and whatever rays somebody drew. */
  const sunny = (f: Shaped, i: number, b: Box): Shaped[] => {
    if (f.paths.length !== 1 || (f.glow ?? 0) <= 0.9) return (f.glow ?? 0) < 0.5 ? [] : [f]
    const cx = b.x + b.w / 2, cy = b.y + b.h / 2, R = b.w / 2, [l, m, y] = toLab(f.color), ring = (t: number, d: number): RGB => fromLab([l - 0.065 + 0.145 * t + d, m + 0.026 - 0.050 * t, y - 0.004 + 0.014 * t])
    const rings = Math.round(Math.min(14, Math.max(3, R / 5)))
    for (let k = 1; k <= rings; k++) for (let n = 0; n < 3; n++) {
      if (rnd() < 0.18) continue
      const t = (k === rings ? 0.975 + 0.05 * (rnd() - 0.5) : (k + 0.6 * (rnd() - 0.5)) / rings), from = rnd() * 6.3, sweep = 0.7 + 1.5 * rnd(), m2 = Math.max(6, Math.round((sweep * R * t) / 4)), pts: number[] = []
      for (let q = 0; q <= m2; q++) { const w = from + (sweep * q) / m2, z = R * t * (1 + 0.012 * Math.sin(w * 5 + n)); pts.push(cx + Math.cos(w) * z, cy + Math.sin(w) * z) }
      lines.push({ pts: Float32Array.from(pts), width: Math.max(1.6, (R / rings) * (0.55 + 0.6 * rnd())), color: ring(t, (rnd() < 0.5 ? -1 : 1) * (0.030 + 0.030 * rnd())), alpha: 0.55, role: 'detail', mat: light, object: i })
    }
    for (const k of scene.objects[i]!.strokes) {
      const s = scene.strokes[k]!, n = s.pts.length, a = Math.hypot(s.pts[0]! - cx, s.pts[1]! - cy), z = Math.hypot(s.pts[n - 2]! - cx, s.pts[n - 1]! - cy)
      if (s.tool === 'eraser' || s.closed || Math.abs(a - z) < Math.max(4, R * 0.12) || Math.max(a, z) > R * 6) continue
      const press = Float32Array.from({ length: n / 2 }, (_, q) => { const u = q / Math.max(1, n / 2 - 1), v = z > a ? u : 1 - u; return Math.min(1, 0.45 + 4 * v) * (1 - 0.72 * v) }), w = Math.min(10, Math.max(5, R * 0.19))
      lines.push({ pts: s.pts, from: s.raw, width: w * 2.1, press, color: mix(GOLD, foam, 0.45), alpha: 0.45, role: 'detail', mat: light, object: i }, { pts: s.pts, from: s.raw, width: w, press, color: mix(OCHRE, f.color, 0.65), alpha: 0.9, role: 'detail', mat: light, object: i })
    }
    return [{ ...f, color: ring(0, 0.02), color2: ring(1, 0), grad: [cx, cy, R * 0.05, R], radial: true }]
  }
  // before him this ceiling was a blue sky with gilded stars, each point a ridge with a lit and a shaded face
  const gilt = new Set<number>(), gilded = (f: Shaped, i: number): Shaped[] => {
    if (gilt.has(i)) return []
    gilt.add(i)
    const p = f.paths[0]!, n = p.length / 2, { cx, cy, far, R, tips } = pointed(p)
    const [, a, b] = toLab(f.color), h = Math.hypot(a, b) > 0.05 && Math.abs(Math.atan2(b, a) - 1.4) > 0.5 ? [a, b] : null, leaf = (t: number, l: number): RGB => (h ? fromLab([l, h[0]! * t, h[1]! * t]) : fromLab([l, 0.004 + 0.075 * (0.9 - l), 0.135 * t]))
    if (tips.length < 3 || tips.length > 12 || R < 11 || gilt.size > 24) return [{ ...f, color: leaf(1, 0.80), color2: undefined }]
    const faces = new Map<number, Path[]>(), [kx, ky] = [scene.key[0], scene.key[1]], kl = Math.hypot(kx, ky) || 1
    tips.forEach((t, q) => {
      const next = tips[(q + 1) % tips.length]!, last = tips[(q - 1 + tips.length) % tips.length]!, low = (from: number, to: number) => { let best = from; for (let k = from; k !== to; k = (k + 1) % n) if (far[k]! < far[best]!) best = k; return best }
      const tx = (p[t * 2]! - cx) / far[t]!, ty = (p[t * 2 + 1]! - cy) / far[t]!
      for (const [from, to, side] of [[low(last, t), t, 1], [t, low(t, next), -1]] as const) {
        const out = [cx, cy]
        for (let k = from; ; k = (k + 1) % n) { out.push(p[k * 2]!, p[k * 2 + 1]!); if (k === to) break }
        // the face falls away from the ridge toward its own valley
        const mx = p[(side === 1 ? from : to) * 2]! - cx, my = p[(side === 1 ? from : to) * 2 + 1]! - cy, s = Math.sign(tx * my - ty * mx) || 1, lit = ((-ty * s * kx + tx * s * ky) / kl + 1) / 2, step = Math.round(lit * 4)
        faces.set(step, [...(faces.get(step) ?? []), Float32Array.from(out)])
      }
    })
    lines.push({ pts: Float32Array.of(...p, p[0]!, p[1]!), width: Math.min(2.4, 1 + R * 0.02), color: hex('#4a2d16'), alpha: 0.75, role: 'detail', mat: light, object: i })
    return [...faces].map(([step, paths]) => ({ ...f, paths, color: leaf(0.72 + 0.10 * step - (step === 4 ? 0.22 : 0), 0.50 + 0.105 * step), color2: undefined }))
  }
  const kept = fills.flatMap((f): Shaped[] => {
    if (!f.paths.length) return [f]
    const i = f.object ?? -1, kind = scene.objects[i]?.kind, b = boxAll(f.paths)
    if (kind === 'sun' && f.mat === light) return sunny(f, i, b)
    if ((kind === 'star' || kind === 'conifer') && f.mat === light && f.paths.length === 1 && f.paths[0]!.length > 12) return gilded(f, i)
    if (kind === 'rainbow') {
      // one side of a band out, the other back: strands between the two, thin where it meets the land
      const p = f.paths[0]!, n = Math.floor(p.length / 4)
      if (f.mat === light && f.paths.length === 1 && n > 7) for (let q = 0; q < 5; q++) {
        const t = (q + 0.5 + 0.3 * (rnd() - 0.5)) / 5, pts = new Float32Array(n * 2), press = new Float32Array(n)
        let wide_ = 0
        for (let k = 0; k < n; k++) { const a = k * 2, c = (2 * n - 1 - k) * 2; pts[a] = p[a]! + (p[c]! - p[a]!) * t; pts[a + 1] = p[a + 1]! + (p[c + 1]! - p[a + 1]!) * t; wide_ += Math.hypot(p[c]! - p[a]!, p[c + 1]! - p[a + 1]!) / n; press[k] = 0.55 + 0.45 * Math.min(1, Math.min(k, n - 1 - k) / (n * 0.12)) }
        lines.push({ pts, press, width: Math.max(3, wide_ * 0.42), color: mix(f.color, foam, 0.30 + 0.5 * Math.abs(t - 0.5)), alpha: 0.42 + 0.16 * rnd(), role: 'detail', mat: light, object: i })
      }
      return []
    }
    if (f.mat === water) { if (kind) return kind === 'water' && !deep && f === ponds.get(i) ? [f] : []; if (f === deep) { sea = true; const shore = land || fills.some(shoal) ? null : bank(brim, 0.26, 0.46); return shore ? [f, shore] : [f] } return [] }
    if (rock >= 0 && i === rock) return []
    if (f === land) { const near_ = slope() ?? bank(top, 0.80, 0.94), plain = { ...f, paths: [risen!.path], mat: ground }, stones = fills.filter((q) => rock >= 0 && q.object === rock); return [...beyond(), plain, ...stones, ...(near_ ? [near_] : [])] }
    if (sea && shoal(f)) {
      // sand, dark where it is wet, and the water breaking white along it
      const p = f.paths[0]!, n = p.length / 2, own = rng(scene.seed + 9), low = (k: number) => p[(k % n) * 2 + 1]! > b.y + b.h * 0.45
      if (b.w === Math.max(...fills.filter(shoal).map((q) => boxOf(q.paths[0]!).w))) for (let k = 0; k < n; k += 2) if (low(k) && low(k + 4) && own() < 0.8) { const pts: number[] = []; for (let j = 0; j <= 4; j++) pts.push(p[((k + j) % n) * 2]!, p[((k + j) % n) * 2 + 1]! + 3 + 3 * own()); lines.push({ pts: Float32Array.from(pts), press: Float32Array.of(0.3, 0.9, 1, 0.8, 0.3), width: 4.5, color: foam, alpha: 0.6, role: 'detail', mat: light }) }
      return [{ ...f, color: mix(SAND, look.role('ground', scene.night), 0.15 + 0.5 * scene.night), color2: undefined, mat: stone }]
    }
    if (kind || f.mat === sky || f.mat === backdrop) return [f]
    // behind the plain there is nothing but air; across the sea lies a coast
    return sea && f.paths.length === 1 && f.mat !== cloud && f.mat !== light && b.w > 300 && b.y < brim - 6 ? [f] : []
  })
  // a wave somebody drew, as the water of the Deluge is done: one stroke of white after the other along the crest, thick where it breaks and thin in the trough, and level ones below it
  if (deep) scene.objects.forEach((o, i) => { if (o.kind === 'water') for (const k of o.strokes) {
    const s = scene.strokes[k]!, n = s.pts.length / 2, own = rng(s.mark + 31), w = Math.min(10, Math.max(5, s.size)), hue = s.neutral ? mix(deep.color, hex('#26344f'), 0.35) : mix(look.tint(s.color), hex('#1d2740'), 0.25), up = (q: number) => 1 - (s.pts[q * 2 + 1]! - s.box.y) / Math.max(8, s.box.h)
    if (s.tool === 'eraser' || s.role === 'sky') continue
    for (let a = 0; a < n - 2; ) {
      const b = Math.min(n - 1, a + 9 + Math.floor(own() * 10)), m = b - a + 1, stroke = { role: 'detail', mat: light, object: i } as const, ends = (q: number) => Math.min(1, 0.45 + Math.min(q, m - 1 - q) * 0.22)
      lines.push({ ...stroke, pts: s.pts.slice(a * 2, (b + 1) * 2).map((v, q) => (q & 1 ? v + w * 1.5 : v)), press: Float32Array.from({ length: m }, (_, q) => ends(q) * (0.4 + 0.6 * up(a + q))), width: w * 2.1, color: hue, alpha: 0.42 })
      lines.push({ ...stroke, pts: s.pts.slice(a * 2, (b + 1) * 2), press: Float32Array.from({ length: m }, (_, q) => ends(q) * (0.42 + 0.75 * up(a + q) ** 2)), width: w * 1.9, color: foam, alpha: 0.86 })
      a = b - (own() < 0.7 ? 2 : -1)
    }
    for (let q = 4; q < n - 4; q += 5 + Math.floor(own() * 6)) {
      const x = s.pts[q * 2]! + 30 * (own() - 0.5), y = s.pts[q * 2 + 1]! + w * (2.6 + 4 * own()), l = 14 + 34 * own()
      if (y < 792) lines.push({ role: 'detail', mat: light, object: i, pts: Float32Array.of(x - l, y + 1, x - l * 0.3, y - 1, x + l * 0.3, y, x + l, y + 1.5), press: Float32Array.of(0.4, 1, 0.9, 0.3), width: 3 + 2.5 * own(), color: foam, alpha: 0.35 + 0.3 * own() })
    }
  } })
  const high = over.flatMap((f) => (scene.objects[f.object ?? -1]?.kind === 'sun' && f.mat === light && f.paths.length ? sunny(f, f.object!, boxOf(f.paths[0]!)) : [f]))
  return { fills: kept, over: high, lines, crest, edge: risen?.edge }
}

const FURRY = BEASTS
/** only what breathes is left struggling out of the block; a house is finished or it is a ruin */
const LIVING = new Set<string>(['figure', 'face', ...BEASTS, 'duck', 'snail', 'bird', 'fish', 'hand', 'eye'])
/** Fur drawn as a row of teeth is a saw blade in stone: draw the outline tight and leave the hair to the locks carved into it. */
function shorn(p: Path): Path {
  const n = p.length / 2
  if (n < 24) return p
  let len = 0
  for (let i = 0; i < n; i++) len += Math.hypot(p[((i + 1) % n) * 2]! - p[i * 2]!, p[((i + 1) % n) * 2 + 1]! - p[i * 2 + 1]!)
  const m = Math.max(24, Math.min(200, Math.round(len / 5))), q = new Float32Array(m * 2), o = new Float32Array(m * 2)
  for (let k = 0, i = 0, run = 0; k < m; k++) { const t = (k / m) * len; for (;;) { const l = Math.hypot(p[((i + 1) % n) * 2]! - p[(i % n) * 2]!, p[((i + 1) % n) * 2 + 1]! - p[(i % n) * 2 + 1]!); if (run + l >= t || i >= n) { const f = l ? (t - run) / l : 0; q[k * 2] = p[(i % n) * 2]! + (p[((i + 1) % n) * 2]! - p[(i % n) * 2]!) * f; q[k * 2 + 1] = p[(i % n) * 2 + 1]! + (p[((i + 1) % n) * 2 + 1]! - p[(i % n) * 2 + 1]!) * f; break } run += l; i++ } }
  let near = 0
  for (let k = 0; k < m; k++) { let x = 0, y = 0, w = 0; for (let j = -4; j <= 4; j++) { const g = 5 - Math.abs(j), i = ((k + j + m) % m) * 2; x += q[i]! * g; y += q[i + 1]! * g; w += g } o[k * 2] = x / w; o[k * 2 + 1] = y / w }
  for (let k = 0; k < m; k++) near += Math.hypot(o[((k + 1) % m) * 2]! - o[k * 2]!, o[((k + 1) % m) * 2 + 1]! - o[k * 2 + 1]!)
  return near < len * 0.985 ? o : p
}
/** Builders draw a petal or a leaf with a dozen points; up close it would have corners nobody made. */
function supple(p: Path): Path {
  const n = p.length / 2
  if (n < 7 || n > 64) return p
  let long = 0, sharp = 0
  for (let i = 0; i < n; i++) { const a = i * 2, b = ((i + 1) % n) * 2, c = ((i + 2) % n) * 2, ux = p[b]! - p[a]!, uy = p[b + 1]! - p[a + 1]!, vx = p[c]! - p[b]!, vy = p[c + 1]! - p[b + 1]!; long = Math.max(long, Math.hypot(ux, uy)); sharp = Math.max(sharp, Math.abs(Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy))) }
  return long > 5 && sharp < 1.05 ? curve(p, true, 3) : p
}
/** Locks of fur: short commas that lie the way the hair grows. */
function tufts(o: SceneObject, marks: Cut[]) {
  const h = o.parts.head
  if (!h || h.length < 3) return
  const [x, y, rx] = h as [number, number, number], ry = h[3] ?? rx, r = Math.min(rx, ry)
  if (r < 46) return
  // three rows, the outer ones over the inner; each lock leaves the cheek, swings down and lifts its tip
  for (const s of [-1, 1]) for (const [a, d, l, w] of [[0.05, 0.46, 0.30, 0.09], [0.40, 0.48, 0.30, 0.09], [0.80, 0.50, 0.28, 0.09], [-0.18, 0.60, 0.34, 0.10], [0.12, 0.63, 0.36, 0.10], [0.42, 0.66, 0.36, 0.10], [0.74, 0.69, 0.34, 0.10], [1.08, 0.70, 0.30, 0.09], [-0.06, 0.80, 0.36, 0.11], [0.22, 0.83, 0.38, 0.11], [0.50, 0.86, 0.38, 0.11], [0.80, 0.88, 0.36, 0.11], [1.12, 0.88, 0.32, 0.10]] as const) {
    const x0 = x + s * Math.cos(a) * rx * d * 0.86, y0 = y + Math.sin(a) * ry * d * 0.86, g = (s < 0 ? 0.55 : 0.95) + a * 0.50, dx = s * Math.cos(g) * l * r, dy = Math.sin(g) * l * r
    marks.push({ pts: curve([x0 + dx * 1.04 + s * 0.03 * r, y0 + dy * 0.98, x0 + dx * 0.72, y0 + dy * 0.74, x0 + dx * 0.36 - s * dy * 0.05, y0 + dy * 0.30, x0, y0], false, 5), press: Float32Array.from({ length: 16 }, (_, i) => 0.25 + 0.75 * Math.sin(Math.min(1, (16 - i) / 10) * 1.5708) * Math.min(1, (i + 1) / 9)), width: w * r * 1.7, h: 0.030 * r, tool: 'pleat' })
  }
}

/** Lines less what bodies cover: a horizon does not run through the legs of those who stand on it. */
function behind(l: Line, covers: Laid[], closed = false): Line[] {
  const o = l.pts, whole: Line = closed ? { ...l, from: undefined, pts: Float32Array.of(...o, o[0]!, o[1]!), press: l.press ? Float32Array.of(...l.press, l.press[0]!) : undefined } : l, b = box(o), near = covers.filter((c) => hits(c.b, b, 0))
  if (!near.length) return [whole]
  const { pts: p, press } = dense(whole, 6), n = p.length / 2, out: Line[] = [], hid = Array.from({ length: n }, (_, i) => near.some((c) => hides(c, p[i * 2]!, p[i * 2 + 1]!)))
  // a ring is taken up where it first goes under, so that no piece of it breaks at the seam
  const start = closed ? hid.indexOf(true) : 0
  if (start < 0 || !hid.includes(true)) return [whole]
  let run: number[] = []
  const flush = () => { if (run.length > 2) out.push({ ...l, pts: Float32Array.from(run.flatMap((i) => [p[i * 2]!, p[i * 2 + 1]!])), from: undefined, press: press ? Float32Array.from(run.map((i) => press[i]!)) : undefined }); run = [] }
  for (let k = 0; k < n; k++) { const i = (start + k) % n; if (hid[i]) flush(); else run.push(i) }
  flush()
  return out
}
/** Whether a line runs along the outline of a shape. */
function along(l: Path, p: Path): boolean {
  let near = 0, n = 0
  for (let i = 0; i < l.length; i += Math.max(2, 2 * Math.floor(l.length / 16))) {
    const x = l[i]!, y = l[i + 1]!
    n++
    for (let a = p.length - 2, b = 0; b < p.length; a = b, b += 2) { const dx = p[b]! - p[a]!, dy = p[b + 1]! - p[a + 1]!, t = Math.min(1, Math.max(0, ((x - p[a]!) * dx + (y - p[a + 1]!) * dy) / (dx * dx + dy * dy || 1))); if (Math.hypot(x - p[a]! - dx * t, y - p[a + 1]! - dy * t) < 2.5) { near++; break } }
  }
  return near > n * 0.8
}
/** what shines or falls from the sky has no body to hatch: on paper the strokes themselves stand for it */
const BRIGHT = new Set<string>(['sun', 'moon', 'star', 'lightning', 'rainbow', 'rain'])
/** kinds whose parts all have an edge of their own, more of them than the builders draw */
const PETALLED = new Set<string>(['flower'])
/** He never leaves a shape without its outline: where the builders drew none it is taken from the regions, less what lies over them. */
function outlines(scene: Scene, fills: Shaped[], lines: Line[], own: Map<number, unknown>): Line[] {
  const most = (i: number) => (PETALLED.has(scene.objects[i]?.kind ?? '') ? 9 : 3), have = new Set(lines.filter((l) => l.role === 'contour').map((l) => l.object ?? -1)), out: Line[] = [], solid = fills.map((f, k) => ({ f, k, i: f.object ?? -1 })).filter(({ f, i }) => i >= 0 && !have.has(i) && !own.has(i) && !BRIGHT.has(scene.objects[i]!.kind) && !FLAT.has(f.mat) && f.paths.length <= most(i) && !!f.bulge)
  const kin = new Map<number, typeof solid>()
  for (const q of solid) { const l = kin.get(q.i); if (l) l.push(q); else kin.set(q.i, [q]) }
  for (const { f, k, i } of solid) {
    const over = kin.get(i)!.filter((g) => g.k > k).flatMap((g) => g.f.paths.map(laidOf))
    for (const p of f.paths) { const b = boxOf(p); if (b.w * b.h > 200 && Math.hypot(b.w, b.h) > 24) out.push(...behind({ pts: p, width: Math.min(4, Math.max(2.4, Math.sqrt(b.w * b.h) * 0.045)), color: [0.29, 0.18, 0.11], role: 'contour', object: i }, over, true)) }
  }
  return out
}

/** what an arm on the empty board belongs to */
const REACHING: SceneObject = { kind: 'figure', conf: 1, box: { x: 0, y: 230, w: 500, h: 320 }, strokes: [], outline: null, tint: null, parts: {}, z: 0 }

interface Kept { scene: Scene; base: Composition; look: Look; mode: ModeId; out: Carved }
const kept: Kept[] = []
const same = (a: ArrayLike<unknown>, b: ArrayLike<unknown>) => { if (a.length !== b.length) return false; for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false; return true }
const close = (a: readonly number[], b: readonly number[], by: number) => a.length === b.length && a.every((v, i) => Math.abs(v - b[i]!) <= by)
const span = (paths: readonly ArrayLike<number>[]) => { const e = [1e9, 1e9, -1e9, -1e9]; for (const p of paths) for (let i = 0; i < p.length; i++) { const v = p[i]!, k = i & 1; if (v < e[k]!) e[k] = v; if (v > e[k + 2]!) e[k + 2] = v } return e }
/**
 * What we have made up ourselves gives way to a stroke that comes near it, a hair more with every step (Easel.free). Shapes
 * and lines that have moved no more than that are still the same picture: a new one for each step would hold up the hand.
 */
const alike = (a: Composition, b: Composition) => {
  const fills = (p: readonly Fill[], q: readonly Fill[]) => p.length === q.length && p.every((f, i) => { const g = q[i]!; return f === g || (f.mat === g.mat && f.object === g.object && f.paths.length === g.paths.length && close(f.color, g.color, 0.02) && close(span(f.paths), span(g.paths), 4)) })
  return fills(a.fills, b.fills) && fills(a.over, b.over) && a.lines.length === b.lines.length && a.lines.every((l, i) => { const m = b.lines[i]!; return l === m || (l.role === m.role && l.object === m.object && Math.abs(l.width - m.width) < 0.5 && close(l.color, m.color, 0.02) && close(span([l.pts]), span([m.pts]), 4)) })
}
/** the bare wall, sheet or block, for each look */
const bare = new WeakMap<Look, Fill[]>()
const bareOf = (look: Look) => { let b = bare.get(look); if (!b) bare.set(look, (b = [{ type: 'fill', paths: [], color: look.role('wallpaper', 0), mat: backdrop, bulge: 0, detail: 0.15 }])); return b }

/**
 * While somebody draws, sixty times a second, nothing changes but the stroke in hand, and as long as it grows it belongs to
 * nothing (compose.ts). So all the rest is kept, and such strokes are handed on by themselves, to be laid over the finished
 * picture.
 */
export function sculpt(seen: Scene, given: Composition, look: Look, mode: ModeId): Carved {
  const all = seen.strokes
  let n = all.length
  while (n && all[n - 1]!.object < 0 && !all[n - 1]!.role) n--
  const free = all.slice(n), theirs = new Map(free.map((s) => [s.pts, s])), late = given.lines.flatMap((l) => theirs.get(l.pts) ?? []), first = !n && free.length > 0 && !seen.objects.length && !seen.lights.length && !seen.horizonDrawn
  // the very first line stands on the bare wall: what it will be, and whether there is a landscape round it, nobody knows yet
  const scene: Scene = { ...seen, strokes: n < all.length ? all.slice(0, n) : all, mood: first ? 'abstract' : seen.mood }, base: Composition = first ? { fills: bareOf(look), over: [], lines: [] } : late.length ? { ...given, lines: given.lines.filter((l) => !theirs.has(l.pts)) } : given
  let k = kept.find(({ scene: s, base: b, ...was }) => was.look === look && was.mode === mode && same(s.objects, scene.objects) && same(s.strokes, scene.strokes)
    && s.mood === scene.mood && s.night === scene.night && s.horizon === scene.horizon && s.horizonDrawn === scene.horizonDrawn && s.imagination === scene.imagination && s.seed === scene.seed && same(s.key, scene.key) && same(s.lights, scene.lights)
    && ((same(b.fills, base.fills) && same(b.over, base.over) && same(b.lines, base.lines)) || (free.length > 0 && alike(b, base))))
  if (!k) {
    kept.unshift((k = { scene, base, look, mode, out: { scene, ...build(scene, base, look, mode) } }))
    kept.length = Math.min(kept.length, 4)
  }
  return { ...k.out, made: k.out, late: mode === 'marble' ? [] : late.map((s) => trace(s, scene, look, mode)).filter((l) => l.pts.length > 3).map((l) => dense(l)), cutting: mode === 'marble' ? incised(late, scene, k.out, look) : [], wet: free.filter((s) => !s.thin || s.tool === 'eraser').map((s) => ({ pts: s.pts, width: s.size })) }
}

/** Smoke as it rolled in the pictures before, with the outlines of its balls: it stays as it is while somebody draws elsewhere. */
interface Plume { p: Path; seed: number; key: Scene['key']; object: number | undefined; made: NonNullable<ReturnType<typeof billow>>; lines: Line[] | null }
const plumes: Plume[] = []
function plume(f: Shaped, seed: number, key: Scene['key']) {
  const p = f.paths[0]
  if (!p || f.paths.length !== 1) return null
  let q = plumes.find((v) => v.seed === seed && v.object === f.object && same(v.key, key) && same(v.p, p))
  if (!q) {
    const made = billow(f, seed, key)
    if (!made) return null
    plumes.unshift((q = { p, seed, key, object: f.object, made, lines: null }))
    plumes.length = Math.min(plumes.length, 12)
  }
  const { made } = q, ink: Pick<Line, 'color' | 'object'> = { color: [0.29, 0.18, 0.11], object: f.object }, laid = () => made.rims.map(laidOf)
  const wisps = () => { const all = laid(); return [...made.rims.flatMap((r, k) => behind({ ...ink, pts: r, width: 2.4, role: 'contour' }, all.filter((_, j) => j !== k), true)), ...made.laps.flatMap((r, k) => behind({ ...ink, pts: r, width: 1.8, alpha: 0.6, role: 'detail' }, all.slice(k + 2)))] }
  return { cuts: made.cuts, fill: { ...f, paths: made.fill.paths, bulge: made.fill.bulge, detail: made.fill.detail, as: made.fill.as }, wisps: () => (q.lines ??= wisps()) }
}

/** A sitter under a sun, a moon or a cloud sits in the open: his air behind the head, and low down, at the height of the shoulders, a strip of land. */
function aired(scene: Scene, base: Composition, look: Look): { scene: Scene; base: Composition } {
  const n = scene.night, chin = Math.max(...scene.objects.filter((o) => o.kind === 'face').map((o) => o.box.y + o.box.h)), hung = Math.max(...scene.objects.filter((o) => ALOFT.has(o.kind)).map((o) => o.box.y + o.box.h)), y = Math.min(710, Math.max(560, chin - 12, hung + 30))
  const air: Fill = { type: 'fill', paths: [], color: look.role('skyHigh', n), color2: look.role('skyLow', n), grad: [0, 0, 0, y], mat: sky, detail: 0.2 }, plain: Fill = { type: 'fill', paths: [Float32Array.of(-12, y + 2, 300, y - 3, 640, y + 2, 1012, y - 2, 1012, 824, -12, 824)], color: look.role('hill', n), mat: ground, detail: 0.3 }
  return { scene: { ...scene, mood: 'landscape', horizon: y }, base: { ...base, fills: [air, plain, ...base.fills.filter((f) => (f.object ?? -1) >= 0)] } }
}

/** A thing without a name that ends just above the sea floats in it: the edge of the water comes up to it, a little if somebody drew it, and as far as it looks best if nobody did. */
function afloat(scene: Scene, base: Composition): { scene: Scene; base: Composition } {
  const y = scene.horizon, own = scene.horizonDrawn, feet = scene.objects.filter((o) => o.kind === 'form' && o.box.w * o.box.h > 4000).map(({ box: b }) => ({ foot: b.y + b.h, h: b.h })).filter(({ foot, h }) => foot < y + 4 && y - foot < (own ? 20 + h * 0.08 : 24 + h * 0.3)), low = feet.sort((a, b) => a.foot - b.foot)[0]
  if (!low) return { scene, base }
  const by = low.foot - (own ? Math.min(16, Math.max(6, low.h * 0.06)) : Math.min(34, Math.max(8, low.h * 0.15))) - y, sea = new Set<number | undefined>([water, ground, stone, cloth, wood, field])
  // the lower edge of the picture stays where it is
  const up = (p: Path) => p.map((v, k) => (k & 1 && v < 800 ? v + by * Math.min(1, (800 - v) / Math.max(1, 800 - y)) : v)), near = (p: readonly Path[]) => p.length > 0 && boxAll(p).y > y - 90
  const lines = scene.strokes.map((s) => (s.role === 'horizon' ? { ...s, pts: up(s.pts), raw: up(s.raw), box: { ...s.box, y: s.box.y + by } } : s))
  return { scene: { ...scene, horizon: y + by, strokes: lines }, base: { ...base, fills: base.fills.map((f) => ((f.object ?? -1) < 0 && sea.has(f.mat) && near(f.paths) ? { ...f, paths: f.paths.map(up) } : f)), lines: base.lines.map((l) => ((l.object ?? -1) < 0 && l.role !== 'ink' && near([l.pts]) ? { ...l, pts: up(l.pts), from: undefined } : l)) } }
}

/** The builders gave every loose line a rod of its own: none is left of those that went into the edge of a body, nor of a mark on it, which is cut, nor of a leg stuck into it. */
function spared(old: Scene, scene: Scene, base: Composition, limbs: ReadonlySet<number>): Composition {
  const kept = new Set(scene.objects.flatMap((o, i) => (o.kind === 'line' && !limbs.has(i) ? o.strokes : []))), mark = scene.objects.map((o) => o.kind === 'line' && o.strokes.length > 0 && rests(scene, o)), spent = [...old.objects.flatMap((o) => o.strokes).filter((k) => !kept.has(k)).map((k) => old.strokes[k]!), ...scene.objects.flatMap((o, i) => (mark[i] ? o.strokes.map((k) => scene.strokes[k]!) : []))]
  if (!spent.length) return base
  const rod = (p: Path) => { const b = boxOf(p); return spent.some(({ pts, box: q }) => Math.abs(b.w - q.w) + Math.abs(b.h - q.h) < 90 && Math.abs(b.x + b.w / 2 - q.x - q.w / 2) + Math.abs(b.y + b.h / 2 - q.y - q.h / 2) < 40 && holdsMost(p, pts)) }
  return { ...base, fills: base.fills.flatMap((f) => { if (scene.objects[f.object ?? -1]?.kind !== 'line') return [f]; if (mark[f.object!]) { const b = boxAll(f.paths), q = scene.objects[f.object!]!.box; if (b.x > q.x - 16 && b.y > q.y - 16 && b.x + b.w < q.x + q.w + 16 && b.y + b.h < q.y + q.h + 16) return [] } const paths = f.paths.filter((p) => !rod(p)); return paths.length === f.paths.length ? [f] : paths.length ? [{ ...f, paths }] : [] }) }
}
const holdsMost = (p: Path, q: Path) => { let hit = 0; for (let k = 0; k < 12; k++) { const at = Math.min(q.length / 2 - 1, Math.floor(((k + 0.5) / 12) * (q.length / 2))) * 2; if (holds(p, q[at]!, q[at + 1]!)) hit++ } return hit > 7 }

/** The string of balloon `i`, in the colour they drew it with. */
function corded(scene: Scene, look: Look, i: number, l: Line): Shaped[] {
  const c = new Clay(scene, look, 'marble', i, 1.4), list = scene.objects[i]!.strokes.map((k) => scene.strokes[k]!), s = list.find((q) => q.role === 'string') ?? list.find((q) => q.thin && !q.closed) ?? list[0]
  if (s) stick(c, { ...s, pts: l.pts, raw: l.pts, closed: false }, Math.max(4, Math.min(7, s.size)), s.neutral ? c.c('#6b4a30') : look.tint(s.color))
  return c.fills
}

/** Give every fill its volume, swell, folds and touch, packed the way body.ts unpacks them. */
function build(scene: Scene, base: Composition, look: Look, mode: ModeId): Carved {
  forget()
  if (mode === 'fresco' && scene.mood === 'portrait' && openAir(scene)) ({ scene, base } = aired(scene, base, look))
  const held = grasped(gathered(scene), base), { strings } = held
  scene = unrolled(held.scene);
  ({ scene, base } = trodden(scene, held.base, look.role('ground', scene.night)))
  ;({ scene, base } = armed(scene, base))
  if (scene.objects.some((o) => o.kind === 'palm')) base = bunched(scene, base, mode === 'marble')
  const shape = shut(scene)
  if (mode === 'marble') { const now = shape?.scene ?? scene, limbs = new Set(now.objects.some((o) => o.kind === 'form') ? now.objects.flatMap((o, i) => (o.kind === 'line' && socket(now, i) >= 0 ? [i] : [])) : []); if (shape || limbs.size) base = spared(scene, now, base, limbs) }
  if (shape) scene = shape.scene
  if (scene.mood === 'seascape') ({ scene, base } = afloat(scene, base))
  let from = scene
  // the land behind a fresco: what it is like is the luck of the picture
  let site: Site | null = null, rock = -1
  if (mode === 'fresco' && scene.mood === 'landscape' && !(walls(scene)[0] > 0)) {
    const land = base.fills.find((f) => (f.object ?? -1) < 0 && wide(f))
    if (land) site = climb(scene, boxOf(land.paths[0]!).y)
    if (site?.form === 2) { rock = scene.objects.length; scene = rocky(scene, site, boxOf(land!.paths[0]!).y); if (scene === from) rock = -1 }
  }
  const own = cast(scene, look, mode, shape?.more), done = new Set<number>(), marks: Cut[] = [], busts: Bust[] = [], arms: number[] = [], airy: Line[] = []
  // a leg that is stuck into a body is modelled already: no cord is laid along it
  if (mode === 'marble' && [...own.values()].some((c) => c.root >= 0)) from = { ...from, objects: from.objects.map((o, i) => ((own.get(i)?.root ?? -1) >= 0 ? { ...o, parts: { ...o.parts, limb: [1] } } : o)) }
  if (mode !== 'marble') base = slimmed(scene, lowered(scene, base, mode === 'fresco' ? 70 : 34))
  else scene.objects.forEach((o, i) => { if (o.kind !== 'butterfly') return; const c = new Clay(scene, look, mode, i, 2); if (moth(c, scene, o, base.fills)) own.set(i, c) })
  scene.objects.forEach((o, i) => { if (o.kind !== 'campfire') return; const c = new Clay(scene, look, mode, i, Math.min(3.2, Math.max(1.4, Math.hypot(o.box.w, o.box.h) * 0.006))); if (blaze(c, scene, o, base)) own.set(i, c) })
  if (scene.mood === 'empty') scene = { ...scene, objects: [REACHING, REACHING] }
  // whoever the style models itself stands exactly where the builders had put their version
  const swap = (list: Fill[]): Shaped[] => list.flatMap((f): Shaped[] => { const i = f.object ?? -1, c = own.get(i); if (!c) return [f]; if (done.has(i)) return []; done.add(i); return c.fills })
  let crest: number[] | undefined, edge: ((x: number) => number) | undefined, fills = terse(scene, swap(base.fills)), over = terse(scene, swap(base.over))
  for (const [i, c] of own) if (!done.has(i)) fills.push(...c.fills)
  // a string is a line, and stone has none: a thin raised cord, from the knot down
  if (mode === 'marble' && strings.size) { base = { ...base, lines: base.lines.filter((l) => strings.get(l.object ?? -1) !== l) }; for (const [i, l] of strings) { const at = fills.findIndex((f) => f.object === i); fills.splice(at < 0 ? fills.length : at, 0, ...corded(scene, look, i, l)) } }
  // what lines shut in lies under all that was put on it, and in its own turn among the rest
  if (shape) for (const [i, on] of [...shape.bodies].sort((a, b) => b[0] - a[0])) { const mine = new Set<Shaped>(own.get(i)?.fills); fills = fills.filter((f) => !mine.has(f)); const at = fills.findIndex((f) => (f.object ?? -1) >= 0 && !FLAT.has(f.mat) && (f.object! > i || on.has(f.object!))); fills.splice(at < 0 ? fills.length : at, 0, ...mine) }
  // and a limb is stuck into what it belongs to
  for (const c of own.values()) if (c.root >= 0) { const mine = new Set<Shaped>(c.fills), at = fills.findIndex((f) => f.object === c.root && !FLAT.has(f.mat)); if (at >= 0 && fills.findIndex((f) => mine.has(f)) > at) { fills = fills.filter((f) => !mine.has(f)); fills.splice(at, 0, ...mine) } }
  // smoke from a chimney or a funnel rolls up into balls
  const wisps: Line[] = []
  fills = fills.map((f) => {
    const o = f.mat === cloud && !own.has(f.object ?? -1) ? scene.objects[f.object ?? -1] : undefined, b = o && o.kind !== 'cloud' && !f.as ? plume(f, scene.strokes[o.strokes[0] ?? 0]?.mark ?? 0, scene.key) : null
    if (!b) return f
    marks.push(...b.cuts)
    if (mode !== 'fresco') wisps.push(...b.wisps())
    return b.fill
  })
  // in stone neither the pool of light under a candle nor the table under a word is anything
  if (mode === 'marble') { fills = quarried(scene, calm(scene, ledged(scene, fills).filter((f) => { const o = scene.objects[f.object ?? -1]; if (!o || !f.paths.length) return true; if (f.mat === ground && (!LAND.has(o.kind) || o.kind === 'snowman')) return false; return o.kind !== 'line' || boxOf(f.paths[0]!).y < Math.max(...scene.strokes.map((s) => s.box.y + s.box.h)) }))); over = quarried(scene, over.filter((f) => f.mat !== shadow)) }
  if (mode === 'chalk') fills = starred(scene, sheet(scene, fills), marks)
  // the ground comes up to whoever stands above it, on paper and in stone as in the fresco; a line somebody drew for it goes along
  let lift: ((x: number) => number) | null = null
  if (mode !== 'fresco') {
    const at = fills.findIndex((f) => (f.object ?? -1) < 0 && f.paths.length === 1 && wide(f)), land = at < 0 ? undefined : fills[at]!.paths[0]!
    if (land) { const now = rising(scene, land, fills); lift = now.moved; fills = fills.map((f, k) => (k === at ? { ...f, paths: [now.path] } : f)) }
  }
  const spills: number[] = []
  if (mode === 'fresco') {
    // the builders lay the light of a door on the ground as a patch with four corners; painted, it is a glow in the grass
    if (scene.night > 0.4) fills = fills.filter((f) => {
      const p = f.paths[0]
      if (f.mat !== ground || !p || p.length !== 8 || !BUILT.has(scene.objects[f.object ?? -1]?.kind ?? '')) return true
      if (spills.length < 16) spills.push((p[0]! + p[2]!) / 2, Math.abs(p[2]! - p[0]!) / 2, Math.min(p[1]!, p[3]!), Math.max(p[5]!, p[7]!) - Math.min(p[1]!, p[3]!))
      return false
    })
    const room = scene.mood === 'abstract', throne = walls(scene)[0] > 0, drawn = scene.objects.length > 0 && scene.objects.every((o) => o.kind === 'line')
    fills = fills.filter((f) => (f.object ?? -1) >= 0 || !f.paths.length || !((room || throne) && f.mat === backdrop) && !(throne && !(f.mat === wood && f.paths.length === 1 && boxOf(f.paths[0]!).w > 900)) && !(drawn && f.mat === shadow))
    if (!room) fills = fills.filter((f) => { const kind = scene.objects[f.object ?? -1]?.kind ?? ''; return f.mat !== shadow || !(THROWS.has(kind) || kind === 'butterfly' || kind === 'balloon') })
    // the road under a bicycle would saw off the slopes that it crosses, and the drift at a snowman's foot turns green on the meadow
    fills = fills.filter((f) => (f.mat !== ground && f.mat !== field) || !BEDDED.has(scene.objects[f.object ?? -1]?.kind ?? '') || (f.paths.length === 1 && boxOf(f.paths[0]!).w > 900 && scene.objects[f.object!]!.kind === 'snowman'))
    if (!room && !throne) { const c = country(scene, look, fills, over, site, rock); fills = c.fills; over = c.over; ({ crest, edge } = c); airy.push(...c.lines) }
    { const set = casements(scene, fills, base.lines); fills = set.fills; if (set.lines.length !== base.lines.length || set.lines.some((l, k) => l !== base.lines[k])) base = { ...base, lines: set.lines } }
    fills = fills.map((f) => planked(scene, look, f))
  }
  // a road is bare earth, or bare paper; in stone it is cut down to the rough ground
  const ways: Line[] = []
  if (mode !== 'marble') scene.objects.forEach((o, i) => {
    const road = o.kind === 'path' && scene.mood === 'landscape' ? roadOf(fills, i) : null
    if (!road) return
    const theirs = o.strokes.map((k) => scene.strokes[k]!).find((s) => !s.neutral), earth = mix(theirs ? mix(SAND, look.tint(theirs.color), 0.35) : SAND, look.role('ground', scene.night), 0.55 * scene.night)
    const now: Shaped = mode === 'chalk' ? { ...road, object: undefined, mat: backdrop, color: fills[0]?.color ?? road.color, color2: undefined } : { ...road, object: undefined, mat: stone, color: earth, color2: undefined }
    fills = fills.flatMap((f) => (f === road ? [now] : f.object === i ? [] : [f]))
    ways.push(...worn(road.paths[0]!, scene.strokes[o.strokes[0] ?? 0]?.mark ?? 1, mode === 'chalk' ? road.color : mix(hex('#4f4a26'), hex('#1d2230'), scene.night * 0.6), earth, mode === 'chalk'))
  })
  fills = fills.map((f, k) => {
    if (f.as || f.mat !== wall || f.paths.length !== 1 || !BUILT.has(scene.objects[f.object ?? -1]?.kind ?? '')) return f
    const p = f.paths[0]!, b = box(p), roofs = fills.slice(k + 1).filter((r) => r.object === f.object && r.mat === wood && r.paths.length === 1 && boxOf(r.paths[0]!).w > b.w * 0.6), q = Float32Array.from(p)
    if (roofs.length) for (let i = 0; i < p.length; i += 2) if (p[i + 1]! < b.y + b.h * 0.25) { const x = Math.max(b.x + 3, Math.min(b.x + b.w - 3, p[i]!)); for (let up = 2; up < 26; up += 3) if (roofs.some((r) => hides(laidOf(r.paths[0]!), x, p[i + 1]! - up))) { q[i + 1] = p[i + 1]! - up - 2; break } }
    return { ...f, paths: [q] }
  })
  fills = fills.map((f) => (f.as || own.has(f.object ?? -1) || (f.object ?? -1) < 0 || FLAT.has(f.mat) || f.paths.length > 24 ? f : { ...f, paths: f.paths.map(supple) }))
  if (mode !== 'chalk') { const tidy = (f: Shaped): Shaped => { const o = f.object === undefined || own.has(f.object) ? null : scene.objects[f.object]; return o && FURRY.has(o.kind) && f.mat === object ? { ...f, paths: f.paths.map(shorn) } : f }; fills = fills.map(tidy); over = over.map(tidy); scene.objects.forEach((o, i) => { if (mode === 'marble' && FURRY.has(o.kind) && !own.has(i)) tufts(o, marks) }) }
  const pelt = mode === 'chalk' && scene.objects.some((o, i) => FURRY.has(o.kind) && !own.has(i)) ? coat(scene, fills, (k) => FURRY.has(k), shorn, scene.seed) : null
  if (pelt) { fills = pelt.fills; marks.push(...pelt.cuts) }
  // crowns get leaves of their own, the largest trees first
  const groves: { c: Clay; last: Shaped }[] = [], crowns = fills.filter((f, k) => { const i = f.object ?? -1, kind = scene.objects[i]?.kind ?? '', least = f.paths.length === 1 ? Math.min(boxOf(f.paths[0]!).w, boxOf(f.paths[0]!).h) : 0; return !f.as && f.mat === foliage && (kind === 'tree' ? least > 58 && !fills.slice(0, k).some((g) => g.object === i && g.mat === foliage) : BUILT.has(kind) && least > 40) }).map((f) => ({ f, b: boxOf(f.paths[0]!) })).sort((a, b) => b.b.w * b.b.h - a.b.w * a.b.h)
  let left = FOLIAGE
  for (const { f, b } of crowns) {
    if (left < 24) break
    const i = f.object!, from = fills.indexOf(f), rest: Shaped[] = []
    let to = from + 1
    while (LEAFY.has(scene.objects[i]!.kind) && to < fills.length && fills[to]!.object === i && (fills[to]!.mat === foliage || fills[to]!.mat === wood)) rest.push(fills[to++]!)
    const c = new Clay(scene, look, mode, i, Math.min(3.2, Math.max(1.5, Math.hypot(b.w, b.h) * 0.010)))
    left -= boughs(c, scene, f, rest, scene.strokes[scene.objects[i]!.strokes[0] ?? 0]?.mark ?? 0, Math.min(left, 74))
    fills.splice(from, to - from, ...c.fills)
    groves.push({ c, last: c.fills[c.fills.length - 1]! })
  }
  const rimmed = mode === 'fresco' && walls(scene)[1] > 0, distant = (i: number | undefined, mat?: number) => rimmed && ((i ?? -1) < 0 || (FAR.has(scene.objects[i!]?.kind ?? '') && !wordOf(scene, scene.objects[i!])) || mat === cloud)
  const now = new Map<Fill, Shaped>()
  if (rimmed) {
    const trim = (f: Shaped): Shaped[] => { if ((!distant(f.object, f.mat) && !(f.paths.length > 20 && box(Float32Array.from(f.paths.flatMap((p) => [p[0]!, p[1]!]))).w > 700)) || !f.paths.length || ((f.object ?? -1) < 0 && FLAT.has(f.mat))) return [f]; const paths = f.paths.map(framed).filter((p) => p.length > 5); if (!paths.length) return []; if (paths.every((p, k) => p === f.paths[k])) return [f]; const cut = { ...f, paths }; now.set(f, cut); return [cut] }
    // what comes in is shared with other pictures: a clipped shape is a new one, and whatever rides on the old one moves over
    fills = fills.flatMap(trim).map((f) => (f.as?.on && now.has(f.as.on) ? { ...f, as: { ...f.as, on: now.get(f.as.on) } } : f))
    over = over.flatMap(trim)
  }
  // a study sheet has no room round the sitter, only paper
  const bare = mode === 'chalk' && (scene.mood === 'portrait' || scene.mood === 'still' || scene.mood === 'empty' || scene.mood === 'abstract'), keep = (f: Fill) => !bare || (f.object ?? -1) >= 0 || (f.mat === backdrop && f.paths.length === 0)

  const bodies: Bod[] = [], host = new Map<Fill, Bod>(), kin = new Map<string, Bod>(), parts = new Map<number, number>(), ranks = new Map<number, number>(), rise: number[] = [], stand: number[] = [], boxes: number[] = [], fur: number[] = [], shelf = mode === 'marble' && fills.some((f) => (f.object ?? -1) < 0 && wide(f))
  let layer = 0, under = 0.8
  // in stone, walls and roofs keep their differences in light, but around the white of the block
  const even = new Map<number, number>()
  if (mode === 'marble') { const sum = new Map<number, [number, number]>(); for (const f of fills) { const o = f.object === undefined ? null : scene.objects[f.object]; if (!o || !BUILT.has(o.kind) || own.has(f.object!) || !f.paths[0] || chroma(f.color) > 0.16) continue; const b = boxOf(f.paths[0]), a = b.w * b.h, t = sum.get(f.object!) ?? [0, 0]; sum.set(f.object!, [t[0] + a * lightness(f.color), t[1] + a]) } for (const [i, [l, a]] of sum) even.set(i, l / a) }
  /** the table or floor under a lone thing is level ground, not a body of its own */
  let step = 1e4
  const floor = (f: Shaped) => { if (mode === 'marble' || f.as || f.mat !== wood || f.paths.length !== 1) return false; const b = boxOf(f.paths[0]!); if (b.w <= 980) return false; step = Math.min(step, b.y); return true }
  const work = (f0: Shaped): Fill => {
    const mean = even.get(f0.object ?? -1), f: Shaped = mean === undefined || chroma(f0.color) > 0.16 ? f0 : { ...f0, color: fromLab([Math.max(0.5, Math.min(0.95, 0.83 + (lightness(f0.color) - mean) * 0.9)), 0, 0]), color2: undefined }
    const index = f.object ?? -1, o = index < 0 ? null : scene.objects[index]!, touch = pack.touch(f.detail ?? 0.3, f.glow), { as } = f
    if (as?.on) { const h = host.get(as.on); if (h) return { ...f, bulge: pack.ride(h.swell, as.out ?? 0, as.soft), detail: h.volume + 0.5, glow: touch, ...h.hatch } }
    const level = floor(f), flat = !o || level || (!as && (FLAT.has(f.mat) || (f.mat === light && mode !== 'marble')))
    if (flat) {
      // land and water step toward us; what is merely lighter or darker on them (a crest, a furrow) stands out or in
      const b = f.paths[0] ? box(f.paths[0]) : null, l = lightness(f.color)
      if (!b || (b.w > 900 && b.h > 60 && f.paths.length === 1)) { under = l; if (b && f.mat !== backdrop && f.mat !== sky) layer++; return { ...f, bulge: shelf && !o && wide(f) ? LEDGE : 0, detail: -Math.min(7, layer), glow: touch } }
      if (f.mat === backdrop || f.mat === sky) return { ...f, bulge: 0, detail: -Math.min(7, layer), glow: touch }
      return { ...f, bulge: pack.ride(0, Math.max(-1, Math.min(1, (l - under) * 5))), detail: -Math.min(7, layer) + 0.5, glow: touch }
    }
    // objects are numbered from the back to the front, so that the front one can stand higher
    if (!ranks.has(index)) { ranks.set(index, ranks.size); rise.push((RISE[o.kind] ?? 0.95) * (0.62 + 0.38 * Math.min(1, Math.hypot(o.box.w, o.box.h) / 260))); stand.push(shelf && !ALOFT.has(o.kind) ? 1 : 0); boxes.push(...(o.kind === 'eye' && own.has(index) ? [0, 100, 1000, 800] : [o.box.x, o.box.y, LIVING.has(o.kind) ? o.box.w : 0, o.box.h])); fur.push(FURRY.has(o.kind) || o.kind === 'bird' ? 1 : 0) }
    const whole = () => (f.paths.length === 1 ? f.paths[0]! : Float32Array.from(f.paths.flatMap((p) => [...p]))), b = boxAll(f.paths), least = Math.min(b.w, b.h), size = b.w * b.h
    const twin = as || f.part === undefined ? undefined : kin.get(`${index}/${f.part}`)
    if (twin) {
      // builders lay several planes of light and shade over one body: they are its surface, not bodies of their own; only the pads of a muzzle are modelled
      if (f.bulge && size < twin.area * 0.2 && MUZZLED.has(o.kind)) marks.push({ pts: Float32Array.of(b.x, b.y + b.h / 2, b.x + b.w / 2, b.y + b.h / 2, b.x + b.w, b.y + b.h / 2), width: b.h, h: least * 0.2, tool: 'dome' })
      return { ...f, bulge: pack.ride(twin.swell, 0, true), detail: twin.volume + 0.5, glow: touch, ...twin.hatch, ...(mode === 'marble' ? { color: twin.fill.color, color2: undefined } : {}) }
    }
    if ((!f.bulge || (f.bulge <= 0.2 && TURNED.has(o.kind) && f.mat === object)) && !as) {
      const all = whole()
      // something flat drawn on a body belongs to that body: an eye must not dig a moat round itself
      for (let i = bodies.length - 1; i >= 0; i--) {
        const c = bodies[i]!
        if (c.fill.object !== f.object || (c.fill.mat === wall && f.mat !== wall && least > 90)) continue
        let inside = 0, n = 0
        for (let k = 0; k < all.length; k += Math.max(2, 2 * Math.floor(all.length / 24))) { n++; if (c.paths.some((p) => hides(laidOf(p), all[k]!, all[k + 1]!))) inside++ }
        if (inside > n * 0.6) {
          // openings are cut in, fittings stand out, a blush on a cheek does neither
          const d = lightness(f.color) - lightness(c.fill.color), same = f.mat === c.fill.mat, soft = same && Math.abs(d) < 0.13, out = same && (soft || f.mat === skin) ? 0 : d < -0.1 ? Math.max(-1, d * 2.6) : 0.3
          // in stone a painted highlight is no part of the thing
          if (mode === 'marble' && same && d > -0.16) return { ...f, color: c.fill.color, color2: undefined, bulge: pack.ride(c.swell, 0, true), detail: c.volume + 0.5, glow: touch }
          return { ...f, bulge: pack.ride(c.swell, out, soft), detail: c.volume + 0.5, glow: touch, ...c.hatch }
        }
      }
    }
    if (as?.head) { const body: Bod = { fill: f, volume: pack.head(ranks.get(index)!), swell: pack.swell(0.9, 0, Grain.plain), paths: f.paths, area: size }; host.set(f, body); return { ...f, bulge: body.swell, detail: body.volume, glow: touch } }
    const k = parts.get(index) ?? 0
    parts.set(index, k + 1)
    const petal = !as && o.kind === 'flower' && f.mat === object && f.paths.length === 1 && (f.bulge ?? 0) > 0.4 && size > 320
    if (petal) {
      const [hx, hy] = o.parts.head ?? [b.x, b.y], cx = b.x + b.w / 2, cy = b.y + b.h / 2, dx = cx - hx!, dy = cy - hy!, l = Math.hypot(dx, dy)
      const p = f.paths[0]!, ring = new Float32Array(p.length + 2)
      ring.set(p); ring[p.length] = p[0]!; ring[p.length + 1] = p[1]!
      marks.push({ pts: ring, width: Math.max(5, least * 0.30), h: least * 0.075, tool: 'rim' })
      if (l > least * 0.25) marks.push({ pts: Float32Array.of(cx - (dx / l) * least * 0.55, cy - (dy / l) * least * 0.55, cx, cy, cx + (dx / l) * least * 0.42, cy + (dy / l) * least * 0.42), width: least * 0.30, h: -least * 0.055, tool: 'dome', alpha: 0.9 })
    }
    const built = !as && (BUILT.has(o.kind) || (o.kind === 'form' && scene.strokes[o.strokes[0] ?? -1]?.role === 'frame')) && f.mat !== foliage && f.mat !== cloth, hairy = f.mat === foliage && HAIRY.has(o.kind), leafy = f.mat === foliage && !hairy && LEAFY.has(o.kind), draped = f.mat === cloth && !built && o.kind !== 'boat'
    const fold = as?.fold ?? (hairy ? 8 : leafy ? 16 : draped ? Math.min(64, Math.max(16, least * 0.3)) : 0), grain = as?.grain ?? (hairy ? Grain.strands : leafy ? Grain.leaves : built ? Grain.flat : Grain.plain)
    const swell = pack.swell(petal ? 0.34 : f.bulge ? Math.max(f.bulge, 0.5) : SWELL[f.mat] ?? 0.5, fold, grain), volume = pack.volume(ranks.get(index)!, k), hatch = mode === 'chalk' && !hairy && !(as && draped) ? { flow: rails(whole(), least, Math.max(b.w, b.h)) } : undefined, body: Bod = { fill: f, volume, swell, paths: f.paths, area: size, hatch }
    bodies.push(body)
    host.set(f, body)
    if (f.part !== undefined && !as) kin.set(`${index}/${f.part}`, body)
    return { ...f, bulge: swell, detail: volume, glow: touch, ...hatch }
  }
  const outFills = fills.filter(keep).map(work), outOver = over.filter(keep).map(work), lines = base.lines.filter((l) => !own.has(l.object ?? -1) && (mode === 'marble' || l.role === 'ink' || ((l.object ?? -1) >= 0 && (l.role !== 'contour' || !PETALLED.has(scene.objects[l.object!]?.kind ?? '')))))
  // every box is taken once, and only what touches is looked at closely
  const laid = fills.flatMap((f, k) => ((f.object ?? -1) >= 0 && !FLAT.has(f.mat) ? f.paths.map((p) => ({ k, i: f.object!, m: f.mat, ...laidOf(p) })) : []))
  const thrown: number[] = []
  // snow in the air and firs in the distance come with the snowman, but he does not stand there
  const far_ = new Map<number, boolean>(), strewn = (k: number) => { let v = far_.get(k); if (v === undefined) { const f = fills[k]!, o = scene.objects[f.object!]!; far_.set(k, (v = o.kind === 'snowman' && f.paths.length > 6 && boxAll(f.paths).w > Math.max(420, o.box.w * 2))) } return v }
  if (mode === 'fresco') {
    // whoever stands above the land hangs in the air, and whoever runs out of the picture has his feet elsewhere
    const standing = [...ranks].flatMap(([i, rank]) => {
      const { kind } = scene.objects[i]!, b = THROWS.has(kind) && !wordOf(scene, scene.objects[i]) ? around(laid.filter((q) => q.i === i && q.m !== cloud && q.m !== light && !(q.m === wood && q.b.w > 900) && !strewn(q.k)).map((q) => q.b)) : null, foot = b ? b.y + b.h : 0, land = b && edge ? edge(b.x + b.w / 2) : step
      return b && b.h > 8 && foot > land + 1 && foot < 812 ? [{ b, foot, land, rank, broad: BUILT.has(kind) }] : []
    }).slice(0, MANY)
    // a sun in the sky stands behind them all, and at the very edge of the land there is no ground behind the heel. Everybody for himself: a flower drawn later turns nobody's shadow round
    const behind_ = scene.lights.some((l) => l.kind === 'sun' || l.kind === 'moon')
    for (const { b, foot, land, rank, broad } of standing) thrown.push(foot, land, b.h, rank % 15, b.x, b.x + b.w, Math.min(15, Math.max(3, 0.012 * b.h + 0.03 * b.w)), edge && (behind_ || (!broad && foot - land < b.h * 0.10)) ? (broad ? Math.min(0.2, 30 / b.h) : 0.2) : 0)
  }
  if (mode !== 'marble') {
    const last = new Map<number, number>(), kin_ = new Map<number, typeof laid>(), after = new Uint32Array(fills.length + 1)
    fills.forEach((f, k) => { if ((f.object ?? -1) >= 0) last.set(f.object!, k) })
    // they lie in the order they were laid in: `after[k]` is where those begin that came later than k
    for (const q of laid) { after[q.k]!++; const l = kin_.get(q.i); if (l) l.push(q); else kin_.set(q.i, [q]) }
    for (let k = 1; k <= fills.length; k++) after[k]! += after[k - 1]!
    const atop = (b: Box, i: number, k: number, front: Laid[]) => { for (let q = after[k]!; q < laid.length; q++) { const l = laid[q]!; if (l.i !== i && hits(l.b, b, 0)) front.push(l) } return front }
    lines.push(...airy)
    lines.push(...outlines(scene, fills, lines, own))
    if (pelt) lines.push(...lines.splice(0).map(pelt.soft), ...pelt.lines)
    const free = lines.splice(0).flatMap((l) => { const i = l.object ?? -1, at = last.get(i), kind = scene.objects[i]?.kind ?? ''
      if (l.role === 'ink' || (BRIGHT.has(kind) && mode !== 'fresco')) return [l]
      const b = box(l.pts)
      // what shines or lies far off is behind everything near
      if (BRIGHT.has(kind) || kind === 'water') { const front = laid.filter((q) => q.i !== i && (!FAR.has(scene.objects[q.i]?.kind ?? '') || (at !== undefined && q.k > at)) && hits(q.b, b, 0)); return front.length ? behind(l, front) : [l] }
      if (at === undefined) return [l]
      const walls_ = BUILT.has(scene.objects[i]?.kind ?? ''), parts = (walls_ && kin_.get(i)) || [], from = parts.reduce((m, q) => (q.m !== foliage && q.k > m && hits(q.b, b, 3) && along(l.pts, q.p) ? q.k : m), -1), front = atop(b, i, at, parts.filter((q) => (q.m === foliage || (from >= 0 && q.k > from)) && hits(q.b, b, 0)))
      return front.length ? behind(l, front) : [l]
    })
    lines.push(...free)
  }
  lines.push(...wisps, ...ways.flatMap((l) => { const b = box(l.pts); return behind(l, laid.filter((q) => hits(q.b, b, 0))) }))
  if (mode === 'chalk') { lines.push(...glory(scene)); const covers = fills.filter((f) => (f.object ?? -1) >= 0 && !FLAT.has(f.mat) && !floor(f)).flatMap((f) => f.paths.map(laidOf)); for (const o of scene.objects) if (BRIGHT.has(o.kind) || o.kind === 'water') for (const k of o.strokes) { const s = scene.strokes[k]!; if (s.tool !== 'eraser') lines.push({ pts: s.pts, from: s.raw, press: s.press, width: Math.min(8, Math.max(4.6, s.size * 0.9)), color: s.color, role: 'ink' }) }
    // a bank of sand is bare paper between the waves, with a firm edge where the water laps at it
    if (scene.mood === 'seascape') for (const f of fills) if (f.mat === backdrop && shoal({ ...f, mat: ground })) { const p = f.paths[0]!, n = p.length / 2, b = boxOf(p), round = Float32Array.from([...p, p[0]!, p[1]!]), low = Float32Array.from({ length: n + 1 }, (_, k) => 0.30 + 0.70 * ramp(b.y + b.h * 0.3, b.y + b.h * 0.9, round[k * 2 + 1]!)); lines.push(...behind({ pts: round, press: low, width: 4.6, color: f.color, role: 'contour' }, covers)) }
    // a meadow laid in with the broad brush is tone on the paper, not a line across it; the edge of the sea lies behind a boat (compose.ts), and the line that was drawn for it goes along
    const deep = scene.mood === 'seascape' ? fills.find((f) => f.mat === water && (f.object ?? -1) < 0 && f.paths.length === 1 && boxOf(f.paths[0]!).w > 900) : undefined, brim = deep ? boxOf(deep.paths[0]!).y : 1e4
    for (const s of scene.strokes) if ((s.role === 'horizon' || s.role === 'ground') && s.size < 30) { const up = s.role === 'horizon' && brim < s.box.y + s.box.h ? () => brim - s.box.y - s.box.h / 2 : lift, pts = up ? s.pts.map((v, k) => (k & 1 ? v + up(s.pts[k - 1]!) : v)) : s.pts, moved = pts.some((v, k) => Math.abs(v - s.pts[k]!) > 1.5); lines.push(...behind({ pts: moved ? pts : s.pts, from: moved ? undefined : s.raw, press: s.press, width: Math.min(11, Math.max(7, s.size * 1.4)), color: s.color, role: 'ink' }, covers)) } }
  for (const { c, last } of groves) { const at = fills.indexOf(last), all = c.extent(); lines.push(...c.lines(laid.filter((q) => q.k > at && hits(q.b, all, 1)))); marks.push(...c.cuts) }
  // whatever was laid later hides the lines under it
  for (const [i, c] of own) { const end = c.fills[c.fills.length - 1]!, at = fills.findLastIndex((f) => f === (now.get(end) ?? end) || (f.object === i && end.as?.on !== undefined && f.paths === end.paths)), all = c.extent(), later: Laid[] = at < 0 ? [] : laid.filter((q) => q.k > at && q.i !== i && hits(q.b, all, 1)); if (i === rock) for (const f of fills.slice(at + 1)) if ((f.object ?? -1) < 0 && f.mat === ground && f.paths.length === 1) later.push(laidOf(f.paths[0]!)); if (mode !== 'fresco' || scene.objects[i]?.kind !== 'cloud') lines.push(...c.lines(later)); marks.push(...c.cuts); busts.push(...c.busts.map((b) => ({ ...b, rank: ranks.get(i) ?? 0 }))); arms.push(...c.arms) }
  const seen = rimmed ? lines.flatMap((l) => (l.role !== 'ink' && distant(l.object) ? within(l) : [l])) : lines
  return { fills: outFills, over: outOver, lines: mode === 'marble' ? lines : seen.map((l) => dense(l)), cuts: marks, rise, busts, arms, stand, boxes, fur, floor: step, crest, thrown, spills, scene: from }
}

/** Pressure along a line: a closed outline swells where the form turns away from the light and all but leaves the paper where it is lit. */
export function swell(l: Line, key: [number, number, number]): Float32Array {
  const p = l.pts, n = p.length / 2, out = new Float32Array(n), closed = n > 5 && Math.hypot(p[0]! - p[2 * n - 2]!, p[1]! - p[2 * n - 1]!) < 14
  let area = 0
  for (let i = 0, j = n - 1; i < n; j = i++) area += p[2 * j]! * p[2 * i + 1]! - p[2 * i]! * p[2 * j + 1]!
  const way = area > 0 ? 1 : -1, k = Math.hypot(key[0], key[1]) || 1
  for (let i = 0; i < n; i++) {
    const a = closed ? (i + n - 2) % n : Math.max(0, i - 2), b = closed ? (i + 2) % n : Math.min(n - 1, i + 2), tx = p[2 * b]! - p[2 * a]!, ty = p[2 * b + 1]! - p[2 * a + 1]!, m = Math.hypot(tx, ty) || 1
    const away = closed ? (-(ty * key[0] - tx * key[1]) * way) / (m * k) : 0.35, s = Math.max(0, Math.min(1, (away + 0.45) / 1.25))
    out[i] = (l.press?.[i] ?? 1) * (0.34 + 0.66 * s * s * (3 - 2 * s))
  }
  return out
}

/** Where to draw the main thing once more, small: `x + scale * p`; `fade` is the direction in which it is left unfinished. */
export interface Study { object: number; rank: number; box: Box; x: number; y: number; scale: number; alpha: number; fade: [number, number]; /** seen from the other side */ flip: boolean }

/** The thing the picture is about: people, then animals, then the largest that stands for itself. */
export function subject(scene: Scene): number {
  let main = -1, most = 0
  scene.objects.forEach((o, i) => { const a = o.box.w * o.box.h * (o.kind === 'figure' || o.kind === 'face' ? 60 : FURRY.has(o.kind) ? 6 : 1); if (a > most && !SCENERY.has(o.kind)) { most = a; main = i } })
  return main
}
/** What is drawn once more beside it: x, y, w, h as shares of the body, then how many times as large. */
const DETAILS: Partial<Record<string, readonly (readonly [number, number, number, number, number])[]>> = {
  figure: [[-0.10, 0.70, 1.20, 0.38, 1.35], [0.10, -0.10, 0.80, 0.44, 1.10]],
  face: [[-0.10, 0.16, 1.16, 0.58, 0.62], [-0.16, 0.40, 1.02, 0.56, 0.50]],
  flower: [[-0.15, -0.15, 1.30, 0.84, 0.52]], tree: [[-0.12, -0.12, 1.24, 0.84, 0.38]], car: [[-0.16, 0.34, 0.74, 0.86, 0.66]], castle: [[-0.16, -0.20, 0.80, 0.76, 0.50]], boat: [[-0.15, 0.40, 1.30, 0.75, 0.60]],
}
/** What each object takes up on the sheet: everything the painting gives it, not only what was drawn. */
function footprints(comp: Composition): Map<number, Box> {
  const boxes = new Map<number, Box>()
  for (const f of comp.fills.concat(comp.over)) { const o = f.object ?? -1; if (o < 0 || !f.paths.length || FLAT.has(f.mat)) continue; for (const p of f.paths) { const b = box(p), c = boxes.get(o); if (b.w > 980) continue; boxes.set(o, c ? join(c, b) : b) } }
  return boxes
}
/** A free place for a line of writing, `w` by `h`: over the thing it speaks of if there is one, else in a corner. */
export function margin(scene: Scene, comp: Composition, more: Study[], w: number, h: number): { x: number; y: number } | null {
  const main = scene.objects[subject(scene)]
  if (!main) return null
  const taken = [...footprints(comp).values(), ...scene.objects.map((o) => o.box), ...scene.lights.map((l) => ({ x: l.x - l.r * 2, y: l.y - l.r * 2, w: l.r * 4, h: l.r * 4 })), ...more.map((s): Box => ({ x: s.x + s.box.x * s.scale, y: s.y + s.box.y * s.scale, w: s.box.w * s.scale, h: s.box.h * s.scale }))], b = main.box, cx = b.x + b.w / 2 - w / 2, right = 1000 - 46 - w, low = 800 - 44 - h
  for (const [x, y] of [[cx + b.w * 0.10, b.y - h - 34], [b.x + b.w + 40, b.y + h * 0.4], [b.x - w - 40, b.y + h * 0.4], [right, low], [46, low], [46, 44], [right, 44]] as const) {
    const at: Box = { x, y, w, h }
    if (x >= 40 && x <= right + 6 && y >= 38 && y <= low + 6 && !taken.some((t) => hits(t, at, 10))) return at
  }
  return null
}

/** The head of a beast: its highest piece, which is an ear or the crown, the skull that this grows from, and some neck. */
function headOf(comp: Composition, main: number, body: Box): Box | null {
  const bits = comp.fills.concat(comp.over).filter((f) => f.object === main && (f.detail ?? 0) >= 1 && f.paths.length && !FLAT.has(f.mat)).map((f) => f.paths.map(box).reduce(join)), size = (b: Box) => b.w * b.h
  if (!bits.length) return null
  const ear = bits.reduce((a, b) => (b.y < a.y ? b : a)), skull = bits.filter((b) => b !== ear && hits(b, ear, 0) && size(b) > size(ear) * 1.4 && size(b) < size(body) * 0.4).sort((a, b) => size(b) - size(a))[0] ?? ear
  const all = bits.filter((b) => { const x = b.x + b.w / 2, y = b.y + b.h / 2; return size(b) <= size(skull) * 1.05 && x > skull.x - skull.w * 0.1 && x < skull.x + skull.w * 1.1 && y > ear.y && y < skull.y + skull.h }).reduce(join, join(ear, skull))
  return { x: all.x - all.w * 0.14, y: all.y - all.h * 0.12, w: all.w * 1.28, h: all.h * 1.30 }
}

export function studies(scene: Scene, comp: Composition): Study[] {
  const im = scene.imagination
  // out of doors only when somebody or something is there alone
  const open = scene.mood === 'landscape', alone = scene.objects.filter((o) => !ALOFT.has(o.kind) && o.kind !== 'line').length === 1
  // in the open at night the sheet is dark up there
  if (im < 0.35 || (open && (!alone || scene.night > 0.5)) || scene.mood === 'seascape' || scene.mood === 'empty') return []
  const main = subject(scene)
  // a ball or a box he has understood once it stands there
  if (main < 0 || scene.objects[main]!.kind === 'form') return []
  const boxes = footprints(comp), rank = comp.fills.concat(comp.over).find((f) => f.object === main && (f.detail ?? 0) >= 1)
  const b = boxes.get(main) ?? scene.objects[main]!.box, src: Box = scene.objects[main]!.kind === 'face' ? scene.objects[main]!.box : b
  const taken = [...boxes.values(), ...scene.objects.map((o) => o.box)], out: Study[] = [], whole: Box = { x: src.x - 26, y: src.y - 46, w: src.w + 52, h: src.h + 74 }
  // of an animal the head once more, whole and large; one that is nothing but a head is large enough already
  const { kind, box: drawn } = scene.objects[main]!, beast = FURRY.has(kind) || kind === 'bird', crown = beast && !(FURRY.has(kind) && b.h > drawn.h * 1.2) ? headOf(comp, main, src) : null
  const plans: { grown: Box; sizes: number[]; rim: [number, number] }[] = beast ? (crown ? [{ grown: crown, sizes: [1.7, 1.45, 1.2, 1.0], rim: [0.38, 0.52] }] : [])
    : (kind === 'figure' && comp.fills.some((f) => f.object === main && f.mat === Material.cloth && f.paths.some((p) => box(p).y + box(p).h > src.y + src.h * 0.90)) ? DETAILS.figure!.slice(1) : DETAILS[kind])?.map(([x, y, w, h, s]) => ({ grown: { x: src.x + x * src.w, y: src.y + y * src.h, w: w * src.w, h: h * src.h }, sizes: [s, s * 0.84, s * 0.70, s * 0.55], rim: [0.27, 0.46] })) ?? [{ grown: whole, sizes: [0.46, 0.38, 0.30], rim: [0.50, 0.70] }]
  for (const { grown, sizes, rim } of plans) for (const size of sizes) {
    const n = out.length
    for (const [ax, ay] of [[0.09, 0.90], [0.92, 0.10], [0.92, 0.90], [0.08, 0.10], [0.92, 0.5], [0.08, 0.5]] as const) {
      const w = grown.w * size, h = grown.h * size
      if (out.length > (open ? 0 : 1) || out.length > n || out.some((s) => s.box === grown) || w > 360 || h > 340 || w < 46) continue
      const x = 34 + (1000 - 68 - w) * ((ax - 0.08) / 0.84), y = 34 + (800 - 68 - h) * ((ay - 0.1) / 0.8), at: Box = { x, y, w, h }
      if (taken.some((t) => hits(t, at, 8)) || (open && y + h > scene.horizon - 12)) continue
      taken.push(at)
      out.push({ object: main, rank: rank ? Math.floor((Math.floor(rank.detail!) - 1) / 64) : -9, box: grown, x: x - grown.x * size, y: y - grown.y * size, scale: size, alpha: (0.86 - 0.16 * out.length) * Math.min(1, (im - 0.35) / 0.25), fade: rim, flip: false })
    }
  }
  return out
}
/** nobody makes a study of these */
const SCENERY = new Set<string>(['water', 'line', 'sun', 'moon', 'cloud'])
/** the box round several */
const around = (l: readonly Box[]): Box | null => (l.length ? l.reduce(join) : null)
const join = (a: Box, b: Box): Box => { const x = Math.min(a.x, b.x), y = Math.min(a.y, b.y); return { x, y, w: Math.max(a.x + a.w, b.x + b.w) - x, h: Math.max(a.y + a.h, b.y + b.h) - y } }
const hits = (a: Box, b: Box, m: number) => a.x < b.x + b.w + m && b.x < a.x + a.w + m && a.y < b.y + b.h + m && b.y < a.y + a.h + m

/** how thick the rib is that any other loose line becomes */
const girth = (l: Pick<Line, 'width'>) => Math.max(17, l.width * 2.3)
/**
 * A stroke in stone is a lock out of the beard of Moses, or a fold: it leaves the rough ground as a point, swells, and runs out into a point again,
 * polished, in the colour of the crayon if there was one. It stands in a trench of its own, cut deepest on the side away from the light. How broad
 * it is at a place depends on nothing but the way to its ends, so what is there stays there while the line grows.
 */
function ribOf(l: Pick<Line, 'pts' | 'from' | 'press'>, w: number, c: RGB, key: Scene['key'], mark = 0, free = true): Cut[] {
  const color = chroma(c) > 0.045 ? c : PURE, p = l.pts, n = p.length / 2, run = new Float32Array(n), m = l.press ? l.press.reduce((a, b) => a + b, 0) / l.press.length || 1 : 1
  for (let i = 1; i < n; i++) run[i] = run[i - 1]! + Math.hypot(p[i * 2]! - p[i * 2 - 2]!, p[i * 2 + 1]! - p[i * 2 - 1]!)
  const len = run[n - 1] ?? 0, wide = w * (1.25 + 0.75 * ramp(60, 420, len)), point = Math.min(len * 0.45, wide * 2.4), closed = len > 60 && Math.hypot(p[0]! - p[n * 2 - 2]!, p[1]! - p[n * 2 - 1]!) < 16
  if (len < 14) return [{ pts: p, from: l.from, width: w * 4.2, h: -11, tool: 'groove', alpha: 0.95, color }, { pts: p, from: l.from, width: w * 1.7, h: w * 0.80, tool: 'cord', color }]
  const press = Float32Array.from({ length: n }, (_, i) => { const t = closed ? 1 : Math.min(1, Math.min(run[i]!, len - run[i]!) / point); return (0.14 + 0.86 * Math.sin(t * 1.5708) ** 0.75) * (0.90 + 0.10 * Math.sin(run[i]! / 46 + mark)) * (0.78 + 0.22 * ((l.press?.[i] ?? m) / m)) })
  const k = Math.hypot(key[0], key[1]) || 1, dx = (-key[0] / k) * wide * 0.30, dy = (-key[1] / k) * wide * 0.30, lee = (q: Path) => q.map((v, i) => v + (i & 1 ? dy : dx)), base = { pts: p, from: l.from, press, color }
  const lock: Cut = { ...base, width: wide, h: 1.25, tool: 'lock', seed: (mark * 0.377) % 1 }
  return free ? [{ ...base, width: wide * 2.2, h: -4.5, tool: 'groove', alpha: 0.85 }, { ...base, pts: lee(p), from: l.from && lee(l.from), width: wide * 1.25, h: -7.5, tool: 'groove', alpha: 0.8 }, lock] : [lock]
}
/** A stroke of writing in stone: of one weight with its word, and with blunt ends, so that the strokes of a letter join. Small writing would be lost as a rib, white on white: it is a thin line of dark porphyry, or of the crayon's own stone. */
function letterOf(s: CleanStroke, weight: number, c: RGB, key: Scene['key'], onBody: boolean): Cut[] {
  const own = chroma(c) > 0.045, color = own ? c : PURE, w = weight * 1.3
  if (weight < 9) {
    const thick = Math.max(4.4, weight), { p, w: broad } = penOf(s, thick, 0.6), line = isDot(s, weight) ? { pts: Float32Array.of(s.pts[0]! - 0.4, s.pts[1]!, s.pts[0]! + 0.4, s.pts[1]!), width: thick * 1.4 } : { pts: p, press: broad.map((v) => v / thick), width: thick }
    return [{ ...line, width: line.width * 1.7, h: -3, tool: 'groove', alpha: 0.8 }, { ...line, h: 7, tool: 'cord', color: own ? c : INK }]
  }
  if (isDot(s, weight)) { const pts = Float32Array.of(s.pts[0]! - 0.4, s.pts[1]!, s.pts[0]! + 0.4, s.pts[1]!); return [{ pts, width: w * 2.4, h: -Math.min(7, w * 0.4), tool: 'groove', alpha: 0.9 }, { pts, width: w * 1.35, h: w * 0.62, tool: 'cord', color }] }
  const { p, w: broad } = penOf(s, w, 0.72), press = broad.map((v) => v / w), k = Math.hypot(key[0], key[1]) || 1, dx = (-key[0] / k) * w * 0.32, dy = (-key[1] / k) * w * 0.32, deep = Math.min(1, w / 18)
  const rib: Cut = w < 13 ? { pts: p, press, width: w, h: w * 0.62, tool: 'cord', color } : { pts: p, press, width: w, h: 1.2, tool: 'lock', color, seed: (s.mark * 0.377) % 1 }
  return onBody ? [rib] : [{ pts: p, press, width: w * 2.1, h: -4.5 * deep, tool: 'groove', alpha: 0.85 }, { pts: p.map((v, i) => v + (i & 1 ? dy : dx)), press, width: w * 1.3, h: -7.5 * deep, tool: 'groove', alpha: 0.8 }, rib]
}
/** how thick the rib of a stroke nobody can name is, and how broad the groove where it runs over a body */
const cord = (s: CleanStroke) => Math.min(30, Math.max(17, s.size * 1.9)), furrow = (s: CleanStroke) => Math.max(4, Math.min(9, s.size * 0.7))
/** a line drawn to a house or beside people that stood there already is no beard of Moses: it stands finer. One that was there first stays as it was */
const fine = (scene: Scene, s: CleanStroke) => (scene.mood === 'landscape' && scene.objects.some((o) => o.kind !== 'line' && o.strokes.some((k) => scene.strokes[k]!.mark < s.mark)) ? 0.5 : 1)
const crayon = (s: CleanStroke, look: Look) => (s.neutral ? WHITE : look.tint(s.color))
/** bodies large enough to be drawn upon */
const solids = new WeakMap<Fill[], Laid[]>()
function solidsOf(scene: Scene, comp: Composition): Laid[] {
  let s = solids.get(comp.fills)
  if (!s) solids.set(comp.fills, (s = comp.fills.filter((f) => (f.object ?? -1) >= 0 && !FLAT.has(f.mat) && scene.objects[f.object!]?.kind !== 'line' && f.paths.length === 1).map((f) => laidOf(f.paths[0]!)).filter(({ b }) => b.w * b.h > 5000)))
  return s
}
const upon = (all: Laid[], x: number, y: number) => all.some((l) => hides(l, x, y))

/** The lines that are still being drawn: cut into whatever stands there already, raised from the bare ground. */
function incised(late: readonly CleanStroke[], scene: Scene, comp: Composition, look: Look): Cut[] {
  const out: Cut[] = [], ribs: Cut[] = [], all = late.length ? solidsOf(scene, comp) : []
  for (const s of late) {
    const n = s.pts.length / 2, on = Array.from({ length: n }, (_, i) => upon(all, s.pts[i * 2]!, s.pts[i * 2 + 1]!)), part = (p: Float32Array, a: number, b: number, k: number) => p.slice(a * k, b * k)
    for (let a = 0; a < n; ) {
      let b = a + 1
      while (b < n && on[b] === on[a]) b++
      // the two overlap by a point, so that no gap shows between them
      const to = Math.min(n, b + 1), l = { pts: part(s.pts, a, to, 2), from: part(s.raw, a, to, 2), press: part(s.press, a, to, 1) }
      if (on[a]) out.push({ ...l, width: furrow(s), h: -3, tool: 'groove', taper: 0.6 })
      else { const cut = ribOf(l, cord(s) * fine(scene, s), crayon(s, look), scene.key, s.mark); ribs.push(cut.pop()!); out.push(...cut) }
      a = b
    }
  }
  return [...out, ...ribs]
}

/** What is cut into the block after the masses stand: incised contours, and ribs for lines nobody can name. */
export function cuts(scene: Scene, comp: Composition, look: Look): Cut[] {
  const out: Cut[] = [], ribs: Cut[] = [], letters: Cut[] = [], rib = (l: Pick<Line, 'pts' | 'from' | 'press'>, w: number, c: RGB, mark = 0, free = true) => { const cut = ribOf(l, w, c, scene.key, mark, free); ribs.push(cut.pop()!); out.push(...cut) }
  for (const l of comp.lines) {
    const o = l.object === undefined || l.object < 0 ? null : scene.objects[l.object]
    if (o?.kind === 'line') continue
    if (!o) { if (l.role === 'ink') rib(l, girth(l), l.color) }
    else if (l.role === 'ink') out.push({ pts: l.pts, from: l.from, press: l.press, width: Math.max(2.6, l.width * 0.7), h: -1.5, tool: 'groove', taper: 0.7 })
    else out.push({ pts: l.pts, from: l.from, press: l.press, width: Math.max(2.4, l.width * 0.8), h: l.role === 'contour' ? -1.4 : -1.8, tool: 'groove', alpha: l.alpha ?? 1, taper: 0.5 })
  }
  const solid = solidsOf(scene, comp), rides = (p: Path) => { let hit = 0, n = 0; for (let i = 0; i < p.length; i += Math.max(2, 2 * Math.floor(p.length / 24))) { n++; if (upon(solid, p[i]!, p[i + 1]!)) hit++ } return hit > n * 0.6 }
  scene.objects.forEach((o) => { const word = wordOf(scene, o); if (!word) return; const { weight } = word; for (const k of o.strokes) { const s = scene.strokes[k]!; if (s.tool !== 'eraser') { const cut = letterOf(s, weight, crayon(s, look), scene.key, rides(s.pts)); letters.push(cut.pop()!); out.push(...cut) } } })
  scene.objects.forEach((o, i) => { if (o.kind !== 'line' || o.parts.string || o.parts.limb || wordOf(scene, o)) return; const own = comp.fills.filter((f) => f.object === i), stem = own.some((f) => f.mat === foliage), hung = own.some((f) => f.mat === field || f.mat === cloth), k0 = stem ? 0.38 : Math.min(own.length ? 1 : 1.2, ...o.strokes.map((k) => { const v = fine(scene, scene.strokes[k]!); return v < 1 ? v : 2 })); for (const k of o.strokes) { const s = scene.strokes[k]!; if (s.tool !== 'eraser' && rides(s.pts)) { const deep = rests(scene, o); out.push(deep && s.box.w + s.box.h < 14 ? { pts: s.pts, width: Math.max(8, s.size * 1.2), h: -9, tool: 'cord' } : { pts: s.pts, from: s.raw, press: s.press, width: furrow(s) * (deep ? 1.15 : 1), h: deep ? -5 : -2.6, tool: 'groove', taper: 0.6 }) } else if (s.tool !== 'eraser') rib({ pts: s.pts, from: s.raw, press: s.press }, cord(s) * k0, crayon(s, look), s.mark, !stem && !hung) } })
  // land that nobody has built on yet: the line itself stays as its rim, and below it the rock lies in ledges, broader toward us
  if (scene.horizonDrawn && scene.objects.every((o) => o.kind === 'line')) {
    for (const s of scene.strokes) if (s.role === 'horizon' && s.size < 30) rib({ pts: s.pts, from: s.raw, press: s.press }, cord(s) * 0.9, crayon(s, look), s.mark, false)
    const top = scene.horizon, deep = 800 - top, rnd = rng(scene.seed * 13 + 7)
    if (deep > 60 && scene.mood !== 'seascape') for (let k = 0; k < 9; k++) {
      const t = ((k + 0.7 + 0.5 * rnd()) / 9.4) ** 1.25, y = top + deep * t, len = 340 + 420 * rnd(), x = -120 + ((k * 0.618 + 0.3 * rnd()) % 1) * (1240 - len), tilt = (rnd() - 0.5) * 0.16, a = rnd() * 6.28, sway = deep * (0.03 + 0.05 * t), pts = new Float32Array(48)
      for (let i = 0; i < 24; i++) { const u = i / 23, px = x + len * u; pts[i * 2] = px; pts[i * 2 + 1] = y + (u - 0.5) * len * tilt + sway * (Math.sin(px / 150 + a) + 0.45 * Math.sin(px / 61 + a * 2.3)) }
      out.push({ pts, press: Float32Array.from({ length: 24 }, (_, i) => 0.25 + 0.75 * Math.sin((i / 23) * Math.PI)), width: deep * (0.13 + 0.25 * t), h: 4 + 8 * t, tool: 'pleat' })
    }
  }
  // a wave somebody drew swells out of the slab, and its crest is foam-white
  for (const o of scene.objects) if (o.kind === 'water') for (const k of o.strokes) { const s = scene.strokes[k]!, w = { pts: s.pts, from: s.raw, press: s.press }; if (s.role === 'wave') { out.push({ ...w, width: 26, h: 5, tool: 'dome' }); ribs.push({ ...w, width: Math.min(9, Math.max(5, s.size)), h: 3.5, tool: 'cord', taper: 0.8, color: WHITE }) } }
  // the short strokes of a letter come out from under the long ones: they end on them
  return [...out, ...ribs, ...letters]
}
/** porphyry, for small writing in white stone */
const INK: RGB = [0.30, 0.12, 0.10]
const WHITE: RGB = [0.902, 0.89, 0.882]
/** the whitest vein, for a line that has to stand out from the block by itself */
const PURE: RGB = [0.975, 0.970, 0.965]
