import { Mesh, PlaneGeometry, ShaderMaterial } from "three";
import { air, FIRES } from "./air.ts";
import shared from "./glsl/air.glsl?raw";
import eyeLight from "./glsl/eye.glsl?raw";

/** Something of light laid over what is behind it. Its GLSL sets `c`, and `hides` for how much of what is behind it hides. */
function lightOver(size: number, glsl: string): Mesh<PlaneGeometry, ShaderMaterial> {
  const material = new ShaderMaterial({
    defines: { FIRES },
    uniforms: { ...air, uHow: { value: 0 } },
    vertexShader: `varying vec2 vP;
void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `${shared}
${eyeLight}
varying vec2 vP;
uniform float uHow;
void main() {
  if (uMirror > 0.5) discard;
  vec3 c = vec3(0.0);
  float hides = 0.0;
  ${glsl}
  gl_FragColor = vec4(c, hides);
}`,
    transparent: true,
    depthWrite: false,
    premultipliedAlpha: true,
  });
  const mesh = new Mesh(new PlaneGeometry(size, size), material);
  mesh.visible = false;
  return mesh;
}

const LINEAR = "c = pow(max(c, 0.0), vec3(1.9)) * 1.5;";

/** The eye that opens over the altar when the light has been offered three times. One unit is its ring. */
export const wokenEye = () =>
  lightOver(
    7,
    `
  float breath = 1.0 + 0.05 * sin(uTime * 1.2);
  float r = length(vP);
  c = spiritualEye(vP / (1.02 * breath), uTime) * uHow;
  ${LINEAR}
  c += mix(EMBER, FIRE, 0.7) * exp(-r * 1.1) * 0.7 * uHow * smoothstep(3.4, 2.0, r) * smoothstep(0.86, 1.04, r);
  hides = 0.94 * smoothstep(0.0, 0.5, uHow) * smoothstep(1.2, 0.95, r);`,
  );

/** The star that opens around the altar of five for someone who sits still: a ring of gold, a field of blue, and the star. One unit is the ring when it is wide open. */
export const openStar = () =>
  lightOver(
    2.9,
    `
  float wide = mix(0.12, 1.0, uHow) * (1.0 + 0.01 * sin(uTime * 0.5712));
  vec2 p = vP / wide;
  float r = length(p);
  float ring = exp(-sq((r - 1.0) / 0.017));
  c = mix(FIRE, CORE, 0.5) * (0.62 * ring + 0.2 * exp(-abs(r - 1.0) * 11.0));
  float opal = cloud(p * 2.2 + vec2(uTime * 0.012, 5.0 - uTime * 0.008));
  c += mix(vec3(0.055, 0.13, 0.46), vec3(0.012, 0.03, 0.17), smoothstep(0.0, 0.95, r)) * (0.55 + 0.9 * opal) * smoothstep(1.0, 0.93, r);
  vec2 s = vP / 0.2;
  float away = length(s);
  float edge = star(s, 0.62);
  float turn = atan(s.x, s.y);
  c += vec3(0.72, 0.84, 1.0) * (0.5 * exp(-max(edge, 0.0) * 4.2) + 0.2 * exp(-away * 0.8) + pow(abs(cos(turn * 2.5)), 90.0) * exp(-away * 0.75) * 0.5);
  c = mix(c, vec3(1.0, 0.995, 0.98), smoothstep(0.05, -0.05, edge));
  c *= uHow;
  ${LINEAR}
  hides = uHow * mix(0.6, 0.86, smoothstep(1.0, 0.93, r)) * smoothstep(1.45, 1.1, length(vP));
  c *= smoothstep(1.45, 1.2, length(vP));`,
  );

/** The ember of a stick that went out, on its way up. */
export const looseEmber = () =>
  lightOver(
    1,
    `
  float r = length(vP) * 2.0;
  float beats = 0.85 + 0.15 * sin(uTime * 7.0);
  c = (CORE * 5.0 * exp(-sq(r / 0.07)) + FIRE * 1.3 * exp(-sq(r / 0.17)) + EMBER * 0.8 * exp(-r * 6.5)) * smoothstep(1.0, 0.7, r) * uHow * beats;`,
  );

/** What was given to a flower, in its heart. One unit is as far as it reaches. */
export const heartLight = () => {
  const glow = lightOver(
    1,
    `
  float r = length(vP) * 2.0;
  c = (mix(FIRE, CORE, 0.5) * 0.5 * exp(-sq(r / 0.2)) + FIRE * 0.36 * exp(-r * 4.6)) * smoothstep(1.0, 0.55, r) * uHow * (0.92 + 0.08 * sin(uTime * 1.1));`,
  );
  glow.material.depthTest = false;
  glow.renderOrder = 10;
  return glow;
};

/** The light that forms in the dark glass of the last altar. Its ring is one unit out. */
export const formingEye = () =>
  lightOver(
    5,
    `
  float t = uHow;
  vec3 whirls = whirlingLight(vP * 0.8, uTime) * smoothstep(0.0, 0.35, t) * (1.0 - smoothstep(0.55, 1.0, t));
  c = whirls + spiritualEye(vP * mix(2.4, 1.05, smoothstep(0.3, 1.0, t)), uTime) * smoothstep(0.35, 1.0, t);
  ${LINEAR}
  c *= smoothstep(2.4, 1.6, length(vP));`,
  );

export function show(light: Mesh<PlaneGeometry, ShaderMaterial>, how: number): void {
  light.visible = how > 0.001;
  light.material.uniforms["uHow"]!.value = how;
}
