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

vec2 dbl(vec2 d){ return vec2(d.x * d.x - d.y * d.y, 2.0 * d.x * d.y); }
vec2 half_(vec2 q){ float m = length(q); if (m < 1e-5) return vec2(1.0, 0.0); q /= m; return q.x < -0.9995 ? vec2(0.0, 1.0) : normalize(vec2(1.0 + q.x, q.y)); }
vec2 rot(vec2 d, float a){ float c = cos(a), s = sin(a); return vec2(c * d.x - s * d.y, s * d.x + c * d.y); }

uniform float uTime, uNight, uHorizon, uSeed, uImagination;
uniform vec3 uKey;                 /* direction light comes from; y down, z to the viewer */
uniform vec4 uLights[12];  /* x, y, r, kind: 0 sun, 1 moon, 2 star, 3 lamp */
uniform int uLightCount;

in vec2 uv; in vec2 p; uniform sampler2D uT, uIdMap, uForm; out vec4 o;


struct Eddy { vec2 a, b, c; float R, pitch; };
float skyTall(){ return clamp(uHorizon, 170.0, 640.0); }
/* two hooks, like a yin-yang; strokes wind into both (research, section 5) */
vec2 whirl(vec2 p, Eddy e){
  vec2 a = normalize(p - e.a + 1e-3), b = normalize(p - e.b + 1e-3), z = vec2(a.x * b.x - a.y * b.y, a.x * b.y + a.y * b.x);
  float t = PI + 2.0 * e.pitch, r = length(p - e.c) / e.R; return exp(-r * r * r * r) * vec2(z.x * cos(t) - z.y * sin(t), z.x * sin(t) + z.y * cos(t));
}
Eddy eddyAt(vec2 c, float turn, float hooks, float R, float pitch){ vec2 h = hooks * vec2(cos(turn), sin(turn)); return Eddy(c - h, c + h, c, R, pitch); }
/* No two skies alike. x: which way the wave runs; y: 0 one great whirl, 1 a bank of clouds that comes rolling, 2 nothing but
   wind. Night keeps its whirl. */
vec2 weather(){ vec4 r = rnd4(uint(uSeed) * 7u + 77u); return vec2(r.x < 0.5 ? -1.0 : 1.0, uNight > 0.5 || r.y < 0.44 ? 0.0 : r.y < 0.74 ? 1.0 : 2.0); }
/* the two eddies of a sky: a great one clear of the sun or moon, and its smaller echo below and to one side. Both at once: a driver
   writes a function out wherever it is called, and this one stood in every shader four times */
void skyEddies(vec2 w, out Eddy a, out Eddy b){
  vec4 r = rnd4(uint(uSeed) * 7u + 5u); float H = skyTall(), k = clamp(H / 520.0, 0.42, 1.05);
  vec2 c = vec2(mix(340.0, 660.0, r.x), H * mix(0.37, 0.55, r.y));
  for (int j = 0; j < uLightCount; j++) if (uLights[j].w < 1.5) { float d = c.x - uLights[j].x, need = 330.0; if (abs(d) < need) c.x = uLights[j].x + (uLights[j].x < 500.0 ? need : -need); }
  float turn = mix(0.2, 0.9, r.z), side = c.x < 500.0 ? 1.0 : -1.0; if (w.x < 0.0) turn = PI - turn;
  bool bank = w.y > 0.5; a = eddyAt(c, turn, (bank ? 25.0 : 40.0) * k, (bank ? 122.0 : 190.0) * k, 0.33 * w.x);
  b = eddyAt(c + (bank ? vec2(side * mix(235.0, 330.0, r.w), H * mix(-0.10, 0.12, r.z)) : k * vec2(side * mix(196.0, 250.0, r.z), mix(-60.0, 104.0, r.w))), bank ? turn + 0.3 : mix(-0.6, 0.6, r.w), (bank ? 17.0 : 15.0) * k, (bank ? mix(74.0, 104.0, r.x) : mix(96.0, 124.0, r.x)) * k, (bank ? 0.33 : 0.20) * w.x);
}
/* the stream: y of its middle and its slope. It crests over the great eddy, e. */
vec2 stream(float x, vec2 k, Eddy e){
  vec4 r = rnd4(uint(uSeed) * 7u + 31u); float H = skyTall(), d = x - e.c.x;
  if (k.y > 1.5) { float w = mix(0.0085, 0.0120, r.x), a = 0.045 * H, tilt = k.x * mix(0.08, 0.17, r.z); return vec2(e.c.y + tilt * d + a * sin(d * w + r.y * 6.0), tilt + a * w * cos(d * w + r.y * 6.0)); }
  if (k.y > 0.5) { /* rolls of unequal length and height: the phase itself drifts */
    float w = mix(0.0165, 0.0215, r.x), q = 0.0062, u = d * w + 0.95 * sin(d * q + r.y * 6.0), du = w + 0.95 * q * cos(d * q + r.y * 6.0), g = 0.0048, a = H * (0.080 + 0.035 * sin(d * g + r.z * 6.0)), da = H * 0.035 * g * cos(d * g + r.z * 6.0);
    return vec2(e.c.y + a * (0.35 - cos(u)), da * (0.35 - cos(u)) + a * du * sin(u)); }
  float A = 0.19 * H, w = mix(0.0056, 0.0070, r.x), u = d * w * k.x;
  return vec2(e.c.y + A * (0.35 - cos(u)) + 0.05 * H * sin(u * 2.1 + r.y * 6.0), k.x * (A * w * sin(u) + 0.105 * H * w * cos(u * 2.1 + r.y * 6.0)));
}

vec3 sky(vec2 p){
  float H = skyTall(); vec2 w = weather(); Eddy a, b; skyEddies(w, a, b); vec2 s = stream(p.x, w, a); float d = (p.y - s.x) / H;
  float run = exp(-pow(d / 0.17, 2.0)), below = exp(-pow((d - 0.30) / 0.17, 2.0));
  vec2 V = 0.24 * vec2(1.0, 0.0) + 1.25 * run * dbl(normalize(vec2(1.0, s.y * 1.35))) + 0.6 * below * dbl(normalize(vec2(1.0, -s.y * 0.8)));
  float kind = w.y, curl = kind > 1.5 ? 0.0 : 1.0; V += curl * (1.7 * whirl(p, a) + (H > 300.0 || kind > 0.5 ? 1.25 : 0.0) * whirl(p, b));
  float ra = length(p - a.c) / a.R, rb = length(p - b.c) / b.R;
  float light = 0.95 * exp(-pow(d / 0.115, 2.0)) + curl * (0.85 * exp(-ra * ra * 2.4) + 0.75 * exp(-rb * rb * 2.4)) + 0.35 * below;
  for (int i = 0; i < uLightCount; i++) {
    vec4 l = uLights[i]; vec2 q = p - l.xy; float m = length(q) + 1e-3, pull = 4.0 * exp(-pow(m / (l.z * (l.w > 1.5 ? 2.6 : 3.3) + (l.w > 1.5 ? 20.0 : 46.0)), 4.0));
    V += pull * dbl(vec2(-q.y, q.x) / m);
  }
  return vec3(V, light);
}
vec3 ground(vec2 p){
  float ph = uSeed * 1.7, warp = 5.0 * vnoise(p / vec2(330.0, 420.0), 51u), sway = sin(p.y * 0.026 + p.x * 0.0075 + warp + ph), a = 1.5 + 1.05 * sway + 0.45 * (vnoise(p / vec2(150.0, 210.0), 52u) - 0.5);
  vec2 V = dbl(vec2(cos(a), sin(a))); float light = 0.35 + 0.35 * sin(p.x * 0.020 + 1.4 * sway + warp);
  for (int i = 0; i < 7; i++) {
    vec4 r = rnd4(uint(uSeed) * 13u + uint(i) * 57u + 3u), z = rnd4(uint(uSeed) * 13u + uint(i) * 57u + 1009u); int k = (i * 5) % 12;
    vec2 c = (vec2(float(k % 4), float(k / 4)) + 0.5 + (r.xy - 0.5) * 0.8) * vec2(250.0, 267.0); float R = mix(52.0, 122.0, r.z * r.z);
    Eddy e = eddyAt(c, r.w * PI, R * 0.2, R, (z.y < 0.5 ? 1.0 : -1.0) * mix(0.16, 0.36, z.z)); V += 2.2 * whirl(p, e); float m = length(p - c) / R; light += 0.5 * exp(-m * m * 2.0);
  }
  return vec3(V, light);
}
vec2 at(float a){ return vec2(cos(a), sin(a)); }
vec2 wayOf(vec3 v){ return at(0.5 * atan(v.y, v.x)) * (1.0 + clamp(v.z, 0.0, 2.8)); }
vec2 ambient(vec2 p, int mat){
  if (mat <= 3) return wayOf(mat == 0 ? ground(p) : sky(p));
  float d = clamp((p.y - uHorizon) / max(800.0 - uHorizon, 1.0), 0.0, 1.0), n = vnoise(p / vec2(170.0, 96.0) + uSeed, 21u), m = vnoise(p / vec2(58.0, 38.0), 22u);
  if (mat == 4) return vec2(1.0, 0.10 * sin(p.x * 0.014 + p.y * 0.031 + uSeed));
  if (mat == 5) { vec2 r = normalize(p - vec2(500.0 + 300.0 * (fract(uSeed * 0.37) - 0.5), uHorizon - 70.0)); return normalize(mix(vec2(1.0, 0.0), r * sign(r.x + 1e-3), 0.25 + 0.5 * d) + 0.4 * vec2(0.0, m - 0.5)); }
  /* wheat: short and nearly level far off, tall and steep in front, in patches that lean together */
  if (mat == 6) return at(-mix(0.28, 1.22, smoothstep(0.04, 0.42, d)) + (n - 0.5) * mix(0.9, 1.5, d) + 0.35 * (m - 0.5));
  if (mat == 7) { /* leaves lie like scales: arcs over the middle of each clump */
    vec2 g = p / vec2(54.0, 42.0); g.x += 0.5 * mod(floor(g.y), 2.0); vec2 c = floor(g), k = vec2(hash2(ivec2(c), 31u), hash2(ivec2(c), 32u)), q = fract(g) - vec2(0.35 + 0.3 * k.x, 0.95 + 0.3 * k.y); return vec2(-q.y, q.x) / max(length(q), 1e-3); }
  if (mat == 8) return at((n > 0.5 ? 0.85 : -0.85) + 0.5 * (m - 0.5));
  if (mat == 9) return at(hash2(ivec2(floor(p / vec2(64.0, 46.0))), 8u) < 0.72 ? 0.02 : 1.55);
  if (mat == 10) return at(0.03 + 0.10 * (n - 0.5));
  if (mat == 11) return at(1.40 + 0.9 * (n - 0.5) + 0.3 * (m - 0.5));
  if (mat == 12) return at(1.30 + 0.9 * (n - 0.5));
  if (mat == 15) return at(0.04);
  return at(0.55 + 0.8 * (n - 0.5));
}
void inner_(){
  vec4 a = texture(uT, uv); float w = clamp(a.z, 0.0, 1.0);
  int mat = int(texture(uIdMap, uv).r * 255.0 + 0.5);
  vec2 amb = ambient(p, mat); float am = length(amb); amb = am > 1e-4 ? dbl(amb / am) : vec2(1.0, 0.0);
  float keep = smoothstep(0.0, 0.85, w);
  vec2 d = (w > 1e-3 ? a.xy / max(a.z, 1e-3) : vec2(0.0)) * keep + amb * (1.0 - keep);
  float m = length(d); o = vec4(m > 1e-4 ? d / m : amb, w, clamp(am, 0.0, 4.0));
}
void main(){ inner_(); if (isnan(o.x)) o.x = 0.0; }
