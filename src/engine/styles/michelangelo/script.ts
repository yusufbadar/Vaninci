/**
 * Writing. A name is what many people put on the sheet first, and a name it has to stay: every stroke is the line it was, an O
 * is a ring, and all the letters of a word are of one weight. In stone they stand out as ribs with blunt ends (`cuts` in stage.ts);
 * painted or in chalk they are letters cast in one piece, heavy where a broad pen would be, and small writing is that pen itself.
 */
import { Material, type Box, type CleanStroke, type Path, type RGB, type Scene, type SceneObject } from '../../types.ts'
import { curve, length, resample } from '../../shapes.ts'
import { fromLab, toLab } from '../../color.ts'
import { Grain } from './body.ts'
import { type Clay, clamp, ramp, unit } from './clay.ts'

/** the angle at which the pen is held */
const NIB = -0.7
/** under this weight a letter is a stroke of the pen, not a body */
const CAST = 9


/** A word: who belongs to it, how tall it is, and how heavy its strokes are. */
export interface Word { first: number; members: number[]; strokes: CleanStroke[]; box: Box; tall: number; weight: number }
const read = new WeakMap<readonly SceneObject[], Map<SceneObject, Word>>()
function wordsOf(scene: Scene): Map<SceneObject, Word> {
  let all = read.get(scene.objects)
  if (all) return all
  read.set(scene.objects, (all = new Map()))
  const words = new Map<number, Word>(), drawn = (o: SceneObject) => o.strokes.map((s) => scene.strokes[s]!).filter((s) => s.tool !== 'eraser')
  scene.objects.forEach((o, i) => {
    const k = o.parts.word?.[0], w = words.get(k!), b = o.box
    if (k === undefined) return
    if (!w) { const made: Word = { first: i, members: [i], strokes: drawn(o), box: { ...b }, tall: b.h, weight: 0 }; words.set(k, made); all!.set(o, made); return }
    const x = Math.min(w.box.x, b.x), y = Math.min(w.box.y, b.y)
    w.box = { x, y, w: Math.max(w.box.x + w.box.w, b.x + b.w) - x, h: Math.max(w.box.y + w.box.h, b.y + b.h) - y }
    w.tall = Math.max(w.tall, b.h); w.members.push(i); w.strokes.push(...drawn(o)); all!.set(o, w)
  })
  // a close hand is written finer, or its loops would fill up
  for (const w of words.values()) w.weight = clamp(Math.min(w.tall * 0.125, (0.36 * Math.max(w.box.w, w.tall * 0.4) * w.box.h) / Math.max(1, w.strokes.reduce((a, s) => a + length(s.pts), 0))), 4.2, 30)
  // the line under a name belongs to it
  if (words.size) scene.objects.forEach((o, i) => {
    if (o.kind !== 'line' || all!.has(o)) return
    const b = o.box
    for (const w of words.values()) { const a = w.box; if (b.y > a.y + a.h * 0.62 && b.y < a.y + a.h + w.tall * 0.7 && b.h < w.tall * 0.55 && b.w > a.w * 0.3 && b.x < a.x + a.w * 0.7 && b.x + b.w > a.x + a.w * 0.3 && b.w < a.w * 1.7) { w.first = Math.min(w.first, i); w.members.push(i); w.strokes.push(...drawn(o)); all!.set(o, w); return } }
  })
  return all
}
/** The word this belongs to, if it is a letter or the line under a name. */
export const wordOf = (scene: Scene, o: SceneObject | null | undefined): Word | null => (o ? wordsOf(scene).get(o) ?? null : null)

/** One stroke of the pen: its middle line in even steps, and how broad it is at each of them. */
interface Pen { s: CleanStroke; p: Path; w: Float32Array; ring: boolean }
export const isDot = (s: CleanStroke, weight: number) => length(s.pts) < Math.max(6, weight * 0.9)
export function penOf(s: CleanStroke, weight: number, thin = 0.55): Pen {
  const n0 = s.pts.length, ring = s.closed || (length(s.pts) > weight * 6 && Math.hypot(s.pts[0]! - s.pts[n0 - 2]!, s.pts[1]! - s.pts[n0 - 1]!) < weight * 0.5)
  let p = resample(s.pts, Math.max(2.5, weight * 0.3), s.closed)
  // the ring goes on over its own beginning, so that no seam shows
  if (ring) p = Float32Array.of(...p.subarray(0, p.length - 2), ...p.subarray(0, 8))
  const n = p.length / 2, w = new Float32Array(n)
  for (let k = 0; k < n; k++) { const a = Math.max(0, k - 2) * 2, z = Math.min(n - 1, k + 2) * 2; w[k] = weight * (thin + (1.08 - thin) * Math.abs(Math.sin(Math.atan2(p[z + 1]! - p[a + 1]!, p[z]! - p[a]!) - NIB))) }
  for (let r = 0; r < 2; r++) for (let k = 1; k < n - 1; k++) w[k] = (w[k - 1]! + 2 * w[k]! + w[k + 1]!) / 4
  return { s, p, w, ring }
}

/** The outline of such a stroke, with round ends; the left side first, then the right one back. */
function outlineOf({ p, w, ring }: Pen): { path: number[]; left: number; cap: number } {
  const n = p.length / 2, left: number[] = [], right: number[] = [], way = (k: number) => { const a = Math.max(0, k - 1) * 2, z = Math.min(n - 1, k + 1) * 2; return unit([p[z]! - p[a]!, p[z + 1]! - p[a + 1]!]) }
  for (let k = 0; k < n; k++) { const [x, y] = way(k), h = w[k]! / 2; left.push(p[k * 2]! + y * h, p[k * 2 + 1]! - x * h); right.push(p[k * 2]! - y * h, p[k * 2 + 1]! + x * h) }
  const cap = (k: number, s: 1 | -1) => { if (ring) return []; const [x, y] = way(k), h = w[k]! / 2, out: number[] = []; for (let j = 1; j < 6; j++) { const a = (j / 6) * Math.PI, c = Math.cos(a) * s, d = Math.sin(a) * s; out.push(p[k * 2]! + (y * c + x * d) * h, p[k * 2 + 1]! + (-x * c + y * d) * h) } return out }
  const back: number[] = []
  for (let k = n - 1; k >= 0; k--) back.push(right[k * 2]!, right[k * 2 + 1]!)
  return { path: [...left, ...cap(n - 1, 1), ...back, ...cap(0, -1)], left: n, cap: ring ? 0 : 5 }
}

/** A line that sticks out of a body is a limb of it: round, of one thickness, with round ends. */
export function stick(c: Clay, s: CleanStroke, weight: number, color: RGB) {
  const pen = penOf(s, weight, 0.9), f = c.body([outlineOf(pen).path], color, Material.object, { bulge: 1, detail: 0.5, as: { fold: 0 } })
  c.edge(f.paths[0]!, 0.85)
}

/** Letters large enough to be bodies: one piece for each colour, the strokes that cross lying over one another. */
export function inscribe(c: Clay, scene: Scene, word: Word) {
  const { weight, strokes } = word, small = weight < CAST, night = scene.night > 0.5
  const color = (s: CleanStroke): RGB => {
    if (s.neutral) return c.mode === 'chalk' ? c.c('#5a3422') : small ? c.c(night ? '#efe3c8' : '#4a2c1c') : c.c('#a4512f')
    const own = c.look.tint(s.color)
    if (!small || c.mode === 'chalk') return own
    // small writing has to stand on whatever is behind it
    const [l, a, b] = toLab(own)
    return fromLab([night ? Math.max(l, 0.80) : Math.min(l, 0.56), a, b])
  }
  const pens = strokes.filter((s) => !isDot(s, weight)).map((s) => penOf(s, weight, small ? 0.45 : 0.62)), dots = strokes.filter((s) => isDot(s, weight))
  if (small) {
    for (const { s, p, w } of pens) { const top = Math.max(...w); c.draw(p, top / c.pen, { color: color(s), role: 'ink', alpha: 1, press: w.map((v) => v / top) }) }
    for (const s of dots) c.draw([s.pts[0]! - 0.5, s.pts[1]!, s.pts[0]!, s.pts[1]!, s.pts[0]! + 0.5, s.pts[1]!], (weight * 1.15) / c.pen, { color: color(s), role: 'ink', alpha: 1, press: new Float32Array(3).fill(1) })
    return
  }
  const tints = new Map<string, { c: RGB; pens: Pen[]; dots: CleanStroke[] }>(), of = (s: CleanStroke) => { const q = color(s), k = q.map((v) => v.toFixed(2)).join(); let t = tints.get(k); if (!t) tints.set(k, (t = { c: q, pens: [], dots: [] })); return t }
  for (const q of pens) of(q.s).pens.push(q)
  for (const s of dots) of(s).dots.push(s)
  for (const t of tints.values()) {
    const shapes = t.pens.map(outlineOf), balls = t.dots.map((s) => { const r = weight * 0.66, x = s.pts[0]!, y = s.pts[1]!, q: number[] = []; for (let j = 0; j < 14; j++) q.push(x + Math.cos((j / 14) * 6.2832) * r, y + Math.sin((j / 14) * 6.2832) * r); return curve(q, true, 2) })
    c.body([...shapes.map((s) => s.path), ...balls], t.c, Material.object, { bulge: 1, detail: 0.55, as: { fold: 0, grain: Grain.plain } })
    for (const b of balls) c.edge(b, 1)
    t.pens.forEach((q, i) => rims(c, q, shapes[i]!, t.pens, weight))
  }
}

/** The edge of a stroke, but for what lies under another stroke or under a later turn of its own. */
function rims(c: Clay, own: Pen, { path, left, cap }: ReturnType<typeof outlineOf>, all: readonly Pen[], weight: number) {
  const n = left, m = path.length / 2, [kx, ky] = unit([c.scene.key[0], c.scene.key[1]]), step = length(own.p) / (n - 1), near = Math.ceil((weight * 1.5) / step)
  // which step of the pen a place on the outline belongs to
  const at = (i: number) => (i < n ? i : i < n + cap ? n - 1 : i < 2 * n + cap ? 2 * n + cap - 1 - i : 0)
  const boxes = all.map((q) => { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (let i = 0; i < q.p.length; i += 2) { x0 = Math.min(x0, q.p[i]!); y0 = Math.min(y0, q.p[i + 1]!); x1 = Math.max(x1, q.p[i]!); y1 = Math.max(y1, q.p[i + 1]!) } return { q, x0: x0 - weight, y0: y0 - weight, x1: x1 + weight, y1: y1 + weight } })
  const covered = (i: number) => {
    const x = path[i * 2]!, y = path[i * 2 + 1]!, k = at(i)
    for (const { q, x0, y0, x1, y1 } of boxes) {
      if (x < x0 || x > x1 || y < y0 || y > y1) continue
      const len = q.w.length, same = q === own, from = same ? k + near : 0
      for (let j = from; j < len; j++) {
        // the last steps of a ring are its first
        if (same && own.ring && j > len - near && k < near) break
        const dx = q.p[j * 2]! - x, dy = q.p[j * 2 + 1]! - y, r = q.w[j]! * 0.47
        if (dx * dx + dy * dy < r * r) return true
      }
    }
    return false
  }
  let run: number[] = [], press: number[] = []
  const flush = () => { if (run.length > 5) { const e = press.length; c.draw(run, 1.05, { role: 'contour', press: Float32Array.from(press, (v, i) => v * (0.4 + 0.6 * Math.min(1, Math.min(i, e - 1 - i) / Math.min(4, e / 3)))) }) } run = []; press = [] }
  for (let i = 0; i <= m; i++) {
    const j = i % m
    if (covered(j) || (own.ring && (i === n || i === 2 * n))) { flush(); continue }
    const a = ((j + m - 1) % m) * 2, b = ((j + 1) % m) * 2, [tx, ty] = unit([path[b]! - path[a]!, path[b + 1]! - path[a + 1]!])
    run.push(path[j * 2]!, path[j * 2 + 1]!)
    press.push(0.36 + 0.64 * ramp(-0.4, 0.8, ty * kx - tx * ky))
  }
  flush()
}
