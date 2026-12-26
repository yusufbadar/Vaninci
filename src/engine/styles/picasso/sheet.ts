/**
 * The sheet a cubist picture is laid out on: flat shapes of paint, back to front, and painted lines over them.
 * Pure data made on the CPU; render.ts turns it into oil.
 */
import type { Composition, Fill, Path, RGB } from '../../types.ts'
import { toLab } from './colour.ts'
import { type Bounds, type Poly, bounds, inside, tidy, within } from './geom.ts'

/** How a shape's paint behaves when seen close up. */
export const Skin = { brushed: 0, enamel: 1, crackle: 2, sand: 3 } as const

/** One flat shape of paint. */
export interface Plane {
  p: Poly
  color: RGB
  /** what lies beneath: shows at the seams and where the brush ran dry */
  under: RGB
  /** which way the brush ran, radians */
  dir: number
  key: number
  /** 0 one even coat .. 1 scrubbed on */
  rough: number
  skin: number
  /** second colour at the far end of `grad` (facets are light at one edge and dark at the other) */
  color2?: RGB
  grad?: [number, number, number, number]
  /** units over which the first colour dies away from the start of `grad`, as a shadow leaves an edge; 0 or none: an even slope */
  sudden?: number
  /** a second shaded edge: its inward normal, how far along it the edge lies, how much darker (lightness) */
  side?: [number, number, number, number]
  /** place in the pile, from 1; settled when the sheet is sealed */
  id: number
  b: Bounds
}

/** One painted line. It is seen only on the shapes between `lo` and `hi` in the pile. */
export interface Stripe {
  p: Poly
  /** the visitor's shaky original, point for point, while it eases into place */
  from?: ArrayLike<number>
  closed: boolean
  width: number
  /** null: ink, black or cream as the ground demands; settled when the sheet is sealed */
  color: RGB | null
  alpha: number
  key: number
  /** 0 even .. 1 swells and thins a lot */
  swell: number
  /** 0 blunt .. 1 pointed ends */
  taper: number
  /** 0 fully loaded .. 1 dry and broken */
  dry: number
  lo: Plane | null
  hi: Plane | null
  /** set when it belongs to one shape only, as patterns do */
  on?: Plane | null
}

export interface Sheet {
  planes: Plane[]
  lines: Stripe[]
  /** where, in either list, that begins which belongs to loose lines at the end of the drawing; one of them may be growing */
  young?: readonly [planes: number, lines: number]
  /** what a hand that works with the shared maps has for them */
  fills?: Fill[]
  over?: Fill[]
}
/** A sheet travels to the painter inside an ordinary composition. */
export interface CubistComposition extends Composition {
  readonly sheet: Sheet
  /** somebody is drawing at this moment, or next to nothing has changed: it is wanted at once, and it is quick */
  now: boolean
  /** more has changed than the line under the pen */
  anew: boolean
  /** ms it took to compose, as far as that is done, and when the drawing had been read */
  took: number
  at: number
}
/**
 * What a finished stroke changes can be the whole picture. Then the sheet is composed only when the painter asks for it, so that
 * reading the drawing, composing and painting it need not all fit into one frame; see `Studio.paint`.
 */
export function composed({ now, anew }: { now: boolean; anew: boolean }, make: () => Sheet, maps = false): CubistComposition {
  let sheet: Sheet | null = null
  const none: Fill[] = [], c = {
    now, anew, took: 0, at: performance.now(), lines: [],
    get sheet(): Sheet { if (!sheet) { const since = performance.now(); sheet = make(); c.took = performance.now() - since } return sheet },
    get fills(): Fill[] { return (maps && c.sheet.fills) || none },
    get over(): Fill[] { return (maps && c.sheet.over) || none },
  }
  if (now) void c.sheet
  return c
}

export type PlaneOptions = Partial<Omit<Plane, 'p' | 'color' | 'id' | 'b'>>
export type StripeOptions = Partial<Omit<Stripe, 'p' | 'color' | 'width'>>

/** Shape numbers must fit the painter's tables. */
export const MOST_PLANES = 1000, MOST_LINES = 2600

export class Layout implements Sheet {
  planes: Plane[] = []
  lines: Stripe[] = []
  /** how many lines have their colour, how many shapes lie in the map of tones, and the map */
  private inked = 0
  private toned = 0
  private tone: Float32Array | null = null
  private kept: { planes: Plane[]; lines: Stripe[]; toned: number; tone: Float32Array | null } | null = null

  /** The shape on top of the pile right now. */
  get top(): Plane | null { return this.planes[this.planes.length - 1] ?? null }

  /** Lay a shape on the pile; null when it is too small to see. */
  plane(p: Poly, color: RGB, o: PlaneOptions = {}): Plane | null {
    const q = tidy(p, 0.3)
    if (q.length < 6 || this.planes.length >= MOST_PLANES) return null
    // (written out: copying the options over would take ten times as long, and this is done thousands of times for a picture)
    const s: Plane = { p: q, color, under: o.under ?? color, dir: o.dir ?? 0, key: o.key ?? this.planes.length, rough: o.rough ?? 0.4, skin: o.skin ?? Skin.brushed, color2: o.color2, grad: o.grad, sudden: o.sudden, side: o.side, id: 0, b: bounds(q) }
    this.planes.push(s)
    return s
  }

  /** Paint a line. Unless told otherwise it lies on everything painted so far and goes under what comes later. */
  line(p: Poly | Path, width: number, color: RGB | null, o: StripeOptions = {}) {
    if (p.length < 4 || !(width > 0) || this.lines.length >= MOST_LINES || o.on === null) return
    const { on } = o
    this.lines.push({ p: p as Poly, from: o.from, closed: o.closed ?? false, width, color, alpha: o.alpha ?? 1, key: o.key ?? this.lines.length, swell: o.swell ?? 0.35, taper: o.taper ?? 0.1, dry: o.dry ?? 0.15, lo: 'lo' in o ? o.lo! : on ?? null, hi: 'hi' in o ? o.hi! : on ?? this.top, on }) // (a limit that is handed over empty is none)
  }

  /** The shape seen at a point. */
  at(x: number, y: number, below = this.planes.length): Plane | null {
    for (let i = below - 1; i >= 0; i--) { const s = this.planes[i]!; if (x >= s.b.x0 && x <= s.b.x1 && y >= s.b.y0 && y <= s.b.y1 && inside(s.p, x, y)) return s }
    return null
  }

  /**
   * Run a shape across part of the pile: everything it crosses changes colour inside it, and stays where it was in
   * depth. `f` gives the new colour, or null to leave a shape alone.
   */
  cross(convex: Poly, from: number, f: (s: Plane) => PlaneOptions & { color: RGB } | null): Plane[] {
    const b = bounds(convex), out: Plane[] = this.planes.slice(0, from), added: Plane[] = [], last = new Map<Plane, Plane>()
    for (let i = from; i < this.planes.length; i++) {
      const s = this.planes[i]!
      out.push(s)
      if (s.b.x1 < b.x0 || s.b.x0 > b.x1 || s.b.y1 < b.y0 || s.b.y0 > b.y1 || out.length + this.planes.length - i >= MOST_PLANES - 8) continue
      const o = f(s)
      if (!o) continue
      for (const q of within(s.p, convex)) { const t: Plane = { ...s, grad: undefined, color2: undefined, ...o, p: q, b: bounds(q), id: 0 }; out.push(t); added.push(t); last.set(s, t) }
    }
    this.planes = out
    this.toned = 0; this.tone = null
    // a line that lay on a shape lies on its new piece too, and may have to change from black to cream there
    for (const l of this.lines) { const t = l.hi && last.get(l.hi); if (t) { l.hi = t; if (l.on) l.on = null } }
    return added
  }

  /** Number the pile, settle the colour of the ink and hand it over. */
  seal(): Sheet {
    this.settle()
    const { kept } = this
    return { planes: this.planes, lines: this.lines, young: kept ? [kept.planes.length, kept.lines.length] : undefined }
  }
  /** Settle what is laid so far and remember it; `back` returns to it, however often. */
  rest() { this.settle(); this.kept = { planes: this.planes, lines: this.lines, toned: this.toned, tone: this.tone } }
  back() { const k = this.kept; if (k) { this.planes = k.planes.slice(); this.lines = k.lines.slice(); this.inked = k.lines.length; this.toned = k.toned; this.tone = k.tone?.slice() ?? null } }

  /**
   * Black ink turns cream where it runs through the dark, but only over a real stretch: a hand does not change
   * brushes for a centimetre. The pile is first laid into a coarse map of lightness.
   */
  private settle() {
    this.planes.forEach((s, i) => { s.id = i + 1 })
    const fresh = this.lines.slice(this.inked)
    if (!fresh.some((l) => !l.color)) { this.inked = this.lines.length; return }
    const tone = (this.tone ??= new Float32Array(TW * TH).fill(0.9))
    for (; this.toned < this.planes.length; this.toned++) { const s = this.planes[this.toned]!; lay(s.p, s.b, tone, toLab(s.color)[0]) }
    const at = (x: number, y: number) => { const i = Math.floor(x / CELL), j = Math.floor(y / CELL); return i < 0 || j < 0 || i >= TW || j >= TH ? 1 : tone[j * TW + i]! }
    const out: Stripe[] = this.lines.slice(0, this.inked)
    for (const l of fresh) {
      if (l.color) { out.push(l); continue }
      const p = l.closed ? [...l.p, l.p[0]!, l.p[1]!] : Array.from(l.p), n = p.length >> 1, far = l.width / 2 + 4
      if (l.on) { out.push({ ...l, color: toLab(l.on.color)[0] < DARK ? PALE : INK }); continue }
      // lengths of dark and light along the line
      let runs: { from: number; to: number; dark: boolean; len: number }[] = []
      for (let i = 0; i + 1 < n; i++) {
        const x0 = p[i * 2]!, y0 = p[i * 2 + 1]!, dx = p[i * 2 + 2]! - x0, dy = p[i * 2 + 3]! - y0, L = Math.hypot(dx, dy) || 1, k = Math.min(24, Math.max(1, Math.ceil(L / 14)))
        for (let j = 0; j < k; j++) {
          const t = (j + 0.5) / k, x = x0 + dx * t, y = y0 + dy * t, nx = (-dy / L) * far, ny = (dx / L) * far, dark = at(x + nx, y + ny) < DARK && at(x - nx, y - ny) < DARK, last = runs[runs.length - 1]
          if (last && last.dark === dark) { last.to = i + (j + 1) / k; last.len += L / k } else runs.push({ from: i + j / k, to: i + (j + 1) / k, dark, len: L / k })
        }
      }
      // short runs join their neighbours; what is left is one colour or a few long pieces
      const least = Math.max(38, l.width * 5)
      const long: typeof runs = []
      for (const [i, r] of runs.entries()) {
        const last = long[long.length - 1], next = runs[i + 1]
        if (last && (last.dark === r.dark || r.len < least)) { last.to = r.to; last.len += r.len } else if (!last && next && r.len < least) { next.from = r.from; next.len += r.len } else long.push(r)
      }
      runs = long
      if (runs.length < 2) { out.push({ ...l, color: runs[0]?.dark ? PALE : INK }); continue }
      const point = (t: number): [number, number] => { const i = Math.min(n - 2, Math.floor(t)), f = t - i; return [p[i * 2]! + (p[i * 2 + 2]! - p[i * 2]!) * f, p[i * 2 + 1]! + (p[i * 2 + 3]! - p[i * 2 + 1]!) * f] }
      for (const [i, r] of runs.entries()) { const q: Poly = [...point(r.from)]; for (let v = Math.floor(r.from) + 1; v < r.to; v++) q.push(p[v * 2]!, p[v * 2 + 1]!); q.push(...point(r.to)); out.push({ ...l, p: q, from: undefined, closed: false, key: l.key + i * 131, color: r.dark ? PALE : INK }) }
    }
    this.lines = out
    this.inked = out.length
  }
}

const CELL = 8, TW = 125, TH = 100, DARK = 0.4, INK: RGB = [0.115, 0.098, 0.088], PALE: RGB = [0.915, 0.9, 0.85]
/** Up to this many edges are crossed on one row; more than any shape here has. */
const MOST = 24, hits = new Float32Array(TH * MOST), count = new Uint8Array(TH)
/** Fill a shape into the map: walk its edges once, note where each row is crossed, then fill between the crossings. */
function lay(p: Poly, b: Bounds, into: Float32Array, v: number) {
  const y0 = Math.max(0, Math.ceil(b.y0 / CELL - 0.5)), y1 = Math.min(TH - 1, Math.floor(b.y1 / CELL - 0.5))
  if (y1 < y0) return
  count.fill(0, y0, y1 + 1)
  for (let i = 0, k = p.length - 2; i < p.length; k = i, i += 2) {
    let ax = p[k]!, ay = p[k + 1]!, bx = p[i]!, by = p[i + 1]!
    if (ay > by) { let t = ax; ax = bx; bx = t; t = ay; ay = by; by = t }
    const from = Math.max(y0, Math.ceil(ay / CELL - 0.5)), to = Math.min(y1, Math.ceil(by / CELL - 0.5) - 1), m = (bx - ax) / (by - ay)
    for (let j = from; j <= to; j++) { const n = count[j]!; if (n < MOST) { hits[j * MOST + n] = ax + ((j + 0.5) * CELL - ay) * m; count[j] = n + 1 } }
  }
  for (let j = y0; j <= y1; j++) {
    const n = count[j]!, o = j * MOST
    for (let i = 1; i < n; i++) { const x = hits[o + i]!; let q = i - 1; while (q >= 0 && hits[o + q]! > x) { hits[o + q + 1] = hits[o + q]!; q-- } hits[o + q + 1] = x }
    for (let i = 0; i + 1 < n; i += 2) { const a = Math.max(0, Math.ceil(hits[o + i]! / CELL - 0.5)), c = Math.min(TW - 1, Math.floor(hits[o + i + 1]! / CELL - 0.5)); if (c >= a) into.fill(v, j * TW + a, j * TW + c + 1) }
  }
}
