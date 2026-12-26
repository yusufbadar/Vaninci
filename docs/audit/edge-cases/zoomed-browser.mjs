/** People with weak eyes zoom their browser. On a laptop of 1440 x 900 the paper is 173 x 138 pixels of the screen at 300 percent and 43 x 34 at 400; on one of 1280 x 800 nothing is left of it at 400. */
import { says, studio, wait } from './kit.mjs'

export default async (page) => {
  const found = []
  let least = Infinity
  for (const [width, height, zoom] of [[1440, 900, 2], [1440, 900, 3], [1440, 900, 4], [1280, 800, 4]]) {
    await page.setViewport({ width: Math.round(width / zoom), height: Math.round(height / zoom), deviceScaleFactor: zoom })
    await studio(page)
    await wait(300)
    const paper = await page.$eval('.paper .ink', (e) => { const r = e.getBoundingClientRect(); return [r.width, r.height] })
    const [w, h] = paper.map((v) => Math.round(v * zoom))
    found.push(`${width} x ${height} at ${zoom * 100} percent: ${w} x ${h}`)
    least = Math.min(least, w)
  }
  // a small phone has about 300
  return says(least < 300, `The paper, in pixels of the screen: ${found.join('; ')}.`)
}
