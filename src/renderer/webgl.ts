import fragment from "./effects.glsl";
import type { Step } from "../project";
const { sin, cos, PI, exp, min, max } = Math;
const shaderCanvas = document.createElement("canvas");
export function createRenderer(ctx: CanvasRenderingContext2D) {
  const gl = shaderCanvas.getContext("webgl2", {
    alpha: false,
    antialias: false,
  })!;
  if (!gl) throw Error("WebGL 2 недоступен");
  const program = gl.createProgram()!;
  function compile(type: number, src: string) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, src);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS))
      throw Error(gl.getShaderInfoLog(shader) ?? "Shader");
    gl.attachShader(program, shader);
  }
  compile(
    gl.VERTEX_SHADER,
    `#version 300 es
 void main(){gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,0.,1.);}`,
  );
  compile(gl.FRAGMENT_SHADER, fragment);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS))
    throw Error(gl.getProgramInfoLog(program) ?? "Program");
  gl.useProgram(program);
  const loc: Record<string, WebGLUniformLocation | null> = {};
  for (const key of "t bend detail light height scene a b c caption".split(" "))
    loc[key] = gl.getUniformLocation(program, key);
  return (state: Step, t: number, opacity: number, colors: string[]) => {
    gl.uniform1f(loc.caption, opacity);
    const w = state.scene === 2 ? 1280 : ctx.canvas.width;
    if (shaderCanvas.width !== w) {
      shaderCanvas.width = w;
      shaderCanvas.height = (w * 9) / 16;
      gl.viewport(0, 0, w, shaderCanvas.height);
    }
    gl.uniform1i(loc.scene, state.scene);
    gl.uniform1f(loc.height, shaderCanvas.height);
    gl.uniform1f(loc.t, t);
    gl.uniform1f(loc.bend, state.bend / 100);
    gl.uniform1f(loc.detail, state.density / 100);
    gl.uniform1f(loc.light, state.glow / 100);

    colors.forEach((hex, i) =>
      gl.uniform3fv(
        loc["abc"[i]],
        hex
          .slice(1)
          .match(/../g)!
          .map((x) => parseInt(x, 16) / 255),
      ),
    );
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    ctx.drawImage(shaderCanvas, -640, -360, 1280, 720);
  };
}
