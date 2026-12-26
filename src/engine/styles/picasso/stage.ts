/**
 * Where a cubist picture is set up: a pile of shapes and lines, his paints by day and by night, and the patterns he
 * filled single shapes with. Recipes (face.ts, things.ts, rooms.ts) only ever talk to this.
 */
import type { Look, Role } from '../../style.ts'
import type { CleanStroke, RGB, Scene, SceneObject } from '../../types.ts'
import type { Lent } from './memo.ts'
import { hex, lightness, mix, shade, toLab, fromLab } from './colour.ts'
import { type Poly, along, area, beside, between, bounds, box, chance, clamp, crossings, key, leaf, lerp, oval, within } from './geom.ts'
import { Layout, type Plane, type PlaneOptions, type Stripe, type StripeOptions } from './sheet.ts'
import { BLACK, CREAM, type Ladder, ladder } from './paintbox.ts'

/** Lights that stay bright when the rest of the picture goes to bed. */
const cache = new Map<string, RGB>()

/** An eye to come: where, how wide, how tilted. */
export interface Gaze { x: number; y: number; w: number; tilt: number; k: number; round: boolean }

/**
 * Two visitors never get the same room or the same sitter: the place where they began decides, and it stays put while they go on.
 * (Asked of the mark itself, not of the cleaned stroke: a ring that closes when the pen is lifted begins somewhere else after that.)
 */
export const seedOf = (scene: Scene): number => key(scene.seed, 5)

export { openAir } from '../../scene/stage.ts'

export class Stage extends Layout {
  readonly scene: Scene
  readonly look: Look
  readonly night: number
  readonly seed: number
  /** strokes that a recipe borrowed from elsewhere: two loose ticks that turned out to be eyes */
  readonly taken = new Set<CleanStroke>()
  /** lines that belong to no thing, for the very end */
  free: CleanStroke[] = []
  /** the ones among them that are letters */
  readonly letters = new Set<CleanStroke>()

  /** what the shared builders made of the same scene: they know where a thigh or a wheel goes */
  readonly base: Lent | null
  /** how many shapes there were before the thing that is being painted now */
  begun = 0
  /** shadows and dark neighbours: they stand beside a thing and are no part of it */
  readonly ghosts = new Set<Plane>()
  /** windows, wheels, the heart of a flower: what a thing is known by, whatever runs through it */
  readonly signs = new Set<Plane>()
  sign(...list: (Plane | null)[]) { for (const q of list) if (q) this.signs.add(q) }
  /** what the visitor drew inside a thing, in their own line: it has to be seen, whatever it lies on */
  readonly marks = new Set<Stripe>()
  /** a stage that paints its own eyes only wants to know where they go */
  gazes: Gaze[] | null = null

  constructor(scene: Scene, look: Look, base: Lent | null = null, seed = seedOf(scene)) {
    super()
    this.base = base
    this.scene = scene
    this.look = look
    this.night = scene.night
    this.seed = seed
  }

  /** A paint by its day colour; at night the whole box sinks into blue. */
  c(day: string): RGB { let c = cache.get(day); if (!c) cache.set(day, (c = hex(day))); return this.dusk(c) }
  dusk(c: RGB, much = this.night): RGB {
    if (much <= 0) return c
    const [L, a, b] = toLab(c)
    return fromLab([L * (1 - 0.34 * much) + 0.01, a * (1 - 0.22 * much), b * (1 - 0.3 * much) - 0.026 * much * (1 - L * 0.4)])
  }
  role(r: Role): RGB { return this.look.role(r, this.night) }
  /** What burns has its own light: no hour of the day changes it. */
  flame(day: string): RGB { return hex(day) }
  tint(c: RGB): RGB { return this.look.tint(c) }
  steps(c: RGB): Ladder { return ladder(c) }
  /** The side turned from the light: 1 right, -1 left. */
  get lee(): 1 | -1 { return this.scene.key[0] > 0 ? -1 : 1 }
  get black() { return BLACK }
  get cream() { return this.dusk(CREAM, this.night * 0.5) }

  /** A number that belongs to a stroke for good: where it began. The first of all is known by being the first, so a ring keeps its colours when it closes. */
  known(q: CleanStroke): number { return q === (this.scene.strokes[0] ?? q) ? key(this.seed, 1) : key(this.seed, q.raw[0] ?? 0, q.raw[1] ?? 0) }
  /** The same for an object: its first stroke. */
  keyOf(o: SceneObject): number {
    const s = this.scene.strokes[o.strokes[0] ?? -1]
    return s ? this.known(s) : key(this.seed, o.box.x, o.box.y)
  }

  /** A contour: black, cream where it runs through the dark. */
  ink(p: Poly, width: number, o: StripeOptions = {}) { this.line(p, width, null, o) }
  /** whether edges may be drawn twice */
  twice = true

  /**
   * The outline of a thing, drawn the way a hand does it: lifted at the corners, heavy where the thing turns from the
   * light, thin where it faces it, and now and then left out, because the colour already says it.
   */
  contour(p: Poly, width: number, k: number, o: StripeOptions & { gaps?: number } = {}) {
    const { gaps = 0.16, ...rest } = o, n = p.length >> 1
    if (n < 3 || !(width > 0)) return
    const turn = area(p) > 0 ? 1 : -1, b = bounds(p), S = Math.max(b.w, b.h), at = (i: number) => ((i % n) + n) % n
    // lift the brush at the sharpest corners, or anywhere on a round thing
    const bend: [number, number][] = []
    for (let i = 0; i < n; i++) { const a = at(i - 1) * 2, c = at(i + 1) * 2, ux = p[i * 2]! - p[a]!, uy = p[i * 2 + 1]! - p[a + 1]!, vx = p[c]! - p[i * 2]!, vy = p[c + 1]! - p[i * 2 + 1]!, t = Math.abs(Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy)); if (t > 0.5) bend.push([t, i]) }
    bend.sort((q, r) => r[0] - q[0])
    let lifts = bend.slice(0, 6).map((q) => q[1])
    if (lifts.length < 2) { const f = Math.floor(chance(k, 200) * n); lifts = [f, at(f + Math.floor(n * between(k, 201, 0.3, 0.42))), at(f + Math.floor(n * between(k, 202, 0.62, 0.75)))] }
    lifts = [...new Set(lifts)].sort((q, r) => q - r)
    if (S < 26 || lifts.length < 2) return this.ink(p, width, { closed: true, key: k, ...rest })
    lifts.forEach((a, i) => {
      const z = i + 1 < lifts.length ? lifts[i + 1]! : lifts[0]! + n, q: Poly = []
      let nx = 0, ny = 0
      for (let j = a; j <= z; j++) { const v = at(j) * 2; q.push(p[v]!, p[v + 1]!); if (j < z) { const w = at(j + 1) * 2; nx += (p[w + 1]! - p[v + 1]!) * turn; ny -= (p[w]! - p[v]!) * turn } }
      const L = Math.hypot(nx, ny) || 1, lit = (nx * this.scene.key[0] + ny * this.scene.key[1]) / L, j = key(k, 210, i)
      if (lit > 0.25 && chance(j, 1) < gaps && S > 60) return
      // Measured on three canvases: two thirds of his edges are 1.3 to 2.9 units wide, and the heavy ones lie on the side of the shadow.
      const heavy = lit < -0.18 && chance(j, 3) < 0.86, w = heavy ? width * between(j, 2, 1, 1.35) : clamp(width * between(j, 2, 0.24, 0.42), Math.min(width, 1.5), 3.1)
      this.ink(q, w, { key: j, swell: heavy ? 0.5 : 0.3, taper: 0.14, dry: lit > 0.2 ? 0.3 : 0.12, ...rest })
      // and here and there a thin one beside it, a little off, as if the edge had been drawn twice (half of his lines are 1.3 to 2.9 units wide)
      if (!this.twice || S < 70 || L < 46 || chance(j, 5) > 0.42) return
      const off = turn * (chance(j, 6) < 0.62 ? 1 : -1) * (width * 0.6 + between(j, 7, 3, 7.5)), t0 = between(j, 8, 0, 0.22), t1 = between(j, 9, 0.74, 1), many = Math.max(1, Math.min(14, (q.length >> 1) - 1)), thin: Poly = []
      for (let m = 0; m <= many; m++) { const [ax, ay] = along(q, lerp(t0, t1, m / many)); thin.push(ax, ay) }
      this.ink(beside(thin, off), between(j, 10, 1.3, 2.5), { swell: 0.3, taper: 0.35, dry: 0.2, ...rest, key: key(j, 11) })
    })
  }

  /** A shape with its contour. `slip` lets the line miss the edge a little, as if the colour had been laid by feel. */
  shape(p: Poly, color: RGB, o: PlaneOptions = {}, width = 0, line: StripeOptions = {}): Plane | null {
    const s = this.plane(p, color, o)
    if (s && width > 0) this.contour(s.p, width, s.key, line)
    return s
  }

  /* ---------------------------------------------------------------- patterns: always on one shape, and they stop dead at its edge */

  /** Stripes across a shape. Hand-ruled: spacing and weight wander, some start late. */
  stripes(on: Plane | null, dir: number, pitch: number, width: number, color: RGB | null, o: StripeOptions & { late?: number } = {}) {
    if (!on) return
    const { late = 0.12, ...rest } = o, dx = Math.cos(dir), dy = Math.sin(dir), nx = -dy, ny = dx, b = on.b
    const reach = (Math.abs(nx) * b.w + Math.abs(ny) * b.h) / 2, n = Math.min(60, Math.floor((reach * 2) / Math.max(4, pitch)))
    for (let i = 0; i <= n; i++) {
      const k = key(on.key, i, 3), d = -reach + (i + 0.5 + (chance(k, 1) - 0.5) * 0.36) * ((reach * 2) / (n + 1)), x = b.cx + nx * d, y = b.cy + ny * d, at = crossings(on.p, x, y, dx, dy)
      for (let j = 0; j + 1 < at.length; j += 2) {
        const L = at[j + 1]! - at[j]!
        if (L < pitch * 0.5) continue
        const a = at[j]! + (chance(k, 2) < late * 2 ? L * between(k, 3, 0.02, late) : -2), z = at[j + 1]! - (chance(k, 4) < late * 2 ? L * between(k, 5, 0.02, late) : -2), lean = (chance(k, 6) - 0.5) * pitch * 0.35
        this.line([x + dx * a - nx * lean, y + dy * a - ny * lean, x + dx * z + nx * lean, y + dy * z + ny * lean], width * between(k, 7, 0.75, 1.2), color, { on, key: k, swell: 0.22, taper: 0.05, dry: 0.3, ...rest })
      }
    }
  }

  /** Rows of blots. */
  dots(on: Plane | null, pitch: number, r: number, color: RGB | null, o: StripeOptions = {}) {
    if (!on) return
    const b = on.b, turn = between(on.key, 31, -0.3, 0.3), c = Math.cos(turn), s = Math.sin(turn), n = Math.ceil(Math.hypot(b.w, b.h) / pitch / 2) + 1
    if (n > 22) return
    for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) {
      const k = key(on.key, i, j), u = (i + (j & 1) * 0.5 + (chance(k, 1) - 0.5) * 0.22) * pitch, v = (j * 0.87 + (chance(k, 2) - 0.5) * 0.22) * pitch, x = b.cx + u * c - v * s, y = b.cy + u * s + v * c
      if (x < b.x0 || x > b.x1 || y < b.y0 || y > b.y1) continue
      const a = chance(k, 3) * 3, l = r * between(k, 4, 0.1, 0.5)
      this.line([x - Math.cos(a) * l, y - Math.sin(a) * l, x + Math.cos(a) * l, y + Math.sin(a) * l], r * 2 * between(k, 5, 0.8, 1.15), color, { on, key: k, swell: 0, taper: 0, dry: 0, ...o })
    }
  }

  /** Harlequin's costume: lozenges of paint in a few colours, laid on their tips. */
  lozenges(on: Plane | null, w: number, h: number, colors: readonly RGB[], turn = 0, gap = 0) {
    if (!on || !colors.length) return
    const b = on.b, c = Math.cos(turn), s = Math.sin(turn), nx = Math.ceil(Math.hypot(b.w, b.h) / w) + 1, ny = Math.ceil(Math.hypot(b.w, b.h) / h) + 1, host = area(on.p) < 0 ? on.p : on.p
    if (nx * ny > 260) return
    for (let j = -ny; j <= ny; j++) for (let i = -nx; i <= nx; i++) {
      const u = (i + (j & 1) * 0.5) * w, v = j * h * 0.5, x = b.cx + u * c - v * s, y = b.cy + u * s + v * c, rx = w / 2 - gap, ry = h / 2 - gap
      if (x < b.x0 - w || x > b.x1 + w || y < b.y0 - h || y > b.y1 + h) continue
      const n = (((i + (j & 1 ? j : 0)) % colors.length) + colors.length + (j & 3)) % colors.length, color = colors[n]!
      if (gap === 0 && (j & 1) === 0 && colors.length < 3) continue
      for (const q of within(host, [x - rx * c, y - rx * s, x + ry * s, y - ry * c, x + rx * c, y + rx * s, x - ry * s, y + ry * c])) this.plane(q, color, { under: on.color, dir: on.dir, rough: on.rough, key: key(on.key, i, j) })
    }
  }

  /** A chequered cloth. */
  checks(on: Plane | null, pitch: number, color: RGB, turn = 0) {
    if (!on) return
    const b = on.b, c = Math.cos(turn), s = Math.sin(turn), n = Math.ceil(Math.hypot(b.w, b.h) / pitch / 2) + 1
    if (n > 12) return
    for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) {
      if ((i + j) & 1) continue
      const p: Poly = []
      for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]] as const) { const x = (i + u) * pitch, y = (j + v) * pitch; p.push(b.cx + x * c - y * s, b.cy + x * s + y * c) }
      for (const q of within(on.p, p)) this.plane(q, color, { under: on.color, dir: on.dir, rough: on.rough, key: key(on.key, i, j) })
    }
  }

  /** Two sets of thin lines: a fishing net, a cane seat, a grating. */
  net(on: Plane | null, a: number, b: number, pitch: number, width: number, color: RGB | null) {
    this.stripes(on, a, pitch, width, color, { late: 0.03 })
    this.stripes(on, b, pitch * 1.1, width, color, { late: 0.03 })
  }

  /** Leaves in rows, as on wallpaper and tablecloths. */
  leaves(on: Plane | null, pitch: number, color: RGB, dir = 0) {
    if (!on) return
    const b = on.b, n = Math.ceil(Math.hypot(b.w, b.h) / pitch / 2) + 1, c = Math.cos(dir), s = Math.sin(dir)
    if (n > 14) return
    for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) {
      const k = key(on.key, i, j), u = (i + (j & 1) * 0.5) * pitch, v = j * pitch * 0.62, x = b.cx + u * c - v * s, y = b.cy + u * s + v * c, a = dir + ((i + j) & 1 ? 0.75 : 2.35) + (chance(k, 1) - 0.5) * 0.4, l = pitch * 0.36
      if (x < b.x0 - l || x > b.x1 + l || y < b.y0 - l || y > b.y1 + l) continue
      this.line([x - Math.cos(a) * l, y - Math.sin(a) * l, x + Math.cos(a + 0.35) * l * 0.2, y + Math.sin(a + 0.35) * l * 0.2, x + Math.cos(a) * l, y + Math.sin(a) * l], pitch * 0.26, color, { on, key: k, swell: 0.1, taper: 0.95, dry: 0.2 })
    }
  }

  /**
   * Wallpaper: one small sign in a few quick strokes, repeated in rows. It runs on over every colour between `first`
   * and `last`, light where the wall is dark and dark where it is light.
   */
  paper(first: Plane | null, last: Plane | null, pitch: number, width: number, k: number) {
    if (!first || !last) return
    const b = first.b, x1 = Math.max(b.x1, last.b.x1), y1 = Math.max(b.y1, last.b.y1), kind = Math.floor(chance(k, 1) * 4), r = pitch * 0.3, turn = between(k, 2, -0.12, 0.12)
    // the sign, as strokes round (0, 0)
    const sign: Poly[] = kind === 0 ? [[0, 1.1, 0.05, -1.1], [-0.75, 0.55, -0.2, 0.3, -0.06, -0.3], [0.75, 0.55, 0.22, 0.25, 0.08, -0.35], [-0.6, -0.35, -0.15, -0.5, 0, -0.95], [0.62, -0.4, 0.2, -0.55, 0.06, -1]]
      : kind === 1 ? [[-0.9, 0, 0.9, 0.06], [0.05, -0.9, -0.03, 0.9], [-0.6, -0.55, 0.62, 0.6]]
        : kind === 2 ? [[0, 0.9, -0.85, -0.3], [0, 0.9, -0.35, -0.85], [0, 0.9, 0.3, -0.9], [0, 0.9, 0.85, -0.25]]
          : [[-0.5, -0.8, -0.8, 0, -0.45, 0.8], [0.45, -0.8, 0.78, 0, 0.5, 0.8], [0, -0.35, 0.03, 0.4]]
    for (let j = 0, y = b.y0 + pitch * 0.4; y < y1 && j < 16; j++, y += pitch * 0.9) for (let i = 0, x = b.x0 + pitch * (j & 1 ? 0.95 : 0.45); x < x1 && i < 16; i++, x += pitch) {
      const q = key(k, i, j), a = turn + (chance(q, 1) - 0.5) * 0.3, c = Math.cos(a), v = Math.sin(a), px = x + (chance(q, 2) - 0.5) * pitch * 0.14, py = y + (chance(q, 3) - 0.5) * pitch * 0.14
      for (const [n, g] of sign.entries()) { const p: Poly = []; for (let m = 0; m < g.length; m += 2) p.push(px + (g[m]! * c - g[m + 1]! * v) * r, py + (g[m]! * v + g[m + 1]! * c) * r); this.line(p, width * between(q, 4 + n, 0.8, 1.2), null, { lo: first, hi: last, key: key(q, n), taper: 0.45, dry: 0.25, swell: 0.3 }) }
    }
  }

  /** A few short parallel strokes: his shorthand for a shadow beside a nose or under a chin. */
  hatch(x: number, y: number, across: number, n: number, pitch: number, len: number, width: number, color: RGB | null, o: StripeOptions = {}, k = key(x, y)) {
    const dx = Math.cos(across), dy = Math.sin(across), mx = -dy, my = dx
    for (let i = 0; i < n; i++) {
      const j = key(k, i), d = (i - (n - 1) / 2) * pitch, l = (len / 2) * between(j, 1, 0.7, 1.15) * (1 - 0.35 * Math.abs((i / Math.max(1, n - 1)) * 2 - 1)), e = (chance(j, 2) - 0.5) * pitch * 0.5, px = x + mx * d + dx * e, py = y + my * d + dy * e
      this.line([px - dx * l, py - dy * l, px + dx * l, py + dy * l], width * between(j, 3, 0.8, 1.2), color, { key: j, swell: 0.2, taper: 0.35, dry: 0.3, ...o })
    }
  }
}

/** Far enough apart in lightness to be told apart across a room? If not, move the first one. */
export function apart(c: RGB, from: RGB, by = 0.16): RGB {
  const d = lightness(c) - lightness(from)
  if (Math.abs(d) >= by) return c
  const up = lightness(from) + by < 0.93 && (d >= 0 || lightness(from) - by < 0.2)
  return shade(c, up ? by - d : -by - d)
}
/** Keep this paint if it can be told from everything that lies at these places; else the nearest lighter or darker one that can. */
export function clearest(s: Stage, spots: Poly, own: RGB, by = 0.1): RGB {
  const L: number[] = []
  for (let i = 0; i < spots.length; i += 2) { const c = s.at(spots[i]!, spots[i + 1]!)?.color; if (c) L.push(lightness(c)) }
  const l = lightness(own)
  let best = 0, d = -1
  for (const m of [0, 0.06, -0.06, 0.12, -0.12, 0.18, -0.18, 0.25, -0.25, 0.32]) { if (l + m < 0.1 || l + m > 0.94) continue; const n = Math.min(1, ...L.map((q) => Math.abs(q - l - m))); if (n >= by) return m ? shade(own, m) : own; if (n > d) { d = n; best = m } }
  return shade(own, best)
}
export { BLACK, CREAM, bounds, box, hex, leaf, lightness, mix, oval, shade, toLab, fromLab }
