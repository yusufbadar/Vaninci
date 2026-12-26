/**
 * Blue Period: the scene as one quiet evening. Three bare zones behind, a few long people in front, everything in one
 * family of blues, and a single warm thing. Fills go to the engine's volume maps; contours ride on a sheet of lines.
 */
import { BEASTS } from '../../beasts.ts'
import { type CleanStroke, Material, type Composition, type Fill, type Flow, type Kind, type MaterialId, type RGB, type Scene, type SceneObject } from '../../types.ts'
import type { Look } from '../../style.ts'
import { type Bounds, type Poly, band, beside, bounds, centre, chance, between, choose, clamp, crossings, curve, hull, inside, key, leaf, length, lerp, oval, scaled, simplify, size, within } from './geom.ts'
import { type CubistComposition, type StripeOptions, composed } from './sheet.ts'
import { Stage, fromLab, hex, mix, seedOf, shade, toLab } from './stage.ts'
import { crowned, gazeOf, herdOf, muzzle, openAir } from './herd.ts'
import { Memory, parted } from './memo.ts'
import { reread, script, skyline } from './reading.ts'
import { masses } from './plain.ts'
import { drawnFloor } from './cuts.ts'
import * as who from './mourners.ts'
import { moon, star, sun } from './lights.ts'
import { cloud, rain } from './weather.ts'
import { flower, tree } from './meadow.ts'
import { lumpOf, merged } from './gather.ts'
import { BUILT, boat, bulk, crest, dab, heavier, silent, stone, strand, timber, trifles, wooden } from './quiet.ts'
import { growth, trunkOf } from './things.ts'
import { type Arrangement, arrangement } from './faces.ts'
import * as hushed from './hushed.ts'

export type Coat = { mat?: MaterialId; bulge?: number; detail?: number; part?: number; to?: RGB; grad?: Fill['grad']; radial?: boolean; flow?: Flow; /** air that ends in an edge: a floor, a door, the sea */ firm?: boolean }

/** A stage whose shapes swell: fills for the volume maps, lines for the brush. */
export class Dusk extends Stage {
  readonly fills: Fill[] = []
  readonly over: Fill[] = []
  /** the opening of every picture frame, as the shared builder hung it: square, and not quite where the hand drew it */
  readonly openings = new Map<SceneObject, ReturnType<typeof bounds>>()
  /** things that stand on paint the visitor laid themselves go over it */
  raised = false
  /** stones, loaves, sleeping animals: what a loose mark on them belongs to */
  readonly bodies: Poly[] = []
  private volumes = 1000
  private readonly zones: [Poly, RGB][] = []
  /** A floor that came with somebody else's thing. */
  floor(p: Poly, c: RGB) { this.zones.push([p, c]) }
  /** What the room looks like at a place before anybody stands in it. */
  behind(x: number, y: number): RGB { return this.zones[this.topmost(x, y)]?.[1] ?? DEEP }
  private topmost(x: number, y: number): number { let i = this.zones.length - 1; while (i >= 0 && this.zones[i]![0].length && !inside(this.zones[i]![0], x, y)) i--; return i }
  /** cloths and boards: whatever a shadow can fall on besides the floor */
  private readonly laid: [Poly, RGB, at: number][] = []
  lay(p: Poly, c: RGB) { this.laid.push([hull(p), c, this.zones.length - 1]) }
  /** A shadow is never black: it is the thing it falls on, only bluer, and it fades with the distance. */
  shadow(p: Poly, x: number, y: number, w: number) {
    const put = (q: Poly, c: RGB, much: number) => this.fill(q, mix(c, DEEP, much), { mat: Material.shadow, to: mix(c, DEEP, much * 0.55), radial: true, grad: [x, y, w * 0.6, w * 1.6], detail: 0.6 })
    const b = bounds(p), top = this.topmost(x, y), under = this.laid.some(([h]) => inside(h, x, y)) ? this.laid.filter(([, , at]) => top <= at) : [], c = shade(this.behind(x, y), -0.03)
    // on bare ground it is breathed on, darkest where the thing stands: laid as a shape it would lie there like a plate
    if (!under.length && b.w > 40 && b.w > b.h * 2.2 && size(p) > b.w * b.h * 0.6) {
      const m = Math.min(b.h * 1.25, b.w * 0.45), lay = (u: number, h: number, alpha: number) => this.line([x - (x - b.x0) * u, b.cy, x, b.cy + b.h * 0.04, x + (b.x1 - x) * u, b.cy], h, mix(c, DEEP, 0.85), { dry: -1, alpha, swell: 0.1, taper: 0.7, key: key(b.cx, b.cy, h) })
      lay(0.98, m * 1.7, 0.34); lay(0.74, m * 1.15, 0.4); lay(0.46, m * 0.75, 0.42)
      return
    }
    // half on the cloth, half on the wood: each takes it in its own colour. (On a saucer that stands there it is the saucer's.)
    for (const [g, much] of (b.w > 30 ? [[1.2, 0.3], [0.98, 0.62], [0.72, 1]] : [[1, 0.9]]) as [number, number][]) {
      const q = scaled(p, b.cx, b.cy, g)
      if (!under.length) put(q, c, 0.9 * much); else for (const [h, on] of under) for (const r of within(q, h)) put(r, mix(on, RUBBED, 0.2), 0.62 * much)
    }
  }
  /** A number for shapes that swell as one body. */
  volume() { return ++this.volumes }
  fill(p: Poly | Poly[], color: RGB, o: Coat = {}) {
    const { to, mat = Material.backdrop, firm, ...rest } = o, paths = (typeof p[0] === 'number' ? [p as Poly] : (p as Poly[])).filter((q) => q.length >= 6).map((q) => Float32Array.from(q))
    if (paths.length || !p.length) (this.raised ? this.over : this.fills).push({ type: 'fill', paths, color, color2: to, mat, ...rest, ...(firm ? { glow: 1 } : {}) })
    if (this.standing) for (const q of paths) this.hide(q)
    else this.zones.push([Array.from(paths[0] ?? []), to ? mix(color, to, 0.5) : color])
  }
  /** once the room is laid in, every shape covers the lines that were drawn before it */
  standing = false
  hide(p: ArrayLike<number>) { if (this.planes.length < 700) this.plane(Array.from(p), DEEP) }
  /** His contour: Prussian blue, never black, and it melts where the form turns from the light. */
  edge(p: Poly, width: number, o: StripeOptions = {}) {
    if (width > 1.2) this.line(p, clamp(width * 5.5, 7, 32), RUBBED, { swell: 0.5, taper: 0.5, ...o, dry: -1, alpha: 0.36 * (o.alpha ?? 0.9) })
    this.line(p, width * 1.25, this.deep, { swell: 0.8, taper: 0.55, dry: 0.26, alpha: 0.9, ...o })
  }
  get deep(): RGB { return DEEP }
}
const DEEP = hex('#0c2230'), RUBBED = hex('#123f55')

/**
 * upper wall, lower wall, floor, the dark beside it, the light that is left at the horizon. The first five are measured
 * or mixed from two canvases of 1903, the last four from one of 1901, when the blue was still young and full of light.
 */
const ROOMS: [string, string, string, string, string][] = [
  ['#47727d', '#1d4b5e', '#38555a', '#102b3a', '#93a99a'], ['#5b7f84', '#24566b', '#2f4a50', '#122c3a', '#a9b7a2'], ['#336a7c', '#173f55', '#41605f', '#0e2533', '#8fb0ab'], ['#4d7f86', '#205a68', '#2b4a54', '#14313c', '#b3bea4'], ['#2f6474', '#14405a', '#4a5f58', '#0f2a35', '#7ea3a6'],
  ['#5f94a9', '#2f6488', '#7f9285', '#1a3e5a', '#cfdcc4'], ['#7aa1a8', '#3c6e85', '#5f7f82', '#0f335d', '#e0dfc2'], ['#4f86ab', '#1f4f7c', '#8b9a8c', '#12305a', '#c2d6cf'], ['#6b9fb0', '#2a5f86', '#3f6272', '#16365c', '#dde2c8'],
]
/** Where people stand the ground is earth: umber, dead grass, clay. */
const EARTHS = ['#5a4f3b', '#4f4a38', '#5f5240', '#544a34']
/** One of them belongs to every drawing. */
export const paints = (s: Stage) => choose(key(s.seed, 41), 1, ROOMS).map((q) => night(s, hex(q))) as [RGB, RGB, RGB, RGB, RGB]
export const night = (s: Stage, c: RGB) => { const [L] = toLab(c); return shade(mix(c, hex('#0f2e3b'), 0.42 * s.night), -0.10 * s.night * L) }

/** Nothing wide is lighter than this, or the few pale things could not carry the picture. */
const heavy = (q: RGB, most: number) => { const L = toLab(q)[0]; return L > most ? shade(q, (most - L) * 0.85) : q }

/** An animal that fills the picture. */
const petOf = (scene: Scene) => scene.objects.find((o) => PETS.has(o.kind) && o.box.w * o.box.h > 40000)
function room(s: Dusk, floor: number) {
  // a dark animal needs a pale wall behind all of it, and something warm to stand on
  const pet = petOf(s.scene)
  const k = key(s.seed, 41), [wall, dado, ...rest] = paints(s), c = [pet ? heavy(mix(wall, rest[2], 0.3), 0.6) : heavy(wall, 0.47), heavy(dado, 0.40), heavy(rest[0], 0.42), rest[1], rest[2]] as const, side = chance(k, 2) < 0.5 ? -1 : 1, band = pet ? floor - between(k, 3, 34, 64) : lerp(230, floor - 110, chance(k, 3)), tilt = between(k, 4, -9, 9), x = side < 0 ? between(k, 5, 120, 230) : between(k, 5, 770, 880), out = side < 0 ? -20 : 1020
  s.fill([], shade(c[0], -0.02), { to: shade(c[0], -0.115), grad: [side < 0 ? 1000 : 0, 0, side < 0 ? 0 : 1000, 700], detail: 0.05 })
  s.fill([-20, band - tilt, 1020, band + tilt, 1020, 820, -20, 820], c[1], { to: shade(c[1], 0.05), grad: [0, band, 0, floor], detail: 0.05, firm: true })
  s.fill([-20, floor + tilt * 0.6, 1020, floor - tilt * 0.6, 1020, 820, -20, 820], c[2], { to: shade(c[2], -0.10), grad: [500, floor, 500, 820], mat: Material.ground, detail: 0.05, firm: true })
  s.edge([-20, floor + tilt * 0.6, 420, floor + tilt * 0.1, 1020, floor - tilt * 0.6], 3.4, { key: key(k, 6), alpha: 0.7 })
  if (pet) rug(s, key(k, 60), pet, floor)
  const what = chance(k, 7)
  if (what < 0.42) {
    // a doorway into a darker room
    s.fill([x, -20, out, -20, out, floor + 6, x + side * 8, floor + 3], c[3], { to: shade(c[3], 0.05), grad: [x, 0, out, 500], detail: 0.05, firm: true, flow: { mode: 'angle', at: [1.52], force: 0.7 } })
    s.fill([x, -20, x - side * 13, -20, x - side * 5, floor + 4, x + side * 8, floor + 3], shade(c[0], 0.07), { detail: 0.3, flow: { mode: 'angle', at: [1.52] } })
    s.edge([x, -20, x + side * 4, floor * 0.5, x + side * 8, floor + 3], 3.2, { key: key(k, 8) })
  } else if (what < 0.8) {
    // a window: the evening outside, with a small moon in it when it is late. (Glass and frame are things, not air, or the wall brush would run across them.)
    const w = 150, x0 = side < 0 ? between(k, 9, 40, 90) : between(k, 9, 760, 810), y0 = between(k, 10, 60, 110), h = between(k, 11, 210, 260), sky = night(s, mix(hex('#7fa3a4'), c[4], 0.5)), bar: Coat = { mat: Material.wood, detail: 0.7 }, glass: Coat = { mat: Material.object, detail: 0.5, flow: { mode: 'angle', at: [0.12], force: 0.7 } }
    s.fill([x0 - 15, y0 - 15, x0 + w + 15, y0 - 13, x0 + w + 14, y0 + h + 14, x0 - 14, y0 + h + 15], c[3], bar)
    s.fill([x0, y0, x0 + w, y0 + 2, x0 + w, y0 + h, x0, y0 + h], sky, { ...glass, to: shade(sky, -0.18), grad: [x0, y0 + h, x0, y0] })
    s.fill(curve([x0, y0 + h * 0.72, x0 + w * 0.3, y0 + h * 0.62, x0 + w * 0.62, y0 + h * 0.70, x0 + w, y0 + h * 0.58, x0 + w, y0 + h, x0, y0 + h], true, 4, new Set([0, 3, 4, 5])), shade(c[1], -0.03), glass)
    if (chance(k, 12) < 0.35 + 0.5 * s.night) s.fill(ball(x0 + w * 0.72, y0 + h * 0.22, 14), hex('#cfd8c4'), { detail: 0.9, mat: Material.object })
    s.fill([x0 + w * 0.47, y0, x0 + w * 0.53, y0, x0 + w * 0.53, y0 + h, x0 + w * 0.47, y0 + h], c[3], bar); s.fill([x0, y0 + h * 0.44, x0 + w, y0 + h * 0.45, x0 + w, y0 + h * 0.49, x0, y0 + h * 0.485], c[3], bar)
    s.edge([x0 - 15, y0 + h + 15, x0 - 15, y0 - 15, x0 + w + 15, y0 - 13, x0 + w + 14, y0 + h + 14, x0 - 15, y0 + h + 15], 3, { key: key(k, 16), alpha: 0.75 }); s.edge([x0, y0 + h, x0, y0, x0 + w, y0 + 2, x0 + w, y0 + h], 2, { key: key(k, 17), alpha: 0.6 })
  } else {
    // an unframed canvas pinned to the wall
    const w = 190, h = 150, x0 = side < 0 ? 60 : 750, y0 = 90, q: Poly = [x0, y0 + tilt, x0 + w, y0, x0 + w - 4, y0 + h, x0 + 3, y0 + h + 4]
    const thing: Coat = { mat: Material.object, detail: 0.6, flow: { mode: 'angle', at: [0.06], force: 0.7 } }, dusky = mix(c[4], c[0], 0.35), sea = mix(c[1], hex('#1d4b80'), 0.4), sx = x0 + w * between(k, 14, 0.3, 0.7), sy = y0 + h * 0.60
    s.shadow([x0 + 6, y0 + tilt + 8, x0 + w + s.lee * 9, y0 + 9, x0 + w + s.lee * 7, y0 + h + 8, x0 + 8, y0 + h + 12], x0 + w / 2, y0 + h / 2, w * 0.7)
    // something small he once began: a boat before evening light, a moon over a hill, or somebody standing in a shawl
    const motif = Math.floor(chance(k, 16) * 3)
    s.fill(q, dusky, { ...thing, to: shade(dusky, -0.12), grad: [x0, y0 + h * 0.6, x0, y0] }); s.fill([x0 + 1, sy, x0 + w - 2, sy - 4, x0 + w - 3, y0 + h * 0.84, x0 + 2, y0 + h * 0.80], sea, thing); s.fill([x0 + 2, y0 + h * 0.79, x0 + w - 3, y0 + h * 0.83, x0 + w - 4, y0 + h, x0 + 3, y0 + h + 4], mix(c[2], c[4], 0.3), thing)
    if (motif === 0) { s.fill([sx, sy + 6, sx + 5, sy - 44, sx + 27, sy + 2], shade(c[4], 0.03), { ...thing, detail: 0.9 }); s.line(curve([sx - 16, sy + 5, sx + 6, sy + 13, sx + 32, sy + 4]), 6, DEEP, { key: key(k, 15), taper: 0.6 }) }
    else if (motif === 1) { s.fill(ball(sx, y0 + h * 0.3, 13), shade(c[4], 0.05), { ...thing, detail: 0.9 }); s.fill(curve([x0 + 2, y0 + h * 0.62, x0 + w * 0.34, y0 + h * 0.44, x0 + w * 0.66, y0 + h * 0.60, x0 + w - 2, y0 + h * 0.50, x0 + w - 3, y0 + h * 0.84, x0 + 2, y0 + h * 0.80], true, 4, new Set([0, 3, 4, 5])), shade(sea, -0.06), thing) }
    else { const v = y0 + h * 0.86; s.fill(curve([sx, v - 92, sx - 13, v - 76, sx - 19, v - 40, sx - 22, v, sx + 22, v, sx + 17, v - 42, sx + 12, v - 77], true, 4, new Set([3, 4])), shade(c[3], 0.04), { ...thing, detail: 0.9, flow: { mode: 'angle', at: [1.5] } }); s.fill(ball(sx + 1, v - 78, 6.5, 8.5), hex('#b9bfa2'), { ...thing, detail: 1 }) }
    s.edge([...q, q[0]!, q[1]!], 2.6, { key: key(k, 13), alpha: 0.7 })
  }
  return c
}
/** An old rug, brick or ochre under the dust: with a dark animal on it the one warm place in the room. */
function rug(s: Dusk, k: number, pet: SceneObject, floor: number) {
  const b = pet.box, foot = Math.max(floor + 12, b.y + b.h), y0 = Math.max(floor + 7, foot - between(k, 1, 16, 26)), y1 = Math.min(792, foot + between(k, 2, 46, 78)), l = b.x - between(k, 3, 20, 80), r = b.x + b.w + between(k, 4, 20, 80), warm = pet.tint ? toLab(s.tint(pet.tint))[1] > 0.035 : false
  const c = night(s, hex(choose(k, 5, warm ? ['#5f6a62', '#4f6166'] : ['#5f4639', '#6a573b', '#5c4541'])))
  s.fill([l, y0 + 3, r, y0 - 3, r + 58, y1 - 6, l - 62, y1 + 5], c, { to: shade(c, -0.07), grad: [l, y0, r, y1], mat: Material.ground, detail: 0.05, firm: true })
  // two worn stripes along either end
  for (const [i, u] of [0.07, 0.13, 0.87, 0.93].entries()) s.line([lerp(l, r, u), y0 + 4, lerp(l - 62, r + 58, u), y1 - 3], between(k, 10 + i, 5, 10), i & 1 ? shade(c, -0.12) : mix(c, hex('#8fa69d'), 0.35), { key: key(k, 20 + i), dry: 0.5, alpha: 0.7, taper: 0.1, swell: 0.3 })
  s.edge([l, y0 + 3, l - 62, y1 + 5, r + 58, y1 - 6, r, y0 - 3], 2.4, { key: key(k, 6), alpha: 0.6, taper: 0.1 })
}
export const ball = (x: number, y: number, r: number, ry = r, n = 20): Poly => Array.from({ length: n * 2 }, (_, i) => { const a = ((i >> 1) / n) * Math.PI * 2; return i & 1 ? y + Math.sin(a) * ry : x + Math.cos(a) * r })

/** A board by the wall with a cloth over its edge. */
function table(s: Dusk, y: number) {
  // (beside a guitar the board turns blue and the linen grey: only one thing in the room is brown)
  const k = key(s.seed, 42), played = s.scene.objects.some((o) => o.kind === 'guitar'), wood = night(s, hex(choose(k, 1, played ? ['#2d4650', '#34505a', '#2a3f49'] : ['#4b4a3c', '#3f4238', '#54503e']))), linen = mix(hex('#8fb0ad'), paints(s)[4], 0.55), cloth = night(s, played ? mix(linen, hex('#4a6f7d'), 0.6) : linen), x = between(k, 2, 90, 380), w = between(k, 3, 330, 460), d = 90
  s.fill([-20, y, 1020, y - 8, 1020, 820, -20, 820], wood, { to: shade(wood, -0.10), grad: [500, y, 500, 820], mat: Material.wood, detail: 0.12, flow: { mode: 'angle', at: [0.03], force: 0.8 } })
  s.edge([-20, y, 480, y - 5, 1020, y - 8], 3.6, { key: key(k, 4) }); s.lay([-20, y, 1020, y - 8, 1020, 820, -20, 820], wood)
  const v = 800 - d, q = curve([x, y + 30, x + w * 0.5, y + 22, x + w, y + 34, x + w + 46, v, x + w + 60, 830, x - 30, 830, x - 22, v], true, 4, new Set([0, 2, 3, 6]))
  const V = s.volume(); s.fill(q, cloth, { to: shade(cloth, -0.10), grad: [x, y, x + w, 800], mat: Material.cloth, part: V, bulge: 0.16, detail: 0.2 })
  s.lay(q, cloth)
  // folds fan out from the edge of the board. Each is a half tone of turquoise with one loaded sweep of blue down its dark side, and here and there the bare cream of the light
  const teal = mix(cloth, night(s, hex('#3f8fa3')), 0.55)
  for (let i = 0; i < 6; i++) {
    const t = (i + 0.5) / 6 + between(k, 10 + i, -0.05, 0.05), fan = (t - 0.5) * 90, u = x + w * t, top = lerp(v, y, between(k, 20 + i, 0.25, 0.85)), wide = between(k, 30 + i, 9, 26), side = chance(k, 40 + i) < 0.7 ? -s.lee : s.lee, sway = between(k, 50 + i, -10, 10)
    const spine: Poly = curve([u, top, u + fan * 0.25 + sway, lerp(top, 830, 0.4), u + fan * 0.7, lerp(top, 830, 0.75), u + fan, 834])
    s.fill(band(spine, (e) => wide * (0.15 + 0.85 * e)), i % 3 === 1 ? shade(cloth, 0.07) : teal, { mat: Material.cloth, part: V, bulge: 0.16, detail: 0.45, flow: { mode: 'angle', at: [Math.PI / 2 - fan * 0.003], force: 0.7 } })
    // the shade in a fold is rubbed, broad and soft, with its darkest breath next to the light (the sleeve of the old man with the guitar)
    const hollow = beside(spine, (e) => side * wide * 0.5 * (0.15 + 0.85 * e)), blue = night(s, hex(i & 1 ? '#1f5266' : '#285c86')), soft = { swell: 1, taper: 0.95, dry: -1, key: key(k, 110 + i) }
    if (i % 3 !== 1) { s.line(beside(hollow, () => side * 7), between(k, 100 + i, 30, 46), blue, { ...soft, alpha: 0.42 }); s.line(hollow, between(k, 105 + i, 10, 16), mix(blue, DEEP, 0.45), { ...soft, alpha: 0.6 }); s.line(beside(hollow, () => -side * 9), 11, shade(cloth, 0.10), { ...soft, alpha: 0.5 }) }
  }
  const n = q.length >> 1, near = (a: number, b: number) => { let i = 0, d = 1e9; for (let j = 0; j < n; j++) { const e = Math.hypot(q[j * 2]! - a, q[j * 2 + 1]! - b); if (e < d) { d = e; i = j } } return i }, hem = (i: number, j: number): Poly => { const p: Poly = []; for (let m = i; ; m = (m + 1) % n) { p.push(q[m * 2]!, q[m * 2 + 1]!); if (m === j) return p } }
  s.edge(hem(near(x - 30, 830), near(x, y + 30)), 3, { key: key(k, 5), alpha: 0.6 }); s.edge(hem(near(x, y + 30), near(x + w, y + 34)), 2.4, { key: key(k, 6), alpha: 0.5 }); s.edge(hem(near(x + w, y + 34), near(x + w + 60, 830)), 2.4, { key: key(k, 7), alpha: 0.5 })
}

/**
 * Sky, sea or fields: a deep, heavy sky, and one pale strip where the light has just gone. (Half of each of his three
 * canvases is darker than .36, .41 and .50 in OKLab lightness; a sky that is pale from side to side makes a picture book.)
 */
function outside(s: Dusk) {
  const { scene } = s, k = key(s.seed, 43), H = clamp(scene.horizon, 150, 700), sea = scene.mood === 'seascape', c = paints(s)
  const drawn = skyline(scene), rim: Poly = drawn ? [-20, drawn[1]!, ...drawn, 1020, drawn[drawn.length - 1]!] : [-20, H, 1020, H - 3]
  const own = (r: string, d: RGB) => { const q = scene.strokes.find((e) => e.role === r && !e.thin && e.tool !== 'eraser'); return q ? mix(s.tint(q.color), d, 0.25) : d }
  // flowers and nothing else stand in a yard: bare earth, a wall behind, the evening above it
  const peopled = scene.objects.some((o) => o.kind === 'figure'), yard = !sea && scene.objects.some((o) => o.kind === 'flower') && scene.objects.every((o) => o.kind === 'flower' || !!HIGH[o.kind] || o.kind === 'butterfly' || o.kind === 'bird'), W0 = yard ? Math.max(70, H - between(k, 15, 120, 185)) : H, soil = peopled || yard ? mix(night(s, hex(choose(k, 9, EARTHS))), c[2], 0.22) : c[2]
  const high = own('sky', heavy(c[0], between(k, 5, 0.36, 0.42))), low = mix(high, c[4], 0.2), pale = mix(high, c[4], 0.62), land = own('ground', heavy(soil, 0.40))
  s.fill([], high, { to: low, grad: [0, W0 * 0.1, 0, W0], mat: Material.sky, detail: 0.05 })
  // the light lies low, wider on one side than on the other
  { const e = chance(k, 6) < 0.5 ? 0 : 1, wide = W0 * between(k, 7, 0.13, 0.20), thin = wide * between(k, 8, 0.25, 0.5), [l, r] = e ? [thin, wide] : [wide, thin]; for (const [n, t] of [[1.5, 0.42], [0.85, 1]] as const) s.fill(curve([-20, W0 - l * n, 260, W0 - lerp(l, r, 0.35) * n * 1.12, 640, W0 - lerp(l, r, 0.62) * n * 0.92, 1020, W0 - r * n, 1020, W0 + 20, -20, W0 + 20], true, 5, new Set([0, 3, 4, 5])), mix(low, pale, t), { mat: Material.sky, detail: 0.05 }) }
  // two great planes of air and no more, the upper one the deeper, with one slow edge between them; and one long bank of cloud
  { const a = W0 * between(k, 10, 0.24, 0.5), z = W0 * between(k, 11, 0.24, 0.5); s.fill(curve([-20, -20, 1020, -20, 1020, z, 680, lerp(a, z, 0.68) - W0 * 0.05, 320, lerp(a, z, 0.32) + W0 * 0.05, -20, a], true, 6, new Set([0, 1, 2, 5])), shade(high, -0.06), { mat: Material.sky, detail: 0.05 }) }
  { const y = W0 * between(k, 12, 0.6, 0.72), t = W0 * between(k, 13, 0.035, 0.06), x0 = between(k, 14, -260, 260); s.fill(curve([x0, y, x0 + 300, y - t, x0 + 720, y - t * 0.5, x0 + 1000, y + t * 0.3, x0 + 560, y + t, x0 + 180, y + t * 0.8], true, 5), shade(low, -0.05), { mat: Material.sky, detail: 0.05 }) }
  if (sea) {
    const w = scene.objects.find((o) => o.kind === 'water' && o.tint)?.tint, deep = w ? mix(s.tint(w), c[1], 0.4) : c[1], shore = Math.min(770, H + (800 - H) * between(k, 2, 0.62, 0.78)), sand = mix(night(s, hex('#6f8582')), c[4], 0.22)
    s.fill([...rim, 1020, 820, -20, 820], shade(deep, -0.02), { to: shade(deep, 0.085), grad: [0, H, 0, shore], mat: Material.water, detail: 0.05, firm: true })
    for (let i = 0; i < 5; i++) { const y = lerp(H + 16, shore - 14, (i + chance(k, 50 + i) * 0.6) / 5), x0 = between(k, 60 + i, -60, 800), l = between(k, 70 + i, 90, 260); s.line(curve([x0, y, x0 + l * 0.3, y - 3, x0 + l * 0.6, y + 2, x0 + l, y - 1]), between(k, 80 + i, 2.5, 5.5), i % 3 ? shade(deep, 0.14) : DEEP, { key: key(k, 90 + i), alpha: 0.5, dry: 0.55, taper: 0.8 }) }
    s.fill(curve([-20, shore + 8, 260, shore - 6, 620, shore + 12, 1020, shore - 14, 1020, 820, -20, 820], true, 5, new Set([0, 3, 4, 5])), sand, { to: shade(sand, -0.12), grad: [0, shore, 0, 820], mat: Material.ground, detail: 0.05, firm: true })
    s.line(curve([-20, shore + 6, 260, shore - 8, 620, shore + 10, 1020, shore - 16]), 6, mix(night(s, hex('#a9c4bf')), c[4], 0.5), { alpha: 0.55, dry: 0.6, key: key(k, 3) })
  } else {
    const hill = (y: number, a: number, col: RGB, j: number) => s.fill(curve([-20, y + between(k, j, -a, a), 200, y - between(k, j + 1, 0, a), 420, y + between(k, j + 2, -a, a) * 0.6, 660, y - between(k, j + 3, 0, a), 860, y + between(k, j + 4, -a, a) * 0.6, 1020, y, 1020, 820, -20, 820], true, 5, new Set([5, 6, 7])), col, { to: shade(col, -0.05), grad: [0, y - a, 0, y + 90], mat: Material.ground, detail: 0.05 })
    if (yard) {
      const wall = mix(c[1], low, 0.22), y1 = W0 + between(k, 16, -10, 10), e = s.lee, x = between(k, 17, 300, 700)
      s.fill([-20, W0, 1020, y1, 1020, 820, -20, 820], wall, { to: shade(wall, 0.05), grad: [500 - e * 500, W0, 500 + e * 500, H], mat: Material.backdrop, detail: 0.05, firm: true, flow: { mode: 'angle', at: [0.05], force: 0.5 } })
      // the shadow of a house nobody sees lies across it
      s.fill([x, lerp(W0, y1, x / 1000) - 1, e > 0 ? 1020 : -20, e > 0 ? y1 : W0, e > 0 ? 1020 : -20, 820, x + e * between(k, 18, 60, 170), 820], shade(wall, -0.065), { mat: Material.backdrop, detail: 0.05, firm: true, flow: { mode: 'angle', at: [0.05], force: 0.5 } })
      s.edge([-20, W0, 500, (W0 + y1) / 2 + 2, 1020, y1], 3.6, { key: key(k, 19), alpha: 0.8 })
    } else if (!drawn && !scene.objects.some((o) => o.kind === 'mountain')) hill(H - 26, 26, mix(peopled ? mix(c[1], land, 0.6) : c[1], low, 0.28), 100)
    s.fill([...rim, 1020, 820, -20, 820], land, { to: shade(land, -0.12), grad: [0, H, 0, 820], mat: Material.ground, detail: 0.05, firm: true })
    // whatever stands a little above the drawn ground gets ground under it, or it would float
    for (const o of scene.objects) if (o.kind === 'house' || o.kind === 'castle') { const { x, y, w, h } = o.box, f = y + h, g = Math.max(f, rimAt(rim, x + w / 2)); if (g - f < 60) s.fill(curve([x - w * 0.42 - 30 - (g - f) * 2.4, g + 5, x - 16, f - Math.min(20, h * 0.08), x + w + 16, f - Math.min(20, h * 0.08), x + w * 1.42 + 30 + (g - f) * 2.4, g + 5], true, 5, new Set([0, 3])), shade(land, -0.03), { mat: Material.ground, detail: 0.05, firm: true }) }
    // one long shadow across the ground
    const y = lerp(H, 800, 0.42); s.fill(curve([-20, y, 300, y - 26, 700, y + 8, 1020, y - 22, 1020, y + 40, 600, y + 62, 200, y + 34, -20, y + 56], true, 5, new Set([0, 3, 4, 7])), shade(land, -0.07), { mat: Material.ground, detail: 0.05 })
  }
  // the line the visitor drew runs from one side to the other, firm where their hand was and only breathed beyond it
  if (drawn) { s.edge(rim, 3, { key: key(k, 44), alpha: 0.55 }); s.edge(drawn, 5, { key: key(k, 45), taper: 0.3 }) }
}

/** How high the drawn ground lies at x. */
const rimAt = (p: Poly, x: number) => { for (let i = 0; i + 3 < p.length; i += 2) if (p[i]! <= x && p[i + 2]! >= x) return lerp(p[i + 1]!, p[i + 3]!, (x - p[i]!) / (p[i + 2]! - p[i]! || 1)); return p[1]! }

/** Nothing drawn yet: a table under a blue wall. A jug, a bowl, bread; the bread is the one warm thing. */
function supper(s: Dusk) {
  const k = key(s.seed, 44), y = 470, e = chance(k, 1) < 0.5 ? 1 : -1, X = (u: number) => 500 + e * u
  const jx = X(-150), jy = y + 128, J = (u: number, v: number): [number, number] => [jx + e * u, jy + v], jug = night(s, hex('#55797b')), P = s.volume()
  cast(s, jx, jy, 88); s.fill(curve([...J(-46, -8), ...J(-74, -70), ...J(-66, -128), ...J(-32, -178), ...J(-34, -224), ...J(-52, -246), ...J(26, -240), ...J(30, -178), ...J(64, -128), ...J(72, -70), ...J(44, -6), ...J(0, 2)], true, 5, new Set([5, 6])), jug, { mat: Material.object, bulge: 0.85, part: P, detail: 0.35 })
  s.edge(curve([...J(28, -214), ...J(78, -206), ...J(96, -150), ...J(62, -104)]), 13, { key: key(k, 2), alpha: 0.95 }); s.line(curve([...J(30, -217), ...J(76, -210), ...J(91, -152), ...J(62, -110)]), 6, shade(jug, 0.05), { key: key(k, 3) })
  s.edge(curve([...J(-52, -246), ...J(-10, -236), ...J(26, -240)]), 4, {}); s.edge(curve([...J(-32, -178), ...J(-66, -128), ...J(-74, -70), ...J(-46, -8), ...J(0, 2), ...J(44, -6), ...J(72, -70), ...J(64, -128), ...J(30, -178), ...J(26, -240)]), 4.6, { key: key(k, 4) })
  const bx = X(70), by = y + 168, bowl = night(s, hex('#9dbab4')); cast(s, bx, by, 92)
  s.fill(curve([bx - 88, by - 62, bx - 60, by - 14, bx - 26, by, bx + 28, by, bx + 62, by - 14, bx + 88, by - 62], true, 5, new Set([0, 5])), bowl, { mat: Material.object, bulge: 0.7, detail: 0.4 }); s.fill(ball(bx, by - 62, 88, 21), night(s, hex('#2a5160')), { mat: Material.object, detail: 0.5 }); s.fill(ball(bx + 4, by - 57, 70, 14), night(s, hex('#476f74')), { mat: Material.object, detail: 0.5 })
  s.edge([...ball(bx, by - 62, 88, 21), bx + 88, by - 62], 3.6, { key: key(k, 5) }); s.edge(curve([bx - 88, by - 62, bx - 60, by - 14, bx - 26, by, bx + 28, by, bx + 62, by - 14, bx + 88, by - 62]), 4.4, { key: key(k, 6) })
  const lx = X(262), ly = y + 196, bread = night(s, hex('#8f7a55')), L = (u: number, v: number): [number, number] => [lx + e * u, ly + v]; cast(s, lx, ly, 76)
  s.fill(curve([...L(-84, -20), ...L(-60, -50), ...L(0, -62), ...L(62, -46), ...L(84, -18), ...L(56, 0), ...L(-52, 2)], true, 5), bread, { mat: Material.object, bulge: 0.8, detail: 0.45 }); s.edge(curve([...L(-84, -20), ...L(-60, -50), ...L(0, -62), ...L(62, -46), ...L(84, -18), ...L(56, 0), ...L(-52, 2), ...L(-84, -20)]), 4, { key: key(k, 7) })
  for (const u of [-34, 0, 34]) s.line(curve([...L(u - 9, -52), ...L(u, -40), ...L(u + 4, -26)]), 4, night(s, hex('#5c4f3a')), { key: key(k, 8 + u), alpha: 0.7, taper: 0.7 })
}
/** What a thing keeps from the light. */
export const cast = (s: Dusk, x: number, y: number, w: number) => s.shadow(ball(x + s.lee * w * 0.42, y - 2, w * 1.05, w * 0.17), x, y, w)

/** worth hiding a line behind */
const big = (p: ArrayLike<number>) => { let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (let i = 0; i < p.length; i += 2) { x0 = Math.min(x0, p[i]!); x1 = Math.max(x1, p[i]!); y0 = Math.min(y0, p[i + 1]!); y1 = Math.max(y1, p[i + 1]!) } return (x1 - x0) * (y1 - y0) > 500 }

/** What is furthest away is laid before anything else. */
const HIGH: Partial<Record<Kind, who.Portray>> = { sun, moon, star, cloud, rain }
const MINE: Partial<Record<Kind, who.Portray>> = { face: who.face, figure: who.figure }
/** Painted anew as well, but at its own place in the pile: a flower may stand in a vase or behind a fence. */
const AMONG: Partial<Record<Kind, who.Portray>> = { flower, boat, form: stone, tree: (s, o, k) => boughs(s, o, tree(s, o, k)) }

/** Animals and whatever goes on wheels, keels or wings. The builder models them limb by limb; here they are silence and weight. */
const PETS = new Set<string>([...BEASTS, 'bird', 'duck', 'snail'])
const HEAVY = new Set<string>([...PETS, 'fish', 'butterfly', 'car', 'boat', 'airplane', 'bicycle'])
const NIGHTFALL = hex('#17384c')
/** Whatever this hand has thought about; everything else is the shared builder's work, held together and warmed where it is wood. */
/** Large and far off: weather and the shape of the land. */
const AIRY = new Set<string>(['rainbow', 'lightning', 'mountain', 'hill'])
const KNOWN = new Set<string>(['cat', 'dog', 'bird', 'fish', 'butterfly', 'car', 'boat', 'airplane', 'bicycle', 'cup', 'umbrella', 'candle', 'guitar', 'vase', 'apple', 'balloon', 'eye', 'heart', 'fence', 'path', 'water', 'grass', 'conifer', 'palm', 'mushroom', 'bridge', 'house', 'castle', 'snowman', 'form', 'line', 'mass', 'figure', 'face'])
/** One dark, nearly flat mass, and what was light in it stays as one pale place. A bird may also be the pale one: a dove, not a crow. */
const massed = (c: RGB, tinted: boolean, dove: boolean): RGB => {
  const [L] = toLab(c), t = clamp((L - 0.545) / 0.12)
  if (dove) return mix(shade(c, lerp(lerp(0.60, 0.74, clamp(L / 0.6)), Math.max(L, 0.76), t) - L), hex('#a9bdb4'), 0.35)
  return mix(shade(c, (tinted ? lerp(L * 0.80, L * 0.95, t) : lerp(L * 0.72, L * 0.98, t)) - L), tinted ? DEEP : NIGHTFALL, (tinted ? 0.08 : 0.5) * (1 - 0.6 * t))
}

/** An animal as it was drawn: one pale, heavy body in one broad line, dark where it was spotted. */
const ox: who.Portray = (s, o, k) => {
  const h = herdOf(s.scene, o)!, { S, d } = h, b = bounds(h.trunk), hb = bounds(h.head), own = o.strokes.some((i) => !s.scene.strokes[i]!.neutral) || !!o.tint, e = s.lee
  const coat = own ? mix(s.tint(o.tint ?? s.scene.strokes[o.strokes.find((i) => !s.scene.strokes[i]!.neutral)!]!.color), hex('#8fa8a4'), 0.3) : night(s, hex(choose(k, 1, ['#7f9a9a', '#8f9f94', '#75939a'])))
  const dark = toLab(coat)[0] < 0.42 ? shade(coat, 0.22) : mix(shade(coat, -0.34), NIGHTFALL, 0.55), shaded = mix(shade(coat, -0.15), hex('#2f5a6a'), 0.42), w = clamp(S * 0.0125, 1.8, 7), V = s.volume(), flesh = { mat: Material.object, part: V, bulge: 0.4, detail: 0.35 } as const, closed = (p: Poly): Poly => [...p, p[0]!, p[1]!]
  for (const l of h.legs) { const g = bounds(l); if (g.y1 > h.foot - S * 0.08) cast(s, g.cx, g.y1 - 1, Math.max(g.w * 0.8, S * 0.05)) }
  if (h.tail) { s.fill(h.tail, mix(dark, coat, 0.15), { mat: Material.object, detail: 0.7 }); s.edge(closed(h.tail), w * 0.5, { key: key(k, 2), taper: 0 }) }
  if (!h.whole) for (const [i, l] of h.legs.entries()) { s.fill(l, i % 2 ? coat : shaded, { ...flesh, part: s.volume() }); s.edge(closed(l), w * 0.85, { key: key(k, 10 + i), taper: 0 }) }
  if (h.neck) { s.fill(h.neck, shade(coat, -0.03), flesh); s.edge(closed(h.neck), w * 0.9, { key: key(k, 3), taper: 0 }) }
  const p = curve(simplify(h.trunk, S * 0.006, true), true, 3), body = (q: Poly, c: RGB, much = 0.4) => s.fill(q, c, { ...flesh, bulge: much })
  s.fill(p, coat, { ...flesh, to: shade(coat, -0.05), grad: [0, b.y0, 0, h.belly] })
  // one broad shade under the belly and down the side away from the light, laid as two planes
  for (const q of within(p, [b.x0 - 9, lerp(b.y0, h.belly, 0.66), b.cx, lerp(b.y0, h.belly, 0.78), b.x1 + 9, lerp(b.y0, h.belly, 0.64), b.x1 + 9, b.y1 + 9, b.x0 - 9, b.y1 + 9])) body(q, mix(coat, shaded, 0.8))
  if (h.whole) for (const [i, l] of h.legs.entries()) { const g = bounds(l); for (const q of within(p, [g.cx + (e > 0 ? 0 : -g.w), h.belly - S * 0.03, g.cx + (e > 0 ? g.w : 0), h.belly - S * 0.05, g.cx + (e > 0 ? g.w : 0), h.foot + 9, g.cx + (e > 0 ? 0 : -g.w), h.foot + 9])) body(q, i % 2 ? shade(shaded, -0.04) : shaded) }
  for (const { p: q, q: own_ } of h.spots) { const c = own_.neutral ? dark : mix(s.tint(own_.color), dark, 0.2); for (const r of inside(p, ...centre(q)) && !h.whole ? [q] : clipped(q, p)) s.fill(curve(r, true, 4), c, { ...flesh, bulge: 0.35, detail: 0.6 }) }
  // light rubbed on along the back with a nearly dry brush
  for (let i = 0; i < 4; i++) { const x = lerp(b.x0, b.x1, 0.3 + i * 0.13), y = crossings(p, x, b.y0 - 9, 0, 1)[0]; if (y !== undefined) dab(s, x - S * 0.06, b.y0 - 9 + y + S * 0.035, x + S * 0.05, b.y0 - 9 + y + S * 0.032, S * 0.035, shade(coat, 0.06), key(k, 20 + i), 0.75, 0.6) }
  s.edge(closed(p), w, { key: key(k, 4), taper: 0 })
  // hooves
  for (const l of h.legs) { const g = bounds(l), y = g.y1 - clamp((g.y1 - h.belly) * 0.2, 3, S * 0.035); for (const q of within(l, [g.x0 - 9, y, g.x1 + 9, y, g.x1 + 9, g.y1 + 9, g.x0 - 9, g.y1 + 9])) s.fill(q, mix(DEEP, coat, 0.12), { mat: Material.object, detail: 0.7 }) }
  // the head: the same animal, a little lighter, with a nose of its own
  const face = curve(simplify(h.head, S * 0.006, true), true, 3), m = muzzle(h), [ex, ey, r] = gazeOf(h), pale = shade(coat, 0.05), nose = night(s, hex('#8b7f74')), F = s.volume(), of = { mat: Material.object, part: F, bulge: 0.4, detail: 0.4 } as const
  const extra = h.ears.length || s.scene.imagination < 0.3 ? null : crowned(h), ears = h.ears.length ? h.ears : [extra!.ear].filter(Boolean)
  for (const [i, q] of (extra && h.spots.length ? extra.horns : []).entries()) { s.fill(q, night(s, hex('#c9c3a4')), { mat: Material.object, detail: 0.7 }); s.edge(closed(q), w * 0.55, { key: key(k, 30 + i), taper: 0 }) }
  if (!h.whole) { s.fill(face, pale, of) } else s.fill(face, pale, { ...of, part: V })
  for (const q of within(face, [m.b.x0 - 9, m.b.y0 - 9, m.b.x1 + 9, m.b.y0 - 9, m.b.x1 + 9, m.b.y1 + 9, m.b.x0 - 9, m.b.y1 + 9])) for (const z of clipped(m.p, q)) s.fill(z, mix(pale, nose, 0.6), { ...of, part: h.whole ? V : F, bulge: 0.35 })
  if (h.whole) s.edge(outer(h.head, h.trunk), w, { key: key(k, 5), taper: 0.2 })
  else s.edge(closed(face), w, { key: key(k, 5), taper: 0 })
  for (const [i, q] of ears.entries()) if (q) { s.fill(q, mix(dark, coat, 0.3), { mat: Material.object, detail: 0.7 }); s.edge(closed(q), w * 0.65, { key: key(k, 34 + i), taper: 0 }) }
  if (r > 26) {
    const g = clamp(r * 0.095, 2.5, 15), nx = m.x + d * m.b.w * 0.12, ny = lerp(m.b.y0, m.b.y1, 0.5)
    s.fill(oval(nx, ny, g * 0.42, g * 0.62, d * 0.4), mix(DEEP, nose, 0.2), { mat: Material.object, detail: 0.8 })
    s.edge(curve([hb.cx + d * hb.w * 0.46, lerp(m.b.y0, m.b.y1, 0.7), m.x, lerp(m.b.y0, m.b.y1, 0.73), m.x - d * m.b.w * 0.36, lerp(m.b.y0, m.b.y1, 0.79)]), w * 0.45, { key: key(k, 6), taper: 0.6 })
    // a heavy lid, a dark pool, one light in it
    s.fill(leaf(ex - d * g * 1.7, ey - g * 0.15, ex + d * g * 1.6, ey + g * 0.35, g * 1.7), mix(DEEP, pale, 0.06), { mat: Material.object, detail: 0.9 }); s.fill(oval(ex + d * g * 0.3 - e * g * 0.2, ey - g * 0.12, g * 0.24), night(s, hex('#d3dccb')), { mat: Material.object, detail: 0.9 })
    s.edge(curve([ex - d * g * 2.1, ey + g * 0.1, ex - d * g * 0.4, ey - g * 1.1, ex + d * g * 1.9, ey + g * 0.15]), w * 0.55, { key: key(k, 7), taper: 0.5 })
  } else dab(s, ex - 1, ey, ex + 1, ey + 0.5, Math.max(2.6, r * 0.14), DEEP, key(k, 8), 0)
  // whatever else they drew on it stays a line
  for (const i of o.strokes) { const q = s.scene.strokes[i]!; if (q.thin && !h.used.has(q) && q.tool !== 'eraser' && length(q.pts) > 9) s.edge(simplify(q.pts, 1.6), w * 0.5, { key: key(q.raw[0]!, q.raw[1]!), taper: 0.35 }) }
}
/** Of the first shape what lies in the second, which may have hollows. */
const clipped = (p: Poly, host: Poly): Poly[] => within(host, hull(p))
/** The part of a head's outline that is also the outline of the whole animal. */
function outer(head: Poly, trunk: Poly): Poly {
  const n = head.length >> 1, on: boolean[] = []
  for (let i = 0; i < n; i++) { const x = head[i * 2]!, y = head[i * 2 + 1]!; let near = false; for (let j = 0; j < trunk.length && !near; j += 2) near = Math.abs(trunk[j]! - x) < 0.6 && Math.abs(trunk[j + 1]! - y) < 0.6; on.push(near) }
  let from = 0
  while (from < n && !(on[from] && !on[(from + n - 1) % n])) from++
  if (from === n) return [...head, head[0]!, head[1]!]
  const o: Poly = []
  for (let i = 0; i < n && on[(from + i) % n]; i++) o.push(head[((from + i) % n) * 2]!, head[((from + i) % n) * 2 + 1]!)
  return o.length > 3 ? o : [...head, head[0]!, head[1]!]
}

const surf: who.Portray = (s, o) => { for (const i of o.strokes) crest(s, s.scene.strokes[i]!) }

/** What grows out of a trunk, where it was drawn: thick where it leaves the wood and thin at its tip, like the hands of his people. */
function boughs(s: Dusk, o: SceneObject, wood: RGB) {
  const b = o.box, [tx, top, foot, tw] = trunkOf(s, o, b.x + b.w / 2, b.y + b.h * 0.5, b.y + b.h, b.w * 0.16), list = o.strokes.map((i) => s.scene.strokes[i]!).filter((q) => q.thin && !['crown', 'outline', 'trunk', 'fruit', 'leaf'].includes(q.role)), S = Math.max(b.w, b.h)
  for (const { q, leaves, run, fat, wide } of growth(list, tx, top, foot, clamp(tw, S * 0.05, S * 0.16) / 2)) {
    const j = key(q.raw[0]!, q.raw[1]!), c = q.neutral ? wood : s.tint(q.color)
    if (leaves) { const l = q.neutral ? mix(s.role('foliage'), wood, 0.25) : c; s.fill(leaves, l, { mat: Material.foliage, bulge: 0.6, detail: 0.8 }); s.edge([...leaves, leaves[0]!, leaves[1]!], 1.6, { key: j, alpha: 0.6, taper: 0 }); continue }
    s.fill(band(run, wide), c, { mat: Material.wood, bulge: 0.5, detail: 0.85, to: shade(c, -0.05), grad: [run[0]!, run[1]!, run[run.length - 2]!, run[run.length - 1]!] })
    const down = run[run.length - 2]! >= run[0]! ? 1 : -1
    s.edge(beside(run, (t) => down * wide(t) * 0.46), clamp(fat * 0.16, 1.2, 2.6), { key: j, alpha: 0.75, taper: 0.6 })
  }
}

/** Red ware nobody asked for is grey clay under a thin glaze, a little of its own colour left. (Glass stays glass.) */
const clay = (f: Fill): Fill => { const c = (v: RGB): RGB => { const [L, a] = toLab(v); return L > 0.3 && a > 0.008 ? mix(v, shade(hex('#8c9a94'), L - 0.66), 0.86) : v }; return { ...f, color: c(f.color), color2: f.color2 && c(f.color2) } }
const browned = (f: Fill): Fill => ({ ...f, color: wooden(f.color), color2: f.color2 && wooden(f.color2) })
/** Two units more on every side. */

const memory = new Memory<Dusk>()
export function evening(given: Scene, base: Composition, look: Look): CubistComposition {
  const [stands, growing] = parted(given), seed = seedOf(given)
  return composed(memory.ready(given, stands, look, seed, base), () => {
    const s = memory.of(stands, look, seed, base, (lent) => standing(stands, lent, look, seed))
    s.back()
    written(s, growing, true)
    return { ...s.seal(), fills: s.fills, over: s.over }
  }, true)
}

/** Letters and loose lines: pale paint over a dark shadow of itself, as wide as the line is long. */
function written(s: Dusk, given: CleanStroke[], growing = false) {
  const list = given.filter((q) => s.letters.has(q)), lone = s.scene.strokes.length < 4
  const loose = given.filter((q) => !s.letters.has(q)), hung = growing ? null : arrangement(s.scene, loose, key(s.seed, 46), 0.7)
  if (hung) sails(s, hung, loose); else for (const q of loose) strand(s, q, lone, growing)
  // (all letters of a word come from the same broad brush)
  let tall = 0
  for (const q of s.letters) tall = Math.max(tall, q.box.h)
  for (const q of list) {
    const p = Array.from(q.pts), S = Math.max(q.box.w, q.box.h), W = clamp(tall * 0.085, 4, 22), c = q.neutral ? s.dusk(hex('#b9c7ae'), s.night * 0.4) : shade(s.tint(q.color), 0.08)
    if (S < 12) { const x = q.box.x + q.box.w / 2, y = q.box.y + q.box.h / 2; const r = Math.max(16, W * 1.2); s.line([x - 1, y, x + 1, y + 1], r + 7, DEEP, { taper: 0, swell: 0, dry: 0, alpha: 0.85 }); s.line([x - 1, y, x + 1, y + 1], r, c, { taper: 0, swell: 0, dry: 0.1 }); continue }
    s.line(p, W + clamp(W * 0.5, 2, 6), DEEP, { from: q.raw.length === q.pts.length ? q.raw : undefined, closed: q.closed, swell: 0.3, taper: 0.1, dry: 0.1, alpha: 0.85 }); s.line(p, W, c, { from: q.raw.length === q.pts.length ? q.raw : undefined, closed: q.closed, swell: 0.35, taper: 0.1, dry: 0.3 })
  }
}

/** A few crossing lines are the seams of one great cloth on the wall: every other piece of it lies in the shade, and one keeps the warmth. */
function sails(s: Dusk, a: Arrangement, list: readonly CleanStroke[]) {
  const k = key(s.seed, 47), V = s.volume(), light = night(s, hex(choose(k, 1, ['#7f9c9c', '#8d9f95', '#6f929c']))), deep = night(s, hex('#1f4a5e')), warm = night(s, hex('#9a7a56')), tints = a.lines.map((q) => (q.neutral ? null : s.tint(q.color)))
  const lay = (p: Poly, c: RGB, j: number) => { const b = bounds(p); s.fill(p, c, { mat: Material.cloth, part: V, bulge: 0.22, detail: 0.3, to: mix(c, s.deep, between(j, 2, 0.18, 0.4)), grad: [b.cx - s.lee * b.w * 0.5, b.y0, b.cx + s.lee * b.w * 0.5, b.y1] }) }
  // its shadow on the wall is breathed on, along the two sides away from the light
  { const [x0, y0, x1, y1, x2, y2, x3, y3] = a.sheet as [number, number, number, number, number, number, number, number], e = s.lee, side = e > 0 ? [x1, y1 + 26, x2, y2] : [x0, y0 + 26, x3, y3]; for (const [m, v] of [[46, 0.3], [24, 0.42]] as const) s.line([side[0]! + e * m * 0.3, side[1]!, side[2]! + e * m * 0.3, side[3]! + m * 0.3, e > 0 ? x3 + 26 : x2 - 26, (e > 0 ? y3 : y2) + m * 0.3], m, DEEP, { key: key(k, 2, m), dry: -1, alpha: v, swell: 0, taper: 0.1 }) }
  let lit = 0
  for (const f of a.faces) {
    const j = key(k, f.k), mine = f.by.slice(0, 2).map((i) => tints[i]).find((c) => c)
    // (the visitor's red is where the warm piece lies; without one it is ochre)
    const c = !f.odd ? shade(light, between(j, 1, -0.06, 0.04)) : mine ? mix(mine, deep, 0.3) : lit++ === 1 ? warm : shade(deep, between(j, 1, -0.04, 0.06))
    lay(f.p, c, j)
  }
  s.edge([...a.sheet, a.sheet[0]!, a.sheet[1]!], a.w * 0.55, { key: key(k, 3), taper: 0 })
  for (const [i, q] of a.on.entries()) if (length(q) > 12) s.edge(q, a.w * 0.35, { key: key(k, 300 + i), alpha: 0.6, taper: 0.7 })
  for (const q of list) s.edge(simplify(q.pts, 1.4), a.lines.includes(q) ? a.w * 0.9 : a.w * 0.55, { closed: q.closed, key: s.known(q), swell: 0.7, taper: 0.25 })
}

/** The whole picture but for the line that is growing. */
function standing(given: Scene, base: Composition, look: Look, seed: number): Dusk {
  const { scene, gone } = reread(given, true), s = new Dusk(scene, look, base, seed), { mood } = scene, own = new Set<number>(gone), word = script(scene)
  // where the visitor painted a sky or a field himself, everything is laid again over that paint, in its colours
  const daubed = scene.strokes.some((q) => !q.thin && q.tool !== 'eraser' && (q.role === 'sky' || q.role === 'ground'))
  s.raised = daubed
  if (openAir(scene)) outside(s)
  else {
    const pet = petOf(scene), low = scene.objects.reduce((y, o) => Math.max(y, o.box.y + o.box.h), 0)
    room(s, mood === 'empty' || mood === 'still' ? 560 : mood === 'portrait' ? (pet ? clamp(pet.box.y + pet.box.h - 34, 470, 720) : 700) : scene.objects.some((o) => o.kind === 'chair' || o.kind === 'table') ? clamp(low - 62, 420, 720) : clamp(Math.max(600, low - 20), 600, 730))
    s.standing = true
    if (mood === 'empty' || mood === 'still') table(s, mood === 'empty' ? 470 : clamp(drawnFloor(scene) ?? Math.min(scene.horizon, low - 60), 250, 700))
    if (mood === 'empty') supper(s)
  }
  s.standing = true
  const at = scene.objects.map((o, i) => ({ o, i })), raised = new Set(base.over.map((f) => f.object))
  for (const { o, i } of at) if (MINE[o.kind] || HIGH[o.kind]) own.add(i)
  for (const { o, i } of at) if (o.parts.frame) for (const l of base.lines) if (l.object === i && l.role === 'contour') { const b = bounds(l.pts), was = s.openings.get(o); if (!was || b.w < was.w) s.openings.set(o, b) }
  // everybody else's things stand as they were built, in the order they were built
  const order: (() => void)[] = []
  // Light and shade on a pot come as strips; what lies inside the body belongs to its one volume, or every strip would sink at its own border.
  type Body = { f: Fill; part: number; b: Bounds } | null
  let body: Body = null, crown: Body = null
  const whole = (f: Fill): Fill => {
    if (!f.paths.length || (f.bulge === undefined && !body)) return f
    const all = f.paths.map(bounds), b = { x0: Math.min(...all.map((q) => q.x0)), y0: Math.min(...all.map((q) => q.y0)), x1: Math.max(...all.map((q) => q.x1)), y1: Math.max(...all.map((q) => q.y1)) }, v = body, u = crown
    // (the clumps of a crown share its volume and lean to its colour: one quiet mass against the evening, not a heap of clay)
    if (u && u.f.object === f.object && f.mat === Material.foliage && f.part === undefined && (b.x0 + b.x1) / 2 > u.b.x0 && (b.x0 + b.x1) / 2 < u.b.x1 && (b.y0 + b.y1) / 2 > u.b.y0 && (b.y0 + b.y1) / 2 < u.b.y1) return { ...f, color: mix(f.color, u.f.color, 0.4), color2: f.color2 && mix(f.color2, u.f.color, 0.4), bulge: u.f.bulge! * 0.3, part: u.part }
    if (v && v.f.object === f.object && v.f.mat === f.mat && f.part === undefined && b.y0 > v.b.y0 + 1.5 && b.x0 > v.b.x0 - 3 && b.x1 < v.b.x1 + 3 && b.y1 < v.b.y1 + 3 && b.y1 - b.y0 > v.b.h * 0.2) return { ...f, bulge: v.f.bulge! * 0.55, part: v.part }
    if (!f.bulge) return f
    // (flatter than the others paint them: his things have weight, not muscles, and a petal is no cushion)
    const part = f.part ?? s.volume()
    if (f.bulge >= 0.4) { body = { f, part, b: { ...all[0]!, ...b, w: b.x1 - b.x0, h: b.y1 - b.y0 } }; if (f.mat === Material.foliage && crown?.f.object !== f.object) crown = body }
    return { ...f, bulge: f.bulge * (scene.objects[f.object!]?.kind === 'flower' ? 0.25 : f.mat === Material.foliage ? 0.3 : 0.55), part }
  }
  const weighed = (f: Fill): Fill => {
    const o = scene.objects[f.object!]
    if (!o || !HEAVY.has(o.kind) || !f.paths.length) return f
    // (eyes, lamps and buttons keep their light)
    const S = Math.max(o.box.w, o.box.h), size = Math.max(...f.paths.map((p) => { const b = bounds(p); return Math.max(b.w, b.h) })), dove = o.kind === 'bird' && !o.tint && chance(s.keyOf(o), 77) < 0.45
    if (size > S * 1.5) return f
    // the evening stands in the windows of a car, or nobody would sit in it
    if ((o.kind === 'car' || o.kind === 'airplane') && f.paths.length > 1 && f.paths.every((p) => { const b = bounds(p); return b.cy < o.box.y + o.box.h * 0.42 && b.w < o.box.w * 0.34 && b.h > o.box.h * 0.07 && b.w > b.h * 0.6 })) { const c = night(s, mix(hex('#8fb0a8'), NIGHTFALL, 0.12)); return { ...f, part: s.volume(), bulge: undefined, color: c, color2: shade(c, -0.12), grad: [0, o.box.y, 0, o.box.y + o.box.h * 0.4] } }
    // (a collar, a nose, the inside of an ear: nothing in these rooms is red)
    if (size < S * 0.13) { const cool = (c: RGB): RGB => { const [L, a, b] = toLab(c); return a > 0.02 && !o.tint ? fromLab([L, a * 0.25, Math.min(b, 0.02) * 0.5 - 0.012]) : c }; return { ...f, color: cool(f.color), color2: f.color2 && cool(f.color2) } }
    return { ...f, color: massed(f.color, !!o.tint, dove), color2: f.color2 && massed(f.color2, !!o.tint, dove), bulge: f.bulge && f.bulge * 0.55, detail: Math.min(f.detail ?? 0.5, 0.5) }
  }
  // a fire is the one warm thing in a blue evening: ochre outside, straw within. (A rainbow, a star and lightning are light too, but nothing burns there.)
  const burning = new Set<number>(); for (const f of base.fills) if (f.mat === Material.light && f.object !== undefined) { const { kind } = scene.objects[f.object]!; if (!KNOWN.has(kind) && !HIGH[kind] && kind !== 'rainbow' && kind !== 'lightning') burning.add(f.object) }
  const lit = (f: Fill): Fill => { const [L] = toLab(f.color), c = mix(hex('#b5702f'), hex('#ecd597'), clamp((L - 0.66) / 0.26, 0, 1)); return { ...f, color: c, color2: f.color2 && shade(c, 0.05) } }
  // what this hand has no thought of its own about is painted by one of two quiet ones (null: too little to go by, then it stays as it was built)
  const guests = new Map<SceneObject, who.Portray | undefined>()
  const lent = (o: SceneObject): who.Portray | undefined => {
    if (KNOWN.has(o.kind) || HIGH[o.kind] || AIRY.has(o.kind)) return undefined
    if (!guests.has(o)) { const body = hushed.lives(s, o), parts = body || PETS.has(o.kind) ? null : hushed.quiet(s, o); guests.set(o, body ? (_, q, k) => hushed.animal(s, q, k, body) : parts ? (_, q, k) => hushed.made(s, q, k, parts) : undefined) }
    return guests.get(o)
  }
  const open = openAir(scene)
  let last = -1
  // a flower in a pot comes after its pot
  const late: (() => void)[] = [], flames = new Map<SceneObject, number>(), anew = new Set<number>(), small = trifles(base.fills, scene)
  for (const [n, f] of base.fills.entries()) {
    if (f.object === undefined || own.has(f.object)) continue
    const o = scene.objects[f.object]!, mine = o.parts.frame ? undefined : o.kind === 'dog' ? (herdOf(scene, o) ? ox : undefined) : o.kind === 'water' ? (scene.mood === 'seascape' && o.strokes.every((i) => scene.strokes[i]!.thin && !scene.strokes[i]!.closed) ? surf : undefined) : AMONG[o.kind] ?? lent(o)
    // words are written further down, in his paint
    if (word.has(o) || small.out.has(n) || o.kind === 'line' || merged.has(o) || lumpOf(o)) continue
    // (the shared builders bring a floor with an animal; here the room has one)
    if (PETS.has(o.kind) && !open && f.paths.length === 1 && bounds(f.paths[0]!).w > 900) continue
    // (a duck keeps its pond, a chair its shadow, a fire the light on the ground)
    if (mine && !(guests.get(o) && (f.mat === Material.water || (f.mat === Material.shadow && !PETS.has(o.kind)) || (f.mat === Material.ground && burning.has(f.object)))) && (f.mat !== Material.shadow || mine === ox || !!guests.get(o))) { if (!anew.has(f.object)) { anew.add(f.object); (o.parts.rim ? late : order).push(() => mine(s, o, s.keyOf(o))) } continue }
    if (f.object !== last) last = f.object; order.push(() => {
      // the light it throws on the ground has no edge: three broad pulls, each fainter than the one within
      if (burning.has(f.object!) && f.mat === Material.ground) { for (const q of f.paths) { const b = bounds(q), wide = Math.min(b.h, 170); for (const [u, v, alpha] of [[1.05, 1.25, 0.5], [0.8, 0.9, 0.55], [0.5, 0.55, 0.55]] as const) s.line([b.cx - b.w * u * 0.5 + wide * v * 0.5, b.cy + 1, b.cx, b.cy, b.cx + b.w * u * 0.5 - wide * v * 0.5, b.cy + 1], wide * v, mix(s.behind(b.cx, b.y1 + 12), hex('#c08a4a'), 0.34 + 0.45 * (1.05 - u)), { dry: -1, alpha, swell: 0, taper: 0 }) } return }
      if (o.kind === 'candle' && f.mat === Material.light) { for (const q of f.paths) { const b = bounds(q), first = b.h > o.box.h * 0.2 && !flames.has(o); if (first) { flames.set(o, b.h); s.line([b.cx, b.y0 + b.h * 0.3, b.cx, b.y1 - b.h * 0.3], b.h * 1.9, night(s, hex('#b9a26d')), { dry: -1, alpha: 0.34, swell: 0, taper: 0 }) } const part = b.h / (flames.get(o) ?? b.h); s.fill(Array.from(q), part > 0.8 ? hex('#cfa25a') : part > 0.45 ? hex('#efdfae') : f.color, { mat: Material.light, detail: 0.8, bulge: f.bulge }); s.hide(q) } return } if (o.kind === 'candle' && f.mat === Material.ground) { for (const q of f.paths) { const b = bounds(q); if (b.h > 6) s.line([b.x0 + b.w * 0.3, b.cy, b.x1 - b.w * 0.3, b.cy], Math.min(b.h * 1.5, 150), night(s, hex('#c4a873')), { dry: -1, alpha: 0.34, swell: 0, taper: 0 }) } return } if (f.mat === Material.shadow) { for (const q of f.paths) if (q.length >= 6) { const b = bounds(q); if (BUILT.has(o.kind) && b.y1 < o.box.y + o.box.h - 8) s.fill(Array.from(q), mix(f.color, DEEP, 0.3), { mat: Material.wall, detail: 0.4 }); else s.shadow(Array.from(q), b.cx, b.cy, Math.max(b.w, 1) * 0.6) } return } for (const q of f.paths) if (q.length >= 6) { const b = bounds(q); if (b.w > 26 && b.h > 8) s.floor(Array.from(q), f.color2 ? mix(f.color, f.color2, 0.5) : f.color) }
    ;(daubed ? s.over : s.fills).push(small.lamps.has(n) ? { ...f, color: mix(f.color, hex('#c9a463'), 0.6) } : f.mat === Material.light && burning.has(f.object!) ? lit(f) : BUILT.has(o.kind) ? heavier(f.mat === Material.wall ? f : whole(f), o, DEEP) : (o.kind === 'guitar' || (f.mat === Material.wood && !KNOWN.has(o.kind))) && (!o.tint || timber(o.tint)) ? browned(whole(f)) : o.kind === 'cup' && !o.tint && f.mat === Material.object ? clay(whole(f)) : weighed(whole(f))); for (const q of f.paths) if (q.length >= 6 && big(q)) s.hide(q) }) }
  order.push(...late)
  // (a loose line that turned out to go round something was no shape to the builder)
  for (const { o, i } of at) if ((o.kind === 'form' || lumpOf(o)) && !own.has(i) && !anew.has(i) && !o.parts.frame && !word.has(o)) { const all = lumpOf(o); anew.add(i); order.push(() => (all ? bulk(s, o, s.keyOf(o), all) : stone(s, o, s.keyOf(o)))) } else if (merged.has(o)) own.add(i)
  for (const i of anew) own.add(i)
  if (daubed) for (const m of masses(s, scene)) s.fill(m.p, m.c, { mat: Material.paint, detail: 0.2 })
  at.sort((a, z) => a.o.z - z.o.z)
  for (const { o, i } of at) { const go = HIGH[o.kind]; if (go && !gone.has(i)) { s.raised = daubed || raised.has(i); go(s, o, s.keyOf(o)); s.raised = daubed } }
  for (const go of order) go()
  const built = s.top
  s.over.push(...base.over.filter((f) => f.object !== undefined && !own.has(f.object)))
  for (const { o, i } of at) if (o.kind === 'figure') { s.raised = daubed || raised.has(i); const p = who.stance(o); cast(s, p.px, p.foot, p.W * 2.4); s.raised = daubed }
  for (const { o, i } of at) { const go = MINE[o.kind]; if (go) { s.raised = daubed || raised.has(i); go(s, o, s.keyOf(o)); s.raised = daubed } }
  const free = (i: number | undefined) => i === undefined || i < 0 || scene.objects[i]!.kind === 'line'
  // walls and roofs that the builder raised anew need no tracing of what was drawn for them
  const replaced = new Set<number>()
  for (const q of scene.strokes) if (q.object >= 0 && ['wall', 'roof', 'side', 'gable'].includes(q.role)) replaced.add(q.raw[0]! * 4096 + q.raw[1]!)
  let string = 0
  for (const l of base.lines) {
    if (l.role === 'detail' && l.from && replaced.has(l.from[0]! * 4096 + l.from[1]!)) continue
    if (free(l.object) || own.has(l.object!) || guests.get(scene.objects[l.object!]!) || silent(l, scene.objects[l.object!])) continue
    const ink = l.role === 'contour' || l.role === 'ink', o = scene.objects[l.object!], S = o && HEAVY.has(o.kind) ? Math.max(o.box.w, o.box.h) : 0, around = S > 0 && l.role === 'contour'
    // of six pale strings four dark ones are left
    if (o?.kind === 'guitar' && l.role === 'detail' && !l.from) { if (++string % 3 !== 2) s.line(l.pts, 1.5, mix(DEEP, hex('#1d1613'), 0.6), { swell: 0.4, taper: 0.2, dry: 0.1, alpha: 0.85, lo: null, hi: built }); continue }
    // a house stands in one broad line of blue, as his people do
    if (o && l.role === 'contour' && BUILT.has(o.kind)) { s.edge(Array.from(l.pts), clamp(Math.max(l.width * 0.95, Math.max(o.box.w, o.box.h) * 0.011), 1.8, 5.6), { from: l.from, closed: l.closed ?? false, swell: 0.6, taper: l.closed ? 0 : 0.25, lo: null, hi: built }); continue }
    // (what nobody here has painted before is held together like a house, only as thin as its own legs allow)
    if (o && l.role === 'contour' && !KNOWN.has(o.kind)) { const b = bounds(l.pts); s.edge(Array.from(l.pts), clamp(Math.max(l.width * 0.9, Math.max(o.box.w, o.box.h) * 0.009), 1.6, Math.min(b.w, b.h) < 26 ? 3 : 5), { from: l.from, closed: l.closed ?? false, swell: 0.6, taper: l.closed ? 0 : 0.25, lo: null, hi: built }); continue }
    // (one long heavy line holds the body; hairs and ribs step back)
    s.line(l.pts, around ? clamp(Math.max(l.width * 1.5, S * 0.013), 1.6, 8) : clamp(l.width * (ink ? 0.8 : 0.7), 1.2, 9), around ? DEEP : ink && toLab(l.color)[0] < 0.5 ? mix(l.color, DEEP, 0.5) : l.color, { from: l.from, closed: l.closed ?? false, swell: around ? 0.8 : 0.5, taper: l.closed ? 0 : 0.45, dry: 0.15, alpha: around ? 0.95 : (l.alpha ?? 1) * (S ? 0.6 : 0.85), lo: null, hi: built })
  }
  for (const o of word) for (const i of o.strokes) s.letters.add(scene.strokes[i]!)
  written(s, scene.strokes.filter((q) => q.thin && q.tool !== 'eraser' && q.role !== 'horizon' && (free(q.object) || word.has(scene.objects[q.object]!))))
  s.rest()
  return s
}
