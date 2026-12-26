# The painting engine

A visitor's doodle goes in, a painting comes out, 60 times a second, on their own GPU. No network,
no AI. Read this before touching `src/engine`.

## The path of a stroke

```
Drawing (marks: points, tool, colour, size)                              types.ts
  -> analyze()    shaky strokes cleaned; circles, boxes, suns, faces recognised   scene/
  -> compose()    each object becomes regions and lines a painter would lay in    compose.ts, objects/
  -> style.compose()   the artist reworks that: haloes, facets, reflections       styles/<artist>.ts
  -> Fields       regions -> colour, volume and brush-direction maps on the GPU   fields.ts
  -> style.paint()     layers of strokes read the maps; lines; then raking light  kit.ts
```

Everything before `Fields` is pure TypeScript, deterministic, and runs in a millisecond or two. All of it starts again
with every point under the pen, so whatever follows from finished marks alone is kept: marks keep their identity from one
drawing to the next, and `analyze()`, `floods()` and `compose()` recognise them by it. `tests/kept.test.ts` holds that a
kept result and a fresh one are the same, number for number.

Board space is 1000 x 800, y down, everywhere, including GLSL. Colours are sRGB triples 0..1; do all
mixing in OKLab with `color.ts` (CPU) or `toLab` / `fromLab` (GLSL).

## Who does what

| File | Part |
|---|---|
| `client.ts` | The page's handle. Starts the worker, or runs the same code in the page where a worker cannot paint |
| `protocol.ts` | Every message between the two, and what can go wrong (`Trouble`) |
| `session.ts` | One painter at work: keeps the drawing, decides when to repaint, lowers the resolution on slow chips, makes pictures and films |
| `painter.ts` | Owns the graphics context, keeps the maps up to date, lays the picture |
| `cover.ts` | One hand gives way to the next: the new one paints over the old one, dab by dab. The first picture spreads over the bare canvas from the pen |
| `trial.ts` | What a hand practises on while nothing is drawn, so that every shader is there before the first stroke |
| `scene/` | What the drawing shows. `analyze.ts` runs the whole of it and says at its top what each file is for |
| `objects/` | What a trained hand makes of each thing. The site gets them through `parcels.ts`: sky, land and lines come with the painter, the rest is fetched when the first canvas is ready |
| `flood.ts` | What a bucket fills. The page and the painter ask the same code, so both see the same shape |
| `native.ts` | The few loops that run in WebAssembly, written in Rust in `native/`, each with its twin in TypeScript |
| `alike.ts` | Whether something is still the same by value, so that everything after it can be left out |
| `codec.ts` | A drawing as a short text, for links, the gallery and the browser's memory. `LIMITS` says how much one may hold |
| `paper.ts`, `card.ts` | The doodle as a small picture, and the card that chats show for a link |

A graphics driver makes a shader when it is first used, and finishes it anew for every way in which it draws: other textures,
another blend, another kind of target, the canvas itself. Each time takes 10 to 500 ms on a first visit. So the painter
rehearses. `Gfx.rehearsal()` is a graphics context that only writes down which shaders a picture needs and how each draws.
It plays the drawings in `trial.ts` from the first line to the last, with a clock of its own that runs ahead. `order()` has the
driver make the shaders side by side while everything else goes on. `finish()` lets each one that is ready draw unseen in all its
ways, a few at a time so that the page can move in between, and says how many are still missing.

Two rules for a style follow from this. Its clock is `g.now()`, never `performance.now()`. And whatever it asks for only in the
middle of drawing, it draws once while `g.rehearses` is true. `tests/rehearse-all.test.ts` plays a first visit in every hand and
names each shader that a stroke would have to wait for.

As long as nothing is drawn the canvas is bare: plain white, and nothing moves on it. The first stroke begins a picture that
spreads from the pen; a whole drawing (a link, Undo) comes from the side of the paper. When everything is gone, taken back or
rubbed out, the canvas is white again. Styles never see an empty drawing in the studio, so a single dot has to be a finished picture in every manner.

How a drawing gets its names: `scene/look.ts` measures a group of strokes, `scene/match.ts` asks the table in
`scene/weights.ts` (a logistic regression, written by `tools/weights.mjs`) what it looks like, and a finder for each kind says
how many of its parts are there. `scene/split.ts` tries runs of strokes in the order they were drawn and keeps the division
that explains the most ink. Where nothing has a name, `scene/bridge.ts` closes outlines whose strokes do not quite meet, and
what sticks out at the edge of a heap is left aside. No name is better than a wrong one: a thing without a name is still painted.

A name is what many people put on a blank sheet first, and letters look like other things: an A like a fir, a joined-up
hello like grass. So `scene/writing.ts` looks for words before anything else is looked for. It does not read them; it knows
that they are writing. Each stroke of a word is an object of its own with the role `letter`, and `parts.word` says which
word it belongs to. A hand paints it as the line it is: an O in a name is no sun and no egg.

A picture that moves by itself gets up to 30 frames a second and is always painted at full size; a drawing hand gets
every frame the display has, at a smaller size where the chip is slow. After 45 quiet seconds the picture falls asleep.
When the graphics chip is taken away the painter waits, starts again by itself, and says so in the interface only if that
fails.

## Rules

- No React, no DOM, no imports from outside `src/engine` (but for the logo's shapes, `src/brand.ts`). It runs in a worker.
- No `Math.random`. Use `rng(scene.seed + n)` on the CPU, `r0`, `r1`, `rnd4` in GLSL. The same drawing
  must always give the same painting, and strokes must not jump while someone draws.
- Positions of strokes never depend on the drawing. Only their colour, direction, size and presence do.
  That is what makes the picture turn and settle instead of flickering.
- Volume, direction and colour arrive softly: `fields.form`, `fields.flow` and `fields.albedo` need up to 0.9 s after a
  change. A hand that lays its picture once, in the frame of the change, takes `formGoal`, `flowGoal` and `sharp` instead,
  or the picture stays flat for whoever draws it and is round for whoever opens it.
- WebGL2 only. RGBA16F and RG16F targets are fine, 32F is not (phones).
- Every shader starts with `HEAD` (`glsl/common.ts`). It gives `smoothstep` with reversed edges, `pow` with a negative base
  and `normalize` of nothing one meaning; GLSL leaves them open and graphics cards differ. `atan(0.0, 0.0)`, the root of a
  negative number and a division by zero are still yours to avoid.
- Budget at 1280 x 1024 on a laptop: under 8 ms for a whole frame. About 40 000 strokes, 6x overdraw.
- Colour comes from the visitor when they gave one, from the artist when they did not.
- No reproduction of a specific artwork, and no image files. Paint, paper and plaster are all computed.
- Everything has a ceiling. Whoever opens a link opens somebody else's drawing, and that may hold 1,500 marks (`LIMITS` in
  `codec.ts`). Give every list you build a longest length, and never compare everything with everything unless one side is
  short. When you add a ceiling, show that ordinary drawings come out exactly as before.
- A mode may come from an old link or a newer version. Ask `validMode(style, id)`, never trust the name.

## Writing an artist: `src/engine/styles/<artist>.ts`

Export one `Style` (see `style.ts`). `vangogh.ts` is the worked example; what does not fit into one file goes into a
folder of the same name. An artist is fetched when somebody picks them, so import nothing from another artist. You provide:

`modes` The first is the default. Everything that differs by mode switches on `mode`.

`look(mode)` The paintbox. `role(role, night)` colours a thing nobody coloured, `tint(rgb)` translates a
crayon colour into this artist's pigments (keep it recognisably the same colour), `contour(rgb, night)`.
Roles are listed in `style.ts`; give every one of them a value.
Optional habit: `deepWater: 'near'` (type the look `Look & Habits`, from `compose.ts`) makes open water deepest at our feet, not along the horizon.

`ambient(mode)` GLSL `vec2 ambient(vec2 p, int mat)`: which way strokes run where the drawing has no
opinion. Any length; only direction matters. Materials: 0 backdrop, 1 sky, 2 cloud, 3 light, 4 water,
5 ground, 6 field, 7 foliage, 8 stone, 9 wall, 10 wood, 11 skin, 12 cloth, 13 object, 14 paint (laid by the
visitor), 15 shadow. May read the scene uniforms below and `vnoise`, `rnd4`.

`compose(scene, base, look, mode)` Optional. Gets the standard composition and returns yours. Add fills
behind (`fills`, back to front), in front (`over`), or `lines`. This is where an artist's ideas live:
rings round a sun, a reflection in water, facets, construction circles, mirror writing.

`paint(ctx)` Lays the picture. `ctx.paint` is a cleared target (colour rgba8, relief+gloss rg16f). End with
`kit.finish(...)` into `ctx.out`.

### Kit

- `kit.ground(paint, tone, keep, dark)` tones the surface first, so gaps never show black.
- `kit.strokes(prog, paint, layer, su, extraUniforms)` one pass of strokes over the whole picture.
  `layer`: cols, rows, size [length, width], pass, jitter, lod (colour blur), segments (bend), seed.
- `kit.strokeProgram(label, glsl)` where glsl defines
  `void style(inout Stroke s, Field f, vec4 r0, vec4 r1)`. Runs once per stroke. `Field` tells you colour
  (OKLab), flow direction and confidence, surface normal `n`, height `h`, `detail`, `glow`, `mat`, `part`.
  Change `s`: position, length, width, `turn`, `follow`, two loaded colours, `alpha` (0 drops the stroke),
  `height` (paint thickness), `gloss`, `brush` (atlas layer), `clip` (1 stops at the region's outline).
  `lit(f.n)` is 0 on a flat surface, positive toward the light, negative in shade. `uPass` is the layer.
- `Brush.loaded / dry / dab / pen / chalk / soft` are [first, count] ranges for `s.brush`; in GLSL use
  `pick(vec2(first, count), random)`.
- `kit.brushes(label, glsl, layers)` makes footprints of your own (goose quill, sable, sponge, fresco brush).
  Your glsl defines `vec4 brush(vec2 uv, int layer)`: uv.x along the stroke, uv.y across; it returns coverage,
  paint height, which of the two colours shows, and 1. Pass the result as `brushes` in the layer and to
  `kit.beginPaths(brushes)`; `s.brush` and `pathStyle.brush` then count in that set. Painted once, then kept.
- `kit.beginPaths(); kit.path(line, pathStyle, morph); kit.drawPaths(paint)` real strokes along lines. May be used several times per frame.
  `piece: 0` draws one unbroken line (pen), `piece: 60` paints it in overlapping touches.
- `kit.finish(label, glsl, paint, out, su, extra)` the last full-screen pass: relief lighting, canvas or
  paper, varnish. Your glsl defines `void main()` and writes `o`. In scope: `uPaint`, `uRelief` (r height,
  g gloss), `uv`, `p` (board units), `uUnit` (units per pixel), `weave`, `relief`, `rake`, `fine`, `uAlbedo`,
  `uFlow`, `uForm`, `uIds`, noise and colour helpers. Anything with a fixed grain must fade with `fine()` so
  small thumbnails do not shimmer.
- Custom passes: `ctx.g.pass(label, fs)` + `ctx.g.quad(prog, target, uniforms)`; call `kit.flush()` before
  reading `ctx.paint`. Keep extra targets in a `WeakMap` keyed by `ctx.g`.
- `fields.sharp` is the un-eased colour map at full field resolution, for hard-edged planes.

Scene uniforms in all style GLSL: `uTime`, `uNight`, `uHorizon`, `uKey` (light direction), `uLights[12]`
(x, y, radius, kind 0 sun 1 moon 2 star 3 lamp), `uLightCount`, `uSeed`, `uImagination`.

`alive: true` lets the picture move slowly while nobody draws. Move strokes by drifting `s.p` along `f.dir`
with a per-stroke phase and fading `s.alpha` or `s.len` at both ends of the cycle, so nothing pops.
`alive: ['marble']` moves in these modes only. `src/app/masters.ts` marks the same modes with `moves`, so that the site
offers to hold them still; `tests/masters.test.ts` compares the two.

`eases: false` is for a hand that paints once per change from the maps as they will be (`flowGoal`, `sharp`, `ids`,
`guide`). The eased ones, `flow`, `form` and `albedo`, are then not made at all.

`ctx.g` is a table of your own, not the same object as `kit.g`. Whatever you make there and keep under its name (`WeakMap`)
is given back and forgotten once two other hands have painted, and you begin anew when somebody comes back to you.

## Object builders: `src/engine/objects/*.ts`

`(e: Easel, o: SceneObject, index) => void`. Keep the visitor's outline, place and size; add what a trained
hand would add. `e.color(o, role, part)` is their colour or the artist's. `e.fill`, `e.fill(..., true)` for
details over the visitor's paint, `e.line`, `e.outline`, `e.trace` (their own strokes, cleaned), `e.castShadow`.
Set `bulge` to give a region volume, `flow` to say how strokes run in it, `detail` where the brush must get
small, `glow` for things that shine.

A new animal also goes into `beasts.ts`: from that list the stage knows that it stands on the ground, and every hand that it has skin
and a head.

## Looking at your work

```
npm run shot -- --style monet                                every doodle on one sheet
npm run shot -- --style monet --doodle house --w 1400        one large picture
npm run shot -- --style monet --doodle house --w 2600 --crop 300,200,220,180    zoom right in
npm run shot -- --style monet --doodle house --bench --w 320,1280               timings
npm run shot -- --style all --people cat,family              drawings by real people, by all five hands
node tools/score.ts                                          how many doodles are recognised for what they are
```

It prints the path of a PNG. Open it and look, hard, beside the reference paintings. `npm test` and
`npm run typecheck` must stay clean.
