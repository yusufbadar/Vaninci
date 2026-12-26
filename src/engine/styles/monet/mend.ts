/**
 * The builders serve every style. Here is put right what only his brush turns into a riddle; each of these was seen in a picture:
 * a table edge that became a row of beads, a flower pot taken for a leaf, an apple with a red stalk, a house that floated.
 */
import { lightness, mix, shade } from '../../color.ts'
import type { Look } from '../../style.ts'
import { Material, type Composition, type Fill, type Kind, type Line, type Path, type RGB, type Scene } from '../../types.ts'
import { hull } from '../../scene/geom.ts'
import type { Mode } from './palette.ts'
import { boxOf } from './shapes.ts'

const HOUSES = new Set<Kind | undefined>(['house', 'castle']), WHEELED = new Set<Kind | undefined>(['car'])
export const area = (p: Path) => { let a = 0; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) a += p[j]! * p[i + 1]! - p[i]! * p[j + 1]!; return Math.abs(a) / 2 }
/** how much of its own convex hull a shape fills: a disc all of it, a hand two thirds */
export const fullness = (p: Path) => { const x = p.filter((_, i) => i % 2 === 0), y = p.filter((_, i) => i % 2 === 1); return area(p) / Math.max(1, area(new Float32Array(hull(x, y, 0, x.length - 1).flatMap((k) => [x[k]!, y[k]!])))) }
/** what lies above (-1) or below (1) a level */
const cut = (p: Path, y: number, side: 1 | -1): Path => {
  const out: number[] = [], n = p.length
  for (let i = 0; i < n; i += 2) {
    const ax = p[i]!, ay = p[i + 1]!, bx = p[(i + 2) % n]!, by = p[(i + 3) % n]!, a = (ay - y) * side >= 0, b = (by - y) * side >= 0
    if (a) out.push(ax, ay)
    if (a !== b) out.push(ax + ((bx - ax) * (y - ay)) / (by - ay), y)
  }
  return Float32Array.from(out) as unknown as Path
}
/** how much of the level `y` lies inside */
const width = (p: Path, y: number) => { const x: number[] = [], n = p.length; for (let i = 0; i < n; i += 2) { const ay = p[i + 1]!, by = p[(i + 3) % n]!; if (ay > y !== by > y) x.push(p[i]! + ((p[(i + 2) % n]! - p[i]!) * (y - ay)) / (by - ay)) } x.sort((a, b) => a - b); let w = 0; for (let i = 0; i + 1 < x.length; i += 2) w += x[i + 1]! - x[i]!; return w }

/** a pane of glass in a car: it shows the sky, so in fog and at dusk it is lighter than the body */
export const pane = (scene: Scene, f: Fill) => f.object !== undefined && WHEELED.has(scene.objects[f.object]?.kind) && f.mat === Material.object && f.detail === 0.75 && !f.bulge && f.flow?.mode === 'angle' && f.flow.force === 0.6

export function mend(fills: Fill[], scene: Scene, look: Look, mode: Mode): Fill[] {
  const role = (r: Parameters<Look['role']>[0]) => look.role(r, scene.night), kindOf = (f: Fill) => (f.object === undefined ? undefined : scene.objects[f.object]?.kind)
  const apples = new Map<number, Fill>(), leaning = new Set<number>()
  for (const f of fills) if (kindOf(f) === 'apple') { if (f.mat === Material.object && f.bulge === 1) apples.set(f.object!, f); else if (f.mat === Material.foliage) { const [x0, y0, x1, y1] = boxOf(f); if (x1 - x0 < 0.5 * (y1 - y0)) leaning.add(f.object!) } }
  /** a bridge of nothing but piers, deck and cables: how little of its box is filled */
  const open = new Set<number>(); scene.objects.forEach((o, i) => { if (o.kind === 'bridge' && o.box.h < 140 && fills.reduce((a, f) => (f.object === i && (f.mat === Material.stone || f.mat === Material.wood) ? a + f.paths.reduce((b, p) => b + area(p), 0) : a), 0) < 0.42 * o.box.w * o.box.h) open.add(i) })
  const stalk = (paths: Path[], f: Fill): Fill => ({ ...f, paths, mat: Material.wood, color: mix(role('trunk'), role('shadow'), 0.2), color2: undefined, bulge: 0.6, detail: 0.9, flow: { mode: 'contour' } })
  return fills.flatMap((f): Fill[] => {
    const kind = kindOf(f), fine = f.detail ?? 0
    if (kind === undefined || !f.paths.length) return [f]
    const [x0, y0, x1, y1] = boxOf(f), w = x1 - x0, h = y1 - y0
    if (f.mat === Material.wood && x0 <= 0 && x1 >= 1000 && h < 26 && fine >= 0.65) return []
    if (kind === 'flower' && f.mat === Material.foliage && f.paths.length === 1 && w > 70 && h > 80 && area(f.paths[0]!) > 0.70 * w * h) { const clay = mix(role('brick'), role('vase'), 0.18), c = f.bulge ? clay : mix(shade(clay, -0.10), role('shadow'), 0.25); return [{ ...f, mat: Material.stone, color: shade(c, 0.05), color2: mix(shade(c, -0.10), role('shadow'), 0.2), bulge: f.bulge ? 0.75 : 0.3, detail: 0.5, flow: { mode: 'angle', at: [0.08], force: 0.7 } }] } // clay; whatever is an object in a flower is taken for a petal
    if (kind === 'apple') {
      const body = apples.get(f.object!)
      if (f === body && f.paths.length === 1) { // the stalk was drawn in one line with the fruit
        const p = f.paths[0]!; let most = 0, neck = y0
        for (let k = 1; k < 20; k++) most = Math.max(most, width(p, y0 + (h * k) / 20))
        while (neck < y0 + h * 0.4 && width(p, neck + 1) < 0.30 * most) neck += 2
        if (neck > y0 + h * 0.07) return [{ ...f, paths: [cut(p, neck, 1)] }, stalk([cut(p, neck + 5, -1)], f)]
      }
      if (leaning.has(f.object!)) { if (f.mat === Material.foliage) return w < 0.5 * h ? [stalk(f.paths, f)] : [f]; if (f.mat === Material.wood && fine === 0.9) return [] } // one stalk is enough: the visitor's
      if (body && f.mat === Material.object && fine === 1 && !f.bulge && w > 14 && lightness(f.color) > lightness(body.color) - 0.12) return [{ ...f, color: mix(shade(body.color, 0.12), role('petal'), 0.22), color2: undefined }] // a light on red skin is pink: a white one is a hole
    }
    if (HOUSES.has(kind) && (f.mat === Material.wall || f.mat === Material.stone) && scene.mood === 'landscape' && y1 > scene.horizon - 30 && y1 < scene.horizon + 3 && h > 40) return [{ ...f, paths: f.paths.map((p) => p.map((v, i) => (i % 2 && v > y1 - Math.max(16, h * 0.14) ? scene.horizon + 7 : v)) as Path) }] // it stands on the ground, not just above it
    if (WHEELED.has(kind) && f.mat === Material.object && ((f.bulge === 0.35 && fine === 0.75) || (f.bulge === 0.6 && fine >= 0.85 && f.paths.length === 2))) {
      // two wheels in one shape would share one light and one turn of the brush: the second came out pale. Tyres are dark whatever pencil drew the car
      const tyre = f.bulge === 0.35, L = lightness(f.color), color = tyre && L > 0.46 ? mix(shade(f.color, 0.38 - L), role('shadow'), 0.5) : f.color, own: Fill = { ...f, color, color2: tyre ? mix(shade(color, 0.05), role('shadow'), 0.2) : f.color2 }
      delete own.grad
      return f.paths.map((path) => ({ ...own, paths: [path] }))
    }
    if (mode === 'haystack' && scene.night < 0.5 && pane(scene, f)) return [{ ...f, color: mix(role('skyHigh'), role('cloud'), 0.35), color2: mix(role('skyLow'), role('cloudShade'), 0.3) }]
    if (kind === 'star' && f.mat === Material.light && f.flow?.mode === 'swirl' && w > 60) return [] // the bright core of a small star is a coin in a big one
    if (open.has(f.object!) && (f.mat === Material.stone || f.mat === Material.wood) && scene.night < 0.5 && lightness(f.color) > 0.6) { const dim = (c: RGB) => mix(shade(c, 0.50 - lightness(c)), role('shadow'), 0.35); return [{ ...f, color: dim(f.color), ...(f.color2 ? { color2: dim(f.color2) } : {}) }] } // a small bridge stands dark against its water
    return [f]
  })
}

/** The builder seats a bird on a branch that reaches in from the edge. Where the sun, a balloon, the rain or a roof is in its way, the bird is simply up there. */
export function boughs(scene: Scene, base: Composition): Set<Fill | Line> {
  const gone = new Set<Fill | Line>()
  scene.objects.forEach((o, i) => {
    if (o.kind !== 'bird') return
    const all = [...base.fills, ...base.over].filter((f) => f.object === i && (f.mat === Material.wood || f.mat === Material.foliage)), long = all.find((f) => f.mat === Material.wood && boxOf(f)[2] - boxOf(f)[0] > 2.2 * o.box.w)
    if (!long) return
    const [x0, y0, x1, y1] = boxOf(long)
    if (!scene.objects.some((q, k) => k !== i && q.kind !== 'cloud' && q.kind !== 'mountain' && q.kind !== 'water' && q.box.x < x1 && q.box.x + q.box.w > x0 && q.box.y < y1 && q.box.y + q.box.h > y0)) return
    for (const f of all) gone.add(f)
    for (const l of base.lines) if (l.object === i && l.role === 'contour') { const b = boxOf({ paths: [l.pts] }); if (b[2] - b[0] > 2.2 * o.box.w) gone.add(l) }
  })
  return gone
}
/** a string: open, and its ends are far apart. The outline of a basket comes back to where it began */
export const taut = (l: Line) => {
  const p = l.pts, n = p.length; let way = 0
  for (let k = 2; k < n; k += 2) way += Math.hypot(p[k]! - p[k - 2]!, p[k + 1]! - p[k - 1]!)
  return !l.closed && Math.hypot(p[n - 2]! - p[0]!, p[n - 1]! - p[1]!) > 0.6 * way
}
/** a basket that the visitor only outlined is wicker, not a hole in the sky */
export function baskets(scene: Scene, fills: Fill[], lines: Line[], look: Look): Fill[] {
  return scene.objects.flatMap((o, i): Fill[] => {
    if (o.kind !== 'balloon') return []
    const solid = fills.filter((f) => f.object === i).map(boxOf), hull = solid.reduce((a, b) => ((b[2] - b[0]) * (b[3] - b[1]) > (a[2] - a[0]) * (a[3] - a[1]) ? b : a), [0, 0, 0, 0] as [number, number, number, number])
    if (!hull[3] || solid.some((b) => b[3] > hull[3] + 14)) return []
    return lines.filter((l) => l.object === i && l.role === 'contour' && l.pts.length > 11 && !taut(l)).flatMap((l): Fill[] => { const b = boxOf({ paths: [l.pts] }); return b[1] > hull[3] - 12 && b[3] > hull[3] + 12 && b[2] - b[0] > 9 ? [{ type: 'fill', paths: [l.pts], color: mix(look.role('wood', scene.night), look.role('pollen', scene.night), 0.25), color2: look.role('trunk', scene.night), mat: Material.wood, object: i, bulge: 0.4, detail: 0.7, flow: { mode: 'angle', at: [0.05], force: 0.7 } }] : [] })
  })
}
