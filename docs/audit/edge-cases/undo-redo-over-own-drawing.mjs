/** A friend's link lies over your own drawing. Undo to look at your own, Redo to come back, one stroke on the friend's: from then on your own drawing is kept nowhere. Undo still finds it until the tab is closed, a new visit does not. */
import { count, draw, kept, line, pack, press, says, siteOf, studio, wait } from './kit.mjs'

const MINE = 0x2f6b3c
export default async (page) => {
  const site = siteOf(page), theirs = await pack({ v: 1, marks: [{ t: 'pencil', c: 0xd63f26, s: 6, o: 1, p: [400, 400, 0.5, 600, 400, 0.5] }] })
  const mine = await pack({ v: 1, marks: [1, 2, 3].map((i) => ({ t: 'pencil', c: MINE, s: 6, o: 1, p: [100, 100 * i, 0.5, 900, 100 * i, 0.5] })) })
  /** What a new tab brings back, step by step: is the drawing of one's own among it? */
  const visit = async () => {
    const tab = await page.browserContext().newPage()
    await tab.setViewport({ width: 1280, height: 800 })
    await studio(tab, site)
    await wait(1200)
    let found = null
    for (let i = 0; i < 6 && !found; i++) {
      const marks = await kept(tab)
      if (Array.isArray(marks) && marks.some((m) => m.c === MINE)) found = marks
      else if (await tab.evaluate(() => document.querySelector('[aria-label=Undo]').disabled)) break
      else { await tab.click('[aria-label=Undo]'); await wait(600) }
    }
    await tab.close()
    return found
  }
  const run = async (toggle) => {
    await page.goto(`${site}/robots.txt`)
    await page.evaluate((d) => { localStorage.clear(); sessionStorage.clear(); localStorage.setItem('vaninci:drawing', d) }, mine)
    await studio(page, `${site}/#d=monet.giverny.70.${theirs}`)
    await wait(1200)
    if (toggle) for (const name of ['Undo', 'Redo']) { await press(page, name); await wait(900) }
    await draw(page, line(200, 650, 800, 650))
    await wait(1200)
    return visit()
  }
  const straight = await run(false), toggled = await run(true)
  return says(!straight || !toggled, `Your own drawing of 3 marks, a friend's link over it, one stroke. A new visit finds your own one: ${straight ? count(straight) : 'NOT ANY MORE'}. With Undo and Redo before the stroke: ${toggled ? count(toggled) : 'NOT ANY MORE'}.`)
}
