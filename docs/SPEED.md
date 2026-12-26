# Speed

A doodle has to become a painting while the hand is still moving. This page says how long every step takes, how to
measure it again, what keeps it fast, what Rust does here and where it does not pay.

## What it takes

Apple A18 Pro with 8 GB of memory, Chrome 159, painting at 1280 x 1024. Milliseconds: the middle one of many, and the
shortest in brackets. "Now" is the final build of 25 December, measured from 23:09 to 23:12 on a computer that did nothing
else, on its battery at 36 %. "Before" is the project as it was on 24 December at 16:54, before the work on speed; it was
measured that evening while other programs were running, so its numbers are a little too high.

### The first visit

A first visit means empty caches and a graphics chip that has seen none of the programs.

| | Before | Now |
|---|---|---|
| The paper takes a line | 67 (66) | 52 (46) |
| Van Gogh's first painting stands | 2,245 (2,049) | 1,061 (1,014) |
| A line drawn from the first moment on stands still for | 900 (700) | 350 (217) |
| From the click on another artist to the first dab, the middle one of four artists | 1,149 | 565 |
| First painting on a cable, 5 Mbit/s and 28 ms | 2,251 (2,216) | 1,766 (1,765) |
| First painting on a phone's line, 1.6 Mbit/s and 150 ms | | 3,663 (3,622) |
| First painting on a later visit | 149 (137) | 208 (202) |
| From the click to the first dab on a later visit | 19 | 20 |

On the cable the largest part of the page is there after 240 ms and the paper after 288 ms, with 130 kB sent by then.
The first painting needs 441 kB:
the painters have learned a lot since then, and that costs a slow line about 0.1 to 0.3 s.

### While somebody draws

From the hand to the paper it takes 15 ms, one frame of the screen, whatever the drawing. From the hand to the finished
painting:

| | Before | Now |
|---|---|---|
| Van Gogh, 8 marks | 50 (37) | 31 (21) |
| Van Gogh, 30 marks | 50 (35) | 32 (24) |
| Van Gogh, 200 marks | 63 (50) | 34 (25) |
| Van Gogh, 1,480 marks | nothing until 8.4 s after the pen is lifted | 75 (51) |
| Leonardo, 30 marks | 58 (34) | 26 (21) |
| Picasso, 30 marks | 49 (33) | 21 (17) |
| Monet, 30 marks | 48 (38) | 35 (26) |
| Michelangelo, 30 marks | 66 (49) | 22 (16) |

This ends when the graphics chip has finished. The browser shows the picture with the next frame of the screen. While
somebody drew, the page was never deaf for more than 50 ms.

What the processor does for it in Van Gogh's hand, all steps together:

| Marks | One more point, before | Now | Pen lifted, before | Now | First look, before | Now |
|---|---|---|---|---|---|---|
| 8 | 3.7 | 1.5 | 9 | 5 | | |
| 30 | 5.3 | 4.6 | 11 | 11 | | |
| 200 | 15 | 2.8 | 22 | 16 | 95 | 49 |
| 1,500 | 5,131 | 25 | 9,834 | 147 | 11,116 | 482 |

The first look at the two small drawings is left out, because the making of programs fell into it. Up to 30 marks
nothing was gained here: it was quick already.

### The graphics chip

One picture with 30 marks. "Anew" is a picture of which nothing is known yet, as after a change of artist.

| | A stroke grows | It moves by itself | Anew | Anew, 2000 x 1600 |
|---|---|---|---|---|
| Van Gogh, Swirling sky | 11 (5.6) | 6.9 (4.0) | 27 (9.8) | 31 (21) |
| Van Gogh, Bold colour | 11 (6.8) | 4.9 (4.4) | 21 (8.9) | 16 (8.7) |
| Van Gogh, Reed pen | 12 (7.9) | 7.4 (4.4) | 21 (8.8) | 24 (18) |
| Leonardo, Notebook | 4.0 (2.6) |  | 38 (5.3) | 51 (7.5) |
| Leonardo, Oil painting | 14 (6.3) |  | 49 (27) | 80 (61) |
| Leonardo, Silverpoint | 14 (11) |  | 41 (7.0) | 84 (10) |
| Picasso, Cubist | 2.9 (2.4) |  | 13 (9.3) | 26 (21) |
| Picasso, Blue Period | 0.5 (0.4) |  | 12 (9.2) | 21 (19) |
| Picasso, Early Cubist | 2.0 (1.5) |  | 12 (8.7) | 23 (20) |
| Monet, Water garden | 7.0 (6.5) | 6.1 (5.1) | 20 (7.7) | 21 (12) |
| Monet, Sunrise | 12 (6.7) | 3.8 (3.0) | 14 (6.9) | 24 (12) |
| Monet, Winter sunset | 14 (8.1) | 4.4 (3.0) | 23 (10) | 28 (21) |
| Michelangelo, Marble | 3.5 (2.1) | 2.3 (1.6) | 33 (19) | 30 (25) |
| Michelangelo, Fresco | 1.1 (0.5) | 0.8 (0.7) | 36 (22) | 38 (24) |
| Michelangelo, Red chalk | 1.8 (0.8) | 0.8 (0.6) | 28 (14) | 27 (18) |

While a stroke grows every manner stays below the 16 ms of one picture on a screen with 60 a second. The evening before,
Picasso needed 15 to 19 and Monet 18 to 25.

Not measured: a real phone, Safari and Firefox. In the iPhone simulator everything works, but its times say nothing.

## Measure it again

```sh
npm run build && npm run speed                  # about two minutes
npm run speed -- --against ../another-copy      # two copies of the project take turns
npm run speed -- --only start --line 1.6,150    # on a phone's line, in Mbit/s and ms there and back; a cable is 5,28
npm run speed -- --only start --known           # a later visit: the chip knows the programs
npm run speed -- --only pencil --profile        # which functions take the time, on the page and in the painter's thread
```

`tools/speed.mjs` begins with all options. It draws with real pointer events in the Chrome that is installed.

- Compare only numbers of the same run. Whatever else the computer does changes them more than most improvements do.
- Look at both numbers. A busy computer lengthens the middle one, hardly the shortest one.
- The chip's time comes from its own clock. It runs slower when it has little to do, so a small picture may read longer
  than it is.
- On a battery below 20 % Chrome shows only 30 pictures a second. The tool switches that off.
- The four drawings have 8, 30, 200 and 1,500 marks. The last one is as large as `LIMITS` in `src/engine/codec.ts`
  allows. With the pencil it has 20 marks less, so that the paper takes one more.

## What keeps it fast

Nothing here is visible in the picture, and all of it is easily lost by a harmless change.

- **Finished marks keep their identity.** Reading, bucket fills and composing recognise by it what they already know,
  and only look at the stroke that grows. Whoever copies marks on the way makes everything start again
  (`tests/kept.test.ts`).
- **Only neighbours are compared.** `scene/near.ts` finds the strokes that can touch at all, and remembers what it has
  measured between two of them. The last four readings are kept, so Undo and Redo ask nothing again.
- **A composition lasts as long as its answers.** Everything invented asks through `Easel.ask` and `free()` whether it
  has room. While the answers are the same, `compose()` hands back what it made before.
- **Maps are only filled anew when they would look different.** `alike.ts` compares shapes by value before `fields.ts`
  draws them.
- **Programs for the graphics chip are rehearsed, in every way they will draw.** The painter plays a few drawings where
  nothing is drawn, and so learns which programs it needs. The driver gets them all at once, the longest first. It keeps
  the last part of its work back until a program really draws, and does it again for other textures, another blend or
  another kind of target. So each one draws unseen in all its ways as soon as it is ready (`Gfx.finish`). A new hand is
  rehearsed as soon as somebody points at its name. When only one way of each was tried, the first line of a first visit
  waited 50 to 490 ms for its paint.
- **A program costs what it weighs after copying.** Metal replaces every call by a copy of the function. Monet's largest
  program had 19,000 words and 460,000 after that, and took 5 seconds on a first visit. Choose first, then call once.
- **What a drawing does not need comes later.** Builders of animals, buildings, vehicles and things are files of their
  own (`objects/parcels.ts`). The first drawing that asks for one gets it.
- **The painter hears of every movement at once.** `board.ts` passes them on from `pointerrawupdate`, where a browser
  has it. With `pointermove` alone the picture came a whole frame later.
- **Somebody watches the painter.** If a drawing keeps it busy for too long, the page starts a new one and leaves that
  drawing out until something in it changes (`client.ts`).

## What Rust does

One function: `weigh()` in `scene/match.ts`, which multiplies the 543 numbers that describe a stroke or a group with the
weights of 56 kinds of things (`scene/weights.ts`) and adds them up. In Node it takes 9 to 13 microseconds instead of 16
to 24 (three runs), because it does several at once. Describing the strokes, in TypeScript, takes another 30 to 50.

- The source is `native/src/lib.rs`: no dependencies, no allocator, 453 bytes when built. `npm run native` builds it and
  needs Rust with the target `wasm32-unknown-unknown`. The result lies in the project, so nobody else does.
- `src/engine/native.ts` starts it. Until it is ready, and wherever WebAssembly is missing or forbidden, the same
  function in TypeScript answers. No painting waits for it.
- `tests/native.test.ts` holds that both give the same numbers to the last bit, and that the built file belongs to the
  source.
- The pages allow it with one word in the security policy, `'wasm-unsafe-eval'`. It lets WebAssembly run, not text as
  code.

## Where Rust does not pay

A step went to Rust only if it became at least one and a half times as fast in the real app and somebody could notice.

| Step | What it takes | Why it stays in TypeScript |
|---|---|---|
| Measuring strokes (`geom.ts`, `features.ts`) | 1.7 ms for 30 marks, 15 ms for 200 | Once for each stroke, then remembered |
| Distances between strokes (`near.ts`, `split.ts`) | 0.3 ms for 30 marks, 2.6 ms for 200 | The slow part was comparing all with all |
| Bucket fill (`flood.ts`) | about 1 ms a fill | Remembered as long as the marks below it stay |
| The painters' strokes and lines | up to 5 ms a frame | Many small loops, none above a tenth of it in a usual drawing |
| Directions and colours of the picture | | On the graphics chip already |
| The line on the paper (`raster.ts`) | 0.3 ms a movement | Most of it is the browser's own drawing |

## What is still slow

- **The programs on a first visit.** Making Van Gogh's sixteen takes most of the 1.06 seconds, half of it for
  `hand:saintremy`. A click on another artist waits for that artist's programs, with Michelangelo up to 1.9 s. Pointing
  at the name first hides a part of it. Whoever comes for the first time through a link to a Monet waits 2.0 s for him,
  1.6 s for Michelangelo, 1.5 s for Van Gogh; from the second visit on it is 0.2 s for all.
- **Michelangelo on a full sheet.** With 1,500 marks he needs about half a second when the pen is lifted. While a stroke
  grows it is 1 ms; Leonardo needs 20 to 29 then, Van Gogh 19, Monet 10.
- **The chip while a stroke grows.** The goal is 8 ms for a picture, so that screens with 120 a second are served too. The
  shortest times meet it in thirteen of fifteen manners, the middle ones in eight.
