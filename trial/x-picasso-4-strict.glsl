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

uniform sampler2D uMaps, uTable; uniform float uCold;
struct Shape { vec3 lab, under; vec2 dir; float rough, thick, seed; int skin; };
Shape shapeOf(float id, vec2 p){
  int x = int(id + 0.5); vec4 a = texelFetch(uTable, ivec2(x, 0), 0), b = texelFetch(uTable, ivec2(x, 1), 0), c = texelFetch(uTable, ivec2(x, 2), 0), g = texelFetch(uTable, ivec2(x, 3), 0), d = texelFetch(uTable, ivec2(x, 4), 0);
  Shape s; s.lab = a.rgb; s.rough = a.a; s.under = b.rgb; s.thick = b.a; s.seed = c.a; s.dir = d.xy; s.skin = int(d.z + 0.5);
  if (d.w > 0.5) { vec2 e = (g.zw - g.xy) * 1000.0; float t = clamp(dot(p - g.xy * 1000.0, e) / max(dot(e, e), 1e-3), 0.0, 1.0); if (d.w > 1.5) { float w = d.w - 1.0, l = length(e); t = (1.0 - exp(-t * l / w)) / (1.0 - exp(-l / w)); /* from warm umber to a pale edge he goes through cold grey */ s.lab.yz -= uCold * 4.0 * t * (1.0 - t) * vec2(0.0030, 0.0110) * smoothstep(0.85, 0.45, c.r); } s.lab = mix(s.lab, c.rgb, t); }
  vec4 h = texelFetch(uTable, ivec2(x, 5), 0); if (h.w > 0.0) { float k = exp(-max(dot(p, h.xy) - h.z, 0.0) / 17.0); s.lab.x = max(s.lab.x - h.w * k, min(s.lab.x, 0.20)); s.lab.yz *= 1.0 - 0.5 * k; }
  return s;
}
/* a coat of paint is never quite even: broad clouds of thicker and thinner colour */
float cloud(vec2 p, float seed){ uint k = uint(seed * 4096.0); return (vnoise(p * 0.009, k) - 0.5) + 0.6 * (vnoise(p * 0.027, k + 9u) - 0.5) + 0.3 * (vnoise(p * 0.08, k + 10u) - 0.5); }
/* hairs of the brush, drawn out along its run, bending a little and lifted now and then */
float drag(vec2 p, vec2 d, uint k){
  vec2 q = vec2(dot(p, d), dot(p, vec2(-d.y, d.x))); q.y += 7.0 * (vnoise(q * vec2(0.012, 0.02), k + 21u) - 0.5) + 2.0 * (vnoise(q * vec2(0.03, 0.06), k + 22u) - 0.5);
  float broad = vnoise(q * vec2(0.016, 0.11), k + 23u), mid = vnoise(q * vec2(0.024, 0.34), k + 24u), fine_ = vnoise(q * vec2(0.05, 0.95), k + 25u);
  return 0.45 * broad + 0.33 * mid + 0.22 * fine_ - 0.5;
}

in vec2 uv; in vec2 p; uniform float uUnit, uDrag; layout(location=0) out vec4 oC; layout(location=1) out vec4 oH;
vec3 coat(float id, vec2 m, out float thick){
  Shape s = shapeOf(id, p); uint k = uint(s.seed * 4096.0); vec3 c = s.lab; float cl = cloud(p, s.seed), h = drag(p, s.dir, k), r = (0.45 + 0.75 * s.rough) * (s.skin == 1 ? 0.35 : s.skin == 3 ? 0.6 : 0.8);
  /* thicker is a touch lighter; where it is thin the colour below breathes through */
  c.x += (0.060 * cl + 0.075 * h * uDrag) * r * (0.55 + 0.6 * c.x); c.yz *= 1.0 + 0.16 * cl; float bare = smoothstep(0.20, 0.42, -(cl * 0.55 + h * 0.85)) * s.rough; c = mix(c, s.under, 0.30 * bare);
  thick = 0.26 + 0.24 * s.thick + 0.55 * h * uDrag;
  /* the ground shows in broken threads where two coats do not quite meet */
  float w = 2.2 * smoothstep(0.46, 0.80, vnoise(p * 0.045, k + 3u) * 0.7 + vnoise(p * 0.19, k + 4u) * 0.3) - 0.25;
  float seam = 1.0 - smoothstep(w - 0.7, w + 0.5, m.y); c = mix(c, s.under, seam * 0.8); thick *= 1.0 - 0.6 * seam;
  return c;
}
void inner_(){
  ivec2 at = ivec2(gl_FragCoord.xy), top = textureSize(uMaps, 0) - 1; vec2 m = texelFetch(uMaps, at, 0).rg; float thick, t2, px = m.y / uUnit;
  vec3 c = coat(m.x, m, thick);
  /* the map knows the edge to a fraction of a pixel, so one glance at the neighbours is all the antialiasing needed */
  if (px < 0.75) {
    vec3 sum = vec3(0.0); float n = 0.0;
    for (int i = 0; i < 4; i++) { ivec2 o = i == 0 ? ivec2(1, 0) : i == 1 ? ivec2(-1, 0) : i == 2 ? ivec2(0, 1) : ivec2(0, -1); vec2 k = texelFetch(uMaps, clamp(at + o, ivec2(0), top), 0).rg; if (abs(k.x - m.x) > 0.5) { sum += coat(k.x, vec2(k.x, 0.0), t2); n += 1.0; } }
    if (n > 0.0) c = mix(c, sum / n, clamp(0.5 - px * 0.67, 0.0, 0.5));
  }
  oC = vec4(fromLab(c), 1.0); oH = vec4(clamp(thick, 0.0, 1.0), 0.20, 0.0, 1.0);
}
void main(){ inner_(); if (isnan(oC.x)) oC.x = 0.0; }
