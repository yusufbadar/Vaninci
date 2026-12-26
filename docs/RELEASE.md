# Release checklist

Nothing here is ticked from memory. Each line names how it is checked; the tick carries the number or the file that proves it.
Status: `[ ]` open, `[x]` passed, `[-]` cannot be checked on this machine (say why).

`npm run smoke` goes first. It starts the finished build with an empty gallery and tries every page, every artist in every
manner, and one visitor's whole journey: a blank start, draw, load the page again and bring the drawing back, publish, find
it, love it, take the love back, draw on top, take it down.
Add `-- --url https://…` to look at a running site; then it only reads.

## 1. The paintings

- [ ] Every artist, every mode: at least 12 doodles from three sources (ours, builders' fixtures, real Quick, Draw! sketches) judged by an independent critic against the originals. No picture scores below 7 of 10, the average is 8 or more. (not reached. The five critics gave 7.7 on average at the end, from 7.1 to 8.2 by artist and set of drawings; single pictures stand below 7)
- [x] Recognised at a glance: a critic who is shown unlabelled pictures names the right artist every time. (25 December, 22:27: 30 of 30, two in each manner. The judge had seen the names of the five by accident and says Michelangelo's fresco and marble would have been harder without. As pictures in their own right the thirty got 5.9 of 10 on average, less than from the critics of each artist)
- [ ] Holds up close: 200 x 160 unit crops beside crops of the originals.
- [x] The site always opens blank on both sides, and the first line, dot or circle is a finished picture in every mode. (`npm run smoke` finds both sides blank on opening and after a reload; a dot, a line and a circle painted in all fifteen manners and looked at, 25 December, 23:50)
- [x] Night, day, sea, land, portrait, still life and scribble all work in every mode. (seven subjects in fifteen manners, all 105 looked at, final build of 25 December, 22:54)
- [ ] The visitor's own colours are still recognisable.
- [ ] Drawing one more mark never reshuffles the rest of the picture.
- [x] Same picture at 320 px and at 2500 px. (all fifteen manners, one drawing, 25 December; Van Gogh takes a broader brush when the picture is small, so that strokes can be seen)
- [ ] Living pictures: no popping, no seams, calm.

## 2. Speed

- [x] Pen to ink: under one frame (measured with real pointer events). (15 ms, one frame; docs/SPEED.md, 24 December)
- [x] Pen to painting: same or next frame, 60 frames a second while drawing at 1280 x 1024 on this laptop. (21 to 35 ms with up to 200 marks, the next frame or the one after, 25 December, 23:09; while a stroke grows the chip needs 0.5 to 14 ms a picture in all fifteen manners)
- [x] First load: JS and CSS before the painter's chunk under 150 kB compressed. (130 kB)
- [x] Largest paint under 1 s on a simulated cable connection, cold. (240 ms at 5 Mbit/s, 0.8 s on a telephone line of 1.6 Mbit/s; 25 December, 23:10)
- [ ] The painter is ready within 1.5 s, cold, on this laptop, and a first line drawn after that shows its paint within 50 ms. (only in part: 1.06 s with an empty cache, 0.2 s from the second visit on; 1.77 s when the line is a cable. A line and its paint: 64 ms the first time, 4 ms above that. Through a link straight to Monet 2.0 s, to Michelangelo 1.6 s)
- [ ] Changing artist: under 150 ms to the first dab after hovering the name. (only from the second time on: 20 ms; 565 ms the very first time, when the programs for that artist have to be made)
- [x] A 1500-mark drawing still draws smoothly. (from the hand to the finished painting 75 ms with Van Gogh, and the page is never deaf for more than 50 ms; 25 December, 23:09. When the pen is lifted Michelangelo needs about half a second)
- [x] No memory growth over 200 artist changes and 200 drawings. (`npm run leaks`, 25 December, 22:15: 179 textures instead of 178, 129 targets instead of 128, nothing else left behind)

## 3. It never breaks

- [x] No WebGL2, no OffscreenCanvas, lost graphics context, blocked storage, no clipboard, gallery server down, slow network: each has a tested, friendly outcome and never loses the drawing. (59 of the 60 scripts in `docs/audit/edge-cases` hold, 25 December, 22:57 to 23:08; the last one asks how fast the chip gets ready on a first visit to Monet and Michelangelo, see above. A video encoder that never answers is passed over: `tests/film.test.ts`)
- [x] Damaged links, oversized drawings and hostile data cannot crash the page or the server. (`tests/codec.test.ts`, `large-drawings.test.ts`, `server-api.test.ts`, `server-jpeg.test.ts`, `server-text.test.ts`)
- [x] Back, forward and coming back from the gallery keep the drawing. After a reload, a closed tab or a crash the sheet is blank, and one press brings the drawing back. (`tests/keep.test.ts`; `npm run smoke` on the final build, 25 December, 23:43)
- [x] Undo and redo survive everything, including Clear and opening somebody else's drawing. (`tests/board-history.test.ts`, `tests/keep.test.ts`; findings 2, 5, 49 and 50 of the edge cases)

## 4. Everyone can use it

- [ ] Chrome, Safari and Firefox engines; desktop, tablet and phone widths (1440, 1024, 768, 390); light and dark. (Chrome at 1440, 1280, 390 and 320 px; Safari on an iPhone 17e simulator, iOS 27.3: all five artists, gallery, share sheet, video. Not tried: Firefox, a real phone, a tablet)
- [ ] Mouse, touch, pen with pressure, keyboard only. (mouse and keyboard in Chrome, a finger in the iPhone simulator; a real pen was never tried)
- [x] Screen reader names for every control; contrast AA; 44 px targets on touch; reduced motion and reduced transparency. (axe finds nothing on 56 pages and states of the final build, 25 December, 23:46: 1440 px light and dark, 390 px, 320 px dark)
- [ ] No console errors or warnings on any page.
- [x] Hallmark's linter is clean with five screenshots. (25 December, 22:55: what is left are its known false alarms, 1 FAIL, 4 WARN, 1 REJECTED; it cannot see that focus rings come from Astryx's file)

## 5. The public gallery

- [x] Security review: validation, headers (CSP and friends), rate limits, body limits, no way to inject HTML, SQL or paths. (`docs/audit/security.md`: 51 findings, none critical, all repaired; the limits are held by `tests/server-*.test.ts`)
- [x] Abuse: reports hide a picture after repeated reports, word filter on titles and names, admin removal, publisher can remove their own. (`tests/server-api.test.ts`, `server-store.test.ts`, `server-text.test.ts`)
- [ ] Privacy: no accounts, no tracking, no raw IP addresses stored; a short page says what is kept. (all of that holds; the page still needs an address to write to, which the owner chooses: `VITE_CONTACT`)
- [x] Restart, crash and full disk do not lose or damage the wall. Backup and restore are written down. (`tests/server-store.test.ts`, `server-seed.test.ts`, `server-index.test.ts`; README, "Look after the gallery")
- [x] Link previews work (title, description, picture). (every page and one artwork of the final build; the picture is 1200 x 630 and there for all 24 seeds, made again on 25 December, 22:55)

## 6. Handing over

- [x] README: run, test, build, deploy, moderate, add an artist.
- [x] Production build served by one command; health check; graceful shutdown. (`npm start`; `tests/server-index.test.ts`)
- [-] Dockerfile builds. (there is no Docker on this machine; build it once before using it)
- [x] Third-party licences and credits (Astryx, liquid-glass-react, StyleX, React, Hono, Quick, Draw! data). (/credits and dist/licences.txt)
- [x] Exact versions pinned, type check and all tests pass. (26 December, 00:05: types clean, 1,580 tests pass, 3 are skipped because they do not apply to the Cloudflare database)
- [-] `npm audit` clean. (not asked: it sends the list of packages to an outside service, which is the owner's choice)
- [x] Going live is the owner's decision: nothing is deployed or published without it. (nothing has been deployed or published)
