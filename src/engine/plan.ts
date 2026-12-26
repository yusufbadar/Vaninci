/**
 * Working out strokes: a long program that runs once per stroke and leaves sixteen numbers in four small sheets.
 *
 * Chrome and Edge on Windows hand every program to Microsoft's compiler, which once kept van Gogh's visitors waiting for a
 * minute. Three things decide how long it takes, all measured there:
 * - A program that fills several sheets is built when it is asked for and again when it first draws, and that second time the
 *   whole browser stands still. So there the thinking is done for a point, one per stroke, and the part that fills the sheets
 *   only copies.
 * - The compiler looks for ways to rearrange the arithmetic, and that takes ten times as long as all the rest. Where a program
 *   asks whether something is a number at all, it may not rearrange anything, and Chrome tells it so. Hence `isnan`.
 * - Several programs are built side by side, and each in far less time than its share of one that holds them all: `shares`.
 * Everywhere else a program is there in no time, and one that thinks right where it writes draws faster.
 */
import type { Gfx, Program, Target, Uniforms } from './gl.ts'

export const ON_WINDOWS = typeof navigator !== 'undefined' && /Windows/.test(navigator.userAgent)

const KEEP_FS = `#version 300 es
precision highp float;
flat in vec4 o0; flat in vec4 o1; flat in vec4 o2; flat in vec4 o3;
layout(location=0) out vec4 p0; layout(location=1) out vec4 p1; layout(location=2) out vec4 p2; layout(location=3) out vec4 p3;
void main(){ p0 = o0; p1 = o1; p2 = o2; p3 = o3; }`

/** `glsl` defines `void plan(int i)`: it fills o0 to o3 for stroke i, and `skip()` leaves the stroke to another program (only on Windows). */
export const planner = (g: Gfx, label: string, head: string, glsl: string, cols: number): Program => ON_WINDOWS ? g.program(label, `${head}
flat out vec4 o0; flat out vec4 o1; flat out vec4 o2; flat out vec4 o3; uniform int uRows;
void skip(){ gl_Position = vec4(2.0, 2.0, 2.0, 1.0); }
${glsl}
void main(){
  gl_Position = vec4((vec2(ivec2(gl_VertexID % ${cols}, gl_VertexID / ${cols})) + 0.5) / vec2(${cols}, uRows) * 2.0 - 1.0, 0.0, 1.0); gl_PointSize = 1.0;
  o0 = o1 = o2 = o3 = vec4(0.0); plan(gl_VertexID); if (isnan(o0.x)) o0 = vec4(0.0);
}`, KEEP_FS) : g.pass(label, `${head}
layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2; layout(location=3) out vec4 o3; uniform int uRow;
void skip(){}
${glsl}
void main(){ ivec2 at = ivec2(gl_FragCoord.xy); o0 = o1 = o2 = o3 = vec4(0.0); plan((at.y - uRow) * ${cols} + at.x); }`)

/** Works out `count` strokes into the rows of `sheet` from `row` on, and says how many rows that took. */
export function work(g: Gfx, programs: Program[], sheet: Target, row: number, count: number, values: Uniforms): number {
  const { gl } = g, rows = Math.ceil(count / sheet.w)
  g.bind(sheet)
  gl.disable(gl.BLEND)
  gl.viewport(0, row, sheet.w, rows)
  gl.bindVertexArray(g.blank)
  for (const p of programs) {
    p.use({ ...values, uRow: row, uRows: rows })
    if (ON_WINDOWS) gl.drawArrays(gl.POINTS, 0, count); else gl.drawArrays(gl.TRIANGLES, 0, 3)
  }
  return rows
}
