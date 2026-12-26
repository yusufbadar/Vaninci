/**
 * Fire has no edge and no volume: it is long loaded pulls that run up the tongues the visitor drew, dark red outside, orange, then
 * lemon at the heart, and the last of each brush leaves into the air. With a pen it is the paper itself, and what stands round it is
 * short strokes that stream upward off the bare place. The builder's flames say where; their flat skins and their outline go.
 */
import { chroma, hex, hue, mix, shade } from '../../color.ts'
import { Material, type Composition, type Fill, type Line, type Path, type RGB, type Scene } from '../../types.ts'
import { type Dabs, jit } from './dabs.ts'
import { Foot } from './hand.ts'
import { boxOf, rims, Shelf } from './marks.ts'

type Spot = readonly [number, number]
/** `front`: whatever stands before these flames; `dye`: the visitor's own colour, where it is no fire's. */
export interface Blaze { object: number; tongues: Path[]; hearts: Path[]; front: Shelf<{ q: Rows; b: ReturnType<typeof boxOf> }>; dye: RGB | null; flecks: Spot[] }

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v)), burns = (f: Fill) => f.mat === Material.light && f.flow?.mode === 'flame'
const areaOf = (p: Path) => { const [a, b, c, d] = boxOf(p); return (c - a) * (d - b) }

/** The flames of every campfire, taken out of the picture; what glows between the licks stays behind as one low, dark ember. */
export function flamesOf(scene: Scene, comp: Composition, pen: boolean, behind: (l: Line, fills: Fill[]) => Line[]): Blaze[] {
  const out: Blaze[] = []
  scene.objects.forEach((o, object) => {
    if (o.kind !== 'campfire' && !(pen && o.kind === 'candle')) return
    // the light a builder strews round a candle is no pen's: it has its own way with it
    if (o.kind === 'candle') { comp.lines = comp.lines.filter((l) => l.object !== object || l.role !== 'accent' || l.pts.length > 40 || l.width > 6); return }
    const own = comp.fills.flatMap((f, k) => (f.object === object && burns(f) && f.paths.length ? [k] : [])), main = own.filter((k) => comp.fills[k]!.bulge !== undefined)
    if (!main.length) return
    const at = main[0]!, last = main.at(-1)!, big = main.map((k) => comp.fills[k]!.paths[0]!), wide = Math.max(...big.map(areaOf)), hearts: Path[] = [], tongues = [...big]
    for (const k of own) if (k < at) tongues.unshift(comp.fills[k]!.paths[0]!); else if (!main.includes(k)) { const p = comp.fills[k]!.paths[0]!, small = areaOf(p) < wide * 0.05; if (k > last && !small) hearts.push(p); else if (small && k > last && !pen) tongues.push(p) }
    const c = comp.fills[at]!.color, tint = chroma(c) > 0.05 && (hue(c) < 20 || hue(c) > 115) ? c : null, sparks = comp.fills.filter((f) => f.object === object && f.mat === Material.light && !f.flow && f.paths.length > 0)
    const flecks = sparks.flatMap((f) => f.paths.map((p): Spot => { const [a, b, u, v] = boxOf(p); return [(a + u) / 2, (b + v) / 2] })), gone = new Set<Fill>([...own.map((k) => comp.fills[k]!), ...sparks])
    const solid = comp.fills.slice(at + 1).filter((f) => !gone.has(f) && f.mat > Material.foliage && f.mat !== Material.shadow).flatMap((f) => f.paths.map((q) => ({ q, b: boxOf(q) })))
    const bed = big.map((p): Fill => { const [x0, , x1, y1] = boxOf(p), cx = (x0 + x1) / 2; return { ...comp.fills[at]!, paths: [p.map((v, i) => (i & 1 ? y1 + (v - y1) * 0.72 : cx + (v - cx) * 0.8))], color: tint ? shade(tint, -0.1) : hex('#c9581f'), color2: tint ? shade(tint, -0.2) : hex('#a8361f'), bulge: 0 } })
    // under the pen the tongues are bare paper, and all the wood stands before them: glass logs are what comes of the other order
    const paper = pen ? tongues.map((p): Fill => ({ ...comp.fills[at]!, ...comp.fills.find((f) => f.paths[0] === p), paths: [p] })) : bed
    comp.fills = comp.fills.flatMap((f, k) => (k === at ? paper : gone.has(f) ? [] : [f]))
    // their outline goes, wherever it runs, and so does what they hide: wood behind them has no edge, wood before them keeps it
    const skins = tongues.concat(hearts), most = (p: Path, on: (x: number, y: number) => boolean) => { let hit = 0; for (let k = 0; k < 7; k++) { const j = Math.round((k / 6) * (p.length / 2 - 1)) * 2; if (on(p[j]!, p[j + 1]!)) hit++ } return hit > 5 }, veil = [{ ...comp.fills[0]!, paths: tongues }]
    comp.lines = comp.lines.flatMap((l) => (l.object !== object ? [l] : (l.alpha ?? 1) < 0.6 && l.role !== 'detail' && most(l.pts, (x, y) => skins.some((q) => rims(q, x, y, 6))) ? [] : most(l.pts, (x, y) => solid.some(({ q, b }) => x > b[0] - 5 && x < b[2] + 5 && y > b[1] - 5 && y < b[3] + 5 && rims(q, x, y, 5))) ? [l] : behind(l, veil)))
    out.push({ object, tongues, hearts, front: new Shelf(solid.map(({ q, b }) => ({ q: new Rows(q), b }))), dye: tint, flecks })
  })
  return out
}
/** Where the outline of a flame comes to a point. */
function tipsOf(p: Path): Spot[] {
  const n = p.length / 2, [, y0, , y1] = boxOf(p), give = (y1 - y0) * 0.05, out: Spot[] = []
  for (let k = 0; k < n; k++) {
    const y = p[k * 2 + 1]!; let up = true
    // it falls away on both sides before anything stands higher
    for (const s of [1, -1]) { let j = 1; while (j < n && p[(((k + s * j) % n + n) % n) * 2 + 1]! >= y - 0.01 && p[(((k + s * j) % n + n) % n) * 2 + 1]! < y + give) j++; if (j >= n || p[(((k + s * j) % n + n) % n) * 2 + 1]! < y + give) up = false }
    if (up && !out.some(([a, b]) => Math.abs(a - p[k * 2]!) + Math.abs(b - y) < give + 6)) out.push([p[k * 2]!, y])
  }
  return out.length ? out : [[p[0]!, y0]]
}
/** What runs into another tongue has no point of its own there: the higher one's draw it on. */
const tipsFor = (b: Blaze, rows: Rows[], all: Spot[][], i: number): Spot[] => { const own = all[i]!.filter(([x, y]) => !rows.some((q, k) => k !== i && areaOf(b.tongues[k]!) > areaOf(b.tongues[i]!) * 0.2 && q.has(x, y - 6))); return own.length ? own : all.flatMap((t, k) => (k === i ? [] : t)).filter(([, y]) => y < boxOf(b.tongues[i]!)[3]) }
/** A shape asked thousands of times whether it holds a place: where its edge crosses every other unit of height is worked out once. */
class Rows {
  private readonly rows: number[][]
  readonly b: ReturnType<typeof boxOf>
  constructor(p: Path) {
    const b = (this.b = boxOf(p)), y0 = b[1], rows = (this.rows = Array.from({ length: Math.max(1, Math.ceil((b[3] - y0) / 2)) }, (): number[] => []))
    for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
      const u = p[i]!, v = p[i + 1]!, k = (p[j]! - u) / (p[j + 1]! - v || 1), lo = Math.min(v, p[j + 1]!), hi = Math.max(v, p[j + 1]!)
      for (let r = Math.max(0, Math.ceil((lo - y0 - 1) / 2)), y = y0 + 1 + r * 2; y < hi && r < rows.length; r++, y += 2) rows[r]!.push(u + k * (y - v))
    }
    for (const r of rows) r.sort((a, c) => a - c)
  }
  /** Left and right edge at this height, round a place inside. */
  chord(x: number, y: number): [number, number] | null {
    if (x < this.b[0] || x > this.b[2] || y < this.b[1] || y > this.b[3]) return null
    const r = this.rows[Math.min(this.rows.length - 1, Math.floor((y - this.b[1]) / 2))]!; let k = 0; while (k < r.length && r[k]! <= x) k++
    return k & 1 && k < r.length ? [r[k - 1]!, r[k]!] : null
  }
  has(x: number, y: number): boolean { return this.chord(x, y) !== null }
}
/** The way a flame pulls at a place: up, and toward the tip that draws it. */
function pull(tips: Spot[], x: number, y: number, foot: number): number {
  let best: Spot | null = null, far = 1e9
  for (const t of tips) { const d = Math.abs(t[0] - x) * 1.6 + Math.abs(y - t[1]) * 0.35 + (t[1] > y - 4 ? 400 : 0); if (d < far) { far = d; best = t } }
  const [tx, ty] = best!, up = clamp((foot - y) / Math.max(1, foot - ty), 0, 1), lean = Math.atan2(tx - x, Math.max(18, y - ty + 0.12 * (foot - ty)))
  return -Math.PI / 2 + clamp(lean, -0.9, 0.9) * (0.45 + 0.55 * up)
}

const HEAT = [['#8f2f28', '#a8361f', '#b9421f'], ['#c64d1f', '#d3601f', '#b8401f'], ['#e0761f', '#e88a26', '#d9661f'], ['#f0a42e', '#eeb43a', '#e88f28'], ['#f4cf58', '#f1c23f', '#f6dc82'], ['#fbefb8', '#f7e698', '#f5dc72']].map((t) => t.map((c) => hex(c)))

export function burn(d: Dabs, b: Blaze) {
  const r = d.rnd, tube = (h: number): RGB => { const row = HEAT[clamp(Math.floor(h * 6), 0, 5)]!, c = row[Math.floor(r() * 2.999)]!; return b.dye ? mix(shade(b.dye, clamp(h, 0, 1) * 0.5 - 0.22), c, 0.12 + 0.3 * clamp(h, 0, 1)) : c }
  const hid = (x: number, y: number) => !!b.front.top(x, y, ({ q }) => q.has(x, y)), edges = b.tongues.map((p) => new Rows(p)), hearts = b.hearts.map((p) => new Rows(p))
  const all = b.tongues.map(tipsOf)
  for (const [i, p] of b.tongues.entries()) {
    const [x0, y0, x1, y1] = boxOf(p), W = x1 - x0, H = y1 - y0, S = clamp(Math.sqrt(W * H) / 220, 0.3, 1.5), tips = tipsFor(b, edges, all, i), own = edges[i]!, wid = 9.5 * Math.sqrt(S), long = 74 * S
    /** One lick from (x, y) up: it stops where something stands before it, and leaves the drawn flame by no more than `over`. */
    const lick = (x: number, y: number, len: number, w: number, h: number, over: number, foot: readonly [number, number], sway = 0) => {
      const a = pull(tips, x, y, y1) + sway, u = Math.cos(a), v = Math.sin(a); let from = 0, to = len, out = 0
      while (from < len * 0.7 && hid(x + u * from, y + v * from)) from += 7
      if (from >= len * 0.7) return
      for (let t = from; t < len; t += 8) { const X = x + u * t, Y = y + v * t; if (t > from && hid(X, Y)) { to = t - 4; break } if (!own.has(X, Y)) out += 8; if (out > over) { to = t; break } }
      const L = to - from; if (L < 9) return
      const m = from + L / 2, bend = (0.34 * Math.sin(y * 0.035 / S + x * 0.02) + 0.3 * (r() - 0.5)) * Math.min(1, L / 40)
      d.add({ x: x + u * m, y: y + v * m, angle: a, bend, len: L, wid: w, foot, dry: 0.04 + 0.16 * r() * r(), color: jit(tube(h), r, 0.035, 0.01), color2: tube(h + (r() < 0.6 ? 0.18 : -0.16)), height: 1.15 + 0.4 * clamp(h, 0, 1), soft: 0.15 })
    }
    // from the tips down, so that every lick lies over the root of the one above it and the brightest come last
    const rows = Math.max(2, Math.round(H / (long * 0.25))), pitch = wid * 0.92
    for (let k = 0; k < rows; k++) for (let j = 0, n = Math.max(1, Math.round(W / pitch)); j < n; j++) {
      const x = x0 + ((j + 0.5 + (r() - 0.5) * 0.8) / n) * W, y = y0 + ((k + 0.75 + (r() - 0.5) * 0.7) / rows) * H, q = r(), z = r()
      const c = own.chord(x, y); if (!c) continue
      const core = Math.min(x - c[0], c[1] - x) / Math.max(1, (c[1] - c[0]) / 2), up = (y1 - y) / H, heart = hearts.some((g) => g.has(x, y))
      const h = clamp(0.30 + 0.62 * Math.sqrt(core) * (1 - 0.45 * up) - 0.42 * up + (heart ? 0.24 : 0) + (q - 0.5) * 0.34, 0.02, 0.99)
      lick(x, y, long * (0.62 + 0.62 * z) * (1 - 0.25 * h), wid * (0.8 + 0.45 * r()), h, 5 + 9 * S, r() < 0.72 ? Foot.butter : Foot.bristle, (r() - 0.5) * 0.2)
    }
    // along its sides the flame lets go of single licks
    for (let k = 0, n = p.length / 2, gone = 0; k < n; k++) {
      const j = (k + 1) % n, x = p[k * 2]!, y = p[k * 2 + 1]!; gone += Math.hypot(p[j * 2]! - x, p[j * 2 + 1]! - y); if (gone < 15 * Math.sqrt(S)) continue; gone = 0
      if (y > y1 - 0.12 * H || S < 0.45) continue
      const side = x < (x0 + x1) / 2 ? -1 : 1, c = own.chord(x, y + 1), in_ = c && c[1] - c[0] > 12 ? (Math.abs(x - c[0]) < Math.abs(x - c[1]) ? 1 : -1) : -side
      lick(x + in_ * 5 * S, y + 10 * S, (34 + 34 * r()) * S, wid * (0.5 + 0.3 * r()), 0.10 + 0.34 * r(), 60, Foot.line, -in_ * (0.05 + 0.25 * r()))
    }
    // and every tongue leaves into the air as it was drawn, only longer
    for (const [tx, ty] of tips) if (own.has(tx, ty + 4)) for (const [w, h, l, o] of [[1.0, 0.12, 1.15, 0.52], [0.8, 0.42, 0.95, 0.42], [0.55, 0.68, 0.7, 0.30]] as const) { const L = Math.min(long * l, H * 0.6) * (0.9 + 0.3 * r()), a = -Math.PI / 2 + (r() - 0.5) * 0.16; if (!hid(tx, ty + L * 0.3)) d.add({ x: tx - Math.cos(a) * L * (0.5 - o), y: ty - Math.sin(a) * L * (0.5 - o), angle: a, bend: (r() - 0.5) * 0.45, len: L, wid: wid * w, foot: Foot.line, dry: 0.05, color: tube(h), color2: tube(h + 0.2), height: 1.4, soft: 0.14 }) }
  }
  // sparks go up as flecks, each a little to one side of where the last one went
  for (const [x, y] of b.flecks) if (!hid(x, y)) d.add({ x, y, angle: -Math.PI / 2 + (r() - 0.5) * 0.9, bend: (r() - 0.5) * 0.6, len: 9 + 8 * r(), wid: 3 + 1.6 * r(), foot: Foot.line, color: tube(0.35 + 0.4 * r()), height: 1.3, soft: 0.16 })
}

/** Bare paper; short strokes stream off it the way the flame pulls, and only a few long thin ones run up inside. */
export function ink(d: Dabs, b: Blaze, fine: Dabs) {
  const r = d.rnd, edges = b.tongues.map((p) => new Rows(p)), dark = hex('#43351f'), thin = hex('#857350'), hid = (x: number, y: number) => !!b.front.top(x, y, ({ q }) => q.has(x, y)), body = (x: number, y: number) => edges.some((q) => q.has(x, y))
  const all = b.tongues.map(tipsOf)
  for (const [i, p] of b.tongues.entries()) {
    const [x0, y0, x1, y1] = boxOf(p), W = x1 - x0, H = y1 - y0, S = clamp(Math.sqrt(W * H) / 220, 0.3, 1.4), tips = tipsFor(b, edges, all, i), own = edges[i]!, n = p.length / 2, small = S < 0.45, cx = (x0 + x1) / 2
    for (let k = 0, gone = 0, z = 0; k < n; k++) {
      const j = (k + 1) % n, ax = p[k * 2]!, ay = p[k * 2 + 1]!, bx = p[j * 2]!, by = p[j * 2 + 1]!, run = Math.hypot(bx - ax, by - ay)
      for (; gone < run; gone += (small ? 6 : 5.4) * (0.8 + 0.4 * r())) {
        const t = gone / Math.max(1e-3, run), x = ax + (bx - ax) * t, y = ay + (by - ay) * t, up = (y1 - y) / H; z++
        if (up < 0.06) continue
        // which way is out
        let nx = (by - ay) / Math.max(1e-3, run), ny = -(bx - ax) / Math.max(1e-3, run); if (body(x + nx * 4, y + ny * 4)) { nx = -nx; ny = -ny } if (ny > 0.35) continue // nothing streams downward
        const a = pull(tips, x + (cx - x) * 0.05, y, y1), u = Math.cos(a) * 0.8 + nx * 0.62, v = Math.sin(a) * 0.8 + ny * 0.5, w = Math.atan2(v, u) + (r() - 0.5) * 0.22, c = Math.cos(w), s = Math.sin(w)
        for (let ring = 0, q = 2 + 2 * r(); ring < (small ? 1 : 3); ring++) {
          const L = (small ? 8 : [17, 13, 9][ring]!) * (0.7 + 0.6 * r()) * Math.sqrt(S), X = x + c * (q + L / 2), Y = y + s * (q + L / 2); q += L + 5 + 5 * r()
          if (r() < [0.04, 0.38, 0.66][ring]! || hid(X, Y) || body(x + c * (q - 4), y + s * (q - 4)) || body(X, Y) || (body(X, Y - 0.10 * H) && body(X, Y - 0.22 * H))) continue // nor into a gap the flames close over
          d.add({ x: X, y: Y, angle: w, bend: (r() - 0.5) * 0.3, len: L, wid: ([3.3, 2.7, 2.2][ring]!) * (0.8 + 0.4 * r()), foot: Foot.pen, color: mix(dark, thin, ring * 0.45 + 0.2 * r()), color2: dark, height: 0, soft: 0.16 })
        }
      }
      gone -= run
    }
    // tongues inside it: a few long thin pulls that swing one way and the other, and are gone before they reach a point
    if (small) continue
    for (let m = 0, k = Math.max(3, Math.round(W / (34 * S))); m < k; m++) {
      let x = 0, y = 0
      for (let q = 0; q < 4; q++) { x = x0 + ((m + 0.5 + (r() - 0.5) * 0.7) / k) * W; y = y1 - (0.10 + (0.12 + 0.12 * q) * r()) * H; if (own.has(x, y) && !hid(x, y) && !hid(x, y - 20 * S)) break }
      const way = r() < 0.5 ? 1 : -1, end = 1 + Math.floor(2.6 * r())
      for (let j = 0; j <= end; j++) {
        const a = pull(tips, x, y, y1) + 0.16 * way * (j & 1 ? -1 : 1), L = (44 + 22 * r()) * S * (1 - 0.18 * j), X = x + Math.cos(a) * L, Y = y + Math.sin(a) * L
        if (!own.has(x, y) || !own.has(X, Y - 6)) break
        if (!hid((x + X) / 2, (y + Y) / 2)) fine.add({ x: (x + X) / 2, y: (y + Y) / 2, angle: a, bend: 0.8 * way * (j & 1 ? -1 : 1), len: L * 0.94, wid: (2.8 - 0.4 * j) * (0.8 + 0.4 * r()), foot: Foot.pen, color: mix(dark, thin, 0.35 + 0.3 * j), color2: dark, height: 0, soft: 0.16 })
        x = X; y = Y
      }
    }
  }
  for (const [x, y] of b.flecks) if (!hid(x, y) && !body(x, y)) d.add({ x, y, angle: -1.57 + (r() - 0.5), len: 5 + 3 * r(), wid: 2.4, foot: Foot.pen, color: mix(dark, thin, 0.5), height: 0, soft: 0.16 })
}
