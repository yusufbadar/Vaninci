/**
 * The sculptor's half of the job, shared by all three modes: turn flat regions into bodies.
 *
 * Every region is inflated twice by solving Poisson's equation: once inside its own outline (a muscle, a
 * petal, a lock of hair) and once inside the outline of the whole object it belongs to (the block it is cut
 * from). The first gives detail, the second the one big light and shade that makes a figure weigh something.
 * Folds are pressed into cloth, strands into hair and leaves into crowns, along the way the strokes run.
 *
 * Out comes `shape` at board resolution: slope.xy, height of the part, height of the mass (hundreds of units).
 */
import type { Fields, SceneUniforms } from '../../fields.ts'
import { type Gfx, PingPong, type Target, type Tex } from '../../gl.ts'
import { COLOR, DIR, HEAD, NOISE } from '../../glsl/common.ts'

/** What is pressed into the surface of a body. */
export const Grain = { plain: 0, strands: 1, leaves: 2, flat: 3 } as const

/**
 * How stage.ts writes on a fill what the shared maps have no room for. Unpacked by the GLSL below.
 *   guide.a   volume: 1 + 64 * object + part for bodies (and a half if it only rides on one, as a window does on a
 *             wall), 0 or less for flat ground (one step per layer)
 *   guide.b   swell in sixteenths; in 256ths the width of its folds (eight units a step), or for riders how far they
 *             stand out or in; its grain in 1024ths
 *   ids.a     under 0.5 how fine the brush is, over 0.5 how much it shines
 */
export const pack = {
  volume: (object: number, part: number) => 1 + (object % 15) * 64 + (part % 63),
  /** swell of the body it rides on, how far it stands out (1) or in (-1), and whether it is only a blush without an edge */
  /** the parts of a carved head: one body, its form taken from bust.ts */
  head: (object: number) => 1 + (object % 15) * 64 + 62,
  ride: (swell: number, out: number, soft = false) => Math.floor(swell * 16) / 16 + Math.round(7 + 7 * Math.max(-1, Math.min(1, out))) / 256 + (soft ? 1 : 0) / 1024,
  swell: (bulge: number, fold = 0, grain = 0) => Math.round(Math.min(1, Math.max(0, bulge)) * 15) / 16 + Math.min(15, Math.max(0, Math.round(fold / 8))) / 256 + grain / 1024,
  touch: (detail: number, glow = 0) => (glow > 0 ? 0.51 + 0.49 * Math.min(1, glow) : 0.49 * Math.min(1, Math.max(0, detail))),
}

/** Reading a pixel of the shared maps. The visitor's own paint (material 14) has no volume number: its colour tells one patch from the next. */
export const CELL = /* glsl */ `
uniform sampler2D uIds, uGuide, uSharp;
struct Cell { int mat; float vol, obj, swell, fold, ride; int grain; float part, touch; bool rides; };
Cell cellAt(ivec2 c){
  c = clamp(c, ivec2(0), ivec2(999, 799)); vec4 id = texelFetch(uIds, c, 0), g = texelFetch(uGuide, c, 0); Cell o;
  o.mat = int(id.r * 255.0 + 0.5); o.part = floor(id.g * 255.0 + 0.5); o.touch = id.a;
  o.ride = 0.0; o.rides = false;
  if (o.mat == 14) { vec3 q = floor(texelFetch(uSharp, c, 0).rgb * 5.0 + 0.5); o.vol = 2048.0 + 2.0 * dot(q, vec3(36.0, 6.0, 1.0)); o.obj = 40.0; o.swell = 0.5; o.fold = 0.0; o.grain = 3; return o; }
  o.vol = floor(g.a); o.obj = g.a > 0.5 ? floor((g.a - 1.0) / 64.0) : -1.0; int s = int(g.b * 1024.0 + 0.5), k = (s >> 2) & 15; o.swell = float(s >> 6) / 15.0; o.grain = s & 3;
  o.rides = g.a - o.vol > 0.25; o.ride = o.rides ? float(k - 7) / 7.0 : 0.0; o.fold = o.rides ? 0.0 : float(k) * 8.0; return o;
}
bool isHead(Cell c){ return c.mat != 14 && c.vol > 0.5 && int(c.vol - 1.0) % 64 == 62; }
`

/* one texel per cell of a level: volume, object, swell, fold width (-8 and less: leaves, which need no smearing; -1: a dressed flat; and a half: strands) */
const CELLS_FS = `${HEAD}${CELL}
in vec2 uv; out vec4 o;
void main(){ Cell c = cellAt(ivec2(uv * BOARD)); o = vec4(c.vol, c.obj, c.swell, c.grain == 3 ? -1.0 : c.grain == 2 ? -c.fold : c.fold + (c.grain == 1 ? 0.5 : 0.0)); }`

/* start a level from the coarser one, never across an outline */
const GROW_FS = `${HEAD}
in vec2 uv; uniform sampler2D uU, uFrom, uCells; out vec4 o;
void main(){
  ivec2 s = textureSize(uU, 0); vec2 q = uv * vec2(s) - 0.5; ivec2 b = ivec2(floor(q)); vec2 f = q - vec2(b); vec4 me = texelFetch(uCells, ivec2(gl_FragCoord.xy), 0); vec2 sum = vec2(0.0), n = vec2(1e-4);
  for (int i = 0; i < 4; i++) { ivec2 k = ivec2(i & 1, i >> 1), c = clamp(b + k, ivec2(0), s - 1); vec4 it = texelFetch(uFrom, c, 0); float w = (k.x == 1 ? f.x : 1.0 - f.x) * (k.y == 1 ? f.y : 1.0 - f.y); vec2 same = w * vec2(it.x == me.x, it.y == me.y); sum += same * texelFetch(uU, c, 0).rg; n += same; }
  o = vec4(me.x > 0.5 ? sum / n : vec2(0.0), 0.0, 1.0);
}`

/* one relaxation of  laplacian(u) = -4 swell + 4 u / top^2,  u = height squared, u = 0 on outlines; bodies cut by the edge of the board run on */
const RELAX_FS = `${HEAD}
in vec2 uv; uniform sampler2D uU, uCells; uniform float uStep; uniform vec2 uTop; out vec4 o;
void main(){
  ivec2 c = ivec2(gl_FragCoord.xy), s = textureSize(uU, 0); vec4 me = texelFetch(uCells, c, 0); if (me.x < 0.5) { o = vec4(0.0); return; }
  vec2 own = texelFetch(uU, c, 0).rg, sum = vec2(0.0); ivec2 e[4] = ivec2[4](ivec2(1, 0), ivec2(-1, 0), ivec2(0, 1), ivec2(0, -1));
  for (int i = 0; i < 4; i++) { ivec2 q = c + e[i]; if (q.x < 0 || q.y < 0 || q.x >= s.x || q.y >= s.y) { sum += own; continue; } vec4 it = texelFetch(uCells, q, 0); sum += vec2(it.x == me.x, it.y == me.y) * texelFetch(uU, q, 0).rg; }
  /* a dressed face rises within a hand's breadth and then runs level */
  vec2 top = me.w == -1.0 ? vec2(0.055, 0.16) : uTop; float a = uStep * uStep; o = vec4((sum + 4.0 * a * vec2(me.z, max(me.z, 0.55))) / (4.0 + 4.0 * a / (top * top)), 0.0, 1.0);
}`

/* Cloth and hair: smooth noise smeared along the strokes gives ridges that run, fan and meet the way hung cloth does.
   The walk never stops at an outline, it runs straight on: a sample lost or a sudden turn would leave steps across the folds. */
const WALK = /* glsl */ `
in vec2 uv; in vec2 p; uniform sampler2D uCells, uFlowMap, uGuide; out vec4 o;
/* what the builder asked for if anything: near an outline the eased map is already half the neighbour's */
vec2 run(vec2 q){ vec2 g = texelFetch(uGuide, clamp(ivec2(q), ivec2(0), ivec2(999, 799)), 0).xy; return half_(dot(g, g) > 0.01 ? g : textureLod(uFlowMap, q / BOARD, 0.0).xy); }
`
const SMEAR_FS = `${HEAD}${NOISE}${DIR}${WALK}
uniform float uSeed;
/* broad planes first, the smaller pleats only in places */
float take(vec2 q, float w, bool hair){ return hair ? vnoise(q / (w * 2.6) + uSeed * 0.37, 21u) * 0.5 + vnoise(q / (w * 0.8), 22u) * 0.5 : vnoise(q / (w * 1.35) + uSeed * 0.37, 21u) * 0.74 + vnoise(q / (w * 0.55), 22u) * 0.26; }
void main(){
  vec4 me = texelFetch(uCells, ivec2(gl_FragCoord.xy), 0); float w = me.w; if (w < 7.0) { o = vec4(0.0); return; } ivec2 s = textureSize(uCells, 0);
  bool hair = fract(w) > 0.25; w = floor(w); float stride = max(w * 0.17, 1.6), sum = take(p, w, hair), n = 1.0, mine = floor(texelFetch(uGuide, ivec2(p), 0).a); vec2 d0 = run(p);
  for (int side = -1; side <= 1; side += 2) {
    vec2 q = p, d = d0 * float(side);
    for (int i = 0; i < 30; i++) { /* a step shorter than half the noise is wide, or the samples show as rungs */
      q += d * stride; float k = 1.0 - float(i) / 31.0; sum += k * take(q, w, hair); n += k; if (texelFetch(uCells, clamp(ivec2(q * 0.5), ivec2(0), s - 1), 0).x != me.x || floor(texelFetch(uGuide, clamp(ivec2(q), ivec2(0), ivec2(999, 799)), 0).a) != mine) continue;
      vec2 e = run(q); float c = dot(e, d); if (abs(c) > 0.75) d = normalize(mix(d, c < 0.0 ? -e : e, 0.7));
    }
  }
  o = vec4(sum / n, 0.0, 0.0, 1.0);
}`
/* A walk that brushes past an outline jumps, which leaves rungs across the folds: iron them out with a short second
   smear. Averaging flattened the noise: stretch it back, then let each fold lean over, one side hard and one soft. */
const FOLDS_FS = `${HEAD}${DIR}${WALK}
uniform sampler2D uSmear;
void main(){
  vec4 me = texelFetch(uCells, ivec2(gl_FragCoord.xy), 0); float w = me.w; if (w < 7.0) { o = vec4(0.0); return; } bool hair = fract(w) > 0.25; w = floor(w);
  ivec2 s = textureSize(uCells, 0); float sum = texture(uSmear, uv).r, n = 1.0, stride = max(w * 0.085, 1.6); vec2 d0 = run(p);
  for (int side = -1; side <= 1; side += 2) {
    vec2 q = p, d = d0 * float(side);
    for (int i = 0; i < 12; i++) {
      q += d * stride; if (texelFetch(uCells, clamp(ivec2(q * 0.5), ivec2(0), s - 1), 0).x != me.x) break; float k = 1.0 - float(i) / 13.0; sum += k * textureLod(uSmear, q / BOARD, 0.0).r; n += k;
      vec2 e = run(q); float c = dot(e, d); if (abs(c) > 0.75) d = c < 0.0 ? -e : e;
    }
  }
  float x = clamp((sum / n - 0.5) * 4.4 + 0.5, 0.0, 1.0), k = x * 2.6, f = fract(k), lap = f * f * (3.0 - 2.0 * f) * (1.0 - smoothstep(0.74, 1.0, f));
  o = vec4((0.60 * x * x * (3.0 - 2.0 * x) + (hair ? 0.35 : 0.62) * lap - 0.42) * w * (hair ? 0.0085 : 0.0042), x, 0.0, 1.0);
}`

/** Reading a map between its texels without corners: a quadratic spline over 3 x 3 texels in four taps. */
export const SOFT = /* glsl */ `
vec4 soft(sampler2D t, vec2 q){
  vec2 s = vec2(textureSize(t, 0)), x = q * s, b = floor(x), f = x - b, w0 = 0.5 * (1.0 - f) * (1.0 - f), w2 = 0.5 * f * f, w1 = 1.0 - w0 - w2, g0 = w0 + w1 * 0.5, g1 = w1 * 0.5 + w2, a0 = (b + 0.5 - w0 / max(g0, 1e-4)) / s, a1 = (b + 0.5 + w2 / max(g1, 1e-4)) / s;
  return g0.y * (g0.x * textureLod(t, a0, 0.0) + g1.x * textureLod(t, vec2(a1.x, a0.y), 0.0)) + g1.y * (g0.x * textureLod(t, vec2(a0.x, a1.y), 0.0) + g1.x * textureLod(t, a1, 0.0));
}
`

/** Leaves lie over one another like tiles, tips pointing away from the crown's top; between them the drill has gone in. Returns height, and a number for the leaf. */
export const LEAVES = /* glsl */ `
vec2 leafAt(vec2 q, float size, vec2 way){
  vec2 g = q / size, b = floor(g); vec2 top = vec2(-0.55, 0.0);
  for (int i = 0; i < 9; i++) {
    ivec2 k = ivec2(b) + ivec2(i % 3 - 1, i / 3 - 1); float r = hash2(k, 71u), a = (hash2(k, 72u) - 0.5) * 1.5; vec2 c = vec2(k) + 0.5 + 0.75 * (vec2(hash2(k, 73u), hash2(k, 74u)) - 0.5), d = rot(way, a), e = g - c;
    float u = dot(e, d) / (0.86 + 0.3 * r), v = abs(dot(e, vec2(-d.y, d.x))) / 0.46, w = (1.0 - u * u) * (0.80 - 0.32 * u); if (abs(u) > 1.0 || v > w) continue;
    float m = v / max(w, 1e-3), h = 0.55 * r + 0.30 * u + 0.45 * (1.0 - m * m) - 0.22 * (1.0 - smoothstep(0.0, 0.16, v)); if (h > top.x) top = vec2(h, r);
  }
  return top;
}
/* away from the top of the mass, and always a little down */
vec2 leafWay(vec2 slope){ vec2 g = -slope; return normalize(g + vec2(0.0, 0.35 * length(g) + 0.02)); }
`

/** What stands between a spot and the light: 1 open, 0 shaded. `s` is the shape there, `t` the first step. */
export const SHADOW = /* glsl */ `
float openTo(sampler2D shape, vec2 p, vec3 key, vec4 s, bool solid){
  vec2 dir = normalize(key.xy); float rise = key.z / length(key.xy) * 0.82, h0 = solid ? 0.35 * s.z + 0.45 * s.w + 0.05 : 0.0, sh = 1.0, t = 3.0;
  for (int i = 0; i < 9; i++) { vec4 q = textureLod(shape, (p + dir * t) / BOARD, log2(max(t * 0.20, 1.0))); float h = 0.35 * q.z + 0.45 * q.w; h += 0.05 * smoothstep(0.02, 0.1, h); sh = min(sh, 0.5 + (h0 + 0.02 + 0.01 * t * rise - h) / (0.006 * t + 0.02)); t *= 1.48; }
  return smoothstep(0.0, 1.0, sh);
}
`

const SHAPE_FS = `${HEAD}${NOISE}${COLOR}${DIR}${CELL}${LEAVES}${SOFT}
in vec2 uv; in vec2 p; uniform sampler2D uU, uFolds, uMasses, uHeads; uniform vec2 uWeight; uniform vec3 uKey; uniform float uStrict; out vec4 o;
vec2 at(vec2 q, Cell me){ q = clamp(q, vec2(0.5), BOARD - 0.5); Cell c = cellAt(ivec2(q)); return vec2(c.vol == me.vol, c.obj == me.obj) * textureLod(uU, q / BOARD, 0.0).rg; }
float fold(vec2 q){ return soft(uFolds, q / BOARD).r; }
void main(){
  Cell me = cellAt(ivec2(p)); if (me.vol < 0.5) { o = vec4(0.0); return; }
  vec2 u = max(at(p, me), 0.0), dx = at(p + vec2(1.5, 0.0), me) - at(p - vec2(1.5, 0.0), me), dy = at(p + vec2(0.0, 1.5), me) - at(p - vec2(0.0, 1.5), me);
  vec2 wx = at(p + vec2(4.0, 0.0), me) - at(p - vec2(4.0, 0.0), me), wy = at(p + vec2(0.0, 4.0), me) - at(p - vec2(0.0, 4.0), me);
  /* heights are square roots: slope = grad(u) / 2h. Near an outline the narrow difference is right, inside the wide one is smoother */
  vec2 h = sqrt(u), k = smoothstep(vec2(0.06), vec2(0.22), h), gx = mix(dx / 0.03, wx / 0.08, k), gy = mix(dy / 0.03, wy / 0.08, k);
  vec2 inv = 0.5 / max(h, vec2(0.035)); vec2 part = vec2(gx.x, gy.x) * inv.x, mass = vec2(gx.y, gy.y) * inv.y;
  vec2 slope = uWeight.x * part + uWeight.y * mass; float up = h.x; vec4 cut = texelFetch(uHeads, ivec2(p), 0); bool head = isHead(me);
  if (head) { if (cut.w == 0.0 || (cut.w < 0.0 && uStrict > 0.5 && me.mat != 11)) { o = vec4(0.0); return; } slope = cut.xy; up = (cut.z - 0.45 * h.y) / 0.35; }
  if (me.grain < 2 && me.fold > 7.0) { vec2 g = vec2(fold(p + vec2(1.5, 0.0)) - fold(p - vec2(1.5, 0.0)), fold(p + vec2(0.0, 1.5)) - fold(p - vec2(0.0, 1.5))) / 0.03; slope += g; up += fold(p); }
  /* builders tell the planes of a box or a roof apart by lightness: lean them toward the light or away from it */
  if (me.grain == 3 && me.mat != 14) { vec3 c = toLab(texelFetch(uSharp, ivec2(p), 0).rgb); if (length(c.yz) < 0.03) slope += normalize(uKey.xy) * -clamp((c.x - 0.79) * 1.9, -0.42, 0.30); }
  if (me.grain == 2) {
    float w = max(me.fold, 8.0), a = w * 0.0030; vec2 way = leafWay(vec2(gx.y, gy.y)); up += a * leafAt(p, w, way).x;
    slope += a * vec2(leafAt(p + vec2(1.2, 0.0), w, way).x - leafAt(p - vec2(1.2, 0.0), w, way).x, leafAt(p + vec2(0.0, 1.2), w, way).x - leafAt(p - vec2(0.0, 1.2), w, way).x) / 0.024;
  } else {
    /* brow, sockets, nose and lips */
    float e = texelFetch(uMasses, ivec2(p), 0).r; vec2 d = vec2(1.5) / BOARD; up += e;
    slope += vec2(texture(uMasses, uv + vec2(d.x, 0.0)).r - texture(uMasses, uv - vec2(d.x, 0.0)).r, texture(uMasses, uv + vec2(0.0, d.y)).r - texture(uMasses, uv - vec2(0.0, d.y)).r) / 0.03;
  }
  float m = length(slope); if (m > 7.0) slope *= 7.0 / m; o = vec4(slope, up, h.y);
}`

/* which way the surface turns, to be averaged over a neighbourhood by its mipmaps */
const TENSOR_FS = `${HEAD}${DIR}
in vec2 uv; uniform sampler2D uShape; out vec4 o;
void main(){ vec4 s = textureLod(uShape, uv, 2.0); vec2 n = s.xy / sqrt(1.0 + dot(s.xy, s.xy)); o = vec4(dbl(n), dot(n, n), 1.0); }`
/* The way the hand goes: across a limb where there is one, bending as a bracelet does; along the run of cloth, hair,
   water and land; rising to the right, as a right-handed man hatches, where there is nothing to follow. */
const HAND_FS = `${HEAD}${DIR}${CELL}
in vec2 uv; in vec2 p; uniform sampler2D uTensor, uShape, uFlowMap; uniform float uRound; out vec4 o;
void main(){
  Cell c = cellAt(ivec2(p)); vec4 fl = texture(uFlowMap, uv), t = textureLod(uTensor, uv, 2.6) + 0.5 * textureLod(uTensor, uv, 4.2); vec2 d = t.xy / max(t.z, 0.02); float a = clamp(length(d) * 1.35 - 0.25, 0.0, 1.0);
  vec2 across = half_(mix(vec2(0.64, -0.77), d / max(length(d), 1e-3), a) + 1e-4), n = textureLod(uShape, uv, 2.0).xy; n /= sqrt(1.0 + dot(n, n));
  across = rot(across, -0.55 * a * dot(n, across));
  /* the brush follows the outline where the form turns away; crossing it there would leave a fringe */
  float steep = uRound * smoothstep(0.50, 0.80, length(n)); if (steep > 0.0) { vec2 e = normalize(vec2(-n.y, n.x) + 1e-5); across = normalize(mix(across, dot(e, across) < 0.0 ? -e : e, steep)); }
  /* a carved lock lies across its own slope */
  if (isHead(c) && c.mat == 7) { vec2 k = textureLod(uTensor, uv, 1.0).xy + 0.6 * textureLod(uTensor, uv, 2.2).xy; float m = length(k); vec2 q = m > 0.02 ? -k / m : dbl(across); o = vec4(q, 1.0, 1.0); return; }
  /* cloth is painted down its folds, never across them like a ladder */
  if (uRound > 0.5 && c.mat == 12 && c.fold < 8.0) across = vec2(-across.y, across.x);
  bool runs = c.vol < 0.5 || c.fold > 7.0 || c.mat == 10; vec2 q = runs ? fl.xy : dbl(across); o = vec4(q / max(length(q), 1e-4), runs ? 0.0 : a, 1.0);
}`

/** cells of each level, coarse to fine, and how often each is relaxed; the coarsest ones are what makes a big mass round */
const LEVELS: [w: number, h: number, steps: number][] = [[8, 6, 10], [16, 13, 12], [32, 25, 10], [63, 50, 8], [125, 100, 6], [250, 200, 5], [500, 400, 5]]

export class Body {
  private readonly levels: { cells: Target; u: PingPong; w: number; steps: number }[]
  private readonly smear: Target
  private readonly foldMap: Target
  private readonly state: Target
  private readonly tensor: Target
  private readonly way: Target
  private readonly g: Gfx

  constructor(g: Gfx) {
    this.g = g
    this.levels = LEVELS.map(([w, h, steps]) => ({ cells: g.target(w, h, [{ format: 'rgba16f', nearest: true }]), u: new PingPong(g.target(w, h, ['rg16f']), g.target(w, h, ['rg16f'])), w, steps }))
    this.smear = g.target(500, 400, ['r16f'])
    this.foldMap = g.target(500, 400, ['rg16f'])
    this.state = g.target(1000, 800, [{ format: 'rgba16f', mips: true }])
    this.tensor = g.target(250, 200, [{ format: 'rgba16f', mips: true }])
    this.way = g.target(250, 200, ['rgba16f'])
  }

  /** slope.xy, part height, mass height; mipmapped */
  get shape(): Tex { return this.state.tex[0]! }
  /** height and run (0..1) of folds and strands */
  get folds(): Tex { return this.foldMap.tex[0]! }
  /** Which way the hand goes, laid out like fields.flow: double-angle direction, how sure. */
  get hand(): Tex { return this.way.tex[0]! }

  /** Let everything swell, and lay cloth and hair in folds. `tops`: how high a broad part and a broad mass may rise. */
  swell(fields: Fields, su: SceneUniforms, tops: [number, number]) {
    const { g } = this
    const maps = { uIds: fields.ids, uGuide: fields.guide, uSharp: fields.sharp }
    const cells = g.pass('mb:cells', CELLS_FS), grow = g.pass('mb:grow', GROW_FS), relax = g.pass('mb:relax', RELAX_FS)
    let prev: { u: Tex; cells: Tex } | null = null
    for (const { cells: c, u, w, steps } of this.levels) {
      g.quad(cells, c, maps)
      if (prev) g.quad(grow, u.read, { uU: prev.u, uFrom: prev.cells, uCells: c.tex[0]! })
      else { g.bind(u.read); g.clear(0, [0, 0, 0, 0]) }
      for (let i = 0; i < steps; i++) { g.quad(relax, u.write, { uU: u.read.tex[0]!, uCells: c.tex[0]!, uStep: 10 / w, uTop: tops }); u.swap() }
      prev = { u: u.read.tex[0]!, cells: c.tex[0]! }
    }
    this.risen = prev!.u
    const along = { uCells: prev!.cells, uFlowMap: fields.flowGoal, uGuide: fields.guide }
    g.quad(g.pass('mb:smear', SMEAR_FS), this.smear, { ...along, uSeed: su.uSeed })
    g.quad(g.pass('mb:folds', FOLDS_FS), this.foldMap, { ...along, uSmear: this.smear.tex[0]! })
  }
  private risen: Tex | null = null

  /** Put the shape of all bodies together, and the way the hand goes over them. `weight`: how much of the relief is the part's own, how much the whole mass's; `masses`: a height map of features to add; `heads`: the carved ones; `round`: 1 if strokes follow the outline near it. */
  shaped(fields: Fields, su: SceneUniforms, weight: [number, number], masses: Tex, heads: Tex, strict: boolean, round: number) {
    const { g } = this, maps = { uIds: fields.ids, uGuide: fields.guide, uSharp: fields.sharp }
    g.quad(g.pass('mb:shape', SHAPE_FS), this.state, { ...maps, uU: this.risen!, uFolds: this.foldMap.tex[0]!, uMasses: masses, uHeads: heads, uStrict: strict ? 1 : 0, uWeight: weight, uKey: su.uKey })
    g.mips(this.shape)
    g.quad(g.pass('mb:tensor', TENSOR_FS), this.tensor, { uShape: this.shape })
    g.mips(this.tensor.tex[0]!)
    g.quad(g.pass('mb:hand', HAND_FS), this.way, { ...maps, uTensor: this.tensor.tex[0]!, uShape: this.shape, uFlowMap: fields.flowGoal, uRound: round })
  }
}
