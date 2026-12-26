/**
 * The gallery as one function: its API, the link card pictures and the pages. It runs in Node (app.ts) and at Cloudflare
 * (cloudflare/object.ts), so it takes files, addresses and the database from outside and imports nothing that only one of them has.
 */
import { randomBytes, timingSafeEqual } from 'node:crypto'
import { Hono, type Context, type MiddlewareHandler } from 'hono'
import { getCookie, setCookie } from 'hono/cookie'
import type { PageName } from './files.ts'
import { PRIVATE, readJson, type Ready, ready, safety, send, SHARED, shelf } from './http.ts'
import { hashKey, isKey, marker, newId, newKey } from './keys.ts'
import { limiter, network, type Place, type Rule } from './limits.ts'
import { artCard, artPicture, fillPage, GALLERY, HOUSE_PICTURE, housePicture, LOST, STILL, type Fill } from './page.ts'
import { checkArt, checkCopy, isArtist, PICK_ARTIST, REASONS, refuse, type Refusal } from './rules.ts'
import { isBusy, type Query, type Sort, type Wall } from './wall.ts'

export interface Setup {
  store: Wall
  /** keys the marks of visitors and addresses */
  secret: string
  /** where a request comes from, as far as we can see ourselves */
  address: (c: Context) => string | undefined
  /** the built site, when we are the ones who send its files */
  files?: Files
  /** gives index.html for a path; for the dev server, which builds it on the spot */
  shell?: (path: string) => string | null | Promise<string | null>
  /** tells whether the site comes with this file; for the dev server too */
  has?: (file: string) => boolean
  now?: () => number
  /** opens the review desk under /api/admin */
  adminKey?: string
  /** how many proxies of our own stand in front; 0 believes no X-Forwarded header at all */
  proxies?: number
  /** the address of the site, https://example.org; without it we go by what the browser asked for */
  home?: string
  /** bytes the database may hold before nothing new is hung */
  room?: number
  /** where the allowances for publishing and reporting are kept, when we may be put to sleep at any time */
  allowances?: Place
}
export interface Files {
  /** reads the folder again when there is a new build */
  look: () => void
  /** another number after every new build */
  build: () => number
  page: (name: PageName) => string | null
  has: (url: string) => boolean
  /** null when there is no file at this address */
  send: (c: Context) => Promise<Response> | null
}

const MINUTE = 60_000
const LIMITS: Record<'publish' | 'love' | 'report' | 'read' | 'card', Rule> = {
  publish: { burst: 30, every: 3 * MINUTE, lasting: true }, // a school class shares one address
  love: { burst: 60, every: 2000 },
  report: { burst: 10, every: 5 * MINUTE, lasting: true },
  read: { burst: 300, every: 200 },
  card: { burst: 300, every: 200 }, // other sites may show these pictures, so they do not come out of what a visitor may read
}
const PAGE_SIZE = 24, LARGEST_PAGE = 48
/** A drawing and a preview at their limits, base64 included. */
const LARGEST_BODY = 400_000
const YEAR = 365 * 24 * 60 * 60
/** Bytes: about 6,800 drawings of the largest kind with their pictures, and far more of the usual ones. */
const ROOM = 2_000_000_000
const ONLY_HERE = 'This only works from the site itself. Open the page there and try again.'

/** "/gallery//" is "/gallery". Counted by hand, because a pattern for this needs a tenth of a second for 15,000 slashes. */
function tidy(path: string) {
  let end = path.length
  while (end > 1 && path[end - 1] === '/') end--
  return path.slice(0, end)
}

export function createGallery({ store, secret, address, files, shell, has = files?.has, now = Date.now, adminKey, proxies = 0, home, room = ROOM, allowances }: Setup) {
  if (adminKey && adminKey.length < 16) throw new Error('ADMIN_KEY is too short. Use at least 16 characters.')
  const app = new Hono()
  const mark = marker(secret), wait = limiter(LIMITS, now, undefined, allowances), kept = shelf(() => `${store.version()} ${files?.build()}`)

  /* ---------------------------------------------------------------- who is asking */

  /** A header our own proxy sets. Without one of ours in front anybody could have written it. */
  const fromProxy = (c: Context, name: string) => (proxies ? c.req.header(`x-forwarded-${name}`)?.split(',').map((s) => s.trim()) : undefined)
  /** Our address as the visitor sees it. */
  function site(c: Context): URL {
    if (home) return new URL(home)
    const url = new URL(c.req.url), proto = fromProxy(c, 'proto')?.[0] === 'https' ? 'https:' : url.protocol, host = fromProxy(c, 'host')?.[0] ?? ''
    const seen = `${proto}//${/^([\w.-]+|\[[\da-f:.]+\])(:\d+)?$/i.test(host) ? host : url.host}`
    return new URL(URL.canParse(seen) ? seen : `${proto}//${url.host}`)
  }
  /** Each proxy adds the address it saw at the end; whatever stands before those, the visitor made up. */
  function net(c: Context): Buffer {
    const list = fromProxy(c, 'for')
    return mark('net', network(list?.at(-Math.min(proxies, list.length)) ?? address(c) ?? ''))
  }
  /** Seconds to wait, 0 to go ahead. */
  const early = (c: Context, rule: keyof typeof LIMITS) => wait(rule, net(c).toString('base64url'))
  function patience(c: Context, rule: keyof typeof LIMITS) {
    const s = early(c, rule)
    if (s) throw refuse(429, `That was a lot at once. Please wait ${s < 100 ? `${s} second${s > 1 ? 's' : ''}` : `${Math.ceil(s / 60)} minutes`} and try again.`, { 'retry-after': String(s) })
  }
  /** A random cookie, so that a visitor counts once. Given only when they do something, never for looking. */
  function visitor(c: Context) {
    const old = getCookie(c, 'visitor'), id = old && /^[\w-]{22}$/.test(old) ? old : randomBytes(16).toString('base64url')
    const secure = site(c).protocol === 'https:' || !!c.req.header('origin')?.startsWith('https:')
    return { mark: mark('visitor', id), remember: () => { if (id !== old) setCookie(c, 'visitor', id, { path: '/', maxAge: YEAR, httpOnly: true, sameSite: 'Lax', secure }) } }
  }

  /** Another site made the browser ask for this. It may send people here; whatever it asks for behind their back would come out of their allowance. */
  const abroad = (c: Context) => /^(cross|same)-site$/.test(c.req.header('sec-fetch-site') ?? '') && (c.req.header('sec-fetch-mode') !== 'navigate' || /^(iframe|frame|embed|object)$/.test(c.req.header('sec-fetch-dest') ?? ''))

  /** Every write: from our own pages, as JSON, and not too often. Other sites can make a browser send a request, but not one that passes here. */
  const write = (rule: keyof typeof LIMITS): MiddlewareHandler => async (c, next) => {
    const origin = c.req.header('origin'), fetchSite = c.req.header('sec-fetch-site'), from = origin !== undefined && URL.canParse(origin) ? new URL(origin) : null
    // Compared by name and port alone: behind a proxy we may not know that the visitor came by https.
    const own = origin === undefined ? fetchSite !== undefined : !!from && /^https?:$/.test(from.protocol) && new URL(`${from.protocol}//${site(c).host}`).host === from.host
    if (!own || (fetchSite ?? 'same-origin') !== 'same-origin') throw refuse(403, ONLY_HERE)
    if (c.req.method === 'POST' && !/^application\/json\s*(;|$)/i.test(c.req.header('content-type') ?? '')) throw refuse(415, 'Please send this as application/json.')
    patience(c, rule)
    await next()
  }

  /* ---------------------------------------------------------------- answers */

  const here = (c: Context) => c.req.param('id')!
  const gone = () => refuse(404, 'This painting isn’t here. It may have been taken down.')
  const START_AGAIN = 'That place in the list is gone. Start again from the top.'
  /** One page of the wall as the API gives it, or null for a cursor that is not ours. Kept by its place in the list: a cursor can be spelled in a thousand ways. */
  function wall(q: Query) {
    const cursor = store.place(q.sort, q.cursor), here = cursor === null ? null : { ...q, cursor }
    return here && kept(JSON.stringify(here), () => ready(JSON.stringify(store.list(here))))
  }

  app.use(async (c, next) => {
    await next()
    for (const [name, value] of Object.entries(safety(c.req.path))) c.res.headers.set(name, value)
  })
  let told = -Infinity
  app.onError((e, c) => {
    const busy = isBusy(e), { status = 500, headers, message } = busy ? refuse(503, 'The gallery is busy at the moment. Please try again.', { 'retry-after': '1' }) : e as Partial<Refusal>
    if (status === 500) console.error(e)
    if (busy && now() - told >= MINUTE) { told = now(); console.warn('Another program has locked the database. Until it lets go, visitors can look around, but not publish, love or report.') }
    const error = status === 500 ? 'Something broke. Your drawing is safe. Try again in a minute.' : message
    return c.json({ error }, status as 500, { ...PRIVATE, ...headers })
  })

  app.use('/api/*', async (c, next) => { if (abroad(c)) throw refuse(403, ONLY_HERE); await next() })
  app.get('/api/art', async (c) => {
    patience(c, 'read')
    const { sort = '', artist = '', cursor = '', limit = '' } = c.req.query()
    if (!['', 'new', 'loved'].includes(sort)) throw refuse(400, 'Sort by "new" or by "loved".')
    if (artist && !isArtist(artist)) throw refuse(400, PICK_ARTIST)
    const page = wall({ sort: (sort || 'new') as Sort, artist: isArtist(artist) ? artist : null, cursor, limit: limit === '' || isNaN(Number(limit)) ? PAGE_SIZE : Math.min(LARGEST_PAGE, Math.max(1, Math.floor(Number(limit)))) })
    if (!page) throw refuse(400, START_AGAIN)
    return send(c, page, SHARED)
  })
  app.get('/api/art/:id', async (c) => {
    patience(c, 'read')
    const art = store.get(here(c))
    if (!art) throw gone()
    return send(c, ready(JSON.stringify(art)), SHARED)
  })
  let full = false
  app.post('/api/art', write('publish'), async (c) => {
    // The browser may bring the key: when our answer gets lost and it asks again, we know the drawing by it.
    const sent = await readJson(c, LARGEST_BODY), art = await checkArt(sent), key = isKey(sent.key) ? sent.key : newKey()
    const hung = store.add({ ...art, id: newId(), key: hashKey(key), at: now() }, room)
    if (hung === 'full' && !full) console.warn('The gallery is full: its database has reached MAX_MB. Nobody can publish until you raise that or take drawings down.')
    full = hung === 'full'
    if (hung === 'full') throw refuse(507, 'Your drawing is safe in your browser, but the gallery is full at the moment. Please try again another day.')
    if (hung === 'taken') throw refuse(409, 'An earlier version of this hangs in the gallery already. Publish once more to hang this one as well.')
    visitor(c).remember()
    return c.json({ id: hung.id, key }, 201, PRIVATE)
  })
  app.post('/api/art/:id/love', write('love'), async (c) => {
    const who = visitor(c), loves = store.love(here(c), who.mark, net(c), now())
    if (loves === null) throw gone()
    who.remember()
    return c.json({ loves }, 200, PRIVATE)
  })
  app.delete('/api/art/:id/love', write('love'), (c) => {
    const loves = store.unlove(here(c), visitor(c).mark)
    if (loves === null) throw gone()
    return c.json({ loves }, 200, PRIVATE)
  })
  app.post('/api/art/:id/report', write('report'), async (c) => {
    const { reason } = await readJson(c, 1000), who = visitor(c)
    if (typeof reason !== 'string' || !REASONS.includes(reason)) throw refuse(400, 'Pick a reason from the list.')
    if (!store.report(here(c), who.mark, net(c), reason, now())) throw gone()
    who.remember()
    return c.json({ ok: true }, 200, PRIVATE)
  })
  app.delete('/api/art/:id', write('love'), async (c) => {
    const done = store.remove(here(c), hashKey(c.req.header('x-key') ?? ''))
    if (done === 'unknown') throw gone()
    if (done === 'wrong') throw refuse(403, 'This key does not belong to this drawing.')
    return c.json({ ok: true }, 200, PRIVATE)
  })

  if (adminKey) {
    // No origin check: another site cannot send x-key without asking first, and we never say yes.
    app.use('/api/admin/*', async (c, next) => {
      patience(c, c.req.path === '/api/admin/copy' ? 'read' : 'love')
      if (!timingSafeEqual(hashKey(c.req.header('x-key') ?? ''), hashKey(adminKey))) throw refuse(403, 'That is not the admin key.')
      await next()
    })
    app.get('/api/admin/reports', (c) => {
      const page = store.reports(c.req.query('cursor')), { origin } = site(c)
      if (!page) throw refuse(400, START_AGAIN)
      // A hidden drawing has no page any more. A private link opens it in the studio all the same, so that it can be looked at.
      return c.json({ ...page, items: page.items.map((a) => ({ ...a, link: `${origin}/#d=${a.artist}.${a.mode}.${Math.round(a.imagination * 100)}.${a.data}` })) }, 200, PRIVATE)
    })
    app.get('/api/admin/:id/picture', (c) => {
      const picture = store.reviewPicture(here(c))
      if (!picture) throw refuse(404, 'There is no picture here.')
      return c.body(picture.bytes, 200, { 'content-type': 'image/jpeg', ...PRIVATE })
    })
    // A copy of the whole gallery, page by page, and the way back: one drawing at a time, checked like any other. Who loved
    // or reported something is not in it. server/backup.ts asks for both.
    app.get('/api/admin/copy', (c) => {
      const { items, next } = store.copy(Number(c.req.query('after')) || 0), text = (b: Uint8Array, as: 'base64' | 'base64url') => Buffer.from(b).toString(as)
      return c.json({ items: items.map((a) => ({ ...a, key: a.key && text(a.key, 'base64url'), preview: a.preview && text(a.preview.bytes, 'base64') })), next }, 200, PRIVATE)
    })
    app.post('/api/admin/copy', async (c) => c.json({ hung: store.hangAgain(await checkCopy(await readJson(c, LARGEST_BODY))) }, 200, PRIVATE))
    app.post('/api/admin/:id/restore', (c) => { if (!store.restore(here(c))) throw gone(); return c.json({ ok: true }, 200, PRIVATE) })
    app.post('/api/admin/:id/remove', (c) => { if (!store.discard(here(c))) throw gone(); return c.json({ ok: true }, 200, PRIVATE) })
  }
  /** For whoever keeps the server running: it answers only while the gallery can be read. */
  app.get('/api/health', (c) => { store.ping(); return c.json({ ok: true }, 200, PRIVATE) })
  app.all('/api/*', () => { throw refuse(404, 'There is nothing at this address.') })

  app.get('/og/:file', (c) => {
    patience(c, 'card')
    const picture = store.preview(/^([\w-]+)\.jpg$/.exec(c.req.param('file'))?.[1] ?? '')
    if (!picture) return c.text('There is no picture here.', 404, PRIVATE)
    // An hour and no more: a picture that was taken down has to leave browsers and caches too.
    return c.body(picture.bytes, 200, { 'content-type': 'image/jpeg', 'cache-control': 'public, max-age=3600' })
  })
  app.all('/og/*', (c) => c.text('There is no picture here.', 404, PRIVATE))

  /* ---------------------------------------------------------------- pages and files */

  /** What hangs at an address: which page, with which status, and its words, picture and data. Two addresses that show the same share a `name`. */
  function show(c: Context, where: string): { page: PageName; status: number; name: string; fill: () => Fill } {
    const { origin } = site(c), url = origin + where, still = STILL.get(where), id = /^\/a\/([\w-]{4,40})$/.exec(where)?.[1], art = id ? store.get(id) : null
    const house = () => (has?.(HOUSE_PICTURE) ? housePicture(origin) : null)
    if (still) return { page: still.page, status: 200, name: url, fill: () => ({ card: still.card, picture: house(), url }) }
    if (where === '/gallery') {
      const { sort, artist } = c.req.query(), q: Query = { sort: sort === 'loved' ? sort : 'new', artist: isArtist(artist) ? artist : null, cursor: '', limit: PAGE_SIZE }
      return { page: 'gallery', status: 200, name: `${url} ${q.sort} ${q.artist}`, fill: () => ({ card: GALLERY, picture: house(), url, boot: wall(q)!.body.toString() }) }
    }
    if (!art) return { page: id ? 'art' : 'lost', status: 404, name: `no ${id ? 'art' : 'page'}`, fill: () => ({ card: LOST, picture: null, url: null }) }
    const size = store.previewSize(art.id)
    return { page: 'art', status: 200, name: url, fill: () => ({ card: artCard(art), picture: size ? artPicture(art, size, origin) : house(), url, boot: JSON.stringify(art), kind: 'article' }) }
  }

  app.get('*', async (c) => {
    const file = files?.send(c)
    if (file) return file
    if (/\.\w{1,12}$/.test(c.req.path)) return c.text('There is no such file.', 404, PRIVATE)
    if (abroad(c)) return c.text('Our pages open by themselves, not inside another site.', 403, PRIVATE)
    files?.look() // perhaps there is a new build by now
    const where = tidy(c.req.path), { page, status, name, fill } = show(c, where), html = shell ? await shell(where) : files?.page(page) ?? null
    if (html === null) return status === 404 ? c.notFound() : c.text('The site has not been built yet. Run "npm run build" first.', 503, PRIVATE)
    const write = (f: Fill) => ready(fillPage(html, f), 'text/html; charset=utf-8'), keep = shell ? (_: string, make: () => Ready | null) => make() : kept
    // A page that is kept costs nothing. One that has to be written comes out of the visitor's allowance,
    // and whoever has used that up gets it as it was built: it works, and asks for its data a little later.
    let s = 0
    const made = keep(name, () => ((s = early(c, 'read')) ? null : write(fill())))
    return made ? send(c, made, 'no-cache', status) : send(c, keep(`${page} as built`, () => write({ card: null, picture: null, url: null }))!, 'no-cache', 429, { 'retry-after': String(s) })
  })
  app.notFound((c) => c.text('There is nothing here.', 404, PRIVATE))
  return app
}
