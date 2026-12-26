/**
 * Colour the paper in with quick strokes to and fro, the way a child fills a sky. After about 45 strokes the drawing is
 * longer than the 500,000 units codec.ts agrees to read back. Nobody says so, and the next visit throws the drawing away.
 */
import { count, draw, kept, reload, says, studio, wait } from './kit.mjs'

export default async (page) => {
  await studio(page)
  for (let s = 0; s < 45; s++) await draw(page, Array.from({ length: 14 }, (_, i) => [i % 2 ? 980 : 20, 20 + ((s * 17 + i * 3) % 760)]))
  await wait(1200)
  const before = await kept(page)
  await reload(page)
  const after = await kept(page)
  return says(!Array.isArray(after), `45 strokes drawn. Kept before the reload: ${count(before)}. After it: ${count(after)}.`)
}
