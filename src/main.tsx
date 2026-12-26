import '@astryxdesign/core/reset.css'
import './styles/tokens.css'
import './styles/base.css'
import { StrictMode } from 'react'
import { createRoot, hydrateRoot } from 'react-dom/client'
import { App } from './app/App.tsx'
import { setHydrating } from './app/boot.ts'
import { keepStudio } from './app/offline.ts'
import { anew, load } from './app/pages.ts'
import { match } from './app/router.ts'
import { Shield } from './app/Shield.tsx'

const root = document.getElementById('root')!
/** The line that says "hasn't started yet" */
const awake = () => document.getElementById('asleep')?.remove()
// The page's own code first, so that what the server sent never disappears for a moment.
void load(match(location.pathname).page).then((Page) => {
  awake()
  const app = <StrictMode><Shield><App first={Page} /></Shield></StrictMode>
  // a server that lacks a page of its own for this address may have sent another one's
  if (root.dataset.page === match(location.pathname).page) { setHydrating(true); hydrateRoot(root, app) } else { root.textContent = ''; createRoot(root).render(app) }
  keepStudio()
}, () => {
  if (anew()) return
  awake()
  root.textContent = ''
  createRoot(root).render(<Shield><Broken /></Shield>)
})

function Broken(): never { throw new Error('The page’s own code did not arrive.') }
