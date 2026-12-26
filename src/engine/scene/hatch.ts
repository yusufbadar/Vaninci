/**
 * Colouring in. Who has no bucket at hand goes to and fro with the crayon and means the same by it: this area has that
 * colour. To us such a scribble is no line but the ground it covers.
 */
import { covered, type Flood } from '../flood.ts'
import type { Mark } from '../types.ts'

export interface Wash extends Flood {
  /** long runs side by side: hardly anybody draws a thing like that. Loops and zigzags may as well be wool, a bush, grass or teeth. */
  even: boolean
  /** upright runs in a long row with air between them: blades of grass, if they are green */
  blades: boolean
}

const seen = new WeakMap<Mark, Wash | null>()

/** The ground a finished stroke covers if it goes to and fro all over it, or null for any other line. */
export function washOf(m: Mark): Wash | null {
  let w = seen.get(m)
  if (w === undefined) seen.set(m, (w = scribble(m)))
  return w
}

function scribble(m: Mark): Wash | null {
  const p = m.p, n = Math.floor(p.length / 3)
  let L = 0, C = 0, S = 0
  // with angles doubled a run to the left counts as the same direction as a run to the right
  for (let i = 1; i < n; i++) {
    const dx = p[i * 3]! - p[i * 3 - 3]!, dy = p[i * 3 + 1]! - p[i * 3 - 2]!, d = Math.hypot(dx, dy)
    if (d > 0) { L += d; C += (dx * dx - dy * dy) / d; S += (2 * dx * dy) / d }
  }
  if (L < 160) return null
  const a = Math.atan2(S, C) / 2, c = Math.cos(a), s = Math.sin(a), along = new Float64Array(n)
  let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity, start = 0, last = 0
  for (let i = 0; i < n; i++) {
    const x = p[i * 3]!, y = p[i * 3 + 1]!, u = x * c + y * s, v = y * c - x * s
    if (!i) start = v
    last = v
    along[i] = u
    if (u < u0) u0 = u
    if (u > u1) u1 = u
    if (v < v0) v0 = v
    if (v > v1) v1 = v
  }
  const U = u1 - u0, V = v1 - v0
  if (L < 3 * Math.hypot(U, V) || Math.min(U, V) < 14) return null
  // how often it turns back; the runs into the corner of a roof are short
  const h = Math.max(5, 0.1 * U)
  let runs = 1, way = 0, far = along[0]!
  for (let i = 1; i < n; i++) {
    const u = along[i]!
    if (way >= 0 ? u > far : u < far) far = u
    else if (Math.abs(u - far) > h) { if (way) runs++; way = u > far ? 1 : -1; far = u }
    if (!way && Math.abs(u - along[0]!) > h) way = u > along[0]! ? 1 : -1
  }
  const apart = V / runs, long = L / runs, straight = Math.hypot(C, S) / L, even = straight > 0.72 && ((runs > 5 && apart < 0.24 * long) || (runs > 3 && apart < 0.12 * long && Math.abs(last - start) > 0.6 * V)), zigzag = straight > 0.5 && runs > 4 && apart < 0.6 * long && L > 7 * Math.sqrt(U * V)
  if (!even && !zigzag && L < 8 * Math.sqrt(U * V)) return null
  const f = covered(m, Math.max(12, Math.min(60, (even || zigzag ? 2.4 * apart : (2.4 * U * V) / L) + m.s)))
  return f.paths.length ? { ...f, even, blades: Math.abs(s) > 0.8 && V > 2 * U && apart > 2 * m.s } : null
}
