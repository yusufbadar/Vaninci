/**
 * A mountain the visitor drew, at the size of the picture. It stands nearer than any of the country's own, so it is the
 * clearest of them and the darkest in its shade. It is built of the same peaks as the Alps behind it (vista.ts), and its foot
 * stands in haze.
 */
import { SCENE_GLSL } from '../../fields.ts'
import type { Gfx, Target, Tex } from '../../gl.ts'
import { COLOR, HEAD, NOISE } from '../../glsl/common.ts'
import type { PaintContext } from '../../style.ts'
import { FACET, MOUNTAIN } from './vista.ts'

export const RIM = `/* how high the outline of mountain k stands at x (touches.ts writes 33 heights for each into the fifth row) */
float rim(int k, vec4 m, float x){ float t = clamp((x - m.x) / m.y * 32.0, 0.0, 31.999); int i = int(t), j = i + 1; vec4 a = texelFetch(uPart, ivec2(k * 9 + i / 4, 5), 0), b = texelFetch(uPart, ivec2(k * 9 + j / 4, 5), 0); return mix(a[i % 4], b[j % 4], fract(t)); }`

const ALPINE_FS = `${HEAD}${NOISE}${COLOR}${SCENE_GLSL}
in vec2 uv; in vec2 p; out vec4 o;
uniform sampler2D uLand, uPart; uniform vec4 uPeaks[24]; uniform int uPeakCount, uCount; uniform float uEdge[33], uUnit; uniform vec3 uAir, uDeep, uSnow, uMist, uSoil[2], uHue[28];
${FACET}
${RIM}
${MOUNTAIN}
/* one of those peaks, laid out as the far ones are, in large folds, and only then enlarged */
vec2 peak(vec2 q, float c, float H, float v, float st, vec4 h, float id, float way, float soft, uint s){ float by = min(1.0, 205.0 / H); return mountain(q * by, c * by, H * by, v, st, h, id, way, soft * by, s); }
/* Built of the same peaks as the country behind it. At the back stand its own summits and others up to the drawn outline, before them two lower rows, and
   mist lies between the rows. Between the tops the sky is seen: the outline is what holds them together, as a mantle holds its folds.
   x: light, y: 0 at the top of its row .. 1 at its foot, z: how near the row is, w: covered */
vec4 massif(vec2 q, int k_, vec4 m0, vec4 m1, float way){
  vec3 s0 = vec3(m1.yz, m0.z); float part = m1.x, all = max(s0.z - s0.y, 24.0), soft = 0.8 * max(uUnit, 0.7); vec4 r = vec4(0.5, 0.0, 0.0, 0.0); uint own = uint(int(s0.x)) * 17u;
  q += (vec2(vnoise(q / 23.0, 164u), vnoise(q / 23.0, 165u)) - 0.5) * 3.0 + (vec2(vnoise(q / 7.0, 166u), vnoise(q / 7.0, 167u)) - 0.5) * 1.6 + (vec2(vnoise(q / 2.3, 168u), vnoise(q / 2.3, 169u)) - 0.5) * 0.45;
  for (int row = 0; row < 3; row++) {
    float n = float(row), cell = all * (row == 0 ? 0.33 : row == 1 ? 0.31 : 0.21), k0 = floor(q.x / cell + 0.37 * n), over = 0.0, sum = 1e-4; vec2 m = vec2(0.0);
    for (int i = -2; i <= 2; i++) {
      float k = k0 + float(i); vec4 h = rnd4(uint(int(k) + 700) * 7919u + uint(row) * 131u + own);
      float c = (k - 0.37 * n + 0.5 + 0.62 * (h.x - 0.5)) * cell, tall = s0.z - rim(k_, m0, c), H = tall * (row == 0 ? 0.78 + 0.22 * h.y : row == 1 ? 0.40 + 0.30 * h.y : 0.20 + 0.22 * h.y); if (c < m0.x || c > m0.x + m0.y || tall < 0.10 * all || H < 9.0) continue;
      float v = (q.y - s0.z + H) / H; if (v < -0.12) continue;
      vec2 a = peak(q, c, H, v, clamp((row == 0 ? 0.86 : 0.80) * cell / H, 0.50, 1.5), h, k * 3.71 + 0.37 + 7.0 * n, way, soft, 181u + uint(row) * 20u); float g = a.x * exp(9.0 * h.w); m += g * vec2(a.y, max(v, 0.0)); sum += g; over = max(over, a.x);
    }
    if (row == 0) for (int i = 0; i < uPeakCount; i++) {
      vec4 t = uPeaks[i]; if (abs(t.w - part) > 0.5) continue; float H = max(t.z - t.y, 24.0), v = (q.y - t.y) / H; if (v < -0.12) continue;
      vec2 a = peak(q, t.x, H, v, 0.72, rnd4(uint(int(t.x)) + 41u), t.x * 0.0371, way, soft, 181u); float g = a.x * exp(9.5); m += g * vec2(a.y, max(v, 0.0)); sum += g; over = max(over, a.x);
    }
    if (over > 0.0) { m /= sum; r = vec4(mix(r.xyz, vec3(m, n / 2.0), over), max(r.w, over)); }
  }
  return r;
}
void main(){
  vec3 land = texture(uLand, uv).rgb; float way = uKey.x > 0.0 ? -1.0 : 1.0;
  for (int k_ = 0; k_ < uCount; k_++) {
    vec4 m0 = texelFetch(uPart, ivec2(2 * k_, 4), 0), m1 = texelFetch(uPart, ivec2(2 * k_ + 1, 4), 0); if (m0.w > 2.5 || p.x < m0.x - 1.4 * (m0.z - m1.z) || p.x > m0.x + m0.y + 1.4 * (m0.z - m1.z) || p.y > m0.z + 1.0 || p.y < m1.z - 20.0) continue;
    float H = max(m0.z - m1.z, 24.0), down = clamp((p.y - m1.z) / H, 0.0, 1.0), at_ = clamp(p.x / 1000.0 * 32.0, 0.0, 31.999);
    /* our own ground rises before its foot: a dark brown line against the mist, as everywhere in his pictures. It is the edge of the bank itself (1), a swell of the meadow if it stands farther in front (0), or the level line of the water (2) */
    float bank = m0.w > 1.5 ? m0.z - 0.02 * H : m0.w > 0.5 ? mix(uEdge[int(at_)], uEdge[int(at_) + 1], smoothstep(0.0, 1.0, fract(at_))) + 7.0 : m0.z - H * (0.03 + 0.10 * vnoise(vec2(p.x / 150.0, 3.0), 178u) + 0.03 * vnoise(vec2(p.x / 41.0, 7.0), 179u));
    if (m0.w < 1.5) bank -= 3.5 * vnoise(vec2(p.x / 11.0, 1.0), 180u) + 2.0 * vnoise(vec2(p.x / 3.7, 2.0), 180u); if (p.y > bank + 1.0) continue; vec4 z_ = massif(p, k_, m0, m1, way); if (z_.w < 0.004) continue;
    /* so near, every face still has its grain and its cracks */
    float a = z_.w * smoothstep(1.0, -1.0, p.y - bank), close = smoothstep(1.7, 0.7, uUnit), l = z_.x + 0.095 * facet(p / vec2(8.0, 10.0) + m1.y, 152u, way, 150.0) + close * 0.06 * facet(p / vec2(3.4, 4.4) + m1.y, 153u, way, 110.0) + 0.05 * (fbm(p / 3.4 + 3.0, 2) - 0.5); l = clamp(1.18 * (l - 0.5) + 0.48, 0.0, 1.0); l = mix(l, l * l * (3.0 - 2.0 * l), 0.8);
    float own = m1.w > 1.5 ? 1.0 : 0.0, close_ = m0.w < 0.5 ? smoothstep(300.0, 130.0, H) : 0.0, veil = 0.22 * (fbm(p / vec2(120.0, 30.0) + 4.0, 4) - 0.5); vec3 c = uHue[k_];
    /* slate in the shade, pale stone in the light, warmer toward us; a colour the visitor chose stays in both */
    vec2 hue = c.yz * min(1.0, 0.062 / max(length(c.yz), 1e-3)); vec3 low = mix(vec3(min(c.x * 0.52, 0.31), hue * 0.90), uDeep * vec3(0.80, 1.0, 1.0), mix(0.45, 0.15, own)), pale = vec3(mix(clamp(c.x + 0.16, 0.66, 0.74), clamp(c.x + 0.10, 0.50, 0.58), uNight), hue * mix(0.25, 0.85, own) + mix(vec2(0.004, 0.030), vec2(0.0, 0.008), max(uNight, own)));
    float soil = 0.80 * close_ * (1.0 - 0.75 * own) * (1.0 - 0.6 * uNight); low = mix(low, uSoil[0], soil); pale = mix(pale, uSoil[1] + vec3(0.16, 0.0, 0.0), soil); low.yz = mix(low.yz, vec2(0.008, 0.022), 0.45 * smoothstep(0.35, 0.95, down) * (1.0 - own));
    vec3 k = mix(low, pale, l);
    /* snow lies where the rock looks up, thick at the top and in tongues below */
    if (mod(m1.w, 2.0) > 0.5) { float lie = smoothstep(-0.05, 0.05, 0.46 - down + 0.34 * (l - 0.5) + 0.34 * (fbm(p / (H * 0.12) + 9.0, 4) - 0.5)); k = mix(k, mix(mix(uDeep, uAir, 0.55), uSnow, smoothstep(0.10, 0.75, l)), lie * 0.92); }
    k = mix(k, uMist, 0.72 * smoothstep(0.40, 1.02, z_.y + 1.2 * veil) * (1.0 - z_.z) * (1.0 - 0.7 * close_) * (1.0 - 0.4 * uNight)); /* in the valleys between the rows */
    /* the air: a breath at the top, and at the foot so much that the rock is lost in it before our own ground begins */
    float reach = m0.w < 0.5 ? 0.45 : 0.94; k = mix(k, uAir, 0.10 * (1.0 - close_)); k = mix(k, uMist, reach * smoothstep(0.58, 1.02, down + veil) * (1.0 - 0.7 * close_) * (1.0 - 0.45 * uNight));
    /* no mountain ends in a cut: above our bank the rock goes over into the mist that lies there, here sooner and there later, and the water or land behind shows through */
    float near = (bank - p.y) / H + 0.55 * veil + 0.05 * (vnoise(vec2(p.x / 37.0, 5.0), 183u) - 0.5); if (m0.w > 0.5) k = mix(k, uMist, 0.75 * smoothstep(0.24, 0.03, near) * (1.0 - 0.45 * uNight));
    land = mix(land, k, a * (m0.w < 0.5 ? 1.0 - smoothstep(0.90, 1.0, down + 0.5 * veil) : 1.0 - 0.94 * smoothstep(0.13, 0.005, near)));
  }
  o = vec4(land, 1.0);
}`

/** The country with the drawn mountains in it. */
export function drawAlps(g: Gfx, into: Target, land: Target, part: Tex, su: PaintContext['su'], u: { peaks: Float32Array; peakCount: number; hues: Float32Array; count: number; edge: Float32Array; air: number[]; deep: number[]; snow: number[]; mist: number[]; soil: number[] }) {
  g.quad(g.pass('leonardo:alpine', ALPINE_FS), into, { ...su, uLand: land.tex[0]!, uPart: part, uPeaks: u.peaks, uPeakCount: u.peakCount, uHue: u.hues, uCount: u.count, uEdge: u.edge, uUnit: 1000 / into.w, uAir: u.air, uDeep: u.deep, uSnow: u.snow, uMist: u.mist, uSoil: u.soil })
}
