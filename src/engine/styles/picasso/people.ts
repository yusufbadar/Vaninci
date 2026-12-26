/** Who is who. A skirt, long hair or a hat in the drawing settles it; the key decides only what nobody drew. */
import type { CleanStroke, RGB, Scene, SceneObject } from '../../types.ts'
import { type Bounds, type Poly, band, bounds, chance, curve, envelope, flipped, hull, lerp, simplify, size, toward } from './geom.ts'

export interface Hat { p: Poly; q: CleanStroke }
export interface Person {
  man: boolean
  /** much smaller than the tallest one here */
  child: boolean
  hats: Hat[]
  /** somebody in this picture was drawn with a hat: then nobody is given one that was not drawn */
  bare: boolean
}

const headOf = (o: SceneObject): [number, number, number] => { const b = o.box, h = o.parts.head; return h && h.length >= 3 ? [h[0]!, h[1]!, h[2]!] : [b.x + b.w / 2, b.y + b.h * 0.12, b.h * 0.1] }
/** short strokes on the crown are anybody's; hair that falls past the eyes, or a skirt, is a woman's */
const gowned = (scene: Scene, o: SceneObject) => !!o.parts.skirt || o.strokes.some((i) => { const q = scene.strokes[i]!; return q.role === 'dress' || q.role === 'skirt' || (q.role === 'hair' && q.box.y + q.box.h > headOf(o)[1]) })

/** Whatever was put on a head: closed shapes as they are, open ones closed by their hull, a flat line as a brim. */
export function hatOf(scene: Scene, o: SceneObject, [hx, hy, hr]: readonly [number, number, number] = headOf(o)): Hat[] {
  const out: Hat[] = [], sides: CleanStroke[] = []
  for (const i of o.strokes) {
    const q = scene.strokes[i]!, b = q.box, my = b.y + b.h / 2
    if (!q.thin || (q.role !== 'hat' && q.role !== '') || my > hy - hr * 0.45 || Math.max(b.w, b.h) < hr * 0.4 || b.w > hr * 4.5 || Math.abs(b.x + b.w / 2 - hx) > hr * 1.6) continue
    const p = Array.from(q.pts), flat = b.h < b.w * 0.22, h = q.closed ? p : flat ? band(p, () => Math.max(2, hr * 0.09)) : hull(p)
    if (!flat && !q.closed && size(h) < b.w * b.h * 0.35) sides.push(q); else out.push({ p: h, q })
  }
  // a crown drawn side by side, line for line
  if (sides.length > 1) { const p = hull(sides.flatMap((q) => Array.from(q.pts))); if (size(p) > hr * hr * 0.2) out.push({ p, q: sides[0]! }) }
  return out
}

/** The hair somebody drew: whether it falls past the eyes, and its colour. */
export function locksOf(scene: Scene, o: SceneObject, eyes: number): { drawn: boolean; long: boolean; color: RGB | null } {
  const list = o.strokes.map((i) => scene.strokes[i]!).filter((q) => q.role === 'hair')
  return { drawn: list.length > 0, long: list.some((q) => q.box.y + q.box.h > eyes), color: list.find((q) => !q.neutral)?.color ?? null }
}
/** Every lock that stands on end as a pointed piece, from inside the skull to its tip, with its own colour if it has one. */
export function spikes(scene: Scene, o: SceneObject, b: Bounds): { p: Poly; q: CleanStroke }[] {
  return o.strokes.map((i) => scene.strokes[i]!).filter((q) => q.role === 'lock').map((q) => {
    const far = (x: number, y: number) => Math.hypot((x - b.cx) / b.w, (y - b.cy) / b.h), n = q.pts.length, run = simplify(q.pts, b.h * 0.012), out = far(q.pts[0]!, q.pts[1]!) < far(q.pts[n - 2]!, q.pts[n - 1]!) ? run : flipped(run), w = b.w * 0.15
    return { q, p: band(curve([lerp(out[0]!, b.cx, 0.45), lerp(out[1]!, b.cy, 0.45), ...out], false, 4), (t) => w * (1 - 0.93 * t ** 1.3)) }
  })
}
/** What was put on a head that fills the picture. */
export const headgear = (scene: Scene, o: SceneObject, b: Bounds): Hat[] => (o.outline && b.w > 40 ? hatOf(scene, o, [b.cx, b.cy, b.h / 2]).filter((h) => h.q.role === 'hat' || h.q.box.y < b.y0) : [])

const casts = new WeakMap<Scene, { tall: number; gowns: boolean; hats: boolean }>()
export function whoIs(scene: Scene, o: SceneObject, k: number): Person {
  let all = casts.get(scene)
  if (!all) { const list = scene.objects.filter((q) => q.kind === 'figure'); casts.set(scene, all = { tall: list.reduce((a, q) => Math.max(a, q.box.h), 0), gowns: list.some((q) => gowned(scene, q)), hats: list.some((q) => hatOf(scene, q).length > 0) }) }
  const hats = hatOf(scene, o), child = o.box.h < all.tall * 0.72, she = gowned(scene, o)
  return { man: !she && (hats.length > 0 || (all.gowns && !child) || chance(k, 60) < 0.5), child, hats, bare: all.hats }
}

/**
 * A hand drawn above the shoulder waves. The painters set shoulders higher than a doodle does, so the hand goes up with
 * them, or the greeting would be lost; one that holds on to something stays where it is.
 */
export function gesture(scene: Scene, o: SceneObject, a: number[], y: number): number[] {
  const rise = a[1]! - a[3]!, r = headOf(o)[2] * 0.45
  if (rise < Math.hypot(a[2]! - a[0]!, rise) * 0.2 || y > a[1]!) return a
  const holds = scene.strokes.some((q, i) => { if (o.strokes.includes(i) || q.role === 'horizon' || q.box.x > a[2]! + r || q.box.x + q.box.w < a[2]! - r || q.box.y > a[3]! + r || q.box.y + q.box.h < a[3]! - r) return false; for (let j = 0; j < q.pts.length; j += 2) if (Math.hypot(q.pts[j]! - a[2]!, q.pts[j + 1]! - a[3]!) < r) return true; return false })
  return holds ? a : [a[0]!, a[1]!, a[2]!, Math.min(a[3]!, y - rise)]
}
/** A mouth as points to draw a curve through. Three will do for a quiet one; a broad grin is round at the bottom, not pointed. */
export function grin(m: number[]): number[] {
  const [x0, y0, x, y, x1, y1] = m as [number, number, number, number, number, number], deep = Math.abs(y - (y0 + y1) / 2) / Math.max(1, Math.abs(x1 - x0))
  if (deep < 0.32) return m
  const at = (t: number, a: number, b: number): [number, number] => [lerp(x, a, t), lerp(y, b, t * t)]
  return [x0, y0, ...at(0.72, x0, y0), ...at(0.38, x0, y0), x, y, ...at(0.38, x1, y1), ...at(0.72, x1, y1), x1, y1]
}
/** Under three heads tall it was drawn as children draw, and he paints it as a child: large head, straight back, everything open. */
export const young = (o: SceneObject): boolean => { const [, y, r] = headOf(o); return (o.box.y + o.box.h - y + r) / (2 * r) < 2.95 }

/** Crown and brim drawn in one line: the lowest rows are much wider than those above them. */
function brimmed(p: Poly): { crown: Poly; brim: Poly } | null {
  const b = bounds(p), n = 24, { lo, hi } = envelope([{ pts: [...p, p[0]!, p[1]!] }], b.y0, b.y1, n), wide = Array.from(lo, (v, i) => Math.max(0, hi[i]! - v)), most = Math.max(...wide)
  let i = n - 1; while (i > 0 && (wide[i]! > most * 0.72 || i > n - 3)) i--
  if (i < n * 0.3 || i > n - 3 || wide.slice(2, i).some((v) => v > most * 0.8)) return null
  const y = b.y0 + (b.h * (i + 1)) / (n - 1), crown = toward(p, b.x0, y, 1, 0, b.cx, -9999).sort((q, r) => size(r) - size(q))[0]
  return crown ? { crown, brim: [b.x0, (y + b.y1) / 2, b.x1, (y + b.y1) / 2] } : null
}

/** The same hat as one thing: its crown drawn down to the brim, and all of it pulled down until it sits on the brow. */
export function worn(hats: readonly Hat[], skull: Bounds, place: (p: Poly) => Poly): { crown: Poly; rim: Poly | null; rest: Poly[]; low: number; tint: RGB | null } | null {
  if (!hats.length) return null
  const all = hats.flatMap((h) => { const p = place(h.p), one = h.q.closed ? brimmed(p) : null; return (one ? [one.crown, one.brim] : [p]).map((p) => { const b = bounds(p); return { p, b, q: h.q, flat: b.h < b.w * 0.24 } }) }), rim = all.filter((h) => h.flat).sort((a, z) => z.b.w - a.b.w)[0], high = all.filter((h) => !h.flat).sort((a, z) => size(z.p) - size(a.p)), top = high[0]
  const low = rim ? rim.b.cy : top!.b.y1, sink = Math.max(0, skull.y0 + skull.h * 0.17 - low), down = (p: Poly) => (sink ? p.map((v, i) => (i & 1 ? v + sink : v)) : p), r = skull.w / 2
  const crown: Poly = top ? top.p.map((v, i) => (i & 1 && v > top.b.y1 - top.b.h * 0.18 ? Math.max(v, low) : v)) : [skull.cx - r * 0.72, low, skull.cx - r * 0.62, low - r * 0.62, skull.cx - r * 0.1, low - r * 0.82, skull.cx + r * 0.58, low - r * 0.66, skull.cx + r * 0.72, low], own = all.find((h) => !h.q.neutral)
  return { crown: down(crown), rim: rim ? down(rim.p) : null, rest: high.slice(1).map((h) => down(h.p)), low: low + sink, tint: own ? own.q.color : null }
}
