import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { interpret } from '../src/engine/interpret.ts'
import { hue, toLab } from '../src/engine/color.ts'
import { Material, type Drawing } from '../src/engine/types.ts'
import { vangogh } from '../src/engine/styles/vangogh.ts'
import { freeLines } from '../src/engine/styles/vangogh/blossom.ts'
import { Dabs, MOST_DABS } from '../src/engine/styles/vangogh/dabs.ts'
import { DAB_FLOATS, Foot } from '../src/engine/styles/vangogh/hand.ts'
import { wordsOf } from '../src/engine/styles/vangogh/letters.ts'
import { extraOf } from '../src/engine/styles/vangogh/scenery.ts'
import { starOnTop } from '../src/engine/styles/vangogh/star.ts'
import { whirlOf } from '../src/engine/styles/vangogh/whirl.ts'

const pencil = (p: number[]) => ({ t: 'pencil', c: 0x1a1a1a, s: 6, o: 1, p }) as Drawing['marks'][number]
const arc = (turns: number, r: (t: number) => number) => pencil(Array.from({ length: Math.round(turns * 60) + 1 }, (_, i) => { const a = (i / 60) * 6.2832, q = r(i / 60 / turns); return [500 + Math.cos(a) * q, 380 + Math.sin(a) * q, 0.5] }).flat())
const square = (x: number, y: number, side: number, c = 0x1a1a1a) => ({ ...pencil(Array.from({ length: 49 }, (_, i) => { const t = i / 12, along = (u: number) => Math.min(1, Math.max(0, u)); return [x + side * (along(t) - along(t - 2)), y + side * (along(t - 1) - along(t - 3)), 0.5] }).flat()), c })
const read = (marks: Drawing['marks'], mode: string, live?: Drawing['marks']) => { const { scene, comp } = interpret({ v: 1, marks }, vangogh, { mode, imagination: 0.8, ...(live && { live }) }); return { scene, comp, more: extraOf(comp)! } }

describe('van Gogh, the loose touches over the painting', () => {
  it('stop at their total, and the ones laid before it stay', () => {
    const dabs = new Dabs(() => 0.5), lay = (x: number) => dabs.add({ x, y: 40, angle: 0.3, len: 20, wid: 6, foot: Foot.dab, color: [0.9, 0.8, 0.3] })
    for (let i = 1; i < MOST_DABS; i++) lay(i)
    expect(dabs.full).toBe(false)
    lay(500)
    expect(dabs.full).toBe(true)
    lay(900)
    expect(dabs.length).toBe(MOST_DABS * DAB_FLOATS)
    const { data } = dabs
    expect(data[0]).toBe(1)
    expect(data[(MOST_DABS - 1) * DAB_FLOATS]).toBe(500)
  })
})

describe('van Gogh, the star on a fir', () => {
  // an outline with `n` points, the first one straight up
  const outline = (n: number) => Float32Array.from({ length: n * 4 }, (_, i) => { const k = i >> 1, a = (k / n) * Math.PI - Math.PI / 2, q = k & 1 ? 12 : 30; return i & 1 ? 100 + q * Math.sin(a) : 500 + q * Math.cos(a) })
  const laid = (p: Float32Array, pen: boolean) => { const d = new Dabs(() => 0.5); starOnTop(d, p, [500, 100], [0.9, 0.75, 0.3], 0, pen, [-0.62, -0.78]); return d.data }

  it('has the points the visitor gave it, five if there is no telling, and shines beside the tree and not into it', () => {
    const arms = (p: Float32Array) => { const d = laid(p, false); let n = 0; for (let i = 0; i < d.length; i += DAB_FLOATS) if (d[i + 5]! > 8 && Math.hypot(d[i]! - 500, d[i + 1]! - 100) > 10) n++; return n / 2 }
    expect([outline(5), outline(6), outline(4), Float32Array.from({ length: 48 }, (_, i) => (i & 1 ? 100 + 30 * Math.sin((i >> 1) * 0.2618) : 500 + 30 * Math.cos((i >> 1) * 0.2618)))].map(arms)).toEqual([5, 6, 4, 5])
    for (const pen of [false, true]) { const d = laid(outline(5), pen); expect(d.length).toBeGreaterThan(20 * DAB_FLOATS); for (let i = 0; i < d.length; i += DAB_FLOATS) { expect(d[i + 1]!).toBeLessThan(130); expect(Math.hypot(d[i]! - 500, d[i + 1]! - 100)).toBeLessThan(75) } }
  })
})

describe('van Gogh, one line and nothing else', () => {
  // a slanting line of `n` points, drawn from the lower left
  const line = (n: number): Drawing => ({ v: 1, marks: [{ t: 'pencil', c: 0x1a1a1a, s: 6, o: 1, p: Array.from({ length: n }, (_, i) => [230 + i * 11, 640 - i * 8 + 6 * Math.sin(i / 3), 0.5]).flat() }] }) as Drawing
  const flowers = (n: number, mode = 'saintremy') => { const { scene, comp } = interpret(line(n), vangogh, { mode, imagination: 0.8 }); return { free: freeLines(scene).length, front: extraOf(comp)!.front } }

  it('becomes a branch in blossom, in every mode', () => {
    for (const mode of ['saintremy', 'arles', 'reed']) { const { free, front } = flowers(40, mode); expect(free).toBe(1); expect(front.length).toBeGreaterThan(20 * DAB_FLOATS) }
  })

  it('keeps the first flowers where they are while the line grows', () => {
    // the cleaned line itself settles by up to a unit and a half as it grows, and its flowers go with it
    const some = flowers(34).front, more = flowers(52).front, stays = (x: number, y: number) => { for (let i = 0; i < more.length; i += DAB_FLOATS) if (Math.hypot(more[i]! - x, more[i + 1]! - y) < 1.5) return true; return false }
    let seen = 0
    for (let i = 0; i < some.length; i += DAB_FLOATS) if (some[i]! < 430) { seen++; expect(stays(some[i]!, some[i + 1]!)).toBe(true) }
    expect(seen).toBeGreaterThan(60)
  })
})

describe('van Gogh, what a visitor begins with', () => {
  it('stands in the same picture while it is drawn and when the pen is lifted', () => {
    const slant = pencil(Array.from({ length: 60 }, (_, i) => [230 + i * 8, 640 - i * 6, 0.5]).flat()), of = ({ mood, night, horizon, tubes, dabs }: ReturnType<typeof read>['more']) => [mood, night, horizon, tubes?.[0], dabs.length > 0]
    for (const mode of ['saintremy', 'arles', 'reed']) for (const m of [slant, arc(3, (t) => 12 + 150 * t)]) expect(of(read([], mode, [m]).more)).toEqual(of(read([m], mode).more))
  })

  it('is a light as soon as the pen has come round, and stays the same light in the same air', () => {
    const lit = ({ comp, more }: ReturnType<typeof read>) => { const p = comp.fills.find((f) => f.mat === Material.light)!.paths[0]!, x = p.filter((_, i) => !(i & 1)), y = p.filter((_, i) => i & 1); return { mood: more.mood, sky: comp.fills[0]!.color, strokes: more.dabs.length, rim: [Math.min(...x), Math.max(...x), Math.min(...y), Math.max(...y)] } }
    for (const mode of ['saintremy', 'arles', 'reed']) for (const r of [40, 150]) {
      const ring = arc(1, () => r), drawn = lit(read([], mode, [ring])), lifted = lit(read([ring], mode))
      expect(drawn).toEqual({ ...lifted, rim: drawn.rim })
      drawn.rim.forEach((v, i) => expect(Math.abs(v - lifted.rim[i]!)).toBeLessThan(3))
    }
  })

  it('is no light when it is a ring that comes beside another thing', () => {
    const lights = (...marks: Drawing['marks']) => read(marks, 'arles').comp.fills.filter((f) => f.mat === Material.light).length, ring = arc(1, () => 60), box = square(700, 330, 120)
    expect([lights(ring), lights(ring, box), lights(box, ring)]).toEqual([1, 1, 0])
  })

  it('stands on one ground in Arles, whatever comes, unless it begins in blue', () => {
    const ground = (m: Drawing['marks'][number]) => read([m], 'arles').comp.fills[0]!.color, first = ground(arc(1, () => 90))
    for (const m of [square(400, 300, 140), arc(3, (t) => 12 + 150 * t), square(400, 300, 140, 0xd63a26)]) expect(ground(m)).toEqual(first)
    expect(ground(square(400, 300, 140, 0x2a4fb0))).not.toEqual(first)
  })

  it('is a whirl when it goes round and round, and a ring is none', () => {
    const whirls = (m: Drawing['marks'][number]) => read([m], 'saintremy').scene.strokes.filter((s) => whirlOf(s)).length
    expect(whirls(arc(3, (t) => 12 + 150 * t))).toBe(1)
    expect(whirls(arc(5, (t) => 120 + 14 * Math.sin(t * 9)))).toBe(1)
    expect(whirls(arc(1, () => 120))).toBe(0)
  })

  it('is a star in his night and a sunflower in Arles when it is a dot', () => {
    const dot = pencil([420, 300, 0.5])
    expect(read([dot], 'saintremy').more.front.length).toBe(0)
    expect(read([dot], 'saintremy').more.glowCount).toBeGreaterThan(read([], 'saintremy', [dot]).more.glowCount)
    expect(read([dot], 'arles').more.front.length).toBeGreaterThan(60 * DAB_FLOATS)
  })

  it('is a sunflower by day when it is a ring on a stem, whichever came first, and a lantern at night', () => {
    const ring = arc(1, () => 60), stem = pencil(Array.from({ length: 30 }, (_, i) => [500, 442 + 7 * i, 0.5]).flat())
    const of = (marks: Drawing['marks'], mode: string) => { const { comp, more } = read(marks, mode); return [comp.fills.some((f) => f.mat === Material.light && f.object === undefined && f.paths[0]!.length > 80), more.front.length > 30 * DAB_FLOATS] }
    for (const marks of [[ring, stem], [stem, ring]]) expect(['arles', 'reed', 'saintremy'].map((mode) => of(marks, mode))).toEqual([[false, true], [false, true], [true, false]])
  })
})

describe('van Gogh, what is written', () => {
  const along = (...q: [number, number][]) => pencil(q.flatMap(([x, y], k) => (k ? Array.from({ length: 12 }, (_, i) => { const [a, b] = q[k - 1]!, t = (i + 1) / 12; return [a + (x - a) * t, b + (y - b) * t, 0.5] }).flat() : [x, y, 0.5])))
  const L = along([200, 280], [202, 460], [290, 458]), E = [along([450, 282], [350, 280], [352, 460], [452, 458]), along([352, 368], [430, 366])], O = pencil(Array.from({ length: 61 }, (_, i) => [570 + 62 * Math.sin((i / 60) * 6.2832), 370 - 90 * Math.cos((i / 60) * 6.2832), 0.5]).flat())
  const onWord = (p: ArrayLike<number>) => Array.from(p).some((x, i) => !(i & 1) && x > 190 && x < 650 && p[i + 1]! > 270 && p[i + 1]! < 470)
  const inks = ({ comp }: ReturnType<typeof read>) => comp.lines.filter((l) => l.role === 'ink'), tinted = (m: Drawing['marks'], c: number) => m.map((q) => ({ ...q, c }) as typeof q)

  it('is one word in one colour, and its O is a ring and no light, in every mode', () => {
    for (const mode of ['saintremy', 'arles', 'reed']) {
      const leo = read([L, ...E, O], mode), lines = inks(leo), o = lines.at(-1)!.pts
      expect(wordsOf(leo.scene).map((w) => w.strokes.length)).toEqual([4])
      expect(lines.map((l) => l.color)).toEqual(Array(4).fill(lines[0]!.color))
      expect(Math.hypot(o[0]! - o.at(-2)!, o[1]! - o.at(-1)!)).toBeLessThan(20)
      expect(leo.comp.fills.filter((f) => f.mat === Material.light && f.paths.some((p) => onWord(p)))).toEqual([]) // his own stars stand further up
      expect(leo.more.front.length).toBe(0)
    }
  })

  it('has its colour from the second letter on, also while the pen is on the next one', () => {
    const half = { ...O, p: (O as { p: number[] }).p.slice(0, 90) } as typeof O
    for (const mode of ['saintremy', 'arles', 'reed']) {
      const all = [read([L, ...E], mode), read([L, ...E], mode, [half]), read([L, ...E, O], mode)].map(inks)
      expect(all.map((l) => l.length)).toEqual([3, 4, 4])
      for (const l of all.flat()) expect(l.color).toEqual(all[0]![0]!.color)
    }
  })

  it('is no word yet when it is the two sides of a trunk, or two posts', () => {
    const side = along([451, 242], [455, 517]), other = along([541, 257], [538, 500], [530, 534], [424, 536]), post = along([600, 243], [603, 517])
    for (const marks of [[side, other], [side, post]]) expect(wordsOf(read(marks, 'saintremy').scene)).toEqual([])
    expect(wordsOf(read([L, { ...O, p: (O as { p: number[] }).p.map((v, i) => (i % 3 ? v : v - 180)) } as typeof O], 'saintremy').scene).length).toBe(1)
  })

  it('stays yellow on a light sky, and on a box its O has no floor of its own', () => {
    const c = inks(read(tinted([L, ...E, O], 0xf2c230), 'arles'))[0]!.color, frame = along([120, 200], [720, 204], [716, 540], [124, 536], [121, 202])
    expect(toLab(c)[0]).toBeGreaterThan(0.75)
    expect(Math.abs(hue(c) - 95)).toBeLessThan(20)
    const inO = (x: number, y: number) => ((x - 570) / 70) ** 2 + ((y - 370) / 100) ** 2 < 1
    for (const mode of ['saintremy', 'arles', 'reed']) expect(read([frame, L, ...E, O], mode).comp.fills.filter((f) => f.paths.length === 1 && f.paths[0]!.every((_, i, p) => i & 1 || inO(p[i]!, p[i + 1]!)))).toEqual([])
  })

  it('has no star and no sunflower over an i', () => {
    const word = pencil(Array.from({ length: 150 }, (_, i) => [260 + i * 2.6 + 26 * Math.sin(i / 4), 420 - 42 * Math.cos(i / 4), 0.5]).flat()), dot = pencil([430, 340, 0.5])
    expect(read([word, dot], 'saintremy').more.glowCount).toBe(read([word], 'saintremy').more.glowCount)
    expect(read([word, dot], 'arles').more.front.length - read([word], 'arles').more.front.length).toBeLessThan(12 * DAB_FLOATS)
  })
})

describe('van Gogh, things without a name', () => {
  const at = (points: [number, number][]) => { const p: number[] = []; points.forEach(([x, y], i) => { if (!i) { p.push(x, y, 0.5); return } const [u, v] = points[i - 1]!, n = Math.max(1, Math.round(Math.hypot(x - u, y - v) / 9)); for (let k = 1; k <= n; k++) p.push(u + ((x - u) * k) / n, v + ((y - v) * k) / n, 0.5) }); return pencil(p) }
  const oval = (cx: number, cy: number, rx: number, ry: number, turns = 1) => pencil(Array.from({ length: Math.round(56 * turns) + 1 }, (_, i) => { const a = (i / 56) * Math.PI * 2; return [cx + Math.cos(a) * rx * (1 - 0.1 * (i / 56)), cy + Math.sin(a) * ry * (1 - 0.1 * (i / 56)), 0.5] }).flat())
  const bodyAt = (comp: ReturnType<typeof read>['comp'], x: number, y: number) => comp.fills.some((f) => f.mat === Material.object && f.paths.some((p) => { let hit = false; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) if (p[i + 1]! > y !== p[j + 1]! > y && x < ((p[j]! - p[i]!) * (y - p[i + 1]!)) / (p[j + 1]! - p[i + 1]!) + p[i]!) hit = !hit; return hit }))
  const potato = (dx = 0, dy = 0) => at(([[300, 420], [318, 320], [430, 262], [560, 280], [676, 300], [704, 400], [640, 486], [500, 508], [372, 500], [300, 420]] as [number, number][]).map(([x, y]) => [x + dx, y + dy]))
  const legs = [at([[380, 500], [368, 610]]), at([[430, 506], [428, 612]]), at([[600, 494], [612, 608]])], floor = (comp: ReturnType<typeof read>['comp']) => comp.fills.find((f) => f.mat === Material.wood && f.object === undefined && f.grad)

  it('keep their body although one of their parts winds round itself', () => {
    for (const mode of ['saintremy', 'arles', 'reed']) expect(bodyAt(read([potato(), oval(690, 500, 60, 54, 1.7)], mode).comp, 500, 380)).toBe(true)
  })

  it('stand inside the land, which stays where it is when they get legs; a scribble has none', () => {
    const body = potato()
    for (const mode of ['saintremy', 'arles', 'reed']) {
      const alone = floor(read([body, at([[400, 340], [408, 440]])], mode).comp)?.grad?.[1] ?? 0 // its lowest edge is at 508
      expect(508 - alone).toBeGreaterThan(18)
      expect(508 - alone).toBeLessThan(64)
      expect(floor(read([arc(6, (t) => 150 * Math.abs(Math.sin(t * 40)) + 20)], mode).comp)).toBeUndefined()
      const { comp } = read([body, ...legs], mode), y = floor(comp)?.grad?.[1] ?? 0
      expect(bodyAt(comp, 500, 380)).toBe(true)
      expect(y).toBe(alone)
    }
  })

  it('show what was drawn on them, a small closed shape as a dark spot and never as a lit window', () => {
    const { comp } = read([potato(), oval(590, 350, 26, 22), at([[400, 340], [408, 440]])], 'saintremy')
    const spot = comp.fills.filter((f) => f.mat === Material.object && f.paths.length === 1).findLast((f) => { const p = f.paths[0]!; let x = 0, y = 0, w = 0; for (let i = 0; i < p.length; i += 2) { x += p[i]! / (p.length / 2); y += p[i + 1]! / (p.length / 2) } for (let i = 0; i < p.length; i += 2) w = Math.max(w, Math.abs(p[i]! - x)); return Math.abs(x - 590) < 14 && Math.abs(y - 350) < 14 && w < 40 })
    expect(spot).toBeDefined()
    expect(Math.max(...spot!.color)).toBeLessThan(0.45)
    expect(comp.lines.some((l) => l.role === 'detail' && Math.max(...l.color) < 0.35 && Math.abs(l.pts[0]! - 400) < 9)).toBe(true)
  })

  it('close a scribbled eye into one dark patch without a wire in it', () => {
    const eye = pencil(Array.from({ length: 90 }, (_, i) => [590 + Math.cos(i * 0.62) * (12 + 14 * Math.abs(Math.sin(i * 0.37))), 350 + Math.sin(i * 0.62) * (9 + 12 * Math.abs(Math.cos(i * 0.29))), 0.5]).flat())
    for (const mode of ['saintremy', 'arles', 'reed']) {
      const { comp } = read([potato(), eye], mode), within = (p: ArrayLike<number>) => { let n = 0; for (let k = 0; k < p.length; k += 2) if (Math.hypot(p[k]! - 590, p[k + 1]! - 350) < 34) n++; return n > p.length / 4 }
      // with the brush it is an eye: brown, a dark middle, a light left in it
      expect(comp.fills.filter((f) => f.mat === Material.object && f.paths.length === 1 && within(f.paths[0]!)).map((f) => (Math.max(...f.color) < 0.3 ? 'dark' : Math.max(...f.color) > 0.9 ? 'light' : 'brown'))).toEqual(mode === 'reed' ? ['dark'] : ['brown', 'dark', 'light'])
      expect(comp.lines.filter((l) => l.role === 'detail' && within(l.pts))).toHaveLength(0)
    }
  })
})

/** The doodles strangers made of one thing, 440 across, standing on the ground, and told what they are. */
const told = (set: string, kind: string): Drawing[] => (JSON.parse(readFileSync(new URL(`./fixtures/${set}/doodles.json`, import.meta.url), 'utf8'))[kind] as (number[] | number[][])[][]).map((every) => {
  // either the xs and the ys of a stroke, or its points one after another
  const g = every.map((s) => (Array.isArray(s[0]) ? (s as number[][]) : [0, 1].map((k) => (s as number[]).filter((_, i) => (i & 1) === k))))
  const xs = g.flatMap((s) => s[0]!), ys = g.flatMap((s) => s[1]!), x0 = Math.min(...xs), x1 = Math.max(...xs), y1 = Math.max(...ys), k = 440 / Math.max(x1 - x0, y1 - Math.min(...ys)), marks = g.map((s) => pencil(s[0]!.flatMap((x, i) => [500 + (x - (x0 + x1) / 2) * k, 620 + (s[1]![i]! - y1) * k, 0.5])))
  return { v: 1, marks, mood: 'landscape', night: 0, hints: [{ kind, marks: marks.map((_, i) => i) }] } as Drawing
})
const picture = (d: Drawing, mode: string) => { const { scene, comp } = interpret(d, vangogh, { mode, imagination: 0.8 }); return { scene, comp, more: extraOf(comp)! } }

describe('van Gogh, things told by name', () => {
  it('lets a fire burn in licks, with no line round the flames and no ring round the light', () => {
    for (const d of told('everyday', 'campfire')) for (const mode of ['saintremy', 'arles', 'reed']) {
      const { comp, more } = picture(d, mode), flames = comp.fills.filter((f) => f.object === 0 && f.mat === Material.light && f.flow?.mode === 'flame')
      if (mode !== 'reed') expect(flames.every((f) => f.bulge === 0)).toBe(true)
      expect(more.dabs.length).toBeGreaterThan(60 * DAB_FLOATS)
      expect(comp.lines.some((l) => l.object === 0 && l.role === 'accent' && l.pts.length > 40)).toBe(false)
    }
  })

  it('draws a dark line along the posts of a chair, over loaded yellow', () => {
    for (const d of told('everyday', 'chair')) {
      const { comp } = picture(d, 'arles'), wood = comp.fills.filter((f) => f.object === 0 && f.mat === Material.wood)
      expect(comp.lines.filter((l) => l.object === 0 && Math.max(...l.color) < 0.4).length).toBeGreaterThan(5)
      expect(wood.every((f) => { const h = hue(f.color); return h > 45 && h < 100 })).toBe(true)
    }
  })

  it('gives a table dark edges too, and they stop where something stands before it', () => {
    for (const d of told('everyday', 'table')) for (const mode of ['arles', 'reed']) expect(picture(d, mode).comp.lines.filter((l) => l.object === 0 && Math.max(...l.color) < 0.4).length).toBeGreaterThan(3)
    const [d] = told('everyday', 'table'), cup = square(470, 490, 150), both = { ...d!, marks: [...d!.marks, cup], hints: [...(d as { hints?: object[] }).hints!, { kind: 'cup', marks: [d!.marks.length] }] } as Drawing, { scene, comp } = picture(both, 'arles'), at = scene.objects.findIndex((o) => o.kind === 'table')
    const box = scene.objects.find((o) => o.kind === 'cup')!.box
    for (const l of comp.lines.filter((l) => l.object === at)) for (let k = 0; k < l.pts.length; k += 2) expect(Math.abs(l.pts[k]! - box.x - box.w / 2) < box.w * 0.25 && Math.abs(l.pts[k + 1]! - box.y - box.h / 2) < box.h * 0.25).toBe(false)
  })

  it('has no yellow ice cream where nobody asked for one, and leaves the visitor\'s own', () => {
    const ice = (d: Drawing) => picture(d, 'arles').comp.fills.filter((f) => f.object === 0 && f.bulge === 0.85), yellow = (d: Drawing) => ice(d).some((f) => { const h = hue(f.color), [, a, b] = toLab(f.color); return Math.hypot(a, b) > 0.06 && h > 75 && h < 110 })
    const all = told('everyday', 'icecream').map((d) => ({ ...d, mood: 'still' }) as Drawing)
    expect(all.filter((d) => ice(d).length > 0).length).toBeGreaterThan(5)
    for (const d of all) expect(yellow(d)).toBe(false)
    expect(all.some((d) => yellow({ ...d, marks: d.marks.map((m) => ({ ...m, c: 0xf2c619 })) }))).toBe(true)
  })

  it('turns no haunch into a target', () => {
    for (const kind of ['horse', 'rabbit']) for (const d of told('menagerie', kind)) for (const f of picture(d, 'saintremy').comp.fills) {
      if (f.object !== 0 || f.mat !== Material.object || f.flow?.mode !== 'swirl' || (f.detail ?? 0) > 0.8) continue
      const p = f.paths[0]!, xs = p.filter((_, k) => !(k & 1)), [x] = f.flow.at
      expect(x < Math.min(...xs) || x > Math.max(...xs)).toBe(true)
    }
  })

  it('lays a pond round a swimming duck, with reeds at its ends', () => {
    for (const d of told('menagerie', 'duck')) for (const mode of ['saintremy', 'reed']) {
      const { scene, comp } = picture(d, mode), water = comp.fills.filter((f) => f.object === 0 && f.mat === Material.water), { x, w } = scene.objects[0]!.box
      if (!water.length) continue // it stands on its feet
      const xs = water[0]!.paths[0]!.filter((_, k) => !(k & 1)), reeds = comp.lines.filter((l) => l.object === -1 && l.role === 'detail').map((l) => l.pts[0]!)
      expect(Math.min(...xs)).toBeLessThan(x + w * 0.2)
      expect(reeds.some((u) => u < x + w / 2) && reeds.some((u) => u > x + w / 2)).toBe(true)
    }
  })
})
