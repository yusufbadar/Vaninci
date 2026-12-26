/**
 * The cow: from the side, with its face turned to us when the face was drawn that way, or a face alone.
 *
 * Nothing has to be named. What the recogniser does say goes first (roles of strokes; there are no parts):
 *   head, horn, ear, eye, nose, nostril, mouth, muzzle, body, patch, udder, bell, tail, leg, hoof
 * Worn things (hat, bow, rider …) as in menagerie.ts.
 */
import { mix, shade } from '../color.ts'
import type { Easel } from '../compose.ts'
import { box, curve, ellipse, path } from '../shapes.ts'
import { Material, type Box, type CleanStroke, type Flow, type Path, type RGB, type SceneObject } from '../types.ts'
import { stand, standsOn } from './animals.ts'
import { at, blob, clamp, crayon, frame, holds, into, lerp, mid, piece, ramp, ribbon, sweep, thin, turnRight, weigh, type Frame } from './beings.ts'
import { SMALL, asDrawn, cx, cy, extras, eyesOf, facedSoFar, flankOf, fur, gem, gridOf, heart, hideOf, kin, loops, lot, marksOf, mixTo, on2, pts, ridden, ringsOf, settle, steps, type Build, type Flank, type Fur, type Hide } from './menagerie.ts'

type Spot = [number, number]
interface Patch { p: ArrayLike<number>; s: CleanStroke }
interface Kine {
  F: number; lean: number; view: 'side' | 'face'; R: Flank
  /** the face, when it looks at us */
  f: Frame | null; /** where the head is and how large */ hx: number; hy: number; r: number; /** the muzzle of a head from the side */ far: Spot
  horns: Spot[]; ears: Spot[]; patches: Patch[]; udder: Box | null; bell: CleanStroke | null; snout: Box | null; inside: CleanStroke[]; mine: Set<CleanStroke>; /** the head is a form of its own */ ring: boolean
  x0: number; x1: number; back: number; belly: number; G: number
}
const CLEAR = 0.3
const dist = (a: number, b: number, x: number, y: number) => Math.hypot(a - x, b - y)
const boxOf = (l: readonly CleanStroke[]): Box => box(l.flatMap((s) => [s.box.x, s.box.y, s.box.x + s.box.w, s.box.y + s.box.h]))

export function readCow(o: SceneObject, strokes: CleanStroke[], trial = false): Kine {
  const so = trial ? { F: 1, before: 0 } : facedSoFar('cow', strokes, CLEAR, (list, q) => readCow({ ...o, box: q }, list, true).lean)
  const b = o.box, S = Math.max(b.w, b.h), rings = [...ringsOf(strokes, b, 0.008), ...loops(strokes, b)], all = b.w * b.h, name = (...r: string[]) => strokes.filter((s) => r.includes(s.role)), under = standsOn(strokes, b)
  /* the head as a ring of its own, at one end, not a patch within the body */
  const said = name('head')[0], ends = rings.filter((q) => { const [x, y] = heart(q.b), u = (x - b.x) / b.w; return q.s !== said && (q.s.closed || q.b.y + q.b.h < b.y + b.h * 0.8) && (!q.s.role || q.s.role === 'outline') && q.A < all * 0.42 && Math.min(q.b.w, q.b.h) > Math.max(q.b.w, q.b.h) * 0.34 && Math.max(q.b.w, q.b.h) > S * 0.13 && Math.abs(u - 0.5) > 0.19 && y < b.y + b.h * 0.72 && (q.b.y + q.b.h < b.y + b.h * 0.8 || strokes.some((s) => s !== q.s && s.box.w < q.b.w * 0.5 && holds(q.p, ...mid(s)))) && !rings.some((z) => z !== q && z.A > q.A * 1.7 && holds(z.p, x, y)) })
  const alone = under.feet < 2 && !name('body', 'leg').length ? rings.find((q) => q.b.w > b.w * 0.42 && q.b.h > b.h * 0.42 && q.b.h > q.b.w * 0.7 && Math.abs(q.b.x + q.b.w / 2 - b.x - b.w / 2) < b.w * 0.15 && !rings.some((z) => z !== q && z.A > q.A * 0.12 && !holds(q.p, ...heart(z.b)) && !(Math.abs(z.b.x + z.b.w / 2 - q.b.x - q.b.w / 2) < q.b.w * 0.4 && z.b.w < q.b.w * 1.3 && z.b.y + z.b.h / 2 > q.b.y + q.b.h * 0.5) && z.b.y + z.b.h / 2 > q.b.y) && strokes.some((s) => s !== q.s && Math.max(s.box.w, s.box.h) < Math.max(q.b.w, q.b.h) * 0.5 && holds(q.p, ...mid(s))) && !strokes.some((s) => s !== q.s && Math.max(s.box.w, s.box.h) > Math.max(q.b.w, q.b.h) * 0.9 && s.box.y + s.box.h > q.b.y + q.b.h * 0.3)) : undefined
  // of several the one with a face, then the higher and the larger
  const faced = (q: (typeof rings)[number]) => Math.min(2, strokes.filter((s) => s !== q.s && Math.max(s.box.w, s.box.h) < Math.max(q.b.w, q.b.h) * 0.5 && holds(q.p, ...mid(s))).length), crowned = (q: (typeof rings)[number]) => Math.min(2, strokes.filter((s) => s !== q.s && !rings.some((z) => z.s === s && z.A > q.A * 0.5) && s.box.w < q.b.w && s.box.h < q.b.h && Math.abs(mid(s)[0] - q.b.x - q.b.w / 2) < q.b.w * 0.75 && s.box.y < q.b.y + q.b.h * 0.1 && s.box.y + s.box.h > q.b.y - q.b.h * 0.25).length), ring = alone ?? (said ? rings.find((q) => q.s === said) : undefined) ?? ends.sort((p, q) => q.A / all + (faced(q) + crowned(q)) * 0.05 - ((q.b.y - b.y) / b.h) * 0.12 - p.A / all - (faced(p) + crowned(p)) * 0.05 + ((p.b.y - b.y) / b.h) * 0.12)[0], hb = ring?.b ?? said?.box ?? null, mine = new Set<CleanStroke>(); if (ring) mine.add(ring.s)
  /* horns, ears and what is in the face */
  const horns: Spot[] = [], ears: Spot[] = [], inside: CleanStroke[] = [], near = (px: number, py: number, rx: number, ry: number) => {
    for (const s of strokes) {
      if (mine.has(s) || s.box.w > S * 0.5 || s.box.h > S * 0.45) continue
      const p = s.pts, n = p.length, [mx, my] = mid(s), d = (k: number) => Math.hypot((p[k]! - px) / rx, (p[k + 1]! - py) / ry), named = s.role === 'horn' ? 1 : s.role === 'ear' ? 2 : 0; if (!named && s.role && s.role !== 'outline') { if (['eye', 'pupil', 'nose', 'nostril', 'mouth'].includes(s.role)) inside.push(s); continue }
      if (!named && ring && holds(ring.p, mx, my) && Math.max(s.box.w / rx, s.box.h / ry) < 1.7 && s.box.y > py - ry * 1.1) { inside.push(s); mine.add(s); continue }
      if (!named && s.closed && Math.abs(mx - px) < rx * 0.55 && s.box.w > rx * 0.9 && my < py - ry * 0.75) continue // worn on the head
      const reach = (q: number) => d(q) - ((p[q + 1]! - py) / ry) * 0.3; let k = 0; for (let q = 0; q < n; q += 2) if (reach(q) > reach(k)) k = q
      const up = p[k + 1]! < py + ry * 0.35, da = d(0), dz = d(n - 2); let near0 = 9; for (let q = 0; q < n; q += 2) near0 = Math.min(near0, d(q)); if (!named && (!up || d(k) > 4.2 || near0 > 1.7 || my > py + ry * 0.4)) continue
      mine.add(s)
      // one line from tip to tip across the crown
      if (!named && p[k + 1]! > py - ry * 0.3 && (Math.min(s.box.w / rx, s.box.h / ry) < 0.45 || Math.abs(p[k]! - px) < rx * 0.9)) { mine.delete(s); continue }
      if (da > 1.25 && dz > 1.25 && Math.abs(p[0]! - p[n - 2]!) > rx * 0.9 && p[1]! < py && p[n - 1]! < py) horns.push([p[0]!, p[1]!], [p[n - 2]!, p[n - 1]!])
      else (named === 2 || (named !== 1 && (s.closed || (k > n * 0.2 && k < n * 0.8 && Math.min(s.box.w, s.box.h) > Math.max(rx, ry) * 0.2))) ? ears : horns).push([p[k]!, p[k + 1]!])
    }
  }
  if (hb) near(hb.x + hb.w / 2, hb.y + hb.h / 2, hb.w / 2, hb.h / 2)
  /* the body without them */
  const rest = strokes.filter((s) => !mine.has(s)), bb0 = hb && rest.length ? boxOf(rest) : b, own = !!hb && rest.length > 0 && Math.max(bb0.w, bb0.h) > S * 0.3, bb: Box = own ? { x: bb0.x, y: bb0.y, w: Math.max(1, bb0.w), h: Math.max(1, bb0.h) } : b, list = own ? rest : strokes, side = hb ? Math.sign(hb.x + hb.w / 2 - (own ? bb.x + bb.w / 2 : b.x + b.w / 2)) || 1 : 0, R0 = flankOf({ ...o, box: bb }, list, { F: 1 })
  let lean = side ? side * 0.75 + clamp(R0.lean, -0.3, 0.3) * 0.3 : R0.lean; for (const s of name('horn', 'ear', 'eye', 'mouth')) lean += Math.sign(mid(s)[0] - b.x - b.w / 2) * 0.12
  for (const s of strokes) if (s.role === 'udder') lean -= Math.sign(mid(s)[0] - bb.x - bb.w / 2) * 0.35
  if (!hb) { const g = gridOf(list, bb), high = [g.h, g.h]; for (let i = 0; i < g.w; i++) { const u = i / g.w; if (u > 0.26 && u < 0.74) continue; for (let j = 0; j < g.h; j++) if (g.deep[j * g.w + i]! >= 1.6) { const k = u < 0.5 ? 0 : 1; high[k] = Math.min(high[k]!, j); break } } lean += clamp((high[0]! - high[1]!) / (g.h * 0.25), -1, 1) * 0.5 }
  // thin lines standing up at one end of an outline are horns
  if (!hb) for (const s of strokes) if (!s.role && !s.closed && s.box.h < b.h * 0.42 && s.box.h > b.h * 0.06 && s.box.y < b.y + b.h * 0.2 && Math.abs(mid(s)[0] - b.x - b.w / 2) > b.w * 0.22) lean += Math.sign(mid(s)[0] - b.x - b.w / 2) * 0.12
  const F = trial ? 1 : settle(so, lean, CLEAR), R = trial ? R0 : flankOf({ ...o, box: bb }, list, { F }), blank: Kine = { F, lean, view: alone ? 'face' : 'side', R, f: null, hx: 0, hy: 0, r: 1, far: [0, 0], horns, ears, patches: [], udder: null, bell: null, snout: null, inside, mine, ring: !!hb, x0: R.x0, x1: R.x1, back: R.back, belly: 0, G: R.G }
  if (trial) return blank
  const g = gridOf(list, bb), top = new Int16Array(g.w).fill(-1), end = new Int16Array(g.w).fill(-1); for (let i = 0; i < g.w; i++) { let j = 0; while (j < g.h && !g.on[j * g.w + i]) j++; if (j >= g.h) continue; top[i] = j; while (j < g.h && g.on[j * g.w + i]) j++; end[i] = j }
  const col = (x: number) => Math.round((x - g.x) / g.c)
  let x0 = R.x0, x1 = R.x1
  if (own) { // the body stands alone: as far as it is thick
    const T = Array.from(end, (v, i) => v - top[i]!).filter((v) => v > 0).sort((p, q) => p - q), t = (T[Math.floor(T.length * 0.6)] ?? 1) * 0.42; let a = -1, z = -1; for (let i = 0; i < g.w; i++) if (end[i]! - top[i]! > t) { if (a < 0) a = i; z = i } if (z - a > g.w * 0.3) { x0 = cx(g, a); x1 = cx(g, z) }
    if (R.legged && R.feet.length > 1) { x0 = Math.min(x0, R.feet[0]! - bb.w * 0.04); x1 = Math.max(x1, R.feet[R.feet.length - 1]! + bb.w * 0.04) }
  }
  const a = col(lerp(x0, x1, 0.14)), z = col(lerp(x0, x1, 0.86)), tops: number[] = [], lows: number[] = []; for (let i = Math.max(0, a); i <= Math.min(g.w - 1, z); i++) if (top[i]! >= 0) { tops.push(top[i]!); lows.push(end[i]!) } tops.sort((p, q) => p - q); lows.sort((p, q) => p - q)
  const back = tops.length ? cy(g, tops[tops.length >> 1]!) - g.c * 0.5 : R.back, G = R.G, hw = Math.max(G - back, S * 0.12), belly = clamp(lows.length && (R.legged || R.feet.length > 1) ? cy(g, lows[Math.floor(lows.length * 0.3)]!) - g.c * 0.5 : back + hw * 0.58, back + hw * 0.45, back + hw * 0.72)
  /* the head, by its ring or by the thickest place before the shoulder */
  let hx: number, hy: number, r: number, far: Spot = R.far, f: Frame | null = null, snout: Box | null = null
  if (hb) {
    [hx, hy] = heart(hb); r = Math.sqrt(hb.w * hb.h) / 2; let ry = hb.h / 2; const rx = hb.w / 2
    // a second ring low in the face, or hanging from it, is the muzzle
    const m = ring && rings.find((q) => q !== ring && q.b.w > rx * 0.7 && q.b.w < rx * 2.6 && Math.abs(heart(q.b)[0] - hx) < rx * 0.75 && heart(q.b)[1] > hy + ry * 0.2 && heart(q.b)[1] < hy + ry * 2.1 && q.A < ring.A * 1.6 && q.A > ring.A * 0.08); if (m) { snout = m.b; mine.add(m.s); const low = Math.max(hb.y + hb.h, m.b.y + m.b.h); ry = (low - hb.y) / 2; hy = hb.y + ry; for (const s of strokes) if (!mine.has(s) && holds(m.p, ...mid(s))) { inside.push(s); mine.add(s) } }
    const eyes = inside.filter((s) => Math.max(s.box.w, s.box.h) < rx * 0.9 && mid(s)[1] < hy + ry * 0.35), two = eyes.some((p) => eyes.some((q) => mid(q)[0] - mid(p)[0] > rx * 0.3 && Math.abs(mid(q)[1] - mid(p)[1]) < ry * 0.45)), both = [...horns, ...ears].some(([x]) => x < hx - rx * 0.2) && [...horns, ...ears].some(([x]) => x > hx + rx * 0.2)
    if (alone || two || both || snout || ry > rx * 0.82) f = frame(hx, hy, rx, ry, 0); else far = [hx + F * hb.w * 0.5, hy + hb.h * 0.12]
  } else {
    let best = -1; hx = R.high[0]; hy = R.high[1]; r = hw * 0.2; const edge = F > 0 ? x1 : x0, sink = back + hw * 0.4, out = Math.max(0, ...strokes.map((s) => (F > 0 ? s.box.x + s.box.w - edge : edge - s.box.x))), front = edge + F * (out > hw * 0.3 ? Math.min(hw * 0.12, out * 0.3) : -hw * 0.1)
    for (let j = 0; j < g.h; j++) for (let i = 0; i < g.w; i++) { const d = g.deep[j * g.w + i]!; if (d < 1.4) continue; const x = cx(g, i), y = cy(g, j); if ((x - front) * F < 0 || y > sink) continue; const v = d + (((x - front) * F) / g.c) * 0.12 - (Math.max(0, y - back) / g.c) * 0.1; if (v > best) { best = v; hx = x; hy = y; r = d * g.c } }
    near(hx, hy, Math.max(r, hw * 0.16), Math.max(r, hw * 0.16)); r = clamp(r * 1.15, hw * 0.13, hw * 0.34)
    if ((far[0] - hx) * F < r * 0.5) far = [hx + F * r * 1.4, hy + r * 0.4]
  }
  /* patches, the udder, a bell */
  const patches: Patch[] = [], D = belly - back; let udder: Box | null = null, bell: CleanStroke | null = name('bell')[0] ?? null; if (bell) mine.add(bell)
  for (const s of name('udder')) { udder = s.box; mine.add(s) }
  if (!alone) for (const s of strokes) {
    if (mine.has(s) || (s.role && s.role !== 'patch' && s.role !== 'outline' && s.role !== 'detail')) continue
    const [x, y] = mid(s), m = Math.max(s.box.w, s.box.h), least = Math.min(s.box.w, s.box.h), closed = s.closed || rings.some((q) => q.s === s), dense = s.prim.type === 'scribble' || s.prim.type === 'zigzag'
    if (!udder && y > belly - D * 0.12 && y < G - (G - belly) * 0.12 && x > x0 + D * 0.35 && x < x1 - D * 0.35 && s.box.y > belly - D * 0.3 && m < D * 1.1 && s.box.h < (G - belly) * 0.95 && s.box.w > s.box.h * 0.7 && (dense || s.prim.type === 'wave' || (closed && s.box.y + s.box.h < G - (G - belly) * 0.25))) { udder = s.box; mine.add(s); continue }
    if (!bell && closed && m < D * 0.42 && m > D * 0.06 && (x - (F > 0 ? x1 : x0)) * F > -D * 0.35 && y > hy + r * 0.7 && y < G - D * 0.2) { bell = s; mine.add(s); continue }
    if (s.role !== 'patch' && !(x > x0 - D * 0.1 && x < x1 + D * 0.1 && y > back - D * 0.12 && y < belly + D * 0.1 && s.box.w < (x1 - x0) * 0.62 && s.box.h < D * 1.05 && m > D * 0.09)) continue
    if (!closed && !dense && least < m * 0.3) continue
    if (s.role !== 'patch' && !dense) { const p = s.pts, n = p.length; let ar = 0, low = 0; for (let q = 0; q < n; q += 2) { const j = (q + 2) % n; ar += p[q]! * p[j + 1]! - p[j]! * p[q + 1]!; if (p[q + 1]! > belly) low += 2 } if (Math.abs(ar) / 2 < s.box.w * s.box.h * 0.32 || low > n * 0.3) continue }
    mine.add(s); if (!dense && patches.some((q) => holds(q.p, x, y))) continue
    const ringed = rings.find((q) => q.s === s)?.p, form: ArrayLike<number> | null = closed && !dense ? ringed ?? s.pts : null, e0 = Math.max(s.box.w / 2, D * 0.07), e1 = Math.max(s.box.h / 2, D * 0.07); patches.push({ s, p: form ?? blob(frame(x, y, e0, e1, 0), [-0.95, -0.35, -0.4, -0.95, 0.3, -0.85, 0.95, -0.5, 0.85, 0.35, 0.4, 0.95, -0.35, 0.8, -0.9, 0.45], 3) })
  }
  return { ...blank, f, hx, hy, r, far, patches: patches.slice(0, 9), udder, bell, snout, x0, x1, back, belly, G }
}

/* ------------------------------------------------------------------ painted */

interface Coat { patched: boolean; patch: RGB; patchDark: RGB; pink: RGB; pinkDark: RGB; horn: RGB; hornDark: RGB; hoof: RGB; tuft: RGB }
export const cow = (e: Easel, o: SceneObject, i: number) => ridden(e, o, i, kine, (q, l) => readCow(q, l).F)
function kine(e: Easel, o: SceneObject, i: number) {
  const im = e.scene.imagination, { flesh, own } = kin(e, o), fate = lot(e, o), white = mix(e.role('eyeWhite'), e.role('cloud'), 0.35), others = o.strokes.map((q) => e.scene.strokes[q]!).filter((s) => s.thin && !flesh.includes(s) && (['patch', 'udder', 'bell', 'horn'].includes(s.role) || !s.role) && s.box.y > o.box.y + 2), K = readCow(o, others.length ? [...flesh, ...others] : flesh)
  const drawn = K.patches.length > 0, patched = drawn || (!own && im > 0.35 && fate < 0.64), black = mix(e.role('pupil'), e.role('furShade'), 0.22), red = mix(e.role('fur'), e.role('furShade'), 0.45), patch = crayon(e, K.patches.map((q) => q.s)) ?? own ?? (fate < 0.4 ? black : red)
  const base = own ? (patched ? mix(own, white, 0.6) : own) : patched ? white : fate > 0.82 ? mix(e.role('fur'), white, 0.22) : red, dim = own ? shade(base, -0.24) : patched ? mix(e.role('cloudShade'), e.role('shadow'), 0.36) : e.role('furShade'), h = hideOf(e, o, i, own ? base : null, base, dim), { t } = h
  if (im < 0.12 || !flesh.length) return asDrawn(e, o, i, h, flesh)
  const pink = mix(mix(e.role('cheek'), e.role('fur'), 0.3), white, 0.3), horn = mix(mix(e.role('eyeWhite'), e.role('stone'), 0.3), e.role('fur'), 0.16), c: Coat = { patched, patch, patchDark: mix(shade(patch, -0.1), h.ink, 0.3), pink, pinkDark: mix(pink, e.role('furShade'), 0.45), horn, hornDark: mix(horn, e.role('furShade'), 0.6), hoof: mix(e.role('furShade'), e.role('pupil'), 0.5), tuft: patched ? mix(white, patch, 0.35) : mix(t.base, t.dark, 0.4) }
  const zone = K.view === 'face' ? portrait(e, h, o, K, c) : sideways(e, h, o, K, c)
  h.pen.draw(e, i)
  const top = Math.max(o.box.y + o.box.h * 0.06, Math.min(K.hy - K.r * 1.1, K.back)); extras(e, o, h, flesh, K.mine, K.view === 'face' ? zone : box([zone.x, zone.y, zone.x + zone.w, zone.y + zone.h, o.box.x, top, o.box.x + o.box.w, o.box.y + o.box.h]), K.f ?? frame(K.hx, K.hy, K.r, K.r, 0), [...SMALL, 'horn', 'udder', 'patch', 'bell', 'nostril', 'hoof', 'muzzle'])
}

/** A horn from its root to its tip, thick below, dark at the point. */
function hornOf(e: Easel, h: Hide, c: Coat, x: number, y: number, tip: Spot, side: number, w: number, line: number, away: boolean) {
  const d = dist(x, y, ...tip), q = curve([x, y, lerp(x, tip[0], 0.45) + side * d * 0.28, lerp(y, tip[1], 0.42) + d * 0.06, tip[0], tip[1]], false, 7), form = turnRight(ribbon(q, (k) => w * (1 - k ** 1.5) + 0.5)), col = away ? mix(c.horn, c.hornDark, 0.5) : c.horn
  fur(e, [form], col, { to: c.hornDark, grad: [x, y, tip[0], tip[1]], bulge: 0.8, detail: 0.9, flow: { mode: 'angle', at: [Math.atan2(tip[1] - y, tip[0] - x)], force: 0.7 } }); h.pen.shape(form, line, h.ink)
}
/** An ear like a leaf, hanging a little, hairless within. */
function leafEar(e: Easel, h: Hide, col: RGB, inner: RGB, x: number, y: number, tip: Spot, line: number, away: boolean) {
  const { t } = h, L = Math.max(6, dist(x, y, ...tip)), a = Math.atan2(tip[1] - y, tip[0] - x), f = frame((x + tip[0]) / 2, (y + tip[1]) / 2, L / 2, L * 0.27 * (Math.cos(a) < 0 ? -1 : 1), a), form = blob(f, [-1.05, -0.3, -0.5, -0.86, 0.2, -0.92, 0.75, -0.5, 1.05, 0.06, 0.6, 0.6, 0, 0.9, -0.6, 0.7, -1.05, 0.3], 4), k = away ? mix(col, t.dark, 0.35) : col
  fur(e, [form], k, { to: mix(k, h.ink, 0.28), grad: [...at(f, 0, -0.9), ...at(f, 0.1, 0.9)], part: e.part(), bulge: 0.7, detail: 0.75, flow: { mode: 'angle', at: [a], force: 0.7 } }); h.pen.shape(form, line, h.ink)
  if (L > 14) fur(e, [blob(f, [-0.8, 0.05, -0.3, -0.42, 0.3, -0.4, 0.78, 0.04, 0.3, 0.5, -0.3, 0.56], 3)], away ? mix(inner, t.dark, 0.35) : inner, { to: mix(inner, h.ink, 0.35), grad: [...at(f, 0.6, 0), ...at(f, -0.7, 0)], bulge: 0.2, detail: 0.8 })
}

/** The face from the front: a broad brow, eyes at the sides, a wide soft muzzle. */
function faceOf(e: Easel, h: Hide, o: SceneObject, K: Kine, f: Frame, c: Coat) {
  const { t, S, im } = h, R = Math.min(f.ax, f.ay), w = clamp(R * 0.05, 1.6, 6.5), pt = (u: number, v: number) => at(f, u, v), coat = c.patched ? c.patch : t.light, coatTo = c.patched ? c.patchDark : mix(t.half, t.dark, 0.45)
  const side = (l: Spot[], s: number) => l.filter(([x]) => (x - f.x) * s > f.ax * 0.05).sort((p, q) => dist(f.x, f.y, ...q) - dist(f.x, f.y, ...p))[0]
  /* ears under the horns, to either side */
  for (const s of [S, -S]) { const q = side(K.ears, s), [x, y] = pt(s * 0.66, -0.56), d = q ? dist(x, y, ...q) : 0, k = q && d > R * 0.35 ? clamp(d, R * 0.5, R * 1.5) / d : 0, tip: Spot = k ? [lerp(x, q![0], k), lerp(y, q![1], k)] : pt(s * 1.52, -0.42); leafEar(e, h, coat, c.pink, x, y, tip, w * 0.85, s === S) }
  if (K.horns.length || (im > 0.3 && !(K.ears.length && im < 0.7))) for (const s of [S, -S]) { const q = side(K.horns, s), o2 = side(K.horns, -s), [x, y] = pt(s * 0.4, -0.86), d = q ? dist(x, y, ...q) : 0; let tip: Spot = pt(s * 0.86, -1.62); if (q && d > R * 0.3) { const k = Math.min(1, (R * 2.4) / d); tip = [lerp(x, q[0], k), lerp(y, q[1], k)] } else if (o2) tip = [2 * f.x - o2[0], o2[1]]; hornOf(e, h, c, x, y, tip, s, R * 0.15, w * 0.85, s === S) }
  const part = e.part(), skull = blob(f, [0, -0.98, 0.36, -0.97, 0.64, -0.84, 0.8, -0.56, 0.78, -0.2, 0.68, 0.12, 0.6, 0.42, 0.62, 0.7, 0.42, 0.95, 0, 1.02, -0.42, 0.95, -0.62, 0.7, -0.6, 0.42, -0.68, 0.12, -0.78, -0.2, -0.8, -0.56, -0.64, -0.84, -0.36, -0.97], 4), on = (p: Path[], col: RGB, q: Fur = {}) => fur(e, p, col, { part, bulge: 0.7, detail: 0.6, flow: { mode: 'rays', at: pt(0, 0.4), force: 0.7 }, ...q })
  on([skull], t.light, { to: mix(t.half, t.dark, 0.4), grad: [...pt(-S * 0.4, -0.8), ...pt(S * 0.75, 0.6)] }); h.pen.shape(skull, w, h.ink)
  if (c.patched) for (const s of [-1, 1]) on([blob(f, [s * 0.14, -0.93, s * 0.36, -0.95, s * 0.63, -0.82, s * 0.78, -0.55, s * 0.76, -0.2, s * 0.66, 0.12, s * 0.5, 0.3, s * 0.3, 0.16, s * 0.2, -0.2, s * 0.24, -0.6], 4)], coat, { to: coatTo, grad: [...pt(s * 0.3, -0.8), ...pt(s * 0.7, 0.2)] })
  else if (R > 9) { on([blob(f, [S * 0.4, -0.7, S * 0.76, -0.5, S * 0.74, -0.1, S * 0.6, 0.35, S * 0.42, 0.3, S * 0.5, -0.2], 4)], mix(t.half, t.dark, 0.3), { to: t.dark, grad: [...pt(S * 0.4, -0.2), ...pt(S * 0.8, 0)] }); on([blob(f, [0, -0.82, 0.13, -0.5, 0.1, 0.1, 0.24, 0.42, 0, 0.5, -0.24, 0.42, -0.1, 0.1, -0.13, -0.5], 4)], mix(h.pale, e.role('eyeWhite'), 0.35), { to: mix(h.pale, t.half, 0.2), grad: [...pt(0, -0.8), ...pt(0, 0.5)] }) }
  /* the muzzle */
  const sn = K.snout, g0 = sn ? frame(clamp(sn.x + sn.w / 2, f.x - f.ax * 0.35, f.x + f.ax * 0.35), Math.min(sn.y + sn.h / 2, f.y + f.ay * 0.72), clamp(sn.w / 2, f.ax * 0.56, f.ax * 1.1), clamp(sn.h / 2, f.ay * 0.22, f.ay * 0.42), 0) : frame(...pt(0, 0.68), f.ax * 0.62, f.ay * 0.32, f.rot), gap = Math.max(0, f.y + f.ay * 1.0 - g0.y - g0.ay), g = frame(g0.x, g0.y + gap * 0.6, g0.ax, g0.ay + gap * 0.4, g0.rot), mp = e.part(), muzzle = blob(g, [0, -0.86, 0.5, -0.92, 0.88, -0.55, 1.02, 0.02, 0.86, 0.6, 0.45, 0.94, 0, 1.0, -0.45, 0.94, -0.86, 0.6, -1.02, 0.02, -0.88, -0.55, -0.5, -0.92], 4), dark = mix(c.pinkDark, e.role('pupil'), 0.62)
  fur(e, [muzzle], shade(c.pink, 0.03), { to: c.pinkDark, grad: [...at(g, -S * 0.5, -0.8), ...at(g, S * 0.7, 0.9)], part: mp, bulge: 0.55, detail: 0.75, flow: { mode: 'contour', force: 0.5 } }); h.pen.shape(muzzle, w * 0.75, h.ink)
  if (R > 7) for (const s of [-1, 1]) { const q = frame(...at(g, s * 0.5, -0.24), g.ax * 0.16, g.ay * 0.2, s * 0.5); fur(e, [blob(q, [-0.9, 0.1, -0.3, -0.8, 0.6, -0.7, 1, 0.1, 0.5, 0.9, -0.2, 0.7], 3)], dark, { bulge: 0, detail: 1 }) }
  // a wide, level mouth; it curves only when that was drawn
  const m = marksOf(o, K.inside, f), smile = m.lips ? clamp(m.lips.smile, -0.5, 0.6) : 0, mouth = sweep(g, [-0.68, 0.42 - smile * 0.24, -0.34, 0.47 + smile * 0.14, 0, 0.45 + smile * 0.18, 0.34, 0.47 + smile * 0.14, 0.68, 0.42 - smile * 0.24], 5); e.line({ pts: mouth, press: weigh(mouth, (k) => 0.35 + 0.65 * Math.sin(Math.PI * k)), width: clamp(R * 0.036, 1.3, 4.5), color: dark, role: 'detail', object: h.i })
  /* eyes, wide apart under the brow */
  const eyes = eyesOf(m, f, 0.52, -0.2, im), sizes = eyes.filter((q) => q.drawn && q.w).map((q) => Math.max(q.w, q.h * 0.75)), size = clamp(sizes.length ? sizes.reduce((a, z) => a + z, 0) / sizes.length : R * 0.095, R * 0.085, R * 0.14)
  eyes.forEach((q, k) => { const s = k ? 1 : -1, [u, v] = into(f, q.x, q.y), [x, y] = pt(s * clamp(Math.abs(u), 0.42, 0.58), clamp(v, -0.42, 0.02)); gem(e, h, { ...q, x, y }, size, 0.88, s * 0.2, s, mix(e.role('furShade'), e.role('iris'), 0.15), coat) })
  /* the tuft between the horns */
  if (R > 8) { const q = [[-0.2, 0.06], [0.02, 0.2], [0.22, 0.05]].map(([u, d]) => blob(frame(...pt(u!, -0.84 + d! * 0.4), f.ax * 0.17, f.ay * (0.2 + d! * 0.3), -u! * 0.9), [0, -1, 0.75, -0.6, 0.8, 0.1, 0.1, 1.0, -0.7, 0.2, -0.75, -0.6], 3)); fur(e, q, c.tuft, { to: mix(c.tuft, h.ink, 0.25), grad: [...pt(0, -1.1), ...pt(0, -0.5)], bulge: 0.6, detail: 0.85, flow: { mode: 'angle', at: [Math.PI / 2], force: 0.8 } }) }
}
/** The bell on its strap. */
function bellOf(e: Easel, h: Hide, x: number, y: number, r: number, own: RGB | null) {
  const gold = own ?? mix(e.role('sun'), e.role('metal'), 0.45), dark = mix(gold, e.role('furShade'), 0.6), f = frame(x, y, r, r, 0), form = blob(f, [-0.3, -0.95, 0.3, -0.95, 0.62, -0.5, 0.72, 0.3, 1.0, 0.8, 0, 0.92, -1.0, 0.8, -0.72, 0.3, -0.62, -0.5], 4)
  fur(e, [ellipse(x, y + r * 0.95, r * 0.24, r * 0.24, 0, 12)], dark, { bulge: 0.8, detail: 1 }); fur(e, [form], shade(gold, 0.08), { to: dark, grad: [x - h.S * r * 0.6, y, x + h.S * r * 0.9, y + r * 0.3], part: e.part(), bulge: 0.9, detail: 0.9 }); h.pen.shape(form, clamp(r * 0.1, 1.3, 4), h.ink)
}
function portrait(e: Easel, h: Hide, o: SceneObject, K: Kine, c: Coat): Box {
  const { t, S, im } = h, q = K.f!, ax = q.ax * 1.06, f = frame(q.x, q.y, ax, clamp(q.ay, ax * 0.92, ax * 1.45), 0), w = clamp(ax * 0.05, 1.8, 6.5), foot = Math.min(800, f.y + f.ay * 2.5)
  // neck and shoulders below, when there is room
  if (im > 0.35 && foot > f.y + f.ay * 1.25 && ax > 12) { const g = frame(f.x, foot, ax * 1.5, foot - f.y, 0), form = blob(g, [-0.42, -1, 0.42, -1, 0.5, -0.62, 0.72, -0.34, 1, -0.1, 1.02, 0.2, -1.02, 0.2, -1, -0.1, -0.72, -0.34, -0.5, -0.62], 4), part = e.part(); fur(e, [form], t.light, { to: mix(t.half, t.dark, 0.6), grad: [f.x - S * ax, f.y, f.x + S * ax, foot], part, bulge: 0.6, detail: 0.5, flow: { mode: 'angle', at: [Math.PI / 2], force: 0.6 } }); h.pen.shape(form, w, h.ink); if (c.patched) fur(e, [blob(g, [0.1, -0.5, 0.5, -0.58, 0.74, -0.3, 0.98, -0.06, 0.96, 0.16, 0.4, 0.14, 0.2, -0.14], 4)], c.patch, { to: c.patchDark, grad: [f.x, f.y, f.x + ax, foot], part, bulge: 0.5 }) }
  faceOf(e, h, o, K, f, c); return box([f.x - ax * 1.6, f.y - f.ay * 1.5, f.x + ax * 1.6, foot])
}

function sideways(e: Easel, h: Hide, o: SceneObject, K: Kine, c: Coat): Box {
  const { t, S, im } = h, { F, G, R } = K, drawnL = Math.max(K.x1 - K.x0, 10), D = clamp(K.belly - K.back, drawnL / 2.9, drawnL / 1.45), L = drawnL / D, H = clamp((G - K.back) / D, 1.45, 2.25), k = H - 1.03, b: Build = { F, D, H, L, X: (K.x0 + K.x1) / 2, G }, r = -L / 2, z = L / 2, w = clamp(D * 0.032, 1.6, 6.5), fine = D > 15, P = (q: readonly number[]) => pts(b, q), uv = (x: number, y: number): Spot => [((x - b.X) * F) / D, (G - y) / D]
  if (G < 806) stand(e, b.X, G - D * 0.02, L * D * 1.1, Math.max(3, D * 0.14))
  /* the head: where it was drawn, as far as a neck reaches */
  const [u0, v0] = uv(K.hx, K.hy), hu = clamp(u0, z - 0.25, z + 0.95), hv = clamp(v0, H - 0.8, H + (K.ring ? 0.85 : 0.5)), size = clamp(K.r / D, 0.24, 0.62), [hx, hy] = on2(b, hu, hv), f = K.f ? (() => { const q = clamp(Math.sqrt(K.f!.ay / K.f!.ax), 1.04, 1.2), s = size * D * 1.06; return frame(hx, hy, s / q, s * q, 0) })() : null
  const A = clamp(size * 2.5, 0.66, 0.98) * D, turn = clamp(Math.atan2(K.far[1] - K.hy, (K.far[0] - K.hx) * F), 0.12, 0.95), ca = Math.cos(turn), sa = Math.sin(turn), px = hx - F * A * (0.46 * ca - 0.22 * sa), py = hy - A * (0.46 * sa + 0.22 * ca), hd = (al: number, ac: number): Spot => [px + A * F * (al * ca - ac * sa), py + A * (al * sa + ac * ca)], hds = (q: readonly number[]): number[] => { const out: number[] = []; for (let n = 0; n < q.length; n += 2) out.push(...hd(q[n]!, q[n + 1]!)); return out }
  const Cn: Spot = f ? uv(hx - F * f.ax * 0.45, hy - f.ay * 0.35) : uv(...hd(0.0, 0.06)), Gn: Spot = f ? uv(hx - F * f.ax * 0.1, hy + f.ay * 0.62) : uv(...hd(0.26, 0.5)), necked = Cn[0] > z - 0.28 || Cn[1] > H + 0.06
  const skin = e.part(), a0 = on2(b, -S * F * 0.12, H), a1 = on2(b, S * F * 0.16, H - 1.1), al = (a1[0] - a0[0]) ** 2 + (a1[1] - a0[1]) ** 2, under = mix(t.half, t.dark, 0.6), tone = (u: number, v: number) => { const [x, y] = on2(b, u, v); return mixTo(t.light, under, clamp(((x - a0[0]) * (a1[0] - a0[0]) + (y - a0[1]) * (a1[1] - a0[1])) / al, 0, 1)) }, fall: Flow = { mode: 'angle', at: [Math.PI / 2 - F * 0.2], force: 0.65 }
  /* the tail: a cord with a tassel */
  {
    const q = R.tail && uv(...R.tail), eu = q ? clamp(q[0], r - 0.85, r - 0.08) : r - 0.14, ev = q ? clamp(q[1], 0.35, H + 0.5) : H - 1.12, up = Math.max(0, ev - H + 0.35), run = curve(P([r + 0.08, H - 0.14, r - 0.06, H - 0.16 + up * 0.5, lerp(r - 0.1, eu, 0.5), lerp(H - 0.4, ev, 0.4) + up * 0.3, eu, ev]), false, 7), cord = turnRight(ribbon(run, (n) => D * lerp(0.06, 0.032, n))), [ex, ey] = on2(b, eu, ev), n = run.length, dir = Math.atan2(ey - run[n - 7]!, ex - run[n - 8]!), hair = c.patched ? c.patch : mix(t.dark, t.deep, 0.5), tf = frame(ex, ey, D * 0.24, D * 0.085, dir), tassel = blob(tf, [-0.35, 0, 0, -0.75, 0.6, -0.95, 1.1, -0.5, 1.5, 0.15, 1.0, 0.7, 0.5, 0.95, 0, 0.7], 4)
    fur(e, [cord], mix(t.base, t.half, 0.4), { to: t.dark, grad: [run[0]!, run[1]!, ex, ey], bulge: 0.7, detail: 0.8 }); h.pen.shape(cord, w * 0.75, h.ink); fur(e, [tassel], hair, { to: mix(hair, h.ink, 0.4), grad: [ex, ey, ...at(tf, 1.4, 0)], part: e.part(), bulge: 0.6, detail: 0.85, flow: { mode: 'angle', at: [dir], force: 0.85 } }); h.pen.shape(tassel, w * 0.75, h.ink)
  }
  /* legs: broad above, knee, fetlock and a cloven hoof below */
  const HIND = [r + 0.14, H - 0.1, r + 0.5, H - 0.12, r + 0.72, H - 0.46, r + 0.7, H - 0.86, r + 0.5, 1.0 * k + 0.02, r + 0.36, 0.8 * k, r + 0.28, 0.6 * k, r + 0.27, 0.36 * k, r + 0.31, 0.22 * k, r + 0.35, 0.13 * k, r + 0.42, 0, r + 0.1, 0, r + 0.11, 0.13 * k, r + 0.12, 0.22 * k, r + 0.09, 0.36 * k, r + 0.06, 0.6 * k, r + 0.02, 0.74 * k, r + 0.07, 1.0 * k, r + 0.04, H - 0.7, r + 0.03, H - 0.4]
  const FORE = [z - 0.56, H - 0.12, z - 0.2, H - 0.2, z + 0.02, H - 0.55, z - 0.06, H - 0.88, z - 0.17, 0.92 * k, z - 0.21, 0.66 * k, z - 0.19, 0.52 * k, z - 0.24, 0.42 * k, z - 0.24, 0.24 * k, z - 0.2, 0.13 * k, z - 0.13, 0, z - 0.45, 0, z - 0.43, 0.13 * k, z - 0.41, 0.24 * k, z - 0.4, 0.42 * k, z - 0.43, 0.54 * k, z - 0.42, 0.7 * k, z - 0.47, 0.98 * k, z - 0.62, H - 0.86, z - 0.7, H - 0.5], [sh, sf] = steps(R, b, r + 0.24, z - 0.3)
  const limb = (hind: boolean, away: boolean, dx: number) => {
    const uvs = hind ? HIND : FORE, n = uvs.length / 2, lift = away ? 0.04 : 0, lean = (q: readonly number[]) => q.map((v, m) => (m % 2 ? v + lift * clamp(1 - v, 0, 1) : v + dx * clamp(1 - q[m + 1]! / (H - 0.5), 0, 1) ** 0.85)), form = curve(P(lean(uvs)), true, 4), um = hind ? r + 0.36 : z - 0.32, part = away ? e.part() : skin, col = away ? mix(t.half, t.dark, 0.55) : mix(tone(um, H - 0.35), t.light, 0.35)
    fur(e, [form], col, { to: away ? mix(t.dark, t.deep, 0.12) : mix(t.half, t.dark, 0.35), grad: [...on2(b, um - S * F * 0.14, H - 0.3), ...on2(b, um + S * F * 0.18, 0.35 * k)], part, bulge: away ? 0.45 : 0.35, detail: 0.6, flow: fall })
    const hf = hind ? [r + 0.345, 0.14 * k, r + 0.43, 0.005, r + 0.095, 0.005, r + 0.105, 0.13 * k] : [z - 0.2, 0.14 * k, z - 0.12, 0.005, z - 0.455, 0.005, z - 0.435, 0.13 * k], hoof = turnRight(path(P(lean(hf)))); fur(e, [hoof], away ? mix(c.hoof, t.deep, 0.2) : mix(c.hoof, t.half, 0.2), { to: c.hoof, grad: [...on2(b, um + dx - 0.1, 0.12), ...on2(b, um + dx + 0.14, 0)], bulge: 0.5, detail: 0.85 })
    if (fine && !away) { const s = (hind ? r + 0.3 : z - 0.25) + dx, p = P([s - 0.02, 0.12 * k, s + 0.015, 0]); h.pen.own({ pts: path(p), width: w * 0.55, color: h.ink, object: h.i, role: 'detail' }) }
    h.pen.over(form); h.pen.line(piece(form, (hind ? 3.6 : 3.3) / n, (hind ? n - 3 : n - 2.6) / n), w * (away ? 0.75 : 0.9), h.ink, false)
  }
  limb(true, true, sh + 0.36); limb(false, true, sf + 0.3)
  /* the udder, under the belly before the hind leg */
  if (K.udder || im > 0.3) {
    const q = K.udder && uv(...heart(K.udder)), uu = q ? clamp(q[0], r + 0.45, z - 0.75) : r + 0.8, half = clamp(K.udder ? K.udder.w / 2 / D : 0.24, 0.2, 0.4), drop = clamp(K.udder ? H - 1.0 - (G - K.udder.y - K.udder.h) / D : 0.24, 0.2, Math.max(0.2, Math.min(0.45, k * 0.62))), [x, y] = on2(b, uu, H - 1.0), ug = frame(x, y, half * D * F, drop * D, 0), part = e.part()
    for (const s of [-0.55, 0.05, 0.6]) { const teat = blob(frame(...at(ug, s, 0.92), D * 0.045, D * 0.085, 0), [-0.8, -1, 0.8, -1, 0.75, 0.3, 0, 1, -0.75, 0.3], 3); fur(e, [teat], c.pink, { to: c.pinkDark, grad: [x, y, x, y + drop * D * 1.3], part, bulge: 0.7, detail: 0.9 }); h.pen.shape(teat, w * 0.6, h.ink) }
    const bag = blob(ug, [-1.1, -0.4, 0, -0.6, 1.1, -0.4, 1.0, 0.35, 0.66, 0.86, 0.1, 0.98, -0.5, 0.92, -0.95, 0.4], 4); fur(e, [bag], shade(c.pink, 0.02), { to: c.pinkDark, grad: [x - S * half * D * 0.6, y, x + S * half * D * 0.8, y + drop * D], part, bulge: 0.8, detail: 0.8 }); h.pen.shape(bag, w * 0.75, h.ink)
  }
  /* trunk and neck are one form */
  const W0: Spot = [z - 0.5, H], nl = Math.hypot(Cn[0] - W0[0], Cn[1] - W0[1]) || 1, nx = -(Cn[1] - W0[1]) / nl, ny = (Cn[0] - W0[0]) / nl, C0: Spot = [z + 0.15, H - 0.58], gl = Math.hypot(Gn[0] - C0[0], Gn[1] - C0[1]) || 1, sag = Math.min(0.14, gl * 0.2)
  const spine = [r + 0.03, H - 0.36, r + 0.05, H - 0.14, r + 0.2, H - 0.03, r + 0.42, H + 0.015, r + 0.78, H - 0.045, lerp(r + 0.78, z - 0.5, 0.55), H - 0.07], chest = [z + 0.08, H - 0.84, z - 0.2, H - 0.98, z - 0.55, H - 1.03, lerp(r, z, 0.52), H - 1.1, r + 0.8, H - 1.05, r + 0.52, H - 0.92, r + 0.26, H - 0.86, r + 0.07, H - 0.68]
  const trunk = curve(P([...spine, ...W0, ...(necked ? [lerp(W0[0], Cn[0], 0.5) + nx * 0.05, lerp(W0[1], Cn[1], 0.5) + ny * 0.05, ...Cn, ...Gn, lerp(Gn[0], C0[0], 0.45) + ((Gn[1] - C0[1]) / gl) * sag, lerp(Gn[1], C0[1], 0.45) - (Math.abs(Gn[0] - C0[0]) / gl) * sag] : [z - 0.2, H - 0.03, z + 0.04, H - 0.18, z + 0.13, H - 0.38]), ...C0, ...chest]), true, 4), on = (p: Path[], col: RGB, q: Fur = {}) => fur(e, p, col, { part: skin, bulge: 0.7, detail: 0.6, flow: { mode: 'angle', at: [F * 0.08], force: 0.7 }, ...q })
  on([trunk], t.light, { to: under, grad: [...a0, ...a1] }); const line = h.pen.line(trunk, w, h.ink); h.pen.over(trunk, line)
  if (fine) {
    // the shade of the neck
    if (necked) on([curve(P([...Gn, lerp(Gn[0], C0[0], 0.5) + 0.02, lerp(Gn[1], C0[1], 0.5) - sag * 0.6, C0[0] - 0.02, C0[1], z - 0.12, H - 0.42, lerp(Cn[0], Gn[0], 0.55), lerp(Cn[1], Gn[1], 0.55)]), true, 4)], mix(t.half, t.dark, 0.18), { to: mix(t.half, t.dark, 0.5), grad: [...on2(b, z, H - 0.1), ...on2(b, ...Gn)], bulge: 0.5, flow: fall })
  }
  limb(false, false, sf); limb(true, false, sh)
  /* patches: the visitor's stay where they are; otherwise a few that lie over the back */
  if (c.patched) {
    const topAt = (u: number) => { const q = [...spine.slice(2), ...W0, z + 0.05, H - 0.2]; for (let n = 0; n + 3 < q.length; n += 2) if (u <= q[n + 2]!) return lerp(q[n + 1]!, q[n + 3]!, clamp((u - q[n]!) / (q[n + 2]! - q[n]! || 1), 0, 1)); return H - 0.25 }, tidy = (q: number[]) => { const out: number[] = [], sunk = clamp(H - 0.9 - Math.min(...q.filter((_, n) => n % 2).map((y) => (G - y) / D)), 0, 0.3); for (let n = 0; n < q.length; n += 2) { const [u, v] = uv(q[n]!, q[n + 1]!), cu = clamp(u, r + 0.07, z + 0.07), low = H - 0.97 + 0.12 * ramp(Math.abs(cu), z * 0.55, z); out.push(cu, clamp(v + sunk, low, topAt(cu) - 0.02)) } return P(out) }
    const list: Path[] = K.patches.length ? K.patches.map((q) => turnRight(curve(tidy(thin(q.p, 16)), true, 3))) : [[z - 0.86, topAt(z - 0.86) - 0.012, z - 0.5, H - 0.012, z - 0.22, H - 0.05, z - 0.14, H - 0.4, z - 0.34, H - 0.66, z - 0.62, H - 0.52, z - 0.8, H - 0.3], [r + 0.06, H - 0.16, r + 0.22, H - 0.045, r + 0.45, H + 0.003, r + 0.8, H - 0.057, r + 0.88, H - 0.34, r + 0.66, H - 0.6, r + 0.36, H - 0.52, r + 0.2, H - 0.68, r + 0.06, H - 0.46], [lerp(r, z, 0.42), H - 0.62, lerp(r, z, 0.52), H - 0.5, lerp(r, z, 0.62), H - 0.66, lerp(r, z, 0.58), H - 0.86, lerp(r, z, 0.46), H - 0.84]].slice(0, L > 1.95 ? 3 : L > 1.6 ? 2 : 1).map((q) => turnRight(curve(P(q), true, 4)))
    list.forEach((p, n) => { const q = box(p), mine = K.patches[n] && crayon(e, [K.patches[n]!.s]), col = mine ?? c.patch; on([p], shade(col, 0.05), { to: mine ? shade(col, -0.16) : c.patchDark, grad: [q.x + (S > 0 ? 0.1 : 0.9) * q.w, q.y, q.x + (S > 0 ? 0.9 : 0.1) * q.w, q.y + q.h], bulge: 0, detail: 0.7 }) })
  }
  // the edge of shoulder and thigh, only hinted at
  if (fine) for (const q of [[z - 0.68, H - 0.42, z - 0.66, H - 0.68, z - 0.56, H - 0.9], [r + 0.74, H - 0.52, r + 0.74, H - 0.72, r + 0.62, H - 0.93]]) { const p = curve(P(q), false, 5); h.pen.own({ pts: p, press: weigh(p, (n) => 0.2 + 0.8 * Math.sin(Math.PI * clamp(n, 0.05, 0.95))), width: w * 0.6, color: h.ink, object: h.i, role: 'detail' }) }
  /* strap and bell, when there is one in the drawing */
  if (K.bell) {
    const m: Spot = necked ? [lerp(Cn[0], W0[0], 0.4), lerp(Cn[1], W0[1], 0.4)] : [z - 0.1, H - 0.08], n: Spot = necked ? [lerp(Gn[0], C0[0], 0.42), lerp(Gn[1], C0[1], 0.42) - sag] : [z + 0.16, H - 0.6], strap = turnRight(ribbon(curve(P([m[0], m[1], lerp(m[0], n[0], 0.5) - 0.06, lerp(m[1], n[1], 0.5) - 0.03, n[0], n[1]]), false, 6), () => D * 0.035)), sc = mix(e.role('wood'), e.role('furShade'), 0.4), to = mid(K.bell), q = clamp(Math.max(K.bell.box.w, K.bell.box.h) / 2, D * 0.08, D * 0.2), [bx, by] = on2(b, n[0], n[1] - 0.04 - q / D)
    fur(e, [strap], sc, { to: shade(sc, -0.12), grad: [...on2(b, ...m), ...on2(b, ...n)], mat: Material.cloth, bulge: 0.5, detail: 0.85 }); h.pen.shape(strap, w * 0.6, h.ink); bellOf(e, h, lerp(bx, to[0], 0.5), lerp(by, to[1], 0.5), q, crayon(e, [K.bell]))
  }
  if (f) faceOf(e, h, o, K, f, c)
  else {
    /* the head from the side */
    const coat = c.patched ? c.patch : t.light, coatTo = c.patched ? c.patchDark : mix(t.half, t.dark, 0.35), up = K.horns.slice().sort((p, q) => p[1] - q[1])[0], root = hd(0.03, 0.02), d = up ? dist(...root, ...up) : 0, tip: Spot = up && d > A * 0.16 ? (() => { const q = Math.min(1, (A * 0.95) / d); return [lerp(root[0], up[0], q), lerp(root[1], up[1], q)] as Spot })() : [root[0] + F * A * 0.16, root[1] - A * 0.42], hw = clamp(A * 0.034, 1.4, 5.5), fp = e.part(), hon = (p: Path[], col: RGB, q: Fur = {}) => fur(e, p, col, { part: fp, bulge: 0.65, detail: 0.7, flow: { mode: 'angle', at: [Math.atan2(sa, ca * F)], force: 0.7 }, ...q })
    if (up || im > 0.3) hornOf(e, h, c, root[0] + F * A * 0.1, root[1] + A * 0.02, [tip[0] + F * A * 0.13, tip[1] + A * 0.03], F, A * 0.06, hw * 0.8, true)
    const face = curve(hds([0, -0.02, 0.12, -0.07, 0.3, -0.06, 0.5, -0.005, 0.72, 0.04, 0.88, 0.055, 0.99, 0.12, 1.03, 0.25, 0.99, 0.38, 0.88, 0.44, 0.72, 0.42, 0.52, 0.47, 0.32, 0.52, 0.13, 0.47, -0.02, 0.28]), true, 4)
    hon([face], t.light, { to: mix(t.half, t.dark, 0.35), grad: [...hd(0.4, -0.06), ...hd(0.5, 0.48)], detail: 0.5 }); h.pen.shape(face, w, h.ink)
    if (A > 12) {
      if (c.patched) hon([curve(hds([0.0, 0.0, 0.12, -0.05, 0.27, 0.02, 0.46, 0.08, 0.56, 0.2, 0.5, 0.45, 0.32, 0.505, 0.13, 0.455, 0.0, 0.27]), true, 4)], coat, { to: coatTo, grad: [...hd(0.2, 0), ...hd(0.35, 0.5)] })
      else hon([curve(hds([0.13, 0.22, 0.3, 0.16, 0.46, 0.24, 0.48, 0.38, 0.34, 0.5, 0.18, 0.46]), true, 4)], mix(t.light, t.base, 0.45), { to: mix(t.half, t.dark, 0.5), grad: [...hd(0.24, 0.16), ...hd(0.32, 0.5)] })
      hon([curve(hds([0.78, 0.05, 0.89, 0.06, 0.985, 0.125, 1.02, 0.25, 0.98, 0.375, 0.87, 0.43, 0.77, 0.4, 0.74, 0.22]), true, 4)], c.pink, { to: c.pinkDark, grad: [...hd(0.84, 0.06), ...hd(0.92, 0.44)] })
    }
    const dark = mix(c.pinkDark, e.role('pupil'), 0.62), [ex, ey] = hd(0.31, 0.1); gem(e, h, { x: ex, y: ey, shut: 0 }, clamp(A * 0.052, 1.5, 24), 0.88, F * turn * 0.45, F, mix(e.role('furShade'), e.role('iris'), 0.15), A > 12 ? coat : t.base)
    if (A > 12) { fur(e, [curve(hds([0.9, 0.13, 0.95, 0.115, 0.98, 0.16, 0.96, 0.21, 0.915, 0.19]), true, 4)], dark, { bulge: 0, detail: 1 }); const p = curve(hds([1.0, 0.31, 0.92, 0.33, 0.83, 0.325, 0.75, 0.3]), false, 5); e.line({ pts: p, press: weigh(p, (n) => 1 - 0.6 * n), width: clamp(A * 0.02, 1.2, 4.5), color: dark, role: 'detail', object: h.i }) }
    const q = K.ears.slice().sort((m, n) => m[0] * F - n[0] * F)[0], er = hd(0.06, 0.15), ed = q ? dist(...er, ...q) : 0, et: Spot = q && ed > A * 0.2 ? (() => { const s = clamp(ed, A * 0.3, A * 0.6) / ed; return [lerp(er[0], q[0], s), lerp(er[1], q[1], s)] as Spot })() : [er[0] - F * A * 0.38, er[1] + A * 0.05]
    leafEar(e, h, coat, c.pink, er[0], er[1], et, hw * 0.85, false); if (up || im > 0.3) hornOf(e, h, c, root[0], root[1], tip, F, A * 0.065, hw * 0.85, false)
    if (A > 14) fur(e, [curve(hds([-0.02, 0.0, 0.08, -0.09, 0.2, -0.08, 0.28, 0.0, 0.18, 0.02, 0.1, 0.07]), true, 4)], c.tuft, { to: mix(c.tuft, h.ink, 0.25), grad: [...hd(0, -0.08), ...hd(0.2, 0.05)], bulge: 0.5, detail: 0.85 })
  }
  return box([...P([r - 0.2, 0, z + 0.1, H]), hx - size * D, hy - size * D, hx + size * D, hy + size * D, ...K.horns.flat(), ...K.ears.flat()])
}
