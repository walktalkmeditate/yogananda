import type { Leg, Stop } from "@yogananda/core";
import { AdditiveBlending, BufferGeometry, DoubleSide, Float32BufferAttribute, Mesh, type ShaderMaterial, Vector2, Vector3 } from "three";
import frag from "./glsl/thread.frag.glsl?raw";
import vert from "./glsl/thread.vert.glsl?raw";
import { overEarth } from "./ground.ts";

/** Into how many pieces a stretch is bent, and how long it takes to be drawn. */
const [BENDS, DRAWN_S] = [28, 1.3];
/** How many stretches the spark goes in a second, and how long it is gone before it sets out again, in stretches. */
const [GOES, GONE] = [0.62, 3];

/** The way the book goes, as far as someone has come: a thread of light from lamp to lamp, and a spark that goes along it. */
export class Thread {
  readonly mesh: Mesh<BufferGeometry, ShaderMaterial>;
  private readonly lamps: Vector3[];
  private readonly states: Vector2[];
  private readonly to: number[];
  private readonly spark = { value: -1 };
  private setOutAt = 0;

  constructor(legs: Leg[], stops: Stop[], known: boolean[]) {
    const lampOf = new Map(stops.map(({ id }, i) => [id, i]));
    this.lamps = stops.map(() => new Vector3(0, 1, 0));
    this.to = known.map(Number);
    this.states = this.to.map((one) => new Vector2(one, 0));
    this.number();
    const [leg, which, corners] = [[] as number[], [] as number[], [] as number[]];
    legs.forEach(({ from, to }, k) => {
      for (let i = 0; i <= BENDS; i++) {
        for (const side of [-1, 1]) {
          leg.push(lampOf.get(from)!, lampOf.get(to)!, i / BENDS, side);
          which.push(k);
        }
        const at = which.length - 2;
        if (i < BENDS) corners.push(at, at + 1, at + 2, at + 2, at + 1, at + 3);
      }
    });
    const shape = new BufferGeometry().setAttribute("position", new Float32BufferAttribute(new Float32Array(which.length * 3), 3)).setAttribute("leg", new Float32BufferAttribute(leg, 4)).setAttribute("which", new Float32BufferAttribute(which, 1)).setIndex(corners);
    const light = overEarth(vert, frag, { uPlaces: { value: this.lamps }, uLegs: { value: this.states }, uSpark: this.spark });
    Object.assign(light.defines, { LAMPS: stops.length, LEGS: legs.length });
    Object.assign(light, { transparent: true, depthTest: false, depthWrite: false, blending: AdditiveBlending, side: DoubleSide });
    this.mesh = new Mesh(shape, light);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 8;
  }

  /** The spark only goes where the thread is, one stretch after another. */
  private number(): void {
    let next = 0;
    this.states.forEach((state, k) => (state.y = this.to[k] ? next++ : -99));
  }

  /** Someone knows one more stretch of it. */
  draw(k: number, isAtOnce: boolean): void {
    this.to[k] = 1;
    if (isAtOnce) this.states[k]!.x = 1;
    this.number();
  }

  /** `at` is where each lamp is just now. */
  step(at: Vector3[], now: number, seconds: number, isStill: boolean): void {
    at.forEach((one, i) => this.lamps[i]!.copy(one));
    this.states.forEach((state, k) => (state.x = Math.min(this.to[k]!, state.x + seconds / DRAWN_S)));
    const many = this.to.filter(Boolean).length;
    if (isStill || !many) return void (this.spark.value = -9);
    if (!this.setOutAt || (now - this.setOutAt) * GOES > many + GONE) this.setOutAt = now;
    this.spark.value = (now - this.setOutAt) * GOES;
  }
}
