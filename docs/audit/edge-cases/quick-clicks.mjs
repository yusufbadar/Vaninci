/** A double click on the button that enlarges the painting, or on two links of the menu one after the other: the cross-fade that is cut short leaves an uncaught error in the console ("AbortError: Transition was skipped"). Nothing breaks. */
import { draw, line, says, studio, wait } from './kit.mjs'

export default async (page) => {
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await studio(page)
  await draw(page, line(100, 300, 900, 500))
  await wait(900)
  /** Presses these two things, 30 ms apart. */
  const quickly = (a, b) => page.evaluate(async (names) => {
    for (const n of names) {
      [...document.querySelectorAll('button, a')].find((e) => (e.getAttribute('aria-label') ?? e.textContent).trim() === n).click()
      await new Promise((r) => setTimeout(r, 30))
    }
  }, [a, b])
  for (let i = 0; i < 4; i++) { await quickly('Only the painting', 'Only the painting'); await wait(600) }
  const large = errors.length
  for (let i = 0; i < 3; i++) { await quickly('Gallery', 'Masters'); await wait(600); await quickly('Gallery', 'Draw'); await wait(600) }
  await wait(500)
  return says(errors.length, `Uncaught errors after 4 double clicks on the button: ${large}; after 6 times two links of the menu: ${errors.length - large}${errors.length ? ` ("${errors[0]}")` : ''}.`)
}
