/**
 * Fresco. First a `modello` at board resolution: every body lit from one side, in planes, colour turning as the surface
 * turns. Then his brush crosses it, broad and level on the ground; on the figures hatching carries each plane into the
 * next, in the paint of the next. Last the wall: cracks, seams and salt that belong to the plaster and run through everything.
 */
import type { PaintContext } from '../../style.ts'
import { Material, type Line } from '../../types.ts'
import type { Gfx, Target, Tex } from '../../gl.ts'
import { COLOR, DIR, HEAD, NOISE } from '../../glsl/common.ts'
import { SCENE_GLSL } from '../../fields.ts'
import { hex, mix, rng } from '../../color.ts'
import { CELL, LEAVES, SHADOW, SOFT } from './body.ts'
import { ARCH_FS, walls } from './arch.ts'
import { knife } from './knife.ts'
import { sable, type Stroke } from './sable.ts'
import { LAWS } from './laws.ts'
import { BUILT, MANY, meets, swell, type Carved } from './stage.ts'
import type { Bust } from './bust.ts'
import type { Hand, Studio } from './studio.ts'
import { Turn, all, blend, inside, within, type Rect } from './turn.ts'

const UMBER = hex('#7a4f2c'), FLAT_CREST = new Array<number>(64).fill(560)

/** how steeply a shadow runs back over the ground at the heel */
const RUN = '0.24'

const MODEL_FS = `${HEAD}${NOISE}${COLOR}${DIR}${SCENE_GLSL}${LAWS}${CELL}${LEAVES}${SHADOW}
in vec2 uv; in vec2 p; uniform sampler2D uBody, uShape, uAlbedo, uHeads, uArch; uniform vec2 uWalls; uniform vec4 uGlow; uniform float uFloor, uStorm, uCrest[64]; uniform vec4 uSkins[16], uDyes[16]; out vec4 o; /* OKLab, light before it was cut into planes */
/* his air, measured in the Fall: cool grey blue above, white where it meets the land, lime dragged across it in level strokes. A storm is the grey mauve of the Creation of the Sun */
vec3 air(vec2 p){
  float t = clamp(p.y / max(uHorizon, 200.0), 0.0, 1.0), drag = 0.40 * vnoise(vec2(p.x / 190.0, p.y / 17.0) + uSeed, 82u) + 0.35 * vnoise(vec2(p.x / 60.0, p.y / 3.4) + uSeed, 84u) + 0.25 * vnoise(p / vec2(90.0, 60.0) + uSeed, 98u);
  vec3 fair = mix(mix(vec3(0.785, -0.014, -0.019), vec3(0.885, -0.007, -0.008), smoothstep(0.0, 0.50, t)), vec3(0.972, -0.001, 0.004), smoothstep(0.38, 0.92, t)), foul = mix(mix(vec3(0.610, 0.016, 0.010), vec3(0.770, 0.013, 0.006), smoothstep(0.0, 0.55, t)), vec3(0.910, 0.004, 0.005), smoothstep(0.45, 1.0, t));
  vec3 c = mix(fair, foul, uStorm); c = mix(c, vec3(max(c.x, 0.930), c.yz * 0.4), 0.42 * smoothstep(0.50, 0.80, drag) * (1.0 - 0.6 * t)); c.x -= 0.040 * smoothstep(0.50, 0.24, drag) * (1.0 - 0.7 * t); c = mix(c, vec3(0.690, -0.017, -0.016), 0.40 * (1.0 - smoothstep(0.45, 0.80, t)) * (1.0 - uStorm) * smoothstep(0.54, 0.80, vnoise(vec2(p.x / 310.0, p.y / 52.0) + uSeed + 3.0, 100u) + 0.35 * (drag - 0.5))); c.yz += vec2(0.002, 0.004) * (vnoise(p / 130.0 + uSeed, 99u) - 0.5) * 2.0;
  if (uGlow.w > 0.5) { float d = max(length(p - uGlow.xy) / uGlow.z - 1.0, 0.0); c = mix(c, uGlow.w < 1.5 ? vec3(0.955, 0.006, 0.050) : vec3(0.93, -0.004, 0.010), 0.80 * exp(-d * 1.7) * (0.85 + 0.3 * drag)); }
  return c; }
/* whatever stands on the ground lays its own outline there, turned away from the light: dark at the heel, paler the farther it runs. It runs back, and flattens out toward the edge of the land instead of climbing over it; or toward us, if the light hangs in the sky behind */
uniform int uMany; uniform vec4 uFoot[${MANY}], uSpan[${MANY}], uSpill[4]; uniform float uLean;
float thrown(vec2 p){
  float dark = 0.0;
  for (int k = 0; k < uMany; k++) {
    vec4 a = uFoot[k], b = uSpan[k]; if (p.y < a.y || p.x < b.x + min(uLean, 0.0) * a.z - 6.0 || p.x > b.y + max(uLean, 0.0) * a.z + 6.0) continue;
    /* only heights that land within the thickness of the body from here count, and how many of them meet it says how deep the shade is */
    float D = a.x - a.y, d = b.z, h0, h1, out_, sum = 0.0, all_ = 0.0;
    if (b.w > 0.0) { d *= 1.0 - 0.45 * clamp((p.y - a.x) / (b.w * a.z), 0.0, 1.0); h0 = (p.y - d - a.x) / b.w; h1 = (p.y + d - a.x) / b.w; out_ = max(a.x - p.y, p.y - a.x - b.w * a.z); }
    else { float last = D / (D + ${RUN} * a.z); d *= mix(0.45, 1.0, clamp((p.y - a.y) / D, 0.0, 1.0)); h0 = D * (D / max(p.y + d - a.y, 1e-3) - 1.0) / ${RUN}; h1 = D * (D / max(p.y - d - a.y, 1e-3) - 1.0) / ${RUN}; out_ = max(p.y - a.x, a.y + D * last - p.y); }
    out_ = max(out_ / d, 0.0); h0 = max(h0, 0.0); h1 = min(h1, a.z); if (out_ >= 1.0 || h1 <= h0) continue;
    for (int i = 0; i < 28; i++) {
      float h = mix(h0, h1, (float(i) + 0.5) / 28.0), v = (p.y - (b.w > 0.0 ? a.x + b.w * h : a.y + D * D / (D + ${RUN} * h))) / d, w = max(1.0 - v * v, 0.0); all_ += w; vec2 q = vec2(p.x - uLean * h, a.x - h); if (q.x < b.x || q.x > b.y) continue;
      Cell c = cellAt(ivec2(q)); if (c.vol > 0.5 && c.obj == a.w && c.mat != 2 && c.mat != 3) sum += w * (1.0 - 0.45 * h / a.z); }
    dark = max(dark, (1.0 - exp(-4.5 * sum / max(all_, 1e-3))) * (1.0 - out_ * out_)); }
  return dark;
}
/* pow of a negative number is undefined, whatever it is raised to */
float bell(float x){ return exp(-x * x); }
void main(){
  ivec2 at = ivec2(p); Cell me = cellAt(at); vec4 s = texelFetch(uBody, at, 0); vec3 c = dayOf(toLab(texelFetch(uSharp, at, 0).rgb)), key = normalize(uKey * vec3(1.15, 1.15, 0.82)); bool solid = me.vol > 0.5;
  bool rock = me.mat == 8 && me.grain == 1; float foot = 0.0; if (rock) { /* it goes on under the land in front of it and does not turn away there */ for (int i = 1; i <= 6; i++) { Cell u = cellAt(at + ivec2(0, 5 * i)); if (u.vol < 0.5 && (u.mat == 5 || u.mat == 6)) { foot = 1.0 - float(i - 1) / 6.0; break; } } s.xy *= 1.0 - foot; s.y = max(s.y, 0.10) + 0.30 * (vnoise(rot(p, 1.05) / vec2(64.0, 19.0) + uSeed, 134u) - 0.5); s.x += 0.34 * (vnoise(rot(p, 1.05) / vec2(90.0, 27.0) + 5.0 + uSeed, 135u) - 0.5); }
  vec3 n = normalize(vec3(-s.xy * 0.92, 1.0)); float l = dot(n, key) - key.z; l = l > 0.0 ? min(l * 1.7, 0.36) : l * 1.12; float drift = vnoise(p / 105.0 + uSeed, 81u) - 0.5; if (solid) l += (me.mat == 12 ? 0.045 : me.mat == 13 ? 0.040 : 0.080) * (vnoise(p / 13.0, 88u) + 0.5 * vnoise(p / 5.0, 89u) - 0.75); /* no plane ends in a ruled edge */
  vec2 dir = normalize(key.xy), e = min(p, BOARD - p); float open = mix(openTo(uShape, p, key, s, solid), 1.0, foot);
  if (!solid) {
    if (me.mat == 1) { c = mix(air(p), c, max(smoothstep(0.045, 0.085, length(c.yz)), uNight)); if (uGlow.w > 1.5) c = mix(c, vec3(min(c.x + 0.24, 0.90), c.yz * 0.4), 0.60 * uNight * exp(-max(length(p - uGlow.xy) / uGlow.z - 1.0, 0.0) * 1.5)); }
    else if (me.mat == 2) { /* a cloud is vapour: no outline, no weight; swept, and thinning out into the air */
      float in_ = 0.0; for (int i = 0; i < 16; i++) { float a = 2.39996 * float(i), r = 24.0 * sqrt((float(i) + 0.5) / 16.0); in_ += float(cellAt(ivec2(p + r * vec2(cos(a), 0.75 * sin(a)))).mat == 2); }
      float wisp = fbm(vec2(p.x / 46.0, p.y / 15.0) + uSeed, 3) - 0.5; vec3 far = mix(air(p), dayOf(toLab(textureLod(uAlbedo, uv, 6.0).rgb)), uNight), own = dayOf(toLab(textureLod(uAlbedo, uv, 3.4).rgb));
      own = vec3(mix(own.x, 0.93, 0.25) + 0.14 * wisp - 0.05 * smoothstep(0.86, 0.95, far.x), own.yz * 0.8 + vec2(0.002, 0.003)); c = mix(far, own, smoothstep(0.34, 0.92, in_ / 16.0 + 0.55 * wisp)); }
    else if (me.mat <= 1) { /* bare plaster, or a sky with as little in it */
      c.x += 0.035 + 0.04 * drift + 0.05 * (vnoise(p * vec2(0.005, 0.026), 82u) - 0.5); c.yz = c.yz * 0.92 + vec2(0.002, 0.000) + vec2(0.007, 0.018) * (vnoise(p * vec2(0.006, 0.013) + 4.0, 83u) - 0.45);
      if (me.mat == 0) c = vec3(0.835 + 0.05 * (fbm(p / 170.0 + uSeed, 3) - 0.5) + 0.02 * drift, vec2(0.003, 0.034) + vec2(0.010, 0.016) * (fbm(p / 210.0 + 7.0, 3) - 0.5)); }
    else if ((me.mat == 5 || me.mat == 6) && uWalls.x <= 0.0) { /* bare earth: olive and brown, darker toward us */
      float low = (p.y - uHorizon) / max(800.0 - uHorizon, 60.0), m = fbm(vec2(p.x / 95.0, p.y / 38.0) + uSeed, 3); vec2 own = c.yz; float snow = smoothstep(0.80, 0.88, c.x) * (1.0 - smoothstep(0.025, 0.055, length(own)));
      float shut = thrown(p); if (c.x < 0.48) { /* the bank: grey green to umber, ochre where the light rakes it, a dark lip under its crest */
        float x = clamp(p.x / 1000.0, 0.0, 1.0) * 63.0; int i0 = int(min(floor(x), 62.0)); float under = max(p.y - mix(uCrest[i0], uCrest[i0 + 1], x - float(i0)), 0.0); /* how far below the crest */
        float slope = under * 0.8 + 0.12 * p.y, bulk = fbm(vec2(p.x / 120.0, slope / 46.0) + uSeed, 3) - 0.5; c = mix(vec3(0.540, -0.030, 0.046), vec3(0.455, -0.001, 0.034), smoothstep(10.0, 96.0, under + 80.0 * bulk)); c.x += 0.10 * bulk + 0.05 * (vnoise(vec2(p.x / 70.0, slope / 7.0), 92u) - 0.5);
        c = mix(c, vec3(0.560, -0.004, 0.074), 0.66 * smoothstep(0.46, 0.80, 0.6 * vnoise(vec2(p.x / 120.0, slope / 13.0) + 9.0 + uSeed, 93u) + 0.4 * vnoise(vec2(p.x / 36.0, slope / 4.5), 95u)) * (1.0 - 0.55 * smoothstep(30.0, 95.0, under)));
        c.x -= 0.13 * (1.0 - smoothstep(1.0, 5.0, under)); }
      else if (me.mat == 6 && (low < -0.02 || c.z < -0.012)) { float way = uCrest[63] > uCrest[0] ? 1.0 : -1.0; vec2 r = rot(p, 0.60 * way) / vec2(110.0, 9.0); c.x += 0.06 * (m - 0.5) + 0.075 * (vnoise(r + uSeed, 137u) - 0.5) + 0.035 * (vnoise(r * vec2(2.0, 3.1), 138u) - 0.5); }
      else { /* the plain: yellow green in full light, cool level streaks, greener far off */
        c = mix(vec3(0.672, -0.031, 0.076), vec3(0.715, -0.020, 0.092), smoothstep(0.0, 0.45, max(low, 0.0))); c.x += 0.09 * (m - 0.5);
        c = mix(c, vec3(0.622, -0.034, 0.042), 0.62 * smoothstep(0.46, 0.86, 0.65 * vnoise(vec2(p.x / 260.0, p.y / 13.0) + uSeed, 90u) + 0.35 * vnoise(vec2(p.x / 90.0, p.y / 4.0) + uSeed, 94u)));
        c.yz = mix(c.yz, own, 0.35 * smoothstep(0.05, 0.10, length(own))); c = mix(c, vec3(0.90 + 0.10 * (m - 0.5), -0.002, 0.008), snow); }
      /* the shade on a meadow of his is a cool blue green, never black */ c.x -= mix(0.135, 0.110, step(c.x, 0.58)) * shut; c.yz = mix(c.yz, mix(vec2(-0.040, 0.014), vec2(-0.006, -0.020), snow), 0.55 * shut);
      if (uNight > 0.0) { /* by night the grass loses its yellow; the moon lies on it below where she hangs, and lamplight falls out of the doors */
        float streak = 0.6 * vnoise(vec2(p.x / 150.0, p.y / 7.0) + uSeed, 144u) + 0.4 * vnoise(vec2(p.x / 45.0, p.y / 3.0), 145u);
        c.yz = mix(c.yz, vec2(-0.026, -0.012), 0.55 * uNight); if (uGlow.w > 1.5) c.x += uNight * (1.0 - shut) * 0.13 * exp(-abs(p.x - uGlow.x) / 240.0) * smoothstep(0.30, 0.75, streak);
        for (int i = 0; i < 4; i++) { vec4 k = uSpill[i]; if (k.w <= 0.0) break; float t = (p.y - k.z) / k.w, w = k.y * (1.0 + 2.4 * max(t, 0.0)); c = mix(c, vec3(0.93, 0.022, 0.125), uNight * 0.74 * smoothstep(-0.03, 0.03, t) * exp(-2.4 * max(t, 0.0)) * (1.0 - smoothstep(0.55, 1.35, abs(p.x - k.x) / w)) * (0.72 + 0.5 * streak)); } } }
    else if (me.mat == 15) c = vec3(min(c.x, uWalls.x > 0.0 ? 0.50 : 0.46), mix(c.yz, vec2(0.004, 0.034), uWalls.x > 0.0 ? 0.75 : 0.0));
    else if (me.mat == 10 || ((me.mat == 5 || me.mat == 6) && uWalls.x > 0.0)) { /* under a lone thing a step of the same stone as the throne */ float d = p.y - uFloor; c = uWalls.x > 0.0 ? vec3(0.835 - 0.0004 * d, 0.002, 0.038) + (d > 74.0 ? vec3(-0.085 + 0.05 * smoothstep(110.0, 120.0, d), 0.002, 0.004) : vec3(0.0)) + vec3(0.075, 0.0, 0.0) * bell((d - 70.0) / 4.0) - vec3(0.24, -0.006, -0.004) * bell((d - 79.0) / 3.4) - vec3(0.16, -0.004, -0.004) * bell((d - 1.5) / 1.8) - vec3(0.12, 0.0, 0.0) * bell((d - 112.0) / 2.6) : vec3(0.735 + 0.55 * (c.x - 0.80), mix(c.yz, vec2(0.004, 0.036), 0.75)); c.x += 0.05 * (vnoise(vec2(p.x / 140.0, p.y / 16.0) + uSeed, 87u) - 0.5) - 0.09 * smoothstep(uHorizon + 40.0, 800.0, p.y); if (uWalls.x > 0.0) { float shut = thrown(p); c.x -= 0.24 * shut; c.yz += vec2(0.001, -0.004) * shut; } }
    else if (me.mat == 4) { /* water is air lying down: silver grey, or the blue somebody drew it with; darker toward us, white where it curls */
      float low = clamp((p.y - uHorizon) / max(800.0 - uHorizon, 60.0), 0.0, 1.0), up = max(c.x - 0.62, 0.0), drawn = smoothstep(0.035, 0.080, length(c.yz));
      c = mix(vec3(mix(0.88, 0.70, low), -0.010, -0.010), vec3(mix(0.735, 0.530, low), c.yz * 0.74), drawn); c.x += 0.55 * up;
      float curl = smoothstep(0.66, 0.96, vnoise(vec2(p.x / 46.0 + 1.5 * vnoise(p / 40.0, 96u), p.y / 3.6) + uSeed, 86u)) * smoothstep(0.35, 0.65, vnoise(p / 130.0 + 3.0, 97u));
      c.x += 0.08 * (vnoise(vec2(p.x / 160.0, p.y / 9.0), 85u) - 0.5) + mix(0.12, 0.17, drawn) * curl; c.yz *= 1.0 - 0.5 * curl; }
    vec4 wall = textureLod(uArch, uv, 0.0); bool built = wall.a > 0.01 && (me.mat == 0 || (uWalls.x <= 0.0 && min(e.x, e.y) < 41.0)); if (built) c = mix(c, dayOf(toLab(wall.rgb)), wall.a); if (built && uWalls.y > 0.0) { /* only what comes forward over the frame throws a shadow on it */ float on = 0.0; for (int i = 0; i < 8; i++) { float a = 0.785398 * float(i); vec2 q2 = p + 20.0 * vec2(cos(a), sin(a)), r2 = min(q2, BOARD - q2); if (min(r2.x, r2.y) < 40.0 && cellAt(ivec2(q2)).vol > 0.5) on += 0.5; } open = mix(1.0, open, min(on, 1.0)); } if (me.mat != 0 && !built) open = 1.0; /* nothing in the open throws a shadow on the sky or on hills a mile away, only on a wall; for the ground at its feet see thrown() */
    if (uWalls.y > 0.0 && min(e.x, e.y) >= 41.0) open *= 1.0 - 0.5 * uWalls.y * (1.0 - smoothstep(0.0, 11.0, key.x < 0.0 ? min(p.y, p.x) - 41.0 : min(p.y - 41.0, 959.0 - p.x)));
    c.x -= (1.0 - open) * (built ? 0.0 : 0.20); c.yz += (1.0 - open) * vec2(0.006, 0.010); l = open - 1.0; if (built) c.x += 0.34 * l;
    float hit = 0.0; for (int i = 0; i < 8; i++) { float a = 0.785398 * float(i); hit += float(cellAt(ivec2(p + 2.4 * vec2(cos(a), sin(a)))).vol > 0.5); } c.x += 0.028 * min(hit * 0.4, 1.0) * open;
    o = vec4(nightOf(c), l); return;
  }
  /* a shadow on a body turns its colour just as turning away does, and the bottom of every fold lies in the dark */
  float dip = (1.0 - foot) * clamp((textureLod(uShape, uv, 2.6).z - s.z) * 7.5, 0.0, 0.75) * smoothstep(0.03, 0.12, s.z); if (isHead(me) && abs(texelFetch(uHeads, at, 0).w) < 1.5) dip *= 1.0 - smoothstep(14.0, 26.0, uSkins[int(me.obj) & 15].a); /* the crease beside a big mouth is no fold of cloth */ l = max(l - (1.0 - open) * 0.38 - dip, -1.25);
  bool head = isHead(me); float bare_ = 0.7;
  if (head && !me.rides) { float w = abs(texelFetch(uHeads, at, 0).w); bool crown = w > 1.5; int k = int(me.obj) & 15; if (uDyes[k].a > 0.5) { c = dayOf(toLab(crown ? uDyes[k].rgb : uSkins[k].rgb)); me.mat = !crown ? 11 : uDyes[k].a > 1.5 ? 12 : 7; } bare_ = crown ? w - 2.0 : w; }
  int stuff = stuffOf(me.mat);
  bool lip = me.rides && me.grain == 1 && me.ride > 0.05;
  if (head && (lip || (me.mat == 11 && !me.rides)) && uDyes[int(me.obj) & 15].a > 0.5 && uSkins[int(me.obj) & 15].a > 13.0) { /* the red of the lips melts into the skin round them */
    int k = int(me.obj) & 15; float r = 0.080 * uSkins[k].a, n = 1.0; vec3 sum = c, skin = dayOf(toLab(uSkins[k].rgb)); bool by = lip;
    for (int i = 0; i < 8 && !by; i++) { float a = 0.785398 * float(i); Cell u = cellAt(ivec2(p + r * vec2(cos(a), sin(a)))); by = u.rides && u.grain == 1 && u.ride > 0.05; }
    if (by) { for (int i = 0; i < 16; i++) { float a = 2.39996 * float(i); ivec2 q = ivec2(p + r * sqrt((float(i) + 0.5) / 16.0) * vec2(cos(a), sin(a))); Cell u = cellAt(q); bool red = u.rides && u.grain == 1 && u.ride > 0.05; if (red || (isHead(u) && !u.rides)) { sum += red ? dayOf(toLab(texelFetch(uSharp, clamp(q, ivec2(0), ivec2(999, 799)), 0).rgb)) : skin; n += 1.0; } } c = sum / n; } }
  else if (head && me.rides && me.grain == 1 && uDyes[int(me.obj) & 15].a > 0.5) { /* a blush has no edge: it is strongest where most of it lies round about */
    int k = int(me.obj) & 15; float r = 0.30 * uSkins[k].a, in_ = 0.0; for (int i = 0; i < 16; i++) { float a = 2.39996 * float(i); Cell u = cellAt(ivec2(p + r * sqrt((float(i) + 0.5) / 16.0) * vec2(cos(a), sin(a)))); in_ += float(u.part == me.part); }
    c = mix(dayOf(toLab(uSkins[k].rgb)), c, smoothstep(0.42, 1.0, in_ / 16.0)); }
  else if (me.rides && me.grain == 1) { float wide = head ? clamp(log2(max(uSkins[int(me.obj) & 15].a, 1.0) * 0.16), 0.0, 3.6) : 3.6; c = mix(dayOf(toLab(textureLod(uAlbedo, uv, wide).rgb)), dayOf(toLab(textureLod(uAlbedo, uv, wide + 1.0).rgb)), 0.5); } /* a blush has no edge */
  if (me.mat == 9 && me.grain == 3 && length(c.yz) > 0.05) { /* the only house he ever built is the Ark: upright boards, each from another tree */
    float a0 = 0.0, a1 = 0.0; for (int i = 1; i <= 9; i++) { float r = 3.0 * float(i * i); if (cellAt(at - ivec2(int(r), 0)).vol == me.vol) a0 = r; if (cellAt(at + ivec2(int(r), 0)).vol == me.vol) a1 = r; } /* darker away from the light, as the Ark is */
    c.x = mix(c.x, 0.60, 0.45 * step(0.35, c.z / max(length(c.yz), 1e-3))) + 0.075 * (0.5 - a0 / max(a0 + a1, 1.0)) * (key.x < 0.0 ? 1.0 : -1.0);
    float b = (p.x + 1.8 * sin(p.y / 64.0 + 3.0 * me.vol)) / 14.0, k = floor(b), f = b - k; c.x += 0.085 * (hash2(ivec2(int(k), int(me.vol)), 131u) - 0.5) + 0.022 * (1.0 - smoothstep(0.12, 0.55, f)) - 0.120 * (1.0 - smoothstep(0.02, 0.14, f)) * (0.55 + 0.45 * vnoise(vec2(k * 7.0, p.y / 34.0), 132u)) + 0.030 * (vnoise(vec2(p.x / 2.6, p.y / 60.0), 133u) - 0.5); }
  float edge = 1.0 - smoothstep(0.03, 0.17, s.z), back = 0.055 * edge * smoothstep(0.35, 0.8, -l) * smoothstep(0.012, 0.05, s.z); /* light thrown back into the shaded edge */
  if (me.mat == 7 && (head || me.grain == 1)) { /* hair: gold on the crest of a lock, umber where the drill would have gone in */ vec3 nb = normalize(vec3(-textureLod(uShape, uv, 4.4).xy * 1.15, 1.0)); float lb = dot(nb, key) - key.z; lb = lb > 0.0 ? min(lb * 1.7, 0.36) : lb * 1.12; float lock = head ? max(uSkins[int(me.obj) & 15].a, 6.0) : 14.0; vec2 tuft = rot(p, 0.65) / (0.80 * lock) + 3.7 * me.obj; tuft += 0.9 * (vec2(vnoise(tuft * 1.7, 142u), vnoise(tuft * 1.7 + 9.0, 143u)) - 0.5); /* turned and warped: on a small head the squares of the noise would show */ l = max(mix(l, lb, 0.58) + 0.02 - 0.50 * (1.0 - smoothstep(0.15, 0.90, bare_)) - 0.36 * smoothstep(0.50, 0.68, vnoise(tuft, 141u)), -1.25); c = hairs(c, planes(l)); }
  else if (me.mat == 7) { /* every leaf a colour of its own */ vec2 lf = me.grain == 2 ? leafAt(p, max(me.fold, 8.0), leafWay(s.xy)) : vec2(0.2, 0.5); l = max(l - 0.35 * smoothstep(0.0, 0.4, -lf.x), -1.25); if (me.grain == 2) { c.x += 0.09 * (lf.y - 0.5) - 0.10; c.yz += vec2(0.016, 0.030) * (lf.y - 0.4); c = dyed(c, planes(min(l, 0.10) - 0.22 + 0.30 * step(0.80, lf.y))); } else c = dyed(c, planes(min(l, 0.26) - 0.06)); }
  else if (me.mat == 2) { /* a cloud: warm white where the light meets it, dove grey beneath, and no edge anywhere */
    float t = max(planes(l), -0.70); c = vec3(c.x + (t > 0.0 ? 0.16 * t : 0.36 * t), c.yz * 0.6 + (t > 0.0 ? vec2(0.002, 0.014) : vec2(-0.010, 0.012) * t)); vec3 sky_ = mix(air(p), dayOf(toLab(textureLod(uAlbedo, uv, 6.0).rgb)), uNight); o = vec4(nightOf(mix(sky_, c, smoothstep(0.0, 0.16, s.z + 0.05 * (vnoise(p / vec2(11.0, 5.0), 136u) - 0.5)))), l); return; }
  else c = lit_(stuff, c, me.mat == 13 ? mix(planes(l), 0.82 * l, 0.75 * smoothstep(0.35, 0.9, s.z)) : planes(l)); /* what is round and smooth turns from the light without a step */
  if (rock) { c.x += 0.045 * (fbm(rot(p, 1.05) / vec2(120.0, 30.0) + uSeed, 3) - 0.5); c.yz += mix(vec2(0.004, 0.022), vec2(-0.004, -0.006), smoothstep(0.10, -0.35, l)); }
  c.x += back;
  if (uNight > 0.0 && me.mat != 3 && me.mat != 14) { /* moonlight: silver on whatever turns to it, blue in the shade */ float m = smoothstep(0.02, 0.30, l); c.x += uNight * (0.085 * m - 0.030 * smoothstep(0.10, 0.70, -l)); c.yz += uNight * mix(vec2(-0.002, -0.010), vec2(-0.007, -0.022), m); }
  /* where one body ends the next begins in shadow */
  vec2 q = s.xy / max(length(s.xy), 1e-3); float away = smoothstep(-0.5, 0.8, dot(q, dir)), r = mix(0.8, 2.2, away), hit = 0.0;
  for (int i = 0; i < 8; i++) { float a = 0.785398 * float(i); Cell it = cellAt(ivec2(p + r * vec2(cos(a), sin(a)))); if (it.vol != me.vol) hit += it.obj == me.obj ? 0.5 : 1.0; }
  float k = min(hit * 0.4, 1.0) * mix(0.18, 0.55, away) * (head && me.mat != 7 ? 0.6 : 1.0); c = mix(c, vec3(min(0.30, c.x - 0.05), 0.030, 0.040), k);
  o = vec4(nightOf(c), l);
}`

const FEET = /* glsl */ `
vec4 brush(vec2 uv, int layer){
  float u = uv.x, v = uv.y * 2.0 - 1.0, a = 1.0, h = 0.0, k = 0.5; uint s = uint(layer) * 41u + 3u;
  if (layer < 3) { /* a wide, wet, worn brush: streaks more than edges */
    float lane = uv.y * 7.5 + (n1(u * 1.4, s) - 0.5) * 0.9, st = vnoise(vec2(u * 3.2, lane), s) * 0.6 + vnoise(vec2(u * 9.0, lane * 2.1), s + 1u) * 0.4, from = 0.16 * n1(uv.y * 7.0, s + 2u), to = 1.0 - 0.30 * n1(uv.y * 9.0, s + 3u);
    a = smoothstep(from, from + 0.10, u) * (1.0 - smoothstep(to - 0.16, to, u)) * (1.0 - smoothstep(0.62, 1.0, abs(v) + 0.18 * (n1(u * 5.0, s + 4u) - 0.5))) * smoothstep(0.18, 0.62, st + 0.25 * (1.0 - u)); k = st; h = 0.35 * st; }
  else if (layer < 5) { /* the small pointed brush of the flesh and cloth: four or five hairs show */
    float lane = uv.y * 5.0 + (n1(u * 2.0, s) - 0.5) * 0.6, st = vnoise(vec2(u * 2.2, lane), s), ends = pow(max(sin(PI * clamp(u, 0.0, 1.0)), 0.0), 0.55), w = 0.86 * ends;
    a = (1.0 - smoothstep(w - 0.34, w, abs(v))) * (0.62 + 0.5 * st) * smoothstep(0.0, 0.06, u) * (1.0 - smoothstep(0.90, 1.0, u)); a = min(a, 1.0); k = st; h = 0.3 * a * st; }
  else if (layer < 7) { /* one hatch: pressed, then lifted */
    float w = 0.80 * smoothstep(0.0, 0.10, u) * (1.0 - 0.72 * u) + 0.06 * (n1(u * 9.0, s) - 0.5); a = (1.0 - smoothstep(max(w - 0.40, 0.0), w + 0.05, abs(v))) * (1.0 - smoothstep(0.72, 1.0, u)) * (0.80 + 0.35 * (n1(u * 14.0, s + 1u) - 0.4)); a = clamp(a, 0.0, 1.0); k = 0.5; }
  else if (layer == 7) { /* contour, sable */
    float w = 0.76 + 0.20 * (n1(u * 7.0, s) - 0.5); a = (1.0 - smoothstep(w - 0.42, w, abs(v))) * (0.72 + 0.5 * vnoise(vec2(u * 6.0, uv.y * 3.0), s)); a = clamp(a, 0.0, 1.0); k = 0.3 + 0.7 * abs(v); }
  else { /* red chalk dragged over lime: it takes on the high grains and skips the low ones */
    float w = 0.84 + 0.22 * (n1(u * 11.0, s) - 0.5), g = vnoise(vec2(u * 120.0, uv.y * 17.0), s) * 0.6 + vnoise(vec2(u * 46.0, uv.y * 7.0), s + 1u) * 0.4; a = (1.0 - smoothstep(w - 0.40, w, abs(v))) * smoothstep(0.16, 0.50, g + 0.26 * (1.0 - abs(v))); k = g; h = 0.0; }
  return vec4(a, h, k, 1.0);
}`

const STROKES = `${LAWS}
uniform sampler2D uModel, uSharp, uHeads; uniform vec4 uSkins[16], uDyes[16];
uniform vec2 uWalls; uniform float uFur[16];
/* something else begins at q: a body, another material, the frame */
bool stands(vec2 q, float mat){ vec2 e = min(q, BOARD - q); return texelFetch(uGuide, ivec2(clamp(q, vec2(0.0), BOARD - 1.0)), 0).a > 0.5 || abs(idAt(q).r - mat) > 0.002 || (uWalls.y > 0.0 && min(e.x, e.y) < 43.0); }
void style(inout Stroke s, Field f, vec4 r0, vec4 r1){
  vec4 id = idAt(f.p), g = texelFetch(uGuide, ivec2(clamp(f.p, vec2(0.0), BOARD - 1.0)), 0); bool solid = g.a > 0.5; vec2 q = f.p / BOARD;
  float touch = id.a < 0.5 ? id.a / 0.49 : 1.0, small = mix(1.0, 0.62, touch); vec4 m = textureLod(uModel, q, 0.0); s.follow = 1.0; s.gloss = 0.0;
  if (uPass == 0) { /* ground: broad, level, half dry */
    vec2 rim = min(f.p, BOARD - f.p); if (solid || (uWalls.y > 0.0 && min(rim.x, rim.y) < 44.0)) { s.alpha = 0.0; return; } m = textureLod(uModel, q, 1.0); s.len *= 0.7 + 0.8 * r0.z; s.wid *= 0.6 + 0.8 * r0.w; s.turn = (r1.y - 0.5) * 0.16; s.brush = pick(vec2(0.0, 3.0), r1.x); s.alpha = 0.62; s.height = 0.20;
    float want = atan(f.dir.y, f.dir.x) + s.turn, tol = 1.0; if (f.mat == 1) { s.follow = 0.0; s.len *= 1.5; s.wid *= 0.55; s.alpha = 0.46; want = (r1.y - 0.5) * 0.09; tol = 1.7; } else if (f.mat == 5 || f.mat == 6) { s.follow = 0.0; want = (r1.y - 0.5) * 0.20; } else if (f.mat == 0) want += 2.2 * (vnoise(f.p / 160.0, 116u) - 0.5);
    /* he kept his skies off whatever stands before them: a stroke reaches as far as there is room */
    vec2 way = vec2(cos(want), sin(want)), side = vec2(-way.y, way.x) * s.wid * 0.42; float go[2] = float[2](s.len * 0.5, s.len * 0.5);
    for (int e = 0; e < 2; e++) for (int i = 1; i <= 7; i++) { float t = s.len * 0.5 * float(i) / 7.0; vec2 c = f.p + way * (e == 0 ? t : -t); if (stands(c + side, id.r) || stands(c - side, id.r)) { go[e] = max(t - s.len / 14.0 - 1.0, 0.0); break; } }
    if (s.follow < 0.5) { s.p += way * (go[0] - go[1]) * 0.5; s.len = go[0] + go[1]; } else s.len = 2.0 * min(go[0], go[1]);
    if (s.len < 10.0) { s.alpha = 0.0; return; } vec2 fd = half_(textureLod(uFlow, s.p / BOARD, 0.0).xy); s.turn = want - atan(fd.y, fd.x); q = s.p / BOARD; m = textureLod(uModel, q, 1.0);
    /* he ruled his architecture and kept one ground out of the next: a stroke that would carry one tone into another is not laid */
    way *= s.len * 0.5 / BOARD; side = vec2(-way.y, way.x) * (s.wid / s.len) * 0.8; float a0 = textureLod(uModel, q + way + side, 1.0).x, a1 = textureLod(uModel, q - way - side, 1.0).x, a2 = textureLod(uModel, q + way * 0.5 - side, 1.0).x, a3 = textureLod(uModel, q - way * 0.5 + side, 1.0).x; vec4 r = abs(vec4(a0, a1, a2, a3) - m.x);
    s.alpha *= 1.0 - smoothstep(0.035 * tol, 0.075 * tol, max(max(r.x, r.y), max(r.z, r.w)));
    float calm = f.mat == 0 ? 0.35 : 1.0, j = (r1.z - 0.5) * (f.mat == 1 ? 0.050 : 0.075) * calm; s.alpha *= mix(0.6, 1.0, calm); vec2 w = vec2(0.006, 0.012) * (r0.z - 0.5); s.lab = m.xyz + vec3(j + 0.026, w); s.lab2 = m.xyz + vec3(j - 0.038, w + vec2(0.002, 0.004)); return; }
  if (!solid) { s.alpha = 0.0; return; }
  vec3 dye = texelFetch(uSharp, ivec2(clamp(f.p, vec2(0.0), BOARD - 1.0)), 0).rgb;
  int vol = int(floor(g.a) - 1.0) % 64, grain = int(g.b * 1024.0 + 0.5) & 3; bool rides = fract(g.a) > 0.25, head = vol == 62 && f.mat != 14, crown = false; float tiny = 1.0; if (head) { int k = int(floor((floor(g.a) - 1.0) / 64.0)) & 15; crown = abs(texelFetch(uHeads, ivec2(clamp(f.p, vec2(0.0), BOARD - 1.0)), 0).w) > 1.5; if (uDyes[k].a > 0.5) tiny = clamp(uSkins[k].a / 30.0, 0.20, 1.0); if (!rides) if (uDyes[k].a > 0.5) { dye = crown ? uDyes[k].rgb : uSkins[k].rgb; f.mat = !crown ? 11 : uDyes[k].a > 1.5 ? 12 : 7; } }
  s.len *= tiny; s.wid *= mix(1.0, tiny, 0.7);
  float large = head && f.mat == 11 && !rides && tiny > 0.7 ? smoothstep(0.75, 1.0, tiny) : 0.0; /* a face as big as a page: hatched with the pointed brush, line beside line */
  bool hair = f.mat == 7 && (head || grain == 1) && !rides, leaf = f.mat == 7 && !hair, coat = f.mat == 13 && uFur[int(floor((floor(g.a) - 1.0) / 64.0)) & 15] > 0.5, soft_ = !hair && !coat;
  s.clip = 1.0; s.len *= small * (0.75 + 0.5 * r0.z); s.wid *= mix(1.0, 0.75, touch) * (0.8 + 0.4 * r0.w); s.turn = (r1.y - 0.5) * 0.20;
  if (uPass == 1) { s.brush = pick(vec2(3.0, 2.0), r1.x); s.alpha = 0.66; s.height = 0.12; float j = (r1.z - 0.5) * 0.034; if (hair) { s.len *= 1.5; s.wid *= 0.42; j *= 4.0; } else if (f.mat == 2) { s.wid *= 1.7; s.alpha = 0.40; } else if (leaf) { s.len *= 0.5; s.wid *= 0.6; s.alpha = 0.35; }
    /* wet paint is pulled along with the brush: where two planes meet they interlock like fingers */
    vec2 pull = clamp(f.p + rot(f.dir, s.turn) * s.len * (hair ? 1.1 : 0.40) * (fract(r1.w * 7.31) - 0.5), vec2(0.0), BOARD - 1.0); m = textureLod(uModel, !leaf && (!head || crown == (abs(texelFetch(uHeads, ivec2(pull), 0).w) > 1.5)) && floor(texelFetch(uGuide, ivec2(pull), 0).a) == floor(g.a) && abs(idAt(pull).g - id.g) < 0.002 ? pull / BOARD : q, 0.4); if (soft_) { vec2 way = rot(f.dir, s.turn) * s.len * 0.5 / BOARD; s.alpha *= 1.0 - 0.70 * smoothstep(0.06, 0.20, abs(textureLod(uModel, q + way, 1.0).x - textureLod(uModel, q - way, 1.0).x)); } s.lab = m.xyz + vec3(j + 0.010, 0.0, 0.0); s.lab2 = m.xyz + vec3(j - 0.014, 0.001, 0.0); return; }
  if (leaf || f.mat == 9 || f.mat == 2 || (f.mat == 8 && (grain == 3 || rides)) || (rides ? touch > 0.85 || f.mat == 10 || f.mat == 13 : grain == 3 && uPass != 2)) { s.alpha = 0.0; return; }
  /* regular spacing is what reads as hatching: slide every stroke onto a rail; a second set crosses it in the deepest shade */
  vec2 go = large > 0.0 ? half_(mix(dbl(f.dir), dbl(vec2(0.64, -0.77)), 0.62 * large)) : f.dir; float a = atan(go.y, go.x) + (uPass == 4 ? 0.62 : 0.0), step_ = hair ? 0.16 : 0.35, b = floor(a / step_ + 0.5) * step_; vec2 T = vec2(cos(b), sin(b)), N = vec2(-T.y, T.x); float gap = (uPass == 3 ? 5.6 : 4.7) * mix(1.0, tiny, 0.6) * mix(1.12, 0.72, touch) * (hair ? 0.7 : f.mat == 11 ? 0.80 : 1.0) * (soft_ ? 0.60 : 1.0) * mix(1.0, 2.0, large), v = dot(s.p, N);
  s.p += N * (floor(v / gap + 0.5) * gap - v + 0.7 * (r0.x - 0.5)); s.turn = b - atan(f.dir.y, f.dir.x) + (r1.w < 0.3 ? PI : 0.0); q = clamp(s.p, vec2(0.0), BOARD - 1.0) / BOARD; m = textureLod(uModel, q, 0.6); bool cloth = f.mat != 11 && !hair; s.brush = pick(cloth || large > 0.5 ? vec2(3.0, 2.0) : vec2(5.0, 2.0), r1.x); s.height = 0.0; s.wid *= (0.85 + 0.35 * (1.0 - touch)) * (cloth ? 1.25 : 1.0) * (soft_ ? 0.72 : 1.0); if (cloth) s.len *= soft_ ? 1.0 : 1.5; s.wid *= mix(1.0, 3.4, large); s.len *= mix(1.0, 1.35, large);
  /* the paint of the next plane, dragged over this one */
  vec3 base = dayOf(toLab(dye)); int stuff = stuffOf(f.mat); float l = m.w, to = uPass == 3 ? (soft_ ? mix(0.16, 0.24, large) : 0.30) : (soft_ ? mix(-0.22, -0.30, large) : -0.44); float l2 = planes(clamp(l + to, -1.25, 0.34)), l1 = planes(l); vec3 d = hair ? nightOf(hairs(base, l2)) - nightOf(hairs(base, l1)) : nightOf(lit_(stuff, base, l2)) - nightOf(lit_(stuff, base, l1));
  /* up close his skin is a weave: cream and rose side by side in the light, green earth where it turns away */
  if (large > 0.0) { float odd = fract(r1.w * 5.7) - 0.5; d += large * (uPass == 3 ? odd * vec3(0.045, -0.026, 0.006) : vec3(0.0, -0.008, 0.003)); }
  float shade = smoothstep(-0.04, 0.42, -l), dens = uPass == 2 ? step(r1.z, 0.18 + 1.1 * shade + 0.35 * large) * smoothstep(-0.06 - 0.10 * large, 0.12 - 0.06 * large, -l) : uPass == 4 ? step(r1.z, 0.85) * smoothstep(0.42, 0.75, -l) : step(r1.z, 0.75) * smoothstep(mix(-0.10, -0.95, large), mix(0.10, -0.30, large), l) * (1.0 - (1.0 - large) * smoothstep(0.22, 0.33, l)); float full = uPass == 2 ? 0.62 : uPass == 4 ? 0.42 : 0.62; s.follow = hair ? 0.8 : mix(0.22, 0.12, large); if (f.mat == 11) { full *= head ? mix(0.45, 0.80, large) : 0.60; s.wid *= 0.72; } else if (f.mat == 8 && grain == 1) { full *= uPass == 4 ? 0.0 : 0.85; s.len *= 1.3; }
  if (soft_) { vec2 way = T * s.len * 0.5 / BOARD; full *= 1.0 - 0.80 * smoothstep(0.05, 0.17, abs(textureLod(uModel, q + way, 1.0).x - textureLod(uModel, q - way, 1.0).x)); }
  if (soft_ && f.mat == 13) { full *= 0.40; s.len *= 0.6; }
  s.alpha = full * dens; s.lab = s.lab2 = m.xyz + d;
}`

/* r long cracks, g the fine net, b tone (0.5 nothing), a height (0.5 level); needs nothing from the drawing, so it is made once */
const WALL_FS = `${HEAD}${NOISE}
in vec2 uv; in vec2 p; uniform sampler2D uCracks; out vec4 o;
/* distance to the border between two cells, and a number for the cell */
vec2 net(vec2 q, uint s){
  ivec2 b = ivec2(floor(q)); vec2 f = fract(q), near = vec2(0.0); float d = 9.0, id = 0.0; ivec2 best = ivec2(0);
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { ivec2 k = ivec2(x, y); vec2 r = vec2(k) + vec2(hash2(b + k, s), hash2(b + k, s + 1u)) - f; float e = dot(r, r); if (e < d) { d = e; near = r; best = k; id = hash2(b + k, s + 2u); } }
  d = 9.0; for (int y = -2; y <= 2; y++) for (int x = -2; x <= 2; x++) { ivec2 k = best + ivec2(x, y); vec2 r = vec2(k) + vec2(hash2(b + k, s), hash2(b + k, s + 1u)) - f; if (dot(near - r, near - r) > 1e-5) d = min(d, dot(0.5 * (near + r), normalize(r - near))); }
  return vec2(d, id);
}
void main(){
  float crack = texture(uCracks, uv).a; vec2 w = p + 5.0 * (vec2(vnoise(p / 9.0, 91u), vnoise(p / 9.0, 92u)) - 0.5);
  /* the net comes and goes, and is finer where it is strongest */
  float here = 0.25 + 0.75 * smoothstep(0.42, 0.62, fbm(p / 150.0 + 3.0, 3)), a = net(w / 25.0, 93u).x * 25.0, b = net(w / 12.0 + 7.0, 94u).x * 12.0, gaps = smoothstep(0.30, 0.62, vnoise(p / 17.0, 95u));
  float fine_ = (1.0 - smoothstep(0.05, 0.60, a)) * gaps * here + 0.7 * (1.0 - smoothstep(0.05, 0.50, b)) * smoothstep(0.35, 0.65, vnoise(p / 13.0, 103u)) * smoothstep(0.60, 0.76, fbm(p / 120.0 + 11.0, 3));
  /* the edge of a day's plaster: one patch was laid a day later and never quite met the first */
  float sx = 612.0 + 26.0 * sin(p.y / 118.0) + 34.0 * (fbm(vec2(p.y / 90.0, 4.0), 3) - 0.5) + 3.0 * (vnoise(vec2(p.y / 6.0, 1.0), 96u) - 0.5), e = p.x - sx, seam = exp(-e * e / 9.0) - 0.8 * exp(-(e - 5.0) * (e - 5.0) / 14.0), later = smoothstep(-1.5, 1.5, e);
  float grain = fbm(p / 2.1, 2) - 0.5, lumps = fbm(p / 46.0, 4) - 0.5, patches = fbm(p / 135.0 + 20.0, 3) - 0.5, pit = 0.0;
  { ivec2 k = ivec2(floor(p / 15.0)); vec2 c = (vec2(k) + 0.15 + 0.7 * vec2(hash2(k, 97u), hash2(k, 98u))) * 15.0; pit = 1.0 - smoothstep(0.35, 0.95, length(p - c) / (0.5 + 0.7 * hash2(k, 99u))); }
  float salt = smoothstep(0.62, 0.80, fbm(p / 90.0 + 31.0, 4)) * smoothstep(0.35, 0.7, vnoise(p / 230.0 + 9.0, 100u)), fill = 0.0;
  for (int i = 0; i < 2; i++) { vec2 c = vec2(hash2(ivec2(i, 1), 101u), hash2(ivec2(i, 2), 101u)) * vec2(700.0, 520.0) + vec2(150.0, 140.0), q = (w - c) / vec2(15.0, 21.0); fill = max(fill, 1.0 - smoothstep(0.85, 1.0, length(q) + 0.5 * (vnoise(p / 11.0, 102u) - 0.5))); }
  float tone = 0.10 * patches + 0.045 * grain + 0.035 * later - 0.018 + 0.05 * salt - 0.05 * pit - 0.05 * max(-lumps, 0.0) + 0.03 * fill, h = 0.30 * lumps + 0.05 * grain + 0.10 * seam + 0.05 * later - 0.12 * crack - 0.03 * fine_ - 0.06 * pit;
  o = vec4(crack, fine_, 0.5 + tone * 2.0, 0.5 + h);
}`

const FINISH = /* glsl */ `
uniform sampler2D uWall; uniform vec2 uLie;
void main(){
  vec2 at = 0.5 + (uv - 0.5) * uLie; vec4 w = texture(uWall, at); vec3 c = toLab(texture(uPaint, uv).rgb); float t = 1.0 / 1600.0;
  vec2 g = uLie * vec2(texture(uWall, at + vec2(t, 0.0)).a - texture(uWall, at - vec2(t, 0.0)).a, texture(uWall, at + vec2(0.0, t * 1.25)).a - texture(uWall, at - vec2(0.0, t * 1.25)).a) * 1.6 + relief(uv, 1.0) / max(uUnit, 0.4) * 0.5;
  float d = rake(g, 1.5, 1.0).x - 1.0; c.x += (w.b - 0.5) * 0.5 * (0.6 + 0.4 * fine(2.0));
  /* cracks are plaster in shadow, not black ink: the same hue, a little darker, with one lit lip */
  c.x -= w.r * 0.16 * mix(0.6, 1.0, fine(1.2)) + w.g * 0.085 * fine(0.9); c.yz += w.r * vec2(0.002, 0.004); c.x += clamp(d, -0.35, 0.35) * 0.16;
  float g1 = vnoise(p / 1.15, 121u) - 0.5, speck = smoothstep(0.86, 0.95, vnoise(p / 1.9 + 40.0, 122u)); c.x += (0.028 * g1 - 0.05 * speck) * fine(1.1);
  /* lime takes a little out of every colour */
  c.yz *= 0.97; c.x = mix(c.x, 0.90, 0.02);
  o = vec4(fromLab(c) + (hash2(ivec2(gl_FragCoord.xy), 3u) - 0.5) / 255.0, 1.0);
}`

const BLIT_FS = `${HEAD} in vec2 uv; uniform sampler2D uT; out vec4 o; void main(){ o = texture(uT, uv); }`

/** skin (and the size of the head) and hair by rank of the figure: the carved head, not the drawn outline, says where one ends and the other begins */
function crowns(busts: readonly Bust[]) {
  const uSkins = new Array<number>(64).fill(0), uDyes = new Array<number>(64).fill(0)
  for (const b of busts) if (b.skin && b.dye) { uSkins.splice(((b.rank ?? 0) % 15) * 4, 4, ...b.skin, b.e); uDyes.splice(((b.rank ?? 0) % 15) * 4, 4, ...b.dye, b.cover === 'cloth' ? 2 : 1) }
  return { uSkins, uDyes }
}

/** the things that throw a shadow on the ground, as the shader wants them */
function casts({ thrown = [], spills = [] }: Carved, scene: PaintContext['scene']) {
  const uFoot = new Array<number>(4 * MANY).fill(0), uSpan = new Array<number>(4 * MANY).fill(0)
  thrown.forEach((v, k) => { const i = k >> 3, j = k & 7; if (j < 4) uFoot[i * 4 + j] = v; else uSpan[i * 4 + j - 4] = v })
  const [x, y, z] = scene.key
  return { uSpill: [...spills, ...new Array<number>(16).fill(0)].slice(0, 16), uMany: thrown.length >> 3, uFoot, uSpan, uLean: (x > 0 ? -1 : 1) * Math.min(0.72, Math.max(0.42, Math.abs(x) / Math.max(0.35, Math.hypot(y, z) * 0.75))) }
}

/** the colours without their outlines, for what is seen through haze: averaged over a neighbourhood by its mipmaps */
const PLAIN_FS = `${HEAD}
in vec2 uv; uniform sampler2D uSharp, uIds; out vec4 o;
void main(){ ivec2 c = ivec2(uv * vec2(1000.0, 800.0) - 0.5), top = ivec2(999, 799); vec3 sum = vec3(0.0); float n = 0.0, me = texelFetch(uIds, clamp(c, ivec2(0), top), 0).g; for (int i = 0; i < 4; i++) { ivec2 q = clamp(c + ivec2(i & 1, i >> 1), ivec2(0), top); float w = abs(texelFetch(uIds, q, 0).g - me) < 0.002 ? 1.0 : 0.0; sum += w * texelFetch(uSharp, q, 0).rgb; n += w; } o = vec4(sum / max(n, 1.0), 1.0); }`

/** A firm brown contour: a hair's breadth in the light, three times that where the form turns away. Nothing for red chalk and for light, which are laid on with a broad brush. */
function outline(l: Line, key: [number, number, number], firm: number): Stroke | null {
  if (l.role === 'ink' || l.mat === Material.light) return null
  const edge = l.role === 'contour'
  return { pts: l.pts, press: edge ? swell(l, key) : l.press, width: l.width * (edge ? 1.25 : 0.85), color: mix(l.color, UMBER, edge ? 0.30 : 0.45), alpha: (l.alpha ?? 1) * (edge ? 0.88 : 0.76) * firm, firm: edge ? 2 : 1.2, stray: 0.4 }
}

export class Fresco implements Hand {
  private readonly modello: Target
  private readonly plain: Target
  /** all that is painted, but for the lines still being drawn */
  private sheet: Target | null = null
  /** and how it looks on the old wall */
  private readonly picture: Turn
  private stone: Target | null = null
  private set = ''
  private readonly g: Gfx

  constructor(g: Gfx) {
    this.g = g
    this.modello = g.target(1000, 800, [{ format: 'rgba16f', mips: true }])
    this.plain = g.target(500, 400, [{ format: 'rgba8', mips: true }])
    this.picture = new Turn(g, { format: 'rgba8' })
  }

  quit() { this.picture.drop(); for (const t of [this.modello, this.plain, this.sheet, this.stone]) if (t) this.g.freeTarget(t) }

  private finish({ g, su, scene }: PaintContext, { hand: kit, kept }: Studio, from: Target, at: readonly Rect[] | null) {
    const { picture } = this, wall = this.plaster(kit, kept, kit.brushes('michelangelo:feet', FEET, 9))
    kit.flush()
    within(g, picture.to, at, () => kit.finish('michelangelo:fresco', FINISH, from, picture.to, su, { uWall: wall, uLie: [scene.seed & 1 ? 1 : -1, scene.seed & 2 ? 1 : -1] }))
  }

  *work(ctx: PaintContext, studio: Studio, patch: Rect | null): Generator<void> {
    const { g, fields, su, scene, comp, paint } = ctx, { gl } = g, { body, hand: kit } = studio, c = comp as Carved, made = c.made ?? c, feet = kit.brushes('michelangelo:feet', FEET, 9)
    if (this.sheet && (this.sheet.w !== paint.w || this.sheet.h !== paint.h)) { g.freeTarget(this.sheet); this.sheet = null }
    const at = patch && [patch], sheet = (this.sheet ??= g.target(paint.w, paint.h, ['rgba8', 'rg16f'])), [throne, border] = walls(scene), arch = this.arch(ctx, throne, border), dyes = crowns(c.busts ?? []), glow = scene.lights.find((l) => l.kind === 'sun' || l.kind === 'moon')
    within(g, this.plain, at, () => g.quad(g.pass('mf:plain', PLAIN_FS), this.plain, { uSharp: fields.sharp, uIds: fields.ids }))
    g.mips(this.plain.tex[0]!)
    within(g, this.modello, at, () => g.quad(g.pass('mf:model', MODEL_FS), this.modello, { ...su, uHorizon: scene.horizon, ...casts(c, scene), uIds: fields.ids, uGuide: fields.guide, uSharp: fields.sharp, uBody: body.shape, uShape: body.shape, uAlbedo: this.plain.tex[0]!, uHeads: studio.heads.tex[0]!, uArch: arch, uWalls: [throne, border], uFloor: Math.min(2000, c.floor ?? 2000), uStorm: scene.objects.some((o) => o.kind === 'rain' || o.kind === 'lightning') ? 1 : 0, uCrest: c.crest ?? FLAT_CREST, uGlow: glow ? [glow.x, glow.y, Math.max(14, glow.r), glow.kind === 'sun' ? 1 : 2] : [0, 0, 1, 0], ...dyes }))
    g.mips(this.model)
    const coat = { uModel: this.model, uGuide: fields.guide, uIds: fields.ids, uUnit: 1000 / paint.w }
    within(g, sheet, at, () => g.quad(g.pass('mf:under', UNDER_FS), sheet, coat))
    const strokes = kit.strokeProgram('michelangelo:fresco', STROKES), more = { uModel: this.model, uSharp: fields.sharp, uHeads: studio.heads.tex[0]!, uWalls: [throne, border], uFur: Array.from({ length: 16 }, (_, i) => c.fur?.[i] ?? 0), ...dyes }
    /** as many layers as there are, or only where something is new */
    const lay = (...layers: [cols: number, rows: number, long: number, wide: number, pass: number, segments: number][]) => { for (const [cols, rows, long, wide, pass, segments] of layers) kit.strokes(strokes, sheet, { cols, rows, size: [long, wide], pass, segments, brushes: feet }, su, more); inside(g, sheet, patch, () => kit.flush()) }
    lay([74, 60, 58, 9, 0, 4])
    if (throne + border > 0) within(g, sheet, at, () => g.quad(g.pass('mf:stone', STONE_FS), sheet, { uModel: this.model, uArch: arch, uWalls: [throne, border], uIds: fields.ids, uGuide: fields.guide, uSharp: fields.sharp }))
    lay([122, 98, 24, 4.4, 1, 5], [128, 102, 25, 2.3, 2, 5], [104, 84, 22, 2.1, 4, 4], [104, 84, 22, 2.3, 3, 5])
    yield
    inside(g, sheet, patch, () => {
      g.bind(sheet)
      gl.enable(gl.BLEND)
      gl.blendEquation(gl.FUNC_ADD)
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA)
      g.pass('mf:edge', EDGE_FS).use({ uFlip: 0, ...coat })
      gl.bindVertexArray(g.blank)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
      gl.disable(gl.BLEND)
      knife(g, sheet, made, this.model, fields.ids)
    })
    // outlines are drawn with the pointed brush, loose lines and light with the broad ones; what came later lies on top
    let fine: Stroke[] = [], broad = false
    const put = () => { if (broad) { kit.drawPaths(sheet); kit.flush(); kit.beginPaths(feet); broad = false } sable(g, sheet, fine); fine = [] }
    inside(g, sheet, patch, () => {
      kit.beginPaths(feet)
      comp.lines.forEach((l, i) => {
        if (patch && !meets(l, patch)) return
        const s = outline(l, scene.key, BUILT.has(scene.objects[l.object ?? -1]?.kind ?? '') ? 0.62 : 1)
        if (s ? broad : fine.length) put()
        if (s) fine.push(s); else { this.line(kit, l, i, 1); broad = true }
      })
      put()
    })
    if (!patch) this.picture.next(paint.w, paint.h, studio.atOnce)
    this.finish(ctx, studio, sheet, at)
  }

  paint(ctx: PaintContext, studio: Studio) {
    const { g, comp, out, paint } = ctx, { hand: kit, patch, redo } = studio, { picture } = this
    if (patch) all(this.work(ctx, studio, patch))
    if (redo.length) {
      blend(g, this.sheet!.tex, paint, 1, redo, 14)
      kit.beginPaths(kit.brushes('michelangelo:feet', FEET, 9))
      ;(comp as Carved).late?.forEach((l, i) => this.line(kit, l, comp.lines.length + i, ctx.morph))
      kit.drawPaths(paint)
      this.finish(ctx, studio, paint, redo)
    }
    picture.step(studio.k)
    picture.jump(studio.trail)
    g.quad(g.pass('mf:blit', BLIT_FS), out, { uT: picture.tex[0]! })
  }

  private get model(): Tex { return this.modello.tex[0]! }

  private line(kit: Studio['hand'], l: Line, i: number, morph: number) {
    if (l.role === 'ink') { kit.path(l, { width: l.width, color: l.color, brush: [8, 1], alpha: l.alpha ?? 1, height: 0, gloss: 0, piece: 120, overlap: 0.1, taper: 0.25, wobble: 0.5, vary: 0.12, seed: i + 1 }, morph); return }
    kit.path(l, { width: l.width, color: l.color, brush: [3, 2], alpha: l.alpha ?? 1, height: 0, gloss: 0, piece: 60, overlap: 0.3, taper: 0.5, wobble: 0.3, vary: 0.3, seed: i + 1 }, morph)
  }

  /** Throne or border at the size of the picture; made again only when the light, the hour or the size changes. */
  private arch({ g, su, paint }: PaintContext, throne: number, border: number): Tex {
    const set = `${paint.w}x${paint.h}/${throne}/${border}/${su.uNight}/${[...su.uKey]}`
    if (!this.stone || this.stone.w !== paint.w || this.stone.h !== paint.h) { if (this.stone) g.freeTarget(this.stone); this.stone = g.target(paint.w, paint.h, ['rgba8']) }
    if (set !== this.set) { g.quad(g.pass('mf:arch', ARCH_FS), this.stone, { ...su, uWalls: [throne, border], uUnit: 1000 / paint.w }); this.set = set }
    return this.stone.tex[0]!
  }

  /** The bare wall, made once: long cracks are drawn as lines, the rest is computed. */
  private plaster(kit: Studio['hand'], kept: Studio['kept'], feet: Tex): Tex {
    if (kept.wall) return kept.wall.tex[0]!
    const { g } = this, W = 1600, H = 1280, cracks = g.target(W, H, ['rgba8', 'rg16f']), rnd = rng(1508)
    g.bind(cracks)
    g.clear(0, [0, 0, 0, 0])
    g.clear(1, [0, 0, 0, 0])
    kit.beginPaths(feet)
    const run = (x: number, y: number, lean: number, width: number, n: number, seed: number) => {
      const pts = [x, y], press: number[] = [0.4]
      let a = Math.PI / 2 + lean, w = 0.7
      for (let i = 0; i < n; i++) {
        a += (rnd() - 0.5) * 1.25 + (Math.PI / 2 + lean - a) * 0.35
        const step = 8 + rnd() * 9
        x += Math.cos(a) * step
        y += Math.sin(a) * step
        w += (rnd() - 0.5) * 0.5 + (0.75 - w) * 0.3
        pts.push(x, y)
        press.push(Math.max(0.25, Math.min(1.5, w)) * Math.min(1, (n - i) / 6))
        if (width > 1.2 && rnd() < 0.09) run(x, y, lean + (rnd() < 0.5 ? -1 : 1) * (0.5 + rnd() * 0.7), width * 0.55, 5 + Math.floor(rnd() * 16), seed + i * 17 + 3)
      }
      kit.path({ pts: Float32Array.from(pts), press: Float32Array.from(press), width, color: [1, 1, 1], role: 'detail' }, { width, color: [1, 1, 1], brush: [7, 1], alpha: 1, height: 0, seed })
    }
    for (const [x, y, lean, width, n] of [[212, -10, 0.16, 2.0, 62], [716, 330, 0.13, 1.5, 44], [884, -10, 0.07, 2.2, 70]] as const) run(x, y, lean, width, n, Math.round(x))
    kit.drawPaths(cracks)
    kit.flush()
    const wall = (kept.wall = g.target(W, H, [{ format: 'rgba8', mips: true }]))
    g.quad(g.pass('mf:wall', WALL_FS), wall, { uCracks: cracks.tex[0]! })
    g.mips(wall.tex[0]!)
    g.freeTarget(cracks)
    return wall.tex[0]!
  }
}

/* The modello itself is the first coat. It knows outlines only to the unit, so near one the picture asks which of the two bodies weighs more here in a cubic spline over sixteen spots, and takes its colour from that one alone: outlines come out as smooth curves at any size. */
const COAT = /* glsl */ `
in vec2 uv; in vec2 p; uniform sampler2D uModel, uGuide, uIds; uniform float uUnit; layout(location=0) out vec4 oC; layout(location=1) out vec4 oH;
vec3 coat(vec2 q){
  vec2 s = vec2(1000.0, 800.0), x = q * s, b = floor(x), f = x - b, w0 = 0.5 * (1.0 - f) * (1.0 - f), w2 = 0.5 * f * f, w1 = 1.0 - w0 - w2, g0 = w0 + w1 * 0.5, g1 = w1 * 0.5 + w2, a0 = (b + 0.5 - w0 / max(g0, 1e-4)) / s, a1 = (b + 0.5 + w2 / max(g1, 1e-4)) / s;
  return g0.y * (g0.x * textureLod(uModel, a0, 0.0).rgb + g1.x * textureLod(uModel, vec2(a1.x, a0.y), 0.0).rgb) + g1.y * (g0.x * textureLod(uModel, vec2(a0.x, a1.y), 0.0).rgb + g1.x * textureLod(uModel, a1, 0.0).rgb);
}
/* a number for the region a spot lies in: bodies by volume and what rides on them, ground by layer */
float region(ivec2 c){ c = clamp(c, ivec2(0), ivec2(999, 799)); return texelFetch(uGuide, c, 0).a * 8.0 + texelFetch(uIds, c, 0).g; }
vec4 cubic(float f){ float g = 1.0 - f; return vec4(g * g * g, 3.0 * f * f * f - 6.0 * f * f + 4.0, 3.0 * g * g * g - 6.0 * g * g + 4.0, f * f * f) / 6.0; }
vec3 crisp(ivec2 k, vec2 f){
  vec4 wx = cubic(f.x), wy = cubic(f.y); float id[16], w[16]; float A = region(k + ivec2(step(0.5, f))), B = A, most = 0.0, wA = 0.0, wB = 0.0; vec3 cA = vec3(0.0), cB = vec3(0.0);
  for (int i = 0; i < 16; i++) { ivec2 o = ivec2(i & 3, i >> 2); id[i] = region(k + o - 1); w[i] = wx[o.x] * wy[o.y]; if (id[i] == A) wA += w[i]; else if (w[i] > most) { most = w[i]; B = id[i]; } }
  for (int i = 0; i < 16; i++) { if (id[i] != A && id[i] != B) continue; vec3 c = texelFetch(uModel, clamp(k + ivec2(i & 3, i >> 2) - 1, ivec2(0), ivec2(999, 799)), 0).rgb; if (id[i] == A) cA += w[i] * c; else { cB += w[i] * c; wB += w[i]; } }
  if (wB < 1e-4) return cA / wA; float e = clamp(0.32 * uUnit, 0.05, 0.40); return mix(cB / wB, cA / wA, smoothstep(0.5 - e, 0.5 + e, wA / (wA + wB)));
}
/* how much of a border there is within r */
float border(ivec2 k, int r){ float a = region(k); return max(max(float(region(k + ivec2(r, 0)) != a), float(region(k - ivec2(r, 0)) != a)), max(float(region(k + ivec2(0, r)) != a), float(region(k - ivec2(0, r)) != a))); }
`
const UNDER_FS = `${HEAD}${COLOR}${DIR}${COAT}
/* the soft look takes in nine spots; let one of them, be it in a corner, belong to something else, and it would leave a dot of that colour here */
void main(){ oH = vec4(0.0); ivec2 c = ivec2(p); float a = region(c); bool same = true; for (int i = 0; i < 9 && same; i++) same = region(c + ivec2(i % 3, i / 3) - 1) == a; vec2 x = p - 0.5, b = floor(x); oC = vec4(fromLab(same ? coat(uv) : crisp(ivec2(b), x - b)), 1.0); }`
/* strokes end where they end; a body has one edge. Only solid things, and only a finger's breadth of it */
const EDGE_FS = `${HEAD}${COLOR}${DIR}${COAT}
void main(){
  ivec2 c = ivec2(p); float near = border(c, 1), wide = max(near, 0.55 * border(c, 2)); if (wide < 0.1) discard; float a = texelFetch(uGuide, clamp(c, ivec2(0), ivec2(999, 799)), 0).a; if (a < 0.5 && texelFetch(uGuide, clamp(c + ivec2(2, 0), ivec2(0), ivec2(999, 799)), 0).a < 0.5 && texelFetch(uGuide, clamp(c - ivec2(2, 0), ivec2(0), ivec2(999, 799)), 0).a < 0.5 && texelFetch(uGuide, clamp(c + ivec2(0, 2), ivec2(0), ivec2(999, 799)), 0).a < 0.5 && texelFetch(uGuide, clamp(c - ivec2(0, 2), ivec2(0), ivec2(999, 799)), 0).a < 0.5) discard;
  vec2 x = p - 0.5, b = floor(x); oH = vec4(0.0); oC = vec4(fromLab(crisp(ivec2(b), x - b)), wide);
}`
/* the architecture is painted last of the ground, with a ruler; only the shadows that fall on it come from the modello */
const STONE_FS = `${HEAD}${COLOR}${DIR}${SOFT}${CELL}
in vec2 uv; in vec2 p; uniform sampler2D uModel, uArch; uniform vec2 uWalls; layout(location=0) out vec4 oC; layout(location=1) out vec4 oH;
void main(){
  vec4 a = texture(uArch, uv); if (a.a < 0.01) discard; Cell me = cellAt(ivec2(p)); vec2 e = min(p, BOARD - p); if (me.vol > 0.5 || (me.mat != 0 && (uWalls.x > 0.0 || min(e.x, e.y) >= 41.0))) discard;
  vec3 c = toLab(a.rgb); float l = clamp(soft(uModel, uv).w, -1.0, 0.0); if (l < 0.0) { /* in the shade of somebody its carving goes dim, it does not go black */ float all_ = toLab(textureLod(uArch, uv, 4.0 + log2(float(textureSize(uArch, 0).x) / 1000.0)).rgb).x; c.x = mix(c.x, 0.61 * all_ + 0.33 * (c.x - all_), -l); } c.yz += l * vec2(-0.004, -0.008); oC = vec4(fromLab(c), a.a); oH = vec4(0.0);
}`
