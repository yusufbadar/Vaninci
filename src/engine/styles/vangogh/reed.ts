/**
 * Reed pen, 1888: brown ink on cream paper and nothing else. There is no tone to mix, so the size and closeness of
 * the marks make it: dots far away, ticks and fans in the middle, blunt hatches in front, bare paper for light. A
 * crayon colour only says how dark a thing is (research, section 10).
 */
import { airGLSL } from './currents.ts'

export const PAPER = '#f0e3c5'

export const REED_GLSL = /* glsl */ `
uniform float uSkyline, uStorm;${airGLSL('uSkyline')}
uniform vec4 uGlow[64]; uniform int uGlows;
/* one bottle of ink. Diluted it dries clear (wet), darker along the edges and wherever two strokes cross. */
const vec3 INKED = vec3(0.345, 0.017, 0.052);
/* measured on La Crau and the Street in Saintes-Maries: most marks are pale or middling brown, 2 to 6 % are black */
const float DARK = 0.47, MID = 0.68, THIN = 0.82;
/* how much ink a thing takes, before its colour and the light have their say */
/* backdrop sky cloud light | water ground field foliage | stone wall wood skin | cloth object paint shadow */
const float INK[16] = float[16](0.34, 0.20, 0.10, 0.05, 0.50, 0.46, 0.50, 0.95, 0.52, 0.16, 1.00, 0.24, 0.78, 0.55, 0.42, 0.75);
/* His fields are written, not scattered: rows that grow toward us, two or three rows and a long stretch of them of one kind,
   every mark in its place. Rows belong to the board, never to the drawing. h: the row's own numbers, b: the patch's. */
struct Row { float n, y, high, k; vec4 h, b; };
Row rowAt(vec2 c, float rows, float wide){
  float y0 = uHorizon + 6.0, deep = max(800.0 - y0, 1.0), sag = 0.7 * (vnoise(vec2(c.x / 120.0, 3.0), 61u) - 0.5); Row r;
  r.n = floor(sqrt(max(c.y - y0, 0.0) / deep) * rows + sag); float y = max(r.n + 0.5 - sag, 0.2); r.y = y0 + y * y / (rows * rows) * deep; r.high = 2.0 * y / (rows * rows) * deep; r.k = clamp(r.high / 46.0, 0.0, 1.0);
  uint z = uint(abs(uSeed)), u = uint(floor((r.n + 1.0) * 0.5) + 20.0); r.h = rnd4(uint(r.n + 40.0) * 733u + z); vec4 g = rnd4(u * 1201u + z); r.b = rnd4(u * 389u + uint(floor(c.x / (wide * (0.75 + g.w)) + g.y + 0.55 * (r.h.x - 0.5) + 0.40 * (vnoise(vec2(c.x / 13.0, r.n * 3.1), 64u) - 0.5)) + 9.0) * 6151u + z); return r;
}
void hand(inout Stroke s, Field f, vec4 r0, vec4 r1){
  int m = f.mat; bool land = m == 5 || m == 6; if (uPass == 2 && f.detail < 0.58 || uPass == 1 && (m <= 6 || m == 9 || m == 11 || m == 10 && f.detail < 0.45)) { s.dry = 1.0; return; } float near = clamp((f.p.y - uHorizon) / max(800.0 - uHorizon, 1.0), 0.0, 1.0), L = lit(f.n), fine = 1.0 - 0.45 * f.detail;
  float dark = clamp((0.90 - f.lab.x) * 1.7, 0.0, 1.0), D = INK[m] * (0.14 + 1.22 * dark) * (m == 1 ? mix(0.75, 2.6, uNight) : m > 3 ? 1.0 + 0.25 * uNight : 1.0) - (m == 10 ? 0.35 : 0.75) * L * (0.4 + INK[m]);
  float lane = comb(f.p, 7.5, 9.0, 3u), patchy = vnoise(f.p / vec2(90.0, 60.0), 12u), cell = BOARD.x * BOARD.y / float(uGrid.x * uGrid.y) / (uZoom * uZoom);
  s.turn = (r1.x - 0.5) * 0.24; s.follow = 1.0; s.height = 0.0; s.soft = 0.16; s.dry = 0.10 + 0.30 * r1.y * r1.y; s.foot = pick(ivec2(11, 3), r1.y); s.clip = m > 3;
  bool roof = m == 10 && f.detail > 0.44; float len = 16.0, wid = 2.9, cover = roof ? 1.05 : m == 7 ? 0.90 : 0.62, ink = MID; /* a roof is nearly solid ink, with slits of paper; a crown comes next */
  /* eyes, lips and scales are too small for light and shade: what is dark is black, what is pale stays paper */
  if (m == 6 && f.detail > 0.62) { s.dry = 1.0; return; } /* a stack of straw is hatched by hand */ bool feature = (m == 11 || m == 13) && f.detail > 0.84; if (feature) D = 1.3 * smoothstep(0.36, 0.92, dark);
  if (uPass == 0) {
    if (m == 4 && abs(f.dir.y) > 0.6) { len = 58.0 * (0.55 + 0.75 * r0.z); wid = 2.0; ink = mix(THIN, MID, r1.z); D = 0.30 + 0.16 * lane; s.turn *= 0.35; } /* rain: long lines ruled with a light hand */
    else if (land || m == 4) { /* dots far off, then rows of upright ticks that lean as one, tufts that open like fans in front; the sea in long low arcs with paper between them */
      bool sea = m == 4; Row w = rowAt(f.cell, sea ? 15.0 : 12.0, sea ? 110.0 : 330.0); float kind = w.b.x, tone = smoothstep(0.05, 0.50, D); vec2 cs = BOARD / vec2(uGrid);
      if (!sea && (m == 5 || w.n < 3.0 || kind < 0.26) || sea && kind > 0.86) { len = mix(3.2, 6.4, w.k) * (0.8 + 0.5 * r0.z); wid = mix(2.4, 5.0, w.k); s.dry = 0.06; ink = mix(DARK, MID, 0.9 * w.b.z) - 0.08; D = (0.20 + 0.42 * D) * (0.8 + 0.5 * w.b.y); }
      else { /* one mark for every place in the row, laid by the one cell that holds the place; where a row is tall, the cells above and below its middle take turns, so that ticks can stand 4 or 5 units apart as his do */
        bool fan = !sea && kind > 0.74 && w.k > 0.35, level = !sea && kind < 0.36, two = !sea && !level && w.high > 2.1 * cs.y; float dy = f.cell.y - w.y, at = f.cell.x + (two ? (dy < 0.0 ? -0.25 : 0.25) * cs.x : 0.0), lane = 0.0;
        if (level || sea) { lane = floor(dy / cs.y + 0.5) * cs.y; if (abs(lane) > 0.4 * w.high) { s.dry = 1.0; return; } dy -= lane; }
        float pitch = max(uZoom * (sea ? mix(12.0, 30.0, w.k) * (0.9 + 0.5 * w.b.y) : level ? mix(11.0, 17.0, w.k) : mix(4.6, 5.8, w.k) * (0.9 + 0.35 * w.h.y)), two ? 0.5 * cs.x : cs.x), odd = 0.5 * mod(w.n + lane, 2.0), col = floor(at / pitch + odd), x = (col - odd + 0.5) * pitch;
        if (abs(x - at) > (two ? 0.25 : 0.5) * cs.x || (two ? dy < -cs.y || dy >= cs.y : abs(dy) > 0.5 * cs.y)) { s.dry = 1.0; return; }
        vec4 g = rnd4(uint(col + 400.0) * 977u + uint(w.n + 40.0) * 5741u + uint(lane + 90.0) * 31u); if (g.y > (sea ? (kind < 0.26 ? 0.08 : 0.55 + 0.45 * tone) : level ? 0.55 : 0.62 + 0.6 * tone)) { s.dry = 1.0; return; }
        /* he dips the pen, and a few strokes later it is pale again */
        float wetness = vnoise(vec2(x / 26.0, w.n * 3.7), 63u); ink = mix(THIN, DARK, smoothstep(0.30, 0.95, 0.75 * wetness + 0.30 * tone + 0.2 * (g.x - 0.5))); wid = mix(2.0, 3.3, w.k) * (0.8 + 0.5 * g.w);
        if (level || sea) { len = pitch * (sea ? 0.95 + 0.6 * g.z : 1.1 + 0.3 * g.z) / uZoom; s.bend = sea ? (g.x < 0.75 ? 1.0 : -1.0) * (0.35 + 0.5 * g.z) : 0.2 * (g.z - 0.5); s.p = vec2(x + 0.3 * (g.x - 0.5) * pitch, w.y + lane + (g.y - 0.3) * 0.5 * cs.y); s.turn = 0.10 * (g.w - 0.5); }
        else { /* the feet of a row stand on one line, its heads are ragged */
          float lean = -1.5708 + (mix(w.h.w, w.b.w, 0.35) - 0.5) * 0.9 + 0.35 * (vnoise(vec2(x / 90.0, w.n), 62u) - 0.5) + (g.w - 0.5) * 0.14, foot = x; len = w.high * (0.82 + 0.34 * g.z) / uZoom; s.bend = (w.b.y - 0.5) * 0.8;
          if (fan) { float j = mod(col, 8.0) - 3.5; lean = -1.5708 + 0.25 * j + 0.10 * (g.w - 0.5); s.bend = 0.20 * j; foot = x - 0.72 * j * pitch; len *= 1.12 - 0.035 * j * j; wid *= 1.25; }
          s.p = vec2(foot, w.y + (0.47 - 0.05 * g.x) * w.high) + vec2(cos(lean), sin(lean)) * 0.5 * len * uZoom; s.turn = lean; }
        vec2 fd = flowAt(s.p); s.turn -= atan(fd.y, fd.x); s.follow = 0.0; r0.w = 0.0; D = 1.0; r1.z = 0.5 + 0.4 * (g.x - 0.5); fine = 1.0; }
    } else if (m == 7) { len = mix(14.0, 25.0, f.conf) * (0.6 + 0.7 * r0.z); wid = 3.5; ink = mix(DARK, MID, 0.6 * r1.z); D = D * (0.72 + 0.6 * patchy) + 0.10 * lane; s.turn *= 2.2; }
    else if (m == 8) { len = 22.0; wid = 2.7; D *= 0.7 + 0.6 * patchy; }
    else if (m == 9) { len = 13.0 * (0.5 + r0.z); wid = 2.3; ink = mix(THIN, MID, 0.5); D *= smoothstep(0.35, 0.75, patchy + 0.5 * dark) * 1.3; }
    else if (roof) { len = 30.0 * (0.6 + 0.7 * r0.z); wid = 4.2; ink = mix(DARK, MID, 0.25 + 0.6 * r1.z); D = min(D, 0.84) * (0.80 + 0.35 * lane); if (f.lab.x < 0.41) { wid = 4.8; cover = 1.55; ink = mix(DARK, MID, 0.3 * r1.z) - 0.12; } /* dark hair, the blackest mass on the sheet */ }
    else if (m == 10) { len = 36.0 * (0.5 + 0.8 * r0.z); wid = 2.8; ink = mix(THIN, MID, r1.z); D *= 0.55 * smoothstep(0.25, 0.75, patchy + 0.35 * lane); } /* a table top: a few level pulls and much paper */
    else if (m == 11) { D = 0.55 * max(D - 0.19, 0.0); len = mix(4.0, 13.0, smoothstep(0.12, 0.45, D)) * (0.8 + 0.4 * r0.z); wid = 2.3; if (len < 6.0) wid = 2.7; }
    else if (m == 12) { len = 34.0 * (0.6 + 0.7 * r0.z); wid = 3.7; ink = mix(DARK, MID, 0.35 + 0.65 * r1.z); D = min(D, 0.72) * (0.85 + 0.35 * lane); }
    else if (m == 0) { /* a wall is mostly bare: hatching gathers in a few places and thins out to dots */
      float place = smoothstep(0.42, 0.74, vnoise(f.p / vec2(290.0, 230.0) + uSeed, 41u) + 0.10 * lane); D = (0.05 + 0.42 * place) * (0.45 + 0.9 * dark); len = mix(3.8, 20.0, smoothstep(0.15, 0.65, place)) * (0.7 + 0.6 * r0.z); wid = 2.5; ink = mix(THIN, MID, 0.35 + 0.65 * place); if (len < 7.0) wid = 2.7;
      for (int i = 0; i < uGlows; i++) D *= smoothstep(0.70, 1.20, length(f.p - uGlow[i].xy) / uGlow[i].z); }
    else if (uStorm > 0.5 && (m == 1 || m == 2)) { /* a storm: line upon line of it, closer toward the top, and the cloud that rains the darkest */
      float up = 1.0 - clamp(f.p.y / max(uHorizon, 1.0), 0.0, 1.0); len = (m == 2 ? 17.0 : 30.0) * (0.6 + 0.8 * r0.z); wid = m == 2 ? 3.3 : 2.7; ink = mix(MID, DARK, 0.9 * up + 0.6 * dark - 0.4); D = m == 2 ? 0.08 + 1.1 * smoothstep(0.30, 0.95, dark) : 0.18 + 0.42 * up - 0.24 * f.air + 0.26 * lane;
      for (int i = 0; i < uGlows; i++) D *= smoothstep(0.75, 1.35, length(f.p - uGlow[i].xy) / uGlow[i].z);
    }
    else if (m == 1 || m == 2) { /* by day a few thin scrolls of cloud, at night the whole river of air in lines */
      float light = f.air, roll = comb(f.p, 40.0, 26.0, 9u); if (uNight > 0.5) { len = 25.0 * (0.6 + 0.8 * r0.z); wid = 2.9; ink = mix(MID, DARK, 0.6); D = 0.62 - 0.40 * light + 0.25 * lane; }
      else if (rnd4(uint(abs(uSeed)) + 77u).x < 0.4) { /* La Crau: a sky of nothing but dots, larger and closer toward the top */
        float up = 1.0 - clamp(f.p.y / max(uHorizon, 1.0), 0.0, 1.0); len = mix(2.4, 3.6, up) * (0.8 + 0.5 * r0.z); wid = mix(1.9, 2.5, up); ink = mix(MID, DARK, r1.z); s.turn = 1.2 + r1.x; s.dry = 0.06; D = m == 2 ? 0.05 : 0.17 + 0.05 * up; s.p = f.cell + (r0.xy - 0.5) * 0.75 * BOARD / vec2(uGrid); }
      else { len = 44.0 * (0.6 + 0.8 * r0.z); wid = 2.0; ink = mix(THIN, MID, 0.25 * r1.z); D = m == 2 ? 0.22 : 0.62 * smoothstep(0.30, 0.95, light * 0.55 + roll * 0.55) * smoothstep(-0.2, 0.5, lane) * smoothstep(16.0, 52.0, f.p.y); s.dry = 0.18 + 0.3 * r1.y; }
      for (int i = 0; i < uGlows; i++) D *= smoothstep(0.75, 1.35, length(f.p - uGlow[i].xy) / uGlow[i].z);
    } else if (m == 3) D = 0.0;
    else { len = 22.0 * (0.6 + 0.7 * r0.z); wid = 3.2; ink = mix(MID, DARK, 0.5); D *= 0.8 + 0.3 * lane; }
  } else if (uPass == 1) { /* first the broad side of the nib with watered ink: the masses, in a few blunt hatches */
    len = (m == 7 ? 19.0 : 30.0) * (0.55 + 0.8 * r0.z) * mix(0.55, 1.15, near); wid = mix(4.4, 8.0, m == 7 ? 0.5 : near) * (0.7 + 0.6 * r0.w); ink = mix(MID, THIN, r1.z) + (roof ? 0.0 : 0.05); D = 1.05 * smoothstep(0.16, 0.72, D + 0.30 * (patchy - 0.5) + 0.12 * lane); s.dry = 0.10 + 0.25 * r1.y;
  } else { if (m == 3) { s.dry = 1.0; return; } len = 11.0; wid = 2.4; ink = DARK; D = 0.55 * smoothstep(0.30, 0.8, D); }
  len *= fine; wid *= mix(1.0, fine, 0.5);
  if (r0.w * (len * wid * 0.62) > clamp(D, 0.0, 1.0) * cover * cell) { s.dry = 1.0; return; }
  s.len = len * uZoom; s.wid = wid * uZoom * (0.70 + 0.65 * r0.x); /* what is dark takes more strokes, not blacker ones: 0 to 9 % black in his roofs, trees and bushes */
  bool mass = (m == 7 || m == 10 || m >= 12) && !feature && uPass < 2; s.lab = INKED + vec3((r1.z - 0.5) * 0.05 + (mass ? 0.045 : 0.0), 0.0, 0.0); s.lab2 = s.lab - vec3(0.05, 0.0, 0.008); s.wet = r0.y < (mass ? 0.015 : 0.07) ? 0.05 : clamp(ink + (mass ? 0.12 + 0.14 * smoothstep(0.50, 0.84, D) : 0.0) + (r1.z - 0.5) * 0.30, 0.0, 0.88); /* now and then a stroke straight from the bottle */
  if (m == 6 || m == 7) s.turn += (m == 6 ? 0.09 : 0.06) * sin(uTime * 0.9 - f.p.x * 0.011 + f.p.y * 0.006 + r1.w * 0.8);
}`

export const REED_FINISH = /* glsl */ `
void main(){
  vec3 c = toLinear(texture(uPaint, uv).rgb);
  /* laid paper: soft chain lines, felt, a little age in the corners */
  float felt = fbm(p * 0.16, 3) - 0.5, laid = sin(p.y * 2.4 + 2.0 * vnoise(p * 0.03, 3u)) * fine(2.6), age = fbm(p * 0.006 + 9.0, 3) - 0.5, edge = smoothstep(0.55, 1.05, length((uv - 0.5) * vec2(1.05, 1.0)) * 1.42);
  c *= 1.0 + 0.045 * felt + 0.018 * laid + 0.07 * age; c *= mix(vec3(1.0), vec3(0.955, 0.925, 0.86), edge * 0.7);
  o = vec4(toSRGB(c), 1.0);
}`
