import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { createApp } from '../server/app.ts'
import { build, bundleWorker, headersFile, homeIn, readSettings, THERE, WORKER } from '../server/cloudflare/build.ts'
import { assets, cache, state, storage } from '../server/cloudflare/testkit.ts'
import type { Env, Fetcher } from '../server/cloudflare/types.ts'
import { openStore, type Store } from '../server/store.ts'
import { base64, doodle, jpeg, person } from '../server/testkit.ts'

vi.mock('cloudflare:workers', () => ({ DurableObject: class {} }))

const home = 'https://vaninci.test', root = mkdtempSync(path.join(tmpdir(), 'vaninci-test-')), dist = path.join(root, 'dist'), out = path.join(root, 'out')
const page = (name: string) => `<html><head><title>${name} of the build</title><meta name="description" content="Words of ${name}" /></head><body><div id="root" data-page="${name}"></div></body></html>`
let store: Store, eve: ReturnType<typeof person>, made: Awaited<ReturnType<typeof build>>

beforeAll(async () => {
  mkdirSync(path.join(dist, 'assets'), { recursive: true }); mkdirSync(path.join(root, 'cards'))
  for (const name of ['index', 'gallery', 'masters', 'privacy', 'credits', 'art', 'lost']) writeFileSync(path.join(dist, name + '.html'), page(name))
  for (const [name, body] of [['assets/app-Ab3dE6gH.js', 'code'], ['assets/app-Ab3dE6gH.js.br', 'x'], ['assets/app-Ab3dE6gH.js.gz', 'x'], ['favicon.svg', '<svg/>'], ['card.jpg', 'jpg'], ['robots.txt', 'x'], ['sw.js', 'x'], ['site.webmanifest', '{}'], ['.DS_Store', 'x']] as const) writeFileSync(path.join(dist, name), body)
  const data = await doodle(), art = { artist: 'monet', mode: 'giverny', imagination: 0.5, data }
  writeFileSync(path.join(root, 'seeds.json'), JSON.stringify([{ ...art, title: 'Pond' }, { ...art, title: 'Bridge' }]))
  store = openStore(':memory:')
  eve = person(createApp({ store, dist, secret: 's', home, now: () => Infinity }), '10.0.0.1')
  const { fixedId } = await import('../server/keys.ts')
  writeFileSync(path.join(root, 'cards', fixedId('monet Pond') + '.jpg'), jpeg({ w: 600, h: 480 }))
  made = await build({ dist, out, home, seeds: path.join(root, 'seeds.json') })
})
afterAll(() => { store.close(); rmSync(root, { recursive: true, force: true }); vi.unstubAllGlobals() })
const site = (name: string) => readFileSync(path.join(out, 'site', name), 'utf8')

/** What Cloudflare makes of _headers for an address, as its documentation has it: every rule that fits, and twice the same header is joined. */
function headersFor(url: string) {
  const found: Record<string, string> = {}
  let fits = false
  for (const line of site('_headers').split('\n')) {
    if (line && !line.startsWith(' ')) fits = line.endsWith('*') ? url.startsWith(line.slice(0, -1)) : url === line
    else if (fits && line) { const [, name, value] = /^ {2}([\w-]+): (.*)$/.exec(line)!; found[name!] = found[name!] ? `${found[name!]}, ${value}` : value! }
  }
  return found
}

describe('what is handed to Cloudflare', () => {
  it('has the still pages word for word as our own server sends them', async () => {
    for (const [url, file] of [['/', 'index'], ['/masters', 'masters'], ['/privacy', 'privacy'], ['/credits', 'credits'], ['/nothing/here', '404']] as const) {
      const html = await (await eve.get(url)).text()
      expect(site(file + '.html'), url).toBe(html)
      if (file !== '404') expect(html).toContain(`<meta property="og:url" content="${home}${url}" />`)
    }
    expect(site('masters.html')).toContain(`<meta property="og:image" content="${home}/card.jpg" />`)
  })

  it('has the headers and shelf lives of our own server for every file', async () => {
    const urls = ['/', '/masters', '/privacy', '/credits', '/assets/app-Ab3dE6gH.js', '/favicon.svg', '/card.jpg', '/robots.txt', '/sw.js', '/site.webmanifest'], ours = ['cache-control', 'content-security-policy', 'x-content-type-options', 'referrer-policy', 'permissions-policy', 'cross-origin-opener-policy']
    for (const url of urls) {
      const res = await eve.get(url)
      expect(res.status, url).toBe(200)
      // but for one: our own server never says that a missing file is missing for a year, Cloudflare would
      expect(headersFor(url), url).toEqual({ ...Object.fromEntries(ours.map((name) => [name, res.headers.get(name)])), ...(url.startsWith('/assets/') && { 'cache-control': 'no-cache' }) })
    }
    // A header that http.ts learns one day has to be in this list too.
    expect(Object.keys(headersFor('/')).sort()).toEqual([...ours].sort())
    expect([...(await eve.get('/')).headers.keys()].filter((name) => !['content-type', 'etag', 'vary'].includes(name)).sort()).toEqual([...ours].sort())
  })

  it('has every file once, and the pages we fill in ourselves not as pages', () => {
    const files = (readdirSync(path.join(out, 'site'), { recursive: true }) as string[]).filter((f) => /\.|_/.test(f)).sort()
    expect(files.filter((f) => !f.startsWith('behind'))).toEqual(['404.html', '_headers', 'assets/app-Ab3dE6gH.js', 'card.jpg', 'credits.html', 'favicon.svg', 'index.html', 'masters.html', 'privacy.html', 'robots.txt', 'site.webmanifest', 'sw.js'])
    expect([site('behind/gallery.txt'), site('behind/art.txt'), files.filter((f) => f.endsWith('.jpg')).length]).toEqual([page('gallery'), page('art'), 2])
    expect(JSON.parse(site('behind/first.json')).map((a: { title: string; by: string }) => [a.title, a.by])).toEqual([['Bridge', 'Vaninci'], ['Pond', 'Vaninci']])
    expect(made).toMatchObject({ first: 2, rules: 11 })
    // Whatever lies beside the Worker is sent along with it.
    expect([readdirSync(out).sort(), readdirSync(path.dirname(path.join(out, WORKER)))]).toEqual([['site', 'worker'], ['index.js']])
  })

  it('stays within what Cloudflare takes', () => {
    expect(() => headersFile(Array.from({ length: 100 }, (_, i) => [`/${i}`, 'no-cache']))).toThrow(/101 rules/)
    expect(() => headersFile([['/x', 'y'.repeat(2000)]])).toThrow(/characters/)
  })

  it('needs a finished build', async () => {
    await expect(build({ dist: path.join(root, 'cards'), out, home })).rejects.toThrow(/npm run build/)
    expect(site('index.html')).toContain('data-page="index"') // and what was there before is still there
  })
})

describe('the Worker in one file', () => {
  it('imports nothing that Cloudflare may not have', async () => {
    const { code, imports } = await bundleWorker()
    expect([...new Set(imports)].sort()).toEqual(THERE)
    // No way around it either.
    expect(code).not.toMatch(/\bprocess\.|getBuiltinModule|\brequire\(|__dirname|import\.meta/)
    for (const node of ['node:fs', 'node:sqlite', 'node:zlib', 'node:http', 'node:net']) expect(code).not.toContain(node)
    expect(Buffer.byteLength(code)).toBeLessThan(500_000) // it may have 3 MB, but it is read anew at every start
  })

  it('runs as it is, with what the build put beside it', async () => {
    const { default: worker, Gallery } = await import(/* @vite-ignore */ pathToFileURL(path.join(out, WORKER)).href) as { default: { fetch: (r: Request, env: Env, ctx: object) => Promise<Response> }; Gallery: new (state: object, env: Env) => Fetcher & { alarm: () => Promise<void> } }
    const files = Object.fromEntries((readdirSync(path.join(out, 'site'), { recursive: true }) as string[]).filter((f) => /\.\w+$/.test(f)).map((f) => ['/' + f, new Uint8Array(readFileSync(path.join(out, 'site', f)))]))
    const env: Env = { ASSETS: assets(files), GALLERY: { idFromName: (n) => n, get: () => object }, SITE_URL: home }, object = new Gallery(state(storage()), env)
    vi.stubGlobal('caches', { default: cache() })
    const ada = person({ request: (url, init) => worker.fetch(new Request(url, init), env, { waitUntil: () => {} }) }, '', home)
    const { id } = await ada.publish({ preview: base64(jpeg()) }), wall = await (await ada.get('/gallery')).text()
    expect(wall).toContain('data-page="gallery"')
    expect(JSON.parse(/id="boot">(.*?)<\/script>/.exec(wall)![1]!).items.map((a: { title: string }) => a.title)).toEqual(['Sunny house', 'Pond', 'Bridge'])
    expect([(await ada.get('/a/' + id)).status, (await ada.get(`/og/${id}.jpg`)).status, (await ada.get('/nothing')).status]).toEqual([200, 200, 404])
    await object.alarm()
    await object.alarm()
  })
})

describe('wrangler.jsonc', () => {
  const text = readFileSync(new URL('../wrangler.jsonc', import.meta.url), 'utf8'), settings = readSettings(text) as any
  const filled = (pattern: string, SITE_URL: string) => `{\n  // a comment\n  "routes": [{ "pattern": "${pattern}" }],\n  "vars": { "SITE_URL": "${SITE_URL}" }\n}`

  it('says the same address in both places', () => {
    expect([settings.vars.SITE_URL, settings.vars.MAX_MB]).toEqual([`https://${settings.routes[0].pattern}`, expect.stringMatching(/^\d+$/)])
    expect(homeIn(filled('vaninci.test', 'https://vaninci.test/'))).toBe('https://vaninci.test')
    for (const [pattern, url] of [['example.org', 'https://example.org'], ['vaninci.test', 'https://example.org'], ['example.org', 'https://vaninci.test'], ['vaninci.test', 'http://vaninci.test'], ['vaninci.test', 'vaninci.test'], ['', '']] as const) expect(() => homeIn(filled(pattern, url)), url).toThrow(/two places/)
  })

  it('is looked at before the long build', () => {
    // There is no npm on this path, so nothing can be built here, whatever the file says by now.
    const { status, stderr } = spawnSync(process.execPath, ['server/cloudflare/build.ts'], { cwd: path.join(import.meta.dirname, '..'), env: { PATH: '' }, encoding: 'utf8' })
    expect([status, stderr.trim()]).toEqual([1, expect.stringMatching(settings.routes[0].pattern === 'example.org' ? /^Write the address of the site into wrangler\.jsonc first.*$/ : /^The site could not be built\.$/)])
  })

  it('names what the build makes and what the Worker calls it', async () => {
    const { code } = await bundleWorker()
    expect([settings.main, settings.assets.directory, settings.assets.binding, settings.durable_objects.bindings]).toEqual(['.cloudflare/' + WORKER, '.cloudflare/site', 'ASSETS', [{ name: 'GALLERY', class_name: 'Gallery' }]])
    expect(settings.migrations).toEqual([{ tag: 'v1', new_sqlite_classes: ['Gallery'] }])
    expect(code).toMatch(/export \{\s*Gallery,/)
  })

  it('asks the Worker first for everything it answers, and for no file', () => {
    const asks = (url: string) => settings.assets.run_worker_first.some((r: string) => (r.endsWith('/*') ? url.startsWith(r.slice(0, -1)) : url === r))
    for (const url of ['/api', '/api/art', '/og/x.jpg', '/a/abcd', '/a/abcd/', '/gallery', '/gallery/']) expect(asks(url), url).toBe(true)
    for (const url of ['/', '/masters', '/privacy', '/credits', '/assets/x.js', '/card.jpg', '/sw.js', '/apple-touch-icon.png']) expect(asks(url), url).toBe(false)
  })

  it('writes down nobody’s address and opens no second door', () => {
    expect([settings.observability, settings.workers_dev, settings.preview_urls, settings.send_metrics]).toEqual([{ enabled: false }, false, false, false])
  })
})
