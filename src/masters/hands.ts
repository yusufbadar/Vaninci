/** The words and pictures of this page. Every fact comes from docs/research/<artist>.md and has its source in the list. */
import type { ArtistId } from '../engine/types.ts'
import type { SketchName } from './drawings.ts'
import type { Cut } from './Sketch.tsx'

export interface Detail { sketch: SketchName; /** the manner that the words are about */ mode: string; cut: Cut; /** says what is in the picture */ alt: string; label: string; /** the subject of the picture before it, so its sketch need not be shown twice */ again?: true }
export interface Hand {
  id: ArtistId
  /** what this hand does to the sketch, beside its painting */
  note: string
  alt: string
  head: string
  text: string
  details: Detail[]
  sources: [title: string, href: string][]
}

export const HANDS: Hand[] = [
  {
    id: 'vangogh',
    note: 'Thick strokes, side by side. They run along the hills, climb the tree and turn around the moon.',
    alt: 'The sketch in the manner of Van Gogh: a dark tree and a small house under a sky of turning blue and yellow strokes.',
    head: 'Van Gogh laid the paint on thick.',
    text: 'One spring he ordered thirty large tubes of white paint and more than twenty of yellow. He told his sister that stars are not simply white. Some are lemon yellow, he wrote, and others pink, green or blue.',
    details: [
      { sketch: 'night', mode: 'saintremy', cut: [520, 40, 460, 197], alt: 'Close up: short thick strokes of yellow and blue circle the moon and a star.', label: 'Strokes turn around the light.' },
    ],
    sources: [
      ['Letter about the stars', 'https://www.webexhibits.org/vangogh/letter/18/W07.htm'],
      ['His paint order, 1888', 'https://www.webexhibits.org/vangogh/letter/18/475.htm'],
    ],
  },
  {
    id: 'leonardo',
    note: 'A page from a notebook. Brown ink, slanting shade, and notes that run backwards.',
    alt: 'The sketch in the manner of Leonardo: the tree and the house in brown ink on old paper, with lines of mirror writing.',
    head: 'Leonardo shaded with his left hand.',
    text: 'So his shading slants from top left to bottom right. His writing runs from right to left. For things far away he set down a rule: if a building is five times as distant, make it five times as blue.',
    details: [
      { sketch: 'cat', mode: 'notebook', cut: [260, 130, 490, 392], alt: 'Close up: the head of a cat in brown ink, shaded with fine lines that all slant the same way.', label: 'Every shadow leans the same way.' },
      { sketch: 'cat', mode: 'notebook', cut: [700, 16, 300, 200], alt: 'Close up: lines of brown handwriting that run from right to left.', label: 'Notes in mirror writing.', again: true },
    ],
    sources: [
      ['His left hand, Getty', 'https://www.getty.edu/news/leonardo-da-vinci-renaissance-lefty/'],
      ['From his notebooks', 'https://www.gutenberg.org/ebooks/5000'],
    ],
  },
  {
    id: 'picasso',
    note: 'Flat planes and black lines. The house shows you its front and its side at once.',
    alt: 'The sketch in the manner of Picasso: a house and a tree of flat planes and thick outlines, under a night sky cut into blue pieces.',
    head: 'Picasso showed two sides at once.',
    text: 'His portrait of Dora Maar shows her face from the front and the side, with eyes of two colours. He kept The Three Dancers for forty years, and liked how the cracks let older colours through.',
    details: [
      { sketch: 'face', mode: 'cubist', cut: [195, 150, 625, 500], alt: 'Close up: a face in bright flat planes, its nose seen from the side and both eyes from the front.', label: 'Nose from the side, eyes from the front.' },
    ],
    sources: [
      ['Dora Maar, in French', 'https://www.museepicassoparis.fr/sites/default/files/2020-01/Fiche_oeuvre_Portrait_Dora_Maar_web.pdf'],
      ['The Three Dancers, Tate', 'https://www.tate.org.uk/art/artists/pablo-picasso-1767/look-beneath-surface-picassos-paintings'],
    ],
  },
  {
    id: 'monet',
    note: 'No outlines. Small touches of colour that only join up when you step back.',
    alt: 'The sketch in the manner of Monet: the house and the tree by a pond at night, in soft broken touches of violet, blue and green.',
    head: 'Monet gave up black.',
    text: 'In 1905 he listed his six colours. None of them was black. He told Lilla Cabot Perry to forget it was a tree and paint little squares and streaks of colour.',
    details: [
      { sketch: 'boat', mode: 'giverny', cut: [150, 420, 700, 300], alt: 'Close up: water made of short level dashes of blue, green and orange.', label: 'Water is a pile of level dashes.' },
    ],
    sources: [
      ['His list of colours', 'https://www.nationalgallery.org.uk/upload/pdf/roy2007.pdf'],
      ['What he told Perry', 'https://lacrank.blogspot.com/2023/05/lilla-cabot-perry-reminiscences-of_8.html'],
    ],
  },
  {
    id: 'michelangelo',
    note: 'Carved, not painted. Cut from a rough block and lit from one side, and even the hill has weight.',
    alt: 'The sketch in the manner of Michelangelo: the tree, the house and the moon carved in marble, standing out from rough stone.',
    head: 'Michelangelo called himself a sculptor.',
    text: 'He signed many letters that way, even while painting the Sistine ceiling. His friend Vasari said he carved as if lifting a figure out of water, nearest parts first. At night he worked with a candle on his paper cap.',
    details: [
      { sketch: 'figure', mode: 'marble', cut: [250, 70, 500, 400], alt: 'Close up: a figure with open arms carved in marble, standing out from roughly cut stone.', label: 'Rising out of rough stone.' },
      { sketch: 'figure', mode: 'fresco', cut: [292, 80, 420, 525], alt: 'The same figure in fresco, in a coloured tunic on pale plaster.', label: 'In fresco.', again: true },
      { sketch: 'figure', mode: 'chalk', cut: [292, 80, 420, 525], alt: 'The same figure drawn in red chalk.', label: 'In red chalk.', again: true },
    ],
    sources: [
      ['His letters, in English', 'https://archive.org/details/michelangeloreco1913mich'],
      ['His carving, in Vasari', 'https://www.gutenberg.org/ebooks/32362'],
    ],
  },
]
