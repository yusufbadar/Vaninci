/**
 * A browser without WebGL 2 that comes in through the gallery and goes on to the studio. The painter says only once that it
 * cannot work, and at that moment the studio is not listening yet: the painting stays an empty colour without a word.
 */
import { inPainter, press, says, siteOf, studio, text, until, wait } from './kit.mjs'

const NO_WEBGL2 = `const real = OffscreenCanvas.prototype.getContext; OffscreenCanvas.prototype.getContext = function (kind, o) { return kind === 'webgl2' ? null : real.call(this, kind, o) }`

export default async (page) => {
  const site = siteOf(page)
  await inPainter(page, NO_WEBGL2)
  await studio(page, site)
  await wait(1500)
  const direct = await text(page, '.painting__sorry')
  await page.goto(`${site}/gallery`, { waitUntil: 'load' })
  await wait(6000)
  const told = await page.evaluate(() => document.querySelectorAll('.picture__lost').length), all = await page.evaluate(() => document.querySelectorAll('.picture').length)
  const word = await page.evaluate(() => [...document.querySelectorAll('main p')].map((p) => p.textContent).find((t) => /cannot paint/.test(t)) ?? 'nothing')
  await press(page, 'Draw')
  await until(page, () => !!document.querySelector('.paper .ink'))
  await wait(2000)
  const later = await text(page, '.painting__sorry')
  return says(!!direct && !later, `Opened directly the studio says ${direct ? `"${direct}"` : 'nothing'}, by way of the gallery ${later ? `"${later}"` : 'nothing'}. In the gallery ${told} of ${all} pictures have apologised after 6 s, and the page says: ${word}`)
}
