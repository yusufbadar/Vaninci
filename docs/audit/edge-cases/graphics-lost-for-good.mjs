/**
 * The browser takes the graphics context away and does not give it back (a phone that was put to sleep, a driver that
 * crashed). The painting stays as it was, new strokes never arrive in it, and the studio says nothing. When the context
 * does come back, the painting is repaired within a second: that part works.
 */
import { apart, draw, inPainter, line, press, says, siteOf, small, studio, told, until, wait } from './kit.mjs'

const LOSABLE = `const real = OffscreenCanvas.prototype.getContext; let lose
OffscreenCanvas.prototype.getContext = function (kind, o) { const c = real.call(this, kind, o); if (kind === 'webgl2' && c) lose ??= c.getExtension('WEBGL_lose_context'); return c }
self.addEventListener('message', (e) => { if (e.data === 'lose' || e.data === 'restore') { e.stopImmediatePropagation(); e.data === 'lose' ? lose.loseContext() : lose.restoreContext() } })`

export default async (page) => {
  await inPainter(page, LOSABLE)
  await studio(page, siteOf(page))
  await until(page, () => document.querySelector('.painting__place').hasAttribute('data-ready'), 20_000)
  await draw(page, line(100, 600, 900, 600))
  await press(page, 'Hold the painting still')
  await wait(3000)
  const place = await page.$('.painting__place'), shot = async () => small(page, await place.screenshot({ encoding: 'base64', captureBeyondViewport: false }))
  const before = await shot()
  await page.evaluate(() => window.painterThread.postMessage('lose'))
  await wait(300)
  await page.evaluate(() => document.querySelectorAll('.paint')[9].click())
  await page.keyboard.press('b')
  for (const y of [200, 280, 360, 440]) await draw(page, line(150, y, 850, y))
  await wait(8000)
  const lost = await shot(), said = await told(page)
  await page.evaluate(() => window.painterThread.postMessage('restore'))
  await wait(4000)
  const back = await shot()
  return says(!said && apart(before, lost) < apart(before, back) / 3, `Eight seconds after the loss four broad strokes have changed the painting by ${apart(before, lost)} and the studio says ${said ? `"${said}"` : 'nothing'}. After the context is given back they have changed it by ${apart(before, back)}.`)
}
