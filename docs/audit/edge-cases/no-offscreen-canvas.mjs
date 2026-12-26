/**
 * A browser without OffscreenCanvas. The studio paints on the page's own thread, as planned, but every picture made off
 * screen needs `new OffscreenCanvas`: Download fails and says "Try again", and the whole gallery is a row of apologies.
 */
import { draw, line, press, says, siteOf, studio, text, until, wait } from './kit.mjs'

export default async (page) => {
  const site = siteOf(page)
  await page.evaluateOnNewDocument(() => { delete window.OffscreenCanvas; delete HTMLCanvasElement.prototype.transferControlToOffscreen })
  await studio(page, site)
  const paints = await until(page, () => document.querySelector('.painting__place').hasAttribute('data-ready'), 20_000)
  await draw(page, line(100, 560, 900, 560))
  await press(page, 'Share')
  await until(page, () => !!document.querySelector('dialog[open]'))
  await press(page, 'Download picture')
  await until(page, () => !!document.querySelector('.share__error').textContent, 15_000)
  const download = await text(page, '.share__error')
  await page.goto(`${site}/gallery`, { waitUntil: 'load' })
  await wait(9000)
  const [lost, all] = await page.evaluate(() => [document.querySelectorAll('.picture__lost').length, document.querySelectorAll('.picture').length])
  return says(!!download || lost > 0, `The studio ${paints ? 'paints' : 'does not paint'}. Download says ${download ? `"${download}"` : 'nothing'}. In the gallery ${lost} of ${all} pictures could not be made after 9 s.`)
}
