/**
 * What he would add to a poor doodle: dashes ringing every light, a cypress, dark edges on the hills, poppies, and
 * a whole night when the board is empty (research, section 9). Nothing here covers what the visitor drew: additions
 * go behind it or beside it, and shrink with scene.imagination.
 *
 * Dabs are placed here on the CPU and travel to the painter beside the composition.
 */
import { joined } from '../../objects/plain.ts'
import { chroma, deltaE, fromLab, hex, hue, mix, rng, shade, toLab } from '../../color.ts'
import { compose } from '../../compose.ts'
import { circle, curve, path, resample } from '../../shapes.ts'
import { inkOf } from '../../scene/clean.ts'
import type { Look, Role } from '../../style.ts'
import { BOARD_H, BOARD_W, Material, type CleanStroke, type Composition, type Fill, type Light, type Line, type Path, type RGB, type Scene, type SceneObject } from '../../types.ts'
import { bookOf, DRY, GROW, meet } from './arrivals.ts'
import { freeLines, openAir, seen, spray, sunflower } from './blossom.ts'
import { carved, isDot, runOf, wordsOf, write } from './letters.ts'
import { around, EARTH, embody, type Floor, floorOf, free as aloneIn, lay, meet as meets, patches, RUST, thingsOf } from './stand.ts'
import { whirl, whirlOf } from './whirl.ts'
import { chairs } from './chairs.ts'
import { Dabs, jit, On } from './dabs.ts'
import { DAB_FLOATS, Foot } from './hand.ts'
import { burn, flamesOf, ink } from './fire.ts'
import { brim, cheeks, haunches, HEADED, secondEye, zouave } from './heads.ts'
import { faint, quiet } from './lines.ts'
import { apples, bunches, necks, ponds } from './garden.ts'
import { ices } from './ices.ts'
import { aura, behindLine, boxOf, groundOf, holds, inside, paces, pieces, purse, Shelf, tubesFor, type Pay, type Ringed, type Rope } from './marks.ts'
import { carry, dayFor, FAIR, FLAT_STORM, HEAVY, JULY, STORM, wallFor, type ModeId, type Sitter } from './paintbox.ts'
import { headsOf, people } from './people.ts'
import { starOnTop } from './star.ts'

export const MAX_GLOWS = 64
/** A sky of more lights than this rings only the largest, and the rings show in no more pieces of sky than that. */
const MOST_LIGHTS = 24, MOST_SKIES = 12
const brightest = (all: Light[]) => { if (all.length <= MOST_LIGHTS) return all; const best = new Set([...all].sort((p, q) => q.r - p.r).slice(0, MOST_LIGHTS)); return all.filter((l) => best.has(l)) }
export interface Extra {
  dabs: Float32Array
  /** what lies over the drawn lines: blossom */
  front: Float32Array
  /** x, y, reach, strength of the light each lamp of heaven throws on the air around it, and its colour in OKLab */
  glows: Float32Array
  glowLab: Float32Array
  glowCount: number
  /** glows that belong to a light still arriving */
  fresh: boolean[]
  /** when the newest light arrived; dabs of lights that left, and when the last one did */
  born: number
  leaving: Float32Array
  left: number
  /** first frame painted at rest: nothing is arriving, everything is here */
  settle(): void
  night: number
  mood: Scene['mood']
  /** rain or lightning by day */
  storm: boolean
  horizon: number
  /** the day's own six tubes for the air, where it is not the usual July */
  tubes: string[] | null
}
const extras = new WeakMap<Composition, Extra>()
export const extraOf = (c: Composition) => extras.get(c)

const lightnessOf = (c: RGB) => toLab(c)[0]
/** Rings from the core outward, each a handful of tubes to pick from; the first keeps the light's own colour, so a visitor's red sun glows red. */
function ramp(c: RGB, night: number, kind: Light['kind'], air: RGB): RGB[][] {
  const h = (...a: string[]) => a.map((x) => hex(x)), own = (t: number, x: string) => mix(c, hex(x), t), near = (x: string, t = 0.4) => mix(hex(x), air, t)
  if (night < 0.5) return [[own(0.35, '#f7ee9e'), own(0.6, '#f3ea9c'), own(0.1, '#e9b93c')], [own(0.6, '#f1e9a6'), hex('#f2e9a8'), hex('#eee6b8')], h('#ebe7bd', '#dfe6b6', '#f3efce'), [hex('#d3e2c2'), hex('#e8ebd4'), near('#d9e6da', 0.2)], [near('#cfe0dc'), near('#bcd6de'), near('#e6ebe0', 0.25)], [near('#a9cbd6', 0.5), near('#c9dbe0', 0.5)]]
  const rim = [near('#a9d2c0', 0.18), near('#cfe2d8', 0.2), near('#86b4dc', 0.2), near('#b7cfe6', 0.2)]
  if (kind === 'star') return [[own(0.45, '#efe27a'), own(0.7, '#f0ecc0'), own(0.55, '#e2dc84')], h('#dfe3a0', '#e9ebd6', '#c3dbb0'), h('#bcd6b6', '#e6eae0', '#cfd9ea', '#d3dc98'), h('#dfe6ea', '#a9c4e4', '#b4d3bc'), rim]
  return [[own(0.5, '#e3e08c'), hex('#dfe09a'), own(0.35, '#e9dc7c')], h('#dfe2a2', '#d3dc9c', '#e6e4ac'), h('#c9dcaa', '#dfe3ae', '#b3d3b2'), h('#a9cfb4', '#c6dcc0', '#d3d98e', '#a3c6d6'), rim, rim]
}

/** The Sower's sun: lemon, gold and orange dabs that shoot outward, a little green where they meet the blue. */
const gold = (c: RGB): RGB[][] => [[mix(c, hex('#d9983a'), 0.6), mix(c, hex('#e0a83a'), 0.5), mix(c, hex('#c9862e'), 0.6)], [hex('#f0dc6a'), hex('#e9c94c'), hex('#f3e89a')], [hex('#e6bd45'), hex('#dfcf6a'), hex('#d9983a')], [hex('#cfc05a'), hex('#e0b04a'), hex('#b4be72')]]

/** A light, and what was drawn for it: the outline it has from the visitor, and how much wider and higher than a circle that is. */
type Lamp = Light & { color: RGB; id: number; horn?: Path; rim?: Path; wide?: number; high?: number }
/** While somebody draws a ring its size changes a little with every point: the strokes round it are counted for the nearest dozen, or they would all change places. */
const settled = (l: Lamp) => (l.rim ? Math.max(12, Math.round(l.r / 12) * 12) - l.r : 0)

/** The rim of a light in `n` directions from its middle: the same places however it was drawn, and from whichever end. */
function rimAt(p: Path, { x, y }: Light, n: number): Path {
  const out = new Float32Array(n * 2), m = p.length / 2
  for (let k = 0; k < n; k++) for (let i = 0, far = 0, a = (k / n) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); i < m; i++) {
    const j = (i + 1) % m, ux = p[i * 2]! - x, uy = p[i * 2 + 1]! - y, vx = p[j * 2]! - x, vy = p[j * 2 + 1]! - y, su = c * uy - s * ux, sv = c * vy - s * vx
    if (su * sv > 0 || su === sv) continue
    const t = su / (su - sv), q = (ux + (vx - ux) * t) * c + (uy + (vy - uy) * t) * s
    if (q > far) { far = q; out[k * 2] = x + c * q; out[k * 2 + 1] = y + s * q }
  }
  return out
}

/** With a pen a light is what you leave out: bare paper, ringed by ticks that turn to dots. */
function inkHalo(d: Dabs, l: Lamp, night: number, discs: Fill[], from: number, shaped: boolean, low: number, alone: boolean) {
  const { rim, wide = 1, high = 1 } = l, more = settled(l), edge = from + more
  // the crescent, or what the visitor drew: its own outline, gone over in short pulls of the pen
  for (const p of rim ? [rimAt(rim, l, Math.round((l.r + more) * 0.3 + 8))] : discs.map((f) => f.paths[0]!)) { const n = p.length / 2, hop = rim ? 1 : Math.max(2, Math.round(n / 14)), way = (k: number) => Math.atan2(p[((k + hop) % n) * 2 + 1]! - p[(k % n) * 2 + 1]!, p[((k + hop) % n) * 2]! - p[(k % n) * 2]!), swing = (a: number, b: number) => { const t = Math.atan2(Math.sin(b - a), Math.cos(b - a)); return Math.abs(t) > 1 ? 0 : t }
    // every pull bends as the rim does, or a moon has corners
    for (let k = 0; k < n; k += hop) { const j = (k + hop) % n, x = p[k * 2]!, y = p[k * 2 + 1]!, dx = p[j * 2]! - x, dy = p[j * 2 + 1]! - y, L = Math.hypot(dx, dy); if (L > 2 && L < l.r * 1.5 && y + dy / 2 < low) d.add({ x: x + dx / 2, y: y + dy / 2, angle: Math.atan2(dy, dx), bend: -(swing(way(k + n - hop), way(k)) + swing(way(k), way(k + hop))) / 4, len: L + 3, wid: (rim ? 3.3 : 2.8) + 0.8 * d.rnd(), foot: Foot.pen, color: hex(rim ? '#45361f' : '#54432a'), color2: hex('#35291a'), height: 0, soft: 0.16 }) } }
  const r = d.rnd, star = l.kind === 'star', dark = hex('#4a3c26'), thin = hex('#857350'), rings = star ? 2 : 4
  for (let k = 0, n = rim || discs.length || shaped || l.kind === 'lamp' ? 0 : Math.round(l.r * 0.5 + 7), a0 = r() * 6; k < n; k++) { const a = a0 + (k / n) * Math.PI * 2, L = ((2 * Math.PI * l.r) / n) * 0.98; if (l.y + Math.sin(a) * l.r < low) d.add({ x: l.x + Math.cos(a) * l.r, y: l.y + Math.sin(a) * l.r, angle: a + Math.PI / 2, bend: -L / (2 * l.r), len: L + 2, wid: star ? 2.6 : 3.4, foot: Foot.pen, color: dark, color2: hex('#2c2215'), height: 0, soft: 0.16 }) }
  // a sun that has the sheet to itself sends broken rays far over it, and every second one begins further out, where there is room
  if (alone && !star) for (let k = 0, n = 2 * Math.round((Math.PI * edge) / 5.5), a0 = r() * 6; k < n; k++) {
    const a = a0 + ((k + (r() - 0.5) * 0.5) / n) * Math.PI * 2, end = edge + 130 + 90 * r()
    for (let q = edge + (k & 1 ? 40 + 26 * r() : 7 + 7 * r()); q < end; ) {
      const t = (q - edge) / 220, L = (10 + 13 * r()) * (1 - 0.35 * t), at = q - more + L / 2; q += L + 5 + 6 * r() + 9 * t
      if (r() < 0.05 + 0.45 * t * t) continue
      d.add({ x: l.x + Math.cos(a) * at * wide, y: l.y + Math.sin(a) * at * high, angle: a + (r() - 0.5) * 0.14, len: L, wid: (3.3 - 1.1 * t) * (0.8 + 0.4 * r()), foot: Foot.pen, color: mix(dark, thin, 0.1 + 0.9 * t), color2: dark, height: 0, soft: 0.18, spin: [l.x, l.y, 1.2 / (from + 90)], on: On.air })
    }
  }
  else for (let i = 0; i < rings; i++) {
    const t = i / rings, q = from + (star ? 7 : 12) * (i + 1), n = Math.round((2 * Math.PI * q) / ((star ? 8 : 15) + 5 * t)), a0 = r() * 6
    for (let k = 0; k < n; k++) {
      if (r() < 0.10 + 0.25 * t) continue
      const a = a0 + ((k + (r() - 0.5) * 0.4) / n) * Math.PI * 2, rr = q + (r() - 0.5) * 3, ray = !star && night < 0.5, L = (star ? 6 : ray ? 11 : 13) * (1 - 0.45 * t) * (0.8 + 0.5 * r())
      d.add({ x: l.x + Math.cos(a) * rr, y: l.y + Math.sin(a) * rr, angle: (ray ? a : a + Math.PI / 2) + (r() - 0.5) * 0.2, len: L, wid: (star ? 2.2 : 2.9) * (0.8 + 0.4 * r()), foot: Foot.pen, color: mix(dark, thin, 0.3 + 0.7 * t), color2: dark, height: 0, soft: 0.18, spin: [l.x, l.y, (star ? 1 : 1.6) / q], on: On.air })
    }
  }
}

/** Radius of the fattest touch he sets in the middle of a star, and of the smallest star that keeps its points in ink. */
const KNOB = 15, STARRY = 14
/** Over the Rhone a star is a pale knob of paint with thin rays flicked out of it. */
function sparks(d: Dabs, l: { x: number; y: number; r: number }, color: RGB) {
  const r = d.rnd, n = 11 + Math.floor(r() * 5), a0 = r() * 6
  for (let ring = 0; ring < 2; ring++) for (let k = 0; k < n; k++) {
    const a = a0 + ((k + ring * 0.5 + (r() - 0.5) * 0.4) / n) * Math.PI * 2, L = l.r * 0.7 + 5 + 6 * r(), q = l.r * (0.9 + 0.55 * ring) + L * 0.5
    d.add({ x: l.x + Math.cos(a) * q, y: l.y + Math.sin(a) * q, angle: a, len: L, wid: 2.6 + 1.4 * r(), foot: Foot.butter, color: jit(mix(color, hex(ring ? '#9fcf9c' : '#e6efb0'), 0.65), r, 0.04), height: 1.4, spin: [l.x, l.y, 0.02 * (r() < 0.5 ? 1 : -1)], on: On.air })
  }
  const knob = Math.min(l.r, KNOB)
  for (let i = 0; i < 3; i++) d.add({ x: l.x + (r() - 0.5) * 3, y: l.y + (r() - 0.5) * 3, angle: r() * 6, len: knob * 1.6, wid: knob * 1.1, foot: Foot.dab, color: jit(mix(color, hex('#f4f1cc'), 0.55), r, 0.04, 0), height: 1.6 })
}

/** The point on the open side of a crescent from which its inner curve looks round. */
const across = (l: { x: number; y: number; r: number }, horn: Path): [number, number] => { let x = 0, y = 0; for (let k = 0; k < horn.length; k += 2) { x += horn[k]!; y += horn[k + 1]! } const dx = l.x - (2 * x) / horn.length, dy = l.y - (2 * y) / horn.length, k = (1.7 * l.r) / Math.max(1e-3, Math.hypot(dx, dy)); return [l.x + dx * k, l.y + dy * k] }
/** Loose short dashes round a light: packed and touching at the core, single at the rim with sky between them. */
function halo(d: Dabs, l: Lamp, color: RGB, night: number, mode: ModeId, air: RGB, from: number, on: number, fire = false) {
  const { horn, rim, wide = 1, high = 1 } = l, more = settled(l), edge = from + more, size = l.r + more
  const r = d.rnd, star = l.kind === 'star', rays = fire || (mode === 'arles' && l.kind === 'sun')
  const cols = rays ? gold(color) : ramp(color, night, l.kind, air), any = (a: RGB[]) => a[Math.floor(r() * a.length * 0.999)]!, gap = star ? 5.0 : rays ? 10.5 : 6.6, len = star ? 15 : rays ? 21 : 29, wid = star ? 5.4 : 7.6
  const reach = fire ? size * 0.75 + 26 : star ? size * 1.9 + 9 + 12 * r() : Math.min(size * (rays ? 2.0 : mode === 'arles' ? 0.85 : 1.15), rim ? (rays ? 120 : 100) + 0.4 * size : 1e3) + (mode === 'arles' && !rays ? 20 : 30), turn = r() < 0.5 ? 1 : -1, oval = 0.035 * r(), tilt = r() * 6
  if (horn) { // inside a crescent short arcs lie along its inner curve, and none lies over it
    const [px, py] = across(l, horn)
    for (let q = l.r * 0.70; q < l.r * 2.7 && !d.full; q += gap * (0.85 + 0.35 * r())) for (let k = 0, L0 = Math.min(len, l.r * 0.62), n = Math.round((2 * Math.PI * q) / (L0 * 0.84)), a0 = r() * 7; k < n; k++) {
      const a = a0 + ((k + (r() - 0.5) * 0.6) / n) * Math.PI * 2, rr = q + (r() - 0.5) * gap * 0.6, x = px + Math.cos(a) * rr, y = py + Math.sin(a) * rr
      if (Math.hypot(x - l.x, y - l.y) > l.r + gap * 0.3) continue
      let L = L0 * (0.7 + 0.6 * r()); const over = (w: number) => inside(horn, px + Math.cos(a + w) * rr, py + Math.sin(a + w) * rr)
      if (over(0)) continue
      if (over(L / rr / 2) || over(-L / rr / 2)) L *= 0.45
      if (over(L / rr / 2) || over(-L / rr / 2)) continue
      d.add({ x, y, angle: a + Math.PI / 2 + (r() - 0.5) * 0.2, bend: -L / (3.2 * rr), len: L, wid: wid * (0.75 + 0.6 * r()), foot: r() < 0.5 ? Foot.butter : Foot.bristle, dry: 0.04 + 0.2 * r() * r(), color: jit(any(cols[r() < 0.45 ? 0 : 1]!), r, 0.035), color2: jit(any(cols[1]!), r), height: 1.2, soft: 0.16 + 0.3 * r(), on })
    }
  }
  for (let i = 0, q = edge + gap * 0.55; q < edge + reach && !d.full; i++, q += gap * (0.85 + 0.35 * r())) {
    const t = (q - edge) / reach, L0 = Math.min(len * (1.05 - 0.25 * t), q * 0.95), step = rays ? wid * 1.45 + t * 8 : L0 * (star ? 0.80 + 0.40 * t * t : 0.86 + 0.56 * t * t) + 1, n = Math.max(5, Math.round((2 * Math.PI * q) / step)), a0 = r() * 7
    for (let k = 0; k < n; k++) {
      if (r() < (fire ? 0.75 * t : Math.max(0, t - 0.5) * (star ? 0.45 : 0.6))) continue
      const L = L0 * (0.7 + 0.6 * r()), a = a0 + ((k + (r() - 0.5) * 0.6) / n) * Math.PI * 2, rr = q * (1 + oval * Math.sin(2 * a + tilt)) - more + (r() - 0.5) * gap * 0.75
      const at = Math.floor(Math.min(cols.length - 0.01, Math.max(0, (t + (r() - 0.5) * 0.36) * cols.length))), c1 = jit(any(cols[at]!), r, 0.035)
      d.add({ x: l.x + Math.cos(a) * rr * wide, y: l.y + Math.sin(a) * rr * high, angle: rays ? a + (r() - 0.5) * 0.12 : a + Math.PI / 2 + (r() - 0.5) * 0.24, bend: rays ? 0 : -L / (3.2 * q), len: L, wid: wid * (0.65 + 0.7 * r()) * (1.05 - 0.3 * t), foot: r() < 0.4 ? Foot.butter : Foot.bristle, dry: 0.04 + 0.34 * r() * r(), color: c1, color2: jit(any(cols[Math.min(cols.length - 1, at + (r() < 0.6 ? 1 : 0))]!), r), height: 1.35 - 0.4 * t, soft: 0.16 + 0.3 * r(), spin: [l.x, l.y, rays ? 0 : (turn * (star ? 1.4 : 2.4)) / q], on })
    }
  }
  // the heart of a star is one fat knob of paint, never more than the brush holds
  const knob = Math.min(l.r, KNOB)
  if (star) for (let i = 0; i < 3; i++) d.add({ x: l.x + (r() - 0.5) * knob * 0.5, y: l.y + (r() - 0.5) * knob * 0.5, angle: r() * 6, len: knob * (1.5 - 0.3 * i), wid: knob * (1.1 - 0.2 * i), foot: Foot.dab, color: jit(i ? mix(color, hex('#f0dc6a'), 0.3) : shade(color, -0.04), r, 0.03, 0), color2: shade(color, i ? 0.05 : -0.08), height: 1.5 })
}

/** Lights over water stand in it as columns of thick level dabs, close together at the far shore and looser toward us. */
function columns(d: Dabs, l: { x: number; y: number; r: number; kind: Light['kind'] }, top: number, night: number, color: RGB) {
  const r = d.rnd, star = l.kind === 'star', cols = (night > 0.5 ? ['#ecd55a', '#f3e79c', '#dba63a', '#a9b85a'] : ['#f4edc4', '#efdf8e', '#dfe4c0', '#b9d2b4']).map((c) => mix(hex(c), color, 0.2)), end = star ? top + 40 + 130 * r() : BOARD_H
  for (let y = top + 5; y < end; ) {
    const near = (y - top) / Math.max(1, BOARD_H - top), fade = star ? (y - top) / (end - top) : near * 0.6, half = (star ? 4 : l.r * 0.34) + (star ? 5 : 26) * near
    for (let k = 0, n = star ? 1 : 1 + Math.floor(1.8 * r()); k < n; k++) if (r() > 0.10 + 0.35 * fade) {
      const L = (star ? 11 : 20) * (0.7 + 0.7 * r()) * (0.8 + 0.7 * near)
      d.add({ x: l.x + (r() + r() - 1) * half * 1.5, y: y + (r() - 0.5) * 3, angle: (r() - 0.5) * 0.12, bend: (r() - 0.5) * 0.2, len: L, wid: (star ? 4.4 : 6.6) * (0.75 + 0.5 * r()) * (0.85 + 0.4 * near), foot: r() < 0.6 ? Foot.butter : Foot.bristle, color: jit(cols[Math.min(3, Math.floor(r() * (2.6 + 1.6 * fade)))]!, r, 0.035), color2: cols[1]!, dry: 0.08 + 0.2 * r(), height: 1.5, soft: 0.2, spin: [l.x, y, 1e-6], on: On.water })
    }
    y += (star ? 6.5 : 8.5) * (0.8 + 0.5 * r()) * (1 + 0.9 * near)
  }
}

/** What stands upside down in the water is no shape but a ladder of level touches, close together at the top and looser toward us (Starry Night over the Rhone, Fishing Boats at Sea). */
function ripples(d: Dabs, comp: Composition) {
  const seen = new Set(comp.fills.filter((f) => f.mat === Material.water && f.detail === 0.5 && f.flow?.mode === 'angle' && f.flow.force === 0.8 && f.paths.length > 0))
  if (!seen.size) return
  comp.fills = comp.fills.filter((f) => !seen.has(f))
  let left = 900
  for (const f of seen) for (const p of f.paths) {
    const [x0, y0, x1, y1] = boxOf(p), big = Math.min(1.7, Math.max(1, Math.sqrt((x1 - x0) * (y1 - y0)) / 130)), r = (d.rnd = rng(Math.round(x0) * 131 + Math.round(y0) * 7))
    for (let y = y0 + 4; y < y1 && left > 0; ) {
      const near = (y - y0) / Math.max(1, y1 - y0), cuts: number[] = []
      for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) if (p[i + 1]! > y !== p[j + 1]! > y) cuts.push(p[i]! + ((p[j]! - p[i]!) * (y - p[i + 1]!)) / (p[j + 1]! - p[i + 1]!))
      cuts.sort((a, b) => a - b)
      for (let k = 0; k + 1 < cuts.length; k += 2) for (let x = cuts[k]! - 4 + 22 * r() * near; x < cuts[k + 1]! - 3; ) {
        const L = Math.min((16 + 34 * r() * r()) * big, cuts[k + 1]! - x + 6)
        if (L > 6 && r() > 0.06 + 0.42 * near && left-- > 0) d.add({ x: x + L / 2 + (r() - 0.5) * 14 * near, y: y + (r() - 0.5) * 5, angle: (r() - 0.5) * 0.16, bend: (r() - 0.5) * 0.3, len: L, wid: (3.8 + 2.6 * r()) * big, foot: r() < 0.25 ? Foot.butter : Foot.bristle, color: jit(f.color, r, 0.045), color2: shade(f.color, 0.06), dry: 0.08 + 0.22 * r(), height: 1.1, soft: 0.22, spin: [x, y, 1e-6], on: On.water })
        x += L * (0.7 + 0.6 * r())
      }
      y += 4.8 * big * (0.8 + 0.5 * r()) * (1 + 0.8 * near)
    }
  }
}

interface Beam { a: number; q0: number; q1: number }
/** Take the drawn rays out of the picture and keep what they say: which way each one points and how far it reaches. */
function beamsOf(comp: Composition, l: Light): Beam[] {
  const out: Beam[] = [], mine = (f: Fill) => f.mat === Material.light && f.flow?.mode === 'rays' && Math.hypot(f.flow.at[0] - l.x, f.flow.at[1] - l.y) < l.r
  for (const f of [...comp.fills, ...comp.over]) if (mine(f)) for (const p of f.paths) {
    const n = p.length / 2, q = (k: number) => Math.hypot(p[(k % n) * 2]! - l.x, p[(k % n) * 2 + 1]! - l.y)
    if (inside(p, l.x, l.y)) { // a crown of spikes in one line: a ray at every tip
      let low = 0, best = 0, up = true; const give = l.r * 0.12
      for (let k = 1; k < n; k++) if (q(k) < q(low)) low = k
      best = low
      for (let i = low; i <= low + n; i++) {
        if (up ? q(i) > q(best) : q(i) < q(best)) best = i
        else if (up ? q(i) < q(best) - give : q(i) > q(best) + give) { if (up && q(best) > l.r * 1.2) out.push({ a: Math.atan2(p[(best % n) * 2 + 1]! - l.y, p[(best % n) * 2]! - l.x), q0: l.r * 1.08, q1: q(best) }); up = !up; best = i }
      }
      continue
    }
    let cx = 0, cy = 0, q0 = 1e9, q1 = 0
    for (let k = 0; k < n; k++) { cx += p[k * 2]! / n; cy += p[k * 2 + 1]! / n }
    const a = Math.atan2(cy - l.y, cx - l.x)
    for (let k = 0; k < n; k++) { const v = (p[k * 2]! - l.x) * Math.cos(a) + (p[k * 2 + 1]! - l.y) * Math.sin(a); q0 = Math.min(q0, v); q1 = Math.max(q1, v) }
    if (q1 - q0 > 6) out.push({ a, q0: Math.max(l.r * 1.04, q0), q1 })
  }
  if (out.length) { comp.fills = comp.fills.filter((f) => !mine(f)); comp.over = comp.over.filter((f) => !mine(f)) }
  return out.sort((p, q) => p.a - q.a)
}

/**
 * Rings of dashes that shoot out of the disc, each ring shorter, thinner and paler than the last. They are strong in the
 * directions the visitor chose, and between those a few slight ones close the ring.
 */
function shine(d: Dabs, l: Light, beams: Beam[], color: RGB, mode: ModeId, on: number) {
  const r = d.rnd, pen = mode === 'reed', gap = pen ? 5 : 4, ink = hex('#43351f')
  const strong = [mix(color, hex('#d9661f'), 0.62), mix(color, hex('#e8922c'), 0.6), mix(color, hex('#f1c343'), 0.7), mix(color, hex('#f6e59a'), 0.75)], slight = [mix(color, hex('#f0c94e'), 0.6), mix(color, hex('#f5e596'), 0.7), hex('#eee9bd'), hex('#d5e2c4')]
  const dash = (a: number, q: number, len: number, wid: number, c: RGB, c2: RGB, lift: number) => d.add({ x: l.x + Math.cos(a) * q, y: l.y + Math.sin(a) * q, angle: a + (r() - 0.5) * 0.1, bend: (r() - 0.5) * 0.14, len, wid, foot: pen ? Foot.pen : r() < 0.75 ? Foot.butter : Foot.bristle, dry: pen ? 0.1 : 0.03 + 0.12 * r(), color: pen ? ink : jit(c, r, 0.035, 0.01), color2: pen ? ink : c2, height: pen ? 0 : lift, soft: 0.17, spin: [l.x, l.y, 1e-6], on })
  beams.forEach((b, i) => {
    if (d.full) return
    const after = beams[(i + 1) % beams.length]!, turn = (after.a - b.a + Math.PI * 4) % (Math.PI * 2) || Math.PI * 2, end = reachOf(l, b)
    for (let k = 0, q = b.q0 + 2, len = Math.min(33, Math.max(15, (end - q) * 0.36)); k < 7 && q + len * 0.6 < end; k++, len = Math.max(7, len * 0.79)) {
      const ring = Math.min(3, k), next = Math.min(3, k + 1)
      dash(b.a, q + len / 2, len * 1.05, (pen ? 3.8 : 10.5 - 1.5 * ring) * (0.88 + 0.24 * r()), strong[ring]!, strong[next]!, 1.75 - 0.12 * ring)
      if (beams.length > 2 && turn < 2.4) for (let m = Math.max(0, Math.round((turn * (q + len / 2)) / (pen ? 17 : 15.5)) - 1), j = 1; j <= m; j++) if (r() < 0.95 - 0.08 * k) dash(b.a + (turn * (j + (r() - 0.5) * 0.36)) / (m + 1), q + len * (0.5 + 0.34 * r()), len * (0.66 + 0.24 * r()), (pen ? 2.4 : 7.2 - 0.7 * ring) * (0.8 + 0.4 * r()), slight[ring]!, slight[next]!, 1.35 - 0.1 * ring)
      q += len + gap
    }
  })
}
/** His rays go a little further than a pencil's. */
const reachOf = (l: Light, b: Beam) => b.q0 + Math.max(l.r * 0.95, (b.q1 - b.q0) * 1.4) + 10

/** A tall flame of dark green, its edge torn into tongues that all point up, brown and olive lines licking inside it. */
function cypress(cx: number, base: number, tip: number, w: number, role: (r: Role) => RGB, night: number, rnd: () => number, part: number): { fills: Fill[]; lines: Line[] } {
  const fills: Fill[] = [], lines: Line[] = [], ph = rnd() * 6, H = base - tip, lean = (rnd() - 0.5) * 0.5
  const axis = (t: number) => cx + w * (0.26 * Math.sin(t * 4.2 + ph) + lean * t)
  const wide = (t: number) => w * (t < 0.12 ? 0.78 + 1.8 * t : Math.pow(1 - (t - 0.12) / 0.88, 0.72))
  const n = Math.max(5, Math.round(H / 62))
  const side = (s: number) => {
    const p: number[] = []
    for (let i = 0; i < n; i++) {
      const o = (i + (s > 0 ? 0.45 : 0) + 0.25 * rnd()) / n, k = 0.78 + 0.1 * rnd()
      if (o > 0.93) break
      // each tongue swells as it climbs, stands clear of the tree at its tip, then the next begins behind it
      for (const [u, f] of [[0, k], [0.35, 1.02], [0.72, 1.06], [0.98, 0.98 + 0.14 * rnd()]] as const) { const t = o + u / n; if (t < 0.97) p.push(axis(t) + s * wide(t) * f, base - t * H) }
    }
    return p
  }
  const L = side(-1), R = side(1), back: number[] = []
  for (let i = R.length - 2; i >= 0; i -= 2) back.push(R[i]!, R[i + 1]!)
  const flow = { mode: 'flame' as const, at: [axis(0.5), base + 30, tip] as [number, number, number] }, dark = role('foliageDark')
  const foot = [cx + w * 0.8, base + 2, cx + w * 0.35, base + 13, cx - w * 0.2, base + 15, cx - w * 0.75, base + 4]
  fills.push({ type: 'fill', paths: [path([...L, axis(0.985) - 2, tip + H * 0.01, axis(1), tip - H * 0.03, axis(0.985) + 2, tip + H * 0.012, ...back, ...foot])], color: shade(dark, 0.055), color2: shade(dark, -0.03), grad: [cx - w, 0, cx + w, 0], mat: Material.foliage, bulge: 0.3, detail: 0.2, flow, part })
  const lick = (t0: number, t1: number, k: number, width: number, color: RGB, role: Line['role']) => { const p: number[] = []; for (let i = 0; i <= 5; i++) { const t = t0 + ((t1 - t0) * i) / 5; p.push(axis(t) + wide(t) * (k + 0.13 * Math.sin(i * 1.5 + ph + k * 5)), base - t * H) } lines.push({ pts: curve(p, false, 5), width, color, role, object: -1 }) }
  const inks = night > 0.5 ? ['#0d1720', '#4a3320', '#27443a', '#0f1d2a', '#5b6b3c'] : ['#12241f', '#6a4526', '#3f6a3c', '#152b33', '#8a9a48']
  for (let i = 0, m = Math.round(5 + H / 42); i < m; i++) { const t0 = Math.pow(rnd(), 1.3) * 0.7, k = (rnd() - 0.5) * 1.5; lick(t0, Math.min(0.97, t0 + 0.12 + 0.16 * rnd()), k, 4.5 + 3.5 * rnd(), jit(hex(inks[i % inks.length]!), rnd, 0.03, 0), 'accent') }
  return { fills, lines }
}

/** Broad paint of the visitor's own that lies over this point. */
const under = (s: CleanStroke, x: number, y: number, pay?: Pay) => { const r = s.size * 0.5, b = s.box; if (x < b.x - r || x > b.x + b.w + r || y < b.y - r || y > b.y + b.h + r || (pay && !pay(s.pts.length))) return false; for (let k = 0; k < s.pts.length; k += 2) if ((s.pts[k]! - x) ** 2 + (s.pts[k + 1]! - y) ** 2 < r * r) return true; return false }

/** Is this light painted into a sky the visitor brushed in? */
const daubed = (scene: Scene, l: Light) => scene.strokes.some((s) => s.role === 'sky' && !s.thin && s.tool !== 'eraser' && under(s, l.x, l.y))

const broadness = (p: Path) => { let a = 1e9, b = -1e9; for (let k = 0; k < p.length; k += 2) { a = Math.min(a, p[k]!); b = Math.max(b, p[k]!) } return b - a }

/** Pupils, berries, buttons: a thing smaller than his brush is one loaded touch of it. */
function touches(d: Dabs, comp: Composition, paint: CleanStroke[], pen: boolean) {
  let left = 260
  const pay = purse(2e6), later = new Shelf(comp.fills.flatMap((g, j) => g.paths.filter((q) => q.length > 5).map((q) => ({ q, j, b: boxOf(q) }))))
  comp.fills.forEach((f, i) => {
    if ((f.detail ?? 0) < 0.7 || f.mat < Material.skin || f.mat > Material.object) return
    for (const p of f.paths) {
      const [x0, y0, x1, y1] = boxOf(p), w = x1 - x0, h = y1 - y0, n = p.length / 2
      if (Math.max(w, h) > 23 || Math.min(w, h) < 2.2 || left <= 0 || !pay(20 + paint.length)) continue
      let sx = 0, sy = 0; for (let k = 0; k < n; k++) { sx += p[k * 2]! / n; sy += p[k * 2 + 1]! / n }
      if (later.top(sx, sy, ({ q, j, b }) => j > i && b[2] - b[0] > Math.max(w, h) && pay(q.length) && holds(q, sx, sy)) || paint.some((s) => under(s, sx, sy, pay))) continue
      left--
      d.rnd = rng(Math.round(sx) * 131 + Math.round(sy) * 7)
      // measured along its own axis: a single hair of a brow is long and thin whichever way it leans
      let xx = 0, yy = 0, xy = 0; for (let k = 0; k < n; k++) { const u = p[k * 2]! - sx, v = p[k * 2 + 1]! - sy; xx += u * u; yy += v * v; xy += u * v }
      const axis = 0.5 * Math.atan2(2 * xy, xx - yy), c = Math.cos(axis), s = Math.sin(axis); let u0 = 0, u1 = 0, v0 = 0, v1 = 0
      for (let k = 0; k < n; k++) { const x = p[k * 2]! - sx, y = p[k * 2 + 1]! - sy, u = x * c + y * s, v = y * c - x * s; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v) }
      const long = u1 - u0, slim = Math.max(3, v1 - v0), a = slim > long * 0.85 ? 0.3 : axis
      if (pen && lightnessOf(f.color) > 0.5) continue
      d.add({ x: sx, y: sy, angle: a, len: long * 1.12, wid: slim * 1.18, foot: Foot.dab, color: pen ? hex('#3a2d1a') : f.color, color2: pen ? hex('#2c2215') : shade(f.color2 ?? f.color, 0.04), dry: 0.03, height: pen ? 0 : 1.25, soft: 0.14 })
    }
  })
}

/** The builder's haystacks: small bodies of straw that belong to nobody. */
const isStraw = (f: Fill) => f.mat === Material.field && (f.object ?? -1) < 0 && (f.detail ?? 0) >= 0.65 && f.paths.length > 0
/**
 * A stack is short strokes that fan down from its tip, one row hanging over the next: cream and lemon ochre in the light, salmon in
 * the middle, brown-violet in the shade (The Harvest). With a pen it is upright hatching, close on the dark side.
 */
function stacks(d: Dabs, comp: Composition, look: Look, night: number, side: number, pen: boolean, paint: CleanStroke[]) {
  const pay = purse(1e6), tubes = [['#f1e2b4', '#e9cb78', '#e3b866'], ['#dba55a', '#d29354', '#e4bd6c'], ['#a8704e', '#8a6470', '#b98350']].map((t) => t.map((c) => mix(hex(c), hex('#3d4f86'), 0.5 * night)))
  comp.fills.forEach((f, i) => {
    if (!isStraw(f) || !f.bulge) return
    const p = f.paths[0]!, [x0, y0, x1, y1] = boxOf(p), w = x1 - x0, h = y1 - y0, cx = (x0 + x1) / 2, tall = Math.max(8, h * 0.40), rows = Math.max(2, Math.round((h * 0.95) / (tall * 0.62))), pitch = pen ? 4.4 : 4
    if (w > 160 || h < 12) return
    d.rnd = rng(Math.round(cx) * 131 + Math.round(y1) * 7); const r = d.rnd
    /** s: from the shade, -1, to the light, 1 */
    const straw = (x: number, y: number, angle: number, len: number, s: number, q: number, z: number) => {
      const shady = s < -0.12, lit = s > 0.3
      if (pen) { if (q < (shady ? 1 : lit ? 0.3 : 0.6)) d.add({ x, y, angle, len: len * (shady ? 1 : 0.75), wid: shady ? 2.8 : 2.2, foot: Foot.pen, color: hex(shady ? '#5a482e' : '#857350'), color2: hex('#4a3c26'), height: 0, soft: 0.16, on: On.land }); return }
      const own = tubes[lit ? (q < 0.8 ? 0 : 1) : shady ? (q < 0.8 ? 2 : 1) : q < 0.16 ? 0 : 1]!, c = mix(own[Math.floor(z * 2.999)]!, f.color, 0.25)
      d.add({ x, y, angle, len, wid: 4.6 * (0.8 + 0.4 * r()), foot: Foot.butter, color: jit(c, r, 0.03, 0.04), color2: shade(c, 0.05), height: 1.05, dry: 0.06, soft: 0.16, on: On.land })
    }
    for (let k = 0; k < rows; k++) for (let j = 0, n = Math.max(3, Math.round(w / pitch)); j < n; j++) {
      const v = (k + 0.45) / rows, y = y1 - v * h + (r() - 0.5) * 3, x = cx + ((j + 0.5 + (r() - 0.5) * 0.7) / n - 0.5) * w, s = ((x - cx) / w) * 2 * side + (r() - 0.5) * 0.5, q = r(), long = tall * (0.75 + 0.5 * r()), z = r()
      if (!inside(p, x, y - long * 0.12, pay) || paint.some((o) => under(o, x, y, pay))) continue
      straw(x, y, Math.atan2(y - (y0 - 0.45 * h), x - cx) + (r() - 0.5) * 0.16, long, s, q, z)
    }
    // the sheaf on top, spread open
    for (let j = 0; j < 5; j++) { const u = (j - 2) / 2, a = Math.PI / 2 - u * 0.62 + (r() - 0.5) * 0.12, long = h * 0.34 * (0.85 + 0.3 * r()); if (!paint.some((o) => under(o, cx, y0, pay))) straw(cx + Math.cos(a) * long * 0.5, y0 - 1 + Math.sin(a) * long * 0.5, a, long, u * side * 0.8, r(), r()) }
    // its edge: from the tip down the dark side, open where it stands on the field; the pen goes all round, lightly
    const n = p.length / 2, edge: number[] = []; let low = 0; for (let k = 1; k < n; k++) if (p[k * 2 + 1]! > p[low * 2 + 1]! || (p[k * 2 + 1]! === p[low * 2 + 1]! && Math.abs(p[k * 2]! - cx) < Math.abs(p[low * 2]! - cx))) low = k
    for (let k = 0; k <= n; k++) { const a = ((low + k) % n) * 2, x = p[a]!, y = p[a + 1]!; if (y < y1 - 0.10 * h && (pen || (x - cx) * side < -0.04 * w)) edge.push(x, y) }
    if (edge.length > 12) comp.lines.push(...behind({ pts: path(edge), width: 2.4, color: mix(look.contour(f.color, night), hex('#6a5a86'), 0.5), role: 'contour', object: -1 }, comp.fills.slice(i + 1).filter((g) => !isStraw(g)), paint, pay))
  })
}

/** What is left of a line once these fills stand in front of it; with an empty purse, all of it. */
function behind(l: Line, fills: Fill[], paint: CleanStroke[] = [], pay: Pay = purse(2e6)): Line[] {
  if (!pay(fills.length)) return [l]
  const [x0, y0, x1, y1] = boxOf(l.pts), near = fills.flatMap((g) => g.paths.flatMap((p) => { const b = boxOf(p); return b[0] <= x1 && b[2] >= x0 && b[1] <= y1 && b[3] >= y0 - 1 ? [{ p, b }] : [] }))
  return shownOf(l, (x, y) => pay(near.length) && near.some(({ p, b }) => x >= b[0] && x <= b[2] && y >= b[1] && y <= b[3] && pay(p.length) && holds(p, x, y)), paint, pay)
}
/** The same with a question that is put for every point of it: does something stand in front of this place? */
function shownOf(l: Line, front: (x: number, y: number) => boolean, paint: CleanStroke[], pay: Pay): Line[] {
  return pieces(l, (i) => { const x = l.pts[i * 2]!, y = l.pts[i * 2 + 1]!; return front(x, y - 1) || (paint.length > 0 && pay(paint.length) && paint.some((s) => under(s, x, y, pay))) })
}

/** Land bands run the full width of the board: give each the dark, swelling edge he drew on hills. */
function ridgeLines(fills: Fill[], over: Fill[], lines: Line[], look: Look, night: number, paint: CleanStroke[]): Line[] {
  const out: Line[] = [], pay = purse(4e6)
  let front: Shelf<{ p: Path; b: ReturnType<typeof boxOf>; j: number }> | null = null
  for (const [i, f] of fills.entries()) {
    if (f.mat < Material.water || f.mat > Material.stone || !f.paths.length) continue
    const p = f.paths[0]!, n = p.length / 2; let k = 0
    while (k < n - 1 && p[k * 2 + 2]! > p[k * 2]!) k++
    if (k < 8 || p[k * 2]! - p[0]! < BOARD_W * 0.92 || f.mat === Material.water) continue
    if (!pay(lines.length + fills.length)) break
    const top = p.slice(0, (k + 1) * 2), y = top[Math.floor(k / 2) * 2 + 1]!
    if (lines.some((l) => l.pts.length > 20 && Math.abs(l.pts[l.pts.length - 2]! - l.pts[0]!) > BOARD_W * 0.8 && Math.abs(l.pts[Math.floor(l.pts.length / 4) * 2 + 1]! - y) < 14)) continue
    // a line is laid over every fill, so stop it wherever something stands in front of the hill; far hills are pale, and so is their edge
    const pale = f.mat === Material.field ? 0 : Math.min(1, Math.max(0, (lightnessOf(f.color) - (night > 0.5 ? 0.46 : 0.58)) / 0.16))
    front ??= new Shelf([...fills, ...over].flatMap((g, j) => g.paths.map((q) => ({ p: q, b: boxOf(q), j }))))
    const at = front
    out.push(...shownOf({ pts: top, width: (f.mat === Material.field ? 5 : 7) - 2.6 * pale, color: mix(look.contour(f.color, night), mix(f.color, hex('#5a7fb4'), 0.6), 0.62 * pale), role: 'contour', object: -1 }, (x, y) => !!at.top(x, y, (q) => q.j > i && pay(q.p.length) && holds(q.p, x, y)), paint, pay))
  }
  return out
}

const BEINGS = new Set<string>([...HEADED, 'butterfly', 'eye'])

/** Twice the area of a shape, and the length of its outline. */
const sizeOf = (p: Path): [number, number] => { let a = 0, l = 0; for (let i = 0, u = p[p.length - 2]!, v = p[p.length - 1]!; i < p.length; i += 2) { const x = p[i]!, y = p[i + 1]!; a += u * y - x * v; l += Math.sqrt((x - u) * (x - u) + (y - v) * (y - v)); u = x; v = y } return [Math.abs(a), l] }
/** Twice the area over the outline: the width of a band, the radius of a disc. */
const girth = (p: Path) => { const [a, l] = sizeOf(p); return a / Math.max(1, l) }
/** How drawn out a shape is: 13 for a disc, 16 for a square, 26 for a band four times as long as it is wide. */
const spun = (p: Path) => { const [a, l] = sizeOf(p); return (l * l) / Math.max(1, a / 2) }

/**
 * Strokes that follow an outline all the way in make a target. He wrapped the edge, which the contour line sees to, and
 * ran straight through the middle. A shape no wider than a few strokes is the other way about: they run along it.
 */
function soften(scene: Scene, fills: Fill[]) {
  fills.forEach((f, i) => {
    // the brush tells one green from another by its volume: .7 and more a crown of clumps, .5 a fir, anything between is neither
    if (f.mat === Material.foliage && (f.detail ?? 0) > 0.4 && (f.bulge ?? 0) > 0.42) {
      const fir = f.flow?.mode === 'flame', round = !fir && (f.flow?.mode === 'contour' || !f.flow) && (f.detail ?? 0) < 0.72 && f.paths.some((p) => girth(p) > 14)
      fills[i] = f = { ...f, bulge: fir ? 0.5 : round ? Math.max(0.7, f.bulge!) : (f.bulge ?? 0) > 0.62 ? f.bulge! : 0.4 }
      if (fir || (round && scene.objects[f.object ?? -1]?.kind === 'tree')) return
    }
    // leaves leave a crown at its rim, but a stem or a single leaf with bristles all round it looks like a thistle: hardly any volume, so no rim
    if (f.mat === Material.foliage && (f.bulge ?? 0) > 0.1 && f.paths.length && f.paths.slice(0, 4).every((p) => { const w = girth(p); return w < 22 || (w < 40 && spun(p) > 26) })) fills[i] = f = { ...f, bulge: 0.1 }
    // hair and coats already know which way they fall
    if (f.mat !== Material.skin && BEINGS.has(scene.objects[f.object ?? -1]?.kind ?? '')) return
    if (!f.paths.length || (f.flow && f.flow.mode !== 'contour' && f.flow.mode !== 'ambient')) return
    const wide = Math.max(...f.paths.slice(0, 4).map(girth)), broad = Math.min(1, Math.max(0, (wide - 9) / 15)), was = f.flow?.mode === 'contour' ? (f.flow.force ?? 1) : -1
    if (was >= 0) fills[i] = { ...f, flow: { mode: 'contour', force: was * (1 + ((f.mat === Material.cloud ? 0.55 : f.mat === Material.foliage ? 0.35 : 0.22) - 1) * broad) } }
    else if (broad < 0.4 && f.mat >= Material.stone && f.mat <= Material.object) fills[i] = { ...f, flow: { mode: 'contour', force: 0.9 * (1 - broad) } }
  })
}

/** A pot or a candle comes shaded in upright strips. His strokes run across them: the strips of one thing share one skin. */
function oneSkin(fills: Fill[]): Fill[] {
  const bodies = new Map<number, { part: number; b: ReturnType<typeof boxOf> }>()
  return fills.map((f, i) => {
    const o = f.object ?? -1
    if (o < 0 || f.part !== undefined || f.paths.length !== 1 || f.mat !== Material.object || f.flow?.mode !== 'angle' || (f.detail ?? 0) > 0.62) return f
    const b = boxOf(f.paths[0]!), host = bodies.get(o)
    if (host && b[0] >= host.b[0] - 3 && b[2] <= host.b[2] + 3 && b[1] >= host.b[1] - 3 && b[3] <= host.b[3] + 3) return { ...f, part: host.part }
    if ((f.bulge ?? 0) < 0.5) return f
    bodies.set(o, { part: 700 + i, b })
    return { ...f, part: 700 + i }
  })
}

/** The heart of a flower lies on its petals: their outlines end where it begins. */
function hearts(scene: Scene, comp: Composition) {
  scene.objects.forEach((o, i) => {
    if (o.kind !== 'flower') return
    const heart = comp.fills.filter((f) => f.object === i && f.mat === Material.object && f.flow?.mode === 'swirl' && f.paths.length === 1)
    if (heart.length) comp.lines = comp.lines.flatMap((l) => (l.object === i && l.role !== 'guide' ? behind(l, heart) : [l]))
  })
}

/**
 * Arles runs on one pair, yellow against blue, and swaps them about: a drawn sun gives the gold sky, the strip of
 * ripe wheat and the violet ploughed field of the sowers; without one the sky stays cobalt over pale yellow ground.
 */
function arlesScheme(scene: Scene, comp: Composition, night: number) {
  const { fills } = comp, h = scene.horizon, sky = fills.find((f) => f.mat === Material.sky)
  const sunny = night < 0.5 && scene.lights.some((l) => l.kind === 'sun')
  for (let i = fills.length - 1; i >= 0; i--) {
    const f = fills[i]!, kind = f.object === undefined || f.object < 0 ? '' : scene.objects[f.object]?.kind
    // a flat sky: wisps sink into the blue, and burn away beside a sun
    if (f.mat === Material.cloud && !kind && sky) { if (sunny) fills.splice(i, 1); else fills[i] = { ...f, color: mix(f.color, sky.color2 ?? sky.color, 0.7) } }
    else if (f.mat === Material.wall) fills[i] = { ...f, flow: { mode: 'angle', at: [0.02] } } // buttered level
    else if (f.mat === Material.light && kind === 'sun' && f.flow?.mode === 'swirl') fills[i] = { ...f, color: mix(f.color, hex('#f6ea8e'), 0.5), color2: mix(f.color, hex('#efd95e'), 0.45), flow: { mode: 'angle', at: [0.75] } } // a plain disc, paler than its rays
  }
  // and he drew a burnt line round it, so that the disc holds against its own light
  if (sunny) for (const l of brightest(scene.lights)) if (l.kind === 'sun') comp.lines.push(...behind({ pts: path([...circle(l.x, l.y, l.r * 1.01, 40), l.x + l.r * 1.01, l.y]), width: 5, color: hex('#c0702c'), role: 'contour', object: -1 }, fills.filter((f) => f.mat > Material.light && f.paths.length > 0)))
  if (scene.mood !== 'landscape' || night > 0.5) return
  // land the visitor coloured, with a line or with a broad brush, keeps their colour
  const own = scene.strokes.some((s) => (s.role === 'horizon' && !s.neutral) || (s.role === 'ground' && !s.thin && s.tool !== 'eraser')), i = fills.findIndex((f) => f.mat === Material.field && f.paths.length > 0)
  if (own || i < 0) return
  const f = fills[i]!
  if (!sunny) { fills[i] = { ...f, color: hex('#c9b36c'), color2: hex('#dcc787') }; return }
  const p = f.paths[0]!, n = p.length / 2 - 2, strip: number[] = [], deep = Math.min(46, (BOARD_H - h) * 0.17)
  for (let k = 0; k < n; k++) strip.push(p[k * 2]!, p[k * 2 + 1]!)
  for (let k = n - 1; k >= 0; k--) strip.push(p[k * 2]!, p[k * 2 + 1]! + deep + 5 * Math.sin(k * 0.9))
  // whatever fields lie in front are ploughed in the same violet, a shade apart so that they still read as fields
  let k = 0
  for (let j = i; j < fills.length; j++) {
    const g = fills[j]!
    if (g.mat !== Material.field || (g.object ?? -1) >= 0 || !g.paths.length || broadness(g.paths[0]!) < 200) continue
    const [near, far] = ([['#8f8ba6', '#5f6a9e'], ['#a79a9c', '#8b85a8'], ['#7d8fa0', '#6b7f9a'], ['#9a8fa8', '#6a6fa6']] as const)[k++ % 4]!, own = 0.18
    fills[j] = { ...g, color: mix(hex(near), g.color, own), color2: mix(hex(far), g.color2 ?? g.color, own) }
  }
  fills[i] = { ...fills[i]!, grad: [0, h + deep, 0, BOARD_H] }
  fills.splice(i + 1, 0, { type: 'fill', paths: [path(strip)], color: hex('#d39a34'), color2: hex('#b9782c'), grad: [0, h, 0, h + deep], mat: Material.field, detail: 0.35, flow: { mode: 'angle', at: [-1.45] } })
}

const SOFT = new Set<string>(['water', 'cloud', 'path', 'grass', 'rainbow', 'rain'])

/** Under a storm the clouds nobody coloured are pale and green, the one that rains or strikes is the darkest thing in the sky, and birds are black (Wheatfield with Crows). */
function thunder(scene: Scene, comp: Composition) {
  const sky = !scene.strokes.some((s) => s.role === 'sky' && !s.thin && s.tool !== 'eraser')
  const wet = (o: SceneObject) => o.kind === 'rain' || (o.kind === 'cloud' && scene.objects.some((q) => (q.kind === 'rain' || q.kind === 'lightning') && q.box.x < o.box.x + o.box.w && q.box.x + q.box.w > o.box.x && q.box.y + q.box.h > o.box.y + o.box.h && q.box.y < o.box.y + o.box.h + 60))
  const heavy = (c: RGB, [low, high]: readonly [string, string]) => mix(hex(low), hex(high), Math.min(1, Math.max(0, (lightnessOf(c) - 0.60) / 0.24))), black = (c: RGB) => mix(c, hex('#10161c'), 0.8)
  comp.fills = comp.fills.map((f) => {
    const o = scene.objects[f.object ?? -1]
    if (f.mat === Material.cloud && (o ? chroma(f.color) < 0.05 : sky)) { const tone = HEAVY[o && wet(o) ? 'rain' : 'cloud']; return { ...f, color: heavy(f.color, tone), color2: f.color2 && heavy(f.color2, tone) } }
    if (o?.kind === 'rain' && f.mat === Material.water && (f.detail ?? 0) < 0.6 && chroma(f.color) < 0.08) return { ...f, color: mix(f.color, hex(HEAVY.fall[0]), 0.7), color2: mix(f.color2 ?? f.color, hex(HEAVY.fall[1]), 0.7) }
    return o?.kind === 'bird' && lightnessOf(f.color) < 0.5 && chroma(f.color) < 0.09 ? { ...f, color: black(f.color), color2: f.color2 && black(f.color2) } : f
  })
}

/** The day this drawing was made on: it changes the air and the fields, and leaves alone what the visitor painted. Returns the tubes of its sky. */
function weathered(scene: Scene, comp: Composition, night: number, snow: boolean, storm: boolean, mode: ModeId): string[] | null {
  const day = storm ? STORM : mode === 'arles' ? JULY : dayFor(rng(scene.seed * 31 + 23)(), scene.lights.some((l) => l.kind === 'sun')), pair = (p: readonly [string, string]) => [hex(p[0]), hex(p[1])] as const, brushed = (r: string) => scene.strokes.some((s) => s.role === r && !s.thin && s.tool !== 'eraser')
  if (day === JULY || night > 0.4 || snow) return null
  const land = !brushed('ground') && !scene.strokes.some((s) => s.role === 'horizon' && !s.neutral), sky = !brushed('sky'), over = (f: Fill, to: (c: RGB) => [number, number, number]): Fill => ({ ...f, color: fromLab(to(f.color)), color2: f.color2 && fromLab(to(f.color2)) })
  const up = carry(pair(FAIR[mode]), pair(storm && mode === 'arles' ? FLAT_STORM : day.sky), storm ? 0.25 : 0.8), down = carry(pair(JULY.land), pair(day.land), 0.8)
  comp.fills = comp.fills.map((f) => ((f.object ?? -1) >= 0 ? f : sky && (f.mat === Material.sky || (f.mat === Material.cloud && !storm)) ? over(f, up) : land && f.mat === Material.field && (f.detail ?? 0) < 0.6 ? over(f, down) : f))
  return sky ? day.tubes : null
}

/** Things the lathe or the tree made round. */
const POTS = new Set<string>(['apple', 'cup', 'vase', 'candle', 'icecream', 'balloon', 'form', 'line'])

/** A drawing lives by its outlines: give one to every thing that has none, broken where something stands in front. */
function outlines(scene: Scene, comp: Composition): Line[] {
  const out: Line[] = [], solid = new Set<number>([Material.wall, Material.wood, Material.skin, Material.cloth, Material.object]), heads = headsOf(scene, comp), inked = new Set<number>(), pay = purse(4e6)
  // where there is a line already, on a grid of 8 units
  const cell = (x: number, y: number) => Math.floor(x / 8) * 1000 + Math.floor(y / 8), beside = (x: number, y: number) => { const c = cell(x, y); for (const d of [0, -1, 1, -1000, 1000, -1001, 1001, -999, 999]) if (inked.has(c + d)) return true; return false }
  for (const l of comp.lines) if (l.role !== 'guide') for (let q = 0; q < l.pts.length; q += 2) inked.add(cell(l.pts[q]!, l.pts[q + 1]!))
  // a star with room for its points keeps them
  scene.objects.forEach((o, i) => { const f = o.kind === 'star' && Math.min(o.box.w, o.box.h) * 0.3 >= STARRY && comp.fills.find((f) => f.object === i && f.mat === Material.light && f.paths.length > 0), p = f && f.paths[0]!; if (p) out.push({ pts: path([...p, p[0]!, p[1]!]), width: 5, color: f.color, role: 'contour', object: i }) })
  // lightning is bare paper between two lines
  scene.objects.forEach((o, i) => { const f = o.kind === 'lightning' && comp.fills.findLast((f) => f.object === i && f.mat === Material.light && f.paths.length > 0); if (f) for (const p of f.paths) out.push({ pts: path([...p, p[0]!, p[1]!]), width: 5.6, color: f.color, role: 'contour', object: i }) })
  const front = new Shelf(comp.fills.flatMap((g, j) => (solid.has(g.mat) || g.mat === Material.foliage || (g.mat === Material.light && g.flow?.mode === 'flame' && scene.objects[g.object ?? -1]?.kind === 'campfire') ? g.paths.map((p) => ({ p, j, o: g.object ?? -1, firm: solid.has(g.mat), b: boxOf(p) })) : [])))
  // what has no edge in ink, water and cloud and path, keeps the visitor's own line
  scene.objects.forEach((o, i) => {
    if (!SOFT.has(o.kind)) return
    for (const k of o.strokes) { const s = scene.strokes[k]!; if (s.thin && s.tool !== 'eraser' && s.role !== 'horizon') { const drop = o.kind === 'rain', seen = shownOf({ pts: s.closed ? path([...s.pts, s.pts[0]!, s.pts[1]!]) : s.pts, width: 5, color: s.color, role: drop ? 'detail' : 'contour', object: i }, (x, y) => !!front.top(x, y, (q) => q.o > i && q.firm && pay(q.p.length) && holds(q.p, x, y)), [], pay); if (drop) seen.forEach((l) => faint.set(l, 0.62)); out.push(...seen) } } // drops are as light as the rain they fall in
  })
  // what turns a pot round, strips, a crescent of shade, a glint, is tone: an edge there would be a wire (petals in a vase are none of that)
  const turned = (f: Fill, i: number) => { const p = f.paths[0], [L] = toLab(f.color), low = (f.detail ?? 0) < 0.7; if (!p || f.paths.length > 2 || f.flow?.mode === 'rays' || f.mat !== Material.object || !(low || (L > 0.72 && spun(p) < 60 && broadness(p) < 40))) return false; const [x0, y0, x1, y1] = boxOf(p); return comp.fills.some((g, j) => { if (j >= i || g.object !== f.object || g.mat !== f.mat || !g.paths.length) return false; const b = boxOf(g.paths[0]!); return b[0] < x0 + 4 && b[1] < y0 + 4 && b[2] > x1 - 4 && b[3] > y1 - 4 && (b[2] - b[0]) * (b[3] - b[1]) > 1.3 * (x1 - x0) * (y1 - y0) && inside(g.paths[0]!, (x0 + x1) / 2, (y0 + y1) / 2) }) }
  comp.fills.forEach((f, i) => {
    const kind = scene.objects[f.object ?? -1]?.kind ?? ''
    if (POTS.has(kind) && turned(f, i)) return
    // people have their own lines, except along the arms of a small figure
    if (!solid.has(f.mat) || !kind || patches.has(f) || (BEINGS.has(kind) && (kind !== 'figure' || (f.mat !== Material.skin && f.mat !== Material.cloth)))) return
    const head = heads.find((h) => h.i === f.object)
    for (const p of f.paths) {
      if (head) { const [a0, b0, a1, b1] = boxOf(p); if (Math.hypot(((a0 + a1) / 2 - head.x) / head.rx, ((b0 + b1) / 2 - head.y) / head.ry) < 1.1) continue }
      const n = p.length / 2, [x0, y0, x1, y1] = boxOf(p); let near = 0
      if (x1 - x0 + y1 - y0 < 34 || x1 - x0 > 900) continue
      const hop = Math.max(1, Math.floor(n / 24)); let seen = 0
      for (let k = 0; k < n; k += hop) { seen++; if (beside(p[k * 2]!, p[k * 2 + 1]!)) near++ }
      if (near > seen * 0.55 || !pay(comp.fills.length)) continue
      const edge = path([...p, p[0]!, p[1]!])
      out.push(...shownOf({ pts: kind === 'campfire' ? resample(edge, 8) : edge, width: 4.2, color: f.color, role: 'contour', object: f.object }, (x, y) => !!front.top(x, y, (q) => q.j > i && pay(q.p.length) && holds(q.p, x, y)), [], pay))
    }
  })
  return out
}

/** Who sits in front of the wall, with the broadest piece of skin or fur they have. */
const sittersOf = (scene: Scene, comp: Composition): Sitter[] => scene.mood !== 'portrait' ? [] : scene.objects.flatMap((o, i): Sitter[] => {
  if (!BEINGS.has(o.kind)) return []
  const own = comp.fills.reduce<Fill | null>((q, f) => (f.object === i && f.paths.length > 0 && (f.mat === Material.skin || f.mat === Material.object) && (!q || broadness(f.paths[0]!) > broadness(q.paths[0]!)) ? f : q), null)
  return own ? [{ person: o.kind === 'face' || o.kind === 'figure', skin: own.color }] : []
})

/** Move every piece of wall, and the shadows on it, from the box's own pair of colours to the opposite of what the visitor drew. */
function rehang(scene: Scene, comp: Composition, role: (r: Role) => RGB, mode: ModeId, night: number) {
  if (filled(comp)) return
  const sitters = sittersOf(scene, comp), to = wallFor(mode, scene.mood, scene.strokes.filter((s) => !s.neutral && s.tool !== 'eraser').map((s) => s.color), night, sitters), loose = scene.mood === 'abstract'
  if (!to) return
  if (mode === 'arles' && sitters.length) {
    // in Arles the wall is one colour from edge to edge, and nobody throws a shadow on it
    comp.fills = comp.fills.filter((f) => f.mat !== Material.backdrop || !f.paths.length)
    // yellow stands against blue: before that wall nobody wears yellow unless the visitor said so
    const [, wa, wb] = toLab(to[0]), coat = toLab(hex('#2f4f86')), turn = (c: RGB): RGB => { const [l, a, b] = toLab(c), C = Math.hypot(a, b); return wb > 0.09 && C > 0.05 && (a * wa + b * wb) / (C * Math.hypot(wa, wb)) > 0.82 ? fromLab([0.42 + (l - 0.66) * 0.7, coat[1], coat[2]]) : c }
    const dress = (f: Fill): Fill => (f.mat === Material.cloth && (f.object ?? -1) >= 0 && !scene.objects[f.object!]?.tint ? { ...f, color: turn(f.color), color2: f.color2 && turn(f.color2) } : f)
    comp.fills = comp.fills.map(dress); comp.over = comp.over.map(dress)
  }
  // a sitter in a frame: the ground inside it is a second wall, green-blue against the yellow and deep blue against the mint
  const framed = (f: Fill) => { if (f.mat !== Material.shadow || scene.objects[f.object ?? -1]?.kind !== 'form' || f.paths.length !== 1) return false; const [x0, y0, x1, y1] = boxOf(f.paths[0]!); return scene.objects.some((o) => (o.kind === 'face' || o.kind === 'figure') && o.box.x > x0 - 8 && o.box.y > y0 - 8 && o.box.x + o.box.w < x1 + 8 && o.box.y + o.box.h < y1 + 8) }
  const within = mode === 'arles' ? ['#5f9f8b', '#79b39c'] : ['#1f5272', '#3f7698']
  comp.fills = comp.fills.map((f) => (framed(f) ? { ...f, color: shade(hex(within[0]!), -0.12 * night), color2: shade(hex(within[1]!), -0.12 * night), grad: [0, 200, 0, 700] } : f))
  const over = carry([role('wallpaper'), role('wallpaperAlt')], to), mid = (toLab(to[0])[0] + toLab(to[1])[0]) / 2
  // with no subject the planes themselves must carry the picture, so they stand further apart
  const move = (c: RGB): RGB => { const [l, a, b] = over(c); return fromLab([loose ? mid + (l - mid) * 1.7 - 0.03 : l, a, b]) }
  comp.fills.forEach((f, i) => { if (f.mat === Material.backdrop || (loose && f.mat === Material.shadow)) comp.fills[i] = { ...f, color: move(f.color), color2: f.color2 && move(f.color2) } })
  if (loose) apart(scene, comp, mix(to[0], to[1], 0.5), null, role)
}

/** The solids a thing is made of. Builders lay a solid down broad first and then model it inside its own edge, one after the other. */
function solidsOf(comp: Composition, own: readonly number[]): number[][] {
  const out: number[][] = []
  let at = [0, 0, 0, 0]
  for (const k of own) {
    const f = comp.fills[k]!
    const b = f.paths.map(boxOf).reduce<number[]>((q, c) => [Math.min(q[0]!, c[0]), Math.min(q[1]!, c[1]), Math.max(q[2]!, c[2]), Math.max(q[3]!, c[3])], [1e9, 1e9, -1e9, -1e9])
    // the dot of an i and the line under a word are no planes of the letters: another colour, and beside them, not on them
    const base = comp.fills[out.at(-1)?.[0] ?? k]!, [, u, v] = toLab(f.color), [, s, t] = toLab(base.color), p = f.paths[0]!, j = (p.length >> 2) << 1
    const same = Math.hypot(u - s, v - t) < 0.12 || base.paths.some((q) => inside(q, (p[0]! + p[j]!) / 2, (p[1]! + p[j + 1]!) / 2))
    if (out.length && same && b[0]! > at[0]! - 6 && b[1]! > at[1]! - 6 && b[2]! < at[2]! + 6 && b[3]! < at[3]! + 6) out[out.length - 1]!.push(k)
    else { out.push([k]); at = b }
  }
  return out
}

/** A car nobody coloured comes in blue half the time and drowns in his sky. He takes it red, yellow, orange or green, like the coach of Tarascon; chassis, glass and tyres stay dark. */
function respray(scene: Scene, comp: Composition, air: RGB, role: (r: Role) => RGB) {
  const coats = (['heart', 'petal', 'door', 'fruit'] as const).map(role).filter((c) => deltaE(c, air) > 0.2)
  scene.objects.forEach((o, i) => {
    if (o.tint || (o.kind !== 'car' && o.kind !== 'airplane') || !coats.length) return
    const body = comp.fills.filter((f) => f.object === i && f.mat === Material.object && f.paths.length > 0).reduce<Fill | null>((q, f) => (!q || broadness(f.paths[0]!) > broadness(q.paths[0]!) ? f : q), null)
    if (!body || deltaE(body.color, air) > 0.24) return
    const [x0, y0, x1, y1] = boxOf(body.paths[0]!), on = (p: Path) => { const b = boxOf(p); return b[0] > x0 - 8 && b[1] > y0 - 8 && b[2] < x1 + 8 && b[3] < y1 + 8 }
    const from = toLab(mix(body.color, body.color2 ?? body.color, 0.5)), to = toLab(coats[(scene.seed + i) % coats.length]!)
    // whatever has the old colour takes the new one, light on light and shade on shade
    const move = (c: RGB): RGB => { const l = toLab(c), k = Math.min(1, Math.max(0, 1.7 - Math.hypot(l[1] - from[1], l[2] - from[2]) / 0.035)); return k <= 0 ? c : fromLab([l[0] + (to[0] - from[0]) * k, l[1] + (to[1] - from[1]) * k, l[2] + (to[2] - from[2]) * k]) }
    comp.fills = comp.fills.map((f) => (f.object === i && f.mat === Material.object && f.paths.length > 0 && f.paths.every(on) ? { ...f, color: move(f.color), color2: f.color2 && move(f.color2) } : f))
    comp.lines = comp.lines.map((l) => (l.object === i && l.role === 'detail' && on(l.pts) ? { ...l, color: move(l.color) } : l))
  })
}

const cold = (c: RGB) => chroma(c) > 0.03 && hue(c) > 170 && hue(c) < 335
/** A solid nobody coloured must not take the colour of what is behind it: all its planes move together to a pigment that stands off. */
function apart(scene: Scene, comp: Composition, ground: RGB, earth: RGB[] | null, role: (r: Role) => RGB) {
  const six = (['formB', 'formA', 'formE', 'formD', 'formC', 'formF'] as const).map(role), spare = earth ?? [...six].sort((p, q) => deltaE(q, ground) - deltaE(p, ground)).slice(0, 3), pay = purse(1e6)
  const solids = new Map<number, number[]>(), details = comp.lines.flatMap((l, k) => (l.role === 'detail' ? [k] : []))
  comp.fills.forEach((f, k) => { if (f.mat !== Material.object || !f.paths.length || f.object === undefined) return; const a = solids.get(f.object); if (a) a.push(k); else solids.set(f.object, [k]) })
  comp.lines = [...comp.lines]
  scene.objects.forEach((o, i) => {
    const own = solids.get(i)
    if (!own || o.tint || (o.kind !== 'form' && o.kind !== 'line' && o.kind !== 'heart') || !pay(own.length)) return
    let first: RGB | null = null
    for (const mine of solidsOf(comp, own)) {
      const face = mine.map((k) => comp.fills[k]!).reduce((p, q) => (broadness(q.paths[0]!) > broadness(p.paths[0]!) * 1.15 ? q : p)), from = toLab(face.color)
      if (!earth && deltaE(face.color, ground) > 0.19 && !(cold(ground) && cold(face.color))) continue
      // which one follows from the colour it had, and not from its number, which changes when others come
      const had = six.reduce((q, c, k) => (deltaE(c, face.color) < deltaE(six[q]!, face.color) ? k : q), 0), wax = spare[had % spare.length]!, to = toLab(earth && first ? mix(first, wax, 0.4) : wax), most = Math.max(0.1, Math.hypot(to[1], to[2]) * 1.08), shift = (c: RGB): RGB => { const l = toLab(c), u = l[1] + to[1] - from[1], v = l[2] + to[2] - from[2], k = Math.min(1, most / Math.max(1e-6, Math.hypot(u, v))); return fromLab([l[0] + to[0] - from[0], u * k, v * k]) }
      // parts of one thing are of one stuff
      first ??= wax
      const base = comp.fills[mine[0]!]!, on = (p: Path) => { const j = (p.length >> 2) << 1; return base.paths.some((q) => inside(q, p[j]!, p[j + 1]!, pay)) }
      for (const k of mine) { const f = comp.fills[k]!; comp.fills[k] = { ...f, color: shift(f.color), color2: f.color2 && shift(f.color2) } }
      // lights scratched into it are tones of its old colour
      if (pay(20 * details.length)) for (const k of details) { const l = comp.lines[k]!; if (toLab(l.color)[0] > from[0] && on(l.pts)) comp.lines[k] = { ...l, color: shift(l.color) } }
    }
  })
}

/** One thing, seen so near that it covers the board: an eye. */
const filled = (c: Composition) => c.fills.some((f) => (f.object ?? -1) >= 0 && f.paths.some((p) => { const [x0, y0, x1, y1] = boxOf(p); return x0 <= 0 && y0 <= 0 && x1 >= BOARD_W && y1 >= BOARD_H }))

/**
 * Marks that mean nothing yet stand in his open air: the night in Saint-Rémy, the noon of Arles, bare paper under the reed pen. That is
 * also what lies behind the first line, so nothing jumps when the pen is lifted or the next mark comes. A first mark in blue or violet
 * would drown there and gets the golden wall instead; the first mark decides, so the ground never changes again.
 */
function isOpen(scene: Scene, base: Composition, mode: ModeId): boolean {
  if (scene.mood !== 'abstract' || filled(base)) return false
  const s = scene.strokes.find((s) => s.tool !== 'eraser')
  return mode === 'reed' || !s || s.neutral || chroma(s.color) < 0.05 || hue(s.color) < 205 || hue(s.color) > 325
}
function dusk(scene: Scene, comp: Composition, role: (r: Role) => RGB, floor: Floor | null, cast: Fill[]) {
  const up = Math.min(1, Math.max(0, (scene.imagination - 0.15) / 0.5)), r = rng(scene.seed * 31 + 21), turn = r() < 0.5
  const land = (y: number, ...p: number[]): Path => { const q = p.map((v, i) => (i & 1 ? BOARD_H + 24 - (BOARD_H + 24 - y - v * 1.1 - 12 * (r() - 0.5)) * up : turn ? BOARD_W - v : v)), top: number[] = []; for (let i = turn ? q.length - 2 : 0; i >= 0 && i < q.length; i += turn ? -2 : 2) top.push(q[i]!, q[i + 1]!); return path([...curve(top), BOARD_W + 40, BOARD_H + 30, -40, BOARD_H + 30]) }
  const air: Fill = { type: 'fill', paths: [], color: role('skyHigh'), color2: role('skyLow'), grad: [0, 0, 0, 620], mat: Material.sky, detail: 0.12 }
  // two dark swells along the bottom edge give the night a floor and the eye a place to rest; behind a field they stand further up
  const up1 = floor ? floor.y - 66 : 662, up2 = floor ? floor.y - 26 : 724, hills: Fill[] = up < 0.05 ? [] : [
    { type: 'fill', paths: [land(up1, -40, 34, 110, 8, 260, 22, 420, 52, 570, 46, 730, 14, 880, -8, 1040, 10)], color: role('hillFar'), color2: role('hill'), grad: [0, up1 - 12, 0, up1 + 88], mat: Material.stone, detail: 0.25 },
    { type: 'fill', paths: [land(up2, -40, 0, 130, 26, 320, 20, 500, -6, 680, 6, 850, 32, 1040, 6)], color: role('hill'), color2: role('mountain'), grad: [0, up2 - 4, 0, up2 + 76], mat: Material.stone, detail: 0.25 },
  ]
  comp.fills = [air, ...hills, ...(floor ? lay(floor, cast, 'saintremy', 1, scene.seed) : []), ...comp.fills.filter((f) => f.mat !== Material.backdrop && f.mat !== Material.shadow)]
  apart(scene, comp, mix(air.color, air.color2!, 0.4), EARTH, role)
}

/** Too large, too airy or too nameless for a line on them to be part of them. */
const OPEN = new Set<string>(['line', 'mass', 'sun', 'moon', 'star', 'cloud', 'rain', 'rainbow', 'lightning', 'water', 'path', 'grass'])

/** The light in every one of his pictures here falls from the upper left. */
const SUN = [-0.62, -0.78] as const

/**
 * What nobody could name. The builders make things of most of it, and those stay as they are. Only in a picture without a
 * setting does a flat ribbon of theirs give way to the movement itself, a loaded line straight from the visitor's stroke; what
 * has a body or limbs keeps them there too. Returns the marks that may give light. A line that belongs to something, a whisker
 * or a window bar, stays thin, and is simply drawn. `plainWax`: what a loose line in plain pencil is painted with, if not in his dark.
 */
function unnamed(scene: Scene, comp: Composition, look: Look, night: number, apart: Set<number>, plainWax: ((object: number) => RGB | null) | null): Ringed[] {
  const loose = scene.mood === 'abstract', body = new Set<number>(), plain = new Set<number>(), detail = new Set<number>(), kind = (i = -1) => scene.objects[i]?.kind
  // a thing with a body in it, or a word; a line or two alone, or the first touch of the crayon, are no limbs of anything
  const led = new Set([...comp.fills, ...comp.over].filter((f) => f.mat === Material.object && (((f.bulge ?? 0) >= 0.7 && f.flow?.mode === 'contour') || f.paths.length > 2)).map((f) => f.object))
  const keep = (f: Fill) => kind(f.object) !== 'line' || (f.paths[0] && joined.has(f.paths[0])) || (led.has(f.object) && ((f.mat === Material.object && (f.bulge ?? 0) > 0) || f.mat === Material.shadow))
  if (loose) { comp.fills = comp.fills.filter(keep); comp.over = comp.over.filter(keep) }
  const pay = purse(6e6), all = [...comp.fills, ...comp.over], shapes = new Shelf(all.flatMap((f) => ((kind(f.object) === 'line' || kind(f.object) === 'form') && f.mat !== Material.shadow ? f.paths.map((q) => { const [x0, y0, x1, y1] = boxOf(q); return { q, b: [x0 - 9, y0 - 9, x1 + 9, y1 + 9] as const } }) : []))), known = new Map<Path, boolean>()
  // one thing may be made of several of the visitor's lines and is owned by the first, so ask the place and not the owner
  const onBody = (p: Path) => { let k = known.get(p); if (k === undefined) known.set(p, (k = lies(p))); return k }
  const lies = (p: Path) => {
    const n = p.length / 2; let hit = 0
    // six places of nine have to lie on something, or no further than 9 units from its edge
    for (let k = 0; k < 9 && hit < 6 && k - hit < 4 && pay(20); k++) {
      const j = Math.round((k / 8) * (n - 1)) * 2, x = p[j]!, y = p[j + 1]!
      if (shapes.top(x, y, ({ q }) => pay(q.length) && holds(q, x, y, 9))) hit++
    }
    return hit > 5
  }
  // on a bare solid a line belongs when it lies wholly inside; on a thing with a name a good part of it is enough
  const hosts = scene.objects.flatMap((h, k) => (OPEN.has(h.kind) ? [] : [{ h, k, b: h.outline ? boxOf(h.outline) : ([h.box.x, h.box.y, h.box.x + h.box.w, h.box.y + h.box.h] as const) }]))
  const hostOf = (p: Path, self: number) => {
    if (!pay(hosts.length)) return undefined
    const [x0, y0, x1, y1] = boxOf(p), n = p.length / 2
    return hosts.find(({ h, k, b }) => {
      if (k === self || b[0] > x1 || b[2] < x0 || b[1] > y1 || b[3] < y0 || h.box.w * h.box.h <= (x1 - x0) * (y1 - y0) * 0.8) return false
      let hit = 0; for (let k = 0; k < 8; k++) { const j = Math.floor((k / 8) * n) * 2, x = p[j]!, y = p[j + 1]!; if (h.outline ? inside(h.outline, x, y, pay) : x > b[0] && x < b[2] && y > b[1] && y < b[3]) hit++ }
      return hit >= (h.kind === 'form' ? 7 : 3)
    })?.h
  }
  scene.objects.forEach((o, i) => {
    if (apart.has(i)) return
    const p = scene.strokes[o.strokes[0]!]?.pts, host = o.kind === 'line' && p && hostOf(p, i)
    if (host) { if (host.kind !== 'form') detail.add(i) } else if (o.kind === 'line' && p && !onBody(p)) plain.add(i)
  })
  for (const f of all) if (f.mat !== Material.shadow && f.object !== undefined && f.object >= 0) body.add(f.object)
  const redo = (i: number) => loose && plain.has(i), lines: Line[] = comp.lines.filter((l) => !redo(l.object ?? -1))
  for (const i of plain) if (redo(i)) for (const k of scene.objects[i]!.strokes) { const s = scene.strokes[k]!; if (s.thin && s.tool !== 'eraser') lines.push({ pts: s.pts, from: s.raw, press: s.press, width: Math.max(5, s.size * 1.35), color: s.color, closed: s.closed, role: 'ink', object: i }) }
  const rings: Ringed[] = [], ground = groundOf([...comp.fills, ...comp.over]), waxes = new Map<CleanStroke, RGB>(), drawn = new Map([...scene.strokes].reverse().map((s) => [s.pts, s]))
  const waxOf = (s: CleanStroke) => { let c = waxes.get(s); if (!c) waxes.set(s, (c = shade(look.tint(s.color), -0.12))); return c }
  comp.lines = lines.map((l) => {
    const i = l.object ?? -1, bare = i >= 0 && !body.has(i) && l.role === 'contour' && !onBody(l.pts)
    if (l.role !== 'ink' && !bare && !(l.role === 'contour' && detail.has(i))) return l
    // the crayon it was drawn with, if it was not the plain pencil
    const s = drawn.get(l.pts) ?? (i >= 0 ? scene.objects[i]!.strokes.map((k) => scene.strokes[k]!).find((s) => !s.neutral && pay(40) && deltaE(waxOf(s), l.color) < 0.012) : undefined), own = s && !s.neutral ? look.tint(s.color) : null
    const under = behindLine(ground, l.pts, i, night, pay), tubes = tubesFor(own, under)
    if (body.has(i) || detail.has(i) || (i < 0 && hostOf(l.pts, i))) return { ...l, role: 'detail', width: Math.min(4.6, Math.max(3, l.width * 0.7)), color: own ? tubes.main : tubes.deep }
    if (loose) rings.push({ pts: l.pts, closed: !!l.closed, tubes, gap: 10 })
    const wax = loose && !own && plainWax ? plainWax(l.object ?? -1) : null
    return { ...l, role: 'ink', tubes: wax ? tubesFor(wax, under) : tubes, sun: SUN } satisfies Rope
  })
  // light round every body too, but only round the outermost of the skins it is modelled with
  const held: [number, number, number, number][] = []
  if (loose) for (const f of all.filter((f) => (f.object ?? -1) >= 0 && f.mat !== Material.shadow)) for (const p of f.paths) {
    const b = boxOf(p)
    if (held.length > 400 || girth(p) < 12 || held.some((h) => b[0] > h[0] - 6 && b[1] > h[1] - 6 && b[2] < h[2] + 6 && b[3] < h[3] + 6)) continue
    held.push(b); rings.push({ pts: p, closed: true, tubes: tubesFor(f.color, []), gap: 3 })
  }
  return rings
}

const GREEN = new Set<string>(['tree', 'conifer', 'palm'])
/** Nothing of the visitor's may be covered or crowded, and a tree of theirs needs no second one beside it. */
const roomFor = (scene: Scene, x: number, w: number, tip: number, foot: number) => {
  const clear = (b: { x: number; y: number; w: number; h: number }, m: number) => b.w > BOARD_W * 0.8 || x + w + m < b.x || x - w - m > b.x + b.w || tip - m > b.y + b.h || foot + 8 < b.y
  return scene.objects.every((o) => clear(o.box, GREEN.has(o.kind) ? 190 : o.kind === 'sun' || o.kind === 'moon' ? 0 : 30)) && scene.strokes.every((s) => s.object >= 0 || s.role === 'horizon' || s.tool === 'eraser' || clear(s.box, 24))
}

/** A circle is seldom rounder than this when the hand draws it; a square has 16 (length squared over area). */
const ROUND = 14.2
/**
 * Round, in the air and in no cold colour: up to three of them, as long as there is little else. They may be large: the sun behind his
 * Sower of November 1888 is 0.31 of the picture high. One that leans on another thing is a ball on a box, or a head, and one that comes
 * later and beside another thing is a wheel. What was a light stays one when a thing is put beside it. The O of a word is a letter.
 * And a light stands alone: with a line in it it is a face or a clock, with ears, legs or a tail it is somebody. Only rays may touch it,
 * or the one stem on which it sits.
 */
function orbsOf(scene: Scene, letters: Set<number>): number[] {
  if (scene.objects.length - letters.size > 8) return []
  const begun = scene.objects.map((o) => o.strokes.reduce((m, k) => Math.min(m, scene.strokes[k]!.mark), 1e6)), lights: number[] = []
  for (const i of scene.objects.map((_, i) => i).sort((a, b) => begun[a]! - begun[b]!)) {
    const o = scene.objects[i]!, { x, y, w, h } = o.box, cx = x + w / 2, cy = y + h / 2
    if (letters.has(i) || o.kind !== 'form' || o.strokes.length !== 1 || !o.outline || spun(o.outline) > ROUND || y + h > 650 || Math.min(w, h) < 14 || Math.max(w, h) > 480) continue
    if (o.tint && (lightnessOf(o.tint) <= 0.55 || (chroma(o.tint) >= 0.05 && (hue(o.tint) <= 25 || hue(o.tint) >= 118)))) continue
    const leans = (p: Path, by = 9) => { for (let k = 0; k < p.length; k += 2) if (((p[k]! - cx) / (w / 2 + by)) ** 2 + ((p[k + 1]! - cy) / (h / 2 + by)) ** 2 < 1) return true; return false }
    const bound = scene.objects.some(({ kind, box: b, strokes }, k) => k !== i && (kind !== 'line' || letters.has(k)) && ((begun[k]! < begun[i]! && !lights.includes(k) && y + h > b.y + b.h / 2)
      || (b.x < cx && b.x + b.w > cx && b.y < cy && b.y + b.h > cy && b.w * b.h > w * h) || strokes.some((j) => leans(scene.strokes[j]!.pts, 9 + 0.05 * Math.max(w, h)))))
    if (bound) continue
    const by = scene.objects.flatMap(({ kind, strokes }, k) => (k !== i && kind === 'line' && !letters.has(k) ? strokes.filter((j) => leans(scene.strokes[j]!.pts, 9 + 0.09 * Math.max(w, h))).map((j) => ({ j, k })) : [])), rays: number[] = []
    // one stem may bend, but it comes up from below, or it is short enough to be the first ray of a sun; of many rays each runs straight out, and none of them reaches another thing
    const ray = ({ j, k }: { j: number; k: number }) => {
      const p = scene.strokes[j]!.pts, n = p.length, out = Math.hypot(p[0]! - cx, p[1]! - cy) < Math.hypot(p[n - 2]! - cx, p[n - 1]! - cy), [ax, ay, bx, by1] = out ? [p[0]!, p[1]!, p[n - 2]!, p[n - 1]!] : [p[n - 2]!, p[n - 1]!, p[0]!, p[1]!], u = bx - ax, v = by1 - ay, l = Math.hypot(u, v), q = Math.hypot(ax - cx, ay - cy), one = by.length === 1
      if (l < (one ? 0.6 : 0.86) * runOf(p) || l < 8 || q < 0.2 * (w + h) || (u * (ax - cx) + v * (ay - cy)) / (l * q || 1) < (one ? 0.45 : 0.8) || (one && v < 0.55 * l && l > 0.4 * (w + h))) return false
      rays.push(v / l)
      return !scene.objects.some((t, m) => m !== i && m !== k && !letters.has(m) && t.box.x < bx + 60 && t.box.x + t.box.w > bx - 60 && t.box.y < by1 + 60 && t.box.y + t.box.h > by1 - 60 && t.strokes.some((z) => meets(scene.strokes[z]!.pts, p, t.kind === 'line' ? 16 : Math.min(60, 20 + 0.1 * Math.max(t.box.w, t.box.h)))))
    }
    if (!by.every(ray) || scene.objects.some((q, k) => { const e = k !== i && q.kind === 'line' && !letters.has(k) && around(scene, k); return e && inside(e, cx, cy) })) continue
    if (rays.length < 2 || rays.some((v) => v < 0.25)) lights.push(i)
  }
  return lights.slice(0, 3)
}

/** The line on which a ring sits, if it comes up to it from below: a stem. */
const stemOf = (scene: Scene, i: number): number => {
  const { x, y, w, h } = scene.objects[i]!.box, near = (u: number, v: number) => v > y + h / 2 && Math.hypot((u - x - w / 2) / (w / 2 + 12), (v - y - h / 2) / (h / 2 + 12)) < 1.05
  return scene.strokes.findIndex(({ pts: p, thin, closed, box, object }) => thin && !closed && scene.objects[object]?.kind === 'line' && box.y + box.h > y + 1.6 * h && (near(p[0]!, p[1]!) || near(p[p.length - 2]!, p[p.length - 1]!)))
}

/** The pen has come round to where it began: the ring as the reader will tidy it once it is lifted. */
function ringOf({ raw, press, size, pts, closed }: CleanStroke): Path | null {
  if (closed || pts.length < 24) return null
  const ink = inkOf({ t: 'pencil', c: 0, s: size, o: 1, p: Array.from({ length: (raw.length / 2) * 3 }, (_, i) => (i % 3 < 2 ? raw[((i / 3) | 0) * 2 + (i % 3)]! : (press[(i / 3) | 0]! - 0.3) / 1.4)) })
  return ink.closed && ink.thin && spun(ink.pts) < ROUND ? ink.pts : null
}

/**
 * The very first line belongs to nothing as long as the pen is down. So it is read at once as what it will be when the pen is
 * lifted, a line that means itself: otherwise the picture would turn over then.
 */
function asLine(scene: Scene): Scene {
  const { strokes } = scene
  if ((scene.mood !== 'abstract' && scene.mood !== 'landscape') || scene.objects.length || !strokes.length || strokes.some((s) => s.object >= 0 || s.role || !s.thin || s.tool === 'eraser')) return scene
  const came = strokes.map(ringOf), around = (p: Path) => { const [x0, y0, x1, y1] = boxOf(p); return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 } }
  return { ...scene, mood: 'abstract', strokes: strokes.map((s, i) => ({ ...s, object: i, closed: s.closed || !!came[i] })), objects: strokes.map((s, i) => ({ kind: came[i] ? 'form' : 'line', conf: 0.4, box: came[i] ? around(came[i]) : s.box, strokes: [i], outline: came[i]!, tint: s.neutral ? null : s.color, parts: {}, z: 0 })) }
}

export function enrich(given: Scene, first: Composition, look: Look, mode: ModeId): Composition {
  // blossoms bring wood of their own: what the composer builds for their line would only be thrown away
  // (and lines the core has put together to one thing are no writing, no branch and no bars)
  const whole = new Set(first.fills.flatMap((f) => (f.paths[0] && joined.has(f.paths[0]) ? [f.object ?? -1] : [])))
  const scene = asLine(given), words = wordsOf(scene).filter((w) => !whole.size || ![...w.objects].some((i) => whole.has(i))), written = new Set(words.flatMap((w) => w.strokes)), letters = new Set(words.flatMap((w) => [...w.objects])), free = freeLines(scene, words), base = scene === given || free.length ? first : compose(scene, look)
  const rnd = rng(scene.seed * 31 + 5), im = scene.imagination, empty = scene.mood === 'empty', wound = scene.mood === 'abstract' ? scene.objects.flatMap((o, i) => (!letters.has(i) && o.strokes.length && o.strokes.every((k) => whirlOf(scene.strokes[k]!)) && aloneIn(scene, i) ? [i] : [])) : [], open = isOpen(scene, base, mode), nocturne = mode === 'saintremy' && (open || free.length > 0 || (wound.length > 0 && wound.length === scene.objects.length)), night = empty || nocturne ? 1 : scene.night
  const role = (r: Role) => look.role(r, night), comp: Composition = empty ? emptyBoard(role, night, rnd, look) : { fills: [...base.fills], lines: [...base.lines], over: [...base.over] }
  // the pen is still down
  const live = (s: CleanStroke) => scene !== given || s.object < 0
  // in his night a dot is a star
  const dots = nocturne ? free.filter((s) => isDot(s) && !live(s) && !written.has(s)) : [], spring = free.length && !whole.size ? spray(free.filter((s) => !dots.includes(s)), look, im, scene.seed, mode, (s) => !live(s), words) : null
  // round things that nobody could name yet are the lights of the picture; on the golden wall only while there is nothing else, for a light needs air
  const orbs = scene.mood === 'abstract' && !spring ? orbsOf(scene, letters).filter((i) => !wound.includes(i)) : [], day = !nocturne && (spring || open || (orbs.length + wound.length > 0 && scene.objects.every((o, i) => o.kind === 'line' || orbs.includes(i) || wound.includes(i) || letters.has(i)))) ? openAir(mode) : null
  if (!nocturne && !day) { orbs.length = 0; if (mode !== 'reed') wound.length = 0 }
  // by day one that sits on a stem is no sun on a stick: it is one of his sunflowers
  const stems = new Map(day ? orbs.flatMap((i) => { const k = stemOf(scene, i); return k < 0 || written.has(scene.strokes[k]!) ? [] : [[i, scene.strokes[k]!.object] as const] }) : [])
  for (const i of stems.keys()) orbs.splice(orbs.indexOf(i), 1)
  if (spring) { comp.fills = []; comp.over = []; comp.lines = spring.lines }
  // what has a body keeps it, and what has feet gets ground under them
  const taken = new Set([...orbs, ...stems.keys(), ...wound, ...letters]), things = (nocturne || day) && !spring ? thingsOf(scene, comp, taken) : [], floor = floorOf(things), horizon = empty ? 590 : floor ? floor.y : scene.horizon, cast = floor ? comp.fills.filter((f) => f.mat === Material.shadow && (f.object ?? -1) >= 0) : []
  // what is written is painted from the visitor's own strokes, all of one word in one manner
  const byHand = spring ? [] : words, inked = new Set(byHand.flatMap((w) => w.strokes.map((s) => s.pts)))
  if (byHand.length) comp.lines = comp.lines.filter((l) => !inked.has(l.pts))
  const apartFrom = new Set([...orbs, ...stems.keys(), ...wound, ...(spring ? [] : letters)]), whirls = wound.flatMap((i) => scene.objects[i]!.strokes.map((k) => ({ s: scene.strokes[k]!, w: whirlOf(scene.strokes[k]!)! })))
  if (apartFrom.size) { const keep = (f: { object?: number }) => !apartFrom.has(f.object ?? -1), hole = carved(byHand); comp.fills = comp.fills.filter((f) => keep(f) && !hole(f)); comp.over = comp.over.filter((f) => keep(f) && !hole(f)); comp.lines = comp.lines.filter(keep) }
  if (day) {
    // in the air of Arles nothing throws a shadow, and what nobody coloured is yellow or orange: there is no blue without them (to Bernard, June 1888)
    comp.fills = [...day.sky, ...(floor ? lay(floor, cast, mode, 0, scene.seed) : []), ...comp.fills.filter((f) => (f.object ?? -1) >= 0 && ((mode === 'reed' && !floor) || f.mat !== Material.shadow))]
    if (mode !== 'reed' && !spring) apart(scene, comp, mix(day.sky[0]!.color, day.sky[0]!.color2!, 0.4), RUST, role)
  }
  // the star on a fir is laid on at the end; only the pen needs the bare paper that is kept for it
  const starry = new Map([...comp.fills].reverse().flatMap((f) => (f.mat === Material.light && f.flow?.mode === 'rays' && scene.objects[f.object ?? -1]?.kind === 'conifer' ? [[f.object!, { p: f.paths[0]!, at: f.flow.at, color: f.color }] as const] : [])))
  if (mode !== 'reed') comp.fills = comp.fills.filter((f) => f.mat !== Material.light || !starry.has(f.object ?? -1))
  // behind his sitters there is only paint: no curtain, no furniture
  if (scene.mood === 'portrait') comp.fills = comp.fills.filter((f) => f.mat !== Material.cloth || (f.object ?? -1) >= 0)
  // falling rain is not air: it keeps its own grey, and its strokes fall straight through his currents
  const rain = (f: Fill) => scene.objects[f.object ?? -1]?.kind === 'rain'
  comp.fills = comp.fills.map((f) => (f.mat === Material.sky && rain(f) ? { ...f, mat: Material.water } : f))
  // stacks come three in one: each stands by itself, and the edge of a field ends behind it
  comp.fills = comp.fills.flatMap((f) => (isStraw(f) && f.paths.length > 1 ? f.paths.map((p) => ({ ...f, paths: [p] })) : [f]))
  // the dark of a crescent is no ball in front of the glow: air and rings go on inside its curve (The Starry Night)
  const hollow = (f: Fill) => f.mat === Material.light && (f.glow ?? 1) < 0.2 && scene.objects[f.object ?? -1]?.kind === 'moon', hollows = new Set(comp.fills.filter(hollow).map((f) => f.object))
  comp.fills = comp.fills.filter((f) => !hollow(f))
  // the light and the gaps in a crown come with the strokes: no flat patches, no holes like buttons
  if (mode !== 'reed') comp.fills = comp.fills.filter((f) => scene.objects[f.object ?? -1]?.kind !== 'tree' || !((f.mat === Material.sky && (f.detail ?? 0) > 0.8) || (f.mat === Material.foliage && f.detail === 0.65 && f.bulge === 0.6)))
  // nor a wire round it: the last dabs of the crown are its edge
  if (mode !== 'reed') comp.lines = comp.lines.filter((l) => { const t = scene.objects[l.object ?? -1]?.kind === 'tree' && comp.fills.find((f) => f.object === l.object && f.mat === Material.foliage && f.paths.length === 1 && (f.bulge ?? 0) > 0.62), p = t && t.paths[0]!; if (!p) return true; const x = l.pts[0]!, y = l.pts[1]!; for (let k = 0; k < p.length; k += 2) if (Math.abs(p[k]! - x) + Math.abs(p[k + 1]! - y) < 3) return false; return true })
  const fires = flamesOf(scene, comp, mode === 'reed', behind), hearth = (l: Lamp) => l.kind === 'lamp' && fires.some((b) => { const { x, y, w, h } = scene.objects[b.object]!.box; return l.x > x && l.x < x + w && l.y > y - 9 && l.y < y + h })
  haunches(scene, comp)
  secondEye(scene, comp)
  chairs(scene, comp, mode === 'reed', behind)
  if (mode !== 'reed') ices(scene, comp)
  ponds(scene, comp, mode)
  bunches(scene, comp, mode)
  apples(scene, comp, mode === 'reed')
  const furs = cheeks(scene, comp)
  soften(scene, comp.fills)
  soften(scene, comp.over)
  comp.fills = oneSkin(comp.fills)
  hearts(scene, comp)
  const heads = people(scene, comp, look, night, mode === 'reed')
  if (mode === 'reed') {
    // water on land is paper with a few level strokes
    if (scene.mood === 'landscape') comp.fills = comp.fills.map((f) => (f.mat === Material.water && (f.object ?? -1) >= 0 && !rain(f) ? { ...f, color: mix(f.color, hex('#ffffff'), 0.6), color2: f.color2 && mix(f.color2, hex('#ffffff'), 0.6) } : f))
    embody(scene, comp, things, taken, false, true, SUN, behind)
    comp.lines.push(...outlines(scene, comp))
    necks(scene, comp)
    zouave(scene, comp)
    // planks and panes in watered ink, or a door is blacker than any of his
    for (const l of comp.lines) { const kind = scene.objects[l.object ?? -1]?.kind; if (l.role === 'detail' && l.width < 4.6 && (kind === 'house' || kind === 'castle')) faint.set(l, 0.44) }
  }
  else if (nocturne) dusk(scene, comp, role, floor, cast)
  else if (!day) { rehang(scene, comp, role, mode, night); const s = comp.fills.find((f) => f.mat === Material.sky && !f.paths.length); if (s) respray(scene, comp, mix(s.color, s.color2 ?? s.color, 0.5), role) }
  if (mode === 'arles' && !empty && !day) arlesScheme(scene, comp, night)
  // land brushed in white is snow, and his snow is never white: cream where the light falls, blue-violet where it does not
  const drifts = scene.strokes.some((s) => s.role === 'ground' && !s.thin && s.tool !== 'eraser' && lightnessOf(s.color) > 0.88 && chroma(s.color) < 0.03), snow = drifts || scene.objects.some((o) => o.kind === 'snowman')
  if (mode !== 'reed' && drifts) comp.fills = comp.fills.map((f) => { if (f.mat !== Material.field && f.mat !== Material.ground) return f; const [L, a, b] = toLab(f.color); return L > 0.5 && Math.hypot(a, b) < 0.03 ? { ...f, color: mix(f.color, hex(night > 0.5 ? '#a9bfdc' : '#f1ecd8'), 0.6), color2: mix(f.color2 ?? f.color, hex(night > 0.5 ? '#6f86bd' : '#b4bfdf'), 0.6) } : f })
  const storm = !empty && !nocturne && night < 0.4 && (scene.mood === 'landscape' || scene.mood === 'seascape') && scene.objects.some((o) => o.kind === 'lightning' || o.kind === 'rain')
  if (storm) thunder(scene, comp)
  const tubes = day && mode !== 'reed' ? day.tubes : mode !== 'reed' && !empty && !nocturne && (scene.mood === 'landscape' || scene.mood === 'seascape') ? weathered(scene, comp, night, snow, storm, mode) : null
  // a leg that stands a little apart is made of the same stuff
  const limbs = new Map(mode === 'reed' ? [] : things.flatMap((t) => { const f = comp.fills.find((f) => t.objects.has(f.object ?? -1) && f.mat === Material.object), wax = hex(nocturne ? '#d58c33' : '#a85a2c'), c = f ? mix(f.color, wax, 0.5) : wax; return [...t.objects].map((i) => [i, c] as const) }))
  if (mode !== 'reed') embody(scene, comp, things, taken, nocturne, false, SUN, behind)
  // rows of pen strokes begin where the water does
  const shore = scene.mood === 'seascape' ? comp.fills.reduce((y, f) => (f.mat === Material.water && f.paths.length === 1 && broadness(f.paths[0]!) > 200 ? Math.min(y, boxOf(f.paths[0]!)[1]) : y), horizon) : horizon
  const marks = spring ? [] : unnamed(scene, comp, look, night, apartFrom, limbs.size ? (i) => limbs.get(i) ?? (mode === 'arles' ? EARTH[3]! : null) : day && mode === 'arles' ? (i) => hex([...stems.values()].includes(i) ? '#5f8a3c' : '#e8a331') : null)
  const writing = write(byHand, scene, comp, look, mode, night, scene.mood !== 'abstract', SUN, purse(4e5))
  marks.push(...writing.rings)
  const dabs = new Dabs(rnd), front = new Dabs(rnd), glows: number[] = [], glowLab: number[] = []
  const outdoors = empty || scene.mood === 'landscape' || scene.mood === 'seascape'
  // each keeps the number it has among all of them, or one star more would shuffle the dashes of the others
  const heaven = empty ? EMPTY_LIGHTS : scene.lights, lights: Lamp[] = brightest(heaven).map((l) => {
    const own = [...comp.fills].reverse().find((f) => f.mat === Material.light && f.paths.length && broadness(f.paths[0]!) > l.r * 0.4 && Math.hypot(f.paths[0]![0]! - l.x, f.paths[0]![1]! - l.y) < l.r * 2.2 + 12)
    // a star drawn as large as a moon is painted like one
    return { ...l, kind: l.kind === 'star' && l.r > 34 ? 'moon' : l.kind, id: heaven.indexOf(l), color: own?.color ?? role(l.kind === 'lamp' ? 'windowLit' : l.kind), horn: own && hollows.has(own.object) ? comp.fills.find((f) => f.object === own.object && f.mat === Material.light && f.paths.length)!.paths[0]! : undefined }
  })
  const sky = comp.fills.findIndex((f) => f.mat === Material.sky && !f.paths.length)
  const added: Fill[] = [], shining = (l: Lamp) => { lights.push(l); added.push({ type: 'fill', paths: [l.rim ?? circle(l.x, l.y, l.r, 18)], color: l.color, mat: Material.light, glow: 0.8, detail: 0.8, flow: { mode: 'swirl', at: [l.x, l.y] } }) }
  /* a round thing that nobody could name yet hangs in his night like its other lights: gold, or in the warm colour it was drawn with */
  for (const i of orbs) {
    const o = scene.objects[i]!, b = o.box, gold = o.tint ? look.tint(o.tint) : hex('#edc84a')
    shining({ x: b.x + b.w / 2, y: b.y + b.h / 2, r: (b.w + b.h) / 4, wide: (2 * b.w) / (b.w + b.h), high: (2 * b.h) / (b.w + b.h), rim: o.outline!, kind: day ? 'sun' : b.w + b.h > 136 ? 'moon' : 'star', color: gold, id: 600 + i })
  }
  for (const s of dots) { const x = s.box.x + s.box.w / 2, y = s.box.y + s.box.h / 2; shining({ x, y, r: 13 + 5 * rng(Math.round(x) * 131 + Math.round(y) * 7)(), kind: 'star', color: s.neutral ? hex('#f4e3a0') : look.tint(s.color), id: 700 + s.mark }) }
  /* he never left a night with four stars */
  if ((outdoors || nocturne) && !empty && night > 0.55 && im > 0.3 && sky >= 0) {
    const sites = [[90, 70], [262, 210], [505, 62], [655, 150], [935, 78], [905, 260], [372, 128], [700, 296], [150, 312], [48, 215], [590, 260], [820, 60]] as const
    let left = Math.round(5 * im)
    for (let k = 0, id = scene.seed % sites.length; k < sites.length; k++, id = (id + 5) % sites.length) {
      const [sx, sy] = sites[id]!
      const rnd = rng(scene.seed * 17 + id), x = sx + (rnd() - 0.5) * 40, y = (sy + (rnd() - 0.5) * 30) * Math.min(1, horizon / 430), r = 6 + 7 * rnd() * rnd(), hue = rnd()
      if (left <= 0 || y > horizon - 70) continue
      // none stands in the blossom: where the branch comes near, a star goes out and another one lights up
      if (free.some((s) => { for (let i = 0; i < s.pts.length; i += 2) if (Math.abs(s.pts[i]! - x) < 58 && Math.abs(s.pts[i + 1]! - y) < 58) return true; return false })) continue
      if (lights.some((l) => Math.hypot(l.x - x, l.y - y) < l.r * (l.kind === 'star' ? 1.6 : 2.3) + 74) || scene.objects.some((o) => !spring && o.kind !== 'mountain' && o.kind !== 'hill' && x > o.box.x - 40 && x < o.box.x + o.box.w + 40 && y > o.box.y - 40 && y < o.box.y + o.box.h + 30)) continue
      const color = hue < 0.45 ? hex('#ecd35c') : hue < 0.65 ? hex('#f2eed0') : hex('#e2a93a')
      shining({ x, y, r, kind: 'star', color, id: 500 + id })
      left--
    }
  }
  /* the air turns round each light: a patch of the same sky, stroked in rings, behind the first thing that is not air */
  if (sky >= 0) {
    const skies = comp.fills.filter((f) => f.mat === Material.sky).slice(0, MOST_SKIES), at = comp.fills.findIndex((f) => f.mat > Material.light), low = Math.max(sky + 1, comp.fills.findLastIndex((f, i) => f.mat === Material.sky && (at < 0 || i < at)) + 1)
    const rings = lights.flatMap((l) => { const disc = circle(l.x, l.y, l.kind === 'star' ? l.r * 2.3 + 20 : Math.min(l.r * 2.1 + 26, l.rim ? l.r + 160 : 1e3), 40); return skies.flatMap((f): Fill[] => { const top = f.paths.length ? boxOf(f.paths[0]!)[1] : -99; return l.y + l.r * 2.4 + 26 < top ? [] : [{ ...f, paths: [disc.map((v, k) => (k & 1 ? Math.max(v, top) : v))], detail: l.kind === 'star' ? 0.5 : 0.25, flow: { mode: (hearth(l) ? night < 0.5 : mode === 'arles' && l.kind !== 'star') ? 'rays' : 'swirl', at: [l.x, l.y] } }] }).concat(l.horn ? [{ ...comp.fills[sky]!, paths: [circle(l.x, l.y, l.r * 0.98, 40)], detail: 0.25, flow: { mode: 'swirl', at: across(l, l.horn) } }] : []) })
    // and round each whirl the wind comes in from further out
    for (const { w } of whirls) rings.push({ ...comp.fills[sky]!, paths: [circle(w.x, w.y, w.reach + 46, 40)], detail: 0.12, flow: { mode: 'swirl', at: [w.x, w.y] } })
    comp.fills.splice(low, 0, ...rings)
    // stars of our own stand in front of cloud, but behind the land
    const front = comp.fills.findIndex((f) => f.mat > Material.light)
    comp.fills.splice(front < 0 ? comp.fills.length : front, 0, ...added)
  }
  const air = sky >= 0 ? comp.fills[sky]! : comp.fills[0]!
  const arles = mode === 'arles', wet = outdoors && comp.fills.some((f) => f.mat === Material.water && !rain(f))
  const book = bookOf(scene, mode), before = book.known, now = performance.now(), fresh: boolean[] = [], me = (book.known = [])
  let born = 0
  for (const l of lights) {
    const known = meet(book, before, l, now), at = dabs.length, young = now - known.born < GROW
    if (young) born = Math.max(born, known.born)
    dabs.rnd = rng(scene.seed * 31 + 97 * l.id + 5)
    const beams = l.kind === 'sun' ? beamsOf(comp, l) : [], from = beams.length ? Math.max(l.r, beams.reduce((q, b) => q + reachOf(l, b), 0) / beams.length) : l.r, on = daubed(scene, l) ? On.sky : On.air
    const shaped = !empty && l.id < heaven.length && heaven[l.id]!.kind === 'star' && l.r >= STARRY
    // a fire lets its own strokes go
    if (mode === 'reed' && hearth(l)) { /* see ink */ }
    else if (mode === 'reed') inkHalo(dabs, l, night, l.kind === 'moon' && !shaped ? comp.fills.filter((f) => f.mat === Material.light && f.paths.length > 0 && Math.hypot(f.paths[0]![0]! - l.x, f.paths[0]![1]! - l.y) < l.r * 1.6) : [], from, shaped, outdoors ? shore + 3 : BOARD_H, !!day)
    else if (arles && l.kind === 'star') sparks(dabs, l, l.color)
    else halo(dabs, l, l.color, night, mode, mix(air.color, air.color2 ?? air.color, Math.min(1, l.y / Math.max(200, horizon))), arles ? l.r : from, on, hearth(l) && night < 0.5)
    if (beams.length) shine(dabs, l, beams, l.color, mode, on)
    // a star's thin column beside somebody's hand would look like something they hold
    const taken = l.kind === 'star' && scene.objects.some((o) => o.kind !== 'water' && o.box.y + o.box.h > horizon && o.box.w < BOARD_W * 0.8 && l.x > o.box.x - 24 && l.x < o.box.x + o.box.w + 24)
    if (wet && mode !== 'reed' && !taken) columns(dabs, l, Math.max(horizon, l.y + l.r), night, l.color)
    known.dabs = dabs.since(at)
    if (young) dabs.arriving(at)
    if (glows.length >= 20 * 4) continue
    fresh.push(young)
    const star = l.kind === 'star', hard = (arles || (day && mode === 'reed')) && l.kind === 'sun' && night < 0.5
    glows.push(l.x, l.y, star ? l.r * (arles ? 1.3 : 2.3) + 13 : hard ? Math.min(l.r * 2.4 + 175, l.rim ? l.r * 0.65 + 246 : 1e3) : Math.min(l.r * 1.9 + 34, l.rim ? l.r + 146 : 1e3), star ? 0.8 : hard ? 1.05 : 0.92)
    glowLab.push(...toLab(star && arles ? hex('#5fa896') : hard ? mix(l.color, hex('#d6962f'), 0.62) : mix(l.color, hex(night > 0.5 ? '#b3cdb4' : '#dfe4b4'), 0.72)))
  }
  for (const k of before) if (k.dabs.length) book.gone.push({ dabs: k.dabs, at: now })
  // under a black sky the air behind a bird is a little lighter, so that it can be seen
  if (storm && !arles) for (const o of scene.objects) if (o.kind === 'bird' && o.box.y + o.box.h < horizon && glows.length < 44 * 4) { glows.push(o.box.x + o.box.w / 2, o.box.y + o.box.h / 2, Math.max(o.box.w, o.box.h) * 0.5 + 24, 0.6); glowLab.push(...toLab(hex('#86aac0'))); fresh.push(false) }
  book.gone = book.gone.filter((g) => now - g.at < DRY)
  /* In about every second picture one dark vertical, tall or short, across from where the visitor began, and only where there is room. */
  if ((scene.mood === 'landscape' || (nocturne && !spring)) && im > 0.5) {
    const own = rng(scene.seed * 31 + 11), wanted = own() < (nocturne ? 0.65 : 0.55), toss = own() < 0.5, from = scene.from?.[0] ?? 500, right = Math.abs(from - 500) < 60 ? toss : from < 500, inset = 60 + 115 * own(), grown = 0.52 + 0.48 * own()
    const w = (22 + 26 * grown) * (0.75 + 0.25 * im), foot = nocturne ? BOARD_H - 34 : Math.min(BOARD_H - 40, horizon + (BOARD_H - horizon) * (0.22 + 0.16 * own()))
    // it keeps its place until somebody draws there; only then does it look for another
    const site = !wanted ? undefined : [inset, BOARD_W - inset, inset + 105, BOARD_W - inset - 105].map((x) => (right ? BOARD_W - x : x)).flatMap((x) => {
      let tip = Math.max(night > 0.5 ? 60 : 120, foot - 640 * im * grown)
      for (const l of lights) if (l.kind !== 'star' && Math.abs(l.x - x) < l.r * 2.6 + w) tip = Math.max(tip, l.y + l.r + 74)
      return foot - tip > 170 && roomFor(scene, x, w, tip, foot) ? [[x, tip]] : []
    })[0]
    if (site) { const c = cypress(site[0]!, foot, site[1]!, w, role, night, own, 900); comp.lines = comp.lines.flatMap((l) => (l.object ?? -1) < 0 ? behind(l, c.fills) : [l]); comp.fills.push(...c.fills); comp.lines.push(...c.lines) }
  }
  if (nocturne) {
    // the air beside a mark turns pale, so that a dark line stands in light as his cypress does
    const run = marks.reduce((q, m) => q + paces(m.pts, 20, m.closed).length * 10, 0), pace = Math.max(34, run / (MAX_GLOWS - glows.length / 4 - marks.length))
    for (const m of marks) if (m.tubes.rim && glows.length < MAX_GLOWS * 4) for (let p = paces(m.pts, pace, m.closed), k = 0; k < p.length && glows.length < MAX_GLOWS * 4; k += 2) { const tide = 0.5 + 0.5 * Math.sin(k * pace * 0.0125 + p[0]!); glows.push(p[k]!, p[k + 1]!, Math.max(32, pace) * (0.95 + 0.5 * tide), 0.34 + 0.32 * tide); glowLab.push(...toLab(mix(hex('#a4c9c6'), hex('#c6d8b4'), tide))); fresh.push(false) }
    aura(dabs, marks, mix(air.color, air.color2 ?? air.color, 0.4), SUN)
  }
  for (const { s, w } of whirls) whirl(dabs, w, mode, s.neutral ? null : seen(look.tint(s.color), mode), scene.seed * 31 + 977 * s.object)
  const broad = scene.strokes.filter((s) => !s.thin && s.tool !== 'eraser')
  if (outdoors || nocturne) comp.lines.unshift(...ridgeLines(comp.fills, comp.over, comp.lines, look, night, broad))
  if (mode !== 'reed') ripples(dabs, comp)
  for (const b of fires) { dabs.rnd = rng(scene.seed * 31 + 607 + b.object); if (mode === 'reed') { front.rnd = dabs.rnd; ink(dabs, b, front); front.rnd = rnd } else burn(dabs, b) }
  touches(dabs, comp, broad, mode === 'reed')
  if (mode !== 'reed') brim(dabs, comp, furs, purse(1e6))
  heads.forEach((head, i) => { dabs.rnd = rng(scene.seed * 31 + 409 + i); for (const d of head) dabs.add(d) })
  if (outdoors) stacks(dabs, comp, look, night, scene.key[0] > 0 ? 1 : -1, mode === 'reed', broad)
  // round a sitter's head the wall winds along with the contour; out of doors the sky runs up to a thing and stops, or every arm and leg gets echoes like a map
  if (outdoors) comp.lines = comp.lines.map((l) => { if (l.role !== 'contour' || (l.object ?? -1) < 0) return l; const q = { ...l, role: 'detail' as const }; quiet.add(q); return q })
  /* poppies along the front of a field; out of the snow come dry stalks, and blue shadows lie on it */
  if (mode !== 'reed' && ((scene.mood === 'landscape' && night < 0.5 && im > 0.3) || empty)) {
    const rnd = (dabs.rnd = rng(scene.seed * 31 + 13))
    for (let i = 0, n = Math.round((empty ? 10 : 26) * im); i < n; i++) {
      const y = BOARD_H - 14 - 150 * rnd() * rnd(), k = 0.6 + 0.5 * (y / BOARD_H), x = rnd() * BOARD_W, c = rnd() < 0.75 ? hex('#c4472b') : hex('#e08a4a')
      if (snow) {
        if (i % 3) dabs.add({ x, y, angle: 0.06 * (rnd() - 0.5) + (rnd() < 0.5 ? Math.PI : 0), len: (30 + 26 * rnd()) * k, wid: 6 * k, foot: Foot.bristle, color: jit(hex('#a9b6df'), rnd, 0.05, 0.1), color2: hex('#8b9bd0'), height: 0.8, dry: 0.2, on: On.land })
        else for (let j = 0, n = 2 + Math.floor(3 * rnd()); j < n; j++) dabs.add({ x: x + (j - n / 2) * 5 * k, y: y - 4 * rnd(), angle: -Math.PI / 2 + (j - (n - 1) / 2) * 0.3 + 0.3 * (rnd() - 0.5), len: (13 + 12 * rnd()) * k, wid: 3 * k, foot: Foot.line, color: jit(hex('#b48b3e'), rnd, 0.07, 0.15), color2: hex('#7d5c34'), height: 1, on: On.land })
        continue
      }
      dabs.add({ x, y, angle: rnd() * 6, len: 10 * k, wid: 8.5 * k, foot: Foot.dab, color: jit(c, rnd, 0.06, 0), color2: hex('#8f2f28'), height: 1.4, on: On.land })
    }
  }
  // on top of everything, and the ends of fields do not run through it
  if (byHand.length) {
    dabs.rnd = rng(scene.seed * 31 + 211); writing.calm(dabs)
    if (writing.bare.length) comp.lines = comp.lines.flatMap((l) => ((l.object ?? -1) < 0 ? behind(l, writing.bare) : [l]))
    comp.fills.push(...writing.bare); comp.lines.push(...writing.lines)
  }
  spring?.bloom(front)
  for (const i of stems.keys()) { const { box: b, tint } = scene.objects[i]!; sunflower(b.x + b.w / 2, b.y + b.h / 2, (b.w + b.h) * 0.33, i, tint ? look.tint(tint) : null, mode === 'reed', [], rnd).head(front) }
  for (const [i, { p, at, color }] of starry) { front.rnd = rng(scene.seed * 31 + 733 + i); starOnTop(front, p, at, color, night, mode === 'reed', SUN) }
  const pad = (a: number[], n: number) => { const f = new Float32Array(n); f.set(a.slice(0, n)); return f }
  const leaving = Float32Array.from(book.gone.flatMap((g) => g.dabs.map((v, i) => (i % DAB_FLOATS === DAB_FLOATS - 1 ? v % 10 + 10 : v)))), settle = () => { for (const k of me as { born: number }[]) k.born = -1e9; book.gone = [] }
  extras.set(comp, { fresh, born, leaving, left: Math.max(0, ...book.gone.map((g) => g.at)), settle, dabs: dabs.data, front: front.data, glows: pad(glows, MAX_GLOWS * 4), glowLab: pad(glowLab, MAX_GLOWS * 3), glowCount: Math.min(MAX_GLOWS, glows.length / 4), night, mood: scene.mood, storm, horizon: day && !floor ? BOARD_H + 100 : mode === 'reed' ? shore : horizon, tubes })
  return comp
}

/** Our own night: the moon on the left, a cypress on the right, a cottage awake under the hills. */
const EMPTY_LIGHTS: Light[] = [
  { x: 172, y: 148, r: 45, kind: 'moon' }, { x: 362, y: 70, r: 10, kind: 'star' }, { x: 690, y: 100, r: 15, kind: 'star' }, { x: 540, y: 52, r: 8, kind: 'star' }, { x: 930, y: 132, r: 13, kind: 'star' },
  { x: 62, y: 336, r: 9, kind: 'star' }, { x: 284, y: 338, r: 14, kind: 'star' }, { x: 668, y: 330, r: 8, kind: 'star' }, { x: 950, y: 326, r: 9, kind: 'star' },
]
function emptyBoard(role: (r: Role) => RGB, night: number, rnd: () => number, look: Look): Composition {
  const fills: Fill[] = [], lines: Line[] = [], add = (f: Omit<Fill, 'type'>) => fills.push({ type: 'fill', ...f })
  const land = (top: number[]): Path => path([...curve(top), BOARD_W + 40, BOARD_H + 20, -40, BOARD_H + 20])
  add({ paths: [], color: role('skyHigh'), color2: role('skyLow'), grad: [0, 0, 0, 560], mat: Material.sky, detail: 0.12 })
  EMPTY_LIGHTS.forEach((l, i) => {
    const c = l.kind === 'moon' ? role('moon') : [hex('#ecd35c'), hex('#f4efd2'), hex('#e2a93a')][i % 3]!
    if (l.kind === 'moon') { // a crescent: the disc less a smaller one pushed to its right
      const p: number[] = []
      for (let k = 0; k <= 22; k++) { const a = 0.75 + (k / 22) * (Math.PI * 2 - 1.5); p.push(l.x + Math.cos(a) * l.r, l.y + Math.sin(a) * l.r) }
      for (let k = 22; k >= 0; k--) { const a = 1.12 + (k / 22) * (Math.PI * 2 - 2.24); p.push(l.x + 19 + Math.cos(a) * l.r * 0.76, l.y + Math.sin(a) * l.r * 0.76) }
      add({ paths: [circle(l.x, l.y, l.r)], color: hex('#dfe3a0'), mat: Material.light, glow: 0.8, detail: 0.1, flow: { mode: 'angle', at: [1.75] } })
      add({ paths: [path(p)], color: hex('#dcb428'), color2: hex('#cf8f22'), grad: [l.x - 14, l.y, l.x - l.r, l.y], mat: Material.light, glow: 1, detail: 0.1, flow: { mode: 'swirl', at: [l.x, l.y] } })
    } else add({ paths: [circle(l.x, l.y, l.r, 20)], color: c, mat: Material.light, glow: 1, detail: 0.8, flow: { mode: 'swirl', at: [l.x, l.y] } })
  })
  add({ paths: [land([-40, 520, 90, 486, 230, 500, 380, 540, 540, 552, 690, 520, 830, 478, 960, 462, 1040, 470])], color: role('hillFar'), color2: role('hill'), grad: [0, 470, 0, 580], mat: Material.stone, detail: 0.25, flow: { mode: 'contour', force: 0.2 } })
  add({ paths: [land([-40, 566, 120, 590, 300, 580, 470, 556, 640, 562, 800, 592, 1040, 560])], color: role('hill'), color2: role('mountain'), grad: [0, 560, 0, 640], mat: Material.stone, detail: 0.25 })
  add({ paths: [land([-40, 634, 160, 616, 360, 626, 560, 644, 780, 630, 1040, 612])], color: hex('#5f6c36'), color2: hex('#ab8a30'), grad: [0, 620, 0, 770], mat: Material.field, detail: 0.25 })
  /* the cottage, awake: a lamp in two windows and a thread of smoke */
  const K = 1.5, at = (...q: number[]) => path(q.map((v, i) => (i & 1 ? 630 + v * K : 318 + v * K))), wall = shade(role('wall'), 0.02), dark = look.contour(role('wallShade'), night)
  const lamp = deltaE(wall, role('windowLit')) < 0.13 ? hex('#e07f2a') : role('windowLit')
  const part = (color: RGB, mat: Fill['mat'], angle: number, q: Path, glow = 0) => add({ paths: [q], color, mat, detail: 0.75, glow, flow: { mode: 'angle', at: [angle] } })
  part(hex('#7c5b45'), Material.stone, 1.5, at(14, -56, 14, -80, 23, -80, 23, -60))
  part(role('wallShade'), Material.wall, 1.55, at(0, 0, 0, -38, 34, -38, 34, 0))
  part(wall, Material.wall, 1.5, at(34, 2, 34, -38, 58, -64, 82, -37, 82, 2))
  part(hex('#a5653a'), Material.wood, -0.95, at(-7, -36, 14, -67, 60, -68, 36, -36))
  part(lamp, Material.light, 1.5, at(49, -13, 49, -31, 58, -31, 58, -13), 0.6)
  part(lamp, Material.light, 1.5, at(62, -13, 62, -31, 71, -31, 71, -13), 0.6)
  part(hex('#e0a93a'), Material.light, 1.5, at(10, -11, 10, -26, 22, -26, 22, -11), 0.6)
  for (const q of [at(-8, -35, 14, -68, 60, -68), at(60, -68, 87, -34), at(58, -66, 34, -35), at(82, -36, 82, 3), at(0, -35, 0, 3), at(34, -34, 34, 4), at(-3, 3, 34, 5, 86, 3)]) lines.push({ pts: q, width: 4.2, color: dark, role: 'contour', object: -1 })
  for (const q of [at(48, -22, 72, -22), at(60, -32, 60, -12), at(16, -27, 16, -10)]) lines.push({ pts: q, width: 2.6, color: dark, role: 'detail', object: -1 })
  for (const c of [cypress(806, 742, 128, 44, role, night, rnd, 901), cypress(872, 730, 356, 30, role, night, rnd, 902)]) { fills.push(...c.fills); lines.push(...c.lines) }
  return { fills, lines, over: [] }
}
