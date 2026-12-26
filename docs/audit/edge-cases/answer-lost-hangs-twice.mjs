/**
 * The painting is published, but the answer gets lost on the way back (the server is restarted at that moment, the train enters
 * a tunnel). Chrome sends such a request again by itself, once for every connection it holds open, and the visitor presses
 * "Publish" again. Every copy hangs in the gallery, and nobody has the keys to the lost ones.
 */
import { badLine, draw, line, press, says, siteOf, studio, text, until, wait } from './kit.mjs'

export default async (page) => {
  const site = siteOf(page), bad = await badLine(site), title = `Lost answer ${Date.now() % 1e6}`
  try {
    await studio(page, bad.url)
    await draw(page, line(200, 200, 700, 600))
    await press(page, 'Share')
    await until(page, () => !!document.querySelector('dialog[open] input'))
    await page.click('dialog[open] input', { count: 3 })
    await page.keyboard.type(title)
    bad.rule = { match: /^\/api\/art$/, method: 'POST', how: 'lost' }
    await press(page, 'Publish to the gallery')
    await until(page, () => !!document.querySelector('.share__error').textContent, 30_000)
    const said = await text(page, '.share__error')
    const copies = async () => (await (await fetch(`${site}/api/art?x=${Date.now()}`)).json()).items.filter((a) => a.title === title)
    const first = await copies()
    bad.rule = null
    await press(page, 'Publish to the gallery')
    await until(page, () => /hangs in the gallery/.test(document.querySelector('dialog[open]')?.textContent ?? ''), 30_000)
    await wait(300)
    const wall = await copies()
    const mine = await page.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('vaninci:keys') ?? '{}')))
    return says(wall.length > 1, `After one press the painting hangs ${first.length} times and the dialog says "${said}". After trying again it hangs ${wall.length} times, and this browser can take down ${wall.filter((a) => mine.includes(a.id)).length} of them.`)
  } finally { bad.close() }
}
