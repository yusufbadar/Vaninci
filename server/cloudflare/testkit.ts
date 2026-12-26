/** For the tests only: a Durable Object's storage on top of node:sqlite. It refuses what Cloudflare refuses, and what its documentation does not promise. */
import { DatabaseSync } from 'node:sqlite'
import type { Env, ObjectState, SqlValue, Storage } from './types.ts'

const REFUSED: [RegExp, string][] = [
  [/^\s*(begin|commit|end|rollback|savepoint|release)\b/i, 'only transactionSync() makes a transaction'],
  [/\bpragma\b/i, 'user_version and most others are not supported'],
  [/[:@$]\w|\?\d/, 'only ? stands for a value'],
]
/** What our own SQL has to do without, because nobody promises it. */
const UNSURE = /\b(strict|without rowid|cascade|materialized|octet_length|json_\w+|total_changes|changes|last_insert_rowid|page_count|returning)\b/i

export interface Double extends Storage { alarm: number | null; asked: string[]; db: DatabaseSync }

export function storage(): Double {
  const db = new DatabaseSync(':memory:')
  let inside = false
  const double: Double = {
    db,
    /** Every query so far. */
    asked: [],
    alarm: null,
    sql: {
      exec(query, ...values) {
        double.asked.push(query)
        // Without its comments and what stands between quotes, where anything may be said.
        const bare = query.replace(/--.*$/gm, '').replace(/'[^']*'/g, "''"), parts = bare.split(';').filter((s) => s.trim()), holes = parts.at(-1)?.split('?').length ?? 1
        // Tried with wrangler: blanks may follow the last semicolon, a comment or a second semicolon may not.
        const pieces = query.replace(/--.*$/gm, '#').replace(/'[^']*'/g, "''").split(';'), end = pieces.length - 1
        if (pieces.some((s, i) => !/[^\s#]/.test(s) && (i < end || !i || s.includes('#')))) throw new Error('SQL code did not contain a statement.')
        for (const [what, why] of REFUSED) if (parts.some((s) => what.test(s))) throw new Error(`${why}: ${query}`)
        const unsure = UNSURE.exec(bare)
        if (unsure) throw new Error(`"${unsure[0]}" is not in the documentation: ${query}`)
        if (query.length > 100_000) throw new Error('statement too long')
        if (values.length > 100) throw new Error('too many SQL variables')
        if (values.length !== holes - 1) throw new Error(`Wrong number of parameter bindings for SQL query: ${values.length} for ${holes - 1}`)
        for (const v of values) {
          if (v !== null && typeof v !== 'string' && typeof v !== 'number' && !(v instanceof ArrayBuffer)) throw new TypeError(`Cannot bind ${Object.prototype.toString.call(v)}`)
          if ((typeof v === 'string' ? Buffer.byteLength(v) : (v as ArrayBuffer | null)?.byteLength ?? 0) > 2_000_000) throw new Error('string or blob too big')
        }
        if (parts.length > 1) { db.exec(query); return { toArray: () => [] } }
        const rows = db.prepare(query).all(...values.map((v) => (v instanceof ArrayBuffer ? new Uint8Array(v) : v)))
        return { toArray: () => rows.map((row) => Object.fromEntries(Object.entries(row).map(([name, v]) => [name, (v instanceof Uint8Array ? new Uint8Array(v).buffer : v) as SqlValue]))) }
      },
      get databaseSize() { return Number(db.prepare('select (p.page_count - f.freelist_count) * s.page_size as n from pragma_page_count p, pragma_freelist_count f, pragma_page_size s').get()!.n) },
    },
    transactionSync(work) {
      if (inside) throw new Error('one transaction inside another')
      inside = true
      db.exec('begin')
      try {
        const out = work()
        if (out instanceof Promise) throw new Error('transactionSync() callback must not be async')
        db.exec('commit')
        return out
      } catch (e) { db.exec('rollback'); throw e } finally { inside = false }
    },
    getAlarm: async () => double.alarm,
    setAlarm: async (at) => { double.alarm = at },
  }
  return double
}

export const state = (kept: Storage): ObjectState => ({ storage: kept, blockConcurrencyWhile: (work) => work() })

/** The built files as Cloudflare hands them to a Worker: an address, and what is there. */
export const assets = (files: Record<string, string | Uint8Array<ArrayBuffer>>): Env['ASSETS'] => ({
  fetch: async (request) => {
    const file = files[new URL(request.url).pathname]
    return file === undefined ? new Response(files['/404.html'] ?? 'nothing', { status: 404 }) : new Response(file)
  },
})

/** One cache for a whole test, as simple as they come: it keeps what it is given until it is emptied. */
export function cache() {
  const kept = new Map<string, Response>()
  return {
    kept,
    match: async (request: Request) => kept.get(request.url)?.clone(),
    put: async (request: Request, response: Response) => { kept.set(request.url, response) },
  }
}
