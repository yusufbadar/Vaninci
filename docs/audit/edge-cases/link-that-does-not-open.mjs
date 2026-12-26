/**
 * A private link that lost its end in a chat, or took the full stop of the sentence with it, and Remix of a painting that
 * was taken down meanwhile: the studio opens as if nothing had been asked for. Nobody learns that there was a drawing.
 */
import { badLine, kept, line, pack, says, siteOf, studio, told, wait } from './kit.mjs'

export default async (page) => {
  const site = siteOf(page), found = [], bad = await badLine(site)
  const stroke = (y) => ({ t: 'pencil', c: 0x111111, s: 6, o: 1, p: line(100, y, 900, y + 60, 40).flatMap(([x, h], i) => [x, h + (i % 3) * 7, 0.5]) })
  const data = await pack({ v: 1, marks: [stroke(200), stroke(400), stroke(600)] })
  const open = async (what, address) => {
    await page.goto(`${site}/privacy`, { waitUntil: 'load' })
    await page.evaluate(() => { localStorage.clear(); sessionStorage.clear() })
    await studio(page, address)
    // the opening film draws too, but only a drawing that arrived is kept
    const look = async () => ({ opened: Array.isArray(await kept(page)), said: await told(page) })
    let { opened, said } = await look()
    // ten seconds at most for a drawing or a word; "Fetching the painting…" is not the last word
    for (const end = Date.now() + 10_000; Date.now() < end && !opened && (!said || said.endsWith('…'));) { await wait(250); ({ opened, said } = await look()) }
    found.push({ opened, said, text: `${what}: ${opened ? 'opens' : 'does not open'}, the page says ${said ? `"${said}"` : 'nothing'}` })
  }
  try {
    await open('a whole link', `${site}/#d=monet.x.80.${data}`)
    await open('without its last ten letters', `${site}/#d=monet.x.80.${data.slice(0, -10)}`)
    await open('with a full stop behind it', `${site}/#d=monet.x.80.${data}.`)
    await open('with a bracket behind it', `${site}/#d=monet.x.80.${data})`)
    await open('Remix of a painting that was taken down', `${site}/?remix=gone-for-good`)
    bad.rule = { match: /^\/api\/art\//, how: 'cut' }
    await open('Remix while the gallery is away', `${bad.url}/?remix=${(await (await fetch(`${site}/api/art`)).json()).items[0].id}`)
  } finally { bad.close() }
  return says(found.some((f) => !f.opened && !f.said), found.map((f) => f.text).join('\n       '))
}
