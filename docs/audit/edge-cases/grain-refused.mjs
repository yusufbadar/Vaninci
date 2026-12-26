/**
 * For a moment the browser cannot give the board a pattern (its graphics process is busy or has just been started again; Safari's
 * engine does this on a phone that is short of memory). The pencil's grain is such a pattern. Strokes drawn meanwhile are lost.
 */
import { count, draw, kept, line, reload, says, siteOf, studio, wait } from './kit.mjs'

export default async (page) => {
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.evaluateOnNewDocument(() => {
    const real = CanvasRenderingContext2D.prototype.createPattern
    CanvasRenderingContext2D.prototype.createPattern = function (...a) { if (window.refuse) throw new DOMException('The object is in an invalid state.', 'InvalidStateError'); return real.apply(this, a) }
  })
  await page.goto(`${siteOf(page)}/privacy`, { waitUntil: 'load' })
  await page.evaluate(() => { localStorage.clear(); sessionStorage.clear(); localStorage.setItem('vaninci:desk', JSON.stringify({ tool: 'pencil' })) })
  await studio(page, siteOf(page))
  await draw(page, line(100, 200, 900, 200))
  await wait(700)
  // a pencil of another colour needs a new pattern
  await page.evaluate(() => { window.refuse = true })
  await page.click('.paints .paint:nth-child(6)')
  for (const y of [300, 400, 500]) await draw(page, line(100, y, 900, y))
  await wait(900)
  const now = await kept(page)
  await page.evaluate(() => { window.refuse = false })
  await wait(300)
  await reload(page)
  const later = await kept(page)
  return says((later?.length ?? 0) < 4, `4 strokes drawn, ${count(now)} saved, ${count(later)} after a reload; ${errors.length} errors (${errors[0] ?? 'none'}).`)
}
