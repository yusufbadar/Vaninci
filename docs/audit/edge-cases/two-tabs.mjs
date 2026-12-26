/**
 * The studio is open in two tabs. Each tab writes its whole drawing under the same name whenever anything changes, so the
 * tab that was touched last throws away what was drawn in the other, even if it was only asked to hold the painting still.
 */
import { bringBack, count, draw, kept, keptForAll, line, press, reload, says, siteOf, studio, until, wait } from './kit.mjs'

/** Waits until what is kept is no longer `was`, then returns it. */
const next = async (page, was) => { await until(page, (w) => localStorage.getItem('vaninci:drawing') !== w, 8000, was); await wait(600); return page.evaluate(() => localStorage.getItem('vaninci:drawing')) }
const own = (marks) => Array.isArray(marks) && marks.some((m) => m.p[0] === 500)

export default async (page) => {
  const site = siteOf(page)
  await studio(page)
  await draw(page, line(100, 700, 900, 700))
  let text = await next(page, null)
  const other = await page.browserContext().newPage() // the same browser with the same memory
  await other.setViewport({ width: 1440, height: 900 })
  await other.bringToFront()
  await studio(other, site)
  await bringBack(other)
  await draw(other, line(500, 100, 500, 600))
  text = await next(other, text)
  const before = await kept(other)
  await page.bringToFront()
  await press(page, 'Hold the painting still')
  text = await next(page, text)
  const held = await keptForAll(page)
  for (const x of [200, 300, 400]) await draw(page, line(x, 200, x, 600))
  await next(page, text)
  await other.bringToFront()
  await reload(other)
  const after = await kept(other)
  await other.close()
  return says(!own(held) || !own(after), `The second tab shows and keeps ${count(before)}, one of them drawn there. The first tab is asked to hold the painting still: kept ${count(held)}. Three strokes in the first tab, then a reload of the second: it shows ${count(after)}, and its own stroke is ${own(after) ? 'there' : 'gone'}.`)
}
