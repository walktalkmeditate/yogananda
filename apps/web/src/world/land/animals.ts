import { BufferGeometry, Float32BufferAttribute, Group, Mesh, type ShaderMaterial, SphereGeometry } from "three";
import { stuff } from "../stuff.ts";

const smooth = (t: number) => {
  const v = Math.min(1, Math.max(0, t));
  return v * v * (3 - 2 * v);
};

/** The outline of a swimmer at each step from nose (0) to tail (1): how high its back is, how low its belly, how wide it is. */
type Body = (t: number) => { back: number; belly: number; wide: number };

function swimmerShape(body: Body): BufferGeometry {
  const [steps, around] = [34, 14];
  const [position, index]: number[][] = [[], []];
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    const { back, belly, wide } = body(t);
    for (let j = 0; j <= around; j += 1) {
      const turn = (j / around) * 2 * Math.PI;
      const up = Math.sin(turn);
      position!.push(0.5 - t, up > 0 ? up * back : up * belly, Math.cos(turn) * wide);
      if (i && j) {
        const at = i * (around + 1) + j;
        index!.push(at - around - 2, at - 1, at, at - around - 2, at, at - around - 1);
      }
    }
  }
  const shape = new BufferGeometry();
  shape.setAttribute("position", new Float32BufferAttribute(position!, 3));
  shape.setAttribute("uv", new Float32BufferAttribute(new Float32Array((position!.length / 3) * 2), 2));
  shape.setIndex(index!);
  shape.computeVertexNormals();
  return shape;
}

/** A flat fin from the points of its outline. */
function fin(points: [number, number, number][]): BufferGeometry {
  const shape = new BufferGeometry();
  shape.setAttribute("position", new Float32BufferAttribute(points.flat(), 3));
  shape.setAttribute("uv", new Float32BufferAttribute(new Float32Array(points.length * 2), 2));
  shape.setIndex(points.slice(2).flatMap((_, i) => [0, i + 1, i + 2]));
  shape.computeVertexNormals();
  return shape;
}

const hide = (back: string, belly: string): ShaderMaterial =>
  stuff({ bothSides: true, surface: `albedo = mix(${belly}, ${back}, smoothstep(-0.5, 0.35, n.y)) * (0.85 + 0.25 * noise3(vOwn * 20.0)); gloss = 0.16; open = 0.6;` });

const swim = (nose: number, thick: number, at: number): Body => (t) => {
  const full = Math.sin(Math.PI * Math.min(1, t ** at)) ** 0.8 * (1 - 0.5 * smooth((t - 0.55) / 0.45)) + 0.05 * (1 - t);
  const beak = nose * Math.max(0, 1 - t / 0.09);
  return { back: Math.max(0.004, thick * full - beak * 0.4), belly: Math.max(0.004, thick * 0.86 * full - beak * 0.4), wide: Math.max(0.003, thick * 0.8 * full) };
};

/** A fish of Galilee, a unit long, facing +x. */
export function fish(): Group {
  const silver = hide("vec3(0.26, 0.3, 0.32)", "vec3(0.75, 0.76, 0.74)");
  const one = new Group();
  one.add(new Mesh(swimmerShape(swim(0, 0.17, 0.72)), silver), new Mesh(fin([[-0.42, 0, 0], [-0.62, 0.17, 0], [-0.55, 0, 0], [-0.62, -0.17, 0]]), silver), new Mesh(fin([[0.18, 0.14, 0], [0.02, 0.27, 0], [-0.22, 0.2, 0], [-0.24, 0.1, 0]]), silver));
  return one;
}

/** A dolphin, a unit long, facing +x. The one in the Ganges has a longer beak and hardly any fin. */
export function dolphin(river = false): Group {
  const gray = river ? hide("vec3(0.28, 0.25, 0.23)", "vec3(0.42, 0.37, 0.34)") : hide("vec3(0.1, 0.12, 0.15)", "vec3(0.5, 0.52, 0.54)");
  const one = new Group();
  one.add(
    new Mesh(swimmerShape(swim(river ? 0.05 : 0.035, 0.115, 0.6)), gray),
    new Mesh(fin([[0.06, 0.1, 0], [-0.06, river ? 0.13 : 0.215, 0], [-0.12, river ? 0.13 : 0.205, 0], [-0.1, 0.09, 0]]), gray),
    new Mesh(fin([[-0.44, 0.0, 0], [-0.56, 0.012, 0.13], [-0.52, 0, 0], [-0.56, 0.012, -0.13]]), gray),
    new Mesh(fin([[0.2, -0.05, 0.07], [0.09, -0.13, 0.17], [0.07, -0.07, 0.07]]), gray),
  );
  return one;
}

/** A gray whale's back, a unit long, facing +x, with knuckles where others have a fin. */
export function whale(): Group {
  const skin = stuff({ bothSides: true, surface: "float spots = smoothstep(0.55, 0.75, noise3(vOwn * 26.0)); albedo = mix(vec3(0.12, 0.13, 0.14), vec3(0.4, 0.4, 0.38), spots * 0.6); gloss = 0.5;" });
  const one = new Group();
  one.add(new Mesh(swimmerShape(swim(0.02, 0.105, 0.62)), skin));
  for (let i = 0; i < 6; i += 1) {
    const bump = new Mesh(new SphereGeometry(0.017 - 0.0016 * i, 8, 6), skin);
    bump.position.set(-0.17 - i * 0.045, 0.082 - i * 0.0105, 0);
    one.add(bump);
  }
  one.add(new Mesh(fin([[-0.44, 0, 0], [-0.55, 0.02, 0.19], [-0.52, 0.01, 0], [-0.55, 0.02, -0.19]]), skin));
  return one;
}

/** Something that comes up out of the water, goes over, and is gone, `t` from 0 to 1. */
export function leap(one: Group, t: number, at: { x: number; y: number; z: number }, { long, reach, high, facing, rolls = 0 }: { long: number; reach: number; high: number; facing: 1 | -1; rolls?: number }): void {
  one.visible = t > 0 && t < 1;
  if (!one.visible) return;
  one.scale.set(long * facing, long, long);
  one.position.set(at.x + facing * reach * (t - 0.5), at.y + high * 4 * t * (1 - t) - long * 0.12, at.z);
  one.rotation.z = facing * (rolls ? rolls * Math.cos(Math.PI * t) : Math.atan2(high * 4 * (1 - 2 * t), reach));
}

/** When something shy comes up: how far along it is, and which time this is. `since` is how long someone has been still enough. */
export function surfacing(since: number, every: number, lasts: number): { t: number; nth: number } {
  if (since <= 0) return { t: 0, nth: 0 };
  return { t: ((since % every) - 1.2) / lasts, nth: Math.floor(since / every) };
}

/** A number from 0 to 1 that is always the same for the same number. */
export const chance = (n: number): number => {
  const v = Math.sin(n * 127.1 + 3.7) * 43758.5453;
  return v - Math.floor(v);
};

/** How long someone has to be still before anything shy comes. */
export const SHY_AFTER_S = 9;

/** Birds crossing the sky: thin wings that beat and rest. They fly from one side to the other, and come again. */
export function flock(many: number, { y, z, wide, size, pace }: { y: number; z: number; wide: number; size: number; pace: number }): { group: Group; step(time: number, shown: boolean): void } {
  const group = new Group();
  const dark = stuff({ bothSides: true, surface: "albedo = vec3(0.05);", moves: "p.y += (0.42 * sin(uTime * 7.5 + modelMatrix[3][1] * 9.0) * smoothstep(-0.2, 0.7, sin(uTime * 0.6 + modelMatrix[3][1] * 5.0)) + 0.16) * abs(p.x) * 1.4 - 0.32 * p.x * p.x;" });
  const wings = new BufferGeometry();
  const [position, index]: number[][] = [[], []];
  for (let i = 0; i <= 10; i += 1) {
    const x = i / 5 - 1;
    const deep = 0.17 * (1 - Math.abs(x)) ** 0.6 + 0.012;
    position!.push(x, 0, -deep * 0.45 + 0.13 * Math.abs(x), x, 0, deep * 0.55 + 0.13 * Math.abs(x));
    if (i) index!.push(i * 2 - 2, i * 2 - 1, i * 2 + 1, i * 2 - 2, i * 2 + 1, i * 2);
  }
  wings.setAttribute("position", new Float32BufferAttribute(position!, 3));
  wings.setAttribute("uv", new Float32BufferAttribute(new Float32Array(44), 2));
  wings.setIndex(index!);
  wings.computeVertexNormals();
  const birds = Array.from({ length: many }, (_, i) => {
    const bird = new Mesh(wings, dark);
    bird.scale.setScalar(size * (0.85 + 0.3 * chance(i)));
    group.add(bird);
    return bird;
  });
  return {
    group,
    step(time, shown) {
      group.visible = shown;
      if (!shown) return;
      const crosses = (wide * 2.6) / pace;
      const along = ((time % crosses) / crosses) * 2.6 - 1.3;
      birds.forEach((bird, i) => {
        const back = Math.ceil(i / 2) * (i % 2 ? 1 : -1);
        bird.position.set(along * wide - Math.abs(back) * size * 2.6, y + 0.5 * size * Math.sin(time * 0.3 + i) + Math.abs(back) * size * 0.7 * chance(i + 9), z + back * size * 1.8);
        bird.rotation.y = -Math.PI / 2;
      });
    },
  };
}
