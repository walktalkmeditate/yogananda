import { AdditiveBlending, BufferAttribute, BufferGeometry, Points, ShaderMaterial } from "three";
import { air, FIRES } from "../air.ts";
import shared from "../glsl/air.glsl?raw";
import { chance } from "./animals.ts";
import type { Placed } from "./photograph.ts";

/** Part of a photograph where windows and lamps are lit after dark, and how many. */
export interface Lit {
  from: [column: number, row: number];
  to: [column: number, row: number];
  many: number;
}

interface How {
  /** How far from the eye each stands. */
  away(column: number, row: number, placed: Placed): number;
  /** How large one is, as a share of its distance. */
  size: number;
}

/** Small lights that come on over a town as it gets dark, a few at a time. */
export class NightLights {
  readonly points: Points<BufferGeometry, ShaderMaterial>;
  private readonly spots: [number, number][];

  constructor(parts: Lit[], private readonly how: How) {
    this.spots = parts.flatMap(({ from, to, many }, k) => Array.from({ length: many }, (_, i): [number, number] => [from[0] + (to[0] - from[0]) * chance(i * 3.1 + k * 41), from[1] + (to[1] - from[1]) * chance(i * 5.7 + k * 17 + 2)]));
    const shape = new BufferGeometry();
    shape.setAttribute("position", new BufferAttribute(new Float32Array(this.spots.length * 3), 3));
    shape.setAttribute("aSeed", new BufferAttribute(new Float32Array(this.spots.map((_, i) => chance(i + 11))), 1));
    this.points = new Points(
      shape,
      new ShaderMaterial({
        defines: { FIRES },
        uniforms: air,
        vertexShader: `attribute float aSeed;
uniform float uTime;
uniform float uHalfHigh;
uniform float uDay;
uniform float uLamps;
uniform float uSeen;
varying float vBright;
void main() {
  vec4 at = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * at;
  float dusk = 1.0 - smoothstep(0.12, 0.62, uDay + 0.34 * aSeed);
  vBright = uSeen * dusk * uLamps * (0.35 + 0.65 * fract(aSeed * 7.3)) * (0.86 + 0.14 * sin(uTime * (1.5 + 4.0 * aSeed) + aSeed * 90.0));
  gl_PointSize = max(2.0, uHalfHigh * ${how.size.toFixed(4)} * projectionMatrix[1][1] * (1.2 + 1.3 * aSeed));
}`,
        fragmentShader: `${shared}
varying float vBright;
void main() {
  float r = length(gl_PointCoord - 0.5) * 2.0;
  float body = 3.4 * smoothstep(0.17, 0.05, r) + 0.6 * exp(-r * 4.2) * (1.0 - r);
  gl_FragColor = vec4(mix(FIRE, CORE, 0.45) * max(0.0, body) * vBright, 1.0);
}`,
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending,
      }),
    );
    this.points.frustumCulled = false;
    this.points.renderOrder = 4;
  }

  place(placed: Placed): void {
    const position = this.points.geometry.getAttribute("position") as BufferAttribute;
    this.spots.forEach(([column, row], i) => {
      const { x, y, z } = placed.at(column, row, this.how.away(column, row, placed) * 0.985);
      position.setXYZ(i, x, y, z);
    });
    position.needsUpdate = true;
  }
}
