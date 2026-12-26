/**
 * The sheet itself: rag paper with laid and chain lines, fibres, foxing, a stain or two, folds and a worn edge.
 * Painted once per size and kept. rgb is the root of the light it sends back, a the tooth: the height of the grain that frays every line.
 * The second picture is how a wash behaves on it: how far the brush strays there (xy), where water gathers, the fine grain.
 * Sizes and lightness steps are the ones measured in docs/research/leonardo.md, section 8.
 */
import type { Gfx, Target } from '../../gl.ts'
import { COLOR, HEAD, NOISE } from '../../glsl/common.ts'
import { fromLab } from '../../color.ts'
import type { RGB } from '../../types.ts'

/** the farthest a wash misses its line, twice over */
export const STRAY = `#define STRAY 13.2
`
const PAPER_FS = `${HEAD}${NOISE}${COLOR}${STRAY}
in vec2 uv; in vec2 p; layout(location=0) out vec4 o; layout(location=1) out vec4 o1;
uniform vec3 uBase; uniform float uSeed, uUnit, uBlue;
float fine(float size){ return smoothstep(0.30, 0.85, size / uUnit / 2.5); }
/* a round patch with an uneven edge: 1 inside, 0 outside, and a drying ring in y */
vec2 stain(vec2 c, float r, uint s){
  vec2 q = p - c; float a = atan(q.y, q.x + 1e-4), e = r * (0.78 + 0.34 * vnoise(vec2(cos(a), sin(a)) * 1.7 + 9.0, s) + 0.10 * vnoise(vec2(cos(a), sin(a)) * 6.0 + 3.0, s)), d = length(q);
  return vec2(smoothstep(e + 3.5, e - 16.0, d) * (0.62 + 0.38 * smoothstep(0.25 * e, e, d)), exp(-(d - e + 1.6) * (d - e + 1.6) / 2.89) * smoothstep(0.25, 0.6, vnoise(q / 21.0, s + 4u)));
}
void main(){
  uint sd = uint(uSeed); vec2 so = vec2(float(sd % 97u), float(sd % 89u)) * 3.1; vec3 c = toLab(uBase);
  float m = (fbm(p / 240.0 + so, 3) - 0.5) * 0.062 + (fbm(p / 35.0 + so, 3) - 0.5) * 0.026;
  /* pulp: soft flocks, then the grain you see when you lean in */
  float flock = vnoise(p / 6.5, 21u) * 0.6 + vnoise(p / 2.9, 22u) * 0.4, grain = vnoise(p / 1.25, 23u) * 0.6 + vnoise(p / 0.62, 24u) * 0.4;
  m += (flock - 0.5) * 0.020 * fine(6.5) + (grain - 0.5) * 0.030 * fine(1.6);
  /* laid lines run level, chain lines upright, both a little crooked like the wires of the mould */
  float y = p.y + (vnoise(p / vec2(260.0, 120.0), 11u) - 0.5) * 9.0;
  m += 0.0040 * cos(y / 9.0 * 2.0 * PI) * smoothstep(0.25, 0.85, vnoise(p / vec2(110.0, 60.0), 12u)) * fine(6.0);
  float x = p.x + (vnoise(vec2(p.y / 190.0, 3.0), 13u) - 0.5) * 9.0 + 37.0, chain = (fract(x / 101.0) - 0.5) * 101.0;
  m -= 0.011 * exp(-chain * chain / 3.0) * fine(3.0) + 0.006 * exp(-chain * chain / 90.0);
  /* fibres: short hairs, some pale, some dark */
  float hair = 0.0;
  for (int k = 0; k < 2; k++) {
    float cell = k == 0 ? 19.0 : 34.0; ivec2 at = ivec2(floor(p / cell));
    for (int j = 0; j < 9; j++) {
      ivec2 g = at + ivec2(j % 3 - 1, j / 3 - 1); uint h = uint(g.x + 900) * 7919u + uint(g.y + 900) * 104729u + uint(k) * 31u + sd; vec4 r = rnd4(h);
      if (r.w > 0.46) continue;
      vec2 q = p - (vec2(g) + r.xy) * cell; float a = r.z * PI; q = vec2(cos(a) * q.x + sin(a) * q.y, -sin(a) * q.x + cos(a) * q.y);
      float len = cell * (0.22 + 0.35 * fract(r.w * 7.0)), bow = (fract(r.w * 23.0) - 0.5) * 0.10; q.y += bow * q.x * q.x / len * 4.0;
      float w = 0.22 + 0.2 * fract(r.w * 41.0), d = max(abs(q.y) - w, 0.0);
      hair += smoothstep(max(uUnit * 0.7, 0.35), 0.0, d) * smoothstep(len, len * 0.7, abs(q.x)) * (fract(r.w * 13.0) < 0.66 ? -1.0 : 0.6);
    }
  }
  m += clamp(hair, -1.4, 1.0) * 0.024 * fine(0.9);
  /* specks of bark and iron */
  { ivec2 at = ivec2(floor(p / 23.0)); vec4 r = rnd4(uint(at.x + 50) * 3571u + uint(at.y + 50) * 65537u + sd); if (r.z < 0.10) { float d = length((p - (vec2(at) + 0.15 + 0.7 * r.xy) * 23.0) * vec2(1.0, 0.8 + r.w)), rr = 0.35 + 1.0 * r.w * r.w; m -= 0.26 * smoothstep(rr + max(uUnit * 0.6, 0.3), rr - 0.25, d) * min(1.0, rr * 1.6 / max(uUnit, 0.6)); } }
  /* a prepared ground covers the marks of the mould */
  c.x += m * mix(1.0, 0.45, uBlue);
  /* foxing in loose groups */
  float fox = 0.0;
  { ivec2 at = ivec2(floor(p / 58.0)); for (int j = 0; j < 9; j++) { ivec2 g = at + ivec2(j % 3 - 1, j / 3 - 1); vec4 r = rnd4(uint(g.x + 40) * 6151u + uint(g.y + 40) * 24593u + sd * 3u); if (r.z > 0.03 + 0.28 * smoothstep(0.52, 0.8, vnoise(vec2(g) / 3.3 + so, 41u))) continue; float rr = 1.3 + 4.6 * r.w * r.w; fox = max(fox, exp(-pow(length(p - (vec2(g) + r.xy) * 58.0) / rr, 2.0)) * (0.5 + 0.5 * fract(r.w * 9.0))); } }
  c += fox * mix(vec3(-0.075, 0.012, 0.030), vec3(-0.055, 0.030, 0.045), uBlue);
  /* rust: a few big blooms, mostly near the margins, each a drift of small spots in a soft halo (Getty: 3 to 6 mm, nearly 3 % of the sheet) */
  vec3 rust = vec3(0.0);
  for (int j = 0; j < 9; j++) {
    vec4 a = rnd4(sd * 37u + uint(j) * 101u + 11u), b = rnd4(sd * 53u + uint(j) * 211u + 17u); if (j > 4 && (a.w < 0.45 || uBlue > 0.5)) continue;
    vec2 at = vec2(1000.0 * a.x, 800.0 * a.y); if (b.x < 0.82) { if (b.y < 0.5) at.y = b.z < 0.5 ? 100.0 * a.y : 800.0 - 120.0 * a.y; else at.x = b.z < 0.5 ? 120.0 * a.x : 1000.0 - 120.0 * a.x; }
    float R = mix(9.0, 19.0, b.w) * mix(1.0, 0.24, uBlue), turn = 6.28 * b.z; vec2 q = p - at; q = vec2(cos(turn) * q.x + sin(turn) * q.y, -sin(turn) * q.x + cos(turn) * q.y) * vec2(0.72, 1.12); float d = length(q) / R;
    if (d > 3.6) continue;
    float n = fbm(q / (R * 0.62) + 31.0 * a.xy, 4), spot = smoothstep(0.50, 0.78, exp(-d * d * 0.75) * 0.78 + (n - 0.5) * 1.15), halo = exp(-d * d * 0.42) * (0.6 + 0.8 * n), deep = mix(0.55, 1.0, a.w);
    rust = max(rust, vec3(spot * deep, halo * deep * mix(1.0, 0.35, uBlue), 0.0));
  }
  c += rust.x * mix(vec3(-0.135, 0.030, 0.050), vec3(-0.08, 0.045, 0.060), uBlue) + rust.y * mix(vec3(-0.026, 0.009, 0.019), vec3(-0.015, 0.012, 0.018), uBlue);
  /* one or two soft stains where a page is handled, never quite in the middle */
  vec4 r = rnd4(sd * 13u + 5u), r2 = rnd4(sd * 29u + 1u);
  vec2 s0 = stain(vec2(r.x < 0.5 ? 60.0 + 180.0 * r.y : 770.0 + 170.0 * r.y, 90.0 + 620.0 * r.z), 42.0 + 46.0 * r.w, sd + 1u), s1 = stain(vec2(130.0 + 760.0 * r2.x, r2.y < 0.5 ? 40.0 : 772.0), 34.0 + 30.0 * r2.z, sd + 7u);
  float st = s0.x * 0.55 + s1.x * 0.42, ring = s0.y * 0.6 + s1.y * 0.45;
  c += (st * vec3(-0.042, 0.006, 0.020) + ring * vec3(-0.038, 0.006, 0.014)) * mix(1.0, 0.35, uBlue);
  /* most sheets were folded once to be carried, upright or across and never quite in the middle: a dirty, softened crease */
  vec4 fold = rnd4(sd * 41u + 3u); vec2 pf = fold.x < 0.28 ? p.yx + vec2(100.0, 0.0) : p; float fx = pf.x - 500.0 - 170.0 * (fold.y - 0.5) - (vnoise(vec2(pf.y / 140.0, 1.0), 51u) - 0.5) * 5.0, has = step(fold.z, 0.72), band = exp(-fx * fx / 900.0) * (0.45 + 0.55 * vnoise(p / vec2(22.0, 60.0), 52u));
  /* a sheet prepared for metal was never folded */
  band *= (1.0 - uBlue) * has; c.x -= 0.016 * band; c.z += 0.003 * band;
  c.x += (1.0 - uBlue) * has * (0.020 * exp(-pow((fx + 1.6) / 1.3, 2.0)) - 0.045 * exp(-pow((fx - 0.4) / 0.9, 2.0)) * (0.5 + 0.5 * vnoise(vec2(pf.y / 9.0, 2.0), 53u))) * mix(0.35, 1.0, fine(1.6));
  /* handled margins: only a little darker, the corners more */
  vec2 e2 = min(p, BOARD - p); float e = min(e2.x, e2.y), corner = length(max(vec2(70.0) - e2, 0.0)) / 99.0;
  float worn = smoothstep(26.0, 0.0, e + (vnoise(p / 24.0, 61u) - 0.5) * 18.0);
  c += worn * vec3(-0.030, 0.002, 0.009) + corner * corner * vec3(-0.045, 0.004, 0.012) * (0.6 + 0.8 * vnoise(p / 30.0, 62u)) + smoothstep(150.0, 0.0, e) * vec3(-0.014, 0.001, 0.005);
  /* bone ash and pigment, laid with a broad brush in upright, slightly leaning strokes: a few hundredths lighter or darker, in little drifts */
  if (uBlue > 0.5) {
    vec2 w = vec2(p.x * 0.976 + p.y * 0.218, p.y * 0.976 - p.x * 0.218); w.x += 9.0 * (vnoise(w / vec2(160.0, 300.0), 73u) - 0.5);
    float g = vnoise(p / 2.6, 71u) * 0.55 + vnoise(p / 1.1, 72u) * 0.45, sw = vnoise(vec2(w.x / 34.0, w.y / 620.0) + so, 74u) * 0.55 + vnoise(vec2(w.x / 9.0, w.y / 410.0) + so, 75u) * 0.30 + vnoise(vec2(w.x / 2.6, w.y / 230.0) + so, 76u) * 0.15 * fine(2.6);
    c.x += (g - 0.5) * 0.036 * fine(2.0) + (sw - 0.5) * 0.044 + (fbm(p / 260.0 + so, 3) - 0.5) * 0.030; c.yz *= 0.90 + 0.20 * g;
  }
  float tooth = clamp(0.5 + (vnoise(p / 1.5, 81u) - 0.5) * 0.75 + (vnoise(p / 0.7, 82u) - 0.5) * 0.45 + (vnoise(p / 3.4, 83u) - 0.5) * 0.35, 0.0, 1.0);
  o = vec4(sqrt(toLinear(fromLab(c))), mix(0.5, tooth, fine(1.3)));
  vec2 stray = (vec2(vnoise(p / 52.0, 31u), vnoise(p / 52.0, 32u)) - 0.5) * 11.0 + (vec2(vnoise(p / 7.0, 33u), vnoise(p / 7.0, 34u)) - 0.5) * 2.2;
  o1 = vec4(stray / STRAY + 0.5, fbm(p / 74.0 + 3.0, 3), mix(0.5, vnoise(p / 3.1, 35u) * 0.5 + vnoise(p / 1.4, 36u) * 0.5, fine(2.0)));
}`

/** No two sheets of his are alike: lightness, a, b of a warm buff, a cool grey, a greenish cream, a pinkish grey and a pale cream (measured .81 to .87). */
const SHEETS: readonly RGB[] = [[0.835, 0.008, 0.047], [0.835, 0.003, 0.027], [0.855, -0.001, 0.038], [0.87, 0.008, 0.029], [0.875, 0.004, 0.039]]

/** Prepared for the metal point: the blue of the Sforza monument, the grey blue of the horse, the rose buff of the bear; and what silver leaves on each. */
const GROUNDS: readonly { sheet: RGB; trace: RGB }[] = [{ sheet: [0.66, -0.027, -0.032], trace: [0.42, -0.0122, -0.0146] }, { sheet: [0.70, -0.0131, -0.0048], trace: [0.44, -0.009, -0.007] }, { sheet: [0.762, 0.0169, 0.0417], trace: [0.52, 0.018, 0.0423] }]
export const groundOf = (seed: number) => { const t = (Math.imul(seed, 0x9e3779b1) >>> 8) % 100; return GROUNDS[t < 42 ? 0 : t < 72 ? 1 : 2]! }

/** The sheet for this drawing, aged by its seed, into a target with two pictures. */
export function drawPaper(g: Gfx, into: Target, seed: number, blue: boolean) {
  const sheet = fromLab(blue ? groundOf(seed).sheet : SHEETS[(Math.imul(seed, 0x9e3779b1) >>> 8) % SHEETS.length]!)
  g.quad(g.pass('leonardo:paper', PAPER_FS), into, { uBase: sheet, uSeed: seed % 997, uUnit: 1000 / into.w, uBlue: blue ? 1 : 0 })
}
