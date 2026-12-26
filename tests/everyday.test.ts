/** Chairs, tables, tents, fires, cakes and ices, as strangers drew them. */
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { compose } from '../src/engine/compose.ts'
import { analyze } from '../src/engine/scene/analyze.ts'
import type { Staged } from '../src/engine/scene/staged.ts'
import { box } from '../src/engine/shapes.ts'
import { lookOf } from '../src/engine/styles/vangogh/paintbox.ts'
import { Material, type Box, type Composition, type Drawing, type Kind, type Mark } from '../src/engine/types.ts'

const look = lookOf('saintremy'), doodles = JSON.parse(readFileSync(new URL('./fixtures/everyday/doodles.json', import.meta.url), 'utf8')) as Record<string, number[][][][]>
const EVERY = ['chair', 'table', 'tent', 'campfire', 'cake', 'icecream'] as const, SWEET = new Set<Kind>(['cake', 'icecream'])
type Told = Drawing & Staged
/** A doodle put on the board, 440 across, standing on the ground, and told what it is. */
function told(kind: Kind, g: number[][][], more: Partial<Told> = {}, colour = 0x111111, parts?: Record<string, number[]>): Told {
  const xs = g.flatMap((s) => s[0]!), ys = g.flatMap((s) => s[1]!), x0 = Math.min(...xs), y0 = Math.min(...ys), x1 = Math.max(...xs), y1 = Math.max(...ys), S = 440 / Math.max(x1 - x0, y1 - y0)
  const marks: Mark[] = g.map((s) => ({ t: 'pencil', c: colour, s: 5, o: 1, p: s[0]!.flatMap((x, i) => [500 + (x - (x0 + x1) / 2) * S, 620 + (s[1]![i]! - y1) * S, 0.5]) }))
  return { v: 1, marks, mood: SWEET.has(kind) ? 'still' : 'landscape', night: 0, hints: [{ kind, marks: marks.map((_, i) => i), ...(parts ? { parts } : {}) }], ...more }
}
const paint = (d: Told, imagination = 1) => { const s = analyze(d, { imagination }); return { s, c: compose(s, look) } }
const AIR = new Set<number>([Material.shadow, Material.backdrop, Material.ground, Material.sky])
const own = (c: Composition) => c.fills.filter((f) => f.object === 0 && !AIR.has(f.mat))
const round = (b: Box[]): Box => { const x = Math.min(...b.map((q) => q.x)), y = Math.min(...b.map((q) => q.y)); return { x, y, w: Math.max(...b.map((q) => q.x + q.w)) - x, h: Math.max(...b.map((q) => q.y + q.h)) - y } }
const size = (c: Composition) => round(own(c).flatMap((f) => f.paths.map(box)))
/** how far a place is from the nearest edge or line of what was painted there */
function off(c: Composition, x: number, y: number): number {
  let best = 1e9
  const go = (p: ArrayLike<number>, ring: boolean) => { const n = p.length; for (let k = ring ? 0 : 2, j = ring ? n - 2 : 0; k < n; j = k, k += 2) { const dx = p[k]! - p[j]!, dy = p[k + 1]! - p[j + 1]!, t = Math.min(1, Math.max(0, ((x - p[j]!) * dx + (y - p[j + 1]!) * dy) / (dx * dx + dy * dy || 1))); best = Math.min(best, Math.hypot(p[j]! + dx * t - x, p[j + 1]! + dy * t - y)) } }
  for (const f of own(c)) for (const p of f.paths) go(p, true)
  for (const l of c.lines) if (l.object === 0) go(l.pts, false)
  return best
}

describe.each(EVERY)('%s, as strangers draw it', (kind) => {
  const all = doodles[kind]!
  it('is more than its lines, but never a heap', () => {
    for (const g of all) { const n = own(paint(told(kind, g)).c).length; expect(n).toBeGreaterThan(kind === 'tent' ? 4 : 8); expect(n).toBeLessThan(60) }
  })

  it('keeps every line that was drawn, where it was drawn', () => {
    for (const [n, g] of all.entries()) {
      const { s, c } = paint(told(kind, g), 0.8)
      for (const q of s.strokes) { let hit = 0, m = 0; for (let k = 0; k + 1 < q.pts.length; k += 12) { m++; if (off(c, q.pts[k]!, q.pts[k + 1]!) < 26) hit++ } expect(hit / m, `${kind} ${n}, line ${q.mark}`).toBeGreaterThan(0.45) }
      // and what is added stays about the place
      const b = s.objects[0]!.box, B = size(c), D = Math.max(b.w, b.h)
      for (const v of [b.x - B.x, b.y - B.y, B.x + B.w - b.x - b.w]) expect(v, `${kind} ${n}`).toBeLessThan(D * 0.34)
    }
  })

  it('does not jump when a line moves by a hair', () => {
    let moved = 0
    for (const g of all) {
      const d = told(kind, g), last = d.marks[d.marks.length - 1]!, e = { ...d, marks: [...d.marks.slice(0, -1), { ...last, p: last.p.map((v, i) => (i >= last.p.length - 3 && i % 3 === 0 ? v + 1.5 : v)) }] }
      const a = size(paint(d).c), b = size(paint(e).c)
      if (Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y), Math.abs(a.w - b.w), Math.abs(a.h - b.h)) > 14) moved++
    }
    expect(moved).toBeLessThan(2)
  })

  it('takes the colour it was drawn in', () => {
    // blue, because wood, canvas and fire are warm by themselves; the wafer under the ice stays a wafer, a plate stays china
    const c = paint(told(kind, all[0]!, {}, 0x2255bb)).c, mine = own(c).filter((f) => (kind === 'campfire' ? f.mat === Material.wood : kind === 'icecream' ? box(f.paths[0]!).y < 330 : f.mat !== Material.light)), blue = mine.filter((f) => f.color[2] > f.color[0] * 1.15).length
    expect(blue).toBeGreaterThan(mine.length * 0.5)
  })

  it('at imagination 0 little is there that was not drawn', () => {
    // a leg and a log are thicker than the line they were drawn with
    for (const g of all) { const { s, c } = paint(told(kind, g), 0), b = s.objects[0]!.box, B = size(c); expect(B.w).toBeLessThan(b.w + 70); expect(B.h).toBeLessThan(b.h + 70) }
  })
})

/** x and y of a line by turns, as strokes of a doodle */
const drawn = (...lines: number[][]): number[][][] => lines.map((p) => [p.filter((_, k) => k % 2 === 0), p.filter((_, k) => k % 2 === 1)])

describe('chair', () => {
  const side = drawn([0, 0, 2, 60, 4, 120, 5, 250], [4, 122, 60, 121, 110, 120, 112, 185, 114, 248])
  it('drawn as two lines has four legs, a seat with depth and slats', () => {
    const { s, c } = paint(told('chair', side)), foot = s.objects[0]!.box.y + s.objects[0]!.box.h, wood = own(c).filter((f) => f.mat === Material.wood).map((f) => box(f.paths[0]!))
    // tall narrow pieces that come down to the floor: two in front, two behind them and a little higher up
    const legs = new Set(wood.filter((b) => b.h > 60 && b.w < 60 && b.y + b.h > foot - 60).map((b) => Math.round((b.x + b.w / 2) / 26)))
    expect(legs.size).toBeGreaterThanOrEqual(4)
    expect(wood.filter((b) => b.w > 40 && b.h < 90 && b.y + b.h < foot - 200).length, 'slats').toBeGreaterThanOrEqual(3)
    expect(own(c).filter((f) => f.mat === Material.object).length, 'the rush of the seat').toBeGreaterThan(4)
  })

  it('is read the same whether it was drawn in one go or in four', () => {
    const four = drawn([0, 0, 2, 60, 4, 120], [4, 120, 5, 250], [4, 122, 60, 121, 110, 120], [110, 120, 112, 185, 114, 248]), a = size(paint(told('chair', side)).c), b = size(paint(told('chair', four)).c)
    for (const k of ['x', 'y', 'w', 'h'] as const) expect(Math.abs(a[k] - b[k])).toBeLessThan(12)
  })

  it('without a back is a stool', () => {
    const { c } = paint(told('chair', drawn([0, 0, 100, 0], [5, 2, 4, 110], [95, 2, 97, 110]))), b = size(c)
    expect(b.y).toBeGreaterThan(620 - 484 - 90)
  })

  it('has its seat where the reader says it is', () => {
    const { c } = paint(told('chair', side, {}, 0x111111, { seat: [410, 420, 600, 420] })), rush = round(own(c).filter((f) => f.mat === Material.object).map((f) => box(f.paths[0]!)))
    expect(rush.y + rush.h).toBeGreaterThan(415)
    expect(rush.y + rush.h).toBeLessThan(450)
  })
})

describe('the back of a chair', () => {
  const S = 440 / 200, Y = (y: number) => 620 + (y - 200) * S
  const wood = (c: Composition) => own(c).filter((f) => f.mat === Material.wood).map((f) => box(f.paths[0]!)), over = (c: Composition, seat: number) => wood(c).filter((b) => b.y + b.h < Y(seat) + 30 && b.y < Y(seat) - 60)
  const seat = [0, 100, 120, 100], legs = [[4, 102, 4, 200], [116, 102, 116, 200]]

  it('drawn as an arrow gets two posts and something across them', () => {
    // one of ours, and one that somebody drew
    for (const g of [drawn([92, 100, 96, 30, 102, 0, 108, 30, 110, 100], seat, ...legs), doodles.chair![3]!]) {
      const { s, c } = paint(told('chair', g)), B = s.objects[0]!.box, up = wood(c).filter((b) => b.y + b.h < B.y + B.h * 0.66), posts = up.filter((b) => b.h > B.h * 0.36 && b.w < 60).map((b) => b.x + b.w / 2)
      expect(Math.max(...posts) - Math.min(...posts), 'posts').toBeGreaterThan(50)
      expect(up.filter((b) => b.w > 50 && b.h < B.h * 0.3).length, 'across').toBeGreaterThan(0)
    }
  })

  it('drawn as one line is not a bare pole', () => {
    for (const s of [seat, [0, 100, 60, 90, 120, 100, 60, 112, 0, 100]]) expect(round(over(paint(told('chair', drawn([4, 0, 4, 98], s, ...legs))).c, 100)).w).toBeGreaterThan(50)
  })

  it('stands on legs that can carry it', () => {
    const { c } = paint(told('chair', drawn([4, 0, 4, 98], seat, ...legs))), feet = wood(c).filter((b) => b.y + b.h > 610 && b.h > 80)
    expect(feet.length).toBeGreaterThan(0)
    expect(Math.max(...feet.map((b) => b.w))).toBeGreaterThan(120 * S * 0.09)
  })
})

describe('table', () => {
  it('carries what stands on it, although a foot on the table is higher up on the paper', () => {
    const line = (p: number[]): Mark => ({ t: 'pencil', c: 0x111111, s: 5, o: 1, p: p.flatMap((v, i) => (i % 2 ? [v, 0.5] : [v])) })
    const top = [280, 380, 720, 380, 760, 470, 240, 470, 280, 380], legs = [[250, 470, 250, 660], [750, 470, 750, 660]], cup = [460, 330, 465, 430, 535, 430, 540, 330, 460, 330]
    for (const cupFirst of [false, true]) {
      const table = [top, ...legs], marks = (cupFirst ? [cup, ...table] : [...table, cup]).map(line), at = cupFirst ? 0 : 3
      const { s: { objects }, c } = paint({ v: 1, marks, mood: 'landscape', night: 0, hints: [{ kind: 'table', marks: [0, 1, 2, 3].filter((i) => i !== at) }, { kind: 'cup', marks: [at] }] } as Told)
      const places = (kind: Kind) => { const k = objects.findIndex((o) => o.kind === kind); return c.fills.flatMap((f, i) => (f.object === k && f.mat !== Material.shadow ? [i] : [])) }
      expect(Math.min(...places('cup'))).toBeGreaterThan(Math.max(...places('table')))
    }
  })

  it('drawn as three lines gets a second pair of legs, those of a face from above stay where they are', () => {
    const flat = paint(told('table', drawn([0, 100, 0, 0, 200, 0, 200, 100]))), up = (c: Composition) => new Set(own(c).filter((f) => f.mat === Material.wood && f.bulge === 0.5).map((f) => box(f.paths[0]!)).filter((b) => b.h > 70).map((b) => Math.round(b.x / 24))).size
    expect(up(flat.c)).toBeGreaterThanOrEqual(4)
    const face = paint(told('table', drawn([0, 60, 40, 0, 200, 0, 240, 60, 0, 60], [2, 60, 2, 160], [238, 60, 238, 160]))), top = own(face.c).map((f) => box(f.paths[0]!)).filter((b) => b.w > 380)
    expect(Math.min(...top.map((b) => b.y))).toBeGreaterThan(620 - 294 - 12)
  })

  it('on one foot keeps to one foot', () => {
    const { c } = paint(told('table', drawn([0, 0, 200, 0], [100, 2, 101, 60, 100, 120]))), legs = own(c).filter((f) => f.mat === Material.wood && f.bulge === 0.5).map((f) => box(f.paths[0]!)).filter((b) => b.h > 100)
    expect(new Set(legs.map((b) => Math.round((b.x + b.w / 2) / 40))).size).toBeLessThanOrEqual(2)
  })
})

describe('tent', () => {
  const front = [[0, 100, 50, 0, 100, 100]], width = (c: Composition) => size(c).w
  it('with a ridge is a house of cloth, without one a cone', () => {
    const cone = paint(told('tent', drawn(...front))).c, long = paint(told('tent', drawn(...front, [50, 0, 180, 2, 225, 92, 100, 100]))).c
    const lengths = (c: Composition) => own(c).filter((f) => f.mat === Material.cloth && f.detail === 0.65).length
    expect(lengths(cone)).toBe(0)
    expect(lengths(long)).toBeGreaterThanOrEqual(3)
  })

  it('a rope that hangs from the top is a rope and no wall', () => {
    const plain = paint(told('tent', drawn(...front), { imagination: 0 } as Partial<Told>), 0).c, roped = paint(told('tent', drawn(...front, [50, 0, 90, 40, 140, 88])), 0).c
    expect(own(roped).filter((f) => f.mat === Material.cloth).length).toBe(own(plain).filter((f) => f.mat === Material.cloth).length)
    expect(roped.lines.filter((l) => l.object === 0 && box(l.pts).w > 200).length).toBeGreaterThan(0)
    expect(width(plain)).toBeGreaterThan(300)
  })

  it('has a light inside at night', () => {
    const g = drawn(...front, [35, 98, 50, 45, 65, 98]), glow = (night: number) => Math.max(...own(paint(told('tent', g, { night })).c).map((f) => f.glow ?? 0))
    expect(glow(0)).toBe(0)
    expect(glow(1)).toBeGreaterThan(0.4)
  })
})

describe('campfire', () => {
  const flame = [20, 80, 10, 45, 25, 55, 40, 0, 55, 50, 72, 30, 66, 80, 20, 80], logs = [[0, 78, 90, 108], [90, 78, 0, 108]], lit = (c: Composition) => own(c).filter((f) => f.mat === Material.light && f.bulge)
  it('keeps the tips that were drawn', () => {
    const { c } = paint(told('campfire', drawn(flame, ...logs))), S = 440 / 108
    const top = Math.min(...lit(c).map((f) => box(f.paths[0]!).y))
    expect(Math.abs(top - (620 - 108 * S))).toBeLessThan(14)
  })

  it('gets wood when only the fire was drawn, and no second pile when there is some', () => {
    const wood = (c: Composition) => own(c).filter((f) => f.mat === Material.wood).length
    expect(wood(paint(told('campfire', drawn(flame))).c)).toBe(3)
    expect(wood(paint(told('campfire', drawn(flame, ...logs))).c)).toBe(2)
  })

  it('is tongues with air between them, inside what was drawn', () => {
    // a round hill of a fire, as some draw it, and a crown with small teeth
    const dome = Array.from({ length: 25 }, (_, k) => { const a = Math.PI * (1 + k / 24); return [60 + Math.cos(a) * 60, 80 + Math.sin(a) * 78] }).flat(), crown = [10, 80, 0, 30, 14, 4, 26, 18, 44, 0, 60, 16, 78, 2, 92, 20, 108, 6, 116, 34, 104, 80, 10, 80]
    for (const g of [[...dome, 0, 80], crown]) {
      const at = (imagination: number) => { const f = lit(paint(told('campfire', drawn(g, ...logs)), imagination).c)[0]!.paths[0]!, b = box(f); let n = 0, inside = false; for (let k = 0; k <= 120; k++) { const x = b.x + (k / 120) * b.w, y = b.y + b.h * 0.42; let w = false; for (let i = 0, j = f.length - 2; i < f.length; j = i, i += 2) if (f[i + 1]! > y !== f[j + 1]! > y && x < ((f[j]! - f[i]!) * (y - f[i + 1]!)) / (f[j + 1]! - f[i + 1]!) + f[i]!) w = !w; if (w && !inside) n++; inside = w } return { n, b } }
      const whole = at(0), open = at(1)
      expect(whole.n).toBe(1)
      expect(open.n).toBeGreaterThanOrEqual(3)
      for (const k of ['x', 'y', 'w'] as const) expect(Math.abs(open.b[k] - whole.b[k]), k).toBeLessThan(16)
      // its foot may go down to the wood, no further
      expect(open.b.y + open.b.h).toBeGreaterThan(whole.b.y + whole.b.h - 16)
      expect(open.b.y + open.b.h).toBeLessThan(620)
    }
  })

  it('no edge of wood or stone is drawn across the fire', () => {
    const { c } = paint(told('campfire', drawn(flame, ...logs))), F = box(lit(c)[0]!.paths[0]!), mid = { x: F.x + F.w * 0.35, y: F.y + F.h * 0.45, w: F.w * 0.3, h: F.h * 0.3 }
    const across = c.lines.filter((l) => l.object === 0 && l.role === 'contour' && l.color[0] < 0.45).filter((l) => { for (let k = 0; k < l.pts.length; k += 2) if (l.pts[k]! > mid.x && l.pts[k]! < mid.x + mid.w && l.pts[k + 1]! > mid.y && l.pts[k + 1]! < mid.y + mid.h) return true; return false })
    expect(across.length).toBe(0)
  })

  it('hides nothing that stands behind it: no halo of its own', () => {
    const { c } = paint(told('campfire', drawn(flame, ...logs), { night: 1 }))
    expect(c.fills.filter((f) => f.object === 0 && f.mat === Material.backdrop).length).toBe(0)
  })
})

describe('cake', () => {
  // two tiers, one candle with its flame, a wavy line of icing
  const low = [0, 100, 0, 60, 120, 60, 120, 100, 0, 100], high = [30, 60, 30, 30, 90, 30, 90, 60], candle = [60, 30, 60, 8], flame = [60, 8, 56, 2, 60, -6, 64, 2, 60, 8], S = 440 / 120, X = (x: number) => 500 + (x - 60) * S, Y = (y: number) => 620 + (y - 100) * S
  const fires = (c: Composition) => own(c).filter((f) => f.mat === Material.light && f.glow).flatMap((f) => f.paths.map(box))

  it('has as many tiers as were drawn, each with a face of its own', () => {
    // a face: wide, flat, and seen from above
    const faces = (g: number[][][]) => new Set(own(paint(told('cake', g)).c).filter((f) => f.mat === Material.object && f.bulge === 0.08).map((f) => Math.round(box(f.paths[0]!).y / 10))).size
    expect(faces(drawn(low))).toBe(1)
    expect(faces(drawn(low, high))).toBe(2)
  })

  it('lights the candles where they stand', () => {
    const c = paint(told('cake', drawn(low, high, candle, flame))).c, at = fires(c)
    expect(at.length).toBeGreaterThan(0)
    for (const b of at) { expect(Math.abs(b.x + b.w / 2 - X(60))).toBeLessThan(14); expect(b.y).toBeGreaterThan(Y(-6) - 14); expect(b.y + b.h).toBeLessThan(Y(8) + 26) }
    const three = fires(paint(told('cake', drawn(low, [20, 60, 20, 40], [60, 60, 60, 40], [100, 60, 100, 40]))).c).map((b) => b.x + b.w / 2)
    for (const x of [20, 60, 100]) expect(three.some((q) => Math.abs(q - X(x)) < 16), `candle at ${x}`).toBe(true)
  })

  it('its candles are no light of their own: a halo between them would hide them', () => {
    expect(analyze(told('cake', drawn(low, candle), { night: 1 }, 0x111111, { flame: [400, 400, 60, 20] })).lights.filter((l) => l.kind === 'lamp')).toEqual([])
  })

  it('without candles burns nothing', () => { expect(fires(paint(told('cake', drawn(low, high))).c).length).toBe(0) })

  it('keeps the icing the way it was drawn', () => {
    const wave = Array.from({ length: 25 }, (_, k) => [k * 5, 72 + Math.sin(k * 1.05) * 5]).flat(), { c } = paint(told('cake', drawn(low, wave)))
    for (let k = 4; k < wave.length - 4; k += 2) expect(off(c, X(wave[k]!), Y(wave[k + 1]!)), `at ${k}`).toBeLessThan(24)
  })

  it('stands where the reader says it does', () => {
    const { c } = paint(told('cake', drawn(low), {}, 0x111111, { plate: [250, 600, 500, 60] })), china = own(c).filter((f) => f.bulge === 0.12).map((f) => box(f.paths[0]!))
    expect(china.length).toBe(1)
    expect(Math.abs(china[0]!.w - 500)).toBeLessThan(40)
  })

  it('has the same flavour from the first line to the last', () => {
    const body = (g: number[][][]) => own(paint(told('cake', g)).c).find((f) => f.bulge === 0.5 && f.mat === Material.object && box(f.paths[0]!).w > 200)!.color
    const open = [0, 100, 0, 60, 120, 60, 120, 96], a = body(drawn(open)), b = body(drawn(low)), z = body(drawn(low, high, candle, flame))
    for (const q of [b, z]) for (const k of [0, 1, 2]) expect(Math.abs(a[k]! - q[k]!)).toBeLessThan(0.12)
  })
})

describe('icecream', () => {
  const cone = [0, 60, 60, 60, 30, 160, 0, 60], ball = (x: number, y: number, r: number) => Array.from({ length: 21 }, (_, k) => [x + Math.cos((k / 20) * Math.PI * 2) * r, y + Math.sin((k / 20) * Math.PI * 2) * r]).flat()
  const balls = (c: Composition) => own(c).filter((f) => f.bulge === 0.85).map((f) => box(f.paths[0]!)), rolls = (c: Composition) => own(c).filter((f) => f.bulge === 0.75 && f.mat === Material.object).length

  it('has as many balls as were drawn, where they were drawn', () => {
    const g = drawn(cone, ball(30, 38, 26), ball(30, 0, 22)), { c } = paint(told('icecream', g)), at = balls(c).sort((a, b) => b.y - a.y), S = 440 / 182
    expect(at.length).toBe(2)
    for (const [k, y] of [38, 0].entries()) expect(Math.abs(at[k]!.y + at[k]!.h / 2 - (620 + (y - 160) * S))).toBeLessThan(16)
    expect(balls(paint(told('icecream', drawn(cone, ball(30, 38, 26)))).c).length).toBe(1)
  })

  it('no wall shows between balls that stand together', () => {
    const { c } = paint(told('icecream', drawn(cone, ball(2, 40, 17), ball(58, 40, 17), ball(30, 12, 17)))), S = 440 / 165, x = 500 + (30 - 30) * S, solid = own(c).filter((f) => f.mat === Material.object)
    for (const y of [36, 46, 54]) { const Y = 620 + (y - 160) * S; expect(solid.some((f) => f.paths.some((p) => { let w = false; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) if (p[i + 1]! > Y !== p[j + 1]! > Y && x < ((p[j]! - p[i]!) * (Y - p[i + 1]!)) / (p[j + 1]! - p[i + 1]!) + p[i]!) w = !w; return w })), `at ${y}`).toBe(true) }
  })

  it('an empty cone gets a ball as the imagination grows', () => {
    expect(balls(paint(told('icecream', drawn(cone)), 1).c).length).toBe(1)
    expect(balls(paint(told('icecream', drawn(cone)), 0).c).length).toBe(0)
    // and it stays on the board, however big the cone is
    const big = paint(told('icecream', drawn([0, 0, 90, 0, 45, 100, 0, 0]))).c
    expect(Math.min(...balls(big).map((b) => b.y))).toBeGreaterThan(0)
  })

  it('drawn in one round without a line between is still wafer and ice', () => {
    const { c } = paint(told('icecream', drawn([30, 160, 0, 60, -4, 40, 8, 16, 30, 8, 52, 16, 64, 40, 60, 60, 30, 160]))), at = balls(c)
    expect(at.length).toBe(1)
    expect(at[0]!.h).toBeLessThan(size(c).h * 0.6)
  })

  it('a coil is soft ice', () => {
    const coil = Array.from({ length: 61 }, (_, k) => { const t = k / 60, r = 26 * (1 - t * 0.85); return [30 + Math.cos(t * Math.PI * 7) * r, 56 - t * 54 + Math.sin(t * Math.PI * 7) * r * 0.3] }).flat(), { c } = paint(told('icecream', drawn(cone, coil)))
    expect(rolls(c)).toBeGreaterThanOrEqual(3)
  })

  it('goes where the reader says the cone is', () => {
    const { c } = paint(told('icecream', drawn(cone, ball(30, 38, 26)), {}, 0x111111, { cone: [420, 360, 580, 360, 500, 600] })), walls = c.lines.filter((l) => l.object === 0).map((l) => box(l.pts)).filter((b) => b.h > 200 && b.w < 90)
    // the rim itself lies under the ice; its two walls go down from the ends of it
    expect(walls.some((b) => Math.abs(b.x - 420) < 6 && Math.abs(b.y - 360) < 6), 'left').toBe(true)
    expect(walls.some((b) => Math.abs(b.x + b.w - 580) < 6 && Math.abs(b.y - 360) < 6), 'right').toBe(true)
  })
})

describe('a bird', () => {
  const doodle = (JSON.parse(readFileSync(new URL('./fixtures/menagerie/doodles.json', import.meta.url), 'utf8')) as Record<string, number[][][]>).duck![3]!
  const landUnder = (up: number) => {
    const marks = doodle.map((p): Mark => ({ t: 'pencil', c: 0x111111, s: 5, o: 1, p: p.flatMap((v, i) => (i % 2 ? [v - up, 0.5] : [v])) }))
    const { s, c } = paint({ v: 1, marks, mood: 'landscape', night: 0, hints: [{ kind: 'bird', marks: marks.map((_, i) => i), parts: { legs: [388, 472 - up, 359, 680 - up, 584, 474 - up, 584, 652 - up] } }] } as Told)
    const land = c.fills.filter((f) => (f.object ?? -1) < 0 && (f.mat === Material.ground || f.mat === Material.field)).map((f) => f.paths.map(box)).flat().filter((b) => b.w > 900)
    return { foot: s.objects[0]!.box.y + s.objects[0]!.box.h, horizon: s.horizon, land: Math.min(...land.map((b) => b.y)) }
  }
  it('stands on the land when its feet are drawn there, instead of pushing the land away', () => {
    const { foot, horizon, land } = landUnder(0)
    expect(foot).toBeGreaterThan(horizon)
    expect(land).toBeLessThan(foot - 100)
  })
})
