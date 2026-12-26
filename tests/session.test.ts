/** One painter at work: what is on the wall keeps up with the page, sleeps in time, and survives a graphics chip that goes away. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Gfx } from '../src/engine/gl.ts'
import type { Painter } from '../src/engine/painter.ts'
import { Session } from '../src/engine/session.ts'
import type { FromEngine } from '../src/engine/protocol.ts'
import type { ArtistId, Mark } from '../src/engine/types.ts'
import { people } from './fixtures/people.ts'

/** A graphics driver that paints nothing. It can refuse the next framebuffer, and remembers which ones were made after it was lost. */
function driver() {
  const state = { refuse: 0, age: 0, old: 0, deleted: 0 }, numbers = new Map<string, number>(), born = new WeakMap<object, number>()
  const number = (name: string) => numbers.get(name) ?? numbers.set(name, numbers.size + 1).size
  const answers: Record<string, unknown> = {
    drawingBufferWidth: 320, drawingBufferHeight: 256,
    getExtension: () => ({ COMPLETION_STATUS_KHR: number('done') }),
    isContextLost: () => false,
    getProgramParameter: (_: unknown, what: number) => what === number('LINK_STATUS') || what === number('done'),
    createFramebuffer: () => { const f = {}; born.set(f, state.age); return f },
    bindFramebuffer: (_: unknown, f: object | null) => { if (f && born.get(f) !== state.age) state.old++ },
    deleteFramebuffer: () => { state.deleted++ },
    checkFramebufferStatus: () => (state.refuse && state.refuse-- ? 0 : number('FRAMEBUFFER_COMPLETE')),
    getSyncParameter: () => number('SIGNALED'),
  }
  const gl = new Proxy({} as Record<string, unknown>, {
    get(_, name) {
      if (typeof name !== 'string') return undefined
      if (name in answers) return answers[name]
      return /^[A-Z][A-Z0-9_]*$/.test(name) ? number(name) : () => ({})
    },
  }) as unknown as WebGL2RenderingContext
  return { gl, state }
}

let frames: ((now: number) => void)[] = [], now = 0
beforeEach(() => {
  frames = []
  now = 1000
  vi.stubGlobal('requestAnimationFrame', (f: (t: number) => void) => frames.push(f))
  vi.stubGlobal('cancelAnimationFrame', () => { frames = [] })
  vi.spyOn(console, 'error').mockImplementation(() => {})
})
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks() })

/** The display asks for pictures every `beat` ms, for at most `ms`; returns how long somebody kept asking. */
function run(ms: number, beat = 1000 / 60) {
  let t = 0
  for (; t < ms && frames.length; t += beat) { now += beat; for (const f of frames.splice(0)) f(now) }
  return t
}

async function studio(artist: ArtistId, marks = people.cottage!.marks as readonly Mark[]) {
  const of = driver(), said: FromEngine[] = [], session = new Session((m) => { said.push(m) }), heard: Record<string, (e: unknown) => void> = {}
  const wall = { width: 320, height: 256, getContext: () => of.gl, addEventListener: (type: string, f: (e: unknown) => void) => { heard[type] = f } }
  session.open(wall as unknown as OffscreenCanvas)
  session.handle({ type: 'size', width: 320, height: 256 })
  session.handle({ type: 'style', artist })
  session.handle({ type: 'marks', marks: structuredClone(marks) as Mark[], instant: true })
  await vi.waitFor(() => { run(100); expect(said.some((m) => m.type === 'painted')).toBe(true) }, { timeout: 15_000, interval: 5 })
  return { of, said, session, wall, heard }
}

describe('a blank canvas', () => {
  const line: Mark = { t: 'pencil', c: 0, s: 6, o: 1, p: [100, 300, 0.5, 700, 320, 0.5] }
  /** What the painter does with the sheet: bare, or painted and in which way the paint arrives. */
  async function blank(artist: ArtistId) {
    const s = await studio(artist, []), { painter } = s.session as unknown as { painter: Painter }, did: string[] = [], last = { covering: false }
    const clear = painter.clear.bind(painter), begin = painter.begin.bind(painter), show = painter.show.bind(painter), frame = painter.frame.bind(painter)
    Object.assign(painter, {
      frame: (...o: Parameters<typeof frame>) => { if (!o[4]) last.covering = (painter as unknown as { cover: { running: boolean } }).cover.running; frame(...o) },
      clear: (o: Parameters<typeof clear>[0]) => { did.push(o ? `clear ${o.manner}` : 'clear'); clear(o) },
      begin: (o: Parameters<typeof begin>[0], pens: Parameters<typeof begin>[1]) => { did.push(`begin ${o.manner} ${JSON.stringify(pens)}`); begin(o, pens) },
      show: (p: Parameters<typeof show>[0], now: boolean) => { did.push('show'); show(p, now) },
    })
    return { ...s, did, last }
  }

  it('is ready without a picture, and rests even in a hand that moves', async () => {
    const { said, session } = await studio('monet', [])
    session.handle({ type: 'options', alive: true })
    expect(run(60_000)).toBeLessThan(2000)
    expect(said.filter((m) => m.type === 'failed')).toEqual([])
  })

  it('turns into paint from the first stroke on, beginning at the pen, and moves from then on', async () => {
    const { session, did } = await blank('monet')
    session.handle({ type: 'options', alive: true })
    run(3000)
    did.length = 0
    session.handle({ type: 'live', mark: { ...line, p: [100, 300, 0.5] } })
    run(20)
    expect(did).toEqual(['begin strokes [[100,300]]', 'show'])
    session.handle({ type: 'more', pts: new Float32Array([700, 320, 0.5]) })
    session.handle({ type: 'marks', marks: [line], keep: 0 })
    session.handle({ type: 'live', mark: null })
    run(5000)
    expect(did.filter((d) => d !== 'show')).toHaveLength(1)
    expect(frames).toHaveLength(1)
  })

  it('gets a whole drawing from the side of the paper, and a stroke in the mirror from both pens', async () => {
    const { session, did } = await blank('picasso')
    run(3000)
    did.length = 0
    session.handle({ type: 'marks', marks: structuredClone(people.cottage!.marks) as Mark[] })
    run(20)
    session.handle({ type: 'marks', marks: [] })
    run(3000)
    session.handle({ type: 'live', mark: { ...line, p: [100, 300, 0.5] }, mirror: true })
    run(20)
    expect(did).toEqual(['begin strokes []', 'show', 'clear fade', 'begin strokes [[100,300],[900,300]]', 'show'])
  })

  it('shows nothing of the picture before once it rests, whichever came last', async () => {
    for (const artist of ['picasso', 'monet'] as const) {
      const { session, last } = await blank(artist)
      session.handle({ type: 'options', alive: false })
      for (const marks of [[line], [], [line], people.cottage!.marks as Mark[], []]) {
        session.handle({ type: 'marks', marks: structuredClone(marks) as Mark[] })
        run(100)
        expect(last.covering, `${artist}, on its way`).toBe(marks.length < 2)
        run(5000)
        expect([last.covering, frames.length], `${artist}, ${marks.length} marks`).toEqual([false, 0])
      }
    }
  })

  it('is white again once everything is gone, and calmer for whoever asked for less movement', async () => {
    const { session, said, did } = await blank('monet')
    session.handle({ type: 'options', alive: true, calm: true })
    session.handle({ type: 'marks', marks: [line] })
    run(3000)
    session.handle({ type: 'marks', marks: [] })
    expect(run(60_000)).toBeLessThan(2000)
    expect(did.filter((d) => d !== 'show').slice(-2)).toEqual(['begin fade [[100,300]]', 'clear fade'])
    expect(said.findLast((m) => m.type === 'seen')).toEqual({ type: 'seen', things: [], rubbed: false })
  })

  it('is white too when everything was rubbed out, and until something is there to rub out', async () => {
    const { session, said, did } = await blank('michelangelo'), rubber: Mark = { t: 'eraser', c: 0xffffff, s: 200, o: 1, p: [40, 300, 0.5, 760, 320, 0.5] }, seen = () => said.findLast((m) => m.type === 'seen')
    run(3000)
    did.length = 0
    session.handle({ type: 'live', mark: rubber })
    run(1000)
    expect(did).toEqual(['clear'])
    session.handle({ type: 'live', mark: null })
    session.handle({ type: 'marks', marks: [line] })
    run(3000)
    expect(seen()).not.toMatchObject({ rubbed: true })
    did.length = 0
    session.handle({ type: 'marks', marks: [line, rubber] })
    run(3000)
    expect([did, seen()]).toEqual([['clear fade'], { type: 'seen', things: [], rubbed: true }])
    // and whatever comes next begins at the pen again
    session.handle({ type: 'live', mark: { ...line, p: [300, 500, 0.5] } })
    run(20)
    expect(did.slice(1)).toEqual(['begin strokes [[300,500]]', 'show'])
    // half of it is still there: that is a picture
    session.handle({ type: 'live', mark: null })
    session.handle({ type: 'marks', marks: [line, { ...rubber, p: [40, 300, 0.5, 300, 310, 0.5] }] })
    run(3000)
    expect([did.at(-1), seen()]).toMatchObject(['show', {}])
    expect(seen()).not.toMatchObject({ rubbed: true })
  })
})

describe('a painting at rest', () => {
  it('follows the size of the page, also in a hand that does not move and when held still', async () => {
    for (const [artist, alive] of [['picasso', true], ['monet', false]] as const) {
      const { session, wall } = await studio(artist)
      session.handle({ type: 'options', alive })
      run(5000)
      expect(frames).toEqual([])
      session.handle({ type: 'size', width: 1200, height: 960 })
      run(5000)
      expect([wall.width, wall.height, frames.length], artist).toEqual([1200, 960, 0])
    }
  })

  it('falls asleep after the quiet seconds however slow the machine is', async () => {
    const { session } = await studio('monet')
    session.handle({ type: 'options', alive: true })
    expect(run(600_000, 500)).toBeLessThan(60_000)
  })

  it('that could not be made whole is tried again', async () => {
    const { of, session, wall } = await studio('picasso')
    run(5000)
    session.handle({ type: 'size', width: 640, height: 512 })
    of.state.refuse = 1
    run(100)
    await vi.waitFor(() => { run(100); expect(frames).toEqual([]) }, { timeout: 5000 })
    expect([wall.width, of.state.refuse]).toEqual([640, 0])
  })

  it('that moves slowly gets its full rate back on an ordinary display', async () => {
    const { session } = await studio('monet')
    session.handle({ type: 'options', alive: true })
    run(3000)
    run(3000, 200)
    run(30_000)
    expect((session as unknown as { drift: number }).drift).toBeGreaterThan(27)
  })
})

describe('a painting while somebody draws', () => {
  it('gets smaller while the chip is late, and is whole again at rest', async () => {
    const { session, wall } = await studio('picasso')
    session.handle({ type: 'live', mark: { t: 'pencil', c: 0, s: 6, o: 1, p: [100, 100, 0.5] } })
    for (let i = 0; i < 60; i++) { session.handle({ type: 'more', pts: new Float32Array([100 + i * 10, 300, 0.5]) }); run(1, 45) }
    expect(wall.width).toBeLessThan(260)
    session.handle({ type: 'live', mark: null })
    run(5000)
    expect(wall.width).toBe(320)
  })

  /** Draws for so many seconds; `pace` says how long the next picture takes at this share of the full size. Returns all the shares there were. */
  function draw(session: Session, seconds: number, pace: (share: number) => number) {
    const s = session as unknown as { quality: number; watch(now: number): void }, shares = [s.quality]
    for (const end = now + seconds * 1000; now < end;) { now += pace(s.quality); s.watch(now); if (s.quality !== shares.at(-1)) shares.push(s.quality) }
    return shares
  }
  /** A chip that manages every picture up to this share, and every second one above it. */
  const upTo = (share: number) => (k: number) => (k > share ? 1000 / 30 : 1000 / 60)

  it('is whole on a phone that saves its battery and shows 30 pictures a second', () => {
    const session = new Session(() => {})
    expect(draw(session, 8, () => 1000 / 30).at(-1)).toBe(1)
    // now and then it makes sure, for less than a second
    let small = 0, all = 0
    draw(session, 300, (k) => { all++; if (k < 1) small++; return 1000 / 30 })
    expect(small / all).toBeLessThan(0.02)
    // charged again, it still notices when the whole picture is too much
    draw(session, 3, () => 1000 / 60)
    expect(draw(session, 20, upTo(0.85)).at(-1)).toBeLessThan(0.9)
  })

  it('is whole on a display with 50 pictures a second, also after a slow spell', () => {
    const session = new Session(() => {})
    expect(Math.min(...draw(session, 2, () => 45))).toBeLessThan(1)
    expect(draw(session, 30, () => 20).at(-1)).toBe(1)
  })

  it('does not stay slow because the beginning was', () => {
    const session = new Session(() => {})
    expect(draw(session, 20, () => 130).at(-1)).toBe(1) // whatever kept the machine busy, the size of the picture was not it
    let ms = 0
    draw(session, 60, (k) => (ms = k > 0.6 ? 50 : 18))
    expect(ms).toBe(18)
  })

  it('does not go back and forth where the chip nearly manages', () => {
    for (const share of [0.6, 0.75, 0.9, 0.99]) {
      const late = draw(new Session(() => {}), 120, upTo(share)).filter((k) => k > share).length
      expect(late, `up to ${share}`).toBeLessThan(8)
    }
  })

  it('stays small where that makes it quicker, and gives the size back where it does not', () => {
    expect(draw(new Session(() => {}), 30, (k) => 20 + 40 * k * k).at(-1)).toBe(0.5)
    expect(draw(new Session(() => {}), 30, () => 60).at(-1)).toBe(1)
  })
})

describe('a drawing that takes long to read', () => {
  /** After each frame of the display: how often the drawing was read and how often a picture was painted, when reading takes `took` ms. */
  async function reading(took: number) {
    const s = await studio('picasso'), inside = s.session as unknown as { painter: Painter; interpret(): void; live: Mark[] }, { painter } = inside, did = { read: 0, painted: 0 }
    run(5000)
    expect(frames).toHaveLength(0)
    let clock = 0
    const read = inside.interpret.bind(inside), frame = painter.frame.bind(painter)
    vi.spyOn(performance, 'now').mockImplementation(() => clock)
    inside.interpret = () => { read(); did.read++; clock += took }
    painter.frame = (...o: Parameters<typeof frame>) => { if (!o[4]) did.painted++; frame(...o) }
    const beat = () => { now += 1000 / 60; for (const f of frames.splice(0)) f(now); return `${did.read} read, ${did.painted} painted` }
    return { ...s, beat }
  }
  const line: Mark = { t: 'pencil', c: 0, s: 6, o: 1, p: [100, 300, 0.5, 200, 310, 0.5, 300, 330, 0.5] }, { length } = people.cottage!.marks
  const lift = (session: Session) => { session.handle({ type: 'marks', keep: length, marks: [line] }); session.handle({ type: 'live', mark: null }) }

  it('is painted one frame after it was read once a stroke is finished, without anything else happening', async () => {
    const { session, beat } = await reading(30)
    lift(session)
    expect([beat(), beat(), beat()]).toEqual(['1 read, 0 painted', '1 read, 1 painted', '1 read, 2 painted'])
  })
  it('is painted at once where reading is quick, while a stroke grows, and when it has to be there at once', async () => {
    const quick = await reading(1)
    lift(quick.session)
    expect(quick.beat()).toBe('1 read, 1 painted')
    vi.restoreAllMocks()
    const growing = await reading(30)
    growing.session.handle({ type: 'live', mark: line })
    expect(growing.beat()).toBe('1 read, 1 painted')
    vi.restoreAllMocks()
    const whole = await reading(30)
    whole.session.handle({ type: 'marks', marks: [line], instant: true })
    expect(whole.beat()).toBe('1 read, 1 painted')
  })
  it('is painted at once where nothing was painted before', async () => {
    const { session, beat } = await reading(30)
    ;(session as unknown as { painted: boolean }).painted = false
    lift(session)
    expect(beat()).toBe('1 read, 1 painted')
  })
})

describe('a film across a lost graphics context', () => {
  it('is painted on a target of the new one', async () => {
    const { of, said, session, heard } = await studio('monet')
    session.handle({ type: 'reel', of: { artist: 'monet', width: 320, height: 256 } })
    const frame = async (id: number) => {
      session.handle({ type: 'frame', id, dt: 0.033, add: [], live: null })
      await vi.waitFor(() => expect(said.some((m) => m.type === 'still' && m.id === id)).toBe(true))
      expect(said.find((m) => m.type === 'still' && m.id === id)).toHaveProperty('pixels')
    }
    await frame(1)
    heard.webglcontextlost!({ preventDefault() {} })
    of.state.age++
    heard.webglcontextrestored!({})
    await frame(2)
    expect(of.state.old).toBe(0)
  })
})

describe('a target there is no room for', () => {
  it('leaves nothing behind on the graphics card', () => {
    const { gl, state } = driver(), g = new Gfx(gl)
    state.refuse = 1
    expect(() => g.target(64, 64, ['rgba8', 'rg16f'])).toThrow('incomplete')
    expect([g.held.targets, g.held.textures, state.deleted]).toEqual([0, 0, 1])
  })
})
