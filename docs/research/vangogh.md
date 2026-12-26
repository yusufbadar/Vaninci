# Vincent van Gogh: specification for the paint engine

Units are board units (1000 x 800). His standard size 30 canvas (92 x 73 cm) has the same shape, so
**1 unit = 0.92 mm of real canvas**, and every size below is also "per mille of canvas width".

Where each statement comes from: **[M]** measured with code on the scans in section 13. **[E]** read by eye from a scan at
full size. **[S1..S4]** found in a source, section 14. **[J]** my judgement. An untagged line in a list shares the tag that ends the list.

Hexes tagged [M] are cluster averages, so they include the shade between paint ridges. The role maps in section 2 are
already cleaned (about +0.04 L, +10% chroma), because the finish pass darkens them again.
ENGINE.md forbids copying a specific work: use the grammar below, never the actual layout of The Starry Night.

## 1. What makes it unmistakable (ranked)

1. **Strokes run in combed, parallel families along a curve.** Each stroke is separate, about 24 x 5 units, and lies 5 to 9 degrees off its neighbours in the night sky and behind a head, 14 to 17 in day skies [M]. *Engine:* one smooth flow field, little angular jitter, hard stroke edges. *Failure:* random angles, or a liquid swirl with no single strokes.
2. **Lights are ringed by separate short dashes**, rings 5.5 to 6.5 units apart, every dash its own colour [M]. *Engine:* straight dashes, tangent to the ring, touching near the core and spaced out at the rim. *Failure:* a radial gradient or solid coloured bands.
3. **Neighbours differ in value, not hue.** In the night whirls 19% of strokes are much darker and 19% much lighter than those around them (over 0.12 L), while hue moves about 5 degrees [M]. *Failure:* hue confetti, or an even tone.
4. **Thick paint with bristle grooves along the stroke**, thinnest in trees and thickest in lights and clouds [S3]. *Failure:* flat colour, or bump noise that ignores stroke direction.
5. **Brushed dark contours that swell and skip, and one ruling pair of opposites**, blue against yellow-orange. *Failure:* an even black outline, or five accent colours of equal weight.

## 2. Pigments and paintbox

| name | hex as painted | real pigment | when | seen in |
|---|---|---|---|---|
| Deep night blue | #283a85 [M] | synthetic ultramarine, near full strength in darks [S3] | 1888-90 | starry_3840, top |
| Working blue | #4a6899, #4672a4 [M] | cobalt blue + zinc white, his day-sky mix [S3] | 1888-90 | starry_3840, crows |
| Arles sky blue | #165279 [M] | he describes this sky as pure cobalt (letter 691) [S4] | Sept 1888 | yellowhouse |
| Prussian blue | #142f4d [M] | in his April 1888 order (593) [S4], absent from NG 3861 [S3] | Arles | roulin, coat |
| Turquoise | #8ea4a4, #9bb9aa [M] | viridian + zinc white [S3] | Saint-Remy, 1889 | cypresses, selforsay |
| Veronese green | #82a539, #8fae8b [M] | emerald green (copper acetoarsenite) + chrome yellow [S3] | throughout | sunflowers_ng, olives |
| Shutter green | #225338 [M] | viridian or emerald green [J] | Arles | yellowhouse |
| Cypress dark | #1e201c, #23362f [M] | viridian and emerald green mixed with ultramarine [S3] | 1889 | starry_3840, cypresses |
| Lemon | #f7ee93, #e6dc81 [M] | pale chrome yellow + zinc white [J] | Arles, 1888 | sunflowers_ng, wall |
| Chrome yellow | #dbbf4e, #bc9f2d [M] | lead chromate; he ordered lemon, No. 2 and No. 3 (593) [S4] | 1888-90 | crows, wheat |
| Deep yellow | #9a8220, #85661c [M] | pure deep chrome, no white [S3] | 1888-90 | cypresses, wheat darks |
| Orange | #a1672d [M], #c98a10 [E] | orange lead or chrome orange [J] | roofs, moon rim, beard | yellowhouse, crops/sn_moon |
| Vermilion | #c4472b [E] | mercury sulphide, pure, for poppies [S3] | touches only | cypresses, poppies |
| Earth red-brown | #896940, #754d29 [M] | ochres and reds [J] | paths, 1890 | crows, path |
| White | #d4d5c6 [M] | zinc white, very thick in clouds [S3]; he also bought lead white in 1888 (593) [S4] | throughout | cypresses, cloud |
| Red lakes | pinks, violets | geranium and other lakes (593) [S4]; many have faded, so old pinks look near white and violets look blue [J] | 1888-90 | almond, irises |

**Value [M]:** darkest paint L 0.19 (#111413, cypress), lightest 0.94 (#f7ee93). Night skies sit at 0.30 to 0.69, their lights at 0.72 to 0.87. Arles daylight sits at 0.62 to 0.94.
**Chroma [M]:** blues 0.08 to 0.13, yellows 0.10 to 0.14, greens 0.03 to 0.08 (0.14 in fresh leaves), clouds about 0.02.
**Temperature:** light is yellow (hue 95 to 110), shade is green to blue (125 to 260). Skin shade really is green: #8d9d70 beside #eceab7 [M].

### Every role, default mode `saintremy`

```ts
const DAY = {
  skyHigh:'#4a7bab', skyLow:'#93bbb3', cloud:'#e3e4d4', cloudShade:'#a5b1d2', sun:'#f0d552', sunGlow:'#e2c04a', moon:'#dcbf38', moonGlow:'#d5dba4', star:'#e9dfa0',
  ground:'#bfa24a', groundFar:'#8f9f5a', grass:'#7d9148', hill:'#5f7f86', hillFar:'#8aa0b0', mountain:'#56748f', snow:'#e4e6da', path:'#b39668', sand:'#d3bd82',
  water:'#4f86a6', waterLight:'#a9cbbd', waterDeep:'#2c5480', foliage:'#4f7556', foliageLight:'#93b088', foliageDark:'#1f3a2f', trunk:'#6a5a40', stem:'#6f9a3e',
  petal:'#e0b52e', petalAlt:'#4f62a8', pollen:'#7d5a1c', fruit:'#c8702c', mushroom:'#bf4a2e',
  wall:'#e0cf8c', wallShade:'#9aa582', roof:'#c07a3c', door:'#2d6b47', window:'#2b4a5c', windowLit:'#f0cf4e', stone:'#a9a58a', brick:'#b0603a', wood:'#94703e', metal:'#7d93a0',
  hull:'#b5482c', sail:'#e8dfc0', mast:'#5c4a30', skin:'#d9c48f', skinShade:'#93a374', cheek:'#c98f5c', lip:'#b4583f', eyeWhite:'#d5dbbd', iris:'#4f8a7c', pupil:'#1c2f33', hair:'#a9702f',
  cloth:'#2f527c', clothAlt:'#8fab9c', fur:'#b98339', furShade:'#6f5030', fish:'#c9a14a', wing:'#d8a93c', heart:'#bf3f2c',
  wallpaper:'#8fb3a5', wallpaperAlt:'#b9d6c5', table:'#c4ab2c', tableEdge:'#8f7a22', vase:'#cfae3e', shadow:'#3c5573',
  formA:'#dcb83a', formB:'#cc7a35', formC:'#4a78ac', formD:'#6fa078', formE:'#cdd594', formF:'#6a6ba3', contour:'#2a4565', paper:'#cdb68a',
}
const NIGHT = {
  skyHigh:'#2b3e8c', skyLow:'#7c9aa0', cloud:'#a9b8a6', cloudShade:'#5f7f96', sun:'#dcb83a', sunGlow:'#c99a2c', moon:'#dcbc34', moonGlow:'#cdd68f', star:'#e9dfa0',
  ground:'#26363f', groundFar:'#2f4568', grass:'#4a5a38', hill:'#304a8c', hillFar:'#4f6a98', mountain:'#2c3f7e', snow:'#9fb3c4', path:'#8a8672', sand:'#8f8a68',
  water:'#1f4468', waterLight:'#e0e6b4', waterDeep:'#0b2436', foliage:'#3f5a62', foliageLight:'#869c9a', foliageDark:'#1b2326', trunk:'#3a3026', stem:'#4b6a45',
  petal:'#d9b545', petalAlt:'#5a6fb5', pollen:'#5e4a22', fruit:'#b8602e', mushroom:'#a8452f',
  wall:'#7e8f96', wallShade:'#3f4f63', roof:'#8a5a40', door:'#20324a', window:'#e6c33f', windowLit:'#f2cf45', stone:'#6b7980', brick:'#7f4a38', wood:'#5d4c38', metal:'#5c7486',
  hull:'#6f3a30', sail:'#b9bfae', mast:'#2b2a28', skin:'#b9a574', skinShade:'#5f7a66', cheek:'#b07a4c', lip:'#8f4a3c', eyeWhite:'#b7c2a8', iris:'#3f7570', pupil:'#10202a', hair:'#8a5a2c',
  cloth:'#27406a', clothAlt:'#5f8088', fur:'#8c673a', furShade:'#46403a', fish:'#a58a4c', wing:'#b08f45', heart:'#9f3a30',
  wallpaper:'#3f6a80', wallpaperAlt:'#6a97a0', table:'#97862c', tableEdge:'#5a5226', vase:'#a98f35', shadow:'#141c33',
  formA:'#cfae38', formB:'#b0642e', formC:'#33539a', formD:'#4f7a68', formE:'#a9b57c', formF:'#4a4c86', contour:'#0f1930', paper:'#b39c72',
}
```

- **Taken from measured clusters:** sky, moon, moonGlow, star, ground, grass, hills, path, foliage, stem, petals, pollen, wall, wallShade, day roof and door, eyes, cheek, skinShade, hair, cloth, clothAlt, day wallpaper, table, vase; at night also water, wall, contour, shadow, window.
- **Judgement:** everything else, chiefly snow, day water, boat, animals, fruit, brick, forms, lip, paper. Check these by eye first.
- petalAlt scans at #35577d but reads as blue-violet (irises_1920). cloudShade is the lavender seen in crops/sheet3.

## 3. Colour mapping for crayon marks [J, built from the measured clusters]

Keep the crayon's hue, move it onto a tube colour, light it with yellow, shade it with green or blue.

| crayon | light | mid | shade | why |
|---|---|---|---|---|
| red | #d9663f | #bf402b | #7a2f3a | vermilion lit with orange, shaded toward lake |
| orange | #e8ae4a | #d07f2e | #8f4f2a | orange lead; set it near a blue |
| yellow | #f4e88c | #e0b93a | #a07f22 | lemon, chrome, deep chrome: three tubes, not one plus black |
| green | #a9bd6a | #5f8f56 | #1f4438 | emerald green with yellow; viridian and ultramarine below |
| blue | #8fb0c8 | #3f6ba6 | #283a85 | cobalt with white; ultramarine below |
| purple | #a8a3c8 | #6a66a4 | #3a3a72 | leans blue; put ochre touches beside it |
| pink | #e8cdb8 | #cf9a88 | #9a7a86 | lake and white, warmed; shade goes mauve |
| brown | #b99258 | #896040 | #4a3428 | ochre and red, one dark green stroke in the shade |
| black | #3a4a66 | #1c2a44 | #11131b | dark means blue or green; never under L 0.19 |
| white | #ece9cf | #d4d5c6 | #9fb0bd | yellow in light, blue in shade |
| grey | #b4bfb4 | #8398a0 | #536a7b | his greys are green-blue, chroma 0.02 to 0.04 |

Uncoloured (black line only): sky `skyHigh` to `skyLow`; ground `ground`; house `wall` and `roof`; tree `foliage`; water `water`; face `skin`; sun and moon their own roles; flower `petal` with `pollen`; unknown closed shape `formA`, then its opposite for the next (A with C, B with F).

## 4. Brushwork in numbers

Median with the middle half in brackets, weighted by area. Found by segmenting scans and keeping stroke-shaped pieces.

| surface (material) | length | width | bend, end to end | spacing | angle off neighbours | value step | opposite hue | from |
|---|---|---|---|---|---|---|---|---|
| night sky, level band (1) | 28 (14-43) | 5.1 (4-8) | 11 deg | 5 | 5 deg | 0.07 | 0% | starry [M] |
| night sky, whirl (1) | 22 (13-34) | 5.2 (3.5-7) | 20 deg | 4.5 | 8 deg | 0.10 | 2% | starry [M] |
| day sky, stormy (1) | 26 (14-50) | 8.7 (4-15) | 25 deg | 5 | 14 deg | 0.07 | 0% | crows [M] |
| day sky and cloud (1, 2) | 28 (12-50), up to 100 [E] | 9 (4-17) | 22 deg | 7.5 | 17 deg | 0.07 | 0% | cypresses [M] |
| star halo dash (3) | 12-22 [E] | 3.5-5.5 [E] | straight | rings 5.5-6.5 [M] | tangent | 0.10 [J] | 5% [J] | crops/polar_venus |
| moon or sun halo dash (3) | 30-38 [E] | 5-7 [E] | straight | rings 7.5 [M] | tangent | 0.10 [J] | 5% [J] | crops/polar_moon |
| water (4) | 20-45 [E] | 3-5 [E] | under 10 deg | 6.5 | 11 deg | 0.11 | 1% | rhone [M] |
| ploughed ground (5) | 16 (10-24) | 5 (3.5-8) | 27 deg | 9.6 | 13 deg | 0.08 | **27%** | sower_kmm [M] |
| path (5) | 30-57 [E] | 3-5 [E] | follows path | 5 [E] | | | red-brown beside green | crops/sheet3 |
| wheat, tall grass (6) | 15-21 (8-36) | 4.6-7 (3-15) | 17-27 deg | 4-5.5 | 9-20 deg | 0.06-0.09 | 0% | cypresses, crows, reaper [M] |
| leaves (7) | 13 (8-20) | 3.7-4.7 (3-6) | 22-31 deg | 4 | 15-30 deg | 0.10 | 0-7% | olives, starry [M] |
| cypress (7) | 18 (12-22) | 4.7 (3-8) | 16 deg | 2.6 | 6 deg | 0.04 | 0% | starry [M] |
| cobbles, stone (8) | 14 (7-23) | 5 (3-8) | 24 deg | 4 | 15 deg | 0.09 | 2% | cafe [M] |
| wall (9), wood (10) | 22 (9-35) | 4.8 (3-10) | 19 deg | 4.5 | 10 deg | 0.09; flat walls less, about 0.03 [E] | 1% | the cafe awning [M], standing in for walls |
| skin (11), share of head width | 0.05 (0.025-0.10) | 0.019 (0.01-0.045) | 26 deg | 0.016 | 14 deg | 0.06 | 0% | selforsay [M] |
| cloth (12) | 38 (19-58) | 6 (4-15) | 23 deg | 7.4 | 9 deg | 0.08 | 0% | selforsay [M] |
| portrait backdrop (0) | 25 (13-41) | 6 (4-9) | 23 deg | 9 | 9 deg | 0.06 | 0% | selforsay [M] |

Objects (13) and visitor paint (14): the wall row, along the long axis. Shadow (15): the ground row in blue-violet.
Cross-check: a published hand estimate for The Starry Night gives widths of 1 to 16 units and lengths of 13 to 65 [S1]. My segmenter splits some strokes, so treat short lengths as a floor.

**Layers [J]**

| layer | grid | length x width | share present | alpha | height | brush |
|---|---|---|---|---|---|---|
| 0 lay-in, 0.08 L darker | 46 x 37 | 60 x 16 | all | 0.85 | 0.35 | dry |
| 1 main strokes | 112 x 90 | 26 x 6, then the material row | all, coverage about 2 | 0.95 | 0.8-1.0 | loaded |
| 2 lights and darks, +/- 0.13 L, half and half | 112 x 90 | 22 x 4.5 | 35% | 1.0 | 1.2 | loaded |
| 3 fine, only where `detail` > 0.45 | 170 x 136 | 13 x 3.5 | all there | 1.0 | 0.9 | loaded, dab |

- `vangogh.ts` now lays main strokes at 54 x 10.5: twice the measured length and width. Below 700 px output width, scale strokes up 1.3x so they stay over 3 px wide [J].
- To reach the two median columns (angle, value step), draw jitter evenly from plus or minus twice the listed value. In `vangogh.ts` that is a `turn` factor of about 0.55 in sky (now 0.22), 1.05 in trees (now 0.6), up to 1.4 in wheat (now 0.7), and a value factor of 0.36 (now 0.17) [J from M]. These are upper ends: the flow's own curvature adds some spread.
- **Opposite-hue strokes depend on material** [M]. The current fixed 7% everywhere is wrong for wheat (0%) and for ploughed earth (27%).
- Two colours on one brush for about a third of strokes, 0.04 to 0.08 L apart; NG 3861 shows wet paint dragged through wet [S3].
- Blunt start, dry ragged end over the last 20 to 30%. Paint is opaque: gaps come from the dry end, not from transparency [J].
- Plainly bare ground is rare: 0.2 to 0.5% of the Starry Night's sky, counted by a colour threshold [M]. Weave showing through thin, dry stroke ends is much commoner [E]. Its warm tone against blue is deliberate [S3].

## 5. Direction

**Sky.** Strokes have no arrowhead, so add double-angle vectors (cos 2a, sin 2a) and halve the angle at the end. Two whirls, one moon and seven soft streams added this way match the stroke angles of The Starry Night to 7 degrees on average, 95% within 20 [M]. Place them afresh from the seed:

```glsl
// board units. Strokes wind into BOTH hooks c1 and c2, like a yin-yang; c1 == c2 gives plain rings.
vec2 whirl(vec2 p, vec2 c1, vec2 c2, float R, float pitch){
  vec2 a = normalize(p - c1 + 1e-3), b = normalize(p - c2 + 1e-3), z = vec2(a.x*b.x - a.y*b.y, a.x*b.y + a.y*b.x);
  float t = 3.14159 + 2.0*pitch, r = length(p - 0.5*(c1 + c2))/R;
  return exp(-r*r*r*r) * vec2(z.x*cos(t) - z.y*sin(t), z.x*sin(t) + z.y*cos(t));
}
vec2 stream(vec2 p, vec2 c, vec2 s, float ang){ vec2 d = (p - c)/s; return exp(-dot(d,d)) * vec2(cos(2.0*ang), sin(2.0*ang)); }
// V = 0.1*vec2(1,0) + 1.4*whirl(big) + 0.9*whirl(small) + 0.9*whirl(l,l,R,0.0) per light + 0.9..3.0*stream(...); a = 0.5*atan(V.y, V.x);
```

- **Inputs that fit [M].** Big whirl: `c1` and `c2` 172 units apart, `R` 190, pitch 0.33 rad, so strokes sit 19 degrees inside the tangent. Small whirl: 37 apart, `R` 120, pitch 0.18. Centres 205 to 235 apart, the small one lower.
- The streams then pull the big whirl's visible hooks together, to 103 units in the fitted field and 82 in the painting; the small one's stay 30 to 38 apart [M]. So do not feed `whirl` the spacing you see. As painted the whirls are 307 and 160 units across [S1].
- **A whirl is two hooked commas, not one spiral.** Look at crops/sn_vortex, crops/sn_bgfield, crops/sn_fit [M].
- One river crosses the board: it enters at the left sloping down at 20 to 55 degrees, levels off 12 to 22% of the way across, climbs at 30 to 50, crests above the big whirl at about 20% of the height, then curls down into it [M]. Streams have half-sizes of 50 to 400 units.
- Keep one calm band 100 to 150 units tall, level within 5 degrees [M]. Without it the whirls do not read.

**Round lights.** Tangent to the ring up to a hard rim: alignment stays over 80%, then drops to between 20 and 45% within 6 to 9 units [M]. No spiral. A moon also bends the sky out to about 210 units; a star does not [M].
**Water.** Level. Reflections are columns of level dashes [M].
**Ground.** Paths: strokes run along the path. Ploughed earth: fan from a point just above the horizon; near strokes 1.6x longer than far [J]. Wheat: 60 to 80 degrees, leaning one way within patches of 100 to 200 units, patches meeting at an angle (crows_1920) [E].
**Hills.** Combed down the slope at 30 to 60 degrees, or parallel to the ridge line in bands (starry_3840, crops/sheet3) [E].
**Foliage.** Round trees: C-shaped dabs stacked like scales, each clump turning on its own centre [E]. Cypress: long flames, 6 degrees of spread, slightly S-shaped. Olives: curls, 30 degrees of spread [M].
**Walls.** Level brushing on house walls; lemon backgrounds cross in small level and upright patches, like basket weave [E].
**Faces.** Forehead near upright, fanning; temple and hair sweep back along the skull; strokes round the eye follow the lid; cheek runs down toward the jaw; beard falls away from the mouth (crops/so_viz) [M].
**Behind a head.** Parallel to the silhouette in the first 20 units (16 degrees off), loosening to 29 degrees at 20 to 40 units, unrelated to it beyond 80 [M]. Past that, curls 80 to 120 units across [E]. Never rays from the head.

## 6. Contours

- **Width:** median 2.3 to 5.2 units; the widest tenth reaches 5 to 10. A dark line is there along 71 to 100% of the edge, broken by tiny skips of 1 to 3 units, not long gaps [M: nine edges on a coat, a face and night hills, placed by hand, so read the share as an upper limit]. In `kit.path`: width 4.5, vary 0.45, piece 45 to 70, overlap 0.1, taper 0.3 [J].
- **Colour:** #35525f to #576d73 on a pale coat, olive #555837 on the shaded cheek, #0d1120 on night hills; 0.10 to 0.18 L darker than the darker side [M]. In NG 3861 the pigment is ultramarine with some emerald green [S3].
- **By object [E]:** blue on clothes, hills and the table line; ochre to red-brown (#a0622d) on yellow vases and warm walls; dark green on leaves.
- In 1889 he expected people to complain about contours a finger wide in his mountains (letter 805) [S4]. That is about 17 units, so hills may take a line of 8 to 12.
- Outlined: hills, cypresses, houses, clothes, tables, vases, petals. Not outlined: sky, clouds, water, wheat [E].

## 7. Light and form [J unless tagged]

- Form comes from stroke direction and colour. Hardly any cast shadow: at most a violet-blue patch 20 to 40 units deep under a figure.
- Lit side: +0.13 L, hue toward 100, chroma +15%. Shade: -0.13 L, hue toward green or blue, same chroma.
- Highlights are separate thick strokes of pale yellow, L 0.87 to 0.93 [M], on 3 to 6% of the lit side.
- Distance: value contrast halves and hue turns blue; stroke width hardly changes.
- Night is not dark. The sky's colour clusters run from L 0.30 to 0.69, centred near 0.50. Anything under 0.30 belongs to the land: cypress, village, bushes, the lines of the hills [M].

## 8. Surface

- `height` by material: lights 1.4, clouds 1.3, foreground wheat 1.2, water 1.0, sky 0.85, walls 0.8, skin 0.75, cloth 0.7, leaves 0.6, cypress 0.5 [J]. The order follows NG 3861: thickest in foreground wheat and clouds, thin and even in cypresses and sky [S3].
- Ridges run along the stroke; a lip of paint stands at its far end. Rake light from the upper left, about 25 degrees above the canvas [J].
- Linen, plain weave, about 0.8 units per thread in life; draw it at 2 to 3 units so it survives on screen [J]. Show it only where paint is thin.
- He told his brother to wash excess oil out of thick paint, and NG 3861 was never varnished [S3]. Gloss 0.3 to 0.5, on ridge tops only. No yellow varnish, no crackle except short cracks in thick white.

## 9. Subject recipes [E and J, with M numbers from above]

- **Empty canvas:** night. River, one double whirl, a moon, 6 to 9 stars, low hills, a cypress, all placed by seed and never where The Starry Night has them.
- **Sky by day:** cobalt to turquoise low down, 2 to 4 fat clouds rolled in arcs, whites thickest, lavender shade.
- **Sky by night:** strokes choose among #22315c #354e85 #4a6899 #6c85a0 #8d9da9 [M]; 6% pale yellow-green in the river, 2% mauve-brown #8c7870.
- **Sun:** disc of radius r, strokes across it, 3 to 5 dash rings, then dashes radiating to 4r. Nearby sky turns yellow-green (reaper) or gold (sower).
- **Moon:** crescent with an orange rim, pale lemon inside the curve. Halo from 1.1r to 2.5r: lemon #d5dba4, then mint #acbb93, then single mint and yellow dashes on blue [M].
- **Stars:** core 0.16 to 0.3 of the halo radius: yellow, white or orange. Halo radius 23 to 70 units, 3 to 11 rings: warm pale, then mint or white, then blue-white with sky between the dashes [M]. Every star differs; one is much bigger and whiter.
- **Clouds:** a fat scroll with a curled end; strokes follow the curl; no outline.
- **Hills:** 2 or 3 overlapping waves that echo the sky's curve, each with a dark top edge.
- **Mountains:** low and blue, the ridge one wavy dark line.
- **Tree:** clumps of C-dabs in 3 greens over dark, twisted trunk outlined in blue. Tall and narrow: a cypress of flames with brown lines among the greens.
- **Grass or field:** leaning patches, 5% dark gaps, a few red dabs along the front edge.
- **Water:** level dashes, darker near the bank. Under each light a column of dashes 21 to 31 long and 4 to 5 thick: 18 units wide near the light, 30 to 50 lower down, up to 240 long; lemon, then orange, then green [E, rhone].
- **House:** flat warm wall, nearly straight edges, roof strokes down the slope, blue-dark panes with a grid, green shutters. At night 1 to 3 windows in chrome yellow.
- **Boat:** flat bands of red, green and blue along the hull, dark contour, dark mast lines.
- **Flower:** each petal one or two thick strokes from the centre out, some bent; centre a ring of brown and orange dabs; one petal turned or missing.
- **Vase of flowers:** table line at 82% of the height, drawn in blue; lemon wall; vase in two tones; 7 to 15 heads crowding past the rim.
- **Face:** directions from section 5; yellow light, green shade, orange-red at lip, ear and beard; green-blue eyes with dark lids; curling backdrop.
- **Standing figure:** 3 to 5 flat colour areas with contours; no features under 60 units tall.
- **Animal or unknown shape:** strokes along the long axis, wrapping at the edges; contour; a few violet-blue strokes beneath. Birds: two thick strokes in a loose M (crows).
- **Single loose line:** one loaded stroke in its colour, a dark blue echo beside half of it.

**What he adds that a doodle lacks**
- A horizon away from the middle: 62 to 73% down under a big sky (starry), or 27 to 42% down over a big field (sower, crows, reaper) [E].
- One dark vertical from the ground almost to the top edge, off-centre (starry left, cypresses right) [E].
- Hills and sky that share a curve; paths that converge; things cropped by the frame [E].
- A second light answering the first: a window or a reflection [E].
- One colour pair in charge, roughly 60% cool to 15% warm or the reverse [J].
- Do not sign it "Vincent": the painting is the visitor's.

## 10. Modes

| | `saintremy` (default) | `arles` | `reed` |
|---|---|---|---|
| name | Saint-Remy, 1889 | Arles, 1888 | Reed pen, 1888 |
| colour | blues and greens, L centred near 0.50 | yellow against blue, L centred near 0.70 [J], C 0.09 to 0.14 [M] | brown ink on cream paper only |
| flow | whirls, bend 20 deg | level weave, sun rays, bend 14 deg [M sower sky] | hatching follows the form |
| main stroke | 26 x 5.5 | ground 16 x 5, sky 12 x 4.4, walls 22 x 5 [M] | see below |
| value step | 0.10 | street 0.03 (few strokes found), ground 0.08 [M]; flat walls about 0.03 [E] | tone comes from density |
| opposite hue | sky 2%, leaves 5% | ploughed ground 27%, elsewhere 0 to 2% [M] | none |
| contour | blue, 4.5 units, skips 15% | coloured, 3 units, skips 5% [E] | dark ink, 3 to 4 units |
| relief | 1.0 | 0.8 | 0 |

```ts
const ARLES_DAY = { skyHigh:'#1a5f8c', skyLow:'#5f9cba', sun:'#f4e27a', sunGlow:'#e0a93a', ground:'#c9b06a', path:'#c2a968', wall:'#e3c983', wallShade:'#bccb98', roof:'#c8743a', door:'#1f7a45', wallpaper:'#f3e98c', wallpaperAlt:'#e6dc81', table:'#c0ad27', contour:'#8a5a34' }
const ARLES_NIGHT = { skyHigh:'#3a64a0', skyLow:'#4a77b2', star:'#e6e2c8', wall:'#d6c962', wallShade:'#79836e', path:'#8d8a7c', ground:'#c79450', window:'#e9c94a', contour:'#1c2838' }
const REED = { paper:'#f0e6ce', contour:'#4a3c26', shadow:'#7a6b4d', wallShade:'#a2926d' }  // ink dark, mid, diluted [M reed1]
```

**Reed pen marks (crops/sheet4_reed) [E, colours M].** No cross-hatching: parallel patches that change direction with the form.
- Near ground: bold hatching 21 to 52 x 3 to 6 units, 6 to 9 apart, sloping 40 to 60 degrees, blunt ends, ink darker where it pools.
- Middle distance: grass and trees as fans rising from a clump, 15 to 36 x 2 to 3.6.
- Far fields: dots 2 to 4.7 units wide, 6 to 9 apart; upright ticks 10 to 20 long. **Mark size falling with distance is the perspective.**
- Stones and bushes: C-shaped hooks 10 to 21 units wide, line 2 to 3.
- Sky: bare paper, clouds in thin diluted scrolls 1 to 2 units wide. About 45% of the sheet, margins left out, stays bare paper [M].
- Two strengths of the same ink, with faint grey pencil or chalk lines beneath. A crayon colour sets only how dense the marks are.

## 11. What gives a fake away

1. **One spiral with an eye, and whirls everywhere.** He paints two big whirls in a whole sky, each with two hooks, beside level bands.
2. **Glow as a gradient, or as neat rings of one colour.** His halo is loose straight dashes in 4 or 5 colours, with sky between them at the rim.
3. **Hue noise.** Vary value first (0.07 to 0.10 L), keep hue within 10 degrees, and use opposites only where section 4 says.
4. **Everything equally thick, long and wild.** Length, spread and thickness change with the material: cypress is calm, olive leaves are not.
5. **Black outlines and grey shadows.** His darks are blue, green or brown-violet.
6. Dashes curved to hug the ring; his are short straight chords.
7. Strokes that cross a contour, or a contour of even width.
8. A murky night, or a canvas texture stronger than the paint.

## 12. Facts for the public page

1. In 1888 he wrote that "the night is even more richly coloured than the day". https://vangoghletters.org/vg/letters/let678/letter.html
2. In the same letter he told his sister that stars are not simply white: some look lemon, others pink, green or blue. (same link)
3. He painted his starry sky over the Rhone at night, working under a gas lamp. https://vangoghletters.org/vg/letters/let691/letter.html
4. From his window in Saint-Remy, in 1889, he watched the countryside before sunrise with only the morning star in the sky. https://vangoghletters.org/vg/letters/let777/letter.html
5. He painted sunflowers quickly, in one session, because the flowers wilted. https://vangoghletters.org/vg/letters/let666/letter.html
6. One paint order from April 1888 lists 20 large tubes of lead white, 10 of zinc white and more than 20 of chrome yellow. https://vangoghletters.org/vg/letters/let593/letter.html
7. The National Gallery's cypress landscape was probably painted in a single sitting, and its dark lines are ultramarine and emerald green, not black. https://www.nationalgallery.org.uk/upload/pdf/leighton_reeve_roy_white1987.pdf
8. Researchers counted 14 eddies in The Starry Night, from 4.2 to 27.6 cm across, and found its brightness follows a pattern seen in real turbulence. https://arxiv.org/abs/2310.03415

## 13. Reference files

They stay outside the project. This is what each one showed:

| file | look at it for |
|---|---|
| crops/sheet1.jpg, crops/sheet2.jpg | all paintings at a glance, with 10% rulers |
| crops/sheet3.jpg | 1:1 details: reflections, path, clouds, hill contours, house, sunflower |
| starry_3840.jpg, crops/sn_vortex.jpg | night palette, two-hooked whirl, single strokes |
| crops/sn_bgfield.jpg, crops/sn_fit.jpg | measured flow; the section 5 formula drawn alone |
| crops/sn_moon.jpg, crops/sn_venus.jpg, crops/polar_*.jpg | halos, and halos unrolled into rows |
| selforsay_1920.jpg, crops/so_face.jpg, crops/so_viz.jpg | face directions, green shade, curls behind the head |
| cypresses_1920.jpg, crows_1920.jpg | day skies, clouds, wheat, paths |
| reaper_1920.jpg, sower_kmm_1920.jpg | suns; opposite hues in ploughed ground |
| olives_1920.jpg, irises_1920.jpg, almond_1280.jpg | leaves, trunks, outlined flowers |
| rhone_1920.jpg | water and reflections |
| cafe_1920.jpg, yellowhouse_1920.jpg, sunflowers_ng_1920.jpg | the `arles` mode |
| reed1_1920.jpg, crops/sheet4_reed.jpg | the `reed` mode (reed2_1920.jpg: marks only, its colour is off) |
| roulin_1920.jpg | warm skin, Prussian blue coat (photo of a framed picture, colour less exact) |
| self_3840.jpg | Paris, 1887: not used here |

## 14. Sources

- [S1] Ma and others, "Hidden Turbulence in van Gogh's The Starry Night", 2024. https://arxiv.org/abs/2310.03415
- [S2] Aragon and others, "Turbulent luminance in impassioned van Gogh paintings", 2006. https://arxiv.org/abs/physics/0606246 They compare brightness across gaps of 17 to 340 units and call 565 units the largest eddy, against 307 in [S1]. Nothing above depends on it.
- [S3] Leighton, Reeve, Roy and White, "Vincent Van Gogh's A Cornfield, with Cypresses", National Gallery Technical Bulletin 11, 1987 (painting NG 3861), read by OCR. Link in fact 7. Its findings are for one painting.
- [S4] Van Gogh's letters 593, 666, 678, 691, 777 and 805, read as search extracts, not whole letters: https://vangoghletters.org
- Not used: Li, Yao, Hendriks and Wang, "Rhythmic brushstrokes" (2012). Only its abstract could be opened, so no number here comes from it.
- Images: Wikimedia Commons, listed there as public domain or CC0.
