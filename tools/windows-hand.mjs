/**
 * Draws the wall of a house again and again while the painter is still getting ready, and says when each movement happened, when the
 * page heard of it and how many pictures it made in between. `waits`: the next movement waits for the page's answer to the last, as
 * the other checks do; `goes on`: it does not, like a hand.
 *   node tools/windows-hand.mjs chrome|edge URL OUT
 */
import { mkdirSync } from 'node:fs'
import path from 'node:path'
import puppeteer from 'puppeteer-core'

const [which = 'chrome', url = 'https://vaninci.com', out = 'out'] = process.argv.slice(2)
const executablePath = process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
  : { chrome: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', edge: 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe' }[which]
mkdirSync(out, { recursive: true })
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const browser = await puppeteer.launch({ executablePath, headless: true, protocolTimeout: 120_000, args: ['--enable-gpu', '--ignore-gpu-blocklist'] })
for (const artist of ['michelangelo', 'vangogh', 'picasso']) for (const goesOn of [false, true]) for (let round = 0; round < 2; round++) {
  const context = await browser.createBrowserContext(), page = await context.newPage(), name = `${artist}-${goesOn ? 'goes-on' : 'waits'}-${round}`
  try {
    await page.setViewport({ width: 1366, height: 650 })
    await page.goto(`${url}/?artist=${artist}`, { waitUntil: 'load', timeout: 60_000 })
    const sheet = await page.waitForSelector('.paper__sheet', { timeout: 30_000 }), { x, y, width, height } = await sheet.boundingBox()
    await page.evaluate(() => {
      const heard = globalThis.heard = [], frames = globalThis.frames = []
      const frame = () => { frames.push(performance.now()); requestAnimationFrame(frame) }
      requestAnimationFrame(frame)
      for (const type of ['pointerdown', 'pointermove', 'pointerup']) addEventListener(type, (e) => heard.push([e.timeStamp, performance.now()]), true)
    })
    const at = [[300, 400], [300, 650], [700, 650], [700, 400], [300, 400]].map(([a, b]) => [x + a / 1000 * width, y + b / 800 * height]), sent = []
    await page.mouse.move(...at[0]); await page.mouse.down()
    for (let i = 1; i < at.length; i++) for (let k = 1; k <= 10; k++) {
      const step = page.mouse.move(at[i - 1][0] + (at[i][0] - at[i - 1][0]) * k / 10, at[i - 1][1] + (at[i][1] - at[i - 1][1]) * k / 10)
      if (goesOn) { sent.push(step); await wait(16) } else await step
    }
    await Promise.all(sent); await page.mouse.up(); await wait(300)
    const { gap, late, frames, slow } = await page.evaluate(() => {
      const { heard, frames } = globalThis
      let gap = 0, from = 0, to = 0, late = 0
      heard.forEach(([t, now], i) => { late = Math.max(late, now - t); if (i && t - heard[i - 1][0] > gap) { gap = t - heard[i - 1][0]; from = heard[i - 1][1]; to = now } })
      return { gap, late, frames: frames.filter((f) => f > from && f < to).length, slow: Math.max(...frames.slice(1).map((f, i) => f - frames[i])) }
    })
    console.log(`ok    ${name}: longest pause of the mouse ${Math.round(gap)} ms with ${frames} pictures in it, heard at most ${Math.round(late)} ms late, longest time without a picture ${Math.round(slow)} ms`)
    await sheet.screenshot({ path: path.join(out, `${which}-${name}.png`) })
  } catch (e) { console.log(`WRONG ${name}: ${e.message}`) }
  await context.close()
}
await browser.close()
