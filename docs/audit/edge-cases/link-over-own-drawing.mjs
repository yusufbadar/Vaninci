/**
 * Open somebody's private link while a drawing of your own is kept here. It lies on top of yours and Undo would bring yours
 * back, but it is also saved over yours at once: after a reload, or on the next visit, your own drawing is gone for good.
 */
import { count, draw, kept, line, pack, reload, says, siteOf, studio, wait } from './kit.mjs'

export default async (page) => {
  const site = siteOf(page)
  await studio(page)
  for (const l of [line(100, 100, 900, 700), line(900, 100, 100, 700), line(500, 100, 500, 700)]) await draw(page, l)
  await wait(900)
  const own = await kept(page), theirs = await pack({ v: 1, marks: [{ t: 'pencil', c: 0xd63f26, s: 6, o: 1, p: [400, 400, 0.5, 600, 400, 0.5] }] })
  await page.goto('about:blank')
  await studio(page, `${site}/#d=monet.giverny.70.${theirs}`)
  await wait(1200)
  await reload(page)
  let back = await kept(page), steps = 0
  for (; count(back) !== count(own) && steps < 4 && await page.evaluate(() => !document.querySelector('[aria-label=Undo]').disabled); steps++) { await page.click('[aria-label=Undo]'); await wait(900); back = await kept(page) }
  return says(count(back) !== count(own), `Your own drawing: ${count(own)}. After opening a link of 1 mark and a reload that brings it back, ${steps} times Undo leads to: ${count(back)}.`)
}
