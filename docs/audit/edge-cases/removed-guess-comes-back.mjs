/**
 * The painter takes a circle for the sun, the visitor says "not that" by removing the chip, and the painting changes. But
 * only the painting on the screen knows: the downloaded picture has the sun again, and so have a private link, the gallery
 * and the next visit.
 */
import { apart, draw, line, press, reload, says, small, studio, until, wait } from './kit.mjs'

const ring = (x, y, r) => Array.from({ length: 25 }, (_, i) => [x + Math.cos((i / 24) * 6.283) * r, y + Math.sin((i / 24) * 6.283) * r])
const chips = (page) => page.evaluate(() => [...document.querySelectorAll('.chip:not(.chip--back)')].map((c) => c.textContent.trim()))

export default async (page) => {
  await studio(page)
  await draw(page, line(10, 600, 990, 600))
  await draw(page, ring(500, 260, 110))
  await until(page, () => !!document.querySelector('.chip'))
  await press(page, 'Hold the painting still')
  await wait(3000)
  const seen = await chips(page), place = await page.$('.painting__place'), shot = async () => small(page, await place.screenshot({ encoding: 'base64', captureBeyondViewport: false }))
  const before = await shot()
  await page.evaluate(() => document.querySelector('.chip').click())
  await wait(3000)
  const after = await shot()
  // what the visitor gets as a file
  await page.evaluate(() => { const real = URL.createObjectURL; URL.createObjectURL = (b) => { window.file = b; return real.call(URL, b) } })
  await press(page, 'Share')
  await until(page, () => !!document.querySelector('dialog[open]'))
  await press(page, 'Download picture')
  await until(page, () => !!window.file, 20_000)
  const file = await small(page, await page.evaluate(async () => { const b = new Uint8Array(await window.file.arrayBuffer()); let s = ''; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000)); return btoa(s) }))
  await reload(page)
  await wait(2500)
  const again = await chips(page)
  return says(apart(file, after) > apart(file, before) || again.length > 0,
    `The painter sees: ${seen.join()}. Removing it changes the painting by ${apart(before, after)}. The downloaded picture is ${apart(file, after)} away from what the visitor saw at that moment, and ${apart(file, before)} from the painting before the removal. After a reload the painter sees: ${again.join() || 'nothing'}.`)
}
