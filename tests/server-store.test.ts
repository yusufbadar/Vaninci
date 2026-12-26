import { mkdtempSync, rmSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { isBusy, openStore, type Draft, type Store } from '../server/store.ts'
import { effort } from '../server/testkit.ts'

const stores: Store[] = [], folders: string[] = []
const open = (file = ':memory:') => { const s = openStore(file); stores.push(s); return s }
const folder = () => { const f = mkdtempSync(path.join(tmpdir(), 'vaninci-test-')); folders.push(f); return f }
afterEach(() => { for (const s of stores.splice(0)) s.close(); for (const f of folders.splice(0)) rmSync(f, { recursive: true, force: true }) })

const bytes = (s: string) => Buffer.from(s.padEnd(16, '.'))
const draft = (id: string, over: Partial<Draft> = {}): Draft => ({ id, title: `Title ${id}`, by: '', artist: 'monet', mode: 'giverny', imagination: 0.5, data: 'AAAA', remixOf: null, at: 1000, key: bytes('key ' + id), preview: null, ...over })
const fill = (s: Store, n: number, over: (i: number) => Partial<Draft> = () => ({})) => { for (let i = 0; i < n; i++) s.add(draft(`art${i}`, over(i))) }
let someone = 0
const love = (s: Store, id: string, times = 1) => { for (let i = 0; i < times; i++) s.love(id, bytes(`v${someone}`), bytes(`n${someone++}`), 1000) }
const ids = (s: Store, q: Partial<Parameters<Store['list']>[0]> = {}) => s.list({ sort: 'new', artist: null, cursor: '', limit: 100, ...q })!.items.map((a) => a.id)

/** Every page of a walk, doing something between the pages. */
function walk(s: Store, q: Partial<Parameters<Store['list']>[0]>, between: (page: number) => void = () => {}) {
  const seen: string[] = []
  let cursor = ''
  for (let page = 0; page < 500; page++) {
    const r = s.list({ sort: 'new', artist: null, limit: 5, ...q, cursor })!
    seen.push(...r.items.map((a) => a.id))
    if (!r.next) return seen
    cursor = r.next
    between(page)
  }
  throw new Error('The walk never ends')
}

describe('store', () => {
  it('gives back exactly what the API promises, and nothing private', () => {
    const s = open()
    s.add(draft('first', { title: 'Sun', by: 'Ada', artist: 'picasso', mode: 'cubist', imagination: 0.25, at: 1234 }))
    const art = { id: 'first', title: 'Sun', by: 'Ada', artist: 'picasso', mode: 'cubist', imagination: 0.25, data: 'AAAA', loves: 0, remixOf: null, at: 1234 }
    expect(s.get('first')).toEqual(art)
    expect(s.list({ sort: 'new', artist: null, cursor: '', limit: 5 })).toEqual({ items: [art], next: null })
    expect(s.get('nothing')).toBeNull()
    expect(s.count()).toBe(1)
  })

  it('links a remix to its original while the original can be seen', () => {
    const s = open()
    s.add(draft('original')); s.add(draft('remix', { remixOf: 'original' })); s.add(draft('orphan', { remixOf: 'never-was' }))
    expect(s.get('remix')?.remixOf).toBe('original')
    expect(s.get('orphan')?.remixOf).toBeNull()
    for (const i of [1, 2, 3]) s.report('original', bytes(`v${i}`), bytes(`n${i}`), 'spam', 1)
    expect(s.get('remix')?.remixOf).toBeNull()
    s.add(draft('late', { remixOf: 'original' }))
    s.restore('original')
    expect([s.get('remix')?.remixOf, s.get('late')?.remixOf]).toEqual(['original', null])
    s.discard('original')
    expect(s.get('remix')?.remixOf).toBeNull()
  })

  it('refuses the same id twice and keeps the first', () => {
    const s = open()
    s.add(draft('same', { title: 'one' }))
    expect(() => s.add(draft('same', { title: 'two', key: bytes('another key') }))).toThrow()
    expect(s.get('same')?.title).toBe('one')
  })
})

describe('list', () => {
  it('shows the newest first, or the most loved with the newest first among equals', () => {
    const s = open()
    fill(s, 5)
    love(s, 'art1', 2); love(s, 'art3', 2); love(s, 'art0', 1)
    expect(ids(s)).toEqual(['art4', 'art3', 'art2', 'art1', 'art0'])
    expect(ids(s, { sort: 'loved' })).toEqual(['art3', 'art1', 'art0', 'art4', 'art2'])
  })

  it('filters by artist in both orders', () => {
    const s = open()
    fill(s, 30, (i) => ({ artist: i % 3 ? 'monet' : 'leonardo' }))
    love(s, 'art3', 2); love(s, 'art27', 1); love(s, 'art1', 5)
    const mine = [27, 24, 21, 18, 15, 12, 9, 6, 3, 0].map((i) => `art${i}`)
    expect(walk(s, { artist: 'leonardo', limit: 3 })).toEqual(mine)
    expect(walk(s, { artist: 'leonardo', sort: 'loved', limit: 3 })).toEqual(['art3', 'art27', ...mine.filter((i) => i !== 'art3' && i !== 'art27')])
    expect(ids(s, { artist: 'picasso' })).toEqual([])
  })

  it('ends exactly at the last one, also when the last page is full', () => {
    const s = open()
    fill(s, 10)
    const first = s.list({ sort: 'new', artist: null, cursor: '', limit: 5 })!
    const second = s.list({ sort: 'new', artist: null, cursor: first.next!, limit: 5 })!
    expect([first.items.length, second.items.length, second.next]).toEqual([5, 5, null])
  })

  it('newest: nothing twice and nothing missed while others publish', () => {
    const s = open()
    fill(s, 23)
    let extra = 0
    const seen = walk(s, {}, () => { s.add(draft(`new${extra++}`)); s.add(draft(`new${extra++}`)) })
    expect(seen).toEqual(Array.from({ length: 23 }, (_, i) => `art${22 - i}`))
  })

  it('most loved: a drawing that is loved while someone scrolls is neither skipped nor shown twice', () => {
    const s = open()
    fill(s, 20)
    for (let i = 0; i < 20; i++) love(s, `art${i}`, i % 7)
    const before = ids(s, { sort: 'loved' })
    // Between pages, push drawings from far down the list to the very top, and one from the top higher still.
    const seen = walk(s, { sort: 'loved' }, (page) => { love(s, before[19 - page]!, 30); love(s, before[0]!, 3) })
    expect(seen).toEqual(before)
  })

  it('shows today\'s number of loves, whatever the place in the list', () => {
    const s = open()
    fill(s, 8)
    const first = s.list({ sort: 'loved', artist: null, cursor: '', limit: 4 })!
    love(s, 'art0', 9)
    const second = s.list({ sort: 'loved', artist: null, cursor: first.next!, limit: 4 })!
    expect(second.items.find((a) => a.id === 'art0')?.loves).toBe(9)
  })

  it('holds under a storm of random changes', () => {
    let seed = 7
    const random = (n: number) => { seed = (seed * 48271) % 2147483647; return seed % n }
    for (let round = 0; round < 12; round++) {
      const s = open(), n = 40
      fill(s, n, (i) => ({ artist: i % 2 ? 'monet' : 'picasso' }))
      for (let i = 0; i < 60; i++) love(s, `art${random(n)}`)
      for (const artist of [null, 'monet'] as const) for (const sort of ['new', 'loved'] as const) {
        const before = ids(s, { sort, artist, limit: 1000 }), there = new Set(before), gone = new Set<string>()
        let late = 0
        const seen = walk(s, { sort, artist, limit: 1 + random(6) }, () => {
          for (let k = random(5); k > 0; k--) love(s, `art${random(n)}`)
          if (random(3) === 0) s.add(draft(`late${round}${sort}${artist}${late++}`, { artist: 'monet' }))
          if (random(9) === 0) { const id = `art${random(n)}`; if (s.discard(id)) gone.add(id) }
        })
        expect(new Set(seen).size).toBe(seen.length)
        // What was there at the start and still is comes by once, in the order of the start.
        expect(seen.filter((id) => there.has(id) && !gone.has(id))).toEqual(before.filter((id) => !gone.has(id)))
      }
    }
  })

  it('refuses a cursor it did not make, or one for the other order', () => {
    const s = open()
    fill(s, 9)
    const next = s.list({ sort: 'new', artist: null, cursor: '', limit: 2 })!.next!
    expect(s.list({ sort: 'loved', artist: null, cursor: next, limit: 2 })).toBeNull()
    for (const cursor of ['x', '%%%', 'bmV3', Buffer.from('n.1.2.3.4').toString('base64url'), Buffer.from('n.-1').toString('base64url'), Buffer.from('n.1e9').toString('base64url'), "' or 1=1 --", 'A'.repeat(9000)]) expect(s.list({ sort: 'new', artist: null, cursor, limit: 2 }), cursor).toBeNull()
  })

  it('keeps a page light when the drawings are heavy', () => {
    const s = open()
    fill(s, 24, () => ({ data: 'A'.repeat(90_000) }))
    const first = s.list({ sort: 'new', artist: null, cursor: '', limit: 24 })!
    expect(first.items.length).toBeGreaterThan(0)
    expect(JSON.stringify(first).length).toBeLessThan(700_000)
    expect(walk(s, { limit: 24 })).toHaveLength(24)
    expect(walk(s, { limit: 24, sort: 'loved' })).toHaveLength(24)
  })

  // a comparison of times: on a busy computer one of the two may be interrupted, so it gets another try
  it('finds the most loved without carrying the drawings along', { retry: 2 }, async () => {
    // All as heavy as they get, and all loved since the walk began: every one of them has to be put in order.
    const s = open(), n = 400
    fill(s, n, () => ({ data: 'A'.repeat(90_000) }))
    for (let i = 0; i < n; i++) love(s, `art${i}`)
    async function cost(sort: 'new' | 'loved', cursor: string) {
      let least = Infinity
      for (let i = 0; i < 5; i++) least = Math.min(least, await effort(() => expect(ids(s, { sort, cursor, limit: 24 })).toEqual(['art399', 'art398', 'art397', 'art396', 'art395', 'art394'])))
      return least
    }
    const plain = await cost('new', ''), sorted = await cost('loved', Buffer.from('l.9999.0.0').toString('base64url'))
    expect(sorted / plain).toBeLessThan(5)
  })
})

describe('loves', () => {
  it('count once per visitor', () => {
    const s = open()
    fill(s, 1)
    expect(s.love('art0', bytes('ada'), bytes('home'), 1)).toBe(1)
    expect(s.love('art0', bytes('ada'), bytes('cafe'), 2)).toBe(1)
    expect(s.love('art0', bytes('ben'), bytes('home'), 3)).toBe(2)
    expect(s.love('nothing', bytes('ben'), bytes('home'), 3)).toBeNull()
  })

  it('can be taken back by whoever gave them, and only by them', () => {
    const s = open()
    fill(s, 2)
    s.love('art0', bytes('ada'), bytes('home'), 1); s.love('art0', bytes('ben'), bytes('home'), 2); s.love('art1', bytes('ada'), bytes('home'), 3)
    expect(s.unlove('art0', bytes('eve'))).toBe(2)
    expect(s.unlove('art0', bytes('ada'))).toBe(1)
    expect(s.unlove('art0', bytes('ada'))).toBe(1)
    expect([s.get('art0')?.loves, s.get('art1')?.loves]).toEqual([1, 1])
    // given again, it counts again
    expect(s.love('art0', bytes('ada'), bytes('home'), 4)).toBe(2)
    expect(s.unlove('nothing', bytes('ada'))).toBeNull()
  })

  it('taken back while someone scrolls: nothing is skipped', () => {
    const s = open()
    fill(s, 20)
    for (let i = 0; i < 20; i++) for (let k = 0; k <= i % 7; k++) s.love(`art${i}`, bytes(`fan${k}`), bytes(`net${k}`), 1)
    const before = ids(s, { sort: 'loved' })
    const seen = walk(s, { sort: 'loved' }, (page) => { for (const id of before.slice(page, 20)) s.unlove(id, bytes('fan0')) })
    expect(new Set(seen)).toEqual(new Set(before))
  })

  it('stop at three from one address, per drawing', () => {
    const s = open()
    fill(s, 2)
    for (let i = 0; i < 10; i++) s.love('art0', bytes(`cleared cookies ${i}`.slice(-16)), bytes('home'), i)
    expect(s.get('art0')?.loves).toBe(3)
    expect(s.love('art1', bytes('ada'), bytes('home'), 1)).toBe(1)
    expect(s.love('art0', bytes('ben'), bytes('cafe'), 1)).toBe(4)
  })
})

describe('reports', () => {
  const hide = (s: Store, id: string, who = 'v') => { for (const i of [1, 2, 3]) s.report(id, bytes(who + i), bytes(who + i), 'spam', i) }

  it('hide a drawing after three visitors from three addresses, everywhere', () => {
    const s = open()
    fill(s, 3); s.add(draft('pic', { preview: { bytes: Buffer.from('jpeg'), width: 10, height: 8 } }))
    expect(s.report('pic', bytes('a'), bytes('a'), 'spam', 1)).toBe(true)
    s.report('pic', bytes('b'), bytes('b'), 'hate', 1)
    expect(s.get('pic')).not.toBeNull()
    expect([s.previewSize('pic'), Buffer.from(s.preview('pic')!.bytes).toString()]).toEqual([{ width: 10, height: 8 }, 'jpeg'])
    s.report('pic', bytes('c'), bytes('c'), 'other', 1)
    expect([s.get('pic'), s.preview('pic'), s.previewSize('pic'), s.love('pic', bytes('d'), bytes('d'), 1), s.report('pic', bytes('d'), bytes('d'), 'spam', 1)]).toEqual([null, null, null, null, false])
    for (const sort of ['new', 'loved'] as const) for (const artist of [null, 'monet'] as const) expect(ids(s, { sort, artist })).toEqual(['art2', 'art1', 'art0'])
  })

  it('do not add up from one visitor or from one address', () => {
    const s = open()
    fill(s, 2)
    for (let i = 0; i < 9; i++) { s.report('art0', bytes('same'), bytes(`n${i}`), 'spam', i); s.report('art1', bytes(`v${i}`), bytes('same'), 'spam', i) }
    expect(ids(s)).toEqual(['art1', 'art0'])
  })

  it('can be looked at, answered and never used twice by the same people', () => {
    const s = open()
    fill(s, 3)
    hide(s, 'art1'); s.report('art0', bytes('x'), bytes('x'), 'hate', 50)
    const list = s.reports()!.items
    expect(list.map((r) => [r.id, r.hidden, r.reports.length])).toEqual([['art1', true, 3], ['art0', false, 1]])
    expect(list[1]!.reports).toEqual([{ reason: 'hate', at: 50 }])
    expect(JSON.stringify(list)).not.toMatch(/"(visitor|net|key|seq)"/)
    expect(s.restore('art1')).toBe(true)
    expect(s.reports()!.items.map((r) => r.id)).toEqual(['art0'])
    hide(s, 'art1')
    expect([s.get('art1') !== null, s.reports()!.items.map((r) => r.id)]).toEqual([true, ['art0']])
    expect([s.discard('art1'), s.discard('art1'), s.restore('art1')]).toEqual([true, false, false])
  })

  it('cannot take down again what we have looked at and left up, but we hear of them', () => {
    const s = open()
    fill(s, 2)
    hide(s, 'art0'); s.restore('art0')
    for (const others of ['w', 'x', 'y']) hide(s, 'art0', others)
    expect(s.get('art0')).not.toBeNull()
    expect(s.reports()!.items.map((r) => [r.id, r.hidden, r.cleared, r.reports.length])).toEqual([['art0', false, true, 9]])
    hide(s, 'art1')
    expect(s.get('art1')).toBeNull()
  })

  // Otherwise somebody who keeps clearing cookies fills the list, and what others say gets lost in it.
  it('are kept once per address and drawing until we have looked', () => {
    const s = open(), said = () => s.reports()!.items.map((r) => r.reports)
    fill(s, 1)
    for (let i = 0; i < 9; i++) expect(s.report('art0', bytes(`v${i}`), bytes('home'), 'spam', i)).toBe(true)
    expect(said()).toEqual([[{ reason: 'spam', at: 0 }]])
    s.restore('art0'); s.report('art0', bytes('v99'), bytes('home'), 'hate', 100)
    expect(said()).toEqual([[{ reason: 'hate', at: 100 }]])
  })

  it('come page by page, the hidden ones first, and none falls off the end', () => {
    const s = open()
    fill(s, 130, (i) => (i === 40 ? { data: 'A'.repeat(90_000) } : {}))
    for (let i = 0; i < 130; i++) s.report(`art${i}`, bytes('x'), bytes('x'), 'spam', 1000 - i)
    for (const id of ['art7', 'art99']) hide(s, id)
    const seen: string[] = []
    let next: string | null = '', pages = 0
    while (next !== null && pages < 9) {
      const page: NonNullable<ReturnType<Store['reports']>> = s.reports(next)!
      seen.push(...page.items.map((r) => r.id))
      next = page.next
      if (++pages === 1) s.restore('art7') // answered while we read on
    }
    expect(seen).toEqual(['art7', 'art99', ...Array.from({ length: 130 }, (_, i) => `art${i}`).filter((id) => id !== 'art7' && id !== 'art99')])
    expect(pages).toBe(3)
    for (const cursor of ['x', Buffer.from('n.3').toString('base64url'), Buffer.from('r.1.2').toString('base64url')]) expect(s.reports(cursor)).toBeNull()
  })
})

describe('taking a drawing back', () => {
  it('needs the right key', () => {
    const s = open()
    fill(s, 2)
    s.add(draft('ours', { key: null }))
    expect(s.remove('art0', bytes('key art1'))).toBe('wrong')
    expect(s.remove('ours', bytes(''))).toBe('wrong')
    expect(s.remove('nothing', bytes('key art0'))).toBe('unknown')
    expect(s.remove('art0', bytes('key art0'))).toBe('done')
    expect(ids(s)).toEqual(['ours', 'art1'])
  })

  it('works on a hidden one too, but tells nobody else that it exists', () => {
    const s = open()
    fill(s, 1)
    for (const i of [1, 2, 3]) s.report('art0', bytes(`v${i}`), bytes(`n${i}`), 'spam', 1)
    expect(s.remove('art0', bytes('guess'))).toBe('unknown')
    expect(s.remove('art0', bytes('key art0'))).toBe('done')
  })

  it('leaves nothing behind', () => {
    const file = path.join(folder(), 'a.db'), s = open(file)
    s.add(draft('pic', { preview: { bytes: Buffer.from('jpeg'), width: 10, height: 8 } }))
    love(s, 'pic', 2); s.report('pic', bytes('a'), bytes('a'), 'spam', 1)
    s.remove('pic', bytes('key pic'))
    const db = new DatabaseSync(file)
    for (const t of ['art', 'preview', 'love', 'report']) expect(db.prepare(`select count(*) as n from ${t}`).get()?.n, t).toBe(0)
    db.close()
  })
})

describe('the file', () => {
  it('keeps everything between runs, in WAL mode', () => {
    const file = path.join(folder(), 'deep', 'er', 'a.db')
    const s = open(file)
    fill(s, 3); love(s, 'art0', 2)
    s.close(); stores.pop()
    const again = open(file)
    expect(ids(again, { sort: 'loved' })).toEqual(['art0', 'art2', 'art1'])
    const db = new DatabaseSync(file)
    expect([db.prepare('pragma journal_mode').get()?.journal_mode, db.prepare('pragma user_version').get()?.user_version]).toEqual(['wal', 3])
    db.close()
  })

  it('brings a file of the first version up to date and keeps what hangs there', () => {
    const file = path.join(folder(), 'wall.db'), s = openStore(file)
    s.add(draft('old'))
    s.add(draft('ours', { key: null }))
    s.add(draft('ours2', { key: null }))
    s.close()
    const db = new DatabaseSync(file)
    db.exec('drop index art_key; alter table art drop column cleared; pragma user_version = 1')
    db.close()
    const later = open(file)
    expect(ids(later)).toEqual(['ours2', 'ours', 'old'])
    expect(later.add(draft('new', { key: bytes('key old') }))).toEqual({ id: 'old' })
    expect(later.remove('old', bytes('key old'))).toBe('done')
  })

  it('waits for somebody else who is writing, but not for long, and looking goes on', () => {
    const file = path.join(folder(), 'a.db'), s = open(file), other = new DatabaseSync(file), waits: number[] = []
    fill(s, 1)
    other.exec('begin immediate')
    expect(ids(s)).toEqual(['art0'])
    for (const write of [() => s.add(draft('art1')), () => s.discard('art0')]) {
      const t = performance.now()
      try { write() } catch (e) { expect(isBusy(e)).toBe(true); waits.push(performance.now() - t) }
    }
    // The clock on the wall, because this is about waiting. Of two the shorter, because the computer may be busy.
    expect([waits.length, Math.min(...waits) > 100, Math.min(...waits) < 2000]).toEqual([2, true, true])
    other.exec('commit'); other.close()
    expect(s.add(draft('art1'))).toEqual({ id: 'art1' })
  })

  it('will not touch a file from a newer version', () => {
    const file = path.join(folder(), 'a.db')
    const db = new DatabaseSync(file)
    db.exec('pragma user_version = 99')
    db.close()
    expect(() => openStore(file)).toThrow(/newer/)
  })

  it('forgets where loves and reports came from, but still counts each visitor once', () => {
    const file = path.join(folder(), 'a.db'), s = open(file)
    fill(s, 1)
    s.love('art0', bytes('ada'), bytes('home'), 100); s.love('art0', bytes('ben'), bytes('cafe'), 900)
    s.report('art0', bytes('ada'), bytes('home'), 'spam', 100)
    s.forget(500)
    const db = new DatabaseSync(file)
    expect(db.prepare('select net from love order by seq').all().map((r) => r.net && Buffer.from(r.net as Uint8Array).toString())).toEqual([null, 'cafe............'])
    expect(db.prepare('select count(net) as n from report').get()?.n).toBe(0)
    db.close()
    expect(s.love('art0', bytes('ada'), bytes('home'), 1000)).toBe(2)
  })

  it('changes its version with every change, its own or another program\'s', () => {
    const file = path.join(folder(), 'a.db'), s = open(file)
    const seen = [s.version()]
    const step = (f: () => void) => { f(); seen.push(s.version()) }
    step(() => fill(s, 2)); step(() => love(s, 'art0')); step(() => hideAll(s)); step(() => s.restore('art0')); step(() => s.remove('art1', bytes('key art1')))
    step(() => { const db = new DatabaseSync(file); db.exec("update art set title = 'by hand'"); db.close() })
    expect(new Set(seen).size).toBe(seen.length)
    expect(s.version()).toBe(seen.at(-1))
  })
  const hideAll = (s: Store) => { for (const i of [1, 2, 3]) s.report('art0', bytes(`v${i}`), bytes(`n${i}`), 'spam', 1) }
})

describe('a full disk', () => {
  it('loses nothing, and the error names the reason', () => {
    // SQLite may not grow past 30 pages here, which is what a full disk looks like to it.
    const exec = DatabaseSync.prototype.exec
    const spy = vi.spyOn(DatabaseSync.prototype, 'exec').mockImplementation(function (this: DatabaseSync, sql) { exec.call(this, sql); if (sql.includes('journal_mode')) exec.call(this, 'pragma max_page_count = 30') })
    const s = openStore(':memory:')
    spy.mockRestore()
    const add = (id: string, size: number) => s.add({ id, title: id, by: '', artist: 'monet', mode: 'giverny', imagination: 0, data: 'x'.repeat(size), remixOf: null, at: 1, key: bytes(id), preview: null })
    add('first', 20_000)
    expect(() => { for (let i = 0; i < 9; i++) add('more' + i, 20_000) }).toThrow(/full/)
    const kept = s.count()
    expect(s.get('first')?.data).toHaveLength(20_000)
    expect(s.love('first', new Uint8Array([1]), new Uint8Array([2]), 1)).toBe(1)
    expect(s.discard('first')).toBe(true)
    add('later', 20_000) // there is room again
    expect(s.count()).toBe(kept)
    s.close()
  })
})
