/**
 * His brushes: flat hog bristle, stiff paint, no varnish between hairs. A footprint says how much paint
 * the brush still gives (r), how high it stands (g) and which of the two loaded colours shows (b).
 * Whether that paint reaches the bottom of the canvas is decided later, thread by thread (strokes.ts).
 */
export const Mark = {
  /** loaded touch: blunt start, ragged end */
  touch: [0, 4],
  /** starved brush dragged over dry paint */
  drag: [4, 3],
  /** fat start, pointed tail: leaves, petals, ripples */
  comma: [7, 3],
  /** square-ended bar, for reflections and boards */
  slab: [10, 2],
  /** broad thin scrub for lay-ins, sky and fog */
  scrub: [12, 3],
  /** sable: masts, twigs */
  line: [15, 1],
  /** a point of stiff paint */
  bead: [16, 1],
  /** ragged lens, laid in with the flat of the brush: lily pads, petals, poplar leaves */
  leaf: [17, 3],
  /** one round turn of a full wet brush: the sun in the fog, clean at its rim */
  disc: [20, 1],
} as const satisfies Record<string, readonly [number, number]>
export const MARKS = 21

export const FOOTPRINTS = /* glsl */ `
/* hairs: slow along the stroke, quick across it */
float hairs(float u, float w, float lanes, uint s){ return vnoise(vec2(u * 1.5 + 3.0, w * lanes), s) * 0.6 + vnoise(vec2(u * 3.4, w * lanes * 2.2 + 7.0), s + 9u) * 0.4; }
vec4 brush(vec2 uv, int k){
  uint s = uint(k) * 41u + 17u; float u = uv.x, w = uv.y, v = w * 2.0 - 1.0, load, high, streak;
  if (k == 16) { /* bead: pressed on and pulled off, leaving a crest */
    vec2 q = vec2(u * 2.0 - 1.0, v); float r = length(q) + 0.10 * (vnoise(q * 3.0 + 9.0, s) - 0.5); load = 1.0 - smoothstep(0.62, 0.86, r);
    return vec4(load, load * (0.45 + 0.55 * (1.0 - smoothstep(0.0, 0.7, length(q - vec2(0.25, -0.1))))), 0.3 + 0.5 * vnoise(q * 2.0, s), 1.0);
  }
  if (k == 20) {
    vec2 q = vec2(u * 2.0 - 1.0, v); float r = length(q) + 0.035 * (vnoise(q * 2.2 + 5.0, s) - 0.5), a = dot(q, q) > 0.0 ? atan(q.y, q.x) : 0.0; load = 1.0 - smoothstep(0.84, 0.92, r);
    /* one swirl from the rim to the middle, two and a half times round: the ridge it leaves is a spiral, not a target */
    float wind = fract(r * 2.6 - a / 6.28319 + 0.16 * (vnoise(q * 2.6 + 3.0, s + 2u) - 0.5)), ridge = smoothstep(0.55, 0.92, wind) * (1.0 - smoothstep(0.93, 1.0, wind)), hair = vnoise(vec2(wind * 7.0, a * 1.3 + 9.0), s + 4u);
    return vec4(load, load * (0.24 + (0.20 + 0.12 * hair) * ridge * smoothstep(0.05, 0.25, r) + 0.06 * hair), clamp(0.25 + 0.55 * wind + 0.35 * (hair - 0.5), 0.0, 1.0), 1.0);
  }
  if (k == 15) { /* sable line: swells and thins, runs dry at the end */
    float wide = 0.72 + 0.22 * (n1(u * 5.0, s) - 0.5) - 0.35 * pow(abs(u * 2.0 - 1.0), 6.0), h = hairs(u, w, 3.0, s);
    load = (1.0 - smoothstep(wide - 0.22, wide, abs(v + 0.16 * (n1(u * 3.0, s + 4u) - 0.5)))) * (1.05 - 0.45 * u * h);
    return vec4(clamp(load, 0.0, 1.0), load * (0.35 + 0.4 * h), h, 1.0);
  }
  bool leaf = k >= 17, broad = k >= 12 && !leaf, slab = k == 10 || k == 11, comma = k >= 7 && k <= 9, drag = k >= 4 && k <= 6;
  float lanes = broad ? 17.0 : leaf ? 9.0 : slab ? 11.0 : drag ? 8.0 : comma ? 6.0 : 7.0;
  float sway = (n1(u * 1.6, s) - 0.5) * (slab ? 0.07 : 0.18), h = hairs(u, w + sway * 0.5, lanes, s), h0 = hairs(0.0, w, lanes, s + 3u), h1 = hairs(0.6, w, lanes, s + 5u);
  float vv = abs(v + sway), wide = 0.90 - 0.16 * n1(u * 3.0 + 5.0, s + 1u), start = 0.03, end = 0.97;
  if (comma) { wide = 0.90 * pow(max(sin(PI * pow(max(u * 0.93 + 0.055, 0.0), 0.62)), 0.0), 0.75); vv = abs(v + 0.34 * (u - 0.45) * (float(k - 7) - 0.7)); start = 0.01 + 0.07 * v * v; end = 0.98 - 0.14 * (1.0 - h1); }
  else if (leaf) { wide = 0.98 * pow(max(sin(PI * clamp(u * 0.98 + 0.01, 0.0, 1.0)), 0.0), 0.42) * (0.72 + 0.50 * n1(u * 6.0 + step(0.0, v) * 31.0, s + 1u)); start = 0.0; end = 1.0; }
  else if (slab) { start += 0.045 * h0; end -= 0.09 * (1.0 - h1); wide = 0.93 - 0.08 * n1(u * 4.0, s + 1u); }
  else if (broad) { start += 0.20 * h0; end -= 0.30 * (1.0 - h1); wide = 0.95 - 0.20 * n1(u * 2.0, s + 1u); }
  else if (drag) { start += 0.14 * h0 + 0.05 * v * v; end -= 0.44 * (1.0 - h1); }
  else { start += 0.09 * v * v + 0.06 * h0; end -= 0.08 * v * v + 0.60 * (1.0 - h1) * (1.0 - h1); }
  /* sides and tips thin out over a distance, so that the canvas and not the footprint decides where they stop */
  float side = broad ? 0.42 : leaf ? 0.40 : comma ? 0.30 : slab ? 0.16 : 0.30, tip = broad ? 0.20 : leaf ? 0.05 : drag ? 0.18 : slab ? 0.05 : 0.16;
  float mask = smoothstep(start - 0.012, start + tip * 0.4, u) * (1.0 - smoothstep(end - tip, end, u)) * (1.0 - smoothstep(wide - side, wide, vv));
  /* the brush empties as it goes, and it skips */
  float skip = vnoise(vec2(u * 5.0 + 2.0, w * 3.2), s + 13u) * 0.6 + vnoise(vec2(u * 13.0 + 2.0, w * 4.4), s + 15u) * 0.4 - 0.5;
  float full = drag ? 0.74 - 0.36 * u : broad ? 0.80 - 0.20 * u : leaf ? 0.92 : comma ? 0.96 - 0.24 * u : slab ? 1.0 - 0.18 * u : 0.94 - 0.38 * u * u;
  load = clamp(mask * (full + (h - 0.5) * (drag ? 1.10 : broad ? 0.85 : 0.80) + skip * (drag ? 0.75 : 0.62)), 0.0, 1.0);
  /* a few bold ridges that start and stop, not a comb; the edge is not raised, his paint is dry when it leaves the brush */
  float fine = vnoise(vec2(u * 2.6 + 1.0, w * lanes * 2.4), s + 17u), here = smoothstep(0.35, 0.70, vnoise(vec2(u * 3.6, w * 3.0 + 4.0), s + 19u));
  float ridge = smoothstep(0.52, 0.88, h) * 0.85 * (0.35 + 0.65 * here) + smoothstep(0.58, 0.95, fine) * 0.45 * here, pile = (1.0 - smoothstep(start, start + 0.14, u)) * 0.20 + smoothstep(end - 0.30, end - 0.10, u) * (k < 4 ? 0.26 : 0.0);
  high = clamp(0.14 + 0.70 * ridge + (broad || leaf ? 0.0 : pile) + 0.30 * skip, 0.0, 1.0) * smoothstep(0.0, 0.7, load);
  streak = clamp(0.5 + (h - 0.5) * 1.7 + (vnoise(vec2(u * 1.1, w * 2.6), s + 21u) - 0.5) * 0.9 + skip * 0.5, 0.0, 1.0);
  return vec4(load, high, streak, 1.0);
}`
