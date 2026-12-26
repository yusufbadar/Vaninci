/**
 * Loose lines that lie together and have no name are one thing all the same: a hare in ten strokes, a table in four.
 * This finds what they go round even where they do not quite meet, and what sticks out of it. A ball as wide as the
 * gaps a hand leaves is rolled round the drawing: whatever it cannot reach is the body.
 */
import type { CleanStroke, RGB } from '../types.ts'
import { type Bounds, across, type Poly, area, bounds, clamp, hull, inside, key, length, loops, outline, resample, simplify, size, walked } from './poly.ts'

export interface Limb { line: Poly; w: number; k: number; q: CleanStroke }
export interface Lump {
  /** what the lines go round, the largest first */
  body: Poly[]
  /** single strokes that go round something of their own in it: an ear, a shell */
  parts: { p: Poly; k: number; q: CleanStroke; /** more bow than ring: half a head */ open: boolean }[]
  limbs: Limb[]
  /** which limb lies across the others when there is no body: the top of a table; -1 none */
  flat: number
  /** what was drawn on it: eyes, whiskers, a spiral */
  marks: CleanStroke[]
  /** the strokes its edge is made of */
  rim: CleanStroke[]
  /** furniture: painted as wood */
  timber?: boolean
  /** how much of the skin stretched over everything is body, 0..1 */
  full: number
  box: Bounds
  S: number
  tint: RGB | null
}

/** How fine the drawing is looked at, how wide a gap may be (in cells, one side), and how many strokes make one thing at most. */
const FINE = 84, REACH = 4.4
export const MOST = 60

/** Cells to the nearest marked one: one pass down, one pass up. (Written out: this runs over every cell five times.) */
function far(on: Uint8Array, w: number, h: number): Float32Array {
  const n = w * h, d = new Float32Array(n)
  for (let i = 0; i < n; i++) d[i] = on[i] ? 0 : 1e6
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
    let v = d[i]!, t = 0
    if (v === 0) continue
    if (x > 0 && (t = d[i - 1]! + 1) < v) v = t
    if (y > 0) { if ((t = d[i - w]! + 1) < v) v = t; if (x > 0 && (t = d[i - w - 1]! + 1.414) < v) v = t; if (x < w - 1 && (t = d[i - w + 1]! + 1.414) < v) v = t }
    d[i] = v
  }
  for (let y = h - 1, i = n - 1; y >= 0; y--) for (let x = w - 1; x >= 0; x--, i--) {
    let v = d[i]!, t = 0
    if (v === 0) continue
    if (x < w - 1 && (t = d[i + 1]! + 1) < v) v = t
    if (y < h - 1) { if ((t = d[i + w]! + 1) < v) v = t; if (x > 0 && (t = d[i + w - 1]! + 1.414) < v) v = t; if (x < w - 1 && (t = d[i + w + 1]! + 1.414) < v) v = t }
    d[i] = v
  }
  return d
}

/** Drawn round and back again, or nearly. */
export const shut = ({ closed, pts: p, box: b }: CleanStroke) => closed || (p.length > 8 && Math.hypot(p[0]! - p[p.length - 2]!, p[1]! - p[p.length - 1]!) < Math.max(b.w, b.h) * 0.3)
export const span = (q: CleanStroke) => Math.max(q.box.w, q.box.h)
const chord = (p: ArrayLike<number>) => Math.hypot(p[p.length - 2]! - p[0]!, p[p.length - 1]! - p[1]!)
/** Straight pieces with their open side down and no gap to close: the front of a table, a door, a bridge. */
function frame(q: CleanStroke, S: number): Poly[] | null {
  const p = simplify(q.pts, S * 0.05), b = q.box
  // (a top that sags is one board still)
  for (let i = 2; i < p.length - 2; ) { const a = Math.atan2(p[i + 1]! - p[i - 1]!, p[i]! - p[i - 2]!), z = Math.atan2(p[i + 3]! - p[i + 1]!, p[i + 2]! - p[i]!), t = Math.abs(a - z); if (Math.min(t, Math.PI * 2 - t) < 0.4) p.splice(i, 2); else i += 2 }
  const n = p.length >> 1
  if (n !== 4 || q.closed || b.w < b.h * 1.25) return null
  const low = Math.min(p[1]!, p[7]!), high = Math.max(p[3]!, p[5]!)
  if (low < high + b.h * 0.45 || Math.abs(p[0]! - p[6]!) < b.w * 0.6) return null
  return [p.slice(2, 6), p.slice(0, 4), p.slice(4, 8)]
}

/**
 * A scribble runs through itself and through its neighbours: that is another picture. (Where one of the lines closes, two
 * may run across: the pages of a book, the neck of a banjo.)
 */
export function tangled(list: readonly CleanStroke[]): boolean {
  const b = bounds(list.flatMap((q) => Array.from(q.pts))), S = Math.max(b.w, b.h), long = list.filter((q) => span(q) > S * 0.35).slice(0, 14), ways = long.map((q) => simplify(q.pts, S * 0.012))
  // (many small loops in one line are a running hand)
  if (long.some((q) => length(q.pts) > S * 7 || loops(q.pts, q.closed, S * S * 0.0008, 6).length > 4)) return true
  const knots = long.map((q) => loops(q.pts, q.closed, S * S * 0.012, 6).length), crossed = ways.reduce((n, p, i) => n + ways.slice(i + 1).filter((r) => across(p, r)).length, 0)
  return knots.some((n) => n > 3) || crossed > (knots.some((n) => n > 0) ? 2 : 0)
}

const numbers = new WeakMap<ArrayLike<number>, number>(), kept = new Map<string, { of: readonly CleanStroke[]; all: Lump | null }>()
let last = 0
/**
 * One thing made of these strokes, or null when they are only lines. The answer hangs on nothing but the strokes, so it is
 * kept while the next line grows; the strokes named in it are always those of the scene that asks.
 */
export function lump(given: readonly CleanStroke[]): Lump | null {
  let id = ''
  for (const q of given) { let n = numbers.get(q.pts); if (!n) numbers.set(q.pts, (n = ++last)); id += `${n}${q.closed ? 'c' : 'o'}${q.thin ? 't' : 'f'}${q.neutral ? '' : q.color.join()};` }
  const had = kept.get(id)
  if (had) {
    if (!had.all || had.of.every((q, i) => q === given[i])) return had.all
    const now = (q: CleanStroke) => given[had.of.indexOf(q)] ?? q, { all } = had
    return { ...all, parts: all.parts.map((z) => ({ ...z, q: now(z.q) })), limbs: all.limbs.map((z) => ({ ...z, q: now(z.q) })), marks: all.marks.map(now), rim: all.rim.map(now) }
  }
  const all = found(given)
  if (kept.size > 60) kept.delete(kept.keys().next().value!)
  kept.set(id, { of: given.slice(), all })
  return all
}
function found(given: readonly CleanStroke[]): Lump | null {
  const one = made(given, REACH)
  // (some hands leave wider gaps: what falls apart or stays thin is looked at once more with a larger ball)
  if (one && one.S > 120 && one.body.length && (one.body.length > 1 || one.full < 0.34)) { const two = made(given, REACH * 2.1); if (two?.body.length && two.body.length <= one.body.length && two.full > one.full * 1.25) return two }
  return one
}
function made(given: readonly CleanStroke[], reach_: number): Lump | null {
  const list = given.filter((q) => q.thin && q.tool !== 'eraser' && q.pts.length >= 4)
  if (!list.length || list.length > MOST) return null
  const all: Poly = list.flatMap((q) => Array.from(q.pts)), b = bounds(all), S = Math.max(b.w, b.h)
  if (S < 60) return null
  const c = S / FINE, pad = reach_ + 4, W = Math.ceil(b.w / c + pad * 2), H = Math.ceil(b.h / c + pad * 2), X = b.x0 - pad * c, Y = b.y0 - pad * c
  const block = new Uint8Array(W * H), at = (x: number, y: number) => clamp(Math.floor((y - Y) / c), 0, H - 1) * W + clamp(Math.floor((x - X) / c), 0, W - 1)
  const wall = (p: ArrayLike<number>) => { const r = resample(p, c * 0.6); for (let i = 0; i < r.length; i += 2) block[at(r[i]!, r[i + 1]!)] = 1 }
  // (row by row: a cell is inside when an odd number of edges lies to the right of its middle)
  const fill = (p: Poly) => {
    const q = bounds(p), x0 = Math.max(0, Math.floor((q.x0 - X) / c)), x1 = Math.min(W - 1, Math.floor((q.x1 - X) / c))
    for (let y = Math.max(0, Math.floor((q.y0 - Y) / c)); y <= Math.min(H - 1, Math.floor((q.y1 - Y) / c)); y++) {
      const v = Y + (y + 0.5) * c, cuts: number[] = []
      for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) { const a = p[i + 1]!, z = p[j + 1]!; if (a > v !== z > v) cuts.push(((p[j]! - p[i]!) * (v - a)) / (z - a) + p[i]!) }
      if (cuts.length) for (let x = x0; x <= x1; x++) { const u = X + (x + 0.5) * c; let odd = false; for (const e of cuts) if (u < e) odd = !odd; if (odd) block[y * W + x] = 1 }
    }
  }
  const name = (q: CleanStroke, n = 0) => key(q.raw[0] ?? 0, q.raw[1] ?? 0, n)
  if (tangled(list)) return null
  // (a bow that opens away from everything else holds nothing: horns, a handle, a tail; one that opens downward is a head)
  const horned = (q: CleanStroke) => { if (list.length < 2 || span(q) > S * 0.62 || chord(q.pts) < span(q) * 0.55) return false; const p = q.pts, n = p.length; if ((p[1]! + p[n - 1]!) / 2 > q.box.y + q.box.h * 0.6) return false; const rest = hull(list.flatMap((z) => (z === q ? [] : Array.from(z.pts)))); return rest.length < 6 || !inside(rest, (p[0]! + p[n - 2]!) / 2, (p[1]! + p[n - 1]!) / 2) }
  const rods: { line: Poly; q: CleanStroke }[] = [], rings: { p: Poly; q: CleanStroke }[] = [], bent: CleanStroke[] = [], small: CleanStroke[] = []
  for (const q of list) {
    if (span(q) < S * 0.09) { small.push(q); continue }
    const L = length(q.pts), legs = frame(q, S)
    if (legs) { for (const line of legs) rods.push({ line, q }); continue }
    if (!q.closed && chord(q.pts) > L * 0.93) { rods.push({ line: simplify(q.pts, c * 1.2), q }); continue }
    // a line that bows out goes round something, up to the straight way back to its beginning
    const ring = shut(q) ? outline(q.pts) : horned(q) ? null : Math.abs(area(q.pts)) > q.box.w * q.box.h * 0.3 ? outline(q.pts) : null
    if (ring && size(ring) > S * S * 0.008 && size(ring) > q.box.w * q.box.h * 0.26) { rings.push({ p: simplify(ring, c * 0.8, true), q }); fill(ring) }
    bent.push(q); wall(q.pts)
  }
  // a straight line whose two ends meet others is an edge like them
  const ends = [...bent.map((q) => q.pts), ...rods.map((r) => r.line)], meets = (x: number, y: number, own: ArrayLike<number>) => ends.some((p) => { if (p === own) return false; const r = resample(p, c * 3); for (let i = 0; i < r.length; i += 2) if (Math.hypot(r[i]! - x, r[i + 1]! - y) < c * REACH * 1.6) return true; return false })
  for (const { line } of rods) if (meets(line[0]!, line[1]!, line) && meets(line[line.length - 2]!, line[line.length - 1]!, line)) wall(line)

  // the ball: where its middle can go, and what it reaches from there
  const d = far(block, W, H), core = new Uint8Array(W * H), way = [0]
  core[0] = 1
  while (way.length) { const i = way.pop()!, x = i % W, y = (i - x) / W; for (const [u, v] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]] as const) if (u >= 0 && v >= 0 && u < W && v < H) { const j = v * W + u; if (!core[j] && d[j]! > reach_) { core[j] = 1; way.push(j) } } }
  const reach = far(core, W, H), out = new Uint8Array(W * H)
  for (let i = 0; i < out.length; i++) out[i] = !block[i] && reach[i]! <= reach_ + 0.6 ? 1 : 0
  // lines that hold nothing fall away again
  const deep = far(out, W, H), kernel = new Uint8Array(W * H)
  for (let i = 0; i < out.length; i++) kernel[i] = deep[i]! > 1.9 ? 1 : 0
  const near = far(kernel, W, H), full = new Uint8Array(W * H)
  for (let i = 0; i < out.length; i++) full[i] = !out[i] && near[i]! <= 2.2 ? 1 : 0
  const pts = Float32Array.from(all), snapped = (p: Poly): Poly => {
    const q = p.slice()
    for (let i = 0; i < q.length; i += 2) { let m = (c * 2.8) ** 2, x = q[i]!, y = q[i + 1]!; const x0 = x, y0 = y; for (let j = 0; j < pts.length; j += 2) { const e = (pts[j]! - x0) ** 2 + (pts[j + 1]! - y0) ** 2; if (e < m) { m = e; x = pts[j]!; y = pts[j + 1]! } } q[i] = x; q[i + 1] = y }
    return outline(q) ?? p
  }
  const body = walked(full, W, H).map((p) => simplify(p.map((v, i) => (i & 1 ? Y : X) + v * c), c * 1.25, true)).filter((p) => p.length >= 6 && size(p) > S * S * 0.012).sort((p, q) => size(q) - size(p)).slice(0, 4).map(snapped)
  const A = body.reduce((n, p) => n + size(p), 0)

  // what is on it, what is its edge, what sticks out
  const share = (p: ArrayLike<number>, least: number) => { const r = resample(p, c * 1.5); let n = 0; for (let i = 0; i < r.length; i += 2) { const j = at(r[i]!, r[i + 1]!); if (full[j] && deep[j]! > least) n++ } return n / Math.max(1, r.length >> 1) }
  const marks: CleanStroke[] = [], rim: CleanStroke[] = [], limbs: Limb[] = [], crowd = clamp(9 / Math.max(1, rods.length), 0.45, 1)
  const limb = (line: Poly, q: CleanStroke, n: number, much = 1) => {
    // it starts a little way inside the body, so that nothing gapes
    const r = resample(line, c * 1.5), hid: boolean[] = []; for (let i = 0; i < r.length; i += 2) hid.push(!!full[at(r[i]!, r[i + 1]!)])
    let a = 0, z = hid.length - 1
    while (a < z && hid[a]) a++
    while (z > a && hid[z]) z--
    const p = r.slice(Math.max(0, a - 3) * 2, (Math.min(hid.length - 1, z + 3) + 1) * 2)
    if (p.length >= 4 && length(p) > c * 5) limbs.push({ line: simplify(p, c * 0.9), w: clamp(S * 0.034 + length(p) * 0.05, 7, 34) * crowd * much, k: name(q, n), q })
  }
  for (const q of small) (share(q.pts, 1.5) > 0.5 ? marks : rim).push(q)
  for (const q of bent) { if (share(q.pts, 2.4) > 0.6) marks.push(q); else if (rings.some((r) => r.q === q) || share(q.pts, 0) > 0.5) rim.push(q); else limb(simplify(q.pts, c), q, 0, 0.62) }
  const heads: Lump['parts'] = []
  // (one line may be more than an edge: what of it runs on outside is a stem or a tail, what of it winds through the inside is drawn there: fingers, the turns of a shell)
  if (body.length) {
    const gap = far(full, W, H)
    for (const q of rim.filter((r) => bent.includes(r))) {
      const r = resample(q.pts, c * 1.2), n = r.length >> 1, kind = (i: number) => { const j = at(r[i * 2]!, r[i * 2 + 1]!); return full[j] ? (deep[j]! > 3 ? 1 : 0) : gap[j]! > 2.6 ? 2 : 0 }
      for (let i = 0, m = 0; i < n; i = m) {
        const what = kind(i); m = i + 1
        while (m < n && kind(m) === what) m++
        const p = r.slice(Math.max(0, i - 2) * 2, Math.min(n, m + 2) * 2)
        if (!what || length(p) < S * (what === 1 ? 0.09 : 0.13)) continue
        // (where it swells out there it goes round something again: a head on its neck)
        const o = what === 2 ? outline(p) : null, z = bounds(p)
        if (o && size(o) > z.w * z.h * 0.42 && Math.min(z.w, z.h) > S * 0.1) heads.push({ p: simplify(o, c * 0.9, true), k: name(q, 60 + heads.length), q, open: false })
        else if (what === 2) limb(p, q, 20 + limbs.length, 0.8); else marks.push({ ...q, pts: Float32Array.from(p), closed: false, box: boxed(p) })
      }
    }
  }
  for (const [n, { line, q }] of rods.entries()) { if (share(line, 2.4) > 0.6) { if (!marks.includes(q)) marks.push(q) } else if (share(line, 0) > 0.8) { if (!rim.includes(q)) rim.push(q) } else limb(line, q, n + 1) }

  const full_ = A / Math.max(1, size(hull(all)))
  if (body.length ? full_ < 0.2 : limbs.length < 2 || rods.length < list.length || !rods.some(({ line }) => meets(line[0]!, line[1]!, line) || meets(line[line.length - 2]!, line[line.length - 1]!, line))) return null
  const parts = body.length ? rings.filter(({ p, q }) => !marks.includes(q) && size(p) < A * 0.6 && size(p) > A * 0.03).sort((p, q) => size(q.p) - size(p.p)).slice(0, 7).map(({ p, q }) => ({ p, k: name(q, 40), q, open: !q.closed && chord(q.pts) > span(q) * 0.6 })).concat(heads) : []
  let flat = -1
  if (!body.length) {
    const wide = (z: Limb) => Math.abs(z.line[0]! - z.line[z.line.length - 2]!)
    for (const [i, z] of limbs.entries()) if (wide(z) > (flat < 0 ? S * 0.3 : wide(limbs[flat]!))) flat = i
    // (it reaches over whatever stands under it)
    const top = limbs[flat]
    if (top) { const t = top.line, n = t.length, left = t[0]! < t[n - 2]! ? 0 : n - 2, right = n - 2 - left; for (const z of limbs) if (z !== top) for (const i of [0, z.line.length - 2]) { const x = z.line[i]!, y = z.line[i + 1]!; if (Math.abs(y - (x < t[left]! + S * 0.2 ? t[left + 1]! : t[right + 1]!)) > S * 0.12) continue; const e = z.w * 0.6; if (x - e < t[left]! && x > t[left]! - S * 0.15) t[left] = x - e; if (x + e > t[right]! && x < t[right]! + S * 0.15) t[right] = x + e } }
  }
  return { body, parts, limbs, flat, marks, rim, full: full_, box: b, S, tint: list.find((q) => !q.neutral)?.color ?? null }
}

export const boxed = (p: Poly) => { const { x0: x, y0: y, w, h } = bounds(p); return { x, y, w, h } }
/** Do two of them touch, as nearly as a hand hits it, or does one lie in the other? */
export function close(a: { b: Bounds; r: Poly }, z: { b: Bounds; r: Poly }, k = 1): boolean {
  const L = Math.max(a.b.w, a.b.h), M = Math.max(z.b.w, z.b.h), near = (14 + 0.13 * Math.min(Math.max(L, M), 380)) * k
  if (a.b.x0 > z.b.x1 + near || z.b.x0 > a.b.x1 + near || a.b.y0 > z.b.y1 + near || z.b.y0 > a.b.y1 + near) return false
  const [s, g] = L < M ? [a.b, z.b] : [z.b, a.b]
  if (s.cx > g.x0 && s.cx < g.x1 && s.cy > g.y0 && s.cy < g.y1 && Math.max(s.w, s.h) < Math.max(g.w, g.h) * 0.6) return true
  for (let i = 0; i < a.r.length; i += 2) for (let j = 0; j < z.r.length; j += 2) if (Math.abs(a.r[i]! - z.r[j]!) < near && Math.hypot(a.r[i]! - z.r[j]!, a.r[i + 1]! - z.r[j + 1]!) < near) return true
  return false
}

