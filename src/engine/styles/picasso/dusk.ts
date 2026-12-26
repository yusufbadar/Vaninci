/**
 * Blue Period: how the paint goes on. Thin, dry oil scrubbed over a dark ground with a hog brush, in many directions
 * on walls and along the limb on figures; lights lean green, darks lean blue (docs/research/picasso.md, sections 2, 5, 7).
 * The brush itself is in hog.ts.
 */
export const DUSK_AMBIENT = /* glsl */ `
vec2 ambient(vec2 p, int mat){
  float n = vnoise(p * 0.006, 71u) - 0.5, m = vnoise(p * 0.019, 72u) - 0.5, a = 0.16 + 0.7 * n + 0.2 * m;
  if (mat == 1 || mat == 2) a = 0.06 + 0.35 * n + 0.1 * m;
  if (mat == 4) a = 0.02 + 0.16 * m;
  if (mat == 5 || mat == 6) a = -0.04 + 0.3 * n + 0.1 * m;
  if (mat == 7 || mat == 10) a = 1.45 + 0.9 * n;
  if (mat == 11 || mat == 12) a = 1.45 + 0.5 * n;
  return vec2(cos(a), sin(a));
}`

/** loaded hog hair, dry scrub, soft rub */
export const HOG = { loaded: [0, 3], dry: [3, 3], soft: [6, 2] } as const
export const HOG_LAYERS = 8
export const HOG_GLSL = /* glsl */ `
vec4 brush(vec2 uv, int layer){
  uint s = uint(layer) * 71u + 5u; float u = uv.x, v = uv.y * 2.0 - 1.0; int k = layer < 3 ? 0 : layer < 6 ? 1 : 2;
  float q = (v - 0.12 * (n1(u * 1.3 + 3.0, s) - 0.5)) / (0.88 - 0.12 * n1(u * 2.5, s + 2u));
  float h1 = vnoise(vec2(u * 1.1, q * 5.0 + 20.0), s + 3u), h2 = vnoise(vec2(u * 1.9, q * 15.0 + 50.0), s + 4u), h3 = vnoise(vec2(u * 3.2, q * 33.0 + 90.0), s + 5u), hair = 0.28 * h1 + 0.36 * h2 + 0.36 * h3;
  float side = 1.0 - smoothstep(0.66, 1.0, abs(q) + 0.34 * (h2 - 0.5)), start = smoothstep(0.0, 0.03 + 0.10 * h2, u), stop = 1.0 - smoothstep(0.66 - 0.30 * h1, 0.99 - 0.10 * h2, u), load = side * start * stop;
  if (k == 0) load *= clamp(0.74 + 1.5 * (hair - 0.5), 0.0, 1.0);
  if (k == 1) { float skip = 0.5 * vnoise(vec2(u * 26.0, q * 8.0), s + 8u) + 0.5 * vnoise(vec2(u * 70.0, q * 26.0), s + 9u); load *= smoothstep(0.44, 0.64, hair * 0.62 + skip * 0.38 + 0.10 * (0.5 - u)); }
  if (k == 2) { vec2 e = vec2(u * 2.0 - 1.0, v); load = exp(-3.0 * dot(e * e, e * e)) * smoothstep(1.0, 0.7, max(abs(e.x), abs(e.y))) * (0.8 + 0.4 * (hair - 0.5)); }
  return vec4(clamp(load, 0.0, 1.0), clamp(0.30 + 1.2 * (0.5 * h2 + 0.5 * h3 - 0.5), 0.0, 1.0) * smoothstep(0.05, 0.4, load), clamp(0.5 + 1.6 * (0.6 * h1 + 0.4 * h2 - 0.5), 0.0, 1.0), 1.0);
}`

/** backdrop, sky, water, ground, field and whatever shadow falls on them: one wide brush goes over all of them. A cloud (2) is a thing with an outline, but a soft one. */
export const AIRY = /* glsl */ `
bool airy(int m){ return m == 0 || m == 1 || m == 4 || m == 5 || m == 6 || m == 15; }`

/** How a volume is lit: in scope for the lay-in and for every stroke. */
export const DUSK_FORM = /* glsl */ `${AIRY}
/* how far one patch of flesh runs into the next: the larger the face, the softer (mip level) */
float melt(int mat, float detail){ return mat == 11 ? mix(2.7, 0.3, smoothstep(0.30, 0.95, detail)) : 0.0; }
/* how far inside a volume; a flat patch has no rim to darken */
float inner(vec4 form){ return form.w < 0.01 ? 1.0 : form.z; }
/* light on the volume against a flat surface: 0 flat, + toward the light, - in shade */
float lit(vec3 n){ return dot(n, uKey) - uKey.z; }
/* ivory in the light, teal and then Prussian blue away from it, and a dark breath of blue along every edge */
vec3 shaped(vec3 c, float l, float h, int mat){
  if (mat == 2) { c.x += 0.05 * smoothstep(0.0, 0.4, l) - 0.06 * smoothstep(0.0, 0.5, -l); return c; }
  bool flesh = mat == 11; float up = smoothstep(0.02, 0.34, l), dn = smoothstep(0.02, 0.62, -l), rim = (1.0 - smoothstep(0.0, flesh ? 0.13 : 0.16, h)) * (flesh ? 0.35 + 0.65 * smoothstep(0.25, -0.35, l) : 0.10 + 0.90 * smoothstep(0.22, -0.30, l)), k = flesh ? 1.0 : 0.72;
  c.x += k * (0.115 * up * (0.4 + c.x) - 0.25 * dn * (0.35 + c.x)) - 0.14 * rim * (0.3 + c.x); c.yz += k * (up * vec2(-0.002, 0.024) + dn * vec2(-0.016, -0.022)) + rim * vec2(-0.010, -0.014) * step(0.3, c.x); return c;
}`

/** coats 1 and 6 walls and air, 4 scuffs on them, 2 body, 3 small modelling, 5 lights and hatched shade */
export const DUSK_STROKES = /* glsl */ `
const vec2 LOADED = vec2(0.0, 3.0), DRY = vec2(3.0, 3.0), SOFT = vec2(6.0, 2.0);
void style(inout Stroke s, Field f, vec4 r0, vec4 r1){
  bool air = airy(f.mat), flesh = f.mat == 11, cloud = f.mat == 2, hard = f.mat == 8 || f.mat == 9 || f.mat == 13; if (air != (uPass == 1 || uPass == 6 || uPass == 4)) { s.alpha = 0.0; return; }
  float l = lit(f.n), cl = vnoise(f.p * 0.006, 31u) - 0.5 + 0.5 * (vnoise(f.p * 0.021, 32u) - 0.5), size = mix(1.0, 0.42, clamp(f.detail * 1.15, 0.0, 1.0)); vec3 c = air ? f.lab : shaped(f.lab, l, f.h, f.mat);
  if (uPass == 1 || uPass == 6) {
    /* the wall: a dark ground, then paler, greener and now and then violet blues rubbed over it until no two hands' breadths are alike. No long hairs:
       short scrubbing in every direction on a wall, level on sea and sky, and the last thin coat finds only the tops of the threads */
    bool thin = uPass == 6, wall = f.mat == 0; vec2 q = f.p + 60.0 * vec2(vnoise(f.p * 0.008, 33u) - 0.5, vnoise(f.p * 0.008, 34u) - 0.5); float patch_ = vnoise(q * vec2(0.013, 0.020), 35u) - 0.5, turn_ = vnoise(q * 0.0085, 36u) - 0.5, hue = vnoise(q * 0.012, 37u) - 0.5, drift = 0.9 * patch_ + 0.5 * cl;
    s.lab.x += 0.115 * drift + (thin ? 0.022 : 0.010) * (r1.z - 0.5) * 2.0; s.lab.yz += vec2(-0.010, 0.016) * drift + hue * vec2(0.036, -0.010) * (wall ? 1.0 : 0.5) + (r1.xy - 0.5) * 0.009; s.lab2 = s.lab + vec3(0.009, -0.002, 0.003) * (r0.x > 0.5 ? 1.0 : -1.0);
    float near = 1.0 - 0.75 * smoothstep(0.10, 0.60, f.detail); s.len *= mix(0.6, 1.4, r1.x) * near; s.wid *= mix(0.7, 1.35, r1.y) * near; s.turn = (f.mat == 4 ? 0.10 : wall ? 2.4 : 0.6) * turn_ + (r0.z - 0.5) * (wall ? 1.1 : 0.16); s.follow = 0.0; if (!wall) s.len *= 1.5 - 1.15 * smoothstep(0.35, 0.8, abs(f.dir.y)); /* (upright air is only the blurred edge of somebody who stands in it) */
    s.brush = r0.w < (thin ? 0.5 : 0.7) ? pick(SOFT, r1.x) : thin ? pick(DRY, r1.x) : pick(LOADED, r1.x); s.dry = thin ? 0.78 : 0.12; s.alpha = thin ? mix(0.30, 0.75, r0.y) * smoothstep(-0.25, 0.25, patch_ + 0.4 * (r1.w - 0.5)) : mix(0.30, 0.65, r0.y); s.height = thin ? 0.12 : 0.05;
  } else if (uPass == 4) {
    /* scuffs: dashes of deeper blue, and the warm brown ground rubbed bare */
    float w = vnoise(f.p * 0.012, 41u); if (f.mat == 4 || f.mat == 15 || r1.z > smoothstep(0.42, 0.75, w) * 0.42) { s.alpha = 0.0; return; }
    bool warm = r1.w < 0.34; s.lab = warm ? mix(f.lab, vec3(0.50, 0.030, 0.022), 0.55) : f.lab - vec3(0.10, 0.006, 0.022) * mix(0.5, 1.2, r0.y); s.lab2 = s.lab;
    s.len *= mix(0.5, 1.5, r1.x * r1.x); s.wid *= warm ? 1.4 : mix(0.5, 1.0, r1.y); s.turn = (r0.z - 0.5) * 2.2; s.brush = pick(DRY, r0.w); s.dry = 0.55; s.alpha = warm ? 0.32 : 0.50; s.height = 0.06;
  } else if (uPass == 2 || uPass == 3) {
    /* broad paint, one patch blended into the next, then small strokes only where there is something small to say. Flesh is rubbed: short soft
       touches, or the light would be dragged into the shade. A jug is stroked from rim to foot in a few long ones that nearly vanish. */
    bool small_ = uPass == 3; if (small_ && r1.w > smoothstep(0.30, 0.80, f.detail) * (hard ? 0.35 : 1.0) + (flesh ? 0.35 : 0.08)) { s.alpha = 0.0; return; }
    float loud = (flesh ? 0.75 : hard ? 0.5 : 1.0) * (0.35 + c.x); s.lab = c; s.lab.x += (0.022 * (r1.z - 0.5) + 0.075 * cl) * loud; s.lab.yz += ((r1.xy - 0.5) * 0.010 + vec2(-0.012, 0.022) * cl) * loud; s.lab2 = s.lab + vec3(0.011, -0.002, 0.003) * loud * (r1.z > 0.5 ? 1.0 : -1.0);
    s.len *= mix(0.6, 1.5, r1.x * r1.x) * size; s.wid *= mix(0.7, 1.4, r1.y) * size; s.turn = (r0.z - 0.5) * (flesh ? 0.7 : hard ? 0.16 : 0.45);
    if (cloud) { s.len *= 1.15; s.wid *= 1.1; s.turn *= 0.4; } else if (flesh) { s.len *= 0.55; s.wid *= 1.0; } else if (hard) { s.len *= 1.5; s.wid *= 1.15; s.follow = 0.7; if (abs(f.dir.x) > 0.85) s.turn += 1.47; }
    s.wid = min(s.wid, 4.0 + 90.0 * f.h); s.brush = r0.w < (flesh ? 0.72 : hard ? 0.62 : cloud ? 0.55 : 0.0) ? pick(SOFT, r1.w) : flesh || hard || r0.w < 0.72 ? pick(LOADED, r1.w) : pick(DRY, r1.w); s.dry = flesh ? 0.0 : r0.w < 0.72 ? 0.10 : 0.45;
    s.alpha = flesh ? (small_ ? 0.55 : 0.72) : hard ? mix(0.35, 0.75, r0.y) : mix(0.50, 0.92, r0.y) * (small_ ? 0.75 : 1.0); s.height = (flesh ? 0.08 : 0.13) + 0.16 * smoothstep(0.08, 0.34, l);
  } else {
    /* last of all: body colour set down where the form meets the lamp and left there; dry hatching where it turns away */
    float up = smoothstep(0.05, 0.32, l), dn = smoothstep(-0.04, -0.16, l) * smoothstep(-0.55, -0.25, l); if (r1.z > max(up * (flesh ? 0.42 : hard ? 0.10 : 0.16), dn * (flesh ? 0.40 : cloud ? 0.0 : 0.10))) { s.alpha = 0.0; return; }
    s.len *= mix(0.6, 1.4, r1.x) * size * (flesh ? 1.0 : 1.9); s.wid *= mix(0.5, 1.1, r0.y) * size; s.turn = (r0.z - 0.5) * 0.30; if (hard && abs(f.dir.x) > 0.85) s.turn += 1.47;
    if (up >= dn) { s.lab = c + vec3(0.018 + 0.030 * r1.y, -0.002, 0.009); s.lab2 = s.lab - vec3(0.032, 0.0, 0.002); s.wid *= flesh ? 2.3 : 1.7; s.brush = pick(LOADED, r0.w); s.dry = 0.25; s.alpha = 0.7; s.height = 0.95; }
    else { s.lab = s.lab2 = c + vec3(-0.055, -0.012, -0.010) * mix(0.4, 1.1, r1.y); if (flesh) s.turn += 0.9; s.brush = pick(DRY, r0.w); s.dry = 0.4; s.alpha = 0.36; s.height = 0.05; }
  }
}`

/** The light rakes over two kinds of slope, the hairs of a stroke and the body of it; where paint is thin the canvas shows, with the dry hairs on it and the ridges of whatever was painted there before. */
export const DUSK_FINISH = /* glsl */ `
uniform sampler2D uLinen;
void main(){
  vec3 c = texture(uPaint, uv).rgb; vec4 r = texture(uRelief, uv), t = texture(uLinen, uv); float far = 3.2 / uUnit; vec2 e = uPx * far;
  float a0 = texture(uRelief, uv + vec2(e.x, 0.0)).r, a1 = texture(uRelief, uv - vec2(e.x, 0.0)).r, b0 = texture(uRelief, uv + vec2(0.0, e.y)).r, b1 = texture(uRelief, uv - vec2(0.0, e.y)).r;
  vec2 g = relief(uv, 1.0) / uUnit + 1.3 * vec2(a0 - a1, b0 - b1) / (2.0 * far * uUnit); float thin = 1.0 - 0.8 * smoothstep(0.18, 0.70, r.r); g += thin * (t.rg - 0.5) * 1.5;
  c *= 1.0 - clamp(0.5 * (0.25 * (a0 + a1 + b0 + b1) - r.r), -0.04, 0.16); c *= 1.0 + 0.44 * thin * (t.b - 0.5) * vec3(1.15, 1.0, 0.82);
  vec2 l = rake(g * mix(1.0, 1.7, smoothstep(0.30, 0.90, r.r)), 0.46, 22.0); c = toLinear(c); c *= mix(1.0, l.x, 0.85) * (1.0 + 0.16 * thin * (t.a - 0.5)); c += 0.030 * l.y * r.g; o = vec4(toSRGB(c), 1.0);
}`
