/**
 * Where a thing and its ground share one paint. In his canvases of 1921 a field of the wall runs into a man and out again,
 * and along that stretch nobody drew an edge: the eye finishes it. Two such gates stand open in everything large under the
 * sky, one for the air on the side of the light and one for the land on the other.
 */
import type { Kind, RGB, SceneObject } from '../../types.ts'
import { type Poly, between, bounds, inside, key, size } from './geom.ts'
import type { Plane, PlaneOptions, Stripe } from './sheet.ts'
import { type Stage, lightness, shade, toLab } from './stage.ts'
import { shapeOf } from './cuts.ts'

const far = (a: RGB, b: RGB) => { const p = toLab(a), q = toLab(b); return Math.hypot(p[0] - q[0], 1.6 * (p[1] - q[1]), 1.6 * (p[2] - q[2])) }
interface Gate { p: Poly; field: Plane }
/** People and animals stay whole: they have to be counted across a room. */
const LOFTY = new Set<Kind>(['airplane', 'balloon', 'butterfly', 'bird']), OPEN = new Set<Kind>(['house', 'castle', 'tree', 'conifer', 'car', 'boat', 'flower', 'mushroom', 'umbrella', 'bridge', 'airplane', 'balloon', 'butterfly'])

/** `ground`: how many planes were there before the first thing. */
export function gatesOf(s: Stage, o: SceneObject, ground: number): Gate[] {
  // (of a tree only the crown counts: a trunk is too narrow to be shared)
  const c = o.kind === 'tree' ? o.parts.crown : undefined, b = c && c.length > 3 ? bounds([c[0]! - c[2]!, c[1]! - c[3]!, c[0]! + c[2]!, c[1]! + c[3]!]) : bounds(shapeOf(s, o)), S = Math.max(b.w, b.h), k = key(s.keyOf(o), 720), e = -s.lee, X = (t: number) => (e > 0 ? b.x1 - b.w * t : b.x0 + b.w * t), Y = (t: number) => b.y0 + b.h * t
  if (!OPEN.has(o.kind) || S < 105 || Math.min(b.w, b.h) < 40 || s.scene.imagination < 0.35) return []
  const out: Gate[] = [], add = (g: Poly, x: number, y: number) => { const field = s.at(x, y, ground); if (field) out.push({ p: g, field }) }
  const a = between(k, 1, 0.30, 0.46), z = a + between(k, 2, -0.16, 0.10), v = between(k, 3, 0.56, 0.80), far = 70 / b.w
  // (battlements are what a castle is known by)
  const top = o.kind === 'castle' ? Y(0.34) : Y(0) - 70
  add([X(-far), top, X(a), top, X(z), Y(v), X(-far), Y(v + between(k, 4, -0.14, 0.08))], X(0) + e * 9, Y(0.36))
  const g = between(k, 5, 0.52, 0.70), d = g + between(k, 6, -0.12, 0.14), u = between(k, 7, 0.60, 0.76)
  add([X(1 + far), Y(u + between(k, 8, -0.10, 0.06)), X(1 + far), Y(1) + 70, X(d), Y(1) + 70, X(g), Y(u)], X(1) - e * 11, Y(LOFTY.has(o.kind) ? 0.7 : 0.88))
  return out
}

/** Let the fields run in: `lines` is how many lines there were before the thing was painted. */
export function open(s: Stage, gates: readonly Gate[], lines: number) {
  if (!gates.length) return
  // (where a thing has the colour of its ground already, the line is all there is of it)
  const main = s.planes.slice(s.begun).filter((q) => !s.ghosts.has(q)).sort((p, q) => size(q.p) - size(p.p))[0], clear = gates.filter((g) => main && far(main.color, g.field.color) > 0.12)
  const own = new Set(s.planes.slice(s.begun).filter((q) => !s.ghosts.has(q))), body = [...own].reduce((a, q) => Math.max(a, size(q.p)), 0)
  if (!own.size) return
  // its edge is left out there. (An edge is a line with the thing on one side of it and none of it on the other.)
  // (And a line between two parts that both take on the field, eaves between roof and wall, runs a little way in and stops: it would hang in the air.)
  const takes = (q: Plane) => !s.signs.has(q) && size(q.p) >= body * 0.05, deep = (p: Poly, x: number, y: number) => { let m = 1e9; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) { const ux = p[i]! - p[j]!, uy = p[i + 1]! - p[j + 1]!, t = Math.max(0, Math.min(1, ((x - p[j]!) * ux + (y - p[j + 1]!) * uy) / (ux * ux + uy * uy || 1))); m = Math.min(m, Math.hypot(x - p[j]! - ux * t, y - p[j + 1]! - uy * t)) } return m }
  const ends = (g: Gate, a: Plane | null, b: Plane | null, x: number, y: number) => !a || !b || !own.has(a) || !own.has(b) || (a !== b && takes(a) && takes(b) && lightness(a.color) < 0.44 === lightness(b.color) < 0.44 && deep(g.p, x, y) > 15)
  const fresh = s.lines.splice(lines)
  for (const l of fresh) {
    if (l.on || l.color || l.p.length < 4) { s.lines.push(l); continue }
    const p = l.closed ? [...l.p, l.p[0]!, l.p[1]!] : l.p, d = l.width / 2 + 5
    let run: Poly = [], hid = false
    const flush = () => { if (run.length >= 4) { const q = bounds(run); if (Math.max(q.w, q.h) > 12) s.lines.push({ ...l, p: run, from: undefined, closed: false, key: l.key + s.lines.length, taper: Math.max(l.taper, 0.3) } as Stripe) } run = [] }
    for (let i = 0; i + 3 < p.length; i += 2) {
      const x0 = p[i]!, y0 = p[i + 1]!, dx = p[i + 2]! - x0, dy = p[i + 3]! - y0, L = Math.hypot(dx, dy) || 1, n = Math.max(1, Math.ceil(L / 8)), nx = (-dy / L) * d, ny = (dx / L) * d
      for (let j = 0; j < n; j++) {
        const t = (j + 0.5) / n, x = x0 + dx * t, y = y0 + dy * t, off = clear.some((g) => inside(g.p, x, y) && ends(g, s.at(x + nx, y + ny), s.at(x - nx, y - ny), x, y))
        if (off) { hid = true; flush(); continue }
        if (!run.length) run.push(x0 + (dx * j) / n, y0 + (dy * j) / n)
        run.push(x0 + (dx * (j + 1)) / n, y0 + (dy * (j + 1)) / n)
      }
    }
    if (hid) flush(); else s.lines.push(l)
  }
  // and the colour on both sides of it is one colour
  for (const { p, field } of gates) {
    const L = lightness(field.color), f = (much: number): PlaneOptions & { color: Plane['color'] } => ({ color: much ? shade(field.color, much) : field.color, color2: field.color2 && (much ? shade(field.color2, much) : field.color2), grad: field.grad, dir: field.dir, rough: field.rough, skin: field.skin, under: field.under })
    s.cross(p, s.begun, (q) => {
      if (s.ghosts.has(q)) return f(0)
      if (s.signs.has(q) || size(q.p) < body * 0.05) return null
      const l = lightness(q.color)
      return { ...f(l < 0.44 ? (L > 0.5 ? -0.17 : 0.12) : 0), key: key(q.key, 721) }
    })
  }
}
