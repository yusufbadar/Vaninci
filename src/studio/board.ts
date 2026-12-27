/**
 * The drawing board: paper, pens and the hand that holds them.
 *
 * A plain class that builds its own elements inside a host. What is on the paper is a list of marks and
 * nothing else; the renderer turns marks into ink, and History remembers which marks were there before.
 */
import './board.css'
import { type Flood, floods } from '../engine/flood.ts'
import { mirrored } from '../engine/shapes.ts'
import { BOARD_H, BOARD_W, type Mark, type Primitive, type Tool } from '../engine/types.ts'
import { type Can, FREE, History, Room, settle, type Terms } from './history.ts'
import { around, colorAt, finer, gapOf, lengths, nearest, Paper, rope } from './raster.ts'

export { paintMarks } from './raster.ts'

export type BoardTool = Tool | 'pick'
export interface BoardSettings { tool: BoardTool; color: number; size: number; opacity: number; mirror: boolean }
export interface BoardEvents {
  /** A stroke began (with its first point), turned into a cleaner one because the hand held still (with all its points), or was abandoned (null). */
  live?(mark: Mark | null, mirror: boolean): void
  /** Further x, y, pressure triples of the live stroke; the receiver takes ownership. */
  more?(pts: Float32Array): void
  /** Shape tools: the corner being dragged. */
  drag?(x: number, y: number): void
  change?(marks: Mark[], why: 'draw' | 'undo' | 'redo' | 'clear' | 'load'): void
  history?(can: Can): void
  pick?(color: number): void
}

const clamp = (v: number, lo: number, hi: number) => (v < lo ? lo : v > hi ? hi : v)
const SHAPES = new Set<BoardTool>(['line', 'rect', 'ellipse', 'triangle', 'star'])
/** What draws lines by hand. */
const LINES = new Set<BoardTool>(['pencil', 'pen', 'brush', 'marker'])

/* ------------------------------------------------------------------ the hand */

/** Shift: lines in steps of 45 degrees, boxes with four equal sides. */
export function constrain(t: BoardTool, ax: number, ay: number, bx: number, by: number): [number, number] {
  const dx = bx - ax, dy = by - ay
  if (t === 'line') {
    const turn = (Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) * Math.PI) / 4, l = Math.hypot(dx, dy)
    return [ax + Math.cos(turn) * l, ay + Math.sin(turn) * l]
  }
  const side = Math.max(Math.abs(dx), Math.abs(dy))
  return [ax + (dx < 0 ? -side : side), ay + (dy < 0 ? -side : side)]
}

/** How much of the pressure each tool feels. The others are as wide as they are. */
const FEEL: Partial<Record<BoardTool, number>> = { pen: 1, pencil: 0.7, brush: 0.6 }

/** How far a hand trembles, in css pixels. */
export const SHAKE: Record<string, number> = { mouse: 1.6, touch: 1.8, pen: 1.2 }
/** How long it is averaged to either side, in ms; the turn that makes a corner, and the pixels before and behind it that count. */
const WIDE = 100, SHARP = 0.96, ARM = 12

/** Where the pointer was and when, how heavy, how far it had come in pixels. It lies between two places that stay, `lo` and `hi`; the average of the moment around it, `reach` ms wide. */
interface Sample { x: number; y: number; t: number; w: number; far: number; lo: number; hi: number; reach: number; ax: number; ay: number; aw: number }

/**
 * The average of the samples up to `reach` ms from the i-th, the further the less; or, of what each of them lost when it was
 * averaged itself. Beyond the places that stay the line goes on as if turned about them: so they do stay, and what is next
 * to them is steadied like the rest.
 */
function mean(s: readonly Sample[], i: number, lost: boolean): [x: number, y: number, w: number, off: number] {
  const { t, lo, hi, reach } = s[i]!, from = s[lo]!, to = s[hi]!
  const when = (j: number) => (j < lo ? 2 * from.t - s[2 * lo - j]!.t : j > hi ? 2 * to.t - s[2 * hi - j]!.t : s[j]!.t)
  let j = i, x = 0, y = 0, w = 0, off = 0, all = 0
  while (t - when(j - 1) < reach) j--
  for (let was = when(j - 1), at = when(j), next = 0; at - t < reach; was = at, at = next, j++) {
    next = when(j + 1)
    // each counts for the time it stands for
    const over = j < lo ? from : j > hi ? to : null, q = s[j < lo ? 2 * lo - j : j > hi ? 2 * hi - j : j]!, g = (1 - ((at - t) / reach) ** 2) ** 2 * clamp((next - was) / 2, 0.5, 20)
    let dx = lost ? q.x - q.ax : q.x, dy = lost ? q.y - q.ay : q.y, dw = lost ? q.w - q.aw : q.w
    if (over) { dx = lost ? -dx : 2 * over.x - dx; dy = lost ? -dy : 2 * over.y - dy; dw = lost ? -dw : 2 * over.w - dw }
    x += dx * g
    y += dy * g
    w += dw * g
    off += (dx * dx + dy * dy) * g
    all += g
  }
  return [x / all, y / all, w / all, off / all]
}

/**
 * Turns the jumps of a pointer into the line the hand meant, and its speed into weight. Every sample moves to the average
 * of the moment around it, unless it strays further than a hand trembles: then it was meant. Corners and ends stay where
 * they are. What the hand does next still matters a little, so the end of the line is loose until that is known.
 */
export class Hand {
  /** The pointer itself, in board units. */
  x = 0
  y = 0
  w = 0.5
  /** The end of the line that can still change, up to the pointer. */
  loose: number[] = []
  private s: Sample[] = []
  /** Samples that stay where they are: the start, then every corner. `next` is looked at next; `tip` is the sharpest of a bend that goes on, `bend` how sharp. */
  private stay = [0]
  private next = 1
  private tip = 0
  private bend = 0
  /** The first sample whose average can still change, and the first whose place in the line can. */
  private open = 0
  private sure = 1
  /** Where the last pixel of way ended; the last point of the line; the last one others were told of. */
  private mile: [number, number] = [0, 0]
  private put: [number, number] = [0, 0]
  private told: [number, number] = [0, 0]
  private v = 0.55
  private real = false
  private readonly k: number
  private readonly pen: boolean
  private readonly shake: number
  private readonly feel: number
  private readonly gap: number
  /** `k`: css pixels per board unit. `pen`: it may know how hard it is pressed. `shake`: how far it trembles, in pixels. */
  constructor(tool: BoardTool, k: number, pen: boolean, shake: number) {
    this.k = k
    this.pen = pen
    this.shake = shake / k
    this.feel = FEEL[tool] ?? 0
    this.gap = Math.max(0.8, 0.7 / k)
  }
  start(x: number, y: number, t: number, press: number): number[] {
    // exactly half is how a browser says that a pen cannot tell; many pens begin at nothing and mean it
    this.real = this.pen && press !== 0.5
    this.x = x
    this.y = y
    this.w = this.want(press)
    this.add(t, 0)
    this.mile = this.put = this.told = [x, y]
    return [x, y, this.w]
  }
  /** Follows the pointer. Gives the point as it is to those who cannot wait, when it is far enough from the last one. */
  move(x: number, y: number, t: number, press: number): number[] {
    const { s, k, mile, told } = this, was = s[s.length - 1]!, way = Math.hypot(x - this.x, y - this.y) * k
    t = Math.max(was.t + 1, t)
    if (this.pen && press > 0 && press !== 0.5) this.real = true
    // a mouse that rests says nothing, but it was there all the time
    const rest = t - was.t > 40 && way < 6
    if (rest) this.add(t - 16, was.far)
    this.v += (way / (t - was.t) - this.v) * (1 - Math.exp((was.t - t) / 45))
    this.w += (this.want(press) - this.w) * (1 - Math.exp(-way / k / (this.real ? 5 : 26)))
    this.x = x
    this.y = y
    // more than a sample every four ms, or every half pixel, says nothing new
    const last = s[s.length - 1]!, before = s[s.length - 2], step = before ? Math.hypot(last.x - before.x, last.y - before.y) * k : 9
    if (!rest && before && (step < 0.5 || (step < 4 && last.t - before.t < 4))) s.pop()
    const on = Math.hypot(x - mile[0], y - mile[1]) * k
    this.add(t, s[s.length - 1]!.far + (on < 1 ? 0 : on))
    if (on >= 1) this.mile = [x, y]
    if (Math.hypot(x - told[0], y - told[1]) < this.gap) return []
    this.told = [x, y]
    return [x, y, this.w]
  }
  private add(t: number, far: number) { this.s.push({ x: this.x, y: this.y, t, w: this.w, far, lo: 0, hi: 0, reach: 0, ax: this.x, ay: this.y, aw: this.w }) }

  /** The points of the line that have become certain. */
  flow(end = false): number[] {
    const { s, stay } = this, last = s.length - 1, out: number[] = []
    this.look()
    while (stay.length > 1 && stay[1]! <= this.open) stay.shift()
    const ends = [...stay, ...(this.bend ? [this.tip] : []), last], known = s[this.bend ? this.tip : Math.min(this.next, last)]!.t
    for (let i = this.open, e = 0; i <= last; i++) {
      while (e + 2 < ends.length && ends[e + 1]! <= i) e++
      const q = s[i]!, lo = ends[e]!, hi = ends[e + 1]!
      q.lo = lo
      q.hi = hi
      q.reach = i === lo || i === hi ? 0 : Math.min(WIDE, s[hi]!.t - s[lo]!.t);
      [q.ax, q.ay, q.aw] = q.reach ? mean(s, i, false) : [q.x, q.y, q.w]
    }
    while (this.open < last && known - s[this.open]!.t > WIDE) this.open++
    for (; this.sure <= last && (end || known - s[this.sure]!.t > WIDE * 2); this.sure++) this.put = this.line(this.sure, this.put, out)
    this.loose = []
    for (let i = this.sure, at = this.put; i <= last; i++) at = this.line(i, at, this.loose)
    return out
  }
  /** Where the pen will be in so many ms if it goes on as it does now, though never more than 16 pixels away. */
  ahead(ms: number): number[] {
    const { s, x, y, w } = this, last = s.length - 1, { t } = s[last]!
    let i = last
    while (i > 0 && t - s[i]!.t < 10) i--
    const dx = x - s[i]!.x, dy = y - s[i]!.y, way = Math.hypot(dx, dy), d = Math.min(ms / (t - s[i]!.t), 16 / this.k / way)
    return way ? [x + dx * d, y + dy * d, w] : []
  }
  /** All that is left once the pen is up, at that time. A stroke still flying then runs out thin, as if the pen had left the paper on its way. */
  end(t = Infinity): number[] {
    const { k } = this, out = this.flow(true), rested = t - this.s[this.s.length - 1]!.t > 50, long = this.feel && !this.real && !rested ? clamp((this.v - 0.35) * 60, 0, 36) / k : 0
    let far = 0, { x, y } = this
    for (let i = out.length - 3; i >= 0 && far < long; i -= 3) {
      far += Math.hypot(out[i]! - x, out[i + 1]! - y)
      x = out[i]!
      y = out[i + 1]!
      const near = Math.min(1, far / long)
      out[i + 2] = out[i + 2]! * (0.1 + 0.9 * near * (2 - near))
    }
    return out
  }

  /** Adds the i-th sample to the line, moved to where it belongs, unless it is too close to the last point. */
  private line(i: number, at: [number, number], out: number[]): [number, number] {
    const q = this.s[i]!
    let { x, y, w } = q
    if (q.reach) {
      const [dx, dy, dw, off] = mean(this.s, i, true)
      // averaging flattens every bend: put back what was lost on the whole
      x = q.ax + dx
      y = q.ay + dy
      w = clamp(q.aw + dw, 0, 1)
      const meant = Math.max(0, 1 - this.shake ** 2 / (off || 1e-9))
      x += (q.x - x) * meant
      y += (q.y - y) * meant
    }
    const far = Math.hypot(x - at[0], y - at[1])
    if (far < (q.reach ? this.gap : 0.05)) return at
    out.push(x, y, w)
    // given twice, a corner stays sharp
    if (!q.reach && i < this.s.length - 1) out.push(x, y, w)
    return [x, y]
  }
  /** Looks for corners, as far as enough of the way behind them is known. The last sample may still be replaced. */
  private look() {
    const { s } = this, last = s.length - 2
    for (; this.next < last; this.next++) {
      const i = this.next, q = s[i]!
      let a = i, b = i
      while (a > 0 && i - a < 300 && q.far - s[a]!.far < ARM) a--
      while (b < last && b - i < 300 && s[b]!.far - q.far < ARM) b++
      const to = s[b]!, from = s[a]!, behind = to.far - q.far
      if (behind < ARM && b - i < 300) return
      const ux = q.x - from.x, uy = q.y - from.y, vx = to.x - q.x, vy = to.y - q.y
      const turn = Math.min(behind, q.far - from.far) < ARM * 0.75 ? 0 : Math.acos(clamp((ux * vx + uy * vy) / (Math.hypot(ux, uy) * Math.hypot(vx, vy) || 1), -1, 1))
      if (this.bend && (turn < SHARP || q.far - s[this.tip]!.far > ARM)) { this.stay.push(this.tip); this.bend = 0 }
      if (turn >= SHARP && turn > this.bend) { this.bend = turn; this.tip = i }
    }
  }
  private want(press: number) {
    if (!this.feel) return 0.5
    return 0.5 + (clamp(this.real ? press ** 0.65 : 0.2 + 0.55 / (1 + (this.v / 0.7) ** 1.3), 0.03, 1) - 0.5) * this.feel
  }
}

/* ------------------------------------------------------------------ hold still, and the line is put right */

/** What a stroke was meant to be: a straight line, or the corners or the curve of a closed shape, as x, y pairs. */
export interface Form { p: number[]; closed: boolean }

/** An angle that is nearly level or upright is meant to be. */
const level = (a: number, near: number) => { const to = (Math.round(a / (Math.PI / 2)) * Math.PI) / 2; return Math.abs(a - to) < near ? to : a }

/** The clean shape a stroke with these points looks like, or null: most look like nothing but themselves. */
export function formOf(prim: Primitive, stroke: readonly number[]): Form | null {
  // a straight line goes from where the hand began to where it is
  if (prim.type === 'line') return { p: [...stroke.slice(0, 2), ...stroke.slice(-3, -1)], closed: false }
  if (prim.type === 'ellipse') {
    const r = (prim.rx + prim.ry) / 2, round = Math.abs(prim.rx - prim.ry) < r * 0.12, [a, b] = round ? [r, r] : [prim.rx, prim.ry], turn = level(prim.rot, 0.14), c = Math.cos(turn), s = Math.sin(turn)
    return { p: Array.from({ length: 48 }, (_, i) => { const u = a * Math.cos((i / 24) * Math.PI), v = b * Math.sin((i / 24) * Math.PI); return [prim.cx + u * c - v * s, prim.cy + u * s + v * c] }).flat(), closed: true }
  }
  if (prim.type !== 'polygon') return null
  const p = [...prim.corners], n = p.length / 2, sides = Array.from({ length: n }, (_, i) => { const j = (i + 1) % n, x = p[j * 2]! - p[i * 2]!, y = p[j * 2 + 1]! - p[i * 2 + 1]!; return { i, j, x, y, l: Math.hypot(x, y) } })
  if (n === 4 && sides.every((a, i) => { const b = sides[(i + 1) % 4]!; return Math.abs(a.x * b.x + a.y * b.y) < 0.24 * a.l * b.l })) {
    // nearly a rectangle is one, nearly a square too. Its sides agree on how it is turned.
    const lean = (f: (a: number) => number) => sides.reduce((sum, a) => sum + f(4 * Math.atan2(a.y, a.x)) * a.l, 0), turn = level(Math.atan2(lean(Math.sin), lean(Math.cos)) / 4, 0.12), c = Math.cos(turn), s = Math.sin(turn)
    const cx = (p[0]! + p[2]! + p[4]! + p[6]!) / 4, cy = (p[1]! + p[3]! + p[5]! + p[7]!) / 4, at = sides.map(({ i }) => { const x = p[i * 2]! - cx, y = p[i * 2 + 1]! - cy; return [x * c + y * s, y * c - x * s] as const })
    let a = at.reduce((sum, [u]) => sum + Math.abs(u) / 4, 0), b = at.reduce((sum, [, v]) => sum + Math.abs(v) / 4, 0)
    if (Math.abs(a - b) < (a + b) * 0.06) a = b = (a + b) / 2
    return { p: at.flatMap(([u, v]) => { const x = u < 0 ? -a : a, y = v < 0 ? -b : b; return [cx + x * c - y * s, cy + x * s + y * c] }), closed: true }
  }
  const { i, j, x, y } = sides.reduce((a, b) => (b.l > a.l ? b : a)), angle = Math.atan2(y, x)
  if (level(angle, 0.09) !== angle) { const d = Math.abs(x) > Math.abs(y) ? 1 : 0; p[i * 2 + d] = p[j * 2 + d] = (p[i * 2 + d]! + p[j * 2 + d]!) / 2 }
  return { p, closed: true }
}

/**
 * The shape after a hand has pulled at it from one place to another: a line ends where the hand is, anything else grows and
 * turns about its middle. A hand that holds still moves up to `slack` and means nothing by it.
 */
export function pulled({ p, closed }: Form, from: readonly [number, number], to: readonly [number, number], slack: number, square = false): number[] {
  if (!closed) {
    const [ax, ay] = p as [number, number], l = Math.hypot(to[0] - ax, to[1] - ay), a = level(Math.atan2(to[1] - ay, to[0] - ax), 0.04)
    return [ax, ay, ...(square ? constrain('line', ax, ay, ...to) : [ax + Math.cos(a) * l, ay + Math.sin(a) * l])]
  }
  const far = Math.hypot(to[0] - from[0], to[1] - from[1]), on = far > slack ? 1 - slack / far : 0, dx = (to[0] - from[0]) * on, dy = (to[1] - from[1]) * on
  const b = around(p, 0, p.length / 2, 0, 2), cx = b.x + b.w / 2, cy = b.y + b.h / 2, ux = from[0] - cx, uy = from[1] - cy, vx = ux + dx, vy = uy + dy, u = Math.hypot(ux, uy)
  if (!on || u < 1) return p
  const turn = Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy), a = Math.sign(turn) * Math.max(0, Math.abs(turn) - 0.1), size = Math.hypot(vx, vy) / u, c = Math.cos(a) * size, s = Math.sin(a) * size
  return p.map((_, i) => { const x = p[i & ~1]! - cx, y = p[i | 1]! - cy; return i & 1 ? cy + x * s + y * c : cx + x * c - y * s })
}

/** The points of a stroke on their way into a shape: at 0 where the hand drew them, at 1 where they belong. */
export function into(raw: readonly number[], shape: readonly number[], closed: boolean, t: number): number[] {
  const n = raw.length / 3, out: number[] = []
  let w = 0
  for (let i = 0; i < n; i++) w += raw[i * 3 + 2]! / n
  if (t < 1) {
    const way = lengths(raw), all = way[n - 1]! || 1
    for (let i = 0; i < n; i++) {
      const [x, y, was] = [raw[i * 3]!, raw[i * 3 + 1]!, raw[i * 3 + 2]!], s = way[i]! / all
      const [, tx, ty] = closed ? nearest(shape, 2, true, x, y) : [0, shape[0]! + (shape[2]! - shape[0]!) * s, shape[1]! + (shape[3]! - shape[1]!) * s]
      out.push(x + (tx - x) * t, y + (ty - y) * t, was + (w - was) * t)
    }
    return out
  }
  // a corner given twice stays sharp
  const twice = closed && shape.length < 20
  for (let i = 0; i < shape.length; i += 2) { out.push(shape[i]!, shape[i + 1]!, w); if (twice && i) out.push(shape[i]!, shape[i + 1]!, w) }
  if (closed) out.push(shape[0]!, shape[1]!, w)
  return out
}

/** The part of the painter that knows a circle when it sees one. Fetched when somebody draws a line, not before. */
let ruler: ((m: Mark) => { prim: Primitive }) | null = null, fetching = false
function fetchRuler() {
  if (ruler || fetching) return
  fetching = true
  import('../engine/scene/clean.ts').then((m) => { ruler = m.inkOf }, () => { fetching = false })
}

/* ------------------------------------------------------------------ the spray can */

/** Milliseconds between two bursts of a spray can, and how many of them holding still can add up to. */
export const PUFF = 28
const CAN = 1500

/**
 * A spray can. It paints by the clock while it is held down, moving or not, and at least so often along the way,
 * so that the paint is thick where the hand is slow. Every burst is a point of the mark, rounded as the shared
 * copy will be: the dots follow from the points, and must not jump when the stroke is finished.
 */
export class SprayCan {
  private x = 0
  private y = 0
  private next = 0
  private left = CAN
  private last: [number, number] = [NaN, NaN]
  private readonly step: number
  constructor(size: number) { this.step = gapOf(size) }
  move(x: number, y: number, t: number): number[] {
    this.x = x
    this.y = y
    return Math.hypot(x - this.last[0], y - this.last[1]) < this.step ? this.hold(t) : this.burst(t)
  }
  /** What has come out by now. */
  hold(t: number): number[] {
    if (t < this.next || this.left <= 0) return []
    this.left--
    return this.burst(t)
  }
  private burst(t: number): number[] {
    this.next = t + PUFF
    this.last = [Math.round(this.x * 4) / 4, Math.round(this.y * 4) / 4]
    return [...this.last, 0.5]
  }
}

/* ------------------------------------------------------------------ a drawing that draws itself */

/** When the pen reaches every point, in ms: quick along straights, careful in corners, gentle at both ends. */
export function pace(p: ArrayLike<number>, speed = 1): Float64Array {
  const n = p.length / 3, at = new Float64Array(n), far = new Float64Array(n), way = new Float64Array(n), v = new Float64Array(n)
  for (let i = 1; i < n; i++) way[i] = way[i - 1]! + (far[i] = Math.hypot(p[i * 3]! - p[i * 3 - 3]!, p[i * 3 + 1]! - p[i * 3 - 2]!))
  const top = (260 + 26 * Math.sqrt(way[n - 1]!)) * speed, push = 4200 * speed * speed
  // a and b: a dozen units before the point and behind it
  for (let i = 0, a = 0, b = 0; i < n; i++) {
    while (way[i]! - way[a + 1]! >= 12) a++
    while (b < n - 1 && way[b]! - way[i]! < 12) b++
    const ux = p[i * 3]! - p[a * 3]!, uy = p[i * 3 + 1]! - p[a * 3 + 1]!, wx = p[b * 3]! - p[i * 3]!, wy = p[b * 3 + 1]! - p[i * 3 + 1]!
    const straight = (1 + (ux * wx + uy * wy) / (Math.hypot(ux, uy) * Math.hypot(wx, wy) || 1)) / 2
    v[i] = i && i < n - 1 ? top * (0.18 + 0.82 * straight ** 3) : Math.min(top, 70 * speed)
  }
  for (let i = 1; i < n; i++) v[i] = Math.min(v[i]!, Math.sqrt(v[i - 1]! ** 2 + 2 * push * far[i]!))
  for (let i = n - 2; i >= 0; i--) v[i] = Math.min(v[i]!, Math.sqrt(v[i + 1]! ** 2 + 2 * push * far[i + 1]!))
  // a point in the same place again is spray coming out
  for (let i = 1; i < n; i++) at[i] = at[i - 1]! + (far[i]! > 0 ? (2000 * far[i]!) / (v[i - 1]! + v[i]!) : PUFF / speed)
  return at
}
/** How long the pen is in the air on its way to a stroke that starts so far away. */
export const lift = (far: number) => Math.min(420, 130 + 0.35 * far)

interface Player { begin(m: Mark, first: number[]): void; more(pts: number[]): void; drag(x: number, y: number): void; end(m: Mark): void }

/** Draws the marks by the clock it is given. The function it returns takes the time in ms and says whether the drawing is done. */
export function perform(marks: readonly Mark[], speed: number, to: Player): (ms: number) => boolean {
  let i = 0, from = 0, held = 0, x = 500, y = 400
  let track: ArrayLike<number> | null = null, at: ArrayLike<number> = []
  return (ms) => {
    for (; i < marks.length; i++) {
      const m = marks[i]!, { p } = m, n = p.length / 3
      if (!track) {
        const start = from + lift(Math.hypot(p[0]! - x, p[1]! - y)) / speed
        if (ms < start) return false
        from = start
        held = 1
        if (m.t === 'fill') { to.end(m); x = p[0]!; y = p[1]!; continue }
        track = SHAPES.has(m.t) || m.t === 'spray' || n > 8000 ? p : rope(m, 1)
        at = SHAPES.has(m.t) ? [0, (260 + 0.9 * Math.hypot(p[n * 3 - 3]! - p[0]!, p[n * 3 - 2]! - p[1]!)) / speed] : pace(track, speed)
        to.begin(m, [p[0]!, p[1]!, p[2]!])
      }
      const now = ms - from, last = at.length - 1, end = Math.max(at[last]!, 60 / speed)
      if (SHAPES.has(m.t)) {
        const t = clamp(now / end, 0, 1), e = t * t * (3 - 2 * t)
        to.drag(p[0]! + (p[n * 3 - 3]! - p[0]!) * e, p[1]! + (p[n * 3 - 2]! - p[1]!) * e)
      } else {
        const out: number[] = []
        while (held <= last && at[held]! <= now) { out.push(track[held * 3]!, track[held * 3 + 1]!, track[held * 3 + 2]!); held++ }
        if (held <= last && m.t !== 'spray') {
          const a = held * 3 - 3, b = held * 3, t = (now - at[held - 1]!) / (at[held]! - at[held - 1]!)
          if (t > 0.05) out.push(track[a]! + (track[b]! - track[a]!) * t, track[a + 1]! + (track[b + 1]! - track[a + 1]!) * t, track[a + 2]! + (track[b + 2]! - track[a + 2]!) * t)
        }
        if (out.length) to.more(out)
      }
      if (now < end) return false
      from += end
      x = p[n * 3 - 3]!
      y = p[n * 3 - 2]!
      track = null
      to.end(m)
    }
    return ms >= from + 250 / speed
  }
}

/* ------------------------------------------------------------------ the bucket */

/**
 * The drawing with one more fill. Trying out colours is not drawing: when nothing came in between, paint in the same
 * place takes the place of the paint before it, or two hundred clicks would fill up the drawing.
 */
export function poured(marks: readonly Mark[], m: Mark): readonly Mark[] {
  const { length } = marks, now = floods([...marks, m]).get(length)
  if (!now?.paths.length) return marks
  const was = floods(marks)
  // with the mirror on, there are two at a time
  for (let i = length - 1; m.o === 1 && i >= length - 2 && marks[i]?.t === 'fill'; i--) {
    if (!alike(was.get(i), now)) continue
    // where a fill goes depends on what was there before it: in another list, it is another one
    const rest = [...marks.slice(0, i), ...marks.slice(i + 1).map((other) => ({ ...other })), m], all = floods(rest)
    if (alike(all.get(length - 1), now) && (i === length - 1 || alike(all.get(length - 2), was.get(length - 1)))) return rest
  }
  return [...marks, m]
}
const alike = (a: Flood | undefined, b: Flood | undefined) => !!a && !!b && a.paths.length === b.paths.length && a.paths.every((p, i) => p.length === b.paths[i]!.length && p.every((v, j) => v === b.paths[i]![j]))

/* ------------------------------------------------------------------ the board */

/** Who holds the pen when it is not a pointer. */
const KEYS = -1, SHOW = -2
/** How long a hand holds still to have its line put right, in ms; how long the line takes to get there; and the pixels that still count as holding still. */
const HOLD = 500, SETTLE = 140, STILL = 6
/** How far the wet ink runs ahead of a finger or a pen, in ms, for a picture is seen a little after it was drawn; and after how long without news it comes back. */
const LEAD = 10, PAUSE = 24

/**
 * Calls back when a hand has held still for `ms`, unless it is told to stop. It counts from picture to picture, and one picture never
 * counts for more than a tenth of a second: while a busy computer stands still, nobody can tell whether the hand does too. A
 * browser that keeps up reports where the pen has gone before it asks for the next picture; for one that does not, see `movedOn`.
 */
export function whenStill(ms: number, done: () => void): () => void {
  let left = ms, was = performance.now(), id = 0
  const look = () => {
    const now = performance.now()
    left -= Math.min(100, now - was)
    was = now
    if (left > 0) id = requestAnimationFrame(look); else done()
  }
  id = requestAnimationFrame(look)
  return () => cancelAnimationFrame(id)
}

/**
 * The first of these places, on screen and with their times, where a hand has clearly left `from`: did it go on without having held
 * still for `ms`? A browser with much to do can tell of a movement long after it happened, but it does say when that was. Null
 * while the hand is still there.
 */
export function movedOn(from: { x: number; y: number; t: number }, places: readonly { clientX: number; clientY: number; timeStamp: number }[], ms: number): boolean | null {
  const left = places.find((p) => Math.hypot(p.clientX - from.x, p.clientY - from.y) > STILL)
  return left ? left.timeStamp - from.t < ms : null
}

interface Live {
  by: number
  /** The stroke and, with the mirror on, its twin. Their points grow. */
  marks: Mark[]
  hand: Hand | null
  can: SprayCan | null
  terms: Terms
  /** How far the pen has come, in board units: a drawing holds only so much ink. */
  way: number
  /** When and where, on screen, it began. */
  t: number
  sx: number
  sy: number
  /** Movements that `hear` took in since it last told the painter, and when that was. While it is null, all news comes with `move`. */
  heard: { pts: number[]; t: number } | null
  /** How far it went, in screen pixels. */
  far: number
  /** Where the hand was last seen moving on, on screen, and when that was, by the clock of the events. */
  rx: number
  ry: number
  rt: number
  /** The shape it became because the hand held still: the hand's own line, where the hand was then, and when; and what it takes to go back, until it is certain that the hand did hold still. */
  form: { of: Form; raw: number[]; from: [number, number]; t: number; back: { hand: Hand; marks: Mark[] } | null } | null
}
interface Demo { marks: readonly Mark[]; stop(how: 'done' | 'stopped'): void }

const make = <K extends keyof HTMLElementTagNameMap>(tag: K, name: string, into: HTMLElement): HTMLElementTagNameMap[K] => {
  const e = document.createElement(tag)
  e.className = name
  e.ariaHidden = 'true'
  into.append(e)
  return e
}
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches
const MAC = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.userAgent)

export class Board {
  private settings: BoardSettings
  private events: BoardEvents
  private paper = new Paper()
  private past = new History()
  private room = new Room()
  private live: Live | null = null
  private demo: Demo | null = null
  private root: HTMLElement
  private ring: HTMLElement
  private middle: HTMLElement
  private loupe: HTMLCanvasElement
  private note: HTMLElement
  private voice: HTMLElement
  private off = new AbortController()
  private sizes: ResizeObserver
  /** Where the paper is on screen, and screen pixels per board unit. Read before a stroke, never during one. */
  private place: { x: number; y: number; k: number } | null = null
  /** The pointer as last seen, in screen pixels. */
  private at: { x: number; y: number; type: string; over: boolean } = { x: 0, y: 0, type: 'mouse', over: false }
  /** The crosshair of the arrow keys, in board units, once they are used. */
  private keys: { x: number; y: number } | null = null
  private picking: { id: number; color: number } | null = null
  /** The fingers on the glass and where each came down. The most there were at a time, when the first and the last of them landed, when the first one left, and how far any of them went. */
  private touches = new Map<number, [x: number, y: number]>()
  private tap = { most: 0, first: 0, last: 0, left: 0, far: 0 }
  private halt = false
  private contacting = false
  /** When a pen was last seen, and what a finger or a palm put on the paper last. */
  private penAt = -Infinity
  private dab: { before: readonly Mark[]; after: readonly Mark[]; t: number } | null = null
  private pulse = 0
  private rest = () => {}
  private moulding = 0
  private leading = 0
  private quiet = 0
  private dpr = 1

  constructor(host: HTMLElement, settings: BoardSettings, events: BoardEvents = {}) {
    this.settings = { ...settings }
    this.events = events
    const root = this.root = make('div', 'ink', host)
    root.ariaHidden = null
    root.tabIndex = 0
    root.role = 'application'
    root.ariaLabel = 'Paper. The arrow keys move the pen, Space lowers and lifts it.'
    this.paper.view.className = 'ink__view'
    root.append(this.paper.view)
    this.middle = make('div', 'ink__middle', root)
    this.ring = make('div', 'ink__ring', root)
    this.loupe = make('canvas', 'ink__loupe', root)
    if ('popover' in this.loupe) this.loupe.popover = 'manual'
    this.note = make('p', 'ink__note', root)
    this.voice = make('p', 'ink__voice', root)
    this.voice.ariaHidden = null
    this.voice.ariaLive = 'polite'
    this.paper.far = (marks) => this.past.far(marks)
    this.listen()
    this.sizes = new ResizeObserver(([e]) => this.fit(e!.contentRect.width, e!.devicePixelContentBoxSize?.[0]?.inlineSize))
    try { this.sizes.observe(root, { box: 'device-pixel-content-box' }) } catch { this.sizes.observe(root) }
    this.fit(root.clientWidth)
    this.ratio()
    this.tell()
  }

  get marks(): readonly Mark[] { return this.demo ? this.demo.marks : this.past.marks }
  /** While a stroke of the visitor's is in progress. */
  get busy(): boolean { return !!this.live && this.live.by !== SHOW }

  set(patch: Partial<BoardSettings>) {
    Object.assign(this.settings, patch)
    this.dress()
    this.ready()
  }
  /** Gets grain, hairs and dots ready as soon as there is a quiet moment, so that the first stroke of a tool is as quick as the next. */
  private ready() {
    clearTimeout(this.quiet)
    this.quiet = window.setTimeout(() => {
      const { tool, color, size, opacity } = this.settings
      if (this.busy) this.ready(); else if (tool !== 'pick' && tool !== 'fill') this.paper.ready({ t: tool, c: color, s: size, o: opacity, p: Array.from({ length: 16 }, (_, i) => [400 + i * 4, 400, 0.5]).flat() })
    }, 200)
  }

  undo(): boolean { return this.step('undo') }
  redo(): boolean { return this.step('redo') }
  /** `shown`: also in words on the paper, for those who did not press a button that says so. */
  private step(way: 'undo' | 'redo', shown = false): boolean {
    if (this.busy) { this.abandon(); return true }
    if (!this.past[way]()) return false
    this.changed(way)
    this.say(way === 'undo' ? 'Undone' : 'Redone', shown)
    return true
  }

  clear() {
    this.abandon()
    if (!this.past.marks.length) return
    this.past.push([])
    this.changed('clear')
    this.say('Cleared')
  }

  load(marks: Mark[], { undoable = true }: { undoable?: boolean } = {}) {
    this.abandon()
    this.leave()
    if (undoable) this.past.lay([...marks]); else this.past.reset([...marks])
    this.changed('load')
  }
  /** Drawings from before, the oldest first. Nobody sees them come: they lie under what is on the paper, and Undo brings them back. */
  under(drawings: readonly (readonly Mark[])[]) {
    this.past.under(drawings)
    this.tell()
  }

  /** Draws it all once more, as a hand would. Nobody can draw meanwhile: whoever plays it keeps hands off this paper (`inert`), and loads a drawing afterwards. */
  play(marks: Mark[], { speed = 1, signal }: { speed?: number; signal?: AbortSignal } = {}): Promise<'done' | 'stopped'> {
    if (signal?.aborted) return Promise.resolve('stopped')
    this.abandon()
    this.leave()
    return new Promise((resolve) => {
      let frame = 0
      const halt = () => demo.stop('stopped')
      const demo: Demo = this.demo = {
        marks: [],
        stop: (how) => {
          cancelAnimationFrame(frame)
          signal?.removeEventListener('abort', halt)
          if (this.demo === demo && this.live?.by === SHOW) this.abandon()
          resolve(how)
        },
      }
      signal?.addEventListener('abort', halt)
      this.changed('load')
      if (calm()) { demo.marks = [...marks]; this.changed('load'); demo.stop('done'); return }
      const draw = perform(marks, speed, {
        begin: (m, first) => this.begin(SHOW, [{ ...m, p: first }], FREE),
        more: (p) => this.go(p),
        drag: (x, y) => this.drag(x, y),
        end: (m) => { demo.marks = [...demo.marks, m]; this.live = null; this.changed('draw'); if (m.t !== 'fill') this.events.live?.(null, false) },
      })
      let last = -1, clock = 0
      const tick = (now: number) => {
        frame = requestAnimationFrame(tick)
        // the clock stands still while nobody can see it
        clock += last < 0 ? 0 : Math.min(64, now - last)
        last = now
        if (draw(clock)) demo.stop('done')
      }
      frame = requestAnimationFrame(tick)
    })
  }

  /** Brings back what the browser has lost of the picture, for example when it had to start its graphics again. Some browsers say so to nobody but the painter. */
  redraw() {
    this.loupe.width = 0
    this.paper.redraw()
  }

  dispose() {
    this.abandon()
    this.demo?.stop('stopped')
    this.off.abort()
    this.sizes.disconnect()
    clearTimeout(this.pulse)
    clearTimeout(this.quiet)
    this.paper.dispose()
    this.root.remove()
  }

  /* ---------------------------------------------------------------- what others hear */

  private changed(why: 'draw' | 'undo' | 'redo' | 'clear' | 'load') {
    const marks = this.marks
    this.paper.show(marks)
    this.events.change?.(marks as Mark[], why)
    this.tell()
    if (!this.demo) void this.room.measure(marks)
  }
  private tell() { this.events.history?.(this.past.can) }
  private say(text: string, aloud = false) {
    // the same words twice in a row are only read out when something about them changed
    this.voice.textContent = this.voice.textContent === text ? text + '\u00a0' : text
    if (!aloud) return
    this.note.textContent = text
    this.note.toggleAttribute('data-on', true)
    clearTimeout(this.pulse)
    this.pulse = window.setTimeout(() => this.note.removeAttribute('data-on'), 1200 + text.length * 80)
  }

  /** What was being played leaves the paper. */
  private leave() {
    this.demo?.stop('stopped')
    this.demo = null
  }

  /* ---------------------------------------------------------------- a stroke, whoever draws it */

  private begin(by: number, marks: Mark[], terms: Terms, hand: Hand | null = null, can: SprayCan | null = null) {
    const { x, y } = this.at
    this.live = { by, marks, hand, can, terms, way: 0, t: performance.now(), sx: x, sy: y, heard: null, far: 0, rx: x, ry: y, rt: 0, form: null }
    this.events.live?.({ ...marks[0]!, p: marks[0]!.p.slice() }, marks.length > 1)
    this.wet()
    if (can) this.spray(can)
  }
  private spray(can: SprayCan) {
    requestAnimationFrame(() => {
      if (this.live?.can !== can) return
      const more = can.hold(performance.now())
      if (more.length) this.go(more)
      this.spray(can)
    })
  }
  /** Adds to the stroke. Says whether there was ink enough for all of it. */
  private extend(pts: number[]): boolean {
    const live = this.live!, { marks: [own, twin], terms } = live, { p } = own!
    let i = 0
    for (; i < pts.length; i += 3) {
      live.way += Math.hypot(pts[i]! - p[p.length - 3]!, pts[i + 1]! - p[p.length - 2]!)
      if (live.way > terms.ink * 0.98) break
      p.push(pts[i]!, pts[i + 1]!, pts[i + 2]!)
      twin?.p.push(BOARD_W - pts[i]!, pts[i + 1]!, pts[i + 2]!)
    }
    return i === pts.length
  }
  /** Draws on, or lifts the pen when the drawing can hold no more. The painter hears at once where the pen is; the line itself waits for its hand to settle. */
  private go(pts: number[], lead = false) {
    const { hand } = this.live!, all = this.extend(hand ? hand.flow() : pts)
    if (pts.length) this.events.more?.(Float32Array.from(pts))
    this.wet(lead)
    if (!all) this.finish(undefined, false)
  }
  /** Says that there is no more room, and what helps. `twin`: for one side there still is. */
  private full(twin = false) {
    this.say(twin ? 'There is no room for both sides. Switch the mirror off, or begin a new one.' : this.past.can.undo ? 'This drawing is full. Undo something, or begin a new one.' : 'This drawing is full. Begin a new one to go on.', true)
  }
  private drag(x: number, y: number) {
    this.live!.marks.forEach((m, i) => { m.p.length = 3; m.p.push(i ? BOARD_W - x : x, y, 0.5) })
    this.events.drag?.(x, y)
    this.wet()
  }
  /** Shows the live stroke, drawn on to where the pointer is, or to where it will be when the picture is seen. */
  private wet(lead = false) {
    const { marks, hand } = this.live!
    clearTimeout(this.leading)
    this.paper.ink(marks, hand && (lead ? [...hand.loose, ...hand.ahead(LEAD)] : hand.loose))
    if (lead) this.leading = window.setTimeout(() => { if (this.live && this.live.hand === hand) this.wet() }, PAUSE)
  }

  /** Winds up the clock again whenever the hand moves on. */
  private watch(live: Live, t: number) {
    const { at } = this
    if (Math.hypot(at.x - live.rx, at.y - live.ry) <= STILL) return
    live.rx = at.x
    live.ry = at.y
    live.rt = t
    this.rest()
    if (live.far > 40 && LINES.has(live.marks[0]!.t)) this.rest = whenStill(HOLD, () => this.straighten())
  }
  /** The hand has held still for a moment: the stroke becomes the shape it looks like, if it looks like one. */
  private straighten() {
    const { live } = this, own = live?.marks[0]
    if (!live?.hand || !own || !ruler) return
    const raw = [...own.p, ...live.hand.loose], b = around(raw, 0, raw.length / 3, 0), of = formOf(ruler({ ...own, p: raw }).prim, raw)
    if (!of || Math.hypot(b.w, b.h) < Math.max(40 / this.box().k, own.s * 1.2)) return
    live.form = { of, raw, from: this.spot(this.at.x, this.at.y), t: performance.now(), back: { hand: live.hand, marks: live.marks } }
    live.hand = null
    this.mould()
  }
  /** News of the hand after its line became a shape. If it never held still, it was only heard late, and the line goes on as it was drawn. */
  private resume(live: Live, e: PointerEvent): boolean {
    const { form } = live, all = e.getCoalescedEvents?.() ?? []
    if (!form?.back) return false
    const on = movedOn({ x: live.rx, y: live.ry, t: live.rt }, all.length ? all : [e], HOLD)
    if (on) this.unform(live, form.back)
    else if (on === false) form.back = null
    return !!on
  }
  private unform(live: Live, { hand, marks }: { hand: Hand; marks: Mark[] }) {
    cancelAnimationFrame(this.moulding)
    live.form = null
    live.hand = hand
    live.marks = marks
    this.events.live?.({ ...marks[0]!, p: [...marks[0]!.p, ...hand.loose] }, marks.length > 1)
  }
  /** Draws the stroke as the shape it has become, on its way there and while the hand still pulls at it. */
  private mould(square = false) {
    const { live } = this, form = live?.form
    cancelAnimationFrame(this.moulding)
    if (!live || !form) return
    const s = calm() ? 1 : Math.min(1, (performance.now() - form.t) / SETTLE), p = into(form.raw, pulled(form.of, form.from, this.spot(this.at.x, this.at.y), STILL / this.box().k, square), form.of.closed, s * s * (3 - 2 * s))
    live.marks = this.both({ ...live.marks[0]!, p }, live.marks.length > 1)
    this.events.live?.(live.marks[0]!, live.marks.length > 1)
    this.wet()
    if (s < 1) this.moulding = requestAnimationFrame(() => this.mould(square))
  }
  private both(m: Mark, mirror: boolean): Mark[] { return mirror ? [m, mirrored(m)] : [m] }

  private abandon() {
    const { live } = this
    this.rest()
    if (!live) return
    this.live = null
    this.paper.ink([], null)
    this.events.live?.(null, live.marks.length > 1)
  }
  /** The pen lifts, at time `t` if that is known. `whole`: there was ink enough so far. */
  private finish(t?: number, whole = true) {
    const { live } = this
    this.rest()
    if (!live) return
    // the hand was gone before it could have held still
    if (live.form?.back && t !== undefined && t - live.rt < HOLD) this.unform(live, live.form.back)
    if (live.hand && !this.extend(live.hand.end(t))) whole = false
    const { form } = live, [own] = live.marks, { k } = this.box(), keep = (marks: Mark[]) => marks.map((m) => settle(m, live.terms))
    // a click with a shape tool is not a shape
    if (SHAPES.has(own!.t) && (own!.p.length < 6 || Math.hypot(own!.p[3]! - own!.p[0]!, own!.p[4]! - own!.p[1]!) * k < 4)) return this.abandon()
    // on a blank sheet there is nothing to rub out
    if (own!.t === 'eraser' && !this.past.marks.length) return this.abandon()
    if (form && performance.now() - form.t < SETTLE) { form.t = -Infinity; this.mould() }
    this.live = null
    const { marks } = this.past, made = keep(live.marks), [a, b] = [live.marks[0]!.p, made[0]!.p]
    // one step back from a shape is the line as the hand drew it
    if (form) this.past.push([...marks, ...keep(this.both({ ...own!, p: form.raw }, live.marks.length > 1))])
    this.past.push([...marks, ...made])
    this.changed('draw')
    this.events.live?.(null, live.marks.length > 1)
    // there was no room for the end of it
    if (!whole || Math.hypot(a[a.length - 3]! - b[b.length - 3]!, a[a.length - 2]! - b[b.length - 2]!) > 1) this.full()
  }

  /** Lowers the pen at a spot, in board units. */
  private lower(by: number, x: number, y: number, t: number, press: number, pen: boolean, eraser = false) {
    const { color, size, opacity, mirror } = this.settings, tool = eraser ? 'eraser' : this.settings.tool as Tool
    const room = (count: number) => this.room.next(this.past.marks, count, { size, fill: tool === 'fill' }), terms = room(mirror ? 2 : 1)
    if (!terms) return this.full(mirror && !!room(1))
    if (tool === 'fill') return this.pour(x, y)
    const can = tool === 'spray' ? new SprayCan(size) : null, hand = can || SHAPES.has(tool) || by === KEYS ? null : new Hand(tool, this.box().k, pen, SHAKE[this.at.type] ?? 1.6)
    if (hand && LINES.has(tool)) fetchRuler()
    this.begin(by, this.both({ t: tool, c: color, s: size, o: tool === 'eraser' ? 1 : opacity, p: can ? can.move(x, y, performance.now()) : hand ? hand.start(x, y, t, press) : [x, y, 0.5] }, mirror), terms, hand, can)
  }
  private pour(x: number, y: number) {
    const { color, opacity, mirror } = this.settings
    let { marks } = this.past
    for (const at of mirror ? [x, BOARD_W - x] : [x]) if (opacity < 1 || colorAt(marks, at, y) !== color) marks = poured(marks, { t: 'fill', c: color, s: 1, o: opacity, p: [clamp(at, 0, BOARD_W), clamp(y, 0, BOARD_H), 0.5] })
    if (marks === this.past.marks) return
    this.past.push(marks)
    this.changed('draw')
  }

  /* ---------------------------------------------------------------- pointers */

  private box() {
    if (!this.place) { const r = this.root.getBoundingClientRect(); this.place = { x: r.left, y: r.top, k: r.width / BOARD_W || 1 } }
    return this.place
  }
  /** Far enough off the paper to leave it, near enough to stay within what a shared drawing can hold. */
  private spot(sx: number, sy: number): [number, number] {
    const b = this.box()
    return [clamp((sx - b.x) / b.k, -150, BOARD_W + 150), clamp((sy - b.y) / b.k, -150, BOARD_H + 150)]
  }

  private listen() {
    const { root } = this, on = { signal: this.off.signal }
    root.addEventListener('pointerdown', (e) => this.down(e), on)
    root.addEventListener('pointermove', (e) => this.move(e), on)
    root.addEventListener('pointerrawupdate', (e) => this.hear(e as PointerEvent), on)
    addEventListener('pointerup', (e) => this.up(e), on)
    addEventListener('pointercancel', (e) => this.lost(e), on)
    // the capture can slip while the pen is still down; take it back rather than end the stroke
    root.addEventListener('lostpointercapture', (e) => { if (this.live?.by === e.pointerId && !(e.buttons && this.hold(e.pointerId))) this.finish() }, on)
    root.addEventListener('pointerenter', (e) => { this.see(e); if (!this.live) this.resharpen() }, on)
    root.addEventListener('pointerleave', (e) => { if (this.see(e)) { this.at.over = false; this.dress() } }, on)
    root.addEventListener('keydown', (e) => this.key(e), on)
    // the browser would draw its ring for a finger too, after which the paper takes the focus by itself
    root.addEventListener('focus', () => root.toggleAttribute('data-keys', !this.contacting && root.matches(':focus-visible')), on)
    root.addEventListener('blur', () => { root.removeAttribute('data-keys'); if (this.live?.by === KEYS) this.finish(); this.keys = null; this.dress() }, on)
    root.addEventListener('contextmenu', (e) => e.preventDefault(), on)
    // touch-action alone does not stop the bounce, the magnifier and the callouts on iOS
    for (const type of ['touchstart', 'touchmove', 'touchend'] as const) root.addEventListener(type, (e) => { if (e.cancelable) e.preventDefault() }, { ...on, passive: false })
    addEventListener('blur', () => { this.gone(); this.touches.clear(); root.removeAttribute('data-alt'); this.dress() }, on)
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.gone(); else this.redraw() }, on)
    addEventListener('pageshow', (e) => { if (e.persisted) this.redraw() }, on)
    for (const type of ['scroll', 'resize'] as const) addEventListener(type, () => { this.place = null }, { ...on, capture: true, passive: true })
    for (const type of ['keydown', 'keyup'] as const) addEventListener(type, (e) => this.held(e), on)
  }

  /** Whoever is drawing or looking for a colour may never be heard of again. */
  private gone() {
    if (this.busy) this.finish()
    this.picking = null
    this.hush()
  }
  /** Keeps the pointer's events coming while it is off the paper. */
  private hold(id: number): boolean { try { this.root.setPointerCapture(id); return true } catch { return false } }

  /** A real event may be made by a script: a stroke that begins on a button beside the paper is handed on that way. */
  private down(e: PointerEvent) {
    this.root.removeAttribute('data-keys')
    if (e.pointerType === 'pen') {
      this.penAt = e.timeStamp
      // the hand often lands before the pen does; whatever it draws, or has only just drawn, was never meant
      if (this.live && this.touches.has(this.live.by)) this.abandon()
      if (this.picking && this.touches.has(this.picking.id)) this.picking = null
      if (this.dab && e.timeStamp - this.dab.t < 500 && this.past.marks === this.dab.after) { this.past.forget(this.dab.before); this.changed('undo') }
    }
    if (e.pointerType === 'touch') {
      // the first finger of a new touch: no other can still be down, whatever was missed
      if (e.isPrimary) {
        if ([this.live?.by, this.picking?.id].some((id) => this.touches.has(id!))) this.gone()
        this.touches.clear()
      }
      // where there is a pen, the side of a hand is not a finger
      if (this.penAt > 0 && Math.max(e.width, e.height) > 40) return
      this.touches.set(e.pointerId, [e.clientX, e.clientY])
      const many = this.touches.size
      if (many === 1) this.tap = { most: 0, first: e.timeStamp, last: 0, left: Infinity, far: 0 }
      if (many > this.tap.most) { this.tap.most = many; this.tap.last = e.timeStamp }
      if (many > 1) {
        // two fingers never mean a stroke or a colour: if the first has only just landed, what it began is gone
        if (this.live && this.touches.has(this.live.by) && performance.now() - this.live.t < 250 && this.live.far < 30) this.abandon()
        if (this.picking && this.touches.has(this.picking.id) && e.timeStamp - this.tap.first < 250 && this.tap.far < 30) this.picking = null
        // whatever goes on all the same is no tap
        if (this.busy || this.picking) this.tap.most = Infinity
        else { this.halt = true; this.hush() }
        return
      }
      this.halt = false
      // nor does the hand that holds the pen draw
      if (e.timeStamp - this.penAt < 60_000) return
    }
    const eraser = e.pointerType === 'pen' && (e.buttons & 32) > 0
    if ((e.button !== 0 && !eraser) || (MAC && e.ctrlKey)) return
    if (this.live?.by === KEYS) this.finish()
    if (this.busy || this.picking) return
    // not before: until here the paper may have belonged to a palm
    this.see(e)
    e.preventDefault()
    this.place = null
    this.contacting = true
    this.root.focus({ preventScroll: true })
    this.contacting = false
    this.keys = null
    this.hold(e.pointerId)
    if (this.settings.tool === 'pick' || e.altKey) { this.picking = { id: e.pointerId, color: 0 }; this.look(); return }
    if (this.settings.tool === 'fill' && e.pointerType === 'touch') return
    const [x, y] = this.spot(e.clientX, e.clientY)
    this.lower(e.pointerId, x, y, e.timeStamp, e.pressure, e.pointerType === 'pen', eraser)
    this.dress()
  }

  private move(e: PointerEvent) {
    if (e.pointerType === 'pen') this.penAt = e.timeStamp
    const landed = this.touches.get(e.pointerId)
    if (landed) this.tap.far = Math.max(this.tap.far, Math.hypot(e.clientX - landed[0], e.clientY - landed[1]))
    if (!this.see(e)) return
    if (this.picking?.id === e.pointerId) return this.look()
    const { live } = this
    if (!live || live.by !== e.pointerId) { this.dress(); return }
    if (e.pointerType === 'mouse' && !(e.buttons & 1)) return this.finish()
    if (this.resume(live, e)) live.heard = null
    const { hand, can } = live
    if (live.form) this.mould(e.shiftKey)
    else if (!hand && !can) this.corner(e.shiftKey)
    if (!hand && !can) return this.dress()
    // a mouse has a ring that is drawn along with the ink; a finger and a pen are always ahead of it
    this.go(live.heard ? live.heard.pts.splice(0) : this.follow(e, live), !!hand && e.pointerType !== 'mouse')
    if (hand) this.watch(live, e.timeStamp)
    this.dress()
  }
  /** Takes in all that an event tells of the pen's way. Gives the points the painter should know. */
  private follow(e: PointerEvent, live: Live): number[] {
    const all = e.getCoalescedEvents?.() ?? [], { hand, can } = live, out: number[] = []
    for (const c of all.length ? all : [e]) {
      const [x, y] = this.spot(c.clientX, c.clientY)
      live.far += Math.hypot(c.clientX - live.sx, c.clientY - live.sy)
      live.sx = c.clientX
      live.sy = c.clientY
      out.push(...hand ? hand.move(x, y, c.timeStamp, c.pressure) : can!.move(x, y, c.timeStamp))
    }
    return out
  }
  /**
   * Some browsers tell of a movement as it happens, and not only right before the next frame. The painter works beside the
   * page and can use that: its picture is seen a whole frame sooner. The paper is drawn with `move`, as always.
   */
  private hear(e: PointerEvent) {
    const { live } = this
    if (!live || live.by !== e.pointerId || (e.pointerType === 'mouse' && !(e.buttons & 1))) return
    this.resume(live, e)
    if (!live.hand) return
    const { pts, t } = (live.heard ??= { pts: [], t: 0 })
    pts.push(...this.follow(e, live))
    // some mice speak a thousand times a second
    if (pts.length && e.timeStamp - t >= 4) { live.heard.t = e.timeStamp; this.events.more?.(Float32Array.from(pts.splice(0))) }
  }
  /** Shapes follow the pointer with their far corner. */
  private corner(square: boolean) {
    const { live } = this, [x, y] = this.spot(this.at.x, this.at.y), m = live!.marks[0]!
    this.drag(...(square ? constrain(m.t, m.p[0]!, m.p[1]!, x, y) : [x, y] as const))
  }

  private up(e: PointerEvent) {
    if (this.live?.by !== e.pointerId && this.picking?.id !== e.pointerId && !this.touches.has(e.pointerId)) return
    this.see(e)
    const finger = this.touches.has(e.pointerId), before = this.past.marks, pour = finger && this.settings.tool === 'fill' && this.touches.size === 1 && !this.halt && !this.picking && e.timeStamp - this.penAt > 60_000
    this.touches.delete(e.pointerId)
    this.tap.left = Math.min(this.tap.left, e.timeStamp)
    if (finger && !this.touches.size && this.tapped(e.timeStamp)) return
    if (this.picking?.id === e.pointerId) {
      const { color } = this.picking
      this.picking = null
      this.hush()
      this.events.pick?.(color)
      this.dress()
      return
    }
    if (pour) { const [x, y] = this.spot(e.clientX, e.clientY); this.lower(e.pointerId, x, y, e.timeStamp, 0.5, false) }
    if (this.live?.by === e.pointerId) this.finish(e.timeStamp)
    if (finger && this.past.marks !== before) this.dab = { before, after: this.past.marks, t: e.timeStamp }
    this.dress()
  }
  /** The last finger has left the glass: a tap with two takes something back, one with three brings it back. They need not land or leave together, but they do not rest. */
  private tapped(t: number): boolean {
    const { most, first, last, left, far } = this.tap
    if (most < 2 || most > 3 || left - last > 250 || t - first > 700 || far > 12 || this.busy || t - this.penAt < 1000) return false
    this.step(most === 2 ? 'undo' : 'redo', true)
    return true
  }
  /** The browser took the pointer away: early on that means it was something else, later it is just the end. */
  private lost(e: PointerEvent) {
    if (this.touches.delete(e.pointerId)) this.tap.most = 0
    if (this.picking?.id === e.pointerId) { this.picking = null; this.hush() }
    if (this.live?.by !== e.pointerId) return
    if (performance.now() - this.live.t < 250 && this.live.far < 30) this.abandon(); else this.finish()
  }

  /* ---------------------------------------------------------------- keys */

  private key(e: KeyboardEvent) {
    if (e.key === 'Escape' && (this.busy || this.picking)) {
      e.preventDefault()
      this.picking = null
      this.hush()
      if (this.busy) this.abandon()
      return
    }
    const step = e.shiftKey ? 40 : 10, way = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key]
    if (e.metaKey || e.ctrlKey || e.altKey || !(way || e.key === ' ') || (this.live && this.live.by >= 0)) return
    e.preventDefault()
    this.root.toggleAttribute('data-keys', true)
    const at = this.keys ??= this.at.over ? this.here() : { x: BOARD_W / 2, y: BOARD_H / 2 }
    if (way) {
      at.x = clamp(at.x + way[0]!, 0, BOARD_W)
      at.y = clamp(at.y + way[1]!, 0, BOARD_H)
      if (this.live?.by === KEYS) {
        const { can } = this.live, more = can ? can.move(at.x, at.y, performance.now()) : [at.x, at.y, 0.5]
        if (SHAPES.has(this.live.marks[0]!.t)) this.drag(at.x, at.y)
        else if (more.length) this.go(more)
      }
    } else if (!e.repeat) {
      if (this.live?.by === KEYS) { this.finish(); this.say('Pen lifted') }
      else if (this.settings.tool === 'pick') this.events.pick?.(colorAt(this.marks, at.x, at.y))
      else { this.lower(KEYS, at.x, at.y, 0, 0.5, false); if (this.live) this.say('Pen lowered') }
    }
    this.dress()
  }
  /** Where a mouse rests, the keys begin. */
  private here() {
    const [x, y] = this.spot(this.at.x, this.at.y)
    return { x: Math.round(clamp(x, 0, BOARD_W)), y: Math.round(clamp(y, 0, BOARD_H)) }
  }
  /** Shift and Alt count while they are held, also when the pointer rests. */
  private held(e: KeyboardEvent) {
    if (e.key === 'Shift' && this.live && this.live.by >= 0) { if (this.live.form) this.mould(e.type === 'keydown'); else if (SHAPES.has(this.live.marks[0]!.t)) this.corner(e.type === 'keydown') }
    if (e.key !== 'Alt' || !this.at.over || this.busy || this.settings.tool === 'pick') return
    e.preventDefault()
    this.root.toggleAttribute('data-alt', e.type === 'keydown')
    this.dress()
  }

  /* ---------------------------------------------------------------- what the pointer looks like */

  /**
   * Takes in where a pointer is, and says whether it counts. While one of them draws or looks for a colour the others do
   * not: neither the palm beside a pen nor a mouse left on the paper.
   */
  private see(e: PointerEvent): boolean {
    if (e.pointerId !== (this.picking?.id ?? (this.busy ? this.live!.by : e.pointerId))) return false
    const { at } = this
    at.x = e.clientX
    at.y = e.clientY
    at.type = e.pointerType
    at.over = true
    if (e.pointerType !== 'touch') this.root.toggleAttribute('data-alt', e.altKey && !this.busy)
    return true
  }
  private dress() {
    const { ring, root, at, settings: { tool, size, mirror }, keys } = this, b = this.box(), px = size * b.k
    this.middle.toggleAttribute('data-on', mirror)
    const pick = tool === 'pick' || root.hasAttribute('data-alt')
    const kind = keys ? 'cross' : !at.over || at.type === 'touch' ? 'none' : pick ? 'loupe' : SHAPES.has(tool) || tool === 'fill' || px < 7 ? 'cross' : 'ring'
    if (root.dataset.cursor !== kind) root.dataset.cursor = kind
    if (kind === 'loupe') this.look(); else if (!this.picking) this.hush()
    if (kind !== 'ring' && kind !== 'cross') return
    const d = kind === 'ring' ? px : 19, x = keys ? keys.x * b.k : at.x - b.x, y = keys ? keys.y * b.k : at.y - b.y
    if (ring.style.width !== `${d}px`) ring.style.width = ring.style.height = `${d}px`
    ring.style.transform = `translate(${x - d / 2}px, ${y - d / 2}px)`
  }

  /** Shows the colour under the pointer, enlarged. */
  private look() {
    const { loupe, at, paper } = this, [x, y] = this.spot(at.x, at.y), color = colorAt(this.marks, x, y), size = 112, dpr = Math.min(3, devicePixelRatio)
    if (this.picking) this.picking.color = color
    if (loupe.width !== size * dpr) loupe.width = loupe.height = size * dpr
    const c = loupe.getContext('2d')!, wide = (15 * paper.view.width) / this.root.clientWidth
    c.imageSmoothingEnabled = false
    c.fillStyle = '#fff'
    c.fillRect(0, 0, loupe.width, loupe.height)
    c.drawImage(paper.view, x * paper.scale - wide / 2, y * paper.scale - wide / 2, wide, wide, 0, 0, loupe.width, loupe.height)
    loupe.style.setProperty('--picked', '#' + color.toString(16).padStart(6, '0'))
    // with its rim of ten pixels it stays inside the window
    const away = at.type === 'touch' ? 96 : 78, below = at.y < away + size / 2 + 14, left = clamp(at.x - size / 2, 14, document.documentElement.clientWidth - size - 14)
    loupe.style.transform = `translate(${left}px, ${at.y - size / 2 + (below ? away : -away)}px)`
    if (loupe.hasAttribute('data-on')) return
    loupe.toggleAttribute('data-on', true)
    if (loupe.isConnected) loupe.showPopover?.()
  }
  private hush() {
    if (!this.loupe.hasAttribute('data-on')) return
    this.loupe.removeAttribute('data-on')
    if (this.loupe.isConnected) this.loupe.hidePopover?.()
  }

  /** Follows the size of the host. A host that was taken out of the page has none, and the drawing waits. */
  private fit(width: number, exact = 0) {
    this.place = null
    if (!width) { this.at.over = false; return }
    // The browser's own count of pixels settles the rounding; where a screen is only imitated it is far off.
    const want = width * devicePixelRatio, px = Math.min(2800, Math.round(Math.abs(exact - want) < 2 ? exact : want))
    // on a screen with small pixels nobody sees the steps between them, and phones have no memory to spare
    const fine = devicePixelRatio < 2 ? finer(px) : 1
    this.paper.size(px * fine, Math.round((px * BOARD_H) / BOARD_W) * fine, fine)
    this.dress()
    this.ready()
  }
  /** Pixels per css pixel can change on their own: zoom, or a window dragged to another screen. */
  private ratio() {
    this.dpr = devicePixelRatio
    matchMedia(`(resolution: ${devicePixelRatio}dppx)`).addEventListener('change', () => this.resharpen(), { once: true, signal: this.off.signal })
  }
  private resharpen() {
    if (this.dpr === devicePixelRatio) return
    this.ratio()
    this.fit(this.root.clientWidth)
  }
}
