/**
 * Things that stand on a table or are carried in a hand: vase, cup (and a glass on a stem), candle, umbrella, guitar.
 *
 * parts (all optional, board units; what is missing is read from the strokes or chosen by the painter):
 *
 *   vase      none: its outline is enough; loops above the rim are flowers, lines that lead to them stems
 *   cup       body     x, y, w, h        without the handle; the bowl of a glass
 *             stem     x, y, x, y        of a glass, from the bowl to the foot
 *   candle    body     x, y, w, h        the wax
 *             flame    x, y, w, h
 *   umbrella  none: dome and handle are told apart by their roles, or by their places
 *   guitar    hole     cx, cy, r
 *
 * roles on strokes, when known: outline, handle, rim, steam, bowl, stem, foot, flame, wick, dome, spot, rib, neck, hole, string.
 */
import { mix } from '../color.ts'
import type { Easel } from '../compose.ts'
import { box, curve, ellipse, path } from '../shapes.ts'
import { Material, type Box, type CleanStroke, type Path as Path_, type RGB, type SceneObject } from '../types.ts'
import { arrive, askew, band, calm, choice, clamp, come, dice, dyeOf, floor, floorShadow, highs, inkOf, lamp, leaf, leaning, lerp, levelled, odd, outside, profile, ramp, rest, reversed, rows, span, spindle, tone, turnedBy, type Ink, type Spindle, walls } from './plain.ts'

/* ---------------------------------------------------------------- on the potter's wheel */

const cx_ = (b: Box) => b.x + b.w / 2, cy_ = (b: Box) => b.y + b.h / 2
const joined = (a: Box, b: Box): Box => { const x = Math.min(a.x, b.x), y = Math.min(a.y, b.y); return { x, y, w: Math.max(a.x + a.w, b.x + b.w) - x, h: Math.max(a.y + a.h, b.y + b.h) - y } }
const shut = (s: CleanStroke) => { const p = s.pts, n = p.length; return s.closed || Math.hypot(p[0]! - p[n - 2]!, p[1]! - p[n - 1]!) < Math.max(s.box.w, s.box.h) * 0.35 }

interface Rim { x: number; y: number; rx: number; ry: number }
const hoop = (r: Rim, k = 1, dy = 0, m = 30) => ellipse(r.x, r.y + dy, r.rx * k, r.ry * k, 0, m)
/** Part of the rim: from angle a to b, 0 is right, a quarter turn is the front. */
const lip = (r: Rim, a: number, b: number, k = 1, m = 18) => { const p: number[] = []; for (let j = 0; j <= m; j++) { const t = lerp(a, b, j / m); p.push(r.x + Math.cos(t) * r.rx * k, r.y + Math.sin(t) * r.ry * k) } return p }

interface Pot { S: Spindle; rim: Rim; /** how round a ring looks from here */ eye: number; body: number[]; foot: number }
/** The turned body between its rim and the ring it stands on. */
function potOf(wall: number[], rim: Rim | null, im: number, eye0 = 0.2): Pot {
  const S = spindle(wall, 0, lerp(1, 0.3, im)), eye = rim ? clamp(rim.ry / Math.max(1, rim.rx), 0.06, 0.42) : eye0 * im, [lx, ly] = S.at(0, -1), [rx, ry] = S.at(0, 1), h = S.half(0) * eye
  const R: Rim = rim ? { x: lerp(rim.x, (lx + rx) / 2, 0.5 * im), y: rim.y, rx: lerp(rim.rx, S.half(0), 0.5 * im), ry: rim.ry } : { x: (lx + rx) / 2, y: (ly + ry) / 2 - h * 0.5, rx: S.half(0), ry: h }
  const left: number[] = [R.x - R.rx, R.y], right: number[] = [R.x + R.rx, R.y]
  for (let k = 1; k <= 22; k++) { const t = k / 22, a = S.at(t, -1), b = S.at(t, 1); if (a[1] > R.y + 2) { left.push(...a); right.push(...b) } }
  const base = S.ring(1, -1, 1, Math.min(0.42, eye * 1.15), 14)
  return { S, rim: R, eye, body: [...left.slice(0, -2), ...base, ...reversed(right.slice(0, -2))], foot: Math.max(...odd(base)) }
}

/** Light on something turned: bright on one side, dark before the far edge, and a breath of the table along it. */
function glaze(e: Easel, i: number, p: Pot, c: RGB, im: number, o: { shine?: number; mat?: typeof Material.object; ground?: RGB; detail?: number } = {}) {
  const { S, body } = p, L = lamp(e), s = -L.side, b = box(path(body)), hoops = { mode: 'angle' as const, at: [0] as [number], force: 0.55 }, mat = o.mat ?? Material.object, W = b.w
  e.fill({ paths: [path(body)], color: tone(e, c, 0.55), color2: tone(e, c, -0.5), grad: [L.side < 0 ? b.x : b.x + W, b.y, L.side < 0 ? b.x + W : b.x, b.y + b.h * 0.25], mat, bulge: 0.55, detail: o.detail ?? 0.5, flow: hoops })
  if (im < 0.05 || W < 12) return
  // each strip begins in the colour the last one ended with
  const sheet = (u0: number, u1: number, t0: number, t1: number) => path(S.band(u0 * s, u1 * s, t0, t1)), own = (u: number) => tone(e, c, lerp(0.55, -0.5, (u + 1) / 2)), lay = (u0: number, u1: number, from: RGB, to: RGB, t0: number, t1: number, bulge = 0.15) => e.fill({ paths: [sheet(u0, u1, t0, t1)], color: come(own(u0), from, im), color2: come(own(u1), to, im), grad: [S.at(0.5, u0 * s)[0], 0, S.at(0.5, u1 * s)[0], 0], mat, bulge, detail: 0.6, flow: hoops })
  lay(0.12, 0.92, own(0.12), tone(e, c, -1), 0.005, 0.99, 0.2)
  if (W > 26) e.fill({ paths: [sheet(0.9, 0.995, 0.06, 0.95)], color: come(c, mix(tone(e, c, -0.4), o.ground ?? floor(e, p.foot + 8), 0.4), im), mat, detail: 0.75, flow: { mode: 'angle', at: [Math.PI / 2], force: 0.7 } })
  const g = (o.shine ?? 1) * im
  if (g > 0.05 && W > 30) {
    const high = tone(e, c, 0.95)
    lay(-0.94, -0.56, own(-0.94), high, 0.03, 0.94); lay(-0.57, -0.12, high, own(-0.12), 0.03, 0.94)
    // the window, bent round the glaze where it swells
    let t = 0.27
    for (let k = 3; k <= 13; k++) if (S.half(k / 20) > S.half(t) * 1.06) t = k / 20
    e.fill({ paths: [path(S.band(-0.66 * s, -0.5 * s, Math.max(0.05, t - 0.13), t + 0.13, 6))], color: come(c, mix(high, e.role('snow'), 0.7), g), mat, detail: 0.9 })
  }
}

/** Where it stands: its shadow, and the dark line where nothing gets under it. */
function stand(e: Easel, shape: ArrayLike<number> | ArrayLike<number>[], x: number, foot: number, w: number, amount = 0.8) {
  floorShadow(e, shape, foot, amount)
  const g = floor(e, foot)
  e.shade({ paths: [ellipse(x + lamp(e).side * -w * 0.05, foot - 1, w * 0.54, clamp(w * 0.075, 2.5, 12), 0, 24)], color: mix(g, e.role('shadow'), 0.62 * amount), mat: Material.shadow, detail: 0.6 })
}

/** Rising warmth: two or three wisps that loosen as they climb. */
function wisps(e: Easel, lines: number[][], w: number, g: number) {
  for (const p0 of lines) {
    const p = p0[1]! > p0[p0.length - 1]! ? p0 : reversed(p0), n = p.length, a = e.behind(p[1]!), z = e.behind(p[n - 1]!), c = e.role('cloud')
    e.fill({ paths: [path(band(curve(p, false, 3), (t) => w * (0.35 + 1.1 * t) * Math.min(1, (1 - t) * 4 + 0.1) * (0.8 + 0.3 * Math.sin(t * 11))))], color: mix(a, c, 0.62 * g), color2: mix(z, c, 0.12 * g), grad: [p[0]!, p[1]!, p[n - 2]!, p[n - 1]!], mat: Material.cloud, bulge: 0.15, detail: 0.7, flow: { mode: 'contour', force: 0.9 } })
  }
}

/* ---------------------------------------------------------------- cup */

interface Mug { wall: number[]; rim: Rim | null; handle: Ink[]; steam: Ink[]; level: number | null; inside: Ink[]; body: Ink[]; used: Set<number>; box: Box }
function readMug(e: Easel, o: SceneObject, open = true): Mug | null {
  const ink = inkOf(e, o), used = new Set<number>(), role = (...r: string[]) => ink.filter(({ s }) => r.includes(s.role ?? ''))
  if (!ink.length) return null
  // the heart of it: tall, wide, shut if possible
  const worth = ({ s }: Ink) => s.box.w * Math.max(s.box.h, s.box.w * 0.1) * (shut(s) ? 1.5 : 1), any = ink.filter(({ s }) => s.role !== 'handle' && s.role !== 'steam').sort((p, q) => worth(q) - worth(p))[0] ?? ink[0]!, named = role('outline', 'bowl').sort((p, q) => worth(q) - worth(p))[0], core = named && worth(named) > 0.6 * worth(any) ? named : any
  let B = core.s.box
  const body = [core], steam = role('steam'), one = (q: Ink): number | null => { if (q.s.closed) return null; const b = q.s.box, [l, h] = rows([q.s.pts], b.y, b.y + b.h, 10), k = [3, 4, 5, 6].filter((k) => h[k]! >= l[k]! && h[k]! - l[k]! < Math.max(b.w, B.w) * 0.3); return k.length > 2 ? k.reduce((t, j) => t + (l[j]! + h[j]!) / 2, 0) / k.length : null }, half = one(core)
  let mate = false
  // sides, rims and floors drawn on their own belong to it when they lie within its width
  for (let round = 0; round < 2; round++) for (const q of ink) {
    const b = q.s.box
    if (body.includes(q) || steam.includes(q) || q.s.role === 'handle') continue
    const within = cx_(b) > B.x - B.w * 0.06 && cx_(b) < B.x + B.w * 1.06
    if (within && b.w > B.w * 0.62 && b.h < B.w * 0.74 && Math.abs(cy_(b) - B.y) < B.h * 0.24 && (shut(q.s) || b.h < B.w * 0.5)) body.push(q) // a rim
    else if (half !== null && b.h > B.h * 0.55 && (one(q) ?? half) !== half && Math.abs(one(q)! - half) > Math.max(B.w, b.w, B.h * 0.4) * 0.35 && Math.abs(one(q)! - half) < B.h * 2.4) { body.push(q); mate = true } // the other side
    else continue
    B = joined(B, b)
  }
  const loops = body.filter((q) => q !== core && q.s.box.w > B.w * 0.55 && q.s.box.h < B.w * 0.74 && cy_(q.s.box) < B.y + B.h * 0.3), sides = body.filter((q) => !loops.includes(q))
  let rim: Rim | null = null
  if (loops.length) { const r = loops.map(({ s }) => s.box).reduce(joined); if (r.h > r.w * 0.05) rim = { x: cx_(r), y: cy_(r), rx: r.w / 2, ry: clamp(r.h / 2, r.w * 0.04, r.w * 0.21) } }
  for (const q of body) used.add(q.k)
  const rest = ink.filter((q) => !body.includes(q)), out = ({ s }: Ink) => cx_(s.box) > B.x + B.w * 0.93 || cx_(s.box) < B.x + B.w * 0.07
  const handle = rest.filter((q) => q.s.role === 'handle' || (q.s.role !== 'steam' && out(q) && cy_(q.s.box) > B.y - B.h * 0.1 && cy_(q.s.box) < B.y + B.h * 1.05 && q.s.box.h > B.h * 0.12 && q.s.box.h < B.h * 1.2))
  steam.push(...rest.filter((q) => !steam.includes(q) && !handle.includes(q) && q.s.box.y + q.s.box.h < B.y + B.h * 0.12 && q.s.box.h > q.s.box.w * 0.8 && !shut(q.s)))
  const across = rest.filter((q) => !handle.includes(q) && !steam.includes(q) && !q.s.closed && q.s.box.w > B.w * 0.6 && q.s.box.h < B.h * 0.3 && cy_(q.s.box) > B.y + B.h * 0.14 && cy_(q.s.box) < B.y + B.h * 0.9)
  for (const q of [...handle, ...steam, ...across]) used.add(q.k)
  // an arc that hangs between the walls near the top is the front of the rim
  const sag = across.find(({ s }) => { const p = s.pts, n = p.length; return cy_(s.box) < B.y + B.h * 0.36 && s.box.y + s.box.h - (p[1]! + p[n - 1]!) / 2 > s.box.w * 0.07 })
  if (sag && !rim) { const low = sag.s.box.y + sag.s.box.h; rim = { x: cx_(sag.s.box), y: (B.y + low) / 2, rx: sag.s.box.w / 2, ry: clamp((low - B.y) / 2, B.w * 0.05, B.w * 0.22) } }
  const top = rim ? Math.min(rim.y, ...sides.map(({ s }) => s.box.y + s.box.h * 0.4)) : B.y, low = Math.max(...sides.map(({ s }) => s.box.y + s.box.h)), lines = (sides.length ? sides : body).map(({ s }): ArrayLike<number> => (s.closed ? [...s.pts, s.pts[0]!, s.pts[1]!] : s.pts)), axis = rim?.x ?? B.x + B.w / 2
  // only one side was drawn: the other is its mirror image
  if (half !== null && !mate && sides.length === 1 && Math.abs(half - axis) > B.w * 0.16) lines.push(Array.from(core.s.pts, (v, k) => (k % 2 ? v : 2 * axis - v)))
  const wall = walls(lines, top, low, 30, open)
  const surface = across.find((q) => q !== sag), level = surface ? cy_(surface.s.box) : null, inside = rest.filter((q) => !used.has(q.k))
  return wall.length ? { wall, rim, handle, steam, level, inside, body, used, box: B } : null
}

export function cup(e: Easel, o: SceneObject, i: number) {
  if (stemmed(e, o)) return goblet(e, o, i)
  const m = readMug(e, o)
  if (!m) return
  const im = arrive(e, 0.05, 0.5), r = dice(e, o), p = potOf(m.wall, m.rim, im, 0.2), { S, rim, body, foot } = p, W = rim.rx * 2, H = Math.max(6, foot - rim.y), L = lamp(e), known = o.strokes.some((k) => e.scene.strokes[k]!.role), line = clamp(W * 0.016, 3, 5.5)
  const c = dyeOf(e, o, m.body.map((q) => q.k), (x, y) => { const q = span(path(body), y); return !!q && x > q[0] && x < q[1] }) ?? (!known && o.tint ? e.tinted(o.tint) : choice(e, ['vase', 'formC', 'sail', 'door', 'formA', 'heart', 'formE'], r(1), o.box.y + o.box.h * 0.2, o.box.y + o.box.h * 0.8)), ink = e.look.contour(c, e.scene.night)
  if (m.level !== null) return tumbler(e, o, i, m, p, im)
  const baseW = S.half(0.97) * 2, dish = arrive(e, 0.45, 0.8) * (m.handle.length && H < W * 1.25 && e.scene.mood === 'still' ? 1 : 0), x0 = S.at(1, 0)[0], china = mix(c, e.role('snow'), 0.3)
  const ears = m.handle.length ? ear(m, S, W) : null
  // a saucer, when it is that sort of cup
  if (dish > 0.03) {
    const q: Rim = { x: x0, y: foot - 1, rx: lerp(baseW * 0.55, Math.max(baseW * 0.95, W * 0.82), dish), ry: 0 }; q.ry = q.rx * clamp(p.eye * 1.2, 0.14, 0.32)
    stand(e, [hoop({ ...q, y: q.y + q.ry * 0.12 })], q.x, q.y + q.ry * 0.72, q.rx * 1.7, 0.8 * dish)
    const g = floor(e, q.y)
    e.fill({ paths: [hoop({ ...q, y: q.y + q.ry * 0.16 })], color: come(g, tone(e, china, -0.75), dish), mat: Material.object, detail: 0.7, flow: { mode: 'angle', at: [0], force: 0.6 } })
    e.fill({ paths: [hoop(q)], color: come(g, tone(e, china, 0.7), dish), color2: come(g, tone(e, china, -0.1), dish), grad: L.side < 0 ? [q.x - q.rx, 0, q.x + q.rx, 0] : [q.x + q.rx, 0, q.x - q.rx, 0], mat: Material.object, bulge: 0.2, detail: 0.65, flow: { mode: 'contour', force: 0.7 } })
    e.fill({ paths: [hoop({ ...q, y: q.y - q.ry * 0.02 }, 0.7)], color: come(g, tone(e, china, -0.35), dish), color2: come(g, tone(e, china, 0.25), dish), grad: [q.x - q.rx * 0.7, 0, q.x + q.rx * 0.7, 0], mat: Material.object, detail: 0.75, flow: { mode: 'contour', force: 0.7 } })
    e.fill({ paths: [ellipse(q.x - L.side * baseW * 0.12, q.y - q.ry * 0.1, baseW * 0.62, q.ry * 0.5, 0, 22)], color: come(g, mix(tone(e, china, -0.9), e.role('shadow'), 0.3), dish), mat: Material.shadow, detail: 0.75 })
    for (const p of outside([...hoop(q, 1, 0, 48), q.x + q.rx, q.y], body)) e.line({ pts: path(p), width: line * 0.85, color: ink, alpha: dish, object: i })
  } else stand(e, ears ? [path(body), path(band(ears.line, ears.w))] : path(body), x0, foot, baseW)
  if (ears) loopHandle(e, i, ears.line, ears.w, c, im, line, body)
  glaze(e, i, p, c, im)
  // a band of another colour below the rim, and one above the foot
  const g = arrive(e, 0.3, 0.7) * ramp(50, 90, W), trim = c === e.role('snow') ? e.role('vase') : mix(e.role(r(5) < 0.5 ? 'snow' : 'sun'), c, 0.12), eyeH = p.eye * 1.1
  if (g > 0.04 && !m.inside.length && r(3) < 0.8) for (const [t0, t1] of (r(4) < 0.5 ? [[0.14, 0.25], [0.3, 0.33]] : [[0.17, 0.2], [0.72, 0.84]]) as [number, number][]) { const strip = [...S.ring(t0, -0.995, 0.995, eyeH), ...reversed(S.ring(t1, -0.995, 0.995, eyeH))]; e.fill({ paths: [path(strip)], color: come(c, tone(e, trim, 0.4), g), color2: come(c, tone(e, trim, -0.85), g), grad: L.side < 0 ? [S.at(0.2, -0.7)[0], 0, S.at(0.2, 1)[0], 0] : [S.at(0.2, 0.7)[0], 0, S.at(0.2, -1)[0], 0], mat: Material.object, detail: 0.8, flow: { mode: 'contour', force: 0.9 } }) }
  mouth(e, i, o, m, p, c, ink, line, im)
  e.line({ pts: path([...S.band(-1, -1, 0, 0.98, 20).slice(0, 42), ...S.ring(1, -0.98, 0.98, Math.min(0.42, p.eye * 1.15), 14), ...reversed(S.band(1, 1, 0, 0.98, 20).slice(0, 42))]), width: line, color: ink, object: i })
  steamOf(e, m, rim, H)
  rest(e, o, i, c, (k, s) => m.used.has(k) || !s.thin)
}

/** What rises from it: theirs, or two wisps of ours. */
function steamOf(e: Easel, m: Mug, rim: Rim, H: number) {
  const g = arrive(e, 0.5, 0.85), w = clamp(rim.rx * 0.2, 6, 26)
  if (m.steam.length) return wisps(e, m.steam.map(({ s }) => Array.from(s.pts)), w, 1)
  if (g < 0.05 || rim.rx < 26 || m.level !== null || m.inside.length > 2) return
  const h = clamp(H * 0.75, 30, 150), f = e.free(rim.x - rim.rx, rim.y - h - 20, rim.x + rim.rx, rim.y - 20) * g
  if (f > 0.05) wisps(e, [-0.3, 0.26].map((u, k) => { const x = rim.x + u * rim.rx, y = rim.y - rim.ry * 0.2, a = h * (k ? 0.8 : 1); return [x, y, x + a * 0.11, y - a * 0.28, x - a * 0.07, y - a * 0.58, x + a * 0.1, y - a] }), w * 0.8, f)
}

/** The opening: lip, inner wall, and what is in it. */
function mouth(e: Easel, i: number, o: SceneObject, m: Mug, p: Pot, c: RGB, ink: RGB, line: number, im: number) {
  const { rim } = p, L = lamp(e), t = clamp(0.075 + 1.6 / rim.rx, 0.05, 0.2), hole = 1 - t
  if (rim.ry < 1.2) return
  e.fill({ paths: [hoop(rim)], color: tone(e, c, 0.95), color2: tone(e, c, 0.2), grad: L.side < 0 ? [rim.x - rim.rx, 0, rim.x + rim.rx, 0] : [rim.x + rim.rx, 0, rim.x - rim.rx, 0], mat: Material.object, detail: 0.8, flow: { mode: 'contour', force: 0.8 } })
  // inside it is dark under the lamp and bright across from it
  e.fill({ paths: [hoop(rim, hole, 0.4)], color: tone(e, c, -1), color2: tone(e, c, 0.1), grad: L.side < 0 ? [rim.x - rim.rx, 0, rim.x + rim.rx * 0.9, 0] : [rim.x + rim.rx, 0, rim.x - rim.rx * 0.9, 0], mat: Material.object, detail: 0.75, flow: { mode: 'contour', force: 0.8 } })
  const g = arrive(e, 0.2, 0.55), drop = m.inside.find(({ s }) => !s.neutral && cy_(s.box) < rim.y + rim.ry * 1.6)
  if ((g > 0.04 || drop) && rim.ry > 4) {
    const w = drop ? e.tinted(drop.s.color) : mix(e.role('trunk'), e.role('shadow'), 0.25), k = hole * 0.88, q: Rim = { x: rim.x, y: rim.y + rim.ry * 0.2, rx: rim.rx * k, ry: rim.ry * k * 0.82 }, f = drop ? 1 : g, back = tone(e, c, -0.5)
    e.fill({ paths: [hoop(q)], color: come(back, tone(e, w, 0.2), f), color2: come(back, tone(e, w, -0.5), f), grad: [0, q.y - q.ry, 0, q.y + q.ry], mat: Material.water, detail: 0.7, flow: { mode: 'contour', force: 0.8 } })
    if (rim.rx > 24) e.fill({ paths: [path([...lip(q, 2.3, 4.0, 0.92, 9), ...reversed(lip(q, 2.45, 3.85, 0.7, 9))].map((v, j) => (L.side < 0 || j % 2 ? v : 2 * q.x - v)))], color: come(back, mix(tone(e, w, 0.8), e.role('snow'), 0.4), f), mat: Material.water, detail: 0.9 })
  }
  e.line({ pts: path([...hoop(rim), rim.x + rim.rx, rim.y]), width: line, color: ink, closed: true, object: i })
  if (rim.rx > 20) e.line({ pts: path([...hoop(rim, hole), rim.x + rim.rx * hole, rim.y]), width: Math.max(2.6, line * 0.6), color: ink, alpha: 0.8 * im, closed: true, object: i })
}

/** The handle as one thick bow whose ends sit in the wall. */
function ear(m: Mug, S: Spindle, W: number): { line: number[]; w: number } {
  const hs = m.handle.slice().sort((p, q) => q.s.box.w * q.s.box.h - p.s.box.w * p.s.box.h), s0 = hs[0]!.s, right = cx_(s0.box) > cx_(m.box), n = 14, B = m.box
  const even = (s: CleanStroke) => { const p = Array.from(s.pts), q = p[1]! <= p[p.length - 1]! ? p : reversed(p), out: number[] = [], run = [0]; for (let k = 2; k < q.length; k += 2) run.push(run[run.length - 1]! + Math.hypot(q[k]! - q[k - 2]!, q[k + 1]! - q[k - 1]!)); const l = run[run.length - 1]! || 1; let j = 0; for (let k = 0; k <= n; k++) { const t = (k / n) * l; while (j < run.length - 2 && run[j + 1]! < t) j++; const f = (t - run[j]!) / (run[j + 1]! - run[j]! || 1); out.push(lerp(q[j * 2]!, q[j * 2 + 2] ?? q[j * 2]!, f), lerp(q[j * 2 + 1]!, q[j * 2 + 3] ?? q[j * 2 + 1]!, f)) } return out }
  const outer = even(s0), second = hs[1] && hs[1].s.box.h > s0.box.h * 0.3 && hs[1].s.box.w > s0.box.w * 0.25 ? even(hs[1].s) : null
  let gap = 0
  if (second) for (let k = 4; k <= n - 4; k++) gap += Math.hypot(outer[k * 2]! - second[k * 2]!, outer[k * 2 + 1]! - second[k * 2 + 1]!) / (n - 7)
  const w = second ? clamp(gap, W * 0.05, W * 0.24) : clamp(W * 0.135, 5, 36), mid = second ? outer.map((v, k) => lerp(v, second[k]!, 0.5)) : outer
  // smooth, then let both ends run into the wall
  let q = mid
  // a hook that never came back is brought home
  { const end = q.length - 2, wall = S.at(clamp((q[end + 1]! - B.y) / Math.max(1, B.h), 0, 1), right ? 1 : -1)[0], away = Math.abs(q[end]! - wall), out = Math.max(...q.filter((_, k) => !(k % 2)).map((x) => Math.abs(x - wall)), 1); if (away > out * 0.45) { const drop = Math.max(B.h * 0.12, (q[end + 1]! - q[1]!) * 0.4), x = q[end]!, y = q[end + 1]!; q = [...q, lerp(x, wall, 0.12), y + drop * 0.55, lerp(x, wall, 0.5), y + drop * 0.95, wall, y + drop] } }
  const last = q.length - 2
  for (let round = 0; round < 3; round++) q = q.map((v, k) => (k < 2 || k >= last ? v : lerp(v, (q[k - 2]! + q[k + 2]!) / 2, 0.5)))
  const y0 = B.y, h = Math.max(1, B.h), side = right ? 1 : -1, snap = (y: number): [number, number] => { const t = clamp((y - y0) / h, 0.06, 0.94), [sx, sy] = S.at(t, side * 0.93); return [sx, (sy + clamp(y, y0 + h * 0.06, y0 + h * 0.96)) / 2] }, a = snap(q[1]!), z = snap(q[last + 1]!)
  if (z[1] - a[1] < h * 0.16) z[1] = Math.min(y0 + h * 0.9, a[1] + h * 0.3)
  q[0] = a[0]; q[1] = a[1]; q[last] = z[0]; q[last + 1] = z[1]
  return { line: Array.from(curve(q, false, 2)), w }
}

function loopHandle(e: Easel, i: number, q: number[], w: number, c: RGB, im: number, line: number, body: number[]) {
  const L = lamp(e), b = box(path(q)), wide = (t: number) => w * (1 + 0.28 * Math.abs(2 * t - 1) ** 3 * im), ink = e.look.contour(c, e.scene.night), edge = band(q, wide), n = q.length / 2
  e.fill({ paths: [path(edge)], color: tone(e, c, 0.25), color2: tone(e, c, -0.7), grad: [b.x, b.y, b.x + b.w * 0.2 * -L.side, b.y + b.h], mat: Material.object, bulge: 0.6, detail: 0.7, flow: { mode: 'contour', force: 0.9 } })
  if (im > 0.05 && w > 7) e.fill({ paths: [path(band(q.map((v, k) => (k % 2 ? v + L.y * w * 0.16 : v + L.x * w * 0.16)), (t) => w * 0.32 * Math.min(1, t * 6, (1 - t) * 6)))], color: come(c, tone(e, c, 0.95), im), color2: come(c, tone(e, c, -0.05), im), grad: [0, b.y, 0, b.y + b.h], mat: Material.object, detail: 0.85, flow: { mode: 'contour', force: 0.95 } })
  for (const side of [edge.slice(0, n * 2), edge.slice(n * 2)]) for (const p of outside(side, body)) e.line({ pts: path(p), width: line * 0.95, color: ink, object: i })
}

/* ---------------------------------------------------------------- glass */

interface Goblet { tilt: number; at: [number, number]; bowl: number[]; stem: [number, number, number, number]; w: number; foot: Rim; level: number | null; used: Set<number>; tint: RGB | null; rim: Rim | null }
/** A bowl, then hardly anything, then something it stands on. */
function stemmed(e: Easel, o: SceneObject): Goblet | null {
  const own = inkOf(e, o), Q = o.parts.stem, plumb = !!Q && Q.length > 3 && Math.abs(Math.atan2(Q[2]! - Q[0]!, Q[3]! - Q[1]!)) < 0.1, lean = plumb ? 0 : leaning(own.map(({ s }) => s.pts)), tilt = Math.abs(lean) < 0.7 ? lean * ramp(0.12, 0.24, Math.abs(lean)) : 0, at0: [number, number] = [cx_(o.box), cy_(o.box)], ink = levelled(own, at0[0], at0[1], tilt), P = tilt ? {} as Record<string, number[]> : o.parts, n = 40, used = new Set<number>()
  if (!ink.length) return null
  const b = ink.map(({ s }) => s.box).reduce(joined)
  if (!ink.length || b.h < b.w * 0.7) return null
  const level = ink.filter(({ s }) => !s.closed && s.role !== 'foot' && s.box.w > b.w * 0.4 && s.box.h < s.box.w * 0.3 && cy_(s.box) > b.y + b.h * 0.05 && cy_(s.box) < b.y + b.h * 0.5), solid = ink.filter((q) => !level.includes(q) || level.length === ink.length), [lo, hi] = rows(solid.map(({ s }) => (s.closed ? [...s.pts, s.pts[0]!, s.pts[1]!] : s.pts)), b.y, b.y + b.h, n), w = Array.from({ length: n }, (_, k) => Math.max(0, hi[k]! - lo[k]!)), at = (k: number) => b.y + (k / n) * b.h
  let peak = 0
  for (let k = 0; k < n * 0.6; k++) if (w[k]! > w[peak]!) peak = k
  let a = peak
  while (a < n && w[a]! > w[peak]! * 0.4) a++
  let z = a, run = a
  // the foot is the widest row near the ground; the stem ends above it, however raggedly the foot was drawn
  let wide = Math.max(a + 2, Math.round(n * 0.75))
  for (let k = wide; k < n; k++) if (w[k]! > w[wide]!) wide = k
  const known = !!P.stem || ink.some(({ s }) => s.role === 'stem'), end = known && wide < n && w[wide]! > w[peak]! * 0.4 ? wide : n
  while (run < end) { if (w[run]! <= w[peak]! * 0.4) z = run; run++ }
  if (!known && (z - a < 5 || a < 6 || a > n * 0.86 || w[peak]! < b.w * 0.3)) return null
  if (!known) { const mid = (k: number) => (lo[k]! + hi[k]!) / 2, m = (a + z) >> 1, thin = w.slice(a, z + 1).sort((p, q) => p - q)[(z - a) >> 1]!; if (Math.abs(mid(m) - mid(peak)) > w[peak]! * (thin < 0.14 * w[peak]! ? 0.45 : 0.24) || (thin > w[peak]! * 0.24 && Math.max(...w.slice(z)) < thin * 1.2)) return null }
  if (P.stem && P.body) { a = clamp(Math.round(((P.stem[1]! - b.y) / b.h) * n), 5, n - 4); z = Math.max(a + 2, Math.min(n - 1, Math.round(((P.stem[3]! - b.y) / b.h) * n) - 1)) }
  const top = b.y, low = at(a), bowlInk = solid.map(({ s }) => (s.closed ? [...s.pts, s.pts[0]!, s.pts[1]!] : s.pts)), bowl = walls(bowlInk, top, low, 26, true)
  if (!bowl.length) return null
  const xa = a < n ? (lo[Math.min(n - 1, a + 1)]! + hi[Math.min(n - 1, a + 1)]!) / 2 : b.x + b.w / 2, xs = Number.isFinite(xa) && Math.abs(xa) < 1e6 ? xa : cx_(b), under = Array.from({ length: n - z }, (_, k) => z + k), feet = under.some((k) => w[k]! > w[peak]! * 0.3) ? under.filter((k) => hi[k]! >= lo[k]!) : [], fx = feet.length ? (Math.min(...feet.map((k) => lo[k]!)) + Math.max(...feet.map((k) => hi[k]!))) / 2 : hi[n - 1]! > -1e8 ? (lo[n - 1]! + hi[n - 1]!) / 2 : xs, fw = Math.max(w[peak]! * 0.32, feet.length ? (Math.max(...feet.map((k) => hi[k]!)) - Math.min(...feet.map((k) => lo[k]!))) / 2 : 0)
  const slack = Math.max(0, ...w.slice(a, z + 1)), stem: [number, number, number, number] = [xs, low, fx, b.y + b.h], ry = clamp(fw * 0.24, 3, 22)
  const loops = solid.filter(({ s }) => shut(s) && s.box.w > w[peak]! * 0.6 && s.box.h < s.box.w * 0.45 && cy_(s.box) < b.y + b.h * 0.2), rim = loops[0] ? { x: cx_(loops[0].s.box), y: cy_(loops[0].s.box), rx: loops[0].s.box.w / 2, ry: loops[0].s.box.h / 2 } : null
  for (const q of ink) used.add(q.k)
  const wine = level.find(({ s }) => !s.neutral), flat = level.filter(({ s }) => cy_(s.box) > b.y + (low - b.y) * 0.12)
  return { tilt, at: at0, bowl, stem, w: clamp(slack || w[peak]! * 0.09, w[peak]! * 0.06, w[peak]! * 0.16), foot: { x: fx, y: b.y + b.h - ry * 0.6, rx: fw, ry }, level: flat[0] ? flat.reduce((s, q) => Math.min(s, cy_(q.s.box)), 1e9) : null, used, tint: wine ? e.tinted(wine.s.color) : null, rim }
}

/** Wine: the light goes through it and gathers on the far side. */
function wine(e: Easel, S: Spindle, eye: number, y: number, w: RGB, g: number, air: (y: number) => RGB) {
  const [, top] = S.at(0, 0), t = clamp((y - top) / S.len, 0.04, 0.96), L = lamp(e), k = 0.93, s = -L.side
  const left: number[] = [], right: number[] = []
  for (let j = 0; j <= 14; j++) { const u = lerp(t, 0.975, j / 14); left.push(...S.at(u, -k)); right.push(...S.at(u, k)) }
  const b = air(y), body = [...left, ...S.ring(0.98, -k, k, eye * 0.8, 8), ...reversed(right)], x0 = S.at(t, -k)[0], x1 = S.at(t, k)[0]
  e.fill({ paths: [path(body)], color: come(b, tone(e, w, -0.75), g), color2: come(b, mix(tone(e, w, 0.5), e.role('sunGlow'), 0.12), g), grad: s > 0 ? [x0, y, x1, y + S.len * (1 - t)] : [x1, y, x0, y + S.len * (1 - t)], mat: Material.water, bulge: 0.3, detail: 0.65, flow: { mode: 'contour', force: 0.6 } })
  const q: Rim = { x: (x0 + x1) / 2, y: S.at(t, 0)[1], rx: (x1 - x0) / 2, ry: Math.max(2, ((x1 - x0) / 2) * eye) }
  e.fill({ paths: [hoop(q)], color: come(b, tone(e, w, -0.1), g), color2: come(b, mix(tone(e, w, 0.8), e.role('snow'), 0.2), g), grad: s > 0 ? [x0, 0, x1, 0] : [x1, 0, x0, 0], mat: Material.water, detail: 0.8, flow: { mode: 'angle', at: [0], force: 0.8 } })
  return q
}

/** A glass on a stem. What is behind it shows through, so its colour is that of the wall with a little light in it. */
function goblet(e0: Easel, o: SceneObject, i: number) {
  const v = stemmed(e0, o)!, e = askew(e0, v.at[0], v.at[1], v.tilt * (1 - 0.4 * arrive(e0, 0.05, 0.5))), im = arrive(e, 0.05, 0.5), p = potOf(v.bowl, v.rim, im, 0.17), { S, rim } = p, L = lamp(e), s = -L.side, W = Math.max(...Array.from({ length: 9 }, (_, k) => S.half(k / 8))) * 2, foot = v.foot, line = clamp(W * 0.014, 2.8, 4.6)
  const pale = mix(e.role('window'), e.role('snow'), 0.72), air = (y: number) => floor(e, y), glass = (y: number, k: number) => mix(air(y), pale, k), ink = e.look.contour(mix(air(rim.y), pale, 0.3), e.scene.night), red = v.tint ?? (o.tint && !o.strokes.some((k) => e.scene.strokes[k]!.role) ? e.tinted(o.tint) : mix(e.role('heart'), e.role('shadow'), 0.25)), fill = v.level !== null ? 1 : arrive(e, 0.2, 0.55), y1 = S.at(1, 0)[1], y0 = rim.y
  const [sx, , fx] = v.stem, sy = y1 - Math.min(6, S.len * 0.04), shaft = [sx, sy, lerp(sx, fx, 0.5), lerp(sy, foot.y, 0.5), fx, foot.y - foot.ry * 0.25], w = v.w * (1 - 0.45 * im)
  floorShadow(e, [path(S.band(-1, 1)), path(band(shaft, w)), hoop(foot)], foot.y + foot.ry * 0.8, 0.45)
  // the wine throws its own colour on the table
  const spill = arrive(e, 0.35, 0.75) * fill, ground = floor(e, foot.y + foot.ry)
  if (spill > 0.04 && W > 34) { const l = foot.y - (y0 + y1) / 2, x = foot.x + clamp(-L.x * L.flat * 0.9, -1.1, 1.1) * l, y = foot.y + foot.ry * 0.9 - l * 0.2; e.shade({ paths: [ellipse(x, y, W * 0.34, W * 0.1, -0.1, 20)], color: mix(ground, mix(red, e.role('sunGlow'), 0.35), 0.62 * spill), color2: mix(ground, red, 0.12 * spill), grad: [x, y, W * 0.05, W * 0.36], radial: true, mat: Material.shadow, detail: 0.7 }) }
  // foot
  e.fill({ paths: [hoop(foot)], color: glass(foot.y, 0.62), color2: glass(foot.y, 0.18), grad: L.side < 0 ? [foot.x - foot.rx, 0, foot.x + foot.rx, 0] : [foot.x + foot.rx, 0, foot.x - foot.rx, 0], mat: Material.object, bulge: 0.2, detail: 0.75, flow: { mode: 'contour', force: 0.8 } })
  if (foot.rx > 14) e.fill({ paths: [hoop(foot, 0.62, -foot.ry * 0.05)], color: glass(foot.y, 0.12), color2: mix(glass(foot.y, 0.4), red, 0.25 * fill), grad: [foot.x - foot.rx * s * 0.6, 0, foot.x + foot.rx * s * 0.6, 0], mat: Material.object, detail: 0.8, flow: { mode: 'contour', force: 0.8 } })
  e.line({ pts: path([...hoop(foot), foot.x + foot.rx, foot.y]), width: line, color: ink, closed: true, object: i })
  // stem: wider where it leaves the bowl and where it meets the foot
  const wide = (t: number) => w * (0.75 + 1.1 * Math.abs(2 * t - 1) ** 4)
  e.fill({ paths: [path(band(shaft, wide))], color: glass((sy + foot.y) / 2, 0.75), color2: glass((sy + foot.y) / 2, 0.15), grad: L.side < 0 ? [sx - w, 0, sx + w, 0] : [sx + w, 0, sx - w, 0], mat: Material.object, bulge: 0.4, detail: 0.85, flow: { mode: 'angle', at: [Math.PI / 2], force: 0.8 } })
  const rails = band(shaft, wide), half = rails.length / 2
  e.line({ pts: path(rails.slice(0, half)), width: Math.max(2.6, line * 0.85), color: ink, object: i }); e.line({ pts: path(rails.slice(half)), width: Math.max(2.6, line * 0.85), color: ink, object: i })
  // bowl
  const far = L.side < 0 ? 1 : -1, bx = (u: number) => S.at(0.4, u)[0]
  e.fill({ paths: [path(p.body)], color: glass((y0 + y1) / 2, 0.42), color2: glass((y0 + y1) / 2, 0.12), grad: [bx(-far), y0, bx(far * 0.5), y1], mat: Material.object, bulge: 0.25, detail: 0.6, flow: { mode: 'contour', force: 0.5 } })
  if (rim.ry > 1.5) e.fill({ paths: [hoop(rim, 0.96)], color: glass(rim.y, 0.08), color2: glass(rim.y, 0.4), grad: [rim.x - rim.rx * far, 0, rim.x + rim.rx * far, 0], mat: Material.object, detail: 0.75, flow: { mode: 'contour', force: 0.7 } })
  if (fill > 0.03 && S.len > 14) wine(e, S, Math.max(0.05, p.eye), v.level ?? lerp(y0, y1, 0.42), red, fill, (y) => glass(y, 0.25))
  if (W > 26) {
    const g = 0.4 + 0.6 * im, high = mix(glass((y0 + y1) / 2, 0.7), e.role('snow'), 0.7)
    e.fill({ paths: [path(S.band(-0.8 * far, -0.62 * far, 0.12, 0.72, 10)), path(S.band(-0.5 * far, -0.42 * far, 0.16, 0.36, 5))], color: come(glass(y0, 0.3), high, g), color2: come(glass(y0, 0.3), mix(high, red, 0.25 * fill), g), grad: [0, y0, 0, y1], mat: Material.object, detail: 0.9, flow: { mode: 'angle', at: [Math.PI / 2], force: 0.8 } })
    e.fill({ paths: [path(S.band(0.8 * far, 0.92 * far, 0.35, 0.86, 8))], color: come(glass(y0, 0.2), mix(mix(red, e.role('sunGlow'), 0.4), high, 1 - 0.7 * fill), g), mat: Material.object, detail: 0.9, flow: { mode: 'angle', at: [Math.PI / 2], force: 0.8 } })
  }
  const side = (u: number) => { const q: number[] = []; for (let k = 0; k <= 18; k++) q.push(...S.at(k / 18, u)); q[0] = rim.x + u * rim.rx; q[1] = rim.y; return q }
  e.line({ pts: path([...side(-1), ...reversed(side(1))]), width: line, color: ink, object: i })
  if (rim.ry > 1.5) e.line({ pts: path([...hoop(rim), rim.x + rim.rx, rim.y]), width: line * 0.85, color: ink, closed: true, object: i })
  rest(e0, o, i, red, (k, s) => v.used.has(k) || !s.thin)
}

/** A tumbler: straight glass, filled as high as they drew the line. */
function tumbler(e: Easel, o: SceneObject, i: number, m: Mug, p: Pot, im: number) {
  const { S, rim, foot } = p, L = lamp(e), far = L.side < 0 ? 1 : -1, W = rim.rx * 2, line = clamp(W * 0.015, 2.8, 5), pale = mix(e.role('window'), e.role('snow'), 0.72), glass = (y: number, k: number) => mix(floor(e, y), pale, k), y0 = rim.y, y1 = foot, ink = e.look.contour(mix(floor(e, y0), pale, 0.3), e.scene.night), own = m.inside.find(({ s }) => !s.neutral) ?? m.body.find(({ s }) => !s.neutral), drink = own ? e.tinted(own.s.color) : mix(e.role('water'), e.role('waterLight'), 0.35)
  stand(e, path(p.body), S.at(1, 0)[0], foot, S.half(0.97) * 2, 0.55)
  if (m.handle.length) { const h = ear(m, S, W); loopHandle(e, i, h.line, h.w, glass((y0 + y1) / 2, 0.45), im, line, p.body) }
  e.fill({ paths: [path(p.body)], color: glass((y0 + y1) / 2, 0.5), color2: glass((y0 + y1) / 2, 0.12), grad: [S.at(0.5, -far)[0], y0, S.at(0.5, far * 0.6)[0], y1], mat: Material.object, bulge: 0.25, detail: 0.6, flow: { mode: 'contour', force: 0.5 } })
  if (rim.ry > 1.5) e.fill({ paths: [hoop(rim, 0.96)], color: glass(y0, 0.08), color2: glass(y0, 0.42), grad: [rim.x - rim.rx * far, 0, rim.x + rim.rx * far, 0], mat: Material.object, detail: 0.75, flow: { mode: 'contour', force: 0.7 } })
  wine(e, S, Math.max(0.05, p.eye), m.level!, drink, 1, (y) => glass(y, 0.25))
  if (W > 26) e.fill({ paths: [path(S.band(-0.82 * far, -0.64 * far, 0.08, 0.86, 10)), path(S.band(0.74 * far, 0.82 * far, 0.3, 0.9, 8))], color: mix(glass(y0, 0.8), e.role('snow'), 0.6), color2: mix(glass(y0, 0.6), drink, 0.35), grad: [0, y0, 0, y1], mat: Material.object, detail: 0.9, flow: { mode: 'angle', at: [Math.PI / 2], force: 0.8 } })
  e.line({ pts: path([...S.band(-1, -1, 0, 0.98, 20).slice(0, 42), ...S.ring(1, -0.98, 0.98, Math.min(0.42, p.eye * 1.15), 14), ...reversed(S.band(1, 1, 0, 0.98, 20).slice(0, 42))]), width: line, color: ink, object: i })
  if (rim.ry > 1.5) e.line({ pts: path([...hoop(rim), rim.x + rim.rx, rim.y]), width: line * 0.85, color: ink, closed: true, object: i })
  rest(e, o, i, drink, (k, s) => m.used.has(k) || !s.thin)
}

/* ---------------------------------------------------------------- vase */

interface Head { x: number; y: number; r: number; c: RGB | null; stem: number[] | null }
export function vase(e: Easel, o: SceneObject, i: number) {
  const m = readMug(e, o, false)
  if (!m) return
  const im = arrive(e, 0.05, 0.5), r = dice(e, o), p = potOf(m.wall, m.rim, im, 0.2), { S, rim, body, foot } = p, W = box(path(body)).w, H = Math.max(6, foot - rim.y), L = lamp(e), known = o.strokes.some((k) => e.scene.strokes[k]!.role), line = clamp(W * 0.016, 3, 5.5)
  /* what stands in it: loops are blossoms, lines that lead up out of it their stems */
  const above = [...m.steam, ...m.inside].filter(({ s }) => cy_(s.box) < rim.y + H * 0.06 || (!shut(s) && s.box.h > s.box.w * 0.8 && s.box.y < rim.y - H * 0.14)), flowers = above.filter(({ s }) => shut(s) && s.box.w > W * 0.05), stems = above.filter((q) => !flowers.includes(q)), heads: Head[] = [], used = new Set(m.used)
  for (const { k, s } of flowers) { const x = cx_(s.box), y = cy_(s.box), q = (s.box.w + s.box.h) / 4; used.add(k); const near = heads.find((h) => Math.hypot(h.x - x, h.y - y) < Math.max(h.r, q) * 1.15); if (near) { if (q > near.r) { near.x = x; near.y = y; near.r = q } near.c ??= s.neutral ? null : e.tinted(s.color) } else heads.push({ x, y, r: q, c: s.neutral ? null : e.tinted(s.color), stem: null }) }
  const loose: number[][] = []
  for (const { k, s } of stems) {
    const a = Array.from(s.pts), up = a[1]! < a[a.length - 1]! ? reversed(a) : a, x = up[up.length - 2]!, y = up[up.length - 1]!, h = heads.filter((q) => !q.stem).sort((q, z) => Math.hypot(q.x - x, q.y - y) - Math.hypot(z.x - x, z.y - y))[0]
    used.add(k)
    if (h && Math.hypot(h.x - x, h.y - y) < h.r * 2.4 + W * 0.12) h.stem = up; else if (s.box.h > H * 0.12) loose.push(up)
  }
  const c = dyeOf(e, o, m.body.map((q) => q.k), (x, y) => { const q = span(path(body), y); return !!q && x > q[0] && x < q[1] }) ?? (!known && !above.length && o.tint ? e.tinted(o.tint) : choice(e, ['vase', 'formE', 'formC', 'sail', 'door', 'heart'], r(1), o.box.y + o.box.h * 0.4, o.box.y + o.box.h * 0.8)), ink = e.look.contour(c, e.scene.night)
  const ears = m.handle.length ? ear(m, S, W) : null, x0 = S.at(1, 0)[0]
  stand(e, ears ? [path(body), path(band(ears.line, ears.w))] : path(body), x0, foot, S.half(0.97) * 2)
  if (ears) loopHandle(e, i, ears.line, ears.w, c, im, line, body)
  glaze(e, i, p, c, im)
  /* the potter's ornament */
  const g = arrive(e, 0.28, 0.7) * ramp(46, 90, W), pale = mix(c, e.role('snow'), 0.68), eye = p.eye * 1.1, way = Math.floor(r(3) * 3), across = (a: number, b: number): [number, number, number, number] => (L.side < 0 ? [S.at(0.5, a)[0], 0, S.at(0.5, b)[0], 0] : [S.at(0.5, -a)[0], 0, S.at(0.5, -b)[0], 0])
  if (g > 0.04 && way === 0) {
    // dipped: the light glaze ran down in tongues
    const edge: number[] = [], n = 26, t0 = 0.36 + 0.12 * r(6)
    for (let k = 0; k <= n; k++) { const u = lerp(0.995, -0.995, k / n), run = 0.05 * Math.sin(u * 9 + r(7) * 6) + 0.035 * Math.sin(u * 17 + r(8) * 6); edge.push(...S.at(clamp(t0 + run + (S.half(t0) * eye * (Math.sqrt(1 - u * u) - 0.5)) / S.len, 0.08, 0.8), u)) }
    const [l, z] = [S.band(-0.995, -0.995, 0, t0, 10).slice(0, 22), S.band(0.995, 0.995, 0, t0, 10).slice(0, 22)]
    e.fill({ paths: [path([...l.slice(0, 20), ...reversed(edge), ...reversed(z.slice(0, 20))])], color: come(c, tone(e, pale, 0.5), g), color2: come(c, tone(e, pale, -0.9), g), grad: across(-0.6, 1), mat: Material.object, bulge: 0.25, detail: 0.65, flow: { mode: 'angle', at: [Math.PI / 2], force: 0.6 } })
  } else if (g > 0.04) for (const [a, b, light] of (way === 1 ? [[0.3, 0.335, 1], [0.37, 0.53, 0], [0.565, 0.6, 1]] : [[0.16, 0.2, 1], [0.76, 0.86, 1]]) as [number, number, number][]) { const strip = [...S.ring(a, -0.995, 0.995, eye), ...reversed(S.ring(b, -0.995, 0.995, eye))], col = light ? pale : mix(c, e.role('sun'), 0.55); e.fill({ paths: [path(strip)], color: come(c, tone(e, col, 0.4), g), color2: come(c, tone(e, col, -0.9), g), grad: across(-0.6, 1), mat: Material.object, detail: 0.8, flow: { mode: 'contour', force: 0.9 } }) }
  /* the opening */
  if (rim.ry > 1.2) {
    const hole = 1 - clamp(0.08 + 1.6 / rim.rx, 0.06, 0.24)
    e.fill({ paths: [hoop(rim)], color: tone(e, c, 0.95), color2: tone(e, c, 0.1), grad: L.side < 0 ? [rim.x - rim.rx, 0, rim.x + rim.rx, 0] : [rim.x + rim.rx, 0, rim.x - rim.rx, 0], mat: Material.object, detail: 0.8, flow: { mode: 'contour', force: 0.8 } })
    e.fill({ paths: [hoop(rim, hole, 0.4)], color: tone(e, mix(c, e.role('shadow'), 0.55), -0.9), color2: tone(e, c, -0.6), grad: L.side < 0 ? [rim.x - rim.rx, 0, rim.x + rim.rx * 0.9, 0] : [rim.x + rim.rx, 0, rim.x - rim.rx * 0.9, 0], mat: Material.object, detail: 0.75, flow: { mode: 'contour', force: 0.8 } })
  }
  bouquet(e, i, rim, W, H, heads, loose, r)
  e.line({ pts: path([...S.band(-1, -1, 0, 0.98, 20).slice(0, 42), ...S.ring(1, -0.98, 0.98, Math.min(0.42, p.eye * 1.15), 14), ...reversed(S.band(1, 1, 0, 0.98, 20).slice(0, 42))]), width: line, color: ink, object: i })
  // the back of the rim is hidden where something stands in front of it, the front never is
  if (rim.ry > 1.2) { e.line({ pts: path(lip(rim, 0, Math.PI)), width: line, color: ink, object: i }); if (!heads.length && !loose.length) e.line({ pts: path(lip(rim, Math.PI, Math.PI * 2)), width: line * 0.85, color: ink, object: i }) }
  rest(e, o, i, c, (k, s) => used.has(k) || !s.thin)
}

/** Flowers as they drew them; into an empty vase the painter puts his own, when there is room for them. */
function bouquet(e: Easel, i: number, rim: Rim, W: number, H: number, heads: Head[], loose: number[][], r: (k: number) => number) {
  let g = 1
  const mouth_: [number, number] = [rim.x, rim.y + rim.ry * 0.35]
  if (!heads.length && !loose.length) {
    const h = clamp(Math.max(H * 0.85, W), 60, 300), y = rim.y - h * 1.25
    g = arrive(e, 0.55, 0.9) * (e.scene.mood === 'still' && rim.rx > 9 && W > 34 ? 1 : 0) * e.free(rim.x - h * 0.75, Math.max(0, y), rim.x + h * 0.75, rim.y - 8, 40)
    if (g < 0.06 || y < -h * 0.3) return
    // somebody already put a flower or a line in it
    if (e.scene.objects.some((q, k) => k !== i && q.box.y < rim.y && q.box.y + q.box.h > rim.y - h * 0.6 && q.box.x < rim.x + rim.rx * 1.6 && q.box.x + q.box.w > rim.x - rim.rx * 1.6)) return
    const n = W > 90 ? 5 : 3
    for (let k = 0; k < n; k++) { const u = n > 1 ? (k / (n - 1)) * 2 - 1 : 0, a = u * 0.62 + (r(100 + k) - 0.5) * 0.16, l = h * (0.98 - 0.26 * Math.abs(u) + 0.2 * (r(110 + k) - 0.5)); heads.push({ x: rim.x + Math.sin(a) * l, y: rim.y - Math.cos(a) * l, r: h * (0.135 + 0.03 * r(120 + k)), c: null, stem: null }) }
  }
  const green = e.role('stem'), im = arrive(e, 0.05, 0.5), leaves: Path_[] = [], dark: Path_[] = [], lines = [...heads.map((h) => h.stem), ...loose].map((s, k) => {
    // a stem of theirs is cut where it meets the rim; ours bends out of the neck
    if (s) { const p: number[] = []; for (let j = 0; j < s.length; j += 2) if (s[j + 1]! < mouth_[1]) p.push(s[j]!, s[j + 1]!); if (p.length >= 4) return p }
    const h = heads[k]
    return h ? Array.from(curve([rim.x + (h.x - rim.x) * 0.12, mouth_[1], lerp(rim.x, h.x, 0.42), lerp(rim.y, h.y, 0.5), h.x, h.y + h.r * 0.4], false, 5)) : null
  })
  const w = clamp(W * 0.032, 3.2, 9)
  for (const [k, p] of lines.entries()) {
    if (!p || p.length < 4) continue
    const n = p.length / 2, x = (t: number) => { const f = t * (n - 1), j = Math.min(n - 2, Math.floor(f)); return [lerp(p[j * 2]!, p[j * 2 + 2]!, f - j), lerp(p[j * 2 + 1]!, p[j * 2 + 3]!, f - j), Math.atan2(p[j * 2 + 3]! - p[j * 2 + 1]!, p[j * 2 + 2]! - p[j * 2]!)] as const }, l = Math.hypot(p[n * 2 - 2]! - p[0]!, p[n * 2 - 1]! - p[1]!)
    e.fill({ paths: [path(band(p, w * lerp(0.7, 1, im)))], color: come(e.behind(p[1]!), tone(e, green, 0.35), g), color2: come(e.behind(p[1]!), tone(e, green, -0.45), g), grad: [p[0]! - w, 0, p[0]! + w, 0], mat: Material.foliage, detail: 0.85, flow: { mode: 'contour', force: 0.95 } })
    const grow = arrive(e, 0.25, 0.6) * g
    if (grow > 0.05 && l > 40) for (let j = 0; j < 3; j++) { const [px, py, a] = x(0.3 + 0.2 * j + 0.08 * r(130 + k * 5 + j)), s = (j + k) % 2 ? 1 : -1, q = clamp(l * 0.24, 12, 58) * grow * (0.8 + 0.4 * r(150 + k * 5 + j)); (j % 2 ? dark : leaves).push(leaf(px, py, a + s * 0.85, q, q * 0.42)) }
    // a stem without a flower ends in a bud
    if (k >= heads.length && grow > 0.05) { const [px, py, a] = x(1); leaves.push(leaf(px, py, a, w * 4.4 * grow, w * 2.4 * grow)) }
  }
  const air = e.behind(rim.y - H * 0.3)
  if (dark.length) e.fill({ paths: dark, color: come(air, tone(e, e.role('foliageDark'), 0.2), g), mat: Material.foliage, bulge: 0.2, detail: 0.85 })
  if (leaves.length) e.fill({ paths: leaves, color: come(air, tone(e, e.role('foliage'), 0.45), g), mat: Material.foliage, bulge: 0.2, detail: 0.85 })
  const kinds = [e.role('petal'), e.role('petalAlt'), mix(e.role('heart'), e.role('snow'), 0.25)]
  for (const [k, h] of heads.slice(0, 7).entries()) {
    const c = h.c ?? kinds[Math.floor(r(170 + k) * 3)]!, n = 8 + Math.floor(r(180 + k) * 4), t0 = r(190 + k) * 3, q = h.r * lerp(0.92, 1.1, im), petals = (m: number, l: number, wd: number, off: number) => Array.from({ length: m }, (_, j) => { const a = t0 + off + (j / m) * Math.PI * 2, z = 0.88 + 0.22 * r(200 + k * 13 + j); return leaf(h.x + Math.cos(a) * q * 0.12, h.y + Math.sin(a) * q * 0.12, a, q * l * z, q * wd) })
    e.fill({ paths: petals(n, 1, 0.62, 0), color: come(e.behind(h.y), tone(e, c, -0.35), g), color2: come(e.behind(h.y), tone(e, c, 0.35), g), grad: [h.x, h.y, 0, q], radial: true, mat: Material.object, bulge: 0.25, detail: 0.85, flow: { mode: 'rays', at: [h.x, h.y], force: 0.9 } })
    if (q > 9) e.fill({ paths: petals(n, 0.72, 0.46, Math.PI / n), color: come(e.behind(h.y), tone(e, c, 0.2), g), color2: come(e.behind(h.y), tone(e, c, 0.85), g), grad: [h.x, h.y, 0, q * 0.8], radial: true, mat: Material.object, bulge: 0.2, detail: 0.9, flow: { mode: 'rays', at: [h.x, h.y], force: 0.9 } })
    const mid = mix(e.role('pollen'), e.role('trunk'), 0.35)
    e.fill({ paths: [ellipse(h.x, h.y, q * 0.3, q * 0.28, 0, 16)], color: come(e.behind(h.y), tone(e, mid, 0.5), g), color2: come(e.behind(h.y), tone(e, mid, -0.6), g), grad: [h.x - q * 0.2, h.y - q * 0.2, h.x + q * 0.25, h.y + q * 0.25], mat: Material.object, bulge: 0.7, detail: 0.95 })
  }
}

/* ---------------------------------------------------------------- candle */

interface Taper { tilt: number; at: [number, number]; wall: number[]; w: number; dish: Ink[]; dishBox: Box | null; flame: Box | null; tip: [number, number]; flameInk: Ink[]; body: Ink[]; used: Set<number> }
function readCandle(e: Easel, o: SceneObject): Taper | null {
  const own = inkOf(e, o), at: [number, number] = [cx_(o.box), cy_(o.box)], used = new Set<number>()
  if (!own.length) return null
  const b0 = own.map(({ s }) => s.box).reduce(joined), waxy = (all: Ink[], b: Box) => all.filter(({ s }) => s.role !== 'flame' && s.role !== 'wick' && s.box.y + s.box.h > b.y + b.h * 0.62 && s.box.h > b.h * 0.26)
  // the wax alone says how it leans, the flame goes where it likes
  const lean = leaning(waxy(own, b0).map(({ s }) => s.pts)), wax = waxy(own, b0).map(({ s }) => s.box), slim = wax.length ? wax.reduce(joined) : b0, tilt = Math.abs(lean) < 0.6 && slim.h > slim.w * 1.7 ? lean * ramp(0.1, 0.2, Math.abs(lean)) : 0, ink = levelled(own, at[0], at[1], tilt), b = ink.map(({ s }) => s.box).reduce(joined), low = ({ s }: Ink) => s.box.y + s.box.h > b.y + b.h * 0.62, tall = waxy(ink, b)
  let body = tall.length ? tall : ink.filter(low)
  if (!body.length) body = ink
  const wide = body.map(({ s }) => s.box.w).sort((p, q) => q - p), dish = ink.filter((q) => !body.includes(q) && low(q) && q.s.box.w > wide[0]! * 1.05 && q.s.box.h < q.s.box.w * 0.75)
  const B = body.map(({ s }) => s.box).reduce(joined), lines = body.map(({ s }) => (s.closed ? [...s.pts, s.pts[0]!, s.pts[1]!] : s.pts)), n = 28, [lo, hi] = rows(lines, B.y, B.y + B.h, n), w = Array.from({ length: n }, (_, k) => hi[k]! - lo[k]!), mid = w.slice(4, 18).filter((v) => v > 1).sort((p, q) => p - q), W = mid[mid.length >> 1] ?? B.w
  // where it suddenly spreads at the bottom, they drew the candle and its dish in one go
  let end = n
  for (let k = n - 1; k > n * 0.55; k--) if (w[k]! > W * 1.45) end = k
  const ye = B.y + (end / n) * B.h, y1 = end < n ? lerp(ye, B.y + B.h, 0.6) : ye, flare = end < n ? { x: Math.min(...lo.slice(end)), y: ye, w: Math.max(...hi.slice(end)) - Math.min(...lo.slice(end)), h: B.y + B.h - ye } : null
  // the wax is a cylinder: its walls run on through whatever sticks out
  const lx = Array.from(lo).slice(3, Math.max(8, end - 1)).filter((v) => v < 1e8).sort((p, q) => p - q), rx = Array.from(hi).slice(3, Math.max(8, end - 1)).filter((v) => v > -1e8).sort((p, q) => p - q), l0 = lx[lx.length >> 1] ?? B.x, r0 = Math.max(l0 + 5, rx[rx.length >> 1] ?? B.x + B.w), left: number[] = [], right: number[] = [], give = Math.max(3, W * 0.14)
  for (let k = 0; k <= 12; k++) { const y = lerp(B.y, y1, k / 12), j = clamp(Math.floor((k / 12) * end), 0, end - 1), a = lo[j]! < 1e8 ? clamp(lo[j]!, l0 - give, l0 + give) : l0, z = hi[j]! > -1e8 ? clamp(hi[j]!, r0 - give, r0 + give) : r0; left.push(a, y); right.push(z, y) }
  // what burns: anything of some size above the wax, sparks left out
  const over = ink.filter((q) => !body.includes(q) && !dish.includes(q)), burning = over.filter(({ s }) => (s.role === 'flame' || cy_(s.box) < B.y + B.h * 0.06) && s.role !== 'wick' && s.box.h > b.h * 0.05 && s.box.w > W * 0.1 && cx_(s.box) > l0 - W * 1.6 && cx_(s.box) < r0 + W * 1.6), flame = burning.length ? burning.map(({ s }) => s.box).reduce(joined) : null
  let tip: [number, number] = [(l0 + r0) / 2, B.y - W]
  if (flame) { let y = 1e9; for (const { s } of burning) for (let k = 0; k < s.pts.length; k += 2) if (s.pts[k + 1]! < y) { y = s.pts[k + 1]!; tip = [s.pts[k]!, y] } }
  for (const q of [...body, ...dish, ...burning]) used.add(q.k)
  for (const q of over) if (cx_(q.s.box) > l0 - W && cx_(q.s.box) < r0 + W && q.s.box.y < B.y + W * 0.5 && q.s.box.h < b.h * 0.35 && q.s.box.w < W * 1.5) used.add(q.k)
  return { tilt, at, wall: [...left, ...reversed(right)], w: r0 - l0, dish, dishBox: dish.length ? dish.map(({ s }) => s.box).reduce(joined) : flare, flame, tip, flameInk: burning, body, used }
}

/** A drop of fire: round below, drawn out to a tip that leans. */
const tongue = (x: number, y: number, w: number, tx: number, ty: number) => { const h = y - ty; return curve([x, y, x - w * 0.36, y - h * 0.1, x - w * 0.5, y - h * 0.32, lerp(x - w * 0.34, tx, 0.35), y - h * 0.62, tx, ty, lerp(x + w * 0.36, tx, 0.3), y - h * 0.58, x + w * 0.5, y - h * 0.3, x + w * 0.35, y - h * 0.08], true, 4) }

export function candle(e0: Easel, o: SceneObject, i: number) {
  const v = readCandle(e0, o)
  if (!v) return
  const im = arrive(e0, 0.05, 0.5), e = askew(e0, v.at[0], v.at[1], v.tilt * (1 - 0.3 * im)), r = dice(e, o), p = potOf(v.wall, null, im, 0.26), { S, rim, body, foot } = p, W = rim.rx * 2, H = Math.max(6, foot - rim.y), L = lamp(e), known = o.strokes.some((k) => e.scene.strokes[k]!.role), line = clamp(W * 0.035, 2.8, 5), night = e.scene.night
  const c = dyeOf(e, o, v.body.map((q) => q.k), (x, y) => { const q = span(path(body), y); return !!q && x > q[0] && x < q[1] }) ?? (!known && o.tint ? e.tinted(o.tint) : mix(e.role('snow'), e.role('sunGlow'), 0.2)), ink = e.look.contour(c, night), hot = v.flameInk.find(({ s }) => !s.neutral), fire = hot ? mix(e.tinted(hot.s.color), e.role('sun'), 0.25) : mix(e.role('sun'), e.role('heart'), 0.28), warm = e.role('sunGlow'), x0 = S.at(1, 0)[0], power = 0.45 + 0.55 * night
  /* its light in the room */
  const fx = rim.x + (v.flame ? clamp(cx_(v.flame) - rim.x, -W * 0.4, W * 0.4) : 0), fh = v.flame ? Math.max(v.flame.h, W * 0.35) : clamp(W * 1.15, 14, 90), fw = v.flame ? lerp(clamp(v.flame.w, fh * 0.3, fh * 0.95), clamp(v.flame.w, fh * 0.34, fh * 0.56), im) : fh * 0.46, top = v.flame ? Math.min(v.tip[1], rim.y - W * 0.3) : rim.y - fh - W * 0.16, fy = v.flame ? Math.min(v.flame.y + v.flame.h, rim.y - W * 0.02) : rim.y - W * 0.12, tx = v.flame ? v.tip[0] : fx + W * 0.06 * (r(3) - 0.5), lit = v.flame ? 1 : arrive(e, 0.05, 0.35)
  const halo = lit * night * arrive(e, 0.1, 0.5) * (e.scene.mood === 'abstract' ? 0 : 1), my = (fy + top) / 2, R = Math.max(fh, 26), wall = turnedBy([fx, my], v.at[0], v.at[1], v.tilt), edge = e.scene.mood === 'still' || e.scene.mood === 'portrait' ? e.ground.at(wall[0]!) - 2 : 1e9
  if (halo > 0.04 && wall[1]! < edge) for (const [k, a] of [[3.8, 0.2], [2.4, 0.3], [1.5, 0.4]] as const) { const p = ellipse(wall[0]!, wall[1]!, R * k, R * k * 0.96, 0, 36), air = e.behind(wall[1]!); for (let j = 1; j < p.length; j += 2) p[j] = Math.min(p[j]!, edge); e0.fill({ paths: [p], color: mix(air, warm, a * halo), color2: mix(air, warm, k > 3 ? 0.03 * halo : a * 0.55 * halo), grad: [wall[0]!, wall[1]!, R * k * 0.3, R * k], radial: true, mat: Material.backdrop, detail: 0.35, flow: { mode: 'swirl', at: [wall[0]!, wall[1]!], force: 0.6 } }) }

  /* what it stands on */
  const d = v.dishBox, plate = d ? 1 : arrive(e, 0.35, 0.7), brass = v.dish.find(({ s }) => !s.neutral) ? e.tinted(v.dish.find(({ s }) => !s.neutral)!.s.color) : mix(e.role('metal'), e.role('sun'), 0.62)
  if (plate > 0.03) {
    const q: Rim = d ? { x: cx_(d), y: Math.max(foot - W * 0.06, d.y + d.h * 0.45), rx: d.w / 2, ry: 0 } : { x: x0, y: foot - W * 0.04, rx: W * lerp(0.6, 1.25, plate), ry: 0 }
    q.ry = clamp(q.rx * 0.24, 3, 40)
    const g = floor(e, q.y), deep = q.ry * 0.34
    stand(e, [hoop({ ...q, y: q.y + deep })], q.x, q.y + deep + q.ry * 0.8, q.rx * 1.8, 0.8 * plate)
    // a ring to carry it by
    if (!d || d.w < W * 3) { const s = L.side, hx = q.x + s * q.rx * 1.12, hr = q.rx * 0.26; if (plate > 0.4 && hr > 4) { const ring = ellipse(hx, q.y + deep * 0.4, hr, hr * 0.8, 0, 20), pts = path([...ring, ring[0]!, ring[1]!]), t = clamp(q.rx * 0.085, 3, 8); e.line({ pts, width: t + 3, color: ink, alpha: plate, closed: true, object: i }); e.line({ pts, width: t, color: come(g, tone(e, brass, 0.35), plate), closed: true, role: 'accent', object: i }) } }
    e.fill({ paths: [hoop({ ...q, y: q.y + deep })], color: come(g, tone(e, brass, -0.8), plate), mat: Material.object, detail: 0.75, flow: { mode: 'angle', at: [0], force: 0.7 } })
    e.fill({ paths: [hoop(q)], color: come(g, tone(e, brass, 0.75), plate), color2: come(g, tone(e, brass, -0.35), plate), grad: L.side < 0 ? [q.x - q.rx, 0, q.x + q.rx, 0] : [q.x + q.rx, 0, q.x - q.rx, 0], mat: Material.object, bulge: 0.15, detail: 0.7, flow: { mode: 'contour', force: 0.8 } })
    e.fill({ paths: [hoop({ ...q, y: q.y + q.ry * 0.06 }, 0.78)], color: come(g, mix(tone(e, brass, -0.3), warm, 0.25 * power), plate), color2: come(g, tone(e, brass, 0.35), plate), grad: [q.x - q.rx, 0, q.x + q.rx, 0], mat: Material.object, detail: 0.75, flow: { mode: 'contour', force: 0.8 } })
    for (const k of outside([...hoop(q, 1, 0, 44), q.x + q.rx, q.y], body)) e.line({ pts: path(k), width: line * 0.9, color: ink, alpha: plate, object: i })
  } else stand(e, path(body), x0, foot, W, 0.8)

  if (lit > 0.05) { const y = foot + 3, a = floor(e, y), l = clamp(H * 0.9, W * 1.6, 240); e.shade({ paths: [ellipse(x0, y, l, l * 0.24, 0, 30)], color: mix(a, warm, 0.34 * power * lit), color2: mix(a, warm, 0.02), grad: [x0, y, l * 0.2, l], radial: true, mat: Material.ground, detail: 0.35 }) }

  /* wax */
  glaze(e, i, p, c, im, { shine: 0.35 })
  if (im > 0.05) {
    // near the flame the wax itself is alight; farther down it is itself again
    const t = Math.min(0.42, (W * 0.95) / S.len), way = -L.side
    for (const [u0, u1] of [[-1, -0.25], [-0.27, 0.35], [0.33, 1]] as const) { const x0 = u0 * way, x1 = u1 * way, a = Math.min(x0, x1), z = Math.max(x0, x1), self = tone(e, c, u0 < -0.9 ? 0.6 : u0 < 0 ? 0.05 : -0.75); e.fill({ paths: [path([...S.band(a, z, 0, t, 4).slice(0, 10), ...S.ring(t, a, z, p.eye, 5), ...reversed(S.band(z, z, 0, t, 4).slice(0, 10))])], color: come(self, mix(tone(e, c, u0 < 0.3 ? 0.7 : 0.1), mix(warm, fire, 0.35), 0.6), im * lit), color2: self, grad: [0, rim.y, 0, S.at(t, 0)[1]], mat: Material.object, detail: 0.6, flow: { mode: 'angle', at: [Math.PI / 2], force: 0.5 } }) }
    e.fill({ paths: [hoop(rim)], color: come(c, mix(tone(e, c, 0.9), warm, 0.4), im), color2: come(c, tone(e, c, 0.2), im), grad: [fx, rim.y, 1, rim.rx], radial: true, mat: Material.object, detail: 0.8, flow: { mode: 'contour', force: 0.8 } })
    if (W > 22) e.fill({ paths: [ellipse(fx, rim.y + rim.ry * 0.05, rim.rx * 0.55, rim.ry * 0.5, 0, 20)], color: come(c, mix(warm, fire, 0.35), im * lit), mat: Material.water, detail: 0.85 })
    // tears that ran down and set
    const g = arrive(e, 0.15, 0.5)
    if (g > 0.05 && W > 16) for (let k = 0; k < (W > 40 ? 3 : 2); k++) { const u = [-0.62, 0.28, 0.72][k]! + 0.16 * (r(20 + k) - 0.5), l = Math.min(H * 0.6, W * (0.45 + 0.9 * r(30 + k))) * g, w = W * (0.085 + 0.04 * r(40 + k)), [x] = S.at(0.1, u), y = rim.y + rim.ry * Math.sqrt(1 - u * u) - 1; e.fill({ paths: [curve([x - w * 1.5, y - 1, x - w * 0.6, y + w * 0.8, x - w * 0.55, y + l * 0.6, x - w * 0.85, y + l * 0.88, x, y + l, x + w * 0.85, y + l * 0.88, x + w * 0.55, y + l * 0.6, x + w * 0.6, y + w * 0.8, x + w * 1.5, y - 1], true, 3)], color: come(c, mix(tone(e, c, 0.95), warm, 0.25), g), color2: come(c, tone(e, c, 0.1), g), grad: [x - w, y, x + w, y + l], mat: Material.object, bulge: 0.6, detail: 0.9 }) }
  }
  const side = (u: number) => { const q: number[] = [rim.x + u * rim.rx, rim.y]; for (let k = 2; k <= 14; k++) q.push(...S.at((k / 14) * 0.985, u)); return q }
  e.line({ pts: path([...side(-1), ...S.ring(1, -0.98, 0.98, Math.min(0.42, p.eye * 1.15), 12), ...reversed(side(1))]), width: line, color: ink, object: i })
  if (rim.ry > 1.5) e.line({ pts: path([...hoop(rim), rim.x + rim.rx, rim.y]), width: line * 0.8, color: ink, alpha: 0.4 + 0.6 * im, closed: true, object: i })

  /* flame */
  const wick = fh * 0.3, by = rim.y + rim.ry * 0.05
  if (lit > 0.03) {
    const air = e.behind(top), w = fw * lerp(0.6, 1, lit), tt: [number, number] = [tx, lerp(fy, top, lit)]
    e.fill({ paths: [tongue(fx, fy, w, tt[0], tt[1])], color: come(air, mix(fire, warm, 0.25), lit), color2: come(air, tone(e, fire, 0.2), lit), grad: [0, fy, 0, tt[1]], mat: Material.light, bulge: 0.2, detail: 0.8, glow: 0.85 * lit, flow: { mode: 'flame', at: [fx, fy, tt[1]], force: 0.9 } })
    e.fill({ paths: [tongue(fx, fy - fh * 0.03, w * 0.62, lerp(fx, tt[0], 0.75), lerp(fy, tt[1], 0.76))], color: come(air, mix(warm, e.role('snow'), 0.35), lit), color2: come(air, warm, lit), grad: [0, fy, 0, lerp(fy, tt[1], 0.76)], mat: Material.light, detail: 0.85, glow: lit, flow: { mode: 'flame', at: [fx, fy, tt[1]], force: 0.9 } })
    if (fh > 30) e.fill({ paths: [tongue(fx, fy, w * 0.36, fx, lerp(fy, tt[1], 0.3))], color: come(air, mix(e.role('water'), warm, 0.35), 0.8 * lit), mat: Material.light, detail: 0.95, glow: 0.4 * lit })
    // its edge is a line as well: whoever only draws would otherwise leave the flame out
    if (fh > 16) { const p = tongue(fx, fy, w, tt[0], tt[1]); e.line({ pts: path([...p, p[0]!, p[1]!]), width: clamp(w * 0.08, 2.4, 4), color: tone(e, mix(fire, e.role('heart'), 0.1), 0.1), alpha: 0.75 * lit, closed: true, object: i }) }
    // rings of light, broken like the strokes they are made of
    const g = arrive(e, 0.45, 0.85)
    if (g > 0.05 && e.scene.mood !== 'abstract') for (let ring = 0; ring < 2; ring++) { const q = R * (1.15 + 0.55 * ring), m = 7 + ring * 3; for (let k = 0; k < m; k++) { const a = ((k + 0.5 * ring + 0.3 * r(60 + ring * 20 + k)) / m) * Math.PI * 2; if (Math.sin(a) > 0.62) continue; const arc: number[] = []; for (let j = 0; j <= 4; j++) { const t = a + (j / 4) * (0.34 - 0.08 * ring); arc.push(fx + Math.cos(t) * q * 0.86, my + Math.sin(t) * q) } e.line({ pts: path(arc), width: clamp(R * 0.06, 2.6, 7), color: mix(e.behind(my), mix(warm, fire, 0.2 * ring), (0.62 - 0.22 * ring) * (0.5 + 0.5 * night)), alpha: 0.75 * g, role: 'accent', object: i }) } }
  }
  e.line({ pts: curve([fx, by, fx - W * 0.015, by - wick * 0.55, fx + W * 0.03, Math.min(by - 2, fy - wick * 0.55)], false, 3), width: clamp(W * 0.06, 2.8, 6), color: mix(e.role('shadow'), ink, 0.5), object: i })
  rest(e0, o, i, c, (k, s) => v.used.has(k) || !s.thin)
}

/* ---------------------------------------------------------------- umbrella */

interface Brolly { tilt: number; at: [number, number]; x0: number; x1: number; top: number; px: number; /** both tips */ tips: [number, number]; /** outline from the tip of the pole down to the left and to the right end, 0..1 both ways */ left: number[]; right: number[]; n: number; shaft: number[]; hook: number; hookUp: number; drawnShaft: boolean; dome: Ink[]; handle: Ink[]; used: Set<number> }
function readUmbrella(e: Easel, o: SceneObject): Brolly | null {
  let ink = inkOf(e, o)
  if (!ink.length) return null
  const at: [number, number] = [cx_(o.box), cy_(o.box)], used = new Set<number>()
  const split = (all: Ink[]) => { const b = all.map(({ s }) => s.box).reduce(joined), handle = all.filter(({ s }) => s.role === 'handle' || (s.role !== 'dome' && s.box.y + s.box.h > b.y + b.h * 0.8 && s.box.h > b.h * 0.22 && (s.box.w < b.w * 0.55 || (s.box.y > b.y + b.h * 0.16 && s.box.h > s.box.w * 1.15))) || (s.role !== 'dome' && !s.closed && s.box.y > b.y + b.h * 0.55 && s.box.y + s.box.h > b.y + b.h * 0.85 && s.box.w < b.w * 0.5 && s.box.h > b.h * 0.1)); for (const q of all) if (!handle.includes(q) && q.s.role !== 'dome' && !q.s.closed && q.s.box.h > q.s.box.w * 2 && q.s.box.h > b.h * 0.2 && handle.some(({ s }) => Math.abs(s.box.y - q.s.box.y - q.s.box.h) < b.h * 0.08 && q.s.box.x + q.s.box.w / 2 > s.box.x - b.w * 0.06 && q.s.box.x + q.s.box.w / 2 < s.box.x + s.box.w + b.w * 0.06)) handle.push(q); const dome = all.filter((q) => !handle.includes(q)); return { b, handle, dome: dome.length ? dome : all } }
  let { b, handle, dome } = split(ink)
  // the chord between its two tips says how it is held
  const ends_ = () => { let l = [1e9, 0], r = [-1e9, 0]; for (const { s } of dome) for (let k = 0; k < s.pts.length; k += 2) { const x = s.pts[k]!, y = s.pts[k + 1]!; if (x < l[0]!) l = [x, y]; if (x > r[0]!) r = [x, y] } return [l, r] as [number[], number[]] }, [p, q] = ends_(), lean = Math.atan2(q[1]! - p[1]!, Math.max(1, q[0]! - p[0]!)), tilt = clamp(lean, -0.7, 0.7) * ramp(0.12, 0.26, Math.abs(lean))
  if (tilt) { ink = levelled(ink, at[0], at[1], tilt); ({ b, handle, dome } = split(ink)) }
  const [l, r] = ends_(), x0 = l[0]!, x1 = Math.max(x0 + 8, r[0]!), W = x1 - x0, n = 40, [hi, lo] = profile(dome.map(({ s }) => (s.closed ? [...s.pts, s.pts[0]!, s.pts[1]!] : s.pts)), x0, x1, n)
  // a pole that pokes through the top does not make the roof higher
  const ys = odd(hi), calmTop = ys.map((y, k) => { const near = [ys[k - 2] ?? y, ys[k - 1] ?? y, y, ys[k + 1] ?? y, ys[k + 2] ?? y].sort((a, z) => a - z); return near[2]! }), top = Math.min(...calmTop), base = Math.min(Math.max(l[1]!, r[1]!), top + W * 0.75), H = Math.max(W * 0.12, base - top), high = calmTop.map((y, k) => [y, k] as const).filter(([y]) => y < top + H * 0.07), px = high.length ? high.reduce((s, [, k]) => s + hi[k * 2]!, 0) / high.length : (x0 + x1) / 2, mid = clamp(px, x0 + W * 0.25, x1 - W * 0.25)
  const half = (s: number) => { const pts: number[] = [], end = s < 0 ? x0 : x1, ty = Math.max(top + H * 0.35, Math.min(base + H * 0.1, s < 0 ? l[1]! : r[1]!)); let run = 0; for (let k = 0; k <= 14; k++) { const u = k / 14, x = lerp(mid, end, Math.sin((u * Math.PI) / 2) ** 0.9), j = clamp(((x - x0) / W) * n, 0, n), f = Math.floor(j), y = lerp(calmTop[f]!, calmTop[Math.min(n, f + 1)]!, j - f); run = Math.max(run, y); pts.push(Math.abs(x - mid) / Math.max(1, Math.abs(end - mid)), clamp((run - top) / Math.max(1, ty - top), 0, 1)) } pts[pts.length - 2] = 1; pts[pts.length - 1] = 1; return pts }
  // the hem: count the scallops they drew
  const hem = calm(lo.map((v, k) => (k % 2 ? Math.min(v, base + H * 0.25) : v)), 0.3, 1), arches = highs(hem, Math.max(3, W * 0.02)).filter(([x]) => x > x0 + W * 0.04 && x < x1 - W * 0.04).length
  // pole and crook, row by row; where it spreads to one side it is the crook
  const y0 = base - H * 0.05, y1 = b.y + b.h, m = 24, shaft: number[] = []
  let hook = 0, hookUp = 0
  if (handle.length) {
    const [a, z] = rows(handle.map(({ s }) => s.pts), y0, y1, m), w = Array.from({ length: m }, (_, k) => z[k]! - a[k]!), thin = w.slice(2, 14).filter((v) => v >= 0).sort((p, q) => p - q), t = Math.max(W * 0.045, (thin[thin.length >> 1] ?? 4) * 1.7)
    let x = NaN, far = 0, first = -1
    for (let k = 0; k < m; k++) { if (w[k]! < 0) continue; const y = lerp(y0, y1, (k + 0.5) / m); if (w[k]! <= t || k < m * 0.45) { x = (a[k]! + z[k]!) / 2; shaft.push(x, y) } else { if (Number.isNaN(x)) x = (a[k]! + z[k]!) / 2; if (first < 0) first = y; const d = Math.abs(a[k]! - x) > Math.abs(z[k]! - x) ? a[k]! - x : z[k]! - x; if (Math.abs(d) > Math.abs(far)) far = d } }
    if (first >= 0) { hook = far; hookUp = y1 - first }
  }
  for (const q of [...dome, ...handle]) if (q.s.role !== 'rib') used.add(q.k)
  return { tilt, at, x0, x1, top, px: mid, tips: [Math.max(top + H * 0.35, Math.min(base + H * 0.1, l[1]!)), Math.max(top + H * 0.35, Math.min(base + H * 0.1, r[1]!))], left: half(-1), right: half(1), n: arches >= 2 ? clamp(arches, 2, 9) : clamp(Math.round(W / 62), 4, 7), shaft, hook, hookUp, drawnShaft: handle.length > 0, dome, handle, used }
}

export function umbrella(e0: Easel, o: SceneObject, i: number) {
  const v = readUmbrella(e0, o)
  if (!v) return
  const im = arrive(e0, 0.05, 0.5), a = v.tilt * (1 - 0.15 * im), e = askew(e0, v.at[0], v.at[1], a), r = dice(e, o), L0 = lamp(e), L = { x: L0.x * Math.cos(a) + L0.y * Math.sin(a), y: -L0.x * Math.sin(a) + L0.y * Math.cos(a) }, W = v.x1 - v.x0, line = clamp(W * 0.012, 3, 5.5), n = v.n, mx = (v.x0 + v.x1) / 2
  const tipY = (u: number) => lerp(v.tips[0], v.tips[1], u), H = Math.max(6, (v.tips[0] + v.tips[1]) / 2 - v.top), known = o.strokes.some((k) => e.scene.strokes[k]!.role), c = dyeOf(e, o, v.dome.map((q) => q.k), (x, y) => x > v.x0 && x < v.x1 && y > v.top && y < Math.max(...v.tips) + H * 0.2) ?? (!known && o.tint ? e.tinted(o.tint) : choice(e, ['roof', 'formB', 'clothAlt', 'heart', 'formE'], r(1), o.box.y + o.box.h * 0.2)), ink = e.look.contour(c, e.scene.night), two = r(2) < 0.62 ? mix(c, e.role('snow'), 0.72 * arrive(e, 0.3, 0.7)) : c
  /** a rib from the top of the pole to the hem; v -1 left end .. 1 right end */
  const foot = (k: number): [number, number] => { const q = -Math.cos((Math.PI * k) / n), u = (q + 1) / 2, s = lerp(0.5, u, 1); return [q < 0 ? lerp(v.px, v.x0, -q) : lerp(v.px, v.x1, q), tipY(s) + H * 0.1 * (1 - q * q) * im] }
  const rib = (k: number, m = 9): number[] => { const [x, y] = foot(k), curve_ = x < v.px ? v.left : v.right, out: number[] = [], bow = 1 - Math.abs(-Math.cos((Math.PI * k) / n)); for (let j = 0; j <= m; j++) { const t = (j / m) * 14, f = Math.min(13, Math.floor(t)), g = t - f, X = lerp(curve_[f * 2]!, curve_[f * 2 + 2]!, g), Y = lerp(curve_[f * 2 + 1]!, curve_[f * 2 + 3]!, g); out.push(v.px + (x - v.px) * lerp(X, X ** 0.9, bow), v.top + (y - v.top) * lerp(Y, j / m, 0.45 * bow)) } return out }
  const hem = (k: number): number[] => { const p = foot(k), q = foot(k + 1), up = Math.min(Math.hypot(q[0] - p[0], q[1] - p[1]) * 0.2, H * 0.22), out: number[] = []; for (let j = 1; j < 6; j++) { const t = j / 6; out.push(lerp(p[0], q[0], t), lerp(p[1], q[1], t) - Math.sin(Math.PI * t) * up) } return out }
  /* pole */
  const wood = v.handle.find(({ s }) => !s.neutral) ? e.tinted(v.handle.find(({ s }) => !s.neutral)!.s.color) : e.role('wood'), base = (v.tips[0] + v.tips[1]) / 2, g = v.drawnShaft ? 1 : arrive(e, 0.1, 0.45), w = clamp(W * 0.024, 4, 13), long = v.shaft.length >= 4 ? v.shaft : [v.px, base - H * 0.1, v.px, base + W * 0.72 * Math.max(0.1, g)], x1 = long[long.length - 2]!, y1 = long[long.length - 1]!
  const crookR = v.hook ? Math.max(Math.abs(v.hook) / 2, w * 1.2) : W * 0.055, dir = v.hook ? Math.sign(v.hook) : r(5) < 0.5 ? -1 : 1, crook: number[] = [], hooked = v.hook ? 1 : arrive(e, 0.3, 0.65)
  const sx = v.shaft.length >= 4 ? lerp(v.px, long[0]!, 0.5) : v.px, pole = [v.px, v.top + H * 0.3, sx, base, x1, y1], bend = Math.atan2(y1 - base, x1 - sx)
  for (let j = 0; j <= 10; j++) { const t = (j / 10) * Math.PI * (v.hook ? 1 + 0.12 * Math.min(1, v.hookUp / (crookR * 2)) : hooked); crook.push(x1 + dir * crookR * (1 - Math.cos(t)), y1 + Math.sin(t) * crookR) }
  const silhouette_ = [...rib(0).slice(0, 2), ...rib(0), ...Array.from({ length: n }, (_, k) => [...hem(k), ...foot(k + 1)]).flat(), ...reversed(rib(n))], low = Math.max(y1 + crookR, ...odd(silhouette_)), turn = (p: ArrayLike<number>) => (a ? turnedBy(p, v.at[0], v.at[1], a) : path(Array.from(p)))
  floorShadow(e0, [turn(silhouette_), turn(band(pole, w * 1.4))], a ? Math.max(...odd(turn([...pole, ...silhouette_]))) : low, 0.7)
  // the lining, seen from below
  if (im > 0.05) e.fill({ paths: [ellipse(mx, base + H * 0.02, W * 0.485, clamp(H * 0.16, 3, 34) * im, 0, 26)], color: tone(e, mix(c, e.role('shadow'), 0.35), -0.7), color2: tone(e, mix(c, e.role('shadow'), 0.2), -0.35), grad: [v.x0, 0, v.x1, 0], mat: Material.cloth, detail: 0.6, flow: { mode: 'rays', at: [v.px, v.top], force: 0.6 } })
  const air = e.behind(clamp(base + 20, 0, 790)), metal = mix(e.role('metal'), wood, 0.3)
  e.fill({ paths: [path(band(pole, w))], color: come(air, tone(e, metal, 0.6), g), color2: come(air, tone(e, metal, -0.6), g), grad: L.x < 0 ? [x1 - w, 0, x1 + w, 0] : [x1 + w, 0, x1 - w, 0], mat: Material.object, bulge: 0.5, detail: 0.85, flow: { mode: 'angle', at: [bend], force: 0.95 } })
  { const edge = band(pole, w), h = edge.length / 2; for (const side of [edge.slice(0, h), edge.slice(h)]) for (const q of outside(side, silhouette_)) e.line({ pts: path(q), width: Math.max(2.6, line * 0.7), color: ink, alpha: g, object: i }) }
  if (hooked * g > 0.05) {
    const grip = [lerp(sx, x1, 0.8), lerp(base, y1, 0.8), ...crook], hw = w * 1.55
    e.fill({ paths: [path(band(grip, (t) => hw * (t > 0.92 ? 1 - (t - 0.92) * 5 : 1)))], color: come(air, tone(e, wood, 0.5), g), color2: come(air, tone(e, wood, -0.6), g), grad: [x1 - crookR, y1 - W * 0.1, x1 + crookR, y1 + crookR], mat: Material.wood, bulge: 0.6, detail: 0.85, flow: { mode: 'contour', force: 0.95 } })
    const edge = band(grip, hw), h = edge.length / 2
    e.line({ pts: path(edge.slice(0, h)), width: Math.max(2.6, line * 0.8), color: e.look.contour(wood, e.scene.night), alpha: g, object: i }); e.line({ pts: path(edge.slice(h)), width: Math.max(2.6, line * 0.8), color: e.look.contour(wood, e.scene.night), alpha: g, object: i })
  }
  /* cloth, one panel after the other */
  for (let k = 0; k < n; k++) {
    const p = rib(k), q = rib(k + 1), mid = -Math.cos((Math.PI * (k + 0.5)) / n), col = k % 2 ? two : c, face = clamp(mid * L.x * 1.1 - 0.35 * L.y, -1, 1), fx = (p[p.length - 2]! + q[q.length - 2]!) / 2
    e.fill({ paths: [path([...p, ...hem(k), ...reversed(q)])], color: tone(e, col, clamp(face * 0.75 + 0.3 * im, -1, 1)), color2: tone(e, col, clamp(face * 0.85 - 0.45 * im, -1, 1)), grad: [v.px, v.top, fx, Math.max(p[p.length - 1]!, q[q.length - 1]!)], mat: Material.cloth, bulge: 0.4 * im, detail: 0.55, flow: { mode: 'rays', at: [v.px, v.top - H * 0.1], force: 0.75 } })
  }
  // the light slides down the panel that faces it
  if (im > 0.1 && W > 70) { const u = L.x < 0 ? 0.32 : 0.68, k = Math.floor(u * n), p = rib(k), q = rib(k + 1), m = p.length / 2, x = (t: number, j: number) => [lerp(p[j * 2]!, q[j * 2]!, t), lerp(p[j * 2 + 1]!, q[j * 2 + 1]!, t)], lo: number[] = [], hi: number[] = []; for (let j = 2; j < m - 3; j++) { lo.push(...x(0.3, j)); hi.push(...x(0.58, j)) } e.fill({ paths: [path([...lo, ...reversed(hi)])], color: come(k % 2 ? two : c, tone(e, k % 2 ? two : c, 1), im), color2: come(k % 2 ? two : c, tone(e, k % 2 ? two : c, 0.35), im), grad: [v.px, v.top, lo[lo.length - 2]!, lo[lo.length - 1]!], mat: Material.cloth, detail: 0.75, flow: { mode: 'rays', at: [v.px, v.top - H * 0.1], force: 0.8 } }) }
  for (let k = 1; k < n; k++) e.line({ pts: path(rib(k)), width: Math.max(2.6, line * 0.62), color: ink, alpha: 0.75 * (v.dome.length > 2 ? 1 : arrive(e, 0.1, 0.4)), role: 'detail', object: i })
  e.line({ pts: path([...reversed(rib(0)), ...rib(n)]), width: line, color: ink, object: i })
  { const p: number[] = [...foot(0)]; for (let k = 0; k < n; k++) p.push(...hem(k), ...foot(k + 1)); e.line({ pts: path(p), width: line, color: ink, object: i }) }
  // the end of the pole on top, and the tips of the ribs
  if (im > 0.05) { const h = W * 0.06 * im; e.fill({ paths: [path([v.px - w * 0.55, v.top + 2, v.px - w * 0.22, v.top - h, v.px + w * 0.22, v.top - h, v.px + w * 0.55, v.top + 2])], color: tone(e, metal, 0.2), mat: Material.object, detail: 0.9 }); if (W > 90) e.fill({ paths: Array.from({ length: n + 1 }, (_, k) => { const [x, y] = foot(k); return ellipse(x, y + 1, w * 0.36, w * 0.42, 0, 10) }), color: tone(e, metal, 0.3), mat: Material.object, detail: 0.95 }) }
  // when it rains it runs off them
  const wet = e.storm * arrive(e, 0.3, 0.7)
  if (wet > 0.1 && W > 60) e.fill({ paths: Array.from({ length: n + 1 }, (_, k) => { const [x, y] = foot(k), l = W * 0.035 * (0.8 + 0.6 * r(80 + k)), yy = y + W * (0.05 + 0.12 * r(90 + k)); return path([x, yy - l, x + l * 0.36, yy + l * 0.3, x, yy + l * 0.62, x - l * 0.36, yy + l * 0.3]) }), color: mix(e.behind(base), e.role('waterLight'), 0.8 * wet), mat: Material.water, detail: 0.95 })
  rest(e0, o, i, c, (k, s) => v.used.has(k) || s.role === 'rib' || s.role === 'spot' || !s.thin, { moved: (k, s) => s.role === 'rib' || s.role === 'spot' || v.handle.some((q) => q.k === k) || (v.dome.some((q) => q.k === k) && cy_(s.box) < Math.max(...v.tips)) })
}

/* ---------------------------------------------------------------- guitar */

interface Lute { a: number; at: [number, number]; S: Spindle; /** y of shoulder, foot, nut and the end of the head */ top: number; low: number; nut: number; end: number; axis: number; neckX: number; w: number; headW: number; hole: [number, number, number] | null; strings: number; body: Ink[]; used: Set<number>; waist: number; neck: boolean }
function readGuitar(e: Easel, o: SceneObject, im: number): Lute | null {
  const own = inkOf(e, o), at: [number, number] = [cx_(o.box), cy_(o.box)], used = new Set<number>(), n = 44
  if (!own.length) return null
  // the axis runs through neck and body; the heavy end is the body
  let a = leaning(own.map(({ s }) => s.pts))
  const read = (t: number) => { const ink = levelled(own, at[0], at[1], t), b = ink.map(({ s }) => s.box).reduce(joined), [lo, hi] = rows(ink.map(({ s }) => (s.closed ? [...s.pts, s.pts[0]!, s.pts[1]!] : s.pts)), b.y, b.y + b.h, n); return { ink, b, lo, hi, w: Array.from({ length: n }, (_, k) => Math.max(0, hi[k]! - lo[k]!)) } }
  let R = read(a)
  const heavy = (from: number, to: number) => { let t = 0; for (let k = from; k < to; k++) t += R.w[k]! ** 1.5; return t }
  if (heavy(0, n >> 1) > heavy(n >> 1, n)) { a += Math.PI; R = read(a) }
  const { ink, b, lo, hi, w } = R, solid = ink.filter(({ s }) => shut(s) || s.role === 'outline').sort((p, q) => area_(q) - area_(p))[0]
  let peak = n - 1
  for (let k = n >> 1; k < n; k++) if (w[k]! > w[peak]!) peak = k
  let j = peak
  while (j > 0 && Math.max(w[j - 1]!, w[Math.max(0, j - 2)]!) > w[peak]! * 0.46) j--
  const yOf = (k: number) => b.y + (k / n) * b.h, whole = !!solid && solid.s.box.h < b.h * 0.86 && solid.s.box.h > b.h * 0.22 && solid.s.box.y > b.y + b.h * 0.1
  const mates = whole ? ink.filter((q) => q !== solid && area_(q) > area_(solid!) * 0.3 && q.s.box.w > solid!.s.box.w * 0.45 && q.s.box.h > solid!.s.box.h * 0.3 && q.s.box.h < q.s.box.w * 2 && (cy_(q.s.box) > solid!.s.box.y + solid!.s.box.h * 0.9 || cy_(q.s.box) < solid!.s.box.y + solid!.s.box.h * 0.1) && Math.abs(cy_(q.s.box) - cy_(solid!.s.box)) < (solid!.s.box.h + q.s.box.h) * 0.72) : [], both = whole ? [solid!, ...mates].map(({ s }) => s.box).reduce(joined) : b
  const top = whole ? both.y : yOf(j), low = whole ? both.y + both.h : b.y + b.h, bodyInk = whole ? [solid!, ...mates] : ink, wall = walls(bodyInk.map(({ s }) => (s.closed || whole ? [...s.pts, s.pts[0]!, s.pts[1]!] : s.pts)), top, low, 30)
  if (!wall.length) return null
  const S = spindle(wall, 0, lerp(1, 0.4, im)), wide = Math.max(...Array.from({ length: 12 }, (_, k) => S.half(k / 11))) * 2, axis = S.at(0.5, 0)[0]
  // the neck
  const up = Array.from({ length: j }, (_, k) => k).filter((k) => w[k]! > 0 && hi[k]! > -1e8 && yOf(k) < top), thin = up.map((k) => w[k]!).sort((p, q) => p - q), neckW = clamp(thin[Math.floor(thin.length * 0.35)] ?? wide * 0.17, wide * 0.12, wide * 0.27), neck = up.length > 2, far = up.slice(0, 4), neckX = far.length ? far.reduce((s, k) => s + (lo[k]! + hi[k]!) / 2, 0) / far.length : axis, end = neck ? b.y : top - (low - top) * 1.15, nut = lerp(end, top, 0.2), headW = clamp(Math.max(0, ...far.map((k) => w[k]!)), neckW * 1.35, neckW * 2.1)
  // the hole they drew
  const P = o.parts.hole, loop = ink.filter(({ s }) => shut(s) && s !== solid?.s && s.box.w < wide * 0.7 && s.box.w > wide * 0.1 && cy_(s.box) > top && cy_(s.box) < low).sort((p, q) => area_(q) - area_(p))[0], mid = P ? turnedBy([P[0]!, P[1]!], at[0], at[1], -a) : null
  const hole: [number, number, number] | null = mid ? [mid[0]!, mid[1]!, P![2]!] : loop ? [cx_(loop.s.box), cy_(loop.s.box), (loop.s.box.w + loop.s.box.h) / 4] : null
  let strings = 0
  for (const { k, s } of ink) {
    if (s === solid?.s || s === loop?.s || !whole || mates.some((q) => q.k === k)) { used.add(k); if (whole) continue }
    const x = Math.abs(cx_(s.box) - lerp(neckX, axis, 0.5))
    if (s.box.h > (low - end) * 0.42 && s.box.w < s.box.h * 0.4 && x < neckW * 1.1 && s.box.y + s.box.h > top + (low - top) * 0.12) strings++
    // all that runs along the neck or lies in the hole is rebuilt
    if (s.role === 'neck' || s.role === 'hole' || (cx_(s.box) > Math.min(neckX, axis) - headW && cx_(s.box) < Math.max(neckX, axis) + headW && s.box.w < Math.max(headW * 1.9, wide * 0.6))) used.add(k)
  }
  let waist = 1
  for (let k = 4; k <= 11; k++) waist = Math.min(waist, (S.half(k / 20) * 2) / wide)
  return { a, at, S, top, low, nut, end, axis, neckX, w: neckW, headW, hole, strings, body: bodyInk, used, waist, neck }
}
const area_ = ({ s }: Ink) => s.box.w * s.box.h

export function guitar(e0: Easel, o: SceneObject, i: number) {
  const im = arrive(e0, 0.05, 0.5), v = readGuitar(e0, o, im)
  if (!v) return
  const e = askew(e0, v.at[0], v.at[1], v.a), L0 = lamp(e0), L = { x: L0.x * Math.cos(v.a) + L0.y * Math.sin(v.a), y: -L0.x * Math.sin(v.a) + L0.y * Math.cos(v.a) }, lit = L.x < 0 ? -1 : 1, r = dice(e, o), known = o.strokes.some((k) => e.scene.strokes[k]!.role), { S, top, low } = v, Hb = low - top
  // a waist, if they left it to us
  const pinch = 0.15 * im * ramp(0.7, 0.95, v.waist), half = (t: number) => S.half(t) * (1 - pinch * Math.exp(-(((t - 0.4) / 0.13) ** 2))) * (1 - 0.05 * im * Math.exp(-(((t - 0.12) / 0.12) ** 2)) * (v.waist > 0.8 ? 1 : 0)), mid = (t: number) => S.at(t, 0)[0], y = (t: number) => S.at(t, 0)[1]
  const outline = (k: number, dx = 0, dy = 0): number[] => { const l: number[] = [], z: number[] = [], round = (t: number) => Math.min(1, Math.sqrt(clamp(t / 0.09, 0, 1)) * 0.6 + 0.4, Math.sqrt(clamp((1 - t) / 0.13, 0, 1)) * 0.68 + 0.32); for (let j = 0; j <= 26; j++) { const t = j / 26, h = half(t) * lerp(1, round(t), im), cy = lerp(y(0.52), y(t), k); l.push(lerp(mid(0.52), mid(t), k) - h * k + dx, cy + dy); z.push(lerp(mid(0.52), mid(t), k) + h * k + dx, cy + dy) } return [...l, ...reversed(z)] }
  const body = outline(1), W = Math.max(...Array.from({ length: 14 }, (_, k) => half(k / 13))) * 2, line = clamp(W * 0.018, 3, 5.5)
  const c = dyeOf(e0, o, v.body.map((q) => q.k), (x, yy) => { const q = turnedBy([x, yy], v.at[0], v.at[1], -v.a), s = span(path(body), q[1]!); return !!s && q[0]! > s[0] && q[0]! < s[1] }) ?? (!known && o.tint ? e.tinted(o.tint) : mix(mix(e.role('wood'), e.role('sun'), 0.42), e.role('roof'), 0.16 * r(1))), dark = mix(e.role('trunk'), e.role('shadow'), 0.3), ink = e.look.contour(c, e.scene.night)
  const g = v.neck ? 1 : arrive(e, 0.1, 0.45), neckAt = (yy: number) => lerp(v.neckX, mid(0.3), clamp((yy - v.end) / Math.max(1, y(0.3) - v.end), 0, 1)), hole: [number, number, number] = v.hole ? [lerp(v.hole[0], mid(0.38), 0.6 * im), v.hole[1], clamp(v.hole[2], W * 0.09, W * 0.2)] : [mid(0.38), y(0.38), W * 0.145], holeG = v.hole ? 1 : arrive(e, 0.08, 0.4)
  const headPts = (k = 1) => { const x = neckAt(v.nut), xe = neckAt(v.end), w = v.w * 0.5, h = v.headW * 0.5 * k; return [x - w, v.nut, xe - h, lerp(v.nut, v.end, 0.35), xe - h * 0.86, v.end, xe, v.end + (v.nut - v.end) * 0.1, xe + h * 0.86, v.end, xe + h, lerp(v.nut, v.end, 0.35), x + w, v.nut] }
  // where it lies or leans
  const world = (p: ArrayLike<number>) => turnedBy(p, v.at[0], v.at[1], v.a), neckBand = band([neckAt(v.nut), v.nut, neckAt(top), top + Hb * 0.1], v.w)
  { const all = [world(body), world(neckBand), world(headPts())], foot = Math.max(...all.flatMap(odd)); floorShadow(e0, all, foot, 0.75) }
  /* ribs of the body, turned away from the light */
  const deep = clamp(W * 0.07, 3, 26) * im, sx = -lit * deep, sy = deep * 0.55 * (L.y < 0 ? 1 : -1)
  if (deep > 2) { e.fill({ paths: [path(outline(1, sx, sy))], color: tone(e, mix(c, dark, 0.45), -0.2), color2: tone(e, mix(c, dark, 0.55), -0.75), grad: [mid(0.5) - lit * W * 0.3, 0, mid(0.5) - lit * W * 0.6, 0], mat: Material.wood, detail: 0.6, flow: { mode: 'contour', force: 0.9 } }); const p = outline(1, sx, sy); e.line({ pts: path([...p, p[0]!, p[1]!]), width: line * 0.8, color: ink, alpha: im, closed: true, object: i }) }
  // the soundboard: dark at the rim, golden toward the middle
  e.fill({ paths: [path(body)], color: tone(e, mix(c, dark, 0.3 * im), 0.1), color2: tone(e, mix(c, dark, 0.45 * im), -0.35), grad: [mid(0.5) + lit * W * 0.5, top, mid(0.5) - lit * W * 0.5, low], mat: Material.wood, bulge: 0.3, detail: 0.55, flow: { mode: 'angle', at: [Math.PI / 2], force: 0.75 } })
  if (im > 0.05) {
    e.fill({ paths: [path(outline(0.88))], color: come(c, tone(e, c, 0.95), im), color2: come(c, tone(e, mix(c, dark, 0.12), 0.05), im), grad: [hole[0] + lit * W * 0.1, lerp(hole[1], y(0.72), 0.6), W * 0.08, Hb * 0.62], radial: true, mat: Material.wood, bulge: 0.2, detail: 0.55, flow: { mode: 'angle', at: [Math.PI / 2], force: 0.8 } })
    if (W > 50) e.fill({ paths: [path((() => { const p: number[] = [], q: number[] = []; for (let j = 0; j <= 8; j++) { const t = lerp(0.6, 0.92, j / 8), h = half(t) * lit; p.push(mid(t) + h * 0.8, y(t)); q.push(mid(t) + h * lerp(0.8, 0.56, Math.sin((Math.PI * j) / 8)), y(t)) } return [...p, ...reversed(q)] })())], color: come(c, mix(tone(e, c, 1), e.role('snow'), 0.35), im), mat: Material.wood, detail: 0.8, flow: { mode: 'contour', force: 0.8 } })
  }
  e.line({ pts: path([...body, body[0]!, body[1]!]), width: line, color: ink, closed: true, object: i })
  // rosette, hole, bridge
  if (holeG > 0.04) {
    const [hx, hy, hr] = hole
    e.fill({ paths: [ellipse(hx, hy, hr * 1.24, hr * 1.24, 0, 24)], color: come(c, tone(e, mix(dark, e.role('roof'), 0.4), 0.2), holeG), mat: Material.wood, detail: 0.85, flow: { mode: 'contour', force: 0.95 } })
    e.fill({ paths: [ellipse(hx, hy, hr * 1.08, hr * 1.08, 0, 24)], color: come(c, tone(e, mix(c, e.role('snow'), 0.35), 0.5), holeG), mat: Material.wood, detail: 0.9, flow: { mode: 'contour', force: 0.95 } })
    e.fill({ paths: [ellipse(hx, hy, hr, hr, 0, 24)], color: come(c, tone(e, dark, -0.6), holeG), color2: come(c, tone(e, dark, 0.35), holeG), grad: [hx + lit * hr, hy, hx - lit * hr, hy], mat: Material.object, detail: 0.8 })
  }
  const bridge = arrive(e, 0.08, 0.42), by = lerp(hole[1] + hole[2], low, 0.5), bw = W * 0.21
  if (bridge > 0.04 && Hb > 34) { const x = mid(0.76), h = clamp(Hb * 0.045, 3, 13); e.fill({ paths: [curve([x - bw * 1.35, by, x - bw, by - h * 0.7, x + bw, by - h * 0.7, x + bw * 1.35, by, x + bw, by + h * 0.7, x - bw, by + h * 0.7], true, 2)], color: come(c, tone(e, dark, 0.15), bridge), color2: come(c, tone(e, dark, -0.5), bridge), grad: [0, by - h, 0, by + h], mat: Material.wood, bulge: 0.4, detail: 0.9, flow: { mode: 'angle', at: [0], force: 0.9 } }) }
  /* neck and head */
  if (g > 0.03) {
    const from = hole[1] - hole[2] * 1.02, air = e0.behind(clamp(world([neckAt(v.nut), v.nut])[1]!, 0, 790)), line_ = [neckAt(v.nut), v.nut, neckAt(lerp(v.nut, from, 0.5)), lerp(v.nut, from, 0.5), neckAt(from), Math.max(from, v.nut + 6)], wide = (t: number) => v.w * lerp(0.9, 1.12, t), head = path(headPts(g)), wood = tone(e, mix(e.role('wood'), dark, 0.35), 0)
    e.fill({ paths: [head], color: come(air, tone(e, wood, 0.45), g), color2: come(air, tone(e, wood, -0.45), g), grad: [v.neckX + lit * v.headW * 0.5, v.end, v.neckX - lit * v.headW * 0.5, v.nut], mat: Material.wood, bulge: 0.35, detail: 0.8, flow: { mode: 'angle', at: [Math.PI / 2], force: 0.8 } })
    e.line({ pts: path([...head, head[0]!, head[1]!]), width: line * 0.9, color: ink, alpha: g, closed: true, object: i })
    e.fill({ paths: [path(band(line_, wide))], color: come(air, tone(e, dark, 0.45), g), color2: come(air, tone(e, dark, -0.4), g), grad: [v.neckX + lit * v.w * 0.5, 0, v.neckX - lit * v.w * 0.5, 0], mat: Material.wood, bulge: 0.25, detail: 0.8, flow: { mode: 'angle', at: [Math.PI / 2], force: 0.95 } })
    const edge = band(line_, wide), h = edge.length / 2
    e.line({ pts: path(edge.slice(0, h)), width: line * 0.85, color: ink, alpha: g, object: i }); e.line({ pts: path(edge.slice(h)), width: line * 0.85, color: ink, alpha: g, object: i })
    // frets come closer together toward the body
    const fr = arrive(e, 0.2, 0.55) * g, long = from - v.nut, count = clamp(Math.round(long / 17), 0, 11), silver = mix(e.role('metal'), e.role('snow'), 0.5)
    if (fr > 0.05 && v.w > 9) for (let k = 1; k <= count; k++) { const t = (1 - 2 ** (-k / 9)) / (1 - 2 ** (-(count + 0.6) / 9)), yy = v.nut + long * t, x = neckAt(yy), w = v.w * lerp(0.44, 0.55, t); e.line({ pts: path([x - w, yy, x + w, yy]), width: 2.6, color: tone(e, silver, 0), alpha: 0.8 * fr, role: 'detail', object: i }) }
    // pegs
    if (fr > 0.05 && v.headW > 13) { const pegs = [0.3, 0.55, 0.8].flatMap((t) => [-1, 1].map((s) => { const yy = lerp(v.nut, v.end, t), h = v.headW * 0.5 * lerp(1, 0.9, t); return ellipse(neckAt(yy) + s * (h + v.headW * 0.1), yy, v.headW * 0.12, v.headW * 0.09, 0, 12) })); e.fill({ paths: pegs, color: come(air, tone(e, silver, 0.4), fr), color2: come(air, tone(e, silver, -0.5), fr), grad: [v.neckX - v.headW, 0, v.neckX + v.headW, 0], mat: Material.object, bulge: 0.5, detail: 0.95 }) }
    // strings from the pegs over the hole to the bridge
    const st = Math.max(v.strings > 1 ? 1 : 0, arrive(e, 0.15, 0.5)) * g, many = clamp(v.strings > 1 ? v.strings : v.w > 24 ? 6 : v.w > 15 ? 4 : 3, 2, 6)
    if (st > 0.05) for (let k = 0; k < many; k++) { const u = many > 1 ? (k / (many - 1)) * 2 - 1 : 0, a: [number, number] = [neckAt(v.nut) + u * v.w * 0.33, lerp(v.nut, v.end, 0.25)], z: [number, number] = [mid(0.76) + u * Math.max(v.w * 0.4, bw * 0.55), by]; e.line({ pts: path([a[0], a[1], z[0], z[1]]), width: clamp(W * 0.006, 2.4, 3.4), color: tone(e, silver, 0.7), alpha: 0.85 * st, role: 'detail', object: i }) }
  }
  rest(e0, o, i, c, (k, s) => v.used.has(k) || !s.thin)
}
