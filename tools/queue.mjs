/**
 * Every tool that opens a browser waits here for its turn, first come, first served. A browser that paints needs half a
 * gigabyte, and a laptop that runs out of memory is slow for whoever is working on it.
 *
 *   const release = await acquire()   before the browser starts
 *   release()                         when it is closed (also happens by itself when the process ends)
 *
 * Other heavy commands can stand in the same line:  node tools/queue.mjs npx tsc --noEmit -p .
 */
import { spawn } from 'node:child_process'
import { mkdirSync, readdirSync, rmSync, statSync, utimesSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.join(tmpdir(), 'vaninci-shot-locks'), line = path.join(root, 'wait'), DEAD = 30_000

const alive = (p) => { try { return Date.now() - statSync(p).mtimeMs < DEAD } catch { return false } }
const drop = (p) => { try { rmSync(p, { recursive: true, force: true }) } catch {} }
const touch = (p) => { try { utimesSync(p, new Date(), new Date()) } catch {} }

export async function acquire(slots = 2, patience = 900_000) {
  if (process.env.HAS_TURN) return () => {} // started by a command that has its turn already
  mkdirSync(line, { recursive: true })
  const ticket = path.join(line, `${Date.now()}-${process.pid}`), since = Date.now()
  mkdirSync(ticket, { recursive: true })
  const waiting = setInterval(() => touch(ticket), 5000)
  waiting.unref()
  const leave = () => { clearInterval(waiting); drop(ticket) }
  process.once('exit', leave)
  for (;;) {
    const ahead = readdirSync(line).filter((t) => { const p = path.join(line, t); if (alive(p)) return t < path.basename(ticket); drop(p); return false }).length
    // whoever is among the first may take a free place
    if (ahead < slots) for (let i = 0; i < slots; i++) {
      const place = path.join(root, String(i))
      try { mkdirSync(place) } catch { if (!alive(place)) drop(place); continue }
      const beat = setInterval(() => touch(place), 5000)
      beat.unref()
      leave()
      const release = () => { clearInterval(beat); drop(place) }
      process.once('exit', release)
      return release
    }
    if (Date.now() - since > patience) { leave(); throw new Error('Waited too long for a free browser') }
    await new Promise((r) => setTimeout(r, 300))
  }
}

/** Closes a browser. Chrome may have started its own updater, which holds on to Chrome's output: then `close()` never comes back, or we never end. */
export async function shut(browser) {
  if (!browser) return
  let late
  const own = browser.process()
  await Promise.race([browser.close().catch(() => {}), new Promise((r) => { late = setTimeout(r, 4000) })])
  clearTimeout(late)
  for (const s of own?.stdio ?? []) s?.destroy()
  own?.unref()
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [command, ...rest] = process.argv.slice(2)
  if (!command) { console.error('node tools/queue.mjs COMMAND [arguments]'); process.exit(2) }
  const release = await acquire()
  spawn(command, rest, { stdio: 'inherit', env: { ...process.env, HAS_TURN: '1' } }).on('error', (e) => { console.error(e.message); release(); process.exit(1) }).on('exit', (code) => { release(); process.exit(code ?? 1) })
}
