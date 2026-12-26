/**
 * His hand: a stroke pipeline of its own, because the kit's fades like glass and his must run dry like paint.
 *
 * As in the kit, a stroke is planned once in a fragment pass and then unrolled into a ribbon that bends with the
 * flow. New here: the footprint stores how much paint each bristle carries, and `dry` is the level below which it
 * no longer reaches the canvas. One number therefore takes a stroke from full, through broken, to gone, with every
 * pixel still opaque. Dabs laid by hand from the CPU (haloes, reflections, poppies) share the same shader.
 */
import type { Fields, SceneUniforms } from '../../fields.ts'
import { SCENE_GLSL } from '../../fields.ts'
import type { Gfx, Program, Target, Tex, Uniforms } from '../../gl.ts'
import { rng } from '../../color.ts'
import { BOARD_H, BOARD_W, Material, type Composition } from '../../types.ts'
import { COLOR, DIR, HEAD, NOISE } from '../../glsl/common.ts'
import { SKY_ALONE } from './currents.ts'

/** [first, count] in the set below */
export const Foot = { bristle: [0, 6], dab: [6, 3], line: [9, 2], pen: [11, 3], butter: [14, 5], pat: [19, 3] } as const
export const FOOTPRINTS = 22

/** r: paint on the bristles (coverage for `line` and `pen`), g: height, b: which loaded colour shows, a: wet paint dragged up from below, or how clear diluted ink dries. */
export const FOOTPRINT_GLSL = /* glsl */ `
vec4 brush(vec2 uv, int layer){
  uint s = uint(layer) * 37u + 5u; vec4 r = rnd4(s), z = rnd4(s + 400u); float u = uv.x, v = uv.y * 2.0 - 1.0;
  bool dab = layer >= 6 && layer < 9, line = layer == 9 || layer == 10, pen = layer >= 11 && layer < 14, fat = layer >= 14 && layer < 19, pat = layer >= 19;
  /* All noise is asked for in two loops: a driver writes out every call it meets, and thirty of them took it a third longer to build this. The
     loops end by the layer, though that never changes a thing, or it would write them out as well.
     a, along the stroke: 0 1 its middle, 2 3 its width, 4 how buttery the paint is, 5 to 7 where the three grooves wander, 8 to 10 where they show */
  vec4 k[3]; for (int i = 0; i < 3; i++) k[i] = rnd4(s + 900u + uint(i));
  float a[11]; for (int i = 0; i < min(11, layer + 11); i++) {
    vec2 f = i == 0 ? vec2(1.4, r.x * 9.0) : i == 1 ? vec2(4.0, 0.0) : i == 2 ? vec2(pat ? 2.0 : line ? 3.0 : pen ? 4.0 : 2.6, 0.0) : i == 3 ? vec2(9.0, 0.0) : i == 4 ? vec2(3.0, 70.0) : i < 8 ? vec2(2.0, k[i - 5].z * 20.0) : vec2(3.0, k[i - 8].w * 30.0);
    a[i] = n1(u * f.x + f.y, s + (i == 1 ? 1u : i == 2 ? 2u : i == 3 ? 12u : i == 4 ? 10u : i > 7 ? 11u : 0u));
  }
  /* a hand is never straight: the middle wanders, the width swells and gives */
  float mid = (dab ? 0.10 : 0.22) * (a[0] - 0.5) + 0.07 * (a[1] - 0.5);
  float w = 0.84 - 0.16 * a[2] - 0.06 * a[3] - (dab ? 0.0 : 0.42 * r.y * smoothstep(0.45, 1.0, u) + 0.30 * r.z * (1.0 - smoothstep(0.0, 0.3, u)));
  if (dab) w *= sqrt(max(1.0 - pow(abs(u * 1.96 - 0.98), 2.6), 0.0)) + 0.02;
  /* he pressed, pulled and turned out of the stroke: full at the start, a tail that leaves along one side */
  if (fat) { w = 0.92 - 0.10 * a[2] - mix(0.10, 0.70, r.y) * smoothstep(0.30, 1.0, u) - mix(0.04, 0.46, r.z) * (1.0 - smoothstep(0.0, 0.34, u)); mid = (z.y < 0.5 ? -1.0 : 1.0) * (0.35 + 0.65 * z.z) * (0.92 - w); }
  if (pat) { w = 0.95 - 0.10 * a[2] - 0.16 * r.y * smoothstep(0.7, 1.0, u); mid *= 0.35; }
  if (line) w = (0.92 - 0.14 * a[2]) * (0.50 + 0.50 * pow(sin(PI * clamp(u * 0.94 + 0.05, 0.0, 1.0)), 0.55));
  if (pen) w = (0.86 - 0.16 * a[2]) * (layer == 11 ? mix(0.55, 1.0, smoothstep(0.0, 0.5, u)) : layer == 12 ? mix(1.0, 0.45, smoothstep(0.4, 1.0, u)) : 1.0) * sqrt(max(1.0 - pow(abs(u * 2.0 - 1.0), mix(4.0, 14.0, r.w)), 0.0)) + 0.001; /* a cut reed leaves round ends */
  float q = (v - mid * (pen ? 0.4 : 1.0)) / w;
  /* b, across it: 0 1 2 the hairs, coarse to fine, 3 the edge, 4 what stands up along it, 5 the lip, 6 the second colour, 7 scratches, or paint from below */
  float far = q > 0.0 ? 40.0 : 0.0, b[8]; for (int i = 0; i < min(8, layer + 8); i++) {
    uint g = s + (i < 3 ? uint(i) + 3u : i == 3 ? 9u : i == 4 ? (pat || fat ? 22u : 6u) : i == 5 ? 7u : i == 6 ? 8u : pat ? 5u : fat ? 23u : 13u);
    vec2 x = i == 0 ? vec2(u * 1.3, q * 3.4 + 20.0) : i == 1 ? vec2(u * 2.0 + b[0], q * 9.0 + 40.0) : i == 2 ? vec2(u * 4.0, q * 25.0 + 80.0)
      : i == 3 ? vec2(u * (pat ? 9.0 : 7.0) + far, float(g) * 1.7) : i == 4 ? vec2(u * (pen ? 22.0 : pat ? 4.0 : fat ? 5.0 : 6.0) + (pen ? 0.0 : pat || fat ? far : far * 0.75), float(g) * 1.7) : i == 5 ? vec2(q * 2.5 + 50.0, float(g) * 1.7)
      : i == 6 ? vec2(u * (fat ? 0.9 : 0.8) + (fat ? 0.0 : 4.0), q * (fat ? 1.9 : 2.6) + z.x * 6.0 + 60.0) : pat ? vec2(u * 1.8, q * 24.0 + 80.0) : fat ? vec2(u * 1.2 + 3.0, q * 5.0 + 70.0) : vec2(u * 1.1 + 9.0, q * 6.5 + 120.0);
    b[i] = vnoise(x, g);
  }
  float t1 = b[0], t2 = b[1], t3 = b[2], hair = 0.46 * t1 + 0.32 * t2 + 0.22 * t3;
  if (pen) {
    float edge = 1.0 - smoothstep(0.80, 1.0, abs(q) + 0.10 * (b[4] - 0.5)), cap = smoothstep(0.0, 0.03, u - 0.02 * q * q) * (1.0 - smoothstep(0.955, 0.985, u + 0.02 * q * q));
    /* ink gathers where the nib rests and along the wet edge */
    float pool = 0.55 * smoothstep(0.55, 0.92, abs(q)) + 0.75 * smoothstep(0.66, 0.92, u) * r.x + 0.35 * (1.0 - smoothstep(0.0, 0.12, u)) + 0.40 * (t1 - 0.5);
    return vec4(edge * cap * (0.86 + 0.14 * t2), 0.2, clamp(pool, 0.0, 1.0), 1.0 - 0.80 * clamp(pool, 0.0, 1.0));
  }
  if (pat) { /* a flat brush drawn once over a wall: the paint lies smooth as enamel, scratched by the hairs; what they pushed aside stands up at the edges and the end, sharp as a fold */
    float body = 1.0 - smoothstep(0.88, 0.99, abs(q) + 0.18 * (b[3] - 0.5) + 0.06 * (t3 - 0.5));
    float leave = 0.975 - 0.08 * r.w * t2 - 0.07 * q * q, load = body * smoothstep(0.0, 0.03, u - 0.04 * q * q - 0.02 * t2) * (1.0 - smoothstep(leave - 0.03, leave, u)) * (0.84 + 0.16 * t1);
    float fold = exp(-pow((abs(q) - 0.85) / 0.055, 2.0)) * smoothstep(0.38, 0.72, b[4]), lip = smoothstep(leave - 0.10, leave - 0.05, u) * smoothstep(0.30, 0.65, t2), hairs = smoothstep(0.40, 0.80, b[7]) * (0.35 + 0.65 * t1);
    return vec4(load, clamp(0.12 + 0.44 * hairs + 0.85 * fold + 0.80 * lip, 0.0, 1.0) * smoothstep(0.03, 0.30, load), clamp(1.3 * (t1 - 0.25), 0.0, 1.0), 0.0);
  }
  if (fat) { /* stiff paint off a loaded flat brush: the body lies flat and scratched, what the hairs pushed aside stands up along the edges and where the brush was lifted */
    float body = 1.0 - smoothstep(0.80, 1.0, abs(q) + 0.34 * (t2 - 0.5) * smoothstep(0.1, 0.9, u) + 0.20 * (b[3] - 0.5));
    float head = smoothstep(0.0, 0.07, u - 0.05 * q * q - 0.05 * t2), leave = 0.96 - 0.30 * r.w * t2 - 0.05 * q * q, tail = 1.0 - smoothstep(leave - 0.10, leave, u), dryer = smoothstep(0.45, 1.0, u);
    float scratch = b[7], high = q > 0.0 ? r.x : 1.0 - r.x;
    float edge = exp(-pow((abs(q) - 0.80) / 0.14, 2.0)) * (0.20 + 0.80 * smoothstep(0.35, 0.75, high)) * (0.35 + 0.65 * b[4]), lip = smoothstep(leave - 0.26, leave - 0.10, u) * smoothstep(0.25, 0.7, t1);
    float load = body * head * tail * clamp(0.96 - dryer * (0.25 + 0.75 * (1.0 - scratch)) * 0.75 + 0.10 * (t1 - 0.5), 0.0, 1.0);
    return vec4(load, clamp(0.32 + 0.34 * (smoothstep(0.25, 0.75, scratch) - 0.5) + 0.12 * (t3 - 0.5) + 0.58 * edge + 0.42 * lip, 0.0, 1.0) * smoothstep(0.03, 0.45, load), clamp(0.70 * smoothstep(0.42, 0.75, b[6]) + 0.40 * (scratch - 0.3), 0.0, 1.0), smoothstep(0.60, 0.85, scratch) * (0.35 + 0.45 * dryer));
  }
  /* the ends are torn hair by hair, the sides run in and out */
  float side = 1.0 - smoothstep(0.62, 1.02, abs(q) + 0.40 * (t2 - 0.5) + 0.22 * (b[3] - 0.5));
  float start = smoothstep(0.0, dab ? 0.12 : 0.05, u - 0.07 * t2 - 0.03 * q * q);
  float stop = 0.99 - (dab ? 0.04 : 0.10 + 0.26 * r.w) * smoothstep(0.25, 0.85, t2) - 0.05 * q * q, end = 1.0 - smoothstep(stop - 0.14, stop, u);
  float load = side * start * end * clamp(0.70 + 1.10 * (hair - 0.5) + 0.26 * (0.65 - u), 0.0, 1.0);
  /* paint is pushed to the sides and piled where the brush stopped; the hairs leave a few deep grooves and many faint ones */
  float rim = smoothstep(0.42, 0.76, abs(q)) * (1.0 - smoothstep(0.80, 1.02, abs(q))) * smoothstep(0.30, 0.75, b[4]);
  float lip = smoothstep(stop - 0.22, stop - 0.08, u) * smoothstep(0.25, 0.7, t1 * 0.6 + 0.4 * b[5]), butter = a[4];
  float cut = 0.0; for (int i = 0; i < 3; i++) cut += (1.0 - smoothstep(0.0, 0.05 + 0.04 * k[i].y, abs(q - (k[i].x * 1.5 - 0.75) - 0.14 * (a[5 + i] - 0.5)))) * smoothstep(0.45, 0.6, a[8 + i]);
  float high = clamp(0.40 + 0.56 * (smoothstep(0.22, 0.78, t1) - 0.5) + mix(0.66, 0.26, butter) * (t2 * 0.6 + t3 * 0.4 - 0.5) + 0.36 * rim + 0.50 * lip - 0.30 * cut, 0.0, 1.0) * smoothstep(0.03, 0.40, load);
  float streak = 0.80 * smoothstep(0.40, 0.74, b[6]) + 0.42 * (t3 - 0.2) * t2 * 2.0;
  float drag = smoothstep(0.50, 0.78, b[7] + 0.20 * (u - 0.4)) * (0.5 + 0.5 * t3);
  if (line) { load = side * smoothstep(0.0, 0.03, u - 0.03 * t2) * (1.0 - smoothstep(0.86 - 0.12 * t2, 1.0 - 0.04 * t2, u)) * clamp(0.62 + 0.8 * (hair - 0.35) + 0.2 * (0.6 - u), 0.0, 1.0); drag *= 0.5; }
  return vec4(load, high, clamp(streak, 0.0, 1.0), drag);
}`

const PLAN_COLS = 256
const PLAN_ROWS = 224

/** The style's GLSL defines `void hand(inout Stroke s, Field f, vec4 r0, vec4 r1)`, run once per stroke. */
const STROKE_GLSL = /* glsl */ `
struct Field { vec2 p, cell, dir; vec3 lab, n; float conf, h, bulge, detail, glow, air; int mat; };
struct Stroke { vec2 p; float len, wid, turn, bend, follow; vec3 lab, lab2; float dry, soft, height, foot, wet; bool clip; };
vec2 flowAt(vec2 q){ return half_(textureLod(uFlow, q / BOARD, 0.0).xy); }
vec4 idAt(vec2 q){ return texelFetch(uIds, ivec2(clamp(q, vec2(0.0), BOARD - 1.0)), 0); }
/* light on the volume against a flat surface: 0 flat, + toward the light, - in shade */
float lit(vec3 n){ return dot(n, uKey) - uKey.z; }
float pick(ivec2 range, float r){ return float(range.x) + floor(r * float(range.y) * 0.999); }
/* Noise combed along the flow: strokes in one lane share a tone, the lane beside it has another. -1..1 */
float comb(vec2 p, float across, float along, uint s){
  float v = vnoise(p / across, s), n = 1.0; vec2 d0 = flowAt(p);
  for (int side = 0; side < 2; side++) {
    vec2 q = p, d = side == 0 ? d0 : -d0;
    for (int i = 0; i < 4; i++) { q += d * along; vec2 e = flowAt(q); d = dot(e, d) < 0.0 ? -e : e; float w = 1.0 - 0.18 * float(i); v += w * vnoise(q / across, s); n += w; }
  }
  return clamp((v / n - 0.5) * 4.6, -1.0, 1.0);
}
/* He mixes a colour, lays six or ten strokes with it and mixes the next: strokes that lie together share one brushful. */
vec4 brushful(vec2 p, vec2 size, vec2 loose, uint s){
  vec2 q = floor(p / size + 0.9 * vec2(vnoise(p / 37.0, s + 1u), vnoise(p / 37.0, s + 2u)) + 0.4 * (loose - 0.5)) + 64.0;
  return rnd4(uint(q.x) * 1973u + uint(q.y) * 9277u + s * 101u);
}
/* sky, cloud and halo are one air: strokes cross between them, but never into a house */
float part(vec2 q){ vec4 id = idAt(q); return id.r * 255.0 < 3.5 ? 0.0 : id.g; }
/* the map of colours is softer than the map of shapes: near an edge ask a little further inside, or half a jacket lies on the wall */
vec2 inward(vec2 q, float r){ float me = part(q); vec2 v = vec2(0.0); for (int i = 0; i < 8; i++) { float a = 0.785398 * float(i); vec2 d = vec2(cos(a), sin(a)); if (abs(part(q + d * r) - me) > 0.002) v -= d; } return dot(v, v) < 0.01 ? q : q + normalize(v) * r; }
/* A stroke runs from its middle both ways along the flow; "end" gets its two ends, seen from the middle. One that comes to
   the edge of its shape is not sawn off there: he would have made it shorter. "over" is how far it may run across, below 0
   nothing stops it. "reach": with an edge this close ahead he goes on up to it, or the last strip before every outline stays thin. */
float trace(Stroke s, vec2 dir, float over, float reach, out vec2 end[2]){
  float h = 0.5 * s.len, ds = h / 4.0, total = 0.0, me = over < 0.0 ? 0.0 : part(s.p);
  for (int k = 0; k < 2; k++) {
    float way = k == 0 ? 1.0 : -1.0, r = 0.0; vec2 q = s.p, e = dir * way; /* e: the way without the stroke's own bend */
    for (int i = 0; i < 4; i++) {
      float bent = way * s.bend * (float(i) + 0.5) * 0.125; vec2 d = rot(e, bent), n = rot(flowAt(q + d * ds * 0.5), s.turn); e = normalize(mix(e, dot(n, e) < 0.0 ? -n : n, s.follow) + 1e-5); d = rot(e, bent);
      if (over < 0.0 || abs(part(q + d * ds) - me) < 0.002) { q += d * ds; r += ds; continue; }
      /* close in on the edge, so that a stroke drifting toward it shortens smoothly */
      for (float w = ds * 0.5; w > 0.4; w *= 0.5) if (abs(part(q + d * w) - me) < 0.002) { q += d * w; r += w; }
      break;
    }
    float room = h - r;
    if (reach > 0.0) { if (room > 0.01) room = over; else for (int i = 1; i <= 5; i++) if (abs(part(q + e * reach * float(i) / 5.0) - me) > 0.002) {
      float w = reach * (float(i) - 1.0) / 5.0; for (float t = reach / 10.0; t > 0.5; t *= 0.5) if (abs(part(q + e * (w + t)) - me) < 0.002) w += t;
      /* the further off the edge, the less of the way: a stroke that drifts toward it grows and never leaps */
      float g = 1.0 - smoothstep(0.6, 1.0, w / reach); q += e * w * g; r += w * g; room = over * g; break; } }
    if (over > 0.0) { float more = min(over, room); q += rot(e, way * s.bend * 0.44) * more; r += more; }
    end[k] = q - s.p; total += r;
  }
  return total;
}
`
/** Which cell of the grid a stroke belongs to: all cells in an order that shows no rows, or only the picked ones, in that same order. */
const CELL_GLSL = /* glsl */ `
uniform ivec2 uGrid; uniform uint uStride, uSalt; uniform int uPicked; uniform sampler2D uPick;
uint cellOf(int i){
  if (uPicked < 0) return (uint(i) * uStride + uSalt) % uint(uGrid.x * uGrid.y);
  ivec2 b = ivec2(texelFetch(uPick, ivec2(i % ${PLAN_COLS}, i / ${PLAN_COLS}), 0).rg * 255.0 + 0.5); return uint(b.x + b.y * 256);
}`
const planFS = (hand: string) => `${HEAD}${NOISE}${COLOR}${DIR}${SCENE_GLSL}
uniform sampler2D uAlbedo, uFlow, uForm, uGuide, uIds;
uniform vec2 uSize; uniform float uJitter, uLod, uZoom; uniform int uPass, uRow;
${CELL_GLSL}
layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2; layout(location=3) out vec4 o3;
${STROKE_GLSL}
${hand}
void main(){
  ivec2 at = ivec2(gl_FragCoord.xy); int inst = (at.y - uRow) * ${PLAN_COLS} + at.x;
  o0 = o1 = o2 = o3 = vec4(0.0); if (inst >= (uPicked < 0 ? uGrid.x * uGrid.y : uPicked)) return;
  uint n = cellOf(inst), key = n * 3u + uSalt * 7919u; vec4 r0 = rnd4(key), r1 = rnd4(key ^ 0x5bd1e995u);
  vec2 cell = (vec2(float(n % uint(uGrid.x)), float(n / uint(uGrid.x))) + 0.5) / vec2(uGrid) * BOARD;
  Field f; f.cell = cell; f.p = cell + (r0.xy - 0.5) * uJitter / vec2(uGrid) * BOARD; vec2 q = clamp(f.p, vec2(0.0), BOARD) / BOARD;
  vec4 id = idAt(f.p), fl = textureLod(uFlow, q, 0.0), fo = textureLod(uForm, q, 0.0);
  f.mat = int(id.r * 255.0 + 0.5); f.glow = id.a; f.lab = toLab(textureLod(uAlbedo, clamp(inward(f.p, 5.0), vec2(0.0), BOARD) / BOARD, uLod).rgb); f.dir = half_(fl.xy); f.conf = fl.z; f.air = max(fl.w - 1.0, 0.0);
  f.n = vec3(fo.xy, sqrt(max(1.0 - dot(fo.xy, fo.xy), 0.02))); f.h = fo.z; f.bulge = fo.w; f.detail = textureLod(uGuide, q, 0.0).a;
  Stroke s; s.p = f.p; s.len = uSize.x; s.wid = uSize.y; s.turn = 0.0; s.bend = 0.0; s.follow = 1.0; s.lab = s.lab2 = f.lab; s.dry = 0.12; s.soft = 0.25; s.height = 1.0; s.foot = 0.0; s.wet = 0.0; s.clip = false;
  hand(s, f, r0, r1);
  if (s.dry > 0.97 || s.len < 0.4 || s.wid < 0.2) return;
  /* a brush has a round tip: where the air meets a thing it goes over the edge by a quarter of its width, or bare ground would follow every outline */
  float over = !s.clip ? -1.0 : f.mat == 5 || f.mat == 6 ? 5.0 : f.mat <= 3 && f.mat > 0 ? 0.8 + 0.25 * s.wid : 0.8;
  vec2 dir = rot(flowAt(s.p), s.turn), end[2]; float run = trace(s, dir, over, s.clip && f.mat <= 3 && f.mat > 0 ? 21.0 : 0.0, end); if (run < 2.0) return;
  /* where a stroke has no room he took the tip of the brush; about every third is laid the other way round */
  s.wid = min(s.wid, max(1.8, 0.45 * run)); if (r1.w < 0.35) { dir = -dir; vec2 e = end[0]; end[0] = end[1]; end[1] = e; }
  o0 = vec4(s.p - cell, end[0]); o1 = vec4(end[1], atan(dir.y, dir.x), r0.w < 0.5 ? -s.wid : s.wid); o2 = vec4(fromLab(s.lab), s.dry);
  /* sixteen numbers must do: height rides on softness, red on green */
  vec3 two = fromLab(s.lab2); o3 = vec4(s.foot + min(s.wet, 0.96), floor(min(s.height, 3.0) * 20.0 + 0.5) + min(s.soft, 0.9), floor(two.r * 31.0 + r0.x * 0.999) * 64.0 + floor(two.g * 63.0 + 0.5), two.b);
}`

/** threads across one tile of linen */
const THREADS = 96

/** Coarse linen, one thread about 1.3 units: high on the crown of a thread, 0 in the holes; every crossing sits a little differently. */
export const LINEN = /* glsl */ `
uniform sampler2D uLinen;
vec2 threads(vec2 q){ return (q + 0.7 * sin(q.yx * vec2(0.043, 0.051))) / ${(THREADS * 1.3).toFixed(1)}; }
float linen(vec2 q){ return texture(uLinen, threads(q)).r; }
float linen(vec2 q, float lod){ return textureLod(uLinen, threads(q), lod).r; }`

/** The weave, drawn once into a tile that repeats. */
function weave(g: Gfx): Tex {
  const per = 4, n = THREADS * per, px = new Uint8Array(n * n), rnd = rng(7), knot = Float32Array.from({ length: THREADS * THREADS }, rnd)
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const cx = Math.floor(x / per), cy = Math.floor(y / per), fx = Math.abs(((x + 0.5) / per) % 1 - 0.5) * 2, fy = Math.abs(((y + 0.5) / per) % 1 - 0.5) * 2, [along, across] = (cx + cy) & 1 ? [fx * fx, fy * fy] : [fy * fy, fx * fx]
    px[y * n + x] = 255 * (1 - across * 0.9) * (1 - along * along * 0.7) * (0.55 + 0.45 * knot[cy * THREADS + cx]!)
  }
  const t = g.texture(n, n, 'r8', { repeat: true, mips: true, data: px })
  g.mips(t)
  return t
}

/** A starved brush touches only the crowns of the threads: `load` is weighed against the linen, pixel by pixel. */
const INK_FS = `${HEAD}${LINEN}
in vec2 vUv; flat in vec3 vA, vB; flat in vec4 vP; /* footprint + wetness, dry, height, soft */
uniform sampler2DArray uBrush; uniform float uUnit, uTooth, uPile, uFar;
layout(location=0) out vec4 oC; layout(location=1) out vec4 oH;
void main(){
  vec4 b = texture(uBrush, vec3(vUv, floor(vP.x))); float load = b.r, edge = fwidth(load); if (load < 0.01) discard;
  /* where the brush is full the cloth has no say, and need not be asked */
  if (load < vP.y + vP.w + 0.25 && uTooth > 0.0) load += uTooth * (linen(gl_FragCoord.xy * uUnit, uFar) - 0.50) * smoothstep(0.0, 0.2, load);
  /* an edge is never sharper than one pixel */
  float a = smoothstep(vP.y, vP.y + max(vP.w, 0.9 * edge), load) * (1.0 - fract(vP.x) * b.a); if (a < 0.02) discard;
  oC = vec4(mix(vA, vB, b.b) * a, a);
  /* oil piles up: a stroke adds its own body and scrapes away only a third of what lay there; ink replaces */
  vec2 h = vec2(vP.z * b.g, min(vP.z * 2.6, 1.0)) * a; oH = uPile > 0.0 ? vec4(h * vec2(0.66, 0.85), 0.0, a * 0.30) : vec4(h * 0.85, 0.0, a * 0.85);
}`

/** The plan has walked each stroke already; what is left here is two arcs that meet in its middle. */
const RIBBON_VS = `${HEAD}
uniform sampler2D uPlan0, uPlan1, uPlan2, uPlan3; uniform int uSeg, uRow;
${CELL_GLSL}
out vec2 vUv; flat out vec3 vA, vB; flat out vec4 vP;
void main(){
  ivec2 at = ivec2(gl_InstanceID % ${PLAN_COLS}, uRow + gl_InstanceID / ${PLAN_COLS});
  vec4 b = texelFetch(uPlan1, at, 0); if (b.w == 0.0) { gl_Position = vec4(3.0); return; }
  vec4 a = texelFetch(uPlan0, at, 0), c = texelFetch(uPlan2, at, 0), e = texelFetch(uPlan3, at, 0); uint n = cellOf(gl_InstanceID);
  vec2 q = (vec2(float(n % uint(uGrid.x)), float(n / uint(uGrid.x))) + 0.5) / vec2(uGrid) * BOARD + a.xy;
  float u = float(gl_VertexID >> 1) / float(uSeg), side = float(gl_VertexID & 1) * 2.0 - 1.0, fore = length(a.zw) + 1e-3, back = length(b.xy) + 1e-3, k = u * (fore + back) - back, way = k < 0.0 ? -1.0 : 1.0;
  vec2 end = k < 0.0 ? b.xy : a.zw, d = vec2(cos(b.z), sin(b.z)) * way * (k < 0.0 ? back : fore), bow = end - d; float t = abs(k) / (k < 0.0 ? back : fore);
  vec2 along = normalize(d + 2.0 * t * bow) * way; q += t * d + t * t * bow + vec2(-along.y, along.x) * side * abs(b.w) * 0.5;
  vUv = vec2(u, (b.w < 0.0 ? -side : side) * 0.5 + 0.5); vA = c.rgb; vB = vec3(floor(e.z / 64.0) / 31.0, mod(e.z, 64.0) / 63.0, e.w); vP = vec4(e.x, c.a, floor(e.y) / 20.0, fract(e.y));
  gl_Position = vec4(q / BOARD * 2.0 - 1.0, 0.0, 1.0);
}`

/**
 * One dab laid by hand. Dabs with a spin circle (cx, cy) while the picture is alive; `on` names the ground they
 * may fall on: 0 anything, 1 air, 2 water, 3 land, 4 air or a sky the visitor painted; 10 more marks a dab that is still arriving.
 */
const DAB_VS = `${HEAD}
layout(location=0) in vec4 aAt;    /* x, y, angle, bend */
layout(location=1) in vec4 aSize;  /* length, width, footprint, dry */
layout(location=2) in vec4 aInk;   /* colour, height */
layout(location=3) in vec4 aInk2;  /* second colour, soft */
layout(location=4) in vec4 aLife;  /* cx, cy, spin, phase */
layout(location=5) in float aOn;
uniform sampler2D uIds; uniform float uTime, uZoom, uGrow; uniform int uSeg;
out vec2 vUv; flat out vec3 vA, vB; flat out vec4 vP;
int matAt(vec2 q){ return int(texelFetch(uIds, ivec2(clamp(q, vec2(0.0), BOARD - 1.0)), 0).r * 255.0 + 0.5); }
void main(){
  float turn = aLife.z * uTime, cs = cos(turn), sn = sin(turn); vec2 q = aLife.xy + mat2(cs, sn, -sn, cs) * (aAt.xy - aLife.xy), d;
  float on = mod(aOn, 10.0); if (on > 0.5) { int m = matAt(q); bool ok = on < 1.5 ? m <= 2 : on < 2.5 ? m == 4 : on < 3.5 ? m == 5 || m == 6 : m <= 2 || m == 14; if (!ok) { gl_Position = vec4(3.0); return; } }
  float t = float(gl_VertexID >> 1) / float(uSeg), side = float(gl_VertexID & 1) * 2.0 - 1.0, k = t - 0.5, ang = aAt.z + turn;
  /* the lights breathe: each dab thins and fills in its own time */
  float beat = 0.5 + 0.5 * sin(uTime * (0.7 + 0.5 * fract(aLife.w * 7.3)) + aLife.w * 6.2832), dry = aSize.w + (aLife.z != 0.0 ? 0.22 * beat : 0.0);
  /* dabs of a newcomer (+10) are laid one after another */
  if (aOn > 9.5) { float mine = 0.6 * fract(aLife.w * 3.7); dry = mix(1.0, dry, smoothstep(mine, mine + 0.4, uGrow)); if (dry > 0.98) { gl_Position = vec4(3.0); return; } }
  d = vec2(cos(ang), sin(ang)); vec2 nrm = vec2(-d.y, d.x); float len = aSize.x * (aLife.z != 0.0 || on > 0.5 ? uZoom : 1.0), wid = aSize.y * uZoom;
  q += d * k * len + nrm * aAt.w * len * (0.25 - k * k); d = normalize(d - nrm * aAt.w * 2.0 * k); q += vec2(-d.y, d.x) * side * wid * 0.5;
  vUv = vec2(t, side * 0.5 + 0.5); vA = aInk.rgb; vB = aInk2.rgb; vP = vec4(aSize.z, dry, aInk.a, aInk2.a);
  gl_Position = vec4(q / BOARD * 2.0 - 1.0, 0.0, 1.0);
}`
export const DAB_FLOATS = 21

/** Threads finer than two pixels would shimmer, so the cloth fades out as the picture shrinks. `unit`: board units per pixel. */
const near = (unit: number) => Math.min(1, Math.max(0, 1.5 / unit - 1.2) / 1.2)

export interface Layer { cols: number; rows: number; size: [len: number, wid: number]; pass: number; jitter?: number; lod?: number; seg?: number; seed?: number; /** only where something is drawn in detail */ fine?: boolean }

/** The primed linen: warm tan, the local colour scrubbed over it so thinly that only the crowns of the threads take it. */
const PRIME_FS = `${HEAD}${COLOR}${LINEN}
in vec2 uv; in vec2 p; uniform sampler2D uAlbedo, uIds, uGuide; uniform vec3 uTone; uniform float uKeep, uNear, uWall;
layout(location=0) out vec4 oC; layout(location=1) out vec4 oH;
void main(){
  /* air stands on the warm linen; land, flesh and things are scrubbed in with their own colour first, only between the ears of corn it stays bare; leaves hang over darkness */
  float t = mix(0.45, linen(p), uNear); vec2 q = uv + (t - 0.45) * vec2(1.6, -1.6) / BOARD; int m = int(texture(uIds, q).r * 255.0 + 0.5); float detail = texture(uGuide, q).a; bool leaf = m == 7 && detail < 0.68, land = m == 5 || m == 6;
  vec3 a = toLab(textureLod(uAlbedo, uv, 0.0).rgb); a.x -= leaf ? 0.20 : land ? 0.0 : 0.05; if (leaf) a.yz = a.yz * 0.8 + vec2(-0.008, -0.012); bool corn = m == 6 && uWall < 0.9 && a.z > 0.075 && a.y > -0.03; if (land) a.yz *= corn ? 0.95 : 1.25; if (m == 11) a = vec3(a.x + 0.01, a.yz * 1.25 + vec2(-0.012, 0.0));
  float own = leaf ? 0.92 : corn ? 0.52 : land ? 0.94 : m == 11 ? 1.0 : m > 7 ? 0.86 : m == 0 ? uWall : 0.70, k = clamp(own + (m == 11 || own > 0.99 ? 0.4 : 1.1) * (t - 0.45) + 0.30 * smoothstep(0.62, 0.32, a.x), 0.12, 0.98);
  oC = vec4(fromLab(mix(toLab(uTone), a, uKeep * k)), 1.0); oH = vec4(0.0);
}`

/** The map of currents with its air drawn anew: what lines and shapes steer stays as it was, and so does the land, which knows no hour. */
const AIR_FS = `${HEAD}${NOISE}${DIR}${SCENE_GLSL}
in vec2 uv; in vec2 p; uniform sampler2D uFlow, uIds; out vec4 o;
${SKY_ALONE}
void main(){
  vec4 a = texture(uFlow, uv); int mat = int(texture(uIds, uv).r * 255.0 + 0.5); if (mat < 1 || mat > 3) { o = a; return; }
  vec2 air = airAt(p); float am = length(air), keep = smoothstep(0.0, 0.85, a.z); air = am > 1e-4 ? dbl(air / am) : vec2(1.0, 0.0);
  vec2 d = a.xy * keep + air * (1.0 - keep); float m = length(d); o = vec4(m > 1e-4 ? d / m : air, a.z, clamp(am, 0.0, 4.0));
}`

/** Milliseconds in which one scene gives way to another, and the picture that goes: patch by patch, as if it were painted over. */
const TURN = 420
const GOING_FS = `${HEAD}${NOISE}
in vec2 uv; in vec2 p; uniform sampler2D uPaint, uRelief; uniform float uLeft; layout(location=0) out vec4 oC; layout(location=1) out vec4 oH;
void main(){ float k = smoothstep(0.0, 1.0, clamp(1.5 * uLeft * uLeft - 0.5 * fbm(p / 40.0, 3), 0.0, 1.0)); oC = vec4(texture(uPaint, uv).rgb * k, k); oH = vec4(texture(uRelief, uv).rg * k, 0.0, k); }`

export class Hand {
  private readonly g: Gfx
  private readonly plan: Target
  private readonly slots: { vao: WebGLVertexArrayObject; vbo: WebGLBuffer; held: Float32Array | null }[] = []
  private row = 0
  private queue: (() => void)[] = []
  private high: Target | null = null
  private last: Target | null = null
  private readonly seen = { scene: '', horizon: 0, at: 0, time: 0, left: 0, kept: false }
  readonly linen: Tex
  private cloth: { uUnit: number; uTooth: number; uPile: number; uFar: number; uLinen: Tex }
  private readonly pick: Tex
  private picked: { comp: Composition | null; cells: number; count: number } = { comp: null, cells: 0, count: 0 }

  constructor(g: Gfx) {
    this.g = g
    this.linen = weave(g)
    this.cloth = { uUnit: 1, uTooth: 0, uPile: 1, uFar: 0, uLinen: this.linen }
    this.pick = g.texture(PLAN_COLS, PLAN_ROWS, 'rgba8', { nearest: true })
    this.plan = g.target(PLAN_COLS, PLAN_ROWS, Array.from({ length: 4 }, () => ({ format: 'rgba16f' as const, nearest: true })))
  }

  /** A buffer that remembers what it holds, so unchanged dabs are never sent twice. */
  private slot(i: number) {
    const { gl } = this.g
    let s = this.slots[i]
    if (!s) {
      this.slots[i] = s = { vao: gl.createVertexArray()!, vbo: gl.createBuffer()!, held: null }
      gl.bindVertexArray(s.vao)
      gl.bindBuffer(gl.ARRAY_BUFFER, s.vbo)
      for (let k = 0; k < 6; k++) {
        gl.enableVertexAttribArray(k)
        gl.vertexAttribPointer(k, k < 5 ? 4 : 1, gl.FLOAT, false, DAB_FLOATS * 4, k * 16)
        gl.vertexAttribDivisor(k, 1)
      }
    }
    return s
  }

  program(label: string, hand: string): Program { return this.g.pass(`hand:${label}`, planFS(hand)) }

  /**
   * Fine strokes live on a few faces and flowers, and a dead stroke costs the card nearly as much as a live one. So the
   * cells that can hold any are found here, from the boxes round everything drawn in detail; the shader decides the rest.
   */
  private sift(comp: Composition, cols: number, rows: number, jitter: number, stride: number, salt: number): number {
    const cells = cols * rows, known = this.picked
    if (known.comp === comp && known.cells === cells) return known.count
    const mask = new Uint8Array(cells), cw = BOARD_W / cols, ch = BOARD_H / rows, mx = cw * jitter * 0.5 + 2, my = ch * jitter * 0.5 + 2
    for (const f of [...comp.fills, ...comp.over]) if ((f.detail ?? 0) > 0.56 || (f.mat === Material.foliage && (f.bulge ?? 0) > 0.28)) for (const p of f.paths.length ? f.paths : [[0, 0, BOARD_W, BOARD_H]]) {
      let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9
      for (let i = 0; i < p.length; i += 2) { x0 = Math.min(x0, p[i]!); x1 = Math.max(x1, p[i]!); y0 = Math.min(y0, p[i + 1]!); y1 = Math.max(y1, p[i + 1]!) }
      const a = Math.max(0, Math.ceil((x0 - mx) / cw - 0.5)), b = Math.min(cols - 1, Math.floor((x1 + mx) / cw - 0.5)), c1 = Math.min(rows - 1, Math.floor((y1 + my) / ch - 0.5))
      for (let c = Math.max(0, Math.ceil((y0 - my) / ch - 0.5)); c <= c1; c++) if (b >= a) mask.fill(1, c * cols + a, c * cols + b + 1)
    }
    const out = new Uint8Array(PLAN_COLS * Math.ceil(cells / PLAN_COLS) * 4)
    let count = 0
    for (let i = 0, n = salt % cells; i < cells; i++, n = (n + stride) % cells) if (mask[n]) { out[count * 4] = n & 255; out[count * 4 + 1] = n >> 8; count++ }
    const { gl } = this.g
    gl.bindTexture(gl.TEXTURE_2D, this.pick.id)
    if (count) gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, PLAN_COLS, Math.ceil(count / PLAN_COLS), gl.RGBA, gl.UNSIGNED_BYTE, out)
    this.picked = { comp, cells, count }
    return count
  }

  /** The currents to paint by where style.compose made a night of a scene that was mapped by day: the air is drawn again for the hour in `su`. */
  air(fields: Fields, su: SceneUniforms): Tex {
    const { g } = this
    this.high ??= g.target(fields.flow.w, fields.flow.h, ['rgba16f'])
    g.quad(g.pass('hand:air', AIR_FS), this.high, { ...su, uFlow: fields.flow, uIds: fields.ids })
    return this.high.tex[0]!
  }

  /**
   * What to paint on. While a drawing grows the whole scene can turn over: from the empty board to the first line, from night to day
   * when a shape becomes a house. The picture before it then stays and goes within TURN ms. So a frame is always painted on the
   * canvas that would have to stay; `jump` is a picture that is to be there at once.
   */
  easel(paint: Target, scene: string, horizon: number, time: number, jump: boolean): Target {
    const { g, seen } = this, now = g.now(), fits = this.last?.w === paint.w && this.last.h === paint.h, over = scene !== seen.scene || Math.abs(horizon - seen.horizon) > 30
    // the picture's own clock, so that it lasts as long in a film; where that stands still, ours. One slow frame is not to eat up all of it
    const step = Math.min(50, time > seen.time ? (time - seen.time) * 1000 : now - seen.at)
    seen.left = jump || !fits || !seen.kept ? 0 : seen.left > 0 ? seen.left - step / TURN : over ? 1 : 0
    seen.scene = scene; seen.horizon = horizon; seen.at = now; seen.time = time
    if (seen.left > 0) return paint
    seen.kept = fits || !jump
    if (!seen.kept) return paint
    if (!fits) { if (this.last) g.freeTarget(this.last); this.last = g.target(paint.w, paint.h, ['rgba8', 'rg16f']) }
    return this.last!
  }

  /** What still shows of the picture before. Called ahead of the contours, because he draws first: the visitor's line is there at once. */
  before() {
    const { g, last, seen: { left } } = this
    if ((left > 0 || g.rehearses) && last) this.queue.push(() => { g.pass('hand:going', GOING_FS).use({ uPaint: last.tex[0]!, uRelief: last.tex[1]!, uLeft: left }); g.gl.bindVertexArray(g.blank); g.gl.drawArrays(g.gl.TRIANGLES, 0, 3) })
  }

  /** Plan a pass of strokes. Nothing is painted until lay(), so all paint lands in one render pass. */
  strokes(prog: Program, brush: Tex, fields: Fields, comp: Composition, l: Layer, su: SceneUniforms, zoom: number, extra: Uniforms = {}) {
    const { g, plan } = this, { gl } = g
    const cols = Math.max(1, Math.round(l.cols / zoom)), rows = Math.max(1, Math.round(l.rows / zoom)), cells = cols * rows, salt = l.seed ?? l.pass * 101 + 7
    // a stride coprime with the count visits every cell once, in an order that shows no rows
    let stride = Math.floor(cells * 0.6180339887) | 1
    const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a)
    while (gcd(stride, cells) !== 1) stride += 2
    const picked = l.fine ? this.sift(comp, cols, rows, l.jitter ?? 1, stride, salt) : -1, count = picked < 0 ? cells : picked
    if (!count) return
    const used = Math.ceil(count / PLAN_COLS), row = this.row, seg = l.seg ?? 6
    if (row + used > PLAN_ROWS) throw new Error('van Gogh: more strokes than the plan holds')
    this.row += used
    const shared = { uGrid: [cols, rows], uStride: stride, uSalt: salt, uPicked: picked, uPick: this.pick, uRow: row }
    g.bind(plan)
    gl.disable(gl.BLEND)
    gl.viewport(0, row, PLAN_COLS, used)
    prog.use({ ...su, ...shared, uFlip: 0, uIds: fields.ids, uFlow: fields.flow, uAlbedo: fields.albedo, uForm: fields.form, uGuide: fields.guide, uSize: [l.size[0] * zoom, l.size[1] * zoom], uZoom: zoom, uJitter: l.jitter ?? 1, uLod: l.lod ?? 0, uPass: l.pass, ...extra })
    gl.bindVertexArray(g.blank)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    this.queue.push(() => {
      const [p0, p1, p2, p3] = plan.tex as [Tex, Tex, Tex, Tex]
      g.program('hand:ribbon', RIBBON_VS, INK_FS).use({ ...shared, ...this.cloth, uBrush: brush, uSeg: seg, uPlan0: p0, uPlan1: p1, uPlan2: p2, uPlan3: p3 })
      gl.bindVertexArray(g.blank)
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, (seg + 1) * 2, count)
    })
  }

  /** Lay dabs placed by hand, DAB_FLOATS numbers each; `slot` keeps haloes and lines apart. */
  dabs(slot: number, data: Float32Array, brush: Tex, fields: Fields, time: number, zoom: number, seg = 3, grow = 1) {
    if (!data.length || grow <= 0) return
    const { g } = this, { gl } = g
    this.queue.push(() => {
      const s = this.slot(slot)
      gl.bindVertexArray(s.vao)
      if (s.held !== data) { gl.bindBuffer(gl.ARRAY_BUFFER, s.vbo); gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW); s.held = data }
      g.program('hand:dab', DAB_VS, INK_FS).use({ ...this.cloth, uBrush: brush, uIds: fields.ids, uTime: time, uZoom: zoom, uSeg: seg, uGrow: grow })
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, (seg + 1) * 2, data.length / DAB_FLOATS)
    })
  }

  prime(target: Target, fields: Fields, tone: number[], keep = 1, wall = 0.84) { this.queue.unshift(() => { this.g.quad(this.g.pass('hand:prime', PRIME_FS), target, { uAlbedo: fields.albedo, uIds: fields.ids, uGuide: fields.guide, uTone: tone, uKeep: keep, uWall: wall, uLinen: this.linen, uNear: near(1000 / target.w) }); this.over() }) }

  /** paint comes multiplied by its own cover, so that height can add up while colour hides */
  private over() { const { gl } = this.g; gl.enable(gl.BLEND); gl.blendEquation(gl.FUNC_ADD); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA) }

  /** Put everything planned so far on the canvas, in order. */
  lay(target: Target, tooth = 0.45, pile = true) {
    const { g } = this, unit = 1000 / target.w
    this.cloth = { uLinen: this.linen, uUnit: unit, uTooth: tooth * near(unit), uPile: Number(pile), uFar: Math.max(0, Math.log2((unit * this.linen.w) / (THREADS * 1.3))) }
    g.bind(target)
    // the ground covers it all: said beforehand, the card need not fetch the last frame from memory
    g.clear(0, [0, 0, 0, 0])
    g.clear(1, [0, 0, 0, 0])
    this.over()
    for (const job of this.queue) job()
    g.gl.bindVertexArray(null)
    g.gl.disable(g.gl.BLEND)
    this.queue = []
    this.row = 0
  }
}
