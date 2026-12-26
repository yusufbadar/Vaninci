/**
 * The browser's graphics process ends and is started again: a driver crashes, a laptop wakes up, a phone runs short of memory.
 * The painting comes back. The paper stays black, and a new stroke opens a white strip in it, until the page is loaded again.
 * (In Safari's engine the paper stays white and new strokes are invisible, and no event tells the page: see safari-graphics-process-dies.mjs.)
 */
import { across, draw, line, says, studio, until, wait } from './kit.mjs'

export default async (page) => {
  await studio(page)
  await until(page, () => document.querySelector('.painting__place')?.hasAttribute('data-ready'), 20_000)
  await draw(page, line(100, 300, 900, 300))
  await draw(page, line(100, 400, 900, 400))
  await wait(800)
  const before = await across(page), browser = await page.browser().target().createCDPSession()
  await browser.send('Browser.crashGpuProcess')
  await wait(2000)
  await draw(page, line(100, 500, 900, 500))
  await wait(3000)
  const after = await across(page)
  return says(after.lines < 3 || after.light < 90, `Before: ${before.light} percent of the paper are white, ${before.lines} of 2 lines to be seen. After the crash and one more stroke: ${after.light} percent white, ${after.lines} of 3 lines.`)
}
