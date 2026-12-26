/**
 * The first visit ever: the graphics chip has never seen the painter's programs and has to build them. The system keeps
 * finished programs for every new window and every new browser profile, so whoever works on the painter never sees this. Here
 * every program gets a harmless line with a fresh number, which makes it new again. Both sides are blank then, so two things
 * count: how soon the painter is ready, and that a line drawn right after that shows its paint at once. The plan for the
 * release says 1.5 s and 50 ms. Measure on a quiet computer: a busy one makes both numbers larger.
 */
import { inPainter, says, siteOf, until, wait } from './kit.mjs'

const fresh = (n) => `const P = WebGL2RenderingContext.prototype, real = P.shaderSource
P.shaderSource = function (s, text) { return real.call(this, s, text.replace('void main(){', /gl_Position/.test(text) ? 'void main(){ if (gl_VertexID < -${n}) { gl_Position = vec4(${n}.0); return; }' : 'void main(){ if (gl_FragCoord.x < -${n}.0) return;')) }`

/** From the first touch of the pen to the first colour on the canvas, in ms. */
async function paint(tab) {
  await tab.evaluate(() => {
    const small = new OffscreenCanvas(20, 16).getContext('2d', { willReadFrequently: true }), canvas = document.querySelector('.painting__canvas')
    window.took = null
    const look = (from) => requestAnimationFrame(() => {
      small.drawImage(canvas, 0, 0, 20, 16)
      if (small.getImageData(0, 0, 20, 16).data.some((v) => v < 250)) window.took = performance.now() - from; else look(from)
    })
    addEventListener('pointerdown', () => look(performance.now()), { capture: true, once: true })
  })
  const box = await tab.$eval('.paper .ink', (e) => { const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, k: r.width / 1000 } })
  await tab.mouse.move(box.x + 200 * box.k, box.y + 500 * box.k)
  await tab.mouse.down()
  for (let i = 1; i <= 20; i++) await tab.mouse.move(box.x + (200 + i * 25) * box.k, box.y + (500 - i * 8) * box.k)
  await until(tab, () => window.took !== null, 10_000)
  await tab.mouse.up()
  return tab.evaluate(() => window.took ?? Infinity)
}

export default async (page) => {
  const site = siteOf(page), found = []
  let slowest = 0, latest = 0
  for (const artist of ['vangogh', 'leonardo', 'picasso', 'monet', 'michelangelo']) {
    const tab = await page.browserContext().newPage(), took = []
    await tab.setViewport({ width: 1440, height: 900 })
    await inPainter(tab, fresh(100_000 + Math.floor(Math.random() * 900_000)))
    for (const visit of ['first', 'second']) {
      await tab.goto(`${site}/robots.txt`)
      await tab.evaluate(() => { localStorage.clear(); sessionStorage.clear() })
      await tab.goto(`${site}/?artist=${artist}`, { waitUntil: 'load' })
      const came = await until(tab, () => document.querySelector('.painting__place')?.hasAttribute('data-ready'), 25_000)
      took.push(came ? await tab.evaluate(() => performance.now()) / 1000 : Infinity, await paint(tab))
      await wait(200)
    }
    await tab.close()
    slowest = Math.max(slowest, took[0])
    latest = Math.max(latest, took[1])
    found.push(`${artist} ${took[0].toFixed(1)} s and ${Math.round(took[1])} ms, at the second visit ${took[2].toFixed(1)} s and ${Math.round(took[3])} ms`)
  }
  return says(slowest > 1.5 || latest > 50, `Until the painter is ready, and from the first touch of the pen to the paint: ${found.join('; ')}.`)
}
