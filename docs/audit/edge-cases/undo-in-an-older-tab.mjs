/** One drawing, open in two tabs. The visitor draws on in the second and closes it. Back in the first one, still with the older state, they press Undo and Redo, or Clear and Undo: what was drawn in the second tab is thrown away, as if it were an older state of the same drawing. */
import { bringBack, count, draw, kept, line, says, siteOf, studio, wait } from './kit.mjs'

export default async (page) => {
  const site = siteOf(page), out = []
  let broken = false, left
  for (const [away, back] of [['Undo', 'Redo'], ['Clear', 'Undo']]) {
    await page.goto(`${site}/robots.txt`)
    await page.evaluate(() => { localStorage.clear(); sessionStorage.clear() })
    await studio(page, site)
    await draw(page, line(100, 200, 900, 200))
    await wait(900)
    const second = await page.browserContext().newPage()
    await second.setViewport({ width: 1280, height: 800 })
    await studio(second, site)
    await bringBack(second)
    for (const y of [400, 600]) await draw(second, line(100, y, 900, y))
    await wait(900)
    left = count(await kept(second))
    await second.close()
    await page.bringToFront()
    for (const name of [away, back]) { await page.click(`[aria-label^=${name}]`); await wait(900) }
    // a new visit: is the drawing of the second tab on the paper, or one Undo after the other below it?
    const visit = await page.browserContext().newPage()
    await visit.setViewport({ width: 1280, height: 800 })
    await studio(visit, site)
    await wait(1200)
    let most = 0
    for (let i = 0; i < 8; i++) {
      const marks = await kept(visit)
      most = Math.max(most, Array.isArray(marks) ? marks.length : 0)
      if (await visit.evaluate(() => document.querySelector('[aria-label=Undo]').disabled)) break
      await visit.click('[aria-label=Undo]')
      await wait(700)
    }
    await visit.close()
    broken ||= most < 3
    out.push(`After ${away} and ${back} in the first tab a new visit finds at most ${most} marks.`)
  }
  return says(broken, `The second tab left ${left}. ${out.join(' ')}`)
}
