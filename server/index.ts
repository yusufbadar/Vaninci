/**
 * Vaninci for visitors: `npm run build`, then `npm start`. Settings come from the environment.
 *   PORT, HOST    where to listen: 4321, on this computer only. HOST=0.0.0.0 lets others in.
 *   DATA_DIR      where the gallery is kept: .data beside this folder. This is what to back up.
 *   ADMIN_KEY     opens the review desk under /api/admin. 16 characters or more.
 *   SITE_URL      the address people type, https://example.org. Links and pictures for other sites point there.
 *   TRUST_PROXY   how many proxies of your own stand in front, usually 1. Without it, everybody behind one counts as one visitor.
 *   MAX_MB        how large the gallery's database may get: 2000. After that nobody can publish, and everything else goes on.
 * Without SITE_URL a proxy has to pass on the name of the site, or nobody can publish: for nginx that is `proxy_set_header Host $host`.
 */
import { existsSync } from 'node:fs'
import { createServer } from 'node:http'
import path from 'node:path'
import { getRequestListener } from '@hono/node-server'
import { admit, PRIVATE, safety } from './http.ts'
import { openSite } from './site.ts'

const { env } = process, port = env.PORT || '4321', host = env.HOST || '127.0.0.1', proxies = env.TRUST_PROXY || '0'
const root = path.dirname(import.meta.dirname), dist = path.join(root, 'dist'), folder = path.resolve(env.DATA_DIR || path.join(root, '.data'))

function giveUp(message: string): never { console.error(message); process.exit(1) }
if (!/^\d{1,5}$/.test(port) || Number(port) > 65535) giveUp(`PORT has to be a number, not "${port}".`)
const home = env.SITE_URL ? (/^https?:$/.test(URL.parse(env.SITE_URL)?.protocol ?? '') ? new URL(env.SITE_URL).origin : giveUp(`SITE_URL has to be an address like https://example.org, not "${env.SITE_URL}".`)) : undefined
if (!/^\d$/.test(proxies)) giveUp('TRUST_PROXY has to be the number of proxies in front of this server, usually 1.')
if (!/^\d{0,9}$/.test(env.MAX_MB ?? '')) giveUp(`MAX_MB has to be a number of megabytes, not "${env.MAX_MB}".`)
if (env.ADMIN_KEY && env.ADMIN_KEY.length < 16) giveUp('ADMIN_KEY is too short. Use at least 16 characters.')
if (env.ADMIN_KEY === 'sixteen-or-more-characters') giveUp('ADMIN_KEY is the example from the README, which everybody can read. Make up your own: openssl rand -hex 24')

const site = await openSite({ folder, dist, adminKey: env.ADMIN_KEY, proxies: Number(proxies), home, room: env.MAX_MB ? Number(env.MAX_MB) * 1_000_000 : undefined }).catch((e: Error) => giveUp(`The gallery in ${folder} could not be opened. ${e.message}`))
const answer = getRequestListener(site.app.fetch, {
  // An address that no parser can read never gets as far as the app.
  errorHandler: () => new Response('This address cannot be read.', { status: 400, headers: { ...safety('/'), ...PRIVATE, 'content-type': 'text/plain; charset=utf-8' } }),
})

let told = proxies !== '0'
// Proxies keep connections open for a minute. Ours stay open a little longer, or a visitor now and then meets one that just closed.
// And whoever needs more than half a minute to say what they want is keeping a place that others need.
const server = createServer({ keepAliveTimeout: 65_000, requestTimeout: 30_000, headersTimeout: 15_000, connectionsCheckingInterval: 5000 }, (req, res) => {
  if (!told && req.headers['x-forwarded-for']) {
    told = true
    console.warn('Visitors seem to come through a proxy, so they all count as one. If the proxy is yours, start with TRUST_PROXY=1.')
  }
  if (admit(req, res)) void answer(req, res)
})
// At the very worst two pages of 0.6 MB wait for each of them. That is 600 MB, which a server with 1 GB survives.
server.maxConnections = 500
// A connection kept open for later is only a courtesy. Those make room before anybody is turned away.
server.on('connection', () => server.getConnections((_e, n) => { if (n > 0.9 * server.maxConnections) server.closeIdleConnections() }))
server.on('error', (e: NodeJS.ErrnoException) => {
  site.close()
  giveUp(e.code === 'EADDRINUSE' ? `Port ${port} is taken. Stop the other program or pick another port, for example PORT=${Number(port) + 1}.` : `Cannot listen on ${host}:${port}. ${e.message}`)
})
server.listen(Number(port), host, () => {
  const at = server.address() as { address: string; port: number; family: string }, name = at.family === 'IPv6' ? `[${at.address}]` : at.address
  console.log(`Vaninci is open at http://${name}:${at.port}${existsSync(path.join(dist, 'index.html')) ? '' : ', but only the API: the pages are not built yet. Run "npm run build".'}`)
})

/** Finishes the answers under way, then closes the database. Whoever takes longer than five seconds is cut off. */
function close() {
  server.close((e) => { if (!e) site.close() })
  // Node closes what is idle now, but not what becomes idle once its answer is out.
  setInterval(() => server.closeIdleConnections(), 100).unref()
  setTimeout(() => server.closeAllConnections(), 5000).unref()
}
process.once('SIGINT', close).once('SIGTERM', close)
