/**
 * The gallery's server takes the request and never answers, or breaks off in the middle of its answer. Publish waits for as
 * long as the browser does (five minutes in Chrome) without a word; an answer cut short puts the browser's own error in front
 * of the visitor.
 */
import { badLine, draw, line, press, says, siteOf, studio, text, until, wait } from './kit.mjs'

export default async (page) => {
  const bad = await badLine(siteOf(page)), found = []
  let broken = false
  try {
    for (const how of ['never', 'half']) {
      bad.rule = null
      await studio(page, bad.url)
      await draw(page, line(200, 200, 700, 600))
      await press(page, 'Share')
      await until(page, () => !!document.querySelector('dialog[open] input'))
      bad.rule = { match: /^\/api\/art$/, method: 'POST', how }
      await press(page, 'Publish to the gallery')
      await until(page, () => !!document.querySelector('.share__error').textContent, 20_000)
      const said = await text(page, '.share__error'), ours = /gallery did(n’t| not) answer/.test(said ?? '')
      broken ||= !ours
      found.push(`${how === 'never' ? 'No answer' : 'Half an answer'}: after 20 s at most the dialog says ${said ? `"${said}"` : 'nothing'}.`)
      await wait(200)
    }
  } finally { bad.close() }
  return says(broken, found.join(' '))
}
