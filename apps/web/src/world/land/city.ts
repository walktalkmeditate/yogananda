import { BoxGeometry, BufferGeometry, ConeGeometry, CylinderGeometry, Float32BufferAttribute, Group, InstancedMesh, Matrix4, Mesh, Quaternion, Vector3 } from "three";
import { stuff } from "../stuff.ts";
import { dice } from "./rough.ts";

/** Old plaster and sandstone, with windows and arches in it. Some windows are lit after dark. */
const wall = () =>
  stuff({
    uniforms: {},
    alsoSurface: "",
    surface: `
  vec2 f = abs(vNormal.x) > abs(vNormal.z) ? vec2(vAt.z, vAt.y) : vec2(vAt.x, vAt.y);
  float broad = noise3(vAt * 1.7);
  float stains = noise(vec2(f.x * 9.0, f.y * 1.4)) * 0.6 + noise(f * 21.0) * 0.4;
  albedo = mix(vec3(0.42, 0.27, 0.16), vec3(0.5, 0.4, 0.28), broad) * (0.5 + 0.65 * stains) * vTint;
  if (abs(vNormal.y) < 0.5) {
    vec2 grid = f * vec2(2.6, 2.1);
    vec2 cell = floor(grid);
    vec2 w = fract(grid) - 0.5;
    float seed = hash(cell + 3.0);
    float arched = max(abs(w.x) - 0.17, w.y > 0.1 ? length(w - vec2(0.0, 0.1)) - 0.17 : abs(w.y + 0.06) - 0.2);
    float hole = smoothstep(0.02, -0.02, arched) * step(0.28, seed);
    float rim = smoothstep(0.07, 0.03, abs(arched)) * step(0.28, seed);
    albedo = mix(albedo * (1.0 + 0.4 * rim), vec3(0.02), hole);
    float lit = step(0.8, seed) * (0.75 + 0.25 * noise(vec2(uTime * 1.3, seed * 90.0)));
    glows = mix(FIRE, CORE, 0.35) * hole * lit * uLamps * (1.0 - smoothstep(0.3, 0.7, uDay)) * 1.5;
    float band = smoothstep(0.06, 0.02, abs(fract(f.y * 1.05) - 0.5));
    albedo *= 1.0 + 0.25 * band;
  }`,
  });

/** A temple's spire: square, swelling and closing in, with ribs up its sides and a ringed stone on top. A unit tall. */
function spire(): BufferGeometry {
  const shape = new BufferGeometry();
  const [rows, sides] = [22, 32];
  const [position, uv, index]: number[][] = [[], [], []];
  for (let i = 0; i <= rows; i += 1) {
    const t = i / rows;
    const body = t < 0.86 ? 0.135 * (1 - (t / 0.9) ** 1.9) + 0.026 : t < 0.93 ? 0.062 : 0.02 * (1 - (t - 0.93) / 0.07);
    for (let j = 0; j <= sides; j += 1) {
      const turn = (j / sides) * 2 * Math.PI;
      const square = 1 / Math.max(Math.abs(Math.cos(turn)), Math.abs(Math.sin(turn)));
      const ribs = 1 + 0.07 * Math.sign(Math.sin(turn * 12)) * (t < 0.86 ? 1 : 0);
      const wide = body * (t < 0.84 ? Math.min(square, 1.28) * ribs : 1);
      position!.push(Math.cos(turn) * wide, t, Math.sin(turn) * wide);
      uv!.push(j / sides, t);
      if (i && j) {
        const at = i * (sides + 1) + j;
        index!.push(at - sides - 2, at - 1, at, at - sides - 2, at, at - sides - 1);
      }
    }
  }
  shape.setAttribute("position", new Float32BufferAttribute(position!, 3));
  shape.setAttribute("uv", new Float32BufferAttribute(uv!, 2));
  shape.setIndex(index!);
  shape.computeVertexNormals();
  return shape;
}

interface City {
  /** How far along the bank it runs, in its own units, and how high its buildings are on the whole. */
  long: number;
  high: number;
  seed: number;
}

/** The steps of Benares going down to the river, and over them the old city with its temples. The river is at 0, on the side of +z. */
export function city({ long, high, seed }: City): Group {
  const roll = dice(seed);
  const town = new Group();
  const stone = wall();
  const steps = stuff({
    surface: `
  float worn = noise(vAt.xz * 7.0) * 0.6 + noise(vAt.xz * 31.0) * 0.4;
  albedo = vec3(0.4, 0.31, 0.22) * (0.45 + 0.7 * worn) * (n.y > 0.5 ? 1.15 : 0.62);`,
  });
  const flight = 13;
  for (let i = 0; i < flight; i += 1) {
    const step = new Mesh(new BoxGeometry(long, 0.075, 4), steps);
    step.position.set(0, -0.03 + i * 0.075, -2 - i * 0.14);
    town.add(step);
  }
  const boxes: { at: Vector3; size: Vector3; tone: number }[] = [];
  const top = flight * 0.075;
  for (let row = 0; row < 3; row += 1) {
    for (let x = -long / 2; x < long / 2; ) {
      const wide = 0.7 + roll() * 1.5;
      const tall = high * (0.45 + 0.5 * roll() + row * 0.32);
      const z = -2.4 - row * 1.3 - roll() * 0.5;
      const tone = 0.7 + 0.5 * roll();
      boxes.push({ at: new Vector3(x + wide / 2, top + tall / 2 - 0.1, z), size: new Vector3(wide * 0.98, tall, 1.3), tone });
      if (roll() < 0.6) boxes.push({ at: new Vector3(x + wide * (0.3 + 0.4 * roll()), top + tall + 0.14, z), size: new Vector3(wide * (0.3 + 0.3 * roll()), 0.5 + 0.4 * roll(), 0.8), tone });
      if (row === 0 && roll() < 0.5) {
        for (const side of [-1, 1]) boxes.push({ at: new Vector3(x + wide / 2 + (side * wide) / 2, top + tall * 0.42, z + 0.72), size: new Vector3(0.34, tall * 1.02, 0.34), tone: tone * 1.05 });
      }
      x += wide;
    }
  }
  const houses = new InstancedMesh(new BoxGeometry(1, 1, 1), stone, boxes.length);
  boxes.forEach(({ at, size }, i) => houses.setMatrixAt(i, new Matrix4().compose(at, new Quaternion(), size)));
  houses.frustumCulled = false;
  town.add(houses);

  const temple = stuff({
    surface: `
  float ribs = 0.75 + 0.4 * smoothstep(0.35, 0.5, abs(fract(vUv.x * 12.0) - 0.5));
  float rows = 0.8 + 0.3 * smoothstep(0.3, 0.5, abs(fract(vUv.y * 26.0) - 0.5));
  albedo = vec3(0.4, 0.23, 0.14) * ribs * rows * (0.7 + 0.5 * noise3(vAt * 7.0));
  gloss = step(0.93, vUv.y) * 0.9;
  albedo = mix(albedo, vec3(0.7, 0.45, 0.13), step(0.93, vUv.y));`,
  });
  const spires = 7;
  for (let i = 0; i < spires; i += 1) {
    const tall = high * (1.35 + 0.85 * roll());
    const one = new Mesh(spire(), temple);
    one.position.set(((i + 0.2 + 0.6 * roll()) / spires - 0.5) * long, top - 0.1, -2.1 - roll() * 1.8);
    one.scale.setScalar(tall);
    town.add(one);
    for (const side of [-1, 1]) {
      const small = new Mesh(one.geometry, temple);
      small.position.set(one.position.x + side * tall * 0.17, one.position.y, one.position.z + 0.16 * tall);
      small.scale.setScalar(tall * 0.5);
      town.add(small);
    }
  }
  const palm = stuff({ bothSides: true, surface: "albedo = vec3(0.34, 0.2, 0.09) * (0.55 + 0.6 * noise(vUv * vec2(50.0, 4.0))); glows = inSunlight(albedo, 0.1);" });
  for (let i = 0; i < 9; i += 1) {
    const shade = new Mesh(new ConeGeometry(0.42, 0.16, 18, 1, true), palm);
    shade.position.set((roll() - 0.5) * long * 0.9, 0.62 + roll() * 0.3, -0.2 - roll() * 0.9);
    shade.rotation.set(0.25 * (roll() - 0.3), 0, 0.35 * (roll() - 0.5));
    const pole = new Mesh(new CylinderGeometry(0.012, 0.012, 0.7, 5), palm);
    pole.position.copy(shade.position).y -= 0.3;
    town.add(shade, pole);
  }
  return town;
}
