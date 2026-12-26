/** The dialog behind Share is a file of its own. If it does not arrive (offline for a moment, or gone after an update of the site), the whole studio is replaced by "This page didn't open", with the drawing on it. */
import { badLine, draw, kept, line, press, says, siteOf, studio, wait } from './kit.mjs'

export default async (page) => {
  const bad = await badLine(siteOf(page))
  try {
    bad.rule = { match: /\/assets\/Share-.*js/, how: 404 }
    await studio(page, bad.url)
    await draw(page, line(200, 200, 700, 600))
    await wait(900)
    await press(page, 'Share')
    await wait(3000)
    const paper = await page.evaluate(() => !!document.querySelector('.paper .ink')), words = await page.evaluate(() => document.querySelector('main, #root, body').innerText.replace(/\s+/g, ' ').slice(0, 120)), saved = await kept(page)
    return says(!paper, `After a press on Share the paper is ${paper ? 'there' : 'gone'}, the page says "${words}". The drawing is ${saved ? 'kept' : 'not kept'}.`)
  } finally { bad.close() }
}
