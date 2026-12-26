/**
 * What runs at Cloudflare in front of the gallery. The site itself is plain files, which Cloudflare sends without asking us.
 * Here come only the addresses in "run_worker_first" (wrangler.jsonc), and those where there is no file.
 */
import { DurableObject } from 'cloudflare:workers'
import { PRIVATE, safety } from '../http.ts'
import { HOUR, openGallery } from './object.ts'
import type { Env, Fetcher, ObjectState } from './types.ts'

/** Cloudflare asks for a class. There is one of it for the whole site. */
export class Gallery extends DurableObject {
  #storage: ObjectState['storage']
  #open: ReturnType<typeof openGallery>
  constructor(state: ObjectState, env: Env) {
    super(state, env)
    this.#storage = state.storage
    this.#open = state.blockConcurrencyWhile(() => openGallery(state, env))
  }
  async fetch(request: Request): Promise<Response> { return (await this.#open).app.fetch(request) }
  async alarm(): Promise<void> {
    let wait = HOUR
    try { wait = await (await this.#open).work() } catch (e) { console.warn(`The hourly work did not work out and is tried again in an hour. ${(e as Error).message}`) }
    await this.#storage.setAlarm(Date.now() + wait)
  }
}

/** What the gallery answers. Everything else is a file or a mistake. */
const OURS = /^\/(?:api|og)(?:\/|$)|^\/gallery\/*$|^\/a\/[\w-]{4,40}\/*$/
/** Other sites get nothing but the pictures made for them. The gallery tells them so itself. */
const abroad = (request: Request) => /^(cross|same)-site$/.test(request.headers.get('sec-fetch-site') ?? '')
/** Answers that are the same for everybody, for as long as their headers say. */
const shared = (request: Request, path: string) => request.method === 'GET' && (path.startsWith('/og/') || (/^\/api\/art(\/|$)/.test(path) && !abroad(request)))

const CLOSED = 'The gallery is closed for the moment. You can still draw and paint, and your drawings stay in your browser. Please look in again later.'
/** The gallery cannot answer: it is being put online, it broke, or today's share of the free plan is used up. */
const closed = (path: string) => new Response(path.startsWith('/api') ? JSON.stringify({ error: CLOSED }) : CLOSED, {
  status: 503, headers: { ...safety(path), ...PRIVATE, 'retry-after': '60', 'content-type': path.startsWith('/api') ? 'application/json' : 'text/plain; charset=utf-8' },
})

/** _headers speaks for the files. Whether it does so for the page that says there is no such file, nobody promises. */
function safe(file: Response, path: string) {
  const answer = new Response(file.body, file)
  for (const [name, value] of Object.entries(safety(path))) answer.headers.set(name, value)
  return answer
}

export default {
  async fetch(request: Request, env: Env, ctx: { waitUntil: (work: Promise<unknown>) => void }): Promise<Response> {
    const { pathname } = new URL(request.url)
    if (!OURS.test(pathname)) return safe(await env.ASSETS.fetch(request), pathname)
    const cache = (caches as unknown as { default: Cache }).default, common = shared(request, pathname)
    try {
      const kept = common && await cache.match(request)
      if (kept) return kept
      // Cloudflare packs the answer for the visitor. Packed by us, it would come out of the little computing time we have.
      const headers = new Headers(request.headers)
      headers.delete('accept-encoding')
      const gallery: Fetcher = env.GALLERY.get(env.GALLERY.idFromName('gallery')), answer = await gallery.fetch(new Request(request, { headers }))
      if (common && answer.status === 200 && answer.headers.get('cache-control')?.startsWith('public')) ctx.waitUntil(cache.put(request, answer.clone()))
      return answer
    } catch (e) {
      console.error(e)
      return closed(pathname)
    }
  },
}
