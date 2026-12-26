/** The little we use of what Cloudflare gives a Worker, written down here so that no package is needed for it. */
export type SqlValue = string | number | null | ArrayBuffer
export interface Storage {
  sql: {
    /** Runs one or more statements. The values go to the last of them, and so does the answer. */
    exec: (query: string, ...values: SqlValue[]) => { toArray: () => Record<string, SqlValue>[] }
    readonly databaseSize: number
  }
  /** All of `work` or none of it. It cannot wait for anything. */
  transactionSync: <T>(work: () => T) => T
  getAlarm: () => Promise<number | null>
  setAlarm: (at: number) => Promise<void>
}
export interface ObjectState {
  storage: Storage
  /** Nobody else gets in before `work` is done. */
  blockConcurrencyWhile: <T>(work: () => Promise<T>) => Promise<T>
}
export interface Fetcher { fetch: (request: Request) => Promise<Response> }

/** What wrangler.jsonc ties to the Worker, and the admin key, which only Cloudflare knows. */
export interface Env {
  ASSETS: Fetcher
  GALLERY: { idFromName: (name: string) => unknown; get: (id: unknown) => Fetcher }
  SITE_URL?: string
  MAX_MB?: string
  ADMIN_KEY?: string
}
