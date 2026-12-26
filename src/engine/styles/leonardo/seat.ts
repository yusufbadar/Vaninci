/** Who sits for an oil: from the visitor's face to the numbers `flesh.ts` paints from. */
import type { Easel } from '../../compose.ts'
import { crayon, frame, type Frame, mid, readHead } from '../../objects/beings.ts'
import type { CleanStroke, RGB, Scene } from '../../types.ts'
import { outlines, type Sitting } from './flesh.ts'
import { type Lab, lab } from './glaze.ts'
import { clamp, hash, lerp, unit } from './hand.ts'
import { cutOf, type Face, readFace } from './head.ts'
import { within } from './sheet.ts'

/** What they wore for him: green so dark it is nearly black, a red velvet, a blue mantle, brown. Lab, with its trimming. */
const WEAR: [Lab, Lab][] = [[[0.30, -0.012, 0.036], [0.50, 0.022, 0.080]], [[0.31, 0.070, 0.036], [0.60, 0.022, 0.098]], [[0.31, -0.016, -0.034], [0.60, 0.018, 0.096]], [[0.30, 0.020, 0.044], [0.56, 0.014, 0.088]]]

export interface Seat { sitting: Sitting; /** strokes that belong to the sitter although they were read as something else */ used: Set<CleanStroke>; /** what was read from the drawing */ face: Face; /** what was drawn on the head, by its name */ by: Map<string, CleanStroke[]> }

/** A head as numbers: `q` says what was drawn on it, H is half its height with the hair, x and y its middle. */
export function headIn(q: Face, H: number, side: number, x: number, y: number): Pick<Sitting, 'x' | 'y' | 'H' | 'rot' | 'side' | 'eyes' | 'lids' | 'shut' | 'gaze' | 'mouth' | 'mid' | 'gap' | 'nose'> & { own: (bx: number, by: number) => [number, number] } {
  const { f } = q, c = Math.cos(f.rot), s = Math.sin(f.rot)
  /** board to head */
  const own = (bx: number, by: number): [number, number] => { const dx = bx - x, dy = by - y; return [((dx * c + dy * s) / H) * side, (dy * c - dx * s) / H] }, uv = (u: number, v: number) => own(f.x + u * f.ax * c - v * f.ay * s, f.y + u * f.ax * s + v * f.ay * c)
  const pull = (ideal: number, drawn: number, most: number, k = 0.3) => ideal + clamp((drawn - ideal) * k, -most, most)
  const [far, near] = side > 0 ? [q.eyes[0]!, q.eyes[1]!] : [q.eyes[1]!, q.eyes[0]!], eye = (z: typeof far, ix: number): [number, number] => { const [a, b] = uv(z.u, z.v); return [pull(ix, a, 0.035), pull(-0.005, b, 0.05)] }
  const open = (z: typeof far) => clamp(0.80 + (z.wide - 0.72) * 0.75, 0.62, 1.15), asleep = (z: typeof far) => (Math.abs(z.shut) > 0.5 ? Math.sign(z.shut) : 0), [mx, my] = uv(q.mu, q.vm), mean = q.mid.reduce((a, b) => a + b, 0) / 9
  return {
    own, x, y, H, side, rot: f.rot, eyes: [...eye(far, -0.232), ...eye(near, 0.282)], lids: [open(far), open(near)], shut: [asleep(far), asleep(near)], gaze: [clamp(((far.gx + near.gx) / 2) * side * 0.35, -0.22, 0.22), clamp((far.gy + near.gy) * 0.12, -0.08, 0.12)],
    mouth: [pull(0.010, mx, 0.03), pull(0.575, my, 0.03), 0.190 * clamp(0.75 + 0.6 * q.mw, 0.9, 1.2), lerp(0.12, 1, Math.abs(q.smile)) * (q.smile < 0 ? -1 : 1)], mid: Float32Array.from({ length: 9 }, (_, j) => clamp((q.mid[side > 0 ? j : 8 - j]! - mean) * 0.10, -0.022, 0.022)), gap: q.open > 0.14 ? clamp(q.open * 0.06, 0.012, 0.036) : 0, nose: [-0.045, 0.445],
  }
}
/** How far each drawn brow falls toward the nose, far one first: down is anger, up is grief. */
export function browsOf(q: Face, own: (x: number, y: number) => [number, number]): [number, number] | null {
  const out: [number, number] = [0, 0]
  for (const p of q.brows) {
    const n = p.length, a = own(p[0]!, p[1]!), b = own(p[n - 2]!, p[n - 1]!), m = (a[0] + b[0]) / 2, [inner, outer] = Math.abs(a[0]) < Math.abs(b[0]) ? [a, b] : [b, a]
    out[m < 0 ? 0 : 1] = clamp((inner[1] - outer[1]) / Math.max(0.08, Math.abs(inner[0] - outer[0])), -0.8, 0.8)
  }
  return q.brows.length ? out : null
}
/** Turned toward the light, unless the features were clearly drawn on the other side. */
export const sideOf = (scene: Scene, q: Face) => { const cu = (q.eyes[0]!.u + q.eyes[1]!.u) / 2; return cu < -0.1 ? 1 : cu > 0.1 ? -1 : scene.key[0] <= 0 ? 1 : -1 }
/** His own colours for skin and hair, unless the visitor chose others. */
const skinOf = (c: RGB | null): [number, number, number] => { const k = c && lab(c); return k && Math.hypot(k[1], k[2]) > 0.05 ? [k[1] * 0.9, k[2] * 0.9, 0.45] : [0, 0, 0] }
export const HAIR: Lab = [0.31, 0.022, 0.048]
const hairOf = (c: RGB | null): Lab => { const k = c && lab(c); return k ? [clamp(k[0], 0.2, 0.62), k[1], k[2]] : HAIR }

/** A box drawn round one person is the frame of the picture: the country is seen through it, and round it is the wall. */
export interface Framed { i: number; x: number; y: number; w: number; h: number }
export function frameOf(scene: Scene): Framed | null {
  const who = scene.objects.filter((o) => o.kind === 'face' || o.kind === 'figure')
  if (who.length !== 1 || scene.imagination < 0.2) return null
  const m = who[0]!.box, i = scene.objects.findIndex((o) => {
    if ((o.kind !== 'form' && o.kind !== 'mass') || !o.outline || !within(m, o.box, 0) || o.box.w * o.box.h < m.w * m.h * 1.6) return false
    const p = o.outline, n = p.length; let area = 0
    for (let k = 0; k < n; k += 2) area += p[k]! * p[(k + 3) % n]! - p[(k + 2) % n]! * p[k + 1]!
    return Math.abs(area) / 2 > o.box.w * o.box.h * 0.8
  })
  if (i < 0 || scene.objects.some((o, k) => k !== i && !within(o.box, scene.objects[i]!.box, 6))) return null
  const { x, y, w, h } = scene.objects[i]!.box
  return { i, x, y, w, h }
}

export function seat(scene: Scene, i: number, e: Easel, framed: { x: number; y: number; w: number; h: number } | null = null): Seat {
  const o = scene.objects[i]!, strokes = o.strokes.map((k) => scene.strokes[k]!), im = scene.imagination, h = readHead(e, strokes, o.parts, o.outline, im), { by } = h, sk = o.parts.skull, f: Frame = sk ? frame(sk[0]!, sk[1]!, sk[2]!, sk[3]!, h.f.rot) : h.f, seed = hash(f.x / 14, f.y / 14, f.ax / 9), q = { ...readFace(h, seed), f }
  // a drawn ring is the whole head with its hair, so a broad one is not a broad face
  // in a frame the head takes the room it has in his portraits, a little more than a quarter of the height
  const h0 = Math.min(f.ay * 0.97, f.ax * 1.34), H = framed ? Math.max(h0, Math.min(h0 * 1.4, framed.h * 0.135)) : h0, floor = framed ? framed.y + framed.h : 800, side = sideOf(scene, q), head = headIn(q, H, side, f.x - side * 0.14 * H, f.y + 0.02 * H), { own, y } = head
  /* the lines on either side that leave the neck are the shoulders, and one between them the edge of the dress */
  const used = new Set<CleanStroke>(), slopes: { side: number; at: (y: number) => number }[] = [], bottom = (floor - y) / H
  let neck: number | null = null
  if (H > (framed ? 20 : 60)) for (const [k, z] of scene.strokes.entries()) {
    if (z.closed || scene.objects.some((p, j) => j !== i && p.strokes.includes(k) && p.strokes.length > 2)) continue
    const n = z.pts.length, a = own(z.pts[0]!, z.pts[1]!), b = own(z.pts[n - 2]!, z.pts[n - 1]!), [t, d] = a[1] < b[1] ? [a, b] : [b, a]
    if (t[1] < 0.55) continue
    if (d[1] - t[1] > 0.7 && Math.abs(t[0]) < 1.1 && t[1] < 1.7 && Math.abs(d[0]) > Math.abs(t[0]) + 0.15) {
      const p: [number, number][] = []; for (let j = 0; j < n; j += 2) { const [u, v] = own(z.pts[j]!, z.pts[j + 1]!); p.push([v, Math.abs(u)]) }
      p.sort((u, v) => u[0] - v[0])
      slopes.push({ side: Math.sign(d[0]), at: (v) => { let j = 0; while (j < p.length - 2 && p[j + 1]![0] < v) j++; const [u0, u1] = [p[j]!, p[j + 1]!], w = u1[0] - u0[0]; return lerp(u0[1], u1[1], w > 1e-6 ? clamp((v - u0[0]) / w) : 0) } }); used.add(z)
    } else if (Math.abs(a[0] + b[0]) < 1.0 && Math.abs(a[0] - b[0]) > 0.5 && t[1] > 1.0 && t[1] < 2.6 && z.box.h < 0.9 * H) { neck = (z.box.y + z.box.h - y) / H; used.add(z) }
  }
  const l = slopes.find((z) => z.side < 0), r = slopes.find((z) => z.side > 0), bust = im > 0.2 && H > (framed ? 20 : 62) && bottom > 1.05 && y + H < floor - 30 && (scene.mood === 'portrait' || slopes.length > 0 || H > 120), shape = outlines((v, k, z) => {
    const drawn = k === 'bodyFar' ? l : k === 'bodyNear' ? r : null
    return drawn && v > 1.3 ? lerp(z, clamp(drawn.at(v), z * 0.7, z * 1.35), 0.55 * clamp((v - 1.3) / 0.5)) : z
  })
  // in a frame the whole bust is built anew, so none of its lines is drawn as well
  if (framed && bust) for (const z of strokes) if (z.role === 'body') used.add(z)
  const wig = im > 0.15 && !by.has('hat'), wear = WEAR[framed ? 0 : Math.floor(unit(seed, 3) * WEAR.length)]!, hang = q.hang === null ? null : own(f.x, f.y + q.hang * f.ay)[1], cut = !wig ? 2 : framed || cutOf(q) === 'long' ? 0 : 1
  return { used, face: q, by, sitting: { ...head, foot: bottom + 0.1, ...(framed && bust ? { sill: bottom - (0.052 * framed.h) / H } : {}), wide: clamp(1.0 + 0.16 * (f.ax / f.ay - 0.8), 0.96, 1.08), bust: bust ? 1 : 0, neckline: clamp(neck ?? 2.08, 1.5, Math.max(1.5, Math.min(2.3, bottom - 0.3))), cut, end: cut === 1 ? 1.05 : framed ? 1.95 : clamp((hang ?? 1.6) + 0.3, 1.4, 1.95), hair: hairOf(crayon(e, by.get('hair'))), dress: wear[0], trim: wear[1], tint: skinOf(crayon(e, by.get('outline'))), ...shape, seed } }
}

/** The head of someone who stands in the picture. Its body is built elsewhere (stance.ts), and says where the head is: middle and half axes. */
export function bystander(scene: Scene, i: number, e: Easel, sk: readonly [number, number, number, number], used: Set<CleanStroke>): Sitting | null {
  const o = scene.objects[i]!
  if (sk[3] < 9) return null
  const strokes = o.strokes.map((k) => scene.strokes[k]!), ring = strokes.find((s) => s.role === 'head') ?? null, [hx, hy, hr] = (ring ? [...mid(ring), (ring.box.w + ring.box.h) / 4] : o.parts.head ?? [sk[0], sk[1], sk[3]]) as [number, number, number]
  const on = strokes.filter((s) => s !== ring && Math.hypot(mid(s)[0] - hx, mid(s)[1] - hy) < hr * 0.95 && Math.max(s.box.w, s.box.h) < hr * 1.8), /* a small ring beside a head is a drop of rain, not a lock */ locks = strokes.filter((s) => s !== ring && !on.includes(s) && !(s.closed && Math.max(s.box.w, s.box.h) < hr * 1.1) && (s.role === 'hair' || !s.role) && s.box.y < hy + hr * 0.7 && s.box.y + s.box.h < hy + hr * 3.4 && Math.abs(mid(s)[0] - hx) < hr * 2 && Math.abs(mid(s)[0] - hx) > hr * 0.55)
  for (const s of [...on, ...locks]) used.add(s)
  const seed = hash(hx / 12, hy / 12, 3), girl = locks.length > 0 || strokes.some((s) => s.role === 'skirt' || s.role === 'dress'), wear = WEAR[Math.floor(unit(seed, 3) * WEAR.length)]!
  // who stands together leans the head toward the others; who is much smaller than the tallest is a child
  const all = scene.objects.filter((p) => p.kind === 'figure'), rest = all.filter((p) => p !== o), middle = rest.reduce((a, p) => a + (p.parts.skull?.[0] ?? p.box.x + p.box.w / 2), 0) / Math.max(1, rest.length), to = rest.length ? Math.sign(middle - sk[0]) || 1 : 0, child = o.box.h < 0.66 * Math.max(...all.map((p) => p.box.h)), man = !girl && !child
  const f = frame(...sk, to * (0.05 + 0.06 * unit(seed, 6))), q: Face = { ...readFace(readHead(e, ring ? [ring, ...on] : on, {}, ring ? ring.pts : null, scene.imagination), seed), f }
  const H = f.ay * (child ? 1.16 : 1.05), side = to ? -to : sideOf(scene, q), head = headIn(q, H, side, f.x - side * 0.21 * H, f.y - (child ? 0.10 * f.ay : 0)), short = child ? !girl || unit(seed, 8) < 0.5 : man && rest.length > 0 && unit(seed, 8) < 0.4
  const { shape, wide } = aged(head, child, man, seed)
  // who was drawn in one colour from head to foot has no hair of that colour
  const own = locks.length ? crayon(e, locks) : null, rest_ = crayon(e, strokes.filter((s) => !locks.includes(s))), chosen = own && !(rest_ && Math.hypot(own[0] - rest_[0], own[1] - rest_[1], own[2] - rest_[2]) < 0.06) ? own : null
  return { ...head, wide, bust: 0.4, neckline: 9, foot: 1.95, cut: scene.imagination <= 0.15 ? 2 : short ? 1 : 0, end: short ? (child ? 0.62 : 0.34) + 0.25 * unit(seed, 5) : man ? 0.86 + 0.30 * unit(seed, 5) : 1.28, hair: chosen ? hairOf(chosen) : child ? [0.45, 0.026, 0.066] : man ? (unit(seed, 10) < 0.6 ? [0.27, 0.020, 0.026] : [0.40, 0.014, 0.030]) : unit(seed, 10) < 0.5 ? HAIR : [0.36, 0.046, 0.058], dress: wear[0], trim: wear[1], tint: skinOf(ring && !ring.neutral ? ring.color : null), ...shape, seed, man, child, beard: man && to !== 0 }
}

/** A child has a round face with its features low in it and a small nose, a man a square jaw and hardly a smile; and no two people have the same nose, mouth and cheeks. */
export function aged(head: Pick<Sitting, 'eyes' | 'nose' | 'mouth' | 'lids'>, child: boolean, man: boolean, seed: number): { shape: ReturnType<typeof outlines>; wide: number } {
  const u = (k: number) => unit(seed, k, 61) - 0.5, full = child ? 0 : 0.13 * u(1)
  if (child) { head.eyes[1] += 0.085; head.eyes[3] += 0.085; head.nose[1] = 0.375; head.mouth[1] -= 0.015; head.mouth[2] *= 0.80; if (head.mouth[3] > 0) head.mouth[3] = Math.max(head.mouth[3], 0.95); head.lids = [head.lids[0] * 1.14, head.lids[1] * 1.14] }
  else { head.nose[1] += 0.05 * u(2); head.mouth[1] += 0.03 * u(3); head.mouth[2] *= 1 + 0.24 * u(4); const lift = 0.05 * u(5); head.eyes[1] += lift; head.eyes[3] += lift; head.lids = [head.lids[0] * (1 + 0.3 * u(6)), head.lids[1] * (1 + 0.3 * u(6))] }
  if (man) head.mouth[3] *= 0.35
  return { wide: child ? 1.14 : (man ? 1.03 : 1) + 0.05 * u(7), shape: outlines((v, k, z) => (k === 'faceFar' || k === 'faceNear' ? (child ? z * (v > 0.35 ? 1.16 - 0.06 * clamp((v - 0.35) / 0.5) : 1.08) : z * (1 + full * clamp((v - 0.1) / 0.4)) + (man && v > 0.3 && v < 1 ? 0.060 * Math.sin((Math.PI * (v - 0.3)) / 0.7) : 0)) : z)) }
}

/** An eye that stands alone is the near eye of a sitter who has come so close that nothing else has room on the panel. */
export function beholder(scene: Scene, i: number, e: Easel): Sitting | null {
  const o = scene.objects[i]!, { x, y, w, h } = o.box, seed = hash(x / 14, y / 14, 5), f = frame(x + w / 2, y + h / 2, w, w, 0), q: Face = { ...readFace(readHead(e, [], {}, null, scene.imagination), seed), f }
  const side = scene.key[0] <= 0 ? 1 : -1, H = clamp(w, 160, 900) / (2 * 0.146 * 1.02), head = headIn(q, H, side, x + w / 2 - side * 0.282 * H, y + h / 2 + 0.005 * H), wear = WEAR[0]!
  head.eyes = [-0.232, -0.005, 0.282, -0.005]; head.lids = [1, clamp(0.75 + 0.8 * (h / w - 0.28), 0.85, 1.2)]; head.shut = [0, 0]; head.gaze = [0, 0]
  return { ...head, wide: 1, bust: 0.4, neckline: 9, foot: 1.95, cut: 2, end: 1, hair: HAIR, dress: wear[0], trim: wear[1], tint: [0, 0, 0], ...outlines((_v, _k, z) => z), seed }
}
