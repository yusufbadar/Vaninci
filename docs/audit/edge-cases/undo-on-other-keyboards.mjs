/** On a Russian, Greek, Hebrew or Arabic keyboard the key that undoes gives another letter than z. The shortcuts look at the letter only, so Ctrl+Z does nothing there, and neither do the letters for the tools. */
import { count, draw, kept, line, says, studio, wait } from './kit.mjs'

export default async (page) => {
  await studio(page)
  for (const y of [200, 400]) await draw(page, line(100, y, 900, y))
  const cdp = await page.createCDPSession()
  const undo = async (key) => { for (const type of ['rawKeyDown', 'keyUp']) await cdp.send('Input.dispatchKeyEvent', { type, modifiers: 2, key, code: 'KeyZ', windowsVirtualKeyCode: 90 }) }
  /** What is kept as soon as there are as many marks as expected; after five seconds whatever is there. */
  const once = async (expected) => { for (const end = Date.now() + 5000; ; await wait(200)) { const now = await kept(page) ?? []; if (expected(now.length) || Date.now() > end) return now } }
  const before = await once((n) => n === 2)
  await undo('я') // what a Russian keyboard sends for Ctrl and the key in the place of Z
  const russian = await once((n) => n < before.length)
  await undo('z')
  const latin = await once((n) => n < russian.length)
  return says(russian.length === before.length, `Two strokes: ${count(before)}. After Ctrl+Z on a Russian keyboard: ${count(russian)}. On an English one: ${count(latin)}.`)
}
