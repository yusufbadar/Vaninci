/**
 * Which paint program does a graphics system take so long to build? Lets the painter work in the page instead of beside it, where
 * its calls can be timed, and waits for every single program. Reads only. Used on Windows (.github/workflows/windows.yml).
 *   node tools/windows-programs.mjs chrome|edge URL OUT [vangogh,monet,…]
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import puppeteer from 'puppeteer-core'

const [which = 'chrome', url = 'https://vaninci.com', out = 'out', artists = 'vangogh,monet,leonardo,picasso,michelangelo'] = process.argv.slice(2)
const executablePath = process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
  : { chrome: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', edge: 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe' }[which]
mkdirSync(out, { recursive: true })
const browser = await puppeteer.launch({ executablePath, headless: true, protocolTimeout: 600_000, args: ['--enable-gpu', '--ignore-gpu-blocklist'] })
for (const artist of artists.split(',')) {
  const context = await browser.createBrowserContext(), page = await context.newPage()
  await page.setViewport({ width: 1366, height: 650 })
  await page.evaluateOnNewDocument(() => {
    delete HTMLCanvasElement.prototype.transferControlToOffscreen
    const gl = WebGL2RenderingContext.prototype, sources = new WeakMap(), parts = new WeakMap(), of = new WeakMap(), log = globalThis.programs = []
    const { shaderSource, attachShader, linkProgram, useProgram } = gl
    gl.shaderSource = function (s, text) { sources.set(s, text); return shaderSource.call(this, s, text) }
    gl.attachShader = function (p, s) { parts.set(p, [...(parts.get(p) ?? []), sources.get(s)]); return attachShader.call(this, p, s) }
    gl.linkProgram = function (p) {
      const from = performance.now(); linkProgram.call(this, p)
      const good = this.getProgramParameter(p, this.LINK_STATUS), one = { build: performance.now() - from, good, draw: 0, parts: parts.get(p) }
      of.set(p, one); log.push(one)
    }
    // Direct3D builds some programs once more when they are first drawn with.
    let now = null
    gl.useProgram = function (p) { now = p && of.get(p); return useProgram.call(this, p) }
    for (const name of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced']) {
      const draw = gl[name]
      gl[name] = function (...a) { const from = performance.now(); draw.apply(this, a); if (now && !now.drawn) { this.readPixels(0, 0, 1, 1, this.RGBA, this.UNSIGNED_BYTE, new Uint8Array(4)); this.getError(); now.drawn = true; now.draw = performance.now() - from } }
    }
  })
  try {
    await page.goto(`${url}/?artist=${artist}`, { waitUntil: 'load', timeout: 60_000 })
    const { x, y, width, height } = await (await page.waitForSelector('.paper__sheet', { timeout: 30_000 })).boundingBox()
    await page.mouse.move(x + width * 0.3, y + height * 0.5); await page.mouse.down(); await page.mouse.move(x + width * 0.7, y + height * 0.6, { steps: 6 }); await page.mouse.up()
    let last = -1
    for (let quiet = 0; quiet < 4;) { await new Promise((r) => setTimeout(r, 1000)); const n = await page.evaluate(() => programs.length); quiet = n && n === last ? quiet + 1 : 0; last = n }
    const all = await page.evaluate(() => programs)
    all.forEach((p, i) => writeFileSync(path.join(out, `${artist}-${i}.glsl`), p.parts.join('\n//////////\n')))
    console.log(`== ${artist}: ${all.length} programs, ${Math.round(all.reduce((n, p) => n + p.build + p.draw, 0))} ms`)
    all.map((p, i) => ({ ...p, i })).sort((a, b) => b.build + b.draw - a.build - a.draw).slice(0, 8).forEach((p) => console.log(`${String(Math.round(p.build)).padStart(8)} ms to build ${String(Math.round(p.draw)).padStart(6)} ms to draw first  ${p.good ? '' : 'BROKEN '}${artist}-${p.i}.glsl, ${p.parts.join('').length} characters`))
  } catch (e) { console.log(`WRONG ${artist}: ${e.message}`) }
  await context.close()
}
await browser.close()
