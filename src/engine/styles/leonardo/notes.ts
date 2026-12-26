/**
 * The rest of the page. Where nothing is drawn he goes on thinking: notes, the same thing turned in the hand,
 * a part of it larger, the compass figure behind it. Every note has its own place on the sheet and its own words,
 * so drawing somewhere else never disturbs it; a line only gets shorter when the drawing comes near.
 */
import { box } from '../../shapes.ts'
import { Material as M, type Box, type Kind, type Path, type SceneObject } from '../../types.ts'
import { clamp, contour, drift, ease, halo, hash, hatch, lerp, type Nib, RAD, Run, runs, stroke, unit } from './hand.ts'
import { bird, gaze, jot, knot, measure, type Sheet, trials, valley, wing } from './figures.ts'
import { compass, inside, rule, slim, spine, type Vec } from './nature.ts'
import { GALL, type Ink, Mask, sign, Worked } from './quill.ts'
import { SIDENOTES, type Sidenote, sidenote } from './sidenotes.ts'
import { bar, flourish, long, NAMES, phrase, write } from './script.ts'
import { BEASTS } from '../../beasts.ts'
import { isBeast } from './beasts.ts'
import type { Crafted } from './craft.ts'
import { HEADS, headOf } from './heads.ts'
import { turnedRound, worked } from './worked.ts'
import { boxOf, type Hand, type Region, SUBJECT } from './sheet.ts'
import type { Stage } from './head.ts'
import { muse, type Sitter } from './sitters.ts'
import { mirrored, type Word } from './words.ts'

/** How far every spot of the sheet is from the nearest drawn thing, in board units. */
export class Room {
  static readonly C = 10
  private readonly d = new Float32Array(100 * 80).fill(900)
  /** the squares a shape covers, or a line touches, are looked for once */
  private static readonly known = [new Worked<Uint16Array>(), new Worked<Uint16Array>(), new Worked<Uint16Array>()] as const

  mark(x: number, y: number, grow = 0) {
    const i = Math.floor(x / Room.C), j = Math.floor(y / Room.C)
    if (i >= 0 && j >= 0 && i < 100 && j < 80 && this.d[j * 100 + i]! > -grow) this.d[j * 100 + i] = -grow
  }
  private lay(way: 0 | 1 | 2, p: Path, grow: number, find: (put: (x: number, y: number) => void) => void): Uint16Array {
    const at = Room.known[way].of(p, () => { const seen = new Set<number>(); find((x, y) => { const i = Math.floor(x / Room.C), j = Math.floor(y / Room.C); if (i >= 0 && j >= 0 && i < 100 && j < 80) seen.add(j * 100 + i) }); return Uint16Array.from(seen) })
    this.put(at, grow)
    return at
  }
  private put(at: Uint16Array, grow: number) { const { d } = this; for (let i = 0; i < at.length; i++) { const k = at[i]!; if (d[k]! > -grow) d[k] = -grow } }
  line(p: Path, closed: boolean, grow = 0) { this.lay(closed ? 1 : 0, p, grow, (put) => Room.walk(p, closed, put)) }
  private static walk(p: Path, closed: boolean, put: (x: number, y: number) => void) {
    for (let k = 0, n = p.length; k < n; k += 2) {
      const j = k + 2 < n ? k + 2 : closed ? 0 : k, x = p[k]!, y = p[k + 1]!, dx = p[j]! - x, dy = p[j + 1]! - y, m = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 8))
      for (let q = 0; q < m; q++) put(x + (dx * q) / m, y + (dy * q) / m)
    }
  }
  shape(p: Path, grow = 0): Uint16Array {
    return this.lay(2, p, grow, (put) => {
      Room.walk(p, true, put)
      const b = box(p), n = p.length
      for (let j = Math.max(0, Math.floor(b.y / 10)); j < 80 && j * 10 < b.y + b.h; j++) {
        const y = j * 10 + 5, xs: number[] = []
        for (let i = 0; i < n; i += 2) { const k = (i + 2) % n, y0 = p[i + 1]!, y1 = p[k + 1]!; if (y0 > y !== y1 > y) xs.push(p[i]! + ((p[k]! - p[i]!) * (y - y0)) / (y1 - y0)) }
        xs.sort((a, c) => a - c)
        for (let q = 0; q + 1 < xs.length; q += 2) for (let x = Math.max(0, xs[q]!); x < Math.min(1000, xs[q + 1]!); x += 10) put(x, y)
      }
    })
  }
  /** A field in many pieces, as one. */
  shapes(ps: Path[]) {
    let at = Room.fields.get(ps)
    if (!at) { const all = new Set<number>(); for (const p of ps) for (const k of this.shape(p)) all.add(k); Room.fields.set(ps, (at = Uint16Array.from(all))) }
    this.put(at, 0)
  }
  private static readonly fields = new WeakMap<Path[], Uint16Array>()
  disc(x: number, y: number, r: number) { this.mark(clamp(x, 0, 999), clamp(y, 0, 799), r) }
  rect(b: Box, grow = 0) { for (let y = b.y; y < b.y + b.h; y += 10) for (let x = b.x; x < b.x + b.w; x += 10) this.mark(x, y, grow) }

  /** Let the distances spread; call once after marking and again after placing something. */
  settle() {
    const { d } = this, a = 10, b = 14.1
    for (let j = 0; j < 80; j++) for (let i = 0; i < 100; i++) {
      const k = j * 100 + i
      let v = d[k]!
      if (i) v = Math.min(v, d[k - 1]! + a)
      if (j) { v = Math.min(v, d[k - 100]! + a); if (i) v = Math.min(v, d[k - 101]! + b); if (i < 99) v = Math.min(v, d[k - 99]! + b) }
      d[k] = v
    }
    for (let j = 79; j >= 0; j--) for (let i = 99; i >= 0; i--) {
      const k = j * 100 + i
      let v = d[k]!
      if (i < 99) v = Math.min(v, d[k + 1]! + a)
      if (j < 79) { v = Math.min(v, d[k + 100]! + a); if (i < 99) v = Math.min(v, d[k + 101]! + b); if (i) v = Math.min(v, d[k + 99]! + b) }
      d[k] = v
    }
  }
  /** All of it as one number. */
  sum(): number { let h = 7; for (const v of this.d) h = Math.imul(h ^ (v * 4), 0x01000193); return h }
  at(x: number, y: number) { return this.d[clamp(Math.floor(y / 10), 0, 79) * 100 + clamp(Math.floor(x / 10), 0, 99)]! }
  /** Is there a round patch of bare paper here? */
  free(x: number, y: number, r: number) { return this.at(x, y) > r }
  /** How far writing can run to the left of x, keeping its distance. */
  run(x: number, y0: number, y1: number, gap: number, max: number): number {
    for (let r = 0; r < max; r += 10) for (let y = y0; y <= y1; y += 9) if (this.at(x - r, y) < gap) return r - 6
    return max
  }
}

/**
 * Three ways he fills a sheet: a run of long lines, a narrow block that makes way for a little sketch, a remark in a
 * larger hand and another ink. Each goes to the first of its places (right edge, top) that is free.
 */
interface Voice { hand: number; lines: number; wide: number; /** a shorter line is not worth beginning */ least: number; at: readonly (readonly [number, number])[]; jot?: boolean; gold?: boolean }
const VOICES: readonly Voice[] = [
  { hand: 1, lines: 4, wide: 620, least: 330, at: [[960, 22], [962, 668], [640, 672], [690, 22]] },
  { hand: 0.92, lines: 9, wide: 240, least: 128, jot: true, at: [[964, 206], [268, 206], [964, 440], [268, 440], [964, 28], [270, 28]] },
  { hand: 1.22, lines: 3, wide: 256, least: 140, gold: true, at: [[276, 676], [960, 690], [276, 150], [962, 150], [650, 700], [300, 30], [964, 30], [640, 30]] },
]
const SPOTS: readonly (readonly [number, number, number])[] = [[838, 636, 122], [156, 164, 118], [158, 640, 118], [842, 164, 118], [122, 404, 92], [878, 404, 92], [500, 694, 84], [500, 104, 84]]

export interface Margin { /** where the first stroke began: it tells drawings apart and never changes while they grow */ origin: number; ink: Ink; room: Room; /** where the page is written on */ written: Room; light: Vec; hand: Hand; seed: number; im: number; objects: SceneObject[]; regions: Region[]; main: number; empty: boolean; /** a stroke is still under the metal point */ live: boolean; stage: Stage; /** what was written */ words: readonly Word[]; /** who the page is about, if it is about somebody */ sitter: Sitter | undefined; /** what things without a name were made into */ made: Crafted | null }

/** Studies first, they need the most room; then writing round what is left. */
export function margin(m: Margin) {
  const { im, room } = m, about = m.objects[m.main]?.kind
  if (im < 0.12) return
  // his answer to a word is the same word, as he wrote himself
  if (!m.live) for (const w of m.words.slice(0, 2)) { const b = mirrored(m, w, room, Math.min(m.stage.metal ? 34 : 30, Math.max(17, w.H * 0.75))); if (b) { room.rect(b, 12); m.written.rect(b, 4); room.settle() } }
  if (m.stage.metal) return begun(m)
  if (m.empty) middle(m)
  let studies = 0
  for (const [k, [x, y, r]] of SPOTS.entries()) {
    if (studies >= (im > 0.75 ? 2 : im > 0.4 ? 1 : 0)) break
    if (!room.free(x, y, r + 12) || x - r < 24 || x + r > 976) continue
    const q0 = m.ink.nq, h0 = m.ink.nh
    if (!study(m, x, y, r, k, studies)) continue
    // the second one was done on another day, with the golden ink
    if (studies) m.ink.gild(q0, h0)
    room.disc(x, y, r + 4)
    m.written.disc(x, y, r * 0.82)
    room.settle()
    studies++
  }
  VOICES.forEach((v, k) => { if (im > 0.2 + 0.28 * k) v.at.some(([right, top], j) => note(m, v, k, j, right, top, about)) })
  m.written.settle()
}

/** Nobody drew yet: a woman's head with a dark field behind it, and once more, smaller and fainter, how she turns away. */
function first(m: Margin) {
  const { ink, seed, stage, light, hand } = m, x = 452, y = 372, H = 226, head = new Float32Array(48) as Path
  for (let i = 0; i < 48; i += 2) { const a = (i / 48) * Math.PI * 2; head[i] = x + H * 0.24 + Math.cos(a) * H * 0.98; head[i + 1] = y - H * 0.02 + Math.sin(a) * H * 1.12 }
  ink.keep(['muse', seed, light, stage.angle].join(), () => {
    halo(ink, [head], { angle: hand.angle * RAD, pitch: hand.pitch, w: hand.hatch, mask: Mask.open, seed: seed + 1, light, dark: 0, pale: 190, strength: 0.62, rows: [0.10, 0.66] })
    muse(stage, x, y, H, 11)
    muse({ ...stage, load: stage.load * 0.45, firm: stage.firm * 0.8, light: [-light[0], light[1]] }, 838, 246, 84, 12)
  })
  m.written.rect({ x: 180, y: 100, w: 760, h: 620 }, 0)
  m.written.settle()
}

const VAGUE = new Set<Kind>(['form', 'mass', 'line']), BESIDE: readonly (readonly [number, number, number])[] = [[802, 560, 172], [198, 560, 172], [802, 236, 172], [198, 236, 172], [850, 640, 118], [150, 640, 118], [850, 160, 118], [150, 160, 118]]
/** A sheet for the metal point has hardly a word on it. In their place a part of the same thing comes again, larger and only begun: a paw beside the bear, the breast of the horse seen from the front. */
function begun(m: Margin) {
  const { ink, room, seed, objects, main, stage } = m, o = objects[main], u = (n: number) => unit(seed, 97, n)
  let best = 0, x = 0, y = 0
  // the widest bare place; near the edge the sheet may cut it off
  for (let j = 0; j < 17; j++) for (let i = 0; i < 22; i++) { const X = 80 + i * 40, Y = 80 + j * 40, d = Math.min(room.at(X, Y), Math.min(X, 1000 - X, Y, 800 - Y) * 1.25 + 24) + 9 * unit(seed, i, j, 98); if (d > best) { best = d; x = X; y = Y } }
  if (m.empty) return first(m)
  if (m.live && !objects.length) return // under the very first stroke the sheet is still bare
  const r = Math.min(172, best - 6), s = hash(seed, 99), faint: Stage = { ...stage, load: stage.load * 0.52, firm: stage.firm * 0.8 }
  // a thing nobody can name comes again from another side, or a part of it nearer; on one in nine of these sheets, and
  // where there is nothing to turn round, stands somebody's head
  if (!o || VAGUE.has(o.kind)) {
    const own = m.made?.of.size && (!o || m.made.of.has(main)) ? m.made.of : o ? new Set([main]) : null, about = objects.find((q) => FITS[q.kind] || OWN[q.kind])?.kind, chance = unit(seed, 101)
    if (chance < 0.11 || (!own && !about)) {
      // hair falls lower than the circle round the face
      const at = BESIDE.find(([X, Y, R]) => room.free(X, Y, R + 10) && room.free(X, Y + R * 0.42, R))
      if (at) {
        const [X, Y, R] = at, H = R * 0.80, to = X > 500 ? -1 : 1
        ink.keep(['beside', seed, m.light, stage.angle, X, Y, R].join(), () => headOf({ ...stage, load: stage.load * 0.86, light: [to * Math.abs(stage.light[0]), stage.light[1]] }, hash(seed, 103) % HEADS, X + to * H * 0.10, Y - H * 0.04, H, hash(seed, 11), to))
        room.disc(X, Y, R); m.written.disc(X, Y, R * 0.8); room.settle()
      }
    } else if (r > 58) {
      ink.keep(['other', s, m.origin, own ? sign(m.regions.filter((q) => own.has(q.f.object ?? -1)).flatMap((q) => q.f.paths)) : about, sign([[x, y, r]]), m.light, stage.angle].join(), () => { if (!own) diagram(m, about, x, y, Math.min(r, 128) * 0.9, 0, 0, s); else if (chance < 0.45 && !stage.metal) nearer(m, own, x, y, r, s); else otherSide(m, own, faint, x, y, r, s) })
      room.disc(x, y, r); m.written.disc(x, y, r * 0.8); room.settle()
    }
  }
  // of a dog lying ears nothing can be read
  // a corner of a roof in the sky says nothing on a pale sheet: with the metal point a thing comes again whole and small, and where people and things stand together not at all
  else if (r > 58 && o.kind !== 'dog' && !(stage.metal && !m.sitter && objects.filter((q) => SUBJECT.has(q.kind)).length > 1)) {
    if (m.sitter) ink.keep(['begun', s, sign([[x, y, r, o.box.x, o.box.y, o.box.w, o.box.h]]), m.light, stage.angle].join(), () => m.sitter!.study(faint, x, y, r * 0.92))
    else {
      const own = m.regions.filter((q) => q.f.object === main && !q.back && q.f.mat !== M.shadow && q.f.paths.length && keeps(m, q))
      if (own.length) ink.keep(['begun', s, sign(own.flatMap((q) => q.f.paths)), sign([[x, y, r]]), m.light, stage.angle].join(), () => {
        // what lies toward the light at the top: a head, a gable, a wing
        // but of a beast an ear, larger: half a head with one eye would be nothing
        const B = boxOf(own.flatMap((q) => q.f.paths)), ear = isBeast(o.kind) ? own.filter((q) => q.size > 12).sort((d, e) => d.b.y + d.b.h / 2 - e.b.y - e.b.h / 2)[0] : undefined, fx = ear ? ear.b.x + ear.b.w / 2 : B.x + B.w * lerp(0.22, 0.42, u(1)), fy = ear ? ear.b.y + ear.b.h * 0.6 : B.y + B.h * lerp(0.20, 0.36, u(2)), k = ear ? clamp((r * 1.1) / ear.size, 0.9, 2.3) : clamp((r * 2.5) / Math.max(B.w, B.h, 1), 0.72, 1.6), a = lerp(-0.16, 0.10, u(3)), c = Math.cos(a) * k, q = Math.sin(a) * k, side = u(4) < 0.5 ? -1 : 1
        if (stage.metal) { const half = Math.min(r * 0.74, x - 34, 966 - x, y - 34, 766 - y), K = clamp((half * 2) / Math.max(B.w, B.h, 1), 0.1, 0.8); if (half > 50) again(m, main, (X, Y) => [x + (X - B.x - B.w / 2) * K * side, y + (Y - B.y - B.h / 2) * K], K, () => true, s, 0.6, () => true); return }
        again(m, main, (X, Y) => { const p = (X - fx) * side, v = Y - fy; return [x + p * c - v * q, y + p * q + v * c] }, k, (X, Y) => Math.hypot(X - x, Y - y) < r * (0.74 + 0.5 * drift((Math.atan2(Y - y, X - x) + 3.2) * 1.7, s)), s, 0.42, (q) => q.size > Math.sqrt(B.w * B.h) * 0.3 || Math.abs(q.b.w - q.b.h) > q.size * 0.25 || !own.some((h) => h !== q && h.size > q.size * 2 && q.b.x > h.b.x && q.b.y > h.b.y && q.b.x + q.b.w < h.b.x + h.b.w && q.b.y + q.b.h < h.b.y + h.b.h))
      })
    }
    room.disc(x, y, r)
    m.written.disc(x, y, r * 0.8)
    room.settle()
  }
  // one line on every third sheet, in a small hand
  if (u(5) < 0.34) for (const [right, base] of [[948, 762], [330, 768], [950, 52], [330, 50]] as const) {
    const w = room.run(right, base - 14, base + 6, 16, 250)
    if (w < 150) continue
    const text = `${phrase(1, 0, undefined, seed)} ${phrase(2, 3, undefined, seed)}`
    ink.keep(['line', seed, right, base, w | 0].join(), () => write(ink, text, right, base, w, { size: 7.6, seed: s, ink: 0.62, mask: Mask.open }))
    m.written.rect({ x: right - w, y: base - 9, w, h: 10 }, 2)
    break
  }
  m.written.settle()
}

/** A block of notes: straight on the right where he begins, ragged on the left, flowing round the drawing. */
function note(m: Margin, v: Voice, k: number, j: number, right: number, top: number, about: Kind | undefined): boolean {
  const { ink, room, written, seed, im } = m, u = (n: number) => unit(seed, k, n)
  // measured: an x is 1.2 mm high and the lines stand 2.9 to 3.4 of them apart
  const size = (8.3 + 1.2 * u(1)) * v.hand, lead = size * (2.9 + 0.4 * u(2)), slope = (u(3) - 0.42) * 0.03, tone = 0.8 + 0.5 * u(4), many = Math.max(v.lines < 4 ? 2 : 3, Math.round(v.lines * lerp(0.6, 1, im) * (0.85 + 0.3 * u(5))))
  // the little sketch takes the place of three or four lines, at one end of them
  const r = lead * 1.45, from = v.jot && many > 6 ? 1 + Math.floor(3 * u(6)) : 99, first = u(7) < 0.5, y0 = top + size * 2.1
  const rows: { x: number; y: number; w: number }[] = []
  for (let i = 0; i < many; i++) {
    const beside = i >= from && i < from + 3, y = y0 + i * lead, x = right + (drift(i / 2.7, seed + k) - 0.5) * 9 - (beside && first ? 2 * r + 8 : 0), want = v.wide * (0.86 + 0.14 * unit(seed, k, i, 6)) - (beside ? 2 * r + 8 : 0)
    const w = y + 12 < 794 ? room.run(x, y - size * 1.7, y + size * 0.5 + want * Math.abs(slope), 20, Math.min(want, x - 26)) : 0
    rows.push({ x, y, w: w > (beside ? 66 : 104) ? w : 0 })
  }
  if (rows.filter((q, i) => q.w > (i >= from && i < from + 3 ? 66 : v.least)).length < Math.min(3, many)) return false
  const last = rows.findLastIndex((q) => q.w > 0)
  let start = true
  rows.forEach((q, i) => {
    if (!q.w) return
    const s = hash(seed, k, i)
    // enough to say for the whole line
    let text = phrase(k + j, i, about, seed)
    for (let more = 1; more < 5 && long(text) * size < q.w; more++) text += ' ' + phrase(k + j, i + more * 7, undefined, seed)
    const wide = i === last ? q.w * 0.6 : q.w, initial = start, w = ink.keep(['note', seed, m.stage.metal, k, i, text, q.x | 0, q.y | 0, wide | 0, initial].join(), () => write(ink, text, q.x, q.y, wide, { size, seed: s, ink: tone, mask: Mask.open, slope, initial, gold: v.gold }))
    start = false
    if (i === last && q.w - w > 46) flourish(ink, q.x - w - 4, q.y - w * slope, Math.min(210, (q.w - w) * 0.92), size, tone, Mask.open, s, v.gold)
    // a second thought, struck out
    else if (w > 60 && unit(s, 8) < 0.06) { const a = w * (0.2 + 0.4 * unit(s, 9)); for (let n = 0; n < 2; n++) bar(ink, q.x - a, q.y - size * (0.36 + 0.24 * n) - a * slope, -(26 + 26 * unit(s, 10)), size * 0.08, tone * 1.2, Mask.open, s + n, v.gold) }
    room.rect({ x: q.x - w, y: q.y - size, w, h: size }, 8)
    written.rect({ x: q.x - w, y: q.y - size, w, h: size }, 0)
  })
  if (from < many && rows[from + 1]!.w) {
    const x = first ? right - r + 2 : right - v.wide + r, y = y0 + (from + 1) * lead - size * 0.5
    if (room.free(x, y, first ? 4 : r * 0.5)) { ink.keep(['jot', seed, m.hand.angle, m.light, k, x | 0, y | 0, r | 0].join(), () => jot(sheetOf(m), x, y, r, hash(seed, k, 9))); room.disc(x, y, r); written.disc(x, y, r) }
  }
  room.settle()
  return true
}

/* ------------------------------------------------------------------ the same thing again, turned or nearer */

type Turn = (x: number, y: number) => Vec
const move = (p: Path, t: Turn): Path => { const o = new Float32Array(p.length); for (let i = 0; i < p.length; i += 2) { const [x, y] = t(p[i]!, p[i + 1]!); o[i] = x; o[i + 1] = y } return o as Path }

/** Cut a line where something hides it. */
function seen(r: Run, hidden: (x: number, y: number) => boolean): Run[] {
  const out: Run[] = [], n = Math.max(2, Math.ceil(r.L / 5))
  let cur = new Run()
  for (let i = 0; i <= n; i++) {
    r.at((r.L * i) / n)
    if (hidden(r.px, r.py)) { if (cur.x.length > 2) out.push(cur); cur = new Run() } else cur.push(r.px, r.py)
  }
  if (cur.x.length > 2) out.push(cur)
  return out
}

/** Draw an object again somewhere else, with outlines, one layer of hatching and nothing hidden showing through. */
function again(m: Margin, which: number | ReadonlySet<number>, t: Turn, scale: number, within: (x: number, y: number) => boolean, seed: number, load: number, wanted: (r: Region) => boolean = () => true) {
  const { ink, regions, light, hand } = m
  const parts = regions.filter((r) => (typeof which === 'number' ? r.f.object === which : which.has(r.f.object ?? -1)) && !r.back && !r.rosy && r.f.paths.length && r.f.mat !== M.shadow && r.f.mat !== M.sky && r.size * scale > 3.4 && wanted(r) && keeps(m, r)).sort((a, b) => b.b.w * b.b.h - a.b.w * a.b.h).slice(0, 14).sort((a, b) => a.k - b.k)
  const shapes = parts.map((r) => r.f.paths.map((p) => move(p, t)))
  parts.forEach((r, i) => {
    const later = shapes.slice(i + 1).flat(), boxes = later.map((p) => box(p))
    const hidden = (x: number, y: number) => !within(x, y) || later.some((p, q) => { const b = boxes[q]!; return x > b.x + 1.5 && y > b.y + 1.5 && x < b.x + b.w - 1.5 && y < b.y + b.h - 1.5 && inside(p, x, y) && inside(p, x + 1.5, y) && inside(p, x - 1.5, y) && inside(p, x, y - 1.5) && inside(p, x, y + 1.5) })
    for (const [j, p] of shapes[i]!.entries()) {
      const b = box(p), long = Math.max(b.w, b.h), s = seed + i * 31 + j, sl = slim(p)
      if (long < 7) continue
      if (sl.width < 4 && sl.long > sl.width * 5) { const run = spine(p); if (run) for (const q of seen(run, hidden)) stroke(ink, q, 0, q.L, { w: hand.firm * 0.45, load: load * 1.1, color: GALL, mask: Mask.open, seed: s }); continue }
      const all = runs(p, true), cut = all.flatMap((q) => seen(q, hidden)), whole = cut.length === all.length && cut.every((q, n) => Math.abs(q.L - all[n]!.L) < 6)
      contour(ink, whole ? all : cut, whole, { w: hand.firm * clamp(0.36 + long / 420, 0.38, 0.66), load: load * 1.25, seed: s, mask: () => Mask.open, light, out: turnsRight(p) ? 1 : -1, search: long > 60 ? 1 : 0, stray: 2.6, over: clamp(long * 0.05, 1, 8) })
      if (!whole && !cut.length) continue
      const cx = b.x + b.w / 2, cy = b.y + b.h / 2, reach = 0.5 * (Math.abs(light[0]) * b.w + Math.abs(light[1]) * b.h) + 1
      if (Math.min(b.w, b.h) > 12) hatch(ink, [p], false, { angle: (hand.angle + 3) * RAD, pitch: 4.6, w: hand.hatch * 0.72, mask: Mask.open, seed: s, light, len: 60, bow: hand.curved ? 0.07 * (r.f.bulge ?? 0) : 0, tone: (x, y) => (within(x, y) ? 0.72 * ease(-0.05, 0.95, -((x - cx) * light[0] + (y - cy) * light[1]) / reach) * load - 0.05 : -1) }, later.filter((_, q) => meets(boxes[q]!, b)))
    }
  })
}
/** The same thing seen from one side: narrower, leaning after the eye, with the marks of its stuff. */
function otherSide(m: Margin, own: ReadonlySet<number>, stage: Stage, x: number, y: number, r: number, s: number) {
  const B = boxOf(m.regions.filter((q) => own.has(q.f.object ?? -1) && !q.back && q.f.mat !== M.shadow).flatMap((q) => q.f.paths)), side = unit(s, 1) < 0.5 ? -1 : 1, thin = lerp(0.52, 0.74, unit(s, 2)), k = clamp(Math.min((r * 1.8) / (B.w * thin), (r * 1.55) / B.h), 0.08, 0.86), lean = side * lerp(0.10, 0.22, unit(s, 3))
  const t: Turn = (X, Y) => { const u = (X - B.x - B.w / 2) * side * thin * k; return [x + u, y + (Y - B.y - B.h / 2) * k + u * lean] }
  again(m, own, t, k, () => true, s, 0.5)
  if (m.made) worked(m.ink, turnedRound(m.made, t, k), { partOf: () => Mask.open, light: m.light, firm: stage.firm * 0.9, load: stage.load * 0.8, metal: stage.metal > 0.5, sign: s })
}
/** A corner of it, larger than it was drawn. */
function nearer(m: Margin, own: ReadonlySet<number>, x: number, y: number, r: number, s: number) {
  const parts = m.regions.filter((q) => own.has(q.f.object ?? -1) && !q.back && q.f.mat !== M.shadow && q.size > 8), B = boxOf(parts.flatMap((q) => q.f.paths)), big = [...parts].sort((a, b) => b.size - a.size)[0]; if (!big) return
  // where two pieces meet there is something to explain; of a single one the end that lies farthest out
  const tie = m.made?.lashings[0], small = parts.length > 1 ? parts.filter((q) => q !== big).sort((a, b) => b.size - a.size)[0]! : null, p = big.f.paths[0]!; let fx = tie?.x ?? (small ? small.b.x + small.b.w / 2 : 0), fy = tie?.y ?? (small ? small.b.y + small.b.h / 2 : 0)
  if (!tie && !small) for (let i = 0, d = 0; i < p.length; i += 2) { const q = Math.hypot(p[i]! - B.x - B.w / 2, p[i + 1]! - B.y - B.h / 2); if (q > d) { d = q; fx = lerp(p[i]!, B.x + B.w / 2, 0.3); fy = lerp(p[i + 1]!, B.y + B.h / 2, 0.3) } }
  const k = clamp((r * 2.7) / Math.max(B.w, B.h, 1), 0.7, 1.9), a = lerp(-0.22, 0.22, unit(s, 3)), c = Math.cos(a) * k, q = Math.sin(a) * k
  again(m, own, (X, Y) => { const u = X - fx, v = Y - fy; return [x + u * c - v * q, y + u * q + v * c] }, k, (X, Y) => Math.hypot(X - x, Y - y) < r * (0.74 + 0.5 * drift((Math.atan2(Y - y, X - x) + 3.2) * 1.7, s)), s, 0.55)
}
/** Of a portrait only the head is worth doing twice, and nothing takes the ground it stands on along. */
const GROUND = new Set<number>([M.ground, M.field, M.water, M.backdrop])
const keeps = (m: Margin, r: Region) => !GROUND.has(r.f.mat) && r.b.w < 960 && (m.objects[r.f.object!]?.kind !== 'face' || r.f.mat !== M.cloth)
const meets = (a: Box, b: Box) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h
const turnsRight = (p: Path) => { let a = 0; for (let i = 0, n = p.length; i < n; i += 2) a += p[i]! * p[(i + 3) % n]! - p[(i + 2) % n]! * p[i + 1]!; return a > 0 }

const STAYS_UP = new Set<Kind>(['face', 'house', 'castle', 'boat', 'tree', 'conifer', 'palm', 'flower', 'candle', 'figure', 'snowman', 'mushroom', ...BEASTS, 'duck', 'snail', 'chair', 'table', 'tent', 'campfire', 'cake', 'icecream'] as Kind[])

function study(m: Margin, x: number, y: number, r: number, k: number, nth: number): boolean {
  const o = m.objects[m.main], own = m.regions.filter((q) => q.f.object === m.main && !q.back)
  m.ink.keep(['study', m.seed, m.origin, m.stage.metal, m.light, k, nth, o?.kind ?? m.objects[0]?.kind, m.hand.angle, nth || !o ? 0 : sign(own.flatMap((q) => q.f.paths)), nth || !o ? 0 : own.map((q) => q.f.mat).join('')].join(), () => { figure(m, x, y, r, k, nth) })
  return true
}

function figure(m: Margin, x: number, y: number, r: number, k: number, nth: number): boolean {
  const { ink, objects, main, seed } = m, o = objects[main], s = hash(seed, k, 5)
  const nib = (w: number, load: number, n = 0): Nib => ({ w, load, color: GALL, mask: Mask.open, seed: s + n })
  if (!o || nth > 0 || o.parts.word) { diagram(m, o?.kind ?? m.objects[0]?.kind, x, y, r, k, nth, s); return true }
  // the thing itself, smaller and turned; what stands by itself is only mirrored and leant a little
  const all = m.regions.filter((q) => q.f.object === main && !q.back && q.f.mat !== M.shadow && q.f.paths.length && keeps(m, q)), B = all.length ? boxOf(all.flatMap((q) => q.f.paths)) : o.box
  if (m.sitter) m.sitter.study(m.stage, x, y - r * 0.12, r)
  const up = STAYS_UP.has(o.kind), cx = B.x + B.w / 2, cy = B.y + B.h / 2, scale = clamp(Math.min((r * 1.62) / B.w, (r * 1.36) / B.h), 0.1, up ? 0.8 : 0.62), a = up ? -0.13 : 0.62 + 0.5 * unit(s, 1), c = Math.cos(a) * scale, q = Math.sin(a) * scale
  if (!m.sitter) again(m, main, (X, Y) => { const u = up ? cx - X : X - cx, v = Y - cy; return [x + u * c - v * q, y - 6 + u * q + v * c] }, scale, () => true, s, 0.95)
  // what is built he sometimes measures: a line under it with its divisions, and the letters he refers to
  const w = r * 0.72, by = y + r * 0.84, measured = BUILT.has(o.kind) && unit(seed, 66) < 0.36
  if (measured) {
  rule(ink, x - w, by, x + w, by, nib(0.6, 0.62), 6)
  for (let i = 0; i <= 4; i++) rule(ink, x - w + (i * w) / 2, by - (i % 2 ? 3 : 5), x - w + (i * w) / 2, by + (i % 2 ? 3 : 5), nib(0.6, 0.8, i), 1)
  for (const [i, ch] of [...'amb'].entries()) write(ink, ch, x + w - i * w + 3, by + 17, 30, { size: 8, seed: s + i, ink: 1, mask: Mask.open })
  }
  if (measured && !up) { compass(ink, x, y - 6, r * 0.78, nib(0.5, 0.42, 9), 0.4 + unit(s, 3), 4.1); rule(ink, x - r * 0.8, y - 6, x + r * 0.8, y - 6, nib(0.45, 0.34, 10), 8) }
  const name = NAMES[o.kind]
  if (name) write(ink, name, x + (long(name) * 9.5) / 2, y - r * 0.9 + 2, 200, { size: 9.5, seed: s + 7, ink: 1.05, mask: Mask.open })
  return true
}

/* ------------------------------------------------------------------ figures that explain */

const BUILT = new Set<Kind>(['house', 'castle', 'bridge', 'boat', 'car', 'bicycle', 'airplane', 'balloon', 'umbrella', 'guitar', 'chair', 'table', 'tent'])
type Figure = 'ball' | 'wing' | 'branches' | 'braid' | 'eye' | 'valley' | 'knot' | 'circle' | 'birds' | Sidenote
/* What he turns to beside a thing. Several for each, so that no study stands on more than about one sheet in ten. */
const LIFE: Figure[] = ['hoof', 'skull', 'stride', 'eye', 'circle', 'shell'], PAWS: Figure[] = ['skull', 'eye', 'knot', 'shell', 'circle', 'stride'], CRAFT: Figure[] = ['joint', 'pulley', 'top', 'gear', 'pitcher', 'knot'], LIGHTS: Figure[] = ['ball', 'circle', 'birds', 'valley', 'gear']
const FITS: Partial<Record<Kind, Figure[]>> = {
  horse: LIFE, cow: LIFE, elephant: ['skull', 'circle', 'eye', 'shell', 'pulley'], rabbit: PAWS, bear: PAWS, duck: ['wing', 'braid', 'birds', 'shell'], snail: ['shell', 'braid', 'knot', 'branches'],
  chair: CRAFT, table: CRAFT, cup: ['pitcher', 'top', 'knot', 'shell', 'joint'], vase: ['pitcher', 'branches', 'shell', 'top', 'joint'], tent: ['pulley', 'knot', 'valley', 'joint'], campfire: ['braid', 'birds', 'pitcher', 'valley'], cake: ['pitcher', 'knot', 'top', 'gear'], icecream: ['shell', 'pitcher', 'knot', 'gear'],
  fish: ['braid', 'shell', 'eye', 'skull'], water: ['braid', 'birds', 'shell', 'valley'], eye: ['ball', 'circle', 'shell'], airplane: ['pulley', 'birds', 'gear', 'wing', 'braid'], bird: ['wing', 'birds', 'braid', 'skull'], butterfly: ['wing', 'branches', 'shell', 'birds'],
  sun: LIGHTS, moon: LIGHTS, star: LIGHTS, cloud: ['braid', 'birds', 'valley', 'shell'], rain: ['braid', 'valley', 'shell', 'pulley'],
}
/* and these have found theirs: two each, always the same */
const OWN: Partial<Record<Kind, Figure[]>> = {
  tree: ['branches', 'valley'], conifer: ['branches', 'valley'], palm: ['branches', 'braid'], flower: ['branches', 'knot'], boat: ['braid', 'birds'], heart: ['braid', 'knot'], face: ['eye', 'circle'], figure: ['circle', 'eye'], cat: ['eye', 'knot'], dog: ['eye', 'braid'], balloon: ['wing', 'ball'],
  house: ['valley', 'circle'], castle: ['valley', 'circle'], mountain: ['valley', 'braid'], hill: ['valley', 'braid'],
}
const TRIED: Figure[] = ['ball', 'wing', 'knot', 'braid', 'valley', 'birds', 'eye', 'circle'], ALSO = new Set<Kind>(['bicycle', 'car', 'apple', 'candle'])
const MUSINGS: Figure[] = ['gear', 'shell', 'pulley', 'knot', 'skull', 'braid', 'pitcher', 'valley', 'birds', 'top', 'eye', 'joint', 'circle', 'ball', 'stride', 'wing']

function diagram(m: Margin, kind: Kind | undefined, x: number, y: number, r: number, k: number, nth: number, s: number): void {
  const sheet = sheetOf(m), all = (kind && FITS[kind]) || MUSINGS, settled = kind && (OWN[kind] || ALSO.has(kind)), what = settled ? OWN[kind]?.[nth - (m.main >= 0 ? 1 : 0)] ?? TRIED[(k * 3 + hash(kind.length, kind.charCodeAt(0))) % TRIED.length]! : all[(hash(m.seed, m.origin, kind ? kind.charCodeAt(0) : 3, 11) + nth) % all.length]!
  if ((SIDENOTES as readonly string[]).includes(what)) return sidenote(m, what as Sidenote, x, y, r * 0.88, s)
  if (what === 'branches') branches(m, x, y, r, s)
  else if (what === 'braid') braid(m, x - r * 0.86, y - r * 0.55, r * 1.62, r * 1.05, s)
  else if (what === 'eye') gaze(sheet, x, y, r, s, x > 500 ? 1 : -1)
  else if (what === 'wing') wing(sheet, x, y, r * 0.86, s, x > 500 ? -1 : 1)
  else if (what === 'valley') valley(sheet, x - r * 0.96, y - r * 0.5, r * 1.92, r * 1.2, s)
  else if (what === 'knot') { knot(sheet, x, y, r * 0.8, 3, 8, 0.38, 0.05, s, 1.5); compass(m.ink, x, y, r * 0.98, { w: 0.5, load: 0.5, color: GALL, mask: Mask.open, seed: s }) }
  else if (what === 'circle') measure(sheet, x, y - r * 0.06, r * 0.8, s, 0.85)
  else if (what === 'birds') for (const [i, [u, v, b, l]] of ([[-0.42, -0.42, 0.95, 0.12], [0.36, -0.05, 0.4, -0.03], [-0.3, 0.52, -0.55, -0.14]] as const).entries()) bird(sheet, x + u * r, y + v * r, r * 0.74, b, l, s + i * 5)
  else ball(m, x, y, r * 0.86, s)
}
const sheetOf = ({ ink, light, hand }: Margin): Sheet => ({ ink, light, hatch: hand.hatch, firm: hand.firm, angle: hand.angle })

/** A board nobody has drawn on: he has been trying his pen, a knot, how a bird turns, how water falls into water. */
function middle(m: Margin) {
  const s = sheetOf(m), { room, seed } = m, taken = (x: number, y: number, w: number, h: number) => room.rect({ x, y, w, h })
  m.ink.keep(['middle', seed, m.stage.metal, m.hand.angle, m.light].join(), () => {
  measure(s, 500, 366, 208, seed + 3, 0.6)
  knot(s, 500, 366, 146, 5, 12, 0.36, 0.036, seed + 5, 1.7)
  for (const [i, [x, y, r, beat, lean]] of ([[768, 330, 66, 0.92, 0.1], [858, 372, 70, 0.34, -0.04], [938, 330, 62, -0.5, -0.16]] as const).entries()) bird(s, x, y, r, beat, lean, seed + 20 + i * 5)
  braid(m, 58, 300, 206, 132, seed + 8)
  trials(s, 392, 660, 216, seed + 9)
  })
  room.disc(500, 366, 216)
  taken(722, 268, 258, 142)
  taken(40, 286, 240, 160)
  taken(386, 650, 230, 84)
  room.settle()
}

/** A ball and a lamp: where the light strikes, where it only grazes, and the shadow it throws. */
export function ball({ ink, light, hand }: Margin, x: number, y: number, r: number, s: number) {
  const nib = (w: number, load: number, n = 0): Nib => ({ w, load, color: GALL, mask: Mask.open, seed: s + n }), R = r * 0.5, bx = x + r * 0.16, by = y + r * 0.1, lx = x - r * 0.98, ly = y - r * 0.95
  compass(ink, bx, by, R, nib(1.05, 1.5)); compass(ink, bx + 1, by - 0.7, R * 1.02, nib(0.5, 0.6, 1), 2, 4.4)
  const p = new Float32Array(96) as Path
  for (let i = 0; i < 48; i++) { const a = (i / 48) * Math.PI * 2; p[i * 2] = bx + Math.cos(a) * R; p[i * 2 + 1] = by + Math.sin(a) * R }
  const shade = (X: number, Y: number) => { const u = (X - bx) / R, v = (Y - by) / R, z = Math.sqrt(Math.max(0, 1 - u * u - v * v)), n = u * light[0] * 0.72 + v * light[1] * 0.72 + z * 0.69; return ease(0.62, -0.15, n) - 0.35 * ease(0.86, 1, u * u + v * v) }
  hatch(ink, [p], false, { angle: hand.angle * RAD, pitch: 4.7, w: hand.hatch * 0.8, mask: Mask.open, seed: s, light, bow: hand.curved ? 0.1 : 0, len: 200, tone: (X, Y) => 0.95 * shade(X, Y) - 0.06 })
  hatch(ink, [p], false, { angle: (hand.angle + 11) * RAD, pitch: 4.4, w: hand.hatch * 0.65, mask: Mask.open, seed: s + 1, light, bow: hand.curved ? 0.08 : 0, len: 90, tone: (X, Y) => 1.7 * (shade(X, Y) - 0.62) })
  // rays that graze the ball, and the cone of shadow behind it
  const dx = bx - lx, dy = by - ly, d = Math.hypot(dx, dy), a = Math.atan2(dy, dx), t = Math.asin(R / d), far = r * 1.02
  compass(ink, lx, ly, 3.4, nib(0.6, 1.3, 2))
  for (const e of [-1, 1]) { const b = a + e * t, L = Math.sqrt(d * d - R * R); rule(ink, lx + Math.cos(b) * 7, ly + Math.sin(b) * 7, lx + Math.cos(b) * (L + far * 0.8), ly + Math.sin(b) * (L + far * 0.8), nib(0.55, 0.66, 3 + e), 0) }
  for (const e of [-0.55, 0, 0.55]) { const b = a + e * t, L = d - R * Math.sqrt(1 - e * e) - 2; rule(ink, lx + Math.cos(b) * 7, ly + Math.sin(b) * 7, lx + Math.cos(b) * L, ly + Math.sin(b) * L, nib(0.45, 0.5, 8 + e * 4), 0) }
  // the cone of shadow, hatched
  const c0 = a - t, c1 = a + t, L = Math.sqrt(d * d - R * R), cone: number[] = []
  for (let i = 0; i <= 10; i++) { const b = lerp(c1, c0, i / 10), k = Math.cos((i / 10 - 0.5) * 2 * 1.35) * R * 0.95; cone.push(lx + Math.cos(b) * (lerp(L, d, Math.sin((i / 10) * Math.PI)) + k * 0.6), ly + Math.sin(b) * (lerp(L, d, Math.sin((i / 10) * Math.PI)) + k * 0.6)) }
  cone.push(lx + Math.cos(c0) * (L + far * 0.7), ly + Math.sin(c0) * (L + far * 0.7), lx + Math.cos(c1) * (L + far * 0.7), ly + Math.sin(c1) * (L + far * 0.7))
  hatch(ink, [new Float32Array(cone) as Path], false, { angle: 7 * RAD, pitch: 5, w: hand.hatch * 0.7, mask: Mask.open, seed: s + 5, light, len: 90, tone: (X, Y) => 0.6 - 0.5 * ease(R, far * 1.1, Math.hypot(X - bx, Y - by)) })
  for (const [i, [ch, X, Y]] of ([['a', lx - 4, ly - 6], ['b', bx - R * 0.8, by - R * 0.95], ['c', bx + R * 0.6, by + R * 1.2], ['d', bx + R * 1.75, by + R * 1.2]] as const).entries()) write(ink, ch, X + 6, Y, 30, { size: 8.4, seed: s + i, ink: 1.05, mask: Mask.open })
}

/** All the branches of a tree at every stage of its height, put together, are as thick as the trunk. */
export function branches({ ink, light }: Margin, x: number, y: number, r: number, s: number) {
  const nib = (w: number, load: number, n = 0): Nib => ({ w, load, color: GALL, mask: Mask.open, seed: s + n }), by = y + r * 0.86
  const grow = (X: number, Y: number, a: number, l: number, w: number, d: number, id: number) => {
    const bow = (unit(s, id, 1) - 0.5) * 0.24, ex = X + Math.cos(a) * l, ey = Y + Math.sin(a) * l, run = new Run(), nx = -Math.sin(a), ny = Math.cos(a)
    for (let i = 0; i <= 6; i++) { const t = i / 6, b = Math.sin(t * Math.PI) * bow * l; run.push(lerp(X, ex, t) + nx * b, lerp(Y, ey, t) + ny * b) }
    if (w > 1.6) for (const e of [-1, 1]) stroke(ink, run, 0, run.L, { ...nib(e > 0 === light[0] < 0 ? 0.95 : 0.6, 1.35, id * 2 + (e > 0 ? 1 : 0)) }, (q) => e * lerp(w, w * 0.72, q / run.L), [2, 5])
    else stroke(ink, run, 0, run.L, nib(0.55, 1.1, id), undefined, [2, 9])
    if (!d) return
    const spread = 0.42 + 0.16 * unit(s, id, 2), k = 0.76 + 0.1 * unit(s, id, 3)
    grow(ex, ey, a - spread, l * k, w * 0.62, d - 1, id * 2); grow(ex, ey, a + spread * (0.8 + 0.4 * unit(s, id, 4)), l * k, w * 0.62, d - 1, id * 2 + 1)
  }
  grow(x, by, -Math.PI / 2, r * 0.52, r * 0.085, 4, 1)
  // arcs from the foot of the trunk mark the stages
  for (let i = 1; i <= 4; i++) compass(ink, x, by, r * (0.52 + 0.36 * (i - 1) * (1 - 0.06 * i)), nib(0.45, 0.4, 50 + i), -Math.PI / 2 - 0.62 - 0.05 * i, 1.24 + 0.1 * i)
}

/**
 * Water behind an obstacle, which he saw as plaited hair: three strands of many lines that dive under one another
 * while the whole widens, with curls thrown off to both sides where a strand turns.
 */
export function braid({ ink, hand }: Margin, x: number, y: number, w: number, h: number, s: number) {
  const nib = (a: number, load: number, n = 0): Nib => ({ w: hand.firm * a, load, color: GALL, mask: Mask.open, seed: s + n })
  const f = 1.55, m = 6, wide = (u: number) => h * 0.36 * (0.16 + 0.84 * u ** 0.7), mid = (u: number) => y + h * (0.34 + 0.16 * u + 0.05 * Math.sin(u * 5)), phase = (u: number, j: number) => 2 * Math.PI * (f * u ** 0.86 + j / 3)
  const centre = (u: number, j: number) => Math.sin(phase(u, j)) * wide(u) * 0.62, half = (u: number, j: number) => wide(u) * (0.2 + 0.2 * Math.abs(Math.cos(phase(u, j)))), high = (u: number, j: number) => Math.cos(phase(u, j))
  for (let j = 0; j < 3; j++) for (let l = 0; l < m; l++) {
    const v = (l / (m - 1)) * 2 - 1
    let run = new Run(), n = 0
    const lay = () => { if (run.x.length > 3) stroke(ink, run, 0, run.L, nib(l === 0 || l === m - 1 ? 0.62 : 0.4, l === 0 || l === m - 1 ? 1.45 : 0.75 + 0.5 * unit(s, j, l, n), j * 40 + l * 7 + n), undefined, [2, 9], 5); run = new Run(); n++ }
    for (let i = 0; i <= 90; i++) {
      const u = i / 90, d = centre(u, j) + half(u, j) * v
      let under = false
      for (let k = 0; k < 3; k++) if (k !== j && high(u, k) > high(u, j) && Math.abs(d - centre(u, k)) < half(u, k)) under = true
      if (under || (u > 0.86 && unit(s, j, l) < (u - 0.86) * 7)) lay()
      else run.push(x + w * (0.02 + 0.98 * u), mid(u) + d)
    }
    lay()
  }
  // curls, wound from the middle outward and let go down the stream
  for (let i = 0; i < 7; i++) {
    const u = 0.22 + 0.11 * i, way = i % 2 ? 1 : -1, r = wide(u) * (0.34 + 0.12 * unit(s, i, 5)), cx = x + w * u, cy = mid(u) + way * (wide(u) * 1.02 + r * 0.5)
    for (let q = 0; q < 3; q++) {
      const run = new Run(), turns = 1.35 - 0.22 * q
      for (let k = 0; k <= 26; k++) { const t = k / 26, a = way * (-t * turns * 2 * Math.PI - 0.4) + Math.PI * 0.5 * way, c = r * (0.1 + 0.2 * q + (0.9 - 0.12 * q) * t); run.push(cx + Math.cos(a) * c, cy + Math.sin(a) * c * 0.78) }
      const last = run.x.length - 1, ex = run.x[last]!, ey = run.y[last]!
      for (let k = 1; k <= 6; k++) run.push(ex + r * 0.42 * k * (0.8 + 0.2 * q), ey + way * r * 0.16 * Math.sin(k * 0.7) + (mid(Math.min(1, u + 0.05 * k)) - mid(u)))
      stroke(ink, run, 0, run.L, nib(q ? 0.38 : 0.55, q ? 0.8 : 1.35, 200 + i * 4 + q), undefined, [2, 26], 4)
    }
  }
  // the board that parts it
  for (const [i, [x0, y0, x1, y1]] of ([[-0.04, 0.04, 0.03, 0.2], [0.03, 0.2, 0.03, 0.56], [0.03, 0.56, -0.04, 0.42], [-0.04, 0.42, -0.04, 0.04]] as const).entries()) rule(ink, x + x0 * w, y + y0 * h, x + x1 * w, y + y1 * h, nib(0.6, 1.5, 300 + i), 1.5)
}
