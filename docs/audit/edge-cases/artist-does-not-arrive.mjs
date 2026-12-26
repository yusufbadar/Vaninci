/** An artist's code cannot be fetched: offline for a moment, or replaced by an update of the site. The buttons say Monet, the picture stays a Van Gogh, and nothing is said. */
import { badLine, inPainter, pick, says, siteOf, studio, text, until, wait } from './kit.mjs'

export default async (page) => {
  const line = await badLine(siteOf(page))
  try {
    await page.evaluateOnNewDocument(() => { window.painted = []; const real = Worker; window.Worker = class extends real { constructor(...a) { super(...a); this.addEventListener('message', (e) => { if (e.data?.type === 'painted') window.painted.push(e.data.artist) }) } } })
    line.rule = { match: /\/assets\/monet-/, how: 404 }
    await studio(page, line.url)
    await until(page, () => window.painted.length > 0, 20_000)
    await pick(page, 'monet')
    await wait(5000)
    const chosen = await page.evaluate(() => document.querySelector('input[name=artist]:checked').value), shown = await page.evaluate(() => window.painted.at(-1)), said = await text(page, '.painting__sorry')
    line.rule = null // the line is back: does the visitor get Monet by asking again?
    await pick(page, 'monet')
    await wait(4000)
    const then = await page.evaluate(() => window.painted.at(-1))
    return says(chosen !== shown && !said, `Chosen: ${chosen}. Painted: ${shown}. The studio says ${said ? `"${said}"` : 'nothing'}. After the line is back and another click on Monet: ${then}.`)
  } finally { line.close() }
}
