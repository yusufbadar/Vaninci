/**
 * `npm run build:cloudflare`: builds the site for Cloudflare and makes .cloudflare out of it, ready to hand over.
 *   site/          what visitors get as plain files, with _headers, which says how
 *   site/behind/   what the object needs once: the two pages it fills in, and the first drawings
 *   worker/index.js  everything that computes, in one file. In a folder of its own: wrangler sends every .html and .txt beside it along
 */
import { spawnSync } from 'node:child_process'
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { build as bundle } from 'esbuild'
import { openDist } from '../files.ts'
import { safety } from '../http.ts'
import { fillPage, HOUSE_PICTURE, housePicture, LOST, STILL } from '../page.ts'
import { readSeeds, seed } from '../seed.ts'
import { openStore } from '../store.ts'
import { BEHIND, type First } from './object.ts'

const root = path.join(import.meta.dirname, '../..')
/** What the worker may still ask for by name when it runs. Everything else has to be in the file. */
export const THERE = ['cloudflare:workers', 'node:buffer', 'node:crypto']

/** The Worker in one file, and what it imports. */
export async function bundleWorker(): Promise<{ code: string; imports: string[] }> {
  const { outputFiles, metafile } = await bundle({
    entryPoints: [path.join(import.meta.dirname, 'worker.ts')], inject: [path.join(import.meta.dirname, 'buffer.ts')], outfile: 'worker.js', write: false, metafile: true,
    bundle: true, format: 'esm', target: 'es2023', platform: 'neutral', conditions: ['workerd', 'worker', 'browser'], external: ['node:*', 'cloudflare:*'], legalComments: 'inline', charset: 'utf8', absWorkingDir: root,
  })
  return { code: outputFiles[0]!.text, imports: Object.values(metafile.outputs).flatMap((o) => o.imports).filter((i) => i.external).map((i) => i.path) }
}

/** Where it lies in what is handed over. */
export const WORKER = 'worker/index.js'

/** Cloudflare's own limits for this file. */
const RULES = 100, LINE = 2000
/**
 * The headers of http.ts and files.ts, for files that Cloudflare sends by itself. When two rules fit one address, it joins what
 * they say about the same header, so only "/*" may overlap with others, and those speak of nothing but the cache.
 */
export function headersFile(cached: [url: string, cache: string][]): string {
  const rules = [['/*', ...Object.entries(safety('/')).map(([name, value]) => `${name}: ${value}`)], ...cached.map(([url, cache]) => [url, `cache-control: ${cache}`])]
  const lines = rules.flatMap(([url, ...headers]) => [url!, ...headers.map((h) => `  ${h}`)])
  if (rules.length > RULES || lines.some((l) => l.length > LINE)) throw new Error(`_headers has ${rules.length} rules, and its longest line ${Math.max(...lines.map((l) => l.length))} characters. Cloudflare takes ${RULES} and ${LINE}.`)
  return lines.join('\n') + '\n'
}

export async function build({ dist, out, home, seeds = path.join(root, 'server/seeds.json') }: { dist: string; out: string; home: string; seeds?: string }) {
  const files = openDist(dist, () => Infinity), site = path.join(out, 'site')
  if (!files.page('index')) throw new Error('The site has not been built yet. Run "npm run build" first.')
  rmSync(out, { recursive: true, force: true })
  const put = (url: string, body: string | Uint8Array) => { const file = path.join(site, url); mkdirSync(path.dirname(file), { recursive: true }); writeFileSync(file, body) }

  const cached: [string, string][] = [], picture = files.find(HOUSE_PICTURE) ? housePicture(home) : null
  for (const [url, { page, card }] of STILL) {
    put(`${page}.html`, fillPage(files.page(page)!, { card, picture, url: home + url }))
    cached.push([url, 'no-cache'])
  }
  put('404.html', fillPage(files.page('lost')!, { card: LOST, picture: null, url: null }))
  // In this folder every name has a hash in it, so what is there never changes.
  // Not for a year, though their names never change: Cloudflare says the same of a file that is not there. Whoever comes in the seconds
  // in which a new version spreads would keep that answer, and a page that never opens. The service worker keeps them anyway.
  cached.push(['/assets/*', 'no-cache'])
  for (const url of files.urls()) {
    const { body, cache } = files.find(url)!
    put(url, body)
    if (!url.startsWith('/assets/')) cached.push([url, cache])
  }

  for (const page of ['gallery', 'art'] as const) put(`${BEHIND}${page}.txt`, files.page(page)!)
  // Hung here for a moment, so that they have been through every check before they leave.
  const wall = openStore(':memory:'), first: First = []
  await seed(wall, readSeeds(seeds), path.join(path.dirname(seeds), 'cards'))
  for (let after: number | null = 0; after !== null;) {
    const { items, next } = wall.copy(after)
    for (const { at: _, key: __, preview, ...art } of items) {
      first.push(art)
      if (preview) put(`${BEHIND}${art.id}.jpg`, preview.bytes)
    }
    after = next
  }
  wall.close()
  put(`${BEHIND}first.json`, JSON.stringify(first))
  put('_headers', headersFile(cached))

  const { code, imports } = await bundleWorker(), strange = imports.filter((i) => !THERE.includes(i))
  if (strange.length) throw new Error(`The Worker imports ${strange.join(', ')}, which Cloudflare may not have.`)
  mkdirSync(path.join(out, 'worker'))
  writeFileSync(path.join(out, WORKER), code)
  return { files: readdirSync(site, { recursive: true }).length, rules: cached.length + 1, first: first.length, worker: Buffer.byteLength(code) }
}

/** wrangler.jsonc without its comments, which have lines of their own. */
export const readSettings = (text: string) => JSON.parse(text.replace(/^\s*\/\/.*$/gm, '')) as { routes: { pattern: string }[]; vars: { SITE_URL: string; MAX_MB: string } }
/** The address of the site from there, once the owner has written it down. */
export function homeIn(text: string): string {
  const { routes, vars: { SITE_URL } } = readSettings(text), url = URL.canParse(SITE_URL) ? new URL(SITE_URL) : null
  if (url?.protocol !== 'https:' || url.host !== routes[0]?.pattern || url.host === 'example.org') throw new Error('Write the address of the site into wrangler.jsonc first, in two places: "pattern": "your-domain.org" and "SITE_URL": "https://your-domain.org".')
  return url.origin
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const home = homeIn(readFileSync(path.join(root, 'wrangler.jsonc'), 'utf8')) // before the build, which takes a while
    if (spawnSync('npm', ['run', 'build'], { cwd: root, stdio: 'inherit', env: { ...process.env, VITE_CLOUDFLARE: '1' } }).status !== 0) throw new Error('The site could not be built.')
    const made = await build({ dist: path.join(root, 'dist'), out: path.join(root, '.cloudflare'), home })
    console.log(`.cloudflare is ready for ${home}: ${made.files} files with ${made.rules} rules for their headers, ${made.first} first drawings, and a Worker of ${Math.round(made.worker / 1000)} kB. Nothing is online yet: docs/CLOUDFLARE.md says how.`)
  } catch (e) {
    console.error((e as Error).message)
    process.exit(1)
  }
}
