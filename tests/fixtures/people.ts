/**
 * Whole scenes put together from doodles by real people (see quickdraw/README.md), for judging the painters.
 * Only the half that the recogniser was never tuned on, and picked by a fixed rule, so nobody chooses the pretty ones.
 */
import { readFileSync } from 'node:fs'
import { rng } from '../../src/engine/color.ts'
import type { Drawing, Mark, Tool } from '../../src/engine/types.ts'
import { arc, hand } from './doodles.ts'

type Raw = [number[], number[]][]
const BLACK = 0x111111, BLUE = 0x2f6fd0, RED = 0xd63f26, GREEN = 0x3f8f3a, YELLOW = 0xf3c21c, ORANGE = 0xe8772a, BROWN = 0x8a5a2b, PINK = 0xe58aa6
const shelf = new Map<string, Raw[]>()
function real(name: string, i: number): Raw {
  if (!shelf.has(name)) {
    const at = (dir: string) => new URL(`./quickdraw/${dir}${name}.json`, import.meta.url)
    let text: string
    try { text = readFileSync(at(''), 'utf8') } catch { text = readFileSync(at('distractors/'), 'utf8') }
    shelf.set(name, (JSON.parse(text) as { test: Raw[] }).test)
  }
  const all = shelf.get(name)!
  return all[i % all.length]!
}

/** One real doodle in a box as wide as `w`, or as high as `h` when that is smaller. */
function put(name: string, i: number, x: number, y: number, w: number, h: number, o: { c?: number; s?: number; t?: Tool } = {}): Mark[] {
  const d = real(name, i), xs = d.flatMap((s) => s[0]), ys = d.flatMap((s) => s[1]), x0 = Math.min(...xs), y0 = Math.min(...ys)
  const k = Math.min(w / Math.max(1, Math.max(...xs) - x0), h / Math.max(1, Math.max(...ys) - y0)), left = x + (w - (Math.max(...xs) - x0) * k) / 2, top = y + (h - (Math.max(...ys) - y0) * k)
  return d.map(([px, py]) => {
    const p: number[] = []
    px.forEach((v, j) => {
      const a = left + (v - x0) * k, b = top + (py[j]! - y0) * k
      if (j) { const u = p.at(-3)!, w0 = p.at(-2)!, n = Math.max(1, Math.round(Math.hypot(a - u, b - w0) / 12)); for (let q = 1; q <= n; q++) p.push(Math.round((u + ((a - u) * q) / n) * 4) / 4, Math.round((w0 + ((b - w0) * q) / n) * 4) / 4, 0.5) } else p.push(Math.round(a * 4) / 4, Math.round(b * 4) / 4, 0.5)
    })
    return { t: o.t ?? 'pencil', c: o.c ?? BLACK, s: o.s ?? 5, o: 1, p }
  })
}

/** There is no stick figure in the data set, and it is what people draw most. */
function stick(x: number, y: number, h: number, o: { c?: number; dress?: boolean; smile?: boolean; up?: boolean; hair?: boolean } = {}): Mark[] {
  const r = h * 0.14, neck = y - h + 2 * r, hip = y - h * 0.36, w = h * 0.2, s = { c: o.c ?? BLACK, shake: 4 }, m: Mark[] = [hand(arc(x, y - h + r, r, r * 1.05), s)]
  if (o.dress) m.push(hand([x, neck, x - w, hip, x + w, hip, x, neck], s)); else m.push(hand([x, neck, x + 2, hip], s))
  const a = neck + h * 0.1, e = o.up ? a - h * 0.16 : a + h * 0.14
  m.push(hand([x, a, x - w * 1.2, e], s), hand([x, a, x + w * 1.2, a + h * 0.13], s))
  m.push(hand([o.dress ? x - w * 0.4 : x, hip, x - w * 0.7, y], s), hand([o.dress ? x + w * 0.4 : x, hip, x + w * 0.75, y], s))
  if (o.smile) m.push(hand([x - r * 0.35, y - h + r * 0.8, x - r * 0.33, y - h + r], s), hand([x + r * 0.35, y - h + r * 0.8, x + r * 0.33, y - h + r], s), hand(arc(x, y - h + r * 1.15, r * 0.45, r * 0.35, 0.3, 2.8, 8), s))
  if (o.hair) m.push(hand([x - r, y - h + r * 0.4, x - r * 1.3, y - h + r * 2.2], s), hand([x + r, y - h + r * 0.4, x + r * 1.3, y - h + r * 2.2], s))
  return m
}
const ground = (y: number, c = BLACK) => hand([10, y, 340, y + 6, 680, y - 4, 990, y + 3], { c })
const PEOPLE = rng(20261224)
const n = () => Math.floor(PEOPLE() * 60)
const scene = (...m: (Mark | Mark[])[]): Drawing => ({ v: 1, marks: m.flat() })

export const people: Record<string, Drawing> = {
  cottage: scene(put('house', n(), 380, 300, 300, 310), put('tree', n(), 120, 290, 210, 320), put('sun', n(), 740, 50, 170, 170), ground(610)),
  family: scene(put('house', n(), 60, 280, 260, 300), stick(440, 640, 270, { smile: true }), stick(590, 645, 250, { dress: true, hair: true, smile: true }), stick(715, 640, 160, { up: true }), put('sun', n(), 800, 40, 150, 150, { c: YELLOW }), ground(640, GREEN)),
  waving: scene(stick(500, 700, 560, { up: true, smile: true })),
  dress: scene(stick(500, 690, 520, { dress: true, hair: true, smile: true, c: RED }), ground(700)),
  smiley: scene(put('smiley-face', n(), 300, 180, 400, 440)),
  face: scene(put('face', n(), 280, 130, 440, 540)),
  face2: scene(put('face', n(), 300, 150, 400, 500)),
  mona: scene(put('the-mona-lisa', n(), 260, 80, 480, 640)),
  cat: scene(put('cat', n(), 280, 180, 440, 440)),
  cat2: scene(put('cat', n(), 250, 200, 500, 420), ground(620)),
  dog: scene(put('dog', n(), 250, 200, 500, 420)),
  bird: scene(put('bird', n(), 330, 220, 360, 320)),
  butterfly: scene(put('butterfly', n(), 200, 140, 340, 300, { c: ORANGE }), put('flower', n(), 600, 330, 240, 420)),
  fish: scene(put('fish', n(), 150, 200, 360, 220), put('fish', n(), 540, 420, 300, 200, { c: ORANGE })),
  sailing: scene(put('sailboat', n(), 360, 200, 320, 330), put('sun', n(), 100, 60, 150, 150), hand([10, 500, 330, 505, 700, 498, 990, 503], { c: BLUE }), put('ocean', n(), 80, 580, 840, 160, { c: BLUE })),
  night: scene(put('mountain', n(), 60, 330, 880, 300), put('moon', n(), 740, 60, 120, 150), put('star', n(), 140, 90, 70, 70), put('star', n(), 330, 60, 60, 60), put('star', n(), 520, 130, 70, 70)),
  peaks: scene(put('mountain', n(), 100, 300, 800, 360), put('cloud', n(), 180, 90, 260, 130), put('sun', n(), 690, 60, 170, 170, { c: YELLOW })),
  zigzag: scene(put('zigzag', n(), 180, 240, 640, 300)),
  flower: scene(put('flower', n(), 340, 130, 320, 580, { c: RED })),
  garden: scene(put('flower', n(), 120, 330, 180, 340), put('flower', n(), 390, 280, 200, 390, { c: PINK }), put('flower', n(), 680, 350, 180, 320), ground(670, GREEN)),
  plant: scene(put('house-plant', n(), 320, 160, 360, 540)),
  tree: scene(put('tree', n(), 270, 130, 460, 560)),
  island: scene(put('palm-tree', n(), 380, 180, 300, 400), put('sun', n(), 90, 60, 150, 150, { c: ORANGE }), put('ocean', n(), 60, 600, 880, 130, { c: BLUE })),
  balloon: scene(put('hot-air-balloon', n(), 360, 90, 280, 400), put('cloud', n(), 80, 150, 220, 110), put('cloud', n(), 710, 260, 210, 100), ground(690)),
  castle: scene(put('castle', n(), 250, 220, 500, 380), ground(600)),
  car: scene(put('car', n(), 230, 330, 540, 260), ground(595)),
  snowman: scene(put('snowman', n(), 340, 170, 320, 520), ground(690)),
  bridge: scene(put('bridge', n(), 140, 250, 720, 260), put('river', n(), 300, 520, 400, 260, { c: BLUE })),
  rainbow: scene(put('rainbow', n(), 180, 150, 640, 340), put('house', n(), 400, 440, 200, 210), ground(650, GREEN)),
  rain: scene(put('cloud', n(), 300, 90, 400, 200), put('rain', n(), 320, 310, 360, 250, { c: BLUE }), stick(500, 720, 180), ground(720)),
  umbrella: scene(put('umbrella', n(), 300, 150, 400, 480)),
  still: scene(put('apple', n(), 160, 400, 190, 200, { c: RED }), put('cup', n(), 420, 370, 210, 230), put('candle', n(), 720, 250, 110, 350)),
  wine: scene(put('wine-glass', n(), 280, 260, 180, 360), put('vase', n(), 560, 230, 200, 390)),
  guitar: scene(put('guitar', n(), 260, 120, 480, 560, { c: BROWN })),
  bicycle: scene(put('bicycle', n(), 220, 260, 560, 340), ground(600)),
  airplane: scene(put('airplane', n(), 220, 180, 560, 300), put('cloud', n(), 120, 520, 240, 120)),
  mushroom: scene(put('mushroom', n(), 320, 220, 360, 420), ground(640, GREEN)),
  eye: scene(put('eye', n(), 230, 230, 540, 320)),
  hand: scene(put('hand', n(), 300, 160, 400, 480)),
  heart: scene(hand([500, 330, 440, 250, 340, 260, 310, 370, 380, 480, 500, 610, 620, 480, 690, 370, 655, 260, 560, 250, 500, 330], { c: RED, s: 8 })),
  scribble: scene(put('squiggle', n(), 200, 200, 600, 400)),
  shapes: scene(put('circle', n(), 140, 180, 250, 250), put('square', n(), 460, 230, 220, 220, { c: BLUE }), put('triangle', n(), 720, 330, 200, 200, { c: RED })),
  hello: scene(hand([200, 250, 200, 520], { s: 9 }), hand([200, 390, 330, 390], { s: 9 }), hand([330, 250, 330, 520], { s: 9 }), hand([460, 380, 460, 520], { s: 9 }), hand([460, 320, 461, 326], { s: 9 })),
  painted: scene(hand([30, 70, 970, 60, 40, 150, 960, 160, 50, 240, 950, 230], { t: 'brush', s: 95, c: 0x4aa3ff }), hand([20, 620, 980, 610, 30, 710, 970, 700], { t: 'brush', s: 120, c: 0x3cb043 }), put('house', n(), 380, 330, 240, 260), put('sun', n(), 760, 60, 140, 140, { t: 'brush', s: 14, c: YELLOW })),
}
