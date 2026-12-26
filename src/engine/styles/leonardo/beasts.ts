/** Cats and dogs: one skin over all their limbs, fur where the coat breaks the outline, and eyes with lids. */
import { lightness } from '../../color.ts'
import { box } from '../../shapes.ts'
import { BEASTS } from '../../beasts.ts'
import { Material as M, type Box, type Fill, type Path, type Scene } from '../../types.ts'
import { clamp, contour, ease, hash, lerp, type Nib, runs, trace, unit } from './hand.ts'
import { type Coat, fur, inside } from './nature.ts'
import { GALL, Mask } from './quill.ts'
import type { Page, Region } from './sheet.ts'

export const isBeast = (kind: string | undefined) => BEASTS.has(kind ?? '')
const holds = (a: Box, b: Box, by = 1) => b.x >= a.x - by && b.y >= a.y - by && b.x + b.w <= a.x + a.w + by && b.y + b.h <= a.y + a.h + by
const meets = (a: Box, b: Box, by = 0) => a.x < b.x + b.w + by && b.x < a.x + a.w + by && a.y < b.y + b.h + by && b.y < a.y + a.h + by
const area = (p: Path) => { let a = 0; for (let i = 0, n = p.length; i < n; i += 2) a += p[i]! * p[(i + 3) % n]! - p[(i + 2) % n]! * p[i + 1]!; return a / 2 }

/** The band and the tag the engine hangs on a dog's neck. On his animals there is fur, and a curve across the throat cuts the head off. */
export function strapped(scene: Scene, fills: readonly Fill[]): Set<Fill> {
  const all = new Set<Fill>()
  if (scene.objects.some((o) => o.kind === 'dog')) fills.forEach((f, k) => {
    if (f.mat !== M.cloth || scene.objects[f.object ?? -1]?.kind !== 'dog') return
    all.add(f)
    const tag = fills[k + 1]
    if (tag && tag.object === f.object && tag.bulge === 1 && tag.paths.length === 1 && tag.paths[0]!.length === 28) all.add(tag)
  })
  return all
}

/**
 * The crescents and leaves of shade a builder lays on a swelling, all in its own colour: here the light does that, and they
 * would be stains. Markings stay (a saddle, a muzzle, a blaze: they have more corners or are lighter), and so does the broad
 * shadow under a chin.
 */
export function stains(scene: Scene, fills: readonly Fill[]): Set<Fill> {
  const all = new Set<Fill>()
  for (const f of fills) {
    const kind = scene.objects[f.object ?? -1]?.kind, ball = kind === 'icecream' && f.bulge === undefined && f.flow?.mode === 'contour'
    if (f.mat !== M.object || f.glow || f.paths.length !== 1 || !(ball || (f.part !== undefined && isBeast(kind)))) continue
    const b = box(f.paths[0]!), n = f.paths[0]!.length >> 1; if (Math.min(b.w, b.h) < 16) continue
    const leaf = !f.flow && b.h > b.w * 1.4 && b.h > 24, shade = (ball || n <= 24) && (b.w < b.h * 1.7 || n <= 16) && Math.max(b.w, b.h) > 40
    if (leaf || shade) for (const q of fills) {
      if (q === f) break
      const h = q.object === f.object && q.part === f.part && q.paths.length === 1 ? box(q.paths[0]!) : null, d = h ? lightness(q.color) - lightness(f.color) : 0
      if (h && holds(h, b, 4) && ((leaf && d > 0.08 && h.w * h.h > b.w * b.h * 6) || (shade && d > -0.04 && (ball ? (q.bulge ?? 0) > 0.8 : Math.abs((q.bulge ?? 0) - (f.bulge ?? 0)) < 0.06 && (f.bulge ?? 0) > 0.3) && h.w * h.h > b.w * b.h * 1.4))) all.add(f)
    }
  }
  return all
}

/**
 * A builder already paints the side away from his light darker: the right ear, the right leg, the lower end of a neck. In the
 * one light of the oil that would be dark twice, so pairs get the colour of the lighter one, a near leg that of the body it
 * grows out of, and no piece runs from one shade to another. The far legs, which are pieces of their own, stay dark.
 */
export function evened(scene: Scene, fills: Fill[]): Fill[] {
  const alike = (a: Fill['color'], b: Fill['color']) => { const d = a.map((v, i) => v - b[i]!), m = (d[0]! + d[1]! + d[2]!) / 3; return Math.max(...d.map((v) => Math.abs(v - m))) < 0.045 }, main = new Map<number, Fill>(), size = (f: Fill) => { const b = box(f.paths[0]!); return b.w * b.h }
  const skin = (f: Fill) => f.mat === M.object && f.paths.length === 1 && !f.glow && (f.bulge ?? 0) > 0.25 && isBeast(scene.objects[f.object ?? -1]?.kind)
  for (const f of fills) if (skin(f) && f.part !== undefined && size(f) > (main.has(f.part) ? size(main.get(f.part)!) * 1.3 : 900)) main.set(f.part, f)
  return fills.map((f) => {
    if (!skin(f)) return f
    const b = box(f.paths[0]!), n = f.paths[0]!.length, L = lightness(f.color), trunk = main.get(f.part ?? -1), { color2: _two, ...one } = f, flat: Fill = f.color2 && alike(f.color, f.color2) ? one : f; let color = f.color
    if (trunk && trunk !== f && size(f) > 0.05 * size(trunk) && alike(f.color, trunk.color) && lightness(trunk.color) > L && lightness(trunk.color) - L < 0.10) color = trunk.color
    // the wrinkled skin round an elephant's eye, not a pair of glasses
    if (trunk && scene.objects[f.object!]!.kind === 'elephant' && (f.bulge ?? 0) < 0.45) color = f.color.map((v, i) => v * 0.4 + trunk.color[i]! * 0.6) as unknown as Fill['color']
    for (const q of fills) {
      if (q === f || q.object !== f.object || !skin(q) || q.paths[0]!.length !== n || q.bulge !== f.bulge) continue
      const c = box(q.paths[0]!), over = Math.min(b.x + b.w, c.x + c.w) - Math.max(b.x, c.x), d = lightness(q.color) - L
      if (d > 0 && d < (f.part === undefined ? 0.26 : 0.17) && over < 0.25 * b.w && alike(f.color, q.color) && Math.abs(b.w - c.w) < 0.3 * b.w && Math.abs(b.y + b.h / 2 - c.y - c.h / 2) < 0.3 * b.h) color = q.color
    }
    return color === f.color ? flat : { ...flat, color }
  })
}

const calmed = new WeakMap<Fill, Fill>()
/** A head whose cheeks were cut into teeth gets its round outline back: tufts of fur say it better. */
export function uncombed(f: Fill): Fill {
  const p = f.paths[0]
  if (f.paths.length !== 1 || !p || p.length < 80 || f.mat !== M.object || (f.bulge ?? 0) < 0.4) return f
  let c = calmed.get(f)
  if (c) return c
  const n = p.length >> 1, turn = Math.sign(area(p)), at = (i: number) => (((i % n) + n) % n) * 2
  let teeth = 0
  for (let i = 0; i < n; i++) { const a = at(i - 1), b = i * 2, d = at(i + 1), ux = p[b]! - p[a]!, uy = p[b + 1]! - p[a + 1]!, vx = p[d]! - p[b]!, vy = p[d + 1]! - p[b + 1]!; if (Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy) * turn < -0.5) teeth++ }
  if (teeth < 4) c = f
  else {
    // evenly spaced points, then each takes the mean of its neighbours over about 17 units
    const s = [0]; for (let i = 0; i < n; i++) s.push(s[i]! + Math.hypot(p[at(i + 1)]! - p[i * 2]!, p[at(i + 1) + 1]! - p[i * 2 + 1]!))
    const L = s[n]!, m = 128, even: number[] = [], o = new Float32Array(m * 2), reach = Math.ceil((40 / L) * m)
    for (let i = 0, k = 0; i < m; i++) { const d = (L * i) / m; while (s[k + 1]! < d) k++; const t = (d - s[k]!) / (s[k + 1]! - s[k]! || 1); even.push(lerp(p[k * 2]!, p[at(k + 1)]!, t), lerp(p[k * 2 + 1]!, p[at(k + 1) + 1]!, t)) }
    for (let i = 0; i < m; i++) { let x = 0, y = 0, w = 0; for (let q = -reach; q <= reach; q++) { const g = Math.exp(-0.5 * ((q * L) / m / 17) ** 2), j = ((i + q + m) % m) * 2; x += g * even[j]!; y += g * even[j + 1]!; w += g } o[i * 2] = x / w; o[i * 2 + 1] = y / w }
    c = { ...f, paths: [o as Path] }
  }
  calmed.set(f, c)
  return c
}

/** An eye as it was built: pupil inside iris inside the opening of the lids, all round one middle. */
interface Eye { x: number; y: number; w: number; h: number; pupil: Region; ball: Region; iris: Region }
export interface Beast { head: Region | undefined; body: Region | undefined; eyes: Eye[]; nose: Region | undefined; /** what is drawn here and nowhere else */ mine: Set<Region>; /** openings the coat leaves bare */ bare: Path[] }

/** Find the head by its eyes, and the eyes by their dark middles. */
export function beastOf(regions: Region[], object: number, /** whether it has a pad of a nose; a cow has a whole muzzle, and her patches and her tuft are neither */ pad = true): Beast {
  const own = regions.filter((r) => !r.back && r.f.object === object && r.f.mat === M.object && r.f.paths.length === 1), eyes: Eye[] = [], mine = new Set<Region>(), bulk = own.filter((r) => (r.f.bulge ?? 0) > 0.45 && r.size > 26 && !r.under)
  const mid = (r: Region) => [r.b.x + r.b.w / 2, r.b.y + r.b.h / 2] as const, big = [...bulk].sort((a, b) => b.b.w * b.b.h - a.b.w * a.b.h)
  // the innermost dark spot is laid last
  for (const p of [...own].reverse()) {
    if (lightness(p.f.color) > 0.42 || p.b.h > 64 || p.b.w > 50) continue
    const [x, y] = mid(p), host = big.filter((r) => holds(r.b, p.b) && r.b.w > p.b.w * 2.2).at(-1), round = own.filter((q) => q !== p && q.k < p.k && holds(q.b, p.b) && Math.abs(mid(q)[0] - x) < q.b.w * 0.3 && Math.abs(mid(q)[1] - y) < q.b.h * 0.3 && q.b.w < Math.max(p.b.w * 5.2, p.b.h * 2.4)).sort((a, b) => a.b.w - b.b.w)
    // a nose sits in its muzzle the way a pupil sits in its iris, only much larger
    if (!round.length || !host || round[0]!.b.w > host.b.w * 0.36 || eyes.some((e) => Math.hypot(e.x - x, e.y - y) < e.w * 0.6)) continue
    const iris = round[0]!, ball = round.find((q) => q !== iris && q.b.w < iris.b.w * 1.6) ?? iris
    eyes.push({ x: ball.b.x + ball.b.w / 2, y: ball.b.y + ball.b.h / 2, w: ball.b.w, h: ball.b.h, pupil: p, ball, iris })
    for (const q of own) if (q.k >= round[round.length - 1]!.k - 1 && q.b.w < ball.b.w * 1.6 && holds({ x: x - ball.b.w * 0.8, y: y - ball.b.h, w: ball.b.w * 1.6, h: ball.b.h * 2 }, q.b)) mine.add(q)
  }
  // of a horse from the side the dark spot at the end of the head is a nostril, not a second eye
  if (eyes.length > 1) { eyes.sort((a, b) => a.y - b.y); const top = eyes[0]!, host = big.find((r) => holds(r.b, top.ball.b) && r.b.w > top.w * 2); if (host) for (let i = eyes.length - 1; i > 0; i--) if (eyes[i]!.y - top.y > 0.3 * host.b.h) { mine.delete(eyes[i]!.pupil); eyes.splice(i, 1) } }
  const at = eyes[0], head = at && big.find((r) => holds(r.b, at.ball.b) && r.b.w > at.w * 2)
  // the pad of the nose is the last small thing laid on the face, not counting the light on it
  const bits = head && pad ? own.filter((r) => !mine.has(r) && r.k > head.k && r.b.w < head.b.w * 0.3 && r.b.w > head.b.w * 0.04 && holds(head.b, r.b, head.b.w * 0.2) && r.b.y + r.b.h > at.y - at.h && r.size > 3 && r.part === head.part) : [], tip = bits.at(-1), nose = tip && (bits.find((q) => q !== tip && q.k >= tip.k - 2 && holds(q.b, tip.b)) ?? tip)
  if (nose) for (const q of own) if (q.k >= nose.k && holds(nose.b, q.b)) mine.add(q)
  if (nose) mine.add(nose)
  return { head, body: big.find((r) => r !== head && r.part !== head?.part), eyes, nose, mine, bare: [...eyes.filter((e) => e.w > 13).map((e) => e.ball.f.paths[0]!), ...(nose ? [nose.f.paths[0]!] : [])] }
}

/** The upper and the lower half of an outline, both from left to right. */
function halves(p: Path): [number[], number[]] {
  const n = p.length >> 1
  let l = 0, r = 0
  for (let i = 1; i < n; i++) { if (p[i * 2]! < p[l * 2]!) l = i; if (p[i * 2]! > p[r * 2]!) r = i }
  const walk = (d: 1 | -1) => { const q: number[] = []; for (let i = l, k = 0; k <= n; k++, i = (i + d + n) % n) { q.push(p[i * 2]!, p[i * 2 + 1]!); if (i === r) break } return q }, a = walk(1), b = walk(-1), high = (q: number[]) => { let s = 0; for (let i = 1; i < q.length; i += 2) s += q[i]!; return s / (q.length / 2) }
  // a few points are enough for a pen
  const few = (q: number[]) => { const m = q.length >> 1, o: number[] = []; for (let i = 0; i <= 6; i++) { const k = Math.round((i / 6) * (m - 1)) * 2; o.push(q[k]!, q[k + 1]!) } return o }
  return high(a) < high(b) ? [few(a), few(b)] : [few(b), few(a)]
}

/** Eyes and nose, drawn as he drew them: a heavy upper lid, a light lower one, the iris in broken arcs, a point of light left bare. */
export function features(page: Page, b: Beast, seed: number) {
  const { ink, hand } = page, hx = b.head ? b.head.b.x + b.head.b.w / 2 : 0
  for (const [i, e] of b.eyes.entries()) {
    const k = clamp(e.w / 58, 0.42, 1.25), nib = (w: number, load: number, n: number): Nib => ({ w: hand.firm * w * k ** 0.6, load, color: GALL, mask: Mask.edge(e.pupil.part), seed: hash(seed, i, n) }), [up, low] = halves(e.ball.f.paths[0]!), r = Math.min(e.w, e.h) / 2, P = e.pupil.b, inner = e.x < hx ? 1 : -1
    const px = P.x + P.w / 2, py = P.y + P.h / 2, gx = px - Math.max(P.w * 0.22, r * 0.12), gy = py - P.h * 0.24, glint = Math.max(1.1, r * 0.13)
    // a dog's eye is dark all over: no white, no lashes, only the light in it, the edge of the lid and the brow above
    if (page.scene.objects[e.ball.f.object ?? -1]?.kind !== 'cat') {
      const R = clamp(Math.min(e.w, e.h) * 0.40, 2.4, 13), gx = e.x - R * 0.30, gy = e.y - R * 0.34, rows = Math.max(4, Math.ceil((R * 2) / 1.5)), T = Math.sign(hx - e.x || 1)
      for (let j = 0; j < rows; j++) { const v = ((j + 0.5) / rows) * 2 - 1, x = e.x + v * R, h = R * Math.sqrt(1 - v * v), g = Math.max(0.9, R * 0.2), l = Math.abs(x - gx) < g ? Math.sqrt(g * g - (x - gx) ** 2) : 0; if (l > 0.3) { trace(ink, [x, e.y - h, x, gy - l], nib(0.62, 2, 10 + j), [0.8, 1], 3, 0.2); trace(ink, [x, gy + l, x, e.y + h], nib(0.62, 2, 40 + j), [1, 0.7], 3, 0.2) } else trace(ink, [x, e.y - h, x + 0.2, e.y + h], nib(0.62, 2, 10 + j), [0.7, 1, 0.7], 3, 0.2) }
      trace(ink, [e.x - R * 1.5, e.y + R * 0.1, e.x - R * 0.8, e.y - R * 0.95, e.x + R * 0.2, e.y - R * 1.22, e.x + R * 1.1, e.y - R * 0.6, e.x + R * 1.55, e.y + R * 0.3], nib(0.8, 1.8, 1), T > 0 ? [0.8, 1.1, 1, 0.7, 0.3] : [0.3, 0.7, 1, 1.1, 0.8], 3, 0.3)
      trace(ink, [e.x - R * 1.1, e.y + R * 0.75, e.x, e.y + R * 1.3, e.x + R * 1.1, e.y + R * 0.8], nib(0.4, 1.1, 2), [0.2, 0.9, 0.2], 3, 0.3)
      for (let j = 0; j < 5; j++) { const t = (j - 2) / 2, x = e.x + t * R * 1.1, y = e.y - R * (2.1 + 0.25 * (1 - t * t)); trace(ink, [x, y, x + T * R * 0.55, y - R * 0.42], nib(0.42, 1.1, 60 + j), [0.9, 0.2], 3, 0.4) }
      continue
    }
    // the pupil: upright strokes, closed to black, with one point of light
    const rows = Math.max(2, Math.ceil(P.w / 1.7))
    for (let j = 0; j < rows; j++) {
      const v = ((j + 0.5) / rows) * 2 - 1, x = px + (v * P.w) / 2, half = (P.h / 2) * Math.sqrt(1 - v * v), lit = Math.abs(x - gx) < glint ? Math.sqrt(glint * glint - (x - gx) ** 2) + 0.4 : 0
      if (lit && e.w > 13) { trace(ink, [x, py - half, x, gy - lit], nib(0.62, 2.2, 10 + j), [0.8, 1, 0.8], 3, 0.3); trace(ink, [x, gy + lit, x, py + half], nib(0.62, 2.2, 40 + j), [0.8, 1, 0.8], 3, 0.3) } else trace(ink, [x, py - half, x + 0.2, py + half], nib(0.62, 2.2, 10 + j), [0.7, 1, 0.7], 3, 0.3)
    }
    if (e.w > 13) {
      // the iris: three broken arcs, and short strokes in the shade of the lid
      const I = e.iris.b, ix = I.x + I.w / 2, iy = I.y + I.h / 2, cut = e.ball.f.paths[0]!
      for (let j = 0; j < 3; j++) { const a0 = [-0.5, 1.7, 3.4][j]! + 0.4 * unit(seed, i, j), q: number[] = []; for (let m = 0; m <= 6; m++) { const a = a0 + (m / 6) * (1.1 + 0.5 * unit(seed, i, j, 1)), x = ix + Math.cos(a) * I.w * 0.49, y = iy + Math.sin(a) * I.h * 0.49; if (inside(cut, x, y)) q.push(x, y) } if (q.length > 4) trace(ink, q, nib(0.42, 1.2, 60 + j), [0.3, 1, 0.3], 3, 0.4) }
      const many = Math.round(clamp(e.w / 4.4, 5, 16))
      for (let j = 0; j < many; j++) { const t = (j + 0.5) / many, x = lerp(e.x - e.w * 0.42, e.x + e.w * 0.42, t), s = Math.round(t * 5) * 2, y0 = lerp(up[s + 1]!, up[Math.min(up.length - 1, s + 3)]!, t * 5 - Math.round(t * 5) < 0 ? 0 : t * 5 - Math.round(t * 5)), l = e.h * (0.16 + 0.16 * unit(seed, i, j, 2)); if (Math.abs(x - px) > P.w * 0.55) trace(ink, [x, y0 + 1, x + (x - px) * 0.05, y0 + l], nib(0.34, 1.0, 80 + j), [1, 0.3], 3, 0.3) }
    }
    // the lids
    trace(ink, up, nib(0.95, 2.0, 1), inner > 0 ? [0.5, 1.0, 1.25, 1.1, 0.7] : [0.7, 1.1, 1.25, 1.0, 0.5], 3, 0.5)
    if (e.w > 13) {
      trace(ink, low, nib(0.46, 1.15, 2), [0.5, 0.9, 0.5, 0.9, 0.4], 3, 0.5)
      trace(ink, up.map((v, j) => (j % 2 ? v - (2.4 + e.h * 0.13) * Math.sin(Math.PI * clamp(j / up.length)) - 1.5 : v)), nib(0.42, 0.95, 3), [0.1, 0.8, 1, 0.6, 0.05], 3)
      // the inner corner runs down toward the nose
      const cx = e.x + (inner * e.w) / 2, cy = inner > 0 ? up[up.length - 1]! : up[1]!
      trace(ink, [cx, cy, cx + inner * e.w * 0.07, cy + e.h * 0.08, cx + inner * e.w * 0.10, cy + e.h * 0.24], nib(0.55, 1.4, 4), [1, 0.8, 0.2], 3, 0.3)
      // the hollow beside the bridge of the nose
      for (let j = 0; j < 7; j++) { const t = j / 6, x = cx + inner * (2 + e.w * 0.05 * (1 + t)), y = cy - e.h * 0.55 + e.h * 0.85 * t, l = e.w * (0.10 + 0.10 * Math.sin(Math.PI * t)); trace(ink, [x, y, x + inner * l * 0.75, y + l * 0.8], nib(0.36, 0.95, 100 + j), [0.9, 0.3], 3, 0.6) }
    }
  }
  const N = b.nose
  if (!N) return
  // the pad: its upper edge, two commas for the nostrils, and hatching that leaves the wet light bare
  const { x, y, w, h } = N.b, k = clamp(w / 34, 0.4, 1.2), nib = (g: number, load: number, n: number): Nib => ({ w: hand.firm * g * k ** 0.6, load, color: GALL, mask: Mask.edge(N.part), seed: hash(seed, 7, n) }), [up, low] = halves(N.f.paths[0]!), cut = N.f.paths[0]!
  trace(ink, up, nib(0.62, 1.5, 1), [0.5, 0.9, 0.7, 1, 0.7], 3, 0.5)
  trace(ink, low, nib(0.8, 1.8, 2), [0.6, 1, 1.1, 1, 0.6], 3, 0.5)
  for (const s of [-1, 1]) trace(ink, [x + w * (0.5 + s * 0.13), y + h * 0.56, x + w * (0.5 + s * 0.27), y + h * 0.52, x + w * (0.5 + s * 0.35), y + h * 0.68], nib(1.0, 2.2, 5 + s), [0.5, 1.2, 0.3], 2, 0.3)
  const rows = Math.round(clamp(w / (hand.metal ? 1.5 : 2.6), 4, 24))
  for (let j = 0; j < rows; j++) { const u = (j + 0.5) / rows, q: number[] = []; for (let m = 0; m <= 5; m++) { const t = m / 5, X = x + w * (u - 0.12 + 0.24 * t), Y = y + h * t; if (inside(cut, X, Y) && !(Math.hypot((X - x - w * 0.36) / w, (Y - y - h * 0.24) / h) < 0.17)) q.push(X, Y) } if (q.length > 3) trace(ink, q, nib(0.44, 1.35, 20 + j), [0.8, 1, 0.5], 3, 0.4) }
}

/**
 * The contour of a limb. A beast has one skin: where an arm or a neck runs into the body the line is lost after a few
 * units instead of closing round the part. Only a head keeps its chin, lighter. Along the back, the neck and the belly
 * fur takes the place of a hard line. Returns false for a thing too small for all this.
 */
export function skin(page: Page, r: Region, p: Path, beast: Beast): boolean {
  const { ink, regions, trod, light, hand } = page, n = p.length >> 1, b = box(p), long = Math.max(b.w, b.h), { head: face, body } = beast, bulk = (q: Region) => !q.back && q.f.object === r.f.object && q.f.mat === r.f.mat && (q.f.bulge ?? 0) > 0.45 && q.size > 14 && !q.under
  if (n < 6 || long < 34) return false
  const kin = regions.filter((q) => q !== r && bulk(q) && meets(q.b, r.b)), seed = hash(p[0]! / 5, p[1]! / 5), out = area(p) > 0 ? 1 : -1, head = !!face && r.part === face.part
  const hid = new Uint8Array(n)
  let some = 0
  for (let i = 0; i < n; i++) { const x = p[i * 2]!, y = p[i * 2 + 1]!; if (kin.some((q) => x > q.b.x && x < q.b.x + q.b.w && y > q.b.y && y < q.b.y + q.b.h && q.f.paths.some((w) => inside(w, x, y)))) { hid[i] = 1; some++ } }
  const dx = Math.sign((body ? body.b.x + body.b.w / 2 : b.x) - (face ? face.b.x + face.b.w / 2 : b.x) || 1) * 0.86, lie = head ? ([0, 1] as const) : ([dx, 0.5] as const)
  // where the coat breaks the outline: throat, chest and nape, the cheeks, the back of a thigh. Elsewhere it lies close
  const F = face?.b, wide = F ? Math.min(F.w, F.h) : long, back = Math.sign(dx), front = !!F && beast.eyes.length > 1 && Math.abs((beast.eyes[0]!.x + beast.eyes[1]!.x) / 2 - F.x - F.w / 2) < F.w * 0.2
  const ear = !!F && !head && r.b.y < F.y && r.b.y + r.b.h < F.y + F.h * 0.6 && r.size < wide * 0.8
  const thick: Coat = (x, y, nx) => {
    if (ear) return 0.12
    if (head && F) { const u = (x - F.x - F.w / 2) / F.w, v = (y - F.y - F.h / 2) / F.h; return front ? 0.95 * ease(0.24, 0.42, Math.abs(u)) * ease(-0.12, 0.2, v) : 0.9 * ease(0.08, 0.36, u * back) }
    const gap = F ? Math.hypot(Math.max(F.x - x, 0, x - F.x - F.w), Math.max(F.y - y, 0, y - F.y - F.h)) : 1e3, throat = ease(0.7, 0.15, gap / wide)
    if (r.part === body?.part) return Math.max(throat, 0.5 * ease(0.72, 0.95, back > 0 ? (x - b.x) / b.w : (b.x + b.w - x) / b.w) * ease(0.3, 0.6, (y - b.y) / b.h), 0.10)
    return Math.max(0.8 * throat, nx * back > 0.4 ? 0.6 * ease(0.75, 0.35, (y - b.y) / b.h) : 0)
  }
  const hairy = long > 60 && (head || r.part === body?.part || r.size > 40), nib: Nib = { w: hand.firm * 0.46, load: hand.load * 0.66, color: GALL, mask: Mask.edge(r.part), seed }
  const draw = (q: Path, closed: boolean, faint: number, fade: number) => {
    const rs = runs(q, closed)
    contour(ink, rs, closed, { seen: page.sight?.along(r, rs, out) ?? undefined, ...(hairy && { open: thick }), w: hand.firm * clamp(0.5 + long / 420, 0.42, 1.05) * (hairy ? 0.86 : 1), load: hand.load * 0.92, seed, mask: (inner) => Mask.edge(r.part, inner), out, light, search: faint ? 0 : Math.min(hand.search, long > 190 ? 2 : long > 70 ? 1 : 0), stray: clamp(long * 0.02, 1.8, 9), over: fade ? 0 : clamp(long * 0.05, 2, 20), fade, faint })
    if (hairy) for (const [i, s] of rs.entries()) fur(ink, s, { nib: faint ? { ...nib, load: nib.load * 0.8 } : nib, seed: hash(seed, i, 5), out, lie, size: clamp(long * 0.082, 13, 27), light, thick })
  }
  if (!some) { draw(p, true, 0, 0); trod.mark(p, true); return true }
  if (some === n) return true
  // walk round once, starting where the line comes out of the body
  let first = 0
  while (!(hid[first] && !hid[(first + 1) % n])) first++
  const at = (k: number) => (((first + k) % n) + n) % n, step = (a: number, c: number) => Math.hypot(p[at(a) * 2]! - p[at(c) * 2]!, p[at(a) * 2 + 1]! - p[at(c) * 2 + 1]!)
  for (let i = 1; i <= n; ) {
    const state = hid[at(i)]!
    let j = i
    while (j <= n && hid[at(j)] === state) j++
    // a glimpse between ear and nape is no edge
    if (!state) { let d = 0; for (let k = i; k < j - 1; k++) d += step(k, k + 1); if (d < long * 0.12) { i = j; continue } }
    // a visible piece reaches a little way into the body and is lost there
    const reach = state ? 0 : clamp(r.size * 0.24, 8, 22)
    let a = i, e = j - 1
    for (let d = 0; d < reach && a > i - n / 3; a--) d += step(a, a - 1)
    for (let d = 0; d < reach && e < j + n / 3; e++) d += step(e, e + 1)
    const q: number[] = []
    for (let k = a; k <= e; k++) q.push(p[at(k) * 2]!, p[at(k) * 2 + 1]!)
    if (q.length >= 4) { const piece = new Float32Array(q) as Path; if (!state) draw(piece, false, 0, clamp(reach * 1.2, 10, 24)); else if (head && front) draw(piece, false, 0.35, 20); else if (head) {
      // of a head in profile the jaw is drawn a little way into the neck and is lost there in the fur
      const m = piece.length >> 1, far = clamp(wide * 0.24, 8, 34), low = piece[1]! > piece[m * 2 - 1]!
      let k = 1, d = 0
      for (; k < m && d < far; k++) { const a = (low ? k : m - 1 - k) * 2, c = (low ? k - 1 : m - k) * 2; d += Math.hypot(piece[a]! - piece[c]!, piece[a + 1]! - piece[c + 1]!) }
      if (k > 1) draw((low ? piece.slice(0, k * 2) : piece.slice(-k * 2)) as Path, false, 0.2, far * 0.6)
    } }
    i = j
  }
  trod.mark(p, true)
  return true
}
