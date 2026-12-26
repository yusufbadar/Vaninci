#!/usr/bin/env node
/**
 * The last step of `npm run build`. Turns the one index.html into a page per address that shows its first
 * view before any script has run, names everything that view needs so that the browser fetches it at once
 * instead of finding it out file by file, writes down what the studio needs without a connection, and packs all
 * text files small ahead of time.
 */
import { hash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { promisify } from 'node:util'
import { brotliCompress, constants, gzip } from 'node:zlib'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), dist = path.join(root, 'dist'), ssr = path.join(root, '.ssr')
const shell = readFileSync(path.join(dist, 'index.html'), 'utf8')
const manifest = JSON.parse(readFileSync(path.join(dist, '.vite/manifest.json'), 'utf8'))
const { page, frame } = await import(pathToFileURL(path.join(ssr, 'prerender.js')).href)

const PAGES = [
  ['index', '/', 'src/studio/Studio.tsx'], ['gallery', '/gallery', 'src/gallery/Gallery.tsx'],
  ['masters', '/masters', 'src/masters/Masters.tsx'], ['art', '/a/aaaaaaaaaa', 'src/gallery/Artwork.tsx'],
  ['privacy', '/privacy', 'src/app/Privacy.tsx'], ['credits', '/credits', 'src/app/Credits.tsx'], ['lost', '/nothing/here', 'src/app/Lost.tsx'],
]
const PAINTS = new Set(['index', 'gallery', 'art'])
/** what main.tsx calls each page */
const ROUTE = { index: 'studio' }

/** A chunk and everything it imports up front. */
function needs(key, js = new Set(), css = new Set()) {
  const c = manifest[key]
  if (!c || js.has(c.file)) return { js, css }
  js.add(c.file)
  for (const f of c.css ?? []) css.add(f)
  for (const k of c.imports ?? []) needs(k, js, css)
  return { js, css }
}

/** The browser's own frame takes the colour of the page. */
const framed = (html, [light, dark]) => {
  const out = html.replace(/(<meta name="theme-color" content=")[^"]*(" data-dark=")[^"]*/, (_, a, b) => a + light + b + dark)
  if (!out.includes(`"${light}" data-dark="${dark}"`)) throw new Error('index.html has lost the place for the colour of the browser’s frame.')
  return out
}

// The painter lives in a worker with files of its own. Ask for them and for the first artist now, not after the page's scripts
// have run. The worker's first file only sends for the rest, see src/engine/worker.ts.
const assets = readdirSync(path.join(dist, 'assets')), code = (f) => readFileSync(path.join(dist, 'assets', f), 'utf8')
const worker = assets.find((f) => /^worker-.*\.js$/.test(f)), named = (name, f) => new RegExp(`${name}-[\\w-]{8}\\.js`).exec(code(f))?.[0]
const asked = (f) => [...code(f).matchAll(/\b(?:from|import)\s*["'`]\.\/([\w-]+\.js)["'`]/g)].map((m) => m[1])
const upFront = (f, all = new Set()) => { if (!all.has(f)) { all.add(f); for (const g of asked(f)) upFront(g, all) } return all }
const painter = named('session', worker), first = painter && named('vangogh', painter)
if (!first) throw new Error('The painter or its first artist is not where it was. Look at src/engine/worker.ts and tools/prerender.mjs.')
const blind = assets.filter((f) => f.endsWith('.js') && asked(f).includes(worker))
if (blind.length) throw new Error(`${blind.join(', ')} import from the worker's first file. In Safari the painting would not follow the drawing, see src/engine/worker.ts.`)
const thread = [worker, ...upFront(painter)], hand = [...upFront(first)].filter((f) => !thread.includes(f))
for (const [name, url, source] of PAGES) {
  const { js, css } = needs(source), html = await page(url)
  if (!manifest[source]) throw new Error(`${source} is not in the build. Has it moved?`)
  const tags = [
    ...[...css].filter((f) => !shell.includes(f)).map((f) => `<link rel="stylesheet" crossorigin href="/${f}">`),
    ...[...js].filter((f) => !shell.includes(f)).map((f) => `<link rel="modulepreload" crossorigin href="/${f}">`),
    ...(PAINTS.has(name) ? [...thread, ...(name === 'index' ? hand : [])].map((f) => `<link rel="modulepreload" crossorigin href="/assets/${f}">`) : []),
  ]
  writeFileSync(path.join(dist, `${name}.html`), framed(shell, frame(url)).replace('</head>', () => `  ${tags.join('\n    ')}\n  </head>`).replace('<div id="root"></div>', () => `<div id="root" data-page="${ROUTE[name] ?? name}">${html}</div>`))
  console.log(`${name}.html`.padEnd(14), `${Math.round(html.length / 1024)} kB of page,`, `${js.size} scripts, ${css.size} styles up front`)
}

// What sw.js keeps for a visit without a connection: every page's code and the painter's thread with its five hands and all it
// fetches later. Not the second painter for browsers without such threads; it would only be needed there.
const kept = new Set()
const follow = (f) => {
  const at = path.join(dist, 'assets', f)
  if (kept.has(`/assets/${f}`) || !existsSync(at)) return
  kept.add(`/assets/${f}`)
  for (const g of readFileSync(at, 'utf8').match(/[\w-]+-[\w-]{8}\.js/g) ?? []) follow(g)
}
follow(worker)
for (const [key, c] of Object.entries(manifest)) {
  if (!c.src || /^src\/engine\/(session|styles\/|objects\/)/.test(key)) continue
  const { js, css } = needs(key)
  for (const f of [...js, ...css]) kept.add(`/${f}`)
}
const list = JSON.stringify([...kept].sort()).slice(1, -1), template = readFileSync(path.join(root, 'src/app/sw.js'), 'utf8')
const sw = template.replace('/* files */', () => list), id = hash('sha256', sw + readFileSync(path.join(dist, 'index.html'), 'utf8')).slice(0, 12)
if (sw === template || !sw.includes('/* build */')) throw new Error('src/app/sw.js has lost the places for its files. Look at tools/prerender.mjs.')
writeFileSync(path.join(dist, 'sw.js'), sw.replace('/* build */', id))
console.log('sw.js'.padEnd(14), `${kept.size} files for a visit without a connection`)

// Two of Meta's packages name their licence but leave its text out. It is the same as React's.
const said = path.join(dist, 'licences.txt'), licences = readFileSync(said, 'utf8'), mit = /## react-dom[^\n]*\n+([\s\S]*?)(?=\n## |$)/.exec(licences)?.[1].trim()
if (!mit?.includes('Meta Platforms')) throw new Error('The text of the MIT licence is no longer where it was. Look at tools/prerender.mjs and dist/licences.txt.')
writeFileSync(said, licences.replace(/^(## (?:@astryxdesign|@stylexjs)[^\n]*)\n+(?=## )/gm, (_, head) => `${head}\n\n${mit}\n\n`))
rmSync(path.join(dist, '.vite'), { recursive: true, force: true })
rmSync(ssr, { recursive: true, force: true })

const br = promisify(brotliCompress), gz = promisify(gzip), all = readdirSync(dist, { recursive: true }).map((f) => path.join(dist, f))
const text = all.filter((f) => /\.(js|css|svg|webmanifest|txt|json)$/.test(f) && statSync(f).size > 1000)
const sizes = await Promise.all(text.map(async (f) => {
  const raw = readFileSync(f)
  const [b, g] = await Promise.all([br(raw, { params: { [constants.BROTLI_PARAM_QUALITY]: 11, [constants.BROTLI_PARAM_SIZE_HINT]: raw.length } }), gz(raw, { level: 9 })])
  writeFileSync(`${f}.br`, b)
  writeFileSync(`${f}.gz`, g)
  return [path.relative(dist, f), raw.length, b.length]
}))
for (const [f, raw, small] of sizes.sort((a, b) => b[2] - a[2]).slice(0, 14)) console.log(f.padEnd(44), `${(raw / 1024).toFixed(1)} kB`.padStart(10), `${(small / 1024).toFixed(1)} kB sent`.padStart(14))
