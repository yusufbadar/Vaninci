/** The browser's memory for this site is full or switched off. The studio goes on, which is right, but it never says that nothing will be here tomorrow, and it promises after publishing that the painting can be taken down from this browser. */
import { draw, kept, line, press, says, siteOf, studio, told, until, wait } from './kit.mjs'

export default async (page) => {
  const site = siteOf(page)
  await page.evaluateOnNewDocument(() => { Storage.prototype.setItem = () => { throw new DOMException('The quota has been exceeded.', 'QuotaExceededError') } })
  await studio(page, site)
  await draw(page, line(100, 200, 900, 700))
  await draw(page, line(100, 700, 900, 200))
  await wait(2500)
  const saved = await kept(page), said = await told(page)
  await press(page, 'Share')
  await until(page, () => !!document.querySelector('dialog[open] input'))
  await press(page, 'Publish to the gallery')
  await until(page, () => /hangs in the gallery/.test(document.querySelector('dialog[open]')?.textContent ?? ''), 30_000)
  const promise = await page.evaluate(() => /[^.]*take it down[^.]*\./i.exec(document.querySelector('dialog[open] .share').textContent)?.[0].trim())
  await press(page, 'See it there')
  await until(page, () => !!document.querySelector('.piece__small'))
  await wait(800)
  const can = await page.evaluate(() => [...document.querySelectorAll('button')].some((b) => b.textContent === 'Take it down'))
  return says(!saved && !said || (!!promise && !can), `Kept: ${saved ? 'the drawing' : 'nothing'}; the studio says ${said ? `"${said}"` : 'nothing'} about it. After publishing: "${promise}" The artwork page ${can ? 'has' : 'has no'} button for that.`)
}
