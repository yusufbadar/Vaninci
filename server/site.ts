/** The database, our own drawings and the app, opened together and closed together: for real visitors and for `npm run dev`. */
import { existsSync, statSync } from 'node:fs'
import path from 'node:path'
import { createApp, type Options } from './app.ts'
import { secretFile } from './secrets.ts'
import { readSeeds, seed } from './seed.ts'
import { openStore } from './store.ts'
import { TRACES } from './wall.ts'

const HOUR = 60 * 60 * 1000

export async function openSite({ folder, seeds = path.join(import.meta.dirname, 'seeds.json'), ...options }: Omit<Options, 'store'> & { folder: string; seeds?: string }) {
  const file = path.join(folder, 'vaninci.db')
  // The secret is made after the first tables, so where there is one there was a gallery. SQLite would take the empty file for
  // a new one, and throw away the log beside it, which may still hold the last drawings.
  if (existsSync(secretFile(folder)) && statSync(file, { throwIfNoEntry: false })?.size === 0) throw new Error('Its file vaninci.db is empty, although there was a gallery here before. Put back your last backup, or delete vaninci.db and secret to begin anew.')
  const store = openStore(file)
  /** A locked database or a full disk is no reason to close the gallery. */
  function forget() {
    try { store.forget(Date.now() - TRACES) } catch (e) { console.warn(`Where loves and reports came from has to be forgotten after 30 days. That did not work just now and is tried again in an hour. ${(e as Error).message}`) }
  }
  try {
    const app = createApp({ ...options, store })
    await seed(store, readSeeds(seeds), path.join(path.dirname(seeds), 'cards'))
    forget()
    const clock = setInterval(forget, HOUR).unref()
    return { app, close() { clearInterval(clock); store.close() } }
  } catch (e) { store.close(); throw e }
}
