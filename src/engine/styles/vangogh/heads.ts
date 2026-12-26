/**
 * Heads under the reed pen, after his Zouave of 1888: eyes, brows and mouth are the darkest and firmest lines on the sheet, the skin is
 * nearly bare paper, and the hair a dark mass. An eye is a closed line with a black pupil and nothing else in it.
 */
import { BEASTS } from '../../beasts.ts'
import { hex, mix, rng, toLab } from '../../color.ts'
import { path } from '../../shapes.ts'
import { Material, type Composition, type Fill, type Line, type Path, type RGB, type Scene } from '../../types.ts'
import { type Dabs, jit } from './dabs.ts'
import { Foot } from './hand.ts'
import { nib, quiet } from './lines.ts'
import { boxOf, groundOf, type Pay, under } from './marks.ts'
import { headsOf } from './people.ts'

/** Whoever has a head with eyes in it. */
export const HEADED = new Set<string>(['face', 'figure', 'bird', 'fish', 'snowman', 'duck', 'snail', ...BEASTS])
const INK = hex('#17120b'), PAPER = hex('#f6f1e2'), HAIR = hex('#2a1d12'), lightness = (c: RGB) => toLab(c)[0]
type Box = ReturnType<typeof boxOf>
const wide = (b: Box) => b[2] - b[0], high = (b: Box) => b[3] - b[1], midX = (b: Box) => (b[0] + b[2]) / 2, midY = (b: Box) => (b[1] + b[3]) / 2
const over = (b: Box, x: number, y: number, by = 0) => x > b[0] - by && x < b[2] + by && y > b[1] - by && y < b[3] + by

/** Fills a small shape with ink: the pen goes to and fro along it, one line beside the other. */
function solid(p: Path, thick: number): Path[] {
  const b = boxOf(p), flat = wide(b) >= high(b), u0 = flat ? b[0] : b[1], u1 = flat ? b[2] : b[3], n = Math.max(3, Math.min(14, Math.ceil((u1 - u0) / 7))), low: number[] = [], top: number[] = [], us: number[] = []
  for (let k = 0; k <= n; k++) {
    const u = u0 + (u1 - u0) * (0.04 + (0.92 * k) / n)
    let a = 1e9, z = -1e9
    for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) { const s = flat ? p[j]! : p[j + 1]!, t = flat ? p[i]! : p[i + 1]!, v = flat ? p[j + 1]! : p[j]!, w = flat ? p[i + 1]! : p[i]!; if (s > u !== t > u) { const q = v + ((w - v) * (u - s)) / (t - s); a = Math.min(a, q); z = Math.max(z, q) } }
    if (z >= a) { us.push(u); low.push(a); top.push(z) }
  }
  if (us.length < 2) return []
  const most = Math.max(...top.map((z, k) => z - low[k]!)), lanes = Math.max(1, Math.round(most / (thick * 0.8)))
  return Array.from({ length: lanes }, (_, l) => { const t = (l + 0.5) / lanes; return path(us.flatMap((u, k) => { const v = low[k]! + (top[k]! - low[k]!) * t; return flat ? [u, v] : [v, u] })) })
}
const ring = (p: Path): Path => path([...p, p[0]!, p[1]!, p[2]!, p[3]!])

export function zouave(scene: Scene, comp: Composition) {
  // one look at everything, however many there are
  const faces = new Map(headsOf(scene, comp).map((h) => [h.i, h])), small = new Map<number, { f: Fill; b: Box }[]>(), written = new Map<number, Line[]>(), bare = new Set<Fill>(), gone = new Set<Line>(), fresh: Line[] = [], lower: ReturnType<typeof headsOf> = [], put = <T>(m: Map<number, T[]>, k: number, v: T) => { const a = m.get(k); if (a) a.push(v); else m.set(k, [v]) }
  for (const f of comp.fills) if ((f.detail ?? 0) >= 0.98 && f.paths.length === 1 && HEADED.has(scene.objects[f.object ?? -1]?.kind ?? '')) put(small, f.object!, { f, b: boxOf(f.paths[0]!) })
  const heads = new Set([...faces.keys(), ...[...small].filter(([, own]) => own.some(({ f }) => f.mat === Material.object && f.flow?.mode === 'swirl')).map(([i]) => i)])
  if (!heads.size) return
  for (const l of comp.lines) if (heads.has(l.object ?? -1) && l.role !== 'contour' && l.role !== 'guide') put(written, l.object!, l)
  for (const i of heads) {
    const face = faces.get(i), own = small.get(i) ?? [], lines = written.get(i) ?? [], eyes: Box[] = []
    const add = (pts: Path, thick: number) => { const l: Line = { pts, width: thick, color: INK, role: 'detail', object: i }; quiet.add(l); nib.set(l, thick); fresh.push(l) }
    for (const { f, b } of own) {
      if (f.mat !== Material.object || f.flow?.mode !== 'swirl' || eyes.some((e) => over(e, midX(b), midY(b)))) continue
      const x = midX(b), y = midY(b), within = own.filter((q) => over(q.b, x, y) && wide(q.b) < 3.6 * wide(b) && wide(q.b) >= wide(b) * 0.98), rim = within.reduce((p, q) => (wide(q.b) * high(q.b) > wide(p.b) * high(p.b) ? q : p)), pupil = own.filter((q) => q.f !== f && over(b, midX(q.b), midY(q.b)) && wide(q.b) < 0.8 * wide(b) && lightness(q.f.color) < 0.4)[0]
      const W = wide(rim.b), thick = Math.min(6.2, Math.max(2.4, 0.062 * W)), eye: Box = [rim.b[0], Math.min(rim.b[1], b[1]), rim.b[2], Math.max(rim.b[3], b[3])]
      eyes.push(eye)
      for (const q of own) if (over(eye, midX(q.b), midY(q.b), 1) && wide(q.b) <= W + 2) bare.add(q.f)
      // what the brush put there, lids and glints, is said with one closed line
      for (const l of lines) { const q = boxOf(l.pts); if (over(eye, midX(q), midY(q), 0.12 * W)) gone.add(l) }
      add(ring(rim.f.paths[0]!), thick)
      if (rim.f !== f && W > 1.35 * wide(b) && wide(b) > 13) add(ring(f.paths[0]!), thick * 0.62)
      const spot = pupil?.f.paths[0] ?? path([x - 1.5, y - 2, x + 1.5, y - 2, x + 1.5, y + 2, x - 1.5, y + 2])
      for (const p of solid(spot, Math.max(2.6, thick * 0.9))) add(p, Math.max(2.8, thick))
      // the upper lid is the heaviest line of all
      const lid = rim.f.paths[0]!, up: number[] = []
      for (let k = 0; k < lid.length; k += 2) if (lid[k + 1]! < midY(rim.b) - 0.08 * high(rim.b)) up.push(k)
      if (W > 30 && up.length > 3) add(path(up.sort((p, q) => lid[p]! - lid[q]!).flatMap((k) => [lid[k]!, lid[k + 1]! - thick * 0.5])), thick * 1.1)
    }
    const eyeY = eyes.length ? Math.max(...eyes.map((e) => e[3])) : -1e9
    // brows, and the black nose of an animal
    for (const { f, b } of own) {
      if (bare.has(f) || f.mat !== Material.object || lightness(f.color) > 0.66 || wide(b) < 6) continue
      const brow = eyes.some((e) => b[3] < midY(e) && Math.abs(midX(b) - midX(e)) < wide(e)), nose = !face && eyes.length && midY(b) > eyeY - 6 && wide(b) < 1.5 * wide(eyes[0]!) + 20 && !own.some((q) => q.f !== f && over(q.b, midX(b), midY(b)) && wide(q.b) > wide(b))
      if (brow || nose) { bare.add(f); for (const p of solid(f.paths[0]!, 3.6)) add(p, wide(b) > 60 ? 4.6 : 3.4) }
    }
    if (face && Math.max(face.rx, face.ry) > 54) {
      // the mouth: two lines, and between them bare teeth when it laughs
      const my = face.mouth ? face.mouth[3]! : face.y + 0.5 * face.ry, lips = own.filter(({ f, b }) => !bare.has(f) && Math.abs(midY(b) - my) < 0.24 * face.ry && Math.abs(midX(b) - face.x) < 0.5 * face.rx && wide(b) > 0.12 * face.rx), teeth = lips.filter(({ f }) => f.mat === Material.object).sort((p, q) => wide(q.b) * high(q.b) - wide(p.b) * high(p.b))[0], thick = Math.min(6.4, Math.max(3, 0.026 * face.rx))
      for (const { f } of lips) bare.add(f)
      for (const l of lines) { const q = boxOf(l.pts); if (Math.abs(midY(q) - my) < 0.2 * face.ry && wide(q) > 0.25 * face.rx) { gone.add(l); if (!teeth) add(l.pts, thick) } }
      if (teeth) add(ring(teeth.f.paths[0]!), thick)
      const below = lips.filter(({ f, b }) => f.mat === Material.skin && midY(b) >= my - 0.02 * face.ry).sort((p, q) => q.b[3] - p.b[3])[0]
      if (below) { const p = below.f.paths[0]!, under: number[] = []; for (let k = 0; k < p.length; k += 2) if (p[k + 1]! > below.b[1] + 0.62 * high(below.b) && Math.abs(p[k]! - midX(below.b)) < 0.3 * wide(below.b)) under.push(k); if (under.length > 2) add(path(under.sort((a, b) => p[a]! - p[b]!).flatMap((k) => [p[k]!, p[k + 1]!])), thick * 0.8) }
    }
    // in a head as small as a thumbnail a moustache and the shade under a lip run into one blot with the mouth: the mouth stays, on bare paper
    else if (face) lower.push(face)
    // whatever else is drawn on a head, nose and whiskers, is drawn with the full nib
    for (const l of lines) if (!gone.has(l) && l.role === 'detail' && (face ? over([face.x - face.rx, face.y - face.ry, face.x + face.rx, face.y + face.ry], l.pts[0]!, l.pts[1]!) : eyes.length && midY(boxOf(l.pts)) < eyeY + 90)) { quiet.add(l); if (!nib.has(l)) nib.set(l, Math.min(4.4, Math.max(1.9, face && face.rx < 54 ? l.width * 0.8 : l.width * 0.62))) }
  }
  if (lower.length) for (const f of comp.fills) {
    const h = f.paths.length === 1 && (f.mat === Material.skin || f.mat === Material.object || f.mat === Material.wood) ? lower.find((q) => q.i === f.object) : undefined; if (!h) continue
    const b = boxOf(f.paths[0]!), y = midY(b)
    if (f.mat !== Material.skin && b[1] > h.y - 0.6 * h.ry && b[3] > h.y + 0.7 * h.ry && b[3] < h.y + 1.6 * h.ry && wide(b) > 1.2 * h.rx && wide(b) < 2.4 * h.rx) {
      // and a beard is short fine strokes along the jaw
      bare.add(f)
      for (let k = 0; k <= 12; k++) { const a = Math.PI * (0.06 + 0.88 * (k / 12)), c = Math.cos(a), t = Math.sin(a), m = 0.80 - 0.05 * (k % 2), l: Line = { pts: path([h.x + c * h.rx * m, h.y + t * h.ry * m, h.x + (c * 1.01 - 0.03) * h.rx, h.y + (t * 1.01 + 0.05) * h.ry]), width: 1.7, color: INK, role: 'detail', object: h.i }; quiet.add(l); nib.set(l, 1.7); fresh.push(l) }
    } else if (f.mat !== Material.wood && y > h.y + 0.12 * h.ry && b[1] > h.y - 0.15 * h.ry && b[3] < h.y + 1.1 * h.ry && Math.abs(midX(b) - h.x) < 0.75 * h.rx && wide(b) < 1.3 * h.rx) bare.add(f)
  }
  const hair = (f: Fill) => { const face = (f.mat === Material.object || f.mat === Material.wood) && (f.detail ?? 1) <= 0.7 && (f.part ?? 0) >= 8 && f.paths.length === 1 ? faces.get(f.object ?? -1) : undefined; return !!face && boxOf(f.paths[0]!)[1] < face.y }
  comp.fills = comp.fills.map((f) => (bare.has(f) ? { ...f, color: PAPER, color2: PAPER } : hair(f) ? { ...f, mat: Material.wood, color: mix(f.color, HAIR, 0.62), color2: mix(f.color2 ?? f.color, HAIR, 0.75) } : f))
  comp.lines = [...comp.lines.filter((l) => !gone.has(l)), ...fresh]
}

/** A haunch turned in closed rings is a target. The rings open: their centre goes out of the shape, down and toward the belly, and what is left are arcs along the rump. */
export function haunches(scene: Scene, comp: Composition) {
  comp.fills = comp.fills.map((f) => {
    const o = scene.objects[f.object ?? -1]
    if (!o || !BEASTS.has(o.kind) || f.mat !== Material.object || f.flow?.mode !== 'swirl' || (f.detail ?? 0) > 0.8 || !f.paths.length) return f
    const b = boxOf(f.paths[0]!), s = midX(b) < o.box.x + o.box.w / 2 ? 1 : -1
    return { ...f, flow: { ...f.flow, at: [midX(b) + s * 0.62 * wide(b), midY(b) + 0.46 * high(b)] } }
  })
}

/** An animal that looks at us has two eyes. Where a second one was drawn and only the first was built, it gets the first one's, turned about. */
export function secondEye(scene: Scene, comp: Composition) {
  scene.objects.forEach((o, i) => {
    if (!BEASTS.has(o.kind)) return
    const iris = comp.fills.filter((f) => f.object === i && f.mat === Material.object && f.flow?.mode === 'swirl' && (f.detail ?? 0) > 0.95 && f.paths.length === 1); if (iris.length !== 1) return
    const e = boxOf(iris[0]!.paths[0]!), w = wide(e), x = midX(e), y = midY(e), drawn = o.strokes.map((k) => boxOf(scene.strokes[k]!.pts)), mine = drawn.find((b) => over(b, x, y) && wide(b) < 2.6 * w)
    const other = mine && drawn.find((b) => b !== mine && Math.abs(midY(b) - midY(mine)) < 0.8 * w && Math.abs(midX(b) - x) > 1.3 * w && Math.abs(midX(b) - x) < 5 * w && wide(b) > 0.4 * wide(mine) && wide(b) < 1.8 * wide(mine) && high(b) < 1.8 * high(mine) + 4)
    if (!other) return
    const mid = midX(mine) + midX(other), fall = midY(other) - midY(mine), near = (b: Box) => b[0] > x - 1.1 * w && b[2] < x + 1.1 * w && b[1] > y - 1.1 * w && b[3] < y + 1.1 * w, turn = (p: Path): Path => p.map((v, k) => (k & 1 ? v + fall : mid - v))
    const eye = comp.fills.filter((f) => f.object === i && f.mat === Material.object && f.paths.length === 1 && (f.detail ?? 0) > 0.8 && near(boxOf(f.paths[0]!))), at = comp.fills.indexOf(eye.at(-1)!) + 1
    comp.fills.splice(at, 0, ...eye.map((f): Fill => ({ ...f, paths: [turn(f.paths[0]!)], ...(f.grad && !f.radial ? { grad: [mid - f.grad[0], f.grad[1] + fall, mid - f.grad[2], f.grad[3] + fall] as Fill['grad'] } : {}), ...(f.flow?.mode === 'swirl' ? { flow: { mode: 'swirl', at: [mid - f.flow.at[0], f.flow.at[1] + fall] } as Fill['flow'] } : {}) })))
    comp.lines.push(...comp.lines.filter((l) => l.object === i && near(boxOf(l.pts))).map((l) => ({ ...l, pts: turn(l.pts), from: undefined })))
  })
}

/**
 * A cat's head has the edge the visitor drew. The builder adds tufts of fur to the cheeks; under broad strokes they turn into a staircase.
 * Returns the drawn edges, so that the last strokes can be laid along them.
 */
export function cheeks(scene: Scene, comp: Composition): { i: number; edge: Path }[] {
  const drawn = new Map<number, { p: Path; b: Box }[]>(), edges = new Map<number, { b: Box; edge: Path }>()
  scene.objects.forEach((o, i) => { if (o.kind !== 'cat' || Math.max(o.box.w, o.box.h) < 70) return; const all = o.strokes.map((k) => scene.strokes[k]!).filter((s) => s.thin && s.closed && s.pts.length > 40); if (all.length) drawn.set(i, all.map((s) => ({ p: s.pts, b: boxOf(s.pts) }))) })
  if (!drawn.size) return []
  const like = (p: Path, b: Box) => { const q = boxOf(p); return Math.abs(q[0] - b[0]) + Math.abs(q[2] - b[2]) + Math.abs(q[1] - b[1]) + Math.abs(q[3] - b[3]) < 0.16 * (wide(b) + high(b)) }
  comp.fills = comp.fills.map((f) => {
    const own = f.paths.length === 1 ? drawn.get(f.object ?? -1) : undefined, known = edges.get(f.object ?? -1), hit = own && (known ? like(f.paths[0]!, known.b) && known : own.find(({ b }) => like(f.paths[0]!, b)))
    if (!hit) return f
    if ('p' in hit) { const n = hit.p.length / 2, every = Math.max(1, Math.floor(n / 72)); edges.set(f.object!, { b: hit.b, edge: path(Array.from({ length: Math.floor(n / every) }, (_, k) => [hit.p[k * every * 2]!, hit.p[k * every * 2 + 1]!]).flat()) }) }
    return { ...f, paths: [edges.get(f.object!)!.edge] }
  })
  if (edges.size) comp.lines = comp.lines.map((l) => { const e = l.role === 'contour' ? edges.get(l.object ?? -1) : undefined; return e && like(l.pts, e.b) ? { ...l, pts: ring(e.edge) } : l })
  return [...edges].map(([i, { edge }]) => ({ i, edge }))
}

/** The last strokes on a head follow its edge, so that it is as smooth as it was drawn. Not where an ear or another thing lies on it. */
export function brim(d: Dabs, comp: Composition, furs: { i: number; edge: Path }[], pay: Pay) {
  if (!furs.length) return
  const ground = groundOf([...comp.fills, ...comp.over])
  for (const { i, edge } of furs) {
    let area = 0, gone = 0
    for (let k = 0, j = edge.length - 2; k < edge.length; j = k, k += 2) area += edge[j]! * edge[k + 1]! - edge[k]! * edge[j + 1]!
    const b = boxOf(edge), size = Math.sqrt(wide(b) * high(b)), len = Math.min(30, Math.max(7, 0.085 * size)), wid = Math.min(7.5, Math.max(2.4, 0.021 * size)), r = (d.rnd = rng(Math.round(b[0]) * 131 + Math.round(b[1]) * 7)), inward = area > 0 ? 1 : -1
    for (let k = 0, j = edge.length - 2; k < edge.length; j = k, k += 2) {
      const dx = edge[k]! - edge[j]!, dy = edge[k + 1]! - edge[j + 1]!, l = Math.hypot(dx, dy) || 1
      for (; gone < l; gone += len * (0.45 + 0.5 * r())) {
        const deep = wid * (0.5 + 2.4 * r() * r()), lean = (r() - 0.35) * 0.55, t = gone / l, x = edge[j]! + dx * t - (dy / l) * inward * deep, y = edge[j + 1]! + dy * t + (dx / l) * inward * deep, at = pay(30) ? under(ground, x, y, pay) : null
        if (!at || at.object !== i || at.mat !== Material.object) continue
        d.add({ x, y, angle: Math.atan2(dy, dx) + lean * inward, bend: 0.12 * inward, len: len * (0.55 + 0.6 * r()), wid: wid * (0.8 + 0.4 * r()), foot: Foot.bristle, dry: 0.06 + 0.2 * r(), color: jit(at.color, r, 0.09, 0.04), color2: jit(mix(at.color, hex('#5b4a3a'), 0.12), r, 0.05, 0.02), height: 0.9, soft: 0.18 })
      }
      gone -= l
    }
  }
}
