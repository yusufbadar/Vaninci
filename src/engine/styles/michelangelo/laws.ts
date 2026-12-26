/** How his colours behave in light, measured on the ceiling: every cloth is three paints, not one paint made lighter and darker. */
import { hex, toLab } from '../../color.ts'

/** Light, middle and shade of a cloth, as he mixed them. Blue, orange and green were read off the scans of the Delphic and Libyan sibyls, the rest is section 3 of the research; lights lean the way his shot silk does (green to straw, rose to cream, violet to pale blue). */
const CLOTHS: [string, string, string][] = [
  ['#efd2c1', '#c07f88', '#7b3347'], ['#e59c7a', '#ad3d2b', '#561414'], ['#eda97c', '#b95d33', '#6f2a17'], ['#efb63a', '#c0600f', '#64271c'], ['#f7db82', '#dc962f', '#93480f'], ['#efe3a0', '#8d9a4f', '#43552b'],
  ['#d3cd84', '#5f8046', '#2b4527'], ['#c8dabf', '#4f7c68', '#22403a'], ['#c5cfe1', '#5f7c92', '#31404e'], ['#c8cee2', '#44579a', '#20224a'], ['#c3cbe4', '#705a86', '#3b2145'], ['#e2bcc4', '#8d4a5f', '#4a1c2c'],
]
const angle = (h: string) => { const [, a, b] = toLab(hex(h)); return Math.atan2(b, a) }
const rows = [...CLOTHS].sort((a, b) => angle(a[1]) - angle(b[1])), vec = (h: string) => `vec3(${toLab(hex(h)).map((v) => v.toFixed(4)).join(',')})`

export const LAWS = /* glsl */ `
const int DYES = ${rows.length}; const float HUES[${rows.length}] = float[${rows.length}](${rows.map((r) => angle(r[1]).toFixed(4)).join(',')});
const vec3 DYE[${rows.length * 3}] = vec3[${rows.length * 3}](${rows.flat().map(vec).join(',')});
/* l is the light against a flat wall: 0 flat, 0.34 facing it, -1.2 turned away. He worked in planes (light, the colour itself, shade, the dark of a fold) and joined them by hatching */
float planes(float l){ return mix(l, 0.33 * smoothstep(0.04, 0.20, l) - 0.42 * smoothstep(0.11, 0.38, -l) - 0.52 * smoothstep(0.55, 0.90, -l), 0.30); }
vec3 dyed(vec3 c, float l){
  float C = length(c.yz), h = C > 1e-6 ? atan(c.z, c.y) : 0.0 /* a pure grey has no angle */, t; int i = DYES - 1; for (int k = 0; k < DYES; k++) if (h >= HUES[k]) i = k; int j = (i + 1) % DYES;
  t = mod(h - HUES[i], 6.28318531) / max(mod(HUES[j] - HUES[i], 6.28318531), 1e-3); vec3 hi = mix(DYE[i * 3], DYE[j * 3], t), at = mix(DYE[i * 3 + 1], DYE[j * 3 + 1], t), lo = mix(DYE[i * 3 + 2], DYE[j * 3 + 2], t), d = c - at; hi += 0.45 * d; lo += 0.55 * d;
  float dye = smoothstep(0.018, 0.050, C); hi = mix(vec3(c.x + 0.17, c.yz * 0.6 + vec2(0.002, 0.014)), hi, dye); lo = mix(vec3(c.x * 0.58, c.yz * 1.2 + vec2(0.012, 0.010)), lo, dye); hi.x = min(hi.x, min(c.x + 0.36, 0.935)); lo.x = max(lo.x, c.x - 0.46);
  float earth = (1.0 - smoothstep(0.092, 0.122, C)) * (1.0 - smoothstep(0.74, 0.86, c.x)) * smoothstep(0.55, 0.80, h) * (1.0 - smoothstep(1.45, 1.70, h)) * dye; if (earth > 0.0) { d = c - ${vec('#7c5a38')}; hi = mix(hi, ${vec('#d2ae7e')} + 0.55 * d, earth); lo = mix(lo, ${vec('#3b2517')} + 0.55 * d, earth); }
  c = mix(c, hi, smoothstep(0.0, 0.30, l)); c = mix(c, lo, smoothstep(0.0, 0.80, -l)); c.x *= 1.0 - 0.30 * smoothstep(0.80, 1.30, -l); return c;
}
/* flesh: pink light, olive half-tone, red-brown shade */
vec3 flesh(vec3 c, float l){
  vec3 d = c - ${vec('#c79c74')}; c = mix(c, ${vec('#dfba9d')} + 0.5 * d, smoothstep(0.0, 0.30, l)); c = mix(c, ${vec('#a3875f')} + 0.7 * d, smoothstep(0.0, 0.34, -l)); c = mix(c, ${vec('#754d33')} + 0.6 * d, smoothstep(0.30, 0.85, -l)); c.x *= 1.0 - 0.30 * smoothstep(0.85, 1.30, -l); return c;
}
/* hair, off Eve and Adam in the Fall: ochre light, brown, umber; yellow never */
vec3 hairs(vec3 c, float l){ vec3 d = (c - ${vec('#a87a35')}) * vec3(0.75, 0.6, 0.6), at = ${vec('#93591c')} + d; at = mix(at, ${vec('#cd8128')} + d, smoothstep(0.0, 0.30, l)); at = mix(at, ${vec('#3f230e')} + 0.5 * d, smoothstep(0.0, 0.75, -l)); return at; }
/* stone and bone: the shade gains yellow */
vec3 stone(vec3 c, float l){ float s = smoothstep(0.0, 1.0, -l); c.x += l > 0.0 ? 0.27 * l : -0.40 * s; c.yz += vec2(0.006, 0.016) * s; return c; }
/* the shared colours arrive already sunk into the night: work in his day colours and sink them again at the end */
vec3 dayOf(vec3 c){ return vec3((c.x - 0.015 * uNight) / (1.0 - 0.40 * uNight), c.yz / (1.0 - 0.22 * uNight)); }
vec3 nightOf(vec3 c){ return vec3(c.x * (1.0 - 0.40 * uNight) + 0.015 * uNight, c.y * (1.0 - 0.22 * uNight), c.z * (1.0 - 0.22 * uNight) - 0.020 * uNight * c.x); }
/* 1 flesh, 2 stone, 3 what shines by itself, 0 everything dyed */
int stuffOf(int mat){ return mat == 11 ? 1 : mat == 8 || mat == 9 || mat == 2 ? 2 : mat == 3 ? 3 : 0; }
vec3 lit_(int stuff, vec3 c, float l){ return stuff == 1 ? flesh(c, l) : stuff == 2 ? stone(c, l) : stuff == 3 ? vec3(c.x + 0.10 * min(l, 0.3) + 0.05 * max(l, -1.0), c.yz) : dyed(c, l); }
`
