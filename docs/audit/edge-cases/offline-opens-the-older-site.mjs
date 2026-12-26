/**
 * The site is updated, the visitor comes back once and has the new version. Then they come without a connection: what the
 * service worker (src/app/sw.js) opens is the version before the update, because it keeps two and looks into the older one first.
 */
import http from 'node:http'
import { says, siteOf, studio, until, wait } from './kit.mjs'

export default async (page) => {
  const to = new URL(siteOf(page))
  let edition = 1, off = false
  // the site with a mark in its page and in its service worker, so that one build can stand for two
  const server = http.createServer(async (req, res) => {
    if (off) return req.socket.destroy()
    const r = await fetch(to.origin + req.url, { headers: { accept: req.headers.accept ?? '*/*' } })
    let body = Buffer.from(await r.arrayBuffer())
    if (req.url === '/') body = Buffer.from(body.toString().replace('<head>', `<head><meta name="edition" content="${edition}">`))
    if (req.url === '/sw.js') body = Buffer.from(body.toString().replace("'vaninci-' + '", `'vaninci-' + 'edition${edition}-`))
    res.writeHead(r.status, { 'content-type': r.headers.get('content-type') ?? 'text/plain', 'cache-control': 'no-cache' })
    res.end(body)
  })
  await new Promise((r) => server.listen(0, '127.0.0.1', r))
  const site = `http://127.0.0.1:${server.address().port}/`, which = () => page.$eval('meta[name=edition]', (e) => e.content)
  try {
    await studio(page, site)
    if (!(await fetch(`${to.origin}/sw.js`)).ok) return says(false, 'This version of the site keeps nothing for a visit without a connection.')
    await page.evaluate(() => navigator.serviceWorker.register('/sw.js'))
    if (!await until(page, () => navigator.serviceWorker.controller, 20_000)) return says(true, 'The service worker did not start.')
    edition = 2
    await studio(page, site)
    const online = await which()
    await page.evaluate(async () => { await (await navigator.serviceWorker.getRegistration()).update() })
    const updated = await until(page, async () => { const r = await navigator.serviceWorker.getRegistration(); return (await caches.keys()).some((k) => k.includes('edition2')) && !r.installing && !r.waiting }, 20_000)
    if (!updated) throw new Error('No second version was kept. If src/app/sw.js names its cache in another way now, change the line with "edition" above.')
    await wait(1000)
    off = true
    server.closeAllConnections()
    await studio(page, site)
    const without = await which()
    return says(without !== '2', `After the update the visitor sees version ${online}. Without a connection version ${without} opens.`)
  } finally { server.closeAllConnections(); server.close() }
}
