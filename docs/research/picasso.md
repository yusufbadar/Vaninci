# Pablo Picasso: style specification

For whoever writes `src/engine/styles/picasso.ts`. Read `docs/ENGINE.md` first. Sizes are board units (**u**; board 1000 x 800, y down; 1 u = 0.1% of picture width). Angles: 0 = horizontal, 90 = vertical.

- **[M]** measured (numbers) or seen (shapes) by me on the reference files. **[S1]**... sourced, links in section 12. **[J]** my own judgement: change it if the picture says so. **[T]** judgement that I drew as a flat test picture, and it worked.
- `R/` is the folder of reference scans, close-ups in `R/crops/`. They were for looking at only and stay outside the project.
- `T/` is the folder of the first trials, outside the project as well. The test drawings that decided the manner were `T/out/mock/growing.jpg` (a house, then a tree, then a sun: the planes stay put), `T/out/mock/sheet2.jpg` (house, portraits), `T/out/mock/faces.jpg` (six face seeds). Code to port: `T/mock3.mjs` (`base`, `split`, `clash`, `pick`) and `face()` in `T/mock.mjs`. Flat, no brushwork: only a proof of the numbers.
- **Gap:** no picture made after 1930 was measured. The 1930s portrait manner comes from museum texts [S3 S4 S5]; its numbers are [J], anchored on the 1907-1925 canvases below.
- **Rights:** he died in 1973 and most of his work is still protected in many countries. This file describes a manner. No recipe here is one picture's layout, and every layout choice must be seeded so results vary.

## 1. What makes it unmistakable
| # | cue | what the engine must do | what failure looks like |
|---|---|---|---|
| 1 | One head, two views | A profile line runs down inside a front-on face and splits it into two colours; the eyes do not match in size, height or iris colour (recipe in section 9) | A symmetrical smiley with one eye moved |
| 2 | Flat planes that run through everything | Extend the subject's own straight edges into the background and change colour at every crossing | Random shards or low-poly mosaic with no link to the drawing |
| 3 | A black line that changes | 3-17 u wide, often on one side of a form only, missing on about a quarter of the edges, turning cream where it crosses a dark plane | Even outline on everything: colouring book or stained glass |
| 4 | Loud colour held by quiet colour | Black, brown, grey and off-white planes sit between the bright ones | Rainbow with nowhere to rest |
| 5 | Pattern as a plane | Stripes, lozenges or dots fill one whole plane and stop dead at its edge | Pattern that wraps round the form, or is everywhere |

## 2. Palette
Every hex in this section is **[M]** (median of a patch, or a colour cluster of the whole canvas). Any hex elsewhere that does not appear here is **[J]**. Paint names are [S1] where marked, otherwise likely by colour only [J].

**Colour cubism, 1907-1925**

| name | hex | L C h (OKLCH) | paint | file | use |
|---|---|---|---|---|---|
| vermilion | #b62a11 | .51 .18 32 | vermilion [S1] | musicians1921_moma | lips, lozenges |
| rose red | #e6545a | .64 .18 21 | red lake and white | biscuits1924 | first accent, roof |
| brick red | #963f3e | .48 .12 23 | iron red | threedancers1925 | dark partner of red |
| terracotta | #924f30 | .50 .10 44 | Mars orange [S1] | musicians1921_phila | brown things |
| ochre yellow | #cba33f | .74 .13 87 | cadmium or Mars yellow | compote1915 | dark yellow |
| sand | #ceac6c | .76 .09 82 | Mars yellow [S1] | threedancers1925 | floor, table |
| guitar ochre | #ae7d35 | .62 .11 74 | ochre | musicians1921_moma | wood |
| cobalt | #3d7aca | .58 .14 256 | cobalt blue | biscuits1924 | first blue |
| ultramarine | #182266 | .29 .12 270 | ultramarine [S1] | threedancers1925 | deep blue, night |
| sky blue | #5894b3 | .64 .08 231 | Prussian blue and white [S1] | threedancers1925 | sky, water |
| pale blue | #8fbada | .77 .06 241 | cobalt and white | biscuits1924 | light partner of blue |
| lilac grey | #989daf | .70 .03 273 | blue, white, black | musicians1921_phila | shade on white |
| lilac pink | #dac9dd | .86 .03 321 | lake and white | biscuits1924 | wallpaper |
| flesh pink | #e0ab9b | .78 .07 38 | vermilion and white | demoiselles1907 | skin |
| sage | #789d8b | .66 .05 164 | green and white | biscuits1924 | quiet green |
| black green | #3b4f4b | .41 .03 179 | black and green | threedancers1925 | dark plane |
| dark brown | #533327 | .36 .05 41 | umber | threedancers1925 | trunk, table edge |
| black | #1e1a17 | .22 .01 | bone black [S1] | musicians1921_moma | line, big dark planes |
| off-white | #e0ddd6 | .90 .01 | lead or zinc white [S1] | threedancers1925 | light planes |
| cream | #ecf0e7 | .95 .01 | zinc white | biscuits1924 | flipped line, highlights |

**Blue Period, 1901-1904** (lavie1903, oldguitarist1903): wall #205e6a .45 .06 214 | wall light #3f636d .48 .04 217 | door #1e3c4f .34 .05 238 | deep blue #083648 .31 .05 229 | mantle #0f2e3b .29 .04 229 | cloth #214855 .38 .05 221 | skin light #809485 .64 .03 152 | skin mid #507771 .54 .04 187 | skin shade #5c7670 .54 .03 179 | hair light #507677 | white cloth #9dc1bc .78 .04 184 | warm relic (guitar) #39433c .37 .02 155 | darkest #20272d, #101418. Paint: mostly Prussian blue and ultramarine [S9, extract only].

**Analytic cubism, 1909-1912** (mandolin1910, horta1909, factory1909, majolie1914): cream #e7dfcf .91 .02 80 | warm mid #c9baa2 .80 .03 78 | ochre grey #a79782 .69 .04 77 | cool grey #94918d .66 .01 | slate #5f6062 .49 .00 | umber #706650 .51 .03 83 | sky violet grey #998d8e .66 .02 9 | wall light #c9af8a .77 .06 75 | wall ochre #b39265 .68 .07 75 | shaded wall #5e5750 .46 .02 68 | roof light #c8a072 .73 .08 70 | roof orange #975021 .51 .11 50 | yellow wall #d09347 .71 .12 70 | ground #ba7e4d .64 .10 59 | edge umber #785c44 .50 .05 62 | grey wall #b3a197 | leaves #345738 .42 .07 147, #4f6d65 .51 .04 175, #96937d, #919079, dark #2f433e, #2f3f25.

Other patches: #3d5f8a (cobalt wall) #937b41 (khaki) #c48174 (rose) #425151 (teal) #959992 (grey white) #ced1d6 (light grey) #0e1011 (deep black) #bf9a9a (greyed pink).

**Share of canvas**, 11 clusters, percent:
- threedancers1925: #373332 15.5, #4a3c38 15.1, #54595e 11.1, #bc9f9c 10.9, #2c2b2c 9.8, #7f746a 9.2, #6a96ab 8.5, #d3cac4 6.9, #cca664 4.9, #87413f 4.6, #1e1e1d 3.4
- musicians1921_phila: #48402b 12.5, #594f36 11.2, #9f9ea3 10.9, #353220 9.9, #696748 8.7, #c8c7c2 8.6, #191809 8.6, #262515 8.2, #894d2e 8.0, #8a6339 7.0, #857e69 6.5
- biscuits1924: #acacb4 23.2, #ddd6d8 15.7, #4b5354 11.5, #29343a 10.1, #8c8e7d 8.9, #767358 8.2, #16191e 7.3, #e3565a 5.0, #3a7ccb 4.1, #7caacf 3.7, #2f6299 2.3
- lavie1903: #26575c 18.1, #1c4c53 16.5, #316367 12.6, #12424d 12.1, #0f3745 9.2, #497373 7.9, #67847c 6.7, #819688 6.4, #0d2b38 6.3, #0d1c22 3.0, #92b7b2 1.1 | oldguitarist1903: #25363c 12.6, #233034 11.8, #2d3e40 11.7, #43666a 11.4, #1f3d4c 10.4, #395b60 10.2, #334544 9.6, #464b3e 7.4, #20282c 6.0, #2d4e56 5.8, #5b7d7a 3.1
- mandolin1910: #978f85 16.3, #847e73 14.8, #aaa092 14.6, #bbb1a1 13.1, #736c60 9.9, #cfc5b4 8.7, #5f584b 7.8, #4a4336 5.4, #e7e0d2 5.3, #362e24 2.9, #191412 1.3 | horta1909: #cab191 17.3, #b3a38f 16.8, #c4a277 12.9, #a1937f 12.1, #b5956c 11.5, #908470 8.8, #a8855a 7.6, #7c7466 5.9, #6b6154 3.5, #946e44 2.0, #57493b 1.6

| [M] | lightness p5 / 50 / 95 | chroma p50 / p95 | near black (L < .32) | near white (L > .80) | saturated (C > .09) |
|---|---|---|---|---|---|
| threedancers1925 | .28 / .46 / .81 | .024 / .097 | 22% | 7% | 9% |
| musicians1921_phila | .21 / .46 / .83 | .031 / .096 | 24% | 9% | 8% |
| biscuits1924 | .24 / .64 / .90 | .021 / .162 | 16% | 19% | 12% |
| lavie1903 | .27 / .41 / .64 | .049 / .067 | 13% | 0% | 0% |
| oldguitarist1903 | .28 / .36 / .50 | .028 / .048 | 24% | 0% | 0% |
| mandolin1910 | .36 / .65 / .87 | .020 / .044 | 4% | 14% | 0% |
| horta1909 | .53 / .70 / .78 | .047 / .083 | 0% | 1% | 1% |

- Even the colourful pictures are only 3-12% saturated [M]. A visitor expects more, so aim for 35-45% saturated, 10-15% black or near black, 15% off-white, the rest muted [T: a first test sheet with far more black looked gloomy, the sheets with this limit look lively].
- Temperature. Cubist: no light, so no warm or cool side; colour belongs to the plane. Blue: lights lean green (hue 150-190), darks lean blue (215-240) [M]. Analytic: lights warm cream (hue 80), middles neutral grey (chroma under .01), darks warm umber (hue 60-80) [M].

## 3. Colour mapping
**Crayon to paint, default mode** [J unless the hex is in section 2]. Light, main and dark are the three steps used when one coloured thing is cut into planes; main covers at least half of it. Partner is the colour for a plane that crosses it.

| crayon | light | main | dark | partner | blue mode | analytic | why |
|---|---|---|---|---|---|---|---|
| red | #ef7f78 | #e6545a | #963f3e | #789d8b | #836867 | #b17d65 | rose red reads as red beside sage |
| orange | #f0b070 | #e8863a | #975021 | #8fbada | #898775 | #c29f78 | orange is rare in the pictures; kept for the visitor |
| yellow | #f6dc84 | #f2c230 | #ae7d35 | #989daf | #91a185 | #d3bc8d | measured yellows are ochre; brightened so a sun still shines |
| green | #9cc08a | #2f8a5b | #345738 | #e0ab9b | #508d7b | #98a379 | green against pink is a constant pair |
| blue | #8fbada | #3d7aca | #182266 | #ceac6c | #416b8b | #78808a | three measured blues, sand beside them |
| purple | #d3c6ea | #9a80c9 | #4a3a78 | #cba33f | #626490 | #957984 | purple against acid yellow or green [S4] |
| pink | #dac9dd | #e58fa3 | #c48174 | #3b4f4b | #89798c | #bd9289 | pinks need a dark neighbour |
| brown | #b08158 | #924f30 | #533327 | #8fbada | #5d706e | #958369 | terracotta to umber |
| black | #4b5354 | #1e1a17 | #0e1011 | #e0ddd6 | #0a272e | #362c1d | black is a colour here: large flat planes of it |
| white | #f6f5ee | #ecf0e7 | #989daf | #3d7aca | #9ebec6 | #ecdfcc | white is shaded with lilac grey, never beige |
| grey | #ced1d6 | #94918d | #4b5354 | #e6545a | #57747e | #948877 | one red plane wakes it |

`tint(c)` for the default mode: as in `vangogh.ts`, pull the hue to these stops (OKLCH hue: hex): 5 #e58fa3, 22 #e6545a, 34 #d8462a, 55 #e8863a, 88 #f2c230, 122 #a9b84a, 152 #2f8a5b, 195 #3f8f96, 232 #5894b3, 257 #3d7aca, 296 #9a80c9, 335 #c98fc0, 365 #e58fa3; mix .80, keep 45% of the lightness difference. Chroma under .03: L > .88 cream, L < .30 black, otherwise grey at the same L.

**Who gets which colour** (2 and 3 [T], 1 and 4 [J]):
1. Things first. The visitor's colour (or the role) is main; the other pieces of that thing take light and dark in turn; a piece crossed by a guide line takes the partner.
2. Backdrop planes, largest first, take from their zone's family the colour with the best score: `min(.6, smallest difference to neighbours, 1.3 x smallest difference to things) - (1 if a neighbour has it) - .8 x (share of the zone it already fills) + up to .08 of seeded chance`, where difference = `|dL| + .6 x distance in (a,b)`. Find neighbours by testing points 5 u either side of each edge. Families: day sky = cobalt, sky blue, pale blue, lilac pink, cream, lilac grey, ultramarine; ground = sand, sage, flesh pink, ochre yellow, terracotta; room = sage, lilac pink, sand, pale blue, rose red, cobalt, off-white, black green, black.
3. Dark ones (black, black green, ultramarine, terracotta) fill at most 12% of a zone together and never a plane over 10% of it. At most five saturated hues in one picture.
4. Goal: edges longer than 40 u step by .30 or more in L on 60% of them, the rest by at least .12 with 60 degrees of hue between (measured steps are in section 7). The day roles keep house and sky, boat and water, face and wallpaper at least .13 apart; red roof, green tree, vase and petals are within .10 of the plain sky or wallpaper role, so step 2 is needed for them.

**Tint in the other modes** [J] (OKLab, L 0..1; results for plain crayon colours are in the table): blue `L' = .10 + .68 L`, `(a,b)' = .30 (a,b) + (-.029, -.021)`, chroma capped at .07. Analytic `L' = .12 + .79 L`, `(a,b)' = .22 (a,b) + (.006, .029)`, chroma capped at .07, or .11 for hues 40-75.

**Uncoloured things.** All 73 roles, `[day, night]`; mix by `night`.

```ts
const CUBIST: Record<Role, [string, string]> = {
skyHigh:['#3d7aca','#182266'], skyLow:['#8fbada','#3d5f8a'], cloud:['#ecf0e7','#989daf'], cloudShade:['#b7a3dc','#4a4a7c'], sun:['#f2c230','#e8a53a'], sunGlow:['#e6545a','#b8434c'],
moon:['#ecf0e7','#f1ecd2'], moonGlow:['#8fbada','#8fbada'], star:['#f2c230','#f6d45a'], ground:['#ceac6c','#533327'], groundFar:['#937b41','#3b4f4b'], grass:['#4f9a5c','#1f4f46'],
hill:['#789d8b','#2c5560'], hillFar:['#3d5f8a','#4a4a7c'], mountain:['#6f66a8','#3a4470'], snow:['#ecf0e7','#b9c3dc'], path:['#e0ab9b','#86606a'], sand:['#e3c684','#7e6a4c'],
water:['#5894b3','#1f4a78'], waterLight:['#8fbada','#5894b3'], waterDeep:['#3d5f8a','#182266'], foliage:['#2f8a5b','#1c5149'], foliageLight:['#9cc08a','#4d8a6a'], foliageDark:['#2f3f25','#15332f'],
trunk:['#533327','#2f1f1c'], stem:['#345738','#15332f'], petal:['#e6545a','#b8434c'], petalAlt:['#dac9dd','#7a6cb0'], pollen:['#f2c230','#e0ad2c'], fruit:['#e6545a','#a83c44'],
mushroom:['#e6545a','#a83c44'], wall:['#ecf0e7','#8f93b5'], wallShade:['#9a80c9','#4a4a7c'], roof:['#e6545a','#963f3e'], door:['#3d7aca','#1f3f78'], window:['#3d5f8a','#182266'],
windowLit:['#f2c230','#f6d45a'], stone:['#989daf','#51587a'], brick:['#924f30','#5c3226'], wood:['#ae7d35','#6b4a26'], metal:['#959992','#4b515c'], hull:['#b62a11','#7a2418'],
sail:['#ecf0e7','#a9b0cc'], mast:['#533327','#2f1f1c'], skin:['#f0c9a0','#c09a7c'], skinShade:['#5894b3','#3d5f8a'], cheek:['#e6545a','#b8434c'], lip:['#b62a11','#8c2a1e'],
eyeWhite:['#ecf0e7','#d5d9dd'], iris:['#3d7aca','#5894b3'], pupil:['#1e1a17','#100e0e'], hair:['#1e1a17','#12121c'], cloth:['#3d7aca','#1f3f78'], clothAlt:['#e6545a','#963f3e'],
fur:['#cba33f','#7e5f2c'], furShade:['#533327','#2f1f1c'], fish:['#f0a040','#a85a2c'], wing:['#b7a3dc','#7a6cb0'], heart:['#e6545a','#b8434c'], wallpaper:['#789d8b','#2c5560'],
wallpaperAlt:['#dac9dd','#5a4f7a'], table:['#ceac6c','#6b4a26'], tableEdge:['#533327','#2f1f1c'], vase:['#3d7aca','#1f3f78'], shadow:['#1e1a17','#100e0e'], formA:['#e6545a','#a83c44'],
formB:['#f2c230','#c2962c'], formC:['#3d7aca','#1f4a90'], formD:['#b7a3dc','#6f66a8'], formE:['#789d8b','#2c5f56'], formF:['#e0ab9b','#8e6470'], contour:['#1e1a17','#0e0d10'],
paper:['#d3cac4','#4a4a60'] }
const BLUE: Record<Role, [string, string]> = {
skyHigh:['#205e6a','#0f2e3b'], skyLow:['#5b7d7a','#1e3c4f'], cloud:['#819688','#2d4e56'], cloudShade:['#3f636d','#1f3d4c'], sun:['#c9cfae','#9fae98'], sunGlow:['#809485','#507677'],
moon:['#cfd8c4','#cfd8c4'], moonGlow:['#67847c','#5b7d7a'], star:['#9dc1bc','#9dc1bc'], ground:['#2d4e56','#233034'], groundFar:['#26575c','#25363c'], grass:['#43666a','#25363c'],
hill:['#1c4c53','#0f3745'], hillFar:['#316367','#1f3d4c'], mountain:['#395b60','#1e3c4f'], snow:['#9dc1bc','#67847c'], path:['#67847c','#395b60'], sand:['#809485','#464b3e'],
water:['#1e3c4f','#0d2b38'], waterLight:['#43666a','#2d4e56'], waterDeep:['#0f2e3b','#0d1c22'], foliage:['#12424d','#0f3745'], foliageLight:['#497373','#26575c'], foliageDark:['#0f2e3b','#0d1c22'],
trunk:['#39433c','#20272d'], stem:['#334544','#20282c'], petal:['#8f7f86','#5d5a68'], petalAlt:['#9dc1bc','#5b7d7a'], pollen:['#b7ac78','#7d7a5c'], fruit:['#7a6a55','#4a463e'],
mushroom:['#809485','#507677'], wall:['#67847c','#395b60'], wallShade:['#395b60','#1f3d4c'], roof:['#1e3c4f','#0d2b38'], door:['#0f2e3b','#0d1c22'], window:['#0d2b38','#0d1c22'],
windowLit:['#b7ac78','#c9b877'], stone:['#497373','#2d4e56'], brick:['#5a5f58','#383f40'], wood:['#464b3e','#2b302c'], metal:['#5b7d7a','#395b60'], hull:['#20272d','#101418'],
sail:['#819688','#5b7d7a'], mast:['#39433c','#20272d'], skin:['#809485','#507771'], skinShade:['#5c7670','#2d4e56'], cheek:['#8a8a80','#5f6e6c'], lip:['#6a5f68','#4a4853'],
eyeWhite:['#92b7b2','#67847c'], iris:['#12424d','#0d2b38'], pupil:['#101418','#0b0e11'], hair:['#101418','#0b0e11'], cloth:['#214855','#0f2e3b'], clothAlt:['#083648','#0d1c22'],
fur:['#39433c','#2b302c'], furShade:['#20272d','#101418'], fish:['#5b7d7a','#395b60'], wing:['#819688','#497373'], heart:['#7d5a62','#54424c'], wallpaper:['#26575c','#12424d'],
wallpaperAlt:['#1c4c53','#0f3745'], table:['#39433c','#233034'], tableEdge:['#20272d','#0d1c22'], vase:['#5b7d7a','#395b60'], shadow:['#0d1c22','#0b1216'], formA:['#205e6a','#12424d'],
formB:['#809485','#507771'], formC:['#1e3c4f','#0d2b38'], formD:['#464b3e','#2b302c'], formE:['#5b7d7a','#395b60'], formF:['#9dc1bc','#67847c'], contour:['#0d1c22','#0b0e11'],
paper:['#395b60','#20282c'] }
const ANALYTIC: Record<Role, [string, string]> = {
skyHigh:['#978f85','#4a4336'], skyLow:['#cfc5b4','#736c60'], cloud:['#e7e0d2','#aaa092'], cloudShade:['#847e73','#5f584b'], sun:['#d09347','#b39265'], sunGlow:['#c9af8a','#947a55'],
moon:['#e7e0d2','#cfc5b4'], moonGlow:['#aaa092','#847e73'], star:['#cfc5b4','#cfc5b4'], ground:['#b39265','#6b6154'], groundFar:['#b3a38f','#7c7466'], grass:['#919079','#565b48'],
hill:['#908470','#57493b'], hillFar:['#b3a197','#5f6062'], mountain:['#847e73','#4a4336'], snow:['#e7dfcf','#aaa092'], path:['#cab191','#847e73'], sand:['#c4a277','#7c7466'],
water:['#736c60','#4a4336'], waterLight:['#aaa092','#736c60'], waterDeep:['#5f6062','#3b3d41'], foliage:['#4f6d65','#2f433e'], foliageLight:['#96937d','#5f6a58'], foliageDark:['#345738','#2f3f25'],
trunk:['#785c44','#4a3a2c'], stem:['#706650','#453f33'], petal:['#c8a072','#8e7250'], petalAlt:['#cfc5b4','#978f85'], pollen:['#d09347','#9a6f3c'], fruit:['#ba7e4d','#7c5636'],
mushroom:['#b3a197','#6f665e'], wall:['#c9af8a','#7c7466'], wallShade:['#5e5750','#3f3a33'], roof:['#975021','#5f3a22'], door:['#4a4336','#2a2520'], window:['#5f6062','#33353a'],
windowLit:['#d09347','#d09347'], stone:['#aaa092','#6b6154'], brick:['#946e44','#5c4630'], wood:['#a8855a','#6a5339'], metal:['#94918d','#5f6062'], hull:['#785c44','#4a3a2c'],
sail:['#e7e0d2','#aaa092'], mast:['#57493b','#362e24'], skin:['#cfc5b4','#978f85'], skinShade:['#847e73','#4a4336'], cheek:['#c8a072','#8e7250'], lip:['#946e44','#5c4630'],
eyeWhite:['#e7e0d2','#bbb1a1'], iris:['#5f584b','#362e24'], pupil:['#191412','#191412'], hair:['#4a4336','#2a2520'], cloth:['#94918d','#5f6062'], clothAlt:['#a79782','#6b6154'],
fur:['#785c44','#4a3a2c'], furShade:['#4a4336','#2f281f'], fish:['#cfc5b4','#847e73'], wing:['#bbb1a1','#7c7466'], heart:['#975021','#5f3a22'], wallpaper:['#aaa092','#5f584b'],
wallpaperAlt:['#978f85','#4a4336'], table:['#b5956c','#6b6154'], tableEdge:['#57493b','#362e24'], vase:['#785c44','#4a3a2c'], shadow:['#362e24','#191412'], formA:['#c4a277','#7c7466'],
formB:['#94918d','#5f6062'], formC:['#e7e0d2','#aaa092'], formD:['#785c44','#4a3a2c'], formE:['#b39265','#6b6154'], formF:['#736c60','#4a4336'], contour:['#362e24','#191412'],
paper:['#bbb1a1','#5f584b'] }
```

`contour(c, night)`: cubist returns black, or cream #ecf0e7 when c has L < .35; blue returns its contour mixed 15% with c; analytic mixes 25%.

## 4. Brushwork in numbers
Measured strokes [M]: moma 1921 white leg 6.5-15 u wide, 30-80 u long, lightness spread inside a plane (p5-p95) .05-.09; blue walls 12-17 x 40-60 u, spacing 11-20 u, lightness sd .014-.021; analytic "bricks" 20-36 x 11-15 u in lights, 13-18 x 4-6 u in darks, with a small ridge of paint at each end, sd .041 (`R/crops/fv_strokes.jpg`, `fv_strokes2.jpg`, `lv_wall.jpg`, `og_wall.jpg`, `mm_white.jpg`).

| mode | pass | cols x rows | length x width | brush | rules [J] |
|---|---|---|---|---|---|
| cubist | 0 | full-screen quad | - | - | one `ctx.g.quad` pass that copies `fields.sharp`: plane colour with hard edges, no strokes |
| cubist | 1 body | 100 x 80 | 50 x 10 | loaded | `clip 1`, lod 0, segments 1, turn +-.05 rad, L +-.025, alpha .85, height .35 |
| cubist | 2 scumble | 48 x 38 | 80 x 14 | dry | on one plane in three only: L +.05, alpha .5, so an older colour shows through |
| blue | 0 lay-in | 44 x 35 | 80 x 34 | soft | lod 3, L -.03, clip 0 |
| blue | 1 body | 80 x 64 | 50 x 14 | loaded, dry | lod 1, segments 4, L +-.02, height .25, clip 0 on walls, 1 on figures |
| analytic | 0 lay-in | 44 x 35 | 60 x 24 | dry | umber, L -.06, alpha .7 |
| analytic | 1 bricks | 110 x 88 | 27 x 12 | dab, loaded | L +-.04, height .8, clip 1; open edges share a `part` (section 6) |
| analytic | 2 small | 150 x 120 | 15 x 5 | dab | kept only where L < .55 or `detail` > .5 |

## 5. Direction
- **Cubist:** one direction per plane, along its long axis (moma leg 92 degrees, sleeve 94, table 180 [M]). If a neighbour's direction is within 25 degrees, turn this one by 90: in biscuits1924 the pink wall runs at 87 and the lilac wall beside it at 6 [M]. Set it per fill: `flow: { mode: 'angle', at: [radians], force: 1 }`; `ambient()` returns vertical for materials 0-1, horizontal for the rest.
- **Blue:** walls are brushed loosely round 9 degrees, a door at 90 [M, oldguitarist1903]; spread +-35 degrees [J]. On figures follow the limb. No swirls.
- **Analytic:** bricks lie horizontal (1-6 degrees) whatever the tilt of the facet [M, femmeviolon1911]; background strokes 12-32 degrees [M, mandolin1910].
- Never let strokes circle a sun or run in rivers: that is van Gogh.

## 6. Edges and line
**Planes, 1914-1925** [M], six pictures, planes over 0.1% of the canvas (800 u2):

| size of plane | count per picture | board area |
|---|---|---|
| over 4% | 2-7 (largest 9-17%) | over 32,000 u2 |
| 1-4% | 11-23 | 8,000-32,000 |
| 0.3-1% | 23-42 | 2,400-8,000 |
| under 0.3% | 53-101, many of them pattern pieces | under 2,400 |

Median long side 75-177 u, short side 31-49 u, length to width 2.0-3.5 (upper quarter 2.6-7). Total length of plane edges 12,000-20,000 u.

**Edge angles** [M], percent of edge length within 7.5 degrees of each angle; use as a lookup for free cuts:

| angle | 0 | 15 | 30 | 45 | 60 | 75 | 90 | 105 | 120 | 135 | 150 | 165 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| cubist | 18 | 8 | 4 | 4 | 5 | 9 | 26 | 7 | 5 | 3 | 3 | 7 |
| analytic | 12 | 7 | 5 | 6 | 8 | 11 | 21 | 9 | 7 | 7 | 4 | 5 |

So most cuts are near upright or near level but a few degrees off true, and only a quarter are real diagonals.

**How to cut** (cubist, in `compose()`; 1, 2, 3 and 6 [T], the rest [J]):
1. **Base planes come from the seed alone**, 9 in the sky or wall and 4 in the ground, so nothing jumps while the visitor draws. Cut a unit zone of 1000 x 800, then stretch it to the real zone (sky and ground apart, or slivers appear along the horizon). Repeat: pick a piece at random with weight area^.45, cut it at a random 15-85% of its long side, with an angle from the table +-5 degrees; refuse a cut that leaves under 1,200 u2 or a short side under 22 u. A cut divides one piece only, so it ends on an older cut: T-junctions, no grid. Simulated with 60 pieces, mean of 40 seeds: 5-6 planes over 4%, 24-27 at 1-4%, 22-24 at 0.3-1%, largest 9-11%, 13,300 u of edges, angles as in the table.
2. **Then guide lines, in the order things were drawn.** Guides are straight runs over 40 u in an outline (walls, roof slopes, mast), the axis of a round thing tilted 4-12 degrees, the visitor's own straight lines; up to 14, each extended 60-250 u past the thing. A guide splits only the planes it crosses within that reach (for 40 u or more and most of the plane's width). The larger part keeps its colour, the smaller gets a new one.
3. **Then clashes.** Only planes that touch a new thing with a difference under .14 change colour. Everything else stays as it was.
4. Things: same loop inside each outline, `clamp(round(area / 6000) + 2, 2, 8)` pieces. Whole picture 45-70 planes. Leave `part` unset and each fill gets its own number; `fields.ts` counts 1-240, so stay under that. Turn about half of each closed curve into straight chords (simplify at 4-6% of its size) and leave the other half round: all chords looks low-poly, all curves looks like clip art.
5. Neighbours share the edge exactly, no gap. Where a guide enters a thing by more than 20 u, the overlap is its own plane in the partner colour, as if both were see-through.
6. Slip: move colour planes 8-30 u off the drawn contour, up to 28% of the width of a small thing [M, `R/crops/bis_apple.jpg`]. The contour stays where the visitor drew it.
7. One edge in ten may show a thin reserve of bare ground, 1.5-3.5 u [M, `R/crops/dem_body.jpg`].

**Analytic facets** [M, threshold dependent]: 110-160 per picture; area median 0.33%, upper quarter 0.62%, top tenth 1.4%; long side 86-161 u, short side 36-77 u in mandolin1910, a quarter smaller in factory1909. Seen, not measured: smallest and most crowded at the subject, larger and paler toward the corners. To make them [J, not drawn]: the same cut with 45 base pieces, angles from the analytic row, limits 500 u2 and 14 u, and `round(area / 2600) + 3` pieces inside each thing.

**Passage** [M for the steps, J for the shares]: the lightness step across a facet edge is .17-.27 at the edge but only .04-.13 at 80 u away, so facets melt into the next one on their far side. Leave 25-35% of facet edges open: no line, no step over the last 30-60% of the edge, both sides the same mid tone. In the engine: give the two facets the same `part` number, because `clip` stops a stroke only where the part changes, so strokes then cross the open edge. Never open more than one side of a facet. See mandolin1910, seatednude1910, `R/crops/fv_strokes.jpg`.

**Black line** [M], widths in u:

| picture | p10 | p25 | median | p75 | p90 | total length |
|---|---|---|---|---|---|---|
| threedancers1925 | 3.4 | 4.4 | 6.8 | 10.3 | 16.6 | 15,800 u |
| musicians1921_phila | 1.8 | 2.7 | 4.5 | 12.6 | 18.0 | 7,200 u |
| musicians1921_moma | 1.7 | 1.7 | 2.2 | 4.4 | 9.2 | 6,300 u |
| femmeviolon1911 | 2.9 | 3.9 | 5.4 | 8.8 | 12.8 | 11,300 u |
| majolie1914b | 2.0 | 2.9 | 2.9 | 5.9 | 10.7 | - |

- Roles in threedancers1925 [M]: body contour 4-6 u, structural bars and rings 6-10 u, black wedges 10-30 u wide in armpits, necks and crotches. One ring runs from 9 to 14 u in a single turn. Cream line beside a dark bar about 3 u.
- Use [J]: contours `width 6`, main armature 9, features 3.5, all `Brush.loaded`, `piece: 0` or 120, `taper .15` (blunt ends, not calligraphy), `vary .35`, `wobble .6`. Add 3-6 solid wedges where two limbs or branches meet.
- Presence [J, from the maps]: half to three quarters of plane edges carry a line. Skip it where a shape sits on black, on about a quarter of the others, and often on the lit side of a limb.
- Counterchange: where the line crosses into a plane with L < .35 it becomes cream; split the path at the plane edge (`R/crops/ph_head1.jpg`, `ph_head3.jpg`).
- Blue mode: contour 3.5 u dark blue [M, `lv_wall.jpg`], alpha .8, melted on the shadow side, never black. Analytic: 3-9 u broken straight segments, 60-160 u long, that stop in the middle of nowhere.

## 7. Light and form
| [M] median lightness, dark side / light side | at the edge | 30 u away | 80 u away |
|---|---|---|---|
| 1921-25 (phila, dancers, biscuits, cardplayer) | .24-.35 / .67-.77 | same | same |
| compote1915 | .37 / .60 | same | same |
| mandolin1910 | .41 / .68 | .52 / .70 | .58 / .71 |
| factory1909 | .48 / .74 | .56 / .74 | .61 / .70 |
| horta1909 | .54 / .71 | .63 / .72 | .69 / .73 |

- **Cubist: no light at all.** `bulge: 0` on every fill, drop `color2`, no cast shadow except as one more black plane. Lightness changes only by jumps of .39-.47 (median) at edges.
- **Analytic:** each facet is flat and light up to one edge; the plane behind that edge starts dark and recovers: `L(d) = L0 - .17 exp(-d / 30)`, d in u from the edge. Build it as a linear `grad` from `color` minus .17 at the edge to `color` 70 u in. Range inside one facet: median .19, upper quarter .23 in mandolin1910; .10-.14 in the 1909 landscapes. The light has no single source: let the dark edge fall right or below on about 70% of facets and flip it on the rest [J].
- **Blue:** soft, dim light from one side, `bulge` at 40% of the default, skin from .64 down to .38, no highlight above L .80, no cast shadow.

## 8. Surface and pattern
- The top layer went on fast, wet into wet, over earlier dried layers; impasto is uneven; there is no overall varnish [S1]. Finish: matte, gloss .15, black planes .30, relief lighting at half the van Gogh strength [J].
- Linen of 17 x 18 threads per cm [S1] is far below 1 u on a large canvas, so hide the weave at normal size; let it appear faintly (pitch about 2 u, with `fine()`) only when zoomed in [J].
- Drying cracks in thick black and red paint, with an older colour showing inside, and he liked them [S1 S2]. Cells 10-25 u [M, `bis_red.jpg`]. At most two planes per picture, line .6 u, faded with `fine()`.
- Sand mixed into paint: grain 1.5-2.5 u [M, `bis_apple.jpg`], on one plane at most.
- Household enamel dried hard, glossy and without brush marks [S7, extract only]: one plane in ten may be perfectly smooth, gloss .5.

**Patterns.** One plane in eight, two to four per picture, never touching, planes over 2,500 u2. Build them as fills and lines in `compose()`. [M] sizes in u; enlarge by the factor in the last column or they vanish on a phone [J].

| pattern | measured size | colours | file | scale up |
|---|---|---|---|---|
| stripes | period 7.8, light stripe 3.5, uneven, tilted 5-10 degrees off the plane; heavier bars period 19.5 | white and red; blue and black | threedancers1925 | 2 |
| lozenges | 27 x 70 triangles with an upright spine; or rhombus 44 x 87 with a 1.2 black line inside a 6.6 olive band | red, yellow, blue; ochre and brick | mm_diamond, ph_diamond | 1 |
| lattice on lozenges | line 2.6-2.9 | black | mm_diamond | 1.5 |
| dots | diameter 4-5, spacing 6.5-7, slightly tall, placed by hand | green and black on warm grey; red, yellow, black on brown | comp_dots_green, comp_dots_red | 2.5 |
| net on black | line 1.6, cell 13 | cream on black | ph_head1 | 1.5 |
| wavy lines | pitch 4.5 | black on grey | musicians1921_moma (mask) | 2 |
| wood grain | wave period 2.8 fine, or 26 broad | ochre and brown | compote1915, cardplayer1914 | 2 |
| wallpaper star or leaf | motif 60-100 tall, strokes 5-8 | dark on olive | threedancers1925 | 1 |
| outlined leaves | 60-90 long, line 1.5-2.5 | white on dark | biscuits1924 | 1.3 |
| straw or fur dashes | 6-10 x 3 at pitch 13-16; fur 12-18 x 1.5-2 | dark on light | bis_leaf, mm_white | 1.3 |
| print texture [J, no size measured] | rows of grey dashes 2 high, 4-14 long, row pitch 7; five parallel lines at pitch 5 for music | grey on cream | cardplayer1914, compote1915 | 1 |

No letters or words anywhere: dashes only.

## 9. Subject recipes
All [J] unless marked; built from observed habits in the named files. Default mode first; "A" is the change in analytic mode, "B" in blue mode.

- **Empty canvas:** 14 backdrop planes in sand, pale blue, lilac pink and sage, only .05-.10 apart in lightness, three armature lines at alpha .25. B: a bare blue wall with a floor line at y 620. A: pale ochre facets with an empty centre.
- **Sky, day:** 5-8 tall wedges that meet the horizon and pick up the lines of roofs and masts. Cobalt, sky blue, pale blue, one lilac, one cream. No gradient. A: same +-45 degree lozenges as the land, 50-120 u, each with one lighter and one darker side [M, horta1909, factory1909].
- **Sky, night:** ultramarine, black, dark lilac, black green; one plane carries the dot pattern. B: two blues, darker at the top.
- **Sun:** the disc is cut by one guide line into yellow and orange halves offset by 6-10 u; 7-11 triangular rays of unequal length (.5-1.2 r beyond the disc), alternating yellow and rose [T]; black ring 6 u on one side only. No glow. B: a dull pale disc. A: an ochre disc in three facets.
- **Moon:** full disc in pale blue with a cream crescent cut by a straight edge. **Stars:** four or five crossing strokes, 12-26 u, 3-5 u wide, or four-point lozenges; no halo.
- **Clouds:** two or three stacked bars with cut corners, cream and lilac, black underline on one (landscape1919).
- **Hills:** the crest becomes 2-3 straight chords; one light and one dark plane per hill, one of them striped like a ploughed field.
- **Mountains:** a triangle with its ridge at 35-45% of the width, light and dark halves; snow is a cream lozenge slipped 10-20 u.
- **Trees:** crown of 3-8 leaf-shaped lobes (tested: seven, 1.1 r long, .55 r wide, 50 degrees apart, one upright in the middle [T]), each split light and dark along its spine; trunk split light half, dark half [M, horta1909; loose oval leaves 80-150 u in landscape1908]. Default: two greens plus one blue or black lobe, black wedge where trunk meets crown. Palm: 7-9 fronds [M, factory1909]. Conifer: 3-4 triangles, light and dark sides alternating.
- **Grass, field:** one or two big planes; straw dashes on one, stripes on the other. No blades.
- **Water:** stacked flat bands 14-30 u high with slanted ends in four blues, cream and one black; one zigzag line of 4 u. Reflection: the object's colours in 2-3 of the bands, shifted 10-20 u.
- **House:** front light, side dark and folded out so both are seen, roof in one or two planes, walls spreading apart upward by 3-6 degrees (reverse perspective) [T], one small plain door or window, no frame, no chimney smoke detail [M for the reductions, horta1909, factory1909]. Extend a roof slope and a wall edge into the sky. One wall may carry stripes or bricks. Door and window slip 8 u from their outlines.
- **Boat** [J, no reference]: hull a trapezoid cut upright into red and black green; two sails in different colours whose overlap is a third; the mast line runs 40-80 u past the sail and down into the water; water bands cut across the hull.
- **Flower:** 5-8 lozenge petals alternating two colours, two of them black-edged; centre a ring, half black and half yellow; stem a 5 u bar with one leaf split light and dark.
- **Vase of flowers:** vase cut lengthwise into three strips with shoulders at different heights, mouth tipped up to a full ellipse as if seen from above; table top tilted up until it is almost a wall, with a dark front edge; one patterned plane as cloth.
- **Bottle:** three lengthwise strips (pale blue, black, mid blue) with shoulders at different heights, round label across two strips [M, biscuits1924]. **Fruit:** round outline, one inner edge like a second profile, the colour plane slipped sideways by up to 28% of its width, stalk a black tick [M, `bis_apple.jpg`]. **Guitar:** double-lobed body, one lobe light and one dark, ring for the sound hole, 3-5 string lines, a long dark neck shifted off the axis [M, musicians1921_moma, majolie1914].
- **Standing figure:** 7-12 planes: small head (1/7 to 1/8 of the height) treated as a face; chest one plane frontal, hips turned as another; one arm raised or bent at a sharp angle if the doodle allows; limbs long tapering shapes with a black wedge at each joint; hands three or four fat blunt fingers. Costume in lozenges or stripes. B: stretch the height by 1.15-1.25, bow the head 10-20 degrees, one knee up.
- **Animal or unknown closed shape:** head in profile with a front-on ring eye; body in 2-4 planes cut along its longest chord; legs as straight bars, alternating light and dark; fur dashes on one plane. A plain shape gets 2-4 planes from formA-formF, one patterned, plus its slipped contour.
- **Scribbled patch of colour:** one flat plane of that colour, its outline straightened to 5-8 chords and slipped 8-14 u.
- **Single loose line:** it becomes the armature: black, 8 u, blunt, kept exactly where it was drawn, running on past both ends as a 3 u line for 60-120 u. Every loop it closes becomes a flat plane. Its main direction gives the backdrop its first two cuts.

**Face, step by step** (default mode; own design in the 1930s portrait manner; drawn and checked [T] except the ear and the paint texture, see `T/out/mock/faces.jpg`). Input: outline, `eyeL`, `eyeR`, `mouth`. Let rx, ry be half the width and height of the outline, (0,0) its centre, u right, v down, both in units of rx, ry. s = +1 or -1 by seed.
1. **Profile line**, facing s; m = height v of the middle of the mouth (default .47): (.05s, -1) (.02s, -.35) (0, -.22) nose tip (.46s, m-.24) (.12s, m-.14) upper lip (.22s, m-.05) (.10s, m) lower lip (.20s, m+.08) (.08s, m+.20) chin (.14s, .98). Smooth curve through the points, but keep the run from (0, -.22) to the nose tip straight.
2. **Two colours** [T]. Everything behind the line (side -s, nose included) is the profile half; the rest is the frontal half, and its fill must stop at the line or slivers show behind the jaw. If the visitor coloured the face, the frontal half keeps that colour and the profile half takes its partner. Otherwise choose a pair by seed: peach #f0c9a0 and sky blue; cream and lilac grey; flesh pink and black green; off-white and cobalt; ochre yellow and lilac pink; rose red and pale blue. One half smooth (no visible strokes), the other in thick strokes [S6, extract only].
3. **Eyes.** Keep both positions, then: the one on the profile half is a full front-on almond, .62 rx wide and .32 rx high; the other is 1.27 times smaller, .18 ry higher (9% of face height) and tilted 10-25 degrees. In demoiselles1907 the two eyes are 32% and 41% of the face width and one sits 9% higher [M, `dem_head2.jpg`]. Black ring 4 u, iris a flat disc .13 rx touching the upper lid, two different iris colours, an idea of the 1937 portrait [S3]; cobalt and brick red by default. Lashes: 4-6 straight ticks of 8-14 u on one eye only.
4. **Brow and nose are one line:** from the outer end of the profile eye's brow, along it, down the profile to the nose tip, then a hooked nostril of 6-10 u [M, `dem_head2.jpg`]. A second nostril sits on the same side.
5. **Mouth.** Keep the visitor's curve: a smile stays a smile. Give it two lips as flat wedges; cut it at the profile line and swap colours there, vermilion on the light half and black on the other, or black line on light and cream line on dark [M, `ph_head1.jpg`].
6. **Extra planes:** a flat cheek disc, radius .22 rx, at (.56s, .32), partly hidden by the nose; one plane of a third colour on the frontal half, from (.99s, .12) (.62s, .10) (.34s, .72) (.20s, .97) back along the jaw; optional shade of 10-14 parallel strokes at 55 degrees beside the nose [M, `dem_head5.jpg`]. An ear like a hook at (-.92s, 0), .30 ry high.
7. **Outline:** the visitor's own on the frontal half; on the profile half replaced by 4-6 straight chords, .45-.70 rx long. Width 7 u, profile line 6 u, features 3.5 u.
8. **Hair:** a black shape 1.08 times the head, shifted .16 rx to the back; on it 5-9 parallel wavy bands .08 rx wide, two colours and black in turn, from the crown round the back to ear height; striped hair is a mark of the 1930s portraits [S3 S4]. **Neck and shoulders:** neck .55 rx wide in two planes, light and dark; shoulders 2-4 planes, one striped.
9. Head smaller than 40 u: profile split, two unequal eyes and mouth only.
- A: no colour split. 8-14 facets following brow, nose, cheek and chin, dark side on the shadow edge, eyes as two slanted dark lozenges, hair as parallel arcs. B: no split either. Head bowed 10-20 degrees and lengthened 1.15, eyes closed or deep in shadow, one long nose line, small mouth, dark hair as one mass.

## 10. Three modes
| | `cubist` (default) | `blue` | `analytic` |
|---|---|---|---|
| name | Colour cubism | Blue Period | Analytic cubism |
| note | Bold flat planes, black lines, two views of one face | Quiet figures in a few deep blues | Everything broken into small ochre and grey facets |
| planes | 45-70, flat | no cutting; 5-10 broad zones | 110-160, each shaded |
| slip of colour from line | 8-30 u | 0-3 u | 0, edges open instead |
| lightness p5-p95 | .22-.95 | .25-.78 | .36-.90 |
| chroma median / p95 | .06 / .18 (real: .02-.03 / .10-.16) | .045 / .065 | .02 / .05 |
| hues | up to 5 saturated, plus black and white | one family (150-240) and one warm relic | ochre, grey, umber; one dull green |
| step at an edge | .30-.47, hard | .05-.15, soft over 6-12 u | .17-.27, fading over 30 u |
| line | 3-17 u black, flips to cream | 3.5 u dark blue, melted | 3-9 u umber, broken |
| pattern planes | 2-4 | 0 | 0-1 (print dashes) |
| strokes | along each plane, faint | loose, 14 x 50 u | horizontal bricks, 12 x 27 u |
| shape change | cut and unfolded | stretched 1.15-1.25, bowed | cut, crowded at the centre |

`scene.imagination` decides how much is added, not how cubist it is [J]: at 0 drop pattern planes, rays, extra leaves and striped clothes, keep cuts, slip and faces. A one-line drawing (one unbroken line, `piece: 0`, 4 u, black on cream, no fills) would make a cheap fourth mode; nothing was measured for it.

## 11. What gives a fake away
The five worst, in order:
1. Shards from random points that ignore the subject. Fix: cuts come from the subject's own edges.
2. Gradients inside planes in the flat mode, or flat facets in the analytic one.
3. One even vector outline round everything.
4. Bright colour in every plane, with no black, brown, grey or white between.
5. A tidy symmetrical face with one feature moved and no profile line.

Also:
6. All planes the same size: real ones run from 0.1% to 17% of the canvas.
7. Every edge a diagonal: three quarters are within 22 degrees of upright or level (two thirds in the analytic pictures).
8. Lines crossing as a grid instead of stopping on each other.
9. Colour exactly inside the lines: no slip, no overlap.
10. Perfect computer stripes and dots, or patterns on every plane.
11. Blue mode as a blue filter: the real thing keeps greenish skin and one warm brown.
12. Analytic mode with rainbow or pure grey facets, or with no melted edges.

## 12. Facts, sources, files
**For the public page** (no quotation: none was seen in a primary source)
1. He kept The Three Dancers for forty years and sold it to the Tate in 1965 [S2].
2. That picture cracked as it dried, older colours show through, and he liked the effect [S1 S2].
3. The big black areas in it were painted late, to define its large shapes [S1].
4. It was painted with ordinary artists' tube paint; one blue stripe may be household enamel [S1].
5. His 1937 portrait of Dora Maar shows her face from the front and the side at once, with eyes of two colours [S3].
6. Girl before a Mirror (1932) has been compared to stained glass and to cloisonne enamel [S5].
7. The Weeping Woman (1937) sets acid green against purple, with hair painted as rhythmic stripes [S4].

**Opened and read:** [S1] Tate Papers 28, technical study of The Three Dancers: https://www.tate.org.uk/research/tate-papers/28/picasso-three-dancers | [S2] Tate, beneath the surface: https://www.tate.org.uk/art/artists/pablo-picasso-1767/look-beneath-surface-picassos-paintings | [S3] Musee Picasso-Paris, sheet on the portrait of Dora Maar (French): https://www.museepicassoparis.fr/sites/default/files/2020-01/Fiche_oeuvre_Portrait_Dora_Maar_web.pdf | [S4] National Gallery of Victoria essay: https://www.ngv.vic.gov.au/essay/a-witness-to-guernica-picassos-weeping-woman/ | [S5] https://en.wikipedia.org/wiki/Girl_before_a_Mirror

**Search extracts only, page not opened, treat as unverified:** [S6] MoMA, Girl before a Mirror: https://www.moma.org/collection/works/78311 | [S7] Art Institute of Chicago on Ripolin: https://www.artic.edu/articles/373/art-scene-investigation-from-can-to-canvas | [S8] MoMA, pigments of the Demoiselles: https://www.moma.org/research/conservation/demoiselles/analysis_1.html | [S9] Blue Period pigments: https://link.springer.com/content/pdf/10.1007/s42452-021-04659-5.pdf | [S10] Met on cubism: https://www.metmuseum.org/essays/cubism

**Which file shows what** (`R/`, all published before 1931, from English Wikipedia, tagged public domain in the US)
- Planes: musicians1921_moma, musicians1921_phila. Changing black line: threedancers1925. Bright colour with neutrals: biscuits1924. Patterns: compote1915, cardplayer1914, crops comp_dots_green, comp_dots_red, comp_marble, mm_diamond, ph_diamond, bis_leaf, mm_white.
- Two views in a face: demoiselles1907, crops dem_head1 to dem_head5, dancer_head_mid. Counterchange: crops ph_head1, ph_head3.
- Facet shading and passage: mandolin1910, seatednude1910, femmeviolon1911, crops fv_strokes, fv_strokes2. Lines that stop: violin1912, majolie1914b. Houses, trees, sky as lozenges: horta1909, factory1909, landscape1908, landscape1919.
- Blue Period: lavie1903, oldguitarist1903, crops lv_wall, og_wall, og_head, og_leg. Rose Period, not used as a mode: saltimbanques1905, garcon1905.
- In the folder but never opened by me, so not evidence for anything here: kahnweiler1910, femmeassise1909, harlequin1901, lapinagile1905, pierrot1918, braque_candlestick1910.
