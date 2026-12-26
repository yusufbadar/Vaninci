/**
 * The built pages with their title, link card and data filled in, so that a shared link looks right everywhere
 * and a page opens without asking for anything more. All this needs from a page is a </head>: title, description,
 * canonical and card tags that are already there are replaced.
 */
import type { PageName } from './files.ts'
import { ARTISTS } from './rules.ts'
import type { Art } from './wall.ts'

export interface Card { title: string; about: string }
export interface Picture { url: string; width: number; height: number; alt: string }

const escape = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)
const unescape = (s: string) => s.replace(/&(amp|lt|gt|quot|#39);/g, (_, n: string) => ({ amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'" })[n]!)
/** JSON that cannot close its script tag, open a comment or break a line. */
const inScript = (json: string) => json.replace(/[<>&\u2028\u2029]/g, (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}`)

/** Tags in the head, attributes and all; then the ones among them that we write ourselves. */
const TAG = /\s*<(?:title>[^<]*<\/title|(?:meta|link)\s(?:[^>"]|"[^"]*")*)>/gi
const OURS = /<title>|\s(?:name|property)="(?:description|og:|twitter:)|\srel="canonical"/i

/** What index.html says about itself: the words for the studio. */
const ownCard = (html: string): Card => ({
  title: unescape(/<title>([^<]*)<\/title>/i.exec(html)?.[1]?.trim() ?? 'Vaninci'),
  about: unescape(/<meta\s+name="description"\s+content="([^"]*)"/i.exec(html)?.[1] ?? ''),
})
export const GALLERY: Card = { title: 'The gallery', about: 'Doodles painted in the manner of five masters. Look, love, remix and download. Free, no account.' }
const MASTERS: Card = { title: 'The five masters', about: 'How Van Gogh, Leonardo, Picasso, Monet and Michelangelo painted, and how your doodle is painted in the manner of each.' }
const PRIVACY: Card = { title: 'Privacy', about: 'No account, no adverts, no trackers. What Vaninci keeps, and what never leaves your browser.' }
const CREDITS: Card = { title: 'Credits', about: 'The open work Vaninci is built on, and the licences it comes with.' }
export const LOST: Card = { title: 'Nothing hangs here', about: 'The address may be mistyped, or the painting was taken down.' }

/** Pages whose words never change. Those of the studio stand in index.html itself. */
export const STILL = new Map<string, { page: PageName; card: Card | null }>([
  ['/', { page: 'index', card: null }], ['/masters', { page: 'masters', card: MASTERS }], ['/privacy', { page: 'privacy', card: PRIVACY }], ['/credits', { page: 'credits', card: CREDITS }],
])

export const artCard = ({ title, by, artist }: Art): Card => ({
  title: title + (by && ` by ${by}`),
  about: `A doodle${by && ` by ${by}`}, painted in the manner of ${ARTISTS[artist]}. See it come alive, love it, or remix it into a painting of your own.`,
})
export const artPicture = ({ id, title }: Art, size: { width: number; height: number }, origin: string): Picture => ({ url: `${origin}/og/${id}.jpg`, ...size, alt: `A doodle beside the painting made from it: "${title}"` })
/** For every page without a picture of its own. The file comes with the site. */
export const HOUSE_PICTURE = '/card.jpg'
export const housePicture = (origin: string): Picture => ({ url: origin + HOUSE_PICTURE, width: 1200, height: 630, alt: 'A doodle of a village at night beside the same scene painted in the manner of Van Gogh' })

export interface Fill {
  /** null keeps the words index.html came with */
  card: Card | null
  picture: Picture | null
  /** the address without its query, or null for a page that is not there */
  url: string | null
  /** what the API would have answered */
  boot?: string
  kind?: 'website' | 'article'
}

export function fillPage(html: string, { card, picture, url, boot, kind = 'website' }: Fill): string {
  const { title, about } = card ?? ownCard(html)
  const meta = (name: string, content: string | number) => `<meta ${name.startsWith('og:') ? 'property' : 'name'}="${name}" content="${escape(String(content))}" />`
  const tags = [
    `<title>${escape(card ? `${title} | Vaninci` : title)}</title>`, meta('description', about),
    ...(url ? [`<link rel="canonical" href="${escape(url)}" />`, meta('og:url', url)] : []),
    meta('og:site_name', 'Vaninci'), meta('og:type', kind), meta('og:title', title), meta('og:description', about),
    ...(picture ? [meta('og:image', picture.url), meta('og:image:type', 'image/jpeg'), meta('og:image:width', picture.width), meta('og:image:height', picture.height), meta('og:image:alt', picture.alt)] : []),
    meta('twitter:card', picture ? 'summary_large_image' : 'summary'), meta('twitter:title', title), meta('twitter:description', about), ...(picture ? [meta('twitter:image', picture.url)] : []),
  ].join('\n    ')
  const data = boot ? `<script type="application/json" id="boot">${inScript(boot)}</script>` : ''
  // Joined, never put in with replace(): a title may hold "$&". Only the head is touched: icons in the body have titles too.
  const at = Math.max(html.search(/<\/head>/i), 0), head = html.slice(0, at).replace(TAG, (tag) => (OURS.test(tag) ? '' : tag)), rest = html.slice(at)
  // The data goes to the very end, so that on a slow line the page shows before it.
  const end = Math.max(rest.toLowerCase().lastIndexOf('</body>'), 0)
  return `${head}\n    ${tags}\n  ${rest.slice(0, end)}${data}${rest.slice(end)}`
}
