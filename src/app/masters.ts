/**
 * Who paints here. The interface knows names and paints from this file, so it can show them before the
 * painter's own code has arrived. tests/masters.test.ts keeps it in step with src/engine/styles.
 */
import type { ArtistId } from '../engine/types.ts'

export interface Master {
  id: ArtistId
  name: string
  short: string
  /** `moves`: sky, water or light go on by themselves, so there is something to hold still */
  modes: { id: string; name: string; note: string; moves?: true }[]
  /** eleven paints he really used, named. Before them the visitor's own pencil. */
  paints: [name: string, hex: number][]
  /** shown while a painting is on its way */
  ground: string
}

export const MASTERS: Master[] = [
  {
    id: 'vangogh', name: 'Vincent van Gogh', short: 'Van Gogh', ground: '#8ea4a4',
    modes: [
      { id: 'saintremy', name: 'Swirling sky', note: 'Rolling skies and thick, turning strokes', moves: true },
      { id: 'arles', name: 'Bold colour', note: 'Yellow light, straight strokes, thick outlines', moves: true },
      { id: 'reed', name: 'Reed pen', note: 'Brown ink on paper, all dots and dashes', moves: true },
    ],
    paints: [['Pencil black', 0x111111], ['Prussian blue', 0x17375e], ['Ultramarine', 0x2b3fa0], ['Cobalt blue', 0x3f7cc0], ['Viridian', 0x1f7a5c], ['Emerald green', 0x58b368], ['Zinc white', 0xf6f4ea], ['Chrome yellow', 0xf3c11b], ['Red lead', 0xe8772e], ['Vermilion', 0xd63f26], ['Red lake', 0xc73e63], ['Ochre', 0xb07d3a]],
  },
  {
    id: 'leonardo', name: 'Leonardo da Vinci', short: 'Leonardo', ground: '#cdb58a',
    modes: [
      { id: 'notebook', name: 'Notebook', note: 'Brown ink on old paper, notes in mirror writing' },
      { id: 'sfumato', name: 'Oil painting', note: 'Thin veils of colour, edges that melt like smoke' },
      { id: 'silverpoint', name: 'Silverpoint', note: 'Fine metal lines on blue paper, lit with white' },
    ],
    paints: [['Pencil black', 0x111111], ['Iron gall ink', 0x4a3524], ['Lapis lazuli', 0x27479b], ['Azurite', 0x3f79a8], ['Verdigris', 0x2f8f7a], ['Green earth', 0x57a06b], ['Lead white', 0xf4efe2], ['Lead-tin yellow', 0xf0cf52], ['Ochre', 0xc8923c], ['Red chalk', 0xb0492f], ['Vermilion', 0xd0402a], ['Red lake', 0x9f2b42]],
  },
  {
    id: 'picasso', name: 'Pablo Picasso', short: 'Picasso', ground: '#d8c4a0',
    modes: [
      { id: 'cubist', name: 'Cubist', note: 'Bold flat planes, black lines, two views of one face' },
      { id: 'blue', name: 'Blue Period', note: 'Quiet figures in a few deep blues' },
      { id: 'analytic', name: 'Early Cubist', note: 'Everything broken into small ochre and grey facets' },
    ],
    paints: [['Pencil black', 0x111111], ['Prussian blue', 0x1c3f66], ['Cobalt blue', 0x2f62b8], ['Cerulean blue', 0x4f9ccb], ['Emerald green', 0x2f9a62], ['Violet', 0x7350a3], ['White', 0xffffff], ['Lemon yellow', 0xf6d62e], ['Orange', 0xec7a2c], ['Cadmium red', 0xd8351f], ['Rose', 0xe99aa6], ['Ochre', 0xc7924a]],
  },
  {
    id: 'monet', name: 'Claude Monet', short: 'Monet', ground: '#b9c4bf',
    modes: [
      { id: 'giverny', name: 'Water garden', note: 'Garden and pond in full light', moves: true },
      { id: 'sunrise', name: 'Sunrise', note: 'Harbour fog, one burning sun', moves: true },
      { id: 'haystack', name: 'Winter sunset', note: 'Pink light on snow, blue shadows', moves: true },
    ],
    paints: [['Pencil black', 0x111111], ['Ultramarine', 0x3547a8], ['Cobalt blue', 0x4b86c8], ['Cobalt violet', 0x9a78bd], ['Viridian', 0x1f8a6c], ['Emerald green', 0x5fae8a], ['Lead white', 0xf7f3e6], ['Cadmium yellow', 0xf5c92c], ['Cadmium orange', 0xee8a36], ['Vermilion', 0xdf4a32], ['Madder lake', 0xc04a72], ['Ochre', 0xc39a50]],
  },
  {
    id: 'michelangelo', name: 'Michelangelo Buonarroti', short: 'Michelangelo', ground: '#b9b5ac',
    modes: [
      { id: 'marble', name: 'Marble', note: 'Your drawing, carved in white and coloured stone', moves: true },
      { id: 'fresco', name: 'Fresco', note: 'Solid bodies on fresh plaster, changing colours' },
      { id: 'chalk', name: 'Red chalk', note: 'A study sheet with curved hatching' },
    ],
    paints: [['Pencil black', 0x111111], ['Lapis lazuli', 0x2f549f], ['Smalt', 0x6d8fbd], ['Green earth', 0x6c9470], ['Verdigris', 0x4fa078], ['Morellone', 0x7d4a68], ['Lime white', 0xf6f1e4], ['Giallorino', 0xf0ce5a], ['Yellow ochre', 0xd69c3c], ['Red ochre', 0xb4502f], ['Vermilion', 0xd84a30], ['Umber', 0x6b4b33]],
  },
]

export const master = (id: string): Master => MASTERS.find((m) => m.id === id) ?? MASTERS[0]!
export const modeOf = (m: Master, id: string | undefined) => m.modes.find((x) => x.id === id) ?? m.modes[0]!
export const css = (n: number) => '#' + n.toString(16).padStart(6, '0')
