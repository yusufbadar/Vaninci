#!/usr/bin/env node
/**
 * npm run speed   How long does it all take, from the pencil to the finished picture?
 *
 *   npm run build && npm run speed              this project, in about two minutes
 *   npm run speed -- --against DIR              beside it another copy of the project. They take turns, so a busy computer slows both
 *   options: --only start|pencil|steps|rest     one of the four parts
 *            --sizes small,typical,busy,largest --artists vangogh,monet:sunrise
 *            --line 1.6,150                     start on a slower line, in Mbit/s and ms there and back: a phone's, or 5,28 for a cable
 *            --known                            start as on a later visit, when the graphics chip knows all programs already
 *            --profile                          with the pencil: which functions take the time, on the page and in the painter's thread
 *
 * start    the finished build on a first visit, with empty caches and a graphics chip that has seen none of the programs: how much
 *          is fetched and how long it takes until the paper takes a line and until the painter is ready, when the largest part
 *          of the page was there, from the first line until its first paint shows (the canvas is white before), the same if
 *          somebody draws from the first moment on, the longest time the page was deaf up to and with the first line, how long
 *          in all that early line stands still until it is painted (every time the page shows nothing new for more than
 *          50 ms), and from a click on another artist until the first dab in that hand
 * pencil   real pointer events on the real paper with the real painter behind it: from the hand to the paper, from the hand to
 *          the painting, and every jam on the page of more than 50 ms
 * steps    each step alone, while a stroke grows and when it ends: reading the drawing, composing it, the artist's own share of
 *          that, painting on the processor and on the graphics chip
 * rest     what one picture costs at full size: while a finished painting moves by itself, up to 30 times a second (some hands
 *          stand still), and when everything is painted anew, a little further to the right each time, so that nothing kept helps
 *
 * Times are in ms: the middle one of many, and in brackets the shortest, which a busy computer disturbs least.
 */
import { spawn } from 'node:child_process'
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import http from 'node:http'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { brotliCompressSync } from 'node:zlib'
import esbuild from 'esbuild'
import puppeteer from 'puppeteer-core'
import { acquire, shut } from './queue.mjs'
import { drawings } from './speed-drawings.ts'

for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.once(signal, () => process.exit(1))
const args = process.argv.slice(2), opt = (name) => { const i = args.indexOf(`--${name}`); return i < 0 ? null : args[i + 1] }, list = (name, or) => (opt(name) ?? or).split(',')
const here = path.dirname(import.meta.dirname), copies = [...(opt('against') ? [{ name: 'other', root: path.resolve(opt('against')) }] : []), { name: 'now', root: here }]
const wants = (part) => !opt('only') || opt('only') === part, wait = (ms) => new Promise((r) => setTimeout(r, ms))
const HANDS = ['vangogh', 'leonardo', 'picasso', 'monet', 'michelangelo'], size = drawings()

const middle = (a) => a.toSorted((x, y) => x - y)[a.length >> 1]
const ms = (a) => { const v = a.filter(Number.isFinite), f = (x) => (x < 9.95 ? x.toFixed(1) : x.toFixed(0)); return v.length > 1 ? `${f(middle(v))} (${f(Math.min(...v))})` : v.length ? f(v[0]) : '-' }
/** `rows` of cells under their names; more rows may follow under the same names */
function table(head) {
  const wide = head.map((h) => Math.max(h.length, 12)), line = (cells) => console.log(cells.map((c, i) => (i ? String(c).padStart(wide[i]) : String(c).padEnd(38))).join('   ').trimEnd())
  console.log()
  line(head)
  return line
}

/* ------------------------------------------------------------------ start */

/**
 * The graphics chip and its driver remember every program they have seen. A number that nobody has used before, in a condition
 * that never holds, makes all of them new again.
 */
const UNSEEN = `{ const p = WebGL2RenderingContext.prototype, was = p.shaderSource, n = 1e6 + Math.floor(Math.random() * 1e9)
p.shaderSource = function (s, text) {
  const at = text.lastIndexOf('void main(){') + 12, never = text.includes('gl_Position') ? 'if (gl_VertexID < -' + n + ') { gl_Position = vec4(' + n + '.5); return; }' : 'if (gl_FragCoord.x < -' + n + '.5) discard;'
  was.call(this, s, at < 12 ? text : text.slice(0, at) + never + text.slice(at))
} }\n`

/** Stands between the browser and the server at that port, and is as slow as the line asked for: all that is fetched shares it. `changed`: files it has a version of its own of. */
function between(port, changed) {
  const [speed, delay] = opt('line') ? opt('line').split(',').map(Number) : [Infinity, 0]
  let free = 0
  return http.createServer(async (q, r) => {
    if (delay) await wait(delay)
    q.pipe(http.request({ host: '127.0.0.1', port, path: q.url, method: q.method, headers: q.headers }, async (a) => {
      const own = changed[q.url], { 'content-length': length, ...headers } = a.headers
      r.writeHead(a.statusCode, own ? { ...headers, 'content-encoding': 'br' } : { ...headers, ...(length && { 'content-length': length }) })
      if (own) a.resume()
      for await (const part of own ? [own] : a) { free = Math.max(free, Date.now()) + part.length / (speed * 125); if (free > Date.now()) await wait(free - Date.now()); r.write(part) }
      r.end()
    }).on('error', () => r.destroy()))
  })
}
const listen = (server) => new Promise((ok) => server.listen(0, '127.0.0.1', () => ok(server.address().port)))

/** The finished build of a copy, served by its own server. */
async function site({ root }) {
  if (!existsSync(path.join(root, 'dist/index.html'))) return null
  const free = http.createServer(), port = await listen(free), folder = mkdtempSync(path.join(tmpdir(), 'vaninci-speed-'))
  await new Promise((ok) => free.close(ok))
  const server = spawn(process.execPath, ['server/index.ts'], { cwd: root, stdio: 'ignore', env: { ...process.env, PORT: String(port), HOST: '127.0.0.1', DATA_DIR: folder, SITE_URL: '', TRUST_PROXY: '0' } })
  process.once('exit', () => { server.kill(); rmSync(folder, { recursive: true, force: true }) }) // also when somebody stops us halfway
  for (let i = 0; i < 150 && !(await fetch(`http://127.0.0.1:${port}/api/health`).then((r) => r.ok, () => false)); i++) await wait(100)
  const assets = path.join(root, 'dist/assets'), painter = readdirSync(assets).filter((f) => /^worker-.*\.js$/.test(f))
  const line = between(port, args.includes('--known') ? {} : Object.fromEntries(painter.map((f) => [`/assets/${f}`, brotliCompressSync(UNSEEN + readFileSync(path.join(assets, f), 'utf8'))])))
  return { url: `http://127.0.0.1:${await listen(line)}`, close() { line.close(); line.closeAllConnections(); server.kill(); rmSync(folder, { recursive: true, force: true }) } }
}

/** One visit with an empty cache. `all`: and then every other artist, too. `eager`: somebody draws from the first moment on, and only the times count in which the page shows nothing new. */
async function visit(browser, url, all, eager) {
  const context = await browser.createBrowserContext(), page = await context.newPage()
  try {
    await page.setViewport({ width: 1440, height: 900 })
    await page.evaluateOnNewDocument(() => {
      const told = (globalThis.told = { jams: [0] })
      new PerformanceObserver((l) => { for (const e of l.getEntries()) told.jams.push(e.duration) }).observe({ type: 'longtask', buffered: true })
      new PerformanceObserver((l) => { told.largest = l.getEntries().at(-1).startTime }).observe({ type: 'largest-contentful-paint', buffered: true })
      // from the first line on: when does the white canvas beside it show anything?
      const eye = new OffscreenCanvas(25, 20).getContext('2d', { willReadFrequently: true })
      const white = () => { const c = document.querySelector('.painting__canvas'); eye.fillStyle = '#fff'; eye.fillRect(0, 0, 25, 20); if (c) eye.drawImage(c, 0, 0, 25, 20); return eye.getImageData(0, 0, 25, 20).data.every((v) => v > 250) }
      const watch = (t) => { if (white()) requestAnimationFrame(watch); else told.paint = t }
      addEventListener('pointerdown', (e) => { if (told.down) return; told.down = e.timeStamp; if (white()) requestAnimationFrame(watch); else told.paint = NaN }, true)
      // the painter's thread says when it is ready, and when the first picture in another hand is there
      globalThis.Worker = class extends Worker { constructor(...a) { super(...a); this.addEventListener('message', ({ data }) => { if (data?.type === 'painted') told[data.artist] ??= performance.now() }) } }
      const look = () => { if (document.querySelector('.ink')) told.paper = performance.now(); else requestAnimationFrame(look) }
      requestAnimationFrame(look)
      told.still = 0
      let last = 0
      const beat = (t) => { if (told.pen && t - last > 50) told.still += t - last; last = t; requestAnimationFrame(beat) }
      requestAnimationFrame(beat)
    })
    await page.goto(url, { waitUntil: 'domcontentloaded' })
    if (eager) {
      await page.waitForFunction(() => globalThis.told.paper, { timeout: 90_000, polling: 20 })
      const { x, y, width, height } = await page.evaluate(() => { globalThis.told.pen = true; return document.querySelector('.ink').getBoundingClientRect().toJSON() }), round = (i) => page.mouse.move(x + (0.5 + 0.2 * Math.sin(i / 9)) * width, y + (0.5 + 0.2 * Math.cos(i / 7)) * height)
      await round(0)
      await page.mouse.down()
      for (let i = 1; !(await page.evaluate(() => 'paint' in globalThis.told)) && i < 9000; i++) await round(i)
      await wait(300)
      await page.mouse.up()
      return page.evaluate(() => ({ still: globalThis.told.still, early: globalThis.told.paint - globalThis.told.down }))
    }
    await page.waitForFunction(() => globalThis.told.vangogh, { timeout: 90_000, polling: 50 })
    const { paper, vangogh, largest, got } = await page.evaluate(() => ({ ...globalThis.told, got: performance.getEntries().filter((e) => e.transferSize).map((e) => [e.responseEnd, e.transferSize]) }))
    // what the thread fetched by itself
    const more = await Promise.all(page.workers().map((w) => w.evaluate(() => performance.getEntriesByType('resource').filter((e) => e.transferSize).map((e) => [performance.timeOrigin + e.responseEnd, e.transferSize])).catch(() => []))), zero = await page.evaluate(() => performance.timeOrigin)
    const files = [...got, ...more.flat().map(([t, b]) => [t - zero, b])], until = (t) => files.reduce((s, [end, b]) => s + (end <= t ? b : 0), 0) / 1000
    const change = [], b = await page.evaluate(() => { const { x, y, width: w, height: h } = document.querySelector('.ink').getBoundingClientRect(); return { x, y, w, h } })
    if (all) await wait(1200)
    // a first line, on the real page with all that listens to it
    await page.mouse.move(b.x + 0.3 * b.w, b.y + 0.4 * b.h)
    await page.mouse.down()
    await page.mouse.move(b.x + 0.7 * b.w, b.y + 0.6 * b.h, { steps: 30 })
    await page.mouse.up()
    await page.waitForFunction(() => 'paint' in globalThis.told, { timeout: 60_000, polling: 20 })
    await wait(400)
    const { jams, paint, down } = await page.evaluate(() => globalThis.told), jam = Math.max(...jams)
    for (const id of all ? HANDS.slice(1) : []) {
      // people point before they click
      await page.hover(`label:has(input[name="artist"][value="${id}"])`)
      await wait(700)
      const t = await page.evaluate((id) => { delete globalThis.told[id]; const t = performance.now(); document.querySelector(`input[name="artist"][value="${id}"]`).click(); return t }, id)
      await page.waitForFunction((id) => globalThis.told[id], { timeout: 60_000, polling: 20 }, id)
      change.push((await page.evaluate((id) => globalThis.told[id], id)) - t)
      await wait(500)
    }
    return { paper, ready: vangogh, largest, small: until(paper), whole: until(vangogh), line: paint - down, jam, change }
  } finally { await context.close() }
}

async function start(browser) {
  const open = []
  for (const c of copies) { const s = await site(c); if (s) open.push({ ...c, ...s, seen: [] }); else console.log(`\n${c.name}: no finished build in ${c.root}, so no start. Run npm run build there first.`) }
  try {
    for (let i = 0; i < 5; i++) for (const s of i % 2 ? open.toReversed() : open) s.seen.push(await visit(browser, s.url, i === 0, i > 2))
    if (!open.length) return
    const row = table([opt('line') ? `start, ${opt('line').replace(',', ' Mbit/s, ')} ms` : 'start', 'kB until paper', 'paper ready', 'largest paint', 'kB until painter', 'painter ready', 'a line, its paint', 'an early line', 'stands still', 'longest jam', 'another artist'])
    for (const { name, seen } of open) {
      const all = (k) => seen.flatMap((v) => v[k] ?? []), kB = (k) => middle(all(k)).toFixed(0)
      row([name, kB('small'), ms(all('paper')), ms(all('largest')), kB('whole'), ms(all('ready')), ms(all('line')), ms(all('early')), ms(all('still')), Math.max(...all('jam')) ? ms(all('jam')) : 'none', ms(all('change'))])
    }
  } finally { for (const s of open) s.close() }
}

/* ------------------------------------------------------------------ pencil and steps */

/** A page with the paper and the painter of every copy, bundled as they are in its sources. */
async function desks(browser) {
  const files = {}, texts = {}
  for (const { name, root } of copies) {
    // this tool's own files, over the sources of that copy
    const theirs = { name: 'theirs', setup: (b) => b.onResolve({ filter: /^\.\.\/src\// }, (a) => (path.dirname(a.importer) === import.meta.dirname ? { path: path.join(root, a.path.slice(3)) } : undefined)) }
    const pack = async (file, format) => (await esbuild.build({ entryPoints: [path.join(import.meta.dirname, file)], bundle: true, write: false, outdir: '/', format, target: 'es2023', logLevel: 'error', plugins: [theirs] })).outputFiles
    const page = await pack('speed.ts', 'esm'), text = (end) => page.find((f) => f.path.endsWith(end))?.text ?? ''
    files[`/${name}/`] = ['text/html', `<!doctype html><meta charset="utf-8"><link rel="icon" href="data:,"><title>${name}</title><style>${text('.css')}body{margin:0;display:flex;gap:20px}#paper,#painting{position:relative;inline-size:640px;block-size:512px;overflow:clip;container-type:inline-size}#painting canvas{inline-size:100%;block-size:100%}</style><div id="paper"></div><div id="painting"></div><script type="module" src="page.js"></script>`]
    texts[name] = [text('.js'), (await pack('speed-worker.ts', 'esm'))[0].text]
    files[`/${name}/page.js`] = ['text/javascript', texts[name][0]]
    files[`/${name}/worker.ts`] = ['text/javascript', texts[name][1]]
  }
  const server = http.createServer((q, r) => { const [type, body] = files[q.url] ?? ['text/plain', '']; r.writeHead(body ? 200 : 404, { 'content-type': type, 'cross-origin-opener-policy': 'same-origin', 'cross-origin-embedder-policy': 'require-corp' }); r.end(body) }), port = await listen(server), pages = {}
  for (const { name } of copies) {
    const page = (pages[name] = await browser.newPage())
    page.on('pageerror', (e) => console.error(`${name}:`, e.message ?? e))
    page.on('console', (m) => { if (m.type() === 'error') console.error(`${name}:`, m.text()) })
    await page.setViewport({ width: 1320, height: 540 })
    await page.goto(`http://127.0.0.1:${port}/${name}/`)
    await page.waitForFunction(() => globalThis.speed)
  }
  return { pages, texts, close() { server.close(); server.closeAllConnections() } }
}
/** Which drawings in which hands: every size in the first hand, the typical one in all others. */
const work = () => { const sizes = list('sizes', 'small,typical,busy,largest'), hands = list('artists', HANDS.join(',')); return opt('sizes') || opt('artists') ? sizes.flatMap((s) => hands.map((h) => [s, h])) : [...sizes.map((s) => [s, hands[0]]), ...hands.slice(1).map((h) => ['typical', h])] }
const called = (name, marks, hand) => `${copies.length > 1 ? `${name.padEnd(6)}` : ''}${hand}, ${marks.length} marks`

/** The largest drawing with room for one more line: a few marks less, and a third of their points, much as the paper keeps them when it fills up. */
const roomy = (marks) => marks.slice(0, -20).map((m) => ({ ...m, p: m.p.filter((_, i, p) => Math.floor(i / 3) % 3 === 0 || i >= p.length - 3) }))

/** One long stroke with a hundred points, as a mouse on a desk brings them. */
async function stroke(page, cdp) {
  await page.bringToFront()
  await page.evaluate(() => globalThis.speed.seen())
  const pen = (type, x, y) => cdp.send('Input.dispatchMouseEvent', { type, x: x * 0.64, y: y * 0.64, button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1 })
  await pen('mousePressed', 300, 300)
  for (let i = 1; i <= 100; i++) await Promise.all([pen('mouseMoved', 300 + i * 4 + 30 * Math.sin(i / 14), 300 + 120 * Math.sin(i / 28)), wait(8)])
  await wait(150)
  const grows = await page.evaluate(() => globalThis.speed.seen()), up = await page.evaluate(() => performance.timeOrigin + performance.now())
  await pen('mouseReleased', 700, 300)
  await wait(700)
  const ends = await page.evaluate(() => globalThis.speed.seen()), { sent, events, frames, jams } = grows
  const done = (told, all) => { const f = all.find((f) => f.told > told); return f ? f.to + f.gpu : NaN }, last = ends.sent.findIndex((m) => m.type === 'marks')
  return {
    paper: events.filter((e) => e.frame).map((e) => e.frame - e.hand),
    // the first picture that knew what this movement of the hand had brought
    painting: events.flatMap((e) => { const k = sent.findIndex((m) => m.at >= e.from && m.at <= e.to); return k < 0 ? [] : [done(k, frames) - e.hand] }),
    frame: frames.filter((f) => f.gpu > 0).map((f) => f.to - f.from), chip: frames.map((f) => f.gpu).filter((g) => g > 0),
    lifted: [last < 0 ? NaN : done(last, ends.frames) - up], jams: [...jams, ...ends.jams],
  }
}

/** Takes a profile of both threads of a page while something is done there, and adds the own time of every function to `sums`. */
async function profiled(clients, texts, sums, work) {
  if (!args.includes('--profile')) return work()
  for (const c of clients) { await c.send('Profiler.enable'); await c.send('Profiler.setSamplingInterval', { interval: 250 }); await c.send('Profiler.start') }
  const done = await work()
  for (const [i, c] of clients.entries()) {
    const { profile: { nodes, samples, timeDeltas } } = await c.send('Profiler.stop'), sum = (sums[i] ??= new Map())
    // the bundle says above every part which file it came from
    const text = texts[i].split('\n'), file = (at) => { while (at > 0 && !/^\/\/ \S+\.\w+$/.test(text[at])) at--; return at > 0 ? path.basename(text[at]) : '' }
    const names = new Map(nodes.map(({ id, callFrame: f }) => [id, `${f.functionName || 'a function'}${f.url ? `, ${file(f.lineNumber)}` : ''}`]))
    samples.forEach((id, k) => { const n = names.get(id); if (!/^\((idle|root)\)/.test(n)) sum.set(n, (sum.get(n) ?? 0) + timeDeltas[k] / 1000) })
  }
  return done
}

async function pencil(pages, texts) {
  const cdp = Object.fromEntries(await Promise.all(Object.entries(pages).map(async ([k, p]) => [k, await p.createCDPSession()]))), sums = Object.fromEntries(copies.map((c) => [c.name, []]))
  let strokes = 0
  const row = table(['pencil', 'hand to paper', 'to painting', 'its frame', 'its chip', 'after the end', 'jams > 50 ms'])
  for (const [what, hand] of work()) {
    const seen = Object.fromEntries(copies.map((c) => [c.name, []])), [artist, mode] = hand.split(':'), marks = what === 'largest' ? roomy(size.largest) : size[what]
    for (const { name } of copies) {
      // a page behind another one paints nothing
      await pages[name].bringToFront()
      await pages[name].evaluate((...a) => { globalThis.speed.show(...a); return globalThis.speed.ask('stands') }, marks, artist, mode)
      await wait(1200)
    }
    for (let i = 0; i < copies.length; i++) for (const { name } of i ? copies.toReversed() : copies) { const page = pages[name]; seen[name].push(await profiled([cdp[name], page.workers()[0].client], texts[name], sums[name], () => stroke(page, cdp[name]))) }
    strokes += copies.length
    for (const { name } of copies) { const all = (k) => seen[name].flatMap((s) => s[k]); row([called(name, marks, hand), ms(all('paper')), ms(all('painting')), ms(all('frame')), ms(all('chip')), ms(all('lifted')), all('jams').length ? `${all('jams').length}, up to ${Math.max(...all('jams')).toFixed(0)}` : 'none']) }
  }
  for (const [name, threads] of Object.entries(sums)) for (const [i, sum] of threads.entries()) {
    const f = (v) => (v / strokes).toFixed(1).padStart(6), all = [...sum].sort((a, b) => b[1] - a[1])
    console.log(`\n${copies.length > 1 ? `${name}, ` : ''}${['the page', "the painter's thread"][i]}: ${f(all.reduce((s, [, v]) => s + v, 0)).trim()} ms for each stroke, which takes about a second\n${all.slice(0, 12).map(([k, v]) => `${f(v)}   ${k}`).join('\n')}`)
  }
}

async function steps(pages) {
  const row = table(['steps', 'reading', 'composing', 'own share', 'painting', 'chip'])
  for (const [what, hand] of work()) {
    const seen = Object.fromEntries(copies.map((c) => [c.name, { first: [], grows: [], ends: [] }])), [artist, mode] = hand.split(':'), many = what === 'largest' ? 4 : 12
    const ask = async (name, job, o) => { seen[name][job].push(await pages[name].evaluate((job, o) => globalThis.speed.ask(job, o), job, o)) }
    for (const { name } of copies) await ask(name, 'first', { marks: size[what], artist, mode })
    for (let i = 1; i <= many; i++) for (const { name } of i % 2 ? copies : copies.toReversed()) await ask(name, 'grows', { part: i / many })
    for (const { name } of copies) await ask(name, 'ends')
    for (const [job, said] of [['first', 'first look'], ['grows', 'a stroke grows'], ['ends', 'and ends']]) for (const { name } of copies) {
      const all = seen[name][job], of = (k) => ms(all.map((s) => s[k]))
      row([`${called(name, size[what], hand)}, ${said}`, of('read'), of('compose'), of('own share'), of('paint'), of('chip')])
    }
  }
}

async function rest(pages) {
  const sizes = [[1280, 1024], [2000, 1600]], row = table(['rest', ...sizes.flatMap(([w, h]) => [`${w} x ${h}`, 'chip'])])
  for (const hand of list('artists', HANDS.join(','))) for (const what of list('sizes', 'typical')) {
    const [artist, mode] = hand.split(':')
    for (const { name } of copies) await pages[name].evaluate(async (o) => { await globalThis.speed.ask('first', o); await globalThis.speed.ask('ends') }, { marks: size[what], artist, mode })
    for (const [job, said] of [['drifts', 'moves by itself'], ['anew', 'painted anew']]) {
      const seen = Object.fromEntries(copies.map((c) => [c.name, sizes.map(() => [])]))
      for (let i = 0; i < 2; i++) for (const { name } of i ? copies.toReversed() : copies) for (const [k, [w, h]] of sizes.entries()) seen[name][k].push(...await pages[name].evaluate((job, o) => globalThis.speed.ask(job, o), job, { w, h, many: 8 }) ?? [])
      for (const { name } of copies) if (seen[name][0].length) row([`${called(name, size[what], hand)}, ${said}`, ...seen[name].flatMap((all) => [ms(all.map((s) => s.paint)), ms(all.map((s) => s.chip))])])
    }
  }
}

// on a battery that runs low Chrome shows only every second frame, unless its settings say no
const home = mkdtempSync(path.join(tmpdir(), 'vaninci-speed-'))
writeFileSync(path.join(home, 'Local State'), JSON.stringify({ performance_tuning: { battery_saver_mode: { state: 0 } } }))
const release = await acquire(), t0 = Date.now()
const browser = await puppeteer.launch({
  userDataDir: home,
  executablePath: process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, protocolTimeout: 300_000,
  args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--no-first-run', '--disable-extensions'],
})
try {
  if (wants('start')) await start(browser)
  if (wants('pencil') || wants('steps') || wants('rest')) {
    const { pages, texts, close } = await desks(browser)
    try { if (wants('pencil')) await pencil(pages, texts); if (wants('steps')) await steps(pages); if (wants('rest')) await rest(pages) } finally { close() }
  }
  console.log(`\nThe middle one of many in ms, and the shortest in brackets. ${((Date.now() - t0) / 1000).toFixed(0)} s.`)
} finally {
  await shut(browser)
  release()
  try { rmSync(home, { recursive: true, force: true }) } catch { /* the system clears it away */ }
}
process.exit()
