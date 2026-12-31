import { DoubleSide, Mesh, PlaneGeometry, ShaderMaterial } from "three";
import { air, FIRES } from "../air.ts";
import shared from "../glsl/air.glsl?raw";

/** A bank of mist that drifts across, a unit wide and a unit tall. What stands nearer hides it, and it hides what is farther. */
export function mist({ thick, drifts, order }: { thick: number; drifts: number; order: number }): Mesh<PlaneGeometry, ShaderMaterial> {
  const bank = new Mesh(
    new PlaneGeometry(1, 1),
    new ShaderMaterial({
      defines: { FIRES },
      uniforms: { ...air, uThick: { value: thick }, uDrifts: { value: drifts } },
      vertexShader: `varying vec2 vUv;
varying vec3 vAt;
varying float vShape;
void main() {
  vUv = uv;
  vec4 at = modelMatrix * vec4(position, 1.0);
  vAt = at.xyz;
  vShape = length(modelMatrix[0].xyz) / length(modelMatrix[1].xyz);
  gl_Position = projectionMatrix * viewMatrix * at;
}`,
      fragmentShader: `${shared}
varying vec2 vUv;
varying vec3 vAt;
varying float vShape;
uniform float uThick;
uniform float uDrifts;
void main() {
  vec2 p = vec2(vUv.x * vShape * 1.5 + uTime * uDrifts, vUv.y * 1.8);
  float drawn = cloud(p + 0.6 * cloud(p * 1.7 - uTime * uDrifts * 0.7));
  float body = smoothstep(0.34, 0.78, drawn + 0.3 * (0.5 - vUv.y)) * smoothstep(0.0, 0.2, vUv.y) * smoothstep(1.0, 0.45, vUv.y) * smoothstep(0.0, 0.08, vUv.x) * smoothstep(1.0, 0.92, vUv.x);
  vec3 c = haze(normalize(vAt - cameraPosition)) * (0.95 + 0.4 * drawn) + silver(vec3(0.03, 0.04, 0.06)) * uStars * (0.4 + uMoonlight);
  gl_FragColor = vec4(c, body * uThick);
}`,
      transparent: true,
      depthWrite: false,
      side: DoubleSide,
    }),
  );
  bank.frustumCulled = false;
  bank.renderOrder = order;
  return bank;
}
