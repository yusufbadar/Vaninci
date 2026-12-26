/**
 * What lies and what grows: mountains, hills, water, roads, trees, flowers, fruit.
 *
 * Parts a recogniser may give (every one optional; the defaults are worked out from the outline and strokes):
 *
 *   mountain   peaks     [x, y, x, y, ...]          summits, left to right
 *              snow      [y]                        height of the snow line
 *   hill       peaks     [x, y, ...]
 *   water      surface   [y]                        where the water begins, when it runs right across the board
 *              banks     [n, x, y, ... , x, y, ...] n points of one bank, then the other bank, both starting at the same end
 *   path       banks     as for water
 *   tree       crown     [cx, cy, rx, ry]
 *              trunk     [cx, top, bottom, width]
 *              branches  [x0, y0, x1, y1, ...]      four numbers each
 *              fruit     [x, y, r, ...]             three numbers each
 *   conifer    crown     [cx, top, bottom, width]   trunk as for tree
 *   palm       trunk     [x, y, x, y, ...]          from the foot up to where the leaves start
 *              fronds    [x, y, ...]                tips of the leaves
 *   flower     head      [cx, cy, r]                r reaches the tips of the petals
 *              core      [cx, cy, r]
 *              petals    [a, r, a, r, ...]          angle (radians) and reach of each petal
 *              stem      [x, y, x, y, ...]          from the head down
 *              leaves    [x0, y0, x1, y1, ...]      stalk and tip of each leaf
 *              foot      [x, y]
 *              type      [0 daisy | 1 tulip | 2 sunflower]
 *   mushroom   cap       [cx, cy, rx, ry]           stem as trunk: [cx, top, bottom, width];  spots [x, y, r, ...]
 *   apple      body      [cx, cy, rx, ry]           stem [x0, y0, x1, y1];  leaf [x0, y0, x1, y1]
 *   grass      nothing                              yellow grass is ripe corn: it grows ears and turns the fields to gold
 *
 * Stroke roles read here: mountain ridge, snow; hill ridge; water shore, bank, wave, lily (or pad), blossom (or flower);
 * path bank; tree and conifer crown, trunk, branch, fruit; palm trunk, frond, coconut; flower petal, core, stem, leaf;
 * mushroom cap, stem, spot, gill; apple body, stem, leaf; grass blade. Any other role is traced as it was drawn.
 *   a line across the upper part of a mountain or hill is its snow line, whether it was given to the mountain or to the water
 *   water that was coloured in, with a broad brush or to and fro, is one lake; its shores follow how far the colour reaches
 *   waves without a shore become one pond when they lie near each other, and it runs under a bridge that stands there
 *   small flat rings among waves are lily pads, a smaller ring on one of them is its blossom
 */
import { chroma, hue, lightness, mix, shade } from '../color.ts'
import type { Easel } from '../compose.ts'
import { box, circle, curve, ellipse, length, path, resample } from '../shapes.ts'
import { Material, type Box, type CleanStroke, type Path, type RGB, type SceneObject } from '../types.ts'
import { area, around, blob, clamp, cut, ease, edge2, hull, inside, isGreen, lens, lerp, noise, playing, reversed, ribbon, same, span, strokesOf, tips, turns, starShape, under, wound } from './sky.ts'

/** The side that is in shade: 1 right, -1 left. */
const lee = (e: Easel) => (e.scene.key[0] > 0 ? -1 : 1)

/** The colour of the main thing: the strokes that play it, else the object as a whole, else the artist's own. */
function paintOf(e: Easel, o: SceneObject, role: Parameters<Easel['role']>[0], ...parts: string[]): RGB {
  const own = playing(e, o, ...parts)
  if (own.length) { const s = own.find((q) => !q.neutral); return s ? e.tinted(s.color) : e.role(role) }
  return o.tint ? e.tinted(o.tint) : e.role(role)
}

/** The visitor's line as a painter leaves it: firm in the shade, thinning away where the light falls. */
function edge(e: Easel, i: number, s: { pts: Path; raw?: Path; closed?: boolean }, width: number, c: RGB, lost = 0.8) {
  const p = s.pts, n = p.length >> 1
  if (n < 2) return
  const press = new Float32Array(n), [kx, ky] = e.scene.key, turn = s.closed && area(p) < 0 ? -1 : 1, k = lost * ease(0.1, 0.7, e.scene.imagination)
  for (let q = 0; q < n; q++) {
    const a = Math.max(0, q - 2) * 2, b = Math.min(n - 1, q + 2) * 2
    let nx = (p[b + 1]! - p[a + 1]!) * turn, ny = -(p[b]! - p[a]!) * turn
    if (!s.closed && ny > 0) { nx = -nx; ny = -ny }
    const l = Math.hypot(nx, ny) || 1
    press[q] = lerp(1, clamp(0.5 - 0.85 * ((nx * kx + ny * ky) / l), 0.12, 1), k)
  }
  e.line({ pts: s.closed ? path([...p, p[0]!, p[1]!]) : p, from: s.raw && !s.closed ? s.raw : undefined, press: s.closed ? path([...press, press[0]!]) : press, width, color: e.look.contour(c, e.scene.night), closed: s.closed, object: i })
}

const blade = (x: number, y: number, l: number, lean: number, w: number) => ribbon([x, y, x + lean * l * 0.3, y - l * 0.58, x + lean * l, y - l * (1 - 0.18 * Math.abs(lean))], (t) => w * (1 - 0.88 * t))

/** A tuft of blades standing on y. */
export function tuft(x: number, y: number, w: number, h: number, n: number, rnd: () => number, thick = 5): Path[] {
  return Array.from({ length: n }, (_, k) => { const t = n > 1 ? k / (n - 1) - 0.5 : 0; return blade(x + t * w + (rnd() - 0.5) * w * 0.14, y + 2, h * (0.55 + 0.45 * rnd()) * (1 - 0.5 * Math.abs(t)), t * 0.9 + (rnd() - 0.5) * 0.5, thick) })
}

/** Grass where a thing meets the ground, so that it stands in the field and not on it. */
function footing(e: Easel, x: number, y: number, w: number) {
  const im = ease(0.25, 0.8, e.scene.imagination)
  if (im < 0.05 || w < 26 || e.scene.mood !== 'landscape') return
  const g = e.land(y), h = clamp(w * 0.34, 9, 34) * im
  e.fill({ paths: tuft(x, y + 5, w * 1.5, h, clamp(Math.round(w / 7), 5, 13), e.fork(9), clamp(w * 0.05, 3, 6)), color: mix(g, e.role('foliageDark'), 0.34), color2: mix(g, e.role('foliageLight'), 0.3), grad: [x - w * lee(e), y, x + w * lee(e) * -1, y - h], mat: Material.foliage, detail: 0.85, flow: { mode: 'angle', at: [-Math.PI / 2] } })
}

/* ------------------------------------------------------------------ mountains and hills */

/** The skyline of a closed mountain: everything but its floor. */
function withoutFloor(p: Path): Path {
  const b = box(p), n = p.length / 2, low = b.y + b.h * 0.8
  let l = -1, r = -1
  for (let i = 0; i < n; i++) if (p[i * 2 + 1]! >= low) { if (l < 0 || p[i * 2]! < p[l * 2]!) l = i; if (r < 0 || p[i * 2]! > p[r * 2]!) r = i }
  const go = (d: number) => { const out: number[] = []; let sum = 0; for (let i = l, k = 0; k <= n; k++, i = (i + d + n) % n) { out.push(p[i * 2]!, p[i * 2 + 1]!); sum += p[i * 2 + 1]!; if (i === r) break } return { out, y: sum / (out.length / 2) } }
  const a = go(1), z = go(-1)
  return path(a.y < z.y ? a.out : z.out)
}

interface Skyline { line: Path; strokes: CleanStroke[]; b: Box; parts: Path[] }
const both = (a: Box, b: Box): Box => { const x = Math.min(a.x, b.x), y = Math.min(a.y, b.y); return { x, y, w: Math.max(a.x + a.w, b.x + b.w) - x, h: Math.max(a.y + a.h, b.y + b.h) - y } }
const joined = (parts: Path[]): Path => { const p = new Float32Array(parts.reduce((m, q) => m + q.length, 0)); let at = 0; for (const q of parts) { p.set(q, at); at += q.length } return p }

/** A pen that slips shoots up and comes back on its own track. Such a needle is no peak: the line goes on where it began. */
function steady(s: CleanStroke): CleanStroke {
  const p = s.pts, n = p.length >> 1, keep: number[] = []
  for (let i = 0; i < n; ) {
    let to = i + 1, run = 0, x0 = p[i * 2]!, x1 = x0, y0 = p[i * 2 + 1]!, y1 = y0
    const x = x0, y = y0
    keep.push(i)
    if (to < n && Math.abs(p[to * 2 + 1]! - y) > Math.abs(p[to * 2]! - x)) for (let j = i + 1; j < n && run < 260 && x1 - x0 < 14; j++) {
      const u = p[j * 2]!, v = p[j * 2 + 1]!
      run += Math.hypot(u - p[j * 2 - 2]!, v - p[j * 2 - 1]!)
      x0 = Math.min(x0, u); x1 = Math.max(x1, u); y0 = Math.min(y0, v); y1 = Math.max(y1, v)
      if (run > 34 && x1 - x0 < 14 && x1 - x0 < (y1 - y0) * 0.5 && Math.hypot(u - x, v - y) < 10) to = j
    }
    i = to
  }
  if (keep.length === n || keep.length < 3) return s
  const pick = (q: Path) => path(keep.flatMap((k) => [q[k * 2]!, q[k * 2 + 1]!]))
  return { ...s, pts: pick(s.pts), raw: s.raw.length === s.pts.length ? pick(s.raw) : s.raw }
}

/** Every ridge in the drawing, left to right, and the snow line if one was drawn across it. */
function skylines(e: Easel, o: SceneObject): { ridges: Skyline[]; snow: Path | null } {
  const all = strokesOf(e, o).filter((s) => s.pts.length >= 6).map(steady), size = Math.hypot(o.box.w, o.box.h)
  const parts: Skyline[] = all.map((s) => { const p = s.closed ? withoutFloor(s.pts) : s.pts, line = p[0]! > p[p.length - 2]! ? reversed(p) : p; return { line, strokes: [s], b: box(line), parts: [line] } })
  let snow: Path | null = null
  const ridges: Skyline[] = []
  for (const s of parts.sort((a, b) => a.line[0]! - b.line[0]!)) {
    const b = s.b, role = s.strokes[0]!.role
    // a line across the upper part of a larger one is its snow line; a scrap in there means nothing
    const k = role === 'snow' ? 1 : 1.3, holder = parts.find((q) => { const w = q.b; return q !== s && w.w > b.w * k && w.h > b.h * k && b.x > w.x - 6 && b.x + b.w < w.x + w.w + 6 && b.y > w.y + w.h * 0.04 && b.y + b.h < w.y + w.h * 0.8 })
    if (holder) { if (b.w > holder.b.w * 0.12) snow = s.line; continue }
    // two strokes that meet at a summit are one mountain
    const last = ridges[ridges.length - 1], l = last?.parts[last.parts.length - 1]
    if (l && Math.hypot(l[l.length - 2]! - s.line[0]!, l[l.length - 1]! - s.line[1]!) < size * 0.13) { last!.b = both(last!.b, b); last!.parts.push(s.line); last!.strokes.push(...s.strokes) } else ridges.push(s)
  }
  for (const r of ridges) if (r.parts.length > 1) r.line = joined(r.parts)
  return { ridges, snow }
}

/**
 * How high a line lies at x: where it first comes that far to the right, `beyond` past its end. It looks x up among the
 * farthest points so far instead of walking along the line, so a line of any length answers at once.
 */
export function heightOf(line: Path, beyond: number): (x: number) => number {
  const n = line.length >> 1, far = new Float32Array(n)
  for (let k = 0; k < n; k++) far[k] = k ? Math.max(far[k - 1]!, line[k * 2]!) : line[0]!
  return (x) => {
    let k = 0, z = n
    while (k < z) { const m = (k + z) >> 1; if (far[m]! >= x) z = m; else k = m + 1 }
    if (k === n) return beyond
    if (!k) return line[1]!
    const x0 = line[k * 2 - 2]!
    return lerp(line[k * 2 - 1]!, line[k * 2 + 1]!, clamp((x - x0) / (line[k * 2]! - x0 || 1)))
  }
}

/** Worked out once per picture, however many things ask for it. */
const once = <T extends object>(make: (e: Easel) => T) => {
  const known = new WeakMap<Easel, T>()
  return (e: Easel): T => { let v = known.get(e); if (!v) known.set(e, (v = make(e))); return v }
}

/** A zigzag drawn across the top of a mountain is its snow line, even when it was taken for something else. */
function snowOn(e: Easel, o: SceneObject): CleanStroke | null {
  const w = o.box
  for (const q of e.scene.objects) {
    const b = q.box, s = q.strokes.length === 1 ? e.scene.strokes[q.strokes[0]!]! : null
    if (s && !s.closed && (q.kind === 'water' || q.kind === 'line') && b.w > w.w * 0.2 && b.h < w.h * 0.36 && b.x > w.x && b.x + b.w < w.x + w.w && b.y > w.y + w.h * 0.04 && b.y + b.h < w.y + w.h * 0.62) return s
  }
  return null
}

interface Peak { x: number; y: number; line: Path; left: boolean; right: boolean }

/** Cut a zigzag into the separate mountains a painter sees in it, farthest first: the low ones stand in front. */
function peaksOf(line: Path, floor: number): Peak[] {
  const b = box(line), n = line.length / 2, v = new Float32Array(n)
  for (let i = 0; i < n; i++) v[i] = -line[i * 2 + 1]!
  let least = Math.max(9, b.h * 0.075), t = turns(v, least)
  while (t.filter((q) => q.high).length > 7) t = turns(v, (least *= 1.5))
  const highs = t.map((q, k) => ({ ...q, k })).filter((q) => q.high)
  const list = highs.map(({ i, k }) => ({ i, a: k > 0 ? t[k - 1]!.i : 0, z: k < t.length - 1 ? t[k + 1]!.i : n - 1 }))
  const y = (i: number) => line[i * 2 + 1]!
  const out = list.map((q, k) => {
    // where two mountains meet, the slope of the nearer one runs on in front of the other
    const nearer = (m: number) => (m < 0 || m >= list.length ? true : y(q.i) > y(list[m]!.i) || (y(q.i) === y(list[m]!.i) && k > m)), left = nearer(k - 1), right = nearer(k + 1)
    const pts: number[] = [], px = line[q.i * 2]!, py = y(q.i)
    const flank = (at: number, dir: number, on: boolean): number[] => {
      const x = line[at * 2]!, yy = y(at), drop = floor - yy
      if (!on) return [x + dir * 16, yy + Math.min(24, Math.max(0, drop)), x + dir * 16, floor]
      if (drop < 2) return []
      const m = clamp(Math.abs(yy - py) / (Math.abs(x - px) + 1), 0.42, 2.4), run = (drop / m) * 1.45
      return [0.2, 0.45, 0.72, 1].flatMap((u) => [x + dir * run * u, yy + drop * (1 - (1 - u) ** 1.6)])
    }
    const l = flank(q.a, -1, left)
    for (let j = l.length - 2; j >= 0; j -= 2) pts.push(l[j]!, l[j + 1]!)
    for (let j = q.a; j <= q.z; j++) pts.push(line[j * 2]!, y(j))
    pts.push(...flank(q.z, 1, right))
    return { x: px, y: py, line: path(pts), left, right }
  })
  return out.sort((p, q) => p.y - q.y)
}


export function mountain(e: Easel, o: SceneObject, i: number) {
  const { ridges, snow: across } = skylines(e, o), top0 = across ? null : snowOn(e, o)?.pts, snow = across ?? (top0 && top0[0]! > top0[top0.length - 2]! ? reversed(top0) : top0 ?? null), im = e.scene.imagination, c = paintOf(e, o, 'mountain', 'ridge', 'outline')
  const H = e.ground.y, side = lee(e), haze = e.haze, green = isGreen(c)
  if (!ridges.length) return e.trace(o, i, c)
  // a drawn slope is straight, stone is not: body and contour take the same small crags
  const grit = noise(Math.round(o.box.x * 7 + o.box.y)), bite = clamp(o.box.h * 0.034, 0, 11) * ease(0.1, 0.6, im)
  const craggy = (p: Path) => p.map((v, k) => (k % 2 ? v + bite * (1.1 * (grit(p[k - 1]! / 23) - 0.5) + 0.8 * (grit(p[k - 1]! / 8.5 + 90) - 0.5)) : v)) as Path
  const line = snow, sb = line && box(line), drawn = line && heightOf(line, line[line.length - 1]!)
  // farther ranges first: the ones whose feet are higher up the board
  for (const r of ridges.sort((a, b) => Math.max(a.line[1]!, a.line[a.line.length - 1]!) - Math.max(b.line[1]!, b.line[b.line.length - 1]!))) {
    const b = r.b, ends = Math.max(r.line[1]!, r.line[r.line.length - 1]!), floor = Math.max(ends, H) + (e.raised ? 2 : 26)
    const list = peaksOf(craggy(r.line), floor), top = Math.min(...list.map((p) => p.y)), tall = floor - top
    // snow lies above one height on the whole range, if the range is high and steep enough to keep it
    const cold = green || (chroma(c) > 0.09 && !snow) ? 0 : ease(130, 210, tall) * ease(0.28, 0.5, tall / Math.max(b.w / list.length, 1))
    const deep = clamp(tall * 0.3, 24, 118) * ease(0.12, 0.6, im) * cold, level = o.parts.snow?.[0] ?? top + deep, wild = noise(Math.round(o.box.x) + 31)
    const torn = sb ? clamp(tall * 0.07, 4, 20) * clamp(1 - sb.h / (sb.w * 0.2)) : 0, zig = (x: number) => { const u = x / clamp(tall * 0.12, 16, 40), f = u - Math.floor(u); return Math.abs(f - 0.5) * 2 }
    const snowAt = drawn
      ? (x: number) => drawn(x) + torn * (zig(x) - 0.5)
      : (x: number) => level + deep * (0.42 * zig(x) - 0.2 + 0.5 * (wild(x * 0.021) - 0.5))
    const snowy = !!line || (deep > 6 && !o.parts.snow) || !!o.parts.snow
    // a peak that stands up alone like a post is given lower spurs to rise from, as far as the next mountain leaves room
    const spread = tall * 0.78 * (1 - ease(0.95, 1.35, b.w / tall)) * ease(0.15, 0.7, im)
    if (spread > 12 && tall > 60) {
      const next = [...e.scene.objects.filter((q) => q !== o && (q.kind === 'mountain' || q.kind === 'hill')).map((q) => q.box), ...ridges.filter((q) => q !== r).map((q) => q.b)]
      const spurs = [-1, 1].flatMap((d) => {
        const x = d < 0 ? b.x : b.x + b.w, room = next.reduce((m, q) => ((d < 0 ? x - q.x : q.x + q.w - x) <= 0 ? m : Math.min(m, Math.max(0, d < 0 ? x - q.x - q.w : q.x - x) * 0.9)), spread)
        if (room < 12) return []
        const p = [[1, 0.02], [0.78, 0.15], [0.56, 0.33], [0.43, 0.27], [0.2, 0.5], [0.03, 0.42]].flatMap(([u, v]) => [x + d * room * (d === side ? 0.82 : 1) * u!, floor - tall * (room / spread) * v! * (0.82 + 0.36 * grit(u! * 9 + d * 4 + 40))])
        p.push(x - d * b.w * 0.4, floor - tall * 0.45 * (room / spread))
        return [craggy(resample(d < 0 ? path(p) : reversed(path(p)), 11))]
      })
      const shaded = spurs.flatMap((q) => {
        let t = 0
        for (let k = 2; k < q.length; k += 2) if (q[k + 1]! < q[t + 1]!) t = k
        const rim = side > 0 ? q.slice(t) : reversed(q.slice(0, t + 2)), x = q[t]!, y = q[t + 1]!, end = rim[rim.length - 2]!
        return rim.length < 6 ? [] : [wound(path([...rim, end, floor, lerp(x, end, 0.4), floor, lerp(x, end, 0.08), lerp(y, floor, 0.55), lerp(x, end, 0.17), lerp(y, floor, 0.26)]))]
      })
      const air = 0.2 * ease(0.1, 0.8, im), lit = mix(shade(c, 0.03), haze, air), dark = mix(mix(shade(c, -0.075), e.role('shadow'), 0.18), haze, air), far = { mat: Material.stone, detail: 0.34, grad: [0, floor - tall * 0.45, 0, floor - 10] as [number, number, number, number] }
      if (spurs.length) e.fill({ ...far, paths: spurs.map((q) => under(q, floor)), color: lit, color2: mix(lit, haze, 0.45), bulge: 0.1, flow: { mode: 'angle', at: [side * -0.7], force: 0.7 } })
      if (shaded.length) e.fill({ ...far, paths: shaded, color: dark, color2: mix(dark, haze, 0.48), flow: { mode: 'angle', at: [side * 0.7], force: 0.7 } })
    }
    list.forEach((p, k) => {
      const back = list.length > 1 ? 1 - k / (list.length - 1) : 0, body = under(p.line, floor)
      const air = 0.06 + 0.22 * back * ease(0.1, 0.8, im), lit = mix(shade(c, 0.055), haze, air), dark = mix(mix(shade(c, -0.085), e.role('shadow'), 0.22), haze, air)
      const l0 = p.line[0]!, l1 = p.line[p.line.length - 2]!, h = floor - p.y
      const slope = (d: number) => Math.atan2(h, Math.max(20, d < 0 ? p.x - l0 : l1 - p.x) * -d)
      e.fill({ paths: [body], color: lit, color2: mix(lit, haze, 0.42), grad: [0, p.y + h * 0.15, 0, floor - 14], mat: Material.stone, bulge: 0.12, detail: 0.32, flow: { mode: 'angle', at: [slope(side)], force: 0.75 } })
      if (h < 34) return
      // the arete runs down from the summit; everything on its far side is in shade
      const reach = side > 0 ? l1 - p.x : p.x - l0, spine: number[] = [p.x, p.y], steps = h > 150 ? 6 : 4, rnd = e.fork(k + Math.round(b.x))
      for (let s = 1; s <= steps; s++) { const u = s / steps, z = (s % 2 ? 1 : -1) * (0.05 + 0.06 * rnd()) * (1 - 0.35 * u); spine.push(p.x + side * reach * (0.34 * u ** 1.3 - z), p.y + h * u) }
      const rim: number[] = [], nl = p.line.length / 2
      let at = 0
      for (let s = 0; s < nl; s++) if (Math.hypot(p.line[s * 2]! - p.x, p.line[s * 2 + 1]! - p.y) < Math.hypot(p.line[at * 2]! - p.x, p.line[at * 2 + 1]! - p.y)) at = s
      for (let s = at; side > 0 ? s < nl : s >= 0; s += side) rim.push(p.line[s * 2]!, p.line[s * 2 + 1]!)
      const shadeSide = path([...rim, rim[rim.length - 2]!, floor, ...reversed(path(spine))])
      const cool = { mat: Material.stone, detail: 0.36, flow: { mode: 'angle' as const, at: [slope(-side)] as [number], force: 0.8 } }
      e.fill({ ...cool, paths: [shadeSide], color: dark, color2: mix(dark, haze, 0.46), grad: [0, p.y + h * 0.15, 0, floor - 14] })
      // gullies on the light side, a spur that catches light in the shade
      const cracks: Path[] = [], n = h > 210 ? 3 : h > 110 ? 2 : h > 70 ? 1 : 0, litReach = side > 0 ? p.x - l0 : l1 - p.x
      for (let s = 0; s < n && im > 0.1; s++) {
        const u = 0.2 + 0.22 * s + 0.08 * rnd(), x = p.x - side * litReach * u * 0.24, y = p.y + h * u, l = h * (0.34 + 0.14 * rnd()), w = litReach * 0.13
        cracks.push(wound(path([x, y, x - side * litReach * 0.12 - w * 0.4, y + l * 0.55, x - side * litReach * 0.3 - w * 0.5, y + l * 1.05, x - side * litReach * 0.16 + w * 0.4, y + l * 0.92, x - side * litReach * 0.05 + w * 0.3, y + l * 0.5])))
      }
      if (cracks.length) e.fill({ ...cool, paths: cracks.map((q) => cut(q, () => floor, -1)), color: mix(lit, dark, 0.62 * ease(0.1, 0.5, im)), color2: mix(mix(lit, dark, 0.4), haze, 0.3), grad: [0, p.y, 0, floor] })
      // a round back has no aretes of its own: spurs run down from its crest on both sides, dark ones in the light, light ones in the shade
      const crest = heightOf(p.line, floor)
      const bulges = (d: number, r: number) => (p.y + (floor - p.y) * 0.5 - crest(p.x + d * r * 0.5)) / h, dome = ease(0.1, 0.26, Math.min(bulges(side, reach), bulges(-side, litReach))) * ease(0.15, 0.6, im)
      if (dome > 0.05 && h > 90) for (const [d, r, us, into] of [[-side, litReach, [0.2, 0.46, 0.72], mix(lit, dark, 0.7 * dome)], [side, reach, [0.44, 0.7], mix(dark, lit, 0.5 * dome)]] as const) {
        const spurs = us.map((u) => {
          const x = p.x + d * r * (u + 0.05 * (rnd() - 0.5)), y = crest(x) + h * 0.03, l = (floor - y) * (0.8 + 0.25 * rnd()), w = r * (0.13 + 0.05 * rnd()), at = (a: number, b: number) => [x + d * w * a, y + l * b] as const
          return cut(cut(wound(path([x, y, ...at(0.5, 0.2), ...at(0.35, 0.36), ...at(1.05, 0.62), ...at(0.9, 0.78), ...at(1.5, 1), ...at(0.45, 1), ...at(0.35, 0.7), ...at(-0.1, 0.5), ...at(0, 0.26)])), () => floor, -1), crest, 1)
        }).filter((q) => q.length > 8)
        if (spurs.length) e.fill({ ...cool, paths: spurs, color: into, color2: mix(into, haze, 0.4), grad: [0, p.y, 0, floor] })
      }
      if (h > 120 && im > 0.2) {
        const x = p.x + side * reach * 0.36, y = p.y + h * 0.5, w = reach * 0.2
        e.fill({ paths: [cut(wound(path([x, y, x + side * w * 0.5, y + h * 0.16, x + side * w * 0.9, y + h * 0.42, x + side * w * 0.1, y + h * 0.4, x - side * w * 0.1, y + h * 0.2])), () => floor, -1)], color: mix(dark, lit, 0.45 * ease(0.2, 0.6, im)), color2: mix(dark, haze, 0.4), grad: [0, y, 0, floor], mat: Material.stone, detail: 0.36, flow: { mode: 'angle', at: [slope(side)], force: 0.8 } })
      }
      if (snowy && p.y < (sb ? sb.y + sb.h : level) - 6) {
        const white = mix(e.role('snow'), haze, air * 0.7), cap = cut(body, snowAt, -1), blue = cut(shadeSide, snowAt, -1)
        const at0 = { mat: Material.stone, detail: 0.55 }
        if (cap.length > 8) e.fill({ ...at0, paths: [cap], color: white, color2: mix(white, lit, 0.16), grad: [0, p.y, 0, level + deep * 0.6], flow: { mode: 'angle', at: [slope(side)], force: 0.8 } })
        if (blue.length > 8) e.fill({ ...at0, paths: [blue], color: mix(white, mix(e.role('skyHigh'), dark, 0.35), 0.42), color2: mix(white, dark, 0.5), grad: [0, p.y, 0, level + deep * 0.6], flow: { mode: 'angle', at: [slope(-side)], force: 0.8 } })
      }
    })
    for (const s of r.strokes) edge(e, i, { pts: craggy(s.closed ? r.line : s.pts), raw: s.closed ? undefined : s.raw }, Math.max(3.4, s.size * 0.8), s.neutral ? c : shade(e.tinted(s.color), -0.2))
  }
}

/** How wide the ridges are at one height. */
function breadth(ridges: Skyline[], y: number): number {
  let most = Infinity
  for (const { line: p } of ridges) {
    let l = Infinity, r = -Infinity
    for (let k = 2; k < p.length; k += 2) if (p[k - 1]! > y !== p[k + 1]! > y) { const x = lerp(p[k - 2]!, p[k]!, (y - p[k - 1]!) / (p[k + 1]! - p[k - 1]!)); l = Math.min(l, x); r = Math.max(r, x) }
    if (r > l) most = Math.min(most, r - l)
  }
  return most
}

/** A round back of land: light on one flank, fields bent over it, a few bushes along the fold. */
export function hill(e: Easel, o: SceneObject, i: number) {
  const { ridges, snow } = skylines(e, o), cap = snow && box(snow)
  if (snowOn(e, o) || (cap && cap.w > breadth(ridges, cap.y + cap.h / 2) * 0.5)) return mountain(e, o, i)
  const im = e.scene.imagination, c = paintOf(e, o, 'hill', 'ridge', 'outline'), H = e.ground.y, side = lee(e)
  if (!ridges.length) return e.trace(o, i, c)
  for (const r of ridges.sort((a, b) => Math.max(a.line[1]!, a.line[a.line.length - 1]!) - Math.max(b.line[1]!, b.line[b.line.length - 1]!))) {
    const ends = Math.max(r.line[1]!, r.line[r.line.length - 1]!), floor = Math.max(ends, H) + 22
    for (const p of peaksOf(r.line, floor)) {
      const body = under(p.line, floor), h = floor - p.y, l0 = p.line[0]!, l1 = p.line[p.line.length - 2]!, w = l1 - l0, d = e.depth(floor) * 0.5, lit = e.far(shade(c, 0.05), d), dark = e.far(mix(shade(c, -0.075), e.role('foliageDark'), 0.16), d)
      e.fill({ paths: [body], color: lit, color2: mix(lit, dark, 0.35), grad: [p.x - side * w * 0.3, p.y, p.x + side * w * 0.3, floor], mat: Material.field, bulge: 0.3, detail: 0.3, flow: { mode: 'contour', force: 0.5 } })
      if (h < 26 || w < 60) continue
      const reach = side > 0 ? l1 - p.x : p.x - l0, over = (x: number) => p.y + h * (1.06 - 1.02 * ease(-0.12, 0.62, ((x - p.x) * side) / Math.max(reach, 1)))
      const flank = cut(body, over, 1)
      if (flank.length > 8) e.fill({ paths: [flank], color: mix(lit, dark, 0.8), color2: dark, grad: [0, p.y, 0, floor], mat: Material.field, detail: 0.3, flow: { mode: 'angle', at: [side * 0.35], force: 0.5 } })
      const t = ease(0.3, 0.8, im)
      if (t < 0.05 || h < 50) continue
      // fields of other crops lie over the curve of the ground, each ploughed its own way
      const crest = (x: number) => { let y = floor; for (let k = 0; k < p.line.length; k += 2) if (Math.abs(p.line[k]! - x) < w * 0.03 + 4) y = Math.min(y, p.line[k + 1]!); return y }
      const plot = (u0: number, u1: number, a: number, b: number, lean: number) => { const up: number[] = [], lo: number[] = []; for (let k = 0; k <= 6; k++) { const u = lerp(u0, u1, k / 6), x = l0 + w * u, y0 = crest(x), s = lean * (k / 6 - 0.5); up.push(x, lerp(y0, floor, clamp(a + s, 0.05, 1))); lo.push(x + side * w * 0.025, lerp(y0, floor, clamp(b + s * 0.7, 0.05, 1))) } return wound(path([...up, ...reversed(path(lo))])) }
      const ripe = e.far(o.tint ? shade(c, 0.1) : e.role('ground'), d), green = e.far(o.tint ? shade(c, -0.055) : e.role('grass'), d), m = (u: number) => (side > 0 ? u : 1 - u), at = (u: number, v: number): [number, number] => [Math.min(m(u), m(v)), Math.max(m(u), m(v))], crop = { mat: Material.field, detail: 0.4 }
      e.fill({ ...crop, paths: w > 190 ? [plot(...at(0.1, 0.33), 0.42, 0.7, -side * 0.16), plot(...at(0.56, 0.8), 0.34, 0.56, side * 0.12)] : [plot(...at(0.24, 0.58), 0.36, 0.6, -side * 0.1)], color: mix(lit, ripe, 0.55 * t), flow: { mode: 'angle', at: [side * 0.12], force: 0.6 } })
      if (w > 190) e.fill({ ...crop, paths: [plot(...at(0.35, 0.54), 0.26, 0.48, -side * 0.08), plot(...at(0.4, 0.66), 0.62, 0.86, side * 0.06)], color: mix(lit, green, 0.5 * t), color2: mix(lit, ripe, 0.2 * t), grad: [p.x - side * w * 0.2, p.y, p.x + side * w * 0.3, floor], flow: { mode: 'angle', at: [-side * 0.5], force: 0.6 } })
      const n = Math.round(clamp(w / 60, 3, 8)), rnd = e.fork(Math.round(l0)), hedge = Array.from({ length: n }, (_, k) => { const u = 0.16 + (0.66 * (k + 0.6 * rnd())) / n, x = l0 + w * u, y = lerp(crest(x), floor, clamp(0.5 - side * 0.26 * (u - 0.5), 0, 1)), s = clamp(h * 0.055, 5, 13) * (0.7 + 0.6 * rnd()) * t; return blob(x, y, s * 1.4, s, rnd, 7) })
      e.fill({ paths: hedge, color: e.far(e.role('foliageDark'), d + 0.12), mat: Material.foliage, bulge: 0.6, detail: 0.6 })
    }
    for (const s of r.strokes) edge(e, i, { pts: s.closed ? r.line : s.pts, raw: s.closed ? undefined : s.raw }, Math.max(3.4, s.size * 0.8), s.neutral ? c : shade(e.tinted(s.color), -0.18))
  }
}

/* ------------------------------------------------------------------ water and roads */

/** A strip lying on the ground, by its two edges, point for point from the far end to the near one. */
export interface Track { left: Path; right: Path }

const shapeOf = (t: Track): Path => wound(path([...t.left, ...reversed(t.right)]))

/** A line resampled to n points and rounded: whatever runs or flows does not turn on its heel. */
function flowing(p: Path, n: number, rounds = 2): Path {
  let len = 0
  for (let i = 2; i < p.length; i += 2) len += Math.hypot(p[i]! - p[i - 2]!, p[i + 1]! - p[i - 1]!)
  const q = resample(p, Math.max(0.5, len / (n - 1))), m = q.length / 2, out = new Float32Array(n * 2)
  for (let i = 0; i < n; i++) { const t = (i / (n - 1)) * (m - 1), k = Math.min(m - 2, Math.floor(t)), f = t - k; out[i * 2] = lerp(q[k * 2]!, q[k * 2 + 2]!, f); out[i * 2 + 1] = lerp(q[k * 2 + 1]!, q[k * 2 + 3]!, f) }
  for (let r = 0; r < rounds; r++) { const w = out.slice(); for (let i = 2; i < (n - 1) * 2; i++) out[i] = (w[i - 2]! + 2 * w[i]! + w[i + 2]!) / 4 }
  return out
}

/** A single line seen lying down: `width(y)` across, thinner where it runs sideways, as flat things look from standing height. */
export function lying(line: Path, width: (y: number) => number, n = 18, rounds = 2): Track {
  const p = flowing(line[1]! > line[line.length - 1]! ? reversed(line) : line, n, rounds), left = new Float32Array(n * 2), right = new Float32Array(n * 2)
  for (let i = 0; i < n; i++) {
    const a = Math.max(0, i - 1) * 2, b = Math.min(n - 1, i + 1) * 2, dx = p[b]! - p[a]!, dy = p[b + 1]! - p[a + 1]!, l = Math.hypot(dx, dy) || 1, w = width(p[i * 2 + 1]!) / 2, ox = (dy / l) * w, oy = (-dx / l) * w * 0.5
    left[i * 2] = p[i * 2]! - ox; left[i * 2 + 1] = p[i * 2 + 1]! - oy; right[i * 2] = p[i * 2]! + ox; right[i * 2 + 1] = p[i * 2 + 1]! + oy
  }
  return { left, right }
}

/** Two long lines side by side are the banks of what runs between them. */
function between(ss: { pts: Path }[], n = 18): Track | null {
  const long = Math.max(...ss.map((s) => s.pts.length)), list = ss.filter((s) => s.pts.length > long * 0.42).slice(0, 5)
  let best: Track | null = null, far = 0
  for (let a = 0; a < list.length; a++) for (let b = a + 1; b < list.length; b++) {
    const down = (p: Path) => (p[1]! > p[p.length - 1]! ? reversed(p) : p), p = down(list[a]!.pts), q0 = list[b]!.pts, m = q0.length, l = p.length
    const q = Math.hypot(p[0]! - q0[0]!, p[1]! - q0[1]!) + Math.hypot(p[l - 2]! - q0[m - 2]!, p[l - 1]! - q0[m - 1]!) > Math.hypot(p[0]! - q0[m - 2]!, p[1]! - q0[m - 1]!) + Math.hypot(p[l - 2]! - q0[0]!, p[l - 1]! - q0[1]!) ? reversed(q0) : q0
    const u = flowing(p, n), v = flowing(q, n)
    let gap = 0, side = 0
    for (let i = 0; i < n; i++) { gap += Math.hypot(u[i * 2]! - v[i * 2]!, u[i * 2 + 1]! - v[i * 2 + 1]!); side += u[i * 2]! - v[i * 2]! - (u[i * 2 + 1]! - v[i * 2 + 1]!) * 0.3 }
    if (gap > far) { far = gap; best = side < 0 ? { left: u, right: v } : { left: v, right: u } }
  }
  return best
}

const fromBanks = (b: number[]): Track => { const n = b[0]! * 2, u = flowing(path(b.slice(1, 1 + n)), 18, 1), v = flowing(path(b.slice(1 + n)), 18, 1); return u[1]! > u[u.length - 1]! ? { left: reversed(u), right: reversed(v) } : { left: u, right: v } }

/** The two edges of a closed shape that is taller than it is wide, read off level by level. */
function edges(shape: Path, n = 16): Track | null {
  const b = box(shape), left: number[] = [], right: number[] = []
  if (b.h < b.w * 0.45) return null
  for (let k = 0; k < n; k++) { const y = b.y + b.h * lerp(0.01, 0.99, k / (n - 1)), s = span(shape, y); if (s) { left.push(s[0], y); right.push(s[1], y) } }
  return left.length > 6 ? { left: path(left), right: path(right) } : null
}

/** A road or a river goes on: out at the bottom of the board, and back until it is lost in the distance. */
function carried(e: Easel, t: Track, back = true): Track {
  const k = ease(0.05, 0.5, e.scene.imagination), n = t.left.length, H = e.ground.y, room = 800 - H
  if (k < 0.02 || room < 40) return t
  const end = (p: Path, at: number, to: number) => { const i = at ? n - 2 : 0, j = at ? n - 8 : 6; return [p[i]!, p[i + 1]!, (p[i]! - p[j]!) / to, (p[i + 1]! - p[j + 1]!) / to] as const }
  let left = [...t.left], right = [...t.right]
  const l = end(t.left, 1, 3), r = end(t.right, 1, 3), y = (l[1] + r[1]) / 2, w = Math.abs(r[0] - l[0])
  if (y > H + room * 0.34 && y < 806) {
    // it keeps its slant for a while and turns to face us, opening as it comes
    const slant = clamp((l[2] + r[2]) / Math.max(8, Math.abs(l[3] + r[3])), -1.1, 1.1)
    for (let q = 1; q <= 3; q++) { const f = q / 3, yy = lerp(y, y + (840 - y) * k, f), dx = slant * (yy - y) * (1 - 0.45 * f), grow = 1 + 0.75 * ((yy - y) / room); left.push((l[0] + r[0]) / 2 - (w / 2) * grow + dx, lerp(l[1], yy, clamp(f * 1.6))); right.push((l[0] + r[0]) / 2 + (w / 2) * grow + dx, lerp(r[1], yy, clamp(f * 1.6))) }
  }
  const a = end(t.left, 0, 3), b = end(t.right, 0, 3), top = (a[1] + b[1]) / 2, x = (a[0] + b[0]) / 2, w0 = Math.abs(b[0] - a[0]), goal = e.ground.at(clamp(x, 0, 1000)) + 1
  if (back && top > goal + 4 && top < H + room * 0.5) {
    const slant = clamp((a[2] + b[2]) / 2 / Math.max(6, Math.abs(a[3] + b[3]) / 2), -1.6, 1.6), up: number[][] = []
    for (let q = 3; q >= 1; q--) { const f = q / 3, yy = lerp(top, goal, f * k), dx = slant * (top - yy) + Math.sin(f * 3) * w0 * 0.35, thin = lerp(1, 0.12, f * k); up.push([x + dx - (w0 / 2) * thin, yy, x + dx + (w0 / 2) * thin, yy]) }
    left = [...up.flatMap((q) => [q[0]!, q[1]!]), ...left]; right = [...up.flatMap((q) => [q[2]!, q[3]!]), ...right]
  }
  return { left: curve(left, false, 2), right: curve(right, false, 2) }
}

/** A stripe inside a track, from u0 to u1 across it, along the part t0..t1, thinning away at both ends. */
function stripe(t: Track, u0: number, u1: number, t0 = 0, t1 = 1): Path {
  const n = t.left.length / 2, a = Math.floor(t0 * (n - 1)), b = Math.ceil(t1 * (n - 1)), up: number[] = [], lo: number[] = [], m = (u0 + u1) / 2
  for (let i = a; i <= b; i++) { const v = b > a ? (i - a) / (b - a) : 0, k = Math.min(1, 5 * v + (t0 > 0 ? 0 : 1), 5 * (1 - v) + (t1 < 1 ? 0 : 1)), at = (u: number, q: number) => lerp(t.left[i * 2 + q]!, t.right[i * 2 + q]!, u); up.push(at(lerp(m, u0, k), 0), at(lerp(m, u0, k), 1)); lo.push(at(lerp(m, u1, k), 0), at(lerp(m, u1, k), 1)) }
  return wound(path([...up, ...reversed(path(lo))]))
}

/** The same strip, a little wider: the verge of a road, the bank of a river. */
function wider(e: Easel, t: Track, by: number, dx = 0): Path {
  const H = e.ground.y, k = (y: number) => clamp((y - H) / (800 - H), 0.08, 1)
  return shapeOf({ left: t.left.map((v, i) => (i % 2 ? v : v - (by - dx) * k(t.left[i + 1]!))) as Path, right: t.right.map((v, i) => (i % 2 ? v : v + (by + dx) * k(t.right[i + 1]!))) as Path })
}

/** `bed` is the pond these waves lie in when another of them paints it, `threads` the lines that show how a stream runs. */
export type WaterShape = { how: 'pool' | 'pond' | 'river' | 'waves' | 'none'; shape: Path | null; track?: Track; bed?: Box; threads?: Path[] }

/** Flat rings lying on water are lily pads, and what sits on them is their blossom. */
function lilies(e: Easel, o: SceneObject): { pads: CleanStroke[]; blooms: CleanStroke[] } {
  const all = strokesOf(e, o), b = o.box, mid = (s: CleanStroke, q: CleanStroke) => { const x = s.box.x + s.box.w / 2, y = s.box.y + s.box.h / 2; return x > q.box.x && x < q.box.x + q.box.w && y > q.box.y - q.box.h * 0.8 - 10 && y < q.box.y + q.box.h }
  const wavy = all.some((s) => s.role === 'wave' || (!s.closed && s.box.w > b.w * 0.5))
  const rings = all.filter((s) => s.role === 'lily' || s.role === 'pad' || (wavy && s.closed && s.box.w > 14 && s.box.w < Math.min(200, b.w * 0.5) && s.box.h < s.box.w * 0.95)), pads = rings.filter((s) => s.role === 'lily' || s.role === 'pad' || !rings.some((q) => q !== s && q.box.w > s.box.w * 1.25 && mid(s, q)))
  return { pads, blooms: all.filter((s) => !pads.includes(s) && (s.role === 'blossom' || s.role === 'flower' || (s.role !== 'wave' && s.box.w < 80 && pads.some((q) => mid(s, q))))) }
}

/** Several long lines running down the board side by side are the threads of a stream: its banks are the outermost of them, level by level. */
function streaming(e: Easel, o: SceneObject): { track: Track; threads: Path[] } | null {
  const b = o.box, all = strokesOf(e, o)
  // two lines alone are banks already, unless they are known to be waves
  if (all.length < (all.every((s) => s.role === 'wave') ? 2 : 3) || b.h < Math.max(130, b.w * 0.8) || !all.every((s) => !s.closed && s.box.h > Math.max(b.h * 0.3, s.box.w * 0.8))) return null
  const n = 14, rows = Array.from({ length: n }, (_, k) => {
    const y = b.y + b.h * lerp(0.02, 0.98, k / (n - 1)), xs: number[] = []
    for (const s of all) for (let q = 2, p = s.pts; q < p.length; q += 2) if (p[q - 1]! > y !== p[q + 1]! > y) xs.push(lerp(p[q - 2]!, p[q]!, (y - p[q - 1]!) / (p[q + 1]! - p[q - 1]!)))
    return { y, a: Math.min(...xs), z: Math.max(...xs) }
  }).filter((r) => r.a <= r.z), m = rows.length
  if (m < 6) return null
  const bank = (pick: (r: (typeof rows)[number]) => number, out: (...v: number[]) => number, by: number) => {
    let v = rows.map((_, k) => out(...rows.slice(Math.max(0, k - 1), k + 2).map(pick)) + by * lerp(0.4, 1, k / (m - 1)))
    for (let t = 0; t < 2; t++) v = v.map((x, k) => (v[Math.max(0, k - 1)]! + 2 * x + v[Math.min(m - 1, k + 1)]!) / 4)
    return v
  }
  // whoever draws one as wide up there as down here still means it to come from far away
  const l = bank((r) => r.a, Math.min, -16), r = bank((q) => q.z, Math.max, 16), wide = (k: number) => r[k]! - l[k]!, tip = Math.min(1, (0.4 * Math.max(...l.map((_, k) => wide(k)))) / wide(0))
  const squeeze = (x: number, y: number) => { const f = clamp((y - rows[0]!.y) / (rows[m - 1]!.y - rows[0]!.y)), at = f * (m - 1), k = Math.min(m - 2, Math.floor(at)), mid = lerp((l[k]! + r[k]!) / 2, (l[k + 1]! + r[k + 1]!) / 2, at - k); return mid + (x - mid) * lerp(tip, 1, ease(0, 0.8, f)) }
  return { track: { left: path(l.flatMap((x, k) => [squeeze(x, rows[k]!.y), rows[k]!.y])), right: path(r.flatMap((x, k) => [squeeze(x, rows[k]!.y), rows[k]!.y])) }, threads: all.map((s) => resample(s.pts, 14).map((v, q, p) => (q % 2 ? v : squeeze(v, p[q + 1]!)))) }
}

/** Only waves, and lilies among them: no banks were drawn. */
function unbanked(e: Easel, o: SceneObject): boolean {
  if (o.kind !== 'water' || o.parts.banks || o.box.y + o.box.h < e.ground.y - 20) return false
  const { pads, blooms } = lilies(e, o), rest = strokesOf(e, o).filter((s) => !pads.includes(s) && !blooms.includes(s))
  return rest.length > 0 && rest.every((s) => s.role === 'wave') && !streaming(e, o)
}

/** All the water in a picture, with what every piece of it wants to know of the others: what was coloured in and how broadly, and whether it lies there without banks. */
const waters = once((e) => e.scene.objects.filter((o) => o.kind === 'water').map((o) => {
  const paint = strokesOf(e, o).filter(inked)
  return { o, z: o.z, box: o.box, paint, pad: Math.max(...paint.map((s) => (s.thin ? 4 : s.size * 0.5))), first: Math.min(...o.strokes), loose: unbanked(e, o) }
}))
type Water = ReturnType<typeof waters>[number]
/** The one of them that paints for all: the lowest, and of these the one drawn first. */
const leads = (group: Water[]) => group.reduce((m, q) => (q.z < m.z || (q.z === m.z && q.first < m.first) ? q : m))
/** Lines that lie as snow on a mountain, whatever they were taken for. */
const snowLines = once((e) => new Set(e.scene.objects.filter((m) => m.kind === 'mountain' || m.kind === 'hill').map((m) => snowOn(e, m))))

/**
 * Waves on dry land are given a pond to lie in: one for all that were drawn near each other, painted by the first of
 * them. Under a bridge it comes from behind the arch and widens toward our feet.
 */
function pondOf(e: Easel, o: SceneObject): WaterShape | null {
  const me = waters(e).find((q) => q.o === o)
  if (!me?.loose) return null
  const group = waters(e).filter((q) => q === me || (q.loose && Math.max(q.box.y - o.box.y - o.box.h, o.box.y - q.box.y - q.box.h) < 130))
  const mine = leads(group) === me, pond = (shape: Path): WaterShape => (mine ? { how: 'pond', shape, bed: box(shape) } : { how: 'waves', shape: null, bed: box(shape) })
  const x0 = Math.min(...group.map((q) => q.box.x)), y0 = Math.min(...group.map((q) => q.box.y)), x1 = Math.max(...group.map((q) => q.box.x + q.box.w)), y1 = Math.max(...group.map((q) => q.box.y + q.box.h)), n = noise(Math.round(o.box.x * 3 + o.box.y)), H = e.ground.y
  const bridge = e.scene.objects.find((q) => q.kind === 'bridge' && q.box.x < x1 && q.box.x + q.box.w > x0 && q.box.y < y0 && y0 - q.box.y - q.box.h < 220 && q.box.y + q.box.h > H - 10)
  if (bridge) {
    const B = bridge.box, f = B.y + B.h, cx = B.x + B.w / 2, top = clamp(f - Math.max(24, B.h * 0.32), H + 8, Math.max(H + 8, y0 - 24)), l = Math.min(B.x + B.w * 0.02, x0 - 34), r = Math.max(B.x + B.w * 0.98, x1 + 34), low = y1 + clamp((y1 - y0) * 0.3, 30, 60), foot = low > 735 ? 846 : low, m = Math.max((y0 + y1) / 2, f + 40)
    // when it reaches the lower edge of the board it does not close there: it widens to our feet, one bank farther than the other
    const open = ease(690, 790, low), far = n(7) < 0 ? 1.5 : 0.6, R = (u: number, by: number) => lerp(lerp(cx, r, u), r + by * far, open), L = (u: number, by: number) => lerp(lerp(cx, l, u), l - by * (2.1 - far), open), y = (u: number) => lerp(m, foot, u)
    return pond(wound(curve([cx - B.w * 0.27, top + 5 * n(1), cx, top - 4, cx + B.w * 0.25, top + 6 * n(2), B.x + B.w * 0.9, f - 2, lerp(B.x + B.w * 0.96, r, 0.6), lerp(f, m, 0.5), r, m, R(0.84, 58), y(0.72), R(0.4, 170), foot + 8 * open, cx - 30, foot + 6, L(0.5, 170), foot - 4 + 12 * open, L(0.86, 58), y(0.7), l, m - 6, lerp(B.x + B.w * 0.04, l, 0.6), lerp(f, m, 0.46), B.x + B.w * 0.09, f - 2], true, 3)))
  }
  if (group.length < 2 && x1 - x0 > 880) return null
  // wide and low, with an uneven shore, and large enough for all of them
  const roof = Math.max(H + 9, y0 - 14), low = Math.max(roof + 30, y1 + 18), ry = (low - roof) * 0.53, rx = Math.max(46, (x1 - x0) * 0.62 + 34, ry / 0.46), p: number[] = []
  for (let k = 0; k < 16; k++) { const a = (k / 16) * Math.PI * 2, r = 0.86 + 0.28 * n(k * 0.9); p.push((x0 + x1) / 2 + Math.cos(a) * rx * r, Math.max(H + 6, (roof + low) / 2 + Math.sin(a) * ry * r)) }
  return pond(curve(p, true, 3))
}

/** Leaves lying flat on the water with a notch to their stalk, and flowers standing open on some of them. */
function floating(e: Easel, o: SceneObject, shape: Path, c: RGB) {
  const { pads, blooms } = lilies(e, o), im = e.scene.imagination, all = e.scene.objects.filter((q) => q.kind === 'water'), bridge = e.scene.objects.some((q) => q.kind === 'bridge'), b = box(shape), side = lee(e)
  if (!pads.length && !bridge) return
  type Leaf = { p: Path; x: number; y: number; w: number; h: number }
  const leaves: Leaf[] = pads.map((s) => ({ p: wound(s.pts), x: s.box.x + s.box.w / 2, y: s.box.y + s.box.h / 2, w: s.box.w, h: s.box.h })), cups: { x: number; y: number; w: number; tint: RGB | null }[] = blooms.map((s) => ({ x: s.box.x + s.box.w / 2, y: s.box.y + s.box.h, w: Math.max(s.box.w, s.box.h, 14), tint: s.neutral ? null : e.tinted(s.color) }))
  // more of them drift together where some were drawn, or in two places under a bridge
  const grown = ease(0.3, 0.9, im), others = all.flatMap((q) => (q === o ? [] : lilies(e, q).pads)), beds = leaves.length ? leaves.map((q) => ({ x: q.x, y: q.y, w: q.w })) : others.length ? [] : [[0.2, 0.62], [0.73, 0.5], [0.6, 0.86]].map(([u, v]) => ({ x: b.x + b.w * u!, y: lerp(b.y, Math.min(b.y + b.h, 790), v!), w: b.w * 0.075 }))
  if (grown > 0.04) beds.forEach((q, n) => {
    const r = e.fork(40 + n)
    for (let k = 0; k < 6; k++) {
      const a = r() * 6.28, d = q.w * (0.75 + 0.8 * r()), x = q.x + Math.cos(a) * d * 1.35, y = q.y + Math.sin(a) * d * 0.42, near = 0.55 + 0.6 * clamp((y - b.y) / Math.max(60, b.h)), w = q.w * (0.3 + 0.38 * r()) * near * grown, h = w * 0.36, flower = r() < 0.3
      if (w < 7 || !inside(shape, x - w, y) || !inside(shape, x + w, y) || leaves.some((l) => Math.abs(l.x - x) < (l.w + w) * 0.5 && Math.abs(l.y - y) < (l.h + h) * 0.55)) continue
      leaves.push({ p: ellipse(x, y, w / 2, h / 2, 0.06 * (r() - 0.5), 16), x, y, w, h })
      if (flower && im > 0.5 && w > 16) cups.push({ x, y: y + h * 0.05, w: w * 0.44, tint: null })
    }
  })
  if (!leaves.length) return
  const leaf = mix(e.role('foliage'), e.role('foliageLight'), 0.4), flat = { mat: Material.foliage, detail: 0.85, flow: { mode: 'angle' as const, at: [0] as [number], force: 0.7 } }
  e.fill({ paths: leaves.map((q) => q.p.map((v, k) => (k % 2 ? v + clamp(q.h * 0.14, 1.5, 5) : v)) as Path), color: mix(e.role('waterDeep'), c, 0.25), mat: Material.water, detail: 0.7, flow: flat.flow })
  e.fill({ ...flat, paths: leaves.map((q) => q.p), color: leaf, color2: mix(leaf, e.role('foliageDark'), 0.4), grad: [0, b.y, 0, Math.min(800, b.y + b.h)] })
  const big = leaves.filter((q) => q.w > 24)
  if (big.length) {
    e.fill({ ...flat, paths: big.map((q) => ellipse(q.x + side * q.w * -0.12, q.y - q.h * 0.14, q.w * 0.3, q.h * 0.2, 0, 14)), color: mix(leaf, mix(e.role('foliageLight'), e.role('waterLight'), 0.45), 0.6) })
    e.fill({ paths: big.map((q) => wound(path([q.x + side * q.w * 0.06, q.y + q.h * 0.04, q.x + side * q.w * 0.54, q.y + q.h * 0.2, q.x + side * q.w * 0.4, q.y + q.h * 0.48]))), color: mix(c, e.role('waterDeep'), 0.4), mat: Material.water, detail: 0.85, flow: flat.flow })
  }
  if (!cups.length) return
  const cup = (q: (typeof cups)[number], turns: number[], len: number, half: number) => turns.map((a) => leafShape(q.x + Math.cos(a) * q.w * 0.06, q.y, q.x + Math.cos(a) * q.w * len, q.y + Math.sin(a) * q.w * len * 0.86, half, 0.06)), pink = (t: RGB | null) => t ?? mix(e.role('cloud'), e.role('petalAlt'), 0.34)
  const open = { mat: Material.foliage, bulge: 0.4, detail: 0.95, flow: { mode: 'angle' as const, at: [-Math.PI / 2] as [number] } }, tone = pink(cups.find((q) => q.tint)?.tint ?? null)
  e.fill({ ...open, paths: cups.flatMap((q) => cup(q, [-2.95, -2.35, -0.8, -0.2], 0.66, 0.5)), color: shade(tone, -0.05) })
  e.fill({ ...open, paths: cups.flatMap((q) => cup(q, [-2.0, -1.57, -1.14], 0.64, 0.48)), color: mix(tone, e.role('cloud'), 0.5) })
  const hearts = cups.filter((q) => q.w > 15)
  if (hearts.length) e.fill({ paths: hearts.map((q) => ellipse(q.x, q.y - q.w * 0.12, q.w * 0.13, q.w * 0.09, 0, 10)), color: e.role('pollen'), mat: Material.foliage, detail: 1 })
}

/** Coloured in, not drawn round: a broad brush, or a pencil going to and fro. */
const inked = (s: CleanStroke) => !s.closed && (!s.thin || s.pts.length * 3 > (s.box.w + s.box.h) * 3.4)

/**
 * The lake such colouring means. What counts is how far it reaches: its far shore lies almost level, as shores do, with
 * low tongues of land where the paint sank. Wide water runs on past the frame; water that comes close to the lower edge
 * of the board runs out under our feet and leaves one corner of the near bank to stand on. All of this comes by degrees,
 * for the lake grows while it is being coloured in.
 */
function laid(e: Easel, strokes: CleanStroke[]): Path {
  const n = 34, im = e.scene.imagination, reach = (s: CleanStroke) => (s.thin ? 4 : s.size * 0.5)
  const x0 = Math.min(...strokes.map((s) => s.box.x - reach(s))), x1 = Math.max(...strokes.map((s) => s.box.x + s.box.w + reach(s))), step = (x1 - x0) / (n - 1)
  const seen = [new Array<number>(n).fill(Infinity), new Array<number>(n).fill(-Infinity)] as const
  for (const s of strokes) {
    const p = s.pts, r = reach(s)
    for (let q = 0; q < p.length; q += 2) {
      const a = Math.max(0, q - 2), k1 = Math.min(n - 1, Math.ceil((Math.max(p[a]!, p[q]!) + r - x0) / step)), t = Math.min(p[a + 1]!, p[q + 1]!) - r, b = Math.max(p[a + 1]!, p[q + 1]!) + r
      for (let k = Math.max(0, Math.floor((Math.min(p[a]!, p[q]!) - r - x0) / step)); k <= k1; k++) { if (t < seen[0][k]!) seen[0][k] = t; if (b > seen[1][k]!) seen[1][k] = b }
    }
  }
  // the outermost of what lies near, then a calm line through it
  const shore = (v: readonly number[], pick: (...q: number[]) => number) => {
    let q = v.map((_, k) => pick(...v.slice(Math.max(0, k - 4), k + 5)))
    for (let t = 0; t < 2; t++) q = q.map((_, k) => { const w = q.slice(Math.max(0, k - 3), k + 4); return w.reduce((m, z) => m + z, 0) / w.length })
    const m = q.reduce((a, z) => a + z, 0) / n, level = lerp(0.25, 0.62, ease(0, 0.5, im))
    return q.map((z) => lerp(z, m, level))
  }
  const H = e.ground.y, land = noise(Math.round(strokes[0]!.raw[0]! + strokes[0]!.raw[1]! * 3)), far = shore(seen[0], Math.min), near = shore(seen[1], Math.max), high = far.reduce((m, y) => m + y, 0) / n, tall = Math.max(...near) - high
  // how much of it runs out of the picture: to the left, to the right, below
  const run = ease(0.05, 0.45, im) * ease(460, 680, x1 - x0), wl = run * (1 - ease(110, 240, x0)), wr = run * ease(760, 890, x1), deep = run * ease(630, 730, Math.max(...near))
  const L = lerp(x0, -30, wl), R = lerp(x1, 1030, wr), corner = land(1) < 0, rise = Math.min(130, (846 - high) * 0.42), sway = clamp((high - H) * 0.07, 2, 9) + Math.min(5, tall * 0.03), a: number[] = [], z: number[] = []
  for (let q = 0; q < n; q++) {
    const u = q / (n - 1), x = lerp(L, R, u), end = Math.min(lerp(Math.min(1, u / 0.36), 1, wl), lerp(Math.min(1, (1 - u) / 0.36), 1, wr)), round = Math.sqrt(1 - (1 - end) ** 2), bank = corner ? x / 1000 : 1 - x / 1000
    const top = Math.max(H + 7, far[q]! + sway * (land(x * 0.011 + 5) + 0.45 * land(x * 0.034 + 9))), foot = near[q]! + tall * 0.09 * land(x * 0.013 + 30)
    const low = Math.max(lerp(foot, 846 - rise * (1 - ease(-0.05, 0.44, bank)), deep), top + Math.max(12, (x1 - x0) * 0.045)), mid = lerp(top, low, 0.46)
    a.push(x, lerp(mid, top, round)); z.push(x, lerp(mid, low, round))
  }
  return wound(curve([...a, ...reversed(path(z))], true, 2))
}

/** What kind of water these strokes mean. */
export function waterShape(e: Easel, o: SceneObject): WaterShape {
  const all = strokesOf(e, o), b = o.box, open = all.filter((s) => !s.closed && s.pts.length > 8), river = (t: Track): WaterShape => { const c = carried(e, t); return { how: 'river', shape: shapeOf(c), track: c } }
  // no water hangs in the sky: what was drawn up there keeps its line
  if (e.scene.mood !== 'still' && b.y + b.h < e.ground.y - 20) return { how: 'waves', shape: null }
  if (o.parts.banks && o.parts.banks[0]! >= 2) return river(fromBanks(o.parts.banks))
  if (e.scene.mood === 'seascape' && (!o.outline || b.w > 560)) return { how: 'waves', shape: null }
  const pond = e.scene.mood === 'landscape' ? pondOf(e, o) : null, stream = pond ? null : streaming(e, o)
  if (pond) return pond
  if (stream && !all.some(inked)) return { ...river(stream.track), threads: stream.threads }
  const full = all.filter(inked)
  if (full.length && b.h < b.w * 0.9 && Math.max(...full.map((s) => s.box.x + s.box.w)) - Math.min(...full.map((s) => s.box.x)) > Math.max(24, b.w * 0.55)) {
    // bands of paint laid close together are one lake, painted by the first of them
    const me = waters(e).find((q) => q.o === o)
    if (!me) return { how: 'pool', shape: laid(e, full) }
    const flock = waters(e).filter((q) => q === me || (q.paint.length > 0 && q.box.x < b.x + b.w && q.box.x + q.box.w > b.x && Math.max(q.box.y - b.y - b.h, b.y - q.box.y - q.box.h) < q.pad + me.pad + 50))
    if (leads(flock) !== me) return { how: 'none', shape: null }
    return { how: 'pool', shape: laid(e, flock.flatMap((q) => q.paint)) }
  }
  if (o.outline && (open.length < 2 || all.some((s) => same(o, s)))) { const t = b.h > b.w * 1.15 ? edges(wound(o.outline)) : null; return t ? { how: 'river', shape: wound(o.outline), track: t } : { how: 'pool', shape: wound(o.outline) } }
  const scribbled = open.reduce((n, s) => n + s.pts.length * 3, 0) > (b.w + b.h) * 3.4
  if (open.length >= 2 && !scribbled) {
    const t = between(open)
    if (t && Math.abs(area(shapeOf(t))) > (b.w + b.h) * 9) {
      if (b.h > b.w * 0.5) return river(t)
      // it crosses the board from side to side; ends that stop short of the frame are carried out to it, others close softly
      const flip = t.left[0]! + t.right[0]! > t.left[t.left.length - 2]! + t.right[t.right.length - 2]!, u = flip ? { left: reversed(t.left), right: reversed(t.right) } : t, k = ease(0.05, 0.5, e.scene.imagination)
      const tip = (i: number, dir: number) => { const x = (u.left[i]! + u.right[i]!) / 2, y = (u.left[i + 1]! + u.right[i + 1]!) / 2, gap = dir < 0 ? x : 1000 - x; return gap < 190 ? { x: x + dir * (gap + 30) * k, y, k: 0.9 } : { x: x + dir * Math.abs(u.left[i + 1]! - u.right[i + 1]!) * 0.5, y, k: 0.12 } }
      const a = tip(0, -1), z = tip(u.left.length - 2, 1), hw = (i: number) => (u.left[i + 1]! - u.right[i + 1]!) / 2
      const L = curve([a.x, a.y + hw(0) * a.k, ...u.left, z.x, z.y + hw(u.left.length - 2) * z.k], false, 2), R = curve([a.x, a.y - hw(0) * a.k, ...u.right, z.x, z.y - hw(u.left.length - 2) * z.k], false, 2)
      return { how: 'pool', shape: shapeOf({ left: L, right: R }) }
    }
  }
  if (scribbled) { const round = hull(all.map((s) => s.pts), 26), t = b.h > b.w * 0.8 ? edges(round) : null; return t ? river(t) : { how: 'pool', shape: b.w > 640 ? laid(e, open) : round } }
  if (open.length && b.w > 620 && b.h < b.w * 0.3) return { how: 'pool', shape: laid(e, open) }
  const main = [...open].sort((p, q) => q.pts.length - p.pts.length)[0]
  const wavy = all.every((s) => s.role === 'wave')
  if (main && !wavy && b.h > b.w * 0.3) return river(lying(main.pts, (y) => 175 * lerp(0.05, 1, clamp((y - e.ground.y) / (800 - e.ground.y)) ** 1.1)))
  // lines that say nothing of banks still need something to lie in
  const n = noise(Math.round(b.x * 3 + b.y)), rx = Math.max(46, b.w * 0.62 + 34), ry = clamp(b.h * 0.55 + 16, 15, rx * 0.34), p: number[] = []
  for (let k = 0; k < 16; k++) { const a = (k / 16) * Math.PI * 2, r = 0.84 + 0.3 * n(k * 0.9); p.push(b.x + b.w / 2 + Math.cos(a) * rx * r, b.y + b.h * 0.52 + 4 + Math.sin(a) * ry * r) }
  return { how: 'pool', shape: curve(p, true, 3) }
}

/** Still or running water lying in the land: banks, the sky in it, dark under the far bank, ripples, reeds. */
function pool(e: Easel, shape: Path, c: RGB, track?: Track, gloom = 36) {
  const b = box(shape), im = e.scene.imagination, y = b.y + b.h / 2, g = e.land(y), low = e.behind(e.ground.y - 30), rim = clamp(b.h * 0.05, 3, 9), near = e.wet.near ? mix(c, e.role('waterDeep'), 0.5) : shade(c, -0.05)
  const shift = (dy: number) => shape.map((v, k) => (k % 2 ? v + dy : v)) as Path, sand = mix(g, e.role('sand'), 0.5), turf = mix(g, e.role('foliageDark'), 0.5)
  if (track) {
    e.fill({ paths: [wider(e, track, 17, lee(e) * 5)], color: turf, mat: Material.foliage, detail: 0.6, flow: { mode: 'contour', force: 0.8 } })
    e.fill({ paths: [wider(e, track, 7, lee(e) * -2)], color: sand, mat: Material.ground, detail: 0.6, flow: { mode: 'contour', force: 0.8 } })
  } else {
    e.fill({ paths: [shift(rim * 0.9)], color: sand, mat: Material.ground, detail: 0.6, flow: { mode: 'contour', force: 0.8 } })
    e.fill({ paths: [shift(-rim)], color: turf, mat: Material.foliage, detail: 0.6, flow: { mode: 'contour', force: 0.8 } })
  }
  e.fill({ paths: [shape], color: mix(c, low, 0.5), color2: near, grad: [0, b.y, 0, Math.min(800, b.y + b.h)], mat: Material.water, detail: 0.35, flow: track ? { mode: 'contour', force: 0.85 } : { mode: 'angle', at: [0], force: 0.9 } })
  if (b.w < 60 && b.h < 60) return
  const n = noise(Math.round(b.x) + 5), lap = ease(0.05, 0.5, im), glints: Path[] = [], darks: Path[] = []
  if (track) {
    // the current: long threads that follow the banks
    if (lap > 0.05) for (let k = 0; k < 9; k++) { const u = 0.1 + 0.8 * e.rnd(), a = 0.08 + 0.72 * ((k + e.rnd()) / 9), l = 0.14 + 0.18 * e.rnd(), w = (0.022 + 0.03 * e.rnd()) * lap; (k % 3 ? glints : darks).push(stripe(track, u - w, u + w, a, Math.min(0.99, a + l))) }
  } else {
    if (lap > 0.05) {
      const deep = Math.min(gloom, b.h * 0.19), bank = cut(shape, (x) => b.y + deep * (0.7 + 0.6 * n(x * 0.03)) * lap, -1)
      if (bank.length > 8) e.fill({ paths: [bank], color: mix(c, e.role('foliageDark'), 0.5), color2: mix(c, low, 0.2), grad: [0, b.y, 0, b.y + deep * 1.45], mat: Material.water, detail: 0.45, flow: { mode: 'angle', at: [Math.PI / 2], force: 0.5 } })
    }
    const many = Math.round(clamp((b.w * b.h) / 5200, 3, 9)), grow = ease(0.1, 0.7, im)
    for (let k = 0; k < many * 2; k++) {
      const t = 0.22 + 0.72 * ((k + e.rnd()) / (many * 2)), yy = b.y + b.h * t, s = span(shape, yy)
      const size = e.rnd(), at = e.rnd()
      if (!s || s[1] - s[0] < 30 || grow < 0.04) continue
      const w = Math.min((s[1] - s[0]) * 0.42, (26 + 90 * t) * (0.6 + 0.7 * size)) * grow, x = lerp(s[0] + w * 0.6, s[1] - w * 0.6, at)
      ;(k % 2 ? darks : glints).push(lens(x, yy, w, clamp(b.h * 0.03 * (0.5 + t), 2.2, 8), 1))
    }
  }
  const run = track ? { mode: 'contour' as const, force: 0.9 } : { mode: 'angle' as const, at: [0] as [number] }
  if (darks.length) e.fill({ paths: darks, color: mix(shade(c, -0.09), e.role('waterDeep'), 0.3), mat: Material.water, detail: 0.7, flow: run })
  if (glints.length) e.fill({ paths: glints, color: mix(e.role('waterLight'), c, track ? 0.4 : 0.2), mat: Material.water, detail: 0.75, flow: run })
}

/** Reeds on the near bank, painted after the reflections. */
export function reeds(e: Easel, shape: Path) {
  const b = box(shape), t = ease(0.5, 0.95, e.scene.imagination)
  if (t < 0.05 || b.w < 150 || b.h < 34) return
  const side = e.rnd() < 0.5 ? 0.17 : 0.8, dark: Path[] = [], lit: Path[] = []
  for (const [u, k] of [[side, 1], [side + 0.09, 0.7]] as const) {
    let x = b.x + b.w * u, y = b.y + b.h * 0.6
    for (let q = 0; q < shape.length; q += 2) if (Math.abs(shape[q]! - x) < b.w * 0.03) y = Math.max(y, shape[q + 1]!)
    if (y > 806) continue
    // beside a steep bank they would stand in the water
    const s = span(shape, y - 3), l = s ? x - s[0] : 0, r = s ? s[1] - x : 0
    if (s && Math.min(l, r) > b.w * 0.05) x = l < r ? s[0] - 3 : s[1] + 3
    const h = clamp(b.h * 0.42, 22, 74) * t * k
    dark.push(...tuft(x, y + 3, h * 0.9, h, 7, e.rnd, 4.5)); lit.push(...tuft(x + 4, y + 4, h * 0.7, h * 0.8, 4, e.rnd, 3.6))
  }
  if (!dark.length) return
  const up = { mat: Material.foliage, detail: 0.9, flow: { mode: 'angle' as const, at: [-Math.PI / 2] as [number] } }
  e.fill({ ...up, paths: dark, color: mix(e.role('foliageDark'), e.role('grass'), 0.3) })
  e.fill({ ...up, paths: lit, color: mix(e.role('foliageLight'), e.role('grass'), 0.35) })
}

/** A wave as it lies on the water: nearly level, and no higher than its breadth allows, for the sea is seen from the shore. */
function swell(e: Easel, s: CleanStroke): { p: Path; high: (t: number) => number } {
  const p = resample(s.pts, 12), n = p.length >> 1, t = ease(0.05, 0.6, e.scene.imagination)
  let mx = 0, my = 0, xx = 0, xy = 0, amp = 0
  for (let k = 0; k < n; k++) { mx += p[k * 2]! / n; my += p[k * 2 + 1]! / n }
  for (let k = 0; k < n; k++) { const x = p[k * 2]! - mx; xx += x * x; xy += x * (p[k * 2 + 1]! - my) }
  const upright = s.box.w < s.box.h * 0.8, tilt = upright || !xx ? 0 : clamp(xy / xx, -0.7, 0.7), dev = new Float32Array(n)
  for (let k = 0; k < n; k++) { dev[k] = p[k * 2 + 1]! - my - tilt * (p[k * 2]! - mx); amp = Math.max(amp, Math.abs(dev[k]!)) }
  const most = clamp(s.box.w * 0.045, 6, 24) * lerp(0.45, 1, clamp((my - e.ground.y) / (800 - e.ground.y))), flat = !upright && amp > most ? lerp(1, most / amp, t) : 1
  for (let k = 0; k < n; k++) p[k * 2 + 1] = my + tilt * lerp(1, 0.35, t) * (p[k * 2]! - mx) + dev[k]! * flat
  return { p, high: (u) => clamp(0.5 - dev[Math.round(u * (n - 1))]! / (2 * amp || 1)) }
}

/** Waves drawn on a sea: each line becomes a crest with light on its back and shadow under it. */
function waves(e: Easel, o: SceneObject, i: number, c: RGB, but: CleanStroke[] = [], bed?: Box) {
  const lit: Path[] = [], dark: Path[] = [], H = e.ground.y, long = strokesOf(e, o).filter((s) => s.thin && !but.includes(s))
  // a scribble means the sea itself, not this many separate waves
  const scribbled = long.length <= 2 && long.reduce((n, s) => n + s.pts.length * 3, 0) > (o.box.w + o.box.h) * 2.6
  for (const s of long) {
    if (scribbled) continue
    if (s.pts.length < 8 || s.box.w + s.box.h < 36 || s.box.y + s.box.h < H - 30) { e.trace(o, i, c, (q) => q === s); continue }
    const { p, high } = swell(e, s)
    if (bed) {
      // whatever was drawn above its shore comes down into the water
      const b = box(p), dy = clamp(b.y, bed.y + bed.h * 0.16, Math.max(bed.y + bed.h * 0.16, bed.y + bed.h * 0.9 - b.h)) - b.y
      if (dy) for (let k = 1; k < p.length; k += 2) p[k] = p[k]! + dy
    }
    const w = clamp(((s.box.y - H) / (800 - H)) * 15 + 5, 5, 16)
    lit.push(ribbon(p, (t) => w * (0.3 + 0.75 * high(t)) * Math.min(1, 6 * t, 6 * (1 - t))))
    dark.push(ribbon(p.map((v, k) => (k % 2 ? v + w * 0.95 : v)), (t) => w * 1.6 * (0.3 + 0.7 * high(t)) * Math.min(1, 6 * t, 6 * (1 - t))))
  }
  if (dark.length) e.fill({ paths: dark, color: mix(e.role('waterDeep'), c, 0.35), mat: Material.water, detail: 0.7, flow: { mode: 'contour', force: 0.7 } })
  if (lit.length) e.fill({ paths: lit, color: mix(e.role('waterLight'), c, o.tint ? 0.4 : 0.1), mat: Material.water, detail: 0.8, flow: { mode: 'contour', force: 0.7 } })
}

export function water(e: Easel, o: SceneObject, i: number) {
  // the mountain under it has already used this line for its snow
  if (snowLines(e).has(e.scene.strokes[o.strokes[0]!]!)) return
  const c = paintOf(e, o, 'water'), w = waterShape(e, o)
  if (w.how === 'none') return waves(e, o, i, c, strokesOf(e, o).filter(inked))
  const { pads, blooms } = lilies(e, o), afloat = [...pads, ...blooms]
  if (w.how === 'waves' || !w.shape) {
    waves(e, o, i, c, afloat, w.bed)
    if (pads.length) floating(e, o, path([-20, e.ground.y, 1020, e.ground.y, 1020, 820, -20, 820]), c)
    return
  }
  // under a bridge the far bank is low, and so is its shadow on the water
  pool(e, w.shape, c, w.track, w.how === 'pond' && e.scene.objects.some((q) => q.kind === 'bridge') ? 15 : 36)
  if (w.how === 'river') {
    // the lines of a stream are its current: they come from far off and grow toward us
    const far = o.box.y, long = o.box.h || 1
    if (w.threads) e.fill({ paths: w.threads.map((p) => { const n = p.length - 1; return ribbon(p, (t) => { const k = Math.round((t * (n - 1)) / 2) * 2; return lerp(1.6, 7, clamp((p[Math.min(n, k + 1)]! - far) / long)) * Math.min(1, 6 * t, 6 * (1 - t)) }) }), color: mix(e.role('waterLight'), c, 0.5), mat: Material.water, detail: 0.75, flow: { mode: 'contour', force: 0.85 } })
    return
  }
  if (w.how === 'pond') { waves(e, o, i, c, afloat, w.bed); return floating(e, o, w.shape, c) }
  const marks = strokesOf(e, o).filter((s) => { const m = Math.floor(s.pts.length / 4) * 2; return s.thin && !same(o, s) && s.pts.length * 3 < (o.box.w + o.box.h) * 1.6 && inside(w.shape!, s.pts[m]!, s.pts[m + 1]!) })
  // lines drawn on the water are ripples
  if (marks.length) e.fill({ paths: marks.map((s) => ribbon(resample(s.pts, 14), (t) => 5.5 * Math.min(1, 5 * t, 5 * (1 - t)))), color: mix(e.role('waterLight'), c, 0.3), mat: Material.water, detail: 0.8, flow: { mode: 'contour' } })
}

/** A road lying on the land: worn ruts, a grown middle, grass leaning over its edges. */
export function road(e: Easel, t: Track, c: RGB) {
  const shape = shapeOf(t), b = box(shape), im = e.scene.imagination, y1 = Math.min(800, b.y + b.h), g = e.land((b.y + y1) / 2), H = e.ground.y, run = { mode: 'contour' as const, force: 0.95 }
  e.fill({ paths: [wider(e, t, 7, lee(e) * 6)], color: mix(g, e.role('foliageDark'), 0.34), mat: Material.field, detail: 0.5, flow: run })
  e.fill({ paths: [shape], color: mix(c, e.haze, 0.25), color2: shade(c, -0.015), grad: [0, b.y, 0, y1], mat: Material.ground, detail: 0.4, flow: run })
  const k = ease(0.25, 0.75, im)
  if (k < 0.05 || b.h < 50) return
  const dust = [0, b.y, 0, y1] as [number, number, number, number], worn = mix(c, mix(g, e.role('shadow'), 0.35), 0.34 * k)
  // the light side of the crown of the road, two ruts, and what grows between them
  e.fill({ paths: [stripe(t, lee(e) > 0 ? 0.05 : 0.84, lee(e) > 0 ? 0.16 : 0.95, 0.2)], color: mix(c, e.haze, 0.2), color2: shade(c, 0.05), grad: dust, mat: Material.ground, detail: 0.5, flow: run })
  e.fill({ paths: [stripe(t, 0.22, 0.34, 0.12), stripe(t, 0.67, 0.78, 0.12)], color: mix(c, e.haze, 0.3), color2: worn, grad: dust, mat: Material.ground, detail: 0.5, flow: run })
  e.fill({ paths: [stripe(t, 0.45, 0.545, 0.3, 0.62), stripe(t, 0.44, 0.56, 0.58, 0.98)], color: mix(c, e.haze, 0.3), color2: mix(c, e.role('grass'), 0.42 * k), grad: dust, mat: Material.field, detail: 0.6, flow: run })
  const verge: Path[] = [], n = t.left.length / 2
  for (let q = 0; q < 12; q++) { const j = Math.round(lerp(n * 0.35, n - 1, (q + e.rnd()) / 12)) * 2, p = q % 2 ? t.right : t.left, y = p[j + 1]!, d = clamp((y - H) / (800 - H), 0.1, 1); if (y < 806) verge.push(...tuft(p[j]!, y + 3, 26 * d, 30 * d * k, 3, e.rnd, 4 * d + 1.5)) }
  if (verge.length) e.fill({ paths: verge, color: mix(g, e.role('foliageDark'), 0.25), mat: Material.foliage, detail: 0.85, flow: { mode: 'angle', at: [-Math.PI / 2] } })
}

export function roadOf(e: Easel, o: SceneObject): Track | null {
  const all = strokesOf(e, o).filter((s) => s.pts.length > 6)
  if (o.parts.banks && o.parts.banks[0]! >= 2) return carried(e, fromBanks(o.parts.banks), false)
  if (o.outline) return edges(wound(o.outline))
  const t = all.length > 1 ? between(all) : null
  if (t && Math.abs(area(shapeOf(t))) > (o.box.w + o.box.h) * 5) return carried(e, t, false)
  const main = [...all].sort((a, b) => b.pts.length - a.pts.length)[0]
  return main ? carried(e, lying(main.pts, (y) => 170 * lerp(0.05, 1, clamp((y - e.ground.y) / (800 - e.ground.y)) ** 1.1))) : null
}

export function pathway(e: Easel, o: SceneObject, i: number) {
  const t = roadOf(e, o), c = paintOf(e, o, 'path', 'bank', 'outline')
  if (!t) return e.trace(o, i, c)
  // trodden earth is paler than the crayon it was drawn with
  road(e, t, o.tint ? mix(c, e.role('path'), 0.36) : c)
}

/* ------------------------------------------------------------------ trees */

/** The edge of a crown as leaves make it: lobes of every size along the line that was drawn, keeping its shape. */
export function leafy(p: Path, size: number, rnd: () => number, much = 1): Path {
  const q = around(wound(p), Math.max(2.5, size * 0.5)), n = q.length / 2, out = new Float32Array(n * 2)
  if (n < 12 || size < 0.8 || much < 0.01) return wound(p)
  for (let i = 0; i < n; ) {
    const m = Math.min(n - i, Math.max(4, Math.round(5 + 7 * rnd()))), h = size * (0.45 + 0.75 * rnd()) * much
    for (let j = 0; j < m; j++, i++) {
      const a = ((i - 1 + n) % n) * 2, b = ((i + 1) % n) * 2, dx = q[b]! - q[a]!, dy = q[b + 1]! - q[a + 1]!, l = Math.sqrt(dx * dx + dy * dy) || 1, up = h * Math.sqrt(1 - ((2 * (j + 0.5)) / m - 1) ** 2) - size * much * 0.42
      out[i * 2] = q[i * 2]! + (dy / l) * up; out[i * 2 + 1] = q[i * 2 + 1]! - (dx / l) * up
    }
  }
  return out
}

/** A head on a stalk drawn in one line: at what height the stalk begins, where it stands and how wide it is. */
function stalkOf(p: Path): { neck: number; x: number; w: number; foot: number } | null {
  const b = box(p), n = 26, rows = Array.from({ length: n }, (_, k) => span(p, b.y + b.h * (1 - (k + 0.6) / n)))
  let thin = Infinity
  for (let k = 1; k < 12; k++) { const s = rows[k]; if (s) thin = Math.min(thin, s[1] - s[0]) }
  if (!(thin < b.w * 0.6)) return null
  for (let k = 2; k < n - 2; k++) {
    const s = rows[k], t = rows[k + 1]
    if (s && t && s[1] - s[0] > thin * 1.75 + 5 && t[1] - t[0] > thin * 1.75 + 5) {
      const r = rows[Math.max(1, k >> 1)] ?? s
      return { neck: b.y + b.h * (1 - (k + 0.4) / n), x: (r[0] + r[1]) / 2, w: thin, foot: b.y + b.h }
    }
  }
  return null
}

interface Trunk { left: number[]; right: number[]; x: number; top: number; foot: number; w: number; limbs: number[][] }
interface Growth { crown: Path; cx: number; cy: number; rx: number; ry: number; trunk: Trunk | null; twigs: number[][]; rest: CleanStroke[] }

/** Sort the strokes of a tree into a crown, a trunk and branches, whatever order and however many lines they came in. */
function growth(e: Easel, o: SceneObject): Growth {
  const all = strokesOf(e, o), b = o.box, used = new Set<CleanStroke>(), im = e.scene.imagination
  let crownS = playing(e, o, 'crown', 'canopy', 'leaves', 'foliage'), trunkS = playing(e, o, 'trunk', 'stem')
  const main = all.find((s) => same(o, s))
  if (!crownS.length) {
    const rest = all.filter((s) => !trunkS.includes(s)), upper = rest.filter((s) => s.box.y + s.box.h < b.y + b.h * 0.86), big = main ?? [...(upper.length ? upper : rest)].sort((p, q) => q.box.w * q.box.h - p.box.w * p.box.h)[0]
    crownS = big ? [big, ...rest.filter((s) => s !== big && s.box.y + s.box.h * 0.6 < big.box.y + big.box.h && s.box.w > big.box.w * 0.3)] : []
    if (!trunkS.length) trunkS = rest.filter((s) => !crownS.includes(s) && s.box.y + s.box.h > b.y + b.h * 0.72 && s.box.h > b.h * 0.14)
  }
  crownS.forEach((s) => used.add(s)); trunkS.forEach((s) => used.add(s))
  let crown: Path | null = null, stalk: ReturnType<typeof stalkOf> = null
  const one = crownS.length === 1 ? crownS[0]! : null
  if (one) {
    const p = wound(one.pts), round = Math.PI * (one.box.w + one.box.h) * 0.5
    const scribble = p.length * 3 > round * 2.1 || area(p) < one.box.w * one.box.h * 0.36
    if (!trunkS.length && one.box.h > b.h * 0.8) stalk = stalkOf(p)
    if (stalk) crown = cut(p, () => stalk!.neck, -1)
    else crown = scribble ? hull([p], 34) : p
  } else if (crownS.length) crown = hull(crownS.map((s) => s.pts), 34)
  const g = o.parts.crown
  if (!crown || crown.length < 12) { const [x, y, rx, ry] = g ?? [b.x + b.w / 2, b.y + b.h * 0.34, b.w / 2, b.h * 0.34]; crown = ellipse(x!, y!, rx!, ry!, 0, 40) }
  crown = curve(resample(crown, clamp(Math.hypot(box(crown).w, box(crown).h) / 26, 6, 20), true), true, 2)
  const q = box(crown), cx = g?.[0] ?? q.x + q.w / 2, cy = g?.[1] ?? q.y + q.h / 2, rx = q.w / 2, ry = q.h / 2, t = o.parts.trunk
  /** does this line run through the crown, and not along its rim? */
  const within = (l: ArrayLike<number>) => { let n = 0; for (let k = 0; k < l.length; k += 2) if (inside(crown!, cx + (l[k]! - cx) * 1.2, cy + (l[k + 1]! - cy) * 1.2)) n++; return n > l.length * 0.36 }
  /** where the crown ends above x */
  const hem = (x: number) => { let y = -Infinity; for (let k = 0; k < crown!.length; k += 2) if (Math.abs(crown![k]! - x) < rx * 0.16 + 3) y = Math.max(y, crown![k + 1]!); return y > cy ? y : q.y + q.h * 0.92 }
  let left: number[] = [], right: number[] = [], x = t?.[0] ?? cx, top = t?.[1] ?? hem(cx), foot = t?.[2] ?? b.y + b.h, w = t?.[3] ?? clamp(rx * 0.24, 5, 60), any = true
  const limbs: number[][] = [], twigs: number[][] = []
  if (stalk) { x = stalk.x; top = stalk.neck; foot = stalk.foot; w = stalk.w }
  const src = trunkS.length ? trunkS.map((s) => s.pts) : stalk ? [one!.pts] : []
  if (src.length) {
    const y1 = trunkS.length ? Math.max(...trunkS.map((s) => s.box.y + s.box.h)) : stalk!.foot, mid = src.reduce((n, p) => n + p[p.length >> 2 << 1]!, 0) / src.length
    // what runs on inside the crown is a branch, not the trunk
    const neck = stalk ? stalk.neck : Math.min(Math.max(hem(mid) - 2, cy + ry * 0.3, Math.min(...trunkS.map((s) => s.box.y))), y1 - 8)
    if (trunkS.length) for (const p of src) { const inner: number[] = []; for (let k = 0; k < p.length; k += 4) if (p[k + 1]! < neck - ry * 0.12 && inside(crown, p[k]!, p[k + 1]!)) inner.push(p[k]!, p[k + 1]!); if (inner.length > 6 && box(path(inner)).h > ry * 0.3 && within(inner)) twigs.push(inner[1]! < inner[inner.length - 1]! ? [...reversed(path(inner))] : inner) }
    const lv = 7, rows: ([number, number] | null)[] = [], hands: number[] = []
    // one line that only goes down is a trunk without a width, however much it leans
    let climb = 0
    for (let k = 3, p = src[0]!; k < p.length; k += 2) if (p[k]! > neck) climb += Math.abs(p[k]! - p[k - 2]!)
    const lone = src.length === 1 && !stalk && climb < (y1 - neck) * 1.5
    for (let k = 0; k <= lv; k++) {
      const y = lerp(neck + 1, y1 - 1, k / lv), tol = Math.max(7, ((y1 - neck) / lv) * 0.5)
      let a = Infinity, z = -Infinity, many = 0
      for (const p of src) { let hit = 0; for (let j = 0; j < p.length; j += 2) if (Math.abs(p[j + 1]! - y) < tol) { hit = 1; if (p[j]! < a) a = p[j]!; if (p[j]! > z) z = p[j]! } many += hit }
      rows.push(a <= z ? [a, z] : null); hands.push(many)
    }
    const ok = rows.filter((r) => r !== null), wide = ok.map((r) => r[1] - r[0]).sort((m, n) => m - n), usual = wide[wide.length >> 1] ?? 0
    if (!lone && usual >= Math.max(5, rx * 0.09)) {
      rows.forEach((r, k) => { if (r && hands[k] === 1 && src.length > 1 && r[1] - r[0] < usual * 0.42) rows[k] = null })
      for (let k = lv - 1; k >= 0; k--) rows[k] ??= rows[k + 1]!
      for (let k = 1; k <= lv; k++) rows[k] ??= rows[k - 1]!
    }
    if (ok.length > 1) {
      if (!t) { top = neck; foot = y1; w = Math.max(usual, 4); x = ok.reduce((n, r) => n + (r[0] + r[1]) / 2, 0) / ok.length }
      // two lines that part as they go up are a fork: the trunk ends where they are closest, the rest are its arms
      let waist = 0
      rows.forEach((r, k) => { const v = rows[waist]; if (r && k < lv - 1 && (!v || r[1] - r[0] < v[1] - v[0])) waist = k })
      const r0 = rows[0], rw = rows[waist]
      if (!lone && r0 && rw && waist > 1 && r0[1] - r0[0] > (rw[1] - rw[0]) * 1.8 + 8) {
        const y = lerp(neck, y1, waist / lv), m = (rw[0] + rw[1]) / 2, half = Math.max(rw[1] - rw[0], 6) / 2
        for (const s of [0, 1] as const) limbs.push([m + (s ? half : -half) * 0.4, y + half, lerp(m, r0[s], 0.5), lerp(y, neck, 0.45), r0[s], neck, r0[s] + (r0[s] - m) * 0.35, neck - ry * 0.35])
        for (let k = 0; k < waist; k++) rows[k] = null
        if (!t) { top = y; w = Math.max(rw[1] - rw[0], 5) }
      }
      // a single line has no width of its own; a very wide pair narrows above its feet, as trunks do
      const thin = lone || usual < Math.max(5, rx * 0.09), half = clamp(rx * 0.12, 3.5, 26), slim = lerp(1, clamp((rx * 0.44) / Math.max(1, usual), 0.52, 1), ease(0.05, 0.6, im))
      rows.forEach((r, k) => {
        if (!r) return
        const u = k / lv, y = lerp(neck, y1, u), m = (r[0] + r[1]) / 2, h = thin ? half * (0.8 + 0.35 * u) : ((r[1] - r[0]) / 2) * lerp(slim, 1, clamp((u - 0.62) / 0.38) ** 2)
        left.push(m - h, y); right.push(m + h, y)
      })
      if (thin) {
        // it rises straight out of the ground and leans from there; its width is measured across it
        w = half * 2; left = []; right = []
        const mid = rows.flatMap((r, k) => (r ? [[(r[0] + r[1]) / 2, lerp(neck, y1, k / lv)] as const] : [])), a = mid[0]!, z = mid[mid.length - 1]!
        const line = mid.map(([mx, y]) => [lerp(mx, z[0] + (a[0] - z[0]) * clamp((z[1] - y) / Math.max(1, z[1] - a[1])) ** 1.45, 0.65 * im), y] as const)
        line.forEach(([mx, y], k) => {
          const p = line[Math.max(0, k - 1)]!, q = line[Math.min(line.length - 1, k + 1)]!, dx = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dx, dy) || 1, h = half * (0.8 + 0.35 * ((y - neck) / Math.max(1, y1 - neck)))
          left.push(mx - (dy / l) * h, y + (dx / l) * h); right.push(mx + (dy / l) * h, y - (dx / l) * h)
        })
      } else w *= slim
    }
  } else if (!t) {
    // only a crown: give it something to stand on, down to the land if that is near
    const k = ease(0.1, 0.4, im), H = e.ground.at(cx), want = q.y + q.h + ry * 0.75
    any = k > 0.05
    foot = q.y + q.h + (clamp(H + 10, q.y + q.h + ry * 0.3, Math.max(want, q.y + q.h + ry * 0.3)) - q.y - q.h) * k
    top = hem(cx)
  }
  if (left.length < 6) { const h = w / 2; left = [x - h * 0.8, top, x - h * 0.9, (top + foot) / 2, x - h * 1.15, foot]; right = [x + h * 0.8, top, x + h * 0.85, (top + foot) / 2, x + h * 1.2, foot] }
  const rest: CleanStroke[] = []
  for (const s of all) if (!used.has(s)) {
    const m = Math.floor(s.pts.length / 4) * 2
    // open lines inside the crown are branches
    if (s.role !== 'fruit' && !s.closed && s.thin && s.pts.length > 6 && inside(crown, s.pts[m]!, s.pts[m + 1]!) && Math.max(s.box.w, s.box.h) > ry * 0.3 && within(s.pts)) twigs.push([...(s.pts[1]! < s.pts[s.pts.length - 1]! ? reversed(s.pts) : s.pts)])
    else rest.push(s)
  }
  return { crown, cx, cy, rx, ry, trunk: any && foot > top + 2 ? { left, right, x, top, foot, w, limbs } : null, twigs, rest }
}

/** The shade of a tree: its trunk and its crown laid down on the grass, with spots of light where the crown is open. */
function lyingShade(e: Easel, x: number, foot: number, w: number, rx: number, ry: number, cy: number) {
  const tall = foot - cy + ry, [dx, dy] = e.falls(x, foot, tall), k = (foot - cy) / tall, mx = x + dx * k, my = foot + dy * k + 2, g = e.soil(clamp(mx, 0, 1000), my), im = e.scene.imagination, rnd = e.fork(1)
  const dark = mix(shade(g, -0.075), e.role('shadow'), 0.36 * (1 - 0.4 * e.storm) * (1 - 0.3 * e.scene.night)), flat = (ry * 0.17 + Math.abs(dy) * 0.3) * (1 - 0.35 * e.depth(foot)), wide = rx * 0.95 + Math.abs(dx) * 0.1, fan = { mat: Material.shadow, detail: 0.4, flow: { mode: 'angle' as const, at: [Math.atan2(dy, dx || 1)] as [number], force: 0.5 } }
  // seen from standing height a shadow running sideways is a thin band, one running toward us is as wide as its trunk
  const band = w * lerp(0.26, 0.9, Math.abs(dy) / (Math.abs(dx) * 0.4 + Math.abs(dy) + 1)), arm = wound(ribbon([x - dx * 0.03, foot, x + dx * k * 0.5, foot + dy * k * 0.5 + 1, mx, my], (t) => band * (1 - 0.25 * t)))
  e.shade({ ...fan, paths: [leafy(blob(mx, my, wide * 1.12, flat * 1.3, rnd, 11, 0.24), 6, rnd)], color: mix(g, dark, 0.45) })
  e.shade({ ...fan, paths: [leafy(blob(mx, my, wide, flat, rnd, 11, 0.22), 6, rnd), arm], color: dark, color2: mix(g, dark, 0.8), grad: [x, foot, x + dx, foot + dy] })
  const open = ease(0.4, 0.85, im)
  if (rx > 46 && open > 0.05) e.shade({ ...fan, detail: 0.7, paths: [[-0.5, -0.25, 0.2], [0.18, 0.3, 0.24], [0.55, -0.2, 0.17], [-0.12, -0.5, 0.13], [-0.2, 0.45, 0.14]].map(([u, v, s]) => blob(mx + u! * wide, my + v! * flat, wide * s! * open, flat * s! * 0.9 * open, rnd, 7, 0.35)), color: mix(g, dark, 0.22) })
}

/**
 * Trunk, limbs, then the crown inside the visitor's own outline: a dark mass first, clumps from shade to light,
 * and a few holes where the sky comes through.
 */
export function tree(e: Easel, o: SceneObject, i: number) {
  const g = growth(e, o), { cx, cy, rx, ry, trunk } = g, im = e.scene.imagination, own = !!o.tint || playing(e, o, 'crown').some((s) => !s.neutral), side = lee(e)
  const foot = trunk?.foot ?? cy + ry, d = e.depth(foot) * 0.55, r = Math.sqrt(rx * ry), [kx, ky] = e.scene.key, crown = leafy(g.crown, clamp(r * 0.062, 1.4, 10), e.fork(2), ease(0.2, 0.75, im))
  const c = paintOf(e, o, 'foliage', 'crown', 'canopy', 'leaves'), k = own && !isGreen(c) ? 0.2 : 0.5
  const leaf = e.far(c, d), dark = e.far(mix(shade(c, own ? -0.12 : -0.02), e.role('foliageDark'), k), d), lit = e.far(mix(shade(c, own ? 0.09 : 0.03), e.role('foliageLight'), k), d), top = e.far(mix(lit, own ? shade(c, 0.17) : e.role('foliageLight'), 0.6), d * 0.5)
  const own2 = playing(e, o, 'trunk', 'stem').find((s) => !s.neutral && !isGreen(s.color)), bark = e.far(own2 ? e.tinted(own2.color) : e.role('trunk'), d)
  const wood = { mat: Material.wood, bulge: 0.8, detail: 0.6 }
  if (trunk) {
    const { left, right, w, x } = trunk, n = left.length / 2, flare = w * 0.3 * ease(0.1, 0.6, im)
    if (e.scene.mood === 'landscape') lyingShade(e, x, trunk.foot, w, rx, ry, cy)
    else e.castShadow(x, trunk.foot, Math.max(rx * 1.2, w * 2))
    const xs = (p: number[], s: number) => p.map((v, q) => (q % 2 ? v : v + s * flare * clamp(((q >> 1) / (n - 1) - 0.72) / 0.28) ** 2)), L = xs(left, -1), R = xs(right, 1)
    // it goes on up until the leaves close over it, wherever they hang
    const into = (x0: number, y0: number): [number, number] => { const xx = clamp(x0, cx - rx * 0.6, cx + rx * 0.6); let hem = -Infinity; for (let q = 0; q < crown.length; q += 2) if (Math.abs(crown[q]! - xx) < rx * 0.08 + 4) hem = Math.max(hem, crown[q + 1]!); return [xx, Math.min(y0 - 2, (hem > cy ? hem : cy + ry * 0.7) - Math.min(ry * 0.4, w * 1.1 + 4))] }
    const tops = trunk.limbs.length ? [] : [into(left[0]! + w * 0.14, L[1]!), into(right[0]! - w * 0.14, R[1]!)]
    const body = wound(curve([...(tops[0] ?? []), ...L, x, trunk.foot + clamp(w * 0.12, 1, 6), ...reversed(path(R)), ...(tops[1] ?? [])], true, 3))
    const arms = trunk.limbs.map((l) => wound(ribbon(curve(l, false, 3), (t) => w * (0.62 - 0.36 * t))))
    e.fill({ ...wood, paths: [body, ...arms], color: shade(bark, 0.07), color2: mix(shade(bark, -0.1), e.role('shadow'), 0.15), grad: [x - side * w * 0.5, 0, x + side * w * 0.55, 0], flow: { mode: 'angle', at: [Math.PI / 2 + 0.05] } })
    // the crown shades the top of its own trunk, and the root on the light side comes forward
    const neck = Math.max(left[1]!, right[1]!), l = (trunk.foot - neck) * 0.42
    if (w > 8 && im > 0.15 && l > 6) { const under = cut(body, (v) => neck + l * (0.75 + 0.5 * ((v - x) / w) * side), -1); if (under.length > 6) e.fill({ paths: [under], color: mix(shade(bark, -0.13), e.role('shadow'), 0.32), color2: mix(shade(bark, -0.06), e.role('shadow'), 0.1), grad: [0, neck, 0, neck + l * 1.1], mat: Material.wood, detail: 0.6, flow: { mode: 'angle', at: [Math.PI / 2] } }) }
  }
  // the dark body keeps the outline that was drawn; branches run up inside it
  e.fill({ paths: [crown], color: mix(dark, leaf, 0.22), color2: dark, grad: [cx + kx * rx, cy - ry * 0.6, cx - kx * rx, cy + ry], mat: Material.foliage, bulge: 0.7, detail: 0.5, flow: { mode: 'contour', force: 0.45 } })
  // how far the crown reaches in each of 48 directions
  const rays = new Float32Array(48), turn = 48 / (Math.PI * 2)
  for (let q = 0; q < crown.length; q += 2) { const x = crown[q]! - cx, y = crown[q + 1]! - cy, k = Math.round((Math.atan2(y, x) + Math.PI) * turn) % 48; rays[k] = Math.max(rays[k]!, x * x + y * y) }
  const reach = (a: number) => { let best = 0; const k = Math.round((a + Math.PI) * turn) + 480; for (let q = k - 2; q <= k + 2; q++) best = Math.max(best, rays[q % 48]!); return Math.sqrt(best) || Math.min(rx, ry) }
  if (trunk && r > 34 && im > 0.12) {
    const t = ease(0.12, 0.6, im), x = (trunk.left[0]! + trunk.right[0]!) / 2, y = Math.min(trunk.top, cy + ry * 0.92), given = o.parts.branches, limbs: Path[] = [], w = trunk.w
    if (given) for (let q = 0; q + 3 < given.length; q += 4) limbs.push(ribbon([given[q]!, given[q + 1]!, lerp(given[q]!, given[q + 2]!, 0.55), lerp(given[q + 1]!, given[q + 3]!, 0.45), given[q + 2]!, given[q + 3]!], (u) => w * 0.42 * (1 - 0.75 * u)))
    else if (g.twigs.length) for (const l of g.twigs.slice(0, 7)) limbs.push(ribbon(curve(resample(path(l), 16), false, 1), (u) => Math.max(3, w * 0.3) * (1 - 0.7 * u)))
    else for (const [a, l] of [[-2.35, 0.72], [-1.62, 0.92], [-0.85, 0.74], [-2.8, 0.62], [-0.35, 0.58]].slice(0, r > 80 ? 5 : 3)) { const q = reach(a!) * l! * t, ex = cx + Math.cos(a!) * q, ey = cy + Math.sin(a!) * q * 0.9; limbs.push(ribbon(curve([x, y + ry * 0.12, lerp(x, ex, 0.32), lerp(y, ey, 0.42), ex, ey], false, 3), (u) => w * 0.5 * (1 - 0.82 * u) + 0.8)) }
    e.fill({ paths: limbs.map(wound), color: mix(bark, dark, 0.35), mat: Material.wood, bulge: 0.5, detail: 0.8, flow: { mode: 'contour' } })
  }
  // clumps: where the outline bulges there is a clump behind the bulge; none hangs in front of the fork
  const n = r > 120 ? 9 : r > 70 ? 7 : r > 34 ? 5 : 3, bumps = tips(g.crown, cx, cy, r * 0.09), a0 = e.rnd() * 6.28, fork = trunk && n > 3 ? Math.atan2(Math.max(trunk.top - cy, ry * 0.5), (trunk.left[0]! + trunk.right[0]!) / 2 - cx) : null
  const list = Array.from({ length: n }, (_, q) => {
    let a = a0 + ((q + (e.rnd() - 0.5) * 0.5) / n) * Math.PI * 2
    const near = bumps.find((t) => Math.abs(Math.atan2(Math.sin(t.a - a), Math.cos(t.a - a))) < Math.PI / n)
    if (near) a = near.a
    if (fork !== null) { const off = Math.atan2(Math.sin(a - fork), Math.cos(a - fork)); if (Math.abs(off) < 0.5) a = fork + (off < 0 ? -0.5 : 0.5) }
    const R = reach(a), s = R * (0.36 + 0.09 * e.rnd()) * (n < 5 ? 1.2 : 1), q0 = Math.max(0, R * 0.94 - s)
    return { x: cx + Math.cos(a) * q0, y: cy + Math.sin(a) * q0, s, l: (Math.cos(a) * kx + Math.sin(a) * ky) * 0.8 + 0.05 }
  })
  if (n > 3) list.push({ x: cx + kx * rx * 0.2, y: cy - ry * 0.12, s: r * 0.42, l: 0.32 }, ...(n > 5 ? [{ x: cx - kx * rx * 0.3, y: cy + ry * 0.12, s: r * 0.32, l: -0.1 }] : []))
  list.sort((a, b) => a.l - b.l)
  const sun: Path[] = []
  for (const q of list) {
    const tone = q.l > 0.26 ? lit : q.l > -0.1 ? leaf : mix(leaf, dark, 0.55)
    e.fill({ paths: [blob(q.x, q.y, q.s * 1.12, q.s * 0.9, e.rnd, r > 70 ? 10 : 8, 0.24)], color: tone, color2: mix(tone, dark, 0.42), grad: [q.x + kx * q.s, q.y + ky * q.s, q.x - kx * q.s, q.y + q.s * 0.95], mat: Material.foliage, bulge: 0.85, detail: 0.55, flow: { mode: 'contour', force: 0.5 } })
    // light breaks up into several leaves, not one patch
    if (q.l > 0.05 && r > 30) for (const [u, v, z] of r > 60 ? [[0.36, -0.42, 0.42], [-0.12, -0.5, 0.27], [0.5, 0.02, 0.24]] : [[0.32, -0.36, 0.5]]) sun.push(blob(q.x + kx * q.s * u! - ky * q.s * 0.1, q.y + q.s * v!, q.s * z! * 1.15, q.s * z! * 0.72, e.rnd, 7, 0.34))
  }
  if (sun.length) e.fill({ paths: sun, color: top, mat: Material.foliage, bulge: 0.6, detail: 0.65, flow: { mode: 'contour', force: 0.4 } })
  // holes near the rim, low and away from the light, where a crown is thin
  const open = ease(0.35, 0.85, im)
  if (r > 52 && open > 0.05) {
    const holes = [side > 0 ? 0.42 : 2.72, side > 0 ? 2.5 : 0.62, side > 0 ? -0.5 : -2.64, ...(r > 120 ? [side > 0 ? 1.1 : 2.05] : [])].map((a, q) => { const R = reach(a) * (0.6 + 0.08 * q), s = r * (0.085 - 0.012 * q) * open; return blob(cx + Math.cos(a) * R, cy + Math.sin(a) * R, s * 1.35, s, e.rnd, 6, 0.4) })
    e.fill({ paths: holes, color: e.behind(cy - ry * 0.4), color2: e.behind(cy + ry), grad: [0, cy - ry * 0.4, 0, cy + ry], mat: Material.sky, detail: 0.85 })
  }
  const fruit = o.parts.fruit, drawn = playing(e, o, 'fruit'), red: Path[] = []
  if (fruit) for (let q = 0; q + 2 < fruit.length; q += 3) red.push(circle(fruit[q]!, fruit[q + 1]!, Math.max(4, fruit[q + 2]!), 14))
  else for (const s of drawn) red.push(ellipse(s.box.x + s.box.w / 2, s.box.y + s.box.h / 2, Math.max(4, s.box.w / 2), Math.max(4, s.box.h / 2), 0, 14))
  if (red.length) e.fill({ paths: red, color: e.color(o, 'fruit', 'fruit'), mat: Material.object, bulge: 1, detail: 0.9, flow: { mode: 'contour' } })
  if (trunk) footing(e, trunk.x, trunk.foot, trunk.w * 1.6)
  // the outline stays, but only where a painter would need it
  const ring = playing(e, o, 'crown').find((s) => s.closed) ?? strokesOf(e, o).find((s) => same(o, s))
  edge(e, i, { pts: crown, closed: true }, clamp(r * 0.03, 2.4, 5), ring && !ring.neutral ? shade(e.tinted(ring.color), -0.2) : dark, 0.95)
  if (trunk && trunk.w > 9) for (const p of [trunk.left, trunk.right]) { const v = p.filter((_, q) => p[(q & ~1) + 1]! > (inside(crown, p[q & ~1]!, p[(q & ~1) + 1]!) ? Infinity : -Infinity)); if (v.length > 3) edge(e, i, { pts: curve(v, false, 3) }, clamp(trunk.w * 0.13, 2.4, 4.6), bark, 0.4) }
  for (const s of g.rest) if (s.role !== 'fruit') e.trace(o, i, leaf, (q) => q === s, clamp(r * 0.03, 3, 6))
}

/** The outline of a fir drawn in several strokes, tier by tier: how far they reach to either side at every height. */
function tiers(ps: Path[]): Path | null {
  const bs = ps.map(box), y0 = Math.min(...bs.map((q) => q.y)), y1 = Math.max(...bs.map((q) => q.y + q.h)), N = 30, H = y1 - y0
  if (H < 20) return null
  const lo = new Float64Array(N + 1).fill(Infinity), hi = new Float64Array(N + 1).fill(-Infinity), at = (y: number) => ((y - y0) / H) * N
  for (const p of ps) for (let k = 2; k < p.length; k += 2) {
    const a = at(p[k - 1]!), z = at(p[k + 1]!)
    for (let r = Math.max(0, Math.floor(Math.min(a, z))); r <= Math.min(N, Math.ceil(Math.max(a, z))); r++) { const t = z === a ? 1 : clamp((r - a) / (z - a)), x = lerp(p[k - 2]!, p[k]!, t); lo[r] = Math.min(lo[r]!, x); hi[r] = Math.max(hi[r]!, x) }
  }
  const rows = Array.from(lo, (_, r) => r).filter((r) => lo[r]! < hi[r]!), y = (r: number) => y0 + (r / N) * H
  return rows.length < 6 ? null : path([...rows.flatMap((r) => [hi[r]!, y(r)]), ...rows.reverse().flatMap((r) => [lo[r]!, y(r)])])
}

/** What people hang on a fir: chains from side to side, then the balls, and the star at the tip on top of it all. Black ones get the colours of the box they come from. */
function trimmed(e: Easel, o: SceneObject, H: number) {
  const gold = mix(e.role('sun'), e.role('pollen'), 0.35), box_ = [e.role('fruit'), gold, e.role('water')], kx = e.scene.key[0], own = (s: CleanStroke, c: RGB) => (s.neutral ? c : e.tinted(s.color))
  const thing = { mat: Material.object, bulge: 1, detail: 0.95 }, chains = [...playing(e, o, 'garland'), ...playing(e, o, 'detail').filter((s) => !s.closed && s.box.w > 1.8 * s.box.h && s.box.w > H * 0.12)], bead = clamp(H * 0.011, 2.4, 7)
  for (const s of chains) {
    const c = own(s, gold), line = resample(s.pts, Math.max(8, length(s.pts) / 40)), beads = resample(s.pts, bead * 4.2)
    e.fill({ ...thing, paths: [ribbon(line, () => bead * 0.9)], color: shade(c, -0.05), flow: { mode: 'contour' } })
    e.fill({ ...thing, paths: Array.from({ length: beads.length / 2 }, (_, k) => circle(beads[k * 2]!, beads[k * 2 + 1]!, bead * (k % 2 ? 1 : 1.35), 12)), color: shade(c, 0.07), flow: { mode: 'contour' } })
  }
  const balls = playing(e, o, 'fruit').map((s, k) => ({ x: s.box.x + s.box.w / 2, y: s.box.y + s.box.h / 2, r: clamp(Math.max(s.box.w, s.box.h) / 2, H * 0.02, H * 0.075), c: own(s, box_[k % 3]!) }))
  for (const { x, y, r, c } of balls) e.fill({ ...thing, paths: [circle(x, y, r, 20)], color: shade(c, 0.06), color2: shade(c, -0.17), grad: [x + kx * r, y - r, x - kx * r, y + r], flow: { mode: 'contour' } })
  const shiny = balls.filter((q) => q.r > 4)
  if (shiny.length) e.fill({ paths: shiny.map(({ x, y, r }) => ellipse(x + kx * r * 0.36, y - r * 0.4, r * 0.24, r * 0.17, 0.5, 10)), color: mix(e.role('snow'), gold, 0.12), mat: Material.object, detail: 1 })
  const star = playing(e, o, 'star')
  if (!star.length) return
  const x0 = Math.min(...star.map((s) => s.box.x)), y0 = Math.min(...star.map((s) => s.box.y)), w = Math.max(...star.map((s) => s.box.x + s.box.w)) - x0, h = Math.max(...star.map((s) => s.box.y + s.box.h)) - y0
  const cx = x0 + w / 2, cy = y0 + h / 2, R = clamp(Math.max(w, h) / 2, H * 0.045, H * 0.2), c = own(star[0]!, gold), shape = starShape(star, cx, cy, R), rays = { mat: Material.light, detail: 0.9, flow: { mode: 'rays' as const, at: [cx, cy] as [number, number] } }
  e.fill({ ...rays, paths: [shape], color: mix(c, gold, 0.25), glow: 0.8 })
  e.fill({ ...rays, paths: [shape.map((v, k) => lerp(k % 2 ? cy : cx, v, 0.55)) as Path], color: shade(mix(c, gold, 0.25), 0.1), glow: 0.95 })
}

const HUNG = new Set(['star', 'fruit', 'garland', 'detail'])

/** Boughs laid from the foot to the tip, each a skirt that hides the root of the one below. */
export function conifer(e: Easel, o: SceneObject, i: number) {
  const all = strokesOf(e, o), b = o.box, im = e.scene.imagination, side = lee(e), t0 = playing(e, o, 'trunk'), body = all.filter((s) => !t0.includes(s) && !HUNG.has(s.role))
  const main = o.outline ?? (body.length === 1 && body[0]!.closed ? body[0]!.pts : body.length ? (tiers(body.map((s) => s.pts)) ?? hull(body.map((s) => s.pts), 40)) : null), shape = main ?? path([b.x + b.w / 2, b.y, b.x + b.w, b.y + b.h * 0.9, b.x, b.y + b.h * 0.9])
  const stalk = t0.length || o.parts.trunk ? null : stalkOf(wound(shape)), q = box(shape), g = o.parts.crown
  const top = g?.[1] ?? q.y, low = g?.[2] ?? (stalk ? stalk.neck : q.y + q.h), H = low - top
  const tip = (() => { let x = q.x + q.w / 2, y = Infinity; for (let k = 0; k < shape.length; k += 2) if (shape[k + 1]! < y) { y = shape[k + 1]!; x = shape[k]! } return x })()
  const base = span(shape, low - H * 0.08) ?? [q.x, q.x + q.w], mid = g?.[0] ?? (base[0] + base[1]) / 2, axis = (y: number) => lerp(tip, mid, clamp((y - top) / H))
  const tr = o.parts.trunk ?? (t0.length ? [t0.reduce((n, s) => n + s.box.x + s.box.w / 2, 0) / t0.length, low, Math.max(...t0.map((s) => s.box.y + s.box.h)), Math.max(...t0.map((s) => s.box.x + s.box.w)) - Math.min(...t0.map((s) => s.box.x))] : [stalk?.x ?? mid, low, stalk?.foot ?? low + H * 0.1 * ease(0.05, 0.4, im), stalk?.w ?? q.w * 0.09])
  const foot = tr[2]!, w = clamp(tr[3]!, q.w * 0.06, q.w * 0.3), d = e.depth(foot) * 0.55, own = !!o.tint, c = paintOf(e, o, 'foliageDark', 'crown', 'outline'), bark = e.far(e.color(o, 'trunk', 'trunk'), d)
  const dark = e.far(mix(shade(c, own ? -0.13 : -0.04), e.role('foliageDark'), 0.45), d), lit = e.far(mix(shade(c, own ? 0.04 : 0.02), e.role('foliageLight'), own ? 0.22 : 0.4), d)
  e.castShadow(tr[0]!, foot, q.w * 0.74, q.w * 0.1, (foot - top) * 0.85, 0.85)
  if (foot > low - 4) e.fill({ paths: [path([tr[0]! - w * 0.5, low - H * 0.12, tr[0]! + w * 0.5, low - H * 0.12, tr[0]! + w * 0.68, foot + 2, tr[0]! - w * 0.68, foot + 2])], color: shade(bark, 0.05), color2: shade(bark, -0.1), grad: [tr[0]! - side * w * 0.5, 0, tr[0]! + side * w * 0.5, 0], mat: Material.wood, bulge: 0.7, detail: 0.6, flow: { mode: 'angle', at: [Math.PI / 2] } })
  const n = H > 330 ? 8 : H > 210 ? 7 : H > 120 ? 5 : H > 60 ? 4 : 3, soft = ease(0, 0.35, im)
  const flame = { mode: 'flame' as const, at: [mid, foot, top] as [number, number, number], force: 0.5 }
  e.fill({ paths: [cut(wound(shape), () => low, -1)], color: dark, mat: Material.foliage, bulge: 0.5, detail: 0.5, flow: flame })
  for (let k = 0; k < n; k++) {
    const u = 1 - k / n, y = top + H * u * (1 - 0.04 * u), tall = (H / n) * 1.95, s = span(shape, Math.min(y - 1, low - H * 0.05)) ?? [axis(y) - 4, axis(y) + 4], x = axis(y), y0 = Math.max(top - 2, y - tall)
    const L = Math.max(5, x - s[0]) * (0.96 + 0.08 * e.rnd()), R = Math.max(5, s[1] - x) * (0.96 + 0.08 * e.rnd()), sag = (H / n) * 0.3 * soft, pts: number[] = [axis(y0), y0]
    // right edge down, a ragged hem from right to left, left edge up again
    pts.push(x + R * 0.42, lerp(y0, y, 0.55), x + R, y + sag)
    const teeth = H > 120 ? 5 : 3
    for (let j = 1; j < teeth * 2; j++) { const v = 1 - j / (teeth * 2), xx = lerp(x - L, x + R, v), lift = j % 2 ? -(H / n) * 0.24 : (H / n) * 0.12 * e.rnd(); pts.push(xx, y + lift * soft + sag * 0.3) }
    pts.push(x - L, y + sag, x - L * 0.42, lerp(y0, y, 0.55))
    e.fill({ paths: [path(pts)], color: lit, color2: dark, grad: [x - side * L * 0.95, y0, x + side * R * 0.35, y + sag], mat: Material.foliage, bulge: 0.45, detail: 0.6, flow: { mode: 'flame', at: [x, y + tall * 0.7, y0 - tall], force: 0.7 } })
  }
  footing(e, tr[0]!, foot, Math.max(w * 1.8, q.w * 0.3))
  if (o.outline) edge(e, i, { pts: wound(shape), closed: true }, clamp(H * 0.012, 2.2, 4.5), own ? shade(c, -0.2) : dark, 0.95)
  for (const s of body) if (s.pts !== main && body.length > 1 && !same(o, s)) e.trace(o, i, dark, (z) => z === s, 3.5)
  trimmed(e, o, H)
}

/** One feathered leaf of a palm: a spine with leaflets hanging from it. */
function frond(x0: number, y0: number, x1: number, y1: number, droop: number, wide: number): Path {
  const mx = lerp(x0, x1, 0.5), my = Math.min(y0, y1, (y0 + y1) / 2 - droop), at = (t: number) => [(1 - t) ** 2 * x0 + 2 * t * (1 - t) * mx + t * t * x1, (1 - t) ** 2 * y0 + 2 * t * (1 - t) * my + t * t * y1] as const
  const up: number[] = [], lo: number[] = [], n = 7
  for (let k = 0; k <= n; k++) { const t = k / n, [x, y] = at(t); up.push(x, y - wide * 0.2 * Math.sin(Math.PI * t)) }
  for (let k = n; k > 0; k--) {
    const t = k / n, [x, y] = at(t), [px, py] = at(t - 0.55 / n), l = wide * (0.35 + 0.65 * Math.sin(Math.PI * Math.min(1, t * 0.9)))
    lo.push(x + (x - px) * 0.7, y + l, px, py + l * 0.24)
  }
  return wound(path([...up, ...lo]))
}

export function palm(e: Easel, o: SceneObject, i: number) {
  const all = strokesOf(e, o), b = o.box, im = e.scene.imagination, side = lee(e)
  let stem = playing(e, o, 'trunk', 'stem'), leaves = playing(e, o, 'frond', 'leaf', 'crown', 'canopy', 'leaves')
  const main = stem.length || leaves.length ? undefined : all.length === 1 ? all[0] : all.find((s) => same(o, s) && s.box.h > b.h * 0.8)
  if (!stem.length && !main) stem = all.filter((s) => !leaves.includes(s) && s.box.y + s.box.h > b.y + b.h * 0.8 && s.box.h > b.h * 0.3)
  if (!leaves.length && !main) leaves = all.filter((s) => !stem.includes(s))
  const c = paintOf(e, o, 'foliage', 'frond', 'leaf', 'crown'), bark = e.color(o, 'trunk', 'trunk')
  // the trunk, from the foot up
  let line = o.parts.trunk ? [...o.parts.trunk] : [], w = clamp(b.w * 0.09, 7, 40)
  const stalk = main ? stalkOf(wound(main.pts)) : null
  if (!line.length && stem.length) {
    const y0 = Math.max(...stem.map((s) => s.box.y + s.box.h)), y1 = Math.min(...stem.map((s) => s.box.y))
    let wide = 0, m = 0
    for (let k = 0; k <= 6; k++) {
      const y = lerp(y0 - 2, y1 + 2, k / 6), xs: number[] = [], near = Math.max(7, (y0 - y1) / 12)
      for (const s of stem) {
        // a line that stops short is carried on the way it was going
        const p = s.pts, up = p[1]! > p[p.length - 1]!, ends = [[p[0]!, p[1]!], [p[p.length - 2]!, p[p.length - 1]!]] as const, [low, high] = up ? ends : [ends[1], ends[0]], lean = clamp((low[0] - high[0]) / Math.max(20, low[1] - high[1]), -0.7, 0.7)
        if (s.box.h > (y0 - y1) * 0.35 && y > low[1] + near) xs.push(low[0] + lean * (y - low[1]))
        else if (s.box.h > (y0 - y1) * 0.35 && y < high[1] - near) xs.push(high[0] - lean * (high[1] - y))
        else for (let q = 0; q < p.length; q += 2) if (Math.abs(p[q + 1]! - y) < near) xs.push(p[q]!)
      }
      if (!xs.length) continue
      const a = Math.min(...xs), z = Math.max(...xs)
      line.push((a + z) / 2, y); wide += z - a; m++
    }
    if (wide / Math.max(1, m) > 7) w = clamp(wide / m, 7, b.w * 0.34)
  }
  if (!line.length) line = stalk ? [stalk.x, stalk.foot, stalk.x, (stalk.foot + stalk.neck) / 2, stalk.x, stalk.neck] : [b.x + b.w * 0.5, b.y + b.h, b.x + b.w * 0.53, b.y + b.h * 0.66, b.x + b.w * 0.5, b.y + b.h * 0.34]
  if (stalk) w = clamp(stalk.w, 7, b.w * 0.34)
  // however far apart its two lines were drawn, a palm stays slender
  w = lerp(w, Math.min(w, Math.max(b.w * 0.19, 7)), ease(0.05, 0.6, im))
  const nl = line.length, cx = line[nl - 2]!, cy = line[nl - 1]!, fx = line[0]!, fy = line[1]!, d = e.depth(fy) * 0.5
  // leaves: a tip for every one that was drawn, then enough others for a full head
  type Leaf = { x: number; y: number }
  let ends: Leaf[] = []
  const g = o.parts.fronds
  if (g) for (let k = 0; k + 1 < g.length; k += 2) ends.push({ x: g[k]!, y: g[k + 1]! })
  else for (const s of main ? [main] : leaves) {
    const p = s.pts, far = (list: { x: number; y: number }[]) => list.filter((t) => Math.hypot(t.x - cx, t.y - cy) > b.w * 0.16)
    if (s.closed || p.length * 3 > (s.box.w + s.box.h) * 2.4) ends.push(...far(tips(p, cx, cy, b.w * 0.09)).filter((t) => !main || t.y < (stalk?.neck ?? 1e9) + b.h * 0.12))
    else { const n = p.length, a = Math.hypot(p[0]! - cx, p[1]! - cy), z = Math.hypot(p[n - 2]! - cx, p[n - 1]! - cy); if (Math.min(a, z) > b.w * 0.3) ends.push(...far([{ x: p[0]!, y: p[1]! }, { x: p[n - 2]!, y: p[n - 1]! }])); else ends.push(a > z ? { x: p[0]!, y: p[1]! } : { x: p[n - 2]!, y: p[n - 1]! }) }
  }
  ends = ends.slice(0, 11)
  const R = Math.max(b.w * 0.46, 20, ...ends.map((t) => Math.hypot(t.x - cx, t.y - cy) * 0.92)), want = R > 60 ? 9 : 6
  for (let k = 0; k < want && (ends.length < 3 || im > 0.3) && ends.length < want; k++) {
    const a = -Math.PI * (0.04 + (0.92 * (k + 0.5)) / want), low = Math.abs(Math.cos(a)), x = cx + Math.cos(a) * R * 0.94, y = cy + Math.sin(a) * R * 0.72 + low * R * 0.36
    if (!ends.some((t) => Math.abs(Math.atan2(t.y - cy - Math.hypot(t.x - cx, t.y - cy) * 0.18, t.x - cx) - a) < 0.3)) ends.push({ x, y })
  }
  if (e.scene.mood === 'landscape') lyingShade(e, fx, fy, w * 1.1, R * 0.72, R * 0.5, cy)
  else e.castShadow(fx, fy, R * 0.5, R * 0.07, R * 0.5)
  e.fill({ paths: [ribbon(curve(line, false, 4), (t) => w * (1.25 - 0.62 * t + 0.35 * Math.max(0, 1 - t * 7)))], color: shade(e.far(bark, d), 0.06), color2: shade(e.far(bark, d), -0.11), grad: [fx - side * w, 0, Math.max(fx, cx) + side * w * 0.6, 0], mat: Material.wood, bulge: 0.8, detail: 0.65, flow: { mode: 'angle', at: [0.1], force: 0.6 } })
  if (w > 12 && im > 0.2) {
    const l = curve(line, false, 6), rings: Path[] = [], m = l.length / 2, count = Math.min(9, Math.round((fy - cy) / 26))
    for (let k = 1; k < count; k++) { const q = Math.floor((m - 1) * (k / count)) * 2, ww = w * (1.2 - 0.6 * (k / count)); rings.push(lens(l[q]!, l[q + 1]!, ww * 1.02, 4.5, -3)) }
    if (rings.length) e.fill({ paths: rings, color: shade(e.far(bark, d), -0.13), mat: Material.wood, detail: 0.9, flow: { mode: 'angle', at: [0] } })
  }
  if (R > 46 && (im > 0.45 || playing(e, o, 'coconut', 'fruit').length)) {
    // the nuts hang under the leaves, one before the others
    const s = Math.min(w, 34), r = clamp(w * 0.27, 4.5, 12), husk = e.far(mix(e.role('trunk'), e.role('foliageDark'), 0.28), d), nut = (x: number, y: number, k: number) => ellipse(cx + x * s, cy + y * s, r * k, r * k * 1.14, 0, 14)
    e.fill({ paths: [nut(-0.58, 0.44, 0.95), nut(0.52, 0.36, 0.88)], color: shade(husk, -0.09), mat: Material.object, bulge: 1, detail: 0.9 })
    e.fill({ paths: [nut(-0.06, 0.8, 1.06)], color: shade(husk, -0.02), mat: Material.object, bulge: 1, detail: 0.9 })
  }
  const lit = e.far(mix(shade(c, 0.04), e.role('foliageLight'), 0.4), d), dark = e.far(mix(shade(c, -0.08), e.role('foliageDark'), 0.45), d), kx = e.scene.key[0]
  ends.map((t) => ({ t, l: ((t.x - cx) * kx - Math.abs(t.y - cy) * 0.1 - (t.y - cy) * 0.35) / R })).sort((a, z) => a.l - z.l).forEach(({ t, l }) => {
    const len = Math.hypot(t.x - cx, t.y - cy), tone = mix(dark, lit, clamp(0.45 + l * 0.75))
    e.fill({ paths: [frond(cx, cy, t.x, t.y, len * (0.2 + 0.16 * clamp((t.y - cy) / len + 0.4)), len * 0.23)], color: mix(tone, dark, 0.3), color2: tone, grad: [cx, cy, t.x, t.y], mat: Material.foliage, bulge: 0.25, detail: 0.7, flow: { mode: 'angle', at: [Math.atan2(t.y - cy, t.x - cx) + 0.25 * Math.sign(t.x - cx)], force: 0.8 } })
  })
  void i
}

/* ------------------------------------------------------------------ small growing things */

/** A leaf from its stalk to its tip. */
function leafShape(x0: number, y0: number, x1: number, y1: number, w: number, bend = 0.18): Path {
  const dx = x1 - x0, dy = y1 - y0, at = (t: number, s: number) => [x0 + dx * t - dy * (s * w + bend * Math.sin(Math.PI * t)), y0 + dy * t + dx * (s * w + bend * Math.sin(Math.PI * t))]
  return curve([...at(0, 0), ...at(0.3, 0.42), ...at(0.66, 0.36), ...at(1, 0), ...at(0.62, -0.4), ...at(0.28, -0.4)], true, 4)
}

/** Petals: pointed when they are many, round when they are few. */
function petal(cx: number, cy: number, a: number, r0: number, r1: number, half: number, point: number): Path {
  const at = (r: number, s: number) => [cx + Math.cos(a) * r - Math.sin(a) * s, cy + Math.sin(a) * r + Math.cos(a) * s], l = r1 - r0
  return curve([...at(r0, half * 0.34), ...at(r0 + l * 0.42, half * 0.94), ...at(r0 + l * 0.78, half * (0.96 - 0.32 * point)), ...at(r1, half * (0.3 * (1 - point))), ...at(r1, -half * (0.3 * (1 - point))), ...at(r0 + l * 0.78, -half * (0.96 - 0.32 * point)), ...at(r0 + l * 0.42, -half * 0.94), ...at(r0, -half * 0.34)], true, 2)
}

/** Something drawn with its stalk in one line: rows that are narrow all the way up from the foot are stalk, what is above them is head. */
function stalked(p: ArrayLike<number>, b: { x: number; y: number; w: number; h: number }): { neck: number; tail: number[] } | null {
  const n = 28, step = Math.max(1, b.h) / n, lo = new Array<number>(n).fill(Infinity), hi = new Array<number>(n).fill(-Infinity), tail: number[] = []
  for (let q = 0; q < p.length; q += 2) {
    const q0 = Math.max(0, q - 2), m = Math.max(1, Math.ceil(Math.abs(p[q + 1]! - p[q0 + 1]!) / step))
    for (let j = 1; j <= m; j++) { const x = lerp(p[q0]!, p[q]!, j / m), k = clamp(Math.floor((b.y + b.h - lerp(p[q0 + 1]!, p[q + 1]!, j / m)) / step), 0, n - 1); lo[k] = Math.min(lo[k]!, x); hi[k] = Math.max(hi[k]!, x) }
  }
  const wide = Math.max(...hi.map((v, k) => v - lo[k]!))
  let k = 0
  while (k < n && hi[k]! - lo[k]! < wide * 0.3) k++
  if (k < 5 || k > n - 5) return null
  for (let q = k - 1; q >= 0; q -= 2) if (hi[q]! >= lo[q]!) tail.push((lo[q]! + hi[q]!) / 2, b.y + b.h - (q + 0.5) * step)
  return tail.length >= 4 ? { neck: b.y + b.h - k * step, tail } : null
}

/** The second tone of a blossom. Opposite colours only turn to mud when they are mixed; then it comes from the family of the first. */
function kindred(e: Easel, c: RGB, other: RGB): RGB {
  const m = mix(c, other, 0.5)
  return chroma(c) > 0.05 && chroma(m) < Math.min(chroma(c), chroma(other)) * 0.5 ? mix(shade(c, -0.08), e.role('pollen'), 0.3) : m
}

/** One petal: which way it points, how far it reaches, how wide it is and, when it was drawn by itself, its outline. */
interface Petal { a: number; r: number; half?: number; shape?: Path }

export function flower(e: Easel, o: SceneObject, i: number) {
  const all = strokesOf(e, o), b = o.box, im = e.scene.imagination, side = lee(e), [kx, ky] = e.scene.key, seen = (r: string) => playing(e, o, r)
  let stem = seen('stem'), leaves = seen('leaf'), heads = [...seen('core'), ...seen('petal'), ...seen('outline')].map((s) => ({ s, p: s.pts, core: s.role === 'core' }))
  if (!stem.length && !leaves.length && heads.every((h) => h.s.role === 'outline')) {
    // no name, or only that of the outline: the tall open line that goes straight down is the stem, what is high up belongs to the head
    const straight = (p: Path) => { let l = 0; const n = p.length; for (let k = 2; k < n; k += 2) l += Math.hypot(p[k]! - p[k - 2]!, p[k + 1]! - p[k - 1]!); return Math.hypot(p[n - 2]! - p[0]!, p[n - 1]! - p[1]!) > l * 0.7 }
    stem = all.filter((s) => !s.closed && s.box.h > b.h * 0.26 && s.box.w < Math.max(s.box.h * 0.75, 14) && s.box.y + s.box.h > b.y + b.h * 0.6 && straight(s.pts))
    heads = all.filter((s) => !stem.includes(s) && s.box.y < b.y + b.h * 0.62).map((s) => ({ s, p: s.pts, core: false }))
    leaves = all.filter((s) => !stem.includes(s) && !heads.some((h) => h.s === s))
  }
  let line: number[] | null = o.parts.stem ? [...o.parts.stem] : null, parted = false
  if (!stem.length && !line) for (const h of heads) {
    // head and stalk in one go
    const t = h.s.box.h > b.h * 0.5 && h.s.box.y + h.s.box.h > b.y + b.h * 0.85 ? stalked(h.p, h.s.box) : null
    if (t && !line) { line = t.tail; parted = true; h.core = false; h.p = path([...h.p].filter((_, k) => h.p[k | 1]! <= t.neck + 3)) }
  }
  heads = heads.filter((h) => h.p.length >= 6)
  const bounds = (ps: Path[]) => { const q = ps.map(box), x = Math.min(...q.map((v) => v.x)), y = Math.min(...q.map((v) => v.y)); return { x, y, w: Math.max(...q.map((v) => v.x + v.w)) - x, h: Math.max(...q.map((v) => v.y + v.h)) - y } }
  const hb = heads.length ? bounds(heads.map((h) => h.p)) : { x: b.x, y: b.y, w: b.w, h: Math.min(b.h, b.w) }
  // the heart is named, or it is the small ring in the middle
  if (!heads.some((h) => h.core) && heads.length > 1) {
    const small = heads.map((h) => ({ h, q: box(h.p) })).filter(({ q }) => q.w < hb.w * 0.62 && q.h < hb.h * 0.62 && q.w + q.h > (hb.w + hb.h) * 0.1 && Math.abs(q.x + q.w / 2 - hb.x - hb.w / 2) < hb.w * 0.2 && Math.abs(q.y + q.h / 2 - hb.y - hb.h / 2) < hb.h * 0.2).sort((p, q) => p.q.w * p.q.h - q.q.w * q.q.h)[0]
    if (small) small.h.core = true
  }
  const core = heads.find((h) => h.core), petals = heads.filter((h) => !h.core), cb = core && box(core.p), hp = parted ? undefined : o.parts.head, cp = parted ? undefined : o.parts.core
  const cx = cp?.[0] ?? (cb ? cb.x + cb.w / 2 : hp?.[0] ?? hb.x + hb.w / 2), cy = cp?.[1] ?? (cb ? cb.y + cb.h / 2 : hp?.[1] ?? hb.y + hb.h / 2)
  let rc = cp?.[2] ?? (cb ? (cb.w + cb.h) / 4 : 0)
  // every petal by its angle and its reach: a line that runs round the heart has several, any other is one petal
  let list: Petal[] = []
  const wreath: Path[] = [], gp = o.parts.petals
  for (const { p } of petals) {
    let far = 0, x = 0, y = 0
    for (let k = 0; k < p.length; k += 2) { far = Math.max(far, Math.hypot(p[k]! - cx, p[k + 1]! - cy)); x += p[k]! - cx; y += p[k + 1]! - cy }
    const bins = new Set<number>()
    for (let k = 0; k < p.length; k += 2) { const u = p[k]! - cx, v = p[k + 1]! - cy; if (Math.hypot(u, v) > far * 0.35) bins.add(Math.floor((Math.atan2(v, u) + Math.PI) * 3.8197)) }
    if (bins.size > 10) { wreath.push(p); continue }
    const l = Math.hypot(x, y) || 1, ux = x / l, uy = y / l
    let half = 0, near = Infinity
    for (let k = 0; k < p.length; k += 2) { const u = p[k]! - cx, v = p[k + 1]! - cy; half = Math.max(half, Math.abs(v * ux - u * uy)); near = Math.min(near, Math.hypot(u, v)) }
    // a loop keeps the shape it was given
    const n = p.length, loop = Math.hypot(p[0]! - p[n - 2]!, p[1]! - p[n - 1]!) < far * 0.5 && half > far * 0.1 && near < Math.max(rc * 1.5, far * 0.45)
    list.push({ a: Math.atan2(y, x), r: far, half: Math.max(half, far * 0.16), ...(loop && { shape: wound(p) }) })
  }
  const rim = wreath.length === 1 && petals.length === 1 && !parted ? wound(wreath[0]!) : wreath.length ? hull(petals.length > wreath.length && !core ? petals.map((q) => q.p) : wreath, 48) : petals.length ? hull(petals.map((q) => q.p), 36) : null
  const R = Math.max(5, hp?.[2] ?? Math.max(hb.w, hb.h) / 2, ...list.map((q) => q.r))
  // a scrap beside the heart is no petal
  const full = list.filter((q) => q.r > R * 0.42)
  if (full.length > 1) list = full
  if (gp) { list = []; for (let k = 0; k + 1 < gp.length; k += 2) list.push({ a: gp[k]!, r: gp[k + 1]! }) }
  else if (wreath.length && rim) {
    // what is left of the stalk is no petal
    const off = parted && line ? Math.atan2(line[1]! - cy, line[0]! - cx) : null, near = (a: number, z: number, by: number) => Math.abs(Math.sin((a - z) / 2)) < by
    list.push(...tips(rim, cx, cy, R * 0.1).filter((t) => !list.some((q) => near(q.a, t.a, 0.16)) && (off === null || !near(off, t.a, 0.2))))
  }
  const under = list.filter((t) => Math.sin(t.a) >= -0.2), cup = !core && !cp && wreath.length === 1 && rim && list.length - under.length >= 2 && list.length <= 6 && (under.length === 0 || (under.length === 1 && Math.sin(under[0]!.a) > 0.5)) && hb.h > hb.w * 0.62
  const type = o.parts.type?.[0] ?? (cup ? 1 : rc > R * 0.42 && (list.length >= 9 || list.length === 0) ? 2 : 0)
  const own = petals.find((h) => !h.s.neutral)?.s, c = own ? e.tinted(own.color) : !petals.length && o.tint ? e.tinted(o.tint) : e.role(type === 1 ? 'heart' : type === 2 ? 'sun' : 'petal')
  const green = stem.find((s) => !s.neutral) ? e.tinted(stem.find((s) => !s.neutral)!.color) : e.role('stem'), deep = mix(shade(green, -0.09), e.role('foliageDark'), 0.25), bright = mix(shade(green, 0.07), e.role('foliageLight'), 0.3)
  if (!rc) rc = R * (type === 2 ? 0.46 : 0.27)

  /* stem and leaves */
  const low = stem.length ? stem.reduce((p, q) => (q.box.y + q.box.h > p.box.y + p.box.h ? q : p)) : null, grown = ease(0.08, 0.4, im)
  if (!line && low) line = [...resample(low.pts, 26)]
  if (line && line[1]! > line[line.length - 1]!) line = [...reversed(path(line))]
  const floor = e.scene.mood === 'landscape' ? clamp(Math.max(e.ground.at(cx) + 24, cy + R * 2.1), cy + R * 1.3, 792) : Math.min(792, cy + R * 2.4)
  if (!line && grown > 0.05) { const f = o.parts.foot ?? (b.y + b.h > cy + R * 1.5 ? [cx + R * 0.05, b.y + b.h] : [cx + R * 0.14, cy + (floor - cy) * grown]); line = [cx, cy + R * 0.2, lerp(cx, f[0]!, 0.35) + R * 0.1, lerp(cy, f[1]!, 0.5), f[0]!, f[1]!] }
  const foot = line ? [line[line.length - 2]!, line[line.length - 1]!] : [cx, cy + R]
  if (line) {
    if (Math.hypot(line[0]! - cx, line[1]! - cy) > rc * 0.5 && type !== 1) line = [cx, cy, ...line]
    else if (type === 1) line = [cx, hb.y + hb.h * 0.8, ...line.filter((_, k) => line![(k & ~1) + 1]! > hb.y + hb.h * 0.92)]
    const w = clamp(R * 0.13, 4, 17), s = path(line)
    if (R > 22 && e.scene.mood === 'landscape') e.castShadow(foot[0]!, foot[1]!, R * 0.9)
    e.fill({ paths: [ribbon(curve(s, false, 3), (t) => w * (0.85 + 0.35 * t))], color: bright, color2: deep, grad: [cx - side * w, 0, cx + side * w * 1.4, 0], mat: Material.foliage, bulge: 0.7, detail: 0.8, flow: { mode: 'angle', at: [Math.PI / 2] } })
    const shapes: { p: Path; right: boolean; half: Path }[] = [], lp = o.parts.leaves
    const push = (x0: number, y0: number, x1: number, y1: number, w1: number) => shapes.push({ p: leafShape(x0, y0, x1, y1, w1, x1 > x0 ? -0.16 : 0.16), right: x1 > x0, half: leafShape(x0, y0, x1, y1, w1 * 0.55, (x1 > x0 ? -0.16 : 0.16) + (x1 > x0 ? 1 : -1) * w1 * 0.24) })
    if (lp) for (let k = 0; k + 3 < lp.length; k += 4) push(lp[k]!, lp[k + 1]!, lp[k + 2]!, lp[k + 3]!, 0.55)
    else if (leaves.length) for (const l of leaves) { if (l.closed) { shapes.push({ p: wound(l.pts), right: l.box.x + l.box.w / 2 > foot[0]!, half: cut(wound(l.pts), () => l.box.y + l.box.h * 0.52, 1) }) } else { const p = l.pts, n = p.length; push(p[0]!, p[1]!, p[n - 2]!, p[n - 1]!, 0.45) } }
    else if (grown > 0.05 && foot[1]! - cy > R * 1.35) {
      const at = (u: number) => { const y = lerp(cy + R, foot[1]!, u); let x = s[0]!; for (let k = 0; k < s.length - 2; k += 2) if (s[k + 1]! <= y && s[k + 3]! >= y) x = lerp(s[k]!, s[k + 2]!, (y - s[k + 1]!) / (s[k + 3]! - s[k + 1]! || 1)); return [x, y] as const }
      const room = foot[1]! - cy - R, l = Math.min(R * (type === 1 ? 1.5 : 0.95), room * 0.75) * grown
      if (type === 1) for (const q of [-1, 1]) { const [x, y] = at(0.97); push(x, y, x + q * l * 0.42, y - l * (q < 0 ? 1.05 : 0.85), 0.24) }
      else { const [x, y] = at(0.42), [x2, y2] = at(0.66); push(x, y, x - l, y - l * 0.42, 0.52); if (room > R * 0.9) push(x2, y2, x2 + l * 0.92, y2 - l * 0.5, 0.5) }
    }
    for (const q of shapes) {
      const lb = box(q.p)
      e.fill({ paths: [q.p], color: (q.right ? 1 : -1) * side < 0 ? bright : mix(bright, deep, 0.45), color2: deep, grad: [lb.x, lb.y, lb.x + lb.w * 0.4, lb.y + lb.h], mat: Material.foliage, bulge: 0.4, detail: 0.7, flow: { mode: 'angle', at: [q.right ? -0.4 : 0.4] } })
    }
    if (shapes.length && R > 44) e.fill({ paths: shapes.map((q) => q.half).filter((p) => p.length > 6), color: mix(deep, green, 0.3), mat: Material.foliage, detail: 0.8, flow: { mode: 'angle', at: [0.2] } })
  }

  /* the head */
  const warm = own ? shade(c, -0.07) : kindred(e, c, e.role('petalAlt')), pale = shade(c, 0.05)
  if (type === 1 && rim) {
    // a cup: the petals behind, then two at the sides, then the one in front
    const q = hb, mid = q.x + q.w / 2, tops = list.length ? list : [{ a: -2.2, r: R }, { a: -1.57, r: R }, { a: -0.9, r: R }]
    e.fill({ paths: [rim], color: shade(warm, -0.05), color2: mix(warm, green, 0.18), grad: [0, q.y, 0, q.y + q.h], mat: Material.object, bulge: 0.8, detail: 0.6, flow: { mode: 'flame', at: [mid, q.y + q.h, q.y], force: 0.8 } })
    const wing = (s: number) => cut(rim, (x) => q.y + q.h * (1.1 - 1.25 * clamp(((x - mid) * s) / (q.w * 0.5) + 0.2)), 1)
    for (const s of [side, -side]) { const p = wing(s); if (p.length > 8) e.fill({ paths: [p], color: s === side ? mix(c, warm, 0.7) : pale, color2: mix(c, warm, 0.5), grad: [mid + s * q.w * 0.5, q.y, mid, q.y + q.h], mat: Material.object, bulge: 0.6, detail: 0.6, flow: { mode: 'flame', at: [mid, q.y + q.h * 1.1, q.y - q.h * 0.2], force: 0.85 } }) }
    const near = tops.reduce((p, t) => (Math.abs(t.a + Math.PI / 2) < Math.abs(p.a + Math.PI / 2) ? t : p)), tx = cx + Math.cos(near.a) * near.r * 0.9, ty = Math.max(q.y + q.h * 0.1, cy + Math.sin(near.a) * near.r * 0.88)
    e.fill({ paths: [curve([tx, ty, mid + q.w * 0.25, q.y + q.h * 0.48, mid + q.w * 0.16, q.y + q.h * 0.86, mid, q.y + q.h * 0.98, mid - q.w * 0.17, q.y + q.h * 0.86, mid - q.w * 0.26, q.y + q.h * 0.48], true, 4)], color: shade(c, 0.07), color2: mix(c, warm, 0.45), grad: [mid - side * q.w * 0.2, ty, mid + side * q.w * 0.25, q.y + q.h], mat: Material.object, bulge: 0.75, detail: 0.6, flow: { mode: 'flame', at: [mid, q.y + q.h * 1.2, q.y - q.h * 0.3], force: 0.9 } })
    edge(e, i, { pts: rim, closed: true }, clamp(R * 0.05, 2.2, 5), c, 0.7)
    return footing(e, foot[0]!, foot[1]!, R * 0.7)
  }
  // a plain ring stands for a whole wreath of petals
  const lone = list.some((q) => q.half)
  if (list.length < 4 && !lone) {
    const n = type === 2 ? 15 : R > 30 ? 9 : 6, a0 = e.rnd()
    list = Array.from({ length: n }, (_, k) => { const a = a0 + (k / n) * Math.PI * 2; let r = R; if (rim) { r = 0; for (let q = 0; q < rim.length; q += 2) { const x = rim[q]! - cx, y = rim[q + 1]! - cy, l = Math.hypot(x, y); if ((x * Math.cos(a) + y * Math.sin(a)) / (l || 1) > 0.96) r = Math.max(r, l) } } return { a, r: r || R } })
  }
  list.sort((p, q) => p.a - q.a)
  const n = list.length, point = type === 2 ? 0.95 : clamp((n - 6) / 7) * 0.75
  const gapAt = (k: number) => { const a = list[k]!.a, z = list[(k + 1) % n]!.a; return n > 1 ? (((z - a) % 6.2832) + 6.2832) % 6.2832 : 6.2832 }
  const width = (k: number) => Math.min(1.15, (Math.min(gapAt(k), 1.6) + Math.min(gapAt((k - 1 + n) % n), 1.6)) / 2) * 0.5
  if (im > 0.15 || type === 2) {
    // a second ring looks out between the petals that were drawn; a wide gap gets as many as fit
    const t = type === 2 ? 1 : ease(0.15, 0.6, im), back: Path[] = [], slim = lone ? clamp(list.reduce((v, q) => v + (q.half ?? q.r * 0.4) / q.r, 0) / n, 0.16, 0.42) : 0
    list.forEach((q, k) => {
      // petals drawn one by one get company of their own kind
      const g = gapAt(k), z = list[(k + 1) % n]!, m = Math.max(1, slim ? Math.round(g / (slim * 2.1)) - 1 : Math.round(g / 0.85)), size = Math.min(q.r, z.r) * (slim ? 0.86 : 0.95)
      for (let j = 0; j < m; j++) back.push(petal(cx, cy, q.a + (slim ? (g * (j + 1)) / (m + 1) : (g * (j + (m > 1 ? 0.7 : 0.5))) / (m > 1 ? m + 0.4 : 1)), rc * 0.5, lerp(rc * 1.1, size, t), size * (slim || clamp(m > 1 ? 0.36 : width(k) * 0.76, 0.1, 0.42)), point))
    })
    e.fill({ paths: back, color: shade(warm, -0.07), color2: warm, grad: [cx, cy, rc, R], radial: true, mat: Material.object, bulge: 0.35, detail: 0.7, flow: { mode: 'rays', at: [cx, cy] } })
  }
  const shapes = list.map((q, k) => q.shape ?? petal(cx, cy, q.a, rc * 0.55, q.r, q.half ?? q.r * width(k) * (type === 2 ? 0.78 : 0.86), point))
  const radial = { grad: [cx, cy, rc * 0.7, R] as [number, number, number, number], radial: true, mat: Material.object }
  if (R < 24) e.fill({ ...radial, paths: shapes, color: mix(c, warm, 0.5), color2: pale, bulge: 0.5, detail: 0.9, flow: { mode: 'rays', at: [cx, cy] } })
  else shapes.forEach((p, k) => { const a = list[k]!.a, l = Math.cos(a) * kx + Math.sin(a) * ky; e.fill({ ...radial, paths: [p], color: shade(mix(c, warm, 0.55), l * 0.04), color2: shade(c, 0.035 + l * 0.055), bulge: 0.55, detail: 0.7, flow: { mode: 'angle', at: [a] } }) })
  // a fold down the middle of each petal of a large flower
  const fold = ease(0.2, 0.7, im)
  if (R > 64 && type !== 2 && fold > 0.05) e.fill({ paths: list.map((q) => ribbon([cx + Math.cos(q.a) * rc, cy + Math.sin(q.a) * rc, cx + Math.cos(q.a + 0.03) * q.r * 0.5, cy + Math.sin(q.a + 0.03) * q.r * 0.5, cx + Math.cos(q.a) * q.r * 0.8, cy + Math.sin(q.a) * q.r * 0.8], (u) => R * 0.05 * (1 - u) * fold + 0.6)), color: mix(c, warm, 0.8), mat: Material.object, detail: 0.9, flow: { mode: 'rays', at: [cx, cy] } })
  // the heart: a cushion lit from the same side as everything else
  const heart = core && !core.s.neutral && !(own && core.s.color.join() === own.color.join()) ? e.tinted(core.s.color) : e.role(type === 2 ? 'trunk' : 'pollen')
  e.fill({ paths: [core && core.s.closed && !parted ? wound(core.p) : circle(cx, cy, rc, 26)], color: shade(heart, 0.05), color2: shade(heart, -0.1), grad: [cx + kx * rc * 0.4, cy + ky * rc * 0.4, 0, rc * 1.25], radial: true, mat: Material.object, bulge: 0.8, detail: 0.9, flow: { mode: 'swirl', at: [cx, cy] } })
  if (rc > 15 && im > 0.2) {
    const dots: Path[] = []
    for (let k = 2; k < (rc > 34 ? 30 : 18); k++) { const a = k * 2.39996, q = rc * 0.86 * Math.sqrt(k / (rc > 34 ? 30 : 18)); dots.push(circle(cx + Math.cos(a) * q, cy + Math.sin(a) * q, clamp(rc * 0.06, 1.6, 5), 8)) }
    e.fill({ paths: dots, color: type === 2 ? mix(heart, c, 0.45) : shade(heart, -0.13), mat: Material.object, bulge: 0.5, detail: 1 })
  }
  if (line && im > 0.2) footing(e, foot[0]!, foot[1]!, R * 0.6)
  // petals that were drawn keep their line, unless it would single out two or three among painted ones
  const looped = list.filter((q) => q.shape), firm = looped.length >= n * 0.7 ? 1 : 1 - ease(0.2, 0.55, im)
  if (R > 40 && firm > 0.1) for (const q of looped) edge(e, i, { pts: q.shape!, closed: true }, clamp(R * 0.02, 1.6, 3) * firm, c, 0.9)
  if (R > 40 && im < 0.35) for (const p of wreath) edge(e, i, { pts: p, closed: true }, 3, c)
  const known = new Set<CleanStroke>([...stem, ...leaves, ...heads.map((h) => h.s)])
  for (const s of all) if (!known.has(s)) e.trace(o, i, green, (q) => q === s, clamp(R * 0.05, 2.5, 5))
}

/** Zigzags and strokes become blades: dark ones behind, light ones in front, all rooted where they were drawn. */
/** Yellow strokes that stand in a field are ripe corn. */
export const ripe = (o: SceneObject): boolean => o.kind === 'grass' && o.tint !== null && o.tint[0] > 0.6 && o.tint[1] > 0.42 && o.tint[0] > o.tint[1] && o.tint[2] < o.tint[1] * 0.75

/** Stalks with their ears, bowed by the wind: the ones that were drawn, and by and by the field they stand in. */
function corn(e: Easel, ups: { x: number; y: number; l: number; lean: number }[], tall: number, c: RGB) {
  const im = e.scene.imagination, grown = ease(0.12, 0.75, im), bow = (0.12 + 0.24 * e.storm) * (e.scene.key[0] > 0 ? -1 : 1), wet = e.scene.objects.filter((o) => o.kind === 'path' || o.kind === 'water').map((o) => o.box)
  const stalks: Path[] = [], ears: Path[] = [], lit: Path[] = [], beards: Path[] = []
  const one = (x: number, y: number, l: number, lean: number, near: boolean, r: () => number) => {
    const k = lean + bow * (0.7 + 0.6 * r()), nx = x + k * l * 0.62, ny = y - l * 0.76, w = clamp(l * 0.028, 1.4, 4), a = Math.atan2(-1, k * 2.1), len = l * 0.3, ex = nx + Math.cos(a) * len * 0.5, ey = ny + Math.sin(a) * len * 0.5
    stalks.push(ribbon([x, y, x + k * l * 0.16, y - l * 0.4, nx, ny], (t) => w * (1.15 - 0.4 * t)))
    ;(near ? lit : ears).push(ellipse(ex, ey, len * 0.54, l * 0.052 + 0.8, a, 10))
    if (l > 44) for (const d of [-0.22, 0, 0.22]) { const b = a + d, tx = nx + Math.cos(a) * len * 0.9, ty = ny + Math.sin(a) * len * 0.9; beards.push(path([tx - w * 0.4, ty, tx + Math.cos(b) * l * 0.2, ty + Math.sin(b) * l * 0.2, tx + w * 0.4, ty])) }
  }
  // strokes that stand together are one patch; between two patches nothing is sown
  const row = [...ups].sort((p, q) => p.x - q.x), gaps = row.slice(1).map((u, k) => u.x - row[k]!.x).sort((p, q) => p - q), wide = Math.max(110, (gaps[gaps.length >> 1] ?? 0) * 2.3), patches: (typeof ups)[] = []
  for (const u of row) { const last = patches[patches.length - 1], z = last?.[last.length - 1]; if (z && u.x - z.x < wide) last!.push(u); else patches.push([u]) }
  if (grown > 0.04) for (const [n, p] of patches.entries()) {
    const x0 = p[0]!.x - tall * 0.5, x1 = p[p.length - 1]!.x + tall * 0.5, r = e.fork(20 + n), many = clamp(Math.round((x1 - x0) / (tall * 0.15)), 5, 24)
    for (const [dy, size] of [[-0.3, 0.74], [-0.12, 0.86], [0.12, 0.98]] as const) for (let k = 0; k < many; k++) {
      const x = lerp(x0, x1, (k + r()) / many), foot = p.reduce((m, u) => (Math.abs(u.x - x) < Math.abs(m.x - x) ? u : m)).y + tall * dy + (r() - 0.5) * tall * 0.14, l = tall * size * (0.8 + 0.35 * r()) * grown, lean = (r() - 0.5) * 0.22
      if (wet.some((b) => x > b.x - 8 && x < b.x + b.w + 8 && foot > b.y && foot < b.y + b.h + 20)) continue
      one(x, foot, l, lean, dy > 0, r)
    }
  }
  const r = e.fork(3)
  for (const u of ups) one(u.x, u.y, u.l, u.lean, true, r)
  const up = { mat: Material.foliage, detail: 0.9, flow: { mode: 'angle' as const, at: [-Math.PI / 2] as [number] } }, y = Math.max(...ups.map((u) => u.y))
  e.fill({ ...up, paths: stalks, color: mix(shade(c, -0.03), e.role('grass'), 0.34), color2: mix(shade(c, -0.1), e.role('foliageDark'), 0.3), grad: [0, y - tall * 0.8, 0, y] })
  if (beards.length) e.fill({ ...up, paths: beards.map(wound), color: mix(shade(c, 0.05), e.role('path'), 0.3) })
  if (ears.length) e.fill({ ...up, paths: ears, color: mix(shade(c, -0.07), e.role('trunk'), 0.2), bulge: 0.5 })
  e.fill({ ...up, paths: lit, color: shade(c, 0.04), color2: mix(shade(c, -0.05), e.role('trunk'), 0.12), grad: [0, y - tall * 1.15, 0, y - tall * 0.6], bulge: 0.6 })
}

export function grass(e: Easel, o: SceneObject, i: number) {
  const c = paintOf(e, o, 'grass'), im = e.scene.imagination, ups: { x: number; y: number; l: number; lean: number }[] = []
  for (const s of strokesOf(e, o)) {
    if (!s.thin) continue
    const p = s.raw, n = p.length / 2, v = new Float32Array(n)
    for (let k = 0; k < n; k++) v[k] = -p[k * 2 + 1]!
    const t = turns(v, Math.max(5, s.box.h * 0.22)), floor = s.box.y + s.box.h
    if (s.box.h < 9 && s.box.w > 30) { e.trace(o, i, c, (q) => q === s); continue }
    t.forEach((q, k) => {
      if (!q.high) return
      // a blade grows from the valley beside its tip
      const a = t[k - 1], z = t[k + 1], rx = a && z ? (p[a.i * 2]! + p[z.i * 2]!) / 2 : p[(a ?? z ?? { i: q.i ? 0 : n - 1 }).i * 2]!, ry = a && z ? Math.max(p[a.i * 2 + 1]!, p[z.i * 2 + 1]!) : a || z ? p[(a ?? z)!.i * 2 + 1]! : floor
      const x = p[q.i * 2]!, y = p[q.i * 2 + 1]!, l = Math.max(8, ry - y)
      ups.push({ x: rx, y: ry, l, lean: clamp((x - rx) / l, -1.6, 1.6) })
    })
  }
  if (!ups.length) return e.trace(o, i, c)
  const many = ups.length, tall = ups.reduce((n, u) => n + u.l, 0) / many
  if (ripe(o) && tall > 26) return corn(e, ups, tall, c)
  const w = clamp(tall * 0.085, 3, 9), d = e.depth(o.box.y + o.box.h) * 0.4
  const back = e.far(mix(shade(c, -0.09), e.role('foliageDark'), 0.35), d), lit = e.far(mix(shade(c, 0.06), e.role('foliageLight'), 0.35), d), up = { mat: Material.foliage, detail: 0.85, flow: { mode: 'angle' as const, at: [-Math.PI / 2] as [number] } }
  const grown = ease(0.15, 0.9, im), more: Path[] = []
  if (grown > 0.05) for (const u of ups) for (let k = 0; k < 2; k++) more.push(blade(u.x + (e.rnd() - 0.5) * tall * 0.4, u.y + 3, u.l * (0.5 + 0.4 * e.rnd()) * grown, u.lean + (e.rnd() - 0.5) * 0.7, w * grown))
  if (more.length) e.fill({ ...up, paths: more, color: back })
  const main = ups.map((u) => blade(u.x, u.y + 3, u.l, u.lean, w * 1.15))
  e.fill({ ...up, paths: main.filter((_, k) => k % 3), color: e.far(c, d) })
  e.fill({ ...up, paths: main.filter((_, k) => k % 3 === 0), color: lit })
}

/** Cap and stem that were drawn in one line, parted where the outline turns in on both sides of the stem: the deepest pair of corners with little between them. */
function parted(p: Path): { cap: Path; stem: Path } | null {
  const b = box(p), q = around(p, Math.max(3, (length(p) + Math.hypot(p[0]! - p[p.length - 2]!, p[1]! - p[p.length - 1]!)) / 60)), n = q.length >> 1, at = (i: number) => ((i % n) + n) % n * 2
  const dent = Array.from({ length: n }, (_, i) => { const o = at(i - 3), k = at(i), m = at(i + 3), ax = q[k]! - q[o]!, ay = q[k + 1]! - q[o + 1]!, cx = q[m]! - q[k]!, cy = q[m + 1]! - q[k + 1]!; return clamp(-Math.atan2(ax * cy - ay * cx, ax * cx + ay * cy) / 1.5, -0.4, 1) })
  let f = 0, best = 0, A = 0, Z = 0
  for (let i = 1; i < n; i++) if (q[i * 2 + 1]! > q[f * 2 + 1]!) f = i
  for (let a = 1; a < n * 0.5; a++) for (let z = 1; z < n * 0.5 && a + z < n * 0.66; z++) {
    const i = at(f + a), j = at(f - z), chord = Math.hypot(q[i]! - q[j]!, q[i + 1]! - q[j + 1]!), drop = q[f * 2 + 1]! - (q[i + 1]! + q[j + 1]!) / 2, v = dent[i / 2]! + dent[j / 2]! - (1.8 * chord) / b.w
    if (v > best && chord < b.w * 0.66 && drop > b.h * 0.12 && drop > chord * 0.3) { best = v; A = a; Z = z }
  }
  if (!A) return null
  const pick = (from: number, to: number) => path(Array.from({ length: to - from + 1 }, (_, k) => [q[at(from + k)]!, q[at(from + k) + 1]!]).flat())
  return { cap: pick(f + A, f + n - Z), stem: pick(f - Z, f + A) }
}

/** Left and right side of a stem at nine heights, whether it was drawn as one line, two, a box or only as a stroke. Where a line stops short, the other one leads on. */
function sides(lines: Path[], y0: number, y1: number, slim: number): [number, number][] {
  const rows = Array.from({ length: 9 }, (_, k): [number, number] | null => {
    const y = lerp(y0, y1 - (y1 - y0) * 0.05, k / 8), xs: number[] = []
    for (const p of lines) for (let q = 2; q < p.length; q += 2) { const a = p[q - 1]!, c = p[q + 1]!; if (a > y !== c > y) xs.push(lerp(p[q - 2]!, p[q]!, (y - a) / (c - a))) }
    return xs.length ? [Math.min(...xs), Math.max(...xs)] : null
  })
  const widths = rows.flatMap((r) => (r && r[1] - r[0] > slim * 0.35 ? [r[1] - r[0]] : [])).sort((a, b) => a - b), full = widths[widths.length >> 1] ?? 0
  if (!rows.some(Boolean)) return []
  if (!full) { const mid = (r: [number, number]) => (r[0] + r[1]) / 2; let x = mid(rows.find(Boolean)!); return rows.map((r) => { if (r) x = mid(r); return [x - slim / 2, x + slim / 2] }) }
  const whole = (r: [number, number] | null | undefined): r is [number, number] => !!r && r[1] - r[0] > full * 0.45
  let last = rows.find(whole)!
  const out = rows.map((r): [number, number] => { if (whole(r)) return (last = r); const x = r && (r[0] + r[1]) / 2; return (last = x === null ? last : Math.abs(x - last[0]) < Math.abs(x - last[1]) ? [x, x + full] : [x - full, x]) })
  for (let t = 0; t < 2; t++) for (const j of [0, 1] as const) { const v = out.map((r) => r[j]); for (let k = 1; k < 8; k++) out[k]![j] = (v[k - 1]! + 2 * v[k]! + v[k + 1]!) / 4 }
  return out
}

/** A cap over a pale stem, both as they were drawn: gills in the shade under the rim, spots, a ring, and grass round the foot. */
export function mushroom(e: Easel, o: SceneObject, i: number) {
  const all = strokesOf(e, o), b = o.box, side = lee(e), im = e.scene.imagination, size = (s: CleanStroke) => s.box.w * s.box.h, g = o.parts.cap
  const spots = playing(e, o, 'spot'), named = playing(e, o, 'stem', 'trunk'), caps = playing(e, o, 'cap').filter((s) => s.box.w > b.w * 0.4), main = [...(caps.length ? caps : all.filter((s) => !spots.includes(s) && !named.includes(s)))].sort((p, q) => size(q) - size(p))[0]
  let shape = main?.closed ? wound(main.pts) : o.outline && box(o.outline).w > b.w * 0.6 ? wound(o.outline) : main && main.box.w > b.w * 0.6 ? wound(path([...main.pts])) : hull(all.map((s) => s.pts), 36)
  if (shape.length < 12 || box(shape).h < b.h * 0.1) shape = g ? ellipse(g[0]!, g[1]!, g[2]!, g[3]!, 0, 36) : ellipse(b.x + b.w / 2, b.y + b.h * 0.3, b.w / 2, b.h * 0.3, 0, 36)
  const down = box(shape), whole = down.y + down.h > b.y + b.h * 0.9, two = whole ? parted(shape) : null, cap = two?.cap ?? (whole && !named.length ? cut(shape, () => down.y + down.h * 0.56, -1) : shape), q = box(cap), rest = all.filter((s) => s !== main && !same(o, s) && !named.includes(s) && !spots.includes(s))
  const loose = rest.filter((s) => s.box.y + s.box.h > q.y + q.h * 1.12 && s.box.h > b.h * 0.12), lines = [...named, ...loose].map((s) => (s.closed ? path([...s.pts, s.pts[0]!, s.pts[1]!]) : s.pts))
  if (two) lines.push(two.stem)
  // the rim runs between the lowest points of its two ends, a little higher toward us, unless a line was drawn for it
  const low = (a: number, z: number) => { let y = q.y; for (let k = 0; k < cap.length; k += 2) if (cap[k]! >= q.x + q.w * a && cap[k]! <= q.x + q.w * z) y = Math.max(y, cap[k + 1]!); return y }
  const yl = low(0, 0.07), yr = low(0.93, 1), level = (x: number) => lerp(yl, yr, clamp((x - q.x) / q.w)), across = rest.find((s) => !s.closed && !loose.includes(s) && s.box.w > q.w * 0.6 && s.box.h < s.box.w * 0.34 && s.box.y > q.y + q.h * 0.3)
  const onCap = [...spots, ...rest.filter((s) => s !== across && !loose.includes(s) && s.box.y + s.box.h / 2 < q.y + q.h && s.box.w < q.w * 0.6)], bow = q.h * (onCap.some((s) => s.box.y + s.box.h > level(s.box.x + s.box.w / 2) - q.h * 0.1) ? 0.03 : 0.11)
  const ruled = across && heightOf(across.pts[0]! > across.pts[across.pts.length - 2]! ? reversed(across.pts) : across.pts, level(q.x + q.w)), rim = (x: number) => { const u = (x - q.x) / q.w; return ruled ? ruled(x) : level(x) - bow * (1 - (2 * u - 1) ** 2) }
  // the stem
  const t = o.parts.stem, foot = t ? t[2]! : lines.length ? Math.max(...lines.map((p) => { const r = box(p); return r.y + r.h })) : Math.max(b.y + b.h, q.y + q.h * 1.8), mid = t ? t[0]! : q.x + q.w / 2, sag = edge2(cap, mid)?.[1] ?? q.y + q.h
  let y0 = Math.min(sag, foot - 8), rows = t ? Array.from({ length: 9 }, (): [number, number] => [t[0]! - t[3]! / 2, t[0]! + t[3]! / 2]) : sides(lines, y0 + 2, foot, q.w * 0.24)
  if (!rows.length) rows = Array.from({ length: 9 }, (_, k): [number, number] => { const r = q.w * (0.115 + 0.035 * (k / 8 - 0.4) ** 2 * 4); return [mid - r, mid + r] })
  const [l0, r0] = rows[0]!, [l1, r1] = rows[8]!, x = (l1 + r1) / 2, w = rows.reduce((m, r) => m + r[1] - r[0], 0) / 9, neck = (l0 + r0) / 2
  y0 = edge2(cap, neck)?.[1] ?? y0
  const c = paintOf(e, o, 'mushroom', 'cap'), pale = e.color(o, 'cloud', 'stem'), flesh = mix(pale, e.role('path'), 0.22), brown = !!o.tint && hue(c) > 35 && hue(c) < 95 && lightness(c) < 0.66 && chroma(c) < 0.13
  const yOf = (k: number) => lerp(y0, foot - (foot - y0) * 0.05, k / 8), up = Math.min(y0, rim(neck)) - q.h * 0.04
  e.castShadow(x, foot, Math.max(q.w * 0.72, (r1 - l1) * 1.2))
  e.fill({ paths: [wound(curve([l0, up, ...rows.flatMap((r, k) => [r[0], yOf(k)]), lerp(l1, r1, 0.22), foot, x, foot + w * 0.05, lerp(l1, r1, 0.78), foot, ...[...rows.keys()].reverse().flatMap((k) => [rows[k]![1], yOf(k)]), r0, up], true, 3))], color: shade(flesh, 0.03), color2: mix(flesh, e.role('shadow'), 0.32), grad: [x - side * w * 0.5, 0, x + side * w * 0.6, 0], mat: Material.object, bulge: 0.8, detail: 0.6, flow: { mode: 'angle', at: [Math.PI / 2] } })
  const tall = foot - y0
  if (tall > 18) {
    // the cap keeps the light from the upper part of it
    const at = (k: number) => rows[k]!
    e.fill({ paths: [wound(path([at(0)[0], up, at(0)[1], up, at(1)[1], yOf(1), lerp(at(2)[0], at(2)[1], side > 0 ? 0.98 : 0.6), yOf(side > 0 ? 2 : 1.5), lerp(at(1)[0], at(1)[1], 0.5), yOf(1.4), lerp(at(2)[0], at(2)[1], side > 0 ? 0.4 : 0.02), yOf(side > 0 ? 1.5 : 2), at(1)[0], yOf(1)]))], color: mix(flesh, e.role('shadow'), 0.42), mat: Material.object, detail: 0.7, flow: { mode: 'angle', at: [0.05] } })
    // the skirt of a slender one; a stout stem is better left alone
    const k = ease(0.35, 0.7, im) * (1 - ease(0.31, 0.43, w / q.w))
    if (w * k > 16 && tall > w * 0.8 && !brown) {
      const y = yOf(1.5), cx = (rows[2]![0] + rows[2]![1]) / 2, r0 = w * 0.51, r1 = w * (0.54 + 0.16 * k), h = Math.min(w * 0.42, tall * 0.2) * (0.6 + 0.4 * k), sway = e.fork(7), frill = Array.from({ length: 7 }, (_, j) => { const u = 1 - j / 3; return [cx + r1 * u * (1 - 0.06 * sway()), y + h * (0.86 + 0.3 * Math.sqrt(1 - u * u) + (j % 2 ? 0.13 : -0.05))] }).flat()
      const skirt = (d: number) => wound(curve([cx - r0, y, cx, y + h * 0.16, cx + r0, y, ...frill].map((v, j) => (j % 2 && j > 5 ? v + d : v)), true, 3))
      e.fill({ paths: [skirt(h * 0.34)], color: mix(flesh, e.role('shadow'), 0.4), mat: Material.object, detail: 0.8, flow: { mode: 'angle', at: [0] } })
      e.fill({ paths: [skirt(0)], color: shade(flesh, 0.05), color2: mix(flesh, e.role('shadow'), 0.24), grad: [cx - side * r1, 0, cx + side * r1, 0], mat: Material.object, bulge: 0.4, detail: 0.8, flow: { mode: 'angle', at: [0] } })
    }
  }
  // the underside as far as it was drawn; a flat cap shows a little of its gills as well
  const hangs = Math.max(...[0.25, 0.4, 0.6, 0.75].map((u) => (edge2(cap, q.x + q.w * u)?.[1] ?? 0) - level(q.x + q.w * u))) / q.h, gills = [wound(cap)], cx = q.x + q.w / 2
  if (hangs < 0.07 && q.w > 50) gills.push(wound(ellipse(cx, level(cx) - q.h * 0.05, q.w * 0.45, Math.max(4, q.h * 0.12), Math.atan2(yr - yl, q.w), 26)))
  e.fill({ paths: gills, color: mix(flesh, e.role(brown ? 'ground' : 'trunk'), 0.35), color2: mix(flesh, e.role('shadow'), 0.5), grad: [cx - side * q.w * 0.5, 0, cx + side * q.w * 0.5, 0], mat: Material.object, detail: 0.8, flow: { mode: 'rays', at: [neck, rim(neck) - q.h * 0.3] } })
  const top = cut(cap, rim, -1), dome = top.length > 10 ? top : cap
  e.fill({ paths: [dome], color: shade(c, 0.07), color2: mix(shade(c, -0.11), e.role('shadow'), 0.15), grad: [q.x + q.w * (0.5 - side * 0.3), q.y + q.h * 0.1, q.x + q.w * (0.5 + side * 0.4), level(cx)], mat: Material.object, bulge: 0.9, detail: 0.5, flow: { mode: 'contour', force: 0.85 } })
  // what was drawn on it keeps its shape and stays on the cap; a line that does not curl is a line
  const inCap = (p: Path) => cut(cut(p, (u) => (edge2(cap, u)?.[0] ?? 9999) + q.h * 0.012, 1), (u) => (edge2(cap, u)?.[1] ?? -9999), -1), curled = (s: CleanStroke) => { const p = s.pts, n = p.length; return s.closed || Math.hypot(p[n - 2]! - p[0]!, p[n - 1]! - p[1]!) < Math.hypot(s.box.w, s.box.h) * 0.82 }
  const round = onCap.filter(curled), strokes = [...onCap.filter((s) => !curled(s)), ...rest.filter((s) => s !== across && !loose.includes(s) && !onCap.includes(s))], grown = ease(0.3, 0.7, im), jit = e.fork(4)
  const flecks = round.length ? round.map((s) => inCap(s.closed && s.box.w > 8 && s.box.h > 8 ? wound(s.pts) : ellipse(s.box.x + s.box.w / 2, s.box.y + s.box.h / 2, Math.max(3.5, s.box.w / 2), Math.max(3, s.box.h / 2), 0, 18)))
    : o.parts.spots ? Array.from({ length: Math.floor(o.parts.spots.length / 3) }, (_, k) => circle(o.parts.spots![k * 3]!, o.parts.spots![k * 3 + 1]!, o.parts.spots![k * 3 + 2]!, 18))
    : grown > 0.05 && q.w > 44 && !strokes.length && !brown ? ([[0.5, 0.22, 0.085], [0.27, 0.45, 0.07], [0.74, 0.43, 0.074], [0.47, 0.64, 0.058], [0.13, 0.76, 0.04], [0.88, 0.74, 0.04], [0.65, 0.8, 0.042], [0.31, 0.85, 0.034]] as const).slice(0, q.w > 130 ? 8 : 4).map(([u0, v0, r]) => {
      // smaller and narrower where the cap turns away
      const u = u0 + 0.05 * (jit() - 0.5), v = v0 + 0.06 * (jit() - 0.5), px = q.x + q.w * u, y = lerp(edge2(cap, px)?.[0] ?? q.y, rim(px), v), d = Math.abs(2 * u - 1), rr = Math.min(q.w, q.h * 1.9) * r * grown
      return inCap(ellipse(px, y, rr * (1 - 0.45 * d * d), rr * (0.82 - 0.22 * v), (2 * u - 1) * 0.5, 18))
    }) : []
  const shown = flecks.filter((p) => p.length > 8)
  if (shown.length) e.fill({ paths: shown, color: mix(e.role('cloud'), c, 0.08), mat: Material.object, bulge: 0.6, detail: 0.9, flow: { mode: 'contour' } })
  if (strokes.length) e.fill({ paths: strokes.map((s) => ribbon(resample(s.pts, 9), (u) => Math.max(3, q.w * 0.016) * (0.4 + Math.sin(Math.PI * u)))), color: mix(c, e.role('cloud'), 0.55), mat: Material.object, detail: 0.9, flow: { mode: 'contour' } })
  const line = clamp(q.w * 0.022, 2.2, 5), across2 = path(Array.from({ length: 19 }, (_, k) => q.x + q.w * lerp(0.012, 0.988, k / 18)).flatMap((u) => [u, rim(u)]))
  edge(e, i, { pts: cap, closed: true }, line, c, 0.85)
  if (q.w > 50) edge(e, i, { pts: across2, closed: false }, line * 0.7, c, 0.7)
  footing(e, x, foot, Math.max(w * 1.3, q.w * 0.4))
}

/** Round, dimpled at the stalk, lit on one cheek and blushing on the other. */
export function apple(e: Easel, o: SceneObject, i: number) {
  const all = strokesOf(e, o), size = (b: { w: number; h: number }) => b.w * b.h, big = [...all].sort((p, q) => size(q.box) - size(p.box))[0], named = playing(e, o, 'body', 'outline')[0]
  const body = named && big && size(named.box) > size(big.box) * 0.45 ? named : big, whole = o.outline && size(box(o.outline)) > size(o.box) * 0.35 ? o.outline : null
  const shape = body?.closed ? wound(body.pts) : whole ? wound(whole) : body && body.box.w > o.box.w * 0.6 ? wound(body.pts) : hull(all.map((s) => s.pts), 32), q = box(shape), g = o.parts.body
  const cx = g?.[0] ?? q.x + q.w / 2, w = q.w, h = q.h, side = lee(e), c = paintOf(e, o, 'fruit', 'body', 'outline'), small = w < 34
  // the dimple is where the outline dips between its two shoulders
  let dip = q.y + h * 0.06
  for (let k = 0; k < shape.length; k += 2) if (Math.abs(shape[k]! - cx) < w * 0.05 && shape[k + 1]! < q.y + h * 0.4) dip = Math.max(dip, shape[k + 1]!)
  e.castShadow(cx, q.y + h * 0.97, w * 0.92, h * 0.1)
  const blush = isGreen(c) ? mix(c, e.role('sun'), 0.4) : mix(shade(c, 0.06), e.role('sun'), 0.3)
  e.fill({ paths: [shape], color: shade(c, 0.05), color2: mix(shade(c, -0.12), e.role('shadow'), 0.2), grad: [q.x + w * (0.5 - side * 0.3), q.y + h * 0.15, q.x + w * (0.5 + side * 0.42), q.y + h * 0.95], mat: Material.object, bulge: 1, detail: 0.45, flow: { mode: 'contour', force: 0.8 } })
  if (!small) {
    // the cheek melts into the colour that lies under it
    const lx = q.x + w * (0.5 - side * 0.2), rl = Math.min(w * 0.23, h * 0.29), lit = ellipse(lx, q.y + h * 0.42, rl, rl, 0, 26), ly = q.y + h * 0.42, under = mix(shade(c, 0.05), mix(shade(c, -0.12), e.role('shadow'), 0.2), 0.27)
    for (let k = 0; k < 52; k += 2) { let t = 1; while (t > 0.3 && !inside(shape, lx + (lit[k]! - lx) * (t + 0.08), ly + (lit[k + 1]! - ly) * (t + 0.08))) t -= 0.07; lit[k] = lx + (lit[k]! - lx) * t; lit[k + 1] = ly + (lit[k + 1]! - ly) * t }
    e.fill({ paths: [lit], color: blush, color2: under, grad: [lx, q.y + h * 0.42, rl * 0.05, rl * 0.98], radial: true, mat: Material.object, bulge: 0.8, detail: 0.5, flow: { mode: 'angle', at: [Math.PI / 2 + side * 0.3], force: 0.7 } })
    e.fill({ paths: [lens(cx, dip + h * 0.035, w * 0.34, h * 0.1, -h * 0.02)], color: mix(shade(c, -0.14), e.role('foliageDark'), 0.35), mat: Material.object, detail: 0.8, flow: { mode: 'angle', at: [0] } })
    // light thrown back up from the table
    e.fill({ paths: [cut(ellipse(q.x + w * (0.5 + side * 0.06), q.y + h * 0.52, w * 0.42, h * 0.42, 0, 30), (x) => q.y + h * (0.82 + 0.06 * Math.abs((x - cx) / w)), 1)].filter((p) => p.length > 6), color: mix(shade(c, -0.05), e.scene.mood === 'still' ? e.role('table') : e.land(q.y + h), 0.35), mat: Material.object, detail: 0.6, flow: { mode: 'angle', at: [0], force: 0.6 } })
  }
  const st = playing(e, o, 'stem').length ? playing(e, o, 'stem') : all.filter((s) => s !== body && !same(o, s) && !s.closed && s.box.y < q.y + h * 0.2 && s.role === ''), lf = playing(e, o, 'leaf').length ? playing(e, o, 'leaf') : all.filter((s) => s !== body && !same(o, s) && s.closed && s.box.y < q.y + h * 0.2 && s.role === '')
  const line = o.parts.stem ?? (st[0] ? [...resample(st[0].pts[1]! > st[0].pts[st[0].pts.length - 1]! ? st[0].pts : reversed(st[0].pts), 12)] : e.scene.imagination > 0.1 ? [cx, dip + h * 0.04, cx + w * 0.02, dip - h * 0.07, cx + w * 0.07, dip - h * 0.17] : null)
  if (line && line.length >= 4) { line[1] = Math.max(line[1]!, dip + h * 0.03); e.fill({ paths: [ribbon(line, (t) => clamp(w * 0.036, 2.6, 9) * (0.85 + 0.5 * t))], color: e.color(o, 'trunk', 'stem'), mat: Material.wood, bulge: 0.6, detail: 0.9, flow: { mode: 'contour' } }) }
  const green = e.color(o, 'foliageLight', 'leaf'), lp = o.parts.leaf
  const leaves = lp ? [leafShape(lp[0]!, lp[1]!, lp[2]!, lp[3]!, 0.5)] : lf.length ? lf.map((s) => wound(s.pts)) : line && e.scene.imagination > 0.4 && !small ? [leafShape(line[line.length - 2]! - w * 0.02, line[line.length - 1]! + h * 0.05, line[line.length - 2]! + w * 0.26 * ease(0.4, 0.8, e.scene.imagination), line[line.length - 1]! + h * 0.01, 0.5)] : []
  for (const p of leaves) { const lb = box(p); e.fill({ paths: [p], color: shade(green, 0.04), color2: mix(green, e.role('foliageDark'), 0.55), grad: [lb.x, lb.y, lb.x + lb.w * 0.35, lb.y + lb.h], mat: Material.foliage, bulge: 0.4, detail: 0.8, flow: { mode: 'angle', at: [-0.2] } }) }
  if (!small) e.fill({ paths: [ellipse(q.x + w * (0.5 - side * 0.24), q.y + h * 0.29, w * 0.045, h * 0.065, side * 0.5, 14)], color: mix(e.role('cloud'), c, 0.18), mat: Material.object, detail: 1 })
  edge(e, i, { pts: shape, closed: true }, clamp(w * 0.022, 2.2, 5.4), c, 0.8)
  for (const s of all) if (s !== body && !same(o, s) && !st.includes(s) && !lf.includes(s)) e.trace(o, i, c, (z) => z === s)
}

