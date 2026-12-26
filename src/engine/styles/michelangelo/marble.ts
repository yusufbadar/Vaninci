/**
 * Marble. The picture is a carved block of Carrara: `block` holds its shape at board resolution, chisel strokes cross
 * it at the resolution of the screen, `skin` puts both together with the veins of the stone, and only the last pass,
 * the light, runs while the drawing rests. What the visitor drew is polished, the ground is left as the claw chisel
 * left it. A coloured crayon means paint on that same stone, as it is left on old marble: worn off the heights, still full in
 * the hollows, and the flat chisel shows through it. Only land and water are coloured stone, let into the block.
 */
import type { PaintContext } from '../../style.ts'
import type { Gfx, Target, Tex } from '../../gl.ts'
import { COLOR, HEAD, NOISE } from '../../glsl/common.ts'
import { SCENE_GLSL } from '../../fields.ts'
import { cuts, type Carved } from './stage.ts'
import type { Cut } from './clay.ts'
import { press } from './press.ts'
import { CELL, SOFT } from './body.ts'
import { lookOf } from './pigments.ts'
import type { Hand, Studio } from './studio.ts'
import { Turn, all, blend, inside, within, type Rect } from './turn.ts'

/** Footprints: 0-2 the point, 3-5 the claw, 6 the flat chisel. Height counts downward from the untouched surface. */
const TOOLS_GLSL = /* glsl */ `
vec4 brush(vec2 uv, int layer){
  float u = uv.x, v = uv.y * 2.0 - 1.0, a = 1.0, h = 0.0; uint s = uint(layer) * 37u + 5u;
  if (layer < 3) {
    /* the point runs in shallow, bites, and breaks its chip out at the end */
    float y = v + (n1(u * 3.0, s) - 0.5) * 0.45, wide = 0.20 + 0.66 * smoothstep(0.0, 0.62, u) + 0.22 * (n1(u * 7.0, s + 1u) - 0.5), k = abs(y) / wide, end = 0.94 - 0.13 * y * y + 0.06 * (n1(v * 4.0 + 9.0, s + 2u) - 0.5);
    float bite = smoothstep(0.0, 0.86, u) * (1.0 - smoothstep(end - 0.045, end, u));
    h = clamp(0.15 + 0.85 * bite * pow(max(1.0 - k, 0.0), 0.75) * (0.85 + 0.3 * vnoise(vec2(u * 14.0, v * 5.0), s)), 0.0, 1.0);
    a = (1.0 - smoothstep(0.92, 1.18, k)) * smoothstep(0.0, 0.18, u) * (1.0 - smoothstep(end - 0.005, end + 0.03, u));
  } else if (layer < 6) {
    /* the claw: six teeth, each with a depth of its own, entering and leaving one after the other */
    float lane = uv.y * 6.0 + (n1(u * 2.0, s) - 0.5) * 0.7 + (n1(uv.y * 5.0 + 3.0, s + 9u) - 0.5) * 0.7, b = clamp(floor(lane), 0.0, 5.0), f = lane - b, r = hash2(ivec2(int(b), 3), s), from = 0.30 * hash2(ivec2(int(b), 5), s), to = 1.0 - 0.32 * hash2(ivec2(int(b), 7), s);
    float run = smoothstep(from, from + 0.10, u) * (1.0 - smoothstep(to - 0.05, to, u)), chatter = 0.50 + 0.80 * vnoise(vec2(u * 8.0, b * 3.7), s); h = 0.10 + 0.90 * (0.25 + 0.75 * r) * run * pow(max(sin(clamp(f, 0.0, 1.0) * PI), 0.0), 0.8) * chatter; a = run * (1.0 - smoothstep(0.93, 1.0, abs(v)));
  } else { float w = 0.88 + 0.10 * (n1(u * 5.0, s) - 0.5); h = 0.25 + 0.75 * u - 0.35 * v * v; a = smoothstep(0.0, 0.22, u) * (1.0 - smoothstep(0.90, 1.0, u)) * (1.0 - smoothstep(w - 0.45, w, abs(v))); }
  return vec4(a, h, 0.5, 1.0);
}`

/* out: height of everything but the bodies, height of the bodies, finish (0 rough from the point .. 1 polished, -1 off the block), 1 where a loose line stands */
const BLOCK_FS = `${HEAD}${NOISE}${COLOR}${CELL}
in vec2 uv; in vec2 p; uniform sampler2D uBody, uShape, uCuts, uHeads; uniform float uSeed, uHorizon, uRise[16], uStand[16], uFur[16]; uniform vec4 uBoxes[16]; out vec4 o;
bool shelf(ivec2 q){ Cell k = cellAt(q); return k.vol > 0.5 || k.swell > 0.5; }
void main(){
  ivec2 at = ivec2(p); Cell c = cellAt(at);
  if (isHead(c) && texelFetch(uHeads, at, 0).w <= 0.0) { /* just beside the carved head: whatever stands behind it, the neck or the ground */
    bool found = false; for (int i = 0; i < 32 && !found; i++) { float a = 0.785398 * float(i & 7) + 0.4; ivec2 q = clamp(ivec2(p + (2.0 + 2.6 * float(i >> 3)) * vec2(cos(a), sin(a))), ivec2(0), ivec2(999, 799)); Cell k = cellAt(q); if (!isHead(k)) { c = k; at = q; found = true; } } if (!found) { c.vol = 0.0; c.swell = 0.0; } }
  else if (isHead(c) && !c.rides) c.mat = texelFetch(uHeads, at, 0).w > 1.5 ? 7 : 11; /* the solid knows where the hair begins, the drawn outline does not */
  bool solid = c.vol > 0.5; vec4 s = texelFetch(uBody, at, 0); vec2 cut = texelFetch(uCuts, ivec2(p), 0).rg;
  float rise = !solid ? 0.0 : c.mat == 14 ? 0.35 : uRise[int(c.obj) & 15], near = textureLod(uShape, uv, 3.2).w, wide = textureLod(uShape, uv, 5.6).w, high, fin;
  /* relief flattens what is thick more than what is thin */
  float body = 0.35 * s.z + 0.45 * s.w; body = rise * body / (1.0 + 0.45 * body);
  if (solid) {
    /* openings are cut deep, fittings stand out a little */
    high = 0.022 + 0.085 * rise + (c.mat == 14 ? 0.0 : 0.115 * uStand[int(c.obj) & 15]) + 0.004 * mod(c.vol, 8.0) + (c.ride < 0.0 ? 0.075 : 0.035) * c.ride;
    fin = c.mat == 9 ? 0.70 : c.mat == 8 ? 0.62 : c.mat == 10 ? 0.74 : c.mat == 7 ? 0.80 : c.mat == 2 ? 0.66 : c.mat == 12 ? 0.90 : c.mat == 6 ? 0.36 : 0.95; if (c.mat == 13 && !c.rides) fin = mix(fin, 0.52, uFur[int(c.obj) & 15]); if (c.grain == 3) fin = min(fin, 0.80); if (c.ride < -0.2) fin = 0.30; if (c.rides && c.touch < 0.03) { fin = 0.20; high += 0.030 * (fbm(p / 26.0 + 3.0, 3) - 0.7); }
    fin -= 0.22 * (1.0 - smoothstep(0.35, 0.62, rise));
    /* what was painted was never polished */
    if (length(toLab(texelFetch(uSharp, at, 0).rgb).yz) > 0.032) fin = min(fin, 0.76);
    float crest = s.w / (0.06 + textureLod(uShape, uv, 5.0).w), done = smoothstep(0.46, 0.74, crest + 0.55 * (fbm(p / 90.0 + uSeed + 21.0, 3) - 0.5));
    vec4 bx = uBoxes[int(c.obj) & 15]; float low = (p.y - bx.y) / max(bx.w, 1.0), big = smoothstep(180.0, 320.0, min(bx.z, bx.w)); done = max(done, 1.0 - big); done *= 1.0 - big * smoothstep(0.72, 0.98, low + 0.35 * (fbm(p / 55.0 + 31.0, 3) - 0.5));
    if (isHead(c)) done = c.mat != 11 ? done * 0.5 : 1.0; if (c.mat != 3) fin = mix(min(fin, 0.26), fin, done); body = max(body - 0.05 * big * (1.0 - done), 0.02);
  } else {
    /* round the figure he went in deepest, so that it stands free */
    float land = 0.0, n = 0.0; for (int i = -3; i <= 3; i++) { Cell q = cellAt(ivec2(p) + ivec2(0, i * 11)); if (q.vol < 0.5) { land += q.vol; n += 1.0; } }
    float freed = smoothstep(0.34, 0.62, vnoise(p / 120.0 + uSeed + 11.0, 57u)); high = -0.020 * land / max(n, 1.0) + 0.030 * c.ride; fin = c.mat == 14 ? 0.8 : 0.16; bool ledge = c.swell > 0.5; float moat = (0.028 + 0.062 * freed) * smoothstep(0.02, 0.55, wide) + 0.050 * freed * smoothstep(0.01, 0.22, near);
    if (ledge) { /* the shelf: a worn lip that catches the light, then stone dressed along the edge, leaning back a little */
      vec2 q = p + vec2(0.0, 5.0 * (vnoise(vec2(p.x / 23.0, 1.0), 56u) - 0.5)); float in_ = 0.0; for (int i = 1; i <= 6; i++) in_ += float(shelf(ivec2(q - vec2(0.0, 0.6 * float(i * i) + float(i))))) / 6.0; high += 0.070 + 0.070 * in_ * (2.0 - in_) + 0.00016 * (p.y - uHorizon); fin = 0.49; moat *= 0.30; }
    high -= moat;
    float rough = 0.170 * (fbm(p / 150.0 + uSeed, 3) - 0.5) + 0.085 * (fbm(p / 38.0 + 7.0, 3) - 0.5); high += rough;
    if (c.mat == 4) { /* water: long swells with a cut crest, wider toward us */
      float y = max(p.y - uHorizon, 0.0) / max(800.0 - uHorizon, 1.0), row = 7.0 * pow(y, 0.72) + 0.30 * sin(p.x / (60.0 + 130.0 * y) + uSeed) + 1.1 * (vnoise(p / vec2(240.0, 90.0) + uSeed, 43u) - 0.5) + 0.35 * (vnoise(p / vec2(70.0, 40.0), 44u) - 0.5), f = pow(fract(row), 1.45), lull = 0.35 + 0.65 * smoothstep(0.30, 0.62, vnoise(vec2(p.x / 150.0, floor(row) * 3.7), 42u)); high += (0.035 + 0.120 * y) * lull * pow(max(0.5 - 0.5 * cos(6.2832 * f), 0.0), 1.25) - rough * 0.7; fin = 0.86; }
  }
  float rib = smoothstep(0.03, 0.06, cut.x) * step(0.5, cut.y); if (rib > 0.0) fin = mix(fin, 0.97, rib); high += cut.x;
  /* the edge of the slab, as the quarry broke it: flat splits at odd angles. Pieces whose middle lies near the edge are gone, their neighbours slope down to the break */
  float d = min(min(p.x, 1000.0 - p.x), min(p.y, 800.0 - p.y)); high += solid ? 0.0 : 0.050 * (1.0 - smoothstep(30.0, 130.0, d));
  float sawn = 5.0 + 3.0 * (fbm(p / 60.0 + uSeed, 3) - 0.5) + 1.6 * (vnoise(p / 5.0, 46u) - 0.5), lip = (1.0 - smoothstep(0.0, 9.0, d - sawn));
  if (d < 100.0) {
    vec2 w = p + 4.0 * (vec2(vnoise(p / 11.0, 45u), vnoise(p / 11.0, 46u)) - 0.5), g = floor(w / 44.0), best = vec2(0.0); float r = 1e9, z = 0.0;
    for (int i = 0; i < 9; i++) { vec2 k = g + vec2(float(i % 3 - 1), float(i / 3 - 1)); ivec2 kk = ivec2(k) + 37 * int(uSeed * 17.0); float h = hash2(kk, 47u); vec2 q = (k + 0.08 + 0.84 * vec2(h, hash2(kk, 48u))) * 44.0; float e = dot(w - q, w - q) - 900.0 * hash2(kk, 49u); if (e < r) { r = e; best = q; z = hash2(kk, 50u); } }
    vec2 e2 = min(best, BOARD - best), out_ = e2.x < e2.y ? vec2(best.x < 500.0 ? -1.0 : 1.0, 0.0) : vec2(0.0, best.y < 400.0 ? -1.0 : 1.0); float e = min(e2.x, e2.y), turn = (z - 0.5) * 1.9, broken = step(0.42, z) * step(e, 46.0); vec2 fall = vec2(cos(turn) * out_.x - sin(turn) * out_.y, sin(turn) * out_.x + cos(turn) * out_.y);
    float facet = broken * max(0.0, dot(p - best, fall) / 44.0 + 0.95 - e / 60.0) * (0.05 + 0.13 * fract(z * 7.3)); facet = max(facet, 0.10 * lip * lip);
    if (!solid) { high -= facet; fin = mix(fin, 0.36, smoothstep(0.01, 0.05, facet)); }
    if (d < sawn || (!solid && facet > 0.17 && d < 30.0)) { high = -0.32; body = 0.0; fin = -1.0; }
  }
  o = vec4(high, body, clamp(fin, -1.0, 1.0), rib);
}`

/* out: slope of the whole, height of the whole, finish */
const SLOPE_FS = `${HEAD}
in vec2 uv; in vec2 p; uniform sampler2D uBlock, uBody, uCuts; out vec4 o;
void main(){
  /* the maps know outlines only to the unit: near a step the slope is taken from the smoothed height, so that no stairs show; inside, from the body itself */
  ivec2 c = ivec2(p), top = ivec2(999, 799); vec4 me = texelFetch(uBlock, c, 0); vec2 g = vec2(0.0), gh = vec2(0.0); float h = 0.0, hh = 0.0, w = 0.0, k = 0.0, fin = 0.0, own = me.x + me.y;
  for (int y = -3; y <= 3; y++) for (int x = -3; x <= 3; x++) { int r = x * x + y * y; if (r > 11) continue; float a = exp(-float(r) / 3.6); vec4 t = texelFetch(uBlock, clamp(c + ivec2(x, y), ivec2(0), top), 0); float v = t.x + t.y - own; vec2 d = vec2(float(x), float(y)); hh += a * v * v; g += a * v * d; gh += a * t.x * d; k += a * d.x * d.x; h += a * v; fin += a * t.z; w += a; }
  vec4 b = texelFetch(uBody, c, 0); float full = 0.35 * b.z + 0.45 * b.w; vec2 inside = gh / k * 100.0 + (me.y > 0.0 ? b.xy * clamp(me.y / max(full, 1e-3), 0.25, 1.0) * 0.92 : vec2(0.0)); float edge = smoothstep(0.0015, 0.0060, sqrt(max(hh / w - h * h / (w * w) - dot(g, g) / (k * w), 0.0)));
  o = vec4(mix(inside, g / k * 100.0, edge), own + h / w * edge, mix(me.z, fin / w, 0.8));
  if (me.w > 0.0) { /* a rib runs on evenly over whatever step lies under it */
    vec2 g2 = vec2(0.0), g1 = vec2(0.0); float s = 0.0, n = 0.0, k2 = 0.0, k1 = 0.0;
    for (int y = -3; y <= 3; y++) for (int x = -3; x <= 3; x++) {
      int r = x * x + y * y; if (r > 11) continue; float a = exp(-float(r) / 3.6), b1 = exp(-float(r) / 1.6); vec2 d = vec2(float(x), float(y)); ivec2 q = clamp(c + 3 * ivec2(x, y), ivec2(0), top); vec4 t = texelFetch(uBlock, q, 0); if (t.z < 0.0) continue;
      float v = t.x + t.y - texelFetch(uCuts, q, 0).r - own; s += a * v; n += a; g2 += a * v * d; k2 += a * d.x * d.x * 3.0; g1 += b1 * texelFetch(uCuts, clamp(c + ivec2(x, y), ivec2(0), top), 0).r * d; k1 += b1 * d.x * d.x; }
    float all_ = smoothstep(0.0, 0.6, me.w); o.xy = mix(o.xy, (g2 / max(k2, 1e-3) + g1 / k1) * 100.0, all_); o.z = mix(o.z, own + s / max(n, 1e-3) + texelFetch(uCuts, c, 0).r, all_); }
}`

/* which stone each spot is made of: the crayon's own, let into white Carrara; loose lines bring theirs with them */
const STONE_FS = `${HEAD}${COLOR}${CELL}
in vec2 uv; in vec2 p; uniform sampler2D uTints, uBlock; out vec4 o;
vec3 at(ivec2 q){
  q = clamp(q, ivec2(0), ivec2(999, 799)); vec3 c = texelFetch(uSharp, q, 0).rgb; vec4 t = texelFetch(uTints, q, 0), k = texelFetch(uBlock, q, 0); vec3 l = toLab(c); bool paint = int(texelFetch(uIds, q, 0).r * 255.0 + 0.5) == 14; const vec3 white = vec3(0.902, 0.890, 0.882);
  int m = int(texelFetch(uIds, q, 0).r * 255.0 + 0.5); if (length(l.yz) < 0.032 && !paint) c = white; else if (m >= 4 && m <= 6) c = fromLab(vec3(mix(l.x, 0.70, 0.45), l.yz * 0.55)); if (k.a > 0.0 && t.a > 0.05) c = t.rgb / t.a; { vec3 q2 = toLab(c); float C = length(q2.yz); if (C > 0.07) c = fromLab(vec3(q2.x, q2.yz * (0.07 + (C - 0.07) * 0.50) / C)); } return k.z < 0.0 ? white : c;
}
void main(){ ivec2 q = ivec2(p); vec3 c = 4.0 * at(q) + 2.0 * (at(q + ivec2(1, 0)) + at(q - ivec2(1, 0)) + at(q + ivec2(0, 1)) + at(q - ivec2(0, 1))) + at(q + ivec2(1)) + at(q - ivec2(1)) + at(q + ivec2(1, -1)) + at(q + ivec2(-1, 1)); o = vec4(c / 16.0, 1.0); }`

/* The insides of the stones, sawn once and kept: r the grey drifts and hair lines of Carrara, g a net of healed breaks, b lumps, a bands. */
const QUARRY_FS = `${HEAD}${NOISE}
in vec2 uv; in vec2 p; out vec4 o;
float ridge(vec2 q, int oct){ return abs(fbm(q, oct) - 0.5) * 2.0; }
void main(){
  vec2 w = p + 80.0 * (vec2(fbm(p / 190.0 + 1.0, 3), fbm(p / 190.0 + 9.0, 3)) - 0.5), d = vec2(dot(w, vec2(0.82, 0.57)), dot(w, vec2(-0.57, 0.82)));
  float drift = fbm(vec2(d.x / 330.0, d.y / 74.0) + 2.0, 4), hair = ridge(vec2(d.x / 260.0, d.y / 100.0) + 5.0, 4), hair2 = ridge(vec2(d.y / 210.0, d.x / 120.0) + 15.0, 4);
  float grey = 0.70 * smoothstep(0.50, 0.78, drift) + (0.30 * (1.0 - smoothstep(0.0, 0.16, hair)) + 0.22 * (1.0 - smoothstep(0.0, 0.035, hair))) * smoothstep(0.46, 0.66, vnoise(p / 170.0 + 3.0, 7u)) + (0.20 * (1.0 - smoothstep(0.0, 0.10, hair2)) + 0.12 * (1.0 - smoothstep(0.0, 0.02, hair2))) * smoothstep(0.55, 0.7, vnoise(p / 140.0 + 8.0, 9u));
  float net = 1.0 - smoothstep(0.0, 0.055, ridge(w / 105.0 + 20.0, 4)), net2 = (1.0 - smoothstep(0.0, 0.075, ridge(w / 44.0 + 33.0, 3))) * smoothstep(0.42, 0.62, vnoise(p / 85.0, 8u));
  float lumps = fbm(w / 56.0 + 40.0, 5), band = 0.5 + 0.5 * sin(d.y / 7.5 + 11.0 * fbm(w / 130.0 + 60.0, 4)); o = vec4(min(grey, 1.0), min(net + 0.65 * net2, 1.0), lumps, 0.65 * band + 0.35 * vnoise(vec2(d.x / 90.0, d.y / 4.0), 10u));
}`

const TOOL_STROKES = /* glsl */ `
uniform sampler2D uBlockMap, uShape;
void style(inout Stroke s, Field f, vec4 r0, vec4 r1){
  vec4 gd = texelFetch(uGuide, ivec2(clamp(f.p, vec2(0.0), BOARD - 1.0)), 0); bool ledge = gd.a < 0.5 && int(gd.b * 1024.0 + 0.5) > 511;
  vec2 q = f.p / BOARD; float fin = textureLod(uBlockMap, q, 1.0).w, back = r1.w < 0.3 ? PI : 0.0, own = atan(f.dir.y, f.dir.x); if (fin < -0.3) { s.alpha = 0.0; return; }
  s.follow = 0.0;
  if (uPass == 1 && ledge) { /* on the shelf the claw runs along the edge */ s.turn = back + 0.07 * (vnoise(f.p / 90.0 + uSeed, 57u) - 0.5) + (r1.y - 0.5) * 0.05 - own + atan(f.dir.y, abs(f.dir.x)) * 0.6; s.len *= 0.9 + 0.7 * r0.z; s.wid *= 0.8 + 0.3 * r0.w; s.brush = pick(vec2(3.0, 3.0), r1.x); s.alpha = 1.0; s.height = -(1.1 + 1.0 * r1.z); return; }
  if (uPass == 1) {
    /* He stood still, worked a patch with the claw, then moved: one direction to a patch. Close to a figure the tool goes round it. */
    vec2 e = vec2(0.030, 0.0375), g = vec2(textureLod(uShape, q + vec2(e.x, 0.0), 4.6).w - textureLod(uShape, q - vec2(e.x, 0.0), 4.6).w, textureLod(uShape, q + vec2(0.0, e.y), 4.6).w - textureLod(uShape, q - vec2(0.0, e.y), 4.6).w); float close_ = smoothstep(0.02, 0.10, length(g));
    float n = vnoise(f.p / 105.0 + uSeed, 52u) * 0.70 + vnoise(f.p / 45.0 + uSeed, 53u) * 0.30, a = -1.50 + 0.62 * floor(n * 4.6) + (r1.y - 0.5) * 0.55; vec2 t = vec2(-g.y, g.x) / max(length(g), 1e-4), d = vec2(cos(a), sin(a)); if (dot(t, d) < 0.0) t = -t; d = normalize(mix(d, t, close_));
    s.turn = back + atan(d.y, d.x) - own; s.len *= (0.70 + 0.6 * r0.z) * mix(1.0, 0.42, close_); s.wid *= 0.85 + 0.3 * r0.w; s.brush = pick(vec2(3.0, 3.0), r1.x); s.alpha = 1.0 - smoothstep(0.24, 0.52, fin); float body_ = smoothstep(0.02, 0.10, textureLod(uShape, q, 1.5).w); s.wid *= mix(1.0, 0.55, body_); s.len *= mix(1.0, 0.80, body_); s.height = -(1.3 + 1.2 * r1.z) * mix(1.0, 0.70, body_) * mix(1.0, 0.72, close_) * mix(0.45, 1.0, smoothstep(0.32, 0.55, vnoise(f.p / 190.0 + uSeed + 2.0, 55u))); return; }
  if (uPass == 0) { /* where he only roughed the block out, the point: singly, in a few places and toward the rim */
    float d = min(min(f.p.x, 1000.0 - f.p.x), min(f.p.y, 800.0 - f.p.y)), zone = smoothstep(0.64, 0.80, vnoise(f.p / 130.0 + uSeed + 5.0, 51u)) + 0.55 * (1.0 - smoothstep(40.0, 70.0, d)); s.turn = back - 0.95 + 1.5 * (vnoise(f.p / 210.0 + uSeed, 54u) - 0.5) + (r1.y - 0.5) * 0.8 - own; s.len *= 0.7 + 0.8 * r1.x; s.wid *= 0.75 + 0.6 * r0.w;
    s.brush = pick(vec2(0.0, 3.0), r1.x); s.alpha = (1.0 - smoothstep(0.18, 0.32, fin)) * step(r1.z, 0.75 * zone); s.height = -(1.2 + 2.6 * r0.w * r0.w); return; }
  /* dressed faces: the flat chisel, in short even courses */
  s.turn = back + (r1.y - 0.5) * 0.30; s.follow = 1.0; s.len *= 0.75 + 0.6 * r0.z; s.wid *= 0.8 + 0.4 * r0.w; s.brush = 6.0; s.alpha = smoothstep(0.40, 0.58, fin) * (1.0 - smoothstep(0.78, 0.86, fin)); s.height = -(0.16 + 0.26 * r1.z) * (1.0 + 1.8 * (1.0 - smoothstep(0.64, 0.68, fin)));
}`

const SKIN_FS = `${HEAD}${NOISE}${COLOR}${CELL}${SOFT}
in vec2 uv; in vec2 p; uniform sampler2D uBlockMap, uRelief, uStone, uInside, uHeads, uGrit, uLump; uniform vec2 uPx; uniform float uUnit, uSeed, uHeadE[16]; layout(location=0) out vec4 oS; layout(location=1) out vec4 oC; /* slope, tone and cavities, finish; colour */
/* what each stone looks like inside. c in OKLab, k: drifts, net, lumps, bands */
vec3 veined(vec3 c, vec4 k){
  float C = length(c.yz), h = degrees(atan(c.z, c.y)), pale = smoothstep(0.60, 0.76, c.x);
  if (C < 0.032) { if (c.x < 0.40) return mix(c, vec3(0.80, 0.0, 0.002), 0.55 * pow(k.g, 3.0)); return c + vec3(-0.090, 0.001, -0.004) * k.r + vec3(0.110, -0.004, -0.006) * (k.b - 0.5) - vec3(0.050, -0.002, -0.004) * smoothstep(0.52, 0.72, k.b) * smoothstep(0.35, 0.75, k.a) + vec3(0.020, 0.0, 0.0) * (k.a - 0.5); }
  float red = smoothstep(-55.0, -25.0, h) * (1.0 - smoothstep(40.0, 54.0, h)), gold = smoothstep(40.0, 54.0, h) * (1.0 - smoothstep(106.0, 122.0, h)), green = smoothstep(106.0, 122.0, h) * (1.0 - smoothstep(172.0, 186.0, h)), blue = max(0.0, 1.0 - red - gold - green);
  vec3 r = c + vec3(0.17, 0.0, 0.0) * (k.b - 0.5) - vec3(0.07, 0.01, 0.01) * k.r; r = mix(r, vec3(0.90, 0.010, 0.012), mix(0.62, 0.42, pale) * k.g); /* Levanto and its pale cousin from Portugal: white calcite in every break */
  vec3 y = c + vec3(0.13, -0.010, 0.012) * (k.b - 0.5) + vec3(0.09, 0.0, 0.01) * (k.a - 0.5) * (1.0 - pale); y = mix(y, vec3(0.43, 0.030, 0.035), 0.52 * k.g * (0.45 + 0.8 * k.r)); /* Siena: violet-brown veins; onyx is banded */
  vec3 g = c + vec3(0.24, -0.012, 0.004) * (k.b - 0.5) - vec3(0.05, 0.0, 0.0) * k.r; g = mix(g, vec3(0.80, -0.032, 0.028), 0.42 * k.g); /* Prato: a dark net with pale threads */
  vec3 b = c + mix(vec3(0.13, 0.0, 0.0), vec3(0.10, 0.004, 0.012), pale) * (k.a - 0.5) + vec3(0.12, 0.004, 0.010) * (k.b - 0.5); b = mix(b, vec3(0.86, -0.004, -0.010), mix(0.34, 0.45, pale) * k.g + (1.0 - pale) * 0.34 * smoothstep(0.66, 0.80, k.b)); /* bardiglio in streaks, lapis with clouds of calcite */
  return r * red + y * gold + g * green + b * blue;
}
void main(){
  vec4 b = soft(uBlockMap, uv); vec2 e = uPx; float rough = 1.0 - smoothstep(0.30, 0.80, b.w), c = texture(uRelief, uv).r, r = texture(uRelief, uv + vec2(e.x, 0.0)).r, l = texture(uRelief, uv - vec2(e.x, 0.0)).r, d = texture(uRelief, uv + vec2(0.0, e.y)).r, u = texture(uRelief, uv - vec2(0.0, e.y)).r;
  vec2 marks = vec2(r - l, d - u) / (2.0 * uUnit); float hollow = clamp((r + l + d + u - 4.0 * c) / max(uUnit, 0.5) * 0.16, -0.10, 0.20), ao = 1.0;
  for (int i = 1; i <= 5; i++) { float k = float(i) * 1.05 + 0.4; ao -= clamp((textureLod(uBlockMap, uv, k).z - b.z) * (4.6 / float(i)), 0.0, 0.24); }
  /* the crystal of the stone: a fine tooth on everything, bruises where it was only roughed out */
  vec4 k0 = texelFetch(uGrit, ivec2(gl_FragCoord.xy), 0) * 2.0 - 1.0, k1 = texelFetch(uLump, ivec2(gl_FragCoord.xy), 0); float see = 1.0 - smoothstep(0.8, 2.2, uUnit);
  Cell me = cellAt(ivec2(p)); marks *= 1.0 - smoothstep(0.80, 0.90, b.w); marks += (me.grain == 3 ? 0.04 : 0.17) * (1.0 - rough) * (k1.gb * 4.0 - 2.0) * 0.35 + see * 0.34 * rough * k0.rg + mix(me.grain == 3 ? 0.02 : 0.055, 0.24, rough) * k0.ba + see * 0.030 * (1.0 - rough) * k0.rg;
  /* white parts and painted ones are one block and share its veins; every inlay was sawn from a piece of its own */
  vec3 base = toLab(soft(uStone, uv).rgb); vec2 q = p / BOARD; float C = length(base.yz); bool paint = C > 0.014 && (me.vol > 0.5 || (b.w > 0.60 && !(me.mat >= 4 && me.mat <= 6))); if (C > 0.032 && !paint) { float a = 2.4 * hash2(ivec2(int(me.vol), 3), 66u); q = mat2(cos(a), sin(a), -sin(a), cos(a)) * (p - 500.0) / BOARD * 0.8 + vec2(hash2(ivec2(int(me.vol), 1), 66u), hash2(ivec2(int(me.vol), 2), 66u)); }
  if (isHead(me)) { /* read between its texels with a round kernel, or the gaps between locks and fingers come out as stairs and strings of beads; the bottom of a gap (hair, quite closed) counts like any other place */
    vec2 b2 = floor(p - 0.5); float sum = 0.0, n2 = 0.0;
    for (int i = 0; i < 16; i++) { vec2 o2 = b2 + vec2(float(i & 3) - 1.0, float(i >> 2) - 1.0), f2 = o2 + 0.5 - p; float a2 = max(1.0 - 0.25 * dot(f2, f2), 0.0), w = texelFetch(uHeads, clamp(ivec2(o2), ivec2(0), ivec2(999, 799)), 0).w; a2 *= a2; if (w > 0.0) { sum += a2 * (w > 1.5 ? w - 2.0 : w); n2 += a2; } }
    if (n2 > 0.05) ao = min(ao, mix(1.0, sum / n2, smoothstep(0.0, 1.8, n2))); }
  /* a vein across the sun would be the first thing one sees */ vec4 in_ = texture(uInside, q); if (me.mat == 3) in_.g *= 0.25;
  vec3 stone;
  if (paint) { /* a thin coat of colour: rubbed away where hands and weather could reach, thick where the light does not */
    vec2 w = p + 5.0 * (vec2(vnoise(p / 7.3, 83u), vnoise(p / 7.3, 84u)) - 0.5); float raised = clamp(b.z - textureLod(uBlockMap, uv, 4.2).z, 0.0, 0.22), lost = smoothstep(0.50, 0.70, 0.55 * in_.b + 0.45 * fbm(mat2(0.88, 0.48, -0.48, 0.88) * w / vec2(26.0, 17.0) + 4.0, 4)), flake = smoothstep(0.54, 0.66, fbm(mat2(0.62, 0.78, -0.78, 0.62) * w / 4.6 + 9.0, 3) + 0.10 * lost);
    float keep = clamp(0.80 + 1.4 * (1.0 - ao) + 2.4 * max(hollow, -0.04) - 0.9 * raised - 0.36 * lost - 0.24 * flake, me.mat == 7 ? 0.62 : 0.20, 0.97) * smoothstep(0.012, 0.031, C);
    vec3 bare = veined(vec3(0.912, 0.002, 0.005), in_); stone = mix(bare, vec3(base.x + 0.30 * (bare.x - 0.912) - 0.30 * clamp(1.0 - ao, 0.0, 0.5), base.yz * clamp(0.058 / C, 1.25, 1.75)), keep); }
  else stone = veined(base, in_);
  stone.x += mix(0.030, 0.050, rough) * (k1.r - 0.5) * see + 0.050 * rough * rough * k1.a;
  /* a small face lies lower than the hair round it and would count as a hollow */
  if (isHead(me)) ao *= mix(1.60, 1.0, smoothstep(14.0, 26.0, uHeadE[int(me.obj) & 15]));
  oS = vec4(b.xy + marks, max(ao, 0.10) * (1.0 - hollow), b.w); oC = vec4(fromLab(stone), 1.0);
}`

/* The crystals the stone is made of, worked out once for each size. Out: slope of the finest grain and of a coarser one; the grain itself, slope of the swells that are left in a polished face, bruises */
const GRIT_FS = `${HEAD}${NOISE}
in vec2 uv; in vec2 p; layout(location=0) out vec4 oG; layout(location=1) out vec4 oL;
float crystal(vec2 q){ q += 1.3 * (vec2(vnoise(q / 3.7, 71u), vnoise(q / 3.7, 72u)) - 0.5); return 0.55 * vnoise(mat2(0.82, 0.57, -0.57, 0.82) * q / 1.25, 62u) + 0.45 * vnoise(mat2(0.36, -0.93, 0.93, 0.36) * q / 0.78, 64u); }
void main(){
  float g = crystal(p), h = vnoise(p / 5.2, 63u); vec2 z = p / 21.0; float v = vnoise(z, 67u);
  oG = 0.5 + 0.5 * vec4(crystal(p + vec2(0.7, 0.0)) - g, crystal(p + vec2(0.0, 0.7)) - g, vnoise((p + vec2(1.4, 0.0)) / 5.2, 63u) - h, vnoise((p + vec2(0.0, 1.4)) / 5.2, 63u) - h);
  oL = vec4(g, 0.5 + 0.25 * vec2(vnoise(z + vec2(0.06, 0.0), 67u) - v, vnoise(z + vec2(0.0, 0.06), 67u) - v) / 0.06, smoothstep(0.60, 0.90, vnoise(mat2(0.6, 0.8, -0.8, 0.6) * p / 2.7 + 1.7 * (vec2(vnoise(p / 1.3, 75u), vnoise(p / 1.3, 76u)) - 0.5), 73u)) * smoothstep(0.45, 0.70, vnoise(p / 31.0, 74u)));
}`

const LIGHT_FS = `${HEAD}${NOISE}${COLOR}${SCENE_GLSL}${SOFT}
in vec2 uv; in vec2 p; uniform sampler2D uSkin, uTint, uBlockMap, uShade; uniform vec3 uRake; uniform vec4 uFocus; uniform float uUnit, uBare; out vec4 o;
/* white Carrara from the deepest undercut to full light, measured on the Pieta: brown in the depths, peach, mauve grey, then cool white */
vec3 carrara(float v){
  vec4 k[8] = vec4[8](vec4(0.0, 0.140, 0.015, 0.019), vec4(0.06, 0.330, 0.021, 0.031), vec4(0.15, 0.520, 0.019, 0.028), vec4(0.28, 0.660, 0.014, 0.023), vec4(0.44, 0.778, 0.009, 0.019), vec4(0.62, 0.874, 0.006, 0.015), vec4(0.82, 0.938, 0.004, 0.012), vec4(1.0, 0.974, 0.002, 0.009));
  vec3 c = k[0].yzw; for (int i = 1; i < 8; i++) c = mix(c, k[i].yzw, clamp((v - k[i - 1].x) / (k[i].x - k[i - 1].x), 0.0, 1.0)); return c;
}
/* what has wandered through the stone, one step of the chain at a time; only from the figure itself. y: how much of it stands round here, little where it is thin */
vec2 wander(vec2 q, int lod){
  vec2 s = vec2(textureSize(uShade, lod)), x = q * s, b = floor(x), f = x - b, w0 = 0.5 * (1.0 - f) * (1.0 - f), w2 = 0.5 * f * f, w1 = 1.0 - w0 - w2, g0 = w0 + w1 * 0.5, g1 = w1 * 0.5 + w2, a0 = (b + 0.5 - w0 / max(g0, 1e-4)) / s, a1 = (b + 0.5 + w2 / max(g1, 1e-4)) / s; float L = float(lod);
  vec2 e = g0.y * (g0.x * textureLod(uShade, a0, L).gb + g1.x * textureLod(uShade, vec2(a1.x, a0.y), L).gb) + g1.y * (g0.x * textureLod(uShade, vec2(a0.x, a1.y), L).gb + g1.x * textureLod(uShade, a1, L).gb); return vec2(e.x / max(e.y, 0.04), e.y);
}
void main(){
  vec4 k = texture(uSkin, uv), b = texture(uBlockMap, uv); vec3 l = normalize(uRake); vec2 dir = normalize(l.xy); float open = soft(uShade, uv).r;
  vec3 n = normalize(vec3(-k.xy, 1.0)), nm = normalize(vec3(-mix(k.xy, textureLod(uBlockMap, uv, 1.6).xy, 0.6), 1.0)), nw = normalize(vec3(-textureLod(uBlockMap, uv, 2.9).xy, 1.0));
  float polish = smoothstep(0.55, 0.92, k.w), rough = 1.0 - smoothstep(0.25, 0.62, k.w); vec2 away = (p - uFocus.xy) / uFocus.zw; float pool = mix(mix(0.60, 1.08, exp(-dot(away, away) * 0.9)), mix(0.34, 1.16, exp(-dot(away, away) * 1.15)), uNight) * (1.0 - 0.10 * dot((p - 0.5 * BOARD) / 500.0, -dir)); pool = mix(pool, 0.62 * pool + 0.46, uBare);
  /* light sinks into polished marble a little and comes out again beside where it fell */
  float crisp = max(dot(n, l), 0.0), wrap = max(dot(nm, l) + 0.18, 0.0) / 1.18, w2 = wander(uv, 2).x, w3 = wander(uv, 3).x, stony = smoothstep(0.22, 0.40, k.w); vec2 far_ = wander(uv, 4); float w4 = far_.x, thin = 1.0 - smoothstep(0.45, 0.90, far_.y), key = mix(crisp * open, mix(w3, w4, thin), mix(0.60, 0.80, thin) * stony), sky = 0.5 + 0.5 * dot(n, normalize(vec3(-0.40, -0.62, 0.67))), bounce = max(dot(n, normalize(vec3(-l.xy, 0.25))), 0.0);
  float v = (0.72 * pow(key, 1.18) * pool + (0.155 * sky + 0.075 * bounce) * k.z * mix(1.0, 0.50, uNight)) * mix(1.0, k.z, 0.35); vec3 tone = carrara(clamp(v, 0.0, 1.0));
  /* thin rims and the edge of every shadow glow */
  vec3 seep = clamp((vec3(0.5 * (w3 + w4), w3, 0.5 * (w2 + w3)) + 0.20) / (w3 + 0.20), 0.98, 1.11); tone += stony * thin * w4 * (1.0 - crisp * open) * vec3(0.060, 0.022, 0.032);
  /* the claw leaves the stone matt and dusty: a clear step darker, a little warmer */
  tone.x *= mix(1.0, mix(mix(0.875, 0.950, uBare), 0.79, uNight), rough); tone.yz = mix(tone.yz, tone.yz * mix(1.15, 0.85, uBare) + vec2(0.001, 0.004) * (1.0 - uBare), rough); /* with no figure to stand back for, the block may show how white it is */
  vec3 c = mix(vec3(1.0), seep, stony) * toLinear(fromLab(tone)) * toLinear(texture(uTint, uv).rgb) / vec3(0.791, 0.767, 0.752);
  /* polish: a broad sheen, and the small hard light of the window */
  vec3 hv = normalize(l + vec3(0.0, 0.0, 1.0)); float nh = max(dot(n, hv), 0.0), nhm = max(dot(nm, hv), 0.0), gloss = polish * open * pool * (0.050 * pow(nhm, 7.0) + 0.10 * pow(nh, 28.0) + 0.09 * pow(nh, 150.0)); c += gloss * mix(vec3(1.0, 0.985, 0.955), vec3(1.0, 0.92, 0.80), uNight) * 0.85; c = min(c, 0.80) + 0.12 * (1.0 - exp(-max(c - 0.80, 0.0) / 0.12));
  c *= mix(vec3(1.0), mix(vec3(0.62, 0.70, 0.92), vec3(1.02, 0.89, 0.74), smoothstep(0.02, 0.42, key * pool)), uNight);
  if (k.w < 0.0) { /* beyond the block: a dim wall, darker where the block shades it */
    float s = textureLod(uBlockMap, (p + dir * 9.0) / BOARD, 3.0).z; vec3 wall = mix(vec3(0.30, 0.010, 0.016), vec3(0.13, 0.010, 0.018), uNight); wall.x *= 0.62 + 0.5 * open * (1.0 - smoothstep(-0.2, 0.10, s)); c = mix(c, toLinear(fromLab(wall)), (1.0 - smoothstep(-0.25, 0.0, k.w))); }
  o = vec4(toSRGB(c) + (hash2(ivec2(gl_FragCoord.xy), 3u) - 0.5) / 255.0, 1.0);
}`

/* Shadows: walk toward the light and see whether anything stands in the way. Coarser than the picture, long enough for an arm that stands clear of the ground, and without noise. */
const SHADE_FS = `${HEAD}
in vec2 uv; in vec2 p; uniform sampler2D uBlockMap; uniform vec3 uRake; out vec4 o;
void main(){
  vec3 l = normalize(uRake); vec2 dir = normalize(l.xy); float rise = l.z / length(l.xy), h0 = textureLod(uBlockMap, uv, 0.0).z + 0.006, open = 1.0, t = 2.0;
  for (int i = 0; i < 19; i++) { vec2 q = p + dir * t; if (q.x < 0.0 || q.y < 0.0 || q.x > 1000.0 || q.y > 800.0) break; float h = textureLod(uBlockMap, q / BOARD, log2(max(t * 0.13, 1.0))).z; open = min(open, 0.5 + (h0 + 0.01 * t * rise - h) / (0.0046 * t + 0.010)); t *= 1.27; }
  open = clamp(open, 0.0, 1.0); open *= open * (3.0 - 2.0 * open); vec4 b = textureLod(uBlockMap, uv, 0.6); float on = step(0.22, b.w); o = vec4(open, open * max(dot(normalize(vec3(-b.xy, 1.0)), l), 0.0) * on, on, 1.0);
}`

/** How far the lamp swings, and how long it takes: slow enough that nobody sees it start. */
const SWING = 0.42, PERIOD = 46

export class Marble implements Hand {
  /** what is cut in: by the finished picture, and with the lines still being drawn */
  private readonly cut: Target
  private readonly cutLate: Target
  private readonly rough: Target
  private readonly stone: Target
  private readonly shade: Target
  /** what the tools left standing, at the size of the picture */
  private relief: Target | null = null
  private grit: Target | null = null
  /** slope, height and finish of the block */
  private readonly block: Turn
  /** what the light falls on: slope with every mark in it, tone, finish, colour */
  private readonly skin: Turn
  private readonly g: Gfx

  constructor(g: Gfx) {
    this.g = g
    this.cut = g.target(1000, 800, ['rgba8', 'rg16f'])
    this.cutLate = g.target(1000, 800, ['rgba8', 'rg16f'])
    this.shade = g.target(800, 640, [{ format: 'rgba8', mips: true }])
    this.rough = g.target(1000, 800, [{ format: 'rgba16f', nearest: true }])
    this.stone = g.target(1000, 800, ['rgba8'])
    this.block = new Turn(g, { format: 'rgba16f', mips: true })
    this.skin = new Turn(g, { format: 'rgba16f' }, { format: 'rgba8' })
  }

  quit() { for (const t of [this.block, this.skin]) t.drop(); for (const t of [this.cut, this.cutLate, this.shade, this.rough, this.stone, this.relief, this.grit]) if (t) this.g.freeTarget(t) }

  private crystals(w: number, h: number): Target {
    const { g } = this
    if (this.grit && (this.grit.w !== w || this.grit.h !== h)) { g.freeTarget(this.grit); this.grit = null }
    if (!this.grit) g.quad(g.pass('mm:grit', GRIT_FS), (this.grit = g.target(w, h, [{ format: 'rgba8', nearest: true }, { format: 'rgba8', nearest: true }])), {})
    return this.grit
  }

  /** The block with these cuts in it, and the stone it is made of. */
  private hew({ g, fields, su, comp }: PaintContext, { body, heads }: Studio, cut: Target, at: readonly Rect[] | null) {
    const { block, rough, stone } = this, c = comp as Carved, by = (a: readonly number[] | undefined, n: number, or = 0) => Array.from({ length: n }, (_, i) => a?.[i] ?? or), maps = { uIds: fields.ids, uGuide: fields.guide, uSharp: fields.sharp }
    within(g, rough, at, () => g.quad(g.pass('mm:block', BLOCK_FS), rough, { ...maps, uBody: body.shape, uRise: by(c.rise, 16, 0.9), uShape: body.shape, uStand: by(c.stand, 16), uFur: by(c.fur, 16), uCuts: cut.tex[1]!, uHeads: heads.tex[0]!, uSeed: su.uSeed, uHorizon: su.uHorizon, uBoxes: by(c.boxes, 64) }))
    within(g, block.to, at, () => g.quad(g.pass('mm:slope', SLOPE_FS), block.to, { uBlock: rough.tex[0]!, uBody: body.shape, uCuts: cut.tex[1]! }))
    g.mips(block.to.tex[0]!)
    within(g, stone, at, () => g.quad(g.pass('mm:stone', STONE_FS), stone, { ...maps, uTints: cut.tex[0]!, uBlock: rough.tex[0]! }))
  }

  /** Its surface as one sees it from close by. */
  private dress({ g, fields, su, comp, paint }: PaintContext, { heads, kept }: Studio, at: readonly Rect[] | null) {
    const { skin } = this, grit = this.crystals(paint.w, paint.h)
    within(g, skin.to, at, () => g.quad(g.pass('mm:skin', SKIN_FS), skin.to, { uPx: [1 / paint.w, 1 / paint.h], uUnit: 1000 / paint.w, uIds: fields.ids, uGuide: fields.guide, uSharp: fields.sharp, uBlockMap: this.block.to.tex[0]!, uRelief: this.relief!.tex[0]!, uStone: this.stone.tex[0]!, uInside: this.sawn(kept), uHeads: heads.tex[0]!, uGrit: grit.tex[0]!, uLump: grit.tex[1]!, uSeed: su.uSeed, uHeadE: Array.from({ length: 16 }, (_, i) => (comp as Carved).busts?.find((b) => b.rank === i)?.e ?? 99) }))
  }

  *work(ctx: PaintContext, studio: Studio, patch: Rect | null): Generator<void> {
    const { g, su, scene, comp, paint } = ctx, { body, hand: kit } = studio, { block, skin } = this, at = patch && [patch]
    if (!patch) {
      block.next(1000, 800, studio.atOnce)
      press(g, this.cut, cuts(scene, comp, lookOf('marble')))
      if (this.relief && (this.relief.w !== paint.w || this.relief.h !== paint.h)) { g.freeTarget(this.relief); this.relief = null }
    }
    this.hew(ctx, studio, this.cut, at)
    yield
    const relief = (this.relief ??= g.target(paint.w, paint.h, ['rg16f'])), tools = kit.brushes('michelangelo:tools', TOOLS_GLSL, 7), strokes = kit.strokeProgram('michelangelo:tools', TOOL_STROKES), more = { uBlockMap: block.to.tex[0]!, uShape: body.shape }
    kit.strokes(strokes, paint, { cols: 56, rows: 45, size: [66, 50], pass: 1, segments: 2, brushes: tools }, su, more)
    kit.strokes(strokes, paint, { cols: 80, rows: 64, size: [21, 11], pass: 0, segments: 2, brushes: tools }, su, more)
    kit.strokes(strokes, paint, { cols: 54, rows: 43, size: [34, 13], pass: 2, segments: 3, brushes: tools }, su, more)
    inside(g, paint, patch, () => kit.flush())
    blend(g, [paint.tex[1]!], relief, 1, at)
    if (!patch) skin.next(paint.w, paint.h, studio.atOnce)
    this.dress(ctx, studio, at)
  }

  paint(ctx: PaintContext, studio: Studio) {
    const { g, su, scene, out, paint } = ctx, { patch, redo, k, trail } = studio, { block, skin } = this
    if (patch) all(this.work(ctx, studio, patch))
    if (redo.length) {
      blend(g, this.cut.tex, this.cutLate, 1, redo, 6)
      press(g, this.cutLate, studio.late as Cut[], ctx.morph, true)
      this.hew(ctx, studio, this.cutLate, redo)
      this.dress(ctx, studio, redo)
    }
    for (const t of [block, skin]) { t.step(k); t.jump(trail) }
    if (block.moving && k) g.mips(block.tex[0]!)
    const [x, y, z] = scene.key, swing = SWING * Math.sin((su.uTime / PERIOD) * Math.PI * 2), co = Math.cos(swing), si = Math.sin(swing), rake = [x * co - y * si, x * si + y * co, z * 0.66]
    g.quad(g.pass('mm:shade', SHADE_FS), this.shade, { uBlockMap: block.tex[0]!, uRake: rake })
    g.mips(this.shade.tex[0]!)
    g.quad(g.pass('mm:light', LIGHT_FS), out, { ...su, uUnit: 1000 / paint.w, uSkin: skin.tex[0]!, uTint: skin.tex[1]!, uBlockMap: block.tex[0]!, uShade: this.shade.tex[0]!, uRake: rake, uFocus: studio.focus.slice(0, 4), uBare: studio.focus[4]! })
  }

  private sawn(kept: Studio['kept']): Tex {
    if (!kept.slab) {
      const { g } = this, { gl } = g, slab = (kept.slab = g.target(1600, 1280, [{ format: 'rgba8', mips: true }]))
      gl.bindTexture(gl.TEXTURE_2D, slab.tex[0]!.id)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.MIRRORED_REPEAT)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.MIRRORED_REPEAT)
      g.quad(g.pass('mm:quarry', QUARRY_FS), slab, {})
      g.mips(slab.tex[0]!)
    }
    return kept.slab.tex[0]!
  }
}
