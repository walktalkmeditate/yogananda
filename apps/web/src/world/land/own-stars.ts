import { BufferGeometry, Float32BufferAttribute, Group, Line, ShaderMaterial } from "three";
import { air, FIRES } from "../air.ts";
import shared from "../glsl/air.glsl?raw";
import type { Spot3 } from "./land.ts";

/** Stars this visitor has set, and a thread of light from each to the one before it. */
export function ownStars(): { group: Group; set(places: Spot3[]): void } {
  const group = new Group();
  const thread = new Line(
    new BufferGeometry(),
    new ShaderMaterial({ defines: { FIRES }, uniforms: air, vertexShader: "void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }", fragmentShader: `${shared}\nvoid main() { gl_FragColor = vec4(mix(FIRE, vec3(1.0), 0.6) * 0.5, 0.42); }`, transparent: true, depthWrite: false }),
  );
  thread.frustumCulled = false;
  group.add(thread);
  return {
    group,
    set(places) {
      thread.visible = places.length > 1;
      if (thread.visible) thread.geometry.setAttribute("position", new Float32BufferAttribute(places.flatMap(({ x, y, z }) => [x, y, z]), 3));
    },
  };
}
