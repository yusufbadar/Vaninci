import { Footer } from './Footer.tsx'
import { Header } from './Header.tsx'
import { Link } from './Link.tsx'

/** An empty sheet where a painting would hang: whoever took a wrong turn can start here. */
export const Sheet = () => <Link className="quiet-page__sheet t-body" href="/">Draw something.</Link>

export function Lost() {
  return (
    <div className="page">
      <Header page="lost" />
      <main className="wrap quiet-page">
        <h1 className="t-page">Nothing hangs here.</h1>
        <p className="t-lead">The address may be mistyped, or the painting was taken down.</p>
        <p><Link className="pill pill--line pill--lg" href="/gallery">See the gallery</Link></p>
        <Sheet />
      </main>
      <Footer />
    </div>
  )
}
