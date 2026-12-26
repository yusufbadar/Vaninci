/**
 * The head of an animal in red chalk, seen from the front. He models it as he does a human head: brow, sockets, the bridge of the
 * nose, cheekbones and muzzle are forms that turn, dark at the eyes, at the nose and under the chin, while the forehead stays paper.
 * Fur is nothing but short strokes that run out over an edge that is hardly drawn.
 */
import { type Fill, type Line, type Path, type RGB, type Scene } from '../../types.ts'
import { curve } from '../../shapes.ts'
import { mix, rng } from '../../color.ts'
import { type Cut, type P, type Shaped, boxOf, holds, lerp, ramp } from './clay.ts'

const SANGUINE: RGB = [0.29, 0.18, 0.11]

interface Front { object: number; rim: Path; /** as the builders had it */ was: Path; x: number; y: number; rx: number; ry: number; eyes: readonly [Eye, Eye]; nose: P }
interface Eye { x: number; y: number; w: number; h: number }
export interface Coat { fills: Shaped[]; cuts: Cut[]; lines: Line[]; /** the outline of the head, nearly given up where the fur stands */ soft(l: Line): Line }

const eyeOf = (f: Fill): Eye | null => { if (f.flow?.mode !== 'swirl' || (f.detail ?? 0) < 1 || f.paths.length !== 1) return null; const b = boxOf(f.paths[0]!); return { x: b.x + b.w / 2, y: b.y + b.h / 2, w: b.w, h: b.h } }

/** Two eyes side by side, and the body that holds them both. */
function frontOf(fills: readonly Shaped[], object: number): Front | null {
  const own = fills.filter((f) => f.object === object && f.paths.length === 1), eyes = own.flatMap((f) => eyeOf(f) ?? []).sort((a, b) => a.x - b.x), a = eyes[0], b = eyes[eyes.length - 1]
  if (eyes.length !== 2 || !a || !b) return null
  const gap = b.x - a.x
  if (gap < 34 || Math.abs(a.y - b.y) > gap * 0.4) return null
  const head = own.filter((f) => { const q = boxOf(f.paths[0]!); return !!f.bulge && q.w < gap * 4.4 && q.w > gap * 1.5 && q.h > gap * 1.1 && q.h < gap * 4.4 && holds(f.paths[0]!, a.x, a.y) && holds(f.paths[0]!, b.x, b.y) }).map((f) => ({ f, q: boxOf(f.paths[0]!) })).sort((m, n) => n.q.w * n.q.h - m.q.w * m.q.h)[0]
  if (!head || Math.min(head.q.w, head.q.h) < 92) return null
  const { q } = head, y = Math.max(a.y, b.y), nose = own.filter((f) => (f.bulge ?? 0) >= 0.9 && (f.detail ?? 0) >= 1).map((f) => boxOf(f.paths[0]!)).find((n) => n.w < gap && n.y + n.h > y && n.x < b.x && n.x + n.w > a.x)
  return { object, rim: head.f.paths[0]!, was: head.f.paths[0]!, x: q.x + q.w / 2, y: q.y + q.h / 2, rx: q.w / 2, ry: q.h / 2, eyes: [a, b], nose: nose ? [nose.x + nose.w / 2, nose.y + nose.h / 2] : [(a.x + b.x) / 2, lerp(y, q.y + q.h, 0.5)] }
}

/** Where a ray from the middle leaves the head; `a` runs from the side (0) down to the chin (a right angle). */
function edge(q: Front, side: number, a: number): P {
  const dx = side * Math.cos(a), dy = Math.sin(a), p = q.rim
  let best = 0
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
    const x0 = p[j]! - q.x, y0 = p[j + 1]! - q.y, x1 = p[i]! - q.x - x0, y1 = p[i + 1]! - q.y - y0, d = dx * y1 - dy * x1
    if (Math.abs(d) < 1e-6) continue
    const t = (x0 * y1 - y0 * x1) / d, u = (x0 * dy - y0 * dx) / d
    if (u >= 0 && u <= 1 && t > best) best = t
  }
  return [q.x + dx * best, q.y + dy * best]
}

/** The head without the tufts that stand out of its outline: they are drawn, not cut out. The same path if there are none. */
function round(q: Front): Path {
  const n = 120, at = (k: number) => ((k % n) + n) % n, reach = Array.from({ length: n }, (_, k) => { const a = (k / n) * Math.PI * 2, e = edge(q, Math.cos(a) < 0 ? -1 : 1, Math.asin(Math.sin(a))); return Math.hypot(e[0] - q.x, e[1] - q.y) })
  const over = (v: number[], w: number, f: (...x: number[]) => number) => v.map((_, k) => f(...Array.from({ length: 2 * w + 1 }, (_, j) => v[at(k + j - w)]!)))
  const open = over(over(reach, 5, Math.min), 5, Math.max), even = over(open, 4, (...x) => x.reduce((a, b) => a + b, 0) / x.length)
  if (Math.max(...reach.map((v, k) => (v - open[k]!) / v)) < 0.022) return q.rim
  // only where cheeks are; crown and forehead stay as they were drawn
  return Float32Array.from(even.flatMap((v, k) => { const a = (k / n) * Math.PI * 2, d = lerp(reach[k]!, v, ramp(-0.45, -0.1, Math.sin(a))); return [q.x + Math.cos(a) * d, q.y + Math.sin(a) * d] }))
}

const stroke = (object: number, pts: number[], width: number, alpha: number, late = 0.35): Line => {
  const p = curve(pts, false, 4), n = p.length / 2
  return { pts: p, press: Float32Array.from({ length: n }, (_, k) => { const t = k / (n - 1); return ramp(0, 0.25, t) * lerp(1, late, t) }), width, alpha, color: SANGUINE, role: 'detail', object }
}

function strokes(q: Front, seed: number, light: number): Line[] {
  const rnd = rng(seed), r = Math.min(q.rx, q.ry), out: Line[] = [], fur = (from: P, way: number, long: number, bow: number, width: number, alpha: number) => {
    const dx = Math.cos(way), dy = Math.sin(way), k = bow * long
    out.push(stroke(q.object, [from[0], from[1], from[0] + dx * long * 0.5 - dy * k, from[1] + dy * long * 0.5 + dx * k, from[0] + dx * long, from[1] + dy * long], width, alpha))
  }
  for (const side of [-1, 1]) {
    const shade = side === light ? 0.60 : 0.95
    // cheek and jaw: two rows, the outer one over the edge; every stroke hangs a little more than the one above it
    for (const [n, back, over] of [[34, 0.13, 0.115], [22, 0.30, -0.05]] as const) for (let k = 0; k < n; k++) {
      const u = (k + 0.7 * rnd()) / n, a = lerp(-0.10, 1.34, u), e = edge(q, side, a), dx = q.x - e[0], dy = q.y - e[1], l = Math.hypot(dx, dy) || 1, full = ramp(0, 0.25, u) * (1 - 0.6 * ramp(0.75, 1, u)), depth = back * (0.75 + 0.5 * rnd()) * r, long = depth + over * (0.55 + 0.9 * rnd()) * full * r
      const down = lerp(0.62, 0.20, u), way = Math.atan2(-dy / l + down, -dx / l)
      fur([e[0] + (dx / l) * depth, e[1] + (dy / l) * depth], way, Math.max(9, long), side * -0.12, 6.0 + 3.5 * rnd(), shade * (0.62 + 0.38 * rnd()) * (over < 0 ? 0.6 : 1))
    }
    // the hollow of the eye: a heavy upper lid, and short strokes that turn into the bridge of the nose
    const e = q.eyes[side < 0 ? 0 : 1], w = Math.max(e.w, e.h) * 0.66, h = Math.max(e.h, e.w * 0.6) * 0.62
    out.push(stroke(q.object, [e.x - side * w * 1.10, e.y + h * 0.55, e.x - side * w * 0.62, e.y - h * 0.62, e.x + side * w * 0.10, e.y - h * 1.06, e.x + side * w * 0.80, e.y - h * 0.62, e.x + side * w * 1.22, e.y - h * 0.10], Math.max(4.5, r * 0.034), 0.95, 0.5))
    for (let k = 0; k < 6; k++) { const t = k / 5; fur([e.x - side * w * lerp(1.30, 1.02, t), e.y + h * lerp(0.75, -0.75, t)], -Math.PI / 2 - side * lerp(0.28, 0.05, t), r * lerp(0.09, 0.15, t), side * 0.12, 2.8, 0.46 * (side === light ? 0.75 : 1)) }
  }
  // the chin throws its shadow into the fur of the breast
  for (let k = 0; k < 15; k++) { const t = (k + rnd() * 0.6) / 15, a = lerp(0.95, Math.PI - 0.95, t), side = a > Math.PI / 2 ? -1 : 1, e = edge(q, side, side < 0 ? Math.PI - a : a); fur([e[0], e[1] + 2], Math.PI / 2 - (t - 0.5) * -0.7, r * (0.10 + 0.10 * rnd()), 0.05, 6, 0.55 + 0.3 * rnd()) }
  // and between the ears a few that stand up, on paper left open
  for (let k = 0; k < 7; k++) { const t = (k + 0.5 * rnd()) / 6.5 - 0.5, a = -Math.PI / 2 + t * 0.62, e = edge(q, Math.cos(a) < 0 ? -1 : 1, Math.asin(Math.sin(a))); fur([e[0] - Math.cos(a) * r * 0.10, e[1] - Math.sin(a) * r * 0.10], a, r * (0.11 + 0.05 * rnd()), 0.06, 2.6, 0.42) }
  return out
}

/** Forms of the skull under the coat: up for bone, down for a hollow. */
function bones(q: Front): Cut[] {
  const { rx, ry, eyes: [a, b], nose: [nx, ny] } = q, r = Math.min(rx, ry), mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2, gap = b.x - a.x, out: Cut[] = []
  const dome = (x: number, y: number, w: number, h: number, up: number) => out.push({ pts: Float32Array.of(x - w, y, x, y, x + w, y), width: h * 2, h: up * r, tool: 'dome' })
  // the bridge, from the brow to the nose, and the long flat of the forehead above it
  dome(mx, lerp(my, ny, 0.35), gap * 0.23, Math.max(20, (ny - my) * 1.05), 0.085)
  dome(mx, my - ry * 0.46, rx * 0.50, ry * 0.34, 0.05)
  for (const [s, e] of [[-1, a], [1, b]] as const) {
    dome(e.x + s * gap * 0.05, e.y - Math.max(e.h, e.w * 0.6) * 1.15, gap * 0.34, r * 0.17, 0.034) // brow
    dome(lerp(e.x, mx, 0.42), e.y + r * 0.08, gap * 0.16, r * 0.26, -0.058) // inner corner of the eye
    dome(e.x + s * gap * 0.16, e.y + r * 0.40, gap * 0.36, r * 0.20, 0.080) // cheekbone
    dome(e.x + s * gap * 0.05, e.y + r * 0.74, gap * 0.30, r * 0.18, -0.045) // the hollow under it
    dome(nx + s * gap * 0.21, ny + r * 0.17, gap * 0.25, r * 0.17, 0.060) // whiskers
  }
  dome(nx, Math.min(q.y + ry * 0.90, ny + r * 0.46), gap * 0.24, r * 0.12, 0.050)
  return out
}

/** Every animal that looks at us. The planes of light and shade that the builders laid over the head are left out: its form does that. */
export function coat(scene: Scene, fills: Shaped[], furry: (kind: string) => boolean, shorn: (p: Path) => Path, seed: number): Coat {
  const fronts: Front[] = [], cuts: Cut[] = [], lines: Line[] = [], light = scene.key[0] > 0 ? 1 : -1
  const before = new Map<Path, Path>(), trim = (p: Path) => { const v = shorn(p); before.set(v, p); return v }
  let now = fills.map((f) => (furry(scene.objects[f.object ?? -1]?.kind ?? '') && f.paths.some((p) => p.length > 48) ? { ...f, paths: f.paths.map(trim) } : f))
  scene.objects.forEach((o, i) => {
    const q = furry(o.kind) && fronts.length < 6 ? frontOf(now, i) : null
    if (!q) return
    q.was = before.get(q.rim) ?? q.rim
    const plain = round(q)
    if (plain !== q.rim) { now = now.map((f) => (f.object === i && f.paths[0] === q.rim ? { ...f, paths: [plain] } : f)); q.rim = plain }
    fronts.push(q); cuts.push(...bones(q)); lines.push(...strokes(q, seed + i * 31, light))
    const base = now.find((f) => f.object === i && f.paths[0] === q.rim)!
    now = now.flatMap((f) => {
      if (f.object !== i || f === base) return [f]
      if (f.part !== undefined && f.part === base.part && f.bulge && f.flow?.mode === 'rays') return [{ ...f, color: mix(f.color, base.color, 0.6), color2: f.color2 && mix(f.color2, base.color2 ?? base.color, 0.6) }]
      const b = f.paths[0] && boxOf(f.paths[0]), nosy = b && (f.bulge ?? 0) >= 0.9 && (f.detail ?? 0) >= 1 && Math.hypot(b.x + b.w / 2 - q.nose[0], b.y + b.h / 2 - q.nose[1]) < 3
      return [nosy ? { ...f, color: mix(f.color, SANGUINE, 0.45), color2: f.color2 && mix(f.color2, SANGUINE, 0.55) } : f]
    })
  })
  const soft = (l: Line): Line => {
    const q = l.role === 'contour' ? fronts.find((f) => f.object === l.object) : undefined
    if (!q) return l
    const n = l.pts.length / 2, on = Array.from({ length: Math.min(n, 9) }, (_, k) => Math.floor((k * (n - 1)) / 8) * 2).filter((k) => { for (let j = 0; j < q.was.length; j += 2) if (Math.hypot(q.was[j]! - l.pts[k]!, q.was[j + 1]! - l.pts[k + 1]!) < 6) return true; return false }).length
    if (on < Math.min(n, 9) * 0.7) return l
    const pts = new Float32Array(l.pts.length)
    for (let k = 0; k < n; k++) { const x = l.pts[k * 2]! - q.x, y = l.pts[k * 2 + 1]! - q.y; pts.set(edge(q, x < 0 ? -1 : 1, Math.atan2(y, Math.abs(x))), k * 2) }
    return { ...l, pts, from: undefined, press: Float32Array.from({ length: n }, (_, k) => { const dx = (l.pts[k * 2]! - q.x) / q.rx, dy = (l.pts[k * 2 + 1]! - q.y) / q.ry, a = Math.atan2(dy, Math.abs(dx)); return (l.press?.[k] ?? 1) * (1 - 0.86 * ramp(-0.35, 0.05, a) * (1 - 0.55 * ramp(1.05, 1.45, a))) * (1 - 0.35 * ramp(-0.9, -1.4, a)) }) }
  }
  return { fills: now, cuts, lines, soft }
}
