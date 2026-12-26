/**
 * An artist picked for the first time comes only when the graphics chip has his programs ready. In WebKit, on a busy laptop,
 * that took 5 s and more. Until then the painting of the artist before hangs there under the new name, and nothing says that
 * another one is coming. Here the chip needs 6 s for Monet.
 */
import { draw, inPainter, line, says, siteOf, studio, until, wait } from './kit.mjs'

const lazy = `const P = WebGL2RenderingContext.prototype, born = new WeakMap(), make = P.createProgram, ask = P.getProgramParameter
let slow = false
self.addEventListener('message', (e) => { if (e.data?.type === 'style' && e.data.artist === 'monet') slow = true })
P.createProgram = function () { const p = make.call(this); born.set(p, performance.now()); return p }
P.getProgramParameter = function (p, what) { return slow && what === 0x91b1 && performance.now() - born.get(p) < 6000 ? false : ask.call(this, p, what) }`

export default async (page) => {
  await inPainter(page, lazy)
  await studio(page, `${siteOf(page)}/?artist=picasso`)
  await draw(page, line(100, 300, 900, 500))
  await wait(1500)
  await page.evaluate(() => {
    window.pressed = performance.now()
    window.painterThread.addEventListener('message', (e) => { if (e.data?.type === 'painted' && e.data.artist === 'monet') window.came ??= performance.now() - window.pressed })
    document.querySelector('input[name=artist][value=monet]').click()
  })
  await wait(4500)
  const now = await page.evaluate(() => ({ came: window.came, word: [...document.querySelectorAll('.painting [role=status], .painting [aria-busy=true]')].filter((e) => e.checkVisibility()).map((e) => e.textContent.trim()).join(' ') }))
  await until(page, () => window.came, 20_000)
  const came = await page.evaluate(() => window.came)
  return says(!now.came && !now.word, `Monet is picked. After 4.5 s the wall shows ${now.came ? 'Monet' : 'still Picasso'}, and the page says ${now.word ? `“${now.word}”` : 'nothing'}. Monet came after ${came ? (came / 1000).toFixed(1) : '?'} s.`)
}
