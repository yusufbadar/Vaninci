/**
 * The elephant: from the side with whatever its trunk was doing, or its face with the two great ears. See menagerie.ts for the grid and the shared paint.
 *
 * Nothing has to be named; what the recogniser does say goes first: trunk, tusk, ear, eye, head, body, leg, foot, tail, mouth.
 */
import { mix } from '../color.ts'
import type { Easel } from '../compose.ts'
import { box, curve } from '../shapes.ts'
import { type Box, type CleanStroke, type Flow, type Path, type RGB, type SceneObject } from '../types.ts'
import { at, blob, clamp, frame, into, lerp, mid, ramp, ribbon, sweep, turnRight, weigh, type Frame } from './beings.ts'
import { hullArea, stand } from './animals.ts'
import { SMALL, asDrawn, carry, cx, cy, extras, facedSoFar, flankOf, fur, gazing, gem, gridOf, grown, heart, hideOf, kin, loops, lot, marksOf, mixTo, on2, pts, ridden, ringsOf, runs, settle, steps, type Build, type Flank, type Fur, type Gaze, type Hide } from './menagerie.ts'

export interface Tusker { view: 'side' | 'front'; F: number; side: Flank | null; /** the bulk, without what reaches out of it */ mass: Box; head: Box | null; ears: Box[]; /** the trunk from its root to its tip */ nose: [number, number][]; tail: [number, number] | null; mine: Set<CleanStroke>; marks: CleanStroke[] }

/** how much more has to speak for the other side before it turns round */
const CLEAR = 0.35
export function readTusker(o: SceneObject, strokes: CleanStroke[], trial?: { lean: number }): Tusker {
  const so = trial ? { F: 0, before: 0 } : facedSoFar('tusker', strokes, CLEAR, (list, q) => { const t = { lean: 0 }; readTusker({ ...o, box: q }, list, t); return t.lean })
  const b = o.box, S = Math.max(b.w, b.h), g = gridOf(strokes, b), n = g.w * g.h, floor = g.h - 4, H = g.h - 6, W = g.w - 6
  let cells = 0, thick = 0; for (let k = 0; k < n; k++) if (g.on[k]) { cells++; const q = g.deep[k]! - (Math.floor(k / g.w) > g.h * 0.7 ? 3 : 0); if (q > thick) thick = q }
  /* the bulk: what is left when everything thin is taken off */
  const r = Math.max(2, thick * 0.5), bulk = new Uint8Array(n); let x0 = g.w, x1 = 0, y0 = g.h, y1 = 0
  for (let j = 0; j < g.h; j++) for (let i = 0; i < g.w; i++) { const d = g.deep[j * g.w + i]!; if (d < r) continue; const k = j * g.w + i; if (g.deep[k - 1]! >= d + 1 || g.deep[k + 1]! >= d + 1 || g.deep[k - g.w]! >= d + 1 || g.deep[k + g.w]! >= d + 1 || g.deep[k - g.w - 1]! >= d + 1.4 || g.deep[k - g.w + 1]! >= d + 1.4 || g.deep[k + g.w - 1]! >= d + 1.4 || g.deep[k + g.w + 1]! >= d + 1.4) continue; const q = Math.floor(d); for (let z = -q; z <= q; z++) { const y = j + z; if (y < 0 || y >= g.h) continue; const half = Math.floor(Math.sqrt(d * d - z * z)), from = Math.max(0, i - half), to = Math.min(g.w - 1, i + half); bulk.fill(1, y * g.w + from, y * g.w + to + 1); if (from < x0) x0 = from; if (to > x1) x1 = to; if (y < y0) y0 = y; if (y > y1) y1 = y } }
  if (x1 <= x0) { x0 = 3 + W * 0.15; x1 = 3 + W * 0.85; y0 = 3; y1 = 3 + H * 0.6 }
  /* from the front: something thin hangs in the middle, and nothing else reaches as far down */
  const low: [number, number][] = []; let one = 0, rows = 0; for (let j = floor; j > floor - H * 0.26; j--) { const q = runs(g, j); rows++; if (q.length === 1 && q[0]![1] - q[0]![0] < W * 0.4 && Math.abs((q[0]![0] + q[0]![1]) / 2 - g.w / 2) < W * 0.27) { one++; low.push([(q[0]![0] + q[0]![1]) / 2, j]) } }
  const all = ringsOf(strokes, b).filter((q) => q.A > hullArea(q.p) * 0.8 && q.A > cells * g.c * g.c * 0.035), named = (name: string) => strokes.filter((s) => s.role === name)
  const flank = (p: Box, q: Box) => heart(p)[0] < heart(q)[0] - b.w * 0.25 && Math.abs(heart(p)[1] - heart(q)[1]) < b.h * 0.25, size = (q: Box) => q.w * q.h, big = strokes.filter((s) => s.box.w > b.w * 0.2 && s.box.h > b.h * 0.45)
  let lone = true; for (let j = floor - 1; j > floor - H * 0.12; j--) { const q = runs(g, j); if (!q.length || q[q.length - 1]![1] - q[0]![0] > W * 0.3) lone = false }
  let pair: Box[] = []; if (strokes.some((s) => Math.abs(mid(s)[0] - b.x - b.w / 2) < b.w * 0.12 && s.box.h > b.h * 0.2)) for (const p of big) for (const q of big) if (!pair.length && flank(p.box, q.box) && Math.max(size(p.box), size(q.box)) < Math.min(size(p.box), size(q.box)) * 2 && q.box.x + q.box.w - p.box.x > b.w * 0.85 && Math.min(p.box.y + p.box.h, q.box.y + q.box.h) > b.y + b.h * (lone ? 0.56 : 0.72)) pair = [p.box, q.box]
  const front = named('leg').length === 0 && ((one > rows * 0.6 && b.h > b.w * 0.62) || pair.length > 0)
  const marks = strokes.filter((s) => Math.max(s.box.w, s.box.h) < S * (s.closed ? 0.15 : 0.1) && (!s.role || s.role === 'eye' || s.role === 'pupil')), mine = new Set<CleanStroke>()
  if (front) {
    // two rings on a level are its ears
    let ears: Box[] = named('ear').map((s) => s.box); if (ears.length !== 2) { ears = pair; if (!pair.length) for (const p of all) for (const q of all) if (!ears.length && flank(p.b, q.b) && Math.max(p.A, q.A) < Math.min(p.A, q.A) * 3 && p.b.h < b.h * 0.8) ears = [p.b, q.b] }
    const inner = all.filter((q) => !ears.includes(q.b) && Math.abs(heart(q.b)[0] - b.x - b.w / 2) < b.w * 0.2 && q.b.w < b.w * 0.75 && q.b.w > b.w * 0.2 && q.b.w > q.b.h * 0.6).sort((p, q) => q.A - p.A)[0], foot = low.length ? low : [[g.w / 2, floor] as [number, number]], nose: [number, number][] = []
    for (const k of [foot.length - 1, foot.length >> 1, 0]) nose.push([cx(g, foot[k]![0]), cy(g, foot[k]![1])])
    if (inner) mine.add(inner.s)
    return { view: 'front', F: 1, side: null, mass: { x: cx(g, x0), y: cy(g, y0), w: (x1 - x0) * g.c, h: (y1 - y0) * g.c }, head: inner?.b ?? null, ears, nose, tail: null, mine, marks }
  }
  // an outline left open holds nothing: then the whole drawing is the bulk
  const open = (x1 - x0) < W * 0.45 && (y1 - y0) < H * 0.62
  /* which way: the trunk is the longest thing that reaches out, the ear and the eye are beside it */
  let v = 0; const mw = x1 - x0; for (let j = 3; j < g.h - 3; j++) for (let i = 0; i < g.w; i++) if (g.on[j * g.w + i] && !bulk[j * g.w + i]) { const u = (i - x0) / mw; if (u < 0.08) v -= g.deep[j * g.w + i]! > 1.4 ? 1 : 0.4; else if (u > 0.92) v += g.deep[j * g.w + i]! > 1.4 ? 1 : 0.4 }
  v = open ? 0 : clamp((v / cells) * 7, -1.2, 1.2)
  const mx = open ? b.x + b.w / 2 : (cx(g, x0) + cx(g, x1)) / 2, wide = open ? b.w * 0.7 : mw * g.c, ears = [...named('ear').map((s) => s.box), ...all.filter((q) => q.s.role !== 'ear' && q.A < cells * g.c * g.c * 0.36 && heart(q.b)[1] < b.y + b.h * 0.66 && Math.max(q.b.w, q.b.h) < S * 0.62).map((q) => q.b)]
  for (const q of all) if (ears.includes(q.b)) mine.add(q.s)
  for (const q of ears.slice(0, 3)) v += clamp(((heart(q)[0] - mx) / wide) * 3, -0.7, 0.7)
  for (const s of marks.slice(0, 3)) v += clamp(((mid(s)[0] - mx) / wide) * 3, -0.6, 0.6)
  for (const [name, k] of [['trunk', 4], ['tusk', 3], ['head', 4], ['eye', 2], ['tail', -3]] as const) for (const s of named(name).slice(0, 2)) v += Math.sign(mid(s)[0] - mx) * k
  // undecided, or nothing to weigh: the legs and the back decide
  if (open || Math.abs(v) < 0.15) v += clamp(flankOf(o, strokes, { F: 1 }).lean * 1.5, -1, 1) * (open ? 1.2 : 0.5)
  v *= grown(strokes, b)
  const F = settle(so, v, CLEAR), xf = cx(g, F > 0 ? x1 : x0)
  if (trial) { trial.lean = v; return { view: 'side', F, side: null, mass: b, head: null, ears: [], nose: [], tail: null, mine, marks } }
  /* the trunk: from the bulk to the place farthest out */
  const nose: [number, number][] = [], hx = xf - F * S * 0.06, hy = cy(g, y0) + S * 0.1, out: [number, number, number][] = []; for (let j = 3; j < g.h - 3; j++) for (let i = 0; i < g.w; i++) if (g.on[j * g.w + i] && !bulk[j * g.w + i]) { const x = cx(g, i), y = cy(g, j); if ((x - xf) * F > -S * 0.02) out.push([x, y, Math.hypot(x - hx, y - hy)]) }
  if (out.length > 5) { out.sort((p, q) => p[2] - q[2]); const most = out[out.length - 1]![2]; if (most > S * 0.16) for (const k of [0.45, 0.72, 0.97]) { let x = 0, y = 0, m = 0; for (const q of out) if (Math.abs(q[2] / most - k) < 0.1) { x += q[0]; y += q[1]; m++ } if (m) nose.push([x / m, y / m]) } }
  const side = flankOf(o, strokes, { F }), head = named('head')[0]?.box ?? all.filter((q) => (heart(q.b)[0] - mx) * F > wide * 0.42 && q.A > cells * g.c * g.c * 0.05).sort((p, q) => q.A - p.A)[0]?.b ?? null
  return { view: 'side', F, side, mass: open ? { x: F > 0 ? b.x : b.x + b.w * 0.36, y: b.y, w: b.w * 0.64, h: b.h * 0.8 } : { x: cx(g, x0), y: cy(g, y0), w: mw * g.c, h: (y1 - y0) * g.c }, head, ears: ears.filter((q) => (heart(q)[0] - mx) * F > -wide * 0.2 && q !== head), nose, tail: side.tail, mine, marks }
}

/* ------------------------------------------------------------------ painted */

interface Skin { inner: RGB; ivory: RGB; nail: RGB }
/** A trunk along its way: thick where it leaves the brow, folds across it, two fingers at the tip. */
function proboscis(e: Easel, h: Hide, way: number[], w0: number, w1: number, line: number, part: number) {
  const { t, S } = h, p = curve(way, false, 8), n = p.length / 2, wide = (k: number) => lerp(w0, w1, clamp(k, 0, 1) ** 0.72) * (k > 0.97 ? 0.86 : 1), form = turnRight(ribbon(p, wide)), dx = p[n * 2 - 2]! - p[0]!, dy = p[n * 2 - 1]! - p[1]!, l = Math.hypot(dx, dy) || 1, s = (-dy / l) * S + (dx / l) * 0.7 > 0 ? 1 : -1, nx = (-dy / l) * s, ny = (dx / l) * s, mx = p[(n >> 1) * 2]!, my = p[(n >> 1) * 2 + 1]!
  fur(e, [form], mix(t.light, t.base, 0.3), { to: mix(t.half, t.dark, 0.65), grad: [mx - nx * w0, my - ny * w0, mx + nx * w0, my + ny * w0], part, bulge: 0.9, detail: 0.7, flow: { mode: 'angle', at: [Math.atan2(dy, dx) + Math.PI / 2], force: 0.6 } })
  h.pen.over(form); h.pen.line(form.slice(6, form.length - 6), line, h.ink, false)
  if (w0 > 7) for (let k = 2; k < n - 2; k += Math.max(2, Math.round(n / 9))) { const q = k / (n - 1), a = wide(q) * 0.82, tx = p[k * 2 + 2]! - p[k * 2 - 2]!, ty = p[k * 2 + 3]! - p[k * 2 - 1]!, m = Math.hypot(tx, ty) || 1, ux = tx / m, uy = ty / m, x = p[k * 2]!, y = p[k * 2 + 1]!, hand = Math.round((k * 9) / n) % 2 ? 1 : -1, a1 = a * (Math.round((k * 9) / n) % 3 ? 0.15 : 0.5), arc = curve([x - uy * a * hand, y + ux * a * hand, x - uy * (a - a1) * 0.5 * hand + ux * a * 0.07, y + ux * (a - a1) * 0.5 * hand + uy * a * 0.07, x + uy * a1 * hand, y - ux * a1 * hand], false, 4); h.pen.own({ pts: arc, press: weigh(arc, (z) => 1 - 0.8 * z), width: line * 0.5, color: mix(h.ink, t.dark, 0.35), object: h.i, role: 'detail' }) }
  const [ex, ey] = [p[n * 2 - 2]!, p[n * 2 - 1]!], a = Math.atan2(ey - p[n * 2 - 5]!, ex - p[n * 2 - 6]!), z = frame(ex, ey, w1, w1, a)
  if (w1 > 3) fur(e, [blob(z, [-0.3, -0.62, 0.06, -0.5, 0.12, 0, 0.06, 0.5, -0.3, 0.62, -0.42, 0], 3)], mix(t.deep, e.role('cheek'), 0.25), { bulge: 0, detail: 0.9 })
}
/** A tusk, or two: round, pointed, and bright. */
const tusk = (e: Easel, h: Hide, c: Skin, p: number[], w: number, line: number, away = false) => { const q = curve(p, false, 6), form = turnRight(ribbon(q, (k) => w * (1 - k ** 1.8) + 0.4)); fur(e, [form], away ? mix(c.ivory, h.t.dark, 0.45) : c.ivory, { to: mix(c.ivory, h.t.dark, 0.5), grad: [q[0]! + h.S * -w, q[1]! - w, q[0]! + h.S * w, q[1]! + w], bulge: 0.9, detail: 0.9 }); h.pen.shape(form, line * 0.8, h.ink) }

function sideways(e: Easel, h: Hide, T: Tusker, c: Skin, o: SceneObject, look: Gaze | null) {
  const { t, S, im } = h, R = T.side!, F = T.F, G = R.G, rear = F > 0 ? Math.min(T.mass.x, R.x0) : Math.max(T.mass.x + T.mass.w, R.x1), nib = F > 0 ? T.mass.x + T.mass.w : T.mass.x, front = T.head ? (F > 0 ? T.head.x + T.head.w : T.head.x) : nib, top = Math.min(R.back, T.mass.y + T.mass.h * 0.22)
  const hw = Math.max(G - top, 14), span = Math.max((front - rear) * F, hw * 0.7), low = ramp(span / hw, 0.9, 2.0), H = lerp(1.76, 1.56, low), L = lerp(1.4, 2.2, low), D = Math.sqrt((hw / H) * (span / (L + 0.62))), b: Build = { F, D, H, L, X: rear + F * (L / 2) * D, G }, r = -L / 2, k0 = L / 2, w = clamp(D * 0.032, 1.7, 6.5), fine = D > 15, skew = frame(b.X, G, F * D, -D, 0), form = (q: readonly number[]) => blob(skew, q as number[], 4)
  if (G < 806) stand(e, b.X, G - D * 0.02, (L + 0.3) * D * 1.12, Math.max(3, D * 0.17))
  const skin = e.part(), a0 = on2(b, -S * F * 0.16, H), a1 = on2(b, S * F * 0.2, H - 1.08), al = (a1[0] - a0[0]) ** 2 + (a1[1] - a0[1]) ** 2, under = mix(t.half, t.dark, 0.8), tone = (u: number, v: number) => { const [x, y] = on2(b, u, v); return mixTo(t.light, under, clamp(((x - a0[0]) * (a1[0] - a0[0]) + (y - a0[1]) * (a1[1] - a0[1])) / al, 0, 1)) }, [sh, sf] = steps(R, b, r + 0.3, k0 - 0.34), lines = (u0: number, u1: number, v: number) => { const p = curve([...on2(b, u0, v), ...on2(b, (u0 + u1) / 2, v - 0.035), ...on2(b, u1, v)], false, 4); h.pen.own({ pts: p, press: weigh(p, (z) => 0.3 + 0.7 * Math.sin(Math.PI * z)), width: w * 0.5, color: mix(h.ink, t.dark, 0.35), object: h.i, role: 'detail' }) }
  /* tail with its tuft */
  if (T.tail || im > 0.25) {
    const tu = T.tail ? clamp(((T.tail[0] - b.X) * F) / D, r - 0.9, r - 0.1) : r - 0.14, tv = T.tail ? clamp((G - T.tail[1]) / D, 0.45, H + 0.3) : 0.72, p = curve([...on2(b, r + 0.08, H - 0.3), ...on2(b, r - 0.06, H - 0.42), ...on2(b, lerp(r - 0.08, tu, 0.6), lerp(H - 0.5, tv, 0.6)), ...on2(b, tu, tv)], false, 6), n = p.length, a = Math.atan2(p[n - 1]! - p[n - 5]!, p[n - 2]! - p[n - 6]!), rope = turnRight(ribbon(p, (k) => D * lerp(0.05, 0.02, k)))
    fur(e, [rope], t.half, { to: t.dark, grad: [p[0]!, p[1]!, p[n - 2]!, p[n - 1]!], bulge: 0.7, detail: 0.85 }); h.pen.shape(rope, w * 0.7, h.ink); const z = frame(p[n - 2]!, p[n - 1]!, D * 0.13, D * 0.055, a); fur(e, [blob(z, [-0.5, 0, 0.1, -0.9, 0.9, -0.5, 1.5, 0, 0.9, 0.5, 0.1, 0.9], 3)], mix(t.deep, h.ink, 0.3), { bulge: 0.5, detail: 0.9, flow: { mode: 'angle', at: [a], force: 0.85 } })
  }
  const limb = (hind: boolean, away: boolean, dx: number) => {
    const q = hind ? [r + 0.05, H - 0.32, r + 0.38, H - 0.1, r + 0.76, H - 0.42, r + 0.74, H - 0.88, r + 0.55, 0.46, r + 0.52, 0.2, r + 0.57, 0.06, r + 0.55, 0, r + 0.08, 0, r + 0.06, 0.06, r + 0.12, 0.2, r + 0.1, 0.46, r - 0.01, 0.74] : [k0 - 0.78, H - 0.4, k0 - 0.42, H - 0.08, k0 - 0.08, H - 0.42, k0 - 0.04, H - 0.92, k0 - 0.12, 0.46, k0 - 0.13, 0.2, k0 - 0.07, 0.06, k0 - 0.09, 0, k0 - 0.57, 0, k0 - 0.59, 0.06, k0 - 0.53, 0.2, k0 - 0.55, 0.46, k0 - 0.66, 0.74]
    const p = form(q.map((v, m) => (m % 2 ? v + (away ? 0.035 * clamp(1 - v, 0, 1) : 0) : v + dx * clamp(1 - q[m + 1]! / (H - 0.45), 0, 1)))), u = hind ? r + 0.3 : k0 - 0.34, n = p.length / 2, cut = (k: number) => Math.floor(n * k) * 2
    fur(e, [p], away ? mix(t.half, t.dark, 0.75) : tone(u, H - 0.2), { to: away ? mix(t.dark, t.deep, 0.15) : mix(t.half, t.dark, 0.6), grad: [...on2(b, u - S * F * 0.1, H - 0.2), ...on2(b, u + S * F * 0.18, 0.25)], part: away ? e.part() : skin, bulge: away ? 0.7 : 0.45, detail: 0.55, flow: { mode: 'angle', at: [Math.PI / 2], force: 0.6 } })
    h.pen.over(p); h.pen.line(p.slice(cut(0.26), cut(0.9)), w * (away ? 0.75 : 0.9), h.ink, false)
    if (fine) { fur(e, [0.0, 0.13, 0.26].map((d) => blob(frame(...on2(b, u + 0.2 + dx - d, 0.035), D * 0.058, D * 0.04, 0), [-1, 0.6, -0.8, -0.6, 0, -1, 0.8, -0.6, 1, 0.6], 3)), away ? mix(c.nail, t.dark, 0.55) : c.nail, { bulge: 0.5, detail: 0.9 }); if (!away) for (const y of [0.42, 0.5]) lines(u - 0.16 + dx * 0.6, u + 0.14 + dx * 0.6, y) }
  }
  limb(true, true, sh + 0.36); limb(false, true, sf + 0.32)
  const trunk = form([r + 0.0, H - 0.62, r + 0.05, H - 0.3, r + 0.26, H - 0.09, r + 0.6, H + 0.0, lerp(r + 0.6, k0 - 0.4, 0.5), H + 0.055, k0 - 0.4, H + 0.01, k0 - 0.08, H - 0.08, k0 + 0.14, H - 0.26, k0 + 0.14, H - 0.6, k0 - 0.02, H - 0.9, k0 - 0.36, H - 1.02, lerp(r + 0.5, k0 - 0.36, 0.5), H - 1.08, r + 0.5, H - 1.0, r + 0.16, H - 0.92])
  fur(e, [trunk], t.light, { to: under, grad: [...a0, ...a1], part: skin, bulge: 0.8, detail: 0.5, flow: { mode: 'angle', at: [Math.PI / 2 - F * 0.35], force: 0.5 } })
  const line = h.pen.line(trunk, w, h.ink); h.pen.over(trunk, line); limb(false, false, sf); limb(true, false, sh)
  // loose skin before the thigh and behind the shoulder
  if (fine) for (const s of [[r + 0.72, H - 0.5, r + 0.79, H - 0.72, r + 0.7, H - 0.94], [k0 - 0.74, H - 0.52, k0 - 0.8, H - 0.74, k0 - 0.68, H - 0.95]].slice(0, L > 1.85 ? 2 : 1)) { const p = curve(pts(b, s), false, 5); h.pen.own({ pts: p, press: weigh(p, (z) => 0.1 + 0.9 * Math.sin(Math.PI * clamp(z, 0.03, 0.97))), width: w * 0.55, color: mix(h.ink, t.dark, 0.35), object: h.i, role: 'detail' }) }
  /* head: a high dome, the trunk growing out of the brow */
  if (look) {
    // it looks at us: head and ears where they were drawn, as far as the neck lets them; the trunk as it was drawn, else hanging
    const g = look.f, a = clamp(g.ax, D * 0.34, D * 0.56), u = clamp(((g.x - b.X) * F) / D, k0 - 0.1, k0 + 0.6), v = clamp((G - g.y) / D, H - 0.6, H + 0.4), [x, y] = on2(b, u, v), f = frame(x, y, a, a * 1.12, 0), near = rings(o, e).filter((q) => q.s !== look.ring.s && Math.max(q.b.w, q.b.h) > g.ax * 0.7 && Math.max(q.b.w, q.b.h) < g.ax * 3.4 && Math.abs(heart(q.b)[1] - g.y) < g.ay * 1.5 && Math.abs(heart(q.b)[0] - g.x) < g.ax * 2.8), side = (s: number): Box | null => { const q = near.filter((n) => (heart(n.b)[0] - g.x) * s > g.ax * 0.5).sort((m, n) => Math.abs(heart(m.b)[0] - g.x) - Math.abs(heart(n.b)[0] - g.x))[0]; if (!q || look.inside.includes(q.s)) return null; const k = a / g.ax; return { x: x + (q.b.x - g.x) * k, y: y + (q.b.y - g.y) * k, w: Math.min(q.b.w * k, a * 2.6), h: Math.min(q.b.h * k, a * 3) } }
    const k = a / g.ax, held = hangs(o.strokes.map((n) => e.scene.strokes[n]!), look).map((q): [number, number] => [x + (q[0] - g.x) * k, Math.min(y + (q[1] - g.y) * k, G - a * 0.2)]), nose = held.length ? held : [[x, y + a * 0.7], [x, y + a * 1.5], [x - F * a * 0.12, Math.min(y + a * 2.3, G - a * 0.2)]] as [number, number][]
    return box([...trunk, ...gazes(e, h, o, f, look.inside, c, side(-1), side(1), [a * 2.1, a * 2.1], nose, g, held.length > 0), ...(T.tail ?? [])])
  }
  const K = D * 0.45, z = T.head, hu = z ? clamp(((z.x + z.w / 2 - b.X) * F) / D, k0 + 0.08, k0 + 0.62) : k0 + 0.24, hv = z ? clamp((G - z.y - z.h / 2) / D, H - 0.55, H + 0.4) : clamp((G - Math.min(R.high[1], T.mass.y)) / D - 0.44, H - 0.3, H + 0.2), [hx, hy] = on2(b, hu, hv), f = frame(hx, hy, F * K, K, 0), hp = e.part(), pt = (u: number, v: number) => at(f, u, v)
  const nose = T.nose.map((q) => into(f, q[0], q[1])), tip = nose[nose.length - 1], reach = tip ? Math.hypot(tip[0], tip[1]) : 0, bottom = (G - hy) / K - 0.12, up = !!tip && tip[1] < 0.35
  let way: number[] = [0.5, 0.0, 0.86, 0.5, 0.98, 1.2, 0.98, Math.min(2.1, bottom * 0.72), 1.12, Math.min(2.62, bottom * 0.92), 1.44, Math.min(2.72, bottom * 0.94)]
  if (tip && reach > 1.15 && tip[0] > 0.55) {
    const k = clamp(3.5 / reach, 0.4, 1), [tu, tv] = [tip[0] * k, Math.min(tip[1] * k, bottom)], m = nose.length > 2 ? nose[1]! : [lerp(0.9, tu, 0.55), lerp(0.5, tv, 0.55)] as [number, number], [mu, mv] = [m[0]! * k, Math.min(m[1]! * k, bottom)]
    way = up ? [0.5, 0.0, 0.92, 0.42, Math.max(1.25, lerp(1, mu, 0.7)), clamp(mv + 0.3, 0.1, 1.2), lerp(mu, tu, 0.6), lerp(mv, tv, 0.5), tu, tv] : [0.5, 0.0, 0.9, 0.42, Math.max(0.95, lerp(0.95, mu, 0.8)), lerp(0.8, mv, 0.75), lerp(mu, tu, 0.55), lerp(mv, tv, 0.6), tu, tv]
  }
  const run: number[] = []; for (let k = 0; k < way.length; k += 2) run.push(...pt(way[k]!, way[k + 1]!))
  const far = sweep(f, [0.72, 0.5, 0.96, 0.86, 1.34, 0.92, 1.62, 0.66], 4); if (im > 0.3 || strokes(T, 'tusk')) tusk(e, h, c, Array.from(far), K * 0.1, w, true)
  // the lip under the trunk
  const lip = blob(f, [0.2, 0.5, 0.62, 0.6, 0.74, 0.86, 0.6, 1.02, 0.3, 0.98, 0.02, 0.76], 4); fur(e, [lip], mix(t.half, t.dark, 0.35), { to: t.dark, grad: [...pt(0.4, 0.5), ...pt(0.5, 1)], part: hp, bulge: 0.7, detail: 0.7 }); h.pen.shape(lip, w * 0.8, h.ink)
  const skull = blob(f, [-0.86, -0.1, -0.72, -0.6, -0.32, -0.96, 0.14, -1.04, 0.5, -0.86, 0.72, -0.46, 0.9, 0.0, 0.98, 0.4, 0.78, 0.68, 0.36, 0.76, -0.1, 0.86, -0.6, 0.66], 4)
  fur(e, [skull], t.light, { to: mix(t.half, t.dark, 0.35), grad: [...pt(-S * F * 0.4, -0.9), ...pt(S * F * 0.5, 0.8)], part: hp, bulge: 0.8, detail: 0.55, flow: { mode: 'rays', at: pt(0.8, 0.5), force: 0.5 } }); h.pen.shape(skull, w, h.ink)
  proboscis(e, h, run, K * 0.36, K * 0.13, w, hp)
  tusk(e, h, c, Array.from(sweep(f, [0.6, 0.56, 0.86, 0.98, 1.28, 1.08, 1.62, 0.8], 4)), K * 0.12, w)
  if (K > 14) fur(e, [blob(f, [0.1, -0.3, 0.34, -0.5, 0.62, -0.34, 0.66, -0.06, 0.42, 0.12, 0.16, 0.02], 4)], mix(t.half, t.dark, 0.3), { to: mix(t.half, t.light, 0.4), grad: [...pt(0.4, -0.1), ...pt(0.4, -0.5)], part: hp, bulge: 0.3, detail: 0.75 })
  const [ex, ey] = pt(0.42, -0.12); gem(e, h, { x: ex, y: ey }, clamp(K * 0.085, 1.5, 15), 0.82, F * 0.25, F, mix(e.role('furShade'), e.role('iris'), 0.15), t.base)
  if (K > 16) for (const d of [0.14, 0.24]) { const p = sweep(f, [0.26, -0.06 + d, 0.42, 0.0 + d, 0.6, -0.08 + d], 4); h.pen.own({ pts: p, press: weigh(p, (k) => 0.3 + 0.7 * Math.sin(Math.PI * k)), width: w * 0.5, color: mix(h.ink, t.dark, 0.3), object: h.i, role: 'detail' }) }
  /* the ear, like a great leaf, over neck and shoulder */
  const drawn = T.ears[0], k = drawn ? clamp(Math.max(drawn.w, drawn.h) / (K * 1.95), 0.72, 1.35) : 1, [du, dv] = drawn ? into(f, ...heart(drawn)) : [-0.6, 0.12], ear = frame(...pt(clamp(du, -1.05, -0.35), clamp(dv, -0.35, 0.5)), F * K * k, K * k, 0)
  leaf(e, h, ear, c, w, F > 0 === S > 0)
  return box([...trunk, ...skull, ...run, ...(T.tail ?? [])])
}
const rings = (o: SceneObject, e: Easel) => { const l = o.strokes.map((k) => e.scene.strokes[k]!); return [...ringsOf(l, o.box, 0.006), ...loops(l, o.box)] }
const strokes = (T: Tusker, name: string) => [...T.mine].some((s) => s.role === name)
/** An ear: broad above, running out below; its front edge grows from the head. */
function leaf(e: Easel, h: Hide, f: Frame, c: Skin, w: number, away: boolean) {
  const { t, S } = h, side = Math.sign(f.ax) || 1, form = blob(f, [0.62, -0.62, 0.3, -0.92, -0.2, -1.0, -0.7, -0.78, -0.96, -0.3, -0.92, 0.2, -0.66, 0.62, -0.34, 1.0, -0.06, 1.06, 0.18, 0.76, 0.46, 0.34, 0.66, -0.1], 4), part = e.part(), flow: Flow = { mode: 'rays', at: at(f, 0.6, -0.2), force: 0.6 }
  fur(e, [form], away ? mix(t.light, t.half, 0.55) : t.light, { to: away ? t.dark : mix(t.half, t.dark, 0.45), grad: [...at(f, -S * side * 0.6, -0.8), ...at(f, S * side * 0.6, 0.8)], part, bulge: 0.5, detail: 0.6, flow }); h.pen.shape(form, w, h.ink)
  if (Math.abs(f.ax) > 12) {
    fur(e, [blob(f, [0.4, -0.56, -0.16, -0.76, -0.62, -0.5, -0.76, -0.1, -0.62, 0.32, -0.28, 0.76, -0.08, 0.78, 0.1, 0.46, 0.36, 0.02], 4)], mix(c.inner, t.light, away ? 0.1 : 0.3), { to: mix(c.inner, t.dark, 0.45), grad: [...at(f, -0.5, -0.7), ...at(f, 0.2, 0.6)], part, bulge: 0.2, detail: 0.7, flow })
    for (const q of [[0.42, -0.44, -0.1, -0.6, -0.56, -0.44], [0.4, -0.28, -0.1, -0.12, -0.52, 0.08], [0.32, -0.1, 0.06, 0.24, -0.18, 0.62]]) { const p = sweep(f, q, 5); h.pen.own({ pts: p, press: weigh(p, (k) => 1 - 0.75 * k), width: w * 0.5, color: mix(h.ink, t.dark, 0.5), object: h.i, role: 'detail' }) }
  }
}

/** The trunk as it was drawn before a face that looks at us: what leaves its lower half, is long and stays narrow. Root, bend and tip; empty when there is none. */
function hangs(l: CleanStroke[], look: Gaze): [number, number][] {
  const { f: g } = look, X = g.x, Y = g.y + g.ay * 0.35, found: { d: number; tip: [number, number]; bend: [number, number] }[] = []
  for (const s of l) {
    const p = s.pts, n = p.length; if (s === look.ring.s || look.inside.includes(s) || n < 6 || (s.role && s.role !== 'trunk')) continue
    let near = 9, far = 0, k = 0, on = 0; for (let i = 0; i < n; i += 2) { const [u, v] = into(g, p[i]!, p[i + 1]!), d = Math.hypot(p[i]! - X, p[i + 1]! - Y); if (Math.hypot(u, v) < near) { near = Math.hypot(u, v); on = i } if (d > far) { far = d; k = i } }
    const [u, v] = into(g, p[on]!, p[on + 1]!); if (s.role !== 'trunk' && (near > 1.05 || Math.abs(u) > 0.8 || v < -0.25 || far < g.ax * 1.5 || far > g.ax * 5)) continue
    let x = 0, y = 0, m = 0; for (let i = 0; i < n; i += 2) if (Math.abs(Math.hypot(p[i]! - X, p[i + 1]! - Y) / far - 0.6) < 0.16) { x += p[i]!; y += p[i + 1]!; m++ } if (!m) continue; x /= m; y /= m
    let wide = 0; for (let i = 0; i < n; i += 2) if (Math.abs(Math.hypot(p[i]! - X, p[i + 1]! - Y) / far - 0.6) < 0.16) wide = Math.max(wide, Math.hypot(p[i]! - x, p[i + 1]! - y)); if (wide > far * 0.42) continue
    found.push({ d: far, tip: [p[k]!, p[k + 1]!], bend: [x, y] })
  }
  if (!found.length) return []
  // two lines side by side are one trunk
  found.sort((p, q) => q.d - p.d); const all = found.filter((q) => Math.hypot(q.tip[0] - found[0]!.tip[0], q.tip[1] - found[0]!.tip[1]) < g.ax), of = (w: 'tip' | 'bend'): [number, number] => [all.reduce((s, q) => s + q[w][0], 0) / all.length, all.reduce((s, q) => s + q[w][1], 0) / all.length]
  return [[g.x, g.y + g.ay * 0.6], of('bend'), of('tip')]
}
/** Its face toward us at f: the ears spread, the trunk hanging before it, the mouth beside the trunk only when it was drawn. nose: root, bend and tip of the trunk. */
function gazes(e: Easel, h: Hide, o: SceneObject, f: Frame, inside: CleanStroke[], c: Skin, l: Box | null, r: Box | null, spread: [number, number], nose: [number, number][], from: Frame, free = false): number[] {
  const { t, S } = h, { x, y, ax: a } = f, w = clamp(a * 0.05, 1.8, 6.5), tip = nose[nose.length - 1]!, pt = (u: number, v: number) => at(f, u, v), m = carry(marksOf(o, inside, from), from, f)
  /* ears: as wide as they were drawn */
  for (const s of [-1, 1]) { const q = s < 0 ? l : r, out = q ? (s < 0 ? x - q.x : q.x + q.w - x) : s < 0 ? spread[0] : spread[1], eh = q ? q.h / 2 : a * 1.3, ew = clamp((out - a * 0.55) / 2, a * 0.55, a * 1.35), ey = q ? clamp(q.y + q.h / 2, y - a * 0.7, y + a * 0.6) : y + a * 0.08; leaf(e, h, frame(x + s * (a * 0.62 + ew * 0.95), ey, -s * ew * 1.15, clamp(eh, ew * 0.8, ew * 1.6), 0), c, w, s === S) }
  const hp = e.part(), skull = blob(f, [0, -0.98, 0.34, -1.02, 0.7, -0.8, 0.94, -0.4, 0.98, 0.02, 0.84, 0.42, 0.62, 0.78, 0.4, 1.06, 0, 1.16, -0.4, 1.06, -0.62, 0.78, -0.84, 0.42, -0.98, 0.02, -0.94, -0.4, -0.7, -0.8, -0.34, -1.02], 4), on = (p: Path[], col: RGB, q: Fur = {}) => fur(e, p, col, { part: hp, bulge: 0.8, detail: 0.55, flow: { mode: 'rays', at: pt(0, 0.7), force: 0.55 }, ...q })
  on([skull], t.light, { to: mix(t.half, t.dark, 0.35), grad: [...pt(-S * 0.5, -0.9), ...pt(S * 0.8, 0.8)] }); h.pen.shape(skull, w, h.ink)
  if (a > 14) { for (const s of [-1, 1]) on([blob(frame(...pt(s * 0.4, -0.52), a * 0.36, a * 0.38, s * 0.3), [0, -1, 0.8, -0.6, 1, 0, 0.7, 0.8, 0, 1, -0.7, 0.8, -1, 0, -0.8, -0.6], 3)], mix(t.light, s === S ? t.half : h.pale, 0.2), { to: t.base, grad: [...pt(s * 0.4 - S * 0.2, -0.8), ...pt(s * 0.4 + S * 0.2, -0.2)], bulge: 0.6 }); on([blob(f, [S * 0.62, -0.5, S * 0.9, -0.2, S * 0.88, 0.2, S * 0.6, 0.7, S * 0.42, 0.9, S * 0.5, 0.3], 4)], mix(t.half, t.dark, 0.4), { to: t.dark, grad: [...pt(S * 0.45, 0), ...pt(S * 0.95, 0.2)] }) }
  if (m.by.has('mouth') && m.lips && m.lips.smile > 0.06) for (const s of [-1, 1]) { const p = sweep(f, [s * 0.2, 0.74, s * 0.46, 0.7, s * 0.66, 0.5], 5); h.pen.own({ pts: p, press: weigh(p, (k) => 1 - 0.6 * k), width: w * 0.8, color: h.ink, object: h.i, role: 'detail' }) }
  /* tusks, then the trunk between them */
  for (const s of [-1, 1]) tusk(e, h, c, Array.from(sweep(f, [s * 0.5, 0.7, s * 0.66, 1.12, s * 0.84, 1.42, s * 1.02, 1.5], 4)), a * 0.13, w, s === S)
  const mid2 = nose[1] ?? tip, end: [number, number] = [tip[0], Math.max(tip[1], y + a * 1.9)], curl = Math.abs(end[0] - x) > a * 0.35 ? 0 : (S > 0 ? -1 : 1) * a * 0.3
  // a trunk that swings out or up keeps its bend and its tip
  const run = free && (tip[1] < y + a * 1.6 || Math.abs(tip[0] - x) > a * 1.5) ? [x, y - a * 0.1, x, y + a * 0.55, lerp(x, mid2[0], 0.36), lerp(y + a * 0.75, mid2[1], 0.36) + a * 0.22, mid2[0], mid2[1], lerp(mid2[0], tip[0], 0.6), lerp(mid2[1], tip[1], 0.56), tip[0], tip[1]] : [x, y - a * 0.1, x, y + a * 0.55, lerp(x, mid2[0], 0.45), lerp(y + a * 0.7, end[1], 0.42), lerp(mid2[0], end[0], 0.3), lerp(y + a * 0.7, end[1], 0.78), end[0] + curl, end[1] - (curl ? a * 0.04 : 0)]
  proboscis(e, h, run, a * 0.4, a * 0.17, w, hp)
  const eyes = m.eyes.length > 1 && Math.abs(m.eyes[0]!.x - m.eyes[1]!.x) > a * 0.5 ? m.eyes.map((q) => ({ ...q, y: clamp(q.y, y - a * 0.45, y + a * 0.35), x: x + Math.sign(q.x - x || 1) * clamp(Math.abs(q.x - x), a * 0.5, a * 0.72) })) : [-1, 1].map((s) => ({ x: pt(s * 0.6, 0)[0], y: pt(0, -0.02)[1] }))
  eyes.forEach((q, k) => { if (a > 14) on([blob(frame(q.x, q.y, a * 0.24, a * 0.2, 0), [0, -1, 0.8, -0.6, 1, 0.1, 0.6, 0.8, 0, 1, -0.6, 0.8, -1, 0.1, -0.8, -0.6], 3)], mix(t.half, t.dark, 0.45), { to: t.half, grad: [q.x, q.y - a * 0.2, q.x, q.y + a * 0.2], bulge: 0.3 }); gem(e, h, q, clamp(a * 0.085, 1.5, 14), 0.85, k ? 0.14 : -0.14, k ? 1 : -1, mix(e.role('furShade'), e.role('iris'), 0.15), t.base) })
  return [...skull, ...run]
}

/** Its face, the ears spread, the trunk hanging before it; the body behind when there is room. */
function facing(e: Easel, h: Hide, o: SceneObject, T: Tusker, inside: CleanStroke[], c: Skin) {
  const { t, S, im } = h, b = o.box, H = T.head, [l, r] = T.ears, gap = l && r ? r.x - l.x - l.w : 0, x = H ? H.x + H.w / 2 : l && r ? (l.x + l.w + r.x) / 2 : T.mass.x + T.mass.w / 2, a = clamp(H ? H.w * 0.5 : Math.max(gap * 0.56, b.w * 0.2), b.w * 0.15, b.w * 0.27), top = H ? H.y : l && r ? Math.min(l.y, r.y) + Math.min(l.h, r.h) * 0.12 : b.y, y = Math.max(top + a * 1.08, b.y + a), f = frame(x, y, a, a * 1.12, 0), w = clamp(a * 0.05, 1.8, 6.5), tip = T.nose[T.nose.length - 1]!, G = Math.max(tip[1], y + a * 2.1)
  const body = im > 0.35 && G + a * 0.35 < 800 && a > 9, foot = Math.min(796, G + a * 0.35)
  if (body) {
    stand(e, x, foot, a * 4, a * 0.4); const back = e.part(), W = a * 1.62, mass = blob(frame(x, (y - a * 0.7 + foot - a * 0.7) / 2, W, (foot - a * 0.7 - y + a * 0.7) / 2, 0), [0, -1, 0.6, -0.86, 0.96, -0.3, 1, 0.3, 0.84, 0.8, 0.4, 1, 0, 1.02, -0.4, 1, -0.84, 0.8, -1, 0.3, -0.96, -0.3, -0.6, -0.86], 4)
    fur(e, [mass], mix(t.half, t.dark, 0.35), { to: mix(t.dark, t.deep, 0.2), grad: [x - S * W, y - a, x + S * W, foot], part: back, bulge: 0.8, detail: 0.5, flow: { mode: 'angle', at: [Math.PI / 2], force: 0.5 } }); h.pen.shape(mass, w, h.ink)
    for (const s of [-S, S]) {
      const z = frame(x + s * a * 0.92, foot, a * 0.5, a, 0), leg = blob(z, [-0.86, -1.5, 0.86, -1.5, 0.92, -0.8, 0.84, -0.26, 1.0, -0.06, 0.9, 0, -0.9, 0, -1.0, -0.06, -0.84, -0.26, -0.92, -0.8], 4), away = s === S
      fur(e, [leg], mix(t.half, t.dark, away ? 0.7 : 0.4), { to: away ? t.dark : mix(t.half, t.dark, 0.08), grad: [z.x + S * a * 0.15, foot - a * 1.1, z.x - S * a * 0.15, foot - a * 0.1], part: back, bulge: 0.5, detail: 0.55, flow: { mode: 'angle', at: [Math.PI / 2], force: 0.6 } }); h.pen.over(leg); h.pen.line(leg.slice(18, leg.length - 14), w * 0.9, h.ink, false)
      if (a > 16) fur(e, [-0.56, 0, 0.56].map((u) => blob(frame(...at(z, u, -0.07), a * 0.11, a * 0.075, 0), [-1, 0.8, -0.8, -0.6, 0, -1, 0.8, -0.6, 1, 0.8], 3)), away ? mix(c.nail, t.dark, 0.4) : c.nail, { bulge: 0.5, detail: 0.9 })
    }
  }
  const form = gazes(e, h, o, f, inside, c, l ?? null, r ?? null, [x - b.x, b.x + b.w - x], T.nose, f)
  return box([...form, b.x, b.y, b.x + b.w, b.y + b.h])
}

export const elephant = (e: Easel, o: SceneObject, i: number) => ridden(e, o, i, tusker, (q, l) => readTusker(q, l).F)
function tusker(e: Easel, o: SceneObject, i: number) {
  const im = e.scene.imagination, { flesh: list, own } = kin(e, o), fate = lot(e, o), stone = e.role('stone'), dim = e.role('furShade'), grey = mix(stone, dim, im < 0.35 || own ? 0.22 : fate < 0.5 ? 0.16 : fate < 0.8 ? 0.34 : 0.05)
  const h = hideOf(e, o, i, own, grey, mix(dim, e.role('shadow'), 0.62)), { t } = h, ivory = mix(e.role('eyeWhite'), e.role('fur'), 0.12), c: Skin = { inner: mix(t.base, e.role('cheek'), 0.28), ivory, nail: mix(ivory, t.half, 0.45) }
  if (im < 0.12 || !list.length) return asDrawn(e, o, i, h, list)
  const T = readTusker(o, list), look = T.view === 'side' ? gazing(list, o.box) : null, inside = list.filter((s) => s.box.w < o.box.w * 0.3 && s.box.h < o.box.h * 0.3), zone = T.view === 'front' ? facing(e, h, o, T, inside, c) : sideways(e, h, T, c, o, look)
  h.pen.draw(e, i)
  // everything that was drawn within reach of it has become part of it
  const used = new Set<CleanStroke>([...T.mine, ...T.marks, ...(T.view === 'front' ? inside : look ? [look.ring.s, ...look.inside] : [])]), hx = T.head ? T.head.x + T.head.w / 2 : T.view === 'front' ? zone.x + zone.w / 2 : T.F > 0 ? T.mass.x + T.mass.w : T.mass.x
  extras(e, o, h, list, used, box([zone.x, zone.y, zone.x + zone.w, zone.y + zone.h, o.box.x, o.box.y + o.box.h * 0.1, o.box.x + o.box.w, o.box.y + o.box.h]), frame(hx, T.mass.y + o.box.h * 0.16, o.box.w * 0.16, o.box.h * 0.16), [...SMALL, 'trunk', 'tusk'])
}

