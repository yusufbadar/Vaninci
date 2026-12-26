/**
 * How somebody stands. A stick figure says where head, hands and feet are; from that come the bones of a body with the
 * proportions Leonardo measured. Pen, metal point and brush all start here.
 */
import { mid } from '../../objects/beings.ts'
import { type CleanStroke, type Path, type Scene, type SceneObject } from '../../types.ts'
import { arm, foot, type Foot, hand, type Hand, leg, type Limb, type P2 } from './body.ts'
import { clamp, ease, hash, lerp, unit } from './hand.ts'

export interface Pose { hx: number; hy: number; hr: number; skull: number[] | null; n: P2; p: P2; arms: [P2, P2][]; legs: [P2, P2][]; foot: number; dress: Path | null; head: CleanStroke | null; used: Set<CleanStroke> }

const twos = (p: number[] | undefined): [P2, P2][] => { const o: [P2, P2][] = []; for (let i = 0; p && i + 4 <= p.length; i += 4) o.push([[p[i]!, p[i + 1]!], [p[i + 2]!, p[i + 3]!]]); return o }
const encloses = (s: CleanStroke) => { const n = s.pts.length, b = s.box; return s.closed || Math.hypot(s.pts[0]! - s.pts[n - 2]!, s.pts[1]! - s.pts[n - 1]!) < (b.w + b.h) * 0.24 }

/** The stick man's bones, from the recogniser's parts where it has them and from the lines themselves where not. */
export function readPose(o: SceneObject, strokes: CleanStroke[]): Pose {
  const b = o.box, used = new Set<CleanStroke>(), round = strokes.filter((s) => encloses(s) && s.box.w < s.box.h * 1.9 && s.box.h < s.box.w * 2.2 && Math.max(s.box.w, s.box.h) > b.h * 0.06 && s.box.h < b.h * 0.6)
  const head = strokes.find((s) => s.role === 'head') ?? round.sort((p, q) => p.box.y - q.box.y)[0] ?? null, H = o.parts.head ?? (head ? [mid(head)[0], mid(head)[1], (head.box.w + head.box.h) / 4] : [b.x + b.w / 2, b.y + b.h * 0.12, b.h * 0.11]), [hx, hy, hr] = H as [number, number, number], bottom = b.y + b.h
  if (head) used.add(head)
  const spine = o.parts.body ?? [hx, hy + hr, hx + (b.x + b.w / 2 - hx) * 0.4, lerp(hy + hr, bottom, 0.56)], n: P2 = [spine[0]!, spine[1]!], p: P2 = [spine[2]!, spine[3]!]
  const cloth = strokes.find((s) => s !== head && (s.role === 'skirt' || s.role === 'dress' || s.role === 'body') && encloses(s)) ?? null, arms = twos(o.parts.arms), legs = twos(o.parts.legs)
  for (const s of strokes) if (s === cloth || s.role === 'body' || s.role === 'arm' || s.role === 'leg') used.add(s)
  if (!arms.length && !legs.length) for (const s of strokes) {
    // a line belongs to the limb its far end belongs to
    if (used.has(s) || Math.hypot(mid(s)[0] - hx, mid(s)[1] - hy) < hr * 1.1) continue
    const m = s.pts.length, ends: P2[] = [[s.pts[0]!, s.pts[1]!], [s.pts[m - 2]!, s.pts[m - 1]!]], off = ([x, y]: P2) => Math.hypot(x - lerp(n[0], p[0], clamp((y - n[1]) / (p[1] - n[1] || 1))), y - clamp(y, n[1], p[1])), [near, far] = off(ends[0]!) < off(ends[1]!) ? [ends[0]!, ends[1]!] : [ends[1]!, ends[0]!]
    if (Math.hypot(far[0] - near[0], far[1] - near[1]) < hr * 0.5) continue
    if (far[1] > p[1] + (bottom - p[1]) * 0.45) legs.push([near, far]); else if (Math.abs(far[0] - hx) > hr * 0.8) arms.push([near, far]); else continue
    used.add(s)
  }
  return { hx, hy, hr, skull: o.parts.skull ?? null, n, p, arms: arms.slice(0, 2), legs: legs.slice(0, 2), foot: Math.max(bottom, ...legs.map((l) => l[1][1])), dress: cloth ? cloth.pts : null, head, used }
}

/** Where the elbow is, if the visitor bent the arm: the point of the line farthest from the straight way. */
function bentAt(strokes: CleanStroke[], a: P2, b: P2): P2 | null {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / L, ny = (b[0] - a[0]) / L
  let far = 0, at: P2 | null = null
  for (const s of strokes) {
    const p = s.pts, n = p.length
    if (Math.min(Math.hypot(p[0]! - b[0], p[1]! - b[1]), Math.hypot(p[n - 2]! - b[0], p[n - 1]! - b[1])) > L * 0.15) continue
    for (let i = 0; i < n; i += 2) { const t = ((p[i]! - a[0]) * (b[0] - a[0]) + (p[i + 1]! - a[1]) * (b[1] - a[1])) / (L * L), d = (p[i]! - a[0]) * nx + (p[i + 1]! - a[1]) * ny; if (t > 0.2 && t < 0.8 && Math.abs(d) > Math.abs(far) && Math.abs(d) < L * 0.7) { far = d; at = [p[i]!, p[i + 1]!] } }
  }
  return Math.abs(far) > L * 0.14 ? at : null
}

export interface Arm { m: Limb; h: Hand; side: number }
export interface Leg { m: Limb; f: Foot; side: number }
export interface Body {
  q: Pose; strokes: CleanStroke[]; others: SceneObject[]
  /** the whole height and the top of the head; the head's share of it, and where its middle was drawn */
  T: number; top: number; hs: number; headX: number
  /** pit of the neck, middle of the hips */
  n: P2; p: P2
  child: boolean; girl: boolean; man: boolean; group: boolean
  /** the side of the leg that carries the weight, 0 for both */
  sway: number
  seed: number
  arms: Arm[]; legs: Leg[]
  /** the circle of the man in the circle and the square, for whoever has the room for it */
  measured: { cx: number; cy: number; R: number } | null
  armOf(side: number, a: P2 | null, far: P2 | null, elbow: P2 | null, ghost?: number): Arm
  legOf(side: number, to: P2, way: number): Leg
  hip(side: number): P2
}

const known = new WeakMap<SceneObject, { key: string; body: Body }>()
/** `circle`: may stand in the circle and the square; `loose`: also who stands alone lets the arms hang. Somebody stays as they are until a stroke is lifted: nobody moves an arm while something else is being drawn. */
export function bodyOf(scene: Scene, i: number, may: { circle: boolean; loose: boolean }): Body {
  const o = scene.objects[i]!, key = [may.circle, may.loose, scene.imagination, i, ...scene.objects.flatMap((q) => [q.kind, q.strokes.length, q.box.x.toFixed(1), q.box.y.toFixed(1), q.box.w.toFixed(1), q.box.h.toFixed(1)])].join(), was = known.get(o)
  if (was?.key === key) return was.body
  const body = stands(scene, i, may)
  known.set(o, { key, body })
  return body
}
function stands(scene: Scene, i: number, may: { circle: boolean; loose: boolean }): Body {
  const o = scene.objects[i]!, strokes = o.strokes.map((k) => scene.strokes[k]!), q = readPose(o, strokes), im = scene.imagination
  const sk = q.skull, headX = sk ? sk[0]! : q.hx, top = sk ? sk[1]! - sk[3]! : q.hy - q.hr, T = Math.max(30, q.foot - top), others = scene.objects.filter((z, k) => k !== i && z.kind === 'figure'), child = others.some((z) => z.box.h * 0.76 > o.box.h), seed = hash(q.hx / 12, q.foot / 12, 3)
  const girl = !!q.dress, group = others.length > 0, man = !girl && !child
  /* the circle and the square are for somebody who stands alone with open arms and has the room */
  const wide = q.arms.length === 2 && q.arms.every(([a, b]) => Math.abs(b[0] - a[0]) > T * 0.1) && (q.arms[0]![1][0] - q.n[0]) * (q.arms[1]![1][0] - q.n[0]) < 0, cx = lerp(q.n[0], q.p[0], 0.5), R = T * 0.605, cy = q.foot - R
  const alone = !others.length && scene.objects.every((z, k) => k === i || !(z.kind !== 'line' && z.kind !== 'sun' && z.kind !== 'moon' && z.kind !== 'star' && z.kind !== 'cloud')), clear = scene.objects.every((z, k) => k === i || Math.hypot(clamp(cx, z.box.x, z.box.x + z.box.w) - cx, clamp(cy, z.box.y, z.box.y + z.box.h) - cy) > R)
  const measured = may.circle && wide && alone && clear && im > 0.45 && T > 300 && cx - R > 12 && cx + R < 988 && cy - R > 8 && q.foot < 794, calmly = !measured && (group || may.loose), sway = calmly ? (unit(seed, 21) < 0.5 ? -1 : 1) : 0
  // the neck stands under the head that was drawn, even if the line for the body began beside it
  if (calmly) q.n = [lerp(q.n[0], headX, 0.55), q.n[1]]
  const natural = (child ? 0.215 : 0.142) * lerp(1.22, 1, ease(120, 420, T)), lean = clamp((q.p[0] - q.n[0]) / Math.max(20, q.p[1] - q.n[1]), -0.4, 0.4)
  /* neck and hip below a head of size hs */
  const under = (hs: number): [P2, P2] => { const Y = (h: number) => top + T * (hs + ((h - 0.137) * (1 - hs)) / 0.863); return [[q.n[0], Y(0.168)], [q.n[0] + lean * (Y(0.483) - Y(0.168)) + sway * 0.02 * T, Y(0.483)]] }
  let hs = natural, [n, p] = under(hs)
  const broad = child ? 0.080 : girl ? 0.082 : 0.102
  // whoever stands in the circle has the proportions he measured; everybody else keeps the head that was built for them
  if (sk && !measured) { hs = clamp((2 * sk[3]!) / T, child ? 0.20 : 0.13, child ? 0.23 : lerp(0.172, 0.148, ease(120, 420, T))); [n, p] = under(hs) }
  /* arms: the way they were drawn, as long as arms are */
  const [byX, upper, fore, palmLong] = [(a: [P2, P2], b: [P2, P2]) => a[1][0] - b[1][0], child ? 0.142 : 0.158, child ? 0.118 : 0.137, child ? 0.092 : girl ? 0.098 : 0.106], drawn = [...q.arms].sort(byX), sides: [number, [P2, P2] | null][] = drawn.length === 2 ? [[-1, drawn[0]!], [1, drawn[1]!]] : drawn.length ? (drawn[0]![1][0] < q.n[0] ? [[-1, drawn[0]!], [1, null]] : [[-1, null], [1, drawn[0]!]]) : [[-1, null], [1, null]]
  const joint = (side: number): P2 => [n[0] + side * broad * T, n[1] + (calmly ? 0.034 : 0.024) * T]
  /* a hand that holds something reaches for it: whatever of the drawing ends there belongs to it */
  const settled = new Set(scene.objects.flatMap((z) => z.strokes)), holds = (b: P2) => scene.strokes.some((s, k) => settled.has(k) && !o.strokes.includes(k) && s.box.w < T * 1.4 && b[0] > s.box.x - 0.07 * T && b[0] < s.box.x + s.box.w + 0.07 * T && b[1] > s.box.y - 0.07 * T && b[1] < s.box.y + s.box.h + 0.07 * T && (() => { for (let j = 0; j < s.pts.length; j += 2) if (Math.hypot(s.pts[j]! - b[0], s.pts[j + 1]! - b[1]) < 0.07 * T) return true; return false })())
  const armOf = (side: number, a: P2 | null, far: P2 | null, elbow: P2 | null, ghost?: number): Arm => {
    const s = joint(side), rest = a && far ? Math.atan2(far[1] - a[1], far[0] - a[0]) : ghost ?? Math.atan2(1, side * 0.17)
    // a hand that reaches past the circle would have been drawn shorter
    let k = 1
    if (measured) { const dx = Math.cos(rest), dy = Math.sin(rest), sx = s[0] - cx, sy = s[1] - cy, b = sx * dx + sy * dy, L = -b + Math.sqrt(Math.max(0, b * b - sx * sx - sy * sy + R * R)); k = clamp(L / ((upper + fore + palmLong) * T), 0.8, 1.04) }
    const low = Math.sin(rest) > 0.75, d0 = elbow && a ? Math.atan2(elbow[1] - a[1], elbow[0] - a[0]) : rest - side * (low ? 0.07 : -0.05), d1 = elbow && far ? Math.atan2(far[1] - elbow[1], far[0] - elbow[0]) : rest + side * (low ? 0.1 : -0.06)
    const E: P2 = [s[0] + Math.cos(d0) * upper * T * k, s[1] + Math.sin(d0) * upper * T * k], W: P2 = [E[0] + Math.cos(d1) * fore * T * k, E[1] + Math.sin(d1) * fore * T * k], m = arm(s, E, W, T * (child ? 1.08 : girl ? 0.88 : 1), side), quiet = calmly && Math.sin(d1) > -0.2 ? 1 : 0
    return { m, h: hand(W, [Math.cos(d1), Math.sin(d1)], palmLong * T * k, Math.sin(d1) > 0.72 ? -side : side, hash(seed, side + 2, ghost ? 1 : 0), quiet ? 1.9 : 1, quiet ? 0.42 : 1), side }
  }
  /* who stands with others does not hold out both arms like a paper doll: the hand that nobody takes lies on the belt or in front of the body, and the other hangs lower */
  const taken = (b: P2) => others.some((z) => b[0] > z.box.x - 0.05 * T && b[0] < z.box.x + z.box.w + 0.05 * T), calm = (side: number, a: P2, b: P2): Arm => {
    const s = joint(side), to = (d: number, l: number, from: P2): P2 => [from[0] + side * Math.cos(d) * l * T, from[1] + Math.sin(d) * l * T], free = sides.filter(([, z]) => z && z[1][1] >= z[0][1] + 0.02 * T && !taken(z[1])).length, pick = free > 1 && side > 0 && unit(seed, 29) < 0.75 ? 0.9 : unit(seed, side + 30) // two busy hands would meet on the belly
    if (holds(b)) { const E = bentAt(strokes, a, b) ?? [lerp(s[0], b[0], 0.53) + side * 0.02 * T, lerp(s[1], b[1], 0.53) + 0.05 * T] as P2; return armOf(side, s, [lerp(b[0], E[0], 0.12), lerp(b[1], E[1], 0.12)], E) }
    if (b[1] < a[1] + 0.02 * T) { const E = bentAt(strokes, a, b); if (E || !calmly) return armOf(side, a, b, E); const d = Math.atan2(b[1] - a[1], Math.abs(b[0] - a[0])), e = to(lerp(d, 0.55, 0.45), upper, s); return armOf(side, s, to(lerp(d, -1.25, 0.6), fore, e), e) } // raised to greet
    if (taken(b)) { const d = lerp(Math.atan2(b[1] - a[1], Math.abs(b[0] - a[0])), 1.40, 0.42), E = to(d + 0.10, upper, s); return armOf(side, s, to(d - 0.16, fore, E), E) }
    const E = pick < 0.45 ? to(1.02, upper, s) : pick < 0.75 ? to(1.30, upper, s) : to(1.40, upper, s)
    return armOf(side, s, pick < 0.45 ? to(2.62, fore, E) : pick < 0.75 ? to(2.92, fore, E) : to(1.56, fore, E), E)
  }
  const arms = sides.map(([d, a]) => (calmly && a ? calm(d, a[0], a[1]) : armOf(d, a && a[0], a && a[1], a && bentAt(strokes, a[0], a[1]))))
  const legsBy = [...q.legs].sort(byX), hip = (side: number): P2 => [p[0] + side * (girl ? 0.044 : 0.049) * T, p[1] - 0.004 * T]
  const legOf = (side: number, to: P2, way: number): Leg => { const h = hip(side), sole = measured ? Math.min(to[1], cy + Math.sqrt(Math.max(0, R * R - (to[0] - cx) ** 2))) : to[1], a: P2 = [to[0], sole - 0.047 * T], k: P2 = [lerp(h[0], a[0], 0.5) + side * 0.006 * T, lerp(h[1], a[1], 0.515)]; return { m: leg(h, k, a, T * (child ? 1.1 : girl ? 0.92 : 1), side), f: foot(a, sole, way, T), side } }
  const feet: P2[] = legsBy.length === 2 ? legsBy.map((l, k): P2 => [l[1][0] + (Math.abs(legsBy[1]![1][0] - legsBy[0]![1][0]) < T * 0.1 ? (k ? 1 : -1) * 0.03 * T : 0), Math.max(l[1][1], q.foot - T * 0.16)]) : [[p[0] - 0.055 * T, q.foot], [p[0] + 0.055 * T, q.foot]]
  // the weight is on one leg, the other foot stands free: his standing figures never straddle
  if (calmly) for (const [k, f] of feet.entries()) { f[0] = lerp(f[0], p[0] + (k ? 1 : -1) * 0.035 * T, (k ? 1 : -1) === sway ? 0.75 : 0.35); f[1] = Math.max(f[1], q.foot - 0.035 * T) }
  const apart = feet[1]![0] - feet[0]![0] > T * 0.16, legs = feet.map((f, k) => legOf(k ? 1 : -1, f, calmly ? (k ? 1 : -1) * ((k ? 1 : -1) === sway ? 0.52 : 0.78) : k ? 1 : apart && !measured ? -1 : 0)) // turned toward us, a foot is shorter
  return { q, strokes, others, T, top, hs, headX: sk && !measured ? headX : lerp(n[0], headX, 0.45), n, p, child, girl, man, group, sway, seed, arms, legs, measured: measured ? { cx, cy, R } : null, armOf, legOf, hip }
}
