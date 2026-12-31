import { BoxGeometry, type BufferGeometry, CatmullRomCurve3, CircleGeometry, Color, CylinderGeometry, Group, Mesh, PlaneGeometry, type ShaderMaterial, SphereGeometry, type Texture, TorusGeometry, TubeGeometry, Vector3 } from "three";
import { metal, turned } from "./brass.ts";
import { clothFile } from "./cloth.ts";
import { light } from "./fire.ts";
import type { Life } from "./life.ts";
import { stuff } from "./stuff.ts";
import { orPlain, photographAt } from "./texture.ts";
import { footShadow, type Mood, type Thing, wanders, Warmth } from "./things.ts";

type Place = [x: number, y: number, z: number];

const smooth = (t: number) => {
  const held = Math.min(1, Math.max(0, t));
  return held * held * (3 - 2 * held);
};
const at = <T extends Mesh | Group>(one: T, [x, y, z]: Place): T => {
  one.position.set(x, y, z);
  return one;
};

/** Something round that a hand has shaped: a ball pressed this flat, and a little uneven. */
function shaped(wide: number, high: number, deep: number, uneven = 0.08, own = 0): BufferGeometry {
  const shape = new SphereGeometry(1, 26, 18);
  const spots = shape.getAttribute("position");
  for (let i = 0; i < spots.count; i += 1) {
    const [x, y, z] = [spots.getX(i), spots.getY(i), spots.getZ(i)];
    const bumps = 1 + uneven * (Math.sin(x * 2.7 + own) * Math.cos(z * 3.1 + own * 2) + 0.5 * Math.sin(y * 5 + x * 3 + own));
    spots.setXYZ(i, x * wide * bumps, y * high * bumps, z * deep * bumps);
  }
  shape.computeVertexNormals();
  return shape;
}

/** A small fish on its side, facing +x: a body that narrows to its tail. */
function fishShape(): BufferGeometry {
  const shape = shaped(0.27, 0.085, 0.045, 0);
  const spots = shape.getAttribute("position");
  for (let i = 0; i < spots.count; i += 1) {
    const x = spots.getX(i);
    const tail = Math.max(0, (-x - 0.17) / 0.1);
    const narrow = x < 0 ? 1 - 0.62 * Math.min(1, -x / 0.17) : 1;
    spots.setXYZ(i, x - 0.09 * tail, spots.getY(i) * (narrow + 3.4 * tail), spots.getZ(i) * narrow * (1 - 0.7 * Math.min(1, tail)));
  }
  shape.computeVertexNormals();
  return shape;
}

/** Things that come one after another as a wonder grows, each out of nothing. */
function come(things: Mesh[], full: number, rises: number): void {
  things.forEach((one, i) => {
    const here = smooth((full * (things.length + 3) - i) / 3);
    one.visible = here > 0.001;
    one.scale.setScalar(Math.max(0.001, here * (1 + 0.16 * Math.sin(Math.PI * here))));
    one.position.y = (one.userData["rests"] as number) + rises * (1 - here);
  });
}
const resting = (one: Mesh, place: Place): Mesh => {
  at(one, place).userData["rests"] = place[1];
  return one;
};

/** "We have here but five loaves, and two fishes." Whoever touches the basket sees that there are enough. */
class Loaves implements Thing {
  readonly group = new Group();
  private readonly warmth = new Warmth();
  private readonly more: Mesh[];

  constructor() {
    const straw = this.warmth.of(
      `
  float round_ = atan(vOwn.x, vOwn.z) * 9.55;
  float row = vOwn.y * 30.0 + length(vOwn.xz) * 16.0;
  float strand = 1.0 - sq(fract(row) * 2.0 - 1.0);
  float over = 0.5 + 0.5 * sin(round_ * 3.14159 + floor(row) * 3.14159);
  float h = strand * (0.35 + 0.65 * over);
  albedo = vec3(0.56, 0.36, 0.16) * (0.22 + 0.95 * h) * (0.75 + 0.45 * noise(vec2(round_ * 3.0, floor(row) * 7.0)));
  n = bumped(n, h, 0.0016);`,
      { bothSides: true },
    );
    const crust = this.warmth.of(`
  float baked = noise3(vOwn * 9.0) * 0.6 + noise3(vOwn * 27.0) * 0.4;
  float top = smoothstep(-0.5, 0.7, n.y);
  albedo = mix(vec3(0.66, 0.43, 0.2), vec3(0.4, 0.18, 0.06), top * (0.45 + 0.75 * baked));
  albedo = mix(albedo, vec3(0.8, 0.72, 0.58), smoothstep(0.52, 0.72, baked) * top * 0.5);
  albedo *= 1.0 - 0.5 * smoothstep(0.014, 0.004, abs(vOwn.z + 0.35 * vOwn.x)) * top;
  n = bumped(n, baked, 0.0012);`);
    const basket = new Mesh(turned([[0, 0], [0.32, 0], [0.42, 0.04], [0.5, 0.17], [0.53, 0.22], [0.525, 0.25], [0.5, 0.25], [0.47, 0.19], [0.39, 0.07], [0, 0.05]], 60), straw);
    const loaf = (own: number) => new Mesh(shaped(0.17, 0.092, 0.145, 0.09, own), crust);
    const five = ([[-0.23, 0.2, 0.1], [0.05, 0.19, 0.2], [0.27, 0.21, 0.02], [-0.06, 0.2, -0.16], [0.02, 0.32, 0.03]] as Place[]).map((place, i) => {
      const one = at(loaf(i * 1.7), place);
      one.rotation.set(0.1 * Math.sin(i * 4), i * 1.1, 0.16 * Math.cos(i * 3));
      return one;
    });
    this.more = ([[-0.2, 0.36, 0.03], [0.24, 0.36, 0.1], [0.03, 0.47, -0.05], [-0.09, 0.47, 0.12], [0.13, 0.57, 0.04], [-0.62, 0.085, 0.28], [0.64, 0.085, 0.2], [-0.4, 0.085, 0.46], [0.42, 0.085, 0.44], [0.0, 0.085, 0.56], [-0.88, 0.085, 0.08]] as Place[]).map((place, i) => {
      const one = resting(loaf(i * 2.3 + 9), place);
      one.rotation.set(0, i * 1.9, 0.12 * Math.sin(i * 5));
      return one;
    });
    const scales = this.warmth.of(
      `
  float back = smoothstep(-0.02, 0.05, vOwn.y);
  vec2 q = vOwn.xy * vec2(62.0, 74.0);
  q.x += 0.5 * mod(floor(q.y), 2.0);
  float scale_ = length(fract(q) - 0.5);
  float body = step(-0.2, vOwn.x);
  albedo = mix(vec3(0.4, 0.39, 0.36), vec3(0.09, 0.11, 0.11), back * 0.85) * mix(1.0, 0.72 + 0.5 * scale_, body);
  albedo = mix(albedo, vec3(0.02), smoothstep(0.013, 0.01, length(vOwn.xy - vec2(0.205, 0.014))));
  albedo *= 1.0 - 0.55 * smoothstep(0.006, 0.0, abs(length(vOwn.xy - vec2(0.27, 0.0)) - 0.125));
  gloss = 0.5;`,
      { bothSides: true },
    );
    const fishes = [0, 1].map((i) => {
      const one = at(new Mesh(fishShape(), scales), [0.02 + 0.1 * i, 0.3 + 0.012 * i, 0.27 + 0.1 * i]);
      one.rotation.set(-0.85, 0.12 - 0.1 * i, 0.1 + 0.16 * i);
      one.scale.setScalar(1.12 - 0.1 * i);
      return one;
    });
    this.group.add(basket, ...five, ...this.more, ...fishes, footShadow(1.35, 1.05));
  }

  be({ near, open }: Mood, { breath }: Life): void {
    this.warmth.near.value = Math.max(near, 0.1 * breath, 0.6 * open);
    come(this.more, open, 0.16);
  }
}

const STEAM = `uniform float uHow;
void main() {
  vec2 p = vec2(vUv.x - 0.5, vUv.y);
  p.x += (noise(vec2(p.y * 3.0 - uTime * 0.5, 2.0)) - 0.5) * 0.34 * p.y;
  float strands = noise(vec2(p.x * 11.0, p.y * 3.0 - uTime * 0.62)) * noise(vec2(p.x * 5.0 + 7.0, p.y * 2.0 - uTime * 0.4));
  float body = smoothstep(0.34, 0.05, abs(p.x)) * smoothstep(0.0, 0.16, p.y) * smoothstep(1.0, 0.25, p.y);
  gl_FragColor = vec4((silver(uHorizon) * 0.25 + mix(FIRE, CORE, 0.7) * 0.3 * uLamps) * strands * body * 1.7 * uHow, 1.0);
}`;

/** "As soon as I touched the broad, empty bowl, it became heaped." And when the food had vanished, there was water in it. */
class EarthenBowl implements Thing {
  readonly group = new Group();
  private readonly warmth = new Warmth();
  private readonly food: Mesh[];
  private readonly water: Mesh;
  private readonly steam: Mesh<PlaneGeometry, ShaderMaterial>;

  constructor() {
    const clay = this.warmth.of(
      `
  float worn = noise3(vOwn * 7.0) * 0.55 + noise3(vOwn * 26.0) * 0.45;
  float turned = noise(vec2(vOwn.y * 95.0, 4.0));
  albedo = vec3(0.44, 0.2, 0.105) * (0.42 + 0.75 * worn) * (0.82 + 0.3 * turned);
  n = bumped(n, turned + 0.4 * worn, 0.0008);`,
      { bothSides: true },
    );
    const fried = this.warmth.of(`
  float browned = noise3(vOwn * 14.0) * 0.6 + noise3(vOwn * 40.0) * 0.4;
  albedo = mix(vec3(0.88, 0.58, 0.22), vec3(0.56, 0.25, 0.06), smoothstep(0.35, 0.7, browned));
  gloss = 0.4;
  n = bumped(n, browned, 0.0012);`);
    const sweets = ["vec3(0.85, 0.4, 0.05)", "vec3(0.82, 0.74, 0.6)"].map((color) => this.warmth.of(`albedo = ${color} * (0.8 + 0.3 * noise3(vOwn * 60.0)); gloss = 0.45;`));
    const bowl = new Mesh(turned([[0, 0], [0.2, 0], [0.25, 0.025], [0.44, 0.13], [0.55, 0.25], [0.565, 0.268], [0.535, 0.268], [0.42, 0.17], [0.2, 0.065], [0, 0.05]], 56), clay);
    this.food = [
      ...([[-0.2, 0.2, 0.05], [0.16, 0.2, 0.14], [0.05, 0.2, -0.18], [-0.05, 0.3, 0.12], [0.2, 0.3, -0.03], [-0.17, 0.31, -0.1], [0.03, 0.4, 0.0], [-0.03, 0.49, 0.05]] as Place[]).map((place, i) => {
        const one = resting(new Mesh(shaped(0.185, 0.08, 0.175, 0.1, i * 2.1), fried), place);
        one.rotation.set(0.2 * Math.sin(i * 7), i, 0.2 * Math.cos(i * 5));
        return one;
      }),
      ...([[-0.33, 0.26, 0.2], [0.35, 0.27, 0.16], [0.28, 0.29, 0.27], [-0.22, 0.28, 0.3], [0.06, 0.28, 0.36]] as Place[]).map((place, i) => resting(new Mesh(new SphereGeometry(0.058, 16, 12), sweets[i % 2]), place)),
    ];
    this.water = at(new Mesh(new CircleGeometry(0.5, 48).rotateX(-Math.PI / 2), stuff({ clear: true, surface: `
  float r = length(vOwn.xz);
  float ring = sin(r * 60.0 - uTime * 3.0) * exp(-r * 5.0);
  n = normalize(n + vec3(vOwn.x, 0.0, vOwn.z) / max(r, 0.01) * ring * 0.16);
  albedo = vec3(0.05, 0.07, 0.07); gloss = 1.0; solid = 0.55;` })), [0, 0.215, 0]);
    this.steam = at(new Mesh(new PlaneGeometry(1, 1.15), light(STEAM, { uHow: { value: 0 } })), [0, 0.98, 0.05]);
    this.steam.renderOrder = 7;
    this.group.add(bowl, ...this.food, this.water, this.steam, footShadow(1.3, 1));
  }

  be({ near, open, after = 0 }: Mood, { breath }: Life): void {
    this.warmth.near.value = Math.max(near, 0.1 * breath, 0.4 * open);
    come(this.food, open, 0.12);
    this.steam.visible = open > 0.01;
    this.steam.material.uniforms["uHow"]!.value = open;
    this.water.visible = after > 0.01;
    this.water.position.y = 0.12 + 0.095 * smooth(after * 1.4);
    this.water.scale.setScalar(0.72 + 0.28 * smooth(after * 1.4));
  }
}

const LEAF = [0.96, 0.36] as const;

/** The Gita as it was read in Benares then: long loose leaves on a board, tied with red cloth. On them are the verses that Kriya rests on. */
class Gita implements Thing {
  readonly group = new Group();
  private readonly warmth = new Warmth();
  private readonly leaves: Mesh[];
  private readonly shines = { value: 0 };
  private readonly written = { value: null as Texture | null };

  constructor() {
    const wood = this.warmth.of(`
  float rings = noise3(vOwn * vec3(5.0, 50.0, 22.0));
  albedo = vec3(0.2, 0.085, 0.035) * (0.5 + 0.8 * rings);
  gloss = 0.24;`);
    const edges = this.warmth.of("albedo = vec3(0.55, 0.43, 0.25) * (0.55 + 0.5 * noise(vec2(vOwn.y * 260.0, vOwn.x * 3.0)));");
    const written = this.warmth.of(
      `
  float aged = noise(vUv * vec2(7.0, 3.0)) * 0.6 + noise(vUv * vec2(60.0, 22.0)) * 0.4;
  albedo = vec3(0.66, 0.52, 0.32) * (0.72 + 0.4 * aged) * (0.72 + 0.28 * smoothstep(0.0, 0.05, min(min(vUv.x, 1.0 - vUv.x) * 3.0, min(vUv.y, 1.0 - vUv.y))));
  float ink = texture2D(uWritten, vec2(vUv.x, 1.0 - vUv.y)).r;
  float rule = step(abs(abs(vUv.x - 0.5) - 0.457), 0.002) + step(abs(abs(vUv.x - 0.5) - 0.465), 0.002);
  albedo = mix(albedo, vec3(0.035, 0.02, 0.015), ink * 0.85);
  albedo = mix(albedo, vec3(0.42, 0.04, 0.02), min(1.0, rule));
  glows += mix(FIRE, CORE, 0.6) * ink * uGolden * 2.6 + lightThrough(albedo, n, vAt) * 0.4;`,
      { bothSides: true, uniforms: { uGolden: this.shines, uWritten: this.written }, also: ["uniform float uGolden;\nuniform sampler2D uWritten;"] },
    );
    const red = this.warmth.of("albedo = vec3(0.45, 0.03, 0.02) * (0.6 + 0.6 * noise(vUv * vec2(40.0, 200.0)));", { bothSides: true });
    const [long, deep] = LEAF;
    const foot = at(new Mesh(new BoxGeometry(long + 0.16, 0.05, deep + 0.16), wood), [0, 0.095, 0]);
    const legs = [-1, 1].flatMap((x) => [-1, 1].map((z) => at(new Mesh(new SphereGeometry(0.045, 14, 10), wood), [x * 0.46, 0.04, z * 0.16])));
    const pile = at(new Mesh(new BoxGeometry(long, 0.075, deep), edges), [0, 0.158, 0]);
    const top = at(new Mesh(new PlaneGeometry(long, deep).rotateX(-Math.PI / 2), written), [0, 0.1965, 0]);
    const ties = [-0.27, 0.27].map((x) => at(new Mesh(new BoxGeometry(0.022, 0.0785, deep + 0.006), red), [x, 0.159, 0]));
    this.leaves = [0, 1, 2].map(() => new Mesh(new PlaneGeometry(long, deep, 1, 6).rotateX(-Math.PI / 2).translate(0, 0, deep / 2), written));
    const book = new Group();
    book.add(foot, ...legs, pile, top, ...ties, ...this.leaves);
    /* It is tipped toward whoever stands before it. */
    book.rotation.x = 0.55;
    book.position.set(0, 0.06, 0.02);
    this.group.add(book, footShadow(1.3, 0.75));
  }

  async ready(): Promise<void> {
    this.written.value = await orPlain(photographAt(clothFile("gita")), new Color("#000"));
  }

  be({ near, open }: Mood, { time, breath, gust, awake }: Life): void {
    this.warmth.near.value = near;
    this.shines.value = Math.max(open, 0.05 * breath);
    this.leaves.forEach((leaf, i) => {
      const lifts = smooth(open * 1.8 - i * 0.4);
      const idle = i === 0 ? 0.035 + 0.03 * breath + awake * (0.02 * wanders(time * 0.8, 5) + 0.35 * Math.abs(gust)) : 0;
      /* Each rises over the last, and turns its face to whoever reads. */
      leaf.position.set(0.02 * wanders(time * 0.5, i) * lifts, 0.199 + 0.0012 * (3 - i) + lifts * (0.44 + 0.34 * i) + 0.012 * wanders(time * 0.9, i + 4) * lifts, -LEAF[1] / 2 - lifts * (0.3 + 0.16 * i));
      leaf.rotation.set(-idle * (1 - lifts) + 0.72 * lifts, 0, 0.03 * wanders(time * 0.7, i + 2) * lifts);
    });
  }
}

/** The mangoes of the evening they met, and the bangle of silver and lead that Yogananda wore ever after. */
class Mangoes implements Thing {
  readonly group = new Group();
  private readonly warmth = new Warmth();
  private readonly bangle: Mesh;

  constructor() {
    const ripe = this.warmth.of(`
  float blush = smoothstep(-0.5, 0.9, n.y * 0.7 + vOwn.x * 2.4 + 0.7 * (noise3(vOwn * 8.0) - 0.5));
  albedo = mix(vec3(0.3, 0.34, 0.05), vec3(0.88, 0.5, 0.05), smoothstep(0.1, 0.55, blush));
  albedo = mix(albedo, vec3(0.72, 0.14, 0.03), smoothstep(0.6, 1.0, blush) * 0.75);
  albedo *= 1.0 - 0.35 * smoothstep(0.72, 0.8, noise3(vOwn * 90.0));
  gloss = 0.36;`);
    const leaf = this.warmth.of("albedo = vec3(0.07, 0.15, 0.035) * (0.7 + 0.5 * noise(vec2(vUv.x * 4.0, vUv.y * 40.0))); gloss = 0.35; glows = lightThrough(albedo, n, vAt) * 0.5;", { bothSides: true });
    const twisted = this.warmth.of(`
  float turn = fract(vUv.x * 26.0 + vUv.y);
  float strand = 1.0 - sq(fract(turn * 2.0) * 2.0 - 1.0);
  vec3 of_ = mix(vec3(1.25, 1.2, 1.12), vec3(0.34, 0.34, 0.37), step(0.5, turn));
  n = normalize(n + vec3(0.0, (fract(turn * 2.0) - 0.5) * 0.9, 0.0));
  albedo = of_ * 0.08;
  glows = polished(of_ * (0.45 + 0.7 * strand), n, vAt);`);
    const plate = new Mesh(turned([[0, 0.02], [0.2, 0], [0.25, 0.015], [0.44, 0.05], [0.52, 0.075], [0.53, 0.088], [0.5, 0.086], [0.43, 0.068], [0.22, 0.035], [0, 0.035]], 60), this.warmth.brass());
    const fruit = (own: number): Mesh => {
      const shape = shaped(0.21, 0.155, 0.15, 0.05, own);
      const spots = shape.getAttribute("position");
      /* One shoulder is higher, and the tip bends down into a beak. */
      for (let i = 0; i < spots.count; i += 1) spots.setY(i, spots.getY(i) + 0.55 * spots.getX(i) - 2.2 * spots.getX(i) ** 2 + 0.03);
      shape.computeVertexNormals();
      return new Mesh(shape, ripe);
    };
    const fruits = ([[-0.22, 0.19, 0.04, 0.3], [0.1, 0.19, 0.17, 2.4], [0.14, 0.19, -0.16, 4.2], [-0.02, 0.38, 0.02, 1.2]] as const).map(([x, y, z, turned_], i) => {
      const one = at(fruit(i * 3.1), [x, y, z]);
      one.rotation.set(0.1 * i, turned_, 0.12 - 0.08 * i);
      return one;
    });
    const leaves = [0.7, 2.6].map((turn) => {
      const one = at(new Mesh(new CircleGeometry(0.2, 24).scale(1, 0.26, 1).translate(0.19, 0, 0).rotateX(-1.1), leaf), [0, 0.47, 0]);
      one.rotation.set(0, turn, 0.25);
      return one;
    });
    this.bangle = new Mesh(new TorusGeometry(0.18, 0.03, 16, 90), twisted);
    this.group.add(plate, ...fruits, ...leaves, this.bangle, footShadow(1.35, 0.95));
  }

  be({ near, open }: Mood, { time, breath, gust, awake }: Life): void {
    this.warmth.near.value = Math.max(near, 0.35 * open);
    const rocks = 0.02 * wanders(time * 0.8, 2) * awake + 0.012 * breath + 0.04 * gust;
    /* It leans against the plate, and stands up and turns on its edge. */
    this.bangle.position.set(0.55, 0.17 + 0.02 * open, 0.36);
    this.bangle.rotation.set(-0.42 * (1 - open) + rocks, -0.45 + open * (6 * Math.PI + 0.7 * Math.sin(time * 1.1)), 0);
  }
}

/** The talisman, "round and anciently quaint", that came into his mother's hands from nowhere, and went the same way. */
class Amulet implements Thing {
  readonly group = new Group();
  private readonly warmth = new Warmth();
  private readonly gone = { value: 0 };
  private readonly written = { value: null as Texture | null };
  private readonly hung = new Group();
  private readonly flash: Mesh<PlaneGeometry, ShaderMaterial>;

  constructor() {
    const vanishes = { uniforms: { uGone: this.gone }, also: ["uniform float uGone;"] };
    const going = `
  float grain = noise3(vOwn * 17.0) * 0.7 + noise3(vOwn * 48.0) * 0.3;
  float left = grain - uGone * 1.12 + 0.02;
  if (left < 0.0) discard;
  glows += mix(FIRE, CORE, 0.8) * 5.0 * smoothstep(0.07, 0.0, left) * step(0.001, uGone);`;
    const silver = this.warmth.of(
      `
  vec2 p = vOwn.xy / 0.3;
  float r = length(p);
  float ringOut = smoothstep(0.025, 0.0, abs(r - 0.93)) + smoothstep(0.02, 0.0, abs(r - 0.63)) + smoothstep(0.02, 0.0, abs(r - 0.29));
  float cut = texture2D(uWritten, vec2(p.x, -p.y) * 0.5 + 0.5).r * step(r, 1.0);
  float worn = noise3(vOwn * 30.0);
  n = normalize(n + 0.05 * (vec3(worn, noise3(vOwn * 21.0 + 4.0), 0.5) - 0.5) - vec3(p, 0.0) * 0.16);
  albedo = vec3(0.06);
  glows += polished(vec3(1.05, 0.98, 0.88) * (0.5 + 0.55 * worn) * (1.0 - 0.82 * cut) * (1.0 + 0.5 * ringOut), n, vAt);${going}`,
      { bothSides: true, uniforms: { ...vanishes.uniforms, uWritten: this.written }, also: [...vanishes.also, "uniform sampler2D uWritten;"] },
    );
    const velvet = this.warmth.of("float nap = noise3(vOwn * 60.0); albedo = vec3(0.32, 0.015, 0.03) * (0.5 + 0.7 * nap) * (0.6 + 1.1 * pow(1.0 - abs(dot(n, normalize(cameraPosition - vAt))), 2.0));");
    const thread = this.warmth.of(`albedo = vec3(0.6, 0.05, 0.03) * (0.5 + 0.8 * step(0.5, fract(vUv.x * 60.0 + vUv.y)));${going}`, vanishes);
    const face = new Mesh(new CylinderGeometry(0.3, 0.3, 0.03, 72, 1).rotateX(Math.PI / 2), silver);
    const rim = new Mesh(new TorusGeometry(0.3, 0.021, 14, 80), silver);
    const eye = at(new Mesh(new TorusGeometry(0.04, 0.013, 10, 24), silver), [0, 0.345, 0]);
    /* A red thread goes through its eye, and lies in a loop on the cushion. */
    const loop: Place[] = [[0, 0.345, 0.04], [-0.12, 0.33, -0.06], [-0.32, 0.06, -0.08], [-0.44, -0.2, 0.08], [-0.34, -0.285, 0.28], [-0.05, -0.262, 0.33], [0.26, -0.275, 0.3], [0.43, -0.22, 0.12], [0.33, 0.04, -0.08], [0.13, 0.32, -0.08]];
    const cord = new Mesh(new TubeGeometry(new CatmullRomCurve3(loop.map((place) => new Vector3(...place)), true), 120, 0.0085, 7, true), thread);
    this.hung.add(face, rim, eye, cord);
    this.hung.position.set(0, 0.5, 0.0);
    const cushion = at(new Mesh(shaped(0.52, 0.13, 0.36, 0.05, 2), velvet), [0, 0.12, 0.04]);
    const cords = [-1, 1].map((x) => at(new Mesh(new SphereGeometry(0.032, 12, 10), metal()), [x * 0.5, 0.11, 0.1]));
    this.flash = at(new Mesh(new PlaneGeometry(1.6, 1.6), light(`uniform float uHow;
void main() { float r = length(vUv - 0.5) * 2.0; gl_FragColor = vec4(mix(FIRE, CORE, 0.75) * uHow * (0.9 * exp(-r * r * 14.0) + 0.35 * exp(-r * 4.0) * (1.0 - r)) * step(r, 1.0), 1.0); }`, { uHow: { value: 0 } })), [0, 0.42, 0.1]);
    this.flash.renderOrder = 7;
    this.group.add(cushion, ...cords, this.hung, this.flash, footShadow(1.25, 0.9));
  }

  async ready(): Promise<void> {
    this.written.value = await orPlain(photographAt(clothFile("amulet")), new Color("#000"));
  }

  be({ near, open }: Mood, { time, breath, gust, awake }: Life): void {
    this.warmth.near.value = near;
    this.gone.value = open;
    this.hung.visible = open < 0.995;
    this.hung.rotation.set(-0.3 + 0.02 * breath, 0.1 + 0.1 * wanders(time * 0.5, 7) * awake + 0.2 * gust, 0.02 * wanders(time * 0.8, 1) * awake);
    this.flash.visible = open > 0.004;
    this.flash.material.uniforms["uHow"]!.value = Math.sin(Math.PI * Math.min(1, open)) * 1.2 + 0.1 * open * (0.6 + 0.4 * breath);
  }
}

/** What lies on each master's altar out of his own story. */
export const KEEPS: Record<string, () => Thing> = {
  jesus: () => new Loaves(),
  babaji: () => new EarthenBowl(),
  "lahiri-mahasaya": () => new Gita(),
  "sri-yukteswar": () => new Mangoes(),
  yogananda: () => new Amulet(),
};
