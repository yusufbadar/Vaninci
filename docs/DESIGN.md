# Vaninci: design

**Intent.** Most people cannot draw. Vaninci lets them doodle on the left and see, at the same moment, the
painting a master would have made of it on the right. It should feel like luck running in your favour.
No account, no waiting, no AI calls. Then hang it where everyone can see it.

**Goals.** Beautiful output from terrible input. Response inside one frame. Usable in five seconds with no
instructions. Loads instantly. Public gallery without sign-up.
**Non-goals (v1).** Payments, accounts, comments, layers, photo import. "Marketplace" means a free public
exchange: look, love, remix, download.
**Anti-goals.** Anything that looks like an AI wrapper; a toy filter that only textures the doodle; clutter.

## Approaches considered

1. Image filter over the drawing (blur, oil-paint shader). Fast, but a bad drawing stays bad.
2. Neural style transfer in the browser. Megabytes of model, slow start, and exactly what was not wanted.
3. **Chosen: understand, compose, paint.** Clean the strokes, infer the subject with geometry, compose the
   scene the way the artist would, and lay tens of thousands of GPU brush strokes along computed fields.

## Pages

| Route | What it is |
|---|---|
| `/` | The studio. Always opens blank on both sides, ready to draw. |
| `/gallery` | Public wall. Newest or most loved, filter by artist, and "Yours" for whoever has published. Cards are painted live from stroke data. |
| `/a/:id` | One artwork: painting large, the doodle it came from, replay, love (and take it back), remix, picture, film, report. Under it the next paintings of the wall the visitor came from, so that no page is an end. |
| `/masters` | How the five hands work: one editorial page with live specimens and sourced facts. |
| `/privacy`, `/credits` | What is kept and what is not; whose work this stands on. |

## The way through the site

The menu names three places, the same on every page and each only once: Draw, Gallery, Masters. The bar holds a button only
in the studio (Share). Everywhere else the page itself has the one black button that says what to do there: "Draw your own",
"Remix". The Masters page offers "Draw with Picasso" beside every hand. A drawing stays on the paper on all these ways.
Manners have names that say what one gets ("Swirling sky", "Oil painting", "Water garden"), not where or how it was painted;
they are in `src/app/masters.ts` and in the painters, and `tests/masters.test.ts` keeps the two alike.

## Studio

Header 52 px: mark and wordmark, Draw, Gallery, Masters, one black pill (Share). Two equal boards, 5:4 (the
proportions of a size 30 canvas, which The Starry Night is painted on), left white paper, right the painting.
Left dock: pencil, pen, brush, marker, spray, eraser, fill, eyedropper, shapes (line, rectangle, ellipse,
triangle, star), size, colour, undo, redo, clear, mirror. Colours are the current artist's real pigments by name, plus
any colour. Over the painting, on Liquid Glass: the five artists and their modes. Below: what we think we see
("sun, house, tree"), each removable, and one slider from Faithful to Masterful (imagination 0 to 1).
Autosaves locally. Keyboard for everything. Phones stack painting over paper; there the five artists stand in a row of their
own between the two, all of them in sight and near the thumb, so that they do not cover a small painting. The large view
(`0`, or the arrows on the painting) gives the painting the whole width.

**Both sides start blank**, on every visit: white paper, white canvas, no example, nothing that moves. The first stroke
becomes paint at once and spreads from the pen. The paper says what will happen ("Draw something. Van Gogh will paint it."),
and the line below the painting how to begin ("Try a house, a cat or a boat."). The drawings of earlier visits wait under the blank sheet: "Bring back your
last drawing" stands on the paper as long as it is blank, and Undo does the same. The way to the gallery and back is one
visit, and so are the reloads that the site makes itself (`src/app/reload.ts`); there the paper stays as it was.

A guess that was removed stays removed: it is part of the drawing (`not` in `types.ts`), so it travels in links, files and
the gallery. Nothing a visitor drew is ever lost without a word: a guest's drawing (link, remix) lies on top of their own,
one Undo away, and every failure says what happened, that the drawing is safe, and what helps (`Trouble` in `protocol.ts`).

## Brand

Black and white; the paintings bring all the colour. The mark is a V of two strokes: a thin line going down
(what you draw), a full brush stroke coming up (what you get). System type (SF on Apple devices).
Components from Meta's Astryx, themed; Liquid Glass from liquid-glass-react only where it floats over art.

Light for everybody, whatever the device says; dark for those who choose it under Settings, which stands in the bar (on
phones narrower than 360 px in the small print). The dark look is graphite: grays, one red for errors, one blue for the
focus, no gold. The glass on the painting is smoked there and lets hardly any of the painting's colour through. The
choice is kept in the browser as `vaninci:look`; the few lines in `index.html` put it on before the first frame, and the
content policy knows them by fingerprint (`server/http.ts`, checked by `tests/look.test.ts`). Our own sketches are plain
pencil, so that every colour on the page is the painter's.

## Sharing without accounts

A drawing is a few kilobytes of strokes, so the painting travels as data and is repainted by whoever opens it.
- **Private link:** the whole drawing sits in the URL fragment (`/#d=<artist>.<mode>.<imagination>.<data>`). Nothing is stored.
- **Publish:** title and optional name. The server keeps strokes, never pictures for the wall. The publisher's
  browser keeps a delete key.

### API (JSON; `data` is the packed drawing, base64url)

```
GET    /api/art?sort=new|loved&artist=&cursor=&limit=24  -> { items: Art[], next: string | null }
GET    /api/art/:id                                      -> Art
POST   /api/art  { title, by, artist, mode, imagination, data, key, remixOf?, preview? }  -> { id, key }
                 `key` is made by the browser. The same key with the same drawing within an hour answers with the same id,
                 so that a painting whose answer got lost does not hang twice; with another drawing, or later, the answer
                 is 409.
                 Once the database has reached MAX_MB (2000 unless set) the answer is 507, and everything else goes on.
POST   /api/art/:id/love     -> { loves }          once per visitor
DELETE /api/art/:id/love     -> { loves }          takes it back
POST   /api/art/:id/report   { reason } -> { ok }  hidden automatically after repeated reports
DELETE /api/art/:id   header x-key                 the publisher's own key
GET    /a/:id                                      the page, with social tags filled in
GET    /og/:id.jpg                                 preview for link cards only
GET    /api/health                                 { ok: true } while the gallery can be read
       /api/admin/...   header x-key               the review desk; see the README
Art = { id, title, by, artist, mode, imagination, data, loves, remixOf, at }
```

## Quality bar

First load under 150 kB of compressed JS and CSS before the painter's chunk. Largest paint under 1 s on a cold cable
connection. Pointer to ink under one frame. Painting responds in the same or next frame. WCAG AA contrast,
full keyboard use, reduced motion and reduced transparency honoured. Works in Chrome, Safari, Firefox, Edge, iOS and Android.
