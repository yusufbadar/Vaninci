/** Publish, close the dialog while the painting is on its way over a slow line, pick another artist and publish that one too: the second takes the place of the first. The studio says of both that they hang in the gallery, but only one does. */
import { badLine, draw, line, pick, press, says, siteOf, studio, until, wait } from './kit.mjs'

export default async (page) => {
  const site = siteOf(page), slow = await badLine(site), name = `Pair ${Date.now() % 1e6}`, told = []
  const button = (text) => page.evaluate((text) => { [...document.querySelectorAll('dialog[open] button')].find((b) => b.textContent.includes(text)).click() }, text)
  const publish = async (title) => {
    await page.evaluate(() => [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Share').click())
    await until(page, () => !!document.querySelector('dialog[open] input'), 15_000)
    await wait(500)
    await page.click('dialog[open] input', { count: 3 })
    await page.keyboard.type(title)
    await button('Publish')
  }
  const wall = async () => (await (await fetch(`${site}/api/art?limit=60&at=${Date.now()}`)).json()).items.filter((a) => a.title.startsWith(name)).map((a) => `${a.title.slice(name.length + 1)} by ${a.artist}`)
  try {
    await studio(page, slow.url)
    await draw(page, line(200, 300, 800, 500))
    await wait(900)
    slow.rule = { match: /\/api\/art$/, method: 'POST', how: 'slow', ms: 9000 }
    await publish(`${name} first`)
    await wait(1200)
    await page.keyboard.press('Escape')
    await until(page, () => !document.querySelector('dialog[open]'))
    await pick(page, 'monet')
    await wait(400)
    await publish(`${name} second`)
    await until(page, () => /hangs in the gallery now/.test(document.querySelector('dialog[open]')?.textContent ?? ''), 40_000)
    await wait(1500)
    const hangs = await wall()
    return says(hangs.length < 2, `One drawing published twice over a slow line, as a Van Gogh and as a Monet: ${hangs.length === 1 ? 'only one hangs' : `${hangs.length} hang`} in the gallery (${hangs.join(', ')}).`)
  } finally { slow.close() }
}
