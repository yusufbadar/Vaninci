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

in vec2 uv; uniform int uLayer; out vec4 o;
float n1(float x, uint s){ return vnoise(vec2(x, float(s) * 1.7), s); }

/* hairs: slow along the stroke, quick across it */
float hairs(float u, float w, float lanes, uint s){ return vnoise(vec2(u * 1.5 + 3.0, w * lanes), s) * 0.6 + vnoise(vec2(u * 3.4, w * lanes * 2.2 + 7.0), s + 9u) * 0.4; }
vec4 brush(vec2 uv, int k){
  uint s = uint(k) * 41u + 17u; float u = uv.x, w = uv.y, v = w * 2.0 - 1.0, load, high, streak;
  if (k == 16) { /* bead: pressed on and pulled off, leaving a crest */
    vec2 q = vec2(u * 2.0 - 1.0, v); float r = length(q) + 0.10 * (vnoise(q * 3.0 + 9.0, s) - 0.5); load = 1.0 - smoothstep(0.62, 0.86, r);
    return vec4(load, load * (0.45 + 0.55 * (1.0 - smoothstep(0.0, 0.7, length(q - vec2(0.25, -0.1))))), 0.3 + 0.5 * vnoise(q * 2.0, s), 1.0);
  }
  if (k == 20) {
    vec2 q = vec2(u * 2.0 - 1.0, v); float r = length(q) + 0.035 * (vnoise(q * 2.2 + 5.0, s) - 0.5), a = dot(q, q) > 0.0 ? atan(q.y, q.x) : 0.0; load = 1.0 - smoothstep(0.84, 0.92, r);
    /* one swirl from the rim to the middle, two and a half times round: the ridge it leaves is a spiral, not a target */
    float wind = fract(r * 2.6 - a / 6.28319 + 0.16 * (vnoise(q * 2.6 + 3.0, s + 2u) - 0.5)), ridge = smoothstep(0.55, 0.92, wind) * (1.0 - smoothstep(0.93, 1.0, wind)), hair = vnoise(vec2(wind * 7.0, a * 1.3 + 9.0), s + 4u);
    return vec4(load, load * (0.24 + (0.20 + 0.12 * hair) * ridge * smoothstep(0.05, 0.25, r) + 0.06 * hair), clamp(0.25 + 0.55 * wind + 0.35 * (hair - 0.5), 0.0, 1.0), 1.0);
  }
  if (k == 15) { /* sable line: swells and thins, runs dry at the end */
    float wide = 0.72 + 0.22 * (n1(u * 5.0, s) - 0.5) - 0.35 * pow(abs(u * 2.0 - 1.0), 6.0), h = hairs(u, w, 3.0, s);
    load = (1.0 - smoothstep(wide - 0.22, wide, abs(v + 0.16 * (n1(u * 3.0, s + 4u) - 0.5)))) * (1.05 - 0.45 * u * h);
    return vec4(clamp(load, 0.0, 1.0), load * (0.35 + 0.4 * h), h, 1.0);
  }
  bool leaf = k >= 17, broad = k >= 12 && !leaf, slab = k == 10 || k == 11, comma = k >= 7 && k <= 9, drag = k >= 4 && k <= 6;
  float lanes = broad ? 17.0 : leaf ? 9.0 : slab ? 11.0 : drag ? 8.0 : comma ? 6.0 : 7.0;
  float sway = (n1(u * 1.6, s) - 0.5) * (slab ? 0.07 : 0.18), h = hairs(u, w + sway * 0.5, lanes, s), h0 = hairs(0.0, w, lanes, s + 3u), h1 = hairs(0.6, w, lanes, s + 5u);
  float vv = abs(v + sway), wide = 0.90 - 0.16 * n1(u * 3.0 + 5.0, s + 1u), start = 0.03, end = 0.97;
  if (comma) { wide = 0.90 * pow(max(sin(PI * pow(max(u * 0.93 + 0.055, 0.0), 0.62)), 0.0), 0.75); vv = abs(v + 0.34 * (u - 0.45) * (float(k - 7) - 0.7)); start = 0.01 + 0.07 * v * v; end = 0.98 - 0.14 * (1.0 - h1); }
  else if (leaf) { wide = 0.98 * pow(max(sin(PI * clamp(u * 0.98 + 0.01, 0.0, 1.0)), 0.0), 0.42) * (0.72 + 0.50 * n1(u * 6.0 + step(0.0, v) * 31.0, s + 1u)); start = 0.0; end = 1.0; }
  else if (slab) { start += 0.045 * h0; end -= 0.09 * (1.0 - h1); wide = 0.93 - 0.08 * n1(u * 4.0, s + 1u); }
  else if (broad) { start += 0.20 * h0; end -= 0.30 * (1.0 - h1); wide = 0.95 - 0.20 * n1(u * 2.0, s + 1u); }
  else if (drag) { start += 0.14 * h0 + 0.05 * v * v; end -= 0.44 * (1.0 - h1); }
  else { start += 0.09 * v * v + 0.06 * h0; end -= 0.08 * v * v + 0.60 * (1.0 - h1) * (1.0 - h1); }
  /* sides and tips thin out over a distance, so that the canvas and not the footprint decides where they stop */
  float side = broad ? 0.42 : leaf ? 0.40 : comma ? 0.30 : slab ? 0.16 : 0.30, tip = broad ? 0.20 : leaf ? 0.05 : drag ? 0.18 : slab ? 0.05 : 0.16;
  float mask = smoothstep(start - 0.012, start + tip * 0.4, u) * (1.0 - smoothstep(end - tip, end, u)) * (1.0 - smoothstep(wide - side, wide, vv));
  /* the brush empties as it goes, and it skips */
  float skip = vnoise(vec2(u * 5.0 + 2.0, w * 3.2), s + 13u) * 0.6 + vnoise(vec2(u * 13.0 + 2.0, w * 4.4), s + 15u) * 0.4 - 0.5;
  float full = drag ? 0.74 - 0.36 * u : broad ? 0.80 - 0.20 * u : leaf ? 0.92 : comma ? 0.96 - 0.24 * u : slab ? 1.0 - 0.18 * u : 0.94 - 0.38 * u * u;
  load = clamp(mask * (full + (h - 0.5) * (drag ? 1.10 : broad ? 0.85 : 0.80) + skip * (drag ? 0.75 : 0.62)), 0.0, 1.0);
  /* a few bold ridges that start and stop, not a comb; the edge is not raised, his paint is dry when it leaves the brush */
  float fine = vnoise(vec2(u * 2.6 + 1.0, w * lanes * 2.4), s + 17u), here = smoothstep(0.35, 0.70, vnoise(vec2(u * 3.6, w * 3.0 + 4.0), s + 19u));
  float ridge = smoothstep(0.52, 0.88, h) * 0.85 * (0.35 + 0.65 * here) + smoothstep(0.58, 0.95, fine) * 0.45 * here, pile = (1.0 - smoothstep(start, start + 0.14, u)) * 0.20 + smoothstep(end - 0.30, end - 0.10, u) * (k < 4 ? 0.26 : 0.0);
  high = clamp(0.14 + 0.70 * ridge + (broad || leaf ? 0.0 : pile) + 0.30 * skip, 0.0, 1.0) * smoothstep(0.0, 0.7, load);
  streak = clamp(0.5 + (h - 0.5) * 1.7 + (vnoise(vec2(u * 1.1, w * 2.6), s + 21u) - 0.5) * 0.9 + skip * 0.5, 0.0, 1.0);
  return vec4(load, high, streak, 1.0);
}
void inner_(){ o = brush(uv, uLayer); }
void main(){ inner_(); if (isnan(o.x)) o.x = 0.0; }
