/** Somebody else's painting, seen by a visitor who walks through the page with the Tab key: the small sheet beside it is a working drawing board. Space and the arrow keys draw on it, and the painting changes. */
import { hang, says, siteOf, until, wait } from './kit.mjs'

export default async (page) => {
  const { id } = await hang(siteOf(page), 'Somebody else’s')
  await page.goto(`${siteOf(page)}/a/${id}`, { waitUntil: 'load' })
  await until(page, () => document.querySelector('.piece__live')?.hasAttribute('data-on'), 20_000)
  const ink = () => page.evaluate(() => {
    const v = document.querySelector('.piece__sheet canvas'), c = Object.assign(document.createElement('canvas'), { width: 200, height: 160 }).getContext('2d')
    c.drawImage(v, 0, 0, 200, 160)
    return c.getImageData(0, 0, 200, 160).data.filter((x, i) => i % 4 === 0 && x < 230).length
  })
  const before = await ink()
  let steps = 0
  while (steps++ < 40 && !(await page.evaluate(() => document.activeElement?.closest('.piece__sheet') !== null && document.activeElement !== document.body))) await page.keyboard.press('Tab')
  const reached = steps <= 40
  if (reached) {
    await page.keyboard.press(' ')
    for (let i = 0; i < 25; i++) await page.keyboard.press(i % 2 ? 'ArrowDown' : 'ArrowRight')
    await page.keyboard.press(' ')
  }
  await wait(1000)
  const after = await ink()
  return says(reached && after > before, reached ? `The sheet has the focus after ${steps} times Tab. Dark spots on it: ${before} before, ${after} after Space, 25 arrow keys and Space.` : 'The Tab key does not reach the sheet.')
}
