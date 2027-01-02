import type { DayFlowerName } from "@yogananda/core";
import { BufferGeometry, CatmullRomCurve3, CylinderGeometry, Group, Matrix4, Mesh, Quaternion, type ShaderMaterial, SphereGeometry, TubeGeometry, Vector3 } from "three";
import { seeded } from "../scenes/drawing.ts";
import { BUDS, color, heartAt, LEAF, openingPetals, RINGS, SEPALS, Shape } from "./flower-shape.ts";
import type { Life } from "./life.ts";
import { heartLight, show } from "./lights-over.ts";
import { stuff } from "./stuff.ts";
import { footShadow, type Mood, type Thing } from "./things.ts";

const [STALK, GOLD] = [color(0.075, 0.12, 0.04), color(0.9, 0.52, 0.06)];

/** A petal or a leaf that lies by itself, in the light that is there. */
const lying = (): ShaderMaterial =>
  stuff({
    bothSides: true,
    vertexColors: true,
    surface: `
  albedo = vTint * (0.8 + 0.35 * noise3(vAt * 160.0));
  glows = silver(albedo * (mix(uHorizon, uZenith, 0.35) * 0.4 + uSunlight * 0.06)) + lightThrough(albedo, n, vAt) * 0.25;`,
  });

/** Where the head is, how large, and how it looks at whoever stands there. A bud looks up, and raises its face as it opens. */
const HEAD = { x: 0.17, y: 0.275, radius: 0.285, up: -0.5, aside: 0.16, inBud: -1.3 };
/** The heart of a flower is this small in a bud. */
const HEART_IN_BUD = 0.3;
const STEM = { from: new Vector3(-0.5, 0.018, 0.05), by: new Vector3(-0.16, 0.03, 0.06), thick: 0.0115 };
/** An emptied head sinks this far. */
const SINKS = 0.11;

/** The one flower of the day. It lies on its stem, opens from a bud, and in the evening its petals fall beside it. */
export class DayFlower implements Thing {
  readonly group = new Group();
  private readonly bends = new Group();
  private readonly opening = { uOpen: { value: 1 }, uHeart: { value: 0 }, uPale: { value: 0 } };
  private readonly head = new Mesh(new BufferGeometry(), openingPetals(this.opening));
  /** What somebody has given it shines there. */
  readonly light = heartLight();
  private readonly fallen = new Mesh(new BufferGeometry(), lying());
  private readonly stem: Mesh;
  private readonly heart = new Group();
  private readonly gold = stuff({ surface: `albedo = vec3(${GOLD.r.toFixed(2)}, ${GOLD.g.toFixed(2)}, ${GOLD.b.toFixed(2)}) * (0.7 + 0.5 * noise3(vAt * 700.0)); glows = albedo * 0.05 * uDay;` });
  private made = "";
  private down = 0;

  /** `keeps` says whether what falls from it stays beside it. */
  constructor(private readonly keeps = true) {
    const way = new CatmullRomCurve3([STEM.from, STEM.by, new Vector3(HEAD.x - 0.06, HEAD.y - 0.13, 0.03), new Vector3(HEAD.x, HEAD.y, -0.02)]);
    const green = new Shape();
    const leaf = { from: 0, rises: 0.5, bends: -0.62, widest: 0.45, pointed: 0.95, cups: 0.3, inner: LEAF, outer: LEAF.clone().multiplyScalar(1.5) };
    const at = (x: number, y: number, z: number, turn: number, tips: number): Matrix4 =>
      new Matrix4().compose(new Vector3(x, y, z), new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), turn).multiply(new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), -Math.PI / 2 + tips)), new Vector3(1, 1, 1));
    green.petal({ ...leaf, long: 0.25, wide: 0.12 }, at(-0.24, 0.03, 0.06, 2.5, 0.2), 1);
    green.petal({ ...leaf, long: 0.22, wide: 0.11 }, at(-0.14, 0.04, 0.05, -0.75, 0.3), 2);
    this.stem = new Mesh(new TubeGeometry(way, 26, STEM.thick, 7), stuff({ surface: `albedo = vec3(${STALK.r}, ${STALK.g}, ${STALK.b}) * (0.7 + 0.6 * noise3(vAt * 240.0));` }));
    this.head.position.set(HEAD.x, HEAD.y, 0);
    this.head.scale.setScalar(HEAD.radius);
    this.head.rotation.set(HEAD.up, HEAD.aside, 0);
    this.head.add(this.heart);
    this.bends.position.copy(STEM.from);
    const fromThere = new Group();
    fromThere.position.copy(STEM.from).negate();
    fromThere.add(this.stem, new Mesh(green.done(), lying()), this.head, this.light);
    this.bends.add(fromThere);
    this.group.add(this.bends, this.fallen, footShadow(1.05, 0.42));
  }

  /** How far it has opened, 0 for a bud to 1. */
  set open(open: number) {
    this.opening.uOpen.value = open;
  }

  /** How many of its petals have come loose. */
  get loose(): number {
    return this.down;
  }

  /** How much light is in its heart. */
  set lit(lit: number) {
    this.opening.uHeart.value = lit;
    show(this.light, lit);
  }

  /** Is today's, of which so much has fallen, 0 to 1. Says whether another petal has just come down. */
  become(name: DayFlowerName, seed: number, gone: number): boolean {
    const random = seeded(seed);
    const [rings, sepals, bud] = [RINGS[name], SEPALS[name], BUDS[name]];
    const around = Math.max(1, rings.length - 1);
    const [on, off] = [new Shape(), new Shape()];
    let down = 0;
    const put: (() => void)[] = [];
    if (sepals) for (let i = 0; i < sepals.many; i += 1) put.push(() => on.petal(sepals, new Matrix4().makeRotationZ((i / sepals.many) * 2 * Math.PI), i, 1, { bud: { ...bud, wide: bud.wide * 1.07 }, ring: 0, tall: sepals.long * 0.92, when: 0 }));
    rings.forEach((ring, nth) => {
      const start = random() * Math.PI;
      const order = Array.from({ length: ring.many }, () => random());
      for (let i = 0; i < ring.many; i += 1) {
        const turn = start + ((i + 0.22 * (random() - 0.5)) / ring.many) * 2 * Math.PI;
        const size = 0.93 + 0.14 * random();
        const [own, shade] = [random(), 0.9 + 0.2 * random()];
        const grown = { ...ring, long: ring.long * size, wide: ring.wide * size, rises: ring.rises + 0.12 * (random() - 0.5) };
        /* The outer petals go first. */
        const falls = 0.04 + (0.94 * (nth + random())) / rings.length;
        const [x, z, lies] = [random(), random(), random()];
        if (falls >= gone) {
          const folded = { bud, ring: nth, tall: bud.tall * (1 - 0.05 * nth), when: Math.min(1, (nth + order.filter((one) => one < order[i]!).length / ring.many) / around) };
          put.push(() => on.petal(grown, new Matrix4().makeRotationZ(turn), own, shade, folded));
          continue;
        }
        down += 1;
        const where = new Matrix4().compose(new Vector3(-0.2 + 0.85 * x, 0.012 + 0.01 * lies, 0.04 + 0.2 * z), new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), lies * 2 * Math.PI).multiply(new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), -Math.PI / 2)), new Vector3().setScalar(HEAD.radius));
        put.push(() => off.petal({ ...grown, from: -grown.long / 2, high: 0, rises: 0.16, bends: -0.3, turns: 0 }, where, own, shade * 0.9));
      }
    });
    const as = `${name} ${seed} ${down}`;
    if (as === this.made) return false;
    const isLater = this.made.startsWith(`${name} ${seed} `) && down > this.down;
    for (const one of put) one();
    this.head.geometry.dispose();
    this.fallen.geometry.dispose();
    this.head.geometry = on.done();
    this.fallen.geometry = off.done();
    this.fallen.visible = this.keeps && down > 0;
    if (!this.made.startsWith(`${name} `)) this.fillHeart(name);
    this.bends.rotation.z = -SINKS * gone;
    [this.made, this.down] = [as, down];
    return isLater;
  }

  private fillHeart(name: DayFlowerName): void {
    for (const part of this.heart.children) (part as Mesh).geometry.dispose();
    this.heart.clear();
    const grain = (size: number) => new SphereGeometry(size, 7, 6);
    const place = (shape: BufferGeometry, x: number, y: number, z: number): Mesh => {
      const part = new Mesh(shape, this.gold);
      part.position.set(x, y, z);
      this.heart.add(part);
      return part;
    };
    if (name === "lotus") {
      place(new CylinderGeometry(0.15, 0.09, 0.16, 20), 0, 0, 0.1).rotation.x = Math.PI / 2;
      for (let i = 0; i < 18; i += 1) place(grain(0.026), Math.cos(i * 2.4) * 0.21, Math.sin(i * 2.4) * 0.21, 0.13 + 0.05 * (i % 3));
    }
    if (name === "hibiscus") {
      place(new CylinderGeometry(0.022, 0.034, 0.78, 8), 0, 0, 0.42).rotation.x = Math.PI / 2;
      for (let i = 0; i < 22; i += 1) place(grain(0.026), Math.cos(i * 2.4) * 0.062, Math.sin(i * 2.4) * 0.062, 0.48 + 0.016 * i);
    }
  }

  be({ near }: Mood, { time, breath, gust }: Life): void {
    this.head.rotation.z = 0.035 * Math.sin(time * 0.7) + 0.1 * gust;
    const open = this.opening.uOpen.value;
    const raised = open * (2 - open);
    this.heart.scale.setScalar(HEART_IN_BUD + (1 - HEART_IN_BUD) * open);
    this.head.rotation.x = HEAD.inBud + (HEAD.up - HEAD.inBud) * raised + 0.03 * breath - 0.12 * near;
    this.head.position.y = HEAD.y + 0.006 * breath + 0.02 * near;
    this.light.position.set(0, 0, heartAt(open) * HEAD.radius).applyEuler(this.head.rotation).add(this.head.position);
  }
}

