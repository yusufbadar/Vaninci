/**
 * People: face, figure, snowman, and a single eye. A doodle is read from its geometry; what the recogniser knows makes it surer.
 * Every part is a hint and may be missing. All in board units.
 *
 *   face      eyeL, eyeR [x, y]   mouth [x0,y0, mx,my, x1,y1] left corner, middle, right corner   nose [x, y, w, h]
 *             roles: outline or head, eye, pupil, mouth, teeth, nose, ear, brow, hair, beard, glasses, hat; below the chin body, arm, hand, shoulder, neck
 *             No outline: the head is built round the features. Marks of a body or of arms: the sitter gets sleeves and folded hands.
 *             Written back for the painters: skull [x, y, half width, half height, left eye x,y, right eye x,y, mouth left x,y, middle x,y, right x,y]
 *   figure    head [x, y, r]   body [neck x,y, hip x,y]   arms, legs [joint x,y, end x,y] * n   skirt [top x,y, left x,y, right x,y]
 *             roles: head, body, arm, leg, skirt or dress, hat, hair, eye, mouth, wing, halo
 *             A body drawn in one line with its arms and legs is taken apart; loops on the ground are crossed legs; loops from the back are wings.
 *   form      frame [1]: the moulding round whoever sits inside it, a face or a figure                                    role: frame
 *   snowman   balls [x, y, r] * n                                  roles: ball, hat, arm, nose, eye, mouth, button, scarf
 *   eye       iris [x, y, r]   pupil [x, y]                        roles: outline or lid, iris, pupil, lash, brow
 *
 * Strokes without a role are guessed at; whatever is still unknown is drawn as the visitor drew it.
 */
import { lightness, mix, shade } from '../color.ts'
import type { Easel } from '../compose.ts'
import { box, curve, ellipse, length, path } from '../shapes.ts'
import type { Role } from '../style.ts'
import { Material, type CleanStroke, type Fill, type Flow, type Line, type Path, type RGB, type SceneObject } from '../types.ts'
import { hullArea, slices } from './animals.ts'

/* ------------------------------------------------------------------ drawing instruments */

export const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v)
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t
/** smooth step from 0 at a to 1 at b */
export const ramp = (v: number, a: number, b: number) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t) }

/** A place to draw in: its own middle, its own unit along each axis, its own tilt. */
export interface Frame { x: number; y: number; ax: number; ay: number; rot: number; c: number; s: number }
export const frame = (x: number, y: number, ax: number, ay: number, rot = 0): Frame => ({ x, y, ax, ay, rot, c: Math.cos(rot), s: Math.sin(rot) })
/** frame units to board units */
export const at = (f: Frame, u: number, v: number): [number, number] => [f.x + u * f.ax * f.c - v * f.ay * f.s, f.y + u * f.ax * f.s + v * f.ay * f.c]
/** board units to frame units */
export const into = (f: Frame, x: number, y: number): [number, number] => { const dx = x - f.x, dy = y - f.y; return [(dx * f.c + dy * f.s) / f.ax, (dy * f.c - dx * f.s) / f.ay] }
export const place = (f: Frame, uv: ArrayLike<number>): number[] => { const out: number[] = []; for (let i = 0; i + 1 < uv.length; i += 2) out.push(...at(f, uv[i]!, uv[i + 1]!)); return out }
/** a smooth closed form through points of the frame */
export const blob = (f: Frame, uv: ArrayLike<number>, per = 5): Path => curve(place(f, uv), true, per)
/** a smooth open line through points of the frame */
export const sweep = (f: Frame, uv: ArrayLike<number>, per = 6): Path => curve(place(f, uv), false, per)
/** line weight along a path, t from 0 to 1: a trained line swells and thins */
export const weigh = (p: Path, w: (t: number) => number): Float32Array => { const n = p.length / 2; return Float32Array.from({ length: n }, (_, i) => w(i / Math.max(1, n - 1))) }
export const swell = (t: number) => 0.25 + 0.75 * Math.sin(Math.PI * clamp(t, 0, 1)) ** 0.7

export const RAYS = 60
/** An outline as its distance from the middle of the frame, in frame units, along RAYS directions clockwise from the top. */
export function radii(p: ArrayLike<number>, f: Frame): Float32Array {
  const out = new Float32Array(RAYS), n = p.length / 2
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n, [ax, ay] = into(f, p[i * 2]!, p[i * 2 + 1]!), [bx, by] = into(f, p[j * 2]!, p[j * 2 + 1]!)
    const a0 = Math.atan2(ax, -ay); let turn = Math.atan2(bx, -by) - a0
    if (turn > Math.PI) turn -= Math.PI * 2
    if (turn < -Math.PI) turn += Math.PI * 2
    const step = (Math.PI * 2) / RAYS, k0 = Math.ceil(Math.min(a0, a0 + turn) / step), k1 = Math.floor(Math.max(a0, a0 + turn) / step)
    for (let k = k0; k <= k1; k++) {
      const dx = Math.sin(k * step), dy = -Math.cos(k * step), ex = bx - ax, ey = by - ay, det = dx * ey - dy * ex
      const r = Math.abs(det) < 1e-6 ? Math.hypot(ax, ay) : (ax * ey - ay * ex) / det
      const q = ((k % RAYS) + RAYS) % RAYS
      if (r > out[q]!) out[q] = r
    }
  }
  for (let k = 0; k < RAYS; k++) if (!out[k]) { let a = 1; while (a < RAYS && !out[(k + a) % RAYS] && !out[(k - a + RAYS) % RAYS]) a++; out[k] = out[(k + a) % RAYS]! || out[(k - a + RAYS) % RAYS]! || 1 }
  return out
}

export const TURN = Math.PI / 180
/** Points along an outline between two angles (degrees, clockwise from the top), k = 1 on the line, less inside it. */
export function rim(f: Frame, r: Float32Array, a0: number, a1: number, k = 1, n = 12): number[] {
  const out: number[] = []
  for (let i = 0; i <= n; i++) {
    const a = lerp(a0, a1, n ? i / n : 0) * TURN, q = ((a / (Math.PI * 2)) * RAYS + RAYS * 4) % RAYS, j = Math.floor(q), R = lerp(r[j]!, r[(j + 1) % RAYS]!, q - j) * k
    out.push(...at(f, Math.sin(a) * R, -Math.cos(a) * R))
  }
  return out
}

/** Above zero when a path runs clockwise on the board. */
const winding = (q: ArrayLike<number>) => { let t = 0; for (let i = 0; i < q.length; i += 2) { const j = (i + 2) % q.length; t += q[i]! * q[j + 1]! - q[j]! * q[i + 1]! } return t }
export function holds(p: ArrayLike<number>, x: number, y: number): boolean {
  let hit = false
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) if (p[i + 1]! > y !== p[j + 1]! > y && x < ((p[j]! - p[i]!) * (y - p[i + 1]!)) / (p[j + 1]! - p[i + 1]!) + p[i]!) hit = !hit
  return hit
}

/** Contours wait here until every form is down: a line shows only where nothing painted after it stands in front. */
export class Ink {
  private lines: { p: Path; width: number; c: RGB; closed: boolean; lost: number; turn: number; at: number }[] = []
  private masks: { p: number[]; x0: number; y0: number; x1: number; y1: number; at: number; own: number }[] = []
  private ready: { l: Omit<Line, 'role'> & { role?: Line['role'] }; at: number }[] = []
  private n = 0
  /** This form now covers what was there before, all but its own line. */
  over(p: ArrayLike<number>, own = 0) { const q = thin(p, 26), b = box(q); this.masks.push({ p: q, x0: b.x, y0: b.y, x1: b.x + b.w, y1: b.y + b.h, at: ++this.n, own }) }
  line(p: ArrayLike<number>, width: number, c: RGB, closed = true, lost = 1, turn = 0) { if (p.length > 5) this.lines.push({ p: path(p), width, c, closed, lost, turn: turn || winding(p), at: ++this.n }); return this.n }
  /** A form and its line. */
  shape(p: ArrayLike<number>, width: number, c: RGB, lost = 1) { this.over(p); return this.line(p, width, c, true, lost) }
  /** A line that is ready as it is. */
  own(l: Omit<Line, 'role'> & { role?: Line['role'] }) { this.ready.push({ l, at: ++this.n }) }
  draw(e: Easel, object: number) {
    for (const { l, at } of this.ready) {
      const b = box(l.pts), near = this.masks.filter((m) => m.at > at && m.x0 < b.x + b.w && m.x1 > b.x && m.y0 < b.y + b.h && m.y1 > b.y), n = l.pts.length / 2
      if (!near.length) { e.line(l); continue }
      let from = -1
      const end = (k: number) => { if (from >= 0 && k - from > 1) e.line({ ...l, pts: l.pts.slice(from * 2, k * 2), press: l.press?.slice(from, k), closed: false }); from = -1 }
      for (let k = 0; k < n; k++) { const x = l.pts[k * 2]!, y = l.pts[k * 2 + 1]!; if (near.some((m) => x > m.x0 && x < m.x1 && y > m.y0 && y < m.y1 && holds(m.p, x, y))) end(k); else if (from < 0) from = k }
      end(n)
    }
    for (const l of this.lines) {
      const b = box(l.p), near = this.masks.filter((m) => m.at > l.at && m.own !== l.at && m.x0 < b.x + b.w && m.x1 > b.x && m.y0 < b.y + b.h && m.y1 > b.y)
      if (!near.length) { contour(e, l.p, l.width, l.c, object, l.closed, l.lost, l.turn); continue }
      const n = l.p.length / 2, seen = Array.from({ length: n }, (_, k) => { const x = l.p[k * 2]!, y = l.p[k * 2 + 1]!; return !near.some((m) => x > m.x0 && x < m.x1 && y > m.y0 && y < m.y1 && holds(m.p, x, y)) })
      const start = l.closed ? seen.indexOf(false) : 0
      if (start < 0) { contour(e, l.p, l.width, l.c, object, true, l.lost, l.turn); continue }
      let run: number[] = []
      const end = () => { if (run.length > 7) contour(e, run, l.width, l.c, object, false, l.lost, l.turn); run = [] }
      for (let k = 0; k < n + (l.closed ? 1 : 0); k++) { const j = (start + k) % n; if (seen[j]) run.push(l.p[j * 2]!, l.p[j * 2 + 1]!); else end() }
      end()
    }
  }
}

/** Lines lie on top of all paint, so whatever passes behind a new form has to be cut where the form begins. */
export function hide(e: Easel, object: number, forms: ArrayLike<number>[]) {
  const masks = forms.map((p) => ({ p: p.length > 90 ? thin(p, 44) : p, b: box(p) }))
  for (let k = e.lines.length - 1; k >= 0; k--) {
    const l = e.lines[k]!; if (l.object === object) continue
    const b = box(l.pts), near = masks.filter(({ b: m }) => m.x < b.x + b.w && m.x + m.w > b.x && m.y < b.y + b.h && m.y + m.h > b.y); if (!near.length) continue
    const n = l.pts.length / 2, seen = Array.from({ length: n }, (_, j) => { const x = l.pts[j * 2]!, y = l.pts[j * 2 + 1]!; return !near.some((m) => x > m.b.x && x < m.b.x + m.b.w && y > m.b.y && y < m.b.y + m.b.h && holds(m.p, x, y)) }), start = l.closed ? seen.indexOf(false) : 0
    if (!seen.includes(false)) continue
    const out: Line[] = [], end = (run: number[]) => { if (run.length > 1) out.push({ ...l, closed: false, pts: path(run.flatMap((j) => [l.pts[j * 2]!, l.pts[j * 2 + 1]!])), from: l.from && path(run.flatMap((j) => [l.from![j * 2]!, l.from![j * 2 + 1]!])), press: l.press && Float32Array.from(run, (j) => l.press![j]!) }) }
    let run: number[] = []
    for (let q = 0; q < n; q++) { const j = (start + q) % n; if (seen[j]) run.push(j); else { end(run); run = [] } }
    end(run); e.lines.splice(k, 1, ...out)
  }
}

/** An outline the way a draughtsman leaves it: firm underneath and in the shade, nearly lost where the light falls. */
export function contour(e: Easel, p: ArrayLike<number>, width: number, c: RGB, object: number, closed = true, lost = 1, turn = 0) {
  const q = path(closed ? [...Array.from(p), p[0]!, p[1]!] : p), n = q.length / 2, [kx, ky] = e.scene.key, l = Math.hypot(kx, ky) || 1, press = new Float32Array(n)
  if (!turn) turn = winding(q)
  for (let i = 0; i < n; i++) {
    const a = Math.max(0, i - 1) * 2, b = Math.min(n - 1, i + 1) * 2, dx = q[b]! - q[a]!, dy = q[b + 1]! - q[a + 1]!, m = (Math.hypot(dx, dy) || 1) * l, lit = ((dy * kx - dx * ky) / m) * (turn < 0 ? -1 : 1)
    press[i] = clamp(0.64 - 0.46 * lost * lit, 0.2, 1) * (closed ? 1 : swell(clamp(i / (n - 1), 0.03, 0.97)))
  }
  e.line({ pts: q, press, width, color: c, object })
}

/** Which side is in shade: 1 right, -1 left. */
export const shadeSide = (e: Easel) => (e.scene.key[0] > 0 ? -1 : 1)

/** What light does to skin or fur, from lit to deepest, all in the artist's own pigments. */
export interface Tones { light: RGB; base: RGB; half: RGB; dark: RGB; deep: RGB; line: RGB }
export function tones(e: Easel, c: RGB, shadow: RGB, own: boolean): Tones {
  // a face the visitor made green is shaded with green, a natural one with the artist's shadow colour
  const s = own ? mix(shade(c, -0.2), shadow, 0.25) : shadow, line = e.look.contour(c, e.scene.night)
  return { light: shade(c, 0.055), base: c, half: mix(c, s, 0.3), dark: mix(c, s, 0.66), deep: mix(s, line, 0.45), line }
}

/* ------------------------------------------------------------------ reading a head */

/** An eye as it was drawn. w, h: half its size, 0 for a dot. gx, gy: where it looks, -1..1. shut: 1 smiling shut, -1 asleep. */
export interface Sight { x: number; y: number; w: number; h: number; gx: number; gy: number; shut: number; drawn: boolean }
/** A mouth as it was drawn, in its own frame: unit = half its width; mid and gap at nine places from corner to corner. */
export interface Lips { f: Frame; mid: number[]; gap: number[]; smile: number; open: number; drawn: boolean; /** 1: a warm smile with one quiet band of teeth, 0: open as drawn */ calm?: number }
export interface Head { f: Frame; r: Float32Array; shake: Float32Array; eyes: Sight[]; lips: Lips; nose: number[] | null; by: Map<string, CleanStroke[]>; drawn: boolean; /** ears drawn as bumps on the outline: side, height, half their size */ lugs: { s: number; v: number; h: number }[]; /** the outline as it was drawn, when the painting moved away from it */ was?: { f: Frame; r: Float32Array } }

export const area = (p: ArrayLike<number>) => { let a = 0; const n = p.length; for (let i = 0; i < n; i += 2) { const j = (i + 2) % n; a += p[i]! * p[j + 1]! - p[j]! * p[i + 1]! } return Math.abs(a) / 2 }
export const roomy = (p: ArrayLike<number>) => { const b = box(p); return area(p) > b.w * b.h * 0.5 }
const loops = new WeakMap<Path, Path | null>()
/** The largest loop inside a stroke that runs on after closing, as when head and hair are drawn in one go. */
export function loopIn(p: Path): Path | null {
  const known = loops.get(p), n = p.length / 2, step = Math.max(1, Math.floor(n / 64))
  if (known !== undefined) return known
  let best = 0, out: Path | null = null
  for (let i = 0; i < n * 0.6; i += step) {
    let L = 0
    for (let j = i + step; j < n; j += step) {
      L += Math.hypot(p[j * 2]! - p[(j - step) * 2]!, p[j * 2 + 1]! - p[(j - step) * 2 + 1]!)
      if (L < 60 || Math.hypot(p[j * 2]! - p[i * 2]!, p[j * 2 + 1]! - p[i * 2 + 1]!) > L * 0.14) continue
      if (L > best) { best = L; out = p.slice(i * 2, j * 2 + 2) }
    }
  }
  loops.set(p, out)
  return out
}
export const mid = (s: CleanStroke) => [s.box.x + s.box.w / 2, s.box.y + s.box.h / 2] as const
/** The n longest strokes, still in the order they were drawn. */
export const longest = (list: CleanStroke[], n: number): CleanStroke[] => { if (list.length <= n) return list; const keep = new Set([...list].sort((p, q) => q.pts.length - p.pts.length).slice(0, n)); return list.filter((s) => keep.has(s)) }
/** What a being is read from. Of a very crowded one only the longest strokes, for they are all held against each other; the others stay as they were drawn. */
export const strokesOf = (e: Easel, o: SceneObject): CleanStroke[] => longest(o.strokes.map((k) => e.scene.strokes[k]!), 240)

/** A head left open, at the crown or under the chin: the missing part is a bow from end to end. */
function vaulted(p: Path): Path {
  const n = p.length, x0 = p[n - 2]!, y0 = p[n - 1]!, x1 = p[0]!, y1 = p[1]!, W = Math.hypot(x1 - x0, y1 - y0), mx = (x0 + x1) / 2, my = (y0 + y1) / 2, b = box(p), out = Array.from(p)
  if (W < Math.max(b.w, b.h) * 0.16) return p
  let nx = -(y1 - y0) / W, ny = (x1 - x0) / W; if ((mx - b.x - b.w / 2) * nx + (my - b.y - b.h / 2) * ny < 0) { nx = -nx; ny = -ny }
  for (let k = 1; k < 14; k++) { const a = (Math.PI * k) / 14, h = Math.sin(a) * W * 0.42; out.push(mx + (x0 - mx) * Math.cos(a) + nx * h, my + (y0 - my) * Math.cos(a) + ny * h) }
  return path(out)
}
/** The head a stroke could be the outline of. */
const hood = (s: CleanStroke): Path | null => { if (!s.thin) return null; const p = s.closed ? s.pts : loopIn(s.pts); return p && roomy(p) ? p : !s.closed && roomy(s.pts) ? vaulted(s.pts) : null }
/**
 * Does the name a stroke came with fit where it sits? A tuft of hair is easily taken for a hat, a wide smile for a nose,
 * an eye for a lock. What does not fit is guessed again from its place.
 */
function doubtful(s: CleanStroke, f: Frame): boolean {
  const [u, v] = into(f, ...mid(s)), a = s.box.w / 2 / f.ax, b = s.box.h / 2 / f.ay
  if (s.role === 'nose') return !s.closed && ((a > 0.34 && s.box.w > s.box.h * 1.3) || b > 0.5)
  if (s.role === 'hair') return (Math.hypot(u, v) < 0.62 && a < 0.32 && b < 0.34 && v > -0.58) || (s.closed && Math.hypot(u, v) < 0.8 && a < 0.22 && b < 0.26)
  if (s.role === 'hat') return !s.closed && (a < 0.85 || length(s.pts) > (s.box.w + s.box.h) * 2.2)
  if (s.role === 'glasses') return Math.hypot(u, v) > 0.7
  return false
}
/** What a stroke of a head is, guessed from where it sits. Used only when the recogniser did not say. */
function guess(s: CleanStroke, f: Frame): string {
  const [cx, cy] = mid(s), [u, v] = into(f, cx, cy), a = s.box.w / 2 / f.ax, b = s.box.h / 2 / f.ay, far = Math.hypot(u, v)
  const top = v - b, inside = far < 0.86 && a < 0.8, side = Math.abs(u)
  // a loop at the side is an ear, however large
  if (side > 0.82 && Math.abs(v) < 0.45 && a > 0.06 && a < 0.6 && b > a * 0.5 && b < a * 2.8 && b < 0.62 && side - a < 1.12 && (s.closed || roomy(s.pts))) return 'ear'
  if (!inside) {
    if (top < -0.72 && (b > 0.5 || !s.closed || v > -0.9 || a < 0.3)) return s.closed && a > 0.5 && b < 0.45 ? 'hat' : 'hair'
    // a flat dash out there is one more hair
    if (side > 0.7 && Math.abs(v) < 0.6 && a < 0.45) return side > 1 && b < a * 0.5 && v < 0 ? 'hair' : 'ear'
    if (v > 0.55 && v < 1.15 && a > 0.25 && !s.closed) return 'beard'
    return ''
  }
  // strands that fall from the crown, or down beside the face
  if (!s.closed && b > a * 1.6 && ((top < -0.8 && b > 0.12) || b > 0.45 || (b > 0.3 && side > 0.55))) return 'hair'
  if (v < -0.6 && a > 0.3) return 'hair'
  if ((v > 0.2 && (a > 0.13 || v > 0.42)) || (v > 0.03 && a > 0.2 && !s.closed && s.box.w > s.box.h * 1.5) || (v > -0.02 && a > 0.26 && s.box.w > s.box.h * 1.5)) return 'mouth'
  if (a > 0.5 && v < 0.15) return b > 0.1 ? 'glasses' : 'brow'
  if (Math.abs(u) < 0.17 && v > -0.12) return 'nose'
  return v < 0.3 ? 'eye' : ''
}

/** Ears drawn in one line with the head: the outline jumps out for a moment at eye height and jumps back. base: how far out the cheek is without them. */
function lugs(r: Float32Array): { s: number; v: number; h: number; base: number }[] {
  const out: { s: number; v: number; h: number; base: number }[] = [], step = 360 / RAYS
  for (const s of [-1, 1]) {
    const ray = (a: number) => r[(((Math.round((s * a) / step) % RAYS) + RAYS) % RAYS)]!
    let best = 0, from = 0, to = 0
    for (let a = 54; a <= 96; a += step) for (let b = a + 18; b <= Math.min(132, a + 54); b += step) {
      const over = (c: number) => ray(c) - lerp(ray(a), ray(b), (c - a) / (b - a)); let peak = 0, least = 1
      for (let c = a + step; c < b; c += step) { peak = Math.max(peak, over(c)); least = Math.min(least, over(c)) }
      // steep on both flanks, or it is only a round cheek
      if (peak > 0.085 && least > 0 && Math.min(over(a + step * 2), over(b - step * 2)) > peak * 0.55 && peak - (b - a) * 0.0008 > best) { best = peak; from = a; to = b }
    }
    if (best) out.push({ s, v: -Math.cos(((from + to) / 2) * TURN), h: (Math.cos(from * TURN) - Math.cos(to * TURN)) / 2, base: (ray(from) + ray(to)) / 2 })
  }
  return out
}

/** Everything known about a head: its outline made sound, and its features where the visitor put them. */
export function readHead(e: Easel, strokes: CleanStroke[], parts: Record<string, number[]>, outline: Path | null, imagination: number): Head {
  const by = new Map<string, CleanStroke[]>(), add = (k: string, s: CleanStroke) => { const l = by.get(k); if (l) l.push(s); else by.set(k, [s]) }
  // a head encloses some room: a scribble of hair does not, and a loop with a long tail is trimmed to its loop
  let shell = outline && roomy(outline) ? outline : null, whose: CleanStroke | null = null, fooled = false
  const flesh = strokes.filter((s) => !['body', 'arm', 'hand', 'shoulder', 'neck', 'frame'].includes(s.role))
  // only the largest few can be the head
  const large = [...flesh].sort((p, q) => q.box.w * q.box.h - p.box.w * p.box.h).slice(0, 12)
  const held = (p: Path, own: CleanStroke | null) => flesh.filter((s) => s !== own && s.pts !== p && holds(p, ...mid(s)))
  // a mouth, and something above it
  const isFace = (p: Path, own: CleanStroke | null) => { const z = box(p), l = held(p, own); return l.some((m) => m.box.w > z.w * 0.2 && m.box.w < z.w * 0.95 && l.some((q) => q !== m && q.box.w < z.w * 0.5 && mid(m)[1] - mid(q)[1] > z.h * 0.12)) }
  /** nothing in it but perhaps a pupil, while other features stand beside and below it: an eye that was drawn without a head */
  const isEye = (p: Path, own: CleanStroke | null) => {
    if (held(p, own).length > 1) return false
    const z = box(p), S = Math.max(z.w, z.h), apart = flesh.filter((s) => s !== own && s.pts !== p && Math.max(s.box.x - z.x - z.w, z.x - s.box.x - s.box.w, s.box.y - z.y - z.h, z.y - s.box.y - s.box.h) > S * 0.06)
    return apart.some((s) => Math.abs(mid(s)[1] - z.y - z.h / 2) < z.h * 0.7 && Math.abs(mid(s)[0] - z.x - z.w / 2) > z.w * 0.6 && Math.max(s.box.w, s.box.h) > S * 0.12 && Math.max(s.box.w, s.box.h) < S * 2.5) && apart.some((s) => mid(s)[1] > z.y + z.h && s.box.w > S * 0.3)
  }
  /** The head a stroke could be the outline of; an open bow with two marks over it is a smile. */
  const cap = (s: CleanStroke) => (['mouth', 'eye', 'nose'].includes(s.role) || (!s.closed && flesh.filter((q) => q !== s && q.box.y + q.box.h < s.box.y + s.box.h * 0.1 && mid(q)[0] > s.box.x && mid(q)[0] < s.box.x + s.box.w && Math.max(q.box.w, q.box.h) < s.box.w * 0.5).length > 1) ? null : hood(s))
  // an outline that runs on after closing is trimmed to its loop
  if (shell) {
    const s0 = shell, z = box(s0), s = strokes.find((q) => q.pts === s0) ?? strokes.find((q) => { const o = !q.closed && ['', 'outline', 'head', 'hair'].includes(q.role) ? loopIn(q.pts) : null, w = o && box(o); return !!w && Math.abs(area(o!) / area(s0) - 1) < 0.35 && holds(s0, w.x + w.w / 2, w.y + w.h / 2) }), p = s && !s.closed ? loopIn(s.pts) : null
    if (p && roomy(p) && p.length < s!.pts.length * 0.85 && area(p) > area(s0) * 0.4 && box(p).w < z.w * 1.3 && box(p).h < z.h * 1.3) { shell = p; whose = s! }
  }
  if (shell && flesh.length > 2 && held(shell, whose).length < 2) {
    // what holds the whole face is the head, and this was only a part of it
    const p0 = shell, a0 = area(shell), z = box(shell), wider = large.map((s) => ({ s, p: s.pts === p0 ? null : cap(s) })).filter((q): q is { s: CleanStroke; p: Path } => !!q.p && area(q.p) > a0 * 1.6 && holds(q.p, z.x + z.w / 2, z.y + z.h / 2) && isFace(q.p, q.s)).sort((p, q) => area(p.p) - area(q.p))[0]
    if (wider) { shell = wider.p; whose = wider.s; fooled = true } else if (isEye(shell, null)) { shell = null; fooled = true }
  }
  if (!shell) {
    let best = 0
    for (const s of large) if (s.thin && s.box.w > 24 && s.box.h > 24) {
      const p0 = roomy(s.pts) && s.closed ? s.pts : loopIn(s.pts), p = p0 && roomy(p0) ? p0 : ((h) => (h && isFace(h, s) ? h : null))(cap(s)), k = p ? area(p) : 0
      if (p && k > best && roomy(p) && !isEye(p, s)) { best = k; shell = p; whose = s }
    }
    // too small to be the head, unless what is larger goes round it, as hair does
    const z = shell && box(shell), rest = z ? flesh.filter((s) => s === whose || s.box.x > z.x - 2 || s.box.y > z.y - 2 || s.box.x + s.box.w < z.x + z.w + 2) : [], all = rest.length ? box(rest.flatMap((s) => [s.box.x, s.box.y, s.box.x + s.box.w, s.box.y + s.box.h])) : null
    if (z && all && z.w * z.h < all.w * all.h * 0.16) shell = whose = null
    // a ring with two small marks floating above it is a mouth
    if (shell) { const z = box(shell); if (strokes.filter((s) => s !== whose && s.box.y + s.box.h < z.y - z.h * 0.1 && Math.max(s.box.w, s.box.h) < z.w * 0.6).length > 1 && !strokes.some((s) => s !== whose && holds(shell!, ...mid(s)))) shell = whose = null }
  }
  if (shell) {
    // a face within the outline makes the outline hair, or a hood
    const p0 = shell, w0 = whose, z = box(shell), rest = held(shell, whose).filter((s) => s.box.x > z.x + 3 || s.box.y > z.y + 3 || s.box.x + s.box.w < z.x + z.w - 3), top = (s: CleanStroke) => s.closed || (s.pts[1]! + s.pts[s.pts.length - 1]!) / 2 < s.box.y + s.box.h * 0.4
    const inner = rest.filter((s) => large.includes(s)).map((s) => ({ s, p: s.role !== 'hat' && s.role !== 'hair' && s.role !== 'beard' && top(s) ? cap(s) : null })).find((q) => q.p && area(q.p) > area(p0) * 0.14 && rest.filter((s) => s !== q.s && !holds(q.p!, ...mid(s))).length < 2 && held(q.p, q.s).length > 2 && isFace(q.p, q.s))
      // or little else than one tall ring
      ?? (rest.length < 3 ? rest.filter((s) => s.closed && roomy(s.pts) && s.box.h > box(p0).h * 0.6 && s.box.h > s.box.w).map((s) => ({ s, p: s.pts }))[0] : undefined)
    if (inner) { for (const s of strokes) if (s.pts === p0 || s === w0) add('hair', s); shell = inner.p!; whose = inner.s; fooled = true }
  }
  let given = parts.eyeL && parts.eyeR ? [parts.eyeL, parts.eyeR] : null
  const all = strokes.length ? box((flesh.length ? flesh : strokes).flatMap((s) => [s.box.x, s.box.y, s.box.x + s.box.w, s.box.y + s.box.h])) : box(shell ?? [0, 0, 100, 100])
  let b = shell ? box(shell) : all
  if (!shell) {
    // eyes and a mouth on bare paper: the head that belongs round them
    b = { x: all.x + all.w / 2 - Math.max(all.w * 0.78, all.h * 0.8), y: all.y - all.h * 0.75, w: 0, h: all.h * 2.05 }
    b.w = (all.x + all.w / 2 - b.x) * 2
  }
  let f = frame(b.x + b.w / 2, b.y + b.h / 2, Math.max(4, b.w / 2), Math.max(4, b.h / 2))
  const own = new Set<CleanStroke>(), said = new Set<string>(['', 'outline', ...(fooled ? ['head'] : [])])
  for (const s of strokes) {
    if (by.get('hair')?.includes(s)) continue
    if (s.pts === shell || s === whose || (!fooled && (s.role === 'outline' || s.role === 'head') && (!shell || roomy(s.pts)))) { add('outline', s); continue }
    const sure = !said.has(s.role) && !(shell && doubtful(s, f)); if (!sure) own.add(s)
    add(sure ? s.role : guess(s, f), s)
  }
  sorted(by, own, f)
  // two rings and the short bar between them are a pair of spectacles, whoever looks through them
  const rings = (by.get('eye') ?? []).filter((s) => s.closed && s.box.w > f.ax * 0.3).sort((p, q) => p.box.x - q.box.x)
  if (!by.has('glasses') && rings.length === 2) {
    const [a, c] = rings as [CleanStroke, CleanStroke], x0 = a.box.x + a.box.w, x1 = c.box.x, y0 = Math.max(a.box.y, c.box.y), y1 = Math.min(a.box.y + a.box.h, c.box.y + c.box.h)
    const bar = strokes.find((s) => s !== a && s !== c && !s.closed && s.box.w > s.box.h * 1.5 && Math.abs(s.box.x - x0) < a.box.w * 0.35 && Math.abs(s.box.x + s.box.w - x1) < c.box.w * 0.35 && mid(s)[1] > y0 && mid(s)[1] < y1)
    if (bar) {
      const set = [a, c, bar]
      for (const [k, list] of [...by]) { const rest = list.filter((s) => !set.includes(s)); if (rest.length) by.set(k, rest); else by.delete(k) }
      by.set('glasses', set); given = [[...mid(a)], [...mid(c)]]
    }
  }
  // a place that was measured on a stroke we have come to read as something else is worth nothing
  for (const k of ['nose', 'mouth']) if (parts[k] && !by.has(k) && strokes.some((s) => s.role === k)) { parts = { ...parts }; delete parts[k] }
  // head and hair in one go: what the line goes on to draw outside the head is a lock
  if (whose && shell && shell.length < whose.pts.length * 0.85) {
    const p = whose.pts, i = indexNear(p, shell[0]!, shell[1]!) * 2, j = Math.min(p.length, i + shell.length)
    for (const [x, y] of [[0, i], [j, p.length]] as const) {
      const q = p.slice(x, y), far = Math.max(0, ...Array.from({ length: q.length >> 1 }, (_, k) => Math.hypot(...into(f, q[k * 2]!, q[k * 2 + 1]!))))
      if (q.length > 12 && length(q) > f.ay * 0.6 && far > 1.3) { const s: CleanStroke = { ...whose, pts: q, raw: whose.raw.slice(x, y), press: whose.press.slice(x >> 1, y >> 1), closed: false, role: '', box: box(q) }; if (guess(s, f) === 'hair' || Math.abs(into(f, ...mid(s))[0]) > 0.7) add('hair', s) }
    }
  }
  // what was taken for a nose may be a small open mouth, or a third eye
  if (by.has('nose')) {
    const eyeAt = (by.get('eye') ?? []).filter((q) => q.role), top = eyeAt.reduce((t, q) => t + into(f, ...mid(q))[1], 0) / Math.max(1, eyeAt.length), size = (q: CleanStroke) => Math.max(q.box.w, q.box.h, 4), wide = Math.max(0, ...eyeAt.map(size)), keep: CleanStroke[] = []
    for (const s of by.get('nose')!) {
      const v = into(f, ...mid(s))[1]
      if (!by.has('mouth') && !parts.mouth && v > top + 0.34 && v > 0.22 && (s.closed || s.box.w > s.box.h)) add('mouth', s)
      else if (eyeAt.length > 1 && v < top + 0.13 && size(s) > wide * 0.5 && size(s) < wide * 2 && (s.closed || wide < 14)) add('eye', s)
      else keep.push(s)
    }
    if (keep.length) by.set('nose', keep); else { by.delete('nose'); parts = { ...parts }; delete parts.nose }
  }
  // of three guessed eyes, a low one in the middle is the nose
  const seen = by.get('eye') ?? []
  if (!by.has('nose') && seen.length > 2) {
    const sets = ticks(seen.map((s) => [s]), f).sort((p, q) => amid(q)[1] - amid(p)[1]), low = sets[0]!, [x, y] = amid(low), rest = sets.slice(1).map(amid)
    if (low.every((s) => !s.role) && rest.some((q) => q[0] < x) && rest.some((q) => q[0] > x) && rest.every((q) => y - q[1] > f.ay * 0.1)) { by.set('nose', low); by.set('eye', sets.slice(1).flat()) }
  }
  // a wide flat stroke just above an eye is its brow
  if (!by.has('brow')) {
    const list = by.get('eye') ?? [], brows = list.filter((s) => !s.closed && s.box.w > s.box.h * 1.7 && list.some((q) => q !== s && Math.abs(mid(q)[0] - mid(s)[0]) < f.ax * 0.22 && mid(q)[1] - mid(s)[1] > f.ay * 0.06))
    if (brows.length) { by.set('brow', brows); by.set('eye', list.filter((s) => !brows.includes(s))) }
  }
  let eyes = readEyes(by, f, parts, given)
  // upright strokes within a mouth are teeth
  const lipped = by.get('mouth') ?? []
  if (lipped.length > 1 && !by.has('teeth')) {
    const m = lipped.reduce((a, b) => (b.box.w > a.box.w ? b : a)).box, ivory = lipped.filter((s) => { const [x, y] = mid(s); return s.box.h > s.box.w * 2 && s.box.w < m.w * 0.2 && x > m.x + m.w * 0.05 && x < m.x + m.w * 0.95 && y > m.y - m.h * 0.2 && y < m.y + m.h * 1.2 })
    if (ivory.length && ivory.length < lipped.length) { by.set('teeth', ivory); by.set('mouth', lipped.filter((s) => !ivory.includes(s))) }
  }
  const lipsAt = readLips(by.get('mouth'), parts.mouth, f)
  // the tilt of the head: the line of the eyes and the way down to the mouth, agreed between them
  const two = eyes.length > 1 ? [eyes[0]!, eyes[eyes.length - 1]!] : null
  let rot = 0
  if (two) {
    const a = Math.atan2(two[1]!.y - two[0]!.y, two[1]!.x - two[0]!.x)
    const ex = (two[0]!.x + two[1]!.x) / 2, ey = (two[0]!.y + two[1]!.y) / 2
    const c = lipsAt ? Math.atan2(ex - lipsAt.f.x, lipsAt.f.y - ey) : a
    rot = Math.abs(c) < 0.8 ? a * 0.5 + c * 0.5 : a
    rot = clamp(Math.sign(rot) * Math.max(0, Math.abs(rot) - 0.025), -0.6, 0.6)
  }
  if (shell && rot) {
    let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9
    const g = frame(f.x, f.y, 1, 1, rot)
    for (let i = 0; i < shell.length; i += 2) { const [u, v] = into(g, shell[i]!, shell[i + 1]!); u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v) }
    const [x, y] = at(g, (u0 + u1) / 2, (v0 + v1) / 2)
    f = frame(x, y, Math.max(4, (u1 - u0) / 2), Math.max(4, (v1 - v0) / 2), rot)
  } else f = frame(f.x, f.y, f.ax, f.ay, rot)
  // one ear may be a loop of its own and the other a bump of the outline
  const edge = by.get('outline')?.[0], loose = by.get('ear') ?? [], bumps = shell && edge && loose.length < 2 && roomy(edge.raw) ? lugs(radii(edge.raw, f)).filter((b) => loose.every((s) => into(f, ...mid(s))[0] * b.s < 0)) : []
  if (shell && bumps.length) {
    // the head without its ears is a little narrower than what was drawn
    const g = f, w = clamp(bumps.reduce((m, q) => m + q.base, 0) / bumps.length, 0.75, 1)
    f = frame(...at(g, bumps.length > 1 ? 0 : (-bumps[0]!.s * (1 - w)) / 2, 0), g.ax * (bumps.length > 1 ? w : (1 + w) / 2), g.ay, g.rot)
    shell = path(Array.from({ length: shell.length / 2 }, (_, k) => at(f, ...into(g, shell![k * 2]!, shell![k * 2 + 1]!))).flat())
  }
  const { r, shake } = soundHead(shell, f, imagination)
  if (!eyes.length) eyes = [-1, 1].map((s) => { const [x, y] = at(f, s * 0.35, -0.12); return { x, y, w: 0, h: 0, gx: 0, gy: 0, shut: 0, drawn: false } })
  else if (eyes.length === 1 && Math.abs(into(f, eyes[0]!.x, eyes[0]!.y)[0]) > 0.2 && imagination > 0.3) {
    // the second eye is still to come: keep its place
    const [u, v] = into(f, eyes[0]!.x, eyes[0]!.y), [x, y] = at(f, -u, v), twin = { ...eyes[0]!, x, y, drawn: false }
    eyes = u < 0 ? [eyes[0]!, twin] : [twin, eyes[0]!]
  }
  const ve = eyes.reduce((s, q) => s + into(f, q.x, q.y)[1], 0) / eyes.length
  let lips = lipsAt
  if (!lips) { const [x, y] = at(f, 0, Math.min(Math.max(ve + 0.5, 0.5), r[RAYS / 2]! * 0.72)); lips = { f: frame(x, y, f.ax * 0.27, f.ax * 0.27, rot), mid: [0, 0.035, 0.065, 0.085, 0.09, 0.085, 0.065, 0.035, 0], gap: Array(9).fill(0), smile: 0.09, open: 0, drawn: false } }
  // however wide the smile, its corners stay on the face
  if (lips.drawn) {
    let keep = 1
    for (const s of [-1, 1]) { const [u, v] = into(f, ...at(lips.f, s, lips.mid[s < 0 ? 0 : 8]!)), j = Math.round(((Math.atan2(u, -v) / (Math.PI * 2)) * RAYS + RAYS)) % RAYS; keep = Math.min(keep, (r[j]! * 0.8) / Math.max(0.01, Math.hypot(u, v))) }
    if (keep < 1) lips.f = frame(lips.f.x, lips.f.y, lips.f.ax * Math.max(0.6, keep), lips.f.ay * Math.max(0.6, keep), lips.f.rot)
  }
  const n = by.get('nose')
  let nose = parts.nose && parts.nose.length > 1 ? parts.nose : null
  if (n?.length) { const q = box(n.flatMap((s) => [s.box.x, s.box.y, s.box.x + s.box.w, s.box.y + s.box.h])); nose = [q.x + q.w / 2, q.y + q.h / 2, q.w, q.h] }
  return { f, r, shake, eyes, lips, nose, by, drawn: !!shell, lugs: bumps }
}

/** What a head is when nobody drew a ball: wide above the temples, cheekbones, a jaw narrower than the skull, a chin. */
const EGG = [0, -1, 0.36, -0.955, 0.63, -0.84, 0.82, -0.66, 0.94, -0.44, 0.985, -0.2, 0.965, 0.02, 0.92, 0.2, 0.845, 0.38, 0.74, 0.55, 0.605, 0.71, 0.44, 0.86, 0.285, 0.955, 0.145, 0.995, 0, 1]
/** The same with a squarer jaw and a broader chin. */
const JAW = [0, -1, 0.37, -0.955, 0.64, -0.84, 0.825, -0.66, 0.935, -0.44, 0.97, -0.2, 0.955, 0.02, 0.93, 0.2, 0.89, 0.38, 0.825, 0.55, 0.72, 0.71, 0.55, 0.86, 0.38, 0.955, 0.19, 0.997, 0, 1]
/** A child: a high round forehead, full cheeks low down, hardly any chin. */
const CHILD = [0, -1, 0.38, -0.965, 0.67, -0.84, 0.87, -0.63, 0.97, -0.36, 1, -0.08, 0.99, 0.16, 0.955, 0.38, 0.87, 0.58, 0.725, 0.75, 0.52, 0.885, 0.31, 0.962, 0.145, 0.992, 0, 1]
const boneOf = (half: number[]) => { let s = bones.get(half); if (!s) { const p = [...half]; for (let i = half.length - 4; i > 0; i -= 2) p.push(-half[i]!, half[i + 1]!); bones.set(half, (s = radii(p, frame(0, 0, 1, 1)))) } return s }

/**
 * From what was drawn to who was meant. People draw a ball, two dots near the top of it and a smile from ear to ear.
 * The more we may invent, the closer this comes to somebody one could meet: an egg with a chin, the eyes at half its
 * height, a mouth of human width. How far depends on the drawing as well: a square, a long or a lopsided head stays what
 * it is, every mark keeps its place among the others, and hair, hat and glasses come along.
 * hold: the head sits on a body that was measured already, so it keeps its place and size. him: a squarer jaw. kid: a child's round head, the eyes below its middle.
 */
export function lifelike(h: Head, im: number, hold = false, him = false, kid = false): Head {
  const k = ramp(im, 0.3, 1), kind = ramp(im, 0, 0.4); if (kind < 0.01) return h
  const { f, r, eyes, lips: m } = h, A = f.ax / f.ay, squeeze = hold ? 1 : clamp((0.76 / A) ** (h.drawn ? 0.6 : 0.9), 0.8, 1) ** k, g = frame(f.x, f.y, f.ax * squeeze ** 0.55, f.ay * squeeze ** -0.45, f.rot), egg = boneOf(kid ? CHILD : him ? JAW : EGG), near0 = kid ? 0.43 : 0.39
  // where the drawn head is no ball at all, it keeps more of itself: a square one gets a square jaw, a heart its point
  const bone = r.map((v, i) => lerp(v, egg[i]! * (1 + 0.45 * (v - 1)), k * (0.7 - 0.2 * Math.cos((i / RAYS) * Math.PI * 2)) * (1 - 0.5 * ramp(Math.abs(v - 1), 0.06, 0.26))))
  // where the features go: a few fixed heights, everything between them moves in proportion, and nothing at the rim moves at all
  const eu = eyes.map((z) => into(f, z.x, z.y)), v0 = Math.min(...eu.map((p) => p[1]!)), v1 = Math.max(...eu.map((p) => p[1]!)), ve = eu.reduce((s, p) => s + p[1]!, 0) / eu.length, vm = into(f, ...at(m.f, 0, clamp(m.mid[4]!, -0.6, 0.6) * 0.75))[1], odd = vm - v1 < 0.12 || v0 < -0.95 || vm > 0.95
  const de = odd ? 0 : ((kid ? 0.08 : -0.05) - ve) * 0.75 * k, dm = odd ? 0 : Math.max((0.55 - vm) * 0.7 * k, v1 + de + 0.3 - vm), knots = [[-1, 0], [v0, de], [v1, de], [vm, dm], [1, 0]] as const
  const fall = (v: number) => { for (let i = 1; i < 5; i++) if (v <= knots[i]![0]) { const [a, da] = knots[i - 1]!, [b, db] = knots[i]!; return b - a < 1e-4 ? db : lerp(da, db, clamp((v - a) / (b - a), 0, 1)) } return 0 }
  const left = eu[0]![0]!, right = eu[eu.length - 1]![0]!, half = (right - left) / 2, apart = eyes.length !== 2 || odd ? 0 : half < near0 ? (near0 - half) * 0.95 * k : half > 0.52 ? (0.5 - half) * 0.4 * k : 0
  // eyes drawn at two heights come nearer to one line
  const slope = eyes.length === 2 && !odd && right - left > 0.2 ? clamp(((eu[1]![1]! - eu[0]![1]!) / (right - left)) * 0.6 * k, -0.25, 0.25) : 0, middle = (left + right) / 2
  const spread = (u: number) => (u <= left ? -apart * clamp((u + 1.1) / (left + 1.1), 0, 1) : u >= right ? apart * clamp((1.1 - u) / (1.1 - right), 0, 1) : lerp(-apart, apart, (u - left) / (right - left || 1)))
  const go = (x: number, y: number): [number, number] => {
    const [u, v] = into(f, x, y), near = 1 - ramp(Math.hypot(u, v) / (r[(Math.round((Math.atan2(u, -v) / (Math.PI * 2)) * RAYS) + RAYS) % RAYS] || 1), 0.84, 1.02)
    const eyeZone = near * (1 - ramp(Math.abs(v - ve), 0.3, 0.7))
    return near ? at(g, u + spread(u) * eyeZone, v + fall(v) * near - slope * (u - middle) * eyeZone) : at(g, u, v)
  }
  const carry = (s: CleanStroke): CleanStroke => { const pts = new Float32Array(s.pts.length); for (let i = 0; i < pts.length; i += 2) { const [x, y] = go(s.pts[i]!, s.pts[i + 1]!); pts[i] = x; pts[i + 1] = y } return { ...s, pts, box: box(pts) } }
  // a smile is as broad as half a face at most, and opens a tenth of its height; astonishment may open wider
  const wide = m.f.ax / g.ax, W = lerp(m.f.ax, g.ax * (wide > 0.34 ? 0.34 + 0.16 * Math.tanh((wide - 0.34) / 0.22) : wide), kind), glad = m.smile > 0.12, laugh = glad && m.open > m.smile * 1.5
  const shut = m.open ? lerp(1, Math.min(1, ((laugh ? 0.24 : glad || wide > 0.4 ? 0.145 : 0.36) * g.ay) / (W * m.open)), kind) : 1
  const [mu, mv] = into(f, m.f.x, m.f.y), [mx, my] = at(g, mu, mv + dm + (vm - mv) * (1 - W / m.f.ax)), mf = frame(mx, my, W, W, lerp(m.f.rot, f.rot, 0.65 * k)), sag = (x: number) => { const p = clamp((x + 0.95) / 1.9, 0, 1) * 8, j = Math.min(7, Math.floor(p)); return lerp(m.mid[j]!, m.mid[j + 1]!, p - j) }
  // a dash right under the eyes, or on the lip, still means a nose of ordinary length
  let nose = h.nose
  if (nose) { const p = into(g, ...go(nose[0]!, nose[1]!)), low = ve + de, t = (p[1]! - low) / (vm + dm - low || 1); if (!odd) p[1] = p[1]! + (clamp(t, 0.5, 0.76) - t) * (vm + dm - low) * 0.7 * k; nose = [...at(g, p[0]!, p[1]!), ...nose.slice(2)] }
  const lips: Lips = { ...m, f: mf, gap: m.gap.map((v) => v * shut), open: m.open * shut, calm: glad ? kind : 0 }
  const by = new Map([...h.by].map(([name, list]) => [name, ['hair', 'hat', 'ear', 'brow', 'glasses', 'beard', ''].includes(name) ? list.map(carry) : name === 'teeth' ? list.map((s) => { const pts = new Float32Array(s.pts.length); for (let i = 0; i < pts.length; i += 2) { const [x, y] = into(m.f, s.pts[i]!, s.pts[i + 1]!), c = sag(x), q = at(mf, x, c + (y - c) * shut); pts[i] = q[0]; pts[i + 1] = q[1] } return { ...s, pts, box: box(pts) } }) : list]))
  return { ...h, f: g, r: bone, eyes: eyes.map((z) => { const [x, y] = go(z.x, z.y); return { ...z, x, y } }), lips, nose, by, was: h.was ?? { f, r } }
}

/** Half the width of each eye. Dots and tiny rings are given eyes a fifth of a head wide, an eye apart; what was drawn larger stays as large. */
export function breadths({ f, r, eyes }: Head, im: number): number[] {
  const R = Math.min(f.ax, f.ay), n = eyes.length, a = eyes[0]!, b = eyes[n - 1]!, span = n > 1 ? Math.hypot(b.x - a.x, b.y - a.y) / (n - 1) : R * 0.72, give = ramp(im, 0, 0.5), size = clamp(span * 0.285, R * lerp(0.14, 0.18, give), R * 0.23)
  return eyes.map((z) => {
    let near = Infinity; for (const q of eyes) if (q !== z) near = Math.min(near, Math.hypot(q.x - z.x, q.y - z.y))
    const drawn = z.w ? clamp(Math.max(z.w, z.shut ? 0 : z.h * 0.8), size * lerp(0.5, 0.74, give), R * 0.42) : Math.min(size, Math.max(near / 4, R * 0.12)), [u, v] = into(f, z.x, z.y), t = Math.atan2(u < 0 ? -0.95 : 0.95, -v), edge = Math.abs(Math.sin(t)) * r[(Math.round((t / (Math.PI * 2)) * RAYS) + RAYS) % RAYS]!
    return Math.max(drawn, Math.min(lerp(drawn, size * 1.05, give), near / 4, (edge - Math.abs(u)) * f.ax * 0.72))
  })
}

/**
 * For painters who go over a head once more: parts.skull says where it came to stand, which for a stick man is not where it was drawn.
 * [x, y, half width, half height, left eye x,y, right eye x,y, mouth: left corner x,y, middle x,y, right corner x,y]
 */
function tell(o: SceneObject, { f, eyes, lips: m }: Head) {
  const a = eyes[0]!, b = eyes[eyes.length - 1]!
  o.parts.skull = [f.x, f.y, f.ax, f.ay, a.x, a.y, b.x, b.y, ...at(m.f, -1, m.mid[0]!), ...at(m.f, 0, m.mid[4]!), ...at(m.f, 1, m.mid[8]!)]
}

/** Strokes that belong together make one eye: a ring and its pupil, a lid and its lashes. */
/** Guesses that only make sense, or stop making sense, in company. */
function sorted(by: Map<string, CleanStroke[]>, own: Set<CleanStroke>, f: Frame) {
  const get = (k: string) => by.get(k) ?? [], move = (s: CleanStroke, from: string, to: string) => { const l = get(from).filter((q) => q !== s); if (l.length) by.set(from, l); else by.delete(from); by.set(to, [...get(to), s]) }, uv = (s: CleanStroke) => into(f, ...mid(s)), big = (s: CleanStroke) => Math.max(s.box.w, s.box.h)
  // two strokes side by side where the nose should be, and no eyes anywhere: these are the eyes
  const pair = get('nose'); if (!by.has('eye') && pair.length === 2 && pair.every((s) => own.has(s)) && Math.abs(uv(pair[0]!)[1] - uv(pair[1]!)[1]) < 0.2 && Math.abs(uv(pair[0]!)[0] - uv(pair[1]!)[0]) > 0.06) for (const s of pair) move(s, 'nose', 'eye')
  // a flat mark with a second mark right under it: a brow, and the eye below
  const small = [...get('eye'), ...get('nose'), ...get('hair')]
  for (const s of get('eye')) if (!s.closed && s.box.w > s.box.h * 2.2) {
    const [u, v] = uv(s), q = small.find((t) => { const [x, y] = uv(t); return t !== s && Math.abs(x - u) < 0.2 && y - v > 0.06 && y - v < 0.42 && y < 0.15 && t.box.w / 2 / f.ax < 0.25 && t.box.h / 2 / f.ay < 0.25 })
    if (q) { move(s, 'eye', 'brow'); for (const k of ['nose', 'hair']) if (get(k).includes(q)) move(q, k, 'eye') }
  }
  // both eyes are known: an open mark below them that came without a name is the nose
  const known = get('eye').filter((s) => !own.has(s)), low = known.length > 1 ? Math.min(...known.map((s) => uv(s)[1])) : 0
  // specks beside two proper eyes are freckles
  if (known.length > 1 && Math.min(...known.map(big)) > f.ax * 0.09) for (const s of get('eye')) if (own.has(s) && big(s) < f.ax * 0.05 && big(s) * 2.5 < Math.min(...known.map(big))) move(s, 'eye', '')
  if (known.length > 1 && !by.has('nose')) { const s = get('eye').find((q) => own.has(q) && !q.closed && uv(q)[1] > low + 0.12 && Math.abs(uv(q)[0]) < 0.5); if (s) move(s, 'eye', 'nose') }
  // one eye, and beside it a second mark just like it
  if (get('eye').length === 1) for (const s of get('nose')) { const q = get('eye')[0]!, r = big(s) / Math.max(1, big(q)); if (own.has(s) && r > 0.5 && r < 2 && s.closed === q.closed && Math.abs(uv(s)[1] - uv(q)[1]) < 0.14 && Math.abs(uv(s)[0] - uv(q)[0]) > 0.16) { move(s, 'nose', 'eye'); break } }
  const eyes = get('eye'), ve = eyes.length ? eyes.reduce((t, s) => t + uv(s)[1], 0) / eyes.length : -0.2
  // a bow well below the eyes is no pair of glasses but a smile; one well above them is a fringe
  for (const s of get('glasses')) if (own.has(s)) { const v = uv(s)[1]; if (v > ve + 0.25 && !by.has('mouth')) move(s, 'glasses', 'mouth'); else if (eyes.length && v < ve - 0.25) move(s, 'glasses', 'hair') }
  const lips = get('mouth'), wide = [...lips].sort((p, q) => q.box.w - p.box.w)[0]
  if (wide) {
    const [wu, wv] = uv(wide), wa = wide.box.w / 2 / f.ax
    for (const s of lips) if (s !== wide && own.has(s)) {
      const [u, v] = uv(s), a = s.box.w / 2 / f.ax, b = s.box.h / 2 / f.ay
      // something tall or small over the mouth: a nose, nostrils
      if (Math.abs(u - wu) < 0.32 && v < wv - 0.08 && (s.box.h > s.box.w * 1.1 || (a < 0.07 && b < 0.09) || (s.box.w < wide.box.w * 0.7 && mid(s)[1] < wide.box.y + wide.box.h * 0.2))) move(s, 'mouth', 'nose')
    }
    // ticks at the ends of the mouth are its corners, not two more eyes
    if (eyes.length > 1) for (const s of eyes) { const [u, v] = uv(s), others = eyes.filter((q) => q !== s); if (own.has(s) && v > others.reduce((t, q) => t + uv(q)[1], 0) / others.length + 0.3 && Math.abs(v - wv) < 0.3 && Math.min(Math.abs(u - wu - wa), Math.abs(u - wu + wa)) < 0.17) move(s, 'eye', 'corner') }
  }
  // between two eyes of one kind, something of another kind is the nose
  const g = clusters([...get('eye'), ...get('pupil')], f).sort((p, q) => amid(p)[0] - amid(q)[0])
  if (g.length === 3 && !g[1]!.some((s) => s.closed)) {
    const [l, m, r] = [g[0]![0]!, g[1]![0]!, g[2]![0]!], rings = l.closed && r.closed && big(l) > f.ax * 0.14 && big(r) > f.ax * 0.14
    if ((rings || (m.box.h > m.box.w * 2 && big(m) > Math.max(big(l), big(r)) * 1.8)) && uv(m)[1] > Math.min(uv(l)[1], uv(r)[1]) - 0.05) for (const s of g[1]!) move(s, 'eye', 'nose')
  }
}
const amid = (g: CleanStroke[]): [number, number] => { let x = 0, y = 0; for (const s of g) { const m = mid(s); x += m[0]; y += m[1] } return [x / g.length, y / g.length] }
/** Two small ticks side by side are one eye when the other eyes are much further away; three in a row stay three. */
function ticks(groups: CleanStroke[][], f: Frame): CleanStroke[][] {
  const out = [...groups]; if (out.length > 12) return out
  const small = (g: CleanStroke[]) => g.every((s) => Math.max(s.box.w, s.box.h) < f.ax * 0.15), gap = (p: CleanStroke[], q: CleanStroke[]) => { const a = amid(p), b = amid(q); return Math.hypot(a[0] - b[0], a[1] - b[1]) }
  while (out.length > 2) {
    let a = -1, b = -1, d = f.ax * 0.34
    for (let i = 0; i < out.length; i++) if (small(out[i]!)) for (let j = i + 1; j < out.length; j++) if (small(out[j]!)) { const k = gap(out[i]!, out[j]!); if (k < d) { d = k; a = i; b = j } }
    if (a < 0 || out.some((g, k) => k !== a && k !== b && Math.min(gap(g, out[a]!), gap(g, out[b]!)) < d * 1.9)) break
    out[a] = [...out[a]!, ...out[b]!]; out.splice(b, 1)
  }
  return out
}
/** Strokes that make one eye together: a ring and its pupil, a lid and its lashes, two ticks. The largest comes first. */
function clusters(list: CleanStroke[], f: Frame): CleanStroke[][] {
  const groups: CleanStroke[][] = []
  for (const s of [...list].sort((p, q) => q.box.w + q.box.h - p.box.w - p.box.h)) {
    const [x, y] = mid(s)
    const tall = (q: CleanStroke) => !q.closed && q.box.h > q.box.w * 2.5
    const home = groups.find((g) => { const [gx, gy] = mid(g[0]!); if (tall(s) && tall(g[0]!) && s.box.h > g[0]!.box.h * 0.6 && Math.abs(x - gx) > f.ax * 0.08) return false; const reach = Math.max(f.ax * 0.09, Math.max(g[0]!.box.w, g[0]!.box.h) * 0.62); return Math.hypot(x - gx, y - gy) < reach })
    if (home) home.push(s); else groups.push([s])
  }
  return ticks(groups, f)
}
export function readEyes(by: Map<string, CleanStroke[]>, f: Frame, parts: Record<string, number[]>, given: number[][] | null): Sight[] {
  const groups = clusters([...(by.get('eye') ?? []), ...(by.get('pupil') ?? [])], f)
  const eyes = groups.map((g): Sight => {
    const s = g[0]!, [x, y] = groups.length > 1 && g.length > 1 && Math.max(s.box.w, s.box.h) < f.ax * 0.15 && Math.hypot(amid(g)[0] - mid(s)[0], amid(g)[1] - mid(s)[1]) > f.ax * 0.045 ? amid(g) : mid(s), w = s.box.w / 2, h = s.box.h / 2, size = Math.max(w, h)
    const out: Sight = { x, y, w: 0, h: 0, gx: 0, gy: 0, shut: 0, drawn: true }
    if (size < f.ax * 0.045) return out
    if (w > h * (s.closed ? 3.2 : 1.5) && g.length === 1) {
      // a lid with nothing under it: laughing when it arches up, asleep when it hangs or lies flat
      const n = s.pts.length, my = s.pts[(n >> 2) * 2 + 1]!, ends = (s.pts[1]! + s.pts[n - 1]!) / 2
      return { ...out, w, h, shut: my < ends - w * 0.12 ? 1 : -1 }
    }
    if (!s.closed && h > w * 1.6) return { ...out, h: h * 0.8 }
    // where a ring looks is told by its pupil; within a mere scrawl that is chance
    const inner = g.slice(1).find((q) => q.box.w < s.box.w * 0.75)
    if (inner && size > f.ax * 0.09) { const [px, py] = mid(inner); out.gx = clamp((px - x) / (w + 1), -0.5, 0.5); out.gy = clamp((py - y) / (h + 1), -0.4, 0.4) }
    return { ...out, w, h }
  })
  // two flat scrawls of about the same size mean the same: a wink is a line beside a dot or a round eye
  const [one, two] = eyes; if (eyes.length === 2 && one!.shut !== two!.shut) { const z = one!.shut ? one! : two!, o = z === one ? two! : one!; if (z.shut < 0 && o.w > 0 && o.h < o.w * 0.65 && z.w < o.w * 1.7) { z.shut = 0; z.h = Math.max(z.h, o.h) } }
  // positions from the recogniser stand where no stroke was named an eye
  const extra = eyes.length > 1 ? [] : given ?? []
  for (const p of [...extra, ...chunks(parts.eyes, 2)]) {
    if (!p || eyes.some((q) => Math.hypot(q.x - p[0]!, q.y - p[1]!) < f.ax * 0.2)) continue
    eyes.push({ x: p[0]!, y: p[1]!, w: (p[2] ?? 0) / 2, h: (p[3] ?? 0) / 2, gx: p[4] !== undefined && p[2] ? clamp((p[4] - p[0]!) / (p[2] / 2 + 1), -0.5, 0.5) : 0, gy: 0, shut: 0, drawn: true })
  }
  // both eyes look the same way: a pupil a little off is a slip of the hand, not a squint
  const rings = eyes.filter((q) => q.gx || q.gy), gx = rings.reduce((t, q) => t + q.gx, 0) / (rings.length || 1), gy = rings.reduce((t, q) => t + q.gy, 0) / (rings.length || 1)
  for (const q of rings) if (Math.abs(q.gx - gx) < 0.42) { q.gx = lerp(gx, q.gx, 0.2); q.gy = lerp(gy, q.gy, 0.2) }
  return eyes.sort((p, q) => p.x - q.x)
}
export const chunks = (p: number[] | undefined, n: number): number[][] => { const out: number[][] = []; for (let i = 0; p && i + n <= p.length; i += n) out.push(p.slice(i, i + n)); return out }

/** A mouth from whatever was drawn for it: one line, a loop, two lines with teeth between them. */
export function readLips(strokes: CleanStroke[] | undefined, part: number[] | undefined, f: Frame): Lips | null {
  const N = 9, pts: number[][] = []
  if (strokes?.length) for (const s of strokes) pts.push(Array.from(s.pts))
  else if (part && part.length >= 6) {
    const bow = (ax: number, ay: number, mx: number, my: number, bx: number, by: number) => Array.from({ length: 13 }, (_, i) => { const t = i / 12, k = 4 * t * (1 - t); return [lerp(ax, bx, t) + (mx - (ax + bx) / 2) * k, lerp(ay, by, t) + (my - (ay + by) / 2) * k] }).flat()
    pts.push(bow(part[0]!, part[1]!, part[2]!, part[3]!, part[4]!, part[5]!))
    if (part.length >= 8) pts.push(bow(part[0]!, part[1]!, part[6]!, part[7]!, part[4]!, part[5]!))
  } else return null
  let l = [1e9, 0], r = [-1e9, 0]
  for (const p of pts) for (let i = 0; i < p.length; i += 2) { const u = into(f, p[i]!, p[i + 1]!)[0]; if (u < l[0]!) l = [u, p[i]!, p[i + 1]!]; if (u > r[0]!) r = [u, p[i]!, p[i + 1]!] }
  // a mouth of several strokes lies the way they lie on average, not from the end of one to the end of another
  if (pts.length > 1) {
    let sum = 0, tilt = 0, high = 0
    for (const p of pts) { let a = 0, b = 0; for (let i = 0; i < p.length; i += 2) { if (p[i]! < p[a]!) a = i; if (p[i]! > p[b]!) b = i } const w = p[b]! - p[a]!; if (w > (r[1]! - l[1]!) * 0.5) { sum += w; tilt += w * Math.atan2(p[b + 1]! - p[a + 1]!, w); high += (w * (p[a + 1]! + p[b + 1]!)) / 2 } }
    if (sum > 0) { const d = (Math.tan(tilt / sum) * (r[1]! - l[1]!)) / 2; l = [l[0]!, l[1]!, high / sum - d]; r = [r[0]!, r[1]!, high / sum + d] }
  }
  const [, lx = 0, ly = 0] = l, [, rx = 1, ry = 0] = r, W = Math.max(2, Math.hypot(rx - lx, ry - ly) / 2)
  const g = frame((lx + rx) / 2, (ly + ry) / 2, W, W, clamp(Math.atan2(ry - ly, rx - lx), f.rot - 0.45, f.rot + 0.45))
  const lo: number[] = Array(N).fill(-1e9), hi: number[] = Array(N).fill(1e9)
  for (const p of pts) for (let i = 0; i + 3 < p.length; i += 2) {
    const [au, av] = into(g, p[i]!, p[i + 1]!), [bu, bv] = into(g, p[i + 2]!, p[i + 3]!)
    for (let k = 0; k < N; k++) { const t = (k / (N - 1)) * 1.9 - 0.95; if ((t - au) * (t - bu) <= 0 && au !== bu) { const y = av + ((bv - av) * (t - au)) / (bu - au); lo[k] = Math.max(lo[k]!, y); hi[k] = Math.min(hi[k]!, y) } }
  }
  for (let k = 0; k < N; k++) if (lo[k]! < -1e8) lo[k] = hi[k] = k ? lo[k - 1]! : 0
  const loop = pts.length > 1 || !!strokes?.[0]?.closed
  const gap = lo.map((v, k) => (loop ? v - hi[k]! : 0)), open = Math.max(...gap.slice(2, 7))
  const m = lo.map((v, k) => (v + hi[k]!) / 2), smile = (m[3]! + m[4]! + m[5]!) / 3 - (m[0]! + m[8]!) / 2
  return { f: g, mid: m, gap: open > 0.14 ? gap : Array(N).fill(0), smile, open: open > 0.14 ? open : 0, drawn: true }
}

/** Half width of a head seen from the front, crown to chin: skull, temples, cheekbones, jaw, chin. */
const SKULL = [0, -1, 0.33, -0.965, 0.58, -0.86, 0.765, -0.7, 0.9, -0.48, 0.955, -0.25, 0.975, 0, 0.965, 0.18, 0.905, 0.37, 0.8, 0.56, 0.64, 0.74, 0.45, 0.89, 0.25, 0.977, 0, 1]
const bones = new Map<number[], Float32Array>()

/**
 * The drawn outline without its wobble, with bone under it: still as wide, as square or as lopsided as
 * the visitor made it, but with temples, cheekbones and a jaw. `shake` keeps the wobble for the
 * line that eases from their drawing into the painting. `half`: the right half of a skull, crown to chin.
 */
export function soundHead(shell: ArrayLike<number> | null, f: Frame, imagination: number, half: number[] = SKULL) {
  const skull = boneOf(half), raw = shell ? radii(shell, f) : Float32Array.from(skull)
  let r = Float32Array.from(raw)
  for (let k = 0; k < 7; k++) { const q = r; r = q.map((v, i) => v * 0.5 + (q[(i + 1) % RAYS]! + q[(i + RAYS - 1) % RAYS]!) * 0.25) }
  const bone = 0.62 * ramp(imagination, 0, 0.6), even = 0.4 + 0.2 * bone
  const out = r.map((v, i) => { const fair = lerp(v, (v + r[(RAYS - i) % RAYS]!) / 2, even); return lerp(fair, Math.min(fair * 1.04, skull[i]! * (0.6 + 0.4 * fair)), bone) })
  return { r: out, shake: raw.map((v, i) => clamp(v / r[i]!, 0.85, 1.15)) }
}

/* ------------------------------------------------------------------ painting a head */

/** A band along a spine, w(t) half as wide as it is thick there: limbs, locks of hair, brows, tails. */
export function ribbon(p: ArrayLike<number>, w: (t: number) => number): Path {
  const n = p.length / 2, a: number[] = [], b: number[] = []
  for (let i = 0; i < n; i++) {
    const q = Math.max(0, i - 1), s = Math.min(n - 1, i + 1), dx = p[s * 2]! - p[q * 2]!, dy = p[s * 2 + 1]! - p[q * 2 + 1]!, l = Math.hypot(dx, dy) || 1, k = w(n > 1 ? i / (n - 1) : 0)
    a.push(p[i * 2]! - (dy / l) * k, p[i * 2 + 1]! + (dx / l) * k)
    b.unshift(p[i * 2]! + (dy / l) * k, p[i * 2 + 1]! - (dx / l) * k)
  }
  return path([...a, ...b])
}

/** Colours mixed the way the engine's gradients mix them, so a patch can end in exactly the colour under it. */
export const blend = (a: RGB, b: RGB, t: number): RGB => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]
export const bell = (s: number, a: number, b: number) => (s <= 0 || s >= 1 ? 0 : (s ** a * (1 - s) ** b) / ((a / (a + b)) ** a * (b / (a + b)) ** b))

/** A sitter in a given light: skin tones, the shaded side, one volume for the whole head. */
export interface Sitter { t: Tones; S: number; part: number; bulge: number; i: number; own: boolean; /** colour of the bare head at a point */ skin: (x: number, y: number) => RGB; /** how red the lips are, 0..1 */ rouge?: number; /** how rosy the cheeks, 1 is usual */ blush?: number; /** hair that came with the person */ hair?: RGB }

/** Lay a plane of skin over the head without breaking its volume. */
export function plane(e: Easel, l: Sitter, paths: Path[], color: RGB, o: { to?: RGB; grad?: Fill['grad']; radial?: boolean; flow?: Flow; detail?: number; bulge?: number } = {}) {
  e.fill({ paths, color, color2: o.to, grad: o.grad, radial: o.radial, mat: Material.skin, bulge: o.bulge ?? l.bulge, part: l.part, detail: o.detail ?? 0.65, flow: o.flow })
}

/**
 * One eye. Frame: x from the inner corner (-1) to the outer (1), so left and right are the same drawing.
 * The lid covers the top of the iris, the white is never white, only the upper lid gets a dark line.
 */
function paintEye(e: Easel, q: Sight, w: number, side: number, rot: number, mood: number, gaze: number, iris: RGB, l: Sitter, plain = false) {
  const { t, S, i } = l, f = frame(q.x, q.y, side * w, w, rot), far = side === S
  const under = l.skin(q.x, q.y)
  // the hollow under the brow, deepest beside the nose
  if (w > 9) plane(e, l, [blob(f, [-1.34, -0.7, -0.6, -1.04, 0.45, -1.04, 1.3, -0.66, 1.46, 0, 0.9, 0.52, 0, 0.66, -0.9, 0.46, -1.36, 0])], mix(under, t.dark, far ? 0.75 : 0.52), { to: mix(under, t.dark, far ? 0.4 : 0.1), grad: [...at(f, -1.3, -0.55), ...at(f, 0.95, 0.55)], flow: { mode: 'angle', at: [rot + side * 0.12], force: 0.7 }, detail: 0.8 })
  const round = q.w && q.h ? ramp(q.h / Math.max(q.w, 1), 0.45, 1) : q.h ? 0.35 : 0, glad = Math.max(0, mood)
  const hu = lerp(0.45, 0.8, round) * (1 - 0.06 * glad), hl = lerp(0.26, 0.66, round) * (1 - 0.3 * glad)
  const corner = (s: number) => lerp(0.1, mood < 0 ? 0.12 : -0.05, s)
  const top = (x: number) => { const s = (x + 1) / 2; return corner(s) - hu * bell(s, lerp(0.68, 0.5, round), lerp(0.86, 0.5, round)) }
  const low = (x: number) => { const s = (x + 1) / 2; return corner(s) + hl * bell(s, lerp(0.95, 0.5, round), lerp(0.7, 0.5, round)) }
  const lidLine = mix(t.line, t.deep, 0.12), N = w > 60 ? 18 : 10, xs = Array.from({ length: N + 1 }, (_, k) => (k / N) * 2 - 1)
  if (q.shut) {
    const d = q.shut > 0 ? -0.42 : 0.3, y0 = q.shut > 0 ? 0.2 : -0.06, lash = sweep(f, [-1, y0, -0.5, y0 + d * 0.78, 0.05, y0 + d, 0.6, y0 + d * 0.7, 1.06, y0 - (q.shut > 0 ? 0 : 0.04)])
    if (w > 6) plane(e, l, [blob(f, [-0.95, -0.05, -0.4, -0.5, 0.3, -0.52, 0.95, -0.14, 0.62, 0.24, 0, 0.34, -0.6, 0.22])], far ? t.base : t.light, { to: under, grad: [...at(f, 0, -0.5), ...at(f, 0, 0.35)] })
    e.line({ pts: lash, press: weigh(lash, swell), width: Math.max(1.6, w * 0.18), color: lidLine, role: 'detail', object: i })
    if (w > 12) { const c = sweep(f, [-0.8, -0.3, -0.2, -0.66, 0.5, -0.62, 1.05, -0.26]); e.line({ pts: c, press: weigh(c, swell), width: w * 0.07, color: t.dark, role: 'detail', object: i }) }
    return
  }
  if (w < 5) { const c = sweep(f, [-0.8, 0.05, 0, -0.2, 0.9, 0.05], 4); return e.line({ pts: c, width: Math.max(1.6, w * 0.8), color: lidLine, role: 'detail', object: i }) }
  const lens = (a: (x: number) => number, b: (x: number) => number) => path(place(f, [...xs.flatMap((x) => [x, a(x)]), ...[...xs].reverse().slice(1, -1).flatMap((x) => [x, b(x)])]))
  if (plain) {
    // at this size a white would stare: a lid, an iris and the shade between them are enough
    const shut = lens((x) => top(x) * 0.86, (x) => low(x) * 0.8), y = (hl - hu) / 2 + 0.05, r = 0.44, disc: number[] = [], u = clamp(side * (q.gx * 0.9 + gaze), -0.4, 0.4)
    for (let k = 0; k < 14; k++) { const a = (k / 14) * Math.PI * 2, x = u + Math.cos(a) * r; disc.push(x, clamp(y + Math.sin(a) * r, top(x) * 0.86, low(x) * 0.8)) }
    e.fill({ paths: [shut], color: mix(mix(under, t.half, 0.5), e.role('eyeWhite'), 0.3), mat: Material.skin, part: l.part, bulge: l.bulge, detail: 1 })
    e.fill({ paths: [path(place(f, disc))], color: mix(iris, e.role('pupil'), 0.62), mat: Material.object, part: l.part, bulge: l.bulge, detail: 1 })
    const lash = sweep(f, [-1, corner(0) + 0.02, -0.5, top(-0.5) * 0.92, 0.15, top(0.15) * 0.92, 0.7, top(0.7) * 0.92, 1.12, corner(1) + 0.03], 4)
    return e.line({ pts: lash, press: weigh(lash, swell), width: Math.max(1.7, w * 0.24), color: lidLine, role: 'detail', object: i })
  }
  // the lid itself: a small light plane rolling over the eyeball
  if (w > 12) plane(e, l, [lens((x) => top(x) - 0.25 * bell((x + 1) / 2, 0.45, 0.4), (x) => top(x) + 0.02)], far ? t.base : t.light, { to: far ? mix(t.half, t.dark, 0.3) : t.base, grad: [...at(f, -0.6, -0.5), ...at(f, 1, -0.2)], flow: { mode: 'angle', at: [rot], force: 0.8 }, detail: 0.9 })
  const white = mix(e.role('eyeWhite'), t.half, far ? 0.36 : 0.18)
  e.fill({ paths: [lens(top, low)], color: white, color2: mix(white, t.dark, 0.45), grad: [...at(f, -S * side * 0.3, 0.1), ...at(f, S * side * 1.1, -0.2)], mat: Material.skin, part: l.part, bulge: l.bulge, detail: 1, flow: { mode: 'angle', at: [rot] } })
  const ir = lerp(0.42, 0.47, round), ix = clamp(side * (q.gx * 0.95 + gaze), -0.5, 0.5), iy = clamp((hl - hu) / 2 + corner(0.5) + q.gy * 0.9 - 0.04, -hu + ir * 0.6, hl - ir * 0.4)
  const disc = (r: number, n: number) => { const p: number[] = []; for (let k = 0; k < n; k++) { const a = (k / n) * Math.PI * 2, x = clamp(ix + Math.cos(a) * r, -0.99, 0.99); p.push(x, clamp(iy + Math.sin(a) * r, top(x), low(x))) } return path(place(f, p)) }
  const pupil = e.role('pupil')
  e.fill({ paths: [disc(ir, 22)], color: mix(iris, pupil, 0.5), color2: shade(iris, 0.03), grad: [...at(f, ix, iy - ir * 0.7), ...at(f, ix, iy + ir)], mat: Material.object, part: l.part, bulge: l.bulge, detail: 1, flow: { mode: 'swirl', at: at(f, ix, iy) } })
  if (w > 8) e.fill({ paths: [disc(ir * 0.48, 14)], color: pupil, mat: Material.object, part: l.part, bulge: l.bulge, detail: 1, flow: { mode: 'swirl', at: at(f, ix, iy) } })
  // the shadow the lid throws on the eyeball ties iris and white together
  if (w > 16) e.fill({ paths: [lens(top, (x) => Math.min(low(x), top(x) + 0.14))], color: mix(t.deep, pupil, 0.4), mat: Material.skin, part: l.part, bulge: l.bulge, detail: 1, flow: { mode: 'angle', at: [rot] } })
  const lid = path(place(f, [...xs.flatMap((x) => [x * 1.02, top(x) - 0.02]), 1.16, corner(1) + 0.02]))
  e.line({ pts: lid, press: weigh(lid, (k) => 0.42 + 0.58 * ramp(k, 0, 0.45) - 0.35 * ramp(k, 0.75, 1)), width: Math.max(1.8, w * 0.18), color: lidLine, role: 'detail', object: i })
  if (w > 12) {
    const lower = path(place(f, xs.filter((x) => x > -0.6).flatMap((x) => [x, low(x) + 0.04]))), fold = sweep(f, [-0.86, -0.2, -0.45, -hu - 0.14, 0.2, -hu - 0.25, 0.75, -hu * 0.72 - 0.15, 1.12, -0.12])
    e.line({ pts: lower, press: weigh(lower, swell), width: w * 0.06, color: mix(t.dark, t.deep, 0.4), role: 'detail', object: i })
    e.line({ pts: fold, press: weigh(fold, swell), width: w * 0.08, color: mix(t.dark, t.deep, 0.6), role: 'detail', object: i })
  }
  if (w > 10) { const [x, y] = at(f, ix - side * S * ir * 0.36, iy - ir * 0.34), d = w * 0.05; e.line({ pts: path([x - d, y + d * 0.3, x + d, y - d * 0.3]), width: w * 0.15, color: mix(e.role('eyeWhite'), [1, 1, 1], 0.7), role: 'accent', object: i }) }
}

/** Brows carry the mood. A leaf shape: thick by the nose, a point at the temple. */
function paintBrow(e: Easel, l: Pick<Sitter, 'part' | 'bulge'>, spine: number[], thick: number, c: RGB) {
  const p = curve(spine, false, 5)
  e.fill({ paths: [ribbon(p, (t) => thick * (0.6 + 0.4 * ramp(t, 0, 0.3)) * (1 - 0.88 * ramp(t, 0.42, 1)))], color: c, mat: Material.object, part: l.part, bulge: l.bulge, detail: 1, flow: { mode: 'angle', at: [Math.atan2(p[p.length - 1]! - p[1]!, p[p.length - 2]! - p[0]!)], force: 0.9 } })
}

/**
 * The nose is not an outline but a wedge: a lit bridge, one side plane in shade running up into the
 * eye socket, a ball, and a dark underside with two touches for nostrils.
 * Frame: x in half widths of the nose, y from the eyes (0) to its base (1).
 */
function paintNose(e: Easel, f: Frame, turn: number, l: Sitter, ball: RGB | null) {
  const { t, S, i } = l, w = f.ax, d = turn * 0.5, down: Flow = { mode: 'angle', at: [f.rot + Math.PI / 2 - S * 0.12], force: 0.85 }
  const skinNear = l.skin(...at(f, S, 0.4)), lit = l.skin(...at(f, -S * 0.4, 0.3))
  if (w < 5) return plane(e, l, [blob(f, [d - S * 0.1, 0.15, d + S * 0.6, 0.5, d + S * 1.1, 0.98, d - S * 0.7, 1.02])], t.dark, { detail: 0.9 })
  // the side away from the light, one plane from brow to nostril
  plane(e, l, [blob(f, [S * 0.4, -0.34, S * 0.18 + d * 0.2, 0.08, S * 0.2 + d * 0.6, 0.5, S * 0.34 + d, 0.76, S * 0.42 + d, 0.98, S * 1.04 + d, 0.98, S * 1.16 + d * 0.8, 0.82, S * 0.86 + d * 0.6, 0.62, S * 0.82, 0.3, S * 1.1, -0.02, S * 1.05, -0.3])], mix(t.half, t.dark, 0.72), { to: mix(skinNear, t.half, 0.5), grad: [...at(f, S * 0.25, 0.5), ...at(f, S * 1.25, 0.35)], flow: down, detail: 0.85 })
  // the lit bridge, broadening into the ball
  plane(e, l, [blob(f, [-S * 0.02, -0.18, S * 0.1 + d * 0.3, 0.3, S * 0.2 + d, 0.78, d, 0.95, -S * 0.36 + d, 0.82, -S * 0.26 + d * 0.5, 0.4, -S * 0.28, -0.06])], shade(t.light, 0.03), { to: lit, grad: [...at(f, 0, 0.4), ...at(f, -S * 0.5, 0.35)], flow: down, detail: 0.85 })
  if (ball) return e.fill({ paths: [ellipse(...at(f, d, 0.78), w * 1.02, w * 1.02, 0, 26)], color: shade(ball, 0.05), color2: shade(ball, -0.12), grad: [...at(f, -S * 0.6, 0.4), ...at(f, S * 0.8, 1.05)], mat: Material.skin, bulge: 1, detail: 0.8, flow: { mode: 'contour', force: 0.7 } })
  // underside, and the shadow it drops on the lip
  plane(e, l, [blob(f, [d - 0.88, 0.94, d - 0.42, 0.92, d, 0.98, d + 0.42, 0.92, d + 0.9, 0.94, d + 0.5 + S * 0.2, 1.06, d + S * 0.16, 1.1, d - 0.46 + S * 0.16, 1.05])], mix(t.half, t.dark, 0.85), { to: mix(t.dark, t.deep, 0.2), grad: [...at(f, -S, 1), ...at(f, S, 1)], detail: 0.9 })
  if (w > 9) {
    for (const s of [-1, 1]) {
      const n = sweep(f, [d + s * 0.24, 1.0, d + s * 0.42, 0.965, d + s * 0.66, 0.995], 4), wing = sweep(f, [d + s * 0.9, 0.73, d + s * 1.12, 0.84, d + s * 1.08, 0.97, d + s * 0.84, 1.0], 5)
      e.line({ pts: n, width: Math.max(1.8, w * 0.17), color: t.deep, role: 'detail', object: i })
      e.line({ pts: wing, press: weigh(wing, swell), width: w * (s === S ? 0.13 : 0.08), color: s === S ? t.deep : t.dark, role: 'detail', object: i })
    }
    const [x, y] = at(f, d - S * 0.14, 0.8), k = w * 0.15
    plane(e, l, [ellipse(x, y, k * 1.2, k, f.rot, 12)], shade(t.light, 0.06), { detail: 1 })
  }
}

/**
 * Lips have no outline: a dark line where they meet, the upper one in shade, the lower one catching light,
 * a small shadow under it. In a wide smile the line runs on past the lips into the cheeks.
 * Frame: unit = half the width of the mouth.
 */
/** People draw a smile as a deep bowl; a mouth that wide bends less and lifts at the corners. The line between the lips, and half the opening. */
function lipLine(m: Lips) {
  const deep = m.smile, calm = m.calm ?? 0, most = lerp(0.46, 0.37, calm), soft = most * Math.tanh(deep / most), k = Math.abs(deep) > 0.02 ? soft / deep : 1
  const sample = (a: number[], x: number) => { const p = ((x + 0.95) / 1.9) * 8, j = clamp(Math.floor(p), 0, 7), u = clamp(p - j, 0, 1); return lerp(a[j]!, a[j + 1]!, u * u * (3 - 2 * u) * 0.5 + u * 0.5) }
  const rise = (deep - soft) * 0.35, base = (m.mid[0]! + m.mid[8]!) / 2
  const seam = (x: number) => rise + base * k + lerp(soft * (1 - Math.abs(x) ** 2.3), (sample(m.mid, x) - base) * k, 0.4)
  const gap = (x: number) => (m.open ? 0.5 * lerp(lerp(Math.max(0, sample(m.gap, x)) * (1 - Math.abs(x) ** 6), m.open * Math.sqrt(Math.max(0, 1 - x * x)), 0.5), m.open * Math.max(0, 1 - (Math.abs(x) / 0.88) ** 2.4), calm) : 0)
  return { deep, seam, gap }
}

function paintLips(e: Easel, m: Lips, R: number, color: RGB, l: Sitter, teeth: CleanStroke[]) {
  const { t, S, i } = l, calm = m.open ? m.calm ?? 0 : 0, W = m.f.ax, N = W > 60 ? 23 : 17, f = m.f, { deep, seam, gap } = lipLine(m)
  // the red of the lips keeps a natural width however far the smile reaches
  const own = clamp((R * 0.36 + Math.max(0, W - R * 0.36) * 0.42) / W, 0.45, 1), z = m.open ? 1 : own
  const T = Math.min(W * z * 0.21, R * 0.075) / W, xs = Array.from({ length: N }, (_, q) => { const k = q / (N - 1); return lerp(k * 2 - 1, -Math.cos(Math.PI * k), m.open ? 0.6 : 0.2) })
  const upper = (x: number) => { const a = Math.abs(x) / z; return a >= 1 ? 0 : T * (1 - a * a) ** 0.8 * (1 - 0.2 * Math.exp(-((a / 0.1) ** 2)) + 0.1 * Math.exp(-(((a - 0.24) / 0.14) ** 2))) }
  const lower = (x: number) => { const a = Math.abs(x) / (z * 0.92); return a >= 1 ? 0 : T * 1.5 * (1 - a ** 2.2) ** 0.85 }
  const band = (a: (x: number) => number, b: (x: number) => number, to = 1) => path(place(f, [...xs.flatMap((x) => [x * to, a(x * to)]), ...[...xs].reverse().flatMap((x) => [x * to, b(x * to)])]))
  if (W < 6) { const p = path(place(f, xs.flatMap((x) => [x, seam(x)]))); return e.line({ pts: p, press: weigh(p, swell), width: Math.max(1.8, W * 0.34), color: mix(color, t.line, 0.4), role: 'detail', object: i }) }
  const flow: Flow = { mode: 'angle', at: [f.rot] }, y1 = (x: number) => seam(x) + gap(x)
  plane(e, l, [blob(f, [-0.5 * z, y1(-0.5 * z) + T * 1.2, 0, y1(0) + T * 1.35, 0.5 * z, y1(0.5 * z) + T * 1.2, 0.36 * z, y1(0.36 * z) + T * 2.4, S * 0.05, y1(0) + T * 2.7, -0.36 * z, y1(-0.36 * z) + T * 2.4])], mix(l.skin(...at(f, 0, y1(0) + T * 2)), t.dark, 0.5), { flow, detail: 0.8 })
  if (m.open) {
    e.fill({ paths: [band((x) => seam(x) - gap(x), y1)], color: mix(mix(mix(color, t.line, 0.62), e.role('pupil'), 0.35), mix(color, t.deep, 0.55), calm), mat: Material.object, part: l.part, bulge: l.bulge, detail: 1, flow })
    // teeth only when the mouth smiles; an astonished one stays dark
    const bite = (deep > 0.12 || teeth.length > 0) && W > 14
    if (bite) {
      // a warm smile shows one quiet band of teeth, darker toward the corners, with a thin shadow under it
      const edge = (x: number) => seam(x) - gap(x) + lerp(Math.min(gap(x) * (teeth.length ? 1.9 : 0.9), T * (teeth.length ? 9 : 2.6)) * (1 - Math.abs(x) ** 3 * 0.8), Math.min(gap(x) * (teeth.length ? 1.84 : 1.72), (R * (teeth.length ? 0.3 : 0.15)) / W), calm), ivory = mix(e.role('eyeWhite'), t.light, 0.2 + 0.2 * calm)
      e.fill({ paths: [band((x) => seam(x) - gap(x), edge)], color: ivory, color2: mix(ivory, t.dark, 0.5), grad: calm > 0.5 ? [...at(f, -S * 0.14, seam(0)), ...at(f, -S * 0.14 + 0.92, seam(0))] : [...at(f, -S * 0.4, 0), ...at(f, S, 0)], radial: calm > 0.5, mat: Material.object, part: l.part, bulge: l.bulge, detail: 1, flow })
      // someone who laughs out loud shows the tongue as well
      if (!teeth.length && calm < 0.5 && gap(0) > T * 1.6) { const top = (x: number) => lerp(edge(x), y1(x), 0.42 + 0.5 * Math.min(1, Math.abs(x) / 0.56) ** 2.4); e.fill({ paths: [band((x) => top(x), (x) => lerp(edge(x), y1(x), 0.92), 0.56)], color: mix(color, e.role('heart'), 0.35), color2: mix(color, t.dark, 0.5), grad: [...at(f, -S * 0.3, 0), ...at(f, S * 0.8, 0)], mat: Material.object, part: l.part, bulge: l.bulge, detail: 1, flow }) }
      // drawn teeth are parted by a shade, not by a line: painters give lines within the lips the colour of the lips
      if (teeth.length) e.fill({ paths: teeth.map((s) => { const x = clamp(into(f, ...mid(s))[0], -0.84, 0.84), y0 = seam(x) - gap(x); return ribbon(place(f, [0, 0.25, 0.5, 0.75, 1].flatMap((k) => [x * (1 - 0.03 * k), lerp(y0, edge(x), k * 0.96)])), (k) => clamp(R * 0.007, 0.8, 2.6) * (1 - 0.6 * k)) }), color: mix(ivory, t.dark, 0.5), mat: Material.object, part: l.part, bulge: l.bulge, detail: 1, flow: { mode: 'angle', at: [f.rot + Math.PI / 2] } })
    } else if (m.open > 0.5 && W > 14) e.fill({ paths: [blob(f, [-0.6, y1(-0.6) - gap(0) * 0.03, -0.4, seam(0) + gap(0) * 0.6, 0, seam(0) + gap(0) * 0.5, 0.4, seam(0) + gap(0) * 0.6, 0.6, y1(0.6) - gap(0) * 0.03, 0.3, y1(0.3), 0, y1(0), -0.3, y1(-0.3)], 4)], color: mix(color, t.light, 0.12), color2: mix(color, t.dark, 0.45), grad: [...at(f, -S * 0.3, seam(0) + gap(0) * 0.5), ...at(f, S * 0.5, seam(0) + gap(0))], mat: Material.object, part: l.part, bulge: l.bulge, detail: 1, flow })
  }
  e.fill({ paths: [band((x) => seam(x) - gap(x) - upper(x), (x) => seam(x) - gap(x) + (Math.abs(x) < z ? T * 0.12 : 0), z)], color: shade(color, -0.075), color2: mix(shade(color, -0.13), t.deep, 0.2), grad: [...at(f, -S * 0.2, 0), ...at(f, S, 0)], mat: Material.skin, part: l.part, bulge: l.bulge, detail: 1, flow })
  e.fill({ paths: [band((x) => y1(x) - T * 0.1, (x) => y1(x) + lower(x), z * 0.92)], color: mix(shade(color, 0.05), t.base, 0.14), color2: mix(shade(color, -0.05), t.dark, 0.14), grad: [...at(f, -S * 0.2, 0), ...at(f, S, 0)], mat: Material.skin, part: l.part, bulge: l.bulge, detail: 1, flow })
  if (W * z > 24) { const y = seam(-S * 0.2 * z) + gap(0.2) + T * 0.64, q = T * 0.22; e.fill({ paths: [blob(f, [-S * 0.46 * z, y - q * 0.4, -S * 0.2 * z, y - q, S * 0.06 * z, y - q * 0.1, -S * 0.2 * z, y + q])], color: mix(shade(color, 0.12), t.light, 0.35), mat: Material.skin, part: l.part, bulge: l.bulge, detail: 1, flow }) }
  const line = mix(t.line, color, 0.2), wide = clamp(R * 0.021, 1.8, 7)
  if (!m.open) { const p = path(place(f, xs.flatMap((x) => [x * 1.02, seam(x)]))); e.line({ pts: p, press: weigh(p, (q) => { const a = Math.abs(q * 2 - 1) / z; return a < 1 ? 1 - 0.3 * a : 0.7 - 0.35 * ramp(a, 1, 1 / z + 0.01) }), width: wide, color: line, role: 'detail', object: i }) }
  // the tuck at each corner: lifted by a smile, dragged by a frown
  for (const s of [-1, 1]) { const y = seam(s * 0.97), d = Math.min(1, (R * 0.34) / W), p = sweep(f, deep < -0.03 ? [s * (1 - 0.05 * d), y - 0.02 * d, s * (1 + 0.03 * d), y + 0.04 * d, s * (1 + 0.05 * d), y + 0.13 * d] : [s, y + 0.06 * d, s * (1 + 0.045 * d), y, s * (1 + 0.03 * d), y - 0.07 * d], 3); e.line({ pts: p, press: weigh(p, swell), width: wide * 0.9, color: mix(line, t.deep, 0.6), role: 'detail', object: i }) }
}

/** The visitor's own crayon among these strokes, in the artist's pigments. */
export const crayon = (e: Easel, list: CleanStroke[] | undefined): RGB | null => { const s = list?.find((q) => !q.neutral); return s ? e.look.tint(s.color) : null }

/** A small steady number for this drawing, so that what nobody chose (hair, clothes) differs between sitters but never flickers. */
export const whim = (p: ArrayLike<number>) => { const b = box(p); let h = (Math.round(b.x) * 73856093) ^ (Math.round(b.y) * 19349663) ^ (Math.round(b.w) * 83492791); h = Math.imul(h ^ (h >>> 13), 0x5bd1e995); return ((h ^ (h >>> 15)) >>> 0) / 4294967296 }

/** The same for a whole object: the spot where its first line began does not move while the rest is still being drawn. */
export const begun = (e: Easel, o: SceneObject) => { const s = e.scene.strokes[Math.min(...o.strokes)]!.raw; return whim([s[0]!, s[1]!, s[0]! + 1, s[1]! + 1]) }

/** Mirror a drawing made for light from the left. */
export const flip = (uv: number[], S: number): number[] => { if (S > 0) return uv; const out: number[] = []; for (let i = uv.length - 2; i >= 0; i -= 2) out.push(-uv[i]!, uv[i + 1]!); return out }

interface Face { h: Head; eu: number[][]; ve: number; vm: number; mu: number; mood: number; span: number; browTop: number; /** half the width of each eye */ wide: number[] }
function survey(h: Head, im: number): Face {
  const { f, eyes, lips } = h, eu = eyes.map((q) => into(f, q.x, q.y)), ve = eu.reduce((s, q) => s + q[1]!, 0) / eu.length
  const [mu, vm] = into(f, ...at(lips.f, 0, clamp(lips.mid[4]!, -0.6, 0.6) * 0.75)), R = Math.min(f.ax, f.ay), a = eyes[0]!, b = eyes[eyes.length - 1]!
  const span = eyes.length > 1 ? Math.hypot(b.x - a.x, b.y - a.y) / (eyes.length - 1) : R * 0.72, wide = breadths(h, im)
  return { h, eu, ve, vm, mu, mood: clamp(lips.smile * 3.2, -1, 1), span, wide, browTop: ve - ((wide.reduce((s, w) => s + w, 0) / wide.length) * 1.4) / f.ay }
}

/** The skull and everything on it. */
function paintHead(e: Easel, q: Face, l: Sitter, im: number, beard?: (after: boolean) => void) {
  const { h, eu, ve, vm, mu, mood, span } = q, { f, r, eyes } = h, { t, S } = l, R = Math.min(f.ax, f.ay)
  const [gx0, gy0] = at(f, -S * 0.5, -0.6), [gx1, gy1] = at(f, S * 0.95, 0.62), gl = (gx1 - gx0) ** 2 + (gy1 - gy0) ** 2
  l.skin = (x, y) => blend(t.light, t.half, clamp(((x - gx0) * (gx1 - gx0) + (y - gy0) * (gy1 - gy0)) / gl, 0, 1))
  e.fill({ paths: [curve(rim(f, r, 0, 354, 1, 59), true, 2)], color: t.light, color2: t.half, grad: [gx0, gy0, gx1, gy1], mat: Material.skin, bulge: l.bulge, part: l.part, detail: 0.5, flow: { mode: 'contour', force: 0.5 } })
  const cheek = lerp(ve, vm, 0.45), glad = Math.max(0, mood), first = eu[0]![0]!, last = eu[eu.length - 1]![0]!
  if (R > 26) {
    const blush = mix(t.base, e.role('cheek'), (l.own ? 0.2 : 0.3 + 0.12 * glad) * (l.blush ?? lerp(0.6, 1, l.rouge ?? 1)))
    for (const s of [-1, 1]) {
      const u = clamp(s < 0 ? Math.min(first * 1.1, -0.36) : Math.max(last * 1.1, 0.36), -0.6, 0.6), [x, y] = at(f, u, lerp(ve, vm, 0.56 - 0.06 * glad)), k = R * 0.26
      plane(e, l, [ellipse(x, y, k, k * 0.8, f.rot + s * 0.35, 24)], mix(blush, l.skin(x, y), 0.25), { to: l.skin(x, y), grad: [x, y, k * 0.15, k * 0.95], radial: true, flow: { mode: 'angle', at: [f.rot + s * 0.8], force: 0.5 } })
    }
  }
  if (R > 12) {
    // the shadow side: one shape from temple to chin, its inner edge lost in the half tone
    const [ix, iy] = at(f, S * 0.56, cheek)
    plane(e, l, [path([...rim(f, r, S * 58, S * 178, 1, 18), ...place(f, [S * 0.14, 0.9, S * 0.3, 0.78, S * 0.42, lerp(vm, 0.8, 0.4), S * 0.52, lerp(cheek, vm, 0.6), S * 0.58, cheek, S * 0.74, lerp(ve, cheek, 0.45), S * 0.8, ve - 0.06, S * 0.76, ve - 0.24, S * 0.8, -0.5])])], l.skin(ix, iy), { to: t.dark, grad: [...at(f, S * 0.5, 0.12), ...at(f, S * 0.88, 0.3)], flow: { mode: 'angle', at: [f.rot + Math.PI / 2 + S * 0.35], force: 0.7 }, detail: 0.6 })
    const [fx, fy] = at(f, -S * 0.2, lerp(-1, ve, 0.5)), k = f.ax * 0.46
    plane(e, l, [ellipse(fx, fy, k, k * 0.5, f.rot, 22)], shade(t.light, 0.035), { to: l.skin(fx, fy), grad: [fx, fy, k * 0.05, k * 0.8], radial: true, flow: { mode: 'angle', at: [f.rot + S * 0.1], force: 0.6 } })
  }
  if (R > 26) {
    const low = r[RAYS / 2]!, [x, y] = at(f, mu * 0.6 - S * 0.04, lerp(vm, low, 0.62)), k = Math.min(f.ax * 0.2, Math.max(0, low - vm) * f.ay * 0.5), c = l.skin(x, y)
    if (k > 3) plane(e, l, [ellipse(x, y, k, k * 0.7, f.rot, 20)], mix(c, t.light, 0.8), { to: c, grad: [x, y, 0, k * 0.9], radial: true, flow: { mode: 'angle', at: [f.rot], force: 0.6 } })
  }
  if (f.ay < 30) return miniature(e, q, l, crayon(e, h.by.get('eye')), beard)
  // nose: from between the eyes, two thirds of the way down to the mouth, unless one was drawn
  const nu = eyes.length > 1 ? (first + last) / 2 : 0, nv = eyes.length === 1 && Math.abs(first) < 0.2 ? ve + 0.16 : ve
  let bu = lerp(nu, mu, 0.65), bv = lerp(nv, vm, 0.68), nw = clamp(span * 0.24, R * 0.1, R * 0.18)
  if (h.nose) { const [u, v] = into(f, h.nose[0]!, h.nose[1]!); bu = u; bv = Math.min(v + ((h.nose[3] ?? 0) / 2 / f.ay) * 0.8, vm - 0.08); if (h.nose[2]) nw = clamp(h.nose[2]! * 0.5, nw * 0.85, R * 0.42) }
  // a mouth open wide pushes up to the nose, not over it
  if (!h.nose && h.lips.open) { const z = h.lips; bv = Math.min(bv, into(f, ...at(z.f, 0, z.mid[4]! - Math.max(z.gap[4]!, z.open) / 2))[1] - 0.13) }
  if (h.nose || im > 0.08) {
    const [ax, ay] = at(f, nu, Math.min(nv, bv - 0.12)), [bx, by] = at(f, bu, bv), ring = h.by.get('nose')?.find((s) => s.closed && s.box.w > R * 0.16 && s.box.h < s.box.w * 1.5)
    if (Math.abs(mood) > 0.15 && R > 40 && im > 0.2) for (const s of [-1, 1]) {
      // the fold from nostril round the corner of the mouth, where a smile or a frown shows most
      const wing = at(f, bu + (s * nw * 1.3) / f.ax, bv - 0.05), tip = at(h.lips.f, s, h.lips.mid[s < 0 ? 0 : 8]!), room = into(f, ...tip)[1] - bv
      if (room < 0.1) continue
      const end = [tip[0] + (s * 0.075 + 0.03 * mood * s) * R, tip[1] + R * 0.02] as const, p = curve([...wing, lerp(wing[0], end[0], 0.66) + s * R * 0.05 * Math.max(0, mood), lerp(wing[1], end[1], 0.44), ...end], false, 6)
      plane(e, l, [ribbon(piece(p, mood > 0 ? 0.36 : 0.12, 1), (k) => R * 0.022 * Math.sin(Math.PI * clamp(k * 0.9 + 0.06, 0, 1)))], mix(l.skin(...end), t.dark, (s === S ? 0.46 : 0.26) * ramp(room, 0.1, 0.3)), { detail: 0.85, flow: { mode: 'angle', at: [Math.atan2(end[1] - wing[1], end[0] - wing[0])], force: 0.8 } })
    }
    paintNose(e, frame(ax, ay, nw, Math.max(4, Math.hypot(bx - ax, by - ay)), Math.atan2(ax - bx, by - ay)), -S * 0.35 + clamp(nu * 1.4, -0.5, 0.5), l, ring ? crayon(e, h.by.get('nose')) ?? mix(t.base, e.role('cheek'), 0.6) : null)
  }
  const iris = crayon(e, h.by.get('eye')) ?? crayon(e, h.by.get('pupil')) ?? e.role('iris'), hair = crayon(e, h.by.get('hair')) ?? l.hair ?? e.role('hair')
  const browC = crayon(e, h.by.get('brow')) ?? mix(hair, t.line, lightness(hair) > lightness(t.base) - 0.1 ? 0.62 : 0.4), gaze = -S * 0.07
  eyes.forEach((z, k) => {
    const side = eyes.length === 1 ? 1 : eu[k]![0]! < nu + 0.001 ? -1 : 1, w = q.wide[k]!
    paintEye(e, z, w, side, f.rot * 0.7, mood, gaze, iris, l, f.ay < 70 && w < 14)
    const crowned = eyes.some((c) => c !== z && Math.abs(c.x - z.x) < w && c.y < z.y)
    if (!h.by.has('brow') && im > 0.12 && w > 5 && !crowned && !(eyes.length > 2 && k > 0 && k < eyes.length - 1)) {
      const g = frame(z.x, z.y, side * w, w, f.rot), sad = Math.max(0, -mood), glad = clamp(mood * 1.6, 0, 1), up = 1.06 + (z.h && z.w ? 0.45 * ramp(z.h / z.w, 0.45, 1) : 0) - 0.06 * sad + 0.17 * glad
      // a smile lifts the brows into an arch, sorrow lifts their inner ends only
      paintBrow(e, l, place(g, [-Math.min(1.08, (span * 0.4) / w), -up - 0.01 - 0.26 * sad - 0.03 * glad, -0.4, -up - 0.15 - 0.08 * sad - 0.06 * glad, 0.45, -up - 0.2 + 0.1 * sad - 0.04 * glad, 1.05, -up - 0.02 + 0.22 * sad, 1.45, -up + 0.26 + 0.3 * sad + 0.05 * glad]), w * 0.125, browC)
    }
  })
  for (const s of h.by.get('brow') ?? []) {
    const p = s.pts, n = p.length / 2 - 1, back = Math.abs(into(f, p[0]!, p[1]!)[0] - nu) > Math.abs(into(f, p[n * 2]!, p[n * 2 + 1]!)[0] - nu), z: number[] = []
    for (let k = 0; k <= 5; k++) { const j = Math.round(((back ? 5 - k : k) / 5) * n); z.push(p[j * 2]!, p[j * 2 + 1]!) }
    paintBrow(e, l, z, Math.max(q.wide[0]! * 0.14, 2), browC)
  }
  beard?.(false)
  if (h.lips.drawn || im > 0.1) paintLips(e, h.lips, R, crayon(e, h.by.get('mouth')) ?? mix(mix(t.half, e.role('lip'), lerp(0.3, 1, l.rouge ?? 1)), t.base, 0.12), l, h.by.get('teeth') ?? [])
  beard?.(true)
}

/** A face the size of a coin: the shade of the brow and beside the nose, warm cheeks, dark eyes that are open unless they were drawn shut, a short mouth. */
function miniature(e: Easel, q: Face, l: Sitter, own: RGB | null, beard?: (after: boolean) => void) {
  const { h, eu, ve, vm, mu, wide } = q, { f, eyes } = h, { t, S, i } = l, R = Math.min(f.ax, f.ay), nu = eu.reduce((s, z) => s + z[0]!, 0) / eu.length, dark = mix(own ?? t.line, e.role('pupil'), own ? 0.3 : 0.45), nv = lerp(ve, vm, 0.62), rosy = l.blush ?? 1, small = rosy > 1.2
  for (const z of eyes) plane(e, l, [ellipse(z.x, z.y - R * 0.08, R * 0.3, R * 0.2, f.rot, 12)], mix(l.skin(z.x, z.y), t.dark, small ? 0.16 : 0.4), { detail: 1 })
  plane(e, l, [blob(f, [nu + S * 0.02, ve - 0.1, nu + S * 0.1, ve + 0.1, nu + S * 0.2, nv, nu - S * 0.06, nv + 0.05, nu + S * 0.03, nv - 0.1], 3)], mix(l.skin(...at(f, nu, nv)), t.dark, small ? 0.34 : 0.62), { detail: 1 })
  if (R < 8) return
  if (R > 11 && rosy > 0.6) plane(e, l, [-1, 1].map((s) => ellipse(...at(f, s * 0.54, lerp(ve, vm, 0.6)), R * 0.19, R * 0.14, f.rot, 12)), mix(l.skin(...at(f, 0, nv)), e.role('cheek'), 0.24 * Math.min(1.6, rosy)), { detail: 0.9 })
  beard?.(false)
  const browC = mix(crayon(e, h.by.get('brow')) ?? l.hair ?? e.role('hair'), t.line, 0.4)
  eyes.forEach((z, k) => {
    const s = eyes.length < 2 ? 1 : k ? 1 : -1, w = clamp(wide[k]! * 0.62, R * (small ? 0.14 : 0.1), R * (small ? 0.19 : 0.16))
    if (z.shut) return e.line({ pts: path([z.x - R * 0.1, z.y + R * 0.03 * z.shut, z.x, z.y - R * 0.03 * z.shut, z.x + R * 0.1, z.y + R * 0.03 * z.shut]), width: Math.max(1.8, R * 0.12), color: dark, role: 'detail', object: i })
    e.line({ pts: path([z.x - R * 0.02, z.y - w * 0.3, z.x, z.y, z.x + R * 0.02, z.y + w * 0.3]), width: Math.max(1.8, w * 1.5), color: dark, role: 'detail', object: i })
    if (R < 13) return
    // the lid over it, and the brow
    const lid = path([z.x - s * w * 1.25, z.y - w * 0.35, z.x - s * w * 0.4, z.y - w * 1.05, z.x + s * w * 0.6, z.y - w * 0.95, z.x + s * w * 1.45, z.y - w * 0.05]); e.line({ pts: lid, press: weigh(lid, swell), width: Math.max(1.3, R * 0.055), color: dark, role: 'detail', object: i })
    if (!h.by.has('brow')) { const y = z.y - R * (small ? 0.34 : 0.27), p = path([z.x - s * R * 0.15, y + R * 0.01, z.x + s * R * 0.03, y - R * 0.045, z.x + s * R * 0.2, y + R * 0.03]); e.line({ pts: p, press: weigh(p, swell), width: Math.max(1.2, R * (small ? 0.055 : (l.rouge ?? 1) < 0.5 ? 0.1 : 0.07)), color: browC, role: 'detail', object: i }) }
  })
  // the mouth as it was meant: up, down, open or calm
  const W = clamp(h.lips.f.ax, R * 0.2, R * 0.46) / f.ax, sag = clamp((h.lips.drawn ? h.lips.smile : small ? 0.42 : 0.26) * 0.5, -0.3, 0.3) * W * (f.ax / f.ay), [x, y] = [mu, h.lips.drawn ? into(f, h.lips.f.x, h.lips.f.y)[1] : vm]
  if (h.lips.open > 0.5 && sag < 0.02) { e.fill({ paths: [ellipse(...at(f, x, y), R * 0.12, R * 0.15, f.rot, 10)], color: mix(e.role('lip'), t.line, 0.6), mat: Material.skin, detail: 1 }); return beard?.(true) }
  const p = sweep(f, [x - W, y, x - W * 0.5, y + sag * 0.75, x, y + sag, x + W * 0.5, y + sag * 0.75, x + W, y], 3); e.line({ pts: p, press: weigh(p, swell), width: Math.max(1.6, R * 0.1), color: mix(mix(t.half, e.role('lip'), lerp(0.5, 1, l.rouge ?? 1)), t.line, 0.45), role: 'detail', object: i })
  beard?.(true)
}

/** The outline of the head: heavy under the chin and in the shade, nearly lost where the light falls. */
function jawLine(e: Easel, h: Head, l: Sitter, from: number, to: number) {
  const { f, r, shake, was } = h, p: number[] = [], raw: number[] = [], press: number[] = [], n = 48, whole = to - from > 350
  for (let k = 0; k <= n; k++) {
    // down one side, round the chin, up the other
    const a = lerp(from, to, k / n) + 180, [x, y] = rim(f, r, a, a, 1, 0) as [number, number], j = Math.round((a / 360) * RAYS + RAYS * 2) % RAYS, light = -Math.sin(a * TURN) * l.S * 0.7 + Math.cos(a * TURN) * 0.6
    const [rx, ry] = was ? (rim(was.f, was.r, a, a, 1, 0) as [number, number]) : [x, y], o = was?.f ?? f
    p.push(x, y); raw.push(o.x + (rx - o.x) * shake[j]!, o.y + (ry - o.y) * shake[j]!)
    press.push(clamp(0.6 - light * 0.48, 0.22, 1) * (whole ? 1 : swell(clamp(k / n, 0.03, 0.97))))
  }
  e.line({ pts: path(p), from: path(raw), press: Float32Array.from(press), width: clamp(Math.min(f.ax, f.ay) * 0.036, 2.2, 8.5), color: l.t.line, object: l.i })
}

/** Ears sit between brow and nose; the visitor's own keep their size. */
function paintEars(e: Easel, q: Face, l: Sitter, invent: boolean, jewel = false) {
  const { h, ve, vm } = q, { f, r } = h, { t, S, i } = l, drawn = h.by.get('ear') ?? []
  for (const s of [-1, 1]) {
    const mine = drawn.filter((z) => Math.sign(into(f, ...mid(z))[0]) === s).sort((a, b) => b.box.w * b.box.h - a.box.w * a.box.h)[0]
    const lug = h.lugs.find((z) => z.s === s)
    if (!mine && !lug && (drawn.length || h.lugs.length || !invent)) continue
    const v = lug ? lug.v : lerp(ve, vm, 0.32), a = Math.atan2(1, -v) / TURN, [x, y] = rim(f, r, s * a, s * a, 0.985, 0) as [number, number]
    let g = frame(x, y, f.ax * (lug ? 0.13 : 0.1) * s, f.ay * (lug ? clamp(lug.h * 1.05, 0.14, 0.3) : 0.17), f.rot + s * 0.12)
    if (mine) g = frame(...mid(mine), Math.max(mine.box.w / 2, 3) * s, Math.max(mine.box.h / 2, 4), f.rot * 0.5)
    const c = crayon(e, mine ? [mine] : undefined) ?? t.base, warm = mix(c, e.role('cheek'), 0.2)
    e.fill({ paths: [blob(g, [-1.1, -0.5, -0.2, -0.98, 0.72, -0.8, 1.0, -0.2, 0.72, 0.42, 0.1, 0.98, -0.6, 0.95, -1.2, 0.3])], color: s === S ? mix(warm, t.dark, 0.5) : warm, color2: mix(warm, t.dark, s === S ? 0.85 : 0.4), grad: [...at(g, 0.6, -0.6), ...at(g, -0.8, 0.6)], mat: Material.skin, bulge: 0.6, detail: 0.85, flow: { mode: 'contour', force: 0.6 } })
    if (jewel && f.ax > 34) { const [ex, ey] = at(g, 0.15, 1.16), k = f.ax * 0.045, gold = e.role('pollen'); e.fill({ paths: [ellipse(ex, ey, k, k * 1.35, 0, 14)], color: shade(mix(gold, e.role('petal'), 0.5), 0.06), color2: shade(gold, -0.1), grad: [ex - S * k, ey - k, ex + S * k, ey + k], mat: Material.object, bulge: 1, detail: 1 }) }
    if (Math.abs(g.ax) < 7) continue
    e.fill({ paths: [blob(g, [-0.6, -0.3, 0.15, -0.6, 0.55, -0.25, 0.25, 0.2, -0.1, 0.55, -0.7, 0.35])], color: mix(t.dark, t.deep, s === S ? 0.5 : 0.2), mat: Material.skin, detail: 0.9 })
    const p = sweep(g, [0.2, -0.95, 0.74, -0.8, 1.0, -0.2, 0.72, 0.42, 0.1, 0.98]); e.line({ pts: p, press: weigh(p, swell), width: clamp(f.ax * 0.026, 2, 6.5), color: mix(t.line, t.deep, 0.2), object: i })
  }
}

/* ------------------------------------------------------------------ hair and hats */

type Cut = 'crop' | 'bob' | 'long' | 'updo' | 'curls'
/** People who might have sat for a doodle: hair, clothes (see paintBust), and what else they wear. beard: 1 a moustache, 2 all of it. */
const CHERUB: (typeof SITTERS)[number] = { him: false, cut: 'curls', wear: 1 }
const SITTERS: { him: boolean; cut: Cut; wear: number; hat?: Hat; beard?: number }[] = [
  { him: true, cut: 'crop', wear: 0 }, { him: false, cut: 'long', wear: 1 }, { him: true, cut: 'crop', wear: 4, hat: 'straw', beard: 2 }, { him: false, cut: 'updo', wear: 5 }, { him: false, cut: 'bob', wear: 2 },
  { him: true, cut: 'crop', wear: 3, beard: 1 }, { him: false, cut: 'updo', wear: 6, hat: 'scarf' }, { him: true, cut: 'curls', wear: 1 }, { him: false, cut: 'curls', wear: 5 }, { him: true, cut: 'crop', wear: 3, hat: 'beret' },
  { him: false, cut: 'long', wear: 2 }, { him: true, cut: 'crop', wear: 0, beard: 2 }, { him: false, cut: 'updo', wear: 1, hat: 'straw' }, { him: false, cut: 'bob', wear: 6 },
]

/** A beard follows the jaw and hangs from it, a moustache lies in two leaves over the lip. Called twice: before the lips, and after. */
function whiskery(e: Easel, q: Face, l: Sitter, c: RGB, much: number, after: boolean) {
  const { h, ve, vm, mu } = q, { f, r, lips } = h, { S, i } = l, R = Math.min(f.ax, f.ay), mw = clamp(lips.f.ax / f.ax, 0.2, 0.55), grad: Fill['grad'] = [...at(f, -S * 0.7, 0.2), ...at(f, S * 0.8, 0.8)]
  if (!after) {
    if (much < 2) return
    const outer: number[] = [], n = 26
    for (let k = 0; k <= n; k++) { const a = lerp(82, 278, k / n), hang = Math.max(0, -Math.cos(a * TURN)), wave = 1 + 0.018 * Math.sin(k * 2.3); outer.push(...(rim(f, r, a, a, (1.015 + 0.17 * hang ** 1.6) * wave, 0) as [number, number])) }
    const cheek = lerp(ve, vm, 0.42), inner = place(f, [-0.93, ve + 0.02, -0.86, cheek, -0.66, lerp(cheek, vm, 0.55), -mw * 1.12, vm - 0.12, -mw * 0.5, vm - 0.17, mu, vm - 0.15, mw * 0.5, vm - 0.17, mw * 1.12, vm - 0.12, 0.66, lerp(cheek, vm, 0.55), 0.86, cheek, 0.93, ve + 0.02])
    e.fill({ paths: [path([...outer, ...curve(inner, false, 4)])], color: shade(c, 0.05), color2: shade(c, -0.12), grad, mat: Material.object, bulge: 0.5, part: e.part(), detail: 0.5, flow: { mode: 'flame', at: [at(f, 0, 1.4)[0], at(f, 0, -0.2)[1], at(f, 0, 1.5)[1]], force: 0.9 } })
    if (R > 30) for (let k = 0; k < 9; k++) { const a = lerp(100, 260, (k + 0.5) / 9) + 5 * (e.rnd() - 0.5), p = curve([...(rim(f, r, a, a, 0.8, 0) as [number, number]), ...(rim(f, r, lerp(a, 180, 0.1), a, 0.95, 0) as [number, number]), ...(rim(f, r, lerp(a, 180, 0.22), a, 1.06, 0) as [number, number])], false, 4); e.line({ pts: p, press: weigh(p, swell), width: clamp(R * 0.028, 1.6, 6), color: shade(c, k % 2 ? 0.07 : -0.11), role: 'detail', object: i }) }
    contour(e, outer, clamp(R * 0.03, 2, 7), e.look.contour(c, e.scene.night), i, false)
    return
  }
  // it lies along the upper lip, whatever that does
  const W = lips.f.ax, wide = clamp((R * 0.4) / W, 0.4, Math.max(1, (R * 0.27) / W)), { seam, gap } = lipLine(lips), lip = (u: number) => { const x = clamp(u, -1, 1); return (seam(x) + seam(-x)) / 2 - gap(x) }
  for (const s of [-S, S]) {
    const p = curve([[0.03, 0.11], [0.42, 0.115], [0.86, 0.07], [1.1, 0.0]].flatMap(([u, h]) => at(lips.f, s * u! * wide, lip(s * u!) - (h! * R) / W)), false, 5), form = ribbon(p, (t) => R * 0.082 * (0.55 + 0.45 * Math.sin(Math.PI * clamp(t * 1.4, 0, 1))) * (1 - 0.94 * ramp(t, 0.45, 1)))
    e.fill({ paths: [form], color: shade(c, s === S ? -0.04 : 0.07), color2: shade(c, s === S ? -0.14 : -0.06), grad, mat: Material.object, bulge: l.bulge, part: l.part, detail: 0.7, flow: { mode: 'contour', force: 0.9 } })
    if (R > 40) { const z = path(piece(p, 0.08, 0.8)); e.line({ pts: z, press: weigh(z, swell), width: clamp(R * 0.02, 1.5, 4.5), color: shade(c, -0.17), role: 'detail', object: i }) }
  }
}

/** Locks for light from the left, from the back to the front: angle from the crown (negative: the light side) and height between hairline 0 and silhouette 1, four times, then width and tone. */
const LOCKS: Record<Cut, number[][]> = {
  crop: [[-20, 0.8, 18, 0.88, 56, 0.8, 92, 0.3, 0.12, -0.02], [-23, 0.7, -44, 0.76, -68, 0.64, -92, 0.3, 0.1, 0.06], [-21, 0.42, 14, 0.52, 48, 0.4, 82, 0.05, 0.12, 0.05], [-23, 0.3, -42, 0.24, -62, 0.14, -84, 0.02, 0.075, 0.03], [-21, 0.12, 4, 0.02, 32, -0.06, 64, -0.05, 0.1, 0.03]],
  bob: [[-20, 0.8, 28, 0.86, 78, 0.74, 130, 0.5, 0.14, -0.03], [-23, 0.7, -56, 0.72, -92, 0.6, -132, 0.4, 0.13, 0.06], [-21, 0.42, 20, 0.42, 66, 0.34, 116, 0.12, 0.12, 0.04], [-23, 0.3, -46, 0.16, -78, 0.08, -118, 0.1, 0.09, 0.03], [-21, 0.12, 8, 0.02, 40, -0.04, 82, 0.0, 0.1, 0.01]],
  long: [[1, 0.8, 34, 0.86, 70, 0.72, 110, 0.5, 0.13, -0.04], [0, 0.8, -34, 0.86, -70, 0.72, -110, 0.5, 0.13, 0.05], [1, 0.36, 28, 0.36, 62, 0.22, 106, 0.08, 0.11, 0.02], [0, 0.36, -28, 0.36, -62, 0.22, -106, 0.08, 0.11, 0.08]],
  updo: [[-90, 0.3, -62, 0.7, -30, 0.86, 8, 0.96, 0.11, 0.06], [92, 0.25, 66, 0.62, 40, 0.82, 12, 0.96, 0.11, -0.04], [-76, 0.0, -50, 0.26, -22, 0.46, 10, 0.72, 0.1, 0.04], [80, 0.0, 58, 0.2, 36, 0.44, 12, 0.7, 0.1, 0.0], [-68, 0.02, -82, -0.1, -94, -0.35, -104, -0.1, 0.032, 0.05]],
  curls: [],
}
/** Hair for a sitter who came without. Everything follows the head it sits on; the parting is on the light side. */
function dressHair(e: Easel, q: Face, l: Sitter, c: RGB, cut: Cut, back: boolean, hatted = false, tail = 1.72) {
  const { h, ve, browTop } = q, { f, r } = h, { S, i } = l, R = Math.min(f.ax, f.ay), y = (v: number) => Math.min(v, browTop - 0.07), cosHalf = (a: number) => Math.cos((a * TURN) / 2)
  const light = shade(c, 0.05), dark = shade(c, -0.11), grad: Fill['grad'] = [...at(f, -S * 0.8, -0.9), ...at(f, S * 0.95, 0.15)]
  if (back) {
    if (cut === 'long') e.fill({ paths: [blob(f, [0, -1.02, 0.85, -0.7, 1.12, -0.1, 1.2, 0.5, 1.26, Math.min(1.05, tail * 0.66), 1.14, tail * 0.9, 0.6, tail, -0.6, tail, -1.14, tail * 0.9, -1.26, Math.min(1.05, tail * 0.66), -1.2, 0.5, -1.12, -0.1, -0.85, -0.7])], color: shade(c, -0.05), color2: shade(c, -0.15), grad: [...at(f, -S, 0), ...at(f, S, 0.6)], mat: Material.object, bulge: 0.45, detail: 0.45, flow: { mode: 'angle', at: [f.rot + Math.PI / 2], force: 0.85 } })
    if (cut === 'updo' && !hatted) { const [x, by] = at(f, S * 0.2, -1.2); e.fill({ paths: [ellipse(x, by, f.ax * 0.4, f.ay * 0.3, f.rot + S * 0.2, 28)], color: light, color2: dark, grad: [x - S * f.ax * 0.3, by - f.ay * 0.2, x + S * f.ax * 0.35, by + f.ay * 0.2], mat: Material.object, bulge: 0.8, detail: 0.5, flow: { mode: 'swirl', at: [x, by], force: 0.9 } }) }
    return
  }
  const end = { crop: 97, bob: 141, long: 113, updo: 95, curls: 119 }[cut]
  // hair stands off the skull, most of all beside the parting, and its silhouette dips where one lock ends and the next begins
  const parting = cut === 'long' ? S * 2 : -S * 22, lift = (a: number, w: number) => Math.exp(-(((a * S) / w) ** 2)), locks = (a: number, n: number) => 0.028 * (Math.abs(Math.sin((a - parting) * TURN * n)) ** 0.7 - 0.6)
  const out = (a: number) => hatted ? 1.02 + 0.05 * ramp(Math.abs(a), 60, 100) : ({
    crop: 1.05 + 0.15 * cosHalf(a) ** 3 + 0.05 * lift(a - S * 14, 34) + 0.03 * Math.sin(a * TURN) * S + locks(a, 2.6) * cosHalf(a) - 0.04 * lift(a - parting, 7),
    bob: 1.11 + 0.1 * cosHalf(a) ** 2 + 0.11 * Math.exp(-(((Math.abs(a) - 106) / 32) ** 2)) - 0.16 * ramp(Math.abs(a), 124, 141) + locks(a, 2.1) - 0.035 * lift(a - parting, 7),
    long: 1.08 + 0.12 * cosHalf(a) ** 2 + 0.07 * ramp(Math.abs(a), 50, 90) - 0.165 * ramp(Math.abs(a), 84, 113) + locks(a, 2.2) * cosHalf(a) - 0.04 * lift(a - parting, 8),
    updo: 1.05 + 0.14 * cosHalf(a) ** 3 + locks(a, 2.4) * cosHalf(a),
    curls: (1.17 + 0.07 * Math.abs(Math.sin((a + 7) * TURN * 4.6)) ** 0.8 + 0.06 * cosHalf(a)) * (1 - 0.13 * ramp(Math.abs(a), 104, 119)),
  })[cut]
  const line = [...flip({
    crop: [0.98, ve + 0.02, 0.92, ve - 0.14, 0.86, y(-0.42), 0.64, y(-0.58), 0.22, y(-0.68), -0.14, y(-0.76), -0.38, y(-0.85), -0.56, y(-0.75), -0.79, y(-0.5), -0.9, ve - 0.16, -0.975, ve + 0.02],
    bob: [0.68, 0.76, 0.84, 0.46, 0.885, 0.12, 0.86, -0.2, 0.74, y(-0.46), 0.42, y(-0.66), 0, y(-0.8), -0.24, y(-0.9), -0.44, y(-0.78), -0.74, y(-0.46), -0.87, -0.18, -0.89, 0.12, -0.84, 0.46, -0.68, 0.76],
    long: [0.9, 0.42, 0.92, 0.14, 0.89, -0.16, 0.8, y(-0.42), 0.48, y(-0.68), 0.12, y(-0.88), 0, y(-0.95), -0.14, y(-0.87), -0.5, y(-0.68), -0.8, y(-0.42), -0.89, -0.16, -0.92, 0.14, -0.9, 0.42],
    updo: [0.965, ve, 0.91, -0.2, 0.82, y(-0.48), 0.52, y(-0.72), 0.08, y(-0.8), -0.34, y(-0.79), -0.64, y(-0.67), -0.85, y(-0.44), -0.92, -0.2, -0.965, ve],
    curls: [0.86, 0.48, 0.95, 0.24, 0.87, 0.02, 0.92, -0.2, 0.78, y(-0.4), 0.66, y(-0.56), 0.4, y(-0.58), 0.18, y(-0.66), -0.1, y(-0.62), -0.34, y(-0.66), -0.58, y(-0.56), -0.76, y(-0.42), -0.91, -0.2, -0.87, 0.02, -0.95, 0.24, -0.86, 0.48],
  }[cut], S)]
  // the hair always reaches the edge of the skull
  for (let k = 0; k < line.length; k += 2) { const u = line[k]!, v = line[k + 1]!, j = Math.round((Math.atan2(u, -v) / (Math.PI * 2)) * RAYS + RAYS) % RAYS, m = Math.min(1, (r[j]! * 0.955) / Math.max(0.01, Math.hypot(u, v))); line[k] = u * m; line[k + 1] = v * m }
  const open = radii(place(f, [...line, -1, 1.2, 1, 1.2]), f), steps = cut === 'curls' ? 60 : 30
  const at2 = (a: number, k: number): [number, number] => { const j = ((((a / 360) * RAYS) % RAYS) + RAYS) % RAYS, b = Math.floor(j), u = j - b, m = (z: Float32Array) => lerp(z[b]!, z[(b + 1) % RAYS]!, u), R1 = lerp(Math.min(m(open), m(r) * out(a)), m(r) * out(a), k); return at(f, Math.sin(a * TURN) * R1, -Math.cos(a * TURN) * R1) }
  const outer: number[] = []; for (let k = 0; k <= steps; k++) { const a = lerp(-end, end, k / steps); outer.push(...at2(a, 1)) }
  const part = e.part(), strand: Flow = cut === 'updo' ? { mode: 'flame', at: [...at(f, S * 0.15, 0), at(f, 0, -1.3)[1]], force: 0.8 } : { mode: 'contour', force: 0.8 }
  e.fill({ paths: [path([...outer, ...sweep(f, line, 4)])], color: light, color2: dark, grad, mat: Material.object, bulge: 0.55, part, detail: 0.5, flow: strand })
  const lay = (a0: number, a1: number, k0: number, k1: number, w: number, tone: RGB) => { const p: number[] = []; for (let k = 0; k <= 9; k++) p.push(...at2(lerp(a0, a1, k / 9), lerp(k0, k1, k / 9))); e.fill({ paths: [ribbon(p, (t) => R * w * Math.sin(Math.PI * clamp(t * 0.92 + 0.04, 0, 1)) ** 0.8)], color: tone, mat: Material.object, bulge: 0.55, part, detail: 0.6, flow: { mode: 'contour', force: 0.8 } }) }
  // long hair falls on in front of the shoulders, two strands on each side
  if (cut === 'long' && R > 14 && tail > 0.9) for (const s of [S, -S]) for (const [u0, v0, u1, v1, u2, v2, u3, v3, w, d] of [[1.02, -0.2, 1.13, 0.35, 1.15, lerp(0.45, tail, 0.4), 1.02, tail * 0.95, 0.15, -0.03], [0.95, -0.02, 1.0, 0.42, 0.98, lerp(0.42, tail, 0.36), 0.86, Math.min(tail * 0.82, 1.4), 0.1, 0.03]] as const) {
    const p = sweep(f, [s * u0, v0, s * u1, v1, s * u2, v2, s * u3, v3], 7), n = p.length
    e.fill({ paths: [ribbon(p, (t) => R * w * ramp(t, -0.2, 0.35) * (1 - 0.9 * ramp(t, 0.55, 1)))], color: shade(c, d + (s === S ? -0.05 : 0.05)), color2: shade(c, d - (s === S ? 0.13 : 0.06)), grad: [p[0]!, p[1]!, p[n - 2]!, p[n - 1]!], mat: Material.object, bulge: 0.55, part: e.part(), detail: 0.55, flow: { mode: 'contour', force: 0.9 } })
    if (R > 40) { const q = path(piece(p, 0.12, 0.9)); e.line({ pts: q, press: weigh(q, swell), width: clamp(R * 0.018, 1.5, 4.5), color: shade(c, d - 0.18), role: 'detail', object: i }) }
  }
  if (hatted) return
  if (cut === 'curls') {
    // three rows of curls, from the silhouette to the forehead: each a round lock whose end turns out from under it
    const curl = (x: number, cy: number, w: number, a: number, d: number) => { const g = frame(x, cy, w * d, w, a * TURN); return blob(g, [-0.2, -1, 0.55, -0.86, 1, -0.2, 0.86, 0.5, 0.36, 0.96, 1.02, 1.32, 0.1, 1.42, -0.62, 1, -1, 0.2, -0.86, -0.62], 3) }
    const rows = R > 26 ? [[13, 0.86, 0.17, 108], [10, 0.42, 0.145, 97], [8, 0.04, 0.1, 84]] : [[9, 0.6, 0.2, 100]]
    rows.forEach(([n, k0, w0, reach], row) => {
      const all = Array.from({ length: n! }, (_, j) => { const a = lerp(-reach!, reach!, j / (n! - 1)) + 8 * (e.rnd() - 0.5), [x, cy] = at2(a, k0! + 0.12 * (e.rnd() - 0.5)); return { a, x, cy, w: R * w0! * (0.85 + 0.35 * e.rnd()) } })
      for (const odd of [0, 1]) e.fill({ paths: all.filter((_, j) => j % 2 === odd).map((q) => curl(q.x, q.cy, q.w, q.a, q.a * S > 0 ? 1 : -1)), color: shade(c, 0.07 + 0.02 * row - 0.05 * odd), color2: shade(c, -0.12 - 0.04 * odd), grad, mat: Material.object, bulge: 0.7, part: e.part(), detail: 0.6, flow: { mode: 'contour', force: 0.9 } })
      if (R > 60 && row < 2) for (const q of all) { const g = frame(q.x, q.cy, q.w * (q.a * S > 0 ? 1 : -1), q.w, q.a * TURN), pts = sweep(g, [0.62, -0.42, -0.1, -0.68, -0.62, -0.1, -0.3, 0.42, 0.22, 0.3, 0.2, -0.12], 3); e.line({ pts, press: weigh(pts, swell), width: clamp(R * 0.016, 1.4, 4), color: shade(c, -0.2), role: 'detail', object: i }) }
    })
    return
  }
  // the dark that opens beside the temple, then lock over lock: they rise at the parting, turn over and fall, the last ones across the temples
  if (R < 9) return lay(parting + S * 6, S * 62, 0.72, 0.6, 0.075, shade(c, 0.1))
  lay(S * 36, S * (end - 6), 0.3, 0.35, 0.06, shade(c, -0.17))
  for (const [a0, k0, a1, k1, a2, k2, a3, k3, w, d] of LOCKS[cut]) {
    const p = curve([...at2(S * a0!, k0!), ...at2(S * a1!, k1!), ...at2(S * a2!, k2!), ...at2(S * a3!, k3!)], false, 7), n = p.length, form = ribbon(p, (t) => R * w! * ramp(t, -0.12, 0.3) * (0.3 + 0.7 * Math.sin(Math.PI * clamp(t * 0.86 + 0.06, 0, 1)) ** 0.7) * (1 - 0.93 * ramp(t, 0.6, 1)))
    e.fill({ paths: [form], color: shade(c, d! + 0.05), color2: shade(c, d! - 0.1), grad: [p[(n >> 3) * 2]!, p[(n >> 3) * 2 + 1]!, p[n - 2]!, p[n - 1]!], mat: Material.object, bulge: 0.6, part: R > 40 ? e.part() : part, detail: 0.55, flow: { mode: 'contour', force: 0.9 } })
    // the shadow each lock throws on the one below
    if (R > 40) { const edge: number[] = []; for (let k = 0; k <= 12; k++) { const t = k / 12, a = t * 3, j = Math.min(2, Math.floor(a)), u = a - j, q = [a0!, k0!, a1!, k1!, a2!, k2!, a3!, k3!]; edge.push(...at2(S * lerp(q[j * 2]!, q[j * 2 + 2]!, u), lerp(q[j * 2 + 1]!, q[j * 2 + 3]!, u) - (w! * 2.2 * Math.sin(Math.PI * clamp(t * 0.9 + 0.05, 0, 1))))) } const pts = path(edge); e.line({ pts, press: weigh(pts, swell), width: clamp(R * 0.02, 1.6, 5), color: shade(c, d! - 0.2), role: 'detail', object: i }) }
  }
}

/** Hair the visitor drew: every sweep or zigzag becomes a mass with its own silhouette, single hairs stay single. */
function drawnHair(e: Easel, h: Head, l: Sitter, list: CleanStroke[], c: RGB) {
  const { f, r } = h, R = Math.min(f.ax, f.ay), masses: Path[] = [], S = l.S
  const kinds = list.map((s) => {
    let a = 0, lo = 0, hi = 0, prev = 0, near = 1e9, far = 0, sum = 0
    const p = s.pts, n = p.length / 2
    for (let k = 0; k < n; k++) { const [u, v] = into(f, p[k * 2]!, p[k * 2 + 1]!), b = Math.atan2(u, -v) / TURN, m = Math.hypot(u, v); if (k) { let d = b - prev; if (d > 180) d -= 360; if (d < -180) d += 360; a += d } else a = b; prev = b; if (!k) lo = hi = a; lo = Math.min(lo, a); hi = Math.max(hi, a); near = Math.min(near, m); far = Math.max(far, m); sum += m }
    // a lock hangs beside the face, or swings away from it; one hair only leaves the head; anything else is a mass
    const ends = [0, n - 1].map((k) => into(f, p[k * 2]!, p[k * 2 + 1]!)), loose = !s.closed && length(p) < Math.hypot(ends[0]![0] - ends[1]![0], ends[0]![1] - ends[1]![1]) * R * 1.7, low = Math.max(ends[0]![1], ends[1]![1])
    // a long line down the inside of the face is the edge of a curtain of hair
    const drapes = !s.closed && s.box.h > f.ay * 0.9 && sum / n < 0.95 && Math.min(ends[0]![1], ends[1]![1]) < -0.3 && hi - lo > 60
    // an arch over the whole head falls on both sides of it
    const arch = !s.closed && ends[0]![0] * ends[1]![0] < 0 && hi - lo > 150 && far > 1.05
    const hangs = !s.closed && !drapes && !arch && ((s.box.h > s.box.w * 1.3 && s.box.y + s.box.h > f.y + f.ay * 0.2) || (loose && low > -0.1 && far > 1.35 && far - near > 0.35))
    const single = !s.closed && !hangs && !arch && (hi - lo <= 26 || (loose && far - near > (hi - lo) * TURN * 0.8))
    return { s, a, hangs, single, arch, far, inner: sum / n < 1.02 }
  }), masks = kinds.filter((k) => !k.hangs && !k.single), fringe = masks.some((k) => k.inner)
  // locks that only frame the face, and single hairs, need a head of hair to grow from, and long hair a hairline
  if (e.scene.imagination > 0.3 && (!crowned(f, r, masks.map((k) => k.s)) || (!fringe && kinds.some((k) => k.arch || k.hangs)))) dressHair(e, survey(h, e.scene.imagination), l, c, 'long', false, false, 0)
  for (const { s, a, hangs, single, far, inner } of kinds) {
    const p = s.pts, n = p.length / 2
    if (hangs) { const up = p[1]! < p[p.length - 1]!, q = up ? p : path(Array.from({ length: n }, (_, k) => [p[(n - 1 - k) * 2]!, p[(n - 1 - k) * 2 + 1]!]).flat()); const thick = R * (Math.abs(into(f, ...mid(s))[0]) < 0.66 && far < 1.2 ? 0.4 : 1); e.fill({ paths: [ribbon(thinned(q, 14), along([0.13, 0.2, 0.2, 0.15, 0.02].map((v) => v * thick)))], color: shade(c, 0.04), color2: shade(c, -0.12), grad: [s.box.x + (S > 0 ? 0 : s.box.w), 0, s.box.x + (S > 0 ? s.box.w : 0), 0], mat: Material.object, bulge: 0.7, detail: 0.6, flow: { mode: 'contour', force: 0.8 } }) }
    // a fringe is the edge of the hair: the hair itself lies over the crown above it
    else if (!single) masses.push(s.closed ? p : path([...p, ...rim(f, r, a, into0(f, p), inner ? 1.09 : 0.9, 16)]))
    else e.fill({ paths: [ribbon(p, (t) => R * 0.035 * (1 - 0.8 * t))], color: c, mat: Material.object, bulge: 0.6, detail: 0.9, flow: { mode: 'contour' } })
  }
  if (masses.length) e.fill({ paths: masses.map(turnRight), color: shade(c, 0.04), color2: shade(c, -0.1), grad: [...at(f, -S * 0.8, -1), ...at(f, S, 0.2)], mat: Material.object, bulge: 0.55, detail: 0.55, flow: { mode: 'contour', force: 0.6 } })
  // one hair is a line; the edge of a mass is a contour like all the others
  const edge = e.look.contour(c, e.scene.night)
  for (const { s, single } of kinds) e.line({ pts: s.pts, from: s.raw, press: s.press, width: clamp(R * 0.04, 2.5, 9) * (single ? 1 : 0.85), color: single ? shade(c, -0.15) : edge, role: single ? 'ink' : 'contour', object: l.i })
}
export const thinned = (p: ArrayLike<number>, want: number) => curve(thin(p, want), false, 3)
/** Does this hair cover the top of the head? A line that only follows the skull does not. */
const crowned = (f: Frame, r: Float32Array, list: CleanStroke[]) => { const hit = new Set<number>(); for (const s of list) for (let k = 0; k < s.pts.length; k += 2) { const [u, v] = into(f, s.pts[k]!, s.pts[k + 1]!), a = Math.atan2(u, -v) / TURN; if (Math.abs(a) >= 50) continue; const d = Math.hypot(u, v) / (r[(Math.round((a / 360) * RAYS) + RAYS) % RAYS] || 1); if (d > 1.08 || (d > 0.6 && d < 0.93)) hit.add(Math.round(a / 10)) } return hit.size >= 5 && [...hit].some((k) => k < -1) && [...hit].some((k) => k > 1) }
const into0 = (f: Frame, p: Path) => { const [u, v] = into(f, p[0]!, p[1]!); return Math.atan2(u, -v) / TURN }
/** Contours of one mass must wind the same way, or their overlap would open a hole. */
export const turnRight = (p: Path): Path => { let a = 0; for (let i = 0; i < p.length; i += 2) { const j = (i + 2) % p.length; a += p[i]! * p[j + 1]! - p[j]! * p[i + 1]! } if (a >= 0) return p; const q: number[] = []; for (let i = p.length - 2; i >= 0; i -= 2) q.push(p[i]!, p[i + 1]!); return path(q) }

/** Leftmost and rightmost x of a closed outline at height y. */
export function spanAt(p: ArrayLike<number>, y: number): [number, number] | null {
  let a = Infinity, b = -Infinity
  for (let i = 0; i < p.length; i += 2) { const j = (i + 2) % p.length, y0 = p[i + 1]!, y1 = p[j + 1]!; if ((y0 - y) * (y1 - y) <= 0 && y0 !== y1) { const x = p[i]! + ((p[j]! - p[i]!) * (y - y0)) / (y1 - y0); a = Math.min(a, x); b = Math.max(b, x) } }
  return b > a ? [a, b] : null
}

type Hat = '' | 'straw' | 'bowler' | 'beret' | 'cap' | 'scarf'
/** Where a hat goes: its rim (v = -0.4 in its own frame) lies on the forehead over the brows and is as wide as the head is there. */
function seat({ f, r }: Head, brow: number, hat: Hat): Frame {
  if (hat === 'scarf') return f
  const v = clamp(brow - 0.2, -0.76, -0.4), ay = Math.min(f.ay, f.ax * (hat === 'beret' ? 0.98 : 1.18)); let w = 0
  for (let k = 0; k < RAYS; k++) { const a = (k / RAYS) * Math.PI * 2, y = -Math.cos(a) * r[k]!; if (Math.abs(y - v) < 0.12) w = Math.max(w, Math.abs(Math.sin(a) * r[k]!)) }
  return frame(...at(f, 0, v + (0.4 * ay) / f.ay), f.ax * clamp((w || 0.92) / 0.92, 0.72, 1.1), ay, f.rot)
}
/** A hat nobody drew. f: see seat. */
function crown(e: Easel, f: Frame, l: Pick<Sitter, 'S' | 't' | 'i' | 'part' | 'bulge'>, hat: Hat, band: RGB, coat: RGB, head?: Head) {
  const { S, t, i } = l, R = Math.min(f.ax, f.ay), c = hat === 'straw' ? mix(e.role('sand'), e.role('petal'), 0.2) : hat === 'scarf' ? band : hat === 'bowler' ? mix(e.role('trunk'), e.role('pupil'), 0.5) : mix(coat, e.role('trunk'), 0.35), line = e.look.contour(c, e.scene.night)
  const cloth = (uv: number[], to: number, from = 0.06, bulge = 0.7, flow: Flow = { mode: 'contour', force: 0.7 }, col = c) => e.fill({ paths: [blob(f, flip(uv, S), 4)], color: shade(col, from), color2: shade(col, to), grad: [...at(f, -S * 0.6, -1.1), ...at(f, S * 0.95, -0.5)], mat: hat === 'bowler' ? Material.object : Material.cloth, bulge, detail: R > 30 ? 0.6 : 0.9, flow })
  const ink = (uv: number[], k = 1) => { const p = sweep(f, flip(uv, S), 4); e.line({ pts: p, press: weigh(p, swell), width: clamp(R * 0.05, 1.7, 6) * k, color: line, object: i }) }
  // its shadow on the forehead, no wider than the head
  const inside = (p: number[]) => { if (head) for (let k = 0; k < p.length; k += 2) { const [u, v] = into(head.f, p[k]!, p[k + 1]!), m = Math.min(1, (0.97 * head.r[Math.round((Math.atan2(u, -v) / (Math.PI * 2)) * RAYS + RAYS) % RAYS]!) / Math.max(0.01, Math.hypot(u, v))), [x, y] = at(head.f, u * m, v * m); p[k] = x; p[k + 1] = y } return p }
  if (hat !== 'scarf' && R > 12) e.fill({ paths: [curve(inside(place(f, hat === 'beret' ? [-0.95, -0.45, -0.5, -0.62, 0, -0.68, 0.5, -0.62, 0.95, -0.45, 0.93, -0.29, 0.48, -0.44, 0, -0.5, -0.48, -0.44, -0.93, -0.29] : [-0.92, -0.5, -0.46, -0.42, 0, -0.4, 0.46, -0.42, 0.92, -0.5, 0.9, -0.27, 0.46, -0.21, 0, -0.18, -0.46, -0.21, -0.9, -0.27])), true, 4)], color: mix(t.half, t.dark, 0.75), color2: t.half, grad: [...at(f, 0, -0.42), ...at(f, 0, -0.16)], mat: Material.skin, part: l.part, bulge: l.bulge, detail: 0.8 })
  if (hat === 'straw' || hat === 'bowler') {
    const w = hat === 'straw' ? 1.66 : 1.3, top = hat === 'straw' ? -1.3 : -1.42
    cloth([-w, -0.4, -1.0, -0.6, 0, -0.68, 1.0, -0.6, w, -0.4, 0.9, -0.31, 0, -0.27, -0.9, -0.31], -0.12, 0.06, 0.4, { mode: 'angle', at: [f.rot], force: 0.8 })
    cloth(hat === 'straw' ? [-0.88, -0.48, -0.8, -1.04, -0.42, top, 0.42, top, 0.8, -1.04, 0.88, -0.48, 0, -0.4] : [-0.92, -0.5, -0.9, -1.05, -0.5, -1.36, 0, top, 0.5, -1.36, 0.9, -1.05, 0.92, -0.5, 0, -0.42], -0.15, 0.09)
    cloth([-0.9, -0.46, -0.87, -0.68, 0, -0.58, 0.87, -0.68, 0.9, -0.46, 0, -0.36], -0.12, 0.02, 0.5, { mode: 'angle', at: [f.rot] }, hat === 'straw' ? band : mix(c, line, 0.6))
    return ink([-w, -0.39, -0.9, -0.3, 0, -0.26, 0.9, -0.3, w, -0.39])
  }
  if (hat === 'beret') { cloth([-1.02, -0.4, -1.12, -0.8, -0.8, -1.2, 0, -1.36, 0.8, -1.3, 1.34, -0.98, 1.24, -0.62, 0.98, -0.42, 0.5, -0.6, 0, -0.66, -0.5, -0.6], -0.15, 0.08); cloth([-1.0, -0.36, -0.52, -0.56, 0, -0.62, 0.52, -0.56, 1.0, -0.36, 0.98, -0.5, 0.5, -0.7, 0, -0.76, -0.5, -0.7, -0.99, -0.5], -0.2, -0.1, 0.4, { mode: 'angle', at: [f.rot] }); return ink([0.98, -0.42, 1.24, -0.62, 1.34, -0.98, 0.8, -1.3]) }
  if (hat === 'cap') { cloth([-1.04, -0.4, -1.12, -0.8, -0.7, -1.2, 0, -1.3, 0.7, -1.2, 1.14, -0.8, 1.04, -0.4, 0.5, -0.54, 0, -0.58, -0.5, -0.54], -0.15, 0.08); cloth([-0.84, -0.5, 0, -0.6, 0.84, -0.5, 0.74, -0.26, 0, -0.16, -0.74, -0.26], -0.22, -0.1, 0.5, { mode: 'angle', at: [f.rot] }); return ink([-0.8, -0.36, -0.7, -0.25, 0, -0.15, 0.7, -0.25, 0.8, -0.36]) }
  // a kerchief tied under the chin
  const outer = blob(f, [0, -1.17, 0.62, -1.06, 1.05, -0.62, 1.17, 0, 1.08, 0.5, 0.72, 0.98, 0.2, 1.2, -0.2, 1.2, -0.72, 0.98, -1.08, 0.5, -1.17, 0, -1.05, -0.62, -0.62, -1.06], 4), inner = blob(f, [0, -0.7, 0.46, -0.6, 0.78, -0.24, 0.84, 0.2, 0.7, 0.6, 0.36, 0.9, 0, 1.0, -0.36, 0.9, -0.7, 0.6, -0.84, 0.2, -0.78, -0.24, -0.46, -0.6], 4)
  for (const s of [-S, S]) e.fill({ paths: [blob(f, [s * 0.02, 1.08, s * 0.24, 1.14, s * 0.42, 1.46, s * 0.3, 1.66, s * 0.08, 1.36], 4)], color: shade(c, s === S ? -0.1 : 0.04), mat: Material.cloth, bulge: 0.6, detail: 0.8 })
  e.fill({ paths: [outer, inner], evenOdd: true, color: shade(c, 0.07), color2: shade(c, -0.15), grad: [...at(f, -S * 0.7, -0.8), ...at(f, S, 0.3)], mat: Material.cloth, bulge: 0.55, detail: 0.55, flow: { mode: 'contour', force: 0.8 } })
  e.fill({ paths: [ellipse(...at(f, 0, 1.12), f.ax * 0.13, f.ay * 0.1, 0, 14)], color: shade(c, -0.04), mat: Material.cloth, bulge: 0.9, detail: 0.9 })
  if (R > 22) for (const uv of [[-0.3, -1.05, -0.66, -0.78, -0.9, -0.3], [0.2, -1.08, 0.62, -0.84, 0.95, -0.3, 1.0, 0.2]]) { const p = sweep(f, flip(uv, S), 4); e.line({ pts: p, press: weigh(p, swell), width: clamp(R * 0.035, 1.6, 5), color: shade(c, -0.18), role: 'detail', object: i }) }
  for (const p of [outer, inner]) contour(e, p, clamp(R * 0.045, 1.8, 6.5), line, i)
}

/** Long hair falls in front of the shoulders too. */
function locks(e: Easel, q: Face, l: Sitter, c: RGB, tail: number) {
  const { f, r } = q.h, { S, i } = l, R = Math.min(f.ax, f.ay)
  for (const s of [-S, S]) {
    const [x, y] = into(f, ...rim(f, r, s * 82, s * 82, 1, 0) as [number, number]), col = shade(c, s === S ? -0.07 : 0.03)
    const p = sweep(f, [x, y, s * 1.08, lerp(y, tail, 0.3), s * 1.13, lerp(y, tail, 0.62), s * 0.98, tail], 5), form = ribbon(p, along([0.12, 0.19, 0.21, 0.15, 0.02].map((v) => v * R)))
    e.fill({ paths: [form], color: shade(col, 0.05), color2: shade(col, -0.11), grad: [...at(f, 1.1 * s - S * 0.2, 0), ...at(f, 1.1 * s + S * 0.2, 0)], mat: Material.object, bulge: 0.7, detail: 0.55, flow: { mode: 'contour', force: 0.9 } })
    if (R > 20) { const k = sweep(f, [x + s * 0.02, y + 0.1, s * 1.1, lerp(y, tail, 0.34), s * 1.15, lerp(y, tail, 0.64), s * 1.02, tail * 0.95], 5); e.line({ pts: k, press: weigh(k, swell), width: clamp(R * 0.035, 1.6, 6), color: shade(col, -0.14), role: 'detail', object: i }) }
  }
}

/** The visitor's hat, set on the head: one that floats is pulled down until it sits. */
function drawnHat(e: Easel, h: Head, l: Sitter, given: CleanStroke[], c: RGB) {
  const { f, r } = h, { S, t, i } = l, R = Math.min(f.ax, f.ay), at0 = box(given.flatMap((s) => Array.from(s.pts))), sit = at(f, 0, -0.7)[1] - at0.y - at0.h, drop = clamp(sit, 0, R * 0.7) * ramp(e.scene.imagination, 0, 0.4)
  const down = (p: Path) => (drop ? p.map((v, k) => (k % 2 ? v + drop : v)) : p), list = given.map((s) => ({ ...s, pts: down(s.pts), box: { ...s.box, y: s.box.y + drop } })), all = { ...at0, y: at0.y + drop }, foot = all.y + all.h
  // the brim shades the forehead, no wider than the head
  const dark: number[] = []
  for (let k = 0; k <= 8; k++) dark.push(lerp(-1, 1, k / 8), 0); for (let k = 8; k >= 0; k--) dark.push(lerp(-1, 1, k / 8), 1)
  const shadow = dark.map((_, k) => { const u = dark[k & ~1]!, low = dark[(k & ~1) + 1]!, x = clamp(all.x + all.w / 2 + u * all.w * 0.46, f.x - f.ax * 1.4, f.x + f.ax * 1.4), y = foot + (low ? R * (0.19 - 0.05 * u * u) : -R * 0.1), [a, b] = into(f, x, y), m = Math.min(1, (0.97 * r[Math.round((Math.atan2(a, -b) / (Math.PI * 2)) * RAYS + RAYS) % RAYS]!) / Math.max(0.01, Math.hypot(a, b))); return at(f, a * m, b * m)[k % 2]! })
  plane(e, l, [path(shadow)], t.dark, { to: mix(t.half, t.dark, 0.4), grad: [0, foot, 0, foot + R * 0.2], flow: { mode: 'angle', at: [f.rot], force: 0.7 } })
  e.fill({ paths: list.map((s) => turnRight(s.pts)), color: shade(c, 0.05), color2: shade(c, -0.12), grad: [all.x + (S > 0 ? 0 : all.w), all.y, all.x + (S > 0 ? all.w : 0), foot], mat: Material.cloth, bulge: 0.5, detail: 0.5, flow: { mode: 'contour', force: 0.6 } })
  const big = [...list].sort((p, q) => q.box.w * q.box.h - p.box.w * p.box.h)[0]!, y1 = foot - all.h * 0.2, y0 = foot - all.h * 0.4, s0 = spanAt(big.pts, y0), s1 = spanAt(big.pts, y1)
  if (s0 && s1 && all.h > R * 0.3) e.fill({ paths: [path([s0[0] + 1, y0, s0[1] - 1, y0, s1[1] - 1, y1, s1[0] + 1, y1])], color: mix(c, t.line, 0.6), mat: Material.cloth, detail: 0.8, flow: { mode: 'angle', at: [f.rot] } })
  // a brim drawn as a mere line gets its thickness
  if (s1 && all.w > (s1[1] - s1[0]) * 1.1 && e.scene.imagination > 0.15) {
    const x0 = Math.min(all.x, s1[0] - (all.x + all.w - s1[1]) * 0.7), x1 = Math.max(all.x + all.w, s1[1] + (s1[0] - all.x) * 0.7), m = (x0 + x1) / 2, d = R * 0.085, brim = curve([x0, foot - d * 0.2, lerp(x0, m, 0.5), foot - d * 0.9, m, foot - d * 0.7, lerp(m, x1, 0.5), foot - d * 0.9, x1, foot - d * 0.2, lerp(m, x1, 0.5), foot + d * 0.75, m, foot + d * 1.05, lerp(x0, m, 0.5), foot + d * 0.75], true, 5)
    e.fill({ paths: [brim], color: shade(c, 0.07), color2: shade(c, -0.12), grad: [m - (S * (x1 - x0)) / 2, foot, m + (S * (x1 - x0)) / 2, foot], mat: Material.cloth, bulge: 0.6, detail: 0.7, flow: { mode: 'angle', at: [f.rot], force: 0.8 } }); contour(e, brim, clamp(R * 0.026, 2, 6), e.look.contour(c, e.scene.night), i)
  }
  for (const s of list) e.line({ pts: s.pts, from: s.raw, press: s.press, closed: s.closed, width: clamp(R * 0.032, 2.4, 7), color: e.look.contour(c, e.scene.night), object: i })
}

/* ------------------------------------------------------------------ neck, shoulders, clothes */

/** Neck and shoulders that could carry this head. Frame: origin at the chin, unit = the height of the head. */
function paintBust(e: Easel, q: Face, l: Sitter, wear: number, coatC: RGB, alt: RGB, accent: RGB) {
  const { f } = q.h, { t, S, i } = l, H = lerp(f.ay, Math.sqrt(f.ax * f.ay), 0.5) * 2, [cx, cy] = at(f, 0, 1), px = cx + Math.sin(f.rot) * H * 0.12
  const g = frame(px, cy, H, H, 0), nk = Math.min(Math.min(f.ax, f.ay * 0.9) * 0.5, ...[134, 226].map((a) => { const i = Math.round((a / 360) * RAYS); return Math.abs(Math.sin(a * TURN)) * q.h.r[i]! * f.ax * 0.86 })) / H, lx = -S * 0.035, linen = mix(e.role('eyeWhite'), e.role('clothAlt'), 0.25), cloth = wear === 4 ? linen : coatC
  const deep = (810 - cy) / H, line = e.look.contour(coatC, e.scene.night), broad = 1 + lx * S
  // the body turns a little toward the light: near shoulder wide, far one foreshortened
  const X = (x: number) => lx + x * (x * S > 0 ? 0.93 * broad : 1.03)
  const coat = blob(g, [X(-1.3), 4, X(-1.16), 1.7, X(-1.09), 0.95, X(-1.01), 0.55, X(-0.85), 0.36, X(-0.6), 0.25, X(-0.34), 0.17, -nk * 1.2, 0.05, 0, 0.13, nk * 1.2, 0.05, X(0.34), 0.17, X(0.6), 0.26, X(0.85), 0.375, X(1.01), 0.57, X(1.09), 0.95, X(1.16), 1.7, X(1.3), 4], 6)
  const part = e.part(), cut = (paths: Path[], color: RGB, o: { to?: RGB; grad?: Fill['grad']; flow?: Flow; bulge?: number; part?: number; detail?: number } = {}) => e.fill({ paths, color, color2: o.to, grad: o.grad, mat: Material.cloth, bulge: o.bulge ?? 0.4, part: o.part ?? part, detail: o.detail ?? 0.45, flow: o.flow })
  cut([coat], shade(cloth, 0.05), { to: shade(cloth, -0.1), grad: [...at(g, -S * 0.8, 0.1), ...at(g, S * 0.95, 0.7)], flow: { mode: 'flame', at: [px, cy + H * 1.6, cy - H * 0.3], force: 0.7 }, detail: 0.3 })
  cut([ellipse(px, cy + H * 0.05, H * nk * 1.42, H * 0.12, 0, 26)], shade(cloth, -0.17), { part: e.part(), bulge: 0 })
  // neck: a column, darker under the jaw
  const jaw = (a: number, k: number) => rim(f, q.h.r, a, a, k, 0) as [number, number], [jl, jr] = [into(g, ...jaw(226, 0.93)), into(g, ...jaw(134, 0.93))]
  const throat = [lerp(jl[0], -nk, 0.7), jl[1], -nk * 0.96, 0.0, -nk * 1.04, 0.09, -nk * 1.5, 0.17, -nk * 0.7, 0.3, 0, 0.4, nk * 0.7, 0.3, nk * 1.5, 0.17, nk * 1.04, 0.09, nk * 0.96, 0.0, lerp(jr[0], nk, 0.7), jr[1]]
  const np = e.part(), skin = (paths: Path[], color: RGB, to?: RGB, grad?: Fill['grad'], detail = 0.55) => e.fill({ paths, color, color2: to, grad, mat: Material.skin, bulge: 0.5, part: np, detail, flow: { mode: 'angle', at: [Math.PI / 2 - S * 0.12], force: 0.8 } })
  skin([blob(g, throat)], mix(t.light, t.base, 0.5), mix(t.half, t.dark, 0.7), [...at(g, -S * nk * 0.8, 0.1), ...at(g, S * nk, 0.12)])
  const under = rim(f, q.h.r, 232, 128, 1, 12), fall = rim(f, q.h.r, 128, 232, 1, 12).map((v, k) => (k % 2 ? v + H * 0.085 * (1 - Math.abs(k / 25 - 0.5) * 0.7) : lerp(px + S * H * 0.03, v, 0.72)))
  skin([path([...under, ...fall])], mix(t.dark, t.half, 0.25), mix(t.dark, t.half, 0.6), [0, cy - H * 0.05, 0, cy + H * 0.1])
  skin([ribbon(sweep(g, [S * nk * 0.86, 0.02, S * nk * 0.6, 0.12, S * nk * 0.16, 0.24]), (k) => H * 0.012 * Math.sin(Math.PI * clamp(k * 0.9 + 0.05, 0, 1)))], mix(t.half, t.dark, 0.5), undefined, undefined, 0.8)
  // folds run from where the cloth hangs to where it bends
  const fold = (uv: number[], w: number, tone: number) => cut([ribbon(sweep(g, uv), (k) => H * w * Math.sin(Math.PI * clamp(k * 0.94 + 0.03, 0, 1)))], shade(cloth, tone), { detail: 0.55 })
  fold([X(S * 0.42), 0.3, X(S * 0.62), 0.55, X(S * 0.66), 1.0], 0.04, -0.17); fold([X(S * 0.88), 0.45, X(S * 0.8), 0.7, X(S * 0.76), 1.2], 0.035, -0.2); fold([X(-S * 0.7), 0.33, X(-S * 0.78), 0.55, X(-S * 0.74), 1.1], 0.03, -0.12); fold([X(-S * 0.9), 0.44, X(-S * 0.96), 0.7, X(-S * 0.98), 1.2], 0.045, 0.1)
  const both = (uv: number[], fn: (p: number[], s: number) => void) => { for (const s of [-S, S]) fn(uv.map((v, k) => (k % 2 ? v : lx * Math.min(1, uv[k + 1]! * 2) + v * s)), s) }
  if (wear === 0) {
    // jacket over linen
    cut([blob(g, [-nk * 1.25, 0.06, -nk * 0.5, 0.23, lx * 0.6, 0.34, nk * 0.5, 0.23, nk * 1.25, 0.06, nk * 1.1, 0.4, lx, 0.92, -nk * 1.1, 0.4])], linen, { to: mix(linen, t.dark, 0.4), grad: [...at(g, -S * 0.1, 0.2), ...at(g, S * 0.25, 0.5)], part: e.part(), detail: 0.6, flow: { mode: 'angle', at: [Math.PI / 2] } })
    both([nk * 1.18, 0.03, 0.42, 0.27, 0.35, 0.4, 0.46, 0.46, 0.13, 0.94, 0, 1.12, 0.03, 0.86, 0.13, 0.52, nk * 0.98, 0.2], (p, s) => { cut([blob(g, p, 3)], shade(cloth, s === S ? -0.1 : 0.1), { to: shade(cloth, s === S ? -0.16 : 0), grad: [...at(g, 0.2 * s, 0.2), ...at(g, 0.1 * s, 0.9)], part: e.part(), detail: 0.6, bulge: 0.25, flow: { mode: 'angle', at: [Math.PI / 2 + s * 0.5] } }); const c = sweep(g, p.slice(0, 12), 4); e.line({ pts: c, press: weigh(c, swell), width: clamp(H * 0.011, 2, 6), color: line, object: i }) })
    both([nk * 1.1, 0.0, nk * 1.3, 0.12, nk * 0.75, 0.33, nk * 0.25, 0.27, nk * 0.6, 0.17], (p, s) => cut([blob(g, p, 3)], s === S ? mix(linen, t.dark, 0.4) : shade(linen, 0.05), { part: e.part(), detail: 0.8 }))
  } else if (wear === 1) {
    // knitted smock with a round neck
    const band = sweep(g, [-nk * 1.36, 0.035, -nk * 1.46, 0.13, -nk * 0.98, 0.31, 0, 0.385, nk * 0.98, 0.31, nk * 1.46, 0.13, nk * 1.36, 0.035]), wool = mix(alt, cloth, 0.25), rib = e.part()
    cut([ribbon(band, (k) => H * 0.052 * (0.3 + 0.7 * Math.sin(Math.PI * clamp(k, 0, 1)) ** 0.6))], shade(wool, 0.03), { to: shade(wool, -0.15), grad: [...at(g, -S * nk, 0.1), ...at(g, S * nk * 1.4, 0.2)], part: rib, detail: 0.8, bulge: 0.8 })
    if (H > 90) cut([0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8].map((k) => { const j = Math.round(k * (band.length / 2 - 1)) * 2, x = band[j]!, y = band[j + 1]!, a = Math.atan2(y - at(g, 0, -0.35)[1], x - px), w = H * 0.04; return turnRight(ribbon([x - Math.cos(a) * w, y - Math.sin(a) * w, x, y, x + Math.cos(a) * w, y + Math.sin(a) * w], () => H * 0.0045)) }), shade(wool, -0.13), { part: rib, detail: 1, bulge: 0.8 })
    fold([X(-S * 0.2), 0.42, X(-S * 0.34), 0.7, X(-S * 0.3), 1.15], 0.028, -0.09); fold([X(S * 0.16), 0.42, X(S * 0.3), 0.72, X(S * 0.28), 1.2], 0.03, -0.14)
  } else if (wear === 2) {
    // a robe crossed over the breast
    for (const [s, uv] of [[S, [S * nk * 1.16, -0.03, S * nk * 1.22, 0.13, S * nk * 0.8, 0.34, lx + S * 0.0, 0.6]], [-S, [-S * nk * 1.16, -0.03, -S * nk * 1.22, 0.13, -S * nk * 0.8, 0.32, lx + S * 0.04, 0.66, S * 0.3, 1.12, S * 0.5, 1.8]]] as const) {
      const p = sweep(g, uv)
      cut([ribbon(p, (k) => H * 0.062 * (0.4 + 0.6 * ramp(k, 0, 0.35)))], s === S ? shade(alt, -0.1) : shade(alt, 0.05), { part: e.part(), detail: 0.6, bulge: 0.6, flow: { mode: 'contour' } })
      const edge = path(piece(Array.from(ribbon(p, (k) => H * 0.062 * (0.4 + 0.6 * ramp(k, 0, 0.35)))).slice(s === S ? 0 : p.length, s === S ? p.length : p.length * 2), 0, s === S ? 0.72 : 1)); e.line({ pts: edge, press: weigh(edge, swell), width: clamp(H * 0.01, 2, 6), color: line, object: i })
    }
  } else if (wear === 4) {
    // shirt and waistcoat, a kerchief knotted at the throat
    both([nk * 1.3, 0.13, 0.5, 0.24, 0.6, 0.5, 0.76, 0.86, 0.84, 1.6, 0.8, 4, 0, 4, 0, 1.0, 0.2, 0.5], (p, s) => { cut([blob(g, p, 3)], shade(coatC, s === S ? -0.09 : 0.06), { to: shade(coatC, s === S ? -0.16 : -0.03), grad: [...at(g, 0.1 * s, 0.6), ...at(g, 0.75 * s, 0.9)], part: e.part(), detail: 0.5, bulge: 0.5, flow: { mode: 'angle', at: [Math.PI / 2 - s * 0.1] } }); for (const c of [sweep(g, p.slice(0, 10), 4), sweep(g, [...p.slice(14, 18), lerp(p[16]!, p[0]!, 0.3), lerp(p[17]!, p[1]!, 0.3)], 4)]) e.line({ pts: c, press: weigh(c, swell), width: clamp(H * 0.011, 2, 6), color: line, object: i }) })
    both([nk * 1.12, 0.0, nk * 1.35, 0.13, nk * 1.2, 0.34, nk * 0.5, 0.3, nk * 0.6, 0.17], (p, s) => cut([blob(g, p, 3)], s === S ? mix(linen, t.dark, 0.35) : shade(linen, 0.05), { part: e.part(), detail: 0.8 }))
    const scarf = (uv: number[], tone: number, to: number) => cut([blob(g, uv, 4)], shade(accent, tone), { to: shade(accent, to), grad: [...at(g, -S * nk, 0.1), ...at(g, S * nk, 0.3)], part: e.part(), detail: 0.65, bulge: 0.8 })
    scarf([lx + S * 0.0, 0.3, lx + S * 0.13, 0.44, lx + S * 0.17, 0.72, lx + S * 0.05, 0.75, lx - S * 0.02, 0.5], -0.09, -0.14); scarf([lx, 0.3, lx - S * 0.09, 0.46, lx - S * 0.16, 0.66, lx - S * 0.05, 0.71, lx + S * 0.03, 0.48], 0.03, -0.08)
    scarf([-nk * 1.12, 0.03, -nk * 0.6, 0.12, 0, 0.17, nk * 0.6, 0.12, nk * 1.12, 0.03, nk * 1.0, 0.2, 0, 0.33, -nk * 1.0, 0.2], 0.05, -0.13); cut([ellipse(...at(g, lx, 0.3), H * 0.052, H * 0.044, 0, 16)], shade(accent, -0.02), { to: shade(accent, -0.15), grad: [...at(g, lx - S * 0.05, 0.27), ...at(g, lx + S * 0.05, 0.33)], part: e.part(), detail: 0.8, bulge: 1 })
  } else if (wear === 5) {
    // a dress with a wide white collar and a brooch
    both([nk * 1.05, -0.02, nk * 1.45, 0.12, 0.46, 0.27, 0.49, 0.42, 0.32, 0.58, 0.12, 0.55, 0.015, 0.34, nk * 0.55, 0.24], (p, s) => { cut([blob(g, p, 4)], s === S ? mix(linen, t.dark, 0.22) : shade(linen, 0.06), { to: s === S ? mix(linen, t.dark, 0.42) : mix(linen, t.dark, 0.12), grad: [...at(g, 0.12 * s, 0.25), ...at(g, 0.44 * s, 0.45)], part: e.part(), detail: 0.6, bulge: 0.35, flow: { mode: 'angle', at: [s * 0.7] } }); const c = sweep(g, p.slice(2, 14), 4); e.line({ pts: c, press: weigh(c, swell), width: clamp(H * 0.009, 1.8, 5), color: mix(line, linen, 0.25), object: i }) })
    e.fill({ paths: [ellipse(...at(g, lx * 0.4, 0.33), H * 0.034, H * 0.03, 0, 16)], color: shade(accent, 0.05), color2: shade(accent, -0.12), grad: [...at(g, -S * 0.03, 0.31), ...at(g, S * 0.03, 0.35)], mat: Material.object, bulge: 1, detail: 1 })
    fold([X(S * 0.2), 0.66, X(S * 0.26), 0.9, X(S * 0.24), 1.3], 0.025, -0.13)
  } else if (wear === 6) {
    // a shawl over the shoulders, crossed in front
    for (const s of [S, -S]) {
      const uv = [s * nk * 1.2, 0.0, s * 0.5, 0.2, s * 0.98, 0.42, s * 1.13, 0.9, s * 1.0, 1.25, s * 0.5, 1.12, -s * 0.12, 0.98, -s * 0.05, 0.66, s * nk * 0.55, 0.3], p = blob(g, uv, 4)
      cut([p], shade(accent, s === S ? -0.06 : 0.06), { to: shade(accent, s === S ? -0.17 : -0.06), grad: [...at(g, s * 0.1, 0.4), ...at(g, s * 1.0, 0.9)], part: e.part(), detail: 0.45, bulge: 0.5, flow: { mode: 'flame', at: [...at(g, s * 0.75, 1.5), at(g, 0, 0.1)[1]], force: 0.8 } })
      for (const c of [sweep(g, uv.slice(0, 8), 4), path(piece(sweep(g, [...uv.slice(12, 18), uv[0]!, uv[1]!], 4), s === S ? 0.5 : 0, 1))]) e.line({ pts: c, press: weigh(c, swell), width: clamp(H * 0.012, 2, 6.5), color: e.look.contour(accent, e.scene.night), object: i })
      for (const k of [0.3, 0.62]) { const c = sweep(g, [s * lerp(nk, 0.5, k), lerp(0.1, 0.32, k), s * lerp(0.2, 0.86, k), 0.62, s * lerp(0.12, 0.8, k), 1.02], 5); e.line({ pts: c, press: weigh(c, swell), width: clamp(H * 0.012, 2, 6), color: shade(accent, -0.18), role: 'detail', object: i }) }
    }
  } else {
    // coat with its collar turned up, a scarf inside
    cut([blob(g, [-nk * 1.25, 0.05, -nk * 0.6, 0.12, 0, 0.17, nk * 0.6, 0.12, nk * 1.25, 0.05, nk * 1.1, 0.32, 0, 0.46, -nk * 1.1, 0.32])], accent, { to: shade(accent, -0.15), grad: [...at(g, -S * nk, 0.1), ...at(g, S * nk, 0.3)], part: e.part(), detail: 0.65, bulge: 0.7, flow: { mode: 'angle', at: [0.25] } })
    both([nk * 1.15, -0.1, nk * 1.55, -0.02, nk * 1.75, 0.16, 0.36, 0.36, 0.2, 0.52, 0.03, 0.44, nk * 0.7, 0.26, nk * 1.12, 0.08], (p, s) => { cut([blob(g, p, 4)], shade(cloth, s === S ? -0.08 : 0.1), { to: shade(cloth, s === S ? -0.16 : 0.02), grad: [...at(g, 0.25 * s, 0), ...at(g, 0.1 * s, 0.45)], part: e.part(), detail: 0.6, bulge: 0.4 }); const c = sweep(g, p.slice(0, 12), 4); e.line({ pts: c, press: weigh(c, swell), width: clamp(H * 0.011, 2, 6), color: line, object: i }) })
    for (const [u, v] of [[-0.13, 0.72], [0.15, 0.72], [-0.13, 1.05], [0.15, 1.05]] as const) if (v < deep) e.fill({ paths: [ellipse(...at(g, lx + u, v), H * 0.028, H * 0.028, 0, 12)], color: mix(alt, line, 0.25), mat: Material.object, bulge: 1, detail: 1 })
  }
  // the outline is the coat's own edge: shoulders, then down the arms (six points per corner, see `coat`)
  for (const s of [-S, S]) { const p = s < 0 ? coat.slice(12, 84).reduceRight<number[]>((z, _, k) => (k % 2 ? z : [...z, coat[12 + k]!, coat[13 + k]!]), []) : Array.from(coat.slice(120, 192)), clear = [0.46, 0.2, 0.22, 0.4, 0.58, 0.5, 1.09][wear] ?? 0.2, q = path(p.filter((_, k) => { const [u, v] = into(g, p[k & ~1]!, p[(k & ~1) + 1]!); return Math.abs(u) > clear || v > 1.2 })); if (q.length > 6) e.line({ pts: q, press: weigh(q, (k) => (s === S ? 1 : 0.55) * (0.35 + 0.65 * ramp(k, 0, 0.3))), width: clamp(H * 0.017, 2.4, 8), color: line, object: i }) }
}

/** A smiley becomes a sitter: modelled head, features where the visitor put them, neck and shoulders. */
/* ------------------------------------------------------------------ a portrait in its frame */

interface Pane { o: SceneObject; /** convex, clockwise: the moulding's outer edge, its ridge, and the opening */ out: number[]; ridge: number[]; win: number[]; w: number }
const hung = new WeakMap<Easel, Set<SceneObject>>()
/** The frame somebody drew, set square; a round one stays round. */
function panel(e: Easel, o: SceneObject): Pane | null {
  const s = o.strokes.map((k) => e.scene.strokes[k]!).filter((q) => q.thin).sort((p, q) => q.box.w * q.box.h - p.box.w * p.box.h)[0]
  if (!s || s.box.w < 40 || s.box.h < 40) return null
  const b = s.box, cx = b.x + b.w / 2, cy = b.y + b.h / 2, sum = [0, 0, 0, 0], n = [0, 0, 0, 0], p = s.pts
  for (let k = 2; k < p.length; k += 2) {
    const dx = Math.abs(p[k]! - p[k - 2]!), dy = Math.abs(p[k + 1]! - p[k - 1]!), x = (p[k]! + p[k - 2]!) / 2, y = (p[k + 1]! + p[k - 1]!) / 2
    const side = dy > dx * 2 ? (x < cx ? 0 : 2) : dx > dy * 2 ? (y < cy ? 1 : 3) : -1; if (side >= 0) { const l = Math.hypot(dx, dy); sum[side]! += (side % 2 ? y : x) * l; n[side]! += l }
  }
  const at0 = [b.x, b.y, b.x + b.w, b.y + b.h].map((v, k) => (n[k]! > (k % 2 ? b.w : b.h) * 0.3 ? sum[k]! / n[k]! : v)) as [number, number, number, number], w = clamp(Math.min(at0[2] - at0[0], at0[3] - at0[1]) * 0.085, 5, 46)
  const round = hullArea(p) < b.w * b.h * 0.85, make = (d: number) => (round ? Array.from(ellipse(cx, cy, b.w / 2 + d, b.h / 2 + d, 0, 20)) : [at0[0] - d, at0[1] - d, at0[2] + d, at0[1] - d, at0[2] + d, at0[3] + d, at0[0] - d, at0[3] + d])
  return { o, out: make(w * 0.62), ridge: make(w * 0.05), win: make(-w * 0.38), w }
}
/** The frame this one sits in. */
function paneOf(e: Easel, o: SceneObject): Pane | null {
  const c = [o.box.x + o.box.w / 2, o.box.y + o.box.h / 2] as const, q = e.scene.objects.find((q) => q !== o && q.parts.frame && c[0] > q.box.x && c[0] < q.box.x + q.box.w && c[1] > q.box.y && c[1] < q.box.y + q.box.h)
  return q ? panel(e, q) : null
}
/** What lies inside a convex window. */
function within(p: ArrayLike<number>, win: number[]): Path | null {
  let q = Array.from(p)
  for (let a = 0; a < win.length; a += 2) {
    const b = (a + 2) % win.length, nx = win[a + 1]! - win[b + 1]!, ny = win[b]! - win[a]!, d = (k: number) => (q[k]! - win[a]!) * nx + (q[k + 1]! - win[a + 1]!) * ny, out: number[] = [], n = q.length
    for (let k = 0; k < n; k += 2) { const j = (k + 2) % n, u = d(k), v = d(j); if (u >= 0) out.push(q[k]!, q[k + 1]!); if (u >= 0 !== v >= 0) { const t = u / (u - v); out.push(lerp(q[k]!, q[j]!, t), lerp(q[k + 1]!, q[j + 1]!, t)) } }
    q = out; if (q.length < 6) return null
  }
  return path(q)
}
/** Whatever was painted since then shows through the window only. */
function mask(e: Easel, was: [number, number, number], win: number[]) {
  ;[e.fills, e.over].forEach((list, k) => { for (const f of list.splice(was[k]!)) { const paths = f.paths.flatMap((p) => { const q = within(p, win); return q ? [q] : [] }); if (paths.length) list.push({ ...f, paths }) } })
  for (const l of e.lines.splice(was[2])) {
    const n = l.pts.length / 2; let from = -1
    const end = (k: number) => { if (from >= 0 && k - from > 1) e.line({ ...l, pts: l.pts.slice(from * 2, k * 2), from: l.from?.slice(from * 2, k * 2), press: l.press?.slice(from, k), closed: l.closed && k - from === n }); from = -1 }
    for (let k = 0; k < n; k++) if (holds(win, l.pts[k * 2]!, l.pts[k * 2 + 1]!)) { if (from < 0) from = k } else end(k)
    end(n)
  }
}
/** The wall behind the sitter, once for everybody in the same frame. */
function backdrop(e: Easel, p: Pane, x: number, y: number) {
  let done = hung.get(e); if (!done) hung.set(e, (done = new Set())); if (done.has(p.o)) return
  done.add(p.o); const S = shadeSide(e), b = box(p.win), c = mix(e.role('hill'), e.role('shadow'), 0.4)
  e.fill({ paths: [path(p.win)], color: mix(c, e.role('wallpaperAlt'), 0.4), color2: shade(c, -0.05), radial: true, grad: [x - S * b.w * 0.16, y - b.h * 0.04, b.h * 0.08, Math.max(b.w, b.h) * 0.72], mat: Material.backdrop, detail: 0.35 })
}
/** A gilded frame with a hollow and a ridge. The picture in it belongs to whoever sits there. */
export function gilded(e: Easel, o: SceneObject, i: number) {
  const p = panel(e, o); if (!p) return e.trace(o, i, e.role('wood'))
  const S = shadeSide(e), mine = crayon(e, o.strokes.map((k) => e.scene.strokes[k]!)), gold = mine ?? mix(e.role('sun'), e.role('trunk'), 0.45), ink = e.look.contour(gold, e.scene.night), n = p.out.length
  if (e.scene.mood === 'portrait') e.shade({ paths: [path(p.out.map((v, k) => v + (k % 2 ? p.w * 0.55 : S * p.w * 0.45)))], color: mix(e.role('wallpaper'), e.role('shadow'), 0.45), mat: Material.shadow, detail: 0.4 })
  if (n > 8) for (const [a, b, c, to] of [[p.out, p.ridge, 0.04, -0.12], [p.ridge, p.win, -0.12, 0.02]] as const) e.fill({ paths: [path(a), path(b)], evenOdd: true, color: shade(gold, c), color2: shade(gold, to), grad: [p.out[0]! - S * 40, box(a).y, p.out[0]! + S * 40, box(a).y + box(a).h], mat: Material.wood, bulge: 0.8, part: e.part(), detail: 0.7, flow: { mode: 'contour' } })
  else for (const [a, b, turn] of [[p.out, p.ridge, 1], [p.ridge, p.win, -1]] as const) for (let k = 0; k < n; k += 2) {
    // four mitred lengths; the outer slope faces out, the inner one in
    const j = (k + 2) % n, dx = a[j]! - a[k]!, dy = a[j + 1]! - a[k + 1]!, l = Math.hypot(dx, dy) || 1, lit = ((dy / l) * -S + (-dx / l) * -1) * turn
    e.fill({ paths: [path([a[k]!, a[k + 1]!, a[j]!, a[j + 1]!, b[j]!, b[j + 1]!, b[k]!, b[k + 1]!])], color: shade(gold, lit * 0.075 - (turn < 0 ? 0.05 : 0)), color2: shade(gold, lit * 0.075 - (turn < 0 ? 0 : 0.07)), grad: [(a[k]! + a[j]!) / 2, (a[k + 1]! + a[j + 1]!) / 2, (b[k]! + b[j]!) / 2, (b[k + 1]! + b[j + 1]!) / 2], mat: Material.wood, bulge: 0.7, part: e.part(), detail: 0.75, flow: { mode: 'angle', at: [Math.atan2(dy, dx)], force: 0.95 } })
  }
  for (const [q, w] of [[p.out, 0.09], [p.ridge, 0.045], [p.win, 0.1]] as const) e.line({ pts: path([...q, q[0]!, q[1]!]), width: clamp(p.w * w, 1.6, 5), color: q === p.ridge ? shade(gold, 0.1) : ink, role: q === p.ridge ? 'detail' : 'contour', object: i })
}

/** Hands folded in front of the coat, one laid over the wrist of the other. `v`: how far below the chin, in heads. */
function foldArms(e: Easel, q: Face, l: Sitter, v: number, cloth: RGB) {
  const { f } = q.h, { t, S, i } = l, H = lerp(f.ay, Math.sqrt(f.ax * f.ay), 0.5) * 2, [cx, cy] = at(f, 0, 1), g = frame(cx + Math.sin(f.rot) * H * 0.12, cy, H, H, 0), line = e.look.contour(cloth, e.scene.night), linen = mix(e.role('eyeWhite'), e.role('clothAlt'), 0.25), pw = clamp(H * 0.013, 2, 6)
  const ink = (p: ArrayLike<number>, k = 1, c = line) => { const s = path(p); if (s.length > 5) e.line({ pts: s, press: weigh(s, swell), width: pw * k, color: c, object: i }) }
  // the arms lie on the coat and darken it
  e.fill({ paths: [blob(g, [-0.98, v + 0.2, -0.5, v + 0.18, 0, v + 0.24, 0.5, v + 0.18, 0.98, v + 0.2, 0.92, v + 0.58, 0.5, v + 0.52, 0, v + 0.42, -0.5, v + 0.52, -0.92, v + 0.58], 4)], color: shade(cloth, -0.2), mat: Material.cloth, bulge: 0.2, part: e.part(), detail: 0.4 })
  const last: { forms: Path[]; lines: () => void }[] = []
  for (const s of [S, -S]) {
    const near = s !== S, wrist = [s * 0.2, v + (near ? 0.04 : 0.17)], c = near ? shade(cloth, 0.03) : shade(cloth, -0.05), w = near ? 1 : 0.88
    const spine = place(g, [s * w * 0.97, v - 0.3, s * w * 0.93, v + 0.18, s * w * 0.66, v + (near ? 0.25 : 0.31), wrist[0]! + s * 0.07, wrist[1]!])
    const dir = Math.atan2(near ? 0.13 : 0.02, -s), len = H * 0.5, hf = frame(...at(g, wrist[0]!, wrist[1]!), len, len * (s > 0 ? -1 : 1), dir), up = -H * 0.14, part = e.part()
    const skin = (paths: Path[], a: RGB, b: RGB) => e.fill({ paths, color: a, color2: b, grad: [hf.x, hf.y + up, hf.x, hf.y - up], mat: Material.skin, bulge: 0.75, part, detail: 0.85, flow: { mode: 'angle', at: [dir], force: 0.8 } })
    // the back of the hand, then the thumb beside it
    const palm = blob(hf, [-0.1, -0.17, 0.2, -0.24, 0.46, -0.24, 0.72, -0.19, 0.95, -0.08, 1.04, 0.05, 0.98, 0.16, 0.8, 0.22, 0.5, 0.25, 0.2, 0.22, -0.1, 0.17], 4), thumb = blob(hf, [0.1, -0.18, 0.32, -0.33, 0.56, -0.4, 0.68, -0.34, 0.6, -0.25, 0.4, -0.16], 4)
    if (near) skin([thumb], t.base, mix(t.half, t.dark, 0.4))
    skin([palm], near ? t.light : t.base, near ? mix(t.half, t.dark, 0.35) : t.dark)
    const cuff = tube(e, place(g, [wrist[0]! + s * 0.13, wrist[1]! + 0.015, wrist[0]! - s * 0.0, wrist[1]!]), [H * 0.115, H * 0.11], linen, S, { detail: 0.8, part: e.part() })
    const sleeve = tube(e, spine, [0.13, 0.19, 0.175, 0.13].map((w) => w * H), c, S, { detail: 0.5, part: e.part(), dark: 0.15 })
    last.push({ forms: [palm, cuff, sleeve], lines: () => {
      if (H > 44) for (const k of [-0.09, 0.03, 0.14]) ink(sweep(hf, [0.46, k, 0.72, k + 0.03, 0.96, k * 0.75 + 0.05], 4), 0.55, near ? t.dark : t.deep)
      ink(piece(palm, 0.02, 0.98), 0.7, t.line); hide(e, -9, [cuff]); hide(e, -9, [sleeve]); ink(piece(sleeve, 0.2, 0.49), 1); ink(piece(sleeve, 0.51, 0.8), 1)
      for (const d of [0.34, 0.5]) ink(sweep(g, [s * (d + 0.24), v + 0.13, s * (d + 0.17), v + 0.24, s * (d + 0.21), v + 0.35], 4), 0.8, shade(c, -0.18))
    } })
  }
  // lines of the coat end where an arm lies over them
  for (const a of last) { hide(e, -9, a.forms); a.lines() }
}

export function face(e: Easel, o: SceneObject, i: number) { hangs(e, o, (framed) => portrait(e, o, i, framed)) }
/** Somebody in a frame has a wall of their own behind them and does not reach over the moulding. */
function hangs(e: Easel, o: SceneObject, paint: (framed: boolean) => void) {
  const pane = paneOf(e, o); if (!pane) return paint(false)
  backdrop(e, pane, o.box.x + o.box.w / 2, o.box.y + o.box.h * 0.4)
  const was: [number, number, number] = [e.fills.length, e.over.length, e.lines.length]
  paint(true); mask(e, was, pane.win)
}
function portrait(e: Easel, o: SceneObject, i: number, framed: boolean) {
  const im = e.scene.imagination, strokes = strokesOf(e, o), read = readHead(e, strokes, o.parts, o.outline, im)
  // someone who might have sat for it; what was drawn overrules what is made up
  const seats = e.scene.objects.filter((p) => p.kind === 'face'), fate = begun(e, seats[0] ?? o), n = Math.floor(fate * SITTERS.length) + Math.max(0, seats.indexOf(o)) * 5, who = o.parts.cherub ? CHERUB : SITTERS[n % SITTERS.length]!
  const h = lifelike(read, im, false, who.him), q = survey(h, im), { f, by } = h, [, chin] = at(f, 0, 1)
  tell(o, h)
  const own = crayon(e, by.get('outline')), l: Sitter = { t: tones(e, own ?? e.role('skin'), e.role('skinShade'), !!own), S: shadeSide(e), part: e.part(), bulge: 0.55, i, own: !!own, skin: () => own ?? e.role('skin') }
  const rail = RAILS[Math.floor(toss(fate, 2) * RAILS.length + Math.max(0, seats.indexOf(o)) * 2) % RAILS.length]!
  const hairC = crayon(e, by.get('hair')) ?? e.role('hair'), wig = im > 0.3 && !by.has('hair'), hatD = by.get('hat')
  // a hat needs a forehead, a moustache a mouth that is wide enough and lies straight
  const brow = Math.min(...h.eyes.map((z) => into(f, z.x, z.y)[1] - z.h / f.ay)), hat: Hat = wig && !hatD && im > 0.45 && !by.has('glasses') && (who.hat === 'scarf' ? !by.has('ear') && !h.lugs.length : brow > -0.4) ? who.hat ?? '' : '', hatted = !!hatD || !!hat, cut = hatD ? 'crop' : who.cut
  const beard = im > 0.45 && !by.has('beard') && !by.has('hair') && h.lips.open < 0.35 && h.lips.f.ax > f.ax * 0.22 && Math.abs(h.lips.f.rot - f.rot) < 0.26 && !(who.beard === 1 && h.lips.smile > 0.5) ? who.beard ?? 0 : 0
  // hair drawn as one loop round the whole head lies behind it
  const mane = (by.get('hair') ?? []).filter((s) => { const p = s.closed ? s.pts : loopIn(s.pts); return !!p && roomy(p) && holds(p, ...at(f, 0, -0.2)) && holds(p, ...at(f, 0, 0.45)) && area(p) > f.ax * f.ay * 2.6 })
  l.rouge = by.has('hair') ? 0.8 : who.him ? 0.35 : 1
  // shoulders and arms that were drawn, too, and hands where lines cross in front
  const limbs = ['body', 'arm', 'hand', 'shoulder', 'neck'].flatMap((r) => by.get(r) ?? []), tall = lerp(f.ay, Math.sqrt(f.ax * f.ay), 0.5) * 2, lap = limbs.filter((s) => { const [u, v] = into(f, ...mid(s)); return v > 1.1 && Math.abs(u) < 0.85 && s.box.w > s.box.h * 0.5 }), bust = (e.scene.mood === 'portrait' || framed || limbs.length > 0) && im > 0.45 && chin < 775
  // long hair falls on shoulders; a head by itself keeps it beside the cheeks
  if (wig) dressHair(e, q, l, hairC, cut, true, hatted, bust ? 1.72 : 0.94)
  const pen = new Ink()
  for (const s of mane) { const p = s.closed ? s.pts : loopIn(s.pts)!; e.fill({ paths: [p], color: shade(hairC, -0.03), color2: shade(hairC, -0.14), grad: [...at(f, -l.S, -0.6), ...at(f, l.S, 0.8)], mat: Material.object, bulge: 0.45, detail: 0.45, flow: { mode: 'contour', force: 0.8 } }); pen.line(p, clamp(f.ax * 0.03, 2, 7), e.look.contour(hairC, e.scene.night)) }
  // hair that falls on both sides of the face is seen behind the neck as well
  for (const s of by.get('hair') ?? []) if (!s.closed && !mane.includes(s) && s.pts.length > 40) {
    const p = s.pts, [u0, v0] = into(f, p[0]!, p[1]!), [u1, v1] = into(f, p[p.length - 2]!, p[p.length - 1]!)
    if (u0 * u1 < 0 && Math.min(v0, v1) > 0.55 && holds(p, f.x, f.y)) e.fill({ paths: [turnRight(p)], color: shade(hairC, -0.1), color2: shade(hairC, -0.2), grad: [...at(f, -l.S, 0), ...at(f, l.S, 1)], mat: Material.object, bulge: 0.2, detail: 0.4, flow: { mode: 'angle', at: [f.rot + Math.PI / 2] } })
  }
  const laid = e.raised ? e.over : e.fills, before = laid.length
  if (bust) {
    const coat = crayon(e, limbs) ?? e.role(rail[0]); paintBust(e, q, l, who.wear, coat, e.role(rail[1]), e.role(rail[2]))
    if (lap.length) { const v = lap.reduce((m, s) => m + mid(s)[1], 0) / lap.length - chin; foldArms(e, q, l, lerp(v / tall, Math.max(v / tall, 1.12), ramp(im, 0.3, 0.8)), who.wear === 4 ? mix(e.role('eyeWhite'), e.role('clothAlt'), 0.25) : who.wear === 6 ? e.role(rail[2]) : coat) }
  }
  paintEars(e, q, l, im > 0.2 && (by.has('hair') || cut === 'crop' || cut === 'updo' || !wig) && hat !== 'scarf', !who.him && im > 0.6 && !by.has('hair'))
  paintHead(e, q, l, im, beard ? (after) => whiskery(e, q, l, mix(hairC, l.t.deep, 0.12), beard, after) : undefined)
  // the line of that hair goes under the coat and the face
  if (mane.length) { for (const g of laid.slice(before)) if (g.paths[0] && box(g.paths[0]).w > f.ax) pen.over(g.paths[0]); pen.over(rim(f, h.r, -180, 180, 1, 30)); pen.draw(e, i) }
  if (by.has('beard')) drawnHair(e, h, l, by.get('beard')!, crayon(e, by.get('beard')) ?? hairC)
  if (wig) dressHair(e, q, l, hairC, cut, false, hatted, bust ? 1.72 : 0.94)
  else if (by.has('hair')) drawnHair(e, h, l, by.get('hair')!.filter((s) => !mane.includes(s)), hairC)
  const over = (by.get('hair') ?? []).some((s) => { const [u, v] = into(f, ...mid(s)); return v < -0.5 && Math.abs(u) < 0.5 && s.box.w > f.ax * 0.8 })
  const reach = wig ? { crop: 92, bob: 52, long: 72, updo: 92, curls: 66 }[cut] : over ? 112 : 178
  if (beard > 1) for (const s of [-1, 1]) jawLine(e, h, l, s * reach, s * 74); else jawLine(e, h, l, -reach, reach)
  if (hatD) drawnHat(e, h, l, hatD, crayon(e, hatD) ?? e.role('clothAlt'))
  else if (hat) crown(e, seat(h, q.browTop, hat), l, hat, e.role(rail[2]), e.role(rail[0]), h)
  for (const s of by.get('glasses') ?? []) e.line({ pts: s.pts, from: s.raw, closed: s.closed, width: clamp(f.ax * 0.03, 2.2, 7), color: s.neutral ? l.t.line : shade(e.look.tint(s.color), -0.1), object: i })
  const known = new Set(['outline', 'eye', 'pupil', 'mouth', 'nose', 'ear', 'brow', 'teeth', 'hair', 'beard', 'hat', 'glasses', 'corner', ...(bust ? ['body', 'arm', 'hand', 'shoulder', 'neck'] : [])])
  // whatever has no name stays as it was drawn; within the face it moves with its neighbours
  const inside = new Set((read.by.get('') ?? []).filter((s) => Math.hypot(...into(read.f, ...mid(s))) < 1))
  for (const s of inside) if (s.thin) { const p = by.get('')![read.by.get('')!.indexOf(s)]!; e.line({ pts: p.pts, from: s.raw, press: s.press, width: Math.max(5, s.size), color: s.neutral ? e.look.contour(l.t.base, e.scene.night) : shade(e.look.tint(s.color), -0.12), closed: s.closed, object: i }) }
  e.trace(o, i, l.t.base, (s) => { if (inside.has(s)) return false; for (const [k, v] of read.by) if (v.includes(s)) return !known.has(k); return true })
}

/* ------------------------------------------------------------------ standing figures */

/** Half widths along a limb, read between evenly spaced stations. */
export const along = (w: number[]) => (t: number) => { const p = clamp(t, 0, 1) * (w.length - 1), j = Math.min(w.length - 2, Math.floor(p)), u = p - j; return lerp(w[j]!, w[j + 1]!, u * u * (3 - 2 * u)) }

/** A rounded limb, lit across its width: sleeves, trouser legs, paws, tails. */
export function tube(e: Easel, spine: ArrayLike<number>, w: number[], c: RGB, S: number, o: { mat?: Fill['mat']; part?: number; detail?: number; bulge?: number; dark?: number } = {}): Path {
  const p = spine.length > 4 ? curve(spine, false, 6) : curve([spine[0]!, spine[1]!, (spine[0]! + spine[2]!) / 2, (spine[1]! + spine[3]!) / 2, spine[2]!, spine[3]!], false, 4), n = p.length / 2, run = [0], most = Math.max(...w), m = (n >> 1) * 2
  for (let k = 1; k < n; k++) run.push(run[k - 1]! + Math.hypot(p[k * 2]! - p[k * 2 - 2]!, p[k * 2 + 1]! - p[k * 2 - 1]!))
  const L = run[n - 1]! || 1, width = along(w), pos = (d: number): [number, number] => { let k = 1; while (k < n - 1 && run[k]! < d) k++; const t = clamp((d - run[k - 1]!) / (run[k]! - run[k - 1]! || 1), 0, 1); return [lerp(p[k * 2 - 2]!, p[k * 2]!, t), lerp(p[k * 2 - 1]!, p[k * 2 + 1]!, t)] }
  // both ends are round: a few extra stations where the width runs out
  const r0 = Math.min(w[0]!, L * 0.45), r1 = Math.min(w[w.length - 1]!, L * 0.45), CAP = [0, 0.13, 0.5, 1], at0: [number, number][] = []
  for (const k of CAP) at0.push([k * r0, Math.sqrt(1 - (1 - k) ** 2)])
  for (let k = 1; k < n - 1; k++) if (run[k]! > r0 * 1.1 && run[k]! < L - r1 * 1.1) at0.push([run[k]!, 1])
  for (const k of [...CAP].reverse()) at0.push([L - k * r1, Math.sqrt(1 - (1 - k) ** 2)])
  const line = at0.flatMap(([d]) => pos(d)), ws = at0.map(([d, k]) => width(d / L) * k), form = ribbon(line, (t) => ws[Math.round(t * (ws.length - 1))]!)
  let nx = -(p[n * 2 - 1]! - p[1]!), ny = p[n * 2 - 2]! - p[0]!
  const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l
  if (nx * S + ny * 0.8 < 0) { nx = -nx; ny = -ny }
  e.fill({ paths: [form], color: shade(c, 0.05), color2: shade(c, -(o.dark ?? 0.13)), grad: [p[m]! - nx * most, p[m + 1]! - ny * most, p[m]! + nx * most, p[m + 1]! + ny * most], mat: o.mat ?? Material.cloth, bulge: o.bulge ?? 0.85, part: o.part, detail: o.detail ?? 0.65, flow: { mode: 'angle', at: [Math.atan2(p[n * 2 - 1]! - p[1]!, p[n * 2 - 2]! - p[0]!)], force: 0.85 } })
  return form
}

type Pt = [number, number]
const gap = (a: ArrayLike<number>, b: ArrayLike<number>) => Math.hypot(a[0]! - b[0]!, a[1]! - b[1]!)

/** Was this limb drawn bent? How far along, and how far to the side of the straight line, both in lengths of the limb. */
function bend(ax: number, ay: number, bx: number, by: number, strokes: CleanStroke[]): [number, number] | null {
  const L = Math.hypot(bx - ax, by - ay) || 1
  let far = 0, t0 = 0
  for (const s of strokes) {
    const p = s.pts, n = p.length, head = Math.hypot(p[0]! - bx, p[1]! - by), tail = Math.hypot(p[n - 2]! - bx, p[n - 1]! - by)
    if (Math.min(head, tail) > L * 0.2) continue
    // one stroke may hold two limbs: follow it only from this end to the body
    let m = 0, near = Infinity
    for (let i = 0; i < n; i += 2) { const d = Math.hypot(p[i]! - ax, p[i + 1]! - ay); if (d < near) { near = d; m = i } }
    // measured from the line's own chord: a straight leg that starts beside the hip has no knee there
    const from = head < tail ? 0 : m, to = head < tail ? m : n - 2, x0 = p[m]!, y0 = p[m + 1]!, [x1, y1] = head < tail ? [p[0]!, p[1]!] : [p[n - 2]!, p[n - 1]!], cx = x1 - x0, cy = y1 - y0, C = Math.hypot(cx, cy); if (C < L * 0.45) continue
    for (let i = from; i <= to; i += 2) { const t = ((p[i]! - x0) * cx + (p[i + 1]! - y0) * cy) / (C * C), d = ((p[i + 1]! - y0) * cx - (p[i]! - x0) * cy) / C; if (t > 0.15 && t < 0.85 && Math.abs(d) > Math.abs(far) && Math.abs(d) < C * 0.7) { far = d; t0 = t } }
  }
  return Math.abs(far) > L * 0.12 ? [t0, far / L] : null
}

/** A stick man as drawn. hw, hh: half his head. trunk: a body drawn as a box or an egg. tress: hair hanging beside the face. */
interface Build { hx: number; hy: number; hw: number; hh: number; nx: number; ny: number; px: number; py: number; arms: number[][]; legs: number[][]; laps: Path[]; seat: [number, number] | null; wings: CleanStroke[]; halo: CleanStroke | null; suit: CleanStroke | null; dress: Path | null; trunk: Path | null; tress: CleanStroke[]; foot: number }
/** Loops that grow out of the back on both sides are wings. A narrow one counts only when it rises: otherwise it is a sleeve. */
function winged(strokes: CleanStroke[], hx: number, hy: number, hr: number, foot: number): CleanStroke[] {
  const told = strokes.filter((s) => s.role === 'wing'); if (told.length) return told
  let sure = false
  const sides = strokes.map((s) => {
    if (s.role && s.role !== 'outline') return 0
    const p = s.pts, n = p.length; let q = 0, near = 0
    for (let k = 2; k < n; k += 2) { if (Math.abs(p[k]! - hx) > Math.abs(p[q]! - hx)) q = k; if (Math.abs(p[k]! - hx) < Math.abs(p[near]! - hx)) near = k }
    const d = Math.sign(p[q]! - hx), far = Math.abs(p[q]! - hx), a = s.closed ? near : 0, b = s.closed ? near : n - 2, ry = (p[a + 1]! + p[b + 1]!) / 2, L = Math.hypot(p[q]! - (p[a]! + p[b]!) / 2, p[q + 1]! - ry) || 1, room = area(p), fat = room / (L * L), rooted = (x: number) => d * (x - hx) < far * 0.82 && d * (x - hx) > -hr * 0.5
    if (far < hr * 1.3 || s.box.w < hr * 0.6 || s.box.h < hr * 0.5 || room < hr * hr * 0.3 || fat < 0.12 || !rooted(p[a]!) || !rooted(p[b]!) || !rooted(p[near]!) || ry < hy + (foot - hy > hr * 1.7 ? 0.45 : -0.6) * hr || ry > lerp(hy + hr, foot, 0.7) || s.box.y + s.box.h > lerp(hy, foot, 0.92)) return 0
    if (fat > 0.36 || (p[q + 1]! < ry - L * 0.35 && fat > 0.15)) sure = true
    return d
  })
  return sure && sides.includes(1) && sides.includes(-1) ? strokes.filter((_, k) => sides[k]) : []
}
/** A wing in the shape it was drawn: long feathers spread from the shoulder, short ones laid over their roots. Returns its line. */
function feathered(e: Easel, s: CleanStroke, top: Pt, low: Pt, from: Pt, size: number, c: RGB): Path {
  const [fx, fy] = from, raw = thin(s.pts, 34), n = raw.length / 2; let a = 0
  if (s.closed) for (let k = 1; k < n; k++) if (Math.hypot(raw[k * 2]! - fx, raw[k * 2 + 1]! - fy) < Math.hypot(raw[a * 2]! - fx, raw[a * 2 + 1]! - fy)) a = k
  let pts = Array.from({ length: n * 2 }, (_, k) => raw[(k + a * 2) % (n * 2)]!)
  const third = Math.floor(n / 3), high = (k: number) => { let t = 0; for (let j = 0; j < third; j++) t += pts[(k ? n - 1 - j : j) * 2 + 1]!; return t }
  if (high(0) > high(1)) pts = Array.from({ length: n * 2 }, (_, k) => pts[(n - 1 - (k >> 1)) * 2 + (k % 2)]!)
  const form = curve([...top, ...pts, ...low], true, 2), run = [0], side = Math.sign(mid(s)[0] - fx) || 1, part = e.part(), flow: Flow = { mode: 'rays', at: from, force: 0.95 }
  for (let k = 1; k < n; k++) run.push(run[k - 1]! + Math.hypot(pts[k * 2]! - pts[k * 2 - 2]!, pts[k * 2 + 1]! - pts[k * 2 - 1]!))
  const far = (box(form).w + box(form).h) / 2, lay = (paths: Path[], color: RGB, to?: RGB) => e.fill({ paths, color, color2: to, grad: to && [fx, fy, fx + side * far, fy + far * 0.4], mat: Material.object, bulge: 0.35, part, detail: 0.7, flow })
  lay([form], shade(c, -0.05), shade(c, -0.16))
  if (size > 26) {
    const N = size > 90 ? 10 : 6, w = (run[n - 1]! / N) * 0.52, tip = (t: number): Pt => { const d = t * run[n - 1]!; let k = 1; while (k < n - 1 && run[k]! < d) k++; const u = clamp((d - run[k - 1]!) / (run[k]! - run[k - 1]! || 1), 0, 1); return [lerp(pts[k * 2 - 2]!, pts[k * 2]!, u), lerp(pts[k * 2 - 1]!, pts[k * 2 + 1]!, u)] }
    const quill = (t: number, k0: number, k1: number, wide: number) => { const [x, y] = tip(t), dx = x - fx, dy = y - fy, m = (k0 + k1) / 2; return turnRight(ribbon(curve([fx + dx * k0, fy + dy * k0, fx + dx * m + side * dy * 0.05, fy + dy * m - side * dx * 0.05, fx + dx * k1, fy + dy * k1], false, 4), (v) => wide * (0.3 + 0.7 * Math.sqrt(v)) * Math.sqrt(Math.max(0, 1 - Math.max(0, (v - 0.78) / 0.22) ** 2)))) }
    const row = (m: number, k0: number, k1: number, wide: number, odd: number, light: number, dim: number) => lay(Array.from({ length: m }, (_, k) => k).filter((k) => k % 2 === odd).map((k) => quill((k + 0.6) / m, k0, k1, wide)), shade(c, light), shade(c, dim))
    row(N, 0.3, 0.985, w, 0, -0.02, -0.07); row(N, 0.3, 0.985, w, 1, 0.05, 0); row(N - 2, 0.04, 0.55, w * 0.62, 0, 0, -0.05); row(N - 2, 0.04, 0.55, w * 0.62, 1, 0.07, 0.03)
  }
  return curve(pts, false, 2)
}
/** A thin ring of gold. */
function gloriole(e: Easel, p: ArrayLike<number>, size: number, c: RGB) {
  const w = clamp(size * 0.085, 1.4, 9), b = box(p)
  e.fill({ paths: [ribbon([...Array.from(p), p[0]!, p[1]!], () => w)], color: shade(c, 0.05), color2: shade(c, -0.09), grad: [b.x, 0, b.x + b.w, 0], mat: Material.object, bulge: 0.8, detail: 0.9, flow: { mode: 'contour', force: 0.9 }, glow: 0.35 })
}
/** A body drawn in one line together with its arms, and perhaps its legs: where hands and feet are, and what is left without them. */
function unlimb(p: Path, nx: number, ny: number, hr: number): { p: Path; arms: number[][]; legs: number[][] } | null {
  const n = p.length / 2, b = box(p), low = b.y + b.h, at0 = (k: number) => (((k % n) + n) % n) * 2, cut = new Set<number>(), arms: number[][] = [], legs: number[][] = []; let a = 0
  if (n < 12 || low - ny < hr) return null
  for (let k = 1; k < n; k++) if (Math.hypot(p[k * 2]! - nx, p[k * 2 + 1]! - ny) < Math.hypot(p[a * 2]! - nx, p[a * 2 + 1]! - ny)) a = k
  for (const dir of [1, -1]) {
    // from the neck down one side to the hem: out to the hand, back in to the armpit
    const way: number[] = []; for (let k = 0; k < n; k++) { const j = at0(a + dir * k); way.push(j); if (p[j + 1]! > low - b.h * 0.04) break }
    const half = way.filter((j) => p[j + 1]! < lerp(ny, low, 0.6)), side = Math.sign(half.reduce((t, j) => t + p[j]! - nx, 0)) || dir, d = way.map((j) => side * (p[j]! - nx)); let top = 0, pit = -1
    for (let k = 1; k < d.length; k++) if (d[k]! > d[top]!) top = k; else if (d[top]! - d[k]! > Math.max(hr * 0.45, d[top]! * 0.3)) { pit = k; break }
    if (pit < 0) continue
    while (pit + 1 < d.length && d[pit + 1]! < d[pit]! - 0.5) pit++
    const y = p[way[pit]! + 1]!; if (y > lerp(ny, low, 0.68) || low - y < b.h * 0.25 || d[pit]! < -hr * 0.3) continue
    let from = top; while (from > 0 && d[from]! > Math.max(d[pit]!, hr * 0.2)) from--
    const [sx, sy] = [p[way[from]!]!, p[way[from]! + 1]!]; let hand = top, reach = 0
    for (let k = from; k <= pit; k++) { const l = Math.hypot(p[way[k]!]! - sx, p[way[k]! + 1]! - sy); if (l > reach) { reach = l; hand = k } }
    if (reach < hr * 0.9) continue
    arms.push([sx, sy, p[way[hand]!]!, p[way[hand]! + 1]!]); for (let k = from + 1; k < pit; k++) cut.add(way[k]!)
  }
  const q: number[] = []; for (let k = 0; k < n; k++) if (!cut.has(k * 2)) q.push(p[k * 2]!, p[k * 2 + 1]!)
  // two feet with daylight between them
  const m = q.length / 2, cx = b.x + b.w / 2, neck = (() => { let k0 = 0; for (let k = 1; k < m; k++) if (Math.hypot(q[k * 2]! - nx, q[k * 2 + 1]! - ny) < Math.hypot(q[k0 * 2]! - nx, q[k0 * 2 + 1]! - ny)) k0 = k; return k0 })(), sole = (s: number) => { let k0 = -1; for (let k = 0; k < m; k++) if ((q[k * 2]! - cx) * s > 0 && (k0 < 0 || q[k * 2 + 1]! > q[k0 * 2 + 1]!)) k0 = k; return k0 }, L = sole(-1), R = sole(1); let body: Path | null = path(q)
  if (L >= 0 && R >= 0) {
    const order = (k: number) => (k - neck + m) % m, [i0, i1] = [order(L), order(R)].sort((x, y) => x - y) as [number, number]; let c = (i0 + neck) % m
    for (let k = i0; k <= i1; k++) { const j = (k + neck) % m; if (q[j * 2 + 1]! < q[c * 2 + 1]!) c = j }
    const cy = q[c * 2 + 1]!, x = q[c * 2]!
    if (cy < Math.min(q[L * 2 + 1]!, q[R * 2 + 1]!) - (low - ny) * 0.2 && cy > lerp(ny, low, 0.25) && Math.abs(q[L * 2]! - q[R * 2]!) > hr * 0.4) { legs.push([x - hr * 0.15, cy, q[L * 2]!, q[L * 2 + 1]!], [x + hr * 0.15, cy, q[R * 2]!, q[R * 2 + 1]!]); body = within(q, [b.x - 9, b.y - 9, b.x + b.w + 9, b.y - 9, b.x + b.w + 9, cy + 1, b.x - 9, cy + 1]) }
  }
  return body && (arms.length || legs.length) ? { p: body, arms, legs } : null
}

/** The room a stroke encloses, if it encloses any: the whole of it, or the loop it begins or ends with. */
export function ring(s: CleanStroke): Path | null {
  if (roomy(s.pts)) { const p = s.pts, n = p.length; if (s.closed || Math.hypot(p[0]! - p[n - 2]!, p[1]! - p[n - 1]!) < (s.box.w + s.box.h) * 0.3) return p }
  const p = s.closed ? null : loopIn(s.pts)
  return p && roomy(p) ? p : null
}
/** The same for clothes, which may be triangles. */
const garment = (s: CleanStroke): Path | null => { const p = s.pts, n = p.length; return area(p) > s.box.w * s.box.h * 0.36 && (s.closed || Math.hypot(p[0]! - p[n - 2]!, p[1]! - p[n - 1]!) < (s.box.w + s.box.h) * 0.2) ? p : ring(s) }

const indexNear = (p: Path, x: number, y: number) => { let m = 0, d = Infinity; for (let k = 0; k < p.length; k += 2) { const q = Math.hypot(p[k]! - x, p[k + 1]! - y); if (q < d) { d = q; m = k / 2 } } return m }

/** The stick man's bones: from the recogniser's parts where it has them, otherwise from the lines themselves. */
/** Nobody is painted with more arms, or more legs, than this; what is left over stays as it was drawn. */
const LIMBS = 8
export function readFigure(o: SceneObject, strokes: CleanStroke[], by: Map<string, CleanStroke[]>): Build {
  const b = o.box, foot = b.y + b.h, role = (r: string) => by.get(r) ?? [], used = new Set<CleanStroke>()
  let head = o.parts.head, headS: CleanStroke | undefined = role('head')[0]
  const tails: { s: CleanStroke; p: Path }[] = []
  if (!head || !headS) {
    // the topmost ring that is not a halo; whatever the same stroke goes on to draw belongs to the body
    const rings = (headS ? [headS] : strokes.filter((s) => !s.role || s.role === 'outline')).map((s) => ({ s, p: ring(s) })).filter((q): q is { s: CleanStroke; p: Path } => !!q.p).map((q) => ({ ...q, b: box(q.p) }))
      .filter(({ b: q }) => q.w < q.h * 1.8 && q.h < q.w * 2.2 && Math.max(q.w, q.h) > b.h * 0.05 && q.h < b.h * 0.72 && q.y + q.h / 2 < b.y + b.h * 0.6)
      .filter(({ b: q }, _, all) => !all.some(({ b: z }) => z !== q && z.w > q.w * 1.6 && q.x > z.x && q.x + q.w < z.x + z.w && q.y > z.y && q.y + q.h < z.y + z.h)).sort((p, q) => p.b.y + p.b.h / 2 - q.b.y - q.b.h / 2)
    // when nothing else will do, a head that fills most of the drawing
    const top = rings[0] ?? strokes.filter((s) => !s.role || s.role === 'outline').map((s) => ({ s, p: ring(s) })).filter((q): q is { s: CleanStroke; p: Path } => !!q.p).map((q) => ({ ...q, b: box(q.p) })).filter(({ b: q }) => q.w < q.h * 1.6 && q.h < q.w * 2.2 && q.w * q.h > b.w * b.h * 0.2).sort((p, q) => q.b.w * q.b.h - p.b.w * p.b.h)[0]
    if (top) {
      headS = top.s; head ??= [top.b.x + top.b.w / 2, top.b.y + top.b.h / 2, (top.b.w + top.b.h) / 4]
      const n = top.s.pts.length, m = top.p.length
      if (m < n * 0.8) { const rest = top.s.pts.slice(Math.min(n - 4, m - 2)); if (rest.length > 6) tails.push({ s: top.s, p: rest }) }
    } else head ??= [b.x + b.w / 2, b.y + b.h * 0.11, b.h * 0.11]
  }
  let [hx, hy, hr] = head as [number, number, number], hw = hr, hh = hr
  const round = headS && ring(headS)
  if (round) { const q = box(round); if (Math.abs(q.x + q.w / 2 - hx) < hr * 0.6 && Math.abs(q.y + q.h / 2 - hy) < hr * 0.6 && q.w > hr && q.h > hr) { hx = q.x + q.w / 2; hy = q.y + q.h / 2; hw = q.w / 2; hh = q.h / 2; hr = (hw + hh) / 2 } }
  const below = hy + hh
  if (headS) { by.set('head', [headS]); used.add(headS) }
  const wings = winged(strokes.filter((s) => s !== headS), hx, hy, hr, foot); for (const s of wings) used.add(s)
  // hair hangs down beside the face and touches nothing below; an arm raised to the head comes from the body
  const tress = strokes.filter((s) => {
    if (s === headS || used.has(s) || s.closed || !s.thin || ['body', 'leg', 'eye', 'mouth', 'nose', 'skirt', 'dress'].includes(s.role)) return false
    const p = s.pts, n = p.length, up = p[1]! < p[n - 1]!, x0 = p[up ? 0 : n - 2]! - hx, y0 = p[up ? 1 : n - 1]! - hy, x1 = p[up ? n - 2 : 0]! - hx, y1 = p[up ? n - 1 : 1]! - hy
    return Math.abs(x0) > hw * 0.35 && Math.abs(x0) < hw * 1.5 && y0 > -hh * 1.4 && y0 < hh * 0.7 && y1 > hh * 0.15 && y1 - y0 > hh * 0.6 && s.box.w < s.box.h * 1.1 && x0 * x1 > 0 && Math.abs(x1) > hw * 0.55 && Math.abs(x1) < hw * 2.6
      && !strokes.some((q) => q !== s && q !== headS && (q.role === 'body' || q.closed) && q.box.y + q.box.h > below && gap(q.pts.slice(indexNear(q.pts, x1 + hx, y1 + hy) * 2), [x1 + hx, y1 + hy]) < hw * 0.2)
  })
  for (const s of tress) used.add(s)
  for (const [k, v] of by) if (v.some((s) => tress.includes(s))) by.set(k, v.filter((s) => !tress.includes(s)))
  const free = strokes.filter((s) => s !== headS && !used.has(s))
  const halo = free.find((s) => s.role === 'halo') ?? free.find((s) => (s.role === '' || s.role === 'outline') && s.box.w > s.box.h * 1.4 && s.box.w > hw * 0.6 && s.box.w < hw * 4.5 && Math.abs(mid(s)[0] - hx) < hw * 1.3 && s.box.y + s.box.h < hy - hh * 0.92 && (s.closed || gap(s.pts, s.pts.slice(-2)) < s.box.w * 0.45)) ?? null
  if (halo) used.add(halo)
  // somebody who sits cross-legged: loops on the ground, much wider than a pair of shoes and with no legs above them
  const lows = free.filter((s) => !used.has(s) && (['', 'outline', 'leg', 'body'].includes(s.role) || (s.role === 'arm' && s.closed))).map((s) => ({ s, p: s.closed ? s.pts : loopIn(s.pts) ?? (roomy(s.pts) && gap(s.pts, s.pts.slice(-2)) < Math.max(s.box.w, s.box.h) * 0.7 ? s.pts : null) })).filter((q): q is { s: CleanStroke; p: Path } => { if (!q.p) return false; const z = box(q.p); return z.y > lerp(below, foot, 0.36) && z.y + z.h > lerp(below, foot, 0.85) && z.w > hr * 0.8 && z.h < (foot - below) * 0.64 })
  const reach = lows.length ? [Math.min(...lows.map((q) => box(q.p).x)), Math.max(...lows.map((q) => box(q.p).x + box(q.p).w))] as [number, number] : null, seat = reach && reach[1] - reach[0] > hr * 2.3 && reach[0] < hx && reach[1] > hx && free.filter((s) => !used.has(s) && !lows.some((q) => q.s === s) && s.box.y + s.box.h > lerp(below, foot, 0.6) && s.box.h > (foot - below) * 0.25).length < 2 ? reach : null
  if (seat) { const own = lows.filter((q) => q.p.length > q.s.pts.length * 0.9).map((q) => q.s); for (const s of own) used.add(s); by.set('leg', [...new Set([...role('leg'), ...own])]) }
  const rest = strokes.filter((s) => s !== headS && !used.has(s) && (!s.role || s.role === 'outline') && Math.hypot(mid(s)[0] - hx, mid(s)[1] - hy) > hr * 1.05)
  const cloth = [...role('skirt'), ...role('dress'), ...role('body').filter((s) => garment(s)), ...(o.parts.body ? [] : rest.filter((s) => { const p = garment(s), q = p && box(p); return q && q.h > b.h * 0.22 && q.y > hy && q.y < lerp(below, foot, 0.45) && (q.w < q.h * 1.7 || q.y < lerp(below, foot, 0.2)) }))].filter((s) => !used.has(s) && !(seat && lows.some((q) => q.s === s))).sort((p, q) => q.box.h - p.box.h)[0]
  const sk = o.parts.skirt, whole = cloth ? garment(cloth) ?? cloth.pts : null, bits = whole && unlimb(whole, hx, below, hr), loop = bits?.p ?? whole ?? (sk && sk.length >= 6 ? path(sk.slice(0, 6)) : null)
  // what widens toward its hem is a dress, anything else a body
  const wide = (k: number) => { const q = loop && box(loop), s = q && spanAt(loop, q.y + q.h * k); return s ? s[1] - s[0] : 0 }, flares = !!loop && (role('skirt').length + role('dress').length > 0 || !cloth || wide(0.86) > wide(0.28) * 1.4), dress = flares ? loop : null, trunk = flares ? null : loop
  if (cloth) { used.add(cloth); if (!cloth.role || cloth.role === 'outline') by.set(flares ? 'dress' : 'body', [...role(flares ? 'dress' : 'body'), cloth]) }
  const lines = [...rest.filter((s) => !used.has(s)).map((s) => ({ s, p: s.pts })), ...tails], legs = chunks(o.parts.legs, 4).slice(0, LIMBS), arms = chunks(o.parts.arms, 4).slice(0, LIMBS).filter((q) => !tress.some((s) => { const n = s.pts.length; return Math.min(gap(q.slice(2), s.pts), gap(q.slice(2), s.pts.slice(n - 2))) < hr * 0.12 }))
  if (bits) { if (!o.parts.arms) arms.push(...bits.arms); if (!o.parts.legs) legs.push(...bits.legs) }
  let spine = o.parts.body
  if (!spine) {
    const down = [...role('body').filter((s) => !used.has(s)).map((s) => ({ s, p: s.pts })), ...lines].filter((q) => !q.s.closed).map(({ s, p }) => { const n = p.length, up = p[1]! < p[n - 1]!; return { s, t: up ? [p[0]!, p[1]!] : [p[n - 2]!, p[n - 1]!], e: up ? [p[n - 2]!, p[n - 1]!] : [p[0]!, p[1]!] } })
      .filter((q) => Math.hypot(q.t[0]! - hx, q.t[1]! - below) < hr * 1.1 + b.h * 0.05 && q.e[1]! - q.t[1]! > b.h * 0.14).sort((p, q) => Math.abs(p.e[0]! - p.t[0]!) / (p.e[1]! - p.t[1]!) - Math.abs(q.e[0]! - q.t[0]!) / (q.e[1]! - q.t[1]!))[0]
    if (down && !loop) {
      const cutAt = lerp(below, foot, 0.62), end = Math.min(down.e[1]!, cutAt)
      spine = [down.t[0]!, down.t[1]!, lerp(down.t[0]!, down.e[0]!, (end - down.t[1]!) / (down.e[1]! - down.t[1]!)), end]; used.add(down.s); by.set('body', [down.s])
      // a back that runs on to the ground is also a leg
      if (!o.parts.legs && !seat && down.e[1]! > cutAt + (foot - cutAt) * 0.4) legs.push([spine[2]!, spine[3]!, down.e[0]!, down.e[1]!])
    } else spine = loop ? [hx, below, box(loop).x + box(loop).w / 2, Math.min(box(loop).y + box(loop).h, lerp(below, foot, 0.8))] : [hx, below, hx + (b.x + b.w / 2 - hx) * 0.5, lerp(below, foot, 0.56)]
  }
  const [nx, ny, px, py] = spine as [number, number, number, number], X = (y: number) => lerp(nx, px, (y - ny) / (py - ny || 1)), laps: Path[] = []
  // crossed legs are drawn as loops on the ground
  const loops = (p: Path): Path | null => { const q = box(p); if (q.y + q.h / 2 < lerp(ny, foot, 0.6) || q.w < hr * 0.6) return null; let L = 0; for (let k = 2; k < p.length; k += 2) L += Math.hypot(p[k]! - p[k - 2]!, p[k + 1]! - p[k - 1]!); return L > Math.max(q.w, q.h) * 2.3 ? p : null }
  if (!o.parts.legs) for (const s of by.get('body') ?? []) if (!s.closed && s !== cloth) { const p = loopIn(s.pts), q = p && loops(p); if (q) laps.push(s.pts.slice(Math.max(0, indexNear(s.pts, q[0]!, q[1]!) * 2))) }
  // one line right across the body is two arms
  const split = (list: number[][], y: number) => list.flatMap(([x0, y0, x1, y1]) => { const c = X(y), far = hr * 0.5; return (x0! - c) * (x1! - c) < 0 && Math.abs(x0! - c) > far && Math.abs(x1! - c) > far ? [[c, y, x0!, y0!], [c, y, x1!, y1!]] : [Math.abs(x0! - X(y0!)) > Math.abs(x1! - X(y1!)) + far && y0! > y1! - 1 ? [x1!, y1!, x0!, y0!] : [x0!, y0!, x1!, y1!]] })
  const spare = new Set<CleanStroke>([...(o.parts.arms ? role('arm').slice(LIMBS) : []), ...(o.parts.legs ? role('leg').slice(LIMBS) : [])]), level = ny + (py - ny) * 0.25
  if (!o.parts.arms || !o.parts.legs) for (const { s, p } of [...[...role('arm'), ...role('leg')].map((s) => ({ s, p: s.pts })), ...lines]) {
    if (used.has(s) && !tails.some((t) => t.p === p)) continue
    let my = 0
    for (let k = 1; k < p.length; k += 2) my += p[k]!
    my /= p.length / 2
    const n = p.length, q = [p[0]!, p[1]!, p[n - 2]!, p[n - 1]!] as const, low = Math.max(q[1], q[3]), leg = s.role === 'leg' || (s.role !== 'arm' && low > py + (foot - py) * 0.35 && my > ny + (py - ny) * 0.75)
    if (leg && !o.parts.legs) {
      const lap = loops(p)
      if (lap) { if (laps.length < LIMBS) { laps.push(lap); by.set('leg', [...role('leg'), s]) } else spare.add(s); continue }
      const top = p.reduce((m, v, k) => (k % 2 && v < p[m]! ? k : m), 1), both = Math.min(q[1], q[3]) > p[top]! + (foot - py) * 0.4
      if (legs.length + (both ? 2 : 1) > LIMBS) { spare.add(s); continue }
      if (both) legs.push([p[top - 1]!, p[top]!, q[0], q[1]], [p[top - 1]!, p[top]!, q[2], q[3]])
      else legs.push(q[1] < q[3] ? [...q] : [q[2], q[3], q[0], q[1]])
      if (!s.role) by.set('leg', [...role('leg'), s])
    } else if (!leg && !o.parts.arms && my > hy && my < py + hr && !s.closed && Math.max(s.box.w, s.box.h) > hr * 0.6 && Math.min(Math.hypot(q[0] - X(q[1]), 0), Math.hypot(q[2] - X(q[3]), 0), (q[0] - X(q[1])) * (q[2] - X(q[3])) < 0 ? 0 : 1e9) < hr * 1.2) { if (split([...arms, [...q]], level).length > LIMBS) { spare.add(s); continue } arms.push([...q]); if (!s.role) by.set('arm', [...role('arm'), s]) }
  }
  if (spare.size) for (const k of ['arm', 'leg']) if (by.has(k)) by.set(k, role(k).filter((s) => !spare.has(s)))
  if (seat) legs.length = 0
  return { hx, hy, hw, hh, nx, ny, px, py, dress, trunk, tress, foot, laps, seat, wings, halo, suit: bits && cloth ? cloth : null, arms: split(arms, level).slice(0, LIMBS), legs: legs.flatMap(([x0, y0, x1, y1]) => [y0! < y1! ? [x0!, y0!, x1!, y1!] : [x1!, y1!, x0!, y0!]]) }
}

interface Limb { a: Pt; j: Pt; b: Pt; s: number; d?: number }
/** The person who could have stood for the doodle: U is their full height, g runs from the pit of the neck to the crotch and half a shoulder across. */
interface Body { U: number; kid: boolean; stands: boolean; go: number; head: Frame; kx: number; ky: number; g: Frame; girth: number; nk: number; arms: Limb[]; legs: Limb[]; foot: number }

/**
 * People draw heads three times too big, bodies too short and arms like twigs. The crown, the soles, the hands and the
 * lean of the back stay where they were drawn; with imagination everything between them grows toward nature.
 */
function embody(e: Easel, o: SceneObject, B: Build, strokes: CleanStroke[], lady: boolean, long = 0): Body {
  const grow = ramp(e.scene.imagination, 0.05, 0.8), { hx, hy, hw, hh } = B
  let dx = B.nx - hx, dy = B.ny - hy
  const dl = Math.hypot(dx, dy) || 1
  if (dl < hh * 0.4) { dx = 0; dy = 1 } else { dx /= dl; dy /= dl }
  const cx = hx - dx * hh, cy = hy - dy * hh, H = Math.max(B.foot - cy, hh * 2.4), lean = Math.atan2(B.nx - B.px, B.py - B.ny), stands = B.foot - B.py > H * 0.12 && Math.abs(lean) < 0.5 && dy > 0.75 && !B.laps.length && !B.seat
  const kid = hh * 2 > H * 0.42 || e.scene.objects.some((q) => q.kind === 'figure' && q !== o && q.box.h > o.box.h * 1.3), tall = !kid && e.scene.objects.some((q) => q.kind === 'figure' && q !== o && q.box.h * 1.3 < o.box.h)
  const U = stands ? H : B.seat ? Math.max(H / 0.55, hh * 3) : clamp(Math.hypot(B.px - B.nx, B.py - B.ny) / 0.3, hh * 2.6, Math.max(hh * 9, H * 0.5))
  const ky = lerp(1, clamp(((kid ? 0.242 : tall ? 0.156 : 0.178) * U) / (2 * hh), tall ? 0.5 : 0.6, 1), grow), ay = hh * ky, ax = lerp(hw * ky, ay * (kid ? 0.94 : 0.79 * (1 + 0.075 * long)), 0.75 * grow)
  const head = frame(cx + dx * ay, cy + dy * ay, ax, ay), px0 = cx + dx * (2 * ay + U * (kid ? 0.034 : 0.044)), py0 = cy + dy * (2 * ay + U * (kid ? 0.034 : 0.044))
  let hip: Pt = [B.px, B.py]
  if (stands) { const y = lerp(B.py, cy + H * (kid ? 0.595 : 0.525), grow * 0.92), t = (y - B.ny) / (B.py - B.ny || 1); hip = [lerp(B.nx, B.px, t), y] }
  if (B.seat) hip = [B.px, B.foot - U * 0.08]
  // a body drawn with a width keeps it
  let sw = U * (kid ? 0.1 : lady ? 0.108 : 0.128) * (o.parts.astride ? 1.12 : 1), girth = 1
  if (B.trunk) { const q = box(B.trunk), s = [0.3, 0.45, 0.6].map((k) => spanAt(B.trunk!, q.y + q.h * k)).filter((z) => z !== null), w = s.reduce((t, z) => t + z[1] - z[0], 0) / Math.max(1, s.length) / 2; if (w > 1) { sw = lerp(sw, clamp(w, U * 0.075, U * 0.24), 0.8); girth = clamp(w / (U * 0.092), 0.8, 2.2) } }
  const T = Math.max(U * 0.1, Math.hypot(hip[0] - px0, hip[1] - py0)), g = frame(px0, py0, sw, T, Math.atan2(px0 - hip[0], hip[1] - py0)), go = Math.abs(lean) > 0.14 ? Math.sign(lean) : 0
  // arms: as long as arms are, the elbow falls where it was drawn or where it would hang
  const reach = U * (kid ? 0.265 : 0.3), l1 = reach * 0.525, l2 = reach * 0.475, body = [B.px, B.py]
  const drawn = B.arms.length ? B.arms : B.seat ? [-1, 1].map((s) => [...at(g, s * 0.8, 0.1), hip[0] + s * U * 0.18, B.foot - U * 0.105]) : e.scene.imagination > 0.3 ? [-1, 1].map((s) => [...at(g, s * 0.8, 0.1), ...at(g, s * (lady ? 1.32 : 1.2), 1.02)]) : []
  const arms = drawn.map(([jx, jy, x, y]): Limb => {
    const axis = lerp(px0, body[0]!, clamp((y! - py0) / (body[1]! - py0 || 1), 0, 1)), s = Math.sign(x! - axis) || Math.sign(x! - jx!) || 1, a = at(g, s * 0.84, 0.115), L = Math.hypot(x! - jx!, y! - jy!) || 1, ux = (x! - jx!) / L, uy = (y! - jy!) / L
    let wx = x! - ux * U * 0.045, wy = y! - uy * U * 0.045, d = Math.hypot(wx - a[0], wy - a[1])
    const want = reach * (uy < -0.12 ? 0.82 : 0.93)
    if (d < want && (B.arms.length || !B.seat)) { const vx = wx - a[0], vy = wy - a[1], along = vx * ux + vy * uy, far = -along + Math.sqrt(Math.max(0, along * along - d * d + want * want)); wx += ux * far * grow; wy += uy * far * grow; d = Math.hypot(wx - a[0], wy - a[1]) }
    const D = d || 1, vx = (wx - a[0]) / D, vy = (wy - a[1]) / D, bent = B.arms.length ? bend(jx!, jy!, x!, y!, strokes) : null, k = Math.max(1, (d * 1.005) / reach), m = (l1 * l1 * k * k - l2 * l2 * k * k + d * d) / (2 * D)
    let off = Math.sqrt(Math.max(0, l1 * l1 * k * k - m * m)) * lerp(0.4, 1, grow), nx = -vy, ny = vx
    if ((B.seat && !B.arms.length ? nx * s : nx * s * 0.5 + ny) < 0) { nx = -nx; ny = -ny }
    if (bent) { nx = -vy; ny = vx; off = bent[1] * d; return { a, j: [a[0] + vx * d * bent[0] + nx * off, a[1] + vy * d * bent[0] + ny * off], b: [wx, wy], s } }
    return { a, j: [a[0] + vx * m + nx * off, a[1] + vy * m + ny * off], b: [wx, wy], s }
  })
  // legs: the weight rests on one of them, whose foot moves in under the head
  const given = B.legs.length ? B.legs : B.seat || B.laps.length || (B.dress && e.scene.imagination < 0.1) ? [] : [[hip[0], hip[1], hip[0] - U * 0.06, B.foot], [hip[0], hip[1], hip[0] + U * 0.065, B.foot]]
  const rests = given.reduce((m, q, k) => (Math.abs(q[2]! - hx) < Math.abs(given[m]![2]! - hx) - 2 ? k : m), 0)
  const legs = given.map((q, k): Limb => {
    const s = Math.sign(q[2]! - hip[0]) || (k ? 1 : -1), a = at(g, s * (0.036 * U * (0.6 + 0.4 * girth)) / sw, 0.9 + 0.1 * ramp(girth, 1, 1.5)), fx = stands && !go ? hip[0] + (q[2]! - hip[0]) * lerp(1, k === rests ? 0.6 : 0.78, grow * ramp(Math.abs(q[2]! - hip[0]), U * 0.05, U * 0.12)) : q[2]!, fy = q[3]!, b: Pt = [fx - (go || s) * U * 0.006, fy - U * 0.034]
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / L, ny = (b[0] - a[0]) / L, bent = bend(q[0]!, q[1]!, q[2]!, q[3]!, strokes), slack = (k === rests ? 0.012 : 0.034) * (nx * (go || s) > 0 ? 1 : -1)
    return { a, j: bent ? [lerp(a[0], b[0], bent[0]) + nx * bent[1] * L, lerp(a[1], b[1], bent[0]) + ny * bent[1] * L] : [lerp(a[0], b[0], 0.48) + nx * slack * L, lerp(a[1], b[1], 0.48) + ny * slack * L], b, s }
  })
  if (B.seat) for (const s of [-1, 1]) legs.push({ a: [hip[0] + s * U * 0.045, B.foot - U * 0.1], j: [hip[0] + s * clamp((B.seat[1] - B.seat[0]) / 2 - U * 0.035, U * 0.19, U * 0.25), B.foot - U * 0.082], b: [hip[0] - s * U * 0.095, B.foot - U * 0.034], s, d: -s })
  return { U, kid, stands, go, head, kx: ax / hw, ky, g, girth, nk: U * (lady || kid ? 0.0235 : 0.0305), arms, legs, foot: B.foot }
}

/* ---- who it is: nobody drew it, so it is settled by where the drawing began ---- */

const toss = (h: number, k: number) => { const v = Math.sin(h * 917.3 + k * 78.233 + 1.7) * 43758.5453; return v - Math.floor(v) }
type Wear = 'jacket' | 'jersey' | 'waistcoat' | 'smock' | 'coat' | 'dress'
/** Each row: coat or dress, trousers, accent. */
const RAILS: [Role, Role, Role][] = [['cloth', 'clothAlt', 'heart'], ['roof', 'door', 'sand'], ['petal', 'cloth', 'heart'], ['door', 'sand', 'roof'], ['foliage', 'trunk', 'petal'], ['formE', 'clothAlt', 'petal']]

/** Everything the painters of one person need to know. */
interface Sketch { e: Easel; i: number; S: number; z: Body; coat: RGB; legs: RGB; accent: RGB; linen: RGB; line: RGB; pw: number; t: Tones; big: boolean; ink: Ink; edge: (p: ArrayLike<number>, k?: number) => void }

/** A shoe seen a little from the side: heel, arch, toe. (x, y) is the sole under the ankle. */
function shoe(q: Sketch, x: number, y: number, s: number, c: RGB) {
  const { e, S, z: { U, kid } } = q, L = U * (kid ? 0.092 : 0.104), h = U * 0.044, f = frame(x, y, s * L, h)
  const p = blob(f, [-0.25, -1.1, 0.12, -1.14, 0.32, -0.7, 0.6, -0.5, 0.8, -0.2, 0.8, 0.02, 0.46, 0.05, 0.12, -0.02, -0.14, 0.05, -0.34, 0.03, -0.36, -0.5], 4)
  e.fill({ paths: [p], color: shade(c, 0.07), color2: shade(c, -0.08), grad: [...at(f, 0, -1), ...at(f, 0.1, 0.2)], mat: Material.object, bulge: 0.7, detail: 0.85, flow: { mode: 'angle', at: [0.05] } })
  if (q.big) { const l = sweep(f, [-0.35, 0.04, -0.1, 0.06, 0.14, 0, 0.5, 0.07, 0.82, 0]); q.ink.own({ pts: l, press: weigh(l, swell), width: q.pw, color: q.line, object: q.i }) }
  void S
}

/** A hand of `len`, wrist at (x, y), pointing along `dir`; thumb 1 or -1 is the side of the thumb. Fingers spread when it waves. */
function hand(q: Sketch, x: number, y: number, dir: number, len: number, thumb: number, open: boolean, far: boolean) {
  const { e, S, t } = q, f = frame(x, y, len, len * thumb, dir), flow: Flow = { mode: 'angle', at: [dir] }
  const lay = (paths: Path[]) => { const lit = (Math.cos(dir) * thumb * -0.8 + Math.sin(dir) * thumb * -S) > 0 ? -1 : 1; e.fill({ paths, color: far ? t.base : t.light, color2: far ? t.dark : t.half, grad: [...at(f, 0.3, 0.25 * lit), ...at(f, 0.4, -0.3 * lit)], mat: Material.skin, bulge: 0.75, detail: 0.95, flow }) }
  if (len < 13) return lay([ellipse(...at(f, 0.42, 0), len * 0.52, len * 0.34, dir, 12)])
  if (open && len > 24) {
    const finger = (u: number, v: number, a: number, l: number, w: number) => { const c = Math.cos(a * TURN), n = Math.sin(a * TURN), p: number[] = []; for (let k = 0; k <= 7; k++) { const d = (k / 7) * l; p.push(u + c * d, v + n * d + 0.02 * Math.sin((k / 7) * 3)) } return turnRight(ribbon(place(f, p), (k) => len * w * (k > 0.8 ? Math.sqrt(Math.max(0.02, 1 - ((k - 0.8) / 0.2) ** 2)) : 1 - 0.12 * k))) }
    return lay([turnRight(blob(f, [-0.08, -0.15, 0.16, -0.18, 0.42, -0.235, 0.52, -0.12, 0.54, 0.08, 0.45, 0.2, 0.24, 0.21, -0.08, 0.15], 4)), finger(0.4, -0.18, -17, 0.36, 0.045), finger(0.46, -0.07, -6, 0.46, 0.051), finger(0.47, 0.045, 3, 0.5, 0.053), finger(0.42, 0.15, 13, 0.46, 0.05), finger(0.14, 0.15, 50, 0.4, 0.056)])
  }
  lay([turnRight(blob(f, open ? [-0.06, -0.13, 0.2, -0.19, 0.5, -0.23, 0.8, -0.16, 1.0, 0, 0.82, 0.13, 0.5, 0.18, 0.62, 0.38, 0.5, 0.46, 0.2, 0.24, -0.06, 0.13] : [-0.08, -0.15, 0.18, -0.175, 0.42, -0.21, 0.66, -0.17, 0.88, -0.05, 0.98, 0.08, 0.88, 0.15, 0.68, 0.11, 0.54, 0.13, 0.63, 0.28, 0.56, 0.36, 0.4, 0.31, 0.18, 0.2, -0.08, 0.15], 4))])
  if (len > 34) for (const v of [-0.09, 0.0]) { const l = sweep(f, [0.5, v, 0.7, v + 0.03, 0.88, v + 0.1], 3); q.ink.own({ pts: l, press: weigh(l, swell), width: clamp(len * 0.035, 1.4, 3.5), color: q.t.dark, role: 'detail', object: q.i }) }
}

/** An arm in its sleeve. `cuff`: how much of it the sleeve covers. */
function arm(q: Sketch, l: Limb, sleeve: RGB, cuff: number, fat: number, part?: number) {
  const { e, S, z: { U, kid }, t } = q, far = l.s === S, mix3 = (k: number): Pt => [lerp(l.a[0], l.j[0], k), lerp(l.a[1], l.j[1], k)], mix4 = (k: number): Pt => [lerp(l.j[0], l.b[0], k), lerp(l.j[1], l.b[1], k)]
  const spine = curve([...l.a, ...mix3(0.6), ...mix3(0.92), ...mix4(0.1), ...mix4(0.5), ...l.b], false, 4), dir = Math.atan2(l.b[1] - l.j[1], l.b[0] - l.j[0]), up = Math.sin(dir) < -0.35
  // the thumb is on the side of the body, or on top when the arm is held out
  const nx = -Math.sin(dir), ny = Math.cos(dir), thumb = Math.abs(Math.cos(dir)) > 0.8 ? (ny < 0 ? 1 : -1) : nx * -l.s > 0 ? 1 : -1
  hand(q, l.b[0], l.b[1], dir + (up ? 0 : thumb * 0.1), U * (kid ? 0.08 : 0.092), thumb, up, far)
  if (cuff < 0.95) tube(e, piece(spine, Math.max(0, cuff - 0.12), 1), [0.0235, 0.0245, 0.0195, 0.0145].map((v) => v * U * fat), far ? mix(t.base, t.dark, 0.25) : t.base, S, { mat: Material.skin, detail: 0.8, dark: 0.1 })
  const c = far ? shade(sleeve, -0.045) : sleeve, w = cuff > 0.95 ? [0.033, 0.0345, 0.029, 0.027, 0.0225, 0.02] : cuff > 0.5 ? [0.033, 0.0345, 0.0305, 0.031] : [0.033, 0.039, 0.0385, 0.033]
  const form = tube(e, cuff < 0.95 ? piece(spine, 0, cuff) : spine, w.map((v) => v * U * fat), c, S, { detail: q.big ? 0.6 : 0.8, part, bulge: part ? 0.65 : undefined })
  q.ink.over(form); q.edge(piece(form, 0.16, 0.47), 0.8); if (q.big) q.edge(piece(form, 0.53, 0.84), 0.8)
  if (q.big && cuff > 0.5) {
    // cloth gathers where the arm bends
    const [x, y] = l.j, k = U * 0.03 * fat
    for (const d of [-0.3, 0.35]) { const p = sweep(frame(x, y, k, k, dir), [d - 0.2, -0.75, d, -0.2, d - 0.05, 0.45], 4); q.ink.own({ pts: p, press: weigh(p, swell), width: q.pw * 0.7, color: shade(c, -0.19), role: 'detail', object: q.i }) }
  }
}

/** One leg: trousers or bare, down to the shoe. */
function leg(q: Sketch, l: Limb, c: RGB, bare: boolean, shoeC: RGB, from: number, shorts: RGB | null) {
  const { e, S, z: { U, kid, girth, go } } = q, far = l.s === S, fat = Math.min(1.28, lerp(1, girth, 0.5)), k0 = clamp((from - l.a[1]) / (l.j[1] - l.a[1] || 1), 0, 0.9), spine = [lerp(l.a[0], l.j[0], k0), lerp(l.a[1], l.j[1], k0), lerp(l.a[0], l.j[0], lerp(k0, 1, 0.55)), lerp(l.a[1], l.j[1], lerp(k0, 1, 0.55)), ...l.j, lerp(l.j[0], l.b[0], 0.5) + (go || l.s) * U * 0.004, lerp(l.j[1], l.b[1], 0.5), ...l.b]
  shoe(q, l.b[0], l.b[1] + U * 0.034, l.d ?? (go || l.s), shoeC)
  const w = bare ? [0.044, 0.038, 0.0285, 0.031, 0.022, 0.0155] : kid ? [0.05, 0.046, 0.039, 0.036, 0.033] : [0.053, 0.05, 0.041, 0.038, 0.035, 0.0335]
  const form = tube(e, spine, w.map((v) => v * U * fat), far ? shade(c, -0.05) : c, S, { mat: bare ? Material.skin : Material.cloth, detail: q.big ? 0.6 : 0.8 })
  q.ink.over(form); q.edge(l.s < 0 ? piece(form, 0.06, 0.47) : piece(form, 0.53, 0.94), far ? 0.95 : 0.7); if (q.big) q.edge(l.s < 0 ? piece(form, 0.54, 0.84) : piece(form, 0.16, 0.46), 0.6)
  if (shorts) { const p = tube(e, spine.slice(0, 6).flatMap((v, k) => (k < 4 ? [v] : [lerp(v, l.b[k - 4]!, 0.04)])), [0.05, 0.05, 0.048, 0.047].map((v) => v * U), far ? shade(shorts, -0.05) : shorts, S, { detail: 0.8 }); q.ink.over(p); q.edge(l.s < 0 ? piece(p, 0.1, 0.47) : piece(p, 0.53, 0.9), 0.8) }
  if (q.big && !bare) {
    const k = U * 0.036, p = sweep(frame(l.j[0], l.j[1], k, k, 0), [-0.85 * l.s, -0.2, 0, 0.1, 0.7 * l.s, -0.12], 4), h = sweep(frame(l.b[0], l.b[1], k, k, 0), [-0.75, -0.35, -0.1, -0.12, 0.6, -0.3], 4)
    for (const f of [p, h]) q.ink.own({ pts: f, press: weigh(f, swell), width: q.pw * 0.7, color: shade(c, -0.18), role: 'detail', object: q.i })
  }
}

/** What this person has on, over a body that is there: neck first, then cloth from the skin outward. */
function clothe(q: Sketch, wear: Wear, B: Build, dice: (k: number) => number, lady: boolean): number {
  const { e, i, S, z, coat, accent, linen, line, big, edge, pw, t } = q, { g, U, nk, girth, kid } = z, c = frame(g.x, g.y, U, U, g.rot), part = e.part(), W = (uv: number[], per = 4) => blob(g, uv, per), C = (uv: number[], per = 4) => blob(c, uv, per)
  const cut = (paths: Path[], color: RGB, o: { to?: RGB; grad?: Fill['grad']; part?: number; detail?: number; bulge?: number; flow?: Flow } = {}) => e.fill({ paths, color, color2: o.to, grad: o.grad, mat: Material.cloth, bulge: o.bulge ?? 0.65, part: o.part ?? part, detail: o.detail ?? (big ? 0.55 : 0.75), flow: o.flow })
  const waist = (lady ? 0.62 : kid ? 0.8 : 0.73) * girth, hip = (lady ? 0.86 : 0.8) * lerp(1, girth, 0.9), down: Flow = { mode: 'angle', at: [g.rot + Math.PI / 2 - 0.08 * S], force: 0.85 }, n = nk / U
  // the neck stands behind the collar, darker under the jaw
  const top = (z.head.y + z.head.ay * 0.62 - g.y) / U
  e.fill({ paths: [path(place(c, [-n, top, n, top, n * 1.02, -0.012, n * 1.7, 0.012, 0.045, 0.03, 0, 0.075, -0.045, 0.03, -n * 1.7, 0.012, -n * 1.02, -0.012]))], color: mix(t.base, t.half, 0.5), color2: mix(t.half, t.dark, 0.7), grad: [...at(c, -S * n, 0), ...at(c, S * n, 0)], mat: Material.skin, bulge: 0.5, detail: 0.8, flow: { mode: 'angle', at: [Math.PI / 2] } })
  if (nk > 4) e.fill({ paths: [blob(frame(z.head.x + S * nk * 0.12, z.head.y + z.head.ay * 0.98, nk * 0.97, U * 0.02), [-1, -1, 1, -1, 0.96, 0.5, 0.2, 1.0, -0.9, 0.2], 3)], color: mix(t.dark, t.deep, 0.15), mat: Material.skin, bulge: 0.4, detail: 0.85 })

  const trunk = (hem: number, flare: number, w = waist, h = hip) => W([-0.2, -0.045, -0.5, -0.01, -0.83, 0.05, -0.99, 0.17, -0.9, 0.34, -w, 0.6, -h, 0.86, -flare, hem - 0.02, -flare * 0.97, hem + 0.012, -flare * 0.5, hem + 0.036, 0, hem + 0.045, flare * 0.5, hem + 0.036, flare * 0.97, hem + 0.012, flare, hem - 0.02, h, 0.86, w, 0.6, 0.9, 0.34, 0.99, 0.17, 0.83, 0.05, 0.5, -0.01, 0.2, -0.045])
  const g0: [number, number, number, number] = [...at(g, -S * 0.7, 0.2), ...at(g, S * 0.95, 0.5)]
  /** The body of a garment: lit side, shaded side, and the pull of the cloth between shoulder and waist. */
  const base = (col: RGB, hem: number, flare: number) => {
    const p = trunk(hem, flare), lit = shade(col, 0.055), dim = shade(col, -0.105)
    q.ink.over(p); cut([p], lit, { to: dim, grad: g0, flow: down })
    cut([W([S * 0.62, 0.03, S * 0.4, 0.22, S * 0.36, 0.5, S * 0.44, 0.8, S * 0.38, hem - 0.02, S * 0.4, hem + 0.02, S * flare * 0.9, hem + 0.006, S * flare * 0.93, hem - 0.03, S * hip, 0.86, S * waist, 0.6, S * 0.9, 0.34, S * 0.98, 0.17, S * 0.83, 0.05])], blend(lit, dim, 0.66), { to: shade(col, -0.17), grad: [...at(g, S * 0.36, 0.4), ...at(g, S * 0.92, 0.46)], flow: down })
    if (big) {
      const fold = (uv: number[], w: number, tone: number) => cut([ribbon(sweep(g, uv, 5), (k) => U * w * Math.sin(Math.PI * clamp(k * 0.94 + 0.03, 0, 1)))], shade(col, tone), { detail: 0.7, flow: { mode: 'contour', force: 0.7 } })
      fold([-S * 0.8, 0.36, -S * 0.5, 0.5, -S * 0.16, 0.6], 0.0055, -0.1); fold([-S * 0.52, 0.1, -S * 0.58, 0.32, -S * 0.5, 0.52], 0.012, 0.11); fold([-S * waist * 0.9, 0.64, -S * 0.5, 0.72, -S * 0.1, 0.7], 0.006, -0.1)
    }
    return p
  }
  const sides = (p: Path) => { edge(piece(p, 0.06, 0.38), S < 0 ? 1.05 : 0.75); edge(piece(p, 0.62, 0.94), S > 0 ? 1.05 : 0.75); edge(piece(p, 0.38, 0.62), 0.75) }
  const stroke = (f: Frame, uv: number[], k: number, col: RGB) => { const p = sweep(f, uv, 4); q.ink.own({ pts: p, press: weigh(p, swell), width: pw * k, color: col, role: 'detail', object: i }) }
  const button = (u: number, v: number) => { if (big) e.fill({ paths: [ellipse(...at(c, u, v), U * 0.0062, U * 0.0062, 0, 8)], color: mix(accent, line, 0.35), mat: Material.object, bulge: 1, detail: 1 }) }
  const collar = (col: RGB, spread: number) => { for (const s of [-S, S]) cut([C([s * 0.018, -0.03, s * 0.036, -0.012, s * (0.05 + spread), 0.02, s * (0.032 + spread * 0.6), 0.047, s * 0.004, 0.03, s * 0.016, 0.006], 3)], s === S ? shade(col, -0.09) : shade(col, 0.03), { part: e.part(), detail: 0.9, bulge: 0.5 }) }
  const kerchief = (col: RGB) => {
    cut([C([-0.034, -0.03, 0, -0.012, 0.034, -0.03, 0.04, 0.0, 0.02, 0.022, -0.02, 0.022, -0.04, 0.0], 3)], shade(col, 0.03), { to: shade(col, -0.12), grad: [...at(c, -S * 0.03, 0), ...at(c, S * 0.035, 0.01)], part: e.part(), detail: 0.85, bulge: 0.8 })
    cut([C([S * 0.004, 0.012, S * 0.026, 0.06, S * 0.034, 0.115, S * 0.014, 0.122, S * 0.004, 0.07, -S * 0.01, 0.03], 3)], shade(col, -0.07), { part: e.part(), detail: 0.85, bulge: 0.7 })
  }

  if (wear === 'dress') {
    // bodice on the body, skirt to the hem that was drawn
    const p = B.dress, b = p ? box(p) : { x: g.x - U * 0.14, y: g.y, w: U * 0.28, h: lerp(g.y, z.foot, 0.64) - g.y }, foot = Math.max(b.y + b.h, at(g, 0, 1.18)[1]), low: number[] = []
    if (p) for (let k = 0; k < p.length; k += 2) if (p[k + 1]! > b.y + b.h * 0.86) low.push(p[k]!)
    const x0 = low.length > 1 ? Math.min(...low) : b.x, x1 = low.length > 1 ? Math.max(...low) : b.x + b.w, mx = (x0 + x1) / 2, hw = clamp((x1 - x0) / 2, U * 0.1, U * 0.4), wy = at(g, 0, 0.6)[1], tall = foot - wy
    const side = (s: number): number[] => { const a = at(g, s * waist, 0.6), x = mx + s * hw, y = foot - U * 0.012; return [...place(g, [s * 0.3, -0.03, s * 0.55, 0.0, s * 0.84, 0.05, s * 0.94, 0.15, s * 0.84, 0.32]), ...a, lerp(a[0], x, 0.3) + s * U * 0.013, lerp(a[1], y, 0.24), lerp(a[0], x, 0.68) + s * U * 0.01, lerp(a[1], y, 0.62), x, y] }
    const hem: number[] = [], wave = (k: number) => foot + U * (0.016 * Math.sin(Math.PI * k) + 0.0055 * Math.cos(k * Math.PI * 7))
    for (let k = 0; k <= 8; k++) hem.push(lerp(mx - hw, mx + hw, k / 8), wave(k / 8))
    const L = curve(side(-1), false, 4), R = curve(side(1), false, 4), back: number[] = []; for (let k = R.length - 2; k >= 0; k -= 2) back.push(R[k]!, R[k + 1]!)
    const gown = path([...L, ...curve(hem, false, 3), ...back, ...sweep(c, [0.026, 0.012, 0.012, 0.032, 0, 0.036, -0.012, 0.032, -0.026, 0.012], 3)]), lit = shade(coat, 0.055), dim = shade(coat, -0.11)
    q.ink.over(gown); cut([gown], lit, { to: dim, grad: [mx - S * hw * 0.75, wy, mx + S * hw * 0.95, foot], flow: { mode: 'flame', at: [mx, foot + tall * 0.4, wy - tall * 0.5], force: 0.9 }, bulge: 0.55 })
    cut([W([S * 0.6, 0.03, S * 0.34, 0.24, S * 0.3, 0.6, S * waist, 0.6, S * 0.84, 0.32, S * 0.94, 0.15])], blend(lit, dim, 0.5), { to: shade(coat, -0.16), grad: [...at(g, S * 0.34, 0.3), ...at(g, S * 0.9, 0.36)], flow: down })
    const pleat = (k: number, w: number, tone: number) => { const kk = S > 0 ? k : 1 - k, a = at(g, lerp(-waist, waist, lerp(0.5, kk, 0.8)), 0.62), x = lerp(mx - hw, mx + hw, kk), s = curve([...a, lerp(a[0], x, 0.42) + (kk - 0.5) * U * 0.02, lerp(a[1], foot, 0.45), x, wave(kk) - U * 0.003], false, 5); cut([ribbon(s, (v) => U * w * (0.12 + 0.88 * v ** 1.3) * (hw / (U * 0.19)))], shade(coat, tone), { detail: 0.6, bulge: 0.55, flow: { mode: 'contour', force: 0.9 } }) }
    if (U > 130) for (const [k, w, tone] of big ? ([[0.1, 0.009, -0.06], [0.24, 0.015, 0.1], [0.4, 0.011, -0.1], [0.53, 0.014, 0.05], [0.68, 0.016, -0.15], [0.84, 0.014, -0.2]] as const) : ([[0.24, 0.016, 0.09], [0.45, 0.013, -0.11], [0.72, 0.018, -0.17]] as const)) pleat(k, w, tone)
    const style = Math.floor(dice(9) * 4)
    if (style === 1 && U > 150) {
      // an apron, tied behind
      const y1 = lerp(wy, foot, 0.76), wd = hw * 0.56, col = mix(linen, coat, 0.06), ym = lerp(wy, y1, 0.5)
      cut([curve([...at(g, -waist * 0.72, 0.6), ...at(g, waist * 0.72, 0.6), mx + wd * 0.85, ym, mx + wd, y1 - U * 0.012, mx + wd * 0.5, y1 + U * 0.004, mx, y1 + U * 0.008, mx - wd * 0.5, y1 + U * 0.004, mx - wd, y1 - U * 0.012, mx - wd * 0.85, ym], true, 4)], col, { to: mix(col, coat, 0.45), grad: [mx - S * wd * 0.6, wy, mx + S * wd, y1], part: e.part(), bulge: 0.35, detail: 0.65, flow: { mode: 'angle', at: [Math.PI / 2] } })
      for (const k of [-0.35, 0.3]) stroke(frame(mx, wy, wd, y1 - wy), [k * 0.6, 0.12, k, 0.55, k * 1.15, 0.94], 0.8, mix(col, coat, 0.6))
    }
    cut([ribbon(sweep(g, [-waist * 1.02, 0.585, -waist * 0.4, 0.62, waist * 0.4, 0.62, waist * 1.02, 0.585], 4), () => U * (style === 2 ? 0.014 : 0.0085))], style === 1 ? linen : style === 2 ? accent : shade(coat, -0.2), { part: e.part(), detail: 0.85, bulge: 0.6, flow: { mode: 'angle', at: [g.rot] } })
    if (style === 0 || style === 3) collar(linen, style ? 0.012 : 0)
    edge(piece(L, 0.16, 1), S < 0 ? 1.05 : 0.75); edge(piece(R, 0.16, 1), S > 0 ? 1.05 : 0.75); edge(curve(hem, false, 3), 0.8)
    return part
  }
  if (wear === 'waistcoat') {
    base(linen, 1.0, hip)
    const vest = path(place(g, [-0.22, -0.02, -0.56, 0.02, -0.62, 0.14, -0.66, 0.26, -0.86, 0.38, -waist * 1.02, 0.62, -hip, 0.98, -0.4, 1.02, -0.1, 1.09, 0, 1.02, 0.1, 1.09, 0.4, 1.02, hip, 0.98, waist * 1.02, 0.62, 0.86, 0.38, 0.66, 0.26, 0.62, 0.14, 0.56, 0.02, 0.22, -0.02, 0.15, 0.18, 0, 0.42, -0.15, 0.18]))
    cut([vest], shade(coat, 0.05), { to: shade(coat, -0.14), grad: g0, part: e.part(), flow: down })
    collar(linen, 0); if (dice(8) < 0.6) kerchief(accent)
    stroke(g, [0, 0.42, 0.02, 0.7, 0, 1.03], 0.8, line); for (const v of [0.52, 0.68, 0.84]) button(0.016, v * (g.ay / U))
    edge(piece(vest, 0.03, 0.45), S < 0 ? 0.95 : 0.7); edge(piece(vest, 0.5, 0.86), S > 0 ? 0.95 : 0.7)
    return part
  }
  if (wear === 'jersey') {
    const p = base(coat, 1.0, hip * 0.97), bands = dice(7) < (kid ? 0.7 : 0.35), rib = bands ? linen : shade(coat, -0.12)
    if (bands) for (const v of big ? [0.24, 0.38, 0.52, 0.66, 0.8] : [0.32, 0.58, 0.82]) { const w = (v < 0.34 ? 0.92 : lerp(0.9, waist, ramp(v, 0.3, 0.6))) * 0.98; cut([ribbon(sweep(g, [-w, v - 0.02, -w * 0.4, v + 0.02, w * 0.4, v + 0.02, w, v - 0.02], 4), () => U * 0.0075)], linen, { to: shade(linen, -0.2), grad: g0, detail: 0.8, flow: { mode: 'angle', at: [g.rot] } }) }
    cut([ribbon(sweep(g, [-hip * 0.97, 0.985, -0.4, 1.02, 0.4, 1.02, hip * 0.97, 0.985], 4), () => U * 0.011)], shade(rib, 0.02), { to: shade(rib, -0.14), grad: g0, part: e.part(), detail: 0.85, flow: { mode: 'angle', at: [g.rot + Math.PI / 2] } })
    cut([ribbon(sweep(c, [-0.036, -0.03, -0.034, -0.002, -0.018, 0.018, 0, 0.022, 0.018, 0.018, 0.034, -0.002, 0.036, -0.03], 3), () => U * 0.0085)], shade(rib, 0.03), { to: shade(rib, -0.13), grad: g0, part: e.part(), detail: 0.9, bulge: 0.8 })
    if (!bands && dice(8) < 0.6) kerchief(accent)
    sides(p); return part
  }
  if (wear === 'smock' || wear === 'coat') {
    const long = wear === 'coat', hem = long ? 1.88 : kid ? 1.3 : 1.42, p = base(coat, hem, long ? 1.2 : 1.02)
    if (U > 130) for (const [u, tone] of [[-S * 0.42, 0.1], [S * 0.12, -0.1], [S * 0.52, -0.2]] as const) cut([ribbon(sweep(g, [u * 0.7, 0.68, u * 0.95, 0.95, u * 1.2, hem], 5), (k) => U * 0.011 * (0.2 + 0.8 * k))], shade(coat, tone), { detail: 0.65, flow: { mode: 'contour', force: 0.8 } })
    if (long) {
      stroke(g, [S * 0.1, 0.25, S * 0.12, 0.9, S * 0.1, hem + 0.03], 1, line)
      for (const v of [0.34, 0.54, 0.74]) { button(-0.026, v * (g.ay / U)); button(0.04 * S, v * (g.ay / U)) }
      for (const s of [-S, S]) cut([C([s * 0.026, -0.044, s * 0.048, -0.026, s * 0.066, 0.034, s * 0.03, 0.085, S * 0.012, 0.09, s * 0.02, 0.03], 3)], shade(coat, s === S ? -0.13 : 0.11), { part: e.part(), detail: 0.8, bulge: 0.5 })
      if (dice(8) < 0.75) kerchief(accent)
    } else {
      cut([ribbon(sweep(g, [-waist, 0.6, -waist * 0.4, 0.635, waist * 0.4, 0.635, waist, 0.6], 4), () => U * 0.0095)], mix(e.role('trunk'), line, 0.3), { part: e.part(), detail: 0.9, flow: { mode: 'angle', at: [g.rot] } })
      if (big) cut([ellipse(...at(g, 0.02, 0.632), U * 0.0115, U * 0.0125, 0, 8)], e.role('metal'), { part: e.part(), detail: 1 })
      stroke(g, [0, 0.12, 0.02, 0.36, 0, 0.58], 0.8, line); collar(dice(8) < 0.5 ? linen : shade(coat, 0.05), 0.008)
    }
    sides(p); return part
  }
  // jacket, open at the neck over linen
  const p = base(coat, 1.1, Math.max(0.9, hip * 1.04))
  cut([C([-0.032, -0.03, 0, 0.0, 0.032, -0.03, 0.036, 0.02, 0.022, 0.07, 0.002, 0.13, -0.022, 0.07, -0.036, 0.02], 3)], linen, { to: mix(linen, t.dark, 0.35), grad: [...at(c, -S * 0.02, 0.02), ...at(c, S * 0.03, 0.05)], part: e.part(), detail: 0.85, bulge: 0.4 })
  if (dice(8) < 0.55) cut([C([-0.009, 0.004, 0.009, 0.004, 0.006, 0.022, 0.0125, 0.08, 0.001, 0.112, -0.0095, 0.08, -0.004, 0.022], 3)], accent, { to: shade(accent, -0.12), grad: [...at(c, 0, 0), ...at(c, 0, 0.11)], part: e.part(), detail: 0.95, bulge: 0.6 })
  collar(linen, -0.012)
  for (const s of [-S, S]) {
    const uv = [s * 0.032, -0.036, s * 0.052, -0.004, s * 0.062, 0.03, s * 0.044, 0.044, s * 0.054, 0.056, s * 0.026, 0.11, s * 0.002, 0.148, s * 0.018, 0.085, s * 0.032, 0.03]
    cut([C(uv, 2)], shade(coat, s === S ? -0.13 : 0.1), { to: shade(coat, s === S ? -0.18 : 0.02), grad: [...at(c, s * 0.04, 0), ...at(c, s * 0.01, 0.13)], part: e.part(), detail: 0.8, bulge: 0.4 })
    if (big) stroke(c, uv.slice(0, 14), 0.7, line)
  }
  stroke(g, [0, 0.47, 0.03, 0.8, 0.09, 1.13], 0.9, line); button(0.006, 0.165); button(0.008, 0.21)
  if (big) for (const s of [-1, 1]) stroke(g, [s * 0.38, 0.86, s * 0.68, 0.84], 0.8, shade(coat, -0.2))
  sides(p); return part
}

/** A stick man becomes someone standing there: the same lean, reach and stride, with bones, weight and clothes. */
/** Crossed legs from the front: thighs go out to the knees, shins come back and cross, a shoe under each knee. */
function lotus(q: Sketch, legs: Limb[], c: RGB, shoeC: RGB) {
  const { e, S, z: { U } } = q, order = [...legs].sort((a, b) => (b.s === S ? 1 : 0) - (a.s === S ? 1 : 0)), part = (l: Limb, spine: number[], w: number[], tone: number) => { const p = tube(e, spine, w.map((v) => v * U), shade(c, tone), S, { detail: q.big ? 0.6 : 0.8, part: e.part() }); q.ink.over(p); q.edge(piece(p, 0.04, 0.48), 0.95); q.edge(piece(p, 0.52, 0.96), 0.95) }
  for (const l of order) part(l, [...l.a, (l.a[0] + l.j[0]) / 2, Math.min(l.a[1], l.j[1]) - U * 0.012, ...l.j], [0.056, 0.057, 0.047], l.s === S ? -0.05 : 0.02)
  for (const l of order) { shoe(q, l.b[0], l.b[1] + U * 0.034, l.d ?? l.s, shoeC); part(l, [l.j[0] - l.s * U * 0.008, l.j[1] + U * 0.012, lerp(l.j[0], l.b[0], 0.5), lerp(l.j[1], l.b[1], 0.62) + U * 0.006, ...l.b], [0.046, 0.041, 0.031], l.s === S ? -0.12 : 0.055) }
}
export function figure(e: Easel, o: SceneObject, i: number) { hangs(e, o, (framed) => person(e, o, i, framed)) }
function person(e: Easel, o: SceneObject, i: number, framed: boolean) {
  const strokes = strokesOf(e, o), by = new Map<string, CleanStroke[]>(), im = e.scene.imagination
  for (const s of strokes) if (s.role) by.set(s.role, [...(by.get(s.role) ?? []), s])
  const B = readFigure(o, strokes, by), hr = (B.hw + B.hh) / 2
  const down: RGB = mix(e.role('eyeWhite'), e.role('clothAlt'), 0.1), plumage = (s: CleanStroke) => (s.neutral ? down : e.look.tint(s.color))
  if (!B.dress && !B.trunk && !B.arms.length && !B.legs.length && !B.laps.length && !B.seat && B.foot - B.hy < hr * 1.7) {
    // nothing but a head, though perhaps a head with wings
    for (const s of B.wings) { const d = Math.sign(mid(s)[0] - B.hx) || 1, f = frame(B.hx, B.hy, B.hw * d, B.hh), p = feathered(e, s, at(f, 0.5, -0.3), at(f, 0.5, 0.75), at(f, 0.5, 0.2), Math.max(s.box.w, s.box.h), plumage(s)); e.line({ pts: p, press: weigh(p, swell), width: clamp(hr * 0.04, 1.8, 6), color: e.look.contour(plumage(s), e.scene.night), object: i }) }
    if (B.halo) gloriole(e, curve(thin(B.halo.pts, 26), true, 2), B.hh, B.halo.neutral ? e.role('sun') : e.look.tint(B.halo.color))
    return portrait(e, B.wings.length || B.halo ? { ...o, parts: { ...o.parts, cherub: [1] }, strokes: o.strokes.filter((k) => { const s = e.scene.strokes[k]!; return s !== B.halo && !B.wings.includes(s) }) } : o, i, framed)
  }
  // who it is: a dress or long hair says so, the rest is settled by where the drawing began, and nobody in a group dresses alike
  const troop = e.scene.objects.filter((p) => p.kind === 'figure').sort((p, q) => Math.min(...p.strokes) - Math.min(...q.strokes)), turn = Math.max(0, troop.indexOf(o)), lead = begun(e, troop[0] ?? o), own = begun(e, o), dice = (k: number) => toss(own, k)
  const longHair = B.tress.length > 0, him = !B.dress && !longHair && (turn ? (Math.floor(lead * 10) + turn) % 2 === 0 || dice(1) < 0.3 : dice(1) < 0.68), lady = !him, many = troop.length > 1, z = embody(e, o, B, strokes.filter((s) => s !== B.suit && !B.wings.includes(s)), lady, many ? dice(11) * 2 - 1 : 0), { U, kid, g } = z, S = shadeSide(e), big = U > 260
  const single = new Set(strokes.map((s) => String(s.color))).size < 2, pen = crayon(e, by.get('body')), rail = RAILS[(Math.floor(lead * 6) + turn) % 6]!
  const coat = crayon(e, [...(by.get('skirt') ?? []), ...(by.get('dress') ?? [])]) ?? pen ?? e.role(rail[0]), legC = crayon(e, by.get('leg')), legs = legC && !single && String(legC) !== String(coat) ? legC : pen ? mix(shade(coat, -0.16), e.role('clothAlt'), 0.35) : e.role(rail[1]), accent = e.role(pen ? 'clothAlt' : rail[2])
  const flesh = single ? null : crayon(e, by.get('head')), skin = flesh && String(flesh) !== String(coat) ? flesh : null, t = tones(e, skin ?? e.role('skin'), e.role('skinShade'), !!skin), line = e.look.contour(coat, e.scene.night), pw = clamp(U * 0.0072, 1.7, 5)
  const q: Sketch = { e, i, S, z, coat, legs, accent, linen: mix(e.role('eyeWhite'), e.role('clothAlt'), 0.18), line, pw, t, big, ink: new Ink(), edge: (p, k = 1) => { if (p.length > 5) { const l = path(p); q.ink.own({ pts: l, press: weigh(l, swell), width: pw * k, color: line, object: i }) } } }
  const wears: Wear[] = B.seat || o.parts.astride || (B.suit && B.legs.length) ? (kid ? ['jersey'] : ['jersey', 'waistcoat', 'jacket']) : kid ? ['jersey', 'smock'] : him ? ['jacket', 'waistcoat', 'jersey', 'coat', 'smock'] : ['jersey', 'coat', 'smock', 'jacket'], wear: Wear = B.dress ? 'dress' : im < 0.15 ? 'jersey' : wears[(Math.floor(toss(lead, 5) * wears.length) + turn) % wears.length]!
  const shoeC = mix(e.role('trunk'), line, 0.45), ends = z.legs.map((l) => l.b[0]), span = ends.length ? [Math.min(...ends), Math.max(...ends)] : [g.x, g.x]
  e.castShadow((span[0]! + span[1]!) / 2, B.foot, span[1]! - span[0]! + U * 0.16, Math.max(3, U * 0.03), U * 0.8, 0.5)
  for (const s of B.wings) { const d = Math.sign(mid(s)[0] - g.x) || 1; q.ink.over(s.pts); const p = feathered(e, s, at(g, d * 0.4, 0.02), at(g, d * 0.3, 0.6), at(g, d * 0.5, 0.2), Math.max(s.box.w, s.box.h), plumage(s)); q.ink.own({ pts: p, press: weigh(p, swell), width: pw, color: e.look.contour(plumage(s), e.scene.night), object: i }) }

  // the head as drawn, at its new size
  const H = z.head, move = (p: ArrayLike<number>) => { const out = new Float32Array(p.length); for (let k = 0; k < p.length; k += 2) { out[k] = H.x + (p[k]! - B.hx) * z.kx; out[k + 1] = H.y + (p[k + 1]! - B.hy) * z.ky } return out }
  const extra = [...B.wings, ...(B.halo ? [B.halo] : [])], taken = new Set([...['head', 'body', 'arm', 'leg', 'skirt', 'dress'].flatMap((r) => by.get(r) ?? []), ...B.tress, ...extra]), above = strokes.filter((s) => !taken.has(s) && s.pts !== B.dress && s.pts !== B.trunk && Math.hypot(mid(s)[0] - B.hx, mid(s)[1] - B.hy) < hr * 1.7), marks = above.map((s): CleanStroke => { const pts = move(s.pts); return { ...s, neutral: s.neutral || single, pts, raw: move(s.raw), box: box(pts) } })
  const told = above.some((s) => Math.hypot(mid(s)[0] - B.hx, mid(s)[1] - B.hy) < hr * 0.9), loop = by.get('head')?.[0], round = loop && ring(loop), h = lifelike(readHead(e, marks, {}, round ? move(round) : ellipse(H.x, H.y, H.ax, H.ay, 0, 40), told ? im : 1), im, true, him, kid)
  // nobody in a group has the neighbour's face: eyes closer or wider apart, higher or lower, a smaller or a broader mouth
  if (many && im > 0.3) { const a = 1 + 0.09 * (dice(12) * 2 - 1), d = 0.045 * (dice(14) * 2 - 1); h.eyes = h.eyes.map((z) => { const [u, w] = into(h.f, z.x, z.y), [x, y] = at(h.f, u * a, w + d); return { ...z, x, y } }); h.lips = { ...h.lips, f: frame(h.lips.f.x, h.lips.f.y, h.lips.f.ax * (1 + 0.14 * (dice(15) * 2 - 1)), h.lips.f.ay, h.lips.f.rot) } }
  const v = survey(h, im); if (kid) v.wide = v.wide.map((w) => w * 1.16)
  tell(o, h)
  const l: Sitter = { t, S, part: e.part(), bulge: 0.6, i, own: !!skin, skin: () => t.base, rouge: lady && !kid ? 1 : kid ? 0.55 : 0.3, blush: kid ? 1.5 : lady ? 1 : 0.7 }, hatD = h.by.get('hat'), wig = im > 0.25 && !h.by.has('hair')
  const hairC = (single ? null : crayon(e, h.by.get('hair')) ?? crayon(e, B.tress)) ?? (many ? strain(e, dice(13), kid) : e.role('hair')), cuts: Cut[] = him ? ['crop', 'crop', 'crop', 'curls'] : longHair ? ['long'] : kid ? ['bob', 'curls', 'long'] : ['updo', 'bob', 'long', 'curls'], cut = cuts[Math.floor(dice(3) * cuts.length)]!
  const hats: Hat[] = him ? ['straw', 'beret', 'bowler', '', '', '', ''] : ['straw', '', '', '', ''], hat: Hat = hatD || B.halo || !wig || im < 0.4 || (many && (turn + Math.floor(lead * 2)) % 2) ? '' : hats[Math.floor(dice(4) * hats.length)]!, tail = longHair ? clamp((Math.max(...B.tress.map((s) => s.box.y + s.box.h)) - H.y) / H.ay, 1.35, 3.4) : cut === 'long' ? 2.2 : 0, near = H.ay > 9, beard = him && !kid && im > 0.45 && H.ay > 11 && !h.by.has('beard') && !h.by.has('hair') && h.lips.open < 0.35 && h.lips.smile > -0.2 && dice(8) < (many ? 0.45 : 0.25) ? (dice(9) < 0.6 ? 2 : 1) : 0
  l.hair = hairC
  if (near && wig) dressHair(e, v, l, hairC, cut, true, false, tail)

  // from the ground up
  const bare = !!B.dress || (kid && him && wear === 'jersey' && dice(6) < 0.5)
  if (!B.dress && !B.seat && z.legs.length > 1) { const n = (U * 0.056) / g.ax, m = 1 + (U * 0.02) / g.ay; e.fill({ paths: [blob(g, [-n * 0.7, 0.86, n * 0.7, 0.86, n * 1.3, 0.96, n * 0.9, m, 0, m - 0.02, -n * 0.9, m, -n * 1.3, 0.96], 4)], color: legs, color2: shade(legs, -0.12), grad: [...at(g, -S * 0.5, 0.8), ...at(g, S * 0.7, 1)], mat: Material.cloth, bulge: 0.6, detail: 0.7, flow: { mode: 'angle', at: [g.rot + Math.PI / 2], force: 0.8 } }) }
  // crossed or folded legs keep the shape they were drawn in
  if (!B.seat) for (const p of B.laps) { const b = box(p); e.fill({ paths: [p], color: shade(legs, 0.04), color2: shade(legs, -0.12), grad: [b.x + (S > 0 ? 0 : b.w), b.y, b.x + (S > 0 ? b.w : 0), b.y + b.h], mat: Material.cloth, bulge: 0.8, detail: 0.7, flow: { mode: 'contour', force: 0.8 } }); q.edge([...p, p[0]!, p[1]!], 0.9) }
  if (B.seat) lotus(q, z.legs, legC && !single ? legs : mix(legs, line, 0.22), shoeC)
  else for (const k of [...z.legs].sort((p, w) => (w.s === S ? 1 : 0) - (p.s === S ? 1 : 0))) leg(q, k, bare ? t.base : legs, bare, shoeC, B.dress ? Math.max(at(g, 0, 1.18)[1], box(B.dress).y + box(B.dress).h) - U * 0.1 : -1e9, bare && !B.dress ? legs : null)
  const sewn = clothe(q, wear, B, dice, lady)
  const sleeve = wear === 'waistcoat' ? q.linen : (single ? null : crayon(e, by.get('arm'))) ?? coat, cuff = wear === 'dress' ? (dice(9) < 0.6 ? 0.24 : 1) : wear === 'waistcoat' || (wear === 'smock' && dice(6) < 0.5) ? 0.64 : kid && wear === 'jersey' && bare ? 0.3 : 1
  for (const a of z.arms) arm(q, a, sleeve, cuff, lady || kid ? 0.88 : 1, String(sleeve) === String(wear === 'waistcoat' ? q.linen : coat) ? sewn : undefined)

  q.ink.over(ellipse(H.x, H.y, H.ax, H.ay, 0, 20)); q.ink.draw(e, i)
  if (!near) speck(q, hairC, hat, cut)
  else {
    paintEars(e, v, l, im > 0.2 && (cut === 'crop' || cut === 'updo') && wig)
    paintHead(e, v, l, told ? im : Math.max(im, 0.3), beard ? (after) => whiskery(e, v, l, mix(hairC, t.deep, 0.12), beard, after) : undefined)
    if (wig) dressHair(e, v, l, hairC, cut, false, !!hat || !!hatD, tail); else drawnHair(e, h, l, h.by.get('hair') ?? [], hairC)
    if (beard > 1) for (const s of [-1, 1]) jawLine(e, h, l, s * 86, s * 74); else jawLine(e, h, l, wig ? -86 : -178, wig ? 86 : 178)
    if (hatD) drawnHat(e, h, l, hatD, crayon(e, hatD) ?? e.role('clothAlt')); else if (hat) crown(e, frame(...at(h.f, 0, Math.min(0, v.browTop + 0.27)), h.f.ax, h.f.ay, h.f.rot), l, hat, accent, coat)
    if (cut === 'long' && wig) locks(e, v, l, hairC, tail)
  }
  if (B.halo) gloriole(e, move(curve(thin(B.halo.pts, 26), true, 2)), H.ay, B.halo.neutral || single ? e.role('sun') : e.look.tint(B.halo.color))
  const known = new Set(['head', 'outline', 'body', 'arm', 'leg', 'skirt', 'dress', 'hat', 'hair', 'eye', 'pupil', 'mouth', 'nose', 'brow', 'ear', 'glasses', 'wing', 'halo'])
  e.trace(o, i, coat, (s) => !B.tress.includes(s) && !extra.includes(s) && ![...by].some(([k, w]) => known.has(k) && w.includes(s)) && Math.hypot(mid(s)[0] - B.hx, mid(s)[1] - B.hy) > hr * 1.05, clamp(U * 0.012, 3, 6))
}

/** Hair in a family: the painter's own, darker, fair, red, and grey with age. */
function strain(e: Easel, k: number, kid: boolean): RGB {
  const c = e.role('hair')
  if (kid) return k < 0.5 ? mix(c, e.role('pollen'), 0.4) : k < 0.7 ? mix(c, e.role('roof'), 0.35) : c
  return k < 0.3 ? c : k < 0.55 ? shade(c, -0.09) : k < 0.74 ? mix(c, e.role('pollen'), 0.38) : k < 0.86 ? mix(c, e.role('roof'), 0.38) : mix(c, e.role('eyeWhite'), 0.5)
}

/** A head so far away that it is two touches: light and shade, and something on top. */
function speck(q: Sketch, hair: RGB, hat: Hat, cut: Cut) {
  const { e, S, t, z: { head: f } } = q
  if (cut === 'long' || cut === 'bob') e.fill({ paths: [blob(f, [0, -1.12, 1.05, -0.5, 1.25, 0.6, 1.1, 1.3, -1.1, 1.3, -1.25, 0.6, -1.05, -0.5], 3)], color: shade(hair, -0.06), mat: Material.object, bulge: 0.6, detail: 1 })
  e.fill({ paths: [ellipse(f.x, f.y, f.ax, f.ay, 0, 16)], color: t.light, color2: t.dark, grad: [f.x - S * f.ax * 0.6, f.y, f.x + S * f.ax, f.y + f.ay * 0.3], mat: Material.skin, bulge: 0.8, detail: 1 })
  if (hat) return crown(e, f, { S, t, i: q.i, part: 0, bulge: 0.6 }, hat, q.accent, q.coat)
  e.fill({ paths: [blob(f, [-1.12, 0.12, -1.02, -0.75, 0, -1.2, 1.02, -0.75, 1.12, 0.12, 0.72, -0.42, 0, -0.5, -0.72, -0.42], 3)], color: shade(hair, 0.05), color2: shade(hair, -0.12), grad: [...at(f, -S, 0), ...at(f, S, 0)], mat: Material.object, bulge: 0.7, detail: 0.95, flow: { mode: 'angle', at: [0.05] } })
}

/** Part of a path, from fraction a to fraction b. */
export const piece = (p: ArrayLike<number>, a: number, b: number): number[] => { const n = p.length / 2, i = Math.round(a * (n - 1)), j = Math.round(b * (n - 1)), out: number[] = []; for (let k = i; k <= j; k++) out.push(p[k * 2]!, p[k * 2 + 1]!); return out }
/** Fewer points of a path, evenly picked. */
export const thin = (p: ArrayLike<number>, want: number): number[] => { const n = p.length / 2, out: number[] = [], m = Math.min(want, n); for (let k = 0; k < m; k++) { const j = Math.floor((k * n) / m); out.push(p[j * 2]!, p[j * 2 + 1]!) } return out }

/* ------------------------------------------------------------------ snowman */

interface Ball { x: number; y: number; rx: number; ry: number; p: Path; s: CleanStroke | null }

/** The balls from the head down: separate loops, or one line that runs round all of them. */
function readBalls(o: SceneObject, strokes: CleanStroke[]): Ball[] {
  const b = o.box, near = (x: number, y: number) => strokes.find((s) => s.closed && Math.hypot(mid(s)[0] - x, mid(s)[1] - y) < b.w * 0.05) ?? null
  const from = (p: Path, s: CleanStroke | null): Ball => { const q = box(p); return { x: q.x + q.w / 2, y: q.y + q.h / 2, rx: q.w / 2, ry: q.h / 2, p, s } }
  const loops = strokes.flatMap((s) => { const p = ring(s) ?? (roomy(s.pts) && area(s.pts) > hullArea(s.pts) * 0.8 ? s.pts : null); return p && s.role !== 'hat' && area(p) > b.w * b.h * 0.025 && Math.min(s.box.w, s.box.h) > Math.max(s.box.w, s.box.h) * 0.3 ? [from(p, s)] : [] })
  // a box or a flat loop on top is a hat
  const boxy = (q: Ball) => area(q.p) / (q.rx * q.ry * 4) > 0.87
  loops.sort((p, q) => p.y - q.y); if (loops.length > 1 && boxy(loops[0]!) && loops[0]!.rx < loops[1]!.rx * 1.05 && (loops.length > 2 || loops[0]!.ry * loops[0]!.rx < loops[1]!.rx * loops[1]!.ry * 0.3)) loops.shift()
  // eyes and buttons lie inside something bigger
  let out = loops.filter((q) => !loops.some((z) => z !== q && z.rx * z.ry > q.rx * q.ry * 3 && holds(z.p, q.x, q.y)))
  if (out.length < 2 && o.parts.balls && o.parts.balls.length > 5) out = chunks(o.parts.balls, 3).map(([x, y, r]) => from(ellipse(x!, y!, r!, r!, 0, 36), near(x!, y!)))
  if (out.length < 2 && b.h > b.w * 1.1) {
    const q = slices(strokes.map((s) => s.pts), b.x + b.w / 2, b.y + b.h / 2, Math.PI / 2, 26), cuts: number[] = []
    for (let k = 3; k < 23; k++) { const l = Math.max(...q.w.slice(Math.max(0, k - 6), k)), r = Math.max(...q.w.slice(k + 1, k + 7)); if (q.w[k]! < Math.min(l, r) * 0.8 && q.w[k]! <= q.w[k - 1]! && q.w[k]! <= q.w[k + 1]!) cuts.push(k) }
    const ends = [0, ...cuts.filter((k, n) => !n || k - cuts[n - 1]! > 3), 26], cy = b.y + b.h / 2, cx = b.x + b.w / 2
    if (ends.length > 2) out = ends.slice(1).map((k, n) => { const y0 = cy + q.a + (ends[n]! / 26) * (q.b - q.a), y1 = cy + q.a + (k / 26) * (q.b - q.a), lo = Math.min(...q.lo.slice(ends[n]!, k)), hi = Math.max(...q.hi.slice(ends[n]!, k)); return from(ellipse(cx - (lo + hi) / 2, (y0 + y1) / 2, (hi - lo) / 2, (y1 - y0) / 2 + 2, 0, 36), null) })
  }
  if (!out.length) { const r = Math.min(b.w / 2, b.h / 4); out = [from(ellipse(b.x + b.w / 2, b.y + r, r * 0.8, r * 0.8, 0, 36), null), from(ellipse(b.x + b.w / 2, b.y + b.h - r * 1.3, r * 1.3, r * 1.3, 0, 36), null)] }
  if (out.length === 1) { const q = out[0]!; out = q.y < b.y + b.h * 0.45 && b.h > q.ry * 3 ? [q, from(ellipse(q.x, q.y + q.ry * 2.1, q.rx * 1.35, q.ry * 1.3, 0, 36), null)] : [from(ellipse(q.x, q.y - q.ry * 1.5, q.rx * 0.62, q.ry * 0.62, 0, 36), null), q] }
  return out.sort((p, q) => p.y - q.y).slice(0, 5)
}

/** Snow as far as one can see, when a snowman has the picture to itself. */
function winter(e: Easel, o: SceneObject, foot: number, r: number) {
  const g = e.ground, snow = e.role('snow'), cool = mix(e.role('cloudShade'), e.role('skyHigh'), 0.45), S = shadeSide(e), y = Math.min(g.y, foot - r * 0.4), P = (list: number[]) => [path([-20, 820, ...curve(list, false, 5), 1020, 820])]
  const sway = (k: number) => 9 * Math.sin(k * 2.3 + o.box.x * 0.01)
  if (!g.drawn) {
    // firs in the frosty distance
    const firs: Path[] = [], fir = (x: number, h: number) => { const w = h * 0.3, base = y + 8; firs.push(path([x, base - h, x + w * 0.45, base - h * 0.62, x + w * 0.28, base - h * 0.62, x + w * 0.75, base - h * 0.3, x + w * 0.5, base - h * 0.3, x + w, base, x - w, base, x - w * 0.5, base - h * 0.3, x - w * 0.75, base - h * 0.3, x - w * 0.28, base - h * 0.62, x - w * 0.45, base - h * 0.62])) }
    for (let k = 0; k < 15; k++) { const x = 25 + k * 68 + sway(k) * 3; if (Math.abs(x - o.box.x - o.box.w / 2) > o.box.w * 0.6 + 20) fir(x, 34 + 30 * (0.5 + 0.5 * Math.sin(k * 1.9 + 2))) }
    e.fill({ paths: firs, color: e.far(mix(e.role('foliageDark'), cool, 0.3), 0.7), color2: mix(snow, cool, 0.5), grad: [0, y - 50, 0, y + 14], mat: Material.foliage, bulge: 0.3, detail: 0.7, flow: { mode: 'angle', at: [Math.PI / 2] } })
  }
  e.fill({ paths: P([-20, y + 2 + sway(0), 240, y - 5 + sway(1) * 0.5, 520, y + 4, 780, y - 6 + sway(2) * 0.5, 1020, y + 3]), color: mix(snow, cool, 0.42), color2: snow, grad: [0, y, 0, y + (800 - y) * 0.7], mat: Material.ground, detail: 0.25, flow: { mode: 'angle', at: [0.03], force: 0.7 } })
  // drifts, their hollows blue
  const a = y + (800 - y) * 0.3, c = y + (800 - y) * 0.66
  e.fill({ paths: P([-20, a + 14, 300, a - 12, 640, a + 16, 1020, a - 10]), color: mix(snow, cool, 0.5), color2: snow, grad: [500 + S * 200, a - 8, 500 - S * 60, a + 90], mat: Material.ground, bulge: 0.12, detail: 0.3, flow: { mode: 'angle', at: [-0.05], force: 0.7 } })
  e.fill({ paths: P([-20, c - 14, 360, c + 18, 700, c - 14, 1020, c + 16]), color: mix(snow, cool, 0.4), color2: mix(snow, e.role('sun'), 0.08), grad: [500 + S * 160, c - 10, 500 - S * 60, c + 110], mat: Material.ground, bulge: 0.12, detail: 0.35, flow: { mode: 'angle', at: [0.06], force: 0.7 } })
}

/** Two or three wobbly rings become packed snow in winter light, dressed for the cold. */
export function snowman(e: Easel, o: SceneObject, i: number) {
  const im = e.scene.imagination, S = shadeSide(e), strokes = strokesOf(e, o), b = o.box, pen = new Ink(), balls = readBalls(o, strokes), head = balls[0]!, base = balls[balls.length - 1]!, chest = balls[1] ?? head
  const mine = balls.map((q) => q.s).find((s) => s && !s.neutral), snow = mine ? e.look.tint(mine.color) : e.role('snow'), cool = mine ? shade(snow, -0.22) : mix(e.role('cloudShade'), mix(e.role('skyHigh'), e.role('shadow'), 0.45), 0.62), warm = mix(snow, e.role('sun'), 0.1), ink = e.look.contour(mix(snow, cool, 0.5), e.scene.night)
  const R = Math.min(head.rx, head.ry), w = clamp(R * 0.05, 2, 6.5), foot = base.y + base.ry, H = frame(head.x, head.y, head.rx, head.ry), used = new Set<CleanStroke>(balls.flatMap((q) => (q.s ? [q.s] : []))), wood = e.role('trunk'), coal = mix(e.role('pupil'), e.role('shadow'), 0.15)
  const others = e.scene.objects.some((q) => q !== o && q.z < o.z && !['sun', 'moon', 'star', 'cloud', 'bird', 'rain', 'snowman', 'line', 'rainbow'].includes(q.kind)), outdoors = e.scene.mood === 'landscape' || e.scene.mood === 'abstract' || e.scene.mood === 'portrait'
  if (im > 0.55 && !others && outdoors && e.scene.objects.find((q) => q.kind === 'snowman') === o) winter(e, o, foot, base.ry)
  e.castShadow(base.x, foot - base.ry * 0.06, base.rx * 2.1, Math.max(4, base.ry * 0.3))
  // a heap at the foot keeps the lowest ball from floating
  if (im > 0.15) e.fill({ paths: [blob(frame(base.x, foot, base.rx * 1.5, base.ry * 0.2), [-1, 0.5, -0.7, -0.3, -0.2, -0.8, 0.3, -0.7, 0.75, -0.25, 1, 0.5, 0, 0.9], 4)], color: mix(snow, cool, 0.18), color2: mix(snow, cool, 0.6), grad: [base.x - S * base.rx, foot - base.ry * 0.2, base.x + S * base.rx * 1.2, foot + base.ry * 0.15], mat: Material.ground, bulge: 0.4, detail: 0.45, flow: { mode: 'angle', at: [0] } })
  /* arms go behind the chest: whatever sticks out of the balls */
  const out = strokes.filter((s) => !used.has(s) && (s.role === 'arm' || (s.role === '' && !balls.some((q) => holds(q.p, ...mid(s))) && mid(s)[1] > head.y + head.ry * 0.4 && mid(s)[1] < base.y + base.ry * 0.7 && Math.max(s.box.w, s.box.h) > R * 0.25)))
  const arms: { p: Path; w: number }[] = out.map((s) => { used.add(s); return { p: curve(thin(s.pts, 7), false, 3), w: Math.max(s.box.w, s.box.h) > chest.rx * 0.55 ? 1 : 0.6 } }), big = arms.filter((q) => q.w === 1)
  if (im > 0.35 && R > 8) for (const s of [-1, 1]) if (!big.some((q) => (q.p[q.p.length - 2]! - chest.x + q.p[0]! - chest.x) * s > 0)) { const g = frame(chest.x, chest.y, chest.rx * s, chest.ry); arms.push({ p: sweep(g, [0.8, -0.2, 1.3, -0.5, 1.62, -0.62, 2.0, s === S ? -0.75 : -1.05], 4), w: 1 }, { p: sweep(g, [1.6, -0.6, 1.8, -0.95, 1.78, -1.2], 4), w: 0.6 }, { p: sweep(g, [1.72, -0.68, 1.95, -0.52, 2.12, -0.5], 4), w: 0.55 }) }
  if (arms.length) e.fill({ paths: arms.map((q) => { const from = Math.hypot(q.p[0]! - chest.x, q.p[1]! - chest.y) < Math.hypot(q.p[q.p.length - 2]! - chest.x, q.p[q.p.length - 1]! - chest.y), k = clamp(R * 0.075, 1.8, 9) * q.w; return turnRight(ribbon(q.p, (t) => k * (from ? 1.15 - 0.7 * t : 0.45 + 0.7 * t))) }), color: wood, color2: shade(wood, -0.1), grad: [b.x, b.y, b.x, foot], mat: Material.wood, bulge: 0.8, detail: 0.9 })
  /* the balls, the lowest first */
  const forms: Path[] = []
  for (let k = balls.length - 1; k >= 0; k--) {
    const q = balls[k]!, up = balls[k - 1], part = e.part(), gap = balls[k + 1] ? balls[k + 1]!.y - balls[k + 1]!.ry - q.y - q.ry : -1, sink = im > 0.05 && gap > -q.ry * 0.1 ? gap + q.ry * 0.14 : 0, g = frame(q.x, q.y + sink / 2, q.rx, q.ry + sink / 2)
    let r = radii(q.p, frame(q.x, q.y, q.rx, q.ry)); for (let n = 0; n < 5; n++) { const z = r; r = z.map((v, j) => v * 0.5 + (z[(j + 1) % RAYS]! + z[(j + RAYS - 1) % RAYS]!) * 0.25) }
    const form = curve(rim(g, r.map((v) => lerp(v, 1, 0.45 * im)), 0, 354, 1, 40), true, 2), on = (p: Path[], c: RGB, z: { to?: RGB; grad?: Fill['grad']; detail?: number } = {}) => e.fill({ paths: p, color: c, color2: z.to, grad: z.grad, mat: Material.object, bulge: 0.85, part, detail: z.detail ?? 0.5, flow: { mode: 'contour', force: 0.75 } }); forms[k] = form
    on([form], warm, { to: mix(snow, cool, 0.62), grad: [...at(g, -S * 0.5, -0.75), ...at(g, S * 0.8, 0.8)] })
    if (q.rx > 13) {
      on([blob(g, [S * 0.52, -0.62, S * 0.86, -0.1, S * 0.74, 0.5, S * 0.3, 0.82, -S * 0.24, 0.88, S * 0.1, 0.56, S * 0.42, 0.12], 4)], mix(snow, cool, 0.62), { to: mix(snow, cool, 0.98), grad: [...at(g, S * 0.2, 0.1), ...at(g, S * 0.72, 0.6)] })
      if (q.rx > 26) on([blob(g, [S * 0.94, -0.12, S * 0.9, 0.34, S * 0.6, 0.74, S * 0.2, 0.94, S * 0.5, 0.66, S * 0.78, 0.26], 4)], mix(snow, cool, 0.5), { to: mix(snow, e.role('waterLight'), 0.4), grad: [...at(g, S * 0.6, 0.4), ...at(g, S * 0.9, 0.5)] })
      // the ball above throws its shadow here
      if (up) on([ellipse(lerp(up.x, q.x, 0.4) + S * up.rx * 0.12, q.y - q.ry * 0.94 + up.ry * 0.14, Math.min(up.rx * 1.0, q.rx * 0.86), Math.max(up.ry * 0.3, q.ry * 0.24), 0, 26)], mix(snow, cool, 0.9), { to: mix(snow, cool, 0.6), grad: [0, q.y - q.ry, 0, q.y - q.ry * 0.55] })
      if (q.rx > 34 && im > 0.3) on([[-0.55, -0.3, 0.13], [-0.25, 0.3, 0.17], [-0.62, 0.25, 0.1], [0.05, -0.05, 0.12], [-0.3, -0.62, 0.12], [0.02, 0.62, 0.13]].map(([u, v, l]) => turnRight(ribbon(sweep(g, [-S * u!, v! + 0.03, -S * (u! + l! * 0.5), v!, -S * (u! + l!), v! + 0.05], 3), (t) => q.rx * 0.018 * Math.sin(Math.PI * clamp(t * 0.9 + 0.05, 0, 1))))), mix(snow, cool, 0.42), { detail: 0.8 })
    }
    pen.shape(form, w, ink)
  }
  /* face: each mark keeps its place */
  const at0 = (s: CleanStroke) => into(H, ...mid(s)), free = () => strokes.filter((s) => !used.has(s)), small = (s: CleanStroke, k: number) => Math.max(s.box.w, s.box.h) < R * k
  const lumps: Path[] = [], glints: Path[] = [], lump = (x: number, y: number, r: number) => { const q = Math.max(1.7, r), t = x * 0.7 + y; lumps.push(ellipse(x, y, q, q * 0.88, t, 9)); if (q > 4) glints.push(ellipse(x - S * q * 0.3, y - q * 0.34, q * 0.28, q * 0.2, 0, 7)) }
  const line = free().filter((s) => holds(forms[0]!, ...mid(s)) || (Math.abs(at0(s)[0]) < 1.6 && Math.abs(at0(s)[1]) < 0.7)), noseS = line.find((s) => s.role === 'nose') ?? free().find((s) => s.role === '' && s.box.w > s.box.h * 1.2 && s.box.w > R * 0.5 && [0, s.pts.length - 2].some((k) => { const [u, v] = into(H, s.pts[k]!, s.pts[k + 1]!); return Math.abs(u) < 0.95 && Math.abs(v) < 0.6 }) && [0, s.pts.length - 2].some((k) => Math.abs(into(H, s.pts[k]!, s.pts[k + 1]!)[0]) > 1.1)) ?? line.filter((s) => s.role === '' && (Math.max(s.box.w, s.box.h) > R * 0.3 || !s.neutral) && Math.abs(at0(s)[1]) < 0.45 && s.box.h < s.box.w * 1.3 && Math.max(Math.abs(at0(s)[0]) + s.box.w / head.rx / 2) > 0.3).sort((p, q) => q.box.w - p.box.w)[0]; if (noseS) used.add(noseS)
  const mouthS = free().find((s) => s.role === 'mouth') ?? line.filter((s) => !used.has(s) && at0(s)[1] > 0.18 && s.box.w > R * 0.4 && s.box.w > s.box.h).sort((p, q) => q.box.w - p.box.w)[0]; if (mouthS) used.add(mouthS)
  const eyes = free().filter((s) => (s.role === 'eye' || (s.role === '' && holds(forms[0]!, ...mid(s)) && small(s, 0.55) && at0(s)[1] < 0.22))); for (const s of eyes) used.add(s)
  if (eyes.length) for (const s of eyes) lump(...mid(s), Math.max(R * 0.09, Math.max(s.box.w, s.box.h) * 0.4)); else if (im > 0.05) for (const s of [-1, 1]) lump(...at(H, s * 0.32, -0.2), R * 0.1)
  const teeth = free().filter((s) => holds(forms[0]!, ...mid(s)) && small(s, 0.35)); for (const s of teeth) { used.add(s); lump(...mid(s), R * 0.065) }
  if (mouthS) { const p = mouthS.pts, n = clamp(Math.round(mouthS.box.w / (R * 0.2)), 4, 9); for (let k = 0; k < n; k++) { const j = Math.round((k / (n - 1)) * (p.length / 2 - 1)); lump(p[j * 2]!, p[j * 2 + 1]!, R * 0.062) } } else if (!teeth.length && im > 0.25 && R > 9) for (const u of [-0.42, -0.24, 0, 0.24, 0.42]) lump(...at(H, u, 0.56 - u * u * 0.95), R * 0.06)
  /* buttons */
  const rest = balls.slice(1), dots = free().filter((s) => s.role === 'button' || (s.role === '' && small(s, 0.7) && rest.some((_, k) => holds(forms[k + 1]!, ...mid(s))))); for (const s of dots) { used.add(s); lump(...mid(s), clamp(Math.max(s.box.w, s.box.h) * 0.45, R * 0.08, R * 0.2)) }
  if (!dots.length && im > 0.4 && R > 8) for (const v of [-0.15, 0.25, 0.65]) lump(chest.x - S * chest.rx * 0.04, chest.y + chest.ry * v, R * 0.09)
  e.fill({ paths: lumps, color: coal, mat: Material.object, bulge: 1, detail: 1 }); if (glints.length) e.fill({ paths: glints, color: mix(coal, snow, 0.55), mat: Material.object, detail: 1 })
  /* the carrot points where it was drawn */
  if (noseS || im > 0.05) {
    const c = noseS && !noseS.neutral ? e.look.tint(noseS.color) : mix(e.role('petalAlt'), e.role('fruit'), 0.3); let root = at(H, S * 0.02, 0.06), tip = at(H, S * 0.62, 0.16)
    if (noseS) { const p = noseS.pts, n = p.length; let far = 0, tx = p[0]!, ty = p[1]!, close = Infinity, rx = p[0]!, ry = p[1]!; for (let k = 0; k < n; k += 2) { const d = Math.hypot(p[k]! - head.x, p[k + 1]! - head.y); if (d > far) { far = d; tx = p[k]!; ty = p[k + 1]! } if (d < close) { close = d; rx = p[k]!; ry = p[k + 1]! } } if (noseS.closed && noseS.box.w < R * 0.4) { root = [...mid(noseS)]; tip = [root[0] + S * R * 0.34, root[1] + R * 0.06] } else { root = [rx, ry]; tip = [tx, ty] } }
    const l = Math.hypot(tip[0] - root[0], tip[1] - root[1]), thick = clamp(l * 0.24, R * 0.09, R * 0.17), a = Math.atan2(tip[1] - root[1], tip[0] - root[0]), g = frame(root[0], root[1], l, thick, a), cone = blob(g, [-0.06, -0.5, 0.05, -1, 0.5, -0.62, 1, -0.05, 1, 0.12, 0.5, 0.66, 0.05, 1, -0.06, 0.5], 3), low = Math.cos(a) >= 0 ? 1 : -1
    e.fill({ paths: [blob(frame(root[0] + S * l * 0.12, root[1] + thick * 1.1, l * 0.8, thick * 0.8, a), [-0.1, 0, 0.4, -0.7, 1, 0, 0.4, 0.7], 3)], color: mix(snow, cool, 0.85), mat: Material.object, detail: 0.8 })
    e.fill({ paths: [cone], color: shade(c, 0.05), color2: shade(c, -0.14), grad: [...at(g, 0.3, -low), ...at(g, 0.3, low)], mat: Material.object, bulge: 1, detail: 0.95, flow: { mode: 'angle', at: [a + Math.PI / 2] } })
    if (R > 24) e.fill({ paths: [0.2, 0.42, 0.62].map((t) => turnRight(ribbon(place(g, [t, -low * 0.75 * (1 - t), t + 0.02, -low * 0.1, t, low * 0.3]), () => R * 0.008 + 0.5))), color: shade(c, -0.17), mat: Material.object, detail: 1 })
    pen.shape(cone, w * 0.8, e.look.contour(c, e.scene.night))
  }
  /* scarf in the hollow between head and chest */
  const wrap = free().filter((s) => s.role === 'scarf' || (s.role === '' && !s.neutral && Math.abs(s.box.y + s.box.h / 2 - head.y - head.ry) < R * 0.6 && s.box.w > R)); for (const s of wrap) used.add(s)
  if (balls.length > 1 && (wrap.length || im > 0.45)) {
    const c = wrap[0] ? e.look.tint(wrap[0].color) : mix(e.role('roof'), e.role('fruit'), 0.6), y = Math.min(head.y + head.ry * 0.94, (head.y + head.ry + chest.y - chest.ry) / 2 + R * 0.05), x = lerp(head.x, chest.x, 0.4), hw = Math.min(head.rx * 0.86, chest.rx * 0.9), g = frame(x, y, hw, R, clamp((chest.x - head.x) / R, -0.4, 0.4) * -0.3), part = e.part(), cloth = (p: Path[], col: RGB, to: RGB, gr: Fill['grad'], d = 0.6) => e.fill({ paths: p, color: col, color2: to, grad: gr, mat: Material.cloth, bulge: 0.8, part, detail: d, flow: { mode: 'contour', force: 0.8 } })
    const end = blob(g, [-S * 0.52, 0.1, -S * 0.22, 0.12, -S * 0.2, 0.6, -S * 0.3, 1.12, -S * 0.64, 1.06, -S * 0.56, 0.5], 4), band = blob(g, [-1.02, -0.2, -0.5, -0.02, 0, 0.04, 0.5, -0.02, 1.02, -0.2, 1.06, 0.06, 0.55, 0.26, 0, 0.32, -0.55, 0.26, -1.06, 0.06], 4)
    cloth([end], shade(c, 0.03), shade(c, -0.1), [...at(g, -S * 0.6, 0.6), ...at(g, -S * 0.2, 0.7)]); pen.shape(end, w * 0.8, ink); cloth([band], shade(c, 0.05), shade(c, -0.14), [...at(g, -S * 0.9, 0), ...at(g, S * 0.9, 0.1)]); pen.shape(band, w * 0.8, ink)
    if (R > 20) cloth([[-0.7, 0.13], [-0.3, 0.04], [0.15, 0.02], [0.6, 0.1]].map(([u, v]) => turnRight(ribbon(place(g, [u!, v! - 0.13, u! + 0.06, v! + 0.05, u! + 0.02, v! + 0.2]), () => R * 0.028))), mix(c, snow, 0.6), mix(c, snow, 0.35), [...at(g, -S, 0), ...at(g, S, 0)], 0.9)
    if (R > 20) cloth([0.82, 0.94].map((v) => turnRight(ribbon(place(g, [-S * 0.6, v, -S * 0.42, v + 0.03, -S * 0.25, v + 0.03]), () => R * 0.024))), mix(c, snow, 0.6), mix(c, snow, 0.4), [...at(g, -S, 0), ...at(g, S, 0)], 0.9)
  }
  /* a hat: the visitor's, or an old topper */
  const lid = free().filter((s) => s.role === 'hat' || (s.role === '' && s.box.y + s.box.h < head.y - head.ry * 0.25 && s.box.y < head.y - head.ry * 0.92 && Math.abs(mid(s)[0] - head.x) < head.rx * 1.3 && s.box.w > R * 0.3)); for (const s of lid) used.add(s)
  if (lid.length || im > 0.55) {
    const c = crayon(e, lid) ?? mix(e.role('shadow'), e.role('pupil'), 0.45), line = e.look.contour(c, e.scene.night), q = lid.length ? box(lid.flatMap((s) => Array.from(s.pts))) : null, tilt = q ? 0 : -S * 0.13, part = e.part(), felt = (p: Path[], col: RGB, to: RGB, gr: Fill['grad'], d = 0.55) => e.fill({ paths: p, color: col, color2: to, grad: gr, mat: Material.cloth, bulge: 0.8, part, detail: d, flow: { mode: 'angle', at: [Math.PI / 2 + tilt], force: 0.7 } })
    // crown and brim read off the drawing: how wide at the top, how wide at the foot
    const all = lid.map((s) => s.pts), span = (y0: number, y1: number) => { let a = Infinity, z = -Infinity; for (const p of all) for (let k = 0; k < p.length; k += 2) if (p[k + 1]! >= y0 && p[k + 1]! <= y1) { a = Math.min(a, p[k]!); z = Math.max(z, p[k]!) } return z > a ? (z - a) / 2 : 0 }
    const tall = q ? Math.max(q.h, R * 0.35) : R * 1.02, brim = q ? Math.max(q.w / 2, R * 0.5) : head.rx * 0.98, top = q ? clamp(span(q.y, q.y + q.h * 0.35), 0, brim * 0.92) : head.rx * 0.6, y = q ? Math.max(q.y + q.h, im > 0.05 ? head.y - head.ry * 0.8 : 0) : head.y - head.ry * 0.74, g = frame(q ? q.x + q.w / 2 : head.x - S * R * 0.05, y, brim, tall, tilt), k = top / brim, peak = k < 0.3
    const waist = peak ? 0.82 : Math.max(k * 0.94, 0.5), crown = peak ? blob(g, [-waist, -0.1, -0.42, -0.6, -0.1, -0.98, 0.1, -0.98, 0.42, -0.6, waist, -0.1, 0, 0.02], 4) : path([...sweep(g, [-waist, 0.02, -waist * 0.98, -0.45, -k, -0.98], 4), ...sweep(g, [-k * 0.9, -1.0, 0, -1.03, k * 0.9, -1.0], 4), ...sweep(g, [k, -0.98, waist * 0.98, -0.45, waist, 0.02], 4)])
    e.fill({ paths: [blob(frame(g.x + S * R * 0.05, y + R * 0.1, brim * 0.86, R * 0.16, tilt), [-1, 0, 0, -0.8, 1, 0, 0, 1], 4)], color: mix(snow, cool, 0.95), mat: Material.object, detail: 0.7 })
    felt([crown], shade(c, 0.12), shade(c, -0.05), [...at(g, -S * waist, -0.5), ...at(g, S * waist * 0.8, -0.4)]); pen.shape(crown, w, line)
    if (R > 9) { const ribbon0 = blob(g, [-waist * 1.01, -0.28, 0, -0.2, waist * 1.01, -0.28, waist * 1.01, -0.06, 0, 0.03, -waist * 1.01, -0.06], 3), rc = lid.length ? mix(c, snow, 0.3) : mix(e.role('roof'), e.role('fruit'), 0.6); felt([ribbon0], shade(rc, 0.03), shade(rc, -0.12), [...at(g, -S * waist, 0), ...at(g, S * waist, 0)], 0.8) }
    const rimP = blob(frame(g.x, g.y, brim * 1.04, clamp(R * 0.13, 2, tall * 0.3), tilt), [-1, -0.35, -0.5, 0.3, 0, 0.5, 0.5, 0.3, 1, -0.35, 1.02, 0.25, 0.5, 0.95, 0, 1.15, -0.5, 0.95, -1.02, 0.25], 4); felt([rimP], shade(c, 0.1), shade(c, -0.06), [...at(g, -S, 0), ...at(g, S, 0)], 0.7); pen.shape(rimP, w, line)
  }
  pen.draw(e, i)
  // a few flakes still falling
  if (im > 0.75 && !others && outdoors) { const f: Path[] = []; for (let k = 0; k < 46; k++) { const x = e.rnd() * 1000, y = e.rnd() * 780, r = 2.6 + 3.4 * e.rnd(); if (!forms.some((p) => holds(p, x, y)) && Math.hypot(x - head.x, y - head.y + R) > R * 1.7) f.push(ellipse(x, y, r, r, 0, 7)) } e.fill({ paths: f, color: mix(snow, e.role('eyeWhite'), 0.4), mat: Material.object, detail: 1 }) }
  e.trace(o, i, snow, (s) => !used.has(s), clamp(R * 0.05, 2.5, 6))
}

/* ------------------------------------------------------------------ one eye */

/** An almond and a circle become a study of an eye: ball, lids with thickness, a deep iris, lashes, the bones around it. */
export function eye(e: Easel, o: SceneObject, i: number) {
  const im = e.scene.imagination, S = shadeSide(e), P = o.parts, strokes = strokesOf(e, o), b = o.box
  const most = Math.max(...strokes.map((s) => (s.role === 'brow' || s.role === 'lash' ? 0 : s.box.w))), touches = (s: CleanStroke) => strokes.filter((q) => q !== s && q.box.y < s.box.y + s.box.h && q.box.y + q.box.h > s.box.y).length
  const main = strokes.find((s) => s.role === 'lid') ?? strokes.filter((s) => s.box.w > most * 0.72 && s.role !== 'brow' && s.role !== 'lash').sort((p, q) => hullArea(q.pts) * (1 + touches(q)) - hullArea(p.pts) * (1 + touches(p)))[0] ?? strokes[0]!, m = main.box
  const restless = (s: CleanStroke) => { let t = 0; for (let k = 3; k < s.pts.length; k += 2) t += Math.abs(s.pts[k]! - s.pts[k - 2]!); return t > s.box.h * 4.5 }, tips = (s: CleanStroke) => { let a = 0, z = 0; for (let k = 0; k < s.pts.length; k += 2) { if (s.pts[k]! < s.pts[a]!) a = k; if (s.pts[k]! > s.pts[z]!) z = k } return [s.pts[a]!, s.pts[a + 1]!, s.pts[z]!, s.pts[z + 1]!] as const }
  const mt = tips(main), lids = strokes.filter((s) => s === main || s.role === 'lid' || (s.role !== 'brow' && s.role !== 'lash' && s.role !== 'iris' && !restless(s) && s.box.w > m.w * 0.6 && (() => { const t = tips(s); return Math.hypot(t[0] - mt[0], t[1] - mt[1]) < m.w * 0.3 && Math.hypot(t[2] - mt[2], t[3] - mt[3]) < m.w * 0.3 })()))
  // tilt, then the two lids as heights over the width
  let n = 0, sx = 0, sy = 0, xx = 0, yy = 0, xy = 0; for (const s of lids) for (let k = 0; k < s.pts.length; k += 2) { sx += s.pts[k]!; sy += s.pts[k + 1]!; n++ } sx /= n; sy /= n
  for (const s of lids) for (let k = 0; k < s.pts.length; k += 2) { const x = s.pts[k]! - sx, y = s.pts[k + 1]! - sy; xx += x * x; yy += y * y; xy += x * y }
  const spread = Math.hypot(xx - yy, 2 * xy) / (xx + yy || 1), rot = clamp(0.5 * Math.atan2(2 * xy, xx - yy) * ramp(spread, 0.15, 0.5), -0.9, 0.9), q = slices(lids.map((s) => s.pts), sx, sy, rot, 21), c0 = Math.cos(rot), s0 = Math.sin(rot)
  const W = Math.max(6, (q.b - q.a) / 2), mu = (q.a + q.b) / 2; let top = Infinity, low = -Infinity; for (let k = 0; k < 21; k++) if (q.w[k]! >= 0 && Number.isFinite(q.lo[k]!)) { top = Math.min(top, q.lo[k]!); low = Math.max(low, q.hi[k]!) }
  const only = low - top < W * 0.22 || lids.every((s) => !s.closed && lids.length < 2 && Math.max(...q.w) < (low - top) * 0.5), H = clamp((low - top) / 2, W * 0.24, W * 1.05), mv = only ? top + H : (top + low) / 2, g = frame(sx + mu * c0 - mv * s0, sy + mu * s0 + mv * c0, W, H, rot)
  const up: number[] = [], dn: number[] = []
  for (let k = 0; k < 21; k++) {
    const u = k / 10 - 1, l = q.lo[k]!, h = q.hi[k]!, ok = Number.isFinite(l), iu = -0.98 * (1 - Math.abs(u) ** 2.3) ** 0.85, id = 0.86 * (1 - Math.abs(u) ** 2.1) ** 0.95; let a = ok ? (l - mv) / H : iu, z = ok ? (h - mv) / H : id
    if (only || (ok && h - l < H * 0.12 && Math.abs(u) < 0.8)) { if (a < 0) z = id; else a = iu }
    up.push(lerp(a, iu, 0.42 * im)); dn.push(lerp(z, id, 0.42 * im))
  }
  const soft = (v: number[]) => v.map((x, k) => (k && k < 20 ? (v[k - 1]! + 2 * x + v[k + 1]!) / 4 : x)), U = soft(up), D = soft(dn); for (const k of [0, 20]) U[k] = D[k] = (U[k]! + D[k]!) / 2
  const read = (v: number[], u: number) => { const t = clamp((u + 1) * 10, 0, 20), j = Math.min(19, Math.floor(t)); return lerp(v[j]!, v[j + 1]!, t - j) }, lidU = U.flatMap((v, k) => [k / 10 - 1, v]), lidD = D.flatMap((v, k) => [k / 10 - 1, v]), open = path([...curve(place(g, lidU), false, 2), ...curve(place(g, lidD.flatMap((_, k) => (k % 2 ? [] : [lidD[40 - k]!, lidD[41 - k]!]))), false, 2)])
  const within = (p: ArrayLike<number>, pad = 0) => { const out: number[] = []; for (let k = 0; k < p.length; k += 2) { const [x, y] = into(g, p[k]!, p[k + 1]!), u = clamp(x, -0.995, 0.995); out.push(...at(g, u, clamp(y, read(U, u) + pad, Math.max(read(D, u) - pad, read(U, u) + pad)))) } return path(out) }
  /* iris: a ring, two arcs, or a guess */
  const taken = new Set<CleanStroke>(lids), inner = strokes.filter((s) => !taken.has(s) && s.role !== 'lash' && s.role !== 'brow' && (() => { const [u, v] = into(g, ...mid(s)); return Math.abs(u) < 0.9 && v > read(U, u) - 0.25 && v < read(D, u) + 0.25 })())
  const deep = Math.max(0, ...inner.map((s) => s.box.h)), wide = inner.filter((s) => s.role === 'iris' || (s.box.h > H * 0.5 && s.box.h > deep * 0.6)); let ix = g.x, iy = g.y, ir = H * 0.8
  if (wide.length) { const z = box(wide.flatMap((s) => [s.box.x, s.box.y, s.box.x + s.box.w, s.box.y + s.box.h])); ix = z.x + z.w / 2; iy = z.y + z.h / 2; ir = Math.max(z.w, z.h * 0.86) / 2; if (z.w < z.h * 0.45 && !wide[0]!.closed) { const p = wide[0]!.pts, k = (p.length >> 2) * 2, bow = p[k]! - (p[0]! + p[p.length - 2]!) / 2; ir = z.h * 0.55; ix = bow > 0 ? z.x + z.w - ir : z.x + ir } } else if (P.iris) { ix = P.iris[0]!; iy = P.iris[1]!; ir = P.iris[2]! } else if (inner.length) { const s = [...inner].sort((p, r) => r.box.w * r.box.h - p.box.w * p.box.h)[0]!; [ix, iy] = mid(s); ir = clamp(Math.max(s.box.w, s.box.h) * 0.9, H * 0.55, H * 0.85) }
  ir = clamp(ir, H * 0.3, H * 1.15); for (const s of wide) taken.add(s)
  const dotS = inner.filter((s) => !taken.has(s) && Math.hypot(mid(s)[0] - ix, mid(s)[1] - iy) < ir * 0.8).sort((p, r) => r.box.w * r.box.h - p.box.w * p.box.h)[0], pr = clamp(dotS ? Math.max(dotS.box.w, dotS.box.h) / 2 : 0, ir * 0.36, ir * 0.6); for (const s of inner) if (Math.hypot(mid(s)[0] - ix, mid(s)[1] - iy) < ir && Math.max(s.box.w, s.box.h) < ir * 1.7) taken.add(s)
  const crayons = [...wide, ...(dotS ? [dotS] : [])], own = crayons.find((s) => !s.neutral), hue = own ? e.look.tint(own.color) : e.role('iris'), t = tones(e, e.role('skin'), e.role('skinShade'), false), dark = mix(e.role('pupil'), t.line, 0.35), white = mix(e.role('eyeWhite'), t.base, 0.14), lone = e.scene.objects.filter((z) => z.kind !== 'line').length < 2 && e.scene.mood !== 'landscape' && e.scene.mood !== 'seascape'
  let [px, py] = P.pupil ? [P.pupil[0]!, P.pupil[1]!] : dotS ? mid(dotS) : [ix, iy]
  { const d = Math.hypot(px - ix, py - iy), k = d > ir * 0.34 ? (ir * 0.34) / d : 1; px = ix + (px - ix) * k; py = iy + (py - iy) * k }
  const N = g.x < 430 ? 1 : g.x > 570 ? -1 : whim([b.x, b.y, b.w, b.h]) < 0.5 ? 1 : -1 // the nose lies this way
  const part = e.part(), lay = (paths: Path[], color: RGB, z: { to?: RGB; grad?: Fill['grad']; radial?: boolean; detail?: number; bulge?: number; flow?: Flow; part?: number } = {}) => e.fill({ paths, color, color2: z.to, grad: z.grad, radial: z.radial, mat: Material.skin, bulge: z.bulge ?? 0.12, part: z.part ?? part, detail: z.detail ?? 0.5, flow: z.flow })
  const Q = (list: number[]) => list.map((v, k) => (k % 2 ? v : v * N)), arch: Flow = { mode: 'angle', at: [rot], force: 0.6 }
  /* the bones around it */
  if (lone && im > 0.5 && W > 120) {
    // a detail as large as life: every plane fades into the skin beside it
    const x0 = 500 - S * 430, y0 = 40, x1 = 500 + S * 470, y1 = 780, lit = t.light, far = mix(t.half, t.dark, 0.42), skin = (x: number, y: number) => blend(lit, far, clamp(((x - x0) * (x1 - x0) + (y - y0) * (y1 - y0)) / ((x1 - x0) ** 2 + (y1 - y0) ** 2), 0, 1)), A = (u: number, v: number) => at(g, u * N, v), fade = (u: number, v: number) => skin(...A(u, v))
    lay([path([-10, -10, 1010, -10, 1010, 810, -10, 810])], lit, { to: far, grad: [x0, y0, x1, y1], detail: 0.22, bulge: 0, flow: arch })
    // the cheek, warm and round
    lay([blob(g, Q([-2.4, 2.4, -1.2, 1.75, 0.1, 1.9, 0.9, 2.5, 1.2, 3.6, 0.3, 4.8, -1.4, 5.0, -2.7, 4.0]), 6)], mix(fade(-0.7, 3.2), e.role('cheek'), 0.3), { to: fade(-0.7, 2.6), grad: [...A(-0.7, 3.4), 0, W * 1.7], radial: true, detail: 0.28, bulge: 0, flow: { mode: 'contour', force: 0.5 } })
    // under the brow the socket sinks in, deepest beside the nose
    lay([blob(g, Q([1.34, 0.3, 1.12, -0.5, 0.5, -1.1, -0.3, -1.25, -1.0, -0.9, -1.4, -0.3, -2.0, -0.5, -1.75, -1.5, -0.9, -2.2, 0.2, -2.45, 1.0, -2.2, 1.5, -1.5, 1.56, -0.5]), 6)], mix(t.half, t.dark, N === S ? 0.3 : 0.65), { to: fade(-1.7, -1.2), grad: [...A(1.1, -1.0), ...A(-1.6, -1.3)], detail: 0.32, bulge: 0, flow: { mode: 'contour', force: 0.6 } })
    // the wing of the nose, then its bridge catching the light
    const flank = N !== S, edge = [1.5, -2.9, 1.84, -1.9, 1.98, -0.9, 2.12, 0.6, 2.42, 2.4, 2.9, 4.6, 3.2, 7]
    lay([path([...sweep(g, Q(edge), 5), ...sweep(g, Q([1.5, 7, 1.34, 3.6, 1.22, 1.6, 1.3, 0.2, 1.48, -0.9, 1.52, -1.8, 1.44, -2.9]), 5)])], flank ? mix(t.half, t.dark, 0.62) : mix(t.light, t.base, 0.3), { to: fade(1.25, 0.5), grad: [...A(2.1, 0.5), ...A(1.28, 0.7)], detail: 0.3, bulge: 0, flow: { mode: 'angle', at: [Math.PI / 2 - N * 0.12], force: 0.75 } })
    lay([path([...sweep(g, Q(edge.slice(2)), 5), ...sweep(g, Q([5.6, 7, 5.2, 4.6, 4.2, 2.4, 3.5, 0.6, 3.1, -0.9, 2.6, -2.2, 1.95, -3.0]), 5)])], flank ? mix(t.light, e.role('eyeWhite'), 0.14) : mix(t.half, t.base, 0.45), { to: flank ? t.base : mix(t.half, t.dark, 0.4), grad: [...A(2.0, 0), ...A(3.3, 0.2)], detail: 0.28, bulge: 0, flow: { mode: 'angle', at: [Math.PI / 2 - N * 0.12], force: 0.75 } })
    // the tear trough, a soft valley from the inner corner outward
    lay([turnRight(ribbon(sweep(g, Q([1.1, 0.5, 0.72, 1.2, 0.05, 1.62, -0.6, 1.66]), 5), (k) => H * 0.14 * Math.sin(Math.PI * clamp(k * 0.94 + 0.03, 0, 1))))], mix(fade(0.6, 1.2), t.dark, 0.3), { to: fade(-0.5, 1.7), grad: [...A(0.9, 0.8), ...A(-0.5, 1.7)], detail: 0.4, bulge: 0 })
  } else if (im > 0.3) {
    const k = lone ? 1 : 0.62
    lay([blob(g, Q([-1.62, 0, -1.4, -1.5, -0.4, -2.35, 0.6, -2.2, 1.45, -1.2, 1.55, 0.2, 1.1, 1.35, 0.1, 1.85, -0.95, 1.5]).map((v, j) => v * (j % 2 ? k : lerp(1, k, 0.4))), 6)], t.base, { to: mix(t.half, e.behind(g.y), lone ? 0.82 : 0.4), grad: [g.x, g.y, W * 0.75, W * 1.6], radial: true, detail: 0.4, bulge: 0.1, flow: { mode: 'contour', force: 0.6 } })
  }
  const big = H > 15, crease = lidU.map((v, k) => (k % 2 ? v - lerp(0.16, 0.42, 1 - Math.abs(k / 41 - 0.5) * 2) * (big ? 1 : 0.8) : v * 1.07)), lash = clamp(H * 0.1, 1.8, 16)
  if (im > 0.12 && big) {
    // the lower lid and the hollow under it
    const under = [...lidD, ...lidD.flatMap((_, k) => (k % 2 ? [] : [lidD[40 - k]! * 1.06, lidD[41 - k]! + 0.42 * (1 - (k / 20 - 1) ** 2) + 0.06]))]
    lay([curve(place(g, under), true, 2)], mix(t.base, t.light, 0.6), { to: mix(t.half, t.dark, 0.25), grad: [...at(g, 0, 0.75), ...at(g, S * 0.1, 1.36)], detail: 0.6, part: e.part(), bulge: 0.3, flow: { mode: 'contour', force: 0.7 } })
    // the upper lid, a curved shutter with its fold
    const hood = [...crease, ...lidU.flatMap((_, k) => (k % 2 ? [] : [lidU[40 - k]!, lidU[41 - k]!]))]
    lay([curve(place(g, hood), true, 2)], t.light, { to: mix(t.half, t.dark, 0.35), grad: [...at(g, -S * 0.5, -1.1), ...at(g, S * 0.95, -0.35)], detail: 0.6, part: e.part(), bulge: 0.6, flow: { mode: 'contour', force: 0.8 } })
    lay([turnRight(ribbon(curve(place(g, crease), false, 2), (k) => H * 0.062 * Math.sin(Math.PI * clamp(k * 0.94 + 0.03, 0, 1)) ** 0.8))], mix(t.dark, t.deep, 0.55), { to: mix(t.half, t.dark, 0.6), grad: [...at(g, N * 0.4, 0), ...at(g, -N * 1.0, 0)], detail: 0.85 })
  }
  /* the ball */
  const ball = e.part(), wet = (paths: Path[], color: RGB, z: { to?: RGB; grad?: Fill['grad']; radial?: boolean; bulge?: number; flow?: Flow } = {}) => e.fill({ paths, color, color2: z.to, grad: z.grad, radial: z.radial, mat: Material.object, bulge: z.bulge ?? 0.5, part: ball, detail: 0.85, flow: z.flow ?? { mode: 'contour', force: 0.5 } })
  wet([open], white, { to: mix(white, t.dark, 0.5), grad: [ix, iy, ir * 0.9, W * 1.02], radial: true })
  wet([within([...place(g, lidU), ...place(g, lidU.flatMap((_, k) => (k % 2 ? [] : [lidU[40 - k]!, lidU[41 - k]! + 0.34 * (1 - (k / 20 - 1) ** 4)])))])], mix(white, t.dark, 0.62), { to: mix(white, t.dark, 0.34), grad: [...at(g, 0, -0.9), ...at(g, 0, -0.4)] })
  const duct = at(g, N * 0.93, read(U, N * 0.93)); if (big) wet([within(blob(frame(...duct, W * 0.12, H * 0.2, rot), [-1.1, 0.1, 0, -0.7, 1, 0.2, 0, 0.9], 4))], mix(e.role('cheek'), e.role('lip'), 0.35), { bulge: 0.6 })
  /* the iris lies in the shadow of the lid and lights up below, opposite the window */
  const disc = (k: number, x = ix, y = iy, r = ir) => ellipse(x, y, r * k, r * k, 0, 40), rays: Flow = { mode: 'rays', at: [px, py], force: 0.95 }
  wet([within(disc(1), 0.02)], mix(shade(hue, -0.13), dark, 0.35), { flow: { mode: 'contour', force: 0.9 } })
  wet([within(disc(0.9), 0.02)], shade(hue, -0.05), { to: mix(shade(hue, 0.12), e.role('sun'), 0.14), grad: [ix - S * ir * 0.5, iy - ir * 0.7, ix + S * ir * 0.45, iy + ir * 0.75], flow: rays })
  if (ir > 13) {
    const spokes = (from: number, count: number, a: number, z: number, thick: number) => [...Array(count).keys()].map((k) => { const w = ((k + from) / count) * Math.PI * 2, r = ir * (z - 0.1 * ((k * 7) % 4) / 3), x = Math.cos(w), y = Math.sin(w), s0 = Math.max(pr, ir * a); return turnRight(within(ribbon([px + x * s0, py + y * s0, lerp(px, ix, 0.5) + x * (s0 + r) * 0.5, lerp(py, iy, 0.5) + y * (s0 + r) * 0.5, ix + x * r, iy + y * r], (q) => ir * thick * (1.2 - 0.7 * q)), 0.03)) })
    wet(spokes(0, 22, 0.4, 0.84, 0.018), shade(hue, 0.14), { to: mix(shade(hue, 0.18), e.role('sun'), 0.25), grad: [ix - S * ir * 0.4, iy - ir * 0.6, ix + S * ir * 0.4, iy + ir * 0.6], flow: rays, bulge: 0.5 }); wet(spokes(0.5, 22, 0.4, 0.88, 0.014), shade(hue, -0.15), { flow: rays })
  }
  wet([within([...place(g, lidU), ...place(g, lidU.flatMap((_, k) => (k % 2 ? [] : [lidU[40 - k]!, lidU[41 - k]! + 0.3 * (1 - (k / 20 - 1) ** 4)])))]).map((v, k, z) => { const j = k & ~1, x = z[j]!, y = z[j + 1]!, d = Math.hypot(x - ix, y - iy); return d > ir * 0.98 ? (k % 2 ? iy + ((y - iy) / d) * ir * 0.98 : ix + ((x - ix) / d) * ir * 0.98) : v }) as Path], mix(shade(hue, -0.2), dark, 0.5))
  wet([within(disc(1, px, py, pr), 0.02)], e.role('pupil'))
  const hx = ix - S * ir * 0.36, hy = Math.max(iy - ir * 0.36, at(g, into(g, ix - S * ir * 0.36, iy)[0], read(U, into(g, ix, iy)[0]))[1] + H * 0.3), gl = ir * 0.16; if (ir > 5) e.fill({ paths: [blob(frame(hx, hy, gl * 1.05, gl * 1.2, -S * 0.2), [-0.9, -0.8, 0.9, -0.95, 1, 0.8, -0.8, 1], 4)], color: mix(e.role('eyeWhite'), e.role('sun'), 0.06), mat: Material.object, detail: 1 })
  /* the wet edge of the lower lid, then the dark line of the lashes */
  if (big) lay([turnRight(ribbon(curve(place(g, lidD.map((v, k) => (k % 2 ? v + 0.035 : v)).slice(2, -2)), false, 2), (k) => H * 0.04 * Math.sin(Math.PI * clamp(k * 0.9 + 0.05, 0, 1)) ** 0.5))], mix(t.light, e.role('cheek'), 0.35), { detail: 0.9 })
  e.fill({ paths: [turnRight(ribbon(curve(place(g, lidU), false, 2), (k) => { const z = N > 0 ? 1 - k : k; return lash * (0.25 + 0.75 * z ** 0.7) * (0.35 + 0.65 * Math.sin(Math.PI * clamp(k, 0.05, 0.95)) ** 0.5) * 0.8 }))], color: dark, mat: Material.object, detail: 0.95, flow: { mode: 'contour' } })
  /* lashes: drawn ones in place, invented ones fan outward */
  const hairs: Path[] = [], drawnL = strokes.filter((s) => !taken.has(s) && (s.role === 'lash' || (s.role === '' && !(s.box.w > W * 0.8 && s.box.h < s.box.w * 0.4 && !restless(s)) && Math.max(s.box.w, s.box.h) < W * 1.1 && into(g, ...mid(s))[1] < read(U, clamp(into(g, ...mid(s))[0], -1, 1)) + 0.1))), browS = strokes.find((s) => !taken.has(s) && !drawnL.includes(s) && (s.role === 'brow' || (s.role === '' && s.box.w > W * 0.6 && s.box.w > s.box.h * 1.6 && into(g, ...mid(s))[1] < -1.05)))
  for (const s of drawnL) { taken.add(s); if (restless(s)) { hairs.push(turnRight(ribbon(s.pts, () => lash * 0.22))); continue } const p = thin(s.pts, 6), a = into(g, p[0]!, p[1]!), z = into(g, p[p.length - 2]!, p[p.length - 1]!), out = Math.hypot(a[0], a[1]) < Math.hypot(z[0], z[1]); hairs.push(turnRight(ribbon(curve(p, false, 3), (k) => lash * 0.34 * (out ? 1.15 - k : 0.15 + k)))) }
  if (!drawnL.length && im > 0.3 && big) for (let k = 0; k < 17; k++) { const z = k / 16, u = lerp(0.72, -0.99, z) * N, v = read(U, u), l = lerp(0.2, 0.52, Math.sin(Math.PI * clamp(z * 0.62 + 0.12, 0, 1))) * (0.85 + 0.3 * ((k * 5) % 3) / 2), a = lerp(0.12, -1.0, z) * N * 0.62, [x, y] = at(g, u, v); const p = [x, y, x + (Math.sin(a) * 0.45 - 0.06 * N) * l * H, y - 0.34 * l * H * Math.cos(a), x + Math.sin(a) * l * H * 1.05, y - l * H * Math.cos(a)]; hairs.push(turnRight(ribbon(curve(p, false, 4), (q) => lash * 0.24 * (1.1 - q)))) }
  if (!drawnL.length && im > 0.55 && H > 34) for (let k = 0; k < 9; k++) { const u = lerp(0.35, -0.9, k / 8) * N, [x, y] = at(g, u, read(D, u) + 0.06), a = -N * lerp(0.1, 0.8, k / 8), l = H * 0.17; hairs.push(turnRight(ribbon([x, y, x + Math.sin(a) * l * 0.5, y + l * 0.55, x + Math.sin(a) * l, y + l * Math.cos(a)], (q) => lash * 0.12 * (1.1 - q)))) }
  if (hairs.length) e.fill({ paths: hairs, color: crayon(e, drawnL) ?? dark, mat: Material.object, detail: 1, flow: { mode: 'angle', at: [-Math.PI / 2] } })
  /* the brow */
  if (browS) taken.add(browS)
  if (browS || (im > 0.45 && big)) {
    const raw = Array.from(browS ? curve(thin(browS.pts, 8), false, 3) : sweep(g, Q([1.05, -1.72, 0.5, -2.12, -0.4, -2.3, -1.05, -2.02, -1.5, -1.5]), 5)), inward = into(g, raw[0]!, raw[1]!)[0] * N > 0, spine = inward ? raw : raw.map((_, j) => raw[raw.length - 2 - (j & ~1) + (j & 1)]!), k = clamp(H * 0.17, 2, 30), c = crayon(e, browS ? [browS] : undefined) ?? mix(e.role('hair'), t.deep, 0.25)
    if (H < 34) paintBrow(e, { part, bulge: 0.12 }, spine, k, c)
    else {
      const n = spine.length / 2, half = along([0.35, 0.95, 1, 0.8, 0.5, 0.12])
      e.fill({ paths: [turnRight(ribbon(spine, (q) => k * half(q)))], color: mix(c, t.half, 0.3), color2: c, grad: [spine[0]!, spine[1]!, spine[n]!, spine[n + 1]!], mat: Material.object, bulge: 0.3, detail: 0.7, flow: { mode: 'contour', force: 0.9 } })
      const hair = (from: number) => [...Array(17).keys()].map((j) => { const q = (j + from) / 17.5, m = Math.min(n - 2, Math.floor(q * (n - 1))), x = spine[m * 2]!, y = spine[m * 2 + 1]!, d = Math.atan2(spine[m * 2 + 3]! - y, spine[m * 2 + 2]! - x), h = k * half(q), away = Math.sin(d) * Math.cos(rot) > 0 || Math.cos(d) < 0 ? 1 : -1, lean = d + away * -lerp(1.15, 0.12, clamp(q * 1.5, 0, 1)), z = ((j * 7) % 5) / 4 - 0.5, sx0 = x - Math.sin(d) * h * z, sy0 = y + Math.cos(d) * h * z, l = k * lerp(1.7, 2.4, q) * half(q) ** 0.4; return turnRight(ribbon([sx0, sy0, sx0 + Math.cos(lean) * l * 0.5, sy0 + Math.sin(lean) * l * 0.5, sx0 + Math.cos(lerp(lean, d, 0.6)) * l, sy0 + Math.sin(lerp(lean, d, 0.6)) * l], (w) => k * 0.085 * (1.15 - w))) })
      e.fill({ paths: hair(0), color: shade(c, -0.09), mat: Material.object, detail: 1, flow: { mode: 'contour' } }); e.fill({ paths: hair(0.5), color: mix(c, t.half, 0.18), mat: Material.object, detail: 1, flow: { mode: 'contour' } })
    }
  }
  e.trace(o, i, t.base, (s) => !taken.has(s), clamp(H * 0.06, 2.5, 7))
}

