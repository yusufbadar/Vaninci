/** The wall in a file of its own, for `npm start`, Docker and `npm run dev`. */
import { mkdirSync } from 'node:fs'
import path from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { type Database, isBusy, openWall, type Statement, STEPS } from './wall.ts'

export { type Draft, isBusy } from './wall.ts'
export type Store = ReturnType<typeof openStore>

/** How long (in ms) we wait for another program that is writing to the file. Every visitor waits with us, so not for long; at the start there are none yet. */
const PATIENCE = 300, PATIENCE_AT_FIRST = 10_000

/** Makes the tables, or brings those of an older version up to date. Another server may be doing the same at this very moment. */
function prepare(db: DatabaseSync, file: string) {
  const version = () => Number(db.prepare('pragma user_version').get()!.user_version)
  db.exec(`pragma busy_timeout = ${PATIENCE_AT_FIRST}; pragma synchronous = normal`)
  // The one step for which SQLite never waits. Whoever keeps us out here is taking it too, and once is enough.
  try { db.exec('pragma journal_mode = wal') } catch (e) { if (!isBusy(e)) throw e }
  if (version() < STEPS.length) {
    db.exec('begin immediate')
    // Asked again, because now nobody else can be at it.
    for (let v = version(); v < STEPS.length; v++) db.exec(`${STEPS[v]}; pragma user_version = ${v + 1}`)
    db.exec('commit')
  }
  if (version() > STEPS.length) throw new Error(`${file} was made by a newer Vaninci. Update this copy, or choose another DATA_DIR.`)
  db.exec(`pragma busy_timeout = ${PATIENCE}`)
}

function database(db: DatabaseSync): Database {
  const others = db.prepare('pragma data_version'), ours = db.prepare('select total_changes() as n')
  // Pages that were freed are filled again before the file grows, so they count as room.
  const used = db.prepare('select (p.page_count - f.freelist_count) * s.page_size as n from pragma_page_count p, pragma_freelist_count f, pragma_page_size s')
  return {
    prepare: (sql) => db.prepare(sql) as Statement,
    together(work) {
      db.exec('begin immediate')
      try {
        const out = work()
        db.exec('commit')
        return out
      } catch (e) {
        try { db.exec('rollback') } catch { /* on a full disk SQLite has done so already, and its reason is the one worth hearing */ }
        throw e
      }
    },
    size: () => Number(used.get()!.n),
    version: () => `${others.get()!.data_version}.${ours.get()!.n}`,
    close: () => db.close(),
  }
}

export function openStore(file: string) {
  if (file !== ':memory:') mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 })
  const db = new DatabaseSync(file)
  try { prepare(db, file) } catch (e) { db.close(); throw e }
  return { file, ...openWall(database(db)) }
}
