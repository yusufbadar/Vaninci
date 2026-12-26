/** The finished site fetches most builders after the first painting. Nothing may be lost on the way, and nothing may stay a plain line for good. */
import { describe, expect, it, vi } from 'vitest'
import { buildersFor, complete, interpret } from '../src/engine/interpret.ts'
// the engine sees parcels.ts here, as in the finished site
import { BUILDERS, fetchBuilders } from '../src/engine/objects/index.ts'
import type * as Whole from '../src/engine/objects/index.ts'
import { loadStyle } from '../src/engine/styles/index.ts'
import type { Drawing, Kind } from '../src/engine/types.ts'
import { people } from './fixtures/people.ts'

const net = vi.hoisted(() => ({ down: false }))
vi.mock('../src/engine/objects/index.ts', () => import('../src/engine/objects/parcels.ts'))
vi.mock('../src/engine/objects/travel.ts', async (load) => { if (net.down) throw new Error('offline'); return load() })

const drawing = (name: string): Drawing => ({ v: 1, marks: people[name]!.marks }), style = await loadStyle('vangogh')
const own = (p: ReturnType<typeof interpret>, kind: Kind) => { const i = p.scene.objects.findIndex((o) => o.kind === kind); return { fills: [...p.comp.fills, ...p.comp.over].filter((f) => f.object === i).length, lines: p.comp.lines.filter((l) => l.object === i).length } }

describe('builders in parcels', () => {
  it('stay away until something is drawn that needs them; then the picture is composed again', async () => {
    const first = interpret(drawing('cottage'), style), before = own(first, 'house')
    expect(BUILDERS.house).toBeUndefined()
    expect(first.seen.map((s) => s.kind)).toContain('house')
    expect(before.lines, 'until then the lines are there as they were drawn').toBeGreaterThan(2)
    expect(await buildersFor(first)).toBe(true)
    expect(BUILDERS.house).toBeDefined()
    expect(BUILDERS.cat, 'nobody asked for it').toBeUndefined()
    const then = interpret(drawing('cottage'), style)
    expect(own(then, 'house').fills).toBeGreaterThan(before.fills + 10)
    expect(buildersFor(then)).toBeNull()
  })

  it('are tried again when the connection had dropped, but not at every stroke', async () => {
    vi.useFakeTimers()
    net.down = true
    await expect(complete(drawing('car'), style)).rejects.toThrow('did not arrive')
    net.down = false
    expect(await fetchBuilders(['car', 'sun'])).toBe(false)
    vi.advanceTimersByTime(3001)
    expect(await fetchBuilders(['car', 'sun'])).toBe(true)
    expect(BUILDERS.car).toBeDefined()
    vi.useRealTimers()
  })

  it('are waited for where a picture is painted only once', async () => {
    const once = await complete(drawing('cat'), style)
    expect(BUILDERS.cat).toBeDefined()
    expect(own(once, 'cat')).toEqual(own(interpret(drawing('cat'), style), 'cat'))
    expect(own(once, 'cat').fills).toBeGreaterThan(10)
  })

  it('are all the same in the end', async () => {
    const whole = await vi.importActual<typeof Whole>('../src/engine/objects/index.ts'), kinds = Object.keys(whole.BUILDERS) as Kind[]
    await fetchBuilders()
    expect(fetchBuilders()).toBeNull()
    expect(Object.keys(BUILDERS).sort()).toEqual([...kinds].sort())
    // `form` chooses between two of them, so it is a function of its own in both files
    for (const k of kinds) if (k !== 'form') expect(BUILDERS[k], `${k} is another one in objects/parcels.ts`).toBe(whole.BUILDERS[k])
  })
})
