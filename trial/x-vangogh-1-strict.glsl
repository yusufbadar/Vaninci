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

vec4 brush(vec2 uv, int layer){
  uint s = uint(layer) * 37u + 5u; vec4 r = rnd4(s), z = rnd4(s + 400u); float u = uv.x, v = uv.y * 2.0 - 1.0;
  bool dab = layer >= 6 && layer < 9, line = layer == 9 || layer == 10, pen = layer >= 11 && layer < 14, fat = layer >= 14 && layer < 19, pat = layer >= 19;
  /* All noise is asked for in two loops: a driver writes out every call it meets, and thirty of them took it a third longer to build this. The
     loops end by the layer, though that never changes a thing, or it would write them out as well.
     a, along the stroke: 0 1 its middle, 2 3 its width, 4 how buttery the paint is, 5 to 7 where the three grooves wander, 8 to 10 where they show */
  vec4 k[3]; for (int i = 0; i < 3; i++) k[i] = rnd4(s + 900u + uint(i));
  float a[11]; for (int i = 0; i < min(11, layer + 11); i++) {
    vec2 f = i == 0 ? vec2(1.4, r.x * 9.0) : i == 1 ? vec2(4.0, 0.0) : i == 2 ? vec2(pat ? 2.0 : line ? 3.0 : pen ? 4.0 : 2.6, 0.0) : i == 3 ? vec2(9.0, 0.0) : i == 4 ? vec2(3.0, 70.0) : i < 8 ? vec2(2.0, k[i - 5].z * 20.0) : vec2(3.0, k[i - 8].w * 30.0);
    a[i] = n1(u * f.x + f.y, s + (i == 1 ? 1u : i == 2 ? 2u : i == 3 ? 12u : i == 4 ? 10u : i > 7 ? 11u : 0u));
  }
  /* a hand is never straight: the middle wanders, the width swells and gives */
  float mid = (dab ? 0.10 : 0.22) * (a[0] - 0.5) + 0.07 * (a[1] - 0.5);
  float w = 0.84 - 0.16 * a[2] - 0.06 * a[3] - (dab ? 0.0 : 0.42 * r.y * smoothstep(0.45, 1.0, u) + 0.30 * r.z * (1.0 - smoothstep(0.0, 0.3, u)));
  if (dab) w *= sqrt(max(1.0 - pow(abs(u * 1.96 - 0.98), 2.6), 0.0)) + 0.02;
  /* he pressed, pulled and turned out of the stroke: full at the start, a tail that leaves along one side */
  if (fat) { w = 0.92 - 0.10 * a[2] - mix(0.10, 0.70, r.y) * smoothstep(0.30, 1.0, u) - mix(0.04, 0.46, r.z) * (1.0 - smoothstep(0.0, 0.34, u)); mid = (z.y < 0.5 ? -1.0 : 1.0) * (0.35 + 0.65 * z.z) * (0.92 - w); }
  if (pat) { w = 0.95 - 0.10 * a[2] - 0.16 * r.y * smoothstep(0.7, 1.0, u); mid *= 0.35; }
  if (line) w = (0.92 - 0.14 * a[2]) * (0.50 + 0.50 * pow(sin(PI * clamp(u * 0.94 + 0.05, 0.0, 1.0)), 0.55));
  if (pen) w = (0.86 - 0.16 * a[2]) * (layer == 11 ? mix(0.55, 1.0, smoothstep(0.0, 0.5, u)) : layer == 12 ? mix(1.0, 0.45, smoothstep(0.4, 1.0, u)) : 1.0) * sqrt(max(1.0 - pow(abs(u * 2.0 - 1.0), mix(4.0, 14.0, r.w)), 0.0)) + 0.001; /* a cut reed leaves round ends */
  float q = (v - mid * (pen ? 0.4 : 1.0)) / w;
  /* b, across it: 0 1 2 the hairs, coarse to fine, 3 the edge, 4 what stands up along it, 5 the lip, 6 the second colour, 7 scratches, or paint from below */
  float far = q > 0.0 ? 40.0 : 0.0, b[8]; for (int i = 0; i < min(8, layer + 8); i++) {
    uint g = s + (i < 3 ? uint(i) + 3u : i == 3 ? 9u : i == 4 ? (pat || fat ? 22u : 6u) : i == 5 ? 7u : i == 6 ? 8u : pat ? 5u : fat ? 23u : 13u);
    vec2 x = i == 0 ? vec2(u * 1.3, q * 3.4 + 20.0) : i == 1 ? vec2(u * 2.0 + b[0], q * 9.0 + 40.0) : i == 2 ? vec2(u * 4.0, q * 25.0 + 80.0)
      : i == 3 ? vec2(u * (pat ? 9.0 : 7.0) + far, float(g) * 1.7) : i == 4 ? vec2(u * (pen ? 22.0 : pat ? 4.0 : fat ? 5.0 : 6.0) + (pen ? 0.0 : pat || fat ? far : far * 0.75), float(g) * 1.7) : i == 5 ? vec2(q * 2.5 + 50.0, float(g) * 1.7)
      : i == 6 ? vec2(u * (fat ? 0.9 : 0.8) + (fat ? 0.0 : 4.0), q * (fat ? 1.9 : 2.6) + z.x * 6.0 + 60.0) : pat ? vec2(u * 1.8, q * 24.0 + 80.0) : fat ? vec2(u * 1.2 + 3.0, q * 5.0 + 70.0) : vec2(u * 1.1 + 9.0, q * 6.5 + 120.0);
    b[i] = vnoise(x, g);
  }
  float t1 = b[0], t2 = b[1], t3 = b[2], hair = 0.46 * t1 + 0.32 * t2 + 0.22 * t3;
  if (pen) {
    float edge = 1.0 - smoothstep(0.80, 1.0, abs(q) + 0.10 * (b[4] - 0.5)), cap = smoothstep(0.0, 0.03, u - 0.02 * q * q) * (1.0 - smoothstep(0.955, 0.985, u + 0.02 * q * q));
    /* ink gathers where the nib rests and along the wet edge */
    float pool = 0.55 * smoothstep(0.55, 0.92, abs(q)) + 0.75 * smoothstep(0.66, 0.92, u) * r.x + 0.35 * (1.0 - smoothstep(0.0, 0.12, u)) + 0.40 * (t1 - 0.5);
    return vec4(edge * cap * (0.86 + 0.14 * t2), 0.2, clamp(pool, 0.0, 1.0), 1.0 - 0.80 * clamp(pool, 0.0, 1.0));
  }
  if (pat) { /* a flat brush drawn once over a wall: the paint lies smooth as enamel, scratched by the hairs; what they pushed aside stands up at the edges and the end, sharp as a fold */
    float body = 1.0 - smoothstep(0.88, 0.99, abs(q) + 0.18 * (b[3] - 0.5) + 0.06 * (t3 - 0.5));
    float leave = 0.975 - 0.08 * r.w * t2 - 0.07 * q * q, load = body * smoothstep(0.0, 0.03, u - 0.04 * q * q - 0.02 * t2) * (1.0 - smoothstep(leave - 0.03, leave, u)) * (0.84 + 0.16 * t1);
    float fold = exp(-pow((abs(q) - 0.85) / 0.055, 2.0)) * smoothstep(0.38, 0.72, b[4]), lip = smoothstep(leave - 0.10, leave - 0.05, u) * smoothstep(0.30, 0.65, t2), hairs = smoothstep(0.40, 0.80, b[7]) * (0.35 + 0.65 * t1);
    return vec4(load, clamp(0.12 + 0.44 * hairs + 0.85 * fold + 0.80 * lip, 0.0, 1.0) * smoothstep(0.03, 0.30, load), clamp(1.3 * (t1 - 0.25), 0.0, 1.0), 0.0);
  }
  if (fat) { /* stiff paint off a loaded flat brush: the body lies flat and scratched, what the hairs pushed aside stands up along the edges and where the brush was lifted */
    float body = 1.0 - smoothstep(0.80, 1.0, abs(q) + 0.34 * (t2 - 0.5) * smoothstep(0.1, 0.9, u) + 0.20 * (b[3] - 0.5));
    float head = smoothstep(0.0, 0.07, u - 0.05 * q * q - 0.05 * t2), leave = 0.96 - 0.30 * r.w * t2 - 0.05 * q * q, tail = 1.0 - smoothstep(leave - 0.10, leave, u), dryer = smoothstep(0.45, 1.0, u);
    float scratch = b[7], high = q > 0.0 ? r.x : 1.0 - r.x;
    float edge = exp(-pow((abs(q) - 0.80) / 0.14, 2.0)) * (0.20 + 0.80 * smoothstep(0.35, 0.75, high)) * (0.35 + 0.65 * b[4]), lip = smoothstep(leave - 0.26, leave - 0.10, u) * smoothstep(0.25, 0.7, t1);
    float load = body * head * tail * clamp(0.96 - dryer * (0.25 + 0.75 * (1.0 - scratch)) * 0.75 + 0.10 * (t1 - 0.5), 0.0, 1.0);
    return vec4(load, clamp(0.32 + 0.34 * (smoothstep(0.25, 0.75, scratch) - 0.5) + 0.12 * (t3 - 0.5) + 0.58 * edge + 0.42 * lip, 0.0, 1.0) * smoothstep(0.03, 0.45, load), clamp(0.70 * smoothstep(0.42, 0.75, b[6]) + 0.40 * (scratch - 0.3), 0.0, 1.0), smoothstep(0.60, 0.85, scratch) * (0.35 + 0.45 * dryer));
  }
  /* the ends are torn hair by hair, the sides run in and out */
  float side = 1.0 - smoothstep(0.62, 1.02, abs(q) + 0.40 * (t2 - 0.5) + 0.22 * (b[3] - 0.5));
  float start = smoothstep(0.0, dab ? 0.12 : 0.05, u - 0.07 * t2 - 0.03 * q * q);
  float stop = 0.99 - (dab ? 0.04 : 0.10 + 0.26 * r.w) * smoothstep(0.25, 0.85, t2) - 0.05 * q * q, end = 1.0 - smoothstep(stop - 0.14, stop, u);
  float load = side * start * end * clamp(0.70 + 1.10 * (hair - 0.5) + 0.26 * (0.65 - u), 0.0, 1.0);
  /* paint is pushed to the sides and piled where the brush stopped; the hairs leave a few deep grooves and many faint ones */
  float rim = smoothstep(0.42, 0.76, abs(q)) * (1.0 - smoothstep(0.80, 1.02, abs(q))) * smoothstep(0.30, 0.75, b[4]);
  float lip = smoothstep(stop - 0.22, stop - 0.08, u) * smoothstep(0.25, 0.7, t1 * 0.6 + 0.4 * b[5]), butter = a[4];
  float cut = 0.0; for (int i = 0; i < 3; i++) cut += (1.0 - smoothstep(0.0, 0.05 + 0.04 * k[i].y, abs(q - (k[i].x * 1.5 - 0.75) - 0.14 * (a[5 + i] - 0.5)))) * smoothstep(0.45, 0.6, a[8 + i]);
  float high = clamp(0.40 + 0.56 * (smoothstep(0.22, 0.78, t1) - 0.5) + mix(0.66, 0.26, butter) * (t2 * 0.6 + t3 * 0.4 - 0.5) + 0.36 * rim + 0.50 * lip - 0.30 * cut, 0.0, 1.0) * smoothstep(0.03, 0.40, load);
  float streak = 0.80 * smoothstep(0.40, 0.74, b[6]) + 0.42 * (t3 - 0.2) * t2 * 2.0;
  float drag = smoothstep(0.50, 0.78, b[7] + 0.20 * (u - 0.4)) * (0.5 + 0.5 * t3);
  if (line) { load = side * smoothstep(0.0, 0.03, u - 0.03 * t2) * (1.0 - smoothstep(0.86 - 0.12 * t2, 1.0 - 0.04 * t2, u)) * clamp(0.62 + 0.8 * (hair - 0.35) + 0.2 * (0.6 - u), 0.0, 1.0); drag *= 0.5; }
  return vec4(load, high, clamp(streak, 0.0, 1.0), drag);
}
void inner_(){ o = brush(uv, uLayer); }
void main(){ inner_(); if (isnan(o.x)) o.x = 0.0; }
