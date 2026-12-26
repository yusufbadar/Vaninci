/** How the brush is moved: one short plan per coat. See STROKE_VS in render.ts for the vocabulary. */
import type { StrokePlan } from './render.ts'

/** Near an edge a brush turns and follows it. Inside a shape its run drifts slowly, as an arm does. */
const FOLLOW = /* glsl */ `
/* what lies beneath may tint a stroke, but only so far, or a pale wall fills with grey dashes */
vec3 breathe(vec3 c, vec3 u, float k){ vec3 d = u - c; float l = length(d); return c + d * k * min(1.0, 0.16 / max(l, 1e-3)); }
void follow(inout Stroke s, Shape f, vec2 m, float reach){
  uint k = uint(f.seed * 4096.0); s.dir = turn(s.dir, 0.55 * (vnoise(s.p * 0.0065, k + 41u) - 0.5));
  float near = 1.0 - smoothstep(reach * 0.35, reach, m.y); if (near <= 0.0) return;
  float e = 4.0; vec2 g = vec2(mapAt(s.p + vec2(e, 0.0)).y - mapAt(s.p - vec2(e, 0.0)).y, mapAt(s.p + vec2(0.0, e)).y - mapAt(s.p - vec2(0.0, e)).y); if (dot(g, g) < 0.5) return;
  vec2 t = normalize(vec2(-g.y, g.x)); if (dot(t, s.dir) < 0.0) t = -t; s.dir = normalize(mix(s.dir, t, near));
}`

/** The body of the paint: matte, quiet, along the shape. You feel these strokes more than you see them. */
export const CUBIST_BODY: StrokePlan = { label: 'body', glsl: /* glsl */ `${FOLLOW}
void plan_(inout Stroke s, Shape f, vec2 m, vec4 r0, vec4 r1){
  follow(s, f, m, 10.0); s.dir = turn(s.dir, (r0.z - 0.5) * (0.12 + 0.30 * f.rough));
  s.len *= mix(0.7, 1.35, r1.x); s.wid *= mix(0.7, 1.3, r1.y); s.layer = pick(vec2(0.0, 4.0), r0.w);
  float k = 0.5 + 0.6 * f.rough, l = 0.55 + 0.6 * s.a.x; s.a.x += ((r1.z - 0.5) * 0.036 + 0.022 * cloud(s.p, f.seed)) * k * l; s.a.yz *= mix(0.94, 1.06, r1.x); s.a = breathe(s.a, f.under, 0.22 * f.rough * r1.y); s.b = s.a; s.b.x += 0.016 * k;
  s.dry = 0.12 + 0.20 * r1.x; s.stop = 1.6 * r0.x; s.height = mix(0.35, 0.65, f.thick); s.gloss = 0.20;
  /* enamel levels out until hardly a stroke is left; in sand the hairs leave little */
  s.alpha = mix(0.30, 0.65, r0.y) * (f.skin == 1 ? 0.25 : f.skin == 3 ? 0.6 : 1.0);
}` }

/** Scrubbed on with a nearly empty brush: broad veils in drifts, lighter or darker, or of the colour underneath. */
export const CUBIST_SCUMBLE: StrokePlan = { label: 'scumble', glsl: /* glsl */ `${FOLLOW}
void plan_(inout Stroke s, Shape f, vec2 m, vec4 r0, vec4 r1){
  float where_ = cloud(s.p + 300.0, f.seed) + 0.5; if (f.skin == 1 || r1.z > (0.15 + 0.8 * f.rough) * smoothstep(0.42, 0.72, abs(where_ - 0.5) + 0.42)) { s.alpha = 0.0; return; }
  follow(s, f, m, 14.0); s.dir = turn(s.dir, (r0.z - 0.5) * 0.5 * f.rough); s.len *= mix(0.7, 1.4, r1.x); s.wid *= mix(0.7, 1.4, r1.y); s.layer = pick(vec2(4.0, 2.0), r0.w);
  float up = where_ > 0.5 ? 1.0 : -1.0; s.a.x = clamp(s.a.x + up * mix(0.006, 0.018, r1.y) * (0.45 + 0.6 * f.rough) * (0.55 + 0.65 * s.a.x), 0.06, 0.95); s.a.yz *= mix(0.82, 1.06, r0.x); if (r0.y < 0.12) s.a = breathe(s.a, f.under, 0.16); s.b = s.a; s.b.x += 0.010;
  s.dry = mix(0.26, 0.46, r0.z); s.stop = 1.6; s.height = 0.40; s.gloss = 0.14; s.alpha = mix(0.30, 0.60, r1.w);
}` }

/**
 * Analytic: short touches, eight to fourteen units long and three or four wide, laid side by side like the strokes of a
 * mason's trowel. All of a facet run one way, and the next facet runs another. Neighbouring touches differ in lightness, a
 * whole facet hardly in colour, and where it does it leans to ochre or to a neutral grey, never to blue. (Within a facet of 1910
 * lightness varies by .012 to .020 between one unit and sixteen: loaded touches side by side, not the even grain of a board.)
 */
const EARTHS = /* glsl */ `
vec3 earths(vec3 c, vec2 p, float seed){
  uint k = uint(seed * 4096.0); float a = vnoise(p * 0.021, k + 51u) - 0.5, b = vnoise(p * vec2(0.030, 0.055), k + 52u) - 0.5, mid = smoothstep(0.30, 0.55, c.x) * (1.0 - smoothstep(0.86, 0.94, c.x));
  c.x += (0.060 * a + 0.045 * b) * (0.4 + 0.8 * c.x); c.yz += mid * (max(a, 0.0) * vec2(0.016, 0.048) + max(-a, 0.0) * vec2(-0.002, -0.008)); return c;
}`
export const BRICKS: StrokePlan = { label: 'bricks', glsl: /* glsl */ `${EARTHS}
void plan_(inout Stroke s, Shape f, vec2 m, vec4 r0, vec4 r1){
  float L = s.a.x, pale = smoothstep(0.42, 0.72, L);
  s.dir = turn(s.dir, (r0.z - 0.5) * 0.42 + 0.80 * (vnoise(s.p * 0.012, uint(f.seed * 4096.0) + 61u) - 0.5)); s.len *= mix(0.85, 1.7, r1.x); s.wid *= mix(0.85, 1.7, r1.w * r1.w); s.layer = r1.x < 0.45 ? pick(vec2(9.0, 2.0), r0.w) : pick(vec2(6.0, 3.0), r0.w);
  s.a = earths(s.a, s.p, f.seed); /* a loaded brush does a handful of touches before it goes back to the palette: they come in patches, longer along the run */
  vec2 q = vec2(dot(s.p, s.dir), dot(s.p, vec2(-s.dir.y, s.dir.x))); uint n = uint(f.seed * 4096.0); s.a.x += ((r1.z - 0.5) * 0.045 + (vnoise(q * vec2(0.016, 0.026), n + 67u) - 0.5) * 0.25 + (vnoise(q * vec2(0.030, 0.058), n + 65u) - 0.5) * 0.24 + (vnoise(q * vec2(0.070, 0.15), n + 66u) - 0.5) * 0.06) * (0.36 + 0.55 * L); s.a.yz += (0.8 * (vnoise(s.p * 0.022, 64u) - 0.5) + 0.10 * (r0.y - 0.5)) * vec2(0.008, 0.032) * smoothstep(0.18, 0.5, L); s.b = s.a; s.b.x += 0.014;
  /* one in three runs on past the edge: that is what makes the edges ragged like the ends of a comb */
  s.stop = r0.x < 0.34 && s.len < 60.0 ? -1.0 : 0.0; s.dry = mix(0.02, 0.22, r1.x); s.height = mix(0.10, 0.26, pale) * mix(0.6, 1.0, r0.y); s.gloss = 0.22; s.alpha = mix(0.30, 0.60, r1.y);
}` }

/**
 * Passage: in 1910 a facet is seldom shut on all sides. Beside some borders, for a stretch, the paint of both sides is
 * rubbed into one another, half and half at the border and less and less a finger's breadth further in.
 */
export const PASSAGE: StrokePlan = { label: 'passage', glsl: /* glsl */ `${EARTHS}
void plan_(inout Stroke s, Shape f, vec2 m, vec4 r0, vec4 r1){
  s.alpha = 0.0; if (m.y > 13.0) return;
  vec2 g = vec2(mapAt(s.p + vec2(2.5, 0.0)).y - mapAt(s.p - vec2(2.5, 0.0)).y, mapAt(s.p + vec2(0.0, 2.5)).y - mapAt(s.p - vec2(0.0, 2.5)).y); if (dot(g, g) < 0.2) return;
  vec2 way = normalize(g), q = s.p - way * (m.y + 2.2); float o = mapAt(q).x; if (o < 0.5 || abs(o - m.x) < 0.5) return;
  /* (told by their own marks and not by their numbers, or a shape pushed in below would open and shut borders all over the picture) */
  Shape other = shapeOf(o, q); ivec2 pair = ivec2(4096.0 * vec2(min(other.seed, f.seed), max(other.seed, f.seed))); if (hash2(pair, 17u) > 0.68) return;
  float deep = mix(6.0, 13.0, hash2(pair, 23u)) * smoothstep(0.22, 0.46, vnoise(s.p * 0.024, 71u)); if (m.y > deep) return;
  s.a = earths(mix(f.lab, other.lab, clamp(0.5 * (1.0 - m.y / deep) + 0.22 * (r0.y - 0.5), 0.0, 0.6)), s.p, f.seed); s.b = s.a; s.b.x += 0.012;
  s.dir = turn(vec2(-way.y, way.x), (r0.z - 0.5) * 1.1); s.len *= mix(0.6, 1.3, r1.x); s.wid *= mix(0.7, 1.3, r1.w); s.layer = pick(vec2(9.0, 2.0), r0.w);
  s.dry = 0.05; s.stop = 0.0; s.height = 0.10; s.gloss = 0.22; s.alpha = mix(0.55, 0.95, r1.y);
}` }
