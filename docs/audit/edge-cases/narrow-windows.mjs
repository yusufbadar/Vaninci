/** Small phones upright and on their side: does the page move sideways, do buttons lie on top of each other, are the tools wide enough for a finger? The painter is switched off here, only the layout counts. */
import { says, siteOf, wait } from './kit.mjs'

const SIZES = [[320, 568], [360, 740], [390, 844], [568, 320], [667, 375], [844, 390]]
const look = () => {
  const wrong = [], name = (e) => (e.getAttribute('aria-label') ?? e.textContent).trim().slice(0, 24)
  scrollTo(500, 0)
  if (scrollX > 0) wrong.push(`the page moves ${scrollX} px sideways`)
  scrollTo(0, 0)
  const shown = (css) => [...document.querySelectorAll(css)].filter((e) => e.checkVisibility() && !e.closest('[popover]'))
  const all = shown('header a, header button, .painting button'), box = new Map(all.map((e) => [e, e.getBoundingClientRect()]))
  all.forEach((a, i) => all.slice(i + 1).forEach((b) => {
    const p = box.get(a), q = box.get(b), w = Math.min(p.right, q.right) - Math.max(p.left, q.left), h = Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top)
    if (w > 2 && h > 2) wrong.push(`"${name(a)}" and "${name(b)}" overlap by ${Math.round(w)} x ${Math.round(h)} px`)
  }))
  const tools = shown('.tool').map((e) => e.getBoundingClientRect().width)
  if (tools.length && Math.min(...tools) < 24) wrong.push(`the tools are ${Math.round(Math.min(...tools))} px wide (24 is the least a finger can hit)`)
  return wrong
}

export default async (page) => {
  const site = siteOf(page), found = []
  await page.evaluateOnNewDocument(() => { window.Worker = class extends EventTarget { postMessage() {} terminate() {} } })
  for (const path of ['/', '/gallery', '/masters']) for (const [width, height] of SIZES) {
    await page.setViewport({ width, height, deviceScaleFactor: 2, isMobile: true, hasTouch: true })
    await page.goto(site + path, { waitUntil: 'load' })
    await wait(400)
    const wrong = await page.evaluate(look)
    if (wrong.length) found.push(`${path} at ${width} x ${height}: ${wrong.join('; ')}`)
  }
  return says(found.length, found.join('\n       ') || 'nothing overlaps, nothing moves sideways')
}
