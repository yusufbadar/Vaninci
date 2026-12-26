import type { ReactNode } from 'react'
import { Footer } from './Footer.tsx'
import { Header } from './Header.tsx'

const WORKS: [name: string, href: string, what: ReactNode][] = [
  ['Astryx', 'https://github.com/meta/astryx', 'Meta’s design system. The dialogs, fields and buttons come from it, in our colours.'],
  ['liquid-glass-react', 'https://github.com/rdev/liquid-glass-react', 'The glass that bends the painting under the controls.'],
  ['React', 'https://react.dev', 'Holds the pages together.'],
  ['Hono', 'https://hono.dev', 'Answers for the gallery.'],
  ['The Quick, Draw! Dataset', 'https://github.com/googlecreativelab/quickdraw-dataset', <>Doodles by millions of people, shared by Google under <a className="under" href="https://creativecommons.org/licenses/by/4.0/" rel="noreferrer">CC BY 4.0</a>. Changes were made: we worked out from thousands of them which traits belong to which thing.</>],
  ['Hallmark', 'https://github.com/nutlope/hallmark', 'The design rules every page here was checked against.'],
  ['Superpowers', 'https://github.com/obra/superpowers', 'The working method: understand first, then design, then build.'],
]

export function Credits() {
  return (
    <div className="page">
      <Header page="credits" />
      <main className="wrap prose">
        <h1 className="t-page">What it stands on.</h1>
        <p className="t-lead muted">The painting code is our own and makes no AI calls. These open projects carry the rest.</p>
        <dl className="credits">
          {WORKS.map(([name, href, what]) => (
            <div key={name}><dt className="t-head"><a className="under" href={href} rel="noreferrer">{name}</a></dt><dd className="t-body">{what}</dd></div>
          ))}
        </dl>
        <p className="t-body"><a className="under" href="/licences.txt">Read the full licences</a></p>
        <section>
          <h2 className="t-head">The five masters</h2>
          <p className="t-body">How Vaninci paints comes from a close look at their work, and it holds no copy of any of it. Every picture here starts from a doodle: a visitor’s, or one of ours.</p>
        </section>
      </main>
      <Footer />
    </div>
  )
}
