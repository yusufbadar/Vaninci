#!/usr/bin/env node
/**
 * Look at a page of the site the way a visitor would, in a real browser without a window.
 *
 *   node tools/look.mjs --url http://localhost:5173/ --size 1440x900,390x844 --out shots/studio
 *   options: --dark (as chosen in Settings)  --still (reduced motion)  --touch  --wait MS (default 2500)  --scale 2
 *            --do FILE.mjs   a module whose default export gets the puppeteer page before the picture is taken
 *            --quiet         do not print the page's console
 *
 * Prints every console error, failed request and page error, so a clean run means a clean page.
 */
import { mkdirSync } from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import puppeteer from 'puppeteer-core'
import { acquire, shut } from './queue.mjs'

const args = process.argv.slice(2)
const opt = (name, fallback) => { const i = args.indexOf(`--${name}`); return i < 0 ? fallback : args[i + 1] === undefined || args[i + 1].startsWith('--') ? true : args[i + 1] }
const sizes = String(opt('size', '1440x900')).split(',').map((s) => s.split('x').map(Number))
const out = String(opt('out', 'look')), act = opt('do') ? (await import(pathToFileURL(path.resolve(String(opt('do')))).href)).default : null
const release = await acquire()
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true,
  args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--no-first-run', '--disable-extensions', '--enable-features=ParallelDownloading'],
})
try {
  for (const [width, height] of sizes) {
    const page = await browser.newPage(), touch = !!opt('touch') || width < 600
    await page.setViewport({ width, height, deviceScaleFactor: Number(opt('scale', 1)), hasTouch: touch, isMobile: touch })
    if (opt('dark')) await page.evaluateOnNewDocument(() => { try { localStorage.setItem('vaninci:look', 'dark') } catch { /* a page without storage */ } })
    await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: opt('still') ? 'reduce' : 'no-preference' }])
    if (!opt('quiet')) {
      page.on('console', (m) => { if (['error', 'warn'].includes(m.type())) console.log(`${width}: console ${m.type()}: ${m.text()} ${m.location()?.url ?? ''}`) })
      page.on('pageerror', (e) => console.log(`${width}: page error: ${e.stack ?? e}`))
      page.on('requestfailed', (r) => console.log(`${width}: request failed: ${r.url()} ${r.failure()?.errorText}`))
      page.on('response', (r) => { if (r.status() >= 400) console.log(`${width}: ${r.status()} ${r.url()}`) })
    }
    await page.goto(String(opt('url', 'http://localhost:5173/')), { waitUntil: 'load' })
    await new Promise((r) => setTimeout(r, Number(opt('wait', 2500))))
    if (act) { const said = await act(page, { width, height }); if (said !== undefined) console.log(typeof said === 'string' ? said : JSON.stringify(said)) }
    const file = path.resolve(`${out}-${width}${opt('dark') ? '-dark' : ''}.png`)
    mkdirSync(path.dirname(file), { recursive: true })
    await page.screenshot({ path: file })
    console.log(file)
    await page.close()
  }
} finally { await shut(browser); release() }
