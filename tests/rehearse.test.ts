/** Shaders are made in the background, before a hand takes over; and a driver that cannot make one ends in a message, never in waiting. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Painter } from '../src/engine/painter.ts'
import { interpret } from '../src/engine/interpret.ts'
import { Session } from '../src/engine/session.ts'
import type { FromEngine } from '../src/engine/protocol.ts'
import { validMode } from '../src/engine/style.ts'
import { loadStyle } from '../src/engine/styles/index.ts'
import type { ArtistId, Mark } from '../src/engine/types.ts'
import { ARTISTS, driver, witness } from './fixtures/driver.ts'
import { people } from './fixtures/people.ts'

const marks = (): Mark[] => structuredClone(people.cottage!.marks) as Mark[]
const errors: string[] = []
beforeEach(() => {
  errors.length = 0
  vi.stubGlobal('requestAnimationFrame', (f: (t: number) => void) => setTimeout(() => f(performance.now()), 4))
  vi.stubGlobal('cancelAnimationFrame', clearTimeout)
  vi.spyOn(console, 'error').mockImplementation((...a: unknown[]) => { errors.push(a.map((x) => (x instanceof Error ? x.message : String(x))).join(' ')) })
})
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); vi.restoreAllMocks() })

/** A painter at work on a wall of its own, and everything it says. */
function studio(of: ReturnType<typeof driver>, on = marks()) {
  const said: FromEngine[] = [], session = new Session((m) => { said.push(m) })
  session.open({ width: 320, height: 256, getContext: () => of.gl, addEventListener() {} } as unknown as OffscreenCanvas)
  session.handle({ type: 'marks', marks: on, instant: true })
  const until = (what: (m: FromEngine) => boolean, from = 0) => vi.waitFor(() => { const m = said.slice(from).find(what); if (!m) throw new Error(`only heard ${said.slice(from).map((x) => x.type).join(', ') || 'nothing'}`); return m }, { timeout: 15_000, interval: 5 })
  const paints = (artist: ArtistId, from = 0) => until((m) => m.type === 'painted' && m.artist === artist, from)
  const close = () => session.handle({ type: 'visible', on: false })
  return { session, said, until, paints, close }
}
const spoil = async (artist: ArtistId) => { const s = await loadStyle(artist); return s.ambient(s.modes[0]!.id).trim() }

describe('a rehearsal', () => {
  it('has every shader made that the first picture needs, and draws nothing that could be seen', async () => {
    for (const id of ARTISTS) for (const { id: mode } of (await loadStyle(id)).modes) {
      const { gl, seen } = driver(), painter = new Painter(gl), style = await loadStyle(id), picture = interpret({ v: 1, marks: marks() }, style, { mode }), { draws } = seen
      seen.widest = 0
      await painter.rehearse(style, mode, () => [picture], 320, 256)
      const { programs } = seen
      expect(programs, `${id} ${mode}`).toBeGreaterThan(10)
      expect(seen.draws, `${id} ${mode} drew, each program in two or three ways`).toBeLessThan(draws + 3 * programs)
      expect(seen.widest, `${id} ${mode}: on small sheets only`).toBe(4)
      painter.setStyle(style, mode)
      painter.show(picture, true)
      painter.frame(10, 0, 320, 256)
      expect(seen.programs, `${id} ${mode}: shaders made while everybody waits`).toBe(programs)
      expect(seen.draws).toBeGreaterThan(draws + 10)
    }
  })
  it('lets every program draw in the way it will draw, so that the driver has nothing left to do then', async () => {
    for (const id of ARTISTS) for (const { id: mode } of (await loadStyle(id)).modes) {
      const { gl, ways } = witness(), painter = new Painter(gl), style = await loadStyle(id), picture = interpret({ v: 1, marks: marks() }, style, { mode })
      await painter.rehearse(style, mode, () => [picture], 320, 256)
      const rehearsed = new Map([...ways].map(([p, w]) => [p, new Set(w)]))
      ways.clear()
      painter.setStyle(style, mode)
      painter.show(picture, true)
      painter.frame(10, 0, 320, 256)
      expect(rehearsed.size, `${id} ${mode}`).toBeGreaterThan(8)
      for (const [p, real] of ways) for (const way of real) expect([...(rehearsed.get(p) ?? [])], `${id} ${mode}: ${p.slice(260, 700)}`).toContain(way)
      ways.clear()
      await painter.rehearse(style, mode, () => [picture], 320, 256)
      expect(ways.size, `${id} ${mode}: what has drawn once need not do it again`).toBe(0)
    }
  })
  it('does not stand in the way when it fails', async () => {
    const { gl } = driver(), style = await loadStyle('monet'), warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    await new Painter(gl).rehearse(style, style.modes[0]!.id, () => { throw new Error('no picture') }, 320, 256)
    expect(warn).toHaveBeenCalledOnce()
  })
  it('waits for a weak chip for as long as it gets anything done', async () => {
    vi.useFakeTimers()
    const chip = { pace: 0 }, { gl, seen } = driver(chip), painter = new Painter(gl), style = await loadStyle('monet'), mode = style.modes[0]!.id, { programs } = seen
    let over = false
    chip.pace = 3000
    void painter.rehearse(style, mode, () => [interpret({ v: 1, marks: marks() }, style, { mode })], 320, 256).then(() => { over = true })
    await vi.advanceTimersByTimeAsync(3000 * (seen.programs - programs) - 100)
    expect(over).toBe(false)
    await vi.advanceTimersByTimeAsync(200)
    expect(over).toBe(true)
  })
  it('does not wait for ever for a driver that never says it is done, and not as long the second time', async () => {
    vi.useFakeTimers()
    // with nothing on the paper there are two rehearsals, one of them for a stamp nobody sees
    for (const on of [marks(), []]) {
      const { paints, session, said, close } = studio(driver({ silent: true }), on)
      session.handle({ type: 'style', artist: 'monet' })
      await vi.dynamicImportSettled()
      await vi.advanceTimersByTimeAsync(9500)
      await paints('monet')
      const n = said.length
      session.handle({ type: 'style', artist: 'vangogh' })
      await vi.dynamicImportSettled()
      await vi.advanceTimersByTimeAsync(1500)
      await paints('vangogh', n)
      close()
    }
  })
})

describe('the tables', () => {
  /** What a painter holds after these artists have painted, one after the other. */
  const after = async (who: number[], hang = false, painter = new Painter(driver().gl)) => {
    for (const i of who) {
      const style = await loadStyle(ARTISTS[i]!), mode = style.modes[0]!.id
      if (hang) painter.setStyle(style, mode); else painter.cut(style, mode)
      painter.show(interpret({ v: 1, marks: marks() }, style, { mode }), true)
      painter.frame(10, 0, 320, 256)
    }
    return { painter, held: painter.g.held.textures }
  }
  it('stay laid for the hand at work and the one before it; the others give back what they hold, and get it anew', async () => {
    const two = await after([3, 4]), all = await after([0, 1, 2, 3, 4]), { held } = all
    expect(held, 'only the brushes of the others stay in the jar').toBeLessThanOrEqual(two.held + 3)
    expect((await after([3, 4, 3, 4], false, all.painter)).held, 'to and fro').toBe(held)
    expect((await after([0, 1, 2, 3, 4, 0, 1, 2, 3, 4], false, all.painter)).held, 'round and round').toBe(held)
    all.painter.dispose()
    expect(all.painter.g.held).toEqual({ textures: 0, targets: 0, programs: 0 })
  })
  it('stay laid for all while pictures for the gallery change hands, and are cleared when that is over', async () => {
    vi.useFakeTimers()
    const two = await after([3, 4]), all = await after([0, 1, 2, 3, 4], true)
    expect(all.held).toBeGreaterThan(two.held + 10)
    vi.advanceTimersByTime(21_000)
    expect(all.painter.g.held.textures).toBeLessThanOrEqual(two.held + 3)
  })
})

describe('a mode', () => {
  it('that the artist does not have is replaced by the first', async () => {
    const style = await loadStyle('monet'), [first, second] = style.modes
    expect([undefined, '', 'constructor', '__proto__', 'saintremy', second!.id].map((m) => validMode(style, m))).toEqual([first!.id, first!.id, first!.id, first!.id, first!.id, second!.id])
    const { session, said, until, close } = studio(driver())
    session.handle({ type: 'still', id: 3, as: 'none' as 'bitmap', drawing: { v: 1, marks: marks() }, artist: 'monet', mode: '__proto__', width: 100, height: 80 })
    session.handle({ type: 'style', artist: 'monet', mode: 'toString' })
    expect(await until((m) => m.type === 'painted')).toMatchObject({ mode: first!.id })
    expect(said.filter((m) => m.type === 'failed')).toEqual([])
    close()
  })
})

describe('a shader that cannot be made', () => {
  it('is reported with its log, and the next artist paints', async () => {
    const d = driver({ refuses: [await spoil('vangogh')] }), { session, said, until, paints, close } = studio(d)
    session.handle({ type: 'style', artist: 'vangogh' })
    expect(await until((m) => m.type === 'failed')).toEqual({ type: 'failed', reason: 'stuck' })
    expect(errors.join('\n')).toMatch(/combine:vangogh[\s\S]*no matching overloaded function/)
    const n = said.length
    session.handle({ type: 'style', artist: 'monet' })
    await paints('monet', n)
    close()
  })
  it('leaves the picture on the wall alone, whether it was needed for a visit or a thumbnail', async () => {
    const d = driver(), { session, said, until, paints, close } = studio(d)
    session.handle({ type: 'style', artist: 'monet' })
    await paints('monet')
    d.refuses.push(await spoil('vangogh'))
    const n = said.length
    session.handle({ type: 'prepare', artist: 'vangogh' })
    session.handle({ type: 'still', id: 7, as: 'bitmap', drawing: { v: 1, marks: marks() }, artist: 'vangogh', width: 100, height: 80 })
    expect(await until((m) => m.type === 'still', n)).toMatchObject({ id: 7, error: expect.stringContaining('combine:vangogh') })
    session.handle({ type: 'marks', marks: marks().slice(1) })
    await until((m) => m.type === 'seen', n)
    await new Promise((r) => setTimeout(r, 400))
    expect(said.slice(n).filter((m) => m.type === 'failed')).toEqual([])
    expect(errors).toEqual([])
    close()
  })
  it('costs only the change of hands when that is what it is for', async () => {
    const { session, said, paints, close } = studio(driver({ refuses: ['uPlain'] }))
    session.handle({ type: 'style', artist: 'monet' })
    await paints('monet')
    expect(said.filter((m) => m.type === 'failed')).toEqual([])
    close()
  })
})
