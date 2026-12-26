# How ordinary people draw, and how to tell what they meant

Evidence for `src/engine/scene/`. Every number is measured on real doodles from
[Quick, Draw!](https://github.com/googlecreativelab/quickdraw-dataset) by Google (CC BY 4.0): the 60 tuning
drawings per category in `tests/fixtures/quickdraw` plus 180 more from the same 250 KB range, so n = 240 per
category unless noted. The 60 test drawings per category were not used for any number in sections 1 to 4.

Status: 25 December 2026. Section 5 describes the table with the thirteen later names. Sections 2 to 4 are the first study.

## 1. The short version

1. **Textbook descriptions are good part finders and terrible judges.** "Trunk plus crown" is true of 97% of
   trees, and also of 90% of mushrooms, 90% of umbrellas and 88% of flowers.
2. **Do not count corners to name a shape.** The best corner counter we tried was right 86% of the time on
   circles, squares and triangles. Two area ratios are right 99.5% of the time (791 of 795).
3. **A table of weights decides, geometry checks.** Multinomial logistic regression (ordinary statistics, worked out once by
   `tools/weights.mjs`) on 413 numbers measured from the strokes, and the squares of 130 of them. No neural network, no
   call to anywhere, 23 KB. The class averages we began with (section 4) named fewer drawings and more of them wrong.
4. **The hard part is staying silent.** Trust per kind, vetoes and context matter more than another point of accuracy.

## 2. What people actually draw

Biggest stroke = longest. Gap = distance left open, as % of the loop. Aspect = width / height.

| Category | Strokes (quartiles) | One stroke | Biggest first | Gap, median / p90 | Closed | Aspect median | Circularity |
|---|---|---|---|---|---|---|---|
| sun | 6 / 8 / 9 | 2% | 90% | 1 / 5 | 91% | 1.1 | 0.91 |
| moon | 1 / 1 / 2 | 62% | 90% | 1 / 39 | 86% | 0.9 | 0.44 |
| star | 1 / 1 / 1 | 80% | 91% | 1 / 6 | 79% | 1.1 | 0.21 |
| cloud | 1 / 1 / 1 | 78% | 91% | 1 / 18 | 86% | 1.6 | 0.51 |
| house | 2 / 3 / 4 | 8% | 70% | 2 / 35 | 65% | 0.8 | 0.72 |
| tree | 3 / 3 / 4 | 8% | **22%** | 6 / 18 | 73% | 0.8 | 0.46 |
| palm tree | 3 / 4 / 6 | 12% | 28% | 5 / 49 | 46% | 0.9 | 0.18 |
| mountain | 1 / 2 / 2 | 44% | 89% | 31 / 41 | **3%** | 1.3 | 0.50 |
| flower | 3 / 3 / 5 | 6% | **23%** | 1 / 13 | 81% | 0.7 | 0.37 |
| grass | 1 / 3 / 7 | 34% | 64% | 28 / 50 | 4% | 2.6 | 0.04 |
| ocean | 1 / 2 / 3 | 41% | 87% | 48 / 50 | 1% | 5.4 | 0.06 |
| river | 2 / 3 / 4 | 7% | 59% | 49 / 50 | 2% | 2.0 | 0.08 |
| sailboat | 2 / 3 / 4 | 1% | 66% | 1 / 49 | 76% | 1.2 | 0.48 |
| bird | 4 / 6 / 8 | 6% | 42% | 9 / 42 | 59% | 1.2 | 0.54 |
| fish | 2 / 3 / 4 | 18% | 78% | 1 / 20 | 72% | 1.8 | 0.35 |
| cat | 7 / 9 / 12 | 0% | 73% | 1 / 27 | 80% | 1.2 | 0.85 |
| dog | 5 / 7 / 9 | 4% | 51% | 2 / 21 | 75% | 1.4 | 0.60 |
| face | 5 / 5 / 7 | 0% | 85% | 1 / 5 | 89% | 1.0 | 0.92 |
| smiley face | 4 / 4 / 5 | 0% | 63% | 1 / 48 | 77% | 1.1 | 0.92 |
| eye | 4 / 5 / 7 | 0% | 51% | 2 / 49 | 58% | 1.9 | 0.56 |
| butterfly | 3 / 4 / 5 | 4% | 38% | 14 / 27 | 41% | 1.1 | 0.51 |
| apple | 2 / 2 / 3 | 15% | 91% | 1 / 21 | 87% | 0.9 | 0.83 |
| vase | 1 / 2 / 3 | 34% | 66% | 3 / 36 | 68% | 0.7 | 0.63 |
| rainbow | 2 / 2 / 3 | 23% | 76% | 48 / 49 | 8% | 1.9 | 0.33 |
| rain | 6 / 8 / 12 | 0% | 48% | 8 / 50 | 51% | 1.1 | 0.34 |
| lightning | 1 / 1 / 2 | 64% | 85% | 24 / 41 | 30% | 0.6 | 0.23 |
| snowman | 3 / 3 / 4 | 1% | 47% | 2 / 14 | 88% | 0.6 | 0.89 |
| candle | 3 / 3 / 5 | 0% | 72% | 2 / 50 | 74% | 0.3 | 0.56 |
| umbrella | 2 / 3 / 4 | 8% | 45% | 2 / 47 | 72% | 0.9 | 0.51 |
| hot air balloon | 4 / 5 / 6 | 2% | 59% | 2 / 18 | 80% | 0.7 | 0.87 |
| fence | 4 / 5 / 7 | 3% | 36% | 20 / 50 | 33% | 1.5 | 0.22 |
| circle | 1 / 1 / 1 | 90% | 98% | 1 / 3 | 98% | 1.0 | 0.93 |
| square | 1 / 1 / 1 | 77% | 88% | 1 / 27 | 83% | 1.1 | 0.77 |
| triangle | 1 / 1 / 2 | 74% | 90% | 1 / 32 | 84% | 1.0 | 0.59 |

### How often is the textbook description true?

| Thing | As the books say | Common variants |
|---|---|---|
| sun | round disc with 4+ separate rays: 79% | jagged ring round the disc 7%; three rays 5%; disc and spikes in one stroke 2% |
| house | roof and box as separate strokes: 55% | one running outline 17%; roof on two uprights 5%; two roof lines 2%; the rest boxes with a side missing |
| tree | two trunk lines then a crown: 65% | one trunk line 13%; closed trunk box 8%; all in one line 7% |
| face | outline, two eyes, mouth: 81% | no mouth yet 7%; no outline 1% (but 19% of "smiley face" drawings have none) |
| sailboat | hull, mast, sail as three things: 30% | sail and mast in one stroke 46%; hull and mast only 13%; one stroke 2% |

Order matters: trees and flowers are drawn from the ground up. The first thing on the page is two loose
uprights or a stem, not the crown. Suns, faces, clouds and houses start with the big outline.

Seen by eye on the tuning sheets: most mountains are one or two open peaks with no base; most rainbows are one
to three plain arcs; a flying bird is a shallow "m" or "v" in about a fifth of birds and the rest are side
views that vary without limit; a one-stroke fish crosses itself once; a moon is a crescent about three times in
four and otherwise a disc, sometimes with craters; people who draw a sun in one stroke draw the disc one way
round and then reverse for the spikes, so winding numbers cancel.

There is **no stick figure and no heart** in Quick, Draw!. About a third of `yoga` drawings are upright stick
figures: a head circle, one body line, one or two strokes for arms and for legs.

## 3. Features and thresholds that separate them

All lengths are relative to the shape's own diagonal, so size never matters.

| Measure | How | Use |
|---|---|---|
| Sampling | 28 points per diagonal, 40 to 128 per stroke, one [1 2 1] pass | jagged strokes get more points |
| Closed | best meeting point of the first and last quarter, overshoot trimmed; gap under 12% of the loop | 98% of circles, 0% of lines |
| Triangle ratio | largest triangle in the hull / hull area: circle 0.45, square 0.51, triangle 0.85 | triangle when above 0.61 |
| Quad ratio | largest quadrilateral in the hull / hull area: circle 0.68, square 0.90 | square when above 0.77, else round |
| Half disc | triangle ratio 0.64, quad ratio 0.83 | hulls, domes, umbrellas, arches |
| Solidity | area / hull area: disc 1.00, cloud 0.92, crescent 0.72, star 0.64 | crescents, stars |
| Hull pockets | dents deeper than 2.5% of the diagonal | crescent 1 wide, star 5, cloud 3 or more shallow, hand 4 on top |
| Reversals | changes of direction in x and y, ignoring wiggles under 18% | zigzag, wave, scribble |
| Rays | strokes outside a loop, within 53 degrees of radial, starting 0.7 to 3.2 radii out | suns |
| Corners | 6% simplification, then a turn over 55 degrees across 4 samples | zigzags only, never to name a shape |

The two ratios are from Fonseca and Jorge's CALI recogniser. They are affine invariant: a squashed circle is
still a circle, which is exactly the kind of mistake people make.

## 4. Why rules alone fail

Share of drawings on which each rule fires (60 tuning drawings each):

| Rule | Fires on its own kind | Also fires on |
|---|---|---|
| disc + rays | sun 97% | flower 38, balloon 38, guitar 30, bird 28, cat 28 |
| roof + box | house 82% | church 60, car 50, triangle 50, rainbow 42, mountain 38 |
| trunk + crown | tree 97% | mushroom 90, umbrella 90, flower 88, palm 87, hand 55, house 50 |
| outline + eyes | face 93% | cat 62, Mona Lisa 52, dog 27, eye 20 |
| hull + sail | sailboat 92% | triangle 87, house plant 68, mountain 62, apple 48 |

So the design is: templates propose, part finders confirm and hand the painter named parts, context (place,
colour, neighbours) settles close calls, and anything unsettled stays a modest `form`, `mass` or `line`.

Template accuracy while designing (five-fold cross-validation, 51 categories, 240 drawings each):

| Features | Correct |
|---|---|
| silhouette profile (32 numbers) | 37% |
| counted structure (56) | 58% |
| 7 x 7 grid of ink by direction (196) | 71% |
| grid + structure | 79% |
| all, plus scan lines, polar map, stroke ends | 80% |

For scale: people name the category of a sketch correctly 73% of the time over 250 categories (Eitz et al.).

## 5. Accuracy of the shipped recogniser

Two sets that no table has learned from, in black pencil, 460 units wide. **Kept halves:** the `test` half of each file in
`tests/fixtures/quickdraw`; `tests/recognise.test.ts` holds these results as the lower limit. **Every fourth** of all
other drawings we have. Both have been measured several times, and a loss seen there made us lean a little more towards the
old names (how much was chosen on other drawings), so they are fair but no longer untouched.

| | right | wrong name | no name |
|---|---|---|---|
| 43 kinds, kept halves, 2,580 drawings | **75.5%** | **3.2%** | 21.3% |
| the same kinds, every fourth, 3,365 drawings | 75.0% | 3.0% | 22.0% |
| the thirteen later names, every fourth, 888 drawings | 56.0% | 9.3% | 34.7% |
| things without a name here, every fourth, 3,360 drawings | | 17.8% | 82.2% |
| plain shapes, scribbles, a hand, every fourth, 560 drawings | | 3.2% | 96.8% |

Rules that came after the table, each with a test: whose head it is (`heads.ts`: ears on top or a body behind it make an animal of a face), what
stands on a table (`tables.ts`), and a lower bar where the table puts one of the later names first for a whole heap (`FAIR` in `split.ts`).

**When a name pays.** Two people marked the paintings: about 7.3 for a right name, 4.1 for a wrong one, 6.5 for none. So a name has to be right
in about 72 of 100 cases. Every way to a name was measured by itself, and those below that were raised or dropped (`doubt.ts`): one name for a
small part of a larger drawing (28% right), a dog where the table thinks of another animal at 0.12 or more (10%), a thing that grew beyond
recognition by what joined it (28%). Dogs that pass are still right in about 60% only; stricter rules would have cost too many real ones.
People who take their time draw differently: 88 careful pictures (`tests/fixtures/typical.ts`, three to five trembling hands each) are right in
96 of 100 cases. A duck is still read as another bird, a dog with pointed ears often as a cat, and a horse in one outline gets no name.

Right and wrong of 60 in the kept halves:

| Kind | right | wrong | Kind | right | wrong | Kind | right | wrong |
|---|---|---|---|---|---|---|---|---|
| snowman | 57 | 0 | face | 51 | 0 | castle | 38 | 2 |
| star | 57 | 0 | house plant | 51 | 2 | cup | 37 | 2 |
| sun | 57 | 0 | umbrella | 51 | 3 | ocean | 36 | 0 |
| cloud | 55 | 0 | car | 50 | 0 | rainbow | 36 | 1 |
| fish | 56 | 0 | flower | 50 | 3 | the mona lisa | 36 | 1 |
| church | 54 | 0 | smiley face | 49 | 0 | river | 36 | 2 |
| house | 55 | 0 | airplane | 49 | 1 | lightning | 36 | 4 |
| bicycle | 54 | 1 | tree | 49 | 5 | moon | 34 | 0 |
| eye | 52 | 0 | palm tree | 48 | 4 | fence | 33 | 6 |
| sailboat | 52 | 0 | rain | 47 | 2 | bridge | 31 | 9 |
| guitar | 52 | 0 | candle | 47 | 4 | grass | 30 | 4 |
| apple | 51 | 1 | cat | 45 | 3 | bird | 20 | 7 |
| butterfly | 52 | 1 | mushroom | 45 | 4 | dog | 21 | 6 |
| hot air balloon | 52 | 3 | mountain | 43 | 0 |  |  |  |
| wine glass | 51 | 0 | vase | 41 | 2 |  |  |  |

**The later names**, right and wrong: chair 28 and 0 of 30, ice cream 24 and 4 of 30, rabbit 43 and 5 of 60, snail 21 and 1 of 30, campfire 22 and 3 of 30, cake 17 and 2 of 30, table 21 and 2 of 30, teddy bear 16 and 3 of 30, elephant 10 and 2 of 30, tent 15 and 5 of 30, cow 11 and 8 of 30, horse 3 and 4 of 30, duck 1 and 8 of 30. In twenty seconds hardly anybody
draws a horse that is not also a cow or a dog, so `HELD` in `tools/weights.mjs` holds these names back by what they would
take from the old ones. Before they had names, 137 of the 8,100 other drawings in the second set were called a dog; now it is 50.

**Whole pictures:** our own 70 drawings hold 141 things (`node tools/score.ts`): 140 found, 0 wrong names. With a frame
drawn round them 102 of 104. 

**Time.** One look at a heap of strokes: 0.03 ms in the middle, 0.5 ms at worst; a doodle read from nothing 0.2 and 3.7 ms.
Our 70 drawings, 11 marks each on average, measured on 24 December (Apple A18 Pro, 8 GB):

| | median | nine in ten under | longest |
|---|---|---|---|
| a move of the pen | 0.05 ms | 0.15 ms | 1.8 ms |
| a finished stroke | 0.9 ms | 2.4 ms | 20 ms |
| a whole drawing read from nothing | 3.7 ms | 13 ms | 25 ms |

One more mark costs 12 to 17 ms on a board of 300 marks and about 100 ms on one of 1,500. Boards made to be expensive
(1,500 marks on one spot, 40 houses among 500 ticks) take up to 0.8 s, once.

## 6. How it works

`analyze.ts` reads a drawing in about this order. What a step has understood is out of the way of the next.

| Step | File | What it does |
|---|---|---|
| clean | `clean.ts`, `erase.ts`, `again.ts` | steadies each stroke once; cuts what was erased; a line gone over twice is one line |
| colour in | `hatch.ts` | a scribble to and fro is paint: sky, ground, or the colour of the thing under it. Steep green blades stay grass |
| frame | `sets.ts` | a box round the whole picture is its frame; the picture inside is read on its own |
| land | `terrain.ts` | horizon, hills, sea, rainbow |
| plants | `bloom.ts` | petals round a centre, a dome on a stalk, a crown on a trunk, by position and not by order; balloons in somebody's hand |
| things | `near.ts`, `split.ts` | strokes that touch form a heap; a heap is one thing, or is cut where most ink gets a name |
| names | `features.ts`, `match.ts`, `look.ts` | the table proposes, with a trust from 0 to 1; names that begin with `-` are only there to keep quiet about |
| parts | `parts.ts`, `creatures.ts`, `people.ts`, `crafts.ts` | walls, eyes, masts: they confirm the name and tell the painter what is what |
| company | `company.ts`, `belong.ts` | what is around it: a disc among stars is a moon, a crescent at a cup its handle |
| scene | `stage.ts` | mood, night, lights, depth |

What the numbers taught us, beyond the table:

- **Trust depends on the kind.** A name needs 0.72. With every part in place much less will do: a house 0.35, a cloud,
  a bridge or a mushroom 0.45. Half sure of a cat (0.45) was still right five times in six, and half sure of a dog
  (0.35) was nearly always something on four legs.
- **Eyes and a mouth win over the outline.** The innermost line around them is the head, whatever its shape: open at the
  top, square, a heart. Lines further out are hair. A clock has hands and a ball has seams, so they are none.
- **A fish is its waist.** Two hollows across from one another, or a line that crosses itself once, and a fan behind.
- **A thing in two pieces is judged whole first.** Two good names for its halves are worse than one fair name for all.
- **Letters, a lone circle and a square keep quiet**, whatever the table says, and so do most scribbles.

## 7. Traps

- **Half-finished drawings.** The recogniser sees every stage. A circle may become a sun, a face or a clock, so
  a lone circle must stay a circle until something else decides.
- **Quick, Draw! is not our page.** One object per picture, scaled to fit, stopped the moment Google's own
  classifier recognised it. Position, size, colour and crowding have to be tested on synthetic scenes.
- **Ground lines glue everything together.** A long line under a house and a tree touches both. Long background
  strokes must be set aside before grouping by touch.
- **Honest ambiguity.** A plain disc is a moon, a ball or a sun; one arc is a rainbow, a hill or a bridge; a
  zigzag is grass, water or a mountain range. Geometry cannot settle these. Colour and place can.
- **Licence.** The table is derived from CC BY 4.0 data, so the site must credit Quick, Draw!.

## 8. Weak spots, best first

1. **Bridge or rainbow:** both are arcs. Worth trying: uprights between the arcs, or a very flat arc, mean a bridge.
2. **Birds, dogs, bridges** are named in fewer than half of the drawings, and so are cow, horse, bear, duck and elephant.
3. **Floppy ears.** Where the first table saw a face with a long loop on either side, it was 10 people with hair and 3 dogs
   (among 297 and 268 drawings). A rule for the dogs would cost more than it finds.
4. **Spirals** are read as closed shapes, and several bare smileys on one sheet as loose lines.
5. **Rivers and seas as two plain waves**, one-line trees and umbrellas, faces without a mouth.

## Sources

- Google, [The Quick, Draw! Dataset](https://github.com/googlecreativelab/quickdraw-dataset), CC BY 4.0. Format, simplification steps and licence.
- Eitz, Hays, Alexa, [How Do Humans Sketch Objects?](https://cybertron.cg.tu-berlin.de/eitz/projects/classifysketch/), SIGGRAPH 2012. Human accuracy of 73%.
- Fonseca, Pimentel, Jorge, [CALI: An Online Scribble Recognizer for Calligraphic Interfaces](https://webpages.ciencias.ulisboa.pt/~mjfonseca/publications/1999-2004/pdf/aaai02-cali.pdf), 2002. Largest inscribed triangle and quadrilateral of the hull.
- Ouyang, Davis, [A Visual Approach to Sketched Symbol Recognition](https://ijcai.org/proceedings/2009/245), IJCAI 2009. Symbols as images of stroke direction and stroke ends.
- Fitzgibbon, Pilu, Fisher, [Direct least-squares fitting of ellipses](https://www.microsoft.com/en-us/research/?p=150585), 1999, in the stable form of [Halir and Flusser](https://scinapse.io/papers/1515683276), 1998.
