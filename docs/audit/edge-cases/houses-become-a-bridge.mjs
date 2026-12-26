/**
 * Two houses, or two people, on a piece of ground that ends before the edges of the paper: the painter takes the ground for the
 * deck of a bridge, and the roofs for mountains. The walls stand open on the ground, as most people draw them.
 */
import { lay, line, pack, says, siteOf, until, wait } from './kit.mjs'

const mark = (points) => ({ t: 'pencil', c: 0x111111, s: 6, o: 1, p: points.flatMap(([x, y]) => [Math.round(x), Math.round(y), 0.5]) })
const way = (...corners) => mark(corners.slice(1).flatMap(([x, y], i) => line(...corners[i], x, y, 12)))
const house = (x) => [way([x, 640], [x, 460], [x + 220, 460], [x + 220, 640]), way([x - 20, 460], [x + 110, 350], [x + 240, 460]), way([x + 90, 640], [x + 90, 550], [x + 136, 550], [x + 136, 640])]
const person = (x) => [mark(Array.from({ length: 25 }, (_, i) => [x + 36 * Math.cos((i * Math.PI) / 12), 430 + 36 * Math.sin((i * Math.PI) / 12)])), way([x, 466], [x, 560]), way([x - 50, 500], [x + 50, 500]), way([x, 560], [x - 36, 640]), way([x, 560], [x + 36, 640])]
const ground = way([80, 640], [920, 640]), short = way([110, 640], [890, 640])
const drawings = { 'two houses': [ground, ...house(140), ...house(560)], 'two people': [short, ...person(300), ...person(640)] }

export default async (page) => {
  const site = siteOf(page), out = []
  let broken = false
  for (const [name, marks] of Object.entries(drawings)) {
    await lay(page, site, await pack({ v: 1, marks }))
    await until(page, () => document.querySelector('.painting__place')?.hasAttribute('data-ready'), 25_000)
    await wait(1500)
    const sees = await page.evaluate(() => (document.querySelector('.strip')?.textContent ?? '').split('The painter sees').at(-1).split('.')[0].trim())
    broken ||= /bridge/i.test(sees) || !sees || /nothing/i.test(sees)
    out.push(`${name}: the painter sees ${sees}`)
  }
  return says(broken, `${out.join('; ')}.`)
}
