/** Draw a sun, remove the chip "Sun", take the circle back with Undo and draw a new one somewhere else: the painter does not see it, because a guess is remembered by the number of its stroke, and the new stroke has the same number. */
import { draw, line, says, studio, until, wait } from './kit.mjs'

const ring = (x, y, r) => Array.from({ length: 25 }, (_, i) => [x + Math.cos((i / 24) * 6.283) * r, y + Math.sin((i / 24) * 6.283) * r])
const chips = (page) => page.evaluate(() => [...document.querySelectorAll('.chip:not(.chip--back)')].map((c) => c.textContent.trim()).join() || 'nothing')

export default async (page) => {
  await studio(page)
  await draw(page, line(10, 600, 990, 600))
  await draw(page, ring(760, 170, 60))
  await until(page, () => !!document.querySelector('.chip'))
  const first = await chips(page)
  await page.evaluate(() => document.querySelector('.chip').click())
  await wait(1000)
  await page.click('[aria-label=Undo]')
  await wait(1000)
  await draw(page, ring(240, 200, 80))
  await wait(2500)
  const second = await chips(page)
  return says(second === 'nothing' && first !== 'nothing', `First circle: the painter sees ${first}. Removed, undone, and a new circle drawn elsewhere: the painter sees ${second}.`)
}
