/**
 * In Safari the painting never follows the drawing. Its engine, WebKit, does not know a worker's first file under its address, so a part that
 * is loaded later and asks it for something makes it run a second time. The artists' files ask the painter's first file for what they share:
 * with the first artist comes a second painter, without a canvas, and that one gets every message from then on.
 * Seen in WebKit on macOS 27.2 on every visit. Chrome does the same once the painter starts as "worker.js?first" and its parts ask for
 * "worker.js", and that is what happens here. It holds as soon as nothing asks the first file for anything.
 */
import { apart, draw, line, pick, says, siteOf, small, studio, until, wait } from './kit.mjs'

const likeSafari = () => {
  const Real = window.Worker
  window.Worker = class extends Real { constructor(url, o) { super(`${new URL(url, location.href).href}?first`, o) } }
}

export default async (page) => {
  await page.evaluateOnNewDocument(likeSafari)
  await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]) // a picture that keeps still can be compared
  await studio(page, siteOf(page))
  await until(page, () => document.querySelector('.painting__place')?.hasAttribute('data-ready'), 60_000)
  await wait(3000)
  const place = await page.$('.painting__place'), shot = async () => small(page, await place.screenshot({ encoding: 'base64', captureBeyondViewport: false }))
  const first = await shot()
  for (const y of [150, 300, 450, 600]) await draw(page, line(60, y, 940, y + 60))
  await wait(6000)
  const drawn = await shot()
  await pick(page, 'picasso')
  await wait(12_000)
  const other = await shot(), strokes = apart(first, drawn), artist = apart(drawn, other)
  return says(strokes < 3 && artist < 3, `Four strokes change the painting by ${strokes} of 255, and Picasso instead of Van Gogh by ${artist}.`)
}
