import { Mesh, PlaneGeometry, ShaderMaterial } from "three";
import { air, FIRES } from "./air.ts";
import shared from "./glsl/air.glsl?raw";

/** How near the window it falls, and how much larger than the window its sheet is. */
const [BEFORE, WIDER] = [0.05, 1.3];

/** Rain before a place: thin streaks in the light there is, near ones faster and longer than far ones. */
export class Rain {
  readonly mesh: Mesh<PlaneGeometry, ShaderMaterial>;
  private readonly hard = { value: 0 };

  constructor() {
    this.mesh = new Mesh(
      new PlaneGeometry(1, 1),
      new ShaderMaterial({
        defines: { FIRES },
        uniforms: { ...air, uHard: this.hard, uWide: { value: 1 } },
        vertexShader: `varying vec2 vAt;
uniform float uWide;
void main() {
  vAt = position.xy * vec2(uWide, 1.0);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`,
        fragmentShader: `${shared}
varying vec2 vAt;
uniform float uHard;
float streaks(vec2 p, float many, float falls, float seed) {
  p.x += p.y * 0.055;
  float column = floor(p.x * many);
  float own = fract(sin(column * 91.7 + seed) * 4375.85);
  float run = p.y * many * 0.045 + uTime * falls * (0.8 + 0.4 * own) + own * 17.0;
  float drop = fract(sin(floor(run) * 57.3 + column * 13.1 + seed) * 9631.4);
  float across = abs(fract(p.x * many) - 0.3 - 0.4 * own);
  float along = fract(run);
  return smoothstep(0.09, 0.0, across) * smoothstep(0.0, 0.25, along) * smoothstep(0.62, 0.3, along) * step(drop, 0.2 + 0.65 * uHard);
}
void main() {
  float rain = 0.5 * streaks(vAt, 46.0, 2.6, 1.0) + 0.34 * streaks(vAt, 88.0, 2.1, 7.0) + 0.22 * streaks(vAt, 150.0, 1.7, 23.0);
  vec3 light = silver(uHorizon * 0.5 + vec3(0.05, 0.06, 0.08) * uStars) + vec3(0.012, 0.014, 0.018);
  gl_FragColor = vec4(light, rain * smoothstep(0.0, 0.25, uHard) * uSeen);
}`,
        transparent: true,
        depthWrite: false,
        depthTest: false,
      }),
    );
    this.mesh.position.z = BEFORE;
    this.mesh.renderOrder = 6;
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
  }

  setOut(wide: number): void {
    this.mesh.scale.set(wide * WIDER, WIDER, 1);
    (this.mesh.material.uniforms["uWide"] as { value: number }).value = wide;
  }

  fall(hard: number): void {
    this.hard.value = hard;
    this.mesh.visible = hard > 0.01;
  }
}
