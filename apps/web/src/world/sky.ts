import { BackSide, Mesh, ShaderMaterial, SphereGeometry } from "three";
import { air, FIRES } from "./air.ts";
import shared from "./glsl/air.glsl?raw";
import look from "./glsl/sky.frag.glsl?raw";

/** The sky all around, which is as far as anything can be seen. */
export function makeSky(): Mesh {
  const material = new ShaderMaterial({
    defines: { FIRES },
    uniforms: air,
    vertexShader: `varying vec3 vWay;
void main() {
  vWay = position;
  vec4 at = projectionMatrix * vec4(position * 500.0, 1.0);
  gl_Position = at.xyww;
}`,
    fragmentShader: `${shared}\n${look}`,
    side: BackSide,
    depthWrite: false,
  });
  const sky = new Mesh(new SphereGeometry(1, 48, 32), material);
  sky.frustumCulled = false;
  sky.renderOrder = -10;
  return sky;
}
