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

uniform float uTime, uNight, uHorizon, uSeed, uImagination;
uniform vec3 uKey;                 /* direction light comes from; y down, z to the viewer */
uniform vec4 uLights[12];  /* x, y, r, kind: 0 sun, 1 moon, 2 star, 3 lamp */
uniform int uLightCount;
#define STRAY 13.2

in vec2 uv; in vec2 p; layout(location = 0) out vec4 o; layout(location = 1) out vec4 o1;
uniform sampler2D uPaper, uSoak, uSharp, uAlbedo, uForm, uIds; uniform vec3 uBase; uniform float uSettle, uSlant, uWashed, uUnit, uMetal, /* the far edge of open water */ uBrim;
uniform vec4 uFocus[64]; /* how much each part matters to the eye, 0 to 1 */
float focusAt(vec2 q){ int n = int(texelFetch(uIds, ivec2(clamp(q, vec2(0.0), BOARD - 1.0)), 0).g * 255.0 + 0.5); return uFocus[n >> 2][n & 3]; }
float fine(float size){ return smoothstep(0.30, 0.85, size / uUnit / 2.5); }
/* a wash is stored as the colour it dries to on clean paper; here it is turned back into density */
vec3 washAt(vec2 q){ vec2 k = q / BOARD; vec3 c = textureLod(uSharp, k, 0.0).rgb; if (uSettle < 1.0) c = mix(textureLod(uAlbedo, k, 0.0).rgb, c, uSettle); return -log(clamp(toLinear(c) / toLinear(uBase), 0.02, 1.25)); }
/* one lap of a flat brush over water, i laps down from its far edge: how much colour it left at q */
float lap(vec2 q, float r, float i, float d, float streak){
  float at = r - i - 0.5, size = mix(0.38, 0.62, smoothstep(0.24, 0.62, vnoise(vec2(q.x / mix(60.0, 170.0, d) + i * 31.7, i * 5.3), 83u))) - abs(at) + 0.12 * (streak - 0.3), soft = 0.04 + 0.6 * fwidth(r);
  float side = min(q.x - 26.0 - 190.0 * vnoise(vec2(i * 3.1, 1.5), 84u) * (0.35 + d), BOARD.x - 26.0 - 190.0 * vnoise(vec2(i * 2.7, 8.5), 85u) * (0.35 + d) - q.x), foot = BOARD.y - 14.0 - 70.0 * vnoise(vec2(q.x / 140.0, 3.5), 86u) - q.y;
  return smoothstep(-soft, soft, size) * (1.0 + 0.34 * smoothstep(0.24, 0.0, size) * step(0.0, at)) * smoothstep(-46.0, 46.0, side + 70.0 * (streak - 0.3)) * smoothstep(-26.0, 26.0, foot + 40.0 * (streak - 0.3));
}
/* On blue and rose ground the sheet itself is the half tone: lead white, brushed on in fine strokes, is the light, and the metal gone
   over once more is the dark. x: how much white lies here, y: how strongly the metal was gone over. Both belong to what the drawing is about. */
vec2 heighten(vec2 p, float tooth){
  float own = 0.0, near = focusAt(p); vec4 f = texture(uForm, p / BOARD) * 0.2;
  /* the volume is read from round about: where two pieces meet their edges would shine like wire */
  for (int i = 0; i < 8; i++) { float a = float(i) * 0.7854; vec2 d = vec2(cos(a), sin(a)); own += focusAt(p + d * 3.0) / 8.0; near = max(near, focusAt(p + d * 6.5) * 0.96); }
  if (near < 0.01 || own < 0.01) return vec2(0.0, near); /* most of a sheet is bare ground */
  for (int i = 0; i < 8; i++) { float a = float(i) * 0.7854; f += texture(uForm, (p + vec2(cos(a), sin(a)) * 9.0) / BOARD) * 0.1; }
  own = smoothstep(0.35, 1.0, own / max(near, 0.01)) * near;
  float lit = dot(vec3(f.xy, sqrt(max(1.0 - dot(f.xy, f.xy), 0.02))), uKey) - uKey.z, round_ = smoothstep(0.10, 0.45, length(f.xy) + f.a);
  float kind = texelFetch(uIds, ivec2(clamp(p, vec2(0.0), BOARD - 1.0)), 0).r * 255.0;
  /* a wall is brushed over thinly, a cloud is nothing but white, flat hair and cloth stay ground */
  float want = mix(kind > 7.5 && kind < 10.5 ? 0.30 : near > 0.97 ? 0.20 : 0.05, smoothstep(-0.02, 0.40, lit), round_); if (kind > 1.5 && kind < 2.5) want = 0.45 + 0.55 * want;
  vec2 along = vec2(cos(uSlant), sin(uSlant)), r = vec2(dot(p, along), dot(p, vec2(-along.y, along.x)) + 5.0 * vnoise(p / 90.0, 91u));
  /* hatched with the tip of the brush: strokes that lie apart in the half light and close up only on the crown of a form */
  float hair = 0.5 + 0.5 * sin(6.2832 * (r.y / 3.1 + 1.5 * vnoise(vec2(r.x / 64.0, r.y / 9.0), 92u))), run_ = vnoise(vec2(r.x / 30.0, r.y / 2.4), 93u);
  float dab_ = smoothstep(0.84 - 1.02 * want, 1.24 - 1.02 * want, hair * 0.50 + run_ * 0.50 + 0.30 * tooth);
  float white = own * mix(want * 0.80, 0.26 * want + 0.62 * dab_ * smoothstep(0.0, 0.25, want), fine(2.2));
  if (kind > 14.5) white = 0.0;
  return vec2(white, near);
}
void inner_(){
  float tooth = texture(uPaper, uv).a - 0.5; vec4 soak = texture(uSoak, uv);
  /* the brush never quite follows the pen: it strays a few units and leaves gaps */
  vec2 q = p + (soak.xy - 0.5) * STRAY;
  vec3 w = washAt(q), b = (washAt(q + vec2(4.6, 1.2)) + washAt(q + vec2(-4.6, -1.2)) + washAt(q + vec2(-1.2, 4.6)) + washAt(q + vec2(1.2, -4.6))) * 0.25;
  float dw = dot(w, vec3(0.333)), db = dot(b, vec3(0.333)), rim = clamp((dw - db) / max(dw, 0.03), 0.0, 1.0);
  /* broad colour was laid with a loaded brush in level laps: streaks, light where it ran dry, darker where two laps meet */
  float kind = texelFetch(uIds, ivec2(clamp(q, vec2(0.0), BOARD - 1.0)), 0).r * 255.0;
  vec4 f = texture(uForm, q / BOARD); float lit = dot(vec3(f.xy, sqrt(max(1.0 - dot(f.xy, f.xy), 0.02))), uKey) - uKey.z;
  if (kind > 13.5 && kind < 14.5) {
    vec2 k = vec2(p.x * 0.985 - p.y * 0.17, p.x * 0.17 + p.y * 0.985 + 7.0 * vnoise(p / vec2(210.0, 90.0), 60u));
    float streak = vnoise(vec2(k.x / 130.0, k.y / 6.5), 61u) * 0.6 + vnoise(vec2(k.x / 80.0, k.y / 2.3), 62u) * 0.4, dry = smoothstep(0.66, 0.92, vnoise(vec2(k.x / 170.0, k.y / 15.0), 63u) * 0.75 + tooth * 0.8 + 0.12);
    float lap = abs(fract(k.y / 31.0 + 0.35 * vnoise(vec2(k.x / 260.0, floor(k.y / 31.0)), 64u)) - 0.5) * 31.0;
    w *= mix(0.72, 1.04, streak) * (1.0 - 0.5 * dry * fine(3.0)) * (1.0 + 0.26 * exp(-lap * lap / 5.0));
  } else if (kind > 3.5 && kind < 4.5) {
    /* water as on his maps: level laps of a flat brush, broad in front and narrow far out, each deeper along its lower edge; paper
       stays open between them, and they run dry at different places before the sheet ends */
    float d = min(abs(q.y - uBrim) / max(BOARD.y - uBrim, 60.0), 1.0), r = sqrt(d) * 13.0 + 0.7 * (vnoise(vec2(q.x / 230.0, d * 5.0), 81u) - 0.5), streak = vnoise(vec2(q.x / 74.0, q.y / 2.1), 82u) * 0.6 + tooth * 0.9 * fine(3.0), i = floor(r);
    w *= mix(1.12, 0.74, d) * (0.74 + 0.5 * streak) * min(1.25, lap(q, r, i, d, streak) + lap(q, r, i + (r - i < 0.5 ? -1.0 : 1.0), d, streak));
  } else {
    /* a colour that is not bistre was rubbed on with chalk, in strokes that lie like the hatching: paper shows between them */
    float other = smoothstep(0.22, 0.55, length(w - dw * vec3(0.57, 0.91, 1.52)) / max(dw, 0.04));
    if (other > 0.0) {
      vec2 along = vec2(cos(uSlant), sin(uSlant)), r = vec2(dot(q, along), dot(q, vec2(-along.y, along.x)));
      float rub = vnoise(r / vec2(46.0, 3.4), 71u) * 0.6 + vnoise(r / vec2(19.0, 1.7), 72u) * 0.4;
      w *= mix(1.0, clamp(0.12 + 1.55 * rub + tooth * 1.1, 0.05, 1.45), other * mix(0.25, 0.92, fine(3.4)));
      /* and where a form meets the light he left the paper: the colour models it, it does not fill it */
      w *= mix(1.0, mix(0.22, 1.14, smoothstep(0.32, -0.04, lit + (rub - 0.5) * 0.16)), other);
    }
  }
  float pool = soak.z, grain = 0.90 + 0.20 * soak.w;
  w *= (0.62 + 0.76 * pool) * (1.0 + 0.85 * rim * rim + 0.35 * rim) * grain;
  /* one thin glaze of bistre over the shaded side of everything round, a second where the form turns away; the brush leaves a soft edge */
  float turn = smoothstep(-0.05, -0.9, lit) + (pool - 0.5) * 0.30 * step(0.01, f.z);
  /* on most sheets a third of a thing at most is touched; now and then he took the brush to all of it */
  turn += 0.17 * uWashed;
  float glaze = 0.17 * smoothstep(0.42, 0.55, turn) + 0.26 * smoothstep(0.66, 0.84, turn) + 0.08 * smoothstep(0.43, 0.49, turn) * smoothstep(0.57, 0.50, turn);
  /* a cloud and a flame have no dark side, and what runs off the sheet does not turn away at its edge */
  glaze *= 1.0 - uMetal; /* and beside the metal point there is no brush */
  glaze *= smoothstep(0.0, 34.0, min(min(p.x, BOARD.x - p.x), BOARD.y - p.y)) * (kind > 1.5 && kind < 3.5 ? 0.0 : 1.0);
  o = vec4(exp(-0.5 * (w + vec3(0.62, 1.0, 1.66) * glaze * grain)), 1.0);
  o1 = uMetal > 0.5 ? vec4(heighten(p, tooth), 0.0, 1.0) : vec4(0.0);
}
void main(){ inner_(); if (isnan(o.x)) o.x = 0.0; }
