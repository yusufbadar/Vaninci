/**
 * The heart. Whoever draws the heart of a playing card gets the organ that he took out of an ox in 1513: the two lobes
 * stay, great vessels rise from the cleft between them, cut off like pipes, and the arteries that feed the muscle run down
 * its face like rivers on a map. The same plan serves the pen, the metal point and the oil.
 */
import type { Easel } from '../../compose.ts'
import { crayon } from '../../objects/beings.ts'
import { box, path } from '../../shapes.ts'
import type { Look } from '../../style.ts'
import { type Fill, Material as M, type Path, type Scene, type SceneObject } from '../../types.ts'
import { clamp, contour, curveAt, ease, hash, hatch, lerp, type Nib, on, RAD, runs, trace, unit } from './hand.ts'
import type { Stage } from './head.ts'
import { compass, inside } from './nature.ts'
import { GALL, Mask, sign } from './quill.ts'
import type { Sitter } from './sitters.ts'

type P2 = [number, number]
export interface Tube { path: Path; /** the middle, and half the width along it */ line: number[]; r: number[]; kind: 'artery' | 'vein' | 'lung'; /** the open end: middle, half width, direction */ mouth: [number, number, number, number]; back: boolean }
export interface River { line: number[]; w: number; vein: boolean }
export interface Organ { body: Path; tubes: Tube[]; rivers: River[]; cleft: P2; x: number; y: number; w: number; h: number; U: number; seed: number }

/** The outline the visitor drew, without its corners. */
function flesh(p: ArrayLike<number>, n = 96): number[] {
  const m = p.length >> 1, s = [0]
  for (let i = 0; i < m; i++) { const j = (i + 1) % m; s.push(s[i]! + Math.hypot(p[j * 2]! - p[i * 2]!, p[j * 2 + 1]! - p[i * 2 + 1]!)) }
  let q: number[] = []
  for (let k = 0, i = 0; k < n; k++) { const at = (s[m]! * k) / n; while (i < m - 1 && s[i + 1]! < at) i++; const t = (at - s[i]!) / (s[i + 1]! - s[i]! || 1), j = (i + 1) % m; q.push(lerp(p[i * 2]!, p[j * 2]!, t), lerp(p[i * 2 + 1]!, p[j * 2 + 1]!, t)) }
  for (let r = 0; r < 7; r++) q = q.map((v, i) => 0.5 * v + 0.25 * (q[(i + 2) % q.length]! + q[(i - 2 + q.length) % q.length]!))
  return q
}

/** A tube round a curve through the points c, as wide as r says. */
function tube(c: P2[], r: number[], kind: Tube['kind'], back: boolean): Tube {
  const p = c.flat(), n = 26, line: number[] = [], rs: number[] = [], L: number[] = [], R: number[] = []
  for (let i = 0; i <= n; i++) { curveAt(p, i / n); line.push(on.x, on.y); const t = (i / n) * (r.length - 1), k = Math.min(r.length - 2, Math.floor(t)); rs.push(lerp(r[k]!, r[k + 1]!, t - k)) }
  let dx = 0, dy = -1
  for (let i = 0; i <= n; i++) { const a = Math.max(0, i - 1), b = Math.min(n, i + 1), x = line[b * 2]! - line[a * 2]!, y = line[b * 2 + 1]! - line[a * 2 + 1]!, l = Math.hypot(x, y) || 1; dx = x / l; dy = y / l; const w = rs[i]!; L.push(line[i * 2]! + dy * w, line[i * 2 + 1]! - dx * w); R.unshift(line[i * 2]! - dy * w, line[i * 2 + 1]! + dx * w) }
  // the open end bulges by the depth of its ellipse
  const w = rs[n]!, ex = line[n * 2]!, ey = line[n * 2 + 1]!, cap: number[] = []
  for (let k = 1; k < 8; k++) { const a = (Math.PI * k) / 8; cap.push(ex + dy * w * Math.cos(a) + dx * w * 0.42 * Math.sin(a), ey - dx * w * Math.cos(a) + dy * w * 0.42 * Math.sin(a)) }
  return { path: new Float32Array([...L, ...cap, ...R]) as Path, line, r: rs, kind, mouth: [ex, ey, w, Math.atan2(dy, dx)], back }
}

/** The outline of a drawn heart, if the visitor closed one. */
export function outlineOf(scene: Scene, o: SceneObject): ArrayLike<number> | null {
  const s = o.strokes.map((k) => scene.strokes[k]!).filter((z) => z.pts.length > 14).sort((a, b) => b.box.w * b.box.h - a.box.w * a.box.h)[0]
  return s && s.box.w > 46 && s.box.h > 46 && s.box.w > o.box.w * 0.7 && s.box.h > o.box.h * 0.6 ? s.pts : null
}

export function organOf(p: ArrayLike<number>, seed: number): Organ {
  const q = flesh(p), b0 = box(new Float32Array(q) as Path)
  // the tip of a heart points to its left
  for (let i = 0; i < q.length; i += 2) { const t = clamp((q[i + 1]! - b0.y) / b0.h); q[i] = q[i]! + 0.05 * b0.w * t * t }
  const body = new Float32Array(q) as Path, { x, y, w, h } = box(body), U = Math.min(w, h * 1.08), cx = x + w / 2
  // the cleft is the lowest place of the upper edge near the middle
  let cleft: P2 = [cx, y + 0.02 * h]
  for (let k = -12; k <= 12; k++) { const px = cx + (k / 12) * w * 0.26; let py = y; while (py < y + h * 0.55 && !inside(body, px, py)) py += h * 0.01; if (py > cleft[1] && py < y + h * 0.5) cleft = [px, py] }
  const [nx, ny] = cleft, deep = ny - y, room = clamp((ny - 16) / (deep + 0.30 * U), 0.45, 1), up = (v: number) => ny - (deep + v * U) * room, at = (u: number, v: number): P2 => [nx + u * U, v >= 0 ? ny + v * U : ny + v * U * room], r = (v: number) => v * U
  const tubes: Tube[] = [
    // the great vein comes down behind the one lobe, the branches of the arch stand behind it
    tube([[nx - 0.235 * U, ny + 0.10 * U], [nx - 0.225 * U, up(0.02)], [nx - 0.205 * U, up(0.17)]], [r(0.050), r(0.046), r(0.052)], 'vein', true),
    tube([[nx + 0.015 * U, up(0.13)], [nx - 0.005 * U, up(0.20)], [nx - 0.030 * U, up(0.285)]], [r(0.024), r(0.021), r(0.024)], 'artery', true),
    tube([[nx + 0.095 * U, up(0.15)], [nx + 0.100 * U, up(0.22)], [nx + 0.095 * U, up(0.30)]], [r(0.022), r(0.020), r(0.023)], 'artery', true),
    tube([[nx + 0.175 * U, up(0.13)], [nx + 0.195 * U, up(0.20)], [nx + 0.230 * U, up(0.27)]], [r(0.022), r(0.020), r(0.023)], 'artery', true),
    tube([at(-0.02, 0.12), [nx - 0.055 * U, lerp(ny, up(0), 0.5)], [nx - 0.035 * U, up(0.075)], [nx + 0.085 * U, up(0.135)], [nx + 0.215 * U, up(0.080)], [nx + 0.275 * U, up(-0.05)], [nx + 0.285 * U, lerp(up(0), ny, 0.6)]], [r(0.066), r(0.064), r(0.062), r(0.060), r(0.056), r(0.050), r(0.046)], 'artery', true),
    // the vessel to the lungs lies in front of all
    tube([at(0.045, 0.21), at(0.060, 0.08), [nx + 0.100 * U, lerp(ny, up(0), 0.45)], [nx + 0.190 * U, up(-0.055)], [nx + 0.330 * U, up(0.020)]], [r(0.074), r(0.070), r(0.062), r(0.056), r(0.058)], 'lung', false),
  ]
  /* the arteries of the muscle: one goes down to the tip, one round the other side; both send out branches that fork */
  const rivers: River[] = [], tip = (() => { let k = 0; for (let i = 0; i < body.length; i += 2) if (body[i + 1]! > body[k + 1]!) k = i; return [body[k]!, body[k + 1]!] as P2 })(), wet = (p: P2, m = 0.03): boolean => inside(body, p[0], p[1]) && inside(body, p[0] + m * U, p[1]) && inside(body, p[0] - m * U, p[1]) && inside(body, p[0], p[1] + m * U) && inside(body, p[0], p[1] - m * U)
  const flow = (from: P2, a: number, L: number, w: number, turn: number, vein: boolean, forks: number, id: number) => {
    const line: number[] = [...from], n = Math.max(4, Math.round(L / 9)); let [px, py] = from, d = a
    const kids: [P2, number, number][] = []
    for (let i = 1; i <= n; i++) { d += turn / n + 0.16 * Math.sin(i * 1.3 + id) * (6 / n); px += (Math.cos(d) * L) / n; py += (Math.sin(d) * L) / n; if (!wet([px, py])) break; line.push(px, py); if (forks > 0 && i > n * 0.2 && i % Math.max(2, Math.round(n / (forks + 1))) === 0) kids.push([[px, py], d, i / n]) }
    if (line.length > 5) rivers.push({ line, w, vein })
    kids.forEach(([p, e, t], k) => { const side = (k + id) % 2 ? 1 : -1; flow(p, e + side * lerp(0.80, 1.10, unit(seed, id, k)), L * lerp(0.50, 0.17, t) * lerp(0.8, 1.2, unit(seed, id, k, 2)), w * 0.62, side * -0.55, vein, forks > 3 && t < 0.6 ? 2 : 0, id * 7 + k + 1) })
  }
  const start = at(0.085, 0.215), far = Math.hypot(tip[0] - start[0], tip[1] - start[1]), way = Math.atan2(tip[1] - start[1], tip[0] - start[0])
  flow(start, way - 0.22, far * 0.93, 0.0155 * U, 0.42, false, 6, 1)
  flow([start[0] - 0.030 * U, start[1] + 0.01 * U], way - 0.18, far * 0.52, 0.0085 * U, 0.62, true, 0, 2)
  flow(at(-0.055, 0.15), Math.PI - 0.30, 0.40 * U, 0.0145 * U, -1.25, false, 4, 3)
  return { body, tubes, rivers, cleft, x, y, w, h, U, seed }
}

/** How much of the light from the upper left a place on the muscle misses: 0 in the light, 1 in the deepest shade. */
export function shadeAt(o: Organ, x: number, y: number, light: readonly number[]): number {
  const t = clamp((y - o.y) / o.h), wide = lerp(1, 0.42, ease(0.35, 1, t)), u = (x - (o.x + o.w * lerp(0.5, 0.54, t))) / (o.w * 0.5 * wide), v = (y - (o.y + o.h * 0.42)) / (o.h * 0.62), k = -(u * light[0]! + v * light[1]!) / 1.25, hollow = Math.exp(-(((x - o.cleft[0]) / (0.12 * o.U)) ** 2) - ((y - o.cleft[1]) / (0.16 * o.U)) ** 2)
  return clamp(ease(-0.25, 0.85, k) - 0.30 * ease(0.80, 1.15, k) + 0.45 * hollow)
}

/** A strip along a line, to leave it bare. */
function strip(line: number[], w: number): Path {
  const n = line.length / 2, L: number[] = [], R: number[] = []
  for (let i = 0; i < n; i++) { const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1), x = line[b * 2]! - line[a * 2]!, y = line[b * 2 + 1]! - line[a * 2 + 1]!, l = Math.hypot(x, y) || 1, t = w * (1 - 0.6 * (i / n)); L.push(line[i * 2]! + (y / l) * t, line[i * 2 + 1]! - (x / l) * t); R.unshift(line[i * 2]! - (y / l) * t, line[i * 2 + 1]! + (x / l) * t) }
  return path([...L, ...R])
}

/** The heart with the pen or the metal point. */
export function organ(scene: Scene, i: number, look: Look, e: Easel): Sitter | null {
  const o = scene.objects[i]!, drawn = outlineOf(scene, o); if (!drawn) return null
  const seed = hash(o.box.x / 12, o.box.y / 12, 19), g = organOf(drawn, seed), { U } = g, red = crayon(e, o.strokes.map((k) => scene.strokes[k]!)), color = red ?? look.role('paper', 0), paper = look.role('paper', 0)
  const part = (p: Path, own: boolean): Fill => ({ type: 'fill', paths: [p], color: own ? color : paper, mat: M.object, bulge: 0.4, object: i }), back = g.tubes.filter((t) => t.back).map((t) => ({ t, f: part(t.path, false) })), body = part(g.body, true), front = g.tubes.filter((t) => !t.back).map((t) => ({ t, f: part(t.path, true) }))
  const fills = [...back.map((z) => z.f), body, ...front.map((z) => z.f)], own = fills.map((f) => (red && f.color === color ? 0.5 : 0))
  return {
    object: i, fills, own, round: true, study: (s, x, y, r) => valve(s, x, y + r * 0.12, r, seed),
    draw(s, partOf) {
      const id = partOf(body), ids = fills.map(partOf)
      s.ink.keep(['heart', sign([g.body]), ids, s.angle, s.metal].join(), () => {
        const pen = s.firm * lerp(0.5, 1, ease(90, 420, U)), nib = (w: number, load: number, n: number, mask: number): Nib => ({ w: pen * w, load: s.load * load, color: GALL, mask, seed: hash(seed, n), light: s.light }), bare = g.rivers.filter((r) => r.w > 2.2).map((r) => strip(r.line, r.w * 0.95))
        const pipe = ({ t, f }: { t: Tube; f: Fill }, k: number) => {
          const m = Mask.edge(partOf(f), 1.2), n = t.r.length, p = t.path, L = Array.from(p.slice(0, n * 2)), R: number[] = [], skip = t.back ? 0 : 4
          for (let j = p.length - 2; j >= p.length - n * 2; j -= 2) R.push(p[j]!, p[j + 1]!)
          // which of its two sides lies in the shade
          const mid = Math.floor(n / 2) * 2, dark = (L[mid]! - R[mid]!) * s.light[0] + (L[mid + 1]! - R[mid + 1]!) * s.light[1] < 0 ? L : R, lit = dark === L ? R : L
          trace(s.ink, dark.slice(skip * 2), nib(0.95, 1.15, 100 + k * 9, m), [0.6, 1, 0.9, 1.1], 4); trace(s.ink, lit.slice(skip * 2), nib(0.66, 0.95, 101 + k * 9, m), [0.4, 0.8, 0.7, 0.9], 4)
          if (!s.metal) trace(s.ink, dark.slice((skip + 5) * 2, -8), nib(0.6, 0.8, 102 + k * 9, m), [0.2, 0.9, 0.2], 5, 2)
          // short strokes round the pipe, from the dark side
          for (let q = 0, at = skip + 0.5; at < n - 1.2; q++) {
            const j = Math.floor(at), z = at - j, get = (a: number[], c: number) => lerp(a[j * 2 + c]!, a[j * 2 + 2 + c]!, z), dx = get(dark, 0), dy = get(dark, 1), lx = get(lit, 0), ly = get(lit, 1), reach = lerp(0.42, 0.72, unit(seed, k, q)), ax = t.line[j * 2 + 2]! - t.line[j * 2]!, ay = t.line[j * 2 + 3]! - t.line[j * 2 + 1]!, al = Math.hypot(ax, ay) || 1, sag = 0.28 * t.r[j]!
            trace(s.ink, [dx, dy, lerp(dx, lx, reach * 0.5) - (ax / al) * sag * 0.8, lerp(dy, ly, reach * 0.5) - (ay / al) * sag * 0.8, lerp(dx, lx, reach) - (ax / al) * sag, lerp(dy, ly, reach) - (ay / al) * sag], { ...nib(0.42, 0.85, 200 + k * 40 + q, m), w: s.hatch * 0.62 }, [1, 0.8, 0.05], 3)
            at += (lerp(4.4, 6.2, unit(seed, k, q, 1)) * Math.max(1, 26 / Math.max(26, U / 14))) / al
          }
          // the open end, with the thickness of its wall and the dark inside
          const [ex, ey, w, a] = t.mouth, c = Math.cos(a), d = Math.sin(a), ring = (f_: number, from: number, to: number) => { const o_: number[] = []; for (let q = 0; q <= 18; q++) { const b = lerp(from, to, q / 18); o_.push(ex - d * w * f_ * Math.cos(b) + c * w * 0.42 * f_ * Math.sin(b), ey + c * w * f_ * Math.cos(b) + d * w * 0.42 * f_ * Math.sin(b)) } return o_ }
          if (k !== 4) { trace(s.ink, ring(1, 0.2, 6.6), nib(0.72, 1.05, 103 + k * 9, m), [0.7, 1, 0.8, 1, 0.6], 3); if (w > 7) trace(s.ink, ring(0.70, 0, 6.3), nib(0.5, 0.95, 104 + k * 9, m), [0.6, 0.9, 0.6], 3); for (let q = 0; q < Math.min(9, w / 1.5); q++) { const b = lerp(0.35, 2.8, q / Math.min(9, w / 1.5)), z = 0.66 * w; trace(s.ink, [ex - d * z * Math.cos(b), ey + c * z * Math.cos(b), ex - d * z * Math.cos(b) - c * z * 0.36 * Math.sin(b), ey + c * z * Math.cos(b) - d * z * 0.36 * Math.sin(b)], { ...nib(0.45, 1.2, 105 + k * 9 + q * 3, m), w: s.hatch * 0.7 }, [1, 0.7], 2) } }
        }
        for (const [k, z] of back.entries()) pipe(z, k)
        contour(s.ink, runs(g.body, true), true, { w: pen * 1.0, load: s.load, seed: hash(seed, 1), mask: (inner) => Mask.edge(id, inner), out: 1, light: s.light, search: s.metal ? 2 : 1, stray: 3.2, over: 8 })
        // the muscle is wound round the chambers: strokes that follow its turn, darker toward the lower right
        const tone = (x: number, y: number) => shadeAt(g, x, y, s.light)
        // metal: more layers, and each begins further in the shade
        if (s.metal) for (const [q, [turn, near, gain, from]] of ([[6, 1, 0.95, 0.12], [-15, 0.92, 1, 0.32], [19, 0.86, 1.1, 0.46], [-4, 0.8, 1.15, 0.60]] as const).entries()) hatch(s.ink, [g.body], false, { angle: (s.angle + turn) * RAD, pitch: clamp(U * 0.0165, 4.6, 6) * near, w: s.hatch, mask: Mask.inside(id), seed: hash(seed, 20 + q), light: s.light, volume: 0, bow: 0.09 - 0.02 * q, tone: (x, y) => gain * tone(x, y) - from, len: 74 - 8 * q, once: q > 1 }, bare)
        else hatch(s.ink, [g.body], false, { angle: (s.angle + 6) * RAD, pitch: clamp(U * 0.0165, 4.6, 7), w: s.hatch * 0.92, mask: Mask.inside(id), seed: hash(seed, 2), light: s.light, volume: 0, bow: 0.10, tone: (x, y) => 0.86 * tone(x, y) - 0.10, len: 74 }, bare)
        if (U > 120 && !s.metal) hatch(s.ink, [g.body], false, { angle: (s.angle - 15) * RAD, pitch: clamp(U * 0.0165, 4.6, 7) * 0.9, w: s.hatch * 0.78, mask: Mask.inside(id), seed: hash(seed, 3), light: s.light, volume: 0, bow: 0.06, tone: (x, y) => 0.8 * tone(x, y) - 0.46, len: 58 }, bare)
        // the groove under the auricles, with its fat
        const m = Mask.edge(id, 0), y0 = g.cleft[1] + 0.13 * U
        for (const d of [-1, 1]) { const ex = d < 0 ? g.x : g.x + g.w, p = [g.cleft[0] + d * 0.05 * U, y0, lerp(g.cleft[0], ex, 0.35), y0 + 0.065 * U, lerp(g.cleft[0], ex, 0.72), y0 + 0.055 * U, lerp(g.cleft[0], ex, 1.0), y0 - 0.02 * U]; trace(s.ink, p, nib(0.62, 0.95, 30 + d, m), [0.5, 1, 0.8, 0.4], 5, 2.4); for (let q = 0; q < 7; q++) { curveAt(p, (q + 0.5) / 7); const r = 0.026 * U * lerp(0.7, 1.2, unit(seed, q, d + 2)), x = on.x, y = on.y; trace(s.ink, [x - r, y + r * 0.2, x - r * 0.5, y + r * 0.95, x + r * 0.5, y + r * 0.9, x + r, y + r * 0.1], nib(0.42, 0.8, 40 + q + d * 10, m), [0.3, 1, 0.3], 3) } }
        for (const [k, r] of g.rivers.entries()) {
          const wide = r.w > 2.2, p = r.line
          if (!wide) { trace(s.ink, p, nib(lerp(0.32, 0.6, clamp(r.w / 2.4)), r.vein ? 0.8 : 1, 300 + k * 3, m), [1, 0.8, 0.15], 4); continue }
          const st = strip(p, r.w * 0.95), n = p.length, A = Array.from(st.slice(0, n)), B: number[] = []; for (let j = st.length - 2; j >= n; j -= 2) B.push(st[j]!, st[j + 1]!)
          trace(s.ink, A, nib(0.5, 0.95, 300 + k * 3, m), [0.8, 0.9, 0.5], 4); trace(s.ink, B, nib(0.68, 1.15, 301 + k * 3, m), [0.9, 1, 0.5], 4)
        }
        for (const [k, z] of front.entries()) pipe(z, 5 + k)
      })
    },
  }
}

/** The valve he cast in glass: three pockets that shut a round opening, and the water that turns behind them. */
function valve(s: Stage, x: number, y: number, r: number, seed: number) {
  const nib = (w: number, load: number, n: number): Nib => ({ w: s.firm * w, load: s.load * load, color: GALL, mask: Mask.open, seed: hash(seed, 700 + n) }), R = r * 0.72, a0 = -0.4 + unit(seed, 70)
  compass(s.ink, x, y, R, nib(0.6, 1.1, 0), 0.3, 6.5); compass(s.ink, x, y, R * 1.10, nib(0.42, 0.8, 1), 1.9, 5.2)
  for (let k = 0; k < 3; k++) {
    const a = a0 + (k * Math.PI * 2) / 3, b = a + (Math.PI * 2) / 3, m = (a + b) / 2, P = (q: number, l: number) => [x + Math.cos(q) * R * l, y + Math.sin(q) * R * l]
    trace(s.ink, [...P(a, 1), ...P(a, 0.5), x + Math.cos(m) * R * 0.05, y + Math.sin(m) * R * 0.05, ...P(b, 0.5), ...P(b, 1)], nib(0.62, 1.1, 5 + k), [0.8, 1, 0.8, 1, 0.8], 3)
    trace(s.ink, [...P(a + 0.12, 0.96), ...P(m, 0.42), ...P(b - 0.12, 0.96)], nib(0.4, 0.8, 9 + k), [0.4, 0.9, 0.4], 3)
    // the little whirl in the pocket
    for (const d of [-1, 1]) { const c: number[] = [], [cx, cy] = P(m + d * 0.36, 0.72) as [number, number]; for (let q = 0; q <= 20; q++) { const t = q / 20, w = m + d * (0.4 + t * 8.2), l = R * 0.135 * (1 - 0.82 * t); c.push(cx + Math.cos(w) * l, cy + Math.sin(w) * l) } trace(s.ink, c, nib(0.36, 0.85, 14 + k * 2 + d), [0.5, 1, 0.5], 2) }
  }
}
