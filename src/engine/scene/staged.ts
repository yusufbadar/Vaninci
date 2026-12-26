/** For tests and for looking at the painters' work: a drawing that says itself what it shows. Visitors' drawings never do. */
import { box } from '../shapes.ts'
import type { Drawing, Kind, Mood, Scene, SceneObject } from '../types.ts'
import type { AnalyzeOptions } from './analyze.ts'
import { inkOf } from './clean.ts'
import { keyOf, lightsOf, onTables } from './stage.ts'
import { strokeOf } from './stroke.ts'

export interface Hint { kind: Kind; marks: number[]; roles?: Record<number, string>; parts?: Record<string, number[]>; outline?: number }
export interface Staged { hints?: Hint[]; mood?: Mood; night?: number; horizonMark?: number }

export const isStaged = (d: Drawing & Staged) => d.hints !== undefined || d.mood !== undefined || d.night !== undefined || d.horizonMark !== undefined

export function staged(d: Drawing & Staged, o: AnalyzeOptions): Scene {
  const marks = o.live?.length ? [...d.marks, ...o.live] : d.marks, strokes = marks.map((m, i) => strokeOf(inkOf(m), i))
  const scene: Scene = { strokes, objects: [], mood: d.mood ?? (d.marks.length ? 'landscape' : 'empty'), night: d.night ?? 0, horizon: 480, horizonDrawn: false, lights: [], key: [-0.45, -0.6, 0.66], imagination: o.imagination ?? 1, seed: o.seed ?? 7 }
  if (scene.mood === 'empty' && marks.length) scene.mood = 'abstract'
  if (d.horizonMark !== undefined) { const s = strokes[d.horizonMark]!; s.role = 'horizon'; scene.horizon = s.box.y + s.box.h / 2; scene.horizonDrawn = true }
  for (const h of d.hints ?? []) {
    const own = h.marks.map((k) => strokes[k]!), b = box(Float32Array.from(own.flatMap((s) => [...s.pts]))), tinted = own.find((s) => !s.neutral)
    const obj: SceneObject = { kind: h.kind, conf: 1, box: b, strokes: h.marks, outline: h.outline === undefined ? null : strokes[h.outline]!.pts, tint: tinted ? tinted.color : null, parts: h.parts ?? {}, z: b.y + b.h }
    for (const m of h.marks) { strokes[m]!.object = scene.objects.length; strokes[m]!.role = h.roles?.[m] ?? (m === h.outline ? 'outline' : '') }
    scene.objects.push(obj)
  }
  onTables(scene.objects)
  scene.lights = lightsOf(scene.objects)
  scene.key = keyOf(scene.lights)
  return scene
}
