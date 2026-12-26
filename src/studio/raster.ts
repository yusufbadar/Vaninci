/**
 * Marks as ink. One renderer for the paper, for undo and for thumbnails, so a drawing looks the same everywhere.
 *
 * A stroke has to look the same whether it grows bit by bit under the pen or is drawn in one go afterwards.
 * So ink is laid in coats, each a solid shape that does not change where it overlaps itself; grain belongs to
 * the paper, not to the stroke; and whatever is random (spray, bristles) follows from the mark alone.
 *
 * A drawing can come from a stranger who means harm. So nothing here is done in one go that could take long:
 * drawing is a generator that stops every few milliseconds, and what a mark or a fill may ask for has a ceiling,
 * far above anything a hand would do.
 */
import { inkOf } from '../engine/codec.ts'
import { hex, rng, shade, toHex } from '../engine/color.ts'
import { floods, type Flood } from '../engine/flood.ts'
import { markPath } from '../engine/shapes.ts'
import { BOARD_H, BOARD_W, type Box, type Mark, type RGB, type Tool } from '../engine/types.ts'

export type Ctx = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D

const TAU = Math.PI * 2, WHITE = 0xffffff
const clamp = (v: number, lo: number, hi: number) => (v < lo ? lo : v > hi ? hi : v)
const css = (c: number) => '#' + c.toString(16).padStart(6, '0')

/** A canvas of its own. `lost`: it is empty, because the browser had to start its graphics again. */
function canvas(w: number, h: number, lost: () => void): Ctx {
  let c: HTMLCanvasElement | OffscreenCanvas
  if (typeof document === 'undefined') c = new OffscreenCanvas(w, h)
  else { c = document.createElement('canvas'); c.width = w; c.height = h }
  c.addEventListener('contextrestored', lost)
  return c.getContext('2d') as Ctx
}
/** Gives a canvas back. Phones count its memory until the collector comes by, and refuse new ones long before that. */
const scrap = (c: Ctx) => { c.canvas.width = c.canvas.height = 0 }

/** Sides of the small sheets, in pixels. */
const SIDES = [256, 512, 1024]

/**
 * Clean canvases, handed out and taken back: as large as the page, or small ones that lie over a part of it. Safari
 * copies all of a canvas when it has changed and is then drawn from, however little is asked for: whatever is used
 * for a moment has to be small.
 */
class Sheets {
  readonly w: number
  readonly h: number
  /** Pixels per board unit. */
  readonly k: number
  /** How many of them make one pixel of the picture in the end, each way. */
  readonly fine: number
  /** All lines so far without the paint of any fill, once a drawing has very many: see `lines`. */
  lines: { ink: Ctx; glass: Ctx; laid: Mark[] } | null = null
  /** By side; 0 for the whole page, which is never a square. */
  private free = new Map<number, Ctx[]>()
  private readonly lost: () => void
  constructor(w: number, h: number, k: number, fine = 1, lost = () => {}) { this.w = w; this.h = h; this.k = k; this.fine = fine; this.lost = lost }
  /** The side of the smallest sheet with room for so many pixels both ways; 0 when only the whole page will do. */
  private side(px: number) { return SIDES.find((s) => s >= px && s * s * 1.5 < this.w * this.h) ?? 0 }
  /** One for the whole page, or for a part of it. Either way it is drawn on in board units, as if it were the page. */
  take(at?: Patch): Ctx {
    const side = at ? this.side(Math.max(at.w, at.h)) : 0, c = this.free.get(side)?.pop() ?? canvas(side || this.w, side || this.h, this.lost)
    c.setTransform(this.k, 0, 0, this.k, side ? -at!.x : 0, side ? -at!.y : 0)
    return c
  }
  /** What a sheet covers that reaches a good way beyond this patch on all sides. */
  roomy({ x, y, w, h }: Patch): Patch {
    const side = this.side(Math.max(w, h) * 2), from = (v: number, d: number, most: number) => clamp(Math.round(v + (d - side) / 2), 0, Math.max(0, most - side))
    return side ? { x: from(x, w, this.w), y: from(y, h, this.h), w: side, h: side } : { x: 0, y: 0, w: this.w, h: this.h }
  }
  /** Takes one back, and wipes it where it was used. */
  give(c: Ctx, used: Box | null = PAGE) {
    const { width, height } = c.canvas, side = width === height ? width : 0, free = this.free.get(side) ?? []
    if (free.length > 3) return scrap(c)
    if (side) { c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, side, side) } else if (used) wipe(c, used)
    this.free.set(side, free)
    free.push(c)
  }
  scrap() {
    for (const free of this.free.values()) for (const c of free) scrap(c)
    if (this.lines) { scrap(this.lines.ink); scrap(this.lines.glass) }
    this.free.clear()
    this.lines = null
  }
}

/** Keeps the few things in use, drops what was not asked for lately. */
function few<T>(max: number, make: (key: string) => T, kept = new Map<string, T>()) {
  return (key: string): T => {
    let v = kept.get(key)
    if (v !== undefined) kept.delete(key); else v = make(key)
    kept.set(key, v)
    if (kept.size > max) kept.delete(kept.keys().next().value!)
    return v
  }
}
/** Works something out once for each thing that never changes. */
function known<K extends object, V, A extends unknown[]>(make: (key: K, ...more: A) => V) {
  const kept = new WeakMap<K, { v: V }>()
  return (key: K, ...more: A): V => { let e = kept.get(key); if (!e) kept.set(key, (e = { v: make(key, ...more) })); return e.v }
}
/** Whether the i-th of very many things is still worth drawing: each of the first `most`, then ever fewer of the others. */
const worth = (i: number, most: number) => i < most || i % 2 ** (Math.floor(Math.log2(i / most)) + 1) === 0

/* ------------------------------------------------------------------ the line through the points */

/** x, y, pressure triples, close enough together to look round. */
export type Rope = number[]

/** Which way and how far the line leaves a point: along a gentle bend, not at all from a corner. */
function lead(p: ArrayLike<number>, o: number, a: number, b: number): [number, number] {
  const ux = p[a]! - p[o]!, uy = p[a + 1]! - p[o + 1]!, vx = p[b]! - p[a]!, vy = p[b + 1]! - p[a + 1]!
  const u = Math.hypot(ux, uy), v = Math.hypot(vx, vy)
  if (u < 1e-6 || v < 1e-6) return [0, 0]
  const soft = clamp(((ux * vx + uy * vy) / (u * v) - 0.26) / 0.5, 0, 1), t = Math.hypot(ux + vx, uy + vy) || 1
  const reach = (Math.min(u, v) / 3) * soft
  return [((ux + vx) / t) * reach, ((uy + vy) / t) * reach]
}

/** How fast the pressure changes at a point, from how fast it does so before and after. It never overshoots. */
const slope = (u: number, v: number) => (u * v > 0 ? (2 * u * v) / (u + v) : 0)

/** Adds the line from point i to the next one. `k` is pixels per board unit: how round is round enough; `wide` the width of the line. */
function bend(p: ArrayLike<number>, i: number, n: number, loop: boolean, k: number, wide: number, out: Rope) {
  const a = i * 3, b = a + 3, o = (i ? i - 1 : loop ? n - 2 : 0) * 3, z = (i + 2 < n ? i + 2 : loop ? 1 : n - 1) * 3
  const ax = p[a]!, ay = p[a + 1]!, aw = p[a + 2]!, bx = p[b]!, by = p[b + 1]!, bw = p[b + 2]!, dx = bx - ax, dy = by - ay, l = Math.hypot(dx, dy)
  if (l > 1e-6) {
    const [gx, gy] = lead(p, o, a, b), [hx, hy] = lead(p, a, b, z), mid = bw - aw, e = Math.hypot(ax - p[o]!, ay - p[o + 1]!), f = Math.hypot(p[z]! - bx, p[z + 1]! - by)
    // both in pressure per this step: how the width sets out, and how it arrives
    const g = e > 1e-6 ? slope(((aw - p[o + 2]!) / e) * l, mid) : mid, h = f > 1e-6 ? slope(mid, ((p[z + 2]! - bw) / f) * l) : mid
    const off = Math.max(Math.abs(gx * dy - gy * dx) / l, Math.abs(hx * dy - hy * dx) / l, Math.max(Math.abs(g - mid), Math.abs(h - mid)) * wide * 0.1) * k
    const steps = off < 0.05 ? 1 : Math.min(32, Math.ceil(Math.sqrt(off * 9)))
    for (let s = 1; s < steps; s++) {
      const t = s / steps, q = 1 - t, c0 = q * q * q, c1 = 3 * q * q * t, c2 = 3 * q * t * t, c3 = t * t * t
      out.push(c0 * ax + c1 * (ax + gx) + c2 * (bx - hx) + c3 * bx, c0 * ay + c1 * (ay + gy) + c2 * (by - hy) + c3 * by, (c0 + c1) * aw + (c2 + c3) * bw + (c1 * g - c2 * h) / 3)
    }
  }
  out.push(bx, by, bw)
}

export function rope(m: Mark, k: number): Rope {
  let p = m.p, round = true
  if (SHAPES.has(m.t)) {
    const { pts, closed } = markPath(m), n = pts.length / 2
    p = []
    for (let i = 0; i < n + (closed ? 1 : 0); i++) p.push(pts[(i % n) * 2]!, pts[(i % n) * 2 + 1]!, 0.5)
    round = m.t === 'ellipse'
  }
  if (!round) return p
  const n = p.length / 3, loop = n > 6 && p[0] === p[n * 3 - 3] && p[1] === p[n * 3 - 2], out = [p[0]!, p[1]!, p[2]!]
  for (let i = 0; i < n - 1; i++) bend(p, i, n, loop, k, m.s, out)
  return out
}

/** More points than any hand leaves behind in one stroke. */
const CROWD = 4000
/** The points of a mark. Of a crowd of them, those that are nearly on top of each other in a line so wide are left out. */
export function sparse(m: Mark): number[] {
  const { p } = m, n = p.length / 3, out = p.slice(0, 3)
  if (n <= CROWD) return p
  for (let i = 1; i < n; i++) if (i === n - 1 || Math.hypot(p[i * 3]! - out[out.length - 3]!, p[i * 3 + 1]! - out[out.length - 2]!) > m.s * 0.15) out.push(p[i * 3]!, p[i * 3 + 1]!, p[i * 3 + 2]!)
  return out
}

/** Direction and length of the first real step from point i, forwards or backwards along the line. */
function stride(r: Rope, i: number, by: 1 | -1): [number, number, number] {
  for (let j = i + by; j >= 0 && j * 3 < r.length; j += by) {
    const dx = (r[j * 3]! - r[i * 3]!) * by, dy = (r[j * 3 + 1]! - r[i * 3 + 1]!) * by, l = Math.hypot(dx, dy)
    if (l > 1e-4) return [dx / l, dy / l, l]
  }
  return [0, 0, 0]
}

/**
 * Adds the outline of a rope between two of its points to a path, round where the rope itself ends. A piece
 * that goes on from another meets it along the same edge. Pieces overlap by a hair, or the seam would show.
 * All of them wind the same way: wherever they overlap, the ink stays solid. They are left open, for fill()
 * closes them by itself, and thousands of closePath() in one path take seconds.
 */
function ribbon(c: Ctx | Path2D, r: Rope, a: number, b: number, half: (w: number) => number, hair: number) {
  const end = r.length / 3 - 1, left: number[] = [], right: number[] = []
  const put = (i: number, nx: number, ny: number, sx = 0, sy = 0) => {
    const x = r[i * 3]! + sx, y = r[i * 3 + 1]! + sy, h = half(r[i * 3 + 2]!)
    left.push(x + nx * h, y + ny * h)
    right.push(x - nx * h, y - ny * h)
  }
  const dot = (i: number) => { const x = r[i * 3]!, y = r[i * 3 + 1]!, h = half(r[i * 3 + 2]!); c.moveTo(x + h, y); c.arc(x, y, h, 0, TAU) }
  const close = () => {
    const n = left.length
    if (n > 2) {
      c.moveTo(left[0]!, left[1]!)
      for (let i = 2; i < n; i += 2) c.lineTo(left[i]!, left[i + 1]!)
      for (let i = n - 2; i >= 0; i -= 2) c.lineTo(right[i]!, right[i + 1]!)
    }
    left.length = right.length = 0
  }
  /** Where two steps meet: 0 it goes on, 1 the inner edge would fold over itself, 2 a corner. */
  const turn = (i: number, ux: number, uy: number, ul: number, vx: number, vy: number, vl: number) => {
    const cos = ux * vx + uy * vy
    return cos < 0.9 ? 2 : (1 - cos) * 2.6 * half(r[i * 3 + 2]!) ** 2 > Math.min(ul, vl) ** 2 ? 1 : 0
  }
  let [ux, uy, ul] = a ? stride(r, a, -1) : [0, 0, 0]
  for (let i = a; i < b; i++) {
    const dx = r[i * 3 + 3]! - r[i * 3]!, dy = r[i * 3 + 4]! - r[i * 3 + 1]!, l = Math.hypot(dx, dy)
    if (l < 1e-4) continue
    const vx = dx / l, vy = dy / l, kind = ul ? turn(i, ux, uy, ul, vx, vy, l) : 0, back = ul && !left.length ? -hair : 0
    if (!ul) put(i, vy, -vx)
    else if (!kind) { const m = 1 + ux * vx + uy * vy; put(i, (uy + vy) / m, -(ux + vx) / m, vx * back, vy * back) }
    else {
      if (left.length) { put(i, uy, -ux, ux * hair, uy * hair); close() }
      if (kind === 2) dot(i)
      else {
        // the wedge on the outside of the bend
        const x = r[i * 3]!, y = r[i * 3 + 1]!, h = half(r[i * 3 + 2]!), [px, py, qx, qy] = ux * vy - uy * vx > 0 ? [uy, -ux, vy, -vx] : [-vy, vx, -uy, ux]
        c.moveTo(x, y)
        c.lineTo(x + px * h, y + py * h)
        c.lineTo(x + qx * h, y + qy * h)
      }
      put(i, vy, -vx, -vx * hair, -vy * hair)
    }
    ux = vx; uy = vy; ul = l
  }
  if (left.length) {
    const [vx, vy, vl] = b < end ? stride(r, b, 1) : [0, 0, 0], m = 1 + ux * vx + uy * vy
    if (vl && !turn(b, ux, uy, ul, vx, vy, vl)) put(b, (uy + vy) / m, -(ux + vx) / m); else put(b, uy, -ux)
    close()
  }
  if (!a) dot(0)
  if (b === end && end) dot(end)
}

/* ------------------------------------------------------------------ boxes */

const PAGE: Box = { x: 0, y: 0, w: BOARD_W, h: BOARD_H }
const join = (a: Box | null, b: Box | null): Box | null => {
  if (!a || !b) return a ?? b
  const x = Math.min(a.x, b.x), y = Math.min(a.y, b.y)
  return { x, y, w: Math.max(a.x + a.w, b.x + b.w) - x, h: Math.max(a.y + a.h, b.y + b.h) - y }
}
const meet = (a: Box, b: Box) => a.x <= b.x + b.w && b.x <= a.x + a.w && a.y <= b.y + b.h && b.y <= a.y + a.h

/** The box around some points, which take up `each` numbers, with so much room on every side. */
export function around(p: ArrayLike<number>, from: number, to: number, room: number, each = 3): Box {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
  for (let i = from * each; i < to * each; i += each) {
    const x = p[i]!, y = p[i + 1]!
    if (x < x0) x0 = x
    if (x > x1) x1 = x
    if (y < y0) y0 = y
    if (y > y1) y1 = y
  }
  return { x: x0 - room, y: y0 - room, w: x1 - x0 + room * 2, h: y1 - y0 + room * 2 }
}
const wipe = (c: Ctx, b: Box) => c.clearRect(b.x - 1, b.y - 1, b.w + 2, b.h + 2)

/** A part of the page in whole pixels. */
interface Patch { x: number; y: number; w: number; h: number }
/** The pixels of the page that cover a box. */
function patch(b: Box, { w, h, k }: Pick<Sheets, 'w' | 'h' | 'k'>): Patch {
  const x = clamp(Math.floor(b.x * k) - 1, 0, w), y = clamp(Math.floor(b.y * k) - 1, 0, h)
  return { x, y, w: clamp(Math.ceil((b.x + b.w) * k) + 1, x, w) - x, h: clamp(Math.ceil((b.y + b.h) * k) + 1, y, h) - y }
}
/** Copies a patch from one sheet to the same place on another, as far as both reach, on top of what is there or instead of it. */
function copy(from: Ctx, to: Ctx, at: Patch, instead = false) {
  const f = from.getTransform(), t = to.getTransform(), x = Math.max(at.x, -f.e), y = Math.max(at.y, -f.f)
  const w = Math.min(at.x + at.w, from.canvas.width - f.e) - x, h = Math.min(at.y + at.h, from.canvas.height - f.f) - y
  to.setTransform(1, 0, 0, 1, 0, 0)
  if (instead) to.clearRect(at.x + t.e, at.y + t.f, at.w, at.h)
  if (w > 0 && h > 0) to.drawImage(from.canvas, x + f.e, y + f.f, w, h, x + t.e, y + t.f, w, h)
  to.setTransform(t)
}
/** Nothing outside the patch is touched until restore(). */
function clip(c: Ctx, { x, y, w, h }: Patch) {
  const t = c.getTransform()
  c.save()
  c.setTransform(1, 0, 0, 1, 0, 0)
  c.beginPath()
  c.rect(x + t.e, y + t.f, w, h)
  c.clip()
  c.setTransform(t)
}
/** Gives everything in a box the same colour and leaves it as solid or faint as it was. */
function tint(c: Ctx, color: number, b: Box) {
  c.globalCompositeOperation = 'source-atop'
  c.fillStyle = css(color)
  c.fillRect(b.x - 1, b.y - 1, b.w + 2, b.h + 2)
  c.globalCompositeOperation = 'source-over'
}

/* ------------------------------------------------------------------ what each tool leaves behind */

const SHAPES = new Set<Tool>(['line', 'rect', 'ellipse', 'triangle', 'star'])

/** Half the width at pressure w, for a tool of width 1. At the usual 0.5 it is the ring the visitor sees. */
export const HALF: Partial<Record<Tool, (w: number) => number>> = { pencil: (w) => 0.36 + 0.28 * w, pen: (w) => 0.15 + 0.7 * w, brush: (w) => 0.25 + 0.5 * w }
const even = () => 0.5
/** How far from its line a mark can leave ink. */
const reach = (m: Mark) => m.s * (m.t === 'spray' ? 0.62 : Math.max(0.5, (HALF[m.t] ?? even)(1))) + 2
/** The box a finished mark can touch, in board units. */
export const extent = known((m: Mark) => around(m.p, 0, m.p.length / 3, reach(m)))

/** A solid layer of ink, plain or with a grain. */
interface Coat { half(w: number): number; grain?: number }
const FLAT: Coat[] = [{ half: even }], PEN: Coat[] = [{ half: HALF.pen! }], FINE: Coat[] = [{ half: HALF.pencil!, grain: 0 }]
/** A soft pencil's two coats: dust as wide as the lead, and a firm dark core, narrower under a light hand. */
const LEAD: Coat[] = [{ half: HALF.pencil!, grain: 0 }, { half: (w) => HALF.pencil!(w) * clamp(0.5 + 0.56 * w, 0, 0.95), grain: 1 }]
/**
 * How much grain, 0..9, by the width in pixels of the screen. Under three there is no room for any. Up to a dozen it stays at the
 * edges: flecks as wide as the line would turn it into dashes. A broad line shows the paper all over.
 */
const rough = (m: Mark, { k, fine }: Sheets) => Math.round(clamp(Math.log2((m.s * k) / fine / 2.6) * 2.4, 0, 9))
const coatsOf = (m: Mark, on: Sheets) => (m.t === 'pencil' ? (rough(m, on) ? LEAD : FINE) : m.t === 'pen' ? PEN : FLAT)
/** Even the finest line is there on a small picture. */
const wide = (coat: Coat, s: number, k: number) => { const least = 0.6 / k; return (w: number) => Math.max(coat.half(w) * s, least) }

/* ---- pencil: graphite catches on the tooth of the paper */

/** Pixels across the repeating piece of paper. */
const TILE = 256

/** Repeating noise in which every height from 0 to 1 is equally common. `parts`: how strong, and how far smoothed. */
function field(seed: number, parts: [number, number][]): Float32Array {
  const n = TILE * TILE, r = rng(seed), sum = new Float32Array(n)
  for (const [weight, smooth] of parts) {
    let a = Float32Array.from({ length: n }, () => r() - 0.5)
    for (const down of smooth ? [false, true, false, true] : []) {
      const b = new Float32Array(n)
      for (let y = 0; y < TILE; y++) {
        const at = (x: number) => (down ? (x & (TILE - 1)) * TILE + y : y * TILE + (x & (TILE - 1)))
        let v = 0
        for (let x = -smooth; x < smooth; x++) v += a[at(x)]!
        for (let x = 0; x < TILE; x++) { v += a[at(x + smooth)]!; b[at(x)] = v; v -= a[at(x - smooth)]! }
      }
      a = b
    }
    let all = 0
    for (const v of a) all += v * v
    for (let i = 0; i < n; i++) sum[i] = sum[i]! + (a[i]! / Math.sqrt(all / n)) * weight
  }
  const count = new Float32Array(4097), bin = (v: number) => Math.round(clamp(v / 12 + 0.5, 0, 1) * 4096)
  for (const v of sum) count[bin(v)]!++
  for (let i = 1; i < count.length; i++) count[i] = count[i]! + count[i - 1]!
  return sum.map((v) => count[bin(v)]! / n)
}
const fields: Float32Array[] = []
/** How high the paper stands. */
const tooth = () => (fields[0] ??= field(19, [[1, 0], [1.2, 1]]))
/** Where a hair of the brush carries paint. */
const flow = () => (fields[1] ??= field(7, [[1, 11], [0.5, 4]]))

/** Graphite on paper, how solid it is: a pattern of one tile pixel to one pixel of the picture. The colour comes later. */
const grains = new Map<string, CanvasPattern>(), grain = few(24, (key) => {
  const [coat, rough, k] = key.split('|').map(Number) as [number, number, number], high = tooth(), t = Math.min(1, rough / 4), deep = 0.06 + 0.3 * clamp((rough - 4) / 5, 0, 1)
  const image = new ImageData(TILE, TILE), d = image.data
  for (let i = 0; i < high.length; i++) {
    const h = high[i]!, a = coat ? 0.94 - deep * (1 - h) ** 1.5 : clamp((h - 0.1) / 0.8, 0, 1) * 0.64
    d[i * 4 + 3] = (0.9 + (a - 0.9) * t) * 255
  }
  const x = canvas(TILE, TILE, blank)
  x.putImageData(image, 0, 0)
  const pattern = x.createPattern(x.canvas, 'repeat')!
  pattern.setTransform(new DOMMatrix([1 / k, 0, 0, 1 / k, 0, 0]))
  return pattern
}, grains)
/** Set when a line had to do without its grain: a browser short of memory has no pattern to give for a while. */
let bare = false
function grainOf(m: Mark, coat: Coat, on: Sheets): string | CanvasPattern {
  if (coat.grain === undefined) return '#000'
  try { return grain(`${coat.grain}|${rough(m, on)}|${on.k}`) } catch { bare = true; return '#000' }
}

/* ---- brush: a body of paint, combed by the hairs of a round tuft */

/** At x, y in a tuft of radius 1. `shift`: which part of the flow it reads. `long`: how far it sticks out at the ends. */
interface Hair { x: number; y: number; shift: number; long: number }
/** Hairs of one tone, so much lighter than the paint, and up to so thick. */
interface Tress { tone: number; thick: number; hairs: Hair[] }
const hairsOf = (s: number) => Math.round(clamp(12 + s * 1.4, 18, 150))
/** The rim first, in the colour of the paint; then broad hairs, then fine ones, each kind from dark to light. */
const tuft = few(16, (key): Tress[] => {
  const s = Number(key), r = rng(5), n = hairsOf(s), broad = clamp(s * 0.13, 1.6, 7), fine = clamp(s * 0.045, 0.9, 2.6)
  const all: Tress[] = [[0, clamp(s * 0.06, 1, 3)], [-0.028, broad], [0.028, broad], [-0.065, fine], [-0.035, fine], [0.04, fine], [0.075, fine]].map(([tone, thick]) => ({ tone: tone!, thick: thick!, hairs: [] }))
  for (let i = 0; i < n; i++) {
    const d = Math.sqrt((i + 0.5) / n), a = i * 2.39996 + r() * 0.7, big = i % 3 === 0, far = big ? 0.8 : 0.9, x = Math.cos(a) * d * far, y = Math.sin(a) * d * far
    const hair = { x, y, long: r(), shift: Math.floor(r() * TILE * TILE) }
    // light falls from the upper left: the rim of the paint is bright there and dark on the far side
    const light = d ** 4 * (-x * 0.6 - y * 0.8) * 1.1 + r() + r() - 1
    all[big ? (light > 0 ? 2 : 1) : light < -0.4 ? 3 : light < 0 ? 4 : light < 0.4 ? 5 : 6]!.hairs.push(hair)
    if (d * far > 0.76) all[0]!.hairs.push({ ...hair, shift: Math.floor(r() * TILE * TILE) })
  }
  return all
})

/** How far along the rope each of its points is; carries on where an earlier list ended. */
export function lengths(r: ArrayLike<number>, l: number[] = []): number[] {
  if (!l.length) l.push(0)
  for (let i = l.length; i * 3 < r.length; i++) l.push(l[i - 1]! + Math.hypot(r[i * 3]! - r[i * 3 - 3]!, r[i * 3 + 1]! - r[i * 3 - 2]!))
  return l
}
/** The first point at or beyond a distance along the rope. */
function find(l: readonly number[], d: number): number {
  let lo = 0, hi = l.length - 1
  while (lo < hi) { const m = (lo + hi) >> 1; if (l[m]! < d) lo = m + 1; else hi = m }
  return lo
}
function spot(r: Rope, l: readonly number[], d: number): [number, number, number] {
  const j = find(l, d), i = Math.max(0, j - 1), t = i < j ? clamp((d - l[i]!) / (l[j]! - l[i]! || 1), 0, 1) : 0, a = i * 3, b = j * 3
  return [r[a]! + (r[b]! - r[a]!) * t, r[a + 1]! + (r[b + 1]! - r[a + 1]!) * t, r[a + 2]! + (r[b + 2]! - r[a + 2]!) * t]
}

/** The brush is laid in pieces, always cut at the same places, so that a stroke can lie over itself. */
const piece = (s: number) => Math.max(36, s * 1.4), stepOf = (s: number) => clamp(s * 0.16, 4, 12)
/** After so many pieces, a hundred times across the paper, not every one is combed any more. */
const combed = (s: number) => (1.2e6 * stepOf(s)) / (hairsOf(s) * piece(s))

/** The edge across the way at a distance, where one piece of the brush meets the next. */
interface Cut { d: number; x: number; y: number; ux: number; uy: number }
const cutAt = (r: Rope, l: readonly number[], d: number, s: number): Cut => {
  const [x, y] = spot(r, l, d), [ax, ay] = spot(r, l, d - s * 0.3), [bx, by] = spot(r, l, d + s * 0.3), q = Math.hypot(bx - ax, by - ay)
  // a dab has no direction, and gets that of a right hand
  return { d, x, y, ux: q ? (bx - ax) / q : 0.8, uy: q ? (by - ay) / q : 0.6 }
}

/** Lays the brush from one distance along the rope to another. */
function comb(c: Ctx, r: Rope, l: readonly number[], from: number, to: number, color: number, s: number, k: number) {
  const all = l[l.length - 1]!, half = (w: number) => HALF.brush!(w) * s, first = from <= 0, last = to >= all, lap = 0.7 / k
  // The body. One more step beyond a cut end makes that end an inner point, which the ribbon does not round off.
  const start = Math.max(0, from - lap), body: Rope = first ? [...spot(r, l, 0)] : [...spot(r, l, Math.max(0, start - 1)), ...spot(r, l, start)]
  for (let i = find(l, start); i < l.length && l[i]! < to; i++) if (l[i]! > start) body.push(r[i * 3]!, r[i * 3 + 1]!, r[i * 3 + 2]!)
  body.push(...spot(r, l, to))
  if (!last) body.push(...spot(r, l, to + 1))
  c.beginPath()
  ribbon(c, body, first ? 0 : 1, body.length / 3 - (last ? 1 : 2), (w) => Math.max(half(w) * 0.9, 0.42 / k), lap)
  c.fillStyle = css(color)
  c.fill()
  if (s * k < 5 || !worth(Math.round(from / piece(s)), combed(s))) return
  // the way of the tuft, no denser than a hair needs it: how far, where, how wide, and which way
  const a = cutAt(r, l, Math.max(0, start - lap), s), b = cutAt(r, l, to, s), mid: number[] = []
  let ux = a.ux, uy = a.uy
  for (let i = find(l, start - s), far = -Infinity; i < l.length && l[i]! < to + s; i++) {
    const [vx, vy, vl] = stride(r, i, 1), on = vl > 0 && ux * vx + uy * vy > 0.99
    if (l[i]! - far < stepOf(s) && on) continue
    if (vl) { ux = vx; uy = vy }
    mid.push(far = l[i]!, r[i * 3]!, r[i * 3 + 1]!, half(r[i * 3 + 2]!), ux, uy)
  }
  /** How far along the way a hair crosses a cut. */
  const cross = (h: Hair, { d, x, y, ux, uy }: Cut) => {
    let e = d - (h.x * ux + h.y * uy) * half(0.5)
    for (let i = 0; i < 2; i++) { const [ex, ey, w] = spot(r, l, e), g = half(w); e -= clamp((ex + h.x * g - x) * ux + (ey + h.y * g - y) * uy, -g, g) }
    return e
  }
  /** How far it is from a hair to the rim of the tuft, against the way or along it. */
  const rim = (h: Hair, { ux, uy }: Cut, by: number) => Math.sqrt(Math.max(0, 0.78 - (h.x * uy - h.y * ux) ** 2)) - by * (h.x * ux + h.y * uy)
  const noise = flow(), back: number[] = []
  for (const { tone, thick, hairs } of tuft(String(s))) {
    c.beginPath()
    for (const h of hairs) {
      let ox = 0, oy = 0, on = false, fresh = true
      // a hair swells and thins out as the paint flows, always at the same places on the paper
      const put = (x: number, y: number, { ux, uy }: Pick<Cut, 'ux' | 'uy'>, part = 1) => {
        const w = clamp((noise[(((y * 0.6) & (TILE - 1)) * TILE + ((x * 0.6) & (TILE - 1)) + h.shift) & (TILE * TILE - 1)]! - 0.3) / 0.6, 0, 1) * thick * 0.5 * part
        if (w > 0 && !on) { on = true; if (fresh) c.moveTo(x + uy * w, y - ux * w); else { c.moveTo(ox, oy); c.lineTo(x + uy * w, y - ux * w) } back.push(x - uy * w, y + ux * w) }
        else if (on) { c.lineTo(x + uy * w, y - ux * w); if (w > 0) back.push(x - uy * w, y + ux * w); else done() }
        ox = x; oy = y; fresh = false
      }
      const done = () => { for (let i = back.length - 2; i >= 0; i -= 2) c.lineTo(back[i]!, back[i + 1]!); back.length = 0; on = false }
      const d0 = first ? 0 : cross(h, a), d1 = last ? all : cross(h, b), [sx, sy, sw] = spot(r, l, d0), [ex, ey, ew] = spot(r, l, d1), sh = half(sw), eh = half(ew), rag = tone ? -h.long * 0.12 : h.long * 0.03
      if (d1 < d0) continue
      // at both ends of a stroke a hair reaches out to the rim and runs out in a point
      const reach = (x: number, y: number, at: Cut, by: number) => {
        const out = Math.max(0, rim(h, at, by) + rag) * (by < 0 ? sh : eh), full = out - thick * 2, go = (far: number, part: number) => put(x + at.ux * by * far, y + at.uy * by * far, at, part), ends = [() => go(0, clamp(out / (thick * 2), 0, 1)), () => { if (full > 0) go(full, 1) }, () => go(out, 0)]
        for (const end of by < 0 ? ends.reverse() : ends) end()
      }
      if (first) reach(sx + h.x * sh, sy + h.y * sh, a, -1); else put(sx + h.x * sh, sy + h.y * sh, a)
      for (let i = 0; i < mid.length; i += 6) if (mid[i]! > d0 && mid[i]! < d1) put(mid[i + 1]! + h.x * mid[i + 3]!, mid[i + 2]! + h.y * mid[i + 3]!, { ux: mid[i + 4]!, uy: mid[i + 5]! })
      if (last) reach(ex + h.x * eh, ey + h.y * eh, b, 1); else put(ex + h.x * eh, ey + h.y * eh, b)
      if (on) done()
    }
    c.fillStyle = tone ? toHex(shade(hex(color), tone)) : css(color)
    c.fill()
  }
}

/* ---- spray: bursts of dots, one or more for every point of the mark */

export interface Puff { x: number; y: number; w: number; turn: number }
const KINDS = 6
/** How far a can moves from one burst to the next. */
export const gapOf = (s: number) => Math.max(2, s * 0.11)
/** After so many bursts, enough to bury the whole paper, not every one comes out any more. */
const burstsOf = (s: number) => clamp(150e6 / s ** 2, 800, 12_000)
const hash = (a: number, b: number) => { let h = Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b + 0x7f4a7c15, 0xc2b2ae35); h = Math.imul(h ^ (h >>> 13), 0x27d4eb2f); return (h ^ (h >>> 15)) >>> 0 }

/** Adds the bursts of the points from `from` up to `to`; `count` came before them. Says how many there are now. */
export function puffs(m: Mark, from: number, to: number, out: Puff[], count = 0): number {
  const { p } = m, step = gapOf(m.s), most = burstsOf(m.s), seed = hash(Math.round(p[0]! * 4), Math.round(p[1]! * 4))
  for (let i = from; i < to; i++) {
    const x = p[i * 3]!, y = p[i * 3 + 1]!, w = p[i * 3 + 2]!, ox = i ? p[i * 3 - 3]! : x, oy = i ? p[i * 3 - 2]! : y
    const many = Math.max(1, Math.ceil(Math.hypot(x - ox, y - oy) / step))
    for (let j = 1; j <= many; j++, count++) {
      // a short dab makes do with two kinds of burst
      if (worth(count, most)) out.push({ x: ox + ((x - ox) * j) / many, y: oy + ((y - oy) * j) / many, w, turn: hash(seed + i * 977, j) % ((count < 12 ? 2 : KINDS) * 8) })
    }
  }
  return count
}

/** The dots of each kind of burst, for cans of every size: where they lie, two dice for size and strength, and whether it is a fat drop. */
const DOTS = 1220
let dots: Float32Array[] | null = null
const dotsOf = (kind: number) => (dots ??= (() => {
  const r = rng(11)
  return Array.from({ length: KINDS }, () => {
    const d = new Float32Array(DOTS * 5)
    for (let i = 0; i < d.length; i += 5) {
      const out = 0.4 * Math.sqrt(-2 * Math.log(1 - r())), far = out < 1.12 ? out : r(), a = r() * TAU
      d.set([Math.cos(a) * far, Math.sin(a) * far, r(), r(), r() < 0.035 ? 1 : 0], i)
    }
    return d
  })
})())[kind]!

/**
 * One burst as a picture, in black. Turned and mirrored, a few of them never look the same twice. The dots have
 * their places in board units, so that every screen shows the same ones; on a small one they melt into a haze.
 */
function burst(kind: number, s: number, k: number): Ctx {
  const R = s / 2, mid = Math.ceil(R * k * 1.2) + 2, px = mid * 2, image = new ImageData(px, px), a = image.data, d = dotsOf(kind)
  const n = Math.min(DOTS, Math.round(clamp(R * R * 0.16, 50, 1100) + R))
  for (let i = 0; i < n * 5; i += 5) {
    const x = mid + d[i]! * R * k, y = mid + d[i + 1]! * R * k, drop = d[i + 4]! > 0
    const size = (drop ? 0.55 + d[i + 2]! * (0.45 + R * 0.007) : 0.26 + d[i + 2]! * 0.3 + R * 0.0014) * k, dark = drop ? 0.85 : 0.3 + d[i + 3]! * 0.45, edge = Math.ceil(size + 1)
    for (let v = Math.max(0, Math.floor(y - edge)); v <= Math.min(px - 1, y + edge); v++) for (let u = Math.max(0, Math.floor(x - edge)); u <= Math.min(px - 1, x + edge); u++) {
      // smaller than a pixel, a dot shades the nearest four by its area; larger, it is a disc with a soft edge
      const dx = Math.abs(u + 0.5 - x), dy = Math.abs(v + 0.5 - y), hit = size < 0.57 ? Math.max(0, 1 - dx) * Math.max(0, 1 - dy) * size * size * 3.1 : clamp(size + 0.5 - Math.hypot(dx, dy), 0, 1)
      if (hit > 0) { const at = (v * px + u) * 4 + 3; a[at] = 255 - (255 - a[at]!) * (1 - hit * dark) }
    }
  }
  const c = canvas(px, px, blank)
  c.putImageData(image, 0, 0)
  return c
}
/** Bursts lately used, and the bytes they may take up. */
const bursts = new Map<string, Ctx[]>(), STORE = 24e6
let stored = 0
function store(kind: number, s: number, k: number, set: Ctx[]): Ctx {
  const c = burst(kind, s, k), size = (x: Ctx) => x.canvas.width ** 2 * 4
  stored += size(c)
  for (const [key, old] of bursts) {
    if (stored < STORE || old === set) break
    for (const x of old) if (x) { stored -= size(x); scrap(x) }
    bursts.delete(key)
  }
  return (set[kind] = c)
}
/** Forgets every small picture that others are painted with. They get lost along with the big ones. */
function blank() {
  for (const set of bursts.values()) for (const x of set) if (x) scrap(x)
  bursts.clear()
  stored = 0
  grains.clear()
}

/** A can as wide or nearly so, for no drawing is to need a thousand sizes of them. */
const canOf = (s: number) => { const step = Math.max(1, 2 ** (Math.floor(Math.log2(s)) - 4)); return Math.min(240, Math.max(1, Math.round(s / step) * step)) }
/** Draws bursts in black. */
function dust(c: Ctx, list: readonly Puff[], m: Mark, k: number) {
  // a can wider than any on offer blows up the dots of a smaller one
  const s = canOf(m.s), key = `${s}|${k}`, set = bursts.get(key) ?? [], t = c.getTransform()
  bursts.delete(key)
  bursts.set(key, set)
  for (const { x, y, w, turn } of list) {
    const q = turn & 3, flip = turn & 4 ? -1 : 1, cos = q === 0 ? 1 : q === 2 ? -1 : 0, sin = q === 1 ? 1 : q === 3 ? -1 : 0
    const one = (set[turn >> 3] ?? store(turn >> 3, s, k, set)).canvas, px = one.width * Math.max(1, m.s / 240)
    // whole pixels and quarter turns: the dots stay as crisp as they were drawn
    c.setTransform(cos * flip, sin * flip, -sin, cos, Math.round(x * k + t.e), Math.round(y * k + t.f))
    c.globalAlpha = m.o * clamp(0.4 + 1.2 * w, 0, 1)
    c.drawImage(one, -px / 2, -px / 2, px, px)
  }
  c.setTransform(t)
  c.globalAlpha = 1
}

/* ------------------------------------------------------------------ what it costs */

const way = known(inkOf)

/** Roughly how long a mark takes to draw, in microseconds: in any case, for each of its points, and for each unit of its way. */
function price(m: Mark, k: number): [once: number, point: number, unit: number] {
  const { t, s } = m, spot = (s * k) ** 2 / 30_000 // filling one round spot as wide as the mark
  if (t === 'fill') return [1000, 0, 0]
  if (t === 'spray') return [80, 1.5, (1.3 + spot * 1.5) / gapOf(s)]
  if (t === 'brush') return [60, 3 + spot, (0.1 * hairsOf(s)) / stepOf(s) + (spot * 2) / s]
  if (t === 'pencil') return [110, 3 + spot * 2, (spot * 4) / s]
  return [SHAPES.has(t) ? 150 : 40, 1.5 + spot, (spot * 2) / s]
}
const cost = (m: Mark, k: number) => {
  const [once, point, unit] = price(m, k), far = way(m)
  // the last part is for crossing itself: a line that goes back and forth all the time meets itself at every turn
  return once + (m.p.length / 3) * point + far * unit + far ** 2 * 1.6e-6
}
/** As much as may be done without stopping. */
const HEAVY = 3000

/* ------------------------------------------------------------------ a stroke that grows */

const BLEND: Partial<Record<Tool, GlobalCompositeOperation>> = { marker: 'multiply', eraser: 'destination-out' }

/** Ink that is certain stays on sheets of its own; only the loose end near the pen is drawn again each time. */
class Wet {
  readonly m: Mark
  private readonly k: number
  private readonly sheets: Sheets
  /** The sheets for ink that is laid for good, the part of the page they cover, and where on it there is ink. */
  private coats: Ctx[] = []
  private at: Patch | null = null
  private dry: Box | null = null
  private r: Rope = []
  private l: number[] = []
  /** Points of the mark that are in the rope for good, the last such place in the rope, and how far ink is laid. */
  private seen = 0
  private firm = 0
  private laid = 0
  /** How many bursts have come out of the can, and the latest, which are not laid yet. */
  private count = 0
  private air: Puff[] = []
  /** Where there is ink, and where it may still change. */
  whole: Box | null = null
  private loose: Box | null = null
  constructor(m: Mark, k: number, sheets: Sheets) {
    this.m = m
    this.k = k
    this.sheets = sheets
  }

  /** Takes in the points up to the n-th, and the pointer itself. Returns where the picture changes. */
  grow(n: number, tip: readonly number[] | null = null): Box | null {
    const { m, k, r, l, air } = this, { p } = m, was = this.loose, old = this.open()
    if (m.t === 'spray') {
      const from = air.length
      this.count = puffs(m, this.seen, n, air, this.count)
      this.seen = n
      if (air.length === from) return null
      const area = around(air.flatMap((q) => [q.x, q.y]), from, air.length, reach(m), 2)
      this.whole = join(this.whole, area)
      if (air.length > 30) dust(this.under(this.whole!)[0]!, air.splice(0), m, k)
      return area
    }
    if (SHAPES.has(m.t)) this.r = rope(m, k)
    else {
      r.length = r.length ? this.firm * 3 + 3 : 0
      if (!r.length) r.push(p[0]!, p[1]!, p[2]!)
      // a new point can still bend the line before it, but not the one before that
      for (; this.seen + 2 < n; this.seen++) bend(p, this.seen, n, false, k, m.s, r)
      this.firm = r.length / 3 - 1
      const from = Math.max(0, this.seen - 1), rest = [...p.slice(from * 3, n * 3), ...(tip ?? [])], many = rest.length / 3
      for (let i = this.seen - from; i < many - 1; i++) bend(rest, i, many, false, k, m.s, r)
      const area = (a: number, b: number) => around(r, Math.max(0, a - 1), Math.min(r.length / 3, b + 2), reach(m))
      if (m.t === 'brush') {
        l.length = Math.min(l.length, this.firm + 1)
        lengths(r, l)
        for (const step = piece(m.s); this.laid + step + m.s < l[this.firm]!; this.laid += step) comb(this.under(area(find(l, this.laid - m.s), find(l, this.laid + step + m.s)))[0]!, r, l, this.laid, this.laid + step, m.c, m.s, k)
      } else {
        // Not at every step: where two pieces meet, the edge is drawn twice, and the larger the sheet, the dearer it is to change.
        const to = this.firm - 1, step = (i: number) => Math.hypot(r[i * 3 + 3]! - r[i * 3]!, r[i * 3 + 4]! - r[i * 3 + 1]!)
        let way = 0
        for (let i = this.laid; i < to; i++) way += step(i)
        if (way * k > Math.max(96, (this.at?.w ?? 0) / 8) || to - this.laid > 200) while (this.laid < to) {
          // and never far: one path that crosses itself hundreds of times keeps the graphics chip busy for a second
          let end = this.laid
          for (let far = 0; end < to && far < 8000 && end - this.laid < 500; end++) far += step(end)
          const under = this.under(area(this.laid, end))
          coatsOf(m, this.sheets).forEach((coat, i) => { const c = under[i]!; c.beginPath(); ribbon(c, r, this.laid, end, wide(coat, m.s, k), 0.7 / k); c.fillStyle = this.ink; c.fill() })
          this.laid = end
        }
      }
    }
    const since = (i: number) => around(this.r, Math.max(0, i - 1), this.r.length / 3, reach(m)), now = this.open()
    // all that has come since the last time, some of which will not change any more
    const fresh = since(old)
    this.loose = now === old ? fresh : since(now)
    this.whole = join(this.whole, fresh)
    return join(was, fresh)
  }
  /** The place in the rope from which the picture can still change. The hairs of a brush run on beyond it. */
  private open() { return SHAPES.has(this.m.t) ? 0 : this.m.t === 'brush' ? find(this.l, this.laid - this.m.s) : this.firm }
  /** An eraser lays white: that is what it looks like on the paper, and when it takes ink away its colour does not matter. */
  private get ink() { return css(this.m.t === 'eraser' ? WHITE : this.m.c) }
  /** The sheets for ink that is laid for good, large enough for this box too. */
  private under(b: Box): Ctx[] {
    const { sheets, at, m, coats, dry } = this, need = patch(this.dry = join(dry, b)!, sheets)
    if (at && need.x >= at.x && need.y >= at.y && need.x + need.w <= at.x + at.w && need.y + need.h <= at.y + at.h) return coats
    const next = this.at = sheets.roomy(need)
    return this.coats = coatsOf(m, sheets).map((_, i) => {
      const c = sheets.take(next), was = coats[i]
      if (was) { copy(was, c, next); sheets.give(was, dry) }
      return c
    })
  }

  /** Puts the stroke on top of a patch of the drawing. `seen`: of the paper on screen, which is white wherever nothing is. */
  show(to: Ctx, at: Patch, seen = false) {
    const { m, k, r, l, coats, sheets } = this, rub = m.t === 'eraser', alpha = rub ? 1 : m.o, blend = (!(rub && seen) && BLEND[m.t]) || 'source-over'
    const one = (from: Ctx | undefined, straight: boolean, end: (c: Ctx) => void, opacity = alpha) => {
      const c = straight ? to : sheets.take(at)
      c.globalCompositeOperation = straight ? blend : 'source-over'
      if (from) copy(from, c, at)
      end(c)
      c.globalCompositeOperation = 'source-over'
      if (straight) return
      to.globalCompositeOperation = blend
      to.globalAlpha = opacity
      copy(c, to, at)
      to.globalAlpha = 1
      to.globalCompositeOperation = 'source-over'
      sheets.give(c, this.whole)
    }
    // every burst was as faint as it should be when it came out
    if (m.t === 'spray') return one(coats[0], false, (c) => { dust(c, this.air, m, k); tint(c, m.c, PAGE) }, 1)
    if (m.t === 'brush') return one(coats[0], alpha === 1, (c) => comb(c, r, l, this.laid, l[l.length - 1]!, m.c, m.s, k))
    coatsOf(m, sheets).forEach((coat, i) => one(coats[i], alpha === 1 && coat.grain === undefined && blend !== 'multiply', (c) => {
      c.beginPath()
      ribbon(c, r, this.laid, r.length / 3 - 1, wide(coat, m.s, k), 0.7 / k)
      c.fillStyle = this.ink
      c.fill()
      if (coat.grain === undefined) return
      c.globalCompositeOperation = 'destination-in'
      c.fillStyle = grainOf(m, coat, sheets)
      c.fillRect(-1, -1, BOARD_W + 2, BOARD_H + 2)
    }))
  }

  /** Gives the sheets back. Says where the stroke was. */
  drop(): Box | null {
    for (const c of this.coats) this.sheets.give(c, this.dry)
    this.coats = []
    return this.whole
  }
}

/* ------------------------------------------------------------------ a finished mark */

/** Puts what was drawn on a sheet of its own onto the drawing, all at once, and gives the sheet back. */
function hand(own: Ctx, c: Ctx, used: Box, alpha: number, sheets: Sheets) {
  c.globalAlpha = alpha
  copy(own, c, patch(used, sheets))
  c.globalAlpha = 1
  sheets.give(own, used)
}

/**
 * Draws one mark on top of what is there. Yields what the next bit of work will take, before it takes too long, and
 * never once the paint is on: whoever is stopped has not drawn the mark at all.
 */
function* lay(c: Ctx, mark: Mark, sheets: Sheets): Generator<number> {
  const p = mark.t === 'spray' ? mark.p : sparse(mark), m = p === mark.p ? mark : { ...mark, p }
  const { k } = sheets, n = p.length / 3, alpha = m.t === 'eraser' ? 1 : m.o, work = cost(m, k), box = extent(m), at = patch(box, sheets)
  if (!at.w || !at.h) return
  if (work > HEAVY) {
    // the way a hand would draw it: bit by bit, and beside the drawing until it is done
    const wet = new Wet(m, k, sheets), [, point, unit] = price(m, k)
    try {
      for (let i = 0; i < n;) {
        let load = 0
        for (; i < n && load < HEAVY; i++) load += point + (i ? unit * Math.hypot(m.p[i * 3]! - m.p[i * 3 - 3]!, m.p[i * 3 + 1]! - m.p[i * 3 - 2]!) : 0)
        yield load
        wet.grow(i)
      }
      yield HEAVY / 2
      wet.show(c, at)
    } finally { wet.drop() }
    return
  }
  yield work
  if (m.t === 'spray') {
    const own = sheets.take(at), list: Puff[] = []
    puffs(m, 0, n, list)
    dust(own, list, m, k)
    tint(own, m.c, box)
    return hand(own, c, box, 1, sheets)
  }
  const r = rope(m, k), end = r.length / 3 - 1, coats = coatsOf(m, sheets)
  if (m.t === 'brush') {
    // hairs over a body over themselves: only as a whole can they be made see-through
    const to = alpha < 1 ? sheets.take(at) : c, l = lengths(r), all = l[end]!
    for (let a = 0, last = false; !last; a += piece(m.s)) { last = a + piece(m.s) + m.s >= all; comb(to, r, l, a, last ? all : a + piece(m.s), m.c, m.s, k) }
    if (to !== c) hand(to, c, box, alpha, sheets)
  } else if (m.t === 'pencil') {
    // each coat keeps its own strength when the whole is see-through
    for (const layer of alpha < 1 ? coats.map((coat) => [coat]) : [coats]) {
      const own = sheets.take(at)
      for (const coat of layer) { own.beginPath(); ribbon(own, r, 0, end, wide(coat, m.s, k), 0.7 / k); own.fillStyle = grainOf(m, coat, sheets); own.fill() }
      tint(own, m.c, box)
      hand(own, c, box, alpha, sheets)
    }
  } else {
    c.globalAlpha = alpha
    c.globalCompositeOperation = BLEND[m.t] ?? 'source-over'
    c.fillStyle = css(m.c)
    c.beginPath()
    ribbon(c, r, 0, end, wide(coats[0]!, m.s, k), 0.7 / k)
    c.fill()
    c.globalCompositeOperation = 'source-over'
    c.globalAlpha = 1
  }
}

/* ------------------------------------------------------------------ the bucket */

const floodBox = known((f: Flood) => f.paths.reduce<Box | null>((b, p) => join(b, around(p, 0, p.length / 2, 3, 2)), null))

/** The nearest place on a line, whose points take up `each` numbers, and how far away it is. */
export function nearest(p: ArrayLike<number>, each: number, closed: boolean, x: number, y: number): [d: number, x: number, y: number] {
  let best = Infinity, bx = 0, by = 0
  for (let i = 0; i < p.length; i += each) {
    const j = i + each < p.length ? i + each : closed ? 0 : i, ax = p[i]!, ay = p[i + 1]!, dx = p[j]! - ax, dy = p[j + 1]! - ay, l = dx * dx + dy * dy
    const t = l ? clamp(((x - ax) * dx + (y - ay) * dy) / l, 0, 1) : 0, qx = ax + dx * t, qy = ay + dy * t, d = (qx - x) ** 2 + (qy - y) ** 2
    if (d < best) { best = d; bx = qx; by = qy }
  }
  return [Math.sqrt(best), bx, by]
}

/** A line that a light hand has made thinner than the bucket takes it for. */
const light = known((m: Mark) => ((m.t === 'pen' && m.s > 6) || m.t === 'brush') && m.p.some((w, i) => i % 3 === 2 && w < 0.47))
interface Spread { path: Path2D; box: Box | null; thin: Mark[] }
/** Areas already looked at: another colour in the same place goes just as far. */
const spreads = new WeakMap<Flood['paths'], Spread>()
/** Where the paint of a fill goes: into its area, and on to the middle of every thinner line, or the old paint would show beside it. */
function spread(flood: Flood, before: readonly Mark[]): Spread {
  const { paths } = flood, thin = before.filter((m) => light(m)), was = spreads.get(paths)
  if (was && was.thin.length === thin.length && was.thin.every((m, i) => m === thin[i])) return was
  const all = new Path2D(), ends: number[] = []
  // everything has to run the same way round, or two parts would cancel each other out
  const turn = (p: ArrayLike<number>) => { let a = 0; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) a += p[j]! * p[i + 1]! - p[i]! * p[j + 1]!; return a }
  const add = (p: ArrayLike<number>, back: boolean) => { for (let i = 0; i < p.length; i += 2) { const j = back ? p.length - 2 - i : i; if (i) all.lineTo(p[j]!, p[j + 1]!); else all.moveTo(p[j]!, p[j + 1]!) } }
  const back = paths.reduce((sum, p) => sum + turn(p), 0) < 0
  // a drawing made to be slow does not get to search for ever
  let looks = 3e5
  for (const p of paths) {
    add(p, back)
    const n = p.length / 2, mid: ([number, number] | null)[] = []
    for (let i = 0; i < n && thin.length; i += 16) {
      const part = around(p, i, Math.min(n, i + 16), 0, 2), near = (looks -= thin.length) > 0 ? thin.filter((m) => meet(extent(m), part)) : []
      for (let j = i; j < Math.min(n, i + 16); j++) {
        let far = 0, to: [number, number] | null = null
        for (const m of near) if ((looks -= m.p.length / 3) > 0) { const [d, x, y] = nearest(m.p, 3, false, p[j * 2]!, p[j * 2 + 1]!); if (d < m.s / 2 && d > far) { far = d; to = [x, y] } }
        if (to) ends.push(...to)
        mid.push(to)
      }
    }
    for (let i = 0; i < mid.length; i++) {
      const j = (i + 1) % n, a = mid[i], b = mid[j]
      if (!a && !b) continue
      const strip = [p[i * 2]!, p[i * 2 + 1]!, p[j * 2]!, p[j * 2 + 1]!, ...(b ?? []), ...(a ?? [])]
      add(strip, turn(strip) < 0)
    }
  }
  const out = { path: all, box: join(floodBox(flood), ends.length ? around(ends, 0, ends.length / 2, 3, 2) : null), thin }
  spreads.set(paths, out)
  return out
}

/** Whether paint of this mark lies on the spot, as the bucket sees it. */
function covers(m: Mark, flood: Flood | undefined, x: number, y: number): boolean {
  const here = { x, y, w: 0, h: 0 }
  if (m.t !== 'fill') {
    if (!meet(extent(m), here)) return false
    const { pts, closed } = markPath(m)
    return nearest(pts, 2, closed, x, y)[0] <= Math.max(1.875, m.s / 2)
  }
  let turns = 0
  if (flood && meet(floodBox(flood) ?? here, here)) for (const p of flood.paths) {
    for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
      const ay = p[j + 1]!, by = p[i + 1]!
      if (ay > y !== by > y && x < p[j]! + ((y - ay) / (by - ay)) * (p[i]! - p[j]!)) turns += by > ay ? 1 : -1
    }
  }
  return turns !== 0
}

/** The colour at a spot as the visitor would name it: of the paint, not of a grain of it. */
export function colorAt(marks: readonly Mark[], x: number, y: number, all = floods(marks), top = marks.length): number {
  for (let i = top - 1; i >= 0; i--) {
    const m = marks[i]!
    if (!covers(m, all.get(i), x, y)) continue
    if (m.t === 'eraser') return WHITE
    if (m.o >= 0.95 && m.t !== 'marker') return m.c
    const a = hex(m.c), b = hex(colorAt(marks, x, y, all, i))
    return parseInt(toHex([0, 1, 2].map((j) => b[j]! + ((m.t === 'marker' ? a[j]! * b[j]! : a[j]!) - b[j]!) * m.o) as RGB).slice(1), 16)
  }
  return WHITE
}

/** How much a drawing may ask for of laying lines again over new paint, in microseconds. */
const RELAY = 5e5
/** The colour that a fill covers, and what the lines cost that have to lie over it again. Bare paper needs none: there the paint goes beneath. */
const refill = known((m: Mark, marks: readonly Mark[], i: number, all: Map<number, Flood>): { seed: number; price: number } | null => {
  const before = marks.slice(0, i), seed = colorAt(marks, m.p[0]!, m.p[1]!, all, i), { box } = spread(all.get(i)!, before)
  if (!box || (seed === WHITE && !before.some((b) => b.c === WHITE && b.t !== 'eraser'))) return null
  return { seed, price: before.reduce((sum, b) => (b.t !== 'fill' && meet(extent(b), box) ? sum + cost(b, 2) : sum), 0) }
})

/** Fills an area. Like lay(), it yields only before the paint is on. */
function* pour(c: Ctx, marks: readonly Mark[], i: number, sheets: Sheets): Generator<number> {
  const m = marks[i]!, all = floods(marks.slice(0, i + 1)), flood = all.get(i)
  if (!flood) return
  yield 0
  const { path: area, box } = spread(flood, marks.slice(0, i)), old = refill(m, marks, i, all)
  if (!box) return
  yield 400
  if (!old) {
    // on bare paper the paint goes beneath every line, so there is no edge to be seen between them
    c.globalAlpha = m.o
    c.fillStyle = css(m.c)
    c.globalCompositeOperation = 'destination-over'
    c.fill(area)
    c.globalCompositeOperation = 'source-over'
    c.globalAlpha = 1
    return
  }
  // over other paint: a sheet of the new colour with the lines that were there, cut to the shape of the area
  let spent = 0
  for (let j = 0; j <= i; j++) if (marks[j]!.t === 'fill' && all.get(j)?.paths.length) spent += refill(marks[j]!, marks, j, all)?.price ?? 0
  const at = patch(box, sheets), own = sheets.take(at)
  clip(own, at)
  try {
    own.fillStyle = css(m.c)
    own.fillRect(box.x - 1, box.y - 1, box.w + 2, box.h + 2)
    if (spent < RELAY) {
      for (const b of marks.slice(0, i)) {
        if (b.t === 'fill' || !meet(extent(b), box)) continue
        // whatever had the old colour takes on the new one, and what an eraser took away stays away
        yield* lay(own, b.t === 'eraser' ? { ...b, t: 'pen', c: m.c, o: 1 } : b.c === old.seed ? { ...b, c: m.c } : b, sheets)
      }
    } else {
      const { ink, glass } = yield* lines(marks, i, sheets)
      copy(glass, own, at)
      own.globalCompositeOperation = 'multiply'
      own.fillRect(box.x - 1, box.y - 1, box.w + 2, box.h + 2)
      own.globalCompositeOperation = 'lighter'
      copy(ink, own, at)
    }
    own.globalCompositeOperation = 'destination-in'
    own.fill(area)
    own.globalCompositeOperation = 'source-over'
    c.globalAlpha = m.o
    copy(own, c, at)
    c.globalAlpha = 1
  } finally {
    own.restore()
    sheets.give(own, box)
  }
}

/**
 * All lines before the i-th mark, kept from one fill to the next, so that the hundredth is no more work than the first,
 * nor is taking it back.
 * Two sheets, for the paint beneath can be of any colour: `glass` is how much of it shines through, `ink` what the lines add.
 */
function* lines(marks: readonly Mark[], i: number, sheets: Sheets): Generator<number, { ink: Ctx; glass: Ctx }> {
  const all = marks.slice(0, i).filter((m) => m.t !== 'fill'), own = sheets.lines ?? { ink: sheets.take(), glass: sheets.take(), laid: [] }, { laid } = own
  if (!sheets.lines || laid.length > all.length || laid.some((m, j) => m !== all[j])) {
    laid.length = 0
    for (const [c, color] of [[own.ink, 0], [own.glass, WHITE]] as const) { c.fillStyle = css(color); c.fillRect(-1, -1, BOARD_W + 2, BOARD_H + 2) }
  }
  // whoever is stopped on the way has to begin again
  sheets.lines = null
  try {
    for (const b of all.slice(laid.length)) {
      const plain = b.t === 'eraser' ? { ...b, t: 'pen' as Tool, o: 1 } : null
      yield* lay(own.ink, plain ? { ...plain, c: 0 } : b, sheets)
      yield* lay(own.glass, plain ? { ...plain, c: WHITE } : b.t === 'marker' ? b : { ...b, c: 0 }, sheets)
      laid.push(b)
    }
    sheets.lines = own
  } finally {
    if (!sheets.lines) { sheets.give(own.ink); sheets.give(own.glass) }
  }
  return own
}

/* ------------------------------------------------------------------ all of them */

/** The box the i-th mark can touch. A fill may have found nothing to cover. */
function where(marks: readonly Mark[], i: number): Box | null {
  if (marks[i]!.t !== 'fill') return extent(marks[i]!)
  const flood = floods(marks.slice(0, i + 1)).get(i)
  return flood ? spread(flood, marks.slice(0, i)).box : null
}

/** Draws the i-th mark on top of the others. */
const draw = (c: Ctx, marks: readonly Mark[], i: number, sheets: Sheets) => (marks[i]!.t === 'fill' ? pour(c, marks, i, sheets) : lay(c, marks[i]!, sheets))

/**
 * How much finer than the screen to draw a picture so many pixels wide, each way. Some browsers know only four steps
 * between ink and paper, and a nearly level line shows stairs; made twice as large and then smaller again it has none.
 */
export const finer = (px: number) => (px <= 1400 ? 2 : 1)

export function paintMarks(ctx: Ctx, marks: readonly Mark[], width: number, o: { paper?: string | null } = {}) {
  const t = ctx.getTransform(), px = Math.max(1, Math.round(width * Math.hypot(t.a, t.b))), fine = finer(px), w = px * fine, h = Math.max(1, Math.round((px * BOARD_H) / BOARD_W)) * fine
  const sheets = new Sheets(w, h, w / BOARD_W, fine), own = sheets.take()
  for (let i = 0; i < marks.length; i++) { const steps = draw(own, marks, i, sheets); while (!steps.next().done); }
  const height = (width * BOARD_H) / BOARD_W
  ctx.save()
  if (o.paper !== null) { ctx.fillStyle = o.paper ?? '#fff'; ctx.fillRect(0, 0, width, height) }
  ctx.drawImage(own.canvas, 0, 0, width, height)
  ctx.restore()
  scrap(own)
  sheets.scrap()
  // nobody draws this one again
  bare = false
}

/* ------------------------------------------------------------------ the paper on screen */

/** How much work may lie between a picture and the next one, in microseconds, and the bytes all of them may take up. */
const PATIENCE = 6000, ALBUM = 72e6
/** Milliseconds of a frame the drawing may take while it catches up; a few more at first, so that a small one is there at once. */
const SLICE = 10, FIRST = 16

/** A picture of an earlier moment. */
interface Photo { marks: readonly Mark[]; c: Ctx }

/** The finished drawing on one canvas, the strokes in progress over it, both put on screen in one go. */
export class Paper {
  readonly view = document.createElement('canvas')
  /** Pixels per board unit. */
  scale = 0
  /** How many steps of undo or redo lie between now and the moment that showed exactly these marks. */
  far: (marks: readonly Mark[]) => number = () => 0
  private out = this.view.getContext('2d', { alpha: false })!
  private sheets = new Sheets(1, 1, 1)
  private base = this.sheets.take()
  private wets: Wet[] = []
  /** What was last given to ink(). */
  private now: [marks: readonly Mark[], tip: readonly number[] | null] | null = null
  /** Finished strokes that are not in the drawing yet, with the mark each became and its place among the others. */
  private late: { wet: Wet; m: Mark | undefined; at: number }[] = []
  /** What `base` is a picture of, at every moment, and what it is on its way to. `blur`: only an enlarged one. */
  private shown: readonly Mark[] = []
  private goal: readonly Mark[] = []
  private blur = false
  private job: Generator<number, void> | null = null
  private frame = 0
  /** When all of it is to be drawn again, and how long to wait the next time something fails. */
  private soon = 0
  private wait = 1000
  /** How much of a slice a slow graphics chip can take. */
  private pace = 1
  /** Where the drawing has changed since it was last put on screen. */
  private news: Box | null = null
  private album: Photo[] = []

  constructor() { this.view.addEventListener('contextrestored', this.lost) }

  /** In pixels of the canvas; `fine` of them make one of the screen, each way. */
  size(w: number, h: number, fine = 1) { if (this.view.width !== w || this.view.height !== h || this.sheets.fine !== fine || !this.scale) this.anew(w, h, fine) }
  /** Gives every canvas its size again and draws everything once more. That brings back what the browser has lost; it does not always say so. */
  redraw() {
    this.later()
    if (!this.scale) return
    blank()
    this.anew(this.view.width, this.view.height)
  }
  private anew(w: number, h: number, fine = this.sheets.fine) {
    const was = this.scale && this.shown.length ? this.base : null, { now } = this
    this.release(was)
    this.scale = w / BOARD_W
    this.safely(() => {
      this.view.width = w
      this.view.height = h
      this.sheets = new Sheets(w, h, this.scale, fine, this.lost)
      this.out.setTransform(this.scale, 0, 0, this.scale, 0, 0)
      this.base = this.sheets.take()
      // the old picture stands in until the new one is ready
      if (was) { this.base.drawImage(was.canvas, 0, 0, BOARD_W, BOARD_H); scrap(was) } else this.shown = []
      this.blur = !!was
      this.news = PAGE
    })
    this.show(this.goal)
    if (now) this.ink(...now)
  }
  /** Whatever goes wrong with the picture, the drawing is safe. A browser that has no canvas or no pattern to give may have one in a while. */
  private safely(work: () => void) {
    let well = true
    try { work() } catch (e) { well = false; this.stop(); console.warn('The paper will be drawn again:', e) }
    if (well && !bare) { if (!this.job) this.wait = 1000; return }
    bare = false
    if (this.soon) return
    this.later(this.wait)
    this.wait = Math.min(60_000, this.wait * 2)
  }
  /** When to draw all of it again; with nothing, not at all. */
  private later(ms?: number) {
    clearTimeout(this.soon)
    this.soon = ms === undefined ? 0 : window.setTimeout(() => this.redraw(), ms)
  }
  private lost = () => this.later(50)

  /** Puts exactly these marks on the paper. Any stroke in progress is gone. */
  show(marks: readonly Mark[]) {
    const { goal } = this, more = goal.length < marks.length && goal.every((m, i) => m === marks[i])
    // a stroke that has just become a mark stays as it is until the drawing has caught up with it
    for (const wet of this.wets) this.late.push({ wet, m: marks[marks.length - 1], at: marks.length - 1 })
    this.wets = []
    this.now = null
    if (!more) this.forget(() => true)
    this.goal = marks
    this.stop()
    if (!this.scale) return
    this.job = this.work(marks)
    this.run(FIRST)
  }

  /** Works on the drawing for so many ms, shows how far it has come, and goes on in the next frame. */
  private run(most = SLICE, last = 0) {
    const now = performance.now(), end = now + most
    if (last) this.pace = clamp(this.pace * (now - last > 40 ? 0.6 : 1.3), 0.15, 1)
    this.safely(() => {
      // what comes next is known before it is done; something is done in every slice, however much it is
      for (let load = 0, next = 0; this.job && (!load || load + next < most * 1000 * this.pace) && performance.now() < end;) {
        load += next
        const step = this.job.next()
        if (step.done) this.job = null; else next = step.value
      }
      this.forget((l) => this.shown[l.at] === l.m)
      if (this.news) this.put(this.news)
      this.news = null
    })
    if (this.job) this.frame = requestAnimationFrame(() => this.run(SLICE, now))
  }
  /** Does all that is left to do at once, for whoever makes pictures and not frames. */
  finish() {
    cancelAnimationFrame(this.frame)
    while (this.job) this.run(Infinity)
  }
  private stop() {
    cancelAnimationFrame(this.frame)
    this.job?.return()
    this.job = null
  }
  private forget(which: (l: { m: Mark | undefined; at: number }) => boolean) {
    this.late = this.late.filter((l) => { if (!which(l)) return true; this.news = join(this.news, l.wet.drop()); return false })
  }

  /** Brings the drawing up to these marks. Whenever it stops, `base` is the picture of `shown`, so it can be sent home at any time. */
  private *work(marks: readonly Mark[]): Generator<number, void> {
    const { base, sheets, scale: k, shown } = this, page = patch(PAGE, sheets), photo = this.latest(marks), held = photo?.marks.length ?? 0
    const sum = (from: number) => { let all = 0; for (let i = from; i < marks.length; i++) all += cost(marks[i]!, k); return all }
    let same = 0
    while (same < shown.length && same < marks.length && shown[same] === marks[same]) same++
    if (same && (same < shown.length || this.blur)) {
      // something has gone: draw it again from the latest picture on the way, beside the one that is on screen
      let area: Box | null = null
      if (this.blur || sum(held) > PATIENCE * 2 || marks.length - same > 9) area = PAGE
      else for (const list of [shown, marks]) for (let i = same; i < list.length; i++) area = join(area, where(list, i))
      if (area) {
        const at = area === PAGE ? page : patch(area, sheets), to = sheets.take(at)
        clip(to, at)
        try {
          if (photo) copy(photo.c, to, at)
          if (area === PAGE) yield* this.add(to, marks, held)
          else {
            for (let i = held; i < marks.length; i++) { const b = where(marks, i); if (b && meet(b, area)) yield* draw(to, marks, i, sheets) }
          }
          copy(to, base, at, true)
        } finally {
          to.restore()
          sheets.give(to, area)
        }
        this.news = join(this.news, area)
      }
      this.blur = false
      this.shown = marks
      return
    }
    if (!same && shown.length) { wipe(base, PAGE); this.shown = []; this.blur = false; this.news = PAGE }
    if (held > same && sum(same) > PATIENCE) {
      copy(photo!.c, base, page, true)
      this.shown = photo!.marks
      this.news = PAGE
    }
    yield* this.add(base, marks, this.shown.length, (i) => {
      this.shown = i + 1 < marks.length ? marks.slice(0, i + 1) : marks
      this.news = join(this.news, where(marks, i))
    })
  }

  /** Draws the marks from the n-th on, and takes a picture now and then for undo to start from: the nearer the end, the more often. */
  private *add(c: Ctx, marks: readonly Mark[], n: number, done?: (i: number) => void): Generator<number, void> {
    const { sheets, scale: k } = this
    let rest = 0, since = 0
    for (let i = n; i < marks.length; i++) rest += cost(marks[i]!, k)
    for (let i = n; i > 0 && since < PATIENCE && !this.album.some((p) => p.marks.length === i && p.marks[i - 1] === marks[i - 1]); i--) since += cost(marks[i - 1]!, k)
    for (let i = n; i < marks.length; i++) {
      yield* draw(c, marks, i, sheets)
      done?.(i)
      const work = cost(marks[i]!, k)
      rest -= work
      since += work
      if (since < Math.max(PATIENCE, rest)) continue
      since = 0
      const photo = { marks: marks.slice(0, i + 1), c: sheets.take() }
      copy(c, photo.c, patch(PAGE, sheets))
      this.paste(photo)
    }
  }

  /**
   * The strokes in progress. Their points may grow; another mark in the same place is drawn instead. `tip`: the loose end
   * up to the pointer, points that may still change; a twin sees it mirrored.
   */
  ink(marks: readonly Mark[], tip: readonly number[] | null) {
    this.now = marks.length ? [marks, tip] : null
    if (this.scale) this.safely(() => this.wet(marks, tip))
  }
  private wet(marks: readonly Mark[], tip: readonly number[] | null) {
    const { scale: k } = this
    if (!marks.length) {
      let area: Box | null = null
      for (const wet of this.wets) area = join(area, wet.drop())
      this.wets = []
      if (area) this.put(area)
      return
    }
    const areas = marks.map((m, i) => {
      const was = this.wets[i], gone = was && was.m !== m ? was.drop() : null
      if (was?.m !== m) this.wets[i] = new Wet(m, k, this.sheets)
      return join(gone, this.wets[i]!.grow(m.p.length / 3, tip && i ? tip.map((v, j) => (j % 3 ? v : BOARD_W - v)) : tip))
    })
    // a twin is mostly far away: two small patches rather than a wide one
    const [a, b] = areas, close = a && b && meet(a, b)
    for (const area of close ? [join(a, b)] : areas) if (area) this.put(area)
  }

  /** Draws a mark where nobody sees it: what a tool needs is there afterwards. */
  ready(m: Mark) {
    if (this.scale) this.safely(() => {
      const own = this.sheets.take(patch(extent(m), this.sheets)), steps = lay(own, m, this.sheets)
      while (!steps.next().done);
      this.sheets.give(own, extent(m))
    })
  }

  /** The latest picture on the way to these marks. */
  private latest(marks: readonly Mark[]): Photo | null {
    let best: Photo | null = null
    for (const p of this.album) if (p.marks.length <= marks.length && p.marks.length > (best?.marks.length ?? 0) && p.marks.every((m, i) => m === marks[i])) best = p
    return best
  }
  private paste(photo: Photo) {
    const { album } = this
    album.push(photo)
    album.sort((a, b) => a.marks.length - b.marks.length)
    // when there are too many, drop the one least missed: cheap to draw again, or far from now
    if (album.length <= clamp(Math.floor(ALBUM / (this.view.width * this.view.height * 4)), 3, 12)) return
    let least = 0, worst = Infinity
    album.forEach((p, i) => {
      if (p === photo) return
      let work = 0
      for (let j = album[i - 1]?.marks.length ?? 0; j < p.marks.length; j++) work += cost(p.marks[j]!, this.scale)
      const v = work / (1 + Math.min(1e6, this.far(p.marks)))
      if (v < worst) { worst = v; least = i }
    })
    for (const p of album.splice(least, 1)) this.sheets.give(p.c)
  }

  /** Gives back every canvas but the one on screen, and one more if it is still needed. */
  private release(keep: Ctx | null) {
    this.later()
    this.stop()
    this.forget(() => true)
    for (const wet of this.wets) wet.drop()
    this.wets = []
    for (const p of this.album) scrap(p.c)
    this.album = []
    this.sheets.scrap()
    if (this.base !== keep) scrap(this.base)
  }
  dispose() {
    this.release(null)
    scrap(this.out)
    this.scale = 0
  }

  /**
   * Shows a part of the drawing with the strokes in progress over it. Straight on the screen: nobody sees a canvas
   * before the browser has the turn again.
   */
  private put(area: Box) {
    const { out, base, sheets } = this, at = patch(area, sheets)
    if (!at.w || !at.h) return
    clip(out, at)
    out.fillStyle = '#fff'
    out.fillRect(-1, -1, BOARD_W + 2, BOARD_H + 2)
    copy(base, out, at)
    for (const wet of [...this.late.map((l) => l.wet), ...this.wets]) if (wet.whole && meet(wet.whole, area)) wet.show(out, at, true)
    out.restore()
  }
}
