/**
 * What a visitor begins with: a few free lines and dots, and nothing else. A line is a branch in spring, for he painted white
 * blossom on crooked wood against the bare sky (Almond Blossom, 1890; its grammar, not its layout). Twigs and flowers come out
 * of it at fixed distances from where it began, so they stay where they are, and open while the line still grows. In
 * Saint-Rémy it blooms in his night, where a dot is a star; in Arles and on paper it stands in open air, and a dot is a sunflower.
 */
import { chroma, deltaE, hex, hue, mix, rng, shade, toLab } from '../../color.ts'
import { curve, path } from '../../shapes.ts'
import type { Look } from '../../style.ts'
import { BOARD_H, BOARD_W, Material, type CleanStroke, type Fill, type Line, type RGB, type Scene } from '../../types.ts'
import { type Dab, type Dabs, jit } from './dabs.ts'
import { Foot } from './hand.ts'
import { nib } from './lines.ts'
import { isDot, joinedUp, runOf, winds, type Word, wordsOf } from './letters.ts'
import type { Rope, Tubes } from './marks.ts'
import type { ModeId } from './paintbox.ts'
import { whirlOf } from './whirl.ts'

/** Open air by day. Saint-Rémy needs it only when somebody begins in a blue that would drown in his night. */
const SKY: Record<ModeId, { air: [string, string]; tubes: string[] }> = {
  saintremy: { air: ['#4b8f9b', '#6fb0a9'], tubes: ['#3b7c8e', '#76b5b1', '#92c6ba', '#589aaa', '#88bda4', '#66a69e'] },
  arles: { air: ['#5594bd', '#a5cfd3'], tubes: ['#3b7fb0', '#9cc9d8', '#dfe8dc', '#74aacb', '#c9dfc4', '#86b6c9'] },
  reed: { air: ['#e6e6d6', '#dfe2d2'], tubes: [] },
}
const DAYWOOD: Tubes = { main: hex('#75785a'), light: hex('#c0b27e'), deep: hex('#3d525e'), edge: hex('#1f2c49') }, NIGHTWOOD: Tubes = { main: hex('#4f6460'), light: hex('#a3ab86'), deep: hex('#263c55'), edge: hex('#131c38') }
/** the wood that writes in his night, and the wood of the smallest writing: pale at night, dark by day */
const VINE: Tubes = { ...NIGHTWOOD, main: hex('#93a184'), light: hex('#e2e0ad'), deep: hex('#46605f') }, PALE: Tubes = { ...NIGHTWOOD, main: hex('#e6e2b2'), light: hex('#f6f0cc'), deep: hex('#a9b18a') }, DUSK: Tubes = { main: hex('#38454c'), light: hex('#6d7460'), deep: hex('#22314a'), edge: DAYWOOD.edge }
const blend = (a: Tubes, b: Tubes, k: number): Tubes => (k <= 0 ? a : { main: mix(a.main, b.main, k), light: mix(a.light, b.light, k), deep: mix(a.deep, b.deep, k), edge: a.edge })
const woodFor = (mode: ModeId, turns: number, tiny: number) => (mode === 'saintremy' ? blend(blend(NIGHTWOOD, VINE, turns), PALE, tiny) : blend(DAYWOOD, DUSK, tiny))
const smooth = (t: number) => { const k = Math.min(1, Math.max(0, t)); return k * k * (3 - 2 * k) }
const SUN = [-0.62, -0.78] as const, NIGHT = hex('#3a5f98'), NOON = hex('#74aacb')
/** Blue on his night is lifted until it stands, and on the air of Arles it is deepened. */
export const seen = (c: RGB, mode: ModeId) => (mode === 'saintremy' && deltaE(c, NIGHT) < 0.2 ? shade(c, 0.2) : mode === 'arles' && deltaE(c, NOON) < 0.22 ? shade(c, -0.2) : c)

const meets = (o: CleanStroke, x: number, y: number) => { for (let i = 0; i < o.pts.length; i += 2) if (Math.hypot(o.pts[i]! - x, o.pts[i + 1]! - y) < 34) return true; return false }
/** How much a line turns back on itself: 0 a branch .. 1 writing. */
const turnsOf = (q: CleanStroke) => smooth((runOf(q.pts) / Math.max(20, Math.hypot(q.box.w, q.box.h)) - 1.5) / 0.9)
/** Pencil, brown and green are wood; blossom on wood of any other colour takes something of it. */
const isWood = (q: CleanStroke) => { const h = hue(q.color), C = chroma(q.color); return q.neutral || C < 0.05 || (h > 110 && h < 165) || (h > 30 && h <= 110 && C < 0.115 && toLab(q.color)[0] < 0.66) }
/**
 * One or two open lines, a third, and up to eight when each further one grows out of an earlier one; and dots, as many as come.
 * Joined-up writing is a vine, however many words there are. Printed letters are no wood: `words` are painted by themselves.
 */
export function freeLines(scene: Scene, words = wordsOf(scene)): CleanStroke[] {
  const written = new Set(words.flatMap((w) => w.strokes)), wound = (o: Scene['objects'][number]) => o.strokes.every((k) => whirlOf(scene.strokes[k]!) || written.has(scene.strokes[k]!))
  if (scene.mood !== 'abstract' || scene.objects.some((o) => o.kind !== 'line' && !wound(o))) return []
  const all = scene.strokes.filter((q) => q.tool !== 'eraser' && (written.has(q) || !whirlOf(q))), s = all.filter((q) => !isDot(q))
  if (s.some((q) => written.has(q) && q.object >= 0 && !joinedUp(q))) return []
  return s.length <= 8 && all.length <= 40 && all.every((q) => q.thin && (!q.closed || written.has(q))) && s.every((q, i) => written.has(q) || (words.length > 0 && q.object < 0) || (!winds(q) || (s.length < 3 && runOf(q.pts) < 5 * Math.hypot(q.box.w, q.box.h) + 40))
    && (i < 3 || s.slice(0, i).some((o) => meets(o, q.pts[0]!, q.pts[1]!) || meets(o, q.pts[q.pts.length - 2]!, q.pts[q.pts.length - 1]!)))) ? all : []
}

interface Flower { x: number; y: number; r: number; out: number; open: number; id: number; pink: boolean; own: RGB | null }
/** a flower to be: how long the line is when it comes, and the place and size it will have when all has grown */
interface Bloom extends Flower { d: number; X: number; Y: number; R: number }
export interface Spring { lines: Line[]; bloom(d: Dabs): void }
/** Nothing but air behind the first marks, and the tubes it is mixed from. */
export const openAir = (mode: ModeId): { sky: Fill[]; tubes: string[] } => ({ tubes: SKY[mode].tubes, sky: [{ type: 'fill', paths: [], color: hex(SKY[mode].air[0]), color2: hex(SKY[mode].air[1]), grad: [120, 0, 760, 800], mat: Material.sky, detail: 0.12 }] })

/** `done`: the pen has been lifted, and nothing about this line will change any more. A line that belongs to one of the `words` stays a letter */
export function spray(strokes: CleanStroke[], look: Look, im: number, seed: number, mode: ModeId, done: (s: CleanStroke) => boolean, words: Word[]): Spring {
  const pen = mode === 'reed', suns: Sun[] = [], lines: Line[] = [], bark: Knot[] = []
  const taken: Bloom[] = [], fits = (f: Bloom) => f.X > 14 && f.X < BOARD_W - 14 && f.Y > 14 && f.Y < BOARD_H - 14 && taken.length < 70 && taken.every((g) => Math.hypot(g.X - f.X, g.Y - f.Y) > (g.R + f.R) * 0.7)
  let stems = 0
  for (const s of strokes) {
    // a dot is a sunflower as soon as it is one: the first touch of a line looks the same
    const word = words.find((w) => w.strokes.includes(s)), dot = isDot(s)
    if (dot && done(s) && !word) { const x = s.box.x + s.box.w / 2, y = s.box.y + s.box.h / 2, r = rng(Math.round(x) * 131 + Math.round(y) * 7 + 3)
      // the first ones are large, and none grows into one that was there before
      const R = Math.max(20, Math.min((56 + 18 * r()) * (0.5 + 0.5 * im), ...suns.map((q) => (Math.hypot(q.x - x, q.y - y) - q.R) * 1.1)))
      suns.push({ x, y, R, ...sunflower(x, y, R, s.object, s.neutral ? null : look.tint(s.color), pen, lines, r) }); continue
    }
    const which = stems++, n = s.pts.length / 2, S = new Float32Array(n), object = s.object
    for (let i = 1; i < n; i++) S[i] = S[i - 1]! + Math.hypot(s.pts[i * 2]! - s.pts[i * 2 - 2]!, s.pts[i * 2 + 1]! - s.pts[i * 2 - 1]!)
    const at = (d: number): [number, number, number] => {
      let i = 0; while (i < n - 2 && S[i + 1]! < d) i++
      const j = Math.min(n - 1, i + 1), t = Math.min(1, Math.max(0, (d - S[i]!) / Math.max(1e-3, S[j]! - S[i]!))), a = Math.max(0, i - 2), b = Math.min(n - 1, j + 2)
      return [s.pts[i * 2]! + (s.pts[j * 2]! - s.pts[i * 2]!) * t, s.pts[i * 2 + 1]! + (s.pts[j * 2 + 1]! - s.pts[i * 2 + 1]!) * t, Math.atan2(s.pts[b * 2 + 1]! - s.pts[a * 2 + 1]!, s.pts[b * 2]! - s.pts[a * 2]!)]
    }
    // the wood: thickest where the visitor began, thinner the further it goes; a crayon colour tints it
    // the more a line turns back on itself, the more it is writing: then the wood is thinner than its letters are high, and catches more light in his night
    const box = s.box, run = n ? S[n - 1]! : 0, turns = word && dot ? Math.max(...word.strokes.map(turnsOf)) : turnsOf(s), full_ = 11.5 + 0.7 * Math.max(5, s.size * 1.2)
    const girth = word && dot ? Math.min(full_, word.girth) : full_ + (Math.min(full_, Math.max(4, Math.min(3 + 0.1 * box.h, box.h < 90 ? (0.42 * box.w * box.h) / Math.max(1, run) : 99))) - full_) * turns
    const tall = word && dot ? word.tall : box.h, tiny = turns * Math.min(1, Math.max(0, (80 - tall) / 45)), BARK = woodFor(mode, turns, tiny)
    const tint = s.neutral ? null : seen(look.tint(s.color), mode), own = tint && mode === 'saintremy' && turns > 0 ? shade(tint, 0.1 * turns) : tint, petal = own && !isWood(s) ? own : null, wood: Tubes = own ? { main: mix(BARK.main, own, 0.7), light: mix(BARK.light, own, 0.55), deep: mix(BARK.deep, shade(own, -0.2), 0.55), edge: BARK.edge } : BARK
    const id = seed * 31 + 700 + which * 97, toss = rng(id)() < 0.5 ? 1 : -1, knob = (k: number) => rng(id + 3000 + k * 7)() - 0.5
    // on a short line the blossom stays small: a letter must stay a letter. It swells as the line grows
    const maze = winds(s) || !!word, full = Math.min(1, 0.46 + run / 760) * (maze ? 0.8 : 1) * (1 - turns * Math.max(0, 1 - (box.h + 30) / 150)), found: Bloom[] = []
    // wood swells at its knots
    const thick = (d: number) => { const k = Math.floor(d / 46), f = d / 46 - k; return Math.max(-0.55, (which ? 0.3 : 0.95) - d / 620 + 0.85 * (knob(k) + (knob(k + 1) - knob(k)) * f * f * (3 - 2 * f))) }, wide = (d: number) => girth * (0.62 + 0.38 * thick(d)) * (pen ? 1 - 0.35 * turns : 1)
    if (pen) for (const e of [-1, 1]) { // two banks, the one from the light heavier
      const bank: number[] = []; for (let d = 0; d <= run; d += 7) { const [x, y, a] = at(d), w = e * wide(d) * 0.42; bank.push(x - Math.sin(a) * w, y + Math.cos(a) * w) }
      if (bank.length > 3) { const [, , a] = at(run / 2), dim = (-Math.sin(a) * SUN[0] + Math.cos(a) * SUN[1]) * e < 0; lines.push({ pts: path(bank), width: dim ? 8 : 5.4, color: wood.deep, role: 'contour', object }) }
    } else { const l: Rope = { pts: s.pts, from: s.raw, press: Float32Array.from(S, thick), width: Math.max(5, s.size * 1.2), color: own ?? BARK.deep, role: 'ink', object, tubes: wood, sun: SUN, ...(girth < full_ - 0.01 && { girth }) }; lines.push(l) }
    if (word && dot) { // the dot over an i is a knob of the same wood
      if (pen) { const x = box.x + box.w / 2, y = box.y + box.h / 2, l: Line = { pts: path([x - 2, y - 1, x + 2, y + 1]), width: 6, color: wood.deep, role: 'ink', object }; nib.set(l, Math.max(4, girth * 0.62)); lines.push(l) }
      continue
    }
    // bark: short bowed touches across it, as rings and scars
    if (im > 0.1) for (let k = 0; k < 160; k++) {
      const r = rng(id + 5003 + k * 11), d = 9 + k * 11 + 7 * r(); if (d > run - 4) break
      if (r() < 0.62) { const [x, y, a] = at(d); bark.push({ x, y, a: a + 1.5708 + 0.5 * (r() - 0.5), w: wide(d), id: id + 5003 + k * 11, own }) }
    }
    if (im > 0.2 && !maze) for (let k = 0; k < 18; k++) { // twigs
      const r = rng(id + k * 13), d = 52 + k * 78 + 36 * r(), grown = Math.min(1, (run - d) / 120)
      if (grown < 0.2) break
      if (r() > 0.45 + 0.6 * im) continue
      const [x, y, a] = at(d); let side = (k & 1 ? 1 : -1) * toss, w = a + side * (0.62 + 0.45 * r())
      if (Math.sin(w) > 0.55) { side = -side; w = a + side * (0.62 + 0.45 * r()) } // wood grows to the light
      const L = 50 + 84 * r(), pts0 = [x, y], tips: [number, number, number][] = []
      let u = x, v = y, sway = side
      for (let e = 0; e < 3; e++) { u += Math.cos(w) * L * (0.42 - 0.06 * e); v += Math.sin(w) * L * (0.42 - 0.06 * e); pts0.push(u, v); tips.push([u, v, w]); sway = -sway; w += sway * (0.34 + 0.5 * r()) } // crooked: each piece turns back
      if (u < 20 || u > BOARD_W - 20 || v < 20 || v > BOARD_H - 20) continue
      // it is drawn at the size it has reached; where its flowers go is settled at its full size
      const far = grown * full, pts = curve(pts0.map((q, i) => (i & 1 ? y + (q - y) * far : x + (q - x) * far)), false, 5), thin = 6.4 - 0.0022 * d
      const hang = (X: number, Y: number, R: number, out: number, open: number, n: number, pink: number) => found.push({ d: d + 24, X, Y, R, x: x + (X - x) * far, y: y + (Y - y) * far, r: R * full, out, open: grown * open, id: id + k * 13 + n, pink: r() < pink, own: petal })
      lines.push({ pts, width: thin, color: wood.deep, role: 'detail', object })
      if (!pen) lines.push({ pts: pts.map((q, i) => q + (i & 1 ? -1.3 : -1.0)), width: thin * 0.42, color: wood.light, role: 'detail', object })
      const size = 17 + 14 * r(), turned = tips[2]![2] + 0.6 * (r() - 0.5)
      hang(u + Math.cos(turned) * size * 0.4, v + Math.sin(turned) * size * 0.4, size, turned, r() < 0.2 ? 0.4 : 1, 5, 0.35)
      // they come in twos and threes
      for (let e = 0; e < 2; e++) if (r() < 0.62) { const a = turned + (e ? 1 : -1) * (0.9 + 0.8 * r()), q = 11 + 9 * r(); hang(u + Math.cos(a) * (size * 0.7 + q * 0.5), v + Math.sin(a) * (size * 0.7 + q * 0.5), q, a, r() < 0.45 ? 0.4 : 0.9, 6 + e, 0.4) }
      if (L > 84) { const [a, b, c] = tips[0]!, q = 11 + 7 * r(); hang(a - Math.sin(c) * side * q * 0.8, b + Math.cos(c) * side * q * 0.8, q, c + side * 1.2, r() < 0.5 ? 0.4 : 0.9, 8, 0.35) }
    }
    for (let k = 0; k < 24; k++) { // flowers that sit on the wood itself, the first where the crayon touched the board
      const r = rng(id + 401 + k * 17), d = k ? 30 + k * 62 + 44 * (r() - 0.5) : Math.min(run, 12), grown = k ? Math.min(1, (run - d) / 70 + 0.25) : 1
      if (k && run < d) break
      if (r() > ((k ? 0.08 : 0.5) + 0.85 * im) * (maze ? 0.6 : 1)) continue
      const [x, y, a] = at(d), side = (k & 1 ? -1 : 1) * toss, off = 5 + 15 * r(), w = a + side * 1.5708, X = x + Math.cos(w) * off, Y = y + Math.sin(w) * off, R = 14 + 17 * r()
      found.push({ d, X, Y, R, x: X, y: Y, r: R * full, out: w + (r() - 0.5), open: grown * (r() < 0.16 ? 0.45 : 1), id: id + 401 + k * 17, pink: r() < 0.3, own: petal })
    }
    // once the line is finished its tip opens too, and a short one gets two more on the way: it is all there will be of it
    if (done(s) && !maze && im > 0.1) for (let k = 0; k < (run < 170 ? 3 : 1); k++) {
      const r = rng(id + 907 + k * 19), d = run * [1, 0.36, 0.7][k]!, [x, y, a] = at(d), side = (k & 1 ? 1 : -1) * toss, w = k ? a + side * 1.35 : a, off = k ? 9 + 8 * r() : 7, X = x + Math.cos(w) * off, Y = y + Math.sin(w) * off, R = 19 + 9 * r()
      found.push({ d: run + k, X, Y, R, x: X, y: Y, r: R * Math.max(0.72, full), out: w, open: k === 2 && r() < 0.6 ? 0.45 : 1, id: id + 907 + k * 19, pink: r() < 0.3, own: petal })
    }
    // in the order of the line: what opens later finds its room among what is there and drives nothing away
    for (const f of found.sort((p, q) => p.d - q.d)) {
      // where the line comes by again it needs its room: in the bowl of an a there is place for a bud, or for nothing
      if (maze) { let air = 1e9; for (let i = 0; i < n; i++) if (Math.abs(S[i]! - f.d) > 46 + f.R) air = Math.min(air, Math.hypot(s.pts[i * 2]! - f.X, s.pts[i * 2 + 1]! - f.Y)); const least = pen ? 0.7 : 0.45, R = f.R * full * (pen ? 0.75 : 1), k = Math.min(1, (air - 0.45 * girth) / R) * (pen ? 0.75 : 1); if (k < least) continue; f.R *= k; f.r *= k }
      if (fits(f)) taken.push(f)
    }
  }
  return { lines, bloom(d) { for (const b of bark) { d.rnd = rng(b.id); ring(d, b, pen) } for (const f of taken) { d.rnd = rng(f.id * 7 + 3); f.open < 0.55 ? bud(d, f, pen) : blossom(d, f, pen) } for (const s of suns) s.leaves(d); for (const s of suns) s.head(d) } }
}

const INK = hex('#3d3120'), PAPER = hex('#f0e3c5'), SCARS = ['#b4b079', '#c49a5a', '#8c5b48', '#3c5a62', '#7f9470', '#2a3a58'].map((c) => hex(c))
interface Knot { x: number; y: number; a: number; w: number; id: number; own: RGB | null }
function ring(d: Dabs, b: Knot, pen: boolean) {
  const r = d.rnd, off = (r() - 0.5) * b.w * 0.36, x = b.x + Math.cos(b.a) * off, y = b.y + Math.sin(b.a) * off, bow = 0.7 + 0.5 * r()
  if (pen) { d.add({ x, y, angle: b.a, bend: bow, len: b.w * (0.34 + 0.3 * r()), wid: 1.8 + 0.7 * r(), foot: Foot.pen, color: INK, height: 0, soft: 0.16, dry: 0.15 }); return }
  const c = SCARS[Math.floor(r() * SCARS.length * 0.999)]!
  d.add({ x, y, angle: b.a, bend: bow, len: b.w * (0.45 + 0.35 * r()), wid: 2.6 + 2.2 * r(), foot: Foot.bristle, dry: 0.15, color: jit(b.own ? mix(c, b.own, 0.45) : c, r, 0.05, 0.01), height: 1.2, soft: 0.22 })
}
function bud(d: Dabs, f: Flower, pen: boolean) {
  const r = d.rnd, R = f.r * (0.45 + 0.5 * f.open), dx = Math.cos(f.out), dy = Math.sin(f.out)
  // a short stalk, so that it hangs on the wood
  d.add({ x: f.x - dx * R * 0.92, y: f.y - dy * R * 0.92, angle: f.out, len: R * 0.95, wid: 2.2, foot: pen ? Foot.pen : Foot.line, color: pen ? INK : hex('#5d6048'), height: pen ? 0 : 1, soft: 0.2, dry: 0.1 })
  if (pen) { for (const s of [-1, 1]) d.add({ x: f.x - dy * s * R * 0.2, y: f.y + dx * s * R * 0.2, angle: f.out, bend: 0.9 * s, len: R * 0.95, wid: 2.1, foot: Foot.pen, color: INK, height: 0, soft: 0.16 }); return }
  d.add({ x: f.x, y: f.y, angle: f.out, len: R * 1.05, wid: R * 0.66, foot: Foot.dab, color: jit(f.own ? mix(hex('#c9727a'), f.own, 0.6) : hex('#c9727a'), r, 0.04), color2: hex('#e9b9ae'), height: 1.1 })
  d.add({ x: f.x + dx * R * 0.16 + SUN[0] * 1.6, y: f.y + dy * R * 0.16 + SUN[1] * 1.6, angle: f.out + 0.2, len: R * 0.62, wid: R * 0.28, foot: Foot.butter, color: jit(hex('#f4e3da'), r, 0.03), height: 1.4 })
  d.add({ x: f.x - dx * R * 0.46, y: f.y - dy * R * 0.46, angle: f.out, len: R * 0.5, wid: R * 0.42, foot: Foot.dab, color: jit(hex('#6c5a48'), r, 0.04), color2: hex('#7f8a55'), height: 1.1 })
}

/** Five broad petals, each two loaded touches: white where the light falls, blue-green and rose where it does not; a red-brown line at some of the rims. */
function blossom(d: Dabs, f: Flower, pen: boolean) {
  const r = d.rnd, R = f.r * (0.55 + 0.45 * f.open), tip = f.out + (r() - 0.5) * 0.8, flat = 0.66 + 0.34 * r(), a0 = r() * 6.28, dye = (c: string, k: number) => (f.own ? mix(hex(c), f.own, k) : hex(c)), white = dye(f.pink ? '#f3dcd2' : '#f5efd9', 0.30), cool = dye(r() < 0.5 ? '#b7ced1' : '#c4c9dc', 0.45), rose = dye('#e3b3ae', 0.65)
  // seen from one side it is an ellipse, narrow along the way it looks
  const turn = (a: number): [number, number] => { const u = Math.cos(a - tip) * flat, v = Math.sin(a - tip); return [u * Math.cos(tip) - v * Math.sin(tip), u * Math.sin(tip) + v * Math.cos(tip)] }
  const petals = Array.from({ length: 5 }, (_, k) => { const [x, y] = turn(a0 + k * 1.2566 + (r() - 0.5) * 0.24), q = Math.hypot(x, y); return { x, y, q, a: Math.atan2(y, x), lit: (x * SUN[0] + y * SUN[1]) / q } }).sort((p, q) => p.lit - q.lit)
  const rims: Dab[] = []
  for (const p of petals) {
    const len = R * 1.02 * p.q, wid = R * 0.80, x = f.x + p.x * R * 0.52, y = f.y + p.y * R * 0.52, nx = -Math.sin(p.a), ny = Math.cos(p.a), side = nx * SUN[0] + ny * SUN[1] > 0 ? 1 : -1
    if (pen) { // the pen goes round it in scallops, one to a petal, and leaves the paper white inside
      d.add({ x, y, angle: p.a, len, wid: wid * 1.05, foot: Foot.dab, color: PAPER, height: 0, dry: 0 })
      rims.push({ x: f.x + p.x * R * 0.86, y: f.y + p.y * R * 0.86, angle: p.a + 1.5708 + (r() - 0.5) * 0.16, bend: -1.25 - 0.3 * r(), len: R * (0.98 + 0.16 * r()), wid: (p.lit < 0 ? 2.6 : 1.9) + 0.6 * r(), foot: Foot.pen, color: INK, height: 0, soft: 0.16, dry: 0.1 })
      if (r() < 0.6) rims.push({ x: f.x + p.x * R * 0.5, y: f.y + p.y * R * 0.5, angle: p.a + (r() - 0.5) * 0.3, len: R * 0.3, wid: 1.5, foot: Foot.pen, color: INK, height: 0, soft: 0.16, dry: 0.3 })
      continue
    }
    const base = p.lit > 0.25 ? mix(white, cool, 0.18) : p.lit > -0.4 ? mix(white, r() < 0.5 ? cool : rose, 0.42) : mix(cool, r() < 0.4 ? rose : hex('#8fb8bd'), 0.45)
    d.add({ x, y, angle: p.a + (r() - 0.5) * 0.2, bend: 0.3 * (r() - 0.5), len, wid, foot: r() < 0.5 ? Foot.dab : Foot.butter, dry: 0.03, color: jit(base, r, 0.025, 0.01), color2: jit(mix(base, rose, 0.25), r, 0.03, 0.01), height: 0.95, soft: 0.2 })
    d.add({ x: x + nx * side * wid * 0.16 + p.x * R * 0.05, y: y + ny * side * wid * 0.16 + p.y * R * 0.05, angle: p.a + 0.2 * side + (r() - 0.5) * 0.3, bend: 0.5 * side, len: len * 0.74, wid: wid * 0.42, foot: Foot.bristle, dry: 0.06, color: jit(mix(white, base, p.lit > -0.2 ? 0.1 : 0.45), r, 0.02, 0.01), height: 1.45, soft: 0.2 })
    if (r() < 0.62) d.add({ x: f.x + p.x * R * 0.85, y: f.y + p.y * R * 0.85, angle: p.a + 1.5708, bend: -0.9, len: wid * (0.5 + 0.3 * r()), wid: 1.9 + 0.7 * r(), foot: Foot.line, dry: 0.2, color: hex(p.lit < 0 && r() < 0.6 ? '#3f6386' : '#93585c'), height: 0.9, soft: 0.25 })
  }
  for (const q of rims) d.add(q)
  if (!pen) d.add({ x: f.x, y: f.y, angle: tip, len: R * 0.44, wid: R * 0.36, foot: Foot.dab, color: jit(hex('#c3c07c'), r, 0.04), color2: hex('#9fae72'), height: 1.1 })
  for (let k = 0, n = 5 + Math.floor(r() * 3), b = r() * 6; k < n; k++) { const [x, y] = turn(b + (k / n) * 6.28), q = R * (0.24 + 0.13 * r()); d.add({ x: f.x + x * q, y: f.y + y * q, angle: Math.atan2(y, x), len: 4.2, wid: 2.3, foot: pen ? Foot.pen : Foot.dab, color: pen ? INK : jit(hex(k % 3 ? '#a8503f' : '#e0ae3a'), r, 0.05), height: pen ? 0 : 1.5, soft: 0.16 }) }
}

interface Sun { x: number; y: number; R: number; leaves(d: Dabs): void; head(d: Dabs): void }
/**
 * One dot of the crayon is the heart of a sunflower: two rings of loaded petals, ochre behind and light in front, round a brown
 * disc stippled at its rim, on a stem that bends under it (his of 1888 and 1889, and the garden he drew with the reed). The
 * stem goes among the lines; leaves and head are laid over them.
 */
export function sunflower(x: number, y: number, R: number, object: number, own: RGB | null, pen: boolean, lines: Line[], r: () => number): Pick<Sun, 'leaves' | 'head'> {
  // it grows out of the lower edge of the picture
  const lean = r() < 0.5 ? 1 : -1, foot = BOARD_H + 16, tall = foot - y, bow = lean * Math.min(R * 0.5, tall * 0.12), stem = curve([x, y + R * 0.2, x + bow, y + tall * 0.4, x + bow * 0.7, y + tall * 0.72, x - bow * (0.2 + 0.6 * r()), foot], false, 6), id = Math.round(x) * 53 + Math.round(y) * 29
  const lit = (p: ArrayLike<number>, by: number) => Float32Array.from(p, (v, i) => v + (i & 1 ? 0 : by))
  lines.push({ pts: stem, width: pen ? 4.6 : Math.min(13, R * 0.17), color: pen ? INK : hex('#4c6a34'), role: 'detail', object })
  if (pen) lines.push({ pts: lit(stem, -R * 0.13), width: 3, color: INK, role: 'detail', object })
  else lines.push({ pts: lit(stem, -R * 0.045), width: Math.min(5, R * 0.07), color: hex('#8fa552'), role: 'detail', object })
  return { leaves(d) {
    const q = (d.rnd = rng(id + 11))
    // a few broad leaves on short stalks, pointed and ragged, hanging at the tip
    for (let k = 0, h = R * (1.7 + 0.5 * q()); h < tall - R * 0.5 && k < 5; k++, h += R * (1.15 + 0.5 * q())) {
      const i = stem.findIndex((v, j) => (j & 1) > 0 && v > y + h) >> 1, px = stem[i * 2]!, py = stem[i * 2 + 1]!, e = k & 1 ? -lean : lean, L = R * (1.15 + 0.5 * q()), drop = 0.1 + 0.5 * q(), a = e > 0 ? drop : Math.PI - drop, u = Math.cos(a), v = Math.sin(a), bx = px + e * R * 0.42, by = py - R * (0.10 + 0.2 * q())
      d.add({ x: (px + bx) / 2, y: (py + by) / 2, angle: Math.atan2(by - py, bx - px), bend: -0.3 * e, len: R * 0.5, wid: pen ? 2.6 : R * 0.08, foot: pen ? Foot.pen : Foot.line, color: pen ? INK : hex('#7d9a4c'), height: pen ? 0 : 1, soft: 0.16, dry: 0.05 })
      if (pen) {
        const wide = L * 0.25
        for (const o of [-1, 1]) d.add({ x: bx + u * L * 0.5, y: by + v * L * 0.5, angle: a, bend: (4 * wide * o) / L + 0.25 * e, len: L, wid: o * e > 0 ? 3.4 : 2.4, foot: Foot.pen, color: INK, height: 0, soft: 0.16 })
        d.add({ x: bx + u * L * 0.45, y: by + v * L * 0.45, angle: a, bend: 0.25 * e, len: L * 0.84, wid: 1.9, foot: Foot.pen, color: INK, height: 0, soft: 0.16, dry: 0.15 })
        for (let g = 0; g < 7; g++) { const t = 0.2 + g * 0.1, w = wide * (1 - Math.abs(t - 0.45) * 1.5) * 0.5 * e; d.add({ x: bx + u * L * t - v * w, y: by + v * L * t + u * w, angle: a + e * 0.9, len: Math.abs(w) * 1.7, wid: 1.6, foot: Foot.pen, color: INK, height: 0, soft: 0.16, dry: 0.2 }) }
        continue
      }
      for (const [o, far, c] of [[-2, 0.62, '#2f5a45'], [2, 0.66, '#3d6a3f'], [-1, 0.86, '#4f8048'], [1, 0.90, '#5f8d48'], [0, 1.08, '#487544']] as const) {
        const w = a + o * 0.36 * e + (q() - 0.5) * 0.16, len = L * far * (0.92 + 0.16 * q())
        d.add({ x: bx + Math.cos(w) * len * 0.46, y: by + Math.sin(w) * len * 0.46, angle: w, bend: 0.35 * e, len, wid: L * (0.25 + 0.05 * q()), foot: Foot.butter, color: jit(hex(c), q, 0.05), color2: jit(hex(o < 0 ? '#8fb063' : '#2c5348'), q, 0.04), height: 1.25, dry: 0.02 + 0.08 * q(), soft: 0.17 })
      }
      d.add({ x: bx + u * L * 0.42, y: by + v * L * 0.42, angle: a, bend: 0.3 * e, len: L * 0.85, wid: 2.7, foot: Foot.line, color: hex('#c9d38c'), height: 0.9, soft: 0.2, dry: 0.12 })
      if (q() < 0.7) d.add({ x: bx + u * L * 0.5 - v * L * 0.15 * -e, y: by + v * L * 0.5 + u * L * 0.15 * -e, angle: a - 0.2 * e, len: L * 0.5, wid: L * 0.09, foot: Foot.bristle, color: jit(hex('#a9c06d'), q, 0.04), height: 1.3, dry: 0.1 })
    }
  }, head(d) {
    const q = (d.rnd = rng(id)), c = R * (0.40 + 0.08 * q()), spin = q() * 6.28, squash = 0.86 + 0.14 * q(), tilt = q() * 3.14
    // it is never seen quite from the front
    const at = (a: number, h: number): [number, number, number] => { const u = Math.cos(a - tilt) * squash * h, v = Math.sin(a - tilt) * h, X = u * Math.cos(tilt) - v * Math.sin(tilt), Y = u * Math.sin(tilt) + v * Math.cos(tilt); return [x + X, y + Y, Math.atan2(Y, X)] }
    const any = (...t: string[]) => { const col = hex(t[Math.floor(q() * t.length * 0.999)]!); return jit(own ? mix(col, own, 0.55) : col, q, 0.035, 0.01) }
    if (pen) d.add({ x, y, angle: 0, len: R * 2.0, wid: R * 1.8, foot: Foot.dab, color: PAPER, height: 0, dry: 0 })
    for (let ring = 0; ring < 2; ring++) for (let k = 0, n = Math.round((ring ? 13 : 17) + 2 * q()); k < n; k++) {
      const a = spin + ((k + ring * 0.5 + (q() - 0.5) * 0.5) / n) * 6.2832, far = R * (ring ? 0.92 : 1.12) * (0.88 + 0.24 * q()), [x1, y1, w] = at(a, (c * 0.8 + far) / 2), L = (far - c * 0.8) * 1.05, twist = (q() - 0.5) * 0.5
      if (pen) { for (const e of [-1, 1]) if (ring || q() < 0.8) d.add({ x: x1, y: y1, angle: w + twist * 0.3, bend: (4 * R * (ring ? 0.115 : 0.09) * e) / L, len: L, wid: ring ? 2.3 : 1.7, foot: Foot.pen, color: INK, height: 0, soft: 0.16, dry: 0.1 }); continue }
      d.add({ x: x1, y: y1, angle: w + twist, bend: (q() - 0.5) * 0.7, len: L, wid: R * (0.19 + 0.08 * q()), foot: Foot.butter, dry: 0.03 + 0.08 * q(), color: ring ? any('#f3c531', '#f7d862', '#ecab22', '#f0b92a') : any('#d88a1c', '#c8731a', '#e6a826', '#b9862a'), color2: ring ? any('#e59a1e', '#f9e58e') : any('#a85c18', '#8a7a2c'), height: ring ? 1.6 : 1.2, soft: 0.17 })
      if (ring && q() < 0.35) d.add({ x: x1 - Math.sin(w) * R * 0.09, y: y1 + Math.cos(w) * R * 0.09, angle: w + twist, len: L * 0.8, wid: 2.1, foot: Foot.line, dry: 0.2, color: hex('#8c3f16'), height: 0.8, soft: 0.25 })
    }
    if (pen) d.add({ x, y, angle: tilt, len: c * 2.1, wid: c * 1.9, foot: Foot.dab, color: PAPER, height: 0, dry: 0 })
    else { d.add({ x, y, angle: tilt + 1.57, len: c * 2.3, wid: c * 1.9, foot: Foot.dab, color: jit(hex('#5f3517'), q, 0.03), color2: hex('#8a4f1c'), height: 1.0 }); d.add({ x: x + SUN[0] * c * 0.12, y: y + SUN[1] * c * 0.12, angle: q() * 3, len: c * 1.0, wid: c * 0.8, foot: Foot.dab, color: jit(hex('#8d8a34'), q, 0.04), color2: hex('#b2a03c'), height: 1.2 }) }
    // the seeds: closest together at the rim
    for (let k = 0, n = pen ? 40 : 34; k < n; k++) { const h = c * Math.sqrt(0.12 + 0.88 * ((k + 0.5) / n)), a = k * 2.39996 + spin, [u, v, w] = at(a, h), rim = h > c * 0.72; d.add({ x: u, y: v, angle: w + (rim ? 0 : q() * 3), len: rim ? R * 0.13 : R * 0.075, wid: pen ? 2.1 : R * 0.06, foot: pen ? Foot.pen : Foot.dab, color: pen ? INK : rim ? any('#b5611b', '#d08a26', '#3f2412', '#7a4417') : any('#3b2614', '#6f6a26', '#a8993a'), height: pen ? 0 : 1.6, soft: 0.16 }) }
  } }
}
