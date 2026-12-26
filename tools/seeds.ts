/**
 * Writes server/seeds.json: the drawings that hang in a new gallery before the first visitor has published.
 * They are ours, signed as ours, and made of the same marks a visitor makes. In the order they should be seen.
 *
 *   node tools/seeds.ts            write the file
 *   npm run shot -- --seeds        paint them all on one sheet, each as it will hang
 */
import { writeFileSync } from 'node:fs'
import path from 'node:path'
import { MASTERS } from '../src/app/masters.ts'
import { pack } from '../src/engine/codec.ts'
import type { ArtistId, Mark } from '../src/engine/types.ts'
import { sketcher } from './hand.ts'

type Hand = ReturnType<typeof sketcher>
interface Seed { title: string; artist: ArtistId; mode: string; imagination?: number; draw: (h: Hand, paint: (name: string) => number) => (Mark | Mark[])[] }

const SEEDS: Seed[] = [
  {
    title: 'The night over our village', artist: 'vangogh', mode: 'saintremy',
    draw: (h, c) => {
      const yellow = { c: c('Chrome yellow') }
      return [
        h.curve([10, 618, 150, 572, 320, 600, 500, 566, 680, 596, 850, 560, 990, 588]),
        h.house(430, 588, 130, 92, { chimney: true }), h.house(640, 594, 100, 70), h.house(800, 578, 112, 80, { window: false }),
        h.curve([172, 690, 138, 560, 158, 400, 206, 210, 240, 380, 268, 560, 236, 692, 176, 688]),
        h.oval(838, 178, 70, 66, yellow, -2.3, 4.2), h.curve([794, 124, 836, 150, 846, 196, 806, 236], yellow),
        ...[[360, 120, 20], [510, 210, 16], [640, 100, 19], [420, 290, 13], [700, 260, 14]].map(([x, y, k]) => h.twinkle(x!, y!, k!, yellow)),
      ]
    },
  },
  {
    title: 'Nobody looks like this', artist: 'picasso', mode: 'cubist',
    draw: (h, c) => [
      h.oval(500, 350, 182, 226),
      h.oval(428, 300, 38, 24), h.oval(430, 302, 9, 10), h.oval(574, 292, 40, 27), h.oval(572, 296, 9, 10),
      h.curve([392, 252, 430, 234, 468, 250]), h.curve([536, 240, 578, 220, 618, 246]),
      h.line([502, 296, 474, 398, 520, 402]),
      h.curve([420, 462, 470, 494, 530, 492, 588, 452], { c: c('Cadmium red') }), h.curve([428, 464, 500, 470, 584, 454], { c: c('Cadmium red') }),
      h.curve([330, 300, 316, 190, 400, 108, 510, 92, 620, 118, 684, 210, 676, 310]),
      h.line([446, 570, 440, 640, 250, 720, 212, 798]), h.line([560, 568, 568, 640, 750, 712, 800, 798]),
    ],
  },
  {
    title: 'Boats at six in the morning', artist: 'monet', mode: 'sunrise',
    draw: (h, c) => [
      h.line([12, 430, 500, 424, 990, 432], { c: c('Cobalt blue') }),
      h.oval(690, 250, 44, 43, { c: c('Cadmium orange') }),
      h.curve([260, 556, 296, 606, 430, 610, 492, 552, 262, 556]), h.line([378, 552, 382, 318]), h.line([390, 330, 474, 532, 392, 536, 389, 332]),
      h.curve([640, 494, 662, 522, 744, 524, 776, 492, 642, 494]), h.line([706, 492, 708, 372]), h.line([714, 380, 762, 480, 714, 482, 713, 380]),
      h.wave(90, 690, 420, 8, 66, { c: c('Cobalt blue') }), h.wave(560, 660, 900, 8, 62, { c: c('Cobalt blue') }),
    ],
  },
  {
    title: 'Hard to say', artist: 'michelangelo', mode: 'marble',
    draw: (h, c) => [h.curve([500, 640, 360, 520, 250, 390, 262, 250, 372, 190, 470, 236, 502, 322, 540, 232, 640, 186, 744, 252, 748, 392, 640, 526, 498, 642], { c: c('Red ochre'), s: 7 })],
  },
  {
    title: 'It was supposed to fly', artist: 'leonardo', mode: 'notebook',
    draw: (h) => [
      h.curve([300, 470, 400, 420, 540, 420, 660, 462, 760, 470, 660, 520, 520, 548, 390, 528, 302, 474]),
      h.oval(278, 446, 46, 42), h.oval(264, 436, 6, 6), h.line([236, 440, 188, 458, 238, 466]),
      h.curve([430, 432, 470, 300, 580, 180, 720, 120, 700, 240, 640, 350, 580, 440]), h.curve([470, 420, 540, 320, 640, 220]), h.curve([520, 428, 590, 350, 670, 280]),
      h.line([758, 470, 850, 430, 836, 482, 862, 524, 758, 474]),
      h.line([470, 546, 462, 604]), h.line([520, 546, 530, 602]),
    ],
  },
  {
    title: 'The bridge at the end of the garden', artist: 'monet', mode: 'giverny',
    draw: (h, c) => {
      const green = { c: c('Viridian') }, pink = { c: c('Cobalt violet') }
      return [
        h.curve([120, 500, 300, 420, 500, 392, 700, 420, 884, 502], green), h.curve([124, 548, 300, 474, 500, 446, 700, 474, 880, 548], green),
        ...[240, 370, 500, 630, 762].map((x) => h.line([x, 446 - 34 * Math.cos((x - 500) / 330), x + 1, 404 - 60 * Math.cos((x - 500) / 330)], green)),
        h.curve([122, 440, 300, 362, 500, 334, 700, 360, 880, 440], green),
        h.wave(90, 640, 470, 9, 70, { c: c('Cobalt blue') }), h.wave(520, 700, 930, 9, 74, { c: c('Cobalt blue') }),
        h.oval(300, 720, 52, 16, green), h.oval(690, 630, 46, 14, green), h.oval(302, 706, 14, 11, pink), h.oval(690, 618, 13, 10, pink),
      ]
    },
  },
  {
    title: 'Everyone I know', artist: 'picasso', mode: 'cubist',
    draw: (h, c) => [
      h.line([14, 640, 480, 632, 988, 642], { c: c('Emerald green') }),
      h.person(200, 636, 330, { face: true, arms: 0.4, hat: true }), h.person(400, 634, 300, { face: true, hair: true, dress: true, arms: 0.2 }), h.person(580, 636, 180, { face: true, arms: 0.8 }), h.person(716, 638, 128, { face: true, arms: 0.9 }),
      h.oval(840, 160, 58, 56, { c: c('Lemon yellow') }), h.rays(840, 160, 80, 116, 9, { c: c('Lemon yellow') }),
    ],
  },
  {
    title: 'Sunflowers', artist: 'vangogh', mode: 'arles',
    draw: (h, c) => {
      const yellow = { c: c('Chrome yellow') }, green = { c: c('Viridian') }
      const flower = (x: number, y: number, k: number) => [h.oval(x, y, k * 0.42, k * 0.4, { c: 0x6b4423 }), ...Array.from({ length: 9 }, (_, i) => { const a = (i / 9) * 6.283, X = (d: number, e: number) => x + Math.cos(a + e) * k * d, Y = (d: number, e: number) => y + Math.sin(a + e) * k * d; return h.curve([X(0.44, -0.26), Y(0.44, -0.26), X(0.82, -0.2), Y(0.82, -0.2), X(1.04, 0), Y(1.04, 0), X(0.82, 0.2), Y(0.82, 0.2), X(0.44, 0.26), Y(0.44, 0.26)], yellow) })]
      return [
        h.line([12, 664, 500, 658, 990, 666]),
        h.curve([400, 500, 382, 590, 420, 700, 580, 702, 622, 590, 602, 500]), h.line([396, 500, 606, 498]),
        h.curve([470, 498, 440, 420, 372, 340], green), h.curve([502, 498, 506, 380, 510, 280], green), h.curve([540, 498, 580, 420, 646, 350], green),
        flower(350, 280, 92), flower(512, 190, 100), flower(676, 296, 90),
      ]
    },
  },
  {
    title: 'My cat, undefeated', artist: 'michelangelo', mode: 'marble',
    draw: (h) => [
      h.oval(500, 300, 138, 118),
      h.line([392, 236, 372, 108, 462, 188]), h.line([540, 188, 628, 104, 610, 232]),
      h.oval(448, 288, 17, 21), h.oval(552, 286, 17, 21), h.line([486, 330, 516, 330, 500, 348, 487, 331]), h.curve([500, 348, 484, 372, 460, 366]), h.curve([500, 348, 518, 372, 542, 364]),
      h.line([410, 336, 316, 320]), h.line([410, 350, 314, 356]), h.line([590, 334, 684, 316]), h.line([590, 350, 688, 354]),
      h.curve([430, 404, 372, 520, 358, 660, 384, 744, 500, 752, 616, 744, 644, 660, 628, 520, 572, 402]),
      h.curve([632, 716, 740, 730, 800, 660, 772, 570, 726, 560]),
      h.line([462, 748, 460, 640]), h.line([538, 748, 540, 642]),
    ],
  },
  {
    title: 'A lady who would not smile', artist: 'leonardo', mode: 'sfumato',
    draw: (h) => [
      h.oval(500, 300, 132, 168),
      h.oval(448, 280, 24, 12), h.oval(552, 280, 24, 12), h.oval(450, 281, 7, 8), h.oval(553, 281, 7, 8),
      h.curve([500, 290, 492, 340, 484, 358, 508, 364]), h.line([462, 404, 500, 408, 540, 403]),
      h.curve([500, 118, 392, 150, 352, 260, 344, 400, 330, 520]), h.curve([502, 118, 612, 150, 650, 262, 654, 400, 672, 520]),
      h.curve([444, 460, 440, 520, 330, 562, 250, 640, 214, 796]), h.curve([556, 460, 562, 520, 672, 560, 752, 640, 790, 796]),
      h.curve([360, 556, 430, 622, 566, 624, 644, 554]),
    ],
  },
  {
    title: 'Snow, finally', artist: 'monet', mode: 'haystack',
    draw: (h, c) => [
      h.curve([12, 610, 260, 590, 520, 606, 760, 588, 990, 604]),
      h.oval(620, 590, 100, 92), h.oval(622, 442, 72, 66), h.oval(622, 334, 50, 48),
      h.line([572, 296, 674, 292]), h.line([590, 294, 588, 226, 654, 224, 656, 292]),
      h.oval(606, 326, 4, 4), h.oval(640, 324, 4, 4), h.line([624, 338, 672, 346, 626, 350], { c: c('Cadmium orange') }), h.curve([600, 356, 620, 366, 642, 356]),
      h.line([552, 430, 462, 380]), h.line([692, 430, 780, 372]),
      h.house(170, 602, 170, 118, { chimney: true }),
      h.oval(840, 180, 46, 45, { c: c('Cadmium orange') }),
    ],
  },
  {
    title: 'Hello up there', artist: 'michelangelo', mode: 'fresco',
    draw: (h, c) => [
      h.curve([12, 690, 300, 676, 640, 692, 990, 680], { c: c('Green earth') }),
      h.person(420, 684, 500, { face: true, arms: 1.1 }),
      h.oval(790, 170, 62, 60, { c: c('Giallorino') }), h.rays(790, 170, 86, 124, 9, { c: c('Giallorino') }),
      h.curve([110, 210, 130, 160, 190, 150, 220, 120, 280, 130, 300, 170, 350, 180, 340, 222, 230, 230, 112, 214]),
    ],
  },
  {
    title: 'Blue evening', artist: 'picasso', mode: 'blue',
    draw: (h, c) => [
      h.line([12, 520, 500, 516, 990, 522]),
      h.person(380, 740, 470, { face: true, arms: -0.6, hat: true }),
      h.oval(760, 180, 62, 60, { c: c('White') === 0xffffff ? c('Lemon yellow') : c('White') }, -2.3, 4.2), h.curve([720, 132, 762, 158, 772, 198, 734, 236], { c: c('Lemon yellow') }),
      h.curve([640, 574, 668, 616, 790, 618, 830, 572, 642, 574]), h.line([736, 572, 738, 400]), h.line([746, 410, 816, 548, 746, 552, 745, 412]),
    ],
  },
  {
    title: 'The mountain behind the house', artist: 'vangogh', mode: 'reed',
    draw: (h) => [
      h.line([20, 560, 190, 330, 290, 440, 470, 190, 640, 420, 740, 320, 980, 566]),
      h.curve([14, 600, 300, 588, 660, 602, 988, 592]),
      h.house(420, 596, 170, 120, { chimney: true }), h.tree(190, 640, 230), h.tree(800, 650, 260),
      h.oval(820, 150, 54, 52), h.rays(820, 150, 76, 112, 9),
    ],
  },
  {
    title: 'The dog knows', artist: 'leonardo', mode: 'silverpoint',
    draw: (h) => [
      h.curve([330, 430, 420, 398, 560, 400, 660, 426, 680, 500, 640, 548, 520, 556, 390, 552, 326, 510, 328, 434]),
      h.oval(268, 370, 78, 68), h.curve([216, 322, 176, 330, 170, 400, 204, 420, 226, 380]), h.curve([310, 318, 350, 330, 352, 392, 322, 408]),
      h.oval(244, 358, 7, 8), h.oval(290, 356, 7, 8), h.oval(262, 388, 13, 9), h.curve([262, 398, 252, 414, 238, 408]),
      h.line([372, 548, 366, 676, 396, 676, 404, 552]), h.line([440, 554, 438, 678, 468, 676, 470, 554]), h.line([574, 552, 580, 676, 610, 674, 608, 550]), h.line([632, 546, 646, 672, 674, 668, 662, 526]),
      h.curve([676, 440, 742, 400, 770, 330]),
    ],
  },
  {
    title: 'Island for one', artist: 'monet', mode: 'giverny',
    draw: (h, c) => {
      const blue = { c: c('Cobalt blue') }
      return [
        h.line([12, 520, 500, 514, 990, 520], blue),
        h.curve([290, 604, 380, 540, 520, 522, 650, 544, 730, 606], { c: c('Cadmium yellow') }),
        h.curve([500, 540, 512, 420, 548, 300]), h.curve([530, 540, 540, 420, 566, 304]),
        ...[[-150, 40], [-120, -60], [-20, -110], [110, -80], [160, 30]].map(([x, y]) => h.curve([556, 298, 556 + x! * 0.55, 298 + y! * 0.9 - 34, 556 + x!, 298 + y! + 24], { c: c('Viridian') })),
        h.oval(180, 160, 56, 54, { c: c('Cadmium yellow') }), h.rays(180, 160, 80, 114, 9, { c: c('Cadmium yellow') }),
        h.wave(80, 690, 460, 9, 70, blue), h.wave(560, 670, 930, 9, 70, blue),
      ]
    },
  },
  {
    title: 'Do not enter', artist: 'michelangelo', mode: 'chalk',
    draw: (h) => [
      h.line([300, 640, 300, 380, 336, 380, 336, 408, 372, 408, 372, 380, 412, 380, 412, 408, 452, 408, 452, 380, 492, 380, 492, 408, 532, 408, 532, 380, 572, 380, 572, 408, 612, 408, 612, 380, 700, 380, 700, 642]),
      h.line([232, 644, 230, 300, 256, 300, 256, 326, 282, 326, 282, 300, 312, 300, 312, 378]), h.line([690, 378, 690, 298, 718, 298, 718, 324, 744, 324, 744, 298, 772, 298, 774, 644]),
      h.curve([452, 640, 450, 540, 500, 490, 552, 540, 552, 640]), h.line([500, 492, 500, 640]),
      h.line([252, 298, 250, 210]), h.line([252, 212, 316, 230, 252, 250]), h.line([12, 646, 500, 640, 990, 648]),
    ],
  },
  {
    title: 'Still life with one apple', artist: 'picasso', mode: 'analytic',
    draw: (h, c) => [
      h.line([12, 600, 500, 592, 990, 602]),
      h.curve([370, 640, 346, 560, 352, 440, 396, 380, 400, 250]), h.curve([470, 250, 474, 380, 516, 440, 522, 560, 498, 640]), h.line([396, 250, 474, 249]), h.line([366, 640, 502, 641]),
      h.curve([672, 520, 612, 500, 580, 570, 604, 650, 672, 664, 740, 648, 764, 570, 730, 500, 672, 520], { c: c('Cadmium red') }), h.curve([672, 518, 676, 480, 692, 462]), h.curve([680, 486, 720, 456, 750, 476, 716, 494, 682, 488], { c: c('Emerald green') }),
    ],
  },
  {
    title: 'A butterfly, briefly', artist: 'leonardo', mode: 'notebook',
    draw: (h) => [
      h.curve([500, 250, 482, 330, 486, 470, 500, 560, 516, 470, 518, 330, 502, 252]),
      h.curve([486, 340, 420, 200, 280, 150, 190, 220, 220, 350, 340, 410, 484, 400]), h.curve([516, 340, 582, 198, 720, 150, 812, 222, 780, 352, 660, 412, 518, 400]),
      h.curve([484, 420, 360, 440, 280, 530, 330, 640, 430, 620, 492, 500]), h.curve([518, 420, 640, 440, 722, 532, 670, 642, 572, 620, 510, 500]),
      h.oval(300, 270, 34, 32), h.oval(700, 270, 34, 32), h.curve([496, 250, 470, 190, 440, 160]), h.curve([506, 250, 532, 190, 562, 160]),
    ],
  },
  {
    title: 'Rainbow after school', artist: 'vangogh', mode: 'arles',
    draw: (h, c) => [
      h.curve([12, 616, 280, 596, 600, 612, 990, 594], { c: c('Emerald green') }),
      ...[['Vermilion', 0], ['Chrome yellow', 34], ['Emerald green', 68], ['Cobalt blue', 102]].map(([name, d]) => h.oval(520, 600, 420 - Number(d), 400 - Number(d), { c: c(String(name)), s: 14, shake: 3 }, -3.12, 3.1)),
      h.house(410, 604, 180, 126, { chimney: true, roof: { c: c('Vermilion') } }),
      ...[[120, 700], [230, 730], [760, 716], [880, 690]].map(([x, y]) => [h.oval(x!, y! - 44, 17, 16, { c: c('Vermilion') }), h.line([x!, y! - 28, x! + 2, y! + 16], { c: c('Viridian') })]),
    ],
  },
  {
    title: 'Two of us and a castle', artist: 'michelangelo', mode: 'fresco',
    draw: (h, c) => [
      h.curve([12, 664, 330, 646, 660, 662, 990, 650], { c: c('Green earth') }),
      h.line([600, 650, 598, 400, 636, 400, 636, 430, 676, 430, 676, 400, 716, 400, 716, 430, 756, 430, 756, 400, 796, 400, 798, 652]), h.line([560, 652, 558, 330, 590, 330, 590, 356, 618, 356, 618, 330, 640, 330, 640, 398]), h.line([770, 398, 770, 326, 800, 326, 800, 352, 830, 352, 830, 326, 858, 326, 860, 652]),
      h.curve([664, 650, 662, 560, 700, 520, 738, 560, 738, 650]),
      h.person(210, 660, 330, { face: true, arms: 0.2 }), h.person(390, 658, 306, { face: true, hair: true, dress: true, arms: 0.2 }),
    ],
  },
  {
    title: 'A fish with plans', artist: 'picasso', mode: 'cubist',
    draw: (h, c) => [
      h.curve([720, 380, 620, 270, 460, 240, 320, 300, 230, 392, 322, 486, 460, 540, 622, 500, 722, 386]),
      h.line([716, 384, 850, 280, 818, 386, 852, 494, 718, 386]),
      h.oval(334, 366, 22, 22), h.oval(330, 366, 6, 6), h.curve([244, 410, 280, 420, 306, 408]), h.curve([420, 300, 450, 390, 420, 480]), h.curve([470, 244, 520, 170, 590, 186, 600, 262]),
      ...[[180, 300, 15], [150, 230, 20], [186, 160, 12]].map(([x, y, k]) => h.oval(x!, y!, k!, k!, { c: c('Cobalt blue') })),
      h.wave(60, 700, 480, 10, 70, { c: c('Cobalt blue') }), h.wave(540, 660, 950, 10, 70, { c: c('Cobalt blue') }),
    ],
  },
  {
    title: 'Mushroom season', artist: 'leonardo', mode: 'notebook',
    draw: (h, c) => {
      const cap = { c: c('Red chalk') }
      return [
        h.curve([12, 664, 320, 650, 680, 668, 990, 654]),
        h.curve([270, 440, 300, 300, 440, 230, 580, 300, 612, 440, 440, 462, 272, 440], cap), h.curve([400, 456, 392, 560, 376, 660]), h.curve([482, 456, 490, 560, 508, 660]), h.oval(390, 350, 22, 18, cap), h.oval(480, 310, 18, 15, cap), h.oval(520, 390, 20, 16, cap),
        h.curve([690, 560, 706, 490, 768, 456, 834, 492, 848, 560, 770, 572, 692, 560], cap), h.line([748, 570, 744, 662]), h.line([792, 570, 798, 662]),
        ...[160, 184, 620, 646, 900].map((x) => h.line([x, 660, x + 10, 596])),
      ]
    },
  },
  {
    title: 'Storm over the wheat', artist: 'vangogh', mode: 'saintremy',
    draw: (h, c) => {
      const wheat = { c: c('Chrome yellow') }
      return [
        h.curve([12, 560, 300, 546, 640, 562, 990, 550]),
        h.curve([210, 250, 200, 190, 270, 160, 330, 110, 430, 110, 480, 160, 560, 150, 610, 200, 580, 260, 400, 270, 212, 252], { c: c('Prussian blue') }),
        h.line([430, 280, 380, 370, 430, 372, 372, 490], wheat),
        ...[260, 310, 500, 550].map((x) => h.line([x, 290, x - 26, 380], { c: c('Cobalt blue') })),
        h.curve([470, 790, 500, 700, 560, 620, 640, 566]), h.curve([640, 790, 640, 700, 650, 630, 668, 566]),
        ...[90, 170, 250, 330, 760, 840, 920].map((x) => h.line([x, 740, x + 8, 640], wheat)),
        ...[[740, 250], [820, 200], [860, 300]].map(([x, y]) => h.curve([x! - 32, y! - 10, x! - 14, y! - 22, x!, y!, x! + 16, y! - 24, x! + 34, y! - 8])),
      ]
    },
  },
]

const items = await Promise.all(SEEDS.map(async ({ title, artist, mode, imagination = 0.8, draw }, i) => {
  const master = MASTERS.find((m) => m.id === artist)!
  if (!master.modes.some((m) => m.id === mode)) throw new Error(`${title}: ${artist} has no mode ${mode}`)
  const paint = (name: string) => { const p = master.paints.find(([n]) => n === name); if (!p) throw new Error(`${title}: ${artist} has no paint called ${name}, only ${master.paints.map(([n]) => n).join(', ')}`); return p[1] }
  return { title, artist, mode, imagination, data: await pack({ v: 1, marks: draw(sketcher(101 + i * 17), paint).flat(2) }) }
}))
const file = path.join(import.meta.dirname, '../server/seeds.json')
writeFileSync(file, '[\n' + items.map((x) => '  ' + JSON.stringify(x)).join(',\n') + '\n]\n')
console.log(`${items.length} drawings, ${Math.round(JSON.stringify(items).length / 1024)} kB, ${file}`)
