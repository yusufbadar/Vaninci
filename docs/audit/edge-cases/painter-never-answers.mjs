/**
 * The painter's script does not arrive (blocked, or gone after an update of the site), or it arrives and never says a word
 * (a graphics driver that hangs). Publishing waits for a preview from it for ever: no request is sent and nothing is said.
 */
import { draw, inPainter, line, press, says, siteOf, studio, text, until, wait } from './kit.mjs'

const WAYS = { 'does not arrive': `throw new Error('gone')`, 'never answers': `await new Promise(() => {})` }

export default async (page) => {
  const site = siteOf(page), found = []
  let broken = false
  for (const [way, code] of Object.entries(WAYS)) {
    const visitor = await page.browser().newPage()
    await inPainter(visitor, code)
    await studio(visitor, site)
    await draw(visitor, line(200, 200, 700, 600))
    let sent = 0
    visitor.on('request', (r) => { if (r.method() === 'POST') sent++ })
    await press(visitor, 'Share')
    await until(visitor, () => !!document.querySelector('dialog[open] input'))
    await press(visitor, 'Publish to the gallery')
    await wait(12_000)
    const error = await text(visitor, '.share__error'), sorry = await text(visitor, '.painting__sorry, .painting__late')
    broken ||= !sent && !error
    found.push(`The painter ${way}: the studio says ${sorry ? `"${sorry}"` : 'nothing'}; 12 s after Publish ${sent} requests were sent and the dialog says ${error ? `"${error}"` : 'nothing'}.`)
    await visitor.close()
  }
  return says(broken, found.join('\n       '))
}
