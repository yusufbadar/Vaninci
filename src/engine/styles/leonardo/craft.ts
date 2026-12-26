/**
 * Things without a name, built in oil. Every one gets the stuff that stuffs.ts chooses for it, and the brush adds what
 * tells that stuff from another: nails and lit edges on boards, ribs under the linen, hairs that break the outline,
 * cracks in the rock. What was drawn inside a thing is a fold, a seam or a batten there, never a black wire.
 */
import { fromLab } from '../../color.ts'
import type { Look, Role } from '../../style.ts'
import { Material as M, type CleanStroke, type Composition, type Fill, type Path, type Scene } from '../../types.ts'
import { blend, type Glaze, type Lab, lab } from './glaze.ts'
import { clamp, curveAt, drift, hash, lerp, on, unit } from './hand.ts'
import { inside } from './nature.ts'
import { MADDER } from './silk.ts'
import { isHand, legsOf, len, shapeOf, type Shape, type Solid, solidsOf, type Stretch, stretches, type Stuff, stuffFor } from './stuffs.ts'
import { bead, soft, type Standing } from './things.ts'

/** One body of one stuff. */
export interface Piece extends Shape { stuff: Stuff; part: number; object: number; c: Lab; /** which way boards, hairs and threads run */ way: number; /** how wide a board is, how long a hair */ wide: number; seed: number; /** faces the builders turned toward us stay smooth */ built: boolean }
export interface Beam { a: [number, number]; b: [number, number]; w: number; c: Lab; part: number; object: number; seed: number; /** another begins where it ends */ joined: [boolean, boolean] }
interface Rod { p: number[]; w: number; c: Lab; part: number }
export interface Fold { p: number[]; on: Piece; c: Lab | null; bend: number; L: number }
export interface Crafted { of: Set<number>; fills: Fill[]; pieces: Piece[]; beams: Beam[]; rods: Rod[]; folds: Fold[]; ribbons: { t: CleanStroke; w: number; c: Lab }[]; beads: { t: CleanStroke; on: Piece; down: number }[]; pegs: [number, number, number][]; lashings: { x: number; y: number; w: number; under: Beam; over: Beam }[] }

/** Weathered oak, unbleached linen, a russet coat, limestone, ash. */
const TONE: Record<Stuff, readonly Lab[]> = {
  board: [[0.50, 0.022, 0.056], [0.46, 0.024, 0.054], [0.54, 0.018, 0.054]], timber: [[0.54, 0.020, 0.060], [0.49, 0.022, 0.056]], linen: [[0.80, 0.006, 0.046], [0.76, 0.008, 0.050]],
  fur: [[0.55, 0.036, 0.068], [0.58, 0.034, 0.070], [0.51, 0.036, 0.064]], rock: [[0.60, 0.006, 0.030], [0.55, 0.008, 0.032]], skin: [[0.80, 0.034, 0.062]], ribbon: [MADDER, [0.36, -0.018, -0.052], [0.42, -0.050, 0.040]],
}
const MATTER: Record<Stuff, Fill['mat']> = { board: M.wood, timber: M.wood, linen: M.cloth, fur: M.object, rock: M.stone, skin: M.skin, ribbon: M.cloth }
/** How far each swells: boards are flat, linen is drawn tight, a beast is round. */
const SWELL: Record<Stuff, number> = { board: 0.10, timber: 0.10, linen: 0.24, fur: 0.85, rock: 0.55, skin: 0.60, ribbon: 0.2 }
/** touches.ts writes these into the table of parts, where the shaders find them. */
export const KIND: Partial<Record<Stuff, number>> = { board: -5, rock: -6, linen: -7, timber: -9 }
const PART = 60000

const moved = (p: ArrayLike<number>, y: number) => Array.from(p, (v, i) => (i & 1 ? v + y : v))
/** The way a shape stretches, and how much longer than wide it is. */
function axisOf(p: ArrayLike<number>): { a: number; k: number } {
  let mx = 0, my = 0; const n = p.length / 2; for (let i = 0; i < p.length; i += 2) { mx += p[i]! / n; my += p[i + 1]! / n }
  let xx = 0, yy = 0, xy = 0; for (let i = 0; i < p.length; i += 2) { const x = p[i]! - mx, y = p[i + 1]! - my; xx += x * x; yy += y * y; xy += x * y }
  const d = Math.hypot(xx - yy, 2 * xy); return { a: 0.5 * Math.atan2(2 * xy, xx - yy), k: Math.sqrt((xx + yy + d) / Math.max(1e-6, xx + yy - d)) }
}
/** A strip round a line, thinner toward its ends. */
function strip(p: ArrayLike<number>, w: (t: number) => number): Path {
  const n = p.length >> 1, l: number[] = [], r: number[] = []
  for (let k = 0; k < n; k++) { const a = Math.max(0, k - 1) * 2, b = Math.min(n - 1, k + 1) * 2, dx = p[b]! - p[a]!, dy = p[b + 1]! - p[a + 1]!, m = Math.hypot(dx, dy) || 1, h = w(k / (n - 1)); l.push(p[k * 2]! - (dy / m) * h, p[k * 2 + 1]! + (dx / m) * h); r.push(p[k * 2 + 1]! - (dx / m) * h, p[k * 2]! + (dy / m) * h) }
  return new Float32Array([...l, ...r.reverse()])
}
const crossing = (p: Beam, q: Beam): [number, number] | null => { const ax = p.b[0] - p.a[0], ay = p.b[1] - p.a[1], bx = q.b[0] - q.a[0], by = q.b[1] - q.a[1], d = ax * by - ay * bx; if (Math.abs(d) < 0.25 * Math.hypot(ax, ay) * Math.hypot(bx, by)) return null; const cx = q.a[0] - p.a[0], cy = q.a[1] - p.a[1], t = (cx * by - cy * bx) / d, s = (cx * ay - cy * ax) / d; return t > 0.08 && t < 0.92 && s > 0.08 && s < 0.92 ? [p.a[0] + ax * t, p.a[1] + ay * t] : null }

/** Fingers drawn in one go, with nothing where the wrist would be, are a hand all the same. */
const handsIn = (scene: Scene, of: Iterable<number>): Solid[] => [...of].flatMap((i) => {
  const o = scene.objects[i]!, t = scene.strokes[o.strokes[0]!]!, p = t.pts, n = p.length, S = Math.max(t.box.w, t.box.h); if (o.strokes.length > 1 || !t.thin || S < 120) return []
  const s = shapeOf(p); if (!isHand(s)) return []
  // the wrist rounds out below, and no line between two fingers runs down past it
  const bx = p[0]! - p[n - 2]!, by = p[1]! - p[n - 1]!, l = Math.hypot(bx, by) || 1, up = s.tips.reduce((m, q) => m - q.dx * by + q.dy * bx, 0) > 0 ? 1 : -1, nx = (-by / l) * up, ny = (bx / l) * up, q = Array.from(p)
  for (let k = 0; k < n; k += 2) { const d = (p[k]! - p[0]!) * nx + (p[k + 1]! - p[1]!) * ny, by_ = 0.10 * S * clamp(Math.min(k, n - 2 - k) / (0.12 * n)) - d; if (by_ > 0) { q[k]! += nx * by_; q[k + 1]! += ny * by_ } }
  for (let k = 1; k < 9; k++) { const u = k / 9, d = 0.20 * S * Math.sin(Math.PI * u) ** 0.6; q.push(p[n - 2]! + bx * u - nx * d, p[n - 1]! + by * u - ny * d) }
  return [{ ...shapeOf(new Float32Array(q)), object: i, fills: [], built: false }]
})

/** Builds every thing of a drawing in which nothing has a name. `skip`: heaps that are something else already: birds, a twig, a word. */
export function crafted(scene: Scene, base: Composition, s: Standing, look: Look, skip: (h: Standing['heaps'][number]) => boolean, /** for a pen, which needs an outline round everything */ edged = false): Crafted {
  const out: Crafted = { of: new Set(), fills: [], pieces: [], beams: [], rods: [], folds: [], ribbons: [], beads: [], pegs: [], lashings: [] }; let part = PART
  // a line that ends close to a body belongs to it: a leg that does not quite reach
  const bodily = s.heaps.filter((h) => !h.thin && !h.dot && !skip(h)), heaps = s.heaps.filter((h) => !h.dot && !skip(h)).map((h) => ({ ...h, of: new Set(h.of) })), gone = new Set<number>()
  s.heaps.forEach((h) => { if (!h.thin || h.dot || skip(h)) return; let best: { q: (typeof bodily)[number]; d: number } | null = null; for (const q of bodily) { const S = Math.max(q.b.w, q.b.h); if (Math.max(h.b.w, h.b.h) > 0.9 * S) continue; for (const i of h.of) for (const k of scene.objects[i]!.strokes) { const p = scene.strokes[k]!.pts; for (const e of [0, p.length - 2]) { const d = Math.hypot(Math.max(q.b.x - p[e]!, 0, p[e]! - q.b.x - q.b.w), Math.max(q.b.y - p[e + 1]!, 0, p[e + 1]! - q.b.y - q.b.h)); if (d < 0.14 * S && (!best || d < best.d)) best = { q, d } } } } if (best) { const to = heaps.find((x) => x.of.has([...best!.q.of][0]!))!; for (const i of h.of) { to.of.add(i); gone.add(i) } } })
  for (const h of heaps) {
    if (h.thin && [...h.of].some((i) => gone.has(i))) continue
    const strokes = [...h.of].flatMap((i) => scene.objects[i]!.strokes.map((k) => scene.strokes[k]!)), given = [...solidsOf(base.fills, (f) => h.of.has(f.object!)), ...(h.thin ? handsIn(scene, h.of) : [])], lines = stretches(strokes, given), stuff = !given.length && strokes.some((t) => !t.neutral && t.color[2] > t.color[0] + 0.25) ? 'ribbon' : stuffFor(given, lines, strokes), first = strokes[0]?.box ?? h.b, seed = hash(first.x / 14, first.y / 14, 77), size = Math.max(h.b.w, h.b.h), tones = TONE[stuff]
    if (!given.length && !lines.length) continue
    for (const i of h.of) out.of.add(i)
    const lead = [...h.of][0]!, dye = (o: number, own: CleanStroke | null, c: Lab): Lab => { const t = own && !own.neutral ? own.color : scene.objects[o]?.tint; if (!t) return c; const v = lab(look.tint(t)); return [clamp(lerp(v[0], c[0], 0.25), 0.24, 0.84), v[1], v[2]] }
    const lay = (f: Omit<Fill, 'type' | 'object'>, o = lead) => out.fills.push({ type: 'fill', object: o, ...f } as Fill), solids = given.slice().sort((a, b) => (scene.objects[a.object]?.z ?? 0) - (scene.objects[b.object]?.z ?? 0))
    const main = solids.reduce<Solid | null>((a, b) => (!a || b.area > a.area ? b : a), null), made = new Map<Solid, Piece>()
    solids.forEach((q, k) => {
      const c0 = tones[(hash(seed, 3) + k) % tones.length]!, small = main !== q && inside(main!.path, q.b.x + q.b.w / 2, q.b.y + q.b.h / 2) && q.area < 0.4 * main!.area, ax = axisOf(q.path)
      // what lies on a beast is its paler belly or muzzle
      const c = dye(q.object, scene.strokes[scene.objects[q.object]?.strokes[0] ?? -1] ?? null, stuff === 'fur' && small ? [c0[0] + 0.13, c0[1] * 0.6, c0[2] * 0.85] : c0), way = stuff === 'fur' ? (ax.k > 1.5 ? ax.a : 1.15 + 0.3 * (unit(seed, k) - 0.5)) : stuff === 'board' ? (ax.k > 1.25 ? ax.a : unit(seed, k, 5) < 0.5 ? 0 : Math.PI / 2) : ax.a
      const path = new Float32Array(moved(q.path, h.down)), host = small && stuff === 'fur' ? made.get(main!)?.part : undefined, piece: Piece = { ...shapeOf(stuff === 'board' || stuff === 'linen' ? path : soft(soft(path))), stuff, part: host ?? ++part, object: q.object, c, way, wide: stuff === 'board' ? clamp(Math.min(q.b.w, q.b.h) * 0.16, clamp(Math.min(q.b.w, q.b.h) * 0.24, 3.5, 13), 27) : clamp(size * 0.022, 4, 9), seed: hash(seed, k), built: q.built && stuff !== 'fur' }
      made.set(q, piece); out.pieces.push(piece)
      if (piece.built) { const L0 = lab(q.fills.at(-1)!.color)[0]; for (const f of q.fills) { const p = f.paths.map((r) => new Float32Array(moved(r, h.down))); lay({ paths: p, color: fromLab([clamp(c[0] + 0.55 * (lab(f.color)[0] - L0) + 0.05, 0.2, 0.86), c[1], c[2]]), mat: MATTER[stuff], bulge: 0.02, flow: { mode: 'angle', at: [way], force: 1 } }, q.object) } return }
      lay({ paths: [piece.path], color: fromLab(c), mat: MATTER[stuff], bulge: SWELL[stuff] * (small && host === undefined ? 0.45 : 1), part: piece.part, flow: { mode: 'angle', at: [way], force: 1 } }, q.object)
    })
    const own = (l: Stretch) => (l.stroke.neutral ? null : lab(look.tint(l.stroke.color)))
    for (const l of lines) if (l.on) { const on = made.get(l.on)!; out.folds.push({ p: h.down ? moved(l.p, h.down) : l.p, on, c: own(l), bend: l.bend, L: l.L }) }
    for (const t of strokes) if (t.thin && Math.max(t.box.w, t.box.h) < Math.min(34, 0.24 * size) && Math.min(t.box.w, t.box.h) > 0.55 * Math.max(t.box.w, t.box.h)) { const x = t.box.x + t.box.w / 2, y = t.box.y + t.box.h / 2, on = solids.filter((q) => inside(q.path, x, y)).at(-1); if (on) out.beads.push({ t, on: made.get(on)!, down: h.down }) }
    const beams0 = out.beams.length, limb = clamp(size * 0.025, clamp(size * 0.035, 1.3, 5.5), 13)
    for (const l of lines) if (!l.on) {
      const p = h.down ? moved(l.p, h.down) : l.p
      if (stuff === 'ribbon' && edged) { const c = own(l) ?? tones[hash(seed, 9) % tones.length]!; for (const q of bands(p, clamp(size * 0.024, clamp(size * 0.036, 1.8, 6), 13))) if (part < PART + 120) lay({ paths: [q.path], color: fromLab(q.face ? [0.80, c[1], c[2]] : [0.42, c[1], c[2]]), mat: M.cloth, bulge: 0.16, part: ++part, flow: { mode: 'contour', force: 0.9 } }, scene.objects.findIndex((o) => o.strokes.some((i) => scene.strokes[i] === l.stroke))); continue }
      if (stuff === 'ribbon') { out.ribbons.push({ t: l.stroke, w: clamp(size * 0.021, clamp(size * 0.03, 1.2, 4.5), 11), c: own(l) ?? tones[hash(seed, 9) % tones.length]! }); continue }
      if (stuff === 'fur' || stuff === 'skin') {
        // it grows out of the body it touches, and thins out where it ends in the air
        const near = (x: number, y: number) => { let d = 1e9, u = x, v = y; for (const q of solids) for (let k = 0; k < q.path.length; k += 2) { const e = Math.hypot(q.path[k]! - x, q.path[k + 1]! - y); if (e < d) { d = e; u = q.path[k]!; v = q.path[k + 1]! } } return { d, u, v } }
        const A = near(l.p[0]!, l.p[1]!), B = near(l.p.at(-2)!, l.p.at(-1)!), w = limb * 1.25, reach = 0.16 * size, host = main ? made.get(main)! : null, c = own(l) ?? host?.c ?? tones[0]!
        // a leg that stops short of the body is led into it
        const root = (e: typeof A, x: number, y: number) => { if (e.d < 3 || e.d > reach) return []; const k = 1 + (w * 1.2) / e.d; return [x + (e.u - x) * k, y + (e.v + h.down - y) * k] }, a = root(A, p[0]!, p[1]!), b = root(B, p[p.length - 2]!, p[p.length - 1]!), way = [...a, ...Array.from(p), ...b]
        const path = strip(way, (t) => w * (A.d > reach ? Math.min(1, 0.5 + 0.8 * t) : 1) * (B.d > reach ? Math.min(1, 1.3 - 0.8 * t) : 1))
        const piece: Piece = { ...shapeOf(path), stuff, part: ++part, object: lead, c, way: axisOf(path).a, wide: clamp(size * 0.016, 3, 6), seed: hash(seed, part), built: false }; out.pieces.push(piece)
        out.fills.splice(0, 0, { type: 'fill', object: lead, paths: [path], color: fromLab(c), mat: MATTER[stuff], bulge: 0.8, part: piece.part, flow: { mode: 'angle', at: [piece.way], force: 1 } } as Fill); continue
      }
      const c0 = own(l) ?? TONE.timber[hash(seed, 4) % 2]!, legs = l.bend < 0.05 ? [[p[0]!, p[1]!, p.at(-2)!, p.at(-1)!]] : legsOf(p), real = legs.filter(([a, b, c, d]) => Math.hypot(c! - a!, d! - b!) > 26)
      // beside a rock or a cloth it is a stick, not a squared beam
      const turns = stuff === 'rock' || stuff === 'linen' || legs.length > 2 && legs.reduce((s, [a, b, c, d]) => s + Math.hypot(c! - a!, d! - b!), 0) / legs.length < 46
      if (turns || !real.length || out.beams.length > 60) { const w = limb * 0.62, path = strip(p, () => w); out.rods.push({ p, w, c: c0, part: ++part }); lay({ paths: [path], color: fromLab(c0), mat: M.wood, bulge: 0.7, part, flow: { mode: 'contour', force: 0.9 } }); continue }
      legs.forEach(([x0, y0, x1, y1], k) => {
        const l0 = Math.hypot(x1! - x0!, y1! - y0!); if (l0 < 9) return
        const c: Lab = [c0[0] + 0.05 * (unit(seed, k, l.L | 0) - 0.5), c0[1], c0[2]]; out.beams.push({ a: [x0!, y0!], b: [x1!, y1!], w: limb, c, part: ++part, object: lead, seed: hash(seed, k, l.p[0]! / 8), joined: [k > 0, k < legs.length - 1] })
        if (k) out.pegs.push([x0!, y0!, limb * 0.30])
      })
    }
    const beams = out.beams.slice(beams0)
    for (const [i, q] of beams.entries()) {
      const dx = q.b[0] - q.a[0], dy = q.b[1] - q.a[1], l = Math.hypot(dx, dy), ux = dx / l, uy = dy / l, over = limb * 0.92
      // at a joint the timbers lap over each other; a free end is sawn off square
      const x0 = q.a[0] - ux * (q.joined[0] ? over : 0), y0 = q.a[1] - uy * (q.joined[0] ? over : 0), x1 = q.b[0] + ux * (q.joined[1] ? over : 0), y1 = q.b[1] + uy * (q.joined[1] ? over : 0), nx = -uy * limb, ny = ux * limb
      const at = Array.from({ length: Math.max(2, Math.ceil(l / 24)) + 1 }, (_, k, all = Math.max(2, Math.ceil(l / 24))) => k / all), side = (g: number) => at.flatMap((t) => { const b = 0.5 * (drift(t * l / 60, q.seed + g) - 0.5); return [lerp(x0, x1, t) + g * nx + nx * b * 0.3, lerp(y0, y1, t) + g * ny + ny * b * 0.3] }), far = side(-1), back: number[] = []; for (let k = far.length - 2; k >= 0; k -= 2) back.push(far[k]!, far[k + 1]!)
      lay({ paths: [new Float32Array([...side(1), ...back])], color: fromLab(q.c), mat: M.wood, bulge: 0.12, part: q.part, flow: { mode: 'angle', at: [Math.atan2(dy, dx)], force: 1 } })
      for (let j = 0; j < i; j++) { const x = crossing(beams[j]!, q); if (x) out.lashings.push({ x: x[0], y: x[1], w: limb, under: beams[j]!, over: q }) }
    }
  }
  return out
}

const mask = (n: number) => 1000 + n
const off = (p: ArrayLike<number>, x: number, y: number) => Float32Array.from({ length: p.length }, (_, i) => p[i]! + (i & 1 ? y : x))

/** The brush on all of it. `numberOf`: what the shaders call a part. `lying`: there is ground under it. */
export function work(z: Glaze, k: Crafted, key: readonly number[], numberOf: (part: number) => number, C: (r: Role) => Lab, sign: string) {
  const l = Math.hypot(key[0]!, key[1]!) || 1, lx = key[0]! / l, ly = key[1]! / l, dark = C('shadow'), pale = C('sunGlow')
  for (const q of k.pieces) if (!q.built) z.keep(['piece', sign, q.stuff, numberOf(q.part), q.seed, q.way.toFixed(2), ...q.c.map((v) => v.toFixed(3)), ...Array.from(q.path, (v) => v.toFixed(0))].join(), () => {
    if (q.stuff === 'fur') hairs(z, q, k.pieces, lx, ly, dark, pale); else if (q.stuff === 'board') edges(z, q, numberOf(q.part), lx, ly, dark, pale); else if (q.stuff === 'linen') ribbed(z, q, numberOf(q.part), lx, ly, dark, pale); else if (q.stuff === 'rock') cracked(z, q, numberOf(q.part), lx, ly, dark, pale); else if (q.stuff === 'skin' && isHand(q)) nails(z, q, numberOf(q.part))
  })
  for (const f of k.folds) fold(z, f, numberOf(f.on.part), lx, ly, dark, pale)
  for (const b of k.beads) { const x = b.t.box.x + b.t.box.w / 2, y = b.t.box.y + b.t.box.h / 2 + b.down; if (b.on.stuff === 'fur' || b.on.stuff === 'skin') bead(z, x, y, clamp(b.t.box.w / 2, 4.6, 15), clamp(b.t.box.h / 2, 4.6, 15), b.t.neutral ? dark : lab(b.t.color), dark, pale); else hole(z, x, y, clamp(Math.max(b.t.box.w, b.t.box.h) / 2, 2.6, 15), numberOf(b.on.part), dark, pale) }
  for (const r of k.rods) { z.line(off(r.p, lx * r.w * 0.36, ly * r.w * 0.36), r.w * 0.30, [0.5, 1, 0.8, 1, 0.5], blend(r.c, pale, 0.55), 0.75, [0.3, 1, 0.7, 1, 0.3], 0.9, mask(numberOf(r.part))); z.line(off(r.p, -lx * r.w * 0.66, -ly * r.w * 0.66), r.w * 0.34, [1, 1], dark, 0.55, [1, 1], 0.9, mask(numberOf(r.part))) }
  for (const q of k.beams) z.keep(['beam', sign, numberOf(q.part), q.seed, q.w.toFixed(1), ...[...q.a, ...q.b].map((v) => v.toFixed(0)), ...q.joined, ...q.c.map((v) => v.toFixed(3))].join(), () => squared(z, q, numberOf(q.part), lx, ly, dark, pale))
  for (const [x, y, r] of k.pegs) { z.dab(x - lx * r * 0.5, y - ly * r * 0.5, r * 1.5, r * 1.4, 0, dark, 0.75, 0.7); z.dab(x, y, r, r * 0.94, 0, blend([0.50, 0.026, 0.070], pale, 0.18), 0.95, 0.3); z.dab(x + lx * r * 0.35, y + ly * r * 0.35, r * 0.5, r * 0.4, 0, pale, 0.55, 0.9) }
  for (const q of k.lashings) lashing(z, q, lx, ly, dark, pale)
  // among hundreds nobody sees the threads of one, and all of them together would be a hundred megabytes of paint
  const plain = k.ribbons.length > 160 ? 2 : k.ribbons.length > 48 ? 1 : 0
  for (const r of k.ribbons) z.keep(['banner', plain, sign, r.w.toFixed(1), ...r.c.map((v) => v.toFixed(3)), ...Array.from(r.t.pts, (v) => v.toFixed(0))].join(), () => banner(z, r.t.pts, r.w, r.c, lx, ly, dark, pale, plain))
}

/** The coat breaks the outline everywhere, and tufts of it lie over one another inside. */
function hairs(z: Glaze, q: Piece, all: readonly Piece[], lx: number, ly: number, dark: Lab, pale: Lab) {
  const p = q.path, n = p.length / 2, own = all.indexOf(q), later = all.filter((o, i) => i > own && o.stuff === 'fur'), size = q.wide, cx = q.b.x + q.b.w / 2, cy = q.b.y + q.b.h / 2, deep = blend(q.c, dark, 0.62), lit = blend([Math.min(0.84, q.c[0] + 0.16), q.c[1] * 0.8, q.c[2]], pale, 0.18); let A = 0; for (let i = 0; i < n; i++) { const j = ((i + 1) % n) * 2; A += p[i * 2]! * p[j + 1]! - p[j]! * p[i * 2 + 1]! } const turn = A > 0 ? 1 : -1, wx = Math.cos(q.way), wy = Math.sin(q.way)
  const shade = (x: number, y: number, nx: number, ny: number) => clamp(0.42 + 0.40 * (nx * lx + ny * ly) + 0.30 * (((x - cx) / q.b.w) * lx + ((y - cy) / q.b.h) * ly))
  for (let i = 0, left = 0; i < n; i++) {
    const j = ((i + 1) % n) * 2, x0 = p[i * 2]!, y0 = p[i * 2 + 1]!, dx = p[j]! - x0, dy = p[j + 1]! - y0, l = Math.hypot(dx, dy); if (l < 0.2) continue
    const nx = (dy / l) * turn, ny = (-dx / l) * turn, gap = size * 0.30
    for (; left < l; left += gap) {
      const t = left / l, x = x0 + dx * t, y = y0 + dy * t, u = (m: number) => unit(q.seed, i, left * 3, m); if (later.some((o) => inside(o.path, x, y))) continue
      // hairs lie along the body and stand off it only a little
      const along = Math.sign(wx * (dx / l) + wy * (dy / l)) || 1, a = Math.atan2(ny * lerp(0.35, 0.9, u(1)) + (dy / l) * along * 0.9, nx * lerp(0.35, 0.9, u(1)) + (dx / l) * along * 0.9), L = size * lerp(0.7, 1.6, u(2)), s = shade(x, y, nx, ny), sx = x - nx * size * 0.45, sy = y - ny * size * 0.45, ex = sx + Math.cos(a) * L, ey = sy + Math.sin(a) * L
      z.line([sx, sy, (sx + ex) / 2 + nx * L * 0.05, (sy + ey) / 2 + ny * L * 0.05, ex, ey + L * 0.08], size * lerp(0.07, 0.12, u(3)), [1, 0.9, 0.15], blend(deep, lit, clamp(s + 0.35 * (u(4) - 0.5))), 0.80, [0.3, 1, 0.8], 0.5, -1, 3)
    }
    left -= l
  }
  // tufts lie over one another: long and fine, dark where they leave a parting, light where their backs meet the light
  const step = size * 1.5, most = 1100; let count = 0
  for (let j = 0; j * step < q.b.h; j++) for (let i = 0; i * step < q.b.w && count < most; i++) {
    const u = (m: number) => unit(q.seed, i, j, m + 20), x = q.b.x + (i + u(1)) * step, y = q.b.y + (j + u(2)) * step; if (!inside(p, x, y) || later.some((o) => inside(o.path, x, y))) continue; count++
    const a = q.way + (drift(x / 70, q.seed) + drift(y / 60, q.seed + 1) - 1) * 1.5 + (u(3) - 0.5) * 0.4, L = size * lerp(1.6, 3.4, u(4)), s = shade(x, y, 0, 0), c = u(5) < 0.4 ? blend(q.c, deep, 0.75) : blend(blend(q.c, deep, 0.4), lit, clamp(1.5 * s)), ex = Math.cos(a) * L, ey = Math.sin(a) * L, bow = (u(7) - 0.5) * L * 0.25
    for (let m = 0; m < 4; m++) { const v = (m - 1.5) * size * 0.17 + (unit(q.seed, i, j, m, 3) - 0.5) * size * 0.1, ox = -Math.sin(a) * v, oy = Math.cos(a) * v, l = lerp(0.7, 1, unit(q.seed, i, j, m, 4)); z.line([x + ox * 1.3, y + oy * 1.3, x + ex * 0.5 * l + ox - Math.sin(a) * bow, y + ey * 0.5 * l + oy + Math.cos(a) * bow, x + ex * l + ox * 0.5, y + ey * l + oy * 0.5], size * 0.062, [0.3, 1, 0.1], c, lerp(0.22, 0.46, u(6)), [0, 1, 0.3], 0.7, -1, 5) }
  }
}

/** Boards have a thickness: the edge toward the light shines, the one away from it shows the sawn side in the dark. */
function edges(z: Glaze, q: Piece, n: number, lx: number, ly: number, dark: Lab, pale: Lab) {
  const p = q.path, m = p.length / 2; let A = 0; for (let i = 0; i < m; i++) { const j = ((i + 1) % m) * 2; A += p[i * 2]! * p[j + 1]! - p[j]! * p[i * 2 + 1]! } const turn = A > 0 ? 1 : -1, lit = blend(q.c, pale, 0.62), w = clamp(Math.min(q.b.w, q.b.h) * 0.018, 1.6, 3.4)
  // the maps know the outline by whole units only: these lines are as fine as the picture is, and lie on the very edge
  let run: number[] = [], bright = false; const lay = () => { if (run.length > 3) { if (bright) { z.line(run, w * 0.8, [1, 1], blend(q.c, pale, 0.30), 0.96, [1, 1], 0.25, n); z.line(run, w * 0.35, [1, 1], lit, 0.75, [0.6, 1, 1, 0.6], 0.6, n) } else { z.line(run, w * 1.5, [1, 1], blend(q.c, dark, 0.74), 0.95, [1, 1], 0.12, n); z.line(run, w * 0.45, [1, 1], blend(q.c, dark, 0.50), 0.7, [0.8, 1, 1, 0.8], 0.8, n) } } run = [] }
  for (let i = 0; i <= m; i++) {
    const a = (i % m) * 2, b = ((i + 1) % m) * 2, dx = p[b]! - p[a]!, dy = p[b + 1]! - p[a + 1]!, l = Math.hypot(dx, dy) || 1, nx = (dy / l) * turn, ny = (-dx / l) * turn, up = nx * lx + ny * ly > 0.12, d = up ? 0 : w * 0.6
    if (up !== bright) { run.push(p[a]! - nx * d, p[a + 1]! - ny * d); lay(); bright = up } run.push(p[a]! - nx * d, p[a + 1]! - ny * d)
  }
  lay()
}

/** Linen drawn tight over ribs of cane: each stands out under it, and between two of them it hangs a little. */
function ribbed(z: Glaze, q: Piece, n: number, lx: number, ly: number, dark: Lab, pale: Lab) {
  const a = q.way, ux = Math.cos(a), uy = Math.sin(a), cx = q.b.x + q.b.w / 2, cy = q.b.y + q.b.h / 2, R = Math.hypot(q.b.w, q.b.h) / 2, gap = clamp(R * 0.24, 24, 62), seam = blend(q.c, dark, 0.55), lit = blend(q.c, pale, 0.6), mid: number[] = []
  for (let s = -R + gap * 0.5; s < R; s += gap) {
    // from edge to edge, across the longer way
    let lo = 1e9, hi = -1e9; for (let t = -R; t <= R; t += 3) if (inside(q.path, cx + ux * s - uy * t, cy + uy * s + ux * t)) { lo = Math.min(lo, t); hi = Math.max(hi, t) } if (hi - lo < 10) continue
    const x = cx + ux * s, y = cy + uy * s, bow = 0.10 * (hi - lo), rib = [x - uy * lo, y + ux * lo, x - uy * lerp(lo, hi, 0.5) + ux * bow, y + ux * lerp(lo, hi, 0.5) + uy * bow, x - uy * hi, y + ux * hi]; mid.push(rib[2]!, rib[3]!)
    z.line(off(rib, -lx * 5, -ly * 5), 6.5, [0.8, 1, 0.8], seam, 0.42, [0.7, 1, 0.7], 1, mask(n)); z.line(rib, 1.5, [1, 1], blend(seam, q.c, 0.3), 0.75, [1, 1], 0.6, mask(n)); z.line(off(rib, lx * 1.5, ly * 1.5), 1.1, [1, 1], lit, 0.75, [0.6, 1, 0.6], 0.8, mask(n))
  }
  if (mid.length > 3) { z.line(off(mid, -lx * 4, -ly * 4), 5, [0.6, 1, 0.6], seam, 0.45, [0.6, 1, 0.6], 1, mask(n)); z.line(mid, 2.4, [0.7, 1, 0.7], [0.50, 0.026, 0.066], 0.92, [1, 1], 0.4, mask(n)); z.line(off(mid, lx * 0.9, ly * 0.9), 0.8, [1, 1], pale, 0.5, [0.5, 1, 0.5], 0.8, mask(n)) }
  // the hem is sewn round a cord
  const ring = [...q.path, q.path[0]!, q.path[1]!]; z.line(ring, 3.4, [1, 1], seam, 0.55, [1, 1], 0.7, mask(n), 5); for (let k = 0, m = Math.floor(q.L / 9); k < m; k++) { curveAt(ring, k / m); const x = on.x, y = on.y; curveAt(ring, Math.min(1, (k + 0.3) / m)); z.dab(x, y, 2.2, 0.7, Math.atan2(on.y - y, on.x - x) + 0.9, lit, 0.7, 0.6, mask(n)) }
}

/** A few cracks wander over it, each with one lit lip. */
function cracked(z: Glaze, q: Piece, n: number, lx: number, ly: number, dark: Lab, pale: Lab) {
  const S = Math.sqrt(q.area)
  for (let k = 0; k < 6; k++) {
    const u = (m: number) => unit(q.seed, k, m); let x = q.b.x + q.b.w * lerp(0.15, 0.85, u(1)), y = q.b.y + q.b.h * lerp(0.1, 0.7, u(2)), a = lerp(0.6, 2.2, u(3)); const p = [x, y]
    for (let i = 0; i < 7; i++) { a += (unit(q.seed, k, i, 9) - 0.5) * 1.3; const l = S * lerp(0.03, 0.08, unit(q.seed, k, i, 10)); x += Math.cos(a) * l; y += Math.sin(a) * l; if (!inside(q.path, x, y)) break; p.push(x, y) }
    if (p.length > 5) { z.line(off(p, -lx * 1.3, -ly * 1.3), 1.1, [0.3, 1, 0.3], blend(q.c, pale, 0.5), 0.45, [0, 1, 0], 0.8, mask(n)); z.line(p, 1.0, [0.4, 1, 0.7, 0.2], dark, 0.62, [0.2, 1, 0.8, 0], 0.6, mask(n)) }
  }
}

function nails(z: Glaze, q: Piece, n: number) {
  const mx = q.tips.reduce((a, t) => a + t.dx, 0), my = q.tips.reduce((a, t) => a + t.dy, 0)
  for (const t of q.tips) if (t.dx * mx + t.dy * my > 0 && !t.sharp) {
    const r = clamp(t.w * 0.19, 2.2, 9), a = Math.atan2(t.dy, t.dx), m = mask(n), at = (d: number, o: number): [number, number] => [t.x - t.dx * d - t.dy * o, t.y - t.dy * d + t.dx * o]
    z.dab(...at(r * 1.9, 0), r * 1.6, r * 1.15, a, [0.56, 0.060, 0.052], 0.34, 0.9, m); z.dab(...at(r * 1.8, 0), r * 1.25, r * 0.86, a, [0.82, 0.036, 0.044], 0.80, 0.25, m); z.dab(...at(r * 1.5, r * 0.15), r * 0.75, r * 0.30, a, [0.93, 0.012, 0.03], 0.55, 0.9, m); z.dab(...at(r * 2.75, 0), r * 0.34, r * 0.6, a, [0.90, 0.016, 0.034], 0.5, 0.6, m)
    for (const [d, k] of [[2.0, 1], [4.0, 0.8]] as const) for (const o of [0, 0.10]) z.line([...at(t.w * (d + o), -t.w * 0.26), ...at(t.w * (d + o + 0.07), 0), ...at(t.w * (d + o), t.w * 0.26)], r * 0.16, [0.2, 1, 0.2], [0.52, 0.056, 0.056], 0.42 * k, [0, 1, 0], 0.9, m, 3)
  }
}

/** A drawn line on a body, in the language of its stuff. */
function fold(z: Glaze, f: Fold, n: number, lx: number, ly: number, dark: Lab, pale: Lab) {
  const { p, on: q } = f, c = f.c ? blend(f.c, q.c, 0.15) : null, m = mask(n), lit = blend(q.c, pale, 0.5), S = clamp(Math.sqrt(q.area) * 0.012, 1.2, 3.4)
  if (q.stuff === 'board') {
    if (f.bend < 0.05 && f.L > 50) {
      // a batten, nailed on across the boards
      const w = S * 1.7, line = [p[0]!, p[1]!, p.at(-2)!, p.at(-1)!], t: Lab = c ?? [q.c[0] + 0.05, q.c[1], q.c[2]]; z.line(off(line, -lx * w * 1.2, -ly * w * 1.2), w * 1.3, [1, 1], dark, 0.55, [1, 1], 0.9, m); z.line(line, w, [1, 1], t, 0.97, [1, 1], 0.12, m); z.line(off(line, lx * w * 0.8, ly * w * 0.8), w * 0.22, [1, 1], lit, 0.8, [1, 1], 0.6, m)
      for (let k = 0, n_ = Math.max(2, Math.round(f.L / 55)); k < n_; k++) { const u = (k + 0.5) / n_; stud(z, lerp(line[0]!, line[2]!, u), lerp(line[1]!, line[3]!, u), w * 0.42, m, lx, ly, dark, pale) } return
    }
    z.line(off(p, -lx * S * 0.8, -ly * S * 0.8), S * 0.6, [0.5, 1, 0.5], lit, 0.45, [0.4, 1, 0.4], 0.8, m); z.line(p, S * 0.75, [0.5, 1, 0.9, 0.5], c ?? blend(q.c, dark, 0.80), 0.75, [0.5, 1, 1, 0.5], 0.55, m)
  } else if (q.stuff === 'fur' || q.stuff === 'skin') {
    // a fold: one side of it rounds up into the light, the other goes under
    const w = q.stuff === 'fur' ? S * 3.4 : S * 2.2; z.line(off(p, -lx * w * 0.5, -ly * w * 0.5), w, [0.4, 1, 1, 0.4], blend(q.c, dark, 0.70), 0.50, [0.1, 1, 1, 0.1], 1, m); z.line(off(p, lx * w * 0.55, ly * w * 0.55), w * 0.7, [0.4, 1, 0.4], lit, 0.32, [0, 1, 0], 1, m); z.line(p, S * 0.8, [0.3, 1, 0.8, 0.3], c ?? blend(q.c, dark, 0.82), c ? 0.8 : 0.42, [0.1, 1, 1, 0.1], 0.9, m)
  } else if (q.stuff === 'linen') { z.line(off(p, -lx * S * 1.8, -ly * S * 1.8), S * 2.4, [0.6, 1, 0.6], blend(q.c, dark, 0.6), 0.45, [0.5, 1, 0.5], 1, m); z.line(p, S * 0.9, [1, 1], c ?? blend(q.c, dark, 0.35), 0.8, [1, 1], 0.5, m); z.line(off(p, lx * S, ly * S), S * 0.5, [1, 1], lit, 0.7, [0.6, 1, 0.6], 0.8, m) } else {
    const w = S * 0.9, wide = Array.from({ length: 9 }, (_, k) => lerp(0.5, 1.5, unit(q.seed, k, p[0]! / 9))); z.line(off(p, lx * w * 1.6, ly * w * 1.6), w * 2.0, [1, 1], dark, 0.26, [0.2, 1, 1, 0.2], 1, m); z.line(off(p, -lx * w * 1.2, -ly * w * 1.2), w * 0.8, wide, blend(q.c, pale, 0.6), 0.55, [0.2, 1, 0.8, 0.2], 0.8, m); z.line(p, w, wide, c ?? blend(q.c, dark, 0.86), 0.78, [0.4, 1, 0.8, 1, 0.3], 0.5, m)
  }
}
function stud(z: Glaze, x: number, y: number, r: number, m: number, lx: number, ly: number, dark: Lab, pale: Lab) { z.dab(x - lx * r * 0.7, y - ly * r * 0.7, r * 1.6, r * 1.5, 0, dark, 0.55, 0.9, m); z.dab(x, y, r, r, 0, [0.30, 0.008, 0.016], 0.95, 0.35, m); z.dab(x + lx * r * 0.3, y + ly * r * 0.3, r * 0.42, r * 0.34, 0, blend(pale, [0.8, 0, 0.02], 0.5), 0.75, 0.8, m) }
/** A dot on wood or stone is a bored hole. */
function hole(z: Glaze, x: number, y: number, r: number, n: number, dark: Lab, pale: Lab) { const m = mask(n); z.dab(x + 0.8, y + 1.2, r * 1.2, r * 1.15, 0, pale, 0.35, 0.5, m); z.dab(x, y, r, r * 0.96, 0, [dark[0] * 0.7, dark[1], dark[2]], 0.92, 0.35, m) }

/** A squared timber: one face to the light, one away from it, a sharp arris between them, and the rings of the tree at a sawn end. */
function squared(z: Glaze, q: Beam, n: number, lx: number, ly: number, dark: Lab, pale: Lab) {
  const dx = q.b[0] - q.a[0], dy = q.b[1] - q.a[1], l = Math.hypot(dx, dy) || 1, ux = dx / l, uy = dy / l, up = -uy * lx + ux * ly >= 0 ? 1 : -1, nx = -uy * up, ny = ux * up, m = mask(n), w = q.w, at = (t: number, o: number): [number, number] => [q.a[0] + dx * t + nx * w * o, q.a[1] + dy * t + ny * w * o], along = (o: number, a = -0.04, b = 1.04) => [...at(a, o), ...at((a + b) / 2, o), ...at(b, o)]
  z.line(along(-0.52), w * 0.50, [1, 1], blend(q.c, dark, 0.66), 0.72, [1, 1], 0.10, m); z.line(along(-0.95), w * 0.16, [1, 1], dark, 0.55, [1, 1], 0.8, m)
  z.line(along(-0.02), w * 0.07, [1, 1], blend(q.c, pale, 0.72), 0.85, [0.7, 1, 0.8, 1], 0.6, m); z.line(along(0.86), w * 0.11, [1, 1], blend(q.c, pale, 0.55), 0.55, [1, 0.6, 1], 0.7, m)
  const e0 = q.joined[0] ? -0.92 * w / l : 0, e1 = q.joined[1] ? 1 + 0.92 * w / l : 1
  z.line(along(1, e0, e1), 0.9, [1, 1], blend(q.c, pale, 0.35), 0.95, [1, 1], 0.35, n); z.line(along(-1, e0, e1), 1.1, [1, 1], blend(q.c, dark, 0.80), 0.95, [1, 1], 0.35, n)
  // a few long cracks run with the grain
  for (let k = 0; k < Math.min(7, 2 + l / 60); k++) { const u = (j: number) => unit(q.seed, k, j), a = u(1) * 0.8, b = a + lerp(14, 60, u(2)) / l, o = lerp(-0.85, 0.8, u(3)); z.line([...at(a, o), ...at((a + b) / 2, o + 0.05), ...at(b, o)], w * 0.045, [0.2, 1, 0.2], dark, 0.55, [0, 1, 0], 0.7, m, 6) }
  for (const e of [0, 1] as const) if (!q.joined[e]) { const [x, y] = at(e, 0), s = e ? 1 : -1; z.line([...at(e, -0.96), ...at(e, 0.96)], w * 0.42, [1, 1], blend(q.c, e ? dark : pale, 0.30), 0.55, [1, 1], 0.4, m); z.dab(x - ux * s * w * 0.1, y - uy * s * w * 0.1, w * 0.26, w * 0.62, Math.atan2(uy, ux), dark, 0.32, 0.8, m) }
}

/** Where two timbers cross they are bound with cord: seven turns, each round and lit. */
function lashing(z: Glaze, q: Crafted['lashings'][number], lx: number, ly: number, dark: Lab, pale: Lab) {
  const c: Lab = [0.66, 0.012, 0.062]
  for (const [b, o] of [[q.under, q.over], [q.over, q.under]] as const) {
    const dx = b.b[0] - b.a[0], dy = b.b[1] - b.a[1], ox = o.b[0] - o.a[0], oy = o.b[1] - o.a[1], a = Math.atan2(dy, dx), e = Math.atan2(oy, ox); let half = (a + e) / 2; if (Math.abs(a - e) > Math.PI) half += Math.PI; if (b === q.over) half += Math.PI / 2
    const ux = Math.cos(half), uy = Math.sin(half), R = q.w * 1.75, r = q.w * 0.15
    for (let k = -3; k <= 3; k++) { const x = q.x - uy * k * r * 2.1, y = q.y + ux * k * r * 2.1, p = [x - ux * R, y - uy * R, x + lx * r * 1.2, y + ly * r * 1.2, x + ux * R, y + uy * R]; z.line(off(p, -lx * r * 0.8, -ly * r * 0.8), r * 1.3, [1, 1], dark, 0.55, [1, 1], 0.8); z.line(p, r, [0.8, 1, 0.8], blend(c, dark, 0.12), 0.97, [1, 1], 0.4); z.line(off(p, lx * r * 0.35, ly * r * 0.35), r * 0.4, [1, 1], pale, 0.55, [0, 1, 0.1], 0.9) }
  }
}
/**
 * A band of silk in the air. It is held flat, so where the line runs along that plane one sees only its edge, and beyond
 * that its other side: the way a broad nib writes, and a banderole flies.
 */
function twisted(raw: ArrayLike<number>, W: number) {
  const n = raw.length >> 1; let p = Array.from(raw); for (let k = 0; k < 6; k++) { const o = p.slice(); for (let i = 1; i < n - 1; i++) for (const e of [0, 1]) p[i * 2 + e] = (o[i * 2 - 2 + e]! + 2 * o[i * 2 + e]! + o[i * 2 + 2 + e]!) / 4 }
  const L = len(p), m = Math.max(4, Math.ceil(L / 5)), x: number[] = [], y: number[] = [], w: number[] = [], seed = hash(raw[0]! / 9, raw[1]! / 9, 5); for (let k = 0; k <= m; k++) { curveAt(p, k / m); x.push(on.x); y.push(on.y) }
  for (let k = 0; k <= m; k++) { const a = Math.max(0, k - 2), b = Math.min(m, k + 2); w.push(Math.sin(Math.atan2(y[b]! - y[a]!, x[b]! - x[a]!) + 0.62 + 1.5 * (drift((k / m) * L / (W * 11), seed) - 0.5))) }
  for (let g = 0; g < 3; g++) { const o = w.slice(); for (let k = 1; k < m; k++) w[k] = (o[k - 1]! + 2 * o[k]! + o[k + 1]!) / 4 }
  const cuts = [0]; for (let k = 1; k <= m; k++) if (w[k]! >= 0 !== w[k - 1]! >= 0 && k - cuts.at(-1)! > 2 && m - k > 2) cuts.push(k); cuts.push(m)
  return { x, y, w, cuts, m, seed }
}
/** The pieces of such a band between its turns, for whoever draws outlines: their shape, and which side of the silk one sees. */
export function bands(raw: ArrayLike<number>, W: number): { path: Path; face: boolean }[] {
  const { x, y, w, cuts, m } = twisted(raw, W)
  return cuts.slice(0, -1).map((from, i) => {
    const a = from, b = cuts[i + 1]!, l: number[] = [], r: number[] = []
    for (let k = a; k <= b; k++) { const h = W * (0.10 + 0.90 * Math.abs(w[k]!) ** 0.8), d = Math.max(0, k - 1), e = Math.min(m, k + 1), n = Math.hypot(x[e]! - x[d]!, y[e]! - y[d]!) || 1, nx = (-(y[e]! - y[d]!) / n) * h, ny = ((x[e]! - x[d]!) / n) * h; l.push(x[k]! + nx, y[k]! + ny); r.push(y[k]! - ny, x[k]! - nx) }
    // a free end is cut like a swallow's tail
    const tail = (k: number, j: number, at: number[]) => { const n = Math.hypot(x[k]! - x[j]!, y[k]! - y[j]!) || 1; at.push(x[k]! - ((x[k]! - x[j]!) / n) * W, y[k]! - ((y[k]! - y[j]!) / n) * W) }
    const end: number[] = [], start: number[] = []; if (b === m) tail(m, m - 2, end); if (!a) tail(0, 2, start)
    return { path: new Float32Array([...l, ...end, ...r.reverse(), ...start]), face: w[(a + b) >> 1]! >= 0 }
  })
}
function banner(z: Glaze, raw: ArrayLike<number>, W: number, c: Lab, lx: number, ly: number, dark: Lab, pale: Lab, plain = 0) {
  const { x, y, w, cuts, m, seed } = twisted(raw, W), far = [1, 1.8, 4.5][plain]!
  const lit = blend([Math.min(0.92, c[0] + 0.24), c[1] * 0.75, c[2] * 0.75], pale, 0.22), back: Lab = [c[0] * 0.62, c[1] * 0.78, c[2] * 0.78]
  for (let i = 0; i + 1 < cuts.length; i++) {
    const a = Math.max(0, cuts[i]! - 1), b = Math.min(m, cuts[i + 1]! + 1), q: number[] = [], wide: number[] = [], face = w[(a + b) >> 1]! >= 0, up: number[][] = [[]], shine: number[] = []; let was = 0
    for (let k = a; k <= b; k++) { const h = W * (0.13 + 0.87 * Math.abs(w[k]!) ** 0.8), d = Math.max(0, k - 1), e = Math.min(m, k + 1), l = Math.hypot(x[e]! - x[d]!, y[e]! - y[d]!) || 1, nx = -(y[e]! - y[d]!) / l, ny = (x[e]! - x[d]!) / l, t = nx * lx + ny * ly, g = t >= 0 ? 1 : -1; q.push(x[k]!, y[k]!); wide.push(h / W); if (was && g !== was) up.push([]); was = g; up.at(-1)!.push(x[k]! + nx * g * h * 0.95, y[k]! + ny * g * h * 0.95); shine.push(clamp(1.5 * Math.abs(t) ** 1.5 * (0.55 + 0.9 * drift((k * 5) / (W * 5), seed + 3))) * clamp((h / W - 0.3) * 1.5)) }
    // it darkens what it passes over, then come its ground, the shade along one edge, the sheen, and a hem
    z.line(off(q, -lx * W * 0.5, -ly * W * 0.5), W * 1.15, wide, dark, 0.34, [0.6, 1, 0.6], 1, -1, 5 * far); z.line(q, W, wide, face ? c : back, 0.985, [1, 1], 0.09, -1, 3.5 * Math.min(far, 2.4))
    const own = face ? c : back; if (plain < 2) z.line(q, W, wide, blend(own, dark, 0.62), 0.50, shine.map((v) => 1 - v), 0.35, -1, 4 * far); z.line(q, W * 0.98, wide, face ? lit : blend(back, lit, 0.35), 0.62, shine, 0.55, -1, 4 * far)
    // threads run along it, and either edge is a selvage
    if (!plain) for (const o of [-0.62, -0.2, 0.28, 0.66]) z.line(q.flatMap((v, j) => { if (j & 1) return []; const i = j >> 1, d = Math.max(0, i - 1) * 2, e = Math.min(wide.length - 1, i + 1) * 2, l = Math.hypot(q[e]! - q[d]!, q[e + 1]! - q[d + 1]!) || 1, h = wide[i]! * W * o; return [v - ((q[e + 1]! - q[d + 1]!) / l) * h, q[j + 1]! + ((q[e]! - q[d]!) / l) * h] }), W * 0.05, [1, 1], o < 0 ? lit : dark, 0.22, [0.2, 1, 0.5, 1, 0.2], 0.8, -1, 5)
    if (plain < 2) for (const u of up) if (u.length > 3) z.line(u, W * 0.07, [1, 1], lit, 0.75, [0.4, 1, 0.8, 1, 0.4], 0.6, -1, 4 * far)
    // toward a twist it turns out of the light
    for (const k of [i ? a : -1, i + 2 < cuts.length ? b : -1]) if (k >= 0) { const s = k === a ? 1 : -1, j = clamp(k + s * 2, 0, m); z.dab(x[j]!, y[j]!, W * 0.95, W * 0.42, Math.atan2(y[j]! - y[k]!, x[j]! - x[k]!), blend(c, dark, 0.8), 0.55, 1) }
  }
  // both ends are cut like a swallow's tail
  for (const [k, j] of [[0, 2], [m, m - 2]] as const) { const l = Math.hypot(x[k]! - x[j]!, y[k]! - y[j]!) || 1, tx = (x[k]! - x[j]!) / l, ty = (y[k]! - y[j]!) / l, h = W * (0.13 + 0.87 * Math.abs(w[k]!) ** 0.8), own = w[k]! >= 0 ? c : back; for (const g of [-1, 1]) z.line([x[k]! - tx * 2 - ty * g * h * 0.52, y[k]! - ty * 2 + tx * g * h * 0.52, x[k]! + tx * h * 0.8 - ty * g * h * 0.64, y[k]! + ty * h * 0.8 + tx * g * h * 0.64, x[k]! + tx * h * 2.1 - ty * g * h * 0.98, y[k]! + ty * h * 2.1 + tx * g * h * 0.98], h * 0.48, [1, 0.72, 0.04], own, 0.985, [1, 1], 0.12, -1, 2.5) }
}

/** For the shadows on the ground: what lies there without being a body. */
export const lying = (k: Crafted): Path[] => k.ribbons.map((r) => strip(r.t.pts, () => r.w * 0.8))
