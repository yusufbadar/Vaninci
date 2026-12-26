import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { openStorage, plain } from '../server/cloudflare/database.ts'
import { type First, settings } from '../server/cloudflare/object.ts'
import { assets, cache, type Double, state, storage } from '../server/cloudflare/testkit.ts'
import type { Env } from '../server/cloudflare/types.ts'
import worker, { Gallery } from '../server/cloudflare/worker.ts'
import { base64, doodle, jpeg, person } from '../server/testkit.ts'
import { STEPS } from '../server/wall.ts'

vi.mock('cloudflare:workers', () => ({ DurableObject: class {} }))

const HTML = (page: string) => `<html><head><title>${page}</title></head><body><div data-page="${page}"></div></body></html>`
const adminKey = 'a long enough admin key'
let first: First, files: Record<string, string | Uint8Array<ArrayBuffer>>, kept: Double, held: ReturnType<typeof cache>, asked: string[], clock: number

beforeEach(async () => {
  clock = Date.UTC(2026, 0, 1)
  vi.spyOn(Date, 'now').mockImplementation(() => clock)
  const data = await doodle(), bytes = new Uint8Array(jpeg({ w: 600, h: 480 }))
  first = ['one', 'two', 'three'].map((n) => ({ id: `first-${n}`, title: `First ${n}`, by: 'Vaninci', artist: 'monet', mode: 'giverny', imagination: 0.5, data, loves: 0, remixOf: null, hidden: false, cleared: false }))
  files = { '/404.html': HTML('lost'), '/behind/gallery.txt': HTML('gallery'), '/behind/art.txt': HTML('art'), '/behind/first.json': JSON.stringify(first) }
  for (const { id } of first) files[`/behind/${id}.jpg`] = bytes
  kept = storage(); held = cache(); asked = []
  vi.stubGlobal('caches', { default: held })
})
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals() })

/** The whole of it as Cloudflare would put it together. Opened again on the same storage, it is the same gallery after a pause. */
function online(more: Partial<Env> = {}) {
  const env: Env = { ASSETS: assets(files), GALLERY: { idFromName: (name) => name, get: (id) => ({ fetch: (request) => { asked.push(`${String(id)} ${new URL(request.url).pathname}`); return object.fetch(request) } }) }, ...more }
  const object = new Gallery(state(kept), env)
  const app = {
    async request(url: string, init: RequestInit = {}, { incoming }: { incoming?: { socket: { remoteAddress: string } } } = {}) {
      const request = new Request(url, init), later: Promise<unknown>[] = []
      if (incoming) request.headers.set('cf-connecting-ip', incoming.socket.remoteAddress)
      const answer = await worker.fetch(request, env, { waitUntil: (work) => { later.push(work) } })
      await Promise.all(later)
      return answer
    },
  }
  return { app, object, eve: person(app, '10.0.0.9'), ada: person(app, '10.0.0.1') }
}
const json = async <T = any>(res: Response | Promise<Response>) => (await (await res).json()) as T
const titles = async (eve: ReturnType<typeof person>) => { held.kept.clear(); return (await json(eve.get('/api/art'))).items.map((a: { title: string }) => a.title) }
/** The alarms that are due by now, one after the other. */
async function ring(object: Gallery) { let n = 0; while (kept.alarm !== null && kept.alarm <= clock) { kept.alarm = null; await object.alarm(); if (++n > 50) throw new Error('It never sleeps') } return n }

describe('a new gallery', () => {
  it('hangs the first drawings once, and their pictures one by one', async () => {
    const { eve, object } = online()
    expect(await titles(eve)).toEqual(['First three', 'First two', 'First one'])
    expect((await eve.get('/og/first-one.jpg')).status).toBe(404)
    expect(await ring(object)).toBe(4) // three pictures, and a look at what has to be forgotten
    const picture = await eve.get('/og/first-one.jpg')
    expect([picture.status, picture.headers.get('content-type')]).toEqual([200, 'image/jpeg'])
    expect(await (await eve.get('/a/first-one')).text()).toContain('og:image:width" content="600"')
    expect(kept.alarm).toBe(clock + 60 * 60_000)
  })

  it('goes on where it was when the first time was cut short', async () => {
    const add = kept.transactionSync
    let left = 5 // three versions of the tables, then two drawings
    kept.transactionSync = (work) => { if (!left--) throw new Error('out of time'); return add(work) }
    const broken = online()
    vi.spyOn(console, 'error').mockImplementation(() => {})
    expect((await broken.eve.get('/api/art')).status).toBe(503)
    kept.transactionSync = add
    expect(await titles(online().eve)).toEqual(['First three', 'First two', 'First one'])
  })

  it('stays empty when we have taken them all down, and keeps everything over a pause', async () => {
    const before = online({ ADMIN_KEY: adminKey })
    await ring(before.object)
    for (const { id } of first) expect((await before.eve.send('POST', `/api/admin/${id}/remove`, undefined, { 'x-key': adminKey })).status).toBe(200)
    expect(await titles(online().eve)).toEqual([])
    const { id, key } = await before.ada.publish()
    expect((await before.ada.post(`/api/art/${id}/love`)).status).toBe(200)
    // The same secret as before, or Ada could love it again.
    const after = online().app, ada = person(after, '10.0.0.1')
    expect(await json(ada.post(`/api/art/${id}/love`, {}, { cookie: before.ada.cookie() }))).toEqual({ loves: 1 })
    expect((await ada.send('DELETE', '/api/art/' + id, undefined, { 'x-key': key })).status).toBe(200)
  })

  it('forgets by itself where loves came from, and one failure does not end that', async () => {
    const { ada, object } = online(), { id } = await ada.publish()
    await ada.post(`/api/art/${id}/love`)
    await ring(object)
    const traces = () => kept.db.prepare('select count(net) as n from love').get()!.n, told = vi.spyOn(console, 'warn').mockImplementation(() => {})
    clock += 29 * 24 * 60 * 60_000; await ring(object)
    expect(traces()).toBe(1)
    clock += 2 * 24 * 60 * 60_000
    const add = kept.transactionSync
    kept.transactionSync = () => { throw new Error('not now') }
    await ring(object)
    expect([traces(), told.mock.calls.length, kept.alarm]).toEqual([1, 1, clock + 60 * 60_000])
    kept.transactionSync = add
    clock = kept.alarm!; await ring(object)
    expect(traces()).toBe(0)
  })

  it('will not touch the storage of a newer version', () => {
    openStorage(kept).set('version', '99')
    expect(() => openStorage(kept)).toThrow(/newer/)
  })
})

describe('the Worker in front', () => {
  it('leaves files to Cloudflare and asks the one gallery for the rest', async () => {
    files['/robots.txt'] = 'User-agent: *'
    const { eve } = online()
    expect(await (await eve.get('/robots.txt')).text()).toBe('User-agent: *')
    for (const url of ['/nope', '/a/x', '/a/x/y', '/gallery/old', '/GALLERY', '/galleryx', '/apix', '/wp-login.php', '/' + 'a/'.repeat(9000)]) {
      const res = await eve.get(url)
      expect([res.status, (await res.text()).includes('data-page="lost"'), res.headers.get('x-content-type-options'), res.headers.get('content-security-policy')?.includes("frame-ancestors 'none'")], url.slice(0, 20)).toEqual([404, true, 'nosniff', true])
    }
    expect(asked).toEqual([])
    for (const [url, status, page] of [['/gallery', 200, 'gallery'], ['/gallery/?sort=loved', 200, 'gallery'], ['/a/first-one', 200, 'art'], ['/a/unknown/', 404, 'art']] as const) {
      const res = await eve.get(url)
      expect([res.status, res.headers.get('content-type'), (await res.text()).includes(`data-page="${page}"`)], url).toEqual([status, 'text/html; charset=utf-8', true])
    }
    expect((await json(eve.get('/api/nope'))).error).toBe('There is nothing at this address.')
    expect(new Set(asked.map((a) => a.split(' ')[0]))).toEqual(new Set(['gallery']))
  })

  it('counts visitors by the address that Cloudflare saw, and believes no other', async () => {
    const { ada, app } = online(), { id } = await ada.publish()
    for (let i = 0; i < 9; i++) await person(app, '10.0.0.7').post(`/api/art/${id}/love`, {}, { 'x-forwarded-for': `203.0.113.${i}`, 'x-real-ip': `203.0.113.${i}` })
    expect((await json(ada.get('/api/art/' + id))).loves).toBe(3)
    for (let i = 0; i < 4; i++) await person(app, `10.0.1.${i}`).post(`/api/art/${id}/love`)
    held.kept.clear()
    expect((await json(ada.get('/api/art/' + id))).loves).toBe(7)
  })

  it('does not ask for packed answers: Cloudflare packs them', async () => {
    const { ada } = online()
    for (let i = 0; i < 9; i++) await ada.publish()
    const res = await ada.get('/api/art', { 'accept-encoding': 'gzip, br' })
    expect([res.headers.get('content-encoding'), (await json(res)).items.length]).toEqual([null, 12])
  })

  it('gives everybody the same list and the same picture without asking the gallery again', async () => {
    const { ada, eve, object } = online(), { id } = await ada.publish({ preview: base64(jpeg()) })
    await ring(object)
    asked.length = 0
    for (const url of ['/api/art', '/api/art?sort=loved', '/api/art/' + id, `/og/${id}.jpg`]) for (const who of [ada, eve, eve]) expect((await who.get(url)).status, url).toBe(200)
    expect(asked).toHaveLength(4)
    expect([...held.kept.values()].map((r) => r.headers.get('cache-control'))).toEqual([...Array(3).fill('public, max-age=0, s-maxage=10'), 'public, max-age=3600'])
    for (const r of held.kept.values()) expect(r.headers.get('content-security-policy')).toContain('sandbox')
  })

  it('keeps nothing that is private, wrong or about to change', async () => {
    const { ada, eve } = online({ ADMIN_KEY: adminKey }), { id } = await ada.publish()
    held.kept.clear()
    await ada.post(`/api/art/${id}/love`); await ada.send('HEAD', '/api/art')
    for (const url of ['/gallery', '/a/' + id, '/api/health', '/api/art/unknown', '/og/unknown.jpg', '/api/art?sort=odd']) await ada.get(url)
    await eve.get('/api/admin/reports', { 'x-key': adminKey }); await eve.get('/api/admin/copy', { 'x-key': adminKey })
    expect([...held.kept.keys()]).toEqual([])
    // Whatever the address: what the gallery itself does not call public stays out.
    const quiet = online({ GALLERY: { idFromName: () => '', get: () => ({ fetch: async () => new Response('{}', { headers: { 'cache-control': 'no-store' } }) }) } })
    expect([(await quiet.eve.get('/api/art')).status, held.kept.size]).toEqual([200, 0])
  })

  it('gives other sites the pictures and nothing else, kept or not', async () => {
    const { ada, eve } = online(), { id } = await ada.publish({ preview: base64(jpeg()) }), how = { 'sec-fetch-site': 'cross-site', 'sec-fetch-mode': 'no-cors', 'sec-fetch-dest': 'image' }
    for (const url of ['/api/art', '/api/art/' + id]) expect((await ada.get(url)).status).toBe(200)
    for (const url of ['/api/art', '/api/art/' + id, '/gallery', '/a/' + id]) for (const site of ['cross-site', 'same-site']) expect((await eve.get(url, { ...how, 'sec-fetch-site': site })).status, url).toBe(403)
    expect((await eve.get(`/og/${id}.jpg`, how)).status).toBe(200)
  })

  it('says in plain words that the gallery is closed when it cannot answer', async () => {
    const told = vi.spyOn(console, 'error').mockImplementation(() => {})
    const { eve } = online({ GALLERY: { idFromName: () => '', get: () => ({ fetch: async () => { throw new Error('Exceeded free tier') } }) } })
    const api = await eve.get('/api/art'), page = await eve.get('/gallery')
    expect([api.status, page.status, api.headers.get('retry-after'), api.headers.get('cache-control'), page.headers.get('x-content-type-options')]).toEqual([503, 503, '60', 'no-store', 'nosniff'])
    const words = await page.text()
    expect(words).toMatch(/closed for the moment.*Please/)
    expect(await api.json()).toEqual({ error: words })
    expect([held.kept.size, told.mock.calls.length]).toEqual([0, 2])
  })
})

describe('the allowance for publishing', () => {
  const rows = () => kept.db.prepare('select who, whole from allowance').all() as { who: number; whole: number }[], art = async () => ({ title: 'x', by: '', artist: 'monet', mode: 'giverny', imagination: 0, data: await doodle() })

  it('outlasts the sleep of the object, and comes back with time', async () => {
    const work = await art(), send = async (ip = '10.0.0.1') => (await person(online().app, ip).post('/api/art', work)).status // a new object every time
    for (let i = 0; i < 30; i++) expect(await send()).toBe(201)
    expect([await send(), await send('10.0.0.2')]).toEqual([429, 201])
    clock += 3 * 60_000
    expect([await send(), await send()]).toEqual([201, 429])
    clock += 90 * 60_000
    for (let i = 0; i < 30; i++) expect(await send()).toBe(201)
    expect(await send()).toBe(429)
  })

  it('holds for reports too', async () => {
    const send = async () => (await person(online().app, '10.0.0.1').post('/api/art/first-one/report', { reason: 'spam' })).status
    for (let i = 0; i < 10; i++) expect(await send()).toBe(200)
    expect(await send()).toBe(429)
  })

  it('costs one row for each time it is used, and nothing for reading, loving or being refused', async () => {
    const { ada, app } = online(), work = await art(), writes = () => kept.asked.filter((q) => /^\s*(insert|update|delete)[^(]* allowance/i.test(q)).length
    for (const url of ['/api/art', '/gallery', '/a/first-one', '/og/first-one.jpg']) await ada.get(url)
    await ada.post('/api/art/first-one/love'); await ada.send('DELETE', '/api/art/first-one/love')
    expect([writes(), rows()]).toEqual([0, []])
    for (let i = 0; i < 40; i++) await ada.post('/api/art', work)
    expect([writes(), rows().length]).toEqual([30, 1])
    await person(app, '10.0.0.2').post('/api/art', work); await ada.post('/api/art/first-one/report', { reason: 'spam' })
    expect([writes(), rows().length]).toEqual([32, 3])
  })

  it('is gone from the storage soon after it is whole again, and never holds an address', async () => {
    const { ada, object } = online()
    await ada.publish(); await ring(object)
    expect(rows()).toEqual([{ who: expect.any(Number), whole: clock + 3 * 60_000 }])
    expect(rows()[0]!.who).toBeGreaterThan(2 ** 32) // an IPv4 address would fit below that
    clock = kept.alarm!; await ring(object)
    expect(rows()).toEqual([])
  })
})

describe('the settings', () => {
  it('say how much fits, where the site is and who may look at reports', () => {
    expect(settings({})).toMatchObject({ room: 900_000_000, home: undefined, adminKey: undefined })
    expect(settings({ MAX_MB: '0', SITE_URL: 'https://vaninci.test/', ADMIN_KEY: adminKey })).toMatchObject({ room: 0, home: 'https://vaninci.test', adminKey })
    expect(settings({ MAX_MB: 'lots', SITE_URL: 'vaninci' })).toMatchObject({ room: 900_000_000, home: undefined })
  })

  it('leave the desk away for a bad admin key, and the gallery open', async () => {
    const told = vi.spyOn(console, 'warn').mockImplementation(() => {})
    for (const ADMIN_KEY of ['short', 'sixteen-or-more-characters']) {
      const { eve } = online({ ADMIN_KEY })
      expect([(await eve.get('/api/art')).status, (await eve.get('/api/admin/reports', { 'x-key': ADMIN_KEY })).status]).toEqual([200, 404])
    }
    expect(told).toHaveBeenCalledTimes(2)
  })

  it('close publishing with MAX_MB=0, and nothing else', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    const { ada } = online({ MAX_MB: '0' }), res = await ada.post('/api/art', { title: 'x', by: '', artist: 'monet', mode: 'giverny', imagination: 0, data: await doodle() })
    expect([res.status, (await ada.post('/api/art/first-one/love')).status, (await ada.get('/gallery')).status]).toEqual([507, 200, 200])
  })
})

describe('what is asked of the storage', () => {
  it('is only what the documentation names', async () => {
    const { ada, eve, object } = online({ ADMIN_KEY: adminKey }), { id, key } = await ada.publish({ preview: base64(jpeg()) }), desk = { 'x-key': adminKey }
    await ring(object)
    for (const url of ['/api/art', '/api/art?sort=loved&artist=monet', '/gallery', '/a/' + id, `/og/${id}.jpg`, '/api/health']) await eve.get(url)
    await eve.post(`/api/art/${id}/love`); await eve.send('DELETE', `/api/art/${id}/love`); await eve.post(`/api/art/${id}/report`, { reason: 'spam' })
    for (const url of ['reports', 'copy', `${id}/picture`]) expect((await eve.get('/api/admin/' + url, desk)).status).toBe(200)
    await eve.send('POST', `/api/admin/${id}/restore`, undefined, desk)
    expect((await ada.send('DELETE', '/api/art/' + id, undefined, { 'x-key': key })).status).toBe(200)
    expect(kept.asked.length).toBeGreaterThan(50)
    // The double has refused everything that is refused there. These are the words it lets pass and nobody promises either.
    expect(kept.asked.filter((q) => /autoincrement|not indexed|cross join|coalesce|distinct/i.test(q)).length).toBeGreaterThan(0)
  })

  it('makes the same tables as in a file, without the second locks', () => {
    const tables = STEPS.map(plain).join('')
    expect(tables).not.toMatch(/strict|rowid|cascade/)
    expect(tables.replace(/\s/g, '')).toBe(STEPS.join('').replace(/--.*$/gm, '').replace(/ strict(, without rowid)?;| on delete cascade/g, (s) => (s.startsWith(' strict') ? ';' : '')).replace(/\s/g, ''))
  })

  it('the double refuses what Cloudflare refuses', () => {
    const { sql, transactionSync } = storage()
    sql.exec('create table t (a, b)')
    for (const q of ['begin', 'BEGIN immediate', 'savepoint x', 'commit', 'rollback', 'pragma user_version', 'pragma user_version = 3', 'select 1; begin', 'select total_changes()', 'select octet_length(a) from t', 'create table s (a text) strict']) expect(() => sql.exec(q), q).toThrow()
    expect(() => sql.exec('select * from t where a = :a', 1)).toThrow(/\?/)
    expect(() => sql.exec('select * from t where a = ?1', 1)).toThrow(/\?/)
    expect(() => sql.exec('select ?')).toThrow(/bindings/)
    // What Cloudflare's own program answered, 25 December 2026.
    for (const q of ['', 'select 1; -- done', 'select 1;\n-- done\n', 'select 1;;']) expect(() => sql.exec(q), q).toThrow(/did not contain a statement/)
    for (const q of ['\nselect 1;\n', 'select 1;  ', '-- first\nselect 1;', 'select 1;\n-- then; more\nselect 2;']) expect(() => sql.exec(q), q).not.toThrow()
    expect(() => sql.exec(`select ${Array(101).fill('?').join()}`, ...Array(101).fill(1))).toThrow(/too many/)
    for (const odd of [new Uint8Array(3), true, undefined, 1n]) expect(() => sql.exec('select ?', odd as never)).toThrow(/bind/)
    expect(() => sql.exec('select ?', 'x'.repeat(2_000_001))).toThrow(/big/)
    expect(() => transactionSync(async () => { sql.exec('insert into t values (1, 2)') })).toThrow(/async/)
    expect(() => transactionSync(() => { sql.exec('insert into t values (1, 2)'); throw new Error('no') })).toThrow(/no/)
    expect(sql.exec('select * from t').toArray()).toEqual([])
    sql.exec('insert into t values (?, ?)', new Uint8Array([1, 2]).buffer, "a:b?")
    expect(sql.exec("select a, b, ':x?' as c from t").toArray()).toEqual([{ a: new Uint8Array([1, 2]).buffer, b: 'a:b?', c: ':x?' }])
  })
})
