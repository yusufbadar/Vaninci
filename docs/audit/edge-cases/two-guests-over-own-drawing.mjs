/**
 * An own drawing, then two private links (or remixes) one after the other, one stroke added to each. The next day, in a new
 * tab: is the own drawing still there, if need be behind Undo?
 */
import { count, draw, keptForAll, line, pack, says, siteOf, studio, wait } from './kit.mjs'

export default async (page) => {
  const site = siteOf(page), letter = (c, x) => pack({ v: 1, marks: [{ t: 'pencil', c, s: 6, o: 1, p: [x, 300, 0.5, x + 200, 300, 0.5] }] })
  const same = (a, b) => a.p.length === b.p.length && a.p.every((v, i) => Math.abs(v - b.p[i]) < 0.01)
  await studio(page)
  for (const l of [line(100, 100, 900, 700), line(900, 100, 100, 700), line(500, 100, 500, 700)]) await draw(page, l)
  await wait(900)
  const own = await keptForAll(page)
  for (const [c, x, y] of [[0xd63f26, 200, 500], [0x2f8f5b, 600, 600]]) {
    await page.goto('about:blank')
    await studio(page, `${site}/#d=monet.giverny.70.${await letter(c, x)}`)
    await wait(1500)
    await draw(page, line(200, y, 800, y))
    await wait(1800)
  }
  // the next day: a new tab
  const tab = await page.browserContext().newPage(), steps = []
  await tab.setViewport(page.viewport())
  await studio(tab, `${site}/`)
  await wait(1500)
  let there = false
  for (let i = 0; i < 8; i++) {
    const marks = await keptForAll(tab)
    steps.push(count(marks))
    there ||= Array.isArray(marks) && own.every((m) => marks.some((n) => same(m, n)))
    if (there || !(await tab.evaluate(() => { const b = document.querySelector('[aria-label=Undo]'); if (!b || b.disabled) return false; b.click(); return true }))) break
    await wait(900)
  }
  await tab.close()
  return says(!there, `Your own drawing: ${count(own)}. After two links with a stroke added to each, a new tab shows, one Undo after the other: ${steps.join(', ')}. Your own drawing is ${there ? 'among them' : 'not among them'}.`)
}
