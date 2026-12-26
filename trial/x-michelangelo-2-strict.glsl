#version 300 es
out vec2 uv; out vec2 p;
uniform float uFlip;
void main(){
  vec2 c = vec2(float((gl_VertexID & 1) << 2), float((gl_VertexID & 2) << 1));
  uv = c * 0.5; p = uv * vec2(1000.0, 800.0);
  vec2 q = c - 1.0;
  gl_Position = vec4(q.x, uFlip > 0.5 ? -q.y : q.y, 0.0, 1.0);
}
//////////
#version 300 es
precision highp float; precision highp int; precision highp sampler2D; precision highp sampler2DArray;
#define PI 3.14159265359
const vec2 BOARD = vec2(1000.0, 800.0);
float ramp_(float a, float b, float x){ x = clamp((x - a) / (b - a), 0.0, 1.0); return x * x * (3.0 - 2.0 * x); }
vec2 ramp_(float a, float b, vec2 x){ x = clamp((x - a) / (b - a), 0.0, 1.0); return x * x * (3.0 - 2.0 * x); }
vec3 ramp_(float a, float b, vec3 x){ x = clamp((x - a) / (b - a), 0.0, 1.0); return x * x * (3.0 - 2.0 * x); }
vec4 ramp_(float a, float b, vec4 x){ x = clamp((x - a) / (b - a), 0.0, 1.0); return x * x * (3.0 - 2.0 * x); }
vec2 ramp_(vec2 a, vec2 b, vec2 x){ x = clamp((x - a) / (b - a), 0.0, 1.0); return x * x * (3.0 - 2.0 * x); }
vec3 ramp_(vec3 a, vec3 b, vec3 x){ x = clamp((x - a) / (b - a), 0.0, 1.0); return x * x * (3.0 - 2.0 * x); }
vec4 ramp_(vec4 a, vec4 b, vec4 x){ x = clamp((x - a) / (b - a), 0.0, 1.0); return x * x * (3.0 - 2.0 * x); }
float power_(float x, float y){ return pow(abs(x), y); }
vec2 power_(vec2 x, vec2 y){ return pow(abs(x), y); }
vec3 power_(vec3 x, vec3 y){ return pow(abs(x), y); }
vec4 power_(vec4 x, vec4 y){ return pow(abs(x), y); }
vec2 unit_(vec2 v){ float l = dot(v, v); return l > 0.0 ? v * inversesqrt(l) : vec2(0.0); }
vec3 unit_(vec3 v){ float l = dot(v, v); return l > 0.0 ? v * inversesqrt(l) : vec3(0.0); }
vec4 unit_(vec4 v){ float l = dot(v, v); return l > 0.0 ? v * inversesqrt(l) : vec4(0.0); }
#define smoothstep(a, b, x) ramp_(a, b, x)
#define pow(x, y) power_(x, y)
#define normalize(v) unit_(v)

uint pcg(uint v){ uint s = v * 747796405u + 2891336453u; uint w = ((s >> ((s >> 28u) + 4u)) ^ s) * 277803737u; return (w >> 22u) ^ w; }
float u01(uint h){ return float(h >> 8u) / 16777216.0; }
/* four random numbers from one seed */
vec4 rnd4(uint n){ uint a = pcg(n), b = pcg(a + 0x9e3779b9u), c = pcg(b + 0x7f4a7c15u), d = pcg(c + 0x94d049bbu); return vec4(u01(a), u01(b), u01(c), u01(d)); }
float hash2(ivec2 c, uint s){ return u01(pcg(uint(c.x) + pcg(uint(c.y) + pcg(s)))); }
/* value noise, smooth, 0..1 */
float vnoise(vec2 x, uint s){
  ivec2 i = ivec2(floor(x)); vec2 f = fract(x); f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  return mix(mix(hash2(i, s), hash2(i + ivec2(1, 0), s), f.x), mix(hash2(i + ivec2(0, 1), s), hash2(i + ivec2(1, 1), s), f.x), f.y);
}
float vnoise(vec2 x){ return vnoise(x, 0u); }
float fbm(vec2 x, int oct){ float a = 0.5, r = 0.0, n = 0.0; for (int i = 0; i < oct; i++) { r += a * vnoise(x, uint(i) * 17u + 3u); n += a; a *= 0.5; x = mat2(1.6, 1.2, -1.2, 1.6) * x; } return r / n; }

vec3 toLinear(vec3 c){ return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(0.04045, c)); }
vec3 toSRGB(vec3 c){ c = clamp(c, 0.0, 1.0); return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
/* sRGB <-> OKLab: mix, shade and jitter paint here, never in RGB */
vec3 toLab(vec3 srgb){
  vec3 c = toLinear(srgb);
  vec3 l = vec3(dot(c, vec3(0.4122214708, 0.5363325363, 0.0514459929)), dot(c, vec3(0.2119034982, 0.6806995451, 0.1073969566)), dot(c, vec3(0.0883024619, 0.2817188376, 0.6299787005)));
  l = pow(max(l, 0.0), vec3(1.0 / 3.0));
  return vec3(dot(l, vec3(0.2104542553, 0.7936177850, -0.0040720468)), dot(l, vec3(1.9779984951, -2.4285922050, 0.4505937099)), dot(l, vec3(0.0259040371, 0.7827717662, -0.8086757660)));
}
vec3 fromLab(vec3 L){
  vec3 l = vec3(L.x + 0.3963377774 * L.y + 0.2158037573 * L.z, L.x - 0.1055613458 * L.y - 0.0638541728 * L.z, L.x - 0.0894841775 * L.y - 1.2914855480 * L.z);
  l = l * l * l;
  return toSRGB(vec3(dot(l, vec3(4.0767416621, -3.3077115913, 0.2309699292)), dot(l, vec3(-1.2684380046, 2.6097574011, -0.3413193965)), dot(l, vec3(-0.0041960863, -0.7034186147, 1.7076147010))));
}
/* turn the hue of a Lab colour by a radians and scale its chroma */
vec3 hueShift(vec3 L, float a, float k){ float c = cos(a), s = sin(a); return vec3(L.x, k * vec2(c * L.y - s * L.z, s * L.y + c * L.z)); }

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

in vec2 uv; in vec2 p; uniform sampler2D uBody, uShape, uCuts, uHeads; uniform float uSeed, uHorizon, uRise[16], uStand[16], uFur[16]; uniform vec4 uBoxes[16]; out vec4 o;
bool shelf(ivec2 q){ Cell k = cellAt(q); return k.vol > 0.5 || k.swell > 0.5; }
void inner_(){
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
}
void main(){ inner_(); if (isnan(o.x)) o.x = 0.0; }
