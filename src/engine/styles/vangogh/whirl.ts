/**
 * A line that winds round itself is what he saw in the air: the whirl of The Starry Night (its grammar, not its layout). It is
 * laid in bands of separate dashes that run with the visitor's line: cream upon it, pale blue on both sides, and the dark of
 * the night where one turn meets the next. In Arles the bands are gold, and the reed pen draws them in rows of dashes.
 */
import { hex, hue, mix, rng, shade } from '../../color.ts'
import type { CleanStroke, Path, RGB } from '../../types.ts'
import { type Dabs, jit } from './dabs.ts'
import { Foot } from './hand.ts'
import type { ModeId } from './paintbox.ts'

const STEP = 6, turn = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))
/** the heading of a line at each of its points, how far it has turned until there, and how much it turned either way */
function turns(p: ArrayLike<number>) {
  const n = p.length / 2, way = new Float32Array(n), sum = new Float32Array(n); let all = 0
  for (let i = 0; i < n; i++) { const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1); way[i] = Math.atan2(p[b * 2 + 1]! - p[a * 2 + 1]!, p[b * 2]! - p[a * 2]!) }
  for (let i = 2; i < n; i += 2) { sum[i] = sum[i - 2]! + turn(way[i]! - way[i - 2]!); sum[i - 1] = (sum[i]! + sum[i - 2]!) / 2 }
  // taken over a longer piece, so that a shaky line counts as what it means
  const lean = (i: number) => { const a = Math.max(0, i - 2), b = Math.min(n - 1, i + 2); return Math.atan2(p[b * 2 + 1]! - p[a * 2 + 1]!, p[b * 2]! - p[a * 2]!) }
  for (let i = 2, was = lean(0); i < n; i += 2) { const now = lean(i); all += Math.abs(turn(now - was)); was = now }
  if (n > 1 && !(n & 1)) sum[n - 1] = sum[n - 2]!
  return { n, way, sum, all }
}
/** What has been closed for the painters was joined from its last point straight back to its first: take that out again. */
function reopened(q: CleanStroke): Path {
  if (!q.closed) return q.pts
  const p = q.pts, n = p.length / 2 - 1, way = (i: number) => Math.atan2(p[((i + 1) % n) * 2 + 1]! - p[(i % n) * 2 + 1]!, p[((i + 1) % n) * 2]! - p[(i % n) * 2]!)
  let from = 0, long = 0
  for (let i = 0, run = 0; i < n * 2; i++) { run = Math.abs(turn(way((i + 1) % n) - way(i % n))) < 0.008 ? run + 1 : 0; if (run > long && run < n) { long = run; from = i + 1 } }
  return long < 3 ? p : Float32Array.from({ length: (n - long) * 2 }, (_, k) => p[((from + (k >> 1)) % n) * 2 + (k & 1)]!)
}

export interface Whirl { pts: Path; /** its middle, and how far its turns reach */ x: number; y: number; reach: number }
const known = new WeakMap<CleanStroke, Whirl | null>()
/** One line that goes round one middle: 1.4 times when each turn is wider than the last, twice when it runs over itself. A ring is none, nor a row of loops. */
export function whirlOf(q: CleanStroke): Whirl | null {
  let w = known.get(q)
  if (w === undefined) known.set(q, (w = winding(q)))
  return w
}
function winding(q: CleanStroke): Whirl | null {
  if (!q.thin || q.tool === 'eraser' || q.pts.length < 48) return null
  const p = reopened(q), { sum, all, n } = turns(p), full = Math.abs(sum[n - 1]!)
  if (full < 8.8 || full < all * 0.62) return null
  // its first turn and its last, each with its own middle
  const part = (from: number, to: number) => { let x = 0, y = 0, k = 0, r = 0; const on: number[] = []; for (let i = 0; i < n; i++) { const t = Math.abs(sum[i]!); if (t >= from && t <= to) { on.push(i); x += p[i * 2]!; y += p[i * 2 + 1]!; k++ } } x /= k || 1; y /= k || 1; for (const i of on) r += Math.hypot(p[i * 2]! - x, p[i * 2 + 1]! - y) / k; return { x, y, r } }
  const a = part(0, 6.28), b = part(full - 6.28, full), hub = a.r < b.r ? a : b
  // fingers turn too, but not round a middle
  let round = 0; for (let i = 1; i < n; i++) round += turn(Math.atan2(p[i * 2 + 1]! - hub.y, p[i * 2]! - hub.x) - Math.atan2(p[i * 2 - 1]! - hub.y, p[i * 2 - 2]! - hub.x))
  if (Math.abs(round) < (Math.max(a.r, b.r) > 1.22 * hub.r && full > all * 0.76 ? 7.6 : 11)) return null
  // a tail that runs away from it is no turn
  let reach = 0; for (let i = 0; i < n; i++) { const t = Math.abs(sum[i]!), out = hub === a ? full - t : t; if (out > 0.5) reach = Math.max(reach, Math.hypot(p[i * 2]! - hub.x, p[i * 2 + 1]! - hub.y)) }
  return { pts: p, x: hub.x, y: hub.y, reach }
}

/** from the line outward: the crest, the light beside it, the blue, and the dark between two turns */
const BANDS: Record<ModeId, string[][]> = {
  saintremy: [['#f2ebc4', '#ece2ae', '#f4f0d8', '#f0e7bc', '#e8c65c'], ['#dbe4cc', '#c4dcdc', '#a9cbdc', '#e6e7c6'], ['#8fb8d6', '#749fcb', '#a9cbd0', '#5f8bc0'], ['#3b65a6', '#2c4f92', '#4f7cb6']],
  arles: [['#fbf1c4', '#f8e79a', '#fdf6dc', '#f6d660'], ['#f6d660', '#f3c93f', '#f8e08a', '#e9ab33'], ['#e9ab33', '#d9e0b0', '#efbc45', '#a9d0d0'], ['#2f74a6', '#4a90b8', '#6fb0c8']],
  reed: [['#33271a'], ['#4a3a26'], ['#6a5638'], ['#857350']],
}
const LANE = 6.4, BROAD = 30

export function whirl(d: Dabs, w: Whirl, mode: ModeId, own: RGB | null, id: number) {
  // blue and yellow make grey: in the air of Arles a cold crayon keeps to itself and has the light beside it
  const cold = mode === 'arles' && own !== null && hue(own) > 170 && hue(own) < 335
  const p = w.pts, { way, sum, n } = turns(p), pen = mode === 'reed', wide = new Float32Array(n), bow = new Float32Array(n), dark = hex('#2c2215')
  // the band is as broad as the room to the turn before, so what is there stays as it is while the line goes on
  for (let i = 0, room = 1e9; i < n; i++) {
    const a = Math.max(0, i - 4), b = Math.min(n - 1, i + 4); bow[i] = (sum[b]! - sum[a]!) / Math.max(1, (b - a) * STEP)
    if (!(i & 3)) for (let j = ((room = 1e9), Math.max(0, i - 4000)); j < i - 6; j += 2) { if (Math.abs(sum[i]! - sum[j]!) < 4.4) break; room = Math.min(room, (p[j * 2]! - p[i * 2]!) ** 2 + (p[j * 2 + 1]! - p[i * 2 + 1]!) ** 2) }
    const to = Math.min(BROAD, Math.max(4.5, Math.min(Math.sqrt(room) * 0.5, 0.85 / Math.max(1e-3, Math.abs(bow[i]!)))))
    wide[i] = i ? wide[i - 1]! + (to - wide[i - 1]!) * 0.16 : to
  }
  // from its edges to the crest, so that the line itself lies on top wherever turns touch
  for (let k = Math.ceil(BROAD / LANE) * 2; k >= 0; k--) {
    const lane = (k & 1 ? 1 : -1) * Math.ceil(k / 2), r = (d.rnd = rng(id + 311 + lane * 17)), u = r() * 6, v = r() * 6
    for (let at = r() * 4; at < n - 1; ) {
      const i = Math.min(n - 1, Math.round(at)), far = Math.abs(lane) * LANE / wide[i]!, q = r()
      const len = Math.min(pen ? 8 + 13 * q : 17 + 25 * q * q + (lane ? 6 : 0), 1.15 / Math.max(1e-3, Math.abs(bow[i]!))), m = Math.min(n - 1, i + Math.round(len / STEP / 2)), a = way[m]!
      at += (len * (pen ? (lane ? 1.5 : 1.12) : lane ? 0.95 : 0.78)) / STEP
      const t = far + (r() - 0.5) * 0.36, tone = !lane || t < 0.2 ? 0 : t < 0.5 ? 1 : t < 0.84 ? 2 : 3
      if (far > 1.06 || i + len / STEP > n + 1 || r() < (tone === 3 ? 0.3 : pen ? 0.12 * tone : 0.03)) continue
      const off = lane * LANE + 1.9 * Math.sin(at * 0.21 + u) + 1.1 * Math.sin(at * 0.53 + v), x = p[m * 2]! - Math.sin(a) * off, y = p[m * 2 + 1]! + Math.cos(a) * off, tones = BANDS[mode][tone]!, c = hex(tones[Math.floor(r() * tones.length * 0.999)]!)
      const bend = (-len * bow[m]!) / 2, slant = (r() - 0.5) * 0.14
      if (pen) { d.add({ x, y, angle: a + slant, bend, len, wid: (lane ? 2.9 - 0.4 * tone : 4.1) * (0.85 + 0.3 * r()), foot: Foot.pen, color: c, color2: dark, height: 0, soft: 0.17, dry: 0.06 + 0.05 * tone }); continue }
      const dye = own ? (mode === 'arles' ? [0.62, 0.8, 0.7, 0.8] : [0.34, 0.62, 0.85, 0.7])[tone]! : 0, wax = (h: RGB) => (!own || (cold && tone > 1) ? h : cold ? (tone ? shade(own, 0.13) : own) : mix(h, tone === 3 ? shade(own, -0.16) : own, dye))
      d.add({ x, y, angle: a + slant, bend, len, wid: (lane ? 5.4 : 7.4) + 1.8 * r(), foot: r() < 0.35 ? Foot.butter : Foot.bristle, color: jit(wax(c), r, 0.045, 0.02), color2: wax(hex(tones[1]!)), height: tone === 3 ? 0.9 : 1.55 - 0.15 * tone, dry: 0.04 + 0.05 * tone, soft: 0.19 })
    }
  }
}
