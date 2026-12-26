/** The graphics chip refuses one buffer once (short of memory for a moment, or a window made larger). Everything works again at the next frame, but the apology stays over the painting until another artist is chosen. */
import { draw, inPainter, line, says, siteOf, studio, text, until, wait } from './kit.mjs'

const REFUSE_ONCE = `let next = false
self.addEventListener('message', (e) => { if (e.data === 'refuse once') { e.stopImmediatePropagation(); next = true } })
const real = WebGL2RenderingContext.prototype.checkFramebufferStatus
WebGL2RenderingContext.prototype.checkFramebufferStatus = function (t) { if (!next) return real.call(this, t); next = false; return this.FRAMEBUFFER_UNSUPPORTED }`

export default async (page) => {
  await inPainter(page, REFUSE_ONCE)
  await studio(page, siteOf(page))
  await until(page, () => document.querySelector('.painting__place').hasAttribute('data-ready'), 20_000)
  await page.evaluate(() => window.painterThread.postMessage('refuse once'))
  await page.setViewport({ width: 1300, height: 900 }) // new sizes need new buffers
  await until(page, () => !!document.querySelector('.painting__sorry'), 5000)
  for (const y of [200, 300, 400]) await draw(page, line(100, y, 900, y))
  await wait(3000)
  const said = await text(page, '.painting__sorry')
  return says(!!said, `Three strokes after a single refused buffer the studio says ${said ? `"${said}"` : 'nothing'}.`)
}
