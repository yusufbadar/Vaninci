import { EventEmitter } from 'node:events'
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { deflateRawSync, gunzipSync } from 'node:zlib'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createApp, type Options } from '../server/app.ts'
import { admit, ready, shelf } from '../server/http.ts'
import { openStore, type Store } from '../server/store.ts'
import { MODES } from '../server/rules.ts'
import { base64, doodle, effort, HOME, jpeg, person, segment } from '../server/testkit.ts'
import { rot13 } from '../server/words.ts'
import { MASTERS } from '../src/app/masters.ts'
import type { Mark } from '../src/engine/types.ts'
import { encode, LIMITS, pack, unpack } from '../src/engine/codec.ts'

let clock = Date.UTC(2026, 0, 1), store: Store
beforeEach(() => { store = openStore(':memory:') })
afterEach(() => { store.close(); vi.restoreAllMocks() })
const open = (options: Partial<Options> = {}) => createApp({ store, secret: 'a test secret', now: () => clock, ...options })
const said = async (res: Response) => ((await res.json()) as { error: string }).error
const json = async <T = any>(res: Response | Promise<Response>) => (await (await res).json()) as T

describe('publishing', () => {
  it('gives a short id and a key, and the drawing is there for everyone', async () => {
    const app = open(), ada = person(app, '10.0.0.1'), data = await doodle()
    const res = await ada.post('/api/art', { title: '  Sunny\u200b house ', by: ' Ada ', artist: 'vangogh', mode: 'saintremy', imagination: 0.7, data })
    expect(res.status).toBe(201)
    const { id, key, ...rest } = await json(res)
    expect(rest).toEqual({})
    expect(id).toMatch(/^[\w-]{8,14}$/)
    expect(key.length).toBeGreaterThanOrEqual(32)
    const art = { id, title: 'Sunny house', by: 'Ada', artist: 'vangogh', mode: 'saintremy', imagination: 0.7, data, loves: 0, remixOf: null, at: clock }
    expect(await json(person(app, '10.0.0.2').get('/api/art/' + id))).toEqual(art)
    expect(await json(person(app, '10.0.0.2').get('/api/art'))).toEqual({ items: [art], next: null })
  })

  it('never repeats an id or a key', async () => {
    const app = open(), seen = new Set<string>()
    for (let i = 0; i < 40; i++) { const { id, key } = await person(app, `10.1.${i}.1`).publish(); seen.add(id).add(key) }
    expect(seen.size).toBe(80)
  })

  describe('sent again, because the answer got lost', () => {
    const key = 'k'.repeat(32), work = { title: 'Sun', by: 'Ada', artist: 'vangogh', mode: 'saintremy', imagination: 0.7, key }

    it('hangs once, under the key the browser made up', async () => {
      const app = open(), ada = person(app, '10.0.0.1'), data = await doodle(), first = await ada.post('/api/art', { ...work, data }), again = await ada.post('/api/art', { ...work, data })
      expect([first.status, again.status]).toEqual([201, 201])
      const a = await json(first), b = await json(again)
      expect(a).toEqual(b)
      expect(a.key).toBe(key)
      expect((await json(ada.get('/api/art'))).items).toHaveLength(1)
      expect((await ada.send('DELETE', '/api/art/' + a.id, undefined, { 'x-key': key })).status).toBe(200)
      expect(store.count()).toBe(0)
    })

    it('counts as it was sent the last time, picture and all, until somebody has loved or reported it', async () => {
      for (const act of ['love', 'report']) {
        const app = open(), ada = person(app, '10.0.0.1'), mine = { ...work, key: act.padEnd(32, 'k') }, { id } = await ada.publish({ ...mine, preview: base64(jpeg()) })
        expect((await ada.get(`/og/${id}.jpg`)).status).toBe(200)
        await ada.publish({ ...mine, title: 'Two suns', by: '', artist: 'monet', mode: 'giverny' })
        expect(await json(ada.get('/api/art/' + id))).toMatchObject({ id, title: 'Two suns', by: '', artist: 'monet', mode: 'giverny' })
        expect((await ada.get(`/og/${id}.jpg`)).status).toBe(404)
        await ada.publish({ ...mine, preview: base64(jpeg({ w: 80 })) })
        // Others have seen it now, and what they said was about this.
        await person(app, '10.0.0.2').post(`/api/art/${id}/${act}`, { reason: 'spam' })
        expect((await ada.publish({ ...mine, title: 'Something else' })).id).toBe(id)
        expect(await json(ada.get('/api/art/' + id))).toMatchObject({ title: 'Sun', by: 'Ada', artist: 'vangogh' })
        expect(store.previewSize(id)).toEqual({ width: 80, height: 48 })
      }
    })

    it('never puts another drawing in the place of the first', async () => {
      const ada = person(open(), '10.0.0.1'), { id } = await ada.publish(work), before = await json(ada.get('/api/art/' + id))
      const res = await ada.post('/api/art', { ...work, data: await doodle({}, 2) })
      expect([res.status, await said(res)]).toEqual([409, expect.stringMatching(/hangs in the gallery already/)])
      expect([await json(ada.get('/api/art/' + id)), store.count()]).toEqual([before, 1])
    })

    it('is checked like the first time, and a refusal changes nothing', async () => {
      const ada = person(open(), '10.0.0.1'), { id } = await ada.publish(work)
      expect((await ada.post('/api/art', { ...work, title: 'see spam.com', data: await doodle() })).status).toBe(400)
      expect(await json(ada.get('/api/art/' + id))).toMatchObject({ title: 'Sun' })
    })

    it('stays away from what has hung there for longer', async () => {
      const app = open(), ada = person(app, '10.0.0.1'), { id } = await ada.publish(work), before = clock
      clock += 61 * 60_000
      const res = await ada.post('/api/art', { ...work, title: 'Changed', data: await doodle() })
      expect([res.status, await said(res)]).toEqual([409, expect.stringMatching(/hangs in the gallery already/)])
      expect(await json(ada.get('/api/art/' + id))).toMatchObject({ title: 'Sun' })
      clock = before
    })

    it('gets a key of ours when the browser’s own is not one', async () => {
      const ada = person(open(), '10.0.0.1')
      for (const odd of ['', 'short', 'k'.repeat(33), `${'k'.repeat(31)}!`, 7, null, ['k'.repeat(32)], { length: 32 }]) expect((await ada.publish({ ...work, key: odd })).key).not.toBe(odd)
      expect(store.count()).toBe(8)
    })
  })

  it('takes a drawing without a name, and one with an emoji and quotes in the title', async () => {
    const ada = person(open(), '10.0.0.1')
    const { id } = await ada.publish({ by: undefined, title: '\u{1f3f3}\ufe0f\u200d\u{1f308} "Pride" & <joy>' })
    expect(await json(ada.get('/api/art/' + id))).toMatchObject({ by: '', title: '\u{1f3f3}\ufe0f\u200d\u{1f308} "Pride" & <joy>' })
    await ada.publish({ title: '\u{1f33b}'.repeat(60), by: 'x'.repeat(40) })
  })

  const rude = rot13('shpx')
  it.each<[string, Record<string, unknown>, RegExp]>([
    ['no title', { title: undefined }, /title/], ['an empty title', { title: ' \u200b\u3164 ' }, /title/], ['a title that is not text', { title: { a: 1 } }, /title/],
    ['a long title', { title: 'a'.repeat(61) }, /60/], ['a link in the title', { title: 'see spam.com' }, /link/], ['a rude title', { title: `oh ${rude}` }, /other words/],
    ['a long name', { by: 'a'.repeat(41) }, /40/], ['a link as a name', { by: 'www.spam' }, /link/], ['a rude name', { by: rude }, /another name/], ['a name that is not text', { by: 7 }, /name/],
    ['our own name', { by: 'V\u0430ninci' }, /another name/],
    ['an unknown artist', { artist: 'banksy' }, /masters/], ['an artist from the prototype', { artist: 'constructor' }, /masters/], ['no artist', { artist: undefined }, /masters/],
    ['a strange mode', { mode: '../x' }, /painting/], ['the mode of another artist', { mode: 'saintremy' }, /painting/], ['a mode from the prototype', { mode: 'constructor' }, /painting/], ['modes in a list', { mode: ['giverny'] }, /painting/], ['a long mode', { mode: 'a'.repeat(40) }, /painting/], ['no mode', { mode: '' }, /painting/],
    ['too much imagination', { imagination: 1.01 }, /0 to 1/], ['too little', { imagination: -0.1 }, /0 to 1/], ['imagination as text', { imagination: '0.5' }, /0 to 1/], ['no imagination', { imagination: null }, /0 to 1/],
    ['no drawing', { data: undefined }, /drawing/], ['rubbish', { data: 'AAAA' }, /drawing/], ['markup', { data: '<script>' }, /drawing/], ['a list', { data: ['a'] }, /drawing/],
    ['a preview that is not a JPEG', { preview: 'aGVsbG8=' }, /didn’t publish.*publish once more/], ['a preview that is not text', { preview: 5 }, /didn’t publish.*publish once more/], ['a broken preview', { preview: base64(jpeg().subarray(0, 100)) }, /didn’t publish.*publish once more/], ['a huge preview', { preview: base64(jpeg({ w: 1600 })) }, /didn’t publish.*publish once more/],
  ])('refuses %s with a sentence that helps', async (_what, over, message) => {
    const res = await person(open(), '10.0.0.1').post('/api/art', { title: 'Fine', by: '', artist: 'monet', mode: 'giverny', imagination: 0.5, data: await doodle(), ...over })
    expect(res.status).toBe(400)
    const error = await said(res)
    expect(error).toMatch(message)
    expect(error).toMatch(/^[A-Z].*\.$/)
    expect(res.headers.get('set-cookie')).toBeNull()
    expect(store.count()).toBe(0)
  })

  it('wants something on the paper', async () => {
    const ada = person(open(), '10.0.0.1')
    for (const data of [await pack({ v: 1, marks: [] }), await doodle({ t: 'eraser' }, 3)]) {
      const res = await ada.post('/api/art', { title: 'Empty', by: '', artist: 'monet', mode: 'giverny', imagination: 0, data })
      expect([res.status, await said(res)]).toEqual([400, expect.stringMatching(/nothing on the paper/)])
    }
    await ada.publish({ data: await pack({ v: 1, marks: [...(await unpack(await doodle({ t: 'eraser' }))).marks, ...(await unpack(await doodle())).marks] }) })
  })

  it('stores the drawing as we would pack it, not as it was sent', async () => {
    const ada = person(open(), '10.0.0.1'), data = await doodle({}, 3)
    const odd = deflateRawSync(encode(await unpack(data)), { level: 0 }).toString('base64url')
    expect(odd).not.toBe(data)
    const { id } = await ada.publish({ data: odd })
    expect((await json(ada.get('/api/art/' + id))).data).toBe(data)
  })

  it('refuses a drawing that would no longer open once it is packed again', async () => {
    const marks = Array.from({ length: 24 }, (_, k) => { let x = k * 7919 + 1; const p: number[] = []; for (let i = 0; i < 2400; i++) { x = (x * 48271) % 2147483647; p.push((x % 4000) / 4, (x % 3203) / 4, (x % 64) / 63) } return { t: 'pencil' as const, c: x & 0xffffff, s: 5, o: 1, p } })
    let n = marks.length
    while ((await pack({ v: 1, marks: marks.slice(0, n) })).length <= LIMITS.text) throw new Error('the test drawing is too small')
    while ((await pack({ v: 1, marks: marks.slice(0, n) })).length > LIMITS.text) n--
    const res = await person(open(), '10.0.0.1').post('/api/art', { title: 'Big', by: '', artist: 'monet', mode: 'giverny', imagination: 0, data: await pack({ v: 1, marks: marks.slice(0, n + 1) }) })
    expect([res.status, await said(res)]).toEqual([400, expect.stringMatching(/simpler/)])
  })

  it('stops a deflate bomb early', async () => {
    const bomb = deflateRawSync(Buffer.alloc(60_000_000), { level: 9 }).toString('base64url')
    expect(bomb.length).toBeLessThan(LIMITS.text)
    const ada = person(open(), '10.0.0.1')
    expect(await effort(async () => {
      const res = await ada.post('/api/art', { title: 'Bomb', by: '', artist: 'monet', mode: 'giverny', imagination: 0, data: bomb })
      expect([res.status, await said(res)]).toEqual([400, expect.stringMatching(/simpler/)])
    })).toBeLessThan(500)
  })

  it('does not start sorting the accents of an endless title', async () => {
    // normalize('NFC') needs time by the square of the marks in a row: this title once held everybody up for half a minute
    const tower = 'a' + '\u0315'.repeat(90_000) + '\u0300'.repeat(90_000), ada = person(open(), '10.0.0.1')
    expect(await effort(async () => {
      for (const over of [{ title: tower }, { by: tower }]) {
        const res = await ada.post('/api/art', { title: 'Tall', by: '', artist: 'monet', mode: 'giverny', imagination: 0, data: await doodle(), ...over })
        expect([res.status, await said(res)]).toEqual([400, expect.stringMatching(/^Keep the (title to 60|name to 40) characters\.$/)])
      }
    })).toBeLessThan(400)
  })

  it('refuses a few hundred bytes that would take everyone minutes to paint', async () => {
    const back = (n: number) => Array.from({ length: n }, (_, i) => (i % 2 ? [1200, 1200, 0.5] : [-200, -200, 0.5])).flat(), ada = person(open(), '10.0.0.1')
    const send = async (marks: Mark[]) => ada.post('/api/art', { title: 'Back and forth', by: '', artist: 'monet', mode: 'giverny', imagination: 0, data: await pack({ v: 1, marks }) })
    const spray: Mark = { t: 'spray', c: 0x112233, s: 400, o: 1, p: back(3000) }, fill: Mark = { t: 'fill', c: 0xff0000, s: 1, o: 1, p: [500, 400, 0.5] }
    for (const marks of [[spray], Array<Mark>(LIMITS.fills + 1).fill(fill)]) {
      const res = await send(marks)
      expect([res.status, await said(res)]).toEqual([400, expect.stringMatching(/simpler/)])
    }
    // as wide as the board and as long as half a kilometre of it is too much; with a real can it is not
    expect((await send([{ ...spray, p: back(200) }])).status).toBe(400)
    expect((await send([{ ...spray, s: 60, p: back(200) }, ...Array<Mark>(LIMITS.fills).fill(fill)])).status).toBe(201)
  })

  it('stops when the gallery is full, and nothing else does', async () => {
    const told = vi.spyOn(console, 'warn').mockImplementation(() => {}), app = open({ room: 250_000 }), ada = person(app, '10.0.0.1'), ben = person(app, '10.0.0.2')
    const large = { preview: base64(jpeg({ fill: 120_000 })) }, first = await ada.publish(large), key = 'k'.repeat(32), last = await ada.publish({ ...large, key })
    for (const _ of [1, 2]) {
      const res = await ben.post('/api/art', { title: 'Late', by: '', artist: 'monet', mode: 'giverny', imagination: 0, data: await doodle() })
      expect([res.status, await said(res), res.headers.get('set-cookie')]).toEqual([507, expect.stringMatching(/^Your drawing is safe in your browser, but the gallery is full at the moment\./), null])
    }
    expect(told.mock.calls).toEqual([[expect.stringMatching(/MAX_MB/)]])
    // The last one again, because the answer got lost: it hangs already and needs no room.
    expect((await ada.publish({ ...large, key })).id).toBe(last.id)
    const others = [await ben.post(`/api/art/${last.id}/love`), await ben.post(`/api/art/${last.id}/report`, { reason: 'spam' }), await ben.get('/api/art'), await ben.get(`/og/${last.id}.jpg`), await ada.send('DELETE', '/api/art/' + first.id, undefined, { 'x-key': first.key })]
    expect(others.map((r) => r.status)).toEqual([200, 200, 200, 200, 200])
    // What was taken down has made room, although the file is no smaller.
    expect((await ben.publish()).id).toBeTruthy()
  })

  it('links a remix, and quietly drops one that points nowhere', async () => {
    const ada = person(open(), '10.0.0.1'), first = await ada.publish()
    const get = async (over: object) => (await json(ada.get('/api/art/' + (await ada.publish(over as Record<string, unknown>)).id))).remixOf
    expect(await get({ remixOf: first.id })).toBe(first.id)
    for (const remixOf of ['nope', '', null, 7, { id: first.id }, "' or 1=1"]) expect(await get({ remixOf })).toBeNull()
  })

  it('ignores anything it did not ask for', async () => {
    const ada = person(open(), '10.0.0.1')
    const { id } = await ada.publish({ id: 'mine', loves: 999, at: 1, hidden: 1, key: 'x', __proto__: { loves: 5 } })
    expect(id).not.toBe('mine')
    expect(await json(ada.get('/api/art/' + id))).toMatchObject({ loves: 0, at: clock })
  })
})

describe('the wall', () => {
  it('goes page by page in both orders, by artist, 24 at a time unless asked otherwise', async () => {
    const app = open(), eve = person(app, '10.0.0.9')
    for (let i = 0; i < 30; i++) await person(app, `10.2.${i}.1`).publish({ title: `No ${i}`, artist: i % 2 ? 'monet' : 'picasso' })
    const first = await json(eve.get('/api/art'))
    expect([first.items.length, first.items[0].title]).toEqual([24, 'No 29'])
    const second = await json(eve.get(`/api/art?sort=new&artist=&limit=24&cursor=${first.next}`))
    expect([second.items.length, second.items.at(-1).title, second.next]).toEqual([6, 'No 0', null])
    const some = await json(eve.get('/api/art?artist=monet&limit=5'))
    expect(some.items.map((a: any) => a.title)).toEqual(['No 29', 'No 27', 'No 25', 'No 23', 'No 21'])
    await eve.post(`/api/art/${second.items.at(-1).id}/love`)
    expect((await json(eve.get('/api/art?sort=loved&limit=1'))).items[0]).toMatchObject({ title: 'No 0', loves: 1 })
    for (const [limit, wanted] of [['0', 1], ['-3', 1], ['1000', 30], ['abc', 24], ['2.9', 2], ['', 24]] as const) expect((await json(eve.get(`/api/art?limit=${limit}`))).items, limit).toHaveLength(wanted)
  })

  it('says what is wrong with a strange question', async () => {
    const eve = person(open(), '10.0.0.9')
    for (const [q, message] of [['sort=old', /new.*loved/], ['artist=banksy', /masters/], ['artist=__proto__', /masters/], ['cursor=rubbish', /top/]] as const) {
      const res = await eve.get('/api/art?' + q)
      expect([res.status, await said(res)], q).toEqual([400, expect.stringMatching(message)])
    }
  })

  it('answers unknown addresses and methods in JSON', async () => {
    const eve = person(open(), '10.0.0.9')
    for (const [method, url] of [['GET', '/api'], ['GET', '/api/'], ['GET', '/api/nope'], ['PUT', '/api/art'], ['GET', '/api/art/nope'], ['GET', '/api/art/a/b'], ['POST', '/api/art/nope/love'], ['POST', '/api/art/nope/report'], ['DELETE', '/api/art/nope'], ['OPTIONS', '/api/art']] as const) {
      const res = await eve.send(method, url, method === 'POST' ? { reason: 'spam' } : undefined)
      expect([res.status, res.headers.get('content-type')], method + url).toEqual([404, 'application/json'])
      expect(await said(res)).toMatch(/\.$/)
      expect(res.headers.get('access-control-allow-origin')).toBeNull()
    }
  })
})

describe('loves', () => {
  it('count once per visitor, whatever else changes', async () => {
    const app = open(), ada = person(app, '10.0.0.1'), ben = person(app, '10.0.0.2'), { id } = await ada.publish()
    expect(await json(ada.post(`/api/art/${id}/love`))).toEqual({ loves: 1 })
    expect(await json(ada.post(`/api/art/${id}/love`))).toEqual({ loves: 1 })
    expect(await json(ben.post(`/api/art/${id}/love`))).toEqual({ loves: 2 })
    expect(await json(person(app, '10.0.0.3').post(`/api/art/${id}/love`, undefined, { cookie: ada.cookie() }))).toEqual({ loves: 2 })
    expect((await json(ben.get('/api/art/' + id))).loves).toBe(2)
  })

  it('do not multiply when cookies are cleared, on IPv4 or anywhere in one IPv6 line', async () => {
    const app = open(), { id } = await person(app, '10.0.0.1').publish()
    for (let i = 0; i < 9; i++) await person(app, '10.0.0.7').post(`/api/art/${id}/love`)
    expect((await json(person(app, '10.0.0.1').get('/api/art/' + id))).loves).toBe(3)
    for (let i = 0; i < 9; i++) await person(app, `2001:db8:1:2:${i}::${i}`).post(`/api/art/${id}/love`)
    expect((await json(person(app, '10.0.0.1').get('/api/art/' + id))).loves).toBe(6)
  })

  it('need no body', async () => {
    const app = open(), ada = person(app, '10.0.0.1'), { id } = await ada.publish()
    expect((await ada.send('POST', `/api/art/${id}/love`)).status).toBe(200)
  })

  it('can be taken back, but not for somebody else and not from another site', async () => {
    const app = open(), ada = person(app, '10.0.0.1'), ben = person(app, '10.0.0.2'), { id } = await ada.publish(), url = `/api/art/${id}/love`
    await ada.post(url)
    await ben.post(url)
    expect(await json(person(app, '10.0.0.3').send('DELETE', url))).toEqual({ loves: 2 })
    expect((await ada.send('DELETE', url, undefined, { origin: 'https://elsewhere.test' })).status).toBe(403)
    expect(await json(ada.send('DELETE', url))).toEqual({ loves: 1 })
    expect(await json(ada.send('DELETE', url, {}))).toEqual({ loves: 1 })
    expect((await json(ben.get('/api/art/' + id))).loves).toBe(1)
    expect((await ada.send('DELETE', '/api/art/nope/love')).status).toBe(404)
  })
})

describe('the visitor cookie', () => {
  it('comes only with a love, a drawing or a report, and is locked down', async () => {
    const app = open(), ada = person(app, '10.0.0.1'), { id } = await ada.publish()
    expect(ada.cookie()).toMatch(/^visitor=[\w-]{22}$/)
    for (const act of ['love', 'report'] as const) {
      const res = await person(app, '10.0.0.2').post(`/api/art/${id}/${act}`, { reason: 'spam' })
      expect(res.headers.get('set-cookie')).toMatch(/^visitor=[\w-]{22}; Max-Age=\d+; Path=\/; HttpOnly; SameSite=Lax$/)
      expect(res.headers.get('cache-control')).toBe('no-store')
    }
    const again = await ada.post(`/api/art/${id}/love`)
    expect(again.headers.get('set-cookie')).toBeNull()
    for (const url of ['/api/art', '/api/art/' + id, '/a/' + id, '/gallery', '/', '/og/x.jpg']) expect((await person(app, '10.0.0.3').get(url)).headers.get('set-cookie'), url).toBeNull()
  })

  it('is Secure as soon as the visitor is on https', async () => {
    const app = open({ proxies: 1 }), { id } = await person(app, '10.0.0.1').publish()
    const res = await person(app, '10.0.0.1').post(`/api/art/${id}/love`, {}, { origin: 'https://vaninci.test', 'x-forwarded-proto': 'https', 'x-forwarded-for': '1.2.3.4' })
    expect(res.headers.get('set-cookie')).toMatch(/; Secure/)
  })

  it('is replaced when it is not one of ours, and not given for a refused request', async () => {
    const app = open(), ada = person(app, '10.0.0.1'), { id } = await ada.publish()
    const res = await person(app, '10.0.0.2').post(`/api/art/${id}/love`, {}, { cookie: 'visitor=<script>; other=1' })
    expect(res.headers.get('set-cookie')).toMatch(/^visitor=[\w-]{22};/)
    for (const [url, body] of [['/api/art/nope/love', {}], [`/api/art/${id}/report`, { reason: 'because' }]] as const) expect((await person(app, '10.0.0.3').post(url, body)).headers.get('set-cookie')).toBeNull()
  })
})

describe('reports', () => {
  it('take a drawing down everywhere after three people', async () => {
    const app = open({ shell: () => '<html><head></head><body></body></html>' }), ada = person(app, '10.0.0.1'), { id, key } = await ada.publish({ preview: base64(jpeg()) })
    await ada.publish({ title: 'Stays' })
    const remix = await ada.publish({ title: 'Remix', remixOf: id })
    const everywhere = async () => Promise.all(['/api/art/' + id, `/og/${id}.jpg`, '/a/' + id].map(async (u) => (await ada.get(u)).status))
    expect(await json(person(app, '10.0.1.1').post(`/api/art/${id}/report`, { reason: 'hate' }))).toEqual({ ok: true })
    await person(app, '10.0.1.2').post(`/api/art/${id}/report`, { reason: 'spam' })
    expect(await everywhere()).toEqual([200, 200, 200])
    await person(app, '10.0.1.3').post(`/api/art/${id}/report`, { reason: 'other' })
    expect(await everywhere()).toEqual([404, 404, 404])
    for (const q of ['', '?sort=loved', '?artist=vangogh', '?artist=vangogh&sort=loved']) expect(await (await ada.get('/api/art' + q)).text(), q).not.toContain(id)
    expect(await (await ada.get('/gallery')).text()).not.toContain(id)
    expect((await json(ada.get('/api/art/' + remix.id))).remixOf).toBeNull()
    expect((await ada.post(`/api/art/${id}/love`)).status).toBe(404)
    expect((await ada.send('DELETE', '/api/art/' + id, undefined, { 'x-key': key })).status).toBe(200)
  })

  it('do not add up from one person or one address, and need a reason from the list', async () => {
    const app = open(), ada = person(app, '10.0.0.1'), { id } = await ada.publish()
    for (let i = 0; i < 5; i++) { await person(app, '10.0.0.7').post(`/api/art/${id}/report`, { reason: 'spam' }); await ada.post(`/api/art/${id}/report`, { reason: 'spam' }) }
    expect((await ada.get('/api/art/' + id)).status).toBe(200)
    for (const body of [{}, { reason: 'because' }, { reason: 'toString' }, { reason: ['spam'] }]) expect((await person(app, '10.0.0.8').post(`/api/art/${id}/report`, body)).status).toBe(400)
  })
})

describe('the page and the server', () => {
  it('agree on who paints in which ways', () => {
    const sorted = (all: Record<string, string[]>) => Object.fromEntries(Object.entries(all).map(([id, modes]) => [id, [...modes].sort()]))
    expect(sorted(MODES), 'src/app/masters.ts and MODES in server/rules.ts have to name the same ways').toEqual(sorted(Object.fromEntries(MASTERS.map((m) => [m.id, m.modes.map((x) => x.id)]))))
  })

  it('agree on the reasons for a report', async () => {
    const page = readFileSync(path.join(import.meta.dirname, '../src/gallery/Artwork.tsx'), 'utf8')
    const offered = [...(/const REASONS = \[(.*?)\] as const/s.exec(page)?.[1] ?? '').matchAll(/\['(\w+)',/g)].map((m) => m[1]!)
    expect(offered, 'src/gallery/Artwork.tsx has no list "const REASONS = [...] as const" any more').toEqual(expect.arrayContaining(['hate', 'sexual', 'violence', 'stolen', 'spam', 'other']))
    const app = open(), ada = person(app, '10.0.0.1'), eve = person(app, '10.0.0.2')
    for (const reason of offered) expect(await json(eve.post(`/api/art/${(await ada.publish()).id}/report`, { reason })), reason).toEqual({ ok: true })
    expect(store.reports()!.items.map((r) => r.reports[0]!.reason).sort()).toEqual([...offered].sort())
  })
})

describe('taking a drawing back', () => {
  it('works with the key from publishing and with nothing else', async () => {
    const app = open(), ada = person(app, '10.0.0.1'), { id, key } = await ada.publish(), other = await ada.publish()
    const del = (k: string | null) => ada.send('DELETE', '/api/art/' + id, undefined, k === null ? {} : { 'x-key': k })
    for (const k of [null, '', 'x', other.key, key.slice(0, -1), key.toUpperCase(), key + 'a']) expect((await del(k)).status, String(k)).toBe(403)
    expect((await ada.get('/api/art/' + id)).status).toBe(200)
    expect(await json(del(key))).toEqual({ ok: true })
    expect((await ada.get('/api/art/' + id)).status).toBe(404)
    expect((await del(key)).status).toBe(404)
  })
})

describe('for us', () => {
  const adminKey = 'a long enough admin key'
  it('there is a health check that fails when the gallery cannot be read', async () => {
    const app = open(), probe = person(app, '10.0.0.1')
    expect((await probe.get('/api/health')).status).toBe(200)
    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.spyOn(store, 'ping').mockImplementation(() => { throw new Error('disk I/O error') })
    expect((await probe.get('/api/health')).status).toBe(500)
  })

  it('a database that somebody else has locked is no mistake of ours, and nobody is kept waiting', async () => {
    const mistakes = vi.spyOn(console, 'error').mockImplementation(() => {}), told = vi.spyOn(console, 'warn').mockImplementation(() => {}), app = open(), ada = person(app, '10.0.0.1'), { id } = await ada.publish()
    vi.spyOn(store, 'love').mockImplementation(() => { throw Object.assign(new Error('database is locked'), { code: 'ERR_SQLITE_ERROR', errcode: 5 }) })
    for (const _ of [1, 2, 3]) {
      const res = await ada.post(`/api/art/${id}/love`)
      expect([res.status, res.headers.get('retry-after'), await said(res)]).toEqual([503, '1', expect.stringMatching(/Please try again/)])
    }
    expect([mistakes.mock.calls.length, told.mock.calls.length]).toEqual([0, 1])
  })

  it('the review desk does not exist without a key', async () => {
    const app = open(), eve = person(app, '10.0.0.9')
    for (const [m, u] of [['GET', '/api/admin/reports'], ['POST', '/api/admin/x/restore'], ['POST', '/api/admin/x/remove']] as const) {
      const res = await eve.send(m, u, undefined, { 'x-key': '' })
      expect([res.status, await said(res)]).toEqual([404, 'There is nothing at this address.'])
    }
    expect(() => open({ adminKey: 'short' })).toThrow(/16/)
  })

  it('shows reports, puts drawings back and takes them away', async () => {
    const app = open({ adminKey }), ada = person(app, '10.0.0.1'), { id } = await ada.publish(), bad = await ada.publish()
    const us = (m: string, u: string, k = adminKey) => ada.send(m, '/api/admin/' + u, undefined, { 'x-key': k })
    for (const [m, u] of [['GET', 'reports'], ['POST', `${id}/restore`], ['POST', `${id}/remove`]] as const) expect((await us(m, u, 'a wrong key of some length')).status).toBe(403)
    for (const i of [1, 2, 3]) for (const x of [id, bad.id]) await person(app, `10.0.1.${i}`).post(`/api/art/${x}/report`, { reason: 'spam' })
    const { items } = await json(us('GET', 'reports'))
    expect(items.map((r: any) => r.id).sort()).toEqual([id, bad.id].sort())
    expect(items[0]).toMatchObject({ hidden: true, data: await doodle(), reports: [{ reason: 'spam', at: clock }, {}, {}] })
    expect(await json(us('POST', `${id}/restore`))).toEqual({ ok: true })
    expect(await json(us('POST', `${bad.id}/remove`))).toEqual({ ok: true })
    expect([(await ada.get('/api/art/' + id)).status, (await ada.get('/api/art/' + bad.id)).status, store.count()]).toEqual([200, 404, 1])
    expect([(await us('POST', 'nope/restore')).status, (await us('POST', 'nope/remove')).status, (await us('GET', 'reports')).headers.get('cache-control')]).toEqual([404, 404, 'no-store'])
    // Three others do not take down what we have put back, but they are heard.
    for (const i of [4, 5, 6]) await person(app, `10.0.1.${i}`).post(`/api/art/${id}/report`, { reason: 'hate' })
    expect((await ada.get('/api/art/' + id)).status).toBe(200)
    expect(await json(us('GET', 'reports'))).toEqual({ items: [expect.objectContaining({ id, hidden: false, cleared: true, reports: [{ reason: 'hate', at: clock }, expect.anything(), expect.anything()] })], next: null })
  })

  it('can look at a hidden drawing: a link that holds it, and its picture', async () => {
    const app = open({ adminKey }), ada = person(app, '10.0.0.1'), preview = base64(jpeg()), { id } = await ada.publish({ preview }), bare = await ada.publish()
    for (const i of [1, 2, 3]) await person(app, `10.0.1.${i}`).post(`/api/art/${id}/report`, { reason: 'spam' })
    expect((await ada.get(`/og/${id}.jpg`)).status).toBe(404)
    const [item] = (await json(ada.get('/api/admin/reports', { 'x-key': adminKey }))).items
    expect(item.link).toBe(`${HOME}/#d=vangogh.saintremy.70.${await doodle()}`)
    const picture = await ada.get(`/api/admin/${id}/picture`, { 'x-key': adminKey })
    expect([picture.status, picture.headers.get('content-type'), picture.headers.get('cache-control')]).toEqual([200, 'image/jpeg', 'no-store'])
    expect((await ada.get(`/api/admin/${id}/picture`)).status).toBe(403)
    expect((await ada.get(`/api/admin/${bare.id}/picture`, { 'x-key': adminKey })).status).toBe(404)
  })

  it('hands out the reports page by page', async () => {
    const app = open({ adminKey }), ada = person(app, '10.0.0.1'), list = (cursor = '') => ada.get('/api/admin/reports?cursor=' + cursor, { 'x-key': adminKey }), ids = new Set<string>()
    for (let i = 0; i < 60; i++) { store.add({ id: `drawing${i}`, title: 'x', by: '', artist: 'monet', mode: 'giverny', imagination: 0, data: 'AAAA', remixOf: null, at: 1, key: null, preview: null }); store.report(`drawing${i}`, new Uint8Array([1]), new Uint8Array([1]), 'spam', i) }
    const first = await json(list()), second = await json(list(first.next))
    for (const { id } of [...first.items, ...second.items]) ids.add(id)
    expect([first.items.length, second.items.length, second.next, ids.size]).toEqual([50, 10, null, 60])
    const odd = await list('rubbish')
    expect([odd.status, await said(odd)]).toEqual([400, expect.stringMatching(/top/)])
  })
})

describe('only from our own pages', () => {
  it.each<[string, number, Record<string, string>]>([
    ['another site', 403, { origin: 'https://evil.example' }], ['another port', 403, { origin: 'http://vaninci.test:81' }], ['a sandboxed frame', 403, { origin: 'null' }], ['rubbish', 403, { origin: 'vaninci.test' }],
    ['a look-alike', 403, { origin: 'http://vaninci.test.evil.example' }], ['another site by fetch metadata', 403, { 'sec-fetch-site': 'cross-site' }], ['a neighbour', 403, { 'sec-fetch-site': 'same-site' }],
    ['a form', 415, { 'content-type': 'application/x-www-form-urlencoded' }], ['plain text', 415, { 'content-type': 'text/plain;application/json' }], ['nothing', 415, { 'content-type': '' }], ['almost JSON', 415, { 'content-type': 'application/jsonp' }],
    ['ourselves', 200, { 'sec-fetch-site': 'same-origin', 'content-type': 'application/json; charset=utf-8' }],
  ])('%s gets %i', async (_who, status, headers) => {
    const app = open(), ada = person(app, '10.0.0.1'), { id } = await ada.publish()
    const res = await ada.post(`/api/art/${id}/love`, {}, headers)
    expect(res.status).toBe(status)
    if (status !== 200) expect(await said(res)).toMatch(/\.$/)
  })

  it('a page from the disk or from an app gets the same 403, also where the site has a port', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {}), app = open(), ada = person(app, '10.0.0.1', HOME + ':4321'), { id } = await ada.publish()
    for (const origin of ['file://', 'file://vaninci.test', 'capacitor://localhost', 'chrome-extension://abcdefghijklmnop', 'about:blank', 'http://', 'ftp://vaninci.test:4321']) expect((await ada.post(`/api/art/${id}/love`, {}, { origin })).status, origin).toBe(403)
    expect([(await ada.post(`/api/art/${id}/love`)).status, log.mock.calls.length]).toEqual([200, 0])
  })

  it('a request that will not say where it comes from is refused, whatever it wants to write', async () => {
    const app = open(), { id, key } = await person(app, '10.0.0.1').publish()
    const bare = (method: string, url: string, headers: Record<string, string>) => app.request(HOME + url, { method, headers: { 'content-type': 'application/json', ...headers }, ...(method === 'POST' ? { body: '{}' } : {}) }, {})
    for (const [m, u] of [['POST', '/api/art'], ['POST', `/api/art/${id}/love`], ['POST', `/api/art/${id}/report`], ['DELETE', '/api/art/' + id]] as const) expect((await bare(m, u, { 'x-key': key })).status, u).toBe(403)
    expect((await bare('POST', `/api/art/${id}/love`, { 'sec-fetch-site': 'same-origin' })).status).toBe(200)
  })
})

describe('another site', () => {
  const shows = { 'sec-fetch-site': 'cross-site', 'sec-fetch-mode': 'no-cors', 'sec-fetch-dest': 'image' }, sends = { 'sec-fetch-site': 'cross-site', 'sec-fetch-mode': 'navigate', 'sec-fetch-dest': 'document' }
  const openAll = () => open({ shell: () => '<html><head></head><body></body></html>', adminKey: 'a long enough admin key' })

  it('gets nothing but the pictures made for it, also when it is a neighbour or puts us in a frame', async () => {
    const app = openAll(), ada = person(app, '10.0.0.1'), { id } = await ada.publish({ preview: base64(jpeg()) })
    for (const how of [shows, { ...shows, 'sec-fetch-site': 'same-site' }, { ...shows, 'sec-fetch-dest': 'empty', 'sec-fetch-mode': 'cors' }, { ...sends, 'sec-fetch-dest': 'iframe' }]) {
      for (const url of ['/api/art', '/api/art/' + id, '/api/admin/reports', '/gallery', '/a/' + id, '/']) expect((await ada.get(url, how)).status, url).toBe(403)
      expect((await ada.get(`/og/${id}.jpg`, how)).status).toBe(200)
    }
    // The second is a link that somebody followed as well: our service worker passes it on without saying what for (seen in Chrome 159).
    for (const url of ['/api/art', '/gallery', '/a/' + id, '/']) for (const how of [sends, { ...sends, 'sec-fetch-dest': 'empty' }, { 'sec-fetch-site': 'same-origin' }, { 'sec-fetch-site': 'none' }]) expect((await ada.get(url, how)).status, url).toBe(200)
  })

  it('cannot use up what a visitor may read or love', async () => {
    const app = openAll(), ada = person(app, '10.0.0.1'), { id } = await ada.publish({ preview: base64(jpeg()) })
    let pictures = 0
    for (let i = 0; i < 400; i++) { await ada.get('/api/art', shows); await ada.get('/gallery', shows); await ada.get('/api/admin/reports', shows); if ((await ada.get(`/og/${id}.jpg`, shows)).status === 200) pictures++ }
    expect(pictures).toBe(300)
    expect([(await ada.get('/api/art')).status, (await ada.get('/a/' + id)).status, (await ada.post(`/api/art/${id}/love`)).status]).toEqual([200, 200, 200])
  })
})

describe('bodies', () => {
  it('are bounded, whether or not they say how long they are', async () => {
    const ada = person(open(), '10.0.0.1')
    const huge = JSON.stringify({ title: 'x'.repeat(600_000) })
    for (const headers of [{}, { 'content-length': String(huge.length) }]) expect((await ada.post('/api/art', huge, headers as Record<string, string>)).status).toBe(413)
    let pulled = 0
    const endless = new ReadableStream({ pull(c) { pulled++; c.enqueue(new Uint8Array(65_536).fill(32)) } })
    const res = await open().request(HOME + '/api/art', { method: 'POST', headers: { origin: HOME, 'content-type': 'application/json' }, body: endless, duplex: 'half' } as RequestInit, {})
    expect([res.status, pulled < 20]).toEqual([413, true])
  })

  it('that break off halfway are nothing to report: the visitor has gone', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    const body = new ReadableStream({ start: (c) => c.enqueue(new TextEncoder().encode('{"title":')), pull: (c) => c.error(new Error('aborted')) })
    const res = await open().request(HOME + '/api/art', { method: 'POST', headers: { origin: HOME, 'content-type': 'application/json' }, body, duplex: 'half' } as RequestInit, {})
    expect([res.status, await said(res), log.mock.calls.length]).toEqual([400, expect.stringMatching(/broke off/), 0])
  })

  it('must be a JSON object', async () => {
    const ada = person(open(), '10.0.0.1')
    for (const body of ['', '{', 'null', '[]', '"x"', '7', '['.repeat(100_000), '{"title":"\ud800"}']) expect((await ada.post('/api/art', body)).status, body.slice(0, 9)).toBe(400)
  })
})

describe('limits', () => {
  it('ask one address to slow down, with the time to wait, and leave others alone', async () => {
    const app = open(), ada = person(app, '10.0.0.1'), { id } = await ada.publish()
    let res = await ada.post(`/api/art/${id}/love`), n = 1
    while (res.status === 200 && n < 500) { ada.forgetMe(); res = await ada.post(`/api/art/${id}/love`); n++ }
    expect(res.status).toBe(429)
    const seconds = Number(res.headers.get('retry-after'))
    expect(seconds).toBeGreaterThan(0)
    expect(await said(res)).toContain(`${seconds} second`)
    expect((await person(app, '10.0.0.2').post(`/api/art/${id}/love`)).status).toBe(200)
    expect((await ada.get('/api/art')).status).toBe(200)
    clock += seconds * 1000
    expect((await ada.post(`/api/art/${id}/love`)).status).toBe(200)
  })

  it('exist for publishing, reporting and reading too', async () => {
    const app = open(), data = await doodle(), { id } = await person(app, '10.9.9.9').publish()
    const tries = async (f: (p: ReturnType<typeof person>) => Promise<Response>, ip: string) => { const p = person(app, ip); for (let n = 1; n < 2000; n++) if ((await f(p)).status === 429) return n; return Infinity }
    expect(await tries((p) => p.post('/api/art', { title: 'x', by: '', artist: 'monet', mode: 'giverny', imagination: 0, data }), '10.0.0.1')).toBeLessThan(60)
    expect(await tries((p) => p.post(`/api/art/${id}/report`, { reason: 'spam' }), '10.0.0.2')).toBeLessThan(60)
    const reads = await tries((p) => p.get('/api/art'), '10.0.0.3')
    expect(reads).toBeGreaterThan(100)
    expect(reads).toBeLessThan(2000)
    expect(await tries((p) => p.get(`/og/${id}.jpg`), '10.0.0.4')).toBe(301)
  })

  it('believe X-Forwarded-For only behind our own proxy, and then only what that proxy wrote', async () => {
    const spoof = async (app: ReturnType<typeof open>, header: (i: number) => string) => {
      const { id } = await person(app, '192.0.2.1').publish()
      for (let i = 0; i < 8; i++) await person(app, '10.0.0.7').post(`/api/art/${id}/love`, {}, { 'x-forwarded-for': header(i) })
      return (await json(person(app, '192.0.2.1').get('/api/art/' + id))).loves
    }
    expect(await spoof(open(), (i) => `203.0.113.${i}`)).toBe(3)
    expect(await spoof(open({ proxies: 1 }), (i) => `203.0.113.${i}`)).toBe(8)
    expect(await spoof(open({ proxies: 1 }), (i) => `203.0.113.${i}, 198.51.100.4`)).toBe(3)
    expect(await spoof(open({ proxies: 2 }), (i) => `spoofed, 203.0.113.${i}, 198.51.100.4`)).toBe(8)
  })
})

describe('answers', () => {
  it('can be checked again cheaply, and shared for a moment', async () => {
    const app = open(), ada = person(app, '10.0.0.1'), { id } = await ada.publish()
    for (const url of ['/api/art', '/api/art/' + id]) {
      const res = await ada.get(url), tag = res.headers.get('etag')!
      expect(res.headers.get('cache-control')).toMatch(/^public, /)
      expect(res.headers.get('vary')).toMatch(/Accept-Encoding/i)
      const same = await ada.get(url, { 'if-none-match': `"other", ${tag}` })
      expect([same.status, await same.text(), same.headers.get('etag')]).toEqual([304, '', tag])
      await person(app, `10.0.0.${url.length}`).post(`/api/art/${id}/love`)
      const changed = await ada.get(url, { 'if-none-match': tag })
      expect([changed.status, changed.headers.get('etag') === tag]).toEqual([200, false])
    }
  })

  it('are compressed when that helps and the browser can read it', async () => {
    const app = open(), ada = person(app, '10.0.0.1')
    for (let i = 0; i < 12; i++) await ada.publish({ title: `No ${i}` })
    const plain = await ada.get('/api/art'), text = await plain.text()
    expect(plain.headers.get('content-encoding')).toBeNull()
    const small = await ada.get('/api/art', { 'accept-encoding': 'br, gzip;q=0.8' }), body = Buffer.from(await small.arrayBuffer())
    expect(small.headers.get('content-encoding')).toBe('gzip')
    expect(body.length).toBeLessThan(text.length / 2)
    expect(gunzipSync(body).toString()).toBe(text)
    expect((await ada.get('/api/art', { 'accept-encoding': 'gzip;q=0, br' })).headers.get('content-encoding')).toBeNull()
    expect((await ada.get('/api/art?limit=1', { 'accept-encoding': 'gzip' })).headers.get('content-encoding')).toBeNull()
  })

  it('carry the safety headers, errors included', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const app = open(), ada = person(app, '10.0.0.1'), { id } = await ada.publish({ preview: base64(jpeg()) })
    const broken = createApp({ store: { ...store, list: () => { throw new Error('SQLITE_CORRUPT at 10.0.0.1') } }, secret: 'x' })
    const all = [await ada.get('/api/art'), await ada.get('/api/nope'), await ada.get('/nope'), await ada.post('/api/art', 'x'), await ada.get(`/og/${id}.jpg`), await ada.get('/og/nope.jpg'), await ada.post(`/api/art/${id}/love`, {}, { origin: 'http://x' }), await person(broken, '1.1.1.1').get('/api/art')]
    expect(all.map((r) => r.status)).toEqual([200, 404, 404, 400, 200, 404, 403, 500])
    for (const r of all) {
      expect(r.headers.get('x-content-type-options')).toBe('nosniff')
      expect(r.headers.get('content-security-policy')).toMatch(/frame-ancestors 'none'/)
      expect(r.headers.get('content-security-policy')).toMatch(/base-uri 'none'/)
      expect(r.headers.get('cross-origin-opener-policy')).toBe('same-origin')
      expect(r.headers.get('referrer-policy')).toBeTruthy()
      expect(r.headers.get('permissions-policy')).toMatch(/camera=\(\)/)
    }
    const text = await all.at(-1)!.text()
    expect(text).not.toMatch(/SQLITE|10\.0/)
    expect(text).toMatch(/"Something broke\. Your drawing is safe\./)
  })
})

describe('the shelf of ready answers', () => {
  const page = (n: number) => ready('x'.repeat(n))
  it('makes an answer once, and anew after a change', () => {
    let version = '1', made = 0
    const kept = shelf(() => version), get = () => kept('a', () => { made++; return page(10) })
    expect(get()).toBe(get())
    expect(made).toBe(1)
    version = '2'
    get()
    expect(made).toBe(2)
  })
  it('does not keep a refusal', () => {
    let made = 0
    const kept = shelf(() => '1')
    for (const _ of [1, 2]) expect(kept('a', () => { made++; return null })).toBeNull()
    expect(made).toBe(2)
  })
  it('holds a bounded weight and lets the oldest go first', () => {
    const made: string[] = [], kept = shelf(() => '1', 100), get = (key: string, n: number) => kept(key, () => { made.push(key); return page(n) })
    get('a', 39); get('b', 39); get('a', 39); get('c', 39); get('b', 39); get('a', 39)
    expect(made.join('')).toBe('abca')
    expect(get('huge', 101)!.body).toHaveLength(101) // too big to keep, and it pushes nobody out
    get('a', 39)
    expect(made.join('')).toBe('abcahuge')
  })
  it('counts long questions too, or empty answers would fill the memory', () => {
    let made = 0
    const kept = shelf(() => '1', 1000), get = (i: number) => kept(`${i}`.padEnd(400, 'x'), () => { made++; return page(1) })
    for (const i of [1, 2, 3, 1]) get(i)
    expect(made).toBe(4)
  })
  it('serves the wall without asking the database again', async () => {
    let asked = 0
    const app = open({ store: { ...store, list: (q) => { asked++; return store.list(q) } } }), ada = person(app, '10.0.0.1')
    await ada.publish()
    for (let i = 0; i < 5; i++) expect((await json(ada.get('/api/art'))).items).toHaveLength(1)
    expect(asked).toBe(1)
    await ada.publish()
    expect((await json(ada.get('/api/art'))).items).toHaveLength(2)
    expect(asked).toBe(2)
  })
  it('knows a place in the list by where it is, not by how the cursor spells it', async () => {
    let asked = 0
    const app = open({ store: { ...store, list: (q) => { asked++; return store.list(q) } } }), ada = person(app, '10.0.0.1'), spell = (text: string) => Buffer.from(text).toString('base64url')
    const ids: string[] = []
    for (let i = 0; i < 3; i++) ids.unshift((await ada.publish()).id)
    for (const sort of ['new', 'loved']) {
      const ask = async (cursor: string) => (await json(ada.get(`/api/art?sort=${sort}&cursor=${encodeURIComponent(cursor)}`))).items.map((a: any) => a.id)
      const next = (await json(ada.get(`/api/art?sort=${sort}&limit=1`))).next as string, [letter, ...place] = Buffer.from(next, 'base64url').toString().split('.')
      asked = 0
      for (const cursor of [next, next + '!', '*' + next, next + '==', spell([letter, ...place.map((n) => n.padStart(9, '0'))].join('.'))]) expect(await ask(cursor)).toEqual(ids.slice(1))
      expect(asked).toBe(1)
      // Beyond the newest and the most loved there is nothing: that is the first page again.
      for (const n of [4, 5, 1000, 999_999_999]) expect(await ask(spell([letter, ...place.map(() => n)].join('.')))).toEqual(ids)
      expect(await ask('')).toEqual(ids)
      expect(asked).toBe(2)
    }
  })
})

describe('an answer that nobody takes', () => {
  beforeEach(() => { vi.useFakeTimers() })
  afterEach(() => { vi.useRealTimers() })
  /** A request on a connection, new or in use, and whether it will be answered. */
  const ask = (socket = { destroy: vi.fn() }) => { const res = new EventEmitter(); return { socket, res, answered: admit({ socket } as unknown as IncomingMessage, res as unknown as ServerResponse) } }

  it('is given up after a minute, and one that was taken never is', () => {
    const slow = ask(), quick = ask()
    quick.res.emit('close')
    vi.advanceTimersByTime(59_999)
    expect(slow.socket.destroy).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)
    expect([slow.socket.destroy.mock.calls.length, quick.socket.destroy.mock.calls.length]).toEqual([1, 0])
  })

  it('cannot be ordered by the hundred on one connection, but one after the other is fine', () => {
    const { socket } = ask()
    for (let i = 0; i < 100; i++) { const next = ask(socket); expect(next.answered).toBe(true); next.res.emit('close') }
    expect([ask(socket).answered, socket.destroy.mock.calls.length]).toEqual([true, 0])
    expect([ask(socket).answered, socket.destroy.mock.calls.length]).toEqual([false, 1])
  })
})

describe('link card pictures', () => {
  it('are served clean, cached for an hour and locked down', async () => {
    const app = open(), ada = person(app, '10.0.0.1')
    const { id } = await ada.publish({ preview: 'data:image/jpeg;base64,' + base64(jpeg({ w: 600, h: 480, head: [segment(0xe1, 'Exif\0\0GPS')] })) })
    const res = await ada.get(`/og/${id}.jpg`)
    expect([res.status, res.headers.get('content-type'), res.headers.get('x-content-type-options')]).toEqual([200, 'image/jpeg', 'nosniff'])
    expect(res.headers.get('cache-control')).toBe('public, max-age=3600') // what is taken down has to leave the caches too
    expect(res.headers.get('content-security-policy')).toMatch(/default-src 'none'.*sandbox/)
    const body = Buffer.from(await res.arrayBuffer())
    expect([body.readUInt16BE(0), body.includes('GPS')]).toEqual([0xffd8, false])
    const { id: bare } = await ada.publish()
    for (const url of [`/og/${bare}.jpg`, `/og/${id}.png`, `/og/${id}`, '/og', '/og/', `/og/../og/x.jpg`, '/og/%00.jpg']) expect((await ada.get(url)).status, url).toBe(404)
  })
})

describe('privacy', () => {
  it('no address, key or cookie ever reaches the disk', async () => {
    const folder = mkdtempSync(path.join(tmpdir(), 'vaninci-test-')), kept = openStore(path.join(folder, 'a.db'))
    const app = createApp({ store: kept }), ada = person(app, '203.0.113.77'), { id, key } = await ada.publish()
    await ada.post(`/api/art/${id}/love`); await ada.post(`/api/art/${id}/report`, { reason: 'spam' })
    kept.close()
    const disk = Buffer.concat(readdirSync(folder).map((f) => readFileSync(path.join(folder, f))))
    expect(disk.includes('Sunny house')).toBe(true)
    for (const secret of ['203.0.113', key, ada.cookie().split('=')[1]!]) expect(disk.includes(secret), secret).toBe(false)
    expect(disk.includes(Buffer.from([203, 0, 113, 77]))).toBe(false)
    rmSync(folder, { recursive: true })
  })

  it('the secret is made once, kept beside the database, and readable by nobody else', async () => {
    const folder = mkdtempSync(path.join(tmpdir(), 'vaninci-test-')), file = path.join(folder, 'a.db')
    const first = openStore(file), ada = person(createApp({ store: first }), '10.0.0.1'), { id } = await ada.publish()
    await ada.post(`/api/art/${id}/love`)
    first.close()
    const again = openStore(file), res = await person(createApp({ store: again }), '10.0.0.5').post(`/api/art/${id}/love`, {}, { cookie: ada.cookie() })
    expect(await res.json()).toEqual({ loves: 1 })
    again.close()
    const { statSync } = await import('node:fs')
    expect(statSync(path.join(folder, 'secret')).mode & 0o077).toBe(0)
    rmSync(folder, { recursive: true })
  })
})
