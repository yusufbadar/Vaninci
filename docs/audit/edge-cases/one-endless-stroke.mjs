/**
 * Fill the paper with one single scribble, without lifting the pen. If it is longer than 500,000 units (about 560 times
 * across the paper), the board fails when the pen lifts: the scribble stays visible, but it is not part of the drawing. It
 * cannot be undone, it is not saved, and it disappears with the next stroke.
 */
import { count, draw, kept, line, says, studio, wait } from './kit.mjs'

export default async (page) => {
  await studio(page)
  await draw(page, line(100, 700, 900, 700))
  await draw(page, Array.from({ length: 640 }, (_, i) => [i % 2 ? 980 : 20, 20 + ((i * 1.2) % 640)]))
  await wait(1200)
  const undo = await page.evaluate(() => !document.querySelector('[aria-label=Undo]').disabled), after = await kept(page)
  await draw(page, line(100, 760, 900, 760))
  await wait(1200)
  const next = await kept(page)
  return says(count(after) !== '2 marks', `One line, then one scribble of 640 crossings. Kept: ${count(after)} (should be 2). After one more line: ${count(next)} (should be 3). Undo was ${undo ? 'possible, but for the line' : 'grey'}.`)
}
