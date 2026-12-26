/**
 * A sitter in oil. Everything is worked out per pixel from a few numbers, so that a cheek can turn from light to dark
 * over a third of its width and an edge can be sharp at an eyelid and lost at the jaw. Lengths are in half heights of
 * the head: 0 is a little under the eyes, -1 the crown, 1 the chin; the head is turned a little to the left (or to the
 * right, seen in a mirror). Where things sit was measured on the portraits, see docs/research/leonardo.md, section 7.
 */
import type { Gfx, Target } from '../../gl.ts'
import { COLOR, HEAD, NOISE } from '../../glsl/common.ts'
import type { Lab } from './glaze.ts'
import { clamp } from './hand.ts'

export const ROWS = 46
/** y of a row of the tables */
export const rowAt = (i: number) => -1.1 + i * 0.1

export interface Sitting {
  x: number; y: number; H: number; rot: number
  /** 1 turned to the left as we see it, -1 to the right */
  side: number
  /** how much broader than usual the face is */
  wide: number
  /** neck, chest and dress as well, and where the dress begins */
  bust: number; neckline: number; /** where the picture ends below */ foot: number; /** in a frame the pen carries the bust down to the inner edge of it */ sill?: number
  /** middle of the far eye and of the near one */
  eyes: [number, number, number, number]
  /** how far they are open 0..1.3; how closed: 1 laughing, -1 asleep */
  lids: [number, number]; shut: [number, number]; gaze: [number, number]
  /** middle, half width, smile -1..1 */
  mouth: [number, number, number, number]
  mid: Float32Array; gap: number
  nose: [number, number]
  /** 0 long and parted, 1 short curls, 2 none */
  cut: number; end: number
  hair: Lab; dress: Lab; trim: Lab
  /** the visitor's own colour for the skin: a, b and how far to go there */
  tint: [number, number, number]
  /** half widths per row: face far, face near, hair outside far, hair outside near; then hair inside far and near, body far and near */
  a: Float32Array; b: Float32Array
  seed: number
  /** hair over the forehead, brows, and a shaven chin */
  man?: boolean
  child?: boolean
  beard?: boolean
}

/* y, value pairs; far is the side turned away, which is also the side of the light */
const FACE_FAR = [-1.1, 0.02, -0.9, 0.20, -0.75, 0.37, -0.6, 0.430, -0.4, 0.452, -0.2, 0.452, -0.04, 0.430, 0.1, 0.434, 0.22, 0.430, 0.36, 0.405, 0.5, 0.364, 0.6, 0.322, 0.7, 0.264, 0.8, 0.205, 0.9, 0.150, 1.0, 0.11, 1.2, 0.1, 3.5, 0.1]
const FACE_NEAR = [-1.1, 0.2, -0.9, 0.36, -0.75, 0.51, -0.6, 0.625, -0.4, 0.715, -0.2, 0.755, 0, 0.77, 0.2, 0.77, 0.35, 0.755, 0.5, 0.73, 0.65, 0.69, 0.8, 0.63, 0.9, 0.575, 1.0, 0.53, 1.2, 0.5, 3.5, 0.5]
const OUT_FAR = [-1.1, 0.30, -0.6, 0.46, -0.45, 0.525, -0.3, 0.57, -0.1, 0.605, 0.1, 0.615, 0.4, 0.60, 0.7, 0.575, 0.95, 0.565, 1.2, 0.60, 1.45, 0.645, 1.65, 0.65, 1.85, 0.58, 2.05, 0.42, 3.5, 0.3]
const OUT_NEAR = [-1.1, 0.80, -0.6, 0.93, -0.45, 1.0, -0.3, 1.045, -0.1, 1.08, 0.2, 1.11, 0.6, 1.13, 0.9, 1.16, 1.2, 1.22, 1.5, 1.30, 1.7, 1.33, 1.9, 1.28, 2.1, 1.1, 3.5, 0.9]
const IN_FAR = [-1.1, 0, -0.76, 0.0, -0.69, 0.16, -0.59, 0.290, -0.45, 0.375, -0.30, 0.415, -0.1, 0.428, 0.15, 0.422, 0.35, 0.402, 0.5, 0.368, 0.7, 0.275, 0.9, 0.175, 1.1, 0.135, 1.35, 0.17, 1.6, 0.29, 1.8, 0.38, 2.05, 0.40, 3.5, 0.3]
const IN_NEAR = [-1.1, 0, -0.76, 0.02, -0.69, 0.23, -0.59, 0.41, -0.45, 0.555, -0.30, 0.65, -0.1, 0.72, 0.15, 0.735, 0.4, 0.71, 0.6, 0.675, 0.8, 0.655, 1.0, 0.655, 1.3, 0.69, 1.6, 0.73, 1.9, 0.85, 2.1, 0.9, 3.5, 0.9]
const BODY_FAR = [-1.1, 0.03, 1.22, 0.03, 1.32, 0.07, 1.42, 0.20, 1.52, 0.38, 1.62, 0.56, 1.74, 0.74, 1.9, 0.92, 2.1, 1.08, 2.35, 1.22, 2.7, 1.38, 3.1, 1.50, 3.5, 1.55]
const BODY_NEAR = [-1.1, 0.62, 1.15, 0.64, 1.3, 0.70, 1.42, 0.84, 1.5, 1.00, 1.6, 1.28, 1.72, 1.56, 1.88, 1.80, 2.08, 1.98, 2.35, 2.14, 2.7, 2.28, 3.1, 2.36, 3.5, 2.4]

/** the value of a list of (y, value) pairs at y, without corners */
function read(l: readonly number[], y: number): number {
  let i = 0
  while (i < l.length - 4 && l[i + 2]! < y) i += 2
  const t = clamp((y - l[i]!) / (l[i + 2]! - l[i]!)), n = l.length
  const s = (k: number) => { const u = clamp(k, 0, n - 2), d = clamp(k + 2, 0, n - 2); return d === u ? 0 : (l[d + 1]! - l[u + 1]!) / (l[d]! - l[u]!) }
  const h = l[i + 2]! - l[i]!, m0 = i ? (s(i - 2) + s(i)) / 2 : s(i), m1 = (s(i) + s(i + 2)) / 2, t2 = t * t, t3 = t2 * t
  return (2 * t3 - 3 * t2 + 1) * l[i + 1]! + (t3 - 2 * t2 + t) * h * m0 + (3 * t2 - 2 * t3) * l[i + 3]! + (t3 - t2) * h * m1
}
/** Tables of the outlines; `own` may bend them toward what was drawn. */
export function outlines(own: (y: number, k: 'faceFar' | 'faceNear' | 'bodyFar' | 'bodyNear', ideal: number) => number): { a: Float32Array; b: Float32Array } {
  const a = new Float32Array(ROWS * 4), b = new Float32Array(ROWS * 4)
  for (let i = 0; i < ROWS; i++) {
    const y = rowAt(i)
    a.set([own(y, 'faceFar', read(FACE_FAR, y)), own(y, 'faceNear', read(FACE_NEAR, y)), read(OUT_FAR, y), read(OUT_NEAR, y)], i * 4)
    b.set([read(IN_FAR, y), read(IN_NEAR, y), own(y, 'bodyFar', read(BODY_FAR, y)), own(y, 'bodyNear', read(BODY_NEAR, y))], i * 4)
  }
  return { a, b }
}

const VS = `${HEAD}
uniform vec4 uBox; out vec2 p;
void main(){ vec2 c = vec2(gl_VertexID & 1, gl_VertexID >> 1); p = mix(uBox.xy, uBox.zw, c); gl_Position = vec4(p / BOARD * 2.0 - 1.0, 0.0, 1.0); }`

const FS = `${HEAD}${NOISE}${COLOR}
in vec2 p; out vec4 o;
uniform vec4 uAt, uA[${ROWS}], uB[${ROWS}], uForm, uEyes, uLids, uMouth, uNose, uCut, uTint; uniform vec2 uGaze; uniform float uFoot; uniform vec3 uHair, uDress, uTrim, uK; uniform float uMid[9], uUnit, uSeed, uNight, uAge;
float px; uint sd; vec4 acc = vec4(0.0);
void over(vec3 k, float a){ a = clamp(a, 0.0, 1.0); acc = acc * (1.0 - a) + vec4(k, 1.0) * a; }
float G(vec2 q, vec2 c, vec2 r){ q = (q - c) / r; return exp(-dot(q, q)); }
float B(float d, float r){ d /= r; return exp(-d * d); }
#define ROW(T) float k = clamp((y + 1.1) * 10.0, 0.0, ${ROWS - 1}.0 - 0.001); int i = int(k); float f = k - float(i), g = 1.0 - f; return (g * g * g * T[max(i - 1, 0)] + (3.0 * f * f * f - 6.0 * f * f + 4.0) * T[i] + (3.0 * g * g * g - 6.0 * g * g + 4.0) * T[i + 1] + f * f * f * T[min(i + 2, ${ROWS - 1})]) / 6.0;
vec4 rowA(float y){ ROW(uA) }
vec4 rowB(float y){ ROW(uB) }

/* Flesh by its lightness alone, as measured on the Mona Lisa: L .28 has chroma .048 and hue 40, .41 .070 58, .61 .099 76, .78 .117 85, .82 .123 89. */
vec3 flesh(float L, float blood){
  L = clamp(L, 0.05, 0.90); float c = L < 0.28 ? L * 0.171 : 0.048 + (L - 0.28) * 0.124, h = L < 0.40 ? mix(47.0, 60.0, clamp((L - 0.22) / 0.18, 0.0, 1.0)) : 60.0 + (L - 0.40) * 69.0;
  /* under the varnish of the Mona Lisa; Saint Anne's, cleaned: .42 .069 55, .60 .105 60, .83 .111 70; and Ginevra's: .53 .047 81, .76 .052 68, .91 .042 90 */
  if (uAge > 1.5) { L = min(L * 1.06, 0.91); c = min(L * 0.105, 0.060); h = 74.0 + 8.0 * smoothstep(0.4, 0.8, L); } else if (uAge > 0.5) { c = min(c * 0.92, 0.098); h = 54.0 + 22.0 * smoothstep(0.35, 0.85, L); }
  blood *= smoothstep(0.30, 0.62, L); h -= (uAge > 1.5 ? 34.0 : 20.0) * blood; c += (uAge > 1.5 ? 0.034 : 0.016) * blood; h = radians(h);
  vec2 ab = c * vec2(cos(h), sin(h)); ab = mix(ab, uTint.xy * smoothstep(0.0, 0.6, L), uTint.z);
  return vec3(L - 0.015 * blood, ab);
}

float lips(float t){ float k = clamp((t * 0.5 + 0.5) * 8.0, 0.0, 7.999); int i = int(k); float f = fract(k); f = f * f * (3.0 - 2.0 * f);
  return uMouth.y + mix(uMid[i], uMid[i + 1], f) + 0.0040 * B(t - 0.02, 0.26) - 0.0020 * B(abs(t) - 0.42, 0.22) - (0.013 + 0.011 * uMouth.w) * t * t - 0.012 * t * t * t * t; }

/* x: height of the face; y: how far inside its outline */
vec2 face(vec2 q){
  /* the edge of the jaw climbs toward the ear */
  float yj = q.y + 0.30 * pow(max(q.x - 0.10, 0.0), 1.6);
  vec4 t = rowA(max(q.y, -0.56)); float low = max(yj - 0.60, 0.0) / 0.365, up = max(-0.42 - q.y, 0.0) / 0.565, k = pow(low, 2.5) + up * up, m = mix(0.5 * (t.y - t.x), 0.20, smoothstep(0.55, 0.97, q.y)) * uForm.y, w0 = max(0.5 * (t.x + t.y) * uForm.y, 1e-3), kz = pow(max(yj - 0.75, 0.0) / 0.230, 2.2) + up * up, w = w0 * sqrt(max(1.0 - kz, 0.0)) + 1e-3, s = (q.x - m) / w, s0 = (q.x - m) / w0;
  float z = 0.84 * w * sqrt(max(1.0 - pow(abs(s), 3.1), 0.0));
  vec2 a = uEyes.xy, b = uEyes.zw; float joy = max(uMouth.w, 0.0);
  z += 0.030 * G(q, vec2(0.02, -0.44), vec2(0.34, 0.24)) + 0.016 * G(q, a + vec2(0.0, -0.165), vec2(0.16, 0.070)) + 0.018 * G(q, b + vec2(0.02, -0.170), vec2(0.21, 0.075));
  z -= (1.0 - 0.65 * uForm.x) * (0.030 * G(q, a + vec2(0.080, -0.045), vec2(0.080, 0.090)) + 0.036 * G(q, b + vec2(-0.125, -0.045), vec2(0.105, 0.095)) + 0.020 * G(q, a, vec2(0.16, 0.12)) + 0.024 * G(q, b, vec2(0.21, 0.125)));
  if (uForm.x > 0.5) z += 0.045 * G(q, vec2(-0.27, 0.44), vec2(0.17, 0.20)) + 0.050 * G(q, vec2(0.36, 0.46), vec2(0.22, 0.21));
  z += 0.036 * G(q, a, vec2(0.088, 0.068)) + 0.044 * G(q, b, vec2(0.125, 0.076));
  float v = (q.y - a.y + 0.13) / (uNose.y - a.y + 0.075), c = clamp(v, 0.0, 1.1), dx = q.x - mix(uNose.x + 0.045, uNose.x, min(c, 1.0)), hang = v + (dx < 0.0 ? 0.13 : 0.015) * dx * dx / 0.0169, wn = dx < 0.0 ? mix(0.050, 0.064, c) : mix(0.090, 0.108, c);
  z += (1.0 - 0.42 * uForm.x) * mix(0.040, 0.112, pow(c, 1.3)) * exp(-pow(abs(dx) / wn, 2.0)) * smoothstep(-0.22, 0.40, v) * smoothstep(1.20, 0.92, hang);
  z += 0.040 * G(q, vec2(uNose.x - 0.010, uNose.y - 0.070), vec2(0.082, 0.070)) + 0.024 * G(q, vec2(uNose.x - 0.108, uNose.y - 0.062), vec2(0.040, 0.046)) + 0.030 * G(q, vec2(uNose.x + 0.112, uNose.y - 0.062), vec2(0.050, 0.052));
  z += (0.026 + 0.030 * joy) * G(q, vec2(-0.31, 0.23 - 0.03 * joy), vec2(0.17, 0.17)) + (0.030 + 0.034 * joy) * G(q, vec2(0.40, 0.25 - 0.03 * joy), vec2(0.22, 0.18));
  z += 0.034 * G(q, uMouth.xy - vec2(0.0, 0.015), vec2(0.23, 0.165));
  float u = (q.x - uMouth.x) / uMouth.z, l = lips(clamp(u, -1.0, 1.0)), in_ = smoothstep(1.08, 0.50, abs(u));
  z += in_ * (0.007 * B(q.y - l + 0.022, 0.022) + 0.014 * B(q.y - l - 0.038, 0.032) - 0.005 * B(q.y - l, 0.012));
  z -= 0.014 * G(q, uMouth.xy + vec2(0.0, 0.085), vec2(0.13, 0.036)) + 0.009 * (G(q, vec2(uMouth.x - uMouth.z * 1.06, lips(-1.0)), vec2(0.040, 0.050)) + G(q, vec2(uMouth.x + uMouth.z * 1.06, lips(1.0)), vec2(0.046, 0.055)));
  z += 0.058 * G(q, vec2(0.055, 0.835), vec2(0.165, 0.105));
  return vec2(z, 0.5 * (1.0 - s0 * s0 - k) * w0);
}

/* One eye: a slit between two heavy lids, a brown iris half under the upper one, no spark in it. Only the upper lid has a line; the lower one is a paler fold. x points outward, lengths in half widths of the eye. */
void eye(inout vec3 c, vec2 q, vec2 at, float w, float d, float open, float shut, float light){
  vec2 e = (q - at) / w; e.x *= d; if (abs(e.x) > 2.1 || abs(e.y) > 1.7) return;
  float x = e.x, t = clamp(x, -1.0, 1.0), k = max(1.0 - t * t, 0.0), base = 0.06 - 0.09 * t, kpx = px / w, close = smoothstep(0.0022, 0.0008, px), sharp = (uAge > 1.5 ? 0.7 : 1.0) * (1.0 - 0.52 * close);
  float U = base - 0.38 * open * pow(k, 0.62) * (1.0 - 0.08 * t), D = base + 0.26 * pow(k, 0.95) * (1.0 - 0.10 * t);
  if (shut != 0.0) U = D = shut > 0.0 ? base + 0.10 - 0.40 * pow(k, 0.8) : base + 0.17 * pow(k, 0.8);
  float soft = max(0.065 * sharp, kpx * 0.8), C = U - (0.16 + 0.15 * k) * mix(1.25, 1.0, min(open, 1.0)) - 0.03 * t;
  vec3 warm = vec3(0.43 * (0.40 + 0.60 * light), vec2(0.036, 0.068) * (uAge > 1.5 ? 0.5 : 1.0)), line = vec3(0.27, 0.036, 0.046);
  /* the socket is deepest at the temple; the lid itself catches light over the ball, under a soft fold */
  c = mix(c, warm * vec3(0.90, 0.95, 0.95), (d < 0.0 ? 0.26 : 0.52) * G(e, vec2(1.32, -0.24), vec2(0.46, 0.24)) + 0.20 * G(e, vec2(-1.05, -0.30), vec2(0.30, 0.34)));
  float on_lid = smoothstep(C - 0.02, C + 0.10, e.y) * smoothstep(U + 0.02, U - 0.08, e.y) * smoothstep(1.10, 0.60, abs(x + 0.10)); c.x += 0.040 * on_lid * light * (1.0 - 0.5 * smoothstep(0.0, 0.9, x));
  c = mix(c, warm, (0.46 * B(e.y - C, 0.070 * sharp + kpx * 0.5) + 0.26 * B(e.y - C + 0.12, 0.17)) * smoothstep(1.25, 0.70, abs(x - 0.06)));
  /* the fold under the eye */
  c.x += 0.028 * light * B(e.y - D - 0.15, 0.10) * smoothstep(1.0, 0.5, abs(x));
  c = mix(c, warm, 0.27 * B(e.y - D - 0.36 - 0.08 * k, 0.12) * smoothstep(1.15, 0.25, abs(x + 0.10)));
  if (shut == 0.0) {
    float in_ = smoothstep(-soft, soft, e.y - U) * smoothstep(-soft, soft, D - e.y) * smoothstep(1.06, 0.92, abs(x));
    /* what is white in an eye is hardly paler than the skin, and in the shade of the lid */
    vec3 white = uAge > 1.5 ? vec3(0.24 + 0.42 * light, 0.004, 0.034) : vec3(0.21 + 0.42 * light, 0.020, 0.080); white.x -= 0.16 * smoothstep(0.35, 1.0, abs(x)) + 0.17 * exp(-max(e.y - U, 0.0) / 0.13); white.yz *= 0.55 + 0.45 * smoothstep(0.25, 0.55, white.x); white.yz += vec2(0.018, 0.004) * smoothstep(0.55, 1.0, -x);
    vec2 i = vec2(x - 0.02 - uGaze.x * d, e.y - uGaze.y + 0.045) * w / vec2(0.0550, 0.0565); float r = length(i), ring = smoothstep(1.10, 1.10 - max(0.34 * sharp, px / 0.045), r);
    vec3 iris = mix(uAge > 1.5 ? vec3(0.40, 0.012, 0.050) : vec3(0.41, 0.038, 0.066), vec3(0.23, 0.026, 0.036), clamp(0.92 * smoothstep(0.75, -0.65, i.y), 0.0, 1.0)); iris.x *= 0.50 + 0.55 * light;
    iris = mix(iris, vec3(0.18, 0.026, 0.026), smoothstep(0.70, 0.18, r) * 0.55);
    /* seen from close by: fibres that run to the pupil, and the pupil itself */
    if (close > 0.0) { float a = atan(i.y, i.x + 1e-5) * 9.0, b1 = vnoise(vec2(a * 1.6 + 1.2 * r, r * 1.7), sd + 41u), b2 = vnoise(vec2(a * 4.3, r * 3.0), sd + 42u); iris.x += close * ((b1 - 0.5) * 0.10 + (b2 - 0.5) * 0.09) * smoothstep(0.30, 0.55, r) * smoothstep(1.0, 0.8, r) * (0.5 + light * 0.5); iris = mix(iris, vec3(0.135, 0.020, 0.022), close * 0.85 * smoothstep(0.44, 0.34, r)); iris.x -= close * 0.05 * smoothstep(0.72, 0.98, r); }
    c = mix(c, mix(white, iris, ring), in_);
    c = mix(c, vec3(0.52, 0.048, 0.048) * vec3(0.4 + 0.6 * light, 1.0, 1.0), 0.45 * G(e, vec2(-0.97, 0.13), vec2(0.10, 0.08)));
  }
  float lash = B(e.y - U + 0.015, max(0.066 * sharp, kpx * 0.75)) * smoothstep(1.15, 0.88, abs(x)) * (0.40 + 0.45 * smoothstep(-0.95, 0.15, x)); c = mix(c, line, lash * (shut != 0.0 ? 0.95 : 0.90));
  c = mix(c, warm, 0.20 * B(e.y - D, max(0.055, kpx * 0.7)) * smoothstep(1.08, 0.6, abs(x)) * (shut == 0.0 ? 1.0 : 0.0));
}

/* The body of the hair; locks.ts lays the single hairs over it. It runs from the parting out and down. w: 0 at the face .. 1 outside; s: -1 far (light) side, 1 near side. Brown turns to gold where the light combs it, and to red in the dark. */
vec3 tress(float l){ float b = clamp((l - 0.24) / 0.42, 0.0, 1.0); vec2 own = uHair.yz * mix(0.72, 1.45, b); return vec3(l, own + vec2(0.010, -0.004) * (1.0 - b) * step(0.02, length(uHair.yz)) * (1.0 - b)); }
vec3 hair(vec2 q, float w, float s, float from, float way){
  float t = q.y, side = mix(smoothstep(-0.45, 0.42, q.x * way), s * way * 0.5 + 0.5, smoothstep(-0.62, -0.25, t)), fresh = uAge > 0.5 ? 0.55 : 0.30, near_ = smoothstep(0.012, 0.004, px);
  float a = w + 0.030 * sin(t * 4.0 + w * 3.0) * smoothstep(-0.4, 0.4, t);
  /* strands in three sizes, all of them following the head */
  float s1 = vnoise(vec2(a * 17.0 + s * 9.0, t * 1.3), sd + 1u), s2 = vnoise(vec2(a * 46.0 + s * 9.0, t * 1.9 + 7.0), sd + 2u), s3 = vnoise(vec2(a * 128.0, t * 3.1), sd + 3u), fine = s1 * 0.40 + s2 * 0.36 + s3 * 0.24 * near_;
  /* the light lies across the crown like a band on satin */
  vec2 b = vec2(q.x * way, t); float band = G(b, vec2(-0.20, -0.72), vec2(0.27, 0.30)) + 0.38 * G(b, vec2(0.36, -0.80), vec2(0.34, 0.17)) + 0.32 * (1.0 - side) * G(vec2(w, t), vec2(0.45, 0.05), vec2(0.45, 0.55));
  float l0 = uHair.x * mix(0.92, 0.62, side) + band * (0.18 + 0.20 * fine) + (fine - 0.42) * (0.08 + 0.30 * band) * fresh * smoothstep(0.0, 0.14, abs(q.x - 0.02)); l0 += 0.18 * (fresh - 0.4) * band * smoothstep(0.60, 0.86, s2) * near_;
  float fall = smoothstep(from, from + 0.45, t + 0.30 * (s1 - 0.5) + (uCut.x > 0.5 ? 0.12 - 0.50 * w : 0.0)); if (fall <= 0.0) return tress(l0);
  if (uCut.x < 0.5) {
    /* long hair: broad locks that wander from side to side; where a lock turns to the light its hairs shine */
    float n = 5.6, drift_ = vnoise(vec2(a * 3.1 + s * 3.0, t * 0.9), sd + 4u), ph = t * 9.5 + drift_ * 7.0 + a * 3.0, swing = 0.042 * sin(ph) + 0.014 * sin(ph * 2.3 + 1.0), l = (a + swing * fall) * n, i = floor(l); vec4 h = rnd4(uint(int(i) + 40) * 911u + uint(s + 1.0) + sd);
    float c = fract(l) * 2.0 - 1.0, body = sqrt(max(1.0 - c * c, 0.0)), hairs = vnoise(vec2(l * 5.0 + 1.3 * h.x * c, t * 2.2), sd + 5u) * 0.55 + vnoise(vec2(l * 14.0, t * 3.4), sd + 6u) * 0.45, crest = pow(max(0.5 + 0.5 * cos(ph + 0.9 * c + 2.6 * h.y), 0.0), 2.2);
    float lit = crest * body * (0.35 + 1.0 * hairs * hairs) * (0.35 + 0.9 * h.z) * mix(0.30, 0.12, side) * mix(0.75, 1.0, fresh), l1 = uHair.x * (0.46 + 0.24 * body + 0.16 * (hairs - 0.5)) * mix(1.0, 0.82, side) + lit; vec3 k = tress(l1); k.yz += vec2(0.030, 0.016) * smoothstep(0.02, 0.14, lit) * (uAge < 0.5 ? 1.0 : 0.3);
    return mix(tress(l0), k, fall);
  }
  /* short hair: only the dark between the ringlets */
  return tress(mix(l0, uHair.x * mix(0.62, 0.50, side) + 0.06 * (fine - 0.4), fall));
}
/* Hands are tapered rods laid side by side; h.x how high they stand, h.y how far inside we are. */
void rod(inout vec2 h, vec2 q, vec2 a, vec2 b, float ra, float rb, float lift, float k){
  vec2 d = b - a; float t = clamp(dot(q - a, d) / dot(d, d), 0.0, 1.0), r = mix(ra, rb, t), e = length(q - a - d * t) / r, z = max(0.78 * r * (1.0 - e * e), -0.02) + lift * smoothstep(1.15, 0.35, e), i = r * (1.0 - e);
  float w = clamp(0.5 + 0.5 * (z - h.x) / k, 0.0, 1.0); h.x = mix(h.x, z, w) + k * w * (1.0 - w); w = clamp(0.5 + 0.5 * (i - h.y) / 0.02, 0.0, 1.0); h.y = mix(h.y, i, w) + 0.02 * w * (1.0 - w);
}
/* the upper hand rests on the other wrist */
vec2 upper(vec2 q){ vec2 h = vec2(0.0, -1.0);
  rod(h, q, vec2(-1.00, 3.80), vec2(-0.62, 3.85), 0.205, 0.225, 0.00, 0.06); rod(h, q, vec2(-0.55, 3.88), vec2(-0.13, 4.05), 0.235, 0.205, 0.03, 0.07); rod(h, q, vec2(-0.46, 4.02), vec2(-0.20, 4.33), 0.200, 0.135, 0.02, 0.07); rod(h, q, vec2(0.02, 4.02), vec2(-0.17, 4.32), 0.120, 0.120, 0.045, 0.06);
  rod(h, q, vec2(0.02, 3.985), vec2(0.34, 4.150), 0.100, 0.086, 0.030, 0.034); rod(h, q, vec2(0.34, 4.150), vec2(0.585, 4.325), 0.086, 0.066, 0.028, 0.030); rod(h, q, vec2(-0.06, 4.150), vec2(0.26, 4.395), 0.096, 0.082, 0.034, 0.030); rod(h, q, vec2(0.26, 4.395), vec2(0.485, 4.590), 0.082, 0.062, 0.030, 0.026);
  rod(h, q, vec2(-0.14, 4.290), vec2(0.14, 4.480), 0.092, 0.080, 0.024, 0.030); rod(h, q, vec2(0.14, 4.480), vec2(0.355, 4.635), 0.080, 0.060, 0.020, 0.026); rod(h, q, vec2(-0.22, 4.385), vec2(0.165, 4.640), 0.088, 0.054, 0.006, 0.030);
  return h; }
vec2 lower(vec2 q){ vec2 h = vec2(0.0, -1.0);
  rod(h, q, vec2(0.10, 4.42), vec2(-0.52, 4.40), 0.225, 0.215, 0.00, 0.05);
  rod(h, q, vec2(-0.62, 4.28), vec2(-0.93, 4.43), 0.098, 0.082, 0.02, 0.018); rod(h, q, vec2(-0.93, 4.43), vec2(-0.90, 4.68), 0.082, 0.058, 0.00, 0.020); rod(h, q, vec2(-0.64, 4.40), vec2(-0.85, 4.54), 0.098, 0.084, 0.04, 0.018); rod(h, q, vec2(-0.85, 4.54), vec2(-0.80, 4.79), 0.082, 0.056, 0.02, 0.020); rod(h, q, vec2(-0.52, 4.48), vec2(-0.72, 4.68), 0.100, 0.082, 0.05, 0.018); rod(h, q, vec2(-0.72, 4.68), vec2(-0.72, 4.92), 0.080, 0.052, 0.03, 0.020);
  return h; }
/* a sleeve of ochre satin that is pushed together in small sharp folds */
void sleeve(vec2 q, vec2 a, vec2 b, float ra, float rb, vec3 K, float dim){
  vec2 d = b - a; float L = length(d), t = clamp(dot(q - a, d) / (L * L), -0.1, 1.1), r = mix(ra, rb, t) * (1.0 + 0.07 * sin(t * 23.0 + q.y * 6.0)); vec2 e = q - a - d * clamp(t, 0.0, 1.0); float side = dot(e, vec2(-d.y, d.x) / L) / r; if (abs(side) > 1.3 || length(e) / r > 1.3) return;
  /* parallel folds, bent round the arm, each with a sharp lit side; toward the elbow the sleeve is lost under the mantle */
  float run = t * L * 4.6 + 0.8 * side * side + 1.3 * (vnoise(q * 2.4, sd + 23u) - 0.5) + 0.35 * side, d1 = 0.10;
  float f0 = vnoise(vec2(run * 1.5, side * 0.7), sd + 24u) + 0.45 * vnoise(vec2(run * 3.7, side * 1.3), sd + 25u), f1 = vnoise(vec2((run + d1) * 1.5, side * 0.7), sd + 24u) + 0.45 * vnoise(vec2((run + d1) * 3.7, side * 1.3), sd + 25u), rise = (f1 - f0) / d1;
  vec3 N = normalize(vec3(vec2(-d.y, d.x) / L * side * 1.1, 0.8)); float lit = clamp(dot(N, K) * 1.15, 0.0, 1.0); vec3 c = mix(vec3(0.16, 0.024, 0.028), vec3(0.36, 0.036, 0.064), clamp(lit * (0.75 + 0.35 * rise), 0.0, 1.0)); c = mix(c, vec3(0.60, 0.028, 0.102), smoothstep(0.50, 1.9, rise) * lit * 0.55); c.x *= dim;
  over(c, smoothstep(1.06, 0.88, length(e) / r) * smoothstep(0.02, 0.36, t));
}
void palm(vec2 h, vec2 hx, vec2 hy, float e, vec2 q, vec3 K, float dim, vec2 tip){
  vec3 N = normalize(vec3(-(hx.x - h.x) / e, -(hy.x - h.x) / e, 1.15)); float t = smoothstep(-0.35, 1.0, dot(N, K)), far = length((q - tip) / vec2(1.1, 0.9)); over(flesh(mix(0.27, 0.735, t) * dim * mix(0.78, 1.0, smoothstep(0.0, 0.55, far)), 0.35 * smoothstep(0.45, 0.0, far)), smoothstep(-max(0.012, px), max(0.022, px), h.y));
}

/* where a hair lies between the face and the outside */
float across(vec2 q, float inner, float outer){ float ax = abs(q.x), crown = smoothstep(-0.52, -0.82, q.y), w0 = clamp((-0.70 - q.y) / 0.32, 0.0, 1.0); return mix(clamp((ax - inner) / max(outer - inner, 1e-3), 0.0, 1.0), mix(w0, 1.0, pow(clamp(ax / max(outer, 1e-3), 0.0, 1.0), 1.7)), crown); }
vec3 combed(vec2 q, float w, float s, float way){ vec3 k = hair(q, w, s, uCut.z, way); k.x *= 1.0 - 0.45 * smoothstep(0.55, 1.0, w) * mix(s < 0.0 ? 0.6 : 1.0, mix(0.6, 1.0, smoothstep(-0.36, 0.36, q.x)), smoothstep(-0.30, -0.62, q.y)); return k; }

float dressTop(float x){ float u = (x - 0.12) / 0.74; return uForm.w + 0.0 - 0.30 * (1.0 - sqrt(max(1.0 - min(u * u, 1.0), 0.0))) - 1.4 * max(abs(u) - 0.94, 0.0); }

void main(){
  sd = uint(uSeed); float H = uAt.z; px = uUnit / H; vec2 q = p - uAt.xy; float cs = cos(uTint.w), sn = sin(uTint.w); q = vec2(cs * q.x + sn * q.y, cs * q.y - sn * q.x) / H; q.x *= uAt.w;
  vec3 K = normalize(vec3(uK.x * uAt.w, uK.y, uK.z)), light_ = vec3(uK.x * uAt.w < 0.0 ? 1.0 : -1.0);
  vec4 A = rowA(q.y), W = rowB(q.y); W.zw = min(W.zw + vec2(0.30, 0.10) * clamp(q.y - 2.9, 0.0, 1.2), vec2(2.05, 2.50)); if (uCut.x > 0.5) A.zw = mix(A.zw, max(W.xy + vec2(0.05, 0.10), A.zw * 0.86), smoothstep(-0.5, 0.4, q.y));
  vec2 dome = vec2((q.x - 0.225) / 0.70, (q.y + 0.42) / 0.60); float cap = 0.70 * sqrt(max(1.0 - dome.y * dome.y, 0.0)), top = smoothstep(-0.45, -0.70, q.y), round_ = 0.30 * (1.0 - dot(dome, dome)), farO = mix(A.z, cap - 0.215, top), nearO = mix(A.w, cap + 0.235, top), over_ = 1.0;
  /* hair is no helmet: its outline swells and falls back, more so where it hangs free */
  float s = q.x < 0.02 ? -1.0 : 1.0, wander = (0.026 * sin(q.y * 7.0 + 1.0 + s) + 0.012 * sin(q.y * 16.0 + 2.0 * s)) * smoothstep(0.0, 0.9, q.y) + (uCut.x < 0.5 ? 0.030 * (vnoise(vec2(q.y * 4.6, s * 3.0), sd + 28u) - 0.5) * smoothstep(-0.85, -0.3, q.y) : 0.0), inner = s < 0.0 ? W.x : W.y, outer = (s < 0.0 ? farO : nearO) + wander, ax = abs(q.x), w = across(q, inner, outer);
  float out_ = mix(outer - ax, round_, top); bool wig = uCut.x < 1.5; float thin = smoothstep(uCut.y - 0.55, uCut.y + 0.12, q.y), ends = smoothstep(uCut.y + 0.16, uCut.y - 0.14, q.y + 0.44 * (vnoise(vec2(q.x * 5.5 + 0.8 * sin(q.y * 3.0), 2.0), sd + 9u) - 0.5)); if (uCut.x > 0.5) ends = smoothstep(uCut.y + 0.02, uCut.y - 0.40, q.y + 0.30 * (vnoise(q * 7.0, sd + 9u) - 0.5)); else ends *= mix(1.0, smoothstep(0.30, 0.62, vnoise(vec2((q.x + 0.05 * sin(q.y * 9.0 + q.x * 7.0)) * 21.0, q.y * 1.3), sd + 10u)), thin * 0.85);

  /* the hair behind the neck, and a thin dark veil over it that goes a little further than the hair */
  if (wig) {
    if (uCut.x < 0.5 && uForm.z > 0.5) {
      float v = outer + 0.055 + 0.03 * sin(q.y * 2.1) * step(0.0, q.y), there = smoothstep(-1.02, -0.86, q.y) * ends;
      over(vec3(0.16, 0.012, 0.022), max(0.17 * smoothstep(0.030, -0.030, ax - v), 0.20 * B(ax - v, max(0.010, px * 0.7)) * min(1.0, 0.010 / px)) * there * (s < 0.0 ? 1.0 : 1.5));
    }
    if (uForm.z > 0.2 && uForm.z < 0.5) over_ -= smoothstep(1.02, 1.16, q.y) * smoothstep(-0.18, -0.06, q.x) * smoothstep(0.66, 0.54, q.x); // the neck of a body that is painted elsewhere
    over(vec3(uHair.x * 0.58, uHair.yz * 0.75 + vec2(0.008, 0.0)), smoothstep(-0.03, 0.03, out_) * ends * over_);
  }

  /* neck, chest and dress */
  if (uForm.z > 0.2 && q.y > 0.55) {
    /* of someone who stands in the picture only the neck is painted here */
    float only = uForm.z < 0.5 ? smoothstep(1.52, 1.22, q.y) : 1.0; if (uForm.z < 0.5) W.zw = min(W.zw, vec2(0.10, 0.56));
    float m = 0.5 * (W.w - W.z), h = 0.5 * (W.w + W.z), u = (q.x - m) / h, d = (1.0 - abs(u)) * h, slope = min(length(vec2(1.0, (rowB(q.y + 0.02) - rowB(q.y))[u < 0.0 ? 2 : 3] / 0.02)), 2.6); d /= slope;
    float chest = smoothstep(1.22, 1.62, q.y), bend = sign(u) * mix(1.25 * pow(abs(u), 1.3), 1.5 * pow(abs(u), 3.4), chest), tilt = mix(0.06, -0.34, chest) + 0.55 * smoothstep(1.75, 2.35, q.y);
    vec3 N = normalize(vec3(bend, tilt, 1.0)); float lit = dot(N, K), t = smoothstep(-0.30, 0.95, lit);
    float jaw = 0.975 - 0.50 * pow(abs(q.x - 0.20) / 0.62, 2.0), drop = q.y - jaw, shade = 0.26 * smoothstep(0.40, 0.02, drop) * smoothstep(-0.62, 0.30, q.x + 0.25) + 0.34 * smoothstep(0.20, 0.0, drop);
    shade += 0.08 * G(q, vec2(0.10, 1.46), vec2(0.10, 0.10)) + 0.035 * B(q.y - 1.45 - 0.16 * abs(q.x - 0.1), 0.055) * smoothstep(0.75, 0.2, abs(q.x - 0.12)) + 0.14 * B(q.x - 0.10 - 0.02 * sin(q.y * 6.0), 0.045) * smoothstep(1.72, 2.05, q.y);
    if (wig) shade += ends * 0.40 * exp(-max(W.y - q.x, 0.0) / 0.11) + ends * 0.42 * exp(-max(q.x + W.x, 0.0) / 0.05) * smoothstep(1.2, 1.5, q.y);
    vec3 k = flesh(mix(0.22, 0.83, t) * (1.0 - 0.72 * clamp(shade, 0.0, 1.0)), 0.0);
    float yN = dressTop(q.x), below = q.y - yN, cloth = smoothstep(-0.012, 0.012, below);
    if (cloth > 0.0) {
      /* nearly black, gathered on a band: the pleats are threads of light that soon die away; broad folds only guessed */
      float x0 = (q.x - 0.12) / (1.0 + 0.42 * max(below, 0.0)), wide = smoothstep(0.60, 1.05, abs(q.x - 0.12)), fade = exp(-max(below, 0.0) * 1.5) * (1.0 - wide), sheer = smoothstep(0.020, 0.006, px);
      float p1 = vnoise(vec2(x0 * 33.0, q.y * 0.8), sd + 11u), p2 = vnoise(vec2(x0 * 70.0, q.y * 1.3), sd + 14u), pleat = (p1 * p1 * 0.8 + p2 * p2 * 0.7 * sheer) * fade;
      vec2 r = vec2(q.x * 0.78 + q.y * 0.62 * sign(q.x - 0.12), q.y * 0.78 - q.x * 0.62 * sign(q.x - 0.12)); r.x += 0.16 * (vnoise(q * 2.6, sd + 15u) - 0.5) + 0.03 * sin(r.y * 5.0);
      float f1 = 1.0 - abs(2.0 * vnoise(vec2(r.x * 4.2, r.y * 0.9), sd + 12u) - 1.0), f2 = 1.0 - abs(2.0 * vnoise(vec2(r.x * 11.0, r.y * 1.7), sd + 13u) - 1.0), crease = (0.55 * pow(f1, 3.5) + 0.40 * pow(f2, 4.0)) * (0.35 + 0.65 * wide);
      float g = clamp(t * 0.9 - 0.22 * smoothstep(0.3, 1.6, q.x), 0.0, 1.0), sheen = g * (pleat + crease * 0.62);
      vec3 cl = vec3(uDress.x * (0.50 + 0.42 * g), uDress.yz * (0.65 + 0.35 * g)); cl = mix(cl, vec3(uDress.x + 0.22, mix(uDress.yz, uTrim.yz, 0.50)), clamp(sheen * 0.62, 0.0, 0.65));
      float band = smoothstep(0.0, 0.012, below) * smoothstep(0.095, 0.080, below) * smoothstep(0.80, 0.66, abs(q.x - 0.12));
      if (band > 0.0) { float s1 = (q.x - 0.12) * 78.0, y1 = below / 0.088, near_ = smoothstep(0.030, 0.010, px); float knot = max(smoothstep(0.17, 0.05, abs(y1 - 0.5 - 0.27 * sin(s1))), smoothstep(0.17, 0.05, abs(y1 - 0.5 + 0.27 * sin(s1)))); knot = max(knot, max(B(y1 - 0.06, 0.05), B(y1 - 0.94, 0.05))); vec3 au = vec3(uTrim.x * (0.42 + 0.62 * mix(0.45, knot, near_)) * (0.45 + 0.65 * t), uTrim.yz * 0.8); cl = mix(cl, au, band * 0.88); }
      cl.x *= (1.0 - 0.5 * clamp(shade - 0.2, 0.0, 1.0)) * (1.0 - 0.52 * smoothstep(2.9, 5.4, q.y)); k = mix(k, cl, cloth); lit = mix(lit, lit * 0.6, cloth);
    }
    /* on the ladies a thin veil, rolled over the near shoulder and falling across the breast in golden threads */
    if (uCut.x < 0.5 && uForm.z > 0.5 && q.y > 1.3) {
      float s1 = clamp((q.y - 1.45) / 1.6, 0.0, 1.0), xs = 1.42 * pow(1.0 - s1, 1.5) + 0.05 - 0.05 * max(q.y - 3.05, 0.0), slope = 1.33 * sqrt(1.0 - s1), u1 = (q.x - xs) / sqrt(1.0 + slope * slope) / mix(0.30, 0.13, smoothstep(0.0, 0.55, s1)), run = q.y * 0.8 - q.x * 0.6;
      if (abs(u1) < 1.5) {
        float wave = u1 * mix(6.4, 3.6, s1) + 1.3 * (vnoise(vec2(run * 1.7, u1), sd + 16u) - 0.5), t1 = 1.0 - abs(2.0 * vnoise(vec2(wave, run * 0.7), sd + 17u) - 1.0), t2 = 1.0 - abs(2.0 * vnoise(vec2(wave * 2.7, run * 1.1), sd + 18u) - 1.0), thread = pow(t1, 3.0) * 0.8 + pow(t2, 3.5) * 0.6 * smoothstep(0.024, 0.008, px);
        float round_1 = sqrt(max(1.0 - u1 * u1 * 0.75, 0.0)), rag = vnoise(vec2(run * 2.2, sign(u1) * 4.0), sd + 19u), a1 = smoothstep(1.05 + 0.40 * (rag - 0.4), 0.45 + 0.35 * rag, abs(u1)) * smoothstep(1.36, 1.55, q.y) * smoothstep(3.5, 2.35, q.y) * (0.72 + 0.28 * thread);
        vec3 c1 = mix(vec3(0.25, 0.018, 0.034), vec3(0.60, 0.022, 0.086), clamp(thread * round_1 * (0.35 + 0.75 * t) * (1.0 - 0.55 * s1), 0.0, 1.0)); k = mix(k, c1, a1 * 0.92);
      }
    }
    float soft = max(mix(0.034, 0.013, smoothstep(0.0, 0.7, lit)), px), in_ = smoothstep(-soft, soft, d) * smoothstep(0.55, 0.72, q.y) * only;
    over(k, in_);
  }

  /* the hands, if the picture reaches down to them */
  if (uForm.z > 0.5 && uFoot > 4.15 && q.y > 3.0) {
    vec2 g = q + vec2(0.0, clamp(4.90 - uFoot, 0.0, 0.62)); float e = 0.008;
    if (g.y > 3.4 && g.y < 5.2) {
      over(vec3(0.12, 0.014, 0.020), 0.55 * G(g, vec2(-0.1, 4.55), vec2(0.95, 0.42)));
      sleeve(g, vec2(1.75, 4.32), vec2(0.42, 4.33), 0.33, 0.235, K, 0.62);
      if (abs(g.x + 0.45) < 0.95) { palm(lower(g), lower(g + vec2(e, 0.0)), lower(g + vec2(0.0, e)), e, g, K, 0.78, vec2(-0.85, 4.75)); over(vec3(0.15, 0.03, 0.026), 0.62 * smoothstep(-0.10, 0.02, upper(g - vec2(0.045, 0.06)).y) * smoothstep(-0.03, 0.02, lower(g).y)); }
      if (abs(g.x + 0.2) < 1.1) palm(upper(g), upper(g + vec2(e, 0.0)), upper(g + vec2(0.0, e)), e, g, K, 1.0, vec2(0.52, 4.50));
      sleeve(g, vec2(-1.75, 3.86), vec2(-0.88, 3.83), 0.36, 0.250, K, 1.0);
    }
  }

  /* the face */
  vec2 f = face(q); float e = 0.006; vec2 qs = q; if (f.y < 0.012) { vec2 g = vec2(face(q + vec2(e, 0.0)).y - f.y, face(q + vec2(0.0, e)).y - f.y) / e; qs += normalize(g + 1e-5) * min((0.012 - f.y) / max(length(g), 0.5), 0.12); }
  if (f.y > -0.3 && q.y < 1.2) {
    vec2 fx = face(q + vec2(e, 0.0)), fy = face(q + vec2(0.0, e)); float dist = f.y / max(length(vec2(fx.y - f.y, fy.y - f.y) / e), 0.5);
    float z0 = face(qs).x; vec3 N = normalize(vec3(-(vec2(face(qs + vec2(e, 0.0)).x, face(qs + vec2(0.0, e)).x) - z0) / e * 0.86, 1.0)); float lit = dot(N, K), t = smoothstep(-0.30, 1.02, lit), L = mix(0.21, 0.815, t);
    vec2 n = uNose.xy, ea = uEyes.xy, eb = uEyes.zw, ma = vec2(uMouth.x - uMouth.z, lips(-1.0)), mb = vec2(uMouth.x + uMouth.z, lips(1.0));
    float sh = 0.05 * smoothstep(0.35, 0.75, q.x) + 0.20 * G(q, eb + vec2(0.215, -0.085), vec2(0.105, 0.070)) + 0.24 * G(q, ea + vec2(-0.02, 0.0), vec2(0.17, 0.080)) + 0.15 * G(q, n + vec2(0.165, -0.06), vec2(0.085, 0.12))  + 0.26 * G(q, ea + vec2(0.112, -0.035), vec2(0.055, 0.080)) + 0.36 * G(q, eb + vec2(-0.200, -0.030), vec2(0.062, 0.100)) + 0.20 * G(q, eb + vec2(-0.050, -0.090), vec2(0.150, 0.042)) + 0.13 * G(q, eb + vec2(0.01, 0.105), vec2(0.150, 0.045)) + 0.12 * G(q, ea + vec2(-0.01, 0.100), vec2(0.105, 0.042));
    sh += 0.12 * G(q, ea + vec2(-0.02, -0.105), vec2(0.12, 0.035)) + 0.16 * G(q, eb + vec2(0.03, -0.11), vec2(0.17, 0.038)) + 0.12 * G(q, uMouth.xy + vec2(0.0, 0.080), vec2(0.085, 0.022)) + 0.15 * G(q, ma - vec2(0.02, 0.0), vec2(0.040, 0.030)) + 0.20 * G(q, mb + vec2(0.025, -0.012), vec2(0.046, 0.034)) + 0.32 * G(q, vec2(0.40, 0.73), vec2(0.20, 0.18)) + 0.19 * G(q, vec2(0.44, -0.44), vec2(0.17, 0.22));
    sh *= 1.0 - 0.60 * uForm.x; // a child has no hollows yet
    sh += 0.48 * exp(-max(dist, 0.0) / 0.062) * smoothstep(0.1, -0.25, q.x) * smoothstep(1.0, 0.6, q.y);
    if (wig) sh += 0.34 * exp(-max(q.x + W.x, 0.0) / 0.055) + 0.42 * exp(-max(W.y - q.x, 0.0) / 0.105);
    float blood = 0.30 * G(q, vec2(-0.27, 0.26), vec2(0.16, 0.14)) + 0.26 * G(q, vec2(0.30, 0.27), vec2(0.20, 0.15)) + 0.22 * G(q, n - vec2(0.0, 0.06), vec2(0.09, 0.07)) + 0.20 * G(q, vec2(0.05, 0.84), vec2(0.14, 0.08));
    blood += uForm.x * (0.30 * G(q, vec2(-0.27, 0.38), vec2(0.15, 0.13)) + 0.26 * G(q, vec2(0.34, 0.40), vec2(0.19, 0.14)));
    L *= 1.0 - 0.80 * clamp(sh, 0.0, 1.1);
    /* under the tip: one plane in the shade from wing to wing, lost above, clear where it meets the lip */
    float nx = q.x - n.x, ny = q.y - n.y, rest = nx - 0.055, lowN = 0.030 - (rest < 0.0 ? 2.9 : 4.6) * rest * rest, highN = -0.012 - 0.066 * smoothstep(-0.03, 0.12, nx), hollow = smoothstep(highN - 0.022, highN + 0.030, ny) * smoothstep(lowN + 0.013, lowN - 0.011, ny) * smoothstep(-0.085, -0.010, nx) * smoothstep(0.205, 0.160, nx);
    L = max(L, mix(0.62, 0.56, smoothstep(-0.04, 0.05, nx)) * smoothstep(-0.24, -0.09, ny) * smoothstep(0.085, 0.045, ny) * smoothstep(-0.16, -0.10, nx) * smoothstep(0.24, 0.17, nx)); L = mix(L, 0.435 + 0.07 * smoothstep(0.02, -0.06, nx), hollow * 0.92);
    L *= 1.0 - 0.12 * smoothstep(0.080, 0.0, ny - lowN) * smoothstep(-0.004, 0.012, ny - lowN) * smoothstep(0.13, 0.05, abs(rest));
    L = max(L, 0.315 * smoothstep(0.55, 0.75, q.y) * smoothstep(0.05, 0.25, q.x) * smoothstep(0.68, 0.45, q.x));
    L += 0.035 * smoothstep(0.10, 0.03, dist) * smoothstep(0.2, 0.5, q.x) * smoothstep(1.0, 0.7, q.y);
    vec3 k = flesh(L, blood); float light = smoothstep(0.10, 0.80, L);
    /* nostrils and the crease of the wing */
    vec3 dark = vec3(0.23, 0.036, 0.040); k = mix(k, dark, 0.34 * G(q, n + vec2(0.105, -0.022 - 0.20 * (nx - 0.105)), vec2(0.046, 0.014)) + 0.40 * G(q, n + vec2(-0.055, -0.020 + 0.68 * (nx + 0.055)), vec2(0.042, 0.010)) + 0.17 * G(q, n + vec2(0.188, -0.058), vec2(0.015, 0.038)) + 0.14 * G(q, n + vec2(-0.104, -0.062), vec2(0.012, 0.026)));
    /* the mouth */
    { float u = (q.x - uMouth.x) / uMouth.z, tt = clamp(u, -1.0, 1.0), l = lips(tt), kk = max(1.0 - tt * tt, 0.0), ends_ = smoothstep(1.06, 0.80, abs(u)), g = uCut.w * pow(kk, 0.6) * 0.5, up = l - g - 0.042 * pow(kk, 0.75) + 0.008 * B(tt - 0.02, 0.15), lo = l + g + 0.062 * pow(kk, 1.35), y = q.y;
      float upper = smoothstep(up - 0.024, up + 0.016, y) * smoothstep(l - g + 0.006, l - g - 0.004, y) * ends_, lower = smoothstep(l + g - 0.004, l + g + 0.006, y) * smoothstep(lo + 0.026, lo - 0.022, y) * smoothstep(1.02, 0.62, abs(u));
      k = mix(k, flesh(L * 0.80, 0.55), upper * 0.75); k = mix(k, flesh(L * (0.95 + 0.07 * G(q, vec2(uMouth.x - 0.02, l + g + 0.028), vec2(0.075, 0.018))), 0.55), lower * 0.72);
      if (uCut.w > 0.004) { float in_ = smoothstep(l - g - 0.006, l - g + 0.006, y) * smoothstep(l + g + 0.006, l + g - 0.006, y) * ends_; vec3 mo = mix(vec3(0.16, 0.050, 0.026), vec3(0.62 * (0.4 + 0.6 * light), 0.012, 0.050), smoothstep(0.5, 0.35, (y - l + g) / max(2.0 * g, 0.01)) * smoothstep(0.030, 0.055, g) * smoothstep(1.0, 0.6, abs(u)) * 0.8); k = mix(k, mo, in_); }
      float seam = B(y - l - (uCut.w > 0.004 ? -g : 0.0), max(0.0100, px * 0.7)) * smoothstep(1.16, 0.70, abs(u)) * 0.62; k = mix(k, vec3(0.31, 0.044, 0.048), seam); }
    eye(k, q, ea, 0.110 * uForm.y * (1.0 + 0.12 * uForm.x), -1.0, uLids.x, uLids.z, light); eye(k, q, eb, 0.146 * uForm.y * (1.0 + 0.08 * uForm.x), 1.0, uLids.y, uLids.w, light);
    /* where it is light the outline is there, in the dark it is not */
    float soft = mix(0.085, 0.011, smoothstep(0.05, 0.55, lit)); soft = max(soft, px); float in_ = smoothstep(-soft * 0.8, soft * 0.8, dist);
    over(k, in_);
  }

  /* the hair in front */
  if (wig) {
    float near = smoothstep(-0.06, 0.10, q.x), si = mix(0.020, 0.055, near), so = mix(0.010, 0.017, near); vec4 W2 = rowB(q.y + 0.02); float lean = ((s < 0.0 ? W2.x : W2.y) - inner) / 0.02, part_ = smoothstep(-si, si, (ax - inner) / sqrt(1.0 + lean * lean) + 0.40 * smoothstep(-0.70, -0.82, q.y) + 0.010 * (vnoise(vec2(q.y * 11.0, s), sd + 21u) - 0.5)), in_ = part_ * smoothstep(-so, so, out_) * ends * over_;
    if (in_ > 0.002) {
      vec3 k = combed(q, w, s, light_.x);
      /* at the parting the hairs of the two sides reach into each other */
      if (q.y < -0.5 && abs(q.x - 0.02) < 0.09) { float t = smoothstep(-0.05, 0.05, q.x - 0.02 + 0.075 * (vnoise(vec2(q.y * 64.0, 5.0), sd + 26u) - 0.5)); k = mix(s < 0.0 ? k : combed(q, across(q, W.x, farO), -1.0, light_.x), s < 0.0 ? combed(q, across(q, W.y, nearO), 1.0, light_.x) : k, t); }
      k = mix(k, vec3(0.50 * mix(0.7, 1.0, uCut.x < 1.5 ? 1.0 : 0.0), 0.020, 0.078), 0.17 * B(q.x - 0.012 * sin(q.y * 9.0) - 0.02 * (vnoise(vec2(q.y * 40.0, 9.0), sd + 27u) - 0.5), 0.017) * smoothstep(-0.66, -0.74, q.y) * smoothstep(-1.01, -0.90, q.y));
      over(k, in_ * mix(1.0, 0.86, smoothstep(0.9, 1.6, q.y)));
    }
    /* the edge of the veil over the forehead, a line one finds only close by */
    if (uCut.x < 0.5 && uForm.z > 0.5) { float y = -0.645 + 0.34 * q.x * q.x, l = B(q.y - y, max(0.004, px * 0.5)) * min(1.0, 0.004 / px) * smoothstep(outer, outer - 0.1, ax); over(vec3(0.42, 0.04, 0.06), 0.26 * l * (1.0 - part_)); }
  }
  if (acc.a < 0.002) discard;
  acc.x *= 1.0 - 0.18 * uNight; o = acc;
}`

/** The program is large: asking early lets the driver work on it before the first face. */
export const askSitter = (g: Gfx) => g.program('leonardo:sitter', VS, FS)

/** Lays one sitter over the picture, which is kept in Lab. */
export function paintSitter(g: Gfx, into: Target, s: Sitting, key: readonly number[], night: number, age = 0) {
  const { gl } = g, { x, y, H, side } = s, low = s.bust > 0.5 ? Math.max(3.5, s.foot) : 1.95, far = s.bust > 0.5 ? 2.6 : 1.75, box = side > 0 ? [x - far * H, y - 1.12 * H, x + 2.7 * H, y + low * H] : [x - 2.7 * H, y - 1.12 * H, x + far * H, y + low * H]
  g.bind(into)
  gl.enable(gl.BLEND); gl.blendEquation(gl.FUNC_ADD); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
  askSitter(g).use({
    uBox: box, uAt: [x, y, H, side], uForm: [s.child ? 1 : 0, s.wide, s.bust, s.neckline], uA: s.a, uB: s.b, uEyes: s.eyes, uLids: [...s.lids, ...s.shut], uGaze: s.gaze, uFoot: s.foot, uMouth: s.mouth, uMid: s.mid.map((v) => v * 0.45), uNose: [...s.nose, 0, 0],
    uCut: [s.cut, s.end, s.cut > 0.5 ? -0.55 : 0.18, s.gap], uTint: [...s.tint, s.rot], uHair: s.hair, uDress: s.dress, uTrim: s.trim, uK: [key[0]! * 0.96, key[1]! * 0.72, 0.78], uUnit: 1000 / into.w, uSeed: s.seed % 9973, uNight: night, uAge: age,
  })
  gl.bindVertexArray(g.blank)
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
  gl.disable(gl.BLEND)
}
