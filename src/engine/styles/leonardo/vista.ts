/**
 * The country behind everything he painted, and there were several: the frozen flames, the winding road and the bridge behind
 * the Mona Lisa, the pale Alps over their lakes behind Saint Anne, Ginevra's still water with brown trees and two spires, and the
 * harbour under a white peak of the Annunciation. Near things are red-brown and dark, far ones blue and pale. Which of them it
 * is, from which side it is seen and how old the varnish is, comes from the seed. Painted once and kept while the drawing changes.
 *
 * Colours and the rule of distance are measured in docs/research/leonardo.md, section 7, and on Saint Anne and Ginevra.
 */
import type { Gfx, Target } from '../../gl.ts'
import { blend } from './glaze.ts'
import { COLOR, HEAD, NOISE } from '../../glsl/common.ts'
import { toLab } from '../../color.ts'
import type { Look, Role } from '../../style.ts'
import { BEASTS } from '../../beasts.ts'
import type { Box, Scene } from '../../types.ts'
import { clamp, ease, lerp, unit } from './hand.ts'
import { aged } from './palette.ts'

export interface Vista {
  /** y of the far water, and of the place where our own ground begins */
  far: number
  near: number
  /** what we stand on: 0 a loggia with a stone ledge, 1 open ground, 2 a shore, 3 a table before a window */
  floor: number
  /** 33 heights of the near edge from left to right, off the board to both sides */
  edge: Float32Array
  /** how much of the country he may invent; at 0 there is only a dark wall */
  open: number
  /** snow lies on everything */
  white?: boolean
  night: number
  seed: number
  /** where the light in the sky stands, x and strength */
  glow: [number, number]
  /** the country seen through a frame: shift x, y and scale */
  view: [number, number, number]
  /** which of LANDS, how old its varnish is (0 honey, 1 cleaned like Saint Anne, 2 like Ginevra), seen from which side, and moved how far */
  country: number
  age: number
  turn: 1 | -1
  shift: number
  /** trees of the country that would stand behind something drawn, one bit for each */
  cut: number
  /** lower corners where a plant may grow because nobody drew there: 1 left, 2 right */
  corners: number
}

/** the paints, in the order the shader knows them */
const PAINTS: Role[] = ['skyHigh', 'skyLow', 'hillFar', 'mountain', 'water', 'waterLight', 'waterDeep', 'hill', 'grass', 'ground', 'path', 'foliageDark', 'stone', 'shadow', 'sunGlow', 'wallpaper']

/** Rows of rock as swellings (x, half width, height), trees (x, foot between the far water 0 and us 1, height, kind: 1 in tiers, 2 a cypress, 3 round), and how much there is of the rest. */
interface Land {
  far: number[]; massif: number[]; broken: number[]; near: number[]; tree: number[]
  /** heights of the first three rows, and how steep they stand */
  high: [number, number, number]; steep: number
  /** hills in the middle, still water in their place, river with its bridge, road */
  has: [hills: number, lake: number, river: number, road: number]
  /** a town at the shore, two spires, boats, red earth before us */
  also: [town: number, spires: number, boats: number, bank: number]
  /** what we stand on: ledges of rock, pebbles, grass (the last two with the brush, touches.ts) */
  soil: [rock: number, pebbles: number, grass: number]
}
export const LANDS: Land[] = [
  { // Mona Lisa
    far: [250, 190, 0.60, 690, 210, 0.85, 980, 100, 0.55], massif: [96, 128, 0.95, 322, 74, 0.42, 716, 100, 1.0, 1010, 84, 0.86], broken: [40, 100, 0.70, 236, 92, 0.46, 640, 74, 0.52, 842, 60, 0.34], near: [22, 74, 1.0, 366, 52, 0.66, 986, 70, 1.10], tree: [],
    high: [0.30, 0.34, 0.20], steep: 0.62, has: [1, 0.25, 1, 1], also: [0, 0, 0, 1], soil: [0.75, 0.8, 0.35],
  },
  { // Saint Anne: ice and air
    far: [130, 170, 0.78, 410, 130, 0.62, 700, 150, 1.0, 960, 130, 0.72], massif: [286, 96, 0.66, 752, 118, 1.0, 900, 60, 0.52], broken: [104, 76, 1.0, 226, 48, 0.46, 640, 40, 0.34, 846, 66, 0.55], near: [], tree: [902, 0.96, 1.36, 1],
    high: [0.40, 0.42, 0.26], steep: 0.74, has: [0.30, 1, 0, 0], also: [0, 0, 0, 0.8], soil: [1, 1, 0],
  },
  { // Ginevra: low land and still water
    far: [], massif: [], broken: [], near: [], tree: [792, 0.10, 0.34, 3, 846, 0.72, 1.62, 1, 990, 0.80, 1.70, 1, 764, 0.70, 0.52, 3, 906, 0.74, 0.66, 3, 226, 0.13, 0.30, 3, 160, 0.16, 0.42, 3, 58, 0.62, 0.95, 3],
    high: [0, 0, 0], steep: 1, has: [0.34, 0.95, 0, 0.35], also: [0, 1, 0, 0.55], soil: [0.15, 0.35, 0.85],
  },
  { // the Annunciation: a harbour at dawn
    far: [330, 170, 0.55, 760, 190, 0.62], massif: [548, 74, 1.12, 690, 70, 0.50, 410, 66, 0.40], broken: [560, 160, 0.42, 860, 90, 0.40, 300, 70, 0.30], near: [], tree: [62, 0.86, 1.30, 2, 142, 0.80, 1.52, 2, 226, 0.88, 0.92, 3, 768, 0.84, 1.42, 2, 846, 0.90, 0.98, 3, 930, 0.82, 1.50, 2, 1010, 0.88, 1.20, 2],
    high: [0.24, 0.42, 0.13], steep: 1.05, has: [0.22, 0.9, 0, 0], also: [1, 0, 1, 0.35], soil: [0, 0.15, 1],
  },
]

/** Broken rock: short flat faces, each with one light of its own and a little brighter toward the lamp; they melt into each other over a tenth of their width, the harder the less. side: 1 when the light comes from the left. */
export const FACET = `float facet(vec2 x, uint s, float side, float hard){
  ivec2 n = ivec2(floor(x)); vec2 f = fract(x); float sum = 0.0, l = 0.0;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec4 h = rnd4(uint(n.x + i + 4000) * 7919u + uint(n.y + j + 4000) * 104729u + s); vec2 r = vec2(i, j) + 0.15 + 0.70 * h.xy - f; r = vec2(r.x + 0.8 * r.y * (h.z - 0.5), 0.62 * r.y);
    float w = exp2(-hard * dot(r, r)); l += w * (h.w + side * 0.45 * r.x + 0.35 * r.y); sum += w;
  }
  return l / max(sum, 1e-20) * 2.0 - 1.0;
}`
/** One mountain as he drew them: its outline falls in steps, steep and then level; from the summit one crest wanders down and parts the lit flank
    from the dark one, and broken faces lie on both. c, H: where it stands and how high, v: depth below its summit in its own heights, st: how broad,
    h, id: its own numbers, way: 1 when the light comes from the left. Gives x: covered, y: light 0..1. Needs NOISE and FACET. */
export const MOUNTAIN = `vec2 mountain(vec2 q, float c, float H, float v, float st, vec4 h, float id, float way, float soft, uint s){
  float V = max(v, 0.0), X = (q.x - c) / H, on = smoothstep(0.03, 0.42, V), tip = smoothstep(0.0, 0.12, V); if (abs(X) > st * (1.27 * pow(V, 0.92) + 0.26) + soft / H + 0.004) return vec2(0.0);
  float ridge = (h.z - 0.45) * 0.62 * st * V + (vnoise(vec2(V * 3.1 + 2.0, id), s + 3u) - 0.5) * 0.44 * st * on + (vnoise(vec2(V * 11.0, id), s + 4u) - 0.5) * 0.10 * tip * st;
  float L = st * ((0.72 + 0.55 * h.z) * pow(V, 0.92) + (vnoise(vec2(V * 5.3, id + 1.3), s + 5u) - 0.45) * 0.34 * on + (vnoise(vec2(V * 15.0, id + 1.3), s + 6u) - 0.5) * 0.12 * tip), R = st * ((1.27 - 0.55 * h.z) * pow(V, 0.96) + (vnoise(vec2(V * 5.3, id + 5.3), s + 5u) - 0.45) * 0.34 * on + (vnoise(vec2(V * 15.0, id + 5.3), s + 6u) - 0.5) * 0.12 * tip);
  L = max(L, 0.004); R = max(R, 0.004); ridge = clamp(ridge, -0.75 * L, 0.75 * R);
  float sf = soft / H, a = smoothstep(-sf, sf, min(X + L, R - X)) * smoothstep(-sf, sf * 1.5, v), left = smoothstep(0.03, -0.03, X - ridge + 0.10 * on * (vnoise(vec2(X * 9.0 + id, V * 13.0), s + 12u) - 0.5)), u = X < ridge ? (ridge - X) / max(ridge + L, 0.02) : (X - ridge) / max(R - ridge, 0.02);
  if (a <= 0.0) return vec2(0.0);
  /* broken faces of three sizes, leaning outward on either flank, never all along the fall: that would be hair */
  float big = smoothstep(110.0, 220.0, H); vec2 bent = vec2(vnoise(q / 19.0, s + 14u), vnoise(q / 19.0, s + 15u)) - 0.5, g2 = vec2(X + (X < ridge ? 0.42 : -0.42) * V, V) + 0.06 * min(1.0, 100.0 / H) * bent + id;
  float lit = way > 0.0 ? left : 1.0 - left, faces = 0.26 * facet(g2 * 5.2, s + 8u, way, mix(40.0, 130.0, big)) + 0.20 * facet(g2 * clamp(H / 8.0, 5.0, 12.0), s + 9u, way, mix(28.0, 80.0, big)) + 0.12 * facet(g2 * clamp(H / 4.4, 8.0, 27.0), s + 10u, way, mix(24.0, 60.0, big));
  /* a mountain close to us shows smaller faces still, and they stand upright */
  if (big > 0.0) faces += big * (0.15 * facet(vec2(1.5, 0.8) * g2 * H / 8.5, s + 16u, way, 40.0) + 0.10 * facet(vec2(1.5, 0.7) * g2 * H / 4.3, s + 17u, way, 30.0));
  return vec2(a, clamp(mix(0.30 + 0.14 * clamp(u, 0.0, 1.0), 0.74 - 0.16 * clamp(u, 0.0, 1.0), lit) + (0.35 + 0.65 * on) * faces + 0.14 * (vnoise(q / vec2(4.0, 7.0), s + 11u) - 0.5), 0.0, 1.0));
}`
const VISTA_FS = `${HEAD}${NOISE}${COLOR}
in vec2 uv; in vec2 p; out vec4 o;
uniform vec4 uWhite; uniform vec3 uC[16], uBell[16], uSoil; uniform float uEdge[33], uSeed, uUnit, uNight, uSteep; uniform vec4 uLie; /* far, near, floor, open */ uniform vec4 uHas, uAlso, uHigh, uTree[8]; uniform vec2 uGlow, uWay; uniform vec3 uView; uniform int uCountry;
#define SKY_HIGH uC[0]
#define SKY_LOW uC[1]
#define FAR_HILL uC[2]
#define PEAK uC[3]
#define WATER uC[4]
#define GLEAM uC[5]
#define DEEP uC[6]
#define HILL uC[7]
#define GRASS uC[8]
#define EARTH uC[9]
#define ROAD uC[10]
#define DARK uC[11]
#define STONE uC[12]
#define SHADOW uC[13]
#define GLOW uC[14]
#define WALL uC[15]
uint sd;
float fine_(float size){ return smoothstep(0.5, 1.6, size / uUnit); }
float bell(float x, float c, float w){ float q = (x - c) / w; return exp(-q * q); }
float n1(float x, uint s){ return vnoise(vec2(x, 0.5), s + sd); }
/* the near edge of our own ground */
float edge(float x){ float t = clamp(x / 1000.0 * 32.0, 0.0, 31.999); int i = int(t); return mix(uEdge[i], uEdge[i + 1], smoothstep(0.0, 1.0, fract(t))); }
/* how high a row of rock stands at x */
float land(int row, float x){ float e = 0.0; for (int i = 0; i < 4; i++) { vec3 b = uBell[row * 4 + i]; if (b.y > 0.0) e += b.z * bell(x, b.x, b.y); } return min(e, 1.15); }
void lay(inout vec3 c, vec3 k, float a){ c = mix(c, k, clamp(a, 0.0, 1.0)); }

${FACET}
/* One crisp and one soft side: lit where a ridged noise rises to the right, dark where it falls. So his rocks are made of upright shards. */
float blade(vec2 x, uint s){ return clamp((abs(2.0 * vnoise(x - vec2(0.12, 0.0), s) - 1.0) - abs(2.0 * vnoise(x + vec2(0.12, 0.0), s) - 1.0)) * 2.4, -1.0, 1.0) * uWay.x; }
${MOUNTAIN}
/* The Alps: mountains in a row, the nearer before the farther. Low ones are broad, so a range hangs together.
   x: covered, y: light 0..1, z: 0 at its own top .. 1 at its foot, w: how near */
vec4 alps(vec2 q, int row, float base, float cell, float high, float steep, float soft, uint s){
  if (q.y < base - 21.0 - 1.29 * high || q.y > base + 7.0 + 0.41 * high) return vec4(0.0);
  float k0 = floor(q.x / cell), all = 0.0, sum = 1e-4; vec4 r = vec4(0.0); s += sd;
  for (int i = -2; i <= 2; i++) {
    float k = k0 + float(i); vec4 h = rnd4(uint(int(k) + 700) * 7919u + s * 131u);
    float c = (k + 0.5 + 0.76 * (h.x - 0.5)) * cell, H = high * land(row, c) * (0.56 + 0.44 * h.y), foot = base + 28.0 * h.w - 21.0; if (H < 4.0) continue;
    float v = (q.y - foot + H) / H; if (v < -0.12 || v > 1.35) continue;
    vec2 m = mountain(q, c, H, v, clamp(0.78 * cell / H, steep, 2.4), h, k * 3.71 + 0.37, uWay.x, soft, s); if (m.x <= 0.0) continue;
    float g = m.x * exp(9.0 * h.w); r += g * vec4(0.0, m.y, max(v, 0.0), h.w); sum += g; all = max(all, m.x);
  }
  r /= sum; r.x = all; return r;
}

/* Upright rocks close to us. Each is a leaning, fluted column, narrow above and broad below; where two meet the nearer one hides
   the other in a soft crease. Returns coverage, side (-1 lit .. 1 shaded), depth below its own top 0..1, and a number of its own. */
vec4 rocks(vec2 q, float base, float cell, float high, float wide, float soft, uint s){
  if (q.y < base - 1.44 * high || q.y > base + 0.35 * high) return vec4(0.0);
  float k0 = floor(q.x / cell), all = 0.0, sum = 1e-4; vec4 r = vec4(0.0);
  for (int i = -2; i <= 2; i++) {
    float k = k0 + float(i); vec4 h = rnd4(uint(int(k) + 700) * 7919u + s * 131u + sd);
    float c = (k + 0.2 + 0.6 * h.x) * cell, H = high * land(3, c) * (0.50 + 0.50 * h.y);
    if (H < 0.16 * cell + 3.0) continue;
    float v = (q.y - base + H) / H;
    if (v < -0.25 || v > 1.3) continue;
    float w = cell * wide * (0.70 + 0.5 * h.w) * (0.16 + 0.88 * pow(clamp(v, 0.0, 1.3), 0.72));
    float lean = (h.z - 0.32) * 0.40, frag = (vnoise(vec2(q.y / (H * 0.13 + 2.0), k * 3.7), s + 3u + sd) - 0.5) * 0.44 + (vnoise(vec2(q.y / (H * 0.06 + 3.0), k * 5.1), s + 5u + sd) - 0.5) * 0.07;
    float u = (q.x - c - lean * (base - q.y)) / w + frag * smoothstep(0.02, 0.35, v);
    float a = smoothstep(1.0, 1.0 - clamp(soft / w * 1.6, 0.05, 0.9), abs(u)) * smoothstep(-0.02, soft / H * 1.3 + 0.03, v);
    float z = 0.75 * sqrt(max(1.0 - u * u, 0.0)) + 0.60 * h.w, g = a * exp(6.0 * z);
    r += g * vec4(0.0, clamp(u, -1.0, 1.0) * uWay.x, v, h.x); sum += g; all = max(all, a);
  }
  r /= sum; r.x = all; return r;
}
/* the modelling of a rock: lit from the left, dark on the right, with upright flutes */
float relief(vec2 q, vec4 r, float grain, uint s){
  float flute = vnoise(vec2(q.x / grain + r.w * 9.0, q.y / (grain * 5.0)), s + 11u + sd) - 0.5, small = vnoise(vec2(q.x / (grain * 0.42) + r.w * 5.0, q.y / (grain * 1.9)), s + 13u + sd) - 0.5;
  return clamp(0.50 - 0.42 * r.y + 0.62 * flute + 0.40 * small, 0.0, 1.0);
}
/* The line of a range of hills: sharp tops, broad feet, broken at three sizes. */
float crest(float x, float wide, uint s){
  float a = 1.0 - abs(2.0 * n1(x / wide, s) - 1.0), b = 1.0 - abs(2.0 * n1(x / (wide * 0.41) + 7.0, s + 1u) - 1.0);
  return (a * a + 0.55 * b * b * (0.35 + 0.65 * a) + 0.20 * n1(x / (wide * 0.15), s + 2u) + 0.07 * n1(x / (wide * 0.05), s + 3u)) / 1.65;
}
/* One range: where it stands, x: coverage, y: units below the crest */
vec2 rise(vec2 q, float base, float high, float wide, float soft, uint s){
  if (q.y < base - 1.11 * high - soft) return vec2(0.0); // above its highest top
  float d = q.y - base + high * crest(q.x, wide, s); return vec2(smoothstep(-soft, soft, d), max(d, 0.0));
}
/* and the light on its flanks, which comes from the left. Spurs run down from the tops, some one way and some the other. */
float flank(vec2 q, float d, float high, float wide, uint s){
  float turn = (vnoise(vec2(q.x / (wide * 0.5), q.y / (wide * 0.8)), s + 5u + sd) - 0.5) * 2.4, x = q.x - d * turn + (fbm(q / vec2(wide * 0.20, wide * 0.11), 3) - 0.5) * wide * 0.24 * smoothstep(0.0, wide * 0.25, d), e = wide * 0.045, up = (crest(x + e, wide, s) - crest(x - e, wide, s)) * high / (2.0 * e) * uWay.x;
  return clamp(0.42 + 0.55 * clamp(up * 1.3, -0.8, 0.9) * mix(1.0, 0.55, smoothstep(0.0, high * 1.4, d)) + (fbm(vec2(x / (wide * 0.12), q.y / (wide * 0.062)), 3) - 0.5) * 0.52, 0.0, 1.0);
}
vec3 range(vec2 q, float base, float high, float wide, float soft, uint s){ vec2 r = rise(q, base, high, wide, soft, s); return vec3(r.x, r.x > 0.0 ? flank(q, r.y, high, wide, s) : 0.0, r.y); }

/* Leaves dabbed on with a stiff brush: x how thick they stand, y how much light they catch, z single leaves. g: place in clumps, l: in leaves */
vec3 dabs(vec2 g, vec2 l, float fine, uint s){
  vec2 to = vec2(0.40 * uWay.x, -0.60); float a = vnoise(g, s), b = vnoise(g * 2.3 + 5.0, s + 1u), c = vnoise(g * 5.1 + 9.0, s + 2u), e = vnoise(l, s + 3u) - 0.5, d = vnoise(vec2(0.45 * l.x + 0.90 * l.y, 1.9 * l.x - 0.6 * l.y) * 1.2 + 3.0, s + 4u) - 0.5;
  return vec3((a - 0.5) * 0.95 + (b - 0.5) * 0.60 + (c - 0.5) * 0.40, 0.42 * (vnoise(g + to, s) - a) + 0.34 * (vnoise(g * 2.3 + 5.0 + to, s + 1u) - b) + 0.26 * (vnoise(g * 5.1 + 9.0 + to, s + 2u) - c), (e * 0.62 + d * 0.50) * fine);
}
/* How full a crown is at e, in heights of the tree from its foot: tall and in tiers, or round. */
float crown(vec2 e, float kind, float id, uint s){
  if (kind < 1.5) return (1.0 - length(vec2(e.x / (0.31 * (0.80 + 0.40 * vnoise(vec2(e.y * 4.0, id), s + 3u))), (e.y - 0.60) / 0.37))) * 0.95 + (vnoise(vec2(e.x * 7.5 + id, e.y * 15.0 + 0.9 * sin(e.x * 7.0 + id)), s + 10u) - 0.5) * mix(1.50, 0.85, smoothstep(0.26, 0.60, e.y)) - 0.9 * smoothstep(0.30, 0.16, e.y) - 0.9 * smoothstep(0.98, 1.08, e.y);
  return (1.0 - length(vec2(e.x / 0.42, (e.y - 0.60) / 0.40))) * 0.95 + (vnoise(vec2(e.x * 6.0 + id, e.y * 9.0), s + 20u) - 0.5) * 0.55;
}
/* Single leaves, each a pointed dab turned up and away from the stem; inside they close to a mass, at the rim they stand against the sky. x: covered, y: light */
vec2 leaves(vec2 q, vec4 t, float id, float size, float least, uint s){
  ivec2 n = ivec2(floor(q / size)); vec2 r = vec2(0.0, 0.4); float front = -1.0;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec4 h = rnd4(uint(n.x + i + 900) * 7919u + uint(n.y + j + 900) * 104729u + s); vec2 c = (vec2(n + ivec2(i, j)) + 0.1 + 0.8 * h.xy) * size, d = q - c; if (h.x + h.w < front) continue;
    vec2 e = vec2((c.x - t.x) / t.z, (t.y - c.y) / t.z); float an = atan(-0.55, e.x * 2.2) + 2.2 * (h.z - 0.5); vec2 l = vec2(dot(d, vec2(cos(an), sin(an))), dot(d, vec2(-sin(an), cos(an)))); float L = size * (0.62 + 0.38 * h.w), u = l.x / L, half_ = L * 0.34 * max(1.0 - abs(u) * (0.75 + 0.25 * abs(u)), 0.0);
    float a = smoothstep(0.5, -0.4, (abs(l.y) - half_) / max(uUnit, 0.7)); if (a < 0.03 || crown(e, t.w, id, sd + 200u) < least + 0.30 * (h.w - 0.5)) continue;
    front = h.x + h.w; r = vec2(max(r.x, a), 0.5 - 0.30 * dot(d, vec2(0.55 * uWay.x, 0.80)) / size + 0.55 * (h.z - 0.5));
  }
  return r;
}
/* Trees as in Ginevra's portrait: a thin brown glaze through which the sky still comes, dark leaves over it in flat tiers, and
   gold ones where the light falls; round ones, and cypresses. t: x, foot, height, kind. x: covered, y: light */
vec2 tree(vec2 q, vec4 t, uint s){
  float H = t.z, v = (t.y - q.y) / H, x = (q.x - t.x) / H, id = t.x * 0.137; s += sd;
  if (v < 0.0 || v > 1.12 || abs(x) > 0.62) return vec2(0.0);
  float leaf = clamp(H * 0.012, 1.1, 2.6), fine = mix(0.35, 1.0, fine_(leaf)), a, light, stem = 0.0; vec2 l = vec2(0.80 * q.x + 0.60 * q.y, 0.80 * q.y - 0.60 * q.x) / (leaf * vec2(1.55, 0.72));
  if (t.w < 1.5) {
    /* tall, in tiers */
    vec2 e = vec2(x / (0.31 * (0.80 + 0.40 * vnoise(vec2(v * 4.0, id), s + 3u))), (v - 0.60) / 0.37); vec3 d = dabs(vec2(x * 7.5 + id, v * 15.0 + 0.9 * sin(x * 7.0 + id)), l, fine, s + 10u); float full = (1.0 - length(e)) * 0.95 + d.x * mix(1.50, 0.85, smoothstep(0.26, 0.60, v)) - 0.9 * smoothstep(0.30, 0.16, v) - 0.9 * smoothstep(0.98, 1.08, v);
    full = crown(vec2(x, v), t.w, id, sd + 200u); vec2 big = leaves(q, t, id, clamp(H * 0.026, 3.4, 6.6), 0.06, s), small = leaves(q + 50.0, vec4(t.xy + 50.0, t.zw), id, clamp(H * 0.018, 2.6, 4.6), -0.02, s + 40u);
    a = max(max(big.x, small.x), smoothstep(0.08, 0.40, full) * 0.90); light = 0.42 + 0.6 * d.y - 0.95 * x * uWay.x + 0.22 * (v - 0.6) + 0.55 * ((big.x > small.x ? big.y : small.y) - 0.5);
    for (int i = 0; i < 3; i++) { float f = float(i) - 1.0, y0 = (vnoise(vec2(v * 4.0, id + f), s + 6u) - 0.5) * 0.045; stem = max(stem, smoothstep(0.0062 * (1.3 - v) + uUnit / H * 0.6, 0.0015, abs(x - f * (0.010 + 0.13 * v * v) - y0)) * smoothstep(0.82, 0.60, v)); }
  } else if (t.w < 2.5) {
    /* a cypress: one dark flame of upright twigs */
    float u = clamp(v, 0.0, 1.0), w = 0.092 * pow(max(sin(3.14159 * pow(u, 0.60)), 0.0), 0.72), fray = (vnoise(vec2(q.x / 1.9, q.y / 7.0), s + 7u) - 0.5) + 0.8 * (vnoise(vec2(q.x / 5.0, q.y / 21.0), s + 8u) - 0.5);
    /* the twigs lie close and point up and outward: the outline swells upward to every tip and falls back behind it */
    float to_ = q.x > t.x ? 1.0 : 0.0, up = t.y - q.y, y1 = up / 13.0 + 2.6 * vnoise(vec2(up / 34.0, id + to_ * 3.7), s + 9u), y2 = up / 5.2 + 1.5 * vnoise(vec2(up / 15.0, id + to_ * 5.3), s + 10u), f1 = fract(y1), f2 = fract(y2), long_ = rnd4(uint(int(floor(y1)) + 60) * 911u + uint(to_) * 37u + s).x;
    float rim = w * H + (mix(0.8, 4.2, long_ * long_) * (pow(f1, 1.5) * smoothstep(1.0, 0.86, f1) - 0.25) + 1.3 * (f2 * smoothstep(1.0, 0.80, f2) - 0.35)) * smoothstep(0.98, 0.88, v);
    a = smoothstep(-1.2, 1.0, (rim - abs(q.x - t.x)) / max(uUnit, 0.8)) * smoothstep(0.03, 0.06, v) * smoothstep(1.005, 0.985, v); light = 0.20 - 0.24 * x / 0.092 * uWay.x + fray * 0.34 * fine; stem = smoothstep(0.012, 0.006, abs(x)) * step(v, 0.10);
  } else {
    /* round, on a short trunk */
    vec2 e = vec2(x / 0.42, (v - 0.60) / 0.40); vec3 d = dabs(vec2(x * 6.0 + id, v * 9.0), l, fine, s + 20u); float full = (1.0 - length(e)) * 0.95 + d.x * 0.55;
    full = crown(vec2(x, v), t.w, id, sd + 200u); vec2 big = leaves(q, t, id, clamp(H * 0.032, 3.0, 6.6), 0.06, s), small = leaves(q + 50.0, vec4(t.xy + 50.0, t.zw), id, clamp(H * 0.022, 2.4, 4.6), -0.02, s + 40u);
    a = max(max(big.x, small.x), smoothstep(0.06, 0.34, full) * 0.90); light = 0.42 - 0.40 * dot(e, vec2(uWay.x * 0.75, -0.65)) + d.y * 0.6 + 0.55 * ((big.x > small.x ? big.y : small.y) - 0.5); stem = smoothstep(0.022, 0.012, abs(x)) * step(v, 0.35);
  }
  return vec2(max(a, stem * 0.92), clamp(mix(0.10, light, smoothstep(0.0, 0.3, a)), 0.0, 1.0));
}
/* small lumps lit from above left; they shrink with distance without running toward it */
float lumpy(vec2 q, uint s){ return vnoise(q, s) - vnoise(q + vec2(0.14, 0.34), s) + 0.7 * (vnoise(q * vec2(2.7, 2.2) + 9.0, s) - vnoise(q * vec2(2.7, 2.2) + 9.0 + vec2(0.16, 0.34), s)); }
float grit(vec2 q, float z, vec2 size, uint s){ float l = log2(max(z, 0.02)), n = floor(l); return mix(lumpy(q / (size * exp2(n)), s), lumpy(q / (size * exp2(n + 1.0)), s), smoothstep(0.0, 1.0, l - n)); }
/* Grass in rows that stand one before the other, each blade by itself. d: below the edge, reach: down to the frame. x: covered, y: light, z: how near its foot is */
vec3 grass(vec2 q, float d, float reach, float high, uint s){
  float step_ = 0.085, n0 = floor(log(max(d + 58.0, 1.0) / 58.0) / step_); vec3 r = vec3(0.0); s += sd;
  for (int j = 1; j <= 4; j++) {
    float n = n0 + float(j), foot = 58.0 * exp(n * step_) - 58.0, z = (foot + 58.0) / reach, H = 58.0 * exp(n * step_) * step_ * high, t = (foot - d) / H; if (t < 0.0 || t > 1.25) continue;
    float cell = max(4.2 * z, uUnit * 1.7), k0 = floor(q.x / cell + n * 0.37);
    for (int i = -2; i <= 2; i++) {
      float k = k0 + float(i); vec4 h = rnd4(uint(int(k) + 4000) * 7919u + uint(int(n) + 90) * 104729u + s); if (t > 1.4 * (0.30 + 0.70 * h.y) || abs(q.x - (k - n * 0.37 + 0.5 + 0.7 * (h.x - 0.5)) * cell) > cell * (0.34 + 3.0 * abs(h.z - 0.5)) + uUnit * 0.6) continue; float tuft = vnoise(vec2((k * cell) / (19.0 * z), n * 1.7), s + 1u), tall = (0.30 + 0.70 * h.y) * (0.45 + 0.95 * tuft), y = t / tall; if (y > 1.0) continue;
      float x = q.x - (k - n * 0.37 + 0.5 + 0.7 * (h.x - 0.5)) * cell - (h.z - 0.5) * 1.5 * cell * y * y * 2.0, w = cell * 0.34 * (1.0 - y * y * 0.9), a = smoothstep(w + uUnit * 0.6, max(w - uUnit * 0.6, 0.0), abs(x));
      if (a > 0.02) r = mix(r, vec3(1.0, clamp(0.10 + 0.55 * y * (0.4 + 0.9 * h.w) + 0.35 * (tuft - 0.4), 0.0, 1.0), clamp(foot / max(reach - 58.0, 1.0), 0.0, 1.0)), a);
    }
  }
  return r;
}
/* Pebbles worn round by water, in rows that stand one before the other; they lie together in beds. x: covered, y: light, z: which stone it is made of, w: the dark in which it lies */
vec4 pebbles(vec2 q, float d, float reach, float much, uint s){
  const float STEP = 0.041; float n0 = floor(log(max(d + 58.0, 1.0) / 58.0) / STEP); vec4 r = vec4(0.0); s += sd;
  for (int j = -1; j <= 2; j++) {
    float n = n0 + float(j), D = 58.0 * exp((n + 0.5) * STEP), H = D * STEP, cell = H * 1.62, off = 0.37 * n; if (D < 61.0) continue;
    float k0 = floor(q.x / cell + off);
    for (int i = -1; i <= 1; i++) {
      float k = k0 + float(i); vec4 h = rnd4(uint(int(k) + 40000) * 7919u + uint(int(n) + 90) * 104729u + s);
      vec2 c = vec2((k - off + 0.5 + 0.6 * (h.x - 0.5)) * cell, D - 58.0 + H * 0.6 * (h.y - 0.5)), g = vec2((c.x - 520.0) * reach / D, -reach * 2.4 * reach / D);
      float rx = cell * mix(0.30, 0.86, h.z * h.z * h.z), t = (h.w - 0.5) * 0.9; vec2 e = vec2(q.x, d) - c; e = vec2(e.x + t * e.y, e.y - 0.35 * t * e.x) / (rx * vec2(1.0, mix(0.54, 0.80, h.y))); if (dot(e, e) > 3.1) continue;
      if (vnoise(g / vec2(170.0, 230.0), s + 1u) * 0.66 + vnoise(g / vec2(47.0, 70.0), s + 2u) * 0.34 + 0.22 * (h.w - 0.5) < mix(0.90, 0.625, much)) continue;
      e += 0.10 * vec2(sin(e.y * 2.6 + h.x * 9.0), sin(e.x * 2.3 + h.y * 9.0)); float l = length(e); if (l > 1.6) continue;
      float a = smoothstep(1.0 + uUnit * 0.7 / rx, 1.0 - uUnit * 0.9 / rx, l), up = sqrt(max(1.0 - l * l, 0.0)), seam = smoothstep(1.55, 0.95, length(e - vec2(0.12 * uWay.x, 0.22)));
      float light = 0.16 + 0.46 * up + 0.42 * dot(e, vec2(-0.42 * uWay.x, -0.78)) + 0.16 * (h.x - 0.5) + 0.22 * (vnoise(e * vec2(1.2, 4.2) + h.xy * 31.0, s + 3u) - 0.5);
      r = mix(vec4(r.xyz, max(r.w, seam)), vec4(1.0, clamp(light, 0.0, 1.0), h.y, 0.0), a);
    }
  }
  return r;
}
float box(vec2 q, vec2 a, vec2 b){ vec2 d = min(q - a, b - q); return clamp(min(d.x, d.y) / max(uUnit, 0.7) + 0.5, 0.0, 1.0); }

/* A road or a river seen from a height: it swings from side to side, and the swings close up with distance.
   x: distance from its middle in half widths; y: how near it is 0..1 */
vec2 winding(vec2 q, float top, float bottom, float cx, float drift, float swing, float turns, float phase, float w){
  float t = (q.y - top) / max(bottom - top, 1.0); if (t < 0.0 || t > 1.0) return vec2(9.0, 0.0);
  float near_ = t * t * 0.75 + t * 0.25, f = turns * (1.0 - pow(t, 0.5)), amp = swing * (0.12 + 0.88 * near_), a = f * 6.2832 + phase, x = cx + drift * t + amp * (sin(a) + 0.22 * sin(2.3 * a + 1.0));
  float slope = amp * cos(a) * turns * 3.1416 / sqrt(max(t, 0.015)) / (bottom - top), half_ = w * (0.07 + 0.93 * near_) * (0.85 + 0.3 * vnoise(vec2(q.y / 9.0, cx), 91u));
  return vec2(abs(q.x - x) / (half_ * sqrt(1.0 + slope * slope * 0.20)), near_);
}
/* He began with the sky and ended with the grass at his feet. Here it goes the other way round, from the front to the back, and
   stops where nothing more would be seen: \`under\` puts paint behind all that is there already, \`left\` is how much still shows through. */
vec3 seen = vec3(0.0); float left = 1.0;
void under(vec3 k, float a){ a = clamp(a, 0.0, 1.0); seen += left * a * k; left *= 1.0 - a; }
#define OPEN (left > 0.055)

/* where we are, mirrored or not (b, P), with a trembling hand (q), and the places of the far water and of the edge of our own ground */
vec2 b, P, q = vec2(-9999.0); float far, near, gap, sea; vec3 mist, haze;
void tremble(){ if (q.x < -9000.0) q = P + (vec2(vnoise(P / 23.0, 71u), vnoise(P / 23.0, 72u)) - 0.5) * 6.0 + (vec2(vnoise(P / 7.0, 73u), vnoise(P / 7.0, 74u)) - 0.5) * 2.0; }

/* deep and blue above, a pale breath behind the peaks */
vec3 sky(){
  float v = clamp(b.y / max(far, 60.0), 0.0, 1.2), veil = fbm(P / vec2(260.0, 90.0) + 3.0 + uSeed * 0.01, 4), valley = bell(P.x, 520.0, 120.0) + 0.8 * bell(P.x, 868.0, 74.0) + 0.35 * bell(P.x, 20.0, 120.0);
  vec3 c = mix(SKY_HIGH, SKY_LOW, smoothstep(0.08, 0.98, v + 0.34 * (veil - 0.5)));
  lay(c, GLOW, (0.55 * valley + 0.10) * smoothstep(0.42, 1.0, v) * (1.0 - 0.5 * uNight) + uGlow.y * bell(b.x, uGlow.x, 210.0) * smoothstep(0.1, 1.0, v));
  c.x += (vnoise(vec2((b.x + 30.0 * veil) / 27.0, b.y / 260.0), 5u) - 0.5) * 0.008 * smoothstep(0.35, 0.65, vnoise(b / 170.0, 7u)) + (fbm(P / vec2(120.0, 40.0) + 21.0, 4) - 0.5) * 0.050;
  return c;
}
/* the far water: one bright level line, and more sheets of water below it; where it lies still it holds the sky and, darkly, what stands over it */
vec3 water_ = vec3(-1.0);
vec3 lake(){
  if (water_.x >= 0.0) return water_;
  float shore = b.y - far, band = vnoise(vec2(b.x / 120.0, b.y / 4.2), 31u) * 0.6 + vnoise(vec2(b.x / 40.0, b.y / 1.7), 32u) * 0.4;
  vec3 c = mix(mix(WATER, FAR_HILL, 0.45), GLEAM, 0.22 + 0.55 * band * (1.0 - smoothstep(4.0, 120.0, shore)) + 0.20 * uHas.y);
  lay(c, haze, exp(-max(shore, 0.0) / 11.0)); if (abs(shore) < 14.0) lay(c, mix(GLEAM, GLOW, 0.45), exp(-shore * shore / 26.0) * 0.55 * smoothstep(0.45, 0.75, n1(P.x / 130.0, 37u)));
  if (uHas.y > 0.8) lay(c, mix(WATER, DEEP, 0.55), smoothstep(gap * 0.30, gap * 0.75, shore) * 0.55 + 0.10 * (vnoise(vec2(P.x / 30.0, 3.0), 33u) - 0.5));
  if (shore > 0.0) c.x += ((vnoise(vec2(b.x / 90.0, b.y / 2.7), 34u) - 0.5) * 0.026 + (vnoise(vec2(b.x / 31.0, b.y / 1.5), 35u) - 0.5) * 0.018) * smoothstep(0.0, 30.0, shore);
  return water_ = c;
}
/* the earth of the middle distance: x its lumps, y the scrub on it */
vec2 earth_ = vec2(-9.0);
vec2 earth(){
  if (earth_.x > -8.0) return earth_;
  vec2 to = vec2(1.6 * uWay.x, 2.2);
  return earth_ = vec2(fbm(q / vec2(64.0, 20.0) + 5.0, 4), 0.5 + 1.1 * (vnoise(P / vec2(7.5, 5.0), 116u) - vnoise((P + to) / vec2(7.5, 5.0), 116u)) + 0.7 * (vnoise(P / vec2(3.1, 2.4), 117u) - vnoise((P + to * 0.5) / vec2(3.1, 2.4), 117u)) * fine_(2.4) + 0.5 * (vnoise(P / vec2(19.0, 9.0), 118u) - 0.5));
}

/* where we stand */
void ground(float free_){
  float d = b.y - near, deep = clamp(d / max(800.0 - near, 60.0), 0.0, 1.0); vec3 k;
  if (uLie.z < 0.5) {
    /* the ledge of a loggia: a worn stone edge that takes the light, its dark face below, the foot of a column at either end */
    if (free_ > 0.5) for (int i = 1; i >= 0; i--) {
      float side = i == 0 ? 1.0 : -1.0, x = (i == 0 ? b.x : 1000.0 - b.x) + 6.0, y = b.y - (i == 0 ? edge(0.0) : edge(1000.0)) - 3.0, w = y > -14.0 ? 41.0 : y > -21.0 ? 31.0 : y > -34.0 ? 37.0 - 5.0 * abs(y + 27.5) / 6.5 : 24.0; if (x > w + 1.8 || y > 1.0) continue;
      float turn = clamp(x / w, 0.0, 1.0);
      under(mix(mix(STONE, ROAD, 0.4), SHADOW, clamp((side > 0.0 ? smoothstep(0.15, 1.0, turn) * 0.9 + 0.35 : 0.80 - 0.35 * turn) + 0.4 * (fbm(b / 14.0, 3) - 0.5), 0.0, 0.96)), smoothstep(1.8, -1.4, x - w) * smoothstep(1.0, -1.0, y) * (y > -34.0 ? 1.0 : 0.86));
    }
    if (d < -0.8) return;
    float face = free_ * smoothstep(13.0, 17.5, d + 2.0 * (n1(b.x / 60.0, 95u) - 0.5));
    if (face > 0.0) { under(SHADOW, exp(-(d - 17.0) * (d - 17.0) / 25.0) * face * 0.6); under(mix(mix(EARTH, SHADOW, 0.62), SHADOW, clamp(0.15 + (d - 16.0) / 105.0 + 0.55 * (fbm(b / vec2(70.0, 26.0), 3) - 0.5), 0.0, 1.0)), face); }
    if (face < 1.0) { k = mix(mix(ROAD, STONE, 0.45), EARTH, 0.35 + 0.7 * (fbm(b / vec2(38.0, 5.0), 3) - 0.5)); k.x -= 0.10 * smoothstep(260.0, 1000.0, b.x); under(k, smoothstep(-0.8, 1.2, d) * free_); }
  } else if (uLie.z < 1.5) {
    /* open ground in true perspective: a warm bank of worn ledges and dark turf, lightest where the picture is and darker toward us. Stones and plants are laid on it with the brush (touches.ts). */
    float rim = d < -10.5 ? 0.0 : smoothstep(-2.0, 14.0, d + 12.0 * (vnoise(vec2(b.x / 31.0, 1.0), 96u) - 0.5) + 5.0 * (vnoise(b / vec2(4.0, 2.4), 97u) - 0.5)); if (rim <= 0.0) return;
    float reach = 800.0 - near + 58.0, z = max(d + 58.0, 8.0) / reach; vec2 g = vec2((b.x - 520.0) / z, -reach * 2.4 / z), G = g + 31.0 * vec2(uSeed);
    if (uWhite.w > 0.5) {
      /* Snow. It has no colour and no grain: only the long swells the wind has left, pale where they look to the light, and in their hollows a breath of blue */
      rim = smoothstep(-1.6, 1.6, d + 5.0 * (vnoise(vec2(b.x / 47.0, 1.0), 96u) - 0.5)); vec2 Q = vec2(b.x, 2.6 * (b.y - 0.10 * uWay.x * (b.x - 500.0) + 26.0 * (vnoise(vec2(b.x / 260.0, 5.0), 221u) - 0.5))) / mix(0.55, 1.25, deep), to = vec2(-16.0 * uWay.x, -22.0);
      float swell = (vnoise(Q / vec2(330.0, 190.0) + 3.0, 222u) - vnoise((Q + to) / vec2(330.0, 190.0) + 3.0, 222u)) * 3.0 + (vnoise(Q / vec2(120.0, 74.0), 224u) - vnoise((Q + to * 0.5) / vec2(120.0, 74.0), 224u)) * 0.75, pool = exp(-(b.x - 470.0) * (b.x - 470.0) / 184900.0), l = clamp(0.74 + swell + 0.16 * pool - 0.30 * deep + 0.05 * (vnoise(b / 1.9, 223u) - 0.5) * fine_(1.9), 0.0, 1.0);
      vec3 hollow = mix(uWhite.rgb, mix(WATER, SKY_HIGH, 0.5), 0.46); k = mix(vec3(hollow.x - 0.02, hollow.yz), uWhite.rgb, smoothstep(0.05, 0.92, l)); k.x *= 0.97 - 0.17 * deep * deep; lay(k, mix(WATER, SKY_LOW, 0.7), 0.35 * exp(-max(d, 0.0) / 22.0)); under(k, rim); return;
    }
    float roll = fbm(G / vec2(300.0, 210.0) + 11.0, 4), soil = 0.5 + 0.85 * grit(b, z, vec2(21.0, 12.0), 170u) * fine_(8.0 * z) + 0.45 * (fbm(G / vec2(60.0, 52.0), 3) - 0.5), pool = exp(-(b.x - 470.0) * (b.x - 470.0) / 184900.0) * (1.0 - 0.55 * deep);
    vec3 lo = mix(EARTH, SHADOW, 0.40), hi = mix(EARTH, ROAD, 0.86);
    k = mix(lo, hi, clamp(0.52 + 0.36 * pool + (roll - 0.5) * 1.1 + (soil - 0.5) * 0.62 - 0.28 * deep, 0.0, 1.0));
    /* ledges as under the feet of Saint Anne: long blocks laid down in courses, worn along their bedding, lit on the upper edge, with dark joints between them */
    if (uSoil.x > 0.0 && d > 6.0) {
      float D = d + 58.0, w0 = log(max(D, 1.0) / 58.0) / 0.155 + 1.5 * (fbm(P / vec2(330.0, 190.0) + 7.0, 3) - 0.5) + 0.62 * (vnoise(P / vec2(44.0, 26.0), 160u) - 0.5) + 0.22 * (vnoise(P / vec2(12.0, 9.0), 159u) - 0.5), n = floor(w0), y = fract(w0), H = D * 0.155; vec2 h = rnd4(uint(int(n) + 300) * 3571u + sd).xy;
      float len = 58.0 * exp(n * 0.155) * 0.155 * mix(3.0, 6.4, h.x), at = (P.x - 520.0 + 0.55 * H * (vnoise(vec2(P.y / 11.0, n), 161u) - 0.5) + 6.0 * (vnoise(P / 5.0, 166u) - 0.5) + H * 0.3 * (y - 0.5) * (h.x - 0.5)) / len + h.y * 9.0, bn = floor(at), x = fract(at); vec4 hb = rnd4(uint(int(bn) + 900) * 7919u + uint(int(n) + 300) * 104729u + sd);
      float zc = 58.0 * exp((n + 0.5) * 0.155) / reach, there = smoothstep(0.42, 0.56, vnoise(vec2((bn + 0.5 - h.y * 9.0) * len / zc / 360.0, reach * 2.4 / zc / 520.0), 169u) + 0.26 * (hb.w - 0.5) + 0.30 * (uSoil.x - 1.05)) * smoothstep(6.0, 22.0, d);
      if (there > 0.0) {
        float side_ = min(x, 1.0 - x) * len / H, worn = smoothstep(0.0, 0.10, min(side_, min(y, 1.0 - y))), bedding = vnoise(vec2(P.x / (H * 1.3), (b.y + 0.10 * P.x * (h.y - 0.5)) / (H * 0.17)), 162u) * 0.40 + fbm(P / (H * vec2(0.62, 0.40)) + n * 3.1, 3) * 0.42 + vnoise(P / vec2(3.4, 2.6), 167u) * 0.18, closed = smoothstep(0.30, 0.62, vnoise(P / vec2(39.0, 23.0), 168u));
        vec3 slab = mix(lo, hi, clamp(0.30 + 0.34 * (hb.x - 0.5) + 1.25 * (bedding - 0.5) + 0.46 * pool - 0.22 * deep + 0.40 * smoothstep(0.24, 0.05, y) * (0.4 + 0.6 * hb.y) - 0.34 * smoothstep(0.55, 1.0, y), 0.0, 1.0));
        lay(slab, mix(EARTH, SHADOW, 0.45), 0.34 * smoothstep(0.52, 0.70, vnoise(P / vec2(31.0, 13.0), 164u)));
        lay(slab, SHADOW, 0.74 * (1.0 - worn) * closed); lay(k, slab, there * mix(0.55, 0.90, closed)); lay(k, SHADOW, 0.34 * there * smoothstep(0.80, 1.0, y));
      }
    }
    if (uSoil.y > 0.0) {
      vec4 s = pebbles(P, d, reach, uSoil.y, 180u); vec3 body = mix(mix(EARTH, STONE, 0.40), mix(EARTH, ROAD, 0.60), smoothstep(0.30, 0.62, s.z)); body = mix(body, vec3(0.42, 0.066, 0.050), 0.55 * smoothstep(0.80, 0.86, s.z)); body = mix(body, STONE, 0.45 * smoothstep(0.24, 0.18, s.z));
      lay(k, SHADOW, s.w * 0.72); lay(k, mix(mix(body, SHADOW, 0.80), mix(body, GLOW, 0.14), s.y) * vec3(0.80 - 0.18 * deep + 0.26 * pool, 1.0, 1.0), s.x * 0.94);
    }
    float turf = uSoil.z > 0.0 ? uSoil.z * smoothstep(0.38, 0.56, fbm(G / vec2(330.0, 240.0) + 17.0, 4) + 0.10 * (soil - 0.5) + 0.22 * uSoil.z - 0.06) : 0.0;
    if (turf > 0.0) {
      /* a meadow of his is L .38 to .44 where the light lies, C .07, and dark only toward the corners */
      vec3 s = grass(b, d, reach, 2.6, 172u), low = mix(DARK, SHADOW, 0.35), tips = mix(GRASS, ROAD, 0.30); tips.x += 0.05;
      lay(k, mix(low, tips, clamp(0.46 + 0.40 * pool + (roll - 0.5) * 0.6 - 0.26 * deep, 0.0, 1.0)), turf * 0.90);
      lay(k, mix(low, tips + vec3(0.03, 0.0, 0.004), clamp(0.26 + s.y * (0.70 + 0.45 * pool) + (roll - 0.5) * 0.7 - 0.24 * s.z, 0.0, 1.0)), s.x * turf * 0.85);
    }
    k.x *= 1.0 - 0.30 * deep * deep; under(k, rim);
  } else if (uLie.z < 2.5) {
    /* Open water. Far out it is a mirror: the sky, broad bands where the wind lies on it, and the mountains upside down. Toward us it grows deep and dark, and only
       here are long level swells seen, in true perspective and half as strong as the shore. */
    if (d < -1.2) return;
    float reach = 800.0 - near + 46.0, z = max(d + 46.0, 5.0) / reach, fore = smoothstep(0.10, 0.72, deep); vec2 g = vec2((b.x - 500.0) / z, -reach * 3.2 / z);
    float a2 = vnoise(g / vec2(96.0, 15.0), 121u), b2 = vnoise(g / vec2(96.0, 15.0) + vec2(0.0, 0.35), 121u), fine2 = vnoise(g / vec2(40.0, 6.0), 122u) * fine_(6.0 * z), wind = fbm(vec2(b.x / 380.0, b.y / 17.0) + 9.0, 4) - 0.5;
    float slope = (fbm(g / vec2(330.0, 62.0) + 3.0, 4) - fbm(g / vec2(330.0, 62.0) + vec2(3.0, 3.14), 4)) * mix(1.4, 3.3, fore) + (a2 - b2) * mix(0.10, 0.42, fore) + (fine2 - 0.5) * mix(0.05, 0.17, fore), calm = exp(-d / 34.0);
    k = mix(mix(DEEP, DARK, 0.30 * deep), mix(WATER, GLEAM, 0.25), clamp(0.50 + slope * (1.0 - 0.7 * calm) + 0.55 * wind * (1.0 - 0.6 * fore) - 0.36 * deep, 0.0, 1.0)); lay(k, mix(GLEAM, GLOW, 0.30), clamp((slope - 0.13) * 2.2, 0.0, 1.0) * fore * (1.0 - 0.45 * deep) * 0.62);
    /* what stands on the far shore, drawn down into the water and frayed by it */
    float high = 0.62 * max(uHigh.x * land(0, P.x), max(uHigh.y * land(1, P.x), uHigh.z * land(2, P.x))) * (0.75 + 0.5 * n1(P.x / 17.0, 123u)); lay(k, mix(PEAK, DEEP, 0.45), smoothstep(high, high * 0.25, d + 9.0 * (vnoise(vec2(b.x / 26.0, d / 2.2), 124u) - 0.5)) * 0.42 * (1.0 - 0.6 * uNight));
    lay(k, mix(GLEAM, SKY_LOW, 0.5), calm * 0.75); lay(k, GLOW, uGlow.y * bell(b.x, uGlow.x + 10.0 * (a2 - 0.5), 46.0 + 90.0 * deep) * smoothstep(0.42, 0.72, a2 * 0.6 + fine2 * 0.5) * (1.0 - 0.5 * deep) * 1.4); k.x *= 1.0 - 0.22 * deep * deep;
    under(k, smoothstep(-1.2, 1.2, d));
  } else if (d > -1.0) {
    /* a table before the window: dark walnut that takes a long soft light */
    float grainy = vnoise(vec2(b.x / 210.0, d / 3.4), 131u) * 0.55 + vnoise(vec2(b.x / 90.0, d / 1.5), 132u) * 0.45;
    k = mix(SHADOW, mix(EARTH, SHADOW, 0.35), clamp(0.62 + (grainy - 0.5) * 0.5 - 0.55 * deep + 0.22 * bell(b.x, 330.0, 260.0), 0.0, 1.0)); lay(k, mix(ROAD, EARTH, 0.4), exp(-d * d / 9.0) * 0.55);
    under(k, smoothstep(-1.0, 1.0, d));
  }
}

/* what stands in the country, and the red earth it stands on */
void nearby(float middle, float down_, float floor_){
  vec3 k; vec4 r; vec2 way; float base, m;
  /* tawny rocks close by on both sides */
  if (uBell[12].y > 0.0) {
    base = near - gap * 0.06 + 8.0; float high = min(gap * 0.58, 116.0);
    if (q.y > base - 1.44 * high && q.y < base + 13.0) {
      float foot = q.y + 9.0 * (vnoise(vec2(q.x / 17.0, 7.0), 115u) - 0.5);
      r = rocks(q + 17.0, base + 7.0, 27.0, min(gap * 0.33, 62.0), 1.0, 2.0, 16u);
      if (r.x > 0.0) { m = relief(q, r, 7.0, 16u); k = mix(mix(DARK, SHADOW, 0.35), mix(ROAD, EARTH, 0.50), smoothstep(0.34, 1.0, m)); lay(k, mix(DARK, EARTH, 0.30), smoothstep(0.5, 1.05, r.z) * 0.75); under(k, r.x * 0.96 * smoothstep(base + 8.0, base - 3.0, foot)); }
      if (OPEN) r = rocks(q, base, 40.0, high, 1.0, 2.6, 15u); else return;
      if (r.x > 0.0) { m = relief(q, r, 10.0, 15u); k = mix(mix(DARK, DEEP, 0.16), mix(ROAD, HILL, 0.42), smoothstep(0.26, 1.0, m)); lay(k, mix(DARK, EARTH, 0.35), smoothstep(0.55, 1.05, r.z) * 0.7); under(k, r.x * 0.95 * smoothstep(base + 1.0, base - 11.0, foot)); }
    }
  }
  /* red earth on both sides of the valley: how much of it covers what lies behind */
  float hump = 0.62 * smoothstep(330.0, 0.0, P.x) + 0.50 * smoothstep(760.0, 1000.0, P.x), top_ = near - gap * (0.10 + hump * 0.42) * uAlso.w, red = 0.0;
  if (q.y > top_ - 16.0) { top_ += 9.0 * (n1(P.x / 46.0, 63u) - 0.5) + 4.0 * (n1(P.x / 13.0, 65u) - 0.5); red = q.y > top_ + 9.5 ? 1.0 : smoothstep(-2.4, 3.0, q.y - top_ + 3.0 * (earth().y - 0.5)); }
  /* trees, the near ones first; what stands at the water stands in it once more */
  for (int i = 7; i >= 0 && OPEN; i--) {
    vec4 T = uTree[i]; if (T.z <= 0.0 || (sea > 0.5 && T.y > 0.3)) continue; float n = T.y; T.y = far + gap * n + (n < 0.3 ? 6.0 : 0.0); T.z *= mix(gap, 200.0, 0.45); if (abs(P.x - T.x) > T.z * 0.66 || b.y < T.y - 1.13 * T.z) continue; tremble();
    vec2 a = tree(mix(P, q, 0.15), T, 200u + uint(i) * 11u); float away = 1.0 - smoothstep(0.08, 0.60, n);
    vec3 lo = mix(mix(DARK, EARTH, 0.16), mix(PEAK, DEEP, 0.40), away), hi = mix(mix(HILL, ROAD, 0.55), mix(FAR_HILL, GLEAM, 0.18), away); if (uCountry == 1) hi = mix(lo, hi, 0.42); if (T.w > 1.5 && T.w < 2.5) { lo = mix(DARK, GRASS, 0.18); lo.y -= 0.012; hi = mix(GRASS, HILL, 0.35); hi.y -= 0.010; }
    under(mix(lo, hi, a.y * a.y * (2.0 - a.y)), a.x);
    if (uHas.y > 0.8 && n < 0.9 && b.y > T.y && red < 1.0) { a = tree(vec2(P.x + 9.0 * (vnoise(vec2(P.x / 23.0, P.y / 1.7), 88u) - 0.5), 2.0 * T.y - P.y), T, 200u + uint(i) * 11u); if (a.x > 0.0) under(mix(mix(lo, hi, a.y * 0.4), lake(), 0.36), a.x * (1.0 - rise(q, floor_ + 8.0, 20.0, 170.0, 1.8, 101u).x) * (1.0 - red) * smoothstep(0.0, 3.0, b.y - T.y) * 0.58); }
  }
  /* small sails in the harbour */
  if (uAlso.z > 0.5) for (int i = 3; i >= 0; i--) {
    vec2 at = vec2(i == 0 ? 520.0 : i == 1 ? 668.0 : i == 2 ? 334.0 : 604.0, far + gap * (i == 0 ? 0.16 : i == 1 ? 0.26 : i == 2 ? 0.30 : 0.08)); float z = i == 3 ? 9.0 : i == 0 ? 14.0 : 19.0; vec2 e = (P - at) / z; if (abs(e.x) > 1.2 || e.y < -1.7 || e.y > 0.5 || sea > 0.5 && i < 3) continue;
    float hull = smoothstep(0.10, -0.06, abs(e.y - 0.06 - 0.10 * e.x * e.x) - 0.10 + 0.05 * abs(e.x)) * smoothstep(1.0, 0.86, abs(e.x)), y = (e.y + 1.45) / 1.35, sail = y > 0.0 && y < 1.0 ? smoothstep(0.10, -0.04, abs(e.x + 0.10 - 0.16 * y) - 0.42 * y * (1.15 - 0.45 * y)) : 0.0;
    under(mix(lake(), DEEP, 0.5), smoothstep(0.9, 0.2, abs(e.x)) * smoothstep(0.16, 0.24, e.y) * smoothstep(0.50, 0.24, e.y) * 0.4); under(mix(DARK, PEAK, 0.30), hull * 0.80); under(mix(mix(STONE, GLOW, 0.55), mix(STONE, PEAK, 0.45), smoothstep(-0.1, 0.35, e.x * uWay.x)), sail * 0.80);
  }
  if (!OPEN) return;
  /* the road that winds down over the red earth on the left */
  if (uHas.w > 0.1) {
    way = winding(q, middle + down_ + gap * 0.12, near + 34.0, 214.0, -52.0, 104.0, 2.0, 0.9, 30.0);
    if (way.x < 2.2) { under(mix(mix(ROAD, EARTH, 0.40), mix(ROAD, GLOW, 0.36), vnoise(q / vec2(17.0, 2.4), 82u)), smoothstep(1.35, 0.40, way.x + 0.5 * (vnoise(q / vec2(9.0, 3.0), 84u) - 0.5)) * (0.45 + 0.42 * way.y) * uHas.w); under(mix(DARK, EARTH, 0.45), smoothstep(2.2, 1.0, way.x) * 0.45 * uHas.w); }
  }
  if (red > 0.0) under(mix(mix(EARTH, ROAD, 0.42), mix(EARTH, SHADOW, 0.55), clamp(0.12 + 0.62 * clamp((q.y - top_) / max(near - top_, 8.0), 0.0, 1.0) + (earth().x - 0.5) * 1.0 + (earth().y - 0.5) * 0.55, 0.0, 1.0)), red);
  /* the river on the right, with a small bridge */
  if (uHas.z > 0.5 && OPEN) {
    way = winding(q, middle - 14.0, near + 60.0, 858.0, -104.0, 92.0, 1.45, 3.0, 46.0);
    float by = middle + gap * 0.155, L = 58.0; vec2 e = q - vec2(806.0, by); float crown = -4.0 * (1.0 - e.x * e.x / (L * L)) + 0.03 * e.x;
    if (abs(e.x) < L + 8.0 && abs(e.y) < 22.0) {
      float body = smoothstep(crown - 1.8, crown + 0.6, e.y) * smoothstep(9.5, 7.0, e.y) * smoothstep(L + 4.0, L - 6.0, abs(e.x)), ax = mod(e.x + L, 29.0) - 14.5, arch = smoothstep(1.15, 0.80, length(vec2(ax / 10.0, (e.y - 9.0) / 8.6)));
      vec3 st = mix(mix(ROAD, GLOW, 0.30), EARTH, 0.20 + 0.6 * vnoise(q / vec2(5.0, 2.0), 85u)); lay(st, mix(EARTH, DARK, 0.6), smoothstep(0.5, 6.0, e.y - crown) * 0.55);
      under(mix(DARK, DEEP, 0.4), body * arch * 0.62); under(st, body * (1.0 - arch) * 0.90);
    }
    if (way.x < 2.4) {
      k = mix(mix(WATER, DEEP, 0.30), mix(GLEAM, GLOW, 0.34), vnoise(vec2(b.x / 30.0, b.y / 1.9), 81u) * 0.62); lay(k, mix(DEEP, DARK, 0.35), smoothstep(0.15, 1.0, way.x + 0.5 * (vnoise(q / vec2(16.0, 5.0), 83u) - 0.5)) * 0.62);
      under(k, smoothstep(1.25, 0.55, way.x) * 0.86); under(mix(DARK, HILL, 0.25), smoothstep(2.4, 0.9, way.x) * 0.50);
    }
  }
}

/* the valley, and range behind range: green ones, then blue ones, each with its foot in the mist */
void valley(float floor_){
  vec3 k; bool still_ = uHas.y > 0.8;
  if (q.y > floor_ - 16.0) {
    /* its floor, ochre and olive */
    float base = floor_ + (34.0 + 10.0 * n1(P.x / 130.0, 62u)) * (still_ ? 0.5 : 1.0), t = clamp((b.y - floor_) / max(near - floor_, 20.0), 0.0, 1.0); vec3 f = range(q, base, 24.0, 120.0, 1.6, 111u);
    if (f.x > 0.0) under(mix(mix(EARTH, DARK, 0.62), mix(ROAD, EARTH, 0.30), clamp(0.10 + f.y * 0.62 + (earth().x - 0.5) * 0.8 + (earth().y - 0.5) * 0.55, 0.0, 1.0)), f.x * smoothstep(-0.05, 0.35, t));
    if (OPEN) f = range(q, floor_ + 8.0, 20.0, 170.0, 1.8, 101u); else return;
    if (f.x > 0.0) under(mix(mix(HILL, DARK, 0.45), mix(ROAD, HILL, 0.45), clamp(0.25 + f.y * 0.55 + (earth().x - 0.5) * 0.9 + (earth().y - 0.5) * 0.5, 0.0, 1.0)), f.x);
  }
  /* broken rocks on low banks that run out into the lake, cream on the lit side: only where the land is ice and air */
  if (uCountry == 1) for (int i = 1; i >= 0 && OPEN; i--) {
    float y0 = far + gap * (i == 0 ? 0.34 : 0.60), s_ = i == 0 ? 1.0 : 1.35, x0 = i == 0 ? 0.0 : 340.0; vec4 z = alps(q + vec2(x0, 0.0), 2, y0, 30.0 * s_, min(gap * 0.40, 84.0) * s_, 0.52, 1.8, 171u + uint(i) * 20u); bool low = P.y > y0 - 20.0 && P.y < y0 + 32.0; if (z.x <= 0.0 && !low) continue;
    float ran = land(2, P.x + x0), thick = 17.0 * s_ * smoothstep(0.03, 0.50, ran + 0.30 * (n1(P.x / 52.0, 174u + uint(i)) - 0.5)), in_ = (P.y - y0 + 4.0 + 5.0 * (n1(P.x / 21.0, 176u) - 0.5)) / max(thick, 0.5) + 0.5 * (vnoise(vec2(P.x / 36.0, P.y / 2.6), 177u) - 0.5);
    vec3 bank = mix(mix(PEAK, DEEP, 0.55), mix(FAR_HILL, STONE, 0.30), clamp(0.55 - 0.5 * in_ + 0.9 * (vnoise(q / vec2(13.0, 3.4), 178u) - 0.5), 0.0, 1.0));
    if (z.x > 0.0) { k = mix(mix(PEAK, DEEP, 0.50 + 0.18 * float(i)), mix(STONE, GLEAM, 0.55), smoothstep(0.10, 0.92, z.y)); if (z.z < 0.5) lay(k, sky(), 0.22 * (1.0 - smoothstep(0.0, 0.5, z.z))); lay(k, bank, smoothstep(0.62, 1.0, z.z) * 0.90); under(k, z.x * 0.96 * smoothstep(1.22, 0.96, z.z + 0.16 * (vnoise(vec2(P.x / 9.0, 2.0), 173u) - 0.5))); }
    under(bank, smoothstep(-0.30, 0.12, in_) * smoothstep(1.15, 0.35, in_) * smoothstep(1.5, 6.0, thick) * 0.92);
  }
  vec3 air = mix(mist, FAR_HILL, 0.42); float hills = uHas.x, wide_ = 1.0 - hills;
  for (int i = still_ ? 2 : 4; i >= 0 && OPEN; i--) {
    float t = float(i) / 4.0, s_ = float(i), hi = mix(24.0, min(74.0, gap * 0.27), t) * (0.30 + 0.70 * hills), base = far + mix(16.0, gap * 0.56, pow(t, 1.1));
    /* a sheet of water behind the last two ranges: wide on the left, a reach of the river on the right */
    if (i == 2 && !still_) {
      float lies = clamp(bell(P.x, 214.0, 150.0) + 0.9 * bell(P.x, 868.0, 84.0), 0.0, 1.0), up = gap * 0.052 * lies, y = b.y - (far + gap * 0.335);
      if (lies > 0.03 && y > -up - 5.0) { y += 5.0 * (n1(P.x / 90.0, 66u) - 0.5); float rip = vnoise(vec2(b.x / 70.0, b.y / 2.3), 67u) * 0.6 + vnoise(vec2(b.x / 22.0, b.y / 1.2), 68u) * 0.4; under(mix(mix(WATER, DEEP, 0.12), mix(GLEAM, GLOW, 0.22), clamp(0.10 + 0.72 * rip + 0.35 * smoothstep(0.0, -up, y), 0.0, 1.0)), smoothstep(-up - 2.5, -up + 1.5, y) * smoothstep(0.03, 0.16, lies) * 0.95); }
    }
    if (q.y < base - 0.5 * mix(10.0, 26.0, t) - 1.11 * hi - 3.6) continue;
    float there = still_ ? smoothstep(0.34, 0.52, n1(P.x / 170.0 + s_ * 3.3, 47u)) : 1.0; if (there <= 0.0) continue;
    float broad = mix(78.0, 150.0, t); vec2 a = rise(q, base + (n1(P.x / 210.0 + s_ * 2.7, 40u + uint(i)) - 0.5) * mix(10.0, 26.0, t), hi, broad, mix(3.6, 2.2, t), 6u + 9u * uint(i)); if (a.x <= 0.0) continue;
    /* the foot: mist on the far ones, water in some of the hollows, and where the lake is wide nothing else */
    float foot = smoothstep(hi * 0.45, hi * mix(1.15, 1.9, t), a.y), much = smoothstep(0.5, 0.9, uHas.y), sunk = foot * mix(0.95, 0.70, t) + foot * 0.25 * much;
    if (sunk < 1.0) {
      float light = flank(q, a.y, hi, broad, 6u + 9u * uint(i)); vec3 dark = mix(mix(PEAK, DEEP, 0.85), mix(DEEP, DARK, 0.55), t), lit = mix(mix(FAR_HILL, GLEAM, 0.22), mix(HILL, ROAD, 0.42), t * t); dark = mix(dark, mix(PEAK, FAR_HILL, 0.4), wide_ * 0.75); lit = mix(lit, mix(FAR_HILL, mist, 0.6), wide_ * 0.75);
      float wrinkle = vnoise(vec2(q.x / mix(30.0, 52.0, t), q.y / mix(1.7, 2.8, t)), 60u + uint(i)) - 0.5;
      k = mix(dark, lit, clamp(smoothstep(0.14, 1.0, light) * 0.80 + wrinkle * 0.16 + 0.34 * lumpy(P / mix(vec2(6.0, 4.5), vec2(11.0, 7.0), t), 48u + uint(i)) * (0.3 + light), 0.0, 1.0));
    }
    if (sunk > 0.0) { float wet = much < 1.0 ? max(smoothstep(0.42, 0.66, n1(P.x / 150.0 + s_ * 5.1, 70u + uint(i))), much) : 1.0; vec3 low = mix(air, WATER, 0.45); if (wet > 0.0) low = mix(low, lake(), wet); if (sunk < 1.0) lay(k, low, sunk); else k = low; }
    lay(k, air, mix(0.34, 0.10, t)); k.x *= mix(0.94, 0.90, t);
    under(k, a.x * mix(0.90, 1.0, t) * there);
  }
  /* low dark hills hide most of the line where the water begins: it shows in a gap or two */
  if (OPEN && q.y > far - 40.0 && q.y < far + 62.0) {
    float there = smoothstep(0.36, 0.50, n1(P.x / 230.0 + 1.7, 38u)); vec3 a = there > 0.0 ? range(q, far + 15.0, 46.0 * (0.30 + 0.70 * there), 96.0, 2.8, 131u) : vec3(0.0);
    if (a.x > 0.0) { k = mix(mix(mix(PEAK, DEEP, 0.60), mist, 0.12), mix(FAR_HILL, mist, 0.26), smoothstep(0.25, 1.0, a.y) * 0.85); lay(k, haze, smoothstep(11.0, 36.0, a.z)); under(k, a.x * there * smoothstep(46.0, 28.0, a.z)); }
  }
  if (OPEN && b.y > far - 22.0) under(lake(), smoothstep(-15.0, 7.0, b.y - far + 14.0 * (n1(P.x / 74.0, 36u) - 0.5)));
}

/* a town on the shore, spires in the haze, and the mountains */
void beyond(){
  vec3 k; vec4 r;
  /* walls and towers no bigger than a grain of rice */
  if (uAlso.x > 0.5 && P.y > far - 36.0 && P.y < far + 8.0) {
    float env = clamp(bell(P.x, 446.0, 60.0) + 0.55 * bell(P.x, 610.0, 34.0), 0.0, 1.0), base = far + 4.0; vec3 wall_ = mix(STONE, mist, 0.52);
    if (env > 0.06) for (int j = 1; j >= 0; j--) for (int i = 1; i >= -1; i--) {
      float cell = j == 0 ? 7.0 : 10.0, n = floor(P.x / cell) + float(i); vec4 h = rnd4(uint(int(n) + 500) * 911u + uint(j) * 71u + sd); if (h.w < 0.25) continue;
      float x0 = (n + 0.5 * h.x) * cell, w = cell * (0.45 + 0.6 * h.y), H = env * (j == 0 ? 9.0 + 14.0 * h.z + (h.x > 0.72 ? 15.0 : 0.0) : 5.0 + 6.0 * h.z), top_ = base - H; if (j == 0 && h.x > 0.72) w = 3.2;
      if (h.y > 0.35) { float y = (P.y - top_ + w * 0.42) / (w * 0.42); if (y > 0.0 && y < 1.0) under(mix(wall_, EARTH, 0.42), smoothstep(0.8, -0.6, abs(P.x - x0 - w * 0.5) - w * 0.56 * y) * 0.7); }
      under(mix(mix(wall_, PEAK, 0.50), mix(wall_, GLOW, 0.35), step((P.x - x0 - w * 0.55) * uWay.x, 0.0)), box(P, vec2(x0, top_), vec2(x0 + w, base + 2.0)) * 0.86);
    }
  }
  /* low blue hills instead of rocks, and two spires */
  if (uAlso.y > 0.5) {
    for (int i = 1; i >= 0; i--) { vec2 e = P - vec2(i == 0 ? 652.0 : 678.0, far + 5.0); float h = i == 0 ? 44.0 : 66.0, w = i == 0 ? 4.4 : 3.8, y = -e.y / h, half_ = y < 0.50 ? w : y < 0.56 ? w * 1.3 : w * 1.05 * max(1.0 - y, 0.0) / 0.44; if (y > 0.0 && y < 1.0) under(mix(mix(FAR_HILL, PEAK, 0.55), mix(FAR_HILL, mist, 0.35), step(e.x * uWay.x, -w * 0.1)), smoothstep(0.9, -0.5, abs(e.x) - half_) * 0.85); }
    vec3 a = range(q, far + 3.0, 30.0, 210.0, 2.4, 141u), a2 = range(q, far + 9.0, 40.0 * (0.35 + 0.65 * smoothstep(620.0, 300.0, P.x)), 150.0, 2.0, 151u);
    under(mix(mix(FAR_HILL, PEAK, 0.72), mix(FAR_HILL, mist, 0.16), a.y * 0.4 + a2.y * 0.6), a2.x); under(mix(mix(FAR_HILL, mist, 0.30), mix(FAR_HILL, mist, 0.52), a.y), a.x * 0.95);
  }
  if (!OPEN) return;
  /* The mountains. The air is thickest at their tops, which are hardly more than the sky; downward they gain body, and only the very foot stands in mist. */
  vec3 air = sky();
  if (uHigh.z > 1.0) { r = alps(q + vec2(31.0, 0.0), 2, far + 6.0, 34.0, uHigh.z, uSteep * 0.80, 2.4, 3u); k = mix(mix(PEAK, DEEP, 0.72), mix(FAR_HILL, mist, 0.38), smoothstep(0.12, 0.95, r.y)); k.x -= 0.05 * smoothstep(0.3, 0.9, r.z); lay(k, air, 0.36 * (1.0 - smoothstep(0.0, 0.50, r.z))); lay(k, haze, smoothstep(0.58, 1.0, r.z)); under(k, r.x * 0.97); }
  if (uHigh.y > 1.0 && OPEN) { r = alps(q, 1, far + 3.0, 66.0, uHigh.y, uSteep, 3.2, 2u); k = mix(mix(PEAK, DEEP, 0.40), mix(FAR_HILL, mist, 0.52), smoothstep(0.08, 0.92, r.y)); k.x -= 0.06 * smoothstep(0.3, 0.9, r.z); lay(k, air, 0.70 * (1.0 - smoothstep(0.0, 0.60, r.z))); lay(k, haze, smoothstep(0.55, 1.0, r.z)); under(k, r.x * 0.96); }
  if (uHigh.x > 1.0 && OPEN) { r = alps(q + 4.0, 0, far - 1.0, 88.0, uHigh.x, uSteep * 1.10, 5.0, 1u); k = mix(mix(FAR_HILL, PEAK, 0.25), mix(mist, FAR_HILL, 0.12), smoothstep(0.08, 0.90, r.y)); lay(k, air, 0.80 - 0.42 * smoothstep(0.0, 0.70, r.z)); lay(k, haze, smoothstep(0.50, 0.98, r.z)); under(k, r.x * 0.92); }
  under(air, 1.0);
}

void main(){
  b = p * uView.z + uView.xy; P = vec2(500.0 + (b.x - 500.0) * uWay.x + uWay.y, b.y);
  sd = uint(uSeed) * 977u; far = uLie.x + 12.0 - 24.0 * smoothstep(380.0, 640.0, P.x); near = edge(b.x); gap = max(near - far, 40.0); sea = uLie.z > 1.5 && uLie.z < 2.5 ? 1.0 : 0.0;
  mist = mix(SKY_LOW, GLOW, 0.30); haze = mix(mix(WATER, FAR_HILL, 0.45), mix(GLEAM, mist, 0.5), 0.55);
  float free_ = smoothstep(0.10, 0.28, uLie.w); ground(free_);
  /* he invents only as much of the country as he may: without it there is a sky, and indoors the black room of the Ermine */
  if (OPEN && free_ < 1.0) { vec2 w = (b - vec2(420.0, 330.0)) / vec2(560.0, 470.0); under(uLie.z < 0.5 || uLie.z > 2.5 ? vec3(0.185 + 0.085 * exp(-dot(w, w) * 1.6) + 0.020 * (fbm(b / 90.0 + 4.0, 4) - 0.5), 0.010, 0.026) : mix(sky(), mix(mist, EARTH, 0.35), smoothstep(-30.0, 60.0, b.y - far)), 1.0 - free_); }
  if (OPEN) {
    if (b.y > far - 0.45 * 330.0) tremble(); // the highest top is lower
    if (b.y > far - 340.0) {
      float middle = far + gap * 0.54, down_ = uHas.y > 0.8 ? gap * 0.20 : 0.0, floor_ = middle + down_ + 20.0 + 16.0 * (n1(P.x / 95.0, 61u) - 0.5) + 16.0 * bell(P.x, 250.0, 130.0) - 6.0 * bell(P.x, 800.0, 160.0);
      nearby(middle, down_, floor_); if (OPEN) valley(floor_);
    }
    if (OPEN) beyond();
  }
  o = vec4(seen / max(1.0 - left, 0.01), 1.0);
}`

/** The trees of a country, and never the same ones: some are missing, the others stand a little elsewhere and are younger or older. */
const woods = (country: number, seed: number): number[] => LANDS[country]!.tree.map((v, i, t) => {
  const u = (n: number) => unit(seed, i >> 2, n, 83)
  return i % 4 === 0 ? v + (u(1) - 0.5) * 76 : i % 4 === 1 ? clamp(v + (u(2) - 0.5) * 0.10, 0.05, 0.98) : i % 4 === 2 ? (t.length > 4 && u(0) < 0.38 ? 0 : v * lerp(0.74, 1.22, u(3))) : v
})

export function drawVista(g: Gfx, into: Target, v: Vista, look: Look) {
  const c = new Float32Array(PAINTS.length * 3), l = LANDS[v.country]!, bell = new Float32Array(48), tree = new Float32Array(32)
  PAINTS.forEach((r, i) => c.set(toLab(aged(look, v.age, r, v.night)), i * 3))
  const white = toLab(aged(look, v.age, 'snow', v.night)), cold = blend(white, toLab(aged(look, v.age, 'hillFar', v.night)), 0.45)
  // the hills under snow keep only their shade
  if (v.white) for (const [r, by] of [['hill', 0.50], ['grass', 0.62], ['ground', 0.62], ['path', 0.75], ['foliageDark', 0.15]] as const) { const i = PAINTS.indexOf(r) * 3; c.set(blend([c[i]!, c[i + 1]!, c[i + 2]!], cold, by), i) }
  ;[l.far, l.massif, l.broken, l.near].forEach((row, i) => bell.set(row, i * 12))
  tree.set(woods(v.country, v.seed))
  for (let i = 0; i < 8; i++) if ((v.cut >> i) & 1) tree[i * 4 + 2] = 0
  g.quad(g.pass('leonardo:vista', VISTA_FS), into, {
    uC: c, uWhite: [...white, v.white ? 1 : 0], uBell: bell, uTree: tree, uHas: l.has, uAlso: l.also, uSoil: l.soil, uSteep: l.steep, uCountry: v.country, uHigh: [...l.high.map((h) => Math.min(v.far * h, 330 * h)), 0], uWay: [v.turn, v.shift],
    uEdge: v.edge, uLie: [v.far, v.near, v.floor, v.open], uSeed: v.seed % 997, uUnit: (1000 / into.w) * v.view[2], uNight: v.night, uGlow: v.glow, uView: v.view,
  })
}

/** Where the red earth before the valley begins, at 33 places across: behind this line a mountain has its feet. The same sum as `top_` in the shader. */
export const bankOf = (v: Vista): Float32Array => v.edge.map((y, i) => {
  const x = 500 + ((i / 32) * 1000 - 500) * v.turn + v.shift, gap = Math.max(y - v.far - 12 + 24 * ease(380, 640, x), 40)
  return y - gap * (0.1 + 0.42 * (0.62 * ease(330, 0, x) + 0.5 * ease(760, 1000, x))) * LANDS[v.country]!.also[3]!
})

/** What stands on the ground, and does not float over it. */
const STANDING = new Set<string>([...BEASTS, 'house', 'castle', 'tree', 'conifer', 'palm', 'figure', 'car', 'bicycle', 'snowman', 'flower', 'mushroom', 'vase', 'duck', 'snail', 'tent', 'campfire', 'chair', 'table'])
/** Where the land lies in this scene. `at` gives the height of the visitor's own ground line, if there is one. */
export function vistaOf(scene: Scene, at: ((x: number) => number) | null, level: number, framed: { x: number; y: number; w: number; h: number } | null = null, up: Box[] = []): Vista {
  const k = framed ? Math.min(1000 / framed.w, 800 / framed.h) : 1, view: Vista['view'] = framed ? [500 - (framed.x + framed.w / 2) * k, 400 - (framed.y + framed.h / 2) * k, k] : [0, 0, 1]
  const { mood, imagination: im, night, seed } = scene, out = mood === 'landscape' || mood === 'seascape', y = out || mood === 'still' ? level : 640
  const far = mood === 'seascape' ? y : out ? Math.max(70, y - Math.min(190, 60 + y * 0.24)) : 322, edge = new Float32Array(33), u = (n: number) => unit(seed, n, 71)
  const lamp = scene.lights[0] ? [scene.lights[0].x, scene.lights[0].y, scene.lights[0].r, scene.lights[0].kind === 'moon' ? 1 : 0] : null
  for (let i = 0; i < 33; i++) edge[i] = out && at ? at((i / 32) * 1000) : y
  /* the ground comes up to whatever was drawn standing higher: nothing hangs in the air */
  if (out && mood !== 'seascape') for (const { x, y: top, w, h } of [...scene.objects.filter((o) => STANDING.has(o.kind) && o.box.h > 24).map((o) => (o.kind === 'table' || o.kind === 'chair' ? { ...o.box, h: o.box.h * 0.80 } : o.box) /* its far legs stand higher */), ...up]) {
    const foot = top + h - 5
    for (let i = 0; i < 33; i++) { const q = (i / 32) * 1000, away = Math.max(x - q, q - x - w, 0), rise = edge[i]! - foot; if (rise > 0 && rise < 240) edge[i] = edge[i]! - rise * Math.exp(-((away / (90 + rise)) ** 2)) }
  }
  // a portrait wears his oldest varnish most of the time; everything else is as often cleaned
  const honey = mood === 'portrait' ? 0.7 : 0.35, age = u(1) < honey ? 0 : u(2) < 0.54 ? 1 : 2, country = Math.floor(u(3) * 4)
  const turn = u(4) < 0.5 ? 1 : -1, shift = Math.round((u(5) - 0.5) * 160)
  // what the visitor drew stands before open air, not before a tree
  let cut = 0
  if (out) woods(country, seed).forEach((_, i, t) => {
    if (i % 4 || !t[i + 2]) return
    const h = t[i + 2]! * lerp(y - far, 200, 0.45), x = 500 + (t[i]! - 500 - shift) * turn, foot = far + (y - far) * t[i + 1]!, w = h * (t[i + 3] === 2 ? 0.10 : 0.30)
    if (scene.objects.some((o) => o.kind !== 'line' && o.box.w * o.box.h > 1500 && Math.min(o.box.x + o.box.w, x + w) - Math.max(o.box.x, x - w) > 0.25 * Math.min(2 * w, o.box.w) && Math.min(o.box.y + o.box.h, foot) - Math.max(o.box.y, foot - h) > 0.25 * h)) cut |= 1 << (i / 4)
  })
  let corners = 0
  if (out && mood !== 'seascape' && im > 0.2) {
    const taken = [[-50, 210], [790, 1050]].map(([a, b]) => scene.objects.some((o) => o.box.y + o.box.h > y + 0.25 * (800 - y) && o.box.x < b! && o.box.x + o.box.w > a!)), first = u(6) < 0.62 ? 0 : 1
    for (const e of [first, 1 - first]) if (!taken[e] && (!corners || u(7) < 0.35)) corners |= 1 << e
  }
  return { corners, cut, far, near: y, floor: out ? (mood === 'seascape' ? 2 : 1) : mood === 'still' ? 3 : 0, edge, open: im, night, seed, view, glow: lamp ? [lamp[0]!, (lamp[3] ? 0.22 : 0.40) * (1 - 0.3 * night)] : [500, 0], country, age, turn, shift }
}
