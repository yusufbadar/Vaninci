/**
 * Draws a house for each of the five artists on a running site, in a browser as it is installed, and says how long the paint takes
 * and what the browser complains about. Made for Windows, whose graphics system no other computer has. Reads only.
 *   node tools/windows.mjs chrome|edge URL OUT [ms to wait for each]
 */
import { mkdirSync } from 'node:fs'
import path from 'node:path'
import puppeteer from 'puppeteer-core'

const [which = 'chrome', url = 'https://vaninci.com', out = 'out', most = '150000'] = process.argv.slice(2)
const executablePath = process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
  : { chrome: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', edge: 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe' }[which]
mkdirSync(out, { recursive: true })
const browser = await puppeteer.launch({ executablePath, headless: true, protocolTimeout: 300_000, args: ['--enable-gpu', '--ignore-gpu-blocklist'] })
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
let bad = 0
console.log(await browser.version(), process.platform)
for (const artist of ['vangogh', 'leonardo', 'picasso', 'monet', 'michelangelo']) {
  const context = await browser.createBrowserContext(), page = await context.newPage(), said = new Set(), hear = (text) => { if (!/cloudflareinsights/.test(text)) said.add(text.slice(0, 1500)) }
  page.on('console', (m) => hear(`${m.type()}: ${m.text()}`)); page.on('pageerror', (e) => hear(`error: ${e.message}`)); page.on('requestfailed', (r) => hear(`failed: ${r.url()} ${r.failure()?.errorText}`))
  page.on('workercreated', (w) => w.on('console', (m) => hear(`painter ${m.type()}: ${m.text()}`)))
  try {
    await page.setViewport({ width: 1366, height: 650 })
    const answer = await page.goto(`${url}/?artist=${artist}`, { waitUntil: 'load', timeout: 60_000 }), sheet = await page.waitForSelector('.paper__sheet', { timeout: 30_000 })
    if (artist === 'vangogh') console.log(await page.evaluate(() => { const g = document.createElement('canvas').getContext('webgl2'), e = g?.getExtension('WEBGL_debug_renderer_info'); return g ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : 'NO WEBGL2' }))
    const { x, y, width, height } = await sheet.boundingBox()
    for (const pts of [[[300, 400], [300, 650], [700, 650], [700, 400], [300, 400]], [[270, 410], [500, 220], [730, 410]]]) {
      const at = pts.map(([a, b]) => [x + a / 1000 * width, y + b / 800 * height])
      await page.mouse.move(...at[0]); await page.mouse.down()
      // Like a hand, which does not wait for the computer: one that did would stop for seconds, and a pen held still has its shape put right.
      const steps = []
      for (let i = 1; i < at.length; i++) for (let k = 1; k <= 10; k++) {
        steps.push(page.mouse.move(at[i - 1][0] + (at[i][0] - at[i - 1][0]) * k / 10, at[i - 1][1] + (at[i][1] - at[i - 1][1]) * k / 10))
        await wait(16)
      }
      await Promise.all(steps)
      await page.mouse.up()
    }
    const painting = await page.$('.painting'), from = Date.now()
    let took = 0, words = ''
    while (!took && Date.now() - from < Number(most)) {
      // A blank canvas packs into next to nothing, a painting does not.
      if ((await painting.screenshot({ type: 'png' })).length > 150_000) took = Date.now() - from
      const now = await painting.evaluate((e) => [...e.querySelectorAll('p')].map((p) => p.textContent).join(' '))
      if (now && now !== words) console.log(`      ${artist}, ${Date.now() - from} ms: "${words = now}"`)
      if (/cannot paint/.test(words)) break
      if (!took) await wait(500)
    }
    if (!took) bad++
    console.log(`${took ? 'ok   ' : 'WRONG'} ${artist}: page ${answer?.status()}, ${took ? `paint after ${took} ms` : 'no paint'}`)
  } catch (e) { bad++; console.log(`WRONG ${artist}: ${e.message}`) }
  await page.screenshot({ path: path.join(out, `${which}-${artist}.png`) }).catch(() => {})
  for (const text of said) console.log(`      ${text}`)
  await context.close()
}
await browser.close()
process.exit(bad ? 1 : 0)
