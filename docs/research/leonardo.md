# Leonardo da Vinci: specification for `styles/leonardo.ts`

**How to read this.** Units are board units (1000 x 800, y down). Colour is sRGB hex plus OKLCH `[L C h]` (h: 50 red-brown, 80 yellow-brown, 120 olive, 220 blue).
Angles are degrees **below** horizontal going left to right, so direction = `(cos a, sin a)` in board space: `\` is positive, `/` is negative.
**[M]** = I measured it on the scan named. **[S]** = a source says so (list at the end). **[J]** = my judgement. Hexes are the sheets and panels as they look today, aged, in the scan named.
**Scale.** The notebook board stands for a piece of a sheet about 140 mm wide [J], so 1% of a real sheet's width = **16 units**. For the oil, the board is the whole panel: 1% of its width = 10 units.
The reference scans stay outside the project (section 13 says which shows what). They were for looking at only.

## 1. What makes it unmistakable (ranked)

| # | Cue | The engine must | Failure looks like |
|---|---|---|---|
| 1 | Shade is parallel `\` lines from a left hand, one direction over the whole page | Hatch at 38 deg (32 to 44 by patch). 64 to 84% of all hatching on his metalpoint sheets runs this way, 9 to 20% the other way [M] | `/` hatching, or cross-hatching everywhere |
| 2 | A page of thinking, not a picture: notes in mirror writing, small side studies, geometry, bare paper | Leave 77 to 97% of the sheet unhatched [M]; add section 9's devices round the drawing | One centred drawing on brown paper |
| 3 | The contour is searched for: 2 to 6 light lines, one of them pressed dark | Draw 1 firm line plus 2 to 3 pale ones 3 to 12 units off, past the corners | One clean even vector line |
| 4 | Tone is made by darker lines, not closer lines | Hold pitch almost constant; move line darkness 4x and width 1.4x [M] | Lines that crowd together in the darks |
| 5 | Sfumato: light turns to shade over a third of the form, and there is no outline | 90 to 10% transition = 0.30 to 0.38 of the face's width [M, face width by eye]; shade goes warm red-brown, then nearly black | Blur over everything, or grey shadows |

## 2. Pigments and paper as they look today

| Material | Hex | OKLCH | Used for | Share | Measured on |
|---|---|---|---|---|---|
| Rag paper, pale grey | `#e5e3dd` to `#dedbd6` | .90 .008 86 | anatomy sheets | 60 to 90% of a page | foetus |
| Rag paper, warm | `#e4d6c0`, `#e3ceb4` | .87 .038 76 | default paper family | 60 to 90% | Central Italy map, old man and water |
| Rag paper, browned | `#e0c8af`, `#eacca8`, `#e0d5b0` | .86 .050 68 to 93 | aged sheets | 60 to 90% | Star of Bethlehem, Vitruvian, Leda |
| Iron-gall ink, pooled | `#1d1001` to `#3a2907` | .29 .053 80 | accents, line crossings | under 1% | foetus |
| Iron-gall ink, one line | `#604d26` | .43 .061 84 | contours, hatching, text | 3 to 8% | foetus |
| Diluted second ink on the same page | `#a07f47`, `#b7955b` | .62 .084 79 | first sketch, second notes | 2 to 5% | foetus |
| Red chalk, pressed / mid / rubbed | `#96451c` / `#c6764d` / `#f5ae88` | .49 .121 45 / .65 .115 47 / .81 .098 50 | trees, storms, underdrawing | 0 to 20% | trees 912431 |
| Black chalk | `#5e5446` to `#877c6d` | .45 to .59 .026 76 | deluge, underdrawing | 0 to 15% | deluge 912378 |
| Brown wash, thin / full | `#d9c6a5` / `#b9966c` | .83 .050 83 / .70 .070 71 | ground, shade side | 5 to 25% | maps |
| Blue wash, deep / pale | `#3b6b89` / `#c0bca9` | .51 .070 237 / .79 .027 98 | water | 0 to 15% | Val di Chiana, Central Italy |
| Green and ochre wash | `#b9b79e`, `#dbc08a`, `#bd9f68` | .82 .077 85 | fields, gardens | 0 to 10% | Imola (last two) |
| Blue prepared paper | `#6f92a1`, `#96a1a2` | .64 .045 227, .70 .013 199 | silverpoint ground | all | Sforza, Apostle |
| Metalpoint line | `#313e45` to `#637984` | .36 to .56 .026 232 | drawing on that ground | 5 to 17% | Sforza |
| Red or buff prepared paper | `#b57c5c`, `#ecc095` | .64 .085 50, .84 .076 66 | chalk studies | all | Alps, blackberry |
| Flesh in light, oil | `#e1b95b` (yellowed), `#eee6cb` (cleaned) | .80 .122 86, .93 .037 93 | faces, hands | 8 to 15% | Mona Lisa, Ginevra |
| Flesh in shade, oil | `#623d1f`, `#756851` | .40 .068 57, .52 .038 83 | turning side | 5 to 10% | Mona Lisa, Ginevra |
| Red-brown earth | `#935028`, `#8f6234` | .50 .105 49, .54 .086 65 | near ground, road | 5 to 15% | Mona Lisa |
| Umber and black | `#1a1816`, `#2a1f26` | .21 .005 67, .26 .021 343 | dress, hair, foliage in shade | 25 to 50% | Ginevra, Mona Lisa |
| Lapis sky, clean / under yellow varnish | `#83a2c4` / `#74804d` | .70 .061 250 / .58 .074 120 | sky, far hills | 10 to 25% | Ginevra, Mona Lisa |
| Vermilion-brown cloak, golden lining | `#ae471c`, `#d28835` | .53 .145 41, .69 .131 65 | the one strong colour | 0 to 5% | Louvre Rocks |

Shares are [J]. **Value range:** notebook L .29 to .90, silverpoint .36 to .70 plus white, oil .10 to .93. **Chroma:** paper .01 to .06, ink .05 to .06, red chalk .10 to .125, oil mostly .02 to .10, one accent to .145 [M].
**Temperature:** paper and light are warm. In the notebook shade is the same brown ink, never grey. In the oil, flesh turns from hue 86 in light to 54 in shade while chroma falls from .12 to .05 (Mona Lisa) [M]: per .10 of L lost, hue -7 deg and chroma -.015.
Blue washes measure almost neutral: the pale sea `#c0bca9` reads blue only because the paper round it is warmer. Do not raise its chroma.

## 3. Colour mapping

Role hexes are the region's middle colour *after* the wash has dried on the paper: use `kit.ground(paint, paper, 0.9, 0)` in the notebook, then add ink. All are [J] built on the measured colours above. Paste as they are.

**`notebook`, day, then night** (night = the same page by candlelight: darker, never blue)
```ts
const NOTEBOOK_DAY = {
skyHigh: '#dfd6c4', skyLow: '#e8decb', cloud: '#efe6d4', cloudShade: '#cfc3ae', sun: '#dbc08a', sunGlow: '#ead3a2', moon: '#f1e8d6', moonGlow: '#d9d2c0', star: '#f4ecdb', ground: '#d9c6a5', groundFar: '#e1d5bf',
grass: '#b9b79e', hill: '#d3bc9b', hillFar: '#dfd2bd', mountain: '#c7b391', snow: '#f3ecdf', path: '#e6d9c2', sand: '#deceaf', water: '#9fb0ac', waterLight: '#c9c9ba', waterDeep: '#618b97', foliage: '#a9a883',
foliageLight: '#c6c19d', foliageDark: '#7d8466', trunk: '#a1875e', stem: '#8d8a63', petal: '#e7c3ab', petalAlt: '#dbc08a', pollen: '#cfa45f', fruit: '#c6764d', mushroom: '#cdaf8a', wall: '#e6d8c1', wallShade: '#cbb591',
roof: '#c98d68', door: '#a1875e', window: '#b9ab8f', windowLit: '#ead3a2', stone: '#d2c6b1', brick: '#cf9a78', wood: '#bba27c', metal: '#b1aa9a', hull: '#a98a60', sail: '#efe5d2', mast: '#846a42', skin: '#ecd9c2',
skinShade: '#d3ad8a', cheek: '#e3ab8a', lip: '#c9805c', eyeWhite: '#f1e8d8', iris: '#8a774f', pupil: '#3a2907', hair: '#b08a5a', cloth: '#d8c9ad', clothAlt: '#c79b7d', fur: '#cbb088', furShade: '#a1875e', fish: '#b4b6a6',
wing: '#d9cdb4', heart: '#c6764d', wallpaper: '#e3d8c4', wallpaperAlt: '#d9ccb3', table: '#d0b78f', tableEdge: '#a98d63', vase: '#cfb99a', shadow: '#b39c78', formA: '#deceaf', formB: '#d3bc9b', formC: '#b9b79e',
formD: '#c9c4ae', formE: '#e7c3ab', formF: '#cbb591', contour: '#4a3513', paper: '#e6dcc8',
}
const NOTEBOOK_NIGHT = {
skyHigh: '#8b7d63', skyLow: '#b5a688', cloud: '#cfc3aa', cloudShade: '#9c8d72', sun: '#e3c489', sunGlow: '#cdb27f', moon: '#f6eedd', moonGlow: '#cbbd9f', star: '#fbf4e5', ground: '#a99673', groundFar: '#b8a988',
grass: '#8f8a68', hill: '#a38e6a', hillFar: '#ae9f80', mountain: '#978361', snow: '#ddd3bf', path: '#c2b293', sand: '#b8a680', water: '#7d8c89', waterLight: '#c9c7b5', waterDeep: '#456a78', foliage: '#7c7a58',
foliageLight: '#9b9670', foliageDark: '#565a43', trunk: '#7a6440', stem: '#6d6a49', petal: '#c79f88', petalAlt: '#b89d68', pollen: '#a97f43', fruit: '#a05a37', mushroom: '#a58a68', wall: '#bfae8f', wallShade: '#937e5c',
roof: '#9c6848', door: '#725832', window: '#6e6146', windowLit: '#f0d291', stone: '#a89b84', brick: '#a2714f', wood: '#8f764d', metal: '#888072', hull: '#7b6240', sail: '#cfc3aa', mast: '#5f4a27', skin: '#d3bd9f',
skinShade: '#a98462', cheek: '#bf8768', lip: '#a2603f', eyeWhite: '#e3d8c3', iris: '#604d26', pupil: '#2a1c05', hair: '#7f613a', cloth: '#ae9d7e', clothAlt: '#9a7156', fur: '#9d8460', furShade: '#725832', fish: '#8b9085',
wing: '#b3a588', heart: '#a8562d', wallpaper: '#b5a688', wallpaperAlt: '#a69675', table: '#a38a62', tableEdge: '#7a6440', vase: '#a18c6b', shadow: '#6f5c3b', formA: '#b8a680', formB: '#a38e6a', formC: '#8f8f74',
formD: '#9d9a85', formE: '#bb9681', formF: '#937e5c', contour: '#2e2006', paper: '#cfc2a8',
}
```
**`sfumato`, day, then night** (half way between the yellowed Mona Lisa and the cleaned Ginevra; night is Saint John's black room)
```ts
const SFUMATO_DAY = {
skyHigh: '#709282', skyLow: '#c8bf8f', cloud: '#cdc4a4', cloudShade: '#7f8b75', sun: '#fbe7ab', sunGlow: '#e8ce90', moon: '#ebe5cf', moonGlow: '#97a38c', star: '#f2ebd1', ground: '#825934', groundFar: '#797654',
grass: '#4e502c', hill: '#585f3e', hillFar: '#658272', mountain: '#668885', snow: '#b8c1b1', path: '#a07844', sand: '#b2935e', water: '#648274', waterLight: '#a9af8e', waterDeep: '#2f5550', foliage: '#3e4020',
foliageLight: '#6e6b42', foliageDark: '#23200b', trunk: '#482f19', stem: '#464423', petal: '#d9b69b', petalAlt: '#caa468', pollen: '#d9b165', fruit: '#b25630', mushroom: '#b0936f', wall: '#bca884', wallShade: '#755f43',
roof: '#8f5033', door: '#533520', window: '#312718', windowLit: '#eac582', stone: '#8f856e', brick: '#93573b', wood: '#6a4b2f', metal: '#666457', hull: '#513622', sail: '#d3c2a0', mast: '#46301d', skin: '#e2c387',
skinShade: '#795030', cheek: '#c59366', lip: '#9b5c3b', eyeWhite: '#c8bd9d', iris: '#4a321b', pupil: '#160d07', hair: '#492e1b', cloth: '#333f26', clothAlt: '#995425', fur: '#806343', furShade: '#3f2717', fish: '#6f867d',
wing: '#9fa188', heart: '#9f4325', wallpaper: '#342d1c', wallpaperAlt: '#282112', table: '#563c26', tableEdge: '#2c1b0f', vase: '#868162', shadow: '#1a0f06', formA: '#cbad76', formB: '#5d6849', formC: '#69887c',
formD: '#99542e', formE: '#c9bd9a', formF: '#553d25', contour: '#27160a', paper: '#dfc896',
}
const SFUMATO_NIGHT = {
skyHigh: '#051c1f', skyLow: '#2d4331', cloud: '#48513f', cloudShade: '#14231b', sun: '#fbe7ab', sunGlow: '#a28048', moon: '#efe8ce', moonGlow: '#60674e', star: '#e9debd', ground: '#442505', groundFar: '#39381d',
grass: '#232507', hill: '#282c13', hillFar: '#283f33', mountain: '#274240', snow: '#565d50', path: '#533506', sand: '#5b4317', water: '#283f35', waterLight: '#666d53', waterDeep: '#082925', foliage: '#1b1d04',
foliageLight: '#343210', foliageDark: '#0f0c01', trunk: '#251202', stem: '#211f04', petal: '#6e5440', petalAlt: '#684b19', pollen: '#70510c', fruit: '#611c00', mushroom: '#594328', wall: '#5e4f33', wallShade: '#3b2a14',
roof: '#4d1d04', door: '#2b1404', window: '#171004', windowLit: '#edbb6a', stone: '#463e2d', brick: '#4f220a', wood: '#371f08', metal: '#302e24', hull: '#291505', sail: '#685c42', mast: '#241204', skin: '#caa468',
skinShade: '#44250e', cheek: '#99683f', lip: '#723d22', eyeWhite: '#918567', iris: '#261402', pupil: '#090401', hair: '#261103', cloth: '#141d09', clothAlt: '#512000', fur: '#422b12', furShade: '#200e03', fish: '#2f413a',
wing: '#4c4d3a', heart: '#570f00', wallpaper: '#140f05', wallpaperAlt: '#0b0601', table: '#2c1906', tableEdge: '#160802', vase: '#413d25', shadow: '#070201', formA: '#675024', formB: '#293219', formC: '#2a4239',
formD: '#531e00', formE: '#635a3f', formF: '#2b1906', contour: '#0e0501', paper: '#927d57',
}
```
**`silverpoint`, day, then night** (everything lives between the blue paper, grey metal and lead white)
```ts
const SILVER_DAY = {
skyHigh: '#768f99', skyLow: '#879ea7', cloud: '#c9c6ba', cloudShade: '#6a838d', sun: '#e9e6db', sunGlow: '#a7b9c0', moon: '#edeade', moonGlow: '#9cb0b8', star: '#f3f0e4', ground: '#6d8690', groundFar: '#8098a2',
grass: '#67808a', hill: '#708993', hillFar: '#839ba4', mountain: '#95aab2', snow: '#e3e0d4', path: '#8aa1aa', sand: '#8ea4ac', water: '#708993', waterLight: '#d2cfc4', waterDeep: '#566f78', foliage: '#5f7881',
foliageLight: '#9cb0b8', foliageDark: '#435b64', trunk: '#516972', stem: '#59727b', petal: '#d2cfc4', petalAlt: '#a7b9c0', pollen: '#d9d6ca', fruit: '#6a838d', mushroom: '#a0b3ba', wall: '#bcb9ae', wallShade: '#627b84',
roof: '#657d87', door: '#4e666f', window: '#546c75', windowLit: '#e6e3d7', stone: '#92a7af', brick: '#6d8690', wood: '#627b84', metal: '#839ba4', hull: '#546c75', sail: '#d9d6ca', mast: '#435b64', skin: '#c5c3b7',
skinShade: '#657d87', cheek: '#8ea4ac', lip: '#5f7881', eyeWhite: '#dfdcd1', iris: '#435b64', pupil: '#193038', hair: '#59727b', cloth: '#92a7af', clothAlt: '#67808a', fur: '#738c96', furShade: '#516972', fish: '#99adb5',
wing: '#c2bfb4', heart: '#5f7881', wallpaper: '#7c969f', wallpaperAlt: '#738c96', table: '#6d8690', tableEdge: '#566f78', vase: '#99adb5', shadow: '#4b636c', formA: '#a0b3ba', formB: '#6a838d', formC: '#8aa1aa',
formD: '#5f7881', formE: '#c2bfb4', formF: '#768f99', contour: '#3b3730', paper: '#7c969f',
}
const SILVER_NIGHT = {
skyHigh: '#445c64', skyLow: '#4f656d', cloud: '#817e74', cloudShade: '#3c545c', sun: '#e9e6db', sunGlow: '#67777d', moon: '#edeade', moonGlow: '#5f7178', star: '#f3f0e4', ground: '#3e565e', groundFar: '#4a626a',
grass: '#3a525a', hill: '#405860', hillFar: '#4d636c', mountain: '#5a6d74', snow: '#b7b4a9', path: '#52676f', sand: '#546971', water: '#405860', waterLight: '#88857a', waterDeep: '#2f464e', foliage: '#344c54',
foliageLight: '#5f7178', foliageDark: '#223941', trunk: '#2b424a', stem: '#304850', petal: '#88857a', petalAlt: '#67777d', pollen: '#8c897f', fruit: '#3c545c', mushroom: '#61737a', wall: '#79766c', wallShade: '#364e56',
roof: '#385058', door: '#294048', window: '#2d444c', windowLit: '#e6e3d7', stone: '#576b73', brick: '#3e565e', wood: '#364e56', metal: '#4d636c', hull: '#2d444c', sail: '#8c897f', mast: '#223941', skin: '#7f7c72',
skinShade: '#385058', cheek: '#546971', lip: '#344c54', eyeWhite: '#908e83', iris: '#223941', pupil: '#051c23', hair: '#304850', cloth: '#576b73', clothAlt: '#3a525a', fur: '#425a62', furShade: '#2b424a', fish: '#5c6f76',
wing: '#7d7a70', heart: '#344c54', wallpaper: '#486068', wallpaperAlt: '#425a62', table: '#3e565e', tableEdge: '#2f464e', vase: '#5c6f76', shadow: '#273e46', formA: '#61737a', formB: '#3c545c', formC: '#52676f',
formD: '#344c54', formE: '#7d7a70', formF: '#445c64', contour: '#181611', paper: '#486068',
}
```
**Crayon to paint** (light / mid / shadow; keep the visitor's hue: mix 0.65 toward the mid, take L from the table)

| Crayon | Notebook | Sfumato | Why |
|---|---|---|---|
| red | `#e79b74` `#c6764d` `#96451c` | `#dd6730` `#ae471c` `#6c2b0d` | red chalk; the angel's cloak in the Louvre Rocks [M] |
| orange | `#e9b98a` `#cf9460` `#9a5f30` | `#e79f43` `#d28835` `#884f22` | thin red chalk; the golden lining [M] |
| yellow | `#ead3a2` `#dbc08a` `#bd9f68` | `#f1c96b` `#d9b04f` `#9c741e` | Imola's garden wash [M]; lead-tin yellow [J] |
| green | `#b9b79e` `#8d9279` `#62756b` | `#868859` `#586137` `#242406` | map greens; far hills and mossy rock [M] |
| blue | `#618b97` `#4d7989` `#386b8a` | `#96b6d7` `#83a2c4` `#5b7587` | map lakes [M]; Ginevra's sky to far hills [M] |
| purple | `#b9a3a0` `#8f7476` `#5f474c` | `#8f7a80` `#5f4a52` `#33262c` | no purple in the sheets I saw: red chalk over blue-grey [J] |
| pink | `#f0cdb8` `#e0a98c` `#b5643b` | `#e6c0a0` `#c9946c` `#7b4d23` | rubbed red chalk; lips and cheek |
| brown | `#d3bc9b` `#a1875e` `#725832` | `#a17640` `#8f6234` `#592806` | hill washes; the Mona Lisa's road [M] |
| black | `#8a774f` `#604d26` `#3a2907` | `#3b2d2e` `#1a1816` `#0f0612` | ink, never `#000`; black dress and scarf [M] |
| white | `#fbf4e5` `#f1e8d6` `#dfd6c4` | `#fcf4d9` `#eee6cb` `#d4c7b1` | bare paper; Ginevra's flesh [M] |
| grey | `#b5b0a5` `#8a867d` `#55524b` | `#8da1a3` `#81959b` `#5b7280` | black chalk [J]; Ginevra's horizon [M] |

Silverpoint: keep the crayon's lightness order, squeeze L to .36 to .92, keep 25% of its chroma, then mix 0.5 toward the paper `#7c969f` [J]. Night: L x 0.72 (notebook), x 0.56 (sfumato).
In the notebook a crayon colour is a **thin wash inside the outline plus ink on top**, alpha .55 to .75, stopping 2 to 6 units short of the line in places and crossing it in others [J, from the maps].
**`contour(c, night)`:** notebook = the `contour` role mixed 0.2 toward the region's own hue at L .35 (night L .27); silverpoint = the `contour` role, always; sfumato = no line at all, so return the region's colour at half its L and use it only for accents at eyelids, nostrils and the parting of the lips [J].
Uncoloured things: paper only, ink contour, hatching on the shade side. Water and foliage get a wash on one page in two (by seed).

## 4. Marks in numbers

**Hatching, measured.** Percent of sheet width; the last column is the same thing on our board.

| Sheet | Main direction | Angle p25/50/75 | Pitch p25/50/75 | Line width p25/50/75 | Board pitch / width |
|---|---|---|---|---|---|
| Sforza horse, c.1485-8, metalpoint | 84% `\` | 36 / 41 / 48 | .37 / .47 / .59 | .13 / .16 / .21 | 7.4 / 2.6 |
| Horse, c.1490, metalpoint | 64% `\`, 16% upright | 44 / 52 / 58 | .46 / .58 / .71 | .18 / .23 / .28 | 9.2 / 3.7 |
| Apostle, c.1493-5 | 71% `\` | 35 / 40 / 45 | .52 / .64 / .77 | .19 / .25 / .33 | 10.2 / 3.9 |
| Vitruvian, c.1490, pen | 81% near level | 12 / 15 / 20 for the rest | .35 / .39 / .44 | .11 / .14 / .14 | 6.2 / 2.2 |
| Arno, 1473, pen | 74% near level | 14 / 19 / 32 for the rest | .42 / .50 / .59 | .17 / .23 / .29 | 8.0 / 3.7 |
| Foetus, c.1511, pen, 5 patches | follows the form | -75, -32, -30 | .30 / .34 / .39 (low, middle, high) | .10 / .10 / .18 | 5.4 / 1.7 |

- **Spacing:** pitch 7 (5 to 9.5), very even: line-to-line variation under 25 to 30% of pitch. Inside one patch the angle holds within +-3 deg [M]; the next patch may differ by 5 to 12.
- **Tone, the key rule [M, Vitruvian]:** pitch stays at .37 to .51% while line darkness (paper L minus line L) goes .07, .11, .17, .24, .28 and the share of paper covered goes .33 to .43. On the Sforza sheet the share goes .27 to .45. As alpha of full ink: **0.12 in the lightest tone to 0.47 in the darkest**. Average tone = paper L - share x darkness.
- **Second layer:** only in the darkest 10 to 15% of a form. Cross it at about 90 deg to the first (Sforza hind leg: 55 against -42 [M]), pitch 5.5, or lay the same direction again 8 to 12 deg off.
- **Length:** 40 to 130 on a form, 95 to 230 in the background. Traced lines, all kinds, quartiles in % of width: Sforza 4.8 / 8.8 / 14.5, Leda 4.9 / 8.4 / 13.2, Arno 2.5 / 4.4 / 7.5, water 7.6 / 12.1 / 18.3 [M].
- **Curve:** the bow is 3 to 9% of the chord at the median, 9 to 15% at the upper quartile [M]. Not ruler-straight.
- **Along one stroke:** darkness is flat over the middle 70%, about 0.9 at 15% from an end and 0.65 in the last tenth [M]. A small dark start dot, 1.3 to 1.6x width, on 10 to 15% of strokes; a hook back of 3 to 6 units at the lower end on 5 to 10% [J; hooks are S1].
- **Combed patches, not rain.** Neighbouring strokes start and stop within 10 to 25 units of each other, so a patch of 8 to 30 lines has a ragged edge, and patches overlap in the darks. About one patch in six is a zigzag: he did not lift the point, so lines join at one end (Sforza, by eye).
- **Before about 1500 straight, after it curved.** Silverpoint mode: straight, parallel, stiff. Notebook mode: on flesh, animals, fruit and vases let lines bend round the cross-section like hoops; on backgrounds, walls and cloth keep them straight.

**Halo hatching.** The body is left almost bare and the paper *round* it is hatched: on **both sides**, and in the gaps between legs or curls, so the subject turns light (Vitruvian, Leda). Strokes 95 to 230 long begin dark at the contour and fade to nothing with a ragged outer edge (alpha .45 to .05), band 60 to 160 wide, darkest between limbs. Angle: level within a few degrees round a standing figure (Vitruvian [M]); fanning round a head from 10 deg at lower left to 18 at left and 45 at upper right (Leda [M]). One main subject per page gets it.

**How to build it in this engine.** `kit.strokes` jitters strokes in cells, which gives uneven gaps, so hatching from it looks like fur. Two ways that work [J]:
1. A hatch function in the `finish` pass (preferred: one pass, exact spacing). I ran this logic as JavaScript: paper covered .31 to .42 and line darkness .07 to .28, which matches the measured sheets. The GLSL itself is not compiled yet.
```glsl
float hatch(vec2 p, float deg, float pitch, float len, float t, float h, uint seed){   // ink alpha for shade t 0..1; h = uForm height, 1 = 100 units
  float a = radians(deg); vec2 d = vec2(cos(a), sin(a)); float v = dot(p, vec2(-d.y, d.x)) + BEND * 100.0 * h, u = dot(p, d);
  v += (vnoise(p / 90.0, seed) - 0.5) * pitch;                                         // the whole patch drifts; single lines hardly do
  float k = floor(v / pitch), r = hash2(ivec2(int(k), 7), seed); u += (vnoise(vec2(k / 7.0, 3.5), seed) * 1.4 + 0.22 * r) * len;
  float c = floor(u / len), e = hash2(ivec2(int(k), int(c)), seed + 3u), s = (u - c * len) / (len * mix(0.80, 1.04, e));
  float w = pitch * mix(0.38, 0.52, t) * mix(0.8, 1.0, e), off = abs(fract(v / pitch) - 0.5 + 0.22 * (r - 0.5)) * pitch;
  float ink = (1.0 - smoothstep(w * 0.5 - 0.5, w * 0.5 + 0.5, off)) * smoothstep(0.0, 0.03, s) * (1.0 - 0.36 * smoothstep(0.85, 1.0, s)) * step(s, 1.0);
  return mix(0.12, 0.47, t) * mix(0.79 * mix(0.38, 0.52, t), ink, fine(w));            // at thumbnail size: flat tone, no moire
}
```
   Call it with `len` 95 on forms and 180 for the halo. `BEND` 0 keeps lines straight; 0.2 bows them over a raised form (flesh, fruit, vases). Where a rim is steep the bent lines fatten; divide `off` by `length(vec2(dFdx(v), dFdy(v))) / uUnit`. If pale columns show between patches, raise the 0.22 before `* r` to 0.5. `lit()` exists only in stroke programs, so in `finish` rebuild `n` from `uForm.xy` and use `dot(n, uKey) - uKey.z`.
2. Or `kit.strokes` with snapping: in `style()` move `s.p` to the nearest line of a rotated lattice, read `uForm` again at the new point (`f` was read at the old one), set `s.follow = 0` and `s.turn` = 38 deg minus the angle of `f.dir`. The kit reverses 30% of strokes (`r1.w < 0.3`), so a fade from the contour outward must not rely on which end is first. About 1,800 strokes of 85 units cover the board once.

**Layers, `notebook`, bottom to top**

| Layer | Tool | Length x width | Alpha | Where |
|---|---|---|---|---|
| paper and washes | `ground`, `Brush.soft` | 60 to 140 x 25 to 50 | .10 to .25 a touch | regions; darker dried rim 2 to 4 wide, L -.03 to -.06 [J] |
| first idea | red or black chalk path | contour, offset 10 to 25 | .25 to .40 | under faces, figures, animals, 1 page in 2 |
| shade hatching | hatch function | 40 to 130 x 2.4 (1.7 to 3.5) | .12 to .47 | where `lit < 0` |
| halo | hatch function, long | 95 to 230 x 2.4 | .45 to .05 | outside, both sides of the main subject, and between limbs |
| pale contours | `Brush.pen` path | pieces 60 to 110 x 1.5 to 2.2 | .35 to .60 | 2 to 3 per outline |
| firm contour | `Brush.pen` path | pieces 60 to 110, overlap .25 x 3.4 (1.5 to 6) | .80 to .95 | once |
| notes and geometry | `Brush.pen` path | 1.5 to 2.5 wide | .55 to .85 | margins |

**Layers, `sfumato`** (all `Brush.soft`, height 0 to .05, no visible touch): warm ground; dead colour in umber, 70 x 45, `lod` 4, alpha .5; colour, 34 x 22, `lod` 2.5, alpha .35; form glaze, 26 x 18, `lod` 2, alpha .15, three passes; detail only where `detail` > .5, 9 x 3, `lod` .5, alpha .6; gold hairlines 1 wide on lit hair and leaves [J].

## 5. Direction

`ambient` for 38 deg is `vec2(0.788, 0.616)`.

| Material | Notebook and silverpoint | Sfumato |
|---|---|---|
| backdrop, wall, cloth, object, visitor's paint, shadow | 38 deg `\`; cast shadow 5 to 15 deg, tight | invisible |
| sky | bare; near the ground 0 to 8 deg, broken | level bands |
| cloud | scallops and spirals of radius 25 to 45 | soft, level |
| water | level +-3 deg; braids bend round anything in the way | level |
| ground, field | 0 to 15 deg; furrows run to the horizon point | level |
| foliage | stacks of short level dashes, or arcs hung round the crown | short dabs pointing outward |
| stone | **72 to 88 deg on side planes, 0 to 6 deg in hollows** (ravine [M]) | upright |
| skin, animal | hoops across the limb, a new angle for each part: -30, -32, -75 deg (foetus [M]) | with the turn of the form |
| wood | along the plank | along |

## 6. Edges and line

- **Contour width:** 2 to 2.5x the hatch line: .16 to .26% of the sheet = 2.6 to 4.2 units; .3 to .5% = 5 to 8 where ink pools or lines overlap [M, by eye on crops]. Swell on the shade side, under a belly, at a joint; thin to 1.5 on the lit side; break it there for 5 to 15 units.
- **Pentimenti (searching lines):** 2 to 5 parallel lines within about 2% of the sheet; offsets .3 to 2% = 5 to 30 units, so use 3 to 12 for small things and up to 30 for legs. Whole second positions of a limb sit 5 to 8% away (horse, Sforza). Lines overshoot corners by 10 to 30 units. Set `alpha` .35 to .6, `vary` .35, `wobble` 1.2, `taper` .3.
- **Chalk under ink** misses the ink line by 1 to 3% of the sheet (Leda): 10 to 25 units on the board.
- **Heads and joints** begin as 5 to 8 stacked ellipses (Sforza rider), alpha .3.
- **Oil:** no contour at all. Edge widths, 90 to 10%, 1000 units = panel width, one profile each [M]: forehead into shade 80, cheek 88, Ginevra's cheek 76, Saint John's shoulder 88, chin into neck 59, far mountain into sky 35, chest into dress 34, veil into landscape 31, hand 13, tree against sky 5. **Rule: a rounded form gets a third of its own width, an overlap 30 to 60, a hand or leaf 5 to 13.** Sharpest edge at eyelids and lips.

## 7. Light, form and distance

- **Light** from the upper left and in front. Shade covers the lower right third. Never a black core: darkest hatching stays at alpha .47, only pooled contour goes higher.
- **Notebook tone steps:** paper, wash, one hatch layer, second layer. Four values are enough. Lit side is bare paper.
- **White heightening** (silverpoint, and chalk on red paper): lit side only, 3 to 8% of the area, strokes parallel to the hatching or along the top plane, 3 to 5 wide. On the Alps sheet the worn white is only L +.08 above the paper [M]; use +.15 to +.25 so it reads [J].
- **Oil:** start with `shade = smoothstep(-1.2, 0.1, lit(f.n))` for a round form [J], check that 90 to 10% spans a third of its width, then shift hue and chroma as in section 2. Add a weak warm reflected light, L +.04, in the last 8% before the shaded edge. A dark backdrop on the lit side, a slightly lighter one on the shaded side.
- **Aerial perspective, line** (Arno, dark lines against paper [M]): line L .21 near, .31 middle, .33 far, .40 farthest hills, .57 last outline. As alpha: **1, .81, .77, .63, .31**. Width falls 1 to .5 and detail goes from trees to rows of tiny loops to a single line.
- **Aerial perspective, colour** (Mona Lisa [M]): near ground `[.50 .105 49]`, road `[.54 .086 65]`, near land `[.49 .053 95]`, middle `[.41 .033 120]`, far peaks `[.49 .051 138]`, sky at the horizon `[.72 .088 108]`. Ginevra: ground `[.28 .026 96]`, far hill `[.55 .041 237]`, horizon `[.66 .025 219]`, high sky `[.70 .061 250]`.
  **Rule:** with distance d 0 to 1, `L += .30 d`, chroma to .035, hue 50, 95, 120, 160, 215 [J from the numbers above]. Far things go blue-green and pale, never grey. He wrote the rule himself: a building five times as far away should be painted five times as blue (S4, 295).

## 8. Surface

| Feature | Numbers (board units) | How often |
|---|---|---|
| Paper base | mottling of two noises, 180 and 35 units, L +-.012 | always |
| Laid lines | pitch 9 (.55% of the sheet), L +-.010, level; chain lines 90 to 110 apart, upright, L -.012 [J]. Only visible in raking light, so keep faint; `fine()` | always |
| Edge darkening | **only L -.01 to -.03, chroma +.005 to +.012, in the outer 16 to 25 units** (Leda, Imola, Vitruvian [M]). Worst corner L -.10 | always; one worn corner |
| Show-through from the back | faint text and lines, L -.03 to -.057 (`#cfc8bd` on `#dedbd6`, foetus [M]). The back is mirror writing too, so it shows through **the right way round** | 1 page in 3 |
| Fold | upright, near the centre, 4 wide, dirty band +-25 to 45, L -.03 | 1 page in 3 |
| Soft stain | 40 to 90 across, `#cbac84` on `#e4d6c0`, darker rim 2 wide | 1 to 2 |
| Foxing | brown dots 1.5 to 6 across, L -.06, in loose groups | 8 to 20 dots |
| Ink blots | 8 to 16 across, L .30 | 0 to 3 |
| Blue paper | pigment grain 2 to 4 units, L +-.02; brown round spots 45 to 90 across | silverpoint |
| Oil cracks | on flesh an upright net of small rectangles, cells 10 to 20 units [by eye], lines .5 wide, L -.05 to -.10 (Mona Lisa), -.03 (Ginevra) [M]; dark on light flesh, faint in darks | sfumato, alpha .35, `fine()` |

Relief 0 in the notebook. Oil relief .05 at most, one smooth varnish sheen, no canvas weave (these were painted on wood panel; from memory). `alive`: false; if wanted, a candle flicker of L +-.01.

## 9. What he adds, and subject recipes

**Page devices (notebook; reduced to half in silverpoint, none in oil)** [sizes M by eye on crops, frequency J]

| Device | Size and shape | How often |
|---|---|---|
| Note block | x-height 10 to 14, line pitch 38 (24 in small notes), pen 2 to 3, upright letters, lines tilt 0 to 3 deg; 4 to 12 lines, 180 to 300 wide. **Straight right edge, ragged left edge** | 1 always; 2 if over 45% of the page is empty |
| Mirror script | real words drawn mirrored, or word shapes of 3 to 9 strokes with tall strokes every 4th letter and a level overline on 1 word in 12; last line ends in a long dash; 1 crossing-out per 2 blocks | in every block |
| Text and drawing | lines shorten to follow a contour 15 to 25 units away; text never crosses the subject | always |
| Construction circle and square | circle diameter = 1.2 x side of the square, both standing on the same line (Vitruvian: 89% and 74% of the sheet [M]); line 1.6 to 2 wide, alpha .5; corners overrun by 10; prick dot at the centre | figure, face, sun, wheel: 80% |
| Axis lines | through eyes, joints, roof ridge; 1.5 wide, alpha .4 | 60% |
| Scale bar | level line with upright ticks 14 high; four long parts of 50, end parts cut in four | figure, house, boat, vase: 60% |
| Reference letters | single letters a b c m n o p, 14 high, 8 to 15 units from a point on the drawing | 3 to 6 |
| Side studies | the same subject or a part of it, 120 to 180 wide, half finished, contour alpha .6, one hatch layer | 1 to 2 if 25% of the page is free |

**Subjects**
- **Empty canvas:** paper, one compass circle and square, a half-finished water braid, two note blocks, no centre subject. Oil: a hazy valley with a winding road.
- **Sky by day:** bare paper; 4 to 8 broken level strokes near the horizon, alpha .2. Oil: `skyHigh` down to a pale gold band at the horizon, brightest exactly behind the far hills.
- **Sky by night:** paper in the night role, no dark fill; long level hatching from the top, 7 pitch, alpha .25 falling to 0 at 40% height. Oil: near black, one glow.
- **Sun:** two to three compass circles sharing a centre, 24 to 36 straight rays of three lengths begun 8 units off the disc, letters a b c, pale yellow wash. No smiling glow. Oil: no disc, a lighter band.
- **Moon:** disc with hatching on the dark part, a second fainter arc for the earth-lit side, one line to the sun with a letter at each end. Oil: pale disc, soft halo two radii wide.
- **Stars:** small six-stroke asterisks 8 to 14 across, or dots; three of them joined by thin sight lines.
- **Clouds:** scallops and spirals of radius 25 to 45, each with 2 to 5 inner lines, flat underside of level hatching; rain is slanted parallel strokes under it (storm). Wind or a deluge: curls of radius 30 to 95 made of 6 to 14 concentric lines, pitch 6 to 10, thin wash beneath. Oil: soft pale veil.
- **Hills:** two or three overlapping thin contours, hatching only under each crest, far ones paler (section 7); map wash `#d3bc9b` to `#bba27c`.
- **Mountains:** one thin jagged line, upright strokes on the shaded side, bare paper or white on the other. Near rocks: upright pillars with doubled wavy outlines, boulders as ovals with 3 to 6 curved lines. Oil: tall leaning blue-green pinnacles in haze.
- **Trees:** (a) 8 to 16 stacked level dashes 50 to 80 long on 1 to 3 trunk strokes; (b) an umbrella of 6 to 12 arcs made of short dashes; (c) scalloped outline on the lit side, dense fine hatching on the other. In every tree let 1 to 3 gaps of paper through. Red chalk allowed. Oil: dark brown-green mass, gold leaf tips on the lit rim.
- **Grass and field:** curved blades in fans of 5 to 9, 20 to 45 long, only near the front edge; field = level strokes and furrows to one point.
- **Water:** braided bundles of 5 to 12 flow lines, pitch 6 to 9, that split round an obstacle and curl into a chain of spirals 30 to 50 wide; calm water = few long broken level lines. Blue-grey wash on 1 page in 2. Oil: smooth, a pale level streak.
- **House:** ruled contour, slightly open corners, perspective lines run on 40 to 120 past the walls, a small ground plan as the side study, scale bar, shade wall hatched at 38.
- **Boat:** hull ribs shown as 5 to 8 hoop lines, axis through the mast, water braid at the bow, a pulley or oar as the side study.
- **Flower:** leaves drawn as two contours with hatching between, turned in a whorl (Star of Bethlehem); face-on flower beside a side view; halo hatching stops 8 to 10% of the sheet from the plant.
- **Vase of flowers:** centre axis, 3 to 4 cross-section ellipses drawn through, shade side hatched in hoops, two leaf studies beside it.
- **Face:** square and 3 level proportion lines behind (hairline, brow, nose, chin at equal thirds), eyelids doubled, hair as S-locks of 3 to 6 parallel lines, wavelength a quarter to a third of the face's width, one heavy line per lock, hooked ends. Beard = nested C-curls of radius 16 to 32. Oil: three-quarter light, corners of eyes and mouth lost in shade, no eyebrow line.
- **Standing figure:** circle and square, navel at the circle's centre, second pair of arms and legs at alpha .35, scale bar under the feet.
- **Animal, unknown closed shape:** 3 to 6 searching contours on back and belly, one alternative leg, hoops of hatching across the body, 1 or 2 upright measuring lines.
- **Single loose line:** redraw it as a flow line: 3 to 7 companions at pitch 6 to 9 that end in a spiral, or as a lock of hair if it is upright.
- **Machine, unknown lines:** wash on the shaded side, ropes as twisted pairs, wing ribs in fans, letters at the joints.

## 10. Modes

| | `notebook` (default) | `sfumato` | `silverpoint` |
|---|---|---|---|
| Name / note | Notebook / Pen and brown ink on old paper, with notes in mirror writing | Sfumato / Thin veils of oil, with edges that melt like smoke | Silverpoint / Fine metal lines on blue paper, lit with white |
| Years | 1473 to 1519 | 1474 to 1516 | 1480 to 1495 |
| Ground | `#e6dcc8` | `#dfc896` under dark glazes | `#7c969f` (measured range `#6f92a1` to `#96a1a2`) |
| Contour | 3.4 wide, alpha .9, `#4a3513` | none | 2 wide, alpha .55 to .75, repeated 3 to 6 times |
| Hatching | 38 deg, pitch 7, width 2.4, bends on flesh, alpha .12 to .47 | none | 41 deg, pitch 8, width 2.6, straight, darkness .05 to .20 |
| Lights | bare paper | flesh L .83, 1 to 2 lit areas | white strokes, L +.15 to +.25, 3 to 8% of area |
| Darkest / lightest | L .29 / .90 | L .10 / .93 | L .34 / .92 |
| Bare ground | 60 to 85% | 0% | 70 to 90% |
| Notes, geometry | full set | none | one note block, no circle; measuring lines on animals |
| Surface | stains, foxing, laid lines, fold | cracks, varnish | pigment grain, 1 or 2 brown spots |

**Red chalk swap** (optional fourth mode or a seed variant of the notebook): paper `#e8dbcc`, or `#ecc095` / `#b57c5c` prepared; line `#96451c`, mid `#c6764d`, rubbed `#e79b74`; `Brush.chalk`, width 4 to 6; tone smudged with `Brush.soft` at alpha .15; ink `#583416` only in the deepest shade.

## 11. What gives a fake away

**The five that matter most:** (1) hatching that leans `/`, or an even cross-hatch net. (2) Lines that crowd together to make darks: he pressed harder instead. (3) One clean closed outline with no second thoughts. (4) Paper that is orange, with burnt edges: real edges are only L -.01 to -.03 darker, and many sheets are pale grey. (5) Sfumato as a blur filter: his transitions are wide on flesh and still sharp at a lip or a leaf.
**Also:** left-aligned text (his is flush right); notes on top of the drawing; pure black or sepia-orange ink; saturated blue washes; hatching over the lit side; a compass circle round everything; the same stain in the same place each time (use the seed); visible brush ridges in the oil; brown murk with no blue-green distance.

## 12. Facts for the public page

1. He was left-handed, and it shows: his shading lines run from top left to bottom right. (S1)
2. His handwriting runs backwards, from right to left. (S4, Richter's preface)
3. X-rays of nine faces in seven Louvre paintings found glazes one to two thousandths of a millimetre thick, in all no more than 30 to 40 thousandths. (S2)
4. His pen drawing of the Arno valley has its date written on it: 5 August 1473. (seen on the scan; S7)
5. He told painters to make things five times as distant five times bluer. (S4, note 295)
6. He drew water and hair with the same curls, and said why: "Observe the motion of the surface of the water which resembles that of hair". (S4, note 389, translated by J. P. Richter)
7. The sheet with the unborn child is only 30.5 x 22 cm and mixes red and black chalk, pen and wash. (S5)
8. After about 1500 he wanted softer tones, and the straight hatching became less obvious. (S1)

## 13. Which file shows what

| File | Look at it for |
|---|---|
| `sforza_1920.jpg`, `crops/sforza_hatch.png` | the model for silverpoint mode: straight `\` hatching in combed patches, repeated legs, ellipses in the rider's head |
| `horse_blue_1280.jpg`, `crops/horse_neck.jpg` | contour repeated 3 to 6 times, measuring lines |
| `apostle_1920.jpg` | greyer blue paper, curls in the beard, pen over metalpoint |
| `vitruvian_uv_1920.jpg`, `crops/vit_*.jpg` | circle, square, scale bar, text that follows the circle, level halo lines (`vitruvian_3840.jpg` is boosted: geometry only) |
| `foetus_1920.jpg`, `crops/fo_*.jpg` | curved hatching, two inks, red chalk under ink, show-through, side studies, notes: **the model for notebook mode** |
| `leda_rct_1280.jpg`, `leda_gap_1920.jpg`, `crops/leda_*.jpg` | S-curls, braids, halo hatching, chalk that misses the ink |
| `starbeth_1280.jpg`, `blackberry_912419.jpg`, `ca_713r_1280.jpg` | leaves, whorls, red chalk, blots |
| `oldman_1920.jpg`, `water_912660.jpg`, `deluge_1920.jpg`, `deluge_912378_1280.jpg` | water braids, spirals, columns of notes, black chalk |
| `arno_1920.jpg`, `crops/arno_*.jpg` | tree marks, paling with distance, laid lines |
| `ravine_1280.jpg`, `alps_12410.jpg`, `storm_1280.jpg`, `trees_1280.jpg`, `tree_verso_1280.jpg`, `adda_912398.jpg` | rocks, white on red paper, clouds and rain, red chalk trees |
| `valdichiana_rct_960.jpg`, `centralitaly_1280.jpg`, `imola_rct_1280.jpg` | washes, folds, edge wear (`valdichiana_1920.jpg` and `imola_1920.jpg` are darker copies) |
| `ca_wings_1920.jpg`, `ca_009r_1920.jpg` | machines, wash, centre fold |
| `monalisa_1280.jpg`, `ginevra_1920.jpg`, `rocks_louvre_1280.jpg`, `scapigliata_1280.jpg`, `stjohn_1280.jpg` | sfumato: transitions, distance, cracks, the one red cloak, a face finished on bare panel, a figure out of black |

## 14. Sources and what is not certain

- S1 Getty Museum, with its drawings curator Julian Brooks, https://www.getty.edu/news/leonardo-da-vinci-renaissance-lefty/ (left-handed hatching, hooked ends, change after 1500)
- S2 https://phys.org/news198425405.html (X-ray fluorescence of the glazes; Angewandte Chemie, 2010)
- S3 https://www.cambridge.org/core/journals/european-review/article/chemical-analysis-and-painted-colours-the-mystery-of-leonardos-sfumato/5115A603E28E6FDF48BEAB2E88859BFC (abstract: glazes rich in medium, very little pigment)
- S4 J. P. Richter's translation of the notebooks, https://www.gutenberg.org/ebooks/5000 (text file opened; notes 295 and 389)
- S5 https://en.wikipedia.org/wiki/Studies_of_the_Fetus_in_the_Womb
- S6 Scans, titles, dates and RCIN numbers: Wikimedia Commons, for example https://commons.wikimedia.org/wiki/File:Leonardo_da_Vinci_-_Studies_of_the_foetus_in_the_womb.jpg
- S7 The Arno sheet: https://commons.wikimedia.org/wiki/File:Paysage_de_la_vall%C3%A9e_de_l'Arno,_Leonard_de_Vinci_(Uffizi,_inv._8_P).jpg

**Not certain.** The scans disagree: the Mona Lisa file is very yellow, the foetus file very neutral, and one Leda scan is yellower than another, so trust relations (paper against ink, near against far) more than single hexes. Leda and foetus angles come from local patches, not whole-sheet counts.
That Ginevra is cleaned and the Mona Lisa's varnish yellowed is general knowledge, not something I looked up. Crack cell size, contour widths, text sizes and device sizes were read off enlarged crops by eye. The sfumato roles, all night roles and all frequencies are my judgement. The Royal Collection and Met pages refused automated reading, so nothing here cites them.
