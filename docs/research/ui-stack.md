# UI stack: Astryx and Liquid Glass

Tested 24 December 2026: Apple A18 Pro Mac, Node 26.14, headless Chrome 159. Sizes are kB of gzip -9 on the minified
build; brotli is 10 to 20% smaller. The code blocks are files I compiled and ran, not sketches.

## Verdict

1. **First load: React, our theme, native controls styled with our tokens.** A sample studio page built this way is
   74.8 kB, half the budget. React alone is 67.2. One Astryx Button would add 38 kB of JS and 12 of CSS.
2. **Astryx gives the look at once and its components on demand.** Reset and theme are 3.7 kB. Share, Publish and Report load
   Dialog, TextInput and Button when someone reaches for the button: 113.5 kB.
3. **Skip** `<Theme>` (38.5 kB), Slider, SegmentedControl, Switch, TabList, Popover, DropdownMenu, Toast, Toolbar, Avatar.
4. **Liquid Glass is a 33 kB extra, loaded when idle, desktop Chromium only.** Use the wrapper below, never the library bare: as
   shipped it draws no glass at all inside a transformed or fixed box. Everyone else gets CSS glass, which looks good.

By page: `/` native controls, `Glass` around the artist and mode picker, Share sheet late. `/gallery` links and radios for sort and filter,
CSS skeletons, `aria-pressed` hearts. `/a/:id` native buttons, Report in the late Dialog. `/masters` theme and type only.

## Install and setup

```sh
npm i -E react@19.3.1 react-dom@19.3.1 @astryxdesign/core@0.7.35 @stylexjs/stylex@0.19.2 liquid-glass-react@1.1.1
npm i -D -E vite@8.4.6 @vitejs/plugin-react@6.4.0 typescript@7.1.2 @types/react@19.3.4 @types/react-dom@19.3.0 @astryxdesign/cli@0.7.35 postcss@8.5.35
npx astryx theme build src/theme/vaninci.theme.ts -o src/theme/vaninci.css && node scripts/astryx-css.mjs   # in predev and prebuild
```

- No peer warnings. Pin exact versions: Astryx publishes almost daily. `@astryxdesign/theme-neutral@0.7.35` is its stock look; not needed.
- **StyleX needs no build plugin.** Astryx ships compiled. Its runtime (0.7 kB) is a peer, so it must be installed. The `xstyle`
  prop does need the compiler: use `className` and `style`.
- Never run `npx astryx init`: it writes AGENTS.md and CLAUDE.md into the project, and the docs and CLI keep suggesting it.
- `vite.config.ts`: `build: {cssTarget: ['chrome123', 'edge123', 'safari17.5', 'firefox128']}`. Vite's default target rewrites every
  `light-dark()` into helper variables. `tsconfig.json`: `skipLibCheck: true`, or Vite's own types ask for `@types/node`.
- `<html lang="en" data-astryx-theme="vaninci">` replaces `<Theme>`. Add `data-theme="light"` or `"dark"` to force a mode.
- In `main.tsx` import `./theme/base.gen.css` before any CSS of ours; the late chunk brings the rest. The order is
  `@layer reset, astryx-base, astryx-theme`, and the script puts that line first in both files. Our theme survived the late chunk.
  **CSS outside a layer beats all of Astryx**, so never write bare `button {}`, `input {}` or `dialog {}` rules.
- Prerendering works: 13 components render with `renderToString` in Node and hydrate in Chrome without errors.

```css
body { margin: 0; background: var(--color-background-body); color: var(--color-text-primary);
  font: var(--font-weight-normal) var(--text-body-size)/var(--text-body-leading) var(--font-family-body); }
```

## Theme: black and white, light and dark

All 92 text and control pairs I checked pass WCAG AA in both modes. One exception: `--color-track` is 1.6:1 in light and 1.9 to
2.8:1 in dark, below the 3:1 for controls. Fine behind a black slider thumb, too faint for a switch that is off: use `--color-border-control` there (3.3:1 or more).
All token names and stock values: `node_modules/@astryxdesign/core/src/theme/tokens.stylex.ts`.

```ts
// src/theme/vaninci.theme.ts   Build after every change, command above.
import {defineTheme} from '@astryxdesign/core/theme';
const face = (name: string) => `-apple-system, BlinkMacSystemFont, "${name}", system-ui, Inter, sans-serif`;
const ease = 'cubic-bezier(0.32, 0.72, 0, 1)';
const ink: [string, string] = ['#000000', '#FFFFFF'], paper: [string, string] = ['#FFFFFF', '#000000'];
const text: [string, string] = ['#1D1D1F', '#F5F5F7'], quiet: [string, string] = ['#636366', '#B4B4B9'], off: [string, string] = ['#AEAEB2', '#636366'];
const film: [string, string] = ['#0000000F', '#FFFFFF1F'], press: [string, string] = ['#00000014', '#FFFFFF24'];
const pill = (size: string) => ({height: `calc(var(--size-element-${size}) - 4px)`});
export const vaninciTheme = defineTheme({
  name: 'vaninci', typography: {scale: {base: 15, ratio: 1.15}}, motion: {fast: 120, medium: 260, slow: 600, ratio: 0.75},
  tokens: { // [light, dark]
    '--font-family-body': face('SF Pro Text'), '--font-family-heading': face('SF Pro Display'),
    '--font-family-code': 'ui-monospace, "SF Mono", Menlo, Consolas, monospace',
    '--font-size-lg': '1.0625rem', '--font-size-xl': '1.25rem', '--font-size-2xl': '1.375rem', // 17 20 22
    '--font-size-3xl': '1.75rem', '--font-size-4xl': '2.125rem', '--font-size-5xl': '3rem', // 28 34 48
    // Leading follows the generated scale, not the sizes pinned above, so pin it too.
    '--text-body-leading': '1.4667', '--text-label-leading': '1.3333', '--text-code-leading': '1.4667', '--text-supporting-leading': '1.3846', '--text-large-leading': '1.4706',
    '--text-heading-1-leading': '1.2727', '--text-heading-2-leading': '1.25', '--text-heading-3-leading': '1.2941',
    '--text-heading-4-leading': '1.3333', '--text-heading-5-leading': '1.3846', '--text-heading-6-leading': '1.2727', '--text-display-1-leading': '1.0833',
    '--text-display-2-leading': '1.2059', '--text-display-3-leading': '1.2143', '--text-display-3-weight': 'var(--font-weight-semibold)',
    '--text-display-1-weight': 'var(--font-weight-semibold)', '--text-display-2-weight': 'var(--font-weight-semibold)',
    '--color-accent': ink, '--color-on-accent': paper, '--color-accent-muted': press, '--color-neutral': film,
    '--color-text-primary': text, '--color-text-secondary': quiet, '--color-text-disabled': off, '--color-text-accent': ink,
    '--color-icon-primary': text, '--color-icon-secondary': quiet, '--color-icon-disabled': off, '--color-icon-accent': ink,
    '--color-background-body': ['#F5F5F7', '#000000'], '--color-background-surface': ['#FFFFFF', '#1C1C1E'],
    '--color-background-card': ['#FFFFFF', '#1C1C1E'], '--color-background-popover': ['#FFFFFF', '#2C2C2E'],
    '--color-background-muted': ['#0000000A', '#FFFFFF14'], '--color-background-inverted': text,
    '--color-background-error-inverted': ['#D70015', '#FF6961'], '--color-on-dark': '#FFFFFF', '--color-on-light': '#000000',
    '--color-overlay': ['#00000052', '#00000099'], '--color-overlay-hover': ['#0000000A', '#FFFFFF14'],
    '--color-overlay-pressed': press, '--color-tint-hover': ink, '--color-shadow': ['#0000001A', '#0000004D'],
    '--color-border': ['#0000001A', '#FFFFFF24'], '--color-border-emphasized': ['#D2D2D7', '#48484A'],
    '--color-border-control': ['#86868B', '#7C7C80'], '--color-track': ['#C7C7CC', '#545458'], '--color-skeleton': ['#E5E5EA', '#3A3A3C'],
    '--color-info': ink, '--color-on-info': paper, '--color-info-muted': film, '--color-text-info': text, '--color-on-info-muted': text,
    // Colour appears only when something succeeds or fails.
    '--color-error': ['#D70015', '#FF6961'], '--color-on-error': paper, '--color-error-muted': ['#D7001514', '#FF696129'],
    '--color-text-error': ['#C40013', '#FF8A84'], '--color-on-error-muted': ['#C40013', '#FF8A84'],
    '--color-success': ['#1E7B34', '#30DB5B'], '--color-on-success': paper, '--color-success-muted': ['#1E7B3414', '#30DB5B29'],
    '--color-text-success': ['#1E7B34', '#30DB5B'], '--color-on-success-muted': ['#1A6B2D', '#30DB5B'],
    '--color-warning': ['#A34700', '#FFB340'], '--color-on-warning': paper, '--color-warning-muted': ['#A3470014', '#FFB34029'],
    '--color-text-warning': ['#A34700', '#FFB340'], '--color-on-warning-muted': ['#A34700', '#FFB340'],
    '--radius-inner': '6px', '--radius-element': '10px', '--radius-container': '18px', '--radius-page': '28px',
    '--size-element-sm': '28px', '--size-element-md': '36px', '--size-element-lg': '44px', '--focus-outline-width': '2px',
    '--focus-outline-offset': '2px', '--focus-outline-color': 'var(--color-accent)', '--ease-standard': ease, '--ease-entrance': ease, '--ease-move': ease,
    '--shadow-low': '0 1px 2px light-dark(#0000000F, #00000066), inset 0 0 0 0.5px light-dark(#00000000, #FFFFFF1F)',
    '--shadow-med': '0 4px 16px light-dark(#00000014, #00000080), 0 1px 2px light-dark(#0000000F, #00000066), inset 0 0 0 0.5px light-dark(#00000000, #FFFFFF29)',
    '--shadow-high': '0 18px 48px light-dark(#0000002E, #000000A6), 0 2px 8px light-dark(#00000014, #00000080), inset 0 0 0 0.5px light-dark(#00000000, #FFFFFF33)',
    '--shadow-inset-hover': 'inset 0 0 0 1px light-dark(#0000003D, #FFFFFF52)', '--shadow-inset-selected': 'inset 0 0 0 1.5px var(--color-accent)',
  },
  components: {
    button: {
      // Icon-only buttons carry aria-label and must keep their zero padding.
      base: {borderRadius: 'var(--radius-full)', ':where(:not([aria-label]))': {paddingInline: 'var(--spacing-4)'}},
      'variant:primary': {':hover': {backgroundColor: 'light-dark(#333336, #D9D9DE)'}}, // stock hover is invisible on black
    },
    'segmented-control': {base: {padding: '2px', borderRadius: 'var(--radius-full)'}},
    'segmented-control-item': {
      base: {borderRadius: 'var(--radius-full)'}, 'size:sm': pill('sm'), 'size:md': pill('md'), 'size:lg': pill('lg'),
      selected: {backgroundColor: 'light-dark(#FFFFFF, #636366)', boxShadow: 'var(--shadow-low)'}, // stock vanishes in dark
    },
    switch: {base: {'--color-background-gray': 'var(--color-track)'}}, // stock off state is dark on dark
    'switch-thumb': {base: {backgroundColor: '#FFFFFF'}, checked: {backgroundColor: 'var(--color-on-accent)'}},
    dialog: {base: {borderRadius: 'var(--radius-page)'}},
  },
});
```

## CSS script

`astryx.css` is 50.3 kB. This keeps only what our components can use (17.9 for the Share sheet) and unwraps the theme's `@scope`,
because a browser without `@scope` would lose every token. A longer version matched the full CSS in screenshots of 20 states; this
one removes less.

```js
// scripts/astryx-css.mjs   Run before dev and build.
//   src/theme/base.gen.css  first load: layer order, reset, our theme without its @scope wrapper
//   src/ui/astryx.gen.css   late chunk: only the rules that the components in src/ui/astryx.ts can use
import {build} from 'vite';
import postcss from 'postcss';
import {readFileSync, writeFileSync} from 'node:fs';
const css = f => postcss.parse(readFileSync(f, 'utf8')), core = 'node_modules/@astryxdesign/core/';
const layers = '@layer reset, astryx-base, astryx-theme;\n';
const theme = css('src/theme/vaninci.css');
theme.walkAtRules('scope', s => { s.walkRules(r => { r.selector = r.selector.replace(/:scope\b/g, ':root'); }); s.replaceWith(s.nodes); });
theme.walkAtRules('layer', a => { if (!a.nodes) a.remove(); });
writeFileSync('src/theme/base.gen.css', layers + css(core + 'src/reset.css') + theme);
const noCss = {name: 'no-css', enforce: 'pre', resolveId: s => (s.endsWith('.css') ? '\0css' : null), load: id => (id === '\0css' ? '' : null)};
const {output} = await build({configFile: false, logLevel: 'error', plugins: [noCss], build: {write: false, minify: false, target: 'esnext',
  rollupOptions: {input: process.argv[2] ?? 'src/ui/astryx.ts', preserveEntrySignatures: 'strict', external: /^react/}}});
// StyleX keeps every class it can apply in the JS as a string, so a class that is not in there is dead.
const words = new Set(output.map(o => o.code ?? '').join(' ').match(/[A-Za-z_][\w-]*/g));
const live = c => (/^x[0-9a-z]+$/.test(c) ? words.has(c) : !c.startsWith('astryx-') || words.has(c) || words.has(c.slice(7)));
const bare = s => s.replace(/:not\((?:[^()]|\([^()]*\))*\)/g, ''); // a dead class inside :not() changes nothing
const base = css(core + 'dist/astryx.css');
base.walkRules(r => {
  if (r.parent.name?.endsWith('keyframes')) return;
  const keep = r.selectors.filter(s => [...bare(s).matchAll(/\.([A-Za-z_][\w-]*)/g)].every(m => live(m[1])));
  if (keep.length) r.selectors = keep; else r.remove();
});
writeFileSync('src/ui/astryx.gen.css', layers + base);
```

## Components

Import from `@astryxdesign/core/<Name>`; the package root costs the same. Each row is that component alone, and they share code:
IconButton after Button is free. `*` is required. `label` is the accessible name. Every value is controlled.

| Component | JS (+ later) | CSS | Use | Props and gotchas |
|---|---|---|---|---|
| Button | 37.9 + 23.2 | 12.1 | late | `label*`, `variant` primary, secondary, ghost, destructive, `size` sm, md, lg, `icon`, `isLoading`, `href`, `clickAction` (async, own spinner). `isDisabled` stays focusable |
| IconButton | 38.0 + 23.2 | same | late | `label*`, `icon*`, `tooltip` |
| ToggleButton | 38.5 + 23.2 | 12.2 | skip | `label*`, `isPressed`, `onPressedChange`. Instead: `<button aria-pressed>` |
| Dialog | 26.2 | 8.5 | late | `isOpen*`, `onOpenChange*`, `width`, `purpose` required, form, info. Native `<dialog>`; Escape and focus return tested |
| DialogHeader | 61.3 + 21.3 with Dialog | 15.9 | late | `title*`, `subtitle`; `onOpenChange` adds the close button |
| TextInput | 73.1 + 20.8 | 14.1 | late | `label*`, `value*`, `onChange(value)`, `status={{type, message}}`, `hasClear`, `onEnter` |
| **Share sheet:** Button, Dialog, DialogHeader, TextInput | 95.7 + 19.3 | 17.9 | late | On phones, Dialog alone with our own input and button is 35 kB |
| Tooltip | 9.2 + 24.8 | 6.5 | late | `content*`, `placement`, `delay` 200. Adds a `display: contents` div. Too heavy for the dock: write our own there |
| Kbd | 6.0 | 4.4 | late | `keys*` as `"mod+z"`. Ctrl in server HTML, ⌘ on a Mac once hydrated |
| Skeleton | 1.5 | 4.4 | skip | `width`, `height`, `radius` none, 0 to 4, rounded, `index` to stagger. Cheap JS, but the page then needs Astryx's base CSS. Instead: a `div` with `--color-skeleton` |
| Badge | 2.2 | 4.8 | skip | `label*`, `variant` neutral, info, success, warning, error and colours. Same reason. Instead: a `span` |
| Avatar | 15.6 + 24.7 | 7.1 | skip | `name`, `src`, `size`; tooltip on by default. We have no accounts |
| TabList, Tab | 42.9 | 9.3 | skip | `value*`, `onChange*`; Tab `value*`, `label*`. Is a nav unless `role="tablist"`. Instead: links or radios |
| SegmentedControl | 93.8 + 7.4 | 9.8 | skip | Instead: radio inputs in a `fieldset` |
| Slider | 84.7 + 22.1 | 10.2 | skip | Instead: `<input type="range">` |
| Switch | 79.0 + 23.0 | 11.7 | skip | Instead: `<input type="checkbox" role="switch">` |
| Popover | 92.0 + 46.2 | 16.1 | skip | Instead: the `popover` attribute |
| DropdownMenu | 119.5 + 89.5 | 20.5 | skip | Instead: `popover` with buttons, or `<select>` |
| Toast | 19.7 + 88.3 | 13.1 | skip | `useToast()`. Instead: one `role="status"` element |

## Loading Astryx late

```tsx
// src/ui/astryx.ts   The ONLY file that imports Astryx components. Never import it from the first screen.
import './astryx.gen.css'; // written by scripts/astryx-css.mjs
export {Button} from '@astryxdesign/core/Button';
export {Dialog, DialogHeader} from '@astryxdesign/core/Dialog';
export {TextInput} from '@astryxdesign/core/TextInput';

// src/ui/Share.tsx   Loaded on intent, see loadShare below.
import {useState} from 'react';
import {Button, Dialog, DialogHeader, TextInput} from './astryx';
export default function Share({onClose, onPublish}: {onClose: () => void; onPublish: (title: string) => Promise<void>}) {
  const [title, setTitle] = useState('');
  return (
    <Dialog isOpen onOpenChange={open => { if (!open) onClose(); }} width={420} purpose="form">
      <DialogHeader title="Share your painting" onOpenChange={onClose} />
      <div style={{display: 'grid', gap: 16, paddingTop: 8}}>
        <TextInput label="Title" value={title} onChange={setTitle} placeholder="Untitled" />
        <Button label="Publish" variant="primary" width="100%" clickAction={() => onPublish(title)} />
      </div>
    </Dialog>
  );
}

// The header, first load. Hover, touch or focus starts the download, so the click feels instant.
const loadShare = () => import('./ui/Share');
const Share = lazy(loadShare);
<button onPointerEnter={loadShare} onFocus={loadShare} onClick={() => setOpen(true)}>Share</button>
{open && <Suspense fallback={null}><Share onClose={() => setOpen(false)} onPublish={publish} /></Suspense>}
```

If a late file fails to download, `lazy` throws, so put an error boundary around Share. `Glass` below already copes on its own.

## Liquid Glass

```tsx
// src/ui/Glass.tsx   Plain CSS glass everywhere. Bent light is added late, on desktop Chromium only.
import {lazy, Suspense, useEffect, useRef, useState, type ReactNode} from 'react';
import './glass.css';
// A decoration must never break the page: if the file does not arrive, draw nothing.
const Lens = lazy(() => import('./GlassLens').catch(() => ({default: () => null})));
const PLAIN = '(prefers-reduced-transparency: reduce), (prefers-contrast: more), (forced-colors: active), (pointer: coarse)';
type Brands = {mobile: boolean; brands: {brand: string}[]};
/** Safari and Firefox have no userAgentData, and neither bends the backdrop. */
function canBend() {
  const ua = (navigator as Navigator & {userAgentData?: Brands}).userAgentData;
  return !!ua && !ua.mobile && ua.brands.some(b => b.brand === 'Chromium') && !matchMedia(PLAIN).matches;
}
export function Glass({children, radius = 26, className = ''}: {children: ReactNode; radius?: number; className?: string}) {
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<{w: number; h: number} | null>(null);
  useEffect(() => {
    if (!canBend()) return;
    const el = box.current!, media = matchMedia(PLAIN);
    // The library measures itself once, so remount it (key below) when the pill changes size.
    const watch = new ResizeObserver(() => {
      const w = el.offsetWidth, h = el.offsetHeight;
      setSize(s => (s && s.w === w && s.h === h ? s : {w, h}));
    });
    const drop = () => { if (media.matches) { watch.disconnect(); setSize(null); } };
    const idle = requestIdleCallback(() => watch.observe(el));
    media.addEventListener('change', drop);
    return () => { cancelIdleCallback(idle); watch.disconnect(); media.removeEventListener('change', drop); };
  }, []);
  return (
    <div ref={box} className={`glass-pill ${className}`} style={{borderRadius: radius}}>
      {size && <Suspense fallback={null}><Lens key={`${size.w}x${size.h}`} {...size} radius={radius} /></Suspense>}
      <div className="glass-body">{children}</div>
    </div>
  );
}

// src/ui/GlassLens.tsx   Its own chunk. Import it only from Glass.tsx.
import type {ReactNode} from 'react';
import LiquidGlass from 'liquid-glass-react';
const STILL = {x: 0, y: 0}; // passing BOTH mouse props stops the library listening to mousemove
export default function GlassLens({w, h, radius}: {w: number; h: number; radius: number}): ReactNode {
  return (
    <div className="glass-lens" aria-hidden="true">
      <LiquidGlass globalMousePos={STILL} mouseOffset={STILL} elasticity={0} padding="0" cornerRadius={radius}
        mode="standard" displacementScale={64} aberrationIntensity={1} blurAmount={0.02} saturation={140}
        style={{position: 'absolute', top: '50%', left: '50%'}}>
        <div style={{width: w, height: h}} />
      </LiquidGlass>
    </div>
  );
}
```
```css
/* src/ui/glass.css   Never call a class of ours "glass": the library's own box uses that name. */
:where(.glass-pill) { position: relative; } /* zero specificity, so a page rule can place the pill */
.glass-pill { color: var(--color-text-primary); background: light-dark(#ffffffb8, #1c1c1eb8);
  -webkit-backdrop-filter: blur(20px) saturate(180%); backdrop-filter: blur(20px) saturate(180%);
  box-shadow: 0 4px 16px #00000029, inset 0 0 0 0.5px light-dark(#ffffff99, #ffffff33); }
.glass-body { position: relative; border-radius: inherit; }
.glass-lens { position: absolute; inset: 0; pointer-events: none; font-size: 0; line-height: 0; }
/* The library's two rim layers use mix-blend-mode, which blinds every backdrop-filter in the same stacking
   context: ours, theirs, and any pill next to them. Remove them and draw the rim on .glass-body. */
.glass-lens > span { display: none !important; }
.glass-lens .glass { box-shadow: 0 4px 16px #00000029 !important; }
/* Only once the lens has really mounted: a backdrop-filter on the parent would leave it nothing to bend. */
.glass-pill:has(> .glass-lens) { background: none; backdrop-filter: none; box-shadow: none; }
.glass-pill:has(> .glass-lens) > .glass-body { background: light-dark(#ffffff94, #1c1c1ea8);
  box-shadow: inset 0 0 0 0.5px light-dark(#ffffffb3, #ffffff33), inset 0 1px 1px light-dark(#ffffff99, #ffffff40); }
@media (prefers-reduced-transparency: reduce), (prefers-contrast: more), (forced-colors: active) {
  .glass-pill { background: var(--color-background-popover); -webkit-backdrop-filter: none; backdrop-filter: none; }
}
```

Use it as `<Glass className="picker" radius={24}>` around real buttons or radios, over the painting.

- **The big bug.** The library's two rim layers use `mix-blend-mode`. That isolates their stacking context, and every
  `backdrop-filter` inside goes blind, even a plain CSS pill next to it. Tested: bare library inside a box with a transform left the
  painting untouched; with the rims off it blurs and bends. `position: fixed` does the same, and so should a z-index.
- **Never fade the pill or its parents.** `opacity` below 1, `filter`, `mask` or another `backdrop-filter` on an ancestor blinds it too.
- By default each mousemove causes a React render, layout reads and 0.2 s transitions. With both mouse props fixed there were no renders,
  and 90 pointer moves over our pill changed nothing in the DOM.
- Its `onClick` sits on a `div` with no role or keyboard, and it forces 20 px text with a shadow. So it gets an empty child, hidden from
  screen readers and pointers, and our real controls sit on top.
- It measures itself once, so the wrapper remounts it when the pill resizes. It reads `navigator` while rendering: never on the server.
- Text on glass: primary colour only. Worst case over pure black or white is 5.0:1; the secondary grey falls to 2:1.
- **Cost.** 420 x 60 px pill over a WebGL canvas repainting every frame, 1280 x 800 at 2x. At 60 Hz nothing dropped a frame: 16.7 ms with
  no pill, with CSS glass and with the lens, p99 16.8. With the GPU deliberately overloaded, CSS glass added about 0.5 ms per frame,
  the fixed library about 1.5, the library with default props 2 to 3. Those runs were noisy (the bare canvas alone ranged from 22 to
  31 ms), so read them as an order of magnitude. At 120 Hz a frame is 8.3 ms, so use one or two pills, not ten.
- **Settings, judged by eye over a Van Gogh style painting:** displacement 64, aberration 1, blur 0.02, saturation 140 keeps the brushwork
  alive inside the glass. For a calmer pill: 48, 1.5, 0.06, 150. Above 100 the colours smear.
- **A way out:** a few lines of SVG in `backdrop-filter: url(#lens) blur(2px)` also bent the painting in my probe, with crisper strokes and
  without the 33 kB. Chromium only as well.

## What I ran, what I only read

- **Ran:** install, all sizes, server render and hydration, theme build and contrast, CSS script, strict type check with TypeScript 7,
  the sample page with Glass and Share in light and dark, clicks and arrow keys through the glass, reduced transparency (also switched on
  while running), the lens file blocked, and the path without `userAgentData` that Safari and Firefox take, simulated in Chrome.
  After that I only reflowed the theme and script lines, and checked that they still produce the same rules.
- **Only read:** anything about real Safari, Firefox or phones. The library's README says neither browser bends light, and its source turns
  the filter off for Firefox. Astryx says it needs Chrome 125, Safari 26 and Firefox 147 for everything; older ones open menus and
  tooltips without placing them. From memory, unchecked: Safari may not report `prefers-reduced-transparency`.
- **Look once in a normal Chrome window:** I only had headless screenshots.
