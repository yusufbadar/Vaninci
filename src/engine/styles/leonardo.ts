/**
 * Leonardo da Vinci: a page of thinking in brown ink. See docs/research/leonardo.md for every number.
 *
 *   notebook     pen, wash and mirror writing on rag paper
 *   sfumato      thin veils of oil, no outline anywhere
 *   silverpoint  metal lines on prepared blue paper, heightened with white
 */
import { deltaE, fromLab, mix, toLab } from '../color.ts'
import { compose as standard, Easel } from '../compose.ts'
import { SETTLE } from '../fields.ts'
import type { Gfx, Target, Tex } from '../gl.ts'
import { HEAD } from '../glsl/common.ts'
import type { Look, PaintContext, Style } from '../style.ts'
import { Material as M, type Composition, type Fill, type RGB, type Scene, type Kind } from '../types.ts'
import { BEASTS } from '../beasts.ts'
import { FINISH, WASH as WASH_FS } from './leonardo/finish.ts'
import { girds } from './leonardo/fire.ts'
import { ease, unit } from './leonardo/hand.ts'
import { lookOf } from './leonardo/palette.ts'
import { drawPaper, groundOf } from './leonardo/paper.ts'
import { composeOil, paintOil } from './leonardo/oil.ts'
import { isBeast, strapped, uncombed } from './leonardo/beasts.ts'
import { portrait, type Sitter, standing } from './leonardo/sitters.ts'
import { wagon } from './leonardo/cart.ts'
import { crafted, type Crafted } from './leonardo/craft.ts'
import { organ } from './leonardo/heart.ts'
import { heapsAmong, standing as heaped } from './leonardo/things.ts'
import { type Ink, Pen } from './leonardo/quill.ts'
import { Lathe, turnedOf } from './leonardo/turned.ts'
import { along, spare } from './leonardo/bridge.ts'
import { rocky } from './leonardo/rock.ts'
import { steamOf } from './leonardo/steam.ts'
import { strays, type Studies, studiesOf } from './leonardo/studies.ts'
import { stormsOf, veiled } from './leonardo/storm.ts'
import { frameOf } from './leonardo/seat.ts'
import { lettered, wordsOf } from './leonardo/words.ts'
import { boxOf, brimOf, type Hand, PEN, penSheet, type Plan, regionsOf, slantOf, SUBJECT, within } from './leonardo/sheet.ts'

export const plans = new WeakMap<Composition, Plan>()
/** Measured on the bear, the horse, the Sforza monument and an apostle: 42 to 48 degrees, .68 to .84 mm apart, and a contour gone over three to six times. */
const METAL: Hand = { ...PEN, pitch: 5.5, hatch: 0.5, firm: 1.25, load: 1.7, search: 4, bend: 0.24, metal: 1 }
export const handOf = (mode: string): Hand => (mode === 'silverpoint' ? METAL : PEN)

/** How strong a wash an uncoloured thing gets, against its own darkness. In his pen drawings 60 to 96 % of a thing is bare paper, so it is a breath. */
const WASH: number[] = []
WASH[M.backdrop] = 0; WASH[M.sky] = 0; WASH[M.cloud] = 0; WASH[M.light] = 0.06; WASH[M.water] = 0.16; WASH[M.ground] = 0.05; WASH[M.field] = 0.05; WASH[M.foliage] = 0.16
WASH[M.stone] = 0.06; WASH[M.wall] = 0.05; WASH[M.wood] = 0.16; WASH[M.skin] = 0.04; WASH[M.cloth] = 0.06; WASH[M.object] = 0.06; WASH[M.paint] = 1; WASH[M.shadow] = 0.34

const BY = 0.04, darker = new WeakMap<Look, Look>()
/** The same paintbox with every crayon a shade darker. One per look, so that a composition made with it is found again. */
function darkened(look: Look): Look {
  let d = darker.get(look)
  if (!d) darker.set(look, (d = { ...look, tint: (c) => { const [L, a, b] = toLab(look.tint(c)); return fromLab([L - BY, a, b]) } }))
  return d
}

/** Compose once more with darker crayons: whatever changes is the visitor's own colour. */
function provenance(scene: Scene, base: Composition, look: Look): Plan['tint'] {
  // black line only: nothing on the page is the visitor's colour
  if (scene.strokes.every((s) => s.neutral && s.thin)) return { fills: base.fills.map(() => 0), over: base.over.map(() => 0), lines: base.lines.map(() => 0) }
  const probe = standard(scene, darkened(look))
  const same = probe.fills.length === base.fills.length && probe.over.length === base.over.length && probe.lines.length === base.lines.length
  const share = (a: { color: RGB }[], b: { color: RGB }[]) => a.map((f, i) => (same ? Math.min(1, deltaE(f.color, b[i]!.color) / BY) : 0))
  return { fills: share(base.fills, probe.fills), over: share(base.over, probe.over), lines: share(base.lines, probe.lines) }
}

/** So many people are drawn from the life; further ones in a crowd get the shapes everybody else gets. */
const CROWD = 24

/** People draw themselves: their shapes take the place of the ones everybody else gets. */
function seat(scene: Scene, base: Composition, look: Look, tint: Plan['tint']): { base: Composition; tint: Plan['tint']; sitters: Sitter[] } {
  const sitters: Sitter[] = []
  let easel: Easel | null = null
  scene.objects.forEach((o, i) => { const seat = o.kind === 'face' ? portrait : o.kind === 'figure' ? standing : o.kind === 'heart' ? organ : o.kind === 'car' ? (sc: Scene, k: number, lk: Look, e: Easel) => wagon(sc, base, k, lk, e) : null; if (!seat || sitters.length >= CROWD) return; const s = seat(scene, i, look, (easel ??= new Easel(scene, look))); if (s) sitters.push(s) })
  if (!sitters.length) return { base, tint, sitters }
  const by = new Map(sitters.map((s) => [s.object, s])), placed = new Set<Sitter>(), fills: Fill[] = [], own: number[] = []
  // a line that turned out to be somebody's shoulder is not a path as well
  const used = new Set(sitters.flatMap((s) => [...(s.used ?? [])])), gone = new Set(scene.objects.flatMap((o, i) => (!by.has(i) && o.strokes.length && o.strokes.every((k) => used.has(scene.strokes[k]!)) ? [i] : []))), isGone = (f: { object?: number }) => gone.has(f.object ?? -1)
  const lay = (s: Sitter) => { placed.add(s); fills.push(...s.fills); own.push(...s.own) }
  base.fills.forEach((f, k) => { const s = by.get(f.object ?? -1); if (isGone(f)) return; if (s && f.mat !== M.shadow) { if (!placed.has(s)) lay(s) } else { fills.push(f); own.push(tint.fills[k]!) } })
  // whoever stands before the visitor's own paint goes over it
  const over: Fill[] = [], overs: number[] = []
  base.over.forEach((f, k) => { const s = by.get(f.object ?? -1); if (isGone(f)) return; if (s && f.mat !== M.shadow) { if (!placed.has(s)) { placed.add(s); over.push(...s.fills); overs.push(...s.own) } } else { over.push(f); overs.push(tint.over[k]!) } })
  for (const s of sitters) if (!placed.has(s)) lay(s)
  const mine = base.lines.map((l) => by.has(l.object ?? -1) || isGone(l))
  return { base: { fills, over, lines: base.lines.filter((_, k) => !mine[k]) }, tint: { fills: own, over: overs, lines: tint.lines.filter((_, k) => !mine[k]) }, sitters }
}

/** In a drawing where nothing has a name every thing is of one stuff that he had at hand. */
function built(scene: Scene, base: Composition, look: Look, tint: Plan['tint'], sheet: Studies | null, taken: ReadonlySet<number>): { base: Composition; tint: Plan['tint']; made: Crafted | null } {
  const stood = heaped(scene), spelt = new Set(wordsOf(scene).flatMap((w) => [...w.objects, ...w.beneath])), letter = (i: number) => spelt.has(i) || scene.objects[i]!.kind === 'mass' || scene.strokes[scene.objects[i]!.strokes[0] ?? -1]?.role === 'letter'
  const none = { ground: null, birds: [], waves: [], up: [], twigs: new Set<number>(), blooms: [] }, aside = (i: number) => letter(i) || taken.has(i) || (!sheet && scene.objects.some((o) => o.kind !== 'form' && o.kind !== 'line' && o.kind !== 'mass' && within(scene.objects[i]!.box, o.box, 6)))
  const heaps = stood?.whole ? stood.heaps.map((h) => ({ ...h, down: 0 })) : scene.imagination > 0.02 ? heapsAmong(scene, aside, !!sheet) : [], made = heaps.length ? crafted(scene, base, { ...none, whole: !!stood?.whole, heaps }, look, (h) => [...h.of].some(letter), true) : null
  if (!made?.of.size) return { base, tint, made: null }
  const mine = (f: { object?: number; mat?: number }) => made.of.has(f.object ?? -1) && f.mat !== M.shadow, own = made.fills.map((f) => (scene.objects[f.object!]?.tint ? 1 : 0)), pick = <T,>(a: readonly T[], by: readonly { object?: number; mat?: number }[]) => a.filter((_, k) => !mine(by[k]!))
  return { made, base: { fills: [...pick(base.fills, base.fills), ...made.fills], over: pick(base.over, base.over), lines: pick(base.lines, base.lines) }, tint: { fills: [...pick(tint.fills, base.fills), ...own], over: pick(tint.over, base.over), lines: pick(tint.lines, base.lines) } }
}

/** One sheet in five he finished with the brush. */
const washed = (seed: number) => unit(seed, 65) < 0.2

/** The lowest point of a line, y down: above the hat when even that is. */
const highest = (p: ArrayLike<number>) => { let y = -1e9; for (let k = 1; k < p.length; k += 2) y = Math.max(y, p[k]!); return y }

function composePage(scene: Scene, plain: Composition, look: Look, mode: string): Composition {
  const seated = seat(scene, plain, look, provenance(scene, plain, look)), many = studiesOf(scene), frame = many ? null : frameOf(scene), hung = new Set([...(many?.pictures.flatMap((q) => [q.i, ...q.inner]) ?? []), ...(frame ? [frame.i] : [])]), { base, tint: all, made } = built(scene, seated.base, look, seated.tint, many, new Set([...hung, ...seated.sitters.map((s) => s.object), ...seated.sitters.flatMap((s) => (s.used ? scene.objects.flatMap((o, i) => (o.strokes.some((k) => s.used!.has(scene.strokes[k]!)) ? [i] : [])) : []))])), { sitters } = seated, paper = look.role('paper', 0), sheet = toLab(paper), open = !many && (scene.mood === 'landscape' || scene.mood === 'seascape') && !sitters.some((s) => s.measure)
  // a thing on a page stands on bare paper: no wall, no table, and the pen does not draw what the water mirrors. Outdoors the land stays, drawn lightly
  // of a fire in the open only the outermost flames stay, and no line goes round them (fire.ts)
  const burns = (f: Fill) => f.mat === M.light && f.flow?.mode === 'flame' && scene.objects[f.object ?? -1]?.kind === 'campfire', flames = base.fills.filter(burns).flatMap((f) => f.paths)
  // falling water hides the country behind it, and nothing is built there
  const storms = stormsOf(scene, base), wet = (f: Fill) => f.object === undefined && (f.mat === M.wall || f.mat === M.wood || f.mat === M.cloud) && f.paths.length > 0 && storms.some((s) => veiled(s, boxOf(f.paths)))
  // a snowman's hat is the highest thing on him
  const hats = new Map(scene.objects.flatMap((o, i) => (o.kind === 'snowman' ? [[i, Math.min(...base.fills.filter((f) => f.object === i && f.mat === M.cloth && f.paths.length).map((f) => boxOf(f.paths).y))] as const] : [])))
  const table = (f: Fill) => f.mat === M.wood && f.paths.length === 1 && boxOf(f.paths).w > 960, glass = (f: Fill) => f.mat === M.water && f.detail === 0.5 && f.flow?.mode === 'angle' && f.flow.force === 0.8, straps = strapped(scene, base.fills), { strips } = turnedOf(scene, base.fills), spares = spare(scene, base.fills), letters = lettered(scene, base.fills), steam = steamOf(scene), keep = base.fills.map((f, k) => !k || (!hung.has(f.object ?? -1) && !(many && f.object !== undefined && strays(scene, f, boxOf(f.paths))) && letters.get(f) !== null && !(burns(f) && !f.bulge) && !wet(f) && !(f.mat === M.cloud && storms.some((q) => q.object === f.object)) && !steam.objects.has(f.object ?? -1) && !(f.mat === M.cloud && steam.cups.has(f.object ?? -1)) && !glass(f) && !straps.has(f) && !strips.has(f) && !spares.has(f) && (f.object !== undefined ? open || !table(f) : open && f.mat !== M.sky && f.mat !== M.object && !(f.mat === M.field && f.paths.length > 4) && !(f.mat === M.cloud && f.paths.length > 1))))
  // the broken rings round a flame are strokes of a brush: he left the air round a candle empty
  const spelt = new Set(wordsOf(scene).flatMap((w) => [...w.objects, ...w.beneath])), heard = base.lines.map((l) => !(l.pts.length > 3 && highest(l.pts) < (hats.get(l.object ?? -1) ?? -1e9)) && !(flames.length && scene.objects[l.object ?? -1]?.kind === 'campfire' && girds(l.pts, flames)) && !hung.has(l.object ?? -1) && !along(spares, l.pts) && !spelt.has(l.object ?? -1) && !steam.objects.has(l.object ?? -1) && !steam.lines.has(l.pts) && !(l.from && steam.lines.has(l.from)) && (l.role !== 'accent' || scene.objects[l.object ?? -1]?.kind !== 'candle'))
  const rock = rocky(scene, base.fills, base.lines)
  const pick = <T>(a: T[]) => a.filter((_, k) => keep[k]), part = joinVolumes({ ...base, fills: pick(base.fills).map((f) => letters.get(f) ?? rock.fills.get(f) ?? (scene.objects[f.object ?? -1]?.kind === 'cat' ? uncombed(f) : f)), lines: base.lines.filter((_, k) => heard[k]).map((l) => rock.lines.get(l) ?? l) }, new Set(sitters.map((s) => s.object)), new Set(scene.objects.flatMap((o, i) => (isBeast(o.kind) ? [i] : [])))), tint = { ...all, fills: pick(all.fills), lines: all.lines.filter((_, k) => heard[k]) }
  // a wash of bistre as dark as the thing asks for; the visitor's own colours and a few warm accents keep their hue
  const veil = (c: RGB, mat: number, own: number): RGB => {
    // no brush touches a sheet for the metal point, only a little chalk where the visitor used colour
    if (mode === 'silverpoint') return own > 0.02 ? mix(paper, c, 0.08 * own) : paper
    const [L, a, b] = toLab(c), share = Math.min(1, WASH[mat]! * (washed(scene.seed) && mat !== M.ground && mat !== M.field ? 2.4 : 1)), d = Math.max(0, sheet[0] - L) * share, warm = mat === M.skin ? clamp01((Math.hypot(a, b) - 0.07) * 9) * 0.5 : mat === M.water ? 0.24 : 0
    const brown: RGB = fromLab([sheet[0] - d, sheet[1] + d * 0.055, sheet[2] + d * 0.24 * (1 - d)])
    // brown is the colour of the ink already, so the pen carries it; his red chalk is .07 to .08 strong, never the full crayon
    const hue = (Math.atan2(b, a) * 180) / Math.PI, bistre = ease(34, 44, hue) * (1 - ease(90, 100, hue)) * (1 - ease(0.60, 0.72, L))
    return mix(warm ? mix(brown, mix(paper, c, share), Math.min(1, warm * 2)) : brown, mix(paper, c, mat === M.paint ? 0.84 : 0.50 - 0.35 * bistre), own)
  }
  const wash = (f: Fill, own: number): Fill => f.mat === M.water && scene.objects[f.object ?? -1]?.kind === 'duck' ? { ...f, color: paper, color2: undefined } : ({ ...f, color: veil(f.color, f.mat, own), ...(f.color2 && { color2: veil(f.color2, f.mat, own) }) })
  const comp: Composition = { fills: part.fills.map((f, i) => wash(f, tint.fills[i]!)), over: part.over.map((f, i) => wash(f, tint.over[i]!)), /* what was made into something still guides the strokes beside it */ lines: made ? [...part.lines, ...seated.base.lines.filter((l) => made.of.has(l.object ?? -1))] : part.lines }
  plans.set(comp, { scene, base: part, tint, back: part.fills.map((f) => f.object === undefined), sitters, made, pictures: many?.pictures, frame, storms })
  return comp
}
const clamp01 = (v: number) => Math.min(1, Math.max(0, v))

/** Copies of fills that joined a volume, by the fill they were made from, so that an unchanged one stays the same object. */
const joined = new WeakMap<Fill, Fill>()
function join(f: Fill, part: number, bulge = f.bulge): Fill {
  let c = joined.get(f)
  if (!c || c.part !== part || c.bulge !== bulge) joined.set(f, (c = { ...f, part, ...(bulge !== undefined && { bulge }) }))
  return c
}

/** Eyes, lips and cheeks lie on a face, they do not dent it: flat patches join the volume beneath them. */
function joinVolumes(c: Composition, whole: Set<number>, beasts: Set<number>): Composition {
  const all = [...c.fills, ...c.over]
  let next = 1000
  all.forEach((f, j) => {
    // the nose of a cat is part of its face: on its own it would throw a shadow like a wall
    const button = f.object !== undefined && beasts.has(f.object) && f.paths.length === 1 && boxOf(f.paths).w < 60
    if (((f.bulge ?? 0) >= 0.15 && !button) || f.object === undefined || whole.has(f.object) || f.mat === M.sky || f.mat === M.foliage || f.mat === M.shadow || !f.paths.length) return
    const b = boxOf(f.paths)
    for (let i = j - 1; i >= 0; i--) {
      const g = all[i]!
      if (g.object !== f.object || (g.bulge ?? 0) < 0.3 || (g.mat !== M.skin && g.mat !== M.object && g.mat !== M.cloth)) continue
      const B = boxOf(g.paths)
      if (!within(b, B, 4) || (button && (b.w > B.w * 0.3 || B.w < 60))) continue
      const part = g.part ?? next++
      if (g.part !== part) all[i] = join(g, part)
      all[j] = join(f, part, g.bulge)
      return
    }
  })
  return { fills: all.slice(0, c.fills.length), over: all.slice(c.fills.length), lines: c.lines }
}

/* ------------------------------------------------------------------ the studio: what is kept between frames */

interface Studio {
  pen: Pen
  /** gives columns and cups their relief */
  lathe: Lathe
  /** the sheet and how washes behave on it, the washes, the ink as it should be, the ink as it is seen */
  sheets: { w: number; h: number; paper: Target; wash: Target; ink: Target; shown: Target } | null
  paperKey: string
  /** what the washes were laid from, how far they have dried, and for how long the volumes under them have been swelling */
  washKey: string; settle: number; shapes: number; swell: number
  comp: Composition | null; page: Ink | null
  /** the pen has something to do; seconds until the page is quiet again; where the lines were on their way */
  busy: boolean; fade: number; morph: number
  open: Int32Array
}
const studios = new WeakMap<Gfx, Studio>()
function studioOf(g: Gfx, w: number, h: number): Studio & { sheets: NonNullable<Studio['sheets']> } {
  let s = studios.get(g)
  if (!s) studios.set(g, (s = { pen: new Pen(g), lathe: new Lathe(g), sheets: null, paperKey: '', washKey: '', settle: 1, shapes: -1, swell: 0, comp: null, page: null, busy: true, fade: 0, morph: 1, open: new Int32Array(8) }))
  if (!s.sheets || s.sheets.w !== w || s.sheets.h !== h) {
    if (s.sheets) for (const t of [s.sheets.paper, s.sheets.wash, s.sheets.ink, s.sheets.shown]) g.freeTarget(t)
    s.sheets = { w, h, paper: g.target(w, h, ['rgba8', 'rgba8']), wash: g.target(w, h, ['rgba8', 'rgba8']), ink: g.target(w, h, ['rgba8']), shown: g.target(w, h, ['rgba8']) }
    s.paperKey = s.washKey = ''
  }
  return s as Studio & { sheets: NonNullable<Studio['sheets']> }
}
const lin = (c: RGB) => c.map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))

/** Move what is shown a step toward what should be there. */
function blend(g: Gfx, from: Target, to: Target, k: number) {
  const { gl } = g, copy = g.pass('leonardo:soak', `${HEAD}uniform sampler2D uT; in vec2 uv; out vec4 o; void main(){ o = texture(uT, uv); }`)
  g.bind(to)
  if (k < 1) { gl.enable(gl.BLEND); gl.blendEquation(gl.FUNC_ADD); gl.blendColor(0, 0, 0, k); gl.blendFunc(gl.CONSTANT_ALPHA, gl.ONE_MINUS_CONSTANT_ALPHA) } else gl.disable(gl.BLEND)
  copy.use({ uFlip: 0, uT: from.tex[0]! })
  gl.bindVertexArray(g.blank)
  gl.drawArrays(gl.TRIANGLES, 0, 3)
  gl.disable(gl.BLEND)
}

/** New strokes soak in and old ones that have to go fade out with this time, in seconds; after so many the page is quiet. */
const SOAK = 0.085, QUIET = 0.5
/** Volumes swell for a while under their hatching; after so long nobody sees the difference until the very end. */
const SWELL = 0.36

const NOWHERE = new Float32Array(256), ALIVE = new Set<Kind>(['figure', 'face', 'cat', 'dog', 'bird', 'fish', 'butterfly', 'duck', 'snail', 'snowman', ...BEASTS] as Kind[]), focuses = new WeakMap<Plan, Float32Array>()
/** What a sheet for the metal point is about, part by part: whoever lives in it, or else the things. House and trees beside a man stay pale. */
function focusOf(plan: Plan): Float32Array {
  const old = focuses.get(plan); if (old) return old
  const kinds = plan.scene.objects.map((o) => o.kind), alive = kinds.some((k) => ALIVE.has(k)), things = kinds.some((k) => SUBJECT.has(k)), out = new Float32Array(256)
  for (const r of regionsOf(plan)) { const k = kinds[r.f.object ?? -1]; if (!r.back && r.f.mat !== M.shadow) out[r.part & 255] = r.f.mat === M.cloud && k && k !== 'cloud' && k !== 'rain' ? 0 : !k ? 0.4 : alive ? (k === 'face' || k === 'figure' ? 0.94 : ALIVE.has(k) ? 1 : SUBJECT.has(k) ? 0.34 : 0.22) : things ? (SUBJECT.has(k) ? 1 : 0.36) : 0.85 }
  focuses.set(plan, out)
  return out
}

function paintPage(ctx: PaintContext) {
  const { g, kit, fields, comp, su, paint, scene, mode } = ctx, { w, h } = paint, fresh = !studios.get(g)?.sheets || studios.get(g)!.sheets!.w !== w || studios.get(g)!.sheets!.h !== h, st = studioOf(g, w, h), { sheets } = st, plan = plans.get(comp), look = lookOf(mode)
  const blue = mode === 'silverpoint', base = look.role('paper', 0), key = [w, h, mode, scene.seed].join()
  if (st.paperKey !== key) { drawPaper(g, sheets.paper, scene.seed, blue); st.paperKey = key; st.washKey = ''; st.busy = true }
  // how much of each colour a line of metal takes away, for one step of lightness; white is only .12 above the ground
  const metal = groundOf(scene.seed), under = lin(fromLab(metal.sheet)), dark = lin(fromLab(metal.trace)).map((v, i) => -Math.log(v / under[i]!)), step = dark[0]! * 0.2126 + dark[1]! * 0.7152 + dark[2]! * 0.0722, trace = dark.map((v) => v / step)
  // time is told by how far the lines have come, and at rest a frame is a frame
  const m = 1 - Math.cbrt(1 - ctx.morph), dt = m > st.morph ? (m - st.morph) * 0.35 : 0.016
  let k = fresh ? 1 : 1 - Math.exp(-dt / SOAK)
  st.morph = m
  // colours dry from what they were to what they are; a stroke that only adds a line leaves them alone
  if (st.shapes !== fields.shapes) { st.shapes = fields.shapes; st.settle = st.swell = 0 } else st.swell += dt
  st.settle = Math.max(st.settle, ctx.morph)
  const dry = st.settle === 1 && (fields.still || st.swell > SETTLE), focus = plan && blue ? focusOf(plan) : NOWHERE, wash = [key, fields.shapes, dry, ...scene.key, ...(blue ? focus : [])].join()
  const swelling = !dry && (st.settle < 1 || st.swell < SWELL)
  if (st.comp !== comp && plan) st.lathe.load(regionsOf(plan), turnedOf(plan.scene, plan.base.fills))
  let turned: Tex | null = null
  const relief = () => (turned ??= st.lathe.spin(fields.form, fields.formGoal, fields.ids))
  if (st.washKey !== wash || swelling) {
    g.quad(g.pass('leonardo:wash', WASH_FS), sheets.wash, { ...su, uUnit: 1000 / w, uPaper: sheets.paper.tex[0]!, uSoak: sheets.paper.tex[1]!, uSharp: fields.sharp, uAlbedo: fields.albedo, uForm: relief(), uIds: fields.ids, uBase: base, uSettle: st.settle, uSlant: (slantOf(scene.seed, blue) * Math.PI) / 180, uMetal: blue ? 1 : 0, uBrim: plan ? brimOf(plan.scene, plan.base.fills) : scene.horizon, uWashed: !blue && washed(scene.seed) ? 1 : 0, uFocus: focus })
    st.washKey = wash
    st.busy = true
  }
  if (st.comp !== comp && plan) {
    st.page = penSheet(plan, handOf(mode))
    st.pen.load(st.page)
    st.comp = comp
    st.busy = true
    if (m >= 1) k = 1
    st.open.fill(0)
    for (const r of regionsOf(plan)) { if (r.back || !r.f.paths.length) st.open[r.part >> 5]! |= 1 << (r.part & 31); else st.open[r.part >> 5]! &= ~(1 << (r.part & 31)) }
    st.open[0]! |= 1
  }
  if (st.busy) {
    st.pen.draw(sheets.ink, { su, form: relief(), ids: fields.ids, paper: sheets.paper.tex[0]!, ground: lin(base), trace, open: st.open, morph: ctx.morph, metal: blue ? 1 : 0 })
    st.fade = QUIET
    // the pen goes over the page again only while a line slides into place or a volume swells under the hatching
    st.busy = (st.page?.slide(ctx.morph) ?? false) || swelling
  }
  if (st.fade > 0) { st.fade = k === 1 ? 0 : st.fade - dt; blend(g, sheets.ink, sheets.shown, st.fade > 0 ? k : 1) }
  const white = [...lin(fromLab([Math.min(0.95, metal.sheet[0] + 0.215), metal.sheet[1] * 0.35, metal.sheet[2] * 0.35 + 0.012])), blue ? 1 : 0]
  kit.finish(`leonardo:${mode}`, FINISH, paint, ctx.out, su, { uPaper: sheets.paper.tex[0]!, uWash: sheets.wash.tex[0]!, uInk: sheets.shown.tex[0]!, uLight: sheets.wash.tex[1]!, uWhite: white, uMost: blue ? trace.map((v) => v * 1.04) : [2.1, 2.8, 3.6], uChalk: blue ? white.slice(0, 3) : [0.93, 0.90, 0.83] })
}

export const leonardo: Style = {
  id: 'leonardo',
  name: 'Leonardo da Vinci',
  modes: [
    { id: 'notebook', name: 'Notebook', note: 'Brown ink on old paper, notes in mirror writing' },
    { id: 'sfumato', name: 'Oil painting', note: 'Thin veils of oil, edges that melt like smoke' },
    { id: 'silverpoint', name: 'Silverpoint', note: 'Fine metal lines on blue paper, lit with white' },
  ],
  look: lookOf,
  ambient: () => 'vec2 ambient(vec2 p, int mat){ return vec2(0.788, 0.616); }',
  compose: (scene, base, look, mode) => (mode === 'sfumato' ? composeOil(scene, base, look) : composePage(scene, base, look, mode)),
  paint: (ctx) => (ctx.mode === 'sfumato' ? paintOil : paintPage)(ctx),
}
