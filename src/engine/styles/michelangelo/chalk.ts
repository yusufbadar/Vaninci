/**
 * Red chalk. `tone` says how dark each spot should be; the hatching is then computed for the pixel at hand: evenly
 * spaced rails that bend as the form swells, each line giving up at its own tone, a second set between the first and a
 * crossing one in the deepest shade. Contours and hair are real strokes. Everything is gathered as amounts of chalk,
 * and only the last pass rubs it over the tooth of the paper.
 */
import type { PaintContext } from '../../style.ts'
import type { Line, RGB, Scene } from '../../types.ts'
import type { Gfx, Target, Tex } from '../../gl.ts'
import { COLOR, DIR, HEAD, NOISE } from '../../glsl/common.ts'
import { SCENE_GLSL } from '../../fields.ts'
import { CELL, LEAVES, SHADOW } from './body.ts'
import { BUILT, type Carved, margin, studies, type Study, subject, swell } from './stage.ts'
import { roomFor, wordsFor, write } from './note.ts'
import type { Hand, Studio } from './studio.ts'
import { Turn, all, blend, inside, within, type Rect } from './turn.ts'

/* out: how dark (0 bare paper .. 1), how far the rails are bent here (units), how strong the light is, depth of its own colour */
const TONE_FS = `${HEAD}${NOISE}${COLOR}${DIR}${SCENE_GLSL}${CELL}${LEAVES}${SHADOW}
in vec2 uv; in vec2 p; uniform sampler2D uBody, uShape, uFolds, uHeads; uniform float uAir; out vec4 o;
void main(){
  ivec2 at = ivec2(p); Cell me = cellAt(at); float cut = isHead(me) ? abs(texelFetch(uHeads, at, 0).w) : 0.0; bool crown = cut > 1.5; if (crown) cut -= 2.0; vec4 s = texelFetch(uBody, at, 0), g = texelFetch(uGuide, at, 0); vec3 key = normalize(uKey * vec3(1.15, 1.15, 0.80)); bool solid = me.vol > 0.5;
  float d = clamp((0.805 - toLab(texelFetch(uSharp, at, 0).rgb).x) / 0.31, 0.0, 1.0), open = openTo(uShape, p, key, s, solid), t, bend = 0.0, hi = 0.0;
  if (solid) {
    vec3 n = normalize(vec3(-s.xy * 0.95, 1.0)); float l = dot(n, key) - key.z, shade = 1.0 - clamp((l + 0.86) / 1.20, 0.0, 1.0);
    t = 0.94 * shade + d * (0.12 + 0.38 * shade) + 0.36 * (1.0 - open) * (1.0 - shade); if (me.mat == 2) t *= 0.55; if (me.mat == 3) t = d;
    /* walls and roofs: every plane has a tone of its own, and he keeps them apart */
    if (me.grain == 3 && !me.rides) t = 0.09 + 0.88 * d + 0.50 * shade * d + 0.40 * (1.0 - open);
    /* light thrown back: the band between the last hatch and the outline */
    t *= 1.0 - 0.42 * (1.0 - smoothstep(0.05, 0.20, s.z)) * (1.0 - smoothstep(-0.85, -0.30, l));
    if (me.rides && me.ride < -0.1) t = max(t, 0.55 * -me.ride + 0.55 * d); else if (me.rides) t = max(t, 0.75 * d * d);
    if (me.mat == 7 && me.grain == 1) t = t * 0.45 + 0.42 * (1.0 - smoothstep(0.18, 0.70, texture(uFolds, uv).g));
    /* a carved head is darkest where the drill went in; hair is a tone darker than skin all over */
    if (cut > 0.0 && !me.rides) t = crown ? 0.10 + 0.62 * t + 0.80 * (1.0 - smoothstep(0.22, 0.92, cut)) : t + 0.45 * (1.0 - smoothstep(0.25, 0.90, cut));
    /* half of a body of his is middle tone: the curve stays straight */
    t = mix(t, smoothstep(0.0, 0.88, t) * 1.08, cut > 0.0 && !crown ? 0.0 : 0.15);
    bend = me.grain == 3 || (me.fold > 7.0 && me.grain != 2) ? 0.0 : (cut > 0.0 ? 11.0 : 24.0) * textureLod(uShape, uv, 3.8).z; hi = smoothstep(0.285, 0.345, l) * open * smoothstep(0.25, 0.60, s.w);
  } else {
    float shadow = 1.0 - open; t = me.mat <= 1 ? d * 0.95 * uNight : max(d - 0.10, 0.0) * 0.85; if (me.mat == 4) { float y = clamp((p.y - uHorizon) / max(800.0 - uHorizon, 80.0), 0.0, 1.0), trough = fbm(vec2(p.x / (60.0 + 190.0 * y), p.y / (7.0 + 26.0 * y)) + uSeed, 3); t = (0.35 + 0.65 * d) * (0.16 + 0.62 * smoothstep(0.40, 0.66, trough)) * (1.0 - 0.35 * y) + 0.25 * d * uNight; }
    if (me.rides) t = max(t, d * 0.7 - 0.25 * me.ride); t += shadow * (me.mat <= 1 ? 0.0 : 0.80);
    /* the sheet round the bodies is worked too: hatched behind their lit side, so that it stands out (the Labours), */
    vec2 dir = normalize(key.xy); float day = 1.0 - uNight, lee = textureLod(uShape, clamp((p - dir * 30.0) / BOARD, 0.0, 1.0), 4.6).w, patch_ = fbm(rot(p, 0.5) / vec2(190.0, 90.0) + uSeed, 3);
    if (me.mat <= 1) {
      float t1 = 0.46 * smoothstep(0.03, 0.42, lee) * smoothstep(0.30, 0.62, patch_), t2 = uAir * 0.25 * smoothstep(0.40, 0.84, fbm(rot(p, 0.35) / vec2(330.0, 210.0) + uSeed + 5.0, 3)) * (1.0 - 0.75 * smoothstep(uHorizon - 260.0, uHorizon, p.y));
      for (int i = 0; i < uLightCount && i < 8; i++) if (uLights[i].w < 0.5) { float q = length(p - uLights[i].xy) / max(uLights[i].z, 8.0); t2 *= smoothstep(1.6, 3.4, q); t1 *= smoothstep(1.6, 2.6, q); }
      t = max(t, day * max(t1, t2)); }
    /* and scrubbed level under their feet, darkest where they stand (the Archers) */
    if (me.mat == 5 || me.mat == 6) { float low = clamp((p.y - uHorizon) / max(800.0 - uHorizon, 80.0), 0.0, 1.0), wave = fbm(vec2(p.x / 230.0, p.y / 34.0) + uSeed, 3), foot = smoothstep(0.02, 0.40, textureLod(uShape, clamp((p + vec2(0.0, -26.0)) / BOARD, 0.0, 1.0), 4.6).w); t += (0.52 * smoothstep(0.36, 0.66, wave) * (1.0 - 0.75 * low) + 0.36 * foot) * (0.6 + 0.4 * day); }
  }
  o = vec4(clamp(t, 0.0, 1.0), min(bend, 60.0), hi, d);
}`

const FEET = /* glsl */ `
vec4 brush(vec2 uv, int layer){
  float u = uv.x, v = uv.y * 2.0 - 1.0; uint s = uint(layer) * 29u + 11u; float a;
  if (layer < 3) { /* a line of chalk: the stick turns in the fingers, the edges crumble */
    float w = 0.72 + 0.24 * (n1(u * 6.0, s) - 0.5), y = v + 0.22 * (n1(u * 4.0, s + 1u) - 0.5); a = (1.0 - smoothstep(w - 0.45, w + 0.10, abs(y))) * (0.72 + 0.42 * vnoise(vec2(u * 11.0, uv.y * 2.5), s + 2u)); }
  else { /* pen and brown ink: even, a little darker at the edges where it dried */
    float w = 0.62 + 0.14 * (n1(u * 5.0, s) - 0.5); a = (1.0 - smoothstep(w - 0.12, w, abs(v))) * (0.80 + 0.2 * smoothstep(0.2, 0.6, abs(v))); }
  return vec4(clamp(a, 0.0, 1.0), 0.0, 0.5, 1.0);
}`

/* locks of hair and leaves: long strokes along the growth. Colours here are amounts: a stroke pulls its own channel to 0 and the others to 1. */
const LOCKS = /* glsl */ `
uniform sampler2D uTone, uHeads;
void style(inout Stroke s, Field f, vec4 r0, vec4 r1){
  ivec2 c = ivec2(clamp(f.p, vec2(0.0), BOARD - 1.0)); vec4 g = texelFetch(uGuide, c, 0); int grain = int(g.b * 1024.0 + 0.5) & 3; if (g.a < 0.5) { s.alpha = 0.0; return; }
  if (uPass == 1) { /* curls */
    if (int(floor(g.a) - 1.0) % 64 != 62 || fract(g.a) > 0.25 || abs(texelFetch(uHeads, c, 0).w) < 1.5) { s.alpha = 0.0; return; }
    float dark = textureLod(uTone, f.p / BOARD, 0.6).x; s.follow = 1.0; s.clip = 1.0; s.len *= 0.55 + 0.9 * r0.z;
    /* a stroke that would leave the hair stops short */
    vec2 way = f.dir * s.len * 0.5; ivec2 a = ivec2(clamp(f.p + way, vec2(0.0), BOARD - 1.0)), b = ivec2(clamp(f.p - way, vec2(0.0), BOARD - 1.0)); if (abs(texelFetch(uHeads, a, 0).w) < 1.5 || abs(texelFetch(uHeads, b, 0).w) < 1.5) s.len *= 0.32; s.wid *= 0.55 + 0.75 * smoothstep(0.2, 0.9, dark) + 0.3 * r0.w; s.turn = (r1.y - 0.5) * 0.30; s.brush = pick(vec2(0.0, 3.0), r1.x); s.height = 0.0;
    s.alpha = smoothstep(0.16, 0.80, dark + 0.30 * (r1.z - 0.5)) * 0.92; s.lab = s.lab2 = toLab(vec3(0.0, 1.0, 1.0)); return; }
  if (f.mat != 7 || grain != 1) { s.alpha = 0.0; return; }
  vec4 t = textureLod(uTone, f.p / BOARD, 0.0); s.follow = 1.0; s.clip = 1.0; s.len *= 0.6 + 0.9 * r0.z; s.wid *= 0.7 + 0.7 * r0.w * r0.w; s.turn = (r1.y - 0.5) * 0.22; s.brush = pick(vec2(0.0, 3.0), r1.x); s.height = 0.0;
  s.alpha = smoothstep(0.10, 0.75, t.x + 0.35 * (r1.z - 0.5)) * 0.9; s.lab = s.lab2 = toLab(vec3(0.0, 1.0, 1.0));
}`

const RUB = /* glsl */ `
uniform sampler2D uTone, uGuide, uPaper, uTooth; uniform vec4 uStudies[2], uStudyBox[2]; uniform vec2 uStudyFade[2]; uniform float uMain;
/* the tone map without its texels: quadratic spline in four taps */
vec4 soft(sampler2D t, vec2 q){
  vec2 s = vec2(textureSize(t, 0)), x = q * s, b = floor(x), f = x - b, w0 = 0.5 * (1.0 - f) * (1.0 - f), w2 = 0.5 * f * f, w1 = 1.0 - w0 - w2, g0 = w0 + w1 * 0.5, g1 = w1 * 0.5 + w2, a0 = (b + 0.5 - w0 / max(g0, 1e-4)) / s, a1 = (b + 0.5 + w2 / max(g1, 1e-4)) / s;
  return g0.y * (g0.x * textureLod(t, a0, 0.0) + g1.x * textureLod(t, vec2(a1.x, a0.y), 0.0)) + g1.y * (g0.x * textureLod(t, vec2(a0.x, a1.y), 0.0) + g1.x * textureLod(t, a1, 0.0));
}
/* one set of parallel lines. q: place on the sheet, a: their angle, bend: how far they are off it here, t: tone wanted here */
float rails(vec2 q, float a, float bend, float gap, float shift, float t, float key, float long_){
  if (t < 0.04) return 0.0; /* no line starts so light */
  vec2 T = vec2(cos(a), sin(a)), N = vec2(-T.y, T.x); float v = dot(q, N) + bend, y = v / gap + shift, id = floor(y), along = dot(q, T);
  float r = hash2(ivec2(int(id), int(key)), 131u), seg = along / long_ + 9.0 * r, k = floor(seg), r2 = hash2(ivec2(int(id), int(k)), 132u), fade = fract(seg), slip = 0.56 * (hash2(ivec2(int(id), int(k)), 135u) - 0.5);
  float need = 0.09 + 0.20 * r2, here = smoothstep(need - 0.05, need + 0.12, t), hw = mix(0.72, 1.35, t) * (0.70 + 0.60 * r) * (0.70 + 0.55 * vnoise(vec2(along / 11.0, id), 133u)), force = mix(0.46, 0.82, smoothstep(0.1, 0.9, t)) * (0.50 + 0.80 * r2) * smoothstep(0.0, 0.12, fade) * (1.0 - smoothstep(0.55, 1.0, fade));
  float dist = abs(fract(y) - 0.5 - slip) * gap, soft_ = 0.75 + 0.35 * uUnit, line = 1.0 - smoothstep(hw - soft_, hw + soft_, dist), mean_ = min(2.0 * hw / gap, 1.0), see = 1.0 - smoothstep(0.30, 0.55, uUnit / gap);
  return clamp(here * force * mix(mean_, line, see), 0.0, 1.0);
}
/* everything hatched at place q of the sheet, showing place m of the drawing */
vec2 hatched(vec2 q, vec2 m, float size){
  vec4 t = soft(uTone, m / BOARD); if (t.x <= 0.0 && t.z <= 0.0) return vec2(0.0); vec4 g = texelFetch(uGuide, clamp(ivec2(m), ivec2(0), ivec2(999, 799)), 0);
  float rub = t.x > 0.0 ? 0.74 * pow(min(t.x, 1.0), 1.2) * (0.86 + 0.28 * vnoise(q / 9.0, 137u)) : 0.0, w = t.z > 0.0 && g.a >= 0.5 ? 0.44 * t.z * smoothstep(0.30, 0.65, vnoise(rot(q, 0.44) / vec2(16.0, 3.2), 138u)) : 0.0; if (t.x < 0.04) return vec2(rub, w);
  float a = dot(g.xy, g.xy) > 0.003 ? atan(g.y, g.x) : -0.44, key = floor(g.a), bend = t.y * size, gap = 4.6, long_ = 44.0, free = 1.0; if (cos(a) < 0.0) a += PI;
  /* on the bare sheet the hand swings freely: long strokes, farther apart; land is scrubbed level */
  if (g.a < 0.5) { int mat = int(texelFetch(uIds, clamp(ivec2(m), ivec2(0), ivec2(999, 799)), 0).r * 255.0 + 0.5); bool land = mat >= 4 && mat <= 6 || mat == 15; a = land ? 0.03 : -0.62; bend = land ? 9.0 * (vnoise(q / vec2(120.0, 60.0), 134u) - 0.5) + (mat == 4 ? 5.0 * sin(q.x / 21.0 + 5.0 * vnoise(q / vec2(90.0, 30.0), 158u)) : 0.0) : 0.0; if (!land) bend = 24.0 * (vnoise(q / vec2(260.0, 180.0), 159u) - 0.5); key = 0.0; gap = land ? 5.4 : 7.5; long_ = land ? 74.0 : 70.0; free = land ? 1.0 : mix(0.62, 0.98, uNight); }
  float slack = 5.0 * (vnoise(q / 47.0, 130u) - 0.5) + 1.4 * (vnoise(q / 13.0, 136u) - 0.5), A = rails(q, a, bend + slack, gap, 0.0, t.x, key, long_), B = rails(q, a + 0.13, bend + slack, gap * 1.15, 0.5, (t.x - 0.26) * 1.35, key + 7.0, long_), C = rails(q, a - 0.42, 0.7 * bend + slack, 5.0, 0.0, (t.x - 0.52) * 1.9, key + 13.0, 44.0);
  if (free < 0.99) A *= free * smoothstep(0.35, 0.65, vnoise(rot(q, 0.6) / vec2(60.0, 16.0), 160u)); return vec2(1.0 - (1.0 - 0.80 * A) * (1.0 - 0.72 * B) * (1.0 - 0.60 * C) * (1.0 - rub), w);
}
void main(){
  vec2 q = p; vec3 laid = 1.0 - texture(uPaint, uv).rgb; vec2 h = hatched(p, p, 1.0); float main_ = max(h.x, 0.0), white = h.y;
  for (int i = 0; i < 2; i++) { /* the same thing again, smaller and unfinished, in an empty corner */
    vec4 u = uStudies[i]; if (u.w <= 0.0) continue; vec2 m = (p - u.xy) / abs(u.z); vec4 b = uStudyBox[i]; if (u.z < 0.0) m.x = 2.0 * b.x + b.z - m.x; if (m.x < b.x || m.y < b.y || m.x > b.x + b.z || m.y > b.y + b.w) continue;
    vec4 g = texelFetch(uGuide, clamp(ivec2(m), ivec2(0), ivec2(999, 799)), 0); if (g.a < 0.5 || floor((g.a - 1.0) / 64.0) != uMain) continue;
    vec2 c = (m - b.xy) / b.zw; float done = 1.0 - smoothstep(uStudyFade[i].x, uStudyFade[i].y, length(c - 0.5) + 0.10 * (vnoise(q / 24.0, 161u) - 0.5)); vec2 k = hatched(p, m, abs(u.z)); main_ = max(main_, k.x * u.w * done); }
  float red = 1.0 - (1.0 - main_) * (1.0 - laid.r), ink = laid.b; vec4 k0 = texelFetch(uPaper, ivec2(gl_FragCoord.xy), 0), k1 = texelFetch(uTooth, ivec2(gl_FragCoord.xy), 0);
  vec3 paper = k0.rgb * vec3(0.5, 0.08, 0.08) + vec3(0.5, -0.02, 0.01); float seeFine = fine(1.0), tooth = k1.r, lit = (k1.b - 0.5) * 0.12, on = k1.a;
  /* chalk rides on the hills of the paper and skips the hollows; pressed hard it fills them and grows darker */
  float k = red * 1.12, over = mix(clamp(k * 0.92, 0.0, 1.0), smoothstep(tooth - 0.44, tooth + 0.42, k), seeFine); over *= smoothstep(0.0, 0.10, red);
  vec3 chalk = mix(vec3(0.620, 0.088, 0.070), vec3(0.372, 0.080, 0.052), smoothstep(0.42, 1.06, red)); chalk.x += 0.05 * (k1.g - 0.5) * seeFine + lit; vec3 c = mix(paper, chalk, over * 0.95 * on);
  /* and the sun is white chalk */
  for (int i = 0; i < uLightCount && i < 8; i++) if (uLights[i].w < 0.5) white = max(white, 1.1 * (1.0 - smoothstep(0.72, 1.02, length(p - uLights[i].xy) / max(uLights[i].z, 1.0))) * (0.75 + 0.5 * vnoise(rot(p, 0.6) / vec2(26.0, 3.0), 139u)));
  c = mix(c, vec3(0.935 + lit, 0.003, 0.028), 0.62 * smoothstep(tooth - 0.2, tooth + 0.3, white * 0.8) * (1.0 - over) * on);
  c = mix(c, vec3(0.400 + lit, 0.028, 0.060), clamp(ink * 0.95, 0.0, 1.0) * on);
  o = vec4(fromLab(c) + (hash2(ivec2(gl_FragCoord.xy), 3u) - 0.5) / 255.0, 1.0);
}`

/* The bare sheet on its mount, painted once for each size. Out: its colour; the tooth, a coarser grain, how the felt of the mould catches the light, where the sheet ends */
const PAPER_FS = `${HEAD}${NOISE}${COLOR}${DIR}
in vec2 uv; in vec2 p; uniform float uUnit; layout(location=0) out vec4 oP; layout(location=1) out vec4 oT;
float fine(float size){ return smoothstep(0.35, 0.9, size / max(uUnit, 1e-3) / 2.5); }
float pulp(vec2 q){ return 0.6 * vnoise(rot(q, 0.62) / vec2(3.1, 1.6), 153u) + 0.4 * vnoise(rot(q, -0.48) / vec2(1.4, 2.7) + 9.0, 155u); }
void main(){
  /* the sheet: warm, uneven, foxed, worn at the edges, lying on a pale mount */
  vec2 e2 = min(p, BOARD - p); float e = min(e2.x, e2.y), worn = fbm(p / 38.0 + 3.0, 4) - 0.5, tear = e - 9.0 + 9.0 * worn + 2.4 * (vnoise(p / 3.1, 141u) - 0.5), sheet = smoothstep(-uUnit * 0.7, uUnit * 0.7, tear);
  float mott = fbm(p / 210.0 + 7.0, 4) - 0.5, cloudy = fbm(p / 62.0 + 19.0, 3) - 0.5, seeFine = fine(1.0), gr = max(0.36, 1.05 * uUnit), t1 = vnoise(rot(p, 0.5) / (gr * vec2(1.5, 1.0)), 142u), t2 = vnoise(rot(p, -0.9) / (gr * vec2(1.0, 1.8)) + 31.0, 143u), t3 = vnoise(p / 3.4, 144u), tooth = clamp((0.44 * t1 + 0.38 * t2 + 0.18 * t3 - 0.5) * 2.0 + 0.5, 0.0, 1.0);
  vec3 paper = vec3(0.824, 0.0145, 0.0520); paper += vec3(0.030, -0.002, -0.004) * mott * 2.0 + vec3(0.022, 0.0, 0.004) * cloudy; paper += vec3(-0.055, 0.010, 0.012) * (1.0 - smoothstep(0.0, 40.0, tear)) * (0.45 + worn);
  for (int i = 0; i < 7; i++) { ivec2 k = ivec2(i, 5); vec2 c = vec2(hash2(k, 145u), hash2(k, 146u)) * BOARD; float r = mix(2.5, 9.0, hash2(k, 147u)); float fx = 1.0 - smoothstep(0.4, 1.0, length(p - c) / r + 0.4 * (vnoise(p / 2.7, 148u) - 0.5)); paper += vec3(-0.045, 0.012, 0.018) * fx * 0.8; }
  { ivec2 k = ivec2(floor(p / 26.0)); vec2 c = (vec2(k) + 0.1 + 0.8 * vec2(hash2(k, 149u), hash2(k, 150u))) * 26.0; float r = hash2(k, 151u); paper.x -= 0.16 * step(0.72, r) * (1.0 - smoothstep(0.35, 0.9, length(p - c) / (0.5 + 0.9 * r * r))) * fine(1.0); }
  { float f = p.x - 512.0 - 5.0 * (vnoise(vec2(p.y / 160.0, 3.0), 156u) - 0.5); paper.x += (0.016 * exp(-pow(max(f, 0.0) / 5.0, 2.0)) * step(0.0, f) - 0.030 * exp(-f * f / 3.0)) * (0.4 + 0.6 * vnoise(vec2(p.y / 23.0, 9.0), 157u)); }
  paper.x += seeFine * (0.034 * (tooth - 0.5) + 0.020 * (vnoise(p / vec2(9.0, 1.3), 152u) - 0.5) * (0.4 + t3));
  float lit = 0.055 * seeFine * (pulp(p + 0.6) - pulp(p - 0.6)); vec3 c = paper; c.x += lit;
  vec3 mount = vec3(0.925, 0.002, 0.026) + 0.016 * (vnoise(p / 2.3, 154u) - 0.5) - vec3(0.10, 0.0, -0.01) * smoothstep(-7.0, 0.0, tear) * (p.x > p.y * 1.25 || p.y > 400.0 ? 1.0 : 0.35); c = mix(mount, c, sheet); c.x -= 0.05 * sheet * (1.0 - smoothstep(0.0, 3.0, tear));
  oP = vec4((c - vec3(0.5, -0.02, 0.01)) / vec3(0.5, 0.08, 0.08), 1.0); oT = vec4(tooth, t3, 0.5 + lit / 0.12, sheet);
}`

const BLIT_FS = `${HEAD} in vec2 uv; uniform sampler2D uT; out vec4 o; void main(){ o = texture(uT, uv); }`

/** Colours stand for amounts: red chalk pulls the first channel down, ink the third. */
const RED: RGB = [0, 1, 1], INK: RGB = [1, 1, 0]

export class Chalk implements Hand {
  private readonly tones: Target
  /** all that is drawn, but for the lines still being drawn, and how it sits on the paper */
  private sheet: Target | null = null
  private bare: Target | null = null
  private readonly picture: Turn
  private more: Study[] = []
  private readonly g: Gfx

  constructor(g: Gfx) {
    this.g = g
    this.tones = g.target(1000, 800, [{ format: 'rgba16f', mips: true }])
    this.picture = new Turn(g, { format: 'rgba8' })
  }

  private get tone(): Tex { return this.tones.tex[0]! }

  quit() { this.picture.drop(); for (const t of [this.tones, this.sheet, this.bare]) if (t) this.g.freeTarget(t) }

  private paper(w: number, h: number): Target {
    const { g } = this
    if (this.bare && (this.bare.w !== w || this.bare.h !== h)) { g.freeTarget(this.bare); this.bare = null }
    if (!this.bare) g.quad(g.pass('mc:paper', PAPER_FS), (this.bare = g.target(w, h, [{ format: 'rgba8', nearest: true }, { format: 'rgba8', nearest: true }])), { uUnit: 1000 / w })
    return this.bare
  }

  private finish({ g, fields, su }: PaintContext, { hand: kit }: Studio, from: Target, at: readonly Rect[] | null) {
    const { picture, more } = this, paper = this.paper(picture.to.w, picture.to.h), flat = (f: (s: Study) => number[], n: number) => [0, 1].flatMap((i) => (more[i] ? f(more[i]) : Array<number>(n).fill(0)))
    kit.flush()
    within(g, picture.to, at, () => kit.finish('michelangelo:chalk', RUB, from, picture.to, su, { uTone: this.tone, uGuide: fields.guide, uPaper: paper.tex[0]!, uTooth: paper.tex[1]!, uStudies: flat((s) => [s.x, s.y, s.flip ? -s.scale : s.scale, s.alpha], 4), uStudyBox: flat((s) => [s.box.x, s.box.y, s.box.w, s.box.h], 4), uStudyFade: flat((s) => s.fade, 2), uMain: more[0]?.rank ?? -9 }))
  }

  *work(ctx: PaintContext, studio: Studio, patch: Rect | null): Generator<void> {
    const { g, fields, su, scene, comp, paint } = ctx, { body, hand: kit } = studio, c = comp as Carved, feet = kit.brushes('michelangelo:sticks', FEET, 4)
    if (this.sheet && (this.sheet.w !== paint.w || this.sheet.h !== paint.h)) { g.freeTarget(this.sheet); this.sheet = null }
    const at = patch && [patch], sheet = (this.sheet ??= g.target(paint.w, paint.h, ['rgba8', 'rg16f']))
    within(g, this.tones, at, () => g.quad(g.pass('mc:tone', TONE_FS), this.tones, { ...su, uIds: fields.ids, uGuide: fields.guide, uSharp: fields.sharp, uBody: body.shape, uShape: body.shape, uFolds: body.folds, uHeads: studio.heads.tex[0]!, uAir: scene.mood === 'landscape' || scene.mood === 'seascape' ? 1 : 0 }))
    g.mips(this.tone)
    inside(g, sheet, patch, () => { g.bind(sheet); g.clear(0, [1, 1, 1, 1]); g.clear(1, [0, 0, 0, 0]) })
    const locks = kit.strokeProgram('michelangelo:locks', LOCKS), look = { uTone: this.tone, uHeads: studio.heads.tex[0]! }
    kit.strokes(locks, sheet, { cols: 128, rows: 102, size: [46, 2.6], pass: 0, segments: 6, brushes: feet }, su, look)
    if (c.busts?.length) kit.strokes(locks, sheet, { cols: 196, rows: 157, size: [24, 2.2], pass: 1, segments: 5, brushes: feet }, su, look)
    inside(g, sheet, patch, () => kit.flush())
    yield
    if (!patch) this.more = studies(scene, comp)
    kit.beginPaths(feet)
    this.lines(kit, scene, comp.lines, 1)
    this.more.forEach((s, i) => this.study(kit, scene, comp.lines, s, i))
    this.note(kit, scene, comp, this.more)
    kit.drawPaths(sheet)
    inside(g, sheet, patch, () => kit.flush())
    if (!patch) this.picture.next(paint.w, paint.h, studio.atOnce)
    this.finish(ctx, studio, sheet, at)
  }

  paint(ctx: PaintContext, studio: Studio) {
    const { g, scene, comp, out, paint } = ctx, { hand: kit, patch, redo } = studio, { picture } = this
    if (patch) all(this.work(ctx, studio, patch))
    if (redo.length) {
      blend(g, this.sheet!.tex, paint, 1, redo, 14)
      kit.beginPaths(kit.brushes('michelangelo:sticks', FEET, 4))
      this.lines(kit, scene, (comp as Carved).late ?? [], ctx.morph, comp.lines.length)
      kit.drawPaths(paint)
      this.finish(ctx, studio, paint, redo)
    }
    picture.step(studio.k)
    picture.jump(studio.trail)
    g.quad(g.pass('mc:blit', BLIT_FS), out, { uT: picture.tex[0]! })
  }

  /** The outline is searched for first, light and a little off; then set down once, thin; then the chalk is leaned on where the form turns from the light. */
  private lines(kit: Studio['hand'], scene: Scene, lines: readonly Line[], morph: number, from = 0) {
    const stick = { color: RED, brush: [0, 3] as [number, number], height: 0, gloss: 0 }
    lines.forEach((l, n) => {
      const alpha = l.alpha ?? 1, i = from + n
      if (l.role === 'ink') { kit.path(l, { ...stick, width: l.width, alpha: 0.97 * alpha, piece: 210, overlap: 0.22, wobble: 0.6, taper: 0.35, vary: 0.2, seed: i + 1 }, morph); return }
      const outer = l.role === 'contour', firm = BUILT.has(scene.objects[l.object ?? -1]?.kind ?? ''), v = swell(l, scene.key), soft = l.object === undefined || l.object < 0 ? 0.5 : 1
      if (!outer) { kit.path({ ...l, press: v.map((q) => 0.25 + 0.75 * q) }, { ...stick, width: Math.max(2.5, l.width * 0.8), alpha: 0.92 * alpha * soft, piece: 120, overlap: 0.22, wobble: 0.8, taper: 0.7, vary: 0.35, seed: i + 1 }, morph); return }
      const heavy = Math.max(firm ? 6.4 : 7.4, l.width * 1.1)
      if (soft === 1) kit.path(l, { ...stick, width: 1.7, alpha: 0.40 * alpha, piece: 150, overlap: 0.12, wobble: 4.8, taper: 0.8, vary: 0.5, seed: i + 90 }, morph)
      kit.path({ ...l, press: v.map((q) => 0.62 + 0.38 * q) }, { ...stick, width: firm ? 3.6 : 3.1, alpha: 0.90 * alpha * soft, piece: 105, overlap: 0.26, wobble: 1.3, taper: 0.6, vary: 0.35, seed: i + 1 }, morph)
      kit.path({ ...l, press: v.map((q) => Math.max(0, (q - (firm ? 0.30 : 0.42)) / (firm ? 0.70 : 0.58)) ** 0.8) }, { ...stick, width: heavy, alpha: 0.88 * alpha * soft, piece: 130, overlap: 0.18, wobble: 0.7, taper: 0.8, vary: 0.3, seed: i + 45 }, morph)
    })
  }

  /** And what it is, in brown ink. */
  private note(kit: Studio['hand'], scene: Scene, comp: PaintContext['comp'], more: Study[]) {
    const main = subject(scene), words = scene.imagination < 0.35 || scene.objects[main]?.kind === 'eye' ? '' : wordsFor(scene.objects[main], scene.objects.filter((o) => o.kind === 'figure').length), h = 12, at = words ? margin(scene, comp, more, roomFor(words) * h, h * 3) : null
    if (at) write(words, at.x, at.y + h * 2, h, main + 1).forEach((pts, i) => kit.path({ pts, press: Float32Array.from({ length: pts.length / 2 }, (_, k) => 0.72 + 0.28 * Math.sin(k * 0.9)), width: 2, color: INK, role: 'ink' }, { width: 2.3, color: INK, brush: [3, 1], alpha: 0.9, height: 0, gloss: 0, taper: 0.3, seed: i + 700 }, 1))
  }

  private study(kit: Studio['hand'], scene: Scene, lines: PaintContext['comp']['lines'], s: Study, n: number) {
    lines.forEach((l, i) => {
      if (l.object !== s.object) return
      const press0 = swell(l, scene.key), count = l.pts.length / 2, pts = new Float32Array(l.pts.length), press = new Float32Array(count)
      for (let k = 0; k < count; k++) {
        const x = l.pts[k * 2]!, y = l.pts[k * 2 + 1]!, d = Math.hypot((x - s.box.x) / s.box.w - 0.5, (y - s.box.y) / s.box.h - 0.5) - 0.04
        pts[k * 2] = s.x + (s.flip ? 2 * s.box.x + s.box.w - x : x) * s.scale
        pts[k * 2 + 1] = s.y + y * s.scale
        press[k] = (0.52 + 0.48 * press0[k]!) * Math.max(0, Math.min(1, (s.fade[1] - d) / (s.fade[1] - s.fade[0])))
      }
      kit.path({ ...l, pts, press, from: undefined }, { width: l.role === 'contour' ? 3.4 : Math.max(1.5, l.width * 0.4), color: RED, brush: [0, 3], alpha: s.alpha * 0.95, height: 0, gloss: 0, piece: 110, overlap: 0.2, wobble: 1.2, taper: 0.75, vary: 0.4, seed: i + 300 + n * 50 }, 1)
    })
  }
}
