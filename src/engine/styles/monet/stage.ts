/**
 * What he would have stood in front of. Takes the standard composition and gives it his world: water
 * wherever there is room for it, trees dissolving in the distance, lily pads, reeds. Everything added
 * has a fixed place that never depends on the drawing; it only steps aside where something is drawn.
 */
import { BEASTS } from '../../beasts.ts'
import { chroma, deltaE, lch, lightness, mix, rng, shade } from '../../color.ts'
import type { Look } from '../../style.ts'
import { circle, curve, path } from '../../shapes.ts'
import { Material, type CleanStroke, type Composition, type Fill, type Light, type Line, type Path, type RGB, type Scene } from '../../types.ts'
import { Mark } from './brushes.ts'
import { Place } from './hand.ts'
import { petalsOf, type Plant } from './lines.ts'
import { deepOf } from './pull.ts'
import { baskets, boughs, mend, pane } from './mend.ts'
import { fires } from './fire.ts'
import { dabs, pulled } from './hides.ts'
import { hull, hulls, Ledger, round, type Shape, type Slot } from './kept.ts'
import type { Mode } from './palette.ts'
import { sweep } from './limbs.ts'
import { beings, loneEye } from './people.ts'
import { openAir } from '../../scene/stage.ts'
import { bodily, broadly, dials, slivers, features, inked, lettering, loosely, penned, ripple, rushes, sitter, solidly, spokes, supple, uncoiled, unknown, vapour, wheel, wound, type Unknown } from './things.ts'
import { lilyHand, lone, paintLone, seaUnder, skiff, swirl, type Lone } from './alone.ts'
import { amid, around, boxOf, edgeOf, onRim, paintAt, spans, within, type Four } from './shapes.ts'
import { Touches } from './studio.ts'

export interface Stage {
  place: number
  /** where the far edge of the land or sea lies for the brush */
  horizon: number
  /** the visitor's blue below the horizon may count as water */
  open: boolean
  /** things floating on the water, placed once */
  afloat: Touches
  /** a sun he added himself */
  light: Light | null
  /** boxes of things too high above the water to be mirrored in what lies right under them (hand.ts, HANGS) */
  hang: number[]
  /** where the mirror map has to search (studio.ts), or null where there is no water */
  tide: Tide | null
  /** the visitor's own lines, those that nothing has given a body */
  heroes: Map<Line, Hero>
  /** lines that are the thing itself: tubes and tyres, railings, cables, the legs of a bird */
  rods: Set<Line>
  /** the lights that are left when a puff of steam was taken for the sun */
  lights: Light[] | null
  /** suns in the fog are laid by hand, unless something stands before one of them */
  wetSun: boolean
  /** every flower: its heart and its petals, which are painted by hand (lines.ts) */
  plants: Plant[]
  /** big faces: middle and half sizes, eyes, mouth, nose; twelve numbers each (people.ts) */
  faces: number[]
  /** a sky or a meadow the visitor painted with a broad brush, to be looked through (studio.ts) */
  veil: { uDaub: number[]; uDaubs: number; uBehind: number[]; uRim: number }
}
/** `plain`: drawn in black, so the colours are his to choose. `foot`: the lowest edge of everything drawn close to it; its reflection begins there. `room`: how far the next line usually is. `body`: how thick a body the composer gave it already, as it does with letters. `thread`: a tangle, a coil, a word, painted as the strokes it was drawn with. `on`: it lies on a thing, as a mouth lies on a face. */
export interface Hero { plain: boolean; foot: number; room: number; body?: number; thread?: boolean; on?: boolean; /** a black line on a body, and how broad it wants to be */ mark?: number; /** a letter: how tall the word is */ word?: number }
/** `uWet`: first and last row that hold water, lowest row of the far shore. `uDry`: the box round everything that stands in the water. */
export interface Tide { uWet: number[]; uDry: number[] }
const stages = new WeakMap<Composition, Stage>()
export const stageOf = (c: Composition): Stage | undefined => stages.get(c)

const AIRY = new Set(['sun', 'moon', 'star', 'cloud', 'bird', 'rainbow', 'rain', 'lightning', 'balloon', 'airplane'])
const STANDS = new Set(['tree', 'conifer', 'palm', 'flower', 'figure', 'mushroom', 'umbrella', 'snowman', 'face', 'vase', 'cup', 'candle', ...BEASTS, 'duck', 'snail', 'tent', 'campfire', 'chair', 'table'])
/** solid, and high above the water under it; rain and rainbows hang in the air as well, but they have no body that could be missing in the mirror */
const FLIES = new Set(['bird', 'balloon', 'airplane'])
/** wet, but no water that mirrors anything: rain in the air, wine in a glass */
const POURED = new Set(['rain', 'cup', 'vase', 'candle'])
const spansCircle = (f: Fill, l: Light) => { const p = f.paths[0]; if (!p) return false; let x = 0, y = 0; for (let i = 0; i < p.length; i += 2) { x += p[i]!; y += p[i + 1]! } return Math.hypot((x * 2) / p.length - l.x, (y * 2) / p.length - l.y) < l.r }

const daub = (s: CleanStroke) => (s.role === 'sky' || s.role === 'ground') && !s.thin && s.tool !== 'eraser'

/** Is anything drawn within `r` of this spot? */
function busy(scene: Scene, x: number, y: number, r: number): boolean {
  for (const s of scene.strokes) {
    const b = s.box
    if (s.role === 'horizon' || daub(s) || x < b.x - r || x > b.x + b.w + r || y < b.y - r || y > b.y + b.h + r) continue
    for (let i = 0; i < s.pts.length; i += 2) if (Math.abs(s.pts[i]! - x) < r + s.size / 2 && Math.abs(s.pts[i + 1]! - y) < r + s.size / 2) return true
  }
  return false
}
const inside = (scene: Scene, x: number, y: number, r: number) => scene.objects.some((o) => o.kind !== 'line' && o.kind !== 'water' && x > o.box.x - r && x < o.box.x + o.box.w + r && y > o.box.y - r && y < o.box.y + o.box.h + r)

export function stage(scene: Scene, base: Composition, look: Look, mode: Mode): Composition {
  const role = (r: Parameters<Look['role']>[0]) => look.role(r, scene.night), im = scene.imagination
  // a loose scribble or an empty board gets his most famous view of the period: the pond, the harbour or the winter field
  const eye = loneEye(scene), read = unknown(scene, [...base.fills, ...base.over]), { threads, words, parts } = read, bust = scene.mood === 'abstract' && im > 0.3 ? read.bust : null, loose = !eye && !bust && (scene.mood === 'empty' || scene.mood === 'abstract')
  // a face under a drawn sun, moon or cloud sits in no room: behind it lies the slope of the walk of 1875, his harbour, or the snow
  const airy = scene.mood === 'portrait' && im > 0.3 && !eye && openAir(scene)
  const place = eye || bust ? Place.portrait : airy ? (mode === 'sunrise' ? Place.sea : Place.land) : scene.mood === 'landscape' ? Place.land : scene.mood === 'seascape' ? Place.sea : scene.mood === 'portrait' ? Place.portrait : scene.mood === 'still' ? Place.still : mode === 'sunrise' ? Place.sea : mode === 'haystack' ? Place.land : Place.pond
  /** what he adds arrives little by little as imagination grows: is number k of the crowd here yet? */
  const here = (k: number) => ((k * 0.618034) % 1) < Math.min(1, Math.max(0, (im - 0.28) / 0.5))
  // the lowest puff over a chimney is no sun
  const rings = read.steam.flatMap((s) => (s.loose ?? []).map((k) => scene.strokes[k]!.box)) // steam has no line round it
  if (rings.length) base = { ...base, lines: base.lines.filter((l) => { const [x0, y0, x1, y1] = boxOf({ paths: [l.pts] }); return !rings.some((b) => x0 > b.x - 9 && y0 > b.y - 9 && x1 < b.x + b.w + 9 && y1 < b.y + b.h + 9) }) }
  const wet = new Set(read.steam.flatMap((s) => s.of)), puffed = scene.lights.filter((l) => ![...wet].some((i) => { const { x, y, w, h } = scene.objects[i]!.box; return l.x > x && l.x < x + w && l.y > y && l.y < y + h }))
  const dimmed = puffed.length < scene.lights.length; if (dimmed) scene = { ...scene, lights: puffed }
  // a line stays a line, a dot or a ring becomes something of his (alone.ts)
  const far = mode === 'sunrise' ? 318 : 292, bearers = new Set(parts.values()), single = lone(scene, look, mode, threads, words, far, parts)
  for (const i of single.of) threads.delete(i)
  // what swims lies in the water and not over it: then the far shore is behind it, and the backdrop moves up with the shore
  const swims = scene.mood === 'seascape' ? [...read.bodies.values()].filter((b) => b[3] > scene.horizon - 170 && b[3] < scene.horizon + 24).map((b) => b[3] - Math.max(46, 0.42 * (b[3] - b[1]))) : []
  const horizon = place === Place.pond ? 0 : loose ? (mode === 'sunrise' ? seaUnder(single, far) : far) : airy ? (mode === 'sunrise' ? 548 : 616) : swims.length ? Math.max(200, Math.min(...swims)) : scene.horizon
  if (swims.length) { const up = (y: number) => y + (horizon - scene.horizon) * Math.max(0, Math.min(1, 1 - (y - scene.horizon) / (800 - scene.horizon))); base = { ...base, fills: base.fills.map((f) => (f.object !== undefined || !f.paths.length ? f : { ...f, paths: f.paths.map((p) => p.map((v, i) => (i % 2 ? up(v) : v)) as typeof p), ...(f.grad ? { grad: f.grad.map((v, i) => (i % 2 ? up(v) : v)) as Four } : {}) })) } }
  // backdrop belongs to nothing, so it has no `object`; clouds he paints himself (hand.ts), and his own view replaces the wall of a loose scribble
  // the dark side of a moon is air, not a thing; no flowers in fog or snow
  const bough = boughs(scene, base); if (bough.size) base = { ...base, fills: base.fills.filter((f) => !bough.has(f)), over: base.over.filter((f) => !bough.has(f)), lines: base.lines.filter((l) => !bough.has(l)) }
  let fills = base.fills.filter((f) => (f.object === undefined ? !loose && !airy && f.mat !== Material.cloud && !(mode !== 'giverny' && f.mat === Material.object) : !(f.mat === Material.light && (f.glow ?? 0) < 0.2 && scene.objects[f.object]?.kind === 'moon')))
  // what floats is mirrored and throws no shadow; a stone needs no vein and no window shining in it; a loose line is painted from the line itself, the heart of a flower without its seeds (lines.ts)
  const rushy = [...read.reeds].map((i) => scene.objects[i]!.box), rush = (f: Fill) => { if (!rushy.length || !bodily(f)) return false; const b = boxOf(f); return rushy.some((q) => b[0] > q.x - 14 && b[2] < q.x + q.w + 14 && b[1] > q.y - 14 && b[3] < q.y + q.h + 14) }
  const bodies = new Set([...base.fills, ...base.over].filter(bodily).map((f) => f.object)), keep = (f: Fill) => {
    const o = f.object === undefined ? undefined : scene.objects[f.object], fine = f.detail ?? 0
    if (!o) return true
    if (threads.has(f.object!) || single.of.has(f.object!) || read.gone.has(f) || wet.has(f.object!) || rush(f)) return false
    if (f.mat === Material.shadow) return place !== Place.pond && place !== Place.sea && (!loosely(scene, o) || bodies.has(f.object))
    return !((loosely(scene, o) && !bodily(f) && !bearers.has(f.object!)) || ((o.kind === 'form' || o.kind === 'heart') && fine >= 0.6 && (f.bulge ?? 0) > 0.8) || (o.kind === 'flower' && f.mat === Material.object && f.paths.length > 12 && fine >= 1))
  }
  fills = slivers(dials(supple(mend(fills.filter(keep), scene, look, mode), read, scene.key), scene, read), scene); fills.push(...baskets(scene, fills, base.lines, look), ...read.stout.flatMap(({ of, p, c }) => solidly(p, c, of, scene.key)))
  for (const [i, p] of read.caps) { // the ground of it goes under the body
    const by = read.limbs.get(i)!, at = fills.findIndex((f) => f.object === by && bodily(f)), body = fills.findLast((f) => f.object === by && bodily(f) && f.detail !== 0.7), s = scene.strokes[scene.objects[i]!.strokes[0]!]!, c = s.neutral && body ? shade(body.color, -0.05) : look.tint(s.color)
    fills.splice(at < 0 ? fills.length : at, 0, { type: 'fill', paths: [p], color: c, color2: shade(c, -0.08), grad: [s.box.x, s.box.y, s.box.x + s.box.w, s.box.y + s.box.h], mat: Material.object, object: by, bulge: 0.35, detail: 0.62, flow: { mode: 'contour', force: 0.8 } })
  }
  if (scene.mood === 'landscape') { // the ricks on the meadow come made of meadow (compose.ts), and the brush would lose them in the grass: he builds them of straw
    const flat = (f: Fill) => f.object === undefined && f.flow?.mode === 'angle', rick = (f: Fill) => flat(f) && f.mat === Material.field && f.detail === 0.7, ricks = fills.filter((f) => rick(f) && (f.bulge ?? 0) > 0.5).flatMap((f) => f.paths.map((p) => boxOf({ paths: [p] }))).sort((a, b) => a[3] - b[3])
    if (ricks.length) {
      const at = fills.findIndex((f) => rick(f) || (flat(f) && f.mat === Material.shadow && f.detail === 0.4)), straw = mode === 'giverny' ? mix(role('pollen'), role('wood'), 0.45) : null
      fills = fills.filter((f) => !rick(f) && !(flat(f) && f.mat === Material.shadow && f.detail === 0.4)); fills.splice(Math.max(0, at), 0, ...ricks.flatMap(([x0, , x1, y1]) => stack(scene, look, (x0 + x1) / 2, y1, (x1 - x0) * 1.12, straw)))
    }
  }
  // the ship a mile off must not hang on the beak of what swims here
  if (swims.length) fills = fills.filter((f) => { if (f.object !== undefined || (f.mat !== Material.cloth && f.mat !== Material.wood)) return true; const b = boxOf(f); return b[2] - b[0] > 70 || ![...read.bodies.values()].some((q) => b[2] > q[0] - 170 && b[0] < q[2] + 170) })
  if (bust) fills = sitter(fills, bust, look, scene.night)
  for (const i of read.wheels) { const o = scene.objects[i]!.box, x = o.x + o.w / 2, y = o.y - 6, on = fills.findLast((f) => bodily(f) && f.paths.some((p) => within(p, x, y))); fills.push(...wheel(scene, look, i, on?.color ?? role('wood'))) }
  const dry = (f: Fill): Fill => (f.mat === Material.water && f.object !== undefined && POURED.has(scene.objects[f.object]?.kind ?? '') ? { ...f, mat: Material.object } : f), rainy = base.over.filter(keep).map(dry)
  // a road is brushed toward the point where it vanishes
  const road = (f: Fill): Fill => { if (f.mat !== Material.ground || f.flow?.mode !== 'contour') return f; const [x0, y0, x1, y1] = boxOf(f), p = f.paths[0]!; if (y1 - y0 < 0.6 * (x1 - x0)) return f; let k = 0; for (let i = 2; i < p.length; i += 2) if (p[i + 1]! < p[k + 1]!) k = i; return { ...f, flow: { mode: 'rays', at: [p[k]!, y0 - 30], force: 0.9 } } }
  // under every flower lies its own shade, rust beside blue-green; the petals themselves are strokes (lines.ts, `petals`)
  const bloom = (f: Fill): Fill[] => { if (f.object === undefined || f.mat !== Material.object || scene.objects[f.object]?.kind !== 'flower' || f.flow?.mode === 'swirl') return [f]; if ((f.detail ?? 0) >= 0.88 && f.flow?.mode === 'rays') return []; const back = f.paths.length > 1, green = mode === 'giverny' ? 0.24 : 0 /* in the fog and at dusk a rim of green would be a grey halo */, own = mix(shade(f.color, (back ? -0.12 : -0.09) * (mode === 'giverny' ? 1 : 0.6)), role('fruit'), 0.24), under = back ? mix(own, role('waterDeep'), green) : own; return [{ ...f, color: under, color2: mix(under, role('shadow'), mode === 'giverny' ? 0.32 : 0.05), bulge: 0.2, detail: 0.6 }] }
  // low bushes far off are a darker breath of the meadow, not a row of dots; the leaves of a flower stand in the light
  const tuft = (f: Fill): Fill => { if (f.mat !== Material.foliage || (f.detail ?? 0) < 0.6) return f; const green = (c: RGB, k: number) => mix(c, role('foliageLight'), k), at = (k: number) => ({ color: green(f.color, k), ...(f.color2 ? { color2: green(f.color2, k) } : {}) }); if (f.object !== undefined) return scene.objects[f.object]?.kind === 'flower' ? { ...f, ...at(0.34) } : f; const [, y0, , y1] = boxOf(f); return y1 - y0 < 56 && y0 < scene.horizon + 60 ? { ...f, ...at(0.42), mat: Material.field, detail: 0.4 } : f }
  const plants = petalsOf(scene, [...fills, ...rainy])
  // a curtain is there to close the picture, not to be looked at
  const hush = (f: Fill): Fill => (f.object === undefined && f.mat === Material.cloth ? { ...f, glow: 0.02 /* tells hand.ts a curtain from a coat */, color: mix(f.color, role('wallpaper'), 0.50), ...(f.color2 ? { color2: mix(f.color2, role('wallpaper'), 0.50) } : {}) } : f)
  // a patch of bare brick would be a stain on his sunlit plaster
  const stain = (f: Fill) => f.mat === Material.stone && f.detail === 0.85 && f.object !== undefined && scene.objects[f.object]?.kind === 'house'
  const cloak = (f: Fill): Fill => { if (f.mat !== Material.cloth || f.object === undefined || (scene.mood !== 'portrait' && !bust)) return f; const b = boxOf(f); if (!f.bulge && scene.objects[f.object]?.kind === 'face') return { ...f, detail: 0.2, color: mix(role('skinShade'), role('shadow'), 0.42), color2: mix(role('skinShade'), role('shadow'), 0.58) } /* the lining of a collar lies in the shadow of the neck; in the colour of the coat it was a brown hole on either side */; return b[2] - b[0] > 180 && b[3] - b[1] > 120 ? { ...f, detail: 0.2 } : f }
  fills = fills.filter((f) => !stain(f)).map(cloak).flatMap(bloom).map(dry).map(road).map(tuft).map(hush)
  const afloat = new Touches(); if (bust) features(afloat, scene, bust, look)
  const airOf = mode === 'sunrise' && place !== Place.portrait && place !== Place.still && !airy ? (foot: number) => fogAt(scene, foot, horizon) : () => (c: RGB) => c, { heroes, lines: strokes, bare } = own(scene, base, fills, rainy, look, (c, foot) => airOf(foot)(c), read, new Set([...single.of, ...wet, ...read.wheels, ...read.ripples, ...read.reeds])), written = [...heroes.keys()].map((l) => boxOf({ paths: [l.pts] }))
  for (const s of read.steam) vapour(afloat, scene, look, s, airOf(Math.max(horizon + 90, s.from[1] + 240)), mode === 'sunrise')
  if (read.reeds.size) rushes(afloat, scene, look, read.reeds, (y) => place === Place.sea && y > horizon, airOf(Math.max(...[...read.reeds].map((i) => scene.objects[i]!.box.y + scene.objects[i]!.box.h))))
  for (const i of read.wheels) spokes(afloat, scene, look, i, airOf(scene.objects[i]!.box.y + scene.objects[i]!.box.h))
  for (const i of read.ripples) ripple(afloat, scene, look, i, airOf(scene.objects[i]!.box.y + 40))
  // a gust of wind made of two masts would be lost in his skies: there the lines themselves are painted; under writing the composer adds a flourish, over which nobody has bent a pen
  const flat = (f: Fill): Fill[] => (f.object === undefined ? [f] : f.mat === Material.sky && bare.has(f.object) ? [] : !lettering(scene, f) ? [f] : f.paths.some((p) => { const b = boxOf({ paths: [p] }); return written.some((w) => b[0] < w[2] + 9 && b[2] > w[0] - 9 && b[1] < w[3] + 9 && b[3] > w[1] - 9) }) ? [{ ...f, detail: 0.7 }] : [])
  const dressed = beings(scene, look, fills.flatMap(flat), rainy.flatMap(flat), strokes, (l) => heroes.has(l), afloat, airOf, mode), burnt = candles(afloat, scene, look, [...dressed.fills, ...dressed.over], dressed.lines.filter((l) => !heroes.has(l)), airOf), blaze = fires(afloat, scene, look, [...dressed.fills, ...dressed.over], dressed.lines.filter((l) => !heroes.has(l)), mode), one = pulled(afloat, scene, look, [...dressed.fills, ...dressed.over], dressed.lines.filter((l) => !heroes.has(l)), airOf, mode), still = (fs: Fill[]) => fs.filter((f) => !burnt.has(f) && !blaze.gone.has(f) && !one.gone.has(f)).map((f) => blaze.ground.get(f) ?? one.as.get(f) ?? f), over = still(dressed.over), thin = bars(scene, [...dressed.fills, ...over], dressed.lines), rods = new Set<Line>()
  const dots = dabs(afloat, scene, dressed.lines, airOf, (l) => !heroes.has(l) || !!heroes.get(l)!.on); for (const l of dots) heroes.delete(l)
  const lines = dressed.lines.filter((l) => !dots.has(l) && !burnt.has(l) && !blaze.gone.has(l) && !one.gone.has(l) && !(l.object === bust?.of && l.object !== undefined && !heroes.has(l))).map((l) => { if (!thin.has(l) || heroes.has(l)) return l; const o = scene.objects[l.object!]!, rod = { ...l, color: airOf(o.box.y + o.box.h)(l.color) }; rods.add(rod); return rod })
  fills = still(dressed.fills)
  const sea = { color: mode === 'sunrise' ? mix(role('hillFar'), role('waterDeep'), 0.35) : mix(role('waterLight'), role('water'), 0.7), color2: role('waterDeep'), mat: Material.water, detail: 0.2 } // only the ground under the water; hand.ts mixes the water itself
  if (loose || airy) {
    const H = horizon
    fills.unshift(...(place === Place.pond ? [{ type: 'fill' as const, paths: [], ...sea, grad: [0, 0, 0, 800] as Four }] : [
      { type: 'fill' as const, paths: [], color: role('skyHigh'), color2: role('skyLow'), grad: [0, 0, 0, H] as Four, mat: Material.sky, detail: 0.12 },
      ...(place === Place.sea ? [{ type: 'fill' as const, paths: [path([-20, H, 1020, H, 1020, 820, -20, 820])], ...sea, grad: [0, H, 0, 800] as Four }] : [hills(H, 74, mix(role('hill'), role('snow'), 0.25)), hills(H, 34, role('hill')),
        { type: 'fill' as const, paths: [path([-20, H, 1020, H + 4, 1020, 820, -20, 820])], color: role('groundFar'), color2: role('ground'), grad: [0, H, 0, H + 300] as Four, mat: Material.field, detail: 0.3 }]),
    ]))
  }
  const landAt = fills.findIndex((f) => f.object === undefined && (f.mat === Material.field || f.mat === Material.ground) && spans(f)), rim = landAt < 0 ? () => horizon : edgeOf(fills[landAt]!)
  let shoreAt: ((x: number) => number) | null = place === Place.pond ? () => -100 : place === Place.sea ? () => horizon : null
  if (place === Place.sea) fills = fills.map((f) => (f.mat === Material.water && f.object === undefined && spans(f) ? { ...f, ...sea, grad: [0, horizon, 0, 800] } : f))
  if ((scene.mood === 'landscape' || airy) && im > 0.35 && landAt >= 0) {
    // the lowest thing standing on the ground; the river runs in front of it if there is room
    let low = horizon
    const swims = scene.objects.map((o, i) => (o.kind === 'duck' ? fills.filter((f) => f.object === i && f.mat === Material.water) : [])) // the pool a duck brings with it
    scene.objects.forEach((o, i) => { if (!AIRY.has(o.kind) && !swims[i]!.length && o.box.y + o.box.h > horizon) low = Math.max(low, o.box.y + o.box.h) })
    // the ring of stones lies lower than what was drawn, and no fire burns in a pond
    for (const f of fills) if (f.object !== undefined && f.mat !== Material.shadow && scene.objects[f.object]?.kind === 'campfire') low = Math.max(low, boxOf(f)[3])
    scene.strokes.forEach((s) => { if (s.object < 0 && s.role !== 'horizon' && s.box.y + s.box.h > horizon) low = Math.max(low, s.box.y + s.box.h + s.size / 2) })
    const pools = swims.flatMap((w, i) => (w.length ? [{ i, w, y: Math.min(...w.map((f) => boxOf(f)[1])) }] : [])), far = Math.min(...pools.map((q) => q.y)), tight = pools.length > 0 && low + 20 > far + 14 // something stands lower than the duck swims: then its own pool has to do
    const y = Math.max(low + 34, horizon + 46, pools.length && !tight ? Math.max(horizon + 24, far) : 0), wet = tight || scene.objects.some((o) => o.kind === 'water') || scene.strokes.some((s) => daub(s) && s.role === 'ground') // a drawn pond is water enough, a painted meadow stays a meadow
    if (pools.length && !tight && !scene.objects.some((o) => o.kind === 'water')) { // one water: the duck sits in his pond, and in the snow in a hole that the ice has left
      const own = new Set(pools.flatMap((q) => q.w)), river = mode !== 'haystack' && im > 0.45 && 800 - y > 120
      if (river || mode === 'haystack') {
        const bed = new Set(fills.filter((f, i) => f.object !== undefined && f.mat === Material.ground && own.has(fills[i + 1]!)))
        fills = fills.flatMap((f) => { if (bed.has(f)) return []; if (!own.has(f)) return [f]; if (f.detail === 0.7) return [river ? { ...f, ...sea, detail: 0.2, object: undefined } : f]; const q = pools.find((k) => k.w[0] === f); return q && !river ? [hole(afloat, scene, look, q.i, f, fills)] : [] })
      }
    }
    if (mode !== 'haystack' && !wet && im > 0.45 && 800 - y > 120) {
      const bank = shoreAt = (x) => y + 10 * Math.sin(x * 0.0062 + 0.6) + 5 * Math.sin(x * 0.021 + 2) + (x - 500) * 0.012
      const edge: number[] = []
      for (let x = -20; x <= 1020; x += 26) edge.push(x, bank(x))
      // over every layer of ground, under the tufts that stand in the near corners and under everything drawn
      const near = fills.filter((f, i) => { if (f.object !== undefined || i <= landAt) return false; const [x0, y0, x1] = boxOf(f); return f.mat !== Material.shadow && x1 - x0 < 640 && y0 > y + 30 })
      fills = fills.filter((f, i) => !near.includes(f) && !(i > landAt && f.object === undefined && f.mat === Material.shadow && boxOf(f)[1] > y)) // nor the shade of a tuft that the river took
      fills.splice(lastGround(fills) + 1, 0, { type: 'fill', paths: [path([...edge, 1020, 820, -20, 820])], ...sea, grad: [0, y, 0, 800] }, ...near)
    }
    const taken = cover(fills.filter((f) => f.object !== undefined)); fills.splice(landAt + 1, 0, ...trees(afloat, scene, look, mode, rim, here, (x, y) => !taken(x, y) && !busy(scene, x, y, 5), mode === 'giverny' && (scene.objects.some((o) => o.kind === 'snowman') || (lightness(fills[landAt]!.color) > 0.80 && chroma(fills[landAt]!.color) < 0.045))))
  }
  const rnd = rng(scene.seed + 31)
  let light: Light | null = null, wetSun = false
  if (mode === 'haystack' && loose) for (const { x, foot, w, c } of [...single.stacks].sort((a, b) => a.foot - b.foot)) {
    fills.push(...stack(scene, look, x, foot, w, c))
    crust(afloat, scene, look, x, foot, w, () => false)
  }
  if (mode === 'haystack' && place === Place.land && im > 0.35 && landAt >= 0) {
    for (const [x, down, w] of scene.mood === 'empty' ? [[772, 128, 128], [372, 268, 372]] as const : [[846, 74, 150], [150, 60, 116], [560, 40, 84]] as const) {
      const foot = rim(x) + down
      if (scene.mood !== 'empty' && (inside(scene, x, foot - w * 0.35, w * 0.62) || busy(scene, x, foot - w * 0.35, w * 0.6) || single.stacks.some((q) => Math.abs(q.x - x) < (q.w + w) * 0.62 && Math.abs(q.foot - foot) < q.w * 0.8))) continue
      const across = (f: Fill) => f.object !== undefined && (f.mat === Material.ground || f.mat === Material.field) && boxOf(f)[0] <= 0 && boxOf(f)[2] >= 1000 // ground under some thing, from edge to edge: it lies under the stack, not over it
      const made = stack(scene, look, x, foot, w), [sx0, sy0, sx1, sy1] = made.map(boxOf).reduce((a, b) => [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])])
      // the shadow a castle throws lies on the snow, not over the stack that stands there
      const cast = fills.filter((f) => { if (f.mat !== Material.shadow || f.object === undefined || (f.detail ?? 0) > 0.6) return false; const [x0, y0, x1, y1] = boxOf(f); return x0 < sx1 && x1 > sx0 && y0 < sy1 && y1 > sy0 })
      if (cast.length) fills = fills.filter((f) => !cast.includes(f))
      fills.splice(Math.max(lastGround(fills), fills.findLastIndex(across)) + 1, 0, ...cast, ...made)
      crust(afloat, scene, look, x, foot, w, cover(fills.filter((f) => f.object !== undefined && !across(f))))
      if (scene.mood !== 'empty') break
    }
  }
  if (mode === 'haystack' && (loose || airy) && im > 0.35) { const taken = cover(fills); woods(afloat, scene, look, rim, (x, y) => !taken(x, y) && !busy(scene, x, y, 9)) }
  if (single.sun) {
    const { x, y, r, c, kind } = single.sun
    light = { x, y, r, kind }
    fills.splice(fills.findLastIndex((f) => f.object === undefined && f.mat === Material.sky) + 1, 0, { type: 'fill', paths: [circle(x, y, r)], color: c ?? role(kind === 'moon' ? 'moon' : 'sun'), mat: Material.light, glow: 1, detail: 0.9 })
  }
  if (mode === 'sunrise') {
    const outdoors = place === Place.sea || place === Place.land
    // the one pure orange of that morning is the sun: a pot nobody has given a colour stands indoors in clay, not in the sun's colour
    const pots = outdoors || scene.night > 0.5 ? null : new Set(scene.objects.flatMap((o, i) => ((o.kind === 'vase' || o.kind === 'cup') && o.strokes.every((k) => scene.strokes[k]!.neutral) ? [i] : [])))
    if (pots?.size) { const haze = role('skyLow'), pale = lightness(haze), clay = (c: RGB): RGB => { const strong = chroma(c); return strong > 0.05 ? mix(c, shade(haze, lightness(c) - pale), 0.62 * (1 - 0.05 / strong)) : c }; fills = fills.map((f) => (f.object !== undefined && pots.has(f.object) && f.mat === Material.object ? { ...f, color: clay(f.color), ...(f.color2 ? { color2: clay(f.color2) } : {}) } : f)) }
    if (outdoors) fills = fills.map((f) => (f.mat === Material.light && scene.lights.some((l) => l.kind === 'sun' && spansCircle(f, l)) ? { ...f, color: mix(f.color, role('sun'), 0.75), color2: role('sun') } : airy && f.object !== undefined && !AIRY.has(scene.objects[f.object]?.kind ?? '') ? f : fog(f, scene, horizon)))
    if (!single.sun && outdoors && im > 0.3 && scene.night < 0.5 && !scene.lights.some((l) => l.kind === 'sun')) {
      const y = Math.max(90, horizon * 0.60), solid = cover([...fills, ...over]), x = [318, 690, 170, 480, 850].find((x) => !inside(scene, x, y, 40) && !busy(scene, x, y, 40) && ![0, 1, 2, 3, 4, 5, 6, 7].some((k) => solid(x + 52 * Math.cos(k * 0.785), y + 52 * Math.sin(k * 0.785))))
      if (x !== undefined) {
        light = { x, y, r: 19, kind: 'sun' }
        let at = 0 // over every layer of air, under everything else
        while (fills[at + 1]?.mat === Material.sky && fills[at + 1]!.object === undefined) at++
        fills.splice(at + 1, 0, { type: 'fill', paths: [circle(x, y, 19)], color: role('sun'), mat: Material.light, glow: 1, detail: 0.9 })
      }
    }
    const suns = [...scene.lights.filter((l) => l.kind === 'sun'), ...(light?.kind === 'sun' ? [light] : [])], veiled = cover([...fills, ...over].filter((f) => f.mat !== Material.light && f.mat !== Material.sky))
    if (outdoors && !suns.some((l) => [0, 1, 2, 3, 4, 5, 6].some((k) => veiled(l.x + (k ? l.r * 0.8 * Math.cos(k) : 0), l.y + (k ? l.r * 0.8 * Math.sin(k) : 0))))) for (const l of suns) { // one round wet stroke and a lighter turn inside it
      wetSun = true
      afloat.from(scene.seed + 41); const own = l === light ? single.sun?.c : undefined, c = mix(own ?? role('sun'), role('fruit'), own ? 0 : 0.10), warm = own ? shade(own, -0.05) : role('fruit') // a yellow pencil makes a yellow sun, to its rim
      afloat.put({ x: l.x, y: l.y, len: l.r * 2.24, wid: l.r * 2.18, ang: -0.7, brush: Mark.disc, c, c2: mix(own ?? role('sun'), role('sunGlow'), own ? 0.2 : 0.45), dry: 0, height: 0.6 })
      if (l.r > 26) swirl(afloat, scene.seed + 43, l, c, mix(role('sunGlow'), own ?? role('sunGlow'), 0.5), warm, mix(role('hillFar'), role('skyLow'), 0.4))
    }
    if (outdoors) harbour(afloat, scene, look, horizon, shoreAt, light, im, wetness(fills), single.sun?.c ?? role('sun'))
  }
  // a star does not set: a big one drawn low hangs whole in front of land and water
  const low = (f: Fill) => f.mat === Material.light && f.object !== undefined && scene.objects[f.object]?.kind === 'star' && scene.objects[f.object]!.box.y + scene.objects[f.object]!.box.h * 0.85 > horizon && place !== Place.pond
  if (fills.some(low)) fills = [...fills.filter((f) => !low(f)), ...fills.filter(low)]
  const comp: Composition = { ...base, fills: broadly(fills, scene), lines, over: broadly(over, scene) }
  if (shoreAt && place !== Place.sea && mode === 'giverny' && im > 0.3) lilies(afloat, scene, fills, look, shoreAt, place === Place.pond, rnd, here, single)
  paintLone(afloat, scene, look, single, airOf)
  if (mode === 'giverny' && place === Place.land && im > 0.35 && scene.night < 0.5) poppies(afloat, scene, fills, look, horizon, shoreAt ? shoreAt(500) - 4 : 806, here)
  stages.set(comp, { heroes, rods, plants, wetSun, lights: dimmed ? puffed : null, faces: dressed.faces, veil: veil(scene, fills, look, horizon), place, horizon, open: place === Place.land || place === Place.sea, afloat, light, tide: tide(scene, [...fills, ...over], shoreAt, place === Place.land || place === Place.sea, horizon), hang: place === Place.land || place === Place.sea ? overhangs(scene, [...fills, ...over]) : [] })
  return comp
}

function tide(scene: Scene, fills: Fill[], shoreAt: ((x: number) => number) | null, open: boolean, horizon: number): Tide | null {
  const first = fills.findIndex((f) => f.mat === Material.water), broad = scene.strokes.filter((s) => !s.thin && s.tool !== 'eraser'), wet = [900, -100, -100], dry: Four = [2000, 2000, -2000, -2000]
  const grow = (b: Four) => { dry[0] = Math.min(dry[0], b[0] - 4); dry[1] = Math.min(dry[1], b[1] - 4); dry[2] = Math.max(dry[2], b[2] + 4); dry[3] = Math.max(dry[3], b[3] + 4) }
  for (let x = 0; shoreAt && x <= 1000; x += 25) wet[2] = Math.max(wet[2]!, shoreAt(x))
  for (const f of fills) if (f.mat === Material.water) { const [, y0, , y1] = f.paths.length ? boxOf(f) : [0, -100, 0, 900]; wet[0] = Math.min(wet[0]!, y0); wet[1] = Math.max(wet[1]!, y1); if (f.object !== undefined) wet[2] = 900 } // a lake he found on the board has shores of its own
  if (open && broad.length) { wet[0] = Math.min(wet[0]!, horizon); wet[1] = wet[2] = 900 } else for (const s of broad) grow([s.box.x - s.size, s.box.y - s.size, s.box.x + s.box.w + s.size, s.box.y + s.box.h + s.size])
  if (wet[1]! < 0) return null
  fills.forEach((f, i) => { if (i > first && f.mat !== Material.water && f.paths.length) { const b = boxOf(f); if (b[3] > wet[0]! - 10) grow(b) } })
  return { uWet: wet, uDry: dry }
}

/** the last layer of backdrop: whatever comes after it was drawn, or is the shadow of something drawn */
const lastGround = (fills: Fill[]) => { let at = -1; fills.forEach((f, i) => { if (f.object === undefined && f.mat !== Material.shadow && f.mat !== Material.water) at = i }); return at }
/** How low the water must begin before it shows a thing: a tree is mirrored only from its foot, a boat from anywhere along its hull, a bird never. */
function overhangs(scene: Scene, fills: Fill[]): number[] {
  const out: number[] = []
  scene.objects.forEach((o, i) => {
    const stands = STANDS.has(o.kind)
    if ((!stands && !FLIES.has(o.kind)) || out.length >= 64) return
    const own = fills.filter((f) => f.object === i && f.mat !== Material.shadow && f.paths.length).map(boxOf)
    if (own.length) { const y0 = Math.min(...own.map((b) => b[1])), foot = o.box.y + o.box.h; out.push(Math.min(...own.map((b) => b[0])) - 3, Math.max(...own.map((b) => b[2])) + 3, y0 - 3, stands ? foot - (foot - y0) * 0.12 : -Math.max(...own.map((b) => b[3])) - 3) }
  })
  return out
}

/** An outline lies on the edge of something, a bar stands free in the air: of the first he wants to know nothing, the second is all there is of a bicycle. */
const DRAWN_AIR = new Set(['sun', 'moon', 'star', 'rain', 'lightning', 'rainbow', 'cloud', 'water', 'grass', 'path', 'line', 'form', 'mass', 'heart', 'hill', 'mountain']), LIVING = new Set<string>([...BEASTS, 'duck', 'snail', 'face', 'figure', 'eye', 'fish', 'butterfly', 'snowman'])
function bars(scene: Scene, fills: Fill[], lines: Line[]): Set<Line> {
  const out = new Set<Line>(), of = new Map<number, { p: Fill['paths'][number]; b: Four }[]>()
  for (const f of fills) if (f.object !== undefined && ![Material.shadow, Material.water, Material.sky, Material.ground, Material.field, Material.light].includes(f.mat as 1)) { const l = of.get(f.object) ?? []; if (!l.length) of.set(f.object, l); for (const p of f.paths) l.push({ p, b: boxOf({ paths: [p] }) }) }
  for (const l of lines) {
    const kind = l.object === undefined ? undefined : scene.objects[l.object]?.kind
    if (!kind || l.role === 'guide' || l.role === 'ink' || DRAWN_AIR.has(kind) || (LIVING.has(kind) && l.role !== 'contour')) continue
    const own = of.get(l.object!) ?? [], n = l.pts.length >> 1, d = l.width / 2 + 3, many = Math.min(11, Math.max(5, n))
    let on = 0
    for (let k = 0; k < many && on < many * 0.4; k++) { // points between the corners too: a tube is drawn from two
      const u = ((k + 0.5) / many) * (n - 1), i = Math.min(Math.floor(u), n - 2), q = u - i, x = l.pts[i * 2]! + ((l.pts[i * 2 + 2] ?? l.pts[i * 2]!) - l.pts[i * 2]!) * q, y = l.pts[i * 2 + 1]! + ((l.pts[i * 2 + 3] ?? l.pts[i * 2 + 1]!) - l.pts[i * 2 + 1]!) * q
      if (own.some(({ p, b }) => x > b[0] - d && x < b[2] + d && y > b[1] - d && y < b[3] + d && around(p, x, y, d))) on++
    }
    if (on < many * 0.4) out.add(l)
  }
  return out
}

/** A cell of the sheet and the eight round it. */
const AROUND = [0, -1, 1, -4096, 4096, -4097, -4095, 4095, 4097]

/** a shape a stroke may run over, and what is known of the strokes: who carries one, and which stretches of one lie on whom */
type Made = Shape & { f: Fill }
const carriers = new Ledger<Made, Slot<Made> | null>(7), stretches = new Ledger<Made, { pts: Path; far: number; on: Slot<Made> }[]>(0)
/** Where nothing solid was made of a stroke, the stroke itself has to carry the picture: take it as it was drawn. */
function own(scene: Scene, base: Composition, fills: Fill[], over: Fill[], look: Look, air: (c: RGB, foot: number) => RGB, { threads, parts, limbs, caps, scrawls, rods, bust }: Unknown, replaced: Set<number>) {
  const heroes = new Map<Line, Hero>(), made = [...fills, ...over].filter((f) => f.object !== undefined && ![Material.shadow, Material.water, Material.sky, Material.ground, Material.field].includes(f.mat as 1)).map((f): Made => { const paths = hulls(f.paths); return { f, b: round(paths), paths, tag: `${f.mat} ${f.bulge ?? 0}` } }).reverse(), solid = new Set(made.map((m) => m.f.object)), written = new Set(made.filter((m) => inked(scene, m.f)).map((m) => m.f.object))
  // a body may belong to another stroke than the ones that shut it in, so ask the place and not the name
  const at = (b: Four, x: number, y: number) => x > b[0] - 7 && x < b[2] + 7 && y > b[1] - 7 && y < b[3] + 7
  carriers.open(made); stretches.open(made)
  const carrier = (s: CleanStroke) => carriers.ask(s, () => {
    const m = 14, n = s.pts.length >> 1, by: Slot<Made>[] = [], close = carriers.near(s) // on a full board only a few of a thousand shapes lie where the stroke runs
    for (let k = 0; k < m; k++) { const i = Math.round((k / (m - 1)) * (n - 1)) * 2, x = s.pts[i]!, y = s.pts[i + 1]!, q = close.find(({ at: { b, paths } }) => at(b, x, y) && paths.some((r) => at(r.b, x, y) && around(r.p, x, y, 6))); if (q) by.push(q) }
    return by.length > m * 0.6 ? by[by.length >> 1]! : null
  })?.at.f
  const mine: { l: Line; plain: boolean; b: Four; body?: number; thread?: boolean; on?: boolean; mark?: number }[] = [], bare = new Set<number>()
  /** black on a body is its own colour in deep shade, as far from it as a line on water is from the water: the hands of a clock have to be read */
  const inkOn = (c: RGB) => shade(deepOf(c, look.role('shadow', scene.night)), -0.065)
  const slight = ({ b: [a, b, c, d] }: Made) => Math.min(c - a, d - b)
  /** the stretches of a stroke that run across a body. Along its rim two colours meet, and that is all there is of an outline */
  const crossing = (s: CleanStroke) => stretches.ask(s, () => {
    const p = s.pts, dot = Math.max(s.box.w, s.box.h) < 14, out: { pts: Path; far: number; on: Slot<Made> }[] = [], close = stretches.near(s).filter(({ at: { f } }) => f.mat === Material.object || f.mat === Material.skin || f.mat === Material.foliage), bodies = close.filter((q) => (q.at.f.bulge ?? 0) > 0), flats = close.filter((q) => !(q.at.f.bulge ?? 0))
    let run: number[] = [], under: Slot<Made> | undefined
    const end = () => {
      let far = 0; for (let k = 2; k < run.length; k += 2) far += Math.hypot(run[k]! - run[k - 2]!, run[k + 1]! - run[k - 1]!)
      if (under && (dot || far > 18)) out.push({ pts: path(run), far, on: under })
      run = []; under = undefined
    }
    for (let k = 0; k < p.length; k += 2) {
      const x = p[k]!, y = p[k + 1]!, body = bodies.find(({ at: { b, paths } }) => paths.some((r) => x > r.b[0] && x < r.b[2] && y > r.b[1] && y < r.b[3] && amid(r.p, x, y, dot ? 2 : Math.max(10, Math.min(22, 0.05 * Math.min(b[2] - b[0], b[3] - b[1])))))), rim = !dot && body && flats.some(({ at: { paths } }) => paths.some((r) => at(r.b, x, y) && onRim(r.p, x, y, 6)))
      if (body && !rim) { run.push(x, y); under ??= close.find(({ at: { paths } }) => paths.some((r) => within(r.p, x, y))) ?? body } else end()
    }
    end()
    return out
  })
  const across = (s: CleanStroke, i?: number) => {
    if (bust && (s.pts === bust.face || s.pts === bust.heard || Math.hypot(s.box.x + s.box.w / 2 - bust.eye[0], s.box.y + s.box.h / 2 - bust.eye[1]) < 16)) return // laid by hand (things.ts)
    if (bust && bust.locks.includes(s.pts)) { mine.push({ l: { ...thread(s, i), color: s.neutral ? shade(look.role('hair', scene.night), -0.06) : shade(mix(look.role('hair', scene.night), look.tint(s.color), 0.75), -0.05) }, plain: false, b: boxOf({ paths: [s.pts] }), on: true, body: 2.4 }); return } // a lock of hair
    const dot = Math.max(s.box.w, s.box.h) < 14, lips = bust && s.box.w > 1.5 * s.box.h && s.box.y > bust.eye[1] + 60
    for (const { pts, on: { at: under } } of crossing(s)) {
      const c = paintAt(under.f, pts[0]!, pts[1]!), own = lips ? mix(look.role('lip', scene.night), look.role('shadow', scene.night), 0.30) : look.tint(s.color)
      mine.push({ l: { pts, width: lips ? s.size * 1.6 : s.size, color: s.neutral && !lips ? inkOn(c) : own, closed: false, role: 'ink', ...(i === undefined ? {} : { object: i }) }, plain: s.neutral, b: hull(pts), on: true, ...(s.neutral && !lips && !dot ? { mark: Math.max(7, Math.min(22, 0.055 * slight(under))) } : {}) })
    }
  }
  /** how tall the letters of a word are (scene/writing.ts has read it) */
  const heights = new Map<number, number>(), tall = (word: number) => { let h = heights.get(word); if (h === undefined) { h = Math.max(...scene.objects.map((o) => (o.parts.word?.[0] === word ? o.box.h : 0))); heights.set(word, h) } return h }
  const thread = (s: CleanStroke, i?: number): Line => { const end = uncoiled(s) /* a snail's shell has an end */, cut = <T extends { slice(a: number, b: number): unknown }>(p: T, by: number) => (end ? p.slice(0, end * by) : p) as T; return { pts: cut(s.pts, 2), from: cut(s.raw, 2), press: cut(s.press, 1), width: s.size, color: air(look.tint(s.color), s.box.y + s.box.h), closed: s.closed && !end && !wound(s), role: 'ink', ...(i === undefined ? {} : { object: i }) } }
  scene.objects.forEach((o, i) => {
    const loose = loosely(scene, o)
    if (replaced.has(i)) { bare.add(i); return }
    if (parts.has(i)) { for (const k of o.strokes) if (scene.strokes[k]!.thin) across(scene.strokes[k]!, i); return }
    if (limbs.has(i)) { // it grows out of a thing: a stroke of the same paint
      bare.add(i)
      if (caps.has(i)) return
      const scrawl = scrawls.get(i); if (scrawl) { const s = scene.strokes[o.strokes[0]!]!; mine.push({ l: { pts: scrawl, width: s.size, color: air(look.tint(s.color), s.box.y + s.box.h), closed: false, role: 'ink', object: i }, plain: s.neutral, b: boxOf({ paths: [scrawl] }), on: true, body: 1.2 }); return }
      const f = made.findLast((m) => m.f.object === limbs.get(i))?.f, ends = o.strokes.flatMap((k) => { const p = scene.strokes[k]!.pts; return [[p[0]!, p[1]!], [p[p.length - 2]!, p[p.length - 1]!]] as const }), trunk = made.reduce<{ f: Fill; g: number } | undefined>((a, { f: q, b }) => { const g = Math.min(b[2] - b[0], b[3] - b[1]); return q.mat === Material.object && (q.bulge ?? 0) > 0 && (q.detail ?? 1) < 0.5 && (!a || g > a.g + 4) && (q.object === limbs.get(i) || ends.some(([x, y]) => x > b[0] - 22 && x < b[2] + 22 && y > b[1] - 22 && y < b[3] + 22 && around(q.paths[0]!, x, y, 22))) ? { f: q, g } : a }, undefined)?.f, hangs = trunk && o.box.y + o.box.h / 2 > (boxOf(trunk)[1] + boxOf(trunk)[3]) / 2 // a strap, a leg is of one stuff with its body; what stands on it, a candle, has a colour of its own
      for (const k of o.strokes) { const s = scene.strokes[k]!, rod = rods.get(i), c = !s.neutral ? look.tint(s.color) : hangs ? shade(trunk!.color, scene.night < 0.5 ? Math.max(-0.20, 0.42 - lightness(trunk!.color)) : -0.05) : rod ? shade(rod, scene.night < 0.5 && lightness(rod) > 0.44 ? 0.37 - lightness(rod) : -0.04) : f ? shade(f.color, -0.07) : look.tint(s.color); mine.push({ l: { ...thread(s, i), color: air(c, s.box.y + s.box.h) }, plain: s.neutral, b: boxOf({ paths: [s.pts] }), on: true, body: rod ? 2.1 : 1.4, ...(rod || f ? { mark: rod ? 18 : 11 } : {}) }) }
      return
    }
    if (threads.has(i)) {
      bare.add(i)
      for (const k of o.strokes) { const s = scene.strokes[k]!; mine.push({ l: thread(s, i), plain: s.neutral, b: boxOf({ paths: [s.pts] }), thread: true }) }
      return
    }
    if (!loose && ((solid.has(i) && !written.has(i)) || AIRY.has(o.kind) || ['water', 'grass', 'path'].includes(o.kind))) return
    if (loose && !solid.has(i)) bare.add(i)
    for (const k of o.strokes) {
      const s = scene.strokes[k]!, f = s.thin ? carrier(s) : undefined, letter = !!f && inked(scene, f)
      if (!s.thin || (f && !letter)) continue
      bare.add(i)
      const m = (s.pts.length >> 2) * 2, thick = letter ? Math.max(...f!.paths.map((p) => { let a = 0, r = 0; for (let q = 0, w = p.length - 2; q < p.length; w = q, q += 2) { a += p[w]! * p[q + 1]! - p[q]! * p[w + 1]!; r += Math.hypot(p[q]! - p[w]!, p[q + 1]! - p[w + 1]!) } return Math.abs(a) / Math.max(r, 1) })) : undefined
      mine.push({ l: { pts: s.pts, from: s.raw, press: s.press, width: s.size, color: letter ? air(paintAt(f!, s.pts[m]!, s.pts[m + 1]!), s.box.y + s.box.h) : look.tint(s.color), closed: s.closed, role: 'ink', object: i }, plain: s.neutral && !letter, b: boxOf({ paths: [s.pts] }), ...(thick ? { body: thick } : {}) })
    }
  })
  const owners = new Set(parts.values()), lines = base.lines.filter((l) => l.object === undefined || !(bare.has(l.object) || ((parts.has(l.object) || owners.has(l.object)) && !l.closed)))
  for (const l of [...lines]) if (l.role === 'ink' && l.object === undefined) {
    const s = scene.mood === 'abstract' ? scene.strokes.find((q) => q.object < 0 && q.thin && Math.hypot(q.pts[0]! - l.pts[0]!, q.pts[1]! - l.pts[1]!) < 2) : undefined
    if (s) { lines.splice(lines.indexOf(l), 1); const f = carrier(s); if (f && bodily(f) && !penned(f)) across(s); else mine.push({ l: thread(s), plain: s.neutral, b: boxOf({ paths: [s.pts] }), thread: true }) } // the stroke under the pen is painted as it will be once it is lifted
    else mine.push({ l, plain: chroma(l.color) < 0.06, b: boxOf({ paths: [l.pts] }) })
  }
  // the cables of a bridge hang free in the air: nothing but the line itself could carry them
  for (const l of lines) if (l.role === 'contour' && l.object !== undefined && scene.objects[l.object]?.kind === 'bridge' && l.width > 5 && l.pts.length > 9) { const n = l.pts.length >> 1, free = [0.2, 0.4, 0.6, 0.8].filter((u) => { const k = Math.round(u * (n - 1)) * 2, x = l.pts[k]!, y = l.pts[k + 1]!; return !made.some(({ b, paths }) => at(b, x, y) && paths.some((r) => at(r.b, x, y) && around(r.p, x, y, 7))) }).length; if (free > 2) mine.push({ l, plain: true, b: boxOf({ paths: [l.pts] }), body: 6 }) }
  // every line leaves dots a dozen units apart, and measures how far it is from them to the next line or the next turn of its own
  const dots: number[][] = mine.map(({ l }) => { const d: number[] = []; for (let i = 0; i < l.pts.length; i += 4) d.push(l.pts[i]!, l.pts[i + 1]!); return d }), crowd = dots.reduce((a, d) => a + d.length, 0) > 2600 ? 3 : 1
  // nothing farther than 99 counts, so only the cells round a dot are asked; a cell packed full answers with a sample
  const cells = new Map<number, number[]>(), cell = (x: number, y: number) => Math.floor(y / 100) * 4096 + Math.floor(x / 100), share = Math.max(8, Math.min(400, 12000 / Math.max(dots.length, 1)))
  dots.forEach((e, j) => { for (let q = 0; q < e.length; q += 2) { const c = cell(e[q]!, e[q + 1]!), l = cells.get(c); if (l) l.push(j, q); else cells.set(c, [j, q]) } })
  const roomOf = (k: number) => {
    const d = dots[k]!, gaps: number[] = [], every = 2 * Math.max(crowd, Math.ceil(d.length / 2 / share))
    for (let i = 0; i < d.length; i += every) {
      const x = d[i]!, y = d[i + 1]!, here = cell(x, y)
      let best = 99
      for (const c of AROUND) { const l = cells.get(here + c); if (!l) continue; for (let m = 0, hop = 2 * Math.max(1, Math.ceil(l.length / 1200)); m < l.length; m += hop) { const e = dots[l[m]!]!, q = l[m + 1]!, dx = e[q]! - x, dy = e[q + 1]! - y; if (dx < best && dx > -best && dy < best && dy > -best && (l[m] !== k || Math.abs(q - i) > 8)) best = Math.min(best, Math.hypot(dx, dy)) } }
      gaps.push(best)
    }
    return gaps.sort((a, b) => a - b)[Math.floor(gaps.length * 0.4)] ?? 99
  }
  // letters of one word, the parts of one car: whatever stands close together is mirrored from one foot
  const had = new Set(lines), many = mine.length, boxes = new Float64Array(many * 4)
  mine.forEach(({ b }, k) => boxes.set(b, k * 4))
  const lowest = mine.reduce((a, { b }) => Math.max(a, b[3]), 0) - 0.5
  for (const [k, a] of mine.entries()) {
    let foot = a.b[3], [x0, y0, x1, y1] = a.b
    for (let more = true, pass = 0; more && pass < 64; pass++) {
      more = false
      for (let q = 0; q < many * 4 && foot < lowest; q += 4) { // nothing lies lower than the lowest
        const low = boxes[q + 3]!
        if (low > foot + 0.5 && boxes[q]! < x1 + 40 && boxes[q + 2]! > x0 - 40 && boxes[q + 1]! < y1 + 40 && low > y0 - 40) { x0 = Math.min(x0, boxes[q]!); y0 = Math.min(y0, boxes[q + 1]!); x1 = Math.max(x1, boxes[q + 2]!); y1 = Math.max(y1, low); foot = y1; more = true }
      }
    }
    const said = a.l.object === undefined ? undefined : scene.objects[a.l.object]?.parts.word?.[0]
    heroes.set(a.l, { plain: a.plain, foot, room: roomOf(k), ...(said === undefined ? {} : { word: tall(said) }), ...(a.body ? { body: a.body } : {}), ...(a.thread ? { thread: true } : {}), ...(a.on ? { on: true } : {}), ...(a.mark ? { mark: a.mark } : {}) })
    if (!had.has(a.l)) { had.add(a.l); lines.push(a.l) }
  }
  return { heroes, lines, bare }
}

/** A sky or a field laid in with a broad brush: compose.ts has mixed its colour into ours already, so say which colours to look through and what is behind them. */
function veil(scene: Scene, fills: Fill[], look: Look, horizon: number): Stage['veil'] {
  const seen: { c: RGB; k: number }[] = []
  for (const s of scene.strokes) if (daub(s)) { const c = look.tint(s.color); if (seen.length < 6 && !seen.some((q) => deltaE(q.c, c) < 0.01)) seen.push({ c, k: s.role === 'sky' ? 0 : 1 }) }
  const behind = (y: number, ok: (m: number) => boolean): RGB => { for (let i = fills.length - 1; i >= 0; i--) { const f = fills[i]!; if (f.object === undefined && ok(f.mat) && spans(f) && (!f.paths.length || f.paths.some((p) => within(p, 500, y)))) return paintAt(f, 500, y) } return look.role(y < horizon ? 'skyLow' : 'ground', scene.night) }
  const sky = (m: number) => m === Material.sky, land = (m: number) => m === Material.field || m === Material.ground
  return { uDaub: [...seen.flatMap((q) => [...q.c, q.k]), ...Array<number>(24 - seen.length * 4).fill(0)], uDaubs: seen.length, uRim: horizon, uBehind: seen.length ? [behind(1, sky), behind(horizon / 2, sky), behind(horizon - 1, sky), behind(horizon + 24, land), behind((horizon + 800) / 2, land), behind(799, land)].flat() : Array<number>(18).fill(0) }
}

/** One soft band of far land. */
function hills(y: number, amp: number, color: RGB): Fill {
  const p: number[] = []
  for (let x = -30; x <= 1030; x += 40) p.push(x, y - amp * (0.55 + 0.35 * Math.sin(x * 0.0061 + amp) + 0.14 * Math.sin(x * 0.019 + amp * 3)))
  return { type: 'fill', paths: [path([...p, 1030, y + 60, -30, y + 60])], color, color2: shade(color, 0.04), grad: [0, y - amp, 0, y], mat: Material.stone, detail: 0.3 }
}

/** The ladder of the harbour (research 6.5): the farther a thing stands, the more it turns into grey-green air. What is large stands close, wherever its feet are: his near boat goes down to L 0.29 on water of 0.64. */
const FAR = new Set([...AIRY, 'hill', 'mountain', 'water', 'grass', 'path'])
function fogAt(scene: Scene, foot: number, horizon: number): (c: RGB) => RGB {
  const size = scene.objects.reduce((m, o) => (!FAR.has(o.kind) && Math.abs(o.box.y + o.box.h - foot) < 0.5 ? Math.max(m, o.box.w, o.box.h) : m), 0), low = Math.max(0, Math.min(1, (foot - horizon) / (800 - horizon))), near = Math.max(low, 0.65 * Math.min(1, Math.max(0, (size - 150) / 350))), n = scene.night
  // almost neutral blue-grey far off, bottle green close by, slate at night; a little of its own colour always comes through
  return (c) => { const t = low + (near - low) * Math.max(0, Math.min(1, (0.80 - lightness(c)) / 0.25)) /* a white wall stays the lightest thing in the fog */, L = Math.max(0.30, (0.57 - 0.57 * t) * (1 - 0.22 * n)); return mix(lch(Math.max(0.26, L + (lightness(c) - 0.55) * 0.6), 0.014 + 0.020 * t + 0.030 * n, 235 - 50 * t + 26 * n), c, 0.45 + 0.34 * t * Math.max(0, Math.min(1, (chroma(c) - 0.05) / 0.08))) } // a red flower at our feet stays red: his fog greys what is far, and one hot colour is his rule there
}
function fog(f: Fill, scene: Scene, horizon: number): Fill {
  if (f.mat === Material.sky || f.mat === Material.water || f.mat === Material.light || (f.glow ?? 0) > 0.1 || !f.paths.length || spans(f)) return f
  const o = f.object === undefined ? undefined : scene.objects[f.object], turf = !o && scene.night < 0.5 && (f.mat === Material.field || f.mat === Material.foliage) // the grass at his feet lies in the fog like the rest of the meadow, or it would be a black corner
  const air = fogAt(scene, o ? o.box.y + o.box.h : Math.min(boxOf(f)[1], turf ? horizon + 0.25 * (800 - horizon) : 800), horizon)
  const heart = o?.kind === 'flower' && f.flow?.mode === 'swirl', snowy = o?.kind === 'snowman' && lightness(f.color) > 0.7, keep = (c: RGB) => (heart ? mix(air(c), c, 0.65) : snowy ? mix(air(c), c, 0.8) : air(c)) // the yellow in the middle of a flower: without it the fog turns it to clay
  if (pane(scene, f)) return { ...f, color: lch(0.62, 0.016, 200), color2: lch(0.54, 0.022, 205) } // glass shows the pale sky
  return { ...f, color: keep(f.color), ...(f.color2 ? { color2: keep(f.color2) } : {}) }
}

/** A flame by hand: orange at its sides, thick cream within, blue at the foot, a wick; and on the wall its light in broken rings that come and go. Returns what it replaces. */
function candles(t: Touches, scene: Scene, look: Look, fills: Fill[], lines: Line[], airOf: (foot: number) => (c: RGB) => RGB): Set<Fill | Line> {
  const gone = new Set<Fill | Line>(), role = (r: Parameters<Look['role']>[0]) => look.role(r, scene.night)
  scene.objects.forEach((o, i) => {
    const fire = o.kind === 'candle' ? fills.filter((f) => f.object === i && f.mat === Material.light) : [], f = fire[0]
    if (!f) return
    const [x0, y0, x1, y1] = boxOf(f), w = x1 - x0, h = y1 - y0, p = f.paths[0]!, air = airOf(o.box.y + o.box.h); let hi = 0, lo = 0
    for (let k = 2; k < p.length; k += 2) { if (p[k + 1]! < p[hi + 1]!) hi = k; if (p[k + 1]! > p[lo + 1]!) lo = k }
    const fx = p[lo]!, tx = p[hi]!, at = (u: number, v: number) => [fx + (tx - fx) * v * v + u * w, y1 - h * v] as const, lay = (a: readonly number[], k: readonly number[], b: readonly number[], wid: number, c: RGB, alpha = 1, dry = 0.15, brush: (typeof Mark)[keyof typeof Mark] = Mark.touch) => t.put({ ...sweep(a, k, b), x: k[0]!, y: k[1]!, wid: Math.max(wid, 2.4), brush, c: air(c), c2: air(shade(c, 0.03)), alpha, dry, height: 1.2 })
    for (const g of fire.slice(1)) gone.add(g) // the largest stays as the ground of it
    let foot = y1 + h * 0.30
    for (const l of lines) if (l.object === i) { const [a, b, c, d] = boxOf({ paths: [l.pts] }), string = l.role === 'contour' && c - a < w * 0.7 && d > y1 + 1 && b < y1; if (string) foot = d; if (string || (c > x0 - h * 2.4 && a < x1 + h * 2.4 && d < y1 + h * 0.75 && b > y0 - h * 2.4)) gone.add(l) }
    const R = Math.max(h * 0.62, 24), warm = mix(role('sunGlow'), role('cloud'), 0.30), [cx, cy] = at(0, 0.42), rnd = t.from(scene.seed + 677 + i)
    for (let ring = 0; ring < 3; ring++) for (let k = 0, n = 13 + ring * 6; k < n; k++) {
      const a = ((k + 0.5 * (ring % 2) + 0.5 * rnd()) / n) * Math.PI * 2, r = R * (1.12 + 0.58 * ring + 0.16 * rnd())
      if (Math.sin(a) < 0.70) t.put({ x: cx + r * Math.cos(a), y: cy + r * Math.sin(a), len: R * (0.62 - 0.08 * ring) * (0.8 + 0.4 * rnd()), wid: Math.max(3.4, R * (0.21 - 0.035 * ring)), ang: a + 1.5708, bend: 0.45, brush: ring ? Mark.scrub : Mark.touch, c: air(warm), sink: 0.30 + 0.20 * ring + 0.12 * rnd(), alpha: 0.82 - 0.16 * ring, dry: 0.55, height: 0.6, move: 3 })
    }
    t.from(scene.seed + 678 + i)
    lay([fx, foot], [fx + w * 0.02, (foot + y1) / 2 - h * 0.05], at(0.02, 0.20), Math.max(3, w * 0.09), mix(role('shadow'), role('hair'), 0.5), 0.95, 0.2)
    // one tongue from foot to tip, in three wet turns of the brush that grow narrower; then its red sides, then the light in it, the lightest thing in any light
    const turn = (v: number, l: number, wid: number, c: RGB) => { const a = at(0, v - l / 2), b = at(0, v + l / 2), m = at(0, v); t.put({ x: m[0], y: m[1], len: h * l * 1.12, wid: Math.max(3, w * wid * 1.12), ang: Math.atan2(b[1] - a[1], b[0] - a[0]), brush: Mark.leaf, c: air(c), c2: air(shade(c, 0.03)), dry: 0.15, height: 1.1 }) }, gold = mix(mix(role('sun'), role('sunGlow'), 0.55), lch(0.88, 0.13, 86), 0.55)
    turn(0.80, 0.52, 0.34, gold); turn(0.56, 0.62, 0.66, gold); turn(0.33, 0.62, 0.92, gold)
    lay(at(-0.14, 0.04), at(-0.32, 0.26), at(-0.17, 0.60), w * 0.22, mix(role('sun'), role('fruit'), 0.30), 0.9, 0.3, Mark.comma); lay(at(0.18, 0.06), at(0.32, 0.26), at(0.19, 0.50), w * 0.16, mix(role('sun'), role('fruit'), 0.15), 0.75, 0.35, Mark.comma)
    turn(0.32, 0.46, 0.44, lch(0.95, 0.045, 92))
    lay(at(-0.20, 0.13), at(0, 0.03), at(0.20, 0.13), h * 0.10, mix(role('water'), role('skyHigh'), 0.4), 0.8, 0.3); lay([fx, y1 + 2], at(0.01, 0.09), at(0.03, 0.20), Math.max(2.4, w * 0.07), mix(role('shadow'), role('hair'), 0.5), 0.8, 0.2)
  })
  return gone
}

/** Masts and hulls that are hardly there, their stains in the water, and the burning column under the sun (rule 7). */
function harbour(t: Touches, scene: Scene, look: Look, horizon: number, shore: ((x: number) => number) | null, light: Light | null, im: number, wet: (x: number, y: number) => boolean, gleam: RGB) {
  const n = scene.night, role = (r: Parameters<Look['role']>[0]) => look.role(r, n)
  const far = mix(role('hillFar'), role('waterDeep'), 0.25), near = mix(role('foliageDark'), role('foliage'), 0.35), y = horizon
  if (im > 0.35 && shore) for (const [x0, x1, tall, ships] of [[430, 600, 104, 4], [700, 990, 186, 7], [30, 150, 88, 3]] as const) for (let i = 0; i < ships; i++) {
    const rnd = t.from(scene.seed + x0 * 13 + i * 101), a = rnd(), b = rnd(), cx = x0 + ((x1 - x0) * (i + 0.2 + 0.6 * a)) / ships, H = tall * (0.45 + 0.75 * b * (0.6 + 0.4 * Math.sin((i / ships) * 3.1))), y1 = Math.min(shore(cx), y + 24), lean = (rnd() - 0.5) * 0.14
    const marks = [rnd(), rnd(), rnd(), rnd(), rnd(), rnd()] as const, m = (k: number) => marks[k % 6]!
    if (inside(scene, cx, y - H / 2, 26) || busy(scene, cx, y - 20, 34)) continue
    const c = mix(far, near, 0.16 + 0.40 * a), haze = mix(c, far, 0.5), slope = b < 0.5 ? -0.62 : 0.78
    // the quay, a hull and sheds melted into one smear; above it the shapes of sails and steam, more guessed than seen
    for (let k = 0; k < 3; k++) t.put({ x: cx + (m(k) - 0.5) * 50, y: y1 - 2 - k * 9, len: 84 + 70 * m(k + 2), wid: 20 - k * 4, ang: (m(k) - 0.5) * 0.08, brush: Mark.scrub, c: k ? haze : c, c2: shade(c, 0.05), alpha: 0.72 - 0.1 * k, dry: 0.62, height: 0.4 })
    for (let k = 0; k < 3; k++) t.put({ x: cx + (m(k + 1) - 0.5) * 46, y: y1 - H * (0.24 + 0.14 * k), len: H * (0.42 + 0.3 * m(k)), wid: 15 + 13 * m(k + 3), ang: 1.5708 + lean + (m(k + 2) - 0.5) * 0.5, bend: m(k) - 0.5, brush: Mark.scrub, c: haze, c2: far, alpha: 0.42 - 0.06 * k, dry: 0.75, height: 0.3 })
    // a mast or two, a boom, a breath of smoke
    for (let k = 0; k < (a > 0.45 ? 2 : 1); k++) { const hh = H * (1 - 0.34 * k); for (let q = 0; q < 3; q++) t.put({ x: cx + k * 17 + Math.sin(lean) * hh * (q + 0.5) / 3 + (m(q) - 0.5) * 3, y: y1 - (hh * (q + 0.5)) / 3, len: hh * 0.46, wid: 8.6 - q * 1.9, ang: 1.5708 + lean + (m(q + 1) - 0.5) * 0.08, brush: q ? Mark.drag : Mark.touch, c, c2: haze, alpha: 0.80 - 0.18 * q, dry: 0.6, height: 0.4 }) }
    if (i % 2 === 0) t.put({ x: cx + 16 * Math.sign(slope), y: y1 - H * 0.40, len: H * 0.72, wid: 5, ang: slope, bend: 0.12, brush: Mark.drag, c, alpha: 0.6, dry: 0.7, height: 0.4 })
    if (i % 3 === 1) for (let k = 0; k < 3; k++) t.put({ x: cx + 14 + k * 24, y: y1 - H * (0.86 + 0.13 * k), len: 52 + 12 * k, wid: 20 + 7 * k, ang: -0.95 + 0.25 * k, bend: 0.7 - m(k), brush: Mark.scrub, c: k ? mix(far, role('cloudShade'), 0.3 * k) : c, c2: far, alpha: 0.55 - 0.11 * k, dry: 0.7, height: 0.35 })
    // all of it hangs in the water once more: a long stain first, then bars that come loose from it
    for (let k = 0; k < 3; k++) t.put({ x: cx + (m(k + 4) - 0.5) * 42, y: y1 + 20 + k * 15, len: 34 + 40 * m(k), wid: 16 + 9 * m(k + 1), ang: 1.5708 + (m(k + 2) - 0.5) * 0.24, brush: Mark.scrub, c: haze, c2: c, alpha: 0.40 - 0.07 * k, dry: 0.72, height: 0.3 })
    for (let k = 0; k < 7; k++) t.put({ x: cx + (m(k) - 0.5) * 40, y: y1 + 9 + k * (10 + 8 * a), len: 60 - k * 5, wid: 9.5 - k * 0.7, ang: (m(k + 1) - 0.5) * 0.3, brush: k % 2 ? Mark.drag : Mark.touch, c: mix(c, far, 0.09 * k), alpha: 0.72 - k * 0.07, dry: 0.6, height: 0.5, move: 3 })
  }
  // by night the quays light their lamps, and each one runs down the water
  if (n > 0.5 && im > 0.35 && shore) for (let i = 0; i < 17; i++) {
    const rnd = t.from(scene.seed + 7000 + i * 71), a = rnd(), b = rnd(), x = (i < 11 ? 560 + 430 * ((i + a) / 11) : 20 + 170 * ((i - 11 + a) / 6)), top = y - 4 - 13 * b, c = mix(role(b < 0.6 ? 'windowLit' : b < 0.85 ? 'sun' : 'moon'), role('star'), 0.25 * a), y1 = Math.min(shore(x), y + 24), many = 4 + Math.floor(5 * a)
    if (inside(scene, x, top, 12) || busy(scene, x, top, 16)) continue
    t.put({ x, y: top, len: 7 + 4 * a, wid: 5.5, ang: -0.4, brush: Mark.bead, c, dry: 0.1, height: 1.3 })
    for (let k = 0; k < many; k++) { const yy = y1 + 9 + k * (9 + 3 * b) + rnd() * 5; if (wet(x, yy)) t.put({ x: x + (rnd() - 0.5) * (4 + k * 1.8), y: yy, len: 9 + 13 * rnd(), wid: 3 + 1.4 * rnd(), ang: (rnd() - 0.5) * 0.3, brush: Mark.touch, c: mix(c, role('water'), 0.12 + 0.07 * k), alpha: 0.95 - 0.07 * k, dry: 0.4, height: 1, move: 4 }) }
  }
  // two fishermen's boats, only when the harbour is empty
  if (scene.mood === 'empty' && im > 0.35) for (const [x, y, s, c] of [[664, horizon + 232, 1.3, near], [842, horizon + 116, 0.74, mix(near, far, 0.45)]] as const) {
    skiff(t, scene.seed + x, x, y, s, c)
  }
  const suns = [...scene.lights.filter((l) => l.kind === 'sun'), ...(light ? [light] : [])]
  for (const l of suns) if (shore) {
    const y0 = Math.max(shore(l.x), l.y + l.r) + 10, tall = Math.min(306, 790 - y0), wide = Math.max(38, Math.min(84, l.r * 2), l.r * 0.95), cover = [0.45, 0.85, 1, 1, 0.92, 0.8, 0.7, 0.52, 0.4, 0.25], hot = shade(gleam, -0.02), burnt = mix(gleam, role('wood'), 0.55)
    if (tall < 40) continue
    const many = Math.max(12, Math.round(tall * 0.30 * Math.max(1, wide / 84))) // a short path in a pond has fewer strokes, not denser ones
    for (let k = 0; k < many; k++) {
      const rnd = t.from(scene.seed + 9000 + k * 53), u = (k + rnd()) / many, x = l.x + (rnd() + rnd() - 1) * wide * (0.45 + 0.35 * u), y = y0 + u * tall, r = rnd()
      if (rnd() > cover[Math.min(9, Math.floor(u * 10))]! || busy(scene, x, y, 13) || !wet(x, y)) continue
      t.put({ x, y, len: 14 + 32 * rnd(), wid: 3.6 + 3.6 * rnd(), ang: (k % 2 ? 0.13 : -0.10) + (rnd() - 0.5) * 0.22, bend: (rnd() - 0.5) * 0.3, brush: r < 0.7 ? Mark.touch : Mark.comma, c: r < 0.84 - 0.2 * u ? shade(hot, (rnd() - 0.5) * 0.07) : burnt, c2: r < 0.4 ? mix(hot, role('cloud'), 0.55) : hot, dry: 0.45, height: 1.2, move: 5 })
    }
  }
}

/** A stack of wheat: a drum of straw under a thatched cone, a long blue shadow; crust() lays the snow and the light on it. */
function stack(scene: Scene, look: Look, x: number, foot: number, w: number, own: RGB | null = null): Fill[] {
  const n = scene.night, role = (r: Parameters<Look['role']>[0]) => look.role(r, n), h = w * 0.86, side = scene.key[0] < 0 ? 1 : -1 // shadow falls away from the light
  const dyed = (c: RGB) => (own ? mix(c, own, 0.55) : c), straw = dyed(shade(mix(mix(role('wood'), role('trunk'), 0.30), role('shadow'), 0.16), 0.13 * (1 - n))), warm = dyed(shade(mix(role('wood'), role('petalAlt'), 0.45), 0.09 * (1 - n)))
  const at = (dx: number, dy: number) => [x + dx * w, foot - dy * h] as const
  const flat = (p: (readonly [number, number])[]) => p.flatMap((q) => [q[0], q[1]])
  return [
    { type: 'fill', paths: [curve(flat([at(-0.40 * side, 0.01), at(0.38 * side, 0.03), at(0.95 * side, -0.07), at(1.75 * side, -0.24), at(1.95 * side, -0.36), at(1.2 * side, -0.36), at(0.3 * side, -0.20), at(-0.36 * side, -0.08)]), true, 6)], color: role('shadow'), color2: mix(role('shadow'), role('snow'), 0.35), grad: [x, 0, x + side * w * 1.9, 0], mat: Material.shadow, detail: 0.3, flow: { mode: 'angle', at: [0.18 * side] } },
    { type: 'fill', paths: [curve(flat([at(-0.47, 0.42), at(-0.47, 0.24), at(-0.42, 0.05), at(-0.33, -0.015), at(-0.1, -0.04), at(0.18, -0.035), at(0.35, -0.005), at(0.43, 0.07), at(0.47, 0.25), at(0.47, 0.42)]), true, 6)], color: shade(straw, side > 0 ? 0.03 : -0.05), color2: shade(mix(straw, role('shadow'), 0.3), side > 0 ? -0.05 : 0.03), grad: [x - w * 0.42, 0, x + w * 0.42, 0], mat: Material.wood, bulge: 0.42, detail: 0.46, flow: { mode: 'angle', at: [1.52] } },
    { type: 'fill', paths: [curve(flat([at(-0.485, 0.35), at(-0.45, 0.49), at(-0.31, 0.72), at(-0.17, 0.905), at(-0.05, 0.99), at(0.05, 0.985), at(0.17, 0.89), at(0.32, 0.70), at(0.455, 0.48), at(0.49, 0.34), at(0.28, 0.345), at(0, 0.32), at(-0.28, 0.35)]), true, 6)], color: mix(warm, straw, 0.3), color2: mix(straw, role('shadow'), 0.42), grad: side > 0 ? [x - w * 0.5, 0, x + w * 0.45, 0] : [x + w * 0.5, 0, x - w * 0.45, 0], mat: Material.wood, bulge: 0.45, detail: 0.46, flow: { mode: 'rays', at: [x, foot - h * 1.25] } },
  ]
}

/** What the evening does to a stack: snow left in blue streaks where the thatch gives it hold, embers along the edge that faces the light, violet under the eave, loose straw at its foot. */
function crust(t: Touches, scene: Scene, look: Look, x: number, foot: number, w: number, hidden: (x: number, y: number) => boolean) {
  const n = scene.night, role = (r: Parameters<Look['role']>[0]) => look.role(r, n), h = w * 0.86, sun = scene.key[0] < 0 ? -1 : 1, s = Math.max(0.42, w / 372), key = scene.seed + 60000 + Math.round(x)
  const snow = mix(role('snow'), role('cloth'), 0.25), blue = mix(role('shadow'), role('snow'), 0.35), deep = role('shadow'), ember = mix(role('fruit'), role('pollen'), 0.35), wine = mix(role('brick'), role('petalAlt'), 0.35), dark = shade(mix(mix(role('trunk'), role('foliageDark'), 0.45), wine, 0.25), 0.11 * (1 - n)), gold = role('pollen'), rust = mix(lch(0.52, 0.125, 42), deep, 0.6 * n), cobalt = lch(0.45, 0.115, 266) // cobalt over rust, his evening straw
  // half the width of the cone, v = 0 at the tip and 1 at the eaves; of the drum below, v = 1 .. 2
  const half = (v: number) => (v < 1 ? 0.03 + 0.475 * v ** 0.80 : 0.475 - 0.06 * (v - 1) ** 2), at = (u: number, v: number) => [x + u * half(v) * w, foot - (v < 1 ? 1 - 0.68 * v : 0.32 - 0.31 * (v - 1)) * h + Math.abs(u) * (v < 1 ? 0 : -0.03 * h)] as const, slope = (u: number, v: number) => (v < 1 ? Math.atan2(0.68 * h, u * 0.52 * w) : 1.5708 + 0.10 * u)
  const lay = (u: number, v: number, len: number, wid: number, q: Omit<Parameters<Touches['put']>[0], 'x' | 'y' | 'len' | 'wid' | 'ang'>, turn = 0) => { const [px, py] = at(u, v); if (!hidden(px, py)) t.put({ x: px, y: py, len: len * s, wid: Math.max(2.2, wid * s), ang: slope(u, v) + turn, ...q }) }
  const many = (k: number) => Math.round(k * (0.35 + 0.65 * s))
  for (let k = 0; k < many(120); k++) { // broken straw: wine, violet, ochre, never one brown
    const r = t.from(key + k * 17), u = r() * 1.92 - 0.96, v = 0.06 + 1.88 * r() ** 0.85, a = r(), lit = u * sun > 0.15
    lay(u, v, 15 + 22 * r(), 5 + 5 * r(), { brush: a < 0.5 ? Mark.drag : Mark.touch, c: a < 0.17 ? wine : a < 0.36 ? rust : a < 0.52 ? mix(cobalt, wine, 0.30) : a < 0.68 ? mix(gold, wine, lit ? 0.40 : 0.62) : a < 0.84 ? dark : mix(blue, wine, 0.5), alpha: 0.86, dry: 0.68, height: 1 }, (r() - 0.5) * 0.36)
  }
  for (let k = 0; k < many(26); k++) { const r = t.from(key + 3000 + k * 17), u = ((k + r()) / many(26)) * 1.9 - 0.95; lay(u, 1.02 + 0.10 * r(), 24 + 14 * r(), 9 + 5 * r(), { brush: Mark.scrub, c: mix(dark, cobalt, 0.25), alpha: 0.30, dry: 0.7, height: 0.6 }, 1.5 + (r() - 0.5) * 0.4) } // the eave throws its shade
  for (let k = 0; k < many(150); k++) { const r = t.from(key + 4500 + k * 17), u = r() * 1.84 - 0.92, a = r(); lay(u, 0.80 + 0.46 * r(), 22 + 20 * r(), 8 + 6 * r(), { brush: a < 0.55 ? Mark.touch : Mark.drag, c: a < 0.3 ? rust : a < 0.5 ? wine : a < 0.72 ? mix(blue, wine, 0.45) : a < 0.86 ? mix(cobalt, wine, 0.35) : mix(gold, wine, 0.55), alpha: 0.88, dry: 0.55, height: 1.1 }, (r() - 0.5) * 0.5 + u * 0.25) } // and the straw hangs over it, so that nobody sees where the thatch ends
  for (let k = 0; k < many(230); k++) { // snow: thick at the crown, streaming down in tongues, gone where the thatch is steep
    const r = t.from(key + 6000 + k * 17), u = r() * 1.7 - 0.85, v = 0.05 + 0.86 * r() ** 0.8, tongue = Math.sin(u * 7 + 1.3) * 0.36 + Math.sin(u * 17 + 4) * 0.26, a = r()
    if (v > 0.74 + 0.34 * tongue - 0.55 * (u + 0.12 * sun) ** 2 || Math.sin(v * 11 + u * 5 + 1) * 0.5 + 0.5 < 0.16 || a > 1.12 - 0.4 * v) continue
    lay(u, v, 17 + 24 * r(), 7 + 7 * r(), { brush: r() < 0.6 ? Mark.touch : Mark.scrub, c: a < 0.52 ? blue : a < 0.70 ? mix(blue, snow, 0.55) : a < 0.82 ? snow : a < 0.92 ? mix(snow, role('petal'), 0.65) : mix(blue, deep, 0.5), c2: a < 0.52 ? mix(blue, snow, 0.4) : snow, alpha: 0.95, dry: 0.48, height: 1.5 }, (r() - 0.5) * 0.45)
  }
  for (let k = 0; k < many(104); k++) { // the light behind it burns along one edge, on about half its length (research 6.4); the other goes over into the blue
    const r = t.from(key + 9000 + k * 17), v = 0.02 + 1.92 * ((k + r()) / many(104)), a = r(), side = a < 0.58 ? sun : -sun
    if (r() > 0.88) continue
    lay(side * (0.96 + 0.07 * r()), v, 18 + 18 * r(), 4.5 + 3.5 * r(), { brush: a < 0.3 || a > 0.85 ? Mark.comma : Mark.touch, c: side === sun ? (a < 0.26 ? ember : a < 0.38 ? mix(ember, role('sun'), 0.4) : a < 0.48 ? rust : wine) : a < 0.75 ? mix(wine, deep, 0.45) : a < 0.9 ? mix(blue, deep, 0.4) : rust, alpha: 0.92, dry: 0.46, height: 1.3 }, side * (v < 1 ? 0.42 : 0.1) * -0.25 + (r() - 0.5) * 0.2)
  }
  for (let k = 0; k < many(46); k++) { // what the wind left lying round it
    const r = t.from(key + 12000 + k * 17), u = (r() + r() - 1) * 0.72, px = x + u * w, py = foot + (0.02 + 0.10 * r()) * h * (1 - Math.abs(u) * 0.7), a = r()
    if (!hidden(px, py)) t.put({ x: px, y: py, len: (9 + 15 * r()) * s, wid: Math.max(2, (3 + 2.4 * r()) * s), ang: (r() - 0.5) * 0.9, brush: a < 0.5 ? Mark.drag : Mark.comma, c: a < 0.34 ? wine : a < 0.6 ? mix(gold, wine, 0.4) : a < 0.8 ? deep : mix(snow, role('petal'), 0.4), alpha: 0.9, dry: 0.6, height: 1.1 })
  }
}

/** Where the plain ends: a belt of woods and orchards, no more than a bluer note in the haze. */
function woods(t: Touches, scene: Scene, look: Look, rim: (x: number) => number, clear: (x: number, y: number) => boolean) {
  const n = scene.night, role = (r: Parameters<Look['role']>[0]) => look.role(r, n), air = role('hillFar'), blue = mix(role('hillFar'), role('shadow'), 0.42), rose = mix(role('hill'), role('petal'), 0.35)
  for (let k = 0; k < 230; k++) {
    const r = t.from(scene.seed + 80000 + k * 23), px = ((k * 0.618034) % 1) * 1040 - 20, clump = Math.max(0, 0.45 + 0.6 * Math.sin(px * 0.013 + scene.seed % 7) + 0.4 * Math.sin(px * 0.031 + 2)), tall = 8 + 34 * clump * r(), a = r(), y = rim(px) + 2 - tall * r() * 0.8
    if (clump < 0.12 && a > 0.4 || !clear(px, y - tall / 2)) continue
    t.put({ x: px, y, len: 12 + 0.5 * tall, wid: 8 + 8 * r(), ang: -1.2 + (r() - 0.5) * 1.5, bend: (r() - 0.5) * 0.9, brush: a < 0.45 ? Mark.touch : Mark.scrub, c: a < 0.45 ? mix(blue, air, 0.35) : a < 0.80 ? air : rose, c2: mix(air, rose, 0.4), alpha: 0.5, dry: 0.7, height: 0.6 })
  }
}

/** Which of his skies and which trees belong to this board: decided by the spot where the first stroke began, so nothing changes while one draws. */
export const luckOf = (scene: Scene): number => { const p = scene.strokes[0]?.raw; return p ? Math.abs(Math.round(p[0]!) * 7 + Math.round(p[1]!) * 13) : 0 }

/** x, height, width, how much air lies before it (0 to 1), and its habit */
type Tree = readonly [number, number, number, number, 'poplar' | 'crown' | 'bush' | 'wood']
/** What stands at the edge of the meadow. Every group also exists the other way round. */
const GROVES: readonly (readonly Tree[])[] = [
  // poplars along a road that comes toward us
  [[628, 74, 18, 0.55, 'poplar'], [660, 92, 22, 0.50, 'poplar'], [697, 116, 26, 0.44, 'poplar'], [742, 142, 31, 0.38, 'poplar'], [796, 176, 37, 0.32, 'poplar'], [862, 214, 44, 0.26, 'poplar'], [940, 256, 52, 0.20, 'poplar'], [96, 44, 150, 0.62, 'wood']],
  // an old orchard
  [[742, 96, 96, 0.40, 'crown'], [836, 136, 128, 0.26, 'crown'], [944, 164, 156, 0.18, 'crown'], [676, 42, 60, 0.50, 'bush'], [70, 52, 170, 0.60, 'wood']],
  // the row across the river: small, round, one behind the other
  [[60, 60, 200, 0.58, 'wood'], [196, 48, 44, 0.50, 'bush'], [238, 56, 40, 0.46, 'bush'], [668, 40, 46, 0.55, 'bush'], [708, 58, 48, 0.46, 'bush'], [752, 50, 52, 0.50, 'bush'], [797, 70, 50, 0.42, 'bush'], [846, 62, 58, 0.45, 'bush'], [902, 80, 60, 0.40, 'bush'], [962, 92, 74, 0.36, 'bush']],
  // one great tree at the edge, cut off by the frame
  [[838, 150, 128, 0.22, 'crown'], [1004, 372, 270, 0.10, 'crown'], [912, 262, 176, 0.08, 'crown'], [966, 176, 190, 0.05, 'crown'], [776, 44, 70, 0.44, 'bush'], [120, 56, 260, 0.62, 'wood']],
  // nothing but a blue wood
  [[850, 74, 420, 0.66, 'wood'], [70, 40, 220, 0.72, 'wood']],
  // a few cypresses and what grows round them
  [[716, 132, 32, 0.40, 'poplar'], [752, 190, 38, 0.30, 'poplar'], [792, 156, 36, 0.36, 'poplar'], [848, 88, 84, 0.34, 'crown'], [934, 118, 110, 0.26, 'crown'], [48, 92, 88, 0.38, 'crown'], [112, 54, 64, 0.48, 'bush']],
]

/** Trees he adds himself: regions for the brush, and leaves laid one by one round the rim, so that every crown is lost in the sky. */
function trees(t: Touches, scene: Scene, look: Look, mode: Mode, rim: (x: number) => number, here: (k: number) => boolean, free: (x: number, y: number) => boolean, winter: boolean): Fill[] {
  if (mode === 'sunrise') return []
  const out: Fill[] = [], role = (r: Parameters<Look['role']>[0]) => look.role(r, scene.night), leaf = role('foliage'), air = role('hillFar'), light = role('foliageLight'), deep = role('foliageDark'), sky = mix(role('skyLow'), role('cloud'), 0.45)
  const luck = Math.floor(luckOf(scene) / 8), flip = luck % 2 === 1, row = GROVES[winter ? 4 : (luck >> 1) % GROVES.length]! /* in snow only the blue wood */
  row.forEach(([x0, h, w, far0, habit], k) => {
    const rnd = rng(scene.seed + 41 + k * 97), r = rnd(), x = flip ? 1000 - x0 : x0, H = h * (0.88 + 0.24 * r), y = rim(Math.max(4, Math.min(996, x))), far = mode === 'haystack' ? 0.6 + far0 * 0.6 : far0, jag = () => 0.84 + 0.32 * rnd()
    if (!here(k + 1) || (habit === 'wood' ? false : inside(scene, x, y - H * 0.5, Math.min(w * 0.42, 60) + 6))) return
    const c = mix(mix(mix(leaf, light, 0.20 + 0.40 * rnd()), role('pollen'), habit === 'crown' ? 0.10 : 0), air, far), e: number[] = []
    if (habit === 'poplar') for (const [u, v] of [[-0.30, 0], [-0.46, 0.18], [-0.50, 0.42], [-0.40, 0.68], [-0.22, 0.88], [0.02, 1], [0.24, 0.86], [0.42, 0.64], [0.50, 0.40], [0.44, 0.16], [0.30, 0]] as const) e.push(x + u * w * jag(), y + 6 - (H + 6) * v)
    else if (habit === 'crown') for (let i = 0; i < 11; i++) { const a = (i / 11) * Math.PI * 2, j = i % 2 ? jag() : 0.78 + 0.2 * rnd(); e.push(x + Math.cos(a) * w * 0.5 * j, y - H * 0.56 + Math.sin(a) * H * 0.44 * j) }
    else { const n = habit === 'wood' ? 14 : 7; e.push(x - w / 2, y + 8); for (let i = 1; i < n; i++) { const u = i / n; e.push(x + (u - 0.5) * w, y - H * Math.sqrt(Math.sin(Math.PI * u)) * (habit === 'wood' ? 0.62 + 0.38 * rnd() : jag())) } e.push(x + w / 2, y + 8) }
    const big = habit === 'crown' && h > 90, crown = curve(e, true, 5)
    if (habit === 'crown') out.push({ type: 'fill', paths: [curve([x - w * 0.035, y + 5, x - w * 0.02, y - H * 0.34, x + w * 0.03, y - H * 0.5, x + w * 0.045, y - H * 0.2, x + w * 0.05, y + 5], true, 4)], color: mix(mix(role('trunk'), role('shadow'), 0.3), air, far * 0.7), mat: Material.wood, detail: 0.7, flow: { mode: 'angle', at: [1.5], force: 0.9 } })
    out.push({ type: 'fill', paths: [crown], color: shade(c, 0.03), color2: shade(mix(c, deep, 0.16 * (1 - far)), -0.03), grad: [x - w * 0.4, y - H, x + w * 0.4, y], mat: Material.foliage, bulge: mode === 'haystack' ? 0.015 : big ? 0.34 : 0.04, detail: habit === 'wood' ? 0.32 : 0.36 })
    if (habit === 'wood' || mode === 'haystack') return
    // the leaves that leave the crown, and the sky that comes in between them
    t.from(scene.seed + 7000 + k * 131)
    const size = Math.min(1, 0.45 + w / 200), many = Math.min(90, Math.round(crown.length / 2 * (big ? 1.3 : 0.6)))
    for (let i = 0; i < many; i++) {
      const q = Math.floor(rnd() * (crown.length >> 1)) * 2, px = crown[q]!, py = crown[q + 1]!, cx = x, cy = y - H * 0.55, d = Math.hypot(px - cx, py - cy) || 1, off = (rnd() ** 1.6 * 17 - 4) * size, X = px + ((px - cx) / d) * off, Y = py + ((py - cy) / d) * off, v = rnd()
      if (Y > y - 6 || !free(X, Y)) continue
      t.put({ x: X, y: Y, len: (7 + 9 * rnd()) * size, wid: (4 + 4 * rnd()) * size, ang: rnd() * 3.1, bend: rnd() - 0.5, brush: v < 0.5 ? Mark.comma : Mark.touch, c: v < 0.16 ? sky : shade(mix(c, v < 0.6 ? deep : light, 0.35 * (1 - far)), (v - 0.5) * 0.10), alpha: 0.92, dry: 0.45, height: 0.8 })
    }
  })
  return out
}

/** A drift of poppies running down the meadow, specks far away, thumbprints near: the one hot note in all that green. */
function poppies(t: Touches, scene: Scene, fills: Fill[], look: Look, horizon: number, floor: number, here: (k: number) => boolean) {
  const n = scene.night, red = mix(look.role('fruit', n), look.role('sun', n), 0.06), rose = mix(red, look.role('petal', n), 0.5), dark = look.role('petalAlt', n), tall = floor - horizon, covered = cover(fills)
  for (let i = 0; i < 230; i++) {
    const rnd = t.from(scene.seed + 20000 + i * 37), u = rnd() ** 0.8, a = rnd() + rnd() + rnd() - 1.5, x = 120 + 560 * u + 200 * Math.sin(u * 2.4) + a * (90 + 230 * u), y = horizon + 14 + (tall - 20) * u + (rnd() - 0.5) * 34 * u, s = Math.min(4.5 + 14 * u ** 1.3, 4 + tall * 0.055), r = rnd(), b = rnd()
    if (!here(i) || y > floor - s || x < -10 || x > 1010 || rnd() > Math.min(0.75, (tall - 50) / 140) || busy(scene, x, y, s + 5) || covered(x, y)) continue
    const c = r < 0.66 ? red : r < 0.88 ? rose : dark
    t.put({ x, y, len: s * 1.5, wid: s * 0.95, ang: (b - 0.5) * 1.1, bend: (r - 0.5) * 0.6, brush: b < 0.6 ? Mark.comma : Mark.touch, c: shade(c, (b - 0.5) * 0.08), c2: shade(c, 0.07), dry: 0.35, height: 1.2 })
    if (s > 11 && b > 0.5) t.put({ x: x + s * 0.1, y: y + s * 0.42, len: s * 1.1, wid: s * 0.32, ang: 0.2, brush: Mark.touch, c: shade(mix(red, look.role('shadow', n), 0.5), -0.05), dry: 0.4, height: 0.7 })
  }
}

/** Is open water the topmost thing here? */
function wetness(fills: Fill[]): (x: number, y: number) => boolean {
  const all = fills.filter((f) => f.paths.length).map((f) => ({ f, b: boxOf(f) })).reverse()
  return (x, y) => { for (const { f, b } of all) if (x >= b[0] && x <= b[2] && y >= b[1] && y <= b[3] && f.paths.some((p) => within(p, x, y))) return f.mat === Material.water; return fills[0]?.mat === Material.water }
}

/** Is this spot inside something the visitor drew? Asked a thousand times for every new picture, so boxes first. */
/** Open water in the snow: a small dark pool with an uneven rim; the snow behind it hangs over in shade, the snow before it lies in the light. */
function hole(t: Touches, scene: Scene, look: Look, i: number, pool: Fill, fills: Fill[]): Fill {
  const role = (r: Parameters<Look['role']>[0]) => look.role(r, scene.night), skin = fills.filter((f) => f.object === i && f.mat === Material.object), b = skin.map(boxOf), x0 = Math.min(...b.map((q) => q[0])), x1 = Math.max(...b.map((q) => q[2])), foot = Math.max(...b.map((q) => q[3])), cx = (x0 + x1) / 2, rx = (x1 - x0) * 0.72, ry = Math.max(16, Math.min(74, rx * 0.21)), cy = foot + ry * 0.12, rnd = t.from(scene.seed + 7321 + i), a0 = rnd() * 6, taken = cover(skin)
  const at = (a: number, k = 1): [number, number] => { const r = k * (1 + 0.07 * Math.sin(3 * a + a0) + 0.05 * Math.sin(7 * a + 2 * a0)); return [cx + rx * r * Math.cos(a), cy + ry * r * Math.sin(a)] }
  for (let k = 0; k < 74; k++) { // the bank, soft: long low strokes of snow over the edge
    const a = (k / 74) * Math.PI * 2, back = Math.sin(a) < 0.1, r = rnd(), [x, y] = at(a, 1.03 + 0.10 * (rnd() - 0.4)), [u, v] = at(a + 0.05, 1.03); if (taken(x, y) || x < -20 || x > 1020) continue
    const c = back ? mix(mix(role('snow'), role('shadow'), 0.42), role('petal'), 0.2 * r) : mix(role('snow'), r < 0.4 ? role('petal') : role('sun'), 0.10 + 0.14 * r)
    t.put({ x, y: y + (back ? 1 : 3), len: rx * (0.10 + 0.09 * r) + 12, wid: Math.max(5, ry * (back ? 0.15 : 0.20)), ang: Math.atan2(v - at(a, 1.03)[1], u - at(a, 1.03)[0]) + (rnd() - 0.5) * 0.12, bend: 0.12, brush: Mark.scrub, c, alpha: 0.85, dry: 0.42, height: 0.8 })
  }
  const deep = mix(role('water'), role('waterDeep'), 0.75), night = shade(deep, Math.min(0, 0.43 - lightness(deep)))
  for (let k = 0; k < 40; k++) { // darkest where the bank hangs over
    const a = Math.PI * (1.02 + 0.96 * (k / 39)), r = rnd(), [x, y] = at(a, 0.93 - 0.12 * r); if (!taken(x, y)) t.put({ x, y: y + 2, len: rx * (0.10 + 0.12 * r) + 10, wid: Math.max(4, ry * (0.10 + 0.10 * r)), ang: (rnd() - 0.5) * 0.08, brush: Mark.scrub, c: mix(night, role('shadow'), 0.4 * r), alpha: 0.6, dry: 0.45, height: 0.5 })
  }
  for (let k = 0; k < 64; k++) { // and dark all over, but for the bird in it
    const a = rnd() * 6.283, r = Math.sqrt(rnd()) * 0.86, [x, y] = at(a, r), bird = x > x0 + 0.06 * (x1 - x0) && x < x1 - 0.12 * (x1 - x0); if (taken(x, y) || (bird && rnd() < 0.72)) continue
    t.put({ x, y, len: rx * (0.10 + 0.14 * rnd()) * (1.1 - r * 0.5) + 8, wid: Math.max(3.5, ry * 0.10), ang: (rnd() - 0.5) * 0.06, brush: Mark.scrub, c: mix(night, role('water'), 0.5 * rnd()), alpha: 0.62, dry: 0.45, height: 0.5 })
  }
  return { ...pool, paths: [path(Array.from({ length: 48 }, (_, k) => at((k / 48) * Math.PI * 2)).flat())], color: shade(mix(deep, role('shadow'), 0.25), -0.05), color2: mix(deep, role('skyLow'), 0.22), grad: [0, cy - ry, 0, cy + ry], detail: 0.5 }
}

function cover(fills: Fill[]): (x: number, y: number) => boolean {
  const all = fills.flatMap((f) => (f.object === undefined || f.mat === Material.water ? [] : f.paths.map((p) => ({ p, b: boxOf({ paths: [p] }) }))))
  return (x, y) => all.some(({ p, b }) => x > b[0] && x < b[2] && y > b[1] && y < b[3] && within(p, x, y))
}

/** Water lilies: islands of pads, dense flat bands far away, single ellipses near, each blossom with a magenta reflection (rule 8). */
function lilies(t: Touches, scene: Scene, fills: Fill[], look: Look, shore: (x: number) => number, pond: boolean, rnd: () => number, here: (k: number) => boolean, single: Lone) {
  const { pad, blossom } = lilyHand(t, scene, look)
  // islands: x, y, half width, half height, pads
  const islands: [number, number, number, number, number][] = pond
    ? [[70, 44, 190, 16, 26], [620, 58, 250, 20, 40], [860, 150, 230, 22, 40], [955, 262, 170, 26, 24], [780, 338, 210, 34, 34], [45, 470, 110, 74, 26], [110, 610, 170, 66, 24], [640, 560, 260, 60, 9], [420, 668, 260, 60, 10], [800, 690, 190, 56, 7]]
    : [[170, 646, 190, 18, 26], [800, 652, 230, 22, 32], [80, 742, 150, 36, 12], [640, 752, 260, 34, 10]]
  const all: [number, number, number, number, number, number, number][] = []
  for (const [ix, iy, w, h, count] of islands) for (let i = 0; i < count; i++) {
    const a = rnd() * Math.PI * 2, d = rnd() ** 0.6
    all.push([ix + Math.cos(a) * d * w, iy + Math.sin(a) * d * h, rnd(), rnd(), rnd(), count > 12 ? 1 : 0, all.length])
  }
  const flowers: [number, number, number, number][] = [], solid = cover(fills), covered = (x: number, y: number) => solid(x, y) || single.rings.some(({ p }) => within(p, x, y)) || single.lilies.some((l) => Math.hypot(x - l.x, (y - l.y) * 1.6) < 150 * l.s), few = single.lilies.length > 0 && single.lilies.length < 7
  all.sort((a, b) => a[1] - b[1]) // far ones first, near ones overlap them
  for (const [x, y, r0, r1, r2, dense, key] of all) {
    const near = pond ? Math.max(0, y) / 800 : 0.45 + 0.5 * ((y - 600) / 200), r = (11 + 30 * near) * (0.75 + 0.5 * r0)
    if (!here(key) || y < shore(x) + r * 0.5 + 6 || y > 806 || busy(scene, x, y, r * 0.8 + 8) || covered(x, y) || covered(x - r, y) || covered(x + r, y)) continue
    t.from(scene.seed + 40000 + key * 31)
    if (r2 > (few ? 0.985 : dense ? 0.935 : 0.78)) flowers.push([x, y, (8 + 21 * near) * (few ? 0.72 : 0.85 + 0.3 * r1), r1])
    pad(x, y, r, near, r1, Math.min(1, r2 / 0.93))
  }
  for (const [x, y, s, r] of flowers) t.from(scene.seed + Math.round(x * 7 + y * 1013)), blossom(x, y - s * 0.3, s, r) // on top of every leaf
}
