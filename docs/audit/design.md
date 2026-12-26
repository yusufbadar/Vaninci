# Design, usability and accessibility of Vaninci

24 December 2026. 58 findings: **9** keep someone from doing what they came for, **39** get in the way, **10** are polish.

**What was tested:** the built copy of 16:42, in Chrome 159 without a window, on servers of our own with 24 drawings on the wall. Seven slices were looked at by Sonnet 5.6 helpers; every finding below was then checked again by the lead, on the page itself or on the picture that proves it. File and line numbers are those of 16:42.

**Tested again:** the project went on while we looked. We built it anew in a scratch folder several times and went through the findings again there. The last finished build we went through was that of 21:17; what changed after it was tested in builds of our own, of the project as it stood at 21:40, 21:55, 22:11, 22:37 and 22:51.

**Measured against:** the skill `ui-ux-pro-max` (its rule names are in *italics*), `docs/DESIGN.md`, `docs/research/design-rules.md` ("design-rules" and the section), and WCAG 2.2. Where they disagree, Vaninci's own rules win. The look itself was not up for debate, and how the masters paint was not judged.

**Repairs:** "tried" was laid over the real page in the browser and looked at; "tried in a build of our own" is real code that was compiled and tested. Everything else is a proposal.

**Since then (25 December).** The studio opens blank on both sides now. The doodle that drew itself is gone, and with it B3, B28 and the third answer further below. B38, B39, C4 and C10 are repaired, and `tools/smoke.mjs` knows the new words. Open: only the contact address (C8), which the owner has to choose. Our own sketches on the page of the masters are plain pencil, and the 24 on the wall keep their colours.

**How things stood in the project on 24 December at 22:59.** The builders repaired while this was written, and took over the code that this report proposed: 53 of the 58 findings are done, and 2 more for a part. Open, wholly or in part: B38, B39, C4, C8, C10. "Repaired, tested" means that we went through it again after the repair and it holds. The findings themselves describe the copy of 16:42 unless they say otherwise. The numbers are those of the earlier versions; new findings stand at the end of their group.

**New in this version:** the light look for everybody, Settings and the graphite, gone through from the start on every page and in every rare state, at 1440, 768, 390 and 320 px and down to a window enlarged to 400 percent. That gave B38, B39 and C10; what holds is under "Checked and found good". The dark look was gone through on a build of the project of 21:55, the light one on that of 22:11, and there 27 of our earlier checks ran once more: nothing that was repaired has come back.

**One patch is waiting.** What is open in code stands in its finding; all of it together is `design-dark.patch`, in the notes folder that these sessions share. We built it into the project of 22:17 and again into that of 22:37: types, all 34 steps of `npm run smoke`, every menu and every message hold. `design-round2.patch` is done. It has been in the project since 21:35:56, with the repair for A9, the last rows of C6 and C8, and the ten points of Round 2.

**The project's last look before a release stops at an old word.** `npm run smoke` ends with "1 of 34 are wrong. This build must not go out." on the project of 22:11, although publishing works, and the line is still the same at 22:58: `tools/smoke.mjs:212` waits for "on the wall", and since 21:40:58 the dialog says "It is in the gallery". It has to be `await until('in the gallery', 'dialog[open]')`. The other 33 steps pass.

**Two mistakes of this report.** The line it first proposed for the tray on very wide screens (C3) cut the pencil in half at 1440x900, and stood in the project for a while; the builders have replaced it by a grid of their own. And its earlier versions said that the letter keys work on the paper only; that was wrong (C9).

The edge-case session reports on lost drawings, on an absent painter and on menus pressed before the program is there (`docs/audit/edge-cases.md`); this report only says how those moments look and read.

## The three that matter most

Everything that kept somebody from doing what they came for (A1 to A9) is repaired. What is open, sorted by how much a visitor would notice:

1. **In Settings a second press is lost** (B38). Whoever tries Dark and at once Light again keeps the dark page, and the menu closes. One line, tested.
2. **A link to one of the 24 first paintings shows the card of the home page** (C4). Those are the paintings people will send around first. The code is there, the pictures are missing: `npm run shot -- --seeds --link`, after the last change to the painters.
3. **On small phones the message that something went wrong is cut off, and "Try again" lies under the painters** (B39). It is rare, but then it is all one has. An iPhone SE is one of these phones. One rule of CSS, tested.

After these, smaller: light tiles on the dark wall for about a second (C10); a menu that stays open when the Tab key leaves it (C10); "The painter is on the way…", 4 px too wide on each side on the smallest phones (B39); the rim of the darkest paints in the dark tray (C10). And whoever wants to write to somebody about privacy finds no address until `VITE_CONTACT` is set for the build (C8).

No visitor sees these, but they are open too: section 3 of `docs/research/design-rules.md` (C10) and the old word in `tools/smoke.mjs`. And one point is for the owner to decide: the coloured doodles on the wall (C10).

**The heaviest of the repaired ones**, to be looked at first on real devices before the site opens: nobody could publish on most iPhones, or in a 1280x585 window (A2); on the wall most Van Goghs showed another painting (A9); on phones, what the painter sees and the slider lay below the edge of the window (B2), and "back" from the large painting left the studio (B24). And one that the edge-case session found: in Safari's engine, and so on every iPhone, the painting did not follow the drawing. The repair is in the project since 21:49:55. We drew a house in that engine on a build of 21:55: Van Gogh paints it, and Picasso after him.

**The new look, in three answers** (1440x900 and 390x844 in light and dark, 320x568 in light, on the project of 22:51).

- *Does the dark version feel calm and of one piece?* Yes. Bar, tray, menus, dialog and glass are one family of grays, nothing glares, and the white paper is the brightest thing on the page, as the owner wants it. Only the light tiles of the wall fall out of it while the paintings load.
- *Is the Settings menu as clear as it could be?* The design, yes: one word, two small pictures of the site, a ring round the chosen one. The behaviour, not yet: the second press gets lost, and the menu stays open when the keyboard goes on.
- *Is anything on the first screen in a beginner's way?* No. After one second a line draws itself on the paper, after three the painting beside it has turned to night, "Draw something." says what to do, and the first stroke of one's own clears the example away.

## Round 2: a fresh look, as a demanding design lead would take it

All pages at 1440, 768 and 390, light and dark, on the finished build of 19:50. The site was calm and looked finished: the studio, the wall at 1440 and 768, the Masters page and the dialogs held up. These ten points still gave it away, the most visible first.

**All ten are in the project since 21:35:56**, as we proposed them. They had been built and tested in twelve windows from 320x568 to 1920x1080, by keyboard, in high contrast, with letters twice as large, beside a phone's camera and in Safari's engine. On builds of 21:55 and 22:11 we looked at every page again, dark and light, at 1440, 768, 390 and 320: they are there, and the bar, the page and the Settings menu end on one line. "Today" in the pictures and in the numbers is the build of 19:50, "Change" is what was done.

| | What one sees | Where | Change |
|---|---|---|---|
| R1 | **The bar stands on other edges than the page.** The name and the black button hang 40 px further out than everything below them (1440: 24 and 1416 against 64 and 1376; at 1024 it is 16 px). Design-rules 8 gives pages gutters of 64, 40, 24 and 16, and 24 to the studio only. Beside the camera of an iPhone held sideways it is the other way round: the bar makes room, the page reaches 19 to 26 px into that strip (measured at 844x390 and 812x375). [Picture](design/r-header.jpg) | every page but the studio, `src/styles/base.css:46` and `:95-112` | one variable for both: `padding-inline: max(var(--edge), env(safe-area-inset-left)) max(var(--edge), env(safe-area-inset-right))` for `.wrap` and `.bar`, and `--edge` set for `.wrap, .page > .bar` together at each width, 64, 40, 24 and 16. Up to 23rem (368 px) the bar keeps its 12, for want of room. The price: from the studio to another page the name moves 40 px to the right, as it does today above 1440 |
| R2 | **On a painting's page the buttons come last**, after the facts and the doodle. In Safari's window on an iPhone (390x664) Remix begins 112 px below the edge, on an upright tablet at 1100 of 1024. Design-rules 8 has the order title, manner, buttons, doodle, name and date, Report, and "two texts at most above the buttons". [Phone](design/r-phone.jpg), [desktop](design/r-artwork.jpg) | `/a/…`, `src/gallery/Artwork.tsx:129-135` | move `.piece__acts` directly under `.piece__head` (`:122`). Its error line goes with it, so that "Copying was blocked." stands beside the button; Report gets a line of its own |
| R3 | **Five pills of one weight, and an odd one across the bottom.** The eye finds no first step | `/a/…`, `src/gallery/gallery.css:51-52` | Remix across the whole width, the other four in pairs, all as wide as their column (`min(100%, 26.5rem)`), so that they end where the painting or the page ends: `.piece__acts { display: flex; flex-wrap: wrap; }`, `.piece__acts > * { flex: 1 1 calc(50% - var(--space-xs)); }`, `.piece__acts > :first-child, .piece__acts > .film:has(.num) { flex-basis: 100%; }` |
| R4 | **Two rows of controls before the first painting on a phone.** The wall begins at 394 of 664, in the lower half. [Picture](design/r-phone.jpg) | `/gallery`, `src/gallery/Gallery.tsx:94-103` | design-rules 8 has it: "on phones the artist filter is a `<select>`". Two menus in one row, "All artists" and "Newest first"; the wall begins at 334 |
| R5 | **The doodle on a phone's cards is a stamp of 43 px.** That a scribble became this painting is the whole idea, and there nobody can see it | `/gallery`, `src/gallery/gallery.css:8` | up to 40rem: `.picture .picture__paper { inline-size: 34%; }`, that is 59 px |
| R6 | **Privacy and Credits hug the left edge**: at 1440 more than half of the page is empty, and the pages look like drafts. [Picture](design/r-reading.jpg) | `src/styles/base.css:125-130` | from 62rem on the headings stand on the left and the text beside them: `.prose section, .credits > div { grid-template-columns: 16rem minmax(0, 36rem); column-gap: var(--space-2xl); }`. The date of the last change becomes the last line instead of the end of the introduction |
| R7 | **"Manner" twice, with two meanings**: "In the manner of Claude Monet", and below it "Manner: Sunrise" | `/a/…`, `src/gallery/Artwork.tsx:121-123` | once, as on a museum's label: "In the manner of Claude Monet, Sunrise" |
| R8 | **On phones a signature breaks in the middle**: "Vaninci, manner of / Van Gogh" | `/gallery`, `src/gallery/Gallery.tsx:132` | break after the name: name and manner as two `<span>`, and up to 40rem `.card__by > span { display: inline-block; }` |
| R9 | **Where nothing hangs, the page is bare**: one line in the corner of an empty window, for everybody who follows an old link. [Picture](design/r-lost.jpg) | `/a/…` and unknown addresses, `src/app/Lost.tsx:9-13`, `src/gallery/Artwork.tsx:54-59` | an empty sheet in the place of the painting, a link to the studio, with the studio's own words: "Draw something." |
| R10 | **The share dialog: two halves, then a whole**, and three captions between them. [Picture](design/r-share.jpg) | `/`, `src/studio/share.css:9-13` | one row for each way out, what it is good for on the left, its button on the right; on phones, and with large letters, the button stands above its words |

Looked at once more and left as they are: the three rows that fade at their ends, the size of the boards at 768x1024, and dialogs in the middle of a phone's screen (design-rules 7 has a sheet from below; that needs a real phone with its keyboard first).

## All findings

| | What a person runs into | In the project at 22:59 |
|---|---|---|
| A1 | A drawing that begins in a top corner of the paper does not arrive (phones and tablets) | repaired, tested |
| A2 | In a low window the share dialog is cut off, and nobody can scroll to "Publish" | repaired, tested |
| A3 | On a phone held sideways one can hardly draw | repaired, tested |
| A4 | Remix, or a friend's link, costs people their own drawing | repaired, tested |
| A5 | A broken private link, or Remix on a painting that has gone, opens something else without a word | repaired, tested |
| A6 | A link to one artist's paintings, or a reload, shows everybody's paintings under his name | repaired, tested |
| A7 | In high contrast mode the paint box is blank | repaired, tested |
| A8 | Who enlarges the page because they see badly gets a smaller paper | repaired, tested |
| A9 | On the wall most Van Goghs show another painting | repaired, tested |
| B1 | On upright tablets the slider lies below the window's edge | repaired, tested |
| B2 | On phones, "The painter sees" and the slider lie below the window's edge | repaired, tested |
| B3 | The paint box changes under the hand while the artists take turns | repaired, tested |
| B4 | Without 3D graphics the gallery is a wall of empty boxes, and nobody says why | repaired, tested |
| B5 | On its own page a painting moves for 45 seconds, and nothing stops it | repaired, tested |
| B6 | A painting that was taken down still hangs on the wall | repaired, tested |
| B7 | The drawn tools are too pale in light mode | repaired, tested |
| B8 | Scrolling past the size or the slider with a finger changes it | repaired, tested |
| B9 | On phones, half of the paints and the way back are out of sight | repaired, tested |
| B10 | If the share dialog does not load, the whole studio disappears | repaired, tested |
| B11 | If an artist's code does not arrive, the wrong master goes on painting under his name | repaired, tested |
| B12 | On phones the whole gallery slides sideways | repaired, tested |
| B13 | When the gallery does not answer, the site says the wrong thing or nothing | repaired, tested |
| B14 | "Drawn by hand, by people who say they can't" stands over 24 drawings that a script made | repaired, tested |
| B15 | Three controls that carry the whole idea do not say what they do | repaired, seen |
| B16 | On phones the gallery cuts names in the middle | repaired, tested |
| B17 | "Copy private link" does not say who can open it | repaired, tested |
| B18 | One's own title is glued to the suggested one | repaired, tested |
| B19 | On a small laptop a painting is never whole on its own page | repaired, tested |
| B20 | A menu stays open over the paper while one draws | repaired, tested |
| B21 | With the arrow keys, the Shapes menu opens by itself and stays open | repaired, tested |
| B22 | Paints, artists and capsules are smaller for a finger than the site's own rule | repaired, tested |
| B23 | Without JavaScript the studio looks ready and does nothing | repaired, tested |
| B24 | With the painting in large, the phone's "back" leaves the studio | repaired, tested |
| B25 | "You can take it down later from this browser", but nobody can find it again | repaired, tested |
| B26 | With the keyboard one draws into other people's paintings without wanting to | repaired, tested |
| B27 | On a laptop only the first three things "The painter sees" are there, and a mouse cannot get to the others | repaired, tested |
| B28 | Opening "Share" too early leaves half a doodle behind for good | repaired, tested |
| B29 | On phones, "Watch it being made" plays where nobody sees it | repaired, tested |
| B30 | Close the share dialog, and it has forgotten everything: my title, and whether the painting hangs | repaired, tested |
| B31 | The form in the share dialog is not one: Enter does nothing, and a refusal does not say which field it means | repaired, tested |
| B32 | After many a step the keyboard stands nowhere, and a screen reader hears nothing | repaired, tested |
| B33 | On tablets the words under "How it works" stand under the wrong pictures | repaired, tested |
| B34 | The paper does not show that the keyboard stands on it | repaired, tested |
| B35 | With large letters the painters' names are cut in half | repaired, tested |
| B36 | The two menus of the studio do not answer the arrow keys | repaired, tested |
| B37 | A line of one's own drawing can stay on the paper under somebody else's | repaired, tested |
| B38 | In Settings a second press is lost, and the menu slips behind the painting | **open**, the repair is tested |
| B39 | On small phones the words that something went wrong are cut off, and "Try again" is covered | **open**, the repair is tested |
| C1 | On the narrowest phones "Masters" disappears under the button, and the manners lose their last words | repaired, tested |
| C2 | The wall jumps when the paintings arrive | repaired, tested |
| C3 | On very wide screens parts drift away from each other | repaired, tested |
| C4 | The browser's own frame does not match the pages | repaired, tested; only the cards of the 24 first paintings are **open** |
| C5 | From the first page there is no way to Privacy and Credits | repaired, tested |
| C6 | Small things that sit a little off, or stay quiet | repaired, tested |
| C7 | After Share has been opened once, the line in the footer grows and turns black | repaired, tested |
| C8 | Small words that puzzle, contradict each other or promise a little too much | repaired, seen; only the contact address is **open** |
| C9 | Dictated words change the tool and the painter | repaired, tested |
| C10 | Small things of the new look: light for everybody, dark in graphite | **open**, the repairs are tested; one row is for the owner to decide |

## A. Keeps someone from doing what they came for (9)

### A1. A drawing that begins in a top corner of the paper does not arrive (phones and tablets)
- **Person:** On a phone I put the sun where every child puts it: top right. Nothing is drawn, the page slides away under my finger, and if I only touch the spot, Clear wipes my paper. A line that passes under the buttons is drawn and painted, but a piece of it is missing on the paper.
- **Where:** `/`, every size, light and dark. The four buttons lie on the paper and keep every touch for themselves. How much of the paper they block: 390x664 (what Safari leaves of an iPhone 14) 62 % of the width of the top fifth; 390x844 the corners 1.7 to 26 % and 74 to 98 % wide, down to 17.5 %; 768x1024 the outer 20 % down to 13 %; at 1440x900 only the 40 px buttons themselves. `src/studio/Paper.tsx:18-25`, `studio.css:24-38` (line 36 is the white patch that hides the ink), `board.css:4` (`touch-action: none` covers only the ink, so the page scrolls when a finger starts on a button).
- **Picture:** [the sun before and after, and the gap in a line](design/a1-corner-strokes.jpg)
- **Rule:** design-rules 8, "`touch-action: none` on the paper only" and "Ink works at once"; checklist *gesture-conflicts*.
- **State at 19:50:** repaired and tested by finger at 390x664: a sun that begins on "Clear" is drawn, and a tap on "Undo" still takes a stroke back.
- **Fix, as proposed** (tried in the browser at 390x664: the same sun is drawn, recognised and painted, and a tap on Undo still undoes): a button takes a tap, everything longer is a stroke.
  ```tsx
  // Paper.tsx: on both <div className="corner …"> elements
  const from = useRef<PointerEvent | null>(null)
  const corner = {
    onPointerDown: (e: React.PointerEvent) => { from.current = e.nativeEvent },
    onPointerMove: (e: React.PointerEvent) => {
      const a = from.current
      if (!a || a.pointerId !== e.pointerId || Math.hypot(e.clientX - a.clientX, e.clientY - a.clientY) < 6) return
      from.current = null
      // the paper takes the pointer over, so the button never sees a click
      sheet.current!.querySelector('.ink')!.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerId: a.pointerId, pointerType: a.pointerType, isPrimary: a.isPrimary, button: 0, buttons: 1, pressure: a.pressure, clientX: a.clientX, clientY: a.clientY }))
    },
    onPointerUp: () => { from.current = null }, onPointerCancel: () => { from.current = null },
  }
  ```
  ```css
  /* studio.css */
  .corner { touch-action: none; }
  /* line 36, instead of the white patch: the ink stays visible, the icon keeps a white edge */
  .quiet:not([aria-pressed="true"]) { background: none; filter: drop-shadow(0 0 1px #fff) drop-shadow(0 0 2px #fff) drop-shadow(0 0 2px #fff); }
  ```

### A2. In a low window the share dialog is cut off, and nobody can scroll to "Publish"
- **Person:** I turn my phone on its side to show the painting, press Share, and see "Title" at the lower edge. No name, no Publish, and swiping does nothing. On an upright phone the button is there, but when the gallery refuses my title, the reason stands below the edge: I press and press, and nothing seems to happen.
- **Where:** `/`, the share dialog, light and dark. On its side (844x390, 844x330) a phone shows neither the name field nor Publish, and two swipes move nothing. On small phones as their browser shows them (375x553, an iPhone SE; 360x560, many Android phones) Publish is cut in half and the reason for a refusal is not to be seen at all. At 390x664 the second line of the reason is cut. A laptop zoomed to 150 percent (911x433) hides Publish too. At 1366x650 everything just fits.
- **State at 18:05, measured in a build of our own: worse.** With "Make a video" the dialog has grown by another 80 px. At 390x664 (every iPhone 12 to 16 in Safari) and at 1280x585 **nobody can reach "Publish" any more**; at 1366x650 and at 390x844 the reason for a refusal is out of sight. On a laptop of 1280x800 enlarged to 200 percent the dialog ends at the word "Title". Only at 1440x790 and above does everything fit. Measured again at 19:07: "Publish" still cannot be reached at 390x664 and 1280x585, and at 1366x650 and 390x844 the reason for a refusal is still cut off. With the two lines below, all of it is in reach again in every one of these windows.
- **Cause:** `src/studio/Share.tsx:69` puts its content straight into the library's `Dialog`, which grows to 75 percent of the window at most and clips the rest (`max-height: 75dvh`, `overflow: hidden`); the part of the library that scrolls (`Layout`) is not used.
- **Picture:** [390 x 664 and 1366 x 650 at 18:05, after a refused title, and the first one repaired](design/a-dialog-cut.jpg)
- **Rule:** design-rules 7: "`max-height: 90dvh`", "An error says what happened"; WCAG 1.4.10 *Reflow*; checklist *error-placement*, *orientation-support*.
- **State at 19:24, and again at 19:50:** repaired and tested: "Publish" can be reached in all six windows, from 390x664 to 1920x970, the heading stays, the rest scrolls, and the reason for a refusal stands at its field.
- **Fix, as proposed** (tried as real code in a build of our own, in six windows: at 390x664, 390x844, 1280x585, 1366x650, 1440x790 and 1920x970 "Publish" and the whole reason are in view, and the title of the dialog stays in place): in `src/studio/share.css`
  ```css
  .share { min-block-size: 0; overflow-y: auto; overscroll-behavior: contain; }
  .share .share { min-block-size: auto; overflow: visible; }      /* the form of 19:06 inside it */
  ```
  in `Share.tsx:69` `maxHeight="calc(100dvh - 32px)"`, and bring the reason into view when it comes: `useEffect(() => { if (error) sorry.current?.scrollIntoView({ block: 'nearest' }) }, [error])`, with `sorry` on `.share__error`.

### A3. On a phone held sideways one can hardly draw
- **Person:** I turn my phone to get more room and get less. The paper is as big as a matchbox, the nine tools are squeezed into a grey stripe I cannot hit, four paints and the colour wheel are cut off and cannot be scrolled to, and the two glass buttons on the painting lie on top of each other.
- **Where:** `/`, phones on their side, light and dark. 844x390: paper 223x178, tools 11 px wide each, colour wheel at x=504 while the tray ends at 415. 844x330 (what Safari leaves): paper 148x118, tools 3 px, "Saint-Rémy" reads "Sain", and a tap on it holds the painting still instead, because the other capsule lies over it. 667x375: tools 9 px. 932x430: 17 px. `studio.css:9` counts the tray's height, but nothing gives the tray a width of its own (`:99-104`, `overflow: clip`).
- **Picture:** [as it is and with the repair](design/a2-phone-sideways.jpg)
- **Rule:** design-rules 8: "A phone on its side keeps the boards side by side, 303 wide; give it the six phone slots too"; 6: 44 px targets; WCAG 2.5.8.
- **State at 19:24, and again at 19:50:** repaired and tested: with a simulated notch and home bar at 852x393 nothing lies under either of them, and the tray ends 25 px above the edge.
- **Fix, as proposed** (tried at 844x390, 844x330, 740x320, 667x331 and 932x380: paper 333x266 instead of 223x178, at 844x330 258x206 instead of 148x118; tools 34 to 39 px wide; every paint and the colour wheel in reach; the glass buttons 25 px apart or more, 12 px at 740 wide; with a simulated notch and home bar at 852x393 the paper is 320x256 and nothing lies under either): one tray in one row under both boards; what the painter sees and the slider follow below it, one short scroll away.
  ```css
  /* studio.css, after the rule for phones (line 194) */
  @media (min-aspect-ratio: 1/1) and (max-height: 30rem) {
    .studio { grid-template-rows: 44px minmax(0, 1fr); }
    .bar { block-size: 44px; }
    .easel { --under: 60px; --w: min((100% - var(--space-md)) / 2, (100dvh - 44px - var(--under) - max(20px, env(safe-area-inset-bottom) + 12px)) * 1.25); align-content: start;
      grid-template: "paper painting" auto "tray tray" var(--under) "strip strip" auto / minmax(0, var(--w)) minmax(0, var(--w));
      gap: var(--space-xs) var(--space-md); padding: 0 var(--space-md) var(--space-md); }
    .tray { display: flex; justify-content: space-between; justify-self: center; inline-size: min(680px, 100vw - 32px); padding-inline: var(--space-sm); }
    .tools { flex: 0 1 352px; min-inline-size: 0; }
    .paints { flex: none; align-self: center; margin: 0; padding: 0; gap: var(--space-sm); background: none; box-shadow: none; }
    .paints__box { display: grid; grid-template-columns: repeat(6, 22px); gap: 6px; }
    .paint { inline-size: 22px; block-size: 22px; }
    .width { flex: none; inline-size: 76px; }
  }
  ```

### A4. Remix, or a friend's link, costs people their own drawing
- **Person:** I have been drawing for half an hour. I look at the gallery, press Remix on a painting, play a little and close the tab. Next day my drawing is gone for good. Opening a private link that a friend sent does the same. Nobody warned me, and the privacy page says: "Your drawing is saved in this browser, so that it is still there when you come back."
- **Where:** `/`, every size. Proven twice at 1440x900: my drawing (438 bytes) is replaced in the browser's storage by the remixed one (1734 bytes) after a third of a second; after closing and coming back Undo is grey. `src/studio/session.ts:180-186` lays the guest's drawing on top, `:46-55` saves it over your own.
- **Picture:** [mine, after Remix, and the next day](design/a3-own-drawing-lost.jpg)
- **Rule:** checklist *undo-support* and *confirmation-dialogs*; the privacy page's own promise.
- **State at 19:13, and again at 20:12:** repaired and tested (the edge-case report found the same, `docs/audit/edge-cases.md`, 2): `src/studio/keep.ts` keeps the visitor's drawing in a second place, the paper says "Your own drawing is one Undo away.", and Undo brings it back, after Remix and after a friend's link, also when the page was left in between. Rarer ways to lose it are in the edge-case report.
- **Fix** (in the project already): when somebody else's drawing takes its place, the visitor's own goes onto a pile below it, and each Undo brings back the next one (`src/studio/keep.ts`, `vaninci:under`).

### A5. A broken private link, or Remix on a painting that has gone, opens something else without a word
- **Person:** A friend sends me her drawing, but the chat cut the link in half. I see a little house and a moon and think that is what she drew. A full stop or a bracket that slipped in behind the link is enough. Or I press Remix on a painting that was taken down a minute ago, and get the example, or my own old drawing.
- **Where:** `/#d=…` and `/?remix=…`, 1440x900 and 390x844. `guest()` in `src/studio/session.ts:92,99,102` answers "nothing" in all three cases (damaged link, painting gone, gallery away), and the studio opens as usual.
- **Picture:** [a cut link opens the example](design/a4-broken-link.jpg)
- **Rule:** design-rules 9, "An error says what happened, what is safe and what to do next"; checklist *error-clarity*, *error-recovery*.
- **State at 19:13, and again at 19:50:** repaired and tested: a full stop or bracket behind the link no longer matters, and the paper says "This link is damaged. Ask for it again.", "The painting to remix was taken down." or that it did not arrive. The first version of this note ran down the paper of a phone as a column of nine lines ([seen here](design/a4-new-note.jpg)); that is put right too.
- **Fix** (in the project already): `guest()` in `src/studio/session.ts:140-147` answers with one of three sentences instead of nothing, and whatever slipped in behind the link is left out when it is read.

### A6. A link to one artist's paintings, or a reload, shows everybody's paintings under his name
- **Person:** A friend sends me the address of the Monets. "Monet" is marked, and the first two paintings are a Van Gogh and a Picasso. I choose Monet myself, reload, and the wrong ones are back. "Most loved" is the same: the button says so, the newest hang there (seen by the helper).
- **Where:** `/gallery?artist=…` and `/gallery?sort=loved` whenever the page is loaded and not reached from inside the site; every size, light and dark; still so at 18:05, repaired and tested at 18:36. The server sends the right wall along with the page. But the page has already asked for the ordinary one, and that late answer replaces it (`src/gallery/Gallery.tsx:30-41`: the branch with `boot` does not raise `turn.current`).
- **Picture:** [the link to Monet, today and repaired](design/a-filter-link.jpg)
- **Rule:** design-rules 8, gallery: filter and order "live in the URL"; checklist *deep-linking*, *state-preservation*.
- **State at 19:50:** repaired and tested: a link to Monet shows four paintings by Monet and marks his name; a link to the most loved shows them in that order.
- **Fix, as proposed** (tried in a build of our own at 1440, 390 and 320: Monet's wall shows his four paintings, Michelangelo's only his), `Gallery.tsx:33`:
  ```tsx
  if (sent) { turn.current++; sent.items.forEach(meet); setWall({ ...sent, state: 'ready' }); return }
  ```

### A7. In high contrast mode the paint box is blank
- **Person:** I use Windows with high contrast because I see badly. The place for the paints is empty. So are the size control and the slider from Faithful to Masterful. Nothing shows which painter, which tool or which name in the gallery is chosen, and "Share", "Remix" and the names of what the painter sees look like plain text. In the dark kind, Undo, Mirror and Clear are white on the white paper.
- **Where:** `/`, `/gallery`, `/a/…`, every size, in light and in dark high contrast; still so at 19:13. The site draws paints, sliders, rims and chosen marks with backgrounds and shadows, and this mode takes both away; only the glass has a rule for it (`src/ui/glass.css:15`). Seen in Chrome's simulation, not on a real Windows machine.
- **Picture:** [the studio today and repaired](design/a-forced-colours.jpg)
- **Rule:** WCAG 1.4.1, 1.4.11; design-rules 11; checklist *color-not-only*.
- **State at 19:24, and again at 19:50:** repaired and tested, in light and in dark high contrast: paints, size, slider, tools, painters, tabs, buttons and dialog are there, and one sees what is chosen. Undo, Mirror and Clear can be read on the white paper. Only the page one is on is not marked in the header (a row of its own in C6).
- **Fix, as proposed** (tried as real code in a build of our own, in light and in dark high contrast: studio, menu of manners, share dialog, gallery and one artwork; everything one can choose is there again, and one sees what is chosen):
  ```css
  /* studio.css */
  @media (forced-colors: active) {
    .board { outline: 1px solid CanvasText; }
    .paper, .paint, .well, .slider, .width, .seg__lens, .tool__art { forced-color-adjust: none; }
    .paint { outline: 1px solid CanvasText; }
    .paint[aria-checked="true"] { outline: 3px solid Highlight; outline-offset: 2px; }
    .tool[aria-checked="true"], .shape[aria-checked="true"] { outline: 2px solid Highlight; outline-offset: -2px; }
    .seg__lens { background: Highlight; color: HighlightText; }
    .chip { border: 1px solid ButtonText; }
    .width::before { background: CanvasText; opacity: 1; }
    .slider::-webkit-slider-runnable-track { background: linear-gradient(to right, Highlight var(--v), GrayText var(--v)); }
    .slider::-webkit-slider-thumb, .width input::-webkit-slider-thumb { background: Highlight; box-shadow: 0 0 0 2px Canvas; }
  }
  /* base.css */    @media (forced-colors: active) { .pill, .pop, .tip { border: 1px solid ButtonText; } }
  /* gallery.css */ @media (forced-colors: active) { .tab:has(:checked) { outline: 2px solid Highlight; outline-offset: -2px; } .pick select { border: 1px solid ButtonText; } }
  ```

### A8. Who enlarges the page because they see badly gets a smaller paper
- **Person:** I set my browser to 200 percent, as I do everywhere. The letters grow, but paper and painting shrink to stamps, the paints disappear except for half of one, the slider has no length, and the painters' names cover the painting.
- **Where:** `/`, light and dark, laptops enlarged to 200 percent. 1280x800 becomes a window of 640x400: paper 120x96, room for the paints 10 px, slider 0 px. 1366x768 becomes 683x384: paper 215x172, the two capsules on the painting lie on each other. The width of the boards is worked out from the height of the window, so that nothing ever has to scroll (`src/studio/studio.css:9`).
- **Picture:** [1280 x 800 at 200 percent, in the tested copy, at 18:36, and repaired](design/a-zoom.jpg)
- **Rule:** WCAG 1.4.4 *Resize text*, 1.4.10 *Reflow*; checklist *dynamic-type*.
- **At 19:13, repaired for the most part.** The rule for phones on their side (`src/studio/studio.css:193`, A3) helps here too. At 640x400 the paper is 296 px wide instead of 120, at 683x384 it is 318 instead of 215, and every tool and paint is in reach. Two things were left:
  - 1280 at 200 percent is 640 px, exactly the 40rem at which the phone's rules still apply as well. So the slider is a stub of 29 px, and the ring round the black paint is cut off.
  - From 300 percent (427x267, 320x256) the paints lie over the tools, which have 12 px of room left at 320, and the two capsules on the painting cover each other. The smallest width of 240 px that the boards were given at 19:02 does not help here: two of them do not fit side by side into 427 or 320.
- **State at 19:24, and again at 19:50:** repaired and tested: at 640x400 the paper is 296 px wide and the slider 160, at 427x267 and 320x256 the paper is 280 px wide, every tool and paint is in reach, and in the dialog one can scroll to "Publish".
- **Fix, as proposed** (tried as real code in a build of our own: at 640x400 the slider is 160 px long again and the ring whole; at 427x267 and 320x256 the paper is 280 px wide, every tool and paint is in reach, and the share dialog scrolls), in `src/studio/studio.css`:
  ```css
  /* :193, a phone on its side: only where there is room for one row */
  @media (min-aspect-ratio: 1/1) and (max-height: 30rem) and (min-width: 35rem) {
    /* as today, and: */
    .paints__box { overflow: visible; }
    .freedom, .slider { flex: none; }
    .slider { inline-size: 160px; }
  }
  /* :173, narrower than that: as on an upright phone, and the page may scroll */
  @media (max-aspect-ratio: 1/1), (max-width: 34.99rem) { … }
  /* and there the boards keep a size one can draw on */
  @media (max-width: 34.99rem) and (max-height: 30rem) { .easel { --w: min(100%, 17.5rem); } }
  ```

### A9. On the wall most Van Goghs show another painting
- **Person:** I press Van Gogh to see all his paintings. "Sunflowers" is a night with stars. "The mountain behind the house" is the same night. "Rainbow after school" is the night with a pale rainbow across it, "Storm over the wheat" is two paintings at once. Only the small drawings in the corners are right. If one of these were mine, I would think the gallery had mixed it up.
- **Where:** `/gallery`, every size, light and dark, every time (five visits out of five). Without the filter "Sunflowers" and "The mountain behind the house" are wrong, with the filter Van Gogh all four that come after the first. New since 19:24, when all 24 were right; still in the project at 21:18.
- **Cause:** new after 19:24, a Van Gogh keeps the picture before, so that one scene can give way to another (`easel()` in `src/engine/styles/vangogh/hand.ts`). Whether a picture has to be there at once is decided at `src/engine/styles/vangogh.ts:91` by one variable, `begun`, for the whole module. A picture for the wall is rehearsed first, with the same composition (`session.ts:311`). The rehearsal sets `begun`, so the real picture counts as begun already, and the last Van Gogh stays on top of it. What is painted in the studio, its downloads and its link card are not affected as far as the code shows: the manner on show counts as known there, and nothing is rehearsed.
- **Picture:** [the filter Van Gogh, at 19:50 and with the repair](design/a9-wrong-paintings.jpg)
- **Rule:** `docs/DESIGN.md`, Pages: "Cards are painted live from stroke data"; the promise of the page itself, "Doodles, painted five ways".
- **State at 22:11:** repaired. The code below is in the project since 21:35:56. On builds of the project of 21:55 and of 22:37 every one of the 24 cards shows its own painting, on the whole wall and behind each of the five filters. `wall-twins.mjs`, in the notes folder that these sessions share, finds paintings that hang twice and cards without a picture; run it once more after the last change to the painters. On the build of 19:50 it finds six.
- **Fix, as proposed:** remember what was begun for each painter instead of once for all; a rehearsal has a painter of its own.
  ```ts
  // src/engine/styles/vangogh.ts:19, instead of `let begun: Composition | null = null`
  /** The composition painted last, for each painter: a rehearsal has one of its own, and is no beginning. */
  const begun = new WeakMap<Gfx, Composition>()
  // :91 and :92
  const jump = begun.get(g) !== comp && morph >= 1
  begun.set(g, comp)
  ```

## B. Gets in the way (39)

### B1. On upright tablets the slider lies below the window's edge
- **Person:** On my iPad I see "Faithful" and "Masterful" cut in half at the bottom, or not at all. Nothing tells me that a control hides there, and the paper takes every swipe, so I do not find it.
- **Where:** `/`, upright, light and dark. The slider begins at 1008 of 1024 (768x1024), 1164 of 1180 (820x1180), 1178 of 1194 (834x1194), 1117 of 1133 (744x1133). At 1024x1366 it fits. `src/studio/studio.css:179` keeps 104 px free under the tray, but what the painter sees and the slider stand on two lines of 44 px plus gaps.
- **Picture:** [as it is and with the repair](design/b-tablet-slider.jpg)
- **Rule:** the comment in `studio.css:5`, "without ever pushing the tray off the screen"; checklist *viewport-units*, *content-priority*.
- **State at 19:50:** repaired and tested: at 768x1024 the whole studio stands in the window, slider included.
- **Fix, as proposed** (tried at all five sizes: everything stands in the window, the paper gets 7 % narrower): in line 179 write `156px` instead of `104px`.

### B2. On phones, "The painter sees" and the slider lie below the window's edge
- **Person:** My moon is taken for a banana. The site could tell me what it sees and let me correct it, and the slider from Faithful to Masterful is the best toy of all. On my phone I see neither. The edge of a grey capsule at the bottom is the only hint, and the paper, which fills the lower half, takes every swipe.
- **Where:** `/`, upright phones, light and dark: at 390x664 (what Safari shows of an iPhone 14) the capsules begin 10 px above the edge and the slider 28 px below it; the same at 360x640, 430x739 and 320x568. At 390x844 the slider is cut in half. Installed on the home screen the last row also lies partly under the home bar, because the studio leaves no room for it (`padding` in `src/studio/studio.css:187`; the header and the other pages do, `base.css:46,80,92`).
- **Picture:** [390 x 664 today, and with one row](design/b-phone-strip.jpg)
- **Rule:** design-rules 8, studio at 390: boards 303 wide in the 664 that Safari shows, "Chips in a scrolling row, slider behind a button at its end"; `env(safe-area-inset-bottom)` under the last row.
- **State at 19:24, and again at 19:50:** repaired and tested at 390x664, 390x844, 360x640, 320x568 and 430x739: tray, names and the button for the slider stand in the window, the slider works by finger, and its menu closes with the next stroke.
- **Fix, as proposed** (tried as real code in a build of our own: at 390x664, 390x844, 360x640, 320x568 and 430x739 everything stands in the window, the slider behind its button works by finger, and the menu closes when the next stroke begins; the price is a paper 252 wide instead of 285 at 390x664, at 390x844 it stays 358): one row that is always in the window, chips first, and at its end a round button that opens the slider in a popover, with the sentence that explains it (B15).
  ```css
  /* studio.css, in the rule for phones (line 185) */
  .easel { --w: min(100%, (100svh - 52px - var(--under) - 92px) / 2 * 1.25); padding-block-end: max(var(--space-md), env(safe-area-inset-bottom)); }
  .strip { flex-wrap: nowrap; gap: var(--space-xs); }
  .sees { flex: 1 1 0; }
  .strip > .freedom { display: none; }
  .strip__free { display: grid; flex: none; color: var(--color-ink); }   /* outside this rule: display: none */
  ```
  ```tsx
  // Strip.tsx, shown on phones only (the icon is in Icon.tsx already)
  <button type="button" className="quiet strip__free" popoverTarget="free" aria-label="How freely the painter may work"><Icon name="sliders" /></button>
  <Pop id="free" className="free" label="How freely the painter may work" width={300}><Freedom /><p className="t-caption muted">Left: your own lines. Right: the painter adds more.</p></Pop>
  ```

### B3. The paint box changes under the hand while the artists take turns
- **Person:** On my first visit I pick yellow before I draw. While I think about what to draw, all twelve paints change: my yellow is in no place any more, and the black ring has jumped to the colour wheel. If I am just reaching for a paint, another one lies under my finger.
- **Where:** `/`, first visit, every size. The artists change every 4.2 seconds after the opening doodle, and the paints change with them. Picked at 0 s: Van Gogh's box; 8.6 s later Monet's, 12.9 s later Leonardo's. Only choosing an artist, the pause button or the first stroke ends it. `src/studio/demo.ts:19-28`.
- **Picture:** [the same tray three times within 13 seconds](design/b-paint-box.jpg)
- **Rule:** design-rules 7, "The demo doodle draws itself in 5 seconds at most, then holds"; checklist *state-preservation*.
- **State at 19:13, and again at 20:12:** repaired and tested: artist, pause, paint, tool and size all end the parade, it waits while a hand is over the tray, and what was chosen is still chosen nine seconds later.
- **Fix, as proposed:** whoever touches the tray has begun. In the new `demo.ts`:
  ```ts
  const { color, slot, shape, sizes, mirror } = now()
  const stop = watch(() => { const n = now(); if (!mine && (n.artist !== turn || n.color !== color || n.slot !== slot || n.shape !== shape || n.sizes !== sizes || n.mirror !== mirror) || !n.alive) over = true })
  ```
  and skip a turn while the hand is there, before `turn = TURN[…]`: `if (document.querySelector('.tray:hover, .tray:focus-within')) continue`.

### B4. Without 3D graphics the gallery is a wall of empty boxes, and nobody says why
- **Person:** At work (a remote desktop, an old computer, graphics switched off) I open a painting that a friend sent me and see one grey-green rectangle. The gallery is 24 of them. I think the site is broken.
- **Where:** `/gallery` and `/a/…`, Chrome with `--disable-3d-apis`, every size. The sentence "This painting could not be made here." exists (`src/gallery/Picture.tsx:30`), but every picture first waits four seconds for a painter that will never come, one after the other (`back()` in `src/engine/session.ts`): after 5 seconds none of the 24 cards says it, after 9.5 seconds one, after 18 seconds three. In the studio the message is there at once, "This browser can't run the painter. Your drawing is safe.", but it does not say what to do, and the artists, the manner, pause and the slider go on as if they worked; "Download picture" works for five seconds and then says "The picture could not be made. Try again.", which cannot help. The Masters page does it right: "This browser cannot paint, so the pictures stay sketches. Everything else is here."
- **Picture:** [gallery, artwork and Masters without 3D graphics](design/b-no-3d.jpg)
- **Rule:** design-rules 9, "An error says what happened, what is safe and what to do next"; checklist *error-clarity*.
- **State at 19:13, and again at 19:50:** repaired and tested in a browser without 3D graphics: wall and artwork show the drawings themselves and say why, the studio offers a way on, and the share dialog leaves out what cannot work there.
- **Fix, as proposed:** 1. The painter's `failed` reaches every picture at once instead of after four seconds each (today `Picture.tsx` never hears it). 2. In its place the drawing itself on the artist's ground: `drawPaper(ctx, drawing, width)` from `src/engine/paper.ts` needs no 3D graphics. 3. One line under the gallery's heading and beside the artwork, the sentence of the Masters page. 4. Studio: "This browser cannot paint. Your drawing is safe. Try another browser, or switch on graphics acceleration in this one's settings.", and no "Download picture", no artists and no slider as long as nothing can answer them.

### B5. On its own page a painting moves for 45 seconds, and nothing stops it
- **Person:** I want to look at the painting or read the few lines beside it, and the sky keeps flowing. In the studio there is a pause button; here there is none.
- **Where:** `/a/…`, every size, light and dark. Pictures taken after 4, 7, 10 and 16 seconds all differ; it falls asleep only after 45 seconds (`src/engine/session.ts:26`). `src/gallery/Artwork.tsx:69` starts it with `alive: !calm()`, so only visitors who set "reduce motion" in their system get a still one.
- **Picture:** [the page and its buttons](design/b-moves-forever.jpg)
- **Rule:** design-rules 11, "Movement past 5 s can be paused (18)"; WCAG 2.2.2.
- **State at 19:50:** repaired and tested: the button in the corner of the painting holds it still, and the painting stays still.
- **Fix, as proposed:** the studio's own pause button at the top right of the painting: `<button type="button" className="glassy" aria-label={alive ? 'Hold it still' : 'Let it move'} onClick={…}>`, with `engine.options({ …, alive })`, and remember the choice (`now().alive`), so that whoever stopped it in the studio finds it still here too.

### B6. A painting that was taken down still hangs on the wall
- **Person:** I took my painting down because I regret it. The gallery opens, and there it hangs in first place. Did it work? I click it and read "This painting was taken down."
- **Where:** `/gallery`, every size, once "Show more" has been pressed in this visit (24 cards become 26, and stay 26 after taking one down). `src/gallery/Gallery.tsx:38` keeps the old wall whenever it is longer than the fresh list.
- **Picture:** [the wall after taking it down, and the same card opened](design/b-taken-down-stays.jpg)
- **Rule:** checklist *state-clarity*; the privacy page: "and then it is deleted".
- **State at 19:13, and again at 19:50:** repaired and tested: published, seen on the wall, taken down, and gone from the wall at once, also after "Back".
- **Fix** (in the project already): what was taken down is remembered for the visit (`src/gallery/api.ts:22`), and the old wall as well as a fresh list leave it out (`src/gallery/Gallery.tsx:45,48`).

### B7. The drawn tools are too pale in light mode
- **Person:** The pencil in my hand is clear, but the pen, the brush, the bucket and the pipette stand there like ghosts. In sunlight or with weak eyes I see a grey stripe.
- **Where:** `/`, light mode, all sizes. Measured on the tray (#ebebeb): `--tool-shade` 1.7:1, `--tool-light` 1.2:1, `--tool-mid` 1.15:1. The rim of the white paint has 1.3:1. Dark mode is fine, but for the rim of the darkest paints (C10). `src/styles/tokens.css:45-51`.
- **Picture:** [as it is and with the repair](design/b-tools-pale.jpg)
- **Rule:** design-rules 11, "icons, rims and rings 3:1", and 6, "1px edge rim" for swatches; WCAG 1.4.11.
- **State at 19:50:** repaired and measured: the grey of the tools and the rim of the paints now stand at 3.10:1 against the tray.
- **Fix, as proposed** (tried, the drawings stay the same): in the light block of `tokens.css`
  ```css
  --tool-shade: var(--color-edge); /* #858585, 3.1:1 on the tray */
  --tool-mid: #cfcfcf;
  --tool-line: rgb(0 0 0 / 0.5);
  --tool-rim: var(--color-edge);   /* the rim of the paints */
  ```

### B8. Scrolling past the size or the slider with a finger changes it
- **Person:** On my phone I swipe up to reach what lies below. My thumb happens to start on the little wedge in the tray. The page moves, and so does the size: my next line is as thick as a finger. The same with "Faithful, Masterful": the painting suddenly looks different and I do not know why.
- **Where:** `/`, phones on which the page scrolls: a swipe of 200 px up the page that begins on the wedge takes the size from 20 to 92, at 390x664 and at 320x640; one that begins on the slider takes it from 80 to 28. `src/studio/Tray.tsx` `Width()`, `src/studio/Strip.tsx:47-50` `Freedom()`.
- **Picture:** [the size before and after one swipe up the page](design/b-scroll-changes.jpg)
- **Rule:** checklist *gesture-conflicts*; design-rules 8, "`touch-action: none` on the paper only".
- **State at 19:24, and again at 19:50:** repaired and tested: after the same swipes the size is still 20 and the slider still 80.
- **Fix, as proposed** (tried at both sizes, from outside the code: the page scrolls, the size stays 20 and the slider 80): the browser says `pointercancel` as soon as it takes the finger for scrolling; then the old value comes back.
  ```tsx
  const was = useRef(value)
  onPointerDown={() => { was.current = value }}
  onPointerCancel={() => set(was.current)}
  ```
  `touch-action: pan-y` alone does not help (the helper tried it). With everything in the window (B2) it happens far less often.

### B9. On phones, half of the paints and the way back are out of sight
- **Person:** I look for red and see black, blue, blue, blue. I do not know that the row goes on. And when I have taken away "House" and regret it, "Put back" stands at the far end of a row that shows no sign of going on.
- **Where:** `/`, 390 and 320 wide, light and dark: five of the twelve paints stand there whole at 390 and three at 320 (the box is 206 and 136 px wide for 434 px of paints), and the next one ends in a straight edge that looks like the end of the box. "Put back" lies outside as soon as three other things are left at 390, or two at 320; the words "The painter sees" take 107 px of the row. `src/studio/studio.css:182-194` (`.paints__box`), `:147` (`.chips`), `src/studio/Strip.tsx:22-30`.
- **Picture:** [the paints at 320, today and with the fade](design/b-out-of-sight.jpg)
- **Rule:** checklist *content-priority*, *swipe-clarity*; the row of artists beside it already fades where there is more.
- **State at 19:24, and again at 19:50:** repaired and tested: the paints fade where there are more of them, and "Bring them back" stands first.
- **Fix, as proposed** (both tried at 390 and 320; the names `--more-l`, `--more-r` and `more-names` are the ones the artists' row uses):
  ```css
  /* studio.css, inside @media (max-width: 40rem): the same fade as the artists have */
  .paints__box { mask: linear-gradient(to right, transparent, var(--canvas-ink) var(--more-l) calc(100% - var(--more-r)), transparent); animation: more-names linear both; animation-timeline: scroll(self inline); }
  /* everywhere: the way back stands first */
  .chip--back { order: -1; }
  ```

### B10. If the share dialog does not load, the whole studio disappears
- **Person:** I press Share on the train. My drawing, my painting and the menu are gone; an almost empty page says "This page didn't open." and tells me to load it again, which cannot work without a network. On a slow phone the opposite happens: I press Share and for seconds nothing at all shows that it was heard.
- **Where:** `/`, every size: when the dialog's code (about 100 kB) does not arrive, because the network is away or a new version was put up in between. `src/studio/Studio.tsx:12-13,47`: the error reaches the shield around the page (`src/app/Shield.tsx`), and `fallback={null}` shows nothing while it loads. The page that replaces the studio falls apart as well: `.page` and `.quiet-page` on one element stretch the three lines over the whole window (`src/styles/base.css:79,105`).
- **Picture:** [after pressing Share without a network](design/b-share-away.jpg)
- **Rule:** design-rules 9, "what is safe and what to do next"; checklist *error-recovery*, *loading-states*.
- **State at 19:13, and again at 19:50:** repaired and tested: a slow Share grows pale after 300 ms, the studio stays, and the paper says "Sharing didn't load. Your drawing is safe. Reload the page and try again."
- **Fix, what is still missing:** The page of the shield, which other errors can still reach: `.quiet-page { align-content: start; }` (`base.css:105`), so that its three lines stand together.

### B11. If an artist's code does not arrive, the wrong master goes on painting under his name
- **Person:** The network drops for a moment, I choose Monet. His name turns black, his paints and "Giverny" appear, but the picture stays a Van Gogh, whatever I draw. I think the site is broken, or that this is Monet.
- **Where:** `/`, every size, whenever an artist is chosen for the first time without a network (each one is fetched when first picked). Tested by stopping the server after three strokes. `src/engine/session.ts`, `choose()`: `await loadStyle(artist)` fails and nobody is told; the page only knows `failed` for a missing graphics chip.
- **Picture:** [Monet is chosen, Van Gogh paints](design/b-artist-away.jpg)
- **Rule:** design-rules 7, "Toast. Failures only … a sentence and Try again", and 9; checklist *state-clarity*.
- **State at 19:13, and again at 19:50:** repaired and tested: the painting says "Monet didn't arrive. Your drawing is safe." and "Try again", which paints as soon as the network is back; choosing another painter takes the message away.
- **Fix** (in the project already): the painting names the artist who did not arrive (`src/studio/Painting.tsx:54`), and "Try again" asks for him once more (`src/studio/session.ts:308`).

### B12. On phones the whole gallery slides sideways
- **Person:** I swipe up through the wall, my thumb goes a little askew, and the page slips to the left: the heading loses its first letters, white emptiness on the right. The smaller the phone, the further.
- **Where:** `/gallery`, every phone narrower than 395 px, light and dark: the page is 395 wide, so it slips by 5 px at 390, by 35 at 360 and by 75 at 320. The cause is invisible: each filter holds a hidden radio button (`className="sr"`, `position: absolute`), and because `.tab` is not positioned, the scrolling row cannot clip them. The one of "Michelangelo" stands at 395 and stretches the page (`src/gallery/gallery.css:20`, `src/gallery/Gallery.tsx:72`).
- **Picture:** [360 wide after one swipe, today and repaired](design/b-gallery-sideways.jpg)
- **Rule:** design-rules 11, nothing wider than the window from 320 up; WCAG 1.4.10; checklist *horizontal-scroll*.
- **State at 19:24, and again at 19:50:** repaired and tested: at 390 and 320 the page is exactly as wide as the window, and the chosen painter is scrolled into view.
- **Fix, as proposed** (tried at 390, 360 and 320: the page is exactly as wide as the window and no longer moves): `.tab { position: relative; }` in `gallery.css:20`.

### B13. When the gallery does not answer, the site says the wrong thing or nothing
- **Person:** On the train I choose Picasso, and five Leonardos hang there under his name. I press "Show more". The button flickers and nothing happens, again and again. I tap the heart on somebody's painting and read "Your drawing is safe". Which drawing?
- **Where:** `/gallery` and `/a/…`, all sizes. "Show more" fails in silence (`src/gallery/Gallery.tsx:55`). A filter chosen while the server is away keeps the old wall under the new name (`:39`, `state: w.items.length ? 'ready' : 'failed'`). One sentence serves every failed request, "The gallery did not answer. Your drawing is safe. Try again." (`src/gallery/api.ts:19`): it is right for publishing, wrong for Love, Report and "Take it down".
- **Picture:** ["Picasso" with five Leonardos, "Show more" after a failed request, and the sentence after Love](design/b-gallery-away.jpg)
- **Rule:** design-rules 7, state table, and 9; checklist *error-recovery*.
- **State at 19:13, and again at 19:50:** repaired and tested: no foreign paintings under a chosen name, and every failure has its own sentence.
- **Fix, as proposed:** `ask()` gets its sentence from the caller:
  - Publish: "The gallery didn't answer. Your drawing is safe. Try again."
  - Love: "That love didn't arrive. Try again." Report: "Your report didn't arrive. Try again."
  - Take it down: "It still hangs there. The gallery didn't answer. Try again."
  - Show more, in red above the button: "The next paintings didn't load. Try again."
  - Filter: empty the wall and use the text that exists already for a failed first load, with its "Try again" (`:39`: always `state: 'failed'`, `items: []`).

### B14. "Drawn by hand, by people who say they can't" stands over 24 drawings that a script made
- **Person:** I am one of the first visitors. The line moves me, then I read "Vaninci, after Monet" under every single picture.
- **Where:** `/gallery`, all sizes (`src/gallery/Gallery.tsx:66`). `/credits`: "Every picture here starts from somebody's own drawing." (`src/app/Credits.tsx:31`). `/masters`: "A child's drawing in black pencil" in the picture's description (`src/masters/Masters.tsx`, `aria-label` of the sketch). The doodles come from `tools/seeds.ts` and `tools/hand.ts`.
- **Picture:** [the line and the cards under it](design/b-drawn-by-hand.jpg)
- **Rule:** design-rules 10.6, no invented proof; the owner's "no promise the site does not keep".
- **State at 19:50:** repaired, seen on the page: "Doodles, painted five ways. The ones signed Vaninci are ours. Take any of them further."
- **Fix, as proposed:** gallery: "Doodles, painted five ways. The ones signed Vaninci are ours. Take any of them further." Credits: "Every picture here starts from a doodle: a visitor's, or one of ours." Description: "A rough drawing in black pencil: …". The strong line can come back once the wall is full of visitors' drawings.

### B15. Three controls that carry the whole idea do not say what they do
- **Person:** "Faithful" to whom? Is "Masterful" better? What is "Saint-Rémy", a place? And what happens to this person's painting when I press "Remix"?
- **Where:** studio and artwork page, all sizes. The slider (`src/studio/Strip.tsx:47-50`) has no tooltip, although every other control has one; its good name, "How freely the painter may work", is only for screen readers. The manner button shows a bare name (`src/studio/Painting.tsx:82`), and so does the artwork page (`src/gallery/Artwork.tsx:108`). Remix is the black button and has no explanation (`Artwork.tsx:114`).
- **Picture:** [the three places](design/b-explain.jpg)
- **Rule:** the owner's "very clean and easy to use"; checklist *input-helper-text*.
- **State at 19:50:** repaired: slider, manner and "Remix" have their tips, and the artwork page says "Manner: Saint-Rémy".
- **Fix, as proposed:** slider: `data-tip="Left: your own lines. Right: the painter adds more."` Manner: `data-tip={"Other ways " + m.short + " painted"}`, and on the artwork page "Manner: Saint-Rémy". Remix: `data-tip="Draw on top of this one"` and the same as `aria-description`; the tooltip component is only in the studio today (`Studio.tsx:29`), so put `<Tips />` on the artwork page too, or a caption under the four buttons.

### B16. On phones the gallery cuts names in the middle
- **Person:** "The night over our …", "Boats at six in the …", "Vaninci, after Michelang…". The titles are half the fun, and I only get them whole by opening every painting.
- **Where:** `/gallery`, 390x844 and smaller, light and dark: 7 of the 48 lines under the first 24 cards are cut. The chosen "All" also sticks out 8 px to the left of the cards (16 becomes 8), and "Michelangelo" lies beyond the right edge without a sign (design-rules 8 asks for a `<select>` on phones). `src/gallery/gallery.css:18,30,32`.
- **Picture:** [the first cards at 390 wide](design/b-names-cut.jpg)
- **Rule:** checklist *truncation-strategy*, "prefer wrapping over truncation"; design-rules 11.
- **State at 19:50:** repaired and tested at 390 and 320: names take two lines instead of ending in the middle, and the row of painters fades where there are more.
- **Fix, as proposed** (tried at 390 and 320: nothing cut, the wall gets 6 % longer):
  ```css
  .card__name { white-space: normal; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; }
  .card__by { white-space: normal; }
  .tabs { margin-inline-start: -4px; }
  ```

### B17. "Copy private link" does not say who can open it
- **Person:** Private sounds like "only me". I would not post it in a group if I knew that everyone who has it sees my drawing.
- **Where:** share dialog, all sizes (`src/studio/Share.tsx:69,72`). The line under it says where the drawing is ("inside the link"), not who can see it. On phones that line stands under "Download picture", to which it does not belong.
- **Picture:** [the dialog](design/b-share-dialog.jpg)
- **Rule:** design-rules 9, plain and true; checklist *input-helper-text*.
- **State at 19:50:** repaired, seen in the dialog: "Anyone who has the link can see the drawing. No copy is stored." stands right under the button.
- **Fix, as proposed:** "Anyone who has the link can see the drawing. No copy is stored." Put it directly under the first button when the two stand below each other: wrap button and caption in one `<div>` of the row.

### B18. One's own title is glued to the suggested one
- **Person:** The title field already says "House, tree and sun". I click into it and type "My house". Now it says "House, tree and sunMy house", and so it hangs on the wall. On a phone I hold the delete key for twenty letters first.
- **Where:** share dialog, every size, light and dark. `src/studio/Share.tsx:75`: the suggestion is a real value and a click only puts the cursor behind it. Seen beside it: the field gets two frames at once, a blue square one inside the round black one, because the site's own rule for focus (`src/styles/base.css:13`) also reaches the inner part of the library's field.
- **Picture:** [the field after a click and eight letters, and with the repair](design/b-title-field.jpg)
- **Rule:** design-rules 6, one ring of 2px; checklist *autofill-support*, *focus-states*.
- **State at 19:24, and again at 19:50:** repaired and tested: one click and "My house", and the field says "My house"; there is one ring.
- **Fix, as proposed** (tried: after the same click and the same letters the field says "My house"):
  ```tsx
  // Share.tsx:75
  <TextInput label="Title" value={title} onFocus={(e) => (e.target as HTMLInputElement).select()} onChange={…} />
  ```
  ```css
  /* share.css: one ring, around the whole field */
  dialog input:focus-visible { outline: none; }
  dialog :has(> input:focus-visible) { outline: 2px solid var(--color-focus); outline-offset: 2px; }
  ```

### B19. On a small laptop a painting is never whole on its own page
- **Person:** I open a painting and its feet are cut off by the window. I scroll, and now its head is gone.
- **Where:** `/a/…`, 1366x650 (a 1366x768 laptop minus the browser's bars), light and dark: painting 799x639 from y=76, so it ends at 715. `src/gallery/gallery.css:38-39` knows only the width.
- **Picture:** [as it is and with the repair](design/b-laptop-artwork.jpg)
- **Rule:** the Masters page fits its pictures to the window (`--fit` in `masters.css`); checklist *visual-hierarchy*.
- **State at 19:50:** repaired and tested at 1366x650: painting, title, doodle and all five buttons stand whole in the window.
- **Fix, as proposed** (tried: at 1366x650 the painting ends at 626, level with the text beside it; at 1440x900 nothing changes): in `gallery.css:38`, before the rules for small windows
  ```css
  .piece { grid-template-columns: minmax(0, min((100% - var(--space-xl)) * 2 / 3, (100svh - 52px - 2 * var(--space-lg)) * 1.25)) minmax(0, 1fr); }
  ```

### B20. A menu stays open over the paper while one draws
- **Person:** I press the ruler with my finger and draw at once, because the circle is already chosen. The little menu does not go away: it lies over the lower right of my paper, and a line I begin there does not arrive. A tap on the painting closes it, a tap on the paper does not.
- **Where:** `/`, phones and tablets, tried with a finger at 390x664 and 768x1024, with the Shapes menu and with the menu of manners (on the phone Shapes covers 188x52 of a paper of 285x228; with a mouse both close as they should). `src/studio/Tray.tsx:39` and `src/app/Pop.tsx:18` leave the closing to the browser; `src/studio/board.ts:496` keeps every touch on the paper to itself, so the browser never hears of it.
- **Picture:** [390 x 664 after a stroke with a finger](design/b-menu-stays.jpg)
- **Rule:** design-rules 7: "Escape or a press outside closes it, and a press on the paper also starts the stroke." Checklist *escape-routes*.
- **State at 19:24, and again at 19:50:** repaired and tested with a finger: the menu closes when the stroke begins.
- **Fix, as proposed** (tried with finger and mouse: the menu closes and the same stroke is drawn), on the paper's box in `src/studio/Paper.tsx`:
  ```tsx
  onPointerDownCapture={() => document.querySelectorAll<HTMLElement>('.pop:popover-open').forEach((p) => p.hidePopover())}
  ```

### B21. With the arrow keys, the Shapes menu opens by itself and stays open
- **Person:** I choose my tools with the keyboard. On the way past the ruler a menu with five shapes springs up, and it stays there, over the bottom of my drawing, although I have long been on the pencil.
- **Where:** `/`, 1440x900, light and dark: Tab to the tools, arrow keys to the ruler and on. `src/studio/Tray.tsx:20-27`: `walk()` presses every tool it passes, and pressing the ruler opens its menu.
- **Picture:** [the pencil is chosen, the menu still open](design/b-shapes-by-keys.jpg)
- **Rule:** design-rules 7, "one at a time", closed by what comes next; WCAG 3.2.1 *On Focus* (nothing opens just because one passes by); checklist *keyboard-nav*.
- **State at 19:50:** repaired and tested: eight presses of the arrow key lead past all tools and no menu opens; Enter opens it, Escape closes it, and the keyboard is back on the button.
- **Fix, as proposed** (tried: after eight arrows Shapes is chosen and the menu closed; Enter opens it and the keyboard stays on Shapes): the arrows press the button by script, so a press that no person made chooses the tool and leaves the menu alone. `src/studio/Tray.tsx:39`:
  ```tsx
  onClick={(e) => { if (!e.isTrusted) e.preventDefault(); act.tool(t.slot) }}
  ```

### B22. Paints, artists and capsules are smaller for a finger than the site's own rule
- **Person:** On the phone I want ochre and get orange. I tap the small cross on "Tree" twice before it goes.
- **Where:** `/`, phones and tablets, light and dark. A finger gets: for a paint 34 px (30 on a tablet), for the colour wheel 32, for a capsule 32, for artist, manner, pause and the large view 36, always in height, where a thumb misses most. On the page of one artwork the link "See the painting this one grew from" is 17 px high. Tools, undo, mirror, clear, the header and everything else are large enough. `src/studio/studio.css:63, 76, 112-119, 147-149`.
- **Picture:** none; one cannot see it, only miss it. The sizes were measured point by point on the running page.
- **Rule:** design-rules 6: on touch 44 to hit for swatch, chip and segment, "same" to look at; checklist *touch-target-size*.
- **State at 19:24, and again at 19:50:** repaired and tested: all of them take a finger on 44 px of height, and look as before.
- **Fix, as proposed** (tried at 390x844 and 768x1024: all of them 44 high, the paints 40 on a tablet, nothing scrolls that did not before, and the page looks the same), at the end of `studio.css`:
  ```css
  @media (pointer: coarse) {
    .paints__box { padding-block: 8px; margin-block: -8px; }
    .paint::before { inset: -8px -4px; }
    .well input { inset: -6px; inline-size: calc(100% + 12px); block-size: calc(100% + 12px); }
    .chips { padding-block: 6px; margin-block: -6px; }
    .chip { position: relative; }
    .chip::before { content: ""; position: absolute; inset: -6px -3px; }
    .onglass { position: relative; }
    .onglass::before, .seg label::before { content: ""; position: absolute; inset: -4px 0; }
  }
  ```
  and in `gallery.css`: `@media (pointer: coarse) { .piece__facts > p > .under { display: inline-flex; align-items: center; min-block-size: 44px; } }`

### B23. Without JavaScript the studio looks ready and does nothing
- **Person:** The page says "Draw something.", shows pencils and paints, and does not react. The gallery is nine empty boxes.
- **Where:** all pages; there is no `<noscript>` in `index.html`. Few people browse without JavaScript, but a script that did not arrive looks the same.
- **Picture:** [studio and gallery without JavaScript](design/b-noscript.jpg)
- **Rule:** checklist *error-clarity*; "every state" of the brief.
- **State at 19:50:** repaired and tested: every page begins with the sentence for browsers without JavaScript.
- **Fix, as proposed:** first in `<body>`: `<noscript><p class="nojs">Vaninci needs JavaScript to draw and paint. Turn it on and load the page again.</p></noscript>`, with `.nojs { padding: 12px 16px; text-align: center; background: var(--color-ink); color: var(--color-on-ink) }` in `base.css` (the site's rules for safety forbid a style in the page itself).

### B24. With the painting in large, the phone's "back" leaves the studio
- **Person:** I enlarge my painting to show it to somebody, swipe back as I do in every photo app, and stand in the gallery, or outside the site altogether. My drawing is still there when I return, but I do not know that.
- **Where:** `/`, every phone and tablet; tried at 390x664: Gallery, Studio, draw, "Only the painting", back: `/gallery`. `enlarge()` in `src/studio/Painting.tsx:35` changes only the view, the browser's history hears nothing of it.
- **Picture:** none needed; the address changes from `/` to `/gallery`.
- **Rule:** checklist *back-behavior*, *escape-routes*; design-rules 7, what covers the page closes by Escape, by its button and by going back.
- **State at 19:24, and again at 19:50:** repaired and tested at 390x664: the first "back" makes the painting small again, the second leads to the gallery, and neither Escape nor the button leaves a step behind.
- **Fix, as proposed** (tried in a build of our own at 390x664: the first "back" makes the painting small again, the second leads to the gallery): the large view gets a step of its own in the history.
  ```ts
  // Painting.tsx, in place of today's enlarge()
  export function enlarge() {
    if (now().large) { if (history.state?.large) history.back(); else show(false); return }
    history.pushState({ ...history.state, large: true }, '')
    show(true)
  }
  function show(large: boolean) { fade(() => flushSync(() => set({ large }))) }        // `fade` is in router.ts since 19:06
  if (typeof window !== 'undefined') addEventListener('popstate', () => { const large = !!history.state?.large; if (location.pathname === '/' && now().large !== large) show(large) })
  ```

### B25. "You can take it down later from this browser", but nobody can find it again
- **Person:** I published a painting yesterday, with my daughter's name on it, and want it gone. The dialog promised I could. The gallery sorts by newest and by love and filters by artist; mine is somewhere behind "Show more". Unless I kept the link I have to look through the whole wall.
- **Where:** `/gallery`, every size. The browser knows my paintings (`keys()` in `src/gallery/api.ts` holds the key to each), but no page uses it, except the button "Take it down" on the painting itself (`src/gallery/Artwork.tsx:150`).
- **Picture:** none; the filter row can be seen in [this one](design/b-taken-down-stays.jpg).
- **Rule:** the dialog's and the privacy page's own promise; design-rules 8; checklist *empty-nav-state*, *deep-linking*.
- **State at 19:50:** repaired and tested: after publishing, "Yours" stands at the end of the row, shows exactly this painting, and is gone again once it has been taken down.
- **Fix, as proposed:** a last tab "Yours" in the row of artists, only when `Object.keys(keys()).length > 0`. It asks for exactly these paintings (`/api/art/<id>` for each, newest first; no new server code is needed) and says "Nothing of yours hangs here." when all of them are gone. The dialog can then say: "You find it under Yours in the gallery, and can take it down there."

### B26. With the keyboard one draws into other people's paintings without wanting to
- **Person:** I go through the page of a painting with the Tab key. At the sixth stop nothing shows where I am. I press Space to scroll on, and the arrow keys now draw a beam through somebody else's boats. A screen reader says "Paper, application" and explains how to draw here. (Nothing is saved; a reload repairs it.)
- **Where:** `/a/…`, every size with a keyboard, light and dark; still so in the build of 18:05. The small doodle is a real drawing board (`src/gallery/Artwork.tsx:110`), and every board can be reached with Tab (`src/studio/board.ts:247-249`). `pointer-events: none` keeps only the mouse away.
- **Picture:** [a painting after Tab, Space and the arrow keys](design/b-draw-on-others.jpg)
- **Rule:** WCAG 2.4.7 *Focus Visible*, 3.2.1 *On Focus*, 4.1.2 *Name, Role, Value*; checklist *keyboard-nav*, *focus-states*.
- **State at 19:50:** repaired and tested: the Tab key passes the doodle by, and "Watch it being made" still plays.
- **Fix, as proposed** (tried: Tab passes it by, and "Watch it being made" still plays): `<div ref={sheet} className="piece__sheet" inert />`.

### B27. On a laptop only the first three things "The painter sees" are there, and a mouse cannot get to the others
- **Person:** The painter takes one of my birds for something else. I want to take that capsule away, but it is the fifth. The row fades out after the third, the mouse wheel does nothing, dragging does nothing. The site's own opening doodle already has five.
- **Where:** `/` with a mouse, 1440x900 and 1024x768, light and dark: the row is 264 px wide at 1440 for 405 px of capsules, 573 with seven things. `src/studio/studio.css:147` (`.chips`: scrolls sideways without a bar), `src/studio/Strip.tsx:22-30`.
- **Picture:** [five things at 1440, today and wrapped](design/b-capsules.jpg)
- **Rule:** checklist *horizontal-scroll*, *content-priority*; design-rules 11, every control can be reached with a mouse alone.
- **State at 19:24, and again at 19:50:** repaired and tested at 1440x900: all five things the painter sees stand there whole, in two rows, and there is nothing to scroll.
- **Fix, as proposed** (tried at 1440x900: all five stand there in two rows beside the tray, and nothing else moves): where a hand holds a mouse there is room under the painting, so let the capsules wrap.
  ```css
  /* studio.css, after .chips */
  @media (min-width: 40.01rem) and (min-height: 30.01rem) {
    .sees { block-size: auto; min-block-size: 44px; }
    .chips { flex-wrap: wrap; overflow: visible; mask: none; }
  }
  ```

### B28. Opening "Share" too early leaves half a doodle behind for good
- **Person:** While the site still draws its little picture I press Share, out of curiosity, and close it again. Now a single line stands on the paper with "Draw something." below it, Undo and Clear are grey, and nothing ever moves again. The first impression is a broken one.
- **Where:** `/`, first visit, Share within the first five seconds, every size. `act.hold()` in `src/studio/session.ts:224` ends the drawing in the middle of a stroke (`src/studio/Share.tsx:22`).
- **Picture:** [seven seconds after closing the dialog, today and repaired](design/b-frozen-doodle.jpg)
- **Rule:** design-rules 7, empty studio: the doodle "draws itself in 5 seconds at most, then holds"; checklist *interruptible*.
- **State at 19:24, and again at 19:50:** repaired and tested: Share opened after 1.3 seconds and closed again, and the doodle went on drawing itself; 7.5 seconds later all of it was there.
- **Fix, as proposed** (tried in a build of our own: after Share and Escape the doodle is drawn to its end, and all five things are seen): end the parade of artists, not the drawing.
  ```ts
  // session.ts
  let resting = false                                         // beside `demo`
  hold() { resting = true },
  resting = false; void show(b, demo.signal, calm(), picked, () => resting)
  // demo.ts: a fifth parameter `resting: () => boolean`, and
  while (!over && !signal.aborted && !resting()) {
  ```

### B29. On phones, "Watch it being made" plays where nobody sees it
- **Person:** I scroll down to the doodle, press "Watch it being made", and a few thin lines appear in a small box. That the big painting is being painted again from the first stroke, I never learn: it is above the edge of the window.
- **Where:** `/a/…`, upright phones, light and dark: with the button in the middle of the window the painting ends at 38 px at 390x844, under the header, and at -90 px at 320x640. `src/gallery/Artwork.tsx:69-78`.
- **Picture:** [390 x 844 during the replay, today and repaired](design/b-replay-out-of-view.jpg)
- **Rule:** checklist *motion-meaning*; design-rules 8, the painting comes first on the page of an artwork.
- **State at 19:24, and again at 19:50:** repaired and tested: at 390x844 the painting stands right under the header while it is painted again, with "Stop" below it; at 320x640 the painting is in view too, and "Stop" is a short scroll of 114 px away.
- **Fix, as proposed** (tried in a build of our own: at 390x844 the painting stands right under the header, with title, doodle and "Stop" below it; at 320x640 "Stop" lies 70 px under the edge):
  ```tsx
  // Artwork.tsx, in replay(), after setPlaying(true)
  place.current?.parentElement?.scrollIntoView({ block: 'nearest', behavior: calm() ? 'auto' : 'smooth' })
  ```
  ```css
  .piece__painting { scroll-margin-block: 60px var(--space-sm); }
  ```

### B30. Close the share dialog, and it has forgotten everything: my title, and whether the painting hangs
- **Person:** On the train I press Publish. It takes a while, so I close the dialog to look at my drawing again. Whether it hangs now nobody tells me, and if the gallery refused it I never hear that either. I press Share once more: the title I had typed is gone, the suggested one is back, and so is "Publish", even for a painting that already hangs. I press it to be sure, and now it hangs twice.
- **Where:** `/`, every size, light and dark. All the dialog knows lives inside it and goes when it is closed (`src/studio/Share.tsx:18-24,44-55`). A name that was refused ("Vaninci") is the exception: it is kept before the answer comes (`:49`) and stands there again on every later visit. Tested at 1440x900 with a refusal that took 2.5 seconds.
- **Picture:** [closed before the refusal came, and opened again after publishing](design/b-dialog-forgets.jpg)
- **Rule:** design-rules 7, "Failures only … a sentence and Try again"; checklist *submit-feedback*, *form-autosave*, *error-recovery*.
- **State at 19:24, and again at 19:50:** repaired and tested, and better than this report had first proposed. Sending outlives the dialog (`src/studio/hanging.ts`): whoever closes it reads on the paper how it ended, with a link to the painting, and the same painting is not offered a second time. The typed title is still there when the dialog opens again, a refused name is not remembered, and a late refusal begins with "Not published."
- **Fix, as proposed** (tried as real code in a build of our own):
  ```ts
  // store.ts      title: string | null            the title typed for this drawing; null: the suggested one will do
  // session.ts    set({ title: null })            in clear(), and where a drawing of one's own begins
  // Share.tsx     useState(() => now().title ?? titleOf(now().seen)), and in its onChange set({ title: t })
  // Share.tsx     keep the name in job.then(…), after the gallery's yes, instead of before sending
  // hanging.ts    tell(`Not published. ${e.message}`)
  ```

### B31. The form in the share dialog is not one: Enter does nothing, and a refusal does not say which field it means
- **Person:** I type my title and press Enter, or "return" on the phone's keyboard. Nothing happens. The gallery does not like my name: a red sentence appears at the very bottom, under the small print, while both fields look as before. I change the name, and the red sentence is still there, so I think that it is still wrong. And because only the name says "(optional)", I believe that a title is a must.
- **Where:** `/`, the share dialog, every size, light and dark. `src/studio/Share.tsx:75-76,81`: no `onEnter`, no `status`, so a screen reader is not told either (`aria-invalid` and `aria-describedby` are missing); the sentence goes only with the next press on Publish.
- **Picture:** [a refused name, the name put right, and the first one repaired](design/b-form.jpg)
- **Rule:** design-rules 7: "Title (optional, 60 characters, empty means Untitled)", and for a field "error border, sentence below, `aria-invalid`"; WCAG 3.3.1 *Error identification*; checklist *error-placement*, *focus-management*.
- **State at 19:24, and again at 19:50:** repaired and tested: the fields and the button are a real `<form>`, Enter sends once, a refusal marks its field, stands under it, takes the keyboard there, and goes as soon as the words change.
- **Fix, as proposed** (tried in a build of our own): the library's field can do the rest.
  ```tsx
  const about = /\btitle\b/.test(error) ? 'title' : /\bname\b/.test(error) ? 'by' : ''
  const sorryFor = (field: string) => (about === field ? { type: 'error' as const, message: error } : undefined)
  <TextInput label="Title (optional)" status={sorryFor('title')} … />   // and the same for the name with 'by'
  // in both onChange: if (about) setError('')      after a refusal: focus the field that is meant
  <p className="share__error" role="alert">{about ? '' : error}</p>                     // what is about neither field stays here
  ```

### B32. After many a step the keyboard stands nowhere, and a screen reader hears nothing
- **Person:** I publish with the keyboard, listening. The form goes, and my place goes with it: nothing is spoken, no ring is to be seen. Whether my painting hangs I have to find out by walking through everything. I remove "House" from what the painter sees and press Enter for the next one, and nothing happens. I open the gallery, and nobody tells me that I am there.
- **Where:** every size; tried again at 19:13, by keyboard: still so after every step in this table. The element that had the focus is taken away or switched off, and nothing takes over:

| After … | Where | Then |
|---|---|---|
| Publish | `src/studio/Share.tsx:61-66` | focus on "See it there", and one spoken line that is always in the dialog: `<p className="sr" role="status">{done ? `“${done.title}” hangs in the gallery now.` : copied ? 'Copied.' : busy ? 'Publishing…' : ''}</p>` |
| removing a name from what the painter sees, "Bring them back" | `src/studio/Strip.tsx:15-19`: it looks for the neighbour one frame later, when the old names still stand there | keep the place in a ref, and focus the neighbour in an effect that runs only when the names have changed: `useEffect(…, [names])` |
| every change of page | `src/app/App.tsx` | focus the new page's `h1` (or `main`, while the page is still loading): `h.tabIndex = -1; h.focus({ preventScroll: true })`, with `[tabindex="-1"]:focus-visible { outline: none; }` |
| "Show more", when it was the last page | `src/gallery/Gallery.tsx:62-70` | the button is gone, and the next Tab goes to "Privacy", past all the new paintings: focus the first new card instead |
| "Copy link" | `src/gallery/Artwork.tsx:142` | nothing is lost, but nothing is spoken: `<span className="sr" role="status">{on ? 'Link copied.' : ''}</span>` beside the button |
| "Clear the paper", the last Undo | `src/studio/Paper.tsx:20,25` | spoken, but the button switches itself off under the focus: when it does, the paper takes over, `sheet.current.querySelector('.ink').focus({ preventScroll: true })` |
| another painter or order in the gallery | `src/gallery/Gallery.tsx` | `<p className="sr" role="status">` with "4 paintings" |
| a letter key on the paper ("e" for the eraser, "2" for Leonardo) | `src/studio/keys.ts:28-35` | say the name of the tool or the painter |

- **Picture:** none, it is silence; the focused element afterwards is `<body>`.
- **Rule:** WCAG 2.4.3 *Focus order*, 4.1.3 *Status messages*; checklist *focus-management*, *focus-on-route-change*, *submit-feedback*.
- **State at 19:50:** repaired and tested, the whole table: publishing, taking away names, changing pages, "Show more", copying, Clear and the filter keep the keyboard's place and are spoken, and a letter key says what it did ("Eraser", "Star", "Mirror on", "Pablo Picasso").
- **Fix:** in the table. All but the last line were tried as real code in a build of our own, by keyboard: after each step the focus stands where the table says, "Link copied." and "5 paintings" are spoken, and "Back" to the wall keeps its place.

### B33. On tablets the words under "How it works" stand under the wrong pictures
- **Person:** Four houses in a row, from the pencil line to the paint, and under them four texts, two by two. "Shapes are named" begins under the house with the blue sky, "A scene is set" stands under the pencil line. I look for the names in the painting and find none.
- **Where:** `/masters`, 640 to 831 wide (every upright iPad), light and dark. `src/masters/masters.css`, the block `@media (min-width: 40rem) and (max-width: 51.99rem)`. The same in the project at 19:13.
- **Picture:** [640 wide, today and repaired](design/b-tablet-words.jpg)
- **Rule:** design-rules 8 (the pictures explain, the words name what is seen); checklist *content-priority*, *whitespace-balance*.
- **State at 19:24, and again at 19:50:** repaired and tested at 768: each text begins and ends with its picture.
- **Fix, as proposed** (tried at 640 and 768): delete that block. The four columns it takes apart are 152 and 180 px wide, enough for the texts: a phone shows them at 155. Then every text begins exactly where its picture does.

### B34. The paper does not show that the keyboard stands on it
- **Person:** I go through the page with Tab. Logo, menu and Share each get their blue ring. Then the ring is gone. Nothing tells me that I have reached the most important thing on the page, and that the arrow keys draw now.
- **Where:** `/`, every size, light and dark; still so at 19:07. `src/studio/board.css:7` draws the ring inwards, and the canvas with the drawing lies over it.
- **Picture:** [the paper with the keyboard on it, in the tested copy and repaired](design/b-paper-ring.jpg)
- **Rule:** WCAG 2.4.7 *Focus visible*; design-rules 6, one ring everywhere; checklist *focus-states*.
- **State at 19:13, and again at 19:50:** repaired and tested. The builders drew a ring of their own (`[data-keys]` in `board.css` and `board.ts`): it is there after Tab and as soon as an arrow key draws, and it is not there when one draws with the mouse.
- **Fix, as proposed** (tried as real code in a build of our own). It needs a mark for the hand: the paper takes the focus by itself at the first stroke (`board.ts:618`), and Chrome then counts that as a key, so without the mark everybody would draw inside a blue frame:
  ```css
  .ink:focus-visible { outline: none; border-radius: inherit; }
  .ink:focus-visible:not([data-hand])::after { content: ""; position: absolute; inset: 1px; border: 2px solid var(--color-focus); border-radius: inherit; pointer-events: none; }
  ```
  ```ts
  // board.ts, in down(), before this.root.focus(…):  this.root.toggleAttribute('data-hand', true)
  // in key(), once an arrow or the space bar draws, and on blur:  this.root.removeAttribute('data-hand')
  ```

### B35. With large letters the painters' names are cut in half
- **Person:** I have set my browser to very large letters. On the painting I read the upper halves of "Van Gogh" and "Leonardo". On the phone "Share" lies on top of "Masters", the black button says "Publish to the g…", and the heading of the gallery is torn apart: "Everyone’ / s a / master."
- **Where:** every page with letters set to 32 px, light and dark: names of the painters at 1280x800 and 390x844 (`src/studio/studio.css:71,74`: a line of 36 px for letters of 28), the bar on top at 390 (`src/styles/base.css`), the share dialog and the heading of the gallery at 390 (`base.css:34`).
- **Picture:** [letters of 32 px at 390 and 1280 wide, today and repaired](design/b-large-letters.jpg)
- **Rule:** WCAG 1.4.4 *Resize text*; checklist *dynamic-type*.
- **State at 19:24, and again at 19:50:** repaired and tested with letters of 32 px at 390 and 1280: the painters' names stand whole in their row, "Share" stands apart from "Masters", and the buttons in the dialog take two lines where they need them.
- **Fix, as proposed** (tried as real code in a build of our own, with letters of 32 px at 390 and 1280): the names get a height that grows with them, buttons in the dialog may take two lines, and the words in the bar and the headings grow only as far as there is room. At the usual size of letters nothing changes.
  ```css
  /* studio.css:71,74 */ .seg label, .seg__lens span { block-size: 2.25rem; }      /* instead of 36px; and round 1.125rem instead of 18px in .seg__lens */
  /* base.css */         .bar__link, .bar__act > .pill { font-size: min(0.875rem, 4.2vw); }
  /* base.css:34 */      .t-page, .t-section { font-size: min(2.5rem, 13vw); line-height: 1.1; }
  /* share.css */        .share { grid-template-columns: minmax(0, 1fr); }
                         .share :is(.pill, .astryx-button) { block-size: auto; min-block-size: 44px; white-space: normal; }
  ```

### B36. The two menus of the studio do not answer the arrow keys
- **Person:** A screen reader tells me "How Van Gogh paints it, radio group". I press the arrow down, as one does in such a group, and nothing moves. The keyboard is still on the button behind the menu.
- **Where:** `/`, the menu of manners and the menu of shapes, every size; still so at 19:13. `src/app/Pop.tsx` gives them the role `radiogroup` and no keys; `src/studio/Tray.tsx:26` has the walk for tools and paints already.
- **Picture:** none needed.
- **Rule:** WCAG 4.1.2 *Name, role, value* (a role promises a behaviour); checklist *keyboard-nav*.
- **State at 19:24, and again at 19:50:** repaired and tested: arrow down goes from "Saint-Rémy" to "Arles", Enter chooses it, and the keyboard is back on the button; the same in the menu of shapes.
- **Fix, as proposed** (tried as real code in a build of our own: arrow down goes from "Saint-Rémy" to "Arles", Enter chooses it, and the keyboard is back on the button), in `Pop.tsx`: opened by keyboard, the menu takes the focus to what is chosen; the arrows walk, Enter chooses.
  ```tsx
  const step = (e: KeyboardEvent<HTMLDivElement>) => {
    const by = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key], all = [...e.currentTarget.querySelectorAll<HTMLElement>('[role=radio]')], at = all.indexOf(document.activeElement as HTMLElement)
    if (!by || at < 0) return
    e.preventDefault()
    all[(at + by + all.length) % all.length]!.focus()
  }
  // on the popover: onKeyDown={step}, and in onToggle, when it opened and its button has :focus-visible: focus [aria-checked=true]
  ```

### B37. A line of one's own drawing can stay on the paper under somebody else's
- **Person:** I press Remix on a portrait. The face appears, and beside it hangs half a circle, cut off as if with scissors: the sun of my own drawing. The painting knows nothing of it. The same with the private link a friend sent me: a black arc floats beside the orange sun.
- **Where:** `/`, after Remix or a private link, in a browser that has a drawing of one's own; every size. It depends on the moment, so it comes and goes: seen twice in one round at 1440x900 on a very busy computer, not in every try. Slow phones will meet it more often. `src/studio/raster.ts`, `lay()` (`:668-721`) and `pour()` (`:819-867`): a line is painted first, then the work pauses (`yield work`), and only when it goes on is the line noted in `shown`. If the other drawing arrives in just this pause, and it was the first line, `shown` is still empty, and `:1084` sees no reason to wipe the paper.
- **Picture:** [after Remix, and after a friend's link](design/b-leftover-line.jpg)
- **Rule:** the code's own promise, `raster.ts:1053`: "Whenever it stops, `base` is the picture of `shown`"; checklist *state-clarity*.
- **State at 20:12:** repaired in the project since 20:08, in the builder's own words: `lay()` now rests before the paint goes on, never after it. Our test, which stops the work at exactly this moment, passes on that code.
- **Fix** (tried as real code: a test that stops the work at exactly this moment fails without it and passes with it, and the 64 tests of the paper still pass): pause before the paint goes on, never after it.
  ```ts
  // lay():  in the heavy branch    yield HEAVY / 2   before   wet.show(c, spare, patch(PAGE, c, k)),   and then just   return
  //         after that branch      yield work        once, before anything is painted; the two   yield work   further down go
  // pour(): yield 400              before   c.globalAlpha = m.o   in both places, not at the end
  ```
  The test lies beside the patch in the notes folder: `leftover.test.ts`.

### B38. In Settings a second press is lost, and the menu slips behind the painting
- **Person:** I open Settings, press "Dark", look, and press "Light" again, as everybody does who tries it. The second press does nothing, the menu closes, and the page stays dark. While it changes, the lower half of the menu is gone for a moment, as if something had broken.
- **Where:** every page and every size, with mouse and finger, Chrome and Safari's engine; `src/app/look.ts:25`.
- **Measured** at 1440x900: of 8 second presses that came 40 to 220 ms after the first, one went as it should. The other 7 closed the menu, and 6 of them were lost. One that comes 300 ms later counts. In Safari's engine 7 of 8 are lost, one of them even after 350 ms. On the project of 21:55 it is the same (12 of 18 go wrong: light, dark, high contrast, large letters). With reduced motion, where nothing fades, every press counts. The arrow keys lose nothing either.
- **Cause:** while a cross-fade runs, the browser gives no press to the page; it counts as a press outside the menu, and that closes it. Painting and bar have names of their own for the change of pages (`studio.css:58`, `base.css:46`). So the browser lifts them out and lays them over everything else, the menu too, and they fade in its 250 ms and not in our 180: for a moment the bar stands darker, then lighter than the page.
- **Picture:** [before, during and after](design/b-settings-fade.jpg)
- **Rule:** checklist *no-blocking-animation*, "never block user input during an animation", and *interruptible*; design-rules 5 keeps movement for what it explains.
- **Fix** (built in and tested in Chrome and in Safari's engine: every press counts, however quick, by mouse, finger and key, the menu stays open and whole, the new look is there after 11 to 48 ms): change at once.
  ```ts
  // src/app/look.ts: the variable `chosen` with its comment and the import of `fade` go
  export function choose(look: Look) {
    // a browser that keeps nothing wears it until the page is closed
    try { if (look === 'dark') localStorage.setItem(KEY, look); else localStorage.removeItem(KEY) } catch { /* not kept */ }
    wear(look) // at once: during a cross-fade the browser takes no press, and the second one would close the menu
  }
  ```
  If the soft change has to stay, `.pop:popover-open { view-transition-name: menu; }` keeps the menu whole, and `::view-transition-group(*), ::view-transition-old(*), ::view-transition-new(*) { animation-duration: 180ms; animation-timing-function: var(--ease-move); }` keeps the bar in step (both tried). The lost presses remain; `pointer-events: none` on `::view-transition` does not bring them back.

### B39. On small phones the words that something went wrong are cut off, and "Try again" is covered
- **Person:** The painter stops. I read "had to stop. Your drawing is safe." and see the upper edge of a button under the row of painters. If my browser cannot paint at all, I read "Your drawing is safe. Try another browser, or switch on graphics acceleration in", and never learn what is wrong.
- **Where:** `/`, the card on the painting, `src/studio/studio.css:63-64`. On a low phone the painting is 200 by 160. The card needs 176 by 184, and 176 by 296 for a browser that cannot paint. It is centred, so it sticks out on both sides, and the painting cuts it.

| Window | "The painter had to stop.", "Van Gogh didn't arrive." | "This browser cannot paint." |
|---|---|---|
| 320x568, 360x560, 375x553 (an iPhone SE in Safari) | the first line is cut off, two thirds of "Try again" lie under the painters | the first two lines and the last two are cut off |
| 360x640, 375x667, 390x664 | every word is there, but the card sticks out at the top by 6 to 13 px and has no round corners there | every word is there |
| 412x700, 430x739, 844x390, 768x1024 and larger | whole | whole |

- **Picture:** [now and with the repair](design/b-message-cut.jpg)
- **Rule:** design-rules 7, the table of empty, loading and error; checklist *error-recovery*, "a clear recovery path".
- **Fix** (built in and tested at 320x568, 375x553, 1440x900 and, dark, at 390x664, with all four messages: every word and the whole button are free): on a low phone the card is the whole painting, and the painters stay on it, because another one may help.
  ```css
  /* src/studio/studio.css, after .painting__late--over */
  @media (max-width: 40rem) and (max-height: 47rem) and (max-aspect-ratio: 1/1), (max-width: 34.99rem) and (max-height: 47rem) {
    .painting__sorry, .painting__sorry:last-child { inset: 0; margin: 0; inline-size: auto; block-size: auto; max-inline-size: none; align-content: safe center; overflow-y: auto; gap: var(--space-2xs); padding: var(--space-2xs) var(--space-2xs) 60px; border-radius: 0; font: 400 0.875rem/1.25rem var(--font-sans); }
    .painting__sorry:last-child { padding-block-end: var(--space-2xs); }
    .painting__late--over { padding-inline: var(--space-xs); }
  }
  ```
  The last line is for the newest message, "The painter is on the way…", which lies over the old painting while the next painter is late. Since 22:36 it is smaller, but at 320x568 and 375x553 its capsule is still 208 px wide on a painting of 200, and its round ends are cut off. We also tried `max-inline-size: calc(100% - 16px)`: nothing is cut off then, but the words break into two lines, and the capsule slides 4 px under the buttons above and below. With the line proposed here it stays on one line, 192 px wide, and touches nothing. [All three, light and dark](design/b-label.jpg)

## C. Polish (10)

### C1. On the narrowest phones "Masters" disappears under the button, and the manners lose their last words
- **Person:** On my small phone (or at 400 percent zoom on a laptop) the menu reads "Studio, Gallery, Mast" and the rest lies under "Draw". The menu of manners runs out of the window: "Yellow light, straight strokes, strong colo".
- **Where:** every page, 320 wide, light and dark ("Masters" ends at 262, the button begins at 238, with "Share" at 234; at 344 with "Share" they still overlap by 13 px). `src/styles/base.css:83-88`: the bar needs 350 px. The menu of manners is 352 px wide in every window and stands from 8 to 360 (`src/studio/Painting.tsx`, `<Pop … width={352}>`; `.pop` in `base.css:68`).
- **Picture:** [the header at 320, today and repaired](design/c-header-320.jpg), [the menu, today and repaired](design/c-menu-320.jpg)
- **Rule:** design-rules 11, no cut label from 320 to 1920; WCAG 1.4.10 *Reflow*.
- **State at 19:24, and again at 19:50:** repaired and tested at 320: "Masters" and "Draw" stand apart, and the menu of manners ends 8 px before the edge.
- **Fix, as proposed** (tried at 320 and 344: 5 px of air between "Masters" and "Draw", 1 px to "Share", 13 px at 344), after line 88:
  ```css
  @media (max-width: 22rem) {
    .bar { padding-inline: var(--space-xs); }
    .bar nav { gap: 0; }
    .bar__link { padding-inline: 6px; }
    .bar__home { min-inline-size: 36px; }
    .bar__act > .pill { padding-inline: var(--space-sm); }
  }
  ```
  and for every menu (tried at 320 and 390: 8 to 312, unchanged at 390):
  ```css
  .pop { max-inline-size: calc(100vw - 16px); }
  ```

### C2. The wall jumps when the paintings arrive
- **Person:** On a slow phone I am about to tap the third row, the list arrives, and everything slides down by a finger's width.
- **Where:** `/gallery`, 390x844 on a slow network (0.7 Mbit/s), light and dark: the rows stand at 368, 530 and 693 while loading, then at 368, 586 and 805. The nine placeholders have a picture but no lines for title and name (`src/gallery/Gallery.tsx:85`).
- **Picture:** [before and after the list arrives](design/c-wall-jumps.jpg)
- **Rule:** design-rules 7, "A placeholder has the size of what replaces it"; checklist *content-jumping*.
- **State at 19:24, and again at 19:50:** repaired and tested at 390, 320 and 1440: the rows stand at the same height while the wall is loading and afterwards.
- **Fix, as first proposed:** give each placeholder the two lines, empty: `<span className="card__row"><span className="card__name t-head">&nbsp;</span></span><span className="card__by">&nbsp;</span>`.

### C3. On very wide screens parts drift away from each other
- **Person:** On a 27-inch screen the tray under my paper breaks into three islands with hundreds of pixels of grey between pencils, paints and the size control. In the gallery the logo sticks to the left edge of the screen and "Draw" to the right one, 600 px away from the page they belong to.
- **Where:** 2560x1300, light and dark. Studio: tools 44 to 376, paints 671 to 890, size 1184 to 1252 (`src/studio/studio.css:167`, `justify-content: space-between`). Gallery, artwork, Masters, privacy, credits: the page is 1312 wide in the middle, the header 2560 (`src/styles/base.css`, `.bar`). Up to 1920 both look right.
- **Picture:** [tray and gallery at 2560](design/c-wide-screens.jpg)
- **Rule:** checklist *container-width*, *whitespace-balance*.
- **Correction, 18:12.** The first version of this report proposed `justify-content: center; gap: clamp(…, 2.5vw, …)` for the tray, tried at 2560 only. The project took it over, and between 1400 and 1536 px of width it pushes the first and the last thing out of the tray: at 1440x900 the pencil is cut in half, and so is the end of the size control ([the tray at 18:05 and corrected](design/c-tray-cut.jpg)). The mistake is this report's. The builders have replaced it by a grid of their own; at 19:24 and again at 19:50 nothing is cut in 15 windows from 1024x768 to 3440x1300, and at 2560 the three groups stand 48 px apart. The gallery's header is in line with its page as well.
- **What this report would have written** (the tray tried in eleven windows from 1366x650 to 3440x1300: nothing is cut, and at 2560 the three groups stand 60 px apart; the logo starts at 584 over a page that starts at 624):
  ```css
  /* studio.css:167, in the rule for one row */
  .tray { display: flex; justify-content: space-between; padding-inline: max(var(--space-xs), (100% - 48rem) / 2) max(var(--space-md), (100% - 48rem) / 2); }
  /* base.css */ @media (min-width: 90.01rem) { .page > .bar { padding-inline: calc((100vw - 90rem) / 2 + var(--space-lg)); } }
  ```

### C4. The browser's own frame does not match the pages
- **Person:** On an iPhone the bar above the gallery is light grey while the page is white. In older Safari versions the tab shows no icon.
- **Where:** every page. `theme-color` is the studio's grey (#f5f5f5, dark #171717) on all pages, but gallery, artwork, Masters, privacy, credits are white (#ffffff, dark #0f0f0f): `index.html:8-9`. The only tab icon is an SVG (`index.html`), and `/favicon.ico` answers 404. A link to one of the 24 first paintings shows the same card as the home page in chats, while visitors' paintings get a beautiful one of their own (`/og/<id>.jpg`).
- **Picture:** none, read from the pages' heads and the server's answers.
- **Rule:** checklist *consistency*.
- **State at 19:24:** the colours of the frame and the icon are repaired and tested. Left are the cards of the 24 first paintings: `/og/<id>.jpg` answers 404 for them, and their pages still name the card of the home page.
- **State at 21:03:** the code for the cards is there now (`server/seed.ts` reads `server/cards/<id>.jpg`, and `npm run shot -- --seeds --link` makes them), but the folder is empty: the cards of the 24 first paintings are still **open**. Make them after the last change to the painters. Still so at 22:11: `/og/<id>.jpg` answers 404, and a link to one of these paintings shows the card of the home page.
- **The frame in the dark:** since 20:44 its colour follows the choice in Settings, #1d1d1f in the studio and #161617 everywhere else, and #f5f5f5 and #ffffff in the light (checked on every page).
- **Fix:** set the two `theme-color` values per page in `server/page.ts` and on page changes in `App.tsx:14`; add `<link rel="icon" href="/icon-192.png" sizes="192x192" type="image/png" />` before the SVG line; make the 24 cards once with the same `engine.card()` that publishing uses and store them with the seeds.

### C5. From the first page there is no way to Privacy and Credits
- **Person:** Before my child draws here I want to know what is kept. On the page where one draws I find nothing; the links stand only at the foot of the other pages, and once inside the share dialog as "What we keep".
- **Where:** `/`, every size. "The studio has none" (`src/app/Footer.tsx:3`).
- **Picture:** [the first page](design/b-explain.jpg)
- **Rule:** checklist *navigation*; law in many countries asks that such information is easy to find from every page.
- **State at 19:50:** repaired and tested: Privacy and Credits stand small in the lower margin of the studio.
- **Fix, as proposed:** keep the studio free of a footer, but let the empty stage carry one quiet line on large windows: `Privacy` and `Credits` in `.t-caption .muted` at the bottom right, hidden under 45rem of height. On phones they can stand below the slider, after a scroll.

### C6. Small things that sit a little off, or stay quiet
- **Person:** Nothing here stops me, but each one makes the site look less finished than the rest of it.
- **Where, rule and fix:**

| What one sees | Where | Fix |
|---|---|---|
| The question "What is wrong with it?" over the reasons for a report is only spoken, never shown, so the menu starts with "Hateful or threatening"; it covers Remix and Download | `/a/…`, `Artwork.tsx:155` | show it as the first line of the menu, `.t-ui .muted` |
| No reason fits a stolen drawing or a name used without asking | `Artwork.tsx:144` | add "It is mine, or about me" and drop "About a private person" |
| Love cannot be taken back; a slip of the finger counts for good | `Artwork.tsx:122` | pressing "Loved" again takes it back (`DELETE /api/art/<id>/love`), or the button goes grey so that it no longer looks like a switch (`aria-pressed`) |
| An address that never existed says "This painting was taken down." | `/a/abcd`, `Artwork.tsx:43` | "This painting isn't here. It was taken down, or the address is incomplete." |
| The chosen tab "All" starts at 56, everything else on the page at 64 | `/gallery`, 1440 and 390, `gallery.css:18` | `margin-inline-start: -4px` on phones (tried), and the same idea at 1440: align the words, or align the capsule |
| "Really take it down?" stands in the same place as "Take it down": a double click deletes the painting, without a way back | `/a/…`, `Artwork.tsx:150` | ignore the second press for half a second, or put the two answers side by side: "Take it down for good" and "Keep it" |
| On a fresh sheet the mirror button stands alone in the sky, beside the moon of the opening doodle, and looks like a stray mark of it (the bin beside it is hidden until there is something to throw away) | `/`, phones, `Paper.tsx`, `.corner--end` | swap the two: the bin first, the mirror in the corner; then nothing moves when the bin appears |
| Some manners end on a single word ("writing", "facets", "stone") | the menu of manners, all sizes, `base.css`, `.pop__row` | `.pop__row { text-wrap: pretty; }` |
| After choosing the star, the ruler in the tray still shows circle, square and triangle. Which shape is in my hand I learn only by drawing | `/`, `src/studio/ToolArt.tsx:88` | draw the chosen shape on the ruler (its path is in `SHAPES`, `Tray.tsx`), or at least say it in the tip and the name: "Shapes: star" |
| The magnifier for copying a colour is cut off at the left edge of the window | `/`, 1440, 26 px of 112; `src/studio/board.ts:658` | keep it inside: `Math.max(8, Math.min(innerWidth - size - 8, at.x - size / 2))` instead of `at.x - size / 2` |
| The four corners that show what a capsule stands for are easy to miss on a pale sky | `/`, `src/studio/studio.css:92` | `border-width: 3px; --arm: 18px;` and the dark line beside the white one 2px instead of 1 |
| After Clear the row says "The painter sees nothing it knows yet.", as if something had not been recognised | `/`, `src/studio/Strip.tsx:22` | on an empty paper: "Nothing drawn yet." |
| Going back up through the wall with Shift and Tab, the chosen card stands half under the header | `/gallery`, `gallery.css:27` | `.card { scroll-margin-block: 64px var(--space-md); }` |
| A long Arabic or Hebrew title loses its beginning, not its end | cards and `/a/…`, `Gallery.tsx:100`, `Artwork.tsx:108` | `dir="auto"` on the title |
| On phones a name breaks in two: "Vaninci, manner of Van / Gogh" | `/gallery`, 390, `Gallery.tsx:101` | a space that does not break, on the card only (file names use the same word): `m.short.replace(' ', '\u00a0')` |
| After "Show all" and after "Try again" the keyboard has lost its place: the button is gone, and with it the focus | `/gallery`, `src/gallery/Gallery.tsx` | hand it to the chosen name in the row (tried): `document.querySelector<HTMLElement>('.tab :checked')?.focus()` |
| At 320 wide the two glass capsules on the painting lie on each other: "Saint-Rém" ends under the pause sign | `/`, 320x568, `src/studio/studio.css:65` | let the name give way: put it into a `<span>` with `overflow: hidden; text-overflow: ellipsis`, and `.painting__mode { max-inline-size: calc(100% - 128px); }` |
| While a painting is being published the black button shows only a turning ring, no word | share dialog, `Share.tsx:77` | design-rules 7 has the word: `label={busy ? 'Publishing…' : 'Publish to the gallery'}` with `aria-busy` instead of `isLoading` (tried) |
| Somebody who publishes a remix reads the same form as for a drawing of their own; that it will say "Grown from …" they learn on the wall | share dialog, `Share.tsx:73` | one line above the fields: "This one grew from another painting, and will say so." |
| The downloaded picture weighs 13.6 MB, too much for many mailboxes and slow to send from a phone | `Keepsakes.tsx:33` | JPEG at 0.92, or let the browser choose: `image/webp` is not accepted everywhere |
| Opened with the keyboard, the dialog draws the blue ring around its heading, as if one could press it | share dialog, `share.css` | `.astryx-dialog-header h2:focus-visible { outline: none; }` |
| The little sketch beside "Notes in mirror writing." marks an empty corner, because the writing is not part of the doodle; in a browser that cannot paint the large picture is an empty brown field | `/masters`, `src/masters/hands.ts:41` | `again: true` on this detail (no sketch, as for fresco and chalk), and leave the picture out when `useBlind()` says so |
| Lines of up to 94 letters | `/privacy`, `/credits` from 768 on, `/masters` at 768 (86) | `.prose .t-body, .room__text > p { max-inline-size: 34em; }` |
| "White marble, cut from a rough block" stands beside a brown relief; the white one comes further down | `/masters`, every size, `src/masters/hands.ts:78` | words that hold for every stone: "Carved, not painted. Cut from a rough block, lit from one side, and even the hill has weight." Look again once the painters are finished |
| While a video is being made the button says "Filming, 5 seconds left". That a second press stops it only the tip and the screen reader say, so nobody learns it on a phone; Publish and Download are off meanwhile, without a word | share dialog and `/a/…`, `Keepsakes.tsx:66-72` | "Stop filming, 5 seconds left" |
| When a menu closes by keyboard, the browser reports an error (`InvalidStateError: showPopover during another show operation`), and the tip of the button stays away | `/`, `src/app/Tips.tsx:29` | `try { el.showPopover() } catch { return }` (tried) |
| In high contrast mode the header does not show which page one is on: all three links have the same colour (new, seen in the project of 19:24) | every page, `src/styles/base.css:133` | `@media (forced-colors: active) { .bar__link[aria-current] { text-decoration: underline 2px; text-underline-offset: 6px; } }` (tried) |
| "Not published. That is a lot of paintings for one hour." stays on the paper for up to 12 seconds, also when the second try has succeeded and the painting hangs (new, seen in the build of 19:50) | `/`, `src/studio/hanging.ts` | whoever tries again has read it. First line of `hang()`: `set({ notice: null })`, with `import { set } from './store.ts'` (tried in a build of our own) |
| The menu of manners begins 4 px to the right of the glass capsule it belongs to (744 against 740) | `/`, 1440x900, `src/app/Pop.tsx:11` | measure the capsule, not the button inside it: `const at = document.querySelector(`[popovertarget="${id}"]`), by = (at?.closest('.frost') ?? at)?.getBoundingClientRect()` |

**State at 22:11:** all of it is in the project and tested, the last two rows since 21:35:56. The sketch beside "Notes in mirror writing.", the words beside the relief and the underline in high contrast came at 20:00, the magnifier and the capsules at 320 before 19:50: it stays inside the window at every edge, and all 15 names of manners are whole from 320 up.

### C7. After Share has been opened once, the line in the footer grows and turns black
- **Person:** Nothing to complain about, but the bottom of the page looks different before and after: small and grey first, then larger and louder than the links beside it.
- **Where:** the footer of every page, for the rest of the visit, light and dark. The component library brings its own rules for bare `p`, `h1` to `h6`, `small` and `hr` (`src/ui/astryx.gen.css:1064-1130`), and they stay after the dialog has loaded. I compared every text on eight pages: only this sentence changes (12 px grey becomes 14 px black).
- **Picture:** [the footer before and after](design/c-footer-changes.jpg)
- **Rule:** checklist *consistency*.
- **State at 19:50:** repaired and tested: the line is 12 px and grey before Share and after it.
- **Fix, as proposed:** `.foot__line p { font: inherit; color: inherit; }` in `base.css`, or let `tools/theme.mjs` leave out the library's `:where(h1, …, p, small, hr)` rules.

### C8. Small words that puzzle, contradict each other or promise a little too much
- **Person:** I read "Monet left out black" and find Black, already chosen, in "Monet's box". I read "3 loved". I press "Pick a colour" and get a pipette, although a colour wheel stands beside it.
- **Where:** all sizes, light and dark; the lines are in the table.
- **Picture:** [five of them](design/c-words.jpg)
- **Rule:** design-rules 8 (cards say "Manner of Monet"; every fact from the research files) and 9 ("Report received."; plain, no blame); checklist *error-clarity*.
- **Fix:** one string each:

| Now | Where | What is wrong | Write |
|---|---|---|---|
| "Black" as the first paint of Monet, whose chapter says he left it out | `src/app/masters.ts:53`, `src/masters/hands.ts:66` | the site contradicts itself | name the first paint "Pencil black" for all five: it is the visitor's line, not the master's paint |
| "if a hill is five times as distant" | `src/masters/hands.ts:38` | Leonardo's note speaks of buildings (`docs/research/leonardo.md:222`) | "if a building is five times as distant, make it five times as blue" |
| "stars are never simply white" | `src/masters/hands.ts:24` | the letter says "not simply white" (`docs/research/vangogh.md:265`) | "stars are not simply white" |
| "Vaninci, after Monet" | `src/gallery/Gallery.tsx:101` | reads like "later than Monet"; the rule says "Manner of Monet" | "Ada, manner of Monet" |
| "3 loved" | `src/gallery/Gallery.tsx:100` | not English | "3 loves", "1 love" |
| "Everyone's a master" | `src/gallery/Gallery.tsx:65` | the only heading without a full stop | "Everyone's a master." |
| "Pick a colour" (pipette) | `src/studio/Tray.tsx:11` | sounds like the colour wheel | "Copy a colour from the paper" |
| "Put back" | `src/studio/Strip.tsx:30` | put what back? | "Bring them back" |
| "Airplane" among British spellings | `src/engine/types.ts:55` through `src/studio/names.ts` | odd one out | "Plane", "Planes" |
| "Painted in their manner. Not connected with the artists or their estates." | `src/app/Footer.tsx:8` | "their" points at nobody | "Painted in the manner of five masters. Not connected with them or their heirs." |
| "The painter sees …", "The painters are our own code", "He told the painter Lilla Cabot Perry" | `Strip.tsx:22`, `Credits.tsx:22`, `hands.ts:67` | one word for a program, five programs and a woman | keep "the painter" in the studio; credits: "The painting code is our own, with no AI model behind it."; Masters: "He told Lilla Cabot Perry to forget it was a tree" |
| "The browser did not allow copying." | `Share.tsx:29,65`, `Artwork.tsx:140` | no way on. Mended at 17:32: the dialog now shows the link in a field ("Take the link from here."), the artwork points to the address bar | nothing left to do, but look at it once on a phone |
| "The drawing could not be read. Go back to the studio and publish it again." and "The preview picture has to be a JPEG of at most 1200 x 960 and 200 kB." | `server/rules.ts:34,53` | one reads this inside the studio, and nobody can act on the second | "That didn't publish. Your drawing is safe here. Load the page again and publish once more." |
| "Report received. Thank you." | `Artwork.tsx:153` | the rule's text is shorter | "Report received." |
| "This is everything Vaninci keeps." | `src/app/Privacy.tsx:15,18` | the browser also remembers the settings, the name typed, the loves and the keys for taking down | add under "While you draw": "It also remembers your settings, your name if you gave one, what you loved and the keys to your published paintings. Clear this browser's data and you can no longer take them down." |
| "We keep no copy." and "What we keep", "Something broke on our side. Please try again in a minute." (new since 17:53) | `Share.tsx:67,83`, `server/app.ts:119` | design-rules 9: no "we". The pages Privacy and Credits may say it, there somebody speaks | "No copy is stored.", "What is stored", "Something broke. Your drawing is safe. Try again in a minute." |
| "This is everything Vaninci keeps.", once more | `src/app/Privacy.tsx`, `server/limits.ts`, `server/app.ts:80,204` | against floods the server also remembers a scrambled form of every visitor's address for a while, in memory only, also of those who only look; and the reason given in a report is kept | "Against floods the server remembers a scrambled form of your address for a short while, in memory only." and "with a report also the reason" |
| The privacy page names nobody one could write to, and no date | `/privacy` | the page can do it already: the address appears when `VITE_CONTACT` is set for the build (`README.md`) | set it before the site opens, and add "Last changed on 24 December 2026." |
| "Against floods, the server also remembers a scrambled form …" (our own proposal, one row up) | `src/app/Privacy.tsx:32` | read without the row above it sounds like high water | "So that nobody can flood the gallery, the server also remembers a scrambled form of every visitor's address for a short while, in its working memory only." |

**State at 22:11:** all of it is in the project, the last row since 21:35:56. Only the address one could write to is **open**: `VITE_CONTACT` has to be set for the build before the site opens.

### C9. Dictated words change the tool and the painter
- **Person:** I speak to my computer instead of typing. I open the studio and say something while nothing on the page is chosen, and the words arrive as letters: after "next box 3" I hold the ellipse, and Picasso paints.
- **Where:** `/`, every size, whenever nothing has the focus: on a page just opened, and after a click beside everything (`src/studio/keys.ts:24`; in the project line 29, where the heading counts too). On a link, on a button and in a field the letters do nothing, and one press puts each thing back.
- **Picture:** none, tried in the browser on the project of 19:24: before "Pencil, Van Gogh", afterwards "ellipse, Picasso".
- **Rule:** WCAG 2.1.4 *Character key shortcuts*, a basic one (level A): keys without Ctrl or ⌘ need a switch, or work only where the focus is.
- **State at 20:12:** repaired as proposed and tested: "next box 3" with nothing focused, on a link and on a page just opened leaves the pencil and Van Gogh where they were.
- **Fix** (tried in the browser): let the letters through only while the paper has the focus. Whoever draws notices nothing, because a stroke with the mouse puts the focus there already; only before the first stroke the letters stay silent. Undo, Redo and Escape stay as they are.
  ```ts
  if (e.altKey || !at.closest('.paper')) return
  ```

### C10. Small things of the new look: light for everybody, dark in graphite
- **Person:** The dark version is calm and easy to read. Five small things do not follow it yet.
- **Where, and what to do:**

| What one sees | Where | Fix |
|---|---|---|
| The darkest paints melt into the dark tray. The rim of the black one has 2.2:1, and on phones, where the paints lie on the lighter front of the tray, black has 1.9, both Prussian blues and iron gall ink 2.7 to 2.9. Rims need 3; in light mode all have it. [Picture](design/c-dark-paints.jpg) | `/`, dark, `src/styles/tokens.css:103` | `--tool-rim: rgb(255 255 255 / 0.5);` (built in and measured): all 56 paints of the five boxes reach 3:1 on both |
| Before the paintings come, the dark wall shows light tiles, beige and pale blue, for about a second here and longer on a slow line. On the page of one painting it is a single beige tile, 848 px wide. They are the brightest things on the page. [Picture](design/c-dark-wall.jpg) | `/gallery` and `/a/…`, dark, `src/gallery/Picture.tsx:32`, `Gallery.tsx:126` | design-rules 7 asks for "each artist's ground colour"; that was written before "grays instead of gold". In the dark the grey of every other empty place: hand the colour over as `'--ground'` in place of `backgroundColor`, then in `gallery.css` `.picture { background: var(--ground, var(--color-fill)); }`, `:root[data-theme="dark"] .picture { background: var(--color-fill); }` and `:root[data-theme="dark"] .picture__lost { color: var(--color-ink); }` |
| Who leaves a menu with the Tab key goes on behind it. Settings stays open, and in the studio "Hold the painting still" has the keyboard while it lies completely under the menu (1440, 1024 and 640 wide). Escape helps, but one has to know that. The menu of manners covers the painters' names in the same way at 640x512 | every menu, `src/app/Pop.tsx:28` | the keyboard left, so the menu closes: `onBlur={(e) => { const to = e.relatedTarget; if (to && !e.currentTarget.contains(to) && to.getAttribute('popovertarget') !== id) e.currentTarget.hidePopover() }}`. The last condition is needed: without it the menu's own button closes it and opens it again in one press (built in and tested on all five menus, with mouse, finger and keyboard: the keyboard goes on to the next place, nothing jumps back). Checklist *focus-not-obscured*, WCAG 2.4.11 |
| Our own rules still describe the old dark version: #0f0f0f, #171717, #1f1f1f, "color-scheme: light dark", "@media (prefers-color-scheme: dark)", and a contrast table of these greys. The first line of `tokens.css` sends every reader there The table at the top still says "Follow the system" | `docs/research/design-rules.md`, line 11 and section 3 (lines 57 to 98) | the dark block of `tokens.css:69-104`, and the contrasts of both looks measured anew; the text stands ready in `design-dark.patch` |
| "Our own sketches are plain pencil, so that every colour on the page is the painter's", says `docs/DESIGN.md`. That holds for the opening in the studio and for the Masters page. On the wall 17 of our 24 doodles have coloured lines, and 8 of them yellow ones that can hardly be seen on white paper (1.7:1); the very first card, "The night over our village", has twelve | `server/seeds.json`, made by `tools/seeds.ts` | **for the owner to decide.** The painters take colours from the lines, so black lines change the paintings, and those need a look afterwards. Either pencil for the 8 with yellow (stars, moon, sun and wheat are known by their shape), or one more sentence in `docs/DESIGN.md`: "The doodles on the wall may have colours, as a visitor's have" |

**The new greys, measured.** Text needs 4.5; icons, rims and rings need 3. What stands in bold misses it; on all pages and in all states we opened, no text stands on one of these pairs.

| Dark | paper #161617 | stage #1d1d1f | raised #252527 | fill #303033 | pocket #37373a | press #404044 |
|---|---|---|---|---|---|---|
| ink #f5f5f7 | 16.6 | 15.5 | 14.1 | 12.1 | 10.9 | 9.5 |
| muted #a8a8ae | 7.6 | 7.1 | 6.5 | 5.6 | 5.0 | **4.4** |
| error #ff7a6e | 7.1 | 6.6 | 6.0 | 5.2 | 4.7 | **4.1** |
| edge #85858b | 4.9 | 4.6 | 4.2 | 3.6 | 3.2 | **2.8** |
| focus #2997ff | 6.0 | 5.6 | 5.1 | 4.4 | 3.9 | 3.4 |

Words on the light pill 16.6, pressed 13.5. Words on the smoked glass 5.3 over pure white and 16.9 over black. The blue ring on the white paper 3.0.

## Checked and found good

**The look.** Every page follows the owner's look: black and white, one typeface, calm spacing, glass only over the painting, components of Astryx only in the share dialog. The boards stay white in dark mode, and nothing glares.

**Window sizes.** The studio stands whole in the window, with nothing covered, at 1280x585, 1280x640, 1366x650, 1440x900, 1536x730, 2560x1300 and 3440x1300, and with a mouse at 1024x600. The gallery shows its first row whole at 1366x650. Masters fits its pictures to the window.

**Light and dark.** No text under 4.5:1 on any page, in either look. Gone through anew with the graphite: every page at 1440x900, 768x1024, 390x664 and 320x568, and at 1440 and 390 also the opening, all menus, the four messages of an absent painter, the share dialog with a refusal and without an answer, publishing, one's own painting, taking it down, a wall that loads or does not come, a late painter, a damaged link, a remix, the painting in large and a film. The boards stay white, nothing glares, the browser's own frame follows. The greys and their contrast are in C10; names on the smoked glass keep 5.3:1 even over pure white.

**Settings** (in the project since 20:44). Light for everybody, whatever the device says; dark for those who choose it, from the first frame of every page, after a reload and in every open window. The gear takes a finger on 44x48 px, "Settings" in the small print of narrow phones on 47x44, each of the two cards on 112x100. The menu ends on one line with the bar and lies whole in the window on every page, from 2560x1300 to 320x568, on a phone on its side and enlarged to 400 percent. By keyboard the gear is the fifth stop; Enter or the space bar opens and goes to the chosen card, the arrows change the look at once and go round, Escape closes and gives the keyboard back. A screen reader hears "Appearance", two choices and which one is taken. With forced colours, more contrast and letters twice as large it stays whole and clear. In the bar nothing overlaps at 18 widths from 320 to 1024. What goes wrong are quick presses (B38) and the Tab key (C10).

**Menus in low windows.** Since 21:39:47 a menu is never higher than its place, and scrolls. Until then "Something else", the last reason for a report, could not be reached at 320x568, 360x560 and 375x553, nor the third manner of a painter in a window enlarged to 400 percent. Now all can.

**Pictures that stand still** (since 22:18, seen at 1440x900 and 320x568). Leonardo and Picasso no longer offer "Hold the painting still", because nothing moves there. The one button that is left stands round in its glass, and on the page of such a painting there is none. **"The painter is on the way…"** lies over the old painting as a small capsule, legible in light and dark, and covers no button.

**The first ten seconds** at 1440x900, 390x844 and 320x568: nothing covers the paper, nothing has to be closed or decided first, and the first stroke clears the example away.

**Where the keyboard goes on** (project of 22:51, by keys alone). After a report it stands on "Report received.", after "Take it down" on "Keep it", and after taking down for good on the heading of the gallery. The gear says "Settings" to the mouse on every page we tried: gallery, Masters, privacy.

**Slow start** (0.7 Mbit/s, 300 ms, a slow processor, 390x844): first picture after 1.8 seconds, the paper takes ink before the painter is there, the first stroke is kept, the painting sweeps in at about 5 seconds. The studio needs 357 kB, the gallery 298 kB.

**The whole way** from a drawing through title and "Publish" to "It is in the gallery", "See it there" and first place in the gallery.

**Publishing.** A double press sends one request. When the gallery is away and comes back, the words are still there and the next press works. Every refusal is a plain sentence. Scunthorpe, Moby Dick and St. Ives are not taken for rude words or links, and emoji stay whole.

**The private link** brings back the same strokes, names and slider, also one of 90,000 letters. Before a drawing gets too large for it, the paper says so.

**Link cards** of published paintings: doodle beside painting, clean and strong.

**Masters.** Every painting arrives, at seven sizes, without the page moving; read fast, a place stands empty for a third of a second at most. The pinned painting changes with the words, and the five sketches at the end open the studio with the right painter. Without 3D graphics the page says so and shows sketches.

**Not found** and **taken down** say what happened and offer the gallery.

**Privacy.** Compared with the code line by line: what the page says is true (two small gaps stand in C8).

**Shortcuts** stay silent on links, on buttons and in fields.

**Foreign and long words.** Japanese, Arabic and very long titles hold on the cards and on the page of one artwork; five-figure love counts too.

**On the paper with a mouse.** Every tool has a pointer that shows its size, even white paint stays visible on the white paper, the mirror, the bucket, the colour picker, undo and redo do what they promise, and the chosen paint stays marked when the painter changes. Menus close with Escape and give the focus back, and only one stands open at a time.

**On an iPhone with a notch** (simulated): the bar and the two boards of the studio keep clear of it. Since 21:35:56 the other pages do so too (R1). Zooming with two fingers is allowed.

**By touch.** A second finger on the paper spoils nothing, a swipe that begins on the painting scrolls the page, sideways swipes over paints and artists choose nothing, turning the phone keeps the drawing, a long press selects no text, and the size shows its true width while one drags. The painting in large fills a phone. On an iPhone the fields have 16 px letters, so the page does not zoom in by itself.

**Quiet moments.** An empty paper after Clear says "Draw something." and keeps the way back; "Share" during the opening doodle explains that the wall is for drawings by people; "Stop" in the replay brings the finished painting back; while a download is being made the button says "Painting it large…".

**Letters on glass.** The names of artists and manners stand on the paintings at 7.9:1 or more in all 15 manners.

**The painting in large** fits the window at 1920, 1440, 1024 and 700 px of width.

**The wall.** Three columns, then two, then one, without anything sticking out from 768 px up. The first pictures are there within 1.4 seconds and in reading order, the page does not jump. "Back" from a painting returns to the same order and the same place on the wall.

**On the page of one artwork.** Love counts at once, a second press takes it back (since 19:13), and a reload remembers it. "Copied" and "Report received." say what happened. Taking down asks a second time, and a press anywhere else cancels it.

**For screen readers and the keyboard.** The test program axe finds nothing wrong on any of the seven pages or in the share dialog. Every page has its own title, one main heading and its landmarks, and is read in the order one sees. Names match the words on the screen; the chosen tool, paint and painter, Mirror and Love say that they are chosen. "Undone", "Cleared", "The painter sees house, tree" and the reasons for a refusal are spoken. A drawing can be made with the arrow keys and the space bar alone. Escape closes whatever is open and gives the focus back.

**Without a connection** the studio opens, draws and paints (the project's own `tools/smoke.mjs`, on the project of 22:11). That it turns this on by itself over https could not be tried here.

**Calm on request.** With less transparency or more contrast the glass turns solid, in the new dark mode too. With reduced motion the opening doodle stands there at once, nothing moves by itself, and pages change without a fade. The pause button stops everything, and it stays stopped.

**Enlarged to 200 percent,** gallery, artwork, Masters and privacy lose nothing. With wider spacing between letters and lines nothing is lost either.

## The checklist, group by group

| Group of `ui-ux-pro-max` | What we saw in the tested copy |
|---|---|
| 1. Accessibility | text contrast, alt texts, titles, reduced motion: good. Found: tools without enough contrast, a menu that opens in passing, a painting that moves without a pause, a keyboard that loses its place, a blank paint box in high contrast, a studio that shrinks when one enlarges it |
| 2. Touch and interaction | drawing with a finger, press states, zooming: good. Found: the corners of the paper, phones on their side, small targets |
| 3. Performance | light, fast, ink before the painter: very good. Found: the wall jumps once |
| 4. Style | one look everywhere, icons from one family, glass only over the painting: very good |
| 5. Layout | every common window size: good. Found: phones on their side, upright tablets, low windows for the dialog, very wide screens |
| 6. Typography and colour | one typeface, clear steps, dark mode: very good. Found: cut names on phones, a few lines that run too long |
| 7. Animation | short, interruptible, calm when asked: good. Found: the paint box that changes by itself, a fade that swallows the next press |
| 8. Forms and feedback | labels, plain refusals: good. Found: a dialog that is cut off, forgets, and does not act like a form; too little said when something is missing, and on small phones only half of it |
| 9. Navigation | three clear places, "Back" keeps its place on the wall: good. Found: a link to one painter that shows everybody, own paintings that cannot be found, the phone's "back" that leaves the page |
| 10. Charts | there are none |

## Not checked

- Real devices: an iPhone or iPad with Safari, Android, Windows, Firefox. Touch was simulated in Chrome with a finger's events; the window sizes that Safari leaves are taken from known values. In Safari's engine, on this Mac, we looked at the pages (1440, 844, 430, 390 and 320 px wide, light and dark, share dialog and Settings open): every edge and every button stands where it stands in Chrome. And we drew one house: Van Gogh paints it, then Picasso (project of 21:55).
- A real screen reader. Names, roles, states and spoken messages were read from the browser's accessibility tree and the code.
- A printer, and the preview cards inside real chat programs.
- The video in other browsers. In Chrome it is an .mp4 of 12 MB that a Mac opens; whether Safari and Firefox make one, and what a phone does with it, was not tried.
- Large letters and high contrast as Windows really shows them. Both were simulated in Chrome.
- Whether the paintings are good. Others were at work on that. We only looked whether the 24 first ones show what their titles say: at 16:42 "Sunflowers" was a green duck, at 19:24 all 24 were right, at 19:50 two of them showed another painting (A9), at 22:07 and at 22:41 each shows its own again. They are what every visitor sees first, so look at them once more after the last change to the painters.
