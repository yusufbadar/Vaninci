/** The wall in the storage of a Durable Object. That is SQLite too, but not all of it can be reached from here, and what is not in Cloudflare's documentation is left alone. */
import { hashKey } from '../keys.ts'
import type { Place } from '../limits.ts'
import { type Database, type Statement, STEPS, type Value } from '../wall.ts'
import type { SqlValue, Storage } from './types.ts'

/**
 * The tables as store.ts makes them, without what is only a second lock on the door: strict types, and rows that go with their drawing.
 * Without the comments too: after the last statement Cloudflare takes one for an empty statement and refuses it all.
 */
export const plain = (step: string) => step.replace(/--.*$/gm, '').replace(/\) strict(, without rowid)?;/g, ');').replaceAll(' on delete cascade', '')

/** Bytes go in as an ArrayBuffer of their own and come out as one. */
const given = (v: Value): SqlValue => (v instanceof Uint8Array ? new Uint8Array(v).buffer : v)
const taken = (row: Record<string, SqlValue>) => {
  for (const name in row) if (row[name] instanceof ArrayBuffer) (row as Record<string, Value>)[name] = new Uint8Array(row[name])
  return row
}

export function openStorage(storage: Storage) {
  const { sql } = storage, ask = (text: string, values: Value[]) => sql.exec(text, ...values.map(given)).toArray()
  /** Nobody else ever writes here, so it is enough to count what we do ourselves. */
  let changes = 0
  const together = <T>(work: () => T) => storage.transactionSync(work)

  /** A few words by name: the version of the tables, the secret, and how far the first drawings have come. */
  sql.exec('create table if not exists setting (name text primary key, value text not null)')
  const setting = (name: string) => (ask('select value from setting where name = ?', [name])[0]?.value ?? null) as string | null
  const set = (name: string, value: string) => { ask('insert or replace into setting (name, value) values (?, ?)', [name, value]) }

  const version = Number(setting('version') ?? 0)
  if (version > STEPS.length) throw new Error('This gallery was made by a newer Vaninci. Put the newer one online again.')
  for (let v = version; v < STEPS.length; v++) together(() => { sql.exec(plain(STEPS[v]!)); set('version', String(v + 1)) })

  /**
   * When the allowance of an address is whole again. The object sleeps whenever nobody asks for a while, and with an allowance that
   * only its memory knows, a patient visitor could fill the gallery in a day. The number stands for the address's mark: as the key
   * of the table it needs no index, so that each time costs one written row.
   */
  sql.exec('create table if not exists allowance (who integer primary key, whole integer not null)')
  const who = (key: string) => hashKey(key).readUIntBE(0, 6)
  const allowances: Place & { forget: (now: number) => void } = {
    get: (key) => ask('select whole from allowance where who = ?', [who(key)])[0]?.whole as number | undefined,
    set: (key, whole) => ask('insert into allowance (who, whole) values (?, ?) on conflict (who) do update set whole = excluded.whole', [who(key), whole]),
    /** Whole again is as good as never used. */
    forget: (now) => { ask('delete from allowance where whole <= ?', [now]) },
  }

  const database: Database = {
    prepare: (text): Statement => ({
      get: (...values) => { const [row] = ask(text, values); return row && taken(row) },
      all: (...values) => ask(text, values).map(taken),
      run: (...values) => { changes++; ask(text, values) },
    }),
    together,
    size: () => sql.databaseSize,
    version: () => String(changes),
    close: () => {},
  }
  return { database, allowances, setting, set }
}
