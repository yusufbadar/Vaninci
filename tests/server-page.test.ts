import { gunzipSync } from 'node:zlib'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createApp, type Options } from '../server/app.ts'
import { openStore, type Store } from '../server/store.ts'
import { base64, doodle, effort, HOME, jpeg, person } from '../server/testkit.ts'

const SHELL = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <title>Vaninci: doodles &amp; masters</title>
    <meta name="description" content="Draw on the &quot;left&quot;." />
    <meta name="theme-color" content="#fff" />
    <meta property="og:title" content="old" />
    <link rel="canonical" href="https://old.example/" />
    <script type="module" src="/assets/app.js"></script>
  </head>
  <body><div id="root"><p>Hello</p></div></body>
</html>`

let store: Store
beforeEach(() => { store = openStore(':memory:') })
afterEach(() => store.close())
const open = (options: Partial<Options> = {}) => createApp({ store, secret: 's', now: () => 1000, shell: () => SHELL, ...options })
const boot = (html: string) => { const m = /<script type="application\/json" id="boot">(.*?)<\/script>/s.exec(html); return m && JSON.parse(m[1]!) }
const count = (html: string, what: string) => html.split(what).length - 1
/** What a browser or a link card would read from a tag: every entity once, in one go. */
const plain = (s = '') => s.replace(/&(#\d+|\w+);/g, (_, e: string) => (e.startsWith('#') ? String.fromCharCode(Number(e.slice(1))) : ({ quot: '"', lt: '<', gt: '>', amp: '&' })[e]!))
const meta = (html: string, name: string) => plain(new RegExp(`<meta (?:name|property)="${name}" content="([^"]*)"`).exec(html)?.[1])
const title = (html: string) => plain(/<title>([^<]*)<\/title>/.exec(html)?.[1])
const canonical = (html: string) => plain(/<link rel="canonical" href="([^"]*)"/.exec(html)?.[1])

describe('/a/:id', () => {
  it('has its own title, link card and data', async () => {
    const app = open(), ada = person(app, '10.0.0.1'), { id } = await ada.publish({ title: 'Sunny house', by: 'Ada', artist: 'monet', preview: base64(jpeg({ w: 1000, h: 800 })) })
    const res = await ada.get('/a/' + id), html = await res.text()
    expect([res.status, res.headers.get('content-type'), res.headers.get('cache-control')]).toEqual([200, 'text/html; charset=utf-8', 'no-cache'])
    expect(title(html)).toBe('Sunny house by Ada | Vaninci')
    expect(meta(html, 'description')).toContain('Claude Monet')
    expect(canonical(html)).toBe(`${HOME}/a/${id}`)
    expect([meta(html, 'og:title'), meta(html, 'og:url'), meta(html, 'og:site_name'), meta(html, 'og:type')]).toEqual(['Sunny house by Ada', `${HOME}/a/${id}`, 'Vaninci', 'article'])
    expect([meta(html, 'og:image'), meta(html, 'og:image:width'), meta(html, 'og:image:height'), meta(html, 'og:image:type')]).toEqual([`${HOME}/og/${id}.jpg`, '1000', '800', 'image/jpeg'])
    expect(meta(html, 'og:image:alt')).toContain('Sunny house')
    expect([meta(html, 'twitter:card'), meta(html, 'twitter:title'), meta(html, 'twitter:image')]).toEqual(['summary_large_image', 'Sunny house by Ada', `${HOME}/og/${id}.jpg`])
    expect(meta(html, 'twitter:description')).toBe(meta(html, 'og:description'))
    expect(boot(html)).toEqual(await (await ada.get('/api/art/' + id)).json())
    for (const once of ['<title>', 'name="description"', 'rel="canonical"', 'og:title', 'id="boot"', '</head>', '</body>']) expect(count(html, once), once).toBe(1)
    expect(html).toContain('<div id="root"><p>Hello</p></div>')
    expect(html).toContain('<meta name="theme-color" content="#fff" />')
    expect(html).not.toContain('old')
  })

  it('makes a plain card when there is no name and no picture', async () => {
    const ada = person(open(), '10.0.0.1'), { id } = await ada.publish({ title: 'Boat', by: '' }), html = await (await ada.get('/a/' + id)).text()
    expect([title(html), meta(html, 'twitter:card'), meta(html, 'og:image')]).toEqual(['Boat | Vaninci', 'summary', ''])
  })

  it.each([
    ['</title><script>alert(1)</script>', '"><img src=x onerror=alert(1)>'],
    ['</script><script>alert(1)//', "' onmouseover='alert(1)"],
    ['<!--<script>', '--></script>'],
    ['$& $1 $` $\' $$', '&lt;b&gt; &amp;'],
    ['</head><body>', '</body></html>'],
  ])('shows %s as text and nothing more', async (nasty, name) => {
    const ada = person(open(), '10.0.0.1'), { id } = await ada.publish({ title: nasty, by: name }), html = await (await ada.get('/a/' + id)).text()
    expect(title(html)).toBe(`${nasty} by ${name} | Vaninci`)
    expect(meta(html, 'og:title')).toBe(`${nasty} by ${name}`)
    expect(boot(html)).toMatchObject({ title: nasty, by: name })
    expect([count(html, '<script'), count(html, '</script>'), count(html, '<img'), count(html, '<!--'), count(html, '</head>'), count(html, '</body>'), count(html, '</title>')]).toEqual([2, 2, 0, 0, 1, 1, 1])
    // In the gallery too.
    const wall = await (await ada.get('/gallery')).text()
    expect([count(wall, '<script'), count(wall, '</script>'), count(wall, '<!--'), boot(wall).items[0].title]).toEqual([2, 2, 0, nasty])
  })

  it('marks every drawing as one of many here, whatever it is called', async () => {
    const ada = person(open(), '10.0.0.1'), { id } = await ada.publish({ title: 'Vaninci: closed for ever', by: '' })
    expect(title(await (await ada.get('/a/' + id)).text())).toBe('Vaninci: closed for ever | Vaninci')
  })

  it('escapes line separators, which end a line in old script parsers', async () => {
    store.add({ id: 'lines', title: 'a\u2028b\u2029c', by: '', artist: 'monet', mode: 'm', imagination: 0, data: await doodle(), remixOf: null, at: 1, key: null, preview: null })
    const html = await (await person(open(), '10.0.0.1').get('/a/lines')).text(), script = html.slice(html.indexOf('id="boot"'))
    expect(script).toContain('a\\u2028b\\u2029c')
    expect(boot(html).title).toBe('a\u2028b\u2029c')
  })

  it('answers 404 with the normal page when a drawing is unknown or hidden, and gives nothing away', async () => {
    const app = open(), ada = person(app, '10.0.0.1'), { id } = await ada.publish({ title: 'Secret title', preview: base64(jpeg()) })
    for (const i of [1, 2, 3]) await person(app, `10.0.1.${i}`).post(`/api/art/${id}/report`, { reason: 'spam' })
    for (const url of ['/a/' + id, '/a/unknown', '/a/', '/a', '/a/x/y', '/a/%3Cscript%3E', '/nope', '/gallery/old', '/GALLERY']) {
      const res = await ada.get(url), html = await res.text()
      expect([res.status, res.headers.get('content-type')], url).toEqual([404, 'text/html; charset=utf-8'])
      expect(html, url).toContain('<div id="root">')
      expect([boot(html), html.includes('Secret title'), meta(html, 'og:image'), canonical(html)], url).toEqual([null, false, '', ''])
    }
  })
})

describe('the other pages', () => {
  it('/ speaks with the words of index.html', async () => {
    const html = await (await person(open(), '10.0.0.1').get('/')).text()
    expect([title(html), meta(html, 'description'), meta(html, 'og:title'), meta(html, 'og:description')]).toEqual(['Vaninci: doodles & masters', 'Draw on the "left".', 'Vaninci: doodles & masters', 'Draw on the "left".'])
    expect([canonical(html), boot(html), count(html, 'og:title'), count(html, '<title>')]).toEqual([HOME + '/', null, 1, 1])
  })

  it('have words of their own', async () => {
    const seen = new Set<string>(), eve = person(open(), '10.0.0.1')
    for (const url of ['/', '/masters', '/gallery', '/privacy', '/credits']) { const html = await (await eve.get(url)).text(); seen.add(title(html)).add(meta(html, 'description')); expect(canonical(html)).toBe(HOME + url) }
    expect(seen.size).toBe(10)
    const words = async (url: string) => { const res = await eve.get(url), html = await res.text(); return [res.status, title(html), meta(html, 'og:title'), meta(html, 'description'), boot(html)] }
    expect(await words('/privacy')).toEqual([200, 'Privacy | Vaninci', 'Privacy', 'No account, no adverts, no trackers. What Vaninci keeps, and what never leaves your browser.', null])
    expect(await words('/credits/')).toEqual([200, 'Credits | Vaninci', 'Credits', 'The open work Vaninci is built on, and the licences it comes with.', null])
  })

  it('/gallery brings the first page along, for the order and artist in the address', async () => {
    const app = open(), ada = person(app, '10.0.0.1')
    for (let i = 0; i < 30; i++) await person(app, `10.3.${i}.1`).publish({ title: `No ${i}`, artist: i % 2 ? 'monet' : 'picasso' })
    const { items } = await (await ada.get('/api/art?limit=48')).json() as { items: { id: string }[] }
    await ada.post(`/api/art/${items[9]!.id}/love`)
    for (const q of ['', '?sort=loved', '?artist=monet', '?sort=loved&artist=monet']) {
      const html = await (await ada.get('/gallery' + q)).text()
      expect(boot(html), q).toEqual(await (await ada.get('/api/art' + q)).json())
      expect(canonical(html)).toBe(HOME + '/gallery')
    }
    const odd = await ada.get('/gallery?sort=old&artist=__proto__&cursor=x&limit=3&utm_source=y')
    expect([odd.status, boot(await odd.text())]).toEqual([200, await (await ada.get('/api/art')).json()])
  })

  it('do not mind a slash at the end', async () => {
    const eve = person(open(), '10.0.0.1')
    for (const url of ['/gallery/', '/masters//']) { const res = await eve.get(url); expect([res.status, canonical(await res.text())]).toEqual([200, HOME + url.replace(/\/+$/, '')]) }
  })

  it('cannot be kept busy with an endless row of slashes', async () => {
    const eve = person(open(), '10.0.0.1')
    // the obvious pattern takes about four seconds here
    expect(await effort(async () => expect((await eve.get('/' + '/'.repeat(100_000) + 'x')).status).toBe(404))).toBeLessThan(1500)
  })

  it('answer 404 without a page for files that are not there', async () => {
    const eve = person(open(), '10.0.0.1')
    for (const url of ['/assets/gone-Ab3dE6gH.js', '/robots.txt', '/wp-login.php', '/favicon.ico']) { const res = await eve.get(url); expect([res.status, res.headers.get('content-type')?.startsWith('text/plain')], url).toEqual([404, true]) }
    expect((await eve.send('POST', '/gallery', {})).status).toBe(404)
  })
})

describe('the picture on a link card', () => {
  const picture = (html: string) => ['og:image', 'og:image:type', 'og:image:width', 'og:image:height', 'og:image:alt', 'twitter:card', 'twitter:image'].map((name) => meta(html, name))
  const card = [HOME + '/card.jpg', 'image/jpeg', '1200', '630', "A doodle of a village at night beside the same scene painted in the manner of Van Gogh", 'summary_large_image', HOME + '/card.jpg']

  it('is the one of the house wherever there is none of its own', async () => {
    const asked: string[] = [], ada = person(open({ has: (file) => { asked.push(file); return file === '/card.jpg' } }), '10.0.0.1')
    const { id } = await ada.publish(), own = await ada.publish({ preview: base64(jpeg({ w: 1000, h: 800 })) })
    for (const url of ['/', '/gallery', '/masters', '/privacy', '/credits', '/a/' + id]) expect(picture(await (await ada.get(url)).text()), url).toEqual(card)
    expect(picture(await (await ada.get('/a/' + own.id)).text())).toEqual([`${HOME}/og/${own.id}.jpg`, 'image/jpeg', '1000', '800', 'A doodle beside the painting made from it: "Sunny house"', 'summary_large_image', `${HOME}/og/${own.id}.jpg`])
    expect(new Set(asked)).toEqual(new Set(['/card.jpg']))
  })

  it('is left out when there is no such file, and on a page that is not there', async () => {
    const none = ['', '', '', '', '', 'summary', '']
    const without = person(open(), '10.0.0.1'), { id } = await without.publish()
    for (const url of ['/', '/gallery', '/privacy', '/a/' + id]) expect(picture(await (await without.get(url)).text()), url).toEqual(none)
    expect(picture(await (await person(open({ has: () => true }), '10.0.0.1').get('/nope')).text())).toEqual(none)
  })

  it('has the address the visitor sees', async () => {
    const eve = person(open({ has: () => true, proxies: 1 }), '10.0.0.1')
    expect(meta(await (await eve.get('/', { 'x-forwarded-proto': 'https', 'x-forwarded-host': 'vaninci.art', 'x-forwarded-for': '1.2.3.4' })).text(), 'og:image')).toBe('https://vaninci.art/card.jpg')
  })
})

describe('every page', () => {
  it('needs nothing from index.html but </head>', async () => {
    const app = open({ shell: () => '<head></head>' }), ada = person(app, '10.0.0.1'), { id } = await ada.publish(), html = await (await ada.get('/a/' + id)).text()
    expect([title(html), boot(html).id, html.endsWith('</head>')]).toEqual(['Sunny house by Ada | Vaninci', id, true])
  })

  it('hands the address to whoever makes the shell', async () => {
    const asked: string[] = [], eve = person(open({ shell: async (p) => { asked.push(p); return SHELL } }), '10.0.0.1')
    await eve.get('/gallery?sort=new'); await eve.get('/')
    expect(asked).toEqual(['/gallery', '/'])
  })

  it('says so when the site has not been built, and an unknown address is still unknown', async () => {
    const eve = person(open({ shell: () => null }), '10.0.0.1'), res = await eve.get('/')
    expect([res.status, await res.text()]).toEqual([503, expect.stringMatching(/npm run build/)])
    expect((await eve.get('/nope')).status).toBe(404)
  })

  it('has a strict policy that still lets the painter work', async () => {
    const csp = (await person(open(), '10.0.0.1').get('/')).headers.get('content-security-policy')!
    const rule = (name: string) => csp.split('; ').find((r) => r.startsWith(name + ' '))
    expect([rule('script-src'), rule('connect-src'), rule('font-src'), rule('worker-src'), rule('img-src'), rule('style-src'), rule('style-src-attr'), rule('frame-ancestors'), rule('base-uri'), rule('object-src')]).toEqual([
      expect.stringMatching(/^script-src 'self' 'wasm-unsafe-eval' 'sha256-[\w+/]{43}='$/), "connect-src 'self'", "font-src 'self'", "worker-src 'self' blob:", "img-src 'self' data: blob:", "style-src 'self'", "style-src-attr 'unsafe-inline'", "frame-ancestors 'none'", "base-uri 'none'", "object-src 'none'"])
  })

  it('is checked again by tag, and compressed', async () => {
    const app = open(), ada = person(app, '10.0.0.1'), { id } = await ada.publish()
    const res = await ada.get('/a/' + id, { 'accept-encoding': 'gzip, br' }), tag = res.headers.get('etag')!
    expect(gunzipSync(Buffer.from(await res.arrayBuffer())).toString()).toContain('</html>')
    expect((await ada.get('/a/' + id, { 'if-none-match': tag })).status).toBe(304)
    await ada.post(`/api/art/${id}/love`)
    expect((await ada.get('/a/' + id, { 'if-none-match': tag })).status).toBe(200)
    const head = await ada.send('HEAD', '/a/' + id)
    expect([head.status, await head.text(), head.headers.get('etag')]).toEqual([200, '', expect.stringContaining('"')])
  })

  it('writes https addresses only when our own proxy says so', async () => {
    const via = { 'x-forwarded-proto': 'https', 'x-forwarded-host': 'vaninci.art', 'x-forwarded-for': '1.2.3.4' }
    const at = async (o: Partial<Options>) => canonical(await (await person(open(o), '10.0.0.1').get('/masters', via)).text())
    expect(await at({})).toBe(HOME + '/masters')
    expect(await at({ proxies: 1 })).toBe('https://vaninci.art/masters')
  })

  it('survives a proxy that passes on rubbish', async () => {
    const eve = person(open({ proxies: 1 }), '10.0.0.1')
    for (const host of ['a b', '', '/', 'http://x', ']', 'x:99999']) {
      const res = await eve.get('/masters', { 'x-forwarded-host': host, 'x-forwarded-proto': 'https', 'x-forwarded-for': 'nonsense' })
      expect([res.status, canonical(await res.text())], host).toEqual([200, 'https://vaninci.test/masters'])
    }
  })

  it('still opens for somebody who asks too often, only without the data', async () => {
    const app = open(), ada = person(app, '10.0.0.1'), { id } = await ada.publish()
    let res = await ada.get('/a/' + id)
    for (let i = 0; i < 2000 && res.status === 200; i++) res = await ada.get('/a/' + id)
    const html = await res.text()
    expect([res.status, Number(res.headers.get('retry-after')) > 0, boot(html), html.includes('<div id="root">')]).toEqual([429, true, null, true])
    expect(await (await ada.get('/')).text()).toContain('<div id="root">')
  })

  it('names the address it was given, whatever the browser asked for', async () => {
    const app = open({ home: 'https://vaninci.example' }), ada = person(app, '10.0.0.1', 'https://vaninci.example'), html = await (await person(app, '10.0.0.2', 'http://10.1.2.3:4321').get('/gallery')).text()
    expect(html).toContain('<link rel="canonical" href="https://vaninci.example/gallery"')
    expect(html).not.toContain('10.1.2.3')
    expect((await ada.publish()).id).toBeTruthy()
    await expect(person(app, '10.0.0.3', 'http://10.1.2.3:4321').publish()).rejects.toThrow(/403/)
  })
})
