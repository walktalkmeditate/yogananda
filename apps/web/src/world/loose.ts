import { type Afloat, Embers, Flakes, Petals, type Point, Smoke } from "@yogananda/core";
import { BufferAttribute, BufferGeometry, DynamicDrawUsage, Group, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, PlaneGeometry, ShaderMaterial } from "three";
import { room } from "../scenes/room.ts";
import { air, FIRES } from "./air.ts";
import shared from "./glsl/air.glsl?raw";
import type { Tip } from "./stand.ts";
import { type Eye, seenAt } from "./window-camera.ts";

export type { Afloat };

const [PUFFS, SPECKS] = [220, 460];
/** How long a still picture's smoke has been rising. */
const SMOKE_ALREADY_S = 5;
/** Petals and snow are in the air just before the altar. */
const SPECKS_AT = 0.13;

/** A thread of smoke as a ribbon that faces the visitor. */
class Thread {
  readonly mesh: Mesh<BufferGeometry, ShaderMaterial>;
  readonly smoke: Smoke;
  private readonly at = new BufferAttribute(new Float32Array(PUFFS * 2 * 3), 3).setUsage(DynamicDrawUsage);
  private readonly look = new BufferAttribute(new Float32Array(PUFFS * 2 * 2), 2).setUsage(DynamicDrawUsage);

  constructor(
    restless: number,
    private readonly wide: number,
    private readonly dense: number,
  ) {
    this.smoke = new Smoke(restless);
    const shape = new BufferGeometry();
    shape.setAttribute("position", this.at);
    shape.setAttribute("aLook", this.look);
    shape.setIndex(Array.from({ length: PUFFS - 1 }, (_, i) => [0, 1, 2, 1, 3, 2].map((k) => i * 2 + k)).flat());
    this.mesh = new Mesh(
      shape,
      new ShaderMaterial({
        defines: { FIRES },
        uniforms: air,
        vertexShader: `attribute vec2 aLook;
varying vec2 vLook;
varying vec3 vAt;
void main() { vLook = aLook; vAt = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }`,
        fragmentShader: `${shared}
varying vec2 vLook;
varying vec3 vAt;
void main() {
  if (uMirror > 0.5) discard;
  float soft = 1.0 - vLook.x * vLook.x;
  float a = vLook.y * soft * soft;
  vec3 lit = silver(mix(uHorizon, uZenith, 0.4) * 0.9 + uSunlight * 0.12 + 0.012);
  for (int i = 0; i < 3; i++) {
    vec3 to = uFires[i].xyz - vAt;
    lit += FIRE * 0.55 * uFires[i].w / (1.0 + dot(to, to) / sq(uReach[i]) * 26.0);
  }
  gl_FragColor = vec4(lit, a);
}`,
        transparent: true,
        depthWrite: false,
      }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 12;
  }

  /** The smoke rises where the thing that burns stands, `z` before the pictures. */
  draw(wideWindow: number, z: number, eye: Eye): void {
    const { points } = this.smoke;
    const many = Math.min(PUFFS, points.length);
    const from = points.length - many;
    for (let i = 0; i < many; i += 1) {
      const nth = from + i;
      const here = points[nth]!;
      const [before, after] = [points[nth - 1] ?? here, points[nth + 1] ?? here];
      const [dx, dy] = [after.x - before.x, after.y - before.y];
      const long = Math.hypot(dx, dy) || 1;
      const half = this.wide * (0.0011 + 0.0042 * here.age ** 1.2);
      const [ox, oy] = [(-dy / long) * half, (dx / long) * half];
      const thick = Math.min(0.62, (this.smoke.thickness(nth) * this.dense * 0.5) / (1 + here.age * 0.55));
      for (const side of [-1, 1] as const) {
        const at = i * 2 + (side > 0 ? 1 : 0);
        const { x, y } = seenAt({ x: here.x + ox * side - wideWindow / 2, y: 0.5 - here.y - oy * side }, z, eye);
        this.at.setXYZ(at, x, y, z);
        this.look.setXY(at, side, thick);
      }
    }
    this.at.needsUpdate = this.look.needsUpdate = true;
    this.mesh.geometry.setDrawRange(0, Math.max(0, many - 1) * 6);
  }
}

/** A small loose thing, in window heights from the window's upper left corner. */
interface Speck {
  x: number;
  y: number;
  size: number;
  turn?: number;
  /** How flat it is seen, 0 to 1. A petal turns as it falls. */
  flat?: number;
  /** 0 for something soft and lit by the place, 1 for a petal, 2 for something that shines by itself. */
  kind: 0 | 1 | 2;
  shown: number;
  near?: number;
}

class Specks {
  readonly mesh: Mesh<InstancedBufferGeometry, ShaderMaterial>;
  private readonly at = new InstancedBufferAttribute(new Float32Array(SPECKS * 4), 4).setUsage(DynamicDrawUsage);
  private readonly look = new InstancedBufferAttribute(new Float32Array(SPECKS * 4), 4).setUsage(DynamicDrawUsage);

  constructor(petal: string) {
    const quad = new PlaneGeometry(2, 2);
    const shape = new InstancedBufferGeometry();
    shape.index = quad.index;
    shape.setAttribute("position", quad.getAttribute("position"));
    shape.setAttribute("aAt", this.at);
    shape.setAttribute("aLook", this.look);
    this.mesh = new Mesh(
      shape,
      new ShaderMaterial({
        defines: { FIRES },
        uniforms: air,
        vertexShader: `attribute vec4 aAt;
attribute vec4 aLook;
varying vec2 vP;
varying vec4 vLook;
varying vec3 vAt;
void main() {
  vP = position.xy;
  vLook = aLook;
  vec2 p = position.xy * vec2(1.0, aLook.z > 0.5 && aLook.z < 1.5 ? aLook.y : 1.0);
  p = mat2(cos(aLook.x), sin(aLook.x), -sin(aLook.x), cos(aLook.x)) * p;
  vAt = aAt.xyz + vec3(p * aAt.w, 0.0);
  gl_Position = projectionMatrix * viewMatrix * vec4(vAt, 1.0);
}`,
        fragmentShader: `${shared}
varying vec2 vP;
varying vec4 vLook;
varying vec3 vAt;
void main() {
  if (uMirror > 0.5) discard;
  float r = length(vP);
  if (r > 1.0) discard;
  if (vLook.z > 1.5) {
    vec3 c = mix(FIRE, CORE, smoothstep(0.4, 0.0, r)) * (3.4 * smoothstep(0.24, 0.0, r) + 0.42 * exp(-r * 5.0) * (1.0 - r));
    gl_FragColor = vec4(c * vLook.w, 0.0);
    return;
  }
  vec3 albedo = vLook.z > 0.5 ? ${petal} * (0.75 + 0.35 * vP.x) : vec3(0.86, 0.9, 0.96);
  float a = vLook.z > 0.5 ? smoothstep(1.0, 0.86, length(vP * vec2(1.0, 1.0 + 0.5 * vP.x))) : smoothstep(1.0, 0.15, r) * 0.85;
  vec3 c = silver(albedo * (mix(uHorizon, uZenith, 0.5) * 1.1 + uSunlight * 0.22 + vec3(0.4, 0.5, 0.75) * uMoonlight * 0.06 + 0.006));
  vec3 by = mix(vec3(luma(albedo)), albedo, 0.5 + 0.5 * uColor);
  for (int i = 0; i < FIRES; i++) {
    if (uFires[i].w <= 0.0) continue;
    vec3 to = uFires[i].xyz - vAt;
    c += by * FIRE * uFires[i].w * 1.3 / (1.0 + dot(to, to) / sq(uReach[i]) * 12.0);
  }
  a *= vLook.w;
  gl_FragColor = vec4(c * a, a);
}`,
        transparent: true,
        depthWrite: false,
        premultipliedAlpha: true,
      }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 11;
  }

  draw(specks: Speck[], wideWindow: number, eye: Eye): void {
    const many = Math.min(SPECKS, specks.length);
    for (let i = 0; i < many; i += 1) {
      const { x, y, size, turn = 0, flat = 1, kind, shown, near = 0 } = specks[i]!;
      const at = seenAt({ x: x - wideWindow / 2, y: 0.5 - y }, SPECKS_AT + near, eye);
      this.at.setXYZW(i, at.x, at.y, SPECKS_AT + near, size);
      this.look.setXYZW(i, turn, flat, kind, shown);
    }
    this.at.needsUpdate = this.look.needsUpdate = true;
    this.mesh.geometry.instanceCount = many;
  }
}

/** What each flower's petals look like when they fall. */
export const PETALS: Record<string, string> = {
  marigold: "vec3(0.85, 0.3, 0.02)",
  rose: "vec3(0.55, 0.06, 0.09)",
  jasmine: "vec3(0.85, 0.82, 0.7)",
  olive: "vec3(0.2, 0.25, 0.1)",
  rhododendron: "vec3(0.6, 0.05, 0.12)",
  holly: "vec3(0.03, 0.12, 0.04)",
};

export interface Has {
  petal: string;
  snow?: boolean;
  /** Whether an open fire here throws sparks, and smokes. */
  blaze?: boolean;
}

/** Where things begin just now, in window heights from the upper left corner. */
export interface From {
  /** The burning tip of the incense, if it burns, and an open fire. */
  tip: Tip | undefined;
  blaze?: Tip | undefined;
  /** Where petals come to rest. */
  floor: number;
  /** Small lights in the air, such as fireflies. */
  glimmers: { x: number; y: number; size: number; shown: number }[];
}

/** Everything that is loose in the air of a place: smoke, petals, snow and sparks. One air moves them all. */
export class Loose {
  readonly group = new Group();
  private readonly petals = new Petals();
  readonly threads: Thread[];
  private readonly specks: Specks;
  private flakes: Flakes | undefined;
  private readonly embers: Embers | undefined;
  /** What the ghee in the lamps spits. */
  private readonly sparks = new Embers(8);
  private shape = 0;
  /** Where the incense stands, or last stood. */
  private burnsAt = 0;

  constructor(private readonly has: Has) {
    this.threads = [new Thread(1, 1, 0.95), new Thread(0.8, 1.5, 0.5), ...(has.blaze ? [new Thread(1.5, 4.6, 0.34)] : [])];
    this.specks = new Specks(has.petal);
    this.embers = has.blaze ? new Embers(21) : undefined;
    this.group.add(...this.threads.map(({ mesh }) => mesh), this.specks.mesh);
  }

  shed(at: Point, pace: Point): void {
    this.petals.shed(at, pace);
  }

  spit(at: Point): void {
    this.sparks.spit(at);
  }

  step({ tip, blaze, floor, glimmers }: From, wideWindow: number, eye: Eye, seconds: number): void {
    const blowing = room.from(0, 0);
    if (this.has.snow && Math.abs(wideWindow - this.shape) > 0.05) {
      this.shape = wideWindow;
      this.flakes = new Flakes(Math.round(Math.min(300, 90 + 130 * wideWindow)), wideWindow, 34);
    }
    const waft = (passed: number) =>
      this.threads.forEach(({ smoke }, i) => smoke.step(blowing, i < 2 ? tip && [tip.at[0] + 0.0006 * i, tip.at[1]] : blaze?.at, passed));
    if (seconds) {
      waft(seconds);
      this.flakes?.step(blowing, seconds);
      this.embers?.step(blowing, blaze?.at, seconds);
      this.sparks.step(blowing, undefined, seconds);
      this.petals.step(blowing, floor, seconds);
    } else if (!this.threads[0]!.smoke.points.length) {
      for (let i = 0; i < SMOKE_ALREADY_S * 60; i += 1) waft(1 / 60);
    }
    if (tip) this.burnsAt = tip.z;
    this.threads.forEach((thread, i) => thread.draw(wideWindow, i < 2 ? this.burnsAt : (blaze?.z ?? 0), eye));
    this.specks.draw(
      [
        ...this.petals.all.map((petal): Speck => ({ x: petal.x, y: petal.y, size: 0.0072, turn: petal.turn, flat: 0.25 + 0.6 * Math.abs(Math.cos(petal.turn * 1.7)), kind: 1, shown: Petals.fade(petal) })),
        ...(this.flakes?.all ?? []).map(({ x, y, near }): Speck => ({ x, y, size: 0.0011 + 0.0034 * near, kind: 0, shown: 0.35 + 0.5 * near, near: -0.6 + 0.7 * near })),
        ...(this.embers?.all ?? []).map(({ x, y, age, lasts }): Speck => ({ x, y, size: 0.0055, kind: 2, shown: Math.min(1, (1 - age / lasts) * 1.6) * 0.7 })),
        ...this.sparks.all.map(({ x, y, age, lasts }): Speck => ({ x, y, size: 0.0085, kind: 2, shown: Math.min(1, (1 - age / lasts) * 2) * 1.5 })),
        ...glimmers.map(({ x, y, size, shown }): Speck => ({ x, y, size, kind: 2, shown })),
      ],
      wideWindow,
      eye,
    );
  }
}
