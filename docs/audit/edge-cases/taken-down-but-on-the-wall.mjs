/** Look at more than one page of the wall, open your own painting, take it down. The wall you come back to still shows it, and a click on it says that it was taken down. */
import { hang, longWall, press, says, siteOf, until, wait } from './kit.mjs'

export default async (page) => {
  const site = siteOf(page)
  await longWall(site)
  const title = `Mine ${Date.now() % 1e6}`, { id, key } = await hang(site, title)
  await wait(11_000) // the wall is kept for ten seconds
  await page.evaluate((id, key) => localStorage.setItem('vaninci:keys', JSON.stringify({ [id]: key })), id, key)
  await page.goto(`${site}/gallery`, { waitUntil: 'load' })
  await until(page, () => /Show more/.test(document.body.innerText), 15_000)
  await press(page, 'Show more')
  await until(page, () => document.querySelectorAll('.cards li a').length > 24, 15_000)
  await page.evaluate((id) => document.querySelector(`a[href="/a/${id}"]`).click(), id)
  await until(page, () => [...document.querySelectorAll('button')].some((b) => b.textContent === 'Take it down'), 15_000)
  await press(page, 'Take it down')
  // the second press has another name; it was "Really take it down?" in the copy this was found in
  const second = ['Take it down for good', 'Really take it down?']
  await until(page, (names) => [...document.querySelectorAll('button')].some((b) => names.includes(b.textContent)), 10_000, second)
  await page.evaluate((names) => [...document.querySelectorAll('button')].find((b) => names.includes(b.textContent)).click(), second)
  await until(page, () => location.pathname === '/gallery', 15_000)
  await wait(3000)
  const there = await page.evaluate((id) => !!document.querySelector(`a[href="/a/${id}"]`), id), gone = (await fetch(`${site}/api/art/${id}?x=1`)).status
  return says(there, `The server answers ${gone} for it. On the wall the painting is ${there ? 'still there' : 'gone'}.`)
}
