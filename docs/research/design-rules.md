# Vaninci design rules

Build the four pages in `docs/DESIGN.md` from this. Sources: Apple's public CSS and Human Interface Guidelines (HIG), Meta's Astryx, and the Hallmark rulebook, read on 24 December 2026.
Sizes are CSS px at a 16px root. **Measured** means run in Chrome 159 or WebKit on this Mac. **Computed** means calculated from the hex values. Anything with no source is our own call. (40) means Hallmark gate 40.

## 1. Where the sources disagree, and what we do
| Question | Apple | Meta (Astryx) | Hallmark | We do, and why |
|---|---|---|---|---|
| Glass | For controls floating over content, sparingly, [never in the content layer](https://developer.apple.com/design/human-interface-guidelines/materials) | None in the [Neutral theme](https://github.com/meta/astryx/blob/main/packages/themes/neutral/neutral.spec.md) | Not in this genre (29) | Only the artist and mode switchers over the painting. It was asked for by name; elsewhere it costs contrast and frames |
| Face for heads | [SF](https://developer.apple.com/design/human-interface-guidelines/typography) | [Figtree, system fallback](https://github.com/meta/astryx/blob/main/packages/themes/neutral/src/neutralTheme.ts) | A display face, not a system one (1) | The system face. It was asked for, and it weighs 0 kB |
| Light and dark | [Follow the system, no in-app switch](https://developer.apple.com/design/human-interface-guidelines/dark-mode) | A switch on [its site](https://astryx.atmeta.com) | A switch recipe | Light for everybody, graphite for those who choose it under Settings. The owner's decision, 24 December |
| Greys | Slightly blue, [#f5f5f7](https://www.apple.com/v/homepage/a/styles/main.built.css) | Pure, [#f1f1f1](https://github.com/meta/astryx/blob/main/packages/themes/neutral/src/neutralPaletteRefs.generated.ts) | Tinted, but this genre is exempt (22) | Pure grey. A tinted wall changes how paint reads |
| Selected segment | [Sliding lens](https://github.com/meta/astryx/blob/main/packages/core/src/motion/uikit/segmented.ts) | [Raised white lens](https://github.com/meta/astryx/blob/main/packages/core/src/SegmentedControl/SegmentedControlItem.tsx) | Accent marks selection | Ink capsule. A white lens vanishes over a pale Monet; ink keeps 7:1 on the glass |
| Overshoot | Damping 0.85, [measured by Meta](https://github.com/meta/astryx/blob/main/packages/core/src/motion/uikit/segmented.ts) | Copies it on touch | None on state (12) | Same speed, no overshoot |
| Labels on glass | [Dim bright content by 35% black](https://developer.apple.com/design/human-interface-guidelines/materials) | Not found | 4.5:1 (40) | 62% white glass with ink labels. White on that 35% dim over white paint is only 2.4:1 (computed) |
| Tooltip delay | Not found | [200 ms](https://github.com/meta/astryx/blob/main/docs/specs/components/Tooltip/Tooltip.spec.md) | 800 to 1000 ms, 0 on focus (17) | 800 and 0. The pointer crosses tools all day on its way to others |
| Toasts | [Avoid timed dismissal](https://developer.apple.com/design/human-interface-guidelines/accessibility) | Not compared | Failures and unseen effects only (16) | Failures only, and they stay until dismissed |
| Text size | [17](https://www.apple.com/v/iphone/home/cl/built/styles/overview.built.css) | [14, or 16 on touch](https://github.com/meta/astryx/blob/main/packages/themes/neutral/src/neutralTheme.ts) | 16 | 17 to read, 14 to operate, 16 inside inputs |

## 2. Type
SF carries its own tracking, and Chrome and WebKit both apply it to `system-ui` (measured). Copy apple.com's `letter-spacing`, written for its own web font, and tracking counts twice: body text too tight, heads too loose. Use the "Write" column: from 28px up it is Apple's value minus SF's own, below that nothing. Check: "Last-minute gifts" at 56px is 414px of ink on apple.com; our value sets it 419px wide, Apple's own value 425px (measured).

| Role | Size/line, weight | Write | apple.com says | SF adds by itself |
|---|---|---|---|---|
| Display (Masters hero); tablet | 80/84; 64/68, 600 | -0.015em; -0.013em | -0.015em; -0.009em | 0; +0.004em |
| Page title | 56/60, 600 | -0.011em | -0.005em | +0.006em |
| Section head, display on phones | 48/52, 600 | -0.011em | -0.003em | +0.008em |
| Section head, tablet; phone | 40/44; 32/36, 600 | -0.010em; -0.009em | 0; +0.004em | +0.010em; +0.013em |
| Title | 28/32, 600 | -0.007em | +0.007em | +0.014em |
| Lead | 21/28, 400 | 0 | +0.011em | -0.018em |
| Body | 17/25, 400 | 0 | -0.022em | -0.026em |
| Label (controls) | 14/20, 500 | 0 | -0.016em | -0.011em |
| Caption | 12/16, 400 | 0 | -0.010em | 0 |

Column 4: [iPhone page CSS](https://www.apple.com/v/iphone/home/cl/built/styles/overview.built.css). Column 5: [HIG tracking table](https://developer.apple.com/design/human-interface-guidelines/typography), matched in Chrome from 28px up.
```css
body { -webkit-font-smoothing: antialiased; font-synthesis: none; }  /* as apple.com does */
h1, h2, h3 { text-wrap: balance; overflow-wrap: break-word; min-width: 0; }  p { text-wrap: pretty; }
.t-display { font: 600 5rem/5.25rem var(--font-sans); letter-spacing: -.015em; }
.t-page    { font: 600 3.5rem/3.75rem var(--font-sans); letter-spacing: -.011em; }
.t-section { font: 600 3rem/3.25rem var(--font-sans); letter-spacing: -.011em; }
.t-title   { font: 600 1.75rem/2rem var(--font-sans); letter-spacing: -.007em; }
.t-lead    { font: 400 1.3125rem/1.75rem var(--font-sans); }
.t-body    { font: 400 1.0625rem/1.5625rem var(--font-sans); max-inline-size: 65ch; }
.t-dialog  { font: 600 1.25rem/1.625rem var(--font-sans); } /* 20/26 dialog title, wordmark */  .t-head { font: 600 1.0625rem/1.375rem var(--font-sans); } /* 17/22 card name, empty state */
.t-label   { font: 500 .875rem/1.25rem var(--font-sans); }    .t-ui { font: 400 .875rem/1.25rem var(--font-sans); }
.t-caption { font: 400 .75rem/1rem var(--font-sans); }        .num { font-variant-numeric: tabular-nums; }  /* loves */
@media (max-width: 60rem) { .t-display { font-size: 4rem; line-height: 4.25rem; letter-spacing: -.013em; } .t-page, .t-section { font-size: 2.5rem; line-height: 2.75rem; letter-spacing: -.01em; } }
@media (max-width: 40rem) { .t-display { font-size: 3rem; line-height: 3.25rem; letter-spacing: -.011em; } .t-section { font-size: 2rem; line-height: 2.25rem; letter-spacing: -.009em; } .t-lead { font-size: 1.1875rem; line-height: 1.625rem; } }
```
- Three weights: 400, 500, 600. The studio uses 20, 17, 14 and 12, never a fluid size.
- Do not host SF Pro: Apple's [licence text](https://developer.apple.com/fonts/) covers interface mock-ups, not websites. `system-ui` goes first, because Chrome ignores `-apple-system` (measured).
- Inputs are 16px on touch. Astryx [sets the same floor for iOS](https://github.com/meta/astryx/blob/main/packages/core/src/Slider/Slider.tsx); below it Safari zooms the page (widely known, no Apple page found).

## 3. Colour tokens
Call the file `tokens.css`: Hallmark's linter allows literal colours only there or in `:root`. Black is the accent, as in Astryx's [Neutral theme](https://github.com/meta/astryx/blob/main/packages/themes/neutral/src/neutralTheme.ts) and Apple's [neutral button](https://www.apple.com/v/homepage/a/styles/main.built.css).
```css
:root {
  color-scheme: light;
  --font-sans: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI Variable", "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
  --color-paper: oklch(100% 0 0);      /* #ffffff  gallery, artwork, Masters */
  --color-stage: oklch(97% 0 0);       /* #f5f5f5  studio wall */
  --color-raised: oklch(100% 0 0);     /* #ffffff  popover, dialog, sheet */
  --color-fill: oklch(94% 0 0);        /* #ebebeb  dock, chip, hover, placeholder */
  --color-pocket: oklch(96% 0 0);      /* #f2f2f2  front of the tray on phones */
  --color-press: oklch(90% 0 0);       /* #dedede  pressed, empty part of a slider */
  --color-rule: oklch(88.5% 0 0);      /* #d9d9d9  decorative line */
  --color-edge: oklch(61.7% 0 0);      /* #858585  field border, outline pill, swatch rim */
  --color-muted: oklch(48.5% 0 0);     /* #5f5f5f  secondary text */
  --color-ink: oklch(17.8% 0 0);       /* #111111  text, icons, primary, selected */
  --color-ink-hover: oklch(28.5% 0 0); /* #2a2a2a */  --color-ink-press: oklch(12% 0 0); /* #060606 */  --color-on-ink: oklch(100% 0 0); /* #ffffff */
  --color-error: oklch(52.9% .193 29); /* #c2261d */  --color-focus: oklch(56.3% .193 256); /* #0071e3  focus rings only */
  --color-hairline: rgb(0 0 0 / .10);  --color-scrim: rgb(0 0 0 / .40);  --shadow-float: 0 1px 2px rgb(0 0 0 / .08), 0 8px 24px rgb(0 0 0 / .12);
  /* Artwork, identical in both modes: */  --canvas-paper: #ffffff;  --canvas-muted: #5f5f5f;
  --glass-fill: rgb(255 255 255 / .62);  --glass-solid: #f2f2f2;  --glass-ink: #111111;  --glass-on-ink: #ffffff;  --glass-shine: rgb(255 255 255 / .5);  --glass-line: rgb(0 0 0 / .10);
}
/* Graphite: Apple's dark grays, cool by a hair, and no other colour. Only for those who choose it (src/app/look.ts) */
:root[data-theme="dark"] {
  color-scheme: dark;
  --color-paper: #161617;  --color-stage: #1d1d1f;  --color-raised: #252527;  --color-fill: #303033;  --color-pocket: #37373a;  --color-press: #404044;
  --color-rule: #3a3a3d;  --color-edge: #85858b;  --color-muted: #a8a8ae;  --color-error: #ff7a6e;  --color-focus: #2997ff;
  --color-ink: #f5f5f7;  --color-ink-hover: #ffffff;  --color-ink-press: #dededf;  --color-on-ink: #161617;
  --color-hairline: rgb(255 255 255 / .12);  --color-scrim: rgb(0 0 0 / .6);  --shadow-float: 0 0 0 1px rgb(255 255 255 / .1), 0 12px 32px rgb(0 0 0 / .5);
  /* smoked glass: */  --glass-fill: rgb(30 30 32 / .68);  --glass-solid: #2d2d30;  --glass-ink: #f5f5f7;  --glass-on-ink: #161617;
}
```
Contrast, computed. Text needs 4.5; icons, rims and rings need 3. Five pairs miss, so never use them: `edge` and `error` on `press`, in both looks, and `muted` on dark `press`.

| Light | paper | stage | raised | fill | pocket | press |
|---|---|---|---|---|---|---|
| ink | 18.9 | 17.3 | 18.9 | 15.8 | 16.9 | 14.0 |
| muted | 6.4 | 5.9 | 6.4 | 5.4 | 5.7 | 4.8 |
| edge | 3.7 | 3.4 | 3.7 | 3.1 | 3.3 | 2.7 |
| error | 5.9 | 5.4 | 5.9 | 4.9 | 5.2 | 4.4 |
| focus | 4.7 | 4.3 | 4.7 | 3.9 | 4.2 | 3.5 |

| Dark | paper | stage | raised | fill | pocket | press |
|---|---|---|---|---|---|---|
| ink | 16.6 | 15.5 | 14.1 | 12.1 | 10.9 | 9.5 |
| muted | 7.6 | 7.1 | 6.5 | 5.6 | 5.0 | 4.4 |
| edge | 4.9 | 4.6 | 4.2 | 3.6 | 3.2 | 2.8 |
| error | 7.1 | 6.6 | 6.0 | 5.2 | 4.7 | 4.1 |
| focus | 6.0 | 5.6 | 5.1 | 4.4 | 3.9 | 3.4 |

- Text on the primary pill: 18.9 light, 16.6 dark. The focus ring stands 2px off the pill, on the page behind it: 4.3 and 5.6 at least. On the white board: 4.7 and 3.0. Ink on glass: light 18.9 over white and 7.05 over black paint, smoked 5.3 and 16.9.
- **The boards never follow dark mode.** Black pencil on a dark board disappears, and shared art must look the same everywhere. Text on the white board uses `--canvas-muted`; the dark `--color-muted` there is 2.4:1.
- No hue in the interface except `error` and `focus`. With Astryx components, set its theme tokens (`--color-background-body`, `--color-background-surface`, `--color-text-primary`, `--color-accent`, `--color-border-control`) to ours. Do not restyle its parts.

## 4. Space, corners, lines, height
```css
:root {
  --space-3xs: 2px; --space-2xs: 4px; --space-xs: 8px; --space-sm: 12px; --space-md: 16px; --space-lg: 24px; --space-xl: 40px; --space-2xl: 64px; --space-3xl: 96px; --space-4xl: 144px;
  --radius-row: 8px; --radius-field: 10px; --radius-board: 12px; --radius-menu: 14px; --radius-sheet: 24px; --radius-full: 999px;
  --z-raised: 10; --z-nav: 300; --z-toast: 500;  /* dialog and popover use the browser's top layer */
}
```
Nested corners share a centre: inner radius = outer radius - inset.

| Part | Outer | Inset | Inner |
|---|---|---|---|
| Dock | 28 (56px wide) | 8 | 20: round 40px buttons |
| Artist switcher | 22 (44px tall) | 4 | 18: 36px segments |
| Menu, popover | 14 | 6 | 8: rows |
| Board, picture | 12 | 0 | 12: hairline, placeholder and picture alike |
| Dialog, sheet | 24 | 24 | None. The inset equals the radius, so fields keep 10 and buttons stay pills |

- The switcher is centred on the painting's lower edge, 12px in. In a corner, the board would need a radius of 22 + 12 = 34.
- Board line: `box-shadow: 0 0 0 1px var(--color-rule)`. Picture line: `outline: 1px solid var(--color-hairline); outline-offset: -1px`, because an `<img>` covers its own inset shadow.
- Separate with space first, a 1px rule second. A line or a shadow, never both. Boards, cards and the dock have no shadow. Three heights: wall (`stage`, `paper`), dock and chips (`fill`), floating (`raised` with `--shadow-float`). In dark, higher is lighter.
- Between sections at 1440: 120, 144 or 176, varied. At 768: 80, 96 or 120. At 390: 56, 72 or 96. A head has twice as much space above it as below.

## 5. Motion
```css
:root {
  --dur-micro: 120ms; --dur-short: 220ms; --dur-long: 420ms;
  --ease-out: cubic-bezier(.24, 1, .4, 1);   /* Astryx standard: colour, fade, enter */
  --ease-move: cubic-bezier(.4, 0, .6, 1);   /* Apple's menus: from A to B on screen */
  --ease-exit: cubic-bezier(.3, 0, .6, .6);  /* Astryx exit */
  --spring-select: linear(0, .11, .31, .503, .658, .772, .852, .906, .942, .965, .979, .988, .994, .998, 1);  /* use with 500ms; response .40 */
  --spring-sheet: linear(0, .118, .329, .527, .682, .793, .869, .918, .95, .971, .983, .991, .995, .998, 1);  /* use with 450ms; response .344 */
  --spring-press: linear(0, .176, .447, .663, .807, .894, .944, .972, .988, .996, 1);                         /* use with 300ms; response .25 */
}
@media (prefers-reduced-motion: reduce) { *, *::before, *::after { animation: none !important; transition-property: opacity !important; transition-duration: 150ms !important; scroll-behavior: auto !important; } }
```
| What | Motion |
|---|---|
| Ink under the pointer, the painting's answer, undo, focus ring | None. They are instant |
| Hover, press, colour change | 120ms `--ease-out` |
| Popover | In: 120ms fade with 4px of travel. Out: 80ms fade |
| Artist changes | Painting: 220ms cross-fade, keeping the old one until the new one is ready. Capsule: 500ms `--spring-select` on `clip-path` |
| Sheet, dialog | In: 450ms `--spring-sheet`. Out: 220ms `--ease-exit` |

- Sources: Apple's menus take [240 to 320ms on `.4,0,.6,1`](https://www.apple.com/ac/localnav/9/styles/ac-localnav.built.css). Astryx takes [130 to 230ms for small and 310 to 550ms for medium changes](https://github.com/meta/astryx/blob/main/packages/core/src/theme/tokens.stylex.ts). The springs are [UIKit's, as Meta measured them](https://github.com/meta/astryx/tree/main/packages/core/src/motion/uikit); only the segment's damping is changed, from 0.85 to 1.
- Reduced motion drops all travel and keeps only fades under 200ms, as [Astryx does](https://github.com/meta/astryx/blob/main/docs/design/reduced-motion.md). The first paint on a bare canvas then fades in instead of spreading.
- Apple: [no added motion on things people do often](https://developer.apple.com/design/human-interface-guidelines/motion). Picking a tool changes its colour and nothing else.

## 6. Targets, focus, states
| | Mouse | Touch (`pointer: coarse`) |
|---|---|---|
| Dock button | 40 drawn, 44 hit | 44 |
| Segment; chip | 36 tall; 32 tall | same, 44 hit |
| Swatch | 28 drawn, 36 hit | 36 drawn, 44 hit |
| Slider thumb | 20 in a 44 row | 28 in a 44 row |
| Share pill; page pill and field | 36; 44 | 44 |

Apple's default control is [44 × 44 on iOS and 28 × 28 on macOS](https://developer.apple.com/design/human-interface-guidelines/accessibility); WCAG 2.2 asks for [at least 24 × 24](https://www.w3.org/TR/WCAG22/#target-size-minimum). Hit areas of neighbours touch, so the hover shape [does not blink between them](https://developer.apple.com/design/human-interface-guidelines/pointing-devices).
```css
:focus-visible { outline: 2px solid var(--color-focus); outline-offset: 2px; }  /* never transitioned */
.glass :focus-visible { outline-color: var(--glass-ink); }                      /* the blue is 1.75:1 on glass */
.hit { position: relative; } .hit::before { content: ""; position: absolute; inset: var(--hit, -2px); }  /* 40 becomes 44. Swatch: -4px. Segment: -4px 0. Chip: -6px -2px */
```
| Control | Rest | Hover | Pressed | Selected or on | Busy or error |
|---|---|---|---|---|---|
| Primary pill | ink, on-ink | ink-hover | ink-press | | "Publishing…", width locked, `aria-busy` |
| Outline pill | 1px edge, ink text | fill | press | | Label changes: "Copied" |
| Dock tool | ink icon on fill | press | rule | ink disc, on-ink icon | |
| Segment on glass | glass-ink text | glass-shine | glass-solid | glass-ink capsule, glass-on-ink text | Old painting stays |
| Swatch | 1px edge rim | 2px edge rim | 2px ink rim | 2px gap, then a 2px ink ring | |
| Chip | ink on fill, with × | press | rule | | |
| Slider | ink thumb and filled part, press for the rest | none | thumb × 1.15 | | |
| Love | outline heart, count | fill | press | filled ink heart, `aria-pressed` | Counts at once, rolls back on failure |
| Field | 1px edge | 1px ink | | focus: the ring, border still 1px | error border, sentence below, `aria-invalid` |
| Menu row | ink on raised | fill | press | check mark, weight 500 | |
| Card, text link | plain | underline the name | muted name | | |

- Disabled, for all: opacity .55, `cursor: not-allowed`, and the real `disabled` attribute. One filled pill per view, so the header's Share shows only in the studio. The second action is outlined: the linter reads a grey fill as a second primary (F4).
- Hover styles live in `@media (hover: hover)`. Selection is never colour alone: add `aria-checked` or `aria-pressed` and a shape.

## 7. Components
- **Dock (toolbar).** One vertical capsule left of the paper, `role="toolbar"`, `aria-orientation="vertical"`, arrow keys move inside. Three groups, [Apple's limit](https://developer.apple.com/design/human-interface-guidelines/toolbars): tools (9, shapes behind one button); size and colour; undo, redo, clear, mirror. Buttons 4 apart, groups 16 apart, no dividers: 696px tall. If it does not fit, move mirror, clear, spray, marker, eyedropper into More, in that order. It never wraps or scrolls. Icons 20px with a 1.5px stroke, one set. Tooltip: name and key.
```css
.dock { display: grid; gap: var(--space-md); justify-items: center; padding: var(--space-xs); border-radius: 28px; background: var(--color-fill); } .group { display: grid; gap: var(--space-2xs); }
.tool { display: grid; place-items: center; inline-size: 40px; block-size: 40px; padding: 0; border: 0; border-radius: var(--radius-full); background: none; color: var(--color-ink); transition: background-color var(--dur-micro) var(--ease-out); }  /* with .hit */
@media (hover: hover) { .tool:hover { background: var(--color-press); } } .tool:active { background: var(--color-rule); } .tool:disabled { opacity: .55; cursor: not-allowed; } .tool[aria-checked="true"] { background: var(--color-ink); color: var(--color-on-ink); }
@media (pointer: coarse) { .tool { inline-size: 44px; block-size: 44px; } .group { gap: 0; } }
@media (max-height: 49rem) and (pointer: fine) { .tool { inline-size: 36px; block-size: 36px; } .group { gap: var(--space-3xs); } }
```
- **Popover.** Native `popover`, raised, radius 14, padding 6, rows 36 (44 on touch), 8px from its button. One at a time. Escape or a press outside closes it, and a press on the paper also starts the stroke. On phones it becomes a sheet, as [Apple advises](https://developer.apple.com/design/human-interface-guidelines/popovers).
- **Colour and size.** The artist's pigments, each with its name, then the browser's own `<input type="color">`. Size shows a dot at true size.
- **Segmented control (artists).** `role="radiogroup"`, names at 14/500. All five need 434px (measured), or 394 with tighter padding. Narrower than that, one row scrolls sideways and brings the chosen name into view. Weight never changes with selection, or the row shifts.
```css
.board { container-type: inline-size; }
.glass { position: absolute; inset-block-end: var(--space-sm); inset-inline: 0; margin-inline: auto; inline-size: fit-content; max-inline-size: calc(100% - 24px);
  padding: var(--space-2xs); border-radius: var(--radius-full); overflow-x: auto; scrollbar-width: none; background: var(--glass-fill);
  -webkit-backdrop-filter: blur(20px) saturate(180%); backdrop-filter: blur(20px) saturate(180%); box-shadow: inset 0 0 0 1px var(--glass-shine), 0 0 0 1px var(--glass-line); }
.seg { position: relative; display: flex; inline-size: max-content; }
.seg button, .seg__lens span { flex: none; block-size: 36px; padding: 0 var(--space-sm); border: 0; border-radius: var(--radius-full); background: none; color: var(--glass-ink); font: 500 .875rem/2.25rem var(--font-sans); white-space: nowrap; }
.seg__lens { position: absolute; inset: 0; display: flex; pointer-events: none; background: var(--glass-ink); clip-path: inset(0 var(--r) 0 var(--l) round 18px); transition: clip-path 500ms var(--spring-select); }
.seg__lens span { color: var(--glass-on-ink); }  /* a second, aria-hidden set of names; script sets --l and --r from the chosen button */
@media (hover: hover) { .seg button:hover { background: var(--glass-shine); } } .seg button:active { background: var(--glass-solid); }
@container (max-width: 457px) { .seg button, .seg__lens span { padding: 0 var(--space-xs); } }
@media (prefers-reduced-transparency: reduce), (prefers-contrast: more) { .glass { background: var(--glass-solid); -webkit-backdrop-filter: none; backdrop-filter: none; } }
```
Blur and saturation are [Apple's nav values](https://www.apple.com/api-www/global-elements/global-header/v1/assets/globalheader.css). `liquid-glass-react` [shows its bending only in Chromium](https://github.com/rdev/liquid-glass-react), so this look must stand alone; set its elasticity to 0. Safari does not report reduced transparency ([MDN data](https://github.com/mdn/browser-compat-data/blob/main/css/at-rules/media.json)), so the glass must pass contrast as it is. Never glass on glass: the mode switcher is a second capsule at the top of the painting and opens an opaque popover.
- **Slider.** Native `<input type="range">`, track 4, thumb 20 ([Astryx's sizes](https://github.com/meta/astryx/blob/main/packages/core/src/Slider/Slider.tsx)). "Faithful" at the left end, "Masterful" at the right: [the smallest value leads](https://developer.apple.com/design/human-interface-guidelines/sliders). The painting follows while dragging. `aria-valuetext="70 percent masterful"`; script keeps `--v` equal to the value.
```css
.slider { appearance: none; inline-size: 200px; block-size: 44px; margin: 0; background: none; }
.slider::-webkit-slider-runnable-track { block-size: 4px; border-radius: var(--radius-full); background: linear-gradient(to right, var(--color-ink) var(--v), var(--color-press) var(--v)); }
.slider::-webkit-slider-thumb { appearance: none; inline-size: 20px; block-size: 20px; margin-block-start: -8px; border-radius: var(--radius-full); background: var(--color-ink); transition: scale 300ms var(--spring-press); }
.slider:active::-webkit-slider-thumb { scale: 1.15; } @media (pointer: coarse) { .slider::-webkit-slider-thumb { inline-size: 28px; block-size: 28px; margin-block-start: -12px; } }
.slider::-moz-range-track { block-size: 4px; border-radius: var(--radius-full); background: var(--color-press); } .slider::-moz-range-progress { block-size: 4px; background: var(--color-ink); }
.slider::-moz-range-thumb { inline-size: 20px; block-size: 20px; border: 0; background: var(--color-ink); }
```
- **Sheet and dialog.** Native `<dialog>` with `showModal()`. From 640 up: centred, 440 wide, padding 24, radius 24. Below: a bottom sheet, top corners 24, `max-height: 90dvh`, `padding-bottom: max(24px, env(safe-area-inset-bottom))`. Escape, Cancel and a press on the scrim close it, and focus returns to the opener.
- **Share dialog.** First "Copy private link" (outlined): "The drawing is inside the link. Nothing is stored." Then "Publish to the gallery": Title (optional, 60 characters, empty means Untitled), Name (optional, 40), "Anyone can see it. You can remove it later from this browser.", and Publish (filled). Labels above fields, never placeholders as labels. No success before the server answers.
- **Chips.** The whole chip is one button named "Remove sun". Focus moves to the next chip, and undo brings it back. Announce the list politely one second after the last stroke, never during it.
- **Toast.** Failures only. One at a time, bottom centre, ink surface, 360 wide at most, a sentence and Try again. It stays until dismissed. Success shows where it happened: "Copy private link" reads "Copied" for 2.5 seconds.

| Place | Empty | Loading | Error |
|---|---|---|---|
| Studio | Both sides blank and still: white paper with "Draw something.", white canvas. "Bring back your last drawing" below it if there is one | Painter not ready: the canvas stays white. Ink works at once | "This browser can’t run the painter. Your drawing is safe." |
| Chips | "Nothing recognised yet." | | |
| Gallery | "No paintings yet. Hang the first one." and Draw | 24 cards at 5:4 in each artist's ground colour, in the dark in `fill`, painted as they scroll in | "The gallery didn’t load. Try again." |
| Filter | "No Monets yet." and Show all | Old cards stay until new ones arrive | Same |
| Artwork | "This painting was taken down." and See the gallery | Ground colour, with the title already there | "This painting didn’t load. Try again." |

No spinner before 300ms, no shimmer. A placeholder has the size of what replaces it.

## 8. Pages at four widths
| | 1440 × 900 | 1024 × 768 | 768 × 1024 | 390 × 844 |
|---|---|---|---|---|
| Studio | Dock left. Boards 652 × 522 side by side, 16 apart. Strip 48 below: chips left, slider right | Boards 444 × 355. Dock buttons 36, 2 apart (612 tall) | Painting above paper, 538 × 430 each. Dock left, 44px. Slider 160 | Painting above paper, 303 × 242 each (Safari shows about 664 of the 844). Chips in a scrolling row, slider behind a button at its end. Dock at the bottom, six 44px slots: tool, colour, size, undo, redo, More |
| Gallery | 1312 wide, 3 × 411, gaps 40 and 64 | 944 wide, 3 × 299, gaps 24 and 40 | 720 wide, 2 × 348, gaps 24 and 40 | 358 wide, 2 × 173, gaps 12 and 24 |
| Artwork | Painting 848 × 678, facts 424 | 613 × 491, facts 307 | Painting 720 × 576, facts below it | Painting 358 × 286, facts below it |
| Masters | Pinned painting 794 × 635, text 454. Close-ups 1312 × 562 | 560 × 448, text 320. Close-ups 944 × 405 | Not pinned: head, text, painting, five times. Close-ups 720 × 309 | Same order. Close-ups 358 × 286 |

Gutters: 64, 40, 24, 16 on pages; 24, 24, 24, 16 in the studio. At 1920 pages keep the 1440 layout with wider margins (44d), and studio boards grow to 892 × 714. A phone on its side keeps the boards side by side, 303 wide; give it the six phone slots too, because the full dock is 708 tall.
```css
.studio { display: grid; grid-template-rows: 52px minmax(0, 1fr); min-block-size: 100dvh; background: var(--color-stage); }
.desk { display: grid; grid-template-columns: 56px minmax(0, 1fr); gap: var(--space-md); align-items: center; padding: var(--space-md) var(--space-lg); }
.easel { --board: min((100% - 16px) / 2, (100dvh - 148px) * 1.25); display: grid; grid-template-columns: repeat(2, minmax(0, var(--board))); gap: var(--space-md); justify-content: center; }
.board { position: relative; aspect-ratio: 5 / 4; border-radius: var(--radius-board); overflow: clip; background: var(--canvas-paper); box-shadow: 0 0 0 1px var(--color-rule); }
.strip { grid-column: 1 / -1; min-block-size: 48px; min-inline-size: 0; display: flex; align-items: center; justify-content: space-between; gap: var(--space-lg); }
.chips { flex: 1; min-inline-size: 0; display: flex; gap: var(--space-xs); overflow-x: auto; scrollbar-width: none; }
@media (max-aspect-ratio: 1/1) { .easel { --board: min(100%, (100svh - 164px) / 2 * 1.25); grid-template-columns: minmax(0, var(--board)); } .board--painting { order: -1; } .slider { inline-size: 160px; } }
@media (max-width: 40rem) { .studio { grid-template-rows: 48px minmax(0, 1fr) auto; } .desk { display: contents; } .easel { --board: min(100% - 32px, (100svh - 180px) / 2 * 1.25); gap: var(--space-xs); align-content: center; } .dock { grid-row: 3; grid-auto-flow: column; justify-content: center; border-radius: 0; background: none; padding-block-end: max(var(--space-xs), env(safe-area-inset-bottom)); } .group { grid-auto-flow: column; } .tool { inline-size: 44px; block-size: 44px; } }
```
```css
.wrap { inline-size: 100%; max-inline-size: 1440px; margin-inline: auto; padding-inline: var(--space-2xl); }
.hang { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: var(--space-2xl) var(--space-xl); margin: 0; padding: 0; list-style: none; }
.artwork { display: grid; grid-template-columns: minmax(0, 2fr) minmax(0, 1fr); gap: var(--space-xl); align-items: start; }
.pic { inline-size: 100%; block-size: auto; aspect-ratio: 5 / 4; border-radius: var(--radius-board); outline: 1px solid var(--color-hairline); outline-offset: -1px; background: var(--color-fill); }
.work, .work span { display: block; text-decoration: none; } .work .name { margin-block-start: var(--space-sm); } .work .by { color: var(--color-muted); }
@media (hover: hover) { .work:hover .name { text-decoration: underline; text-underline-offset: .2em; } } .work:active .name { color: var(--color-muted); }
@media (max-width: 80rem) { .wrap { padding-inline: var(--space-xl); } .hang { gap: var(--space-xl) var(--space-lg); } .artwork { gap: var(--space-lg); } }
@media (max-width: 60rem) { .wrap { padding-inline: var(--space-lg); } .hang { grid-template-columns: repeat(2, minmax(0, 1fr)); } .artwork { grid-template-columns: minmax(0, 1fr); } }
@media (max-width: 40rem) { .wrap { padding-inline: var(--space-md); } .hang { gap: var(--space-lg) var(--space-sm); } }
```
- **Studio.** Header 52, the height of [Apple's local nav](https://www.apple.com/ac/localnav/9/styles/ac-localnav.built.css); under 640 the wordmark goes and the mark stays. `touch-action: none` on the paper only. Pointer capture, `getCoalescedEvents()` where it exists, pressure for pens; once a pen draws, ignore fingers. The brush cursor is a ring at true size, 1px ink inside 1px white. The paper sits below the painting on phones so the hand never covers the result. Single-letter keys work [only while the paper has focus](https://www.w3.org/TR/WCAG22/#character-key-shortcuts); ⌘Z and ⇧⌘Z (Ctrl on Windows) work everywhere. Artist and mode live in the URL. Clear asks nothing, because undo brings it back.
- **Gallery.** Filter and sort share one row under the head and live in the URL; on phones the artist filter is a `<select>`. A card is one link with no box: picture, name (17/22, 600), "Manner of Monet" (14, muted), and the love count if above zero. Card names are not headings (78). Markup: a `<header>` with the `h1`, then one `<section>` with the wall and the button. Everything in one section fails 79, loose blocks fail 77. 24 a page fills rows of 2 and 3; then a Show more button, not endless scroll. One shared painter paints visible cards only, never one WebGL context per card.
- **Artwork.** Painting with Replay under it. Facts column, same order at every width: title (40/44, or 28/32 from 1280 down), "In the manner of Monet", Remix (filled), Love, Download, Copy link, the doodle at 240 wide, name and date on their own lines, and last Report as quiet text. Two texts at most above the buttons (58), and 120 or more between the last block and the footer (59). Report offers five reasons and says "Report received." after the server answers. The page title and preview picture come from the artwork.
- **Masters.** Order: hero (20 words), the pinned sketch (25 per artist), five chapters (50 each), a closing row of five small paintings that each open the studio with that artist. At most 450 words, 80 in any 900px window (58). Hero: `min-block-size: min(100svh - 52px, 56rem)`, text 5fr, sketch 7fr, centred; a head of 7 words at most ("One sketch, five hands."), one sentence, one button, all visible at 1280 × 800 (44b). A chapter is a head and two or three sentences, then 24 below them a wide live close-up of the stroke (21:9, or 5:4 on phones). With the picture first, the head sits too near it (71). Specimens are the engine's own output. Every fact comes from `docs/research/<artist>.md`. Say "Leonardo", not "Da Vinci". Museum pictures carry a credit. Leave out Picasso reproductions: he died in 1973, so they are probably still under copyright in most countries (not checked).
  The one moment: a childlike sketch, repainted by all five hands in the same frame as you scroll. It is the only scroll effect on the page. Text never moves, nothing else fades in, no parallax, no scroll listeners. Without support or with reduced motion, each artist has their own picture beside the text; under 60rem, below it. Chrome 116, Safari 26 and Firefox 159 support it ([MDN data](https://github.com/mdn/browser-compat-data/blob/main/css/properties/timeline-scope.json)).
```css
/* .hands holds .wall (five stacked pictures, aria-hidden), then ol.notes; each .note is a div of text, then its own img */
.wall { display: none; } .notes { margin: 0; padding: 0; list-style: none; } .note { display: grid; gap: var(--space-lg) var(--space-2xl); margin-block-end: var(--space-3xl); }
@media (min-width: 60rem) { .note { grid-template-columns: minmax(0, 7fr) minmax(0, 4fr); align-items: center; } .note > img { order: -1; } }
@supports (animation-timeline: view()) { @media (prefers-reduced-motion: no-preference) and (min-width: 60rem) {
  .hands { display: grid; grid-template-columns: minmax(0, 7fr) minmax(0, 4fr); column-gap: var(--space-2xl); timeline-scope: --n2, --n3, --n4, --n5; }
  .wall { display: grid; position: sticky; top: calc(52px + var(--space-xl)); align-self: start; } .wall > img { grid-area: 1 / 1; }
  .note { grid-template-columns: none; align-content: center; min-block-size: 80svh; margin: 0; } .note > img { display: none; }
  .note:nth-child(2) { view-timeline: --n2 block; } .note:nth-child(3) { view-timeline: --n3 block; } .note:nth-child(4) { view-timeline: --n4 block; } .note:nth-child(5) { view-timeline: --n5 block; }
  .wall > img:nth-child(n+2) { animation: repaint linear both; animation-range: entry 45% entry 95%; }  /* the timeline goes after the shorthand */
  .wall > img:nth-child(2) { animation-timeline: --n2; } .wall > img:nth-child(3) { animation-timeline: --n3; } .wall > img:nth-child(4) { animation-timeline: --n4; } .wall > img:nth-child(5) { animation-timeline: --n5; }
  @keyframes repaint { from { opacity: 0; } to { opacity: 1; } }
} }
```

## 9. Copy
Sentence case. A button is a verb and says what happens. Short, concrete, a little dry. No "we", no "oops" ([HIG, writing](https://developer.apple.com/design/human-interface-guidelines/writing)). No exclamation marks, no em or en dashes, curly quotes, a real ellipsis. An error says what happened, what is safe and what to do next.

| Write | Not |
|---|---|
| Draw something. | Unleash your inner artist! |
| Publish | Share your masterpiece with the world |
| In the manner of Monet | An original Monet by you |
| Anyone can see it. You can remove it later from this browser. | By continuing you agree to our sharing terms |
| That didn’t publish. Your painting is still here. Try again. | Oops! Something went wrong |
| No paintings yet. Hang the first one. | No data found |
| Runs in your browser. No account. | Powered by cutting-edge technology |
| Van Gogh laid paint on in ridges that catch the light. | Van Gogh’s iconic, timeless, revolutionary style |
| Remix | Get started |
| Report received. | Thank you for helping keep our community safe! |

## 10. Ten mistakes that would make this look machine-made
1. A sparkle, a wand or the word "AI" anywhere, or a purple gradient behind the logo.
2. A small label above a heading: "THE GALLERY", "How it works", a pill that says "New".
3. Three equal tiles with icons: Draw, Transform, Share. The product explains itself in five seconds; show it.
4. Gallery cards in boxes with a border, a shadow and a lift on hover. Paintings hang on a wall; walls do not lift.
5. Glass on the header, the dock and the dialogs as well.
6. Invented proof: "10,000 artists", loves nobody gave, sample names, a stock painting where the engine's own belongs.
7. Everything fading up on scroll, and every section the same height, gap and centred stack.
8. Facts strung on middle dots ("Monet · 2 days ago · 14 loves"), tracked capitals, arrows on links.
9. Paper grain, gold frames, brush-script type, a wooden easel. The interface is not a costume.
10. Confetti, a toast for something already on screen, and exclamation marks.

## 11. Hallmark: how to run it, and the checklist
The browser part needs `puppeteer-core`, already in the project's `node_modules`, and Google Chrome. Nothing global. Run it against `npm run dev`: a production build usually strips the comments that hold the stamps.
```bash
H=../hallmark/skills/hallmark/scripts/sloplint.mjs  # wherever you cloned https://github.com/nutlope/hallmark
P=$PWD;  export HALLMARK_PUPPETEER=$P;  H=$(realpath $H);  cd "$(mktemp -d)"  # screenshots land in ./.hallmark/shots
node $H $P/src/styles/tokens.css $P/src/styles/studio.css --genre modern-minimal --scope app  --url http://localhost:5173/
node $H $P/src/styles/tokens.css $P/src/styles/pages.css  --genre modern-minimal --scope page --url http://localhost:5173/gallery  # then /a/<id> and /masters
```
- Sample pages built from the code in this file: studio and gallery pass with 0 FAIL and 0 REFLEX. Artwork (58, 59) and Masters (71) had findings; section 8 has the fixes, which were not run again.
- **"clean" can be false.** Without a browser it prints `render tier not run`, still says clean and exits 0. Look for `render tier: 5 screenshots`. With findings it exits 1.
- It runs with reduced motion on, so it checks the plain Masters page. Scroll the pinned one yourself. `overflow-x: clip` also hides a row that is too wide from it, so look at 1024 and 768 yourself.
- Keep `studio.css` out of page runs: its `shape: app screen` switches every result to the lighter app rules. One URL per run on this machine. The paths under `src/styles` are a suggestion. Pass the stylesheets you have, because the stamps and dismissals are read from them.

First lines of `studio.css` (score the critique honestly). In `tokens.css` and `pages.css` use `shape: gallery and essay pages · hero: Banner · job: look`, `nav: bar with mark and three links, no pill`, `footer: one line of links`, and the 77 line instead of the 29 line. Gate 1 (no system face for heads) stays broken on purpose, see section 1. Add no waiver line for it: the linter does not flag it here, and rejects a waiver unless the page has a second typeface.
```css
/* Hallmark · genre: modern-minimal · shape: app screen · theme: custom · surface: absolute · nav: bar with mark, three links and one pill · footer: none, app screen · contrast: pass · v2.0.0 */
/* Hallmark · pre-emit critique: P_ H_ E_ S_ R_ V_ · weakest: … */
/* Hallmark · dismissed 29 · Liquid Glass was asked for by name; it is the artist switcher only, over the painting, with a solid fallback */
/* Hallmark · dismissed 77 · the gallery is one wall of paintings under one head, so two sections is the whole page */
```
Floor: nothing ships with one open.
- [ ] The stamp is the first line of each stylesheet (20). Every colour and font is a token (48, 7a). Every padding, margin and gap is a `--space` token (24a)
- [ ] Text 4.5:1; icons, rims and rings 3:1, over every painting too (40, 41)
- [ ] Every control shows a focus ring, at once (26a, 15). Every animation has a reduced version (27). No `transition: all`; nothing animates width, height, top or left (10a)
- [ ] `overflow-x: clip` on `html` and `body`, no `100vw` (34); `dvh` or `svh`, never `vh` (6a). No button or nav label wraps from 320 to 1920 (49a). Picture columns are `minmax(0, 1fr)` (50)
- [ ] Fields keep their border width, match the button beside them, and are disabled by opacity, cursor and attribute (39a). Tooltips: 800ms on hover, 0 on focus (17). Movement past 5 seconds can be paused (18)
- [ ] No label above a heading (54). No capitals or tracking past .03em at 15px and under (67). No middle dots, link arrows or status dots (63). No card in a card (4), purple gradient (2a), emoji icon (30a), drawn browser frame (47a) or lone italic word in a head (38i)
- [ ] No invented number, name or quote (46a). No success before the server confirms it (70). None of the wording in section 9's right column (19)
- [ ] Canvas and svg are named or `aria-hidden` (33). Pictures load, museum ones have a credit (76). The largest picture is not lazy (28a)
- [ ] Masters: head, sentence and button fit 1280 × 800 (44b). 80 words per 900px (58). Pages are capped at 1920 (44d). One sticky bar at the top (56)
- [ ] Nothing waits for a script to be seen, except cards, which hold their space (62). No text sits under another element (73)

Reflex: fix, or waive in the stamp.
- [ ] One hover signal per item; pictures never scale (11). No overshoot (12). No success toast (16). `:active` and `:disabled` exist (26b)
- [ ] Section heads are 40 or more at 1440 (78), 120 apart and varied (59), with twice the space above as below (71). Prose is 45 to 75ch (25)
- [ ] Every section below the hero has a picture 300 tall, a set of three or a list (77). Engine pictures carry `data-kind="product"`, or they count as stock photos (83)
- [ ] One icon set (30b). No drawn scene of 120px or more in svg (80). No monospace labels (64). Header and footer are named in the stamp (42)

Finish: one filled button per view (F4), three weights (F19), tabular numbers (F6), no skipped heading level (F21), no lone card in the last row (F20), themed `::selection` and `caret-color` (F16), `lang`, title and description on every page (F23).

## 12. Not verified
The glass over real engine output, and on a real phone. `liquid-glass-react` itself: only its README was read. The cost of `backdrop-filter` over a canvas that repaints every frame: measure it, and use `--glass-solid` while a stroke is down if frames drop. Safari's visible height on a 390 × 844 phone (664 assumed). How the springs feel. Windows, where Segoe UI replaces SF and lines will break differently.
