/** Honest, shaky drawings of the kind visitors make. Deterministic. */
import type { Hint } from '../../src/engine/scene/analyze.ts'
import type { Drawing, Mark, Mood, Tool } from '../../src/engine/types.ts'
import { rng } from '../../src/engine/color.ts'

export type Doodle = Drawing & { hints?: Hint[]; mood?: Mood; night?: number; horizonMark?: number }

const BLACK = 0x111111
let r = rng(3)

/** A line through points as an unsteady hand with a mouse would draw it. */
export function hand(pts: number[], o: { c?: number; s?: number; t?: Tool; shake?: number; o?: number } = {}): Mark {
  const shake = o.shake ?? 5, p: number[] = []
  let ox = 0, oy = 0, vx = 0, vy = 0
  for (let i = 0; i < pts.length - 2; i += 2) {
    const [x0, y0, x1, y1] = [pts[i]!, pts[i + 1]!, pts[i + 2]!, pts[i + 3]!], n = Math.max(2, Math.round(Math.hypot(x1 - x0, y1 - y0) / 9))
    for (let k = i ? 1 : 0; k <= n; k++) {
      vx = vx * 0.8 + (r() - 0.5) * shake * 0.5; vy = vy * 0.8 + (r() - 0.5) * shake * 0.5
      ox = ox * 0.93 + vx; oy = oy * 0.93 + vy
      p.push(Math.round((x0 + ((x1 - x0) * k) / n + ox) * 4) / 4, Math.round((y0 + ((y1 - y0) * k) / n + oy) * 4) / 4, 0.5)
    }
  }
  return { t: o.t ?? 'pencil', c: o.c ?? BLACK, s: o.s ?? 5, o: o.o ?? 1, p }
}
export const arc = (cx: number, cy: number, rx: number, ry: number, a0 = -1.6, a1 = 4.6, n = 26) => { const p: number[] = []; for (let i = 0; i <= n; i++) { const a = a0 + ((a1 - a0) * i) / n; p.push(cx + Math.cos(a) * rx, cy + Math.sin(a) * ry) } return p }
type Loose = Drawing & { hints?: unknown[]; mood?: Mood; night?: number; horizonMark?: number }
const doodle = (seed: number, make: () => Loose): Doodle => { r = rng(seed); return make() as Doodle }

export const DOODLES: Record<string, Doodle> = {
  empty: { v: 1, marks: [], mood: 'empty' },
  house: doodle(11, () => {
    const marks = [
      hand([20, 560, 300, 545, 620, 565, 985, 550]),
      hand([330, 330, 332, 565, 585, 560, 580, 335, 328, 332]),
      hand([300, 338, 455, 205, 612, 335]),
      hand([425, 562, 424, 455, 485, 452, 488, 560]),
      hand([355, 375, 402, 372, 404, 418, 356, 420, 355, 374]),
      hand(arc(815, 140, 62, 58), { c: 0xf5b800 }),
      ...[0, 1, 2, 3, 4, 5, 6, 7].map((k) => { const a = (k / 8) * 6.28 + 0.2; return hand([815 + Math.cos(a) * 82, 140 + Math.sin(a) * 78, 815 + Math.cos(a) * 118, 140 + Math.sin(a) * 116], { c: 0xf5b800 }) }),
      hand([165, 560, 170, 430]), hand([196, 558, 192, 432]),
      hand(arc(182, 340, 92, 100), { c: 0x2e8b2e }),
    ]
    return { v: 1, marks, horizonMark: 0, mood: 'landscape', hints: [
      { kind: 'house', marks: [1, 2, 3, 4], roles: { 1: 'wall', 2: 'roof', 3: 'door', 4: 'window' }, parts: { wall: [331, 334, 252, 228], peak: [455, 205], door: [425, 453, 62, 108], windows: [356, 373, 48, 46] } },
      { kind: 'sun', marks: [5, 6, 7, 8, 9, 10, 11, 12, 13], roles: { 5: 'outline', 6: 'ray', 7: 'ray', 8: 'ray', 9: 'ray', 10: 'ray', 11: 'ray', 12: 'ray', 13: 'ray' }, parts: { disc: [815, 140, 60] } },
      { kind: 'tree', marks: [14, 15, 16], outline: 16, roles: { 14: 'trunk', 15: 'trunk', 16: 'crown' }, parts: { crown: [182, 340, 92, 100], trunk: [181, 430, 560, 30] } },
    ] }
  }),
  smiley: doodle(12, () => ({ v: 1, mood: 'portrait', marks: [hand(arc(500, 380, 215, 225)), hand([425, 310, 428, 345]), hand([575, 312, 572, 348]), hand([395, 460, 440, 510, 505, 525, 570, 505, 612, 455])], hints: [{ kind: 'face', marks: [0, 1, 2, 3], outline: 0, roles: { 0: 'outline', 1: 'eye', 2: 'eye', 3: 'mouth' }, parts: { eyeL: [427, 328], eyeR: [573, 330], mouth: [395, 460, 505, 525, 612, 455] } }] })),
  boat: doodle(13, () => ({ v: 1, mood: 'seascape', horizonMark: 0, marks: [
    hand([10, 520, 500, 512, 990, 522]), hand([360, 560, 640, 556, 590, 630, 415, 634, 358, 562]), hand([498, 556, 496, 300]), hand([505, 305, 630, 530, 506, 534]),
    hand([60, 640, 120, 620, 180, 645, 240, 622, 300, 645]), hand([680, 690, 740, 670, 800, 694, 860, 672]), hand(arc(200, 190, 55, 52)),
  ], hints: [{ kind: 'boat', marks: [1, 2, 3], roles: { 1: 'hull', 2: 'mast', 3: 'sail' }, parts: { hull: [360, 556, 282, 78], mast: [497, 300] } }, { kind: 'water', marks: [4, 5] }, { kind: 'sun', marks: [6], roles: { 6: 'outline' }, parts: { disc: [200, 190, 54] } }] })),
  night: doodle(14, () => ({ v: 1, mood: 'landscape', night: 1, marks: [
    hand([15, 600, 200, 380, 330, 520, 500, 300, 690, 540, 820, 400, 985, 590]), hand([790, 90, 740, 120, 730, 180, 770, 230, 830, 235, 790, 200, 775, 150, 792, 92]),
    ...[[200, 130], [420, 90], [580, 170], [330, 220]].map(([x, y]) => hand([x! - 18, y! + 14, x!, y! - 20, x! + 18, y! + 15, x! - 22, y! - 6, x! + 22, y! - 6, x! - 18, y! + 14], { shake: 2 })),
  ], hints: [{ kind: 'mountain', marks: [0], outline: undefined }, { kind: 'moon', marks: [1], outline: 1, parts: { disc: [775, 165, 58] } }, ...[2, 3, 4, 5].map((k) => ({ kind: 'star' as const, marks: [k] }))] })),
  flower: doodle(15, () => ({ v: 1, mood: 'still', marks: [
    hand([500, 330, 505, 600], { c: 0x2e8b2e }), hand(arc(500, 230, 42, 40)), ...[0, 1, 2, 3, 4, 5].map((k) => { const a = (k / 6) * 6.28; return hand(arc(500 + Math.cos(a) * 80, 230 + Math.sin(a) * 78, 40, 36, a, a + 6.0, 16), { c: 0xe8442a }) }),
    hand([420, 520, 440, 700, 565, 702, 588, 518, 418, 522]),
  ], hints: [{ kind: 'vase', marks: [8], outline: 8 }, { kind: 'flower', marks: [0, 1, 2, 3, 4, 5, 6, 7], roles: { 0: 'stem', 1: 'core', 2: 'petal', 3: 'petal', 4: 'petal', 5: 'petal', 6: 'petal', 7: 'petal' }, parts: { head: [500, 230, 118], foot: [505, 540] } }] })),
  figure: doodle(16, () => ({ v: 1, mood: 'landscape', horizonMark: 0, marks: [
    hand([10, 640, 480, 632, 990, 645]), hand(arc(500, 270, 48, 50)), hand([500, 320, 502, 520]), hand([500, 380, 400, 450]), hand([500, 380, 610, 440]), hand([502, 520, 430, 680]), hand([502, 520, 580, 682]), hand(arc(160, 150, 50, 50), { c: 0xffa500 }),
  ], hints: [{ kind: 'figure', marks: [1, 2, 3, 4, 5, 6], roles: { 1: 'head', 2: 'body' }, parts: { head: [500, 270, 49], body: [500, 320, 502, 520], arms: [500, 380, 400, 450, 500, 380, 610, 440], legs: [502, 520, 430, 680, 502, 520, 580, 682] } }, { kind: 'sun', marks: [7], parts: { disc: [160, 150, 50] } }] })),
  blobs: doodle(17, () => ({ v: 1, mood: 'abstract', marks: [hand([250, 250, 420, 180, 520, 300, 430, 430, 270, 400, 245, 255]), hand([600, 420, 780, 380, 830, 560, 700, 660, 590, 560, 602, 425], { c: 0x2255dd }), hand([120, 640, 300, 560, 420, 700, 560, 620])], hints: [{ kind: 'form', marks: [0], outline: 0 }, { kind: 'form', marks: [1], outline: 1 }] })),
  squiggle: doodle(18, () => ({ v: 1, mood: 'abstract', marks: [hand([120, 500, 260, 250, 380, 520, 480, 240, 600, 540, 700, 260, 860, 480])] })),
  painted: doodle(19, () => ({ v: 1, mood: 'landscape', horizonMark: undefined, marks: [
    hand([40, 90, 960, 80, 60, 170, 950, 180, 50, 260, 950, 270], { t: 'brush', s: 90, c: 0x4aa3ff }), hand([30, 640, 970, 630, 40, 720, 960, 730], { t: 'brush', s: 110, c: 0x3cb043 }), hand(arc(500, 430, 90, 80, 0, 6.3), { t: 'brush', s: 70, c: 0xe0281e }), hand([500, 440, 502, 445], { t: 'brush', s: 100, c: 0xe0281e }),
  ] })),
}
