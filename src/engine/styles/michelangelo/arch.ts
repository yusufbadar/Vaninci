/**
 * The painted architecture of the ceiling. Round a scene a moulded stone border; behind a sitter or a lone thing the
 * throne wall of his prophets: a cornice that breaks forward over two piers, oak garlands in their panels, gilded
 * balusters below. It is a height map, lit and shadowed once and kept, so it may be as rich as it likes.
 */
import type { Scene } from '../../types.ts'
import { openAir } from '../../scene/stage.ts'
import { COLOR, DIR, HEAD, NOISE } from '../../glsl/common.ts'
import { SCENE_GLSL } from '../../fields.ts'
import { LEAVES } from './body.ts'
import { LAWS } from './laws.ts'

/** colour of the stone and how much of it there is */
export const ARCH_FS = `${HEAD}${NOISE}${COLOR}${DIR}${SCENE_GLSL}${LAWS}${LEAVES}
in vec2 uv; in vec2 p; uniform vec2 uWalls; /* the throne, the border: 0..1 */ uniform float uUnit; out vec4 o;
/* heights in units toward us; the wall behind the sitter is 0 */
float hump(float x, float a, float b){ float t = (x - a) / (b - a) * 2.0 - 1.0; return sqrt(max(1.0 - t * t, 0.0)); }
float border(float d){
  if (d < 15.0) return 17.0; if (d < 16.6) return 10.0; if (d < 23.0) return 11.0 + 5.0 * hump(d, 16.6, 23.0); if (d < 24.6) return 8.0; if (d < 34.0) return 9.0 - 5.0 * hump(d, 24.6, 34.0); if (d < 35.4) return 2.5; return 5.0;
}
float cornice(float y){
  if (y < 11.0) return 47.0; if (y < 13.0) return 37.0; if (y < 30.0) { float t = (y - 13.0) / 17.0; return 45.0 - 14.0 * t * t * (3.0 - 2.0 * t); } if (y < 32.0) return 25.0; if (y < 45.0) return 30.0; if (y < 47.0) return 21.0;
  if (y < 60.0) return 19.0 + 8.0 * hump(y, 47.0, 60.0); if (y < 62.0) return 15.0; if (y < 82.0) return 19.0; if (y < 87.0) return 23.0; return 0.0;
}
/* half width of a turned baluster, t down its length */
float turned(float t){
  if (t < 0.05 || t > 0.95) return 14.0; if (t < 0.075 || t > 0.925) return 8.0; float m = abs(t - 0.5); if (m < 0.035) return 10.5; if (m < 0.055) return 7.0;
  float x = (0.445 - m) / 0.39; return 5.0 + 9.5 * pow(max(sin(PI * pow(clamp(x, 0.0, 1.0), 0.72)), 0.0), 1.2);
}
/* height, and what it is made of: 0 stone, 1 gold, 2 the dark field behind */
vec2 at(vec2 q){
  if (uWalls.x <= 0.0) { vec2 e = min(q, BOARD - q); return vec2(border(min(e.x, e.y)), 0.0); }
  float X = abs(q.x - 500.0), y = q.y; bool pier = X > 322.0 && X < 474.0; float a = X - 398.0, b = abs(a);
  if (y < (pier ? 100.0 : 87.0)) return vec2(X > 474.0 ? cornice(y) : cornice(pier ? y / 1.15 : y) + (pier ? 21.0 : 0.0), 0.0);
  if (X >= 474.0) return vec2(-26.0, 2.0);
  if (!pier) { float m = min(300.0 - X, y - 112.0); return vec2(m > 0.0 && m < 5.0 ? -2.6 * hump(m, 0.0, 5.0) : 0.0, 0.0); }
  float h = 30.0;
  if (y > 470.0 && y < 508.0) { float t = y - 470.0; h += t < 9.0 ? 15.0 : t < 11.0 ? 8.0 : t < 25.0 ? 13.0 - 7.0 * (t - 11.0) / 14.0 : t < 27.0 ? 2.0 : 4.0; return vec2(h, 0.0); }
  if (y > 742.0) { float t = y - 742.0; return vec2(h + (t < 8.0 ? 4.0 : t < 10.0 ? 0.0 : t < 26.0 ? 3.0 + 7.0 * hump(t, 10.0, 26.0) : t < 28.0 ? 4.0 : 13.0), 0.0); }
  if (y > 508.0) { /* two gilded balusters in a dark recess */
    if (b > 60.0 || y < 520.0 || y > 734.0) return vec2(h, 0.0); float u = b - 29.0, r = turned((y - 520.0) / 214.0); return abs(u) < r ? vec2(-2.0 + 1.1 * sqrt(r * r - u * u), 1.0) : vec2(0.0, 2.0); }
  float in_ = min(62.0 - b, min(y - 122.0, 456.0 - y)); if (in_ < 0.0) return vec2(h, 0.0); if (in_ < 8.0) return vec2(h - 1.0 - 4.0 * hump(in_, 0.0, 8.0) - in_ * 0.7, 0.0); h -= 9.0;
  /* the garland: leaves of the oak bound together, thick in the middle, acorns among them */
  float t = (y - 138.0) / 302.0; if (t > 0.0 && t < 1.0) {
    float band = abs(fract(t * 3.0) - 0.5) * 100.0, w = 15.0 + 24.0 * pow(abs(sin(PI * fract(t * 3.0))), 0.55) * (0.75 + 0.25 * sin(PI * t)), v = a / w; bool tie = band > 45.5;
    if (tie) return abs(a) < 14.0 ? vec2(h + 5.0 + 9.0 * hump(a, -14.0, 14.0) + 1.6 * sin(y * 1.5), 0.0) : vec2(h, 0.0);
    vec2 lf = leafAt(vec2(a, y) + vec2(0.0, 40.0), 19.0, normalize(vec2(v * 0.9, 1.0))); float edge = 1.0 - abs(v) + 0.16 * (lf.y - 0.5);
    if (edge > 0.0) { float H = h + 13.0 * sqrt(clamp(edge, 0.0, 1.0)) + 8.0 * max(lf.x, -0.2);
      for (int i = 0; i < 3; i++) { float s = float(i) - 1.0, k = floor(t * 3.0), c = (k + 0.5) / 3.0; vec2 m = vec2(s * 13.0, 138.0 + 302.0 * c + (s == 0.0 ? 16.0 : -10.0)), e = (vec2(a, y) - m) / vec2(7.0, 10.0); float r = dot(e, e); if (r < 1.0) H = max(H, h + 17.0 + 7.0 * sqrt(1.0 - r) + (e.y < -0.15 ? 1.6 : 0.0)); }
      return vec2(H, 0.0); } }
  return vec2(h, 0.0);
}
void main(){
  vec2 e2 = min(p, BOARD - p); float on = uWalls.x > 0.0 ? uWalls.x : min(e2.x, e2.y) < 41.0 ? uWalls.y : 0.0; if (on <= 0.0) { o = vec4(0.0); return; }
  float e = max(0.55, 0.55 * uUnit); vec2 me = at(p); vec2 g = clamp(vec2(at(p + vec2(e, 0.0)).x - at(p - vec2(e, 0.0)).x, at(p + vec2(0.0, e)).x - at(p - vec2(0.0, e)).x) / (2.0 * e), -2.6, 2.6);
  vec3 key = normalize(uKey * vec3(1.15, 1.15, 0.82)), n = normalize(vec3(-g, 1.0)); float l = dot(n, key) - key.z, rise = key.z / length(key.xy), sh = 1.0, t = 1.4, ao = 0.0; vec2 dir = normalize(key.xy);
  for (int i = 0; i < 30; i++) { vec2 q = p + dir * t; if (q.x < 0.0 || q.y < 0.0 || q.x > 1000.0 || q.y > 800.0) break; sh = min(sh, 0.5 + (me.x + t * rise - at(q).x) / (0.16 * t + 0.8)); t *= 1.125; }
  for (int i = 0; i < 8; i++) { float a = 0.785398 * float(i) + 0.4; ao += max(at(p + 9.0 * vec2(cos(a), sin(a))).x - me.x, 0.0) / 9.0; }
  sh = smoothstep(0.0, 1.0, sh); float k = (l > 0.0 ? l * 1.2 : l * 1.05) - 0.52 * (1.0 - sh) - 0.10 * min(ao, 3.0) * 0.8;
  /* a ruler and a dry brush: streaks along the length of every moulding */
  bool up = abs(g.x) > abs(g.y) || (uWalls.x > 0.0 && abs(p.x - 500.0) > 322.0 && p.y > 100.0) || (uWalls.x <= 0.0 && e2.x < e2.y); vec2 q = up ? p.yx : p; float s = vnoise(vec2(q.x / 70.0, q.y / 3.4 + 2.0 * vnoise(q / 60.0, 114u)), 111u) * 0.6 + vnoise(vec2(q.x / 22.0, q.y / 1.6), 112u) * 0.4 - 0.5, wash = 1.4 * (fbm(p / 120.0 + 3.0, 3) - 0.5);
  vec3 c;
  if (me.y > 1.5) { c = vec3(0.330, 0.028, 0.030); c.x += 0.16 * (k + 0.35) + 0.05 * wash; c.x = clamp(c.x, 0.17, 0.46); }
  else if (me.y > 0.5) { /* leaf gold, drawn with the point of the brush */ float h = k * 1.3 + 0.55 * (vnoise(vec2(p.x / 1.3 + p.y / 2.6, p.y / 7.0), 113u) - 0.5) - 0.12; c = h > 0.0 ? mix(vec3(0.640, 0.045, 0.125), vec3(0.900, 0.004, 0.115), smoothstep(0.0, 0.42, h)) : mix(vec3(0.640, 0.045, 0.125), vec3(0.270, 0.045, 0.050), smoothstep(0.0, 0.62, -h)); }
  else { c = stone(uWalls.x > 0.0 ? vec3(0.825, 0.000, 0.040) : vec3(0.715, 0.003, 0.041), k); c.x += 0.070 * wash; c.yz += vec2(0.004, 0.014) * wash; }
  c.x += 0.034 * s * (0.4 + 1.2 * vnoise(p / 80.0, 115u)); o = vec4(fromLab(nightOf(c)), on);
}`

/** How much throne and how much border: a sitter or a single thing gets the throne, unless there is a sky over it; two reaching hands nothing at all. */
export function walls(scene: Scene): [number, number] {
  if (scene.mood === 'empty') return [0, 0]
  const im = scene.imagination, on = Math.min(1, Math.max(0, (im - 0.3) / 0.3))
  return (scene.mood === 'portrait' || scene.mood === 'still') && !openAir(scene) && on > 0 ? [on, 0] : [0, Math.min(1, Math.max(0, (im - 0.2) / 0.3))]
}
