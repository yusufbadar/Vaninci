/**
 * Analytic cubism is built from one thing: a tilted card, dark along one edge and melting into whatever lies behind it
 * at the other. Laid over each other by the dozen they give a body that opens into the room (docs/research/picasso.md, 7).
 */
import type { RGB } from '../../types.ts'
import { type Poly, TAU, area, between, bounds, centre, chance, choose, clamp, inside, key, length, lerp, scaled, size, split, tidy } from './geom.ts'
import { skyline } from './reading.ts'
import type { Plane, StripeOptions } from './sheet.ts'
import { Stage, fromLab, hex, mix, shade, toLab } from './stage.ts'
import { openAir } from './herd.ts'

const UMBER = hex('#2b241d'), RUST = hex('#3b2615')
export interface CardOptions {
  k: number
  /** how much darker the dark edge is, in lightness */
  deep?: number
  /** how much lighter the far side is */
  lift?: number
  /** 0 the far side keeps its own colour .. 1 it is the colour of what lies behind */
  fade?: number
  /** the dark edge is the one nearest this point */
  from?: [number, number]
  /** which way the dabs run */
  dir?: number
  /** width of the line that runs along the dark edge, and sometimes round the corner; 0 none */
  line?: number
}

export class Shards extends Stage {
  /** the middle of what was drawn, and how far it reaches: everything is densest there and thins out toward the edges */
  focus = { x: 500, y: 400, rx: 260, ry: 260 }
  /** how many things share the picture, the big ones counting most */
  crowd = 1
  /** How deep the night sinks into the paint: all the way in the wall, half as far in what stands before it, or nobody would see who is there. */
  moonlit = 1
  override dusk(c: RGB, much = this.night): RGB { return super.dusk(c, much * this.moonlit) }
  /** the tilt all upright edges share */
  tilt = 0
  /** Sheets of light laid down so far. What is drawn on one of them is only a line and brings no sheet of its own. */
  papers: Poly[] = []
  private laid = 0
  override rest() { super.rest(); this.laid = this.papers.length }
  override back() { super.back(); this.papers.length = Math.min(this.papers.length, this.laid) }
  /** Does most of this lie on such a sheet? */
  papered(p: Poly): boolean { const n = p.length >> 1; return this.papers.some((q) => { let m = 0; for (let i = 0; i < p.length; i += 2) if (inside(q, p[i]!, p[i + 1]!)) m++; return m > n * 0.8 }) }
  /** what stands in the picture: middle and half size of each thing, and whether it hides what is behind it */
  things: [number, number, number, number, boolean][] = []

  /** Units from a point to the nearest thing, each taken as an oval; behind a solid one it counts as far away. */
  away(x: number, y: number, slack = 0): number {
    let d = 999
    this.side = 0
    for (const [a, b, rx, ry, solid] of this.things) { const q = Math.hypot((x - a) / rx, (y - b) / ry), e = q <= 1 ? (solid && q < 0.55 ? 190 : 0) : Math.max(0, Math.hypot(x - a, y - b) * (1 - 1 / q) - slack); if (e < d) { d = e; this.side = clamp(((x - a) * this.lee) / rx, -1, 1) } }
    return d
  }
  /** After `away`: which side of that thing the point is on, -1 in the light .. 1 in its shade. */
  side = 0

  /** Colour of the picture so far at a point, gradients included. */
  seen(x: number, y: number): RGB {
    const s = this.at(clamp(x, 2, 998), clamp(y, 2, 798))
    if (!s) return this.ground
    if (!s.grad || !s.color2) return s.color
    const [x0, y0, x1, y1] = s.grad, dx = x1 - x0, dy = y1 - y0, t = clamp(((x - x0) * dx + (y - y0) * dy) / Math.max(dx * dx + dy * dy, 1e-3))
    return mix(s.color, s.color2, s.sudden ? 1 - Math.exp((-t * Math.hypot(dx, dy)) / s.sudden) : t)
  }
  get ground(): RGB { return this.dusk(hex('#a39a87')) }
  /**
   * How far this picture sinks. Eight of his canvases run from .34 to .70 in middle lightness, so no two of ours are
   * equally light either: the darks stay, the few lights stay, and what lies between goes down together. Earths grow warmer
   * on the way, loud colour grows quiet.
   */
  depth = 0
  private sunk = false
  private fall(L: number, much = 1): number { const d = this.sunk ? 0 : this.depth * much; return L - d * ease((L - 0.16) / 0.3) * (1 - 0.5 * ease((L - 0.74) / 0.2)) }
  /** Cards that go down less than the rest, from one place in the pile to another. (In his Woman with a Mustard Pot the figure lies at .50 to .58, the room round it at .34 to .42: the dark is behind people, never on them.) */
  readonly spared: [from: number, to: number, much: number, light: number][] = []
  sink() {
    let much = 1, rise = 0
    // a thing that is no lighter than the wall is lost in it: then it is given the light it needs, its darkest cards least
    const rises = this.spared.map(([from, to, , light]) => { let a = 0, L = 0; for (let i = from; i < to; i++) { const p = this.planes[i]!, w = size(p.p); a += w; L += toLab(p.color)[0] * w }; return a ? clamp(light - L / a, 0, 0.14) : 0 })
    const down = (c: RGB): RGB => { const [L, a, b] = toLab(c), d = this.depth * much, k = lerp(1 + d * 0.8, 1 - d * 1.6, clamp((Math.hypot(a, b) - 0.045) / 0.05)); return fromLab([this.fall(L, much) + rise * (0.25 + 0.75 * ease((L - 0.22) / 0.25)) * (1 - ease((L - 0.66) / 0.2)), a * k, b * k]) }
    for (const [i, p] of this.planes.entries()) { const n = this.spared.findIndex(([from, to]) => i >= from && i < to); much = n < 0 ? 1 : this.spared[n]![2]; rise = n < 0 ? 0 : rises[n]!; if (!this.depth && !rise) continue; p.color = down(p.color); if (p.color2) p.color2 = down(p.color2); p.under = down(p.under) }
    this.sunk = true
  }
  get umber(): RGB { return UMBER }
  override ink(p: Poly, width: number, o: StripeOptions = {}) { this.line(p, width, UMBER, { alpha: 0.9, ...o }) }
  /** A line without a colour of its own is umber; where it crosses the dark it is raw sand, never white. */
  override line(p: Poly, width: number, color: RGB | null, o: StripeOptions = {}) { const m = (p.length >> 2) << 1; super.line(p, width, color ?? (this.fall(toLab(this.seen(p[m] ?? 0, p[m + 1] ?? 0))[0]) < 0.33 ? this.dusk(hex('#a8906a')) : UMBER), o) }

  private readonly lamps: [number, number, number, number][] = []
  /** Where the picture is bright and where it is deep, -1 to 1: a few broad pools round the subject, silent at the rim. */
  pool(x: number, y: number): number {
    const { focus: f, lamps } = this
    if (!lamps.length) {
      const k = key(this.seed, 53), e = this.lee, at = (n: number, u: number, v: number, r: number, much: number) => lamps.push([f.x + (u + between(k, n, -0.18, 0.18)) * (f.rx + 90), f.y + (v + between(k, n + 1, -0.18, 0.18)) * (f.ry + 70), r * between(k, n + 2, 0.8, 1.25), much])
      at(1, e * 0.8, -0.35, 170, -1.25); at(4, -e * 0.95, 0.7, 150, -1.15); at(7, -e * 0.9, -0.5, 170, 1.2); at(10, e * 1.0, 0.7, 160, 1); at(13, e * 0.1, -1.0, 130, chance(k, 16) < 0.5 ? -1 : 0.7)
      // and three wide ones, far out: one side of the canvas lies deep, the other is bare and pale
      const far = chance(k, 17) < 0.6 ? e : -e; lamps.push([f.x + far * (f.rx + 260), between(k, 18, 90, 330), between(k, 19, 190, 270), -1.05], [f.x - far * (f.rx + 230), between(k, 20, 380, 660), between(k, 21, 190, 260), 0.9], [f.x - far * (f.rx + 120), between(k, 22, 0, 90), between(k, 23, 130, 200), -0.7])
    }
    let v = 0
    for (const [a, b, r, m] of lamps) v += m * Math.exp(-((x - a) ** 2 + (y - b) ** 2) / (2 * r * r))
    return clamp(v, -1, 1)
  }
  /** A colour as it looks in that light. */
  lit(c: RGB, x: number, y: number, much = 1): RGB { const v = this.pool(x, y) * much; return v < 0 ? mix(c, this.dusk(hex('#35332f')), -v * 0.72) : mix(c, this.dusk(hex('#e2dccf')), v * 0.62) }

  card(p: Poly, c: RGB, o: CardOptions): Plane | null {
    const q = tidy(p, 0.5), n = q.length >> 1
    if (n < 3 || size(q) < 30) return null
    const turn = area(q) > 0 ? 1 : -1, lx = this.lee * 0.8, ly = 0.6
    // the edge that is to be dark, and after it the first that turns away from it
    const edge = (i: number): Edge => { const x0 = q[i * 2]!, y0 = q[i * 2 + 1]!, j = i + 1 < n ? i + 1 : 0, x1 = q[j * 2]!, y1 = q[j * 2 + 1]!, l = Math.hypot(x1 - x0, y1 - y0) || 1; return { i, l, x: (x0 + x1) / 2, y: (y0 + y1) / 2, nx: -(((y1 - y0) / l) * turn), ny: -((-(x1 - x0) / l) * turn) } }
    let main!: Edge, other: Edge | undefined, most = -Infinity
    const worth = new Float64Array(n)
    for (let i = 0; i < n; i++) {
      const e = edge(i), v = (worth[i] = o.from ? e.l * 0.25 - Math.hypot(e.x - o.from[0], e.y - o.from[1]) : e.l * (0.55 + 0.9 * Math.max(0, -e.nx * lx - e.ny * ly)) * (0.6 + 0.8 * chance(o.k, 40 + i)))
      if (!main || v > most) { main = e; most = v }
    }
    const { x: ex, y: ey, nx, ny } = main
    most = -Infinity
    for (let i = 0; i < n; i++) if (worth[i]! > most) { const e = edge(i); if (Math.abs(e.nx * nx + e.ny * ny) < 0.75) { other = e; most = worth[i]! } }
    let far = 1
    for (let i = 0; i < q.length; i += 2) far = Math.max(far, (q[i]! - ex) * nx + (q[i + 1]! - ey) * ny)
    const thin = lath(q), [L0, a, b] = toLab(c), L = clamp(0.63 + (L0 - 0.6) * 1.14, 0.16, 0.95), deep = (o.deep ?? 0.2) * (thin ? 0.55 : 1.25), lift = (o.lift ?? 0.06) + (o.deep === undefined || o.deep > 0.12 ? 0.13 : 0), low = Math.max(0.17, L - deep), warm = 0.8 * clamp((0.62 - low) * 2.2), dark = fromLab([low, lerp(a, 0.014, warm), lerp(b * 0.85, 0.030, warm)]), pale = fromLab([Math.min(0.93, L + lift), a, b])
    // it opens into what lies beyond, but never drowns in the shade of a neighbour: dark at both ends it would be a hole
    const beyond = o.fade ? this.seen(ex + nx * far * 1.04, ey + ny * far * 1.04) : pale, end = o.fade ? mix(pale, beyond, o.fade * lerp(0.25, 1, clamp((toLab(beyond)[0] - low) / 0.14))) : pale
    // every plane runs from dark at one edge to pale at the other; often the neighbour of the dark edge is in the shade too
    const side: Plane['side'] = other && !thin && deep > 0.12 && chance(o.k, 61) < 0.5 ? [other.nx, other.ny, other.x * other.nx + other.y * other.ny, deep * between(o.k, 62, 0.35, 0.75)] : undefined
    const card = this.plane(q, dark, { color2: end, grad: [ex, ey, ex + nx * far, ey + ny * far], sudden: clamp(far * between(o.k, 69, 0.5, 1.2), 8, 130), side, under: mix(dark, UMBER, 0.4), dir: o.dir ?? (chance(o.k, 63) < 0.74 ? between(o.k, 60, -0.1, 0.1) + this.tilt * 0.4 : Math.atan2(nx, -ny)), key: o.k, rough: 0.75 })
    // the line sits where the shade starts: that corner of line and shadow is the letter this whole language is written in
    if (card && o.line) for (const [e, z] of [main, side ? other : undefined].entries()) {
      if (!z) continue
      const i = z.i, j = key(o.k, 90 + e), x0 = q[i * 2]!, y0 = q[i * 2 + 1]!, x1 = q[((i + 1) % n) * 2]!, y1 = q[((i + 1) % n) * 2 + 1]!, l = Math.hypot(x1 - x0, y1 - y0)
      if (l < 14 || (e && chance(j, 1) < 0.35)) continue
      const u = chance(j, 2) < 0.4 ? -Math.min(0.2, between(j, 3, 5, 18) / l) : between(j, 3, 0, 0.3), v = chance(j, 4) < 0.4 ? 1 + Math.min(0.2, between(j, 5, 5, 18) / l) : 1 - between(j, 5, 0, 0.3)
      const w = o.line * (e ? 0.7 : 1), wx = z.nx * w * 1.5, wy = z.ny * w * 1.5
      // on the inner side it melts into the shade
      if (!thin) this.line([lerp(x0, x1, u) + wx, lerp(y0, y1, u) + wy, lerp(x0, x1, v) + wx, lerp(y0, y1, v) + wy], clamp(w * 4.2, 7, 16), RUST, { key: j + 3, swell: 0.7, taper: 0.35, dry: 0.45, alpha: 0.42 })
      this.bar(lerp(x0, x1, u), lerp(y0, y1, u), lerp(x0, x1, v), lerp(y0, y1, v), w, j)
    }
    // here and there the lit edge carries a thread of cream
    if (card && !o.fade && L > 0.5 && far > 26 && chance(o.k, 64) < 0.22) {
      const i = Math.floor(chance(o.k, 65) * n), x0 = q[i * 2]!, y0 = q[i * 2 + 1]!, x1 = q[((i + 1) % n) * 2]!, y1 = q[((i + 1) % n) * 2 + 1]!, t0 = between(o.k, 66, 0.02, 0.3), t1 = between(o.k, 67, 0.6, 1)
      if (Math.hypot(x1 - x0, y1 - y0) > 24 && ((x0 + x1) / 2 - ex) * nx + ((y0 + y1) / 2 - ey) * ny > far * 0.4) this.line([lerp(x0, x1, t0), lerp(y0, y1, t0), lerp(x0, x1, t1), lerp(y0, y1, t1)], between(o.k, 68, 1.4, 3), this.dusk(hex('#efe8d8')), { key: o.k, taper: 0.5, swell: 0.22, dry: 0.45, alpha: 0.8 })
    }
    return card
  }

  /** A tilted four-sided card round a point; one corner is often cut. */
  quad(x: number, y: number, w: number, h: number, turn: number, k: number): Poly {
    const c = Math.cos(turn), s = Math.sin(turn), j = (i: number) => between(k, 70 + i, -0.16, 0.16), at = (u: number, v: number): [number, number] => [x + (u * w * c - v * h * s) / 2, y + (u * w * s + v * h * c) / 2]
    const p: Poly = [...at(-1 + j(0), -1 + j(1)), ...at(1 + j(2), -1 + j(3)), ...at(1 + j(4), 1 + j(5)), ...at(-1 + j(6), 1 + j(7))]
    if (chance(k, 80) < 0.3) { const t = between(k, 81, 0.2, 0.55); p.splice(2, 2, ...at(1 - 2 * t, -1), ...at(1, -1 + 2 * t)) }
    return p
  }

  /** A pencil-thin bar of umber, broken, often with a short crosspiece: the scaffold everything hangs on. */
  bar(x0: number, y0: number, x1: number, y1: number, width: number, k: number, color: RGB = UMBER) {
    this.line([x0, y0, x1, y1], width, color, { key: k, swell: 0.18, taper: 0.22, dry: 0.28, alpha: 0.88 })
  }

  /** A line taken over from elsewhere, drawn again in one, two or three pieces; the rest of it is left to the eye. */
  sketch(p: Poly, closed: boolean, width: number, c: RGB, k: number, o: StripeOptions = {}, share = 0.72) {
    const q = closed ? [...p, p[0]!, p[1]!] : p, L = length(q)
    if (L < 46) return this.line(p, width, c, { ...o, closed, key: k })
    const n = Math.max(1, Math.round(L / between(k, 1, 90, 170))), step = L / n
    for (let i = 0; i < n; i++) {
      const j = key(k, 5 + i)
      if (n > 1 && chance(j, 1) > share) continue
      const a = i * step + step * between(j, 2, -0.06, 0.12), z = (i + 1) * step - step * between(j, 3, -0.06, 0.16), r: Poly = []
      let run = 0
      for (let m = 0; m + 3 < q.length; m += 2) {
        const x0 = q[m]!, y0 = q[m + 1]!, dx = q[m + 2]! - x0, dy = q[m + 3]! - y0, l = Math.hypot(dx, dy) || 1e-6, t0 = clamp((a - run) / l), t1 = clamp((z - run) / l)
        if (run + l >= a && run <= z) { if (!r.length) r.push(x0 + dx * t0, y0 + dy * t0); r.push(x0 + dx * t1, y0 + dy * t1) }
        run += l
      }
      if (r.length >= 4) this.line(r, width * between(j, 4, 0.6, 1.3), c, { ...o, closed: false, key: j, swell: 0.22, taper: 0.4, dry: 0.32, alpha: 0.88 })
    }
  }

  /** The edges of a shape as he left them: some drawn past their corner, some not at all. */
  trace(p: Poly, width: number, k: number, share = 0.62) {
    const n = p.length >> 1
    for (let i = 0; i < n; i++) {
      const j = key(k, 300 + i), x0 = p[i * 2]!, y0 = p[i * 2 + 1]!, x1 = p[((i + 1) % n) * 2]!, y1 = p[((i + 1) % n) * 2 + 1]!, l = Math.hypot(x1 - x0, y1 - y0)
      if (l < 13 || chance(j, 1) > share) continue
      const a = between(j, 2, 0, 0.18), b = 1 + (chance(j, 3) < 0.4 ? Math.min(0.3, 14 / l) : -between(j, 4, 0, 0.2))
      this.bar(lerp(x0, x1, a), lerp(y0, y1, a), lerp(x0, x1, b), lerp(y0, y1, b), width * between(j, 5, 0.6, 1.25), j)
    }
  }
}

/** Cut a shape into tilted pieces about `want` units square. */
export function tiles(p: Poly, want: number, k: number, tilt = 0): Poly[] {
  let out: Poly[] = [p]
  const n = Math.round(clamp(size(p) / (want * want) - 0.6, 0, 9))
  for (let i = 0; i < n; i++) {
    // always the largest piece, through its middle, along one of four leaning directions
    out.sort((a, z) => size(z) - size(a))
    const q = out.shift()!, c = bounds(q), [x, y] = centre(q), j = key(k, 20 + i), way = chance(j, 1), wide = c.w > c.h * 1.25, tall = c.h > c.w * 1.25
    const a = tilt + (wide ? Math.PI / 2 : tall ? 0 : way < 0.5 ? Math.PI / 2 : 0) + (chance(j, 2) < 0.42 ? (chance(j, 3) < 0.5 ? 0.62 : -0.62) : between(j, 4, -0.24, 0.24))
    const [l, r] = split(q, x + between(j, 5, -0.14, 0.14) * c.w, y + between(j, 6, -0.14, 0.14) * c.h, Math.cos(a), Math.sin(a)), both = [...l, ...r].filter((z) => size(z) > want * want * 0.08)
    out.push(...(both.length > 1 ? both : [q]))
  }
  return out
}

/**
 * The same for a scrap of paper under a line that is still being drawn. Its cuts lie still on the board while the scrap grows
 * with the line, so what has been seen once stays as it was. Each piece comes with a key of its own.
 */
export function scraps(p: Poly, want: number, k: number, tilt = 0): [Poly, number][] {
  const b = bounds(p), out: [Poly, number][] = []
  /** the parts of some pieces on the left of a line, or above it, and what is left over */
  const cut = (list: Poly[], x: number, y: number, a: number): [Poly[], Poly[]] => { const near: Poly[] = [], far: Poly[] = []; for (const q of list) for (const t of split(q, x, y, Math.cos(a), Math.sin(a)).flat()) { const [cx, cy] = centre(t); ((cx - x) * Math.sin(a) - (cy - y) * Math.cos(a) < 0 ? near : far).push(t) } return [near, far] }
  let rest = [p]
  for (let i = Math.floor(b.x0 / want), n = Math.ceil(b.x1 / want); i <= n && rest.length; i++) {
    const g = key(k, 20, i), [strip, more] = i === n ? [rest, []] : cut(rest, (i + 1 + between(g, 1, -0.22, 0.22)) * want, 400, Math.PI / 2 + tilt + between(g, 2, -0.17, 0.17))
    rest = more
    let low = strip
    for (let j = Math.floor(b.y0 / want), m = Math.ceil(b.y1 / want); j <= m && low.length; j++) {
      const h = key(g, 30, j), x = (i + 0.5) * want, y = (j + 1 + between(h, 1, -0.26, 0.26)) * want, [cell, under] = j === m ? [low, []] : cut(low, x, y, tilt + (chance(h, 2) < 0.4 ? (chance(h, 3) < 0.5 ? 0.5 : -0.5) : between(h, 4, -0.16, 0.16)))
      low = under
      // now and then a slanting cut right through
      const [one, two] = chance(h, 5) < 0.5 ? cut(cell, x, y - want * 0.5, (chance(h, 6) < 0.5 ? 0.9 : -0.9) + tilt) : [cell, []]
      for (const [n, list] of [one, two].entries()) for (const q of list) if (size(q) > 24) out.push([q, key(h, 7, n)])
    }
  }
  return out
}

/** ochre, warm grey, cold grey, stone, umber, olive */
const WALLS: [string, string, string, string, string, string][] = [
  ['#a98d62', '#99907f', '#888783', '#bfb49c', '#7a6a55', '#84836b'], ['#9c9384', '#ac986f', '#7d7c78', '#c2b8a4', '#8c7452', '#8c8c88'], ['#b0986f', '#8d8576', '#979691', '#c4b799', '#80694a', '#7c7a63'], ['#8f8b81', '#a6946f', '#bab19d', '#777675', '#a88a5c', '#71735f'],
]
interface Edge { i: number; l: number; x: number; y: number; nx: number; ny: number }
/** Long and narrow, like a lath: shaded on both sides it would look like a pipe. */
const lath = (p: Poly) => { let d = 0; for (let i = 0; i < p.length; i += 2) for (let j = i + 2; j < p.length; j += 2) d = Math.max(d, (p[i]! - p[j]!) ** 2 + (p[i + 1]! - p[j + 1]!) ** 2); return size(p) < d * 0.2 }
const ease = (t: number) => { const v = clamp(t); return v * v * (3 - 2 * v) }

/**
 * The room, or the air, woven from the same stuff as the subject: courses of near-level and near-upright cards, small
 * round whatever was drawn and wide at the rim. A cut is known by the cuts it came from, so a new mark splits the
 * cards beside it and leaves the others alone.
 */
export function air(s: Shards) {
  const { scene } = s, out = openAir(scene), k = key(s.seed, 51), c = choose(k, 1, WALLS).map((q) => s.dusk(hex(q))) as RGB[], im = scene.imagination
  const own = (r: string) => { const q = scene.strokes.find((e) => e.role === r && !e.thin && e.tool !== 'eraser'); return q ? s.tint(q.color) : null }, high = out ? own('sky') ?? s.role('skyLow') : null, low = out ? own('ground') ?? (scene.mood === 'seascape' ? s.role('waterLight') : s.role('ground')) : null
  const line = out ? skyline(scene) : null, H = line ? clamp((line[1]! + line[line.length - 1]!) / 2, 140, 700) : out ? clamp(scene.horizon, 140, 700) : between(k, 2, 520, 640), slope = line ? clamp((line[line.length - 1]! - line[1]!) / 2, -60, 60) : between(k, 3, -14, 14), cells: { p: Poly; k: number; d: number; e: number; up: boolean; z: number }[] = [], seams: { p: Poly; k: number }[] = []
  const earth = s.ground, above = out ? mix(high!, earth, 0.42) : earth, below = out ? mix(low!, earth, 0.40) : shade(earth, -0.03)
  // besides upright and level there are two slanting directions, shared by the whole picture: in his only a fifth of all edges stand straight
  const lean = [between(k, 60, 0.40, 0.62), -between(k, 61, 0.46, 0.72)]
  const cut = (p: Poly, j: number, level: number, up: boolean) => {
    const b = bounds(p), [x, y] = centre(p), d = s.away(x, y, Math.max(b.w, b.h) * 0.34), e = s.side, want = lerp(lerp(190, 68, im), 215, ease(d / 280)) * between(j, 1, 0.72, 1.4)
    if (level < 9 && size(p) > want * want * 1.4) {
      // across the longer side, now and then the other way; land lies flatter than walls
      const lying = b.w > b.h * (out && !up ? 2 : 1) * between(j, 2, 0.7, 1.5), t = between(j, 3, 0.3, 0.7), cx = lerp(b.x0, b.x1, t), cy = lerp(b.y0, b.y1, t), upright = (lying ? Math.PI / 2 : 0) + s.tilt
      let a = upright + between(j, 4, -0.09, 0.09), halves = split(p, cx, cy, Math.cos(a), Math.sin(a))
      if (level > 1 && chance(j, 12) < lerp(0.34, 0.62, 1 - ease(d / 260))) { const v = upright + lean[chance(j, 13) < 0.5 ? 0 : 1]! + between(j, 14, -0.05, 0.05), h = split(p, cx, cy, Math.cos(v), Math.sin(v)); if (!h.flat().some(lath)) { a = v; halves = h } }
      const [l, r] = halves
      // the first cuts are the big tones of the wall
      if (level === 1 || level === 2) for (const h of chance(j, 9) < 0.5 ? l : r) { const [hx, hy] = centre(h); s.card(h, s.lit(mix(up ? above : below, c[Math.floor(chance(j, 10) * 6)]!, 0.3), hx, hy, out ? 0.7 : 1), { k: key(j, 11), deep: 0.05, lift: 0.02, fade: 0.5 }) }
      if (l.length && r.length) {
        if (level < 4 && d < 60) seams.push({ p: lying ? [cx - Math.cos(a) * (cy - b.y0), b.y0, cx + Math.cos(a) * (b.y1 - cy), b.y1] : [b.x0, cy - Math.sin(a) * (cx - b.x0), b.x1, cy + Math.sin(a) * (b.x1 - cx)], k: key(j, 7) })
        for (const [i, q] of l.entries()) cut(q, key(j, 5, i), level + 1, up)
        for (const [i, q] of r.entries()) cut(q, key(j, 6, i), level + 1, up)
        return
      }
    }
    cells.push({ p, k: j, d, e, up, z: d + chance(j, 8) * 160 })
  }
  const sky: Poly = [-40, -40, 1040, -40, 1040, H + slope, -40, H - slope], land: Poly = [-40, H - slope, 1040, H + slope, 1040, 840, -40, 840]
  s.card(sky, above, { k: key(k, 40), deep: 0.02, lift: 0 }); s.card(land, below, { k: key(k, 41), deep: 0.05, lift: 0.02 })
  cut(sky, key(k, 4), 0, true); cut(land, key(k, 5), 0, false)
  const deep = s.dusk(hex('#322f2b')), many = 1 / Math.sqrt(s.crowd)
  for (const q of cells.sort((a, z) => z.z - a.z)) {
    const b = bounds(q.p), [x, y] = centre(q.p), near = 1 - ease(q.d / 210), swing = lerp(0.03, 0.115, near), grow = between(q.k, 9, 3, lerp(10, 26, near)), p = scaled(q.p, x, y, 1 + grow / b.w, 1 + grow / b.h), shadow = near * im * many * lerp(0.10, 0.62, (q.e + 1) / 2)
    // far off a card takes its colour from the wall it leans on; close by it has one of its own
    const tone = (n: number): RGB => {
      const v = chance(q.k, n), own = mix(s.lit(mix(q.up ? above : below, c[Math.floor(chance(q.k, n + 1) * 6)]!, 0.62), x, y, 0.7), s.seen(x, y), lerp(0.62, 0.1, near))
      if (near > 0.45 && chance(q.k, n + 2) < shadow) return mix(own, deep, between(q.k, n + 3, 0.4, 0.78))
      // right beside a thing the ground keeps quiet, or neither would be seen
      return v < 0.40 ? shade(own, -swing) : v < 0.68 ? shade(own, swing * (near > 0.7 ? lerp(0.9, 0.25, (q.e + 1) / 2) : 1)) : own
    }
    const o = (j: number): CardOptions => ({ k: j, deep: lerp(0.14, 0.24, near) * between(j, 21, 0.7, 1.25), lift: lerp(0.04, 0.06, near), fade: chance(j, 22) < lerp(0.95, 0.25, near) ? lerp(0.96, 0.75, near) : 0, line: chance(j, 23) < lerp(0.16, 0.55, near) ? between(j, 24, 1.6, lerp(2.6, 4.6, near)) : 0 })
    const slant = chance(q.k, 30) < lerp(0.12, 0.34, near) * im ? (chance(q.k, 31) < 0.5 ? 1 : -1) * between(q.k, 32, 0.6, 0.95) + s.tilt : null
    // every third card of the rim is left out: there the wall itself shows
    if (near < 0.2 && chance(q.k, 25) < 0.34) continue
    if (slant === null) s.card(p, tone(10), o(q.k))
    else { const [l, r] = split(p, x, y, Math.cos(slant), Math.sin(slant)); for (const h of l) s.card(h, tone(10), o(q.k)); if (near > 0.3) for (const h of r) s.card(h, tone(15), o(key(q.k, 33))) }
    // a round among the squares: half a disc, dark along its chord
    const R = Math.min(b.w, b.h) * between(q.k, 35, 0.4, 0.62)
    if (near > 0.3 && R > 20 && chance(q.k, 34) < 0.07 * im) {
      const a = Math.floor(chance(q.k, 36) * 4) * Math.PI / 2 + s.tilt, arc: Poly = []
      for (let i = 0; i <= 12; i++) { const t = a + (i / 12) * Math.PI; arc.push(x + Math.cos(t) * R, y + Math.sin(t) * R) }
      s.card(arc, tone(37), { k: key(q.k, 38), deep: 0.26, lift: 0.05, from: [x, y] }); s.line(arc, between(q.k, 39, 1.8, 3.6), UMBER, { key: key(q.k, 40), taper: 0.35, swell: 0.22, dry: 0.3, alpha: 0.88 })
    }
  }
  // the horizon stands where it was drawn
  if (line) { const y0 = line[1]!, y1 = line[line.length - 1]!; s.bar(-20, y0, line[0]!, y0, 2.4, key(k, 70)); s.bar(line[line.length - 2]!, y1, 1020, y1, 2.4, key(k, 71)); s.line(line, 6.5, UMBER, { key: key(k, 72), swell: 0.3, taper: 0.15, dry: 0.15, alpha: 0.95 }) }
  // the longest cuts are seen as lines that hold everything up
  for (const m of seams) s.sketch(m.p, false, between(m.k, 1, 1.8, 4.2), UMBER, m.k, {}, 0.5)
}

/** The dark along the edge of such a scrap: cards that have their places on the board and come forward when the edge gets near them. */
export function verge(s: Shards, q: Poly, k: number) {
  const b = bounds(q), S = Math.max(b.w, b.h), P = 96, grey = s.dusk(hex('#5b564f')), n = q.length
  if (S < 70) return
  const cards: { j: number; p: Poly; c: RGB; from: [number, number] }[] = []
  for (let gy = Math.floor((b.y0 - 60) / P); gy <= (b.y1 + 60) / P; gy++) for (let gx = Math.floor((b.x0 - 60) / P); gx <= (b.x1 + 60) / P; gx++) {
    const j = key(k, 500, gx, gy), x = (gx + 0.5 + between(j, 1, -0.3, 0.3)) * P, y = (gy + 0.5 + between(j, 2, -0.3, 0.3)) * P
    let d = Infinity, fx = 0, fy = 0
    for (let i = 0; i < n; i += 2) { const x0 = q[i]!, y0 = q[i + 1]!, ex = q[(i + 2) % n]! - x0, ey = q[(i + 3) % n]! - y0, t = clamp(((x - x0) * ex + (y - y0) * ey) / (ex * ex + ey * ey || 1)), h = Math.hypot(x0 + ex * t - x, y0 + ey * t - y); if (h < d) { d = h; fx = x0 + ex * t; fy = y0 + ey * t } }
    const deep = inside(q, x, y), side = deep ? -1 : 1, lee = clamp((((x - fx) * s.lee * 0.8 + (y - fy) * 0.5) * side) / (d || 1))
    if (d > (deep ? 26 : 44) || chance(j, 3) > 0.42 + 0.5 * lee) continue
    cards.push({ j, p: s.quad(x, y, P * between(j, 4, 0.8, 1.5), P * between(j, 5, 0.8, 1.5), s.tilt + (chance(j, 6) < 0.35 ? 0.7 : 0) + between(j, 7, -0.15, 0.15), j), c: mix(s.seen(x, y), grey, 0.2 + 0.45 * lee), from: [fx, fy] })
  }
  // (never over a sheet that lay there before, or it would hide what is drawn on it)
  const over = (p: Poly, e: Poly) => { for (let i = 0; i < p.length; i += 2) if (inside(e, p[i]!, p[i + 1]!)) return true; for (let i = 0; i < e.length; i += 2) if (inside(p, e[i]!, e[i + 1]!)) return true; return false }
  for (const { j, p, c, from } of cards) if (!s.papers.some((e) => over(p, e))) s.card(p, c, { k: j, deep: 0.2, lift: 0.02, fade: 0.95, from })
}

/** What stands dark beside a light thing: cards that start at its edge and are gone a hand's breadth further. */
export function halo(s: Shards, q: Poly, k: number, much = 1) {
  const b = bounds(q), S = Math.max(b.w, b.h), n = Math.round(clamp(S / 34, 4, 11)), grey = s.dusk(hex('#5b564f'))
  if (S < 70) return
  // (all are mixed on the bare wall: shadow laid on shadow would end in a black hole)
  const cards = Array.from({ length: n }, (_, i) => {
    const j = key(k, 500 + i), a = ((i + chance(j, 1) * 0.7) / n) * TAU, x = b.cx + Math.cos(a) * b.w * 0.52, y = b.cy + Math.sin(a) * b.h * 0.52, w = S * between(j, 2, 0.2, 0.42), h = S * between(j, 3, 0.2, 0.42), lee = Math.max(0, Math.cos(a) * s.lee * 0.8 + Math.sin(a) * 0.4)
    return { j, p: s.quad(x, y, w, h, s.tilt + (chance(j, 4) < 0.35 ? 0.7 : 0) + between(j, 5, -0.15, 0.15), j), c: mix(s.seen(x, y), grey, (0.2 + 0.4 * lee) * much) }
  })
  for (const { j, p, c } of cards) s.card(p, c, { k: j, deep: 0.2 * much, lift: 0.02, fade: 0.95, from: [b.cx, b.cy] })
}
