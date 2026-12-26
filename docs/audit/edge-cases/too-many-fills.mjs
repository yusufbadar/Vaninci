/** Rule the paper like squared paper and colour one field after the other. The codec reads at most 200 fills, so the next visit throws the drawing away. */
import { count, draw, kept, line, reload, says, studio, told, wait } from './kit.mjs'

export default async (page) => {
  await studio(page)
  for (let i = 1; i < 15; i++) { await draw(page, line(i * 66, 0, i * 66, 800, 2)); await draw(page, line(0, i * 53, 1000, i * 53, 2)) }
  await page.keyboard.press('f')
  await page.click('.paints .paint:nth-child(5)')
  let said = ''
  // not the first row: the buttons of the paper lie over it
  for (let i = 0; i < 210; i++) {
    await draw(page, [[33 + (i % 15) * 66, 80 + Math.floor(i / 15) * 53]])
    if (i >= 199) said ||= await told(page)
  }
  await wait(1200)
  const before = await kept(page)
  await reload(page)
  const after = await kept(page), fills = Array.isArray(before) ? before.filter((m) => m.t === 'fill').length : 0
  return says(!Array.isArray(after) || after.length < before.length, `28 lines and 210 clicks with the bucket; the board took ${fills} of them and said ${said ? `"${said}"` : 'nothing'}. Kept before the reload: ${count(before)}. After it: ${count(after)}.`)
}
