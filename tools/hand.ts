/**
 * The unsteady hand of someone who cannot draw. Used for the doodle the studio opens with and for the
 * drawings that hang in a new gallery, so both are made of the same marks a visitor makes.
 */
import { rng } from '../src/engine/color.ts'
import type { Mark, Tool } from '../src/engine/types.ts'

export interface Pen { c?: number; s?: number; t?: Tool; shake?: number }

/** A point on the soft curve through p1 and p2 (Catmull-Rom). */
const soft = (a: number, b: number, c: number, d: number, t: number) =>
  0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t)

export function sketcher(seed: number, ink = 0x111111) {
  const r = rng(seed)

  /** A mark along the path, a little off everywhere, as with a mouse. */
  function mark(path: number[], { c = ink, s = 5, t = 'pencil', shake = 4 }: Pen): Mark {
    const p: number[] = []
    let ox = 0, oy = 0, vx = 0, vy = 0, press = 0.5
    for (let i = 0; i < path.length; i += 2) {
      vx = vx * 0.82 + (r() - 0.5) * shake * 0.42
      vy = vy * 0.82 + (r() - 0.5) * shake * 0.42
      ox = ox * 0.94 + vx
      oy = oy * 0.94 + vy
      press += (0.5 - press) * 0.1 + (r() - 0.5) * 0.05
      p.push(Math.round((path[i]! + ox) * 4) / 4, Math.round((path[i + 1]! + oy) * 4) / 4, Math.round(press * 100) / 100)
    }
    return { t, c, s, o: 1, p }
  }

  /** From point to point in straight moves. */
  function line(pts: number[], pen: Pen = {}): Mark {
    const path = [pts[0]!, pts[1]!]
    for (let i = 0; i + 3 < pts.length; i += 2) {
      const [x0, y0, x1, y1] = [pts[i]!, pts[i + 1]!, pts[i + 2]!, pts[i + 3]!], n = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0) / 8))
      for (let k = 1; k <= n; k++) path.push(x0 + ((x1 - x0) * k) / n, y0 + ((y1 - y0) * k) / n)
    }
    return mark(path, pen)
  }

  /** Through the points in one soft movement. */
  function curve(pts: number[], pen: Pen = {}): Mark {
    const at = (i: number) => { const k = Math.max(0, Math.min(pts.length / 2 - 1, i)) * 2; return [pts[k]!, pts[k + 1]!] as const }
    const path = [pts[0]!, pts[1]!]
    for (let i = 0; i < pts.length / 2 - 1; i++) {
      const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)], n = Math.max(2, Math.round(Math.hypot(c[0] - b[0], c[1] - b[1]) / 8))
      for (let k = 1; k <= n; k++) path.push(soft(a[0], b[0], c[0], d[0], k / n), soft(a[1], b[1], c[1], d[1], k / n))
    }
    return mark(path, pen)
  }

  /** Round and a bit further, so that the ends cross instead of meeting. */
  function oval(cx: number, cy: number, rx: number, ry = rx, pen: Pen = {}, from = -1.6 + (r() - 0.5) * 0.6, turn = 6.28 + 0.12 + r() * 0.3): Mark {
    const n = Math.max(10, Math.round((Math.max(rx, ry) * Math.abs(turn)) / 8)), path: number[] = [], lean = (r() - 0.5) * 0.12
    for (let i = 0; i <= n; i++) {
      const a = from + (turn * i) / n, k = 1 + lean * Math.sin(a * 2) + (0.04 * i) / n
      path.push(cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k)
    }
    return mark(path, pen)
  }

  /** Two strokes crossing, the way most people draw a star far away. */
  const twinkle = (x: number, y: number, k: number, pen: Pen = {}): Mark[] => [line([x - k, y, x + k, y + 1], { shake: 1.5, ...pen }), line([x, y - k, x + 1, y + k], { shake: 1.5, ...pen })]

  /** Short strokes around something round. */
  const rays = (x: number, y: number, a: number, b: number, n = 9, pen: Pen = {}): Mark[] =>
    Array.from({ length: n }, (_, i) => { const t = (i / n) * 6.283 + 0.2 + (r() - 0.5) * 0.16, k = 0.9 + r() * 0.25; return line([x + Math.cos(t) * a, y + Math.sin(t) * a, x + Math.cos(t) * b * k, y + Math.sin(t) * b * k], { shake: 2, ...pen }) })

  /** A wavy line. */
  const wave = (x0: number, y: number, x1: number, h = 10, step = 60, pen: Pen = {}): Mark => {
    const pts: number[] = []
    for (let x = x0, k = 0; x <= x1; x += step / 2, k++) pts.push(x, y + (k % 2 ? -h : h) * (0.7 + r() * 0.6))
    return curve(pts, pen)
  }

  /** Head, body, arms, legs. `arms` is how high the hands go: -1 hanging, 0 out, 1 up. */
  function person(x: number, foot: number, h: number, o: { arms?: number; dress?: boolean; hair?: boolean; face?: boolean; hat?: boolean; pen?: Pen } = {}): Mark[] {
    const pen = o.pen ?? {}, u = h / 100, top = foot - h, head = 13 * u, neck = top + head * 2, hip = foot - 36 * u, arm = neck + 9 * u, out: Mark[] = []
    out.push(oval(x, top + head, head, head * 1.08, pen))
    if (o.face) out.push(line([x - 5 * u, top + 11 * u, x - 4.6 * u, top + 13 * u], { ...pen, shake: 1 }), line([x + 5 * u, top + 11 * u, x + 5 * u, top + 13.2 * u], { ...pen, shake: 1 }), curve([x - 6 * u, top + 17 * u, x, top + 20.5 * u, x + 6.4 * u, top + 16.6 * u], { ...pen, shake: 1.5 }))
    if (o.hair) out.push(curve([x - head * 0.8, top + 6 * u, x - head * 1.35, top + 18 * u, x - head * 1.25, neck + 8 * u], pen), curve([x + head * 0.8, top + 6 * u, x + head * 1.4, top + 18 * u, x + head * 1.2, neck + 8 * u], pen))
    if (o.hat) out.push(line([x - head * 1.5, top + 4 * u, x + head * 1.5, top + 3 * u], pen), line([x - head * 0.8, top + 3 * u, x - head * 0.7, top - 9 * u, x + head * 0.75, top - 9 * u, x + head * 0.8, top + 3 * u], pen))
    if (o.dress) out.push(line([x, neck, x - 16 * u, hip + 9 * u, x + 16 * u, hip + 10 * u, x + 1, neck + 1], pen))
    else out.push(line([x, neck, x + 1, hip], pen))
    const lift = (o.arms ?? -0.4) * 20 * u, legs = o.dress ? 7 : 3, hem = o.dress ? hip + 9 * u : hip
    out.push(line([x - 24 * u, arm - lift + 4 * u, x, arm, x + 24 * u, arm - lift + 2 * u], pen))
    out.push(line([x - (o.dress ? legs : 0) * u, hem, x - 13 * u, foot], pen), line([x + (o.dress ? legs : 0) * u, hem, x + 13 * u, foot], pen))
    return out
  }

  /** Walls, a roof with an overhang, a door and a window. */
  function house(x: number, ground: number, w: number, h: number, o: { pen?: Pen; roof?: Pen; window?: boolean; chimney?: boolean } = {}): Mark[] {
    const pen = o.pen ?? {}, y = ground - h, out = [
      line([x, ground, x + 1, y, x + w, y + 2, x + w - 1, ground], pen),
      line([x - w * 0.12, y + 4, x + w * 0.5, y - h * 0.72, x + w * 1.13, y + 3, x - w * 0.1, y + 5], o.roof ?? pen),
      line([x + w * 0.56, ground, x + w * 0.56, ground - h * 0.52, x + w * 0.8, ground - h * 0.53, x + w * 0.81, ground], pen),
    ]
    if (o.window !== false) out.push(line([x + w * 0.16, y + h * 0.26, x + w * 0.4, y + h * 0.25, x + w * 0.41, y + h * 0.56, x + w * 0.16, y + h * 0.57, x + w * 0.16, y + h * 0.24], { ...pen, shake: 2 }))
    if (o.chimney) out.push(line([x + w * 0.76, y - h * 0.38, x + w * 0.76, y - h * 0.8, x + w * 0.9, y - h * 0.8, x + w * 0.9, y - h * 0.22], { ...pen, shake: 2 }))
    return out
  }

  /** A trunk and a cloud of leaves. */
  const tree = (x: number, ground: number, h: number, o: { trunk?: Pen; crown?: Pen } = {}): Mark[] => {
    const k = h * 0.3, cy = ground - h + k, pts: number[] = []
    for (let i = 0; i <= 9; i++) { const a = -1.6 + (i / 9) * 6.5, m = 1 + (i % 2 ? 0.13 : -0.08); pts.push(x + Math.cos(a) * k * 1.12 * m, cy + Math.sin(a) * k * m) }
    return [line([x - h * 0.05, ground, x - h * 0.035, cy + k * 0.86], o.trunk ?? {}), line([x + h * 0.05, ground + 2, x + h * 0.035, cy + k * 0.88], o.trunk ?? {}), curve(pts, o.crown ?? {})]
  }

  return { r, line, curve, oval, twinkle, rays, wave, person, house, tree }
}
