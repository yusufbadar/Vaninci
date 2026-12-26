/** The last fine work on an oil: leaves that catch the light, blades of grass and small flowers, cords and threads. */
import { BEASTS } from '../../beasts.ts'
import { Material as M, type Box, type Kind, type Line, type Path } from '../../types.ts'
import { blend, type Glaze, type Lab, lab } from './glaze.ts'
import { clamp, curveAt, hash, lerp, on, unit } from './hand.ts'
import { across, inside } from './nature.ts'
import { type Organ, shadeAt } from './heart.ts'
import { CORDS, type OilPlan } from './oil.ts'
import { KIND, lying, work } from './craft.ts'
import { stitch } from './dress.ts'
import { blaze } from './fire.ts'
import { hairsOf, isMane } from './manes.ts'
import { sign } from './quill.ts'
import { hangPicture } from './studies.ts'
import { afloat } from './boat.ts'
import { crown } from './palm.ts'
import { MADDER, silk } from './silk.ts'
import { lily } from './bridge.ts'
import { crystal } from './glass.ts'
import { mist } from './steam.ts'
import { wordsOf } from './words.ts'
import { banks, isle } from './pools.ts'
import { needles, ribbon, trims } from './fir.ts'
import { locks } from './locks.ts'
import { aged } from './palette.ts'
import { boxOf, type Region, regionsOf } from './sheet.ts'
import type { Stuff } from './stuffs.ts'
import { type Lathe, turnedOf } from './turned.ts'
import type { Look, Role } from '../../style.ts'
import { bloom, cuts, roots, seedOf, shadows, shoots, skein, sprout, type Standing } from './things.ts'
import { bankOf, LANDS, type Vista } from './vista.ts'

/** what is one body, however many pieces the builders made it of */
const ONE: ReadonlySet<string> = new Set([...BEASTS, 'bird', 'fish', 'cake', 'icecream'])
const FURRY = BEASTS, FLAT = new Set<Kind>(['butterfly', 'star', 'rainbow', 'line']), CROWN = new Set<Kind>(['tree', 'conifer', 'palm']), BLOOM = new Set<Kind>(['flower', 'vase', 'apple', 'grass', 'mushroom', 'heart'])
/** By stuff: how soft its edge may get, how far its inside may melt, whether it has a coat, how flat it is. */
const EDGE: Partial<Record<Stuff, readonly number[]>> = { board: [0.12, 0, 0, 1], timber: [0.12, 0, 0, 1], linen: [0.2, 0.05, 0, 1], fur: [0.7, 0.4, 1, 0], rock: [0.45, 0.1, 0, 0], skin: [0.8, 0.5, 0, 0] }
const FLOOR = new Set<number>([M.wood, M.ground, M.field, M.stone]), foot = (b: Box) => b.y + b.h
const set = (bits: Int32Array, n: number) => { bits[n >> 5]! |= 1 << (n & 31) }

/** Where the petals of a flower meet, and how far they reach. */
function heartOf(comp: OilPlan['comp'], object: number): [number, number, number] | null {
  const f = comp.fills.find((q) => q.object === object && q.mat === M.object && q.flow?.mode === 'rays'); if (!f || f.flow?.mode !== 'rays') return null
  const [x, y] = f.flow.at; let far = 0
  for (const p of f.paths) for (let k = 0; k < p.length; k += 2) far = Math.max(far, Math.hypot(p[k]! - x, p[k + 1]! - y))
  return [x, y, far]
}

/** The tops of an outline: a point is one when it falls by `least` on both sides before anything higher comes. */
function summits(p: ArrayLike<number>, least: number): [number, number][] {
  const n = p.length >> 1, out: [number, number][] = [], y = (k: number) => p[(((k % n) + n) % n) * 2 + 1]!
  for (let k = 0; k < n; k++) {
    if (!(y(k) < y(k - 1) && y(k) <= y(k + 1))) continue
    const falls = (d: 1 | -1) => { for (let i = 1; i < n; i++) { const v = y(k + d * i); if (v < y(k) || (v === y(k) && d < 0)) return false; if (v > y(k) + least) return true } return false }
    if (falls(1) && falls(-1)) out.push([p[k * 2]!, y(k)])
  }
  return out
}

/** Where a garment hangs free: its edges at the narrowest place of the middle and just above the hem, then both heights. Null for a waistcoat and for trousers. */
function skirt(p: Path, b: Box, whole: Box): number[] | null {
  if (b.h < whole.h * 0.42 || b.y > whole.y + whole.h * 0.45) return null
  const hem = b.y + b.h * 0.95, low = across(p, hem); let y = 0, top: [number, number] = [0, Infinity]
  for (let k = 0; k <= 8; k++) { const at = b.y + b.h * (0.24 + 0.045 * k), e = across(p, at); if (e[1] - e[0] < (top[1] - top[0]) * 1.01) { y = at; top = e } }
  return low[1] > low[0] && top[1] > top[0] && Number.isFinite(top[1]) ? [...top, ...low, y, hem] : null
}

/** `parts`: for every part how soft its edge may get, how far its inside may melt, whether it has a coat, how flat it is. */
/** How high the outline of a drawn mountain stands at 33 places from its left side to its right. */
function rimOf(paths: Path[], left: number, wide: number, foot: number): number[] {
  return Array.from({ length: 33 }, (_, k) => {
    const x = left + wide * clamp(k / 32, 0.004, 0.996); let y = foot
    for (const p of paths) for (let i = 0, n = p.length; i < n; i += 2) { const j = (i + 2) % n, x0 = p[i]!, x1 = p[j]!; if ((x0 > x) !== (x1 > x)) y = Math.min(y, p[i + 1]! + ((p[j + 1]! - p[i + 1]!) * (x - x0)) / (x1 - x0)) }
    return y
  })
}

export function touches(z: Glaze, plan: OilPlan, of: { lathe: Lathe; open: Int32Array; parts: Float32Array; peaks: Float32Array; peakCount: number; hues: Float32Array; rows: number; bodies: boolean }, cloth: Glaze) {
  const { scene, look, comp } = plan, night = scene.night, C = (r: Parameters<typeof look.role>[0]) => lab(aged(look, plan.vista.age, r, night)), dark = C('shadow'), gold = C('sun'), none = (n: number) => new Array<number>(n).fill(0)
  of.open.fill(0); set(of.open, 0)
  let mountains = 0; of.parts.fill(0); of.peakCount = 0
  for (let k = 0; k < 256; k++) of.parts.set([1, 1, 0, 0], k * 4)
  const regions = regionsOf({ scene, base: comp, tint: { fills: none(comp.fills.length), over: none(comp.over.length), lines: none(comp.lines.length) }, back: comp.fills.map(() => false), sitters: [] }), size = new Map<number, number>()
  const round = turnedOf(scene, comp.fills)
  of.lathe.load(regions, round)
  for (const r of regions) if (round.bodies.has(r.f)) of.parts[3072 + r.part * 4 + 3] = 1
  for (const r of regions) size.set(r.part, Math.max(size.get(r.part) ?? 0, r.size))
  for (const r of regions) {
    const o = r.f.object === undefined ? undefined : scene.objects[r.f.object]; if (!o) continue
    // an eye or a button stays clear, and what is small as a whole is not seen through a fog
    const s = size.get(r.part)!, soft = clamp(Math.min(s / 70, Math.min(o.box.w, o.box.h * 1.3) / 280), 0.12, 1)
    of.parts.set([soft, clamp((s - 26) / 40) * soft, FURRY.has(o.kind) && r.f.mat === M.object && s > 26 ? 1 : 0, (FLAT.has(o.kind) && !(o.kind === 'line' && plan.stood)) || ((o.kind === 'form' || o.kind === 'mass') && (r.f.bulge ?? 0) <= 0.21) ? 1 : o.kind === 'flower' ? 0.6 : 0], r.part * 4)
    // petals are thin: their edges stay clear
    if (o.kind === 'flower') { of.parts[r.part * 4]! *= 0.4; of.parts[r.part * 4 + 1]! *= 0.4 }
    // folds and veins are laid out from the middle of the piece, or of the flower
    if (r.f.mat === M.cloth && !of.parts[1024 + r.part * 4 + 3]) of.parts.set([r.b.x + r.b.w / 2, r.b.y + r.b.h / 2, r.size, o.kind === 'boat' || o.kind === 'umbrella' || o.kind === 'balloon' ? -3 : -1], 1024 + r.part * 4)
    if (o.kind === 'figure' && r.f.mat === M.cloth && r.f.part !== undefined && !of.parts[3072 + r.part * 4 + 1]) { const s = skirt(r.f.paths[0]!, r.b, o.box); if (s) { of.parts.set(s.slice(0, 4), 2048 + r.part * 4); of.parts.set(s.slice(4), 3072 + r.part * 4) } }
    if (o.kind === 'car' && r.f.mat === M.wood) of.parts.set([r.b.x, r.b.y, r.size, -4], 1024 + r.part * 4)
    if (o.kind === 'flower' && r.f.mat === M.object) { const c = heartOf(comp, r.f.object!); if (c && (r.f.bulge ?? 0) < 0.7) of.parts.set([c[0], c[1], c[2], -2], 1024 + r.part * 4) }
    // where a mountain has its top, and whether snow lies on it
    const mound = o.kind !== 'mountain' && o.kind !== 'hill' && o.kind !== 'snowman' && r.f.mat === M.ground && (r.f.bulge ?? 0) > 0.05 && r.b.h > 24 && r.b.w < 1100
    if ((mound || ((o.kind === 'mountain' || o.kind === 'hill') && (r.f.mat === M.stone || r.f.mat === M.field || r.f.mat === M.ground))) && !of.parts[1024 + r.part * 4 + 3]) {
      if (mound && plan.vista.floor === 2 && r.f.paths.length === 1 && r.b.w > 60) z.keep(['isle', plan.vista.age, scene.night, ...Array.from(r.f.paths[0]!, (v) => v.toFixed(0))].join(), () => isle(z, r.f.paths[0]!, r.b, C))
      const foot = r.b.y + r.b.h, tops = r.f.paths.flatMap((q) => summits(q, r.b.h * 0.09)).sort((a, b) => a[1] - b[1]), [x, y] = tops[0] ?? [r.b.x + r.b.w / 2, r.b.y]
      of.parts.set([x, y, foot, mound && plan.vista.floor === 2 ? 1.25 : mound || (o.kind === 'hill' && r.f.mat !== M.stone) ? 1 : plan.snowy.has(r.f.object!) ? 3 : 2], 1024 + r.part * 4)
      for (const q of tops.length ? tops.slice(0, 8) : [[x, y]]) if (of.peakCount < 24) of.peaks.set([q[0]!, q[1]!, foot, r.part], of.peakCount++ * 4)
      if (of.parts[1024 + r.part * 4 + 3]! > 1.5 && r.b.h > 30 && mountains < 28) {
        // it stands behind the edge of our own ground, unless that would hide more than a third of it
        const all = regions.filter((q) => q.part === r.part && (q.f.mat === M.stone || q.f.mat === M.field || q.f.mat === M.ground)), x0 = Math.min(...all.map((q) => q.b.x)), x1 = Math.max(...all.map((q) => q.b.x + q.b.w)), v = plan.vista, rise = Math.min(...Array.from(bankOf(v)).filter((_, k) => k * 31.25 > x0 - 20 && k * 31.25 < x1 + 20))
        of.parts.set([x0, x1 - x0, foot, v.floor === 2 ? 2 : v.floor === 1 && rise > foot - 0.42 * r.b.h ? 1 : 0, r.part, x, y, (plan.snowy.has(r.f.object!) ? 1 : 0) + (o.strokes.some((s) => !scene.strokes[s]!.neutral) ? 2 : 0)], 4096 + mountains * 8)
        of.parts.set(rimOf(all.flatMap((q) => q.f.paths), x0, x1 - x0, foot), 5120 + mountains * 36); of.hues.set(lab(r.f.color), mountains * 3); of.parts[2048 + r.part * 4] = ++mountains
      }
    }
  }
  if (plan.made) {
    // soft edge, melting inside, a coat, flat; the middle and the kind; the way of the grain, how wide a board is, chance
    const at = new Map(regions.map((r) => [r.f.part ?? -1, r.part])), put = (part: number, of4: readonly number[], x: number, y: number, size: number, kind: number, way: number, wide: number, seed: number) => { const n = at.get(part); if (n === undefined) return; of.parts.set(of4, n * 4); of.parts.set([x, y, size, kind], 1024 + n * 4); of.parts.set([way, wide, seed % 977, 0], 2048 + n * 4) }
    for (const q of plan.made.pieces) put(q.part, EDGE[q.stuff] ?? [0.5, 0.3, 0, 0], q.b.x + q.b.w / 2, q.b.y + q.b.h / 2, Math.min(q.b.w, q.b.h), KIND[q.stuff] ?? 0, q.way, q.wide, q.seed)
    for (const q of plan.made.beams) put(q.part, EDGE.timber!, (q.a[0] + q.b[0]) / 2, (q.a[1] + q.b[1]) / 2, q.w * 2, KIND.timber!, Math.atan2(q.b[1] - q.a[1], q.b[0] - q.a[0]), q.w, q.seed)
    for (const q of plan.made.rods) put(q.part, EDGE.timber!, q.p[0]!, q.p[1]!, q.w * 2, 0, 0, q.w, 1)
  }
  // the mane of a horse: hair by hair over the neck
  for (const r of regions) if (isMane(r.f)) z.keep(['mane', r.part, plan.vista.age, scene.night, ...Array.from(r.f.paths[0]!, (v) => v.toFixed(0)), ...r.f.color.map((v) => v.toFixed(2))].join(), () => {
    const c = lab(r.f.color), low = blend(c, C('pupil'), 0.62), high: Lab = [Math.min(0.9, c[0] + 0.12), c[1], c[2] * 1.05], size = clamp(r.size / 110, 0.4, 1.6), { hairs } = hairsOf(r.f, 1.5 * size, seedOf(r.b))
    for (const layer of [0, 1]) for (const h of hairs) if ((h.deep > 0.4) === !layer) z.line(h.p, (layer ? 0.8 : 2.1) * size, [0.8, 1, 0.8, 0.15], layer ? blend(c, high, h.lock) : blend(c, low, 0.35 + 0.6 * h.lock), layer ? 0.6 : 0.8, [0.7, 1, 0.9, 0.3], 0.55, r.part, 2.5)
  })
  of.rows = mountains
  // one light over all the pieces of a creature
  of.bodies = false
  for (const r of regions) {
    const kind = scene.objects[r.f.object ?? -1]?.kind, stuff = plan.made?.pieces.find((q) => q.part === r.f.part)?.stuff
    if (!round.bodies.has(r.f) && (stuff ? stuff === 'fur' || stuff === 'skin' : kind && ONE.has(kind) && r.f.mat !== M.shadow)) { of.parts[3072 + r.part * 4 + 2] = stuff ? 2000 : 1 + (r.f.object! % 1900) + (kind === 'cake' ? 0.25 : /* the great muzzle of a bear would throw a band across his brow */ kind === 'bear' ? 0.5 : 0); of.bodies = true }
  }
  // drawn waves share the rows of the mountains
  for (const r of regions) { const q = r.f.mat === M.water && mountains < 28 ? plan.surf.find((s) => s.part === r.f.part) : undefined; if (q) { of.parts.set([q.x, q.w, q.foot[0], 3, r.part, q.foot[1], q.high, (q.line * 13) % 97], 4096 + mountains * 8); of.parts.set(q.rim, 5120 + mountains * 36); of.parts[2048 + r.part * 4] = ++mountains } }
  for (const r of regions) { const q = r.f.mat === M.water && mountains < 27 ? plan.pools.find((s) => s.part === r.f.part) : undefined; if (q) { of.parts.set([q.b.x, q.b.w, q.b.y + q.b.h, q.river ? 5 : 4, r.part, q.b.x, q.b.y, 0], 4096 + mountains * 8); if (q.river) { const at = Array.from({ length: 33 }, (_, i) => across(q.path, q.b.y + q.b.h * clamp(i / 32, 0.01, 0.99))); of.parts.set(at.map((v) => v[0]), 5120 + mountains * 36); of.parts.set(at.map((v) => v[1]), 5156 + mountains * 36); of.parts[2048 + r.part * 4] = mountains + 1; mountains += 2 } else { of.parts.set(rimOf([q.path], q.b.x, q.b.w, q.b.y + q.b.h), 5120 + mountains * 36); of.parts[2048 + r.part * 4] = ++mountains } } }
  for (const q of plan.pools) z.keep(['bank', plan.vista.age, scene.night, q.river, ...Array.from(q.path, (v) => v.toFixed(0))].join(), () => banks(z, q, C))
  const numbers = new Map(regions.map((r) => [r.f.part ?? -1, r.part])), numberOf = (key: number) => numbers.get(key) ?? -9999
  // a string is laid before the hand that holds it, so that the fingers close over it
  for (const q of plan.cords) cord(z, q.pts, q.w, q.string ? [0.52, 0.018, 0.058] : lab(q.color), dark, gold, vistaBehind(plan, q.pts))
  for (const d of plan.stand) {
    cloth.keep(['worn', d.b.seed, d.b.T.toFixed(1), d.b.n.map((v) => v.toFixed(1)), d.b.p.map((v) => v.toFixed(1)), d.b.sway, plan.vista.age, numberOf(d.fills[0]!.part!), d.fills.length, ...[...d.dye.values()].flatMap((c) => c.map((v) => v.toFixed(2))), ...d.b.arms.map((a) => `${a.m.x.at(-1)!.toFixed(1)},${a.m.y.at(-1)!.toFixed(1)},${a.m.x[20]!.toFixed(1)}`), ...d.b.legs.map((a) => a.m.x.at(-1)!.toFixed(1))].join(), () => stitch(cloth, d, numberOf, scene.key, dark, plan.vista.age))
    for (const s of d.loose) if (!s.closed) { const c = s.neutral ? blend(C('trunk'), gold, 0.18) : lab(look.tint(s.color)); cord(z, s.pts, clamp(s.size / 2, 1.6, 6), c, dark, gold) }
  }
  const floor = regions.find((r) => FLOOR.has(r.f.mat) && r.b.w > 600)
  if (floor) for (const b of plan.thrown) for (const [k, a] of [[1.16, 0.26], [0.92, 0.30], [0.66, 0.34]] as const) z.dab(b.x + b.w * 0.5, b.y + b.h * 0.48, b.w * 0.5 * k, b.h * 0.72 * k, 0, dark, a, 1, 1000 + floor.part)
  rain(z, plan, C)
  if (plan.sheet) {
    const l = Math.hypot(scene.key[0], scene.key[1]) || 1, lx = scene.key[0] / l, ly = scene.key[1] / l
    // a little light on the ground behind each, and the shadow it stands on
    for (const b of plan.sheet.things) { const S = Math.max(b.w, b.h); z.dab(b.x + b.w / 2 + lx * 0.1 * S, b.y + b.h * 0.45, b.w * 0.5 + 0.42 * S, b.h * 0.5 + 0.36 * S, 0, [0.40, 0.016, 0.044], 0.72, 1, 300) }
    for (const b of plan.sheet.things) { const S = Math.max(b.w, b.h); z.dab(b.x + b.w / 2 - lx * 0.12 * S, b.y + b.h + 1, b.w * 0.5 + 0.10 * S, clamp(0.07 * S, 4, 13), 0, dark, 0.80, 0.9, 300) }
    // sun and moon are gilded, as on the ceiling of the Sala delle Asse
    for (const q of scene.lights) if (q.kind !== 'star') { const r = clamp(q.r, 7, 40), m = q.kind === 'moon', c: Lab = m ? [0.80, -0.004, 0.030] : [0.76, 0.022, 0.120], lit: Lab = m ? [0.93, 0, 0.02] : [0.92, 0, 0.105]; z.dab(q.x, q.y, r * 2.6, r * 2.6, 0, c, 0.22, 1, 300); if (!m) for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2 + 0.1, f = i & 1 ? 1.55 : 1.95; z.line([q.x + Math.cos(a) * r * 1.15, q.y + Math.sin(a) * r * 1.15, q.x + Math.cos(a) * r * f, q.y + Math.sin(a) * r * f], r * 0.13, [1, 0.2], c, 0.92, [1, 0.9], 0.4) } z.dab(q.x, q.y, r, r, 0, [c[0] * 0.72, c[1] * 1.3, c[2] * 0.85], 0.98, 0.12); z.dab(q.x + lx * r * 0.12, q.y + ly * r * 0.12, r * 0.86, r * 0.86, 0, c, 0.95, 0.5); z.dab(q.x + lx * r * 0.36, q.y + ly * r * 0.36, r * 0.45, r * 0.4, 0, lit, 0.8, 1) }
    for (const q of plan.sheet.pictures) z.keep(['picture', q.x.toFixed(0), q.y.toFixed(0), q.w.toFixed(0), q.h.toFixed(0), q.seed, plan.vista.age, night].join(), () => hangPicture(z, q, lx, ly, dark, [0.70, 0.026, 0.074]))
  }
  if (plan.made && !plan.stood?.whole) work(z, plan.made, scene.key, numberOf, C, `${plan.vista.age} ${night} ${scene.key[0] > 0}`)
  if (plan.stood?.whole) { const { made } = plan; shadows(z, comp, plan.stood, made ? lying(made) : [], dark, scene.key); cuts(z, scene, comp, plan.stood, made?.of ?? new Set(), dark, C('sunGlow')); if (made) work(z, made, scene.key, numberOf, C, `${plan.vista.age} ${night} ${scene.key[0] > 0}`) }
  for (const [i, g] of plan.organs) organ(z, plan, regions, i, g)
  for (const i of plan.hung) hang(z, plan, i, C('trunk'), dark, gold)
  const crowns = new Map<string, Region[]>()
  for (const r of regions) if (r.f.mat === M.foliage && r.f.object !== undefined && r.size > 9 && !r.f.radial && (r.f.bulge ?? 0) > 0.1 && !BLOOM.has(scene.objects[r.f.object]!.kind)) { const id = CROWN.has(scene.objects[r.f.object]!.kind) ? `${r.f.object}` : `${r.f.object}:${r.b.x.toFixed()}:${r.b.y.toFixed()}`; crowns.set(id, [...(crowns.get(id) ?? []), r]) }
  for (const rs of crowns.values()) { const i = rs[0]!.f.object!, o = scene.objects[i]!, b = CROWN.has(o.kind) ? o.box : rs[0]!.b; if (!plan.firs.has(i) && !plan.palms.has(i)) leaves(z, plan, rs, hash(b.x / 20, b.y / 20)) }
  for (const [i, p] of plan.palms) { const r = regions.find((q) => q.f.object === i && q.f.mat === M.wood && (q.f.bulge ?? 0) > 0.5); if (r) z.keep(['palm', plan.vista.age, night, r.part, scene.key[0] > 0, ...p.ribs.flatMap((q) => Array.from(q, (v) => v.toFixed(0))), ...p.foot.map((v) => v.toFixed(0)), ...p.green.map((v) => v.toFixed(3))].join(), () => crown(z, p, r.part, scene.key, C)) }
  for (const [i, fir] of plan.firs) {
    const r = regions.find((q) => q.f.object === i && q.f.mat === M.foliage && (q.f.bulge ?? 0) > 0.1); if (!r) continue
    const sign = [plan.vista.age, night, plan.firs.size, r.part, scene.key[0] > 0, ...Array.from(fir.crown, (v) => v.toFixed(0)), ...fir.green.map((v) => v.toFixed(3))].join()
    z.keep(['fir', sign].join(), () => needles(z, fir, plan.firs.size, r.part, scene.key, C))
    if (fir.star || fir.balls.length || fir.chains.length) z.keep(['trims', sign, JSON.stringify([fir.balls, fir.chains, fir.star && [fir.star.x, fir.star.y, fir.star.R, fir.star.c]])].join(), () => trims(z, fir, r.part, scene.key, C))
  }
  for (const g of plan.gifts.values()) ribbon(z, g, scene.key[0] >= 0 ? 1 : -1)
  if (plan.stood) nameless(z, plan, plan.stood, C, dark)
  if (plan.under.size) for (const w of wordsOf(scene)) for (const t of w.under) z.keep(['silk', plan.vista.age, scene.key[0] > 0, w.H.toFixed(0), t.color.join(), ...Array.from(t.pts, (v) => v.toFixed(0))].join(), () => silk(z, t, clamp(w.H * 0.036, 4, 8.5), t.neutral ? MADDER : lab(look.tint(t.color)), scene.key[0], plan.vista.floor === 1 && t.box.y > plan.vista.near, C))
  for (const f of comp.fills) if (f.mat === M.foliage && scene.objects[f.object ?? -1]?.kind === 'grass') roots(z, f.paths, dark, lab(f.color), C('sunGlow'))
  for (const [i, o] of scene.objects.entries()) if (CORDS.has(o.kind) && !(o.kind === 'line' && (plan.made?.of.has(i) || plan.sheet?.pictures.some((q) => q.inner.has(i)) || plan.stood || plan.cut.has(i) || plan.under.has(i))) && !plan.steam.of.has(i) && !plan.tied.has(i) && !plan.pools.some((q) => q.object === i)) for (const k of o.strokes) {
    const s = scene.strokes[k]!
    if (o.kind === 'water' && foot(o.box) < plan.vista.far) skein(z, s.pts, seedOf(s.box), s.neutral ? dark : lab(look.tint(s.color)), C('skyLow')); else if (o.kind === 'water') { if (!plan.surf.some((q) => q.line === k)) swell(z, s.pts, hash(s.box.x / 9, s.box.y / 9), C) } else { const w = clamp(s.size / 2, 2, 9), c = s.neutral ? blend(C('trunk'), gold, 0.22) : lab(look.tint(s.color)); cord(z, s.pts, w, c, dark, gold); ply(z, s.pts, w, c, dark, gold, 300) }
  }
  if (plan.vista.floor === 2) for (const h of plan.hulls) afloat(z, h, C)
  // on snow a shadow is blue, and it lies long: away from the light and a little toward us
  if (plan.vista.white) scene.objects.forEach((o, i) => {
    if (o.kind !== 'snowman') return
    const its = regions.filter((r) => r.f.object === i && r.f.mat === M.object && (r.f.bulge ?? 0) > 0.5), low = its.reduce<typeof its[number] | null>((m, r) => (!m || r.b.y + r.b.h > m.b.y + m.b.h ? r : m), null); if (!low) return
    const { b } = low, side = scene.key[0] > 0 ? -1 : 1, foot = b.y + b.h, cx = b.x + b.w / 2, blue = blend(C('water'), C('waterDeep'), 0.55), deepest = blend(C('waterDeep'), C('shadow'), 0.45)
    const heap = C('snow'); for (let k = 0; k < 7; k++) { const u = k / 6 - 0.5; z.dab(cx + u * b.w * 1.05, foot + b.h * (0.02 + 0.10 * u * u), b.w * 0.26, b.h * lerp(0.09, 0.05, Math.abs(u) * 2), 0, heap, 0.40, 1, 300) }
    for (let k = 0; k < 9; k++) { const t = k / 8, r = b.w * lerp(0.46, 0.20, t); z.dab(cx + side * b.w * (0.10 + 1.25 * t), foot - b.h * 0.05 + b.h * 0.10 * t, r, r * 0.24, side * 0.08, blue, lerp(0.34, 0.12, t), 1, 300) }
    z.dab(cx + side * b.w * 0.08, foot - b.h * 0.02, b.w * 0.40, b.h * 0.055, 0, deepest, 0.62, 1, 300); z.dab(cx + side * b.w * 0.04, foot - 1, b.w * 0.26, b.h * 0.022, 0, deepest, 0.70, 0.9, 300)
  })
  for (const q of plan.fires) {
    const own = regions.filter((r) => r.f.object === q.object), at = own.find((r) => r.f.paths[0] === q.under)?.part ?? Math.min(300, ...own.map((r) => r.part)) - 1, near = regions.filter((r) => r.f.object !== undefined && r.size > 7 && !r.back && r.f.mat !== M.shadow && r.f.mat !== M.ground && r.f.mat !== M.field && r.f.mat !== M.sky && r.f.mat !== M.water && r.b.w < 600)
    const around = near.filter((r, k) => near.findIndex((e) => e.part === r.part) === k).map((r) => ({ part: r.part, b: r.b, size: r.size, own: r.f.object === q.object, wood: r.f.mat === M.wood }))
    z.keep(['fire', plan.vista.age, night, at, sign([...q.tongues, ...q.sparks]), ...around.map((r) => [r.part, r.b.x | 0, r.b.y | 0, r.b.w | 0, r.b.h | 0].join(' '))].join(), () => blaze(z, q, { night, mask: at, dark, around }))
  }
  for (const l of scene.lights) if (l.kind === 'lamp' && !plan.fires.some((q) => Math.abs(l.x - q.b.x - q.b.w / 2) < q.b.w && l.y > q.b.y - 5 && l.y < q.b.y + q.b.h * 1.4)) {
    // the wick reaches down to the wax, wherever the flame was drawn
    const top = Math.min(...comp.fills.filter((f) => scene.objects[f.object ?? -1]?.kind === 'candle' && (f.bulge ?? 0) > 0.5).map((f) => Math.min(...f.paths.map((p) => { let y = Infinity, x0 = Infinity, x1 = -Infinity; for (let k = 0; k < p.length; k += 2) { x0 = Math.min(x0, p[k]!); x1 = Math.max(x1, p[k]!); y = Math.min(y, p[k + 1]!) } return l.x > x0 - 20 && l.x < x1 + 20 ? y : Infinity }))))
    flame(z, l.x, l.y, l.r, Number.isFinite(top) ? top + 6 : l.y + l.r * 0.86)
  }
  for (const q of plan.wicks) flame(z, q.x, q.y, q.r, q.y + q.r * 0.9)
  for (const q of plan.posies) bloom(z, q.x, q.y, q.r * 1.12, q.color ? lab(q.color) : [[0.84, 0.030, 0.028], [0.87, 0.006, 0.030], [0.70, 0.085, 0.035]][seedOf({ x: q.x, y: q.y, w: 0, h: 0 }) % 3] as Lab, dark, gold, seedOf({ x: q.x, y: q.y, w: 0, h: 0 }))
  for (const q of plan.wheels) wheel(z, q.x, q.y, q.r, blend(C('wood'), C('path'), 0.35), dark, gold, q.open === true)
  for (const q of plan.lilies) {
    const at = regions.find((r) => r.f.object === q.object && r.f.mat === M.water)?.part ?? -1
    z.keep(['lily', plan.vista.age, night, scene.key[0] > 0, at, q.seed, ...[q.leaf.x, q.leaf.y, q.leaf.w, q.leaf.h, ...q.blooms.flatMap((b) => [b.x, b.y, b.r])].map((v) => v.toFixed(0)), ...q.blooms.map((b) => b.color.map((v) => v.toFixed(2)).join(' '))].join(), () => lily(z, q, scene.key[0], C, lerp(1, 0.55, night), at))
  }
  for (const l of comp.lines) lineOf(z, l, plan, dark, gold)
  for (const [i, g] of plan.glasses) {
    const own = regions.filter((r) => r.f.object === i), at = Math.max(0, ...(own.length ? own : regions.filter((r) => (r.f.object ?? 0) < i)).map((r) => r.part))
    z.keep(['glass', plan.vista.age, night, scene.key[0] > 0, at, ...Array.from(g.bowl, (v) => v.toFixed(0)), ...[g.lip, g.foot, g.stem, g.top && boxOf(g.top.paths)].map((b) => (b ? [b.x, b.y, b.w, b.h].map((v) => v.toFixed(0)).join(' ') : '')), g.wine?.color.map((v) => v.toFixed(2)).join(' ')].join(), () => crystal(z, g, scene.key[0], C, at))
  }
  for (const [k, q] of [...plan.steam.drawn, ...plan.steam.ours].entries()) z.keep(['mist', plan.vista.age, night, scene.key[0] > 0, k < plan.steam.drawn.length, q.w.toFixed(1), ...q.from.map((v) => v.toFixed(0)), ...q.run.x.map((v, j) => `${v.toFixed(0)} ${q.run.y[j]!.toFixed(0)}`)].join(), () => mist(z, q, k < plan.steam.drawn.length ? 1 : 0.55, scene.key[0], C, -1))
  for (const s of plan.sitters) z.keep(['locks', plan.vista.age, s.x.toFixed(1), s.y.toFixed(1), s.H.toFixed(1), s.rot.toFixed(2), s.side, s.cut, s.end.toFixed(2), s.seed, ...s.hair.map((v) => v.toFixed(3))].join(), () => locks(z, s, scene.key[0], plan.vista.age))
}

/** What the brush does for things without a name. */
function nameless(z: Glaze, { scene, look, comp, surf, under }: OilPlan, stood: Standing, C: (r: Role) => Lab, dark: Lab) {
  const own = (i: number, c: Lab) => { const t = scene.objects[i]!.tint; return t ? lab(look.tint(t)) : c }, gold = C('pollen'), of = (h: Standing['heaps'][number]) => [...h.of][0]!
  shoots(z, comp, stood, dark, C('sunGlow'))
  for (const [x, y, r] of stood.blooms) { const h = stood.heaps.find((q) => x > q.b.x - 90 && x < q.b.x + q.b.w + 90 && y > q.b.y - 90 && y < q.b.y + q.b.h + 90); bloom(z, x, y, r, own(h ? of(h) : 0, C('snow')), dark, gold, seedOf({ x, y, w: 0, h: 0 })) }
  for (const h of stood.heaps) if (h.dot && !stood.birds.includes(of(h))) sprout(z, h.b.x + h.b.w / 2, h.b.y + h.b.h / 2, 13, own(of(h), C('snow')), [dark, C('grass'), C('sunGlow'), gold])
  for (const i of stood.waves) for (const k of scene.objects[i]!.strokes) { const s = scene.strokes[k]!; if (!stood.twigs.has(i) && !surf.some((q) => q.line === k)) swell(z, s.pts, hash(s.box.x / 9, s.box.y / 9), C) }
  for (const i of stood.birds) if (!under.has(i)) for (const k of scene.objects[i]!.strokes) { const s = scene.strokes[k]!; skein(z, s.pts, seedOf(s.box), s.neutral ? dark : lab(look.tint(s.color)), C('skyLow'), scene.objects.length < 3 ? 58 : scene.objects.length < 7 ? 32 : 17) }
}

/** A tree is one dark mass of many round ones; toward the light single leaves come out of it, gold on brown green, and its outline is made of them. */
function leaves(z: Glaze, plan: OilPlan, rs: Region[], seed: number) {
  const x0 = Math.min(...rs.map((r) => r.b.x)), y0 = Math.min(...rs.map((r) => r.b.y)), x1 = Math.max(...rs.map((r) => r.b.x + r.b.w)), y1 = Math.max(...rs.map((r) => r.b.y + r.b.h)), w = x1 - x0, h = y1 - y0, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, R = Math.sqrt(w * h) / 2, leaf = clamp(R * 0.030, 1.5, 4.6)
  const { scene, look } = plan, main = rs.reduce((a, b) => (b.b.w * b.b.h > a.b.w * a.b.h ? b : a)), own = lab(main.f.color), deep = blend(lab(look.role('foliageDark', scene.night)), own, 0.12), sun = lab(look.role('sunGlow', scene.night)), k = Math.hypot(scene.key[0], scene.key[1]) || 1, lx = scene.key[0] / k, ly = scene.key[1] / k
  const into = (x: number, y: number) => rs.some((r) => x > r.b.x && x < r.b.x + r.b.w && y > r.b.y && y < r.b.y + r.b.h && r.f.paths.some((p) => inside(p, x, y)))
  z.keep(['leaves', seed, x0, y0, w, h, rs.length, ...own.map((v) => v.toFixed(3)), scene.night].join(), () => {
    /* the round masses it is built of */
    const cell = R * 0.52, balls: [number, number, number][] = []
    for (let j = 0; j * cell < h + cell; j++) for (let i = 0; i * cell < w + cell; i++) { const x = x0 + (i + 0.15 + 0.7 * unit(seed, i, j, 1)) * cell, y = y0 + (j + 0.15 + 0.7 * unit(seed, i, j, 2)) * cell; if (into(x, y)) balls.push([x, y, cell * (0.75 + 0.35 * unit(seed, i, j, 3))]) }
    const lightAt = (x: number, y: number): number => {
      let best = 1e9, lx_ = 0, ly_ = 0
      for (const [bx, by, br] of balls) { const d = Math.hypot(x - bx, y - by) / br; if (d < best) { best = d; lx_ = (x - bx) / br; ly_ = (y - by) / br } }
      const all = ((x - cx) / w) * 2 * lx + ((y - cy) / h) * 2 * ly, one = lx_ * lx + ly_ * ly
      return clamp(0.33 + 0.50 * all + 0.32 * one)
    }
    const put = (n: number, step: number, draw: (x: number, y: number, u: (q: number) => number, lit: number) => void) => { for (let j = 0; j * step < h; j++) for (let i = 0; i * step < w; i++) { const u = (q: number) => unit(seed + n, i, j, q), x = x0 + (i + u(1)) * step, y = y0 + (j + u(2)) * step; if (into(x, y)) draw(x, y, u, lightAt(x, y)) } }
    put(1, R * 0.13, (x, y, u, lit) => z.dab(x, y, R * 0.13, R * 0.11, u(3) * 3, blend(deep, own, 0.10 + 0.55 * lit * lit), 0.80, 0.85))
    put(2, leaf * 1.45, (x, y, u, lit) => {
      const out = Math.atan2(y - cy, x - cx), rim = clamp((Math.hypot((x - cx) / w, (y - cy) / h) * 2 - 0.72) / 0.25), a = out + (u(3) - 0.5) * lerp(5, 2.2, rim), push = rim * leaf * 1.6 * u(4), bright = lit * (0.55 + 0.9 * u(5)), c = bright > 0.50 ? blend(own, sun, clamp((bright - 0.45) * 1.15, 0, 0.62) * clamp((R - 8) / 26, 0.15, 1)) : blend(deep, own, clamp(bright * 1.7))
      z.dab(x + Math.cos(out) * push, y + Math.sin(out) * push, leaf * (0.75 + 0.5 * u(6)), leaf * (0.30 + 0.16 * u(7)), a, c, lerp(0.55, 0.85, bright), 0.5)
    })
  })
}

/** What grows on the ground before us: tufts and a few pale flowers he knew by name, a carpet of them only in the garden of the Annunciation, and in a corner, half in the dark, a plant as crisp as in the grotto. */
export function meadow(z: Glaze, vista: Vista, look: Look) {
  const { edge, near, seed, night } = vista, grassy = LANDS[vista.country]!.soil[2], rich = vista.country === 3 ? 1 : 0.30, room = clamp((800 - near) / 210, 0.4, 1), C = (r: Role) => lab(aged(look, vista.age, r, night)), deep = C('shadow'), green = C('grass'), pale = C('sun')
  const at = (x: number) => edge[Math.min(32, Math.max(0, Math.round((x / 1000) * 32)))]!, foot = (x: number, t: number) => near + (800 - near) * t ** 1.5 + (at(x) - near) * (1 - t)
  for (let row = 0; row < 8; row++) {
    const t = (row + 0.5) / 8, size = lerp(5, 27, t ** 1.2) * room, n = Math.round(lerp(26, 10, t))
    for (let i = 0; i < n; i++) {
      const u = (q: number) => unit(seed, row, i, q), x = ((i + 0.15 + 0.7 * u(1)) / n) * 1000, y = foot(x, t) + (u(2) - 0.5) * size
      if (unit(seed, Math.floor(x / 170), Math.floor(y / 60), 5) < 1 - 0.75 * grassy) continue
      const blades = 5 + Math.floor(u(3) * 5), bloom = u(6) < 0.42 * rich && size > 6
      for (let k = 0; k < blades; k++) {
        const v = (q: number) => unit(seed, row * 40 + i, k, q + 10), a = -Math.PI / 2 + ((k + 0.5) / blades - 0.5) * 1.5 + (v(1) - 0.5) * 0.4, l = size * (0.6 + 0.8 * v(2)), bx = x + (v(3) - 0.5) * size * 0.4, c = blend(blend(deep, green, 0.55 + 0.45 * v(4)), pale, v(5) < 0.25 ? 0.20 : 0.02)
        z.line([bx, y, bx + Math.cos(a) * l * 0.5, y + Math.sin(a) * l * 0.55, bx + Math.cos(a) * l * 1.05 + Math.sign(Math.cos(a)) * l * 0.12, y + Math.sin(a) * l * 0.92], Math.max(0.5, size * 0.042), [1, 0.9, 0.12], c, lerp(0.80, 0.66, t), [0.7, 1, 0.9], 0.6, -1, 5)
      }
      if (bloom) flower(z, x + (u(8) - 0.5) * size, y - size * (0.7 + 0.5 * u(9)), size * 0.17, [C('petal'), C('snow'), C('petalAlt')][Math.floor(u(7) * 3)]!, blend(pale, deep, 0.4), u(10) * 2, lerp(0.95, 0.82, t))
    }
  }
  for (const e of [0, 1]) if ((vista.corners >> e) & 1) corner(z, e ? 1 : -1, seed + e * 7, room, [deep, green, [lerp(0.62, 0.34, night), 0.025, 0.088], pale, C('petal')])
}

function flower(z: Glaze, x: number, y: number, r: number, c: Lab, heart: Lab, turn: number, light: number, mask = -1) {
  for (let k = 0; k < 5; k++) { const a = (k / 5) * Math.PI * 2 + turn, px = x + Math.cos(a) * r * 0.62, py = y + Math.sin(a) * r * 0.46; z.dab(px, py, r * 0.58, r * 0.34, a, [c[0] * light * (Math.sin(a) > 0.3 ? 0.84 : 1), c[1], c[2]], 0.92, 0.35, mask) }
  z.dab(x, y, r * 0.24, r * 0.19, 0, heart, 0.95, 0.5, mask)
}

/** A corner of the grotto: out of the dark come sword leaves with drooping tips and a small bush, thin and golden, every leaf by itself. e: -1 on the left, 1 on the right. */
function corner(z: Glaze, e: number, seed: number, room: number, [dark, green, gold, pale, petal]: [Lab, Lab, Lab, Lab, Lab]) {
  const u = (...k: number[]) => unit(seed, 90, ...k), S = 190 * lerp(0.62, 1, room), x0 = 500 + e * lerp(424, 456, u(1)), y0 = 804, on = -1, deep = blend(dark, green, 0.25)
  for (let k = 0; k < 3; k++) z.dab(500 + e * lerp(500, 440, k / 2), 812 - S * 0.12 * k, S * (1.25 - 0.22 * k), S * (0.66 - 0.06 * k), 0, dark, 0.46, 1, on)
  /* the bush, whose leaves sit in threes on thin stems */
  for (let k = 0; k < 11; k++) {
    const a = -Math.PI / 2 - e * lerp(-0.35, 1.20, (k + u(k, 2)) / 11), l = S * lerp(0.40, 0.86, u(k, 3)), bx = x0 - e * S * lerp(0.02, 0.30, u(k, 4)), tx = bx + Math.cos(a) * l, ty = y0 + Math.sin(a) * l * 0.92, near = k / 11
    z.line([bx, y0, (bx + tx) / 2 + Math.cos(a) * 6, (y0 + ty) / 2 - 8, tx, ty], 0.7, [1, 0.8, 0.5], blend(dark, gold, 0.55), 0.8, [0.3, 1], 0.6, on, 6)
    for (let m = 0; m < 6; m++) {
      const v = (q: number) => u(k, m, q + 5), f = lerp(0.40, 1.02, m / 5), px = lerp(bx, tx, f) + (v(1) - 0.5) * S * 0.09, py = lerp(y0, ty, f) + (v(2) - 0.5) * S * 0.07, r = S * lerp(0.024, 0.040, v(3)), b0 = a + (m % 2 ? 1 : -1) * lerp(0.3, 1.0, v(4)), lit = clamp(0.20 + 0.45 * near + 0.55 * (v(5) - 0.3))
      for (let n = -1; n < 2; n++) { const b = b0 + n * lerp(0.75, 1.05, v(6)); leaf(z, px + Math.cos(b) * r, py + Math.sin(b) * r, r, b, blend(deep, gold, clamp(lit + 0.15 * (v(7 + n) - 0.5))), pale, dark, on) }
    }
  }
  /* sword leaves: the hindmost dark, the foremost gold; some arch over and touch the ground */
  for (let k = 0; k < 24; k++) {
    const v = (q: number) => u(k, q + 40), lean = lerp(-0.75, 0.95, ((k * 7) % 24) / 23) + (v(1) - 0.5) * 0.2, h = S * lerp(0.55, 1.10, v(2)) * (1 - 0.35 * Math.abs(lean)), droop = v(6) < 0.45 ? lerp(0.3, 1, v(7)) : 0.1, bx = x0 + (v(3) - 0.5) * S * 0.13, sx = -e * Math.sin(lean), lit = clamp(0.25 + 0.75 * (k / 24) * lerp(0.7, 1.2, v(5)))
    const kx = bx + sx * h * 0.75, ky = y0 - Math.cos(lean) * h * 0.86, tip = Math.sign(sx || 1) * S * lerp(0.05, 0.30, droop), p = [bx, y0 + 4, bx + sx * h * 0.24, y0 - Math.cos(lean) * h * 0.46, kx, ky, kx + tip * 0.7, ky + S * (-0.07 + 0.10 * droop), kx + tip * 1.15, ky + S * (-0.10 + 0.42 * droop * droop)], w = S * lerp(0.0075, 0.0140, v(4))
    z.line(shifted(p, w * 0.8, 0), w * 1.2, [0.8, 1, 0.8, 0.5, 0.05], dark, 0.55, [1, 1], 0.6, on, 6)
    z.line(p, w, [0.7, 1, 0.9, 0.55, 0.05], blend(deep, gold, lit), 0.95, [0.35, 0.9, 1, 1], 0.3, on, 6)
    if (lit > 0.45) z.line(shifted(p, -w * 0.45, 0), w * 0.32, [0.5, 1, 0.8, 0.4, 0.05], blend(gold, pale, 0.40), 0.62, [0, 0.4, 1, 0.8], 0.7, on, 6)
  }
  for (let k = 0; k < 4; k++) { const v = (q: number) => u(k, q + 80), px = x0 - e * S * lerp(-0.05, 0.62, v(1)), py = y0 - S * lerp(0.42, 0.90, v(2)); z.line([px + e * 4, py + S * 0.3, px + 1, py], 0.6, [1, 0.7], blend(deep, gold, 0.6), 0.7, [0, 1], 0.6, on, 6); flower(z, px, py, S * lerp(0.030, 0.044, v(3)), [petal[0] * 0.92, petal[1], petal[2]], gold, v(4) * 3, 0.95, on) }
}

/** One leaf: dark below, its upper half in the light, and a rib. */
function leaf(z: Glaze, x: number, y: number, r: number, a: number, c: Lab, pale: Lab, dark: Lab, mask: number) {
  const cx = Math.cos(a), sy = Math.sin(a), side = cx > 0 ? 1 : -1
  z.dab(x + r * 0.14, y + r * 0.18, r, r * 0.52, a, dark, 0.60, 0.6, mask)
  z.dab(x, y, r, r * 0.48, a, blend(dark, c, 0.72), 0.95, 0.15, mask)
  z.dab(x + sy * side * r * 0.18, y - cx * side * r * 0.18, r * 0.82, r * 0.24, a, blend(c, pale, 0.12), 0.80, 0.6, mask)
  z.line([x - cx * r * 0.9, y - sy * r * 0.9, x + cx * r * 0.85, y + sy * r * 0.85], Math.max(0.3, r * 0.05), [1, 0.4], dark, 0.45, [1, 0.5], 0.7, mask, 5)
}

/** A flame: blue where it leaves the wick, a clear heart, and a tip that is lost in its own light. */
function flame(z: Glaze, x: number, y: number, r: number, wax: number) {
  const w = r * 0.42, h = r * 1.0
  if (wax > y + h * 0.86 && wax < y + h * 4) z.line([x - 1.5, wax, x + 1.2, (wax + y + h * 0.6) / 2, x, y + h * 0.7], Math.max(1.3, r * 0.05), [1.3, 1, 0.9], [0.16, 0.02, 0.02], 0.92)
  for (let k = 0; k < 3; k++) z.dab(x, y, r * (3.4 - k), r * (3.6 - k), 0, [0.74, 0.050, 0.120], 0.10 + 0.05 * k, 1)
  for (let k = 0; k < 16; k++) { const t = k / 15, s = Math.sin(Math.PI * Math.min(1, t * 1.02 + 0.10)) ** 0.8 * (1 - 0.45 * t); z.dab(x + Math.sin(t * 2.4) * w * 0.12, y + h * (0.62 - 1.5 * t), w * s + r * 0.05, h * 0.20, 0, [lerp(0.80, 0.70, t), lerp(0.045, 0.075, t), 0.135], 0.40, 0.9) }
  for (let k = 0; k < 9; k++) { const t = k / 8, s = Math.sin(Math.PI * (0.16 + 0.8 * t)); z.dab(x + Math.sin(t * 2) * w * 0.08, y + h * (0.48 - 0.92 * t), w * 0.60 * s + r * 0.03, h * 0.17, 0, [0.93, 0.008, 0.085], 0.42, 0.8) }
  z.dab(x, y + h * 0.60, w * 0.46, h * 0.13, 0, [0.42, 0.000, -0.045], 0.55, 1)
  z.line([x, y + h * 0.86, x + w * 0.06, y + h * 0.60, x + w * 0.16, y + h * 0.44], Math.max(0.9, r * 0.035), [1, 0.9, 0.5], [0.16, 0.02, 0.02], 0.9)
}

/** A cart wheel: a rim of bent ash, ten spokes and a brass nave. */
function wheel(z: Glaze, x: number, y: number, r: number, wood: Lab, dark: Lab, gold: Lab, open: boolean) {
  const ring = (f: number, dx: number, dy: number) => Array.from({ length: 66 }, (_, k) => { const a = ((k >> 1) / 32) * Math.PI * 2 - 2.4; return k & 1 ? y + dy + Math.sin(a) * r * f : x + dx + Math.cos(a) * r * f }), lit = blend(wood, gold, 0.45), low = blend(wood, dark, 0.45)
  const n = open ? 14 : 10, thin = open ? 0.62 : 1
  if (!open) z.dab(x, y, r * 0.98, r * 0.98, 0, dark, 0.75, 0.12)
  for (let k = 0; k < n; k++) { const a = (k / n) * Math.PI * 2 + 0.2, c = Math.cos(a), s = Math.sin(a), p = [x + c * r * 0.12, y + s * r * 0.12, x + c * r * 0.5, y + s * r * 0.5, x + c * r * 0.84, y + s * r * 0.84]; z.line(p, r * 0.062 * thin, [1.1, 0.75, 1], low, 0.95, [1, 1], 0.3); z.line(shifted(p, -r * 0.016, -r * 0.022), r * 0.030 * thin, [1.1, 0.75, 1], lit, 0.62, [0.9, 1, 0.6], 0.8) }
  z.line(ring(0.86, 0, 0), r * 0.115 * thin, [1, 1], low, 0.96, [1, 1], 0.2)
  z.line(ring(0.86, -r * 0.012, -r * 0.018), r * 0.060 * thin, [1, 1, 0.8, 0.8, 1], lit, 0.70, [1, 0.8, 0.25, 0.25, 0.9], 0.9)
  z.line(ring(open ? 0.94 : 0.975, 0, 0), r * 0.030, [1, 1], [0.27, 0.004, 0.012], 0.9, [1, 1], 0.4)
  z.dab(x, y, r * 0.20, r * 0.20, 0, [0.34, 0.030, 0.062], 0.98, 0.15); z.dab(x - r * 0.05, y - r * 0.06, r * 0.13, r * 0.12, 0, [0.70, 0.020, 0.110], 0.85, 0.9); z.dab(x, y, r * 0.05, r * 0.05, 0, dark, 0.8, 0.5)
}

/** A line that stands for itself becomes a cord: round, dark, with one lit edge. */
function cord(z: Glaze, pts: ArrayLike<number>, w: number, c: Lab, dark: Lab, gold: Lab, over?: number[]) {
  const body = blend(c, dark, 0.35), lit = blend([Math.max(c[0], 0.48), c[1], c[2]], gold, 0.45)
  z.line(shifted(pts, w * 0.9, w * 1.2), w * 1.8, [0.5, 1, 1, 0.5], dark, 0.30, [0.3, 1, 1, 0.3], 1)
  z.line(pts, w * 1.1, [0.35, 1, 0.92, 1, 0.3], body, 0.94, [1, 1], 0.5)
  // before the dark ground it is as light as peeled willow, or nobody would see it
  if (over) z.line(pts, w * 1.0, [0.35, 1, 0.92, 1, 0.3], blend([Math.max(c[0], 0.56), c[1], c[2]], gold, 0.40), 0.90, over, 0.5)
  z.line(shifted(pts, -w * 0.30, -w * 0.40), w * 0.46, [0.1, 1, 0.8, 1, 0.1], over ? [lit[0] + 0.10, lit[1], lit[2]] : lit, 0.70, [0.1, 1, 0.65, 1, 0.1], 1)
}

/** Two strands twisted round each other: every turn has a lit back, and between two of them it is dark. */
function ply(z: Glaze, pts: ArrayLike<number>, w: number, c: Lab, dark: Lab, gold: Lab, most: number) {
  let L = 0
  for (let i = 2; i < pts.length; i += 2) L += Math.hypot(pts[i]! - pts[i - 2]!, pts[i + 1]! - pts[i - 1]!)
  const n = Math.min(most, Math.floor(L / (w * 1.9))), lit = blend([Math.max(c[0], 0.50), c[1], c[2]], gold, 0.5)
  for (let k = 0; k < n; k++) {
    const t = (k + 0.5) / n
    curveAt(pts, Math.min(1, t + 0.004)); const x1 = on.x, y1 = on.y; curveAt(pts, Math.max(0, t - 0.004)); const a = Math.atan2(y1 - on.y, x1 - on.x) + 0.62, x = (x1 + on.x) / 2, y = (y1 + on.y) / 2
    z.dab(x + Math.cos(a) * w * 0.9, y + Math.sin(a) * w * 0.9, w * 0.95, w * 0.22, a, dark, 0.45, 0.8)
    z.dab(x - w * 0.20, y - w * 0.26, w * 0.82, w * 0.30, a, lit, 0.50, 0.8)
  }
}

/** A cord from the lintel, a brass ring, and below it whatever was drawn. */
function hang(z: Glaze, plan: OilPlan, i: number, c: Lab, dark: Lab, gold: Lab) {
  const o = plan.scene.objects[i]!, fills = plan.comp.fills.filter((f) => f.object === i && f.mat !== M.shadow && f.paths.length), p = o.outline ?? fills.flatMap((f) => f.paths)[0]; if (!p) return
  // it hangs from the point above its own middle, a letter from its highest one
  let A = 0, X = 0, top = Infinity
  const peak = plan.cut.has(i) ? fills.flatMap((f) => f.paths).reduce<[number, number]>((q, s) => { for (let k = 0; k < s.length; k += 2) if (s[k + 1]! < q[1]) q = [s[k]!, s[k + 1]!]; return q }, [0, Infinity])[1] : 0, on_ = plan.cut.has(i) ? fills.flatMap((f) => f.paths).flatMap((s) => Array.from(s).flatMap((v, k) => (k % 2 || s[k + 1]! > peak + 5 ? [] : [v]))) : []
  for (let k = 0, n = p.length; k < n; k += 2) { const j = (k + 2) % n, w = p[k]! * p[j + 1]! - p[j]! * p[k + 1]!; A += w; X += (p[k]! + p[j]!) * w }
  const organ_ = plan.organs.get(i), x = on_.length ? (Math.min(...on_) + Math.max(...on_)) / 2 : organ_ ? organ_.cleft[0] + 0.035 * organ_.U : Math.abs(A) > 1 ? X / (3 * A) : o.box.x + o.box.w / 2, r = clamp(Math.sqrt(o.box.w * o.box.h) * 0.026, 3.4, 6.5)
  for (const f of fills) for (const q of f.paths) for (let k = 0, n = q.length; k < n; k += 2) { const j = (k + 2) % n, x0 = q[k]!, x1 = q[j]!; if (x0 <= x !== x1 <= x) top = Math.min(top, q[k + 1]! + ((q[j + 1]! - q[k + 1]!) * (x - x0)) / (x1 - x0)) }
  if (!Number.isFinite(top)) return
  const y = top - r * 0.7, w = r * 0.30, line = [x + 1.5, -14, x + 0.8, y * 0.5, x, y - r], ring = Array.from({ length: 34 }, (_, k) => { const a = ((k >> 1) / 16) * Math.PI * 2 - 1.6; return k & 1 ? y + Math.sin(a) * r : x + Math.cos(a) * r * 0.86 }), thread = blend(c, gold, 0.18), mask = 300
  z.line(line, w * 1.25, [1, 1], blend(thread, dark, 0.45), 0.94, [1, 1], 0.35, mask, 5)
  z.line(shifted(line, -w * 0.35, 0), w * 0.42, [1, 1], blend(thread, gold, 0.5), 0.55, [0.9, 1], 0.9, mask, 5)
  for (let k = 0, n = Math.min(260, Math.floor(y / (w * 2.6))); k < n; k++) z.dab(x + 0.8, (k + 0.5) * w * 2.6 - 2, w * 1.15, w * 0.34, 0.75, dark, 0.42, 0.7, mask)
  // the knot, its two ends, the ring
  for (const e of [-1, 1]) z.line([x, y - r * 1.5, x + e * r * 1.1, y - r * 1.9, x + e * r * 1.7, y - r * 0.6], w * 0.9, [0.9, 1, 0.5], blend(thread, dark, e > 0 ? 0.45 : 0.15), 0.9, [1, 1], 0.5, mask, 3)
  z.dab(x, y - r * 1.5, r * 0.62, r * 0.55, 0.3, blend(thread, dark, 0.3), 0.96, 0.3, mask); z.dab(x - r * 0.16, y - r * 1.66, r * 0.34, r * 0.2, 0.3, blend(thread, gold, 0.6), 0.6, 1, mask)
  z.line(ring, r * 0.26, [1, 1], [0.36, 0.030, 0.068], 0.97, [1, 1], 0.3); z.line(shifted(ring, -r * 0.06, -r * 0.08), r * 0.11, [0.6, 1, 1, 0.5, 0.6], gold, 0.75, [0.9, 0.5, 0.2, 0.3, 1], 0.8)
}

/** Rain: threads of light over the land and of shade before the sky. A drop is clear: dark above, where it is lit from, bright below. */
function rain(z: Glaze, { rain: { streaks, drops }, scene }: OilPlan, C: (r: Role) => Lab) {
  const pale = C('waterLight'), deep = C('waterDeep')
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, lean = 0, all = 0
  const falls = streaks.slice(0, 400).flatMap((p) => {
    const far = (x: number, y: number) => { let d = -1, at: [number, number] = [x, y]; for (let k = 0; k < p.length; k += 2) { const e = Math.hypot(p[k]! - x, p[k + 1]! - y); if (e > d) { d = e; at = [p[k]!, p[k + 1]!] } } return at }
    let a = far(p[0]!, p[1]!), b = far(a[0], a[1]); if (a[1] > b[1]) [a, b] = [b, a]
    if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 5) return []
    x0 = Math.min(x0, a[0], b[0]); x1 = Math.max(x1, a[0], b[0]); y0 = Math.min(y0, a[1]); y1 = Math.max(y1, b[1]); lean += b[0] - a[0]; all += b[1] - a[1]
    return [[a, b] as const]
  })
  // as in his storm over a valley the rain hangs from the cloud in veils, and the threads are only what one sees of it close by
  if (falls.length > 3 && all > 0 && x1 - x0 > 60) {
    const slope = clamp(lean / all, -1, 1), foot = Math.max(y1 + 40, 650), top = y0 - 24, seed = hash(x0 / 40, y0 / 40), at = (x: number, y: number) => [x + slope * (y - top), y] as const, many = Math.min(9, Math.ceil((x1 - x0) / 42)), mist = blend(pale, deep, 0.35)
    for (let i = 0; i < many; i++) { const x = lerp(x0, x1, (i + 0.5) / many) - slope * (y0 - top) + 16 * (unit(seed, i) - 0.5), w = ((x1 - x0) / many) * lerp(0.55, 1.05, unit(seed, i, 1)); z.line([...at(x, top), ...at(x, lerp(top, foot, 0.5)), ...at(x, foot)], w, [0.8, 1, 1.15], mist, lerp(0.14, 0.30, unit(seed, i, 2)), [0, 1, 0.8, 0], 1) }
    for (let i = 0, n = Math.min(260, Math.round((x1 - x0) * 0.6)); i < n; i++) { const u = (k: number) => unit(seed, i, k), x = lerp(x0 - 8, x1 + 8, u(3)), y = lerp(top + 30, foot - 10, u(4) ** 0.8), l = lerp(16, 54, u(5)); z.line([...at(x, y), ...at(x, y + l)], lerp(0.45, 0.85, u(6)), [0.2, 1, 0.5], u(7) < 0.35 ? deep : pale, lerp(0.25, 0.60, u(8)), [0, 1, 0.3], 0.8) }
  }
  for (const [a, b] of falls) { const u = unit(hash(a[0] / 7, a[1] / 7), 3); z.line([...a, ...b], 2.0, [0.2, 0.7, 1, 0.5], deep, 0.50 + 0.1 * u, [0, 0.7, 1, 0.2], 1); z.line([a[0] - 0.8, a[1], b[0] - 0.8, b[1]], 1.15, [0.2, 0.7, 1, 0.5], pale, 0.92, [0, 0.5, 1, 0.3], 0.7) }
  for (const f of drops.slice(0, 200)) {
    const p = f.paths[0]!; let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9
    for (let k = 0; k < p.length; k += 2) { x0 = Math.min(x0, p[k]!); x1 = Math.max(x1, p[k]!); y0 = Math.min(y0, p[k + 1]!); y1 = Math.max(y1, p[k + 1]!) }
    const x = (x0 + x1) / 2, w = (x1 - x0) / 2, h = y1 - y0, cy = y1 - Math.min(w, h * 0.5), r = Math.min(w, h * 0.5), own = blend(lab(f.color), deep, 0.25), night = scene.night
    z.line([x, y0, x, lerp(y0, cy, 0.5), x, cy], r * 0.98, [0.04, 0.34, 0.98], own, 0.62, [0.8, 1, 1], 0.22, -1, 2)
    z.dab(x, cy, r, r, 0, own, 0.62, 0.14)
    z.dab(x - r * 0.12, cy - r * 0.30, r * 0.74, r * 0.52, 0, blend(own, C('shadow'), 0.55), 0.42, 1)
    z.dab(x + r * 0.20, cy + r * 0.42, r * 0.62, r * 0.42, -0.4, blend(own, pale, 0.85 - 0.3 * night), 0.80, 1)
    z.dab(x - r * 0.40, cy - r * 0.22, r * 0.16, r * 0.22, 0.4, C('snow'), 0.95, 0.5)
  }
}

/** A line that lies nearly flat on the sea, or a scribble to and fro over it: long swells, every pass of the hand by itself and flatter than it was drawn, each broken into crests that thin out at both ends. Higher waves are shapes of their own (waves.ts). */
function swell(z: Glaze, pts: ArrayLike<number>, seed: number, C: (r: Role) => Lab) {
  const foam = blend(C('waterLight'), C('snow'), 0.42), deep = blend(C('waterDeep'), C('shadow'), 0.30), dark: Lab = [deep[0] * 0.7, deep[1], deep[2]], back = blend(C('water'), C('waterLight'), 0.42), passes: number[][] = [[]]
  for (let i = 0, way = 0, last = pts[0]!; i < pts.length; i += 2) { const x = pts[i]!, y = pts[i + 1]!, d = x - last; if (way && d * way < -14) { passes.push([]); way = 0; last = x } if (!way && Math.abs(d) > 14) way = Math.sign(d); if (way ? d * way > 0 : true) { last = way ? x : last; passes[passes.length - 1]!.push(x, y) } }
  for (const [q, p] of passes.entries()) {
    const n = p.length / 2; if (n < 2 || Math.abs(p[n * 2 - 2]! - p[0]!) < 16) continue
    let mx = 0, my = 0, xx = 0, xy = 0; for (let k = 0; k < n; k++) { mx += p[k * 2]! / n; my += p[k * 2 + 1]! / n } for (let k = 0; k < n; k++) { const x = p[k * 2]! - mx; xx += x * x; xy += x * (p[k * 2 + 1]! - my) }
    const slope = clamp(xy / (xx || 1), -0.3, 0.3), flat = passes.length > 1 ? 0.35 : 0.75, line = p.map((v, k) => (k % 2 ? my + slope * (passes.length > 1 ? 0.3 : 1) * (p[k - 1]! - mx) + (v - my - slope * (p[k - 1]! - mx)) * flat : v)), long = Math.abs(p[n * 2 - 2]! - p[0]!), S = lerp(0.6, 1.3, clamp((my - 330) / 470))
    for (let at = 0, k = 0; at < 1; k++) {
      const v = (j: number) => unit(seed, q, k, j), end = Math.min(1, at + (lerp(40, 130, v(1)) * S) / long), run: number[] = [], m = clamp(Math.round(((end - at) * long) / 7), 4, 20); for (let j = 0; j <= m; j++) { curveAt(line, lerp(at, end, j / m)); run.push(on.x, on.y) }
      const down = (d: number) => run.map((c, j) => (j % 2 ? c + d : c)); if ((end - at) * long > 12 * S) { z.line(down(5.2 * S), 4.4 * S, [0.1, 1, 0.8, 0.1], dark, 0.30, [0, 1, 0.9, 0], 1); z.line(down(2.6 * S), 1.9 * S, [0.1, 1, 0.8, 0.1], dark, 0.42, [0, 1, 0.9, 0], 0.9); z.line(run, lerp(0.8, 1.6, v(3)) * S, [0.1, 1, 0.7, 0.1], blend(back, foam, lerp(0.45, 1, v(4))), 0.72, [0, 1, 0.8, 0], 0.75) }
      at = end + (v(5) * v(5) * (passes.length > 1 ? 90 : 26) * S) / long
    }
  }
}

/** What the brush adds to the heart of heart.ts: the turn of the muscle, the fat along the groove, the arteries with their light, and the dark inside the cut vessels. */
function organ(z: Glaze, plan: OilPlan, regions: Region[], i: number, g: Organ) {
  const r = regions.find((q) => q.f.object === i && q.f.paths[0] === g.body); if (!r) return
  const { U, seed } = g, c = lab(r.f.color), mask = 1000 + r.part, u = (...k: number[]) => unit(seed, ...k), red: Lab = [clamp(c[0] * 0.52, 0.22, 0.36), 0.095, 0.052], pale: Lab = [0.74, 0.030, 0.082], sh = (x: number, y: number) => shadeAt(g, x, y, [-0.6, -0.8])
  // fibres wind from the upper left to the lower right
  for (let k = 0; k < 90; k++) {
    const x = g.x + g.w * u(k, 1), y = g.y + g.h * u(k, 2); if (!inside(g.body, x, y)) continue
    const l = U * lerp(0.08, 0.20, u(k, 3)), a = 0.75 + 0.35 * (u(k, 4) - 0.5) - 0.5 * ((x - g.x) / g.w - 0.5), s = sh(x, y), dx = Math.cos(a) * l, dy = Math.sin(a) * l
    z.line([x - dx, y - dy, x + dy * 0.10, y - dx * 0.10, x + dx, y + dy], U * lerp(0.004, 0.011, u(k, 5)), [0.1, 1, 0.1], u(k, 6) < 0.5 ? [c[0] * lerp(1.12, 0.66, s), c[1] * 0.92, c[2]] : [c[0] * lerp(0.80, 0.45, s), c[1] * 0.85, c[2] * 0.8], 0.20, [0, 1, 0], 0.9, mask)
  }
  // fat, pale as ivory, lies in the groove under the auricles and along the great artery
  const y0 = g.cleft[1] + 0.13 * U, lump = (x: number, y: number, k: number) => { if (!inside(g.body, x, y)) return; const s = sh(x, y), q = U * lerp(0.007, 0.024, u(k, 11) ** 1.6); z.dab(x, y, q * lerp(1.2, 2.2, u(k, 17)), q, 1.4 * (u(k, 12) - 0.5), [pale[0] * lerp(1, 0.42, s), pale[1] + 0.02 * s, pale[2] * lerp(1, 0.7, s)], 0.42, 1, mask); if (u(k, 18) < 0.4) z.dab(x - q * 0.4, y - q * 0.4, q * 0.8, q * 0.35, 0, [0.84 * lerp(1, 0.5, s), 0.014, 0.070], 0.26, 1, mask) }
  for (const d of [-1, 1]) for (let k = 0; k < 40; k++) { const t = (k + u(k, 13)) / 40, ex = d < 0 ? g.x : g.x + g.w; lump(lerp(g.cleft[0], ex, t), y0 + U * (0.065 * Math.sin(Math.PI * Math.min(1, t * 1.25)) + 0.050 * (u(k, 14) - 0.5)), k + (d + 2) * 50) }
  for (const v of g.rivers) if (v.w > 0.012 * U) for (let k = 0; k < 22; k++) { curveAt(v.line, k / 22); lump(on.x + (u(k, 15) - 0.5) * 0.045 * U, on.y + (u(k, 16) - 0.5) * 0.02 * U, k + 200) }
  for (const v of g.rivers) {
    const w = Math.max(0.55, v.w * 0.62), t = v.vein ? [0.36, 0.024, 0.004] as Lab : red
    z.line(shifted(v.line, w * 0.7, w * 0.8), w * 1.2, [1, 0.8, 0.3], [0.16, 0.05, 0.03], 0.34, [1, 0.9, 0.2], 0.9, mask); z.line(v.line, w, [1, 0.8, 0.3], t, 0.86, [1, 1, 0.5], 0.5, mask); if (w > 1) z.line(shifted(v.line, -w * 0.3, -w * 0.35), w * 0.32, [1, 0.7, 0.2], [0.66, 0.085, 0.060], 0.55, [1, 0.7, 0.1], 0.9, mask)
  }
  // the vessels are cut open
  for (const t of g.tubes) {
    if (t === g.tubes[4]) continue
    const [x, y, w, a] = t.mouth, q = regions.find((k) => k.f.paths[0] === t.path); if (!q) continue
    const m = 1000 + q.part, e = lab(q.f.color)
    z.dab(x, y, w * 0.42, w * 0.98, a, [Math.min(0.88, e[0] * 1.22), e[1] * 0.7, e[2] * 0.9], 0.9, 0.25, m); z.dab(x + w * 0.03, y + w * 0.04, w * 0.28, w * 0.72, a, [0.15, 0.040, 0.026], 0.96, 0.35, m); z.dab(x + w * 0.10, y + w * 0.12, w * 0.12, w * 0.40, a, [0.32, 0.085, 0.045], 0.45, 0.9, m)
  }
}

/** How much of the ground, and not of the sky, is behind a line, along its way. */
const vistaBehind = ({ vista: v }: OilPlan, pts: ArrayLike<number>): number[] | undefined => (v.floor === 1 ? Array.from({ length: 25 }, (_, i) => { curveAt(pts, i / 24); return clamp((on.y - v.edge[clamp(Math.round(on.x / 31.25), 0, 32)]! + 4) / 16) }) : undefined)

/** No outline anywhere: a contour is left out, a line inside a thing is a thread of shade. */
function lineOf(z: Glaze, l: Line, plan: OilPlan, dark: Lab, gold: Lab) {
  const o = l.object !== undefined && l.object >= 0 ? plan.scene.objects[l.object]! : null
  if (l.role === 'guide' || l.role === 'contour' || (o && CORDS.has(o.kind))) return
  const c = lab(l.color), w = l.width / 2, full = (l.alpha ?? 1) > 0.95
  if (o?.kind === 'car' && (l.role === 'accent' || c[0] > 0.45)) return // no chrome
  // tubes, masts and wheels are built as a dark line with a coloured one in it: here that is one round rod with its own light
  if (l.role === 'accent') { if (full && w > 1.6) cord(z, l.pts, w * 1.15, c, dark, gold); if (w > 1.6 || c[0] > 0.68) return }
  // how much of the ground is behind it, along its way
  if (!o || l.role === 'ink') cord(z, l.pts, w, c, dark, gold, vistaBehind(plan, l.pts))
  else if (o.kind === 'figure') z.line(l.pts, Math.max(1.0, w), [0.4, 1, 0.8, 0.3], blend(c, dark, 0.15), 0.34, [0, 0.8, 1, 0.5, 0], 1) // a seam or a crease
  else z.line(l.pts, Math.max(1.1, w), [0.5, 1, 0.8, 0.4], blend(c, dark, 0.25), clamp((l.alpha ?? 1) * 0.55), [0.5, 1, 1, 0.4], 1)
}
function shifted(p: ArrayLike<number>, x: number, y: number): Float32Array { const o = new Float32Array(p.length); for (let i = 0; i < p.length; i += 2) { o[i] = p[i]! + x; o[i + 1] = p[i + 1]! + y } return o }
