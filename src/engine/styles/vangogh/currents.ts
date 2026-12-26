/**
 * Which way his brush runs. The sky is a river of air: level strokes, one stream that climbs and falls across the
 * board, two eddies hung in it, rings round the lights. Directions are added as double angles, which is how the
 * researcher matched The Starry Night to within 7 degrees; the layout here is our own, drawn from the seed.
 *
 * ambient() returns a direction whose length says how bright the air is there: 1 is plain sky, more is the luminous
 * stream. Fields keeps that number in flow.w and the strokes read it back.
 */
import type { ModeId } from './paintbox.ts'

/**
 * Shared by ambient() and by the strokes, which need to know which way the air is moving. `line` names the horizon the currents
 * were mapped with: style.compose may paint another one than the scene's.
 */
export const airGLSL = (line = 'uHorizon') => /* glsl */ `
struct Eddy { vec2 a, b, c; float R, pitch; };
float skyTall(){ return clamp(${line}, 170.0, 640.0); }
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
`

const SKY = /* glsl */ `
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
}`

/** Arles: no whirls. Level and upright brushing in patches, like basket weave; a sun throws rays. */
const WEAVE = /* glsl */ `
vec3 sky(vec2 p){
  /* patches brushed upright drift into level ones; mostly level at night, as over the Rhone */
  float g = vnoise((p + 34.0 * vec2(vnoise(p * 0.021, 3u), vnoise(p * 0.021, 4u))) / vec2(104.0, 66.0) + uSeed, 77u), up = smoothstep(0.52, 0.66, g - 0.10 * uNight);
  float a = 0.16 * sin(p.x * 0.010 + p.y * 0.021 + uSeed) + 0.30 * (vnoise(p / vec2(60.0, 34.0), 78u) - 0.5), b = 1.5708 + 0.30 * (vnoise(p / vec2(34.0, 60.0), 79u) - 0.5); vec2 V = dbl(vec2(cos(a), sin(a))) * (1.0 - up) + dbl(vec2(cos(b), sin(b))) * up;
  for (int i = 0; i < uLightCount; i++) {
    vec4 l = uLights[i]; vec2 q = p - l.xy; float m = length(q) + 1e-3, w = l.w < 0.5 ? 5.0 * exp(-pow(m / (l.z * 3.0 + 230.0), 4.0)) : 4.0 * exp(-pow(m / (l.z * 1.8 + 22.0), 4.0));
    V += w * dbl(q / m);
  }
  return vec3(V, 0.45 * exp(-pow((p.y / skyTall() - 0.72) / 0.22, 2.0)));
}`

/** Behind a head or a loose shape: long upright locks that sway from side to side, with a few curls hung in them. */
const CURLS = /* glsl */ `
vec3 ground(vec2 p){
  float ph = uSeed * 1.7, warp = 5.0 * vnoise(p / vec2(330.0, 420.0), 51u), sway = sin(p.y * 0.026 + p.x * 0.0075 + warp + ph), a = 1.5 + 1.05 * sway + 0.45 * (vnoise(p / vec2(150.0, 210.0), 52u) - 0.5);
  vec2 V = dbl(vec2(cos(a), sin(a))); float light = 0.35 + 0.35 * sin(p.x * 0.020 + 1.4 * sway + warp);
  for (int i = 0; i < 7; i++) {
    vec4 r = rnd4(uint(uSeed) * 13u + uint(i) * 57u + 3u), z = rnd4(uint(uSeed) * 13u + uint(i) * 57u + 1009u); int k = (i * 5) % 12;
    vec2 c = (vec2(float(k % 4), float(k / 4)) + 0.5 + (r.xy - 0.5) * 0.8) * vec2(250.0, 267.0); float R = mix(52.0, 122.0, r.z * r.z);
    Eddy e = eddyAt(c, r.w * PI, R * 0.2, R, (z.y < 0.5 ? 1.0 : -1.0) * mix(0.16, 0.36, z.z)); V += 2.2 * whirl(p, e); float m = length(p - c) / R; light += 0.5 * exp(-m * m * 2.0);
  }
  return vec3(V, light);
}`
const BASKET = /* glsl */ `
vec3 ground(vec2 p){
  float g = vnoise((p + 26.0 * vec2(vnoise(p * 0.03, 3u), vnoise(p * 0.03, 4u))) / vec2(56.0, 47.0) + uSeed, 5u), a = (g < 0.5 ? 0.03 : 1.54) + 0.35 * (vnoise(p / 40.0, 6u) - 0.5);
  return vec3(dbl(vec2(cos(a), sin(a))), 0.0);
}`

const WHEAT = /* glsl */ `
  if (mat == 6) return at(-mix(0.28, 1.22, smoothstep(0.04, 0.42, d)) + (n - 0.5) * mix(0.9, 1.5, d) + 0.35 * (m - 0.5));`
/** The ploughed field of Arles: short level clods that fan out toward us. */
const CLODS = /* glsl */ `
  if (mat == 6) { vec2 r = normalize(p - vec2(500.0, uHorizon - 220.0)); return at(atan(r.y, r.x) * 0.25 - 0.40 + (n - 0.5) * 1.1 + 0.6 * (m - 0.5)); }`

const AIR = /* glsl */ `
vec2 at(float a){ return vec2(cos(a), sin(a)); }
vec2 wayOf(vec3 v){ return at(0.5 * atan(v.y, v.x)) * (1.0 + clamp(v.z, 0.0, 2.8)); }`

/** The sky of Saint-Rémy by itself, for the hour in uNight: vec2 airAt(vec2 p), as ambient() would say it. */
export const SKY_ALONE = /* glsl */ `${airGLSL()}${SKY}${AIR}
vec2 airAt(vec2 p){ return wayOf(sky(p)); }`

export const ambientOf = (mode: ModeId) => /* glsl */ `
${airGLSL()}${mode === 'arles' ? WEAVE + BASKET : SKY + CURLS}${AIR}
vec2 ambient(vec2 p, int mat){
  ${mode === 'arles' ? 'if (mat == 2) return vec2(1.0, 0.10 * sin(p.x * 0.02 + p.y * 0.05)); ' : ''}if (mat <= 3) return wayOf(mat == 0 ? ground(p) : sky(p));
  float d = clamp((p.y - uHorizon) / max(800.0 - uHorizon, 1.0), 0.0, 1.0), n = vnoise(p / vec2(170.0, 96.0) + uSeed, 21u), m = vnoise(p / vec2(58.0, 38.0), 22u);
  if (mat == 4) return vec2(1.0, 0.10 * sin(p.x * 0.014 + p.y * 0.031 + uSeed));
  if (mat == 5) { vec2 r = normalize(p - vec2(500.0 + 300.0 * (fract(uSeed * 0.37) - 0.5), uHorizon - 70.0)); return normalize(mix(vec2(1.0, 0.0), r * sign(r.x + 1e-3), 0.25 + 0.5 * d) + 0.4 * vec2(0.0, m - 0.5)); }
  /* wheat: short and nearly level far off, tall and steep in front, in patches that lean together */${mode === 'arles' ? CLODS : WHEAT}
  if (mat == 7) { /* leaves lie like scales: arcs over the middle of each clump */
    vec2 g = p / vec2(54.0, 42.0); g.x += 0.5 * mod(floor(g.y), 2.0); vec2 c = floor(g), k = vec2(hash2(ivec2(c), 31u), hash2(ivec2(c), 32u)), q = fract(g) - vec2(0.35 + 0.3 * k.x, 0.95 + 0.3 * k.y); return vec2(-q.y, q.x) / max(length(q), 1e-3); }
  if (mat == 8) return at((n > 0.5 ? 0.85 : -0.85) + 0.5 * (m - 0.5));
  if (mat == 9) return at(hash2(ivec2(floor(p / vec2(64.0, 46.0))), 8u) < 0.72 ? 0.02 : 1.55);
  if (mat == 10) return at(0.03 + 0.10 * (n - 0.5));
  if (mat == 11) return at(1.40 + 0.9 * (n - 0.5) + 0.3 * (m - 0.5));
  if (mat == 12) return at(1.30 + 0.9 * (n - 0.5));
  if (mat == 15) return at(0.04);
  return at(0.55 + 0.8 * (n - 0.5));
}`
