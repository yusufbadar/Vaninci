/** A sheet with as many strokes as it may have. "Undo something, or begin a new one", says the board, while Undo is switched off after a reload. With the mirror on it already says so when one more stroke would fit. */
import { draw, line, pack, press, reload, says, studio, wait } from './kit.mjs'

const SPACE = 1500
const dots = (n) => Array.from({ length: n }, (_, i) => ({ t: 'pencil', c: 0x111111, s: 4, o: 1, p: [20 + (i % 48) * 20, 20 + Math.floor(i / 48) * 22, 0.5, 30 + (i % 48) * 20, 26 + Math.floor(i / 48) * 22, 0.5] }))

export default async (page) => {
  await studio(page)
  const open = async (n) => {
    const packed = await pack({ v: 1, marks: dots(n) })
    await page.evaluate((d) => { sessionStorage.setItem('vaninci:drawing', d); localStorage.setItem('vaninci:drawing', d) }, packed)
    if (!await reload(page)) throw new Error('the studio does not offer the last drawing')
  }
  const note = () => page.evaluate(() => (document.querySelector('.ink__note')?.hasAttribute('data-on') ? document.querySelector('.ink__note').textContent : ''))
  await open(SPACE)
  await draw(page, line(100, 780, 300, 780))
  await wait(400)
  const full = await note(), undo = await page.evaluate(() => !document.querySelector('[aria-label="Undo"]').disabled)
  await open(SPACE - 1)
  await press(page, 'Mirror')
  await draw(page, line(100, 780, 300, 780))
  await wait(400)
  const mirror = await note()
  return says(!full || (/Undo/.test(full) && !undo) || (!!mirror && !/mirror/i.test(mirror)), `Full sheet after a reload: "${full}", and Undo is ${undo ? 'possible' : 'switched off'}. One stroke less, with the mirror: "${mirror}".`)
}
