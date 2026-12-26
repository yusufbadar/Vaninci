/**
 * Remix somebody's painting while a drawing of your own is kept here, on a slow line. The studio waits for both together:
 * your own drawing is not on the paper yet, and the first stroke (or Undo) of an impatient visitor is saved over it.
 */
import { badLine, count, draw, kept, line, reload, says, siteOf, studio, wait } from './kit.mjs'

export default async (page) => {
  const slow = await badLine(siteOf(page))
  try {
    await studio(page, slow.url)
    for (const l of [line(100, 100, 900, 700), line(900, 100, 100, 700), line(500, 100, 500, 700)]) await draw(page, l)
    await wait(900)
    const own = await kept(page), wall = await (await fetch(`${slow.url}/api/art`)).json()
    slow.rule = { match: /^\/api\/art\/\w/, how: 'slow', ms: 6000 }
    await studio(page, `${slow.url}/?remix=${wall.items[0].id}`)
    await wait(1500)
    await draw(page, line(200, 300, 800, 300)) // "why is it empty? let me see if it works"
    await wait(7000)
    await reload(page)
    let after = await kept(page), steps = 0
    const found = count(after), mine = () => Array.isArray(after) && own.every((m) => after.some((n) => n.p.join() === m.p.join()))
    const undo = () => page.evaluate(() => { const b = document.querySelector('[aria-label=Undo]'), can = !b.disabled; b.click(); return can })
    while (!mine() && steps < 6 && await undo()) { steps++; await wait(700); after = await kept(page) }
    return says(!mine(), `Own drawing: ${count(own)}. After a slow remix, one stroke while waiting and a reload: ${found}. ${mine() ? `Undo brings your own drawing back (presses: ${steps}).` : 'Undo does not bring your own drawing back.'}`)
  } finally { slow.close() }
}
