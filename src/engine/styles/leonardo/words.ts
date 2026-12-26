/**
 * Writing on the two papers. A name is what many people put on a blank sheet first. He draws large letters as the masons
 * of Florence cut them: no serifs, full where the stroke comes down and thin where it goes up, the ends a little wider,
 * between ruled lines and round a compass circle. Small ones he writes with a broad quill. Beside them the same word
 * stands once more, small and from right to left, as he wrote himself.
 */
import { Material as M, type Box, type CleanStroke, type Fill, type Path, type RGB, type Scene } from '../../types.ts'
import { clamp, contour, drift, ease, hash, lerp, type Nib, RAD, Run, rounded, runs, small, stroke, unit } from './hand.ts'
import { compass, rule, type Vec } from './nature.ts'
import type { Room } from './notes.ts'
import { steamOf } from './steam.ts'
import { GALL, type Ink, Mask, packed, sign } from './quill.ts'
import { boxOf, type Hand } from './sheet.ts'

/** Lower letters than this are written, higher ones are drawn. */
const LOW = 72
/** The edge of the quill lies like this, so what comes down is full and what goes up is thin. */
const NIB = 0.7

/** One stroke of a letter between two corners, with its breadth at every place. */
interface Band { of: CleanStroke; ring: boolean; n: number; x: Float32Array; y: Float32Array; fx: Float32Array; fy: Float32Array; nx: Float32Array; ny: Float32Array; w: Float32Array; s: Float32Array }
export interface Word {
  /** the numbers of its strokes' objects, and of those of the lines under it */ objects: Set<number>; beneath: Set<number>
  bands: Band[]; dots: { x: number; y: number; color: RGB }[]; under: CleanStroke[]
  box: Box; /** height of its tallest letter, breadth of a stroke */ H: number; W: number
  /** where it stands, how high its small and its tall letters go, and how much the line falls per unit */ base: number; mid: number; cap: number; slope: number
  sig: number; /** what the lines under it are painted with */ hue: RGB | null
  /** lines that spell nothing, but are made the same way */ loose: boolean
}

const known = new WeakMap<Scene, Word[]>()
export function wordsOf(scene: Scene): Word[] {
  let all = known.get(scene); if (all) return all
  const by = new Map<number, number[]>()
  scene.objects.forEach((o, i) => { const n = o.parts.word?.[0]; if (n !== undefined) by.set(n, [...(by.get(n) ?? []), i]) })
  known.set(scene, (all = [...by.values()].map((of) => wordOf(scene, of, false))))
  return all
}
const reach = (p: ArrayLike<number>) => { let l = 0; for (let k = 2; k < p.length; k += 2) l += Math.hypot(p[k]! - p[k - 2]!, p[k + 1]! - p[k - 1]!); return l }

function wordOf(scene: Scene, of: number[], loose: boolean): Word {
  const own = of.flatMap((i) => scene.objects[i]!.strokes.map((k) => scene.strokes[k]!)), H = Math.max(6, ...own.map((t) => (loose ? Math.max(t.box.h, 0.7 * Math.hypot(t.box.w, t.box.h)) : t.box.h))), dots: Word['dots'] = [], lines = own.filter((t) => { if (reach(t.pts) > Math.max(7, H * 0.13)) return true; if (H < LOW) dots.push({ x: t.box.x + t.box.w / 2, y: t.box.y + t.box.h / 2, color: t.color }); return false })
  const box = boxOf(own.map((t) => t.pts)), len = lines.reduce((s, t) => s + reach(t.pts), 0), low = H < LOW, room = (0.34 * Math.max(box.w, 40) * Math.max(box.h, 40)) / Math.max(1, len), W = low ? clamp(Math.min(H * 0.125, room), 1.8, 9) : clamp(Math.min(H * 0.145, room), 5, 30)
  const bands = lines.flatMap((t) => bandsOf(t, W))
  // the dot of a drawn letter is the lozenge a broad quill leaves when it is only set down
  if (!low) for (const t of own) if (!lines.includes(t)) bands.push(set(t, W))
  // where the letters stand and how high they go: the middle of what every one of them says, so that a tail counts for little
  const cell = Math.max(8, H * 0.42), feet: Vec[] = [], tops: number[] = []
  for (let x = box.x; x < box.x + box.w; x += cell) { let a = Infinity, b = -Infinity, at = x; for (const q of bands) for (let k = 0; k < q.n; k++) if (q.x[k]! >= x && q.x[k]! < x + cell) { if (q.y[k]! > b) { b = q.y[k]!; at = q.x[k]! } a = Math.min(a, q.y[k]!) } if (b > box.y + box.h * 0.45) { feet.push([at, b]); tops.push(a) } }
  const falls: number[] = []; for (let i = 0; i < feet.length; i++) for (let j = i + 1; j < feet.length; j++) if (feet[j]![0] - feet[i]![0] > cell) falls.push((feet[j]![1] - feet[i]![1]) / (feet[j]![0] - feet[i]![0]))
  const slope = falls.length > 2 ? clamp(middle(falls), -0.12, 0.12) : 0, cx = box.x + box.w / 2, base = feet.length ? middle(feet.map(([x, y]) => y - slope * (x - cx))) : box.y + box.h
  // a stroke right under the word belongs to it
  const beneath = new Set<number>(), under: CleanStroke[] = []
  scene.objects.forEach((o, i) => {
    if (o.kind !== 'line' || o.parts.word || o.strokes.length !== 1 || of.includes(i)) return
    const t = scene.strokes[o.strokes[0]!]!, b = t.box, over = Math.min(b.x + b.w, box.x + box.w) - Math.max(b.x, box.x)
    if (t.thin && !t.closed && b.w > 0.35 * box.w && b.h < 0.36 * b.w && b.h < H && over > 0.5 * Math.min(b.w, box.w) && b.y > base - 0.12 * H && b.y < box.y + box.h + 0.7 * H) { beneath.add(i); under.push(t) }
  })
  return { objects: new Set(of), beneath, bands, dots, under, box, H, W, base, mid: middle(tops), cap: box.y, slope, sig: hash(sign(own.map((t) => t.pts)), sign(own.map((t) => t.raw)), sign(under.map((t) => t.pts)), ...own.map((t) => packed(t.color)), H * 4, W * 16), hue: null, loose }
}
const middle = (a: number[]) => { const b = [...a].sort((p, q) => p - q); return b.length ? (b[(b.length - 1) >> 1]! + b[b.length >> 1]!) / 2 : 0 }

export function bandsOf(t: CleanStroke, W: number): Band[] {
  const all = runs(t.pts, t.closed, t.raw).map(rounded), ring = t.closed && all.length === 1, step = clamp(W * 0.2, 1.4, 4.5)
  const way = (r: Run, s: number): Vec => { r.at(s); return [r.tx, r.ty] }, turn = (a: Vec, b: Vec) => Math.acos(clamp(a[0] * b[0] + a[1] * b[1], -1, 1))
  return all.map((r, i) => {
    const L = r.L, before = i ? all[i - 1] : t.closed && !ring ? all.at(-1) : undefined, after = all[i + 1] ?? (t.closed && !ring ? all[0] : undefined)
    // round a corner both strokes run on until their edges meet, as a mason cuts it
    const past = (q: number) => Math.min(0.55, 0.5 * Math.tan(Math.min(1.5, q / 2))) * W * 0.8, a = before ? -past(turn(way(before, before.L), way(r, 0))) : 0, b = after ? L + past(turn(way(r, L), way(after, 0))) : L
    const n = Math.min(900, Math.max(4, Math.ceil((b - a) / step) + 1)), z = (): Float32Array => new Float32Array(n), q: Band = { of: t, ring, n, x: z(), y: z(), fx: z(), fy: z(), nx: z(), ny: z(), w: z(), s: z() }
    for (let k = 0; k < n; k++) { r.at(a + ((b - a) * k) / (n - 1)); q.x[k] = r.px; q.y[k] = r.py; q.fx[k] = r.qx; q.fy[k] = r.qy; q.s[k] = ((b - a) * k) / (n - 1) }
    const at = (k: number) => (ring ? (k + n - 1) % (n - 1) : clamp(k, 0, n - 1))
    for (let round = 0; round < 3; round++) for (const v of [q.x, q.y]) { const was = v.slice(); for (let k = ring ? 0 : 1; k < (ring ? n : n - 1); k++) v[k] = was[k]! * 0.5 + (was[at(k - 1)]! + was[at(k + 1)]!) * 0.25 }
    const straight = Math.hypot(q.x[n - 1]! - q.x[0]!, q.y[n - 1]! - q.y[0]!) > 0.955 * (b - a) && b - a > W * 1.6
    for (let k = 0; k < n; k++) {
      const c = at(k - 2), d = at(k + 2), dx = q.x[d]! - q.x[c]!, dy = q.y[d]! - q.y[c]!, m = Math.hypot(dx, dy) || 1, end = Math.min(before ? Infinity : q.s[k]!, after ? Infinity : b - a - q.s[k]!)
      q.nx[k] = dy / m; q.ny[k] = -dx / m
      q.w[k] = W * Math.max(0.40, 0.30 + 0.78 * Math.abs(Math.sin(Math.atan2(dy, dx) + NIB))) * (ring ? 1 : straight ? 1 + 0.34 * (1 - ease(0, W * 1.25, end)) : lerp(0.66, 1, ease(0, W * 1.3, end)))
    }
    for (let round = 0; round < 2; round++) { const was = q.w.slice(); for (let k = 0; k < n; k++) q.w[k] = (was[at(k - 1)]! + 2 * was[k]! + was[at(k + 1)]!) / 4 }
    return q
  })
}

function set(t: CleanStroke, W: number): Band {
  const n = 7, z = (): Float32Array => new Float32Array(n), q: Band = { of: t, ring: false, n, x: z(), y: z(), fx: z(), fy: z(), nx: z(), ny: z(), w: z(), s: z() }, dx = Math.cos(NIB), dy = Math.sin(NIB), l = W * 0.92, cx = t.box.x + t.box.w / 2, cy = t.box.y + t.box.h / 2
  for (let k = 0; k < n; k++) { const s = (k / (n - 1) - 0.5) * l; q.x[k] = q.fx[k] = cx + dx * s; q.y[k] = q.fy[k] = cy + dy * s; q.nx[k] = dy; q.ny[k] = -dx; q.w[k] = W * 0.92; q.s[k] = s + l / 2 }
  return q
}

/** Both edges of a stroke as one outline. */
export const bodyOf = (q: Band): Path => { const out = new Float32Array(q.n * 4); for (let k = 0; k < q.n; k++) { const h = q.w[k]! / 2, j = 2 * q.n - 1 - k; out[k * 2] = q.x[k]! + q.nx[k]! * h; out[k * 2 + 1] = q.y[k]! + q.ny[k]! * h; out[j * 2] = q.x[k]! - q.nx[k]! * h; out[j * 2 + 1] = q.y[k]! - q.ny[k]! * h } return out as Path }

/** The pieces the builders made of the letters, in his hand: null for those that go, a copy for those that change. */
export function lettered(scene: Scene, fills: readonly Fill[]): Map<Fill, Fill | null> {
  const out = new Map<Fill, Fill | null>(), all = wordsOf(scene), spelt = new Set([...all.flatMap((w) => [...w.objects, ...w.beneath]), ...steamOf(scene).objects])
  // other lines are laid like letters by the builders as well: they get the same strokes, if each of them can be found again
  const like = fills.filter((f) => f.mat === M.object && f.bulge === 0.5 && f.detail === 0.75 && f.flow?.mode === 'contour' && f.flow.force === 0.95 && f.object !== undefined && !spelt.has(f.object))
  for (const i of new Set(like.map((f) => f.object!))) {
    const found = new Set<number>(), its = fills.filter((f) => f.object === i && f.mat === M.object), paths = like.filter((f) => f.object === i).flatMap((f) => f.paths), beads = its.filter((f) => f.bulge === 0.8 && f.flow?.mode === 'swirl').flatMap((f) => f.paths)
    for (const p of paths) { const b = boxOf([p]), at = scene.objects.findIndex((o, j) => !spelt.has(j) && !found.has(j) && o.strokes.length === 1 && (o.kind === 'line' || o.kind === 'form') && Math.hypot(o.box.x + o.box.w / 2 - b.x - b.w / 2, o.box.y + o.box.h / 2 - b.y - b.h / 2) < 12 && Math.abs(o.box.w - b.w) + Math.abs(o.box.h - b.h) < 84); if (at >= 0) found.add(at) }
    for (const p of beads) { const b = boxOf([p]), at = scene.objects.findIndex((o, j) => !spelt.has(j) && !found.has(j) && o.strokes.length === 1 && Math.hypot(o.box.x + o.box.w / 2 - b.x - b.w / 2, o.box.y + o.box.h / 2 - b.y - b.h / 2) < b.w); if (at >= 0) found.add(at) }
    // a flourish under them says that they stand in a row, as writing does
    const foot = Math.max(...paths.map((p) => { const b = boxOf([p]); return b.y + b.h })), row = its.some((f) => f.bulge === 0.4 && boxOf(f.paths).y > foot - 4)
    if (found.size === paths.length + beads.length && found.has(i)) { const w = wordOf(scene, [...found].sort((a, b) => a - b), !row); all.push(w); for (const j of [...w.objects, ...w.beneath]) spelt.add(j) }
  }
  // and so are single lines, which would be spindles otherwise
  const alone = scene.objects.flatMap((o, i) => { if (o.kind !== 'line' || o.strokes.length !== 1 || spelt.has(i)) return []; const its = fills.filter((f) => f.object === i && f.mat !== M.shadow); return its.length && its.every((f) => f.mat === M.object && f.flow?.mode === 'angle') && its.some((f) => !f.bulge) ? [i] : [] })
  if (alone.length) { const w = wordOf(scene, alone, true); w.beneath.clear(); w.under.length = 0; all.push(w) }
  for (const w of all) {
    const mine = fills.filter((f) => f.object !== undefined && (w.objects.has(f.object) || w.beneath.has(f.object))), bodies = mine.filter((f) => f.mat === M.object && (f.bulge === 0.5 || (w.loose && !f.bulge)) && w.objects.has(f.object!)), to = new Map<Fill, Path[]>(bodies.map((f) => [f, []]))
    for (const f of mine) { out.set(f, null); if (f.mat === M.object && w.beneath.has(f.object!)) w.hue = f.color }
    if (!bodies.length) continue
    // letters of one colour are one piece, and each of its outlines lies where its stroke lies
    const spots = bodies.flatMap((f) => f.paths.map((p) => { const b = boxOf([p]); return { f, x: b.x + b.w / 2, y: b.y + b.h / 2 } }))
    for (const q of w.bands) { const b = q.of.box, x = b.x + b.w / 2, y = b.y + b.h / 2, s = spots.reduce((u, v) => (Math.hypot(v.x - x, v.y - y) < Math.hypot(u.x - x, u.y - y) ? v : u)); to.get(s.f)!.push(bodyOf(q)) }
    for (const [f, paths] of to) out.set(f, paths.length ? { ...f, paths, evenOdd: false, bulge: 0.5 } : null)
  }
  return out
}

/** Which places of the word are covered by another stroke of it, or by a later stretch of the same one that passes over. */
function cover(w: Word) {
  const G = Math.max(6, w.W * 0.7), at = (x: number, y: number) => Math.floor(x / G) * 4096 + Math.floor(y / G), cells = new Map<number, number[]>()
  w.bands.forEach((q, b) => { for (let k = 0; k < q.n; k++) { const c = at(q.x[k]!, q.y[k]!), l = cells.get(c); if (l) l.push(b, k); else cells.set(c, [b, k]) } })
  return (b: number, k: number, x: number, y: number): boolean => {
    const own = w.bands[b]!, s = own.s[k]!, L = own.s[own.n - 1]!
    for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) {
      const l = cells.get(at(x + i * G, y + j * G)); if (!l) continue
      for (let m = 0; m < l.length; m += 2) {
        const q = w.bands[l[m]!]!, h = l[m + 1]!, dx = x - q.x[h]!, dy = y - q.y[h]!, r = q.w[h]! * 0.47
        if (dx * dx + dy * dy > r * r) continue
        if (q === own) { let d = Math.abs(q.s[h]! - s); if (own.ring) d = Math.min(d, L - d); if (d < w.W * 1.25 || (d > w.W * 5 && q.s[h]! < s)) continue }
        // a stroke ends square, it does not reach beyond its end
        else if (!q.ring && (h < 2 || h > q.n - 3) && (h < 2 ? -1 : 1) * (dy * q.nx[h]! - dx * q.ny[h]!) > 0.5) continue
        return true
      }
    }
    return false
  }
}

export interface Desk { ink: Ink; light: Vec; hand: Hand; seed: number }

/** The word itself. */
export function inscribe({ ink, light, hand, seed }: Desk, w: Word) {
  const metal = !!hand.metal, low = w.H < LOW, s0 = hash(seed, w.box.x / 9, w.box.y / 9), hidden = cover(w)
  for (const [i, t] of w.under.entries()) swash(ink, t, w.hue ?? t.color, clamp(w.H * 0.017, 1.1, 3.2), hand, hash(s0, 71, i))
  for (const [i, d] of w.dots.entries()) blob(ink, d.x, d.y, Math.max(low ? 1.6 : 2.6, w.W * (low ? 0.62 : 0.52)), hash(s0, 72, i), metal)
  if (low) { for (const [b, q] of w.bands.entries()) written(ink, q, metal, hash(s0, 73, b)); return }
  const firm = hand.firm * (metal ? 1.05 : 0.86), load = hand.load * (metal ? 1.35 : 1)
  for (const [b, q] of w.bands.entries()) {
    const seen: [Uint8Array, Uint8Array] = [new Uint8Array(q.n), new Uint8Array(q.n)], sb = hash(s0, 74, b)
    for (const [e, side] of [1, -1].entries()) {
      let r = new Run(), whole = true
      const lay = (closed: boolean) => { if (r.x.length > 2 && r.L > 3) contour(ink, [r], closed, { w: firm, load, seed: hash(sb, e, r.x[0]! / 6), mask: () => Mask.all, out: side, light, search: 0, stray: 1.6, over: 2.4 }); r = new Run() }
      for (let k = 0; k < q.n; k++) {
        const h = (q.w[k]! / 2) * side, x = q.x[k]! + q.nx[k]! * h, y = q.y[k]! + q.ny[k]! * h, j = Math.min(q.n - 1, k + 1), i = Math.max(0, j - 1), g = (q.w[j]! / 2) * side, f = (q.w[i]! / 2) * side
        // on the inside of a tight bend an edge would run backwards
        const back = (q.x[j]! + q.nx[j]! * g - q.x[i]! - q.nx[i]! * f) * -q.ny[k]! + (q.y[j]! + q.ny[j]! * g - q.y[i]! - q.ny[i]! * f) * q.nx[k]! < 0
        if (back || hidden(b, k, x, y)) { whole = false; lay(false); continue }
        seen[e]![k] = 1
        r.push(x, y, q.fx[k]! + q.nx[k]! * h, q.fy[k]! + q.ny[k]! * h)
      }
      lay(q.ring && whole)
    }
    // the two ends, cut square
    if (!q.ring) for (const [e, k] of [0, q.n - 1].entries()) {
      let r = new Run(); const h = q.w[k]! / 2, lay = () => { if (r.L > 2) stroke(ink, r, -1, r.L + 1.5, { w: firm * 0.9, load, color: GALL, mask: Mask.all, seed: hash(sb, 5, e) }, undefined, [2, 3], 3); r = new Run() }
      for (let j = -5; j <= 5; j++) { const x = q.x[k]! + (q.nx[k]! * h * j) / 5, y = q.y[k]! + (q.ny[k]! * h * j) / 5; if (hidden(b, k, x, y)) lay(); else r.push(x, y, q.fx[k]! + (q.nx[k]! * h * j) / 5, q.fy[k]! + (q.ny[k]! * h * j) / 5) }
      lay()
    }
    if (metal) deepen(ink, b, q, hidden, light, sb)
    if (!hand.full) shade(ink, w, b, q, hidden, seen, { light, hand, metal, seed: sb })
  }
  if (!hand.full && !w.loose) ruled(ink, w, hand, s0)
}

/** The side of a stroke that turns from the light, and what it throws on the paper. */
function shade(ink: Ink, w: Word, b: number, q: Band, hidden: ReturnType<typeof cover>, seen: [Uint8Array, Uint8Array], o: { light: Vec; hand: Hand; metal: boolean; seed: number }) {
  const { light: [lx, ly], hand, metal, seed } = o, L = q.s[q.n - 1]!, slant: Vec = [Math.cos(hand.angle * RAD), Math.sin(hand.angle * RAD)]
  // pitch, how far across, tone at the edge
  const layers: readonly (readonly [number, number, number])[] = metal ? [[2.9, 0.98, 0.86], [2.7, 0.72, 0.95], [2.5, 0.46, 1.0]] : [[3.5, 0.80, 0.92], [4.2, 0.42, 0.9]]
  for (const [n, [pitch, far, tone]] of layers.entries()) for (let s = pitch * unit(seed, n); s < L; s += pitch * (0.8 + 0.4 * unit(seed, n, s))) {
    const k = clamp(Math.round((s / L) * (q.n - 1)), 0, q.n - 1), out = q.nx[k]! * lx + q.ny[k]! * ly > 0 ? -1 : 1, X = q.nx[k]! * out, Y = q.ny[k]! * out, dark = -(X * lx + Y * ly), half = q.w[k]! / 2
    if (dark < 0.10 + 0.16 * n) continue
    // across the stroke, but still a little the way he hatches everything
    const flip = slant[0] * X + slant[1] * Y > 0 ? -1 : 1, dx = -X * 0.72 + slant[0] * flip * 0.7, dy = -Y * 0.72 + slant[1] * flip * 0.7, m = Math.hypot(dx, dy) || 1, deep = Math.max(0.42, -(dx * X + dy * Y) / m), l = (2 * half * far * lerp(0.55, 1, dark) * (0.84 + 0.3 * unit(seed, n, s, 1))) / deep, ax = q.x[k]! + X * half * 0.97, ay = q.y[k]! + Y * half * 0.97
    if (hidden(b, k, ax, ay) || l < 2) continue
    ink.hatch(ax, ay, ax + (dx / m) * l, ay + (dy / m) * l, tone * lerp(0.6, 1, dark), 0.16, 0, 0.05, small(hash(seed, n, s * 8)), GALL, Mask.all, hand.hatch * (metal ? 1 : 0.86))
  }
  // the letters stand up from the sheet
  const gap = metal ? 4.4 : 5.2
  for (let s = gap * unit(seed, 8); s < L; s += gap * (0.75 + 0.5 * unit(seed, 9, s))) {
    const k = clamp(Math.round((s / L) * (q.n - 1)), 0, q.n - 1), out = q.nx[k]! * lx + q.ny[k]! * ly > 0 ? -1 : 1, X = q.nx[k]! * out, Y = q.ny[k]! * out, dark = -(X * lx + Y * ly), h = q.w[k]! / 2
    if (dark < 0.30 || !seen[out > 0 ? 0 : 1]![k]) continue
    const ax = q.x[k]! + X * (h + 1.6), ay = q.y[k]! + Y * (h + 1.6), l = w.W * lerp(0.35, 1.05, dark * drift(s / 34, seed)) * (0.8 + 0.4 * unit(seed, 10, s)), dx = -lx * 0.55 + Math.sign(X || 1) * slant[0] * 0.6, dy = -ly * 0.55 + slant[1] * 0.35, m = Math.hypot(dx, dy) || 1
    ink.hatch(ax, ay, ax + (dx / m) * l, ay + (dy / m) * l, 0.60 * dark, 0.04, 0, 0, small(hash(seed, 11, s * 8)), GALL, Mask.open, hand.hatch * 0.8)
  }
}

/** Long strokes of the metal point side by side, from the edge in the shade to beyond the middle: that is as dark as it gets. */
function deepen(ink: Ink, b: number, q: Band, hidden: ReturnType<typeof cover>, light: Vec, seed: number) {
  const most = Math.max(...q.w), many = Math.max(3, Math.ceil((most * 0.72) / 1.5))
  for (let j = 0; j < many; j++) {
    const far = ((j + 0.35 + 0.3 * unit(seed, 40, j)) / many) * 0.74; let c = 0
    const flush = () => { if (c >= 18) ink.line(buf, c / 6, small(hash(seed, 41, j)), GALL, Mask.all, 0); c = 0 }
    for (let k = 0; k < q.n && c < buf.length; k++) {
      const face = q.nx[k]! * light[0] + q.ny[k]! * light[1], out = face > 0 ? -1 : 1, h = q.w[k]! * (0.5 - far) * out + (drift(k / 11, seed + j) - 0.5) * 0.8, x = q.x[k]! + q.nx[k]! * h, y = q.y[k]! + q.ny[k]! * h, dark = Math.abs(face)
      // where the stroke turns so that neither side is in the shade, the point is lifted
      if (dark < 0.12 || hidden(b, k, x, y)) { flush(); continue }
      buf[c] = x; buf[c + 1] = y; buf[c + 2] = q.fx[k]! + q.nx[k]! * h; buf[c + 3] = q.fy[k]! + q.ny[k]! * h; buf[c + 4] = 1.05; buf[c + 5] = lerp(2.5, 0.7, far / 0.74) * ease(0.12, 0.45, dark) * (0.86 + 0.28 * drift(k / 23, seed + 5 * j)); c += 6
    }
    flush()
  }
}

/** The ruled lines a word stands between, and the circle that goes with a round letter. */
function ruled(ink: Ink, w: Word, hand: Hand, seed: number) {
  const nib = (n: number, k = 1): Nib => ({ w: hand.firm * 0.34, load: (hand.metal ? 1.15 : 0.62) * k, color: GALL, mask: Mask.open, seed: hash(seed, 80, n) }), cx = w.box.x + w.box.w / 2, rise = w.base - w.cap
  const level = (y: number, n: number, k = 1) => { const a = w.box.x - lerp(16, 44, unit(seed, 81, n)), b = w.box.x + w.box.w + lerp(18, 60, unit(seed, 82, n)); rule(ink, a, y + w.slope * (a - cx), b, y + w.slope * (b - cx), nib(n, k), 4) }
  level(w.base + w.W * 0.5, 1); level(w.cap - w.W * 0.5, 2, 0.8)
  if (w.mid - w.cap > 0.22 * rise && w.base - w.mid > 0.3 * rise) level(w.mid - w.W * 0.5, 3, 0.7)
  let rounds = 0
  for (const q of w.bands) {
    const b = q.of.box, r = (b.w + b.h) / 4 + w.W * 0.52
    if (!q.ring || rounds > 1 || b.w > b.h * 1.3 || b.h > b.w * 1.3 || r < 30) continue
    const x = b.x + b.w / 2, y = b.y + b.h / 2, n = 10 + rounds++
    compass(ink, x, y, r + 1.5, nib(n), 0.6 + unit(seed, n) * 4); rule(ink, x - r, y, x + r, y, nib(n + 4, 0.8), 9); rule(ink, x, y - r, x, y + r, nib(n + 8, 0.8), 9)
  }
}

const buf = new Float32Array(6 * 1024)
/** A small letter, written: one stroke of a broad quill, or some of the metal point side by side. */
function written(ink: Ink, q: Band, metal: boolean, seed: number) {
  const n = Math.min(1024, q.n), most = Math.max(...q.w), many = metal ? Math.max(2, Math.ceil(most / 1.25)) : 1
  for (let j = 0; j < many; j++) {
    const across = many > 1 ? j / (many - 1) - 0.5 : 0
    for (let k = 0; k < n; k++) {
      const c = k * 6, d = across * Math.max(0, q.w[k]! - 1.1) + (metal ? (drift(k / 9, seed + j) - 0.5) * 0.7 : 0), t = k / (n - 1)
      buf[c] = q.x[k]! + q.nx[k]! * d; buf[c + 1] = q.y[k]! + q.ny[k]! * d; buf[c + 2] = q.fx[k]! + q.nx[k]! * d; buf[c + 3] = q.fy[k]! + q.ny[k]! * d
      buf[c + 4] = metal ? 1.15 : Math.max(0.9, q.w[k]! * 0.5 * (0.9 + 0.2 * drift(k / 14, seed))); buf[c + 5] = metal ? 2.7 : 1.5 + 0.5 * t
    }
    ink.line(buf, n, small(seed + j), GALL, Mask.all, metal ? 0 : 0.03)
  }
}
function blob(ink: Ink, x: number, y: number, r: number, seed: number, metal: boolean) {
  for (let j = 0; j < (metal ? 4 : 2); j++) { for (let i = 0; i < 3; i++) { const a = unit(seed, j) * 6.3; buf[i * 6] = buf[i * 6 + 2] = x + Math.cos(a) * (i - 1) * r * 0.5; buf[i * 6 + 1] = buf[i * 6 + 3] = y + Math.sin(a) * (i - 1) * r * 0.5; buf[i * 6 + 4] = r * (metal ? 0.4 : 0.72); buf[i * 6 + 5] = metal ? 2.6 : 1.8 } ink.line(buf, 3, small(seed + j), GALL, Mask.all, 0.02) }
}
/** The line under a name: the pen lets go, broad and thin as it turns. */
function swash(ink: Ink, t: CleanStroke, hue: RGB, half: number, hand: Hand, seed: number) {
  const n = Math.min(1024, t.pts.length / 2), metal = !!hand.metal
  if (n < 2) return
  for (let j = 0; j < (metal ? 3 : 2); j++) {
    if (!j && !t.neutral && !metal) { for (let k = 0; k < n; k++) { const c = k * 6; buf[c] = t.pts[k * 2]!; buf[c + 1] = t.pts[k * 2 + 1]! + half * 0.6; buf[c + 2] = t.raw[k * 2]!; buf[c + 3] = t.raw[k * 2 + 1]! + half * 0.6; buf[c + 4] = half * 1.9; buf[c + 5] = 0.95 } ink.line(buf, n, small(seed + 9), packed(hue), Mask.all, 0.72) }
    for (let k = 0; k < n; k++) {
      const a = Math.max(0, k - 1) * 2, b = Math.min(n - 1, k + 1) * 2, dx = t.pts[b]! - t.pts[a]!, dy = t.pts[b + 1]! - t.pts[a + 1]!, m = Math.hypot(dx, dy) || 1, u = k / (n - 1), c = k * 6, off = j ? (drift(u * 5, seed + j) - 0.5) * half * 2.6 + half * (metal ? j * 0.7 : 0.9) : 0, flat = 0.30 + 0.78 * Math.abs(Math.sin(Math.atan2(dy, dx) + NIB))
      buf[c] = t.pts[k * 2]! - (dy / m) * off; buf[c + 1] = t.pts[k * 2 + 1]! + (dx / m) * off; buf[c + 2] = t.raw[k * 2]! - (dy / m) * off; buf[c + 3] = t.raw[k * 2 + 1]! + (dx / m) * off
      buf[c + 4] = (metal ? 1.1 : half * flat * (j ? 0.42 : 1.15)) * lerp(0.35, 1, ease(0, 0.09, u)) * lerp(0.2, 1, ease(1, 0.8, u)); buf[c + 5] = (metal ? 2.4 : 1.5) * (j ? 0.8 : 1)
    }
    ink.line(buf, n, small(seed + j), GALL, Mask.all, 0.05)
  }
}

/** The same word from right to left, as small as his notes allow; the answer is the box it took, null where there is no room. */
export function mirrored({ ink, hand, seed }: Desk, w: Word, room: Room, size: number): Box | null {
  if (w.loose || w.box.w < 10 || w.H < 24) return null
  const k = size / w.H, wide = w.box.w * k, tall = w.box.h * k, foot = w.under.reduce((y, t) => Math.max(y, t.box.y + t.box.h), w.box.y + w.box.h) + w.W * 0.6, gap = size * 0.7
  if (wide > 330) return null
  const x0 = w.box.x, x1 = w.box.x + w.box.w, spots: Vec[] = [[x0 + 6, foot + gap], [x1 - wide - 6, foot + gap], [x1 - wide - 6, w.box.y - gap - tall - w.W], [x0 + 6, w.box.y - gap - tall - w.W], [(x0 + x1 - wide) / 2, foot + gap * 2.4], [x1 + gap * 1.6, w.base - tall], [x0 - wide - gap * 1.6, w.base - tall]]
  const clear = ([x, y]: Vec) => { if (x < 34 || y < 30 || x + wide > 966 || y + tall > 770) return false; for (let a = 0; a <= 1; a += 0.125) for (const b of [0, 0.5, 1]) if (!room.free(x + wide * a, y + tall * b, size * 0.34)) return false; return true }
  const at = spots.find(clear); if (!at) return null
  const [x, y] = at
  ink.keep(['mirror', w.sig, x.toFixed(1), y.toFixed(1), size, !!hand.metal, hand.firm].join(), () => {
    for (const [b, q] of w.bands.entries()) {
      const n = Math.min(1024, q.n), step = Math.max(1, Math.floor(n / 90)); let c = 0
      for (let j = 0; j < n; j = j === n - 1 ? n : Math.min(n - 1, j + step)) { const X = x + (x1 - q.x[j]!) * k, Y = y + (q.y[j]! - w.box.y) * k; buf[c] = buf[c + 2] = X; buf[c + 1] = buf[c + 3] = Y; buf[c + 4] = (hand.metal ? 0.92 : (q.w[j]! / w.W) * size * 0.044) * lerp(0.7, 1, ease(0, 3, Math.min(j, n - 1 - j))); buf[c + 5] = hand.metal ? 2.3 : 1.25 + 0.4 * drift(j / 30, seed + b); c += 6 }
      for (let twice = 0; twice < (hand.metal ? 2 : 1); twice++) ink.line(buf, c / 6, small(hash(seed, 90, b, twice)), GALL, Mask.open, 0.04)
    }
    for (const [i, d] of w.dots.entries()) blob(ink, x + (x1 - d.x) * k, y + (d.y - w.box.y) * k, size * 0.05, hash(seed, 91, i), !!hand.metal)
  })
  return { x, y, w: wide, h: tall }
}
