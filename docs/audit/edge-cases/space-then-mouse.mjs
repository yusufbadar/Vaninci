/** Space lowers the pen for people who draw with the arrow keys. Whoever touches Space by accident, or wants to push the paper about with it, finds the board dead: no stroke with mouse or finger is accepted until Space or Escape is pressed. */
import { count, draw, kept, line, says, studio, wait } from './kit.mjs'

export default async (page) => {
  await studio(page)
  await draw(page, line(100, 700, 900, 700))
  await page.keyboard.press('Space')
  for (const y of [200, 300, 400]) await draw(page, line(100, y, 900, y))
  await wait(1200)
  const after = await kept(page), long = Array.isArray(after) ? after.filter((m) => m.p.length > 6).length : 0
  return says(long < 4, `One stroke, Space, three more strokes with the mouse. Kept: ${count(after)}, ${long} of them lines (should be 4).`)
}
