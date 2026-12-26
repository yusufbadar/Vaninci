/** How any drawn thing is taken apart: from the visitor's strokes to shapes, and from a shape to lit and shaded facets. */
import type { CleanStroke, RGB, Scene, SceneObject } from '../../types.ts'
import { type Bounds, type Poly, axis, between, bounds, centre, chance, choose, clamp, curve, flipped, hull, inside, key, moved, outline, oval, scaled, simplify, size, toward } from './geom.ts'
import { lightness, shade } from './colour.ts'
import type { Ladder } from './paintbox.ts'
import type { Plane } from './sheet.ts'
import type { Stage } from './stage.ts'

export const strokesOf = (s: Stage, o: SceneObject): CleanStroke[] => o.strokes.map((i) => s.scene.strokes[i]!).filter(Boolean)
/** The strokes that play one of these parts. */
export const playing = (s: Stage, o: SceneObject, ...roles: string[]) => strokesOf(s, o).filter((q) => roles.includes(q.role))

/** Everything an object's strokes pass through. */
export function pointsOf(s: Stage, o: SceneObject): Poly { const p: Poly = []; for (const q of strokesOf(s, o)) for (let i = 0; i < q.pts.length; i += 6) p.push(q.pts[i]!, q.pts[i + 1]!); return p }

const polys = new WeakMap<CleanStroke, Poly | null>()
/** A drawn loop as a cut-out: the visitor's wobble gone, their crooked corners kept. */
export function cutout(q: CleanStroke, much = 0.018): Poly | null {
  const known = polys.get(q)
  if (known !== undefined) return known
  const o = outline(q.pts), b = o && bounds(o), p = o && b && size(o) > 30 ? simplify(o, Math.max(1.2, Math.hypot(b.w, b.h) * much), true) : null
  polys.set(q, p && p.length >= 6 ? p : null)
  return polys.get(q)!
}

const shapes = new WeakMap<SceneObject, Poly>()
/** The one clean outline of a thing, whatever was scribbled: its silhouette, or a skin stretched over its strokes. */
export function shapeOf(s: Stage, o: SceneObject): Poly {
  let p = shapes.get(o)
  if (p) return p
  const own = o.outline && outline(o.outline)
  p = own && size(own) > 20 ? own : hull(pointsOf(s, o))
  if (p.length < 6 || size(p) < 20) { const b = o.box; p = oval(b.x + b.w / 2, b.y + b.h / 2, Math.max(5, b.w / 2), Math.max(5, b.h / 2)) }
  shapes.set(o, p)
  return p
}
/** Lines that run on from one another, end to end, are one line drawn in several goes. The longest comes first. */
export function chained(list: readonly CleanStroke[], gap: number): Poly[] {
  const span = (q: CleanStroke) => Math.max(q.box.w, q.box.h), out: Poly[] = []
  const rest = list.filter((q) => q.thin && q.pts.length >= 4).sort((a, z) => span(z) - span(a) || a.raw[0]! - z.raw[0]!).slice(0, 24).map((q) => ({ p: Array.from(q.pts), shut: q.closed }))
  while (rest.length) {
    const first = rest.shift()!
    let run = first.p
    for (let more = !first.shut; more; ) {
      const n = run.length, hx = run[0]!, hy = run[1]!, tx = run[n - 2]!, ty = run[n - 1]!
      let best = gap, at = -1, how = 0
      for (const [i, { p, shut }] of rest.entries()) if (!shut) { const m = p.length, far = [Math.hypot(tx - p[0]!, ty - p[1]!), Math.hypot(tx - p[m - 2]!, ty - p[m - 1]!), Math.hypot(hx - p[m - 2]!, hy - p[m - 1]!), Math.hypot(hx - p[0]!, hy - p[1]!)]; far.forEach((v, h) => { if (v < best) { best = v; at = i; how = h } }) }
      more = at >= 0
      if (more) { const p = rest.splice(at, 1)[0]!.p; run = how === 0 ? [...run, ...p] : how === 1 ? [...run, ...flipped(p)] : how === 2 ? [...p, ...run] : [...flipped(p), ...run] }
    }
    out.push(run)
  }
  return out
}
/** The outline of a thing that took several lines: an apple and the bite out of it, a stem with two sides. Null when they go round nothing. */
export function joined(list: readonly CleanStroke[], gap = 0.25, much = 0.015): Poly | null {
  const open = list.filter((q) => q.thin && !q.closed && q.pts.length >= 4)
  if (open.length < 2) return null
  const b = bounds(open.flatMap((q) => Array.from(q.pts))), o = outline(chained(open, Math.max(b.w, b.h) * gap)[0]!)
  return o && size(o) > b.w * b.h * 0.3 ? simplify(o, Math.max(1.2, Math.hypot(b.w, b.h) * much), true) : null
}

/**
 * From back to front. What was drawn round other things (a frame, the front of a robot) stands behind them, whichever
 * came first; the smallest are looked at first, so that a face in a frame in a room stays in front of both.
 */
export function stacked(objects: readonly SceneObject[]): SceneObject[] {
  const z = new Map(objects.map((o) => [o, o.z] as const)), room = (o: SceneObject) => o.box.w * o.box.h
  for (const o of objects.filter((q) => q.kind === 'form' && (q.parts.frame || q.outline) && room(q) > 900).sort((a, c) => room(a) - room(c)).slice(-40)) {
    const b = o.box
    let low = z.get(o)!
    for (const q of objects) { const x = q.box.x + q.box.w / 2, y = q.box.y + q.box.h / 2; if (q !== o && x > b.x && x < b.x + b.w && y > b.y && y < b.y + b.h && room(q) < room(o) * 0.9 && (o.parts.frame || inside(o.outline!, x, y))) low = Math.min(low, z.get(q)! - 1e-3) }
    z.set(o, low)
  }
  return [...objects].sort((a, c) => z.get(a)! - z.get(c)!)
}
/** The height of the floor, the shore or the edge of the table, if the visitor drew one. */
export const drawnFloor = (scene: Scene): number | null => { const q = scene.strokes.find((e) => e.role === 'horizon' && e.box.w > 260); return q ? clamp(q.box.y + q.box.h / 2, 120, 770) : null }

/** Its straightened version. */
export const chords = (p: Poly, much = 0.03): Poly => { const b = bounds(p); return simplify(p, Math.max(1.2, Math.hypot(b.w, b.h) * much), true) }

/** Colour of a part: the visitor's crayon where they used one on it, else on the whole thing, else his own choice. */
export function paintOf(s: Stage, o: SceneObject, own: RGB, ...roles: string[]): RGB {
  const parts = roles.length ? playing(s, o, ...roles) : [], c = parts.find((q) => !q.neutral)
  if (c) return s.tint(c.color)
  if (parts.length) return own
  return o.tint ? s.tint(o.tint) : own
}
/** Of a few paints, one that stands clear of whatever lies at this place. */
export function against(s: Stage, x: number, y: number, k: number, paints: string[]): RGB {
  const L = lightness(s.at(x, y)?.color ?? s.cream), list = paints.map((h) => s.c(h)), clear = list.filter((c) => Math.abs(lightness(c) - L) > 0.28)
  return choose(k, 95, clear.length ? clear : list)
}
/** Does this line only run along the edge of what this thing was already given? */
export function hugs(s: Stage, q: CleanStroke, reach: number): boolean {
  const p = q.pts, n = p.length >> 1, m = Math.min(n, 18), near = s.planes.slice(s.begun).filter((f) => f.p.length < 160).slice(0, 90)
  if (Math.max(q.box.w, q.box.h) < 40 || !near.length) return false
  let on = 0
  for (let i = 0; i < m; i++) {
    const at = Math.round((i * (n - 1)) / Math.max(1, m - 1)) * 2, x = p[at]!, y = p[at + 1]!
    if (near.some(({ p: e }) => { for (let j = 0, z = e.length - 2; j < e.length; z = j, j += 2) { const ax = e[z]!, ay = e[z + 1]!, dx = e[j]! - ax, dy = e[j + 1]! - ay, t = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)); if (Math.abs(ax + dx * t - x) < reach && Math.abs(ay + dy * t - y) < reach) return true } return false })) on++
  }
  return on > m * 0.76
}
/** A cloud whose line never came back to where it began: the gap is closed with bumps like its own, not with a cut. */
export function billow(q: CleanStroke): Poly | null {
  const p = simplify(q.pts, 2), n = p.length, x0 = p[n - 2]!, y0 = p[n - 1]!, dx = p[0]! - x0, dy = p[1]! - y0, gap = Math.hypot(dx, dy), S = Math.max(q.box.w, q.box.h)
  if (q.closed || n < 12 || gap < S * 0.2) return null
  const cx = q.box.x + q.box.w / 2, cy = q.box.y + q.box.h / 2, side = (cx - x0) * -dy + (cy - y0) * dx > 0 ? -1 : 1, m = clamp(Math.round(gap / (S * 0.3)), 1, 4), out = [...p]
  for (let i = 0; i < m; i++) for (let j = 1; j < 6; j++) { const t = (i + j / 6) / m, h = Math.sin((Math.PI * j) / 6) * (gap / m) * 0.36; out.push(x0 + dx * t + (-dy / gap) * h * side, y0 + dy * t + (dx / gap) * h * side) }
  return size(out) > S * S * 0.12 ? out : null
}
/** Line weight that suits a thing of this size: 3 to 11 units (research, section 6). */
export const weight = (span: number, k = 1) => clamp(2.2 + span * 0.022, 2.4, 9) * k

export interface Facet {
  k: number
  /** contour width, 0 for none */
  w: number
  steps?: Ladder
  /** where the edge between light and shade runs: through this point, leaning by this much from upright */
  at?: [number, number]
  lean?: number
  dir?: number
  rough?: number
  skin?: number
  /** cut the lower or outer end off in another colour */
  third?: boolean
  /** how far the colour may miss its outline, as a share of the size; 0 keeps it in */
  slip?: number
}

/**
 * The thing once more as one flat dark shape, a step to the side and a little larger, straightened. In his pictures
 * these black neighbours do more than any outline: they push the lit side forward (threedancers1925).
 */
export function echo(s: Stage, p: Poly, k: number, much = 1, color?: RGB): Plane | null {
  const b = bounds(p), S = Math.max(b.w, b.h)
  if (S < 64 || s.scene.imagination < 0.25) return null
  const q = chords(hull(p), 0.055), e = -s.lee, dx = e * S * between(k, 300, 0.09, 0.15) * much, dy = -S * between(k, 301, -0.02, 0.07) * much
  const c = color ?? s.c(chance(k, 302) < 0.55 ? '#211d1c' : chance(k, 303) < 0.6 ? '#1f2f66' : '#4a2a1e')
  const g = s.plane(scaled(moved(q, dx, dy), b.cx + dx, b.cy + dy, 1.04), s.night > 0.5 ? s.c('#5f7fa8') : c, { under: s.c('#7d9f8d'), dir: between(k, 304, 1.2, 1.9), key: key(k, 305), rough: 0.75 })
  if (g) s.ghosts.add(g)
  return g
}

/** What a colour turns into where another plane passes over it: light for dark, dark for light, red for its deeper red. */
export function crossed(s: Stage, c: RGB, k: number): RGB {
  const L = lightness(c), t = chance(k, 401)
  if (L < 0.4) return s.night > 0.5 ? shade(c, 0.14) : t < 0.4 ? s.c('#4f6485') : t < 0.75 ? s.c('#6b4a36') : s.c('#6f7a70')
  if (L > 0.82) return t < 0.4 ? s.c('#b5aec9') : t < 0.7 ? s.c('#a3bccb') : s.c('#e6cf86')
  const st = s.steps(c)
  return t < 0.62 ? st.dark : st.light
}

/**
 * One sheet of colour that runs through the thing and the ground alike. It starts at a line inside the thing (a ridge,
 * a fold, a mast), sticks out on the far side, and whatever it passes over changes.
 */
export function through(s: Stage, k: number, b: Bounds, x: number, from = 0): void {
  const S = Math.max(b.w, b.h)
  if (S < 110 || s.scene.imagination < 0.4) return
  const e = chance(k, 410) < 0.65 ? s.lee : -s.lee, far = e > 0 ? b.x1 : b.x0, out = b.w * between(k, 411, 0.14, 0.3) + 14, top = b.y0 - b.h * between(k, 412, 0.05, 0.16) - 8, low = b.y0 + b.h * between(k, 413, 0.5, 0.74), tilt = between(k, 414, -0.05, 0.05) * b.h, xo = far + e * out
  const p: Poly = [x, top + tilt, xo, top - tilt, xo - e * out * 0.3, low + tilt, x - e * b.w * 0.02, low - tilt], turn = new Map<string, RGB>()
  s.cross(p, from, (q) => {
    if (size(q.p) < 420 && q.b.w < 26) return null
    // one colour turns into one other colour, wherever it is met
    const id = q.color.map((v) => Math.round(v * 40)).join()
    let c = turn.get(id); if (!c) turn.set(id, (c = crossed(s, q.color, key(k, 415, turn.size))))
    return { color: c, under: q.color, dir: q.dir + 0.5, key: key(q.key, 416), rough: Math.min(1, q.rough + 0.12) }
  })
  s.ink([xo, top - tilt, xo - e * out * 0.15, (top + low) / 2, xo - e * out * 0.3, low + tilt], weight(S) * 0.6, { key: key(k, 417), dry: 0.4, taper: 0.2 })
}

/**
 * Cut a shape like a stone: its own colour, a side turned from the light, and sometimes one piece in the colour
 * that plays against it. Returns the shapes laid: [whole, shaded, third].
 */
export function facet(s: Stage, p: Poly, c: RGB, o: Facet): (Plane | null)[] {
  const { k } = o, st = o.steps ?? s.steps(c), [cx, cy] = o.at ?? centre(p), b = bounds(p), lean = o.lean ?? between(k, 1, -0.4, 0.4), dir = o.dir ?? between(k, 2, 0.9, 2.2), rough = o.rough ?? 0.55
  const S = Math.max(b.w, b.h), slip = S > 44 ? S * (o.slip ?? 0.018) * between(k, 7, 0.5, 1.3) : 0
  if (slip > 1) {
    // the colour was laid by feel: on one side it falls short of the line and bare ground shows
    const outer = p, turn_ = between(k, 8, -0.9, 0.9), sx = s.lee * Math.cos(turn_) * slip, sy = Math.sin(turn_) * slip
    if (chance(k, 9) < 0.6) s.plane(p, chance(k, 11) < 0.75 ? s.cream : st.partner, { under: c, dir, key: key(k, 10), rough: 0.8 })
    p = moved(p, sx, sy)
    if (o.w > 0) { const f = laid(s, p, c, o, st, cx + sx, cy + sy, b, dir, rough, lean); s.contour(outer, o.w, key(k, 6)); return f }
  }
  const f = laid(s, p, c, o, st, cx, cy, b, dir, rough, lean)
  if (o.w > 0) s.contour(p, o.w, key(k, 6))
  return f
}

function laid(s: Stage, p: Poly, c: RGB, o: Facet, st: Ladder, cx: number, cy: number, b: Bounds, dir: number, rough: number, lean: number): (Plane | null)[] {
  const { k } = o, all = s.plane(p, c, { under: st.dark, dir, key: key(k, 1), rough, skin: o.skin ?? 0 })
  let dark: Plane | null = null, third: Plane | null = null
  const dx = Math.sin(lean), dy = -Math.cos(lean)
  for (const q of toward(p, cx, cy, dx, dy, cx + s.lee * 999, cy)) dark = s.plane(q, st.dark, { under: c, dir: dir + 0.5, key: key(k, 2), rough: rough + 0.1 })
  if (o.third) {
    // a cut across: what it takes off the lit side turns light, what it takes off the shade turns to the partner colour
    const a = lean + 1.2 + chance(k, 3) * 0.7, y = cy + b.h * between(k, 4, 0.1, 0.24), ex = Math.cos(a - 1.571), ey = Math.sin(a - 1.571)
    for (const q of toward(p, cx, y, ex, ey, cx, y + 999)) for (const r of toward(q, cx, cy, dx, dy, cx - s.lee * 999, cy)) third = s.plane(r, st.light, { under: c, dir: dir - 0.4, key: key(k, 5), rough: rough + 0.15 })
  }
  return [all, dark, third]
}

/** Smooth closed outline through a few points. */
export const round = (p: Poly, sharp?: number[]) => curve(p, true, 6, sharp && new Set(sharp))
/** Long thin things have a direction; give the ends and the half width. */
export function spine(p: Poly) { const a = axis(p), c = Math.cos(a.a) * a.l / 2, s = Math.sin(a.a) * a.l / 2; return { x0: a.cx - c, y0: a.cy - s, x1: a.cx + c, y1: a.cy + s, w: a.w, a } }
