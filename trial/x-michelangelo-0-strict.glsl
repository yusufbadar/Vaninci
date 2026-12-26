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

in vec2 uv; in vec2 p; uniform vec4 uAt, uTurn, uMood, uWho; uniform vec3 uLine; uniform sampler2D uScalp, uHalf; uniform float uSide; uniform int uStage; out vec4 o;
float egg(vec3 p, vec3 r){ float a = length(p / r), b = length(p / (r * r)); return a * (a - 1.0) / max(b, 1e-4); }
float roll(vec3 p, vec3 a, vec3 b, float r1, float r2){ vec3 d = b - a, q = p - a; float h = clamp(dot(q, d) / dot(d, d), 0.0, 1.0); return length(q - d * h) - mix(r1, r2, h); }
float smin(float a, float b, float k){ float h = max(k - abs(a - b), 0.0) / k; return min(a, b) - h * h * k * 0.25; }
float smax(float a, float b, float k){ return -smin(-a, -b, k); }
/* how far from a box round a feature: so near may a ray come before the feature itself is worked out */
float crate(vec3 q, vec3 lo, vec3 hi){ return length(max(max(lo - q, q - hi), 0.0)); }
float flesh(vec3 v){
  float soft = uWho.y, sm = uMood.x; vec3 q = vec3(sqrt(v.x * v.x + 0.002), v.yz); q.x /= 1.0 - (0.13 + 0.07 * soft) * smoothstep(0.5, 3.3, q.y);
  /* a smile pulls the corners of the mouth out and up and pushes the cheeks up with them */
  vec2 m0 = (q.xy - vec2(0.64, 1.94)) / vec2(0.34, 0.50), m1 = (q.xy - vec2(0.0, 2.1)) / vec2(0.42, 0.55), m2 = (q.xy - vec2(1.25, 0.95)) / vec2(0.60, 0.60); float near = exp(-dot(m0, m0)); q.y += 0.17 * sm * near - 0.05 * sm * exp(-dot(m1, m1)) + 0.13 * max(sm, 0.0) * exp(-dot(m2, m2)); q.x -= 0.04 * max(sm, 0.0) * near;
  q.y += 0.16 * uMood.w * exp(-dot((q.xy - vec2(1.0, -0.65)) / vec2(0.8, 0.4), (q.xy - vec2(1.0, -0.65)) / vec2(0.8, 0.4)));
  float d=egg(q-vec3(0.0,-0.95,-0.35),vec3(2.2,2.4,2.78));
  d=smin(d,egg(q-vec3(0.0,0.72,0.42),vec3(1.84,2.7,1.86)),0.35);
  d=smin(d,roll(q,vec3(0.0,2.82,1.8),vec3(1.34,1.86,0.12),0.44,0.4),0.5);
  d=smin(d,egg(q-vec3(0.0,2.8,2.08),vec3(0.54,0.45,0.48)),0.34);
  d=smin(d,egg(q-vec3(1.24,0.8,1.34),vec3(0.6,0.44,0.5)),0.6);
  d=smin(d,egg(q-vec3(0.0,1.92,1.78),vec3(0.84,0.72,0.8)),0.45);
  d=smin(d,roll(q,vec3(0.26,-0.5,2.16),vec3(1.02,-0.7,1.98),0.17,0.2),0.34);
  d=smin(d,roll(q,vec3(1.02,-0.7,1.98),vec3(1.7,-0.3,1.28),0.2,0.15),0.34);
  d=smax(d,-egg(q-vec3(0.99,0.02,2.62),vec3(0.68,0.37,0.74)),0.3);
  d=smax(d,-egg(q-vec3(0.3,0.3,2.46),vec3(0.2,0.42,0.34)),0.26);
  float far = crate(q, vec3(0.0, -0.80, 1.90), vec3(0.50, 1.68, 3.03));
  if (far > 0.36) d = min(d, far); else {
  float n=roll(q,vec3(0.0,-0.62,2.12),vec3(0.0,1.0,2.8),0.15,0.2);
  n=smin(n,roll(q,vec3(0.0,0.35,2.16),vec3(0.2,1.2,2.34),0.2,0.23),0.26);
  n=smin(n,egg(q-vec3(0.0,1.1,2.79),vec3(0.235,0.215,0.235)),0.16);
  n=smin(n,egg(q-vec3(0.315,1.235,2.45),vec3(0.155,0.165,0.26)),0.1);
  n=smin(n,roll(q,vec3(0.0,1.36,2.7),vec3(0.0,1.52,2.42),0.09,0.12),0.12);
  d = smin(d, n + 0.03 * soft, 0.17);
  d = smax(d, -egg(q - vec3(0.165, 1.415, 2.62), vec3(0.082, 0.095, 0.17)), 0.05); }
  far = crate(q, vec3(0.0, 1.20, 2.00), vec3(1.02, 2.62 + 0.3 * uMood.y, 2.90));
  if (far > 0.45) d = min(d, far); else {
  /* the fold from the wing of the nose, the channel above the lip, the hollow under it */
  vec3 fa = q - vec3(0.52, 1.24, 2.52), fb = vec3(0.52, 0.74, -0.42); float fh = clamp(dot(fa, fb) / dot(fb, fb), 0.0, 1.0), fd = length(fa - fb * fh); d += (0.045 + 0.055 * max(sm, 0.0)) * exp(-fd * fd / 0.022) * (1.0 - smoothstep(0.35, 1.0, fh)); d = smax(d, -roll(q, vec3(0.0, 1.55, 2.70), vec3(0.0, 1.76, 2.74), 0.045, 0.06), 0.10); d = smax(d, -egg(q - vec3(0.0, 2.52, 2.70), vec3(0.34, 0.12, 0.20)), 0.22);
  /* lips: two lobes above, one full one below, and the line between */
  float up = egg(q - vec3(0.13, 1.870, 2.42), vec3(0.38, 0.150, 0.250)), gape = uMood.y; up = smin(up, egg(q - vec3(0.0, 1.90, 2.52), vec3(0.13, 0.10, 0.15)), 0.10); float low = egg(q - vec3(0.07, 2.170 + 0.22 * gape, 2.38), vec3(0.35, 0.180, 0.275));
  d = smin(d, up, 0.075); d = smin(d, low, 0.075); d = smax(d, -roll(q, vec3(0.0, 2.02 + 0.10 * gape, 2.70), vec3(0.56, 2.00 + 0.04 * gape, 2.34), 0.028 + 0.10 * gape, 0.030), 0.045); }
  /* eyeball and lids */
  vec3 r = q - vec3(0.98, 0.0, 1.585); far = length(r); if (far > 0.90) d = min(d, far - 0.63); else { float ball = far - 0.535, lid = length(r) - 0.600, a = 0.29, b = 0.30 - 0.06 * max(sm, 0.0);
  float shell = min(smax(lid, r.y * cos(a) + r.z * sin(a), 0.045), smax(lid + 0.026, -r.y * cos(b) + r.z * sin(b), 0.040)); d = smin(d, shell, 0.11);
  /* the iris is a ring, the pupil a small drilled hollow */
  float side = v.x < 0.0 ? -1.0 : 1.0; vec3 g = normalize(vec3(uMood.z * side, -0.03, 1.0)), w = normalize(r), gx = normalize(cross(vec3(0.0, 1.0, 0.0), g)); vec2 t = vec2(dot(w, gx) * side, dot(w, cross(g, gx))) * 0.535; float ring = length(t); ball += 0.012 * (1.0 - smoothstep(0.0, 0.034, abs(ring - 0.235))) + 0.085 * (1.0 - smoothstep(0.085, 0.145, ring)) * smoothstep(0.035, 0.075, length(t - vec2(-0.055, -0.060)));
  d = min(d, ball); }
  if (uTurn.w > 1.5) { /* the ear: a rim round a bowl */
    vec3 e = q - vec3(2.02, 0.42, -0.10); far = length(e); if (far > 1.12) return min(d, far - 0.84); e.xz = mat2(0.94, 0.34, -0.34, 0.94) * e.xz; float k = length(vec2(e.z / 0.36, (e.y + 0.05) / 0.62)), rim = length(vec2((k - 1.0) * 0.42, e.x)) - 0.085, bowl = egg(e + vec3(0.05, 0.0, 0.0), vec3(0.10, 0.60, 0.36)); float ear = smin(smax(bowl, -egg(e - vec3(0.10, 0.02, 0.06), vec3(0.14, 0.26, 0.17)), 0.06), rim, 0.08); ear = smin(ear, egg(e - vec3(-0.02, 0.60, 0.10), vec3(0.10, 0.17, 0.16)), 0.1); d = smin(d, ear, 0.07); }
  return d;
}
/* the locks in a direction, from their map */
float locks(vec3 n){
  vec2 e = n.xy / (abs(n.x) + abs(n.y) + abs(n.z)); if (n.z < 0.0) e = (1.0 - abs(e.yx)) * vec2(e.x < 0.0 ? -1.0 : 1.0, e.y < 0.0 ? -1.0 : 1.0);
  return textureLod(uScalp, clamp((e * 0.5 + 0.5) * uSide, 0.5, uSide - 0.5) / float(textureSize(uScalp, 0).x), 0.0).r;
}
/* parted in the middle and combed back in waves, a plait laid round it */
float combed(vec3 v, vec3 n){
  float x = abs(v.x), a = atan(v.z + 0.35, -(v.y + 0.95)) + 0.10 * x * x + 0.055 * sin(5.2 * x + 2.0 * v.z), w = a * 10.5 + 0.8 * sin(a * 3.0 + uWho.x), f = fract(w / 6.2832 * 2.6); float lock_ = mix(0.62 - 0.26 * cos(6.2832 * f), pow(4.0 * f * (1.0 - f), 0.55), uWho.z), fine = 0.5 + 0.5 * cos(w * 2.6 * 5.0); /* on a small head a groove would be narrower than the map can hold */
  return (0.34 * lock_ + 0.05 * uWho.z * fine + 0.22) * smoothstep(0.0, 0.16, x) ;
}
float plait(vec3 v){
  vec3 q = v - vec3(0.0, -1.50, -0.30); q.yz = mat2(0.93, -0.37, 0.37, 0.93) * q.yz; float f = atan(q.z, q.x), R = length(vec2(q.x / 1.0, q.z / 1.16)); vec2 c = vec2(R - 2.32, q.y * 0.92); float k = f * 13.0, s = 1e9;
  for (int i = 0; i < 3; i++) { float h = k + 2.0944 * float(i); vec2 m = vec2(0.10 * sin(2.0 * h), 0.155 * cos(h)); s = smin(s, length(c - m) - 0.165 - 0.012 * sin(18.0 * atan(c.y - m.y, c.x - m.x)), 0.03); } return s;
}
vec2 field(vec3 v){
  float st = uTurn.w; vec3 c = v - vec3(0.0, -0.95, -0.35), r = vec3(2.2,2.4,2.78); float off = st < 0.5 ? 0.02 : st < 1.5 ? 0.34 : 0.0, h = egg(c, r + off), part = dot(v, vec3(0.0, uLine.xy)) - uLine.z;
  if (h < 0.75 && part < 0.46) { vec3 n = normalize(c / r); if (st < 0.5) h -= 0.62 * locks(n) * (1.0 - smoothstep(-0.05, 0.46, part)); else if (st < 1.5) h -= 0.02; else h -= combed(v, n) * (1.0 - smoothstep(-0.12, 0.10, part)); }
  h = smax(h, part - (st < 0.5 ? 0.16 : 0.03), st < 0.5 ? 0.24 : 0.10); if (st > 1.5) h = min(h, plait(v)); float d = part < -1.2 ? egg(c, r) : flesh(v), hair = step(h, d); return vec2(st < 0.5 ? smin(d, h, 0.03) : min(d, h), hair);
}
/* where a ray enters and leaves an ellipsoid; one that passes close by is taken to touch it in its closest point */
vec2 hull(vec3 o, vec3 d, vec3 r, float near){
  vec3 a = o / r, b = d / r; float k = dot(b, b), m = -dot(a, b) / k; vec3 c = a + b * m; float s = dot(c, c), t = 1.0 + near / min(r.x, min(r.y, r.z)); if (s > t * t) return vec2(-1e9, 1e9);
  float w = sqrt(max(1.0 - s, 0.0) / k) + near; return vec2(m + w, m - w);
}
/* A portrait is looked at in half size first (stage 1: how deep, how dark, whether it hit), and then again (2), where only the skin itself has to be found.
   Small heads (0) are looked at once in the middle of a pixel (first), then from there at four places in it. */
vec4 look(vec2 at, bool first, vec4 before){
  vec2 q = (at - uAt.xy) / uAt.z; float cr = cos(uTurn.z), sr = sin(uTurn.z); q = vec2(cr * q.x + sr * q.y, cr * q.y - sr * q.x); q.x /= uAt.w; /* the sign of the last one mirrors */
  float cy = cos(uTurn.x), sy = sin(uTurn.x), cp = cos(uTurn.y), sp = sin(uTurn.y); q += vec2(2.1 * sy, 2.1 * cy * sp);
  /* from what we see to the head and back */
  #define INTO(w) vec3((w).x * cy - ((w).z * cp + (w).y * sp) * sy, (w).y * cp - (w).z * sp, ((w).z * cp + (w).y * sp) * cy + (w).x * sy)
  float best = 1e9, at_ = 0.0, crown = 0.0, dark = 0.0, z = 0.0, end = 0.0; bool hit = false, known = false;
  if (uStage == 2) {
    vec2 f = at * 0.5 - 0.5; ivec2 k = clamp(ivec2(floor(f)), ivec2(0), textureSize(uHalf, 0) - 2); f = clamp(f - vec2(k), 0.0, 1.0);
    vec4 a = texelFetch(uHalf, k, 0), b = texelFetch(uHalf, k + ivec2(1, 0), 0), c = texelFetch(uHalf, k + ivec2(0, 1), 0), d = texelFetch(uHalf, k + 1, 0), kinds = vec4(a.z, b.z, c.z, d.z), deep = vec4(a.x, b.x, c.x, d.x);
    if (dot(kinds, vec4(1.0)) < 0.5) return vec4(0.0);
    vec2 lo = min(deep.xy, deep.zw), hi = max(deep.xy, deep.zw); known = all(equal(kinds, vec4(1.0))) && max(hi.x, hi.y) - min(lo.x, lo.y) < 0.22;
    if (known) { hit = true; vec4 m = mix(mix(a, b, f.x), mix(c, d, f.x), f.y); at_ = m.x; dark = m.y; }
  } else if (before.z == 1.0) { known = hit = true; at_ = before.x; dark = before.y; }
  if (!known) {
    vec3 O = INTO(vec3(q, 0.0)), D = INTO(vec3(q, 1.0)) - O; vec2 a = hull(O - vec3(0.0, -0.95, -0.35), D, vec3(2.2,2.4,2.78) + 0.68, 0.40), b = hull(O - vec3(0.0, 0.72, 0.42), D, vec3(1.84, 2.70, 1.86) * 1.46, 0.40);
    if (a.x < -1e8 && b.x < -1e8) return vec4(0.0);
    z = min(max(a.x, b.x), 3.9); end = max(min(a.y, b.y), -1.8);
  }
  /* The solid is a long piece of text, and a graphics card compiles it as often as it is named. So one loop asks for it, whatever the question:
     0 along the ray until something is met, 1 closer to the skin, 2 which way that faces, 3 how much stands round about */
  int ask = known ? 1 : 0, i = 0; vec3 w = vec3(0.0), n = vec3(0.0); float e = max(0.55 / uAt.z, 0.010), amp = 1.0;
  for (int all_ = 0; all_ < 83; all_++) {
    vec3 s = vec3(i == 0 || i == 3 ? 1.0 : -1.0, i == 1 || i == 3 ? 1.0 : -1.0, i == 2 || i == 3 ? 1.0 : -1.0); float h = 0.05 * float((i + 1) * (i + 1)) + 0.03;
    vec3 k = ask == 0 ? vec3(q, z) : ask == 1 ? vec3(q, at_) : ask == 2 ? w + s * e : w + n * h; vec2 f = field(INTO(k)); i++;
    if (ask == 0) {
      if (f.x < best) { best = f.x; at_ = z; } if (f.x < 0.005) { hit = true; at_ = z; } else z -= max(f.x * (f.x < 0.60 ? 0.46 : 0.80), 0.010);
      if (hit || z < end || i == 72) { if (!hit && best > 0.36) return vec4(0.0); ask = 1; i = 0; }
    } else if (ask == 1) { if (hit) at_ -= 0.8 * f.x; crown = f.y; if (i == 2) { w = vec3(q, at_); ask = 2; i = 0; } }
    else if (ask == 2) { n += s * f.x; if (i == 4) { n = normalize(n); if (known) break; ask = 3; i = 0; } }
    else { dark += amp * max(h - f.x, 0.0) / h; amp *= 0.62; if (i == 5) break; }
  }
  if (first) return vec4(at_, dark, hit ? 1.0 : 2.0, 1.0);
  /* rays that just miss roll off the edge */
  float up = at_ - (hit ? 0.0 : 2.2 * best); vec2 slope = -n.xy / max(n.z, 0.13); slope.x *= sign(uAt.w); slope = vec2(cr * slope.x - sr * slope.y, sr * slope.x + cr * slope.y);
  return vec4(slope, max(up + 0.35, 0.02) * uAt.z * 0.0088, (clamp(1.0 - 0.62 * dark, 0.06, 1.0) + 2.0 * crown) * (hit || best < 0.02 ? 1.0 : -1.0));
}
void inner_(){
  vec4 sum = vec4(0.0), middle = vec4(0.0); float n = 0.0, open = 0.0, hit = 0.0, crown = 0.0;
  for (int i = 0; i < 5; i++) {
    vec4 k = look(p + (i == 0 ? vec2(0.0) : vec2(i == 1 || i == 4 ? 0.25 : -0.25, i < 3 ? 0.25 : -0.25)), i == 0 && uStage < 2, middle); if (uStage > 0) { if (k.w == 0.0) discard; o = k; return; } if (i == 0) { middle = k; continue; }
    if (k.w == 0.0) continue; float c = step(1.5, abs(k.w)); sum.xyz += k.xyz; crown += c; open += abs(k.w) - 2.0 * c; hit += step(0.0, k.w); n += 1.0; }
  if (n < 0.5) discard; o = vec4(sum.xyz / n, (open / n + 2.0 * step(0.5 * n, crown)) * (hit > 1.5 ? 1.0 : -1.0));
}
void main(){ inner_(); if (isnan(o.x)) o.x = 0.0; }
