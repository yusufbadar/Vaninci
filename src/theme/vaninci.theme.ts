/**
 * Vaninci in Astryx's language, for the Astryx components we load late (dialogs, fields, buttons).
 * Same values as src/styles/tokens.css. After a change: npm run theme
 */
import { defineTheme } from '@astryxdesign/core/theme'

const face = 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI Variable", "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif'
const enter = 'cubic-bezier(0.24, 1, 0.4, 1)'
type Pair = [light: string, dark: string]
const ink: Pair = ['#111111', '#F5F5F7'], onInk: Pair = ['#FFFFFF', '#161617'], raised: Pair = ['#FFFFFF', '#252527']
const muted: Pair = ['#5F5F5F', '#A8A8AE'], off: Pair = ['#8C8C8C', '#7C7C82'], fill: Pair = ['#EBEBEB', '#303033'], press: Pair = ['#DEDEDE', '#404044']
const edge: Pair = ['#858585', '#85858B'], rule: Pair = ['#D9D9D9', '#3A3A3D'], error: Pair = ['#C2261D', '#FF7A6E']

export const vaninciTheme = defineTheme({
  name: 'vaninci',
  typography: { scale: { base: 14, ratio: 1.15 } },
  motion: { fast: 120, medium: 220, slow: 420, ratio: 0.75 },
  tokens: {
    '--font-family-body': face, '--font-family-heading': face,
    '--font-size-lg': '1.0625rem', '--font-size-xl': '1.25rem',
    '--text-body-leading': '1.4286', '--text-label-leading': '1.4286', '--text-supporting-leading': '1.3333',
    '--text-heading-2-leading': '1.3', '--text-heading-3-leading': '1.3',
    '--color-accent': ink, '--color-on-accent': onInk, '--color-accent-muted': fill, '--color-neutral': fill,
    '--color-text-primary': ink, '--color-text-secondary': muted, '--color-text-disabled': off, '--color-text-accent': ink,
    '--color-icon-primary': ink, '--color-icon-secondary': muted, '--color-icon-disabled': off, '--color-icon-accent': ink,
    '--color-background-body': raised, '--color-background-surface': raised, '--color-background-card': raised, '--color-background-popover': raised,
    '--color-background-muted': fill, '--color-background-inverted': ink, '--color-background-error-inverted': error,
    '--color-overlay': ['#00000066', '#00000099'], '--color-overlay-hover': ['#0000000D', '#FFFFFF14'], '--color-overlay-pressed': ['#0000001A', '#FFFFFF24'],
    '--color-tint-hover': ink, '--color-border': rule, '--color-border-emphasized': rule, '--color-border-control': edge, '--color-track': press, '--color-skeleton': fill,
    '--color-error': error, '--color-on-error': onInk, '--color-error-muted': ['#C2261D14', '#FF7A6E29'], '--color-text-error': error, '--color-on-error-muted': error,
    '--color-info': ink, '--color-on-info': onInk, '--color-info-muted': fill, '--color-text-info': ink, '--color-on-info-muted': ink,
    '--color-success': ink, '--color-on-success': onInk, '--color-success-muted': fill, '--color-text-success': ink, '--color-on-success-muted': ink,
    // the library's own warning is gold; nothing here is
    '--color-warning': ink, '--color-on-warning': onInk, '--color-warning-muted': fill, '--color-text-warning': ink, '--color-on-warning-muted': ink,
    '--radius-inner': '8px', '--radius-element': '10px', '--radius-container': '14px', '--radius-page': '24px',
    '--size-element-sm': '32px', '--size-element-md': '36px', '--size-element-lg': '44px',
    '--focus-outline-width': '2px', '--focus-outline-offset': '2px', '--focus-outline-color': ['#0071E3', '#2997FF'],
    '--shadow-high': '0 1px 2px light-dark(#00000014, #00000000), 0 8px 24px light-dark(#0000001F, #00000080), 0 0 0 1px light-dark(#00000000, #FFFFFF1A)',
    '--ease-standard': enter, '--ease-entrance': enter, '--ease-move': 'cubic-bezier(0.4, 0, 0.6, 1)',
  },
  components: {
    button: {
      base: { borderRadius: 'var(--radius-full)', ':where(:not([aria-label]))': { paddingInline: '20px' } },
      'variant:primary': { ':hover': { backgroundColor: 'light-dark(#2A2A2A, #FFFFFF)' } },
      'variant:secondary': { backgroundColor: 'transparent', boxShadow: 'inset 0 0 0 1px light-dark(#858585, #85858B)' },
    },
    dialog: { base: { borderRadius: 'var(--radius-page)' } },
  },
})
