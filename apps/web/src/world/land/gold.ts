import { AdditiveBlending, BufferGeometry, Float32BufferAttribute, Points, ShaderMaterial, Vector3 } from "three";
import { air, FIRES } from "../air.ts";
import shared from "../glsl/air.glsl?raw";
import { dice } from "./rough.ts";

type Roll = () => number;

/** Points scattered over what a palace is made of. `on` gives a point of one part, and `share` how many of all the points are on it. */
interface Part {
  share: number;
  on(roll: Roll): [number, number, number];
}

const box = (x: number, y: number, wide: number, tall: number, deep = 0.3): Part["on"] => (roll) => {
  const side = roll();
  const [a, b] = [roll() - 0.5, roll()];
  /* Rows of windows and floors are where most of its light is. */
  const floor = Math.round(b * tall * 9) / 9;
  return side < 0.7 ? [x + a * wide, y + (roll() < 0.55 ? floor : b * tall), deep / 2] : [x + (roll() < 0.5 ? -0.5 : 0.5) * wide, y + b * tall, a * deep];
};
const dome = (x: number, y: number, size: number): Part["on"] => (roll) => {
  const [turn, up] = [roll() * Math.PI, roll()];
  const swell = Math.sin(Math.PI * Math.min(1, 0.32 + up * 0.72)) ** 0.8;
  return up > 0.94 ? [x, y + size * (1.3 + roll() * 0.5), 0] : [x + Math.cos(turn) * size * 0.62 * swell, y + up * size * 1.3, Math.sin(turn) * size * 0.5 * swell];
};
const arch = (x: number, y: number, wide: number, tall: number): Part["on"] => (roll) => {
  const t = roll();
  const turn = t * Math.PI;
  return t < 0.3 || t > 0.7 ? [x + (t < 0.5 ? -0.5 : 0.5) * wide, y + roll() * tall * 0.6, 0.2] : [x + Math.cos((turn - 0.3 * Math.PI) / 0.4) * wide * 0.5, y + tall * 0.6 + Math.sin((turn - 0.3 * Math.PI) / 0.4) * tall * 0.4, 0.2];
};

const PALACE: Part[] = [
  { share: 0.2, on: box(0, 0, 1.1, 0.62) },
  { share: 0.07, on: box(-0.86, 0, 0.62, 0.42) },
  { share: 0.07, on: box(0.86, 0, 0.62, 0.42) },
  { share: 0.05, on: box(-0.62, 0, 0.2, 0.86) },
  { share: 0.05, on: box(0.62, 0, 0.2, 0.86) },
  { share: 0.18, on: dome(0, 0.62, 0.42) },
  { share: 0.06, on: dome(-0.62, 0.86, 0.17) },
  { share: 0.06, on: dome(0.62, 0.86, 0.17) },
  { share: 0.04, on: dome(-1.06, 0.42, 0.15) },
  { share: 0.04, on: dome(1.06, 0.42, 0.15) },
  { share: 0.1, on: arch(0, 0, 0.34, 0.44) },
  { share: 0.04, on: arch(-0.86, 0, 0.2, 0.28) },
  { share: 0.04, on: arch(0.86, 0, 0.2, 0.28) },
];

const MANY = 16000;

/** "A vast palace of dazzling gold", which gathers out of the cloud and goes back into it. About two units wide. */
export function goldenPalace(): { points: Points<BufferGeometry, ShaderMaterial>; form(how: number): void } {
  const roll = dice(77);
  const [home, cloud, look]: number[][] = [[], [], []];
  for (let i = 0; i < MANY; i += 1) {
    let pick = roll();
    const part = PALACE.find(({ share }) => (pick -= share) < 0) ?? PALACE[0]!;
    home!.push(...part.on(roll));
    const from = new Vector3(roll() - 0.5, roll() - 0.3, roll() - 0.5).multiplyScalar(4.2);
    cloud!.push(from.x, from.y, from.z);
    look!.push(roll(), 0.35 + 0.65 * roll() ** 3);
  }
  const shape = new BufferGeometry();
  shape.setAttribute("position", new Float32BufferAttribute(home!, 3));
  shape.setAttribute("aCloud", new Float32BufferAttribute(cloud!, 3));
  shape.setAttribute("aLook", new Float32BufferAttribute(look!, 2));
  const material = new ShaderMaterial({
    defines: { FIRES },
    uniforms: { ...air, uForm: { value: 0 } },
    vertexShader: `attribute vec3 aCloud;
attribute vec2 aLook;
uniform float uForm;
uniform float uTime;
uniform float uHalfHigh;
varying float vBright;
void main() {
  float mine = smoothstep(aLook.x * 0.45, 0.55 + aLook.x * 0.45, uForm);
  vec3 swirl = aCloud + 0.35 * vec3(sin(uTime * 0.4 + aLook.x * 40.0), sin(uTime * 0.31 + aLook.x * 70.0), cos(uTime * 0.36 + aLook.x * 55.0));
  vec3 p = mix(swirl, position, mine * mine * (3.0 - 2.0 * mine));
  vec4 at = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * at;
  vBright = aLook.y * smoothstep(0.0, 0.25, uForm) * (0.35 + 0.65 * mine) * (0.75 + 0.35 * sin(uTime * (2.0 + aLook.x * 5.0) + aLook.x * 90.0));
  gl_PointSize = max(1.0, uHalfHigh * length(modelMatrix[0].xyz) * 0.0125 * (0.6 + aLook.y) * projectionMatrix[1][1] / -at.z);
}`,
    fragmentShader: `${shared}
varying float vBright;
void main() {
  if (uMirror > 0.5) discard;
  float r = length(gl_PointCoord - 0.5) * 2.0;
  gl_FragColor = vec4(mix(FIRE, CORE, 0.45) * vBright * (exp(-r * r * 4.0)) * 3.4, 1.0);
}`,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
  });
  const points = new Points(shape, material);
  points.frustumCulled = false;
  points.visible = false;
  points.renderOrder = 5;
  return {
    points,
    form(how) {
      points.visible = how > 0.002;
      material.uniforms["uForm"]!.value = how;
    },
  };
}
