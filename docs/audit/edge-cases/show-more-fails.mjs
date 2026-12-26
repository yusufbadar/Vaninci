/** "Show more" while the gallery is away: the button says "Loading…" for a moment and is back, and nothing is said. */
import { badLine, longWall, press, says, siteOf, told, until, wait } from './kit.mjs'

export default async (page) => {
  const site = siteOf(page), bad = await badLine(site)
  try {
    await longWall(site)
    await wait(11_000) // the wall is kept for ten seconds
    await page.goto(`${bad.url}/gallery`, { waitUntil: 'load' })
    await until(page, () => /Show more/.test(document.body.innerText), 15_000)
    const before = await page.evaluate(() => document.querySelectorAll('.cards li').length)
    bad.rule = { match: /cursor=/, how: 502 }
    await press(page, 'Show more')
    await wait(2500)
    const after = await page.evaluate(() => document.querySelectorAll('.cards li').length), said = await told(page), note = await page.evaluate(() => /didn.t load|did not answer/.test(document.querySelector('main').innerText))
    return says(after === before && !said && !note, `${before} paintings before, ${after} after; the page says ${said ? `"${said}"` : note ? 'that it did not load' : 'nothing'}.`)
  } finally { bad.close() }
}
