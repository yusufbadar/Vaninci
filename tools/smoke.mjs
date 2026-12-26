#!/usr/bin/env node
/**
 * The last look before a release: the finished build in a real browser, used the way a visitor uses it.
 *
 *   npm run build && npm run smoke              starts the site itself, with an empty gallery of its own
 *   npm run smoke -- --url https://…            looks at a site that is already running; reads only, publishes nothing
 *   options: --only pages|looks|painters|visitor|offline   one of the five parts
 *            --out DIR                          keep a picture of every manner
 *
 * pages     every page opens, says what it should and nothing goes wrong behind it
 * looks     light for everybody, even where the device is dark; dark for those who choose it, from the first frame
 * painters  every artist paints one drawing in every manner, and no two paintings are the same
 * visitor   finds both sides blank, draws, brings the drawing back after a reload, publishes, loves, takes the love back,
 *           remixes and takes the drawing down again
 * offline   stops the server and loads the studio again: it opens, draws and paints without a connection
 *
 * One line for each thing that was tried. Ends with 1 as soon as anything is wrong.
 */
import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:net'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { inflateSync } from 'node:zlib'
import puppeteer from 'puppeteer-core'
import { MASTERS } from '../src/app/masters.ts'
import { acquire, shut } from './queue.mjs'

for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.once(signal, () => process.exit(1))
const args = process.argv.slice(2), opt = (name) => { const i = args.indexOf(`--${name}`); return i < 0 ? null : args[i + 1] }
const root = path.dirname(import.meta.dirname), wait = (ms) => new Promise((r) => setTimeout(r, ms))
const only = opt('only'), out = opt('out'), wants = (part) => !only || only === part
if (out) mkdirSync(out, { recursive: true })

let good = 0
const wrong = []
const told = (ok, what, why = '') => { if (ok) good++; else wrong.push(`${what}: ${why}`); console.log(`${ok ? 'ok   ' : 'WRONG'} ${what}${ok ? '' : `: ${why}`}`) }

/* ------------------------------------------------------------------ a site of its own */

const freePort = () => new Promise((done) => { const s = createServer().listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => done(port)) }) })
async function open() {
  if (opt('url')) return { url: new URL(opt('url')).origin, close: async () => {} }
  if (!existsSync(path.join(root, 'dist', 'index.html'))) throw new Error('There is no build yet. Run npm run build first.')
  const port = await freePort(), folder = mkdtempSync(path.join(tmpdir(), 'vaninci-smoke-'))
  const server = spawn(process.execPath, ['server/index.ts'], { cwd: root, stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, PORT: String(port), HOST: '127.0.0.1', DATA_DIR: folder, SITE_URL: '', TRUST_PROXY: '0' } })
  process.once('exit', () => { server.kill(); rmSync(folder, { recursive: true, force: true }) }) // also when somebody stops us halfway
  let said = ''
  for (const s of [server.stdout, server.stderr]) s.on('data', (d) => { said += d })
  const over = new Promise((done) => server.once('exit', done))
  const close = async () => { server.kill(); await over; rmSync(folder, { recursive: true, force: true }) }
  const url = `http://127.0.0.1:${port}`
  for (let i = 0; i < 100; i++) {
    if (server.exitCode !== null) break
    if (await fetch(`${url}/api/health`).then((r) => r.ok, () => false)) return { url, close }
    await wait(100)
  }
  await close()
  throw new Error(`The server did not start.\n${said}`)
}

/* ------------------------------------------------------------------ looking */

/** The colours of a PNG as the browser makes them: 8 bits, not interlaced. */
function pixels(b) {
  const idat = []
  let p = 8, w = 0, h = 0, ch = 4
  while (p < b.length) {
    const n = b.readUInt32BE(p), kind = b.toString('latin1', p + 4, p + 8), d = b.subarray(p + 8, p + 8 + n)
    if (kind === 'IHDR') { w = d.readUInt32BE(0); h = d.readUInt32BE(4); ch = d[9] === 6 ? 4 : 3 }
    if (kind === 'IDAT') idat.push(d)
    p += n + 12
  }
  const raw = inflateSync(Buffer.concat(idat)), row = w * ch, all = Buffer.alloc(h * row)
  for (let y = 0; y < h; y++) for (let x = 0, f = raw[y * (row + 1)]; x < row; x++) {
    const i = y * row + x, a = x >= ch ? all[i - ch] : 0, u = y ? all[i - row] : 0, c = x >= ch && y ? all[i - row - ch] : 0, e = a + u - c
    const near = Math.abs(e - a) <= Math.abs(e - u) && Math.abs(e - a) <= Math.abs(e - c) ? a : Math.abs(e - u) <= Math.abs(e - c) ? u : c
    all[i] = raw[y * (row + 1) + 1 + x] + [0, a, u, (a + u) >> 1, near][f]
  }
  return { w, h, ch, all }
}
/** How much is going on in a picture, and a coarse print of it to compare with another one. */
function look(shot) {
  const { w, h, ch, all } = pixels(Buffer.from(shot)), seen = new Set(), print = new Float64Array(8 * 8 * 3), n = new Float64Array(64)
  for (let y = 0; y < h; y += 2) for (let x = 0; x < w; x += 2) {
    const i = (y * w + x) * ch, cell = Math.floor((y * 8) / h) * 8 + Math.floor((x * 8) / w)
    seen.add((all[i] >> 3) << 10 | (all[i + 1] >> 3) << 5 | all[i + 2] >> 3)
    n[cell]++
    for (let c = 0; c < 3; c++) print[cell * 3 + c] += all[i + c]
  }
  return { colours: seen.size, print: print.map((v, i) => v / n[Math.floor(i / 3)]) }
}
const apart = (a, b) => Math.sqrt(a.reduce((sum, v, i) => sum + (v - b[i]) ** 2, 0) / a.length)

const release = await acquire(), site = await open()
const browser = await puppeteer.launch({ executablePath: process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--no-first-run', '--disable-extensions'] })

/** A window that remembers everything that went wrong in it. */
async function visit(at, { missing = false } = {}) {
  const context = await browser.createBrowserContext(), page = await context.newPage(), noise = []
  await page.setViewport({ width: 1280, height: 800 })
  page.on('pageerror', (e) => noise.push(String(e.message ?? e).split('\n')[0]))
  page.on('console', (m) => { if (['error', 'warn'].includes(m.type()) && !(missing && /404/.test(m.text()))) noise.push(m.text()) })
  page.on('requestfailed', (r) => { if (r.failure()?.errorText !== 'net::ERR_ABORTED') noise.push(`${r.url()} ${r.failure()?.errorText}`) })
  page.on('response', (r) => { if (r.status() >= 400 && !(missing && r.status() === 404)) noise.push(`${r.status()} ${r.url()}`) })
  await page.goto(site.url + at, { waitUntil: 'load' })
  return { page, noise, close: () => context.close() }
}
const words = (page, sel) => page.$eval(sel, (e) => e.textContent.trim()).catch(() => '')
const press = async (page, sel, text) => {
  await page.waitForFunction((sel, text) => [...document.querySelectorAll(sel)].some((e) => new RegExp(text).test(e.textContent) && !e.disabled), { timeout: 15_000 }, sel, text)
  await page.evaluate((sel, text) => [...document.querySelectorAll(sel)].find((e) => new RegExp(text).test(e.textContent)).click(), sel, text)
}
const settled = async (page) => { await wait(200); await page.waitForSelector('.painting__place[data-ready]', { timeout: 30_000 }); await wait(700) }

/** Which of the two sides are plain white. */
const blank = (page) => page.evaluate(() => {
  // in full size: a thin line is lost in a small copy, and so is what is left of a picture that did not go away completely
  const white = (sel) => { const e = document.querySelector(sel), { width: w, height: h } = e, c = new OffscreenCanvas(w, h).getContext('2d', { willReadFrequently: true }); c.fillStyle = '#fff'; c.fillRect(0, 0, w, h); c.drawImage(e, 0, 0); return c.getImageData(0, 0, w, h).data.every((v) => v === 255) }
  return { paper: white('.ink__view'), painting: white('.painting__canvas') }
})

async function draw(page) {
  const b = await page.$eval('.ink', (e) => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.width / 1000] })
  const lines = [[[60, 640], [940, 630]], [[250, 640], [250, 420], [470, 420], [470, 640]], [[220, 420], [360, 270], [500, 420]], Array.from({ length: 24 }, (_, i) => [740 + 80 * Math.cos(i / 3.6), 190 + 80 * Math.sin(i / 3.6)])]
  for (const line of lines) {
    const at = line.map(([x, y]) => [b[0] + x * b[2], b[1] + y * b[2]])
    await page.mouse.move(...at[0]); await page.mouse.down()
    for (const p of at.slice(1)) await page.mouse.move(...p, { steps: 4 })
    await page.mouse.up()
  }
}

/* ------------------------------------------------------------------ the five parts */

const PAGES = [['/', 'h1', /Draw/], ['/gallery', 'h1', /./], ['/masters', 'h1', /./], ['/privacy', 'h1', /./], ['/credits', 'h1', /./], ['/a/nobody-drew-this', 'h1', /isn’t here/, true], ['/no/such/page', 'h1', /./, true]]

async function pages() {
  await Promise.all(PAGES.map(async ([at, sel, says, missing]) => {
    const { page, noise, close } = await visit(at, { missing })
    try {
      await page.waitForFunction((sel) => document.querySelector(sel)?.textContent.trim(), { timeout: 10_000 }, sel).catch(() => 0)
      await wait(1200)
      const heading = await words(page, sel), asleep = await page.$('#asleep')
      if (!says.test(heading)) noise.push(`the heading says "${heading}"`)
      if (asleep) noise.push('the page did not wake up')
      told(!noise.length, `page ${at}`, [...new Set(noise)].slice(0, 3).join(' | '))
    } finally { await close() }
  }))
}

async function looks() {
  const { page, noise, close } = await visit('/'), step = async (what, act) => { const before = noise.length; try { await act() } catch (e) { noise.push(String(e.message).split('\n')[0]) } told(noise.length === before, what, noise.slice(before, before + 2).join(' | ')) }
  // how bright the wall is, the colour of the browser's frame, and whether the page ever looked different since it was loaded
  const seen = (p = page) => p.evaluate(() => {
    const c = new OffscreenCanvas(1, 1).getContext('2d'); c.fillStyle = getComputedStyle(document.querySelector('.studio, .page')).backgroundColor; c.fillRect(0, 0, 1, 1)
    const [r, g, b] = c.getImageData(0, 0, 1, 1).data, frame = document.querySelector('meta[name="theme-color"]').content
    return { wall: (r + g + b) / 3, frame: parseInt(frame.slice(1, 3), 16), frames: [...new Set(window.frames_ ?? [])].join(' then ') }
  })
  const is = async (look, p) => { const s = await seen(p), dark = look === 'dark'; if (s.wall < 60 !== dark || s.frame < 60 !== dark) throw new Error(`not ${look}: wall ${s.wall}, frame ${s.frame}`); if (s.frames && s.frames !== look) throw new Error(`it was ${s.frames}`) }
  const pick = async (look) => { await page.click('.bar__gear'); await page.waitForSelector('#settings:popover-open'); await page.$eval(`#settings input[value=${look}]`, (e) => e.click()); await wait(700); await page.keyboard.press('Escape') }
  const go = async (at) => { await page.goto(site.url + at, { waitUntil: 'load' }); await wait(600) }
  try {
    await page.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: 'dark' }])
    await page.evaluateOnNewDocument(() => { window.frames_ = []; const tick = () => { if (document.body) window.frames_.push(getComputedStyle(document.documentElement).colorScheme); if (window.frames_.length < 90) requestAnimationFrame(tick) }; tick() })
    await step('is light on a dark device', async () => { for (const at of ['/', '/gallery', '/masters']) { await go(at); await is('light') } })
    await step('turns dark in Settings', async () => { await go('/'); await pick('dark'); await page.evaluate(() => { window.frames_ = [] }); await is('dark') })
    await step('stays dark, from the first frame of every page', async () => { for (const at of ['/', '/gallery', '/masters', '/privacy']) { await go(at); await is('dark') } })
    await step('turns light again, in every window', async () => {
      const other = await page.browserContext().newPage(); await other.goto(site.url + '/gallery', { waitUntil: 'load' }); await wait(600); await is('dark', other)
      await page.bringToFront(); await pick('light'); await page.evaluate(() => { window.frames_ = [] }); await is('light'); await is('light', other); await go('/'); await is('light')
    })
  } finally { await close() }
}

async function painters() {
  const { page, noise, close } = await visit('/'), done = []
  try {
    await page.waitForSelector('.ink'); await draw(page); await settled(page)
    const view = async () => {
      const clip = await page.$eval('.painting__place', (e) => { const r = e.getBoundingClientRect(); return { x: r.left, y: r.top + r.height * 0.14, width: r.width, height: r.height * 0.7 } })
      const shot = await page.screenshot({ clip, captureBeyondViewport: false }) // otherwise the browser makes its window as small as the clip for a moment, and the painting with it
      return { shot, ...look(shot) }
    }
    let last = null
    for (const m of MASTERS) for (const [i, mode] of m.modes.entries()) {
      const what = `${m.short}, ${mode.name}`, heard = noise.length, asked = Date.now()
      let took = 0
      try {
        if (i === 0) await page.$eval(`input[name="artist"][value="${m.id}"]`, (e) => e.click())
        else { await page.click('.painting__mode button'); await wait(150); await page.$$eval('#modes [role="radio"]', (all, i) => all[i].click(), i) }
        // the painting before stays on the wall until the new one is ready, so wait for a change, then until it has arrived.
        // On a busy computer that takes its time: arrived is what looks the same twice
        let now = await view(), before
        while (last && apart(last.print, now.print) < 3 && Date.now() - asked < 25_000) { await wait(100); now = await view() }
        took = Date.now() - asked
        do { before = now; await wait(500); now = await view() } while (apart(before.print, now.print) > 1 && Date.now() - asked < 30_000)
        if (out) writeFileSync(path.join(out, `${m.id}-${mode.id}.png`), now.shot)
        const twin = done.find((d) => apart(d.print, now.print) < 3), sorry = await words(page, '.painting__sorry')
        if (sorry) noise.push(sorry)
        if (now.colours < 60) noise.push(`only ${now.colours} colours, that is no painting`)
        if (twin) noise.push(`looks just like ${twin.what}`)
        last = now
        done.push({ what, print: now.print })
      } catch (e) { noise.push(String(e.message).split('\n')[0]) }
      told(noise.length === heard, `paints ${what}${last && i + took ? ` after ${took} ms` : ''}`, [...new Set(noise.slice(heard))].slice(0, 2).join(' | '))
    }
  } finally { await close() }
}

async function visitor() {
  const { page, noise, close } = await visit('/')
  const step = async (what, act) => { const before = noise.length; try { await act() } catch (e) { noise.push(String(e.message).split('\n')[0]) } told(noise.length === before, what, noise.slice(before, before + 2).join(' | ')) }
  const until = (text, sel = 'body') => page.waitForFunction((sel, text) => new RegExp(text).test(document.querySelector(sel)?.innerText ?? ''), { timeout: 15_000 }, sel, text)
  const loves = async () => (await (await fetch(`${site.url}/api/art/${id}`)).json()).loves
  let id = ''
  try {
    const white = async (wanted) => { const is = await blank(page); if (is.paper !== wanted || is.painting !== wanted) throw new Error(`paper ${is.paper ? 'blank' : 'drawn on'}, canvas ${is.painting ? 'blank' : 'painted'}`) }
    await step('finds a blank sheet and a blank canvas', async () => { await page.waitForSelector('.ink'); await settled(page); await white(true); await until('Draw something', '.paper'); if (await page.$('.paper__back')) throw new Error('there is nothing to bring back yet') })
    await step('draws, and the painter names what it sees', async () => { await draw(page); await settled(page); await white(false); await until('House', '.strip') })
    await step('finds both blank again after a reload, and brings the drawing back', async () => {
      await page.reload({ waitUntil: 'load' }); await page.waitForSelector('.paper__back'); await settled(page); await white(true)
      await press(page, '.paper__back', 'Bring back'); await settled(page); await until('House', '.strip'); await white(false)
      await page.click('[aria-label^="Clear"]'); await wait(1200); await white(true)
      await page.click('[aria-label="Undo"]'); await settled(page); await until('House', '.strip'); await white(false)
    })
    await step('never stands before bare paper with the eraser or white paint in hand', async () => {
      const take = (name) => page.click(`[role="radio"][aria-label="${name}"]`), holds = async (name, when) => { const [is, white] = await page.evaluate(() => [document.querySelector('[aria-label="Tool"] [aria-checked="true"]')?.getAttribute('aria-label'), /white/i.test(document.querySelector('[aria-label^="Paints from"] [aria-checked="true"]')?.getAttribute('aria-label') ?? '')]); if (is !== name || white) throw new Error(`${when} the hand holds the ${is}${white ? ' with white' : ''}, not the ${name}`) }, paint = () => page.click('[aria-label^="Paints from"] [aria-label*="white" i]')
      await take('Brush'); await paint(); await take('Eraser'); await page.click('[aria-label^="Clear"]'); await wait(600); await holds('Brush', 'after clearing the sheet')
      await page.click('[aria-label="Undo"]'); await settled(page); await paint(); await take('Eraser'); await wait(700)
      await page.reload({ waitUntil: 'load' }); await page.waitForSelector('.paper__back'); await settled(page); await holds('Brush', 'after a reload')
      await take('Pencil'); await press(page, '.paper__back', 'Bring back'); await settled(page); await until('House', '.strip')
    })
    await step('publishes', async () => {
      await page.click('.bar__act > .pill'); await page.waitForSelector('dialog[open] input'); await wait(300)
      const [title] = await page.$$('dialog[open] input[type="text"], dialog[open] input:not([type])')
      await title.click({ clickCount: 3 }); await title.type('Smoke from the chimney')
      await press(page, 'dialog[open] button', 'Publish'); await until('hangs in the gallery now', 'dialog[open]')
    })
    await step('finds it in the gallery', async () => {
      await press(page, 'dialog[open] a', 'See it'); await until('Smoke from the chimney', '.piece h1'); id = page.url().split('/').pop()
      await page.waitForSelector('.piece__live[data-on]', { timeout: 20_000 })
    })
    await step('loves it', async () => { await press(page, '.piece button', '^Love'); await until('Loved', '.piece__acts'); if (await loves() !== 1) throw new Error('the love did not count') })
    await step('takes the love back', async () => { await press(page, '.piece button', '^Loved'); await page.waitForFunction(() => /^Love$/.test(document.querySelector('.piece [aria-pressed]')?.innerText.trim() ?? '')); await wait(400); if (await loves() !== 0) throw new Error('the love is still there') })
    await step('draws on top of it', async () => {
      await press(page, '.piece a', 'Remix'); await page.waitForSelector('.ink'); await settled(page); await until('House', '.strip')
      await page.goBack(); await until('Smoke from the chimney', '.piece h1')
    })
    await step('takes it down', async () => {
      await press(page, '.piece button', '^Take it down$'); await press(page, '.piece button', 'for good'); await page.waitForFunction(() => location.pathname === '/gallery', { timeout: 15_000 })
      const { status } = await fetch(`${site.url}/api/art/${id}`)
      if (status !== 404) throw new Error(`it is still there (${status})`)
    })
  } finally { await close() }
}

async function offline() {
  const { page, noise, close } = await visit('/'), sorry = () => words(page, '.painting__sorry')
  try {
    // on localhost the site does not do this by itself, see src/app/offline.ts
    await page.evaluate(async () => {
      await navigator.serviceWorker.register('/sw.js')
      while (!navigator.serviceWorker.controller) await new Promise((r) => setTimeout(r, 50))
    })
    await site.close()
    await page.reload({ waitUntil: 'load' })
    noise.length = 0
    await page.waitForSelector('.ink'); await draw(page); await settled(page)
    await page.waitForFunction(() => /House/.test(document.querySelector('.strip')?.innerText ?? ''), { timeout: 15_000 })
    for (const m of MASTERS) {
      await page.$eval(`input[name="artist"][value="${m.id}"]`, (e) => e.click())
      await settled(page)
      if (await sorry()) noise.push(`${m.short}: ${await sorry()}`)
    }
    await page.evaluate(() => [...document.querySelectorAll('header a')].find((a) => /Gallery/.test(a.textContent)).click())
    await page.waitForFunction(() => /didn’t load/.test(document.querySelector('.wall')?.innerText ?? ''), { timeout: 25_000 })
  } catch (e) { noise.push(String(e.message).split('\n')[0]) }
  const bad = noise.filter((n) => !/ERR_|Failed to load resource/.test(n)) // the gallery cannot be reached, which is the point
  told(!bad.length, 'opens, draws and paints without a connection', bad.slice(0, 2).join(' | '))
  await close()
}

const t0 = Date.now()
try {
  if (wants('pages')) await pages()
  if (wants('looks')) await looks()
  await Promise.all([wants('painters') && painters(), wants('visitor') && !opt('url') && visitor()])
  if (wants('offline') && !opt('url')) await offline()
} catch (e) { told(false, 'the check itself', e.message) } finally { await shut(browser); await site.close(); release() }
console.log(wrong.length ? `\n${wrong.length} of ${good + wrong.length} are wrong. This build must not go out.` : `\nAll ${good} hold (${Math.round((Date.now() - t0) / 1000)} s).`)
process.exit(wrong.length ? 1 : 0)
