/**
 * The gallery inside `npm run dev`: /api and /og answer, and pages come with their title, link card and data, as `npm start`
 * sends them. Everything else stays with Vite: files, hot reloading, and .html pages that have an address of their own.
 * Change something under server/ and the next request uses it.
 */
import { existsSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { getRequestListener } from '@hono/node-server'
import type { Connect, Plugin, ViteDevServer } from 'vite'
import type { openSite } from './site.ts'

type Site = Awaited<ReturnType<typeof openSite>>
const SITE = path.join(import.meta.dirname, 'site.ts')

/** Vite writes small scripts and styles into the page and talks over a socket. The rest stays as strict as for visitors, so that a slip shows here first. (A fingerprint in the policy would switch 'unsafe-inline' off again.) */
const loosen = (policy: string) => policy.replace(/ 'sha256-[^']+'/g, '').replace("script-src 'self'", "script-src 'self' 'unsafe-inline'").replace("style-src 'self'", "style-src 'self' 'unsafe-inline'").replace("connect-src 'self'", "connect-src 'self' ws:")

/** Opened when somebody first needs it, and through Vite: after an edit it hands out a new module, and we move over to that. */
function opener(server: ViteDevServer) {
  const { root, publicDir } = server.config, folder = path.resolve(root, process.env.DATA_DIR || '.data')
  const shell = async (url: string) => server.transformIndexHtml('/index.html', await readFile(path.join(root, 'index.html'), 'utf8'), url)
  const has = (file: string) => existsSync(path.join(publicDir, file))
  let from: unknown, site: Promise<Site> | null = null
  const close = async () => { const old = site; site = null; (await old?.catch(() => null))?.close() }
  return {
    close,
    async open(): Promise<Site> {
      const module = await server.ssrLoadModule(SITE) as { openSite: typeof openSite }
      if (module !== from || !site) {
        from = module
        const closed = close()
        const next = site = closed.then(() => module.openSite({ folder, shell, has, adminKey: process.env.ADMIN_KEY }))
        next.catch(() => { if (site === next) site = null }) // try again next time
      }
      return site
    },
  }
}

export function vaninciServer(): Plugin {
  let close = async () => {}
  return {
    name: 'vaninci-server',
    apply: 'serve',
    configureServer(server) {
      const site = opener(server)
      close = site.close
      const answer: Connect.NextHandleFunction = (req, res, next) => {
        site.open().then(({ app }) => getRequestListener(async (request, env) => {
          const page = await app.fetch(request, env)
          page.headers.set('content-security-policy', loosen(page.headers.get('content-security-policy')!))
          return page
        }, { overrideGlobalObjects: false })(req, res)).catch(next)
      }
      server.middlewares.use((req, res, next) => (/^\/(api|og)(\/|\?|$)/.test(req.url!) ? answer(req, res, next) : next()))
      return () => {
        server.middlewares.use((req, res, next) => {
          // By now Vite has turned every page address that it does not know into /index.html.
          if (req.url !== '/index.html' || req.originalUrl!.startsWith('/index.html')) return next()
          req.url = req.originalUrl
          answer(req, res, next)
        })
      }
    },
    closeServer: () => close(),
  }
}
