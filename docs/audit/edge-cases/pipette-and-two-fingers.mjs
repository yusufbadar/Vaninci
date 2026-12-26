/** The pipette is in the hand, and a tap with two fingers takes the last stroke back. If the finger that came first leaves last, the paper takes no more strokes until the page is loaded again. If it leaves first, the pipette also takes the colour under it: white, and the next strokes cannot be seen. */
import { count, draw, kept, line, press, says, siteOf, studio, wait } from './kit.mjs'

export default async (page0) => {
  const site = siteOf(page0)
  /** Two strokes, the pipette, the tap, a pencil again and one more stroke. `order`: which finger leaves first, 0 or 1. */
  const tap = async (order) => {
    const page = await page0.browserContext().newPage(), cdp = await page.createCDPSession()
    await page.setViewport({ width: 1024, height: 768, deviceScaleFactor: 1, hasTouch: true })
    await page.goto(`${site}/robots.txt`)
    await page.evaluate(() => { localStorage.clear(); sessionStorage.clear() })
    await studio(page, site)
    const box = await page.$eval('.paper .ink', (e) => { const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, k: r.width / 1000 } })
    const fingers = [[400, 600], [600, 600]].map(([x, y], id) => ({ x: box.x + x * box.k, y: box.y + y * box.k, id })), touch = (type, ...touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints })
    await draw(page, line(200, 200, 800, 200))
    await draw(page, line(200, 300, 800, 300))
    await wait(700)
    await press(page, 'Copy a colour from the paper')
    await touch('touchStart', fingers[0])
    await touch('touchStart', ...fingers)
    await wait(60)
    // the browser lifts the finger that is named
    await touch('touchEnd', fingers[order])
    await touch('touchEnd', fingers[1 - order])
    await wait(700)
    const tapped = await kept(page), tool = await page.evaluate(() => document.querySelector('.tools [aria-checked=true]').dataset.slot)
    if (tool === 'pick') await press(page, 'Pencil')
    await draw(page, line(200, 400, 800, 400))
    await wait(700)
    const then = await kept(page), more = (then?.length ?? 0) - (tapped?.length ?? 0)
    await page.close()
    return { tapped: count(tapped), more, white: more > 0 && then.at(-1).c === 0xffffff }
  }
  const last = await tap(1), first = await tap(0)
  return says(!last.more || first.white, `Two strokes, a tap with two fingers, one more stroke. The finger that came last leaves first: ${last.tapped} after the tap, and the next stroke ${last.more ? 'is drawn' : 'is NOT taken'}. The finger that came first leaves first: ${first.tapped}, and the next stroke ${first.more ? `is ${first.white ? 'WHITE on white' : 'to be seen'}` : 'is NOT taken'}.`)
}
