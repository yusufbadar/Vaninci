# Real doodles for testing the recogniser

Every drawing here comes from **[The Quick, Draw! Dataset](https://github.com/googlecreativelab/quickdraw-dataset)**
by Google, Inc., made available under the
[Creative Commons Attribution 4.0 International licence](https://creativecommons.org/licenses/by/4.0/) (CC BY 4.0).
The drawings were made by players of the game [Quick, Draw!](https://quickdraw.withgoogle.com).

Attribution to keep wherever this data, or anything derived from it, is shipped:

> Contains drawings from The Quick, Draw! Dataset by Google, used under CC BY 4.0. Changes were made.

The recogniser's table of weights (`src/engine/scene/weights.ts`) is learned from this dataset by `tools/weights.mjs`
(ordinary statistics; the head of both files says how), so the site needs that line too, for example on its credits page.
It has never seen the `test` halves nor anything in `distractors`.

## What we changed

- Read only the first 256,000 bytes of each category's *simplified* file (HTTP range requests).
- Kept drawings marked `recognized: true`. Dropped country, timestamp and key id.
- Took the first 120 recognised drawings per category and dealt them alternately into `tune` and `test` (the first 60 of
  elephant, cow, chair, tent, campfire, cake and ice cream; of horse, teddy bear, duck, snail and table 30 + 30, the `test` ones
  from the part that `tools/weights.mjs` never learns from).
- Coordinates are untouched: integers 0 to 255, as simplified by Google (scaled to a 256 box, lines
  simplified with a tolerance of 2).

## Files

`<category>.json`, 63 categories, one drawing list for tuning and a different one for testing, 60 each (30 each of the twelve above):

```
{ "name": "sun", "tune": [drawing, ...], "test": [drawing, ...] }
drawing = [stroke, ...]      stroke = [[x0, x1, ...], [y0, y1, ...]]      strokes in the order they were drawn
```

`distractors/<category>.json`, 28 more in the same format, 30 + 30 each. These are things the site does not
claim to know (keys, shoes, spiders, clocks). They measure false alarms: the right answer is to stay modest.
`yoga` and `angel` are there because they are the closest thing to a stick figure, and `beach`, `garden` and
`pond` because they hold several objects at once.

`boards.json` holds whole boards that were misread once, put together from the same doodles (some of them from the `test`
halves: a rule made for a board was therefore checked on other doodles too).

## Limits worth remembering

- Quick, Draw! has no `heart` and no stick figure category. Tests build those from parts.
- The game stops the player as soon as it recognises the drawing, so many are unfinished.
- `recognized: true` means Google's own classifier got it, so truly unreadable drawings are missing.
- One object per drawing, scaled to fit: there is no information about where on a page people put things.
- Google notes that the drawings were moderated but may still contain something inappropriate.

`tune` may be looked at and tuned on. `test` is for measuring only.

`board.ts` puts a drawing on our board (`draw`), says what the recogniser calls it (`called`) and lists the names we
accept for each category (`NAMES`). `tests/recognise.test.ts` holds the results on the `test` half as the lower limit;
the full table is in `docs/research/sketch-inference.md`.
