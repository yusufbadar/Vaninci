/**
 * The same accident as in graphics-process-dies.mjs, the way Safari's engine has it: every canvas of the page is empty and stays
 * dead until it is given a size again. The painter hears of it ("webglcontextlost", "webglcontextrestored"), the paper hears
 * nothing. It is white, and new strokes, Undo and Redo stay invisible until the window changes its size.
 * Measured in WebKit on macOS 27.2 by ending its graphics process; here Chrome's canvases imitate what was seen there.
 */
import { across, draw, inPainter, line, says, siteOf, studio, until, wait } from './kit.mjs'

const LOSABLE = `const real = OffscreenCanvas.prototype.getContext; let lose
OffscreenCanvas.prototype.getContext = function (kind, o) { const c = real.call(this, kind, o); if (kind === 'webgl2' && c) lose ??= c.getExtension('WEBGL_lose_context'); return c }
self.addEventListener('message', (e) => { if (e.data === 'end') { e.stopImmediatePropagation(); lose.loseContext(); setTimeout(() => lose.restoreContext(), 300) } })`

const mortal = () => {
  const all = new Set(), P = CanvasRenderingContext2D.prototype, C = HTMLCanvasElement.prototype, get = C.getContext, width = Object.getOwnPropertyDescriptor(C, 'width')
  C.getContext = function (...a) { const x = get.apply(this, a); if (a[0] === '2d') all.add(x); return x }
  Object.defineProperty(C, 'width', { ...width, set(v) { width.set.call(this, v); for (const x of all) if (x.canvas === this) x.dead = false } })
  for (const k of ['fill', 'stroke', 'fillRect', 'drawImage', 'putImageData']) { const real = P[k]; P[k] = function (...a) { if (!this.dead) real.apply(this, a) } }
  window.endGraphics = () => {
    for (const x of all) { x.save(); x.resetTransform(); x.globalCompositeOperation = 'source-over'; x.fillStyle = '#fff'; x.clearRect(0, 0, 9999, 9999); if (x.canvas.className === 'ink__view') x.fillRect(0, 0, 9999, 9999); x.restore(); x.dead = true }
    painterThread.postMessage('end')
  }
}

export default async (page) => {
  await inPainter(page, LOSABLE)
  await page.evaluateOnNewDocument(mortal)
  await studio(page, siteOf(page))
  await until(page, () => document.querySelector('.painting__place')?.hasAttribute('data-ready'), 20_000)
  await draw(page, line(100, 300, 900, 300))
  await draw(page, line(100, 400, 900, 400))
  await wait(800)
  const before = await across(page)
  await page.evaluate(() => endGraphics())
  await wait(1500)
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))) // the visitor comes back to the page
  await draw(page, line(100, 500, 900, 500))
  await wait(2500)
  const after = await across(page)
  return says(after.lines < 3, `Lines to be seen on the paper: ${before.lines} of 2 before, ${after.lines} of 3 after the accident and one more stroke.`)
}
