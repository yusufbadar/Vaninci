#!/usr/bin/env node
/**
 * npm run theme   after changing src/theme/vaninci.theme.ts, src/ui/astryx.ts, or the Astryx version
 *
 * Writes src/ui/astryx.gen.css: our theme, plus only those of Astryx's rules that the components in
 * src/ui/astryx.ts can use. The whole stylesheet is 50 kB compressed; this is a fraction of it.
 */
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { gzipSync } from 'node:zlib'
import postcss from 'postcss'
import { build } from 'vite'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
process.chdir(root)
const tmp = 'node_modules/.cache/vaninci-theme'
mkdirSync(tmp, { recursive: true })
// Astryx's own tool is fetched for the moment, in the version of the library. It stays out of package.json: nothing else
// here needs it, and it brings packages with known holes along.
const { version } = JSON.parse(readFileSync('node_modules/@astryxdesign/core/package.json', 'utf8'))
execFileSync('npx', ['--yes', '--package', `@astryxdesign/cli@${version}`, 'astryx', 'theme', 'build', 'src/theme/vaninci.theme.ts', '-o', `${tmp}/theme.css`], { stdio: ['ignore', 'ignore', 'inherit'] })

const read = (f) => readFileSync(f, 'utf8')
const noCss = { name: 'no-css', enforce: 'pre', resolveId: (s) => (s.endsWith('.css') ? '\0css' : null), load: (id) => (id === '\0css' ? '' : null) }
const res = await build({ configFile: false, logLevel: 'error', plugins: [noCss], build: { write: false, minify: false, target: 'esnext', rollupOptions: { input: 'src/ui/astryx.ts', preserveEntrySignatures: 'strict', external: /^react/ } } })
const js = [res].flat().flatMap((r) => r.output).map((o) => o.code ?? '').join('\n')
const words = new Set(js.match(/[A-Za-z_][\w-]*/g)) // StyleX keeps every class it can apply in the script as a string

// the theme sits on <html data-astryx-theme>, so it does not need @scope, which older browsers lack
const theme = postcss.parse(read(`${tmp}/theme.css`))
theme.walkAtRules('scope', (s) => { s.walkRules((r) => { r.selector = r.selector.replace(/:scope\b/g, ':root') }); s.replaceWith(s.nodes) })
theme.walkAtRules('layer', (a) => { if (!a.nodes) a.remove() })
theme.walkComments((c) => { c.remove() })

const css = postcss.parse(read('node_modules/@astryxdesign/core/dist/astryx.css'))
const live = (c) => (/^x[0-9a-z]+$/.test(c) ? words.has(c) : !c.startsWith('astryx-') || words.has(c) || words.has(c.slice(7)))
/** The selector without its :not(...) parts: an unused class in there rules nothing out. */
const bare = (s) => {
  let out = '', depth = 0
  for (let i = 0; i < s.length; i++) {
    if (!depth && s.startsWith(':not(', i)) { depth = 1; i += 4 } else if (depth) depth += s[i] === '(' ? 1 : s[i] === ')' ? -1 : 0
    else out += s[i]
  }
  return out
}
css.walkRules((r) => {
  if (r.parent.name?.endsWith('keyframes')) return
  const keep = r.selectors.filter((s) => [...bare(s).matchAll(/\.([A-Za-z_][\w-]*)/g)].every((m) => live(m[1])))
  if (keep.length) r.selectors = keep; else r.remove()
})
for (let n = 1; n; ) { // variables nobody reads, until nothing more falls out
  n = 0
  const used = new Set((js + theme).match(/--[\w-]+/g))
  css.walkDecls((d) => { for (const m of d.value.matchAll(/var\(\s*(--[\w-]+)/g)) used.add(m[1]) })
  css.walkDecls(/^--/, (d) => { if (!used.has(d.prop)) { d.remove(); n++ } })
  css.walkAtRules('property', (a) => { if (!used.has(a.params.trim())) { a.remove(); n++ } })
}
css.walkComments((c) => { c.remove() })
for (let n = 1; n; ) { n = 0; css.walk((x) => { if (x.nodes && !x.nodes.length && x.name !== 'property') { x.remove(); n++ } }) }

const out = `/* Written by tools/theme.mjs. Do not edit. Astryx is (c) Meta Platforms, Inc., MIT licence. */\n@layer reset, astryx-base, astryx-theme;\n${css}\n${theme}\n`
writeFileSync('src/ui/astryx.gen.css', out)
rmSync(tmp, { recursive: true, force: true })
console.log(`src/ui/astryx.gen.css  ${(out.length / 1024).toFixed(0)} kB, ${(gzipSync(out, { level: 9 }).length / 1024).toFixed(1)} kB compressed`)
