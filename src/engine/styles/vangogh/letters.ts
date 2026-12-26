/**
 * What is written. A name is paint like everything else here, but it has to be read: one loaded brush for the whole word, as
 * broad as its letters allow, one colour opposite to what is behind it, and an O keeps its hole. Where the ground is busy the
 * brush is first drawn flat across it, so that the letters stand on calm paint; the pen leaves the paper bare there.
 */
import { chroma, deltaE, fromLab, hex, hue, lch, shade, toLab } from '../../color.ts'
import { letterOf } from '../../scene/writing.ts'
import { path } from '../../shapes.ts'
import type { Look } from '../../style.ts'
import { Material, type CleanStroke, type Composition, type Fill, type Line, type Path, type RGB, type Scene } from '../../types.ts'
import { type Dabs, jit } from './dabs.ts'
import { Foot } from './hand.ts'
import { nib } from './lines.ts'
import { boxOf, type Ground, groundOf, type Pay, type Ringed, type Rope, toward, tubesFor, under } from './marks.ts'
import type { ModeId } from './paintbox.ts'

type Box = [x0: number, y0: number, x1: number, y1: number]
export interface Word { strokes: CleanStroke[]; objects: Set<number>; box: Box; /** height of its tallest letter */ tall: number; /** how broad the brush is */ girth: number }

export const runOf = (p: ArrayLike<number>) => { let s = 0; for (let i = 2; i < p.length; i += 2) s += Math.hypot(p[i]! - p[i - 2]!, p[i + 1]! - p[i - 1]!); return s }
/** a touch of the pen and no line */
export const isDot = (q: CleanStroke) => runOf(q.pts) < 14
/** a line that winds about, a zigzag or the outline of a hand */
export const winds = (q: CleanStroke) => runOf(q.pts) > 1.8 * Math.hypot(q.box.w, q.box.h) + 40
/** several letters in one line; a single M or W is not so wide */
export const joinedUp = (q: CleanStroke) => winds(q) && q.box.w > 1.25 * q.box.h

/** Posts, balls, birds and bowls look like these as well (as in scene/writing.ts). */
const PLAIN = new Set('IOVCUJL17')
interface Sign { of: CleanStroke[]; box: Box; name: string; fit: number }
interface Row { signs: Sign[]; worth: number }
const looks = new WeakMap<Path, { of: Path[]; name: string; fit: number }[]>()
/** These strokes as one letter; a shape is looked at once. */
function signOf(of: CleanStroke[]): Sign | null {
  const box = around(of), w = box[2] - box[0], h = box[3] - box[1], pts = of.map((s) => s.pts), kept = looks.get(pts[0]!) ?? []
  if (h < 20 || w > 1.65 * h || of.some((s, k) => k > 0 && !of.some((o) => o !== s && touching(o, s, 0.17 * Math.max(w, h))))) return null
  let look = kept.find((l) => l.of.length === pts.length && l.of.every((p, i) => p === pts[i]))
  if (!look) looks.set(pts[0]!, [...kept.slice(-6), (look = { of: pts, ...letterOf(pts) })])
  return look.fit < 0.62 ? null : { of, box, name: look.name.toUpperCase(), fit: look.fit }
}
const touching = (a: CleanStroke, b: CleanStroke, d: number) => { for (let i = 0; i < a.pts.length; i += 4) for (let j = 0; j < b.pts.length; j += 4) if (Math.hypot(a.pts[i]! - b.pts[j]!, a.pts[i + 1]! - b.pts[j + 1]!) < d) return true; return false }
const around = (of: CleanStroke[]): Box => of.reduce<Box>((q, { box: b }) => [Math.min(q[0], b.x), Math.min(q[1], b.y), Math.max(q[2], b.x + b.w), Math.max(q[3], b.y + b.h)], [1e9, 1e9, -1e9, -1e9])
/** Side by side, on one line, about as tall as each other; what may be something else has to stand there very neatly, and clear of its neighbour: the two sides of a trunk are no word. */
function follows(a: Box, b: Box, neat: boolean): boolean {
  const ha = a[3] - a[1], hb = b[3] - b[1], H = Math.max(ha, hb), gap = b[0] - a[2]
  return Math.min(ha, hb) > (neat ? 0.84 : 0.6) * H && Math.abs(a[3] - b[3]) < (neat ? 0.12 : 0.22) * H && gap > (neat ? 0.02 : -0.12) * H && gap < 0.8 * H
}
/**
 * The first letters of a word. The reader waits until it is sure, because it has to tell a word from a house; here the question is only
 * how a few nameless lines are painted, and a name should not change its paint while it is being written. Decided when the pen is
 * lifted, never under it, and what has been a word stays one while the next letter is half done. Two posts, two balls or two birds
 * are no word, and letters do not touch: a head between its ears spells nothing.
 */
function begun(scene: Scene): number[] {
  const s = scene.strokes.filter((q) => q.thin && q.tool !== 'eraser' && q.object >= 0 && q.role !== 'letter' && !isDot(q)).slice(-9), best: (Row | null)[] = [null]
  if (s.length < 2 || s.some((q) => { const o = scene.objects[q.object]!; return (o.kind !== 'line' && o.kind !== 'form') || o.parts.word })) return []
  for (let end = 1; end <= s.length; end++) {
    let top: Row | null = null
    for (let n = 1; n <= 4 && n <= end; n++) {
      const sign = signOf(s.slice(end - n, end)), before = best[end - n]
      if (!sign) continue
      const last = before?.signs.at(-1), on = last && follows(last.box, sign.box, false) && !last.of.some((a) => sign.of.some((b) => touching(a, b, 6))) ? before! : null, worth = (on?.worth ?? 0) + n * (sign.fit - 0.55)
      if (!top || worth > top.worth) top = { signs: [...(on?.signs ?? []), sign], worth }
    }
    best.push(top)
  }
  const spells = (row: Sign[]) => row.length > 1 && new Set(row.map((q) => q.name)).size > 1 && (row.some((q) => !PLAIN.has(q.name) && q.fit > 0.74) || row.every((q, k) => q.fit > 0.8 && (!k || follows(row[k - 1]!.box, q.box, true))))
  const row = best.findLast((r) => r && spells(r.signs))?.signs ?? []
  return [...new Set(row.flatMap((q) => q.of.map((t) => t.object)))]
}

/**
 * The words the reader found, and with each of them what stands in its row and can hardly be anything but one more letter: the one under
 * the pen, a capital before a joined-up name, the ring that some people draw over an i. And I ♥ U: what stands on both sides of a heart is written, too.
 */
export function wordsOf(scene: Scene): Word[] {
  const found = new Map<number, number[]>(), loose = scene.mood === 'abstract'
  scene.objects.forEach((o, i) => { const w = o.parts.word?.[0]; if (w === undefined) return; const g = found.get(w); if (g) g.push(i); else found.set(w, [i]) })
  if (loose) scene.objects.forEach(({ kind, box: h }, k) => {
    if (kind !== 'heart') return
    const row = scene.objects.map(({ box: b }) => (b.h > 0.35 * h.h && b.h < 2 * h.h && Math.min(b.y + b.h, h.y + h.h) - Math.max(b.y, h.y) > 0.5 * Math.min(b.h, h.h) ? (b.x > h.x + 0.7 * h.w && b.x - h.x - h.w < 1.3 * h.h ? 1 : b.x + b.w < h.x + 0.3 * h.w && h.x - b.x - b.w < 1.3 * h.h ? -1 : 0) : 0))
    const own = scene.objects.flatMap((o, i) => (row[i] && !o.parts.word && (o.kind === 'line' || o.kind === 'form') && o.strokes.length === 1 ? [i] : []))
    if (own.length && row.includes(1) && row.includes(-1)) found.set(1000 + k, own)
  })
  if (loose) { const own = begun(scene); if (own.length) found.set(2000, own) }
  return [...found.values()].map((own) => {
    const objects = new Set(own), strokes = own.flatMap((i) => scene.objects[i]!.strokes.map((k) => scene.strokes[k]!)), box: Box = [1e9, 1e9, -1e9, -1e9]
    let tall = 0
    const take = ({ box: b }: CleanStroke) => { box[0] = Math.min(box[0], b.x); box[1] = Math.min(box[1], b.y); box[2] = Math.max(box[2], b.x + b.w); box[3] = Math.max(box[3], b.y + b.h); tall = Math.max(tall, b.h) }
    strokes.forEach(take)
    for (const s of scene.strokes) {
      const o = scene.objects[s.object], { x, y, w, h } = s.box
      if (!s.thin || s.tool === 'eraser' || s.role === 'letter' || strokes.includes(s) || (o && (!loose || o.parts.word || (o.kind !== 'line' && o.kind !== 'form') || o.strokes.length > 1))) continue
      const gap = Math.max(x - box[2], box[0] - x - w), shared = Math.min(box[3], y + h) - Math.max(box[1], y)
      // under the pen a letter is small at first: where it begins has to do
      const letter = s.object < 0 ? gap < 0.9 * tall && h < 1.6 * tall && w < 2.4 * tall && y > box[1] - 0.35 * tall && y + h < box[3] + 0.4 * tall : gap < 0.6 * tall && h < 2.2 * tall && h > 0.3 * tall && w < 2.4 * tall && shared > 0.5 * Math.min(h, box[3] - box[1])
      const speck = gap < 0 && Math.max(w, h) < 0.4 * tall && y + h > box[1] - 0.5 * tall && y < box[3], stress = h < 0.35 * tall && gap < -0.5 * w && y > box[3] - 0.3 * tall && y < box[3] + 0.6 * tall
      if (letter || speck || stress) { strokes.push(s); if (o) objects.add(s.object); if (letter) take(s) }
    }
    const ink = strokes.reduce((q, s) => q + runOf(s.pts), 0), room = (0.42 * (box[2] - box[0]) * (box[3] - box[1])) / Math.max(1, ink)
    return { strokes, objects, box, tall, girth: Math.max(4, Math.min(3 + 0.085 * tall, room, 24)) }
  })
}

/** What lies under a word, here and there along it. */
function groundUnder(w: Word, ground: Ground, pay: Pay): RGB[] {
  return w.strokes.slice(0, 12).flatMap((s) => [0.15, 0.5, 0.85].flatMap((t) => { const i = Math.round(t * (s.pts.length / 2 - 1)) * 2, f = under(ground, s.pts[i]!, s.pts[i + 1]!, pay); return f ? [f.color] : [] }))
}
const mean = (l: RGB[]) => { let L = 0, a = 0, b = 0; for (const c of l) { const q = toLab(c); L += q[0] / l.length; a += q[1] / l.length; b += q[2] / l.length } return { L, C: Math.hypot(a, b), h: ((Math.atan2(b, a) * 180) / Math.PI + 360) % 360 } }
/** Blue against orange, red against green, yellow against violet: "one ruling pair of opposites" for a word in plain pencil. */
function opposite(behind: RGB[], night: number): RGB {
  const { L, C, h } = mean(behind)
  if (C < 0.03) return hex(L > 0.55 ? '#22396c' : '#efc64a')
  return hex(h > 190 && h < 280 ? (night > 0.5 ? '#edbd3a' : '#e2802d') : h >= 280 && h < 345 ? (L > 0.55 ? '#2b3a7c' : '#f2cf56') : h > 118 && h <= 190 ? '#cf3f26' : L > 0.5 ? '#26407e' : '#f0d884')
}
/**
 * The crayon's colour, moved until it is `far` enough from the ground: up over a dark one and down into a light one, unless the other
 * way is a good deal shorter, so that yellow on a light sky stays yellow and does not pass through brown. If no step is enough, the
 * best one is taken. On its way up a warm colour or a green leans to yellow, as his lights do.
 */
function standing(c: RGB, behind: RGB[], far: number): RGB {
  const [L] = toLab(c), C = chroma(c), h = hue(c), sunny = C > 0.05 && (h < 165 || h > 340)
  const up = (k: number) => (sunny ? lch(Math.min(0.92, Math.max(L, L + 0.04 * k)), C, toward(h, 98, (h < 98 || h > 340 ? 5 : 3) * k)) : shade(c, 0.04 * k)), down = (k: number) => shade(c, -0.04 * k), [first, second] = mean(behind).L < 0.6 ? [up, down] : [down, up]
  let best = c, most = -1
  const take = (q: RGB) => { const d = Math.min(1, ...behind.map((b) => deltaE(q, b))); if (d > most) { best = q; most = d } }
  take(c)
  for (let k = 1; k < 9 && most < far; k++) { take(first(k)); if (k > 3 && most < far) take(second(k - 3)) }
  return best
}

/** What the builders carved out of a box where an O stands on it: a letter has no floor of its own. */
export function carved(words: Word[]): (f: Fill) => boolean {
  const rings = words.flatMap((w) => w.strokes.filter((s) => s.closed).map((s) => s.box))
  return (f) => (f.object ?? -1) >= 0 && f.paths.length === 1 && rings.length > 0 && inside(boxOf(f.paths[0]!), rings)
}
/** As large as one of these rings, or a little smaller, and nowhere outside it. */
const inside = ([x0, y0, x1, y1]: Box, rings: CleanStroke['box'][]) => rings.some(({ x, y, w, h }) => x0 > x - 0.04 * w && y0 > y - 0.04 * h && x1 < x + 1.04 * w && y1 < y + 1.04 * h && x1 - x0 > 0.55 * w && y1 - y0 > 0.55 * h)

export interface Writing { lines: Line[]; rings: Ringed[]; calm(d: Dabs): void; bare: Fill[] }
/** Every letter straight from the visitor's own stroke. `busy`: there is a picture behind it, and no open air. */
export function write(words: Word[], scene: Scene, comp: Composition, look: Look, mode: ModeId, night: number, busy: boolean, sun: readonly [number, number], pay: Pay): Writing {
  const lines: Line[] = [], rings: Ringed[] = [], bare: Fill[] = [], pen = mode === 'reed', ground: Ground | null = words.length ? groundOf([...comp.fills, ...comp.over]) : null, calm: ((d: Dabs) => void)[] = []
  for (const w of words) {
    const behind = groundUnder(w, ground!, pay), wax = opposite(behind, night)
    let main = wax
    for (const s of w.strokes) {
      const own = s.neutral ? null : look.tint(s.color), color = standing(own ?? wax, behind, busy ? 0.3 : 0.23), tubes = tubesFor(color, []), loop = <T extends Path>(p: T): Path => (s.closed ? path([...p, ...p.subarray(0, 6)]) : p)
      const line: Rope = { pts: loop(s.pts), from: loop(s.raw), press: Float32Array.from(s.press, () => 1), width: Math.max(5, s.size * 1.35), color, closed: s.closed, role: 'ink', object: s.object, tubes, sun, girth: w.girth }
      if (pen) nib.set(line, Math.min(7.4, 2 + 0.026 * w.tall))
      lines.push(line); main = color
      rings.push({ pts: s.pts, closed: s.closed, tubes, gap: Math.max(6, w.girth * 0.62) })
    }
    if (busy && !pen) calm.push((d) => bed(d, w, ground!, main, pay))
    if (busy && pen) bare.push({ type: 'fill', paths: [plate(w)], color: hex('#ffffff'), mat: Material.light, detail: 0, glow: 0 })
  }
  return { lines, rings, bare, calm: (d) => calm.forEach((f) => f(d)) }
}

/** A piece of paper that stays white: as large as the word, with soft corners. */
function plate({ box: [x0, y0, x1, y1], tall }: Word): Path {
  const m = 5 + 0.1 * tall, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, a = (x1 - x0) / 2 + m, b = (y1 - y0) / 2 + m, out: number[] = []
  for (let k = 0; k < 40; k++) { const t = (k / 40) * 6.2832, c = Math.cos(t), s = Math.sin(t); out.push(cx + a * Math.sign(c) * Math.abs(c) ** 0.3, cy + b * Math.sign(s) * Math.abs(s) ** 0.3) }
  return path(out)
}

/** Half-dry pulls along the word in the colours that lie there, close about its letters and no further: the ground comes to rest, and nobody sees a patch. */
function bed(d: Dabs, w: Word, ground: Ground, ink: RGB, pay: Pay) {
  const { box: [x0, y0, x1, y1], tall } = w, r = d.rnd, wid = Math.min(13, 5 + 0.1 * tall), len = Math.min(58, 22 + tall * 0.45), m = 4 + 0.12 * tall, L = toLab(ink)[0]
  const close = (x: number, y: number) => w.strokes.some(({ pts: p, box: b }) => { if (x < b.x - m || x > b.x + b.w + m || y < b.y - m || y > b.y + b.h + m || !pay(p.length >> 2)) return false; for (let i = 0; i < p.length; i += 4) if ((p[i]! - x) ** 2 + (p[i + 1]! - y) ** 2 < m * m) return true; return false })
  for (let y = y0 - m; y < y1 + m; y += wid * 0.55) for (let x = x0 - m - len * r(); x < x1 + m; x += len * 0.5) {
    const u = x + len * 0.5, v = y + (r() - 0.5) * wid * 0.6, f = close(u, v) || close(u - len * 0.35, v) || close(u + len * 0.35, v) ? under(ground, u, v, pay) : null
    if (!f || f.object >= 0 || f.mat < Material.water || f.mat > Material.stone) continue // only land and water are restless; a sleeve or a wall is not smoothed away
    const [l, a, b] = toLab(f.color), calm = fromLab([l + (l < L ? -0.05 : 0.04), a * 1.25, b * 1.25])
    d.add({ x: u, y: v, angle: (r() - 0.5) * 0.22, bend: (r() - 0.5) * 0.24, len: len * (0.7 + 0.6 * r()), wid: wid * (0.75 + 0.5 * r()), foot: Foot.bristle, dry: 0.12 + 0.3 * r(), color: jit(calm, r, 0.06, 0.02), color2: jit(calm, r, 0.05, 0.02), height: 0.8, soft: 0.24 })
  }
}
