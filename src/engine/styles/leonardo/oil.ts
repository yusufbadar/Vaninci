/**
 * Oil on poplar. Forms come out of a warm dark by soft light from the upper left; their shade turns red-brown and then
 * nearly black over a third of their width, and their edges melt, most of all where it is dark. The order of work is
 * his: the country behind, the bodies modelled in thin veils, a few fine touches, brown varnish, and five hundred
 * years of small cracks.
 */
import { evened, stains, strapped, uncombed } from './beasts.ts'
import { fromLab, toLab } from '../../color.ts'
import { Easel } from '../../compose.ts'
import { SCENE_GLSL } from '../../fields.ts'
import type { Gfx, Target, Tex } from '../../gl.ts'
import { COLOR, DIR, HEAD, NOISE } from '../../glsl/common.ts'
import type { Look, PaintContext } from '../../style.ts'
import { Material as M, type Box, type Composition, type Fill, type Kind, type Line, type Path, type Scene } from '../../types.ts'
import { askSitter, paintSitter, type Sitting } from './flesh.ts'
import { blend, Brush, Glaze, lab } from './glaze.ts'
import { type Dressed, dressed, OWN } from './dress.ts'
import { type Fire, firesOf } from './fire.ts'
import { drawAlps, RIM } from './alpine.ts'
import { swell, type Whole, wholeOf } from './whole.ts'
import { strays, type Studies, studiesOf } from './studies.ts'
import { beholder, type Framed, frameOf, HAIR, seat } from './seat.ts'
import { clamp, hash, unit } from './hand.ts'
import { type Organ, organOf, outlineOf } from './heart.ts'
import { area, boxOf, within } from './sheet.ts'
import { type Hull, hullsOf, laidFill, laidLine } from './boat.ts'
import { type Breaker, breakersOf } from './waves.ts'
import { type Pool, poolsOf } from './pools.ts'
import { carved, PEAR } from './silk.ts'
import { type Lily, liliesOf, spare } from './bridge.ts'
import { crafted, type Crafted } from './craft.ts'
import { drunk, type Glass, glassesOf } from './glass.ts'
import { breath, steamOf, type Wisp } from './steam.ts'
import { wordsOf } from './words.ts'
import { bared, islet, type Palm, palmsOf } from './palm.ts'
import { barely, type Fir, firsOf, type Gift, giftsOf, unwrapped } from './fir.ts'
import { heapsAmong, MEADOW, type Standing, standing, stuffOf } from './things.ts'
import { meadow, touches } from './touches.ts'
import { Lathe, turnedOf } from './turned.ts'
import { aged } from './palette.ts'
import { bankOf, drawVista, FACET, type Vista, vistaOf } from './vista.ts'
import { type Storm, stormsOf } from './storm.ts'
import { drawStorm } from './tempest.ts'
import { type Cord, cordsOf } from './cords.ts'

export interface OilPlan { /** strings and cables that hang free */ cords: Cord[]; /** a cloud that rains */ storm: Storm | null; /** the little flames on a cake */ wicks: { x: number; y: number; r: number }[]; /** flowers in a vase */ posies: { x: number; y: number; r: number; color: Fill['color'] | null }[]; /** fires in the open */ fires: Fire[]; /** many small things, each by itself */ sheet: Studies | null; lilies: Lily[]; /** things nobody can name */ stood: Standing | null; /** and what they were made into */ made: Crafted | null; scene: Scene; look: Look; vista: Vista; comp: Composition; sitters: Sitting[]; /** what floats */ hulls: Hull[]; /** by their object */ palms: Map<number, Palm>; /** lines that hang in the window, cut from wood */ cut: Set<number>; /** lines under a word */ under: Set<number>; /** what one sees through */ glasses: Map<number, Glass>; /** over a cup: whose lines it is, what was drawn and what the builders added */ steam: { of: Set<number>; drawn: Wisp[]; ours: Wisp[] }; /** drawn waves */ surf: Breaker[]; /** lakes and rivers */ pools: Pool[]; /** firs, with what hangs on them */ firs: Map<number, Fir>; /** presents under them, and the lines that were their ribbons */ gifts: Map<number, Gift>; tied: Set<number>; /** who stands in the picture, with their clothes */ stand: Dressed[]; framed: Framed | null; /** mountains with a white top */ snowy: Set<number>; wheels: Wheel[]; /** shadows on a floor: the brush lays them */ thrown: Box[]; /** things that hang from a cord */ hung: number[]; /** hearts drawn as he saw them */ organs: Map<number, Organ>; rain: { streaks: Path[]; drops: Fill[] } }
export interface Wheel { x: number; y: number; r: number; /** only a rim and spokes, one sees through it */ open?: boolean }
export const oils = new WeakMap<Composition, OilPlan>()

/* ------------------------------------------------------------------ the panel: what age did to the surface */

/** r: dark cracks, g: pale cracks (light caught in the dark paint), b: the tone of varnish and wood, a: fine grain. Painted once: every picture gets another corner of it, turned another way. */
const PANEL_FS = `${HEAD}${NOISE}
in vec2 uv; out vec4 o; uniform float uUnit, uNear;
float fine(float size){ return smoothstep(0.30, 0.95, size / uUnit); }
/* distance to the nearest border between cells: x in cell units, z a number of the border */
vec3 net(vec2 x, uint s){
  ivec2 n = ivec2(floor(x)); vec2 f = fract(x), mr = vec2(0.0); float md = 8.0; ivec2 mg = ivec2(0);
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { ivec2 g = ivec2(i, j); vec4 h = rnd4(uint(n.x + i + 4000) * 7919u + uint(n.y + j + 4000) * 104729u + s); vec2 r = vec2(g) + 0.14 + 0.72 * h.xy - f; float d = dot(r, r); if (d < md) { md = d; mr = r; mg = g; } }
  float e = 8.0, who = 0.0;
  for (int j = -2; j <= 2; j++) for (int i = -2; i <= 2; i++) { ivec2 g = mg + ivec2(i, j); if (i == 0 && j == 0) continue; vec4 h = rnd4(uint(n.x + g.x + 4000) * 7919u + uint(n.y + g.y + 4000) * 104729u + s); vec2 r = vec2(g) + 0.14 + 0.72 * h.xy - f; float d = dot(0.5 * (mr + r), normalize(r - mr)); if (d < e) { e = d; who = fract(h.z + float(mg.x + g.x + n.x * 2) * 0.37 + float(mg.y + g.y + n.y * 2) * 0.61); } }
  return vec3(e, 0.0, who);
}
void main(){
  const uint sd = 7u; vec2 p = uv * BOARD / uNear, q = p + (vec2(vnoise(p / 11.0, sd + 1u), vnoise(p / 11.0, sd + 2u)) - 0.5) * 7.0 + (vec2(vnoise(p / 3.2, sd + 3u), vnoise(p / 3.2, sd + 4u)) - 0.5) * 1.6;
  /* the wood moved under the paint, so the net is of small bricks; here and there a wide mesh, elsewhere hardly any */
  float where = smoothstep(0.30, 0.72, fbm(p / 150.0 + 2.0, 3)), wide = smoothstep(0.45, 0.62, vnoise(p / 210.0, sd + 9u));
  vec3 a = net(q / vec2(3.3, 2.7), sd + 11u), b = net(q / vec2(13.0, 17.0), sd + 12u);
  float wa = a.x * 3.0, wb = b.x * 15.0, hair = max(uUnit * 0.60, 0.20);
  float c1 = smoothstep(hair + 0.08, 0.0, wa) * smoothstep(0.22, 0.62, a.z + 0.35 * where) * min(1.0, 0.30 / hair), c2 = smoothstep(hair + 0.16, 0.03, wb) * smoothstep(0.25, 0.5, b.z + 0.2) * min(1.0, 0.45 / hair);
  float net_ = c1 * (0.45 + 0.55 * where) + 0.42 * c2 * wide;
  /* in the darks the light catches short upright cracks, thousands of them */
  vec2 w_ = vec2(p.x + 1.6 * (vnoise(p / vec2(9.0, 5.0), sd + 5u) - 0.5), p.y), g = w_ / vec2(6.4, 15.0) + vec2(0.0, 0.385 * floor(w_.x / 6.4)), n = floor(g); vec4 h = rnd4(uint(int(n.x) + 900) * 7919u + uint(int(n.y) + 900) * 104729u + sd + 13u);
  vec2 k = (fract(g) - vec2(0.2 + 0.6 * h.x, 0.5)) * vec2(6.4, 15.0); k.x += 0.05 * k.y * (h.z - 0.5) * 3.0;
  float glint = smoothstep(hair + 0.12, 0.0, abs(k.x)) * smoothstep(0.0, 1.6, (1.2 + 4.0 * h.y * h.y) - abs(k.y)) * step(h.w, 0.06 + 0.62 * smoothstep(0.42, 0.75, vnoise(p / vec2(60.0, 90.0), sd + 14u))) * min(1.0, 0.36 / hair);
  float grain = (vnoise(vec2(p.x / 1.7, p.y / 46.0), sd + 21u) - 0.5) * 0.6 + (vnoise(vec2(p.x / 7.0, p.y / 260.0), sd + 22u) - 0.5) * 0.7, mottle = fbm(p / 120.0 + 7.0, 4) - 0.5;
  o = vec4(clamp(net_, 0.0, 1.0) * fine(0.46), glint * fine(0.8), 0.5 + 0.5 * clamp(mottle * 0.9 + grain * 0.18, -1.0, 1.0), 0.5 + 0.5 * (vnoise(p / 1.1, sd + 31u) - 0.5) * fine(1.4) + 0.25 * (vnoise(p / 2.6, sd + 32u) - 0.5));
}`

/* ------------------------------------------------------------------ bodies */

/** where something stands, as a soft cloud: tells flat things which way they turn, and the air how near they are */
const MASS_FS = `${HEAD} in vec2 uv; in vec2 p; uniform sampler2D uIds, uPart; out vec4 o;
void main(){ float n = 0.0; for (int j = 0; j < 3; j++) for (int i = 0; i < 3; i++) { vec4 d = texelFetch(uIds, ivec2(clamp(p + (vec2(i, j) - 1.0) * 1.4, vec2(0.0), BOARD - 1.0)), 0); float m = d.r * 255.0; if (d.g > 0.002 && m < 14.5 && !(m > 0.5 && m < 1.5) && !(m > 2.5 && m < 6.5) && texelFetch(uPart, ivec2(int(d.g * 255.0 + 0.5), 1), 0).w < 1.5) n += 1.0; } o = vec4(n / 9.0, 0.0, 0.0, 1.0); }`
/** x: height, y: covered. The seams between the pieces of a body are closed: grown by seven texels, then shrunk again. */
const BROAD_FS = `${HEAD} in vec2 uv; uniform sampler2D uForm; out vec4 o; void main(){ float h = texture(uForm, uv).b; o = vec4(h, step(0.0004, h), 0.0, 1.0); }`
const GROW_FS = `${HEAD} in vec2 uv; uniform sampler2D uT; uniform vec2 uStep; uniform float uGrow; out vec4 o;
void main(){ ivec2 c = ivec2(gl_FragCoord.xy), m = textureSize(uT, 0) - 1, d = ivec2(uStep); vec2 s = texelFetch(uT, c, 0).xy; float h = s.x; for (int i = -7; i <= 7; i++) { float v = texelFetch(uT, clamp(c + d * i, ivec2(0), m), 0).x; h = uGrow > 0.0 ? max(h, v) : min(h, v); } o = vec4(h, s.y, 0.0, 1.0); }`
const FILLED_FS = `${HEAD} in vec2 uv; uniform sampler2D uT; out vec4 o; void main(){ vec2 s = texelFetch(uT, ivec2(gl_FragCoord.xy), 0).xy; o = vec4(s.x * s.y, s.y, 0.0, 1.0); }`
const BLUR_FS = `${HEAD} in vec2 uv; uniform sampler2D uT; uniform vec2 uStep; layout(location=0) out vec4 o;
void main(){ vec4 s = texture(uT, uv) * 0.2270; s += (texture(uT, uv + uStep * 1.3846) + texture(uT, uv - uStep * 1.3846)) * 0.3162; s += (texture(uT, uv + uStep * 3.2308) + texture(uT, uv - uStep * 3.2308)) * 0.0703; o = s; }`

/** Everything that is not background, in its own light. First: Lab times coverage, coverage. Second: softness of its edge, how far its inside may melt, light it gives, coverage. */
const BODY_FS = `${HEAD}${NOISE}${COLOR}${DIR}${SCENE_GLSL}
in vec2 uv; in vec2 p;
uniform sampler2D uSharp, uIds, uForm, uBroad, uFlow, uMass, uPart, uWhole; uniform vec3 uShadow, uGleam, uDeep, uAir, uStone, uSoil[2]; uniform float uAge; uniform vec4 uPeaks[24]; uniform int uPeakCount;
layout(location=0) out vec4 o0; layout(location=1) out vec4 o1;
ivec2 at(vec2 q){ return ivec2(clamp(q, vec2(0.0), BOARD - 1.0)); }
/* lit where a ridged noise rises to the right, dark where it falls: one crisp side and one soft one */
float blade(vec2 x, uint s){ return clamp((abs(2.0 * vnoise(x - vec2(0.12, 0.0), s) - 1.0) - abs(2.0 * vnoise(x + vec2(0.12, 0.0), s) - 1.0)) * 2.4, -1.0, 1.0); }
${FACET}
/* how far x is from the joint between two faces of the same rock, in cells */
float joint(vec2 x, uint s){
  ivec2 n = ivec2(floor(x)); vec2 f = fract(x), best = vec2(9.0);
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec4 h = rnd4(uint(n.x + i + 4000) * 7919u + uint(n.y + j + 4000) * 104729u + s); vec2 r = vec2(i, j) + 0.15 + 0.70 * h.xy - f; r = vec2(r.x + 0.8 * r.y * (h.z - 0.5), 0.62 * r.y); float d = dot(r, r); if (d < best.x) best = vec2(d, best.x); else if (d < best.y) best.y = d; }
  return sqrt(best.y) - sqrt(best.x);
}
/* The light on one mountain, as in the country behind it (vista.ts, alps): from the summit one crest wanders down and parts the lit flank
   from the dark one, and broken faces lie on both. X, V: across and down in heights of the mountain */
float flank(vec2 q, float X, float V, float H, float id, float side, float rough){
  float on = smoothstep(0.02, 0.30, V), turn = (fract(id * 3.7) - 0.45) * 0.50 * V + (vnoise(vec2(V * 3.1 + 2.0, id), 153u) - 0.5) * 0.60 * on + (vnoise(vec2(V * 11.0, id), 154u) - 0.5) * 0.10 * smoothstep(0.0, 0.12, V);
  /* broken faces of four sizes, leaning outward on either flank, never all along the fall: that would be hair */
  vec2 bent = vec2(vnoise(q / 23.0, 151u), vnoise(q / 23.0, 152u)) - 0.5, g0 = vec2(X, V) + bent * 4.0 / H + id, g = g0 + vec2((X < turn ? 0.40 : -0.40) * V, 0.0); float big = facet(g0 * 3.0, 156u, side, 150.0);
  float left = smoothstep(0.026, -0.026, X - turn + 0.13 * on * big), u = clamp(abs(X - turn) / (0.8 * V + 0.08), 0.0, 1.0), lit = side > 0.0 ? left : 1.0 - left;
  /* smooth slabs beside broken ones */
  float some = smoothstep(0.22, 0.75, vnoise(q / (H * vec2(0.21, 0.27)) + 9.0, 149u)), faces = 0.17 * big + 0.22 * facet(g * vec2(6.4, 4.4), 157u, side, 150.0) + 0.17 * some * facet(g * vec2(1.3, 0.8) * clamp(H / 11.0, 5.0, 12.0), 158u, side, 90.0) + 0.10 * facet(g * vec2(1.3, 0.75) * clamp(H / 5.2, 9.0, 30.0), 159u, side, 50.0)
    + side * on * (0.20 * blade(vec2(g.x * 9.0 + 2.0 * bent.x, V * 1.7 + id), 161u) + 0.13 * blade(vec2(g.x * 23.0 + 3.0 * bent.y, V * 4.1 + id), 163u));
  /* here and there a joint stands open: a dark crack, about a millimetre wide */
  faces -= 0.42 * smoothstep(1.7, 0.4, joint(g * 5.4, 157u) * H / 5.4) * smoothstep(0.50, 0.62, vnoise(q / (H * 0.17) + 3.0, 150u));
  return mix(0.27 + 0.15 * u, 0.76 - 0.18 * u, lit) + rough * (0.30 + 0.70 * on) * faces + rough * (0.15 * (vnoise(q / vec2(4.0, 7.0), 162u) - 0.5) + 0.18 * (fbm(q / (H * vec2(0.10, 0.16)) + 5.0, 3) - 0.5));
}
/* A drawn hill at q: where the flanks of two summits meet there is a crease. x: light, y: 0 at the summit .. 1 at the foot */
vec2 crag(vec2 q, float part, vec3 s0, float rough){
  float sum = 1e-6, side = uKey.x > 0.0 ? -1.0 : 1.0, all = max(s0.z - s0.y, 24.0); vec2 r = vec2(0.0);
  float best = 0.0; for (int i = 0; i < uPeakCount; i++) { vec4 s = uPeaks[i]; if (abs(s.w - part) < 0.5) best = max(best, exp(-9.0 * abs(q.x - s.x) / (max(q.y - s.y, 0.0) + 7.0)) + 1e-6); }
  for (int i = 0; i < uPeakCount; i++) {
    vec4 s = uPeaks[i]; if (abs(s.w - part) > 0.5) continue;
    float H = max(s.z - s.y, 24.0), V = (q.y - s.y) / H; if (V < -0.2) continue; V = max(V, 0.0);
    float g = exp(-9.0 * abs(q.x - s.x) / (max(q.y - s.y, 0.0) + 7.0)) + 1e-6; if (g < 0.03 * best) continue; r += g * vec2(clamp(flank(q, (q.x - s.x) / H, V, H, s.x * 0.0371, side, rough), 0.0, 1.0), V); sum += g;
  }
  return r / sum;
}
${RIM}
bool rocky(float part){ return part > 0.5 && texelFetch(uPart, ivec2(int(part), 1), 0).w > 0.5; }
/* One breaker of a drawn wave, in thin glazes over the sea that is there already: clear and light under the crest, dark where the face hollows out, and
   where it stands highest it breaks in flat lace. Colour in Lab, and how much of p it covers */
vec4 breaker(vec2 p, int k_){
  vec4 m0 = texelFetch(uPart, ivec2(2 * k_, 4), 0), m1 = texelFetch(uPart, ivec2(2 * k_ + 1, 4), 0); float way = uKey.x > 0.0 ? -1.0 : 1.0, y = rim(k_, m0, p.x), H = max(m1.z, 2.0), h = max(mix(m0.z, m1.y, clamp((p.x - m0.x) / m0.y, 0.0, 1.0)) - y, 1.0), d = p.y - y, v = clamp(d / h, 0.0, 1.0);
  /* at its ends it lies in the sea; under the tops it is steep and dark */
  float here = smoothstep(0.58, 0.95, h / H), crown = smoothstep(1.00, 1.45, h / H), xa = max(p.x - 3.5, m0.x), xb = min(p.x + 3.5, m0.x + m0.y), lit = clamp(-way * 1.2 * (rim(k_, m0, xb) - rim(k_, m0, xa)) / max(xb - xa, 1.0), -1.0, 1.0);
  /* the face falls and runs forward, and so do the threads in it; the ripples of the sea go on over it */
  float fall = p.x + way * 0.6 * h * v * v, thread = vnoise(vec2(fall / 2.3, v * 1.5 + m1.w), 191u) * 0.6 + vnoise(vec2(fall / 6.1, v * 1.1 + m1.w), 193u) * 0.4 - 0.5, level = vnoise(vec2(p.x / 27.0, p.y / 1.8), 192u) * 0.6 + vnoise(vec2(p.x / 60.0, p.y / 3.6), 197u) * 0.4 - 0.5;
  vec4 sum = vec4(vec3(uDeep.x * 0.64, uDeep.yz * 0.78), here * mix(0.52, 0.70, crown) * smoothstep(0.0, 0.22, v + 0.12 * level) * smoothstep(1.0, 0.24, v + 0.42 * level) * (1.0 - 0.30 * lit));
  float a = here * smoothstep(0.42, 0.02, v + 0.12 * thread) * clamp(0.16 + 0.34 * lit + 0.45 * thread + 0.16 * crown, 0.0, 1.0); sum = vec4(mix(sum.rgb, mix(uDeep, uGleam, 0.66), a), max(sum.a, a));
  float w = 1.0 + 0.075 * H, gap = vnoise(vec2(p.x / 17.0, m1.w), 196u) * 0.7 + vnoise(vec2(p.x / 5.0, m1.w), 198u) * 0.3;
  a = here * smoothstep(1.9 * w, 0.3 * w, d) * smoothstep(-0.4, 0.7, d) * clamp(0.40 + 1.2 * (gap - 0.46) + 0.26 * lit + 0.14 * crown, 0.0, 0.88); sum = vec4(mix(sum.rgb, mix(uGleam, uStone, 0.42), a), max(sum.a, a));
  float most = crown * smoothstep(6.0, 15.0, H) * smoothstep(0.40, 0.0, v), lace = vnoise(vec2(fall / 5.2, p.y / 1.3) + m1.w, 194u) * 0.6 + vnoise(vec2(fall / 2.0, p.y / 0.8) + m1.w, 195u) * 0.4;
  a = 0.85 * smoothstep(0.0, 0.14, lace - 0.96 + 0.66 * most) * step(0.02, most); sum = vec4(mix(sum.rgb, mix(uGleam, uStone, 0.55), a), max(sum.a, a));
  return sum;
}
void main(){
  vec4 id = texelFetch(uIds, at(p), 0); vec2 from = p; float part = floor(id.g * 255.0 + 0.5);
  o0 = vec4(0.0); o1 = vec4(0.0);
  /* nothing in the mountains runs smooth: their outline is broken as the rock is */
  if (uPeakCount > 0) {
    float foot = 1e3, sum = 1e-6, side = 0.0;
    for (int i = 0; i < uPeakCount; i++) { vec4 s = uPeaks[i]; float g = exp(-9.0 * abs(p.x - s.x) / (max(p.y - s.y, 0.0) + 7.0)) + 1e-6; side += g * (smoothstep(-34.0, 34.0, p.x - s.x) * 2.0 - 1.0); sum += g; foot = min(foot, abs(p.y - s.z)); }
    side /= sum;
    /* it falls in steps of 40 to 60 units, steep and then level, and in small ones of 8 to 12, nowhere regular; and where it stands on the ground it stands still */
    float calm = smoothstep(2.0, 44.0, foot), t = p.y / 51.0 + 1.9 * vnoise(p / vec2(97.0, 140.0), 171u) + (side > 0.0 ? 3.37 : 0.0), f_ = fract(t), stairs = f_ - smoothstep(0.78, 1.0, f_) - 0.33, much = mix(7.0, 27.0, vnoise(p / vec2(80.0, 62.0), 172u)), crown = 1.0 - abs(2.0 * vnoise(vec2(p.x / 47.0, 7.0), 173u) - 1.0), small = mix(0.25, 1.0, smoothstep(0.35, 0.70, vnoise(p / 37.0, 177u)));
    vec2 q = p + calm * (vec2(side * much * stairs, (crown - 0.5) * 12.0) + small * (vec2(vnoise(p / vec2(11.0, 8.0), 174u), vnoise(p / vec2(9.0, 12.0), 175u)) - 0.5) * 7.0);
    vec4 i2 = texelFetch(uIds, at(q), 0); float b = floor(i2.g * 255.0 + 0.5);
    if (b != part && (part < 0.5 || rocky(part)) && (b < 0.5 || rocky(b))) { id = i2; part = b; from = q; }
  }
  int mat = int(id.r * 255.0 + 0.5);
  if (part < 0.5 || mat == ${M.sky}) return;
  vec3 c = toLab(texelFetch(uSharp, at(from), 0).rgb); vec4 f = texture(uForm, uv); vec4 way = texelFetch(uPart, ivec2(int(part), 0), 0), top = texelFetch(uPart, ivec2(int(part), 1), 0);
  if (mat == ${M.shadow}) { o0 = vec4(uShadow, 1.0) * 0.50; o1 = vec4(12.0, 1.0, 0.0, 1.0) * 0.50; return; }
  if (mat == ${M.light}) {
    /* the dark side of a moon and the breath round a star are hardly there; the lamp itself is pale in the haze */
    vec3 pale = mix(vec3(0.90, 0.010, 0.085), vec3(0.88, -0.002, 0.050), uNight); float k = id.a > 0.95 ? 1.0 : id.a < 0.3 ? 0.16 : 0.30 * id.a;
    o0 = vec4(id.a < 0.3 ? mix(c, pale, 0.22) : pale, 1.0) * k; o1 = vec4(id.a > 0.95 ? mix(9.0, 4.0, uNight) : 8.0, 1.0, 1.0, 1.0) * k; return;
  }
  if (mat == ${M.cloud}) { float k = id.a > 0.004 ? 0.16 : 0.55; o0 = vec4(c, 1.0) * k; o1 = vec4(12.0, 1.0, 0.0, 1.0) * k; return; }
  /* under a young varnish white is white, not green */
  if (uAge > 0.5 && mat != ${M.skin}) c.yz += (uAge < 1.5 ? vec2(0.012, -0.006) : vec2(0.006, -0.014)) * smoothstep(0.055, 0.020, length(c.yz)) * smoothstep(0.45, 0.80, c.x);
  vec3 key = normalize(vec3(uKey.xy * 0.95, uKey.z + 0.10));
  /* the whole thing turns, however flat its pieces are; small swellings only count for a little */
  vec2 e = vec2(1.0 / 250.0, 1.0 / 200.0) * 2.0; float mass = texture(uMass, uv).r; vec2 turn = -vec2(texture(uMass, uv + vec2(e.x, 0.0)).r - texture(uMass, uv - vec2(e.x, 0.0)).r, texture(uMass, uv + vec2(0.0, e.y)).r - texture(uMass, uv - vec2(0.0, e.y)).r);
  vec2 t1 = vec2(1.0 / 250.0, 1.0 / 200.0) * 1.5, slope = vec2(texture(uBroad, uv + vec2(t1.x, 0.0)).x - texture(uBroad, uv - vec2(t1.x, 0.0)).x, texture(uBroad, uv + vec2(0.0, t1.y)).x - texture(uBroad, uv - vec2(0.0, t1.y)).x) * 100.0 / 12.0;
  vec2 n = mix(-slope * 0.92 + f.xy * 0.22 + turn, -slope * 0.25 + f.xy * 0.30 + turn * 0.3, way.a); float axis = texelFetch(uPart, ivec2(int(part), 3), 0).w;
  /* what was turned on a lathe knows its own slope, whatever stands before it */
  if (axis > 0.5) n = f.xy / sqrt(max(1.0 - dot(f.xy, f.xy), 0.05)) * 0.80 + turn * 0.25;
  vec3 N = normalize(vec3(n, 0.92)); float lit = dot(N, key), shade = smoothstep(0.96, -0.36, lit);
  shade -= 0.16 * smoothstep(0.35, 0.95, N.y) * smoothstep(0.5, 1.0, shade); /* light thrown back from the ground */
  shade -= axis * 0.18 * smoothstep(0.84, 0.985, length(f.xy)) * smoothstep(0.55, 0.95, shade); /* and into the far side of a column from the air behind it */
  /* what stands higher throws a soft shadow down and to the right */
  vec2 up = normalize(uKey.xy); float under = 0.0;
  for (int i = 1; i <= 5; i++) { float r = float(i) * 5.0; vec2 q = p + up * r; vec4 g = texelFetch(uIds, at(q), 0); if (abs(floor(g.g * 255.0 + 0.5) - part) > 0.5 && g.g > 0.002 && axis * texelFetch(uPart, ivec2(int(g.g * 255.0 + 0.5), 3), 0).w < 0.5) under += 0.34 * smoothstep(0.015, 0.09, texture(uForm, q / BOARD).b - f.b - 0.0012 * r) * (1.0 - r / 32.0); }
  shade = 1.0 - (1.0 - shade) * (1.0 - 0.55 * min(under, 1.0) * (1.0 - way.a));
  /* a creature is one body: light turns to dark once over all of it, and its pieces may only differ from that by a little */
  vec4 body = texture(uWhole, uv); float one = texelFetch(uPart, ivec2(int(part), 3), 0).z;
  /* a cake is level: the candles on it are no valleys */
  if (one > 0.5) { float all = smoothstep(0.98, -0.40, dot(normalize(vec3(body.xy * 0.80, 0.92)), key)), few = (fract(one) > 0.4 ? 0.035 : fract(one) > 0.1 ? 0.04 : 0.12) / max(0.81 * c.x, 0.12); shade = clamp(all + few * tanh(clamp((shade - all) / few, -4.0, 4.0)), 0.0, 1.0); }
  /* a lump of rock is broken into faces, each tilted its own way, large ones and small ones on them */
  if (top.w < -5.5 && top.w > -6.5) { float side = uKey.x > 0.0 ? -1.0 : 1.0; uint s_ = uint(texelFetch(uPart, ivec2(int(part), 2), 0).z); vec2 g = (p - top.xy) / max(top.z * 0.30, 14.0); g += 0.22 * (vec2(vnoise(p / 23.0, s_ + 3u), vnoise(p / 23.0, s_ + 4u)) - 0.5);
    shade = clamp(shade - 0.36 * facet(g * vec2(1.0, 1.35) + 7.0, s_, side, 130.0) - 0.20 * facet(g * vec2(2.1, 3.0), s_ + 1u, side, 90.0) - 0.055 * facet(p / vec2(8.0, 5.0), s_ + 2u, side, 40.0) - 0.10 * (vnoise(vec2(g.x * 0.7, p.y / 5.0 + g.x * 3.0), s_ + 5u) - 0.5), 0.0, 1.0); }
  /* what things are made of, only just to be seen */
  vec2 d = half_(texture(uFlow, uv).xy), s = vec2(dot(p, d), dot(p, vec2(-d.y, d.x))); float soft = 3.0, melt = 0.5, grain = 0.0;
  if (mat == ${M.foliage}) { soft = 1.6; melt = 0.75; grain = (vnoise(p / 7.0, 41u) - 0.5) * 0.12 + (vnoise(p / 3.1, 42u) - 0.5) * 0.08; shade = clamp(shade * 1.12 + 0.20, 0.0, 1.0); c.x *= 0.86; }
  else if (mat == ${M.wall}) { soft = 0.9; melt = 0.0; grain = (fbm(p / 46.0, 4) - 0.5) * 0.16 + (vnoise(p / vec2(5.0, 3.0), 43u) - 0.5) * 0.024; }
  else if (mat == ${M.stone}) { soft = 1.0; melt = 0.2; grain = (fbm(p / 34.0, 4) - 0.5) * 0.09 + (vnoise(p / 2.4, 44u) - 0.5) * 0.030; }
  else if (mat == ${M.wood}) { soft = 0.9; melt = 0.0;
    if (top.w < -3.5 && top.w > -4.5) { float y = (p.y - top.y + 2.0 * (vnoise(vec2(p.x / 70.0, 3.0), 69u) - 0.5)) / 17.0, f_ = fract(y); shade = clamp(shade + 0.34 * smoothstep(0.10, 0.0, min(f_, 1.0 - f_)) - 0.16 * smoothstep(0.07, 0.14, f_) * smoothstep(0.30, 0.14, f_), 0.0, 1.0); c.x *= 0.94 + 0.12 * vnoise(vec2(floor(y) * 7.7, 1.0), 70u); }
    grain = (vnoise(s / vec2(40.0, 2.6), 44u) - 0.5) * 0.09 + (vnoise(s / vec2(90.0, 7.0), 45u) - 0.5) * 0.08; }
  else if (mat == ${M.cloth}) {
    /* tubular folds with a crisp lit ridge and a soft dark hollow, small ones between the large, slanting a little across the limb: one in 5 to 8 mm on Saint Anne's sleeve */
    soft = 1.6; melt = 0.15; vec2 e_ = top.w < -0.5 ? p - top.xy : p, across = vec2(-d.y, d.x), l = vec2(dot(e_, d), dot(e_, across)); float w = clamp(top.z * 0.23, 4.2, 15.0) * (top.w < -2.5 ? 1.6 : 1.0), slant = l.y + 0.8 * w * (vnoise(l / vec2(w * 5.0, w * 3.0) + top.xy, 60u) - 0.5) * 2.0 + 0.32 * l.x * (vnoise(top.xy * 0.1, 65u) > 0.5 ? 1.0 : -1.0);
    float f_ = clamp(-1.7 * dot(across, up), -1.0, 1.0), a1 = blade(vec2(slant / w, l.x / (w * 3.4)) + 7.0, 61u), a2 = blade(vec2(slant / (w * 0.40), l.x / (w * 2.0)) + 3.0, 62u), hollow = vnoise(vec2(slant / (w * 1.3), l.x / (w * 4.6)), 63u) - 0.5, k_ = axis > 0.5 ? 0.24 : top.w < -2.5 ? 0.45 : 1.0;
    a1 *= f_; a2 *= f_;
    /* what hangs free falls in few long folds that are gathered at the belt and open toward the hem: laid out between the two edges of the garment */
    vec4 e4 = texelFetch(uPart, ivec2(int(part), 2), 0), y4 = texelFetch(uPart, ivec2(int(part), 3), 0);
    if (y4.y > y4.x) {
      float v = (p.y - y4.x) / (y4.y - y4.x), l0 = mix(e4.x, e4.z, v), r0 = mix(e4.y, e4.w, v), x_ = (p.x - l0) / max(r0 - l0, 1.0), hang = smoothstep(-0.12, 0.22, v) * smoothstep(-0.16, -0.02, x_) * smoothstep(1.16, 1.02, x_);
      if (hang > 0.0) {
        float own = fract(top.x * 0.173) * 37.0, fall = max(v, 0.0), u = -6.0 * x_ + 0.9 * (vnoise(vec2(x_ * 2.6, fall * 1.3) + own, 60u) - 0.5), side = clamp(1.7 * up.x, -1.0, 1.0);
        a1 = mix(a1, blade(vec2(u, fall * 0.62) + own, 61u) * side * mix(0.55, 1.10, min(fall, 1.0)), hang);
        a2 = mix(a2, blade(vec2(u * 2.7, fall * 0.95) + own, 62u) * side * mix(1.30, 0.45, min(fall, 1.0)), hang);
        hollow = mix(hollow, (vnoise(vec2(u * 0.85, fall * 0.55) + own, 63u) - 0.5) * mix(0.55, 1.05, min(fall, 1.0)), hang);
      }
    }
    shade = clamp(shade - k_ * (0.40 * a1 + 0.17 * a2 * (0.5 + hollow) + 0.42 * hollow), 0.0, 1.0); }
  else if (mat == ${M.skin}) {
    soft = 2.0; melt = 0.35;
    /* a neck goes down into its collar and a raised hand into its sleeve: the cloth stands off a little, and in between it is dark */
    for (int i = 1; i <= 3; i++) if (int(texelFetch(uIds, at(p + vec2(0.0, float(i) * mix(1.4, 4.0, way.r))), 0).r * 255.0 + 0.5) == ${M.cloth}) shade += (1.0 - shade) * 0.17;
    /* cleaned, skin is rosy as Saint Anne's, or pale as Ginevra's */
    if (uAge > 0.5) { float a = uAge < 1.5 ? -0.13 : -0.02, k_ = uAge < 1.5 ? 0.82 : 0.50; c.yz = vec2(cos(a) * c.y - sin(a) * c.z, sin(a) * c.y + cos(a) * c.z) * k_; if (uAge > 1.5) c.x += 0.045; }
    /* one skin from the brow to the fingers: arms and legs get the colour that flesh.ts gives a face in the same light, unless the visitor chose another */
    { float natural = smoothstep(0.914, 0.978, dot(normalize(c.yz + 1e-4), vec2(0.148, 0.989))) * smoothstep(0.17, 0.13, length(c.yz)), C_ = uAge > 1.5 ? 0.060 : uAge > 0.5 ? 0.090 : 0.098, h_ = radians(uAge > 1.5 ? 78.0 : uAge > 0.5 ? 67.0 : 75.0); c = mix(c, vec3(min(c.x * 0.89, 0.74), C_ * vec2(cos(h_), sin(h_))), 0.85 * natural); } }
  else if (mat == ${M.water}) { soft = 7.0; melt = 1.0; float rip = vnoise(vec2(p.x / 80.0, p.y / 3.4), 47u) * 0.6 + vnoise(vec2(p.x / 26.0, p.y / 1.7), 48u) * 0.4; shade = 0.30 - 0.25 * smoothstep(0.1, -0.5, f.y); c = mix(mix(c, uDeep, 0.35), uGleam, clamp(smoothstep(0.52, 0.95, rip) * 0.45 + 0.75 * smoothstep(0.0, -0.55, f.y), 0.0, 1.0)); }
  else if (mat == ${M.ground} || mat == ${M.field}) { soft = 6.0; melt = 0.6; grain = (fbm(p / vec2(34.0, 9.0), 4) - 0.5) * 0.20; shade = min(shade, 0.5); }
  else if (mat == ${M.object} && top.w < -1.5) {
    /* petals: thin, a rib and fine veins that run together at the heart, brown in the shade and salmon in the light */
    soft = 0.9; melt = 0.0; vec2 e_ = p - top.xy; float r = length(e_) / max(top.z, 1.0), t_ = atan(e_.y, e_.x + 1e-4), f_ = clamp(1.5 * dot(vec2(e_.y, -e_.x) / max(length(e_), 1.0), up), -1.0, 1.0);
    shade = clamp(shade * 0.86 + 0.06 - f_ * (0.20 * blade(vec2(t_ * 6.0 + 0.5 * r, r * 1.3), 66u) + 0.15 * blade(vec2(t_ * 17.0, r * 2.6), 67u) + 0.09 * blade(vec2(t_ * 41.0, r * 4.0), 68u)) + 0.42 * smoothstep(0.42, 0.10, r) - 0.10 * smoothstep(0.55, 1.0, r), 0.0, 1.0); }
  else if (mat == ${M.object}) { soft = 1.5; melt = 0.6; grain = (vnoise(s / vec2(17.0, 1.9), 49u) - 0.5) * 0.040 + (vnoise(p / 26.0, 50u) - 0.5) * 0.04; }
  else if (mat == ${M.paint}) { soft = 2.0; melt = 0.8; grain = (fbm(p / vec2(60.0, 20.0), 4) - 0.5) * 0.16; }
  if (mat == ${M.water}) { int own = int(texelFetch(uPart, ivec2(int(part), 2), 0).x) - 1; if (own >= 0 && texelFetch(uPart, ivec2(2 * own, 4), 0).w > 3.5) { o0 = vec4(c, 1.0); o1 = vec4(0.30, 0.0, 0.0, 1.0); return; } if (own >= 0) { vec4 w_ = breaker(p, own); o0 = vec4(w_.rgb, 1.0) * w_.a; o1 = vec4(0.30, 0.0, 0.0, 1.0) * w_.a; return; } }
  if (top.w > 0.5 && mat != ${M.foliage} && mat != ${M.water}) {
    float hill = top.w < 1.5 ? 1.0 : 0.0, H = max(top.z - top.y, 24.0), down = clamp((p.y - top.y) / H, 0.0, 1.0); int own = int(texelFetch(uPart, ivec2(int(part), 2), 0).x) - 1;
    vec4 e = vec4(0.45 + 0.7 * smoothstep(0.25, 0.0, down) + 0.9 * hill * smoothstep(0.90, 1.0, down), 0.0, 0.0, 1.0);
    if (hill < 0.5 && own >= 0) return; /* a mountain is part of the country (alpine.ts) */
    /* a hill: dark turf over a round body, scrub in clumps, bare earth where the light falls, and its foot runs out into the meadow */
    float veil = 0.14 * (fbm(p / vec2(90.0, 26.0), 3) - 0.5), turf = fbm(p / vec2(46.0, 19.0) + 5.0, 4) - 0.5, tuft = vnoise(p / vec2(7.0, 4.2), 181u) - vnoise((p + vec2(1.6 * sign(-uKey.x - 1e-4), 2.0)) / vec2(7.0, 4.2), 181u), leaf = vnoise(p / vec2(2.9, 2.2), 182u) - vnoise((p + vec2(0.9 * sign(-uKey.x - 1e-4), 1.1)) / vec2(2.9, 2.2), 182u);
    float l = clamp(mix(crag(p, part, top.xyz, mix(1.0, 0.45, hill)).x, 1.0 - shade, 0.65 * hill) + 0.55 * turf + 0.62 * tuft + 0.40 * leaf, 0.0, 1.0), bare = smoothstep(0.02, 0.20, turf) * smoothstep(0.35, 0.75, l);
    vec3 k = mix(mix(vec3(min(c.x * 0.50, 0.27), c.yz * 0.62 + vec2(0.004, 0.012)), uDeep, 0.12), vec3(min(c.x * 0.92, 0.56), c.yz * 0.74 + vec2(0.004, 0.022)), smoothstep(0.10, 0.96, l)); k = mix(k, mix(uSoil[0], uSoil[1], l), 0.55 * bare);
    k = mix(k, uAir, max(0.16 * (1.0 - smoothstep(0.0, 0.40, down)), hill > 0.5 ? 0.0 : 0.60 * smoothstep(0.42, 0.95, down + veil)) * (1.0 - 0.35 * uNight));
    float stand = hill > 0.5 && top.w > 1.1 ? 1.0 : 1.0 - smoothstep(0.66, 0.99, down + 0.34 * turf + 0.10 * tuft); /* an island ends where the water begins */ o0 = vec4(k, 1.0) * stand; o1 = e * stand; return;
  }
  /* flesh turns red-brown and then nearly black, and so in its own way does all he painted */
  bool clear_ = id.a > 0.004 && id.a < 0.06; float glow = clear_ ? 0.0 : id.a, L = c.x * (1.0 + grain), t = shade * shade * (3.0 - 2.0 * shade) * 0.6 + shade * 0.4, l1 = min(L * mix(1.06, 0.25, t), 0.86), hi = smoothstep(0.24, 0.0, t) * smoothstep(0.03, 0.09, length(c.yz)) * smoothstep(0.78, 0.55, L); vec2 ab = c.yz; l1 += 0.13 * hi;
  ab = mix(ab, vec2(0.022, 0.034), 0.60 * t) * (1.0 - 0.42 * smoothstep(0.35, 1.0, t)) + vec2(0.001, 0.016) * (1.0 - t) * smoothstep(0.3, 0.8, L); ab = mix(ab, ab * 0.86 + vec2(0.0, 0.016), hi);
  l1 = mix(l1, L, glow); ab = mix(ab, c.yz, glow);
  /* thin things keep their edges, or nothing would be left of them */
  float broad = smoothstep(0.10, 0.80, mass); o0 = vec4(l1, ab, 1.0);
  if (clear_) way.rg = vec2(0.10, 0.0);
  o1 = vec4(mix(1.0, soft, broad * way.r) * (0.32 + 1.75 * broad * way.r * smoothstep(0.35, 0.95, t)), melt * way.g, glow, 1.0);
}`

/** The bodies over the country: every edge as clear or as lost as it should be, the inside clear. */
const JOIN_FS = `${HEAD}${NOISE}${COLOR}${SCENE_GLSL}
in vec2 uv; in vec2 p; out vec4 o;
uniform sampler2D uLand, uB0, uB1, uB2, uB3, uS, uMass, uIds, uFlow, uPart; uniform vec3 uDark, uGlow; uniform float uUnit, uFar;
${RIM}
/* Still water on land, as behind Ginevra: the sky turned over, deeper and darker toward us, the mountains in it, and on its far bank what stands there. The ripples pull the picture about. own: the visitor's blue */
vec3 mirror(vec3 own, int k_, vec4 m, float shore){
  bool runs = m.w > 4.5; float top_ = texelFetch(uPart, ivec2(2 * k_ + 1, 4), 0).z, y = runs ? top_ : rim(k_, m, p.x), d = max(p.y - y, 0.0), high = max(m.z - top_, 8.0), t = clamp((p.y - m.z + high) / high, 0.0, 1.0);
  float wob = (vnoise(vec2(p.x / 34.0, p.y / 1.9), 201u) - 0.5) * (1.5 + 0.09 * d) + (vnoise(vec2(p.x / 90.0, p.y / 4.6), 202u) - 0.5) * (2.0 + 0.13 * d), down = runs ? (p.y - uFar) * 0.75 : max(p.y - top_, 0.0) * 1.7;
  vec3 c = texture(uLand, vec2(p.x + wob * 2.0, clamp(uFar - 9.0 - down + wob, 3.0, 797.0)) / BOARD).rgb;
  if (!runs) { vec4 b = texture(uB1, vec2(p.x + wob, y - d - 1.0 + wob * 0.5) / BOARD); c = mix(c, b.rgb / max(b.a, 1e-3), 0.85 * smoothstep(0.25, 0.85, b.a) * (1.0 - smoothstep(60.0, 230.0, d)) * smoothstep(1.9, 0.8, abs(rim(k_, m, p.x + 5.0) - rim(k_, m, p.x - 5.0)) / 10.0)); }
  c.x = c.x * 0.84 - 0.02; c = mix(c, vec3(own.x * 0.80, own.yz), 0.20 + 0.28 * t); c.x -= (runs ? 0.04 : 0.11 * exp(-d / 6.0)) + 0.05 * t + 0.13 * (1.0 - shore);
  /* a river carries the light in long threads that follow its banks (touches.ts writes those, left and right, in place of the outline) */
  if (runs) { vec4 e = vec4(top_, high, 0.0, 0.0); float l = rim(k_, e, p.y), r = rim(k_ + 1, e, p.y), u = (p.x - l) / max(r - l, 4.0) * clamp(m.y / 9.0, 6.0, 34.0), z = max(p.y - uFar, 24.0) / 300.0, th = vnoise(vec2(u + 0.7 * wob / 6.0, p.y / (74.0 * z)), 205u) * 0.6 + vnoise(vec2(u * 2.7 + wob / 6.0, p.y / (31.0 * z)), 206u) * 0.4; c.x += 0.115 * (th - 0.47) + 0.055 * smoothstep(0.62, 0.82, th); }
  /* a breath of wind lies on it in level streaks */
  c.x += 0.075 * smoothstep(0.50, 0.75, vnoise(vec2(p.x / 150.0, p.y / 8.0), 203u)) * (vnoise(vec2(p.x / 24.0, p.y / 1.3), 204u) - 0.25);
  return c;
}
/* short hairs that lie the way the coat grows: light ones over dark ones */
float coat(vec2 q, float size, uint s){
  vec2 g = q / size; ivec2 n = ivec2(floor(g)); float sum = 0.0;
  for (int j = 0; j < 9; j++) { ivec2 c = n + ivec2(j % 3 - 1, j / 3 - 1); vec4 h = rnd4(uint(c.x + 500) * 7919u + uint(c.y + 500) * 104729u + s); vec2 at = (vec2(c) + 0.1 + 0.8 * h.xy) * size, f = texture(uFlow, at / BOARD).xy; float a = 0.5 * atan(f.y, f.x + 1e-5) + (h.z - 0.5) * 0.7; vec2 d = vec2(cos(a), sin(a)), e = q - at; float l = dot(e, d), w = dot(e, vec2(-d.y, d.x)) - 0.03 * l * l / size; sum += (h.w < 0.42 ? -0.8 : 1.0) * smoothstep(1.05, 0.2, abs(l) / size) * smoothstep(max(0.13 * size, uUnit * 0.7), 0.0, abs(w)); }
  return sum * min(1.0, 0.16 * size / uUnit);
}
/* Wood at the size of the picture. e: way of the grain, width of a board or of a timber, chance; top: the middle of the piece and its kind */
float grain(vec2 s, float own){
  float knot = 0.0; vec2 c = floor(vec2(s.x / 130.0, s.y / 23.0) + own); for (int i = -1; i <= 1; i++) { vec2 n = c + vec2(float(i), 0.0); vec4 h = rnd4(uint(int(n.x) + 700) * 7919u + uint(int(n.y) + 700) * 104729u); if (h.w > 0.30) continue; vec2 d = s - (n - own + 0.2 + 0.6 * h.xy) * vec2(130.0, 23.0); knot += 5.5 * exp(-dot(d / vec2(15.0, 5.0), d / vec2(15.0, 5.0))) * sign(d.y + 1e-3); }
  float y = s.y + knot + 4.0 * (vnoise(vec2(s.x / 95.0, s.y / 19.0) + own, 211u) - 0.5), ring = vnoise(vec2(s.x / 210.0, y / 1.7) + own, 212u) * 0.62 + vnoise(vec2(s.x / 90.0, y / 0.75) + own, 213u) * 0.38 * smoothstep(1.4, 0.5, uUnit), pore = vnoise(vec2(s.x / 9.0, s.y / 0.55) + own, 214u) * smoothstep(1.1, 0.4, uUnit);
  return 0.105 * (ring - 0.5) - 0.050 * smoothstep(0.66, 0.90, ring) - 0.035 * smoothstep(0.70, 0.95, pore);
}
vec3 worked(vec3 k, vec4 top, vec4 e){
  vec2 d = vec2(cos(e.x), sin(e.x)), r = p - top.xy, s = vec2(dot(r, d), dot(r, vec2(-d.y, d.x))); float l = k.x;
  if (top.w < -8.5) { k.x += grain(s, e.z) * l * 1.7; return k; }
  if (top.w > -5.5) {
    /* boards of uneven width, each from another part of the tree; between two of them a gap, and where one ends the next is nailed on */
    float y = s.y / e.y + 0.10 * (vnoise(vec2(s.x / 160.0, e.z), 215u) - 0.5), n = floor(y), f = fract(y); vec4 h = rnd4(uint(int(n) + 500) * 7919u + uint(e.z)); float len = 150.0 + 150.0 * h.x, x = s.x + h.y * len, j = abs(fract(x / len) - 0.5) * len, gap = min(f, 1.0 - f) * e.y;
    k.x *= (0.91 + 0.18 * h.z) * (1.03 + 0.17 * clamp(dot(r, normalize(uKey.xy)) / max(top.z, 40.0), -1.0, 1.0)) * (0.93 + 0.14 * fbm(p / vec2(60.0, 38.0) + e.z, 3)); k.yz *= 0.84 + 0.26 * h.w; k.x += grain(vec2(s.x + 300.0 * h.w, s.y), h.z * 9.0 + n) * l * 1.6;
    float way = dot(vec2(-d.y, d.x), normalize(uKey.xy)) < 0.0 ? f : 1.0 - f; k.x += 0.07 * l * smoothstep(3.6, 1.2, way * e.y); /* the edge that looks to the light */
    k.x *= 1.0 - 0.70 * max(smoothstep(1.3, 0.35, gap), 0.8 * smoothstep(1.1, 0.3, j)) - 0.16 * smoothstep(6.0, 0.8, (1.0 - way) * e.y);
    vec2 q = vec2(j - 5.0, (abs(f - 0.5) - 0.26) * e.y); float nail = length(q); k = mix(k, vec3(0.20, 0.004, 0.010), 0.85 * smoothstep(1.55, 0.85, nail)); k.x += 0.16 * smoothstep(0.9, 0.2, length(q + vec2(0.0, 0.5)));
    return k;
  }
  if (top.w > -6.5) { k.x += l * (0.13 * (fbm(p / 3.1 + e.z, 3) - 0.5) + 0.10 * (vnoise(p / vec2(11.0, 2.3), 216u) - 0.5)); k.yz += vec2(-0.010, 0.012) * smoothstep(0.56, 0.72, fbm(p / 26.0 + e.z, 4)) * smoothstep(0.2, 0.6, l); return k; }
  /* linen: warp and weft, here and there a thicker thread */
  float weave = smoothstep(1.0, 0.45, uUnit); vec2 t = s / 1.15; k.x += l * (weave * 0.035 * (sin(t.x * 3.1416) * sin(t.y * 3.1416)) + 0.040 * (vnoise(vec2(s.x / 24.0, s.y / 0.9), 217u) + vnoise(vec2(s.x / 0.9, s.y / 24.0), 218u) - 1.0) * smoothstep(1.6, 0.7, uUnit));
  return k;
}
void main(){
  vec3 c = texture(uLand, uv).rgb; vec4 s = texture(uS, uv); float soft = s.r / max(s.a, 0.02), melt = s.g / max(s.a, 0.02);
  /* the air close to a body is a little darker on the side it shades */
  float near = texture(uMass, uv + normalize(uKey.xy) * vec2(0.012, 0.015)).r; c = mix(c, uDark, 0.18 * near * near);
  /* the maps know a body only by whole units: along an edge its steps are drawn out, across it nothing is lost */
  vec4 b0 = texture(uB0, uv), b1 = texture(uB1, uv), b2 = texture(uB2, uv), b3 = texture(uB3, uv); const vec2 u1 = 1.0 / BOARD, W = vec2(1.0, 0.0);
  const vec4 w4 = vec4(1.0, 0.8, 0.8, 0.8); vec4 gx = texture(uB1, uv + 1.5 * u1 * W.xy) - texture(uB1, uv - 1.5 * u1 * W.xy), gy = texture(uB1, uv + 1.5 * u1 * W.yx) - texture(uB1, uv - 1.5 * u1 * W.yx); vec2 steep = vec2(dot(gx, w4), dot(gy, w4)); float edge_ = length(steep);
  /* but rock is meant to break */
  bool rock = b1.a > 0.96 && texelFetch(uPart, ivec2(int(texelFetch(uIds, ivec2(clamp(p, vec2(0.0), BOARD - 1.0)), 0).g * 255.0 + 0.5), 1), 0).w > 0.5;
  if (edge_ > 0.02 && !rock) { vec2 t = vec2(-steep.y, steep.x) / edge_ * u1; vec4 s1 = texture(uB0, uv + t * 1.4) + texture(uB0, uv - t * 1.4), s2 = texture(uB0, uv + t * 3.0) + texture(uB0, uv - t * 3.0), s3 = texture(uB0, uv + t * 4.8) + texture(uB0, uv - t * 4.8); b0 = mix(b0, (b0 + 0.9 * s1 + 0.65 * s2 + 0.35 * s3) / 4.8, smoothstep(0.02, 0.08, edge_)); }
  /* four widths of an edge: a hair where the light finds it (his 1.1 mm on a shoulder), a hand's breadth where the dark loses it */
  float far0 = smoothstep(0.45, 1.5, soft), far1 = smoothstep(1.6, 4.4, soft), far2 = smoothstep(4.4, 11.0, soft), a0 = smoothstep(0.18, 0.82, mix(b0.a, b1.a, 0.45)), a = mix(mix(mix(a0, b1.a, far0), b2.a, far1), b3.a, far2);
  vec3 k = mix(b1.rgb / max(b1.a, 1e-3), b0.rgb / max(b0.a, 1e-3), smoothstep(0.02, 0.30, b0.a) * (1.0 - far0)); k = mix(k, b2.rgb / max(b2.a, 1e-3), max(melt * 0.7, smoothstep(0.55, 0.12, b1.a))); k = mix(k, b3.rgb / max(b3.a, 1e-3), smoothstep(0.5, 0.1, b2.a));
  if (b1.a > 0.02) { int own = int(texelFetch(uPart, ivec2(int(texelFetch(uIds, ivec2(clamp(p, vec2(0.0), BOARD - 1.0)), 0).g * 255.0 + 0.5), 2), 0).x) - 1; if (own >= 0) { vec4 m = texelFetch(uPart, ivec2(2 * own, 4), 0); if (m.w > 3.5) k = mirror(k, own, m, smoothstep(0.45, 0.97, b3.a)); } }
  if (b1.a > 0.3) { int n = int(texelFetch(uIds, ivec2(clamp(p, vec2(0.0), BOARD - 1.0)), 0).g * 255.0 + 0.5); float fur = texelFetch(uPart, ivec2(n, 0), 0).b; if (fur > 0.0) k.x += fur * (0.036 * coat(p, 8.5, 3u) + 0.024 * coat(p + 3.0, 5.0, 4u)) * smoothstep(0.10, 0.60, k.x) * smoothstep(0.4, 0.9, a);
    vec4 top = texelFetch(uPart, ivec2(n, 1), 0); if (top.w < -4.5) k = worked(k, top, texelFetch(uPart, ivec2(n, 2), 0)); }
  c = mix(c, k, a);
  /* lamps in the haze: a pale round and a long breath of light, in which the rays are only guessed */
  for (int i = 0; i < uLightCount; i++) {
    vec4 l = uLights[i]; vec2 q = p - l.xy; float r = max(l.z, 6.0), d = length(q) / r, k_ = l.w < 0.5 ? 0.46 : l.w < 1.5 ? 0.30 : l.w < 2.5 ? 0.16 : 0.34, ray = l.w < 0.5 ? vnoise(vec2(atan(q.y, q.x + 1e-4) * 5.0, 1.5), 7u) * vnoise(vec2(atan(q.y, q.x + 1e-4) * 11.0, 4.5), 8u) : 0.25;
    /* a lamp has no disc */
    float a_ = l.w > 2.5 ? 0.26 * exp(-d * 0.60) : k_ * exp(-max(d - 1.0, 0.0) * 0.55) * (0.72 + 1.1 * ray * smoothstep(1.0, 1.8, d)); if (d < 1.0 && l.w < 2.5) a_ *= l.w < 0.5 ? 0.45 : l.w < 1.5 ? 0.85 : 0.6; c = mix(c, vec3(max(c.x, uGlow.x), uGlow.yz), clamp(a_, 0.0, 1.0));
  }
  o = vec4(c, 1.0);
}`
/** A gilded frame on a plain wall, for whoever drew one. Lit like everything else from the upper left. */
const FRAME_FS = `${HEAD}${NOISE}
in vec2 uv; in vec2 p; out vec4 o; uniform vec4 uBox; uniform vec3 uKey; uniform float uUnit, uNight;
float B(float d, float r){ d /= r; return exp(-d * d); }
float bead(float t, float c, float w){ float u = (t - c) / w; return abs(u) < 1.0 ? -u / sqrt(1.06 - u * u) : 0.0; }
void main(){
  vec2 h = uBox.zw * 0.5, q = p - uBox.xy - h, d = abs(q) - h; float s = max(d.x, d.y), wide = clamp(min(h.x, h.y) * 0.20, 14.0, 44.0), t = s / wide;
  vec3 dark = vec3(0.10, 0.012, 0.022);
  /* on the panel lies only the shadow of the moulding */
  vec2 in_ = q + h; float a = s < 0.0 ? max(0.62 * exp(-max(in_.y, 0.0) / (wide * 0.22)), 0.46 * exp(-max(in_.x, 0.0) / (wide * 0.22))) : 0.0; vec4 inside = vec4(dark, 1.0) * a;
  vec2 n = d.x > d.y ? vec2(sign(q.x), 0.0) : vec2(0.0, sign(q.y)); float along = d.x > d.y ? q.y : q.x;
  float slope = 1.3 * bead(t, 0.07, 0.07) + (t > 0.14 && t < 0.44 ? 1.5 * smoothstep(0.14, 0.44, t) : 0.0) + 0.9 * bead(t, 0.50, 0.05) + 0.9 * bead(t, 0.80, 0.05) + 1.4 * bead(t, 0.93, 0.08);
  float lit = clamp(dot(normalize(vec3(-n * slope, 1.0)), normalize(uKey)), 0.0, 1.0), worn = fbm(p / 9.0, 4), dirt = fbm(p / 37.0 + 5.0, 3);
  vec3 gold = vec3(0.20 + 0.58 * pow(lit, 1.5), 0.030 - 0.016 * lit, 0.052 + 0.066 * lit); gold = mix(gold, vec3(0.16 + 0.30 * lit, 0.078, 0.050), smoothstep(0.56, 0.70, worn) * 0.75); gold.x *= 0.80 + 0.4 * dirt;
  /* a dark frieze between the mouldings with a gold interlace, as on his sleeves */
  float fr = smoothstep(0.55, 0.57, t) * smoothstep(0.75, 0.73, t), y1 = (t - 0.56) / 0.18, k = along / (wide * 0.115), knot = max(smoothstep(0.20, 0.06, abs(y1 - 0.5 - 0.30 * sin(k))), smoothstep(0.20, 0.06, abs(y1 - 0.5 + 0.30 * sin(k))));
  vec3 c = mix(gold, mix(vec3(0.17, 0.004, 0.006), vec3(0.34 + 0.24 * lit, 0.018, 0.085), knot * 0.85 * smoothstep(2.0, 0.5, uUnit * 12.0 / wide)), fr);
  c = mix(c, dark, 0.55 * B(d.x - d.y, max(0.7, uUnit * 0.7)) * step(0.0, min(d.x, d.y)) + 0.65 * (B(t - 0.145, 0.02) + B(t - 0.44, 0.02) + B(t - 0.56, 0.014) + B(t - 0.745, 0.014) + B(t - 0.855, 0.02)) * step(0.0, s));
  /* the wall */
  vec2 g = max(abs(q - vec2(-uKey.x, -uKey.y) * wide * 0.9) - h - wide, 0.0); float thrown = 0.62 * exp(-length(g) / (wide * 0.55));
  vec3 wall = vec3(0.385 - 0.15 * length((p - vec2(280.0, 160.0)) / vec2(1000.0, 820.0)) + 0.05 * (fbm(p / 70.0, 4) - 0.5) + 0.012 * (vnoise(p / 2.3, 5u) - 0.5), 0.006, 0.034); wall = mix(wall, dark, thrown);
  c = mix(c, wall, smoothstep(wide - uUnit * 0.7, wide + uUnit * 0.7, s)); c.x *= 1.0 - 0.45 * uNight;
  o = mix(inside, vec4(c, 1.0), smoothstep(-uUnit * 0.7, uUnit * 0.7, s));
}`
const COPY_FS = `${HEAD} in vec2 uv; uniform sampler2D uT; out vec4 o; void main(){ o = texture(uT, uv); }`

const VARNISH = /* glsl */ `
uniform sampler2D uPicture, uPanel; uniform float uAge; uniform vec2 uTurn;
void main(){
  /* moved by whole points, or the finest cracks would blur */
  ivec2 m = textureSize(uPanel, 0), at = (ivec2(uv * vec2(m)) + ivec2(uTurn * vec2(m))) % (2 * m); at = min(at, 2 * m - 1 - at);
  vec3 c = texture(uPicture, uv).rgb; vec4 s = texelFetch(uPanel, at, 0);
  /* what is dark sinks a little more, what is light turns to honey */
  vec2 e = (p - vec2(500.0, 380.0)) / vec2(640.0, 520.0); float rim = smoothstep(0.55, 1.35, length(e));
  c.x = c.x * (1.0 - 0.20 * rim) + (s.b - 0.5) * 0.050 * smoothstep(0.05, 0.4, c.x) + (s.a - 0.5) * 0.030;
  c.yz += (uAge < 0.5 ? vec2(0.002, 0.004) : uAge < 1.5 ? vec2(0.001, -0.002) : vec2(-0.002, -0.007)) * smoothstep(0.1, 0.8, c.x);
  float light = smoothstep(0.22, 0.72, c.x);
  c.x -= s.r * mix(0.030, 0.085, light) * (uAge < 0.5 ? 1.0 : uAge < 1.5 ? 0.65 : 0.45); c.x += s.g * 0.060 * (1.0 - light) * smoothstep(0.02, 0.12, c.x);
  o = vec4(fromLab(c) + (vnoise(gl_FragCoord.xy * 0.73, 5u) - 0.5) / 200.0, 1.0);
}`

/* ------------------------------------------------------------------ the studio */

interface Studio {
  land: Target | null; landKey: string; panel: Target | null; panelNear: number; now: Target | null; shown: Target | null
  mass: [Target, Target]; broad: [Target, Target]; body: Target; b0: [Target, Target]; b1: [Target, Target]; b2: [Target, Target]; b3: [Target, Target]; soft: [Target, Target]; part: Tex; parts: Float32Array
  /** gives columns and cups their relief */ lathe: Lathe; brush: Brush; grass: Brush; /** folds, hems and fingers: under the heads */ wear: Brush; open: Int32Array; comp: Composition | null; busy: number; m: number
  /** summits of the drawn mountains: x, y, foot, part */
  peaks: Float32Array; peakCount: number
  /** the country with them in it, their colours, and how many there are */
  alps: Target | null; tempest: Target | null; hues: Float32Array; rows: number
  /** the swelling of whole creatures, and whether there are any */
  whole: Whole; bodies: boolean
}
const studios = new WeakMap<Gfx, Studio>()

export function paintOil(ctx: PaintContext) {
  const { g, kit, fields, comp, su, paint, scene, mode } = ctx, { w, h } = paint, { gl } = g, plan = oils.get(comp)
  let st = studios.get(g)
  if (!st) {
    const two = (a: number, b: number, f: Parameters<Gfx['target']>[2]): [Target, Target] => [g.target(a, b, f), g.target(a, b, f)]
    st = {
      land: null, landKey: '', panel: null, panelNear: 0, now: null, shown: null, comp: null, busy: 0, m: 1, peaks: new Float32Array(96), peakCount: 0, alps: null, tempest: null, whole: wholeOf(g), bodies: false, hues: new Float32Array(84), rows: 0, open: new Int32Array(8), lathe: new Lathe(g), brush: new Brush(g), grass: new Brush(g), wear: new Brush(g),
      mass: two(250, 200, ['r16f']), broad: two(250, 200, ['rgba16f']), body: g.target(1000, 800, ['rgba16f', 'rgba16f']), b0: two(1000, 800, ['rgba16f']), b1: two(1000, 800, ['rgba16f']), b2: two(500, 400, ['rgba16f']), b3: two(250, 200, ['rgba16f']), soft: two(250, 200, ['rgba16f']), part: g.texture(256, 6, 'rgba16f', { nearest: true }), parts: new Float32Array(6144),
    }
    studios.set(g, st)
    // asked for now, so that nobody waits for them when the first portrait appears
    askSitter(g); g.pass('leonardo:frame', FRAME_FS)
  }
  const fit = (t: Target | null, formats: Parameters<Gfx['target']>[2]): Target => { if (t && t.w === w && t.h === h) return t; if (t) g.freeTarget(t); return g.target(w, h, formats) }
  const land = fit(st.land, ['rgba16f']), panel = fit(st.panel, ['rgba8']), now = fit(st.now, ['rgba16f']), shown = fit(st.shown, ['rgba16f'])
  let k = 0, fresh = false
  if (land !== st.land) st.landKey = ''
  if (panel !== st.panel) st.panelNear = 0
  if (shown !== st.shown || now !== st.now) { k = 1; st.busy = 60; fresh = true }
  Object.assign(st, { land, panel, now, shown })
  const near = plan?.sitters.some((s) => s.H > 700) ? 4.2 : 1
  if (st.panelNear !== near) { g.quad(g.pass('leonardo:panel', PANEL_FS), panel, { uUnit: 1000 / w / near, uNear: near }); st.panelNear = near }
  if (plan && (fresh || st.comp !== comp)) {
    fresh = true; st.comp = comp; st.busy = 60
    const v = plan.vista, key = [v.far, v.near, v.floor, v.open, v.night, v.seed, v.country, v.age, v.turn, v.shift, v.cut, v.corners, v.white ? 1 : 0, ...v.view, ...v.glow, ...v.edge].map((x) => x.toFixed(1)).join()
    if (st.landKey !== key) {
      drawVista(g, land, v, plan.look); st.landKey = key
      if (v.floor === 1 && v.open > 0.2 && !v.white) { const z = new Glaze(); meadow(z, v, plan.look); st.grass.load(z); st.grass.draw(land, fields.ids, st.open) }
    }
    const z = new Glaze(), cloth = new Glaze()
    touches(z, plan, st, cloth)
    st.brush.load(z); st.wear.load(cloth)
    gl.bindTexture(gl.TEXTURE_2D, st.part.id); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 256, 6, gl.RGBA, gl.FLOAT, st.parts)
  }
  // a picture is painted once, so it takes the maps as they will be, not as far as they have come; after that it only has to sink in
  const copy = g.pass('leonardo:copy', COPY_FS)
  if (fresh && plan) {
    const { look } = plan, form = st.lathe.spin(fields.formGoal, fields.formGoal, fields.ids), night = scene.night, C = (r: Parameters<Look['role']>[0]) => toLab(aged(look, plan.vista.age, r, night)), blur = g.pass('leonardo:blur', BLUR_FS)
    const melt = ([a, b]: [Target, Target], from: Target['tex'][0], by: number) => { g.quad(blur, b, { uT: from!, uStep: [by / 1000, 0] }); g.quad(blur, a, { uT: b.tex[0]!, uStep: [0, by / 800] }) }
    g.quad(g.pass('leonardo:mass', MASS_FS), st.mass[1], { uIds: fields.ids, uPart: st.part })
    g.quad(copy, st.mass[0], { uT: st.mass[1].tex[0]! })
    melt(st.mass, st.mass[0].tex[0], 5); melt(st.mass, st.mass[0].tex[0], 8)
    g.quad(g.pass('leonardo:broad', BROAD_FS), st.broad[1], { uForm: form }); g.quad(copy, st.broad[0], { uT: st.broad[1].tex[0]! }); {
      const grow = g.pass('leonardo:grow', GROW_FS), close = ([x, y]: [Target, Target], n: number) => { g.quad(grow, y, { uT: x.tex[0]!, uStep: [n, 0], uGrow: 1 }); g.quad(grow, x, { uT: y.tex[0]!, uStep: [0, n], uGrow: 1 }); g.quad(grow, y, { uT: x.tex[0]!, uStep: [n, 0], uGrow: -1 }); g.quad(grow, x, { uT: y.tex[0]!, uStep: [0, n], uGrow: -1 }) }
      close(st.broad, 1)
      g.quad(g.pass('leonardo:filled', FILLED_FS), st.broad[1], { uT: st.broad[0].tex[0]! }); g.quad(copy, st.broad[0], { uT: st.broad[1].tex[0]! }); melt(st.broad, st.broad[0].tex[0], 3.2)
    }
    // mountains belong to the country and are painted into it, as fine as it is
    let country = land
    if (st.peakCount || g.rehearses) {
      country = st.alps = fit(st.alps, ['rgba16f'])
      drawAlps(g, country, land, st.part, su, { peaks: st.peaks, peakCount: st.peakCount, hues: st.hues, count: st.rows, edge: bankOf(plan.vista), air: C('hillFar').map((v, i) => v * 0.55 + C('skyLow')[i]! * 0.45), deep: C('waterDeep'), snow: C('snow'), mist: blend(blend(C('skyLow'), C('sunGlow'), 0.22), C('hillFar'), 0.20), soil: [...blend(C('hill'), C('shadow'), 0.55), ...blend(C('ground'), C('path'), 0.45)] })
    }
    if (plan.storm || g.rehearses) { st.tempest = fit(st.tempest, ['rgba16f']); drawStorm(g, st.tempest, country, su, plan.storm, plan.vista.far, night); if (plan.storm) country = st.tempest }
    if (st.bodies || g.rehearses) swell(g, st.whole, fields.ids, st.part)
    g.quad(g.pass('leonardo:body', BODY_FS), st.body, { ...su, uWhole: st.whole.turn.tex[0]!, uSharp: fields.sharp, uIds: fields.ids, uForm: form, uBroad: st.broad[0].tex[0]!, uFlow: fields.flowGoal, uMass: st.mass[0].tex[0]!, uPart: st.part, uShadow: C('shadow'), uGleam: C('waterLight'), uDeep: C('waterDeep'), uAir: C('hillFar').map((v, i) => v * 0.55 + C('skyLow')[i]! * 0.45), uStone: C('snow'), uSoil: [...blend(C('hill'), C('shadow'), 0.55), ...blend(C('ground'), C('path'), 0.45)], uAge: plan.vista.age, uPeaks: st.peaks, uPeakCount: st.peakCount })
    const [colour, edge] = st.body.tex
    melt(st.b0, colour, 0.35); melt(st.b1, st.b0[0].tex[0], 0.95); melt(st.b2, st.b1[0].tex[0], 2.6); melt(st.b3, st.b2[0].tex[0], 6.4); melt(st.soft, edge, 4)
    g.quad(g.pass('leonardo:join', JOIN_FS), now, { ...su, uLand: country.tex[0]!, uB0: st.b0[0].tex[0]!, uB1: st.b1[0].tex[0]!, uB2: st.b2[0].tex[0]!, uB3: st.b3[0].tex[0]!, uS: st.soft[0].tex[0]!, uMass: st.mass[0].tex[0]!, uIds: fields.ids, uFlow: fields.flowGoal, uPart: st.part, uUnit: 1000 / w, uDark: C('shadow'), uGlow: C('sun'), uFar: plan.vista.far })
    st.wear.draw(now, fields.ids, st.open)
    for (const s of plan.sitters) paintSitter(g, now, s, scene.key, night, plan.vista.age)
    st.brush.draw(now, fields.ids, st.open)
    if (plan.framed) {
      const { x, y, w: bw, h: bh } = plan.framed
      g.bind(now); gl.enable(gl.BLEND); gl.blendEquation(gl.FUNC_ADD); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
      g.pass('leonardo:frame', FRAME_FS).use({ uFlip: 0, uBox: [x, y, bw, bh], uKey: scene.key, uUnit: 1000 / w, uNight: night })
      gl.bindVertexArray(g.blank); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.disable(gl.BLEND)
    }
  }
  if (st.busy > 0 && plan) {
    st.busy--
    // one picture sinks into the next, as a new veil dries over an old one
    const m = 1 - Math.cbrt(1 - ctx.morph), dt = m > st.m ? (m - st.m) * 0.35 : 0.016
    if (st.m >= 1 && m >= 1 && st.busy === 59) k = 1
    st.m = m
    k = Math.max(k, st.busy === 0 ? 1 : 1 - Math.exp(-dt / 0.11))
    if (k < 1) { gl.enable(gl.BLEND); gl.blendColor(0, 0, 0, k) }
    g.bind(shown)
    if (k < 1) { gl.enable(gl.BLEND); gl.blendEquation(gl.FUNC_ADD); gl.blendFunc(gl.CONSTANT_ALPHA, gl.ONE_MINUS_CONSTANT_ALPHA) } else gl.disable(gl.BLEND)
    copy.use({ uFlip: 0, uT: now.tex[0]! })
    gl.bindVertexArray(g.blank)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    gl.disable(gl.BLEND)
  }
  kit.finish(`leonardo:${mode}`, VARNISH, paint, ctx.out, su, { uPicture: shown.tex[0]!, uPanel: panel.tex[0]!, uAge: plan?.vista.age ?? 0, uTurn: [2 * unit(scene.seed, 1, 61), 2 * unit(scene.seed, 2, 61)] })
}

/**
 * What is painted on a body (an eye, a spot, a button) is not a hole in it: it takes the body's part and its swelling, and
 * a trace of `glow`, by which the shader knows to keep it clear.
 */
const CLEAR = 0.02
const SOLID = new Set<number>([M.object, M.skin, M.cloth, M.paint, M.field, M.ground, M.stone])
function seated(fills: Fill[]): Fill[] {
  const out: Fill[] = [], boxes = fills.map((f) => boxOf(f.paths)); let key = 9000
  for (const [k, f] of fills.entries()) {
    const b = boxes[k]!, small = Math.min(b.w, b.h) < 34; let host = -1
    if (SOLID.has(f.mat) && (small || f.part === undefined) && !((f.part ?? 0) >= OWN)) for (let j = k - 1; j >= 0 && host < 0; j--) {
      const q = fills[j]!, h = boxes[j]!
      if (q.object === f.object && SOLID.has(q.mat) && (small ? (q.bulge ?? 0) > 0.15 : (q.bulge ?? 0) >= (f.bulge ?? 0) - 0.01) && h.w * h.h > b.w * b.h * 1.15 && within(b, h, 3)) host = j
    }
    if (host < 0) { out.push(f); continue }
    let q = out[host]!; if (q.part === undefined) out[host] = q = { ...q, part: key++ }
    out.push({ ...f, part: q.part, bulge: q.bulge, ...(small && !f.glow && { glow: CLEAR }) })
  }
  return out
}

/**
 * Builders draw a round thing as nested shades and a mountain as facets. Here one light models everything, so only the
 * outermost of them stays, and the gleam on what is smooth.
 */
const GLOSSY = new Set<Kind>(['apple', 'cup', 'vase', 'eye', 'balloon', 'candle']), PEAKS = new Set<Kind>(['mountain', 'hill'])
function plain(scene: Scene, fills: Fill[]): Fill[] {
  const base = new Map<string, { box: ReturnType<typeof boxOf>; k: number }>(), out: Fill[] = []
  for (const f of fills) {
    const kind = scene.objects[f.object!]!.kind, land = PEAKS.has(kind) && (f.mat === M.stone || f.mat === M.field || f.mat === M.ground), lump = (f.bulge ?? 0) > 0.8 && f.part !== undefined
    if (!land && !lump) { out.push(f); continue }
    const id = land ? `${f.object}` : `${f.object}:${f.part}:${f.mat}`, b = boxOf(f.paths), q = base.get(id)
    if (!q || (land ? (f.bulge ?? 0) > 0 : !within(b, q.box, 3))) { base.set(id, { box: b, k: out.length }); out.push(land ? f : { ...f, color2: undefined }); continue }
    if (land) { if (!within(b, q.box, 40)) out.push(f); continue }
    const host = out[q.k]!, u = lab(host.color), v = lab(f.color), size = (b.w * b.h) / (q.box.w * q.box.h), alike = Math.hypot(u[1] - v[1], u[2] - v[2]) < 0.075
    if (alike && size > 0.2 && v[0] > u[0]) out[q.k] = { ...host, color: f.color.map((c, i) => c * 0.7 + host.color[i]! * 0.3) as unknown as Fill['color'] }
    if (alike ? GLOSSY.has(kind) && size < 0.1 : size > 0.1 || GLOSSY.has(kind) || v[0] < u[0]) out.push(f)
  }
  return out
}

const FLOOR = new Set<number>([M.wood, M.ground, M.field, M.stone])
/** A shadow the builders laid on a body (under the eaves, beside a door) becomes a darker piece of it: a veil over nothing would let the country through. */
function shaded(fills: Fill[], thrown: Box[]): Fill[] {
  return fills.flatMap((f, k) => {
    if (f.mat !== M.shadow) return [f]
    const b = boxOf(f.paths); let host: Fill | null = null
    for (let j = k - 1; j >= 0 && !host; j--) { const q = fills[j]!; if (q.object === f.object && q.mat !== M.shadow && q.mat !== M.cloud && within(b, boxOf(q.paths), 7)) host = q }
    // on a floor or a table it is thrown, with a soft edge
    if (host && FLOOR.has(host.mat) && boxOf(host.paths).w > 600) { thrown.push(b); return [] }
    return host ? [{ ...f, mat: host.mat, bulge: host.bulge, part: host.part, color: fromLab([lab(host.color)[0] * 0.62, lab(host.color)[1], lab(host.color)[2] * 0.9]), flow: host.flow }] : [f]
  })
}

/** A cake nobody chose colours for: crust and cream, icing of dark sugar, on a plate of white earthenware. */
const baked = (scene: Scene, fills: Fill[]): Fill[] => fills.map((f) => {
  const o = scene.objects[f.object ?? -1]; if (o?.kind !== 'cake' || o.tint || f.mat !== M.object) return f
  const c = lab(f.color), b = boxOf(f.paths), low = b.y + b.h / 2 > o.box.y + o.box.h * 0.45, as = (v: [number, number, number]): Fill => ({ ...f, color: fromLab(v), color2: undefined })
  if (f.part === 9000 || (f.bulge === undefined && f.flow?.mode === 'angle' && low)) return as([Math.min(0.87, c[0] * 1.02 + 0.02), 0.006, 0.030])
  if (Math.hypot(c[1], c[2]) > 0.045 && c[0] < 0.92) return f
  if (f.part === 9001 && c[0] > 0.7) return as([c[0] - 0.42, 0.042, 0.052])
  if (f.bulge === 0.5 && f.flow?.mode === 'angle' && b.w > b.h) return as([0.83, 0.014, 0.080])
  return f
})

/** The flame of a candle: what the visitor drew where a lamp stands. The brush paints it (touches.ts). */
const burning = (scene: Scene, f: Fill, b: ReturnType<typeof boxOf>) => (f.mat === M.object || f.mat === M.light) && scene.objects[f.object ?? -1]?.kind !== 'campfire' && scene.lights.some((l) => l.kind === 'lamp' && Math.hypot(b.x + b.w / 2 - l.x, b.y + b.h / 2 - l.y) < l.r * 0.55 && b.h < l.r * 2.6 && b.w < l.r * 2.2)

/** Lines that stand for themselves, and drawn waves: laid with the brush in touches.ts. */
export const CORDS = new Set<Kind>(['line', 'water'])

const BANDED = new Set<Kind>(['form', 'mass', 'vase']), HUNG = new Set<Kind>(['form', 'mass', 'heart', 'guitar'])
/** What stands in the country keeps its shape; the country itself, the sky and the wall are painted by `drawVista`. */
export function composeOil(scene: Scene, given: Composition, look: Look): Composition {
  const base = scene.objects.some((o) => o.kind === 'cat') ? { ...given, fills: given.fills.map((f) => (scene.objects[f.object ?? -1]?.kind === 'cat' ? uncombed(f) : f)) } : given
  const e = new Easel(scene, look), some = scene.imagination > 0.02, stood = standing(scene), stuff = stood && stuffOf(scene, base, stood), /* the first stroke, still under the brush */ first = some && !stood && !scene.objects.length && scene.mood === 'abstract' && scene.strokes.some((s) => s.tool !== 'eraser'), ground = stood ? stood.ground : first ? MEADOW : null, cord = (k: Kind | undefined) => k !== undefined && CORDS.has(k) && !(k === 'line' && stood), framed = frameOf(scene), seats = some ? scene.objects.flatMap((o, i) => (o.kind === 'face' ? [{ i, ...seat(scene, i, e, framed) }] : [])) : [], used = new Set(seats.flatMap((s) => [...s.used])), mine = new Set(seats.map((s) => s.i))
  // a thing made only of lines that turned out to be shoulders is no thing
  scene.objects.forEach((o, i) => { if (o.strokes.length && o.strokes.every((k) => used.has(scene.strokes[k]!))) mine.add(i) })
  if (framed) mine.add(framed.i)
  const sheet = studiesOf(scene); if (sheet) { for (const q of sheet.pictures) for (const i of [q.i, ...q.inner]) mine.add(i); scene.objects.forEach((o, i) => { if (o.kind === 'sun' || o.kind === 'moon') mine.add(i) }) }
  const close = some ? scene.objects.findIndex((o) => o.kind === 'eye' && o.box.w > 150 && scene.objects.every((p) => p === o || p.kind === 'line' || within(p.box, o.box, o.box.w * 0.5))) : -1, watcher = close < 0 ? null : beholder(scene, close, e)
  if (watcher) scene.objects.forEach((_, i) => mine.add(i))
  // steam is painted last, as a veil
  const steam = steamOf(scene); for (const i of steam.objects) mine.add(i)
  const raw = new Set<ArrayLike<number>>([...[...used].flatMap((s) => [s.pts, s.raw]), ...steam.lines]), people = scene.objects.flatMap((o, i) => (o.kind === 'figure' ? [i] : [])), stand = some ? people.flatMap((i, nth) => { const d = mine.has(i) ? null : dressed(scene, i, nth, e); return d ? [d] : [] }) : [], robed = new Map(stand.map((d) => [d.i, d]))
  // under the chin of a cat lies a broad dark curve: in his light it is a collar of cardboard. The head throws its own soft shadow
  const collars = new Set(base.fills.filter((f) => scene.objects[f.object ?? -1]?.kind === 'cat' && f.mat === M.object && f.paths.length === 1 && f.flow?.mode === 'flame' && lab(f.color)[0] < 0.42 && ((b) => b.w > 1.4 * b.h)(boxOf(f.paths)) && base.fills.some((q) => q.object === f.object && q.part === f.part && q !== f && boxOf(q.paths).h > boxOf(f.paths).h * 2)))
  const storm = stormsOf(scene, base)[0] ?? null
  // on a cake every candle burns, however small; and what stands in a vase are blossoms, painted one by one like those of a twig
  const wicks: OilPlan['wicks'] = [], lit = new Set<Fill>(), posies: OilPlan['posies'] = [], petals = new Set<Fill>()
  for (const f of base.fills) {
    const kind = scene.objects[f.object ?? -1]?.kind
    if (kind === 'cake' && f.mat === M.light) { lit.add(f); if (f.flow?.mode === 'flame') for (const p of f.paths) { const b = boxOf([p]); wicks.push({ x: b.x + b.w / 2, y: b.y + b.h * 0.55, r: clamp(b.h * 0.62, 9, 34) }) } }
    if (kind === 'vase' && f.mat === M.object && f.flow?.mode === 'rays' && f.paths.length > 3) { const b = boxOf(f.paths), x = b.x + b.w / 2, y = b.y + b.h / 2, r = (b.w + b.h) / 4, c = lab(f.color); petals.add(f); if (r < 60 && !posies.some((q) => Math.hypot(q.x - x, q.y - y) < q.r * 0.5)) posies.push({ x, y, r, color: Math.hypot(c[1], c[2]) > 0.09 ? f.color : null }); else if (r >= 60) petals.delete(f) }
  }
  for (const f of base.fills) if (posies.length && scene.objects[f.object ?? -1]?.kind === 'vase' && f.mat === M.object && f.paths.length === 1) { const b = boxOf(f.paths); if (b.w < 30 && posies.some((q) => Math.hypot(q.x - b.x - b.w / 2, q.y - b.y - b.h / 2) < q.r * 0.4 && b.w < q.r)) petals.add(f) }
  const fires = firesOf(scene, base), smudges = stains(scene, base.fills), straps = strapped(scene, base.fills), pools = sheet ? new Map<Fill, Pool>() : poolsOf(scene, base.fills), keep = (f: Fill): boolean => !(collars.has(f)) && !lit.has(f) && !petals.has(f) && !(storm && f.object === storm.object && f.mat === M.cloud) && !(sheet && strays(scene, f, boxOf(f.paths))) && f.object !== undefined && f.paths.length > 0 && !straps.has(f) && !mine.has(f.object) && (pools.has(f) || !cord(scene.objects[f.object]?.kind)) && !(f.mat === M.light && fires.has(f.object)) && !burning(scene, f, boxOf(f.paths))
  /* a drop is a bead of glass and rain a veil of threads: the brush paints both */
  const wet = (f: Fill) => f.mat === M.water && scene.objects[f.object!]?.kind === 'rain', rain: OilPlan['rain'] = { streaks: [], drops: [] }
  for (const f of base.over) if (keep(f) && wet(f)) for (const p of f.paths) { const b = boxOf([p]), full = Math.abs(area(p)) / (b.w * b.h + 1); if (b.w > 9 && full > 0.42) rain.drops.push({ ...f, paths: [p] }); else if (f.paths.length > 6 || full > 0.42 || b.w < 9) rain.streaks.push(p) }
  const taken = new Set([...rain.streaks, ...rain.drops.flatMap((f) => f.paths)])
  const wheels: Wheel[] = [], rocky = new Set(scene.objects.flatMap((o, i) => (PEAKS.has(o.kind) && o.strokes.every((k) => scene.strokes[k]!.neutral) ? [i] : [])))
  const wheel = (f: Fill) => scene.objects[f.object!]?.kind === 'car' && f.mat === M.object && f.flow?.mode === 'contour' && Math.abs((f.bulge ?? 0) - 0.35) < 0.01
  for (const f of base.fills) if (keep(f) && wheel(f)) for (const p of f.paths) { const b = boxOf([p]); wheels.push({ x: b.x + b.w / 2, y: b.y + b.h / 2, r: (b.w + b.h) / 4 }) }
  /* a bicycle runs on wheels of ash */
  const rims = new Set<Line>(), bike = (l: Line) => scene.objects[l.object ?? -1]?.kind === 'bicycle'
  for (const l of base.lines) if (bike(l) && l.role === 'contour') { const b = boxOf([l.pts]), n = l.pts.length; if (b.w > 34 && Math.abs(b.w - b.h) < 0.2 * b.w && Math.hypot(l.pts[0]! - l.pts[n - 2]!, l.pts[1]! - l.pts[n - 1]!) < 0.15 * b.w) { rims.add(l); wheels.push({ x: b.x + b.w / 2, y: b.y + b.h / 2, r: (b.w + b.h) / 4, open: true }) } }
  for (const l of base.lines) if (bike(l) && !rims.has(l)) { const b = boxOf([l.pts]); if (wheels.some((q) => Math.hypot(b.x + b.w / 2 - q.x, b.y + b.h / 2 - q.y) < q.r * 0.5 && b.w < q.r * 2.05 && b.w > q.r * 0.9)) rims.add(l) }
  // people come whole, where the first piece of the builders' body lay; of that only the shadow on the ground stays
  const placed = new Set<number>(), body = (f: Fill): Fill[] | null => { const d = robed.get(f.object!); if (!d) return null; if (f.mat === M.shadow) return [f]; if (placed.has(d.i)) return []; placed.add(d.i); const rings = d.loose.filter((q) => q.closed), drops = scene.objects.some((o) => o.kind === 'rain') ? rings.filter((q) => Math.max(q.box.w, q.box.h) < 60) : []; for (const q of drops) rain.drops.push({ type: 'fill', paths: [q.pts], color: look.tint(q.color), mat: M.water, object: d.i }); return [...d.fills, ...rings.filter((q) => !drops.includes(q)).map((q, k): Fill => ({ type: 'fill', paths: [q.pts], color: look.tint(q.color), mat: M.object, bulge: 0.4, object: d.i, part: OWN * 2 + d.i * 16 + k }))] }
  // a heart that is what the picture is about is the organ itself; a small one beside somebody stays a sign
  const organs = new Map<number, Organ>(), whole = (f: Fill, i: number, g: Organ): Fill[] => { const c = lab(f.color), { flow: _flow, part: _part, ...bare } = f, of = (t: Organ['tubes'][number]): Fill => ({ ...bare, paths: [t.path], bulge: 0.95, color: fromLab(t.kind === 'vein' ? [0.50, 0.022, 0.006] : t.kind === 'lung' ? [c[0] * 0.55 + 0.30, c[1] * 0.40 + 0.010, c[2] * 0.40 + 0.020] : [c[0] * 0.40 + 0.45, c[1] * 0.28 + 0.014, c[2] * 0.30 + 0.040]) }); organs.set(i, g); return [...g.tubes.filter((t) => t.back).map(of), { ...bare, paths: [g.body], bulge: Math.max(0.8, f.bulge ?? 0) }, ...g.tubes.filter((t) => !t.back).map(of)] }
  const hulls = scene.mood === 'seascape' ? hullsOf(scene, base.fills) : [], hullOf = new Map(hulls.map((h) => [h.i, h]))
  const firs = firsOf(scene, base.fills), palms = palmsOf(scene, base.fills), { gifts, tied } = giftsOf(scene, base.fills, firs)
  const { strips } = turnedOf(scene, base.fills), under = new Set(some ? wordsOf(scene).flatMap((w) => [...w.beneath]) : [])
  const glasses = glassesOf(scene, base.fills), spares = spare(scene, base.fills)
  // a snowman alone has a winter for himself: his builder lays it as wide sheets, here it is the country's own ground
  const winter = base.fills.filter((f) => f.mat === M.ground && scene.objects[f.object ?? -1]?.kind === 'snowman' && boxOf(f.paths).w > 900), frost = winter.length && !sheet && !framed ? boxOf([winter[0]!.paths[0]!]).y + 7 : null
  // every thing without a name is made of one stuff of his; birds, a twig in blossom and words are something already
  const spelt = new Set(wordsOf(scene).flatMap((w) => [...w.objects, ...w.beneath])), among = stood?.whole || !some ? null : heapsAmong(scene, (i) => mine.has(i) || spelt.has(i) || !!stood?.twigs.has(i) || scene.strokes[scene.objects[i]!.strokes[0]!]?.role === 'letter' || scene.objects[i]!.kind === 'mass' || (!sheet && scene.objects.some((o) => o.kind !== 'form' && o.kind !== 'line' && o.kind !== 'mass' && within(scene.objects[i]!.box, o.box, 6))), !!sheet), made = among?.length ? crafted(scene, base, { ground: null, birds: [], waves: [], up: [], twigs: new Set(), blooms: [], whole: false, heaps: among }, look, () => false) : stood?.whole ? crafted(scene, base, stood, look, (h) => [...h.of].some((i) => stood.twigs.has(i) || spelt.has(i) || scene.strokes[scene.objects[i]!.strokes[0]!]?.role === 'letter' || scene.objects[i]!.kind === 'mass') || [...h.of].every((i) => stood.birds.includes(i))) : null
  const his = (f: Fill): Fill[] => {
    if (frost !== null && scene.objects[f.object!]!.kind === 'snowman' && (f.mat === M.shadow || f.mat === M.ground)) return [] // nor the heap at his foot (touches.ts)
    const glass = glasses.get(f.object!); if (glass && glass.seen.has(f)) return drunk(glass, f)
    if (strips.has(f) || smudges.has(f) || spares.has(f) || under.has(f.object!)) return [] // the builder's flat strips of shade: round is round by its light
    const fir = firs.get(f.object!); if (fir) return barely(fir, f)
    const palm = palms.get(f.object!); if (palm) { const left = bared(palm, f, scene.mood === 'seascape' && palm.foot[1] > scene.horizon + 12 && !base.fills.some((q) => q.object === f.object && q.mat === M.ground) ? islet(palm, f.object!, look.role('path', 0)) : null); if (!left.length || left.length > 1) return left }
    const gift = gifts.get(f.object!); if (gift) return unwrapped(gift, f)
    const pool = pools.get(f); if (pool) return [{ type: 'fill', paths: [pool.path], color: f.color, mat: M.water, part: pool.part, object: f.object }]
    const hull = hullOf.get(f.object!); if (hull) return f.mat === M.water ? [] : [laidFill(hull, f)]
    const person = body(f); if (person) return person
    if (made?.of.has(f.object!)) return []
    const nameless = stuff && stuff(f); if (nameless) return nameless
    const kind = scene.objects[f.object!]!.kind, b = boxOf(f.paths)
    // a painted band round a pot or a cube is not his
    if (BANDED.has(kind) && b.h < scene.objects[f.object!]!.box.h * 0.35 && b.w > scene.objects[f.object!]!.box.w * 0.2 && Math.hypot(...(lab(f.color).slice(1) as [number, number])) < 0.68 * Math.max(...base.fills.filter((q) => q.object === f.object && q.mat === f.mat).map((q) => Math.hypot(...(lab(q.color).slice(1) as [number, number]))))) return []
    if (kind === 'candle' && f.mat === M.ground) return [] // the pool of light on the table comes from the flame itself
    if (kind === 'cup' && f.mat === M.cloud) return []
    // nor one round a cup, unless somebody drew it
    if (kind === 'cup' && f.mat === M.object && !f.bulge && f.flow?.mode === 'contour' && b.y > scene.objects[f.object!]!.box.y + scene.objects[f.object!]!.box.h * 0.05 && b.h < scene.objects[f.object!]!.box.h * 0.3 && b.w > scene.objects[f.object!]!.box.w * 0.4 && !scene.objects[f.object!]!.strokes.some((k) => { const t = scene.strokes[k]!.box; return t.w > b.w * 0.5 && t.h < b.h * 2.5 && Math.abs(t.y + t.h / 2 - b.y - b.h / 2) < b.h })) return []
    // an island is earth, and the water round it is ours
    if (kind === 'palm' && f.mat === M.water) return []
    if (kind === 'palm' && f.mat === M.ground) { const [L, ca, cb] = lab(f.color); return f.bulge ? [{ ...f, color: fromLab([L * 0.86, ca * 0.5, cb * 0.52]) }] : [] }
    if (kind === 'heart' && some && !stand.length && !seats.length) {
      const o = scene.objects[f.object!]!, p = f.mat !== M.shadow && o.box.w > 120 && !organs.has(f.object!) && b.w > o.box.w * 0.7 ? outlineOf(scene, o) : null
      if (p) return whole(f, f.object!, organOf(p, hash(o.box.x / 12, o.box.y / 12, 19)))
      if (organs.has(f.object!)) return f.mat === M.shadow ? [f] : [] // the lights of a playing card
    }
    if (kind !== 'car') return [f]
    const inWheel = !wheel(f) && wheels.some((q) => Math.abs(b.x + b.w / 2 - q.x) < q.r * 0.3 && b.w < q.r * 2) || (!wheel(f) && wheels.length > 1 && f.paths.length % wheels.length === 0 && f.paths.every((p) => { const c = boxOf([p]); return wheels.some((q) => Math.hypot(c.x + c.w / 2 - q.x, c.y + c.h / 2 - q.y) < q.r * 0.8 && c.w < q.r * 1.9) }))
    if (inWheel || (f.flow?.mode === 'angle' && Math.abs(f.flow.at[0] + 1) < 0.01)) return [] // a cart has no hub caps, and its windows no glints
    const [L, ca, cb] = lab(f.color), grey = Math.hypot(ca, cb) < 0.04
    if (grey && L > 0.55 && b.h < 60 && f.bulge) return [{ ...f, color: fromLab([0.60, 0.022, 0.092]) }]
    return [f.mat === M.object && !wheel(f) && (f.bulge ?? 0) > 0.2 && b.w > scene.objects[f.object!]!.box.w * 0.7 && f.paths.length === 1 ? { ...f, mat: M.wood, flow: { mode: 'angle', at: [0], force: 0.8 } } : f]
  }
  const thrown: Box[] = [], own = shaded(plain(scene, [...(made?.fills ?? []), ...base.fills.filter(keep).flatMap(his)]), thrown), all = seated([...own, ...base.over.filter((f) => keep(f) && !robed.has(f.object!)).flatMap((f) => (wet(f) && f.paths.some((p) => taken.has(p)) ? (f.paths.every((p) => taken.has(p)) ? [] : [{ ...f, paths: f.paths.filter((p) => !taken.has(p)) }]) : [f]))]), comp: Composition = { fills: all.slice(0, own.length), over: all.slice(own.length), lines: base.lines.map((l) => { const h = hullOf.get(l.object ?? -1); return h ? laidLine(h, l) : made?.of.has(l.object ?? -1) ? /* made into something: it only guides the strokes beside it */ { ...l, role: 'guide' as const } : l }).filter((l) => !rims.has(l) && !mine.has(l.object ?? -1) && !raw.has(l.pts) && !(l.from && raw.has(l.from)) && !robed.has(l.object ?? -1) && !PEAKS.has(scene.objects[l.object ?? -1]?.kind as Kind)) }
  const lone = framed !== null || watcher !== null || (seats.length > 0 && scene.objects.every((_, i) => mine.has(i)))
  const snowy = new Set<number>(); for (const f of base.fills) if (f.object !== undefined && f.mat === M.stone && lab(f.color)[0] > 0.12 + Math.max(...base.fills.filter((q) => q.object === f.object && (q.bulge ?? 0) > 0).map((q) => lab(q.color)[0]), 0)) snowy.add(f.object)
  // small peaks low down on the meadow are rocks: no snow, and the colour of the ground they stand on
  const boulder = (o: Scene['objects'][number]) => PEAKS.has(o.kind) && o.box.w < 420 && o.box.y > (ground ?? e.ground.y) + 20; scene.objects.forEach((o, i) => { if (boulder(o)) snowy.delete(i) })
  // a table with its legs stands on the ground of the country: a floor of boards round it would be one more table top
  const outdoors = scene.mood === 'still' && scene.objects.some((o) => o.kind === 'table')
  const vista: Vista = sheet ? { ...vistaOf({ ...scene, mood: 'portrait' }, null, 900), floor: 0, open: 0, near: 900, edge: new Float32Array(33).fill(900) } : vistaOf(lone ? { ...scene, mood: 'portrait' } : ground !== null || outdoors ? { ...scene, mood: 'landscape' } : scene, ground !== null || outdoors ? null : e.ground.at, ground ?? e.ground.y, framed, stood?.up)
  if (frost !== null) Object.assign(vista, { white: true, corners: 0, near: frost, edge: vista.edge.map((y) => Math.min(y, frost)), far: Math.min(vista.far, frost - 60) })
  // hair nobody chose a colour for: nearly black under honey, golden brown on Saint Anne and Ginevra
  const sitters = [...(watcher ? [watcher] : []), ...stand.map((d) => d.head), ...seats.map((s) => s.sitting)].map((s) => (s.hair === HAIR && vista.age ? { ...s, hair: [0.39, 0.016, 0.061] as [number, number, number] } : s))
  /* rock that nobody chose a colour for has the colour of the country it stands in */
  comp.fills = comp.fills.map((f) => (rocky.has(f.object ?? -1) && f.mat === M.stone ? { ...f, color: boulder(scene.objects[f.object!]!) ? fromLab(blend(lab(aged(look, vista.age, 'stone', scene.night)), [0.42, 0.024, 0.060], 0.55)) : aged(look, vista.age, 'mountain', scene.night) } : f))
  comp.fills = baked(scene, evened(scene, comp.fills))
  /* what was drawn without a ground hangs on a cord in the window, as the solids he drew for Luca Pacioli do */
  const hung = vista.floor === 0 && !sheet && !sitters.length && some ? scene.objects.flatMap((o, i) => (HUNG.has(o.kind) && o.box.y + o.box.h < vista.near - 12 && o.box.y > 30 && o.box.w < 640 && o.box.w * o.box.h > 900 && !scene.objects.some((q) => q !== o && within(o.box, q.box, 0)) ? [i] : [])) : []
  if (hung.length) comp.fills = comp.fills.filter((f) => f.mat !== M.shadow || !hung.includes(f.object ?? -1))
  // letters beside it hang there as well
  const cut = new Set(hung.length && !stood && scene.mood === 'abstract' ? scene.objects.flatMap((o, i) => (o.kind === 'line' && o.strokes.length === 1 && o.box.h > 46 && scene.strokes[o.strokes[0]!]!.thin ? [i] : [])) : []), tall = Math.max(0, ...[...cut].map((i) => scene.objects[i]!.box.h))
  for (const i of cut) { const t = scene.strokes[scene.objects[i]!.strokes[0]!]!; hung.push(i); comp.fills.push({ type: 'fill', paths: carved(t, clamp(tall * 0.13, 9, 26)), color: t.neutral ? fromLab(PEAR) : look.tint(t.color), mat: M.wood, bulge: 0.9, object: i }) }
  // drawn waves lie behind the boats they are farther away than, and before everything else
  const surf: Breaker[] = []
  if (vista.floor === 2) for (const i of new Set([...scene.objects.flatMap((o, i) => (o.kind === 'water' && o.box.y + o.box.h >= vista.far ? [i] : [])), ...(stood?.waves ?? [])])) if (!stood?.twigs.has(i)) for (const k of scene.objects[i]!.strokes) { const cut = breakersOf(scene.strokes[k]!.pts, k, i, 8000 + surf.length); if (surf.length + cut.length <= 26) surf.push(...cut) }
  if (surf.length) {
    const tone = aged(look, vista.age, 'water', scene.night), far = (q: Breaker) => hulls.some((h) => q.foot[0] < h.b.y + h.b.h * 0.8), as = (q: Breaker): Fill => ({ type: 'fill', paths: [q.path], color: tone, mat: M.water, bulge: 0.2, part: q.part, object: q.object }); surf.sort((a, b) => a.foot[0] - b.foot[0])
    comp.fills = [...surf.filter(far).map(as), ...comp.fills, ...surf.filter((q) => !far(q)).map(as)]
  }
  oils.set(comp, { cords: cordsOf(scene, base.lines, base.fills, stand), storm, wicks, posies, fires: [...fires.values()], sheet, cut, under, glasses, lilies: liliesOf(scene), steam: { of: steam.objects, drawn: steam.wisps, ours: breath(base.fills, steam.cups, scene) }, stood, made, hulls, surf, pools: [...pools.values()], palms, firs, gifts, tied, wheels, thrown, organs, hung, rain, snowy, scene, look, vista, comp, framed, sitters, stand })
  return comp
}
