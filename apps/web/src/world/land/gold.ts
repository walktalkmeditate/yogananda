import { AdditiveBlending, BufferGeometry, Float32BufferAttribute, Points, ShaderMaterial, Vector3 } from "three";
import { air, FIRES } from "../air.ts";
import shared from "../glsl/air.glsl?raw";
import { dice } from "./dice.ts";

type Roll = () => number;

/** Points scattered over what a palace is made of. `on` gives a point of one part, and `share` how many of all the points are on it. */
interface Part {
  share: number;
  on(roll: Roll): [number, number, number];
  /** Its color, if it isn't gold, and how much larger than others its points are. */
  tint?: [number, number, number];
  large?: number;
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

/** How far apart the arches of the hall are, and how many there are. */
const HALL = { apart: 0.85, arches: 15 };
/** "Dim lamps shed a multicolored glow." The only blue anywhere is the inner light's. */
const GLOWS: [number, number, number][] = [[0.075, 0.013, 0.01], [0.016, 0.042, 0.02], [0.08, 0.04, 0.009], [0.055, 0.018, 0.034]];
const row = (i: number) => -i * HALL.apart;
const pointed = (t: number): [number, number] => {
  const turn = (t - 0.5) * Math.PI;
  return [Math.sin(turn) * 0.5, 0.62 + 0.38 * Math.cos(turn) ** 0.72];
};
/** A hall of arches, one behind another, a unit wide and a unit high. Its floor is at 0. */
const HALL_PARTS: Part[] = [
  ...Array.from({ length: HALL.arches }, (_, i): Part[] => [
    { share: 0.026, on: (roll) => [...pointed(roll()), row(i)] },
    { share: 0.01, on: (roll) => pointed(roll()).map((one, axis) => (axis ? 0.62 + (one - 0.62) * 0.86 : one * 0.86)).concat(row(i)) as [number, number, number] },
    { share: 0.018, on: (roll) => [(roll() < 0.5 ? -1 : 1) * (0.5 - 0.07 * roll()), 0.62 * roll(), row(i)] },
    { share: 0.0006, large: 4, tint: GLOWS[2]!, on: (roll) => [0, 0.86 + 0.004 * roll(), row(i)] },
    { share: 0.0012, large: 3.4, tint: GLOWS[(i + 2) % GLOWS.length]!, on: (roll) => [roll() < 0.5 ? -0.46 : 0.46, 0.42, row(i) - HALL.apart / 2] },
  ]).flat(),
  /* The edges of the floor, which run to where the throne is. */
  { share: 0.07, on: (roll) => [(roll() < 0.5 ? -1 : 1) * 0.44, 0.002, -roll() * HALL.apart * HALL.arches] },
  { share: 0.06, on: (roll) => [(roll() < 0.5 ? -1 : 1) * 0.5, 0.64, -roll() * HALL.apart * HALL.arches] },
];

const MANY = 16000;
/** No course of it is drawn with a ruler, which would show from near by. */
const UNEVEN = 0.014;

export interface Golden {
  points: Points<BufferGeometry, ShaderMaterial>;
  /** How far it has gathered, and how brightly it shines. */
  form(how: number, bright?: number): void;
}

/** "A vast palace of dazzling gold", which gathers out of the cloud and goes back into it. About two units wide. */
export const goldenPalace = (): Golden => inGold(PALACE, 77);
export const goldenHall = (): Golden => inGold(HALL_PARTS, 34);

function inGold(parts: Part[], seed: number): Golden {
  const roll = dice(seed);
  const whole = parts.reduce((sum, { share }) => sum + share, 0);
  const [home, cloud, look, tint]: number[][] = [[], [], [], []];
  for (let i = 0; i < MANY; i += 1) {
    let pick = roll() * whole;
    const part = parts.find(({ share }) => (pick -= share) < 0) ?? parts[0]!;
    const [x, y, z] = part.on(roll);
    home!.push(x, y + (roll() - 0.5) * UNEVEN, z);
    const from = new Vector3(roll() - 0.5, roll() - 0.3, roll() - 0.5).multiplyScalar(4.2);
    cloud!.push(from.x, from.y, from.z);
    look!.push(roll(), 0.35 + 0.65 * roll() ** 3, part.large ?? 1);
    tint!.push(...(part.tint ?? [0, 0, 0]));
  }
  const shape = new BufferGeometry();
  shape.setAttribute("position", new Float32BufferAttribute(home!, 3));
  shape.setAttribute("aCloud", new Float32BufferAttribute(cloud!, 3));
  shape.setAttribute("aLook", new Float32BufferAttribute(look!, 3));
  shape.setAttribute("aTint", new Float32BufferAttribute(tint!, 3));
  const material = new ShaderMaterial({
    defines: { FIRES },
    uniforms: { ...air, uForm: { value: 0 }, uBright: { value: 1 } },
    vertexShader: `attribute vec3 aCloud;
attribute vec3 aLook;
attribute vec3 aTint;
uniform float uForm;
uniform float uBright;
uniform float uTime;
uniform float uHalfHigh;
varying float vBright;
varying vec3 vTint;
void main() {
  float mine = smoothstep(aLook.x * 0.45, 0.55 + aLook.x * 0.45, uForm);
  vec3 swirl = aCloud + 0.35 * vec3(sin(uTime * 0.4 + aLook.x * 40.0), sin(uTime * 0.31 + aLook.x * 70.0), cos(uTime * 0.36 + aLook.x * 55.0));
  vec3 p = mix(swirl, position, mine * mine * (3.0 - 2.0 * mine));
  vec4 at = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * at;
  vBright = uBright * aLook.y * smoothstep(0.0, 0.25, uForm) * (0.35 + 0.65 * mine) * (0.75 + 0.35 * sin(uTime * (2.0 + aLook.x * 5.0) + aLook.x * 90.0));
  /* From near by, its points stay fine, as the lights of a city do. */
  float near = length(modelMatrix[0].xyz) / -at.z;
  float large = near < 0.14 ? near : 0.14 + 0.14 * (near - 0.14);
  gl_PointSize = max(1.0, uHalfHigh * 0.0125 * (0.6 + aLook.y) * aLook.z * projectionMatrix[1][1] * large);
  vBright *= mix(1.0, 0.5, smoothstep(0.14, 0.7, near));
  vTint = aTint;
}`,
    fragmentShader: `${shared}
varying float vBright;
varying vec3 vTint;
void main() {
  if (uMirror > 0.5) discard;
  float r = length(gl_PointCoord - 0.5) * 2.0;
  vec3 shines = vTint.r > 0.0 ? vTint : mix(FIRE, CORE, 0.45);
  gl_FragColor = vec4(shines * vBright * (exp(-r * r * 4.0)) * 3.4, 1.0);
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
    form(how, bright = 1) {
      points.visible = how * bright > 0.002;
      material.uniforms["uBright"]!.value = bright;
      material.uniforms["uForm"]!.value = how;
    },
  };
}
