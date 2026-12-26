/** A rehearsal on the trial drawings covers whatever is drawn afterwards, in every hand: no shader is made, and none draws in a new way, while somebody draws. */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { interpret } from '../src/engine/interpret.ts'
import { BUILDERS as FIRST } from '../src/engine/objects/parcels.ts'
import { Painter } from '../src/engine/painter.ts'
import type { FromEngine } from '../src/engine/protocol.ts'
import { rubbedOut } from '../src/engine/scene/stage.ts'
import { Session } from '../src/engine/session.ts'
import { loadStyle } from '../src/engine/styles/index.ts'
import { TRIAL } from '../src/engine/trial.ts'
import type { Mark, Tool } from '../src/engine/types.ts'
import { DOODLES } from './fixtures/doodles.ts'
import { ARTISTS, driver, witness } from './fixtures/driver.ts'
import { people } from './fixtures/people.ts'

afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals() })

describe('the rehearsal', () => {
  it.each(ARTISTS)('of %s leaves nothing for a first visit: a line grows and ends, another one, Undo', async (id) => {
    vi.useFakeTimers()
    vi.stubGlobal('requestAnimationFrame', (f: (t: number) => void) => setTimeout(() => f(performance.now()), 33))
    vi.stubGlobal('cancelAnimationFrame', clearTimeout)
    const line = (y: number): Mark => ({ t: 'pencil', c: 0x111111, s: 4, o: 1, p: Array.from({ length: 30 }, (_, i) => [200 + i * 18, y + 30 * Math.sin(i / 4), 0.5]).flat() })
    const go = (ms: number) => vi.advanceTimersByTimeAsync(ms), lacks: string[] = [], { modes } = await loadStyle(id)
    for (const { id: mode } of modes) {
      const { gl, ways } = witness(), said: FromEngine[] = [], session = new Session((m) => { said.push(m) })
      const draw = async (m: Mark, before: Mark[]) => {
        session.handle({ type: 'live', mark: { ...m, p: m.p.slice(0, 3) } })
        for (let i = 3; i < m.p.length; i += 9) { session.handle({ type: 'more', pts: Float32Array.from(m.p.slice(i, i + 9)) }); await go(33) }
        session.handle({ type: 'marks', marks: [...before, m] })
        session.handle({ type: 'live', mark: null })
        await go(4000)
      }
      session.open({ width: 320, height: 256, getContext: () => gl, addEventListener() {} } as unknown as OffscreenCanvas)
      session.handle({ type: 'style', artist: id, mode })
      for (let i = 0; i < 100 && !said.some((m) => m.type === 'painted'); i++) { await vi.dynamicImportSettled(); await go(33) }
      expect(said.map((m) => m.type), `${id} ${mode}`).toContain('painted')
      const rehearsed = new Map([...ways].map(([p, w]) => [p, new Set(w)]))
      ways.clear()
      await draw(line(300), [])
      await draw(line(480), [line(300)])
      session.handle({ type: 'marks', marks: [line(300)] })
      await go(4000)
      const seen = new Map([...ways].map(([p, w]) => [p, new Set(w)]))
      session.handle({ type: 'visible', on: false })
      for (const [p, real] of seen) for (const way of real) if (!rehearsed.get(p)?.has(way)) lacks.push(`${id} ${mode}: ${p.slice(p.lastIndexOf('#version')).replace(/^[\s\S]*?(?=uniform sampler|in vec2|flat in)/, '').slice(0, 120).replace(/\s+/g, ' ')} ${way} INSTEAD OF ${[...(rehearsed.get(p) ?? [])].join(' ')}`)
    }
    // each names the hand, the shader, the way it drew (primitive, instances, textures, blending ...) and the ways that were rehearsed
    expect(lacks).toEqual([])
  }, 60_000)
  it.each(ARTISTS)('of %s on a blank canvas has every shader made that any drawing needs, and waits for no builder', async (id) => {
    const line = people.cottage!.marks[0]! as Mark, tools: Tool[] = ['pencil', 'pen', 'brush', 'marker', 'spray', 'eraser', 'fill']
    const all = [[line], ...tools.map((t) => [line, { ...line, t, s: 40, c: 0x3366cc }]), ...Object.values(DOODLES).map((d) => d.marks), ...Object.values(people).map((d) => d.marks)] as Mark[][]
    let painted = 0
    for (const { id: mode } of (await loadStyle(id)).modes) {
      const { gl, seen } = driver(), painter = new Painter(gl), style = await loadStyle(id), read = (m: readonly Mark[]) => interpret({ v: 1, marks: [...m] }, style, { mode }), trial = read(TRIAL.marks)
      expect(trial.scene.objects.map((o) => o.kind).filter((k) => !FIRST[k]), `${id} ${mode}`).toEqual([])
      await painter.rehearse(style, mode, () => [trial], 320, 256)
      const { programs } = seen
      painter.setStyle(style, mode)
      for (const [i, m] of all.entries()) {
        const p = read(m)
        if (rubbedOut(p.scene.strokes)) continue // the canvas is bare then
        painted++
        painter.show(p, true)
        painter.frame(10, 0, 320, 256)
        expect(seen.programs, `${id} ${mode}, drawing ${i}`).toBe(programs)
      }
    }
    expect(painted).toBeGreaterThan(3 * 50)
  }, 60_000)
})
