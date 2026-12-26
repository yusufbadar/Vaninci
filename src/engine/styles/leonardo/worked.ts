/**
 * The stuffs of craft.ts under a quill or a metal point. The body is drawn and hatched like any other; what is added
 * here tells one stuff from another: seams, nails and grain on boards, the arris of a timber, cane under linen, cracks.
 */
import { box } from '../../shapes.ts'
import type { Path } from '../../types.ts'
import type { Beam, Crafted, Fold, Piece } from './craft.ts'
import { clamp, drift, hash, lerp, type Nib, Run, stroke, trace, unit } from './hand.ts'
import { compass, crags, inside, rule, type Vec } from './nature.ts'
import { GALL, type Ink, Mask } from './quill.ts'
import { isHand } from './stuffs.ts'

/** Where a straight line at `v` across the way `a` runs inside an outline: pairs of places along it. */
export function spans(p: Path, a: number, v: number): [number, number][] {
  const c = Math.cos(a), s = Math.sin(a), u: number[] = [], n = p.length
  for (let i = 0; i < n; i += 2) { const j = (i + 2) % n, va = p[i + 1]! * c - p[i]! * s - v, vb = p[j + 1]! * c - p[j]! * s - v; if ((va > 0) === (vb > 0)) continue; const t = va / (va - vb); u.push(lerp(p[i]!, p[j]!, t) * c + lerp(p[i + 1]!, p[j + 1]!, t) * s) }
  u.sort((x, y) => x - y); const out: [number, number][] = []; for (let i = 0; i + 1 < u.length; i += 2) out.push([u[i]!, u[i + 1]!]); return out
}
const turnOf = (p: Path) => { let A = 0; const n = p.length; for (let i = 0; i < n; i += 2) A += p[i]! * p[(i + 3) % n]! - p[(i + 2) % n]! * p[i + 1]!; return A > 0 ? 1 : -1 }
/** The stretches of an outline that turn away from the light, moved inward by `d`: a second line there is a thickness. */
function shadeSide(p: Path, d: number, light: Vec): number[][] {
  const n = p.length, g = turnOf(p), out: number[][] = []; let run: number[] = []
  for (let i = 0; i <= n; i += 2) { const a = i % n, b = (i + 2) % n, dx = p[b]! - p[a]!, dy = p[b + 1]! - p[a + 1]!, l = Math.hypot(dx, dy); if (l < 0.3) continue; const nx = (dy / l) * g, ny = (-dx / l) * g; if (nx * light[0] + ny * light[1] < -0.15) run.push(p[a]! - nx * d, p[a + 1]! - ny * d, p[b]! - nx * d, p[b + 1]! - ny * d); else { if (run.length > 5) out.push(run); run = [] } }
  if (run.length > 5) out.push(run)
  return out
}

/** The same things somewhere else, `scale` times as large: every place is moved by `t`, every direction with it. */
export function turnedRound(k: Crafted, t: (x: number, y: number) => Vec, scale: number): Crafted {
  const spot = (p: readonly [number, number]): [number, number] => { const [x, y] = t(p[0], p[1]); return [x, y] }, all = (p: ArrayLike<number>) => { const o: number[] = []; for (let i = 0; i < p.length; i += 2) o.push(...t(p[i]!, p[i + 1]!)); return o }, way = (x: number, y: number, a: number) => { const [x0, y0] = t(x, y), [x1, y1] = t(x + Math.cos(a), y + Math.sin(a)); return Math.atan2(y1 - y0, x1 - x0) }
  const pieces = new Map(k.pieces.map((q) => { const path = new Float32Array(all(q.path)) as Path, x = q.b.x + q.b.w / 2, y = q.b.y + q.b.h / 2; return [q, { ...q, path, b: box(path), way: way(x, y, q.way), wide: Math.max(5, q.wide * scale), area: q.area * scale * scale, tips: q.tips.map((e) => { const [X, Y] = t(e.x, e.y), a = way(e.x, e.y, Math.atan2(e.dy, e.dx)); return { ...e, x: X, y: Y, dx: Math.cos(a), dy: Math.sin(a), w: e.w * scale } }) }] as const }))
  return {
    ...k, pieces: [...pieces.values()], beams: k.beams.map((q) => ({ ...q, a: spot(q.a), b: spot(q.b), w: q.w * scale })), folds: k.folds.map((f) => ({ ...f, p: all(f.p), on: pieces.get(f.on) ?? f.on, L: f.L * scale })), pegs: k.pegs.map(([x, y, r]) => [...t(x, y), r * scale]), lashings: k.lashings.map((q) => { const [x, y] = t(q.x, q.y), on = (b: Beam) => ({ ...b, a: spot(b.a), b: spot(b.b) }); return { x, y, w: q.w * scale, under: on(q.under), over: on(q.over) } }),
    beads: k.beads.map((b) => { const [x, y] = t(b.t.box.x + b.t.box.w / 2, b.t.box.y + b.t.box.h / 2 + b.down), w = b.t.box.w * scale, h = b.t.box.h * scale; return { on: pieces.get(b.on) ?? b.on, down: 0, t: { ...b.t, box: { x: x - w / 2, y: y - h / 2, w, h } } } }),
  }
}

export function worked(ink: Ink, k: Crafted, o: { /** from a piece to the number of its region, or -1 */ partOf: (part: number) => number; light: Vec; firm: number; load: number; metal: boolean; sign: number }) {
  const { light, metal } = o, nib = (part: number, w: number, load: number, seed: number): Nib => ({ w: o.firm * w, load: load * (metal ? 1.15 : 1), color: GALL, mask: part === Mask.open ? part : Mask.edge(part), seed }), of = (key: string, p: ArrayLike<number>) => [key, o.sign, ...Array.from(p, (v) => v.toFixed(0))].join()
  for (const q of k.pieces) { const n = o.partOf(q.part); if (n >= 0 && !q.built) ink.keep(of('piece' + q.stuff + n + q.way.toFixed(2), q.path), () => { if (q.stuff === 'board') boards(ink, q, light, (w, l, s) => nib(n, w, l, s)); else if (q.stuff === 'linen') canes(ink, q, light, (w, l, s) => nib(n, w, l, s)); else if (q.stuff === 'rock') stone(ink, q, light, (w, l, s) => nib(n, w, l, s)); else if (q.stuff === 'skin' && isHand(q)) nails(ink, q, (w, l, s) => nib(n, w, l, s)) }) }
  for (const q of k.beams) { const n = o.partOf(q.part); if (n >= 0) ink.keep(of('beam' + n + q.w.toFixed(1) + q.joined, [...q.a, ...q.b]), () => timber(ink, q, light, (w, l, s) => nib(n, w, l, s))) }
  for (const f of k.folds) { const n = o.partOf(f.on.part); if (n >= 0) ink.keep(of('fold' + f.on.stuff + n, f.p), () => crease(ink, f, light, (w, l, s) => nib(n, w, l, s))) }
  for (const [x, y, r] of k.pegs) compass(ink, x, y, r, { ...nib(0, 0.42, 1.2, hash(x, y)), mask: Mask.all })
  for (const b of k.beads) {
    const n = o.partOf(b.on.part), x = b.t.box.x + b.t.box.w / 2, y = b.t.box.y + b.t.box.h / 2 + b.down, r = clamp(Math.max(b.t.box.w, b.t.box.h) / 2, 2.6, 13), seed = hash(x / 9, y / 9); if (n < 0) continue
    // an eye keeps a spot of paper toward the light, a bored hole is dark
    const run = new Run(), turns = Math.max(1, r / 1.6), many = Math.ceil(turns * 12), gx = x - light[0] * r * 0.22, gy = y - light[1] * r * 0.22; for (let i = 0; i <= many; i++) { const t = 1 - i / many, a = (i / 12) * Math.PI * 2 + unit(seed) * 6; run.push(gx + Math.cos(a) * r * 0.72 * t, gy + Math.sin(a) * r * 0.72 * t) }
    stroke(ink, run, 0, run.L, { ...nib(n, 0.8, 2, seed), w: 1.3 }, undefined, [1, 2], 2); compass(ink, x, y, r, nib(n, 0.5, 1.5, seed + 1))
  }
  // seven turns of cord where two timbers cross
  for (const q of k.lashings) {
    const dx = q.over.b[0] - q.over.a[0], dy = q.over.b[1] - q.over.a[1], ex = q.under.b[0] - q.under.a[0], ey = q.under.b[1] - q.under.a[1], a = (Math.atan2(dy, dx) + Math.atan2(ey, ex)) / 2
    for (const g of [0, Math.PI / 2]) for (let i = -2; i <= 2; i++) { const c = Math.cos(a + g), s = Math.sin(a + g), R = q.w * 1.5, d = i * q.w * 0.34, x = q.x - s * d, y = q.y + c * d; trace(ink, [x - c * R, y - s * R, x + light[0] * 1.5, y + light[1] * 1.5, x + c * R, y + s * R], { ...nib(0, 0.42, 1.2, hash(i + 9, g * 9)), mask: Mask.all }, [0.7, 1, 0.7], 4) }
  }
}
type Point = (w: number, load: number, seed: number) => Nib

/** Seams from edge to edge, now and then a joint across a board with its two pairs of nails, and a little grain in the shade. */
function boards(ink: Ink, q: Piece, light: Vec, nib: Point) {
  const c = Math.cos(q.way), s = Math.sin(q.way), R = Math.hypot(q.b.w, q.b.h) / 2, mid = (q.b.y + q.b.h / 2) * c - (q.b.x + q.b.w / 2) * s, at = (u: number, v: number): Vec => [u * c - v * s, u * s + v * c], along = (u0: number, u1: number, v: number, n: Nib) => { const [a, b] = at(u0, v), [d, e] = at(u1, v); rule(ink, a, b, d, e, n) }
  for (let k = 0, v = mid - R + q.wide * 0.6; v < mid + R; v += q.wide, k++) {
    for (const [a, b] of spans(q.path, q.way, v)) if (b - a > 6) { along(a, b, v, nib(0.52, 1.35, hash(q.seed, k))); if (unit(q.seed, k, 2) < 0.5) { const m = lerp(a, b, unit(q.seed, k, 3)); along(m, Math.min(b, m + (b - a) * 0.4), v + 1.7, nib(0.30, 0.9, hash(q.seed, k, 4))) } }
    const m = v + q.wide / 2; for (const [a, b] of spans(q.path, q.way, m)) {
      if (b - a < 20) continue
      if (b - a > 90) for (let j = 0, u = a + 60 + 90 * unit(q.seed, k, 5); u < b - 24; j++, u += 120 + 90 * unit(q.seed, k, j, 6)) { const [x0, y0] = at(u, v), [x1, y1] = at(u, v + q.wide); rule(ink, x0, y0, x1, y1, nib(0.46, 1.3, hash(q.seed, k, j, 7))); for (const e of [-4.5, 4.5]) for (const g of [0.25, 0.75]) { const [x, y] = at(u + e, v + q.wide * g); compass(ink, x, y, 0.8, nib(0.5, 1.8, hash(k, j, g * 8))) } }
      for (let j = 0; j < Math.max(1, (b - a) / 70); j++) { const u0 = (h: number) => unit(q.seed, k, j, h), u = lerp(a, b, u0(8)), l = lerp(12, 46, u0(9)), y = v + q.wide * lerp(0.2, 0.8, u0(10)), e = Math.min(b - 2, u + l); if (e - u > 6) { const [x0, y0] = at(u, y), [xm, ym] = at((u + e) / 2, y + (u0(11) - 0.5) * 3), [x1, y1] = at(e, y); trace(ink, [x0, y0, xm, ym, x1, y1], nib(0.30, 0.85, hash(q.seed, k, j, 12)), [0.2, 1, 0.2], 5) } }
    }
  }
  for (const [i, r] of shadeSide(q.path, clamp(q.wide * 0.20, 2.6, 5), light).entries()) trace(ink, r, nib(0.5, 1.3, hash(q.seed, i, 20)), [0.6, 1, 0.8, 1, 0.5], 5)
}

/** The arris between the lit and the dark face, grain, and the rings of the tree where it is sawn off. */
function timber(ink: Ink, q: Beam, light: Vec, nib: Point) {
  const dx = q.b[0] - q.a[0], dy = q.b[1] - q.a[1], l = Math.hypot(dx, dy) || 1, up = (-dy * light[0] + dx * light[1]) / l >= 0 ? 1 : -1, nx = (-dy / l) * up, ny = (dx / l) * up, w = q.w, at = (t: number, o: number): Vec => [q.a[0] + dx * t + nx * w * o, q.a[1] + dy * t + ny * w * o]
  trace(ink, [...at(0, -0.22), ...at(0.5, -0.22), ...at(1, -0.22)], nib(0.55, 1.45, q.seed), [0.8, 1, 0.8, 1, 0.8], 6)
  // the dark face is closed with strokes that run across it at a slant
  for (let k = 1, n = Math.floor(l / 4.6); k < n; k++) { const t = (k + 0.5 * (unit(q.seed, k) - 0.5)) / n; trace(ink, [...at(t, -0.28), ...at(t + (w * 0.5) / l, -0.96)], nib(0.36, 1.05, hash(q.seed, k, 2)), [1, 0.7], 5) }
  for (let k = 0; k < 2 + l / 70; k++) { const u = (j: number) => unit(q.seed, k, j, 3), a = u(1) * 0.85, b = Math.min(0.98, a + lerp(14, 50, u(2)) / l), o = lerp(0.0, 0.75, u(3)); trace(ink, [...at(a, o), ...at((a + b) / 2, o + 0.08), ...at(b, o)], nib(0.30, 0.9, hash(q.seed, k, 4)), [0.2, 1, 0.2], 5) }
  for (const e of [0, 1] as const) if (!q.joined[e]) { const s = (e ? -1 : 1) * (w * 0.42) / l; trace(ink, [...at(e + s, -0.98), ...at(e + s * 0.8, 0), ...at(e + s, 0.98)], nib(0.44, 1.2, hash(q.seed, e, 5)), [0.8, 1, 0.8], 4); const [x, y] = at(e + s * 0.45, 0.1); compass(ink, x, y, w * 0.16, nib(0.3, 0.9, hash(q.seed, e, 6))) }
}

/** Canes from edge to edge, each doubled on its dark side and bowed a little, one along the middle, and stitches round the hem. */
function canes(ink: Ink, q: Piece, light: Vec, nib: Point) {
  const a = q.way + Math.PI / 2, c = Math.cos(a), s = Math.sin(a), R = Math.hypot(q.b.w, q.b.h) / 2, mid = (q.b.y + q.b.h / 2) * c - (q.b.x + q.b.w / 2) * s, gap = clamp(R * 0.22, 22, 56), at = (u: number, v: number): Vec => [u * c - v * s, u * s + v * c], back: number[] = []
  for (let v = mid - R + gap * 0.5, k = 0; v < mid + R; v += gap, k++) {
    const all = spans(q.path, a, v), z = all.reduce<[number, number] | null>((m, e) => (!m || e[1] - e[0] > m[1] - m[0] ? e : m), null); if (!z || z[1] - z[0] < 10) continue
    const bow = 0.1 * (z[1] - z[0]), m = (z[0] + z[1]) / 2; back.push(...at(m, v + bow)); for (const [d, w] of [[0, 0.55], [2.2, 0.36]] as const) trace(ink, [...at(z[0], v + d), ...at(m, v + bow + d), ...at(z[1], v + d)], nib(w, 1.3, hash(q.seed, k, d)), [0.9, 1, 0.9], 6)
    // between two canes the linen hangs, and the hollow is dark next to the cane
    for (let i = 0, n = Math.floor((z[1] - z[0]) / 6); i < n; i++) { const u = lerp(z[0], z[1], (i + 0.5) / n), h = bow * (1 - ((i + 0.5) / n * 2 - 1) ** 2), l = gap * lerp(0.18, 0.42, unit(q.seed, k, i)), g = light[0] * -s + light[1] * c > 0 ? -1 : 1; trace(ink, [...at(u, v + h + g * 2), ...at(u + l * 0.35, v + h + g * (l + 2))], nib(0.32, 0.95, hash(q.seed, k, i, 3)), [1, 0.2], 5) }
  }
  if (back.length > 5) for (const d of [-1.3, 1.3]) trace(ink, back.map((v, i) => v + (i & 1 ? -c * d * 0 + d : 0)), nib(0.5, 1.3, hash(q.seed, d + 5)), [0.8, 1, 0.8], 6)
  const g = turnOf(q.path); for (let i = 0; i < q.path.length; i += 2) { const j = (i + 2) % q.path.length, x = q.path[i]!, y = q.path[i + 1]!, dx = q.path[j]! - x, dy = q.path[j + 1]! - y, l = Math.hypot(dx, dy) || 1; if (i % 4) continue; const nx = (-dy / l) * g, ny = (dx / l) * g; trace(ink, [x + nx * 1.5, y + ny * 1.5, x + nx * 5 + (dx / l) * 2.5, y + ny * 5 + (dy / l) * 2.5], nib(0.34, 1.1, hash(q.seed, i, 8)), [1, 0.6], 4) }
}

/** Ledges from the crest down, as on every rock he drew, and one or two long cracks. */
function stone(ink: Ink, q: Piece, light: Vec, nib: Point) {
  const p = q.path, g = turnOf(p), up: number[] = []; for (let i = 0; i < p.length; i += 2) { const j = (i + 2) % p.length; if ((p[j]! - p[i]!) * g > 0.2) up.push(p[i]!, p[i + 1]!) }
  if (up.length > 8) crags(ink, new Float32Array(up) as Path, q.b, { nib: nib(0.42, 1.1, q.seed), light, seed: q.seed, angle: 1.25, within: (x, y) => inside(p, x, y) })
  for (let k = 0; k < 2; k++) { let x = q.b.x + q.b.w * lerp(0.25, 0.75, unit(q.seed, k, 1)), y = q.b.y + q.b.h * lerp(0.2, 0.5, unit(q.seed, k, 2)), a = lerp(0.8, 2.2, unit(q.seed, k, 3)); const way = [x, y]; for (let i = 0; i < 7; i++) { a += (unit(q.seed, k, i, 9) - 0.5) * 1.4; const l = Math.sqrt(q.area) * lerp(0.03, 0.08, unit(q.seed, k, i, 10)); x += Math.cos(a) * l; y += Math.sin(a) * l; if (!inside(p, x, y)) break; way.push(x, y) } if (way.length > 7) trace(ink, way, nib(0.5, 1.4, hash(q.seed, k, 11)), [0.4, 1, 0.7, 0.2], 4) }
}

function nails(ink: Ink, q: Piece, nib: Point) {
  const mx = q.tips.reduce((a, t) => a + t.dx, 0), my = q.tips.reduce((a, t) => a + t.dy, 0)
  for (const [i, t] of q.tips.entries()) if (t.dx * mx + t.dy * my > 0 && !t.sharp) {
    const r = clamp(t.w * 0.17, 2.4, 8), at = (d: number, o: number): Vec => [t.x - t.dx * d - t.dy * o, t.y - t.dy * d + t.dx * o]
    trace(ink, [...at(r * 0.6, -r * 0.8), ...at(r * 2.2, -r * 0.95), ...at(r * 3, 0), ...at(r * 2.2, r * 0.95), ...at(r * 0.6, r * 0.8)], nib(0.42, 1.2, hash(q.seed, i)), [0.5, 1, 0.8, 1, 0.5], 3)
    for (const d of [2.0, 2.12, 4.0, 4.1]) trace(ink, [...at(t.w * d, -t.w * 0.24), ...at(t.w * (d + 0.07), 0), ...at(t.w * d, t.w * 0.24)], nib(0.32, 0.95, hash(q.seed, i, d * 9)), [0.2, 1, 0.2], 3)
  }
}

/** A line drawn on a body: a batten on boards, a seam in linen, a fold with a soft side anywhere else. */
function crease(ink: Ink, f: Fold, light: Vec, nib: Point) {
  const { p, on: q } = f, seed = hash(p[0]! / 9, p[1]! / 9, 31)
  if (q.stuff === 'board' && f.bend < 0.05 && f.L > 50) {
    const x0 = p[0]!, y0 = p[1]!, dx = p.at(-2)! - x0, dy = p.at(-1)! - y0, l = Math.hypot(dx, dy) || 1, w = clamp(Math.sqrt(q.area) * 0.02, 2.4, 5)
    for (const o of [-w, w]) rule(ink, x0 - (dy / l) * o, y0 + (dx / l) * o, x0 + dx - (dy / l) * o, y0 + dy + (dx / l) * o, nib(0.55, 1.5, hash(seed, o + 9)))
    for (let k = 0, n = Math.max(2, Math.round(l / 55)); k < n; k++) compass(ink, x0 + (dx * (k + 0.5)) / n, y0 + (dy * (k + 0.5)) / n, 1.1, nib(0.5, 1.8, hash(seed, k)))
    return
  }
  const body = q.stuff === 'fur' || q.stuff === 'skin'
  trace(ink, p, nib(body ? 0.62 : 0.75, body ? 1.25 : 1.6, seed), [0.35, 1, 0.9, 0.3], 5)
  // a few strokes on its dark side let it sink in
  const n = Math.floor(f.L / 7); for (let k = 1; k < n; k++) { const i = Math.min(p.length / 2 - 2, Math.floor((k / n) * (p.length / 2 - 1))) * 2, t = (k / n) * (p.length / 2 - 1) - i / 2, x = lerp(p[i]!, p[i + 2]!, t), y = lerp(p[i + 1]!, p[i + 3]!, t), l = lerp(5, 12, unit(seed, k)) * (0.4 + drift(k / 5, seed)); trace(ink, [x, y, x - light[0] * l + 2, y - light[1] * l + 1], nib(0.32, 0.9, hash(seed, k)), [1, 0.15], 5) }
}
