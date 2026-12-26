/**
 * What a person sees in our test drawings: the yardstick for the recogniser. `node tools/score.ts` measures against it.
 *
 *   'house, 3 figure, sun'   all of these, and nothing else that has a name
 *   'tree/umbrella'          either will do
 *   'fish, ?water'           may be there, need not be
 *   ''                       no name fits, so none may be given
 *
 * Marks that end up as a loose `line` or `form` although they belong to something count as left over, unless ?line or ?form is listed.
 */
export const PEOPLE: Record<string, string> = {
  cottage: 'tree, house, sun, ?hill', family: 'house, 3 figure, sun, ?hill', waving: 'figure', dress: 'figure, ?hill', smiley: 'face', face: 'face', face2: 'face',
  mona: 'face/figure, ?form', cat: 'cat', cat2: 'cat, ?hill', dog: 'dog', bird: 'bird', butterfly: 'butterfly, flower', fish: '2 fish, ?water', sailing: 'sun, boat, ?water',
  night: '3 star, moon, mountain/conifer', peaks: 'mountain/hill, cloud, sun', zigzag: '?line, ?lightning', flower: 'flower', garden: '3 flower, ?hill', plant: 'flower/leaf, ?vase, ?pot',
  tree: 'tree, ?apple, ?bird', island: 'palm, sun, ?water, ?hill', balloon: 'balloon, 2 cloud, ?hill', castle: 'castle, ?hill', car: 'car, ?hill', snowman: 'snowman, ?hill',
  bridge: 'bridge, ?water', rainbow: 'rainbow, house, ?hill', rain: 'rain/cloud, figure, ?hill, ?cloud', umbrella: 'tree/umbrella, ?line, ?form, ?rain', still: 'apple, cup, candle', wine: 'cup, ?vase, ?cup, ?mushroom, ?form',
  guitar: 'guitar', bicycle: 'bicycle, ?hill', airplane: 'airplane, cloud', mushroom: 'mushroom, ?hill', eye: 'eye', hand: '?line, ?form', heart: 'heart', scribble: '?line, ?lightning, ?rain', shapes: '?form',
  hello: '?line', painted: 'house, sun, ?hill, ?line, ?form',
}

/** server/seeds.json, in its order */
export const SEEDS: string[] = [
  '3 house, conifer, moon, 5 star, ?hill', 'face', 'sun, 2 boat, ?water', 'heart', 'bird, ?line, ?hill', 'bridge, water', '4 figure, sun, ?hill', '3 flower, vase',
  'cat', 'face', 'snowman, house, sun, ?hill', 'figure, sun, cloud, ?hill', 'figure, moon, boat, ?water, ?hill', 'mountain, house, 2 tree, sun, ?hill, ?mountain', 'dog', 'palm, sun, ?water, ?hill',
  'castle, ?hill', 'apple, vase', 'butterfly', 'rainbow, house, 4 flower, ?hill', 'castle, 2 figure, ?hill', 'fish, ?water, ?form', '2 mushroom, ?grass, ?line, ?hill', 'cloud/rain, lightning, 3 bird, path, ?rain, ?grass, ?hill',
]

/** night.ts, when it is finished; its first mark alone must be 'hill' */
export const EVENING = 'hill, moon, house, conifer/tree, 3 star'
