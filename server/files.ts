/**
 * The built site. It is read into memory once, and everybody is answered from that one copy: a hundred visitors
 * on a slow line cost no more than one. Only what was found in the folder is ever served, so no address, however
 * it is spelled, can lead out of it.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs'
import path from 'node:path'
import type { Context } from 'hono'
import { getMimeType } from 'hono/utils/mime'
import { accepts, type Bytes, fresh, squeeze, tagOf } from './http.ts'

interface File { body: Bytes; tag: string; type: string; text: boolean; cache: string; br?: Bytes; gz?: Bytes | Promise<Bytes> }

/** Pages the server fills in, so they are never sent as files. index.html is enough; it stands in for any other that a build lacks. */
const PAGES = ['index', 'gallery', 'masters', 'privacy', 'credits', 'art', 'lost'] as const
export type PageName = (typeof PAGES)[number]
/** When the folder changed less than this long ago (in ms), somebody may still be writing to it. */
const WARM = 2000

/** Every plain file below a folder. Links are passed over, since they may lead anywhere, and so is whatever is hidden. */
function* walk(folder: string, url = ''): Generator<[url: string, full: string]> {
  for (const entry of readdirSync(folder, { withFileTypes: true })) {
    const at = `${url}/${entry.name}`, full = path.join(folder, entry.name)
    if (entry.name.startsWith('.') && at !== '/.well-known') continue
    if (entry.isDirectory()) yield* walk(full, at)
    else if (entry.isFile()) yield [at, full]
  }
}

function describe(url: string, body: Bytes, br?: Bytes, gz?: Bytes): File {
  const type = getMimeType(url) ?? 'application/octet-stream', text = /^text\/|json|xml|javascript/.test(type)
  // Vite puts eight letters of hash in the name. "hero-painting.png" has eight there too, but no digit or capital.
  const hashed = /[A-Z\d]/.test(/^\/assets\/.*-([\w-]{8})\.\w+$/.exec(url)?.[1] ?? '')
  const cache = hashed ? 'public, max-age=31536000, immutable' : type.startsWith('text/html') ? 'no-cache' : 'public, max-age=3600'
  return { body, tag: (text ? 'W/' : '') + tagOf(body), type, text, cache, br, gz }
}

export function openDist(folder: string, now: () => number) {
  let files = new Map<string, File>(), pages = new Map<PageName, string>(), seen = '', build = 0

  /**
   * Reads the folder again when there is a new build, but not while files are still arriving. `npm run build` can pause between its
   * steps for longer than that, and then a running server serves pages without their first view for a moment.
   */
  function look() {
    const times = ['index.html', '.', 'assets'].map((f) => statSync(path.join(folder, f), { throwIfNoEntry: false })?.mtimeMs ?? 0)
    if (!times[0] || String(times) === seen) return
    const warm = Math.abs(now() - Math.max(...times)) < WARM
    if (warm && build) return // whoever comes next looks again
    const raw = new Map([...walk(folder)].map(([url, full]) => [url, readFileSync(full)] as const))
    files = new Map(); pages = new Map()
    for (const [url, body] of raw) {
      const page = PAGES.find((p) => url === `/${p}.html`)
      if (page) pages.set(page, body.toString())
      else if (!/\.(br|gz)$/.test(url)) files.set(url, describe(url, body, raw.get(url + '.br'), raw.get(url + '.gz')))
    }
    build++
    seen = warm ? '' : String(times) // read while it was warm, so read once more when it is not
  }
  look()

  return {
    look,
    /** Another number after every new build. */
    build: () => build,
    page: (name: PageName) => pages.get(name) ?? pages.get('index') ?? null,
    find: (url: string) => files.get(url),
    urls: () => [...files.keys()],
  }
}

/** One span of bytes, "past the end", or null for the whole file: also when asked for several, which no browser needs. */
function span(range: string, size: number): { from: number; to: number } | 'past' | null {
  const m = /^bytes=(\d*)-(\d*)$/.exec(range)
  if (!m || (!m[1] && !m[2])) return null
  const from = m[1] ? Number(m[1]) : Math.max(0, size - Number(m[2])), to = m[1] && m[2] ? Math.min(Number(m[2]), size - 1) : size - 1
  if (m[1] && m[2] && Number(m[2]) < from) return null
  return from >= size ? 'past' : { from, to }
}

export async function sendFile(c: Context, f: File): Promise<Response> {
  const { body, tag, type, text } = f, size = body.length
  const headers: Record<string, string> = { 'cache-control': f.cache, etag: tag, ...(text ? { vary: 'Accept-Encoding' } : { 'accept-ranges': 'bytes' }) }
  if (fresh(c, tag)) return new Response(null, { status: 304, headers })
  headers['content-type'] = type
  const send = (part: Bytes, status = 200) => new Response(c.req.method === 'HEAD' ? null : part, { status, headers: { ...headers, 'content-length': String(part.length) } })

  if (text) {
    const br = accepts(c, 'br') && f.br, gz = !br && accepts(c, 'gzip') && (f.gz ?? (size > 1400 && (f.gz = squeeze(body))))
    if (br || gz) headers['content-encoding'] = br ? 'br' : 'gzip'
    return send(br || (gz && await gz) || body)
  }
  const wanted = c.req.header('range'), part = wanted && (c.req.header('if-range') ?? tag) === tag ? span(wanted, size) : null
  if (!part) return send(body)
  headers['content-range'] = part === 'past' ? `bytes */${size}` : `bytes ${part.from}-${part.to}/${size}`
  return part === 'past' ? new Response(null, { status: 416, headers }) : send(body.subarray(part.from, part.to + 1), 206)
}
