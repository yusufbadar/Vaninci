/**
 * His handwriting, right to left and mirrored. Every letter is a handful of pen strokes: skeletons read point by point
 * from the notes on the back of Getty 86.GG.725, with a second form for the letters he varies. They stand wide apart, on
 * lines three heights of an x from each other; the long s sweeps from line to line, the e is a small c with a dot.
 * The words are plain Italian of our own about light, water, wind and measure, in his spelling. Hold a mirror to them.
 */
import type { Kind } from '../../types.ts'
import { clamp, drift, hash, lerp, small, unit } from './hand.ts'
import { GALL, GOLD, type Ink } from './quill.ts'

/* reading space: x to the right, y up, base line 0, height of an x 1. First the width, then one list of points per stroke.
   A key that ends in 2 is another way he writes the letter; S is the round s that ends a word, P the sign for per. */
const SHAPES: Record<string, string> = {
  a: '.74 .46,.96 .28,.62 .08,.22 .10,.02 .28,.08 .48,.50|.44,.98 .56,.62 .66,.26 .80,.00',
  a2: '.72 .06,.62 .20,.80 .40,.96|.12,.70 .08,.30 .20,.04|.42,.97 .54,.60 .62,.24 .74,.02',
  b: '.66 .12,.86 .42,1.40 .68,1.88 .50,2.02 .26,1.62 .10,.80 .12,.16 .32,-.02 .56,.20 .58,.60 .40,.82 .16,.60',
  c: '.48 .46,.72 .30,.86 .10,.56 .10,.18 .28,.00 .50,.14',
  d: '.70 .50,.72 .16,.86 -.06,1.24 .20,1.74 .58,1.92 .74,1.70 .66,1.20 .54,.62 .48,.00 .44,-.42|.10,.62 .50,.66 .96,.66',
  d2: '.68 .44,.70 .10,.80 .00,1.12 .24,1.50 .56,1.58 .62,1.34 .52,.80 .46,.10 .42,-.30|.14,.60 .50,.64 .92,.62',
  e: '.52 .32,.60 .14,.60 .04,.30 .16,.00 .46,.12|.38,1.00 .48,.94 .54,.80',
  e2: '.54 .38,.84 .16,.70 .04,.30 .20,.00 .50,.12|.12,.42 .32,.54 .42,.82',
  f: '.54 .82,1.62 .64,1.98 .38,1.74 .28,1.00 .24,.00 .20,-1.15|-.12,.66 .28,.68 .86,.76',
  g: '.68 .56,.88 .24,.94 .06,.58 .18,.16 .44,.24 .58,.80|.56,.96 .62,.20 .56,-.70 .24,-1.28 -.14,-1.10 -.08,-.66 .34,-.36 .70,-.22',
  h: '.76 .08,.98 .40,1.56 .60,1.92 .40,2.02 .20,1.50 .14,.70 .12,.00|.14,.44 .40,.94 .64,.74 .62,.20 .38,-.42 .04,-.74 .02,-1.10 .40,-1.22',
  i: '.24 .06,1.00 .10,.40 .14,.00',
  i2: '.28 .02,.88 .12,1.02 .14,.40 .10,.00',
  l: '.40 .10,.78 .44,1.36 .70,1.84 .54,2.04 .30,1.66 .14,.80 .14,.10 .28,-.02 .44,.12',
  l2: '.42 .12,.60 .40,1.20 .62,1.70 .44,1.86 .24,1.50 .12,.70 .16,.08 .42,.06',
  m: '1.38 .02,.80 .14,1.00 .22,.00|.20,.18 .50,.90 .56,.94 .66,.02|.64,.18 .94,.90 1.00,.94 1.10,.10 1.34,.10',
  n: '.80 .02,.80 .14,1.00 .20,.00|.18,.20 .46,.88 .54,.94 .64,.06 .82,.08',
  o: '.60 .34,.98 .10,.76 .04,.32 .24,.00 .48,.18 .56,.60 .40,.90 .24,.96',
  o2: '.62 .32,.90 .08,.62 .06,.18 .26,.00|.26,.94 .50,.84 .60,.46 .46,.10 .24,.00',
  p: '.72 .00,.88 .14,1.06 .16,.40 .10,-.60 .06,-1.55|.16,.62 .40,.98 .64,.78 .62,.28 .38,.02 .14,.12',
  q: '.72 .50,.90 .22,.92 .04,.46 .18,.04 .40,.18 .52,.60|.54,.98 .54,.10 .50,-.90 .46,-1.40',
  q2: '.76 .26,.52 .54,.70 .48,.98 .18,.90 .02,.46 .18,.06|.10,.24 .40,-.52 1.30,-1.20 2.50,-1.30 3.40,-.70',
  r: '.58 .00,.82 .12,1.00 .16,.40 .14,-.02|.16,.38 .32,.84 .44,.98 .58,.84',
  r2: '.54 .02,.84 .14,.98 .22,.70 .20,.02|.22,.62 .50,.98',
  s: '.42 .80,1.34 .72,1.80 .48,2.00 .26,1.66 .22,.80 .16,-.40 .10,-1.40',
  s2: '.46 .86,1.20 .78,1.72 .50,1.90 .28,1.50 .26,.60 .24,-1.20',
  S: '.46 .48,.88 .28,.98 .14,.76 .40,.44 .38,.10 .02,.02',
  t: '.50 .24,1.22 .20,.70 .16,.14 .30,-.02 .46,.10|-.14,.74 .22,.76 .70,.80',
  t2: '.48 .22,1.08 .20,.40 .16,-.26|-.12,.72 .26,.74 .66,.72',
  u: '.80 .02,.88 .12,.98 .12,.24 .24,.02 .54,.72 .58,.90|.60,.98 .62,.24 .80,.04',
  v: '.72 -.90,1.86 -.46,1.82 -.04,1.40 .14,.70 .26,.02|.26,.02 .54,.22 .64,.62 .48,.94 .30,.84',
  z: '.58 .06,.90 .28,1.00 .50,.94 .24,.56 .48,.34 .50,-.10 .22,-.62 .00,-.56',
  P: '.78 .00,.88 .14,1.06 .16,.40 .10,-1.10|.16,.62 .40,.98 .64,.78 .62,.28 .38,.02 .14,.12|-1.10,-.70 -.70,-1.04 .00,-.76 .60,-.38',
  '.': '.42 .16,.50 .26,.44',
}
type Glyph = { w: number; lines: Float32Array[] }
const STEP = 0.2

/** Round the skeleton: nobody writes in corners. */
function smooth(p: number[]): Float32Array {
  const n = p.length / 2, out: number[] = [p[0]!, p[1]!]
  const at = (i: number, c: number) => p[clamp(i, 0, n - 1) * 2 + c]!
  for (let i = 0; i < n - 1; i++) {
    const m = Math.max(2, Math.ceil(Math.hypot(at(i + 1, 0) - at(i, 0), at(i + 1, 1) - at(i, 1)) / STEP))
    for (let k = 1; k <= m; k++) { const t = k / m, f = (c: number) => { const a = at(i - 1, c), b = at(i, c), d = at(i + 1, c), e = at(i + 2, c); return 0.5 * (2 * b + (d - a) * t + (2 * a - 5 * b + 4 * d - e) * t * t + (3 * b - a - 3 * d + e) * t * t * t) }; out.push(f(0), f(1)) }
  }
  return new Float32Array(out)
}
const GLYPHS = new Map<string, Glyph>(Object.entries(SHAPES).map(([k, s]) => { const [w, ...rest] = s.split(' '); return [k, { w: Number(w), lines: rest.join(' ').split('|').map((l) => smooth(l.trim().split(' ').flatMap((q) => q.split(',').map(Number)))) }] }))

const buf = new Float32Array(6 * 256)

/** how far the letters are drawn out, and how often a letter takes its second form */
const BROAD = 1.14, SECOND: Record<string, number> = { q: 0.16, e: 0.12, a: 0.35 }
/** The step from one letter to the next, beyond its own width; u = 0.5 is the mean. */
const after = (c: string, u: number) => (c === 't' || c === 'f' || c === 'r' ? 0.08 : c === 's' ? 0.12 : 0.2) + 0.2 * u
const wide = (word: string) => { let w = 0; for (const c of word) w += (GLYPHS.get(c)?.w ?? 0.5) * BROAD + after(c, 0.5); return w }

export interface Script {
  /** height of an x in board units */
  size: number
  seed: number
  /** 0.6 golden and starved .. 1.6 nearly black */
  ink: number
  mask: number
  /** rise of the line, in units per unit, as it goes to the left */
  slope?: number
  /** the first letter is drawn large */
  initial?: boolean
  /** the second, golden ink */
  gold?: boolean
}

/** Width of a phrase at size 1. */
export function long(text: string): number {
  let w = 0
  for (const word of text.split(' ')) w += wide(word) + (word.length < 3 ? 0.4 : 0.78)
  return w - 0.6
}

/** Write from the right edge toward the left. Stops at a word that would not fit; returns the width it took. */
export function write(ink: Ink, text: string, right: number, base: number, room: number, o: Script): number {
  const { size, seed } = o, slope = o.slope ?? 0, color = o.gold ? GOLD : GALL
  let at = 0, dip = 4 + 18 * unit(seed, 1), wet = 0.3 + 0.6 * unit(seed, 2)
  const words = text.split(' ')
  for (const [k, word] of words.entries()) {
    if (at + wide(word) * size > room) break
    const chars = [...word]
    chars.forEach((ch, i) => {
      const u = (n: number) => unit(seed, k, i, n), g = GLYPHS.get(ch === 's' && i === chars.length - 1 && i > 0 ? 'S' : GLYPHS.has(ch + '2') && u(20) < (SECOND[ch] ?? 0.42) ? ch + '2' : ch)
      if (!g) { at += 0.4 * size; return }
      const first = !!o.initial && !k && !i, z = size * (0.84 + 0.24 * u(1)) * (first ? 1.4 : 1), lean = -0.03 + (u(2) - 0.5) * 0.16, broad = BROAD + (u(4) - 0.5) * 0.3
      // the line wanders by a third of a letter, and no letter stands quite on it
      const lift = ((u(3) - 0.5) * 0.16 + (drift(at / size / 5, seed) - 0.5) * 0.35) * size
      // the pen runs dry over a dozen letters and more, and is dipped again
      if (--dip < 0) { dip = 12 + 16 * u(5); wet = 1 }
      wet = Math.max(0, wet - 0.055)
      const load = o.ink * (0.7 + 1.4 * wet * wet) * (u(6) < 0.08 ? 1.7 : 0.8 + 0.4 * u(7)), tall = 0.88 + 0.34 * u(16)
      for (const [q, l] of g.lines.entries()) {
        const n = l.length / 2, dx = (u(8 + q) - 0.5) * 0.08, dy = (u(12 + q) - 0.5) * 0.1, press = 0.85 + 0.3 * u(30 + q)
        for (let m = 0; m < n; m++) {
          const x = l[m * 2]!, y = l[m * 2 + 1]!, a = Math.max(0, m - 1) * 2, b = Math.min(n - 1, m + 1) * 2, tx = l[b]! - l[a]!, ty = l[b + 1]! - l[a + 1]!, t = Math.hypot(tx, ty) || 1
          // a quill cut broad: full on the way down, thin across, thinner still on the way up
          const flat = Math.abs((ty / t) * 0.92 - (tx / t) * 0.3), X = (x + dx + lean * y) * broad * z, Y = (y + dy) * z * (y > 1.1 ? tall : 1), end = Math.min(m, n - 1 - m) / 1.4
          const k6 = m * 6, px = right - at - X, py = base - Y - lift - (at + X) * slope
          buf[k6] = px; buf[k6 + 1] = py; buf[k6 + 2] = px; buf[k6 + 3] = py
          buf[k6 + 4] = size * 0.122 * (first ? 1.2 : 1) * (0.56 + 0.5 * flat) * (ty < 0 ? 1 : 0.66) * lerp(0.8, 1, clamp(end)) * press; buf[k6 + 5] = load * (0.78 + 0.42 * (m / n))
        }
        ink.line(buf, n, small(hash(seed, k, i, q)), color, o.mask, 0.05)
      }
      at += (g.w * broad * (first ? 1.35 : 1) + after(ch, u(9))) * size
    })
    // short words run into the next one; now and then a raised dot stands between two groups of words
    const u = (n: number) => unit(seed, k, n, 77)
    if (chars.length < 3 && u(1) < 0.6) at += 0.14 * size
    else if (u(2) < 0.38) { at += 0.45 * size; if (k < words.length - 1 && at + 2 * size < room) dot(right - at, base - 0.46 * size - at * slope); at += 0.62 * size } else at += (0.42 + 0.35 * u(3)) * size
  }
  function dot(x: number, y: number) { for (let i = 0; i < 2; i++) { buf[i * 6] = buf[i * 6 + 2] = x - i * 0.05 * size; buf[i * 6 + 1] = buf[i * 6 + 3] = y + i * 0.04 * size; buf[i * 6 + 4] = size * 0.1; buf[i * 6 + 5] = o.ink * 1.2 } ink.line(buf, 2, small(hash(seed, x)), color, o.mask, 0.05) }
  return at
}

/** What he fills the rest of a last line with: the pen runs on, trembles, throws up a peak or two and runs out. */
export function flourish(ink: Ink, x: number, y: number, wideness: number, size: number, load: number, mask: number, seed: number, gold = false) {
  const n = Math.max(8, Math.min(240, Math.ceil(wideness / 2.2))), u = (k: number) => unit(seed, k), peaks = [0.02 + 0.02 * u(1), 0.09 + 0.02 * u(2), 0.56 + 0.1 * u(3), 0.66 + 0.1 * u(4)], w = 0.42 * size / wideness
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1), k = i * 6
    let h = 0.10 * Math.sin(t * wideness / size * 2.1 + 6 * u(5)) * (0.4 + drift(t * 5, seed))
    peaks.forEach((p, q) => { const d = (t - p) / w; h += (q ? 0.78 : 0.95) * (0.8 + 0.4 * u(6 + q)) * Math.exp(-d * d * 1.6) })
    buf[k] = buf[k + 2] = x - wideness * t; buf[k + 1] = buf[k + 3] = y - h * size * 0.9
    buf[k + 4] = size * 0.085 * (0.7 + 0.5 * drift(t * 9, seed + 1)) * Math.min(1, (1 - t) * 9 + 0.25); buf[k + 5] = load * (1.1 - 0.5 * t)
  }
  ink.line(buf, n, small(seed), gold ? GOLD : GALL, mask, 0.08)
}

/** A quick level stroke, a little bowed: overlines, dashes that fill a line, crossings-out. */
export function bar(ink: Ink, x: number, y: number, dx: number, w: number, load: number, mask: number, seed: number, gold = false) {
  const n = Math.max(3, Math.min(200, Math.ceil(Math.abs(dx) / 7) + 2)), bow = (unit(seed, 1) - 0.35) * Math.min(4, Math.abs(dx) * 0.05)
  for (let i = 0; i < n; i++) { const t = i / (n - 1), k = i * 6, X = x + dx * t, Y = y - bow * Math.sin(Math.PI * t) + (drift(t * 4, seed) - 0.5) * 1.2; buf[k] = buf[k + 2] = X; buf[k + 1] = buf[k + 3] = Y; buf[k + 4] = w * (0.8 + 0.4 * drift(t * 5, seed + 1)) * Math.min(1, 0.6 + (1 - t) * 4); buf[k + 5] = load }
  ink.line(buf, n, small(seed), gold ? GOLD : GALL, mask, 0.12)
}

/* ------------------------------------------------------------------ what he notes down */

const ANY = [
  'guarda come lacqua torna sopra se', 'la ombra cresce dove il lume manca', 'ogni cosa che si move lascia segno', 'disegna prima il moto e poi la forma', 'laria si fa piu chiara da lontano', 'e quanto piu lontano piu azurro pare',
  'il lume entra da la parte sinistra', 'la linea non e corpo ma confine', 'prova di novo con la penna larga', 'misura da la base insino a la cima', 'questa parte e meza de laltra', 'la terza parte resta tutta in ombra',
  'fa che le parti rispondino al tutto', 'e qui si volge e quivi si riposa', 'domanda perche il cielo pare azurro', 'il tondo piglia lume dintorno', 'nota la curva che fa il vento', 'le foglie prese dal sole son chiare',
  'vedi se la cosa pende o sta dritta', 'fa esperienza con acqua e con sabbia', 'ricordati di misurare lombra', 'da n a m sono dua parti equali', 'la mano segue quel che locchio vede', 'chi guarda bene disegna bene',
  'il moto nasce dal peso e dal vento', 'ogni parte vuole il suo loco', 'el centro sta dove le linee passano', 'piglia il compasso e fa el cerchio', 'ogni lume fa la sua ombra', 'e questo si prova per la figura',
  'e se tu di che non si vede guarda', 'fallo grande e poi fallo piccolo', 'la forza cresce e poi si perde', 'e cosi va di grado in grado', 'fa che tu guardi ogni giorno el cielo', 'nessuna foglia somiglia a laltra',
]
const OF: Partial<Record<Kind, string[]>> = {
  face: ['dal mento al naso e la terza parte', 'locchio sta nel mezo de la testa', 'la fronte e tanto alta quanto el naso', 'chi ride move tutte le guance', 'fa che lombra si perda come fumo'],
  figure: ['tanto apre lomo le braccia quanto e alto', 'el piede e la settima parte', 'chi camina cade e si ripiglia', 'el peso sta sopra el piede fermo'],
  house: ['la porta sia alta due volte larga', 'el tetto pende perche lacqua corra', 'fa la casa verso mezo giorno', 'la finestra piglia lume dal cielo'],
  castle: ['le torre sian tonde e non quadre', 'el muro grosso quattro braccia'],
  boat: ['la vela piglia el vento da lato', 'el legno va dove el timone vole', 'lacqua si serra dietro a la barca'],
  tree: ['tutti li rami insieme fan el tronco', 'le foglie voltano la faccia al cielo', 'el ramo si parte dove fu la foglia'],
  conifer: ['tutti li rami insieme fan el tronco', 'le foglie voltano la faccia al cielo'], palm: ['le foglie voltano la faccia al cielo', 'el tronco sta torto per el vento'],
  sun: ['el sole non si move', 'el sole scalda e non e colorito', 'li razi vanno per linea retta'], moon: ['la luna non ha lume da se', 'el lume cinereo vien da la terra'], star: ['le stelle son lumi lontanissimi', 'le stelle si veggon di notte sola'],
  mountain: ['li monti lontani paiono azurri', 'lacqua rode el monte e fa la valle', 'li nichi si trovan sopra li monti'], hill: ['li monti lontani paiono azurri'],
  water: ['londa fuge el loco dove nasce', 'lacqua che corre fa ritrosi', 'onda chiama onda e mai non posa'], cloud: ['li nuvoli si fan daria umida', 'el nuvolo pesa e pur non cade'], rain: ['la goccia cade tonda per laria'],
  bird: ['luccello sta sopra laria densa', 'lala batte contra el vento', 'chi vola non pesa a la terra'], butterfly: ['quattro ale e ciascuna da se', 'lala batte contra el vento'],
  fish: ['el pesce fuge con un sol colpo', 'la coda spigne lacqua indietro'], cat: ['el gatto si volge e cade in piedi', 'la schiena e un arco che si scarica'], dog: ['el cane sente prima che veda', 'la coda dice quel che la bocca tace'],
  flower: ['cinque foglie fan la rosa', 'el fiore si volge verso el sole', 'el gambo beve da la radice'], mushroom: ['nasce in una notte sotto la foglia'], apple: ['el pomo cade diritto al centro', 'el lustro sta dove locchio el vede'], vase: ['el vaso si misura per el suo voto', 'la bocca sia meza del corpo'], cup: ['el vaso si misura per el suo voto'],
  car: ['carro che va da se senza cavalli', 'le rote sian tutte equali'], bicycle: ['dua rote e un omo in equilibrio', 'chi corre non cade'], airplane: ['machina che va sopra laria', 'lomo volera e sara maraviglia'], balloon: ['laria calda va sempre in alto'],
  heart: ['el core e un vaso che mai non posa', 'nel core lacqua fa ritrosi'], umbrella: ['la tela tesa trattiene laria', 'laria sotto sostiene el peso'], candle: ['la fiamma mangia laria intorno', 'el fumo va in alto torcendosi'], guitar: ['la corda tesa risona con laltra'], eye: ['locchio e finestra de lanima', 'la luce entra e si volta'], lightning: ['la saetta non va mai diritta'], rainbow: ['larco nasce da la goccia e dal sole'],
}
export const NAMES: Partial<Record<Kind, string>> = {
  face: 'testa', figure: 'omo', house: 'casa', castle: 'rocca', boat: 'barca', tree: 'albero', conifer: 'pino', palm: 'palma', sun: 'sole', moon: 'luna', star: 'stella', mountain: 'monte', hill: 'colle', water: 'acqua', cloud: 'nuvolo', rain: 'pioggia', bird: 'uccello', butterfly: 'farfalla', fish: 'pesce', cat: 'gatto', dog: 'cane', rabbit: 'lepre', horse: 'cavallo', bear: 'orso', elephant: 'liofante', duck: 'anitra', snail: 'lumaca', chair: 'scranna', table: 'tavola', tent: 'padiglion', campfire: 'foco', cake: 'torta', icecream: 'neve',
  flower: 'fiore', mushroom: 'fungo', apple: 'pomo', vase: 'vaso', cup: 'coppa', car: 'carro', bicycle: 'rota', airplane: 'volo', balloon: 'laria', heart: 'core', umbrella: 'ombra', candle: 'lume', guitar: 'lira', eye: 'occhio', lightning: 'saetta', rainbow: 'larco', snowman: 'neve', path: 'via', fence: 'siepe',
}

/** A line of a note: what the page is about first, then whatever else was on his mind. Fixed by block and line. */
export function phrase(block: number, line: number, about: Kind | undefined, seed: number): string {
  const own = about ? OF[about] : undefined
  if (own && block % 2 === 0 && line < own.length) return own[(line + block) % own.length]!
  const k = hash(seed, 71) % ANY.length
  return ANY[(k + block * 9 + line * 5) % ANY.length]!
}
