/**
 * Six animals: rabbit, horse, bear (a teddy as well), elephant, duck, snail.
 *
 * What was drawn is laid out on a small grid first: its silhouette, whatever strokes it was made of. From that and from the
 * strokes a few measures are taken, the visitor's own: where the head is and how large, ears, neck, trunk, shell and tail,
 * how long and how tall, which way it looks. Then an animal with sound bones is built to those measures.
 *
 * Nothing has to be named. What the recogniser does say goes first (roles of strokes; there are no parts):
 *   all        outline, head, body, ear, eye, pupil, nose, mouth, teeth, whisker, leg, paw, foot, arm, tail
 *   horse      also mane, neck, hoof, nostril
 *   worn       hat, bow, collar, scarf, glasses, hair, carrot, ball, saddle, water: stay as drawn, in their own crayon; rider: becomes a person
 * Without a name a stroke in another crayon than the animal, a closed thing on its crown and whatever lies beside it is an extra, too.
 */
import { mix, shade } from '../color.ts'
import type { Easel } from '../compose.ts'
import { box, curve, ellipse, path } from '../shapes.ts'
import { Material, type Box, type CleanStroke, type Fill, type Flow, type Path, type RGB, type Scene, type SceneObject } from '../types.ts'
import { Ink, area, at, begun, blob, clamp, crayon, figure, frame, holds, into, lerp, longest, mid, piece, place, ramp, readEyes, readLips, ribbon, rim, ring, shadeSide, soundHead, strokesOf, sweep, swell, thin, tones, tube, turnRight, weigh, whim, type Frame, type Lips, type Sight, type Tones } from './beings.ts'
import { clear as free, hullArea, stand } from './animals.ts'

/* ------------------------------------------------------------------ the grid */

/**
 * What was drawn as a silhouette of small cells, c board units wide; x, y: the corner of the first cell. deep: how far a cell is from the edge, in cells.
 * There is one sheet of cells for all: a grid holds until the next one is laid out.
 */
export interface Grid { x: number; y: number; c: number; w: number; h: number; on: Uint8Array; deep: Float32Array }

const FINE = 54, MOST = (FINE + 8) ** 2
const INK = new Uint8Array(MOST), FAT = new Uint8Array(MOST), OUT = new Uint8Array(MOST), ON = new Uint8Array(MOST), DEEP = new Float32Array(MOST), TODO = new Int32Array(MOST * 4)
let LAST: { strokes: CleanStroke[]; marks: number[]; b: Box; g: Grid } | null = null
export function gridOf(strokes: readonly CleanStroke[], b: Box): Grid {
  // the reader of the whole animal and the one of its side ask for the same grid
  const L = LAST; if (L && L.b.x === b.x && L.b.y === b.y && L.b.w === b.w && L.b.h === b.h && L.strokes.length === strokes.length && strokes.every((s, k) => s === L.strokes[k] && s.pts.length === L.marks[k])) return L.g
  LAST = null; const g = lay(strokes, b); LAST = { strokes: strokes.slice(), marks: strokes.map((s) => s.pts.length), b: { ...b }, g }; return g
}
function lay(strokes: readonly CleanStroke[], b: Box): Grid {
  const c = Math.max(b.w, b.h, 8) / FINE, w = Math.ceil(b.w / c) + 7, h = Math.ceil(b.h / c) + 7, x = b.x - 3 * c, y = b.y - 3 * c, n = w * h, ink = INK, fat = FAT, out = OUT, on = ON, deep = DEEP
  for (const q of [ink, fat, out, on, deep]) q.fill(0, 0, n)
  const put = (x0: number, y0: number, x1: number, y1: number) => { const m = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) / (c * 0.85))); for (let j = 0; j <= m; j++) { const u = ((x0 + ((x1 - x0) * j) / m - x) / c) | 0, v = ((y0 + ((y1 - y0) * j) / m - y) / c) | 0; if (u > 1 && v > 1 && u < w - 2 && v < h - 2) ink[v * w + u] = 1 } }
  const some = longest(strokes as CleanStroke[], 60), slim = some.map((s) => thin(s.pts, 24)), S = b.w + b.h, loose: number[][] = []
  some.forEach((s, i) => {
    const p = s.pts, m = p.length; let ax = p[0]!, ay = p[1]!
    // points closer than half a cell say nothing new
    for (let k = 2; k < m; k += 2) { const bx = p[k]!, by = p[k + 1]!; if (k < m - 2 && Math.abs(bx - ax) + Math.abs(by - ay) < c * 0.5) continue; put(ax, ay, bx, by); ax = bx; ay = by }
    if (m < 4) return
    const gap = Math.hypot(p[0]! - p[m - 2]!, p[1]! - p[m - 1]!)
    if (s.closed || (gap < (s.box.w + s.box.h) * 0.22 && s.box.w + s.box.h > S * 0.1)) { put(p[m - 2]!, p[m - 1]!, p[0]!, p[1]!); return }
    if (s.box.w + s.box.h < S * 0.14) return
    // a line that stops just short of another was meant to reach it
    for (const e of [0, m - 2]) {
      const ex = p[e]!, ey = p[e + 1]!, far = S * 0.075; let near = far, qx = 0, qy = 0
      for (let j = 0; j < slim.length; j++) if (j !== i) { const z = some[j]!.box; if (ex < z.x - far || ex > z.x + z.w + far || ey < z.y - far || ey > z.y + z.h + far) continue; const q = slim[j]!; for (let k = 0; k < q.length; k += 2) { const d = Math.hypot(q[k]! - ex, q[k + 1]! - ey); if (d < near) { near = d; qx = q[k]!; qy = q[k + 1]! } } }
      if (near < far) { if (near > c) put(ex, ey, qx, qy) } else if (s.box.w + s.box.h > S * 0.3 && s.box.h > s.box.w * 0.25) loose.push([ex, ey])
    }
  })
  // two loose ends may be farther apart and still belong together
  const taken = new Set<number>()
  for (let i = 0; i < loose.length; i++) { if (taken.has(i)) continue; let near = S * 0.17, mate = -1; for (let j = i + 1; j < loose.length; j++) if (!taken.has(j)) { const d = Math.hypot(loose[i]![0]! - loose[j]![0]!, loose[i]![1]! - loose[j]![1]!); if (d < near) { near = d; mate = j } } if (mate > 0) { taken.add(mate); put(loose[i]![0]!, loose[i]![1]!, loose[mate]![0]!, loose[mate]![1]!) } }
  // what cannot be reached from outside is inside; gaps of two cells count as closed
  for (let k = w + 1; k < n - w - 1; k++) if (ink[k]) fat[k] = fat[k + 1] = fat[k - 1] = fat[k + w] = fat[k - w] = 1
  let top = 0; TODO[top++] = 0; out[0] = 1
  while (top) { const k = TODO[--top]!, u = k % w; if (u > 0 && !out[k - 1] && !fat[k - 1]) { out[k - 1] = 1; TODO[top++] = k - 1 } if (u < w - 1 && !out[k + 1] && !fat[k + 1]) { out[k + 1] = 1; TODO[top++] = k + 1 } if (k >= w && !out[k - w] && !fat[k - w]) { out[k - w] = 1; TODO[top++] = k - w } if (k + w < n && !out[k + w] && !fat[k + w]) { out[k + w] = 1; TODO[top++] = k + w } }
  for (let k = w; k < n - w; k++) if (ink[k] || (!out[k] && !(fat[k] && (out[k - 1] || out[k + 1] || out[k - w] || out[k + w])))) on[k] = 1
  for (let k = w + 1; k < n - w - 1; k++) if (on[k]) deep[k] = Math.min(deep[k - 1]! + 1, deep[k - w]! + 1, deep[k - w - 1]! + 1.41, deep[k - w + 1]! + 1.41)
  for (let k = n - w - 2; k > w; k--) if (on[k]) deep[k] = Math.min(deep[k]!, deep[k + 1]! + 1, deep[k + w]! + 1, deep[k + w + 1]! + 1.41, deep[k + w - 1]! + 1.41)
  return { x, y, c, w, h, on, deep }
}
/** The filled stretches of a row, or with `down` of a column, as cells from, to. */
export function runs(g: Grid, k: number, down = false): [number, number][] {
  const out: [number, number][] = [], n = down ? g.h : g.w, step = down ? g.w : 1, from = down ? k : k * g.w; let a = -1
  for (let i = 0; i <= n; i++) { const v = i < n && g.on[from + i * step]; if (v && a < 0) a = i; if (!v && a >= 0) { out.push([a, i - 1]); a = -1 } }
  return out
}
export const cx = (g: Grid, u: number) => g.x + (u + 0.5) * g.c
export const cy = (g: Grid, v: number) => g.y + (v + 0.5) * g.c

/* ------------------------------------------------------------------ the rabbit, read */

/** An ear from where it grows to its tip; w: half its width. */
export interface Lobe { x0: number; y0: number; x1: number; y1: number; mx: number; my: number; w: number }
export interface Hare { view: 'head' | 'sits' | 'side'; F: number; f: Frame; shell: Path | null; ears: Lobe[]; body: Box | null; G: number; tail: [number, number, number] | null; mine: Set<CleanStroke>; inside: CleanStroke[] }

export interface Ringed { s: CleanStroke; p: Path; b: Box; A: number }
export const ringsOf = (strokes: CleanStroke[], b: Box, least = 0.02): Ringed[] => strokes.flatMap((s) => { const p = ring(s); if (!p) return []; const q = { s, p, b: box(p), A: area(p) }; return q.A > b.w * b.h * least ? [q] : [] }).sort((p, q) => q.A - p.A).slice(0, 16)
export const heart = (b: Box) => [b.x + b.w / 2, b.y + b.h / 2] as const
export const inBox = (b: Box, x: number, y: number, k = 0) => x > b.x - k && x < b.x + b.w + k && y > b.y - k && y < b.y + b.h + k

/** Something that stands up from a silhouette: its peak, the place it grows from, half its width, in cells. */
export interface Tower { u: number; v: number; ru: number; rv: number; w: number }
/** Followed from each peak down to where it widens; two that meet go on together until the pair widens. eyes: the row of the eyes, if there are any. */
export function towers(g: Grid, least: number, eyes = 0): Tower[] {
  interface T { met: number; tips: { u: number; v: number; w: number }[]; ws: number[]; mids: number[]; a: number; z: number; dead: boolean }
  const live: T[] = [], out: Tower[] = []
  let from = 0
  const middle = (q: number[]) => (q.length ? q.slice().sort((p, z) => p - z)[q.length >> 1]! : 1)
  const end = (t: T, row: number) => {
    t.dead = true; const n = t.mids.length, ru = t.mids[n - 1]!, all = t.tips.length || 1
    if (!t.tips.length) { if (n >= least) out.push({ u: t.mids[0]!, v: row - n, ru, rv: row, w: middle(t.ws) / 2 }); return }
    const spread = (t.z - t.a) / 2 / all; // under a long notch they were ears, and what follows is a head as wide as both
    if (t.met) { const notch = t.met - Math.min(...t.tips.map((q) => q.v)); const crown = Math.round(eyes > t.met ? lerp(t.met, eyes, 0.5) : t.met + 3 + notch * 0.35); if (notch > 4 && row > crown) row = crown }
    t.tips.sort((p, q) => p.u - q.u).forEach((q, k) => { if (row - q.v >= least) out.push({ u: q.u, v: q.v, ru: ru + (k - (all - 1) / 2) * spread, rv: row, w: q.w }) })
  }
  for (let j = 0; j < g.h; j++) for (const [a, z] of runs(g, j)) {
    const over = live.filter((t) => !t.dead && t.a <= z + 1 && t.z >= a - 1), W = z - a + 1, m = (a + z) / 2, under = live.find((t) => t.dead && t.ws[0] === 999 && t.a <= z + 1 && t.z >= a - 1)
    if (under) { under.a = a; under.z = z; for (const t of over) end(t, j); continue }
    if (!over.length) { live.push({ met: 0, tips: [], ws: [W], mids: [m], a, z, dead: false }); continue }
    if (over.length > 1) {
      const sum = over.reduce((n, t) => n + (t.ws.length < 6 ? Math.max(...t.ws) : middle(t.ws)), 0), tips = over.flatMap((t) => (t.tips.length ? t.tips : t.ws.length > 1 ? [{ u: t.mids[0]!, v: j - t.ws.length, w: middle(t.ws) / 2 }] : []))
      const typical = (t: T) => middle(t.mids.slice(-9)), gap = Math.abs(typical(over[0]!) - typical(over[1]!)) - sum / 2
      if (tips.length === 2 && W < sum * 1.5 && gap < 4.5 + 0.1 * sum && tips.length === over.length) { for (const t of over) t.dead = true; live.push({ met: j, tips, ws: [W], mids: [m], a, z, dead: false }); from = j; continue }
      // a bump beside a tower is a part of it
      if (tips.length === 1 || (over.length === 2 && Math.min(...over.map((t) => t.ws.length)) < 3)) { const [t, q] = over[0]!.ws.length > over[1]!.ws.length ? [over[0]!, over[1]!] : [over[1]!, over[0]!]; if (over.length === 2 && W < middle(t.ws) * 2.1 + 3) { q.dead = true; t.ws.push(W); t.mids.push(m); t.a = a; t.z = z; continue } }
      for (const t of over) end(t, j); live.push({ met: 0, tips: [], ws: [999], mids: [m], a, z, dead: true }); continue
    }
    const t = over[0]!; if (t.ws.length > 4 && W > 5 && W > t.ws[t.ws.length - 1]! && W > middle(t.ws) * (t.tips.length ? 1.6 : 2.1)) { end(t, j); live.push({ met: 0, tips: [], ws: [999], mids: [m], a, z, dead: true }); continue }
    t.ws.push(W); t.mids.push(m); t.a = a; t.z = z
  }
  // two that met and never widened: they end where they met
  for (const t of live) if (!t.dead && t.tips.length) { t.mids.length = 1; end(t, from) }
  return out
}

export function readHare(o: SceneObject, strokes: CleanStroke[]): Hare {
  const b = o.box, g = gridOf(strokes, b), S = Math.max(b.w, b.h), rings = ringsOf(strokes, b)
  const solid = (q: Ringed) => q.A > hullArea(q.p) * 0.82, slim = (q: { b: Box }) => q.b.h > q.b.w * 1.75 || q.b.w > q.b.h * 2.6
  // eyes and a mouth: small marks on the silhouette
  const marks = strokes.filter((s) => s.box.w < S * 0.13 && s.box.h < S * 0.13 && !['tail', 'leg', 'body', 'ear'].includes(s.role)).slice(0, 8).map((s) => { const [x, y] = mid(s); return [(x - g.x) / g.c, (y - g.y) / g.c] as const }).filter(([u, v]) => g.deep[Math.floor(v) * g.w + Math.floor(u)]! > 1.8)
  const tall = towers(g, 5, marks.length ? Math.min(...marks.map((q) => q[1])) : 0)
  // the two that look most like ears
  const worth = (t: Tower) => (t.rv - t.v) * Math.min(1, 0.4 + t.w * 0.4) - (t.v - 3) * 0.9, best2 = tall.filter((t) => t.w < 13 && t.rv - t.v > t.w * 2).sort((p, q) => worth(q) - worth(p)), T0 = best2[0]
  const second = T0 && best2.find((q, n) => n > 0 && Math.abs(q.ru - T0.ru) < 9 + (T0.rv - T0.v) * 1.1 && Math.abs(q.v - T0.v) < 18), two = T0 ? (second ? [T0, second] : [T0]) : []
  /* the head: said, or a ring with ears on it and marks in it, or what the ears stand on */
  let head: Path | null = null, own: CleanStroke | null = null, bodyRing: Ringed | null = null
  const small = (s: CleanStroke) => s.box.w < S * 0.2 && s.box.h < S * 0.2
  const named = rings.find((q) => q.s.role === 'head' || (q.s.role === 'outline' && solid(q) && !slim(q)))
  if (named) { head = named.p; own = named.s } else {
    // every ear there may be: where it grows, and which way down from its tip
    const roots: number[][] = [], root = (x0: number, y0: number, x1: number, y1: number) => { const L = Math.hypot(x0 - x1, y0 - y1) || 1; if (L > S * 0.12) roots.push([x0, y0, (x0 - x1) / L, (y0 - y1) / L]) }
    for (const t of tall) if (t.w < 12 && t.rv - t.v > t.w * 2.6 && t.v < g.h * 0.35) root(cx(g, t.ru), cy(g, t.rv), cx(g, t.u), cy(g, t.v))
    for (const s of strokes) if (s.box.h > S * 0.16 && s.box.h > s.box.w * (rings.some((q) => q.s === s) ? 1.5 : 1.1) && s.box.y + s.box.h < b.y + b.h * 0.75 && s.box.y < b.y + b.h * 0.25 && !['whisker', 'body', 'tail', 'leg'].includes(s.role)) {
      let n = 0, x0 = 0, tx = 0, ty = 1e9; const p = s.pts; for (let k = 0; k < p.length; k += 2) { if (p[k + 1]! > s.box.y + s.box.h * 0.86) { x0 += p[k]!; n++ } if (p[k + 1]! < ty) { ty = p[k + 1]!; tx = p[k]! } }
      if (n) root(x0 / n, s.box.y + s.box.h, tx, ty)
    }
    let best = 0.9
    for (const q of rings) {
      if (!solid(q) || slim(q) || ['body', 'tail', 'ear', 'leg'].includes(q.s.role) || Math.max(q.b.w, q.b.h) < S * 0.14) continue
      const [x, y] = heart(q.b)
      // ears and head in one ring are taken apart below
      if (tall.some((t) => Math.abs(cy(g, t.v) - q.b.y) < q.b.h * 0.1 && (t.rv - t.v) * g.c > q.b.h * 0.2 && cx(g, t.u) > q.b.x && cx(g, t.u) < q.b.x + q.b.w && t.w * g.c < q.b.w * 0.4)) continue
      const held = Math.min(3, strokes.filter((s) => s !== q.s && small(s) && holds(q.p, ...mid(s))).length)
      const bears = ([x0, y0, dx, dy]: number[]) => { const k = Math.min(q.b.w, q.b.h) * 0.15; return clamp(1.9 - Math.hypot(((x0! + dx! * k - x) * 2) / q.b.w, ((y0! + dy! * k - y) * 2) / q.b.h), 0, 1) }
      const borne = roots.reduce((n, z) => n + bears(z), 0), byTwo = two.reduce((n, t) => { const L = Math.hypot(t.ru - t.u, t.rv - t.v) || 1; return n + bears([cx(g, t.ru), cy(g, t.rv), (t.ru - t.u) / L, (t.rv - t.v) / L]) }, 0)
      // the smaller of two that touch
      const partner = borne > 0.3 && rings.some((z) => z !== q && strokes.filter((s) => s !== z.s && small(s) && holds(z.p, ...mid(s))).length <= held && z.A > q.A * 1.3 && solid(z) && !slim(z) && !holds(z.p, x, y) && Math.abs(heart(z.b)[0] - x) < (z.b.w + q.b.w) * 0.65 && Math.abs(heart(z.b)[1] - y) < (z.b.h + q.b.h) * 0.65)
      if (two.length && worth(two[0]!) > 8 && byTwo < 0.5 && borne < 0.9 && held < 2 && !partner) continue
      if (roots.length && borne < 0.3) continue
      const v = held * 0.6 + Math.min(2, borne) * 1.1 + (1 - (y - b.y) / b.h) * 0.8 + (roots.length ? 0 : 0.5) + (partner ? 1.6 : 0)
      if (v > best) { best = v; head = q.p; own = q.s }
    }
  }
  let f: Frame
  if (head) { const q = box(head); f = frame(...heart(q), Math.max(4, q.w / 2), Math.max(4, q.h / 2)) }
  else {
    // the crown is where the ears end; under it, as far as the neck, the head
    const crown = two.length ? Math.max(...two.map((t) => t.rv)) : 3, bare = !two.length, ru = two.length ? two.reduce((n, t) => n + t.ru, 0) / two.length : g.w / 2
    let deepest = 0, hu = ru, hv = crown + 4
    // what looks out of it is in it
    const near = (i: number, j: number, d: number) => { let n = 0; for (const [u, v] of marks) if (Math.abs(u - i) < d && Math.abs(v - j) < d) n++; return Math.min(n, 3) * 1.1 }
    for (let j = Math.floor(crown); j < g.h; j++) for (let i = 0; i < g.w; i++) { const d = g.deep[j * g.w + i]!; if (d < 2) continue; const v = d - (bare ? 0.35 * (j - 3) : 1.2 * Math.max(0, Math.hypot(i - ru, j - crown) - d * 0.95)) - 0.12 * Math.min(i - 3, g.w - 4 - i) + near(i, j, d); if (v > deepest) { deepest = v; hu = i; hv = j } }
    const r = Math.max(3, g.deep[Math.min(g.h - 1, Math.round(hv)) * g.w + Math.round(hu)]!)
    // how far it reaches to the sides and down, unless a body follows
    const reach = (du: number, dv: number) => { let k = 0; while (g.deep[Math.round(hv + dv * (k + 1)) * g.w + Math.round(hu + du * (k + 1))]! > 1.5) k++; return k + 1.5 }
    const l0 = reach(-1, 0), r0 = reach(1, 0), whole = l0 + r0 < r * 3.6, low = Math.min(reach(0, 1), r * 1.45), up = Math.min(reach(0, -1), Math.max(hv - crown + 0.5, r * 0.9), r * 1.4)
    const wide = whole ? (l0 + r0) / 2 : Math.min(l0, r0, r * 1.4), mx = whole ? hu + (r0 - l0) / 2 : hu
    f = frame(cx(g, mx), cy(g, hv + (low - up) / 2), Math.max(4, wide * g.c), Math.max(4, ((low + up) / 2) * g.c))
  }
  const far = (x: number, y: number) => Math.hypot(...into(f, x, y))
  /* ears: whatever stands out of the head and up */
  const ears: Lobe[] = [], mine = new Set<CleanStroke>(); if (own) mine.add(own)
  const lobe = (p: ArrayLike<number>, whole: boolean): Lobe | null => {
    let tx = 0, ty = 0, d = 0; for (let k = 0; k < p.length; k += 2) { const q = Math.hypot((p[k]! - f.x) / f.ax, (p[k + 1]! - f.y) / f.ay); if (q > d) { d = q; tx = p[k]!; ty = p[k + 1]! } }
    const root: number[] = []; let near = 9; for (let k = 0; k < p.length; k += 2) near = Math.min(near, far(p[k]!, p[k + 1]!))
    for (let k = 0; k < p.length; k += 2) if (far(p[k]!, p[k + 1]!) < Math.max(1, near) + (d - near) * 0.22) root.push(p[k]!, p[k + 1]!)
    if (!root.length || d < 1.15) return null
    const q = box(root), [rx, ry] = heart(q), L = Math.hypot(tx - rx, ty - ry); if (L < Math.min(f.ax, f.ay) * 0.35) return null
    const nx = -(ty - ry) / L, ny = (tx - rx) / L; let lo = 0, hi = 0, ml = 0, mh = 0
    for (let k = 0; k < p.length; k += 2) { const a = (p[k]! - rx) * nx + (p[k + 1]! - ry) * ny, t = ((p[k]! - rx) * ny - (p[k + 1]! - ry) * nx) / L; lo = Math.min(lo, a); hi = Math.max(hi, a); if (t > 0.3 && t < 0.75) { ml = Math.min(ml, a); mh = Math.max(mh, a) } }
    const bend = clamp((ml + mh) / 2, -L * 0.2, L * 0.2)
    return { x0: rx, y0: ry, x1: tx, y1: ty, mx: (rx + tx) / 2 + nx * bend, my: (ry + ty) / 2 + ny * bend, w: whole ? (hi - lo) / 2 : Math.max(1, (mh - ml) / 2) }
  }
  const upward = strokes.filter((s) => {
    if (s === own || (s.closed && s.box.w > f.ax * 0.9 && s.box.h < s.box.w * 1.1 && Math.abs(mid(s)[0] - f.x) < f.ax * 0.4 && !holds(s.pts, f.x, f.y) && s.role !== 'ear') || s.role === 'whisker' || s.role === 'body' || s.role === 'tail' || s.role === 'hat' || s.role === 'leg') return false
    if (s.role === 'ear') return true
    let out = 0, near = 9, top = 1e9, n = 0, high = 0; for (let k = 0; k < s.pts.length; k += 2) { const [u, v] = into(f, s.pts[k]!, s.pts[k + 1]!), d = Math.hypot(u, v); n++; if (d > 0.93) { out++; if (v < -0.2) high++ } near = Math.min(near, d); top = Math.min(top, v) }
    if (s.box.w > f.ax * 2.6 && s.box.w > s.box.h * 1.4) return false
    return near < 1.75 && out > n * 0.45 && high > out * 0.8 && top < -1.2 && Math.max(s.box.w / f.ax, s.box.h / f.ay) > 0.4
  })
  // several strokes of one ear: outline, second side, and the lining within
  const groups: { p: number[]; b: Box; list: CleanStroke[]; tip: number[] }[] = [], tipOf = (p: ArrayLike<number>) => { let d = 0, x = 0, y = 0; for (let k = 0; k < p.length; k += 2) { const q = far(p[k]!, p[k + 1]!); if (q > d) { d = q; x = p[k]!; y = p[k + 1]! } } return [x, y] }
  for (const s of [...upward].sort((p, q) => q.box.h * q.box.w - p.box.h * p.box.w)) {
    const [x, y] = mid(s), tip = tipOf(s.pts), home = groups.find((q) => inBox(q.b, x, y, Math.min(q.b.w, q.b.h) * 0.12) && !(s.box.h > q.b.h * 0.6 && Math.hypot(q.tip[0]! - tip[0]!, q.tip[1]! - tip[1]!) > Math.min(q.b.w, q.b.h) * 0.4))
    if (home) { home.list.push(s); home.p.push(...thin(s.pts, 30)); home.b = box(home.p) } else groups.push({ p: [...thin(s.pts, 40)], b: s.box, list: [s], tip })
  }
  for (const q of groups) {
    // both ears in one line dip between the tips
    const p = q.p, d: number[] = []; for (let k = 0; k < p.length; k += 2) d.push(far(p[k]!, p[k + 1]!))
    let cut = 0, deep = 0.35, before = 0; const after = [...d]; for (let k = d.length - 2; k >= 0; k--) after[k] = Math.max(d[k]!, after[k + 1]!)
    if (q.list.length === 1) for (let k = 0; k < d.length; k++) { before = Math.max(before, d[k]!); const m = Math.min(before, after[k]!) - d[k]!; if (m > deep) { deep = m; cut = k } }
    const parts = cut > 2 && cut < d.length - 3 ? [p.slice(0, cut * 2 + 2), p.slice(cut * 2)] : [p]
    for (const z of parts) { const l = lobe(z, true); if (l) ears.push(l) }
    for (const s of q.list) mine.add(s)
  }
  // two lines side by side are the two sides of one ear, when there are more than two
  while (ears.length > 2) {
    let bi = 0, bj = 1, near = Infinity; for (let i = 0; i < ears.length; i++) for (let j = i + 1; j < ears.length; j++) { const d = Math.hypot(ears[i]!.x1 - ears[j]!.x1, ears[i]!.y1 - ears[j]!.y1) + 0.5 * Math.hypot(ears[i]!.x0 - ears[j]!.x0, ears[i]!.y0 - ears[j]!.y0); if (d < near) { near = d; bi = i; bj = j } }
    const p = ears[bi]!, q = ears.splice(bj, 1)[0]!, gap = Math.hypot(p.mx - q.mx, p.my - q.my) / 2, m = (a: number, z: number) => (a + z) / 2
    ears[bi] = { x0: m(p.x0, q.x0), y0: m(p.y0, q.y0), x1: m(p.x1, q.x1), y1: Math.min(p.y1, q.y1), mx: m(p.mx, q.mx), my: m(p.my, q.my), w: Math.max(p.w, q.w, gap) }
  }
  // where strokes make one broad ear and the silhouette shows two, or a slender one, the silhouette is right
  if (two.length > 1 && ears.length === 1) ears.length = 0
  for (let k = 0; k < ears.length; k++) { const q = ears[k]!, t = two.find((z) => Math.hypot(cx(g, z.u) - q.x1, cy(g, z.v) - q.y1) < f.ax * 0.4); if (t && q.w > t.w * g.c * 1.7 && t.w > 1) ears[k] = { x0: cx(g, t.ru), y0: cy(g, t.rv), x1: q.x1, y1: q.y1, mx: (cx(g, t.ru) + q.x1) / 2, my: (cy(g, t.rv) + q.y1) / 2, w: t.w * g.c } }
  // ears that are part of the outline of the head
  if (ears.length < 2) for (const t of [...tall].sort((p, q) => q.rv - q.v - (p.rv - p.v))) {
    if (ears.length > 1) break
    const x1 = cx(g, t.u), y1 = cy(g, t.v), x0 = cx(g, t.ru), y0 = cy(g, t.rv)
    if (y1 > f.y - f.ay * 1.05 || Math.abs(x0 - f.x) > f.ax * 1.5 || y0 > f.y + f.ay * 0.3 || y0 < f.y - f.ay * 2 || t.w * g.c > f.ax * 0.8 || ears.some((q) => Math.hypot(q.x1 - x1, q.y1 - y1) < f.ax * 0.45)) continue
    ears.push({ x0, y0, x1, y1, mx: (x0 + x1) / 2, my: (y0 + y1) / 2, w: t.w * g.c })
  }
  ears.sort((p, q) => p.x0 + p.x1 - q.x0 - q.x1)
  /* the rest is a body, if it is large enough */
  const inside: CleanStroke[] = [], rest: CleanStroke[] = []
  for (const s of strokes) { if (mine.has(s)) continue; const [x, y] = mid(s), d = far(x, y); if (s.role === 'whisker' || (d < 0.95 && Math.max(s.box.w / f.ax, s.box.h / f.ay) < 1.5) || (s.box.h < Math.max(f.ay * 0.45, s.box.w * 0.3) && y > f.y - f.ay * 0.5 && y < f.y + f.ay * 0.85 && !s.closed && Math.min(far(s.pts[0]!, s.pts[1]!), far(s.pts[s.pts.length - 2]!, s.pts[s.pts.length - 1]!)) < 1.3)) inside.push(s); else rest.push(s) }
  const thick = (j: number, a: number, z: number) => { for (let i = a; i <= z; i++) if (g.deep[j * g.w + i]! > 2.2) return true; return false }
  const low: number[] = [], legsOnly = rest.filter((s) => s.role !== 'hat')
  for (const s of legsOnly) for (let k = 0; k < s.pts.length; k += 2) { const x = s.pts[k]!, y = s.pts[k + 1]!; if (far(x, y) > 1.12 && !(y < f.y - f.ay * 0.35 && Math.abs(x - f.x) < f.ax * 2.4)) low.push(x, y) }
  if (!own || (own && far(own.box.x + own.box.w / 2, own.box.y + own.box.h) > 1.6)) for (let j = 0; j < g.h; j++) for (const [a, z] of runs(g, j)) for (const u of [a, z]) { const x = cx(g, u), y = cy(g, j); if (z - a > 3 && far(x, y) > 1.3 && y > f.y - f.ay * 0.35 && thick(j, a, z)) low.push(x, y) }
  let body: Box | null = low.length > 8 ? box(low) : null
  bodyRing = rings.find((q) => q.s !== own && !mine.has(q.s) && !holds(q.p, f.x, f.y) && q.A > f.ax * f.ay * 0.6) ?? null
  if (body && (Math.max(body.w / f.ax, body.h / f.ay) < 0.7 || (body.y + body.h < f.y + f.ay * 1.45 && Math.abs(body.x + body.w / 2 - f.x) < f.ax * 0.4))) body = null
  const G = Math.max(b.y + b.h, f.y + f.ay)
  if (!body) return { view: 'head', F: 1, f, shell: head, ears, body, G, tail: null, mine, inside }
  if (bodyRing && bodyRing.b.w * bodyRing.b.h < body.w * body.h * 0.3) bodyRing = null
  const [bx, by] = heart(bodyRing ? bodyRing.b : body), dx = f.x - bx, dy = by - f.y, side = Math.abs(dx) > Math.max(dy, 1) * 0.8 || body.w > body.h * 1.6, F = dx >= 0 ? 1 : -1
  /* a tail: said, or something small at the far end */
  let tail: Hare['tail'] = null
  const B = bodyRing?.b ?? body
  for (const s of rest) { const [x, y] = mid(s), r = Math.max(s.box.w, s.box.h) / 2; if (s === bodyRing?.s || (s.role && s.role !== 'tail')) continue; if (s.role === 'tail' || (r < Math.max(B.w, B.h) * 0.3 && (side ? (bx - x) * F > B.w * 0.36 : Math.abs(x - bx) > B.w * 0.4 && y > by) && !tail)) { tail = [x, y, r]; mine.add(s) } }
  return { view: side ? 'side' : 'sits', F, f, shell: head, ears, body: B, G, tail, mine, inside }
}

/* ------------------------------------------------------------------ paint they share */

export type Fur = { to?: RGB; grad?: Fill['grad']; radial?: boolean; flow?: Flow; bulge?: number; part?: number; detail?: number; mat?: Fill['mat'] }
export const fur = (e: Easel, paths: Path[], color: RGB, o: Fur = {}) => e.fill({ paths, color, color2: o.to, grad: o.grad, radial: o.radial, mat: o.mat ?? Material.object, bulge: o.bulge ?? 0.6, part: o.part, detail: o.detail ?? 0.6, flow: o.flow })
/** A coat in this light. pale: belly, muzzle, paws; mark: the dark of ears, mane and markings; fate: 0..1, the visitor's alone. */
export interface Hide { pen: Ink; t: Tones; S: number; i: number; own: boolean; pale: RGB; mark: RGB; ink: RGB; im: number; fate: number }
export function hideOf(e: Easel, o: SceneObject, i: number, mine: RGB | null, base: RGB, dark: RGB): Hide {
  const c = mine ?? base
  return { pen: new Ink(), t: tones(e, c, mine ? shade(mine, -0.22) : dark, !!mine), S: shadeSide(e), i, own: !!mine, pale: mix(c, e.role('eyeWhite'), mine ? 0.45 : 0.62), mark: mix(c, dark, 0.8), ink: e.look.contour(c, e.scene.night), im: e.scene.imagination, fate: lot(e, o) }
}
const WORN = new Set(['hat', 'bow', 'collar', 'scarf', 'carrot', 'ball', 'saddle', 'rider', 'hair', 'glasses', 'water'])
/**
 * Which lines are the animal, and its colour, when the visitor chose one: the crayon that drew most of it, or filled it in.
 * What was drawn in another colour, and is not named as a part, is something it has: a bow, a carrot.
 */
export function kin(e: Easel, o: SceneObject): { flesh: CleanStroke[]; own: RGB | null } {
  const list = strokesOf(e, o), sum = new Map<string, number>(), key = (s: CleanStroke) => (s.neutral ? '' : s.color.map((v) => Math.round(v * 24)).join()), fill = list.find((s) => !s.thin && !s.neutral && s.box.w * s.box.h > o.box.w * o.box.h * 0.2)
  for (const s of list) if (s.thin && !WORN.has(s.role)) sum.set(key(s), (sum.get(key(s)) ?? 0) + s.box.w + s.box.h)
  const main = [...sum].sort((p, q) => q[1] - p[1])[0]?.[0] ?? '', lead = list.find((s) => s.thin && key(s) === main && !WORN.has(s.role))
  return { flesh: list.filter((s) => s.thin && !WORN.has(s.role) && (key(s) === main || s.neutral || (s.role && s.role !== 'outline'))), own: fill ? e.look.tint(fill.color) : main && lead ? e.look.tint(lead.color) : null }
}
/** A dark, shining eye with a rim of lighter hair, as grazing animals and rabbits have. w: half its width. */
export function gem(e: Easel, h: Hide, q: { x: number; y: number; shut?: number; gx?: number; gy?: number }, w: number, tall: number, rot: number, side: number, iris: RGB, under: RGB) {
  const dark = mix(h.t.deep, e.role('pupil'), 0.6), f = frame(q.x, q.y, side * w, w * tall, rot)
  if (q.shut) { const d = q.shut > 0 ? -0.6 : 0.5, p = sweep(f, [-1.1, 0.1, -0.5, 0.1 + d * 0.8, 0, 0.1 + d, 0.5, 0.1 + d * 0.8, 1.1, 0.05]); return e.line({ pts: p, press: weigh(p, swell), width: Math.max(1.8, w * 0.26), color: dark, role: 'detail', object: h.i }) }
  if (w < 3.6) return e.fill({ paths: [ellipse(q.x, q.y, Math.max(1.7, w), Math.max(1.7, w * tall), rot, 10)], color: dark, mat: Material.object, detail: 1 })
  const form = (k: number) => blob(f, [-1.14 * k, 0.1, -0.74 * k, -0.62 * k, 0, -0.96 * k, 0.72 * k, -0.7 * k, 1.06 * k, 0.04, 0.68 * k, 0.72 * k, 0, 0.94 * k, -0.72 * k, 0.66 * k], 4)
  if (w > 7) fur(e, [form(1.42)], mix(under, side === h.S ? h.t.half : h.pale, 0.5), { to: under, grad: [q.x, q.y, w * 0.95, w * 1.5], radial: true, bulge: 0, detail: 0.85, flow: { mode: 'contour', force: 0.7 } })
  e.fill({ paths: [form(1 + clamp(2.4 / w, 0.05, 0.16))], color: dark, mat: Material.object, detail: 1, flow: { mode: 'contour' } })
  e.fill({ paths: [form(0.9)], color: mix(iris, dark, 0.62), color2: mix(iris, dark, 0.12), grad: [...at(f, 0, -0.7), ...at(f, 0, 0.9)], mat: Material.object, detail: 1, bulge: 0.8, flow: { mode: 'swirl', at: [q.x, q.y] } })
  const gx = clamp(side * (q.gx ?? 0) * 0.6, -0.28, 0.28), gy = clamp((q.gy ?? 0) * 0.5, -0.2, 0.2)
  e.fill({ paths: [ellipse(...at(f, gx, gy - 0.04), w * 0.56, w * 0.6 * tall, rot, 16)], color: e.role('pupil'), mat: Material.object, detail: 1 })
  if (w > 6) e.fill({ paths: [ellipse(...at(f, -side * h.S * 0.3 + gx, -0.4 + gy), w * 0.2, w * 0.17, 0, 10)], color: mix(e.role('eyeWhite'), iris, 0.08), mat: Material.object, detail: 1 })
}
/** The edge of a silhouette as one closed line. */
export function rind(g: Grid): Path | null {
  // the largest patch: begin on its upper edge and keep the wall at the left hand
  let best = 0, start = -1; const seen = new Uint8Array(g.w * g.h)
  for (let k = 0; k < seen.length; k++) if (g.on[k] && !seen[k]) { let n = 0; const todo = [k]; seen[k] = 1; while (todo.length) { const q = todo.pop()!; n++; for (const z of [q - 1, q + 1, q - g.w, q + g.w]) if (g.on[z] && !seen[z]) { seen[z] = 1; todo.push(z) } } if (n > best) { best = n; start = k } }
  if (start < 0 || best < 12) return null
  const D = [[1, 0], [0, 1], [-1, 0], [0, -1]] as const, on = (u: number, v: number) => g.on[v * g.w + u] === 1, pts: number[] = []
  let u = start % g.w, v = Math.floor(start / g.w), d = 0; const u0 = u, v0 = v
  // walking along the borders between cells, clockwise, with the patch on the right
  for (let n = 0; n < 4000; n++) {
    pts.push(g.x + u * g.c, g.y + v * g.c); u += D[d]![0]; v += D[d]![1]
    const ahead = d === 0 ? [on(u, v - 1), on(u, v)] : d === 1 ? [on(u, v), on(u - 1, v)] : d === 2 ? [on(u - 1, v), on(u - 1, v - 1)] : [on(u - 1, v - 1), on(u, v - 1)]
    if (ahead[0]) d = (d + 3) % 4; else if (!ahead[1]) d = (d + 1) % 4
    if (u === u0 && v === v0) break
  }
  let q = pts; for (let k = 0; k < 3; k++) { const m = q.length; q = q.map((_, i) => 0.25 * q[(i + m - 2) % m]! + 0.5 * q[i]! + 0.25 * q[(i + 2) % m]!) }
  return curve(thin(q, 64), true, 2)
}
/** No invention at all: what was drawn, in the animal's colour, well painted. */
export function asDrawn(e: Easel, o: SceneObject, i: number, h: Hide, strokes: CleanStroke[]) {
  if (!strokes.length) return e.trace(o, i, h.t.base)
  const g = gridOf(strokes, o.box), p = rind(g), part = e.part(), b = o.box, rings = ringsOf(strokes, b, 0.004)
  if (p) fur(e, [p], h.t.light, { to: h.t.half, grad: [b.x, b.y, b.x + b.w * 0.6, b.y + b.h], part, bulge: 0.6, flow: { mode: 'contour', force: 0.6 } })
  for (const q of rings) if (q.A < b.w * b.h * 0.6) { const small = Math.max(q.b.w, q.b.h) < Math.max(b.w, b.h) * 0.1, c = crayon(e, [q.s]) ?? (small ? mix(h.t.deep, e.role('pupil'), 0.4) : h.t.base); fur(e, [q.p], c, { to: mix(c, h.t.dark, 0.35), grad: [q.b.x, q.b.y, q.b.x + q.b.w, q.b.y + q.b.h], part: small ? undefined : part }) }
  e.trace(o, i, h.t.base)
}
/** Something the animal wears or has: a hat, a bow, a ball. Closed, it is painted in its own colour; otherwise it stays a line. */
function trinket(e: Easel, h: Hide, s: CleanStroke) {
  // a bow is one line that crosses itself and comes back
  const n = s.pts.length, back = n > 12 && Math.hypot(s.pts[0]! - s.pts[n - 2]!, s.pts[1]! - s.pts[n - 1]!) < (s.box.w + s.box.h) * 0.12
  const p = s.closed || back ? s.pts : ring(s); if (!p || !s.thin) return
  const b = box(p), c = crayon(e, [s]) ?? e.role(s.role === 'hat' ? 'clothAlt' : s.role === 'carrot' ? 'fruit' : s.role === 'bow' ? 'heart' : 'cloth')
  e.fill({ paths: [turnRight(curve(thin(p, 30), true, 2))], color: shade(c, 0.05), color2: shade(c, -0.12), grad: [b.x + (h.S > 0 ? 0 : b.w), b.y, b.x + (h.S > 0 ? b.w : 0), b.y + b.h], mat: Material.cloth, bulge: 0.6, detail: 0.8, object: h.i }, false)
}
/**
 * What was drawn beside the animal, or on it, and is no part of it still shows. zone: where the animal is painted. A line of its own body has
 * become the body; a closed thing of some size above its crown is a hat, a small one on its body a button.
 */
export function extras(e: Easel, o: SceneObject, h: Hide, strokes: CleanStroke[], used: Set<CleanStroke>, zone: Box, crown: Frame, known: readonly string[]) {
  if (!strokes.length) return
  const S = Math.max(o.box.w, o.box.h), all = new Set(strokes), m = Math.max(zone.w, zone.h) * 0.09, left = new Set<CleanStroke>()
  for (const k of o.strokes) {
    const s = e.scene.strokes[k]!; if (used.has(s)) continue
    if (s.role && s.role !== 'outline') { if (!known.includes(s.role)) left.add(s); continue }
    if (!all.has(s)) { if (s.thin) left.add(s); continue }
    const p = s.pts; let n = 0; for (let q = 0; q < p.length; q += 2) if (inBox(zone, p[q]!, p[q + 1]!, m)) n++
    if (n < p.length * 0.33) { left.add(s); continue }
    const size = Math.max(s.box.w, s.box.h), [x, y] = mid(s), [u, v] = into(crown, x, y)
    if (s.closed && !inBox(s.box, crown.x, crown.y) && ((size < S * 0.12 && size > S * 0.02 && v > 1.2 && y < zone.y + zone.h * 0.78 && Math.abs(x - zone.x - zone.w / 2) < zone.w * 0.36) || (v < -0.85 && v > -2.4 && Math.abs(u) < 0.5 && s.box.w > crown.ax * 0.7))) left.add(s)
  }
  let n = 0; for (const s of left) if (n < 12 && s.box.w + s.box.h > S * 0.05) { trinket(e, h, s); n++ }
  if (left.size) e.trace(o, h.i, h.t.base, (s) => left.has(s))
}

/* ------------------------------------------------------------------ features of a head */

export interface Marks { eyes: Sight[]; nose: [number, number, number] | null; lips: Lips | null; hairs: CleanStroke[]; more: CleanStroke[]; by: Map<string, CleanStroke[]> }
/** What the marks within a head are, from their place; what the recogniser said goes first. */
export function marksOf(o: SceneObject, inside: CleanStroke[], f: Frame): Marks {
  const by = new Map<string, CleanStroke[]>(), add = (k: string, s: CleanStroke) => { const l = by.get(k); if (l) l.push(s); else by.set(k, [s]) }
  const known = new Set(['eye', 'pupil', 'nose', 'mouth', 'whisker', 'teeth', 'tusk', 'brow', 'cheek'])
  for (const s of longest(inside, 60)) {
    if (known.has(s.role)) { add(s.role, s); continue }
    const [x, y] = mid(s), [u, v] = into(f, x, y), w = s.box.w / 2 / f.ax, h = s.box.h / 2 / f.ay, size = Math.max(w, h), a = Math.abs(u)
    if (!s.closed && ((w > 0.17 && w > h * 1.1 && a > 0.36 && v > -0.12) || w > 0.8 || a + w > 1.08)) add('whisker', s)
    else if (a < 0.22 && v > -0.08 && v < 0.62 && size < 0.32) add(by.has('nose') && v > 0.3 ? 'mouth' : 'nose', s)
    else if (v > 0.2 && a < 0.5 && size < 0.6) add('mouth', s)
    else if (!s.closed && w > 0.25 && w > h && v > 0.05 && a < 0.5) add('mouth', s)
    else if (v < 0.42 && v > -0.75 && a > 0.06 && a < 0.9 && size < 0.45) add('eye', s)
    else add('', s)
  }
  const uv = (s: CleanStroke) => into(f, ...mid(s)), all = by.get('eye') ?? []
  // a small closed form low in the face is a nose, wherever it sits
  if (!by.has('nose') && by.has('mouth')) { const q = [...by.get('mouth')!].sort((a, z) => uv(a)[1] - uv(z)[1])[0]!; if (q.closed && Math.max(q.box.w / f.ax, q.box.h / f.ay) < 0.62) { by.set('nose', [q]); const rest = by.get('mouth')!.filter((z) => z !== q); if (rest.length) by.set('mouth', rest); else by.delete('mouth') } }
  // of three eyes the low one in the middle is the nose
  if (all.length > 2) { const low = [...all].sort((p, q) => uv(q)[1] - Math.abs(uv(q)[0]) - uv(p)[1] + Math.abs(uv(p)[0]))[0]!, others = all.filter((q) => q !== low); if (Math.abs(uv(low)[0]) < 0.3 && others.every((q) => uv(q)[1] < uv(low)[1]) && !(by.get('nose') ?? []).some((q) => uv(q)[1] > uv(low)[1] && q.closed)) { if (by.has('nose')) by.set('mouth', [...by.get('nose')!, ...(by.get('mouth') ?? [])]); by.set('nose', [low]); by.set('eye', others) } }
  const n = by.get('nose'), m = by.get('mouth')
  if (n && m) { const top = [...m].sort((p, q) => uv(p)[1] - uv(q)[1])[0]!; if (uv(top)[1] < Math.min(...n.map((q) => uv(q)[1])) - 0.08) { by.set('nose', [top]); by.set('mouth', [...m.filter((q) => q !== top), ...n]) } }
  const P = o.parts, given = P.eyeL && P.eyeR ? [P.eyeL, P.eyeR] : null, eyes = pairOf(readEyes(by, f, given ? P : {}, given), f), z = by.get('nose'), b = z && box(z.flatMap((s) => Array.from(s.pts)))
  return { eyes, nose: b ? [b.x + b.w / 2, b.y + b.h / 2, Math.max(b.w, b.h) / 2] : null, lips: readLips(by.get('mouth'), P.mouth, f), hairs: by.get('whisker') ?? [], more: by.get('') ?? [], by }
}
/** Of several eyes the two that belong together: on a level, well apart, and the largest. */
function pairOf(eyes: Sight[], f: Frame): Sight[] {
  if (eyes.length < 3) return eyes
  let best = -9, out = eyes.slice(0, 2)
  for (let i = 0; i < eyes.length; i++) for (let j = i + 1; j < eyes.length; j++) { const p = eyes[i]!, q = eyes[j]!, v = Math.min(1, Math.abs(p.x - q.x) / f.ax) - (Math.abs(p.y - q.y) / f.ay) * 1.5 + Math.min(p.w + p.h, q.w + q.h) / f.ax; if (v > best) { best = v; out = p.x < q.x ? [p, q] : [q, p] } }
  return out
}
/** Two eyes on a level, as far apart as they were drawn; where one is missing it is put opposite. u, v: where they would be without a drawing. */
export function eyesOf(m: Marks, f: Frame, u: number, v: number, im: number): Sight[] {
  const uv = m.eyes.map((q) => { const [a, b] = into(f, q.x, q.y); return [clamp(a, -0.72, 0.72), clamp(b, -0.55, 0.3)] as [number, number] }), make = (a: number, b: number, like?: Sight): Sight => { const [x, y] = at(f, a, b); return { x, y, w: like?.w ?? 0, h: like?.h ?? 0, gx: like?.gx ?? 0, gy: like?.gy ?? 0, shut: like?.shut ?? 0, drawn: !!like } }
  if (uv.length > 1 && Math.abs(uv[1]![0] - uv[0]![0]) > 0.22) { const [p, q] = uv as [[number, number], [number, number]], half = Math.max((q[0] - p[0]) / 2, lerp(0.24, 0.36, im)), c = clamp((p[0] + q[0]) / 2, -0.4, 0.4) * lerp(1, 0.6, im), k = 0.6 * im, lv = (p[1] + q[1]) / 2; return [make(c - half, lerp(p[1], lv, k), m.eyes[0]), make(c + half, lerp(q[1], lv, k), m.eyes[1])] }
  if (uv.length && Math.abs(uv[0]![0]) > 0.12) { const [a, b] = uv[0]!; return a < 0 ? [make(Math.min(a, -lerp(0.12, 0.36, im)), b, m.eyes[0]), make(Math.max(0.36, -a), b, m.eyes[0])] : [make(Math.min(-0.36, -a), b, m.eyes[0]), make(Math.max(a, lerp(0.12, 0.36, im)), b, m.eyes[0])] }
  const b = uv.length ? uv[0]![1] : v; return [make(-u, b), make(u, b)]
}

/* ------------------------------------------------------------------ the rabbit, painted */

const RABBIT = [0, -1, 0.33, -0.965, 0.6, -0.84, 0.77, -0.6, 0.86, -0.3, 0.93, 0.02, 0.97, 0.3, 0.94, 0.54, 0.79, 0.76, 0.56, 0.91, 0.28, 0.985, 0, 1]
/** A head read from the silhouette ends where the ears part; the skull goes on up between them. */
const tall = (R: Hare, im: number): Frame => { const { f } = R, a = f.ax / 1.1, k = R.shell || a <= f.ay ? 0 : 0.85 * ramp(im, 0.1, 0.5), ay = Math.min(lerp(f.ay, a, k), f.ay * 1.2); return k ? frame(f.x, f.y + f.ay - ay, f.ax, ay, f.rot) : f }
/** One long ear: soft at the tip, narrow where it grows, open toward us. */
function longEar(e: Easel, h: Hide, l: Lobe, away: boolean, open: number, w: number) {
  const { t, S } = h, L = Math.hypot(l.x1 - l.x0, l.y1 - l.y0) || 1, W = clamp(l.w * 0.95, L * 0.13, L * 0.25), sp = curve([l.x0, l.y0, l.mx, l.my, l.x1, l.y1], false, 8), n = sp.length / 2
  const wide = (k: number) => W * (k < 0.5 ? lerp(0.52, 1, Math.sin((k / 0.5) * Math.PI * 0.5)) : Math.max(0.02, 1 - ((k - 0.5) / 0.5) ** 2.6) ** 0.62), form = ribbon(sp, wide), dir = Math.atan2(l.y1 - l.y0, l.x1 - l.x0), nx = -(l.y1 - l.y0) / L, ny = (l.x1 - l.x0) / L, s = nx * S > 0 ? 1 : -1, flow: Flow = { mode: 'angle', at: [dir], force: 0.85 }
  const [mx, my] = [sp[(n >> 1) * 2]!, sp[(n >> 1) * 2 + 1]!], light = away ? t.half : t.light, part = e.part()
  fur(e, [form], light, { to: away ? t.dark : mix(t.half, t.dark, 0.25), grad: [mx - nx * s * W, my - ny * s * W, mx + nx * s * W, my + ny * s * W], bulge: 0.55, detail: 0.7, flow, part })
  if (W > 4 && open > 0) {
    const pink = mix(mix(e.role('cheek'), h.pale, 0.42), t.dark, away ? 0.45 : 0.1), inner = path(ribbon(piece(sp, 0.14, 0.93), (k) => wide(0.14 + k * 0.79) * 0.6 * open).map((v, k) => v + (k % 2 ? ny : nx) * W * 0.1 * s))
    fur(e, [inner], mix(pink, t.dark, 0.3), { to: pink, grad: [l.x0, l.y0, lerp(l.x0, l.x1, 0.7), lerp(l.y0, l.y1, 0.7)], bulge: 0, detail: 0.85, flow, part })
    // the fold on the side turned from the light, and hair that grows across the root
    if (W > 9) { fur(e, [turnRight(ribbon(piece(sp, 0.2, 0.86).map((v, k) => v + (k % 2 ? ny : nx) * W * 0.42 * s), (k) => W * 0.15 * Math.sin(Math.PI * clamp(k, 0.02, 0.98))))], mix(pink, t.dark, 0.5), { bulge: 0, detail: 0.85, flow, part }); fur(e, [turnRight(ribbon(piece(sp, 0.02, 0.42), (k) => W * 0.36 * (1 - k) + 0.6))], mix(light, h.pale, 0.35), { bulge: 0, detail: 0.9, flow, part }) }
  }
  h.pen.over(form); h.pen.line(piece(form, 0.01, 0.99), w, h.ink, false)
}
/** The ears as drawn, planted in the head; a missing one beside the drawn one. */
function earsOf(R: Hare, f: Frame, im: number, side: number): Lobe[] {
  const list = R.ears.map((q): Lobe => {
    // a gap between ear and head is a slip of the pen
    const [u, v] = into(f, q.x0, q.y0), d = Math.hypot(u, v), k = clamp(0.78 / Math.max(d, 0.01), 0, 1), [x, y] = at(f, u * k, v * k); return { ...q, x0: x, y0: y, mx: d > 1.3 ? lerp(q.mx, (x + q.x1) / 2, 0.35) : q.mx, my: d > 1.3 ? lerp(q.my, (y + q.y1) / 2, 0.35) : q.my }
  })
  if (im < 0.15 || list.length > 1) return list
  const L = f.ay * 1.9, make = (u: number): Lobe => { const [x0, y0] = at(f, u, -0.72), [x1, y1] = at(f, u * 1.5, -0.72 - 1.9), [mx, my] = at(f, u * 1.5, -0.72 - 0.95); return { x0, y0, x1, y1, mx, my, w: L * 0.17 } }
  if (!list.length) return side ? [make(-side * 0.34), make(-side * 0.02)] : [make(-0.36), make(0.36)]
  const q = list[0]!
  if (side) { const d = f.ax * 0.3 * -side; return [{ ...q, x0: q.x0 + d, x1: q.x1 + d * 1.2, mx: q.mx + d * 1.1, y1: q.y1 + f.ay * 0.1 }, q] }
  const flipX = (x: number) => 2 * f.x - x; return [q, { ...q, x0: flipX(q.x0), x1: flipX(q.x1), mx: flipX(q.mx) }].sort((a, b) => a.x0 - b.x0)
}

/** A rabbit's face, turned to us. */
function hareFace(e: Easel, h: Hide, f: Frame, r: Float32Array, m: Marks, blaze: boolean) {
  const { t, S, im } = h, R = Math.min(f.ax, f.ay), part = e.part(), w = clamp(R * 0.034, 1.8, 6.5), eyes = eyesOf(m, f, 0.46, -0.1, im), nu = m.nose ? clamp(into(f, m.nose[0], m.nose[1])[0], -0.42, 0.42) : 0, nv = m.nose ? clamp(into(f, m.nose[0], m.nose[1])[1], 0.05, 0.62) : 0.36
  const edge = rim(f, r, 0, 354, 1, 59), [gx0, gy0] = at(f, -S * 0.5, -0.8), [gx1, gy1] = at(f, S * 0.9, 0.75), out: Flow = { mode: 'rays', at: at(f, nu, nv), force: 0.8 }, on = (p: Path[], c: RGB, o: Fur = {}) => fur(e, p, c, { part, bulge: 0.6, detail: 0.7, flow: out, ...o })
  on([path(edge)], t.light, { to: t.half, grad: [gx0, gy0, gx1, gy1], detail: 0.5 })
  h.pen.shape(edge, w, h.ink)
  if (R > 11) on([path([...rim(f, r, S * 40, S * 172, 1, 18), ...place(f, [S * 0.3, 0.86, S * 0.56, 0.56, S * 0.68, 0.2, S * 0.62, -0.3, S * 0.46, -0.68])])], mix(t.half, t.dark, 0.15), { to: t.dark, grad: [...at(f, S * 0.5, 0), ...at(f, S * 1.0, 0.25)] })
  if (blaze && R > 14) on([blob(f, [nu * 0.4, -0.96, nu * 0.6 + 0.13, -0.6, nu + 0.15, -0.12, nu + 0.5, nv + 0.02, nu + 0.62, nv + 0.3, nu + 0.34, 0.93, nu, 0.99, nu - 0.34, 0.93, nu - 0.62, nv + 0.3, nu - 0.5, nv + 0.02, nu - 0.15, -0.12, nu * 0.6 - 0.13, -0.6], 4)], h.pale, { to: mix(h.pale, t.half, 0.55), grad: [...at(f, -S * 0.3, 0), ...at(f, S * 0.6, 0.6)] })
  // round cheeks, and the split lip
  if (R > 9) {
    on([ellipse(...at(f, nu * 0.8, Math.min(0.9, nv + 0.42)), f.ax * 0.24, f.ay * 0.13, f.rot, 16)], mix(h.pale, t.half, 0.35), { detail: 0.8 })
    for (const s of [-S, S]) { const [x, y] = at(f, nu + s * 0.2, nv + 0.19), a = f.ax * 0.28; on([ellipse(x, y, a, a * 0.8, f.rot + s * 0.25, 20)], s === S ? mix(h.pale, t.half, 0.35) : h.pale, { to: mix(h.pale, t.dark, s === S ? 0.55 : 0.3), grad: [x - S * a * 0.4, y - a * 0.5, x + S * a * 0.8, y + a * 0.6], detail: 0.8, bulge: 0.3 }) }
  }
  const iris = crayon(e, m.by.get('eye')) ?? mix(e.role('furShade'), e.role('iris'), 0.25)
  const sizes = eyes.filter((q) => q.drawn && q.w && !q.shut).map((q) => Math.max(q.w, q.h * 0.75)), common = clamp(sizes.length ? sizes.reduce((a, b) => a + b, 0) / sizes.length : R * 0.15, R * 0.125, R * 0.21)
  eyes.forEach((q, k) => { const side = k ? 1 : -1, z = common; gem(e, h, q, z, clamp(q.w && q.h ? q.h / q.w : 1.08, 0.85, 1.35), f.rot + side * 0.06, side, iris, t.base) })
  /* nose and mouth */
  const [nx, ny] = at(f, nu, nv), a = clamp(m.nose ? m.nose[2] : R * 0.11, R * 0.085, R * 0.17), g = frame(nx, ny, a, a, f.rot), dark = mix(t.deep, e.role('pupil'), 0.45), pink = crayon(e, m.by.get('nose')) ?? mix(e.role('cheek'), t.dark, 0.28)
  if (R < 9) return e.fill({ paths: [ellipse(nx, ny, Math.max(1.5, a), Math.max(1.3, a * 0.8), 0, 8)], color: pink, mat: Material.object, detail: 1 })
  const smile = m.lips ? clamp(m.lips.smile, -0.2, 0.6) : 0, reach = (m.lips ? clamp(m.lips.f.ax, R * 0.18, R * 0.42) : R * 0.22) / a, wide = clamp(R * 0.026, 1.5, 4.5), drop = clamp(m.lips ? into(g, m.lips.f.x, m.lips.f.y)[1] - 0.3 : 1.7, 1.2, 2.8)
  // two teeth under the split lip, only when somebody drew them: named, or two upright marks side by side, or a form with height in the mouth
  const upright = (m.by.get('mouth') ?? []).filter((s) => s.box.h > s.box.w * 1.3 && s.box.h > f.ay * 0.08), toothed = m.by.has('teeth') || upright.length > 1 || upright.some((s) => s.closed)
  if (R > 20 && toothed) { const z = a * 0.42; for (const s of [-1, 1]) { const [x, y] = at(g, s * 0.22, drop + 0.02), q = frame(x, y, z * 0.5, z * 1.5, f.rot); e.fill({ paths: [blob(q, [-0.96, -0.2, 0.96, -0.2, 0.9, 0.7, 0.4, 1, -0.4, 1, -0.9, 0.7], 3)], color: mix(e.role('eyeWhite'), h.pale, 0.3), color2: mix(e.role('eyeWhite'), t.dark, 0.35), grad: [...at(q, 0, -0.2), ...at(q, 0, 1)], mat: Material.object, detail: 1, bulge: 0 }) } }
  const cleft = sweep(g, [0, 0.5, 0.02, drop], 4); e.line({ pts: cleft, press: weigh(cleft, (k) => 0.6 + 0.4 * k), width: wide * 0.8, color: dark, role: 'detail', object: h.i })
  for (const s of [-1, 1]) { const p = sweep(g, [0, drop, s * reach * 0.42, drop + reach * (0.2 + smile * 0.16), s * reach, drop - reach * (smile * 0.6 - 0.24)], 6); e.line({ pts: p, press: weigh(p, (q) => 1 - 0.7 * q), width: wide, color: dark, role: 'detail', object: h.i }) }
  e.fill({ paths: [blob(g, [-1, -0.5, -0.45, -0.72, 0, -0.6, 0.45, -0.72, 1, -0.5, 0.62, 0.16, 0.2, 0.6, 0, 0.74, -0.2, 0.6, -0.62, 0.16], 3)], color: shade(pink, 0.05), color2: shade(pink, -0.12), grad: [...at(g, -S * 0.5, -0.6), ...at(g, S * 0.5, 0.7)], mat: Material.object, bulge: 0.9, detail: 1 })
  feelers(e, h, f, m, nu, nv)
}
/** Whiskers: the drawn ones, thinner; where none were drawn, a few. */
function feelers(e: Easel, h: Hide, f: Frame, m: Marks, nu: number, nv: number) {
  if (h.im < 0.25 && !m.hairs.length) return
  const w = clamp(f.ax * 0.012, 1.1, 2.6), c = mix(h.ink, h.t.half, 0.25), drawn = m.hairs
  for (const s of drawn) { const p = s.pts, n = p.length, near = Math.abs(p[0]! - f.x) < Math.abs(p[n - 2]! - f.x); e.line({ pts: p, from: s.raw, press: weigh(p, (t) => 1 - 0.7 * (near ? t : 1 - t)), width: w * 1.3, color: c, role: 'detail', object: h.i }) }
  for (const s of [-1, 1]) if (drawn.filter((q) => into(f, ...mid(q))[0] * s > 0).length < 2) for (const [a, l] of [[-0.18, 0.92], [0.02, 1.02], [0.24, 0.9]] as const) { const p = sweep(f, [nu + s * 0.28, nv + 0.16 + a * 0.3, nu + s * (0.3 + l * 0.5), nv + 0.1 + a * 0.8, nu + s * (0.3 + l), nv + 0.2 + a * 1.5], 5); e.line({ pts: p, press: weigh(p, (t) => 1 - 0.72 * t), width: w, color: c, role: 'detail', object: h.i }) }
}

/** Below the head: the rabbit sits up, its paws before it. B: the drawn body, or none. */
function hareSits(e: Easel, h: Hide, R: Hare, f: Frame, blaze: boolean) {
  const { t, S, im } = h, B = R.body, top = f.y + f.ay * 0.55, foot = B ? Math.max(R.G, top + f.ay * 1.3) : top + f.ay * 2.5, room = foot < 806
  const W = clamp(B ? B.w / 2 : f.ax * 1.24, f.ax * 0.85, Math.max(f.ax * 1.25, (foot - top) * 0.62)), x = B ? clamp(B.x + B.w / 2, f.x - f.ax * 0.8, f.x + f.ax * 0.8) : f.x, g = frame(x, top, W, foot - top, 0), hu = (f.x - x) / W, k = f.ax / W, U = Math.min(W, g.ay * 0.7), w = clamp(U * 0.036, 1.8, 6.5)
  if (room) stand(e, x, foot - g.ay * 0.02, W * 2.3, U * 0.2)
  /* tail */
  const ts = R.tail ? Math.sign(R.tail[0] - x) || -S : -S, tr = R.tail ? clamp(R.tail[2], W * 0.16, W * 0.34) : W * 0.2, tx = R.tail ? clamp(R.tail[0], x - W * 1.15, x + W * 1.15) : x + ts * W * 0.98, ty = R.tail ? clamp(R.tail[1], top + g.ay * 0.55, foot - tr) : foot - g.ay * 0.2
  if (R.tail || im > 0.3) puff(e, h, tx, ty, tr, w)
  const half = [0.34 * k, -0.02, 0.6 * k, 0.12, 0.74, 0.32, 0.93, 0.56, 1.0, 0.78, 0.86, 0.96], both = [hu, -0.06, ...half.map((v, j) => (j % 2 ? v : v + hu * clamp(1 - half[j + 1]! * 1.6, 0, 1))), 0, 1.0]; for (let j = half.length - 2; j >= 0; j -= 2) both.push(-half[j]! + hu * clamp(1 - half[j + 1]! * 1.6, 0, 1), half[j + 1]!)
  const body = blob(g, both, 4), part = e.part(), down: Flow = { mode: 'angle', at: [Math.PI / 2 - S * 0.12], force: 0.75 }, on = (p: Path[], c: RGB, o: Fur = {}) => fur(e, p, c, { part, bulge: 0.65, flow: down, detail: 0.6, ...o })
  on([body], t.light, { to: mix(t.half, t.dark, 0.3), grad: [...at(g, -S * 0.7, 0.2), ...at(g, S * 1.0, 0.8)], detail: 0.45 })
  h.pen.shape(body, w, h.ink)
  // the breast, ending in points, in the shade of the head
  const bib = [0, 0.02, 0.36 * k, 0.1, 0.46, 0.3, 0.36, 0.44, 0.3, 0.6, 0.14, 0.55, 0.05, 0.66], ruff = bib.map((v, j) => (j % 2 ? v : v + hu * 0.6)); for (let j = bib.length - 4; j > 0; j -= 2) ruff.push(-bib[j]! + hu * 0.6, bib[j + 1]!)
  on([blob(g, ruff, 3)], blaze ? h.pale : mix(h.pale, t.light, 0.4), { to: mix(h.pale, t.half, 0.6), grad: [...at(g, -S * 0.3, 0.1), ...at(g, S * 0.5, 0.6)], detail: 0.75 })
  on([blob(g, [hu - 0.6 * k, -0.02, hu, 0.06, hu + 0.6 * k, -0.02, hu + 0.5 * k, 0.13, hu + S * 0.1 * k, 0.21, hu - 0.5 * k, 0.13], 4)], mix(t.dark, t.deep, 0.15), { to: t.half, grad: [f.x, top + g.ay * 0.04, f.x, top + g.ay * 0.2] })
  // haunches and long hind feet, soles down
  for (const s of [-S, S]) on([blob(g, [s * 0.44, 0.66, s * 0.72, 0.54, s * 0.95, 0.68, s * 0.98, 0.86, s * 0.76, 0.97, s * 0.46, 0.92], 4)], s === S ? t.half : t.light, { to: s === S ? t.dark : t.half, grad: [...at(g, s * 0.7 - S * 0.3, 0.56), ...at(g, s * 0.7 + S * 0.3, 0.95)], flow: { mode: 'angle', at: [Math.PI / 2 - s * 0.35], force: 0.7 } })
  for (const s of [-S, S]) {
    const F2 = frame(...at(g, s * 0.5, 0.95), W * 0.3, U * 0.13, s * 0.1), sole = blob(F2, [-1, 0.2, -0.8, -0.62, 0, -0.9, 0.8, -0.62, 1, 0.2, 0.6, 0.86, -0.6, 0.86]), c = blaze ? h.pale : mix(h.pale, t.base, 0.5)
    fur(e, [sole], s === S ? mix(c, t.half, 0.4) : c, { to: mix(c, t.dark, 0.5), grad: [...at(F2, 0, -0.9), ...at(F2, 0, 0.9)], bulge: 0.8, detail: 0.75, flow: { mode: 'angle', at: [0], force: 0.5 } }); h.pen.shape(sole, w * 0.9, h.ink)
    if (U > 40) for (const u of [-0.32, 0.08, 0.46]) e.line({ pts: sweep(F2, [u * s, -0.4, u * s * 1.08, 0.5], 3), width: w * 0.55, color: h.ink, role: 'detail', object: h.i })
  }
  // forepaws held together
  for (const s of [S, -S]) {
    const leg = tube(e, place(g, [s * 0.3 + hu * 0.6, 0.3, s * 0.27 + hu * 0.3, 0.55, s * 0.17, 0.76]), [0.17, 0.14, 0.115].map((v) => v * U), s === S ? t.half : t.base, S, { mat: Material.object, detail: 0.65 }), paw = ellipse(...at(g, s * 0.165, 0.78), U * 0.125, U * 0.1, s * 0.2, 16), c = blaze ? h.pale : mix(h.pale, t.base, 0.35)
    h.pen.shape(leg, w * 0.85, h.ink); fur(e, [paw], s === S ? mix(c, t.half, 0.3) : c, { to: mix(c, t.dark, 0.5), grad: [...at(g, 0, 0.72), ...at(g, 0, 0.86)], bulge: 0.8, detail: 0.8 }); h.pen.shape(paw, w * 0.85, h.ink)
  }
}
/** A tail like a tuft of wool. */
function puff(e: Easel, h: Hide, x: number, y: number, r: number, w: number) {
  const n = 9, p: number[] = []; for (let k = 0; k < n; k++) for (const [d, q] of [[0, 1.05], [0.5, 0.93]] as const) { const a = ((k + d + 0.16 * Math.sin(k * 2.3)) / n) * Math.PI * 2 + h.fate; p.push(x + Math.cos(a) * r * q, y + Math.sin(a) * r * q) }
  const form = curve(p, true, 3), c = mix(h.pale, e.role('eyeWhite'), h.own ? 0 : 0.35)
  fur(e, [form], c, { to: mix(c, h.t.dark, 0.5), grad: [x - h.S * r * 0.5, y - r * 0.6, x + h.S * r * 0.6, y + r * 0.8], bulge: 0.9, detail: 0.8, flow: { mode: 'rays', at: [x, y], force: 0.8 } }); h.pen.shape(form, w * 0.75, h.ink, 1.2)
}

/** From the side: the round back, the great haunch over the long foot, the head on its short neck. */
function hareSide(e: Easel, h: Hide, R: Hare, f0: Frame, facing: boolean): Frame {
  const { t, S, im } = h, F = R.F, B = R.body!, G = R.G, back = F > 0 ? B.x : B.x + B.w, tipX = F > 0 ? B.x + B.w : B.x, front = F > 0 ? clamp(f0.x + f0.ax * 0.35, B.x + B.w * 0.55, Math.max(tipX, f0.x + f0.ax * 0.2)) : clamp(f0.x - f0.ax * 0.35, Math.min(tipX, f0.x - f0.ax * 0.2), B.x + B.w * 0.45)
  const L0 = Math.max(20, Math.abs(front - back)), H = clamp(G - Math.max(B.y, f0.y - f0.ay * 0.2), L0 * 0.44, L0 * 0.95), L = L0, X = (u: number) => back + F * u * L, P = (q: readonly number[]): number[] => q.map((v, k) => (k % 2 ? G - v * H : X(v))), w = clamp(H * 0.026, 1.8, 6.5)
  // the head as large as drawn, within reason, and no farther off than a neck reaches
  const r = clamp(Math.sqrt(f0.ax * f0.ay), H * 0.25, H * 0.52), k = facing ? clamp(Math.sqrt(f0.ax / f0.ay), 0.9, 1.1) : 1, hx = clamp((f0.x - back) * F, L * 0.72, L * 1.0 + r * 0.7), hy = clamp(f0.y, G - H - r * 1.5, G - H * 0.55), f = frame(back + F * hx, hy, r * k, r / k, 0)
  stand(e, X(0.52), G - H * 0.015, L * 1.12, H * 0.13)
  const part = e.part(), a0 = [X(0.5 - S * F * 0.2), G - H], a1 = [X(0.5 + S * F * 0.24), G - H * 0.08], under = mix(t.half, t.dark, 0.6), on = (p: Path[], c: RGB, o: Fur = {}) => fur(e, p, c, { part, bulge: 0.7, detail: 0.6, flow: { mode: 'angle', at: [F * 0.25], force: 0.7 }, ...o })
  if (R.tail || im > 0.3) { const tr = clamp(R.tail ? R.tail[2] : H * 0.15, H * 0.12, H * 0.22); puff(e, h, X(0.015) - F * tr * 0.45, R.tail ? clamp(R.tail[1], G - H * 0.8, G - H * 0.24) : G - H * 0.4, tr, w) }
  const paw = (dx: number, away: boolean) => {
    const p = P([0.82 + dx, 0.5, 0.86 + dx, 0.28, 0.85 + dx, 0.07]), c = away ? mix(t.half, t.dark, 0.6) : mix(t.light, t.half, 0.3), leg = tube(e, p, [0.1, 0.075, 0.055].map((v) => v * H * 1.15), c, S, { mat: Material.object, detail: 0.65, part: away ? undefined : part, bulge: 0.6 }), toe = curve(P([0.8 + dx, 0.1, 0.86 + dx, 0.12, 0.94 + dx, 0.09, 0.97 + dx, 0.03, 0.94 + dx, 0, 0.82 + dx, 0]), true, 4), tc = mix(h.pale, away ? t.dark : t.base, 0.5)
    h.pen.over(leg); h.pen.line(piece(leg, 0.12, 0.46), w * 0.85, h.ink, false); h.pen.line(piece(leg, 0.54, 0.88), w * 0.85, h.ink, false); fur(e, [toe], tc, { to: mix(tc, t.dark, 0.5), grad: [X(0.88), G - H * 0.1, X(0.88), G], bulge: 0.7, detail: 0.8 }); h.pen.shape(toe, w * 0.85, h.ink)
  }
  paw(0.06, true)
  const nape = into2(f, -F * 0.62, -0.42), crown = into2(f, F * 0.1, -0.1), throat = into2(f, F * 0.12, 0.72), neckV = (G - (nape[1] + f.ay * 0.55)) / H, chest = [...P([1.0, 0.5, 0.985, 0.3, 0.9, 0.14, 0.62, 0.07, 0.3, 0.06, 0.07, 0.12, 0.0, 0.3])]
  const trunk = curve([...P([-0.02, 0.5, 0.05, 0.77, 0.19, 0.95, 0.38, 1.0, 0.57, lerp(0.95, clamp(neckV, 0.8, 1), 0.3)]), lerp(X(0.6), nape[0], 0.55), lerp(G - H * 0.93, nape[1] + f.ay * 0.2, 0.6), ...nape, ...crown, ...throat, ...chest], true, 4)
  on([trunk], t.light, { to: under, grad: [a0[0]!, a0[1]!, a1[0]!, a1[1]!] }); const line = h.pen.line(trunk, w, h.ink); h.pen.over(trunk, line)
  // pale below, the shade of the head on the shoulder
  on([curve(P([0.98, 0.42, 0.9, 0.4, 0.74, 0.22, 0.5, 0.17, 0.5, 0.075, 0.88, 0.14, 0.97, 0.28]), true, 4)], mix(h.pale, t.half, 0.35), { to: mix(h.pale, t.dark, 0.5), grad: [X(0.9), G - H * 0.4, X(0.7), G - H * 0.08] })
  if (H > 30) on([curve([...into2(f, -F * 0.6, 0.35), ...into2(f, -F * 0.05, 0.96), ...into2(f, F * 0.3, 0.9), ...P([0.9, 0.55, 0.78, 0.6, 0.68, 0.74])], true, 4)], mix(t.half, t.dark, 0.5), { to: t.half, grad: [...into2(f, -F * 0.2, 0.5), X(0.78), G - H * 0.56] })
  paw(0, false)
  const ham = curve(P([0.02, 0.3, 0.05, 0.62, 0.16, 0.85, 0.34, 0.86, 0.5, 0.58, 0.48, 0.28, 0.38, 0.1, 0.12, 0.1]), true, 4)
  on([ham], mix(t.light, t.base, 0.2), { to: mix(t.half, t.dark, 0.4), grad: [X(0.26 - S * F * 0.16), G - H * 0.74, X(0.3 + S * F * 0.2), G - H * 0.12], flow: { mode: 'angle', at: [Math.PI / 2 - F * 0.35], force: 0.7 }, bulge: 0.5 })
  { const p = path(piece(ham, 0.42, 0.74)); h.pen.own({ pts: p, press: weigh(p, (k) => 0.15 + 0.85 * Math.sin(Math.PI * clamp(k * 0.8 + 0.12, 0, 1))), width: w * 0.8, color: h.ink, object: h.i, role: 'detail' }) }
  const sole = curve(P([0.1, 0.03, 0.12, 0.12, 0.26, 0.15, 0.42, 0.125, 0.54, 0.07, 0.54, 0.02, 0.48, 0, 0.14, 0]), true, 4), c = mix(h.pale, t.base, 0.4)
  fur(e, [sole], c, { to: mix(c, t.dark, 0.55), grad: [X(0.3), G - H * 0.14, X(0.3), G], bulge: 0.7, detail: 0.75, flow: { mode: 'angle', at: [0], force: 0.8 } }); h.pen.shape(sole, w * 0.9, h.ink)
  if (H > 60) for (const u of [0.44, 0.49]) e.line({ pts: sweep(frame(X(u), G - H * 0.045, L * 0.02 * F, H * 0.035), [-0.4, -0.9, 0.3, 0.8], 3), width: w * 0.6, color: h.ink, role: 'detail', object: h.i })
  return f
}
const into2 = (f: Frame, u: number, v: number): [number, number] => at(f, u, v)
/** The head from the side: a blunt nose, the eye high and wide open. */
function hareProfile(e: Easel, h: Hide, f: Frame, F: number, m: Marks, ears: Lobe[], blaze: boolean) {
  const { t, S, im } = h, R = f.ax, g = frame(f.x, f.y, F * R, R, 0), part = e.part(), w = clamp(R * 0.045, 1.8, 6.5), [far, near] = ears.length > 1 ? (((ears[0]!.x1 - ears[1]!.x1) * F > 0) ? [ears[0]!, ears[1]!] : [ears[1]!, ears[0]!]) : [null, ears[0] ?? null]
  if (far) longEar(e, h, far, true, 0, w)
  const form = blob(g, [1.2, 0.12, 1.12, -0.14, 0.86, -0.36, 0.5, -0.68, 0.06, -0.86, -0.42, -0.76, -0.78, -0.42, -0.86, 0.08, -0.62, 0.56, -0.12, 0.76, 0.42, 0.72, 0.8, 0.66, 1.02, 0.5, 1.14, 0.34], 4), on = (p: Path[], c: RGB, o: Fur = {}) => fur(e, p, c, { part, bulge: 0.65, detail: 0.7, flow: { mode: 'rays', at: at(g, 1.2, 0.2), force: 0.8 }, ...o })
  on([form], t.light, { to: t.half, grad: [...at(g, -S * F * 0.4, -0.7), ...at(g, S * F * 0.5, 0.7)], detail: 0.5 }); h.pen.shape(form, w, h.ink)
  if (R > 9) {
    on([blob(g, [-0.5, 0.2, -0.1, 0.02, 0.36, 0.14, 0.52, 0.42, 0.3, 0.68, -0.14, 0.72, -0.5, 0.52], 4)], mix(t.light, t.base, 0.4), { to: mix(t.half, t.dark, 0.35), grad: [...at(g, -0.1, 0.05), ...at(g, 0.05, 0.75)], flow: { mode: 'angle', at: [Math.PI / 2 + F * 0.5], force: 0.6 } })
    on([blob(g, [1.18, 0.14, 0.98, 0.0, 0.76, 0.16, 0.74, 0.42, 0.62, 0.68, 0.84, 0.64, 1.02, 0.5, 1.13, 0.34], 4)], h.pale, { to: mix(h.pale, t.dark, 0.4), grad: [...at(g, 0.9, 0.0), ...at(g, 0.9, 0.66)], detail: 0.8 })
    if (blaze) on([blob(g, [0.98, -0.24, 0.62, -0.56, 0.2, -0.82, 0.3, -0.62, 0.62, -0.34, 0.82, -0.08], 4)], h.pale, { to: mix(h.pale, t.half, 0.4), grad: [...at(g, 0.6, -0.6), ...at(g, 0.7, -0.1)] })
  }
  const q = m.eyes[0], uv = q ? into(f, q.x, q.y) : null, eu = uv ? clamp(uv[0] * F, 0.1, 0.52) : 0.3, ev = uv ? clamp(uv[1], -0.42, 0.02) : -0.2, [ex, ey] = at(g, eu, ev), iris = crayon(e, m.by.get('eye')) ?? mix(e.role('furShade'), e.role('iris'), 0.25)
  gem(e, h, { x: ex, y: ey, shut: q?.shut }, clamp(q?.w ? Math.max(q.w, q.h) : R * 0.155, R * 0.135, R * 0.2), 1, F * 0.12, F, iris, t.base)
  const pink = crayon(e, m.by.get('nose')) ?? mix(e.role('cheek'), t.dark, 0.25), dark = mix(t.deep, e.role('pupil'), 0.45)
  if (R > 5) e.fill({ paths: [blob(g, [1.24, 0.06, 1.14, -0.08, 1.03, 0.0, 1.06, 0.14, 1.16, 0.22, 1.23, 0.18], 3)], color: pink, mat: Material.object, bulge: 0.7, detail: 1 })
  if (R > 9) { const smile = m.lips ? clamp(m.lips.smile, -0.3, 0.6) : 0, p = sweep(g, [1.14, 0.24, 1.06, 0.38, 0.9, 0.42, 0.72, 0.4 - smile * 0.24], 5); e.line({ pts: p, press: weigh(p, (k) => 1 - 0.7 * k), width: clamp(R * 0.036, 1.6, 4.5), color: dark, role: 'detail', object: h.i }) }
  if (im > 0.25 && R > 16) for (const [a, l] of [[-0.12, 0.9], [0.06, 1.0], [0.26, 0.86]] as const) { const p = sweep(g, [0.9, 0.26 + a * 0.3, 0.9 - l * 0.4, 0.3 + a * 1.1, 0.9 - l * 0.85, 0.46 + a * 1.9], 5); e.line({ pts: p, press: weigh(p, (k) => 1 - 0.72 * k), width: clamp(R * 0.016, 1, 2.4), color: mix(h.ink, t.half, 0.2), role: 'detail', object: h.i }) }
  if (near) longEar(e, h, near, false, 0.8, w)
}

export const SMALL = ['head', 'body', 'ear', 'eye', 'pupil', 'nose', 'mouth', 'teeth', 'whisker', 'tail', 'leg', 'paw', 'foot', 'arm']
export function rabbit(e: Easel, o: SceneObject, i: number) {
  const im = e.scene.imagination, { flesh: strokes, own } = kin(e, o), fate = lot(e, o), kind = fate < 0.45 ? 'wild' : fate < 0.75 ? 'dutch' : 'white'
  const base = kind === 'white' && im > 0.35 ? mix(e.role('fur'), e.role('eyeWhite'), 0.72) : e.role('fur'), h = hideOf(e, o, i, own, base, kind === 'white' && im > 0.35 ? mix(e.role('furShade'), e.role('shadow'), 0.5) : e.role('furShade'))
  if (im < 0.12 || !strokes.length) return asDrawn(e, o, i, h, strokes)
  const R = readHare(o, strokes), m = marksOf(o, R.inside, R.f), blaze = kind === 'dutch' && im > 0.35 && !h.own, used = new Set([...R.mine, ...R.inside.filter((s) => !m.more.includes(s))])
  if (R.view === 'side') {
    const facing = (m.eyes.length > 1 && m.eyes[0]!.x < R.f.x + R.f.ax * 0.3 && m.eyes[1]!.x > R.f.x - R.f.ax * 0.3) || !!gazing(strokes, o.box), f = hareSide(e, h, R, R.f, facing), M = carry(m, R.f, f), E = earsOf(moved(R, f), f, im, facing ? 0 : R.F)
    if (facing) { E.forEach((q) => longEar(e, h, q, (q.x0 > f.x) === (h.S > 0) && E.length > 1, 1, clamp(f.ax * 0.034, 1.8, 6.5))); hareFace(e, h, f, soundHead(R.shell && path(R.shell.map((v, k) => (k % 2 ? f.y + ((v - R.f.y) / R.f.ay) * f.ay : f.x + ((v - R.f.x) / R.f.ax) * f.ax))), f, im, RABBIT).r, M, blaze) } else hareProfile(e, h, f, R.F, M, E, blaze)
  } else {
    const f = tall(R, im), below = f.y + f.ay
    if (R.view === 'sits' || (im > 0.45 && f.ax > 16 && below < 770 && free(e, o, f.x - f.ax, below + f.ay * 0.1, f.x + f.ax, below + f.ay))) hareSits(e, h, R, f, blaze)
    const E = earsOf(R, f, im, 0); E.forEach((q) => longEar(e, h, q, (q.x0 > f.x) === (h.S > 0) && E.length > 1, 1, clamp(f.ax * 0.034, 1.8, 6.5)))
    hareFace(e, h, f, soundHead(R.shell, f, im, RABBIT).r, m, blaze)
  }
  h.pen.draw(e, i)
  // rings beside the body that stand on the ground are its feet, which it has already
  const zone = zoneOf(R), B = R.body; if (B) for (const s of strokes) if (s.closed && !s.role && s.neutral && s.box.y + s.box.h > R.G - B.h * 0.3 && mid(s)[1] > B.y + B.h * 0.5 && s.box.w < B.w && inBox(zone, ...mid(s), s.box.w * 0.8)) used.add(s)
  extras(e, o, h, strokes, used, zone, R.f, SMALL)
}
/** All that is painted of the animal, as a box: head, ears and body. */
const zoneOf = (R: Hare): Box => box([R.f.x - R.f.ax, R.f.y - R.f.ay, R.f.x + R.f.ax, R.f.y + R.f.ay, ...R.ears.flatMap((q) => [q.x0, q.y0, q.x1, q.y1]), ...(R.body ? [R.body.x, R.body.y, R.body.x + R.body.w, R.G] : [])])
/** The marks of a head that is painted a little elsewhere than it was drawn. */
export function carry(m: Marks, a: Frame, b: Frame): Marks {
  const go = (x: number, y: number): [number, number] => at(b, ...into(a, x, y)), k = Math.sqrt((b.ax * b.ay) / (a.ax * a.ay))
  return { ...m, eyes: m.eyes.map((q) => { const [x, y] = go(q.x, q.y); return { ...q, x, y, w: q.w * k, h: q.h * k } }), nose: m.nose && [...go(m.nose[0], m.nose[1]), m.nose[2] * k], lips: m.lips && { ...m.lips, f: frame(...go(m.lips.f.x, m.lips.f.y), m.lips.f.ax * k, m.lips.f.ay * k, m.lips.f.rot) }, hairs: [] }
}
const moved = (R: Hare, f: Frame): Hare => { const dx = f.x - R.f.x, dy = f.y - R.f.y; return { ...R, ears: R.ears.map((q) => ({ x0: q.x0 + dx, y0: q.y0 + dy, x1: q.x1 + dx, y1: q.y1 + dy, mx: q.mx + dx, my: q.my + dy, w: q.w })) } }

/* ------------------------------------------------------------------ an animal from the side, read */

/** Where a four-legged animal stands. x0, x1: the trunk; top, foot: the outline from above and below, by column; feet: where legs reach the ground. */
/* ------------------------------------------------------------------ which way it looks, and that it keeps looking there */

/** How much there is to go by: an arc says nothing yet, 1 from about a body and a head on. */
export function grown(strokes: readonly CleanStroke[], b: Box): number { let n = 0; for (const s of strokes) for (let k = 2; k < s.pts.length; k += 2) n += Math.hypot(s.pts[k]! - s.pts[k - 2]!, s.pts[k + 1]! - s.pts[k - 1]!); return ramp(n / Math.hypot(b.w, b.h, 1), 1.6, 3.6) }
const LEANS = new Map<string, number>()
/** Which way an animal looked while it was being drawn, 1, -1 or 0 when there was nothing yet: its lean is taken at fixed lengths of the line, and it turns round only for something `clear`. A function of the drawing alone; what was measured once is remembered. */
export function facedSoFar(name: string, strokes: CleanStroke[], clear: number, lean: (list: CleanStroke[], b: Box) => number): Facing {
  let F = 0, before = 0, next = 150, run = 0, sum = 0; const done: CleanStroke[] = []
  for (const s of strokes) {
    const p = s.pts, n = p.length
    for (let k = 2; k < n; k += 2) {
      run += Math.hypot(p[k]! - p[k - 2]!, p[k + 1]! - p[k - 1]!); sum = (sum * 1.0001 + p[k]! * 0.37 + p[k + 1]!) % 1e6
      if (run < next) continue
      next *= 1.3; const key = `${name}|${next.toFixed(0)}|${done.length}|${k}|${sum.toFixed(2)}`; let v = LEANS.get(key)
      if (v === undefined) {
        const pts = p.slice(0, k + 2), part: CleanStroke = k + 2 >= n ? s : { ...s, pts, closed: false, box: box(pts) }, list = [...done, part], x = Math.min(...list.map((q) => q.box.x)), y = Math.min(...list.map((q) => q.box.y))
        v = lean(list, { x, y, w: Math.max(1, Math.max(...list.map((q) => q.box.x + q.box.w)) - x), h: Math.max(1, Math.max(...list.map((q) => q.box.y + q.box.h)) - y) })
        if (LEANS.size > 400) LEANS.clear(); LEANS.set(key, v)
      }
      F = settle({ F, before }, v, clear); before = v
    }
    done.push(s)
  }
  return { F, before }
}
export interface Facing { F: number; /** the lean a moment ago */ before: number }
/** It turns round when the other side was already the better one a moment ago, or is so beyond doubt. */
export const settle = ({ F, before }: Facing, v: number, clear: number) => (F && (v * F > -clear || (before * F > -clear / 2 && v * F > -clear * 1.5)) ? F : v >= 0 ? 1 : -1)
/** What tips the scales: a horse's head carried higher than its tail, by a sixth of its height. */
const CLEAR = 0.14

export interface Flank { /** how strongly it looks right (or left, below 0) */ lean: number; F: number; G: number; back: number; x0: number; x1: number; feet: number[]; legged: boolean; high: [number, number]; far: [number, number]; tail: [number, number] | null; marks: [number, number][]; bust: boolean }
/** A loop that was not quite closed, as many draw a head. */
export function loops(strokes: readonly CleanStroke[], b: Box): Ringed[] {
  const out: Ringed[] = [], S = Math.max(b.w, b.h)
  for (const s of strokes) {
    const p = s.pts, n = p.length, m = Math.max(s.box.w, s.box.h), least = Math.min(s.box.w, s.box.h); if (s.closed || n < 12 || m > S * 0.97 || least < m * 0.34 || m < S * 0.12 || Math.hypot(p[0]! - p[n - 2]!, p[1]! - p[n - 1]!) > m * 0.8) continue
    const a = area(p); if (a > s.box.w * s.box.h * 0.45) out.push({ s, p: s.pts, b: s.box, A: a })
  }
  return out
}
/**
 * A face that looks at us on an animal seen from the side: two eyes on a level within the ring of its head, or an eye and a smile in the
 * middle of it. Such a face is kept, whatever the body does; one eye alone, or a mouth that starts at the edge, is a head seen from the side.
 */
export interface Gaze { ring: Ringed; f: Frame; inside: CleanStroke[] }
export function gazing(strokes: CleanStroke[], b: Box): Gaze | null {
  let best: Gaze | null = null, most = 0; const all = b.w * b.h
  for (const ring of [...ringsOf(strokes, b, 0.006), ...loops(strokes, b)]) {
    const [x, y] = heart(ring.b), rx = ring.b.w / 2, ry = ring.b.h / 2, m = Math.max(rx, ry); if ((ring.s.role && ring.s.role !== 'head' && ring.s.role !== 'outline') || (ring.s.role !== 'head' && (ring.A > all * 0.42 || Math.abs((x - b.x) / b.w - 0.5) < 0.14 || y > b.y + b.h * 0.72 || Math.min(rx, ry) < m * 0.5))) continue
    const f = frame(x, y, rx, ry, 0), inside = strokes.filter((s) => s !== ring.s && s.box.w < rx * 1.7 && s.box.h < ry * 1.5 && holds(ring.p, ...mid(s))), at2 = (s: CleanStroke) => into(f, ...mid(s)), eyes = inside.filter((s) => { const [, v] = at2(s); if (s.role === 'eye') return true; if (s.role || Math.max(s.box.w / rx, s.box.h / ry) > 0.62 || v > 0.3) return false; let out = 0; for (let i = 0; i < s.pts.length; i += 2) if (!holds(ring.p, s.pts[i]!, s.pts[i + 1]!)) out++; return out < s.pts.length * 0.06 })
    let v0 = 0; for (const p of eyes) for (const q of eyes) { const [pu, pv] = at2(p), [qu, qv] = at2(q); if (qu - pu > 0.26 && pu < 0.18 && qu > -0.18 && Math.abs(pv - qv) < 0.4) v0 = Math.max(v0, 1.5 - Math.abs(pv - qv)) }
    // the smile: a line in the middle of the lower half, its corners not below its middle, neither of them at the edge
    if (!v0 && eyes.length) for (const s of inside) if (!eyes.includes(s) && !s.closed && s.box.w > rx * 0.3 && s.box.w > s.box.h * 1.1) { const [u, v] = at2(s), p = s.pts, n = p.length, a = into(f, p[0]!, p[1]!), z = into(f, p[n - 2]!, p[n - 1]!), low = (Math.floor(n / 4) * 2) + 1, dip = into(f, p[low - 1]!, p[low]!)[1] - (a[1] + z[1]) / 2; if (Math.abs(u) < 0.34 && v > 0.12 && v < 0.8 && dip > 0.05 && Math.hypot(...a) < 0.92 && Math.hypot(...z) < 0.92) v0 = 0.8 }
    if (v0 > most) { most = v0; best = { ring, f, inside } }
  }
  return best
}
/** Which coat it gets, 0..1: by where the drawing began and the how-manieth of its kind it is, so that it keeps it while it grows. A ring that closes begins somewhere else, the first touch does not. */
export function lot(e: Easel, o: SceneObject): number {
  if (!e.scene.from) return begun(e, o)
  const first = Math.min(...o.strokes), [x, y] = e.scene.from; let n = 0
  for (const q of e.scene.objects) if (q.kind === o.kind && q.strokes.length && Math.min(...q.strokes) < first) n++
  return whim([x, y, x + 1 + n * 17, y + 1])
}
/** Without the odd dot far from everything. */
export function together(strokes: CleanStroke[], b: Box): { list: CleanStroke[]; b: Box } {
  const S = Math.max(b.w, b.h), gap = (p: Box, q: Box) => Math.max(q.x - p.x - p.w, p.x - q.x - q.w, q.y - p.y - p.h, p.y - q.y - q.h), list = strokes.length > 60 ? strokes : strokes.filter((s) => s.box.w + s.box.h > S * 0.08 || strokes.some((q) => q.box.w + q.box.h > S * 0.2 && gap(s.box, q.box) < S * 0.16))
  return list.length === strokes.length || !list.length ? { list: strokes, b } : { list, b: box(list.flatMap((s) => [s.box.x, s.box.y, s.box.x + s.box.w, s.box.y + s.box.h])) }
}
export function flankOf(o: SceneObject, all: CleanStroke[], say: { F?: number } = {}): Flank {
  const so = say.F ? { F: 0, before: 0 } : facedSoFar('flank', all, CLEAR, (list, q) => flankOf({ ...o, box: q }, list, { F: 1 }).lean)
  const { list: strokes, b } = together(all, o.box), g = gridOf(strokes, b), S = Math.max(b.w, b.h), top = new Float32Array(g.w).fill(1e4), low = new Float32Array(g.w).fill(-1)
  for (let j = 0; j < g.h; j++) for (let i = 0; i < g.w; i++) if (g.on[j * g.w + i]) { if (j < top[i]!) top[i] = j; if (j > low[i]!) low[i] = j }
  const cols: number[] = []; for (let i = 0; i < g.w; i++) if (low[i]! >= 0) cols.push(i)
  const first = cols[0]!, last = cols[cols.length - 1]!, W = last - first + 1, H = g.h - 6, floor = g.h - 4, med = (q: number[]) => (q.length ? q.slice().sort((p, z) => p - z)[q.length >> 1]! : NaN)
  const middle = cols.filter((k) => k > first + W * 0.3 && k < last - W * 0.3)
  let back = med(middle.map((k) => top[k]!)); if (!Number.isFinite(back)) back = 3 + H * 0.3
  /* feet: the row near the ground with the most separate pieces */
  let feet: number[] = [], legged = false
  for (let j = floor; j > floor - H * 0.34 && j > back + H * 0.15; j--) {
    const r = runs(g, j).filter(([a, z]) => z - a < W * 0.34); if (r.length <= feet.length) continue
    // between two legs the belly rises
    let gaps = 0; for (let k = 1; k < r.length; k++) { let up = 0; for (let i = r[k - 1]![1] + 1; i < r[k]![0]; i++) up = Math.max(up, floor - low[i]!); if (up > H * 0.08) gaps++ }
    if (gaps || r.length < 2) { feet = r.map(([a, z]) => (a + z) / 2); legged ||= gaps > 0 }
  }
  if (feet.length > 1 && feet[feet.length - 1]! - feet[0]! < W * 0.2) legged = false
  // the back between the outermost legs
  if (legged) { const m = cols.filter((k) => k >= feet[0]! && k <= feet[feet.length - 1]!).map((k) => top[k]!); if (m.length > 4) back = med(m) }
  /* which way: the head is carried higher than the tail, and has the marks */
  const marks = strokes.filter((s) => s.box.w < S * 0.09 && s.box.h < S * 0.09 && (!s.role || s.role === 'eye' || s.role === 'nose' || s.role === 'pupil')).map((s) => mid(s) as [number, number]), reach = Math.max(3, W * 0.28)
  const end = (s: number) => { const q = cols.filter((k) => (s < 0 ? k < first + reach : k > last - reach)), rim = cols.filter((k) => (s < 0 ? k < first + W * 0.07 : k > last - W * 0.07)), up = back - Math.min(...q.map((k) => top[k]!)), hang = med(rim.map((k) => top[k]!)) - back; return up - clamp(hang, 0, H) * 0.7 }
  let v = end(1) - end(-1); for (const [x] of marks.slice(0, 5)) v += Math.sign(x - b.x - b.w / 2) * H * 0.16
  const name = (r: string) => strokes.filter((s) => s.role === r).map((s) => mid(s)[0] - b.x - b.w / 2), pull = (r: string, k: number) => { const q = name(r); if (q.length) v += Math.sign(q.reduce((n, x) => n + x, 0)) * k * H }
  pull('head', 3); pull('trunk', 3); pull('ear', 1.5); pull('eye', 1.5); pull('mane', 1); pull('tail', -2)
  // a scribble that hangs at one end is a tail
  for (const s of strokes) if (!s.role && s.box.h > H * g.c * 0.2 && (s.prim.type === 'scribble' || s.prim.type === 'zigzag') && s.box.y > cy(g, back) - H * g.c * 0.12) { const u = (mid(s)[0] - b.x) / b.w; if (u < 0.22) v += H * 0.5; else if (u > 0.78) v -= H * 0.5 }
  // so are several hairs at one end
  for (const e of [-1, 1]) if (strokes.filter((s) => !s.role && !s.closed && s.box.w + s.box.h < S * 0.45 && s.box.w + s.box.h > S * 0.06 && ((mid(s)[0] - b.x) / b.w - 0.5) * e > 0.3 && s.box.y > cy(g, back - H * 0.12) && mid(s)[1] < cy(g, back + (floor - back) * 0.5)).length > 2) v -= e * H * 0.45
  const sure = grown(all, o.box); let lean = (v / H) * sure, F = say.F ?? settle(so, lean, CLEAR)
  const G = cy(g, floor) + g.c * 0.5, hw = floor - back
  /* a head and a neck without a body: highest in the middle, falling away on both sides, on no more than the two ends of the neck */
  let peak = first; for (const k of cols) if (top[k]! < top[peak]!) peak = k
  const at0 = (peak - first) / W, falls = at0 > 0.2 && at0 < 0.75 && med(cols.slice(0, 3).map((k) => top[k]!)) - top[peak]! > H * 0.3 && med(cols.slice(-3).map((k) => top[k]!)) - top[peak]! > H * 0.42
  // the line of a neck runs straight down; a back is level and falls only at its end
  const level = (to: number) => { let n = 0; for (const t of [0.4, 0.55, 0.7]) { const k = Math.round(lerp(peak, to, t)); n += (lerp(top[peak]!, top[to]!, t) - Math.min(top[k]!, 999)) / Math.max(4, top[to]! - top[peak]!) / 3 } return n }
  const ends = med(cols.slice(-4).map((k) => low[k]!)) - med(cols.slice(0, 4).map((k) => low[k]!))
  const down = feet.filter((f) => { if ((F < 0 ? f - first : last - f) < W * 0.18) return false; let y = 0; for (let k = Math.max(0, Math.round(f) - 2); k <= f + 2; k++) y = Math.max(y, low[k] ?? 0); return y > floor - H * 0.25 }).length
  const bust = !strokes.some((s) => s.role === 'body' || s.role === 'leg') && ((!legged && feet.length < 2 && b.h > b.w * 0.5) || (down < 3 && falls && level(ends > 0 ? last - 1 : first + 1) < 0.42))
  if (bust) { let u = (peak - first - (last - peak)) / W + clamp(-ends / H, -1, 1) * 0.6; for (const [x] of marks.slice(0, 2)) u += Math.sign(x - cx(g, peak)) * 0.15; lean = u * sure; F = say.F ?? settle(so, lean, CLEAR) }
  let a: number, z: number
  if (legged) {
    // a tail that reaches the ground is no leg
    if (feet.length > 4) feet = F > 0 ? feet.slice(feet.length - 4) : feet.slice(0, 4)
    a = feet[0]! - hw * 0.1; z = feet[feet.length - 1]! + hw * 0.1
    // where the neck begins; a horse that got only its hind legs reaches as far
    const line = F > 0 ? cols : cols.slice().reverse(); let base = -1; for (let k = 0; k < line.length; k++) if ((line[k]! - (F > 0 ? a : z)) * F > 0 && top[line[k]!]! < back - H * 0.13 && top[line[Math.min(line.length - 1, k + 2)]!]! < back - H * 0.13) { base = line[k]!; break }
    if (base >= 0) { if (F > 0 && z < base - (base - a) * 0.3) z = base - hw * 0.05; if (F < 0 && a > base + (z - base) * 0.3) a = base + hw * 0.05 }
    if (z - a < W * 0.3) { a = first + W * (F > 0 ? 0.14 : 0.3); z = last - W * (F > 0 ? 0.3 : 0.14) }
  } else { a = first + W * (F > 0 ? 0.1 : 0.3); z = last - W * (F > 0 ? 0.3 : 0.1) }
  /* the head: the highest cell and the outermost one beyond the shoulder */
  let hu = 0, hv = 1e4, fu = 0, fv = 0, out = -1e4; const front = F > 0 ? z - hw * 0.3 : a + hw * 0.3, sink = back + hw * 0.42
  for (const k of cols) if ((k - front) * F > 0) { if (top[k]! < hv) { hv = top[k]!; hu = k } if (k * F >= out && top[k]! < sink) { out = k * F; fu = k; fv = Math.min((top[k]! + Math.min(low[k]!, sink)) / 2, sink) } }
  if (bust) {
    // of a head alone the crown is the highest place, the muzzle the outermost
    const q = F > 0 ? cols.slice(-2) : cols.slice(0, 2); hu = peak; hv = top[peak]!; fu = q[0]!; fv = med(q.map((k) => (top[k]! + low[k]!) / 2))
  }
  if (hv > 9999) { hu = F > 0 ? last : first; hv = top[hu]!; fu = hu; fv = hv }
  /* what hangs out behind */
  let tail: Flank['tail'] = null; const rump = F > 0 ? a : z, said = strokes.filter((s) => s.role === 'tail')
  if (said.length) { let d = -1; for (const s of said) for (let k = 0; k < s.pts.length; k += 2) { const q = Math.hypot(s.pts[k]! - cx(g, rump), s.pts[k + 1]! - cy(g, back)); if (q > d) { d = q; tail = [s.pts[k]!, s.pts[k + 1]!] } } } else {
    let d = hw * 0.22; for (const k of cols) if ((rump - k) * F > 0) for (const y of [top[k]!, low[k]!]) { const q = Math.hypot(k - rump, (y - back) * 0.6); if ((rump - k) * F > hw * 0.1 && q > d) { d = q; tail = [cx(g, k), cy(g, y)] } }
  }
  return { lean, F, G, back: cy(g, back) - g.c * 0.5, x0: cx(g, a), x1: cx(g, z), feet: feet.map((k) => cx(g, k)), legged, high: [cx(g, hu), cy(g, hv)], far: [cx(g, fu), cy(g, fv)], tail, marks, bust }
}

/* ------------------------------------------------------------------ the horse, painted */

/**
 * A place on an animal from the side: u forward from its middle, v up from the ground, in depths of its chest (D).
 * H: how high the withers are, L: from chest to rump.
 */
export interface Build { F: number; X: number; G: number; D: number; H: number; L: number }
export const on2 = (b: Build, u: number, v: number): [number, number] => [b.X + b.F * u * b.D, b.G - v * b.D]
export const pts = (b: Build, q: readonly number[]): number[] => { const out: number[] = []; for (let k = 0; k < q.length; k += 2) out.push(b.X + b.F * q[k]! * b.D, b.G - q[k + 1]! * b.D); return out }
/** Feet as they were set down, seen from where they would stand: hind and fore, in D. */
export function steps(R: Flank, b: Build, hind: number, fore: number): [number, number] {
  const u = R.feet.map((x) => ((x - b.X) * b.F) / b.D), mean = (q: number[], z: number) => (q.length ? q.reduce((n, v) => n + v, 0) / q.length : z)
  return R.legged ? [clamp(mean(u.filter((v) => v < -0.1), hind) - hind, -0.26, 0.26), clamp(mean(u.filter((v) => v > 0.1), fore) - fore, -0.26, 0.26)] : [0, 0]
}
/** A strand of hair from a root along a bend to its point, w wide where it is widest. */
const strand = (p: number[], w: number, full = 0.35): Path => turnRight(ribbon(curve(p, false, 5), (t) => Math.max(0.4, w * (t < full ? lerp(0.55, 1, t / full) : 1 - ((t - full) / (1 - full)) ** 1.6))))

/** Someone who sits on it: a small ring over the back with a body line under it, and what hangs on them. */
function riderOf(e: Easel, o: SceneObject): number[] {
  /** head first, then what hangs down from it */
  const seated = (l: number[]) => { const at0 = (k: number) => e.scene.strokes[k]!, head = l.filter((k) => ring(at0(k))).sort((p, q) => at0(p).box.y - at0(q).box.y)[0]; if (head === undefined) return []; const x = mid(at0(head))[0], down = l.filter((k) => k !== head && !at0(k).closed && at0(k).box.h > at0(head).box.h * 0.6).sort((p, q) => Math.abs(mid(at0(p))[0] - x) + at0(p).box.y - Math.abs(mid(at0(q))[0] - x) - at0(q).box.y)[0]; return down === undefined ? [] : [head, down, ...l.filter((k) => k !== head && k !== down)] }
  const b = o.box, own = o.strokes.filter((k) => e.scene.strokes[k]!.thin), said = own.filter((k) => e.scene.strokes[k]!.role === 'rider'); if (said.length > 1 || own.length < 4 || own.length > 60) return seated(said)
  const S = Math.max(b.w, b.h)
  for (const k of own) {
    const s = e.scene.strokes[k]!, w = Math.max(s.box.w, s.box.h), [x, y] = mid(s); if ((s.role && s.role !== 'rider') || w < S * 0.05 || w > S * 0.26 || Math.min(s.box.w, s.box.h) < w * 0.55 || Math.abs((x - b.x) / b.w - 0.5) > 0.26 || y > b.y + b.h * 0.36 || !ring(s)) continue
    const near = (q: CleanStroke, set: number[]) => set.some((n) => { const t = e.scene.strokes[n]!.pts; for (const z of [0, q.pts.length - 2]) for (let c = 0; c < t.length; c += 2) if (Math.hypot(q.pts[z]! - t[c]!, q.pts[z + 1]! - t[c + 1]!) < w * 0.4) return true; return false }), fits = (q: CleanStroke) => !q.role && !q.closed && Math.max(q.box.w, q.box.h) < w * 4.5 && q.box.y > s.box.y + w * 0.6 && Math.abs(mid(q)[0] - x) < w * 2.2
    const spine = own.find((n) => n !== k && fits(e.scene.strokes[n]!) && e.scene.strokes[n]!.box.h > w * 0.7 && near(e.scene.strokes[n]!, [k])); if (spine === undefined) continue
    const all = [k, spine]; for (let r = 0; r < 2; r++) for (const n of own) if (!all.includes(n) && fits(e.scene.strokes[n]!) && near(e.scene.strokes[n]!, all)) all.push(n)
    // whoever rides has the animal before and behind; a head at its end is its own
    const rest = own.filter((n) => !all.includes(n)).map((n) => e.scene.strokes[n]!.box), long = Math.max(0, ...rest.map((q) => q.w)), bulk = rest.filter((q) => q.w > long * 0.5), x0 = Math.min(...bulk.map((q) => q.x)), x1 = Math.max(...bulk.map((q) => q.x + q.w))
    if (x < lerp(x0, x1, 0.1) || x > lerp(x0, x1, 0.9)) continue
    return all
  }
  return seated(said)
}
export const horse = (e: Easel, o: SceneObject, i: number) => ridden(e, o, i, steed, (q, l) => flankOf(q, l).F)
/** A mount, painted by `steed`, and whoever sits on it. */
export function ridden(e: Easel, whole: SceneObject, i: number, steed: (e: Easel, o: SceneObject, i: number) => void, way: (o: SceneObject, strokes: CleanStroke[]) => number) {
  const up = riderOf(e, whole), rest = up.length ? whole.strokes.filter((k) => !up.includes(k)) : whole.strokes, boxOf = (l: number[]) => box(l.flatMap((k) => { const b = e.scene.strokes[k]!.box; return [b.x, b.y, b.x + b.w, b.y + b.h] }))
  if (up.length < 2 || !rest.length) return steed(e, whole, i)
  const mount: SceneObject = { ...whole, strokes: rest, box: boxOf(rest), outline: null }, F = way(mount, rest.map((k) => e.scene.strokes[k]!)); steed(e, mount, i)
  /* astride: the hips on the back, a bent leg over the flank. Whatever hung below the hips stands for it. */
  const at0 = (k: number) => e.scene.strokes[k]!, head = at0(up[0]!), spine = at0(up[1]!), n = spine.pts.length, tail = spine.pts[1]! > spine.pts[n - 1]! ? 0 : n - 2, crown = head.box.y, [hx, hy] = [spine.pts[tail]!, spine.pts[tail + 1]!], A = Math.max(hy - crown, head.box.h * 1.4)
  const bent = curve([hx, hy, hx + F * A * 0.2, hy + A * 0.1, hx + F * A * 0.38, hy + A * 0.32, hx + F * A * 0.3, hy + A * 0.55, hx + F * A * 0.2, hy + A * 0.84], false, 4), leg: CleanStroke = { ...spine, pts: bent, raw: bent, press: new Float32Array(bent.length / 2).fill(1), closed: false, prim: { type: 'free' }, box: box(bent), role: 'leg' }
  const above = up.filter((k, q) => q < 2 || at0(k).role === 'arm' || mid(at0(k))[1] < hy - A * 0.06), rest1 = curve([lerp(hx, mid(head)[0], 0.7), lerp(hy, crown, 0.52), hx - F * A * 0.26, lerp(hy, crown, 0.26), hx - F * A * 0.06, hy + A * 0.02], false, 4)
  // of one arm the other hand rests on the thigh
  const more: CleanStroke[] = above.length === 3 ? [leg, { ...leg, pts: rest1, raw: rest1, press: new Float32Array(rest1.length / 2).fill(1), box: box(rest1), role: 'arm' }] : [leg], rider = { ...e.scene, strokes: [...e.scene.strokes, ...more] }, b0 = boxOf(above), foot = box(bent), x0 = Math.min(b0.x, foot.x), x1 = Math.max(b0.x + b0.w, foot.x + foot.w)
  const who: SceneObject = { ...whole, kind: 'figure', strokes: [...above, ...more.map((_, k) => e.scene.strokes.length + k)], box: { x: x0, y: b0.y, w: x1 - x0, h: foot.y + foot.h - b0.y }, parts: { astride: [1] }, outline: null }, own = e.scene, easel = e as { scene: Scene }
  easel.scene = rider; const lain = e.shades.length, worn = e.fills.length, inked = e.lines.length; try { figure(e, who, i) } finally { easel.scene = own }
  // the ground is the mount's: nobody casts a shadow in the air
  e.shades.length = lain
  // lines lie over all paint: those of the mount end where the rider covers them
  const over = e.fills.slice(worn).filter((f) => f.mat === Material.cloth || f.mat === Material.object).flatMap((f) => f.paths).map((p) => ({ p, b: box(p) })).filter((q) => q.b.w + q.b.h > A * 0.12), lines = e.lines.splice(0), hidden = (x: number, y: number) => over.some((q) => x > q.b.x && x < q.b.x + q.b.w && y > q.b.y && y < q.b.y + q.b.h && holds(q.p, x, y))
  lines.forEach((l, n) => {
    if (n >= inked || l.object !== i) { e.lines.push(l); return }
    const m = l.pts.length / 2, gone: boolean[] = []; for (let q = 0; q < m; q++) gone.push(hidden(l.pts[q * 2]!, l.pts[q * 2 + 1]!)); if (!gone.includes(true)) { e.lines.push(l); return }
    for (let q = 0; q < m; q++) { if (gone[q]) continue; let z = q; while (z < m && !gone[z]) z++; if (z - q > 1) { const { from: _, ...rest } = l; e.lines.push({ ...rest, closed: false, pts: l.pts.slice(q * 2, z * 2), ...(l.press ? { press: l.press.slice(q, z) } : {}) }) } q = z }
  })
  const k = who.parts.skull, dark = mix(e.role('hair'), e.role('pupil'), 0.6); if (!k || k[2]! < 7) return
  // no painter looks for a face on a mount: two eyes, a nose and a mouth in line are what a head of that size needs
  const r = k[2]!, w = clamp(r * 0.13, 1.4, 4), say = (p: number[], z: number) => e.line({ pts: path(p), press: weigh(path(p), swell), width: z, color: dark, role: 'detail', object: i })
  for (const n of [4, 6]) say([k[n]! - r * 0.15, k[n + 1]! + r * 0.02, k[n]!, k[n + 1]! - r * 0.05, k[n]! + r * 0.15, k[n + 1]! + r * 0.02], w * 1.35)
  const mx = (k[4]! + k[6]!) / 2, ey = (k[5]! + k[7]!) / 2, my = k[11]!; say([mx + r * 0.05, ey + r * 0.08, mx + r * 0.11, lerp(ey, my, 0.55), mx - r * 0.06, lerp(ey, my, 0.62)], w * 0.8); say([k[8]!, k[9]!, k[10]!, k[11]!, k[12]!, k[13]!], w)
}
function steed(e: Easel, o: SceneObject, i: number) {
  const im = e.scene.imagination, { flesh: strokes, own } = kin(e, o), fate = lot(e, o), kind = im < 0.35 || own ? 'plain' : fate < 0.4 ? 'bay' : fate < 0.72 ? 'chestnut' : 'grey'
  const fur0 = e.role('fur'), white = e.role('eyeWhite'), base = kind === 'grey' ? mix(mix(fur0, white, 0.66), e.role('stone'), 0.35) : kind === 'bay' ? mix(fur0, e.role('furShade'), 0.3) : fur0
  const h = hideOf(e, o, i, own, base, kind === 'grey' ? mix(e.role('furShade'), e.role('shadow'), 0.6) : e.role('furShade')), { t, S } = h
  if (im < 0.12 || !strokes.length) return asDrawn(e, o, i, h, strokes)
  // hair in a crayon of its own: a line that crosses the neck or hangs at the end
  const others = o.strokes.map((q) => e.scene.strokes[q]!).filter((s) => !strokes.includes(s) && s.thin && !s.closed && !WORN.has(s.role) && s.box.w + s.box.h > S * 0.12)
  const R = flankOf(o, others.length ? [...strokes, ...others] : strokes), look = R.bust ? null : gazing(strokes, o.box), F = look ? Math.sign(look.f.x - (R.x0 + R.x1) / 2) || R.F : R.F
  /* how large, and where: from the ground, the back and the legs, or from the head alone */
  let b: Build, poll: [number, number], turn: number
  const headLong = Math.hypot(R.far[0] - R.high[0], R.far[1] - R.high[1]), drop = Math.atan2(R.far[1] - R.high[1], (R.far[0] - R.high[0]) * F)
  if (R.bust) {
    const A = clamp(headLong * 0.96, 30, 420), D = A / 0.86, H = 2.12, L = 2.2; turn = clamp(drop, 0.35, 1.2)
    b = { F, D, H, L, X: R.high[0] - F * (L / 2 + 0.12) * D, G: R.high[1] + headLong * 0.1 + (H + 0.72) * D }; poll = [L / 2 + 0.12, H + 0.72]
    if (b.G < 780 && b.G > R.G) R.G = b.G
  } else {
    const hw = Math.max(R.G - R.back, 12), Lm = Math.max(R.x1 - R.x0, hw * 0.6), low = ramp(Lm / hw, 0.95, 2.1), H = lerp(2.32, 1.8, low), L = lerp(2.05, 2.7, low), D = Math.sqrt((hw / H) * (Lm / L))
    b = { F, D, H, L, X: (R.x0 + R.x1) / 2, G: R.G }
    // the neck as it is held, as long as a neck can be
    const wu = L / 2 - 0.5, pu = ((R.high[0] - b.X) * F) / D - wu, pv = (R.G - R.high[1]) / D - H, len = Math.hypot(pu, pv), raised = pv > 0.18, ang = raised ? clamp(Math.atan2(pv, Math.max(pu, 0.05)), 0.3, 1.25) : pv < -0.3 && pu > 0.3 ? -0.25 : 0.55, l = clamp(raised ? len * 0.94 : 1.05, 0.92, 1.36)
    poll = [wu + Math.cos(ang) * l, H + Math.sin(ang) * l]
    turn = headLong > D * 0.35 && drop > -0.4 && drop < 1.5 ? clamp(drop, 0.22, 1.12) : 0.72
    turn = clamp(turn, 0.2, ang + 0.62)
  }
  // a face that was drawn looking at us stays so, where it was drawn, as far as a neck reaches
  let front: Frame | null = null
  if (look) { const { D, H, L } = b, a = clamp(Math.sqrt(look.f.ax * look.f.ay), D * 0.3, D * 0.5), u = clamp(((look.f.x - b.X) * F) / D, L / 2 - 0.05, L / 2 + 0.75), v = clamp((R.G - look.f.y) / D, H - 0.1, H + 0.95), [x, y] = on2(b, u, v); front = frame(x, y, a * 0.74, a * 1.3, 0); turn = 1.42; poll = [u - 0.06, v + (a * 1.12) / D] }
  const { D, H, L, G } = b, r = -L / 2, c = L / 2, K = H - 1.06, k = K / 1.04, w = clamp(D * 0.032, 1.6, 6.5), A = (R.bust ? 0.86 : clamp(headLong / D, 0.8, 0.94)) * D, fine = D > 15
  const P = (q: readonly number[]) => pts(b, q), [px, py] = on2(b, ...poll), ca = Math.cos(turn), sa = Math.sin(turn)
  /** along the face from the poll to the lips, and across it toward the throat, in lengths of the head */
  const hd = (al: number, ac: number): [number, number] => [px + A * F * (al * ca - ac * sa), py + A * (al * sa + ac * ca)], hds = (q: readonly number[]): number[] => { const out: number[] = []; for (let n = 0; n < q.length; n += 2) out.push(...hd(q[n]!, q[n + 1]!)); return out }
  const uv = (p: [number, number]): [number, number] => [((p[0] - b.X) * F) / D, (G - p[1]) / D]
  if (G < 806) stand(e, b.X, G - D * 0.02, L * D * 1.12, Math.max(3, D * 0.14))
  /* hair of mane and tail: the crayon that drew it, or what goes with the coat */
  const hairy = others.filter((s) => { const u = ((mid(s)[0] - b.X) * F) / D; return s.role === 'mane' || s.role === 'tail' || s.prim.type === 'scribble' || s.prim.type === 'zigzag' || (u < r + 0.3 && s.box.h > s.box.w * 0.7) || (u > c - 0.8 && mid(s)[1] < G - H * D) }), dye = crayon(e, strokes.filter((s) => s.role === 'mane' || s.role === 'tail')) ?? crayon(e, hairy)
  const hair = dye ?? (kind === 'bay' ? mix(t.deep, e.role('pupil'), 0.35) : kind === 'chestnut' ? mix(t.base, white, 0.42) : kind === 'grey' ? mix(t.dark, h.ink, 0.25) : mix(t.dark, t.deep, 0.5)), hairDark = mix(hair, mix(t.deep, h.ink, 0.4), 0.42), hairLight = shade(mix(hair, t.light, 0.18), 0.05)
  const skin = e.part(), a0 = on2(b, -S * F * 0.12, H), a1 = on2(b, S * F * 0.16, H - 1.05), al = (a1[0] - a0[0]) ** 2 + (a1[1] - a0[1]) ** 2, under = mix(t.half, t.dark, 0.7), tone = (u: number, v: number) => { const [x, y] = on2(b, u, v); return mixTo(t.light, under, clamp(((x - a0[0]) * (a1[0] - a0[0]) + (y - a0[1]) * (a1[1] - a0[1])) / al, 0, 1)) }
  /* tail: from the dock, falling the way it was drawn */
  {
    const tu = R.tail ? ((R.tail[0] - b.X) * F) / D : 0, tv = R.tail ? (G - R.tail[1]) / D : 0, eu = R.tail ? clamp(tu, r - 1.25, r - 0.16) : r - 0.24, ev = R.tail ? clamp(tv, 0.32, H + 0.15) : 0.62, root: [number, number] = [r + 0.08, H - 0.2], out = clamp((r - eu) * 0.42, 0.12, 0.5), up = clamp((ev - H + 0.7) * 0.4, -0.08, 0.3)
    const spine = [root[0], root[1], r - 0.02 - out * 0.45, H - 0.17 + up * 0.7, r - out, H - 0.5 + up, lerp(r - out * 1.15, eu, 0.55), lerp(H - 0.6, ev, 0.55), eu, ev], q = P(spine), flow: Flow = { mode: 'angle', at: [Math.atan2(q[9]! - q[3]!, q[8]! - q[2]!)], force: 0.9 }, part = e.part()
    // each lock leaves the dock with the others, falls beside them and ends in a point of its own
    const lock = (d: number, long: number, z: number) => { const p = q.map((v, n) => v + (n % 2 ? 0 : d * D * F * [0, 0.45, 1, 1.25, 1.35][n >> 1]!)); p[8] = lerp(p[6]!, p[8]!, long); p[9] = lerp(p[7]!, p[9]!, long); return turnRight(ribbon(curve(p, false, 6), (n) => Math.max(0.5, D * z * (n < 0.42 ? lerp(0.55, 1, Math.sin((n / 0.42) * 1.57)) : (1 - ((n - 0.42) / 0.58) ** 1.7))))) }
    const locks: [number, number, number, RGB, RGB][] = fine ? [[0.17, 0.62, 0.06, hairDark, hairDark], [-0.12, 0.78, 0.06, hairDark, hairDark], [0.08, 0.9, 0.075, hair, hairDark], [-0.05, 1.06, 0.075, hair, hairDark], [0.015, 0.84, 0.05, hairLight, hair]] : [[0, 1, 0.13, hair, hairDark]]
    for (const [d, long, z, from, to] of locks) { const p = lock(d, long, z); fur(e, [p], from, { to, grad: [q[2]!, q[3]!, q[8]!, q[9]!], part, bulge: 0.55, detail: 0.85, flow }); h.pen.shape(p, w * 0.6, h.ink) }
  }
  /* legs: the far pair a step apart from the near one, in the shade */
  const HIND = [r + 0.2, H - 0.12, r + 0.6, H - 0.14, r + 0.86, H - 0.56, r + 0.8, H - 0.93, r + 0.57, 1.02 * k, r + 0.35, 0.9 * k, r + 0.265, 0.78 * k, r + 0.215, 0.65 * k, r + 0.18, 0.5 * k, r + 0.185, 0.36 * k, r + 0.25, 0.27 * k, r + 0.25, 0.19 * k, r + 0.33, 0.12 * k, r + 0.42, 0, r + 0.12, 0, r + 0.13, 0.11 * k, r + 0.12, 0.18 * k, r + 0.045, 0.26 * k, r + 0.075, 0.36 * k, r + 0.07, 0.5 * k, r + 0.045, 0.65 * k, r - 0.045, 0.83 * k, r + 0.08, 0.97 * k, r + 0.07, 1.14 * k, r - 0.02, H - 0.72, r - 0.03, H - 0.46, r + 0.06, H - 0.22]
  const FORE = [c - 0.36, H - 0.3, c - 0.13, H - 0.55, c - 0.13, H - 0.84, c - 0.235, 1.0 * k, c - 0.285, 0.86 * k, c - 0.235, 0.74 * k, c - 0.29, 0.63 * k, c - 0.315, 0.48 * k, c - 0.31, 0.36 * k, c - 0.245, 0.27 * k, c - 0.25, 0.19 * k, c - 0.18, 0.12 * k, c - 0.09, 0, c - 0.39, 0, c - 0.37, 0.11 * k, c - 0.375, 0.18 * k, c - 0.455, 0.26 * k, c - 0.42, 0.36 * k, c - 0.425, 0.48 * k, c - 0.435, 0.63 * k, c - 0.485, 0.74 * k, c - 0.47, 0.86 * k, c - 0.55, 1.06 * k, c - 0.68, H - 0.9, c - 0.72, H - 0.56, c - 0.56, H - 0.3]
  const [sh, sf] = steps(R, b, r + 0.22, c - 0.3)
  const limb = (hind: boolean, away: boolean, dx: number) => {
    const uvs = hind ? HIND : FORE, n = uvs.length / 2, lift = away ? 0.03 : 0, lean = (q: readonly number[]) => q.map((v, m) => (m % 2 ? v + lift * clamp(1 - v, 0, 1) : v + dx * clamp(1 - q[m + 1]! / (H - 0.5), 0, 1) ** 0.85)), form = curve(P(lean(uvs)), true, 4), u0 = (hind ? r + 0.42 : c - 0.44), part = away ? e.part() : skin, col = away ? mix(t.half, t.dark, 0.7) : hind ? mix(t.light, tone(u0, H - 0.3), 0.55) : mixTo(mix(tone(u0, H - 0.3), t.light, 0.5), tone(u0, H - 0.8), 0.3)
    fur(e, [form], col, { to: away ? mix(t.dark, t.deep, 0.15) : mix(t.half, t.dark, 0.45), grad: hind ? [...on2(b, u0 - S * F * 0.22, H - 0.25), ...on2(b, u0 + S * F * 0.32, 0.7 * k)] : [...on2(b, u0, H - 0.45), ...on2(b, u0 + S * F * 0.12, 0.3 * k)], part, bulge: away ? 0.45 : 0.5, detail: 0.62, flow: { mode: 'angle', at: [Math.PI / 2 - F * (hind && !away ? 0.3 : 0.08)], force: 0.75 } })
    // the lower leg dark on a bay, white on a chestnut
    const lowLeg = hind ? [r + 0.255, 0.74 * k, r + 0.205, 0.62 * k, r + 0.2, 0.37 * k, r + 0.245, 0.27 * k, r + 0.28, 0.17 * k, r + 0.32, 0.1 * k, r + 0.12, 0.1 * k, r + 0.1, 0.18 * k, r + 0.055, 0.27 * k, r + 0.07, 0.38 * k, r + 0.065, 0.62 * k, r + 0.005, 0.8 * k] : [c - 0.245, 0.74 * k, c - 0.29, 0.6 * k, c - 0.305, 0.38 * k, c - 0.265, 0.27 * k, c - 0.215, 0.17 * k, c - 0.18, 0.1 * k, c - 0.38, 0.1 * k, c - 0.4, 0.18 * k, c - 0.445, 0.27 * k, c - 0.43, 0.38 * k, c - 0.435, 0.6 * k, c - 0.475, 0.74 * k], uf = hind ? r + 0.14 : c - 0.35
    if (fine && kind === 'bay') { const d = away ? mix(hair, t.deep, 0.3) : hair; fur(e, [curve(P(lean(lowLeg)), true, 3)], col, { to: d, grad: [...on2(b, uf + dx * 0.6, 0.8 * k), ...on2(b, uf + dx * 0.8, 0.42 * k)], part, bulge: 0.6, detail: 0.7 }) }
    if (fine && kind === 'chestnut' && (hind || !away)) { const q = lowLeg.slice(4, 20), d = away ? mix(h.pale, t.dark, 0.45) : mix(h.pale, white, 0.4); fur(e, [curve(P(lean(q)), true, 3)], d, { to: mix(d, t.half, 0.45), grad: [...on2(b, uf + dx - S * F * 0.1, 0.3 * k), ...on2(b, uf + dx + S * F * 0.1, 0.2 * k)], part, bulge: 0.6, detail: 0.8 }) }
    const hf = hind ? [r + 0.315, 0.125 * k, r + 0.4, 0.005, r + 0.115, 0.005, r + 0.12, 0.11 * k] : [c - 0.18, 0.125 * k, c - 0.1, 0.005, c - 0.385, 0.005, c - 0.38, 0.11 * k], hoof = path(P(lean(hf))), hc = away ? t.deep : mix(t.deep, h.ink, 0.3)
    fur(e, [turnRight(hoof)], mix(hc, t.half, 0.25), { to: hc, grad: [...on2(b, uf + dx - S * F * 0.1, 0.12), ...on2(b, uf + dx + S * F * 0.14, 0)], bulge: 0.5, detail: 0.85 })
    if (fine && !away) for (const s of hind ? [[r + 0.0, 0.87 * k, r + 0.1, 0.8 * k, r + 0.12, 0.72 * k], [r + 0.21, 0.24 * k, r + 0.15, 0.215 * k, r + 0.09, 0.23 * k]] : [[c - 0.28, 0.8 * k, c - 0.36, 0.77 * k, c - 0.43, 0.8 * k], [c - 0.3, 0.665 * k, c - 0.36, 0.69 * k, c - 0.43, 0.665 * k], [c - 0.29, 0.24 * k, c - 0.35, 0.215 * k, c - 0.41, 0.23 * k]]) { const p = curve(P(lean(s)), false, 4); h.pen.own({ pts: p, press: weigh(p, (z) => 0.2 + 0.8 * Math.sin(Math.PI * clamp(z, 0.05, 0.95))), width: w * 0.5, color: h.ink, object: h.i, role: 'detail' }) }
    h.pen.over(form); h.pen.line(piece(form, (hind ? 3.1 : 2.3) / n, (hind ? n - 3.4 : n - 3.6) / n), w * (away ? 0.75 : 0.9), h.ink, false)
  }
  limb(true, true, sh + 0.34); limb(false, true, sf + 0.27)
  /* neck and trunk are one form */
  const W0: [number, number] = [c - 0.54, H + 0.03], T = uv(hd(0.2, 0.47)), Q = uv(hd(0.0, 0.03)), In = uv(hd(0.24, 0.2)), nl = Math.hypot(Q[0] - W0[0], Q[1] - W0[1]) || 1, nx = -(Q[1] - W0[1]) / nl, ny = (Q[0] - W0[0]) / nl, crest = (n: number, d: number): [number, number] => [lerp(W0[0], Q[0], n) + nx * d, lerp(W0[1], Q[1], n) + ny * d], C0: [number, number] = [c + 0.02, H - 0.48], gullet = (n: number, d: number): [number, number] => [lerp(T[0], C0[0], n) + nx * d, lerp(T[1], C0[1], n) + ny * d]
  const trunk = curve(P([r + 0.04, H - 0.26, r + 0.2, H - 0.08, r + 0.48, H - 0.005, lerp(r + 0.48, W0[0], 0.36), H - 0.06, lerp(r + 0.48, W0[0], 0.66), H - 0.085, ...W0, ...crest(0.36, 0.075), ...crest(0.72, 0.085), ...Q, ...In, ...T, ...gullet(0.34, 0.05), ...gullet(0.72, 0.01), ...C0, c + 0.05, H - 0.68, c - 0.06, H - 0.9, c - 0.42, H - 1.06, 0.02, H - 1.08, r + 0.78, H - 0.96, r + 0.5, H - 0.86, r + 0.14, H - 0.9, r - 0.02, H - 0.68, r - 0.03, H - 0.44]), true, 4)
  const on = (p: Path[], col: RGB, q: Fur = {}) => fur(e, p, col, { part: skin, bulge: 0.7, detail: 0.6, flow: { mode: 'angle', at: [F * 0.08], force: 0.75 }, ...q }), neckFlow: Flow = { mode: 'angle', at: [Math.atan2(-(Q[1] - W0[1]), (Q[0] - W0[0]) * F)], force: 0.8 }
  on([trunk], t.light, { to: under, grad: [...a0, ...a1] })
  if (fine) {
    // the neck, turned to the light above, in the shade of the head below
    on([curve(P([...W0, ...crest(0.36, 0.05), ...crest(0.72, 0.06), ...Q, ...In, ...T, ...gullet(0.34, 0.06), ...gullet(0.72, 0.03), c - 0.06, H - 0.4, c - 0.3, H - 0.3]), true, 4)], mix(t.light, tone(c - 0.3, H + 0.3), 0.4), { to: mix(t.half, t.dark, 0.35), grad: [...on2(b, ...crest(0.55, 0)), ...on2(b, ...gullet(0.5, -0.02))], flow: neckFlow })
    on([curve(P([...In, ...T, ...gullet(0.3, 0.05), ...gullet(0.55, 0.1), lerp(W0[0], In[0], 0.62), lerp(W0[1], In[1], 0.62)]), true, 4)], mix(t.dark, t.half, 0.35), { to: mix(t.half, t.dark, 0.2), grad: [...on2(b, ...T), ...on2(b, ...gullet(0.6, 0.12))], flow: neckFlow })
    // the shoulder: a broad mass that begins at the withers, so that nobody sees where
    on([curve(P([c - 0.62, H + 0.0, c - 0.3, H - 0.1, c - 0.04, H - 0.5, c - 0.12, H - 0.84, c - 0.5, H - 0.95, c - 0.74, H - 0.56]), true, 4)], mix(tone(c - 0.45, H - 0.05), t.light, 0.35), { to: mix(tone(c - 0.4, H - 0.85), t.dark, 0.1), grad: [...on2(b, c - 0.5, H - 0.08), ...on2(b, c - 0.42, H - 0.92)], bulge: 0.4, detail: 0.65, flow: { mode: 'angle', at: [Math.PI / 2 - F * 0.45], force: 0.7 } })
  }
  const line = h.pen.line(trunk, w, h.ink); h.pen.over(trunk, line)
  limb(false, false, sf); limb(true, false, sh)
  // where one muscle meets the next: neck and shoulder, shoulder and ribs, flank and haunch, and the parting of the thigh
  if (fine) for (const [s, z0] of [[[c - 0.3, H - 0.1, c - 0.16, H - 0.28, c - 0.09, H - 0.5], 0.4], [[c - 0.64, H - 0.42, c - 0.71, H - 0.62, c - 0.58, H - 0.88], 0.6], [[r + 0.88, H - 0.5, r + 0.88, H - 0.7, r + 0.76, H - 0.9], 0.55], [[r + 0.26, H - 0.7, r + 0.27, H - 0.86, r + 0.18, H - 1.02], 0.4]] as const) { const p = curve(P(s), false, 5); h.pen.own({ pts: p, press: weigh(p, (z) => 0.1 + 0.9 * Math.sin(Math.PI * clamp(z, 0.03, 0.97))), width: w * z0, color: mix(h.ink, t.dark, 0.35), object: h.i, role: 'detail' }) }
  /* mane: it lies along the neck, on the side toward us, and runs out at the withers */
  {
    const q = e.fork(7), n = 9, ax = (W0[0] - Q[0]) / nl, ay = (W0[1] - Q[1]) / nl, fx = -nx * 0.6 + ax * 0.72, fy = -ny * 0.6 + ay * 0.72 - 0.12, roots: number[] = [], hem: number[] = [], long: number[] = []
    for (let m = 0; m <= n; m++) { const z = m / n, len = 0.42 * (0.62 + 0.38 * Math.sin(Math.PI * clamp(z * 0.9 + 0.1, 0, 1))) * (1 - z ** 4 * 0.94) * (0.92 + 0.16 * q()), [x, y] = crest(lerp(1.0, -0.02, z), 0.085 * (1 - z ** 4) + 0.045 * Math.sin(Math.PI * z)); long.push(len); roots.push(x, y); hem.push(x + fx * len, y + fy * len) }
    const back: number[] = []; for (let m = hem.length - 2; m >= 0; m -= 2) back.push(hem[m]!, hem[m + 1]!)
    const form = turnRight(curve(P([...roots, ...back]), true, 3)), part = e.part(), flow: Flow = { mode: 'angle', at: [Math.atan2(-fy, fx * F)], force: 0.85 }, lock = (z: number, k: number): number[] => { const [x, y] = crest(lerp(1.0, -0.02, z), 0.075 * (1 - z ** 4) + 0.04 * Math.sin(Math.PI * z)), l = long[Math.round(z * n)]! * k; return P([x, y, x + fx * l * 0.45 - nx * 0.03, y + fy * l * 0.45 - ny * 0.03, x + fx * l + ax * 0.05, y + fy * l + ay * 0.05]) }
    fur(e, [form], hair, { to: hairDark, grad: [...on2(b, ...crest(0.55, 0.08)), ...on2(b, ...crest(0.45, -0.32))], part, bulge: 0.55, detail: 0.75, flow })
    if (fine) {
      fur(e, [0.12, 0.34, 0.56, 0.78].map((z) => strand(lock(z, 1.12), D * 0.042)), hairDark, { part, bulge: 0, detail: 0.85, flow }); fur(e, [0.02, 0.23, 0.45, 0.67].map((z) => strand(lock(z, 1.08), D * 0.042)), hairLight, { part, bulge: 0, detail: 0.85, flow })
      for (const z of [0.18, 0.4, 0.62, 0.84]) { const p = curve(lock(z, 1.05), false, 5); h.pen.own({ pts: p, press: weigh(p, (k) => 0.35 + 0.65 * Math.sin(Math.PI * clamp(k, 0.05, 0.95))), width: w * 0.55, color: h.ink, object: i, role: 'detail' }) }
    }
    // only the crest has a line; below, the hair lies on the neck
    h.pen.over(form); h.pen.line(curve(P(roots), false, 4), w * 0.8, h.ink, false)
  }
  /* head */
  if (front) steedFace(e, h, o, look!, front, { hair, hairDark, white: kind === 'chestnut' || kind === 'bay' })
  else {
  const ear = (d: number, away: boolean) => { const q = hds([0.02 + d, 0.04, -0.12 + d, -0.1, -0.27 + d * 1.1, -0.13]), form = turnRight(ribbon(curve(q, false, 5), (n) => A * 0.062 * (n < 0.45 ? lerp(0.7, 1, n / 0.45) : 1 - ((n - 0.45) / 0.55) ** 1.7 + 0.03))), col = away ? mix(t.half, t.dark, 0.6) : mix(t.light, t.half, 0.2); fur(e, [form], col, { to: mix(col, t.dark, 0.5), grad: [q[4]!, q[5]!, q[0]!, q[1]!], bulge: 0.6, detail: 0.8 }); h.pen.over(form); h.pen.line(form, w * 0.85, h.ink); if (!away && A > 34) fur(e, [turnRight(ribbon(curve(q, false, 5).slice(4, 20), (n) => A * 0.028 * Math.sin(Math.PI * clamp(n, 0.04, 0.96))))], mix(t.dark, t.deep, 0.3), { bulge: 0, detail: 0.9 }) }
  ear(0.13, true)
  const face = curve(hds([0.0, 0.0, 0.12, -0.055, 0.28, -0.055, 0.48, -0.012, 0.7, 0.03, 0.87, 0.06, 0.965, 0.11, 1.0, 0.19, 0.985, 0.28, 0.93, 0.345, 0.83, 0.345, 0.72, 0.325, 0.58, 0.355, 0.43, 0.43, 0.28, 0.475, 0.13, 0.44, 0.02, 0.28]), true, 4), fp = e.part(), hon = (p: Path[], col: RGB, q: Fur = {}) => fur(e, p, col, { part: fp, bulge: 0.65, detail: 0.7, flow: { mode: 'angle', at: [Math.atan2(sa, ca * F)], force: 0.75 }, ...q })
  const lit = S * F < 0 ? 1 : 0
  hon([face], lit ? t.light : mix(t.light, t.base, 0.4), { to: mix(t.half, t.dark, 0.25), grad: [...hd(0.4, -0.06), ...hd(0.5, 0.44)], detail: 0.5 }); h.pen.shape(face, w, h.ink)
  if (A > 14) {
    // jowl, the long bone of the nose, the soft muzzle
    hon([curve(hds([0.13, 0.2, 0.28, 0.12, 0.42, 0.19, 0.44, 0.34, 0.33, 0.45, 0.18, 0.43, 0.1, 0.33]), true, 4)], mix(t.light, t.base, 0.45), { to: mix(t.half, t.dark, 0.5), grad: [...hd(0.24, 0.14), ...hd(0.32, 0.46)], flow: { mode: 'angle', at: [Math.PI / 2 - F * 0.5], force: 0.65 } })
    hon([curve(hds([0.44, 0.22, 0.6, 0.16, 0.76, 0.18, 0.72, 0.27, 0.56, 0.31, 0.46, 0.34]), true, 4)], mix(t.half, t.dark, 0.25), { to: t.half, grad: [...hd(0.55, 0.32), ...hd(0.6, 0.16)] })
    const mz = kind === 'chestnut' ? mix(e.role('cheek'), h.pale, 0.55) : kind === 'grey' ? mix(t.dark, h.ink, 0.12) : mix(t.dark, t.deep, 0.25)
    hon([curve(hds([0.8, 0.09, 0.9, 0.075, 0.97, 0.12, 0.995, 0.19, 0.98, 0.28, 0.925, 0.335, 0.83, 0.335, 0.78, 0.25]), true, 4)], mix(mz, t.light, 0.2), { to: mz, grad: [...hd(0.84, 0.08), ...hd(0.95, 0.32)] })
    if (kind === 'chestnut' || (kind === 'bay' && fate < 0.2)) hon([curve(hds([0.1, -0.035, 0.2, -0.045, 0.34, -0.035, 0.55, 0.005, 0.8, 0.055, 0.78, 0.085, 0.5, 0.05, 0.26, 0.03, 0.14, 0.02]), true, 4)], mix(h.pale, white, 0.5), { to: mix(h.pale, t.half, 0.3), grad: [...hd(0.2, 0), ...hd(0.8, 0.08)], detail: 0.8 })
  }
  const dark = mix(t.deep, e.role('pupil'), 0.6), [ex, ey] = hd(0.3, 0.115)
  gem(e, h, { x: ex, y: ey, shut: strokes.some((q) => q.role === 'eye' && q.box.w > q.box.h * 4) ? -1 : 0 }, clamp(A * 0.056, 1.5, 26), 0.84, F * (turn * 0.45), F, mix(e.role('furShade'), e.role('iris'), 0.15), t.base)
  if (A > 12) {
    e.fill({ paths: [curve(hds([0.875, 0.125, 0.915, 0.105, 0.945, 0.135, 0.935, 0.18, 0.905, 0.17]), true, 4)], color: dark, mat: Material.object, detail: 1 })
    const p = curve(hds([0.985, 0.255, 0.93, 0.27, 0.86, 0.262, 0.8, 0.245]), false, 5); e.line({ pts: p, press: weigh(p, (n) => 1 - 0.6 * n), width: clamp(A * 0.018, 1.2, 4), color: dark, role: 'detail', object: i })
  }
  ear(0, false)
  // the forelock between the ears
  { const q = [strand(hds([-0.04, 0.0, 0.09, -0.07, 0.24, -0.065, 0.37, -0.02]), A * 0.05, 0.4), strand(hds([-0.02, 0.03, 0.09, -0.02, 0.18, -0.01, 0.27, 0.03]), A * 0.036, 0.4)]; fur(e, q, A < 130 ? mix(hair, t.base, 0.5) : hair, { to: A < 130 ? hair : hairDark, grad: [...hd(0, 0), ...hd(0.4, 0.08)], detail: 0.85, bulge: 0.4, flow: { mode: 'angle', at: [Math.atan2(sa, ca * F)], force: 0.85 } }) }
  }
  h.pen.draw(e, i)
  const zone = box([...(front ? [front.x - front.ax * 1.6, front.y - front.ay * 1.4, front.x + front.ax * 1.6, front.y + front.ay] : []), ...P([r - 0.3, 0, c + 0.1, H]), px, py, ...hd(1, 0.2), ...R.high, ...R.far, ...(R.tail ?? [px, py])])
  extras(e, o, h, strokes, new Set(look ? [...hairy, look.ring.s, ...look.inside] : hairy), zone, frame(px, py, A * 0.5, A * 0.5), HORSE)
}
/** A horse's head from the front: a long wedge, the eyes at its sides, a soft muzzle. */
function steedFace(e: Easel, h: Hide, o: SceneObject, look: Gaze, f: Frame, c: { hair: RGB; hairDark: RGB; white: boolean }) {
  const { t, S, im } = h, R = f.ax, w = clamp(R * 0.06, 1.6, 6), part = e.part(), pt = (u: number, v: number) => at(f, u, v), m = marksOf(o, look.inside, look.f), dark = mix(t.deep, e.role('pupil'), 0.6), on = (p: Path[], col: RGB, q: Fur = {}) => fur(e, p, col, { part, bulge: 0.65, detail: 0.7, flow: { mode: 'angle', at: [Math.PI / 2], force: 0.7 }, ...q })
  for (const s of [S, -S]) { const away = s === S, q = frame(...pt(s * 0.52, -1.1), R * 0.24, f.ay * 0.27, s * 0.22), form = blob(q, [-0.7, 0.95, -0.95, 0.2, -0.6, -0.5, 0.05, -1.05, 0.62, -0.4, 0.92, 0.25, 0.7, 0.95], 4), col = away ? mix(t.light, t.half, 0.7) : t.light; fur(e, [form], col, { to: mix(col, t.dark, 0.5), grad: [...at(q, 0, -1), ...at(q, 0, 1)], part: e.part(), bulge: 0.6, detail: 0.8 }); h.pen.shape(form, w * 0.85, h.ink); if (R > 10) fur(e, [blob(q, [-0.4, 0.8, -0.55, 0.1, 0.04, -0.72, 0.52, 0.15, 0.4, 0.8], 4)], mix(t.dark, t.deep, 0.2), { bulge: 0, detail: 0.85 }) }
  const face = blob(f, [0, -1, 0.4, -0.97, 0.72, -0.8, 0.9, -0.5, 0.84, -0.22, 0.64, 0.12, 0.52, 0.42, 0.56, 0.66, 0.58, 0.84, 0.36, 0.99, 0, 1.03, -0.36, 0.99, -0.58, 0.84, -0.56, 0.66, -0.52, 0.42, -0.64, 0.12, -0.84, -0.22, -0.9, -0.5, -0.72, -0.8, -0.4, -0.97], 4)
  on([face], t.light, { to: mix(t.half, t.dark, 0.25), grad: [...pt(-S * 0.5, -0.8), ...pt(S * 0.8, 0.5)], detail: 0.5 }); h.pen.shape(face, w, h.ink)
  if (R > 9) {
    on([blob(f, [S * 0.34, -0.7, S * 0.8, -0.58, S * 0.78, -0.2, S * 0.56, 0.2, S * 0.44, 0.5, S * 0.34, 0.1], 4)], mix(t.half, t.dark, 0.1), { to: t.dark, grad: [...pt(S * 0.3, 0), ...pt(S * 0.85, 0)] })
    const muzzle = mix(t.dark, t.deep, 0.15); on([blob(f, [0, 0.52, 0.36, 0.56, 0.54, 0.68, 0.55, 0.84, 0.34, 0.97, 0, 1.0, -0.34, 0.97, -0.55, 0.84, -0.54, 0.68, -0.36, 0.56], 4)], mix(muzzle, t.half, 0.35), { to: muzzle, grad: [...pt(0, 0.52), ...pt(0, 1)] })
    if (c.white && im > 0.35) on([blob(f, [0, -0.62, 0.16, -0.4, 0.1, -0.05, 0.13, 0.4, 0, 0.56, -0.13, 0.4, -0.1, -0.05, -0.16, -0.4], 4)], mix(h.pale, e.role('eyeWhite'), 0.5), { to: mix(h.pale, t.half, 0.3), grad: [...pt(0, -0.6), ...pt(0, 0.5)], bulge: 0.3 })
    fur(e, [-1, 1].map((s) => blob(frame(...pt(s * 0.3, 0.72), R * 0.1, f.ay * 0.06, s * 0.5), [-0.9, 0.2, -0.2, -0.9, 0.8, -0.6, 0.9, 0.4, 0, 0.9], 3)), dark, { bulge: 0, detail: 1 })
  }
  // the mouth as it was drawn; without a drawing a short quiet line
  const smile = m.lips ? clamp(m.lips.smile, -0.4, 0.6) : 0, mouth = sweep(f, [-0.34, 0.88 - smile * 0.09, 0, 0.89 + smile * 0.07, 0.34, 0.88 - smile * 0.09], 6); e.line({ pts: mouth, press: weigh(mouth, (k) => 0.3 + 0.7 * Math.sin(Math.PI * k)), width: clamp(R * 0.06, 1.2, 4), color: dark, role: 'detail', object: h.i })
  const eyes = eyesOf(m, f, 0.62, -0.38, im), sizes = eyes.filter((q) => q.drawn && q.w && !q.shut).map((q) => Math.max(q.w, q.h * 0.75)), size = clamp(sizes.length ? sizes.reduce((a, z) => a + z, 0) / sizes.length : R * 0.13, R * 0.12, R * 0.2)
  eyes.forEach((q, k) => { const s = k ? 1 : -1, [u, v] = into(f, q.x, q.y), [x, y] = pt(s * clamp(Math.abs(u), 0.5, 0.66), clamp(v, -0.5, -0.2)); gem(e, h, { ...q, x, y }, size, 0.9, s * 0.35, s, mix(e.role('furShade'), e.role('iris'), 0.15), t.base) })
  // the forelock falls between the ears
  fur(e, [[-0.18, 0.5, 0.05], [0.16, 0.42, 0.045], [0, 0.62, 0.06]].map(([u, l, z]) => strand([...pt(u! * 0.4, -1.04), ...pt(u! * 0.8, -0.86), ...pt(u! * 1.1, -1.0 + l! * 0.7), ...pt(u! * 0.9, -1.0 + l!)], f.ay * z!, 0.4)), c.hair, { to: c.hairDark, grad: [...pt(0, -1), ...pt(0, -0.4)], bulge: 0.4, detail: 0.85, flow: { mode: 'angle', at: [Math.PI / 2], force: 0.85 } })
}
const HORSE = [...SMALL, 'neck', 'mane', 'hoof', 'nostril']
export const mixTo = (a: RGB, b: RGB, k: number): RGB => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)]
