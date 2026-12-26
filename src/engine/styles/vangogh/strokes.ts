/** What each stroke of paint does, once it knows where it is. Sizes, steps and shares start from the research, section 4. */
import type { ModeId } from './paintbox.ts'
import { airGLSL } from './currents.ts'

/* per material: backdrop sky cloud light | water ground field foliage | stone wall wood skin | cloth object paint shadow */
const HABITS = /* glsl */ `
const float LEN[16]    = float[16](42.0, 50.0, 48.0, 32.0, 42.0, 20.0, 30.0, 21.0, 32.0, 40.0, 54.0, 26.0, 48.0, 28.0, 40.0, 26.0);
const float WID[16]    = float[16]( 8.8,  7.4,  9.2,  8.4,  6.4,  7.6,  6.8,  7.0,  6.6, 10.0,  7.6, 11.0,  8.4,  7.0,  8.4,  6.8);
const float SPREAD[16] = float[16](0.27, 0.10, 0.20, 0.06, 0.09, 0.24, 0.24, 0.42, 0.15, 0.10, 0.12, 0.20, 0.12, 0.16, 0.15, 0.20);
const float STEP[16]   = float[16](0.070,0.120,0.050,0.075,0.110,0.105,0.088,0.125,0.085,0.030,0.052,0.050,0.085,0.056,0.090,0.060);
const float HUE[16]    = float[16](0.16, 0.12, 0.10, 0.16, 0.30, 0.28, 0.30, 0.24, 0.16, 0.14, 0.16, 0.20, 0.16, 0.12, 0.10, 0.10);
/* bend from end to end in radians, on top of what the flow does; research section 4 */
const float BEND[16]   = float[16](0.10, 0.00, 0.14, 0.00, 0.06, 0.42, 0.42, 0.55, 0.40, 0.14, 0.12, 0.34, 0.26, 0.22, 0.20, 0.20);
const float TALL[16]   = float[16](0.80, 0.85, 1.30, 1.50, 0.95, 1.00, 1.20, 0.75, 0.75, 0.85, 0.60, 0.42, 0.70, 0.75, 0.95, 0.50);
`

const PAINT = /* glsl */ `
uniform vec3 uTube[6]; /* OKLab: deep air, pale air, cloud, cloud shade, stream glint, mauve */
uniform vec4 uGlow[64]; uniform vec3 uGlowLab[64]; uniform int uGlows;
/* the opposite across the wheel: violet-blue beside yellow, orange beside blue and violet */
vec3 opposite(vec3 c){ return c.z > 0.02 ? vec3(c.x - 0.10, 0.028, -0.075) : vec3(c.x + 0.05, mix(vec2(0.075, 0.095), vec2(0.040, 0.075), uNight)); }
/* the next tube, not the same one with black or white in it: lights lean to lemon, warm darks to burnt ochre, cool darks to ultramarine */
vec3 tone(vec3 c, float v, float hue){
  float up = clamp(v * 5.0, 0.0, 1.0), dn = clamp(-v * 5.0, 0.0, 1.0), leaf = smoothstep(-0.025, -0.055, c.y) * smoothstep(-0.01, 0.03, c.z), warm = smoothstep(0.015, 0.06, c.z) * (1.0 - leaf), rich = max(1.0, length(c.yz) / 0.074); vec2 q = rot(c.yz, hue);
  q += up * vec2(-0.005, 0.020); q = mix(q, vec2(-0.050, 0.060) * rich, 0.55 * leaf * up); q = mix(q, mix(q * 0.96 + vec2(0.010, -0.026), q * 0.90 + vec2(0.006, 0.000), warm), dn);
  return vec3(clamp(c.x + v, 0.16, 0.955), q);
}
/* Arles: flat cobalt laid in level and upright pats, close in tone, and a sun whose gold burns out into it through green */
vec3 arlesAir(vec3 c, vec3 gold, float v, float lamp, float r, float q){
  if (uNight > 0.5) return tone(mix(c, vec3(c.x + 0.12, -0.062, -0.004), smoothstep(0.08, 0.9, lamp)), v * 0.085, (q - 0.5) * 0.35); /* over the Rhone the dark goes green round a light */
  if (r < lamp * 1.35 - 0.22) return q < 0.24 ? vec3(gold.x - 0.13 + 0.03 * v, 0.060, 0.120) : q > 0.84 ? vec3(gold.x - 0.02, -0.040, 0.095) : tone(gold, v * 0.070, (q - 0.5) * 0.4);
  if (r < lamp * 1.9 - 0.16) return vec3(mix(c.x, gold.x, 0.45) + 0.04 * v, -0.050, 0.040);
  if (q > 0.985) return vec3(c.x + 0.16, 0.0, 0.045);
  return tone(mix(c, vec3(c.x + 0.03, -0.045, -0.025), lamp * 0.8), v * 0.034, (q - 0.5) * 0.35);
}
/* the air: one family of blues, from the deep tube to the pale, and a cream roll of cloud by day */
vec3 airTone(vec3 c, float v, float light, float roll, float r){
  float night = uNight, t = 0.80 * v + 0.42 * (light - 0.30);
  vec3 a = t < 0.0 ? mix(c, uTube[0], min(-t * 1.15, 1.0)) : mix(c, uTube[1], min(t * 0.95, 1.0));
  float day = (1.0 - night) * smoothstep(0.10, 0.55, 0.55 * light + 0.55 * roll);
  a = mix(a, v > -0.15 ? mix(uTube[1], uTube[2], smoothstep(-0.15, 0.35, v)) : uTube[3], day);
  if (r < 0.14 * light) a = mix(uTube[4], a, 0.25); else if (r > 0.985) a = uTube[5];
  return a;
}
vec2 wind(vec2 p){
  vec2 day = weather(); Eddy e[2]; skyEddies(day, e[0], e[1]); vec2 s = stream(p.x, day, e[0]), w = vec2(0.30, 0.0) + 0.9 * exp(-pow((p.y - s.x) / skyTall() / 0.2, 2.0)) * normalize(vec2(1.0, s.y));
  if (day.y < 1.5) for (int i = 0; i < 2; i++) { vec2 q = p - e[i].c; float m = length(q) + 1e-3; w += 1.6 * day.x * exp(-pow(m / e[i].R, 4.0)) * vec2(-q.y, q.x) / m; }
  for (int i = 0; i < uLightCount; i++) { vec2 q = p - uLights[i].xy; float m = length(q) + 1e-3; w += 2.0 * exp(-pow(m / (uLights[i].z * 3.0 + 26.0), 4.0)) * vec2(q.y, -q.x) / m; }
  return w / max(length(w), 1.0);
}
/* After Hertzmann (1998): the small brush comes last and only where the broad one cannot have said it, which the drawing itself
   tells: the colour here against the colour a broad brush sees. The stroke follows the edge it finds. 0..1 */
float missing(Field f, inout Stroke s){
  if (f.detail < 0.58) return 0.0; vec2 q = clamp(f.p, vec2(0.0), BOARD) / BOARD, e = 2.4 / BOARD; vec3 wide = toLab(textureLod(uAlbedo, q, 2.3).rgb);
  vec3 g = toLab(textureLod(uAlbedo, q + vec2(e.x, 0.0), 0.0).rgb) - toLab(textureLod(uAlbedo, q - vec2(e.x, 0.0), 0.0).rgb), h = toLab(textureLod(uAlbedo, q + vec2(0.0, e.y), 0.0).rgb) - toLab(textureLod(uAlbedo, q - vec2(0.0, e.y), 0.0).rgb);
  /* the direction in which nothing changes, all three channels heard */
  float a = dot(g, g), b = dot(h, h), c = dot(g, h); if (a + b > 0.0012) { vec2 d = half_(vec2(b - a, -2.0 * c) + 1e-6); s.turn = atan(d.y, d.x) - atan(f.dir.y, f.dir.x); s.follow = 0.35; } else s.turn = 0.0;
  return smoothstep(0.035, 0.11, length((f.lab - wide) * vec3(1.0, 1.5, 1.5))) * smoothstep(0.58, 0.66, f.detail);
}
/* Grass and corn stand in tufts (Green Wheat Fields, The Reaper): strokes that rise side by side and bend over to one side like a
   sickle, each tuft lying over the one behind it. The rows belong to the board, never to the drawing. xy: the way of the stroke,
   z: how far out it lies, 0 in the hollow .. 1 along the back, w: the tuft's own number, below 0 where none stands; "bow": bend per
   unit of length. Corn is cut into smaller sheaves than grass. */
vec4 tuft(vec2 p, bool corn, out float bow){
  float N = corn ? 9.0 : 7.5, y0 = uHorizon + 4.0, deep = max(800.0 - y0, 1.0), at = floor(sqrt(max(p.y - y0, 0.0) / deep) * N); uint z = uint(abs(uSeed)) * 13u; bow = 0.0;
  for (int j = 2; j >= -1; j--) { float n = at + float(j); if (n < 1.0) continue; /* the row in front lies on top */
    float high = (2.0 * n + 1.0) / (N * N) * deep, foot = y0 + (n + 1.0) * (n + 1.0) / (N * N) * deep, pitch = 0.64 * high;
    for (int i = -2; i <= 2; i++) { float k = floor(p.x / pitch + 0.37 * n) + float(i); vec4 r = rnd4(uint(k + 60.0) * 2311u + uint(n) * 7919u + z);
      if (r.w < (corn ? 0.22 : 0.12)) continue; float side = vnoise(vec2(k * 0.19 + n * 5.7, n * 1.3), 71u) < 0.5 ? 1.0 : -1.0, R = high * (corn ? 1.05 : 0.95) * (0.72 + 0.62 * r.z);
      vec2 d = (p - vec2((k + 0.5 - 0.37 * n + 0.8 * (r.x - 0.5)) * pitch + side * 0.5 * R, foot + 0.20 * high * (r.y - 0.5))) * vec2(1.0, 0.80);
      float far = length(d) + 1e-3, turn = atan(-d.y, -side * d.x); if (far > R || far < 0.14 * R || turn < -0.05 || turn > 1.55 + 0.7 * (r.y - 0.5)) continue;
      bow = side / far; return vec4(normalize(side * vec2(-d.y, d.x) * vec2(1.0, 1.25)), smoothstep(0.35, 0.95, far / R), r.y); }
  }
  return vec4(0.0, 0.0, 0.0, -1.0);
}
/* His clouds are rolled (Wheat Field with Cypresses, Green Wheat Fields): the brush goes round in puffs 3 to 5 cm across. They belong to the
   board, a drawn cloud only shows some of them. xy: the way of the stroke, z: how far from the middle of its puff in units, below 0 against the
   clock, w: 1 right under the roll, -1 on top of it */
vec4 puff(vec2 p){
  const vec2 C = vec2(47.0, 33.0); vec2 at = floor(p / C), way = vec2(1.0, 0.0); float best = 9.0, far = 20.0, low = 0.0;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 k = at + vec2(i, j); vec4 r = rnd4(uint(k.x + 40.0) * 3571u + uint(k.y + 40.0) * 8821u + uint(abs(uSeed)) * 7u);
    vec2 d = (p - (k + 0.5 + 0.6 * (r.xy - 0.5)) * C) * vec2(1.0, 1.2); float m = length(d) + 1e-3, q = m / mix(19.0, 32.0, r.z), s = r.w < 0.5 ? -1.0 : 1.0; if (q < best) { best = q; far = m * s; way = normalize(vec2(-d.y, d.x) * s * vec2(1.0, 0.83)); low = d.y / m; } }
  return vec4(way, far, low);
}
/* His leaf greens by lightness step (measured, Olive Trees of 1889 and The Harvest): blue-black 150 deg, moss 126, olive and cream 112; "warm": a clump in yellow */
vec3 leafGreen(vec3 c, float w, float warm, float hue, float own){
  vec2 q = mix(vec2(-0.034, 0.020), vec2(-0.042, 0.054), smoothstep(-0.18, -0.02, w)); q = mix(q, mix(vec2(-0.028, 0.066), vec2(-0.036, 0.100), warm), smoothstep(0.0, 0.14, w)); return vec3(c.x, mix(c.yz, rot(q, 0.5 * hue), own));
}
void hand(inout Stroke s, Field f, vec4 r0, vec4 r1){
  /* a body is painted as large as life; a wall in Arles is one colour that only its ridges break up; a table or a path is broad lay-in with a few strokes on it */
  int m = f.mat; bool air = m <= 3, land = m == 5 || m == 6, body = m >= 11 && m <= 13, plaster = ARLES && m == 0, bare = m == 5 || m == 10 && f.detail < 0.45; if (m == 14) f.detail = 0.2;
  if (uPass == 2) r0.z *= 0.35; /* accents are short, and flesh and plaster want fewer */
  /* A crown is clumps, and a clump (Olive Trees, 1889) is a fan of loaded dabs, 11 to 16 mm long, that lean outward from its foot: cream and
     olive where the light falls, blue-black in the gaps, every clump of a green of its own. The boughs of a fir hang instead, and a cypress is
     short upright licks (4 to 6 mm broad, 15 to 30 long) that part from its edge like flames. All three layers go into them, so close he sets them. */
  bool leaves = m == 7 && f.detail > 0.4 && f.detail < 0.72, clump = leaves && f.bulge > 0.62, fir = leaves && abs(f.bulge - 0.5) < 0.03, cypress = m == 7 && f.detail < 0.24, crown = clump || fir || cypress, tiny = uPass == 3 && !crown;
  float sunny = crown ? dot(f.n.xy, vec2(-0.42, -0.91)) : 0.0;
  float care = tiny ? missing(f, s) : 0.0;
  if (tiny && care < 0.04 + 0.7 * r1.w || uPass == 2 && r0.z > (m == 9 || m == 11 || bare ? 0.14 : 0.35) || uPass == 1 && bare && m != 5 && r1.w > 0.5) { s.dry = 1.0; return; } float near = clamp((f.p.y - uHorizon) / max(800.0 - uHorizon, 1.0), 0.0, 1.0);
  float L = lit(f.n), fine = 1.0 - (body ? 0.22 : 0.5) * f.detail; vec3 c = f.lab; if (m == 11 && ARLES) c += vec3(0.0, 0.020, -0.016); /* there the sun is on it: La Mousme is hue 90, the self-portrait 110 */
  if (plaster && c.z > 0.08) { c.x -= 0.02; c.yz *= 1.08; } /* his yellow walls: lightness 0.82 to 0.87, chroma 0.12 to 0.15 */
  c.x += (m == 11 ? 0.09 : 0.14) * L; c.yz += L > 0.0 ? vec2(-0.002, 0.034) * L : vec2(0.030, 0.040) * L;
  /* every light stains the air round it */
  float lamp = 0.0; vec3 gold = c; if (m <= 2) for (int i = 0; i < uGlows; i++) { vec4 g = uGlow[i]; float d = length(f.p - g.xy) / g.z; if (d < 1.9) { float k = g.w * exp(-d * d * d); if (ARLES) { if (k > lamp) gold = uGlowLab[i]; } else c = mix(c, uGlowLab[i], k); lamp = max(lamp, k); } }
  float broad = comb(f.p, 34.0, 24.0, 9u), wander = vnoise(f.p / vec2(120.0, 80.0), 17u) - 0.5, hue = HUE[m] * (1.6 * wander + 1.5 * (r1.y - 0.5));
  vec4 load = brushful(f.p, land ? vec2(52.0, 30.0) * (0.55 + 0.6 * near) : m == 7 ? vec2(22.0, 26.0) : m == 11 ? vec2(24.0, 20.0) : vec2(40.0, 26.0), r1.xy, 41u);
  /* grass and corn by day are as strong as he bought them: chroma 0.11 in the grass of Green Wheat, 0.13 in the corn of the Farmhouse */
  if (land) { float C = length(c.yz), day = 1.0 - uNight, leaf = smoothstep(-0.015, -0.045, c.y), corn = smoothstep(0.06, 0.09, c.z) * smoothstep(-0.03, 0.0, c.y); c.x += 0.05 * corn * day; c.yz = rot(c.yz, 0.16 * leaf * day) * (1.0 + 0.38 * day * max(leaf, corn) * smoothstep(0.15, 0.09, C)); hue = hue * (1.0 - 0.75 * corn) + 0.05 * corn; }
  /* one beard holds red-brown, ochre, olive and yellow-green (self-portrait of 1889, hue 57 to 119), a brushful of each */
  if (m == 13) { float C = length(c.yz); c.x -= 0.015; c.yz *= 1.0 + 0.32 * (1.0 - 0.7 * uNight) * smoothstep(0.03, 0.07, C) * smoothstep(0.16, 0.10, C); }
  if (body && m != 11 || m == 10) hue += (m == 13 ? 0.85 : bare ? 0.30 : 0.40) * (load.w - 0.45) * smoothstep(0.02, 0.06, length(c.yz)); if (plaster) hue *= 0.3;
  /* calm stretches stay between the tufts, far off there are none, and a ploughed field has furrows */
  vec4 shell = vec4(0.0, 0.0, 0.0, -1.0); float bow = 0.0; bool green = c.y < -0.03, corn = m == 6 && !ARLES && !green && c.z > 0.075;
  if (m == 6 && f.detail < 0.62 && !ARLES && uNight < 0.5 && uPass != 3 && (green || c.z > 0.075) && vnoise(f.p / vec2(230.0, 90.0) + uSeed, 72u) > 0.66 - 0.50 * near) shell = tuft(f.p, !green, bow);
  float leafy = 0.0, warm = 0.0; if (crown) { float n = vnoise(f.p / vec2(62.0, 52.0) + uSeed, 78u); hue += 0.75 * (n - 0.5); warm = cypress ? 0.0 : smoothstep(0.58, 0.78, n); leafy = (cypress ? 0.45 : fir ? 0.42 : 0.75) * smoothstep(-0.015, -0.035, c.y) * smoothstep(-0.02, 0.012, c.z) * (1.0 - 0.5 * uNight); c.x -= 0.075 * leafy; }
  float calm = m == 1 && !ARLES ? smoothstep(0.70, 0.79, uTube[0].x) : 0.0; /* on the Reaper's day the air is one pale tone, laid on thin: .013 from stroke to stroke */
  bool rolled = m == 2 && uNight < 0.5 && !ARLES && length(c.yz) < 0.06 && c.x > 0.58;
  bool grown = shell.w >= 0.0; if (grown) { hue += (green ? 0.75 : 0.35) * (shell.w - 0.5); c.x += 0.05 * (fract(shell.w * 7.0) - 0.5); }
  s.clip = m != 7 || uPass == 0; if (uPass != 3) s.turn = (r1.x - 0.5) * 2.0 * SPREAD[m]; s.bend = BEND[m] * (1.5 * (load.z * 2.0 - 1.0) + 0.7 * (r0.w - 0.5));
  if (uPass == 0) { /* lay-in: broad, a shade darker, starved at the edges so the linen glints through */
    float w = (plaster ? 0.02 : bare ? 0.06 : STEP[m]) * (0.9 * broad + 0.9 * (r1.z - 0.5)) - (m == 7 ? 0.13 : m == 9 ? 0.03 : plaster ? 0.008 : bare ? 0.015 - 0.10 * (load.x - 0.5) : land ? 0.030 - 0.10 * (load.x - 0.5) : 0.055); if (bare) hue += (m == 5 ? 1.1 : 0.40) * (load.w - 0.5); s.lab = m == 1 && ARLES ? arlesAir(c, gold, w * 10.0, lamp, r0.w, r0.z) : m == 1 ? mix(airTone(c, w * 6.0, f.air * 0.7, broad, 0.5), tone(c, w * 0.7, hue), max(calm, smoothstep(0.05, 0.5, lamp))) : tone(c, w, hue); if (grown) s.lab = tone(c, (green ? -0.21 : -0.09) * (1.0 - shell.z), hue + (green ? 0.45 : -0.30) * (1.0 - shell.z)); if (corn) s.lab = vec3(s.lab.x + 0.005, s.lab.yz * 0.88); if (rolled) { s.lab = mix(uTube[2], uTube[3], 0.18 + 0.22 * broad); s.lab.x -= 0.020 - 0.03 * (r1.z - 0.5); } if (crown) { float d = -0.17 + 0.07 * sunny + 0.05 * (r1.z - 0.5); s.lab = leafGreen(tone(c, d, hue), d, warm, hue, leafy); } if (m == 11) s.lab = mix(s.lab, vec3(c.x - 0.06, -0.040, 0.066), 0.55); /* flesh starts from green */ s.lab2 = s.lab; s.lab2.x -= plaster ? 0.012 : air ? 0.045 - 0.035 * calm : 0.070;
    s.height = air ? 0.42 - 0.26 * calm : 0.70; s.dry = 0.01 + (corn ? 0.24 : 0.07) * r0.z; s.soft = 0.26; s.wet = 0.5; s.foot = pick(ivec2(0, 6), r1.y); if (plaster) { s.foot = pick(ivec2(19, 3), r1.y); s.dry = 0.0; s.soft = 0.12; s.height = 0.30; } s.wid *= mix(1.0, fine, 0.7) * (bare ? 1.9 : land ? 1.3 : 1.0); s.len *= mix(1.0, fine, 0.7) * (0.7 + 0.5 * r0.w) * (bare ? 1.25 : 1.0); return;
  }
  s.len = LEN[m] * uZoom * fine * (0.62 + 0.80 * r0.z * r0.z + 0.25 * r1.y); s.wid = WID[m] * uZoom * mix(1.0, fine, 0.7) * (0.66 + 0.68 * r0.w);
  /* the air runs up to a thing and stops; it does not copy its outline ring after ring */
  if (m <= 2) { float by = smoothstep(0.30, 0.85, f.conf) * (1.0 - smoothstep(0.04, 0.25, lamp)) * (m == 0 ? 0.45 : 1.0); s.len *= 1.0 - 0.45 * by; s.turn += (fract(r1.z * 7.3) - 0.5) * 1.5 * by; s.follow = 1.0 - 0.7 * by; }
  bool flat_ = m == 5 && uPass == 1 && r1.w > 0.42; /* on a path half the strokes are broad and thin: the underpaint comes up again */
  if (bare) { s.len *= flat_ ? 1.6 : m == 5 ? 1.0 : 1.15; s.wid *= flat_ ? 2.4 : m == 5 ? 1.15 : 1.5; }
  /* his corn is combed sheaves with stubble between them that lies every way (The Reaper: 15 to 20 degrees from one stroke to the next, both together) */
  if (land) { s.len *= (0.62 + 0.65 * near) * (ARLES ? 0.72 : 1.0); s.wid *= 0.74 + 0.46 * near; s.bend *= ARLES ? 0.5 : 1.0 + 1.3 * near; s.turn += (load.y - 0.5) * (0.35 + 0.5 * near) + (corn ? 2.8 * (r1.x - 0.5) : 0.0); if (corn) { s.len *= 1.1; s.wid *= 1.15; } }
  if (grown) { s.len = (green ? clamp(0.95 / abs(bow), 13.0, 36.0) : clamp(0.74 / abs(bow), 12.0, 27.0)) * (0.75 + 0.45 * r0.z); s.wid *= green ? 1.08 : 0.92; s.bend = bow * s.len * (green ? 1.0 : 1.3); s.follow = 0.0; s.turn = atan(shell.y, shell.x) - atan(f.dir.y, f.dir.x) + (r1.x - 0.5) * (green ? 0.24 : 1.2); }
  if (cypress) { float edge = smoothstep(0.22, 0.55, abs(f.n.x)); s.len = mix(15.0, 31.0, r0.z) * uZoom; s.wid = mix(3.8, 6.2, r0.w) * uZoom; s.follow = 1.0 - 0.6 * edge; s.turn = (r1.x - 0.5) * 0.34 + edge * sign(f.n.x) * (0.10 + 0.34 * r1.y); s.bend = -0.45 * edge * sign(f.n.x); }
  else if (fir) { vec2 d = normalize(vec2(1.25 * f.n.x, 0.62 + 0.25 * f.n.y)); s.len = mix(12.0, 21.0, r0.z) * uZoom; s.wid = mix(4.2, 6.4, r0.w) * uZoom; s.follow = 0.0; s.bend = -0.5 * f.n.x; s.turn = atan(d.y, d.x) - atan(f.dir.y, f.dir.x) + (r1.x - 0.5) * 0.5; }
  else if (clump) { vec2 d = normalize(vec2(1.1 * f.n.x, 0.45 * f.n.y - 0.62)); s.len = mix(12.0, uPass == 3 ? 17.0 : 20.0, r0.z) * uZoom; s.wid = mix(5.4, uPass == 3 ? 7.0 : 8.0, r0.w) * uZoom; s.follow = 0.0; s.bend = 0.65 * f.n.x + 0.3 * (r1.y - 0.5); s.turn = atan(d.y, d.x) - atan(f.dir.y, f.dir.x) + (r1.x - 0.5) * 0.5; }
  if (ARLES && m == 9) { s.len *= 1.35; s.wid *= 1.25; }
  if (ARLES && m <= 1) { s.len *= 0.62; s.wid *= 1.25; if (m == 1) { s.len = mix(s.len, 24.0 * uZoom, lamp); s.wid = mix(s.wid, 6.4 * uZoom, lamp); } }
  /* L'Arlesienne: flat pats 12 to 16 mm broad, 24 to 46 mm long, upright or level and nothing between, half of them on top of others */
  if (plaster) { if (uPass == 2 || r1.w < 0.36) { s.dry = 1.0; return; } bool up = 0.55 * load.y + 0.45 * r0.x < 0.62; s.len = mix(24.0, 44.0, r0.z) * uZoom; s.wid = mix(11.0, 16.5, r0.w) * uZoom; s.follow = s.bend = 0.0; s.turn = (up ? PI * 0.5 : 0.0) - atan(f.dir.y, f.dir.x) + (r1.x - 0.5) * 0.30; }
  s.foot = plaster ? pick(ivec2(19, 3), r1.y) : s.len < 13.0 * uZoom ? pick(ivec2(6, 3), r1.y) : m == 2 || m == 3 || m == 6 || m == 7 ? pick(ivec2(14, 5), r1.y) : pick(ivec2(0, 6), r1.y);
  float lane = comb(f.p, 6.8, 11.0, 3u), v = air || m == 4 ? 0.80 * lane + 0.32 * broad + 0.24 * (r1.z * 2.0 - 1.0) : 0.40 * lane + 0.26 * broad + 0.52 * (load.x * 2.0 - 1.0) + 0.18 * (r1.z * 2.0 - 1.0);
  bool accent = uPass == 2;
  if (accent) { v = ((air || m == 4 ? r1.z : 0.7 * load.y + 0.3 * r1.z) + 0.38 * lane < 0.5 ? -1.0 : 1.0) * (0.85 + 0.4 * r0.w) + 0.3 * lane; s.len *= 1.2; s.wid *= 0.80; }
  /* grass: blue-green in the hollow, light along the back. A sheaf: ochre inside, lemon under the back, and the back itself drawn in burnt orange */
  if (grown) { v = mix(green ? -1.9 : -0.9, green ? 0.55 : 0.85, shell.z) + 0.45 * (r1.z * 2.0 - 1.0) + 0.25 * lane; hue += green ? 0.45 * (1.0 - shell.z) + 0.30 * (load.y - 0.5) : 0.16 * (load.y - 0.5); if (!green && shell.z > 0.93) { v = -0.95; hue = -0.15; s.wid *= 0.8; s.len *= 1.3; s.bend *= 1.3; } }
  if (corn) v *= accent ? 0.70 : 0.85; /* his neighbours in the corn differ by 0.03 to 0.05 (The Reaper), less than anywhere else on land */
  if (crown) { v = (cypress ? 0.42 - 1.05 * smoothstep(0.12, 0.50, abs(f.n.x)) : 0.95 * sunny - 0.12) + 0.50 * (load.x * 2.0 - 1.0) + 0.45 * (r1.z * 2.0 - 1.0); s.wid = min(s.wid, 8.4 * uZoom); }
  if (m == 1 && ARLES) { s.lab = arlesAir(c, gold, v, lamp, r0.w, r0.z); s.lab2 = arlesAir(c, gold, v + (r1.y - 0.4) * 0.9, lamp, r0.w, 0.5); s.height *= 1.15; }
  else if (m == 1) { v *= 1.0 - 0.75 * lamp; float light = mix(f.air, 0.35, lamp); s.lab = airTone(c, v, light, broad, r1.x); s.lab2 = airTone(c, v + (r1.y - 0.4) * 0.8, light, broad, 0.5);
    if (lamp > 0.0) { float k = smoothstep(0.05, 0.6, lamp); s.lab = mix(s.lab, tone(c, v * 0.07, (r1.y - 0.5) * 0.7), k); s.lab2 = mix(s.lab2, tone(c, v * 0.07 + 0.05, (r1.x - 0.5) * 0.7), k); } }
  else if (rolled) { /* his clouds are cream, laid on thick and rolled, a lilac band under every roll, the green of the sky between */
    float k = 0.72 + 2.4 * (c.x - 0.77) + 0.9 * L + 0.9 * (load.x - 0.5) + 0.22 * v; vec4 u = puff(f.p); float R = max(abs(u.z), 9.0), own = 0.5 * s.turn; k -= 0.34 * smoothstep(0.35, 0.95, u.w) * smoothstep(9.0, 20.0, abs(u.z));
    vec3 t = k > 0.56 ? uTube[2] : k > 0.28 ? mix(uTube[2], uTube[1], load.y < 0.6 ? 0.25 : 0.45) : mix(uTube[2], load.y < 0.7 ? uTube[3] : uTube[1], 0.62); t.x -= 0.030;
    s.lab = mix(t, c, 0.06); s.lab.x += 0.03 * (r1.z - 0.5); s.lab2 = s.lab + vec3(0.05 * (r1.y - 0.4), 0.0, 0.0); s.wid = mix(9.5, 15.5, r0.w) * uZoom; s.len = clamp(1.7 * R, 20.0, 46.0) * (0.75 + 0.5 * r0.z) * uZoom;
    /* at the rim of the cloud the brush keeps to its outline */
    s.turn = atan(u.y, u.x) - atan(f.dir.y, f.dir.x) + 0.4 * (r1.x - 0.5); s.follow = 0.0; s.bend = clamp(s.len / R, 0.0, 1.9) * sign(u.z);
    vec2 e = rot(f.dir, s.turn) * 0.5 * s.len; if (abs(idAt(f.p + e).r * 255.0 - 2.0) > 0.5 || abs(idAt(f.p - e).r * 255.0 - 2.0) > 0.5) { s.turn = own; s.follow = 1.0; s.bend = 1.4 * (load.z - 0.5); s.len = min(s.len, 26.0 * uZoom); } }
  else if (plaster) { s.lab = tone(c, 0.011 * (r1.z * 2.0 - 1.0) + 0.020 * wander, 0.12 * (r0.w - 0.5) + 0.18 * wander); s.lab2 = tone(s.lab, 0.012, 0.0); }
  else if (m == 0) { /* locks of one colour, a violet-blue line down the side of each */
    float w = v * STEP[0] * 1.35 + 0.07 * (f.air - 0.40); s.lab = tone(c, w, hue); s.lab2 = tone(c, w + (r1.y - 0.45) * 0.10, hue);
    if (v < -0.45 && r1.x < 0.45) { s.lab = mix(c + vec3(-0.13, 0.010, -0.050), uTube[0], 0.35); s.lab2 = c; s.wid *= 0.72; s.len *= 1.15; }
  }
  else if (m == 11) { /* flesh is woven: lemon where the light sits, ochre and rose round it, then olive; his shade is darker and stronger, never grey, with red-brown in it */
    float w = v * 0.046 + 0.05 * L, q = 3.4 * (c.x - 0.745) + 0.7 * L + 0.12 * v + 0.30 * broad + 0.9 * (load.w - 0.5) + 0.2 * (r1.x - 0.5), k = 0.55 - 0.20 * smoothstep(0.85, 1.0, f.detail); s.lab = tone(c, w, hue); s.lab2 = tone(c, w + (r1.y - 0.4) * 0.10, hue * 0.5);
    bool warm = load.y < 0.22;
    vec3 t = q > 0.34 ? vec3(min(c.x + 0.08, 0.93), -0.020, 0.078) : q > 0.04 ? (load.y > 0.45 ? vec3(c.x - 0.02, 0.026, 0.092) : vec3(c.x - 0.02, 0.050, 0.060)) : q > -0.42 ? vec3(c.x - 0.04, -0.048, 0.076) : warm ? vec3(c.x - 0.10, 0.050, 0.075) : vec3(c.x - 0.07, ARLES ? -0.036 : -0.048, 0.060);
    if (ARLES) t.yz += vec2(0.016, -0.010);
    /* round the eyes and beside the nose it goes blue-green */
    if (f.detail > 0.74 && load.z < 0.34 && q < 0.34) { t = vec3(c.x - 0.05, -0.052, 0.022); v = 1.0; }
    if (abs(v) > 0.12 || q < -0.42) s.lab = mix(s.lab, t, k);
  }
  else if (crown) { float w = v * 0.18; s.lab = leafGreen(tone(c, w, hue), w, warm, hue, leafy); s.lab2 = s.lab + vec3((r1.y - 0.35) * 0.08, 0.0, 0.006); }
  else { float w = v * STEP[m] * (bare && m == 10 ? 0.75 : flat_ ? 0.8 : 1.45); if (flat_) hue += 1.1 * (load.w - 0.5); s.lab = tone(c, w, hue); s.lab2 = tone(c, w + (r1.y - 0.45) * 0.13, hue * 0.5); }
  if ((m == 5 || m == 6) && fract(r1.x * 17.0) < (ARLES ? (c.z > 0.03 ? 0.07 : 0.24) : 0.03 - 0.02 * uNight)) { s.lab = ARLES ? opposite(c) : mix(c, opposite(c), 0.6); if (grown && shell.z > 0.4) s.lab = green ? vec3(0.90, -0.022, 0.032) : vec3(0.93, -0.012, 0.085); s.lab2 = tone(s.lab, 0.06, 0.0); }
  if (m == 7 && f.bulge > 0.1) { /* at the rim of a crown leaves point outward and break the outline */
    float rim = smoothstep(0.38, 0.78, length(f.n.xy)); if (rim > r1.z) { vec2 o = normalize(f.n.xy + 1e-4); float a = atan(f.dir.x * o.y - f.dir.y * o.x, dot(f.dir, o)); if (crown) { s.p += o * (1.0 + 6.0 * r0.w) * uZoom; } else { s.turn += clamp(abs(a) > 1.5708 ? a - sign(a) * PI : a, -1.2, 1.2) * 0.85; s.p += o * (3.0 + 7.0 * r0.w) * uZoom; s.len *= 0.75 + 0.5 * r1.y; s.follow = 0.3; } }
  }
  if (tiny) { /* the small brush says just this and no more */
    s.len = mix(7.0, 14.0, r0.z) * uZoom; s.wid = mix(2.6, 4.2, r0.w) * uZoom; s.lab = f.lab + vec3((r1.x - 0.5) * 0.06, (r1.yz - 0.5) * 0.02); s.lab2 = s.lab + vec3(0.05 * (r1.y - 0.4), 0.0, 0.0); s.foot = pick(ivec2(0, 6), r1.y); s.bend = 0.0; s.height = 0.7; s.dry = mix(0.55, 0.10, care); s.soft = 0.25; s.wet = 0.0; s.clip = true; return;
  }
  s.dry = 0.08 + 0.34 * r1.x * r1.x; s.soft = mix(0.14, 0.50, r1.y); s.wet = min(0.95, (m == 5 || m == 6 ? 1.25 : 0.8) * smoothstep(0.25, 1.0, r0.x * 0.5 + r1.z * 0.5) * (accent ? 0.6 : 1.0)); s.height = TALL[m] * (0.65 + 0.65 * r0.w) * (accent ? 1.2 : 1.0) * (rolled ? 0.54 : 1.0); if (rolled) { s.dry *= 0.5; s.wet = 0.25 + 0.4 * r0.x; }
  if (m == 1 && calm > 0.0) { s.height *= 1.0 - 0.74 * calm; s.dry *= 1.0 - 0.5 * calm; s.wid *= 1.0 + 0.35 * calm; }
  if (crown) { s.dry = 0.03 + 0.18 * r1.x * r1.x; s.soft = 0.14; s.wet = 0.12; s.height = 0.85 + 0.6 * r0.y; }
  if (plaster) { s.dry = 0.10; s.soft = 0.16; s.wet = 0.0; s.height = 0.40 + 0.30 * r0.y; }
  if (m == 11) { s.dry *= 0.5; s.soft = 0.45 + 0.3 * r1.y; s.wet = 0.35 + 0.5 * r0.x; } /* wet into wet: neighbours melt */
  /* alive: strokes ride the air, filling at the start of their life and running dry at its end */
  float ride = m == 1 || m == 3 ? 7.0 : m == 0 || m == 2 ? 3.5 : m == 4 ? 4.0 : 0.0;
  if (ride > 0.0) {
    float T = 5.0 + 3.0 * r0.z, ph = fract(uTime / T + r1.w), e = smoothstep(0.0, 0.24, ph) * smoothstep(1.0, 0.76, ph), go = dot(m == 4 ? vec2(1.0, 1.8 * smoothstep(0.6, 0.9, abs(f.dir.y))) : wind(f.p), f.dir) * ride * T * (ph - 0.5);
    /* in the lee of a thing nothing drifts in to take the place of what drifts away: there a stroke comes up to its place and stays */
    if (ph > 0.5 && m != 4) { vec2 up = -f.dir * sign(go); float here = part(f.p); for (int i = 1; i <= 4; i++) if (abs(part(f.p + up * 0.125 * ride * T * float(i)) - here) > 0.002) { go = 0.0; break; } }
    /* it stops where the air stops: a white stroke that drifted on would lie across somebody's face */
    vec2 d = f.dir * sign(go); float leg = abs(go) / 3.0, me = part(s.p);
    for (int i = 0; i < 3; i++) {
      if (abs(part(s.p + d * leg) - me) > 0.002) { for (float w = leg * 0.5; w > 0.4; w *= 0.5) if (abs(part(s.p + d * w) - me) < 0.002) s.p += d * w; break; }
      s.p += d * leg; vec2 n = flowAt(s.p); d = dot(n, d) < 0.0 ? -n : n;
    }
    s.dry = mix(1.0, s.dry, e); s.len *= 0.45 + 0.55 * e;
  } else if (m == 6 || m == 7) s.turn += (m == 6 ? 0.10 : 0.07) * sin(uTime * 0.9 - f.p.x * 0.011 + f.p.y * 0.006 + r1.w * 0.8);
}`

export const paintGLSL = (mode: ModeId) => `const bool ARLES = ${mode === 'arles'};
uniform float uSkyline;${airGLSL('uSkyline')}${HABITS}${PAINT}`
