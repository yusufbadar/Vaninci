/**
 * Bears, and the teddy among them: sitting toward us, as a head alone, or walking by. See menagerie.ts for the grid and the shared paint.
 *
 * Nothing has to be named; what the recogniser does say goes first: head, body, ear, eye, nose, mouth, arm, paw, leg, foot, belly, tail.
 */
import { mix, shade } from '../color.ts'
import type { Easel } from '../compose.ts'
import { box, curve, ellipse, path } from '../shapes.ts'
import { Material, type Box, type CleanStroke, type Flow, type Path, type RGB, type SceneObject } from '../types.ts'
import { at, blob, clamp, crayon, frame, holds, into, lerp, mid, place, ramp, rim, soundHead, sweep, tube, weigh, type Frame } from './beings.ts'
import { clear as free, hullArea, stand } from './animals.ts'
import { SMALL, asDrawn, carry, cx, cy, extras, eyesOf, flankOf, fur, gazing, gem, gridOf, heart, hideOf, kin, lot, marksOf, mixTo, on2, pts, ringsOf, runs, steps, type Build, type Flank, type Fur, type Hide, type Marks, type Ringed } from './menagerie.ts'


/* ------------------------------------------------------------------ what was drawn */

/** A place and how large what lies there is. */
type Spot = [number, number, number]
export interface Bear { view: 'head' | 'front' | 'side'; F: number; f: Frame; shell: Path | null; ears: (Spot | null)[]; trunk: Frame | null; hands: (Spot | null)[]; feet: (Spot | null)[]; belly: Path | null; G: number; mine: Set<CleanStroke>; inside: CleanStroke[]; side: Flank | null }

export function readBear(o: SceneObject, strokes: CleanStroke[]): Bear {
  const b = o.box, S = Math.max(b.w, b.h), R = b.w > b.h * 1.02 || strokes.some((s) => s.role === 'leg') ? flankOf(o, strokes) : null, g = gridOf(strokes, b), solid = (q: Ringed) => q.A > hullArea(q.p) * 0.82, slim = (q: Ringed) => q.b.h > q.b.w * 1.9 || q.b.w > q.b.h * 2.4
  let cells = 0; for (let k = g.w * g.h - 1; k >= 0; k--) cells += g.on[k]!
  const all = ringsOf(strokes, b).filter((q) => q.A > cells * g.c * g.c * 0.09 && Math.max(q.b.w, q.b.h) > S * 0.14), rings = all.filter((q) => solid(q) && !all.some((z) => z !== q && z.A > q.A * 1.25 && holds(z.p, ...heart(q.b)))), small = (s: CleanStroke) => s.box.w < S * 0.2 && s.box.h < S * 0.2
  const span = (j: number, u: number): [number, number] | null => { let out: [number, number] | null = null, d = 1e9; for (const r of runs(g, j)) { const q = u < r[0] ? r[0] - u : u > r[1] ? u - r[1] : 0; if (q < d) { d = q; out = [r[0], r[1]] } } return out }
  // rows that the silhouette covers, and where it is open in the middle: between two ears
  const cover: { a: number; z: number; r: [number, number][] }[] = []; for (let j = 0; j < g.h; j++) { const r = runs(g, j).filter(([a, z]) => z > a); cover.push({ a: r[0]?.[0] ?? 0, z: r[r.length - 1]?.[1] ?? 0, r }) }
  let parted = 2; for (let j = 3; j < 3 + (g.h - 6) * 0.5; j++) { const { a, z, r } = cover[j]!; if (r.length === 2 && z - a > g.w * 0.3 && r[1]![0] - r[0]![1] > 2 && Math.abs((r[0]![1] + r[1]![0]) / 2 - (a + z) / 2) < (z - a) * 0.22) parted = j }
  // legs under it, or arms beside it: there is more than a head
  let limbs = 0; for (let j = Math.max(parted + 2, Math.round(3 + (g.h - 6) * 0.4)); j < g.h - 3; j++) if (cover[j]!.r.length > 1) limbs++
  const marks = strokes.filter((s) => small(s) && s.box.w + s.box.h < S * 0.26 && (!s.role || ['eye', 'pupil', 'nose', 'mouth'].includes(s.role))).map((s) => mid(s)).filter(([x, y]) => { const i = Math.round((x - g.x) / g.c - 0.5), j = Math.round((y - g.y) / g.c - 0.5); return g.deep[j * g.w + i]! > 1.8 && y < b.y + b.h * 0.7 }).sort((p, q) => p[1] - q[1])
  /** something reaches out to both sides of it: it lies within */
  const within = (q: Ringed) => [0, 0.5].every((v) => { const j = Math.round((q.b.y + q.b.h * (0.5 + v / 2) - g.y) / g.c - 0.5), r = span(j, (heart(q.b)[0] - g.x) / g.c); return !!r && cx(g, r[0]) < q.b.x - q.b.w * 0.14 && cx(g, r[1]) > q.b.x + q.b.w * 1.14 })
  const twin = (q: Ringed) => rings.some((z) => z !== q && Math.abs(z.A - q.A) < q.A * 0.38 && Math.abs(heart(z.b)[1] - heart(q.b)[1]) < q.b.h * 0.4 && Math.abs(heart(z.b)[0] - heart(q.b)[0]) < q.b.w * 1.7)
  /* the head: said, or the ring with a face and ears, the upper one of two */
  const held = (q: Ringed) => Math.min(3, strokes.filter((s) => s !== q.s && small(s) && holds(q.p, ...mid(s))).length)
  const crowned = (q: Ringed) => { let l = 0, r = 0; for (const s of strokes) { if (s === q.s || !small(s) && s.box.w * s.box.h > q.b.w * q.b.h * 0.7) continue; const [x, y] = mid(s), u = ((x - q.b.x) * 2) / q.b.w - 1, v = ((y - q.b.y) * 2) / q.b.h - 1, d = Math.hypot(u, v), near = d - Math.max(s.box.w / q.b.w, s.box.h / q.b.h); if (v < -0.25 && d > 0.8 && near < 1.25) { if (u < -0.3) l = 1; else if (u > 0.3) r = 1 } } return l + r }
  let head: Ringed | null = rings.find((q) => q.s.role === 'head') ?? null, best = 0.9
  if (!head) for (const q of rings) {
    if (slim(q) || ['body', 'ear', 'belly', 'leg', 'arm', 'foot', 'paw', 'tail'].includes(q.s.role)) continue
    if ((within(q) && !crowned(q)) || twin(q) || (held(q) < 2 && Math.abs(heart(q.b)[0] - b.x - b.w / 2) > b.w * 0.36 && !rings.some((z) => z.A > q.A * 1.4 && z.b.w > b.w * 0.4)) || (limbs > 3 && q.b.h > b.h * 0.8)) continue
    const v = held(q) * 0.45 + crowned(q) * 0.5 + (1 - (heart(q.b)[1] - b.y) / b.h) * 1.4 + (rings.some((z) => z !== q && z.b.y + z.b.h * 0.3 > heart(q.b)[1] && Math.abs(heart(z.b)[0] - heart(q.b)[0]) < z.b.w * 0.8) ? 0.4 : 0)
    if (v > best) { best = v; head = q }
  }
  /* what stands above it, and is as wide, is the head, though its line is open */
  let limit = g.h - 3, below: Ringed | null = null
  if (head) { const top = (head.b.y - g.y) / g.c, ru = (heart(head.b)[0] - g.x) / g.c; let wide = 0; for (let j = 3; j < top; j++) { const r = span(j, ru); if (r && (r[1] - r[0]) * g.c > head.b.w * 0.6 && Math.abs((r[0] + r[1]) / 2 - ru) * g.c < head.b.w * 0.32) wide++ } if (top - 3 > (head.b.h / g.c) * 0.42 && wide > (top - 3) * 0.4 && !rings.some((z) => z !== head && z.A > head!.A * 0.7 && heart(z.b)[1] > head!.b.y + head!.b.h * 0.8) && crowned(head) < 2 && (!held(head) || marks.filter(([, y]) => y < head!.b.y).length >= held(head)) && head.s.role !== 'head') { below = head; head = null; limit = Math.round(top + 1) } }
  let f: Frame, neck: number, shell: Path | null = null
  const wire = cells < (g.w - 6) * (g.h - 6) * 0.36 && !below
  if (head) { const q = head.b; f = frame(...heart(q), q.w / 2, q.h / 2); shell = head.p; neck = (q.y + q.h - g.y) / g.c }
  else if (wire) { const k = b.h > b.w * 1.25 ? 0.47 : 1; neck = lerp(3, g.h - 3, k); f = frame(b.x + b.w / 2, b.y + b.h * k * 0.57, b.w * 0.46, b.h * k * 0.43) }
  else {
    // the deepest place in the upper part, and how wide the silhouette is there from row to row
    let hu = g.w / 2, d = -1; const lowest = Math.min(limit, 3 + (g.h - 6) * 0.62); for (let j = parted + 1; j < lowest; j++) for (let i = 0; i < g.w; i++) { const q = g.deep[j * g.w + i]! - Math.max(0, j - g.h * 0.36) * 0.35; if (q > d) { d = q; hu = i } }
    const w: number[] = [], m: number[] = []; for (let j = 0; j < g.h; j++) { const r = j < 3 || j > limit ? null : span(j, hu); w.push(r && j > parted ? r[1] - r[0] + 1 : 0); m.push(r ? (r[0] + r[1]) / 2 : hu) }
    const H = limit - 3; let jn = limit, sharp = 0.84
    const eyes = marks.filter(([, y]) => y < cy(g, limit)), low = eyes.length > 2 && eyes[2]![1] - eyes[1]![1] < b.h * 0.18 ? eyes[2]! : eyes[1], snout = all.filter((q) => q !== below && within(q) && heart(q.b)[1] < b.y + b.h * 0.55).reduce((n, q) => Math.max(n, q.b.y + q.b.h), 0), brow = Math.max(low ? (low[1] - g.y) / g.c + H * 0.06 : 0, snout ? (snout - g.y) / g.c + 1 : 0)
    for (let j = Math.max(3 + Math.round(H * 0.28), parted + 5, parted > 2 ? parted + Math.round(H * 0.26) : 0, Math.round(brow)); j < 3 + H * 0.74; j++) { const up = Math.max(...w.slice(3, j)), down = Math.max(...w.slice(j + 1, limit + 1)), q = w[j]! / Math.max(1, Math.min(up, down)); if (q < sharp) { sharp = q; jn = j } }
    if (jn === limit && limit === g.h - 3 && (H > (g.w - 6) * 1.12 || limbs > 3)) jn = 3 + Math.round(H * 0.47)
    neck = jn
    // without the ears: the crown lies in the middle, between them
    const upper = w.slice(3, jn + 1).filter((v) => v > 0).sort((p, z) => p - z), wide = Math.min(upper[Math.floor(upper.length * 0.8)] ?? 8, (jn - 3) * 1.9), row = Math.round(lerp(3, jn, 0.62)), hx = m[row]!
    const tops: number[] = []; for (let i = Math.round(hx - wide * 0.18); i <= hx + wide * 0.18; i++) { let j = parted + 1; while (j < jn && !g.on[j * g.w + i]) j++; tops.push(j) }
    const crown = Math.min(tops.sort((p, z) => p - z)[tops.length >> 1] ?? 3, 3 + (jn - 3) * 0.5)
    f = frame(cx(g, hx), (cy(g, crown) + cy(g, jn)) / 2, 0, 0); f.ay = Math.max(4, ((jn - crown) / 2) * g.c); f.ax = clamp((wide / 2) * g.c, f.ay * 0.72, f.ay * 1.75)
  }
  const far = (x: number, y: number) => Math.hypot(...into(f, x, y))
  /* ears: what stands out of the head to the left and to the right of its crown */
  const ears = [-1, 1].map((s): Spot | null => {
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, n = 0
    for (let j = 3; j < Math.min(neck, g.h); j++) for (let i = 0; i < g.w; i++) if (g.on[j * g.w + i]) { const x = cx(g, i), y = cy(g, j), [u, v] = into(f, x, y), d = Math.hypot(u, v); if (u * s > (d > 1.3 ? 0.34 : 0.16) && v < 0.12 && d > 1.08 && d < 2.5 && v < 0.1 - Math.max(0, Math.abs(u) - 1.3)) { n++; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y) } }
    if (n < 5 || Math.max(x1 - x0, y1 - y0) < f.ax * 0.16) return null
    return [(x0 + x1) / 2, (y0 + y1) / 2, Math.max(x1 - x0, y1 - y0) / 2 + g.c * 0.5]
  })
  /* the trunk, and what reaches out of it */
  const G = b.y + b.h, headH = f.ay * 2, room = G - cy(g, neck), under = below ?? rings.filter((q) => q !== head && q.s.role !== 'head' && q.b.h < b.h * 0.82 && (Math.abs(heart(q.b)[0] - f.x) < f.ax * 0.6 || !twin(q)) && q.A > f.ax * f.ay * 0.7 && heart(q.b)[1] > f.y + f.ay * 0.5).sort((p, q) => q.A - p.A)[0] ?? null
  let trunk: Frame | null = null
  if (under) trunk = frame(...heart(under.b), under.b.w / 2, under.b.h / 2)
  else if (room > headH * 0.3) {
    let hu = 0, hv = 0, d = 0; for (let j = Math.ceil(neck) + 1; j < g.h; j++) for (let i = 0; i < g.w; i++) { const q = g.deep[j * g.w + i]! - (Math.abs(cx(g, i) - f.x) / g.c) * 0.34; if (q > d) { d = q; hu = i; hv = j } }
    if (Math.abs(cx(g, hu) - f.x) > f.ax * 0.8) d = 0
    // legs begin where the silhouette parts under it
    let foot = g.h - 4; if (d) for (let j = Math.round(hv + 2); j < g.h - 3; j++) { const r = runs(g, j); if (r.length > 1 && !g.on[j * g.w + hu]) { foot = j; break } }
    const r = Math.max(d * g.c, f.ax * 0.5, room * (d ? 0.22 : 0.3)), y0 = cy(g, neck) - f.ay * 0.1, y1 = Math.max(cy(g, foot), y0 + r); trunk = frame(d ? lerp(cx(g, hu), f.x, 0.45) : f.x, (y0 + y1) / 2, clamp(r * 1.12, f.ax * 0.72, f.ax * 1.9), Math.max((y1 - y0) / 2, r * 0.8))
  }
  const hands: Bear['hands'] = [null, null], feet: Bear['feet'] = [null, null]
  if (trunk) {
    const t = trunk, reach = [0, 0], step = [0, 0]
    const look = (x: number, y: number) => { const [u, v] = into(t, x, y), n = u < 0 ? 0 : 1, s = n ? 1 : -1, d = Math.hypot(u, v); if (d < 1.12 || y < f.y || far(x, y) < 1.06) return
      const du = Math.hypot(x - (t.x + s * t.ax * 0.7), (y - (t.y - t.ay * 0.55)) * 1.0), dv = Math.hypot((x - (t.x + s * t.ax * 0.5)) * 0.8, y - (t.y + t.ay * 0.6))
      if (v < 0.42 && Math.abs(u) > 0.8 && du > reach[n]!) { reach[n] = du; hands[n] = [x, y, 1] }
      if (v > 0.5 && dv > step[n]!) { step[n] = dv; feet[n] = [x, y, 1] } }
    for (let j = Math.max(3, Math.floor(neck - (f.ay / g.c) * 0.5)); j < g.h; j++) for (let i = 0; i < g.w; i++) if (g.on[j * g.w + i]) look(cx(g, i), cy(g, j))
    for (const s of strokes) if (!s.closed && s !== head?.s) for (const k of [0, s.pts.length - 2]) look(s.pts[k]!, s.pts[k + 1]!)
    for (const n of [0, 1]) { if (reach[n]! < t.ax * 0.42) hands[n] = null; if (step[n]! < t.ay * 0.42) feet[n] = null }
  }
  const inTrunk = trunk && strokes.find((s) => s.closed && s !== under?.s && s !== head?.s && s.box.w > trunk!.ax * 0.5 && s.box.w < trunk!.ax * 1.7 && s.box.h < trunk!.ay * 1.8 && Math.hypot(...into(trunk!, ...mid(s))) < 0.42)
  /* from the side: longer than high, on legs, or the head beside the trunk */
  const beside = !!trunk && trunk.ax > trunk.ay * 1.3 && Math.abs(f.x - trunk.x) > trunk.ax * 0.62, side = !!R && !(head && Math.abs(f.x - b.x - b.w / 2) < b.w * 0.2 && (held(head) || crowned(head))) && ((R.legged && ((R.feet.length > 2 && b.w > b.h * (parted < 5 ? 1.12 : 1.5)) || b.w > b.h * 1.6)) || beside)
  // an ear is a spike, a rump is round: that tells the ends apart when nothing else does
  let F = R ? (beside ? Math.sign(f.x - trunk!.x) || 1 : R.F) : 1, flank = R
  if (side && !beside && !head) {
    const top: number[] = []; for (let i = 0; i < g.w; i++) { let j = 3; while (j < g.h && !g.on[j * g.w + i]) j++; top.push(j) }
    const spike = (s: number) => { let n = 0; for (let k = 6; k < g.w * 0.36; k++) { const i = s < 0 ? k : g.w - 1 - k, y = top[i]!; if (y < g.h * 0.5) n = Math.max(n, Math.min(top[i - 3]! - y, top[i + 3]! - y, 7)) } return n }, d = spike(1) - spike(-1)
    if (Math.abs(d) > 0.9 && Math.sign(d) !== F) { F = Math.sign(d); flank = flankOf(o, strokes, { F }) }
  }
  const mine = new Set<CleanStroke>(), inside: CleanStroke[] = []; if (head) mine.add(head.s); if (under) mine.add(under.s)
  for (const s of strokes) if (s !== head?.s && s.box.w < f.ax * 1.5 && s.box.h < f.ay * 1.5 && far(...mid(s)) < 0.95) inside.push(s)
  return { view: side ? 'side' : trunk ? 'front' : 'head', F, f, shell, ears, trunk, hands, feet, belly: inTrunk ? inTrunk.pts : null, G, mine, inside, side: flank }
}

/* ------------------------------------------------------------------ the bear, painted */

const BEAR = [0, -0.96, 0.36, -0.93, 0.66, -0.77, 0.86, -0.48, 0.96, -0.1, 1.0, 0.26, 0.92, 0.56, 0.72, 0.8, 0.42, 0.95, 0, 1.0]
interface Coat { muzzle: RGB; pad: RGB }
/** Round and thick, set into the crown, with a hollow in the shade. */
function roundEar(e: Easel, h: Hide, f: Frame, [x, y, r]: Spot, c: Coat, w: number) {
  const { t, S } = h, a = Math.atan2(y - f.y, x - f.x), g = frame(x, y, r, r, a + Math.PI / 2), away = (x - f.x) * S > 0, part = e.part(), form = blob(g, [-0.98, 0.35, -0.96, -0.35, -0.58, -0.88, 0, -1.02, 0.58, -0.88, 0.96, -0.35, 0.98, 0.35, 0.8, 1.1, -0.8, 1.1], 4), flow: Flow = { mode: 'rays', at: at(g, 0, 0.9), force: 0.8 }
  fur(e, [form], away ? mix(t.light, t.half, 0.7) : t.light, { to: away ? t.dark : mix(t.half, t.dark, 0.2), grad: [x - S * r * 0.6, y - r * 0.7, x + S * r * 0.7, y + r * 0.7], bulge: 0.7, detail: 0.7, flow, part })
  if (r > 5) fur(e, [blob(g, [-0.56, 0.3, -0.52, -0.22, -0.28, -0.54, 0, -0.62, 0.28, -0.54, 0.52, -0.22, 0.56, 0.3, 0.4, 0.9, -0.4, 0.9], 3)], mix(mix(c.muzzle, e.role('cheek'), 0.25), t.dark, away ? 0.5 : 0.28), { to: mix(t.dark, c.muzzle, 0.3), grad: [...at(g, 0, -0.5), ...at(g, 0, 0.9)], bulge: 0, detail: 0.85, flow, part })
  h.pen.shape(form, w, h.ink)
}
/** Both ears, as they were drawn; where one is missing, the like of the other. */
function earsOf(B: Bear, f: Frame, im: number): Spot[] {
  // a teddy may have large ears, a bear's are small and sit in its fur
  const toy = B.view === 'front', small = toy ? 0.22 : 0.19, large = toy ? 0.38 : 0.29, usual = toy ? 0.29 : 0.24
  const fit = (q: Spot, s: number): Spot => { const [u, v] = into(f, q[0], q[1]), a = clamp(Math.atan2(-v, u * s), 0.35, 1.25), r = clamp((q[2] / f.ax) * 0.85, small, large), d = 0.95 + r * 0.2, [x, y] = at(f, s * Math.cos(a) * d, -Math.sin(a) * d); return [x, y, r * f.ax] }
  const [l, r] = B.ears; if (im < 0.15) return [l && fit(l, -1), r && fit(r, 1)].filter((q): q is Spot => !!q)
  const flip = (q: Spot): Spot => { const [u, v] = into(f, q[0], q[1]); return [...at(f, -u, v), q[2]] }, a = l ?? (r ? flip(r) : [...at(f, -0.74, -0.78), f.ax * usual] as Spot), b = r ?? (l ? flip(l) : [...at(f, 0.74, -0.78), f.ax * usual] as Spot)
  const p = fit(a, -1), q = fit(b, 1), k = 0.55 * im, m = (p[2] + q[2]) / 2; p[2] = lerp(p[2], m, k); q[2] = lerp(q[2], m, k); return [p, q]
}
/** A bear's face, turned to us: a broad skull, small eyes near together, the muzzle standing out under them. */
function bearFace(e: Easel, h: Hide, f: Frame, r: Float32Array, m: Marks, c: Coat, snout?: CleanStroke, toy = true) {
  const { t, S, im } = h, R = Math.min(f.ax, f.ay), part = e.part(), w = clamp(R * 0.036, 1.8, 6.5), eyes = eyesOf(m, f, 0.36, -0.1, im), dark = mix(t.deep, e.role('pupil'), 0.62)
  const nose = m.nose && into(f, m.nose[0], m.nose[1]), sn = snout && into(f, ...mid(snout)), nu = nose ? clamp(nose[0], -0.34, 0.34) : sn ? sn[0] : 0, nv = nose ? clamp(nose[1], 0.08, 0.6) : sn ? clamp(sn[1] - 0.2, 0.08, 0.5) : toy ? 0.24 : 0.34, edge = rim(f, r, 0, 354, 1, 59), out: Flow = { mode: 'rays', at: at(f, nu, nv), force: 0.8 }, on = (p: Path[], col: RGB, o: Fur = {}) => fur(e, p, col, { part, bulge: 0.6, detail: 0.65, flow: out, ...o })
  on([path(edge)], t.light, { to: mix(t.half, t.dark, 0.1), grad: [...at(f, -S * 0.5, -0.8), ...at(f, S * 0.9, 0.75)], detail: 0.5 }); h.pen.shape(edge, w, h.ink)
  if (R > 11) {
    on([path([...rim(f, r, S * 42, S * 172, 1, 18), ...place(f, [S * 0.3, 0.84, S * 0.58, 0.56, S * 0.7, 0.2, S * 0.64, -0.28, S * 0.48, -0.66])])], mix(t.half, t.dark, 0.2), { to: t.dark, grad: [...at(f, S * 0.5, 0), ...at(f, S * 1.0, 0.25)] })
    // the brow lies over the eyes, a furrow runs up between them
    on([blob(f, [nu - 0.5, -0.34, nu - 0.3, -0.58, nu, -0.5, nu + 0.3, -0.58, nu + 0.5, -0.34, nu + 0.24, -0.2, nu, -0.06, nu - 0.24, -0.2], 4)], mix(t.light, c.muzzle, 0.14), { to: t.base, grad: [...at(f, 0, -0.6), ...at(f, 0, -0.06)] })
    on([ellipse(...at(f, nu * 0.8, Math.min(0.92, nv + 0.6)), f.ax * 0.3, f.ay * 0.14, f.rot, 16)], mix(t.half, t.dark, 0.35), { detail: 0.7 })
  }
  /* the muzzle */
  const g = snout ? frame(...mid(snout), clamp(snout.box.w / 2, f.ax * 0.34, f.ax * 0.66), clamp(snout.box.h / 2, f.ay * 0.28, f.ay * 0.5), f.rot) : toy ? frame(...at(f, nu, nv + 0.2), f.ax * 0.43, f.ay * 0.38, f.rot) : frame(...at(f, nu, nv + 0.12), Math.min(f.ax, f.ay * 1.15) * 0.4, f.ay * 0.52, f.rot), muzzle = blob(g, [0, -0.96, 0.46, -0.84, 0.86, -0.36, 1.0, 0.16, 0.84, 0.66, 0.42, 0.94, 0, 1.0, -0.42, 0.94, -0.84, 0.66, -1.0, 0.16, -0.86, -0.36, -0.46, -0.84], 4), mp = e.part()
  if (R > 8) { fur(e, [muzzle], shade(c.muzzle, 0.04), { to: mix(c.muzzle, t.dark, 0.42), grad: [...at(g, -S * 0.5, -0.6), ...at(g, S * 0.8, 0.8)], part: mp, bulge: 0.42, detail: 0.75, flow: out }); h.pen.over(muzzle) }
  const iris = crayon(e, m.by.get('eye')) ?? mix(e.role('furShade'), e.role('iris'), 0.12), sizes = eyes.filter((q) => q.drawn && q.w && !q.shut).map((q) => Math.max(q.w, q.h * 0.75)), size = clamp(sizes.length ? sizes.reduce((a, z) => a + z, 0) / sizes.length : R * (toy ? 0.1 : 0.085), R * (toy ? 0.095 : 0.08), R * (toy ? 0.165 : 0.13))
  eyes.forEach((q, k) => gem(e, h, q, size, clamp(q.w && q.h ? q.h / q.w : 1, 0.85, 1.25), f.rot + (k ? 0.08 : -0.08), k ? 1 : -1, iris, t.base))
  /* nose and mouth */
  const [nx, ny] = at(f, nu, nv), a = clamp(m.nose ? m.nose[2] : R * 0.17, R * 0.135, R * 0.23), q = frame(nx, ny, a, a, f.rot), tip = crayon(e, m.by.get('nose')) ?? dark, wide = clamp(R * 0.032, 1.7, 5.5)
  if (R < 9) return e.fill({ paths: [ellipse(nx, ny, Math.max(1.5, a), Math.max(1.3, a * 0.75), 0, 8)], color: tip, mat: Material.object, detail: 1 })
  const open = m.lips?.open ? m.lips : null, smile = m.lips ? clamp(m.lips.smile, -0.5, 0.6) : toy ? 0.12 : -0.05, reach = clamp((m.lips ? m.lips.f.ax : R * (toy ? 0.28 : 0.24)) / a, 1.2, 2.4), drop = clamp(m.lips ? into(q, m.lips.f.x, m.lips.f.y)[1] : 1.9, 1.5, 2.6)
  if (open) { const M = frame(open.f.x, open.f.y, clamp(open.f.ax, R * 0.12, R * 0.34), clamp(open.open * open.f.ax * 0.5, R * 0.08, R * 0.2), f.rot); e.fill({ paths: [blob(M, [-1, -0.7, 0, -0.85, 1, -0.7, 0.7, 0.5, 0, 1, -0.7, 0.5])], color: mix(dark, e.role('lip'), 0.35), mat: Material.object, detail: 1 }) }
  const cleft = sweep(q, [0, 0.6, 0.02, drop], 4); e.line({ pts: cleft, press: weigh(cleft, (k) => 0.6 + 0.4 * k), width: wide * 0.85, color: dark, role: 'detail', object: h.i })
  if (!open) for (const s of [-1, 1]) { const p = sweep(q, [0, drop, s * reach * 0.45, drop + reach * (0.2 + smile * 0.16), s * reach, drop - reach * (smile * 0.6 - 0.12)], 6); e.line({ pts: p, press: weigh(p, (k) => 1 - 0.65 * k), width: wide, color: dark, role: 'detail', object: h.i }) }
  // a form of its own with a line round it, so that marble and silverpoint have a nose too
  const pad = blob(q, [-1.02, -0.2, -0.86, -0.56, -0.4, -0.72, 0, -0.68, 0.4, -0.72, 0.86, -0.56, 1.02, -0.2, 0.62, 0.36, 0.2, 0.66, 0, 0.7, -0.2, 0.66, -0.62, 0.36], 4); e.fill({ paths: [pad], color: mix(tip, t.half, 0.22), color2: tip, grad: [...at(q, -S * 0.5, -0.7), ...at(q, S * 0.4, 0.4)], mat: Material.object, part: e.part(), bulge: 1, detail: 1 }); h.pen.shape(pad, wide * 0.9, dark)
  if (a > 5) e.fill({ paths: [ellipse(...at(q, -S * 0.3, -0.38), a * 0.3, a * 0.14, f.rot, 10)], color: mix(tip, e.role('eyeWhite'), 0.45), mat: Material.object, detail: 1 })
}

/** Below the head: it sits, arms at its sides or as they were drawn, the soles of its feet toward us. */
function bearSits(e: Easel, h: Hide, B: Bear, f: Frame, c: Coat) {
  const { t, S, im } = h, T = B.trunk, big = f.ax, top = f.y + f.ay * 0.62, bottom = T ? Math.max(T.y + T.ay, top + f.ay * 0.7) : top + f.ay * 2.0, W = T ? clamp(T.ax, big * 0.62, big * 1.7) : big * 1.02, x = T ? clamp(T.x, f.x - big * 0.8, f.x + big * 0.8) : f.x
  const g = frame(x, (top + bottom) / 2, W, (bottom - top) / 2, 0), U = Math.min(W, g.ay * 1.1), w = clamp(U * 0.036, 1.8, 6.5), lean = (f.x - x) / W, part = e.part(), down: Flow = { mode: 'angle', at: [Math.PI / 2 - S * 0.1], force: 0.72 }
  /* feet: where they were set down, or before it, soles up */
  const own = B.feet.some(Boolean), stands = own && B.feet.filter((q): q is Spot => !!q).every((q) => q[1] > bottom + U * 0.25 && Math.abs(q[0] - x) < W * 1.15), R = U * 0.33
  const foot = [-1, 1].map((s, n): Spot => { const q = B.feet[n] ?? null, o = B.feet[1 - n] ?? null; if (q) return [clamp(q[0], x - W * 2.4, x + W * 2.4), q[1] - R * 0.62, R]; if (o) return [2 * x - o[0], o[1] - R * 0.62, R]; return [x + s * W * 0.74, bottom - R * 0.42, R] })
  if (stands) for (const q of foot) q[1] = Math.min(q[1], bottom + U * 1.7)
  const low = Math.max(bottom, ...foot.map((q) => q[1] + R * 0.95)); if (low < 806) stand(e, x, low - U * 0.05, Math.max(W * 2.5, Math.abs(foot[1]![0] - foot[0]![0]) + R * 2.6), U * 0.2)
  const half = [0.42, -0.98, 0.7, -0.76, 0.86, -0.34, 0.99, 0.14, 1.0, 0.52, 0.84, 0.84, 0.46, 1.0], both: number[] = [lean * 0.8, -1.02]; for (let k = 0; k < half.length; k += 2) both.push(half[k]! + lean * clamp(-half[k + 1]!, 0, 1) * 0.8, half[k + 1]!); both.push(0, 1.03); for (let k = half.length - 2; k >= 0; k -= 2) both.push(-half[k]! + lean * clamp(-half[k + 1]!, 0, 1) * 0.8, half[k + 1]!)
  const body = blob(g, both, 4), on = (p: Path[], col: RGB, o: Fur = {}) => fur(e, p, col, { part, bulge: 0.75, detail: 0.55, flow: down, ...o })
  const legs = (first: boolean) => foot.forEach((q, n) => {
    const s = n ? 1 : -1, away = s === S; if (first !== stands) { if (stands !== first) return }
    const hx = x + s * W * (stands ? 0.46 : 0.52), hy = bottom - g.ay * (stands ? 0.3 : 0.26), form = tube(e, [hx, hy, lerp(hx, q[0], 0.55) + s * W * 0.05, lerp(hy, q[1], 0.5) - (stands ? 0 : U * 0.05), q[0], q[1]], [U * 0.4, U * 0.42, U * 0.33], away ? mix(t.base, t.half, 0.6) : t.base, S, { mat: Material.object, bulge: 0.8, dark: 0.16 }); h.pen.shape(form, w, h.ink)
  })
  if (stands) legs(true)
  on([body], t.light, { to: mix(t.half, t.dark, 0.35), grad: [...at(g, -S * 0.7, -0.5), ...at(g, S * 1.0, 0.7)] }); h.pen.shape(body, w, h.ink)
  if (U > 14) {
    const belly = B.belly ? path(B.belly) : blob(frame(x, g.y + g.ay * 0.16, W * 0.6, g.ay * 0.66, 0), [0, -1, 0.62, -0.8, 0.96, -0.1, 0.86, 0.62, 0.4, 0.97, 0, 1, -0.4, 0.97, -0.86, 0.62, -0.96, -0.1, -0.62, -0.8], 4)
    on([belly], mix(t.light, c.muzzle, 0.62), { to: mix(mix(t.half, c.muzzle, 0.45), t.dark, 0.18), grad: [...at(g, -S * 0.5, -0.3), ...at(g, S * 0.6, 0.8)], flow: { mode: 'rays', at: at(g, 0, -1), force: 0.7 } })
    // the head throws its shade on the chest
    on([blob(frame(f.x, top + f.ay * 0.3, big * 0.72, f.ay * 0.34, 0), [-1, -0.6, 0, -0.9, 1, -0.6, 0.7, 0.5, 0, 1, -0.7, 0.5], 4)], mix(t.half, t.dark, 0.55), { to: t.half, grad: [f.x, top, f.x, top + f.ay * 0.66], bulge: 0.5 })
  }
  if (!stands) legs(false)
  /* soles: a broad pad and four toes */
  foot.forEach((q, n) => {
    const s = n ? 1 : -1, q2 = frame(q[0], q[1], R * (stands ? 1.12 : 0.98), R * (stands ? 0.72 : 1.08), s * (stands ? 0.05 : 0.2)), away = s === S, sole = blob(q2, [0, -1, 0.62, -0.86, 0.98, -0.3, 0.96, 0.36, 0.6, 0.9, 0, 1, -0.6, 0.9, -0.96, 0.36, -0.98, -0.3, -0.62, -0.86], 4), fp = e.part()
    fur(e, [sole], away ? mix(t.light, t.half, 0.6) : t.light, { to: mix(t.half, t.dark, 0.35), grad: [...at(q2, -S * 0.6, -0.7), ...at(q2, S * 0.8, 0.8)], part: fp, bulge: 0.85, detail: 0.7, flow: { mode: 'contour', force: 0.6 } }); h.pen.shape(sole, w, h.ink)
    if (R > 6 && !stands) {
      fur(e, [blob(q2, [0, -0.12, 0.44, -0.04, 0.58, 0.32, 0.36, 0.66, 0, 0.74, -0.36, 0.66, -0.58, 0.32, -0.44, -0.04], 3)], shade(c.pad, 0.03), { to: mix(c.pad, t.deep, 0.35), grad: [...at(q2, -S * 0.4, 0), ...at(q2, S * 0.4, 0.7)], part: fp, bulge: 0.5, detail: 0.85 })
      fur(e, [[-0.56, -0.3], [-0.2, -0.52], [0.2, -0.52], [0.56, -0.3]].map(([u, v]) => ellipse(...at(q2, u!, v!), R * 0.15, R * 0.17, 0, 10)), mix(c.pad, t.deep, 0.12), { part: fp, bulge: 0.5, detail: 0.85 })
    } else if (R > 6) for (const u of [-0.3, 0.3]) { const p = sweep(q2, [u, 0.5, u * 1.08, 0.94], 3); h.pen.own({ pts: p, width: w * 0.6, color: h.ink, object: h.i, role: 'detail' }) }
  })
  /* arms */
  ;[-1, 1].forEach((s, n) => {
    const q = B.hands[n] ?? null, o = B.hands[1 - n] ?? null, away = s === S, sx = x + s * W * 0.7 + lean * W * 0.5, sy = top + g.ay * 0.42, r = U * 0.25; if (!q && im < 0.3) return
    let [px, py] = q ? [q[0], q[1]] : o && im < 0.6 ? [2 * x - o[0], o[1]] : [x + s * W * 0.72, g.y + g.ay * 0.42], d = Math.hypot(px - sx, py - sy) || 1; const most = U * 1.9; if (q) { const k = clamp((Math.min(d, most) - r * 0.55) / d, 0.1, 1); px = sx + (px - sx) * k; py = sy + (py - sy) * k; d = Math.hypot(px - sx, py - sy) }
    const bend = s * U * (q ? 0.1 : 0.3), ex = (sx + px) / 2 + (Math.abs(py - sy) / Math.max(d, 1)) * bend, ey = (sy + py) / 2 + (Math.abs(px - sx) / Math.max(d, 1)) * U * 0.1, form = tube(e, [sx, sy, ex, ey, px, py], [r * 1.05, r * 1.18, r * 1.08], away ? mix(t.base, t.half, 0.45) : mix(t.light, t.base, 0.5), S, { mat: Material.object, bulge: 0.85, dark: 0.17 }); h.pen.shape(form, w, h.ink)
    // a paw that is held out or up shows its pad
    if (q && r > 6 && (py < sy + U * 0.2 || Math.abs(px - x) > W * 1.35)) { const a = Math.atan2(py - ey, px - ex), z = frame(px - Math.cos(a) * r * 0.78, py - Math.sin(a) * r * 0.78, r * 0.62, r * 0.62, a + Math.PI / 2); fur(e, [blob(z, [0, -0.2, 0.62, 0, 0.66, 0.5, 0, 0.86, -0.66, 0.5, -0.62, 0], 3), ...[[-0.62, -0.5], [0, -0.78], [0.62, -0.5]].map(([u, v]) => ellipse(...at(z, u!, v!), r * 0.14, r * 0.15, 0, 8))], c.pad, { to: mix(c.pad, t.deep, 0.3), grad: [...at(z, 0, -0.8), ...at(z, 0, 0.8)], bulge: 0.4, detail: 0.85 }) }
    else if (r > 7) for (const u of [-0.34, 0.08, 0.5]) { const a = Math.atan2(py - ey, px - ex), z = frame(px, py, r, r, a - Math.PI / 2), p = sweep(z, [u - 0.08, -0.62, u - 0.08, -0.12], 3); h.pen.own({ pts: p, width: w * 0.6, color: h.ink, object: h.i, role: 'detail' }) }
  })
}

/** Walking by: a hump over the shoulder, the neck runs into a long head that is carried low, claws on broad soles. Gives the frame of the head. */
function bearWalks(e: Easel, h: Hide, B: Bear, c: Coat, look: Frame | null): Frame {
  const { t, S } = h, R = B.side!, F = B.F, T = B.trunk, lying = !R.legged && T, back = lying ? T.y - T.ay : R.back, x0 = lying ? T.x - T.ax : R.x0, x1 = lying ? T.x + T.ax : R.x1, G = lying ? Math.max(R.G, T.y + T.ay * 1.35) : R.G
  const hw = Math.max(G - back, 14), Lm = Math.max(x1 - x0, hw * 0.9), low = ramp(Lm / hw, 1.0, 2.2), H = lerp(1.62, 1.46, low), L = lerp(1.95, 2.7, low), D = Math.sqrt((hw / H) * (Lm / L)), b: Build = { F, D, H, L, X: (x0 + x1) / 2, G }, r = -L / 2, z = L / 2, w = clamp(D * 0.032, 1.6, 6.5), fine = D > 15, un = frame(b.X, G, F * D, -D, 0), P = (q: readonly number[]) => pts(b, q)
  if (G < 806) stand(e, b.X, G - D * 0.02, L * D * 1.15, Math.max(3, D * 0.16))
  const skin = e.part(), a0 = on2(b, -S * F * 0.14, H), a1 = on2(b, S * F * 0.16, H - 1.1), al = (a1[0] - a0[0]) ** 2 + (a1[1] - a0[1]) ** 2, under = mix(t.half, t.dark, 0.75), tone = (u: number, v: number) => { const [x, y] = on2(b, u, v); return mixTo(t.light, under, clamp(((x - a0[0]) * (a1[0] - a0[0]) + (y - a0[1]) * (a1[1] - a0[1])) / al, 0, 1)) }, [sh, sf] = steps(R, b, r + 0.42, z - 0.36), claw = mix(mix(e.role('stone'), e.role('eyeWhite'), 0.35), t.dark, 0.3), horn = mix(claw, t.deep, 0.7)
  const limb = (hind: boolean, away: boolean, dx: number) => {
    const q = hind ? [r + 0.1, H - 0.24, r + 0.5, H - 0.12, r + 0.88, H - 0.46, r + 0.9, H - 0.92, r + 0.72, 0.44, r + 0.6, 0.25, r + 0.76, 0.13, r + 0.76, 0.01, r + 0.18, 0.0, r + 0.13, 0.13, r + 0.19, 0.34, r + 0.05, 0.62, r + 0.0, 0.9] : [z - 0.78, H - 0.16, z - 0.34, H - 0.02, z - 0.02, H - 0.46, z - 0.08, H - 0.98, z - 0.17, 0.44, z - 0.2, 0.25, z - 0.03, 0.13, z - 0.03, 0.01, z - 0.6, 0.0, z - 0.63, 0.13, z - 0.57, 0.4, z - 0.67, 0.7, z - 0.82, H - 0.78]
    const lean = q.map((v, m) => (m % 2 ? v + (away ? 0.04 * clamp(1 - v, 0, 1) : 0) : v + dx * clamp(1 - q[m + 1]! / (H - 0.4), 0, 1))), form = blob(un, lean, 4), u = hind ? r + 0.45 : z - 0.4, toe = (hind ? r + 0.75 : z - 0.04) + dx, n = q.length / 2, p = path(form), cut = (m: number) => Math.floor((p.length / 2) * (m / n)) * 2
    fur(e, [form], away ? mix(t.half, t.dark, 0.72) : mix(tone(u, H - 0.3), t.light, 0.25), { to: away ? mix(t.dark, t.deep, 0.15) : mix(t.half, t.dark, 0.6), grad: [...on2(b, u - S * F * 0.16, H - 0.25), ...on2(b, u + S * F * 0.24, 0.3)], part: away ? e.part() : skin, bulge: away ? 0.6 : 0.4, detail: 0.6, flow: { mode: 'angle', at: [Math.PI / 2 - F * 0.14], force: 0.7 } })
    h.pen.over(form); h.pen.line(p.slice(cut(2.9), cut(n - 1.7)), w * (away ? 0.75 : 0.9), h.ink, false)
    if (D > 9) for (const d of [0.27, 0.18, 0.09, 0]) { const g = frame(...on2(b, toe - d * 0.95, 0.055 + (away ? 0.03 : 0)), F * D * 0.075, D * 0.036, 0), k = blob(g, [-0.9, -0.8, 0.1, -0.95, 0.85, -0.1, 1.05, 1.3, 0.45, 0.6, -0.7, 0.75], 3); fur(e, [k], away ? mix(claw, t.dark, 0.45) : claw, { to: horn, grad: [...at(g, -0.8, -0.6), ...at(g, 1, 1.1)], bulge: 0.6, detail: 0.95 }); if (fine) h.pen.own({ pts: path(k), width: w * 0.42, color: h.ink, object: h.i, role: 'detail' }) }
  }
  limb(true, true, sh + 0.34); limb(false, true, sf + 0.3)
  /* a long head, where it was drawn: hd(along, down) in its own length A */
  const A = clamp(B.shell ? B.f.ax * 1.9 : D * 0.86, D * 0.78, D * 1.08), hx = B.shell ? B.f.x : lerp(R.high[0], R.far[0], 0.5), hy = B.shell ? B.f.y : lerp(R.high[1], R.far[1], 0.55), cu = clamp(((hx - b.X) * F) / D, z + 0.08, z + 0.7), cv = clamp((G - hy) / D, 0.55, H + 0.5), tilt = clamp(0.42 - (cv - H + 0.3) * 0.32, 0.12, 0.7), ca = Math.cos(tilt), sa = Math.sin(tilt), m = on2(b, cu, cv), px = m[0] - F * A * (0.42 * ca - 0.18 * sa), py = m[1] - A * (0.42 * sa + 0.18 * ca), hd = (u: number, v: number): [number, number] => [px + F * A * (u * ca - v * sa), py + A * (u * sa + v * ca)], hds = (q: readonly number[]) => { const o: number[] = []; for (let k = 0; k < q.length; k += 2) o.push(...hd(q[k]!, q[k + 1]!)); return o }, uv = ([x, y]: readonly [number, number]): [number, number] => [((x - b.X) * F) / D, (G - y) / D]
  /* trunk, neck and nape are one form */
  // a face that was drawn looking at us: as large as a head from the front is, where it was drawn
  const a = clamp(B.f.ax, D * 0.36, D * 0.52), front = look && frame(m[0], m[1], a, a * clamp(look.ay / look.ax, 0.9, 1.1), 0), N = front ? uv([front.x - F * front.ax * 0.5, front.y - front.ay * 0.62]) : uv(hd(0.04, -0.06)), C = front ? uv([front.x - F * front.ax * 0.1, front.y + front.ay * 0.7]) : uv(hd(0.24, 0.5)), W: [number, number] = [z - 0.4, H + 0.1], K: [number, number] = [z + 0.06, H - 0.72], shag = fine ? 0.05 : 0
  const trunk = curve(P([r + 0.0, H - 0.5, r + 0.08, H - 0.2, r + 0.38, H - 0.02, r + 0.85, H - 0.01, 0.0, H - 0.05, z - 0.82, H - 0.02, ...W, lerp(W[0], N[0], 0.55), lerp(W[1], N[1], 0.5) + 0.05, ...N, ...C, lerp(C[0], K[0], 0.5) + 0.02, lerp(C[1], K[1], 0.5) - shag * 1.4, ...K, z - 0.12, H - 0.94, z - 0.4, H - 1.04, 0, H - 1.14, r + 0.66, H - 1.08, r + 0.2, H - 0.95, r + 0.0, H - 0.75]), true, 4), on = (p: Path[], col: RGB, q: Fur = {}) => fur(e, p, col, { part: skin, bulge: 0.75, detail: 0.6, flow: { mode: 'angle', at: [F * 0.1], force: 0.7 }, ...q })
  // the ear on the far side looks out behind the crown
  const ear = (u: number, v: number, away: boolean) => { const [x, y] = hd(u, v), q = A * 0.088, g = frame(x, y, q, q, F * (tilt - 0.15)), form = blob(g, [-0.95, 0.9, -1, -0.1, -0.6, -0.8, 0.05, -1, 0.68, -0.72, 0.98, 0, 0.9, 0.9], 4); fur(e, [form], away ? mix(t.half, t.dark, 0.5) : mix(t.light, t.base, 0.5), { to: away ? t.dark : mix(t.half, t.dark, 0.4), grad: [x - S * q, y - q, x + S * q, y + q], part: e.part(), bulge: 0.7, detail: 0.8 }); h.pen.shape(form, w * 0.8, h.ink); if (!away && q > 4) fur(e, [ellipse(x + F * q * 0.16, y + q * 0.06, q * 0.44, q * 0.52, F * tilt, 12)], mix(t.dark, t.deep, 0.3), { bulge: 0, detail: 0.85 }) }
  if (!front) ear(0.23, -0.15, true)
  on([trunk], t.light, { to: under, grad: [...a0, ...a1], detail: 0.55 }); const line = h.pen.line(trunk, w, h.ink); h.pen.over(trunk, line)
  const tail = blob(frame(...on2(b, r + 0.02, H - 0.42), D * 0.1, D * 0.13, F * 0.5), [0, -1, 0.9, -0.3, 0.7, 0.8, -0.4, 1, -1, 0.2, -0.8, -0.7], 3); fur(e, [tail], t.base, { to: t.dark, grad: [...on2(b, r, H - 0.3), ...on2(b, r, H - 0.6)], bulge: 0.7, detail: 0.7 }); h.pen.shape(tail, w * 0.8, h.ink)
  // the ruff in the shade of the jaw
  if (fine) on([curve(P([...C, lerp(C[0], K[0], 0.5), lerp(C[1], K[1], 0.5) - shag, K[0] - 0.02, K[1], z - 0.1, H - 0.6, lerp(N[0], C[0], 0.6) - 0.12, lerp(N[1], C[1], 0.6)]), true, 4)], mix(t.half, t.dark, 0.25), { to: mix(t.half, t.dark, 0.7), grad: [...on2(b, z - 0.05, H - 0.2), ...on2(b, ...K)], bulge: 0.5, flow: { mode: 'angle', at: [Math.PI / 2 - F * 0.5], force: 0.7 } })
  limb(false, false, sf); limb(true, false, sh)
  // long hair at the elbow and under the belly
  if (fine) for (const [u, v, l] of [[z - 0.72, H - 1.0, 0.13], [z - 0.82, H - 1.03, 0.1], [r + 1.0, H - 1.07, 0.1], [0.05, H - 1.09, 0.08], [z - 0.44, H - 0.32, 0.12], [z - 0.62, H - 0.5, 0.1], [r + 0.62, H - 0.52, 0.12]] as const) { const p = curve(P([u, v, u - l * 0.35, v - l * 0.6, u - l * 0.95, v - l]), false, 4); h.pen.own({ pts: p, press: weigh(p, (k) => 1 - 0.8 * k), width: w * 0.6, color: h.ink, object: h.i, role: 'detail' }) }
  if (front) return front
  /* the head: the brow, a step, a long straight snout */
  const flow: Flow = { mode: 'angle', at: [Math.atan2(sa, ca * F)], force: 0.72 }, face = curve(hds([-0.06, 0.0, 0.08, -0.11, 0.25, -0.13, 0.39, -0.07, 0.5, 0.015, 0.7, 0.045, 0.88, 0.05, 0.98, 0.075, 1.02, 0.15, 0.99, 0.23, 0.93, 0.29, 0.84, 0.335, 0.7, 0.35, 0.54, 0.39, 0.4, 0.47, 0.22, 0.54, 0.02, 0.46]), true, 4), n0 = 17, fp = path(face), side = (k: number) => Math.floor((fp.length / 2) * (k / n0)) * 2
  on([face], t.light, { to: mix(t.half, t.dark, 0.4), grad: [...hd(0.3, -0.12), ...hd(0.36, 0.52)], flow }); h.pen.over(face); h.pen.line(fp.slice(side(1.2), side(15.1)), w, h.ink, false)
  if (A > 12) {
    on([curve(hds([0.47, 0.03, 0.7, 0.06, 0.88, 0.065, 0.97, 0.1, 0.985, 0.2, 0.91, 0.275, 0.72, 0.325, 0.54, 0.33, 0.43, 0.2]), true, 4)], shade(c.muzzle, 0.02), { to: mix(c.muzzle, t.dark, 0.5), grad: [...hd(0.7, 0.05), ...hd(0.7, 0.34)], flow })
    on([curve(hds([0.1, 0.2, 0.26, 0.14, 0.4, 0.24, 0.4, 0.38, 0.26, 0.5, 0.08, 0.42]), true, 4)], mix(t.light, t.base, 0.55), { to: mix(t.half, t.dark, 0.6), grad: [...hd(0.24, 0.12), ...hd(0.24, 0.52)], flow: { mode: 'angle', at: [Math.PI / 2 - F * 0.6], force: 0.7 } })
  }
  const dark = mix(t.deep, e.role('pupil'), 0.62); { const [x, y] = hd(0.41, 0.045); gem(e, h, { x, y }, clamp(A * 0.036, 1.4, 14), 0.92, F * tilt * 0.6, F, mix(e.role('furShade'), e.role('iris'), 0.12), t.base) }
  e.fill({ paths: [curve(hds([0.89, 0.045, 0.975, 0.055, 1.035, 0.12, 1.02, 0.185, 0.965, 0.18, 0.92, 0.12]), true, 4)], color: mix(dark, t.half, 0.2), color2: dark, grad: [...hd(0.92, 0.05), ...hd(1, 0.18)], mat: Material.object, part: e.part(), bulge: 0.8, detail: 1 })
  const lip = curve(hds([0.985, 0.205, 0.93, 0.25, 0.78, 0.262, 0.62, 0.235, 0.53, 0.24]), false, 5); e.line({ pts: lip, press: weigh(lip, (k) => 1 - 0.6 * k), width: clamp(A * 0.02, 1.3, 5), color: dark, role: 'detail', object: h.i })
  ear(0.05, -0.05, false)
  return frame(m[0], m[1], A * 0.5, A * 0.42, 0)
}

export function bear(e: Easel, o: SceneObject, i: number) {
  const im = e.scene.imagination, { flesh: strokes, own } = kin(e, o), fate = lot(e, o), kind = im < 0.35 || own ? 'brown' : fate < 0.5 ? 'brown' : fate < 0.78 ? 'honey' : 'dark', fur0 = e.role('fur'), dim = e.role('furShade')
  const h = hideOf(e, o, i, own, kind === 'honey' ? mix(fur0, e.role('eyeWhite'), 0.2) : mix(fur0, dim, kind === 'dark' ? 0.72 : 0.42), dim), { t } = h, c: Coat = { muzzle: own ? mix(shade(t.light, 0.1), h.pale, 0.45) : mix(h.pale, fur0, kind === 'dark' ? 0.55 : 0.3), pad: mix(mix(t.dark, t.deep, 0.35), e.role('cheek'), 0.22) }
  if (im < 0.12 || !strokes.length) return asDrawn(e, o, i, h, strokes)
  const B = readBear(o, strokes), snout = B.inside.find((s) => { if (!s.closed || (s.role && s.role !== 'nose' && s.role !== 'mouth')) return false; const [u, v] = into(B.f, ...mid(s)), a = s.box.w / 2 / B.f.ax; return a > 0.27 && a < 0.85 && s.box.h / 2 / B.f.ay < 0.62 && Math.abs(u) < 0.4 && v > 0 && v < 0.8 }), m = marksOf(o, snout ? B.inside.filter((s) => s !== snout) : B.inside, B.f), used = new Set([...B.mine, ...B.inside.filter((s) => !m.more.includes(s))]); let f = B.f
  if (B.view === 'side') {
    const g = gazing(strokes, o.box); f = bearWalks(e, h, B, c, g && g.f)
    if (g) { const M = carry(marksOf(o, g.inside, g.f), g.f, f), to = (q: Spot | null): Spot | null => q && [...at(f, ...into(B.f, q[0], q[1])), (q[2] * f.ax) / B.f.ax]; for (const s of g.inside) used.add(s); for (const q of earsOf({ ...B, ears: B.ears.map(to) }, f, im)) roundEar(e, h, f, q, c, clamp(f.ax * 0.036, 1.8, 6)); bearFace(e, h, f, soundHead(null, f, im, BEAR).r, M, c, undefined, false) }
  } else {
    const below = f.y + f.ay
    if (B.view === 'front' || (im > 0.45 && f.ax > 16 && below < 760 && free(e, o, f.x - f.ax, below + f.ay * 0.1, f.x + f.ax, below + f.ay))) bearSits(e, h, B, f, c)
    for (const q of earsOf(B, f, im)) roundEar(e, h, f, q, c, clamp(f.ax * 0.036, 1.8, 6))
    bearFace(e, h, f, soundHead(B.shell, f, im, BEAR).r, m, c, snout, B.view === 'front')
  }
  h.pen.draw(e, i)
  for (const s of strokes) if (!s.role && !s.closed) { const [u, v] = into(B.f, ...mid(s)); if (v < -0.4 && v > -3 && Math.abs(u) > 0.35 && Math.abs(u) < 2) used.add(s) }
  const T = B.trunk, zone: Box = box([...B.ears.flatMap((q) => (q ? [q[0] - q[2], q[1] - q[2], q[0] + q[2], q[1] + q[2]] : [])), f.x - f.ax * 1.3, f.y - f.ay * 1.4, f.x + f.ax * 1.3, f.y + f.ay, ...(T || B.view === 'side' ? [o.box.x, f.y, o.box.x + o.box.w, B.G] : [])])
  extras(e, o, h, strokes, used, zone, f, [...SMALL, 'belly'])
}
