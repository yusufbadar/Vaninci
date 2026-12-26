/**
 * Scroll far down the wall, look at a painting, press Back. The page asks for position 0 and the visitor has to look for the
 * place again. The browser has a memory of its own and repairs this when it happens to come last, about every second time;
 * here it is switched off, so that only the page's own memory counts.
 */
import { longWall, press, says, siteOf, until, wait } from './kit.mjs'

export default async (page) => {
  const site = siteOf(page)
  await longWall(site)
  await wait(11_000) // the wall is kept for ten seconds
  await page.goto(`${site}/gallery`, { waitUntil: 'load' })
  await until(page, () => /Show more/.test(document.body.innerText), 15_000)
  await page.evaluate(() => { history.scrollRestoration = 'manual' })
  await page.evaluate(() => document.querySelectorAll('.cards li')[19].scrollIntoView({ block: 'center' }))
  await wait(1200)
  const [x, y, id, from] = await page.evaluate(() => { const a = document.querySelectorAll('.cards li')[19].querySelector('a'), r = a.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 3, a.getAttribute('href'), Math.round(scrollY)] })
  await page.mouse.click(x, y)
  await until(page, () => location.pathname.startsWith('/a/'))
  await wait(1500)
  await page.goBack()
  await until(page, () => document.querySelectorAll('.cards li').length > 0, 15_000)
  await wait(2000)
  const [to, seen] = await page.evaluate((id) => { const r = document.querySelector(`.cards a[href="${id}"]`)?.getBoundingClientRect(); return [Math.round(scrollY), !!r && r.bottom > 0 && r.top < innerHeight] }, id)
  return says(!seen, `The wall was scrolled to ${from}. After a look at the 20th painting and Back it stands at ${to}; that painting is ${seen ? 'in sight' : 'out of sight'}.`)
}
