import { existsSync, linkSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, truncateSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { Worker } from 'node:worker_threads'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createApp } from '../server/app.ts'
import { fixedId, keptSecret } from '../server/secrets.ts'
import { readSeeds, seed } from '../server/seed.ts'
import { openSite } from '../server/site.ts'
import { openStore, type Store } from '../server/store.ts'
import { doodle, JFIF, jpeg, person, segment } from '../server/testkit.ts'

vi.mock(import('node:fs'), async (original) => { const fs = await original(); return { ...fs, linkSync: vi.fn(fs.linkSync) } })

let store: Store, said: string[]
beforeEach(() => { store = openStore(':memory:'); said = []; vi.spyOn(console, 'warn').mockImplementation((...m) => { said.push(m.join(' ')) }) })
afterEach(() => { store.close(); vi.restoreAllMocks() })
const wall = (s = store) => s.list({ sort: 'new', artist: null, cursor: '', limit: 48 })!.items
const three = async () => [
  { title: 'Night over the village', artist: 'vangogh', mode: 'saintremy', imagination: 0.8, data: await doodle() },
  { title: 'Water lilies', artist: 'monet', mode: 'giverny', imagination: 0.6, data: await doodle({}, 2) },
  { title: 'Flying machine', artist: 'leonardo', mode: 'notebook', imagination: 0.5, data: await doodle({}, 3) },
]

describe('seeds', () => {
  it('fill an empty gallery in the order of the list, signed by us and loved by nobody yet', async () => {
    expect(await seed(store, await three(), '', () => 77)).toBe(3)
    expect(wall().map((a) => [a.title, a.by, a.loves, a.remixOf, a.at])).toEqual([['Night over the village', 'Vaninci', 0, null, 77], ['Water lilies', 'Vaninci', 0, null, 77], ['Flying machine', 'Vaninci', 0, null, 77]])
    expect(wall()[1]).toMatchObject({ artist: 'monet', mode: 'giverny', imagination: 0.6, data: await doodle({}, 2) })
    expect(said).toEqual([])
  })

  it('keep their ids for ever, even when the drawing gets better', async () => {
    await seed(store, await three())
    const again = openStore(':memory:'), better = (await three()).reverse()
    better[0]!.data = await doodle({}, 9)
    await seed(again, better)
    const ids = (s: Store) => Object.fromEntries(wall(s).map((a) => [a.title, a.id]))
    expect(ids(again)).toEqual(ids(store))
    // Written down, so that nobody changes the recipe by accident and breaks every link that was shared.
    expect(ids(store)).toMatchInlineSnapshot(`
      {
        "Flying machine": "bckR5r4n3s",
        "Night over the village": "39QKKbVfnQ",
        "Water lilies": "nKH5XzKpF6",
      }
    `)
    for (const id of Object.values(ids(store))) expect(id).toMatch(/^[\w-]{10}$/)
    again.close()
  })

  it('stay out of a gallery that has anything in it', async () => {
    await person(createApp({ store, secret: 's' }), '10.0.0.1').publish()
    expect(await seed(store, await three())).toBe(0)
    expect(store.count()).toBe(1)
  })

  it('leave out what is broken, say which and why, and hang the rest', async () => {
    const [a, b, c] = await three()
    const items = [a, { ...b, data: 'rubbish' }, { ...c, artist: 'banksy' }, null, 'x', { ...a }, c]
    expect(await seed(store, items)).toBe(2)
    expect(wall().map((x) => x.title)).toEqual(['Night over the village', 'Flying machine'])
    expect(said).toHaveLength(5)
    expect(said.join('\n')).toMatch(/Water lilies.*could not be read/)
    expect(said.join('\n')).toMatch(/Flying machine.*masters/)
    expect(said.join('\n')).toMatch(/Night over the village.*twice/)
  })

  it('cannot bring invented people or numbers along', async () => {
    const [a] = await three()
    await seed(store, [{ ...a, by: 'Claude M.', loves: 1200, at: 5, id: 'mine' }], '', () => 77)
    expect(wall()).toEqual([expect.objectContaining({ by: 'Vaninci', loves: 0, at: 77 })])
    expect(wall()[0]!.id).not.toBe('mine')
  })

  it('can be loved, but nobody holds a key to them', async () => {
    await seed(store, await three())
    const app = createApp({ store, secret: 's' }), eve = person(app, '10.0.0.1'), { id } = wall()[0]!
    expect(await (await eve.post(`/api/art/${id}/love`)).json()).toEqual({ loves: 1 })
    for (const key of ['', 'null', 'undefined', 'x']) expect((await eve.send('DELETE', '/api/art/' + id, undefined, { 'x-key': key })).status).toBe(403)
  })
})

const SEEDS = path.join(import.meta.dirname, '../server/seeds.json'), CARDS = path.join(import.meta.dirname, '../server/cards')

describe('the file with the seeds', () => {
  let folder: string
  beforeEach(() => { folder = mkdtempSync(path.join(tmpdir(), 'vaninci-test-')) })
  afterEach(() => rmSync(folder, { recursive: true, force: true }))

  it('may be missing, and may be broken without stopping the server', () => {
    const file = path.join(folder, 'seeds.json')
    expect(readSeeds(file)).toEqual([])
    expect(said).toEqual([])
    writeFileSync(file, '[{"title": "a"}]')
    expect(readSeeds(file)).toEqual([{ title: 'a' }])
    for (const broken of ['[{', '{"title": "a"}', '']) { said = []; writeFileSync(file, broken); expect(readSeeds(file)).toEqual([]); expect(said.join()).toContain(file) }
  })

  it.skipIf(!existsSync(SEEDS))('holds nothing that we would refuse from anybody else', async () => {
    const items = readSeeds(SEEDS)
    expect(await seed(store, items, CARDS)).toBe(items.length)
    expect(said).toEqual([])
    // Every card that has been painted belongs to one of them.
    for (const card of existsSync(CARDS) ? readdirSync(CARDS).filter((f) => f.endsWith('.jpg')) : []) expect(store.previewSize(path.parse(card).name), card).not.toBeNull()
  })

  it('has the cards beside it that other sites show for a link', async () => {
    const seeds = path.join(folder, 'seeds.json'), id = fixedId('monet Water lilies')
    writeFileSync(seeds, JSON.stringify(await three()))
    mkdirSync(path.join(folder, 'cards'))
    writeFileSync(path.join(folder, 'cards', `${id}.jpg`), jpeg({ w: 1200, h: 630, head: [JFIF, segment(0xfe, 'made with a program')] }))
    const site = await openSite({ folder: path.join(folder, 'data'), seeds }), res = await person(site.app, '10.0.0.1').get(`/og/${id}.jpg`), bytes = Buffer.from(await res.arrayBuffer())
    site.close()
    // Cleaned like everybody's.
    expect([res.status, res.headers.get('content-type'), bytes.length > 1000, bytes.includes('made with')]).toEqual([200, 'image/jpeg', true, false])
    expect(said).toEqual([])
  })

  it('may come without cards, and a broken one is said and left out', async () => {
    expect(await seed(store, await three(), path.join(folder, 'cards'))).toBe(3)
    expect([wall().map((a) => store.previewSize(a.id)), said]).toEqual([[null, null, null], []])
    const again = openStore(':memory:'), broken = `${fixedId('leonardo Flying machine')}.jpg`
    writeFileSync(path.join(folder, broken), jpeg({ w: 1201 }))
    expect(await seed(again, await three(), folder)).toBe(3)
    expect([wall(again).map((a) => again.previewSize(a.id)), said]).toEqual([[null, null, null], [expect.stringContaining(broken)]])
    again.close()
  })

  it('is read when the site opens, and not a second time', async () => {
    const seeds = path.join(folder, 'seeds.json'), data = path.join(folder, 'data')
    writeFileSync(seeds, JSON.stringify(await three()))
    const first = await openSite({ folder: data, seeds }), eve = person(first.app, '10.0.0.1')
    const { items } = await (await eve.get('/api/art')).json() as { items: { id: string }[] }
    expect(items).toHaveLength(3)
    await eve.post(`/api/art/${items[2]!.id}/love`)
    first.close()
    expect(existsSync(path.join(data, 'vaninci.db-wal'))).toBe(false) // closed properly: everything is in the one file
    const second = await openSite({ folder: data, seeds }), again = await (await person(second.app, '10.0.0.1').get('/api/art?sort=loved')).json() as { items: { id: string; loves: number }[] }
    expect(again.items.map((a) => a.loves)).toEqual([1, 0, 0])
    second.close()
  })

  it('does not leave the database open when something else is wrong', async () => {
    await expect(openSite({ folder, adminKey: 'short' })).rejects.toThrow(/16/)
    expect(existsSync(path.join(folder, 'vaninci.db-wal'))).toBe(false)
  })
})

/** Opens the same new folders in every thread, each time from one starting shot. */
const RACE = `
  const { mkdirSync } = require('node:fs'), { workerData: { gate, threads, rounds, folder, server }, parentPort } = require('node:worker_threads')
  Promise.all([import(server + 'store.ts'), import(server + 'secrets.ts')]).then(([{ openStore }, { keptSecret }]) => {
    const here = new Int32Array(gate), said = []
    for (let i = 0; i < rounds; i++) {
      const at = folder + '/' + i
      mkdirSync(at, { recursive: true })
      Atomics.add(here, i, 1); Atomics.notify(here, i)
      for (let n; (n = Atomics.load(here, i)) < threads;) Atomics.wait(here, i, n)
      try { if (i % 4 === 0) openStore(at + '/vaninci.db').close(); said.push(keptSecret(at)) } catch (e) { said.push(String(e)) }
    }
    parentPort.postMessage(said)
  })`

describe('the folder of the gallery', () => {
  let folder: string
  const file = (name = 'vaninci.db') => path.join(folder, name), enter = () => openSite({ folder, seeds: file('none') })
  beforeEach(() => { folder = mkdtempSync(path.join(tmpdir(), 'vaninci-test-')) })
  afterEach(() => { vi.useRealTimers(); rmSync(folder, { recursive: true, force: true }) })

  it('can be opened by several servers at the very same moment, also for the first time', async () => {
    const threads = 3, rounds = 100, gate = new SharedArrayBuffer(4 * rounds), server = path.join(import.meta.dirname, '../server/')
    const found = await Promise.all(Array.from({ length: threads }, () => new Promise<string[]>((done, fail) => { new Worker(RACE, { eval: true, workerData: { gate, threads, rounds, folder, server } }).once('message', done).once('error', fail) })))
    for (let i = 0; i < rounds; i++) {
      expect(found[0]![i]).toMatch(/^[\w-]{43}$/)
      expect(found.map((all) => all[i])).toEqual(Array(threads).fill(found[0]![i]))
    }
    expect(readdirSync(file('1'))).toEqual(['secret'])
  })

  it('gets its secret whole or not at all, and the first one counts', () => {
    vi.mocked(linkSync).mockImplementationOnce((ours, there) => {
      expect(readFileSync(ours, 'utf8')).toHaveLength(43)
      writeFileSync(there, 'x'.repeat(43)) // another server was faster by a hair
      throw Object.assign(new Error('EEXIST: file already exists, link'), { code: 'EEXIST' })
    })
    expect([keptSecret(folder), readdirSync(folder)]).toEqual(['x'.repeat(43), ['secret']])
  })

  it('gets one on a disk that knows no links as well', () => {
    vi.mocked(linkSync).mockImplementationOnce(() => { throw Object.assign(new Error('EPERM: operation not permitted, link'), { code: 'EPERM' }) })
    const kept = keptSecret(folder)
    expect(kept).toMatch(/^[\w-]{43}$/)
    expect([keptSecret(folder), readdirSync(folder), statSync(file('secret')).mode & 0o777]).toEqual([kept, ['secret'], 0o600])
  })

  it('is not taken for a new one when its database was cut to nothing', async () => {
    (await enter()).close()
    truncateSync(file(), 0)
    writeFileSync(file('vaninci.db-wal'), 'the last drawings')
    await expect(enter()).rejects.toThrow(/vaninci\.db.* is empty.*backup.*delete vaninci\.db and secret/)
    // SQLite throws this away as soon as it opens the empty file.
    expect(readFileSync(file('vaninci.db-wal'), 'utf8')).toBe('the last drawings')
    // Without a secret there was never a gallery here.
    rmSync(file('secret'));
    (await enter()).close()
  })

  it('stays open when it cannot forget old addresses right now, and says so', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] })
    const site = await enter(), other = new DatabaseSync(file())
    other.exec('begin immediate')
    try {
      vi.advanceTimersByTime(60 * 60_000)
      expect(said).toEqual([expect.stringMatching(/30 days.*locked/)])
      expect((await person(site.app, '10.0.0.1').get('/api/art')).status).toBe(200)
    } finally { other.close(); site.close() }
  })
})
