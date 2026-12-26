/** The plugin inside a real Vite server, on a small site of its own. */
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { createServer, type ViteDevServer } from 'vite'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { vaninciServer } from '../server/dev.ts'
import { doodle } from '../server/testkit.ts'

const root = mkdtempSync(path.join(tmpdir(), 'vaninci-test-'))
const put = (name: string, body: string) => { const f = path.join(root, name); mkdirSync(path.dirname(f), { recursive: true }); writeFileSync(f, body) }
let vite: ViteDevServer, home: string

beforeAll(async () => {
  put('index.html', '<!doctype html><html><head><title>Vaninci: dev</title><meta name="description" content="Dev words" /></head><body><div id="root"></div><script type="module" src="/src/main.ts"></script></body></html>')
  put('src/main.ts', 'const n: number = 1; console.log(n)')
  put('tools/lab.html', '<!doctype html><html><head><title>Lab</title></head><body>lab</body></html>')
  put('public/favicon.svg', '<svg/>')
  put('public/card.jpg', 'a picture')
  vite = await createServer({ root, configFile: false, logLevel: 'silent', plugins: [vaninciServer()], server: { port: 0, host: '127.0.0.1', ws: false }, optimizeDeps: { noDiscovery: true } })
  await vite.listen()
  home = vite.resolvedUrls!.local[0]!.replace(/\/$/, '')
})
afterAll(async () => { await vite.close(); rmSync(root, { recursive: true, force: true }) })
const page = (url: string, accept = 'text/html') => fetch(home + url, { headers: { accept } })

describe('npm run dev', () => {
  it('opens no database before somebody asks for one', () => expect(existsSync(path.join(root, '.data'))).toBe(false))

  it('answers the gallery from the same address', async () => {
    const list = await fetch(home + '/api/art')
    expect([list.status, await list.json()]).toEqual([200, expect.objectContaining({ items: expect.any(Array) })]) // empty, or our own drawings
    expect(list.headers.get('x-content-type-options')).toBe('nosniff')
    expect((await fetch(home + '/api/nope')).status).toBe(404)
    expect((await fetch(home + '/og/nope.jpg')).status).toBe(404)
  })

  it('fills in pages, and Vite still adds its own scripts', async () => {
    const res = await fetch(home + '/api/art', { method: 'POST', headers: { origin: home, 'content-type': 'application/json' }, body: JSON.stringify({ title: 'Dev $& </script>', by: 'Ada', artist: 'monet', mode: 'giverny', imagination: 1, data: await doodle() }) })
    expect(res.status).toBe(201)
    const { id } = await res.json() as { id: string }, art = await page(`/a/${id}?x=1`), html = await art.text()
    expect([art.status, art.headers.get('content-type')]).toEqual([200, 'text/html; charset=utf-8'])
    expect(html).toContain('<title>Dev $&#38; &#60;/script&#62; by Ada | Vaninci</title>')
    expect(html).toContain('/@vite/client')
    expect(html).toContain('src="/src/main.ts"')
    expect(JSON.parse(/id="boot">(.*?)<\/script>/.exec(html)![1]!)).toMatchObject({ id, title: 'Dev $& </script>' })
    const wall = await (await page('/gallery')).text()
    expect(JSON.parse(/id="boot">(.*?)<\/script>/.exec(wall)![1]!).items[0].id).toBe(id)
    const csp = art.headers.get('content-security-policy')!
    for (const rule of ["script-src 'self' 'unsafe-inline'", "style-src 'self' 'unsafe-inline'", "connect-src 'self' ws:", "font-src 'self';", "frame-ancestors 'none'"]) expect(csp).toContain(rule)
  })

  it('knows the studio, and says 404 with the page for what is not there', async () => {
    const studio = await page('/')
    expect([studio.status, /<title>(.*?)</.exec(await studio.text())?.[1]]).toEqual([200, 'Vaninci: dev'])
    const privacy = await page('/privacy'), html = await privacy.text()
    expect([privacy.status, html.includes('<title>Privacy | Vaninci</title>'), html.includes(`content="${home}/card.jpg"`)]).toEqual([200, true, true])
    expect((await page('/card.jpg', '*/*')).headers.get('content-type')).toBe('image/jpeg')
    for (const url of ['/nope', '/a/nothing', '/gallery/x']) { const res = await page(url); expect([res.status, (await res.text()).includes('id="root"')], url).toEqual([404, true]) }
  })

  it('leaves everything else to Vite', async () => {
    const lab = await page('/tools/lab.html'), labText = await lab.text()
    expect([lab.status, labText.includes('/@vite/client'), labText.includes('og:title'), lab.headers.get('content-security-policy')]).toEqual([200, true, false, null])
    expect(await (await page('/index.html')).text()).not.toContain('og:title')
    expect(await (await page('/src/main.ts', '*/*')).text()).toContain('const n = 1')
    expect((await page('/favicon.svg', '*/*')).headers.get('content-type')).toBe('image/svg+xml')
    expect((await page('/@vite/client', '*/*')).status).toBe(200)
  })

  it('closes the database with the server', async () => {
    expect(existsSync(path.join(root, '.data/vaninci.db-wal'))).toBe(true)
    await vite.close()
    expect(existsSync(path.join(root, '.data/vaninci.db-wal'))).toBe(false)
  })
})
