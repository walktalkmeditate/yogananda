import { type BufferGeometry, CylinderGeometry, Group, Matrix4, Mesh, PlaneGeometry, Quaternion, SphereGeometry, Vector3 } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { seeded } from "../scenes/drawing.ts";
import { turned } from "./brass.ts";
import type { Life } from "./life.ts";
import { footShadow, type Mood, type Thing, wanders, Warmth } from "./things.ts";

const UP = new Vector3(0, 1, 0);
/** How far it has to have grown before it comes out of the seed, has branches, flowers, and has a bird in it. */
const [SPROUTS, BRANCHES, FLOWERS, LODGES] = [0.018, 0.2, 0.34, 0.8];
/** How tall it is in the end, and how high the earth lies. */
const [TALLEST, EARTH] = [0.66, 0.05];
/** As the beads of a flower's head are set, each this much of a turn on from the last. */
const GOLDEN = 2.399963;

/** A leaf or a petal, which begins at 0 and reaches up. Its tip bends over. */
export function leafShape(long: number, wide: number, bends = 0.2, widest = 0.75, steps = 5): BufferGeometry {
  const shape = new PlaneGeometry(1, 1, 2, steps).translate(0, 0.5, 0);
  const spots = shape.getAttribute("position");
  for (let i = 0; i < spots.count; i += 1) {
    const [x, y] = [spots.getX(i), spots.getY(i)];
    spots.setXYZ(i, x * wide * Math.sin(Math.PI * Math.min(1, 0.04 + 0.96 * y) ** widest), y * long, long * (bends * y * y - 0.16 * Math.abs(x)));
  }
  shape.computeVertexNormals();
  return shape;
}

/** Many copies of a shape in one. */
export function gathered(parts: [shape: BufferGeometry, place: Matrix4][]): BufferGeometry {
  const moved = parts.map(([shape, place]) => shape.clone().applyMatrix4(place));
  const all = mergeGeometries(moved);
  for (const one of moved) one.dispose();
  return all;
}

/** At `from`, with what reaches up in it turned toward `to`, and around that by `turn`. */
const placed = (from: Vector3, to: Vector3, turn: number, size = 1): Matrix4 =>
  new Matrix4().compose(from, new Quaternion().setFromUnitVectors(UP, to.clone().normalize()).multiply(new Quaternion().setFromAxisAngle(UP, turn)), new Vector3(size, size, size));

interface Grown {
  wood: BufferGeometry;
  leaves: BufferGeometry;
  flowers?: BufferGeometry;
  /** Where a bird sits. */
  perch: Vector3;
}

function grow(grown: number): Grown {
  const random = seeded(33);
  const high = TALLEST * grown ** 0.62;
  const thick = 0.005 + 0.013 * grown;
  const along = (t: number): Vector3 => new Vector3(0.035 * Math.sin(t * 4.2) * t * grown, high * t, 0.02 * Math.sin(t * 3.1 + 1) * t);
  const stem = new CylinderGeometry(thick * 0.32, thick, 1, 8, 12).translate(0, 0.5, 0);
  const spots = stem.getAttribute("position");
  for (let i = 0; i < spots.count; i += 1) {
    const at = along(spots.getY(i));
    spots.setXYZ(i, spots.getX(i) + at.x, at.y, spots.getZ(i) + at.z);
  }
  stem.computeVertexNormals();

  const wood: [BufferGeometry, Matrix4][] = [[stem, new Matrix4()]];
  const leaves: [BufferGeometry, Matrix4][] = [];
  const flowers: [BufferGeometry, Matrix4][] = [];
  const tips: { at: Vector3; to: Vector3 }[] = [{ at: along(1), to: UP }];
  const leaf = leafShape(1, 0.52, -0.28);
  const petal = leafShape(0.02, 0.02, -0.3, 1.5, 2);
  /* The first two leaves of a mustard are hearts. */
  for (const side of [-1, 1]) leaves.push([leaf, placed(along(Math.min(1, 0.12 / Math.max(0.12, high))), new Vector3(side, 0.55, 0.15), side * 0.3, 0.05)]);

  const branches = Math.round(Math.max(0, grown - BRANCHES) * 11);
  for (let i = 0; i < branches; i += 1) {
    const t = 0.3 + (0.58 * i) / Math.max(1, branches - 1);
    const turn = i * GOLDEN + 0.4;
    const long = high * (0.5 - 0.3 * t) * (0.85 + 0.3 * random());
    const to = new Vector3(Math.cos(turn), 0.95 + 0.3 * random(), Math.sin(turn) * 0.8).normalize();
    wood.push([new CylinderGeometry(thick * 0.2, thick * 0.46, 1, 6).translate(0, 0.5, 0), placed(along(t), to, 0).multiply(new Matrix4().makeScale(1, long, 1))]);
    const end = along(t).addScaledVector(to, long);
    tips.push({ at: end, to });
    for (const share of [0.35, 0.65]) leaves.push([leaf, placed(along(t).addScaledVector(to, long * share), new Vector3(Math.cos(turn + 2 * share), 0.35, Math.sin(turn + 2 * share)), random() * 6, 0.055 + 0.02 * random())]);
  }
  const many = Math.round(2 + 14 * grown);
  if (high > 0.1)
    for (let i = 0; i < many; i += 1) {
      const t = 0.14 + (0.7 * i) / many;
      const turn = i * GOLDEN;
      leaves.push([leaf, placed(along(t), new Vector3(Math.cos(turn), 0.5 + 0.5 * t, Math.sin(turn)), random() * 0.6, (0.12 - 0.07 * t) * Math.min(1, 0.4 + grown * 2))]);
    }
  if (grown > FLOWERS)
    for (const { at, to } of tips) {
      const heads = Math.round(5 + 7 * grown);
      for (let i = 0; i < heads; i += 1) {
        const turn = i * GOLDEN;
        const out = 0.006 + 0.0042 * Math.sqrt(i) * 2;
        const head = at.clone().addScaledVector(to, 0.02 - 0.0035 * i).add(new Vector3(Math.cos(turn) * out * 1.5, 0, Math.sin(turn) * out * 1.5));
        const faces = new Vector3(Math.cos(turn) * 0.9, 0.9, Math.sin(turn) * 0.9 + 0.5).normalize();
        /* Four petals, set as a cross. */
        for (let side = 0; side < 4; side += 1) flowers.push([petal, placed(head, faces, 0).multiply(new Matrix4().makeRotationY((side * Math.PI) / 2)).multiply(new Matrix4().makeRotationX(1.25))]);
      }
    }
  const perch = tips.at(-1)!.at;
  return { wood: gathered(wood), leaves: gathered(leaves), ...(flowers.length && { flowers: gathered(flowers) }), perch };
}

/** A small brown bird that looks around. It faces +x, and its feet are at 0. */
class Bird {
  readonly group = new Group();
  private readonly head = new Group();
  private readonly wings: Mesh[];

  constructor(warmth: Warmth) {
    const plumage = warmth.of(`
  float barbs = noise(vec2(vOwn.x * 260.0, vOwn.y * 90.0)) * 0.5 + noise3(vOwn * 120.0) * 0.5;
  albedo = mix(vec3(0.42, 0.33, 0.23), vec3(0.16, 0.095, 0.05), smoothstep(-0.008, 0.014, vOwn.y)) * (0.65 + 0.6 * barbs);`, { bothSides: true });
    const dark = warmth.of("albedo = vec3(0.025, 0.018, 0.014); gloss = 0.5;");
    const body = new Mesh(new SphereGeometry(1, 16, 12).scale(0.046, 0.032, 0.029), plumage);
    body.position.y = 0.034;
    body.rotation.z = 0.32;
    const tail = new Mesh(new PlaneGeometry(0.055, 0.017).translate(-0.05, 0, 0).rotateX(-1.2), plumage);
    tail.position.set(-0.018, 0.026, 0);
    tail.rotation.z = 0.12;
    const face = new Mesh(new SphereGeometry(0.022, 14, 10), plumage);
    const beak = new Mesh(new CylinderGeometry(0.0004, 0.006, 0.018, 8).rotateZ(-Math.PI / 2).translate(0.028, -0.002, 0), dark);
    const eyes = [-1, 1].map((side) => new Mesh(new SphereGeometry(0.0034, 8, 6).translate(0.012, 0.005, side * 0.0185), dark));
    this.head.add(face, beak, ...eyes);
    this.head.position.set(0.034, 0.066, 0);
    this.wings = [-1, 1].map((side) => {
      const wing = new Mesh(leafShape(0.072, 0.034, 0.1).rotateX(-Math.PI / 2).rotateY(Math.PI / 2 - side * 0.14), plumage);
      wing.position.set(0.02, 0.05, side * 0.022);
      return wing;
    });
    this.group.add(body, tail, this.head, ...this.wings);
  }

  /** `flies` is how far it has flown up, 0 to 1. */
  be(time: number, awake: number, flies: number): void {
    /* It looks somewhere, and then at once somewhere else. */
    const look = time / 1.9;
    const aim = (nth: number): number => 1.1 * Math.sin(nth * 12.9898) * Math.sin(nth * 4.1);
    const turn = Math.min(1, (look % 1) * 7);
    this.head.rotation.y = (aim(Math.floor(look) - 1) * (1 - turn) + aim(Math.floor(look)) * turn) * awake;
    this.head.rotation.z = 0.12 * Math.sin(Math.floor(look) * 7.3) * awake;
    const beats = flies > 0.01 ? Math.sin(time * 34) : 0;
    this.wings.forEach((wing, i) => (wing.rotation.x = (i ? -1 : 1) * (1.12 - 1.1 * Math.min(1, flies * 8) + 0.75 * beats * Math.min(1, flies * 8))));
  }
}

/** "The least of all seeds: but when it is grown, it is the greatest among herbs, and becometh a tree, so that the birds of the air come and lodge in the branches thereof." It grows with the hours that somebody has sat. */
export class Mustard implements Thing {
  readonly group = new Group();
  /** How high the middle of it is, for a hand to find. */
  readonly middle: number;
  private readonly warmth = new Warmth();
  private readonly plant = new Group();
  private readonly bird: Bird | undefined;
  private readonly perch = new Vector3();

  constructor(grown: number) {
    const clay = this.warmth.of("float worn = noise3(vOwn * 40.0); albedo = vec3(0.4, 0.17, 0.085) * (0.5 + 0.7 * worn); n = bumped(n, worn, 0.0006);", { bothSides: true });
    const earth = this.warmth.of("float crumbs = noise3(vOwn * 120.0) * 0.6 + noise3(vOwn * 300.0) * 0.4; albedo = vec3(0.075, 0.045, 0.028) * (0.4 + 1.2 * crumbs); n = bumped(n, crumbs, 0.0022);");
    const wide = 0.085 + 0.045 * grown;
    const dish = new Mesh(turned([[0, 0], [0.62, 0], [0.7, 0.03], [0.94, 0.5], [1, 0.62], [0.96, 0.64], [0.88, 0.52], [0, 0.5]].map(([out, high]) => [out! * wide, high! * 0.085]), 36), clay);
    const soil = new Mesh(turned([[0.9, 0.52], [0.6, 0.64], [0.25, 0.7], [0, 0.71]].map(([out, high]) => [out! * wide, high! * 0.085]), 28), earth);
    this.group.add(dish, soil, footShadow(wide * 2.9, wide * 2.5));
    this.middle = grown < SPROUTS ? EARTH : Math.max(EARTH, TALLEST * grown ** 0.62 * 0.5);
    if (grown < SPROUTS) {
      const seed = new Mesh(new SphereGeometry(0.0115, 12, 9), this.warmth.of("albedo = vec3(0.55, 0.3, 0.07) * (0.7 + 0.5 * noise3(vOwn * 400.0)); gloss = 0.35;"));
      seed.position.set(0.018, EARTH + 0.02, 0.03);
      this.group.add(seed);
      return;
    }
    const { wood, leaves, flowers, perch } = grow(grown);
    const old = grown.toFixed(3);
    this.plant.add(new Mesh(wood, this.warmth.of(`albedo = mix(vec3(0.14, 0.2, 0.05), vec3(0.2, 0.125, 0.06), ${old} * smoothstep(0.5, 0.0, vOwn.y)) * (0.6 + 0.6 * noise(vec2(vOwn.y * 40.0, vUv.x * 18.0)));`)));
    this.plant.add(new Mesh(leaves, this.warmth.of("float veins = smoothstep(0.06, 0.0, abs(vUv.x - 0.5)) + 0.35 * noise(vUv * vec2(18.0, 30.0)); albedo = mix(vec3(0.075, 0.16, 0.03), vec3(0.2, 0.3, 0.1), veins) * (0.75 + 0.4 * noise3(vOwn * 30.0)); gloss = 0.2; glows = lightThrough(albedo, n, vAt) * 0.6;", { bothSides: true })));
    if (flowers) this.plant.add(new Mesh(flowers, this.warmth.of("albedo = mix(vec3(0.78, 0.46, 0.015), vec3(0.98, 0.78, 0.06), vUv.y); glows = lightThrough(albedo, n, vAt) * 0.7;", { bothSides: true })));
    if (grown > LODGES) {
      this.bird = new Bird(this.warmth);
      this.perch.copy(perch);
      this.bird.group.rotation.y = -0.5;
      this.plant.add(this.bird.group);
    }
    this.plant.position.y = EARTH;
    this.group.add(this.plant);
  }

  be({ near, open }: Mood, { time, breath, gust, awake }: Life): void {
    this.warmth.near.value = Math.max(near, 0.3 * open);
    const trembles = 0.05 * open * Math.sin(time * 9);
    this.plant.rotation.set(0.018 * wanders(time * 0.7, 3) * awake, 0, -0.09 * gust + 0.022 * wanders(time * 0.9, 1) * awake + 0.008 * breath + trembles);
    if (!this.bird) return;
    this.bird.be(time, awake, open);
    const { x, y, z } = this.perch;
    this.bird.group.position.set(x + 0.1 * open * Math.sin(time * 1.3), y + open * (0.13 + 0.03 * Math.sin(time * 2.1)), z + 0.05 * open);
  }
}
