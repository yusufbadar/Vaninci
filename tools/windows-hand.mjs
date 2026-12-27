/**
 * Draws a house again and again while the painter is still getting ready, with a mouse that goes on like a hand, and compares the
 * movements that were made with those the browser told the page of, and the drawing with the house. Every movement carries the time at
 * which a hand would have made it, as those of a real mouse do: a busy computer delivers them late, but it knows when they were. Reads only.
 *   node tools/windows-hand.mjs chrome|edge URL OUT [rounds]
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import puppeteer from 'puppeteer-core'

const [which = 'chrome', url = 'https://vaninci.com', out = 'out', rounds = '8'] = process.argv.slice(2)
const executablePath = process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
  : { chrome: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', edge: 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe' }[which]
mkdirSync(out, { recursive: true })
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const browser = await puppeteer.launch({ executablePath, headless: true, protocolTimeout: 120_000, args: ['--enable-gpu', '--ignore-gpu-blocklist'] })
for (let round = 0; round < Number(rounds); round++) for (const artist of ['michelangelo', 'monet']) {
  const context = await browser.createBrowserContext(), page = await context.newPage(), name = `${artist}-${round}`
  try {
    await page.setViewport({ width: 1366, height: 650 })
    await page.goto(`${url}/?artist=${artist}`, { waitUntil: 'load', timeout: 60_000 })
    const sheet = await page.waitForSelector('.paper__sheet:has(canvas)', { timeout: 30_000 }), { x, y, width, height } = await sheet.boundingBox()
    await page.evaluate(() => {
      const told = globalThis.told = []
      for (const type of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel']) addEventListener(type, (e) => told.push([type.slice(7), e.getCoalescedEvents?.().length ?? 0, Math.round(e.timeStamp), Math.round(performance.now()), Math.round(e.clientX), Math.round(e.clientY)]), true)
    })
    const lines = [], cdp = await page.createCDPSession(), mouse = (type, [x, y], ms, down) => cdp.send('Input.dispatchMouseEvent', { type, x, y, timestamp: ms / 1000, button: type === 'mouseMoved' && !down ? 'none' : 'left', buttons: down ? 1 : 0, clickCount: type === 'mouseMoved' ? 0 : 1 })
    for (const pts of [[[300, 400], [300, 650], [700, 650], [700, 400], [300, 400]], [[270, 410], [500, 220], [730, 410]]]) {
      const at = pts.map(([a, b]) => [x + a / 1000 * width, y + b / 800 * height]), sent = []
      await mouse('mouseMoved', at[0], Date.now(), false)
      const from = Date.now(); let made = 0, slowest = 0
      sent.push(mouse('mousePressed', at[0], from, true))
      for (let i = 1; i < at.length; i++) for (let k = 1; k <= 10; k++) {
        const t = Date.now()
        sent.push(mouse('mouseMoved', [at[i - 1][0] + (at[i][0] - at[i - 1][0]) * k / 10, at[i - 1][1] + (at[i][1] - at[i - 1][1]) * k / 10], from + (made + 1) * 16, true).then(() => { slowest = Math.max(slowest, Date.now() - t) })); made++
        await wait(16)
      }
      const took = Date.now() - from
      sent.push(mouse('mouseReleased', at.at(-1), from + (made + 1) * 16, false)); await Promise.all(sent); await wait(100)
      const told = await page.evaluate(() => { const all = [...globalThis.told]; globalThis.told.length = 0; return all.slice(all.findLastIndex((e) => e[0] === 'down')) })
      const heard = told.filter((e) => e[0] === 'move').reduce((n, e) => n + Math.max(1, e[1]), 0)
      lines.push(`${heard}/${made} heard, drawn in ${took} ms, slowest answer ${slowest} ms${heard < made ? ` LOST ${told.map((e) => e.join(' ')).join('; ')}` : ''}`)
    }
    await wait(300)
    // there has to be ink at the peak and at the two lower corners
    const shot = await sheet.screenshot({ encoding: 'base64' })
    writeFileSync(path.join(out, `${which}-${name}.png`), shot, 'base64')
    const ink = await page.evaluate(async (shot, spots) => {
      const bytes = Uint8Array.from(atob(shot), (c) => c.charCodeAt(0)), picture = await createImageBitmap(new Blob([bytes])), c = new OffscreenCanvas(picture.width, picture.height).getContext('2d')
      c.drawImage(picture, 0, 0)
      return spots.map(([a, b]) => { const { data } = c.getImageData(a * picture.width - 4, b * picture.height - 4, 9, 9); let least = 255; for (let i = 0; i < data.length; i += 4) least = Math.min(least, data[i]); return least < 150 })
    }, shot, [[0.5, 220 / 800], [0.3, 650 / 800], [0.7, 650 / 800]])
    console.log(`${lines.some((l) => /LOST/.test(l)) || ink.includes(false) ? 'WRONG' : 'ok   '} ${name}: ${ink.includes(false) ? 'NOT THE HOUSE THAT WAS DRAWN, ' : ''}wall ${lines[0]} | roof ${lines[1]}`)
  } catch (e) { console.log(`WRONG ${name}: ${e.message}`) }
  await context.close()
}
await browser.close()
