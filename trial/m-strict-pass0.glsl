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

vec2 dbl(vec2 d){ return vec2(d.x * d.x - d.y * d.y, 2.0 * d.x * d.y); }
vec2 half_(vec2 q){ float m = length(q); if (m < 1e-5) return vec2(1.0, 0.0); q /= m; return q.x < -0.9995 ? vec2(0.0, 1.0) : normalize(vec2(1.0 + q.x, q.y)); }
vec2 rot(vec2 d, float a){ float c = cos(a), s = sin(a); return vec2(c * d.x - s * d.y, s * d.x + c * d.y); }

uniform float uTime, uNight, uHorizon, uSeed, uImagination;
uniform vec3 uKey;                 /* direction light comes from; y down, z to the viewer */
uniform vec4 uLights[12];  /* x, y, r, kind: 0 sun, 1 moon, 2 star, 3 lamp */
uniform int uLightCount;

uniform ivec2 uGrid; uniform uint uStride, uSalt; uniform vec2 uSize; uniform float uJitter, uLod; const int uPass = 0; uniform int uRow;
layout(location=0) out vec4 oAll; vec4 o0, o1, o2, o3;

uniform sampler2D uAlbedo, uFlow, uForm, uGuide, uIds, uMirror;
struct Field { vec2 p; vec3 lab; vec2 dir; float conf; vec3 n; float h, bulge, detail, glow; int mat, part; };
struct Touch {
  vec2 p; float ang, bend, len, wid;  /* board units; angles in radians, y down; bend: turn from middle to end */
  vec3 lab, lab2; float alpha;
  float dry;                          /* 0 wet, fills the weave .. 1 starved, only catches its top */
  float height, brush;
};
/* The visitor's broad sky or meadow. The composer has already mixed its colour into ours, so the band of paint itself
   is looked through: a spot wearing one of these colours is plain sky (w 0) or grass (w 1), and uBehind says what colour. */
uniform sampler2D uInk; uniform vec4 uDaub[6]; uniform int uDaubs; uniform vec3 uBehind[6]; uniform float uRim;
int daubAt(vec2 q){ vec4 k = texelFetch(uInk, ivec2(clamp(q, vec2(0.0), BOARD - 1.0)), 0); if (k.a > 0.03) for (int i = 0; i < uDaubs; i++) if (distance(k.rgb / k.a, uDaub[i].rgb) < 0.03) return int(uDaub[i].w) + 1; return 0; }
vec4 idAt(vec2 q){ vec4 a = texelFetch(uIds, ivec2(clamp(q, vec2(0.0), BOARD - 1.0)), 0); if (uDaubs > 0 && int(a.r * 255.0 + 0.5) == 14) { int d = daubAt(q); if (d > 0) return vec4(d == 1 ? 1.0 : 6.0, 0.0, 0.0, 0.0) / 255.0; } return a; }
vec3 colourAt(vec2 q, float lod){
  if (uDaubs > 0 && int(texelFetch(uIds, ivec2(clamp(q, vec2(0.0), BOARD - 1.0)), 0).r * 255.0 + 0.5) == 14) { int d = daubAt(q); if (d > 0) { int k = d == 1 ? 0 : 3; float t = 2.0 * clamp(d == 1 ? q.y / max(uRim, 1.0) : (q.y - uRim) / max(800.0 - uRim, 1.0), 0.0, 1.0); return toLab(mix(uBehind[k + int(min(t, 1.0))], uBehind[k + 1 + int(min(t, 1.0))], t < 1.0 ? t : t - 1.0)); } }
  return toLab(textureLod(uAlbedo, clamp(q, vec2(0.0), BOARD) / BOARD, lod).rgb);
}
int matAt(vec2 q){ return int(idAt(q).r * 255.0 + 0.5); }
int partAt(vec2 q){ return int(idAt(q).g * 255.0 + 0.5); }


/* the shared noise, the same numbers to the last bit, in three steps instead of twelve: Metal builds a copy for every call, and there are a hundred of them */
uvec2 pcg(uvec2 v){ uvec2 s = v * 747796405u + 2891336453u, w = ((s >> ((s >> 28u) + 4u)) ^ s) * 277803737u; return (w >> 22u) ^ w; }
uvec4 pcg(uvec4 v){ uvec4 s = v * 747796405u + 2891336453u, w = ((s >> ((s >> 28u) + 4u)) ^ s) * 277803737u; return (w >> 22u) ^ w; }
float grain(vec2 x, uint s){
  uvec2 i = uvec2(ivec2(floor(x))); vec2 f = fract(x); f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  vec4 h = vec4(pcg(uvec4(i.x, i.x + 1u, i.x, i.x + 1u) + pcg(uvec2(i.y, i.y + 1u) + pcg(s)).xxyy) >> 8u) / 16777216.0;
  vec2 m = mix(h.xz, h.yw, f.x); return mix(m.x, m.y, f.y);
}
float grain(vec2 x){ return grain(x, 0u); }
/* always n, but the compiler cannot know it: the loop stays a loop instead of being written out n times */
#define TIMES(n) (n + min(uPass, 0))
float strata(vec2 x, int oct){ float a = 0.5, r = 0.0, n = 0.0; for (int i = 0; i < TIMES(oct); i++) { r += a * grain(x, uint(i) * 17u + 3u); n += a; a *= 0.5; x = mat2(1.6, 1.2, -1.2, 1.6) * x; } return r / n; }
#define vnoise grain
#define fbm strata
uniform vec3 uTubes[23]; uniform int uPlace, uMode; uniform float uCloudy, uStorm, uTurn; uniform vec2 uSky, uLuck; /* which stretch of sky hangs over this board, where its patches lie: before and after the first mark, and how far it has turned */
float lucky(vec2 q, uint s){ float a = 0.0; for (int i = uTurn < 1.0 ? 0 : 1; i < 2; i++) { float b = vnoise(q + (i == 0 ? uLuck.x : uLuck.y), s); a = i == 0 || uTurn >= 1.0 ? b : mix(a, b, uTurn); } return a; }
#define C_skyHigh uTubes[0]
#define C_skyLow uTubes[1]
#define C_cloud uTubes[2]
#define C_cloudShade uTubes[3]
#define C_sun uTubes[4]
#define C_sunGlow uTubes[5]
#define C_moon uTubes[6]
#define C_moonGlow uTubes[7]
#define C_water uTubes[8]
#define C_waterLight uTubes[9]
#define C_waterDeep uTubes[10]
#define C_foliage uTubes[11]
#define C_foliageLight uTubes[12]
#define C_foliageDark uTubes[13]
#define C_petal uTubes[14]
#define C_petalAlt uTubes[15]
#define C_pollen uTubes[16]
#define C_shadow uTubes[17]
#define C_hill uTubes[18]
#define C_hillFar uTubes[19]
#define C_ground uTubes[20]
#define C_fruit uTubes[21]
#define C_snow uTubes[22]
const vec2 TOUCH = vec2(0.0, 4.0), DRAG = vec2(4.0, 3.0), COMMA = vec2(7.0, 3.0), LEAF = vec2(17.0, 3.0), SLAB = vec2(10.0, 2.0), SCRUB = vec2(12.0, 3.0);
float lit(vec3 n){ return (dot(n, uKey) - uKey.z) * (uMode == 1 ? 0.35 : 1.0); } /* fog has no light side */
float pick(vec2 range, float r){ return range.x + floor(r * range.y * 0.999); }
float even(float r){ return r * 2.0 - 1.0; }
/* smoothstep downhill, and the way a vector points. With its edges the wrong way round smoothstep is undefined, and so is atan of nothing: some cards take that at its word */
float fall(float a, float b, float x){ return 1.0 - smoothstep(b, a, x); }
float angle(vec2 d){ return dot(d, d) > 0.0 ? atan(d.y, d.x) : 0.0; }
/* A function is built into the shader once for every place that calls it, and the first Monet somebody sees waits for that: 5 s when the clouds stood in here 24 times.
   So what is long is called in one place, in a loop if need be: the noise for broken() before the surfaces part (mood), what happens at the edge of a shape after them (rim, slack) */
vec3 mood; float rim = 0.0, slack = -1.0;
vec3 moodAt(vec2 p){ vec3 q = vec3(vnoise(p * 0.030, 71u), vnoise(p * 0.026, 72u), vnoise(p * 0.034, 73u)) * 2.0 - 1.0; return clamp(q * 1.5, -1.0, 1.0) * 0.62; }
/* he keys land and things lower than a crayon does: a quarter of his daylight pictures lies below L 0.55, hardly a hundredth above 0.88 */
float key_(float L){ return max(0.60 + (L - 0.68) * (L < 0.68 ? 1.35 : 1.12), 0.20 + 0.12 * L); }
vec3 dusk(vec3 c){ return mix(c, vec3(c.x * 0.52, mix(c.yz * 0.55, C_shadow.yz, 0.35)), uNight); }
/* what lies on the palette for grass (measured on the Parasol, 1875: L 0.33 to 0.69, C up to 0.12, five greens, two browns) */
const vec3 EMERALD = vec3(0.470, -0.090, 0.036), SPRING = vec3(0.765, -0.052, 0.128), EARTH = vec3(0.420, 0.040, 0.044), OCHRE = vec3(0.690, 0.014, 0.104);

/* section 5: neighbours differ in lightness first, then hue; amt is the half range of L, C, hue.
   Half of it belongs to the spot, not to the touch: neighbours that agree look wet, strangers look like mosaic. */
vec3 broken(vec3 c, vec3 amt, vec4 r){
  if (uMode == 1) amt.yz *= vec2(0.5, 0.75); /* fog keeps its greys together */
  vec3 q = mood + vec3(even(r.x), even(r.z), even(r.y)) * 0.50;
  float C = length(c.yz), k = max(C + q.y * amt.y, 0.0) / max(C, 1e-3);
  c = hueShift(c, q.z * amt.z, min(k, 3.0)); c.x += q.x * amt.x; return c;
}
/* section 6.3: light is cream, shade is blue; dL -0.10 to -0.19, db a third of it, a unchanged */
vec3 shine(vec3 c, float L, float k){
  float s = clamp(-L * 0.95, 0.0, 1.0), l = clamp(L * 3.0, 0.0, 1.0);
  return c + k * vec3(0.05 * l - 0.15 * s, 0.0, 0.022 * l - 0.052 * s);
}

/* how thick the cloud is: one or two great masses with soft rims and a few crumbs beside them; some boards get heaped clouds, others long veils */
vec2 windAt(vec2 q, float sky){ float h = clamp(q.y / max(uHorizon, 220.0), -0.6, 1.1); vec2 k = mix(vec2(0.0023, 0.0054), vec2(0.0024, 0.0100), fract(sky * 0.618)); return vec2(q.x + uTime * 1.6, q.y) * k * (1.0 + 1.1 * h * abs(h)) + 0.5 * vec2(vnoise(q * 0.007, 21u), vnoise(q * 0.007, 22u)) + vec2(sky, 1.7); }
float heap(vec2 q, float n, float want, float sky){ return n + 0.09 * (vnoise(q * vec2(0.016, 0.034) + sky, 26u) - 0.5) + 0.20 * (min(want, 0.5) - 0.5) + 0.09 * uStorm; }
/* banks of cloud: warm cream above, lilac below, flatter and closer together toward the horizon */
vec3 cloudsOf(vec2 q, vec3 c, float want, float sky){
  float h = clamp(q.y / max(uHorizon, 220.0), -0.6, 1.1), n = 0.0, m = 0.0; vec2 r = vec2(q.x * 0.90 - q.y * 0.42 + uTime * 1.2, q.y * 0.90 + q.x * 0.36);
  vec4 eve = fract(sky * vec4(0.6180, 1.3247, 2.2361, 0.7549) + vec4(0.0, 0.35, 0.70, 0.15)); /* no two evenings alike: how steep, how high and how wide the fire stands, how close the bands */
  vec2 w = uMode == 1 ? vec2(r.x * 0.0030, r.y * 0.0115) + sky : uMode == 2 ? vec2(q.x * 0.0026 + q.y * 0.004 + uTime * 0.002, q.y * mix(0.012, 0.022, eve.w) - q.x * mix(-0.0010, 0.0046, eve.z)) + sky : windAt(q, sky);
  for (int i = uMode == 0 ? 0 : 1; i < 2; i++) { float v = fbm(w + (i == 0 ? vec2(0.07, -0.11) : vec2(0.0)), 4); if (i == 0) m = v; else n = v; }
  if (uMode == 1) { /* fog: broad smears of peach rising to the right, blue-grey settling below */
    float low = vnoise(vec2(q.x * 0.0035, q.y * 0.013) + 3.0, 23u);
    /* measured on the Getty's harbour of 1873: the top fifth nine tenths warm, from there to the middle only an eighth, and cool right beside the sun */
    float top = fall(0.46, 0.16, h + 0.34 * (low - 0.5)), teal = vnoise(q * vec2(0.0038, 0.0072) + 17.0, 27u); vec3 fog = mix(mix(C_skyLow, C_waterLight, 0.40), C_foliage + vec3(0.13, 0.0, 0.0), 0.50 * smoothstep(0.42, 0.68, teal)); fog += vec3(0.016 * even(teal), 0.0, -0.014 * fall(0.55, 0.3, teal));
    c = mix(fog, c, top); c = mix(c, C_cloud + vec3(0.0, 0.010, 0.008), smoothstep(0.42, 0.66, n) * (0.14 + 0.86 * top) * 0.85); c = mix(c, C_cloudShade, 0.55 * fall(0.54, 0.40, n) * fall(1.0, 0.2, h));
    return mix(c, C_hillFar, 0.75 * smoothstep(0.50, 0.95, h + 0.30 * (low - 0.5)));
  }
  if (uMode == 2) { /* sunset: slanting sheets, violet on the dark side, burning toward the light and the horizon */
    float side = clamp(mix(0.40, 0.66, eve.z) + (q.x - 500.0) * mix(0.0001, 0.0012, eve.x) * (uKey.x < 0.0 ? -1.0 : 1.0) + mix(-0.70, 0.95, eve.y) * (h - 0.5), 0.0, 1.0);
    vec3 hot = mix(C_skyHigh, C_skyLow, smoothstep(0.25, 0.95, h + 0.4 * (n - 0.5))); float rose = smoothstep(0.45, 0.80, eve.w), low = fall(0.22, 0.02, eve.w); hot = mix(hot, C_petal + vec3(-0.05, 0.048, 0.020), 0.72 * rose); hot = mix(hot, C_skyLow + vec3(-0.03, 0.035, 0.025), 0.45 * low * h); c = mix(c, hot, 0.6 + 0.2 * rose);
    float dusk = side + 0.75 * (n - 0.5); c = mix(c, mix(C_petal, C_cloud, 0.25) + vec3(-0.05, 0.0, 0.0), 0.55 * fall(0.66, 0.48, dusk) * smoothstep(0.1, 0.8, h)); c = mix(c, mix(mix(C_cloudShade, C_shadow + vec3(0.13, 0.0, 0.0), 0.30 * (1.0 - h)), vec3(0.68, -0.026, -0.022), 0.62 * fall(0.42, 0.24, abs(eve.z - 0.40) + 0.2 * h)) + vec3(0.02 * h, 0.012 * h, 0.0), 0.90 * fall(0.54, 0.24, dusk)); /* between fire and violet lies a band of rose */ c = mix(c, C_cloud, 0.65 * smoothstep(0.56, 0.68, n) * smoothstep(0.15, 0.6, side)); return mix(c, C_sun, 0.35 * smoothstep(0.62, 1.0, side) * smoothstep(0.35, 0.6, n) * h);
  }
  float deep = heap(q, n, want, sky), n2 = m - n, bank = smoothstep(0.49, 0.60, deep) * step(0.01, want);
  vec3 body = mix(C_cloud, mix(C_cloudShade, C_petalAlt, 0.22) + vec3(-0.035, 0.0, 0.0), clamp(0.05 + (n2 + 0.015) * 12.0 + 0.55 * smoothstep(0.60, 0.76, deep), 0.0, 1.0)); /* lilac-grey below and in the thick of it */
  body = mix(body, C_petal, (1.0 - uStorm) * 0.30 * smoothstep(0.45, 0.62, vnoise(q * 0.011, 25u)) * smoothstep(0.1, 0.9, h)); body = mix(body, C_shadow + vec3(0.10 + 0.90 * n2, 0.0, 0.006), 0.72 * uStorm);
  return mix(c, body, bank * mix(1.0, 0.72, smoothstep(0.5, 1.0, h)));
}
vec3 clouds(vec2 q, vec3 c, float want){ vec3 a = c; for (int i = uTurn < 1.0 ? 0 : 1; i < 2; i++) { vec3 b = cloudsOf(q, c, want, i == 0 ? uSky.x : uSky.y); a = i == 0 || uTurn >= 1.0 ? b : mix(a, b, uTurn); } return a; }
vec3 glow(vec2 q, vec3 c){
  for (int i = 0; i < uLightCount; i++) {
    vec4 l = uLights[i]; if (l.w > 1.5) continue;
    float d = distance(q, l.xy), R = l.z * 1.25 + 55.0, g = exp(-d * d / (2.0 * R * R));
    if (uMode == 1 && l.w < 0.5) { R = l.z * 1.25 + 38.0; g = exp(-d * d / (2.0 * R * R)); c = mix(c, mix(C_skyLow, C_foliage + vec3(0.14, 0.0, 0.0), 0.25), 0.85 * g); continue; } /* the disc in the fog has no halo: it burns because the air round it is cool */
    c = mix(c, l.w < 0.5 ? C_sunGlow : C_moonGlow, 0.78 * g); c.x += 0.03 * g;
  }
  return c;
}
vec3 skyAt(vec2 q, vec3 c){ return glow(q, clouds(q, c, uCloudy)); }

/* what a pond reflects although it stands outside the picture: trees on the far bank, then sky */
vec3 beyond(vec2 q, vec3 sky){
  float up = -q.y - 40.0, crown = 120.0 + 420.0 * pow(max(vnoise(vec2(q.x * 0.0052 + 1.3, 3.0), 41u), 0.0), 1.5) + 90.0 * vnoise(vec2(q.x * 0.021, 1.0), 42u); sky.x -= 0.045 * fall(420.0, 60.0, up);
  vec3 leaf = mix(C_foliageDark, C_foliage, vnoise(q * vec2(0.030, 0.006), 44u)); leaf = mix(leaf, C_petalAlt + vec3(-0.12, 0.0, 0.0), 0.35 * smoothstep(0.5, 0.75, vnoise(q * vec2(0.012, 0.007), 45u)));
  leaf = mix(leaf, C_foliageLight, 0.62 * smoothstep(0.58, 0.74, vnoise(q * vec2(0.042, 0.005) + 2.0, 50u)) * fall(700.0, 200.0, up)); leaf.yz *= 1.25; /* willow strands with light in them */
  return mix(leaf, sky, smoothstep(crown - 150.0, crown + 130.0, up + 60.0 * even(vnoise(q * vec2(0.05, 0.012), 46u))));
}
/* the picture at q as it was meant, before it is broken into touches; clear: as if nothing stood there but air */
vec3 seen(vec2 q, float lod, bool clear){
  bool above = q.y < 0.0 && !clear, pond = above && uPlace == 2;
  vec3 c = clear ? mix(C_skyHigh, C_skyLow, clamp(q.y / max(uHorizon, 1.0), 0.0, 1.0)) : above ? C_skyHigh : colourAt(q, lod);
  if (!clear && !above && matAt(q) != 1) return c;
  if (pond) c = mix(mix(C_water, C_skyHigh, 0.45), C_waterLight, 0.05 + 0.40 * smoothstep(80.0, 420.0, -q.y - 40.0) * vnoise(q * 0.004, 43u));
  c = clouds(pond ? vec2(q.x * 0.9, q.y * 0.55 + 260.0) : q, c, pond ? 0.42 : uCloudy);
  return pond ? beyond(q, c) : glow(q, c);
}

/* ---- water: section 7 ---- */
const float TALL = 0.72; /* a reflection is about 0.7 as long as the thing */
/* flat bars across the water, 5 thick far away, 13 near; the same bars whatever is drawn */
float barThick(float y){ return 5.0 + 8.0 * clamp((y - 300.0) / 500.0, 0.0, 1.0); }
float barOf(float y){ return y < 300.0 ? (y - 300.0) / 5.0 : 62.5 * log(1.0 + 0.0032 * max(y - 300.0, 0.0)); }
float barAt(float k){ return k < 0.0 ? 300.0 + 5.0 * k : 300.0 + (exp(k / 62.5) - 1.0) / 0.0032; }
vec2 bankAt(vec2 p){ return texelFetch(uMirror, ivec2(clamp(p / BOARD, 0.0, 0.999) * vec2(textureSize(uMirror, 0))), 0).rg; }
/* the map is coarse: right at a bank it may answer for the land, so ask again a little farther out */
float shore(vec2 p){ for (int i = 0; i < TIMES(4); i++) { vec2 m = bankAt(p + vec2(0.0, i == 0 ? 0.0 : i == 1 ? 5.0 : i == 2 ? -5.0 : -11.0)); if (m.y > 0.5) return min(m.x, p.y); } return p.y - 1.0; }
vec2 mirrored(vec2 p, float y0){
  float d = p.y - y0, k = floor(barOf(p.y)), t = uTime * 0.35;
  float sway = (hash2(ivec2(int(k), 5), 77u) - 0.5 + 0.18 * sin(t + k * 1.9)) * min(17.0, 3.0 + 0.055 * d);
  return vec2(p.x + sway, y0 - d / TALL);
}
bool solid(vec2 q){ if (q.y < 1.0) return false; int m = matAt(q); return m > 4 || m == 0; }
uniform vec4 uHang[16]; uniform int uHangs; /* left, right, top, lowest shore it is too high for; or minus its lower edge if it flies */
bool hangs(vec2 q, float shore){ for (int i = 0; i < uHangs; i++) { vec4 b = uHang[i]; if (q.x > b.x && q.x < b.y && q.y > b.z && (b.w < 0.0 ? q.y < -b.w : shore < b.w)) return true; } return false; }
/* how far a flat bar may run before the thing it reflects ends: gives the square ends */
float along(vec2 q, float dir, float len, int part){ float r = 0.0; for (int i = 1; i <= TIMES(5); i++) { float s = len * float(i) / 5.0; if (partAt(q + vec2(dir * s, 0.0)) != part) break; r = s; } return r; }

uniform vec4 uFace[12]; uniform int uFaces, uWetSun; /* big faces: middle and half sizes, eyes, mouth and tip of the nose */
/* the head a spot belongs to, and how large the brush is for it: proportions of the head, not of the canvas */
vec4 headAt(vec2 p){ vec4 h = uFace[0]; for (int i = 1; i < uFaces; i++) if (distance(p, uFace[i * 3].xy) < distance(p, h.xy)) h = uFace[i * 3]; return h; }
float brushFor(vec4 h){ return clamp(h.z / 150.0, 0.65, 1.75); }
/* keep a touch inside its own shape: shorten each end where the shape stops */
void stayIn(inout Touch t, int part, float slack){
  vec2 d = vec2(cos(t.ang), sin(t.ang)); float h = t.len * 0.5, a = h, b = h;
  for (int i = 1; i <= TIMES(4); i++) { float s = h * float(i) / 4.0; if (partAt(t.p + d * s) != part) { a = h * (float(i) - 0.6) / 4.0; break; } }
  for (int i = 1; i <= TIMES(4); i++) { float s = h * float(i) / 4.0; if (partAt(t.p - d * s) != part) { b = h * (float(i) - 0.6) / 4.0; break; } }
  a = min(a + slack, h); b = min(b + slack, h); t.p += d * (a - b) * 0.5; t.len = max(a + b, t.wid * 0.9);
}

/* near its rim a form is modelled by strokes that run along the rim; here and there they cross it and the edge is lost */
void alongRim(inout Touch t, Field f, float reach, float r){
  vec2 o = vec2(0.0); for (int i = 0; i < TIMES(8); i++) { float a = float(i) * 0.7854; vec2 d = vec2(cos(a), sin(a)); if (partAt(f.p + d * reach) != f.part) o += d; }
  float l = length(o); if (l < 0.6 || vnoise(f.p * 0.021 + 5.0, 59u) > 0.70) return;
  float a = atan(o.x, -o.y); t.ang = a + even(r) * 0.16; t.bend *= 0.5; t.wid *= 0.85; t.len *= 0.9; if (reach > 8.5) t.p -= o / l * t.wid * 0.30; /* a broad touch stays on its own side of the edge */
}

void water(inout Touch t, Field f, vec4 r0, vec4 r1, vec4 r2){
  bool sea = uPlace == 1, open = uPlace == 2; float y0 = shore(f.p), d = f.p.y - y0, top = open ? -260.0 : uHorizon, near = clamp((f.p.y - top) / max(800.0 - top, 1.0), 0.0, 1.0), size = mix(0.45, 1.15, near);
  float k = floor(barOf(f.p.y)), T = barThick(f.p.y); vec2 q = mirrored(f.p, y0);
  bool high = !open && solid(q) && hangs(q, y0);
  if (open && !solid(q)) { y0 = -60.0; d = f.p.y - y0; q = mirrored(f.p, y0); } /* past the top of a floating thing the pond shows its far bank again */
  bool thing = solid(q) && !high; float whole = 1.0;
  if (sea || open) { /* near its end the image of a thing goes to pieces, and single dashes lie beyond it */
    if (thing) { whole = 0.0; for (int i = 0; i < TIMES(3); i++) if (solid(q - vec2(0.0, i == 0 ? 13.0 : i == 1 ? 28.0 : 50.0))) whole += i == 0 ? 0.40 : i == 1 ? 0.35 : 0.25; }
    else if (uPass == 1 && !high && d > 14.0 && r2.w < 0.20) { vec2 up = q + vec2(0.0, 6.0 + 24.0 * r1.w); if (up.y < y0 - 4.0 && solid(up)) { q = up; thing = true; whole = 0.0; } }
  }
  /* one or two looks at the picture: at what this spot mirrors, and at the air above */
  bool bars = (sea || open) && thing, dark = r1.w < (sea ? 0.42 : 0.24), twice = uPass == 0 ? bars && uMode == 1 && d > 7.0 : uPass == 1 ? bars : uPass == 2 && uMode != 1 && !dark; vec3 sky = vec3(0.0), air = sky;
  for (int i = 0; i < (twice ? 2 : 1); i++) { vec3 v = seen(i == 0 ? q : vec2(q.x, uPass == 2 ? min(q.y, 0.0) - 160.0 * r1.w : -30.0), i > 0 ? 3.0 : uPass == 1 && bars ? 1.0 : 2.0, i == 0 && high); if (i == 0) sky = v; else air = v; }
  vec3 own = mix(C_waterLight, mix(C_water, C_waterDeep, smoothstep(0.40, 1.0, near)), smoothstep(-0.1, 0.45, near));
  /* the water's own colour drifts between cobalt, violet and green over 100 units or so */
  float drift = lucky(f.p * vec2(0.0065, 0.012), 62u), drift2 = lucky(f.p * vec2(0.005, 0.010) + 7.0, 63u);
  if (!open) { own = mix(own, C_shadow + vec3(0.12, 0.012, 0.0), 0.42 * smoothstep(0.52, 0.80, drift)); own = mix(own, mix(C_foliage, C_waterDeep, 0.5), 0.45 * fall(0.50, 0.22, drift2) * (sea ? 0.4 : 1.0)); }
  if (uMode == 1) { own = mix(mix(C_water, C_waterLight, 0.35 + 0.65 * drift), C_waterDeep, 0.30 * smoothstep(0.3, 1.0, near)); own = mix(own, mix(C_waterDeep, C_hillFar, 0.50), 0.85 * fall(0.42, 0.02, near)); } /* teal under the quays, warm and olive only near by */
  own.yz *= 1.18; if (uMode == 0 && !open) own.x -= (1.0 - uNight) * (0.045 + (sea ? 0.100 : 0.070) * smoothstep(0.05, 0.70, near)); /* a river keeps its depth in the sun */
  if (open) { /* his late pond, measured: a third teal, a third blue, a third blue-violet, L 0.555 in the middle and little of it lighter than 0.69 */
    float hang_ = vnoise(vec2(f.p.x * 0.0062 + 0.15 * drift, f.p.y * 0.0030) + 11.0, 66u), blue = smoothstep(0.42, 0.72, hang_), green = fall(0.50, 0.22, hang_ + 0.25 * (drift2 - 0.5)); /* they hang down, as mirrored trees and gaps of sky do */
    own = hueShift(own, 0.23 + 0.20 * blue - 0.66 * green, 1.02 - 0.16 * green); own.x -= 0.040 + 0.024 * green - 0.012 * blue; own = mix(own, C_petalAlt + vec3(-0.14, 0.0, 0.0), 0.34 * smoothstep(0.60, 0.82, drift));
    vec2 m = (f.p - vec2(430.0, 330.0)) / vec2(620.0, 520.0); float r = dot(m, m); own.x += 0.055 * exp(-r * 3.0) - 0.05 * smoothstep(0.4, 1.3, r);
  }
  float leafy = thing ? 1.0 : open ? fall(0.05, -0.05, distance(sky, C_foliageDark) - distance(sky, C_skyHigh)) : 0.0;
  bool upright = !sea && !bars && leafy > 0.5 && d > 5.0;
  vec3 c = mix(sky, own, (thing ? 0.12 : open ? mix(0.62, 0.46, leafy) : 0.42) + 0.18 * near); if (uMode == 1) c = mix(c, mix(C_hillFar, C_waterDeep, 0.22), 0.80 * exp(-d / 55.0)); t.height = 0.45;
  /* in bands the surface shows itself: flat touches of sky across the uprights, more of them farther from the shore */
  float gap = vnoise(vec2(f.p.x * 0.0055 + k * 3.7, k * 5.3), 64u), across = smoothstep(0.60, 0.72, gap + 0.10 * smoothstep(20.0, 320.0, d));

  if (uPass == 0) { /* wet, broad, blended */
    if (bars && d > 7.0) c = uMode == 1 ? mix(air, own, 0.60) : mix(c, own, 0.40 + 0.35 * smoothstep(10.0, 190.0, d)); /* water between the dabs, not more boat */
    c = broken(c + vec3(-0.035, 0.0, 0.0), vec3(0.035, 0.014, 0.16), r1); t.lab = c; t.lab2 = c + vec3(0.030, 0.0, 0.0); t.alpha = 0.95;
    if (upright) { t.ang = 1.5708 + even(r2.x) * 0.14; t.len = 34.0 + 40.0 * size; t.wid = 17.0 + 9.0 * size; } else { t.ang = even(r2.x) * 0.16; t.len = 50.0 + 45.0 * size; t.wid = 15.0 + 10.0 * size; }
    t.bend = even(r2.y) * 0.16; t.brush = pick(SCRUB, r1.w); t.dry = 0.35; t.height = 0.25; return;
  }
  if (uPass == 1) {
    if (bars) { /* flat bars of the thing's colour with bars of water between (rule 4) */
      bool fog = uMode == 1; vec3 image = sky; float white = fog ? 0.0 : smoothstep(0.66, 0.80, image.x), /* a sail begins high above its foot, so its image lies deep: it may not thin out like a bank */ cover = fog ? mix(0.97, 0.26, smoothstep(5.0, 130.0, d)) : mix(mix(0.96, 0.18, smoothstep(6.0, 230.0, d)), mix(0.95, 0.58, smoothstep(30.0, 320.0, d)), white), cut = fog ? 78.0 : 104.0 * mix(0.45, 1.0, whole), fat = mix(fog ? 0.60 : 0.66, fog ? 1.55 : 1.40, hash2(ivec2(int(k), 9), 93u)); bool on = hash2(ivec2(int(k), int(floor(f.p.x / cut + hash2(ivec2(int(k), 3), 92u)))), 90u) < (whole > 0.0 ? cover * mix(fog ? 0.75 : 0.50, 1.0, whole) : 0.80);
      if (on) { c = image; c.x -= 0.035 + (fog ? 0.0 : 0.09 * smoothstep(0.62, 0.90, c.x) * (1.0 - 0.75 * white)); c.yz *= uMode == 1 ? 0.88 : open ? 1.15 : 1.0; c = mix(c, own, ((open || fog ? 0.22 : 0.26) + 0.3 * smoothstep(0.0, fog || open ? 260.0 : 190.0, d) + (fog ? 0.0 : 0.12 * (1.0 - whole))) * (1.0 - 0.62 * white)); /* a bright bank comes back duller and bluer */ if (!fog && r1.x < 0.24) c = mix(c, C_shadow, 0.42 - 0.22 * white); /* violet lies in every reflection of his */ c = broken(c, fog ? vec3(0.035, 0.012, 0.10) : vec3(0.055, 0.018, 0.20), r1); t.p.y = barAt(k + 0.5) + even(r0.x) * 0.16 * T; t.wid = T * fat * mix(0.75, 1.15, r0.w); t.len = mix(26.0, 62.0, r0.z) * (0.5 + 0.5 * size);
        int part = partAt(q); float a = along(q, 1.0, t.len * 0.5, part), b = along(q, -1.0, t.len * 0.5, part); t.p.x += (a - b) * 0.5; float run = a + b; if (run < 14.0 && r2.x > run / 14.0) { t.alpha = 0.0; return; } t.len = max(run, 13.0 * size); if (!fog) { t.len *= mix(0.74, 1.10, r1.z); t.p.x += even(r2.z) * 7.0 * size; } /* no ruler at its rim */ if (run < 20.0) { t.wid *= 0.8; t.p.y += even(r0.y) * 0.3 * T; } t.ang = even(r2.y) * (run < 20.0 ? 0.16 : 0.05) + 0.07 * even(r2.z); t.bend = fog ? 0.0 : 0.30 * even(r0.y); t.brush = pick(run < 20.0 || r1.y < 0.75 ? TOUCH : fog ? SLAB : COMMA, r1.w); t.dry = 0.45; /* square ends would look like bricks */ t.lab = c; t.lab2 = c + vec3(0.03, 0.0, 0.01); t.height = 0.8; return; }
      c = mix(air, own, 0.5);
    }
    if (upright) { /* the bank's colours dragged straight down */
      c.x -= 0.02; c.yz *= 1.14; mood = moodAt(f.p * vec2(1.6, 0.35)); c = broken(c, vec3(0.075, 0.018, 0.24), r1);
      t.ang = 1.5708 + even(r2.y) * 0.12; t.bend = even(r2.z) * 0.12; t.len = mix(18.0, 52.0, r0.z) * size; t.wid = mix(4.5, 10.0, r0.w) * size; t.brush = pick(r1.w < 0.45 ? TOUCH : r1.w < 0.8 ? DRAG : SCRUB, r2.w); t.dry = 0.62; t.lab2 = c + vec3(0.05 * even(r2.w), 0.0, 0.012);
    } else {
      if (r2.x > 0.72) { t.alpha = 0.0; return; }
      c = broken(c, vec3(0.040, 0.012, 0.14), r1); t.ang = even(r2.y) * 0.13 + 0.12 * even(drift); t.bend = even(r2.z) * 0.18; t.len = mix(24.0, 62.0, r0.z) * size; t.wid = mix(6.0, 12.5, r0.w) * size; t.brush = pick(r1.w < 0.6 ? SCRUB : TOUCH, r2.w); t.dry = 0.58; t.alpha = 0.85; t.lab2 = c + vec3(0.03 * even(r2.w), 0.0, 0.006);
    }
    t.lab = c; return;
  }
  /* flat touches lying on the water; they go on last and cut the uprights. Each slides 3 to 6 units along itself in 9 to 14 s and fades at both ends (section 10) */
  float life = fract(uTime / (9.0 + 5.0 * r2.w) + r1.y * 7.0); t.p.x += (life - 0.5) * (3.0 + 5.0 * size); t.alpha = smoothstep(0.0, 0.2, life) * fall(1.0, 0.8, life);
  t.len = mix(12.0, 40.0, r0.z * r0.z) * size; t.wid = mix(2.6, 6.8, r0.w) * size; t.ang = even(r2.y) * 0.10; t.bend = even(r2.z) * 0.20;
  if (uMode == 1 && uPass == 2) { /* harbour ripples: single dark or pale strokes, pointed, about 25 apart (6.1), in loose rows */
    float mark = hash2(ivec2(int(f.p.x / 30.0), int(k)), 91u), rows = smoothstep(0.45, 0.62, vnoise(vec2(f.p.x * 0.004 + k * 2.3, k * 4.1), 65u)); if (r2.x > (0.015 + 0.105 * rows) * smoothstep(20.0, 210.0, d)) { t.alpha = 0.0; return; }
    c = mark < 0.68 ? mix(C_waterDeep, own, 0.10) + vec3(-0.045 + 0.04 * even(r1.x), 0.0, 0.0) : mix(c, C_skyLow, 0.5) + vec3(0.05, 0.0, 0.0); t.len = mix(20.0, 46.0, r0.z) * size; t.wid = mix(4.4, 7.6, r0.w) * size; t.ang = even(r2.y) * 0.13; t.brush = pick(COMMA, r2.w); t.dry = 0.55; t.height = 0.9; t.lab = c; t.lab2 = c + vec3(0.03, 0.0, 0.0); return;
  }
  if (uPass == 2) {
    if (r2.x > (sea ? 0.50 : mix(open ? 0.05 : 0.10, open ? 0.42 : 0.85, across))) { t.alpha = 0.0; return; }
    vec3 s = mix(air, C_waterLight, 0.35); if (sea || open) t.len *= 1.35;
    c = dark ? mix(c, C_waterDeep, 0.5) + vec3(-0.02, 0.0, 0.0) : mix(c, s, open ? 0.16 + 0.16 * across : 0.40 + 0.30 * across) + vec3(0.012, 0.0, 0.0);
    c = broken(c, vec3(0.045, 0.014, 0.20), r1); t.brush = pick(r1.x < 0.5 ? TOUCH : r1.x < 0.7 ? COMMA : DRAG, r2.w); t.dry = 0.72; t.alpha *= 0.9; t.height = 0.75;
  } else {
    if (uPass != 3 || r2.x > (0.04 + 0.16 * across) * (uMode == 1 || open ? 0.3 : 1.0)) { t.alpha = 0.0; return; }
    c = mix(c, C_waterLight, 0.6) + vec3(0.05, 0.0, 0.004); c = broken(c, vec3(0.04, 0.01, 0.2), r1); t.brush = pick(DRAG, r2.w); t.dry = 0.95; t.wid *= 0.85; t.height = 1.0;
  }
  /* the path of the sun or moon: glints under it, crowded near its mirror image */
  for (int i = 0; i < uLightCount; i++) { vec4 l = uLights[i]; if (l.w > 1.5 || uMode == 1 && l.w < 0.5) continue;
    float w = (f.p.x - l.x) / (l.z * (0.7 + 0.9 * near) + 8.0), g = exp(-w * w) * smoothstep(0.0, 24.0, d) * (0.55 + 0.45 * near);
    if (r1.y < g * 0.75) { c = mix(c, l.w < 0.5 ? C_sun : C_moon, 0.80); c.x += 0.02; t.len *= 0.8; t.dry *= 0.5; t.height = 1.2; }
  }
  t.lab = c; t.lab2 = c + vec3(0.035, 0.0, 0.004);
}

/* which way the billows rise */
vec2 slope(vec2 p){
  vec2 a = vec2(0.0);
  for (int k = uTurn < 1.0 ? 0 : 1; k < 2; k++) { float sky = k == 0 ? uSky.x : uSky.y; vec2 b = vec2(0.0);
    for (int i = 0; i < TIMES(4); i++) { float s = i % 2 == 0 ? 11.0 : -11.0; vec2 q = p + (i < 2 ? vec2(s, 0.0) : vec2(0.0, s)); float v = heap(q, fbm(windAt(q, sky), 4), uCloudy, sky); if (i % 2 == 1) v = -v; if (i < 2) b.x += v; else b.y += v; }
    a = k == 0 || uTurn >= 1.0 ? b : mix(a, b, uTurn); }
  return a;
}
/* Clouds drift past brushes that stand still. Where one would turn a touch over or make it change its mind, the touch fades away before and comes back after (calm): nothing may jump */
void sky(inout Touch t, Field f, vec4 r0, vec4 r1, vec4 r2){
  float calm = 1.0;
  /* rises to the right by 10 to 40 degrees, turning by patches of 80 to 150 units */
  bool drawn = f.mat == 2; float L = lit(f.n) + 0.8 * (vnoise(f.p * 0.022, 24u) - 0.5); vec3 c = drawn ? glow(f.p, mix(mix(f.lab, C_cloud, 0.4 * smoothstep(-0.1, 0.2, L)), C_cloudShade, 0.75 * fall(-0.02, -0.42, L))) : skyAt(f.p, f.lab); float cloudy = drawn ? 1.0 : smoothstep(0.02, 0.07, distance(c, f.lab)), far = smoothstep(0.35, 1.0, f.p.y / max(uHorizon, 200.0)), size = mix(1.0, 0.55, far);
  float turn_ = vnoise(f.p * (uMode == 1 ? 0.006 : 0.009), 31u); t.ang = -(uMode == 1 ? 0.30 + 0.35 * turn_ : 0.10 + 0.60 * turn_) * (uMode == 1 ? mix(1.0, 0.10, smoothstep(0.12, 0.50, f.p.y / max(uHorizon, 200.0))) : mix(1.0, 0.35, far)) + even(r2.x) * 0.26; t.bend = even(r2.y) * mix(0.18, 0.55, cloudy); 
  if (uMode == 0 && !drawn && cloudy > 0.05) { /* the brush goes round the billows, and lies down again toward the horizon */
    vec2 g = slope(f.p);
    float a = t.ang + 0.35 * even(r2.x), b = angle(vec2(-g.y, g.x)) + 0.22 * even(r2.x) + 0.5 * even(vnoise(f.p * 0.0125 + 3.0, 30u)); vec2 d = half_(mix(dbl(vec2(cos(a), sin(a))), dbl(vec2(cos(b), sin(b))), 0.85 * cloudy * smoothstep(0.006, 0.035, length(g)) * (1.0 - 0.55 * far))); t.ang = atan(d.y, d.x); calm = smoothstep(0.03, 0.24, abs(d.x)); /* upright it would flip from end to end */
  }
  if (uStorm > 0.0 && !drawn && f.conf > 0.6) t.ang = atan(f.dir.y, f.dir.x) + even(r2.x) * 0.14; /* a curtain of rain */
  bool air = uMode == 0 && !drawn; float high = 1.0 - 0.65 * far; /* the blue is never one blue: cobalt over cream canvas, the brush turning at every third touch (Parasol: contrast 0.053 within 5 cm) */
  if (air) { float lake = lucky(f.p * vec2(0.0060, 0.0085) + 21.0, 60u); c += (1.0 - cloudy) * high * vec3(-0.075, 0.0, -0.020) * smoothstep(0.50, 0.74, lake); }
  c = broken(c, air ? mix(vec3(0.075, 0.024, 0.17), vec3(0.062, 0.016, 0.14), cloudy) * mix(1.0, 0.6, far) : mix(vec3(0.030, 0.012, 0.07), vec3(0.055, 0.014, 0.12), cloudy), r1);
  bool cross_ = air && uPass > 0 && r2.w < 0.34, bare = air && uPass > 0 && !cross_ && cloudy < 0.5 && r1.y > 0.90;
  if (air && uPass > 0 && (cross_ || r1.y > 0.90)) calm *= smoothstep(0.0, 0.16, abs(cloudy - 0.5));
  if (cross_) t.ang = cloudy < 0.5 ? mix(0.18, 0.80, r0.y) * mix(0.3, 1.0, high) : t.ang + (r0.x < 0.5 ? 1.0 : -1.0) * mix(0.25, 0.65, r0.y) * high; /* the other diagonal; a touch that stood upright would be a scratch */
  if (bare) c = mix(c, C_cloud, 0.50 * high);
  if (air && uPass == 0) c = mix(c, vec3(0.80, 0.004, 0.032), 0.40 * high); /* bare canvas */
  if (uPass == 0) { c.x -= 0.025; t.lab = c; t.lab2 = c + vec3(0.03, 0.0, 0.004); t.len = 78.0 * mix(1.0, 0.7, far); t.wid = 24.0 * mix(1.0, 0.7, far); t.brush = pick(SCRUB, r1.w); t.dry = 0.45; t.height = 0.14; if (drawn) { t.len = 44.0; t.wid = 20.0; slack = 6.0; } return; }
  float keep = uPass == 1 ? (drawn ? 0.62 : mix(0.44, 0.62, far)) : uPass == 2 ? 0.18 + 0.30 * cloudy : 0.04 + 0.14 * cloudy; if (uMode == 1) keep *= uPass == 1 ? 0.45 : 0.30; /* its strokes are four times as large */ if (uPass > 1) calm *= smoothstep(0.0, 0.05, keep - r2.z); if (r2.z > keep || uPass > 3 || calm < 0.02) { t.alpha = 0.0; return; }
  c.x += uPass == 1 ? 0.0 : 0.03 * cloudy + 0.01;
  t.len = mix(30.0, 72.0, r0.z) * size; t.wid = mix(9.0, 17.0, r0.w) * size; if (uMode == 0 && uPass == 1) { t.len *= mix(1.35, 1.10, cloudy); t.wid *= 1.25; } if (uPass > 1) { t.len *= 0.80; t.wid *= 0.72; } if (bare) t.len *= 0.62;
  if (uMode == 0 && r1.z < 0.96) { float over = max(c.x - 0.868 + 0.02 * r1.x, 0.0); c.x -= over; c.yz *= 1.0 - min(5.0 * over, 0.30); } /* his whites are pearl, not cream cheese */ t.lab = c; t.lab2 = c + vec3(uMode == 0 ? 0.012 : 0.025, 0.002, 0.006); t.alpha = 0.88 * calm; t.brush = pick(uPass == 3 ? DRAG : r1.w < 0.45 ? TOUCH : SCRUB, r2.w); t.dry = uPass == 3 ? 0.9 : 0.62; t.height = uMode == 2 ? mix(0.22, 0.52, cloudy) : mix(0.16, 0.42, cloudy); /* detail finer than 1.4 mm: 0.018 to 0.025 in his skies */
  if (drawn) { t.len *= 0.8; slack = r2.y < 0.5 ? 4.0 : 14.0; }
  if (uMode == 1 && !drawn) { /* fog: thin broad sweeps, almost flat, their colours well apart (Getty 1873: contrast 0.022, hues 14 degrees apart within 5 cm) */
    float g = r1.w, much = 0.50 * (1.0 - 0.45 * far), warm = smoothstep(-0.004, 0.030, c.z); /* a stroke leans toward warm colours only where the air is warm */
    c = g < 0.20 ? mix(c, mix(C_petalAlt + vec3(0.06, -0.02, 0.0), C_petal, warm), much) : g < 0.38 ? mix(c, C_foliage + vec3(0.12, 0.0, 0.0), much * 0.8) : g < 0.58 ? mix(c, mix(C_hillFar + vec3(-0.03, 0.0, -0.006), C_skyHigh + vec3(-0.02, 0.0, 0.0), warm), much) : g < 0.68 ? mix(c, mix(C_skyLow + vec3(0.05, 0.0, 0.004), C_cloud + vec3(0.02, 0.0, 0.01), warm), much) : c; c.x += 0.050 * even(r1.x);
    t.len *= uPass == 1 ? 2.1 : 1.6; t.wid *= uPass == 1 ? 1.9 : 1.1; t.brush = pick(uPass == 1 ? SCRUB : DRAG, r2.w); t.alpha = 0.74 * calm; t.dry = 0.55; t.height = 0.12; t.lab = c; t.lab2 = c + vec3(0.014, 0.0, 0.002); }
}

/* long soft strokes that follow the head, warm lights over blue-violet */
void hair(inout Touch t, Field f, vec4 r0, vec4 r1, vec4 r2){
  if (uFaces > 0) { /* a head that fills the picture: a few broad wet locks, umber and violet between them, darkest where they meet the forehead; no fur cap */
    vec4 h = headAt(f.p); float S = brushFor(h); if (uPass == 4 || r2.z > (uPass == 5 ? 1.0 : uPass == 1 ? 0.24 / (S * S) : 0.045 / S)) { t.alpha = 0.0; return; }
    float way = atan(f.dir.y, f.dir.x) + 0.26 * even(vnoise(f.p * 0.013 / S, 49u)), lane = vnoise(vec2(dot(f.p, vec2(-f.dir.y, f.dir.x)) * 0.048, dot(f.p, f.dir) * 0.007) / S + 7.0, 47u), L = lit(f.n) + 0.9 * (lane - 0.5);
    bool brow = matAt(f.p + normalize(h.xy - f.p + 1e-4) * 17.0 * S) == 11; vec3 c = shine(f.lab, L, 1.1); c = mix(c, C_shadow + vec3(-0.03, 0.024, 0.0), 0.46 * fall(0.44, 0.26, lane)); c = mix(c, C_pollen, 0.30 * smoothstep(0.58, 0.76, lane) * smoothstep(-0.15, 0.25, lit(f.n))); if (brow) { c.x -= 0.06; c = mix(c, C_shadow + vec3(-0.06, 0.014, 0.0), 0.36); }
    c = broken(c, vec3(0.05, 0.016, 0.24), r1); t.ang = way + even(r2.x) * 0.13; t.bend = (vnoise(f.p * 0.011, 48u) < 0.5 ? -1.0 : 1.0) * mix(0.05, 0.55, r2.y);
    if (uPass == 5) { c.x -= 0.04; t.len = 58.0 * max(S, 0.8); t.wid = 26.0 * max(S, 0.95); /* the first coat closes on a small head too */ t.brush = pick(TOUCH, r1.w); t.dry = 0.12; t.height = 0.3; }
    else if (uPass == 1) { t.len = mix(40.0, 88.0, r0.z) * S; t.wid = mix(10.0, 19.0, r0.w) * S; t.brush = pick(r1.w < 0.6 ? TOUCH : DRAG, r2.w); t.dry = 0.28; t.height = 1.0; }
    else { bool light = r1.z < 0.5 && !brow; c = light ? mix(c + vec3(0.06, 0.0, 0.01), r1.w < 0.35 ? C_skyLow : C_pollen, 0.26) : c - vec3(0.07, -0.006, 0.02); t.ang = way; t.len = mix(34.0, 70.0, r0.z) * S; t.wid = mix(4.5, 8.0, r0.w) * S; t.brush = pick(DRAG, r2.w); t.dry = 0.50; t.height = 1.0; }
    t.lab = c; t.lab2 = c + vec3(0.07, 0.004, 0.022); slack = 9.0 * S; return;
  }
  float L = lit(f.n) + 0.7 * (vnoise(f.p * 0.03, 49u) - 0.5), k = uPlace == 3 ? 1.0 : 0.62; vec3 c = shine(f.lab, L, 1.3); c = mix(c, C_shadow, 0.34 * fall(0.0, -0.5, L)); c = mix(c, C_pollen, 0.22 * smoothstep(0.05, 0.4, L)); t.ang = atan(f.dir.y, f.dir.x) + even(r2.x) * 0.24; t.bend = even(r2.y) * 0.6;
  c = broken(c, vec3(uPass == 5 ? 0.03 : 0.06, 0.016, 0.24), r1);
  if (uPass == 5) { c.x -= 0.05; t.len = 40.0 * k; t.wid = 15.0 * k; t.brush = pick(SCRUB, r1.w); t.dry = 0.3; t.height = 0.3; }
  else { if (uPass == 4 || (uPass > 1 && r2.z > 0.4)) { t.alpha = 0.0; return; } t.len = mix(28.0, 64.0, r0.z) * k; t.wid = mix(6.0, 11.0, r0.w) * k; if (uPass > 1) { c += vec3(0.07, 0.0, 0.02); if (r1.w > 0.8) c = mix(c, C_petalAlt, 0.4); t.wid *= 0.7; } t.brush = pick(r1.w < 0.6 ? DRAG : TOUCH, r2.w); t.dry = 0.55; t.height = 0.9; }
  t.lab = c; t.lab2 = c + vec3(0.04, 0.0, 0.01); slack = 5.0;
}

void leaves(inout Touch t, Field f, vec4 r0, vec4 r1, vec4 r2){
  if (uPlace == 3 || f.glow > 0.01) { hair(t, f, r0, r1, r2); return; } /* stage.ts marks hair with a faint glow */
  float far = f.bulge < 0.05 ? 1.0 : 0.0, haze = f.bulge < 0.02 && f.detail < 0.45 ? 1.0 : 0.0, leafy = smoothstep(0.55, 0.75, f.detail), tiny = 1.0 - 0.42 * smoothstep(0.5, 0.85, f.detail), clump = vnoise(f.p * 0.034, 47u) * 0.65 + vnoise(f.p * 0.075, 48u) * 0.35, L = lit(f.n) + 1.5 * (clump - 0.5) - 0.06;
  vec3 c = shine(f.lab, L, 1.25), leaf = c; float C = length(f.lab.yz);
  c = mix(c, C_foliageDark, 0.50 * fall(-0.10, -0.50, L) * smoothstep(0.02, 0.06, C)); c = mix(c, C_foliageLight, 0.32 * smoothstep(0.10, 0.40, L)); c = mix(c, f.lab, 0.55 * leafy); /* a single leaf or tuft is one tone, not a crown */
  if (uMode == 0) { /* greens of a garden in the sun (Argenteuil, 1873: L 0.50 to 0.82, C 0.06 to 0.09): emerald beside olive, gold where the light sits, blue in the hollows */
    float green = smoothstep(0.012, 0.045, f.lab.z - f.lab.y) * (1.0 - 0.6 * haze), kind_ = vnoise(f.p * 0.021 + 7.0, 52u); vec2 olive = mix(vec2(-0.086, 0.040), vec2(-0.036, 0.098), smoothstep(0.34, 0.66, kind_)) * (0.80 + 0.45 * smoothstep(0.35, 0.65, c.x));
    c = mix(c, dusk(vec3(c.x + 0.015, olive)), 0.55 * green); c = mix(c, dusk(OCHRE), 0.34 * green * smoothstep(0.62, 0.80, vnoise(f.p * 0.030 + 3.0, 53u))); c = mix(c, dusk(vec3(0.44, -0.030, -0.034)), 0.45 * green * fall(-0.12, -0.55, L));
  }
  float fan = length(f.n.xy) > 0.05 ? atan(f.n.y, f.n.x) : -1.2; t.ang = fan + even(r2.x) * 0.9; t.bend = even(r2.y) * 0.4;
  if (uPass == 5) { c = mix(c, C_foliageDark, 0.35 * (1.0 - 0.75 * max(haze, leafy))); c.x -= 0.05 - 0.03 * haze; c = broken(c, vec3(0.05, 0.012, 0.25), r1); t.lab = c; t.lab2 = c + vec3(0.04, -0.004, 0.012); t.len = 33.0 * tiny; t.wid = 18.0 * tiny; t.brush = pick(TOUCH, r1.w); t.dry = 0.14; t.height = 0.35; slack = 5.0; return; }
  c = mix(c, f.lab, 0.40 * far); float dl = even(r1.x) * 0.075 * (1.0 - 0.5 * haze); c = hueShift(c, even(r1.y) * 0.24, 1.0 + even(r1.z) * 0.28); c += vec3(dl, 0.03 * dl, 0.16 * dl); if (haze > 0.5) c = mix(c, r1.w < 0.5 ? C_hillFar : r1.w < 0.8 ? C_foliage : C_skyLow, 0.22); /* woods beyond the meadow: blue, a little green, hardly any contrast */
  t.len = mix(10.0, 23.0, r0.z) * mix(1.0, 0.7, far) * tiny; t.wid = mix(6.0, 12.0, r0.w) * mix(1.0, 0.6, far) * tiny; t.brush = pick(r1.w < 0.55 ? TOUCH : COMMA, r2.w); t.dry = 0.55; t.height = 0.9;
  /* guests from across the wheel: rose, maroon, violet, peach */
  if (r2.z < 0.05 && far < 0.5) c = mix(c, r2.w < 0.4 ? C_petalAlt : r2.w < 0.7 ? C_petal + vec3(-0.18, 0.02, 0.0) : C_shadow, 0.6);
  if (uPass == 2) { if (r2.z > (haze > 0.5 ? 0.25 : 0.20 + 0.75 * smoothstep(-0.15, 0.35, L))) { t.alpha = 0.0; return; } c.x += 0.045 * (1.0 - 0.6 * haze); c.yz *= 1.12; c.z += 0.012; t.len *= 0.72; t.wid *= 0.72; }
  if (uPass == 3) { if (r2.z > 0.42 * smoothstep(0.0, 0.45, L) || haze > 0.5) { t.alpha = 0.0; return; } c = mix(c, C_foliageLight, 0.55) + vec3(0.055, 0.0, 0.02); t.brush = pick(DRAG, r2.w); t.dry = 0.95; t.len *= 0.8; t.wid *= 0.8; t.height = 1.1; }
  if (uPass == 4) { t.alpha = 0.0; return; }
  t.ang += 0.07 * sin(uTime * (0.6 + 0.5 * r1.w) + r2.w * 6.28); t.lab = c; t.lab2 = c + vec3(0.04, -0.004, 0.012); slack = r2.y < 0.45 ? 3.0 : 11.0;
}

/* snow at sunset: dense flat touches, rose light smeared with blue hollows; the shadow hardly darkens, it turns blue */
void snow(inout Touch t, Field f, vec4 r0, vec4 r1, vec4 r2){
  float near = clamp((f.p.y - uHorizon) / max(800.0 - uHorizon, 1.0), 0.0, 1.0), size = mix(0.5, 1.1, near), persp = 1.0 / (0.25 + 0.75 * near), drift = lucky(vec2(f.p.x * 0.0019 + f.p.y * 0.003, (f.p.y - uHorizon) * 0.021 * sqrt(persp)), 34u) * 0.62 + vnoise(vec2(f.p.x * 0.0062, f.p.y * 0.055 * sqrt(persp)), 35u) * 0.38, fleck = vnoise(f.p * vec2(0.03, 0.07), 32u);
  vec3 c = mix(f.lab, C_snow, 0.35); c = mix(c, C_shadow + vec3(0.07, 0.0, 0.0), 0.52 * smoothstep(0.48, 0.70, drift)); c = mix(c, C_petal + vec3(-0.03, 0.0, 0.0), 0.40 * fall(0.48, 0.28, drift)); c = mix(c, C_skyLow, 0.26 * smoothstep(0.60, 0.80, fleck));
  t.ang = -0.05 + 0.20 * even(vnoise(f.p * 0.010, 33u)) + even(r2.x) * 0.22; t.bend = even(r2.y) * 0.3;
  float grass = uMode == 2 ? smoothstep(0.0, 0.055, 0.5 * f.lab.z - f.lab.y) * step(float(f.mat), 6.5) * step(5.5, float(f.mat)) : 0.0, pull = fract(r1.w * 7.31); /* a green pencil is grass that looks out of the snow, not green snow: his has C 0.040 */
  c = mix(c, mix(C_snow, C_shadow + vec3(0.13, 0.0, 0.0), 0.35 * smoothstep(0.45, 0.7, drift)), 0.72 * grass);
  c = broken(c, vec3(uPass == 5 ? 0.03 : 0.085, 0.026, 0.46), r1); c.yz *= (uMode == 2 ? 1.22 : 1.0) * (1.0 - 0.25 * uNight);
  bool road = f.mat == 5 && f.conf > 0.5, rut = road && uPass != 5 && pull < 0.17, blade = uPass != 5 && pull < 0.24 * grass;
  if (road) { t.ang = atan(f.dir.y, f.dir.x) + even(r2.x) * 0.18; c = rut ? vec3(0.45, 0.034, 0.024) + vec3(0.05, 0.010, 0.012) * even(r1.x) : mix(c, vec3(0.575, 0.002, -0.022), 0.72); } /* trodden snow is grey and violet; the wheels have cut to the earth, and their ruts run to where the road vanishes */
  if (blade) { t.ang = -1.45 + 0.55 * even(r2.x); c = vec3(0.50, -0.022, 0.034) + vec3(0.07, 0.004, 0.012) * even(r1.x); }
  if (uPass == 5) { c.x -= 0.035; t.len = 42.0; t.wid = 12.0 + 7.0 * near; t.brush = pick(SCRUB, r1.w); t.dry = 0.3; t.height = 0.3; }
  else { if (uPass == 4 || uPass == 2 && r2.z > 0.55 || uPass == 3 && r2.z > 0.28) { t.alpha = 0.0; return; } if (uPass > 1) c.x += 0.035; t.len = mix(16.0, 58.0, r0.z * r0.z) * size; t.wid = mix(5.0, 11.5, r0.w) * size * (uPass > 1 ? 0.7 : 1.0); if (rut) { t.len = mix(40.0, 74.0, r0.z) * size; t.wid *= 0.72; } if (blade) { t.len = mix(12.0, 27.0, r0.z) * size; t.wid = mix(3.4, 5.6, r0.w) * size; } t.brush = pick(uPass == 3 ? DRAG : r1.w < 0.6 ? TOUCH : COMMA, r2.w); t.dry = uPass == 3 ? 0.95 : 0.6; t.height = 1.0; }
  t.lab = c; t.lab2 = c + vec3(0.035, 0.004, 0.004); if (f.part != 0) slack = 6.0 * size;
}

void meadow(inout Touch t, Field f, vec4 r0, vec4 r1, vec4 r2){
  if (uMode == 2 || uMode == 0 && f.lab.x > 0.78 && length(f.lab.yz) < 0.035) { snow(t, f, r0, r1, r2); return; }
  float near = clamp((f.p.y - uHorizon) / max(800.0 - uHorizon, 1.0), 0.0, 1.0), lean = 0.22 * even(vnoise(f.p * 0.008, 33u)) + 0.12;
  vec3 c = f.lab; float patch_ = lucky(vec2(f.p.x * 0.0045 + f.p.y * 0.0040, f.p.y * 0.0145), 34u) * 0.72 + vnoise(f.p * vec2(0.016, 0.045), 35u) * 0.28;
  if (uMode == 0 && f.mat == 6) { /* great patches of shade and sun; only where the ground is green to begin with */
    float green = smoothstep(0.02, 0.07, f.lab.z - f.lab.y), deep = mix(0.30, 1.0, smoothstep(0.0, 0.35, near)), other = lucky(vec2(f.p.x * 0.0085, f.p.y * 0.021) + 11.0, 36u); c.x -= 0.045 * green * deep;
    c = mix(c, dusk(SPRING), 0.62 * green * fall(0.47, 0.32, patch_)); c = mix(c, dusk(EMERALD), 0.84 * green * deep * smoothstep(0.46, 0.56, patch_)); c = mix(c, C_shadow + vec3(-0.09, -0.02, 0.01), 0.42 * deep * smoothstep(0.62, 0.74, patch_));
    c = mix(c, dusk(EARTH), 0.50 * green * deep * smoothstep(0.62, 0.76, other)); c = mix(c, dusk(OCHRE), 0.40 * green * fall(0.38, 0.24, other));
  } else { c = mix(c, C_shadow + vec3(-0.02, -0.008, 0.012), 0.38 * smoothstep(0.52, 0.70, patch_)); c = mix(c, C_foliageLight + vec3(0.02, 0.0, 0.012), 0.42 * fall(0.46, 0.28, patch_)); }
  if (uMode == 1) { float air = exp(-max(f.p.y - uHorizon, 0.0) / 95.0); c = mix(c, C_hillFar + vec3(0.01, 0.0, 0.0), 0.80 * air); c = mix(c, C_waterLight, 0.10 * (1.0 - air)); } /* land drowns in the same fog as the water */
  t.ang = mix(-0.05, -1.5708 + lean, smoothstep(0.06, 0.45, near + 0.12 * even(r0.x))) + even(r2.x) * 0.38; t.bend = even(r2.y) * 0.25; float size = mix(0.42, 1.1, near);
  if (uPass == 5) { c.x -= 0.05; if (uMode == 0 && f.mat == 6) c.yz = mix(c.yz, r1.w < 0.36 ? EARTH.yz : r1.w < 0.58 ? C_shadow.yz : EMERALD.yz, 0.60 * smoothstep(0.02, 0.07, f.lab.z - f.lab.y)); /* red-brown and violet under all that green */ c = broken(c, vec3(0.04, 0.015, 0.2), r1); t.ang = even(r2.x) * 0.3; t.len = 44.0; t.wid = 15.0 + 9.0 * near; t.lab = c; t.lab2 = c + vec3(0.03, 0.0, 0.01); t.brush = pick(uMode == 0 ? TOUCH : SCRUB, r1.w); t.dry = uMode == 0 ? 0.16 : 0.4; t.height = 0.3; return; }
  if (f.mat == 5) { c = mix(f.lab, C_shadow + vec3(0.16, 0.0, 0.0), 0.30 * smoothstep(0.50, 0.72, patch_)); c = mix(c, C_petal, 0.22 * fall(0.45, 0.25, patch_)); float run = atan(f.dir.y, f.dir.x); bool bank = idAt(f.p).b > 0.01; t.ang = f.conf < 0.5 ? even(r2.x) * 0.22 : bank ? 0.30 * (run - 3.1416 * floor(run / 3.1416 + 0.5)) + even(r2.x) * 0.22 : run + even(r2.x) * 0.36; } /* a road runs to where it vanishes, a sandbank lies flat */
  float dl = even(r1.x) * (f.mat == 5 ? 0.038 : 0.085); c = hueShift(c, even(r1.y) * 0.27, 1.0 + even(r1.z) * 0.35); c += vec3(dl, 0.02 * dl, 0.13 * dl);
  if (r2.z < (f.mat == 5 ? 0.02 : 0.06)) c = mix(c, r2.w < 0.5 ? C_petalAlt : C_shadow, 0.6);
  t.len = mix(15.0, 32.0, r0.z) * size * (f.mat == 5 ? 1.35 : 1.0); t.wid = mix(4.5, 9.0, r0.w) * size; t.brush = pick(r1.w < 0.6 ? TOUCH : COMMA, r2.w); t.dry = f.mat == 5 ? 0.42 : 0.55; t.height = 0.9;
  if (uPass == 2) { if (r2.z > 0.5) { t.alpha = 0.0; return; } c.x += 0.035; c.yz *= 1.18; t.wid *= 0.55; }
  if (uPass == 3) { if (r2.z > 0.24) { t.alpha = 0.0; return; } c = f.mat == 5 ? mix(c, C_cloud, 0.45) : mix(c, C_foliageLight, 0.5) + vec3(0.05, 0.0, 0.015); t.brush = pick(DRAG, r2.w); t.dry = 0.95; }
  if (uPass == 4) { t.alpha = 0.0; return; }
  t.lab = c; t.lab2 = c + vec3(0.04, 0.0, 0.012); if (f.part != 0) slack = 6.0 * size;
}

vec3 normalAt(vec2 q){ vec2 n = textureLod(uForm, clamp(q, vec2(0.0), BOARD) / BOARD, 0.0).xy; return vec3(n, sqrt(max(1.0 - dot(n, n), 0.02))); }
/* light on the whole head: a cheek or an eye is a region of its own and would throw a ring of shade around itself */
float broadLight(vec2 p){ float s = 0.0; for (int i = 0; i < TIMES(8); i++) { float a = float(i) * 0.7854, r = i % 2 == 0 ? 30.0 : 54.0; vec2 q = p + r * vec2(cos(a), sin(a)); s += lit(normalAt(matAt(q) == 11 ? q : p)); } return s / 8.0; }
/* The planes of a big face (Pere Paul and Madame Paul 1882, himself 1917). A lit side near L 0.74 and a violet one near 0.52 meet in one broken line from the temple
   past the far eye to the chin; sockets are the darkest places, the nose has one hard edge, the cheek is salmon, bone and forehead cream. Written as differences from bare skin,
   so a face the visitor coloured keeps its colour; m_ says how much blood, shade and light there is, near_ how close to a feature it is: only there the strokes are short. */
float spot(vec2 v){ return exp(-dot(v, v)); }
float patch_(vec2 v){ return fall(1.22, 0.78, length(v)); } /* a spot with a border */
vec3 planes(vec2 p, out vec3 m_, out float near_, inout vec2 way){
  vec3 d = vec3(0.0); m_ = vec3(0.0); near_ = 1.0; float W, side = uKey.x < 0.0 ? -1.0 : 1.0;
  if (uFaces < 0) { /* one eye that fills the board, seen as he saw Madame Paul: plum under the brow, rose at the tear, a green-grey side of the nose, the light on bone and cheek */
    vec4 f = uFace[0]; float n = uFace[1].x; vec2 q = p + 40.0 * (vec2(vnoise(p * 0.011, 82u), vnoise(p * 0.011, 83u)) - 0.5), v = (q - f.xy) / f.zw; v.x *= n;
    float tear = spot((v - vec2(1.10, 0.10)) / vec2(0.34, 0.75)), fold = spot((v - vec2(0.45, -1.45)) / vec2(0.95, 0.42)), bone = spot((v - vec2(-0.55, -2.0)) / vec2(0.60, 0.42)), bag = spot((v - vec2(0.05, 1.50)) / vec2(0.95, 0.36)), cheek = spot((v - vec2(-0.45, 3.0)) / vec2(1.0, 0.95)), nose = smoothstep(1.30, 1.85, v.x), temple = fall(-1.25, -1.95, v.x);
    way = half_(mix(dbl(normalize(vec2(-v.y / f.w, v.x * n / f.z) + 1e-5)), dbl(normalize(vec2(-0.62 * n, 1.0))), smoothstep(1.05, 1.65, length(v * vec2(1.0, 0.74)))));
    m_ = vec3(0.85 * tear + 0.80 * cheek + 0.45 * bag, 0.85 * fold + 0.60 * bag + 0.80 * nose + 0.45 * temple, bone + 0.35 * cheek); near_ = smoothstep(0.9, 1.9, length(v));
    return vec3(-0.045, 0.026, 0.004) * tear + vec3(-0.095, 0.014, -0.040) * fold + vec3(0.030, 0.0, 0.016) * bone + vec3(-0.055, 0.014, -0.024) * bag + vec3(-0.018, 0.022, 0.008) * cheek + vec3(-0.085, -0.002, -0.034) * nose + vec3(-0.035, -0.012, -0.006) * temple;
  }
  for (int i = 0; i < uFaces; i++) { vec4 f = uFace[i * 3], e = uFace[i * 3 + 1], m = uFace[i * 3 + 2]; vec2 q = p + 0.10 * f.z * (vec2(vnoise(p * 0.026, 82u), vnoise(p * 0.026, 83u)) - 0.5), u = (q - f.xy) / f.zw; if (abs(u.x) > 1.4 || abs(u.y) > 1.9) continue; W = f.z; u.x *= side;
    vec2 lit_ = side > 0.0 ? e.zw : e.xy, dim = side > 0.0 ? e.xy : e.zw; float mid = 0.5 * (e.y + e.w), D = max(m.y - mid, 0.35 * f.w), y = (q.y - mid) / D, far = (dim.x - f.x) * side / W, foot = f.y + f.w;
    /* where the light stops */
    float edge = mix(-0.20, max(far - 0.12, -0.38), smoothstep(-0.90, -0.30, u.y)); edge = mix(edge, -0.29, smoothstep(0.35, 1.0, y)); edge = mix(edge, -0.06, smoothstep(1.05, 1.90, y));
    float away = fall(edge + 0.05, edge - 0.05, u.x), turn_ = (1.0 - away) * fall(edge + 0.27, edge + 0.10, u.x), back = away * smoothstep(0.84, 0.97, length(u));
    float fore = patch_((u - vec2(0.17, mix(-0.95, (mid - f.y) / f.w, 0.36))) / vec2(0.50, 0.25)), cheek = patch_((q - lit_ - vec2(side * 0.10 * W, 0.66 * D)) / vec2(0.29 * W, 0.33 * D)), cheek2 = patch_((q - dim - vec2(-side * 0.08 * W, 0.62 * D)) / vec2(0.24 * W, 0.32 * D)), bone = patch_((q - lit_ - vec2(side * 0.13 * W, 0.34 * D)) / vec2(0.21 * W, 0.085 * D));
    float lids = patch_((q - lit_ + vec2(side * 0.03 * W, 0.07 * D)) / vec2(0.23 * W, 0.15 * D)), lids2 = patch_((q - dim + vec2(-side * 0.03 * W, 0.07 * D)) / vec2(0.24 * W, 0.17 * D));
    /* the nose: a wedge from between the brows to its tip, light along one side of a sharp edge and dark on the other */
    float t = (q.y - mid + 0.10 * D) / max(m.w - mid + 0.10 * D, 1.0), nw = mix(0.05, 0.155, clamp(t * t, 0.0, 1.0)), xn = (p.x - mix(0.5 * (e.x + e.z), m.z, clamp(t, 0.0, 1.0))) * side / W, on = smoothstep(0.0, 0.14, t) * fall(1.13, 1.04, t);
    float ridge = on * smoothstep(-0.008, 0.012, xn) * fall(0.080, 0.056, xn), flank = on * fall(0.008, -0.010, xn) * smoothstep(-nw - 0.030, -nw + 0.005, xn), wing = on * smoothstep(0.065, 0.085, xn) * fall(nw + 0.030, nw, xn) * smoothstep(0.45, 0.8, t);
    float under = patch_((q - m.zw - vec2(-side * 0.05 * W, 0.105 * D)) / vec2(0.17 * W, 0.055 * D)), over_ = patch_((q - vec2(m.x, mix(m.w, m.y, 0.58))) / vec2(0.30 * W, 0.13 * D)), lap = patch_((q - m.xy - vec2(0.0, 0.24 * D)) / vec2(0.20 * W, 0.055 * D)), chin = patch_((q - vec2(m.x + side * 0.05 * W, mix(m.y, foot, 0.62))) / vec2(0.27 * W, 0.115 * f.w)), jaw = smoothstep(0.86, 0.97, length(u)) * smoothstep(0.45, 0.75, u.y), neck = smoothstep(0.97, 1.09, u.y);
    /* one plane over the other, the way he laid them; not a sum of shadows */
    d = vec3(-0.030, 0.002, 0.004); d = mix(d, vec3(-0.066, 0.026, 0.024), 0.75 * turn_); d = mix(d, vec3(-0.010, 0.000, 0.016), fore); d = mix(d, uMode == 2 ? vec3(-0.050, 0.028, 0.022) : vec3(-0.060, 0.040, 0.010), 0.75 * cheek); d = mix(d, vec3(0.008, 0.014, 0.000), bone); d = mix(d, vec3(-0.062, -0.006, -0.002), 0.5 * over_); d = mix(d, vec3(0.010, 0.012, 0.004), chin);
    d = mix(d, vec3(-0.125, 0.018, uMode == 1 ? -0.050 : uMode == 2 ? -0.006 : -0.036), away); /* his shaded cheeks (self-portrait, 1917): L 0.51 to 0.56, C 0.05, h 18 to 25, with blue strokes in them */ d = mix(d, vec3(-0.125, 0.040, uMode == 2 ? -0.004 : -0.018), 0.75 * away * cheek2); d += vec3(0.040, -0.014, -0.008) * back;
    d = mix(d, vec3(-0.120, 0.016, -0.034), 0.75 * lids); d = mix(d, vec3(-0.190, 0.012, -0.060), 0.80 * lids2); d = mix(d, vec3(0.012, 0.008, 0.016), ridge); d = mix(d, vec3(-0.165, 0.018, -0.050), flank); d = mix(d, vec3(-0.080, 0.056, 0.026), 0.8 * wing); d = mix(d, vec3(-0.200, 0.026, -0.040), 0.9 * under); d = mix(d, vec3(-0.115, 0.020, -0.018), 0.8 * lap); d = mix(d, vec3(-0.110, 0.018, -0.030), 0.8 * jaw); d = mix(d, vec3(-0.085, 0.026, uMode == 2 ? 0.006 : -0.010), neck); /* the neck is skin in shade, not a violet collar */
    /* the brush: in arcs over the forehead, down the nose, round the cheek, down the side from temple to jaw, across the chin */
    vec2 round_ = normalize(vec2(-u.y / f.w, u.x * side / f.z) + 1e-5), r1_ = q - lit_ - vec2(-side * 0.10 * W, 0.40 * D); way = dbl(normalize(vec2(0.62 * side, 1.0))); way = mix(way, dbl(normalize(vec2(-r1_.y, r1_.x) + 1e-4)), clamp(cheek + bone, 0.0, 1.0)); way = mix(way, dbl(normalize(vec2(1.0, 0.45 * u.x * side))), max(fall(-0.30, -0.55, y), max(lids, lids2)));
    way = mix(way, dbl(vec2(0.10 * side, 1.0)), max(ridge, flank)); way = mix(way, dbl(normalize(vec2(1.0, -0.35 * u.x * side))), max(max(chin, over_), max(lap, under))); way = half_(mix(way, dbl(round_), max(0.85 * away * (1.0 - max(lids2, flank)), smoothstep(0.70, 0.95, length(u)))));
    m_ = vec3(clamp(cheek + 0.7 * turn_ + wing + 0.5 * cheek2, 0.0, 1.0), clamp(away + 0.7 * max(lids, lids2) + flank + under + jaw + neck, 0.0, 1.0), clamp(fore + bone + ridge + 0.6 * chin, 0.0, 1.0));
    near_ = smoothstep(0.16, 0.46, min(min(distance(q, lit_), distance(q, dim)), min(distance(q, m.zw), 1.15 * distance(q, m.xy))) / W); break; }
  return d;
}
/* Few strokes and broad ones, a quarter to a third of the face long, each a colour of its own beside its neighbour (Pere Paul: 2 to 4 cm on a head of 12); then a small number of thin bent ones: cream in the light, red where blood is near, violet and grey-green in the shade */
void flesh(inout Touch t, Field f, vec4 r0, vec4 r1, vec4 r2){
  bool lone = uFaces < 0; float S = lone ? 2.3 : brushFor(headAt(f.p)); if (uPass == 4 || r2.z > (uPass == 5 ? 1.0 : uPass == 1 ? 0.70 / (S * S) : (uPass == 2 ? 0.095 : 0.060) / (S * S))) { t.alpha = 0.0; return; } /* most are not painted: do not work them out */
  vec3 m; vec2 way = f.dir; float close, L = lone ? 0.10 : broadLight(f.p); vec3 d = planes(f.p, m, close, way); d *= uMode == 1 ? vec3(1.05, 0.72, 0.72) : uMode == 2 || uNight > 0.5 ? vec3(1.30, 1.0, 1.0) : vec3(1.0); /* only his full daylight has the steeper scale of key_ */
  float ruddy = smoothstep(0.0, 0.02, f.lab.y) * smoothstep(0.0, 0.03, f.lab.z);
  vec3 c = vec3(f.lab.x - 0.020 + 0.06 * clamp(L * 1.4, -0.5, 0.35), f.lab.yz * mix(vec2(0.9), lone ? vec2(0.92, 0.84) : vec2(0.66, 0.90), ruddy)) + d;
  if (!lone) { vec2 up = normalize(f.p - headAt(f.p).xy + 1e-4); if (matAt(f.p + up * 13.0 * S) == 7) { c += vec3(-0.105, 0.012, -0.034) * (uMode == 1 ? 0.7 : 1.0) * mix(0.10, 1.0, close); m.y = max(m.y, 0.8); m.z = 0.0; } } /* hair throws its shadow on the forehead */
  float run = atan(way.y, way.x) + (lone ? 0.50 : 0.26) * even(vnoise(f.p * (lone ? 0.006 : 0.012), 85u)); t.ang = run + even(r2.x) * 0.26; t.bend = (vnoise(f.p * 0.010, 86u) < 0.5 ? -1.0 : 1.0) * mix(0.0, 0.45, r2.y);
  if (uPass == 5) { c.x -= 0.012; c = broken(c, vec3(0.04, 0.014, 0.20), r1); t.len = 47.0 * max(S, 0.9); t.wid = 27.0 * max(S, 1.0) * mix(0.85, 1.0, close); /* never smaller than its grid: on a small head the canvas would show like scratches */ t.lab = c; t.lab2 = c + vec3(0.03, 0.0, 0.0); t.brush = pick(TOUCH, r1.w); t.dry = 0.1; t.height = 0.3; rim = 11.0; slack = 7.0; return; }
  float k = mix(0.42, 1.0, close), shade_ = min(m.y, 1.0);
  if (uPass == 1) {
    if (r2.z > 0.21 / (k * S * S * mix(0.75, 1.0, close))) { t.alpha = 0.0; return; } /* so few that most of them are seen whole */
    vec3 other = shade_ > 0.5 ? (r1.x < 0.40 ? C_shadow + vec3(0.06, 0.012, 0.018) : r1.x < 0.75 ? vec3(0.560, 0.066, -0.004) : vec3(0.600, -0.014, 0.018)) : (r1.x < 0.40 ? C_cloud - vec3(0.03, 0.0, 0.0) : r1.x < 0.72 ? vec3(0.765, 0.036, 0.092) : vec3(0.715, 0.078, 0.036));
    c = broken(c, vec3(0.050, 0.020, 0.26), r1); if (r1.w < 0.42) c = vec3(c.x + 0.4 * (other.x - c.x) * (shade_ > 0.5 ? 0.5 : 1.0), mix(c.yz, other.yz, mix(0.30, 0.62, r1.y) * mix(0.4, 1.0, ruddy) * (shade_ > 0.5 ? 0.45 : 0.65)));
    t.len = mix(38.0, 82.0, r0.z) * S * k; t.wid = mix(9.5, 17.0, r0.w) * S * mix(0.62, 1.0, close); t.brush = pick(r2.w < 0.72 ? TOUCH : r2.w < 0.88 ? DRAG : COMMA, r2.w * 7.3 - floor(r2.w * 7.3)); t.dry = 0.34; t.height = 0.85; t.lab2 = c + vec3(0.045, 0.004, 0.010);
  } else {
    float blood = 0.70 * min(m.x, 1.0) * ruddy * (1.0 - shade_); vec3 fine = shade_ > 0.5 ? (r1.x < 0.5 ? mix(c, C_shadow, 0.55) + vec3(0.05 * even(r1.z), 0.0, 0.0) : mix(c, vec3(0.660, -0.010, 0.014), 0.45)) : r1.x < 0.55 + 0.4 * m.z ? mix(c, C_cloud, 0.50) + vec3(0.02, 0.0, 0.0) : mix(c, vec3(0.760, 0.030, 0.096), 0.55);
    c = r1.w < blood ? mix(c, vec3(0.640, 0.112, 0.056), mix(0.30, 0.62, r1.y)) : fine; c.yz *= uMode == 1 ? 0.75 : 1.0;
    t.len = mix(26.0, 60.0, r0.z) * S * k; t.wid = mix(4.2, 8.2, r0.w) * S * mix(0.7, 1.0, close); t.ang = run + even(r2.x) * 0.14; t.brush = pick(r1.z < 0.45 ? COMMA : r1.z < 0.75 ? DRAG : TOUCH, r2.w); t.alpha = 0.90; t.dry = 0.55; t.height = 1.0; t.lab2 = c + vec3(0.035, 0.0, 0.008);
  }
  rim = 8.0; t.lab = c; slack = r2.y < 0.5 ? 1.0 : 5.0;
}
/* the coat of a dog or a cat (the terrier on Madame Paul's lap, 1882): one mass, light above and dark below, in which neighbours are close in tone; long bent strokes grow out of it in tufts,
   and only a few of them are dark, red or cool. Light beside dark, straw by straw, would be thatch */
void fur(inout Touch t, Field f, vec4 r0, vec4 r1, vec4 r2){
  if (uPass == 4 || r2.z > (uPass == 5 ? 1.0 : uPass == 1 ? 0.46 : uPass == 2 ? 0.20 : 0.12)) { t.alpha = 0.0; return; }
  float form = lit(f.n), tuft = vnoise(f.p * 0.020, 49u) - 0.5, small = smoothstep(0.62, 0.88, f.detail), k = r1.w; vec2 across = vec2(-f.dir.y, f.dir.x) * 24.0; if (partAt(f.p + across) != f.part || partAt(f.p - across) != f.part) small = max(small, 0.45); /* legs and ears */
  vec3 c = shine(f.lab, form + 0.35 * tuft, 1.1); c.x += 0.13 * clamp(form, -0.65, 0.40) + 0.04 * tuft; c = mix(c, C_shadow, 0.14 * fall(0.0, -0.5, form)); c = mix(c, C_cloud, 0.20 * smoothstep(0.05, 0.40, form));
  t.ang = atan(f.dir.y, f.dir.x) + 0.55 * even(vnoise(f.p * 0.012, 48u)) + even(r2.x) * 0.12; t.bend = (vnoise(f.p * 0.013, 46u) + 0.08 * even(r2.y) < 0.5 ? -1.0 : 1.0) * mix(0.35, 1.15, r0.y); /* tufts lie side by side, they do not cross */
  if (uPass == 5) { c.x -= 0.035; c = broken(c, vec3(0.035, 0.014, 0.22), r1); t.len = 46.0 * mix(1.0, 0.62, small); t.wid = 25.0 * mix(1.0, 0.62, small); t.lab = c; t.lab2 = c + vec3(0.03, 0.0, 0.006); t.brush = pick(TOUCH, r1.w); t.dry = 0.15; t.height = 0.3; slack = 5.0; return; }
  float shade_ = fall(0.05, -0.35, form); vec3 dark = mix(c, C_shadow, 0.20) + vec3(-0.13, 0.006, 0.0);
  c = k < 0.05 + 0.10 * shade_ ? dark : k < 0.17 ? mix(c, C_shadow + vec3(0.16, 0.0, 0.0), 0.26) : k < 0.23 ? mix(c, C_fruit, 0.30) : k < 0.33 ? mix(c, C_pollen, 0.24) : k < 0.33 + 0.28 * (1.0 - shade_) ? mix(c, C_cloud, 0.28) + vec3(0.02, 0.0, 0.004) : c;
  c = broken(c, vec3(0.034, 0.013, 0.20), r1); if (uPass > 1) c.x += 0.02 + 0.05 * max(form, 0.0);
  t.len = mix(34.0, 78.0, r0.z) * mix(1.0, 0.50, small); t.wid = mix(6.0, 11.0, r0.w) * mix(1.0, 0.62, small) * (uPass > 1 ? 0.62 : 1.0); t.brush = pick(uPass == 3 ? DRAG : r1.x < 0.7 ? COMMA : TOUCH, r2.w); t.dry = uPass == 3 ? 0.75 : 0.42; t.height = 0.95;
  t.lab = c; t.lab2 = c + vec3(0.035, 0.0, 0.008); slack = r2.y < 0.4 ? 4.0 : 13.0;
}
/* the curtain (stage.ts marks it) hangs still at its rail and stirs at its foot */
float sway(vec2 p){ return 4.5 * smoothstep(60.0, 640.0, p.y) * smoothstep(0.0, 70.0, p.x) * sin(uTime * 0.42 + p.x * 0.012 - p.y * 0.0045); }
/* everything built, worn, fired, furred or drawn without a name */
void things(inout Touch t, Field f, vec4 r0, vec4 r1, vec4 r2){
  if (f.mat == 13 && f.glow > 0.03) { fur(t, f, r0, r1, r2); return; } /* people.ts marks fur */
  if (f.mat == 11 && uFaces != 0 && f.detail < 0.75) { flesh(t, f, r0, r1, r2); return; }
  float L = f.mat == 11 ? broadLight(f.p) : lit(f.n), flow = atan(f.dir.y, f.dir.x), small = smoothstep(0.45, 0.95, f.detail); vec3 c = shine(f.lab, L, 1.0), amt = vec3(0.065, 0.018, 0.20); vec2 size = vec2(26.0, 7.5); float wander = 0.22;
  if (f.mat == 9) { size = vec2(36.0, 11.0); flow = -0.30 + 0.5 * even(vnoise(f.p * 0.012, 37u)); amt = vec3(0.058, 0.030, 0.42); wander = 0.34; float dap = vnoise(f.p * 0.022 + 3.0, 38u), sunny = uMode == 1 ? 0.2 : 1.0; c = mix(c, C_shadow + vec3(0.17, 0.012, -0.012), 0.50 * sunny * smoothstep(0.52, 0.70, dap)); c = mix(c, C_cloud, 0.40 * sunny * fall(0.44, 0.26, dap));
    if (uPass != 5 && r1.w > 0.84) c = mix(c, r2.z < 0.4 ? C_petal : r2.z < 0.7 ? C_skyLow : C_foliageLight + vec3(0.06, 0.0, 0.0), 0.48 * sunny); } /* sunlit plaster holds rose, sky and the green of the garden */
  if (f.mat == 8) { size = f.bulge < 0.05 ? vec2(20.0, 6.5) : vec2(26.0, 8.0); amt = vec3(0.05, 0.014, 0.24); wander = 0.4; if (f.bulge < 0.05) flow = -0.55; }
  if (f.mat == 11) { size = vec2(27.0, 10.0); amt = vec3(0.030, 0.018, 0.22); wander = 0.30; float spot = vnoise(f.p * 0.014, 39u), warm = smoothstep(-0.05, 0.22, L) * (1.0 - small), sh = fall(-0.10, -0.45, L) * (1.0 - small);
    c = hueShift(c, 0.24 * warm, 1.0 + 0.20 * warm); c = mix(c, C_fruit + vec3(0.14, 0.0, 0.0), 0.20 * smoothstep(0.52, 0.75, spot) * (1.0 - small)); c = mix(c, vnoise(f.p * 0.03, 40u) < 0.55 ? C_shadow + vec3(0.20, 0.015, 0.0) : C_foliage + vec3(0.10, 0.0, 0.0), 0.26 * sh); }
  if (f.mat == 12) { size = vec2(40.0, 10.0); amt = vec3(0.055, 0.022, 0.30); float s = fall(0.0, -0.40, L), l = smoothstep(0.02, 0.24, L); c = mix(c, C_shadow + vec3(0.02, 0.014, 0.0), 0.36 * s); c = mix(c, C_cloud, 0.42 * l * smoothstep(0.25, 0.6, vnoise(f.p * 0.045, 54u))); if (uPass != 5 && r1.w > 0.90) c = mix(c, C_petal, 0.36); } /* light on one shoulder, violet on the other side */
  if (f.mat == 12 && uFaces > 0 && f.glow < 0.01 && f.p.y > headAt(f.p).y) { /* under a big face a coat is a few long strokes falling with its folds (Pere Paul, 1882), not a fleece */
    vec4 h = headAt(f.p); size = vec2(104.0, 27.0) * clamp(h.z / 130.0, 0.8, 1.3); amt.x = 0.042; flow = 1.5708 - 0.50 * clamp((f.p.x - h.x) / (2.0 * h.z), -1.0, 1.0) + 0.50 * even(vnoise(f.p * 0.007, 88u)); wander = 0.10; if (uPass == 1 && r2.z > mix(0.28, 0.60, smoothstep(720.0, 800.0, f.p.y)) || uPass > 1 && r2.z > 0.07) { t.alpha = 0.0; return; } }
  if (f.mat == 12 && uFaces == 0 && f.detail < 0.22 && f.glow < 0.01) { size = vec2(84.0, 22.0); amt.x = 0.042; flow = 1.5708 + 0.55 * even(vnoise(f.p * 0.007, 88u)); wander = 0.10; if (uPass > 1 && r2.z > 0.09) { t.alpha = 0.0; return; } } /* and the same under a small one */
  if (f.mat == 13 || f.mat == 14) { float turn = -0.75 + 1.9 * even(vnoise(f.p * 0.0085 + 9.0, 58u)); vec2 d = mix(dbl(vec2(cos(turn), sin(turn))), dbl(f.dir), smoothstep(0.42, 0.58, f.detail) * 0.92 + 0.08); d = half_(d); flow = atan(d.y, d.x); }
  bool plain = (f.mat == 13 || f.mat == 14) && f.detail < 0.5;
  if (f.mat == 13) { size = plain ? vec2(31.0, 12.5) : mix(vec2(44.0, 13.0), vec2(24.0, 8.0), smoothstep(0.62, 0.82, f.detail)); amt = plain ? vec3(0.062, 0.028, 0.38) : vec3(0.075, 0.022, 0.26); wander = plain ? 0.42 : 0.45;
    if (plain && uPass != 5) { float g = r2.x * 0.5 + 0.5 * r1.w, loud = uMode == 1 && f.glow > 0.01 ? 0.05 : uMode == 2 && f.glow > 0.02 ? 0.24 : 0.43; /* the fog swallows single notes */ if (L > 0.0 && g < 0.20) c = mix(c, C_cloud, loud); else if (L < 0.02 && g > 0.80) c = mix(c, r2.w < 0.6 ? C_shadow : C_waterDeep, loud); else if (g > 0.47 && g < 0.53) c = mix(c, C_foliage, 0.7 * loud); } /* cream on its lit side, violet and blue in its shade */ }
  bool broad = f.mat == 13 && f.glow > 0.01; float big = clamp((0.45 - f.detail) / 0.25, 0.0, 1.0);
  float curve = broad ? length(f.n.xy) : 0.0; bool gone = false, mist = broad && uMode == 1; /* in the fog a body is one tone: the hull of 1872 varies by 0.014 in lightness */
  if (broad) { /* a thing nobody has a name for (stage.ts marks it) is no animal: a few long loaded touches that go round its form, the larger it is the broader. Short ones laid to and fro were a fleece */
    flow = curve > 0.20 + 0.20 * r2.w ? atan(f.n.x, -f.n.y) : -0.62 + 0.16 * even(r0.w);
    size = mix(vec2(34.0, 12.0), vec2(98.0, 27.0), big); amt = uMode == 1 ? vec3(0.010, 0.007, 0.10) : vec3(0.040, 0.020, 0.30); wander = 0.10; gone = r2.z > (uPass == 1 ? mix(0.80, 0.34, big) : uPass == 2 ? mix(0.20, 0.07, big) : uPass == 3 ? 0.05 : 0.0); }
  if (f.mat == 5 || f.mat == 6 || f.mat == 10) { size = vec2(38.0, 10.0); flow = f.mat == 10 ? flow : 0.03; }
  bool plank = f.mat == 10 && f.glow > 0.01 && f.glow < 0.03; /* the boards of a table: long strokes with the grain, and the sky lies on them */
  if (plank) { size = vec2(74.0, 13.0); amt = uPlace == 4 ? vec3(0.030, 0.014, 0.14) : vec3(0.045, 0.020, 0.26); wander = 0.06; gone = r2.z > (uPass == 1 ? 0.62 : uPass == 2 || uPass == 3 ? 0.20 : 1.0); if (uPass != 5) { float k = uPlace == 4 ? 0.35 : 1.0; if (r1.w > 0.76) c = mix(c, C_cloud, 0.34 * k); else if (r1.w < 0.13) c = mix(c, C_shadow, 0.40 * k); } }
  if (f.mat == 10 && !plank && uPlace != 4 && f.bulge < 0.3 && f.detail < 0.7) { /* a warm roof with cool notes: violet, rose, a little moss */
    float moss = vnoise(f.p * vec2(0.018, 0.030), 55u), sunny = uMode == 1 ? 0.3 : 1.0; size = vec2(31.0, 9.5); amt = vec3(0.060, 0.028, 0.32); wander = 0.36; c = mix(c, C_shadow + vec3(0.10, 0.02, 0.0), 0.38 * sunny * smoothstep(0.54, 0.74, moss)); c = mix(c, C_pollen, 0.22 * sunny * fall(0.44, 0.26, moss));
    if (uPass != 5) { if (r1.w > 0.84) c = mix(c, C_shadow + vec3(0.18, 0.0, 0.0), 0.50 * sunny); else if (r1.w < 0.10) c = mix(c, C_petal, 0.45 * sunny); else if (r1.w < 0.16) c = mix(c, C_foliageLight, 0.40 * sunny); } }
  if (f.mat == 10 && !plank && uPlace == 4 && f.p.y > uHorizon - 4.0 && f.bulge < 0.05) { float w = lucky(vec2(f.p.x * 0.010, f.p.y * 0.030), 56u), e = vnoise(vec2(f.p.x * 0.020, f.p.y * 0.050), 57u); c = mix(c, C_petal, 0.16 + 0.22 * fall(900.0, 100.0, f.p.x)); c = mix(c, C_shadow, 0.24 * smoothstep(0.3, 1.0, (f.p.x * 0.6 + (f.p.y - uHorizon)) / 900.0)); if (uPass != 5 && r1.w < 0.10 * smoothstep(0.42, 0.66, e)) c = mix(c, mix(C_foliageDark, C_waterDeep, 0.45), 0.36); else if (uPass != 5 && r1.w > 1.0 - 0.34 * fall(0.50, 0.30, w)) c = mix(c, C_petal, 0.6); else c = mix(c, C_shadow, 0.20 * w); size = vec2(33.0, 9.5); flow = 0.22 * even(w); amt = vec3(0.045, 0.02, 0.20); }
  if (f.mat == 14) { size = vec2(32.0, 11.0); amt = vec3(0.050, 0.024, 0.28); wander = 0.35; c.x += even(r2.w) * 0.02; }
  if (f.mat == 15) { size = vec2(24.0, 6.0); if (f.detail < 0.65) flow = 0.05; /* on the ground it lies flat, under an eave or in a doorway it runs along */ amt = vec3(0.05, 0.014, 0.25); }
  t.ang = flow + even(r2.x) * wander; t.bend = 0.32 * smoothstep(0.10, 0.45, curve) + even(r2.y) * (broad ? 0.06 : 0.2);
  bool skin = f.mat == 11;
  if (uPass == 5) { c.x -= skin || mist ? 0.012 : 0.045; c = broken(c, amt * 0.6, r1); t.len = 38.0 * mix(1.0, 0.74, small); t.wid = 22.0 * mix(1.0, 0.80, small); t.lab = c; t.lab2 = c + vec3(0.03, 0.0, 0.0); t.brush = pick(TOUCH, r1.w); t.dry = 0.2; t.height = 0.3; if (f.mat != 15) rim = 11.0; slack = 2.0; return; }
  c = broken(c, amt, r1); t.len = size.x * mix(0.6, 1.4, r0.z) * mix(1.0, 0.42, small); t.wid = size.y * mix(0.7, 1.3, r0.w) * mix(1.0, 0.55, small); t.brush = pick(r1.w < 0.75 ? TOUCH : DRAG, r2.w); t.dry = skin ? 0.42 : 0.60; t.height = skin ? 0.7 : 0.9;
  if (f.mat == 15) c = mix(c, C_shadow + vec3(uMode == 0 ? -0.05 : 0.0, 0.0, 0.0), uMode == 0 ? 0.30 + 0.35 * r1.w : uMode == 2 ? 0.45 + 0.35 * r1.w : 0.35 * r1.w); /* cast shadows are blue and violet, never brown */
  bool worn = f.mat == 12; /* cloth: few, long touches */
  if (uPass == 2) { if (r2.z > (plain ? 0.30 : worn ? 0.24 : 0.45)) { t.alpha = 0.0; return; } c.x += mist ? 0.006 : (skin || plain ? 0.012 : 0.03) + 0.05 * max(L, 0.0); if (!worn) { t.len *= 0.75; t.wid *= 0.72; } if (r2.w < (plain ? 0.05 : 0.10) && !skin) c = mix(c, r2.x < 0.5 ? C_petal : C_waterLight, (plain ? 0.28 : 0.45) * smoothstep(0.15, 0.55, c.x)); }
  if (uPass == 3) { if (r2.z > (plain ? 0.12 : worn ? 0.10 : 0.24) * smoothstep(-0.6, 0.1, L)) { t.alpha = 0.0; return; } c += vec3(mist ? 0.022 : skin ? 0.045 : worn ? 0.05 : 0.075, 0.0, mist ? 0.003 : 0.015); t.brush = pick(DRAG, r2.w); t.dry = 0.95; t.wid *= 0.8; }
  if (uPass == 4) { if (f.detail < (skin ? 0.75 : 0.45) || worn || plank && uPlace == 4) { /* small dabs on boards were holes in tin */ t.alpha = 0.0; return; } t.len = mix(12.0, 6.0, small); t.wid = mix(5.0, 3.2, small); t.dry = 0.2; t.brush = pick(TOUCH, r2.w); c = f.lab; c = broken(c, amt * 0.55, r1); }
  if (broad) { t.wid = max(t.wid, 7.0); t.dry = 0.34; } if (gone) t.alpha = 0.0; /* an early exit here would cost every first visitor half a second of building */
  if (f.detail < 0.8 && f.mat != 15 && uPass != 4) rim = broad ? mix(9.0, 17.0, big) : 8.0; t.lab = c; t.lab2 = c + vec3(mist ? 0.015 : 0.04, 0.0, mist ? 0.002 : 0.008); slack = r2.y < 0.5 || f.detail > 0.6 || broad ? 1.0 : 5.0;
}

/* a wall behind a sitter or a vase: broad thin scrubs that hardly differ (his: contrast 0.018 to 0.020 within 5 cm, C 0.020 to 0.026), so that the sitter is what moves.
   Nobody in the room stirs, but the light does: its blue and green patches wander like light through leaves, and the thin strokes on top come and go in 18 to 30 s */
void wall(inout Touch t, Field f, vec4 r0, vec4 r1, vec4 r2){
  vec3 c = f.lab; float n = vnoise(f.p * 0.006 + 4.0 + uTime * vec2(0.010, 0.004), 35u); c = mix(c, C_skyHigh, 0.26 * smoothstep(0.4, 0.8, n)); c = mix(c, C_foliage, 0.18 * fall(0.55, 0.2, n)); c.yz *= 0.82;
  if (uMode == 2) { /* evening comes in: mauve on the lit side of the sitter, orange behind the shaded one (Wheatstacks at sunset: L 0.62 h 330 beside L 0.68 C 0.096 h 55) */
    float ember = smoothstep(-0.10, 0.95, (uKey.x < 0.0 ? 1.0 : -1.0) * (f.p.x - 500.0) / 500.0 + 0.50 * (n - 0.5) + 0.30 * (f.p.y / 800.0 - 0.5)); c = mix(c, vec3(0.700, 0.052, 0.076), 0.66 * ember * (1.0 - 0.8 * uNight)); }
  t.ang = 1.15 + even(vnoise(f.p * 0.0042, 36u)) * 0.6 + even(r2.x) * 0.75; /* not combed: within 3 cm his strokes agree by 0.31, from one patch to the next they turn 16 degrees (Pere Paul, 1882) */ t.bend = even(r2.y) * 0.30;
  if (uPass == 0) { c.x -= 0.03; c = broken(c, vec3(0.022, 0.008, 0.12), r1); t.lab = c; t.lab2 = c + vec3(0.02, 0.0, 0.0); t.len = 84.0; t.wid = 27.0; t.brush = pick(SCRUB, r1.w); t.dry = 0.4; t.height = 0.22; return; }
  if (r2.z > (uPass == 1 ? 0.25 : uPass == 2 ? 0.10 : 0.05) || uPass > 3) { t.alpha = 0.0; return; }
  c = broken(c, vec3(0.042, 0.012, 0.30), r1); if (uPass > 1) c.x += 0.015; t.len = mix(54.0, 116.0, r0.z); t.wid = mix(13.0, 25.0, r0.w); if (uPass > 1) { t.len *= 0.6; t.wid *= 0.45; }
  float life = fract(uTime / (18.0 + 12.0 * r2.w) + r1.w * 7.0); t.p += (life - 0.5) * 7.0 * vec2(cos(t.ang), sin(t.ang));
  t.lab = c; t.lab2 = c + vec3(0.020, 0.0, 0.003); t.brush = pick(SCRUB, r2.w); t.alpha = 0.9 * smoothstep(0.0, 0.25, life) * fall(1.0, 0.75, life); t.dry = 0.66; t.height = 0.3;
  if (uFaces > 0) { vec4 h = headAt(f.p); if (distance(f.p, h.xy) < h.z * 0.62 + 60.0) slack = 5.0; } /* the wall stops at the hair: a stroke of 100 units across a head of 130 tears a hole in it */
}

/* sun, moon and stars: no hard rim, short stiff touches */
void light(inout Touch t, Field f, vec4 r0, vec4 r1, vec4 r2){
  vec3 c = f.lab; t.ang = -0.5 + even(r2.x) * 0.7; t.bend = even(r2.y) * 0.4; float big = 0.0, out_ = 0.0;
  for (int i = 0; i < uLightCount; i++) { vec4 l = uLights[i]; vec2 d = f.p - l.xy; if (length(d) > l.z * (l.w > 1.5 ? 2.2 : 1.5)) continue;
    if (uWetSun > 0 && l.w < 0.5 && length(d) < l.z * 1.4) { t.alpha = 0.0; return; } /* a sun in the fog is one wet stroke, laid by hand (stage.ts) */
    if (l.w > 0.5) { big = smoothstep(38.0, 95.0, l.z); out_ = min(length(d) / l.z, 1.2) * (l.w > 1.5 ? 0.85 : 1.0); t.ang = mix(t.ang, angle(l.w < 1.5 ? vec2(-d.y, d.x) : d) + even(r2.x) * 0.7, step(0.01, big)); } }
  /* a great star or moon is built like everything of his: cream where it is hottest, its own colour in broken strokes round that, blue where it cools into the night */
  c = broken(c, mix(vec3(0.03, 0.02, 0.10), vec3(0.08, 0.05, 0.42), big), r1); c.x += 0.02;
  float hot = big * smoothstep(0.75, 0.05, out_ + even(r2.w) * 0.35), cool_ = big * smoothstep(0.45, 1.0, out_ + even(r2.w) * 0.4); c = mix(c, vec3(0.93, -0.005, 0.055), 0.55 * hot); c = mix(c, vec3(c.x - 0.10, mix(c.yz, vec2(-0.01, -0.09), 0.45)), cool_);
  if (uPass == 5) { t.len = 22.0; t.wid = 11.0; t.dry = 0.2; t.height = 0.5; t.brush = pick(TOUCH, r1.w); t.lab = c; t.lab2 = c; rim = 9.0; slack = 1.0; return; }
  if (uPass > 1 && r2.z > 0.5 || uPass == 4) { t.alpha = 0.0; return; }
  t.len = mix(10.0, 22.0, r0.z) * (1.0 + 0.9 * big); t.wid = mix(5.0, 9.0, r0.w) * (1.0 + 0.6 * big); t.lab = c; t.lab2 = c + vec3(0.03, 0.0, 0.01); t.brush = pick(TOUCH, r2.w); t.dry = 0.3; t.height = 1.2; rim = 8.0; slack = r2.y < 0.7 ? 0.0 : 3.0 + 8.0 * big; /* a small sun is round because its last touches go round */
}

void hand(inout Touch t, Field f, vec4 r0, vec4 r1, vec4 r2){
  bool wide = f.mat <= 2 || f.mat == 4; if (uPass == 0 && !wide || uPass == 5 && wide) { t.alpha = 0.0; return; } mood = moodAt(f.p);
  if (f.mat == 4) water(t, f, r0, r1, r2);
  else if (f.mat == 1 || f.mat == 2) sky(t, f, r0, r1, r2);
  else if (f.mat == 0) wall(t, f, r0, r1, r2);
  else if (f.mat == 3) light(t, f, r0, r1, r2);
  else if (f.mat == 7) leaves(t, f, r0, r1, r2);
  else if (f.mat == 5 || f.mat == 6) meadow(t, f, r0, r1, r2);
  else things(t, f, r0, r1, r2);
  if (t.alpha == 0.0) return; if (rim > 0.0) alongRim(t, f, rim, r2.x); if (slack >= 0.0) stayIn(t, f.part, slack);
  if (f.mat == 12 && f.glow > 0.01 && uPass != 5) t.p.x += sway(f.p);
  if (uMode == 0 && f.mat > 4 && f.mat != 6) { float day = 1.0 - uNight;
    if (uPass == 5) { vec3 u = f.mat == 7 && f.glow < 0.01 ? C_waterDeep : f.mat >= 8 && f.mat <= 11 ? C_shadow : f.lab; t.lab.yz = mix(t.lab.yz, u.yz, 0.35); t.lab2.yz = mix(t.lab2.yz, u.yz, 0.35); } /* never the same colour twice on top of itself */
    if (f.mat == 7 && f.glow < 0.01) day *= 0.65; /* foliage has its own scale */ t.lab.x = mix(t.lab.x, key_(t.lab.x), day); t.lab2.x = mix(t.lab2.x, key_(t.lab2.x), day); }
  if (uMode == 2 && f.mat >= 7 && f.mat <= 13 && f.mat != 11 && (f.glow < 0.01 || f.mat == 12 || (f.mat == 13 || f.mat == 10) && f.glow < 0.02)) { /* evening: rust below, cobalt and violet above, embers where the light strikes (Getty, Wheatstacks) */
    float L = lit(f.n), k = fract(r1.w * 7.13); vec3 to = uPass == 5 ? vec3(0.0, 0.085, 0.062) : L < 0.12 ? (k < 0.5 ? vec3(-0.02, -0.012, -0.110) : vec3(-0.01, 0.046, -0.080)) : vec3(0.02, 0.080, 0.072);
    float much = (uPass == 5 ? 0.40 : k < 0.36 ? 0.42 : 0.0) * (1.0 - 0.5 * uNight) * (f.bulge < 0.05 && f.detail < 0.45 ? 0.35 : 1.0); t.lab = vec3(t.lab.x + to.x, mix(t.lab.yz, to.yz, much)); t.lab2 = vec3(t.lab2.x + to.x, mix(t.lab2.yz, to.yz, much));
    t.lab.x = mix(t.lab.x, 0.62 + (t.lab.x - 0.70) * 1.18, 1.0 - uNight); t.lab2.x = mix(t.lab2.x, 0.62 + (t.lab2.x - 0.70) * 1.18, 1.0 - uNight); }
}

void plan_(){
  ivec2 at = ivec2(gl_FragCoord.xy); uint total = uint(uGrid.x * uGrid.y), inst = uint((at.y - uRow) * 256 + at.x);
  o0 = o1 = o2 = o3 = vec4(0.0); if (inst >= total) return;
  uint n = (inst * uStride + uSalt) % total, key = n * 3u + uSalt * 7919u;
  vec4 r0 = rnd4(key), r1 = rnd4(key ^ 0x5bd1e995u), r2 = rnd4(key ^ 0x9e3779b9u);
  vec2 cell = (vec2(float(n % uint(uGrid.x)), float(n / uint(uGrid.x))) + 0.5) / vec2(uGrid) * BOARD;
  Field f; f.p = cell + (r0.xy - 0.5) * uJitter / vec2(uGrid) * BOARD; vec4 id = idAt(f.p); vec2 q = clamp(f.p, vec2(0.0), BOARD) / BOARD;
  f.mat = int(id.r * 255.0 + 0.5); f.part = int(id.g * 255.0 + 0.5); f.glow = id.a;
  /* air and water are smooth: read them sharp, or the colours of whatever stands in front leak into a halo */
  f.lab = colourAt(f.p, f.mat <= 1 || f.mat == 4 ? 0.0 : uLod); vec4 fl = textureLod(uFlow, q, 0.0); f.dir = half_(fl.xy); f.conf = fl.z;
  vec4 fo = textureLod(uForm, q, 0.0); f.n = vec3(fo.xy, sqrt(max(1.0 - dot(fo.xy, fo.xy), 0.02))); f.h = fo.z; f.bulge = fo.w; f.detail = textureLod(uGuide, q, 0.0).a;
  Touch t; t.p = f.p; t.ang = t.bend = 0.0; t.len = uSize.x; t.wid = uSize.y; t.lab = t.lab2 = f.lab; t.alpha = 1.0; t.dry = 0.4; t.height = 1.0; t.brush = 0.0;
  hand(t, f, r0, r1, r2);
  if (t.alpha < 0.02 || t.len < 0.5 || t.wid < 0.3) return;
  o0 = vec4(t.p - cell, r2.w < 0.5 ? -t.len : t.len, r2.z < 0.5 ? -t.wid : t.wid);
  o1 = vec4(fromLab(t.lab), t.alpha); o2 = vec4(fromLab(t.lab2), t.height); o3 = vec4(t.ang, t.bend, t.brush, t.dry);
}
uniform int uQuarter; void inner_(){ plan_(); oAll = uQuarter == 0 ? o0 : uQuarter == 1 ? o1 : uQuarter == 2 ? o2 : o3; }

void main(){ inner_(); if (isnan(oAll.x)) oAll.x = 0.0; }
