/** Choose "Monet" on the wall while the gallery is away. The tab and the address say Monet, the wall goes on showing everybody, and nothing is said, not even when the gallery is back. */
import { badLine, longWall, says, siteOf, told, until, wait } from './kit.mjs'

export default async (page) => {
  const site = siteOf(page), bad = await badLine(site)
  try {
    await longWall(site)
    await page.goto(`${bad.url}/gallery`, { waitUntil: 'load' })
    await until(page, () => document.querySelectorAll('.cards li').length > 5, 15_000)
    bad.rule = { match: /^\/api\/art\?/, how: 'cut' }
    await page.evaluate(() => [...document.querySelectorAll('.tabs label')].find((l) => l.textContent.trim() === 'Monet').click())
    await wait(2500)
    const [all, others, address] = await page.evaluate(() => { const c = [...document.querySelectorAll('.card__by')]; return [c.length, c.filter((e) => !/Monet/.test(e.textContent)).length, location.search] })
    const said = await told(page), note = await page.evaluate(() => /didn.t (load|open|arrive)|did not answer|try again/i.test(document.querySelector('main').innerText))
    return says(others > 0 && !said && !note, `The address says ${address}. The wall shows ${all} paintings, ${others} of them not after Monet; the page says ${said ? `"${said}"` : note ? 'that it did not load' : 'nothing'}.`)
  } finally { bad.close() }
}
