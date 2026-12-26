/**
 * Rain in oil: the country under a storm. One heavy cloud stands over the place the visitor gave it, the whole sky darkens
 * toward it, and below hangs a curtain of water in which the distance is lost. Painted into the country, before anything stands there.
 */
import type { Gfx, Target } from '../../gl.ts'
import { COLOR, HEAD, NOISE } from '../../glsl/common.ts'
import type { PaintContext } from '../../style.ts'
import { SCENE_GLSL } from '../../fields.ts'
import type { Storm } from './storm.ts'

const TEMPEST_FS = `${HEAD}${NOISE}${COLOR}${SCENE_GLSL}
in vec2 uv; in vec2 p; out vec4 o;
uniform sampler2D uLand; uniform vec4 uStorm; uniform float uFoot, uFar, uSlope, uUnit; uniform vec3 uCloud, uRim, uVeil;
float fine(float size){ return smoothstep(0.30, 0.95, size / uUnit); }
float heap(vec2 w){ return 0.62 * fbm(w / vec2(150.0, 84.0), 4) + 0.38 * fbm(w / vec2(52.0, 34.0) + 5.0, 4); }
void main(){
  vec3 c = texture(uLand, uv).rgb; float mid = uStorm.x + uStorm.y * 0.5, wide = uStorm.y * 0.5, deep = max(uStorm.w - uStorm.z, 40.0), low = uStorm.w;
  float near = exp(-pow(abs(p.x - mid) / (wide * 1.5 + 90.0), 2.0)), sky = smoothstep(uFar + 26.0, uFar - 60.0, p.y);
  /* the light goes out of everything, most of all beside the storm; along the horizon a pale strip stays open */
  float strip = exp(-pow((p.y - uFar + 34.0) / 46.0, 2.0)) * (1.0 - 0.75 * near);
  c.x *= mix(mix(0.80, 0.60, near), mix(0.66, 0.46, near), sky) + 0.22 * strip; c.yz *= mix(0.84, 0.50, sky); c.yz += sky * vec2(-0.004, -0.012) * (1.0 - strip);
  /* a ceiling of cloud from edge to edge, and the great one under it */
  vec2 e = vec2((p.x - mid) / (wide * 1.16), (p.y - (uStorm.z + low) * 0.5) / (deep * 0.74));
  /* clouds cost the most here, so they are only worked out where one can be: h lies between 0 and 1, and beyond these bounds both are nothing */
  if (p.y < uStorm.z + deep * 0.9 + 75.0 || length(e) < 1.87) {
    vec2 w = p + 34.0 * (vec2(fbm(p / 120.0 + 3.0, 3), fbm(p / 120.0 + 9.0, 3)) - 0.5);
    float h = heap(w), lit = clamp(0.5 + 5.5 * (h - heap(w - uKey.xy * 13.0)), 0.0, 1.0), roof = smoothstep(uStorm.z + deep * 0.9, uStorm.z - 120.0, p.y + 150.0 * (h - 0.5));
    float form = smoothstep(1.24, 0.62, length(e) + 1.25 * (0.5 - h)), belly = smoothstep(uStorm.z - 10.0, low + 12.0, p.y);
    vec3 cloud = mix(uCloud, uRim, lit * mix(0.85, 0.16, belly) * (0.45 + 0.55 * smoothstep(0.35, 0.65, h)));
    c = mix(c, mix(uCloud, uRim, 0.20 + 0.45 * lit), 0.72 * roof); c = mix(c, cloud, 0.96 * form);
  }
  /* the curtain hangs slantwise, in broad shafts, and is torn at its lower edge; near the ground the water leaps up as mist */
  float x = p.x - uSlope * (p.y - low);
  if (abs(x - mid) < wide * 1.16 + 45.0 && p.y > low - 34.0) {
  float in_ = smoothstep(wide * 1.16, wide * 0.52, abs(x - mid) + 90.0 * (vnoise(vec2(x / 60.0, p.y / 210.0), 611u) - 0.5)), shaft = 0.62 * vnoise(vec2(x / 46.0, p.y / 420.0), 612u) + 0.38 * vnoise(vec2(x / 15.0, p.y / 260.0), 613u);
  float fall = in_ * smoothstep(low - 34.0, low + 22.0, p.y) * smoothstep(uFoot + 74.0, uFoot - 66.0, p.y + 120.0 * (shaft - 0.5) + 30.0 * (vnoise(vec2(x / 7.0, 3.0), 616u) - 0.5));
  c = mix(c, uVeil * vec3(mix(0.80, 1.05, smoothstep(0.22, 0.78, shaft)), 1.0, 1.0), clamp(fall * (0.66 + 0.42 * shaft), 0.0, 0.92));
  float thread = vnoise(vec2(x / 2.1, p.y / 74.0), 614u) * 0.6 + vnoise(vec2(x / 1.1, p.y / 41.0), 615u) * 0.4; c.x += fall * fine(1.3) * (0.060 * smoothstep(0.62, 0.86, thread) - 0.030 * smoothstep(0.42, 0.20, thread));
  float spray = in_ * exp(-pow((p.y - uFoot - 4.0) / 24.0, 2.0)) * (0.4 + 0.6 * fbm(p / vec2(44.0, 13.0), 3)); c = mix(c, uVeil * vec3(1.10, 1.0, 1.0), 0.46 * spray);
  }
  o = vec4(c, 1.0);
}`

export function drawStorm(g: Gfx, into: Target, land: Target, su: PaintContext['su'], s: Storm | null, far: number, night: number) {
  const n = s ? s.top.length : 1, mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / n, dim = 1 - 0.38 * night
  g.quad(g.pass('leonardo:tempest', TEMPEST_FS), into, {
    ...su, uLand: land.tex[0]!, uStorm: s ? [s.x, s.w, mean(s.top), mean(s.low)] : [300, 400, 100, 200], uFoot: s?.foot ?? 600, uFar: far, uSlope: -0.16, uUnit: 1000 / into.w,
    uCloud: [0.235 * dim, -0.004, -0.016], uRim: [0.60 * dim, 0.000, 0.004], uVeil: [0.385 * dim, -0.006, -0.012],
  })
}
