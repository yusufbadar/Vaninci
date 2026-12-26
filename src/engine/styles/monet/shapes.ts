/** Small questions about the regions of a composition. */
import { mix } from '../../color.ts'
import type { Fill, Path, RGB } from '../../types.ts'

export type Four = [number, number, number, number]

export const boxOf = (f: Pick<Fill, 'paths'>): Four => {
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9
  for (const p of f.paths) for (let i = 0; i < p.length; i += 2) { x0 = Math.min(x0, p[i]!); x1 = Math.max(x1, p[i]!); y0 = Math.min(y0, p[i + 1]!); y1 = Math.max(y1, p[i + 1]!) }
  return [x0, y0, x1, y1]
}

/** Does it run from side to side and down to our feet? */
export const spans = (f: Fill) => { if (!f.paths.length) return true; const [x0, , x1, y1] = boxOf(f); return x0 <= 0 && x1 >= 1000 && y1 >= 800 }

export function within(p: Path, x: number, y: number): boolean {
  let odd = false
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) if (p[i + 1]! > y !== p[j + 1]! > y && x < ((p[j]! - p[i]!) * (y - p[i + 1]!)) / (p[j + 1]! - p[i + 1]!) + p[i]!) odd = !odd
  return odd
}

/** Which of five spots lie in it, as bits: the one asked for (1) and those `d` to its left, right, above and below. One walk round the outline instead of five. */
function five(p: Path, x: number, y: number, d: number): number {
  let bits = 0
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
    const ax = p[i]!, ay = p[i + 1]!, bx = p[j]!, by = p[j + 1]!
    if (ay > y !== by > y) { const c = ((bx - ax) * (y - ay)) / (by - ay) + ax; if (x < c) bits ^= 1; if (x - d < c) bits ^= 2; if (x + d < c) bits ^= 4 }
    if (ay > y - d !== by > y - d && x < ((bx - ax) * (y - d - ay)) / (by - ay) + ax) bits ^= 8
    if (ay > y + d !== by > y + d && x < ((bx - ax) * (y + d - ay)) / (by - ay) + ax) bits ^= 16
  }
  return bits
}
export const amid = (p: Path, x: number, y: number, d: number) => five(p, x, y, d) === 31
export const around = (p: Path, x: number, y: number, d: number) => five(p, x, y, d) !== 0
/** around it, but not amid it */
export const onRim = (p: Path, x: number, y: number, d: number) => { const bits = five(p, x, y, d); return bits !== 0 && bits !== 31 }

/** how thick a shape is: a letter comes to 39 at most, a body to 78 and more */
export const girth = (p: Path) => { let a = 0, r = 0; for (let q = 0, w = p.length - 2; q < p.length; w = q, q += 2) { a += p[w]! * p[q + 1]! - p[q]! * p[w + 1]!; r += Math.hypot(p[q]! - p[w]!, p[q + 1]! - p[w + 1]!) } return Math.abs(a) / Math.max(r, 1) }

/** The upper edge of a region at x. */
export const edgeOf = (f: Fill) => (x: number) => {
  let y = 1e9
  for (const p of f.paths) for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) { const a = p[j]!, b = p[i]!; if (a !== b && Math.min(a, b) <= x && x <= Math.max(a, b)) y = Math.min(y, p[j + 1]! + ((p[i + 1]! - p[j + 1]!) * (x - a)) / (b - a)) }
  return y > 1e8 ? 480 : y
}

/** The colour of a region at one spot. */
export function paintAt(f: Fill, x: number, y: number): RGB {
  if (!f.color2 || !f.grad) return f.color
  const [a, b, c, d] = f.grad, u = f.radial ? (Math.hypot(x - a, y - b) - c) / (d - c || 1) : ((x - a) * (c - a) + (y - b) * (d - b)) / ((c - a) ** 2 + (d - b) ** 2 || 1)
  return mix(f.color, f.color2, Math.max(0, Math.min(1, u)))
}
