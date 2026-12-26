/**
 * The modelling table. A figure is put together from regions (skin, cloth, hair), from swellings and creases pressed
 * into them, and from drawn lines; whatever is laid later hides the lines under it. Board units throughout.
 */
import { Material, type Box, type Fill, type Line, type MaterialId, type Path, type RGB, type Scene, type SceneObject } from '../../types.ts'
import { box, curve } from '../../shapes.ts'
import { fromLab, hex, mix, shade, toLab } from '../../color.ts'
import type { Look } from '../../style.ts'
import type { Bust } from './bust.ts'
import type { ModeId } from './pigments.ts'

/** A mark of the modelling tool laid along a path. `h` is in units: up for a ridge, down for a cut. */
export interface Cut { pts: Path; from?: Path; press?: Float32Array; width: number; h: number; tool: 'dome' | 'cord' | 'groove' | 'pleat' | 'rim' | 'lock'; alpha?: number; taper?: number; color?: RGB; /** a lock: which way its strands run, no two alike */ seed?: number }

/** A region that says itself how it is to be modelled, instead of leaving stage.ts to guess. */
export interface Shaped extends Fill {
  as?: {
    /** width of the folds or locks pressed into it by themselves; 0 when they are drawn one by one */
    fold?: number
    grain?: number
    /** lies on this region and shares its volume; `out` says how far it stands out (1) or in (-1) */
    on?: Fill
    out?: number
    /** a change of colour without an edge */
    soft?: boolean
    /** part of a carved head: its form comes from bust.ts */
    head?: boolean
  }
}

export type P = readonly [number, number]
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t
export const clamp = (v: number, a = 0, b = 1) => (v < a ? a : v > b ? b : v)
export const ramp = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t) }
export const add = (a: P, b: P, k = 1): P => [a[0] + b[0] * k, a[1] + b[1] * k]
export const sub = (a: P, b: P): P => [a[0] - b[0], a[1] - b[1]]
export const mid = (a: P, b: P, t = 0.5): P => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)]
export const far = (a: P, b: P) => Math.hypot(a[0] - b[0], a[1] - b[1])
export const unit = (a: P): P => { const l = Math.hypot(a[0], a[1]) || 1; return [a[0] / l, a[1] / l] }
export const polar = (a: number, r = 1): P => [Math.cos(a) * r, Math.sin(a) * r]

export function holds(p: ArrayLike<number>, x: number, y: number): boolean {
  let hit = false
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
    const y0 = p[i + 1]!, y1 = p[j + 1]!
    if (y0 > y !== y1 > y && x < ((p[j]! - p[i]!) * (y - y0)) / (y1 - y0) + p[i]!) hit = !hit
  }
  return hit
}
export const area = (p: ArrayLike<number>) => { let a = 0; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) a += p[j]! * p[i + 1]! - p[i]! * p[j + 1]!; return a / 2 }
/** Regions made of several outlines only add up when all of them turn the same way. */
export const wound = (p: Path): Path => { if (area(p) >= 0) return p; const o = new Float32Array(p.length); for (let i = 0; i < p.length; i += 2) { o[i] = p[p.length - 2 - i]!; o[i + 1] = p[p.length - 1 - i]! } return o }

/** The head as the builders really set it: middle, half width and height, eyes, and the mouth from corner to corner. */
export interface Set_ { x: number; y: number; w: number; h: number; eyes: readonly [P, P]; mouth: readonly [P, P, P] }
export function setOf(o: SceneObject): Set_ | null {
  const k = o.parts.skull
  return k && k.length >= 14 ? { x: k[0]!, y: k[1]!, w: k[2]!, h: k[3]!, eyes: [[k[4]!, k[5]!], [k[6]!, k[7]!]], mouth: [[k[8]!, k[9]!], [k[10]!, k[11]!], [k[12]!, k[13]!]] } : null
}
/** How a mouth curves: -1 down .. 1 up. */
export const grinOf = (a: P, b: P, c: P) => clamp(((b[1] - (a[1] + c[1]) / 2) / Math.max(4, Math.abs(c[0] - a[0]))) * 2.6, -1, 1)

/** A frame of reference: origin, unit length, turn; `flip` mirrors it left to right. */
export class Place {
  readonly o: P
  readonly u: number
  readonly turn: number
  readonly flip: 1 | -1
  constructor(o: P, u: number, turn = 0, flip: 1 | -1 = 1) { this.o = o; this.u = u; this.turn = turn; this.flip = flip }
  at(x: number, y: number): P { const c = Math.cos(this.turn), s = Math.sin(this.turn), a = x * this.u * this.flip, b = y * this.u; return [this.o[0] + a * c - b * s, this.o[1] + a * s + b * c] }
  /** the other way round: board to frame */
  from(q: P): P { const c = Math.cos(this.turn), s = Math.sin(this.turn), a = q[0] - this.o[0], b = q[1] - this.o[1]; return [((a * c + b * s) / this.u) * this.flip, (b * c - a * s) / this.u] }
  path(uv: ArrayLike<number>, closed = true, per = 5): Path { const q: number[] = []; for (let i = 0; i < uv.length; i += 2) q.push(...this.at(uv[i]!, uv[i + 1]!)); return per ? curve(q, closed, per) : Float32Array.from(q) }
}

/** Where a joint bends, given both ends and the lengths of the two bones; `side` picks one of the two ways. */
export function joint(a: P, c: P, l1: number, l2: number, side: number): P {
  const d = Math.max(1e-3, far(a, c)), k = d > (l1 + l2) * 0.998 ? d / ((l1 + l2) * 0.998) : 1, r1 = l1 * k, r2 = l2 * k, x = (d * d + r1 * r1 - r2 * r2) / (2 * d), h = Math.sqrt(Math.max(0, r1 * r1 - x * x)), u = unit(sub(c, a))
  return [a[0] + u[0] * x - u[1] * h * side, a[1] + u[1] * x + u[0] * h * side]
}

/** Half widths along a limb: [where, to the left of the way it runs, to the right]. */
export type Profile = readonly (readonly [number, number, number])[]
export interface Limb { path: Path; left: Path; right: Path; /** a place on it: t along the joints, v across (-1 left edge .. 1 right edge) */ at(t: number, v: number): P; way(t: number): P; wide(t: number): number }

/** A limb along its joints, with a contour of its own on each side: the calf is higher outside than inside, a thigh is no pipe. */
export function limb(joints: readonly P[], prof: Profile, size: number, per = 7): Limb {
  const line = curve(joints.flatMap((p) => [p[0], p[1]]), false, per), n = line.length / 2, L = new Float32Array(n * 2), R = new Float32Array(n * 2)
  const half = (t: number, k: 1 | 2) => { let i = 0; while (i < prof.length - 2 && prof[i + 1]![0] < t) i++; const a = prof[i]!, b = prof[i + 1]!, w = clamp((t - a[0]) / (b[0] - a[0])), p = prof[Math.max(0, i - 1)]!, q = prof[Math.min(prof.length - 1, i + 2)]!, m0 = ((b[k] - p[k]) / (b[0] - p[0] || 1)) * (b[0] - a[0]), m1 = ((q[k] - a[k]) / (q[0] - a[0] || 1)) * (b[0] - a[0]), w2 = w * w, w3 = w2 * w; return size * ((2 * w3 - 3 * w2 + 1) * a[k] + (w3 - 2 * w2 + w) * m0 + (3 * w2 - 2 * w3) * b[k] + (w3 - w2) * m1) }
  const spot = (t: number) => { const f = clamp(t * per, 0, n - 1), i = Math.min(n - 2, Math.floor(f)), w = f - i, x = lerp(line[i * 2]!, line[i * 2 + 2]!, w), y = lerp(line[i * 2 + 1]!, line[i * 2 + 3]!, w), a = Math.max(0, i - 1), b = Math.min(n - 1, i + 2); return { p: [x, y] as P, d: unit([line[b * 2]! - line[a * 2]!, line[b * 2 + 1]! - line[a * 2 + 1]!]) } }
  for (let i = 0; i < n; i++) {
    const t = i / per, { p, d } = spot(t), l = half(t, 1), r = half(t, 2)
    L[i * 2] = p[0] + d[1] * l; L[i * 2 + 1] = p[1] - d[0] * l
    R[i * 2] = p[0] - d[1] * r; R[i * 2 + 1] = p[1] + d[0] * r
  }
  const path = new Float32Array(n * 4)
  path.set(L)
  for (let i = 0; i < n; i++) { path[(n + i) * 2] = R[(n - 1 - i) * 2]!; path[(n + i) * 2 + 1] = R[(n - 1 - i) * 2 + 1]! }
  return { path: wound(path), left: L, right: R, way: (t) => spot(t).d, wide: (t) => half(t, 1) + half(t, 2), at: (t, v) => { const { p, d } = spot(t), w = v < 0 ? half(t, 1) : half(t, 2); return [p[0] - d[1] * w * v, p[1] + d[0] * w * v] } }
}

interface Draft { line: Line; after: number }
/** An outline that may hide what is under it, with the box it fills; once it has been asked about a few times, also its edges by the height they pass at. */
export interface Laid { p: Path; b: Box; asked?: number; bands?: { at: Uint32Array; edges: Uint32Array; k: number } }
/** Every outline of a picture is measured once, however many ask. */
const measured = new Map<ArrayLike<number>, Laid>()
export const laidOf = (p: ArrayLike<number>): Laid => { let l = measured.get(p); if (!l) measured.set(p, (l = { p: p as Path, b: box(p) })); return l }
export const boxOf = (p: Path): Box => laidOf(p).b
/** the box round several outlines */
export function boxAll(paths: readonly Path[]): Box {
  if (paths.length === 1) return boxOf(paths[0]!)
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
  for (const p of paths) { const b = boxOf(p); x0 = Math.min(x0, b.x); y0 = Math.min(y0, b.y); x1 = Math.max(x1, b.x + b.w); y1 = Math.max(y1, b.y + b.h) }
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }
}
/** a new picture begins */
export const forget = () => measured.clear()

/** Whether a place lies under it. The same outline is asked about by hundreds of points, so only the edges that pass at that height are looked at. */
export function hides(l: Laid, x: number, y: number): boolean {
  const { p, b } = l, n = p.length
  if (!(x > b.x && x < b.x + b.w && y > b.y && y < b.y + b.h)) return false
  if (n < 32 || (!l.bands && (l.asked = (l.asked ?? 0) + 1) < 5)) return holds(p, x, y)
  const { at, edges, k } = (l.bands ??= banded(p, b)), v = Math.min(at.length - 2, Math.floor((y - b.y) * k))
  let hit = false
  for (let e = at[v]!, z = at[v + 1]!; e < z; e++) {
    const i = edges[e]!, j = i ? i - 2 : n - 2, y0 = p[i + 1]!, y1 = p[j + 1]!
    if (y0 > y !== y1 > y && x < ((p[j]! - p[i]!) * (y - y0)) / (y1 - y0) + p[i]!) hit = !hit
  }
  return hit
}
function banded(p: Path, b: Box) {
  const n = p.length, m = clamp(n >> 3, 4, 64), k = m / b.h, at = new Uint32Array(m + 1), band = (y: number) => Math.min(m - 1, Math.max(0, Math.floor((y - b.y) * k))), from = new Uint8Array(n >> 1), to = new Uint8Array(n >> 1)
  for (let i = 0, j = n - 2; i < n; j = i, i += 2) { const a = band(p[i + 1]!), c = band(p[j + 1]!), lo = Math.min(a, c), hi = Math.max(a, c); from[i >> 1] = lo; to[i >> 1] = hi; for (let v = lo; v <= hi; v++) at[v + 1]!++ }
  for (let v = 0; v < m; v++) at[v + 1]! += at[v]!
  const edges = new Uint32Array(at[m]!), next = at.slice()
  for (let i = 0; i < n; i += 2) for (let v = from[i >> 1]!; v <= to[i >> 1]!; v++) edges[next[v]!++] = i
  return { at, edges, k }
}

/** What is left of a line where outlines laid over it hide it; of `all` those count that come after `first`. */
function less(line: Line, all: readonly Laid[], first = 0): Line[] {
  const b = box(line.pts), over: Laid[] = []
  for (let k = first; k < all.length; k++) { const q = all[k]!.b; if (q.x < b.x + b.w && b.x < q.x + q.w && q.y < b.y + b.h && b.y < q.y + q.h) over.push(all[k]!) }
  if (!over.length) return [line]
  const { pts: p, press: q } = dense(line, 6), n = p.length / 2, out: Line[] = []
  for (let i = 0, a = 0; i <= n; i++) {
    if (i < n && !over.some((o) => hides(o, p[i * 2]!, p[i * 2 + 1]!))) continue
    if (i - a > 1) out.push({ ...line, pts: p.slice(a * 2, i * 2), press: q ? q.slice(a, i) : new Float32Array(i - a).fill(1) })
    a = i + 1
  }
  return out
}

export class Clay {
  readonly fills: Shaped[] = []
  readonly cuts: Cut[] = []
  readonly busts: Bust[] = []
  /** the object that it is stuck into: it lies just under that one */
  root = -1
  /** arms of the empty board (reach.ts) */
  readonly arms: number[] = []
  private readonly drafts: Draft[] = []
  readonly scene: Scene
  readonly look: Look
  readonly object: number
  readonly mode: ModeId
  /** light comes from the left: -1, from the right: 1 */
  readonly sun: 1 | -1
  readonly line: RGB
  /** weight of a contour in units */
  pen: number

  constructor(scene: Scene, look: Look, mode: ModeId, object: number, pen: number) {
    this.mode = mode
    this.scene = scene
    this.look = look
    this.object = object
    this.sun = scene.key[0] > 0 ? 1 : -1
    this.pen = pen
    this.line = mix(hex('#4a2f1b'), hex('#1d1512'), scene.night * 0.7)
  }

  /** A paint named by its day colour in the fresco; at night all of them sink together. Chalk only knows how dark it is, and a statue is one stone. */
  c(day: string | RGB): RGB {
    const c = typeof day === 'string' ? hex(day) : day, n = this.scene.night
    if (this.mode === 'marble') return fromLab([0.66 + 0.24 * toLab(c)[0], 0.004, 0.006])
    if (this.mode === 'chalk') return this.look.tint(fromLab([0.45 + 0.5 * toLab(c)[0], 0, 0]))
    return n > 0 ? mix(shade(c, -0.20 * n), hex('#2a2b3c'), 0.18 * n) : c
  }

  body(paths: (Path | number[])[], color: RGB, mat: MaterialId, o: Partial<Fill> & { as?: Shaped['as'] } = {}): Shaped {
    const f: Shaped = { type: 'fill', paths: paths.map((p) => wound(Float32Array.from(p))), color, mat, bulge: 0.9, detail: 0.7, object: this.object, ...o }
    this.fills.push(f)
    return f
  }
  /** Something flat that lies on a body: an iris, a blush, a border. */
  on(host: Fill, paths: (Path | number[])[], color: RGB, o: { out?: number; soft?: boolean; mat?: MaterialId; detail?: number } = {}): Shaped {
    return this.body(paths, color, o.mat ?? host.mat, { bulge: 0, detail: o.detail ?? 0.95, as: { on: host, out: o.out ?? 0, soft: o.soft } })
  }

  draw(pts: ArrayLike<number>, width = 1, o: { color?: RGB; role?: Line['role']; alpha?: number; press?: Float32Array; taper?: boolean } = {}) {
    const p = Float32Array.from(pts), n = p.length / 2
    if (n < 2) return
    const press = o.press ?? Float32Array.from({ length: n }, (_, i) => 0.35 + 0.65 * Math.sin((Math.PI * (i + 0.5)) / n) ** 0.6)
    this.drafts.push({ line: { pts: p, width: Math.max(1.1, this.pen * width), color: o.color ?? this.line, role: o.role ?? 'detail', alpha: o.alpha, press, object: this.object }, after: this.fills.length })
  }
  /** The outline of a closed shape: thin where it faces the light, heavy where it turns away, and not drawn inside its neighbours. */
  edge(p: Path, width = 1, without: ArrayLike<number>[] = [], o: { color?: RGB; from?: number; to?: number; alpha?: number; /** the path has two ends */ open?: boolean } = {}) {
    const n = p.length / 2, way = area(p) >= 0 ? 1 : -1, [kx, ky] = unit([this.scene.key[0], this.scene.key[1]]), near = without.map(laidOf)
    const hid = (i: number) => near.some((q) => hides(q, p[i * 2]!, p[i * 2 + 1]!))
    const i0 = Math.round((o.from ?? 0) * n), i1 = Math.round((o.to ?? 1) * n), whole = i1 - i0 >= n && !o.open
    let run: number[] = [], press: number[] = []
    const flush = () => { if (run.length > 5) { const m = press.length, q = Float32Array.from(press, (v, i) => v * (0.45 + 0.55 * Math.min(1, Math.min(i, m - 1 - i) / Math.min(4, m / 3)))); this.draw(run, width, { ...o, role: 'contour', press: q }) } run = []; press = [] }
    let start = i0
    if (whole && near.length) for (let i = 0; i < n; i++) if (hid(i)) { start = i; break }
    for (let k = 0; k <= i1 - i0; k++) {
      if (o.open && start + k >= n) break
      const i = (start + k) % n
      if (hid(i)) { flush(); continue }
      const a = ((i + n - 2) % n) * 2, b = ((i + 2) % n) * 2, [tx, ty] = unit([p[b]! - p[a]!, p[b + 1]! - p[a + 1]!]), away = -(ty * kx - tx * ky) * way
      run.push(p[i * 2]!, p[i * 2 + 1]!)
      press.push(0.38 + 0.62 * ramp(-0.4, 0.8, away))
    }
    flush()
  }

  /** A swelling: middle, half lengths along and across, height, turn of the long axis. */
  dome([x, y]: P, rx: number, ry: number, h: number, turn = 0, alpha = 1) { const c = Math.cos(turn) * rx, s = Math.sin(turn) * rx; this.cuts.push({ pts: Float32Array.of(x - c, y - s, x, y, x + c, y + s), width: ry * 2, h, tool: 'dome', alpha }) }
  /** A swelling that runs along a path. */
  ridge(pts: ArrayLike<number>, width: number, h: number, alpha = 1) { this.cuts.push({ pts: Float32Array.from(pts), width, h, tool: 'dome', alpha }) }
  /** A crease. */
  crease(pts: ArrayLike<number>, width: number, h: number) { this.cuts.push({ pts: Float32Array.from(pts), width, h: -Math.abs(h), tool: 'dome', alpha: 0.9 }) }
  /** A fold of cloth: soft on the side toward the light, hard on the other. */
  pleat(pts: ArrayLike<number>, width: number, h: number, press?: Float32Array) {
    const p = Float32Array.from(pts), n = p.length, dx = p[n - 2]! - p[0]!, dy = p[n - 1]! - p[1]!, [kx, ky] = this.scene.key
    // the hard side of the tool lies to the right of the way it moves; turn the path so that this is the side away from the light
    const right = -dy * kx + dx * ky < 0, q = right ? p : Float32Array.from({ length: n }, (_, i) => p[n - 2 - (i & ~1) + (i & 1)]!)
    this.cuts.push({ pts: q, press: press && !right ? press.slice().reverse() : press, width, h, tool: 'pleat', alpha: 0.96 })
  }

  /** What its lines cover, all together. */
  extent(): Box { return (this.span ??= this.spread()) }
  private span: Box | null = null
  private spread(): Box {
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9
    for (const { line } of this.drafts) { const b = box(line.pts); x0 = Math.min(x0, b.x); y0 = Math.min(y0, b.y); x1 = Math.max(x1, b.x + b.w); y1 = Math.max(y1, b.y + b.h) }
    return x1 < x0 ? { x: 0, y: 0, w: 0, h: 0 } : { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }
  }

  private left: Line[] | null = null
  /** All lines, less whatever has been covered since they were drawn, here (which is worked out once) or by `later` outlines of other objects. */
  lines(later: readonly Laid[] = []): Line[] {
    if (!this.left) {
      const all: Laid[] = [], from = [0]
      for (const f of this.fills) { for (const p of f.paths) all.push(laidOf(p)); from.push(all.length) }
      this.left = this.drafts.flatMap(({ line, after }) => less(line, all, from[after]))
    }
    return later.length ? this.left.flatMap((l) => less(l, later)) : this.left
  }
}

/** A stick of chalk and a brush are lifted now and then; between two far corners there have to be places for that. */
export function dense(l: Line, step = 9): Line {
  const p = l.pts, n = p.length >> 1, parts = new Uint8Array(n)
  let far = false, sum = 0
  for (let i = 0; i < n; i++) {
    const m = i + 1 < n ? Math.min(60, Math.max(1, Math.ceil(Math.hypot(p[i * 2 + 2]! - p[i * 2]!, p[i * 2 + 3]! - p[i * 2 + 1]!) / step))) : 1
    if (m > 2) far = true
    sum += parts[i] = m
  }
  if (!far) return l
  const f = l.from?.length === p.length ? l.from : undefined, w = l.press, pts = new Float32Array(sum * 2), from = f && new Float32Array(sum * 2), press = w && new Float32Array(sum)
  for (let i = 0, o = 0; i < n; i++) {
    const a = i * 2, b = Math.min(n - 1, i + 1) * 2, m = parts[i]!
    for (let k = 0; k < m; k++, o++) {
      const t = k / m
      pts[o * 2] = p[a]! + (p[b]! - p[a]!) * t; pts[o * 2 + 1] = p[a + 1]! + (p[b + 1]! - p[a + 1]!) * t
      if (from) { from[o * 2] = f![a]! + (f![b]! - f![a]!) * t; from[o * 2 + 1] = f![a + 1]! + (f![b + 1]! - f![a + 1]!) * t }
      if (press) press[o] = w![i]! + (w![b >> 1]! - w![i]!) * t
    }
  }
  return { ...l, pts, from, press }
}

export { Material }
