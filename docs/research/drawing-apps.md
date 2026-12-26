# What the best drawing apps do that our board does not

We already have coalesced events, curve fitting, ink drawn to the pointer, speed/pressure width, gap-closing fill, pen hover ring, eyedropper loupe, 300 undo steps and local autosave. Board references are to src/studio/board.ts as read on 24 Dec; it is being edited, so go by function names.

Apple's [Pencil guidance](https://developer.apple.com/design/human-interface-guidelines/apple-pencil-and-scribble) asks for immediate marks with no mode switch first; we meet that.

## Ranked by effect

| # | Change | A beginner feels | Cost |
|---|---|---|---|
| 1 | Steady the stroke when it is lifted | "My lines are not shaky" | ~0.7 kB, a few ms per lift |
| 2 | Hold to straighten | "It made a real circle" | ~6 kB lazy (estimate), 0.2–4 ms |
| 3 | A palm must never block the pencil | Tablet stops ignoring the pen | ~0.1 kB |
| 4 | Two-finger tap undo, three-finger redo | Mistakes are free | ~0.4 kB |
| 5 | Draw the tip to the predicted point | Ink sticks to the finger | ~0.1 kB; about a frame, unmeasured |
| 6 | Taper the end of a fast flick (pen, brush) | Strokes look drawn, not extruded | ~0.2 kB |
| 7 | `navigator.ink` delegated trail for opaque pen (Chromium only) | Slightly less lag on some machines | ~0.3 kB; test first |
| 8 | Touch-and-hold on still finger picks colour | Handy, rarely discovered | ~0.2 kB |

6: perfect-freehand (MIT) eases radius over a taper length ([L116-128](https://github.com/steveruizok/perfect-freehand/blob/176e00f/packages/perfect-freehand/src/getStrokeOutlinePoints.ts#L116-L128), [L285-297](https://github.com/steveruizok/perfect-freehand/blob/176e00f/packages/perfect-freehand/src/getStrokeOutlinePoints.ts#L285-L297)). Ours ends round (`Hand.end`): lower `w` over the last ~20 units when lift speed is high.

7: [MDN Ink API](https://developer.mozilla.org/en-US/docs/Web/API/Ink_API), experimental.

## 1. Steady on lift

**Others.** klecks blends each point with the last ([line-smoothing.ts L51-57](https://github.com/bitbof/klecks/blob/65db2d3/src/app/script/klecks/events/line-smoothing.ts#L51-L57), MIT). perfect-freehand's `streamline` does the same ([getStrokePoints.ts L46, L108](https://github.com/steveruizok/perfect-freehand/blob/176e00f/packages/perfect-freehand/src/getStrokePoints.ts#L100-L108), MIT). ink-stroke-modeler (Apache-2.0) averages over 40 ms, then a spring ([README L165](https://github.com/google/ink-stroke-modeler/blob/5e12994/README.md?plain=1#L165-L169)). Krita (GPL, idea only) has a [stabiliser](https://github.com/KDE/krita/blob/dd8726d/libs/ui/tool/kis_tool_freehand_helper.cpp#L802). Procreate offers [StreamLine and Motion Filtering](https://help.procreate.com/procreate/handbook/brushes/brush-studio-settings).

**Ours.** `Hand.move`: `pull = d/(d+lag)` per event, then `settle` only thins. It removes little tremor, and less the faster events arrive (1000 Hz mouse: 1.21 raw, 1.15 ours).

**Change.** In `Board.move` keep raw samples `{x, y, t, w}` (`w` from the Hand). In `finish()`, for pencil, pen, brush, marker and line-like strokes, before `settle`:

1. Corners: the turn between the 12 css px before and after a sample exceeds 55°; take the sharpest of each run.
2. Between corners, replace x, y, w with a Gaussian average in time, σ = 30 ms; shrink the window symmetrically near ends and corners so they stay put.
3. Mirror the result for the twin. Keep the live filter as it is.

It uses future samples, so it adds no lag. The line tightens by a pixel or two at lift. Thin samples to ≥4 ms apart first.

**Measured** (simulated 9 Hz tremor plus noise, not recorded hands; lab/feel/final.mjs). RMS error in css px, straight line at 60/250/900 px/s; circle; miss at a right-angle corner in board units:

| Input | ours | with lift pass |
|---|---|---|
| mouse 125 Hz | .96/1.11/1.21; 1.16; 1.8 | .41/.31/.56; .68; 0.7 |
| finger 60 Hz | 1.05/1.31/1.49; 1.37; 3.2 | .64/.48/.83; 1.01; 1.6 |
| pencil 240 Hz | .55/.58/.60; .61; 0.9 | .08/.13/.24; .60; 0.6 |

Slow strokes at very high event rates barely improve (tremor reads as corners). Zigzag tips survive (0.5 px lost against our 1.5) with a 12 px corner arm; 28 px flattened small teeth by 6 px.

**Rejected for live use** (mouse 125 Hz, fast): a 110 ms window is smoothest but trails 78 units; the ink modeller 31; a one-euro filter up to 13 for modest gain.

## 2. Hold to straighten

**Others.** [Procreate QuickShape](https://help.procreate.com/procreate/handbook/guides/quickshape): keep the finger down and the stroke snaps to line, arc, ellipse, triangle or quadrilateral; drag to resize. Apple [Freeform](https://support.apple.com/ta-in/guide/ipad/ipadf825a0bd/17.0/ipados/17.0) does the same on a short pause. Xournal++ recognises on lift (GPL, idea only: [thresholds](https://github.com/xournalpp/xournalpp/blob/863a74c/src/core/control/shaperecognizer/ShapeRecognizerConfig.h#L19-L26)).

**Ours.** Shape tools only; a beginner has to find them first. Yet `src/engine/scene/clean.ts` `inkOf()` already turns a mark into a clean line, ellipse or polygon, and only the painter sees it. On shaky input here: line, circle, oval, rectangle, triangle all correct (0.4–4 ms); vee, hill and arc stay free.

**Change.** In `Board`, restart a 500 ms timer whenever the pointer moves more than 6 css px; only if the stroke is longer than 40 px. On firing, `inkOf()` the live mark; if `prim.type` is line, ellipse or polygon, redraw the live stroke from `ink.pts`, tell the painter, and freeze it (further drag may scale about the start later). Import on the first stroke (`import()`); clean.ts plus geom.ts are 8.9 kB gzipped before minifying. One undo restores the hand's own stroke: push raw, then snapped. No button, no toast, no automatic snapping without the hold.

## 3. A palm that lands first blocks the pencil

**Others.** tldraw turns on pen mode at the first direct pen contact, discards the touch in progress and then ignores touch ([Editor.ts L11523-11582](https://github.com/tldraw/tldraw/blob/4ef85f2/packages/editor/src/lib/editor/Editor.ts#L11523-L11582); its licence is restrictive: idea only). Excalidraw latches the same ([App.tsx L7815](https://github.com/excalidraw/excalidraw/blob/c2afe49/packages/excalidraw/components/App.tsx#L7815), MIT).

**Ours** (from reading, not run on a device). `down()` accepts a touch if no pen was seen for 30 s; then the pen hits `if (this.busy) return`. A hand resting before the tip lands draws a blot and the pencil does nothing.

**Change.** In `down()`, when a pen lands and the live stroke belongs to a touch: `abandon()`, then proceed. Also undo a touch mark committed within the previous 500 ms. Once a pen is seen, ignore touch drawing for the whole visit (keep tap gestures).

## 4. Two-finger tap undo

**Others.** [Procreate](https://help.procreate.com/procreate/handbook/interface-gestures/gestures): two fingers undo, three redo, hold to repeat. [Concepts](https://tophatch.helpshift.com/hc/en/3-concepts/faq/115-how-do-i-undo-or-redo-an-action/) uses the same taps.

**Ours.** A second finger only cancels a young stroke (`down`); no gesture. Buttons and keys undo.

**Change.** Record the most fingers down, start time and largest movement. When the last lifts: under 250 ms and 12 px, with 2 fingers `undo()`, 3 `redo()`; `say(..., true)` so "Undone" is seen. Palms cause accidental undo in other apps, so ignore contacts wider than 40 px and any tap while a pen is down or was within 1 s.

## 5. Predicted tip

**Others.** [`getPredictedEvents()`](https://developer.mozilla.org/en-US/docs/Web/API/PointerEvent/getPredictedEvents) (MDN: Baseline since Dec 2024); ink-stroke-modeler ships a Kalman predictor.

**Ours.** `wet()` draws to the last real position.

**Change.** In `move()`, take the last predicted event and pass it to `wet()` as the tip only; never into the mark, never for eraser or shapes. Cap the reach at about 20 css px and feature-detect. Check on an iPad and a mouse that corners do not whisker.

## Leave out

- **Stabiliser, pressure-curve and brush settings:** choosing them is expert work.
- **Zoom, rotate, layers:** a beginner gets lost; one sheet is the point.
- **`desynchronized` canvas:** [Chrome](https://developer.chrome.com/blog/desynchronized) warns of tearing and of overlays spoiling it; we have a ring, notes and glass. Trial only behind a measurement.
- **`pointerrawupdate`:** we paint once per frame; earlier events would not show sooner.
- **Onboarding tour, scrubbing to clear, many-finger gestures:** the self-drawing demo and "Draw something." are enough.

Not verified: Paper by 53's handbook was not found; Safari support for prediction on iPad needs a device.

**Licences.** Adaptable: perfect-freehand, klecks, Excalidraw (MIT), ink-stroke-modeler, google/ink (Apache-2.0). Ideas only: tldraw, Krita, Xournal++, Rnote.
