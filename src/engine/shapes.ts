/** Path builders. Everything returns a Float32Array of x,y pairs in board units. */
import type { Box, Mark, Path } from './types.ts'

export const path = (pts: ArrayLike<number>): Path => new Float32Array(pts)

export function circle(cx: number, cy: number, r: number, n = 48): Path { return ellipse(cx, cy, r, r, 0, n) }

export function ellipse(cx: number, cy: number, rx: number, ry: number, rot = 0, n = 48): Path {
  const out = new Float32Array(n * 2), c = Math.cos(rot), s = Math.sin(rot)
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2, x = Math.cos(a) * rx, y = Math.sin(a) * ry
    out[i * 2] = cx + x * c - y * s
    out[i * 2 + 1] = cy + x * s + y * c
  }
  return out
}

export const rect = (x: number, y: number, w: number, h: number): Path => path([x, y, x + w, y, x + w, y + h, x, y + h])

export function box(p: ArrayLike<number>): Box {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
  for (let i = 0; i < p.length; i += 2) {
    const x = p[i]!, y = p[i + 1]!
    if (x < x0) x0 = x
    if (x > x1) x1 = x
    if (y < y0) y0 = y
    if (y > y1) y1 = y
  }
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }
}

export const length = (p: Path): number => {
  let l = 0
  for (let i = 2; i < p.length; i += 2) l += Math.hypot(p[i]! - p[i - 2]!, p[i + 1]! - p[i - 1]!)
  return l
}

/** Even spacing along a path; keeps both ends. */
export function resample(p: Path, step: number, closed = false): Path {
  const src = closed ? path([...p, p[0]!, p[1]!]) : p
  const total = length(src)
  const n = Math.max(2, Math.round(total / step) + 1)
  const out = new Float32Array(n * 2)
  out[0] = src[0]!
  out[1] = src[1]!
  let i = 2, acc = 0, k = 1
  const gap = total / (n - 1)
  let px = src[0]!, py = src[1]!
  while (k < n - 1 && i < src.length) {
    const x = src[i]!, y = src[i + 1]!, d = Math.hypot(x - px, y - py)
    if (acc + d >= gap && d > 0) {
      const t = (gap - acc) / d
      px += (x - px) * t
      py += (y - py) * t
      out[k * 2] = px
      out[k * 2 + 1] = py
      k++
      acc = 0
    } else { acc += d; px = x; py = y; i += 2 }
  }
  while (k < n) { out[k * 2] = src[src.length - 2]!; out[k * 2 + 1] = src[src.length - 1]!; k++ }
  return out
}

/** Catmull-Rom through the given points. */
export function curve(p: ArrayLike<number>, closed = false, per = 8): Path {
  const n = p.length / 2, out: number[] = []
  const at = (i: number, k: number) => (closed ? p[(((i % n) + n) % n) * 2 + k]! : p[Math.min(n - 1, Math.max(0, i)) * 2 + k]!)
  const segs = closed ? n : n - 1
  for (let i = 0; i < segs; i++) {
    for (let j = 0; j < per; j++) {
      const t = j / per, t2 = t * t, t3 = t2 * t
      for (let k = 0; k < 2; k++) {
        const a = at(i - 1, k), b = at(i, k), c = at(i + 1, k), d = at(i + 2, k)
        out.push(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (3 * b - a - 3 * c + d) * t3))
      }
    }
  }
  if (!closed) out.push(p[(n - 1) * 2]!, p[(n - 1) * 2 + 1]!)
  return path(out)
}

/** Close an open contour's array so a line drawn along it meets its start. */
export const loop = (p: Path): Path => { const out = new Float32Array(p.length + 2); out.set(p); out[p.length] = p[0]!; out[p.length + 1] = p[1]!; return out }

/**
 * The path a mark draws, whatever tool made it. Shape tools store only where the drag began and ended;
 * the board, the bucket fill and the painter all turn that into the same outline here.
 * A closed outline does not repeat its first point.
 */
export function markPath(m: Mark): { pts: Path; closed: boolean } {
  const n = Math.floor(m.p.length / 3)
  if (n >= 2 && (m.t === 'rect' || m.t === 'ellipse' || m.t === 'triangle' || m.t === 'star')) {
    const ax = m.p[0]!, ay = m.p[1]!, bx = m.p[(n - 1) * 3]!, by = m.p[(n - 1) * 3 + 1]!
    const x = Math.min(ax, bx), y = Math.min(ay, by), w = Math.max(1, Math.abs(bx - ax)), h = Math.max(1, Math.abs(by - ay))
    if (m.t === 'rect') return { pts: rect(x, y, w, h), closed: true }
    if (m.t === 'ellipse') return { pts: ellipse(x + w / 2, y + h / 2, h / 2, w / 2, -Math.PI / 2, 56), closed: true }
    if (m.t === 'triangle') return { pts: path([x + w / 2, y, x + w, y + h, x, y + h]), closed: true }
    const out: number[] = []
    // a five-pointed star, stretched so that its points touch the dragged box
    for (let i = 0; i < 10; i++) {
      const a = (i * Math.PI) / 5, r = i % 2 ? 0.42 : 1
      out.push(x + (w * (Math.sin(a) * r / 0.95106 + 1)) / 2, y + (h * (1 - Math.cos(a) * r)) / 1.80902)
    }
    return { pts: path(out), closed: true }
  }
  const pts = new Float32Array(n * 2)
  for (let i = 0; i < n; i++) { pts[i * 2] = m.p[i * 3]!; pts[i * 2 + 1] = m.p[i * 3 + 1]! }
  return { pts, closed: false }
}

/** The same mark on the other side of the board, for drawing with the mirror on. */
export const mirrored = (m: Mark): Mark => ({ ...m, p: m.p.map((v, i) => (i % 3 ? v : 1000 - v)) })
