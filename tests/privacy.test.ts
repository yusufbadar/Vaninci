import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, expect, it, vi } from 'vitest'

afterEach(() => { vi.unstubAllEnvs(); vi.resetModules() })
/** The words of the page as a build with these settings has them. */
async function words(settings: Record<string, string> = {}) {
  vi.unstubAllEnvs(); vi.resetModules()
  for (const [name, value] of Object.entries(settings)) vi.stubEnv(name, value)
  const { Privacy } = await import('../src/app/Privacy.tsx')
  return /<main[^>]*>(.*)<\/main>/s.exec(renderToStaticMarkup(createElement(Privacy)))![1]!.replace(/<\/(p|h\d)>/g, '\n').replace(/<[^>]+>/g, '')
}

it('says nothing about Cloudflare when the site runs somewhere else', async () => {
  const page = await words()
  expect(page).not.toMatch(/cloudflare|written down/i)
  expect(page).toContain('for a short while, in its working memory only.')
  expect(page).toContain('Last changed on 24 December 2026.')
})

it('names Cloudflare when the site is built for it, and what is kept there for longer', async () => {
  const page = await words({ VITE_CLOUDFLARE: '1' })
  expect(page).toMatch(/run at Cloudflare.*sees your internet address.*its own privacy policy\./)
  expect(page).toMatch(/earlier states of the gallery for up to 30 days/)
  expect(page).toMatch(/When you publish or report, it is written down, and deleted again within a few hours\./)
  expect(page).not.toContain('working memory only')
  // Nothing else is different, and the contact address still has its place.
  const lines = (text: string) => text.split('\n'), plain = lines(await words()), more = lines(page).filter((l) => !plain.includes(l))
  expect(more).toHaveLength(4)
  for (const line of more) expect(line).not.toMatch(/[\u00b7\u2013\u2014]| - /)
  expect(await words({ VITE_CLOUDFLARE: '1', VITE_CONTACT: 'you@example.org' })).toContain('Write to you@example.org.')
})
