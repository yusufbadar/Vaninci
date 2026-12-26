/**
 * A copy of the whole gallery in one file, and the way back. It works with every Vaninci, at Cloudflare or under `npm start`,
 * so it is also the way to move from one to the other.
 *   node server/backup.ts save https://example.org gallery.jsonl
 *   node server/backup.ts hang https://example.org gallery.jsonl
 * ADMIN_KEY has to be set to the key of that gallery. Each line of the file is one drawing with its picture, its loves and the
 * mark of its key, in the order they were hung. Who loved or reported something is not in it.
 */
import { createReadStream, existsSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { createInterface } from 'node:readline'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

export type Ask = (path: string, init: RequestInit) => Response | Promise<Response>
type Pause = (ms: number) => Promise<unknown>
const sleep: Pause = (ms) => new Promise((done) => setTimeout(done, ms))

/** One answer of the gallery. When it asks for patience, it gets it. */
async function patiently(ask: Ask, key: string, init: RequestInit, query: string, pause: Pause): Promise<any> {
  for (let tries = 1; ; tries++) {
    const res = await ask('/api/admin/copy' + query, { ...init, headers: { 'x-key': key, 'content-type': 'application/json' } }), answer = await res.json().catch(() => ({})) as { error?: string }
    if (res.ok) return answer
    if ((res.status !== 429 && res.status !== 503) || tries === 5) throw new Error(`${res.status}. ${answer.error ?? 'This does not look like a Vaninci gallery with a review desk.'}`)
    await pause(1000 * (Number(res.headers.get('retry-after')) || 5))
  }
}

/** Every drawing as a line of text. */
export async function* save(ask: Ask, key: string, pause = sleep): AsyncGenerator<string> {
  for (let after: number | null = 0; after !== null;) {
    const page: { items: object[]; next: number | null } = await patiently(ask, key, {}, `?after=${after}`, pause)
    for (const item of page.items) yield JSON.stringify(item)
    after = page.next
  }
}

/** Hangs every line that does not hang there yet. One that the gallery refuses is told and passed over. */
export async function hang(ask: Ask, key: string, lines: Iterable<string> | AsyncIterable<string>, tell: (line: string) => void, pause = sleep): Promise<{ hung: number; there: number; refused: number }> {
  const done = { hung: 0, there: 0, refused: 0 }
  for await (const line of lines) if (line.trim()) {
    try { done[(await patiently(ask, key, { method: 'POST', body: line }, '', pause)).hung ? 'hung' : 'there']++ } catch (e) {
      if (!(e as Error).message.startsWith('400')) throw e
      done.refused++
      tell(`Left out "${/"title":"(.*?)"/.exec(line)?.[1] ?? 'a line'}": ${(e as Error).message}`)
    }
  }
  return done
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [what, site = '', file = ''] = process.argv.slice(2), key = process.env.ADMIN_KEY ?? '', giveUp = (message: string): never => { console.error(message); process.exit(1) }
  if ((what !== 'save' && what !== 'hang') || !URL.canParse(site) || !file) giveUp('node server/backup.ts save https://example.org gallery.jsonl   makes a copy\nnode server/backup.ts hang https://example.org gallery.jsonl   hangs it again')
  if (!key) giveUp('Set ADMIN_KEY to the admin key of that gallery first.')
  const ask: Ask = (at, init) => fetch(new URL(at, site), init)
  try {
    if (what === 'save') {
      if (existsSync(file)) giveUp(`${file} is there already. Choose another name.`)
      let n = 0
      const part = `${file}.part` // so that half a copy never looks like a whole one
      rmSync(part, { force: true })
      for await (const line of save(ask, key)) { writeFileSync(part, line + '\n', { flag: 'a', mode: 0o600 }); n++ }
      if (!n) giveUp('Nothing hangs there, so there is nothing to keep.')
      renameSync(part, file)
      console.log(`${n} drawings are in ${file}.`)
    } else {
      if (!existsSync(file)) giveUp(`There is no ${file}.`)
      const { hung, there, refused } = await hang(ask, key, createInterface({ input: createReadStream(file) }), console.warn)
      console.log(`${hung} drawings hang again, ${there} were there already${refused ? `, ${refused} were refused` : ''}.`)
    }
  } catch (e) { giveUp(`That did not work. ${(e as Error).message}`) }
}
