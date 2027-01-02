import { RING, ringTurnedAt } from "@yogananda/core";
import { linkQuietly } from "../scenes/gl.ts";
import { aFlame } from "../scenes/room.ts";
import prelude from "../scenes/shader/prelude.glsl?raw";
import view from "./ring.glsl?raw";

/** What of the ring is seen: how each lamp shines, how tall the flame in the middle stands, and how far a camera's picture shows behind it, all 0 to 1. */
export interface Shown {
  shines: number[];
  tall: number;
  open: number;
}
/** Half as wide as the ring, as a share of the shorter side of the window. What a camera sees of it should be large. */
const HALF_RING = 0.41;
/** Small flames are soft anyway. Sharper than this only costs a phone its battery. */
const SHARPEST = 1.5;

/** Draws the flame and the lamps around it over the whole window. */
export class RingOfLamps {
  private readonly gl: WebGLRenderingContext;
  private readonly body = aFlame(31);
  private paint: ((shown: Shown, now: number) => void) | undefined;
  private drawnAt = performance.now();

  constructor(private readonly canvas: HTMLCanvasElement) {
    const gl = canvas.getContext("webgl", { antialias: false, premultipliedAlpha: true });
    if (!gl) throw new Error("There is nothing to draw it with");
    this.gl = gl;
    canvas.addEventListener("webglcontextlost", (event) => {
      event.preventDefault();
      this.paint = undefined;
    });
    canvas.addEventListener("webglcontextrestored", () => void this.prepare().catch(console.error));
  }

  /** Whether the phone has taken away what it is drawn with. */
  get isGone(): boolean {
    return this.gl.isContextLost();
  }

  /** The same on a new canvas, because a phone doesn't always give back what it took. */
  async renewed(): Promise<RingOfLamps> {
    const canvas = this.canvas.cloneNode() as HTMLCanvasElement;
    this.canvas.replaceWith(canvas);
    const ring = new RingOfLamps(canvas);
    await ring.prepare();
    return ring;
  }

  async prepare(): Promise<void> {
    const { gl, canvas, body } = this;
    const program = await linkQuietly(gl, [prelude.replaceAll(/OFFERED|TOUCHES/g, "1"), view.replaceAll("LAMPS", String(RING.length))].join("\n"));
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    const at = (name: string) => gl.getUniformLocation(program, name);
    const places = { size: at("uSize"), time: at("uTime"), ring: at("uRing"), turned: at("uTurned"), tall: at("uTall"), open: at("uOpen"), shines: at("uShines"), body: at("uBody"), life: at("uLife"), beat: at("uBeat"), calm: at("uCalm") };
    this.paint = ({ shines, tall, open }, now) => {
      const ratio = Math.min(devicePixelRatio, SHARPEST);
      const [width, height] = [Math.round(innerWidth * ratio), Math.round(innerHeight * ratio)];
      if (canvas.width !== width || canvas.height !== height) [canvas.width, canvas.height] = [width, height];
      const seconds = Math.min(0.05, Math.max(0.001, (now - this.drawnAt) / 1000));
      this.drawnAt = now;
      body.step([0, 0], seconds, { calm: 0.3 });
      gl.viewport(0, 0, width, height);
      gl.uniform2f(places.size, width, height);
      gl.uniform1f(places.time, now / 1000);
      gl.uniform3f(places.ring, width / 2, height * RingOfLamps.middle, Math.min(width, height) * HALF_RING);
      gl.uniform1f(places.turned, ringTurnedAt(now / 1000));
      gl.uniform1f(places.tall, tall);
      gl.uniform1f(places.open, open);
      gl.uniform1fv(places.shines, shines);
      gl.uniform2f(places.body, body.lean, body.height);
      gl.uniform2f(places.life, body.glow, body.wisp);
      gl.uniform1f(places.beat, 3);
      gl.uniform1f(places.calm, 0.3);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
  }

  draw(shown: Shown, now: number): void {
    this.paint?.(shown, now);
  }

  /** How far down the window its middle is. The words stand below it, where there is room for them. */
  static get middle(): number {
    return innerHeight > innerWidth ? 0.44 : 0.5;
  }
}
