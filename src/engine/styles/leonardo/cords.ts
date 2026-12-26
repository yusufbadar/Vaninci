/**
 * Cords in oil. An outline is left out there (sfumato has none), but the string of a balloon and the cable of a bridge are drawn
 * by the engine as outlines too, and they are things. Here they are told apart: a cord has two ends and runs along no edge.
 */
import type { Fill, Kind, Line, Scene } from '../../types.ts'
import type { Dressed } from './dress.ts'

export interface Cord { pts: Float32Array; w: number; color: Fill['color']; /** hemp, not steel */ string: boolean }
const HANG = new Set<Kind | undefined>(['balloon', 'bridge'])

export function cordsOf(scene: Scene, lines: readonly Line[], fills: readonly Fill[], stand: readonly Dressed[]): Cord[] {
  return lines.flatMap((l) => {
    const kind = scene.objects[l.object ?? -1]?.kind, p = l.pts, n = p.length / 2
    if (l.role !== 'contour' || !HANG.has(kind) || n < 3 || Math.hypot(p[0]! - p[n * 2 - 2]!, p[1]! - p[n * 2 - 1]!) < 12) return []
    const edges = fills.flatMap((f) => (f.object === l.object ? f.paths : [])); let off = 0
    for (let i = 0; i < n; i++) if (edges.every((e) => away(e, p[i * 2]!, p[i * 2 + 1]!) > 3)) off++
    if (off < n * 0.4) return []
    const string = kind === 'balloon', pts = Float32Array.from(p)
    if (string) held(pts, stand)
    return [{ pts, w: string ? Math.min(1.7, Math.max(1.15, l.width * 0.45)) : l.width * 0.42, color: l.color, string }]
  })
}

/** Somebody dressed by Leonardo stands like a man, so the hand hangs elsewhere than the drawn one: the loose end follows it, the knot stays. */
function held(p: Float32Array, stand: readonly Dressed[]) {
  const n = p.length / 2 - 1, x = p[n * 2]!, y = p[n * 2 + 1]!; let best = Infinity, dx = 0, dy = 0
  for (const { b } of stand) for (const { h } of b.arms) {
    const [hx, hy] = h.at(0.42, 0), d = Math.min(Math.hypot(hx - x, hy - y), ...b.q.arms.map(([, end]) => Math.hypot(end[0] - x, end[1] - y) + 0.3 * Math.hypot(hx - end[0], hy - end[1])))
    if (d < b.T * 0.24 && d < best) { best = d; dx = hx - x; dy = hy - y }
  }
  for (let i = 0; i <= n; i++) { const t = (i / n) ** 2; p[i * 2]! += dx * t; p[i * 2 + 1]! += dy * t }
}

/** How far a place is from a closed outline. */
function away(e: ArrayLike<number>, x: number, y: number): number {
  let d = Infinity
  for (let i = 0, m = e.length; i < m; i += 2) {
    const j = (i + 2) % m, ax = e[i]!, ay = e[i + 1]!, bx = e[j]! - ax, by = e[j + 1]! - ay, t = Math.min(1, Math.max(0, ((x - ax) * bx + (y - ay) * by) / (bx * bx + by * by || 1)))
    d = Math.min(d, Math.hypot(x - ax - bx * t, y - ay - by * t))
  }
  return d
}
