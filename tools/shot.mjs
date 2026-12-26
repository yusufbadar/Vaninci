#!/usr/bin/env node
/**
 * Look at the engine without a browser window.
 *
 *   npm run shot -- --style vangogh                         every doodle on one contact sheet
 *   npm run shot -- --style vangogh --doodle house --w 1400 one large picture
 *   npm run shot -- --style all --doodle house              all artists side by side
 *   npm run shot -- --style monet --doodle house,boat --cols 2 --w 700
 *   npm run shot -- --style vangogh --doodle house --crop 300,200,250,200 --w 2400   zoom to a detail
 *   npm run shot -- --style vangogh --doodle house --bench --w 320,1280   timings, all sizes in one browser launch
 *   options: --mode ID  --imagination 0..1  --time S  --drawing a.json,b.json  --out FILE  --no-inset
 *            --windows  the way strokes are worked out on Windows (src/engine/plan.ts)
 *            --people [cat,family]  scenes drawn by real people instead of our own test doodles
 *            --staged  use the hints written into the test doodles instead of our own reading of them
 *            --link [FILE]  the picture other sites show for a link; with --seeds 1 it writes public/card.jpg,
 *                           with --seeds alone those of all the drawings that hang in a new gallery (server/cards)
 *            --seeds [3,7]  the drawings that hang in a new gallery, each in its own style (numbers from 1)
 *
 * Only two browsers run at once on this machine; the others wait their turn (queue.mjs).
 */
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs'
import { setPriority, tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import esbuild from 'esbuild'
import puppeteer from 'puppeteer-core'
import { acquire, shut } from './queue.mjs'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const args = process.argv.slice(2)
const opt = (name, fallback) => { const i = args.indexOf(`--${name}`); return i < 0 ? fallback : args[i + 1]?.startsWith('--') || args[i + 1] === undefined ? true : args[i + 1] }
const ALL = ['vangogh', 'leonardo', 'picasso', 'monet', 'michelangelo']

// pictures can wait for whoever is working on this computer; measurements cannot
if (!args.includes('--bench')) try { setPriority(10) } catch {}
const release = await acquire()
let browser
try {
  const bundle = await esbuild.build({ entryPoints: [path.join(root, 'tools/harness.ts')], bundle: true, write: false, format: 'iife', target: 'es2023', logLevel: 'error' })
  browser = await puppeteer.launch({
    executablePath: process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--no-first-run', '--disable-extensions', '--js-flags=--max-old-space-size=768'],
  })
  const page = await browser.newPage()
  page.on('pageerror', (e) => console.error('page error:', e.message ?? e))
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warn') console.error(`${m.type()}:`, m.text()) })
  if (args.includes('--windows')) await page.setUserAgent({ userAgent: 'Windows' })
  await page.setContent('<!doctype html><title>shot</title>')
  await page.addScriptTag({ content: bundle.outputFiles[0].text })

  const w = Number(String(opt('w', opt('doodle') && !String(opt('doodle')).includes(',') && opt('style') !== 'all' ? 1200 : 560)).split(',')[0])
  const styles = opt('style', 'vangogh') === 'all' ? ALL : String(opt('style', 'vangogh')).split(',')
  // several files, with commas between them, hang on one sheet
  const file = opt('drawing'), own = file ? Object.fromEntries(String(file).split(',').map((f) => [path.basename(f, '.json'), JSON.parse(readFileSync(f, 'utf8'))])) : null
  const names = own ? Object.keys(own) : opt('doodle') ? String(opt('doodle')).split(',') : await page.evaluate(() => globalThis.doodles())
  const people = opt('people') ? (await import('../tests/fixtures/people.ts')).people : null
  if (people) names.splice(0, names.length, ...(opt('people') === true ? Object.keys(people) : String(opt('people')).split(',')))
  let jobs = names.flatMap((doodle) => styles.map((style) => ({ style, doodle, drawing: people ? people[doodle] : own?.[doodle], w, h: Math.round(w * 0.8), mode: opt('mode'), imagination: opt('imagination') === undefined ? undefined : Number(opt('imagination')), time: Number(opt('time', 0)), staged: !!opt('staged') })))
  if (opt('seeds')) {
    const { unpack } = await import('../src/engine/codec.ts'), all = JSON.parse(readFileSync(path.join(root, 'server/seeds.json'), 'utf8')), some = opt('seeds') === true ? all.map((_, i) => i) : String(opt('seeds')).split(',').map((n) => n - 1)
    jobs = await Promise.all(some.map(async (i) => { const x = all[i]; return { style: x.artist, mode: x.mode, imagination: x.imagination, doodle: x.title, drawing: await unpack(x.data), w, h: Math.round(w * 0.8) } }))
  }

  if (opt('link')) {
    const { fixedId } = await import('../server/secrets.ts'), all = opt('seeds') === true
    for (const j of all ? jobs : jobs.slice(0, 1)) {
      const out = path.resolve(all ? path.join(root, 'server/cards', `${fixedId(`${j.style} ${j.doodle}`)}.jpg`) : opt('link') === true ? path.join(root, 'public/card.jpg') : opt('link'))
      mkdirSync(path.dirname(out), { recursive: true })
      writeFileSync(out, Buffer.from((await page.evaluate((j) => globalThis.link(j), j)).split(',')[1], 'base64'))
      console.log(out)
    }
  } else if (opt('bench')) {
    for (const width of String(opt('w', 1280)).split(',').map(Number)) for (const j of jobs) {
      const job = { ...j, w: width, h: Math.round(width * 0.8) }
      console.log(`${j.style}/${j.doodle} ${job.w}x${job.h}`, JSON.stringify(await page.evaluate((j) => globalThis.bench(j, 24), job)))
    }
  } else {
    const single = jobs.length === 1
    let url = single ? await page.evaluate((j) => globalThis.one(j), jobs[0]) : await page.evaluate((j, c, inset) => globalThis.sheet(j, c, inset), jobs, Number(opt('cols', styles.length > 1 ? Math.min(styles.length, 5) : 4)), !opt('no-inset'))
    const crop = opt('crop')
    if (single && crop) {
      const k = w / 1000, [x, y, cw, ch] = String(crop).split(',').map((v) => Number(v) * k)
      url = await page.evaluate(async (u, x, y, cw, ch) => { const i = new Image(); i.src = u; await i.decode(); const c = document.createElement('canvas'); c.width = cw; c.height = ch; c.getContext('2d').drawImage(i, -x, -y); return c.toDataURL('image/png') }, url, x, y, cw, ch)
    }
    const out = path.resolve(String(opt('out', path.join(tmpdir(), `vaninci-${styles.join('-')}-${names.length > 1 ? 'sheet' : names[0]}.png`))))
    mkdirSync(path.dirname(out), { recursive: true })
    writeFileSync(out, Buffer.from(url.split(',')[1], 'base64'))
    console.log(out)
  }
} finally {
  await shut(browser)
  release()
}
