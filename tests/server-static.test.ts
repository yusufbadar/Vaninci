import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, utimesSync, writeFileSync } from 'node:fs'
import { request, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { brotliCompressSync, brotliDecompressSync, gunzipSync, gzipSync } from 'node:zlib'
import { createAdaptorServer } from '@hono/node-server'
import type { Context } from 'hono'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { createApp } from '../server/app.ts'
import { openDist, sendFile } from '../server/files.ts'
import { openStore, type Store } from '../server/store.ts'
import { person } from '../server/testkit.ts'

const root = mkdtempSync(path.join(tmpdir(), 'vaninci-test-')), dist = path.join(root, 'dist')
const put = (name: string, body: string | Buffer) => { const f = path.join(dist, name); mkdirSync(path.dirname(f), { recursive: true }); writeFileSync(f, body) }
const SCRIPT = 'console.log("painter")\n'.repeat(200), CSS = 'body{color:#111}\n'.repeat(200), CLIP = Buffer.from(Array.from({ length: 5000 }, (_, i) => i & 255))
let store: Store, app: ReturnType<typeof createApp>, server: Server, eve: ReturnType<typeof person>, later = 0
const now = () => Date.now() + later

beforeAll(async () => {
  put('index.html', '<html><head><title>First build</title></head><body></body></html>')
  put('assets/app-Ab3dE6gH.js', SCRIPT); put('assets/app-Ab3dE6gH.js.br', brotliCompressSync(SCRIPT)); put('assets/app-Ab3dE6gH.js.gz', gzipSync(SCRIPT))
  put('assets/style-B_x9-2kQ.css', CSS)
  put('assets/hero-painting.png', 'png'); put('assets/font-C1d2E3f4.woff2', 'font'); put('favicon.svg', '<svg/>'); put('site.webmanifest', '{}'); put('clip.mp4', CLIP); put('with space \u00e9.txt', 'hi')
  put('.vite/manifest.json', '{}'); put('.DS_Store', 'x'); put('assets/.env', 'x'); put('lonely.br', 'x')
  writeFileSync(path.join(root, 'secret.txt'), 'do not serve')
  symlinkSync(path.join(root, 'secret.txt'), path.join(dist, 'link.txt')); symlinkSync(root, path.join(dist, 'up'))
  store = openStore(':memory:')
  app = createApp({ store, dist, now, secret: 's' })
  eve = person(app, '10.0.0.1')
  server = createAdaptorServer({ fetch: app.fetch, overrideGlobalObjects: false }) as Server
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done))
})
afterAll(() => { server.close(); store.close(); rmSync(root, { recursive: true, force: true }) })

/** Straight onto the wire: fetch would tidy the address up first. */
const raw = (url: string, headers: Record<string, string> = {}, method = 'GET') => new Promise<{ status: number; headers: Record<string, string | string[] | undefined>; body: Buffer }>((done, fail) => {
  request({ host: '127.0.0.1', port: (server.address() as AddressInfo).port, path: url, headers, method }, (res) => {
    const parts: Buffer[] = []
    res.on('data', (d) => parts.push(d)).on('end', () => done({ status: res.statusCode!, headers: res.headers, body: Buffer.concat(parts) }))
  }).on('error', fail).end()
})

describe('files', () => {
  it.each([
    ['/assets/app-Ab3dE6gH.js', 'text/javascript; charset=utf-8', /immutable/], ['/assets/style-B_x9-2kQ.css', 'text/css; charset=utf-8', /immutable/], ['/assets/font-C1d2E3f4.woff2', 'font/woff2', /immutable/],
    ['/assets/hero-painting.png', 'image/png', /max-age=3600/], ['/favicon.svg', 'image/svg+xml; charset=utf-8', /max-age=3600/], ['/site.webmanifest', 'application/manifest+json', /max-age=3600/], ['/clip.mp4', 'video/mp4', /max-age=3600/], ['/with%20space%20%C3%A9.txt', 'text/plain; charset=utf-8', /max-age=3600/],
  ])('%s has the right type and the right shelf life', async (url, type, cache) => {
    const res = await raw(url)
    expect([res.status, res.headers['content-type'], res.headers['x-content-type-options']]).toEqual([200, type, 'nosniff'])
    expect(res.headers['cache-control']).toMatch(cache)
    expect(res.headers['content-security-policy']).toMatch(/script-src 'self'/)
  })

  it('come precompressed when the build made that and the browser can read it', async () => {
    const js = '/assets/app-Ab3dE6gH.js'
    const br = await raw(js, { 'accept-encoding': 'gzip, deflate, br' }), gz = await raw(js, { 'accept-encoding': 'gzip' }), no = await raw(js), none = await raw(js, { 'accept-encoding': 'br;q=0, gzip;q=0' })
    expect([br, gz, no, none].map((r) => r.headers['content-encoding'])).toEqual(['br', 'gzip', undefined, undefined])
    expect([brotliDecompressSync(br.body), gunzipSync(gz.body), no.body, none.body].map(String)).toEqual([SCRIPT, SCRIPT, SCRIPT, SCRIPT])
    for (const r of [br, gz, no]) expect([r.headers.vary, r.headers['content-length'], r.headers['content-type']]).toEqual(['Accept-Encoding', String(r.body.length), 'text/javascript; charset=utf-8'])
  })

  it('are compressed on the spot when the build did not, but pictures and films are left alone', async () => {
    const css = await raw('/assets/style-B_x9-2kQ.css', { 'accept-encoding': 'gzip, br' })
    expect([css.headers['content-encoding'], gunzipSync(css.body).toString()]).toEqual(['gzip', CSS])
    expect((await raw('/clip.mp4', { 'accept-encoding': 'gzip, br' })).headers['content-encoding']).toBeUndefined()
  })

  it('are found small outside assets too, as the build leaves them', async () => {
    const svg = '<svg>' + '<g/>'.repeat(400) + '</svg>', list = JSON.stringify({ name: 'Vaninci', icons: Array(60).fill('/icon.png') })
    for (const [name, body] of [['logo.svg', svg], ['app.webmanifest', list]] as const) { put(name, body); put(name + '.br', brotliCompressSync(body)); put(name + '.gz', gzipSync(body)) }
    finish()
    await raw('/')
    for (const [name, body, type] of [['/logo.svg', svg, 'image/svg+xml; charset=utf-8'], ['/app.webmanifest', list, 'application/manifest+json']] as const) {
      const br = await raw(name, { 'accept-encoding': 'gzip, deflate, br, zstd' }), gz = await raw(name, { 'accept-encoding': 'gzip' })
      expect([br.headers['content-encoding'], br.headers['content-type'], brotliDecompressSync(br.body).toString() === body]).toEqual(['br', type, true])
      expect([gz.headers['content-encoding'], gunzipSync(gz.body).toString() === body]).toEqual(['gzip', true])
      expect((await raw(name + '.br')).status).toBe(404)
    }
  })

  it('answer HEAD with the size and no body', async () => {
    const res = await raw('/clip.mp4', {}, 'HEAD')
    expect([res.status, res.headers['content-length'], res.headers['accept-ranges'], res.body.length]).toEqual([200, '5000', 'bytes', 0])
  })

  it('answer a range, which Safari needs for film', async () => {
    const get = async (range: string, more = {}) => { const r = await raw('/clip.mp4', { range, ...more }); return [r.status, r.headers['content-range'], r.body.length, r.body[0]] }
    expect(await get('bytes=0-1')).toEqual([206, 'bytes 0-1/5000', 2, 0])
    expect(await get('bytes=300-399')).toEqual([206, 'bytes 300-399/5000', 100, 300 & 255])
    expect(await get('bytes=4990-')).toEqual([206, 'bytes 4990-4999/5000', 10, 4990 & 255])
    expect(await get('bytes=-10')).toEqual([206, 'bytes 4990-4999/5000', 10, 4990 & 255])
    expect(await get('bytes=4000-99999')).toEqual([206, 'bytes 4000-4999/5000', 1000, 4000 & 255])
    expect(await get('bytes=5000-')).toEqual([416, 'bytes */5000', 0, undefined])
    for (const odd of ['bytes=9-3', 'bytes=0-1,5-6', 'bytes=-', 'lines=1-2', 'bytes=a-b']) expect((await get(odd)).slice(0, 3), odd).toEqual([200, undefined, 5000])
    const tag = String((await raw('/clip.mp4')).headers.etag)
    expect((await get('bytes=0-1', { 'if-range': tag }))[0]).toBe(206)
    expect((await get('bytes=0-1', { 'if-range': '"older"' }))[0]).toBe(200)
  })

  it('are read once, and everybody gets the same copy', async () => {
    const folder = path.join(root, 'once'), given: unknown[] = []
    mkdirSync(folder); writeFileSync(path.join(folder, 'index.html'), '<head></head>'); writeFileSync(path.join(folder, 'clip.mp4'), CLIP); writeFileSync(path.join(folder, 'app.js'), SCRIPT)
    const files = openDist(folder, now), ask = (headers: Record<string, string>) => ({ req: { method: 'GET', header: (name: string) => headers[name] } }) as unknown as Context
    rmSync(folder, { recursive: true })
    vi.stubGlobal('Response', class { constructor(body: unknown) { given.push(body) } })
    for (const _ of [1, 2]) { await sendFile(ask({}), files.find('/clip.mp4')!); await sendFile(ask({}), files.find('/app.js')!); await sendFile(ask({ 'accept-encoding': 'gzip' }), files.find('/app.js')!); await sendFile(ask({ range: 'bytes=10-19' }), files.find('/clip.mp4')!) }
    vi.unstubAllGlobals()
    const [film, script, small, part] = given as Buffer[]
    expect([given[4] === film, given[5] === script, given[6] === small]).toEqual([true, true, true])
    expect([CLIP.equals(film!), script!.toString(), gunzipSync(small!).toString()]).toEqual([true, SCRIPT, SCRIPT])
    expect([part!.length, part!.buffer === film!.buffer]).toEqual([10, true]) // a window on the film, not a piece cut out of it
  })

  it('are checked again by tag', async () => {
    const { headers } = await raw('/favicon.svg')
    const again = await raw('/favicon.svg', { 'if-none-match': String(headers.etag) })
    expect([again.status, again.body.length, again.headers.etag]).toEqual([304, 0, headers.etag])
  })
})

describe('nothing outside dist', () => {
  it.each(['/../secret.txt', '/assets/../../secret.txt', '/%2e%2e/secret.txt', '/..%2fsecret.txt', '/..%5csecret.txt', '/..\\secret.txt', '/assets/%2e%2e%2f%2e%2e%2fsecret.txt', '//secret.txt', '/%00', '/index.html%00.txt', '/link.txt', '/up/secret.txt', '/.vite/manifest.json', '/.DS_Store', '/assets/.env', '/lonely.br', '/assets/app-Ab3dE6gH.js.br', '/assets', '/%E0%A4%A', '/__proto__', '/constructor'])(
    '%s', async (url) => {
      const res = await raw(url)
      expect([400, 404]).toContain(res.status)
      expect(res.body.toString()).not.toContain('do not serve')
    })
})

describe('pages from dist', () => {
  /** What the build writes: the name of the page is on its root element. */
  const build = (name: string) => put(name + '.html', `<html><head><title>${name}</title></head><body><div id="root" data-page="${name}">first view</div></body></html>`)
  const page = async (url: string) => { const res = await raw(url); return [res.status, /data-page="(\w+)"/.exec(res.body.toString())?.[1]] }

  it('are all index.html when the build made nothing else', async () => {
    build('index'); finish()
    const { id } = await eve.publish()
    for (const [url, status] of [['/', 200], ['/gallery', 200], ['/masters', 200], ['/privacy', 200], ['/credits', 200], ['/a/' + id, 200], ['/a/unknown', 404], ['/nope', 404]] as const) expect(await page(url), url).toEqual([status, 'index'])
  })

  it('are pages of their own when the build made them', async () => {
    for (const name of ['index', 'gallery', 'masters', 'privacy', 'credits', 'art', 'lost']) build(name)
    finish()
    const { id } = await eve.publish()
    for (const [url, name] of [['/', 'index'], ['/gallery', 'gallery'], ['/gallery/?sort=loved', 'gallery'], ['/masters', 'masters'], ['/privacy', 'privacy'], ['/credits', 'credits'], ['/a/' + id, 'art']] as const) expect(await page(url), url).toEqual([200, name])
    // A drawing that is gone keeps its frame, which has its own words for that. Any other unknown address gets the page that says so, never the studio.
    for (const url of ['/a/unknown', '/a/' + 'x'.repeat(40)]) expect(await page(url), url).toEqual([404, 'art'])
    for (const url of ['/nope', '/lost', '/art', '/index', '/a', '/a/', '/a/x', '/a/' + 'x'.repeat(41), '/a/x/y', '/a/%00abc', '/GALLERY', '/gallery/x']) expect(await page(url), url).toEqual([404, 'lost'])
    // Only at their address, never as files.
    for (const name of ['index', 'gallery', 'masters', 'privacy', 'credits', 'art', 'lost']) expect(await page(`/${name}.html`), name).toEqual([404, undefined])
    const lost = (await raw('/nope')).body.toString()
    expect([lost.includes('<title>Nothing hangs here | Vaninci</title>'), lost.includes('canonical'), lost.includes('id="boot"')]).toEqual([true, false, false])
  })

  it('carry the picture of the house as soon as a build has it', async () => {
    expect((await raw('/')).body.toString()).not.toContain('og:image')
    put('card.jpg', 'a picture'); finish()
    const { port } = server.address() as AddressInfo
    expect((await raw('/')).body.toString()).toContain(`<meta property="og:image" content="http://127.0.0.1:${port}/card.jpg" />`)
    const card = await raw('/card.jpg')
    expect([card.status, card.headers['content-type'], card.headers['cache-control']]).toEqual([200, 'image/jpeg', 'public, max-age=3600'])
  })

  it('follow a new build without a restart', async () => {
    put('index.html', '<html><head><title>Second build</title></head><body></body></html>'); put('assets/app-Zz9yX8wV.js', 'new')
    finish()
    expect((await raw('/')).body.toString()).toContain('Second build')
    expect((await raw('/assets/app-Zz9yX8wV.js')).body.toString()).toBe('new')
  })

  it('keep the last build, and keep it whole, until the next one has been written to the end', async () => {
    const page = readFileSync(path.join(dist, 'index.html')), get = async (url: string) => { const r = await raw(url); return [r.status, r.body.toString()] }
    rmSync(path.join(dist, 'index.html')); rmSync(path.join(dist, 'assets/app-Zz9yX8wV.js'))
    expect([(await get('/'))[0], await get('/assets/app-Zz9yX8wV.js')]).toEqual([200, [200, 'new']])
    put('assets/slow-Qq1wW2eE.js', 'half'); put('index.html', page); finish(0)
    expect([(await get('/'))[0], await get('/assets/app-Zz9yX8wV.js'), (await get('/assets/slow-Qq1wW2eE.js'))[0]]).toEqual([200, [200, 'new'], 404])
    put('assets/slow-Qq1wW2eE.js', SCRIPT); later += 3000
    expect([(await get('/'))[0], (await get('/assets/app-Zz9yX8wV.js'))[0], await get('/assets/slow-Qq1wW2eE.js')]).toEqual([200, 404, [200, SCRIPT]])
  })

  it('are read a second time when the server started before the build was done', async () => {
    const folder = path.join(root, 'early'), file = path.join(folder, 'app.js')
    mkdirSync(folder); writeFileSync(path.join(folder, 'index.html'), '<head></head>'); writeFileSync(file, 'half')
    let wait = 0
    const ben = person(createApp({ store, dist: folder, now: () => Date.now() + wait, secret: 's' }), '10.0.0.2'), script = async () => { await ben.get('/'); return (await ben.get('/app.js')).text() }
    expect(await script()).toBe('half')
    writeFileSync(file, 'whole') // no name in the folder changes, so neither does its time
    wait = 3000
    expect(await script()).toBe('whole')
  })

  it('are written once and then cost nothing; writing one comes out of the allowance', async () => {
    const at = (n: number) => person(app, '10.0.0.5', `http://name${n}.test`), seen = new Set<number>()
    for (let i = 0; i < 400; i++) for (const url of ['/masters', '/gallery', '/nope']) seen.add((await at(0).get(url)).status)
    expect([...seen]).toEqual([200, 404])
    // The name of the site stands in the page, so every made-up name asks for a page of its own.
    let n = 1, res = await at(n).get('/masters')
    while (res.status === 200 && n < 400) res = await at(++n).get('/masters')
    const html = await res.text()
    expect([res.status, n < 400, Number(res.headers.get('retry-after')) > 0, html.includes('data-page="masters"'), html.includes('canonical')]).toEqual([429, true, true, true, false])
    expect((await at(0).get('/masters')).status).toBe(200)
  })

  it('say so when there is no build', async () => {
    const res = await person(createApp({ store, dist: path.join(root, 'nowhere'), secret: 's' }), '10.0.0.1').get('/')
    expect([res.status, await res.text()]).toEqual([503, expect.stringMatching(/npm run build/)])
  })
})
/** The build is done: index.html has a new time, and since then a while has passed. */
const finish = (ago = 5000) => { later += 60_000; utimesSync(path.join(dist, 'index.html'), new Date(), new Date(now() - ago)) }
