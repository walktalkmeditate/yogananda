import { type Sitting, sittingAt } from "@yogananda/core";
import eye from "../scenes/shader/eye.glsl?raw";
import prelude from "../scenes/shader/prelude.glsl?raw";
import { link } from "../scenes/gl.ts";
import view from "./inner.glsl?raw";

const FULLY_FORMED: Sitting = { risen: 1, dark: 1, whirling: 0, formed: 1 };
const LEAVING_MS = 1400;

export interface Lamp {
  /** The foot of its flame in the window, and how large it burns. */
  x: number;
  y: number;
  size: number;
  beat: number;
}

function lightProgram(gl: WebGLRenderingContext): WebGLProgram | undefined {
  try {
    return link(gl, [prelude.replaceAll(/OFFERED|TOUCHES/g, "1"), eye, view].join("\n"));
  } catch (error) {
    console.error(error);
    return undefined;
  }
}

/** Draws the light over the whole window until told to stop. If it can't be drawn, the page simply goes dark. */
export function innerLight(from: Lamp, still: boolean): { stop(gently: boolean): void } {
  const canvas = document.createElement("canvas");
  canvas.className = "inner";
  canvas.setAttribute("aria-hidden", "true");
  document.body.append(canvas);
  const gl = canvas.getContext("webgl", { antialias: false });
  let frame = 0;
  const stop = (gently: boolean) => {
    canvas.style.opacity = gently ? "0" : "";
    const remove = () => {
      cancelAnimationFrame(frame);
      canvas.remove();
      gl?.getExtension("WEBGL_lose_context")?.loseContext();
    };
    if (gently) setTimeout(remove, LEAVING_MS);
    else remove();
  };

  const program = gl && lightProgram(gl);
  if (!program) {
    canvas.style.background = "#000";
    return { stop };
  }
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const at = (name: string) => gl.getUniformLocation(program, name);
  const places = { size: at("uSize"), time: at("uTime"), sitting: at("uSitting"), from: at("uFrom") };
  const began = performance.now();

  const draw = () => {
    const ratio = Math.min(devicePixelRatio, 1.5);
    canvas.width = Math.round(innerWidth * ratio);
    canvas.height = Math.round(innerHeight * ratio);
    gl.viewport(0, 0, canvas.width, canvas.height);
    const seconds = (performance.now() - began) / 1000;
    const { risen, dark, whirling, formed } = still ? FULLY_FORMED : sittingAt(seconds);
    gl.uniform2f(places.size, canvas.width, canvas.height);
    gl.uniform1f(places.time, seconds + 20);
    gl.uniform4f(places.sitting, risen, dark, whirling, formed);
    gl.uniform4f(places.from, from.x * ratio, from.y * ratio, from.size * ratio, from.beat);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (!still) frame = requestAnimationFrame(draw);
  };
  draw();
  return { stop };
}
