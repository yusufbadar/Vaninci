import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createApp } from '../server/app.ts'
import { type Ask, hang, save } from '../server/backup.ts'
import { openStorage } from '../server/cloudflare/database.ts'
import { storage } from '../server/cloudflare/testkit.ts'
import { hashKey } from '../server/keys.ts'
import { openStore, type Store } from '../server/store.ts'
import { base64, doodle, HOME, jpeg, person } from '../server/testkit.ts'
import { openWall, type Wall } from '../server/wall.ts'

const adminKey = 'a long enough admin key', none = async () => {}
let store: Store, other: Store
beforeEach(() => { store = openStore(':memory:'); other = { file: ':memory:', ...openWall(openStorage(storage()).database) } })
afterEach(() => { store.close(); other.close(); vi.restoreAllMocks() })
const open = (at: Store, now = () => 5000) => createApp({ store: at, secret: 's', now, adminKey })
const door = (app: ReturnType<typeof open>): Ask => (path, init) => app.request(HOME + path, init, { incoming: { socket: { remoteAddress: '10.0.0.99' } } })
const all = (wall: Wall) => { const items = []; for (let after: number | null = 0; after !== null;) { const page = wall.copy(after); items.push(...page.items.map(({ key, preview, ...a }) => ({ ...a, key: key && Buffer.from(key).toString('hex'), preview: preview && { ...preview, bytes: Buffer.from(preview.bytes).toString('hex') } }))); after = page.next } return items }
const gather = async (from: AsyncIterable<string>) => { const all: string[] = []; for await (const line of from) all.push(line); return all }
const lines = (at: Store) => gather(save(door(open(at)), adminKey, none))

describe('a copy of the gallery', () => {
  it('hangs again somewhere else just as it was, from a file to Cloudflare and back', async () => {
    const app = open(store), ada = person(app, '10.0.0.1')
    store.add({ id: 'ours-one', title: 'Ours', by: 'Vaninci', artist: 'monet', mode: 'giverny', imagination: 0.5, data: await doodle(), remixOf: null, at: 1, key: null, preview: null })
    const made: { id: string; key: string }[] = []
    for (let i = 0; i < 23; i++) made.push(await ada.publish({ title: `No ${i} "<b>"`, preview: i % 2 ? base64(jpeg({ w: 80 + i })) : undefined, remixOf: made[0]?.id }))
    for (const i of [1, 2, 3]) { await person(app, `10.0.1.${i}`).post(`/api/art/${made[4]!.id}/report`, { reason: 'spam' }); await person(app, `10.0.1.${i}`).post(`/api/art/${made[7]!.id}/love`) }
    store.restore(made[5]!.id)
    const copy = await lines(store), before = all(store)
    expect(copy).toHaveLength(24)
    expect(await hang(door(open(other)), adminKey, copy, () => {}, none)).toEqual({ hung: 24, there: 0, refused: 0 })
    expect(all(other)).toEqual(before)
    expect([before.filter((a) => a.hidden).length, before.filter((a) => a.cleared).length, before.find((a) => a.id === made[7]!.id)!.loves]).toEqual([1, 1, 3])
    // Whoever published it can still take it back, with the key they have.
    expect((await person(open(other), '10.0.0.2').send('DELETE', '/api/art/' + made[3]!.id, undefined, { 'x-key': made[3]!.key })).status).toBe(200)
    const back = openStore(':memory:')
    expect(await hang(door(open(back)), adminKey, await lines(other), () => {}, none)).toEqual({ hung: 23, there: 0, refused: 0 })
    expect(all(back)).toEqual(before.filter((a) => a.id !== made[3]!.id))
    back.close()
  })

  it('can be hung twice, also over a break, and leaves alone what hangs there', async () => {
    const ada = person(open(store), '10.0.0.1')
    for (let i = 0; i < 5; i++) await ada.publish({ title: `No ${i}` })
    const copy = await lines(store)
    await hang(door(open(other)), adminKey, copy.slice(0, 2), () => {}, none)
    expect(await hang(door(open(other)), adminKey, [...copy, ''], () => {}, none)).toEqual({ hung: 3, there: 2, refused: 0 })
    expect(all(other)).toEqual(all(store))
  })

  it('gives our own drawings, which hang in every new gallery, their loves back', async () => {
    const ours = { id: 'ours-one', title: 'Ours', by: 'Vaninci', artist: 'monet' as const, mode: 'giverny', imagination: 0.5, data: await doodle(), remixOf: null, key: null, preview: null }
    store.add({ ...ours, at: 1 }); other.add({ ...ours, at: 99 })
    const love = (at: Store, who: string) => person(open(at), who).post('/api/art/ours-one/love')
    await love(store, '10.0.0.1'); await love(store, '10.0.0.2')
    const copy = await lines(store)
    for (const _ of [1, 2]) expect(await hang(door(open(other)), adminKey, copy, () => {}, none)).toEqual({ hung: 0, there: 1, refused: 0 })
    expect(all(other)).toEqual(all(store))
    // But not once somebody has loved them here.
    await love(other, '10.0.0.3')
    await hang(door(open(other)), adminKey, copy, () => {}, none)
    expect(all(other)[0]!.loves).toBe(3)
  })

  it('says nothing about visitors: no mark of who loved or reported, and not the secret', async () => {
    const app = open(store), { id, key } = await person(app, '10.0.0.1').publish()
    await person(app, '10.0.0.2').post(`/api/art/${id}/love`); await person(app, '10.0.0.2').post(`/api/art/${id}/report`, { reason: 'spam' })
    const [line] = await lines(store)
    expect(Object.keys(JSON.parse(line!)).sort()).toEqual(['artist', 'at', 'by', 'cleared', 'data', 'hidden', 'id', 'imagination', 'key', 'loves', 'mode', 'preview', 'remixOf', 'title'])
    expect([JSON.parse(line!).key, line!.includes(key)]).toEqual([hashKey(key).toString('base64url'), false])
  })

  it('is for whoever has the admin key', async () => {
    for (const [app, key] of [[open(store), 'another key of some length'], [createApp({ store, secret: 's' }), adminKey]] as const) {
      await expect(gather(save(door(app), key, none))).rejects.toThrow(/40[34]/)
      await expect(hang(door(app), key, ['{}'], () => {}, none)).rejects.toThrow(/40[34]/)
    }
  })

  it('is checked like any drawing on the way back, and only our own are signed as ours', async () => {
    const told: string[] = [], good = { id: 'a-good-one', title: 'Fine', by: 'Ada', artist: 'monet', mode: 'giverny', imagination: 0.5, data: await doodle(), loves: 2, remixOf: null, at: 7, hidden: false, cleared: false, key: hashKey('k').toString('base64url'), preview: null }
    const bad = [{ title: 'see spam.com' }, { data: 'AAAA' }, { mode: 'x' }, { by: 'Vaninci' }, { id: '../x' }, { id: undefined }, { loves: -1 }, { loves: '9' }, { at: 1.5 }, { key: 'short' }, { key: undefined }, { preview: 'aGVsbG8=' }]
    const done = await hang(door(open(store)), adminKey, [...bad.map((b) => JSON.stringify({ ...good, ...b })), 'not a drawing', JSON.stringify(good), JSON.stringify({ ...good, id: 'ours', by: 'Vaninci', key: null })], (line) => told.push(line), none)
    expect(done).toEqual({ hung: 2, there: 0, refused: bad.length + 1 })
    expect(told[0]).toMatch(/Left out "see spam.com": 400\. .*link/)
    expect(all(store).map((a) => [a.id, a.by, a.loves])).toEqual([['a-good-one', 'Ada', 2], ['ours', 'Vaninci', 2]])
  })

  it('does not hang a second drawing under a key that is taken', async () => {
    const { id } = await person(open(store), '10.0.0.1').publish(), [line] = await lines(store)
    expect(await hang(door(open(store)), adminKey, [JSON.stringify({ ...JSON.parse(line!), id: 'another' })], () => {}, none)).toEqual({ hung: 0, there: 1, refused: 0 })
    expect(all(store).map((a) => a.id)).toEqual([id])
  })

  it('waits when the gallery asks for patience', async () => {
    let clock = 5000
    const waits: number[] = [], pause = async (ms: number) => { waits.push(ms); clock += ms }, app = open(store, () => clock), line = JSON.stringify({ id: 'none' })
    for (let i = 0; i < 300; i++) await door(app)('/api/admin/copy', { headers: { 'x-key': adminKey } })
    expect(await gather(save(door(app), adminKey, pause))).toEqual([])
    expect(waits).toEqual([1000])
    await expect(hang(async () => new Response('{}', { status: 503 }), adminKey, [line], () => {}, pause)).rejects.toThrow(/503/)
    expect(waits).toHaveLength(5)
  })
})
