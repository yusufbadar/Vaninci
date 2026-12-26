/**
 * What somebody was given beside a body. His figure takes the place of a stick man, so it has to take over everything
 * that was drawn on it: wings, a halo, a hat, long hair, the thing in the hand. What fits nothing here keeps its line.
 */
import { Material, type CleanStroke, type Path, type RGB, type Scene, type SceneObject } from '../../types.ts'
import { box, curve, ellipse, resample } from '../../shapes.ts'
import { mix, shade } from '../../color.ts'
import { area, readFigure, ribbon } from '../../objects/beings.ts'
import { type Clay, type P, type Shaped, Place, add, clamp, far, lerp, limb, mid, ramp, sub, unit } from './clay.ts'
import { stick } from './script.ts'
import type { View } from './bust.ts'
import { Grain } from './body.ts'

/** A thing in a hand: its strokes, and the drawn arm that ends there. */
export interface Held { strokes: CleanStroke[]; arm: number }
export interface Worn {
  bones: ReturnType<typeof readFigure>
  wings: CleanStroke[]
  halo: CleanStroke | null
  hat: CleanStroke[]
  /** hanging down beside the face */
  tress: CleanStroke[]
  /** these, and whatever else is hair */
  hair: CleanStroke[]
  /** the colour somebody gave the hair */
  dye: RGB | null
  held: Held[]
  /** everything else, except the features of the face */
  loose: CleanStroke[]
}

const FACE = new Set(['eye', 'pupil', 'mouth', 'nose', 'brow', 'ear']), LIMB = ['head', 'body', 'arm', 'leg', 'skirt', 'dress']
const middle = (s: CleanStroke): P => [s.box.x + s.box.w / 2, s.box.y + s.box.h / 2]
/** how near a line comes to a place, and where */
function nearest(p: ArrayLike<number>, [x, y]: P): { d: number; at: P } {
  let d = Infinity, at: P = [p[0]!, p[1]!]
  for (let i = 0; i < p.length; i += 2) {
    const j = Math.min(i + 2, p.length - 2), dx = p[j]! - p[i]!, dy = p[j + 1]! - p[i + 1]!, t = clamp(((x - p[i]!) * dx + (y - p[i + 1]!) * dy) / (dx * dx + dy * dy || 1)), q: P = [p[i]! + dx * t, p[i + 1]! + dy * t], l = Math.hypot(q[0] - x, q[1] - y)
    if (l < d) { d = l; at = q }
  }
  return { d, at }
}
const touching = (a: CleanStroke, b: CleanStroke, gap: number) => {
  if (a.box.x > b.box.x + b.box.w + gap || b.box.x > a.box.x + a.box.w + gap || a.box.y > b.box.y + b.box.h + gap || b.box.y > a.box.y + a.box.h + gap) return false
  for (let i = 0; i < a.pts.length; i += 2) if (nearest(b.pts, [a.pts[i]!, a.pts[i + 1]!]).d < gap) return true
  return false
}

interface Oval { x: number; y: number; w: number; h: number }
/** Something on top of a head that is no hair: a wide flat brim, or a shape that stands up from the crown. */
function isHat(s: CleanStroke, { x, y, w, h }: Oval): boolean {
  const { box: b } = s, foot = b.y + b.h, rises = y - h - b.y
  if (foot > y + h * 0.1 || Math.abs(b.x + b.w / 2 - x) > w * 1.3) return false
  if (b.h < b.w * 0.3 && b.w > w * 2.1) return true
  if (rises < h * 0.25 || b.w < w * 0.7) return false
  if (s.role === 'hat') return true
  const fills = area(s.pts) / (b.w * b.h || 1), ball = Math.abs(fills - 0.785) < 0.06 && Math.abs(b.w / b.h - 1) < 0.25
  return foot < y - h * 0.5 && rises > h * 0.45 && b.w < w * 2.6 && !ball && fills > (s.closed ? 0.3 : 0.4)
}

/** Null for a plain stick man: then there is nothing to look for. */
export function readWorn(scene: Scene, o: SceneObject): Worn | null {
  const all = o.strokes.map((k) => scene.strokes[k]!).filter((s) => s.tool !== 'eraser')
  if (o.parts.body && all.every((s) => LIMB.includes(s.role) || FACE.has(s.role))) return null
  const by = new Map<string, CleanStroke[]>()
  for (const s of all) if (s.role) by.set(s.role, [...(by.get(s.role) ?? []), s])
  const bones = readFigure(o, all, by), { hx, hy, hw, hh, tress, wings, halo } = bones, used = new Set<CleanStroke>([...LIMB.flatMap((r) => by.get(r) ?? []), ...tress, ...wings, ...(halo ? [halo] : [])]), single = new Set(all.map((s) => String(s.color))).size < 2
  const hairy = [...tress, ...all.filter((s) => s.role === 'hair')], colored = single ? undefined : hairy.find((s) => !s.neutral), hat: CleanStroke[] = [], loose: CleanStroke[] = [], hand: CleanStroke[] = []
  for (const s of all) {
    if (used.has(s) || FACE.has(s.role)) continue
    const [x, y] = middle(s), u = (x - hx) / hw, v = (y - hy) / hh, over = s.box.y < hy - hh * 0.75
    if (isHat(s, { x: hx, y: hy, w: hw, h: hh })) hat.push(s)
    else if (over && v < -0.45 && Math.abs(u) < 1.6) hairy.push(s)
    else if (Math.hypot(u, v) < 0.95) continue
    else if (s.role === 'hair' && Math.abs(u) < 1.9 && v < 0.9) hairy.push(s)
    else hand.push(s)
  }
  // a thing in the hand is whatever comes near the end of an arm, and all that hangs on it
  const held: Held[] = [], hr = (hw + hh) / 2, ends = bones.arms.map((a): P => [a[2]!, a[3]!]), taken = new Set<CleanStroke>()
  ends.forEach((e, arm) => {
    const group = hand.filter((s) => !taken.has(s) && Math.max(s.box.w, s.box.h) > hr * 0.35 && nearest(s.closed ? [...s.pts, s.pts[0]!, s.pts[1]!] : s.pts, e).d < Math.max(18, hr * 0.5))
    if (!group.length) return
    for (let i = 0; i < group.length; i++) for (const s of hand) if (!taken.has(s) && !group.includes(s) && touching(s, group[i]!, Math.max(8, hr * 0.2))) group.push(s)
    for (const s of group) taken.add(s)
    held.push({ strokes: group, arm })
  })
  // what sits on the hat belongs to it
  for (const s of hairy) if (hat.some((q) => q !== s && s.box.y + s.box.h < hy - hh && touching(s, q, hr * 0.25))) hat.push(s)
  loose.push(...hand.filter((s) => !taken.has(s)))
  return { bones, wings, halo, hat, tress, hair: hairy, dye: colored ? colored.color : null, held, loose }
}

/** Where a drawn place comes to lie on the figure that he makes of it. */
export type Warp = (x: number, y: number) => P
export const moved = (p: ArrayLike<number>, w: Warp): Path => { const o = new Float32Array(p.length); for (let i = 0; i < p.length; i += 2) { const q = w(p[i]!, p[i + 1]!); o[i] = q[0]; o[i + 1] = q[1] } return o }

/** a line by its length: 0 at the beginning, 1 at the end */
function rope(p: ArrayLike<number>): { at: (t: number) => P; long: number } {
  const n = p.length / 2, run = [0]
  for (let i = 1; i < n; i++) run.push(run[i - 1]! + Math.hypot(p[i * 2]! - p[i * 2 - 2]!, p[i * 2 + 1]! - p[i * 2 - 1]!))
  const long = run[n - 1]!
  return { long, at: (t) => { const d = clamp(t) * long; let i = 1; while (i < n - 1 && run[i]! < d) i++; const k = clamp((d - run[i - 1]!) / (run[i]! - run[i - 1]! || 1)); return [lerp(p[i * 2 - 2]!, p[i * 2]!, k), lerp(p[i * 2 - 1]!, p[i * 2 + 1]!, k)] } }
}

/**
 * A wing in the shape it was drawn. Along its upper edge runs the arm, from there the feathers hang down and out to the
 * lower one: long quills, over them a row of coverts, over these small ones like scales.
 */
export function wing(c: Clay, s: CleanStroke, top: P, low: P, u: number, color: RGB) {
  let pts = resample(s.pts, Math.max(3, (s.box.w + s.box.h) / 40), s.closed), n = pts.length / 2
  if (n < 8) return
  const turned = (from: number, step: 1 | -1) => { const o = new Float32Array(n * 2); for (let k = 0; k < n; k++) { const i = (((from + step * k) % n) + n) % n; o[k * 2] = pts[i * 2]!; o[k * 2 + 1] = pts[i * 2 + 1]! } return o }
  const root = mid(top, low, 0.4)
  if (s.closed) { let a = 0; for (let k = 1; k < n; k++) if (far([pts[k * 2]!, pts[k * 2 + 1]!], root) < far([pts[a * 2]!, pts[a * 2 + 1]!], root)) a = k; pts = turned(a, 1) }
  const third = Math.max(1, Math.floor(n / 3)), level = (from: number) => { let y = 0; for (let k = 0; k < third; k++) y += pts[(from + k) * 2 + 1]!; return y / third }
  if (level(0) > level(n - third)) pts = turned(n - 1, -1)
  // the tip is as far from the shoulder as possible, a high one rather than a low one
  let tip = Math.floor(n / 2), best = -Infinity
  for (let k = Math.ceil(n * 0.15); k < n * 0.8; k++) { const d = Math.hypot((pts[k * 2]! - root[0]) * 1.1, pts[k * 2 + 1]! - root[1]) - Math.max(0, pts[k * 2 + 1]! - root[1]) * 0.25; if (d > best) { best = d; tip = k } }
  const front = rope(curve([...top, ...pts.subarray(0, tip * 2 + 2)], false, 2)), back = rope(curve([...pts.subarray(tip * 2), ...low], false, 2)), deep = back.long
  const N = Math.round(clamp(deep / Math.max(11, 0.24 * u), 5, 12)), gap = deep / N, fine = gap > 8, away: P = unit(sub(mid(front.at(1), back.at(0.5)), root)), cool = c.mode === 'fresco' ? mix(color, c.c('#7f93ad'), 0.32) : shade(color, -0.03)
  // a feather: from the arm of the wing to the rim, swinging outward, with a round tip
  const quill = (t: number, k0: number, k1: number, w: number) => {
    const a = front.at(lerp(0.94, 0.10, t ** 0.9)), b = back.at(lerp(0.03, 0.90, t)), l = far(a, b), p = (k: number): P => { const q = mid(a, b, k), h = Math.sin(k * Math.PI) * l * 0.10; return [q[0] + away[0] * h, q[1] + away[1] * h] }, spine = curve([...p(k0), ...p(lerp(k0, k1, 0.35)), ...p(lerp(k0, k1, 0.7)), ...p(k1)], false, 5)
    return { spine, path: ribbon(spine, (v) => w * (0.55 + 0.45 * Math.sqrt(v)) * Math.sqrt(Math.max(0, 1 - Math.max(0, (v - 0.76) / 0.24) ** 2))) }
  }
  const row = (m: number, k0: number, k1: number, w: number) => Array.from({ length: m }, (_, i) => quill((i + 0.5) / m, k0, k1, w)), long = row(N, 0.10, 1, gap * 0.62), coverts = row(N, 0.02, 0.60, gap * 0.60), scales = row(N, 0.0, 0.32, gap * 0.58)
  // the web behind the quills keeps short of the rim, so that every tip shows
  const web: number[] = [...top], hub = mid(root, front.at(0.6), 0.6), thick = clamp(0.17 * u, 3, 0.10 * deep)
  for (let k = 1; k <= 12; k++) web.push(...front.at(k / 12))
  for (let k = 1; k <= 12; k++) web.push(...mid(back.at(k / 12), hub, 0.16))
  const arm = limb(Array.from({ length: 7 }, (_, k) => front.at(k / 6)), [[0, 1.2, 1.2], [1.2, 1.35, 1.35], [3, 1.05, 1.05], [5, 0.8, 0.8], [5.8, 0.5, 0.5], [6, 0.1, 0.1]], thick, 5)
  const f = c.body([curve([...web, ...low], true, 3), arm.path, ...long.map((q) => q.path)], shade(cool, -0.10), Material.object, { bulge: 0.6, detail: 0.8, as: { fold: 0 } }), dark = mix(shade(color, -0.34), c.line, 0.4), pen = clamp(gap / 15, 0.5, 1)
  const lay = (list: typeof long, h: number, tint: RGB, out: number, weight: number) => {
    for (const odd of [0, 1]) {
      const some = list.filter((_, i) => i % 2 === odd)
      c.on(f, some.map((q) => q.path), shade(tint, odd * 0.05 - 0.03), { out: out + odd * 0.14 })
      for (const q of some) c.edge(q.path, weight, odd ? [] : list.filter((_, i) => i % 2).map((q2) => q2.path), { color: dark })
    }
    for (const q of list) { c.pleat(q.spine, gap * 1.05, h); if (fine) c.draw(q.spine.subarray(2, q.spine.length - 4), 0.45, { color: dark, alpha: 0.7 }) }
  }
  lay(long, 0.10 * u, shade(cool, -0.05), 0.10, 1)
  lay(coverts, 0.085 * u, mix(cool, color, 0.6), 0.34, pen)
  lay(scales, 0.07 * u, shade(color, 0.03), 0.56, pen)
  // the arm, with down on it
  c.on(f, [arm.path], shade(color, 0.05), { out: 0.8 })
  c.ridge(arm.left.length ? Array.from({ length: 13 }, (_, k) => arm.at(k / 2.05, 0)).flatMap((q) => [...q]) : [], thick * 2.6, 0.10 * u)
  c.edge(arm.path, 0.9)
}

/** A ring over the head: one half behind the hair, the other before it. A large one stands behind the whole head as a disc. */
export function halo(c: Clay, s: CleanStroke, w: Warp, u: number, color: RGB): () => void {
  // however it was drawn, it is a circle seen from below: its middle, its slope, and how far it opens
  const q = moved(resample(s.pts, 6, s.closed), w), m = q.length / 2
  let mx = 0, my = 0, xx = 0, xy = 0, yy = 0
  const z = box(q); mx = z.x + z.w / 2; my = z.y + z.h / 2
  for (let i = 0; i < m; i++) { const x = q[i * 2]! - mx, y = q[i * 2 + 1]! - my; xx += x * x; xy += x * y; yy += y * y }
  const turn = clamp(0.5 * Math.atan2(2 * xy, xx - yy), -0.6, 0.6), co = Math.cos(turn), si = Math.sin(turn)
  let ax = 0, ay = 0
  for (let i = 0; i < m; i++) { const x = q[i * 2]! - mx, y = q[i * 2 + 1]! - my; ax = Math.max(ax, Math.abs(x * co + y * si)); ay = Math.max(ay, Math.abs(y * co - x * si)) }
  const thick = clamp(u * (c.mode === 'marble' ? 0.075 : 0.055), 2, 8), p = ellipse(mx, my, ax, Math.max(ay, ax * 0.16), turn, 64), b = box(p)
  const ring = (from: number, to: number) => {
    const n = p.length / 2, q: number[] = []
    let start = 0
    for (let i = 1; i < n; i++) if (p[i * 2]! < p[start * 2]!) start = i
    const up = p[((start + Math.floor(n / 4)) % n) * 2 + 1]! < b.y + b.h / 2 ? 1 : -1
    for (let k = Math.floor(from * n); k <= Math.ceil(to * n); k++) { const i = (((start + up * k) % n) + n) % n; q.push(p[i * 2]!, p[i * 2 + 1]!) }
    const f = c.body([ribbon(q, () => thick)], color, Material.object, { bulge: 1, detail: 0.9, as: { fold: 0 } })
    c.edge(f.paths[0]!, 0.7)
  }
  ring(-0.02, 0.52)
  return () => ring(0.5, 1)
}

/** Where a head sits and how it is turned. */
export interface Skull { eyes: P; e: number; roll: number; yaw: number }

/** A hat as it was drawn, cut to the head that wears it: a brim, the crown, a band round it. */
export function hat(c: Clay, list: readonly CleanStroke[], h: { x: number; y: number; w: number; h: number }, k: Skull, color: RGB, band: RGB) {
  const flat = (s: CleanStroke) => s.box.h < s.box.w * 0.3, all = box(list.flatMap((s) => [s.box.x, s.box.y, s.box.x + s.box.w, s.box.y + s.box.h])), brims = list.filter((s) => flat(s) && s.box.y > all.y + all.h * 0.5), crowns = list.filter((s) => !brims.includes(s)), e = k.e
  // it sits on the skull, which lies behind the face when the head is turned
  const sits = brims.length ? brims.reduce((t, s) => t + s.box.y + s.box.h / 2, 0) / brims.length : all.y + all.h, sx = (3.2 * e) / h.w, sy = lerp(sx, (3.45 * e) / h.h, 0.5), H = new Place([k.eyes[0], k.eyes[1]], 1, k.roll), base = -1.72 * e, off = -2.0 * Math.sin(k.yaw) * e
  const to = (x: number, y: number): P => H.at(off + (x - h.x) * sx, base + (y - sits) * sy)
  const brim = (x: number, r: number) => {
    const mx = off + clamp(x, -0.5 * e, 0.5 * e), ry = r * 0.20
    const f = c.body([curve([...H.at(mx - r, base - ry * 0.30), ...H.at(mx - r * 0.62, base - ry * 0.80), ...H.at(mx, base - ry * 0.95), ...H.at(mx + r * 0.62, base - ry * 0.80), ...H.at(mx + r, base - ry * 0.30), ...H.at(mx + r * 0.80, base + ry * 0.62), ...H.at(mx + r * 0.36, base + ry * 1.02), ...H.at(mx - r * 0.36, base + ry * 1.02), ...H.at(mx - r * 0.80, base + ry * 0.62)], true, 6)], shade(color, 0.02), Material.cloth, { bulge: 0.8, detail: 0.85, as: { fold: 0 } })
    c.edge(f.paths[0]!, 1.05)
    c.ridge(curve([...H.at(mx - r * 0.86, base + ry * 0.34), ...H.at(mx - r * 0.36, base + ry * 0.80), ...H.at(mx + r * 0.36, base + ry * 0.80), ...H.at(mx + r * 0.86, base + ry * 0.34)], false, 6), 0.42 * e, 0.10 * e)
  }
  if (brims.length) { const x0 = Math.min(...brims.map((s) => s.box.x)), x1 = Math.max(...brims.map((s) => s.box.x + s.box.w)); brim(((x0 + x1) / 2 - h.x) * sx, Math.max(((x1 - x0) / 2) * sx, 3.5 * e)) }
  for (const s of crowns) {
    // how wide it is at a height of the drawing
    const wide = (p: ArrayLike<number>, y: number): [number, number] | null => { let lo = Infinity, hi = -Infinity; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) { const y0 = p[i + 1]!, y1 = p[j + 1]!; if (y0 > y !== y1 > y) { const x = p[i]! + ((p[j]! - p[i]!) * (y - y0)) / (y1 - y0); lo = Math.min(lo, x); hi = Math.max(hi, x) } } return hi > lo ? [lo, hi] : null }
    let pts: ArrayLike<number> = s.pts, cut = false
    if (!brims.length && s.closed && s.box.w > h.w) {
      // brim and crown in one line: where it suddenly grows wide the brim begins
      const span = (t: number) => { const r = wide(s.pts, s.box.y + s.box.h * t); return r ? r[1] - r[0] : 0 }, w = span(0.4)
      let y = s.box.y + s.box.h * 0.97, l = 0, r = 0
      for (let i = 2; i < s.pts.length; i += 2) { if (s.pts[i]! < s.pts[l]!) l = i; if (s.pts[i]! > s.pts[r]!) r = i }
      const low = Math.min(s.pts[l + 1]!, s.pts[r + 1]!) > s.box.y + s.box.h * 0.6 ? [s.pts[l]!, s.pts[r]!] as const : null
      for (; y > s.box.y + s.box.h * 0.45; y -= s.box.h * 0.02) { const q = wide(s.pts, y); if (q && q[1] - q[0] > w * 0.8 && q[1] - q[0] < w * 1.08) break }
      if (low && w && w < span(0.2) * 1.3 && low[1] - low[0] > w * 1.22) {
        brim(((low[0] + low[1]) / 2 - h.x) * sx, Math.max(((low[1] - low[0]) / 2) * sx, 3.5 * e))
        const up: number[] = [], n = s.pts.length / 2
        let from = 0
        for (let i = 0; i < n; i++) if (s.pts[i * 2 + 1]! > y && s.pts[((i + 1) % n) * 2 + 1]! <= y) { from = i + 1; break }
        for (let i = 0; i < n; i++) { const q = ((from + i) % n) * 2; if (s.pts[q + 1]! <= y) up.push(s.pts[q]!, s.pts[q + 1]! + (sits - y)) }
        if (up.length > 11) { pts = up; cut = true }
      }
    }
    const p = moved(pts, to), b = box(p), n = p.length, foot = H.at(0, base)[1], open = cut || (!s.closed && far([p[0]!, p[1]!], [p[n - 2]!, p[n - 1]!]) > b.w * 0.35)
    if (Math.max(b.w, b.h) < 1.4 * e && crowns.length > 1) { extra(c, { ...s, pts: p }, s.neutral ? color : c.look.tint(s.color), 0.42 * e); continue }
    // an open hat stands on its two ends; its foot is round, as everything that goes round a head
    const q: number[] = Array.from(p)
    if (open) { const a: P = [p[n - 2]!, p[n - 1]!], z: P = [p[0]!, p[1]!], sag = 0.13 * far(a, z); for (const t of [0.2, 0.5, 0.8]) { const m = mid(a, z, t); q.push(m[0], m[1] + sag * Math.sin(t * Math.PI)) } }
    const path = curve(resample(Float32Array.from(q), Math.max(1.5, (b.w + b.h) / 60), true), true, 2), f = c.body([path], color, Material.cloth, { bulge: 0.95, detail: 0.85, as: { fold: 0 } })
    c.edge(f.paths[0]!, 1.1)
    // a band where it closes round the head, and a few soft dents above
    const low = Math.min(b.y + b.h, foot), y0 = low - 0.95 * e, y1 = low - 0.12 * e, a = wide(path, y0), z = wide(path, y1)
    if (a && z && b.h > 2.2 * e) { const g = 0.10 * (z[1] - z[0]); c.on(f, [curve([a[0], y0 - g * 0.2, lerp(a[0], a[1], 0.5), y0 + g, a[1], y0 - g * 0.2, z[1], y1 - g * 0.2, lerp(z[0], z[1], 0.5), y1 + g, z[0], y1 - g * 0.2], true, 5)], band, { out: 0.35 }) }
    for (const v of [0.26, 0.56, 0.80]) { const t = wide(path, b.y + b.h * 0.35); if (t && b.h > 2.2 * e) c.pleat(curve([lerp(t[0], t[1], v), b.y + b.h * 0.16, lerp(t[0], t[1], v + 0.04), b.y + b.h * 0.40, lerp(t[0], t[1], v), y0 - 0.2 * e], false, 5), 0.8 * e, 0.10 * e) }
  }
}

/** Hair that hangs to where it was drawn: a mass from the temple over the shoulder, parted into strands. */
export function falls(c: Clay, list: readonly CleanStroke[], hx: number, k: Skull, w: Warp, color: RGB) {
  const { e } = k, H = new Place(k.eyes, e, k.roll)
  for (const s of [-1, 1] as const) {
    const own = list.filter((q) => (middle(q)[0] - hx) * s > 0)
    if (!own.length) continue
    const near = s === Math.sign(k.yaw) ? 1 : 0, low = Math.max(...own.map((q) => { const n = q.pts.length, end = q.pts[1]! > q.pts[n - 1]! ? 0 : n - 2; return w(q.pts[end]!, q.pts[end + 1]!)[1] })), [x0, y0] = H.at(s * (near ? 1.35 : 2.15), -1.5), end = Math.max(low, H.at(0, 5.2)[1]), tall = end - y0, X = (v: number) => x0 + s * v * e
    const spine: P[] = [[x0, y0], [X(near ? 0.75 : 0.35), y0 + tall * 0.26], [X(near ? 0.95 : 0.15), y0 + tall * 0.52], [X(near ? 1.35 : 0.65), y0 + tall * 0.78], [X(near ? 1.0 : 0.35), end]], f = limb(spine, [[0, 0.65, 0.65], [0.8, 0.95, 0.95], [2, 1.05, 1.05], [3, 0.95, 0.95], [3.7, 0.5, 0.5], [4, 0.06, 0.06]], e, 7)
    const g = c.body([f.path], color, Material.foliage, { bulge: 0.95, detail: 0.85, flow: { mode: 'angle', at: [Math.PI / 2 - s * 0.12], force: clamp(e / 300, 0.08, 1) }, as: { fold: 0, grain: Grain.strands } })
    c.edge(g.paths[0]!, 1)
    for (const v of [-0.62, -0.2, 0.22, 0.64]) {
      const pts = curve(Array.from({ length: 9 }, (_, i) => f.at((i / 8) * 3.9, v + 0.16 * Math.sin(i * 1.5 + v * 4))).flatMap((q) => [...q]), false, 3)
      c.pleat(pts, 0.62 * e, 0.17 * e)
      if (c.mode !== 'marble' && e > 5) c.draw(pts, 0.55, { color: shade(color, -0.22), alpha: 0.8 })
    }
  }
}

/** What fits nowhere keeps its line, and gets a body: a limb for a line, a boss for a spot, a plate for a shape. */
export function extra(c: Clay, s: CleanStroke, color: RGB, weight: number) {
  const b = box(s.pts), size = Math.max(b.w, b.h)
  if (size < weight * 1.6) { const r = clamp(size * 0.6, weight * 0.5, weight), f = c.body([ellipse(b.x + b.w / 2, b.y + b.h / 2, r, r, 0, 18)], color, Material.object, { bulge: 1, detail: 0.9, as: { fold: 0 } }); c.edge(f.paths[0]!, 0.8); return }
  if (s.closed && area(s.pts) > size * weight * 1.2) { const f = c.body([curve(resample(s.pts, Math.max(2, size / 24), true), true, 2)], color, Material.object, { bulge: 0.9, detail: 0.8, as: { fold: 0 } }); c.edge(f.paths[0]!, 1); return }
  stick(c, s, weight, color)
}

/** What is held, at the place where the hand closes round it: a sword, a staff, or whatever else it may be. */
export function tool(c: Clay, h: Held, hand: P, grip: P, u: number) {
  const at = h.strokes.map((s) => nearest(s.pts, hand)).sort((a, b) => a.d - b.d)[0]!.at, by = sub(grip, at), to: Warp = (x, y) => [x + by[0], y + by[1]], list = h.strokes.map((s) => ({ ...s, pts: moved(s.pts, to) })), ends = (s: CleanStroke): [P, P] => { const n = s.pts.length; return [[s.pts[0]!, s.pts[1]!], [s.pts[n - 2]!, s.pts[n - 1]!]] }
  const tint = (s: CleanStroke, plain: string) => (s.neutral ? c.c(plain) : c.look.tint(s.color)), straight = list.filter((s) => { const [a, b] = ends(s); return !s.closed && far(a, b) > 1.3 * u && far(a, b) > (s.box.w + s.box.h) * 0.62 && far(a, b) * 1.06 > rope(s.pts).long }).sort((a, b) => rope(b.pts).long - rope(a.pts).long)
  const blade = straight[0], guard = blade && list.find((s) => { if (s === blade || s.closed) return false; const [a, b] = ends(blade), [p, q] = ends(s), l = far(a, b), d = unit(sub(b, a)), g = unit(sub(q, p)), m = mid(p, q), t = ((m[0] - a[0]) * d[0] + (m[1] - a[1]) * d[1]) / l; return Math.abs(d[0] * g[0] + d[1] * g[1]) < 0.45 && far(p, q) < l * 0.6 && far(p, q) > 0.25 * u && Math.min(t, 1 - t) > 0.04 && Math.min(t, 1 - t) < 0.42 && nearest(blade.pts, m).d < 0.35 * u })
  if (blade && guard) {
    let [a, b] = ends(blade)
    const [p, q] = ends(guard), m = nearest(blade.pts, mid(p, q)).at
    // the shorter part is the hilt
    if (far(a, m) > far(b, m)) [a, b] = [b, a]
    const steel = tint(blade, '#c3c8ca'), gold = tint(guard, '#b98a3a'), w = clamp(far(m, b) * 0.055, 0.10 * u, 0.19 * u), d = unit(sub(b, m)), side: P = [-d[1], d[0]], point = (t: number, v: number): P => add(add(m, sub(b, m), t), side, v * w)
    const f = c.body([[...point(0, 1), ...point(0.80, 0.80), ...point(0.93, 0.52), ...b, ...point(0.93, -0.52), ...point(0.80, -0.80), ...point(0, -1)]], steel, Material.object, { bulge: 0.75, detail: 0.9, as: { fold: 0 } })
    c.edge(f.paths[0]!, 0.95)
    c.on(f, [[...point(0, 0), ...point(0, 1), ...point(0.80, 0.80), ...point(0.93, 0.52), ...b]], shade(steel, -0.09), { out: 0 })
    c.ridge([...point(0, 0), ...point(0.9, 0)], w * 0.9, 0.05 * u)
    c.draw([...point(0.01, 0), ...point(0.94, 0)], 0.6, { alpha: 0.8 })
    const pommel = add(a, d, -0.05 * u), hilt = limb([m, a], [[0, 0.062, 0.062], [0.5, 0.078, 0.078], [1, 0.062, 0.062]], u, 8), h_ = c.body([hilt.path], c.c('#6b4528'), Material.object, { bulge: 1, detail: 0.85, as: { fold: 0 } })
    c.edge(h_.paths[0]!, 0.8)
    const l = limb([p, m, q], [[0, 0.095, 0.095], [0.35, 0.062, 0.062], [1, 0.085, 0.085], [1.65, 0.062, 0.062], [2, 0.095, 0.095]], u, 8), g = c.body([l.path, ellipse(...p, 0.095 * u, 0.095 * u, 0, 14), ellipse(...q, 0.095 * u, 0.095 * u, 0, 14), ellipse(...pommel, 0.125 * u, 0.125 * u, 0, 18)], gold, Material.object, { bulge: 1, detail: 0.9, as: { fold: 0 } })
    for (const e of g.paths) c.edge(e, 0.85, g.paths.filter((r) => r !== e))
    for (const s of list) if (s !== blade && s !== guard) extra(c, s, tint(s, '#a9462f'), 0.10 * u)
    return
  }
  // larger things first, what is fastened to them on top
  for (const s of [...list].sort((a, b) => Number(b === blade) - Number(a === blade) || b.box.w * b.box.h - a.box.w * a.box.h)) extra(c, s, tint(s, s === blade ? '#7d5533' : s.closed ? '#b4643a' : '#7d5533'), clamp((s === blade ? 0.15 : 0.12) * u, 4.5, 15))
}
export type { Shaped }
void ramp

/** The colour of the clothes: what somebody drew a hat, the hair or a sword with is not meant for them. */
export function clothOf(tint: RGB | null, all: readonly CleanStroke[], other: readonly CleanStroke[]): RGB | null {
  if (!tint || !other.length) return tint
  const same = (s: CleanStroke) => !s.neutral && s.color.every((v, i) => Math.abs(v - tint[i]!) < 1e-3)
  return all.some((s) => same(s) && !other.includes(s)) || !all.some(same) ? tint : null
}

/** What a face was given: a hat, spectacles, a beard, hair hanging down at the sides. `shell`: the head as it was drawn. */
export function readBust(all: readonly CleanStroke[], shell: { x: number; y: number; w: number; h: number }) {
  const o: Oval = { x: shell.x + shell.w / 2, y: shell.y + shell.h / 2, w: shell.w / 2, h: shell.h / 2 }, hat = all.filter((s) => s.role !== 'outline' && s.role !== 'mouth' && isHat(s, o))
  for (const s of all) if (hat.length && !hat.includes(s) && s.role !== 'outline' && s.box.y + s.box.h < o.y - o.h && hat.some((q) => touching(s, q, o.h * 0.12))) hat.push(s)
  const rest = all.filter((s) => !hat.includes(s) && s.role !== 'outline'), eyes = rest.filter((s) => s.role === 'eye' && s.closed && s.box.w > o.w * 0.4).sort((a, b) => a.box.x - b.box.x), [l, r] = eyes
  // two rings and the short bar between them
  const bar = eyes.length === 2 && rest.find((s) => !s.closed && s.box.w > s.box.h * 1.5 && Math.abs(s.box.x - l!.box.x - l!.box.w) < l!.box.w * 0.35 && Math.abs(s.box.x + s.box.w - r!.box.x) < r!.box.w * 0.35 && middle(s)[1] > l!.box.y && middle(s)[1] < l!.box.y + l!.box.h), glasses = bar ? [l!, r!, bar] : rest.filter((s) => s.role === 'glasses')
  const beard = rest.filter((s) => { const [x, y] = middle(s); return ['', 'beard', 'hair', 'body'].includes(s.role) && !glasses.includes(s) && Math.abs(x - o.x) < o.w * 0.5 && y > o.y + o.h * 0.35 && s.box.y > o.y - o.h * 0.1 && s.box.y < o.y + o.h * 0.9 && s.box.y + s.box.h > o.y + o.h * 0.95 && s.box.y + s.box.h < o.y + o.h * 3 && s.box.w > o.w * 0.5 && s.box.w < o.w * 2.3 })
  const tress = rest.filter((s) => !s.closed && !beard.includes(s) && ['', 'hair'].includes(s.role) && s.box.h > o.h * 0.9 && s.box.h > s.box.w * 1.1 && Math.abs(middle(s)[0] - o.x) > o.w * 0.55 && s.box.y + s.box.h > o.y + o.h * 0.5)
  return { oval: o, hat, glasses, beard, tress }
}

/** Two rings before the eyes, a bridge over the nose, and the bows that run back to the ears. */
export function spectacles(c: Clay, k: View, color: RGB) {
  const { e } = k.b, at = (l: readonly (readonly [number, number, number])[]) => l.flatMap((q) => [...k.at(...q)]), w = clamp(0.085 * e, 1.1, 9), wire = (p: ArrayLike<number>) => ribbon(Array.from(p), () => w)
  const rings = [-1, 1].map((x) => { const q = curve(at(Array.from({ length: 20 }, (_, i) => { const a = (i / 20) * Math.PI * 2, dx = Math.cos(a) * 0.86; return [x * 1.04 + dx, 0.06 + Math.sin(a) * 0.76, 2.42 - 0.16 * (x * dx + 0.86)] as const })), true, 4); return wire([...q, ...q.subarray(0, 6)]) })
  const f = c.body([...[-1, 1].map((x) => wire(curve(at([[x * 1.88, -0.05, 2.1], [x * 2.3, -0.12, 1.3], [x * 2.55, -0.2, 0.2]]), false, 5))), wire(curve(at([[-0.22, -0.12, 2.5], [0, -0.26, 2.62], [0.22, -0.12, 2.5]]), false, 5)), ...rings], color, Material.object, { bulge: 1, detail: 0.95, as: { fold: 0 } })
  if (e > 9) for (const p of f.paths) c.edge(p, 0.6)
}

/** A beard in long locks, as his Moses wears it, down to where it was drawn. */
export function beard(c: Clay, k: View, low: number, color: RGB) {
  const { e } = k.b, L = clamp(low, 4.4, 8.5), at = (l: readonly (readonly [number, number, number])[]) => l.flatMap((q) => [...k.at(...q)]), half = [[2.42, 0.1, -0.1], [2.38, 1.5, 0.3], [2.1, 2.8, 0.9], [1.95, lerp(3.4, L, 0.35), 1.5], [1.35, lerp(3.4, L, 0.75), 1.9], [0.5, L, 2.1]] as const, inner = [[0, 2.62, 2.6], [0.62, 2.45, 2.5], [1.06, 2.15, 2.2], [1.3, 1.5, 1.95], [2.0, 0.9, 1.1]] as const, neg = (l: readonly (readonly [number, number, number])[]) => l.map(([x, y, z]) => [-x, y, z] as const)
  const f = c.body([curve(at([...half, ...neg(half).reverse(), ...neg(inner).reverse(), ...inner.slice(1)]), true, 6)], color, Material.foliage, { bulge: 0.95, detail: 0.9, flow: { mode: 'angle', at: [1.45], force: clamp(e / 200, 0.08, 1) }, as: { fold: 0, grain: Grain.strands } })
  c.edge(f.paths[0]!, 1)
  const lock = (l: readonly (readonly [number, number, number])[], w: number, h: number) => { const p = curve(at(l), false, 7); c.pleat(p, w * e, h * e); if (c.mode !== 'marble' && e > 6) c.draw(p, clamp((0.045 * e) / c.pen, 0.5, 2), { color: shade(color, -0.22), alpha: 0.8 }) }
  for (const s of [-1, 1]) for (const [i, x] of [0.18, 0.55, 0.95, 1.35, 1.75].entries()) {
    const y0 = 2.75 - 0.35 * i, end = lerp(L, lerp(3.4, L, 0.42), i / 4.4) - 0.1, w = 0.24 * (i % 2 ? 1 : -1)
    lock([[s * x, y0, 2.5 - 0.3 * i], [s * (x + 0.18 + w), lerp(y0, end, 0.33), 2.2 - 0.25 * i], [s * (x + 0.02 - w), lerp(y0, end, 0.66), 2.1 - 0.2 * i], [s * (x * 0.62 + 0.1 + w), end, 2 - 0.1 * i]], 0.52, 0.17)
  }
  for (const s of [-1, 1]) {
    const m = c.body([curve(at([[0, 1.52, 2.62], [s * 0.45, 1.50, 2.55], [s * 1.0, 1.85, 2.15], [s * 1.35, 2.75, 1.9], [s * 1.02, 2.55, 2.1], [s * 0.7, 2.02, 2.4], [0, 1.82, 2.66]]), true, 6)], shade(color, 0.03), Material.foliage, { bulge: 0.95, detail: 0.95, flow: { mode: 'angle', at: [s * 0.9], force: 0.1 }, as: { fold: 0, grain: Grain.strands } })
    c.edge(m.paths[0]!, 0.7)
    lock([[s * 0.1, 1.66, 2.62], [s * 0.62, 1.74, 2.42], [s * 1.08, 2.3, 2.1], [s * 1.28, 2.68, 1.95]], 0.3, 0.10)
  }
}
