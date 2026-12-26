/** Pick another artist while only the painting is shown, and go back to the paper: the painting is a Monet, but the address still names the artist from before. After a reload, or a walk to the gallery and back, the old artist paints again. */
import { draw, line, pick, press, says, siteOf, studio, until, wait } from './kit.mjs'

export default async (page) => {
  const site = siteOf(page), artist = () => page.evaluate(() => document.querySelector('input[name=artist]:checked').value), address = () => page.evaluate(() => new URLSearchParams(location.search).get('artist') ?? 'nobody')
  const large = async (on) => { await press(page, 'Only the painting'); await until(page, (on) => !!document.querySelector('.studio[data-large]') === on, 8000, on); await wait(600) }
  await studio(page, site)
  await draw(page, line(200, 300, 800, 500))
  await pick(page, 'picasso')
  await wait(600)
  await large(true)
  await pick(page, 'monet')
  await wait(600)
  await large(false)
  const [picked, named] = [await artist(), await address()]
  await page.reload({ waitUntil: 'load' })
  await studio(page)
  await wait(600)
  const then = await artist()
  return says(then !== picked, `Picasso beside the paper, then Monet in the large view, and back: the painter is ${picked}, the address names ${named}. After a reload the painter is ${then}.`)
}
