# Edge cases: every way we found to break Vaninci

24 December 2026. Three testers and one lead tried it as visitors, on odd devices and with bad luck.

- **Tested:** the built copies of 16:42 (findings 1 to 47), of 19:50 and 21:17 (48 to 55) and of 21:53 (56 and 57), in Chrome 159 without a window, on one busy laptop. Parts of it also in WebKit, the engine of Safari. **Not tested:** Firefox, Safari itself, real phones, tablets and pens.
- **57 findings:** in 11 a drawing is lost, in 26 something breaks, in 20 something looks wrong. The project moved on while we tested, so we ran the scripts on later copies as well. The last column of the table says what the last one of them answered, with the time of the copy.
- **Repaired: 56. Still open: 1,** see the next part.
- **25 December:** the studio opens blank now, on both sides, and offers the last drawing. The scripts do what a visitor does: they press "Bring back your last drawing" after a reload. All 60 scripts ran against the build of that day (13:54) and 59 hold. What is left is `first-visit.mjs`, which asks how fast a chip gets ready that has never seen the painter.
- **Line numbers** belong to the copy in which a problem was found.
- **Every finding has a script** in [edge-cases/](edge-cases/). It answers `BROKEN` while the problem is there and `HOLDS` once it is gone.

One script, or all of them (about 25 minutes), against a server with a folder of its own:

```bash
DATA_DIR=/tmp/edge/data PORT=4361 node server/index.ts
```

```bash
node tools/look.mjs --url http://127.0.0.1:4361/ --do docs/audit/edge-cases/too-much-ink.mjs --out /tmp/edge/shot
```

```bash
node docs/audit/edge-cases/all.mjs http://127.0.0.1:4361/
```

On a very busy computer the site can be slower than a script is patient, and a script says `BROKEN` although nothing is wrong. We saw that several times. Run such a script once more by itself.

## Still open

| | What a visitor notices | Who | Script |
|---|---|---|---|
| 34 | On the very first visit the painter needs a second or more until it is ready. The canvas is white then, as it is anyway; whoever draws at once sees their ink, and the paint follows. | Everybody, once | `first-visit.mjs` |

**Repaired since the source of 24 December, 22:24:** 56 (two houses are two houses), 57 (a line says that the painter is on the way), 55 (the menus open in their place) and 28 (with 1,490 strokes on the sheet one look takes about 20 ms; it was 139). A few small things are open, see "Small things".

## All findings

| | Finding | How bad | Later copy |
|---|---|---|---|
| 48 | In Safari the painting does not follow the drawing | Something breaks | repaired, 21:56 |
| 49 | An older tab throws away what the newer one drew | A drawing is lost | repaired, 21:56 |
| 50 | Undo and Redo over a friend's drawing, and your own is gone | A drawing is lost | repaired, 21:56 |
| 51 | Two tabs in turns push an older drawing off the pile | A drawing is lost | repaired, 21:56 |
| 52 | After a tap with two fingers the pipette holds on to the paper | Something breaks | repaired, 21:09 |
| 53 | A second painting takes the place of the first on the wall | Something breaks | repaired, 21:09 |
| 54 | An artist picked in the large view is forgotten | Something looks wrong | repaired, 21:09 |
| 55 | A menu opened early lies at the edge of the window, and a choice in it is lost | Something looks wrong | **still there**, 21:17 (holds with the repair described there) |
| 56 | Houses and people on a short piece of ground become a bridge | Something looks wrong | **still there**, 21:53 (holds with the repair described there) |
| 57 | A new artist comes late, and nothing says so | Something looks wrong | **still there**, 21:53 (holds with the repair described there) |
| 1 | The board takes more than it can read back | A drawing is lost | repaired, 19:50 |
| 2 | Somebody else's drawing takes the place of yours | A drawing is lost | repaired, 19:50 |
| 3 | Two tabs overwrite each other | A drawing is lost | repaired, 19:50 |
| 4 | Nothing is saved while the hand is busy | A drawing is lost | repaired, 19:50 |
| 5 | Remix on a slow line, and a stroke while waiting | A drawing is lost | repaired, 19:50 |
| 6 | The browser keeps nothing, and nobody says so | A drawing is lost | repaired, 19:50 |
| 7 | One endless stroke breaks the board | A drawing is lost | repaired, 19:50 |
| 8 | A drawing this version cannot read is thrown away | A drawing is lost | repaired, 19:50 |
| 9 | The graphics process of the browser ends, and the paper stays black or white | Something breaks | repaired, 19:50 |
| 10 | When the painter does not start, publishing waits for ever | Something breaks | repaired, 19:50 |
| 11 | One press on Publish, and the painting hangs up to seven times | Something breaks | repaired, 19:50 |
| 12 | Close the dialog while it is sending, and the painting hangs without a word | Something breaks | repaired, 19:50 |
| 13 | The gallery does not answer, and the visitor waits for minutes | Something breaks | repaired, 19:25 |
| 14 | If the share dialog does not arrive, the whole studio disappears | Something breaks | repaired, 19:25 |
| 15 | One wrong word in the browser's memory closes pages for good | Something breaks | repaired, 19:50 |
| 16 | After Space the pen is dead | Something breaks | repaired, 19:12 |
| 17 | With the hand on the glass, the pen draws nothing | Something breaks | repaired, 19:12 |
| 18 | An artist who does not arrive, and nobody says so | Something breaks | repaired, 19:50 |
| 19 | Without WebGL 2, the studio is silent for whoever comes through the gallery | Something breaks | repaired, 19:50 |
| 20 | A single hiccup of the graphics chip, and the apology stays | Something breaks | repaired, 19:50 |
| 21 | When the browser cannot make the pencil's grain, strokes are lost | Something breaks | repaired, 19:12 |
| 22 | Graphics lost for good: the painting freezes without a word | Something breaks | repaired, 19:50 |
| 23 | A link that does not open says nothing | Something breaks | repaired, 19:25 |
| 24 | A remix that arrives while the pen is down is thrown away | Something breaks | repaired, 19:25 |
| 25 | Tired of waiting for one remix, the visitor picks another, and gets the first | Something breaks | repaired, 19:50 |
| 26 | No permission to copy, no link | Something breaks | repaired, 19:25 |
| 27 | A love is counted, and the page says it failed | Something breaks | repaired, 19:25 |
| 28 | A full sheet makes the painter stumble | Something breaks | **still there**, 19:50 (on a busy computer 3.9 pictures a second with 1,490 strokes, instead of 0.4; to be measured again on a quiet one) |
| 29 | Undo by keyboard works on Latin keyboards only | Something breaks | repaired, 19:25 |
| 30 | A filter that fails shows the wrong paintings under the right name | Something breaks | repaired, 19:25 |
| 31 | "Show more" does nothing, and nobody says why | Something breaks | repaired, 19:25 |
| 32 | A small phone on its side leaves a paper of 70 by 56 pixels | Something looks wrong | repaired, 19:25 |
| 33 | In a zoomed browser the paper disappears | Something looks wrong | repaired, 19:25 |
| 34 | The very first visit waits for the graphics chip, and nothing says so | Something looks wrong | **still there**, 19:50 (on a busy computer 2 to 11 s; to be measured again on a quiet one) |
| 35 | "Not that" is forgotten at once | Something looks wrong | repaired, 19:50 |
| 36 | "Not that" blinds the painter to the next drawing | Something looks wrong | repaired, 19:50 |
| 37 | Back from a painting, the wall has lost the place | Something looks wrong | repaired, 19:25 |
| 38 | A painting that was taken down still hangs on the wall | Something looks wrong | repaired, 19:25 |
| 39 | A remix forgets where it comes from, and an own drawing gets a stranger's name | Something looks wrong | repaired, 19:50 |
| 40 | After turning a phone, the pictures in the gallery are soft | Something looks wrong | repaired, 19:25 |
| 41 | Two fingers on the paper pour paint | Something looks wrong | repaired, 19:12 |
| 42 | A full sheet gives advice that cannot be followed | Something looks wrong | repaired, 19:12 |
| 43 | The keyboard draws on somebody else's painting | Something looks wrong | repaired, 19:25 |
| 44 | Quick clicks leave errors in the console | Something looks wrong | repaired, 19:25 |
| 45 | Without OffscreenCanvas half of the site works | Something looks wrong | repaired, 19:50 |
| 46 | A long name makes the page wider than the phone | Something looks wrong | repaired, 19:50 |
| 47 | Without a connection, the version before the last update opens | Something looks wrong | repaired, 19:50 |

## Found in the last round

On the builds of 19:50, 21:17 and 21:53. The worst first, but the last two were found last. The numbers go on from the first round, so that 1 to 47 stay what they were.

### 48. In Safari the painting does not follow the drawing

- **How bad:** something breaks, and it is the heart of the site, for every visitor with Safari. Every browser on an iPhone or iPad has the same engine.
- **Steps:** open the studio in Safari and draw, or pick another artist. Or open a painting of the gallery and press "Watch it being made".
- **Happened:** in the studio the first painting comes, the night that the site draws for itself. Then it stays, whatever is drawn or picked, and no message says why. On an artwork's page the painting comes, but "Watch it being made" moves the small sheet only. "Make a video" says "The video could not be made. Try again.", every time. The wall and Download are not touched by this: those pictures are made in another way.
- **How we saw it:** in WebKit, Safari's engine, on macOS 27.2, at every visit, in the copies of 19:50 and of 16:42; the script says the same of the build of 21:17. Safari itself and a phone we could not try. The first edition of this report said that strokes are painted in WebKit. That was wrong: we had read the mark that says "a painting is there" and not looked at the picture.
- **Should:** paint as in Chrome.
- **Cause:** the bundler puts what the artists have in common into the first file of the painter's thread, so `monet-….js` and the others import from `worker-….js`. WebKit does not know a worker's first file under its address, so it loads and runs it a second time for them. `src/engine/worker.ts:5-6` makes a second `Session` and sets `onmessage` again. From there on every message goes to a painter without a canvas.
- **Smallest fix:** a first file that only sends for the painter, so that nothing ever asks it for anything. `src/engine/worker.ts`:

  ```ts
  const early: MessageEvent<ToEngine>[] = []
  scope.onmessage = (e) => { early.push(e) }
  import('./session.ts').then(({ Session }) => {
    const session = new Session((m, transfer) => scope.postMessage(m, transfer ?? []))
    scope.onmessage = (e) => session.handle(e.data)
    for (const e of early) session.handle(e.data)
  }).catch((e) => setTimeout(() => { throw e })) // the page hears of it as an error of the thread
  ```

  `tools/prerender.mjs` looks for the first artist's file inside `worker-….js`. It has to look inside `session-….js` then, and name that file for `modulepreload` too.
- **Tried:** we built the source of 19:50 with this change. In WebKit the painting follows every stroke, Picasso, Monet and Van Gogh come within 0.1 to 1.1 s, "Watch it being made" plays, and the video comes out (5.9 s, 177 pictures). In Chrome this script holds then, and so do five others about the painter, and when the painter's own file breaks off once, the studio says "The painter didn't arrive" and "Try again" brings it.
- **Now:** the project has this repair since 21:49, and its build stops if anything asks the first file again. In the build of 21:53 the painting follows in WebKit too; we looked at the pictures.
- **Script:** `safari-painter-stops-listening.mjs` shows it in Chrome, which does the same when the painter is started under a second address.

### 49. An older tab throws away what the newer one drew

- **How bad:** a drawing is lost, but seldom
- **Where:** new after 19:50: the build of 21:17 had repaired the next two, and had this one instead.
- **Steps:** draw something. Open the studio in a second tab, draw on, and close that tab. Press Undo and Redo in the first one, or Clear and Undo.
- **Happened:** the strokes from the second tab are gone. A new visit does not find them, not even with Undo.
- **Should:** both states are kept, as two drawings.
- **Cause:** `src/studio/keep.ts:113-133`, `write()`. Every drawing has a name now, and of each name only the latest state waits on the pile. The same drawing has the same name in both tabs. Line 118 makes two of them, but only while the other tab's state lies in `mine`. After Undo it lies on the pile, and there it passes for an older state and is thrown out.
- **Smallest fix:** remember what this tab last read or wrote under each name. Anything else under that name was drawn elsewhere.

  ```ts
  private readonly known = new Map<string, string>()
  // open(), in `see`, beside this.names.set(...)
  this.known.set(s!.id, s!.text)
  // write(), instead of line 118
  if ([there, ...pile].some((s) => s && s.id === id && s.text !== text && s.text !== this.known.get(id))) { this.on = id = newName(); if (d.marks[0]) this.names.set(d.marks[0], id) }
  // write(), where `last` goes on the pile, instead of `s.id !== last.id`
  (s.id !== last.id || s.text !== this.known.get(s.id))
  // write(), at the end
  if (text) this.known.set(id, text)
  ```
- **Tried:** 400 invented visitors with up to three tabs did 22 things each at random, on the functions of `keep.ts` without a browser. As it is, 18 lose a drawing. With the change nobody does. With 45 things each it was 13 of 80, and with the change 3, who had more drawings than there are places. The 29 tests of `keep.ts` pass with it. In a build with this change and the one of finding 48, 15 scripts of this folder hold, and the types and the project's tests are fine.
- **Now:** the project has this repair since 21:50, and the build of 21:53 holds.
- **Script:** `undo-in-an-older-tab.mjs`

### 50. Undo and Redo over a friend's drawing, and your own is gone

- **How bad:** a drawing is lost
- **Steps:** have a drawing of your own on the paper. Open a friend's private link, or remix something from the gallery: it lies over yours. Press Undo to look at your own, Redo to come back, and draw one stroke on the friend's. Or press Clear. Close the tab and open the studio again.
- **Happened:** your own drawing is not among those that Undo brings back. It is kept nowhere. Without the Undo and Redo in between it is still there.
- **Should:** whatever lies under a friend's drawing stays one Undo away, also on the next visit.
- **Cause:** `src/studio/keep.ts:96-107`, `write()`. Undo writes your own drawing and remembers its text as "what this tab left there" (`own`). Redo goes to the borrowed drawing and returns early at line 100, but `own` stays. At the next stroke the text in the storage equals `own`, so it is taken for an older state of the same drawing and written over.
- **Smallest fix:** line 100: `if (borrowed) { this.own = null; return }`.
- **Script:** `undo-redo-over-own-drawing.mjs`

### 51. Two tabs in turns push an older drawing off the pile

- **How bad:** a drawing is lost, but seldom
- **Steps:** have an older drawing under the one on the paper. Open the studio in a second tab. Draw a stroke here, a stroke there, four times in turns. Open the studio anew.
- **Happened:** the older drawing is gone. The pile under the paper holds four drawings, and all four are unfinished states of the two that were being drawn.
- **Should:** a drawing takes one place on the pile, not one for every change of tab.
- **Cause:** `src/studio/keep.ts:101`. When another tab has written in between, its drawing goes on the pile. The older state of this tab's own drawing, put there by the other tab a moment ago, stays there too.
- **Smallest fix:** leave that state out, unless Undo goes back to another drawing: `back = !!text && (there === text || pile.includes(text))`, `rest = pile.filter((t) => t !== text && (back || t !== this.own))`, and in line 104 `else if (rest.length < pile.length) this.stack(rest)`.
- **Tried:** 200 invented visitors with up to three tabs did 22 things each at random (draw, Clear, Undo, Redo, reload, open a link, open and close tabs), on the functions of `keep.ts` without a browser. Five of them lost a drawing. With this change, the one above and a third one, 400 of them lost nothing. The third: `tidy()` (line 70) packs the drawing on the paper after it was written in a hurry, and has to pack those on the pile as well. Packed and unpacked, the same drawing is two different texts, and Undo does not know it again.
- **Script:** `two-tabs-in-turns.mjs`

### 52. After a tap with two fingers the pipette holds on to the paper

- **How bad:** something breaks
- **Steps:** on a phone or tablet, draw two strokes, choose the pipette, and tap with two fingers to undo.
- **Happened:** the stroke is undone. If the finger that came first leaves last, the paper takes no stroke any more, with any tool, until Escape or a reload. A phone has no Escape. If it leaves first, the pipette also picks the colour under it, mostly white, and the next strokes cannot be seen.
- **Should:** two fingers undo, and nothing else.
- **Cause:** `src/studio/board.ts:947`: `up()` returns after `tapped()` before `picking` is cleared, and `down()` takes no pointer while `picking` is set (line 894).
- **Smallest fix:** `this.picking = null` in `down()` where `many > 1` (line 880), beside `this.hush()`.
- **Script:** `pipette-and-two-fingers.mjs`

### 53. A second painting takes the place of the first on the wall

- **How bad:** something breaks
- **Steps:** on a slow line, publish a drawing and close the dialog while it is on its way. Pick another artist and publish that one too.
- **Happened:** the studio says of both that they hang in the gallery. Only the second does: it has replaced the first. If a stroke was added in between, the second is refused instead: "An earlier version of this hangs in the gallery already. Publish once more to hang this one as well."
- **Should:** two paintings, two places on the wall.
- **Cause:** `src/gallery/api.ts:59`: `key = unanswered ??= newKey()` hands the key of a request that is still running to the next one. The server takes the same drawing under the same key for a repetition (`server/store.ts:222-228`).
- **Smallest fix:** `key = unanswered ?? newKey(); unanswered = null`, and in `catch` `if (!no.status) unanswered = key`. Then only a request that ended without an answer passes its key on.
- **Script:** `second-painting-takes-the-first.mjs`

### 54. An artist picked in the large view is forgotten

- **How bad:** something looks wrong
- **Steps:** pick Picasso beside the paper. Enlarge the painting, pick Monet there, and go back to the paper. Reload the page, or go to the gallery and back.
- **Happened:** the painting is a Monet while the address still says `?artist=picasso`. After the reload Picasso paints.
- **Should:** the painter stays the one that was picked last.
- **Cause:** the large view is a step in the history. `history.back()` returns to the entry from before, with its old address (`src/studio/Painting.tsx:67`), and `asked()` in `src/studio/session.ts` believes the address.
- **Smallest fix:** in that `popstate` listener write the present choice again: `if (now().stage === 'yours') setQuery({ artist: now().artist, mode: modeNow(now()) })`.
- **Script:** `artist-in-the-large-view.mjs`

### 55. A menu opened early lies at the edge of the window, and a choice in it is lost

- **How bad:** something looks wrong
- **Steps:** open the studio or the gallery on a slow line. Press the gear, the shapes or the manner as soon as the page is to be seen.
- **Happened:** the menu opens at the top edge of the window, in the middle, far from its button. In Safari's engine its upper third is cut off. It still lies there when the program has come. "Dark", pressed before that, does nothing, and the mark jumps back to "Light".
- **Should:** the menu opens beside its button, if need be a moment later.
- **Cause:** `popoverTarget` works as soon as the page is there. The place is worked out by `place()` in `src/app/Pop.tsx:9-17`, and React calls that only once the program runs. Until then `inset: auto` counts (`src/styles/base.css:74`).
- **Smallest fix:** keep a menu out of sight until it has a place, and give it one as soon as the program starts. `src/app/Pop.tsx`, with `place()` no longer looking at the event:

  ```tsx
  useEffect(() => { if (pop.current!.matches(':popover-open')) place() }, [])
  // in the element
  onBeforeToggle={(e) => { if (e.newState === 'open') place() }}
  ```

  `src/styles/base.css`, after `.pop:popover-open`:

  ```css
  .pop:not([style*="--x"]) { visibility: hidden; }
  ```
- **Tried:** in a build of the source of 21:56. An early press is not lost then: the menu appears beside its button once the program is there.
- **Script:** `menu-before-the-program.mjs`

### 56. Houses and people on a short piece of ground become a bridge

- **How bad:** something looks wrong
- **Steps:** draw a ground line that ends before the edges of the paper. Put two houses on it, with walls that stand open on the ground, as most people draw them. Or two stick figures.
- **Happened:** "The painter sees bridge, mountain, mountain". The line has become the deck, the walls its arches, the roofs mountains, and no house is left. With two people on a line from 110 to 890 it was a bridge in 36 of 36 drawings, with a row of small houses in 18 of 36. A house with a fence beside it, or with a zigzag (grass, water) below the line, can become one too. With a line that reaches the edges, or with closed walls, the houses stay houses.
- **Since when:** the copy of 16:42 made no bridge of them. Those of 21:17 and 21:53 and the source of 22:24 do.
- **Should:** houses and people, standing on the ground.
- **Cause:** `decked()` in `src/engine/scene/terrain.ts:162-169` collects only the strokes that come near the line. Roofs and heads stay behind, and what is left looks like posts and arches.
- **Smallest fix:** no deck if something sits on top of the strokes that stand on the line (a roof, a head), or if they are a house, a tree, a person or a fence by themselves. 20 lines, only in that file.
- **Tried:** in a copy of the source of 22:16. 0 bridges in 1,620 made-up drawings of houses, people, trees and fences (216 before), two kinds of real bridges are found as often as before, and all 222 tests of the recogniser pass. The patch is with the session that repairs.
- **Script:** `houses-become-a-bridge.mjs`

### 57. A new artist comes late, and nothing says so

- **How bad:** something looks wrong
- **Steps:** in Safari's engine, pick an artist for the first time.
- **Happened:** his name is marked, the manner and the colours change, but the painting of the artist before stays on the wall. On this busy laptop Michelangelo came after 5.2 s, and Monet had not come after 4 s. It looks as if the press had done nothing. Later presses take 0.2 to 0.5 s, because the system keeps finished programs. An artwork by Michelangelo came after about 10 s.
- **Should:** if it takes longer than a moment, the page says that he is on the way.
- **Cause:** `choose()` in `src/engine/session.ts` waits until the graphics chip has the programs ready, which keeps the page quick. But the page still counts the painter as ready then, and "The painter is on the way…" is only meant for an empty wall (`src/studio/Painting.tsx:28,45-50`).
- **Smallest fix:** remember in the store that another artist or manner was asked for, until `painted` names him, and show the same sentence on a small sheet after 1.5 s.
- **Tried:** in a build of the source of 22:16. The sentence comes after 1.5 s and goes when Monet is there. With artists whose programs are ready it never flashes up. `artist-does-not-arrive` and `quick-clicks` hold there too. The patch is with the session that repairs.
- **Script:** `new-artist-comes-late.mjs`, with a graphics chip that needs 6 s for Monet

## A drawing is lost

### 1. The board takes more than it can read back

Two ways: more than 500,000 units of ink, or more than 200 fills.

- **Steps:** fill the paper with 45 quick zigzag strokes (two or three minutes for a child that colours the sky). Or draw some lines and pour more than 200 fields with the bucket. Reload.
- **Happened:** the board accepts all of it and saves it. At the next visit the saved drawing "is not valid", is deleted, and the studio opens empty. Before the reload the private link cannot be opened by anybody and publishing is refused.
- **Should:** every drawing the board accepts can be saved, sent and published.
- **Cause:** `src/studio/history.ts:82-97` counts marks, points and text, but neither ink nor fills. Those limits exist only where a drawing is read, `src/engine/codec.ts:16,68,77`. Then `src/studio/session.ts:108` deletes what it cannot read. With long strokes the board takes 1,500 marks and 19.5 million units.
- **Smallest fix:** let `Room.left` and `Room.next` count `wayOf(m.p)` and fills too, so that the board says "This drawing is full" in time. In `mine()`, put a drawing that cannot be read aside under another name; never delete it.
- **Scripts:** `too-much-ink.mjs`, `too-many-fills.mjs` (M5 in the [security report](security.md))

### 2. Somebody else's drawing takes the place of yours

- **Steps:** draw something. Open a friend's private link, or press Remix in the gallery. Reload, or close the tab and come back.
- **Happened:** your drawing is gone, and Undo is grey. Undo brings it back only until the page is loaded again.
- **Should:** your own drawing is still there at the next visit.
- **Cause:** `src/studio/session.ts:180-186` lays the guest's drawing on top, and `save()` (`46-55`) writes it under the name of your own.
- **Smallest fix:** before a guest is loaded, keep your own drawing under a second name, and put it below the guest's when the studio opens.
- **On the way:** the copy of 18:47 kept one older drawing. One guest was fine there, a second one (a stroke added to each) pushed your own drawing out for good, and so did three tabs with a drawing each. The second script tests that.
- **Scripts:** `link-over-own-drawing.mjs`, `two-guests-over-own-drawing.mjs` (M4 in the [security report](security.md))

### 3. Two tabs overwrite each other

- **Steps:** open the studio in two tabs and draw in both. Then press any button in the first one, "Hold still" is enough.
- **Happened:** the first tab writes its old drawing over the newer one. Clear in one tab empties the memory for both.
- **Should:** what was drawn last is kept, and nothing that was drawn disappears because of a button that has nothing to do with it.
- **Cause:** `src/studio/session.ts:140`: every change of the store calls `save()`, and `save()` always writes the whole drawing.
- **Smallest fix:** write the drawing only when its marks have changed, and put a drawing from another tab aside before writing over it.
- **Script:** `two-tabs.mjs`

### 4. Nothing is saved while the hand is busy

- **Steps:** hatch quickly for a while, so that no pause is longer than a third of a second. Reload, close the tab, or let the phone throw the page out of memory.
- **Happened:** 60 strokes in six seconds were not saved at all. One stroke and a reload within 0.3 s is lost too, and Clear or Undo followed by a quick reload brings the old drawing back.
- **Should:** at most the last second is lost.
- **Cause:** `src/studio/session.ts:46-55`: every change starts the 350 ms again, there is no upper limit, and nothing is written when the page goes away.
- **Smallest fix:** save at the latest two seconds after the first unsaved change, and write at once on `pagehide` and when the page is hidden.
- **Script:** `no-pause-no-save.mjs`

### 5. Remix on a slow line, and a stroke while waiting

- **Steps:** have a drawing of your own. Press Remix on a slow line. The studio is empty, so try a stroke, or press Cmd+Z.
- **Happened:** the stroke is saved over your own drawing, which had not been put on the paper yet; after a reload it is gone. Cmd+Z alone empties the memory.
- **Should:** your own drawing lies on the paper at once; the other one comes when it comes.
- **Cause:** `src/studio/session.ts:175`: `Promise.all` waits for both.
- **Smallest fix:** load `mine()` first and by itself, then the guest.
- **Script:** `slow-remix.mjs`

### 6. The browser keeps nothing, and nobody says so

- **Steps:** the browser's memory for the site is full or switched off (private windows of some browsers, "block all cookies", a full disk). Draw, close the tab, come back.
- **Happened:** the drawing is gone without a warning. After publishing, the dialog promises "You can take it down later from this browser", but the key could not be kept, so the artwork page has no such button.
- **Should:** say once that this browser keeps nothing, and offer the picture or the private link. After publishing without a place for the key, say so too.
- **Cause:** `src/studio/session.ts:46-55` and `src/gallery/api.ts:43` swallow the error; `src/studio/Share.tsx:62,78` promise anyway.
- **Smallest fix:** let `save()` report a failure on the paper; `publish()` returns whether the key was kept.
- **Script:** `memory-full.mjs`

### 7. One endless stroke breaks the board

- **Steps:** fill the paper with a single scribble without lifting the pen, more than about 560 times across.
- **Happened:** an error when the pen lifts ("too much ink"). The scribble stays visible but is not part of the drawing: Undo is grey, nothing is saved, and it disappears with the next stroke. A spray can held down for 60,000 points does the same ("too many points").
- **Should:** the stroke is kept, at least up to the limit.
- **Cause:** `src/studio/history.ts:63`: `settle()` reads the stroke back with the limits for strangers, and that throws. `src/studio/board.ts:440-441` has already let go of the stroke by then.
- **Smallest fix:** end the stroke by itself when the ink or the points it may use are spent (`Terms` knows the points already), and read back one's own stroke without limits.
- **Script:** `one-endless-stroke.mjs`

### 8. A drawing this version cannot read is thrown away

- **Steps:** the site is updated and writes drawings down in a new way. Draw with it. Then the version before opens once more, because the update was taken back or because there is no connection (finding 47).
- **Happened:** the older version cannot read the drawing. The tested copy deletes it. The copy of 19:12 keeps it, unless an older drawing lies below: then that one takes its place at once, before the visitor has done anything.
- **It is not far-fetched:** the later copies write a drawing with a removed guess as "version 2", and the copy of 16:42 answers "unknown version" to it.
- **Should:** what cannot be read stays where it is until a version comes that can read it.
- **Cause:** `src/studio/session.ts:108` in the tested copy. In that of 19:12 the loop at the end of `open()` in `src/studio/keep.ts`: it is meant for an empty paper, but also runs when there is a drawing that cannot be read, and `put(MINE, …)` writes over it.
- **Smallest fix:** take a drawing from below only if there is none on top; keep what cannot be read under a name of its own, and try it again at every visit.
- **Script:** `drawing-of-a-newer-site.mjs`

## Something breaks

### 9. The graphics process of the browser ends, and the paper stays black or white

- **Steps:** draw. The browser's graphics process ends and is started again: a driver crashes, a laptop wakes up, a phone runs short of memory while the visitor is in another app.
- **Happened:** in Chrome the whole paper is black, and a new stroke opens a white strip in it, without ink. In WebKit, Safari's engine, the paper is white, and new strokes, Undo and Redo stay invisible. Only a reload brings the drawing back (in WebKit another window size does it too). The painting beside it recovers, and everything is saved, but whoever sees this believes that the drawing is lost.
- **Should:** the paper is there again within a second.
- **Cause:** `src/studio/raster.ts:657-676` keeps the drawing on canvases and never asks whether they are still alive. Chrome sends `contextrestored` for them, WebKit sends nothing; there only the painter's canvas gets `webglcontextrestored` (`src/engine/session.ts:104`).
- **Smallest fix:** a method that gives all canvases of the paper their size again and draws the marks anew (what `size()` does, without its first line). Call it on `contextrestored`, when the painter says `ready` for a second time (it does so when its own graphics come back, `src/engine/session.ts:113`, but nobody listens), and when the page becomes visible again. The kept patterns of the pencil's grain (`raster.ts:246`) lie on the same chip, so make them anew too.
- **Scripts:** `graphics-process-dies.mjs` (a real crash in Chrome), `safari-graphics-process-dies.mjs` (what WebKit did, imitated)

### 10. When the painter does not start, publishing waits for ever

- **Steps:** the painter's script does not arrive (blocked, or gone after an update of the site), or it never answers (a graphics driver that hangs). Draw, press Share, press Publish.
- **Happened:** no request is sent and nothing is said, for ever. Download stays at "Painting it large…". If the painter never answers, the studio shows an empty colour without a word.
- **Should:** publishing works without the preview picture. The studio says that the painter does not run.
- **Cause:** `src/engine/client.ts:28` reports the error but leaves everybody in `waiting` without an answer; `src/gallery/api.ts:41` waits for the preview without a limit.
- **Smallest fix:** in `worker.onerror`, reject everything in `waiting` and everything asked later. In `preview()`, give up after ten seconds.
- **Script:** `painter-never-answers.mjs`

### 11. One press on Publish, and the painting hangs up to seven times

- **Steps:** the server hangs the painting, but its answer gets lost (the server is restarted at that moment, a tunnel). The dialog says "Try again", so the visitor does.
- **Happened:** after one press the painting hangs seven times in the gallery, because Chrome sends the lost request again by itself, once for every connection it holds open. After "Try again" it hangs eight times, and this browser can take down one of them. The others stay for good, although the dialog promises "You can take it down later from this browser".
- **Should:** one painting, however often it was sent.
- **Cause:** `src/gallery/api.ts:39-45`: the request carries nothing by which the server could recognise it.
- **Smallest fix:** the browser makes up the delete key before it sends; the server answers a second request with the same key with the painting that already hangs.
- **Script:** `answer-lost-hangs-twice.mjs`

### 12. Close the dialog while it is sending, and the painting hangs without a word

- **Steps:** press Publish on a slow line, lose patience, press Escape. Press Share and Publish again.
- **Happened:** the first painting hangs in the gallery, but nobody says so. The dialog opens again as if nothing had been sent, and the second press hangs it a second time.
- **Should:** whoever closes the dialog is told how it ended: "It is on the wall. See it there."
- **Cause:** `src/studio/Share.tsx:42-56,59`: the answer comes back to a dialog that is no longer there.
- **Smallest fix:** keep the state of the sending outside of the dialog, and show it when the dialog opens again and in one line in the studio.
- **Script:** `closed-while-publishing.mjs`

### 13. The gallery does not answer, and the visitor waits for minutes

- **Steps:** press Publish while the server takes the request and never answers, or breaks off in the middle of its answer.
- **Happened:** never answers: no word for as long as the browser waits (five minutes in Chrome). Half an answer: the dialog says "Failed to fetch", and so do Love, Report and "Take it down". An empty answer: "Unexpected end of JSON input".
- **Should:** after about 20 seconds: "The gallery did not answer. Your drawing is safe. Try again."
- **Cause:** `src/gallery/api.ts:20-26`: the request has no time limit, and `r.json()` in line 23 stands outside the `try`.
- **Smallest fix:** `AbortSignal.timeout(20_000)`, and `r.json()` inside the `try`.
- **Script:** `gallery-never-answers.mjs`

### 14. If the share dialog does not arrive, the whole studio disappears

- **Steps:** the line is down for a moment, or the site was updated while the tab was open (the old files are gone). Press Share.
- **Happened:** paper and painting vanish: "This page didn't open. Your drawing is safe in this browser. Load the page again to go on."
- **Should:** the studio stays, and a sentence says that sharing did not load.
- **Cause:** `src/studio/Studio.tsx:12-13,47`: the dialog is loaded lazily without a net of its own, so the error reaches the one around the whole page.
- **Smallest fix:** catch it where Share is pressed, and say it in the studio.
- **Script:** `share-does-not-arrive.mjs`

### 15. One wrong word in the browser's memory closes pages for good

- **Steps:** `vaninci:keys` or `vaninci:loved` holds `null`, a number or an object of the wrong kind (an older version of the site, an extension, a half-written file).
- **Happened:** every artwork page says "This page didn't open", and loading it again does not help. A damaged `vaninci:desk` does the same to the studio.
- **Should:** what makes no sense is ignored.
- **Cause:** `src/gallery/api.ts:16`, `src/gallery/Artwork.tsx:21,129,148` trust whatever `JSON.parse` returns; `src/studio/session.ts:64` accepts `toString` as a tool, because `in` also finds inherited names.
- **Smallest fix:** check that a list is a list and a table a table, and use `Object.hasOwn`.
- **Script:** `rubbish-in-storage.mjs`

### 16. After Space the pen is dead

- **Steps:** draw, touch the space bar, draw on with the mouse or a finger.
- **Happened:** no stroke is accepted any more, without a word, until Space or Escape is pressed.
- **Should:** whoever puts the mouse on the paper draws.
- **Cause:** `src/studio/board.ts:612` lowers the pen of the keyboard, and `down()` returns at `522` because the board is "busy".
- **Smallest fix:** in `down()`, finish a stroke of the keyboard first: `if (this.live?.by === KEYS) this.finish()`.
- **Script:** `space-then-mouse.mjs`

### 17. With the hand on the glass, the pen draws nothing

- **Steps:** on a tablet, let the hand rest on the paper first, as most people do, then write with the pen.
- **Happened:** the first line of the pen is missing, and a dot of the hand is in its place. From the second line on the pen works, because the board now knows that there is one. (Imitated; a real tablet may take the hand back by itself.)
- **Should:** the pen always wins, and what the hand had begun is taken back.
- **Cause:** `src/studio/board.ts:506-522`: the hand is a finger and begins a stroke; the pen arrives while the board is "busy" and is refused. The rule "once there is a pen, a hand on the glass is a palm" helps only from the second line on.
- **Smallest fix:** in `down()`, when a pen arrives and the live stroke belongs to a finger: `this.abandon()`, forget the touches, go on.
- **Script:** `palm-before-pen.mjs`

### 18. An artist who does not arrive, and nobody says so

- **Steps:** choose Monet while the line is down for a moment, or in a tab that was open while the site was updated.
- **Happened:** the buttons say Monet, the picture stays a Van Gogh, nothing is said. Another click on Monet does nothing, also when the line is back. Only another artist and then Monet helps. If it happens to Van Gogh at the first visit, the painting stays an empty colour.
- **Should:** "Monet didn't arrive. Try again."
- **Cause:** `src/engine/session.ts:122` waits for the artist's code without catching the error; `src/studio/session.ts:34` tells the painter only about a change.
- **Smallest fix:** catch it in `choose()`, report it with the reason `artist`, and offer a button that asks again.
- **Script:** `artist-does-not-arrive.mjs`

### 19. Without WebGL 2, the studio is silent for whoever comes through the gallery

- **Steps:** a browser without WebGL 2. Open the gallery, then go to the studio.
- **Happened:** the painting stays an empty colour without a word. Opened directly, the studio apologises as it should. In the gallery itself the pictures give up one after the other, four seconds each, so most of the wall stays empty for a minute and a half.
- **Cause:** the painter says only once that it failed (`src/engine/session.ts:102`), and the studio begins to listen only when it opens (`src/studio/session.ts:135`). For the pictures: `src/engine/session.ts:244-251`.
- **Smallest fix:** `src/app/painter.ts` remembers the failure and tells everybody who starts to listen later. After the first picture that cannot be made, answer all that wait at once.
- **Script:** `no-webgl-by-the-gallery.mjs`

### 20. A single hiccup of the graphics chip, and the apology stays

- **Steps:** the chip refuses one buffer once (short of memory for a moment, a window made larger).
- **Happened:** an error, and "This browser can't run the painter" lies over the painting. The next frame works again and new strokes are painted, but the sentence stays until another artist is chosen.
- **Should:** try the next frame, and apologise only if several fail.
- **Cause:** `src/engine/session.ts:154-175`: no `try` around a frame, so the error reaches `worker.onerror` (`client.ts:28`) and counts as "the painter does not run". "Painted" is reported once per artist (line 172), so nothing takes the apology back.
- **Smallest fix:** catch errors in `tick`, count them, give up after ten in a row; set `painted = false` after an error.
- **Script:** `one-hiccup.mjs`

### 21. When the browser cannot make the pencil's grain, strokes are lost

- **Steps:** the browser refuses to make a pattern for a moment. We saw it most likely once: in WebKit, on this busy computer, 201 errors ("The object is in an invalid state") in 3.3 seconds, and one of three strokes was saved. It did not come back in ten more tries, so the script makes the call fail.
- **Happened:** the stroke is not shown, not painted and not saved; 2 of 4 were left after a reload.
- **Should:** the stroke is there, without grain.
- **Cause:** `src/studio/raster.ts:258`: `createPattern()` stands unprotected in the middle of drawing, so an error there ends `finish()` before the drawing is handed on (`src/studio/board.ts:363-366`).
- **Smallest fix:** catch it in `ink()` (line 206) and return the plain colour.
- **Script:** `grain-refused.mjs`

### 22. Graphics lost for good: the painting freezes without a word

- **Steps:** the browser takes the graphics context away and does not give it back (a driver crash, too many pages with 3D).
- **Happened:** the painting stands still for ever; four broad strokes changed nothing in eight seconds; the studio says nothing.
- **Should:** after about five seconds: "The painter had to stop. Your drawing is safe. Try again."
- **Cause:** `src/engine/session.ts:103-104` waits for the context to come back, without a limit.
- **Smallest fix:** a clock in `webglcontextlost`: after five seconds report the failure. Set `painted = false` when the context comes back, so that the apology goes away.
- **Script:** `graphics-lost-for-good.mjs`

### 23. A link that does not open says nothing

- **Steps:** open a private link that lost its end in a chat, or that took the full stop or the bracket of the sentence with it. Or press Remix on a painting that was just taken down, or while the gallery is away.
- **Happened:** the studio opens as if nothing had been asked for. On a first visit the opening film draws its own doodle, and the friend takes that for the drawing. One missing or changed character is enough; so is a space, a full stop or a bracket at the end.
- **Should:** "This link is damaged. Ask for it again." and "This painting was taken down." A full stop or bracket at the end should not matter at all.
- **Cause:** `src/studio/session.ts:87-103` returns `null` in four different cases (lines 92, 95, 99, 102), and nobody asks why.
- **Smallest fix:** return the reason and show it on the paper; cut off everything at the end that cannot belong to the code.
- **Script:** `link-that-does-not-open.mjs`

### 24. A remix that arrives while the pen is down is thrown away

- **Steps:** Remix on a slow line, draw a line meanwhile, and the painting arrives before the pen is lifted.
- **Happened:** it never comes, and nothing is said.
- **Cause:** `src/studio/session.ts:180`: `visitor && !b.busy`: a busy board means no visitor at all.
- **Smallest fix:** wait until the pen is up, then put it on top.
- **Script:** `remix-during-a-stroke.mjs`

### 25. Tired of waiting for one remix, the visitor picks another, and gets the first

- **Steps:** Remix on a slow line, back to the gallery, Remix another painting.
- **Happened:** the first painting is put on the paper, while the address names the second. If the first never arrives, the second does not come either (in two of three tries).
- **Cause:** `src/studio/session.ts:175`: `arrivals ??= …` asks for a guest once and keeps waiting for that answer.
- **Smallest fix:** a new address starts a new question; an answer that nobody waits for any more is dropped.
- **Script:** `two-remixes.mjs`

### 26. No permission to copy, no link

- **Steps:** a browser or a company rule that forbids writing to the clipboard, or a page inside another app. Press "Copy private link".
- **Happened:** "The browser did not allow copying." The link is shown nowhere, so there is no other way to it. The same for "Copy link" on an artwork.
- **Should:** show the link in a field, ready to be copied by hand.
- **Cause:** `src/studio/Share.tsx:29`, `src/gallery/Artwork.tsx:140`.
- **Smallest fix:** on refusal, show a read-only field that holds the link and is selected.
- **Script:** `clipboard-refused.mjs`

### 27. A love is counted, and the page says it failed

- **Steps:** press Love while the browser's memory is full or closed.
- **Happened:** the server counts it. The button stays empty, and the page shows the browser's own words: "Failed to execute 'setItem' on 'Storage' …".
- **Cause:** `src/gallery/Artwork.tsx:133`: the request and the note in the memory stand in the same `try`.
- **Smallest fix:** a `try` of its own around `setItem`.
- **Script:** `love-without-memory.mjs`

### 28. A full sheet makes the painter stumble

- **Steps:** a drawing of 1,490 short strokes, just under the limit of 1,500. Draw one more line.
- **Happened:** the line on the paper follows the pen, but the painting is renewed once in two or three seconds, because one look at the drawing takes 1.5 s. With 100 strokes, a moment before on the same computer: 19 times a second, 16 ms a look. (The computer was busy; what counts is the comparison.) In Node one look costs 0.2 s of computing for Van Gogh and 3 s for Monet.
- **Should:** the plan for the release says "A 1500-mark drawing still draws smoothly".
- **Cause:** every movement of the pen has the whole drawing interpreted anew: `src/engine/session.ts:154-175` calls `interpret()` for each frame.
- **Smallest fix:** while the pen is down, spend at most a third of the time on looking, and let the live stroke be painted by itself in between.
- **Script:** `busy-paper.mjs`

### 29. Undo by keyboard works on Latin keyboards only

- **Steps:** a Russian, Greek, Hebrew or Arabic keyboard. Draw two strokes and press Ctrl+Z (or Cmd+Z).
- **Happened:** nothing. The shortcuts for tools do nothing either.
- **Cause:** `src/studio/keys.ts:17-26` looks only at the letter (`e.key` is "я" there), not at the place of the key.
- **Smallest fix:** if `e.key` is not a Latin letter, take the letter from `e.code` ("KeyZ").
- **Script:** `undo-on-other-keyboards.mjs`

### 30. A filter that fails shows the wrong paintings under the right name

- **Steps:** choose "Monet" on the wall while the gallery is away.
- **Happened:** the tab and the address say Monet, the wall goes on showing everybody (21 of 24 not after Monet), and nothing is said. It stays like that when the gallery is back, until another filter is chosen.
- **Cause:** `src/gallery/Gallery.tsx:38`.
- **Smallest fix:** empty the wall and say that it did not load, with "Try again".
- **Script:** `filter-that-fails.mjs`

### 31. "Show more" does nothing, and nobody says why

- **Steps:** press "Show more" at the end of the wall while the server answers 502 or 429, or the line is down.
- **Happened:** nothing. The button looks as before.
- **Cause:** `src/gallery/Gallery.tsx:55` throws the error away.
- **Smallest fix:** write "The gallery did not answer. Try again." beside the button.
- **Script:** `show-more-fails.mjs`

## Something looks wrong

### 32. A small phone on its side leaves a paper of 70 by 56 pixels

- **Steps:** open the studio on a phone held sideways (568x320, 667x375, 844x390), or upright at 320 or 360 pixels, or at 390 with the browser's letters set to 24 pixels.
- **Happened:** at 568x320 the paper is 70 x 56 pixels, at 844x390 it is 223 x 178. The tools are 9 to 11 pixels wide, too narrow for any finger, and the two capsules over the painting cover each other by up to 36 pixels. Upright, "Share" covers part of "Masters" (28 pixels at 320, 5 at 360, 37 with large letters). The same in the gallery and on Masters at 320.
- **Should:** either a paper that can be drawn on, or a sentence that asks to turn the phone.
- **Cause:** `src/studio/studio.css:68-70` (both capsules in one row) and `99` (the tray), `src/styles/base.css:46-56,84-88` (the header does not shrink).
- **Smallest fix:** the design report has a repair for the sideways phone in CSS only. Below 360 pixels, show the logo without its name.
- **Script:** `narrow-windows.mjs`

### 33. In a zoomed browser the paper disappears

- **Steps:** zoom the browser to 300 or 400 percent, as people with weak eyes do.
- **Happened:** on a screen of 1440 x 900 the paper takes up 173 x 138 pixels of the screen at 300 percent and 43 x 34 at 400. On one of 1280 x 800 nothing is left of it at 400.
- **Should:** the paper keeps a size that can be drawn on, and the page scrolls. (400 percent at 1280 is also what the accessibility rules, WCAG 1.4.10, ask for.)
- **Cause:** `src/studio/studio.css:9`, as with the phone on its side: the paper gets what the header and the tray leave of the window's height.
- **Smallest fix:** a least width for the paper, about 100 pixels of the page: `--w: max(100px, min(…))`. Below that the studio is higher than the window and scrolls.
- **Script:** `zoomed-browser.mjs`

### 34. The very first visit waits for the graphics chip, and nothing says so

- **Steps:** come to the site for the first time, or choose an artist for the first time. The chip has to build the painter's programs (21 to 35 of them).
- **Happened:** on this busy laptop the first painting took 4.2 s for Van Gogh, 3.3 Leonardo, 4.4 Picasso, 8.1 Monet, 6.9 Michelangelo; at the second visit 0.3 to 0.6 s. In WebKit it once took more than 25 s. On a bad mobile line (400 kbit/s) with a slow phone the paper can be used after 4.9 s and the painting comes after 15.6 s. Until then the painting is an empty colour without a word. (Since then a line was added: after 4 s the empty wall says "The painter is on the way…".)
- **Should:** the plan for the release says "First painting visible within 1.5 s, cold". The system keeps finished programs, for new browser profiles too, so nobody who works on the painter ever sees the cold case. Please measure it with this script on a quiet machine.
- **Cause:** `src/engine/gl.ts:39-50` builds the programs when an artist first paints; `src/studio/Painting.tsx` says nothing while it waits.
- **Smallest fix:** a quiet line over the empty painting after two seconds, and `prepare()` for the other artists once the first has painted.
- **Script:** `first-visit.mjs`

### 35. "Not that" is forgotten at once

- **Steps:** the painter takes a circle for the sun; press the chip "Sun" to say no. Download the picture, or reload.
- **Happened:** the painting on the screen changes, but the downloaded picture has the sun again. So have the private link, the gallery and the next visit.
- **Cause:** the list of removed guesses goes only to the live painting (`src/engine/client.ts:65`, `src/engine/session.ts:258`), not into pictures, links, the gallery or the memory.
- **Smallest fix:** keep the list with the drawing.
- **Script:** `removed-guess-comes-back.mjs`

### 36. "Not that" blinds the painter to the next drawing

- **Steps:** draw a sun, remove the chip, take the circle back with Undo, draw another circle somewhere else.
- **Happened:** the painter does not see the new sun.
- **Cause:** a guess is remembered by the number of its first stroke (`src/engine/interpret.ts:26`), and the new stroke gets the same number.
- **Smallest fix:** remember the stroke itself, or forget removed guesses whose stroke is gone.
- **Script:** `removed-guess-blinds-the-painter.mjs`

### 37. Back from a painting, the wall has lost the place

- **Steps:** scroll down the wall, open a painting, press Back.
- **Happened:** the page itself scrolls to the top. The browser has a memory of its own and repairs this when it happens to come last, in about half of our tries; otherwise whoever looks through the gallery has to search for the place after every painting.
- **Should:** the code means to do it: "coming back from a painting lands in the same place".
- **Cause:** `src/gallery/Gallery.tsx:44` reads `scrollY` when the page is taken away, but `src/app/router.ts:41-42` has already scrolled to the top by then. So the page remembers 0.
- **Smallest fix:** read it in `useLayoutEffect` instead of `useEffect`: that runs before the scrolling.
- **Script:** `back-to-the-wall.mjs`

### 38. A painting that was taken down still hangs on the wall

- **Steps:** publish, open it from the wall, take it down.
- **Happened:** the gallery that opens next still shows it. A click leads to "This painting was taken down". A love given on the painting's page is missing on the wall in the same way.
- **Cause:** `src/gallery/Gallery.tsx:35-38` shows the wall as it was kept in the page.
- **Smallest fix:** leave out the ids that were taken down in this visit, and take over the number of loves.
- **Script:** `taken-down-but-on-the-wall.mjs`

### 39. A remix forgets where it comes from, and an own drawing gets a stranger's name

- **Steps:** (a) remix a painting, reload (or press Clear and take it back with Undo), publish. (b) Remix, press Undo until your own drawing is back, publish.
- **Happened:** (a) the painting names no origin. (b) Your own drawing is shown as made from somebody else's.
- **Cause:** `src/studio/session.ts:111`: the origin is a variable of the page, not a part of the drawing.
- **Smallest fix:** save it with the drawing, and drop it when none of the marks of the remix is left.
- **Script:** `remix-loses-its-origin.mjs`

### 40. After turning a phone, the pictures in the gallery are soft

- **Steps:** open the gallery on a phone, turn it. Or make a small window large.
- **Happened:** the pictures keep the 400 pixels they were painted with and are shown on 740.
- **Cause:** `src/gallery/Picture.tsx:13-26` looks at the size once.
- **Smallest fix:** a `ResizeObserver` on the box; when the next step of 80 pixels is more than a quarter larger, paint again and swap.
- **Script:** `turned-phone.mjs`

### 41. Two fingers on the paper pour paint

- **Steps:** on a phone or tablet, choose the bucket and touch the paper with two fingers, to zoom or by accident.
- **Happened:** the finger that leaves last pours: the whole paper turns to one colour. One Undo takes it back.
- **Should:** two fingers never mean paint; with every other tool the board already knows that.
- **Cause:** `src/studio/board.ts:515`: `halt` is only set when a stroke is being drawn, and the bucket has none, so `up()` (line 566) pours.
- **Smallest fix:** set `halt` whenever more than one finger is down.
- **Script:** `two-fingers-pour.mjs`

### 42. A full sheet gives advice that cannot be followed

- **Steps:** fill a sheet with 1,500 strokes, reload, draw.
- **Happened:** "This drawing is full. Undo something, or begin a new one.", but Undo is switched off after a reload. With the mirror on, the same words come although one more stroke would fit.
- **Cause:** `src/studio/board.ts:453` has one sentence for every case.
- **Smallest fix:** without anything to undo, say "Clear the paper to begin a new one"; if only the mirror needs too much room, name the mirror.
- **Script:** `full-sheet-advice.mjs`

### 43. The keyboard draws on somebody else's painting

- **Steps:** walk through an artwork's page with the Tab key, press Space, some arrow keys, Space.
- **Happened:** after seven times Tab the small sheet beside the painting has the focus, and Space and the arrow keys draw on it. The painting is made again with the new line. Nothing of it is saved; a reload removes it.
- **Should:** the sheet is a picture there, not a tool.
- **Cause:** `src/gallery/Artwork.tsx:60-62` puts a whole `Board` on the page; the style sheet keeps mouse and finger away from it, nothing keeps the keyboard away (`src/studio/board.ts:249`).
- **Smallest fix:** `inert` on `.piece__sheet`.
- **Script:** `keyboard-on-an-artwork.mjs`

### 44. Quick clicks leave errors in the console

- **Steps:** double-click the button that enlarges the painting, or click two links of the menu quickly one after the other.
- **Happened:** "AbortError: Transition was skipped", uncaught, in two of ten such pairs. Nothing breaks, but the plan for the release promises a clean console.
- **Cause:** `src/app/router.ts:42`, `src/studio/Painting.tsx:37`: nobody catches what a skipped transition reports.
- **Smallest fix:** `.ready.catch(() => {})` behind both.
- **Script:** `quick-clicks.mjs`

### 45. Without OffscreenCanvas half of the site works

- **Steps:** a browser without `OffscreenCanvas` (older than the site promises to support, so this is the least of the findings).
- **Happened:** the studio paints, because it has a second way. Download says "The picture could not be made. Try again.", which will never work, and the gallery cannot make its pictures.
- **Cause:** `src/engine/session.ts:220,223,231,252` build an `OffscreenCanvas` without looking whether there is one.
- **Smallest fix:** take out the second way in the studio, and say honestly that the browser is too old.
- **Script:** `no-offscreen-canvas.mjs`

### 46. A long name makes the page wider than the phone

- **Steps:** publish under a name of 40 letters without a space (the longest allowed) and open the painting on a phone.
- **Happened:** the name does not break. It makes the whole page 109 pixels wider than a phone of 390, and the title is cut off with it.
- **Should:** the name goes on in a second line.
- **Cause:** `src/gallery/gallery.css:44`: the only column of `.piece__facts` grows with the longest word in it.
- **Smallest fix:** `overflow-wrap: anywhere` for `.piece__facts`.
- **Script:** `long-name.mjs`

### 47. Without a connection, the version before the last update opens

Seen in the copies of 19:07 and 19:12. The tested one keeps nothing for a visit without a connection.

- **Steps:** visit the site, visit it again after an update, then come without a connection or on a line that needs more than four seconds.
- **Happened:** the studio opens in the version before the update, although the new one is kept as well. Usually nobody notices. If the update changed the way drawings are written, it costs the drawing (finding 8).
- **Should:** the version that was used last.
- **Cause:** the last line of `page()` in `src/app/sw.js`: `caches.match('/')` asks the caches in the order in which they were made, and two versions are kept.
- **Smallest fix:** name the cache: `caches.match('/', { ignoreVary: true, cacheName: KEPT })`.
- **Script:** `offline-opens-the-older-site.mjs`

## What held

Tried and not broken. Mouse, touch and pen events came from the browser itself, not from a script in the page.

**The board**
- Leaving the page in the middle of a stroke (a link, Back) with mouse, touch and pen: the stroke that was begun is kept, and the board works on after coming back.
- Letting go of the mouse outside the window, the window losing the focus, a pointer that the browser takes away: the stroke ends where it was, the next one works.
- A second and a third finger, early and late, a finger that leaves the paper: no stray marks, the next stroke works. After a pen, fingers are ignored for half a minute, as intended.
- 30 flicks over half the paper in two seconds: all there, in their full length. Single clicks and quick taps of a finger: one dot each.
- Right and middle button, Ctrl and click: nothing. Escape in the middle of a stroke takes it back.
- Making the window smaller, zooming to 150 percent, another pixel ratio and turning a phone, each in the middle of a stroke and between strokes: every stroke lands where the hand was.
- 324 marks undone and redone one by one; Clear and Undo with 1,500 marks; Clear in the middle of a stroke.
- Undo during the opening film; Undo, another artist and a smaller window while the painting is enlarged; to the gallery from there and back: paper and painting are there again.
- Shortcuts while the title field, a slider or the shapes menu has the focus: letters go into the field, Undo does not touch the drawing. Caps Lock does no harm.
- The bucket on an empty board, on the same colour, on a line, just outside the paper, with the mirror, after erasing everything; a shape with a gap of 6 units holds the paint, one with a gap of 60 lets it out.
- 1,500 marks: the board says "This drawing is full. Undo something, or begin a new one.", and everything is there after a reload.
- All 13 tools and shapes with and without the mirror look the same after a reload (no pixel differs by more than a quarter of the range).

**What is remembered**
- A stroke is saved 0.4 s after the hand is lifted; reloading, closing the tab or going elsewhere later than that loses nothing.
- 40 strokes with pauses of 0.2 s: at most the last one was missing for a moment.
- Remix on top of an own drawing, then Undo: the own drawing is back (until the next visit, see finding 2).
- Two tabs that are only looked at, resized, scrolled or tabbed through do not write anything.
- Wrong values in the address: an artist that does not exist, is empty, written in capitals, given twice or damaged, `__proto__`, a manner of another artist, a remix called `../x`. The studio opens with an artist and a manner that exist, and the own drawing stays. A private link or a remix wins over `?artist=`.
- Studio, gallery, an artwork, back, back, forward, forward, another site and back: the drawing, the artist and Undo are there each time.
- A private link opens with its artist and manner. An unknown artist becomes Van Gogh, an unknown manner the artist's first, a mix of 999 percent the largest there is. A damaged one leaves the own drawing alone (but says nothing, see finding 23).
- The longest private link the site makes (up to 90,000 characters; tried with 88,702): every stroke is there. For anything longer the dialog says "This drawing is too large for a link. Publish it instead."
- The same link pasted twice into an open studio.

**Gallery and sharing**
- Titles: empty or only spaces becomes "Untitled"; 500 letters become 60, a name 40; Hebrew, Arabic, flags and emoji arrive as they were written; HTML is shown as text and puts no picture into the page; only invisible letters: "Give your drawing a title."; "Sunset.art": "cannot hold a link"; "3.5 cats", quotes and slashes are fine.
- Double click, triple click and Enter held down on "Publish": one painting.
- Publishing while the server answers 413, 429 or 500, or the line is cut: one sentence, the drawing stays, the next press works. 429 says how long to wait.
- Love twice, in two tabs and after a reload: counted once. "Most loved" in pages of 24 while others love: 48 paintings, each of them once.
- Report: the same visitor again counts once; after three visitors the painting is hidden. A page that is open meanwhile says "This drawing is not here. It may have been taken down.", and Download still works there.
- Take down: with a wrong key "This key does not belong to this drawing."; without a key there is no button; after an error the second press works.
- The gallery or an artwork that does not load (500, 429, cut, empty or half an answer): "The gallery didn't load" or "This painting didn't load", and "Try again" brings it.
- File names of downloads: slashes, colons, a dot at the beginning, `CON`, a title of 60 emoji, marks that turn the direction of writing, no title at all: always a harmless name. The picture (2500 x 2000, 13.7 MB) arrives also when the dialog is closed or the page is left meanwhile.
- "Watch it being made": nine quick presses, back, forward, leaving in the middle: the sheet is complete, no errors.
- A wall of 1,000 drawings: "Show more" 41 times in five seconds, 1,000 different cards, then the button is gone. The page grows from 5 to 17 MB. After a jump into the middle everything in view is painted within a second, after a fling to the end within half a second.
- A filter without paintings: "Nothing in the manner of Monet yet." with a button "Show all" that works.

**Engine and devices**
- No WebGL 2, studio opened directly: an apology, and the strokes stay.
- Graphics lost and given back: painted again within a second, with the strokes drawn meanwhile. (The paper is another matter: finding 9.)
- 100 changes of artist in one or two seconds, and a change of artist or manner in the middle of a stroke: the last choice is painted, the stroke stays whole.
- A hidden tab: nothing is painted while nobody looks; everything is there on return, also after a change of artist just before leaving.
- The painter's script nine seconds late: the paper is usable after 0.7 s, and what was drawn meanwhile is in the painting when it comes.
- A bad mobile line (400 kbit/s) and a phone four times slower: drawing after 4.9 s, the painting after 15.6 s, nothing lost.
- To another site and back: the page wakes up as it was, with Undo, and paints on.
- Reduced motion: the painting stands completely still, and nothing draws by itself.
- Windows of 320x568 at 2, 390x844 at 3, 2560x1440 at 1 and at 2 (a 5K screen, paper and painting of 2496 pixels): painted, 31 frames a second or more.
- One minute of drawing, changing artists and walking through gallery, artworks and masters: the page went from 4 to 5 MB, the painter from 8 to 11 MB, with 7 more elements and one more listener. On the graphics chip nothing piles up: 109 textures, 81 frame buffers and 67 programs after the first round through all artists, after the fifth, and after two visits to the gallery.
- 190 made-up pictures, 117 random drawings and every tool with 13 odd shapes in three sizes, for all five artists: no error.
- Full drawings (1,500 dots, trembling lines, sprays, curls), as long as ink and fills stay below their limits: they can be saved and read back.
- A page that the browser translates (every text replaced under the site's feet): drawing, removing a guess, changing artist and manner, Clear, Undo, sharing, publishing, filters, love, "Watch it being drawn", report and remix still work. The number of loves stands beside the translated word for a moment.
- Letters of 24 pixels instead of 16 at 1440 and 1024: nothing overlaps. (At 390 see finding 32.)
- A photo or a link dropped on the paper: the page stays.
- WebKit, the engine of Safari: studio, gallery and masters open without errors; strokes are drawn and saved; the wall is painted (18 of 24 pictures after three seconds); Download gives the right picture; "Copy private link" and "Copy link" are allowed. The painting beside the paper did not follow: finding 48. How it is now stands at the end of this list.
- Console: no error and no warning on `/`, `/gallery`, `/gallery?artist=monet`, an artwork, `/masters`, `/privacy`, `/credits` and a page that does not exist (there only the expected 404).

**New after the tested copy** (tried on the copy of 19:25)
- A random hand on the rewritten board, two rounds of up to 90 steps: strokes with every tool, holding still so that a stroke becomes a shape, one to three fingers, Escape and another window in the middle of a stroke, Undo, Redo, Clear. No error, and what is kept is what the paper shows, also after undoing and redoing everything and after a reload.
- A shape made by holding still, pulled far out of the paper or beyond the ink that is left: it is kept, and cut off where the ink ends (tried on the functions, without a browser).
- Without a connection: studio, gallery, an artwork, masters and a wrong address open and say what they cannot do.
- Without WebGL 2 the gallery shows the drawings themselves, and says so.

**The last round** (on the build of 19:50, in Chrome)
- **The video.** A drawing with one dot (3.3 s) and one with 1,000 strokes (16 s to make, 12 s long, 12 MB). A double click begins one film. Stopped after 30 ms; begun and stopped five times; the dialog closed in the middle; begun again at once; saved twice; a second one of the same drawing; begun while the site draws for itself. After closing the dialog the painting goes on. On an artwork's page: Love and Hold still meanwhile, Remix and the gallery in the middle.
- **A browser that makes films badly.** Without an encoder, with one that promises and then refuses, one that breaks off after 40 pictures and one that knows no H.264, the recorder takes over. With neither of them there is no button. The graphics chip lost in the middle: "The video could not be made. Try again.", and the second try works.
- **A painter that hangs** is replaced after 25 to 27 s, three times. The studio says "The painter had to stop. Your drawing is safe. Try again", and the next stroke or another artist brings the painting back. The fourth time it apologises, and "Try again" works. The same in the middle of a film and on an artwork's page.
- **The board.** Strokes that begin on each of the four corner buttons, by mouse, finger and pen, on a wide window and a phone. Two fingers undo and three redo: landing at once or 0.1 s apart, leaving in any order, with nothing to bring back, ten quick taps; four and five fingers do nothing. A second finger while the first one draws. Holding still makes the line straight, two fingers bring back the hand's own line, two more take it away. A second finger, a call and turning the phone while holding. A pen with a palm that lands before it, in the middle, or rests.
- **The large view.** Quick clicks, the key 0, reload, Back, Forward, two steps back at once, Back and Forward six times quickly. On a phone: a tap, turning it there and back; Escape closes the menu first and then the view.
- **Several drawings of one's own**: guest, guest, own, Clear, Undo through all of them, reload in between (apart from findings 50 and 51).
- **Publishing.** Share again, also after Undo and Redo: "hangs in the gallery already". The dialog closed at once, and the server refuses: the studio says "Not published." and that the drawing is safe.
- **The slider behind the round button**: a tap, pulling past the end, a tap on the track, a finger that leaves upwards, a tap elsewhere, turning the phone while it is open; Enter, Space, arrows, Home, End and Escape.
- **"Yours" and love.** One's own paintings are there after a reload, also with rubbish in the browser's memory. A wrong key takes nothing down. Love and taking it back in two tabs, and nine quick presses, count right.
- **An invented visitor** who presses buttons, follows links, draws, goes back and forward and reloads at random: 554 steps, no error, and the studio works afterwards.

**The build of 21:17** (new in it: Settings, a part of the engine in Rust, ink that runs ahead of a finger, a page for a painting of one's own that was reported)
- **Light and dark.** A device in dark mode gets the light site. Dark chosen by mouse, by keyboard, nine times quickly, in the middle of a stroke, together with a change of page. On all seven kinds of page it is there before the program starts. A second tab follows. Rubbish in the memory means light, and without a memory the choice holds until the page is closed. On phones of 320 and 390 pixels the menu lies inside the window, also when the phone is turned meanwhile.
- **Without WebAssembly** the same painting comes.
- **Quick strokes of a finger** with six tools and with the mirror, lifted at full speed, taken away by the phone, or followed by a second finger: the paper is the same after a reload, no pixel differs clearly.
- **A reported painting**: its publisher can take it down for good, also with two quick presses, and once more after a lost answer.
- **The invented visitor** and **the random hand on the board** again: 353 steps and 51 strokes, no error, and what is kept is what the paper shows.

**WebKit, the engine of Safari, on the build of 21:53.** Here we looked at the pictures themselves, not only at the mark that says a painting is there.
- **The painting follows the strokes.** A house, a tree and a sun are painted as what they are, and more strokes change the picture.
- **All five artists come when they are picked,** each in his own hand, without an error. The first time some of them come late, see finding 57.
- **"Watch it being made"** plays, tried with a Monet and a Picasso. Sheet and painting grow together, and the finished picture is there after 9 to 10.5 s.
- **"Make a video"** gives a film: MP4, 5.9 s, 1080 by 1350, 30 pictures a second. Six pictures taken from it show the drawing and the painting growing. After that the studio goes on.
- **The wall** paints every picture in the window, 6 at the top and 9 further down, and each fits its small drawing. **Five artworks**, one of each artist, are painted on their own pages.

## Small things

Seen in the browser, too small for a script of their own. The first five are repaired in the copy of 19:25; the last eight come from the builds of 19:50 and 21:17. On 25 December all of them are repaired but one: the film whose painter hangs.

- Love, Report and "Take it down" fail with "Your drawing is safe", which belongs to publishing (`src/gallery/api.ts:19`).
- If the answer to "Take it down" is lost, the painting is down. The second press says "This drawing is not here" and stays on the page, instead of going back to the gallery (`src/gallery/Artwork.tsx:150`).
- Enter in the title field does not publish (`src/studio/Share.tsx`: the fields are not in a form).
- After publishing, the dialog shows the title as it was typed; the wall shows what the server made of it ("My sky test" for "My&nbsp;&nbsp;&nbsp;sky test"). The answer of the server could carry the title.
- A title is cut after 60 characters by their codes, so a family emoji at the end becomes a single man (`src/studio/Share.tsx:14`; `Intl.Segmenter` counts what a person sees).
- The same drawing can be published twice in a row without a question. (Repaired by 19:50.)
- Back while the menu of manners is open leaves the large view, and the menu stays open.
- A painting taken down in another tab: Share still says "hangs in the gallery already", and "See it there" leads to "This painting isn't here." After that the form is back (`src/studio/hanging.ts:22`; ask there whether the key is still kept).
- On phones the sheet with the slider stays open when the Tab key leaves it.
- One of your own paintings does not load, and the whole list "Yours" says "The gallery didn't load". "Try again" works.
- The answer is lost while a love is taken back: "The love is still there. Try again.", although it is gone. One more press puts it right.
- A painting taken down elsewhere stays under "Yours" for a moment.
- A film that ends because the painter hangs: the studio then says "The painter had to stop" for the drawing on the paper too.
- `/a/constructor` and `/a/toString` tell everybody "You published it, so you can take it down for good". `id in keys()` also finds what every object has (`src/gallery/Artwork.tsx:37`; `Object.hasOwn(keys(), id)` does not).

## Suspicions

Seen in the code or only half proven. No script, because we could not make them happen for certain.

- (Repaired: the second click of two goes nowhere.) **Double click on a link of the menu** enters the page twice if both clicks come before the first has changed the address (`src/app/router.ts:31-43`). Two clicks from a script do it; a real double click on a page that was busy for 0.8 s did not.
- (Not any more: 20,000 random drawings on 25 December gave none, and `tests/any-drawing.test.ts` keeps an eye on it.) **Odd numbers** ("not a number") appear in the painter's shapes in rare mixes of large sprays far outside the paper. Nothing was seen on the painting.
- (Repaired: `useCanvas.ts` listens for a new pixel ratio too.) **A window dragged to a sharper screen** may leave the painting soft: `src/app/useCanvas.ts:12-14` listens for a new size, not for a new pixel ratio.
- **Safari forgets** local storage after seven days without a visit: the drawing, and the keys to take paintings down.
- **Files that failed to load** may not be asked for again before the page is loaded anew in Safari and Firefox, so "try again" for an artist may need a new address. (In WebKit the share dialog opens although its file broke off once.)
- (Repaired: a sentence says what is missing.) **No JavaScript:** there is no `<noscript>`; the paper looks usable and does nothing. The same for browsers older than the build is made for (Chrome 123, Safari 17.5, Firefox 128).
- (Not a worry: the clock stands still while the picture sleeps, and that begins after 45 quiet seconds.) **A studio left open for a week** (a kiosk, an exhibition): the painter's clock only counts up, and in the shaders it loses its fine steps after some days of movement, so that living pictures would begin to jerk.
- **A stroke that begins at the left edge of a phone** may be taken for "back" by the phone.

- **The new pace of the live picture** (`watch()` in `src/engine/session.ts`, only in the source so far). We ran that function with 288 invented mixtures of display and graphics chip: nothing flickers, and nothing stays coarse for no reason. A phone that shows 30 pictures a second has its whole picture back after about 3 s. One gap: if the first seconds are slow whatever the size (100 ms a picture on a busy computer), the function takes that for the beat of the display. A chip that then needs 50 ms for a whole picture stays at 20 pictures a second, although a smaller picture would give 56. Setting `beat` and `before` back where `care` is set back, at a new artist and a new size, would close it.

## What was not tested

Firefox. Safari itself (only its engine, without a visible window). Real phones, tablets, pens and trackpads, and what a phone itself does with three fingers. Several visitors at once. The visit without a connection (`src/app/sw.js`) came into the project after the tested copy and starts by itself only on https; we started it by hand on this computer: studio, gallery, an artwork, masters and a wrong address all open and say what they cannot do (but see finding 47). A server that is killed, a full disk, a damaged database: another chat does that.

## What this means for the release plan

Lines of `docs/RELEASE.md`, and the findings that stood in the way. In bold: still open in the source of 22:24.

| Line | Findings |
|---|---|
| "Reload, back, forward and coming back from the gallery keep the drawing" | 1, 4, 5, 6, 7, 8, 51, 49 |
| "Undo and redo survive everything, including Clear and opening somebody else's drawing" | 2, 5, 50, 49 |
| "No WebGL2, no OffscreenCanvas, lost graphics context, blocked storage, no clipboard, gallery server down, slow network: each has a tested, friendly outcome and never loses the drawing" | 6, 9, 10, 11, 13, 14, 18, 19, 20, 22, 23, 24, 25, 26, 27, 30, 31, 45, **55** |
| "Damaged links, oversized drawings and hostile data cannot crash the page or the server" | 1, 15, 23 |
| "A 1500-mark drawing still draws smoothly" | **28** (measure again on a quiet machine) |
| "First painting visible within 1.5 s, cold, on this laptop" | **34** (measure again on a quiet machine) |
| "Chrome, Safari and Firefox engines; desktop, tablet and phone widths" | 48, 9, 32, 33, 40; Firefox was not tested |
| "Mouse, touch, pen with pressure, keyboard only" | 16, 17, 29, 41, 43, 52 |
| "publisher can remove their own" | 6, 11, 38 |
| "No console errors or warnings on any page" | holds when nothing goes wrong; not with 7, 18, 20, 44 |
