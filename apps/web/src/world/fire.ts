import { living, natureOf } from "@yogananda/core";
import { AdditiveBlending, CustomBlending, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, OneFactor, OneMinusSrcAlphaFactor, PlaneGeometry, ShaderMaterial } from "three";
import { air, FIRES } from "./air.ts";
import shared from "./glsl/air.glsl?raw";
import flame from "./glsl/flame.glsl?raw";

/** A flame as it stands just now. `size` is its height in still air, and its place is the foot of it. */
export interface Burning {
  x: number;
  y: number;
  z: number;
  size: number;
  lean: number;
  height: number;
  /** How far it has been lit, 0 to 1. More than 1 while a voice speaks. */
  lit: number;
  seed: number;
  /** How far its light carries, and how strong it is. Nothing means it lights nothing but itself. */
  reach?: number;
  power?: number;
  /** Whether it stands on a wick of its own. */
  wick?: boolean;
  /** How much light it gives, about 1, and a wisp on its way up from its tip, 0 to 1. Without these it only has what every flame does by itself, and no air blows it. */
  glow?: number;
  wisp?: number;
}

/** A flame that no air blows still lives. */
function alive(one: Burning): Required<Pick<Burning, "glow" | "wisp">> & Burning {
  if (one.glow !== undefined) return { ...one, glow: one.glow, wisp: one.wisp ?? 0 };
  const { sway, stretch, tremble, wisp } = living(natureOf(one.seed), air.uTime.value, air.uCalm.value);
  const height = one.height * (1 + stretch);
  return { ...one, lean: one.lean + sway, height, glow: (0.45 + 0.55 * height) * (1 + tremble), wisp };
}

const MOST = 72;

/** Every flame in a place. The strongest also light what is around them. */
export class Fires {
  readonly mesh: Mesh<InstancedBufferGeometry, ShaderMaterial>;
  private readonly place = new InstancedBufferAttribute(new Float32Array(MOST * 4), 4);
  private readonly how = new InstancedBufferAttribute(new Float32Array(MOST * 4), 4);
  private readonly life = new InstancedBufferAttribute(new Float32Array(MOST * 2), 2);

  constructor() {
    const quad = new PlaneGeometry(1, 1);
    const shape = new InstancedBufferGeometry();
    shape.index = quad.index;
    shape.setAttribute("position", quad.getAttribute("position"));
    shape.setAttribute("aPlace", this.place);
    shape.setAttribute("aHow", this.how);
    shape.setAttribute("aLife", this.life);
    const material = new ShaderMaterial({
      defines: { FIRES },
      uniforms: air,
      vertexShader: `attribute vec4 aPlace;
attribute vec4 aHow;
attribute vec2 aLife;
varying vec2 vP;
varying vec4 vHow;
varying vec2 vLife;
varying vec3 vAt;
void main() {
  vLife = aLife;
  vP = vec2(position.x * 6.4, position.y * 6.4 + 0.5);
  vHow = aHow;
  vAt = aPlace.xyz + vec3(vP * aPlace.w, 0.0);
  gl_Position = projectionMatrix * viewMatrix * vec4(vAt, 1.0);
}`,
      fragmentShader: `${shared}\n${flame}
varying vec2 vP;
varying vec4 vHow;
varying vec2 vLife;
varying vec3 vAt;
void main() {
  if (uMirror > 0.5 && vAt.y < uWaterline) discard;
  float lean = vHow.x;
  float height = vHow.y;
  float lit = vHow.z;
  float seed = abs(vHow.w);
  float flick = 0.86 * vLife.x;
  vec2 grown = 1.02 * mix(0.35, 1.0, min(lit, 1.2)) * vec2(mix(1.3, 1.0, height), height / sqrt(1.0 + 0.3 * lean * lean));
  vec2 p = vP / grown;
  float bends = lean * mix(0.4, 1.0, clamp(height, 0.0, 1.0));
  vec4 f = abs(p.x) < 1.6 && p.y > -0.1 && p.y < 1.5 ? flame(p, seed, bends) : vec4(0.0);
  vec4 loose = abs(p.x) < 2.4 && p.y > 0.6 && p.y < 1.9 ? wisp(p, seed, bends, vLife.y) : vec4(0.0);
  f = mix(f, loose, loose.a * (1.0 - f.a));
  f.a *= smoothstep(0.0, 0.15, lit);
  float out_ = length((vP - vec2(lean * 0.12, 0.46 * grown.y)) * vec2(1.0, 0.86));
  float edge = smoothstep(3.0, 1.0, out_);
  /* Around a flame that is only a few pixels tall, the ring of still air would look like a bubble. */
  float ringed = smoothstep(34.0, 90.0, 1.0 / max(fwidth(vP.y), 0.001));
  vec3 glow = mix(EMBER, FIRE, 0.7) * (0.3 * exp(-out_ * 2.5) * flick + 0.05 * uCalm * ringed * exp(-sq((out_ - 1.12) / 0.085))) * edge * min(lit, 1.4) * mix(0.5, 1.0, uLamps);
  vec3 c = f.rgb * f.a + glow;
  float a = f.a;
  if (vHow.w < 0.0) {
    float bent = 0.035 * max(0.0, p.y + 0.02);
    float here = smoothstep(0.022, 0.01, abs(p.x - bent)) * smoothstep(-0.12, -0.1, p.y) * smoothstep(0.125, 0.1, p.y) * 0.9;
    c = mix(c, mix(vec3(0.008), EMBER * 2.4 * lit, smoothstep(0.045, 0.11, p.y)), here);
    a = max(a, here);
  }
  float far = length(vAt - cameraPosition);
  float clear_ = exp(-uFog.x * far * 0.6);
  gl_FragColor = vec4(c * clear_, a * 0.92);
}`,
      transparent: true,
      depthWrite: false,
      blending: CustomBlending,
      blendSrc: OneFactor,
      blendDst: OneMinusSrcAlphaFactor,
    });
    this.mesh = new Mesh(shape, material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 8;
  }

  /** Sets every flame as it is now, and gives the light of the strongest to the air. */
  burn(burning: Burning[]): void {
    const all = burning.map(alive);
    const shown = all.slice(0, MOST);
    shown.forEach(({ x, y, z, size, lean, height, lit, seed, wick, glow, wisp }, i) => {
      this.place.setXYZW(i, x, y, z, size);
      this.how.setXYZW(i, lean, height, lit, (seed + 0.01) * (wick ? -1 : 1));
      this.life.setXY(i, glow, wisp);
    });
    this.place.needsUpdate = this.how.needsUpdate = this.life.needsUpdate = true;
    this.mesh.geometry.instanceCount = shown.length;

    const lights = all.filter(({ reach, lit }) => reach && lit > 0.001);
    const strongest = lights.length > FIRES ? lights.toSorted((a, b) => (b.power ?? 1) * b.lit * b.reach! - (a.power ?? 1) * a.lit * a.reach!) : lights;
    air.uFires.value.forEach((fire, i) => {
      const from = strongest[i];
      if (!from) return void (fire.w = 0);
      const { x, y, z, size, lean, height, lit, glow, reach = 1, power = 1 } = from;
      fire.set(x + lean * size * 0.35, y + size * 0.55 * height, z + size * 0.12, power * lit * glow * 0.95);
      air.uReach.value[i] = reach;
    });
  }
}

/** Light that adds itself to what is behind it: rays, halos and pools. */
export function light(fragment: string, uniforms: Record<string, { value: unknown }> = {}, vertex = ""): ShaderMaterial {
  return new ShaderMaterial({
    defines: { FIRES },
    uniforms: { ...air, ...uniforms },
    vertexShader: `varying vec2 vUv;
varying vec3 vAt;
void main() {
  vUv = uv;
  vec4 at = modelMatrix * vec4(position, 1.0);
  ${vertex}
  vAt = at.xyz;
  gl_Position = projectionMatrix * viewMatrix * at;
}`,
    fragmentShader: `${shared}\nvarying vec2 vUv;\nvarying vec3 vAt;\n${fragment}`,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
  });
}
