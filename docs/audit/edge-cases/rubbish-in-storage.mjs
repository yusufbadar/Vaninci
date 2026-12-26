/** What this browser remembers can be damaged: by an older version of the site, an extension, a half-written file. The word "null" where a list belongs takes every artwork page down. */
import { says, siteOf, wait } from './kit.mjs'

export default async (page) => {
  const site = siteOf(page), wall = await (await fetch(`${site}/api/art`)).json(), found = []
  let broken = false
  for (const [key, value] of [['vaninci:keys', 'null'], ['vaninci:loved', 'null'], ['vaninci:keys', '7'], ['vaninci:loved', '{}'], ['vaninci:desk', 'null'], ['vaninci:desk', '{"slot":"toString","sizes":7,"modes":7}'], ['vaninci:drawing', '%%%']]) {
    await page.evaluate((k, v) => { localStorage.clear(); sessionStorage.clear(); localStorage.setItem(k, v) }, key, value)
    for (const path of [`/a/${wall.items[0].id}`, '/']) {
      await page.goto(site + path, { waitUntil: 'load' })
      await wait(900)
      const dead = await page.evaluate(() => /didn.t open/.test(document.body.innerText))
      broken ||= dead
      if (dead) found.push(`${key} = ${value}: ${path === '/' ? 'the studio' : 'the artwork page'} says "This page didn't open", and loading it again does not help`)
    }
  }
  return says(broken, broken ? found.join('\n       ') : 'every page opens whatever is in the memory')
}
