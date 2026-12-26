/**
 * The drawing is saved once nothing has happened for 350 ms. Quick hatching never pauses that long, so nothing of it is
 * saved while it goes on. A tab that is closed, reloaded or thrown out of memory at that moment loses all of it.
 */
import { bringBack, count, draw, kept, line, says, studio, wait } from './kit.mjs'

export default async (page) => {
  await studio(page)
  await draw(page, line(100, 700, 900, 700))
  await wait(1200)
  const before = await kept(page)
  // the clock of the page decides when a stroke is made and when the tab is reloaded, so that a busy computer adds no pauses of its own
  await Promise.all([page.waitForNavigation({ waitUntil: 'load' }), page.evaluate(() => {
    const paper = document.querySelector('.paper .ink'), r = paper.getBoundingClientRect(), k = r.width / 1000
    const fire = (type, x, y, buttons) => paper.dispatchEvent(new PointerEvent(type, { pointerId: 1, pointerType: 'mouse', isPrimary: true, bubbles: true, cancelable: true, button: type === 'pointermove' ? -1 : 0, buttons, clientX: r.left + x * k, clientY: r.top + y * k }))
    let n = 0
    const hatch = () => {
      const x = 60 + n * 14
      fire('pointerdown', x, 100, 1)
      for (let i = 1; i <= 6; i++) fire('pointermove', x + i * 4, 100 + i * 80, 1)
      fire('pointerup', x + 24, 580, 0)
      if (++n < 60) setTimeout(hatch, 100); else location.reload()
    }
    hatch()
  })])
  await studio(page)
  await bringBack(page)
  const after = await kept(page)
  return says(count(after) !== '61 marks', `Kept: ${count(before)}. Then 60 quick strokes within six seconds and a reload right after the last one. Kept now: ${count(after)}.`)
}
