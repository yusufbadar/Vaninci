/** Whatever somebody draws, or sends in a link: no painter stumbles over it, and every shape they get is made of real numbers. */
import { describe, expect, it } from 'vitest'
import { pack, unpack } from '../src/engine/codec.ts'
import { interpret } from '../src/engine/interpret.ts'
import '../src/engine/objects/index.ts'
import { loadStyle } from '../src/engine/styles/index.ts'
import type { ArtistId, Mark, Tool } from '../src/engine/types.ts'

const TOOLS: Tool[] = ['pencil', 'pen', 'brush', 'marker', 'spray', 'eraser', 'fill', 'line', 'rect', 'ellipse', 'triangle', 'star']
/** The same row of chances every time. */
function chances(seed: number) {
  const next = () => (seed = (seed * 48271) % 2147483647) / 2147483647
  return { next, one: <T>(of: readonly T[]) => of[Math.floor(next() * of.length)]! }
}

/** One to nine marks of any tool and size: dots, dashes, wild scribbles, half of them beside the paper. */
function any({ next, one }: ReturnType<typeof chances>): Mark[] {
  const beside = one([0, 0, 200])
  return Array.from({ length: 1 + Math.floor(next() * 9) }, () => {
    const t = one(TOOLS), steps = t === 'fill' ? 0 : ['line', 'rect', 'ellipse', 'triangle', 'star'].includes(t) ? 1 : one([0, 0, 1, 6, 60]), far = one([0, 1, 12, 60, 400])
    let x = next() * (1000 + 2 * beside) - beside, y = next() * (800 + 2 * beside) - beside
    const p = [x, y, next()]
    for (let i = 0; i < steps; i++) { x += (next() - 0.5) * far; y += (next() - 0.5) * far; p.push(x, y, next()) }
    return { t, c: Math.floor(next() * 0xffffff), s: one([0.5, 2, 6, 14, 40, 140, 400]), o: one([1, 1, next()]), p }
  })
}

/** Where the first number is that is none. */
function odd(v: unknown, way: string, seen = new Set<unknown>()): string | null {
  if (typeof v === 'number') return Number.isNaN(v) ? way : null
  if (!v || typeof v !== 'object' || seen.has(v)) return null
  seen.add(v)
  if (ArrayBuffer.isView(v)) return (v as Float32Array).every(Number.isFinite) ? null : way
  for (const [k, w] of v instanceof Map ? v : Object.entries(v)) { const found = odd(w, `${way}.${k}`, seen); if (found) return found }
  return null
}

describe('any drawing at all', () => {
  it.each(['vangogh', 'leonardo', 'picasso', 'monet', 'michelangelo'] as ArtistId[])('is something that %s can paint', async (artist) => {
    const style = await loadStyle(artist), luck = chances(artist.length * 7919)
    for (let i = 0; i < 150; i++) {
      // the way every drawing takes that comes from outside
      const drawing = await unpack(await pack({ v: 1, marks: any(luck) })), mode = luck.one(style.modes).id
      const { comp, ink } = interpret(drawing, style, { mode, imagination: luck.next() })
      expect(odd({ comp, ink }, mode), JSON.stringify(drawing.marks)).toBeNull()
    }
  })
})
