/**
 * Helpers for the scripts beside this file. Each script shows one problem: it answers "BROKEN ..." while the problem is
 * there and "HOLDS ..." once it is fixed. They need the built site (`npm run build`) and a server with a folder of its own:
 *
 *   DATA_DIR=/tmp/edge/data PORT=4361 node server/index.ts
 *   node tools/look.mjs --url http://127.0.0.1:4361/ --do docs/audit/edge-cases/too-much-ink.mjs --out /tmp/edge/shot
 *
 * Points on the paper are in board units: x 0 to 1000, y 0 to 800.
 */
import http from 'node:http'
import { decode, pack, unpack } from '../../../src/engine/codec.ts'
export { pack, unpack }

export const says = (broken, text) => `${broken ? 'BROKEN' : 'HOLDS '} ${text}`
export const wait = (ms) => new Promise((r) => setTimeout(r, ms))
/** Waits until fn() is true in the page; false after `most` ms. */
export const until = (page, fn, most = 10_000, ...args) => page.waitForFunction(fn, { timeout: most, polling: 50 }, ...args).then(() => true, () => false)
export const siteOf = (page) => new URL(page.url()).origin

/** Opens the studio (again) and waits for the paper. */
export async function studio(page, url) {
  if (url) await page.goto(url, { waitUntil: 'load' })
  await until(page, () => !!document.querySelector('.paper .ink'))
  await wait(400)
}
/** The studio opens blank and offers the last drawing: takes it up on that. False where nothing is offered. */
export async function bringBack(page) {
  const offered = await until(page, () => !!document.querySelector('.paper__back'), 1500)
  if (offered) { await page.click('.paper__back'); await wait(900) }
  return offered
}
/** Loads the page again and brings back what was on the paper, as a visitor does. */
export async function reload(page) { await page.reload({ waitUntil: 'load' }); await studio(page); await wait(800); return bringBack(page) }
/** Opens the studio in a browser that remembers nothing but this drawing (packed), and lays it on the paper. */
export async function lay(page, site, packed) {
  await page.goto(`${site}/robots.txt`) // a page without the studio, which would write its own paper down
  await page.evaluate((d) => { localStorage.clear(); sessionStorage.clear(); localStorage.setItem('vaninci:drawing', d) }, packed)
  await studio(page, `${site}/`)
  if (!await bringBack(page)) throw new Error('the studio does not offer the last drawing')
}

/** One stroke with the mouse. */
export async function draw(page, points) {
  const box = await page.$eval('.paper .ink', (e) => { const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, k: r.width / 1000 } })
  const at = ([x, y]) => [box.x + x * box.k, box.y + y * box.k]
  await page.mouse.move(...at(points[0]))
  await page.mouse.down()
  for (const p of points.slice(1)) await page.mouse.move(...at(p))
  await page.mouse.up()
}
export const line = (ax, ay, bx, by, n = 8) => Array.from({ length: n + 1 }, (_, i) => [ax + ((bx - ax) * i) / n, ay + ((by - ay) * i) / n])

/** Reads what the studio wrote down, however large: packed, or raw behind a full stop when the page went away in a hurry. */
const WIDE = { marks: 1e5, points: 1e7, ink: 1e9, paint: 1e11, fills: 1e5, not: 1e4, bytes: 1e8, text: 1e8 }
async function read(text) {
  if (!text) return null
  try { return (text[0] === '.' ? decode(new Uint8Array(Buffer.from(text.slice(1), 'base64url')), WIDE) : await unpack(text, WIDE)).marks } catch (e) { return `unreadable: ${e.message}` }
}
/** What this tab remembers as its drawing, on the paper or one press away: a list of marks, null for nothing, a sentence if it cannot be read. */
export const kept = async (page) => read(await page.evaluate(() => sessionStorage.getItem('vaninci:drawing') ?? localStorage.getItem('vaninci:drawing')))
/** What a new tab offers. */
export const keptForAll = async (page) => read(await page.evaluate(() => localStorage.getItem('vaninci:drawing')))
export const count = (marks) => (Array.isArray(marks) ? `${marks.length} marks` : marks ?? 'nothing')

/** Presses a button or a link by its name. */
export const press = (page, name) => page.evaluate((n) => {
  const b = [...document.querySelectorAll('button, a')].find((e) => (e.getAttribute('aria-label') ?? e.textContent).trim() === n)
  if (!b) throw new Error(`nothing here is called ${n}`)
  b.click()
}, name)
/** What the page tells in words outside of buttons: alerts, status lines and the notes on the paper. */
export const told = (page) => page.evaluate(() => [...document.querySelectorAll('[role=alert], [role=status], .painting__sorry, .ink__note[data-on]')].filter((e) => e.checkVisibility()).map((e) => e.textContent.trim()).filter(Boolean).join(' / '))
export const text = (page, selector) => page.evaluate((s) => document.querySelector(s)?.textContent.trim() ?? null, selector)
export const pick = (page, artist) => page.evaluate((a) => document.querySelector(`input[name=artist][value=${a}]`).click(), artist)

/** Runs `code` in the painter's worker before the painter's own script. Call it before the page is loaded. */
export const inPainter = (page, code) => page.evaluateOnNewDocument((code) => {
  const Real = window.Worker
  window.Worker = class extends Real {
    constructor(url, o) {
      const first = `const held = [], hold = (e) => held.push(e); self.addEventListener('message', hold)\n${code}\nimport(${JSON.stringify(new URL(url, location.href).href)}).then(() => { self.removeEventListener('message', hold); held.forEach((e) => self.onmessage(e)) })`
      super(URL.createObjectURL(new Blob([first], { type: 'text/javascript' })), o)
      window.painterThread = this
    }
  }
}, code)

/**
 * A bad line in front of the site, for the time of one script. `line.rule = { match: /regexp/, how }` with how
 *   'never' (no answer), 'cut' (breaks off at once), 'half' (breaks off in the middle of the answer), 'lost' (the server does
 *   the work, the answer is lost), 'slow' (after ms), or a status such as 404.
 */
export async function badLine(site) {
  const to = new URL(site), line = { rule: null }
  const server = http.createServer(async (req, res) => {
    const rule = line.rule?.match.test(req.url) && (!line.rule.method || line.rule.method === req.method) ? line.rule : null, parts = []
    if (rule?.how === 'cut') return req.socket.destroy()
    for await (const b of req) parts.push(b)
    if (rule?.how === 'never') return
    if (typeof rule?.how === 'number') { res.writeHead(rule.how, { 'content-type': 'text/html' }); return res.end('<h1>No</h1>') }
    if (rule?.how === 'slow') await wait(rule.ms)
    http.request({ host: to.hostname, port: to.port, path: req.url, method: req.method, headers: req.headers }, (r) => {
      if (rule?.how === 'lost') { r.resume(); return r.on('end', () => req.socket.destroy()) }
      if (rule?.how === 'half') { res.writeHead(r.statusCode, r.headers); r.once('data', (b) => { res.write(b.subarray(0, b.length >> 1)); setTimeout(() => req.socket.destroy(), 200) }); return }
      res.writeHead(r.statusCode, r.headers)
      r.pipe(res)
    }).on('error', () => req.socket.destroy()).end(Buffer.concat(parts))
  })
  await new Promise((r) => server.listen(0, '127.0.0.1', r))
  line.url = `http://127.0.0.1:${server.address().port}`
  line.close = () => { server.closeAllConnections(); server.close() }
  return line
}

/** Hangs a small drawing in the gallery without a browser; gives its id and the key to take it down. */
export async function hang(site, title = 'Test', strokes = 2) {
  const wave = (y) => ({ t: 'pencil', c: 0x111111, s: 6, o: 1, p: line(100, y, 900, y, 30).flatMap(([x, h], i) => [x, h + (i % 5) * 20, 0.5]) })
  const data = await pack({ v: 1, marks: Array.from({ length: strokes }, (_, i) => wave(200 + i * 120)) })
  const r = await fetch(`${site}/api/art`, { method: 'POST', headers: { 'content-type': 'application/json', origin: site }, body: JSON.stringify({ title, by: '', artist: 'vangogh', mode: 'saintremy', imagination: 0.8, data }) })
  if (!r.ok) throw new Error(`the gallery refused: ${r.status} ${await r.text()}`)
  return r.json()
}
/** Enough paintings for a second page of the wall. */
export async function longWall(site) { while (!(await (await fetch(`${site}/api/art?x=${Date.now()}`)).json()).next) await hang(site) }

/** The middle of a picture (base64) as 40 x 32 plain colours, to compare two paintings; `apart` says how far they are from each other, 0 to 255. */
export const small = (page, picture, type = 'png') => page.evaluate(async (data) => {
  const img = new Image()
  img.src = data
  await img.decode()
  const c = Object.assign(document.createElement('canvas'), { width: 40, height: 32 }).getContext('2d')
  c.imageSmoothingQuality = 'high'
  c.drawImage(img, img.width * 0.2, img.height * 0.2, img.width * 0.6, img.height * 0.6, 0, 0, 40, 32)
  return [...c.getImageData(0, 0, 40, 32).data].filter((_, i) => i % 4 < 3)
}, `data:image/${type};base64,${picture}`)
export const apart = (a, b) => Math.round(a.reduce((sum, v, i) => sum + Math.abs(v - b[i]), 0) / a.length * 10) / 10

/** What a visitor sees on the paper from top to bottom, a little left of the middle: how many percent of it are light, and how many thin dark lines cross it. */
export async function across(page) {
  const shot = await (await page.$('.paper .ink')).screenshot({ encoding: 'base64', captureBeyondViewport: false })
  return page.evaluate(async (data) => {
    const image = new Image(), H = 400
    image.src = `data:image/png;base64,${data}`
    await image.decode()
    const c = Object.assign(document.createElement('canvas'), { width: 1, height: H }).getContext('2d', { willReadFrequently: true })
    c.drawImage(image, image.width * 0.45, 0, 1, image.height, 0, 0, 1, H)
    const d = c.getImageData(0, 0, 1, H).data, dark = Array.from({ length: H }, (_, y) => d[y * 4] < 200)
    let lines = 0
    for (let y = 1, from = 0; y < H; y++) { if (dark[y] && !dark[y - 1]) from = y; else if (!dark[y] && dark[y - 1] && from && y - from < 12) lines++ }
    return { light: Math.round((dark.filter((v) => !v).length / H) * 100), lines }
  }, shot)
}
