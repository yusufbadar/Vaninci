/**
 * One dot, one ring, one small shape, and nothing on the board that says what it is. The builders make a bead, a ball or
 * a block of it; he would have found his own world in it. On the pond a dot is a water lily and a ring an island of them round a
 * piece of mirrored sky, in the harbour a dot is a rowing boat and a disc the sun itself, on the winter field both are stacks of wheat.
 */
import { chroma, lch, mix, shade } from '../../color.ts'
import type { Look } from '../../style.ts'
import type { Light, Path, RGB, Scene } from '../../types.ts'
import { Mark } from './brushes.ts'
import { fullness } from './mend.ts'
import type { Mode } from './palette.ts'
import { within } from './shapes.ts'
import type { Touches } from './studio.ts'

/** `c` is null for a black pencil: the colour is his to choose. */
interface Spot { x: number; y: number; s: number; c: RGB | null }
export interface Lone {
  lilies: Spot[]; boats: Spot[]
  rings: { p: Path; c: RGB | null }[]
  /** middle, foot, breadth */
  stacks: { x: number; foot: number; w: number; c: RGB | null }[]
  sun: (Light & { c: RGB | null }) | null
  /** whose place they take */
  of: Set<number>
}

/** Everywhere about as far from its middle: a circle, however shakily drawn. */
function roundish(o: Scene['objects'][number]): boolean {
  const p = o.outline!, { x, y, w, h } = o.box, n = p.length / 2, away = (q: number) => Math.hypot((p[q * 2]! - x) / w - 0.5, (p[q * 2 + 1]! - y) / h - 0.5)
  if (w / h < 0.72 || w / h > 1.4) return false
  let mean = 0, off = 0
  for (let q = 0; q < n; q++) mean += away(q) / n
  for (let q = 0; q < n; q++) off += (away(q) - mean) ** 2 / n
  return Math.sqrt(off) / mean < 0.075
}
/** A ring, a square, a leaf: a wreath of lilies can show them. A crown has bays, and laid out in lilies nobody would find it again. */
const whole = (p: Path) => fullness(p) > 0.88
/** how long the way round it is */
const winding = (p: Path) => { let r = 0; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) r += Math.hypot(p[i]! - p[j]!, p[i + 1]! - p[j + 1]!); return r }
const ellipse = (x: number, y: number, rx: number, ry: number): Path => new Float32Array(Array.from({ length: 96 }, (_, k) => (k % 2 ? y + ry * Math.sin(((k >> 1) / 48) * 2 * Math.PI) : x + rx * Math.cos(((k >> 1) / 48) * 2 * Math.PI))))

/** What stands alone on the board, and what he makes of it. `threads`: strokes painted as strokes, `parts`: marks on a thing (stage.ts). `far`: where the land or the sea ends. */
export function lone(scene: Scene, look: Look, mode: Mode, threads: Set<number>, word: boolean, far: number, parts: ReadonlyMap<number, number>): Lone {
  const out: Lone = { lilies: [], boats: [], rings: [], stacks: [], sun: null, of: new Set() }
  if (scene.imagination < 0.3 || word) return out
  if (scene.mood === 'landscape' || scene.mood === 'seascape') { // a disc in the open air, clear of everything: what else could it be
    const o = scene.lights.some((l) => l.kind === 'sun' || l.kind === 'moon') ? -1 : scene.objects.findIndex((q, i) => q.kind === 'form' && !!q.outline && !threads.has(i) && !parts.has(i) && q.strokes.every((k) => scene.strokes[k]!.thin) && roundish(q) && q.box.y + q.box.h < scene.horizon - 6 && !scene.objects.some((u, j) => j !== i && u.box.x < q.box.x + q.box.w + 8 && u.box.x + u.box.w > q.box.x - 8 && u.box.y < q.box.y + q.box.h + 8 && u.box.y + u.box.h > q.box.y - 8 && !(u.kind === 'cloud' || u.kind === 'bird')))
    if (o >= 0) { const { box: b, strokes } = scene.objects[o]!, s = scene.strokes[strokes[0]!]!; out.sun = { x: b.x + b.w / 2, y: b.y + b.h / 2, r: (b.w + b.h) / 4, kind: scene.night > 0.5 ? 'moon' : 'sun', c: s.neutral ? null : look.tint(s.color) }; out.of.add(o) }
    return out
  }
  if (scene.mood !== 'abstract') return out
  const seen = scene.objects.map((o, i) => { const only = o.strokes.length === 1 ? scene.strokes[o.strokes[0]!]! : undefined, { x, y, w, h } = o.box; return { i, o, s: only, x: x + w / 2, y: y + h / 2, w, h, size: Math.max(w, h), dot: !!only?.thin && Math.max(w, h) < 14 } })
  // two dots on a shape are its eyes, the cherries of a cake no boats that sail over it; only on the round pond of Giverny lilies may lie in a ring
  const pool = (q: (typeof seen)[number]) => mode === 'giverny' && q.o.kind === 'form' && !!q.o.outline && q.size >= 46 && roundish(q.o), beside = (k: (typeof seen)[number], q: (typeof seen)[number], d: number) => Math.abs(k.x - q.x) < (k.w + q.w) / 2 + d && Math.abs(k.y - q.y) < (k.h + q.h) / 2 + d
  const ponds = new Set<number>(); for (const q of seen) { const by = parts.get(q.i); if (by !== undefined && pool(q) && seen.every((k) => k === q || parts.get(k.i) !== by || (k.s && k.size < 46))) ponds.add(by) }
  const part = (k: (typeof seen)[number]) => { const by = parts.get(k.i); return by !== undefined && !ponds.has(by) }
  const held = (k: (typeof seen)[number]) => part(k) || seen.some((q) => q !== k && !pool(q) && ((q.size > 2.2 * k.size && Math.abs(k.x - q.x) < q.w / 2 && Math.abs(k.y - q.y) < q.h / 2) || (q.size > 1.4 * k.size && beside(k, q, 12))))
  /** on the winter field a low sun would stand behind the hills, 78 high: down there it is a stack at the edge of the wood, and in the harbour a boat under the far shore */
  const high = mode === 'haystack' ? far - 78 : far - 20, edge = far + 26
  const dots: typeof seen = []
  for (const k of seen) { if (dots.length > 24) break; if ((k.dot || (k.o.kind === 'form' && k.o.outline && k.s?.thin && k.size < 46)) && !held(k)) dots.push(k) } // more than two dozen are a pattern, however many more
  if (dots.length <= 24) for (const k of dots) {
    const c = k.s!.neutral ? null : look.tint(k.s!.color), s = Math.max(k.size / 30, 0.92 + k.s!.size / 60)
    if (mode === 'giverny') out.lilies.push({ x: k.x, y: k.y, s, c })
    else if (k.y + (mode === 'haystack' ? Math.max(19, k.size / 2) : 0) < high && !out.sun) out.sun = { x: k.x, y: k.y, r: Math.max(19, k.size / 2), kind: scene.night > 0.5 ? 'moon' : 'sun', c }
    else if (k.y < high - 60) continue // a second sun
    else if (mode === 'sunrise') out.boats.push({ x: k.x, y: Math.max(k.y, far + 16), s, c })
    else { const y = Math.max(k.y, edge - 21), w = (62 + 0.30 * (y - far)) * s; out.stacks.push({ x: k.x, foot: y + w * 0.34, w, c }) }
    out.of.add(k.i)
  }
  const plain = seen.filter((k) => k.o.kind === 'form' && !!k.o.outline && !!k.s?.thin && !threads.has(k.i) && !part(k) && !out.of.has(k.i) && k.size >= 46 &&
    // with another shape on it or against it, it is part of something
    !seen.some((q) => q !== k && !out.of.has(q.i) && q.size > 0.35 * k.size && beside(k, q, 12)) &&
    // a hand or a key laid out in lilies, or thatched, would be a hand no more
    (roundish(k.o) || (winding(k.o.outline) <= 1.15 * 2 * (k.w + k.h) && whole(k.o.outline))))
  /** where one thing stands in the pond with a body of its own, the tower beside it stands there too, and is no wreath */
  const company = seen.some((q) => q.size >= 46 && q.o.kind === 'form' && !!q.o.outline && !threads.has(q.i) && !out.of.has(q.i) && !plain.includes(q))
  for (const k of plain) {
    const p = k.o.outline!, c = k.s!.neutral ? null : look.tint(k.s!.color), round = roundish(k.o)
    if (mode !== 'giverny' && seen.some((q) => q !== k && q.size < 0.8 * k.size && Math.abs(q.x - k.x) < k.w * 0.45 && Math.abs(q.y - k.y) < k.h * 0.45)) continue // a stack or a sun with two eyes and a mouth was going to be a face
    if (mode === 'giverny') { if (company && !ponds.has(k.i)) continue; out.rings.push({ p: round ? ellipse(k.x, k.y, k.w / 2, k.h / 2) : p, c }) /* many people go twice round */ }
    else if (round && !out.sun && (mode === 'sunrise' ? k.y < 560 : k.y + k.h * 0.3 < high || (k.size > 150 && k.y < far))) out.sun = { x: k.x, y: k.y, r: (k.w + k.h) / 4, kind: scene.night > 0.5 ? 'moon' : 'sun', c }
    else if (mode === 'haystack' && k.y + k.h / 2 > (round ? high - 40 : far + 40) && k.w / k.h > 0.6 && k.w / k.h < 2.6) out.stacks.push({ x: k.x, foot: Math.max(edge, k.y + k.h / 2), w: Math.min(k.w * 1.04, k.h * 1.45), c })
    else continue
    out.of.add(k.i)
  }
  if (out.sun) { const sea = seaUnder(out, far); out.boats = out.boats.filter((b) => b.y > sea + 14) } // nobody rows across the sun
  return out
}
/** A big sun has just come up out of the sea. */
export const seaUnder = (l: Lone, far: number) => (l.sun ? Math.max(far, Math.min(610, l.sun.y + l.sun.r * 0.94)) : far)

/** Lilies and boats; stacks and the sun belong to the ground and to the light, and stage.ts sets them up. */
export function paintLone(t: Touches, scene: Scene, look: Look, l: Lone, air: (foot: number) => (c: RGB) => RGB) {
  const n = scene.night, role = (r: Parameters<Look['role']>[0]) => look.role(r, n)
  if (l.lilies.length || l.rings.length) {
    const { pad, blossom } = lilyHand(t, scene, look)
    for (const [k, { p, c }] of l.rings.entries()) {
      // a piece of sky lies in the ring: his pale streaks of 1907, rose and cream between periwinkle, laid level and torn at their ends
      const xs = p.filter((_, q) => q % 2 === 0), ys = p.filter((_, q) => q % 2 === 1), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys)
      const dusk = (q: RGB) => mix(q, role('shadow'), 0.55 * n), sky = (c ? [mix(c, role('cloud'), 0.62), mix(c, role('cloud'), 0.35), mix(c, role('water'), 0.25), mix(c, role('water'), 0.55)] : [lch(0.87, 0.040, 72), lch(0.80, 0.058, 18), lch(0.74, 0.060, 318), lch(0.67, 0.072, 268)]).map(dusk)
      const wash = (key: number, n: number, reach: number, thick: number, put: (x: number, y: number, hw: number, wid: number, glow: number, r: () => number) => void) => { for (let i = 0; i < n; i++) {
        const rnd = t.from(scene.seed + 52000 + k * 977 + key + i * 31), x = x0 + (x1 - x0) * rnd(), y = y0 + (y1 - y0) * ((i + rnd()) / n), wide = reach * (0.6 + 0.9 * rnd()), hw = [1, 0.6, 0.34].map((q) => q * wide).find((q) => within(p, x - q * 0.62, y) && within(p, x + q * 0.62, y)), u = (x - x0) / (x1 - x0), v = (y - y0) / (y1 - y0)
        if (hw) put(x, y, hw, thick * (0.7 + 0.6 * rnd()) * (0.8 + 0.4 * v), 0.5 + 0.5 * Math.sin(u * 5.2 + 0.8 + 1.4 * Math.sin(v * 3 + k)) * Math.cos(v * 3.6 - 1.1), rnd)
      } }, area = (x1 - x0) * (y1 - y0), pick = (q: number) => sky[Math.max(0, Math.min(3, Math.floor(q)))]!
      wash(0, Math.min(420, area / 520), 48, 19, (x, y, hw, wid, glow, r) => t.put({ x, y, len: hw * 2, wid, ang: (r() - 0.5) * 0.16, bend: (r() - 0.5) * 0.3, brush: r() < 0.6 ? Mark.scrub : Mark.drag, c: pick(3.9 - 3.2 * glow + (r() - 0.5) * 1.2), c2: pick(3.4 - 2.6 * glow), sink: 0.22, alpha: 0.85, dry: 0.55, height: 0.6, move: 2 }))
      wash(20011, Math.min(300, area / 760), 30, 8.5, (x, y, hw, wid, glow, r) => { if (r() < 0.25 + 0.7 * glow) t.put({ x, y, len: hw * 2, wid, ang: (r() - 0.5) * 0.14, bend: (r() - 0.5) * 0.3, brush: r() < 0.55 ? Mark.touch : Mark.drag, c: pick(2.3 - 2.3 * glow + (r() - 0.5) * 1.4), c2: pick(2.6 - 2 * glow), alpha: 0.95, dry: 0.48, height: 1.2, move: 4 }) })
      // the island: leaves along the line, far ones small, and a flower on every fourth or so
      const at: [number, number, number, number, number][] = []
      let gone = 0, next = 0, i = 0
      for (let q = 0; q < p.length; q += 2) {
        const ax = p[q]!, ay = p[q + 1]!, bx = p[(q + 2) % p.length]!, by = p[(q + 3) % p.length]!, d = Math.hypot(bx - ax, by - ay)
        for (; next <= gone + d; i++) { const u = d ? (next - gone) / d : 0, x = ax + (bx - ax) * u, y = ay + (by - ay) * u, r = 13 + 31 * Math.max(0, y) / 800, rnd = t.from(scene.seed + 53000 + k * 977 + i * 37), a = rnd(), b = rnd(), e = rnd(); if (e > 0.04) at.push([x + (a - 0.5) * r * 1.1, y + (b - 0.5) * r * 0.7, r * (0.72 + 0.55 * e), a, b]); next += r * (0.55 + 0.45 * b) }
        gone += d
      }
      at.sort((a, b) => a[1] - b[1])
      for (const [q, [x, y, r, a, b]] of at.entries()) { t.from(scene.seed + 54000 + k * 977 + q * 13); pad(x, y, r, Math.max(0.05, y / 800), a, b) }
      for (const [q, [x, y, r, a, b]] of at.entries()) if ((q * 0.618 + 0.2) % 1 < 0.28) { t.from(scene.seed + 55000 + k * 977 + q * 13); blossom(x, y - r * 0.2, r * (0.80 + 0.25 * b), a, c && chroma(c) > 0.03 ? c : null) }
    }
    for (const { x, y, s, c } of l.lilies) { // a flower with its leaves, larger than its neighbours: it is what somebody drew
      const near = Math.max(0.08, Math.min(1, y / 800)), r = (11 + 30 * near) * 1.34 * s, key = scene.seed + 51000 + Math.round(x) * 7 + Math.round(y) * 1013, rnd = t.from(key), spin = rnd() < 0.5 ? -1 : 1
      for (const [k, [dx, dy, g]] of ([[-0.95, -0.16, 0.74], [0.98, -0.05, 0.86], [-0.42, 0.30, 0.98], [0.62, 0.44, 0.72]] as const).entries()) { t.from(key + 11 + k); pad(x + spin * dx * r, y + dy * r, r * g * (0.92 + 0.16 * rnd()), Math.max(0.43, near), rnd(), rnd() * 0.86) }
      t.from(key + 29); blossom(x, y - r * 0.22, (9 + 21 * near) * 2.15 * s, 0.30 + 0.4 * rnd(), c)
    }
  }
  for (const { x, y, s, c } of l.boats) { const near = shade(mix(role('foliageDark'), role('foliage'), 0.30), -0.05 * (1 - n)), f = air(y + 130); skiff(t, scene.seed + Math.round(x), x, y, (0.62 + 0.0021 * Math.max(0, y - 318)) * s, f(c ? mix(shade(c, -0.12), near, 0.35) : near)) }
}

/** A great disc of sun: the brush goes round and round from the rim to the middle, wet in wet, a little lighter where the fog thins. */
export function swirl(t: Touches, key: number, l: { x: number; y: number; r: number }, c: RGB, glow: RGB, ember: RGB, mist: RGB) {
  const rnd = t.from(key), w = Math.min(30, 5 + l.r * 0.16), at = (a: number, r: number) => [l.x + Math.cos(a) * r, l.y + Math.sin(a) * r] as const, per = (w * 0.66) / (2 * Math.PI)
  for (let a = -2.2, r = l.r - w * 0.5; r > w * 0.2;) {
    const da = Math.min(1.05, (46 + 58 * rnd()) / r), wobble = (rnd() - 0.5) * w * 0.22, [ax, ay] = at(a - 0.05, r + wobble), [mx, my] = at(a + da / 2, r - (per * da) / 2 + wobble), [bx, by] = at(a + da + 0.05, r - per * da + wobble), v = rnd(), low = (my - l.y) / l.r
    t.put({ x: mx, y: my, len: Math.hypot(bx - ax, by - ay) * (1 + (da * da) / 24), wid: w * (0.85 + 0.35 * v), ang: Math.atan2(by - ay, bx - ax), bend: Math.atan2(Math.sin(Math.atan2(by - my, bx - mx) - Math.atan2(my - ay, mx - ax)), Math.cos(Math.atan2(by - my, bx - mx) - Math.atan2(my - ay, mx - ax))), brush: v < 0.6 ? Mark.touch : v < 0.85 ? Mark.scrub : Mark.drag, c: mix(c, v < 0.5 ? glow : ember, (v < 0.5 ? 0.06 + 0.30 * rnd() : 0.10 + 0.20 * rnd()) * (1 - 0.35 * low)), c2: mix(c, glow, 0.12), dry: 0.30, height: 1.1 })
    r -= per * da * 0.92; a += da * 0.92
  }
  if (l.r > 60) for (let k = 0; k < 9; k++) { // a bank of mist drifts across its foot
    const u = rnd(), v = 0.42 + 0.52 * ((k + rnd()) / 9), half = l.r * Math.sqrt(1 - v * v)
    t.put({ x: l.x + (u - 0.5) * half * 1.5, y: l.y + v * l.r, len: half * (0.8 + 0.8 * rnd()), wid: 7 + l.r * 0.07 * rnd(), ang: (rnd() - 0.5) * 0.10, brush: rnd() < 0.6 ? Mark.scrub : Mark.drag, c: mist, sink: 0.35, alpha: 0.30 + 0.45 * (v - 0.4), dry: 0.7, height: 0.5, move: 3 })
  }
}

/** A rowing boat and the two men in it, as they lie in the fog of Le Havre: heavy, the darkest thing in the picture. */
export function skiff(t: Touches, key: number, x: number, y: number, s: number, c: RGB) {
  const rnd = t.from(key), put = (dx: number, dy: number, len: number, wid: number, ang: number, dl: number, dry = 0.34, bend = 0) => t.put({ x: x + dx * s, y: y + dy * s, len: len * s, wid: wid * s, ang, bend, brush: wid < 5 ? Mark.line : Mark.touch, c: shade(c, dl + (rnd() - 0.5) * 0.02), c2: shade(c, dl + 0.05), dry, height: 1.1 })
  // the hull is three wet pulls, the middle one nearly black; one man stands at the oar, one sits
  put(-22, -29, 30, 17, 4.72, 0.01, 0.2); put(-22, -31, 40, 12, 1.60, 0, 0.2); put(-21, -51, 14, 11, 1.45, -0.01, 0.2); put(-31, -30, 38, 4, 2.10, 0.02)
  put(4, -20, 24, 17, 4.75, 0.02, 0.2); put(5, -32, 12, 10.5, 1.3, 0.01, 0.2)
  put(0, -6, 106, 22, 0.035, 0.02, 0.22, 0.06); put(1, 9, 98, 20, -0.01, 0.045, 0.28, -0.10); put(4, 1, 92, 17, 0.02, -0.06, 0.18)
  // below it the same dark in lobes, more to the left and wider apart the deeper they lie
  for (const [k, [dx, dy, len, wid]] of ([[-24, 22, 30, 11], [27, 21, 30, 10], [-4, 33, 44, 10], [-30, 42, 30, 15], [10, 47, 46, 9], [-20, 60, 34, 9], [6, 73, 24, 7], [-16, 85, 18, 6]] as const).entries()) t.put({ x: x + (dx + (rnd() - 0.5) * 8) * s, y: y + dy * s, len: len * s, wid: wid * s, ang: (rnd() - 0.5) * 0.3, bend: (rnd() - 0.5) * 0.5, brush: k % 3 ? Mark.comma : Mark.touch, c: shade(c, 0.02 + 0.012 * k + (k === 3 ? -0.03 : 0)), alpha: 0.95 - k * 0.06, dry: 0.36 + k * 0.03, height: 0.9, move: 3 })
}

/** One leaf and one flower. */
export function lilyHand(t: Touches, scene: Scene, look: Look) {
  const n = scene.night, role = (r: Parameters<Look['role']>[0]) => look.role(r, n)
  // measured on his ponds: emerald, sap green, a little yellow-green, mint and cream lights, salmon rims, near-black blue between the leaves
  const dusk = (c: RGB) => mix(c, role('shadow'), 0.62 * n), tube = (L: number, C: number, h: number) => dusk(lch(L, C, h))
  const emerald = tube(0.60, 0.105, 157), sap = tube(0.50, 0.090, 148), lime = tube(0.74, 0.120, 122), mint = tube(0.79, 0.045, 160), white = tube(0.88, 0.022, 130), lilac = tube(0.72, 0.045, 310), salmon = tube(0.76, 0.080, 45), deep = tube(0.34, 0.060, 245)
  const cream = tube(0.90, 0.035, 75), pink = tube(0.78, 0.085, 5), crimson = tube(0.52, 0.170, 14), magenta = tube(0.50, 0.150, 345), gold = tube(0.84, 0.120, 92)
  return { pad, blossom }
  function pad(x: number, y: number, r: number, near: number, a: number, b: number) {
    const flat = 0.20 + 0.14 * near, tilt = (a - 0.5) * 0.12, leaf = b < 0.34 ? emerald : b < 0.52 ? sap : b < 0.60 ? lime : b < 0.88 ? mix(emerald, mint, 0.55) : lilac, rim = a < 0.45 ? mint : a < 0.7 ? white : a < 0.88 ? salmon : lilac
    if (near < 0.42) { // far away a leaf is one flat touch, its dark under it, now and then a light on top
      t.put({ x: x + r * 0.15, y: y + r * flat * 0.9, len: r * 2.3, wid: Math.max(3, r * 0.36), ang: tilt, brush: Mark.touch, c: deep, alpha: 0.85, dry: 0.45, height: 0.4 })
      t.put({ x, y, len: r * 2.2, wid: Math.max(3, r * 0.42), ang: tilt, brush: a < 0.6 ? Mark.touch : Mark.drag, c: leaf, c2: mix(leaf, mint, 0.4), dry: 0.55, height: 1 })
      if (a > 0.40) t.put({ x: x + r * (b - 0.5), y: y - r * 0.24, len: r * 1.3, wid: Math.max(2.4, r * 0.3), ang: -tilt - 0.1, brush: Mark.comma, c: a > 0.62 ? rim : a > 0.5 ? lime : sap, dry: 0.5, height: 1.1 })
      return
    }
    // near by: dark water round it, a pale or salmon rim, the green laid off-centre inside it, loose strokes across that overshoot the leaf
    const c = (a * 7.3 + b * 3.1) % 1, d = (a * 3.7 + b * 9.7) % 1, side = c < 0.5 ? 1 : -1
    t.put({ x: x + r * 0.08, y: y + r * flat * 0.66, len: r * 2.3, wid: r * flat * 1.9, ang: tilt, brush: Mark.leaf, c: deep, c2: shade(deep, 0.06), alpha: 0.75, dry: 0.7, height: 0.4 })
    if (c > 0.16) t.put({ x, y, len: r * (1.9 + 0.3 * d), wid: r * flat * 2.2, ang: tilt, brush: c < 0.6 ? Mark.leaf : Mark.scrub, c: rim, c2: mix(rim, leaf, 0.5), dry: 0.5, height: 1.3 })
    t.put({ x: x + side * r * 0.16 * d, y: y - r * flat * 0.22 * (c - 0.3), len: r * (1.25 + 0.5 * d), wid: r * flat * (1.2 + 0.7 * c), ang: tilt + side * 0.10 * d - 0.04, brush: d < 0.6 ? Mark.leaf : Mark.touch, c: leaf, c2: mix(leaf, b < 0.5 ? mint : sap, 0.5), dry: 0.45, height: 1.2 })
    t.put({ x: x - side * r * (0.15 + 0.3 * b), y: y + r * flat * 0.34, len: r * (0.8 + 0.5 * c), wid: r * flat * 0.62, ang: tilt - side * 0.26, bend: -side * 0.30, brush: Mark.comma, c: b < 0.45 ? sap : emerald, c2: d < 0.4 ? deep : leaf, dry: 0.5, height: 1.1 })
    t.put({ x: x + side * r * 0.22, y: y - r * flat * 0.34, len: r * (0.7 + 0.6 * d), wid: r * flat * 0.56, ang: tilt - 0.30 + 0.5 * d, bend: 0.25, brush: Mark.touch, c: mix(leaf, white, 0.35 + 0.4 * c), c2: mint, dry: 0.55, height: 1.5 })
    if (d > 0.35) t.put({ x: x + r * (c - 0.5) * 1.2, y: y - r * flat * 0.1, len: r * (0.9 + 0.7 * d), wid: Math.max(2.2, r * 0.10), ang: tilt + side * (0.32 + 0.3 * c), bend: side * 0.15, brush: Mark.drag, c: d > 0.7 ? salmon : d > 0.5 ? white : sap, dry: 0.6, height: 1.6 })
    if (c > 0.25) t.put({ x: x + r * 0.24, y: y + r * flat * (0.92 + 0.3 * d), len: r * (1.0 + 0.5 * c), wid: Math.max(2.4, r * 0.15), ang: tilt - 0.16, bend: -0.40, brush: Mark.drag, c: c > 0.62 ? salmon : white, c2: rim, dry: 0.62, height: 1.6 })
    if (d < 0.5) t.put({ x: x - r * 0.25, y: y - r * flat * 1.05, len: r * 1.1, wid: Math.max(2.4, r * 0.14), ang: tilt - 0.05, bend: 0.36, brush: Mark.drag, c: d < 0.25 ? white : lime, c2: rim, dry: 0.62, height: 1.5 })
    if (c < 0.3) t.put({ x: x - side * r * 0.72, y: y + r * flat * 0.1, len: r * 0.7, wid: r * flat * 0.7, ang: tilt + side * 0.5, brush: Mark.comma, c: deep, c2: sap, dry: 0.5, height: 0.5 }) // the notch
  }
  function blossom(x: number, y: number, s: number, seed: number, own: RGB | null = null) { // no drawn petals: a ball of stiff dabs, red below, nearly white on top, and the same ball upside down in violet-red
    const yellow = seed > 0.8, face = own ? mix(own, cream, 0.55) : yellow ? mix(gold, cream, 0.35) : seed > 0.45 ? cream : mix(cream, pink, 0.4), heart = own ? shade(own, -0.12) : yellow ? mix(crimson, gold, 0.45) : crimson, rose = own ?? pink, some = (k: number, m: number) => (k * 0.618 + seed * m) % 1
    for (let k = 0; k < 4; k++) t.put({ x: x + s * 0.55 * (some(k, 5) - 0.5), y: y + s * (0.52 + 0.17 * k), len: s * (0.95 - 0.13 * k), wid: s * 0.27, ang: 0.35 * (some(k, 9) - 0.5), brush: k % 2 ? Mark.drag : Mark.touch, c: own ? shade(own, -0.14 + 0.05 * (k % 2)) : k % 2 ? mix(magenta, crimson, 0.5) : magenta, c2: own ? shade(own, -0.05) : mix(magenta, k ? pink : crimson, 0.4), alpha: 0.95 - 0.1 * k, dry: 0.4 + 0.08 * k, height: 0.9 })
    t.put({ x: x + s * 0.08, y: y + s * 0.30, len: s * 1.15, wid: s * 0.30, ang: 0.06, brush: Mark.touch, c: deep, dry: 0.3, height: 0.5 })
    for (let k = 0; k < 24; k++) { // dabs that lean outwards and cross each other: red at the root, cream and white on top, laid last
      const up = k / 23, u = some(k, 13) * 2 - 1, v = some(k, 29), w = some(k, 41), dx = u * 0.60 * Math.sqrt(1 - 0.6 * up * up), col = k < 6 ? mix(heart, rose, 0.4 * (k % 2)) : k < 14 ? mix(rose, face, 0.09 * (k - 5)) : k % 5 === 1 ? mix(face, rose, 0.7) : k % 7 === 3 ? mix(face, heart, 0.45) : face
      t.put({ x: x + s * dx, y: y + s * (0.17 - 0.40 * up + 0.35 * dx * dx + 0.14 * (v - 0.5)), len: s * (0.30 + 0.17 * v), wid: s * (0.26 - 0.06 * up), ang: -Math.PI / 2 + dx * 1.2 + 1.5 * (w - 0.5), bend: 0.8 * (v - 0.5), brush: k % 4 === 3 ? Mark.bead : k % 3 ? Mark.touch : Mark.comma, c: shade(col, 0.025 * (k % 4) - 0.04), c2: k > 13 ? shade(face, 0.05) : mix(col, rose, 0.5), dry: 0.42, height: 2.3 })
    }
  }
}
