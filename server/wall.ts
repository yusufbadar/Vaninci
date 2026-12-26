/**
 * The wall, in one SQLite database. Strokes and numbers only: who loved or reported something is kept as
 * a keyed hash made by the app, never as an address, and a delete key only as its hash.
 */
import { timingSafeEqual } from 'node:crypto'
import type { ArtistId } from '../src/engine/types.ts'

export type Value = string | number | Uint8Array | null
export interface Statement { get(...values: Value[]): object | undefined; all(...values: Value[]): object[]; run(...values: Value[]): void }
/**
 * What the wall needs of a database. store.ts makes one of a file, cloudflare/database.ts one of what Cloudflare offers. The
 * second promises less than SQLite can do, so the SQL below keeps to that: parameters without names, no count of the rows
 * that a change touched, and nobody but us to take down what belongs to a drawing.
 */
export interface Database {
  prepare(sql: string): Statement
  /** All of it or none of it. */
  together<T>(work: () => T): T
  /** Bytes in use. */
  size(): number
  /** Another value after every change, whoever made it. */
  version(): string
  close(): void
}

interface Preview { bytes: Uint8Array; width: number; height: number }
/** What the API gives out. */
export interface Art { id: string; title: string; by: string; artist: ArtistId; mode: string; imagination: number; data: string; loves: number; remixOf: string | null; at: number }
/** What goes in. `key` is the SHA-256 of the publisher's delete key; our own drawings have none. */
export type Draft = Omit<Art, 'loves'> & { key: Uint8Array | null; preview: Preview | null }
export type Sort = 'new' | 'loved'
export interface Query { sort: Sort; artist: ArtistId | null; cursor: string; limit: number }
/** `cleared`: we have looked at it before and left it up. */
export type Reported = Art & { hidden: boolean; cleared: boolean; reports: { reason: string; at: number }[] }
/** A drawing with all that belongs to it but who loved or reported it: enough to hang it again somewhere else. */
export type Kept = Art & { hidden: boolean; cleared: boolean; key: Uint8Array | null; preview: Preview | null }
export type Wall = ReturnType<typeof openWall>

/** Loves one address can give one drawing: a family, not a visitor who keeps clearing cookies. */
const LOVES_PER_ADDRESS = 3
/** For so long (in ms) the same key means the same drawing, sent again because our answer got lost. */
const AGAIN = 60 * 60_000
/** Reports from this many visitors, each from another address, take a drawing down. */
const REPORTS_TO_HIDE = 3
/** Characters of drawing data in one page of the list. A page of giants gets shorter, not slower. */
const PAGE_WEIGHT = 600_000
/** Reported drawings in one page of the review desk. */
const REPORTED = 50
/** How many loves back a walk through the most loved can remember its starting point. */
const MEMORY = 4_000
/** Drawings in one page of a copy of everything. With their pictures these are up to 3 MB. */
const COPIED = 10
/** After so long (in ms) nobody can tell any more which address a love or a report came from. */
export const TRACES = 30 * 24 * 60 * 60_000

/** One entry per version of the database. Append only; a database is brought up to date when it is opened. */
export const STEPS = [`
  create table art (
    seq integer primary key autoincrement, -- place on the wall; never used twice
    id text not null unique,
    title text not null, author text not null, artist text not null, mode text not null, imagination real not null,
    loves integer not null default 0, hidden integer not null default 0,
    remix_of text, at integer not null, key blob,
    data text not null -- last, because it is long
  ) strict;
  create index art_artist on art (artist) where hidden = 0; -- each index ends in seq by itself
  create index art_loved on art (loves) where hidden = 0;
  create index art_artist_loved on art (artist, loves) where hidden = 0;
  create table preview (
    art integer primary key references art on delete cascade,
    width integer not null, height integer not null, bytes blob not null
  ) strict;
  create table love (
    seq integer primary key autoincrement,
    art integer not null references art on delete cascade,
    visitor blob not null, net blob, at integer not null,
    unique (art, visitor)
  ) strict;
  create index love_net on love (art, net) where net is not null;
  create index love_at on love (at) where net is not null;
  create table report (
    art integer not null references art on delete cascade,
    visitor blob not null, net blob, reason text not null, at integer not null,
    open integer not null default 1, -- 0 once we have looked at it
    primary key (art, visitor)
  ) strict, without rowid;
  create index report_at on report (at) where net is not null;
`, `
  create unique index art_key on art (key) where key is not null;
`, `
  alter table art add column cleared integer not null default 0; -- 1 once we have looked at it and left it up
`]

const columns = (remixOf: string) => `a.id, a.title, a.author as "by", a.artist, a.mode, a.imagination, a.data, a.loves, ${remixOf} as remixOf, a.at`
const COLUMNS = columns('(select o.id from art o where o.id = a.remix_of and o.hidden = 0)')

/*
 * A page is found in two steps: first the places of its drawings, then the drawings themselves, one by one.
 * In one step the database would carry all their data along while it puts them in order.
 */
const newest = (mine: string) => `select a.seq, 0 as was from art a where a.hidden = 0 ${mine} and a.seq < ? order by a.seq desc limit ?`

/**
 * Loves arrive while people scroll. If a drawing jumped up past the reader's place they would never see it, so a
 * walk keeps the order of the moment it began: loves given since then (`moved`) are counted out again.
 * `not indexed` and `cross join` hold the planner to the short way round: from those few loves to their drawings.
 */
const mostLoved = (mine: string) => `
  with moved (art, n) as (select art, count(*) from love not indexed where seq > ? group by art)
  select * from (select a.seq, a.loves as was from art a
    where a.hidden = 0 ${mine} and (a.loves, a.seq) < (?, ?) and a.seq not in (select art from moved)
    order by a.loves desc, a.seq desc limit ?)
  union all
  select * from (select a.seq, a.loves - m.n as was from moved m cross join art a on a.seq = m.art
    where a.hidden = 0 ${mine} and (a.loves - m.n, a.seq) < (?, ?)
    order by was desc, a.seq desc limit ?)
  order by was desc, seq desc limit ?`

/** A place on the wall, and in the order of the most loved with the loves it had when the walk began. */
interface Place { seq: number; was: number; since: number }
type Spot = { seq: number; was: number }

const writeCursor = (letter: string, ...place: number[]) => Buffer.from([letter, ...place].join('.')).toString('base64url')
/** The `count` numbers in a cursor, or null when it is not one of ours. An empty one is the very start: larger than anything. */
function readCursor(letter: string, count: number, text: string): number[] | null {
  if (!text) return Array<number>(count).fill(Number.MAX_SAFE_INTEGER)
  const [first, ...place] = text.length < 99 ? Buffer.from(text, 'base64url').toString('latin1').split('.') : []
  return first === letter && place.length === count && place.every((n) => /^\d{1,15}$/.test(n)) ? place.map(Number) : null
}

/** True when another program was writing to the database and did not finish while we waited. */
export const isBusy = (e: unknown) => (((e as { errcode?: number } | null)?.errcode ?? 0) & 255) === 5

export function openWall(db: Database) {
  const sql = (text: string) => db.prepare(text), { together } = db
  const lists = { new: { all: sql(newest('')), one: sql(newest('and a.artist = ?')) }, loved: { all: sql(mostLoved('')), one: sql(mostLoved('and a.artist = ?')) } }
  const one = sql(`select ${COLUMNS} from art a where a.id = ? and a.hidden = 0`), bySeq = sql(`select ${COLUMNS} from art a where a.seq = ?`)
  const lastArt = sql('select coalesce(max(seq), 0) as n from art'), mostLoves = sql('select coalesce(max(loves), 0) as n from art where hidden = 0')
  const picture = (columns: string) => sql(`select ${columns} from preview p join art a on a.seq = p.art where a.id = ? and a.hidden = 0`)
  const pictureBytes = picture('p.bytes'), pictureSize = picture('p.width, p.height')
  const anyPicture = sql('select p.bytes from preview p join art a on a.seq = p.art where a.id = ?')
  const total = sql('select count(*) as n from art'), any = sql('select 1 as n from art limit 1')
  const insert = sql(`insert into art (id, title, author, artist, mode, imagination, remix_of, at, key, data)
    values (?, ?, ?, ?, ?, ?, (select id from art where id = ? and hidden = 0), ?, ?, ?)`)
  const byKey = sql('select seq, id, at, data from art where key = ?')
  // What people have loved or reported stays what it was when they did.
  const untouched = sql('select 1 as n from art where seq = ? and loves = 0 and cleared = 0 and not exists (select 1 from report where art = ?)')
  const rewrite = sql('update art set title = ?, author = ?, artist = ?, mode = ?, imagination = ?, remix_of = (select id from art where id = ? and hidden = 0) where seq = ?')
  const insertPicture = sql('insert into preview (art, width, height, bytes) values (?, ?, ?, ?)')
  const open = sql('select seq, loves, cleared from art where id = ? and hidden = 0')
  const lastLove = sql('select coalesce(max(seq), 0) as n from love')
  const lovesFrom = sql('select count(*) as n from love where art = ? and net = ?')
  const loved = sql('select 1 as n from love where art = ? and visitor = ?')
  const insertLove = sql('insert into love (art, visitor, net, at) values (?, ?, ?, ?)'), dropLove = sql('delete from love where art = ? and visitor = ?')
  const countLove = sql('update art set loves = loves + ? where seq = ?')
  // One open report from each address, or a single visitor who keeps clearing cookies could bury what others say.
  const said = sql('select 1 as n from report where art = ? and (visitor = ? or (net = ? and open = 1)) limit 1')
  const insertReport = sql('insert into report (art, visitor, net, reason, at) values (?, ?, ?, ?, ?)')
  const reporters = sql('select count(distinct net) as n from report where art = ? and open = 1')
  const hide = sql('update art set hidden = 1 where seq = ?'), clear = sql('update art set hidden = 0, cleared = 1 where seq = ?')
  const closeReports = sql('update report set open = 0 where art = ?')
  const reported = sql(`
    with r (art, last) as (select art, max(at) from report where open = 1 group by art)
    select a.seq, a.hidden, a.cleared, r.last from r cross join art a on a.seq = r.art
    where (a.hidden, r.last, a.seq) < (?, ?, ?) order by a.hidden desc, r.last desc, a.seq desc limit ?`)
  const reasons = sql('select reason, at from report where art = ? and open = 1 order by at')
  const lock = sql('select seq, key, hidden from art where id = ?')
  const drops = ['delete from preview where art = ?', 'delete from love where art = ?', 'delete from report where art = ?', 'delete from art where seq = ?'].map(sql), [dropPicture] = drops
  const forgetLoves = sql('update love set net = null where net is not null and at < ?')
  const forgetReports = sql('update report set net = null where net is not null and at < ?')
  const copied = sql(`select ${columns('a.remix_of')}, a.seq, a.hidden, a.cleared, a.key, p.width, p.height, p.bytes
    from art a left join preview p on p.art = a.seq where a.seq > ? order by a.seq limit ?`)
  const insertCopy = sql(`insert into art (id, title, author, artist, mode, imagination, remix_of, at, key, data, loves, hidden, cleared)
    values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
  const catchUp = sql('update art set at = ?, loves = ?, hidden = ?, cleared = ? where seq = ?')

  const number = (s: Statement, ...values: Value[]) => (s.get(...values) as { n: number }).n
  const visible = (id: string) => open.get(id) as { seq: number; loves: number; cleared: number } | undefined
  const known = (id: string) => lock.get(id) as { seq: number; key: Uint8Array | null; hidden: number } | undefined
  const hang = (seq: number, p: Preview | null) => { if (p) insertPicture.run(seq, p.width, p.height, p.bytes) }
  const takeDown = (seq: number) => { for (const drop of drops) drop.run(seq) }

  /** The first of these places that make a page: `limit` at most, and fewer when their drawings are heavy. */
  function pageOf<T extends { seq: number }>(spots: T[], limit: number): { spot: T; art: Art }[] {
    const here: { spot: T; art: Art }[] = []
    let weight = 0
    for (const spot of spots.slice(0, limit)) {
      const art = bySeq.get(spot.seq) as Art
      if ((weight += art.data.length) > PAGE_WEIGHT && here.length) break
      here.push({ spot, art })
    }
    return here
  }

  /**
   * Where a page of the list begins, or null for a cursor that is not one of ours. A place beyond the newest or the most
   * loved is the very start, so that made-up numbers do not each ask for a page of their own.
   */
  function begin(sort: Sort, cursor: string): Place | null {
    const from = readCursor(sort[0]!, sort === 'new' ? 1 : 3, cursor)
    if (!from) return null
    const [seq = 0, was = 0, since = 0] = from, end = number(lastArt) + 1
    if (sort === 'new') return { seq: Math.min(seq, end), was, since }
    const latest = number(lastLove), top = number(mostLoves) + 1
    return { seq: was < top ? Math.min(seq, end) : end, was: Math.min(was, top), since: Math.min(latest, Math.max(since, latest - MEMORY)) }
  }
  const spell = (sort: Sort, { seq, was, since }: Place) => (sort === 'new' ? writeCursor('n', seq) : writeCursor('l', seq, was, since))

  return {
    version: () => db.version(),
    count: () => number(total),
    /** Throws when the gallery cannot be read. Takes as long for a million drawings as for one. */
    ping: () => { any.get() },

    /** The same cursor for every spelling of the same place, or null when it is not one of ours. */
    place(sort: Sort, cursor: string): string | null { const from = begin(sort, cursor); return from && spell(sort, from) },
    /** One page, or null when the cursor is not one of ours. */
    list({ sort, artist, cursor, limit }: Query): { items: Art[]; next: string | null } | null {
      const from = begin(sort, cursor)
      if (!from) return null
      const { seq, was, since } = from, mine = artist ? [artist] : [], most = limit + 1, half = [...mine, was, seq, most]
      const spots = lists[sort][artist ? 'one' : 'all'].all(...(sort === 'new' ? [...mine, seq, most] : [since, ...half, ...half, most])) as Spot[]
      const here = pageOf(spots, limit), last = here.at(-1)
      return { items: here.map(({ art }) => art), next: last && here.length < spots.length ? spell(sort, { ...last.spot, since }) : null }
    },
    get: (id: string) => (one.get(id) as Art | undefined) ?? null,
    preview: (id: string) => (pictureBytes.get(id) as { bytes: Uint8Array<ArrayBuffer> } | undefined) ?? null,
    /** For the review desk: the picture of a hidden drawing too. */
    reviewPicture: (id: string) => (anyPicture.get(id) as { bytes: Uint8Array<ArrayBuffer> } | undefined) ?? null,
    previewSize: (id: string) => (pictureSize.get(id) as { width: number; height: number } | undefined) ?? null,

    /**
     * Hangs a drawing, unless the database holds more than `room` bytes by now. The same drawing under the same key was sent
     * again and hangs already: it gets the words and the picture it came with this time. "taken" when the key belongs to
     * another drawing, or to one from too long ago.
     */
    add: (d: Draft, room = Infinity): { id: string } | 'taken' | 'full' => together(() => {
      const old = d.key && byKey.get(d.key) as { seq: number; id: string; at: number; data: string } | undefined
      if (old) {
        if (old.data !== d.data || d.at - old.at > AGAIN) return 'taken'
        if (untouched.get(old.seq, old.seq)) { rewrite.run(d.title, d.by, d.artist, d.mode, d.imagination, d.remixOf, old.seq); dropPicture!.run(old.seq); hang(old.seq, d.preview) }
        return { id: old.id }
      }
      if (db.size() > room) return 'full'
      insert.run(d.id, d.title, d.by, d.artist, d.mode, d.imagination, d.remixOf, d.at, d.key, d.data)
      hang(known(d.id)!.seq, d.preview)
      return { id: d.id }
    }),

    /** The number of loves now, or null when there is no such drawing. */
    love: (id: string, visitor: Uint8Array, net: Uint8Array, at: number) => together(() => {
      const art = visible(id)
      if (!art) return null
      if (loved.get(art.seq, visitor) || number(lovesFrom, art.seq, net) >= LOVES_PER_ADDRESS) return art.loves
      insertLove.run(art.seq, visitor, net, at)
      countLove.run(1, art.seq)
      return art.loves + 1
    }),
    /** Takes a visitor's love back, and forgets it was ever there. */
    unlove: (id: string, visitor: Uint8Array) => together(() => {
      const art = visible(id)
      if (!art) return null
      if (!loved.get(art.seq, visitor)) return art.loves
      dropLove.run(art.seq, visitor)
      countLove.run(-1, art.seq)
      return art.loves - 1
    }),

    /** False when there is no such drawing. */
    report: (id: string, visitor: Uint8Array, net: Uint8Array, reason: string, at: number) => together(() => {
      const art = visible(id)
      if (!art) return false
      if (!said.get(art.seq, visitor, net)) insertReport.run(art.seq, visitor, net, reason, at)
      if (!art.cleared && number(reporters, art.seq) >= REPORTS_TO_HIDE) hide.run(art.seq)
      return true
    }),
    /** What was reported and not looked at yet, page by page: the hidden ones first, then the latest. Null for a cursor that is not one of ours. */
    reports(cursor = ''): { items: Reported[]; next: string | null } | null {
      const from = readCursor('r', 3, cursor)
      if (!from) return null
      const spots = reported.all(...from, REPORTED + 1) as { seq: number; hidden: number; cleared: number; last: number }[]
      const here = pageOf(spots, REPORTED), last = here.at(-1)?.spot
      return {
        items: here.map(({ spot, art }) => ({ ...art, hidden: spot.hidden === 1, cleared: spot.cleared === 1, reports: reasons.all(spot.seq) as Reported['reports'] })),
        next: last && here.length < spots.length ? writeCursor('r', last.hidden, last.last, last.seq) : null,
      }
    },
    /** We looked and it is fine: back on the wall, and no number of reports takes it down again. We still hear of them. */
    restore: (id: string) => together(() => { const art = known(id); if (art) { closeReports.run(art.seq); clear.run(art.seq) } return !!art }),
    discard: (id: string) => together(() => { const art = known(id); if (art) takeDown(art.seq); return !!art }),

    /** The publisher takes a drawing back. A hidden one looks unknown to anybody without its key. */
    remove: (id: string, key: Uint8Array): 'done' | 'wrong' | 'unknown' => together(() => {
      const art = known(id)
      if (art?.key && art.key.length === key.length && timingSafeEqual(art.key, key)) { takeDown(art.seq); return 'done' }
      return art && !art.hidden ? 'wrong' : 'unknown'
    }),

    /** Drops where older loves and reports came from. The loves themselves stay. */
    forget: (before: number) => together(() => { forgetLoves.run(before); forgetReports.run(before) }),

    /** Everything that hangs here, hidden or not, in the order it was hung: the page behind the place `after`. */
    copy(after = 0): { items: Kept[]; next: number | null } {
      const rows = copied.all(after, COPIED) as (Omit<Kept, 'hidden' | 'cleared' | 'preview'> & Preview & { seq: number; hidden: number; cleared: number })[]
      return {
        items: rows.map(({ seq: _, hidden, cleared, width, height, bytes, ...art }) => ({ ...art, hidden: hidden === 1, cleared: cleared === 1, preview: bytes && { width, height, bytes } })),
        next: rows.length === COPIED ? rows.at(-1)!.seq : null,
      }
    },
    /** Hangs a drawing from a copy, loves and all. False when it hangs here already. */
    hangAgain: (k: Kept) => together(() => {
      const old = known(k.id)
      // Our own hang in every new gallery, but as if nobody had ever seen them.
      if (old && !old.key && !k.key && untouched.get(old.seq, old.seq)) catchUp.run(k.at, k.loves, Number(k.hidden), Number(k.cleared), old.seq)
      if (old || (k.key && byKey.get(k.key))) return false
      insertCopy.run(k.id, k.title, k.by, k.artist, k.mode, k.imagination, k.remixOf, k.at, k.key, k.data, k.loves, Number(k.hidden), Number(k.cleared))
      hang(known(k.id)!.seq, k.preview)
      return true
    }),
    /** Gives a drawing its picture later. */
    addPicture: (id: string, picture: Preview) => together(() => { const art = known(id); if (art) { dropPicture!.run(art.seq); hang(art.seq, picture) } }),
    close: () => db.close(),
  }
}
