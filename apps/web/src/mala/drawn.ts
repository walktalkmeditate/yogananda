import { beadAt, Flame, GURU, natureOf } from "@yogananda/core";
import { link } from "../scenes/gl.ts";
import { room } from "../scenes/room.ts";
import eye from "../scenes/shader/eye.glsl?raw";
import prelude from "../scenes/shader/prelude.glsl?raw";
import shrine from "../scenes/shader/shrine.glsl?raw";
import view from "./mala.glsl?raw";
import { FACING, Sheet } from "./signs.ts";
import { hang, SEEN } from "./string.ts";

export interface Now {
  /** How many pulls the string has come, and part of one. */
  pulls: number;
  /** How much light is in a bead's carving, 0 to 1. */
  glow(pull: number): number;
  /** The light that comes at the end of a round, 0 to 1. */
  round: number;
  calm: number;
  /** How hard the string is being pulled just now, which stirs the flame. */
  pace: number;
}

export interface Drawn {
  draw(now: Now, seconds: number, passed: number): void;
}

/** Draws the mala over the whole canvas. Nothing, if this browser can't. */
export function drawMala(canvas: HTMLCanvasElement, drawing: (bead: number) => string, changed: () => void): Drawn | undefined {
  const gl = canvas.getContext("webgl", { alpha: false, antialias: false, powerPreference: "low-power" });
  if (!gl) return undefined;
  let program: WebGLProgram;
  try {
    program = link(gl, [prelude.replaceAll(/OFFERED|TOUCHES/g, "1"), eye, shrine.replaceAll("VESSEL", "0"), view.replaceAll("SEEN", String(SEEN))].join("\n"));
  } catch (error) {
    console.error(error);
    return undefined;
  }
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const at = (name: string) => gl.getUniformLocation(program, name);
  const places = { size: at("uSize"), time: at("uTime"), calm: at("uCalm"), body: at("uBody"), lamps: at("uLamps"), lit: at("uLit"), beads: at("uBeads"), turned: at("uTurned"), loop: at("uLoop"), lamp: at("uLampAt"), round: at("uRound"), life: at("uLife") };
  gl.uniform1f(places.lamps, 1);
  gl.uniform1f(places.lit, 1);
  const sheet = new Sheet(gl, drawing, changed);
  const flame = new Flame(natureOf(31));

  return {
    draw({ pulls, glow, round, calm, pace }, seconds, passed) {
      const ratio = Math.min(devicePixelRatio, 2);
      const { clientWidth: wide, clientHeight: high } = canvas;
      const [width, height] = [Math.round(wide * ratio), Math.round(high * ratio)];
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
      gl.viewport(0, 0, width, height);
      const { beads, loop, lamp, radius } = hang(pulls, wide, high);
      if (passed) {
        const [across, down] = room.from(0, 0).at(lamp.x / room.high, (lamp.y - lamp.size * 0.5) / room.high);
        flame.step([across + pace, down], passed, { calm });
      }

      const [middles, turned] = [new Float32Array(SEEN * 4), new Float32Array(SEEN * 4)];
      beads.slice(0, SEEN).forEach((bead, i) => {
        const sign = beadAt(bead.pull);
        const faces = Math.abs(bead.pull - pulls) <= FACING;
        if (faces) sheet.bring(bead.pull, sign);
        middles.set([bead.x * ratio, bead.y * ratio, bead.radius * ratio, glow(bead.pull)], i * 4);
        turned.set([bead.around, faces ? sheet.placeOf(bead.pull) : -1, sign === GURU ? 1 : 0, sign], i * 4);
      });
      gl.uniform2f(places.size, width, height);
      gl.uniform1f(places.time, seconds);
      gl.uniform1f(places.calm, calm);
      gl.uniform2f(places.body, flame.lean, flame.height);
      gl.uniform2f(places.life, flame.glow, flame.wisp);
      gl.uniform4fv(places.beads, middles);
      gl.uniform4fv(places.turned, turned);
      gl.uniform4f(places.loop, loop.x * ratio, loop.y * ratio, loop.radius * ratio, Math.max(0.8, radius * 0.03) * ratio);
      gl.uniform4f(places.lamp, lamp.x * ratio, lamp.y * ratio, lamp.size * ratio, (lamp.y - lamp.size * 0.16) * ratio);
      gl.uniform1f(places.round, round);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      canvas.dataset["drawn"] = "";
    },
  };
}
