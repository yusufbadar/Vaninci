/** A name of 40 letters without a space (the longest allowed) under a painting, and a title of 60. On a phone the name does not break: it makes the whole page wider than the phone, and the title is cut off with it. */
import { line, pack, says, siteOf, until, wait } from './kit.mjs'

export default async (page) => {
  const site = siteOf(page), found = []
  let most = 0
  const data = await pack({ v: 1, marks: [{ t: 'pencil', c: 0x111111, s: 6, o: 1, p: line(100, 300, 900, 500, 30).flatMap(([x, y]) => [x, y, 0.5]) }] })
  const r = await fetch(`${site}/api/art`, { method: 'POST', headers: { 'content-type': 'application/json', origin: site }, body: JSON.stringify({ title: 'W'.repeat(60), by: 'M'.repeat(40), artist: 'vangogh', mode: 'saintremy', imagination: 0.8, data }) })
  if (!r.ok) throw new Error(`the gallery refused: ${r.status} ${await r.text()}`)
  const { id } = await r.json()
  for (const [path, width, height] of [[`/a/${id}`, 390, 844], ['/gallery', 390, 844], [`/a/${id}`, 1440, 900]]) {
    await page.setViewport({ width, height, deviceScaleFactor: 1, isMobile: width < 500, hasTouch: width < 500 })
    await page.goto(site + path, { waitUntil: 'load' })
    await until(page, () => /WWWW/.test(document.body.innerText), 8000)
    await wait(300)
    const off = await page.evaluate((width) => {
      const beyond = { W: 0, M: 0 }, walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
      for (let n = walk.nextNode(); n; n = walk.nextNode()) {
        const letter = /^W+$|^M+$/.exec(n.data)?.[0][0]
        if (!letter || !n.parentElement.checkVisibility()) continue
        // what ends in three dots is meant to be cut
        let dots = false
        for (let e = n.parentElement; e; e = e.parentElement) if (getComputedStyle(e).textOverflow === 'ellipsis') dots = true
        const range = document.createRange()
        range.selectNodeContents(n)
        if (!dots) beyond[letter] = Math.max(beyond[letter], Math.round(range.getBoundingClientRect().right - width))
      }
      return beyond
    }, width)
    most = Math.max(most, off.W, off.M)
    found.push(`${path.replace(id, 'ID')} at ${width}: the name ends ${off.M} px beyond the edge, the title ${off.W} px`)
  }
  return says(most > 0, `${found.join('; ')}.`)
}
