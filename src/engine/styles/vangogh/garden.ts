/**
 * What grows and what lies in the meadow: a pond has an uneven bank and reeds at both ends of it and is no rug (he drew the ditches of
 * Arles that way in 1888), a bunch is three strong heads on three strong stems, an apple is red with a green cheek and hangs on a stalk.
 */
import { hex, mix, rng } from '../../color.ts'
import { curve, path, resample } from '../../shapes.ts'
import { Material, type Composition, type Fill, type Line, type RGB, type Scene } from '../../types.ts'
import { boxOf, holds, pieces } from './marks.ts'
import { type ModeId } from './paintbox.ts'

const of = (comp: Composition, i: number) => comp.fills.flatMap((f, k) => (f.object === i && f.paths.length ? [{ f, k, b: boxOf(f.paths[0]!) }] : [])), INK = hex('#17120b')

/** The water a duck sits on. */
export function ponds(scene: Scene, comp: Composition, mode: ModeId) {
  scene.objects.forEach((o, i) => {
    if (o.kind !== 'duck') return
    const water = of(comp, i).filter(({ f }) => f.mat === Material.water); if (!water.length) return
    const r = rng(i * 577 + 91), pen = mode === 'reed', front = water.at(-1)!, wide = water.reduce((p, q) => (q.b[2] - q.b[0] > p.b[2] - p.b[0] ? q : p)), [b0, top, b1] = front.b, low = Math.max(...water.map(({ b }) => b[3])), w = b1 - b0, cx = (wide.b[0] + wide.b[2]) / 2, rx = Math.max(w * 0.42, Math.min(Math.max(w * 0.55 + 40, (wide.b[2] - wide.b[0]) / 2), cx - 60, 940 - cx)), ry = Math.max(34, (low - top) * 0.62 + 0.04 * w), cy = Math.max(top + 0.42 * ry, low - ry), a0 = r() * 6, wave = (a: number) => 1 + 0.07 * Math.sin(3 * a + a0) + 0.05 * Math.sin(5 * a + 2 * a0) + 0.03 * Math.sin(9 * a - a0)
    const ring = (by: number, down: number) => curve(Array.from({ length: 36 }, (_, k) => { const a = (k / 36) * Math.PI * 2, q = wave(a); return [cx + Math.cos(a) * (rx * q + by), cy + down + Math.sin(a) * (ry * q + by * 0.5)] }).flat(), true, 4)
    // before the bird the water closes over it as far as its line went; that piece runs out into the rest of the pond without an edge
    const lap = curve([...Array.from({ length: 9 }, (_, k) => [b0 - 8 + ((w + 16) * k) / 8, top + 3 + (k & 1 ? 3 : -2)]), ...Array.from({ length: 9 }, (_, k) => { const x = b1 + 8 - ((w + 16) * k) / 8, u = Math.min(1, Math.abs(x - cx) / rx); return [x, Math.max(top + 8, cy + ry * 0.86 * Math.sqrt(1 - u * u))] })].flat(), true, 3)
    // (water of detail 0.5 would be taken for something mirrored in it)
    const pond: Fill = { ...front.f, detail: 0.64, flow: { mode: 'angle', at: [0], force: 0.7 } }, bank: Fill = { ...pond, paths: [ring(9, 4)], color: hex('#6d7440'), color2: hex('#4e5f3c'), mat: Material.ground, detail: 0.6, flow: { mode: 'contour', force: 0.8 }, object: i }
    comp.fills = comp.fills.flatMap((f, k) => (k === water[0]!.k ? [...(pen ? [] : [bank]), { ...pond, paths: [ring(0, 0)] }, ...(water.length > 1 ? [] : [{ ...pond, paths: [lap] }])] : k === front.k ? [{ ...pond, paths: [lap] }] : f.object === i && f.mat === Material.water ? [] : [f]))
    // what is under water has no edge
    comp.lines = comp.lines.flatMap((l) => (l.object !== i ? [l] : pieces(l, (k) => l.pts[k * 2 + 1]! > top + 2 && (holds(lap, l.pts[k * 2]!, l.pts[k * 2 + 1]!, 6) || l.pts[k * 2 + 1]! > low - 8))))
    const rim = ring(4, 3), n = rim.length / 2, edge = (from: number, to: number): Line => ({ pts: path(Array.from({ length: Math.round((to - from) * n) }, (_, k) => { const q = Math.round(from * n + k) % n; return [rim[q * 2]!, rim[q * 2 + 1]!] }).flat()), width: pen ? 2.6 : 3.6, color: pen ? INK : hex('#24423f'), role: 'contour', object: -1 })
    comp.lines.push(edge(0.02, 0.13), edge(0.17, 0.34), edge(0.38, 0.49))
    // reeds: blades that spring from one foot and bend with one wind, and a brown head on some
    for (const [side, count] of [[-1, 8], [1, 6]] as const) for (let k = 0; k < count; k++) {
      const x = cx + side * rx * (0.99 - 0.17 * r()), y = cy + ry * (0.62 * r() - 0.12), h = (46 + 50 * r()) * Math.min(1.25, 0.6 + w / 900), lean = side * 7 + 15 * (r() - 0.35), pts = curve([x, y, x + lean * 0.25, y - h * 0.5, x + lean, y - h], false, 4), green = hex(['#2c5a3d', '#50783a', '#7f9440', '#234a42'][Math.floor(r() * 4)]!)
      comp.lines.push({ pts, width: pen ? 2.8 : 4.6, color: pen ? INK : green, role: 'detail', object: -1 })
      if (r() < 0.4) comp.lines.push({ pts: path([x + lean, y - h - 1, x + lean * 1.08, y - h - 15]), width: pen ? 5 : 7.5, color: pen ? INK : hex('#6b3a22'), role: 'detail', object: -1 })
    }
  })
}

const BUNCH: Record<ModeId, readonly (readonly [string, string])[]> = { saintremy: [['#d4452c', '#a32b2b'], ['#f2b92c', '#d98a1f'], ['#3b52a4', '#2a3a7c']], arles: [['#d4452c', '#a32b2b'], ['#3b52a4', '#2a3a7c'], ['#e07f92', '#b84f72']], reed: [['#c9b46a', '#a08f54'], ['#d8c88a', '#a08f54'], ['#c9b46a', '#a08f54']] } as Record<ModeId, readonly (readonly [string, string])[]>
/** Flowers nobody drew, only thought of by the builder because a vase stood empty: three of them, and to be seen from across the room. */
export function bunches(scene: Scene, comp: Composition, mode: ModeId) {
  scene.objects.forEach((o, i) => {
    if (o.kind !== 'vase') return
    const own = of(comp, i), heads = own.filter(({ f }) => f.flow?.mode === 'rays' && f.bulge === 0.25 && f.paths.length > 5).map(({ f }) => { const q = boxOf(path(f.paths.flatMap((p) => [...p]))); return { x: (q[0] + q[2]) / 2, y: (q[1] + q[3]) / 2, r: (q[2] - q[0]) / 2 } }).sort((a, b) => a.x - b.x), stems = own.filter(({ f }) => f.mat === Material.foliage)
    // who drew flowers keeps them
    if (heads.length < 3 || !stems.length || o.strokes.some((k) => { const b = scene.strokes[k]!.box; return heads.some((h) => h.x > b.x - 8 && h.x < b.x + b.w + 8 && h.y > b.y - 8 && h.y < b.y + b.h + 8) })) return
    const highest = heads.reduce((p, q) => (q.y < p.y ? q : p)), three = [...new Set([heads[0]!, highest === heads[0] || highest === heads.at(-1) ? heads[heads.length >> 1]! : highest, heads.at(-1)!])], foot = Math.max(...stems.map(({ b }) => b[3])), lips = stems.filter(({ b }) => b[3] > foot - 6).flatMap(({ f }) => { const p = f.paths[0]!; let x = 0, y = -1e9; for (let k = 0; k < p.length; k += 2) if (p[k + 1]! > y) { y = p[k + 1]!; x = p[k]! } return [x] }), mid = lips.reduce((a, b) => a + b, 0) / Math.max(1, lips.length)
    const pen = mode === 'reed', r = rng(i * 311 + 17), fills: Fill[] = [], lines: Line[] = [], gone = own.filter(({ f, b }) => (f.mat === Material.foliage || f.flow?.mode === 'rays' || (f.mat === Material.object && b[3] < foot - 14)) && b[3] < foot + 8), at = Math.min(...gone.map(({ k }) => k))
    three.forEach((h, k) => {
      // spread a little wider than they were, and larger
      const R = h.r * 1.62, x = mid + (h.x - mid) * 1.22, y = h.y + (k === 1 ? -R * 0.1 : R * 0.25), x0 = mid + (k - 1) * h.r * 0.36, ax = x0 + (x - x0) * 0.32, ay = y + (foot - y) * 0.42, stem = curve([x0, foot + 2, ax, ay, x, y + R * 0.3], false, 4), half = pen ? 2.4 : 3.6, side = (s: number) => { const q: number[] = []; for (let j = 0; j < stem.length; j += 2) q.push(stem[j]! + s * half, stem[j + 1]!); return q }, back = (p: number[]) => { const q: number[] = []; for (let j = p.length - 2; j >= 0; j -= 2) q.push(p[j]!, p[j + 1]!); return q }
      fills.push({ type: 'fill', paths: [path([...side(-1), ...back(side(1))])], color: hex('#3f7a3a'), color2: hex('#24553c'), mat: Material.foliage, detail: 0.92, flow: { mode: 'contour' }, object: i } as Fill)
      lines.push({ pts: path(side(1)), width: pen ? 2.6 : 2.8, color: pen ? INK : hex('#1b3f3a'), role: 'detail', object: i }); if (pen) lines.push({ pts: path(side(-1)), width: 2, color: INK, role: 'detail', object: i })
      const s = k === 1 ? (r() < 0.5 ? -1 : 1) : k - 1, L = h.r * 1.5, leaf = curve([ax, ay, ax + s * L * 0.45, ay - L * 0.5, ax + s * L * 1.05, ay - L * 0.42, ax + s * L * 0.6, ay - L * 0.06], true, 4)
      fills.push({ type: 'fill', paths: [leaf], color: hex('#5f9443'), color2: hex('#2f6640'), mat: Material.foliage, detail: 0.9, flow: { mode: 'angle', at: [Math.atan2(-0.42, s * 1.05)] }, object: i } as Fill); if (pen) lines.push({ pts: path([...leaf, leaf[0]!, leaf[1]!]), width: 2.4, color: INK, role: 'detail', object: i })
      const [a, b] = BUNCH[mode][k]!.map((c) => hex(c)) as [RGB, RGB], n = 8 + (k & 1), a0 = r() * 3, petal = (q: number, long: number, wide: number) => { const t = a0 + (q / n) * Math.PI * 2, c = Math.cos(t), d = Math.sin(t) * 0.92, l = R * long * (0.92 + 0.16 * r()), m = R * wide; return curve([x + c * R * 0.2, y + d * R * 0.2, x + c * l * 0.62 - d * m, y + d * l * 0.62 + c * m, x + c * l, y + d * l, x + c * l * 0.62 + d * m, y + d * l * 0.62 - c * m], true, 3) }
      const petals = Array.from({ length: n }, (_, q) => petal(q, 1, 0.25))
      fills.push({ type: 'fill', paths: petals, color: a, color2: b, mat: Material.object, detail: 0.9, bulge: 0.25, flow: { mode: 'rays', at: [x, y] }, object: i } as Fill, { type: 'fill', paths: [curve(Array.from({ length: 10 }, (_, q) => [x + Math.cos(q * 0.628) * R * 0.27, y + Math.sin(q * 0.628) * R * 0.25]).flat(), true, 3)], color: hex(pen ? '#4a3a1e' : k === 1 && mode === 'saintremy' ? '#6b3d1a' : '#e8b53a'), color2: hex(pen ? '#2b2012' : '#4a2a18'), mat: Material.object, detail: 0.96, bulge: 0.7, flow: { mode: 'contour' }, object: i } as Fill)
      if (!pen) lines.push({ pts: path(Array.from({ length: 15 }, (_, q) => [x + Math.cos(0.3 + q * 0.21) * R * 1.02, y + Math.sin(0.3 + q * 0.21) * R * 0.96]).flat()), width: 2.6, color: mix(b, hex('#1b2f4c'), 0.6), role: 'detail', object: i })
    })
    const dead = new Set(gone.map(({ k }) => k)), clear = (l: Line) => { const b = boxOf(l.pts); return l.object !== i || b[3] > foot + 4 }
    comp.fills = comp.fills.flatMap((f, k) => (k === at ? fills : dead.has(k) ? [] : [f])); comp.lines = [...comp.lines.filter(clear), ...lines]
  })
}

/** An apple nobody coloured. Orange would make an orange of it. */
export function apples(scene: Scene, comp: Composition, pen: boolean) {
  scene.objects.forEach((o, i) => {
    if (o.kind !== 'apple') return
    const own = of(comp, i), body = own.find(({ f }) => f.mat === Material.object && f.bulge === 1); if (!body) return
    if (!o.tint && !pen) for (const { f, k, b } of own) {
      if (f.mat !== Material.object) continue
      if (k === body.k) comp.fills[k] = { ...f, color: hex('#cf3b2c'), color2: hex('#7f2230') }
      else if (f.bulge === 0.8) comp.fills[k] = { ...f, color: hex('#c5c24a'), color2: hex('#d9803a') }
      else if (b[1] > (body.b[1] + body.b[3]) / 2) comp.fills[k] = { ...f, color: hex('#8c2a2c') }
    }
    const [x0, y0, x1, y1] = body.b, w = x1 - x0, x = (x0 + x1) / 2, y = y0 + 0.1 * (y1 - y0)
    if (w < 130) comp.lines.push({ pts: curve([x, y, x + 0.02 * w, y0 - 0.08 * w, x + 0.10 * w, y0 - 0.22 * w], false, 3), width: Math.max(3, Math.min(7, 0.06 * w)), color: pen ? INK : hex('#43281c'), role: 'detail', object: i })
  })
}

/** The neck of a mushroom is nearly white, and bare paper under the pen: two lines carry the cap. */
export function necks(scene: Scene, comp: Composition) {
  scene.objects.forEach((o, i) => {
    if (o.kind !== 'mushroom') return
    const own = of(comp, i), stem = own.find(({ f }) => f.mat === Material.object && f.bulge === 0.8 && f.flow?.mode === 'angle'), caps = own.filter(({ f }) => f.flow?.mode === 'rays' || f.bulge === 0.9), ring = own.find(({ f }) => f.bulge === 0.4 && f.flow?.mode === 'angle'); if (!stem || !caps.length) return
    const p = stem.f.paths[0]!, pts = resample(path([...p, p[0]!, p[1]!]), 5), low = ring ? (ring.b[1] + ring.b[3]) / 2 : stem.b[3]
    comp.lines.push(...pieces({ pts, width: 4.2, color: INK, role: 'detail', object: i }, (k) => { const x = pts[k * 2]!, y = pts[k * 2 + 1]!; return y > low || caps.some(({ f }) => holds(f.paths[0]!, x, y)) || (!!ring && holds(ring.f.paths[0]!, x, y)) }))
  })
}
