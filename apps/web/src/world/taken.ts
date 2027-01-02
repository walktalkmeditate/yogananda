import type { DayFlowerName } from "@yogananda/core";
import { Euler, InstancedMesh, Matrix4, Quaternion, type ShaderMaterial, Vector3 } from "three";
import { petalOf, petalsOf } from "./flower-shape.ts";
import { chance } from "./land/animals.ts";
import type { Adrift, Now, Spot3 } from "./land/land.ts";
import { stuff } from "./stuff.ts";

/** More than these aren't told apart. Where a flower has only a few petals, each of them is this many in the land, so that it has something to play with. */
const [MOST, FULL] = [44, 24];
/** How long a petal is on its way from the flower into the land, and how high it is lifted on that way. */
const [FLIES_S, LIFTED] = [12, 0.2];
/** How large it is on the flower, as a share of that one's width. */
const ON_THE_FLOWER = 0.26;

/** What has come loose from the flower at a master's own altar: how many petals, of which flower, and how much light each still has in it. */
export interface Loosened {
  name: DayFlowerName;
  many: number;
  light: number;
  from: Spot3 & { wide: number };
}

const smooth = (t: number): number => t * t * (3 - 2 * t);
const towards = (from: number, to: number, along: number): number => from + (to - from) * along;

/** The petals that a land has taken from the flower before its master. */
export class Taken {
  mesh: InstancedMesh | undefined;
  private name: DayFlowerName | undefined;
  private times = 1;
  /** How long ago each came loose while somebody looked on. The others were taken before. */
  private readonly ages = new Map<number, number>();
  private many: number | undefined;
  private readonly light = { value: 0 };

  /** Whether there is a new kind of petal that isn't drawn yet. */
  become(name: DayFlowerName): boolean {
    if (name === this.name) return false;
    this.discard();
    this.name = name;
    this.many = undefined;
    this.ages.clear();
    this.mesh = new InstancedMesh(petalOf(name), this.made(), MOST);
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    this.times = Math.ceil(FULL / petalsOf(name));
    return true;
  }

  private made(): ShaderMaterial {
    return stuff({
      bothSides: true,
      vertexColors: true,
      uniforms: { uHeart: this.light },
      also: ["uniform float uHeart;"],
      surface: `
  albedo = vTint * (0.85 + 0.3 * noise3(vOwn * 8.0));
  glows = silver(albedo * (mix(uHorizon, uZenith, 0.35) * 0.6 + uSunlight * 0.08 + vec3(0.5, 0.62, 0.9) * uMoonlight * 0.3)) + albedo * mix(FIRE, CORE, 0.6) * uLamps * 0.42;
  glows += (albedo + 0.1) * mix(FIRE, CORE, 0.45) * uHeart * 1.5 * exp(-3.0 * dot(vOwn, vOwn));`,
    });
  }

  /** `takes` says where in the land each of them is by now. */
  step({ many, light, from }: Loosened, takes: (nth: number) => Adrift, { time, passed }: Pick<Now, "time" | "passed">): void {
    const { mesh, ages } = this;
    if (!mesh) return;
    const now = Math.min(MOST, many * this.times);
    const fresh = now - (this.many ?? now);
    /* More than fall at once have fallen while nobody looked, and where nothing moves none is on its way. */
    if (passed && fresh <= this.times) for (let nth = now - fresh; nth < now; nth += 1) ages.set(nth, 0);
    this.many = now;
    this.light.value = light;
    const [place, turned, size, matrix, euler] = [new Vector3(), new Quaternion(), new Vector3(), new Matrix4(), new Euler()];
    for (let nth = 0; nth < now; nth += 1) {
      const to = takes(nth);
      const age = (ages.get(nth) ?? Infinity) + passed;
      if (ages.has(nth)) ages.set(nth, age);
      const along = smooth(Math.min(1, age / FLIES_S));
      const flies = Math.sin(Math.PI * along);
      const own = chance(nth * 5 + 2) * 6.28;
      const tumbles = Math.max(to.tumbles, Math.min(1, flies * 3));
      place.set(
        towards(from.x, to.x, along) + 0.04 * flies * Math.sin(time * 1.9 + own),
        towards(from.y, to.y, along) + LIFTED * flies + 0.02 * flies * Math.sin(time * 2.7 + own),
        towards(from.z, to.z, along),
      );
      euler.set(-Math.PI / 2 + tumbles * (0.9 + 1.1 * Math.sin(time * 1.3 + own)), tumbles * Math.sin(time * 0.9 + own * 2), to.turn + tumbles * time * 0.8, "YXZ");
      mesh.setMatrixAt(nth, matrix.compose(place, turned.setFromEuler(euler), size.setScalar(towards(from.wide * ON_THE_FLOWER, to.size, along))));
    }
    mesh.count = now;
    mesh.instanceMatrix.needsUpdate = true;
  }

  /** Nothing was given here, or it is a new day. */
  rest(): void {
    if (this.mesh) this.mesh.count = 0;
    this.many = undefined;
    this.ages.clear();
  }

  private discard(): void {
    if (!this.mesh) return;
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    (this.mesh.material as ShaderMaterial).dispose();
    this.mesh.dispose();
  }
}

interface Runs {
  /** How high the water is there, and how near and how far off they are on it. */
  high(x: number, z: number): number;
  near: number;
  far: number;
  /** How much of the way across the window it takes them in a second. */
  pace: number;
  size: number;
}

/** Petals on water: each drifts past at its own distance, and comes round again out of sight. */
export const onWater =
  ({ high, near, far, pace, size }: Runs) =>
  (nth: number, { time, wide, eye }: Now): Adrift => {
    const z = -near - (far - near) * chance(nth * 3 + 1) ** 1.5;
    const half = 0.56 * wide * (1 - z / eye.far);
    const share = (chance(nth * 3 + 2) + time * pace * (0.7 + 0.6 * chance(nth * 3 + 3))) % 1;
    const x = half * (2 * share - 1) + 0.04 * Math.sin(time * 0.31 + nth * 2.4);
    return { x, y: high(x, z) + 0.008 + 0.004 * Math.sin(time * 1.1 + nth), z, turn: nth * 2.4 + 0.3 * Math.sin(time * 0.17 + nth), tumbles: 0, size: size * (0.8 + 0.5 * chance(nth + 11)) };
  };
