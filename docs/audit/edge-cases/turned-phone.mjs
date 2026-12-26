/** Turn the phone while the gallery is open (or make a small window large): the pictures keep the size they were painted for and are stretched to nearly twice of it. */
import { hang, says, siteOf, until, wait } from './kit.mjs'

export default async (page) => {
  const site = siteOf(page)
  for (let i = 0; i < 4; i++) await hang(site, 'Test', 3)
  const phone = (width, height) => page.setViewport({ width, height, deviceScaleFactor: 2, isMobile: true, hasTouch: true })
  /** How many pixels of the screen one pixel of the picture has to fill. */
  const stretched = () => page.evaluate(() => [...document.querySelectorAll('.picture img:not(.picture__paper)[data-on]')].slice(0, 3).map((i) => Math.round((i.getBoundingClientRect().width * devicePixelRatio / i.naturalWidth) * 100) / 100))
  await phone(390, 844)
  await page.goto(`${site}/gallery`, { waitUntil: 'load' })
  await until(page, () => document.querySelectorAll('.picture img:not(.picture__paper)[data-on]').length >= 2, 25_000)
  const upright = await stretched()
  await phone(844, 390)
  await wait(6000)
  const turned = await stretched()
  return says(Math.max(...turned) > 1.25, `One pixel of a picture fills ${upright.join(', ')} pixels of the screen upright, and ${turned.join(', ')} six seconds after the phone was turned.`)
}
