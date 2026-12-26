/**
 * A full sheet: 1490 short strokes, just under the limit. Every movement of the pen makes the painter look at the whole
 * drawing again. How long does one look take, and how often is the painting renewed while a stroke is drawn?
 */
import { inPainter, lay, line, pack, says, siteOf, until, wait } from './kit.mjs'

/** Times every frame of the painter that came after a movement of the pen. */
const CLOCK = `let moved = false; self.looks = []
self.addEventListener('message', (e) => { if (e.data?.type === 'more') moved = true; if (e.data === 'looks') { e.stopImmediatePropagation(); self.postMessage({ type: 'looks', all: self.looks.splice(0) }) } })
const real = self.requestAnimationFrame
self.requestAnimationFrame = (f) => real.call(self, (t) => { const mine = moved, a = performance.now(); moved = false; f(t); if (mine) self.looks.push(performance.now() - a) })`

export default async (page) => {
  const site = siteOf(page), found = []
  let seed = 5, worst = 0
  const chance = () => (seed = (seed * 48271) % 2147483647) / 2147483647
  const blade = () => { const x = chance() * 1000, y = 100 + chance() * 680; return { t: 'pencil', c: 0x2f8f5b, s: 6, o: 1, p: [x, y, 0.5, x + chance() * 8 - 4, y - 20, 0.5, x + chance() * 16 - 8, y - 40, 0.5] } }
  await inPainter(page, CLOCK)
  for (const count of [100, 1490]) {
    await lay(page, site, await pack({ v: 1, marks: Array.from({ length: count }, blade) }))
    await until(page, () => document.querySelector('.painting__place').hasAttribute('data-ready'), 40_000)
    await wait(2500)
    await page.evaluate(() => new Promise((ok) => { const w = window.painterThread; w.addEventListener('message', function hear(e) { if (e.data?.type === 'looks') { window.looks = e.data.all; w.removeEventListener('message', hear); ok() } }); w.postMessage('looks') }))
    const box = await page.$eval('.paper .ink', (e) => { const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, k: r.width / 1000 } }), points = line(60, 400, 940, 430, 60)
    await page.mouse.move(box.x + 60 * box.k, box.y + 400 * box.k)
    await page.mouse.down()
    const from = Date.now()
    for (const [x, y] of points) { await page.mouse.move(box.x + x * box.k, box.y + y * box.k); await wait(25) }
    const seconds = (Date.now() - from) / 1000
    const looks = await page.evaluate(() => new Promise((ok) => { const w = window.painterThread; w.addEventListener('message', function hear(e) { if (e.data?.type === 'looks') { w.removeEventListener('message', hear); ok(e.data.all) } }); w.postMessage('looks') }))
    await page.mouse.up()
    await wait(1500)
    const marks = await page.evaluate(() => localStorage.getItem('vaninci:drawing').length)
    looks.sort((a, b) => a - b)
    const middle = looks[looks.length >> 1] ?? Infinity
    worst = Math.max(worst, middle)
    found.push(`${count} strokes (${marks} letters kept): the painting was renewed ${(looks.length / seconds).toFixed(1)} times a second for 60 movements; one look took ${Math.round(middle)} ms, at most ${Math.round(looks.at(-1) ?? 0)} ms`)
  }
  return says(worst > 50, found.join('\n       '))
}
