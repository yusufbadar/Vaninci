import { afterEach, describe, expect, it, vi } from 'vitest'
import { fileName, ready, save } from '../src/app/save.ts'
import type { Mark } from '../src/engine/types.ts'
import { perform } from '../src/studio/board.ts'
import { answered, countdown, encoding, FILM, format, PAINTING, plan, SHEET, work } from '../src/studio/film.ts'
import { mp4, type Shot } from '../src/studio/mp4.ts'

/** A pencil line from left to right, `y` from the top. */
const line = (y: number, long = 600): Mark => ({ t: 'pencil', c: 0x111111, s: 4, o: 1, p: Array.from({ length: 20 }, (_, i) => [100 + (long * i) / 19, y, 0.5]).flat() })
const lines = (n: number) => Array.from({ length: n }, (_, i) => line(20 + ((i * 37) % 760)))
/** The moments of the film at which there is a picture. */
const pictures = (length: number) => Array.from({ length: Math.round((length * FILM.rate) / 1000) }, (_, n) => (n * 1000) / FILM.rate)

describe('how long it takes', () => {
  it('does not stretch a short drawing', async () => {
    const need = await work([line(400)]), { length, pen } = plan(need)
    expect(need).toBeLessThan(2000)
    expect(length).toBeLessThan(need + 3200)
    // the pen moves at a hand's pace from the first to the last moment
    for (const ms of [600, 700, 800]) expect(pen(ms + 100) - pen(ms)).toBeCloseTo(100, 6)
  })
  it('draws for nine seconds, however much there is to draw', async () => {
    for (const n of [40, 400]) {
      const need = await work(lines(n)), { length, pen } = plan(need)
      expect(need).toBeGreaterThan(9000)
      expect(length).toBeGreaterThan(11_000)
      expect(length).toBeLessThan(12_500)
      expect(pen(0)).toBe(0)
      expect(pen(length)).toBeCloseTo(need, 6)
      const at = pictures(length).map(pen)
      for (let i = 1; i < at.length; i++) expect(at[i]).toBeGreaterThanOrEqual(at[i - 1]!)
      // it begins and ends as a hand would, and only hurries in between
      const speed = (ms: number) => (pen(ms + 5) - pen(ms - 5)) / 10, first = at.findIndex((t) => t > 0)
      expect(speed((first * 1000) / FILM.rate + 40)).toBeLessThan(1.5)
      expect(speed(length / 2 - 1000)).toBeGreaterThan((need / 9000) * 1.5)
    }
  })
  it('shows an empty sheet first, and the finished painting for two seconds', async () => {
    const all = lines(60), { length, pen } = plan(await work(all)), done: Mark[] = []
    const draw = perform(all, 1.4, { begin() {}, more() {}, drag() {}, end: (m) => { done.push(m) } })
    let ready = Infinity
    for (const ms of pictures(length)) {
      const over = draw(pen(ms))
      if (ms < 400) expect(done).toHaveLength(0)
      if (over) ready = Math.min(ready, ms)
    }
    expect(done).toEqual(all)
    expect(length - ready).toBeGreaterThan(2000)
    expect(length - ready).toBeLessThan(3000)
  })
  it('lets the page go on while it measures a very large drawing, and stops when asked', async () => {
    const big = Array.from({ length: 1500 }, (_, i) => line(20 + ((i * 37) % 760), 300 + (i % 7) * 80)), stop = new AbortController()
    let turns = 0
    const other = setInterval(() => turns++)
    const need = await work(big)
    clearInterval(other)
    expect(need).toBeGreaterThan(500_000)
    expect(turns).toBeGreaterThan(0)
    stop.abort()
    await expect(work(big, stop.signal)).rejects.toThrow()
  })
})

describe('the seconds to go', () => {
  it('waits until it can tell, then counts down', () => {
    const left = countdown(), said: number[] = []
    for (let n = 0; n <= 300; n++) { const s = left(n / 300, 5000 + n * 20); if (s) said.push(s); if (n < 12) expect(s).toBeNull() }
    expect(said).toEqual([6, 5, 4, 3, 2, 1])
  })
  it('is not alarmed by one picture that takes very long', () => {
    const left = countdown(), said: number[] = []
    for (let n = 0; n <= 300; n++) { const s = left(n / 300, n * 20 + (n > 4 ? 900 : 0)); if (s) said.push(s) }
    expect(Math.max(...said)).toBeLessThanOrEqual(7)
  })
  it('says so when everything takes much longer than it seemed', () => {
    const left = countdown(), said: number[] = []
    let ms = 0
    for (let n = 0; n <= 300; n++) { const s = left(n / 300, ms += n < 60 ? 15 : 60); if (s) said.push(s) }
    expect(Math.max(...said)).toBeGreaterThan(said[0]!)
    expect(said.at(-1)).toBe(1)
  })
})

describe('the picture', () => {
  it('is four to five and even, for feeds and for encoders', () => {
    expect(FILM.width / FILM.height).toBe(0.8)
    for (const n of [FILM.width, FILM.height, PAINTING.x, PAINTING.y, PAINTING.w, PAINTING.h, SHEET.w, SHEET.h]) expect(n % 2).toBe(0)
  })
  it('has the painting across its whole width at the bottom, in the proportions of the board', () => {
    expect(PAINTING.w).toBe(FILM.width)
    expect(PAINTING.y + PAINTING.h).toBe(FILM.height)
    expect(PAINTING.w / PAINTING.h).toBe(1.25)
  })
  it('hangs the sheet in the white above, equally far from every edge', () => {
    expect(SHEET.w / SHEET.h).toBe(1.25)
    const gaps = [SHEET.y, FILM.width - SHEET.x - SHEET.w, PAINTING.y - SHEET.y - SHEET.h]
    expect(new Set(gaps).size).toBe(1)
    expect(SHEET.x).toBeGreaterThan(FILM.width / 2)
  })
})

describe('an encoder that does not answer', () => {
  it('is waited for as long as something moves, and no longer', async () => {
    let n = 0
    const slow = new Promise<string>((r) => setTimeout(r, 60, 'done'))
    await expect(answered(slow, () => n++, 3, 2)).resolves.toBe('done')
    await expect(answered(new Promise(() => {}), () => 7, 3, 2)).rejects.toThrow('does not answer')
    await expect(answered(Promise.reject(new Error('broken')), () => 7, 3, 2)).rejects.toThrow('broken')
  })
  it('is passed over for the next one that really makes pictures', async () => {
    const asked: string[] = [], closed: string[] = []
    vi.stubGlobal('OffscreenCanvas', class { getContext() { return {} } })
    vi.stubGlobal('VideoFrame', class { close() {} })
    vi.stubGlobal('VideoEncoder', class {
      static isConfigSupported = async () => ({ supported: true })
      state = 'unconfigured'
      codec = ''
      encodeQueueSize = 0
      addEventListener() {}
      to: { output(): void }
      constructor(to: { output(): void }) { this.to = to }
      configure(c: { codec: string }) { this.state = 'configured'; this.codec = c.codec; asked.push(c.codec) }
      // as Safari's does in the simulator: the finer ones are fine for four pictures, and then silent
      taken = 0
      encode() { if (this.codec.startsWith('avc1.42') || ++this.taken <= 4) this.to.output(); else this.encodeQueueSize++ }
      flush() { return this.encodeQueueSize ? new Promise<void>(() => {}) : Promise.resolve() }
      close() { this.state = 'closed'; closed.push(this.codec) }
    })
    try {
      expect((await encoding(2))?.codec).toBe('avc1.42e028')
      expect(asked).toEqual(['avc1.640028', 'avc1.4d0028', 'avc1.42e028'])
      expect(closed).toEqual(asked)
      // what is known need not be tried again
      await encoding(2)
      expect(asked).toHaveLength(3)
    } finally { vi.unstubAllGlobals() }
  })
})

describe('the choice of format', () => {
  it('takes H.264 wherever it is to be had, and otherwise the best there is', () => {
    expect(format(() => true)).toBe('video/mp4;codecs=avc1.640028')
    // an older Safari only knows the plain name
    expect(format((t) => t === 'video/mp4')).toBe('video/mp4')
    // a Chromium without H.264 has another codec behind the plain name
    expect(format((t) => t === 'video/mp4' || t.startsWith('video/webm'))).toBe('video/webm;codecs=vp9')
    expect(format((t) => t === 'video/webm;codecs=vp8' || t === 'video/webm')).toBe('video/webm;codecs=vp8')
    expect(format(() => false)).toBeUndefined()
  })
})

describe('the name of a file', () => {
  it('says what it is and in whose manner', () => {
    expect(fileName('The night over our village', 'vangogh', 'video/mp4')).toBe('The night over our village in the manner of Van Gogh.mp4')
    expect(fileName('Harbour', 'monet', 'video/webm;codecs=vp9')).toBe('Harbour in the manner of Monet.webm')
    expect(fileName('Harbour', 'monet', 'image/jpeg')).toBe('Harbour in the manner of Monet.jpg')
    expect(fileName('  ', 'leonardo', 'video/mp4')).toBe('Vaninci in the manner of Leonardo.mp4')
  })
  it('keeps out what a file system would trip over', () => {
    expect(fileName('../../etc/hosts', 'picasso', 'video/mp4')).toBe('etc hosts in the manner of Picasso.mp4')
    expect(fileName('Me: "a cat?"\n<3 | \u202egpj', 'picasso', 'video/mp4')).toBe('Me a cat 3 gpj in the manner of Picasso.mp4')
    expect(fileName('Où est Zoé? 日本 👩‍🎨', 'monet', 'video/mp4')).toMatch(/^Où est Zoé 日本 👩.* in the manner of Monet\.mp4$/u)
    const long = fileName('😀'.repeat(300), 'monet', 'video/mp4')
    expect(long).not.toMatch(/\p{Surrogate}/u) // no half of an emoji
    expect(new TextEncoder().encode(long).length).toBeLessThan(400)
  })
})

describe('saving it', () => {
  const file = new Blob(['a film'], { type: 'video/mp4;codecs=avc1.640028' }), sent: File[] = [], loaded: string[] = []
  /** A device as far as saving knows it. `sheet`: what its share sheet does. */
  const on = ({ touch = true, sheet = async () => {}, pressed = true, can = true }: { touch?: boolean; sheet?: () => Promise<void>; pressed?: boolean; can?: boolean }) => {
    sent.length = loaded.length = 0
    vi.stubGlobal('matchMedia', (q: string) => ({ matches: q === '(pointer: coarse)' && touch }))
    vi.stubGlobal('navigator', { canShare: () => can, share: (d: { files: File[] }) => { sent.push(...d.files); return sheet() }, userActivation: { isActive: pressed } })
    vi.stubGlobal('document', { createElement: () => ({ click(this: { download: string }) { loaded.push(this.download) } }) })
  }
  const fail = (name: string) => async () => { throw new DOMException('no', name) }
  afterEach(() => vi.unstubAllGlobals())

  it('opens the share sheet on a telephone, with a proper name and a plain type', async () => {
    on({})
    expect(await save(file, 'Harbour.mp4')).toBe('shared')
    expect([sent[0]!.name, sent[0]!.type, sent[0]!.size, loaded.length]).toEqual(['Harbour.mp4', 'video/mp4', 6, 0])
  })
  it('is content when somebody closes the sheet again', async () => {
    on({ sheet: fail('AbortError') })
    expect(await save(file, 'Harbour.mp4')).toBe('stopped')
    expect(loaded).toEqual([])
  })
  it('downloads where there is no sheet, where it is refused, and on a computer', async () => {
    for (const device of [{ can: false }, { sheet: fail('NotAllowedError') }, { touch: false }]) {
      on(device)
      expect(await save(file, 'Harbour.mp4')).toBe('saved')
      expect(loaded).toEqual(['Harbour.mp4'])
    }
  })
  it('asks for another press only when a sheet has to open and the first one is forgotten', () => {
    on({ pressed: false }); expect(ready(file, 'Harbour.mp4')).toBe(false)
    on({ pressed: true }); expect(ready(file, 'Harbour.mp4')).toBe(true)
    on({ pressed: false, touch: false }); expect(ready(file, 'Harbour.mp4')).toBe(true)
    on({ pressed: false, can: false }); expect(ready(file, 'Harbour.mp4')).toBe(true)
  })
})

/* ---------------------------------------------------------------- a small reader of MP4 files */

interface Box { type: string; at: number; size: number; inside: Box[] }
const FULL = new Set(['moov', 'trak', 'mdia', 'minf', 'dinf', 'stbl', 'edts'])
function boxes(d: DataView, from = 0, to = d.byteLength): Box[] {
  const out: Box[] = []
  for (let at = from; at < to;) {
    const size = d.getUint32(at), type = String.fromCharCode(...[4, 5, 6, 7].map((i) => d.getUint8(at + i)))
    if (size < 8 || at + size > to) throw new Error(`${type} at ${at} says it is ${size} long`)
    out.push({ type, at, size, inside: FULL.has(type) ? boxes(d, at + 8, at + size) : [] })
    at += size
  }
  return out
}
const find = (list: Box[], path: string): Box => { const [first, ...rest] = path.split('/'), b = list.find((x) => x.type === first)!; return rest.length ? find(b.inside, rest.join('/')) : b }
const shot = (at: number, size: number, key = false): Shot => ({ data: new Uint8Array(size).fill(at + 1), key, at })
const read = async (shots: Shot[]) => {
  const blob = mp4({ width: 1080, height: 1350, rate: 30, setup: new Uint8Array([1, 100, 0, 40, 255]), color: { primaries: 'bt709', transfer: 'iec61966-2-1', matrix: 'rgb', fullRange: true }, shots })
  const d = new DataView(await blob.arrayBuffer()), all = boxes(d)
  return { blob, d, all, at: (path: string) => find(all, `moov/trak/${path}`) }
}

describe('the file', () => {
  const shots = [shot(0, 900, true), shot(1, 40), shot(2, 70), shot(3, 500, true), shot(4, 30)]
  it('has its index first and every picture where the index says', async () => {
    const { blob, d, all, at } = await read(shots)
    expect(blob.type).toBe('video/mp4')
    expect(all.map((b) => b.type)).toEqual(['ftyp', 'moov', 'mdat'])
    const stco = at('mdia/minf/stbl/stco'), stsz = at('mdia/minf/stbl/stsz')
    let place = d.getUint32(stco.at + 16)
    expect(place).toBe(all[2]!.at + 8)
    expect(d.getUint32(stsz.at + 16)).toBe(shots.length)
    shots.forEach((s, i) => {
      const size = d.getUint32(stsz.at + 20 + i * 4)
      expect(size).toBe(s.data.length)
      expect([d.getUint8(place), d.getUint8(place + size - 1)]).toEqual([i + 1, i + 1])
      place += size
    })
    expect(place).toBe(blob.size)
  })
  it('knows how long it is, how large, and where one can jump to', async () => {
    const { d, all, at } = await read(shots), head = find(all, 'moov/mvhd'), own = at('mdia/mdhd'), track = at('tkhd'), keys = at('mdia/minf/stbl/stss'), pace = at('mdia/minf/stbl/stts')
    for (const b of [head, own]) expect(d.getUint32(b.at + 24) / d.getUint32(b.at + 20)).toBeCloseTo(5 / 30, 9)
    expect([d.getUint32(track.at + track.size - 8) / 65536, d.getUint32(track.at + track.size - 4) / 65536]).toEqual([1080, 1350])
    expect([d.getUint32(keys.at + 12), d.getUint32(keys.at + 16), d.getUint32(keys.at + 20)]).toEqual([2, 1, 4])
    expect([d.getUint32(pace.at + 12), d.getUint32(pace.at + 16), d.getUint32(pace.at + 20)]).toEqual([1, 5, 1000])
  })
  it('says how its colours are meant, whatever a browser says about its canvas', async () => {
    const { blob } = await read(shots), text = new TextDecoder('latin1').decode(await blob.arrayBuffer()), i = text.indexOf('colrnclx')
    expect([...text.slice(i + 8, i + 15)].map((c) => c.charCodeAt(0))).toEqual([0, 1, 0, 13, 0, 1, 0])
  })
  it('puts pictures that arrive out of order back in order', async () => {
    const mixed = [shot(0, 90, true), shot(2, 40), shot(1, 20), shot(4, 40), shot(3, 20)], { d, at } = await read(mixed)
    const ctts = at('mdia/minf/stbl/ctts'), elst = at('edts/elst'), late = d.getUint32(elst.at + 20) / 1000
    mixed.forEach((s, i) => { const wait = d.getUint32(ctts.at + 20 + i * 8) / 1000; expect(wait).toBeGreaterThanOrEqual(0); expect(i + wait - late).toBe(s.at) })
    expect(() => find(boxes(d), 'moov/trak/edts')).not.toThrow()
    const plain = await read(shots)
    expect(plain.at('edts')).toBeUndefined()
  })
})
