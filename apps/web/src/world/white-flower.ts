import { CatmullRomCurve3, Group, Matrix4, Mesh, Quaternion, SphereGeometry, TubeGeometry, Vector3 } from "three";
import { dice } from "./land/dice.ts";
import { type Bud, color, LEAF, openingPetals, type Ring, Shape } from "./flower-shape.ts";
import type { Life } from "./life.ts";
import { stuff } from "./stuff.ts";

/** Pale bracts as thin as paper, which stand like a cup around a dark heart. */
const PALE = { widest: 0.5, pointed: 0.62, cups: 0.42, inner: color(0.62, 0.72, 0.42), outer: color(0.96, 0.96, 0.88) };
const RINGS: Ring[] = [
  { ...PALE, many: 7, from: 0.12, long: 1.12, wide: 0.62, rises: 0.34, bends: 0.34 },
  { ...PALE, many: 6, from: 0.1, long: 0.98, wide: 0.58, rises: 0.72, bends: 0.34, high: 0.03 },
  { ...PALE, many: 5, from: 0.08, long: 0.8, wide: 0.5, rises: 1.08, bends: 0.26, high: 0.05 },
];
const BUD: Bud = { wide: 0.4, tall: 1.2, widest: 0.42, tip: 0.05, wound: 0.4 };
/** Where its head is, how large, and how far it looks toward whoever is there, closed and open. */
const HEAD = { at: new Vector3(0.02, 0.7, 0), radius: 0.3, closed: -1.45, open: -0.72 };
/** It is so white that it gives back more light than the night has. */
const PALES = 0.34;
/** It comes up this far out of the ground as it begins to open. */
const [COMES, BY] = [0.55, 0.2];
const LEAVES: [high: number, turn: number, long: number, tips: number][] = [[0.1, 0.2, 0.62, 0.72], [0.16, 2.9, 0.58, 0.66], [0.24, 1.2, 0.44, 0.9], [0.3, -2.2, 0.4, 0.95], [0.05, -0.9, 0.56, 0.6]];

/** What blooms in Babaji's mountains in one night of the year. It stands on 0 and is one unit wide. */
export class WhiteFlower {
  readonly group = new Group();
  private readonly grows = new Group();
  private readonly head: Mesh;
  private readonly opening = { uOpen: { value: 0 }, uHeart: { value: 0 }, uPale: { value: PALES } };

  constructor() {
    const roll = dice(7);
    const shape = new Shape();
    RINGS.forEach((ring, nth) => {
      for (let i = 0; i < ring.many; i += 1) {
        const turn = ((i + 0.45 * nth + 0.16 * (roll() - 0.5)) / ring.many) * 2 * Math.PI;
        shape.petal({ ...ring, long: ring.long * (0.94 + 0.12 * roll()) }, new Matrix4().makeRotationZ(turn), roll(), 0.94 + 0.1 * roll(), { bud: BUD, ring: nth, tall: BUD.tall * (1 - 0.06 * nth), when: (nth + i / ring.many) / RINGS.length });
      }
    });
    this.head = new Mesh(shape.done(), openingPetals(this.opening));
    this.head.position.copy(HEAD.at);
    this.head.scale.setScalar(HEAD.radius);
    const dark = stuff({ surface: "albedo = vec3(0.16, 0.035, 0.13) * (0.6 + 0.8 * noise3(vOwn * 30.0)); gloss = 0.2;" });
    for (let i = 0; i < 15; i += 1) {
      const grain = new Mesh(new SphereGeometry(0.06, 8, 7), dark);
      const out = 0.045 * Math.sqrt(i);
      grain.position.set(Math.cos(i * 2.4) * out, Math.sin(i * 2.4) * out, 0.22 - 0.5 * out);
      this.head.add(grain);
    }
    const green = new Shape();
    for (const [high, turn, long, tips] of LEAVES) {
      const how = new Matrix4().compose(new Vector3(0, high, 0), new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), turn).multiply(new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), -Math.PI / 2)), new Vector3(1, 1, 1));
      green.petal({ from: 0.01, long, wide: 0.1, rises: tips, bends: -0.7, widest: 0.4, pointed: 0.95, cups: 0.3, inner: LEAF, outer: LEAF.clone().multiplyScalar(1.7) }, how, high);
    }
    const stem = new TubeGeometry(new CatmullRomCurve3([new Vector3(-0.02, -0.5, 0), new Vector3(-0.015, 0.2, 0), HEAD.at]), 20, 0.018, 7);
    this.grows.add(
      this.head,
      new Mesh(green.done(), stuff({ bothSides: true, vertexColors: true, surface: "albedo = vTint * (0.8 + 0.35 * noise3(vAt * 60.0)); glows = lightThrough(albedo, n, vAt) * 0.25 + albedo * 0.3;" })),
      new Mesh(stem, stuff({ surface: "albedo = vec3(0.13, 0.17, 0.07) * (0.7 + 0.6 * noise3(vAt * 90.0)); glows = albedo * 0.4;" })),
    );
    this.group.add(this.grows);
    this.group.visible = false;
  }

  /** How far it has opened, 0 to 1. It isn't there at 0. */
  be(open: number, { time, breath, gust }: Life): void {
    this.group.visible = open > 0;
    if (!this.group.visible) return;
    const here = Math.min(1, open / BY);
    const turns = open * open * (3 - 2 * open);
    this.opening.uOpen.value = Math.max(0, (open - BY) / (1 - BY));
    this.grows.position.y = -COMES * (1 - here * (2 - here));
    this.grows.rotation.z = 0.02 * Math.sin(time * 0.6) + 0.07 * gust;
    this.head.rotation.x = HEAD.closed + (HEAD.open - HEAD.closed) * turns + 0.02 * breath;
  }
}
