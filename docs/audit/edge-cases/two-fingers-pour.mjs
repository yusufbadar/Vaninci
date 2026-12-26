/** The bucket is chosen, and two fingers touch the paper: to zoom, to scroll, or because the tablet is picked up. Paint is poured under the finger that leaves last. */
import { draw, kept, line, press, says, studio, wait } from './kit.mjs'

export default async (page) => {
  await page.setViewport({ width: 1024, height: 768, deviceScaleFactor: 1, hasTouch: true })
  await studio(page)
  await draw(page, line(200, 400, 400, 400))
  await wait(700)
  await press(page, 'Fill')
  const cdp = await page.createCDPSession(), box = await page.$eval('.paper .ink', (e) => { const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, k: r.width / 1000 } })
  const touch = (type, ...points) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points.map(([x, y], id) => ({ x: box.x + x * box.k, y: box.y + y * box.k, id })) })
  /** How many fields were poured since the last look; they are taken back, so that the next try finds a white paper. */
  const poured = async () => {
    await wait(700)
    const n = ((await kept(page)) ?? []).filter((m) => m.t === 'fill').length
    for (let i = 0; i < n; i++) await press(page, 'Undo')
    await wait(300)
    return n
  }
  // a tap with two fingers
  await touch('touchStart', [500, 200])
  await touch('touchStart', [500, 200], [700, 200])
  await wait(100)
  await touch('touchEnd')
  const tap = await poured()
  // two fingers that move apart, as for zooming; one leaves before the other
  await touch('touchStart', [450, 600])
  await touch('touchStart', [450, 600], [550, 600])
  for (let i = 1; i <= 10; i++) { await touch('touchMove', [450 - i * 12, 600], [550 + i * 12, 600]); await wait(16) }
  await touch('touchEnd', [330, 600])
  await touch('touchEnd')
  const zoom = await poured()
  // one finger is meant
  await touch('touchStart', [800, 700])
  await wait(60)
  await touch('touchEnd')
  const one = await poured()
  return says(tap > 0 || zoom > 0, `Poured after a tap with two fingers: ${tap}. After zooming with two fingers: ${zoom}. One finger alone: ${one ? 'pours, as it should' : 'pours nothing'}.`)
}
