import { Footer } from './Footer.tsx'
import { Header } from './Header.tsx'

/** Set VITE_CONTACT when building, and the page says where to write. */
const CONTACT: string = import.meta.env.VITE_CONTACT ?? ''
/** `npm run build:cloudflare` sets this. Something is different there, and the page has to say so. */
const AT_CLOUDFLARE = !!import.meta.env.VITE_CLOUDFLARE

/** What it says has to stay true: src/studio/store.ts, src/gallery/api.ts, server/wall.ts and server/limits.ts are what it describes. */
export function Privacy() {
  return (
    <div className="page">
      <Header page="privacy" />
      <main className="wrap prose">
        <h1 className="t-page">Yours until you publish it.</h1>
        <p className="t-lead muted">No account, no adverts, no trackers. This is everything Vaninci keeps.</p>
        <section>
          <h2 className="t-head">While you draw</h2>
          <p className="t-body">The painting is made on your own device. Your last few drawings are saved in this browser, so that you can bring them back the next time. None of it is sent to us.</p>
          <p className="t-body">This browser also remembers your settings, where you were on each page, your name if you gave one, what you loved and the keys to the paintings you published. Clear its data and you can no longer take them down yourself. It keeps the program as well, so that the studio opens without a connection.</p>
        </section>
        <section>
          <h2 className="t-head">When you copy a private link</h2>
          <p className="t-body">The whole drawing is packed into the link itself, after the # sign. Browsers keep that part to themselves, so we never see it. Anyone you give the link to can open the drawing.</p>
        </section>
        <section>
          <h2 className="t-head">When you publish</h2>
          <p className="t-body">The gallery keeps the drawing, its title, your name if you typed one, the date, the artist and manner, which painting it was remixed from, how many loves it has, a scrambled copy of the key that lets you take it down, and a small picture of the painting for link previews. Everyone can see them, remix them and download the painting. You can take yours down at any time from the browser you published it with, and then it is deleted. A browser that has already loaded the small picture may keep it for up to an hour, and chats or social sites that showed a link may keep their own copy.</p>
        </section>
        <section>
          <h2 className="t-head">When you publish, love or report</h2>
          <p className="t-body">Your browser gets one cookie. It holds a random number, so that a person counts once, and it lasts a year. With a love or a report we keep that number and your internet address, both scrambled with a secret key, and with a report also the reason. The address is deleted after 30 days. Take a love back and both are gone at once. A painting that three people report is hidden, unless we have checked it before.</p>
          {AT_CLOUDFLARE
            ? <p className="t-body">So that nobody can flood the gallery, the server also remembers a scrambled form of every visitor’s address for a short while. When you only look or love, it stays in the working memory. When you publish or report, it is written down, and deleted again within a few hours.</p>
            : <p className="t-body">So that nobody can flood the gallery, the server also remembers a scrambled form of every visitor’s address for a short while, in its working memory only.</p>}
        </section>
        {AT_CLOUDFLARE && (
          <section>
            <h2 className="t-head">Where the site runs</h2>
            <p className="t-body">The site and its gallery run at Cloudflare, a company that sends them to you on our behalf. For that it sees your internet address, and it handles it under its own privacy policy. For repairs, Cloudflare can bring back earlier states of the gallery for up to 30 days, so what we delete may be kept there for that much longer.</p>
          </section>
        )}
        <section>
          <h2 className="t-head">What you will not find here</h2>
          <p className="t-body">Adverts, analytics, and scripts or fonts from other companies. Nothing here follows you anywhere.</p>
        </section>
        {CONTACT && (
          <section>
            <h2 className="t-head">Questions</h2>
            <p className="t-body">Write to <a className="under" href={`mailto:${CONTACT}`}>{CONTACT}</a>.</p>
          </section>
        )}
        <p className="t-caption muted">{AT_CLOUDFLARE ? 'Last changed on 25 December 2026.' : 'Last changed on 24 December 2026.'}</p>
      </main>
      <Footer />
    </div>
  )
}
