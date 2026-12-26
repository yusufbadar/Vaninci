/** Drawn lines, painted: a contour becomes a chain of loaded strokes that swell, skip and overlap like the rest of his paint. */
import { hex, mix, shade } from '../../color.ts'
import type { Line, Path, RGB } from '../../types.ts'
import { DAB_FLOATS, Foot } from './hand.ts'
import { isRope, MOST_INK, rope } from './marks.ts'

/** Contours that are drawn like any other but do not pull the strokes beside them along. */
export const quiet = new WeakSet<Line>()
/** Lines the pen draws with watered ink, and how clear it dries. */
export const faint = new WeakMap<Line, number>()
/** How broad the nib is that letters are written with. */
export const nib = new WeakMap<Line, number>()
const roleOf = (l: Line) => (quiet.has(l) ? 'contour' : l.role)

export interface LineHand {
  width: number
  color: RGB
  color2: RGB
  foot: readonly [number, number]
  /** longest single stroke */
  piece: number
  overlap: number
  wobble: number
  vary: number
  height: number
  dry: number
  soft: number
  /** set the whole line aside by this much */
  shift?: number
  /** share of strokes left out */
  skip?: number
  /** the brush is pressed and eased as the line runs, over a hand's breadth: 0 even .. 1; where it is eased most it leaves the canvas */
  swell?: number
  /** other tubes that find their way into the line */
  also?: RGB[]
  /** how clear diluted ink dries, 0 .. 0.9 */
  wet?: number
}

/** Append one line to `out`. Strokes are arcs, so a piece ends where the line turns too sharply for one sweep of the wrist. */
export function paintLine(out: number[], l: Line, h: LineHand, morph: number, seed: number) {
  const n = l.pts.length >> 1, src = l.pts, from = l.from
  if (n < 2) return
  const X = (i: number) => (from && morph < 1 ? from[i * 2]! + (src[i * 2]! - from[i * 2]!) * morph : src[i * 2]!)
  const Y = (i: number) => (from && morph < 1 ? from[i * 2 + 1]! + (src[i * 2 + 1]! - from[i * 2 + 1]!) * morph : src[i * 2 + 1]!)
  let s = (seed * 2654435761) >>> 0
  const rnd = () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), s | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
  // slow noise along the line, -1..1; it starts where the line starts, so a line that grows keeps what it has
  const knob = (k: number) => { const t = Math.sin(k * 127.1 + (seed % 9973) * 0.731) * 43758.5453; return (t - Math.floor(t)) * 2 - 1 }, press1 = (a: number) => { const k = Math.floor(a), f = a - k; return knob(k) + (knob(k + 1) - knob(k)) * f * f * (3 - 2 * f) }
  let gone = 0
  for (let i = 0, guard = 0; i < n - 1 && guard < 3000; guard++) {
    const want = h.piece * (0.6 + 0.7 * rnd())
    let j = i + 1, run = Math.hypot(X(j) - X(i), Y(j) - Y(i))
    while (j < n - 1 && run < want) {
      const ax = X(j) - X(j - 1), ay = Y(j) - Y(j - 1), bx = X(j + 1) - X(j), by = Y(j + 1) - Y(j), bl = Math.hypot(bx, by)
      if ((ax * bx + ay * by) / (Math.hypot(ax, ay) * bl + 1e-6) < 0.6 || Math.hypot(X(j + 1) - X(i), Y(j + 1) - Y(i)) < (run + bl) * 0.88) break
      run += bl; j++
    }
    const x0 = X(i), y0 = Y(i), x1 = X(j), y1 = Y(j), dx = x1 - x0, dy = y1 - y0, len = Math.hypot(dx, dy) || 1e-3, nx = -dy / len, ny = dx / len, m = (i + j) >> 1, odd = (i + j) & 1
    // the point halfway tells how much the stroke bows
    const mx = odd ? (X(m) + X(m + 1)) / 2 : X(m), my = odd ? (Y(m) + Y(m + 1)) / 2 : Y(m), sag = (j - i > 1 ? (mx - (x0 + x1) / 2) * nx + (my - (y0 + y1) / 2) * ny : 0) + (rnd() - 0.5) * Math.min(3, len * 0.05) * h.wobble
    const L = len * (1 + h.overlap) + h.width * 0.8, off = (rnd() - 0.5) * 2 * h.wobble + (h.shift ?? 0), firm = h.swell ? press1((gone + run / 2) / 64) : 0, press = (l.press ? (l.press[i]! + l.press[m]! + l.press[j]!) / 3 : 1) * (1 + firm * (h.swell ?? 0))
    gone += run
    const w = h.width * press * (1 + (rnd() - 0.5) * 2 * h.vary), back = rnd() < 0.3, v = (rnd() - 0.5) * 0.08, tube = h.also && rnd() < 0.45 ? mix(h.color, h.also[Math.floor(rnd() * h.also.length * 0.999)]!, 0.55) : h.color, a = shade(tube, v), b = shade(h.color2, v)
    if (rnd() >= (h.skip ?? 0) && firm * (h.swell ?? 0) > -0.40) out.push((x0 + x1) / 2 + nx * off, (y0 + y1) / 2 + ny * off, Math.atan2(dy, dx) + (back ? Math.PI : 0) + (rnd() - 0.5) * 0.05, ((back ? -4 : 4) * sag) / L, L, w, h.foot[0] + Math.floor(rnd() * h.foot[1] * 0.999) + (h.wet ? h.wet * (0.7 + 0.3 * rnd()) : 0), h.dry * (0.4 + 1.2 * rnd()) + Math.max(0, -firm) * (h.swell ?? 0) * 0.35, a[0], a[1], a[2], h.height * (0.7 + 0.6 * rnd()), b[0], b[1], b[2], h.soft, x0, y0, 0, rnd(), 0)
    i = j
  }
}

/** A line keeps its own strokes for as long as it starts where it starts, whatever is drawn before or after it. */
const seedOf = (l: Line, seed: number) => seed + Math.round(l.pts[0]! / 3) * 131 + Math.round(l.pts[1]! / 3) * 17011 + Math.round(l.width) * 7

const lengthOf = (p: Path) => { let l = 0; for (let i = 2; i < p.length; i += 2) l += Math.hypot(p[i]! - p[i - 2]!, p[i + 1]! - p[i - 1]!); return l }
/** The newest lines, as many as the board can show. */
const onTop = (lines: Line[]) => { let i = lines.length, ink = 0; while (i > 0 && ink < MOST_INK) ink += lengthOf(lines[--i]!.pts); return i ? lines.slice(i) : lines }

/** The same lines with a reed pen: one width of nib, dark ink, thinner for what is small. */
export function penLines(lines: Line[], morph: number, seed: number): Float32Array {
  const out: number[] = [], dark = hex('#3d3120'), mid = hex('#6d5c3e')
  onTop(lines).forEach((l) => {
    if (l.role === 'guide') return
    const k = seedOf(l, seed), base = { overlap: 0.06, wobble: 1.1, soft: 0.16, foot: Foot.pen, height: 0, dry: 0.16, color2: hex('#2c2215') }
    if (roleOf(l) === 'contour' || l.role === 'ink') {
      // one line that swells and thins, never two; what the visitor drew never breaks off. The edges of fields and hills are drawn with diluted ink: black is kept for things
      const land = (l.object ?? -1) < 0 && l.role !== 'ink', small = !land && l.width < 2.4 // a figure no taller than a door gets a finer pen than the door
      // a line that is nothing but itself is drawn with the broad side of the reed and gone over once more, or it is lost among the hatching
      const loose = l.role === 'ink', broad = nib.get(l), k1 = broad ? broad / 7 : 1
      if (loose) paintLine(out, l, { ...base, wobble: 1.7 * k1, width: 2.6 * k1, color: dark, wet: 0.1, piece: 46, vary: 0.4, swell: 0.3, skip: 0.3, shift: 3.4 * k1 }, morph, k + 5)
      paintLine(out, l, { ...base, wobble: 1.1 * k1, width: broad ?? (loose ? Math.min(7.5, Math.max(5.6, l.width * 0.95)) : land ? 3.2 : small ? 2.5 : Math.min(5.2, Math.max(3.2, l.width * 0.58))), color: land ? mix(dark, mid, 0.5) : dark, wet: land ? 0.5 : small ? 0.24 : 0.06, piece: 60, vary: loose ? 0.12 : 0.2, swell: loose ? 0.18 : 0.5 }, morph, k)
    } else paintLine(out, l, { ...base, width: Math.min(4.4, Math.max(2.2, l.width * 0.6)), color: mix(dark, mid, 0.3 + 0.65 * (faint.get(l) ?? 0)), wet: faint.get(l) ?? (l.role === 'accent' ? 0.42 : l.width < 3 ? 0.12 : 0.24), piece: 40, vary: 0.3, wobble: 0.4 }, morph, k)
  })
  return Float32Array.from(out)
}

/** How he handles each kind of line: dark swelling contours, loaded coloured strokes with an echo, small wet details. Contours go `under` the last lights, so that paint runs over them here and there. */
export function lineDabs(lines: Line[], morph: number, seed: number, night: number, under: boolean): Float32Array {
  const out: number[] = [], blue = hex(night > 0.5 ? '#1a2c5a' : '#2b4a86'), sea = hex(night > 0.5 ? '#10231f' : '#1f4a44')
  onTop(lines).forEach((l) => {
    if (l.role === 'guide' || (roleOf(l) === 'contour') !== under) return
    const k = seedOf(l, seed), base = { overlap: 0.1, wobble: 1, soft: 0.24 }, accent = l.role === 'accent'
    if (isRope(l)) return rope(out, l, morph, k)
    if (l.role === 'ink') {
      // a broad line is several strokes side by side; a dark blue echo under one edge makes it stand off the canvas
      const w = Math.max(9, l.width * 1.1), lanes = Math.max(1, Math.round(w / 9)), each = w / lanes
      paintLine(out, l, { ...base, width: Math.min(9, w * 0.8), color: mix(l.color, hex('#1b2c58'), 0.75), color2: blue, foot: Foot.bristle, piece: 64, vary: 0.4, height: 0.7, dry: 0.2, shift: w * 0.5, skip: 0.12 }, morph, k + 5)
      for (let n = 0; n < lanes; n++) paintLine(out, l, { ...base, width: each * 1.3, color: shade(l.color, (n - (lanes - 1) / 2) * -0.03), color2: shade(l.color, 0.1), foot: n & 1 ? Foot.bristle : Foot.butter, piece: 44, vary: 0.25, height: 1.3, dry: 0.09, shift: (n - (lanes - 1) / 2) * each }, morph, k + n * 3)
    } else if (roleOf(l) === 'contour') {
      // his are 3 to 6 mm broad, swell and break off (museum details); one unit is 0.92 mm
      const w = Math.max(6.4, l.width * 1.35)
      paintLine(out, l, { ...base, width: w, color: l.color, color2: shade(l.color, 0.13), foot: Foot.line, piece: 54, vary: 0.22, swell: 0.55, height: 1, dry: 0.18, also: [blue, sea] }, morph, k)
      // here and there he went over it again
      if (l.width > 3.5) paintLine(out, l, { ...base, wobble: 1.8, width: w * 0.7, color: shade(l.color, 0.05), color2: blue, foot: Foot.line, piece: 40, vary: 0.4, height: 1, dry: 0.26, skip: 0.74, shift: w * 0.16, also: [blue, sea] }, morph, k + 7)
    } else paintLine(out, l, { ...base, wobble: 0.35, width: Math.max(accent ? 4.4 : 2.8, l.width), color: l.color, color2: shade(l.color, accent ? 0.08 : 0.06), foot: accent && l.width > 5 ? Foot.butter : Foot.line, piece: accent ? 40 : 34, vary: 0.28, height: 1, dry: 0.1 }, morph, k)
  })
  if (out.length % DAB_FLOATS) throw new Error('van Gogh: a line stroke has the wrong size')
  return Float32Array.from(out)
}
