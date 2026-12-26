/** The way people hold a tablet: the hand comes to rest on the glass first, then the pen touches. The pen draws nothing, and the hand leaves a dot. */
import { kept, line, says, studio, wait } from './kit.mjs'

export default async (page) => {
  await page.setViewport({ width: 1180, height: 820, deviceScaleFactor: 2, hasTouch: true })
  await studio(page)
  const cdp = await page.createCDPSession(), box = await page.$eval('.paper .ink', (e) => { const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, k: r.width / 1000 } })
  const at = ([x, y]) => ({ x: box.x + x * box.k, y: box.y + y * box.k })
  const pen = (type, p, down) => cdp.send('Input.dispatchMouseEvent', { type, ...at(p), button: type === 'mouseMoved' && !down ? 'none' : 'left', buttons: down ? 1 : 0, clickCount: type === 'mouseMoved' ? 0 : 1, pointerType: 'pen', force: down ? 0.6 : 0 })
  const hand = (type, ...points) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points.map((p) => ({ ...at(p), id: 7, radiusX: 34, radiusY: 40 })) })
  /** How far a mark reaches from left to right, in units of the paper (it is 1000 wide). */
  const reach = (m) => { const x = m.p.filter((_, i) => i % 3 === 0); return Math.round(Math.max(...x) - Math.min(...x)) }
  /** One line of the pen, 450 long, with or without the hand resting at the lower right. Returns what the drawing has kept of both. */
  const write = async (y, resting) => {
    const before = (await kept(page))?.length ?? 0, way = line(150, y, 600, y)
    if (resting) { await hand('touchStart', [850, 700]); await wait(200) }
    await pen('mouseMoved', way[0], false)
    await pen('mousePressed', way[0], true)
    for (const p of way.slice(1)) { await pen('mouseMoved', p, true); await wait(12) }
    await pen('mouseReleased', way.at(-1), false)
    if (resting) await hand('touchEnd')
    await wait(700)
    const marks = ((await kept(page)) ?? []).slice(before)
    return { line: marks.some((m) => m.p[0] < 700 && reach(m) > 400), says: marks.map((m) => `${m.p[0] > 700 ? 'a mark of the hand' : 'a line of the pen'}, ${reach(m)} long`).join(' and ') || 'nothing' }
  }
  const first = await write(200, true), second = await write(320, true), alone = await write(440, false)
  return says(!first.line || !second.line, `A pen line of 450 while the hand rests on the glass leaves: ${first.says}. Once more: ${second.says}. The pen alone: ${alone.says}.`)
}
