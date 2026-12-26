# Michelangelo Buonarroti: specification for `styles/michelangelo.ts`
Units are board units (1000 x 800, y down). One unit is 5.7 mm of plaster (the Creation of Adam is 570 cm wide), 0.21 mm of chalk sheet (21.4 cm)
or 1.07 mm of marble (Taddei Tondo, 106.8 cm). Colour is OKLab / OKLCH: L 0..1, C chroma, h degrees (30 red, 60 orange, 90 yellow, 130 green, 265 blue).
Angles are anticlockwise from horizontal as you look at the picture. `l` means `lit(f.n)`. **[M]** measured by me on the scans in section 13.
**[S1..]** read in a source (section 14). **[J]** my judgement: change it freely. Use this grammar; never copy the layout of a real work.

## 1. What makes it unmistakable (ranked)
| # | A stranger says "Michelangelo" because | The engine must | Failure looks like |
|---|---|---|---|
| 1 | Every shape is a heavy, solid body, lit from one side, on a pale empty ground | `bulge` 0.75-1 on every closed shape, tone curve 7.1, quiet background (L varies by 0.02-0.025 rms [M]) | Flat fill inside an outline; or an airbrushed ball with a white hotspot. His flesh never passes L 0.88 [M] |
| 2 | Cloth changes hue as it turns: yellow light, orange middle, red-brown shade (*cangiante*) | The law of 7.2 on cloth, roofs, petals, hulls | The same hue made darker; grey or black shade |
| 3 | Dry, pale, cracked plaster. The "sky" is bare warm wall, L 0.81-0.91, C 0.03, h 89-95 [M] | Sky roles stay near `#d6ceb8`; cracks, one seam, matte finish (section 8) | Blue sky, canvas weave, gloss, black cracks |
| 4 | Fine strokes or hatching that wrap round the form | Strokes 1.5-3 units wide laid across limbs and down folds (sections 4, 5) | Thick paint, random angles, blur |
| 5 | Painted stone architecture and bare land; people matter, scenery does not | Stone frame, throne, one slope, one plant (section 9) | Lush trees, grass, fluffy clouds |

Build in this order; the first four carry most of the look: light and colour (7.1-7.5), cracks (8), contour (6), stone frame (9.1), then strokes, then the other modes.

## 2. Palette
### 2.1 Pigments as painted
Analysis found lime white, vine and ivory black, mars brown, umber, burnt and raw sienna, yellow and red ochres, green earth, smalt, lapis lazuli and,
rarely, cinnabar and red lead [S1]. Which pigment made which hex is my inference, except morellone [S1]. All hexes and shares [M].

| name | likely pigment | hex | L C h | used for | share | scan |
|---|---|---|---|---|---|---|
| Bare plaster | lime white, a little ochre | #d5ccb7 | 0.85 0.030 88 | sky, backdrop | 22% | adam_crop |
| Plaster light | lime white | #e8e0c6 | 0.91 0.036 93 | sky light, snow | 12% | adam_crop |
| Earth half-tone | raw sienna, lime | #af9b77 | 0.70 0.055 82 | flesh half-tone, soil | 9% | adam_crop |
| Olive shade | green earth, umber | #75623c | 0.51 0.060 84 | flesh shade, trunk | 7% | adam_crop |
| Flesh light | ochre, red ochre, lime | #dbb88f | 0.80 0.068 71 | skin light | 4% | adam_crop |
| Umber | umber | #4e3520 | 0.35 0.049 60 | contour, deep shade | 5% | adam_crop |
| Burnt umber | mars brown | #3e2412 | 0.29 0.049 54 | deepest folds | 4% | adam_crop |
| Slate blue | smalt, lime | #748a98 | 0.62 0.033 236 | far hills | about 3%, by eye | adam_crop |
| Green earth | green earth, ochre | #6b8251 | 0.58 0.076 129 | slope, leaf | about 4%, by eye | adam_crop |
| Burnt orange | burnt sienna, ochre | #b65a13 | 0.57 0.141 51 | cloth | 1.7%, as `#a65111` | delphic |
| Red ochre | red ochre | #7e3a24 | 0.43 0.101 38 | linings, hull | accent | delphic |
| Morellone | iron-oxide purple | #8d525e | 0.51 0.080 7 | God's robe | accent | sunmoon |
| Deep blue | lapis or smalt, black | #3c4567 | 0.40 0.059 272 | cape, night | accent | delphic |
| Painted stone | lime white, ochre | #d6d0af | 0.85 0.045 99 | piers, walls | 13%, as `#c6bc9c` | delphic |
| Fictive bronze | ochre hatched on brown | #b49961 | 0.69 0.081 85 | medallion light, vase | accent | delphic |

- **Value**, percentiles 5 / 25 / 50 / 75 / 95 [M]: Adam 0.33 / 0.50 / 0.70 / 0.84 / 0.91; Delphic Sibyl 0.31 / 0.44 / 0.62 / 0.73 / 0.84. L under 0.2 covers 0.6%.
- **Chroma** [M]: median 0.040-0.047, 95th percentile 0.081-0.093. Only yellow and orange cloth reach 0.13-0.14.
- **Temperature** [M]: light h 84-98, cloth shade h 37-61, flesh shade olive h 80-85. Cool areas: far hills and a few cloths.

### 2.2 Every role, day and night, all three modes (paste)
Order: `[fresco day, fresco night, chalk day, chalk night, marble day, marble night]`. A role hex is the colour at `l` = 0; section 7 lights it.

```ts
const BOX: Record<Role, [string, string, string, string, string, string]> = {
  skyHigh: ['#c5c3b9','#343b57','#d7ba95','#ba785a','#b1a59d','#634a36'], skyLow: ['#e3dbc4','#77798a','#d7ba95','#cd9270','#b1a59d','#634a36'], cloud: ['#ebe4dc','#a7a1a6','#d7ba95','#d6b08b','#c8bfb8','#917457'],
  cloudShade: ['#b9aeb0','#4f4c5c','#d6aa86','#c48565','#9b8e88','#553c2b'], sun: ['#d99057','#d99057','#d7ba95','#d7ba95','#ded8d3','#b69975'], sunGlow: ['#ecae72','#b76339','#d7b590','#d6a782','#c8bfb8','#917457'],
  moon: ['#cfbabc','#e6ddd0','#d7ba95','#d7ba95','#ded8d3','#b69975'], moonGlow: ['#a48f8f','#a48f8f','#d7b28d','#d6aa86','#c8bfb8','#917457'], star: ['#e6c36a','#e6c36a','#d7ba95','#d7ba95','#ded8d3','#b69975'],
  ground: ['#88734a','#463a24','#d6a581','#c68868','#b1a59d','#634a36'], groundFar: ['#9a9a72','#4c4f3c','#d7b28d','#cd9371','#b1a59d','#634a36'], grass: ['#6b8251','#304429','#d5a07c','#c38464','#c8bfb8','#917457'],
  hill: ['#92a262','#465531','#d6a581','#c68868','#c8bfb8','#917457'], hillFar: ['#748a98','#344657','#d7b28d','#cd9371','#b1a59d','#634a36'], mountain: ['#637b8c','#2b3e51','#d6a883','#c78a69','#b1a59d','#634a36'],
  snow: ['#e8e0c6','#75746e','#d7ba95','#d7b28d','#e9e5e0','#c7ac87'], path: ['#bfb69f','#605e57','#d7b590','#ce9573','#c8bfb8','#917457'], sand: ['#d5ccb7','#6c6966','#d7b48f','#cd9472','#c8bfb8','#917457'],
  water: ['#93a19c','#3f4c58','#d6aa86','#c98c6b','#c8bfb8','#917457'], waterLight: ['#d5d6c8','#9fa8ad','#d7ba95','#d6ad88','#ded8d3','#b69975'], waterDeep: ['#637b8c','#252c3c','#cd9270','#be7d5f','#9b8e88','#553c2b'],
  foliage: ['#6b8251','#304429','#c78a6a','#bb795b','#c8bfb8','#917457'], foliageLight: ['#92a262','#465531','#d6a581','#c68868','#c8bfb8','#917457'], foliageDark: ['#474f40','#202721','#af6b50','#a66149','#9b8e88','#553c2b'],
  trunk: ['#6c592f','#372c14','#c08061','#b67256','#c8bfb8','#917457'], stem: ['#577347','#253c23','#c48565','#b97759','#c8bfb8','#917457'], petal: ['#deb6bf','#745c6c','#d6ad88','#ca8e6d','#ded8d3','#b69975'],
  petalAlt: ['#e1a47e','#785242','#d09875','#c08061','#d7cfca','#ad8f6d'], pollen: ['#dd9b3e','#774d14','#b77457','#ad684f','#c8bfb8','#917457'], fruit: ['#b65a13','#652700','#c38364','#b87558','#ded8d3','#b69975'],
  mushroom: ['#a44332','#5b1815','#c78a6a','#bb795b','#ded8d3','#b69975'], wall: ['#d6d0af','#6c6c60','#d7b28d','#cd9371','#c8bfb8','#917457'], wallShade: ['#b0a474','#59543c','#c78a6a','#bb795b','#9b8e88','#553c2b'],
  roof: ['#a54713','#5c1b00','#c48565','#b97759','#c1b7b0','#886b50'], door: ['#6c592f','#372c14','#ba775a','#af6b51','#9b8e88','#553c2b'], window: ['#40301c','#20160b','#a9644b','#a05940','#4b392c','#1b0e07'],
  windowLit: ['#f0bd54','#f0bd54','#d6b08b','#d7ba95','#ded8d3','#b69975'], stone: ['#c4be99','#636253','#d6a782','#c78968','#b1a59d','#634a36'], brick: ['#b2633a','#612d19','#c88c6b','#bc7a5c','#c1b7b0','#886b50'],
  wood: ['#7c6239','#40301a','#c78a6a','#bb795b','#c8bfb8','#917457'], metal: ['#71421a','#3c1e07','#bc7b5d','#b26e53','#d7cfca','#ad8f6d'], hull: ['#8d3816','#4e1404','#c38364','#b87558','#c8bfb8','#917457'],
  sail: ['#e8e1d6','#757478','#d7b590','#ce9573','#ded8d3','#b69975'], mast: ['#5a412b','#2e1e14','#bc7b5d','#b26e53','#c8bfb8','#917457'], skin: ['#d1ac80','#6d5743','#d6b08b','#cb916f','#ded8d3','#b69975'],
  skinShade: ['#796233','#3e3116','#bc7b5d','#b26e53','#9b8e88','#553c2b'], cheek: ['#d39a78','#714d3f','#d5a07c','#c38464','#ded8d3','#b69975'], lip: ['#b4644a','#622d24','#c08061','#b67256','#d7cfca','#ad8f6d'],
  eyeWhite: ['#d9d1bc','#6e6c68','#d7ba95','#d6ad88','#ded8d3','#b69975'], iris: ['#596b66','#273639','#bc7b5d','#b26e53','#c8bfb8','#917457'], pupil: ['#2a211a','#14100e','#994f36','#94492f','#4b392c','#1b0e07'],
  hair: ['#a87a35','#593c14','#c38364','#b87558','#c8bfb8','#917457'], cloth: ['#c47415','#6b3700','#d09875','#c08061','#d7cfca','#ad8f6d'], clothAlt: ['#89995e','#41502f','#c48565','#b97759','#c8bfb8','#917457'],
  fur: ['#955f3e','#502d1d','#c78a6a','#bb795b','#c8bfb8','#917457'], furShade: ['#56321f','#2d150c','#b26f53','#a9644b','#9b8e88','#553c2b'], fish: ['#9facc2','#4c5870','#d29b77','#c18162','#ded8d3','#b69975'],
  wing: ['#d2c8c7','#6a6770','#d5a07c','#c38464','#d7cfca','#ad8f6d'], heart: ['#a44332','#5b1815','#be7c5e','#b36f54','#ded8d3','#b69975'], wallpaper: ['#cec7a5','#68675a','#d7ba95','#d5a07c','#b1a59d','#634a36'],
  wallpaperAlt: ['#b0a474','#59543c','#d7b28d','#ce9573','#a89c94','#5a4230'], table: ['#c3bc98','#626152','#d6a782','#c78968','#c8bfb8','#917457'], tableEdge: ['#8a7a4a','#463e24','#c38364','#b87558','#9b8e88','#553c2b'],
  vase: ['#b49961','#5d4e30','#d09875','#c08061','#ded8d3','#b69975'], shadow: ['#56452a','#2b2113','#c08061','#b67256','#6b5951','#342217'], formA: ['#c47415','#6b3700','#d5a07c','#c38464','#ded8d3','#b69975'],
  formB: ['#89995e','#41502f','#cd9270','#be7d5f','#d7cfca','#ad8f6d'], formC: ['#9e646f','#552f3d','#c48565','#b97759','#c8bfb8','#917457'], formD: ['#5d6a8f','#2a3454','#be7c5e','#b36f54','#c1b7b0','#886b50'],
  formE: ['#dd9b3e','#774d14','#d6a782','#c78968','#ded8d3','#b69975'], formF: ['#ae9e9b','#585057','#d09875','#c08061','#c8bfb8','#917457'], contour: ['#40301c','#1d1613','#994f36','#94492f','#4b392c','#1b0e07'],
  paper: ['#d6ceb8','#6c6b66','#d7ba95','#d7ba95','#b1a59d','#634a36'],
}
```

- Fresco day hexes were measured on the scans, except `skyHigh`, `star`, `groundFar`, `water`, `waterLight`, `sail`, `cheek`, `lip`, `pupil`, `hair`, `formD`, which are [J]. Matching a measured colour to a role such as "door" is my choice.
- Fresco night [J]: `L*0.60 + 0.015`, `a*0.78`, `b*0.78 - 0.020*L`; lights keep their day colour. Anchors: his blue cape, `#3c4567`, `#2c3151`, `#1f1f3b` [M].
- Chalk is a one-colour ramp from paper to full pressure [M]: `#d7ba95` 0, `#d5a07c` 0.2, `#c48565` 0.4, `#b77457` 0.6, `#a7624a` 0.8, `#94492f` 1. The density any colour asks for is `d = clamp((0.805 - L) / 0.31, 0., 1.)`. The hexes above are what hatch and paper average to: draw them as hatching (4.3), never as a flat tint.
- Marble roles name a **finish**. Read it back from day L: over 0.85 polished, 0.78-0.85 claw marks left on, 0.68-0.73 rough, under 0.60 undercut. Rough stone looks darker [M]: smooth 0.74-0.80, clawed 0.70, rough 0.59-0.62.

## 3. Colour mapping: crayons, and the cangiante table
| crayon | light | middle (base) | shade | hue, light to shade | where I measured it, and why |
|---|---|---|---|---|---|
| red | #d59887 | #a44332 | #4b150f | 36, 32, 30 | pink dress, Doni panel [M] |
| orange | #f0bd54 | #b65a13 | #672816 | 83, 51, 37 | mantle, Delphic [M]: his strongest colour |
| yellow | #f4ca66 | #dd9b3e | #a55315 | 87, 72, 52 | gown, Libyan [M]; deepest folds `#77310f`. The shade is orange, never olive |
| green | #f1e4a3 | #89995e | #4c5e37 | 98, 121, 129 | bodice, Delphic [M]: lit with straw yellow |
| blue | #7f8ead | #3c4567 | #1f1f3b | 265, 272, 282 | cape, Delphic [M]. A blue crayon starts lighter, at `#5d6a8f` [J] |
| purple | #deb6bf | #8d525e | #5b292e | 3, 7, 15 | God's robe [M]: morellone leans to wine red |
| pink | #deb6bf | #ba868f | #8d525e | 3, 7, 7 | lighter half of the same robe [M] |
| brown | #af9b77 | #7c5c34 | #4e3520 | 82, 71, 60 | earth in the Adam scene [M], middle [J] |
| black | #85765e | #40301c | #28180c | 79, 72, 57 | cornice shadow [M middle, J ends]: he darkens with brown |
| white | #ece6b4 | #d6d0af | #b0a474 | 102, 99, 96 | stone of the throne [M]: the shade gains yellow |
| grey | #c5cfe1 | #74848b | #42514b | 262, 226, 169 | scarf, Delphic [M]: blue light, green shade |
| (salmon) | #e1a47e | #b2633a | #863f24 | 53, 47, 41 | gown lining, Libyan [M] |
| (deep green) | #c0b76e | #6b824f | #405532 | 102, 128, 134 | skirt, Delphic [M] |
| ("lilac") | #d2c8c7 | #a08d88 | #715652 | 24, 35, 28 | dress, Libyan [M]: a warm grey that looks lilac beside yellow. God's tunic plays the same trick in beige, `#a68b7b` |

**Two laws behind the table** [M, fitted; 7.2 has the code]. In yellow and orange cloth **hue in degrees = 100 x L**: 17 samples from three cloths, h 37 to 87, 3.5 degrees rms, 7 at worst.
In every other cloth the red-green part halves toward the light while yellow holds; toward the shade yellow drops by a third while red-green holds.

```ts
// tint(): OKLCH hue in degrees -> pigment [J, from the measured middles]
const STOPS = [[0,'#ba868f'],[25,'#a44332'],[45,'#b2633a'],[62,'#c8741f'],[80,'#d8942f'],[105,'#e0a63f'],[122,'#a3a55c'],[142,'#6b824f'],[175,'#5f7f6a'],[225,'#74848b'],[264,'#5d6a8f'],[295,'#76607f'],[328,'#8d525e'],[360,'#ba868f']]
// C < 0.03: L > 0.85 '#d6d0af', L < 0.30 '#40301c', else '#74848b'.  h 35-90 and L < 0.60 is brown: '#7c5c34'
// a, b = mix(crayon, pigment, 0.70);  L = pigment + 0.45 * (crayon - pigment);  cap C at 0.14 for h 345-115, at 0.085 elsewhere
```

- Tried on 16 common crayon colours, all stay recognisable: `#e03131` becomes `#b54c3d`, `#ffd43b` `#edb446`, `#2f9e44` `#648a58`, `#1971c2` `#53729d`, `#7048e8` `#6f6299`.
- **Chalk** `tint`: ramp at `d`. **Marble** `tint`: L = 0.66 + 0.24 x crayon L, C 0.012, h 60, so a dark crayon gives rougher stone, never coloured stone [J].
- Uncoloured (black line only): sky `skyLow` to `skyHigh`; ground `ground`; house `wall` and `roof`; tree `foliage`; water `water`; face `skin`; sun and moon as roles; flower `petal` with `pollen`; closed shapes `formA`, then B to F in turn.
- `contour(c, night)`: contour role mixed with 18% of `c` in fresco, plain role in chalk and marble.

## 4. Brushwork in numbers
### 4.1 Measured
| surface (material) | width | spacing | length | direction | rms L | tag |
|---|---|---|---|---|---|---|
| sky plaster (0, 1) | streaks 1.2-1.5, broad 3-6 | irregular | 60-120 | level, within 12 deg | 0.020-0.025 | [M], length [J] |
| far hill (8), slope (5, 6) | 3-6 | irregular | 40-80 | along the slope, 7-10 deg | 0.03-0.036 | [M], length [J] |
| flesh (11) | 2-2.5 | no regular spacing | 18-30 | across the limb; on a thigh 49 deg, rising right | 0.023-0.035 | [M], length [J] |
| cloth (12) | 1-2; pale streaks on ridges 3-7 | irregular | 30-70 | down the fold, within 12 deg | 0.05-0.07 | [M], widths by eye |
| chalk, half-tone | 1.6-2.1 | 7.5-9.5 | 41-70 | 21-30 deg rising right, or across the limb | - | [M] |
| chalk, shade | 2.8-3.7 | 5.0-7.3 | 41-70; 20-40 on small forms | same | - | [M] |

Near figures have narrow, blended, sharp strokes; far scenes a weave of broad ones [S1]. Let `f.detail` drive width: 5 units at 0, 1.6 at 1.

### 4.2 Fresco layers [J, widths from 4.1]: 33 000 strokes, 4.7x overdraw
| step | cols x rows | size | alpha | height | footprint | notes |
|---|---|---|---|---|---|---|
| `kit.ground` | - | - | - | - | - | tone `#d6ceb8`, keep 0.82, dark 0: thin colour over white lime |
| 0 lay-in | 64 x 51 | 58, 9 | 0.80 | 0.06 | wash | lod 2, clip 1. In sky, one stroke in six blue-grey `#aab4ba` |
| 1 modelling | 150 x 120 | 32, 3 | 0.55 | 0.10 | sable | lod 1; cloth 48 x 2; skin 22 x 2.3; L jitter +-0.03, hue +-4 deg |
| 2 fine hatch | 120 x 96 | 20, 1.5 | 0.60 | 0.08 | sable | where `detail` > 0.35, or skin and cloth at `l` < -0.15; 0.05 L darker |

One colour per stroke (`lab2 = lab`), gloss 0. Fresco soaks in: no bristle ridges, no impasto. White plaster shows as flecks in 3-6% of cloth and rock.

### 4.3 Red chalk layers: 22 000 strokes
Tone wanted: `t = clamp(d - 1.8 * tone(l), 0., 1.)`, `d` from 2.2, `tone` from 7.1. Highlights stay bare paper.

| pass | cols x rows | line length, width | where | alpha | footprint |
|---|---|---|---|---|---|
| ground | - | - | paper `#d7ba95`, keep 0, dark 0 | - | - |
| 0 rubbed tone | 44 x 35 | 46, 16 | t > 0.15 | 0.16 t | stump |
| 1 hatch | 76 x 48 | 55, 1.9 to 3.4 with t | t > 0.12 | 0.45 + 0.45 t | hatch |
| 2 second hatch, between the first | 76 x 48 | 50, 3 | t > 0.45 | 0.8 | hatch |
| 3 cross-hatch, turned 60-75 deg | 76 x 48 | 30, 2.4 | t > 0.75 only | 0.6 | hatch |
| 4 small forms | 110 x 88 | 26, 1.8 | `detail` > 0.5 and t > 0.2 | 0.7 | hatch |

- Each stroke starts pressed at the shaded outline and fades to nothing toward the light; some hook back at the end [M]. It bows by 6-8% of its length [M, by eye].
- Chalk covers half of the half-tone and 65-80% of the darks [M]. White chalk: 1 to 3 touches a figure, `#eadcc6`, 14 x 4, alpha 0.55, on the highest light [use S8, size J].

### 4.4 Marble layers: 9 000 strokes [J]
Ground `#b1a59d`, keep 0.9. Pass 0, claw-chisel passes: 56 x 45, size 46 x 16, alpha 0.5, height 0.5-0.9, on every finish under L 0.85, footprint claw (5 grooves about 3 units apart; a guess, the scans are too soft to measure it). Pass 1, point-chisel pits: 90 x 72, size 20 x 3.5, on rough finish and ground, footprint point. The Taddei Tondo was cut with point and claw only, no drill, no polish [S6].

### 4.5 Footprints for `kit.brushes('michelangelo', FEET, 7)`
```glsl
/* 0 wash  1 sable  2, 3 hatch  4 stump  5 claw  6 point.   u runs along the stroke, v across it, -1..1 */
float line(float d, float w){ return clamp((w - abs(d)) / (0.45 * w + 0.04), 0.0, 1.0); }
vec4 brush(vec2 uv, int k){
  uint s = uint(k) * 31u + 5u; float u = uv.x, v = uv.y * 2.0 - 1.0, a, h = 0.3, ends = smoothstep(0.0, 0.05, u) * (1.0 - smoothstep(0.80, 1.0, u));
  if (k == 0) a = ends * (1.0 - smoothstep(0.70, 1.0, abs(v))) * (0.70 + 0.30 * vnoise(vec2(u * 2.0, uv.y * 11.0), s));
  else if (k == 1) a = line(v, pow(sin(3.1416 * clamp(u, 0.002, 0.998)), 0.55)) * (0.80 + 0.20 * vnoise(vec2(u * 9.0, uv.y * 5.0), s));
  else if (k < 4) { float bow = (k == 2 ? 1.0 : -1.0) * (0.5 - 4.0 * (u - 0.5) * (u - 0.5)); a = line(v - bow, 0.42 * mix(1.0, 0.6, u)) * smoothstep(0.0, 0.02, u) * (1.0 - smoothstep(0.45, 1.0, u)); a *= smoothstep(0.20, 0.60, vnoise(vec2(u * 60.0, uv.y * 9.0), s) + 0.4 * (1.0 - u)); }
  else if (k == 4) a = exp(-2.5 * (v * v + pow(2.0 * u - 1.0, 4.0))) * (1.0 - smoothstep(0.8, 1.0, abs(v)));
  else if (k == 5) { float g = abs(fract(uv.y * 5.0) - 0.5) * 2.0; a = ends * (1.0 - smoothstep(0.92, 1.0, abs(v))); h = 1.0 - smoothstep(0.35, 1.0, 1.0 - g); }
  else { a = line(v, 1.0 - 0.9 * u) * smoothstep(0.0, 0.05, u); h = 0.0; }
  return vec4(a, h, 0.5, 1.0);
}
```

For `hatch` (layers 2 and 3 bow opposite ways; choose by part) set `s.wid` to 3 times the line you want: the line fills 0.42 of the ribbon, with soft edges.

## 5. Direction
```glsl
vec2 aim(float a){ return vec2(cos(a), sin(a)); }              // y is down: a negative angle rises to the right
vec2 ambient(vec2 p, int mat){
  float w = vnoise(p * 0.012, 3u) - 0.5;                       // slow drift, +-0.5
  if (mat <= 3) return aim(0.42 * w);                          // sky, cloud, light: level, +-12 deg
  if (mat == 4) return aim(0.10 * sin(p.y * 0.05 + uSeed));    // water: level
  if (mat == 5 || mat == 6) return aim(0.14 + 0.24 * w);       // bare earth falls gently to the right
  if (mat == 7) return aim(-1.1 + 1.6 * w);                    // leaves: up and out
  if (mat == 8 || mat == 9) return aim(-1.571 + 0.06 * w);     // stone, wall: plumb
  if (mat == 12) return aim(1.45 + 0.4 * w);                   // cloth hangs
  return aim(-0.86 + 0.30 * w);                                // flesh and the rest: 49 deg, rising right.  Chalk mode: aim(-0.44 + 0.14 * w) for all
}
```

**Across the form, on rails.** Regular spacing is what reads as hatching, and a jittered grid destroys it. So snap each stroke to a rail, for every chalk pass and for fresco pass 2.
First, in `compose()`, give each solid fill `flow: { mode: 'angle', at: [radians], force: 1 }`: across its long axis if it is over 1.8 times longer than wide, otherwise -0.44 (25 degrees, rising right). Then, once `s.len` is set:

```glsl
float a = floor((atan(f.dir.y, f.dir.x) + 0.44) / 0.35 + 0.5) * 0.35 - 0.44 + (uPass == 3 ? 1.15 : 0.0);   // steps of 20 deg; pass 3 crosses
vec2 T = vec2(cos(a), sin(a)); if (dot(T, f.n.xy) > 0.0) { T = -T; a += 3.1416; }                   // run inward from the shaded outline
vec2 N = vec2(-T.y, T.x); s.p += 0.5 * s.len * T;                                                   // the pressed end starts at f.p
float gap = 6.2, v = dot(s.p, N) + (uPass == 2 ? 0.5 * gap : 0.0); s.p += N * (floor(v / gap + 0.5) * gap - v + 0.7 * (r0.x - 0.5));
s.turn = a - atan(f.dir.y, f.dir.x) + (r1.w < 0.3 ? 3.1416 : 0.0); s.follow = 0.0;                   // kit.ts reverses strokes with r1.w < 0.3: undo that
```

- Chalk rises to the right at 21-30 degrees, the slope of a right-handed draughtsman [M]; Leonardo's falls the other way.
- **Cloth**: strokes run along the fold, top to hem, fanning from the point that carries the weight (shoulder, knee, hook) [M]. **Mouldings**: along the moulding. **Behind a figure**: strokes ignore it; no halo, no swirl.

## 6. Edges and line
- **Fresco**: thin brown contour that swells on the shaded side. Lit side 0.6 unit wide, `#bcaa88`, 0.12 L darker than flesh, with a pale halo 2 units wide outside it (+0.04 L). Shaded side 1.7-3 units, L 0.41-0.58 [M]. At doodle size draw 1.0 lit to 3.2 shaded [J].
- Set `line.press` in `compose()`: `mix(0.3, 1, smoothstep(-0.3, 0.8, dot(outward, [0.6, 0.8])))`; width 3.2, `piece` 90, `overlap` 0.25, `taper` 0.5, `wobble` 0.4, footprint sable.
- **Lost and found**: where shaded flesh meets plaster the jump itself is the edge (L 0.46 against 0.92 [M]). Cloth has no drawn outline: each fold has one hard side (0.27-0.30 L within 1-4 units) and one soft side (0.20 L over 8-10 units) [M].
- **Chalk**: contour 3.8-4.1 units wide on the shaded side, 5.5-6.2 at its heaviest, 1.5-2.5 on the lit side [M]. Lay it twice: a searching line (1.4 wide, alpha 0.35, 2-3 units off), then the firm one (`taper` 0.6). Leave gaps where the light hits.
- **Marble**: the outline is a cut: groove `#4b392c`, 1.6-3 units, with a light lip (+0.08 L, 1 unit) on its lower right side [J].

## 7. Light and form
Light comes from the upper left (`uKey` default). On a limb lying across it the terminator (`l` = -0.66) falls at 87% of the width [computed].

```glsl
/* 7.1 tone: add to L */
float tone(float l){ return l > 0.0 ? 0.20 * l : -0.30 * pow(-l, 1.25); }
/* 7.2 cloth, roofs, petals, hulls: c is the middle colour from role() or tint() */
vec3 cangiante(vec3 c, float l){
  float C = length(c.yz), fire = smoothstep(0.08, 0.12, c.z) * smoothstep(-0.03, 0.02, c.y);         // 1 for yellow and orange
  vec3 hi = vec3(min(0.30 + 0.85 * c.x, 0.91), c.y * 0.5, c.z * (c.z > 0.0 ? 1.03 : 0.9)), lo = vec3(0.71 * c.x, c.y * 0.9 + 0.007, c.z * 0.64 + 0.004);
  hi.yz = mix(hi.yz, 0.95 * C * vec2(cos(1.745 * hi.x), sin(1.745 * hi.x)), fire);                   // hue in degrees = 100 L
  lo.yz = mix(lo.yz, 0.78 * C * vec2(cos(1.745 * lo.x), sin(1.745 * lo.x)), fire);
  return l > 0.0 ? mix(c, hi, 1.0 - pow(1.0 - min(l / 0.34, 1.0), 1.6)) : mix(c, lo, smoothstep(0.0, 0.95, -l));
}
/* 7.3 flesh runs the other way: pinker light, olive half-tone, red-brown at the very edge */
vec3 flesh(vec3 c, float l){
  c.x += tone(l); if (l > 0.0) { c.yz += vec2(0.035, -0.035) * l; return c; }
  c.yz += vec2(-0.016, 0.008) * smoothstep(0.0, 0.75, -l) + vec2(0.030, -0.028) * smoothstep(0.75, 1.15, -l); return c;
}
/* 7.4 stone, wall, bone, white: the shade gains yellow */
vec3 stone(vec3 c, float l){ c.x += 0.85 * tone(l); c.yz += vec2(0.004, 0.022) * smoothstep(0.0, 0.6, -l); return c; }
/* 7.5 a flat fill has l = 0 and shows no cangiante: use folds() as its l. ax = fold direction; one hard side, one soft; folds swell and die */
float folds(vec2 q, vec2 ax){
  vec2 t = vec2(dot(q, vec2(ax.y, -ax.x)), dot(q, ax)); float x = t.x / 50.0 + 0.9 * vnoise(t * vec2(0.012, 0.006), 11u);
  return 0.26 - (0.35 + vnoise(vec2(floor(x) * 1.7, t.y * 0.011), 12u)) * pow(fract(x), 1.3);
}
```

- **Checks.** All four GLSL blocks in this file compile, and I looked at balls, limbs, cloth and hatching drawn with them. `tone` follows two measured forearms within about 0.05 L, apart from muscle dents and the lit rim. `cangiante` misses the measured lights and shades by 0.014 and 0.011 on the a-b plane, against 0.027 and 0.021 for plain lightening and darkening (scored on the 13 cloths it was fitted to).
- **Limb section** [M], lit edge to shaded edge, L: 0.84, 0.85, 0.82, 0.76, 0.72 (dent between muscles), 0.77, 0.75, 0.68, 0.57, 0.46. The light plateau covers 50-65% of the width, the turn into shade the last 35-45%.
- **Muscle.** One bulge per limb looks like a sausage. Add 2 or 3 smaller volumes along it, each dent 0.06-0.10 L deep and a quarter of the limb wide [M].
- **Core and reflected light** [M]. The core sits at 90-94% of the width. On torsos and stone a band of +0.05 L fills the last 4 units; in chalk +0.07-0.12 L over 5-9 units. Thin fresco limbs have none. To find the band: `idAt(f.p + 6.0 * normalize(f.n.xy)).g * 255.` differs from `f.part`.
- **Highlights** are broad and matt: flesh at most L 0.88, cloth 0.91, stone 0.92 [M]. No specular dot. **Distance**: far hills average L 0.62, C 0.03, h 237 [M], made of level blue streaks `#5d7da3` over plaster grey `#9aa9b0` [J, by eye]; nothing blurs. **Cast shadow** [J]: one soft patch of `shadow` under a body, 12-24 units deep, alpha 0.45. None on the sky.
- **Marble**: `d = dot(N, normalize(vec3(-0.55, -0.70, 0.62)))`, light 35 degrees above the wall. `L = 0.36 + 0.57 * pow(max(d, 0.), 0.8)`: 0.93 facing it, 0.72 flat, 0.36 in undercuts (ends measured). Chroma 0.010 in light to 0.034 in the dark, h 57: undercuts are warm brown [M]. Relief height `35 * f.h` units; for cast shadows march 10 steps of 5 units toward the light, darken 0.22 L with a 4-unit soft edge [J].

## 8. Surface
It never depends on the drawing: bake it once into a texture (`WeakMap` keyed by `ctx.g`) and read it in `kit.finish`. It lies **over everything**: cracks run straight through figures [M]. Light it with `rake(g, 0.35, 1.0).x` at 30% strength and no specular [J].

| fresco surface | value | tag |
|---|---|---|
| plaster tone | patches 60-160 units across, L +-0.03, h 89-95 | range [M], size [J] |
| grain | 1.2-2.5 units, L +-0.012; sand pits 0.8 unit, -0.04 L, 1 per 300 square units | [J] |
| long cracks | 5-7 per board, near-vertical, lean 5-20 deg, wander every 8-17 units; groove 1.7-2.0 wide (second rank 0.85), swelling to 3; they fork and enclose small islands | [M], count by eye |
| crack colour | plaster 0.12-0.18 L darker, same hue: `#b2ab8c`, `#a49d86`; on one side a light lip 0.6-0.9 wide, +0.02-0.05 L | [M] |
| craquelure | fine net on stone and cloth: lines 0.9 wide, 0.06-0.10 L deep, one every 6-13 units; cells 15-35 on flesh; over 30-50% of the board, fading out | [M], cover [J] |
| giornata seam, edge of a day's plaster | 1 per board, near-vertical or along a big contour, 4-10 units wide, ridge and valley +-0.03 L, tone step 0.05-0.07 L across it | [M] |
| repairs, salt | 1-2 pinkish fills 10-30 units, `#cfb9a6`; 1-3 white veils 60-140 units, +0.04 L, C x0.7 | seen [M], salt [S1, S3], size [J] |

- Under about 640 px drop craquelure and grain with `fine(0.9)`; keep long cracks at 1 px and 60% depth.
- **Chalk paper**: fibre 0.9-1.4 units, L +-0.015; chalk skips the hollows (alpha x 0.6-1.0 from the same noise); 3-6 foxing spots 3-8 units `#d4ac7e`; edges 25 units wide `#cfb492` [colours M, sizes J]. No relief. **Marble**: 2-3 faint veins 1.5-4 units, -0.03 L, h 250; crystals 0.8 unit on polish only [J]. No cracks.

## 9. Subject recipes
### 9.1 What he adds that a doodle lacks (as `fills` behind the visitor's shapes, which overlap it)
| addition | when | size in units | colour |
|---|---|---|---|
| Painted stone frame | fresco, every mood | from the edge inward: 12 flat, 1.2 line, 5 round, 1.2 line, 8 hollow, 1.2 line, 5 flat, then 4.5 of cast shadow along top and left; 38 in all [J, from the measured cornice] | flat `stone`, light `#ece6b4`, lines `#6c592f`, shadow `#56452a` |
| Throne | face, figure | width = figure width / 0.47; each pier 22% of that; cornice 13.5% high, 3% overhang; panel below 32% x 11.5% [M] | `wall`, `wallShade`, panel `#bcadac` |
| Cornice | throne, house, table | on a 1000-unit run: 9-10 dark lines 2-4 wide between light bands of 4-17, and two deep shadows of 12-15 [M]; scale it all | light L 0.68-0.83, lines 0.28-0.50 [M] |
| Shell niche | behind a head | half-circle, radius 1.2 x head width, 9 ribs [J] | `wallShade` to `window` |
| Hanging cloth | portrait, still, lone object | 3-5 folds, 40-60 apart, one hard and one soft side each; lining turned back at the hem 8-20 wide | `cloth`, lining `clothAlt` |
| Bare slope, rock, one plant | landscape | slope rises 8-12 deg; behind it a blue-grey band 12-50 deep [M]; 1-2 split rocks 60-120 wide; plant 40-70 tall | `ground`, `hillFar`, `mountain`, `foliage` |

### 9.2 Things
| thing | what he would paint there, and how |
|---|---|
| Empty canvas | Plaster, stone frame, one long crack, the seam. Nothing else |
| Sky, day | Bare plaster: `skyHigh` above, `skyLow` from mid-height down, 0.08 L apart. Level streaks. No blue |
| Sky, night | Slate `#343b57` above, `#77798a` at the horizon, same level strokes, plaster showing in 5% flecks |
| Sun | Flat ochre disc at the visitor's size: `sun`, 2-3 rings inside it 0.18 r apart (+-0.04 L), rim `#b76339` lower right, one ring of `sunGlow` to 1.15 r [M]. He paints no rays; if the visitor drew them, make each a thin ochre wedge |
| Moon, stars | Moon: flat pale disc, far half `moonGlow`, no halo [M]. Stars: flat gilt points, six or eight arms, 10-16 units, dark hairline lower right [J] |
| Clouds | Heavy, like rolled cloth: bulge 0.7, 3-5 lobes, hard lower edge, `cloud` to `cloudShade` (greyish violet) |
| Hills, mountains | Hills: one or two long smooth slopes, `hill` in front; the blue-grey `hillFar` band follows its edge. Mountains: `mountain`, bulge 0.35, 3-5 flat facets, lit left edge +0.08 L, the base fading to plaster |
| Trees | One is enough: he painted a single leafy foreground tree on the ceiling [S5]. Trunk 12-16% as wide as tall, twisting like a limb, 2-3 boughs. The crown keeps the visitor's outline, filled with 30-60 separate leaves of 12-20 units |
| Grass, field | Bare `ground`, 4-7 tufts of 5-8 blades, 20-35 units. `grass` only where the visitor coloured it |
| Water | Pale grey-green sheet, level strokes, 3-6 long lines of `waterLight` 1.5 wide; no waves, no mirror image |
| House | A block of cut stone: courses 22-28 high, joints 0.8 wide (-0.10 L); cornice 10-14 deep under the eaves; door a dark opening in a 6-unit stone surround; windows small and deep; `roof` through 7.2 with 7.5; far side `wallShade` |
| Boat | Thick timber hull, bulge 0.6, 4-5 planks, gunwale 5-7 units; the sail is hanging cloth with 3 folds |
| Flower | Petals are small folded cloths: bulge 0.6, through 7.2; stem 5-7 units thick, two leaves |
| Vase of flowers | A marble or bronze urn: bulge 1, 7-9 flutes, foot and rim mouldings, lights hatched in gold `#b49961` every 2-3 units; on a stone ledge with a cornice, cloth falling over one corner |
| Face | Head as a solid: the side away from the light in shade over 35-45% of its width. Brow band 4-6 units, straight nose with one lit ridge, full lips (upper dark, lower lit), strong chin. Eye: two lids, the upper thicker, then about three short dark strokes; the Judge's eye is no more than that [S2]. Hair in S-shaped locks 4-6 wide, 40-70 long. Throne or niche behind |
| Standing figure | Build a body on the stick: about 7.5 heads tall. In heads: shoulders 2.2 wide, waist 1.5, trunk 2.2 long; upper arm 1.3 long x 0.57 thick, forearm 1.4 x 0.45, thigh 1.75 x 0.9, shin 1.9 x 0.6 [M by eye, v_figure]. Weight on one leg: hips tilt 6-10 deg, shoulders the other way, head turned. One cloth over shoulder and hip. It may overlap the stone frame |
| Animal, unknown shape | Animal: bulge 0.9, 2-4 muscle volumes, `fur`. Unknown: a body of cloth, `formA` through 7.2, 3 folds along its long axis, shadow patch below |
| Loose line | A brush contour that swells with direction (section 6). Add 20-30 units of short hatching along its lower right side: the line becomes an edge |

## 10. Three modes
| | `fresco` (default) | `chalk` | `marble` |
|---|---|---|---|
| name / note | Fresco / Solid bodies and turning colour on cracked plaster | Red chalk / A study sheet with curved hatching | Marble / A carved relief under raking light |
| model | Sistine ceiling after cleaning, 1508-12 | study for the Libyan Sibyl, about 1510-11 | Taddei Tondo, about 1504-05 |
| ground; L 5th-95th percentile [M] | `#d6ceb8`; 0.33-0.91 | `#d7ba95`; 0.49-0.81 | `#b1a59d`; 0.36-0.93 |
| chroma, median / top [M] | 0.04 / 0.14 | 0.08 / 0.11 | 0.014 / 0.034 |
| a crayon's colour becomes; tone is made by | a pigment; change of colour | darkness; density of hatching | roughness; light on height |
| strokes; contour | 33 000, 1.5-9 wide; brown, 1.0-3.2 | 22 000, 1.8-3.4 wide; red, 1.5-6 | 9 000, 3.5-16 wide; cut groove, 1.6-3 |
| surface | cracks, seam, salt | paper fibre, foxing | chisel marks, veins |
| round the subject | stone frame, throne, slope | bare paper; no sky or ground tone by day | raw rim 24-40, pitted ground |
| night | role table | same paper; sky hatched at 0.30-0.55 | candle: h 72-76, C 0.06, L x0.8 |
| `alive` | no | no | optional: swing the light 10 deg over 16 s |

Pen is not a mode; use it for `ink` lines on the chalk sheet. The brown ink there is `#785a3e` at its darkest, thinning to `#8d6d4d` [M]; draw it 1.2-2 units wide [J].

## 11. What gives a fake away
1. **Black or grey shadows.** His deepest common dark is brown: L 0.29-0.35, h 54-61 [M].
2. **Colour turned up everywhere.** Median chroma is 0.04. Orange cloth is loud because all round it is quiet; the "lilac" dress is really a warm grey.
3. **Blue sky and green scenery.** His ground is plaster and his land is bare.
4. **Tubes and balloons.** One smooth gradient per limb with a shiny dot. Use broad light, two or three muscles, a dark edge.
5. **Texture stuck on top.** Black cracks of even width, canvas weave, cracks that stop at the figure. Real ones are pale and pass through.
6. Smaller tells: hatching at random angles or crossed everywhere (crossing belongs in the darkest tenth); one outline of even width; folds soft on both sides; marble that is pure white, grey in shade, or polished all over; a small subject lost in scenery.

## 12. Facts for the public page
1. The ceiling is true fresco: colour laid on wet plaster of lime and volcanic ash. Its restorers studied over 400 paint cross-sections. [S1](https://conservation-science.unibo.it/article/view/7166)
2. He built volume by setting colours against each other, not with black shadows. [S1](https://conservation-science.unibo.it/article/view/7166)
3. Vasari says he finished the second half in twenty months, without even a helper to grind his colours. [S3](https://www.gutenberg.org/ebooks/32362)
4. He carved at night in a thick paper cap with a lighted candle on top. Vasari sent him tallow candles for it. [S3](https://www.gutenberg.org/ebooks/32362)
5. Vasari compares his carving to a figure raised slowly out of water: the nearest parts appear first. [S3](https://www.gutenberg.org/ebooks/32362)
6. The Taddei Tondo was cut with point and claw chisels alone and left at three stages of finish. [S6](https://en.wikipedia.org/wiki/Taddei_Tondo)
7. His red chalk studies for the Libyan Sibyl fill a sheet of 28.9 x 21.4 cm, about the size of A4. [S8](https://www.metmuseum.org/art/collection/search/337497)
8. On a sheet in Cleveland he ran out of room and drew the figure's foot on the back. [S9](https://clevelandart.org/art/1940.465)
9. He called himself a sculptor. Letters from 1497 on are signed "Michelagniolo, Sculptor, in Rome", many of them from 1508 to 1512, while he painted the Sistine ceiling. His own note of 10 May 1508, about the first money for that work, also says "sculptor". On 27 January 1509 he wrote to his father that painting was not his profession. Not every letter is signed so. [S4](https://archive.org/details/michelangeloreco1913mich)
- Quotation, letter to Benedetto Varchi, tr. Carden, pp. 250-251: "painting should be considered excellent in proportion as it approaches the effect of relief". [S4](https://archive.org/details/michelangeloreco1913mich)
- **Unverified, do not publish**: about 578 day-sections in the vault; Adam painted in four days; more incised and fewer pounced outlines in the second half; an earlier ceiling of gold stars on blue.

## 13. Reference files (outside the project)
- Whole look, plaster sky, bare slope: `adam_crop.jpg`, `v_adam.jpg`. Body proportions, blue hill band, cracks through limbs: `v_figure.jpg`.
- Cracks, seam, pinkish fills: `v_adam_sky.jpg`. Lit contour, pale halo: `v_adam_torso.jpg`. Contour swelling in shade: `v_adam_hands.jpg`. Hair, half-shaded face: `v_adam_face.jpg`, `z1.jpg`.
- Cangiante, throne, cornice, bronze: `delphic.jpg`, `libyan.jpg`, `v_A.jpg`. Folds with one hard side, streaks, craquelure on cloth: `v_cloth.jpg`, `z3.jpg`; craquelure on skin `z2.jpg`, on stone `z5.jpg`.
- Sun and moon discs, violet robe, plant: `sunmoon.jpg`. Before the cleaning of 1980-1994, dull grey-brown, not the target: `yorck018.jpg`. Panel colours, tufts: `doni_gap.jpg`.
- Chalk: whole sheet `met/DP826907.jpg`; open, tapered, hooked hatching `v_h1.jpg`, `chalk_profile_macro.jpg`; contour, reflected band, cross-hatching `v_h2.jpg`; hatching across a limb `v_calf2.jpg`.
- Marble: three finishes `taddei.jpg`; clawed `z4.jpg`; pitted ground `z6.jpg`; polished `pieta.jpg`. My own render, not his work: `v_formulas.png` shows what 7.2-7.5, the rails and the footprints should look like.

## 14. Sources
- S1 G. Colalucci (chief restorer), 2016, *Conservation Science in Cultural Heritage*: https://conservation-science.unibo.it/article/view/7166
- S2 G. Colalucci, "Michelangelo and I": https://conservation-science.unibo.it/article/download/9233/9069
- S3 G. Vasari, *Lives*, vol. 9, tr. de Vere: https://www.gutenberg.org/ebooks/32362
- S4 R. W. Carden, *Michelangelo: a Record of His Life* (letters), 1913: https://archive.org/details/michelangeloreco1913mich
- S5 C. Holroyd, *Michael Angelo Buonarroti*, with Condivi's Life: https://www.gutenberg.org/ebooks/19332
- S6 Taddei Tondo, citing Larson 1991: https://en.wikipedia.org/wiki/Taddei_Tondo. S7 The Prisoners, tooth-chisel tracks left visible: https://www.accademia.org/?p=258
- S8 The Met 24.197.2: https://www.metmuseum.org/art/collection/search/337497 (read through the museum's API; the page itself refused me)
- S9 Cleveland Museum of Art 1940.465: https://clevelandart.org/art/1940.465 (read through its open API)
- Scans: Wikimedia Commons, The Met and Cleveland open access; addresses in `list1.txt`, `list2.txt` beside the images.
