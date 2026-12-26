/** Used only while building (tools/prerender.mjs): the first view of every page as plain HTML. */
import { StrictMode } from 'react'
import { renderToString } from 'react-dom/server'
import { App } from './app/App.tsx'
import { FRAME, load } from './app/pages.ts'
import { match, renderAt } from './app/router.ts'
import { Shield } from './app/Shield.tsx'

/** The colours of the browser's own frame round this page: light, dark. */
export const frame = (path: string) => FRAME(match(path).page)
export async function page(path: string): Promise<string> {
  const Page = await load(match(path).page)
  renderAt(path)
  try { return renderToString(<StrictMode><Shield><App first={Page} /></Shield></StrictMode>) } finally { renderAt(null) }
}
