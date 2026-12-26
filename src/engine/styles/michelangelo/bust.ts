/**
 * The head as a solid. Lumps of clay (ellipsoids and rolls) melt into one another, sockets and nostrils are cut out, the
 * lids are shells round the eyeball, curls are drilled spirals on the scalp. It is looked at once per change, straight
 * from the front, and leaves height, slope and the darkness of its hollows in a map that `body.ts` puts in place of the
 * inflated outline. The same table of lumps gives the outlines for the drawing, so that both always agree.
 *
 * Units are half the distance between the pupils (x right, y down, z toward us, middle of the skull near 0), measured
 * on living heads (one unit is 31 mm) and then given his taste: large eyes, a straight nose, a small full mouth, a strong chin.
 */
import type { Gfx, Target } from '../../gl.ts'
import { HEAD } from '../../glsl/common.ts'
import { type P, clamp, ramp } from './clay.ts'

type V = readonly [number, number, number]
interface Lump { a: V; /** half axes of an ellipsoid, or with `b` the two radii of a roll from a to b */ r: readonly number[]; b?: V; /** how softly it melts in */ k: number; cut?: boolean; /** counts for the outline */ sil?: boolean }

const SCALP = { a: [0, -0.95, -0.35] as V, r: [2.2, 2.40, 2.78] as V }
/** in the order he would have thrown the clay on; x is mirrored */
const FLESH: Lump[] = [
  { a: SCALP.a, r: SCALP.r, k: 0, sil: true },
  { a: [0, 0.72, 0.42], r: [1.84, 2.70, 1.86], k: 0.35, sil: true },
  { a: [0, 2.82, 1.80], b: [1.34, 1.86, 0.12], r: [0.44, 0.40], k: 0.50, sil: true }, // jaw
  { a: [0, 2.80, 2.08], r: [0.54, 0.45, 0.48], k: 0.34, sil: true }, // chin
  { a: [1.24, 0.80, 1.34], r: [0.60, 0.44, 0.50], k: 0.60, sil: true }, // cheekbone
  { a: [0, 1.92, 1.78], r: [0.84, 0.72, 0.80], k: 0.45, sil: true }, // the teeth behind the lips
  { a: [0.26, -0.50, 2.16], b: [1.02, -0.70, 1.98], r: [0.17, 0.20], k: 0.34, sil: true }, // brow
  { a: [1.02, -0.70, 1.98], b: [1.70, -0.30, 1.28], r: [0.20, 0.15], k: 0.34, sil: true },
  { a: [0.99, 0.02, 2.62], r: [0.68, 0.37, 0.74], k: 0.30, cut: true }, // socket
  { a: [0.30, 0.30, 2.46], r: [0.20, 0.42, 0.34], k: 0.26, cut: true }, // between eye and nose
]
const NOSE: Lump[] = [
  { a: [0, -0.62, 2.12], b: [0, 1.00, 2.80], r: [0.15, 0.20], k: 0 },
  { a: [0, 0.35, 2.16], b: [0.20, 1.20, 2.34], r: [0.20, 0.23], k: 0.26 },
  { a: [0, 1.10, 2.79], r: [0.235, 0.215, 0.235], k: 0.16 },
  { a: [0.315, 1.235, 2.45], r: [0.155, 0.165, 0.26], k: 0.10 },
  { a: [0, 1.36, 2.70], b: [0, 1.52, 2.42], r: [0.09, 0.12], k: 0.12 },
]
const num = (v: number) => (Number.isInteger(v) ? `${v}.0` : String(v)), vec = (v: readonly number[]) => `vec${v.length}(${v.map(num).join(',')})`
const code = (l: Lump) => (l.b ? `roll(q,${vec(l.a)},${vec(l.b)},${num(l.r[0]!)},${num(l.r[1]!)})` : `egg(q-${vec(l.a)},${vec(l.r)})`)
const melt = (list: Lump[], name: string) => list.map((l, i) => (i === 0 ? `float ${name}=${code(l)};` : l.cut ? `${name}=smax(${name},-${code(l)},${num(l.k)});` : `${name}=smin(${name},${code(l)},${num(l.k)});`)).join('\n  ')

/** the face narrows to the chin */
const taper = (y: number, soft: number) => 1 - (0.13 + 0.07 * soft) * ramp(0.5, 3.3, y)

export type Cover = 'curls' | 'cloth' | 'braids'
export interface Bust {
  /** midway between the eyes, on the board */
  o: P
  e: number
  yaw: number
  pitch: number
  roll: number
  wide: number
  cover: Cover
  smile: number
  open: number
  /** where the eyes look, -1..1 */
  gaze: number
  brow: number
  /** 0 a hero .. 1 a girl or a child */
  soft: number
  seed: number
  /** colours of the skin and of what covers the crown; whose head it is, by rank (stage.ts) */
  skin?: readonly number[]
  dye?: readonly number[]
  rank?: number
}
/** the plane that parts hair (or cloth) from face: ny y + nz z = d */
const LINE: Record<Cover, V> = { curls: [0.632, 0.775, 0.50], cloth: [0.80, 0.60, 0.30], braids: [0.70, 0.714, 0.42] }
/** how far hair and cloth stand off the skull */
const THICK: Record<Cover, number> = { curls: 0.30, cloth: 0.42, braids: 0.24 }

/** side of the map the locks are laid out on: finer than the largest head needs */
const SCALP_MAP = 640
/* Locks lie over one another like scales, the higher one hiding part of the lower; each sweeps away from the crown and curls in at its tip, where the drill went in. */
const LOCKS_FS = `${HEAD}
in vec2 uv; uniform vec4 uWho, uCurls[60], uTwist[60]; uniform int uCount; uniform float uSide; out vec4 o;
void main(){
  vec2 e = gl_FragCoord.xy / uSide * 2.0 - 1.0; vec3 n = vec3(e, 1.0 - abs(e.x) - abs(e.y)); if (n.z < 0.0) n.xy = (1.0 - abs(n.yx)) * vec2(n.x < 0.0 ? -1.0 : 1.0, n.y < 0.0 ? -1.0 : 1.0); n = normalize(n);
  float top = -1.0, next = -1.0; int best = 0; n = normalize(n + 0.030 * sin(n.yzx * 9.0 + uWho.x) + 0.018 * sin(n.zxy * 17.0 + 2.0 * uWho.x));
  for (int i = 0; i < uCount; i++) { vec4 k = uCurls[i], t = uTwist[i]; float u = dot(n, t.xyz), m = 1.0 - (2.0 - 2.0 * dot(n, k.xyz) + 1.1 * u * u) / (k.w * k.w), h = m > 0.0 ? sqrt(m) * 0.80 + 0.42 * abs(t.w) : -0.5 + 0.5 * m; if (h > top) { next = top; top = h; best = i; } else if (h > next) next = h; }
  vec4 k = uCurls[best], t = uTwist[best]; float way = t.w < 0.0 ? -1.0 : 1.0; vec2 q = vec2(dot(n, cross(k.xyz, t.xyz)), dot(n, t.xyz) * 1.45) / k.w, d = q - vec2(0.40, 0.20 * way); float r = length(d), turn = way * atan(d.y, d.x) / 6.2832 - 1.55 * sqrt(r + 0.02);
  float band = pow(max(0.5 + 0.5 * cos(6.2832 * turn), 0.0), 0.7), fine = 0.5 + 0.5 * cos(6.2832 * turn * 4.0), keen = uWho.z;
  o = vec4(max(top, -0.5) + 0.26 * keen * (band - 0.5) + 0.075 * keen * fine - mix(0.12, 0.42, keen) * (1.0 - smoothstep(0.02, 0.24, r)) - 0.08 * (1.0 - smoothstep(0.0, 0.20, top - next)) - 0.42, 0.0, 0.0, 1.0);
}`

const FS = `${HEAD}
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
  ${melt(FLESH, 'd')}
  float far = crate(q, vec3(0.0, -0.80, 1.90), vec3(0.50, 1.68, 3.03));
  if (far > 0.36) d = min(d, far); else {
  ${melt(NOSE, 'n')}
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
  float st = uTurn.w; vec3 c = v - vec3(0.0, -0.95, -0.35), r = ${vec(SCALP.r)}; float off = st < 0.5 ? 0.02 : st < 1.5 ? 0.34 : 0.0, h = egg(c, r + off), part = dot(v, vec3(0.0, uLine.xy)) - uLine.z;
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
    vec3 O = INTO(vec3(q, 0.0)), D = INTO(vec3(q, 1.0)) - O; vec2 a = hull(O - vec3(0.0, -0.95, -0.35), D, ${vec(SCALP.r)} + 0.68, 0.40), b = hull(O - vec3(0.0, 0.72, 0.42), D, vec3(1.84, 2.70, 1.86) * 1.46, 0.40);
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
void main(){
  vec4 sum = vec4(0.0), middle = vec4(0.0); float n = 0.0, open = 0.0, hit = 0.0, crown = 0.0;
  for (int i = 0; i < 5; i++) {
    vec4 k = look(p + (i == 0 ? vec2(0.0) : vec2(i == 1 || i == 4 ? 0.25 : -0.25, i < 3 ? 0.25 : -0.25)), i == 0 && uStage < 2, middle); if (uStage > 0) { if (k.w == 0.0) discard; o = k; return; } if (i == 0) { middle = k; continue; }
    if (k.w == 0.0) continue; float c = step(1.5, abs(k.w)); sum.xyz += k.xyz; crown += c; open += abs(k.w) - 2.0 * c; hit += step(0.0, k.w); n += 1.0; }
  if (n < 0.5) discard; o = vec4(sum.xyz / n, (open / n + 2.0 * step(0.5 * n, crown)) * (hit > 1.5 ? 1.0 : -1.0));
}`

/** A lock of hair: its middle on the scalp and its size, the way across it, how high it lies; a negative height curls the other way. */
export interface Lock { n: V; size: number; across: V; high: number }
const spun = new Map<string, Lock[]>()
const cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], one = (a: V): V => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l] }

/** Locks spread evenly over the scalp, sweeping away from the crown at the back of the head. */
export function wind(b: Bust): Lock[] {
  const key = `${b.seed}/${b.yaw.toFixed(2)}`, old = spun.get(key)
  if (old) return old
  const out: Lock[] = [], N = 104, cy = Math.cos(Math.abs(b.yaw)), sy = Math.sin(Math.abs(b.yaw)), whorl: V = one([0.12, -0.80, -0.62])
  let s = (b.seed * 7919 + 13) >>> 0
  const rnd = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296 }
  for (let i = 0; i < N && out.length < 60; i++) {
    const y = 1 - (2 * (i + 0.5)) / N, r = Math.sqrt(1 - y * y), a = i * 2.399963 + (b.seed % 7), n = one([Math.cos(a) * r + (rnd() - 0.5) * 0.2, y + (rnd() - 0.5) * 0.2, Math.sin(a) * r + (rnd() - 0.5) * 0.2]), r1 = rnd(), r2 = rnd(), r3 = rnd()
    if (n[2] * cy - n[0] * sy < -0.40) continue
    const R = 1 / Math.hypot(n[0] / SCALP.r[0], n[1] / SCALP.r[1], n[2] / SCALP.r[2]), py = SCALP.a[1] + n[1] * R, pz = SCALP.a[2] + n[2] * R, part = py * LINE.curls[0] + pz * LINE.curls[1] - LINE.curls[2]
    if (part > 0.30) continue
    const d = n[0] * whorl[0] + n[1] * whorl[1] + n[2] * whorl[2], along = one([n[0] * d - whorl[0], n[1] * d - whorl[1], n[2] * d - whorl[2]]), side = cross(n, along), t = (r1 - 0.5) * 1.7, c = Math.cos(t), q = Math.sin(t), way: V = [along[0] * c + side[0] * q, along[1] * c + side[1] * q, along[2] * c + side[2] * q]
    // the locks at the brow lie on top of those behind them
    out.push({ n, size: 0.31 + 0.11 * r2, across: one(cross(way, n)), high: Math.max(0.05, 0.55 * r3 + 0.45 * ramp(-1.6, 0.2, part)) * (rnd() < 0.5 ? -1 : 1) })
  }
  if (spun.size > 40) spun.clear()
  spun.set(key, out)
  return out
}

const dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
/** How far the locks lift the scalp in a direction: the sum of the shader, less its finest strands. */
function lift(curl: readonly Lock[], d: V, who: number, keen: number): number {
  const a = one(d), S = Math.sin, n = one([a[0] + 0.030 * S(a[1] * 9 + who) + 0.018 * S(a[2] * 17 + 2 * who), a[1] + 0.030 * S(a[2] * 9 + who) + 0.018 * S(a[0] * 17 + 2 * who), a[2] + 0.030 * S(a[0] * 9 + who) + 0.018 * S(a[1] * 17 + 2 * who)])
  let top = -1, best = curl[0]!
  for (const k of curl) { const u = dot(n, k.across), m = 1 - (2 - 2 * dot(n, k.n) + 1.1 * u * u) / (k.size * k.size), h = m > 0 ? Math.sqrt(m) * 0.80 + 0.42 * Math.abs(k.high) : -0.5 + 0.5 * m; if (h > top) { top = h; best = k } }
  const way = best.high < 0 ? -1 : 1, x = dot(n, cross(best.n, best.across)) / best.size - 0.40, y = (dot(n, best.across) * 1.45) / best.size - 0.20 * way, r = Math.hypot(x, y), turn = (way * Math.atan2(y, x)) / 6.2832 - 1.55 * Math.sqrt(r + 0.02)
  return Math.max(top, -0.5) + keen * (0.26 * ((0.5 + 0.5 * Math.cos(6.2832 * turn)) ** 0.7 - 0.5) + 0.04) - (0.12 + 0.30 * keen) * (1 - ramp(0.02, 0.24, r)) - 0.42
}

const egg = (x: number, y: number, z: number, r: readonly number[]) => { const a = Math.hypot(x / r[0]!, y / r[1]!, z / r[2]!), b = Math.hypot(x / r[0]! ** 2, y / r[1]! ** 2, z / r[2]! ** 2); return (a * (a - 1)) / Math.max(b, 1e-4) }
const smin = (a: number, b: number, k: number) => { if (k <= 0) return Math.min(a, b); const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25 }

const rims = new Map<string, V[]>()

/** The solid seen from where we stand: turns points of the head into places on the board, and finds its outlines. */
export class View {
  readonly b: Bust
  readonly m: 1 | -1
  private readonly t: readonly [number, number, number, number]
  private readonly zero: P
  constructor(b: Bust) { this.b = b; this.m = b.yaw < 0 ? -1 : 1; const y = Math.abs(b.yaw); this.t = [Math.cos(y), Math.sin(y), Math.cos(b.pitch), Math.sin(b.pitch)]; this.zero = this.see(0, 0, 2.1) }
  private see(x: number, y: number, z: number): P { const [cy, sy, cp, sp] = this.t, z1 = z * cy - x * sy; return [x * cy + z * sy, y * cp + z1 * sp] }
  /** how much a direction of the head faces us */
  facing(x: number, y: number, z: number) { const [cy, sy, cp, sp] = this.t; return (z * cy - x * sy) * cp - y * sp }
  private put(u: number, v: number): P { const { o, e, roll, wide } = this.b, a = (u - this.zero[0]) * this.m * e * wide, b = (v - this.zero[1]) * e, c = Math.cos(roll), s = Math.sin(roll); return [o[0] + a * c - b * s, o[1] + a * s + b * c] }
  /** a point of the head on the board; +x is the side it turns toward */
  at(x: number, y: number, z: number): P { return this.put(...this.see(x, y, z)) }
  private solid(u: number, v: number, w: number, hair: number): number {
    const [cy, sy, cp, sp] = this.t, z1 = w * cp + v * sp, y = v * cp - w * sp, x = u * cy - z1 * sy, z = z1 * cy + u * sy
    if (hair) { const { a, r } = SCALP, h = egg(x - a[0], y - a[1], z - a[2], [r[0] + hair, r[1] + hair, r[2] + hair]), [ny, nz, d] = LINE[this.b.cover], part = ny * y + nz * z - d; return Math.max(h, part - 0.12) }
    const q = Math.abs(x) / taper(y, this.b.soft)
    let d = 1e9
    for (const l of FLESH) {
      if (!l.sil) continue
      let k: number
      if (l.b) { const dx = l.b[0] - l.a[0], dy = l.b[1] - l.a[1], dz = l.b[2] - l.a[2], px = q - l.a[0], py = y - l.a[1], pz = z - l.a[2], h = clamp((px * dx + py * dy + pz * dz) / (dx * dx + dy * dy + dz * dz)); k = Math.hypot(px - dx * h, py - dy * h, pz - dz * h) - (l.r[0]! + (l.r[1]! - l.r[0]!) * h) } else k = egg(q - l.a[0], y - l.a[1], z - l.a[2], l.r)
      d = d > 1e8 ? k : smin(d, k, l.k)
    }
    return d
  }
  /** outline of the flesh, or of hair standing `hair` off the skull, as rays from a middle; each with the side of the hair line it lies on. Found by search, so kept for the next time. */
  rim(hair: number, n: number, grow = 0): { p: P; part: number }[] { return this.outline(hair, n, grow).map(([u, v, part]) => ({ p: this.put(u, v), part })) }
  /** the outline of a head of curls, lock by lock: no two bumps alike, and no circle anywhere */
  tress(n: number): P[] {
    const { seed, e } = this.b, curl = wind(this.b), who = (seed % 97) * 0.37, keen = ramp(7, 20, e), [cy, sy, cp, sp] = this.t, line = this.outline(0.02, n, 0), { r } = SCALP
    return line.map(([u, v, part], i) => {
      const a = line[(i + n - 1) % n]!, b = line[(i + 1) % n]!, m = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = (b[1] - a[1]) / m, ny = -(b[0] - a[0]) / m
      let far_ = -1
      // a lock a little in front of the outline or behind it may be the one that shows
      for (const t of [-0.30, -0.15, 0, 0.15, 0.30]) { const c = Math.cos(t), x = nx * c, y = ny * c, z = Math.sin(t), z1 = z * cp + y * sp, N: V = [x * cy - z1 * sy, y * cp - z * sp, z1 * cy + x * sy]; far_ = Math.max(far_, 0.62 * lift(curl, [N[0] * r[0], N[1] * r[1], N[2] * r[2]], who, keen) * c - 2.5 * (1 - c)) }
      const d = far_ * (1 - ramp(-0.05, 0.46, part))
      return this.put(u + nx * d, v + ny * d)
    })
  }
  private outline(hair: number, n: number, grow: number): V[] {
    const { yaw, pitch, soft, cover } = this.b, key = `${Math.abs(yaw).toFixed(2)}/${pitch.toFixed(2)}/${soft.toFixed(1)}/${cover}/${hair}/${n}/${grow}`
    let line = rims.get(key)
    if (!line) {
      const [cu, cv] = this.see(0, hair ? -0.9 : 0.35, 0), [cy, sy, cp, sp] = this.t, [ny, nz, d0] = LINE[cover], R: number[] = [], part: number[] = []
      let zed = 0
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a)
        // start from the neighbour's answer: outlines do not jump
        let lo = i ? R[i - 1]! - 0.55 : 0.6, hi = i ? R[i - 1]! + 0.55 : 5.2
        for (let k = 0; k < (i ? 6 : 9); k++) {
          const r = (lo + hi) / 2, u = cu + c * r, v = cv + s * r
          let best = 1e9, at = 0
          for (let w = -1.6; w < 2.9; w += 0.42) { const d = this.solid(u, v, w, hair); if (d < best) { best = d; at = w } }
          for (let h = 0.21; h > 0.05; h /= 2) for (const g of [-h, h]) { const d = this.solid(u, v, at + g, hair); if (d < best) { best = d; at += g } }
          if (best < grow) lo = r; else hi = r
          zed = at
        }
        const r = (lo + hi) / 2, v = cv + s * r, u = cu + c * r, z1 = zed * cp + v * sp
        R.push(r); part.push(ny * (v * cp - zed * sp) + nz * (z1 * cy + u * sy) - d0)
      }
      line = R.map((r, i) => { const q = (R[(i + n - 1) % n]! + 2 * r + R[(i + 1) % n]!) / 4, a = (i / n) * Math.PI * 2; return [cu + Math.cos(a) * q, cv + Math.sin(a) * q, part[i]!] as V })
      if (rims.size > 200) rims.clear()
      rims.set(key, line)
    }
    return line
  }
  /** the line where hair or cloth begins, from the near side over the forehead to the far one, as far as it can be seen */
  brink(raise = 0): P[] {
    const [ny, nz, d] = LINE[this.b.cover], { a, r } = SCALP, off = (ny * a[1] + nz * a[2] - d - raise), c: V = [a[0], a[1] - ny * off, a[2] - nz * off], out: P[] = [], t = THICK[this.b.cover] * 0.6
    for (let i = 0; i <= 40; i++) {
      const f = Math.PI + (i / 40) * Math.PI * 1.0, dx = Math.cos(f), k = Math.sin(f), dy = k * nz, dz = -k * ny
      // where the ray in the plane leaves the skull
      const A = (dx / (r[0] + t)) ** 2 + (dy / (r[1] + t)) ** 2 + (dz / (r[2] + t)) ** 2, B = 2 * ((c[0] - a[0]) * dx / (r[0] + t) ** 2 + ((c[1] - a[1]) * dy) / (r[1] + t) ** 2 + ((c[2] - a[2]) * dz) / (r[2] + t) ** 2), C = ((c[0] - a[0]) / (r[0] + t)) ** 2 + ((c[1] - a[1]) / (r[1] + t)) ** 2 + ((c[2] - a[2]) / (r[2] + t)) ** 2 - 1, q = Math.max(0, B * B - 4 * A * C), l = (-B + Math.sqrt(q)) / (2 * A), x = c[0] + dx * l, y = c[1] + dy * l, z = c[2] + dz * l
      if (this.facing(x / r[0] ** 2, (y - a[1]) / r[1] ** 2, (z - a[2]) / r[2] ** 2) > 0) out.push(this.at(x, y, z))
    }
    return out
  }
}

/** Have the programs made before the first face needs them, and in a rehearsal let each draw once the way it will. */
export const askBust = (g: Gfx, into: Target) => {
  const prog = g.pass('mb:bust', FS), lay = g.pass('mb:locks', LOCKS_FS)
  if (g.rehearses) { g.quad(lay, sheetsOf(g).scalp, {}); g.quad(prog, into, {}) }
}

/** Carve the heads into `into` (slope, height in hundreds of units, how open to the light and 2 more on hair or cloth; 0 where there is none, less than 0 just beside the solid). */
export function carve(g: Gfx, into: Target, list: readonly Bust[]) {
  const { gl } = g
  g.bind(into)
  g.clear(0, [0, 0, 0, 0])
  if (!list.length) return
  const prog = g.pass('mb:bust', FS), lay = g.pass('mb:locks', LOCKS_FS), { scalp, half } = sheetsOf(g)
  for (const b of list) {
    const r = 4.5 * b.e, x = Math.floor(b.o[0] - r), y = Math.floor(b.o[1] - r), curl = wind(b), at = new Float32Array(60 * 4), by = new Float32Array(60 * 4)
    at.set(curl.flatMap((q) => [...q.n, q.size]))
    by.set(curl.flatMap((q) => [...q.across, q.high]))
    const who = [(b.seed % 97) * 0.37, b.soft, ramp(7, 20, b.e), 0], side = Math.round(clamp(b.e * 13, 96, SCALP_MAP))
    if (b.cover === 'curls') { g.bind(scalp, side, side); gl.disable(gl.BLEND); lay.use({ uFlip: 0, uSide: side, uWho: who, uCurls: at, uTwist: by, uCount: curl.length }); gl.bindVertexArray(g.blank); gl.drawArrays(gl.TRIANGLES, 0, 3) }
    const u = { uScalp: scalp.tex[0]!, uSide: side, uAt: [b.o[0], b.o[1], b.e, b.wide * (b.yaw < 0 ? -1 : 1)], uTurn: [Math.abs(b.yaw), b.pitch, b.roll, b.cover === 'curls' ? 0 : b.cover === 'cloth' ? 1 : 2], uMood: [b.smile, b.open, b.gaze * 0.30 * (b.yaw < 0 ? -1 : 1), b.brow], uWho: who, uLine: LINE[b.cover] }, frame = (k: number) => gl.scissor(Math.max(0, Math.floor(x * k)), Math.max(0, Math.floor(y * k)), Math.ceil(2 * r * k) + 1, Math.ceil(2 * r * k) + 1), portrait = b.e > 26
    gl.enable(gl.SCISSOR_TEST)
    if (portrait) { frame(0.5); g.bind(half); g.clear(0, [0, 0, 0, 0]); g.quad(prog, half, { ...u, uStage: 1, uHalf: scalp.tex[0]! }) }
    frame(1)
    // small heads: four looks a pixel, or the locks turn to grit
    g.quad(prog, into, { ...u, uStage: portrait ? 2 : 0, uHalf: portrait ? half.tex[0]! : scalp.tex[0]! })
    gl.disable(gl.SCISSOR_TEST)
  }
}

const sheets = new WeakMap<Gfx, { scalp: Target; half: Target }>()
function sheetsOf(g: Gfx) {
  let t = sheets.get(g)
  if (!t) sheets.set(g, (t = { scalp: g.target(SCALP_MAP, SCALP_MAP, ['r16f']), half: g.target(500, 400, [{ format: 'rgba16f', nearest: true }]) }))
  return t
}
