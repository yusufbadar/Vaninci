#!/usr/bin/env node
/**
 * Writes tests/fixtures/night.ts: a little drawing in the unsteady hand of someone who cannot draw. All of it in pencil, so
 * that every colour in the painting is the painter's. Run after changing it: node tools/night.mjs [--json FILE]
 */
import { writeFileSync } from 'node:fs'
import { pack } from '../src/engine/codec.ts'
import { rng } from '../src/engine/color.ts'

const r = rng(41), INK = 0x111111
/** Through these points, with the wobble of a hand on a mouse. */
function hand(pts, { c = INK, s = 5, t = 'pencil', shake = 4.5 } = {}) {
  const p = []
  let ox = 0, oy = 0, vx = 0, vy = 0
  for (let i = 0; i < pts.length - 2; i += 2) {
    const [x0, y0, x1, y1] = pts.slice(i, i + 4), n = Math.max(2, Math.round(Math.hypot(x1 - x0, y1 - y0) / 8))
    for (let k = i ? 1 : 0; k <= n; k++) {
      vx = vx * 0.82 + (r() - 0.5) * shake * 0.42; vy = vy * 0.82 + (r() - 0.5) * shake * 0.42
      ox = ox * 0.94 + vx; oy = oy * 0.94 + vy
      p.push(Math.round((x0 + ((x1 - x0) * k) / n + ox) * 4) / 4, Math.round((y0 + ((y1 - y0) * k) / n + oy) * 4) / 4, 0.5)
    }
  }
  return { t, c, s, o: 1, p }
}
const arc = (cx, cy, rx, ry, a0, a1, n = 22) => Array.from({ length: n + 1 }, (_, i) => a0 + ((a1 - a0) * i) / n).flatMap((a) => [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry])
const star = (x, y, k) => [hand([x - k, y, x + k, y + 1], { shake: 1.5 }), hand([x, y - k, x + 1, y + k], { shake: 1.5 })]

// In this order night falls with the second thing drawn, and the windows light up with the third.
// Nothing lies in the upper corners or low in the middle: on phones the buttons and the hint are there.
const night = [
  hand([15, 610, 170, 560, 330, 585, 500, 540, 690, 585, 850, 545, 988, 590]),              // hills
  hand([...arc(806, 232, 64, 64, -2.35, 2.05), ...arc(777, 224, 56, 58, 1.35, -1.55)]),                     // moon
  hand([560, 565, 562, 445, 725, 440, 730, 570]),                                             // house
  hand([538, 448, 640, 352, 752, 440, 540, 447]),                                             // roof
  hand([625, 566, 624, 505, 662, 503, 664, 566]),                                             // door
  hand([172, 640, 140, 520, 168, 360, 205, 205, 236, 370, 262, 520, 228, 642, 172, 640]),     // a tall dark tree
  ...star(395, 130, 19), ...star(560, 215, 16), ...star(640, 110, 17),
]
const drawing = { v: 1, marks: night }
const json = process.argv.indexOf('--json')
if (json > 0) writeFileSync(process.argv[json + 1], JSON.stringify(drawing))
const text = await pack(drawing)
writeFileSync(new URL('../tests/fixtures/night.ts', import.meta.url), `/** Made by tools/night.mjs. A packed drawing: tree, house, hills, moon and stars. */\nexport const NIGHT = '${text}'\n`)
console.log(`${night.length} marks, ${text.length} characters`)
