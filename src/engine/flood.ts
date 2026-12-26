/**
 * Bucket fills. A fill mark stores one point; the area it covers follows from the marks before it.
 *
 * Worked out on a small grid of our own, never on a canvas, so the page, the painter's thread and
 * every visitor's machine arrive at exactly the same shape. People leave gaps in their outlines, so
 * when paint would leak through a small one, the gap is treated as closed.
 *
 * An area is a set of cells, one bit for each, 32 to a number: a drawing may hold 200 fills that all
 * run over the whole paper, and whoever opens it waits for every one of them.
 */
import { markPath } from './shapes.ts'
import { BOARD_H, BOARD_W, type Mark, type Path } from './types.ts'

export interface Flood {
  /** closed contours in board units: outlines run one way, holes the other (non-zero winding works) */
  paths: Path[]
  /** share of the paper covered, 0..1 */
  area: number
}

const CELL = 2.5
const W = BOARD_W / CELL, H = BOARD_H / CELL
/** Half-widths, in cells, of the gaps we are willing to close. */
const GAPS = [1, 3, 6]
/** The cells within that many steps of one, a diagonal step counting 1.4: how far they reach to either side, row by row. */
const NEAR: Record<number, number[]> = { 1: [1, 0], 3: [3, 2, 2, 0], 6: [6, 5, 5, 4, 4, 2, 0] }
const PAPER = 0xffffff
/** The longest outline we follow, in cell sides. The busiest drawing we know has 4,500. */
const LONGEST = 16_000

/**
 * Numbers to a row, rows from the one above the paper to the one below it. The last bits of a row lie beside the
 * paper too, so nothing here has to look out for the edges: out there nothing is ever set.
 */
const R = (W >> 5) + 1, SIZE = R * (H + 2), ROW = R * 32
type Bits = Int32Array
const cell = (x: number, y: number) => (y + 1) * ROW + x
const has = (b: Bits, at: number) => (b[at >> 5]! >>> at) & 1

interface Kept { before: Mark[]; flood: Flood; mask: Bits }
const kept = new WeakMap<Mark, Kept>()

/** Fills depend on everything drawn before them. Marks that did not change keep their identity. */
const valid = (k: Kept, marks: readonly Mark[], i: number) => k.before.length === i && k.before.every((b, j) => b === marks[j])

/** The colour of every cell as it was left, and the marks that lie there: the next drawing is mostly this one and a little more. */
const sheet = { marks: [] as Mark[], ink: new Int32Array(SIZE * 32) }

/** The area of every fill mark, by its index in `marks`. */
export function floods(marks: readonly Mark[]): Map<number, Flood> {
  const out = new Map<number, Flood>()
  // this runs on every pointer move, so finished work must cost nothing
  let last = -1
  marks.forEach((m, i) => {
    if (m.t !== 'fill') return
    const k = kept.get(m)
    if (k && valid(k, marks, i)) out.set(i, k.flood); else last = i
  })
  if (last < 0) return out
  const { ink } = sheet
  if (!sheet.marks.length || sheet.marks.length > last || !sheet.marks.every((m, i) => m === marks[i])) {
    sheet.marks = []
    ink.fill(-1)
    for (let y = 0; y < H; y++) ink.fill(PAPER, cell(0, y), cell(W, y))
  }
  for (let i = sheet.marks.length; i <= last; i++) {
    const m = marks[i]!
    if (m.t !== 'fill') stamp(ink, m)
    else {
      let k = kept.get(m)
      if (!k || !valid(k, marks, i)) {
        const { mask, paths, size } = area(ink, m.p[0]!, m.p[1]!)
        k = { before: marks.slice(0, i), mask, flood: { paths, area: size / (W * H) } }
        kept.set(m, k)
      }
      pour(ink, k.mask, m.c)
      out.set(i, k.flood)
    }
    sheet.marks.push(m)
  }
  return out
}

/** Lay a stroke on the grid. Spray is dust and does not hold paint back; nor does a faint wash. */
function stamp(ink: Int32Array, m: Mark) {
  if (m.t === 'spray' || (m.o < 0.35 && m.t !== 'eraser')) return
  const { pts, closed } = markPath(m), n = pts.length / 2, color = m.t === 'eraser' ? PAPER : m.c
  const r = Math.max(0.75, m.s / 2 / CELL), r2 = r * r
  // what this stroke covered last in each row, from .. to: where it goes to and fro on one spot there is little left to do
  const from = new Int32Array(H), to = new Int32Array(H), edge = (x: number) => (x < 0 ? 0 : x > W ? W : x)
  let lx = NaN, ly = NaN
  const dot = (x: number, y: number) => {
    // a stretch begins where the last one ended, but for a hair of rounding that can decide about a cell on the rim
    if (x === lx && y === ly) return
    lx = x
    ly = y
    const c = Math.floor(x), y1 = Math.min(H - 1, Math.floor(y + r - 0.5))
    for (let b = Math.max(0, Math.ceil(y - r - 0.5)); b <= y1; b++) {
      const dy = b + 0.5 - y, d2 = dy * dy, u = from[b]!, v = to[b]!
      let a = c, z = c + 1, dx = 0
      if (c >= u && c < v) { a = u; z = v } else if ((dx = c + 0.5 - x) * dx + d2 > r2) continue
      while ((dx = a - 0.5 - x) * dx + d2 <= r2) a--
      while ((dx = z + 0.5 - x) * dx + d2 <= r2) z++
      if (a === u && z === v) continue
      ink.fill(color, cell(edge(a), b), cell(edge(z), b))
      if (a <= v && z >= u) { a = Math.min(a, u); z = Math.max(z, v) }
      from[b] = a
      to[b] = z
    }
  }
  for (let i = 0; i < (closed ? n : Math.max(1, n - 1)); i++) {
    const j = (i + 1) % n, ax = pts[i * 2]! / CELL, ay = pts[i * 2 + 1]! / CELL, bx = pts[j * 2]! / CELL, by = pts[j * 2 + 1]! / CELL
    const steps = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / Math.max(0.6, r * 0.5)))
    for (let k = 0; k <= steps; k++) dot(ax + ((bx - ax) * k) / steps, ay + ((by - ay) * k) / steps)
  }
}

let pad: Int32Array | null = null

/**
 * The ground a scribble covers: the line itself and whatever lies between two runs of it no more than `gap` apart.
 * Specks and pinholes are left out, and the largest piece comes first.
 */
export function covered(m: Mark, gap: number): Flood {
  const ink = (pad ??= new Int32Array(SIZE * 32)).fill(0), n = Math.ceil(gap / 2 / CELL)
  stamp(ink, { ...m, t: 'pencil', o: 1, c: 1 })
  const line = alike(ink, 1)
  top = R
  end = SIZE - R
  while (top < end && !line[top]) top++
  while (end > top && !line[end - 1]) end--
  if (top === end) return { paths: [], area: 0 }
  top = Math.max(R, top - (top % R) - (n + 1) * R)
  end = Math.min(SIZE - R, end + R - 1 - ((end - 1) % R) + (n + 1) * R)
  // half the gap outwards on all sides and back again; beyond the edge of the paper there is nothing to come back from
  const rest = wider(line, n)
  for (let i = top; i < end; i++) rest[i] = ~rest[i]! & paper(i)
  const mask = wider(rest, n)
  for (let i = top; i < end; i++) mask[i] = ~mask[i]! & paper(i)
  const area = count(mask) / (W * H), all = contours(mask).map((p) => ({ p, a: Math.abs(within(p)) })).filter(({ a }) => a > Math.max(250, 1.5 * gap * gap)).sort((a, b) => b.a - a.a)
  return { paths: all.map(({ p }) => p), area }
}

/** The bits of a number that lie on the paper. */
const paper = (i: number) => ((i + 1) % R ? -1 : (1 << (W & 31)) - 1)
const within = (p: Path) => { let a = 0; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) a += p[j]! * p[i + 1]! - p[i]! * p[j + 1]!; return a / 2 }

/** Cells and all others within so many steps, straight ones and slanting ones in turn, so that it grows round. */
function wider(mask: Bits, steps: number): Bits {
  const row = (b: Bits, i: number) => b[i]! | (b[i]! << 1) | (b[i - 1]! >>> 31) | (b[i]! >>> 1) | (b[i + 1]! << 31)
  let a: Bits = mask.slice(), b: Bits = new Int32Array(SIZE)
  for (let s = 0; s < steps; s++) {
    for (let i = top; i < end; i++) b[i] = (row(a, i) | (s & 1 ? row(a, i - R) | row(a, i + R) : a[i - R]! | a[i + R]!)) & paper(i)
    ;[a, b] = [b, a]
  }
  return a
}

/** Colour the cells of an area. They all have one colour, so the same change does for each of them, without asking which. */
function pour(ink: Int32Array, mask: Bits, color: number) {
  let change = 0
  for (let i = R; i < SIZE - R; i++) {
    const v = mask[i]!, k = i * 32
    if (!v) continue
    change ||= ink[k + 31 - Math.clz32(v & -v)]! ^ color
    if (v === -1) ink.fill(color, k, k + 32)
    else for (let b = 0; b < 32; b++) ink[k + b]! ^= change & -((v >>> b) & 1)
  }
}

/** All cells of one colour. */
function alike(ink: Int32Array, color: number): Bits {
  const out = new Int32Array(SIZE)
  for (let i = R; i < SIZE - R; i++) {
    let v = 0
    for (let b = 0; b < 32; b++) v |= +(ink[i * 32 + b] === color) << b
    out[i] = v
  }
  return out
}

interface Area { at: number; open: Bits; mask: Bits; size: number; paths: Path[] }
/** The area worked out last: one colour after another is poured on the same spot. */
let recent: Area | null = null
/** The rows it takes up, so that a small area is not looked for all over the paper. */
let top = R, end = SIZE - R

function area(ink: Int32Array, x: number, y: number): Area {
  const at = cell(Math.min(W - 1, Math.max(0, Math.floor(x / CELL))), Math.min(H - 1, Math.max(0, Math.floor(y / CELL))))
  const open = spread(alike(ink, ink[at]!), at)
  if (recent?.at === at && same(recent.open, open, SIZE)) return recent
  top = R
  end = SIZE - R
  while (!open[top]) top++
  while (!open[end - 1]) end--
  top -= top % R
  end += R - 1 - ((end - 1) % R)
  const mask = shut(open, at)
  return (recent = { at, open, mask, size: count(mask), paths: contours(mask) })
}

function same(a: ArrayLike<number>, b: ArrayLike<number>, n: number): boolean { let i = 0; while (i < n && a[i] === b[i]) i++; return i === n }

/** An area without what paint would only reach through a small gap. */
function shut(open: Bits, at: number): Bits {
  const size = count(open), thinned = [open]
  for (const g of GAPS) {
    const deep = core(thinned, g), start = nearest(deep, open, at, g)
    if (start < 0) break
    const inner = spread(deep, start)
    if (count(inner) >= size * 0.94) continue
    // worth it only when it holds back a real leak through an opening that is small beside the shape
    const grown = regrow(inner, open, g + 1)
    if (count(grown) >= size * 0.94 || !has(grown, at)) continue
    const { seam, edge } = rim(grown, open)
    if (seam <= g * 7 && seam < edge * 0.16) return grown
  }
  return open
}

/** The cells next to those of `b`, in the place of one number. */
const beside = (b: Bits, i: number) => (b[i]! << 1) | (b[i - 1]! >>> 31) | (b[i]! >>> 1) | (b[i + 1]! << 31) | b[i - R]! | b[i + R]!

/** Everything reachable from one cell without crossing a side. */
function spread(free: Bits, at: number): Bits {
  const out = new Int32Array(SIZE), s = at >> 5, todo = [s, s - 1, s + 1, s - R, s + R]
  out[s] = free[s]! & (1 << at)
  while (todo.length) {
    const i = todo.pop()!, f = free[i]!
    let l = (out[i]! | beside(out, i)) & f
    if (l === out[i]) continue
    // on to both sides as far as it is free: 1, 2, 4, 8, then 16 cells at a time
    if (f === -1) l = f
    else if (l !== f) { let r = l; for (let k = 1, p = f, q = f; k < 32; k *= 2) { l |= p & (l << k); p &= p << k; r |= q & (r >>> k); q &= q >>> k } l |= r }
    out[i] = l
    if (l & free[i - R]! & ~out[i - R]!) todo.push(i - R)
    if (l & free[i + R]! & ~out[i + R]!) todo.push(i + R)
    if (l & 1 && free[i - 1]! < 0 && out[i - 1]! >= 0) todo.push(i - 1)
    if (l < 0 && free[i + 1]! & ~out[i + 1]! & 1) todo.push(i + 1)
  }
  return out
}

/** What lies more than `g` steps from the nearest line and from the edge of the paper. `thinned`: the area with 0, 1, 2 .. cells taken off at either side. */
function core(thinned: Bits[], g: number): Bits {
  const open = thinned[0]!, out = new Int32Array(SIZE), a = Math.max(top, (g + 1) * R), z = Math.min(end, SIZE - (g + 1) * R)
  for (let k = thinned.length; k <= g; k++) {
    const t = thinned[k - 1]!.slice()
    for (let i = top; i < end; i++) if (t[i]) t[i]! &= ((open[i]! << k) | (open[i - 1]! >>> (32 - k))) & ((open[i]! >>> k) | (open[i + 1]! << (32 - k)))
    thinned.push(t)
  }
  for (let i = a; i < z; i++) out[i] = thinned[g]![i]!
  for (let d = 1; d <= g; d++) {
    const t = thinned[NEAR[g]![d]!]!, far = d * R
    for (let i = a; i < z; i++) if (out[i]) out[i]! &= t[i - far]! & t[i + far]!
  }
  return out
}

/** A cell deep enough inside, close to where the visitor clicked and not across a line from it. */
function nearest(deep: Bits, open: Bits, at: number, g: number): number {
  if (has(deep, at)) return at
  const seen = new Set([at])
  let edge = [at]
  for (let step = 0; step < g * 2 + 3 && edge.length; step++) {
    const next: number[] = []
    for (const i of edge) for (const j of [i - 1, i + 1, i - ROW, i + ROW]) {
      if (!has(open, j) || seen.has(j)) continue
      if (has(deep, j)) return j
      seen.add(j)
      next.push(j)
    }
    edge = next
  }
  return -1
}

/** Give back the rim that closing the gaps took away. */
function regrow(mask: Bits, open: Bits, steps: number): Bits {
  let a = mask, b: Bits = new Int32Array(SIZE)
  for (let s = 0; s < steps; s++) {
    for (let i = top; i < end; i++) b[i] = a[i] === open[i] ? a[i]! : (a[i]! | beside(a, i)) & open[i]!
    ;[a, b] = [b, a]
  }
  return a
}

/** How many cells lie at the edge of an area, and how many of those (the seam) face open paper. */
function rim(mask: Bits, open: Bits): { seam: number; edge: number } {
  const rest = new Int32Array(SIZE)
  for (let i = top; i < end; i++) rest[i] = open[i]! & ~mask[i]!
  let seam = 0, edge = 0
  for (let i = top; i < end; i++) {
    const m = mask[i]!
    if (!m) continue
    seam += ones(m & beside(rest, i))
    edge += ones(m & ~(((m << 1) | (mask[i - 1]! >>> 31)) & ((m >>> 1) | (mask[i + 1]! << 31)) & mask[i - R]! & mask[i + R]!))
  }
  return { seam, edge }
}

function ones(v: number): number {
  v -= (v >>> 1) & 0x55555555
  v = (v & 0x33333333) + ((v >>> 2) & 0x33333333)
  return Math.imul((v + (v >>> 4)) & 0x0f0f0f0f, 0x01010101) >>> 24
}
function count(b: Bits): number { let n = 0; for (let i = top; i < end; i++) if (b[i]) n += ones(b[i]!); return n }

/** One cell further, so the paint slips under the line that holds it. */
function tuck(mask: Bits): Bits {
  const out = new Int32Array(SIZE)
  top = Math.max(R, top - R)
  end = Math.min(SIZE - R, end + R)
  for (let i = top; i < end; i++) out[i] = (mask[i]! | beside(mask, i)) & ((i + 1) % R ? -1 : (1 << (W & 31)) - 1)
  return out
}

/** Cell sides between an area and the rest. */
function sides(mask: Bits): number {
  let n = 0
  for (let i = top; i < end; i++) { const m = mask[i]!; if (m) n += ones(m & ~mask[i - R]!) + ones(m & ~((m << 1) | (mask[i - 1]! >>> 31))) }
  return n * 2
}

/** The outlines of the area before, by the corner they begin at: round most things in a picture nothing has changed since. */
let known = new Map<number, { way: Uint8Array; path: Path }>()
const way = new Uint8Array(LONGEST)
/** From grid corner to grid corner: 0 right, 1 down, 2 left, 3 up. A corner goes by the cell below it on the right; from there to the two cells ahead. */
const STEP = [1, ROW, -1, -ROW], RIGHT = [0, -1, -ROW - 1, -ROW], LEFT = [-ROW, 0, -1, -ROW - 1]

/** Walk every border of the mask, keeping filled cells on the right-hand side. */
function contours(mask: Bits): Path[] {
  let under = tuck(mask)
  // paint that would have to go round more corners than in any drawing covers the smallest of them
  while (sides(under) > LONGEST) under = tuck(under)
  // every border runs to the right somewhere, along the top of a cell with nothing above it
  const tops = new Int32Array(SIZE), out: Path[] = [], now: typeof known = new Map()
  for (let i = top; i < end; i++) tops[i] = under[i]! & ~under[i - R]!
  for (let i = top; i < end; i++) while (tops[i]) {
    const start = i * 32 + 31 - Math.clz32(tops[i]! & -tops[i]!)
    let at = start, d = 0, n = 0
    do {
      if (!d) tops[at >> 5]! &= ~(1 << at)
      way[n++] = d
      at += STEP[d]!
      // prefer the tight turn so that areas touching at a corner stay apart
      if (!has(under, at + RIGHT[d]!)) d = (d + 1) & 3
      else if (has(under, at + LEFT[d]!)) d = (d + 3) & 3
    } while (at !== start || d)
    if (n < 8) continue
    const was = known.get(start), line = was && was.way.length === n && same(was.way, way, n) ? was : { way: way.slice(0, n), path: relax(start, n) }
    now.set(start, line)
    out.push(line.path)
  }
  known = now
  return out
}

let trail = new Float64Array(LONGEST * 2), spare = new Float64Array(LONGEST * 2)

/** Round off the stair-steps, then drop the points that no longer matter. */
function relax(start: number, n: number): Path {
  for (let i = 0, x = (start % ROW) * CELL, y = (Math.floor(start / ROW) - 1) * CELL; i < n; i++) {
    const d = way[i]!, step = d === 0 || d === 1 ? CELL : -CELL
    trail[i * 2] = x
    trail[i * 2 + 1] = y
    if (d & 1) y += step; else x += step
  }
  for (let r = 0; r < 3; r++) {
    const a = trail, b = spare
    for (let i = 0; i < n; i++) {
      const q = (i ? i - 1 : n - 1) * 2, s = (i < n - 1 ? i + 1 : 0) * 2, x = a[i * 2]!, y = a[i * 2 + 1]!, still = x <= 0 || x >= BOARD_W || y <= 0 || y >= BOARD_H // the paper's own edge stays straight
      b[i * 2] = still ? x : x * 0.5 + (a[q]! + a[s]!) * 0.25
      b[i * 2 + 1] = still ? y : y * 0.5 + (a[q + 1]! + a[s + 1]!) * 0.25
    }
    ;[trail, spare] = [b, a]
  }
  const a = trail, out = spare
  let m = 0
  for (let i = 0; i < n; i++) {
    const x = a[i * 2]!, y = a[i * 2 + 1]!, s = (i < n - 1 ? i + 1 : 0) * 2
    if (m >= 2 && i < n - 1) {
      // not 14 to the next point, and not 0.22 off the straight way there; the squares are exact, a root is not on every machine
      const px = out[m - 2]!, py = out[m - 1]!, dx = a[s]! - px, dy = a[s + 1]! - py, l = dx * dx + dy * dy, c = dx * (y - py) - dy * (x - px)
      if (l > 0 && l < 196 && c * c * 2500 < l * 121) continue
    }
    out[m++] = x
    out[m++] = y
  }
  return Float32Array.from(out.subarray(0, m))
}
