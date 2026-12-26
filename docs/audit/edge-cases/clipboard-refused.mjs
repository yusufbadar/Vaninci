/** The browser does not allow writing to the clipboard (a frame of another site, a setting, an old phone). The private link is made and thrown away: the page says that copying is not allowed, and there is no way to see or mark the link. */
import { draw, line, press, says, siteOf, studio, text, until, wait } from './kit.mjs'

export default async (page) => {
  await page.evaluateOnNewDocument(() => { Clipboard.prototype.writeText = async () => { throw new DOMException('Write permission denied.', 'NotAllowedError') } })
  await studio(page, siteOf(page))
  await draw(page, line(200, 200, 700, 600))
  await press(page, 'Share')
  await until(page, () => !!document.querySelector('dialog[open]'))
  await press(page, 'Copy private link')
  await wait(1500)
  const said = await text(page, '.share__error')
  const link = await page.evaluate(() => { const d = document.querySelector('dialog[open]'); return /#d=/.test(d.innerText) || [...d.querySelectorAll('input, textarea, a')].some((e) => /#d=/.test(e.value ?? e.href ?? '')) || /#d=/.test(location.href) })
  return says(!link, `The dialog says "${said}". The link itself is ${link ? 'shown' : 'nowhere to be seen'}.`)
}
