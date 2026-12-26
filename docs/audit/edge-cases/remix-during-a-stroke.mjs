/** Remix on a slow line, and the painting arrives while the pen is down. It is thrown away without a word: the visitor wanted to go on with somebody's drawing, and it never comes. */
import { badLine, count, draw, hang, kept, line, reload, says, siteOf, studio, told, until, wait } from './kit.mjs'

export default async (page) => {
  const site = siteOf(page), bad = await badLine(site), { id } = await hang(site, 'Remix me')
  try {
    bad.rule = { match: /^\/api\/art\//, how: 'slow', ms: 2500 }
    await studio(page, `${bad.url}/?remix=${id}`)
    const arrived = page.waitForResponse((r) => r.url().includes(`/api/art/${id}`), { timeout: 20_000 })
    const box = await page.$eval('.paper .ink', (e) => { const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, k: r.width / 1000 } })
    await page.mouse.move(box.x + 100 * box.k, box.y + 650 * box.k)
    await page.mouse.down()
    await page.mouse.move(box.x + 300 * box.k, box.y + 650 * box.k)
    await arrived
    await wait(1200)
    await page.mouse.move(box.x + 900 * box.k, box.y + 650 * box.k)
    await page.mouse.up()
    await wait(3000)
    const now = await kept(page), said = await told(page)
    // the painting has two marks; the stroke is one
    return says(!(Array.isArray(now) && now.length >= 2) && !/taken|arrive|remix/i.test(said), `The painting arrived while a stroke was being drawn. Three seconds later the browser keeps ${count(now)} (the painting has 2), and the page says ${said ? `"${said}"` : 'nothing'}.`)
  } finally { bad.close() }
}
