/**
 * Remix on a slow line; the visitor grows tired of waiting, goes back to the gallery and remixes another painting. The first
 * one is put on the paper, and if the first never arrives, the second does not come either, until the page is loaded again.
 */
import { badLine, count, hang, kept, says, siteOf, until, wait } from './kit.mjs'

export default async (page) => {
  const site = siteOf(page), bad = await badLine(site), one = await hang(site, 'Slow one', 2), two = await hang(site, 'Quick one', 5), found = []
  let broken = false
  const remix = async (id, rule) => {
    bad.rule = null
    await page.evaluate((id) => { history.pushState(null, '', `/a/${id}`); dispatchEvent(new PopStateEvent('popstate', { state: null })) }, id)
    await until(page, () => [...document.querySelectorAll('a, button')].some((e) => e.textContent.trim() === 'Remix'))
    bad.rule = rule
    await page.evaluate(() => [...document.querySelectorAll('a, button')].find((e) => e.textContent.trim() === 'Remix').click())
    await until(page, () => !!document.querySelector('.paper .ink'))
  }
  try {
    for (const how of ['slow', 'never']) {
      bad.rule = null
      await page.goto(`${bad.url}/gallery`, { waitUntil: 'load' })
      await page.evaluate(() => { localStorage.clear(); sessionStorage.clear() })
      await page.reload({ waitUntil: 'load' })
      await remix(one.id, { match: new RegExp(`^/api/art/${one.id}$`), how, ms: 5000 })
      await wait(600)
      await remix(two.id, null)
      await wait(7000)
      const marks = await kept(page), address = await page.evaluate(() => location.pathname + location.search)
      broken ||= marks?.length !== 5
      found.push(`The first ${how === 'slow' ? 'arrives after 5 s' : 'never arrives'}: seven seconds after the second Remix the browser keeps ${count(marks)} (the first painting has 2, the second 5), the address is ${address}.`)
    }
  } finally { bad.close() }
  return says(broken, found.join('\n       '))
}
