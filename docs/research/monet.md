# Claude Monet: specification for `styles/monet.ts`

**Units.** Board units (1000 x 800, y down). 10 units = 1% of picture width, about 9 mm on a 92 cm canvas. Colour is OKLab /
OKLCH: L 0..1, C chroma, h degrees (30 red, 70 orange, 100 yellow, 145 green, 195 cyan, 250 blue, 300 violet).
**Angles** are degrees anticlockwise from horizontal as seen on screen. The board has y down, so in GLSL the direction is
`vec2(cos a, -sin a)`, and a fill's flow angle is `-a` in radians.
**Tags.** **[M]** measured by me on the scan named. **[S1] [S2]** stated by a source (section 13). **[J]** my judgement.
"Neighbours" are touching dabs, found by segmenting high-resolution scans. "Ruler" and "eye" are read off enlarged crops.
The scans stay outside the project. They were references only.

## 1. The five cues, in order

| # | A stranger says "Monet" because | The engine must | Failure looks like |
|---|---|---|---|
| 1 | Water is two systems at right angles: flat touches lie ON it, upright drags are reflections IN it | Run reflections upright and surface touches flat, in alternating bands (section 7) | One wavy blue texture, or a mirrored copy of the object |
| 2 | Broken colour: no busy area is one colour | Make neighbours differ in lightness first (median 0.07), then hue (10-20 deg), with 3 to 6 hue families in any 50 x 40 patch [M] | Confetti everywhere, or one hue with noise |
| 3 | Shade is a colour | In daylight: L -0.10 to -0.24, OKLab b -0.05, a almost unchanged [M] (6.3) | Grey, brown or black shadows; shaded balls |
| 4 | No outlines; things meet as interlocking touches | Let strokes cross borders so the contour wanders 2.5 to 6 units [M] | Gaussian blur, or a crisp cut-out |
| 5 | Air: distance loses chroma, then contrast | Chroma x0.6 at the tree line, x0.3 at the far hills [M]; in fog one hot spot, no lighter than the sky | Equal punch front to back; a glowing white sun |

Quiet matters as much as colour: neighbours in open water differ by 0.02 in L, in lily pads by 0.08 [M]. Keep a third to a half of
every picture quiet [J].

## 2. Three modes

| | `giverny` (default) | `sunrise` | `haystack` |
|---|---|---|---|
| Name on the site / what it is | Water garden / Garden and pond in full light | Sunrise / Harbour fog, one burning sun | Winter sunset / Snow at sunset, blue shadows |
| Based on | pictures of 1872-1906 | 1872; London fog of 1903 | 1890-91 |
| Dab lightness [M] | 0.36 to 0.79 | 0.48 to 0.71; near boat 0.34 | 0.45 to 0.72 |
| Chroma [M] | greens 0.035-0.086, water 0.07; accents 0.12, sunflower 0.146 | 0.02-0.036; sun 0.137 | snow 0.03-0.055, sky 0.10, shadow 0.05-0.10 |
| Hue of light / shade [M] | 95-120 / 215-265 | none / 160-195, blue-green silhouettes | 34-70 / 263-273 |
| Colour breaking (section 5) | row of each surface | Harbour row everywhere, x2 on near things | Snow, Thatch and Dusk sky rows |
| Stroke shape | short, loaded, different on every surface | long thin scrubs, then few separate loaded marks | short, dense, crusted, slanting |
| Strokes planned / drawn, overdraw | 40 700 / 23 500, 5.8x | 12 100 / 4 700, 5.0x | 40 700 / 24 100, 5.3x |
| Paint height / gloss [J] | 0.75 / 0.2 | 0.2; sun and glints 1.1 / 0.3 | 0.95 / 0.15 |
| Contour | none | none | broken warm rim (6.4) |
| Cast shadow | blue-violet | none | long, the strongest colour in the picture |
| Where the land or water line sits [M] | y 400-480; pond pictures show no sky | y 430 | y 380, hills up to y 210 |

## 3. Pigments
The colours are measured. Matching them to a pigment is my inference; what [S1] says is in the last column.

| Pigment | Real pigment | On the canvas | When |
|---|---|---|---|
| Silver white | lead white | `#dbd7c9` Rouen stone, `#dfd1a8` sunlit cloud | First on his 1905 list; also the white priming [S1] |
| Cobalt blue | cobalt aluminate | `#4b7e9e` pond, `#91aecc` sky | 1905 list, still there after 1916 [S1] |
| French ultramarine | synthetic ultramarine | `#4c66a1` snow shadow, `#455f94` bridge | Late list and late pictures [S1] |
| Viridian (vert emeraude) | hydrated chromium oxide | `#406945` with yellow, `#2f5047` dark | His standard green throughout [S1] |
| Emerald green (vert Veronese) | copper acetoarsenite | `#5fae8a` [J] | Earlier work; given up as unstable [S1] |
| Cadmium yellow, three shades | cadmium sulphide | `#c4b52f` sunflowers, `#c2be71` stubble | From about 1880; chrome yellow before [S1] |
| Zinc or barium yellow | chromates | no sample | Found in the Water-Lilies painted after 1916 [S1] |
| Cadmium orange | cadmium sulphide | no sample; `#cf9651` sunset sky may be a mixture | Found in the Irises of about 1914-17 [S1] |
| Vermilion | mercuric sulphide | `#ca634b` sun, `#b05e3c` red hull | 1905 list; bought rarely late on [S1] |
| Deep madder | red lake | `#9a677c` irises, `#7e5352` chrysanthemums | 1905 list; found in Irises [S1] |
| Light cobalt violet | cobalt arsenate | `#9d8fb4` [J] | Late; before it, cobalt blue mixed with red lake [S1] |
| Yellow ochre | iron oxide | `#93754c` house wall, 1872 | On the palette a visitor described in 1918 [S1] |
| Black | none on the 1905 list [S1] | darkest dabs of the 1899 garden: `#27393f`, `#2e4336` | Near-black only in the 1864 night sea, `#110e15` [M] |

In the 1860s and 70s one tint could hold seven or eight pigments; later touches often hold one or two plus white [S1]. So `sunrise`
colours are greyed mixtures, while `giverny` colours are clean and get their greys from the mosaic. Example: the shadow beside the
Orsay haystack averages to neutral `#949393`, yet its dabs are `#7f8896`, `#6e828e`, `#817967`, `#ac9d87` [M].

## 4. The paintbox
### 4.1 Roles. A hex is the region's middle colour, before section 5 breaks it
Roles listed after **M** are measured hexes, with the picture; all others are [J], chosen inside the measured range.

```ts
// giverny
const DAY = {
  skyHigh: '#76a1c1', skyLow: '#b3cbd0', cloud: '#e2d9c0', cloudShade: '#aabfc4', sun: '#f3e3a0', sunGlow: '#ecd9b0', moon: '#ece6cf', moonGlow: '#c3cbd0', star: '#ece6cf',
  ground: '#8fa25f', groundFar: '#9da06a', grass: '#7c9359', hill: '#8a9f93', hillFar: '#abbcc6', mountain: '#93a5ba', snow: '#cad1ce', path: '#c6b58e', sand: '#d2c4a0', water: '#4b7e9e', waterLight: '#8fb0bb', waterDeep: '#365f75',
  foliage: '#587e59', foliageLight: '#acb979', foliageDark: '#2e4336', trunk: '#7a6a70', stem: '#5e7953', petal: '#e3c0bd', petalAlt: '#a07fae', pollen: '#e0c04e', fruit: '#c4543f', mushroom: '#c98a6e',
  wall: '#d0b194', wallShade: '#9b93a8', roof: '#cc8560', door: '#6f8f8a', window: '#5f7fa6', windowLit: '#f0cf86', stone: '#cbc5b1', brick: '#b08167', wood: '#8c756f', metal: '#8fa3b5', hull: '#b05e3c', sail: '#d3cbb5', mast: '#b98f58',
  skin: '#d4ab8e', skinShade: '#9a7a86', cheek: '#c07f78', lip: '#b25a52', eyeWhite: '#c9c8d2', iris: '#5f7190', pupil: '#3c4560', hair: '#7c6248', cloth: '#7d93b8', clothAlt: '#e0dccb', fur: '#a98d78', furShade: '#6f6a80', fish: '#c98c66', wing: '#c9a2b4', heart: '#c4543f',
  wallpaper: '#8bb1b5', wallpaperAlt: '#9ca7cd', table: '#b4574a', tableEdge: '#6a4a60', vase: '#6b84a8', shadow: '#4f6496', formA: '#d9b25f', formB: '#c4694f', formC: '#5f8fbe', formD: '#7fa068', formE: '#d8a3a6', formF: '#8a7fb5', contour: '#4a5578', paper: '#e6dfce',
}
const NIGHT = { // his "effet du soir": blue-violet dusk, never black
  skyHigh: '#34406f', skyLow: '#6a7ba6', cloud: '#8e97b8', cloudShade: '#56618c', sun: '#e6a069', sunGlow: '#c98a74', moon: '#efe6c4', moonGlow: '#a9b0b8', star: '#e8e2c0',
  ground: '#3f5a55', groundFar: '#4b6377', grass: '#3d5f4f', hill: '#3c5270', hillFar: '#55688f', mountain: '#46597f', snow: '#8893b3', path: '#6b6f85', sand: '#7f7f8a', water: '#2f4a75', waterLight: '#7f93b5', waterDeep: '#1f2f57',
  foliage: '#2b4a4a', foliageLight: '#56786a', foliageDark: '#182b38', trunk: '#3b3a4c', stem: '#37594d', petal: '#b9b3cf', petalAlt: '#8f4a5e', pollen: '#b89a4e', fruit: '#8a3f43', mushroom: '#9a5652',
  wall: '#7d84a6', wallShade: '#4f5a82', roof: '#6d4b5f', door: '#2c3f63', window: '#e6b35a', windowLit: '#f2c46a', stone: '#66708f', brick: '#6f4a55', wood: '#544a56', metal: '#66799a', hull: '#2f3c55', sail: '#98a0bd', mast: '#3f3c4b',
  skin: '#a98a86', skinShade: '#5f5f80', cheek: '#a5686c', lip: '#8f4c55', eyeWhite: '#a9b0c6', iris: '#3d5478', pupil: '#1c2440', hair: '#47404f', cloth: '#4a5f93', clothAlt: '#7a7fa8', fur: '#6f6068', furShade: '#3f4060', fish: '#8a7a8f', wing: '#9a92b8', heart: '#94414e',
  wallpaper: '#4a5f80', wallpaperAlt: '#6a7a98', table: '#7a4450', tableEdge: '#3f3a58', vase: '#4f6a95', shadow: '#1f2a50', formA: '#a08c5a', formB: '#8a4a4e', formC: '#4a6ba3', formD: '#4f7363', formE: '#9a7f95', formF: '#66609a', contour: '#1f2748', paper: '#4a5270',
}
// sunrise
const DAY = {
  skyHigh: '#a98f7c', skyLow: '#7d8688', cloud: '#a98871', cloudShade: '#748280', sun: '#ca634b', sunGlow: '#a9876e', moon: '#cdc3a3', moonGlow: '#9aa09a', star: '#cdc3a3',
  ground: '#697d77', groundFar: '#728588', grass: '#647b75', hill: '#627e7e', hillFar: '#76858e', mountain: '#6f838c', snow: '#a3aba6', path: '#8f8a78', sand: '#9a8c7c', water: '#818c75', waterLight: '#8a9888', waterDeep: '#466051',
  foliage: '#527772', foliageLight: '#738972', foliageDark: '#263d30', trunk: '#3f5247', stem: '#466051', petal: '#b98a80', petalAlt: '#a96a58', pollen: '#b9894e', fruit: '#ca634b', mushroom: '#b5694f',
  wall: '#87908a', wallShade: '#5f7a76', roof: '#7a6f68', door: '#4c6255', window: '#5c7c84', windowLit: '#d98a55', stone: '#7b8783', brick: '#8d7163', wood: '#4c5a50', metal: '#70898a', hull: '#233f38', sail: '#9aa094', mast: '#3f5f62',
  skin: '#a98a78', skinShade: '#66706c', cheek: '#b5745f', lip: '#a85a48', eyeWhite: '#a3a89f', iris: '#41605f', pupil: '#233f38', hair: '#3f4a40', cloth: '#3f5f62', clothAlt: '#87908a', fur: '#6a6a5c', furShade: '#3f5247', fish: '#b5745f', wing: '#a98f7c', heart: '#ca634b',
  wallpaper: '#7d8688', wallpaperAlt: '#a98f7c', table: '#818c75', tableEdge: '#4c6255', vase: '#5c7c84', shadow: '#3a5a55', formA: '#b08a64', formB: '#c0634b', formC: '#5f8288', formD: '#6c8470', formE: '#b08a80', formF: '#77829a', contour: '#2f4a46', paper: '#a89f8d',
}
const NIGHT = { // his early moonlit sea: slate and one cream light
  skyHigh: '#36394c', skyLow: '#4d4f5f', cloud: '#727686', cloudShade: '#262736', sun: '#c9734f', sunGlow: '#7a6468', moon: '#e3dabb', moonGlow: '#8f8c85', star: '#cfc8ad',
  ground: '#2a2c3a', groundFar: '#3d4152', grass: '#2f3642', hill: '#33384d', hillFar: '#474e64', mountain: '#3d445a', snow: '#8a8fa3', path: '#5a5d6b', sand: '#62606a', water: '#33384d', waterLight: '#b0ab9c', waterDeep: '#25242f',
  foliage: '#2a333d', foliageLight: '#4b5860', foliageDark: '#171a26', trunk: '#23242f', stem: '#33403f', petal: '#8f8a9c', petalAlt: '#6f4a52', pollen: '#a98a55', fruit: '#8f4a41', mushroom: '#7f504a',
  wall: '#5a6073', wallShade: '#393f52', roof: '#3b3a48', door: '#23283a', window: '#d9a35e', windowLit: '#efbd6e', stone: '#4f5566', brick: '#4d414b', wood: '#2f2d38', metal: '#5f6a7c', hull: '#15151e', sail: '#7c8294', mast: '#23242f',
  skin: '#8a7670', skinShade: '#474a5f', cheek: '#84585a', lip: '#74444a', eyeWhite: '#8a90a3', iris: '#33405a', pupil: '#14151f', hair: '#23242f', cloth: '#3a4560', clothAlt: '#6a7083', fur: '#4c4750', furShade: '#2b2d3d', fish: '#6f6672', wing: '#77788c', heart: '#8f443f',
  wallpaper: '#36394c', wallpaperAlt: '#4d4f5f', table: '#474e64', tableEdge: '#25242f', vase: '#4a5a78', shadow: '#14151f', formA: '#8f7a55', formB: '#8a4b45', formC: '#465f7c', formD: '#4a6058', formE: '#85707a', formF: '#5a5880', contour: '#12131c', paper: '#3a3c48',
}
// haystack
const DAY = {
  skyHigh: '#ca9359', skyLow: '#c27c6c', cloud: '#d9b08a', cloudShade: '#838091', sun: '#f0b45e', sunGlow: '#dd9a56', moon: '#ded3c4', moonGlow: '#a89aa8', star: '#e5d9b8',
  ground: '#95879b', groundFar: '#86859c', grass: '#8f8aa5', hill: '#928fa3', hillFar: '#7382a5', mountain: '#6f7fa6', snow: '#a595a9', path: '#8893b3', sand: '#a98f8f', water: '#7b86b0', waterLight: '#c49a8c', waterDeep: '#4c66a1',
  foliage: '#5e6a80', foliageLight: '#8b8a9c', foliageDark: '#3e4668', trunk: '#5a4a55', stem: '#5f6a72', petal: '#d7b2b4', petalAlt: '#c07461', pollen: '#cf9651', fruit: '#b4553f', mushroom: '#b8624c',
  wall: '#b08f8c', wallShade: '#6f7299', roof: '#9aa3c4', door: '#5d5461', window: '#5c6c9c', windowLit: '#f0b45e', stone: '#8f8598', brick: '#8a5a52', wood: '#664d4c', metal: '#7c86a6', hull: '#5e5453', sail: '#c9b3b0', mast: '#5a4a50',
  skin: '#c08f80', skinShade: '#77709a', cheek: '#c0705f', lip: '#a84f48', eyeWhite: '#c2b7c4', iris: '#4c66a1', pupil: '#3a3350', hair: '#664d4c', cloth: '#617cb2', clothAlt: '#a18ba3', fur: '#7d6560', furShade: '#54516e', fish: '#c48f7a', wing: '#cfa58a', heart: '#b84a3c',
  wallpaper: '#8f8aa5', wallpaperAlt: '#b39aa5', table: '#a08f93', tableEdge: '#6a5a66', vase: '#6f82b5', shadow: '#4c66a1', formA: '#c98a55', formB: '#b8604f', formC: '#617cb2', formD: '#7f8f86', formE: '#b58f9e', formF: '#7d77a3', contour: '#8e4a4a', paper: '#cdbfae',
}
const NIGHT = {
  skyHigh: '#3f4a7a', skyLow: '#8a7fa0', cloud: '#8f88a8', cloudShade: '#4f5684', sun: '#e08a5a', sunGlow: '#b5746f', moon: '#ece0cc', moonGlow: '#a39cb0', star: '#e8dcc0',
  ground: '#5f6c9c', groundFar: '#6d76a0', grass: '#56638f', hill: '#545f8c', hillFar: '#6b76a3', mountain: '#5a6796', snow: '#7a88b5', path: '#6a77a6', sand: '#77759a', water: '#3f5490', waterLight: '#8f8fb8', waterDeep: '#2c3a6e',
  foliage: '#39446a', foliageLight: '#626c92', foliageDark: '#232b4c', trunk: '#3a3450', stem: '#3f4f68', petal: '#a89cc0', petalAlt: '#8a5468', pollen: '#b98f5e', fruit: '#8a4450', mushroom: '#8f5358',
  wall: '#7d7a9c', wallShade: '#4a5380', roof: '#5f6ea0', door: '#322f4c', window: '#eeb060', windowLit: '#f6c070', stone: '#65688c', brick: '#5f4560', wood: '#403750', metal: '#5f6c96', hull: '#332f48', sail: '#8f90b0', mast: '#3a3450',
  skin: '#a5868c', skinShade: '#575a88', cheek: '#9f6470', lip: '#864a58', eyeWhite: '#a3a6c4', iris: '#3c4f86', pupil: '#20223e', hair: '#3a3450', cloth: '#48609c', clothAlt: '#7d7aa0', fur: '#5f5266', furShade: '#3a3c60', fish: '#8a7088', wing: '#94809f', heart: '#8f4150',
  wallpaper: '#545f8c', wallpaperAlt: '#77759a', table: '#65688c', tableEdge: '#3c4068', vase: '#50689f', shadow: '#263468', formA: '#a07c5c', formB: '#8a4c58', formC: '#4a66a5', formD: '#53707a', formE: '#967a95', formF: '#655f9a', contour: '#3b2a4a', paper: '#5a5f80',
}
```
- **M giverny day**: skyHigh path (House at Argenteuil), cloudShade wall brick wood hull sail (Red Boats), ground grass foliage foliageLight foliageDark stem (Water-Lily
  Pond), groundFar (Poplars), hillFar (Orsay stacks), snow (Magpie), water waterDeep (Lilies 1906), stone sand (Rouen), wallpaper wallpaperAlt (still lifes).
- **M sunrise day**: skyHigh skyLow cloud cloudShade sun sunGlow ground groundFar grass hill hillFar sand water waterLight waterDeep foliage foliageLight foliageDark trunk stem
  wallShade door hull metal (Impression, Sunrise), moon (Parliament). **M sunrise night**: skyHigh skyLow cloud cloudShade hill hillFar water waterLight waterDeep (Shipping by Moonlight, about 1864).
- **M haystack day**: skyHigh skyLow cloudShade ground groundFar hill hillFar snow path waterDeep petalAlt wood hull door furShade cloth shadow (Stacks of Wheat, Sunset, Snow Effect). The other nights are [J].

### 4.2 `tint`: crayon to pigment [J, inside the measured chroma limits]
Mix the crayon 75% toward the pigment of its hue: 0 `#c98b98`, 25 `#c4543f`, 45 `#cf7a48`, 70 `#d9a457`, 100 `#dcc766`, 122 `#a3b061`, 145 `#5f8f60`, 170 `#5f9c86`, 205 `#6a9fae`,
240 `#5f8fbe`, 264 `#4f6fb0`, 300 `#8a78b0`, 330 `#a878a4`. Then L' = 0.26 + 0.64 L; cap C at 0.14 for h < 110 or > 340, else 0.10. Black, white and brown (h 40-75, L < 0.55) are fixed
colours; grey keeps L with C 0.028 at h 285. `sunrise`: C x0.45, L' = 0.61 + 0.45 (L' - 0.61), but red and orange become L 0.62 C 0.13 h 38, the one hot note.
`haystack`: C x0.85, L' = 0.08 + 0.85 L', then 15% toward `#c27c6c`. Computed results (lit and shade by the rule in 6.3):

| Crayon | giverny | lit | shade | sunrise | haystack |
|---|---|---|---|---|---|
| red `#e5322d` | `#d46854` | `#f07d57` | `#8e4a50` | `#c76749` | `#c56d5c` |
| orange `#f58a1f` | `#de8f48` | `#faa447` | `#9b6a4a` | `#c76749` | `#cb8956` |
| yellow `#ffd21f` | `#d8b74b` | `#f4cd48` | `#9d8b50` | `#a89b72` | `#c7a559` |
| green `#2fa84f` | `#65a26d` | `#81b772` | `#387164` | `#77917a` | `#79966d` |
| blue `#2b6fdb` | `#6386c2` | `#7d9dcd` | `#3f5893` | `#7585a0` | `#7583ac` |
| purple `#7b3fbf` | `#957cbe` | `#ae92c9` | `#5a5595` | `#8b819e` | `#967ba8` |
| pink `#f58ab5` | `#d28aa2` | `#eda0aa` | `#8e6494` | `#a78791` | `#c28593` |
| brown `#8a5a2b` | `#7d6058` | `#96745e` | `#45394d` | `#81736f` | `#85665e` |
| black `#111111` | `#3a4160` | `#515569` | `#141b3a` | `#616574` | `#545065` |
| white `#ffffff` | `#ebe7da` | `#f1e8cc` | `#aeb6cc` | `#b0afa9` | `#d5c6ba` |
| grey `#8c8c8c` | `#8a8a9d` | `#a4a0a6` | `#535d8c` | `#86868f` | `#8f8590` |

## 5. How colour is broken [M]
Median / 90th percentile difference between touching dabs. The last column is what to code: the half-range of an even random offset that
gives those figures (half-range = median / 0.586; hue in radians, for `hueShift`).

| Surface (scan) | L | C | hue deg | code: L, C, hue |
|---|---|---|---|---|
| Hanging or bushy leaves (Pond 1899) | .065 / .150 | .010 / .026 | 9 / 22 | .11, .018, .28 |
| Tree in sun (House at Argenteuil) | .083 / .186 | .009 / .029 | 4 / 13 | .14, .016, .12 |
| Water full of lilies (Pond 1899) | .082 / .186 | .013 / .038 | 13 / 49 | .14, .022, .40 |
| Pads and blossoms (Lilies 1906) | .082 / .198 | .013 / .034 | 18 / 58 | .14, .023, .55 |
| **Open water (Lilies 1906)** | **.021 / .055** | .005 / .012 | 3 / 9 | **.036, .008, .09** |
| Upright reflections (1899) | .065 / .161 | .012 / .029 | 8 / 23 | .11, .020, .24 |
| Reeds, long grass (Pond 1899) | .064 / .147 | .011 / .029 | 7 / 20 | .11, .019, .21 |
| Meadow (Parasol) | .045 / .111 | .013 / .038 | 9 / 28 | .08, .022, .27 |
| Stubble (Orsay stacks) | .028 / .076 | .010 / .027 | 6 / 16 | .05, .017, .18 |
| Thatch (Orsay stacks) | .044 / .099 | .009 / .022 | 5 / 24 | .075, .015, .15 |
| Stone in sun (Rouen) | .048 / .108 | .012 / .033 | 7 / 22 | .08, .020, .21 |
| Blue sky; cloud (Parasol) | .028 / .069; .042 / .104 | .008; .009 | 1 / 4; 2 / 15 | .05; .07, .014, .03 |
| Dusk sky (Parliament) | .012 / .032 | .004 / .012 | 7 / 17 | .021, .007, .20 |
| Fog water (Parliament) | .034 / .087 | .007 / .019 | 14 / 54 | .06, .012, .42 |
| Harbour water (Sunrise) | .023 / .060 | .004 / .012 | 10 / 27 | .04, .007, .30 |
| Snow (Met haystacks) | .025 / .060 | .003 / .007 | 2 / - | .043, .005, .06; at sunset hue .35 [J] |

- **Tie hue to lightness.** In the 1899 leaves L 0.36 to 0.76 runs h 158 to 118 and C 0.035 to 0.086: `#2e4336` `#395641` `#4e7252` `#6a8c60` `#8aa268` `#acb979` [M]. For a
  lightness offset dL add `0.16 * dL` to b and `0.03 * dL` to a: lights go yellow, darks blue-green. Water keeps its hue.
- **Guests.** In lily water 6% of the area is rose `#b17f76` and 7% peach `#ac9079` [M]. Give greens 3-6% guests: those two, violet `#5f6e8c`, maroon `#7a3a3f` [J]. None in quiet water or sky.
- **Hue families** (30 deg steps over 4% of a 50 x 40 patch): leaves 3-4, lilies 5, pads 5-6, reeds 2, open water 1-2, deep water 4 [M].
- **Where contrast lives.** Spread of L in leaves is 0.10 at dab size and 0.06 after a 16-unit blur [M]: over half the variance lies between touches. Form shading alone reads as a photo.
- `lab2` = `lab` + 0.03 to 0.05 L, not more [J].

## 6. Strokes, light, edges, air
### 6.1 Strokes by surface
Visible dab, length x width: median (90th percentile) [M] unless marked. Later touches hide part of each stroke, so lay strokes about 1.4 times these sizes [J]. Brush and alpha are [J].

| Surface | `mat` | Visible size | Runs [M] | Brush, alpha |
|---|---|---|---|---|
| Blue sky | 1 | 40-80 x 12-20 (ruler) | half at 0-25 deg, the rest cross at any angle | `loaded` .85 over a thin scrub |
| Cloud | 2 | 40-80 x 12-20 (ruler) | 10 and 40 deg | `loaded` 1, thickest paint of the sky |
| Dusk or fog sky | 1 | 14 (37) x 4.5 (11) | any way | `soft` + `dry` .5, scrubbed |
| Pond, flat touches | 4 | 18 (42) x 5 (12) | 0 +-20 | `dab`, `loaded` .95 |
| Pond, open water | 4 | 26 (72) x 10 (18) | 0 +-35 | `soft`, then `dry` .5 |
| Pond, reflections | 4 | 12 (24) x 4 (7) | **90 +-20** | `loaded` .9, under the flat touches |
| Harbour ripples | 4 | 16 (40) x 3 (6.5) | -21 to +12 | `loaded` 1, separate marks, 7.5% cover |
| Fog water | 4 | 20-50 x 5-12 (eye) | 86% at 0 +-15 | `dry` .8 |
| River slabs | 4 | 35-70 x 8-15 (ruler) | 0 +-15 | `loaded` 1, square ends |
| Leaves, sunlit tree | 7 | 8-20 x 5-15, round (ruler) | any way | `dab` 1 |
| Leaves, hanging; far trees | 7 | 21 (51) x 7 (17) | 90 +-20 | `loaded` .9, then `dry` |
| Reeds | 6 | 19 (78) x 7 (25) | 90 to 130, a fan | `loaded` 1 |
| Meadow | 6 | 15-40 x 4-9 (ruler), accents 20 x 1.5 | 75 to 155, leaning left | `loaded` 1; x0.4 at the horizon |
| Field flowers | 6 | near 9 x 4, far 5.5 x 3; largest 25-30 (eye) | any way | `dab` 1; 1-8% cover |
| Stubble | 5, 6 | 16 (35) x 5 (13) | 130 to 190 | `loaded` .95 |
| Snow | 5 | 15-35 x 4-12 (eye) | 130 to 190 | `loaded` 1, crust |
| Thatch, slopes | 13 | 17 (31) x 4 (11) | along the slope | `loaded` 1 |
| Stone, sunlit wall | 8, 9 | 10-30 x 5-10 (eye) | 60 to 110 | `dry` over crust |
| House boards, roof [J] | 9 | 30-60 x 6-9 | flat; roof along its slope | `loaded` 1, gaps left open |
| Skin; cloth [J] | 11, 12 | 10-18 x 4-6; 30-60 x 6-9 | round the form; along the fall | `soft`; `loaded` |
| Wall indoors; table [J] | 0, 10 | 20-30 x 5-7 | 60 to 110, hatched; flat | `loaded` .8 |

Aspect 2.5 to 3.3 for dabs, 4 to 5 on water, long ripples 9 [M]. Little curvature: 5-15 deg over a stroke, more only in clouds and reeds [J].
Use 2-3 segments and `follow` 0.3, blunt starts, ragged ends.
**Spacing**: 8 units between strokes in passes 1 and 2, so each spot is painted two or three times [J]. Harbour ripples stand about 25 apart, the lower sun column 16-26 [M].

### 6.2 Layers (cols x rows, [length, width]) [J, fitted to 6.1 and to 40 000 strokes, 6x overdraw]

| Pass | `giverny` | `sunrise` | `haystack` |
|---|---|---|---|
| 0 lay-in | 44 x 35, [56, 20], lod 3, L -.06, C x.85, height .3 | 36 x 29, [85, 24] `soft` + `dry`, alpha .6 | 44 x 35, [50, 20], L -.05 |
| 1 body | 120 x 96, [24, 7.5], lod 1 | 60 x 48, [55, 11] `dry`, alpha .45, weave shows | 120 x 96, [20, 7.5] |
| 2 broken top | 110 x 88, [17, 5.5], keep 55%, L +.03 | 90 x 72, [26, 7], only on objects | 110 x 88, [16, 5.5], keep 60% |
| 3 dry catch | 90 x 72, [20, 6] `dry`, keep 35%, L +.07 | 46 x 37, [16, 3], ripples, keep 10%, near water only | as giverny, keep 45% |
| 4 accents | 120 x 96, [9, 4], where `detail` > .45 | sun and its column with `kit.path` | 120 x 96, [9, 4], and the warm rim |

- First layers are more mixed, broader and flatter; top touches are purer, thicker and broken over half-dry paint, so lower colour shows through [S1]. A canvas after one sitting was
  covered with touches roughly an inch apart and a quarter inch thick [S2]: about 28 apart and 7 wide here, if "thick" means width.
- **Dry catch.** In the 1899 pond pale stiff paint sticks only to older ridges and canvas threads, in specks 0.3-0.8 units wide [eye]. That is under a pixel at 1280, so exaggerate: in the `finish`
  shader, where `uRelief.r` + 0.35 x noise (cells of 1.5 units) > 0.6, mix 35% toward the local colour with L +.07, b +.02. Cover 15-25% of leaves, stone and stacks (`uIds`), never open water [J].
- Old ridges do not follow the visible touches: in the 1906 water they run another way [eye]. Give pass 1 `turn` +0.6 in open water, at the same colour.

### 6.3 Light and coloured shadow [M]

| Place | Lit | Shadow | dL, da, db |
|---|---|---|---|
| Snow, 1891 (Met) | `#c7c0cb` | `#9da0c4` | -.10, 0, -.04 |
| Snow, 1869 (Magpie) | `#cad1ce` | `#8d9bb1` | -.17, 0, -.04 |
| Garden path, 1873 | `#c6b58e` | `#9b948f` | -.11, 0, -.05 |
| Stubble, 1891 (Orsay) | `#cdc79c` | `#7f8896`, ochre guests `#817967` | -.20, +.01, -.08 |
| Stone, 1894 (Rouen) | `#dbd7c9` | `#919bac` | -.19, 0, -.05 |
| Grass, 1875 (Parasol) | `#61623b` | `#454d43` | -.08, +.01, -.04 |
| White dress, 1875 | `#d4ceb9` | `#707b86` | -.27, -.01, -.05 |
| **Sunset snow, 1891** | `#a18ba3` | `#617cb2` | **-.08, -.05, -.06** |

- **Daylight rule**: L -.15, a x.75, b -.05; cap C at .10, or .06 below L .4. The blue shift is about the same however deep the shadow is. Lit side: L +.07, b +.02 (cream, not white).
- **Sunset rule** (`haystack`): L -.05, a -.035, b -.04. The shadow barely darkens; it turns blue. **`sunrise`**: no cast shadow, no lit side.
- Keep modelling weak: `c.x += 0.05 * lit(f.n)` where Van Gogh uses 0.13 [J]. Openings in lit stone glow warm (`#b88765`, `#c0996e`), never black [M].
- `e.castShadow` already mixes 55% of the `shadow` role into the ground; the role values allow for that.

### 6.4 Edges lost and found [M]

| | Along one line across the edge | Wander of the contour (sd) | Averaged edge |
|---|---|---|---|
| House, roof, parasol in daylight | 0.5-0.8 units: crisp | 1.7-6.5 | 3.6-6 |
| Haystacks, hills, Rouen stone on sky | 0.8-2.6 | 2.6-11 | 8.6-16 |
| Fog: Parliament tower, boats, far shore | 2.6-4.2 | 1-9 | 6.5-15 |
| Sun disc in Sunrise | 1.8 | 1.2 | 2.3-3.4: the crispest thing in the picture |

- Each touch is crisp; the border is ragged. Set `clip` to 1 for a random half of the strokes, cap the others at length 14, never blur [J].
- Found: sun disc, hat brims, sunlit roofs, the dark stroke under a pad. Lost: skirt into grass, stack foot into shadow, tower foot into fog, far shore.
- `haystack` only: a **broken** rim about 3 units wide [eye], on 40-60% of the outline [J], orange-red `#ae7562` on the light side [M], crimson along the horizon and shaded side (`mist_1280`).
- A black-line doodle becomes masses. Its lines survive only as rows of touches in `contour`, alpha .5 [J].

### 6.5 Air [M]

| | Near | Middle | Far | Sky |
|---|---|---|---|---|
| Orsay stacks, chroma | .060 | .035 | .018 | .010 |
| Poppy Field, chroma | .054 | .037 | .027 | |
| Red Boats, chroma / spread of L | .048 / .099 | | .027 / .071 | |

Far hills are L 0.79, h 233 (`#abbcc6`) against a sky of 0.88. In fog the ladder is lightness: sky and water 0.61, docks 0.57, far boat `#557774` 0.54, middle boat `#4c6255` 0.47, near boat
`#233f38` 0.34. The boats sit at y 452, 502 and 582 with the water line at 430, so all fit **L = 0.57 - 0.57 t**, t = (y - 430) / (800 - 430). For `sunrise` use the scene's horizon in that formula, give every object that L (floor 0.30), C 0.035, h 160-195, keeping 40% of its own colour [J].

## 7. Reflections, as rules (build them in `compose()`)
1. **Water darkens and gains colour toward the viewer**: far `#69828f`, middle `#4b7e9e`, near `#3d6480` [M]. `compose.ts` now starts with `waterDeep` at the horizon; reverse it for `giverny`.
2. Mirror about the object's own foot. Length is **0.65 to 0.77 of its height** in four of five objects (one was 1.1), shifted sideways 8-17 units [M].
3. **Colour is kept, not dimmed**: sail `#cfc59f` to `#cabd90`, wall `#93754c` to `#a57850`; L within +-.05, C x1.2 to 1.4 (a tree: L -.03 to -.07, C x0.85 to 1.1) [M].
4. **Rippled water: slabs.** Flat bars 35-70 x 8-15 with 8-20 units of water between. Cover by eighths of the length, foot first: 35, 48, 64, 47, 46, 37, 18, 2% [M].
5. **Still pond: upright drag.** Upright strokes in the colours of the bank, then bands of flat touches (pads, sky) over them. Flat bands are 40-110 units high, upright gaps 25-55, both taller near the viewer [eye].
   A leaf reflection has the same colours as the leaves [M]. The flat touches always go on last.
6. Mast, trunk, post: one continuous zigzag line 5 wide, amplitude 12, period 30-40 [M].
7. **Sun column (Sunrise)** [M]: starts at the water line straight under the disc and runs 306 units, 68-76 wide (2.2 suns). 41 separate strokes, 12-45 x 2.5-5.5, tilted within +-20 deg. Cover from top to bottom in
   steps of 32 units: 5, 28, 45, 41, 36, 19, 22, 10, 12, 5, 3%. Colour `#a2694d` to `#98593f`, darker and duller than the disc; 5 strokes in the lower half are burnt ochre `#7c521d`. White streaks in the paint; height 1.1 on thin water.
8. **Pads** [M 1906]: ellipses 87 x 29 near, flat dabs 20-40 x 6-8 far. Grey-green `#8fa798` strokes along the long axis, a broken pink-cream rim on the upper left, one dark green stroke 8 wide under the lower right.
   **Blossoms** 26 x 28: a fan of pink-white petals 6-12 x 2-3.5, vermilion at the base, a dark green gap, then a **magenta** reflection 23 wide directly below.

## 8. Ground and surface
- `kit.ground` [J]: `giverny` tone `#c9c0a8`, keep .78, dark .06; `sunrise` `#a89f8d`, .80, 0; `haystack` `#cdbfae`, .72, .04. Early pictures show warm beige or grey ground at the borders and between strokes [eye: Parasol, Regattas].
- Bare ground: `giverny` 3-6%, `sunrise` 10-15%, `haystack` 2-4% [J]. The late Water-Lilies hides its white ground completely; Irises leaves it bare in places [S1].
- Weave 2.6-3.1 units [J], visible through much of `sunrise` [eye], almost gone in `haystack`.
- Surface looks dry and matt [S1]: low relief light, gloss 0.15-0.3, no varnish glow, no cracks.

## 9. What he adds that a doodle lacks
- **Everything is covered**, edge to edge, and forms run off the frame: hull, bank, willow. No white paper.
- Bands: far, middle with the subject, near. The near band of water, grass or snow takes 40-52% of the height in five of six pictures checked [M].
- A **repeat**: the same poppy, pad, boat or poplar 5 to 40 times, shrinking with distance [J].
- One diagonal through the bands at 15-35 deg: path, bank, shadow or drift of flowers [J].
- Something between us and the view: reeds or grass 60-150 high at the lower edge, or a hanging branch in an upper corner [J].
- One small complementary note, 0.3-1% of the area: red roof in green, orange boat in blue. The visitor's strongest colour gets that job [J].
- Water under any scene that has room for it, so that cue 1 can happen (let `uImagination` decide how much) [J].

## 10. Subjects
- **Empty canvas**: open water as in 1906 with two groups of pads. **Loose line**: a row of touches 14-20 long whose colour changes along it.
- **Sky by day**: 6.1; blue deeper at the top, cream low down. **Night**: slate blue-violet scrubbed at a slant, cream cloud edges, one thin bright line along the horizon, lamps as orange zigzags in the water (`moonlight_1280`).
- **Sun**: `sunrise` one spiral stroke 8 wide, disc 31 across, flat, no rays, no halo [M]. `giverny`: a cream patch with short touches round it. `haystack`: keep it low. A drawn sun keeps the visitor's size. **Moon**: cream disc and a
  glitter column by rule 7 in cream. **Stars**: single cream touches 4-6. **Clouds**: cream light, lilac-blue shade, dry edges.
- **Hills, mountains**: one soft band of slanting touches, violet to blue, no peaks picked out. **Field**: 6.1, flowers in drifts. **Snow**: pink-lilac light, blue shadow.
- **Tree**: dark blue-green mass, then violet-grey and yellow-green touches, sky dabs punched back through 5-10% of the crown, trunk broken by leaves.
- **House** (Regattas): no outline. Walls of flat boards in ochre `#93754c` and rose `#a86a55`; windows 2-3 upright touches of rose or blue; roof strokes along the slope. A house 140 wide takes about 60 strokes [M].
- **Boat**: hull 2-3 long flat strokes, people 1-2 blobs, sail strokes along its edge, then the reflection. A far boat is one stroke [J].
- **Flower**: 3-6 touches, no drawn petals. **Vase** (the two still lifes) [eye]: the bouquet fills 65-75% of the height and nearly the full width; the vase is only 18% wide and 23% high; the table starts 80% down in a strong red with
  dark blue-green dashes, or mirrors the pot; the wall is hatched in blue, lilac and pink.
- **Face**, by width of the head [eye]. Under 20 units: one mauve-tan patch. 20-40: two blue-grey smudges, each a quarter of the face wide, one red touch for the mouth, rosy cheeks. 40-80: add soft brow and nose shade, background strokes
  crossing the edge. Large (a smiley): the 1917 self-portrait: forehead `#cba381` `#b27d49`, cheeks `#ad8181` `#946767`, shade `#7c5456` [M]; eyes are dark slits with one pale pink light and no iris; ragged dark blue-green scrub round the head.
- **Figure**: 6 to 15 strokes. Hat one light crescent, head one touch, coat 3-5 strokes along the fall, feet lost in grass. In a crowd: 1-3 upright dark blue dabs, about 25 x 8 [eye].
- **Animal, unknown form**: 8-20 touches along the body, lit edge cream, shade violet. White ducks are 3-4 strokes, 15 units in all [eye].
- **`alive`**: only water moves. Flat touches drift 2-4 units along themselves over 8-12 s; the sun column changes width by 10% [J].

## 11. The five mistakes that make a fake
1. **Confetti**: the same contrast and dab size everywhere. His open water is four times quieter than his pads.
2. **Blur for softness.** His edges are crisp touches in a ragged row.
3. **A bright sun with a halo.** The disc in Sunrise is as light as the sky beside it (L 0.62 against 0.61) and wins by chroma alone (0.137 against 0.01).
4. **Grey or black shadows, and black outlines.**
5. **A mirror-image reflection**: full length, unbroken, dimmed.

Also: one stroke direction on every surface; greens without rose or violet guests; average chroma above 0.09 outside a sunset sky; eyes with irises; strokes that follow outlines like a contour map (that is Van Gogh); no quiet area.

## 12. Which file shows what

| File | Look at it for |
|---|---|
| `bridge_ng_3840`, `bridge_met_1920` (1899) | default mode: upright against flat, willow, dry catch |
| `lilies1906_1920` | quiet water, pads, blossoms with magenta reflections, water gradient |
| `redboats_1280`, `poplars_1280`, `regattas_3840` | daylight balance, clouds, slab reflections, zigzag mast, house of boards |
| `sunrise_3840`, `parliament_3840` | `sunrise`: sun, column, haze ladder, boats; fog edges, dusk sky, mosaic water |
| `wheat_sunset_snow_1280`, `snow_met_1920`, `mist_1280` | `haystack`: orange sky, blue shadow, crust, broken red rim |
| `stacks_orsay_3840`, `magpie_3840`, `rouen_sun_3840`, `house_argenteuil_1920` | air, blue shadow, stone, tree touches |
| `parasol_3840`, `poppy_3840`, `self1917_1280`, `capucines_1920` | meadow and clouds, small faces, lost skirts, a large face, a crowd |
| `chrys_1280`, `sunflowers_1280`, `moonlight_1280` | vases (these two scans include the gilt frame: ignore the outer 8-20%), night |

Do not take colour from `garden_1280` (a falsely saturated scan) or `garden_orsay_960` (contrasty); use them for touch only.

## 13. Facts for the public page, and sources
1. In a letter of 3 June 1905 he named six colours and no more: lead white, cadmium yellow, vermilion, deep madder, cobalt blue, viridian. The same letter asks: "As for the paints I use, is it really as interesting as all that?" [S1, quoting it in translation]
2. He gave up emerald green because it reacts with cadmium and chrome yellows [S1].
3. Some tints in his pictures of the 1860s and 70s hold seven or eight pigments; later touches often hold one or two, plus white [S1].
4. A visitor in 1918 saw his colours set out in small separate heaps round a mountain of white [S1, citing Rene Gimpel].
5. He advised covering the whole canvas at the first sitting, however roughly [S2], and painting patches of colour before thinking of the object [S2].
6. The sun in Impression, Sunrise is almost exactly as light as the sky around it [M: relative luminance 0.220 against 0.225]. Margaret Livingstone is known for this observation; I saw her account only as a search extract
   (https://www.apa.org/monitor/2010/02/painters), so treat that credit as **unverified**.

- **[S1]** Ashok Roy, "Monet's Palette in the Twentieth Century: Water-Lilies and Irises", National Gallery Technical Bulletin 28 (2007), 58-68, read in full: https://www.nationalgallery.org.uk/upload/pdf/roy2007.pdf
- **[S2]** Lilla Cabot Perry, "Reminiscences of Claude Monet from 1889 to 1909", American Magazine of Art, March 1927, read as an excerpt: https://lacrank.blogspot.com/2023/05/lilla-cabot-perry-reminiscences-of_8.html
- Scans: Wikimedia Commons, public domain.
