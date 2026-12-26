/** Leonardo's oil has no outlines, but a string is a thing: it stays, from the knot of the balloon to the hand that holds it, and so do the cables of a bridge. */
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { interpret } from '../src/engine/interpret.ts'
import '../src/engine/objects/index.ts'
import { loadStyle } from '../src/engine/styles/index.ts'
import { oils } from '../src/engine/styles/leonardo/oil.ts'
import type { Mark } from '../src/engine/types.ts'

const stroke = (at: (t: number) => [number, number], n = 24): Mark => ({ t: 'pencil', c: 0x111111, s: 5, o: 1, p: Array.from({ length: n + 1 }, (_, i) => [...at(i / n), 0.5]).flat() })
const ring = (x: number, y: number, rx: number, ry: number) => stroke((t) => [x + Math.cos(t * Math.PI * 2) * rx, y + Math.sin(t * Math.PI * 2) * ry], 40)
const line = (x0: number, y0: number, x1: number, y1: number) => stroke((t) => [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t])
const cords = async (marks: Mark[]) => {
  const { scene, comp } = interpret({ v: 1, marks }, await loadStyle('leonardo'), { mode: 'sfumato', imagination: 1 }), plan = oils.get(comp)!
  return { kinds: scene.objects.map((o) => o.kind), cords: plan.cords, stand: plan.stand }
}
const fixture = (name: string): Mark[] => { const d = JSON.parse(readFileSync(new URL(`./fixtures/made/${name}.json`, import.meta.url), 'utf8')) as Mark[] | { marks: Mark[] }; return Array.isArray(d) ? d : d.marks }

describe('cords in oil', () => {
  it('hang from every balloon, end in the hand that holds one, and carry a bridge', async () => {
    // somebody with a balloon
    const held = await cords([ring(400, 340, 41, 41), line(400, 381, 400, 500), line(400, 420, 330, 470), line(400, 420, 470, 460), line(400, 500, 360, 610), line(400, 500, 440, 610), ring(575, 180, 55, 70), line(573, 250, 471, 459)])
    expect(held.kinds).toEqual(expect.arrayContaining(['figure', 'balloon']))
    expect(held.cords).toHaveLength(1)
    const { pts } = held.cords[0]!, n = pts.length, hands = held.stand[0]!.b.arms.map((a) => a.h.at(0.42, 0))
    expect(Math.min(...hands.map(([x, y]) => Math.hypot(x - pts[n - 2]!, y - pts[n - 1]!)))).toBeLessThan(1)
    expect(Math.hypot(pts[0]! - 575, pts[1]! - 254)).toBeLessThan(16)
    // nobody holds these, and the bags themselves keep no outline
    expect((await cords(fixture('balloon-toys'))).cords.map((q) => q.string)).toEqual([true, true, true])
    expect((await cords(fixture('bridge-cables'))).cords.map((q) => q.string)).toEqual([false, false, false])
    expect((await cords(fixture('balloon-one'))).cords).toHaveLength(0)
  })
})
