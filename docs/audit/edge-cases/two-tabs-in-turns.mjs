/** An older drawing lies under the one on the paper, one Undo away. Then the visitor draws in two tabs in turns. Every change of tab puts another unfinished state of the same two drawings on the pile, which holds four, and after three turns the older drawing has fallen off it. */
import { draw, kept, line, pack, says, siteOf, studio, wait } from './kit.mjs'

const OLD = 0x2f6b3c, TURNS = 4
export default async (page) => {
  const site = siteOf(page), theirs = await pack({ v: 1, marks: [{ t: 'pencil', c: 0xd63f26, s: 6, o: 1, p: [400, 400, 0.5, 600, 400, 0.5] }] })
  const old = await pack({ v: 1, marks: [{ t: 'pencil', c: OLD, s: 6, o: 1, p: [100, 100, 0.5, 900, 100, 0.5] }] })
  // their own drawing from last week, and a friend's link that they draw on
  await page.goto(`${site}/robots.txt`)
  await page.evaluate((d) => { localStorage.clear(); sessionStorage.clear(); localStorage.setItem('vaninci:drawing', d) }, old)
  await studio(page, `${site}/#d=monet.giverny.70.${theirs}`)
  await wait(900)
  await draw(page, line(200, 200, 800, 200))
  await wait(900)
  /** What Undo brings back on a new visit, from the paper down: is last week's drawing among it? */
  const visit = async () => {
    const tab = await page.browserContext().newPage()
    await tab.setViewport({ width: 1280, height: 800 })
    await studio(tab, site)
    await wait(1200)
    let found = false, steps = 0
    for (; steps < 12; steps++) {
      const marks = await kept(tab)
      if (Array.isArray(marks) && marks.some((m) => m.c === OLD)) { found = true; break }
      if (await tab.evaluate(() => document.querySelector('[aria-label=Undo]').disabled)) break
      await tab.click('[aria-label=Undo]')
      await wait(700)
    }
    return { tab, found, steps }
  }
  const before = await visit()
  // back to the newest one, so that the look has changed nothing
  for (let i = 0; i < before.steps; i++) { await before.tab.click('[aria-label=Redo]'); await wait(500) }
  await wait(700)
  for (let i = 0; i < TURNS; i++) {
    await before.tab.bringToFront()
    await draw(before.tab, line(300 + i * 60, 300, 300 + i * 60, 700))
    await wait(900)
    await page.bringToFront()
    await draw(page, line(200, 260 + i * 40, 800, 260 + i * 40))
    await wait(900)
  }
  await before.tab.close()
  const after = await visit()
  await after.tab.close()
  return says(!before.found || !after.found, `An older drawing under a friend's: ${before.found ? `back after ${before.steps} times Undo` : 'NOT there'} on a new visit. After ${TURNS} strokes in two tabs in turns: ${after.found ? `back after ${after.steps} times Undo` : `GONE, Undo ends after ${after.steps} steps`}.`)
}
