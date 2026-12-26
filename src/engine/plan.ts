/**
 * Working out strokes: a long program that runs once per stroke and leaves sixteen numbers in four small sheets.
 *
 * Chrome and Edge on Windows hand every program to Microsoft's compiler, which once kept van Gogh's visitors waiting for a
 * minute. Three things decide how long it takes, all measured there:
 * - A program that fills several sheets is built when it is asked for and again when it first draws, and that second time the
 *   whole browser stands still. So the thinking is done for a point, one per stroke, and the part that fills the sheets only
 *   copies.
 * - The compiler looks for ways to rearrange the arithmetic, and that takes ten times as long as all the rest. Where a program
 *   asks whether something is a number at all, it may not rearrange anything, and Chrome tells it so. Hence `isnan`.
 * - Two programs of half the length are built in far less time than one, and side by side.
 */
import type { Gfx, Program } from './gl.ts'

/** Put this ahead of the planner, which defines `void plan(int i)`: it fills o0 to o3 for stroke i, and `skip()` leaves it to another program. */
export const planVS = (head: string, planner: string, cols: number) => `${head}
flat out vec4 o0; flat out vec4 o1; flat out vec4 o2; flat out vec4 o3; uniform int uRows;
void skip(){ gl_Position = vec4(2.0, 2.0, 2.0, 1.0); }
${planner}
void main(){
  gl_Position = vec4((vec2(ivec2(gl_VertexID % ${cols}, gl_VertexID / ${cols})) + 0.5) / vec2(${cols}, uRows) * 2.0 - 1.0, 0.0, 1.0); gl_PointSize = 1.0;
  o0 = o1 = o2 = o3 = vec4(0.0); plan(gl_VertexID); if (isnan(o0.x)) o0 = vec4(0.0);
}`

const KEEP_FS = `#version 300 es
precision highp float;
flat in vec4 o0; flat in vec4 o1; flat in vec4 o2; flat in vec4 o3;
layout(location=0) out vec4 p0; layout(location=1) out vec4 p1; layout(location=2) out vec4 p2; layout(location=3) out vec4 p3;
void main(){ p0 = o0; p1 = o1; p2 = o2; p3 = o3; }`

export const planner = (g: Gfx, label: string, vs: string): Program => g.program(label, vs, KEEP_FS)
