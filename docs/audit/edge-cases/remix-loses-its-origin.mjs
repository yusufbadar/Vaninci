/** "See the painting this one grew from" stands under a remix. The studio remembers the origin only until the page is loaded again, and it does not notice when Undo brings the visitor's own drawing back: that one is then published as a remix of somebody else's. */
import { draw, line, press, reload, says, siteOf, studio, until, wait } from './kit.mjs'

async function published(page) {
  let sent = null
  const hear = (r) => { if (r.method() === 'POST' && r.url().endsWith('/api/art')) sent = JSON.parse(r.postData()) }
  page.on('request', hear)
  await press(page, 'Share')
  await until(page, () => !!document.querySelector('dialog[open] input'))
  await press(page, 'Publish to the gallery')
  await until(page, () => /hangs in the gallery/.test(document.querySelector('dialog[open]')?.textContent ?? ''), 30_000)
  page.off('request', hear)
  return sent?.remixOf ?? null
}

export default async (page) => {
  const site = siteOf(page), { id } = (await (await fetch(`${site}/api/art`)).json()).items[0]
  // a remix, a reload, one more stroke
  await studio(page, `${site}/?remix=${id}`)
  await wait(1500)
  await draw(page, line(100, 740, 900, 740))
  await wait(900)
  await reload(page)
  await draw(page, line(100, 770, 900, 770))
  const reloaded = await published(page)
  // an own drawing, somebody else's on top, Undo
  await page.evaluate(() => { localStorage.clear(); sessionStorage.clear() })
  await studio(page, `${site}/privacy`).catch(() => {})
  await studio(page, site)
  await draw(page, line(100, 200, 900, 600))
  await wait(900)
  await studio(page, `${site}/?remix=${id}`)
  await wait(1500)
  await page.click('[aria-label=Undo]')
  await draw(page, line(100, 600, 900, 200))
  const undone = await published(page)
  return says(reloaded !== id || undone !== null, `A remix, published after a reload, names ${reloaded === id ? 'its origin' : 'no origin'}. An own drawing that Undo brought back is published ${undone ? 'as a remix' : 'as an own drawing'}.`)
}
