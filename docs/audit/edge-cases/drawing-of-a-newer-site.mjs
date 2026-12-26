/**
 * The site is updated and writes drawings down in a new way. The visitor draws with it, and later the site before the
 * update opens once more: without a connection, or because the update was taken back. It cannot read the drawing. It may say so,
 * it may show an empty paper; but it must not write over it.
 */
import { draw, line, pack, says, siteOf, studio, wait } from './kit.mjs'

const drawing = (y) => pack({ v: 1, marks: [{ t: 'pencil', c: 0, s: 6, o: 1, p: line(100, y, 900, y).flatMap((p) => [...p, 0.5]) }] })

export default async (page) => {
  const site = siteOf(page), newer = Buffer.concat([Buffer.from([0xff]), Buffer.from(await drawing(100), 'base64url')]).toString('base64url'), said = []
  const there = () => page.evaluate((text) => Object.values(localStorage).some((v) => v.includes(text)), newer)
  let lost = false
  for (const older of [null, await drawing(300)]) {
    await page.goto(`${site}/robots.txt`) // a page without the studio, which would write its own paper down
    await page.evaluate((newer, older) => {
      localStorage.clear()
      sessionStorage.clear()
      localStorage.setItem('vaninci:drawing', newer)
      if (older) localStorage.setItem('vaninci:under', older)
    }, newer, older)
    await studio(page, `${site}/`)
    await wait(800)
    const opened = await there()
    await draw(page, line(100, 500, 900, 500))
    await wait(1500)
    const drawn = await there()
    lost ||= !opened || !drawn
    said.push(`${older ? 'With an older drawing below it' : 'By itself'}: ${opened ? 'still kept' : 'gone'} once the studio is open, ${drawn ? 'still kept' : 'gone'} after one stroke.`)
  }
  return says(lost, `A drawing in a way of writing that this version does not know. ${said.join(' ')}`)
}
