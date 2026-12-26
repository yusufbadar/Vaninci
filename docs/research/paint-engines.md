# Paint engines: what others do that ours does not

Looked at source: Fluid Paint (`dli/paint`), `libmypaint`, `p5.brush`, `spectral.js`, `klecks`, `separable-sss`,
and the Mixbox licence. Krita and the papers below I know from the literature; I did not read Krita's code.

**First, a warning.** Van Gogh today already measures 9 to 11 ms (median of 24) for a still repaint at 1280 x 1024 on
this A18 Pro, best frames 5.5 to 9.5, so the 8 ms limit has no room. Load average was 27 to 300 during the runs
and the same build varied by 3 ms, so read the costs as rough and re-measure on a quiet machine.

## Ranked

Cost is GPU per frame at 1280 x 1024. "est." was not measured.

| # | Take | What it does that we do not | For | Cost | Source and licence | Verdict |
|---|---|---|---|---|---|---|
| 1 | **Paint that piles, lit at two scales** | Our kit, Monet and Van Gogh shaders *replace* height with the top stroke's. Real impasto adds. A second, wider slope and a hollow-darkening term give strokes a body. | Van Gogh; Monet, Picasso untested | under 1 ms; lost in the noise (9.6 against 10.2 before) | Height accumulation as in IMPaSTo (Baxter et al., NPAR 2004, paper) and Fluid Paint (MIT). Own code. | **Take.** Clearest gain. |
| 2 | **Strokes that look at the canvas** | After the lay-in, place small strokes only where the painting still differs from what it should show. Ours are planned blind. | Van Gogh figures; Monet faces possibly | about +1.5 ms (11.5 against 10.2) | Hertzmann, "Painterly rendering with curved brush strokes of multiple sizes", SIGGRAPH 98 (paper). Own code. | **Take, after tuning.** Gives hands and hair; leaves some stray dots. |
| 3 | **Wet-on-wet pick-up** | A bristle carries colour from behind it on its path. Ours only goes see-through. | Van Gogh, Monet, Picasso's thick paint | about +1 ms (11.0 against 10.2) | Smudge in `libmypaint` (ISC); Krita colour smudge (GPL-3.0, idea only); Fluid Paint (MIT). Own code. | **Optional.** Softer and richer in the sky, visible only zoomed in. |
| 4 | Subtractive colour mixing | Blue over yellow goes green instead of grey. | Van Gogh, Monet | est. near 0 inside #3; 2 to 4 ms est. as a spectral blend of every fragment | `spectral.js` (MIT); weighted geometric mean in `libmypaint` (ISC). **Mixbox is CC BY-NC 4.0: never copy.** | Only inside #3 (I used a geometric mean). Our strokes are opaque, so little else mixes. Leonardo's glazes are already optical density. |
| 5 | Screen-space subsurface scattering | Light bleeds under a marble surface, redder than it enters. We fake it with one blurred normal. | Michelangelo marble | est. 1 to 2 ms, only when the marble is redrawn | Jimenez, Separable SSS. Its licence is BSD-style plus a required credit line, **not on our list**: write it from the 2015 paper. | Worth a prototype; marble still reads as plastic. Unproven. |
| 6 | Watercolour polygon bleed | Washes whose edges creep out in many faint deformed copies. | Leonardo, Picasso studies | est. under 1 ms | `p5.brush` (MIT), after Tyler Hobbs. | Small. Our washes already pool and rim. |
| 7 | Tonal art maps | Hatching that thickens smoothly with shade and follows form. | Michelangelo chalk | est. under 1 ms | Praun et al., SIGGRAPH 2001; Winkenbach and Salesin, SIGGRAPH 94 (papers). | Low. We draw real lines, which look better. |
| 8 | Sketchy and chemistry brushes | Lines that web between nearby points. | Picasso | CPU only | `klecks` (MIT) | Low. |
| 9 | Bristle and fluid simulation | Bristles bend, paint flows. | all | too dear for 40 000 strokes | Fluid Paint (MIT) | No. It needs a moving hand; ours appears at once. |
| 10 | Anisotropic Kuwahara | Turns a photo into flat daubs. | none | est. 3 to 6 ms | Kyprianidis et al. 2009 (paper) | No. It would smear away our bristle grain. |
| 11 | Line integral convolution | Combed streaks. | Van Gogh | none | paper | We have it (`comb()` in `vangogh/hand.ts`). |
| 12 | WebGPU compute painter | Sorting, feedback. | all | rewrite | | No visible gain; we already plan strokes on the GPU. |

## The three prototypes

They ran in a copy of the engine with switches, outside the project (`FX=pile|wet|fix|wetpilefix`; `lit` is the lighting of #1 without the piling). All three together: 13.0 ms against 10.2. Pictures, one directory up: `vg-crops.png` (before and each
of the three), `vg-crops-impasto.png`, whole paintings `vg-before.png` and `vg-after.png`. Timings: `bench.txt`.
Only Van Gogh was tried. At 900 px wide the change is modest, strongest in the sun and stars; on a retina screen or
zoomed in it is plain.

**1. Piled paint.** `styles/vangogh/hand.ts`: `lay()` blends premultiplied (`ONE, ONE_MINUS_SRC_ALPHA`, also after the
priming quad), and `INK_FS` writes relief as `vec4(high * a * 0.66, gloss * a * 0.85, 0, a * 0.30)`: the stroke adds
its own height and scrapes only 30% of what lay there. In `FINISH` (`styles/vangogh.ts`) add
`1.5 * relief(uv, wide) / uUnit` to the slope, `wide` about 3.6 board units, and darken by the mean height of eight
neighbours minus this pixel's (`clamp(..*0.75, -0.07, 0.30)`). Lighting alone changes little: the piling is what
matters. It costs eight extra relief reads per pixel. For other painters the same two lines go into `STROKE_FS` in
`kit.ts`, `LAY_FS` in `monet/studio.ts` and the ink shader in `picasso/render.ts`, with the blend mode of each.

**2. Strokes that look.** In `vangogh.ts` `paint()`: after the four layers and `hand.lay`, copy the canvas to a spare
rgba8 target (`blitFramebuffer`, new `Hand.snapshot()`), then plan one pass of 210 x 168 cells with `FIX_GLSL`. A cell
paints only where the composer marked detail or the albedo has an edge, *and* the copy differs from the albedo in
OKLab by more than 0.09. The stroke is 7 to 13 units long, runs along the isophote and takes the exact target colour.
Draw `lines.over` after it. Still to fix: dots along the house wall and a few orange drips on a shoulder; drop cells
that a drawn line covers. Strength fades with the error, but watch for flicker while someone draws: I only tested stills.

**3. Wet pick-up.** Same snapshot, taken before layers 1 and 2. The ribbon vertex shader passes `vDrag`, the path
direction times up to 14 units. `INK_FS` samples the copy at `gl_FragCoord.xy / size - vDrag * (0.35 + 0.65 * b.a)` and
mixes toward it by up to 0.72, more along the footprint's drag streaks (`b.a`, already in the atlas), where the brush is
starved and toward the tail; the mix is a geometric mean in linear light. Dabs, drawn lines and the fine layer stay
unmixed, otherwise poppies and faces dissolve (my first attempt did). Strokes of one layer cannot see each other.

## Order of work

Buy the time first (fewer strokes hidden under later ones, or a smaller fine layer), then ship #1, then #2.
