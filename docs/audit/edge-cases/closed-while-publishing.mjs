/** A slow gallery, and a visitor who closes the dialog before the answer comes. The painting hangs in the gallery, nobody says so, and the dialog opens again as if nothing had been sent: the next press hangs it a second time. */
import { badLine, draw, line, press, says, siteOf, studio, told, until, wait } from './kit.mjs'

export default async (page) => {
  const site = siteOf(page), bad = await badLine(site), title = `Closed too early ${Date.now() % 1e6}`
  const copies = async () => (await (await fetch(`${site}/api/art?x=${Date.now()}`)).json()).items.filter((a) => a.title === title).length
  const share = async () => {
    await press(page, 'Share')
    await until(page, () => !!document.querySelector('dialog[open] input'))
    await page.click('dialog[open] input', { count: 3 })
    await page.keyboard.type(title)
    await press(page, 'Publish to the gallery')
  }
  try {
    await studio(page, bad.url)
    await draw(page, line(200, 200, 700, 600))
    bad.rule = { match: /^\/api\/art$/, method: 'POST', how: 'slow', ms: 6000 }
    await share()
    await wait(2500)
    await page.keyboard.press('Escape')
    const closed = await until(page, () => !document.querySelector('dialog[open]'), 1500)
    await wait(7000)
    const first = await copies(), said = await told(page)
    bad.rule = null
    let second = first
    if (closed && first) {
      await press(page, 'Share')
      if (await until(page, () => !!document.querySelector('dialog[open] input'), 4000)) {
        await page.click('dialog[open] input', { count: 3 })
        await page.keyboard.type(title)
        await press(page, 'Publish to the gallery')
        await until(page, () => /hangs in the gallery/.test(document.querySelector('dialog[open]')?.textContent ?? ''), 20_000)
        second = await copies()
      }
    }
    return says(closed && (second > 1 || (first > 0 && !said.length)), `Escape ${closed ? 'closes' : 'does not close'} the dialog while it is sending. Hanging in the gallery afterwards: ${first}; the studio says ${said.length ? `"${said}"` : 'nothing'}. After sharing again: ${second}.`)
  } finally { bad.close() }
}
