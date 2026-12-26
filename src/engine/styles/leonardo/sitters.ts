/**
 * People. A sitter brings its own shapes (for washes, and to know what hides what) and draws itself with the pen;
 * the page only has to leave it room. Everything is worked out from the visitor's strokes for that one thing.
 */
import { Easel } from '../../compose.ts'
import { mix, toLab } from '../../color.ts'
import { crayon, frame, mid, readHead } from '../../objects/beings.ts'
import { box, path } from '../../shapes.ts'
import type { Look } from '../../style.ts'
import { type CleanStroke, Material as M, type Fill, type Path, type RGB, type Scene, type SceneObject } from '../../types.ts'
import { armMarks, bodyRelief, footLines, fringe, handLines, legMarks, type Limb, limbLines, type Line, type P2, shadeBody, tunic, tunicLines } from './body.ts'
import { outlines } from './flesh.ts'
import { clamp, contour, ease, hash, hatch, lerp, type Nib, RAD, runs, trace, unit } from './hand.ts'
import { cutOf, type Face, readFace, type Stage } from './head.ts'
import { compass, rule } from './nature.ts'
import { isMetal } from './palette.ts'
import { GALL, Mask, sign } from './quill.ts'
import { attire, draw, edges, pull } from './robes.ts'
import { aged, browsOf, frameOf, headIn, seat, sideOf } from './seat.ts'
import { type Arm, bodyOf, type Leg } from './stance.ts'
import { bustPaths, drawBust, drawVisage, facePath, frameIn, hairShapes, type Parts, proportions, type Visage } from './visage.ts'

export interface Sitter {
  object: number
  /** back to front */
  fills: Fill[]
  /** how much of each fill's colour is the visitor's own */
  own: number[]
  draw(s: Stage, part: (f: Fill) => number): void
  /** worked round with the pen already, so no long strokes behind it */
  round?: boolean
  /** circle and square, when they are drawn: middle and radius of the circle */
  measure?: { x: number; y: number; r: number }
  /** lines that were read as something else but are this sitter's shoulders */
  used?: Set<CleanStroke>
  /** the head once more, small and turned the other way, for the margin */
  study(s: Stage, x: number, y: number, r: number): void
}
/** The same person looking the other way, with the lids lowered. */
const again = (s: Stage, v: Visage, x: number, y: number, r: number) => drawVisage(s, { ...v, x: x + v.side * r * 0.1, y, H: r * 0.66, side: -v.side, rot: 0.12, bust: 0, gap: 0, lids: [0.6, 0.6], shut: [0, 0], gaze: [0.05, 0.16], mouth: [v.mouth[0], v.mouth[1], v.mouth[2], v.mouth[3] * 0.4], brow: null, end: Math.min(v.end, 1.3), seed: hash(v.seed, 77) }, { skin: Mask.open, hair: Mask.open, neck: Mask.open, cloth: Mask.open })

/** What lies on a sheet prepared for metal before anybody drew: a woman's head, begun, looking down as the one for the angel in the grotto does. `to`: -1 she looks to the left, 1 to the right; then every sheet has another one. */
export function muse(s: Stage, x: number, y: number, H: number, seed: number, to = 0) {
  const plain: [number, number, number] = [0, 0, 0], side = to ? -to : s.light[0] <= 0 ? 1 : -1, v = (k: number, a: number, b: number, still: number) => (to ? lerp(a, b, unit(seed, k, 71)) : still), lid = v(2, 0.40, 0.66, 0.60)
  drawVisage(s, { x, y, H, side, rot: v(1, 0.02, 0.17, 0.13), wide: v(3, 0.95, 1.03, 1), bust: 0, neckline: 9, foot: 2, eyes: [-0.232, -0.005, 0.282, -0.005], lids: [lid, lid], shut: [0, 0], gaze: [v(4, -0.08, 0.08, 0.02), 0.15], mouth: [0.010, 0.575, v(5, 0.17, 0.20, 0.19), v(6, 0.10, 0.46, 0.42)], mid: new Float32Array(9), gap: 0, nose: [-0.045, 0.445], cut: 0, end: v(7, 0.95, 1.40, 1.25), hair: plain, dress: plain, trim: plain, tint: plain, ...outlines((_y, _k, z) => z), seed, brow: null }, { skin: Mask.open, hair: Mask.open, neck: Mask.open, cloth: Mask.open })
}

/** Brown and black hair needs no brush, the pen draws with that colour; only what is fair, red or blue gets some. */
const dyed = (c: RGB | null): RGB | null => { if (!c) return null; const [L, a, b] = toLab(c), h = (Math.atan2(b, a) * 180) / Math.PI; return L < 0.34 || Math.hypot(a, b) < 0.03 || (h > 34 && h < 96 && L < 0.66) ? null : c }

const fill = (paths: Path[], color: RGB, mat: Fill['mat'], object: number, bulge: number): Fill => ({ type: 'fill', paths, color, mat, bulge, object })

/** Everything the pen has a mark for; whatever else was drawn on a head, a hat or a pair of glasses, stays as it was drawn. */
const KNOWN = new Set(['outline', 'head', 'eye', 'pupil', 'mouth', 'teeth', 'nose', 'ear', 'brow', 'hair', 'cheek'])

export function portrait(scene: Scene, i: number, look: Look, e: Easel): Sitter {
  const { sitting, used, face, by } = seat(scene, i, e, frameOf(scene)), v: Visage = { ...sitting, brow: browsOf(face, frameIn(sitting).own) }, bust = v.bust > 0.5, im = scene.imagination, role = (r: Parameters<Look['role']>[0]) => look.role(r, scene.night)
  const skinC = crayon(e, by.get('outline')), hairC = dyed(crayon(e, by.get('hair'))), fills: Fill[] = [], own: number[] = [], put = (x: Fill, c: RGB | null) => { fills.push(x); own.push(c ? 1 : 0); return x }
  // cloth and hair have no volume of their own here: a glaze along their lower edge would look like a hem
  const body = bust ? bustPaths(v) : null, neck = body && put(fill([body.neck], skinC ?? role('skin'), M.skin, i, 0), skinC), cloth = body && put(fill([body.cloth], role('cloth'), M.cloth, i, 0), null)
  const skin = put(fill([facePath(v)], skinC ?? role('skin'), M.skin, i, 0.4), skinC), hair = hairShapes(v).map((p) => put(fill([p], hairC ?? mix(look.role('paper', 0), role('hair'), 0.2), M.foliage, i, 0), hairC))
  const worn = [...by].flatMap(([k, list]) => (KNOWN.has(k) ? [] : list.filter((s) => !used.has(s)).map((s) => ({ s, f: s.closed && k === 'hat' ? put(fill([s.pts], crayon(e, [s]) ?? role('cloth'), M.cloth, i, 0.4), crayon(e, [s])) : null }))))
  const key = ['portrait', sign([Float32Array.from([v.x, v.y, v.H, v.rot, v.side, v.wide, v.bust, v.neckline, v.foot, v.sill ?? 0, v.cut, v.end, v.gap, ...v.eyes, ...v.lids, ...v.shut, ...v.gaze, ...v.mouth, ...v.nose, ...(v.brow ?? [9])]), v.mid, v.b, ...worn.map((w) => w.s.pts)]), v.seed, im > 0.5].join()
  return {
    object: i, fills, own, used, study: (s, x, y, r) => again(s, v, x, y, r),
    draw(s, part) {
      const top = hair.length ? Math.max(...hair.map(part)) : part(skin), id: Parts = { skin: part(skin), hair: top, neck: neck ? part(neck) : 0, cloth: cloth ? part(cloth) : 0 }
      s.ink.keep([key, ...Object.values(id), s.angle, s.metal, ...worn.map((w) => (w.f ? part(w.f) : 0))].join(), () => {
        if (id.cloth) drawBust(s, v, id.neck, id.cloth)
        drawVisage(s, v, id)
        for (const [k, { s: z, f }] of worn.entries()) {
          const mask = Mask.edge(f ? part(f) : 250), b = z.box, away = (x: number, y: number) => -((x - b.x - b.w / 2) * s.light[0] + (y - b.y - b.h / 2) * s.light[1]) / (0.5 * (Math.abs(s.light[0]) * b.w + Math.abs(s.light[1]) * b.h) + 1)
          contour(s.ink, runs(z.pts, z.closed, z.raw), z.closed, { w: s.firm * 0.85, load: s.load * 0.95, seed: hash(v.seed, 90 + k), mask: () => mask, light: s.light, search: 1, stray: 2.6, over: 6 })
          if (f) hatch(s.ink, [z.pts], false, { angle: s.angle * RAD, pitch: 4.8, w: s.hatch * 0.8, mask: Mask.inside(part(f)), seed: v.seed + k, light: s.light, bend: 0.2, len: 70, tone: (x, y) => 0.75 * ease(-0.1, 0.95, away(x, y)) - 0.02 })
        }
        if (im > 0.5 && !s.metal) proportions(s, v, Mask.open)
      })
    },
  }
}

/* ------------------------------------------------------------------ standing figures */

/** hx, hy, hr: the ring as it was drawn, to know which strokes are the face; skull: the head as it was built (middle, half width, half height), which for a stick man is smaller and stands elsewhere */
/** All outlines of one shape turn the same way, or they would cut holes in each other. */
const turned = (p: Path): Path => { let a = 0; const n = p.length; for (let i = 0; i < n; i += 2) a += p[i]! * p[(i + 3) % n]! - p[(i + 2) % n]! * p[i + 1]!; if (a >= 0) return p; const q = new Float32Array(n); for (let i = 0; i < n; i += 2) { q[i] = p[n - 2 - i]!; q[i + 1] = p[n - 1 - i]! } return q as Path }

export function standing(scene: Scene, i: number, look: Look, e: Easel): Sitter {
  const o = scene.objects[i]!, im = scene.imagination, role = (r: Parameters<Look['role']>[0]) => look.role(r, scene.night)
  const b = bodyOf(scene, i, { circle: !isMetal(look), loose: true }), { q, strokes, others, T, top, hs, headX, n, p, child, girl, group, sway, seed, arms, legs, measured } = b, worn = measured ? null : attire(b), bearded = group && b.man
  /* the man in the circle wears a short tunic with short sleeves; everybody else what `robes.ts` gives them */
  const db = q.dress ? box(q.dress) : null, to = girl && db ? clamp((db.y + db.h - n[1]) / T, 0.5, 0.66) : 0.41, legAt = (h: number) => Math.max(...legs.map(({ m }) => { let x = 0; for (let k = 0; k < m.x.length; k++) if (m.y[k]! <= n[1] + h * T) x = Math.abs(m.x[k]! - p[0]); return x })), flare = Math.max(girl && db ? clamp((db.w / 2 / T) * 1.05, 0.14, 0.26) : 0.108, (legAt(to) / T) + 0.058)
  const short = worn ? null : tunic(n, p, T, to, flare), gown = worn ? worn.gown.shape : short!.body, hem = worn ? worn.hem : short!.hem, sleeve = worn ? worn.sleeves.flatMap((z) => (z.lower ? [z.lower.shape, z.upper.shape] : [z.upper.shape])) : arms.map(({ m }) => m.outline(0, 0.46, 0.0065 * T)), palms = arms.flatMap(({ h }) => [h.palm, ...h.fingers.map((z) => z.tip)])
  /* the head, at its natural size and with whatever face was drawn on it */
  const inHead = strokes.filter((s) => s !== q.head && Math.hypot(mid(s)[0] - q.hx, mid(s)[1] - q.hy) < q.hr * 0.95 && Math.max(s.box.w, s.box.h) < q.hr * 1.8), locks = strokes.filter((s) => s !== q.head && !inHead.includes(s) && !(s.closed && Math.max(s.box.w, s.box.h) < q.hr * 1.1) && s.box.y < q.hy + q.hr * 0.7 && s.box.y + s.box.h < q.hy + q.hr * 3.4 && Math.abs(mid(s)[0] - q.hx) < q.hr * 2 && Math.abs(mid(s)[0] - q.hx) > q.hr * 0.55)
  const read = readFace(readHead(e, q.head ? [q.head, ...inHead] : inHead, {}, q.head ? q.head.pts : null, im), seed), ay = (hs * T) / 2, face: Face = { ...read, f: frame(headX, top + ay, ay * 0.75, ay, 0), hang: locks.length || girl ? 0.9 : read.hang ?? (measured ? 0.1 : null) }, cut = cutOf(face)
  for (const s of [...inHead, ...locks]) q.used.add(s)
  const loose = strokes.filter((s) => !q.used.has(s) && s.thin)
  const skinC: RGB | null = null, own = o.tint ? crayon(e, strokes.filter((s) => q.used.has(s))) : null, hairC = dyed(crayon(e, locks)), skin = role('skin'), body = 2000 + i, fills: Fill[] = [], owns: number[] = [], put = (f: Fill, c: RGB | null) => { fills.push(f); owns.push(c ? 1 : 0); return f }, one = (ps: Path[], c: RGB, mat: Fill['mat'], bulge: number): Fill => ({ ...fill(ps.map(turned), c, mat, i, bulge), part: body })
  if (worn?.cloak) put(one([worn.cloak.shape], mix(role('cloth'), role('stone'), 0.3), M.cloth, 0.05), null)
  put(one(legs.flatMap(({ m, f }) => [m.outline(), f.shape]), skinC ?? skin, M.skin, 0.4), skinC)
  const neckP = worn ? worn.chest : path([n[0] - 0.03 * T, n[1] - 0.06 * T, n[0] - 0.029 * T, n[1] - 0.025 * T, n[0] - 0.062 * T, n[1] - 0.004 * T, n[0] - 0.036 * T, n[1] + 0.02 * T, n[0] + 0.036 * T, n[1] + 0.02 * T, n[0] + 0.062 * T, n[1] - 0.004 * T, n[0] + 0.029 * T, n[1] - 0.025 * T, n[0] + 0.03 * T, n[1] - 0.06 * T])
  put(one([neckP], skinC ?? skin, M.skin, 0.4), skinC)
  const robe = put(one([gown], own ?? role('cloth'), M.cloth, 0.12), own)
  put(one([...arms.map(({ m }) => m.outline()), ...palms], skinC ?? skin, M.skin, 0.4), skinC)
  put(one(sleeve, own ?? role('cloth'), M.cloth, 0.4), own)
  if (worn?.bands.length) put(one(worn.bands.map((z) => z.shape), mix(role('cloth'), role('stone'), 0.3), M.cloth, 0.2), null)
  /* the same head as in a portrait, turned a little, its neck over the neck of the body */
  const middle = others.reduce((a, z) => a + z.box.x + z.box.w / 2, 0) / Math.max(1, others.length), side = group ? (middle > n[0] ? -1 : 1) : sideOf(scene, face), base = headIn(face, ay, side, face.f.x - side * 0.17 * ay, top + ay * 1.02), { shape, wide: full } = group ? aged(base, child, b.man, seed) : { shape: outlines((_, __, z) => z), wide: 1 }, v: Visage = { ...base, wide: full, bust: 0, neckline: 9, foot: 1.95, cut: im <= 0.1 ? 2 : cut === 'long' ? 0 : 1, end: cut === 'long' ? (girl ? 1.75 : 1.35) : 0.85, hair: [0.31, 0.03, 0.04], dress: [0, 0, 0], trim: [0, 0, 0], tint: [0, 0, 0], ...shape, seed: hash(seed, 7), brow: browsOf(face, base.own) }, rim = facePath(v)
  const headF = put(fill([rim], skinC ?? skin, M.skin, i, 0.4), skinC), front = hairShapes(v).map((z) => put(fill([z], hairC ?? mix(look.role('paper', 0), role('hair'), 0.2), M.foliage, i, 0), hairC))
  const key = ['standing', sign([path([n[0], n[1], p[0], p[1], T, hs, to, flare, v.x, v.end, ...(v.brow ?? [9]), face.vm, face.mw, face.smile, face.open, ...face.eyes.flatMap((z) => [z.u, z.v, z.gx, z.shut, z.wide])]), ...arms.map((z) => path([...z.m.x, ...z.m.y])), ...legs.map((z) => path([...z.m.x, ...z.m.y])), ...loose.map((z) => z.pts)]), !!measured, cut, girl, child, bearded, sway].join()
  return {
    object: i, fills, own: owns, round: true, study: (s, x, y, r) => again(s, v, x, y, r), ...(measured && { measure: { x: measured.cx, y: measured.cy, r: measured.R } }),
    draw(s, part) {
      const id = part(robe), skinId = part(headF), hairId = front.length ? Math.max(...front.map(part)) : skinId
      s.ink.keep([key, id, skinId, hairId, s.angle, s.metal].join(), () => {
        const line = (mask: number, at: number, sure = 1): Line => ({ ink: s.ink, w: s.firm * lerp(0.46, 0.9, ease(120, 560, T)), load: s.load, mask, seed: hash(seed, at), light: s.light, sure }), edge = Mask.edge(id, 1.2)
        const legsAt = legs.flatMap(({ m, f }) => [m.outline(), f.shape]), headP = [rim, ...front.flatMap((f) => f.paths)], arm_ = arms.map(({ m }) => m.outline(worn ? 0.5 : 0.42, 2)), over = [...arm_, ...palms, ...(worn ? sleeve : [])], bodies = [...legsAt, gown, ...arms.map(({ m }) => m.outline()), ...palms, ...sleeve, ...headP]
        if (measured) bodies.push(...circled(s, line, { ...measured, T, foot: q.foot, armOf: b.armOf, legOf: b.legOf, hip: b.hip, up: arms.some((z) => z.m.y[z.m.y.length - 1]! < n[1] - 0.02 * T), seed, n }))
        const bands = worn ? worn.bands.map((z) => z.shape) : [], l0 = line(edge, 30)
        if (worn?.cloak) {
          bodies.push(worn.cloak.shape)
          const near = [gown, ...bands, ...legsAt, ...over, ...headP]
          draw(line(edge, 31), worn.cloak, near, { w: 0.92, n: 200 })
          // behind the legs one looks into the cloak: it is dark there, and lighter toward its edges
          hatch(s.ink, [worn.cloak.shape], false, { angle: s.angle * RAD, pitch: clamp(T * 0.0095, 3, 5.4), w: s.hatch * clamp(0.5 + T / 1800, 0.5, 0.8), mask: Mask.inside(id), seed: hash(seed, 33), light: s.light, tone: (x, y) => { const a = Math.abs(x - p[0]) / (0.19 * T); return (0.86 - 0.66 * clamp(a) ** 1.6) * ease(n[1] + 0.02 * T, n[1] + 0.2 * T, y) - 0.05 }, len: clamp(T * 0.16, 20, 80) }, near)
        }
        for (const { m, f, side } of legs) {
          let from = 0
          const low = hem(0.5 + (side * 0.5 * Math.min(0.9, Math.abs(m.at(0.5, 0)[0] - p[0]) / T / flare)))[1]
          while (from < 1.9 && m.at(from, 0)[1] < low - 0.006 * T) from += 0.02
          const l = { ...line(edge, 10 + side), over: worn ? [gown, ...palms] : palms }
          if (from < 1.86) { limbLines(l, m, from); if (T > 190) legMarks(l, m, from) }
          footLines(l, f)
        }
        // whatever hangs behind an arm or a hand ends there
        if (worn) {
          const { gown: g } = worn, hide = [...over, ...bands, ...headP]
          draw(l0, g, hide, { w: 1, n: 300 })
          pull(l0, worn.neckline, 0.7, 1.7, 340, [0.6, 1, 0.8, 1, 0.6], [...bands, ...headP], 3)
          if (girl && !child) pull(l0, worn.neckline.map((z, j) => (j % 2 ? z + 0.009 * T : z)), 0.45, 1.1, 341, [0.2, 0.9, 0.9, 0.2], [...headP, ...over], 3)
          for (const d of [-0.004, 0.006]) pull(l0, worn.belt.map((z, j) => (j % 2 ? z + d * T : z)), 0.6, 1.6, 350 + Math.round(d * 1000), [0.8, 1, 0.9], hide, 4)
          for (const [k, z] of worn.bands.entries()) draw(line(edge, 32 + k), z, [...bands.slice(k + 1), ...headP, ...palms], { w: 0.85, n: 360 + k * 20 })
          for (const [k, z] of worn.sleeves.entries()) {
            const l = line(edge, 40 + k), hand_ = [arms[k]!.h.palm, ...arms[k]!.h.fingers.map((y) => y.tip)], other = palms.filter((y) => !hand_.includes(y))
            edges(l, z.upper.shape, z.root, [gown, ...bands, ...headP], 0.92, 400)
            draw(l, z.upper, [...bands, ...headP, ...other], { w: 0.92, n: 410 }); if (z.lower) draw(l, z.lower, [z.upper.shape, ...headP, ...other], { w: 0.86, n: 460 })
          }
        } else {
          const t = { ...l0, over }
          tunicLines(t, short!, T, girl)
          for (const [k, { m }] of arms.entries()) sleeveLines(line(edge, 40 + k), m, T, 0.46)
        }
        for (const [k, { m, h, side }] of arms.entries()) { const l = line(edge, 20 + side), to_ = worn ? worn.sleeves[k]!.to : 0.42; if (to_ < 1.6) { limbLines(l, m, to_); if (T > 230) armMarks(l, m) } handLines(l, h) }
        // the cords of the neck
        for (const d of [-1, 1]) { pull(l0, [headX + d * 0.029 * T, n[1] - 0.05 * T, lerp(headX, n[0], 0.5) + d * 0.03 * T, n[1] - 0.024 * T, n[0] + d * 0.064 * T, n[1] - 0.006 * T], 0.62, 1.7, 500 + d, [0.9, 1, 0.6], [...bands, ...front.flatMap((f) => f.paths)], 3); pull(l0, [headX + d * 0.024 * T, n[1] - 0.045 * T, n[0] + d * 0.006 * T, n[1] + 0.004 * T], 0.45, 1.1, 503 + d, [0.3, 0.9], bands, 3) }
        // over a low neckline the collarbones
        if (worn && girl && !child) for (const d of [-1, 1]) pull(l0, [n[0] + d * 0.008 * T, n[1] + 0.010 * T, n[0] + d * 0.030 * T, n[1] + 0.006 * T, n[0] + d * 0.056 * T, n[1] + 0.001 * T], 0.42, 1.0, 506 + d, [0.9, 0.8, 0.1], front.flatMap((f) => f.paths), 3)
        for (let k = 0; k < 9; k++) { const y = n[1] - (0.044 - 0.0042 * k) * T, w = 0.027 * T * (1 - 0.03 * k); const x = lerp(headX, n[0], k / 8); pull(l0, [x - w * (0.7 - 0.12 * k), y, x + w * 0.2, y + 0.007 * T, x + w * 0.95, y + 0.002 * T], 0.46, 1.35 - 0.08 * k, 510 + k, [0.3, 0.9, 1], bands, 3) }
        const r = bodyRelief([...legs.map(({ m }) => ({ m, lift: 0.02 })), ...arms.map(({ m }) => ({ m, lift: 0.075, add: worn && !child ? 0.008 * T : 0 }))], [{ p: gown, round: 0.07, lift: 0.035 }, ...palms.map((z) => ({ p: z, round: 0.010, lift: 0.105 }))], T, s.key)
        shadeBody(s, r, T, Mask.inside(id), hash(seed, 70), measured ? 0.42 : 0.3, 1)
        drawVisage(s, v, { skin: skinId, hair: hairId, neck: 0, cloth: 0 })
        if (bearded) beard(s, v, T, hash(seed, 85))
        for (const [k, z] of loose.entries()) contour(s.ink, runs(z.pts, z.closed, z.raw), z.closed, { w: s.firm * 0.7, load: s.load * 0.9, seed: hash(seed, 90 + k), mask: () => edge, light: s.light, search: 1, stray: 2.4, over: 5 })
        if (im > 0.3 && !s.metal) fringe(s.ink, bodies.map(turned), { reach: clamp(T * 0.125, 18, 74), pitch: clamp(T * 0.0118, 4, 6.8), w: s.hatch * lerp(0.6, 0.86, ease(120, 500, T)), seed: hash(seed, 80), light: s.light, mask: Mask.open, tilt: measured ? 0.035 : 0.62 })
      })
    },
  }
}

/** A short beard: hairs that leave the cheeks and meet under the chin. */
function beard(s: Stage, v: Visage, T: number, seed: number) {
  const { on } = frameIn(v), many = T > 240 ? 34 : 20
  for (let k = 0; k < many; k++) {
    const u = (j: number) => unit(seed, k, j), x = lerp(-0.30, 0.56, (k + u(0)) / many), a = 0.76 - 0.30 * ((x - 0.06) / 0.42) ** 2 + 0.16 * u(1), b = Math.max(a + 0.12, (1.17 - 0.62 * ((x - 0.14) / 0.46) ** 2) * lerp(0.92, 1.05, u(2))), bend = (u(3) - 0.5) * 0.12
    trace(s.ink, [...on(x, a), ...on(lerp(x, 0.14, 0.1) + bend, lerp(a, b, 0.5)), ...on(lerp(x, 0.14, 0.28) + bend * 0.3, b)], { w: s.firm * lerp(0.26, 0.42, u(4)), load: lerp(0.9, 1.6, u(5)), color: GALL, mask: Mask.all, seed: hash(seed, k) }, [0.5, 1, 0.1], 2.4)
  }
}

function sleeveLines(l: Line, m: Limb, T: number, cuff: number) {
  const add = 0.0065 * T, nib = (w: number, load: number, n: number): Nib => ({ w: l.w * w, load, color: GALL, mask: l.mask, seed: hash(l.seed, n) }), pt = (s: number, e: number) => m.at(s, e, add)
  trace(l.ink, [...pt(0.02, 1), ...pt(0.15, 1), ...pt(0.3, 1), ...pt(0.46, 1), ...(cuff > 0.5 ? [...pt(0.7, 1), ...pt(cuff, 1)] : [])], nib(0.85, 1.85, 0), [0.5, 0.9, 1, 1], 4); trace(l.ink, [...pt(0.2, -1), ...pt(0.32, -1), ...pt(0.46, -1), ...(cuff > 0.5 ? [...pt(0.7, -1), ...pt(cuff, -1)] : [])], nib(0.9, 1.9, 1), [0.5, 1, 1.1], 4)
  // the opening is an ellipse seen a little from below
  trace(l.ink, [...pt(cuff, 1), ...pt(cuff + 0.04, 0.5), ...pt(cuff + 0.05, 0), ...pt(cuff + 0.04, -0.5), ...pt(cuff, -1)], nib(0.75, 1.75, 2), [1, 0.9, 0.7, 0.9, 1.1], 3)
  // a long sleeve is wrinkled in the bend of the elbow
  if (cuff > 0.5) { for (let i = 0; i < 6; i++) { const s = 0.40 + 0.045 * i, e = i % 2 ? 1 : -1; trace(l.ink, [...pt(s, e * 0.95), ...pt(s + 0.03, e * 0.35), ...pt(s + 0.015, -e * 0.2)], nib(0.5, 1.25, 20 + i), [1, 0.8, 0.05], 3) } return }
  for (let i = 0; i < 6; i++) { const e = lerp(-0.8, 0.8, i / 5), s = 0.47 - (0.1 + 0.16 * unit(l.seed, i)); trace(l.ink, [...m.at(0.48, e, 0), ...m.at((0.48 + s) / 2, e * 0.86, 0), ...m.at(s, e * 0.7, 0)], nib(0.48, 1.2, 4 + i), [1, 0.7, 0.05], 3) }
}

interface Round { cx: number; cy: number; R: number; T: number; foot: number; n: P2; seed: number; up: boolean; armOf: (side: number, a: P2 | null, far: P2 | null, elbow: P2 | null, ghost?: number) => Arm; legOf: (side: number, to: P2, way: number) => Leg; hip: (side: number) => P2 }
/** The circle from the navel, the square as high as the man, and the other pose, paler: arms level or raised, feet together. */
function circled(s: Stage, line: (mask: number, at: number, sure?: number) => Line, c: Round): Path[] {
  const { ink } = s, { cx, cy, R, T, foot: by } = c, nib = (w: number, load: number, n: number): Nib => ({ w: s.firm * w, load, color: GALL, mask: Mask.open, seed: hash(c.seed, 500 + n) }), a = T / 2, ty = by - T, bodies: Path[] = []
  compass(ink, cx, cy, R, nib(0.5, 1.15, 0), 1.2, 6.42); compass(ink, cx + 0.7, cy - 0.5, R * 1.003, nib(0.34, 0.5, 1), 3.7, 2.4)
  for (const [i, [x0, y0, x1, y1]] of ([[cx - a, by, cx + a, by], [cx - a, ty, cx + a, ty], [cx - a, by, cx - a, ty], [cx + a, by, cx + a, ty]] as const).entries()) { rule(ink, x0, y0, x1, y1, nib(0.52, 1.2, 3 + i), 4); rule(ink, x0 + 1, y0 + 0.8, x1 + 1, y1 + 0.6, nib(0.3, 0.45, 13 + i), 12) }
  // the other pair of arms and legs, less sure than the first
  for (const side of [-1, 1]) {
    const up = c.up ? 0.0 : -0.5, g = c.armOf(side, null, null, null, side > 0 ? up : Math.PI - up), l = line(Mask.open, 60 + side, 0.72)
    limbLines(l, g.m, 0.3); armMarks({ ...l, sure: 0.5 }, g.m); handLines(l, g.h)
    const f = c.legOf(side, [c.hip(0)[0] + side * 0.046 * T, by], side > 0 ? 1 : 0), k = line(Mask.open, 70 + side, 0.72)
    limbLines(k, f.m, 0.3); legMarks({ ...k, sure: 0.5 }, f.m, 0.3); footLines(k, f.f)
    bodies.push(g.m.outline(), g.h.palm, ...g.h.fingers.map((z) => z.tip), f.m.outline(), f.f.shape)
  }
  // the measure under his feet: fingers at the ends, then palms
  if (by < 768) { const y = by + 17; rule(ink, cx - a, y, cx + a, y, nib(0.42, 0.95, 20), 3); for (const e of [-1, 1]) for (let i = 0; i <= 10; i++) { const d = i < 5 ? i * 0.0104 : 0.0417 * (i - 4); rule(ink, cx + e * (a - d * T), y - 4.5, cx + e * (a - d * T), y + 1, nib(0.42, 1.1, 21 + i + (e > 0 ? 20 : 0)), 0.5) } }
  return bodies
}
export type { SceneObject }
