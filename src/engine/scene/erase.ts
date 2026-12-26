/** What an eraser leaves of the strokes drawn before it. */
import { markPath } from '../shapes.ts'
import type { Mark } from '../types.ts'
import { isShape } from './clean.ts'

/** Where erasers went is entered in a grid of small squares that reaches as far beyond the paper as a stroke can. HALF: from the middle of a square to its corner. */
const CELL = 6, FROM = -200, N = 234, HALF = CELL * 0.71
/** So many rows of squares are entered exactly, six thousand moves of the widest eraser in the studio; after that it goes in longer steps. */
const EXACT = 200_000
/** So many lines are noted for a square that they only reach into, a few more than the wildest rubbing needs; after that its middle decides. */
const NOTES = 64
/** The most strokes we keep, as many as a drawing may have marks: a comb of thin lines leaves tens of thousands of pieces, and the smallest are crumbs. */
const MOST = 1500

/** Squares rubbed out from edge to edge; for the others how many lines reach into them, and the place of the last note. */
const whole = new Uint8Array(N * N), many = new Uint8Array(N * N), last = new Int32Array(N * N)
/** A note: which line, and the place of the note before. A line: x, y, dx, dy, its length squared and half its width squared. */
let notes: number[] = [], lines: number[] = [], rows = 0

const known = new WeakMap<Mark, { by: Mark[]; left: Mark[] }>()

/** Each mark with the pieces that survive the erasers after it: itself when nothing touched it. */
export function survivors(marks: readonly Mark[]): Mark[][] {
  const out: Mark[][] = [], later: Mark[] = [], pieces: Mark[] = []
  let entered = -1, by: Mark[] = []
  for (let i = marks.length - 1; i >= 0; i--) {
    const m = marks[i]!
    if (m.t === 'eraser') { later.push(m); out[i] = [m]; continue }
    if (!later.length || m.t === 'fill') { out[i] = [m]; continue }
    let k = known.get(m)
    if (!k || k.by.length !== later.length || !k.by.every((e, j) => e === later[j])) {
      if (entered < 0) { wipe(); entered = 0 }
      while (entered < later.length) enter(later[entered++]!)
      if (by.length !== later.length) by = later.slice()
      known.set(m, (k = { by, left: cut(m) }))
    }
    out[i] = k.left
    if (k.left[0] !== m) for (const piece of k.left) pieces.push(piece)
  }
  const room = Math.max(300, MOST - out.reduce((n, left, i) => n + (left[0] === marks[i] ? 1 : 0), 0))
  if (pieces.length <= room) return out
  const most = new Set(pieces.sort((a, b) => b.p.length - a.p.length).slice(0, room))
  return out.map((left, i) => left.filter((m) => m === marks[i] || most.has(m)))
}

function wipe() {
  whole.fill(0)
  many.fill(0)
  last.fill(0)
  notes = [0, 0] // the first place stands for none
  lines = []
  rows = 0
}

function enter({ p, s }: Mark) {
  const end = p.length - 3, r = s / 2
  let x = p[0]!, y = p[1]!
  if (!end) line(x, y, 0, 0, r)
  for (let i = 3; i <= end; i += 3) {
    const dx = p[i]! - x, dy = p[i + 1]! - y
    // on the same spot again, there is nothing more to rub out
    if (i < end && (rows > EXACT ? Math.hypot(dx, dy) < r / 3 : !dx && !dy)) continue
    line(x, y, dx, dy, r)
    x = p[i]!
    y = p[i + 1]!
  }
}

function line(x: number, y: number, dx: number, dy: number, r: number) {
  const id = lines.length, l = dx * dx + dy * dy, lean = l ? (dy < 0 ? dx : -dx) / Math.sqrt(l) : 0
  lines.push(x, y, dx, dy, l, r * r)
  // how far a line of that half width goes to the left (-1) or to the right (1) at one height, in squares; not a number where it does not go at all
  const reach = (h: number, half: number, side: number) => {
    const t = dy ? Math.max(0, Math.min(1, (h - side * half * lean) / dy)) : +(side * dx > 0)
    return (x + dx * t + side * Math.sqrt(half * half - (h - dy * t) ** 2) - FROM) / CELL - 0.5
  }
  const from = Math.max(0, Math.floor((Math.min(y, y + dy) - r - HALF - FROM) / CELL)), to = Math.min(N - 1, Math.floor((Math.max(y, y + dy) + r + HALF - FROM) / CELL))
  rows += Math.max(0, to - from + 1)
  for (let row = from; row <= to; row++) {
    const h = FROM + (row + 0.5) * CELL - y, at = row * N, b = Math.min(N - 1, Math.floor(reach(h, r + HALF, 1)))
    let a0 = Infinity, b0 = -1
    if (r > HALF) {
      a0 = Math.max(0, Math.ceil(reach(h, r - HALF, -1)))
      b0 = Math.min(N - 1, Math.floor(reach(h, r - HALF, 1)))
      if (a0 <= b0) whole.fill(1, at + a0, at + b0 + 1); else a0 = Infinity
    }
    for (let i = Math.max(0, Math.ceil(reach(h, r + HALF, -1))); i <= b; i++) {
      if (i === a0) { i = b0; continue }
      const c = at + i
      if (whole[c]) continue
      if (many[c]! < NOTES) { many[c]!++; notes.push(id, last[c]!); last[c] = notes.length - 2 } else if (under(id, FROM + (i + 0.5) * CELL, FROM + (row + 0.5) * CELL)) whole[c] = 1
    }
  }
}

/** Does a point lie under this line? */
function under(k: number, x: number, y: number): boolean {
  const ax = lines[k]!, ay = lines[k + 1]!, dx = lines[k + 2]!, dy = lines[k + 3]!, l = lines[k + 4]!, t = l ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / l)) : 0
  return (ax + dx * t - x) ** 2 + (ay + dy * t - y) ** 2 < lines[k + 5]!
}

const square = (v: number) => Math.max(0, Math.min(N - 1, Math.floor((v - FROM) / CELL)))
function rubbed(x: number, y: number): boolean {
  const c = square(y) * N + square(x)
  if (whole[c]) return true
  for (let k = last[c]!; k; k = notes[k + 1]!) if (under(notes[k]!, x, y)) return true
  return false
}

function cut(m: Mark): Mark[] {
  const { pts, closed } = markPath(m), n = pts.length / 2, broad = m.s >= 15 || m.t === 'spray', press = (i: number) => (isShape(m) ? 0.5 : m.p[i * 3 + 2]!), pieces: number[][] = []
  let run: number[] = [], all = 0, gone = 0
  const step = (x: number, y: number, q: number) => {
    all++
    if (!rubbed(x, y)) { if (!broad) run.push(x, y, q); return }
    gone++
    if (run.length) pieces.push(run)
    run = []
  }
  // evenly spaced points, shape tools included
  for (let i = 0; i < (closed ? n + 1 : n); i++) {
    const a = i % n, x = pts[a * 2]!, y = pts[a * 2 + 1]!, q = press(a)
    if (!i) { step(x, y, q); continue }
    const u = pts[i * 2 - 2]!, v = pts[i * 2 - 1]!, r = press(i - 1), k = Math.max(1, Math.ceil(Math.hypot(x - u, y - v) / 5))
    for (let s = 1; s <= k; s++) step(u + ((x - u) * s) / k, v + ((y - v) * s) / k, r + ((q - r) * s) / k)
  }
  if (run.length) pieces.push(run)
  if (!gone) return [m]
  // paint is rubbed out where it lies; only when next to nothing is left is it gone
  if (broad) return gone > 0.88 * all ? [] : [m]
  // a loop that was cut once is one line again, not two
  if (pieces.length > 1 && closed && !rubbed(pts[0]!, pts[1]!)) { const end = pieces.pop()!; pieces[0] = [...end, ...pieces[0]!.slice(3)] }
  const long = (q: number[]) => { let l = 0; for (let i = 3; i < q.length; i += 3) l += Math.hypot(q[i]! - q[i - 3]!, q[i + 1]! - q[i - 2]!); return l }
  return pieces.filter((q) => long(q) > Math.max(9, m.s * 1.6)).map((q) => ({ ...m, t: isShape(m) ? 'pen' : m.t, p: q }))
}
