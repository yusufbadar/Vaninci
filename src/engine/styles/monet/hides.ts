/**
 * Skins. A horse, an elephant, a bear is one mass in a few broad touches along its form (the dress of the Woman with a Parasol, the
 * coat of Pere Paul); only a mane and a tail are brushed like hair. Whatever a builder models on such a body stays, but quieter: in the
 * fog of the harbour the dark hull varies in lightness by .013 to .015 and no more.
 */
import { BEASTS } from '../../beasts.ts'
import { chroma, deltaE, hue, lch, lightness, mix, shade } from '../../color.ts'
import type { Look } from '../../style.ts'
import { Material, type Fill, type Line, type Path, type RGB, type Scene } from '../../types.ts'
import { Mark } from './brushes.ts'
import type { Mode } from './palette.ts'
import { taut } from './mend.ts'
import { deepOf, middleOf, pull } from './pull.ts'
import { boxOf, girth, within } from './shapes.ts'
import type { Touches } from './studio.ts'
import { boards, woods } from './table.ts'

/** hand.ts tells a body for the broad brush by this glow; it must not be the one of hair (people.ts, HAIR), or a small body is painted as a lock */
export const LOADED = 0.015
/** the same broad brush on an animal; hand.ts keeps the evening's rust and cobalt off it */
export const PELT = 0.025
/** and by the fineness how large it is */
export const breadth = (size: number) => 0.45 - 0.25 * Math.max(0, Math.min(1, (size - 22) / 110))

/** hair all over: these two and no others */
export const SHAGGY: ReadonlySet<string> = new Set(['cat', 'dog'])
const SMOOTH: ReadonlySet<string> = new Set([...[...BEASTS].filter((k) => !SHAGGY.has(k)), 'duck', 'snail'])

/** a body narrower than this on both sides of its middle is small: hairs of 34 to 78 units would tear it to pieces */
const SMALL = 50

/**
 * A small animal is one closed patch first, then two or three accents. Every part is filled with strokes along it, lane by lane from the
 * shade to the light, in the order in which the builder laid them. Returns the animals painted so.
 */
export function patches(t: Touches, scene: Scene, look: Look, fills: Fill[], airOf: (foot: number) => (c: RGB) => RGB): Set<number> {
  const size = new Map<number, number>(), skin = new Map<number, RGB>(), [kx, ky] = scene.key, cloud = look.role('cloud', scene.night), shadow = look.role('shadow', scene.night), day = scene.night < 0.5
  for (const f of fills) if (f.object !== undefined && f.mat === Material.object && f.paths[0] && (f.bulge ?? 0) > 0 && BEASTS.has(scene.objects[f.object]!.kind)) { const g = girth(f.paths[0]); if (g > (size.get(f.object) ?? 0)) { size.set(f.object, g); skin.set(f.object, mix(f.color, f.color2 ?? f.color, 0.45)) } }
  const few = new Set([...size].flatMap(([i, g]) => (g < SMALL ? [i] : [])))
  for (const f of fills) {
    if (f.object === undefined || !few.has(f.object) || !f.bulge) continue
    const collar = f.mat === Material.cloth, o = scene.objects[f.object]!; if (!collar && f.mat !== Material.object) continue
    const body = skin.get(f.object)!, near = (c: RGB) => (deltaE(c, body) < 0.22 && !collar ? mix(c, body, 0.35) : c), air = airOf(o.box.y + o.box.h), rnd = t.from(scene.seed + 4177 + Math.round(boxOf(f)[0] * 7 + boxOf(f)[1] * 13))
    if ((f.detail ?? 0) >= 0.88) { // eye and nose last, a dab each
      for (const p of f.paths) { const [x0, y0, x1, y1] = boxOf({ paths: [p] }), w = x1 - x0, h = y1 - y0; if (w > 3 && w < 30 && h < 30) t.put({ x: (x0 + x1) / 2, y: (y0 + y1) / 2, len: Math.max(6, Math.max(w, h) * 1.25), wid: Math.max(4.5, Math.min(w, h) * 1.15), ang: h > w ? 1.5708 : 0, brush: Mark.touch, c: air(f.color), dry: 0.15, height: 1 }) }
      continue
    }
    for (const p of f.paths) {
      const g = girth(p); if (g < 4) continue
      const { pts, wide } = middleOf(p, 18), n = pts.length >> 1, W = Math.max(...wide), lanes = Math.max(1, Math.round(W / 13)), trunk = g === size.get(f.object) && !collar
      for (let k = 0; k < lanes; k++) {
        const v = (k + 0.5) / lanes - 0.5, line: number[] = [], press: number[] = []; let lit = 0
        for (let q = 0; q < n; q++) {
          const a = Math.max(0, q - 1), b = Math.min(n - 1, q + 1), dx = pts[b * 2]! - pts[a * 2]!, dy = pts[b * 2 + 1]! - pts[a * 2 + 1]!, d = Math.max(1e-3, Math.hypot(dx, dy)), w = wide[q]!; if (w < 2 || (lanes > 1 && w < W * 0.25)) continue
          line.push(pts[q * 2]! - (dy / d) * v * w * 0.92, pts[q * 2 + 1]! + (dx / d) * v * w * 0.92); press.push(0.3 + 0.8 * (w / W)); lit += (((-dy / d) * kx + (dx / d) * ky) * v) / n
        }
        if (line.length < 4) continue
        const s = Math.max(-0.7, Math.min(0.7, lit * 1.6)), c = near(mix(f.color, f.color2 ?? f.color, 0.5 - 0.5 * s)), tone = s > 0 ? mix(c, cloud, 0.22 * s) : mix(c, shadow, -0.42 * s)
        pull(t, { pts: new Float32Array(line), press: new Float32Array(press), closed: false }, 1, Math.max(5, (W / lanes) * 1.28), air(shade(tone, (rnd() - 0.5) * 0.03)), { seed: scene.seed + k, lift: 0.85, sink: 0 })
      }
      if (trunk) for (const [u, v, l, e] of [[0.34, 0.30, 0.34, 1], [0.66, 0.26, 0.26, 1], [0.52, -0.34, 0.34, -1]] as const) { // the sun on its back, once and again, and the shade under it
        const q = Math.round(u * (n - 1)), a = Math.max(0, q - 2), b = Math.min(n - 1, q + 2), dx = pts[b * 2]! - pts[a * 2]!, dy = pts[b * 2 + 1]! - pts[a * 2 + 1]!, d = Math.max(1e-3, Math.hypot(dx, dy)), up = (-dy * kx + dx * ky) >= 0 ? 1 : -1, w = wide[q]!, c = e > 0 ? mix(f.color, cloud, day ? 0.42 : 0.2) : mix(f.color2 ?? f.color, shadow, 0.42)
        t.put({ x: pts[q * 2]! - (dy / d) * v * up * w, y: pts[q * 2 + 1]! + (dx / d) * v * up * w, len: o.box.w * 0.5 * l + 8, wid: Math.max(5, w * 0.17), ang: Math.atan2(dy, dx) + (rnd() - 0.5) * 0.3, bend: 0.3, brush: Mark.touch, c: air(c), dry: 0.4, height: 0.9 })
      }
    }
  }
  return few
}

/** Says for every shape of a smooth animal how it is painted; undefined for all others. `glow` of hair is the caller's. */
export function hides(scene: Scene, fills: Fill[], mode: Mode, FUR: number): (f: Fill) => Fill | undefined {
  const own = new Map<number, { body: RGB; g: number; hair: Set<number> }>()
  for (const f of fills) {
    if (f.object === undefined || f.mat !== Material.object || !SMOOTH.has(scene.objects[f.object]!.kind) || !f.paths[0]) continue
    let q = own.get(f.object); if (!q) own.set(f.object, (q = { body: f.color, g: 0, hair: new Set() }))
    const g = girth(f.paths[0]); if (g > q.g && (f.bulge ?? 0) > 0) { q.g = g; q.body = f.color2 ? mix(f.color, f.color2, 0.4) : f.color }
    if (scene.objects[f.object]!.kind === 'horse' && f.part !== undefined && f.detail === 0.75 && f.flow?.mode === 'angle' && (f.flow.force ?? 0) >= 0.85) q.hair.add(f.part) // mane and tail
  }
  const calm = 0.26, fog = mode === 'sunrise' && scene.night < 0.5, calmless = new Set(['duck']), kind = (f: Fill) => scene.objects[f.object!]!.kind // the bill of a duck is no shade of its body
  return (f) => {
    const q = f.object === undefined ? undefined : own.get(f.object)
    if (!q || f.mat !== Material.object || f.bulge === undefined || (f.detail ?? 0) > 0.9) return
    if (f.part !== undefined && q.hair.has(f.part)) return { ...f, glow: FUR }
    const g = Math.max(...f.paths.map(girth)), fine = (f.detail ?? 0) >= 0.88 /* tusks, nails, nostrils */, quiet = (c: RGB) => { const d = deltaE(c, q.body); return fine || d > 0.20 || calmless.has(kind(f)) ? c : mix(c, shade(q.body, (mode === 'sunrise' ? 0.9 : 0.35) * (lightness(c) - lightness(q.body))), calm * Math.min(1, (0.20 - d) / 0.08)) }
    const clear = (c: RGB) => (fog && !fine ? shade(c, Math.max(0, 0.75 * (0.60 - lightness(q.body)))) : c) /* even the darkest hull in the fog is a colour, no hole */, c = clear(quiet(f.color)), c2 = f.color2 && clear(quiet(f.color2))
    return g < 13 || fine ? { ...f, color: c, ...(c2 ? { color2: c2 } : {}) } : { ...f, color: c, ...(c2 ? { color2: c2 } : {}), glow: PELT, detail: breadth(g) }
  }
}

/** The stretches of a stroke that nothing painted later lies over. */
function seen(pts: Float32Array, later: Fill[]): Float32Array[] {
  const boxes = later.map((f) => ({ f, b: boxOf(f) })), out: number[][] = [[]]
  for (let k = 0; k < pts.length; k += 2) { const x = pts[k]!, y = pts[k + 1]!; if (boxes.some(({ f, b }) => x > b[0] && x < b[2] && y > b[1] && y < b[3] && f.paths.some((p) => within(p, x, y)))) { if (out[out.length - 1]!.length) out.push([]) } else out[out.length - 1]!.push(x, y) }
  return out.filter((p) => p.length >= 4).map((p) => new Float32Array(p))
}
/** a bar of a chair: legs, rails, the slats of its back. They are pegged together, none hides another */
const joined = (f: Fill) => f.mat === Material.wood && (f.detail ?? 0) >= 0.7
const solid = (f: Fill) => f.object !== undefined && f.mat !== Material.shadow && f.mat !== Material.light && f.mat !== Material.water

/**
 * What needs one pull of a full brush and not a patch: tusks, the groove that winds into a shell, the legs and rails of a chair.
 * Returns what that replaces; the seat of a chair becomes one plane.
 */
/** A small closed mark in a colour of its own (a cherry, a button, a berry) is a filled dab of that colour, wherever it was drawn: a thin ring would be lost. */
export function dabs(t: Touches, scene: Scene, lines: Line[], airOf: (foot: number) => (c: RGB) => RGB, on: (l: Line) => boolean): Set<Line> {
  const gone = new Set<Line>(), [kx, ky] = scene.key, drawn = scene.strokes.filter((s) => !s.neutral && Math.max(s.box.w, s.box.h) < 50) // only what the visitor drew in colour; a builder's own rings stay lines
  for (const l of lines) {
    if (l.object === undefined || l.role === 'contour' || l.pts.length < 10 || chroma(l.color) < 0.075 || !on(l)) continue
    const p = l.pts, [x0, y0, x1, y1] = boxOf({ paths: [p] }), w = x1 - x0, h = y1 - y0, s = Math.max(w, h), o = scene.objects[l.object]!
    if (s < 4 || s > 46 || Math.min(w, h) < 0.45 * s || (!l.closed && Math.hypot(p[0]! - p[p.length - 2]!, p[1]! - p[p.length - 1]!) > 0.4 * s) || !drawn.some(({ box: b }) => Math.abs(b.x - x0) < 7 && Math.abs(b.y - y0) < 7 && Math.abs(b.x + b.w - x1) < 7 && Math.abs(b.y + b.h - y1) < 7)) continue
    const air = airOf(o.box.y + o.box.h), full = lch(lightness(l.color) + 0.02, Math.min(0.19, chroma(l.color) * 1.12), hue(l.color)), x = (x0 + x1) / 2, y = (y0 + y1) / 2; gone.add(l); t.from(scene.seed + Math.round(x * 7) + Math.round(y * 13))
    t.put({ x: x - kx * s * 0.06, y: y - ky * s * 0.06, len: w * 1.16 + 2, wid: h * 1.12 + 2, ang: 0, brush: Mark.disc, c: air(shade(full, -0.07)), c2: air(full), dry: 0.3, height: 0.8 })
    t.put({ x: x + kx * s * 0.08, y: y + ky * s * 0.08, len: w * 0.95, wid: h * 0.66, ang: 0.35 + (scene.seed % 7) * 0.05 + ((Math.round(x) * 37) % 11) * 0.12, bend: 0.4, brush: Mark.touch, c: air(full), dry: 0.42, height: 1 })
    if (s > 9) t.put({ x: x + kx * s * 0.24, y: y + ky * s * 0.24, len: s * 0.34, wid: s * 0.2, ang: 0.5, brush: Mark.touch, c: air(shade(full, 0.16)), dry: 0.3, height: 1.1 })
  }
  return gone
}

/** The head of a cow is one closed mask in strokes from brow to muzzle, set off from the body by its shade; horns and ears grow out of it. */
function cowhead(t: Touches, scene: Scene, look: Look, i: number, fills: Fill[], airOf: (foot: number) => (c: RGB) => RGB, gone: Set<Fill | Line>) {
  const o = scene.objects[i]!, air = airOf(o.box.y + o.box.h), cool = look.role('shadow', scene.night), cloud = look.role('cloud', scene.night), rnd = t.from(scene.seed + 6143 + i), own = fills.flatMap((f, at) => (f.object === i && f.mat === Material.object && f.paths[0] ? [{ f, at, p: f.paths[0], b: boxOf(f) }] : []))
  const mask = own.filter((q) => q.f.flow?.mode === 'rays'), head = mask.reduce<(typeof own)[number] | undefined>((a, q) => (!a || girth(q.p) > girth(a.p) ? q : a), undefined); if (!head) return
  const cx = (head.b[0] + head.b[2]) / 2, cy = (head.b[1] + head.b[3]) / 2, body = own.filter((q) => q.at < head.at && q.f.flow?.mode === 'angle' && girth(q.p) > 40), rest = (at: number) => fills.slice(at + 1).filter(solid)
  // the shade it throws on the neck behind it
  const n = head.p.length >> 1, wide = girth(head.p), dim = shade(mix(body[0]?.f.color2 ?? cool, cool, 0.24), -0.07)
  for (let k = 0; k <= n; k++) { const x = head.p[(k % n) * 2]!, y = head.p[(k % n) * 2 + 1]!, d = Math.max(1, Math.hypot(x - cx, y - cy)), u = x + ((x - cx) / d) * 5, v = y + ((y - cy) / d) * 5; if (k % 3 || !body.some((q) => within(q.p, u, v)) || rest(head.at).some((f) => f.paths.some((p) => within(p, u, v)))) continue; const r = rnd(); t.put({ x: u + ((x - cx) / d) * wide * 0.05 * r, y: v + ((y - cy) / d) * wide * 0.05 * r, len: wide * (0.26 + 0.16 * r), wid: wide * (0.10 + 0.07 * r), ang: Math.atan2(y - cy, x - cx) + 1.5708 + (rnd() - 0.5) * 0.5, bend: 0.3, brush: Mark.scrub, c: air(shade(dim, 0.06 * r)), alpha: 0.7, dry: 0.45, height: 0.6 }) }
  for (const q of mask) for (const lane of combed(q.p, 15, scene.key)) {
    const s = Math.max(-1, Math.min(1, lane.lit * 1.8)), c = mix(q.f.color, q.f.color2 ?? q.f.color, 0.5 - 0.5 * s), tone = shade(s > 0 ? mix(c, cloud, 0.12 * s) : mix(c, cool, -0.22 * s), (rnd() - 0.5) * 0.03)
    for (const pts of seen(lane.pts, rest(q.at))) pull(t, { pts, closed: false }, 1, lane.w, air(tone), { seed: scene.seed + lane.k, lift: 0.85, sink: 0 })
  }
  /** from inside the head out to the tip */
  const grow = (q: (typeof own)[number], deep: number, m: number): number[] => { const { pts } = middleOf(q.p, 10), l = pts.length, back = Math.hypot(pts[0]! - cx, pts[1]! - cy) > Math.hypot(pts[l - 2]! - cx, pts[l - 1]! - cy), out: number[] = []; for (let k = 0; k < l; k += 2) { const j = back ? l - 2 - k : k; out.push(pts[j]!, pts[j + 1]!) } const d = Math.max(1, Math.hypot(cx - out[0]!, cy - out[1]!)), e = Math.min(deep, d * 0.6); return [out[0]! + ((cx - out[0]!) / d) * e, out[1]! + ((cy - out[1]!) / d) * e, ...out.slice(0, Math.max(4, Math.round((l / 2) * m) * 2))] }
  for (const q of own) {
    if (q.b[1] > cy || q.b[0] > head.b[2] + 0.6 * (head.b[2] - head.b[0]) || q.b[2] < head.b[0] - 0.6 * (head.b[2] - head.b[0])) continue
    if (q.f.detail === 0.9 && q.f.bulge === 0.8 && q.f.flow?.mode === 'angle') { // a horn: dark at its root, pale at the tip
      const w = girth(q.p) * 1.15, line = new Float32Array(grow(q, w * 1.1, 1)), m = line.length >> 1, press = (a: number) => Float32Array.from({ length: m }, (_, k) => 1.15 - (a * k) / m), deep = mix(q.f.color2 ?? q.f.color, look.role('hair', scene.night), 0.42); gone.add(q.f)
      pull(t, { pts: line, press: press(0.75), closed: false }, 1, w, air(deep), { seed: scene.seed, lift: 0.45, sink: -0.1 }); const tip = line.slice((m >> 1) * 2 - 2); pull(t, { pts: tip, closed: false }, 1, w * 0.5, air(mix(q.f.color, cloud, 0.25)), { seed: scene.seed + 1, lift: 0.4, sink: 0 })
    } else if (q.f.bulge === 0.7 && q.f.part !== undefined && q.at < head.at && girth(q.p) < 60 && q.f.flow?.mode === 'angle' && (q.b[1] + q.b[3]) / 2 < cy && q.b[3] < head.b[3]) { // an ear: its root goes under the hair of the head
      const w = Math.max(6, girth(q.p) * 0.5); pull(t, { pts: new Float32Array(grow(q, w * 0.9, 0.42)), closed: false }, 1, w, air(mix(q.f.color, q.f.color2 ?? q.f.color, 0.4)), { seed: scene.seed + 2, lift: 0.8, sink: 0 })
    }
  }
}

/** Lanes along a shape, from the shade to the light, each with its own width. */
function combed(p: Path, each: number, [kx, ky]: Scene['key']): { pts: Float32Array; w: number; lit: number; k: number }[] {
  const { pts, wide } = middleOf(p, 18), n = pts.length >> 1, W = Math.max(...wide), lanes = Math.max(1, Math.round(W / each)), out: { pts: Float32Array; w: number; lit: number; k: number }[] = []
  for (let k = 0; k < lanes; k++) {
    const v = (k + 0.5) / lanes - 0.5, line: number[] = []; let lit = 0
    for (let q = 0; q < n; q++) { const a = Math.max(0, q - 1), b = Math.min(n - 1, q + 1), dx = pts[b * 2]! - pts[a * 2]!, dy = pts[b * 2 + 1]! - pts[a * 2 + 1]!, d = Math.max(1e-3, Math.hypot(dx, dy)), w = wide[q]!; if (w < 2 || (lanes > 1 && w < W * 0.25)) continue; line.push(pts[q * 2]! - (dy / d) * v * w * 0.92, pts[q * 2 + 1]! + (dx / d) * v * w * 0.92); lit += (((-dy / d) * kx + (dx / d) * ky) * v * 2) / n }
    if (line.length >= 4) out.push({ pts: new Float32Array(line), w: Math.max(5, (W / lanes) * 1.28), lit, k })
  }
  return out.sort((a, b) => a.lit - b.lit)
}

/** The string of a balloon is one thin run of the brush from the knot down into the hand that holds it, and the light breaks it here and there. */
function strings(t: Touches, scene: Scene, look: Look, i: number, fills: Fill[], lines: Line[], airOf: (foot: number) => (c: RGB) => RGB, gone: Set<Fill | Line>) {
  const own = fills.flatMap((f) => (f.object === i && f.mat !== Material.shadow ? [boxOf(f)] : [])), low = Math.max(...own.map((b) => b[3])), day = scene.night < 0.5
  if (!own.length) return
  for (const l of lines) {
    if (l.object !== i || l.role !== 'contour' || !taut(l)) continue
    const n = l.pts.length, down = l.pts[1]! < l.pts[n - 1]!, pts = Array.from({ length: n / 2 }, (_, k) => { const j = (down ? k : n / 2 - 1 - k) * 2; return [l.pts[j]!, l.pts[j + 1]!] as const }), [ex, ey] = pts[pts.length - 1]!
    if (pts[0]![1] > low + 14 || ey < low + 12) continue // it hangs from the bag and goes on below it
    gone.add(l)
    // a hand is drawn before anybody knows of the string: the last stretch goes over into the fist
    const hand = fills.flatMap((f) => { if (f.mat !== Material.skin || f.detail !== 0.95 || f.object === i) return []; const b = boxOf(f), d = Math.hypot(Math.max(b[0] - ex, 0, ex - b[2]), Math.max(b[1] - ey, 0, ey - b[3])); return d < 34 ? [{ d, x: (b[0] + b[2]) / 2, y: (b[1] + b[3]) / 2 }] : [] }).sort((a, b) => a.d - b.d)[0]
    let run: (readonly [number, number])[] = [[pts[0]![0], Math.min(pts[0]![1], low) - 7], ...pts, ...(hand ? [[hand.x, hand.y] as const] : [])] // from inside the knot
    for (let k = 0; k < 3; k++) run = run.map((q, j) => (j && j < run.length - 1 ? [(run[j - 1]![0] + 2 * q[0] + run[j + 1]![0]) / 4, (run[j - 1]![1] + 2 * q[1] + run[j + 1]![1]) / 4] as const : q)) // it hangs in bends: at a corner the brush would stop
    const way = new Float32Array(run.flat()), m = way.length / 2, w = Math.max(3, l.width * 1.15), air = airOf(ey)
    const c = air(day ? mix(deepOf(l.color, look.role('shadow', scene.night)), look.role('trunk', scene.night), 0.45) : l.color)
    pull(t, { pts: way, closed: false }, 1, w, c, { seed: scene.seed, lift: 0.85 })
    const pale = air(mix(c, look.role('cloud', scene.night), 0.45)), rnd = t.from(scene.seed + i * 131)
    for (let u = 0.10 + 0.12 * rnd(); u < 0.86; u += 0.17 + 0.16 * rnd()) { const a = Math.round(u * (m - 1)), q = way.slice(a * 2, (a + Math.max(3, Math.round(m * 0.13))) * 2); if (q.length > 3) pull(t, { pts: q, closed: false }, 1, w * 0.6, pale, { seed: scene.seed + a, lift: 0.4, sink: 0 }) }
  }
}

export function pulled(t: Touches, scene: Scene, look: Look, fills: Fill[], lines: Line[], airOf: (foot: number) => (c: RGB) => RGB, mode: Mode): { gone: Set<Fill | Line>; as: Map<Fill, Fill> } {
  const gone = new Set<Fill | Line>(), as = new Map<Fill, Fill>(), role = (r: Parameters<Look['role']>[0]) => look.role(r, scene.night), sun = [scene.key[0], scene.key[1]] as const, day = scene.night < 0.5
  const stroke = (p: Path, at: number, w: number, c: RGB, light: RGB | undefined, foot: number, o: { from?: number; to?: number; lift?: number; sink?: number } = {}) => {
    const air = airOf(foot), { pts, wide } = middleOf(p, 28), n = pts.length >> 1, top = Math.max(...wide, 1), a = Math.round((o.from ?? 0) * (n - 1)), b = Math.round((o.to ?? 1) * (n - 1)) + 1, press = wide.map((v) => Math.min(1.25, 0.25 + 0.9 * (v / top)))
    const own = seen(pts.slice(a * 2, b * 2), fills.slice(at + 1).filter((f) => solid(f) && !(joined(f) && f.object === fills[at]!.object)))
    for (const q of own) pull(t, { pts: q, closed: false, ...(own.length === 1 && q.length === (b - a) * 2 ? { press: press.slice(a, b) } : {}) }, 1, w, air(c), { seed: scene.seed, lift: o.lift ?? 0.8, ...(o.sink === undefined ? {} : { sink: o.sink }), ...(light ? { sun, light: air(light) } : {}) })
  }
  fills.forEach((f, k) => {
    const o = f.object === undefined ? undefined : scene.objects[f.object], p = f.paths[0]; if (!o || !p) return
    const foot = o.box.y + o.box.h
    if (o.kind === 'elephant' && f.mat === Material.object && f.detail === 0.9 && f.bulge === 0.9) { // ivory: warm white over a violet shade
      const far = lightness(f.color) < 0.7, raw = mix(role('cloud'), role('wall'), 0.35), pale = day ? shade(raw, Math.max(0, 0.80 - lightness(raw))) : raw; gone.add(f) // in the fog no cloud is as light as ivory
      stroke(p, k, Math.max(4.5, girth(p) * 1.25), mix(pale, role('shadow'), far ? 0.50 : 0.28), far ? mix(pale, role('shadow'), 0.25) : pale, foot, { lift: 0.4, sink: 0 })
    } else if (o.kind === 'snail' && f.flow?.mode === 'swirl' && f.part !== undefined && f.paths.length === 1) { // one shell, one groove
      const main = fills.find((q) => q.object === f.object && q.flow?.mode === 'swirl')!; if (f === main) return
      gone.add(f)
      if (f.bulge !== 0.6 || p.length < 40 || main.flow?.mode !== 'swirl') return
      const eye = main.flow.at
      const n = p.length >> 1, m = n >> 1, pts = new Float32Array(m * 2), press = new Float32Array(m); let top = 1 // a ribbon: down one side and back up the other
      for (let q = 0; q < m; q++) { const i = q * 2, j = (n - 1 - q) * 2; pts[i] = (p[i]! + p[j]!) / 2; pts[i + 1] = (p[i + 1]! + p[j + 1]!) / 2; press[q] = Math.hypot(p[i]! - p[j]!, p[i + 1]! - p[j + 1]!); top = Math.max(top, press[q]!) }
      if (Math.hypot(pts[0]! - eye[0], pts[1]! - eye[1]) < Math.hypot(pts[m * 2 - 2]! - eye[0], pts[m * 2 - 1]! - eye[1])) { press.reverse(); const r = pts.slice(); for (let q = 0; q < m; q++) { pts[q * 2] = r[(m - 1 - q) * 2]!; pts[q * 2 + 1] = r[(m - 1 - q) * 2 + 1]! } }
      const c = airOf(foot)(mix(deepOf(mix(main.color, main.color2 ?? main.color, 0.3), role('shadow')), main.color2 ?? main.color, 0.30))
      pull(t, { pts, press: press.map((v) => 0.25 + (0.85 * v) / top), closed: false }, 1, Math.max(4.5, top * 0.78), c, { seed: scene.seed, lift: 0.5, sink: 0 })
    }
  })
  scene.objects.forEach((o, i) => { if (o.kind === 'balloon') strings(t, scene, look, i, fills, lines, airOf, gone) })
  scene.objects.forEach((o, i) => { if (o.kind === 'cow') cowhead(t, scene, look, i, fills, airOf, gone) })
  // chairs and tables: every bar is there twice, dark and with its light on it, and each comes to one stroke
  for (const [i, o] of scene.objects.entries()) {
    if (o.kind !== 'chair' && o.kind !== 'table') continue
    const own = fills.flatMap((f, at) => (f.object === i && f.mat !== Material.shadow ? [{ f, at, p: f.paths[0]! }] : [])).filter((q) => q.p), foot = o.box.y + o.box.h, dark = (c: RGB) => { const l = lightness(c); return mix(shade(c, Math.min(-0.06, (day ? 0.37 : 0.24) - l)), role('shadow'), 0.10) }
    const wood = o.kind === 'table' ? woods(scene, look, mode) : undefined
    if (wood) boards(t, scene, look, mode, i, fills, lines, airOf(foot), LOADED, gone, as)
    let bar: Fill | undefined
    for (const { f, at, p } of own) {
      if (f.mat !== Material.wood || !(f.detail === 0.7 && f.bulge === 0.5) && f.detail !== 0.9) continue
      gone.add(f); const w = girth(p)
      if (bar && f.detail === 0.7 && Math.abs(girth(bar.paths[0]!) * 0.56 - w) < 0.09 * w + 1.2 && Math.hypot(boxOf(bar)[0] - boxOf(f)[0], boxOf(bar)[3] - boxOf(f)[3]) < 14) { bar = undefined; continue } // its light, already laid
      const next = own.find((q) => q.at === at + 1)?.f; bar = f.detail === 0.7 ? f : undefined
      if (wood) { const far = boxOf(f)[3] < foot - 0.12 * o.box.h; stroke(p, at + (bar && next ? 1 : 0), Math.max(6, w * 1.1), far ? wood.far : wood.leg, far ? wood.farLit : wood.lit, foot, { sink: 0 }); continue } // the same wood, one side in the light
      stroke(p, at + (bar && next ? 1 : 0), Math.max(5, w * (bar ? 1.0 : 1.05)), dark(f.color), bar && next ? mix(next.color, dark(f.color), 0.35) : undefined, foot)
    }
    if (o.kind === 'table') continue
    const seat = own.filter(({ f }) => f.mat !== Material.wood), plane = seat.reduce<(typeof own)[number] | undefined>((a, q) => (!(q.f.bulge ?? 0) && (!a || girth(q.p) > girth(a.p)) ? q : a), undefined)
    for (const { f } of seat) if (plane && f.detail === 0.85 && f.paths[0]!.length === 6) gone.add(f) // weaving in four fields: seen from here it is one plane
    if (plane) as.set(plane.f, { ...plane.f, bulge: 0.05, glow: LOADED, detail: breadth(girth(plane.p)), color2: mix(plane.f.color, plane.f.color2 ?? plane.f.color, 0.6) })
  }
  for (const l of lines) { const o = l.object === undefined ? undefined : scene.objects[l.object]; if (o && ((['elephant', 'horse', 'snail'].includes(o.kind) && l.role === 'detail') || o.kind === 'chair')) gone.add(l) } // wrinkles as thin as a hair, rims of a rail
  return { gone, as }
}
