/**
 * How he painted people: flesh woven from strokes that turn with the bone, hair and beard in long bent ones, and the wall
 * running round the head like water round a stone. A small figure gets four strokes for a face and no more.
 */
import { hex, mix, rng, shade, toLab } from '../../color.ts'
import { curve, path } from '../../shapes.ts'
import type { Look } from '../../style.ts'
import { Material, type Composition, type Fill, type Line, type Path, type RGB, type Scene } from '../../types.ts'
import { type Dab, jit } from './dabs.ts'
import { Foot } from './hand.ts'
import { boxOf, holds, purse, Shelf } from './marks.ts'

/** A crowd larger than this keeps the faces its builder gave it. */
const MOST_HEADS = 60

export interface Head { i: number; x: number; y: number; rx: number; ry: number; eyes: [number, number][]; mouth: ArrayLike<number> | null }

export function headsOf(scene: Scene, comp: Composition): Head[] {
  let left = MOST_HEADS
  return scene.objects.flatMap((o, i): Head[] => {
    if ((o.kind !== 'face' && o.kind !== 'figure') || left-- <= 0) return []
    // the builder leaves word of where the head really went: middle, half size, both eyes, mouth from corner to corner
    const p = o.parts ?? {}, k = p.skull
    if (k && k.length >= 14) return [{ i, x: k[0]!, y: k[1]!, rx: k[2]!, ry: k[3]!, eyes: [[k[4]!, k[5]!], [k[6]!, k[7]!]], mouth: k.slice(8, 14) }]
    const [x0, y0, x1, y1] = p.head ? [p.head[0]! - p.head[2]!, p.head[1]! - p.head[2]!, p.head[0]! + p.head[2]!, p.head[1]! + p.head[2]!] : o.outline ? boxOf(o.outline) : [o.box.x, o.box.y, o.box.x + o.box.w, o.box.y + o.box.h]
    if (o.kind === 'figure' && !p.head) return []
    // no word: the broadest piece of skin where the head was drawn
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, r = (x1 - x0) / 2, area = (b: readonly number[]) => (b[2]! - b[0]!) * (b[3]! - b[1]!)
    const skin = [...comp.fills, ...comp.over].filter((f) => f.object === i && f.mat === Material.skin && f.paths.length === 1).map((f) => boxOf(f.paths[0]!)).filter((b) => Math.hypot((b[0] + b[2]) / 2 - cx, (b[1] + b[3]) / 2 - cy) < r * 0.8).sort((a, b) => area(b) - area(a))[0]
    const [a0, b0, a1, b1] = skin && area(skin) > area([x0, y0, x1, y1]) * 0.25 ? skin : [x0, y0, x1, y1], moved = Math.abs(b0 + b1 - y0 - y1) + Math.abs(a1 - a0 - x1 + x0) > r * 0.16
    const eyes = moved ? [] : [p.eyeL, p.eyeR].flatMap((e): [number, number][] => (e ? [[e[0]!, e[1]!]] : [])), mouth = !moved && p.mouth && p.mouth.length >= 6 ? p.mouth : null
    return [{ i, x: (a0 + a1) / 2, y: (b0 + b1) / 2, rx: (a1 - a0) / 2, ry: (b1 - b0) / 2, eyes, mouth }]
  })
}

/** Heads up to this radius are small figures in a landscape. */
const SMALL = 54

/** Returns the touches that small heads are made of, one set for each. */
export function people(scene: Scene, comp: Composition, look: Look, night: number, pen = false): Dab[][] {
  const heads = headsOf(scene, comp), out: Dab[][] = [], light = scene.lights.find((l) => l.kind !== 'star'); let top: ReturnType<typeof topOf> | null = null
  for (const h of heads) {
    if (Math.max(h.rx, h.ry) <= SMALL) { out.push(few(comp, h, look, night, pen, (top ??= topOf(comp)), light && light.x > h.x ? 1 : -1)); continue }
    // hair is all length: the material with the longest strokes, along the directions the hair was given
    const strands = (f: Fill): Fill => (f.object === h.i && f.mat === Material.object && (f.detail ?? 1) <= 0.7 ? { ...f, mat: Material.wood } : f)
    comp.fills = comp.fills.map(strands); comp.over = comp.over.map(strands)
    features(comp, h, look, night)
    comp.lines.push(...bones(h))
    if (scene.mood === 'portrait') comp.lines.push(...wake(h))
  }
  return out
}

/** What he drew in a face with the tip of the brush: a red line between the lips and rosy lips, a blue-brown nose (self-portrait of 1889, La Mousme). */
function features(comp: Composition, h: Head, look: Look, night: number) {
  const ey = h.eyes.length ? h.eyes.reduce((q, e) => q + e[1], 0) / h.eyes.length : h.y - h.ry * 0.1, my = h.mouth ? h.mouth[3]! : h.y + h.ry * 0.5, red = mix(hex('#94301f'), hex('#5a2430'), night), lip = look.role('lip', night), blue = mix(hex('#3d5563'), look.contour(look.role('skin', night), night), 0.4)
  const at = (p: Path) => { const [x0, y0, x1, y1] = boxOf(p); return [(x0 + x1) / 2, (y0 + y1) / 2, x1 - x0] as const }, mouth = (p: Path) => { const [x, y, w] = at(p); return Math.abs(y - my) < h.ry * 0.17 && Math.abs(x - h.x) < h.rx * 0.8 && w < h.rx * 1.5 }, nose = (p: Path) => { const [x, y, w] = at(p); return y > ey + h.ry * 0.12 && y < my - h.ry * 0.10 && Math.abs(x - h.x) < h.rx * 0.45 && w < h.rx * 0.6 }
  comp.lines = comp.lines.map((l) => (l.object !== h.i || l.role !== 'detail' ? l : mouth(l.pts) ? { ...l, color: mix(l.color, red, 0.75), width: l.width * 1.2 } : nose(l.pts) ? { ...l, color: mix(l.color, blue, 0.55) } : l))
  const lips = (f: Fill): Fill => (f.object === h.i && f.mat === Material.skin && (f.detail ?? 0) >= 0.98 && f.paths.length === 1 && mouth(f.paths[0]!) ? { ...f, color: mix(f.color, lip, 0.42), color2: f.color2 && mix(f.color2, lip, 0.42) } : f)
  comp.fills = comp.fills.map(lips); comp.over = comp.over.map(lips)
}

/** What lies on top at a place, asked only where there are small heads. */
function topOf(comp: Composition) {
  const pay = purse(4e5), all = new Shelf([...comp.fills, ...comp.over].flatMap((f) => f.paths.filter((p) => p.length > 5).map((p) => ({ f, p, b: boxOf(p) }))))
  return (x: number, y: number) => all.top(x, y, ({ p }) => pay(p.length) && holds(p, x, y))?.f
}
type Spot = readonly [u: number, v: number]
const lightnessOf = (c: RGB) => toLab(c)[0]

/**
 * A small head, built as he built his: a dozen loaded touches that turn with the bone, cream and rose down the lit cheek,
 * grey-green down the other, a light ridge for the nose, and two short dark touches for the eyes. No whites, no smile, no line round it.
 */
function few(comp: Composition, h: Head, look: Look, night: number, pen: boolean, top: ReturnType<typeof topOf>, sun: number): Dab[] {
  const r = h.rx, held = (p: Path) => { const [x0, y0, x1, y1] = boxOf(p); return x0 > h.x - r * 1.12 && x1 < h.x + r * 1.12 && y0 > h.y - h.ry * 1.05 && y1 < h.y + h.ry * 1.05 }, mine = [...comp.fills, ...comp.over].filter((f) => f.object === h.i)
  const irises = mine.flatMap((f): [number, number][] => (f.mat === Material.object && f.flow?.mode === 'swirl' && (f.detail ?? 0) >= 0.95 && f.paths.every(held) ? [[f.flow.at[0], f.flow.at[1]]] : []))
  // the builder's own shade tells where the light comes from
  const flesh = mine.filter((f) => f.mat === Material.skin && f.paths.length === 1 && held(f.paths[0]!)).map((f) => ({ f, b: boxOf(f.paths[0]!) })), base = flesh.find(({ b }) => b[2] - b[0] > r * 1.6 && b[3] - b[1] > h.ry * 1.6)?.f.color ?? look.role('skin', night)
  const dim = flesh.find(({ f, b }) => b[2] - b[0] < r * 1.5 && b[3] - b[1] > h.ry * 1.1 && lightnessOf(f.color) < lightnessOf(base) - 0.02)?.b, s = dim ? (dim[0] + dim[2] > 2 * h.x ? -1 : 1) : sun
  const small = (f: Fill) => f.object === h.i && (f.mat === Material.skin || f.mat === Material.object) && (f.detail ?? 0) >= 0.8 && f.paths.every((p) => { const [x0, , x1] = boxOf(p); return held(p) && x1 - x0 < r * 1.1 })
  comp.fills = comp.fills.filter((f) => !small(f)); comp.over = comp.over.filter((f) => !small(f))
  comp.lines = comp.lines.filter((l) => l.object !== h.i || !held(l.pts) || (l.role === 'contour' && pen))
  const seen = h.eyes.length ? h.eyes : irises.filter((e, k) => irises.findIndex((q) => Math.hypot(q[0] - e[0], q[1] - e[1]) < r * 0.2) === k), eyes = seen.length === 2 ? [...seen].sort((a, b) => a[0] - b[0]) : [[h.x - r * 0.42, h.y - r * 0.12], [h.x + r * 0.42, h.y - r * 0.12]] as [number, number][]
  const [a, b] = eyes as [[number, number], [number, number]], cx = (a[0] + b[0]) / 2, cy = (a[1] + b[1]) / 2, tilt = (b[1] - a[1]) / Math.max(1, b[0] - a[0]), m = h.mouth, c = Math.max(-0.4, Math.min(0.4, (cx - h.x) / r)), ve = (cy - h.y) / h.ry
  const vm = m ? Math.min(0.74, Math.max(ve + 0.40, ((m[1]! + m[3]! + m[5]!) / 3 - h.y) / h.ry)) : ve + 0.62, vn = ve + (vm - ve) * 0.56
  // face to board: u runs from the shaded side (-1) to the lit one, and a turned head takes its middle with it
  const at = ([u, v]: Spot): [number, number] => { const x = s * u + c * (1 - Math.min(1, Math.abs(u))); return [h.x + x * r, h.y + v * h.ry + (x - c) * r * tilt] }
  const uOf = (x: number) => s * (x > c ? (x - c) / (1 - c) : (x - c) / (1 + c))
  const line = look.contour(look.role('skinShade', night), night), dark = mix(line, hex('#15162a'), 0.55), brow = mix(look.role('hair', night), line, 0.5), lip = mix(look.role('lip', night), line, 0.30), wide = r >= 34, bare = (u: number, v: number) => top(...at([u, v]))?.mat === Material.skin
  const put = (color: RGB, width: number, ...p: number[]) => comp.lines.push({ pts: curve(p, false, 4), width: Math.max(2.2, width * r), color, role: 'detail', object: h.i })
  for (const [e, k] of [[a, -1], [b, 1]] as const) {
    const [x, y] = e, roomy = bare(uOf((x - h.x) / r), ve - 0.30)
    if (wide) { // room for a lid, and the dark of the eye hanging from it
      put(dark, 0.13, x - 0.05 * r, y + 0.02 * r, x + 0.05 * r, y + 0.03 * r)
      put(mix(line, brow, 0.5), 0.05, x - 0.19 * r, y + 0.01 * r, x - 0.02 * r, y - 0.05 * r, x + 0.19 * r, y + (k < 0 ? -0.01 : 0.03) * r)
    } else put(dark, pen ? 0.13 : 0.16, x - 0.09 * r, y + (k < 0 ? 0.03 : 0) * r, x + 0.09 * r, y + (k < 0 ? 0 : 0.03) * r)
    if (roomy && r >= 12) put(wide ? mix(brow, base, 0.22) : brow, 0.085, x - 0.23 * r, y - (k < 0 ? 0.25 : 0.29) * r, x, y - 0.33 * r, x + 0.23 * r, y - (k < 0 ? 0.29 : 0.25) * r)
  }
  const [mx, my] = at([0, vm])
  put(lip, pen ? 0.08 : 0.10, mx - 0.21 * r, my, mx + 0.01 * r, my + 0.03 * r, mx + 0.21 * r, my - 0.01 * r)
  if (pen) { const [x0, y0] = at([-0.04, ve + 0.10]), [x1, y1] = at([-0.10, vn]); put(line, 0.08, x0, y0, x1, y1, x1 + 0.12 * r * s, y1 + 0.03 * r); return [] }

  // his flesh by day: cream and rose against grey-green and blue-green (portraits of 1888 and 1889); at night the lamp is gone and all of it cools
  const k = Math.min(1, Math.max(0.3, (lightnessOf(base) - 0.35) / 0.45)), day = (d: string, n: string) => mix(hex(d), hex(n), night), cream = mix(base, day('#fdf0cf', '#dfe3bd'), 0.62 * k), rose = mix(base, day('#e99a74', '#b98474'), 0.46), green = mix(shade(base, -0.10), day('#7f9f82', '#587f80'), 0.52), deep = mix(shade(base, -0.20), day('#4f7378', '#34527a'), 0.55)
  const out: Dab[] = [], rnd = rng(Math.round(h.x) * 131 + Math.round(h.y) * 7 + h.i)
  /** touches along the arc through three places: side by side where the plane is broad, one after another where it is long */
  const lay = (color: RGB, breadth: number, p0: Spot, p1: Spot, p2: Spot, lift = 0.62) => {
    const [x0, y0] = at(p0), [xm, ym] = at(p1), [x2, y2] = at(p2), dx = x2 - x0, dy = y2 - y0, L = Math.max(1, Math.hypot(dx, dy)), nx = -dy / L, ny = dx / L, sag = (xm - (x0 + x2) / 2) * nx + (ym - (y0 + y2) / 2) * ny, B = Math.max(2.4, breadth * r), rows = Math.max(1, Math.round(B / 6)), runs = Math.max(1, Math.round(L / 20))
    for (let q = 0; q < rows; q++) for (let g = 0; g < runs; g++) {
      const t0 = Math.max(0, g / runs - (runs > 1 ? 0.06 : 0)), t1 = Math.min(1, (g + 1) / runs + (runs > 1 ? 0.06 : 0)), off = ((q + 0.5) / rows - 0.5) * B, on = (t: number) => [x0 + dx * t + nx * (4 * sag * t * (1 - t) + off), y0 + dy * t + ny * (4 * sag * t * (1 - t) + off)] as const, [ax, ay] = on(t0), [bx, by] = on(t1), len = Math.hypot(bx - ax, by - ay)
      const x = (ax + bx) / 2 + (rnd() - 0.5) * 0.06 * r, y = (ay + by) / 2 + (rnd() - 0.5) * 0.06 * r, f = top(x + nx * sag * (t1 - t0) ** 2, y + ny * sag * (t1 - t0) ** 2)
      if (f?.object !== h.i || f.mat !== Material.skin) continue // under a hat, a fringe, somebody's hand
      out.push({ x, y, angle: Math.atan2(by - ay, bx - ax) + (rnd() - 0.5) * 0.14, bend: (4 * sag * (t1 - t0) ** 2) / Math.max(1, len), len: len * (0.92 + 0.2 * rnd()), wid: (B / rows) * (0.95 + 0.3 * rnd()), foot: rnd() < 0.6 ? Foot.bristle : Foot.butter, dry: 0.04 + 0.14 * rnd(), color: jit(color, rnd, 0.028, 0.02), color2: jit(mix(color, base, 0.25), rnd, 0.03, 0.02), height: lift, soft: 0.22 })
    }
  }
  lay(deep, 0.25, [-0.80, ve - 0.02], [-0.81, 0.36], [-0.54, 0.78])
  lay(green, 0.27, [-0.60, ve + 0.24], [-0.62, 0.46], [-0.34, 0.82])
  lay(green, 0.22, [-0.62, -0.62], [-0.84, -0.42], [-0.90, ve - 0.08])
  lay(rose, 0.26, [0.76, ve + 0.06], [0.77, 0.38], [0.50, 0.76])
  lay(mix(cream, rose, 0.25), 0.27, [0.46, ve + 0.26], [0.56, (ve + vm) / 2 + 0.16], [0.36, vm + 0.20])
  lay(cream, 0.28, [-0.30, -0.50], [0.12, -0.60], [0.62, -0.44])
  lay(mix(cream, rose, 0.5), 0.20, [-0.48, -0.68], [0, -0.78], [0.46, -0.68])
  if (r < 11) return out
  // the hollow of each eye, the lower lip and the chin
  for (const e of [a, b]) { const lit = uOf((e[0] - h.x) / r) > 0, spot = (du: number, dv: number): Spot => [uOf((e[0] - h.x) / r + du), ve + dv]; lay(lit ? green : mix(green, deep, 0.6), 0.15, spot(-0.22, -0.10), spot(0, -0.17), spot(0.22, -0.10), 0.45); lay(mix(cream, lit ? rose : green, 0.35), 0.13, spot(-0.20, 0.17), spot(0, 0.22), spot(0.20, 0.15), 0.5) }
  lay(mix(rose, look.role('lip', night), 0.45), 0.11, [-0.15, vm + 0.12], [0.01, vm + 0.15], [0.17, vm + 0.11], 0.5)
  lay(mix(cream, rose, 0.35), 0.17, [-0.14, vm + 0.30], [0.05, vm + 0.36], [0.26, vm + 0.28])
  // a nose is a light ridge with its shade beside it
  lay(deep, 0.11, [-0.13, ve + 0.06], [-0.15, (ve + vn) / 2 + 0.04], [-0.12, vn + 0.03], 0.5)
  lay(mix(deep, line, 0.35), 0.08, [-0.13, vn + 0.07], [0.0, vn + 0.10], [0.13, vn + 0.05], 0.5)
  lay(mix(cream, rose, 0.12), 0.14, [0.02, ve - 0.05], [0.04, (ve + vn) / 2], [0.05, vn + 0.02], 0.8)
  return out
}

const guide = (pts: Path, width: number): Line => ({ pts, width, color: [0, 0, 0], role: 'guide', object: -1 })

/** The way his brush went over a head: level across the brow, down the cheeks to the jaw, round under the chin. */
function bones(h: Head): Line[] {
  const out: Line[] = [], ey = h.eyes.length ? (h.eyes.reduce((q, e) => q + e[1], 0) / h.eyes.length - h.y) / h.ry : -0.1, my = h.mouth ? (h.mouth[3]! - h.y) / h.ry : 0.5
  const g = (...p: number[]) => out.push(guide(curve(p.map((v, i) => (i & 1 ? h.y + v * h.ry : h.x + v * h.rx)), false, 5), Math.min(34, h.rx * 0.11)))
  for (const s of [-1, 1]) {
    g(s * 0.24, ey + 0.30, s * 0.46, ey + 0.52, s * 0.44, my + 0.1, s * 0.30, my + 0.28)
    g(s * 0.44, ey + 0.24, s * 0.68, ey + 0.46, s * 0.62, my + 0.12)
    g(s * 0.82, ey - 0.16, s * 0.86, ey + 0.2, s * 0.76, my)
  }
  g(-0.26, my + 0.34, 0, my + 0.40, 0.26, my + 0.34)
  return out
}

/** The wall winds out from one shoulder over the crown to the other, a spiral and not a ring, before it breaks up into curls. */
function wake(h: Head): Line[] {
  const turn = h.x < 500 ? 1 : -1, wind = (k0: number, k1: number, from: number, to: number) => {
    const p: number[] = []
    for (let q = 0; q <= 30; q++) { const t = q / 30, a = Math.PI * (from + (to - from) * t), k = k0 + (k1 - k0) * t; p.push(h.x + turn * Math.cos(a) * h.rx * k, h.y - h.ry * 0.08 + Math.sin(a) * h.ry * k * 1.06) }
    return guide(path(p), 24 + h.rx * 0.10)
  }
  return [wind(1.30, 1.62, 0.84, 2.16), wind(1.70, 2.5, 1.08, 1.56)]
}
