import { company, Flame, natureOf, type Near } from "@yogananda/core";
import { linkQuietly } from "../scenes/gl.ts";
import { room } from "../scenes/room.ts";
import prelude from "../scenes/shader/prelude.glsl?raw";
import view from "./held.glsl?raw";

const TRAIL = 32;
const HANDS = 4;
/** How long the eye keeps the line of a moving flame. */
const KEPT_S = 1.5;
/** How far the light reaches around the flame, in flames. */
const REACH = 5;
/** How strongly a flame is swept back by its own movement. */
const SWEPT = 0.42;

/** A hand held to the flame, in the window, and how much light has gathered under it, 0 to 1. */
export interface Lit {
  x: number;
  y: number;
  reach: number;
  light: number;
}

interface Passed {
  x: number;
  y: number;
  at: number;
}

/** What there is to draw of a flame in a hand. */
interface Shown {
  x: number;
  y: number;
  size: number;
  hands: Lit[];
  trail: Passed[];
  body: Flame;
  still: boolean;
}

/** What every carried flame is drawn with. It takes a while to make, so there is one, and it is made before anyone needs it. */
class Drawing {
  readonly canvas = document.createElement("canvas");
  private readonly gl = this.canvas.getContext("webgl", { antialias: false });
  private paint: ((flame: Shown, now: number) => void) | undefined;

  constructor() {
    this.canvas.className = "held";
    this.canvas.setAttribute("aria-hidden", "true");
    this.canvas.addEventListener("webglcontextlost", () => (drawing = undefined));
    if (this.gl) this.prepare(this.gl).catch(console.error);
  }

  show(flame: Shown, now: number): void {
    this.paint?.(flame, now);
  }

  hide(): void {
    this.gl?.disable(this.gl.SCISSOR_TEST);
    this.gl?.clear(this.gl.COLOR_BUFFER_BIT);
    this.canvas.remove();
  }

  private async prepare(gl: WebGLRenderingContext): Promise<void> {
    const program = await linkQuietly(gl, [prelude.replaceAll(/OFFERED|TOUCHES/g, "1"), view.replaceAll("TRAIL", String(TRAIL)).replaceAll("HANDS", String(HANDS))].join("\n"));
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    const at = (name: string) => gl.getUniformLocation(program, name);
    const places = { size: at("uSize"), time: at("uTime"), flame: at("uFlame"), high: at("uFlameSize"), body: at("uBody"), beat: at("uBeat"), life: at("uLife"), trail: at("uTrail"), hands: at("uHands") };
    const passed = new Float32Array(TRAIL * 4);
    const lit = new Float32Array(HANDS * 4);

    this.paint = ({ x, y, size, trail, hands, body, still }, now) => {
      const ratio = Math.min(devicePixelRatio, 2);
      const [width, height] = [Math.round(innerWidth * ratio), Math.round(innerHeight * ratio)];
      if (this.canvas.width !== width || this.canvas.height !== height) {
        this.canvas.width = width;
        this.canvas.height = height;
      }
      gl.viewport(0, 0, width, height);
      gl.disable(gl.SCISSOR_TEST);
      gl.clear(gl.COLOR_BUFFER_BIT);

      for (let i = 0; i < TRAIL; i += 1) {
        const one = trail[Math.round((i / (TRAIL - 1)) * (trail.length - 1))] ?? { x, y, at: -Infinity };
        passed.set([one.x * ratio, one.y * ratio, Math.min(1, (now - one.at) / 1000 / KEPT_S)], i * 4);
      }
      lit.fill(0);
      hands.slice(0, HANDS).forEach((hand, i) => lit.set([hand.x * ratio, hand.y * ratio, hand.reach * ratio, hand.light], i * 4));
      const all = [...trail, { x, y }, ...hands];
      const reach = Math.max(size * REACH, ...hands.map((hand) => hand.reach * 3));
      const left = Math.min(...all.map((one) => one.x)) - reach;
      const right = Math.max(...all.map((one) => one.x)) + reach;
      const top = Math.min(...all.map((one) => one.y)) - reach;
      const bottom = Math.max(...all.map((one) => one.y)) + reach;
      gl.enable(gl.SCISSOR_TEST);
      gl.scissor(Math.floor(left * ratio), Math.floor(height - bottom * ratio), Math.ceil((right - left) * ratio), Math.ceil((bottom - top) * ratio));

      gl.uniform2f(places.size, width, height);
      gl.uniform1f(places.time, still ? 1 : now / 1000);
      gl.uniform2f(places.flame, x * ratio, y * ratio);
      gl.uniform1f(places.high, size * ratio);
      gl.uniform2f(places.body, body.lean, body.height);
      gl.uniform1f(places.beat, 3);
      gl.uniform2f(places.life, body.glow, body.wisp);
      gl.uniform4fv(places.trail, passed);
      gl.uniform4fv(places.hands, lit);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
  }
}

let drawing: Drawing | undefined;
/** Gets everything ready that a carried flame will need. */
export const readyTheFlame = (): Drawing => (drawing ??= new Drawing());

/** The flame in a visitor's hand, drawn over the whole window. If it can't be drawn, it can still be carried. */
export class HeldFlame {
  x: number;
  y: number;
  size: number;
  hands: Lit[] = [];
  private readonly body = new Flame(natureOf(77));
  private readonly drawing = readyTheFlame();
  private readonly still: boolean;
  private trail: Passed[] = [];
  private frame = 0;
  private drawnAt = performance.now();
  private from: Passed;

  /** `x` and `y` are the foot of the flame in the window. */
  constructor(x: number, y: number, size: number, still: boolean) {
    this.x = x;
    this.y = y;
    this.size = size;
    this.still = still;
    this.from = { x, y, at: this.drawnAt };
    document.body.append(this.drawing.canvas);
    const step = (now: number) => {
      this.frame = requestAnimationFrame(step);
      this.move(now);
      const { hands, trail, body } = this;
      this.drawing.show({ x: this.x, y: this.y, size: this.size, hands, trail, body, still }, now);
    };
    this.frame = requestAnimationFrame(step);
  }

  /** The flame leans away from where it is going, as well as with the air. */
  private move(now: number): void {
    const seconds = Math.min(0.05, Math.max(0.001, (now - this.drawnAt) / 1000));
    this.drawnAt = now;
    if (this.still) return;
    const { from, x, y } = this;
    const [across, down] = room.from(0, 0).at(x / room.high, (y - this.size * 0.5) / room.high);
    const near: Near = { x: x / room.high, y: y / room.high, size: this.size / room.high, sway: this.body.sway };
    room.held = near;
    this.body.step([across - (SWEPT * (x - from.x)) / room.high / seconds, Math.max(0, down + (SWEPT * (from.y - y)) / room.high / seconds) * 0.4], seconds, { calm: room.calm, beside: company(near, room.lamps) });
    this.from = { x, y, at: now };
    const middle = this.size * 0.42;
    this.trail.push({ x: x + this.body.lean * middle * 0.3, y: y - middle, at: now });
    while (this.trail[0] && now - this.trail[0].at > KEPT_S * 1000) this.trail.shift();
  }

  /** How much light it gives, about 1. */
  get glow(): number {
    return this.body.glow;
  }

  stop(): void {
    room.held = undefined;
    cancelAnimationFrame(this.frame);
    this.drawing.hide();
  }
}
