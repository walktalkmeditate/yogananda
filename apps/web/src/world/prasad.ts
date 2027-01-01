import { ONE_ALTAR, type Prasad, type PrasadName } from "@yogananda/core";
import { BoxGeometry, CatmullRomCurve3, CylinderGeometry, Group, IcosahedronGeometry, Matrix4, Mesh, PlaneGeometry, Quaternion, type ShaderMaterial, SphereGeometry, TorusGeometry, TubeGeometry, Vector3 } from "three";
import { turned } from "./brass.ts";
import { light } from "./fire.ts";
import { across, middle, type Pane, tall } from "./layout.ts";
import type { Life } from "./life.ts";
import { gathered, leafShape, Mustard } from "./mustard.ts";
import { put } from "./thing-places.ts";
import { footShadow, type Mood, type Thing, wanders, Warmth } from "./things.ts";
import { type Eye, seenAt, seenFrom } from "./window-camera.ts";

const UP = new Vector3(0, 1, 0);

/** A dome with a point, as on the palaces of India, and a whole palace of them, all of light. */
const PALACE = `uniform float uHow;
float dome(vec2 p, float wide, float high) {
  float t = p.y / high;
  float half_ = wide * (0.84 + 0.62 * t) * pow(max(0.0, 1.0 - t), 0.72) + 0.006 * step(t, 1.25);
  return step(0.0, p.y) * step(t, 1.25) * smoothstep(0.008, -0.004, abs(p.x) - half_);
}
float wall(vec2 p, float wide, float high) {
  return step(0.0, p.y) * step(p.y, high) * smoothstep(0.006, -0.004, abs(p.x) - wide);
}
void main() {
  vec2 p = vec2(vUv.x - 0.5, vUv.y - 0.06);
  vec2 q = vec2(abs(p.x), p.y);
  float built = max(wall(p, 0.3, 0.2), dome(p - vec2(0.0, 0.24), 0.115, 0.24));
  built = max(built, wall(p, 0.13, 0.24));
  built = max(built, max(wall(q - vec2(0.215, 0.0), 0.05, 0.27), dome(q - vec2(0.215, 0.27), 0.05, 0.11)));
  built = max(built, max(wall(q - vec2(0.375, 0.0), 0.017, 0.34), dome(q - vec2(0.375, 0.34), 0.022, 0.06)));
  vec2 gate = vec2(mod(p.x + 0.035, 0.07) - 0.035, p.y - 0.055);
  float dark = step(p.y, 0.19) * step(abs(p.x), 0.28) * smoothstep(0.019, 0.013, max(abs(gate.x), 0.45 * abs(gate.y)));
  float risen = smoothstep(0.0, 0.12, uHow * 0.75 - p.y);
  float shimmer = 0.75 + 0.5 * noise(vec2(p.x * 24.0, p.y * 24.0 - uTime * 0.8));
  float halo = exp(-length(p - vec2(0.0, 0.16)) * 6.5) * smoothstep(0.5, 0.2, abs(p.x)) * smoothstep(0.94, 0.6, vUv.y) * smoothstep(0.0, 0.06, vUv.y);
  gl_FragColor = vec4(mix(FIRE, CORE, 0.3) * (built * (1.0 - 0.9 * dark) * risen * shimmer * mix(0.8, 0.55, uLamps) + halo * 0.2 * uHow), 1.0);
}`;

const GLINT = `uniform float uHow;
void main() {
  vec2 p = (vUv - 0.5) * 2.0;
  float r = length(p);
  float rays = exp(-abs(p.x) * 46.0) * exp(-abs(p.y) * 5.0) + exp(-abs(p.y) * 46.0) * exp(-abs(p.x) * 5.0);
  gl_FragColor = vec4(mix(FIRE, CORE, 0.9) * (1.5 * exp(-r * r * 90.0) + rays) * smoothstep(1.0, 0.5, r) * uHow, 1.0);
}`;

const told = (mesh: Mesh<PlaneGeometry, ShaderMaterial>, how: number): void => {
  mesh.visible = how > 0.004;
  mesh.material.uniforms["uHow"]!.value = how;
};

/** A grain of the palace that stood one night in the Himalayas. It glints when the flame beside it leans. */
class Grain implements Thing {
  readonly group = new Group();
  /** How hard the flame leans, 0 to 1. */
  leans = 0;
  private readonly warmth = new Warmth();
  private readonly gold: Mesh;
  private readonly glint = new Mesh(new PlaneGeometry(3.4, 3.4), light(GLINT, { uHow: { value: 0 } }));
  private readonly palace = new Mesh(new PlaneGeometry(13, 13).translate(0, 5.9, 0), light(PALACE, { uHow: { value: 0 } }));

  constructor() {
    const shape = new IcosahedronGeometry(0.5, 1);
    const spots = shape.getAttribute("position");
    for (let i = 0; i < spots.count; i += 1) {
      const [x, y, z] = [spots.getX(i), spots.getY(i), spots.getZ(i)];
      const uneven = 1 + 0.22 * Math.sin(x * 7 + 1) * Math.cos(z * 6) + 0.12 * Math.sin(y * 11);
      spots.setXYZ(i, x * uneven * 1.12, y * uneven * 0.78, z * uneven);
    }
    shape.computeVertexNormals();
    this.gold = new Mesh(shape, this.warmth.brass("#ffc35a", 1.25));
    this.gold.position.y = 0.34;
    this.glint.position.set(0.16, 0.56, 0.5);
    /* Beside his lamp, which would outshine it. */
    this.palace.position.set(3.4, 0.1, -0.2);
    this.glint.renderOrder = this.palace.renderOrder = 7;
    this.group.add(this.gold, this.glint, this.palace, footShadow(1.8, 1.4));
  }

  be({ near, open }: Mood, { time, awake }: Life): void {
    this.warmth.near.value = near;
    this.gold.rotation.y = 1.4 * open;
    told(this.glint, Math.max(0.9 * this.leans, 0.75 * near, 0.16 * Math.max(0, wanders(time * 0.6, 4)) * awake) * (1 - open));
    told(this.palace, open);
  }
}

/** "Put a ring on his hand." It leans where it was left, and stands up and turns. */
class Ring implements Thing {
  readonly group = new Group();
  private readonly warmth = new Warmth();
  private readonly band: Mesh;

  constructor() {
    this.band = new Mesh(new TorusGeometry(0.42, 0.062, 14, 72).scale(1, 1, 1.9), this.warmth.brass("#f3bd62", 1.1));
    this.group.add(this.band, footShadow(1.2, 0.9));
  }

  be({ near, open }: Mood, { time, breath, gust, awake }: Life): void {
    this.warmth.near.value = Math.max(near, 0.4 * open);
    const rocks = 0.02 * wanders(time * 0.7, 6) * awake + 0.01 * breath + 0.04 * gust;
    this.band.position.set(0, 0.45 + 0.03 * open, 0);
    this.band.rotation.set(-0.62 * (1 - open) + rocks, -0.5 + open * (6 * Math.PI + 0.7 * Math.sin(time * 1.1)), 0);
  }
}

/** A twig of an olive, with its fruit. The leaves are pale below, so that they shimmer when they stir. */
class Sprig implements Thing {
  readonly group = new Group();
  private readonly warmth = new Warmth();
  private readonly twig = new Group();

  constructor() {
    const way = new CatmullRomCurve3([new Vector3(-0.5, 0.05, 0.08), new Vector3(-0.2, 0.09, 0), new Vector3(0.14, 0.08, -0.03), new Vector3(0.5, 0.12, 0.02)]);
    const leaf = leafShape(0.27, 0.06, -0.14, 0.95);
    const leaves = Array.from({ length: 13 }, (_, i): [typeof leaf, Matrix4] => {
      const t = Math.min(1, 0.12 + 0.072 * i);
      const side = i % 2 ? 1 : -1;
      const to = way.getTangentAt(t).add(new Vector3(0, 0.22 + 0.22 * Math.sin(i * 3), side * (i === 12 ? 0 : 0.85))).normalize();
      const size = 0.8 + 0.25 * Math.sin(i * 5);
      return [leaf, new Matrix4().compose(way.getPointAt(t), new Quaternion().setFromUnitVectors(UP, to), new Vector3(size, size, size))];
    });
    const green = this.warmth.of("albedo = mix(vec3(0.1, 0.14, 0.055), vec3(0.3, 0.33, 0.24), gl_FrontFacing ? 0.0 : 1.0) * (0.75 + 0.4 * noise(vUv * vec2(9.0, 40.0))); gloss = 0.3; glows = lightThrough(albedo, n, vAt) * 0.4;", { bothSides: true });
    const bark = this.warmth.of("albedo = vec3(0.2, 0.15, 0.1) * (0.6 + 0.7 * noise3(vOwn * 60.0));");
    const ripe = this.warmth.of("albedo = mix(vec3(0.09, 0.03, 0.05), vec3(0.17, 0.16, 0.05), smoothstep(-0.02, 0.05, vOwn.x)); gloss = 0.55;");
    const fruit = ([[-0.2, 0.06, 0.11], [0.05, 0.055, 0.1], [0.1, 0.05, -0.12]] as const).map(([x, y, z]) => {
      const one = new Mesh(new SphereGeometry(0.046, 16, 12).scale(1.28, 1, 1), ripe);
      one.position.set(x, y, z);
      one.rotation.y = x * 5;
      return one;
    });
    this.twig.add(new Mesh(new TubeGeometry(way, 24, 0.011, 7), bark), new Mesh(gathered(leaves), green), ...fruit);
    this.group.add(this.twig, footShadow(1.25, 0.6));
  }

  be({ near, open }: Mood, { time, breath, gust, awake }: Life): void {
    this.warmth.near.value = Math.max(near, 0.35 * open);
    this.twig.rotation.set(0.25 * gust + 0.03 * wanders(time * 0.8, 9) * awake + 0.16 * open * Math.sin(time * 2.3), 0.1 * open * Math.sin(time * 1.1), 0.01 * breath + 0.05 * open);
    this.twig.position.y = 0.16 * open + 0.02 * open * Math.sin(time * 1.7);
  }
}

const DROPS = 7;

/** Oil from a lamp in a small bottle. "Put seven drops into Rama's mouth." They come out of it as light. */
class Oil implements Thing {
  readonly group = new Group();
  private readonly warmth = new Warmth();
  private readonly lit = { value: 0 };
  private readonly drops: Mesh[];

  constructor() {
    const glass = this.warmth.of("float rim = pow(1.0 - abs(dot(n, normalize(cameraPosition - vAt))), 2.2); albedo = vec3(0.2, 0.19, 0.15); gloss = 0.95; solid = 0.12 + 0.6 * rim;", { clear: true });
    const oil = this.warmth.of("albedo = vec3(0.42, 0.2, 0.025); gloss = 0.7; glows = (lightThrough(vec3(0.9, 0.42, 0.06), n, vAt) * 0.9 + mix(FIRE, CORE, 0.25) * uLit * 0.62);", { uniforms: { uLit: this.lit }, also: ["uniform float uLit;"] });
    const cork = this.warmth.of("float holes = noise3(vOwn * 70.0); albedo = vec3(0.34, 0.21, 0.11) * (0.45 + 0.8 * holes);");
    const thread = this.warmth.of("albedo = vec3(0.45, 0.04, 0.03) * (0.6 + 0.6 * noise(vec2(vUv.x * 60.0, vUv.y)));");
    const body = new Mesh(turned([[0, 0], [0.24, 0], [0.3, 0.05], [0.31, 0.16], [0.3, 0.44], [0.24, 0.56], [0.11, 0.64], [0.1, 0.78], [0.14, 0.8], [0.14, 0.84], [0.1, 0.85]], 32), glass);
    body.renderOrder = 2;
    const inside = new Mesh(turned([[0, 0.03], [0.22, 0.03], [0.275, 0.07], [0.285, 0.16], [0.276, 0.4], [0, 0.4]], 32), oil);
    const stopper = new Mesh(new CylinderGeometry(0.1, 0.082, 0.16, 18), cork);
    stopper.position.y = 0.89;
    const tie = new Mesh(new TorusGeometry(0.112, 0.016, 8, 28).rotateX(Math.PI / 2), thread);
    tie.position.y = 0.7;
    const drop = light("uniform float uHow; void main() { float r = length(vUv - 0.5) * 2.0; gl_FragColor = vec4((CORE * 3.0 * exp(-r * r * 30.0) + FIRE * 0.8 * exp(-r * 5.0)) * smoothstep(1.0, 0.6, r) * uHow, 1.0); }", { uHow: { value: 1 } });
    this.drops = Array.from({ length: DROPS }, () => {
      const one = new Mesh(new PlaneGeometry(0.5, 0.5), drop);
      one.renderOrder = 7;
      return one;
    });
    this.group.add(inside, body, stopper, tie, ...this.drops, footShadow(0.95, 0.75));
  }

  be({ near, open }: Mood, { time, breath }: Life): void {
    this.warmth.near.value = near;
    this.lit.value = Math.max(0.06 * breath, 0.3 * near, open);
    /* One after another they rise, and stand in a bow on the way to his lamp. */
    this.drops.forEach((drop, i) => {
      const here = Math.min(1, Math.max(0, open * (DROPS + 2) - i) / 2);
      const t = (i + 0.6) / DROPS;
      drop.visible = here > 0.01;
      drop.scale.setScalar(Math.max(0.001, here));
      drop.position.set(1.9 * t * here, 0.95 + (1.5 * Math.sin(Math.PI * t * 0.82) + 0.05 * Math.sin(time * 1.6 + i)) * here, 0.12);
    });
  }
}

const KITES: { paper: [string, string]; rests: [number, number]; turn: number; flies: [number, number] }[] = [
  { paper: ["vec3(0.78, 0.16, 0.035)", "vec3(0.9, 0.55, 0.1)"], rests: [-0.2, 0.5], turn: 0.5, flies: [-0.45, 2.5] },
  { paper: ["vec3(0.1, 0.3, 0.13)", "vec3(0.82, 0.74, 0.55)"], rests: [-0.4, 1.5], turn: -0.7, flies: [0.35, 3.3] },
];

/** The kites that came to him on a roof in Lahore when he asked for them. First one is caught in his garland, and then the other. */
class Kites implements Thing {
  readonly group = new Group();
  private readonly warmth = new Warmth();
  private readonly all: { kite: Group; string: Mesh; how: (typeof KITES)[number] }[];

  constructor(many: number) {
    const cane = this.warmth.of("albedo = vec3(0.36, 0.24, 0.12);");
    const thread = this.warmth.of("albedo = vec3(0.62, 0.56, 0.46);");
    this.all = KITES.slice(0, many).map((how) => {
      const [first, second] = how.paper;
      const paper = this.warmth.of(`float fiber = noise(vOwn.xy * 60.0); albedo = mix(${first}, ${second}, step(0.0, vOwn.x * vOwn.y)) * (0.8 + 0.3 * fiber); glows = lightThrough(albedo, n, vAt) * 0.9 + silver(albedo * (uHorizon * 0.3 + uSunlight * 0.05));`, { bothSides: true });
      const sheet = new Mesh(new PlaneGeometry(0.72, 0.72, 6, 6).rotateZ(Math.PI / 4), paper);
      const spots = sheet.geometry.getAttribute("position");
      for (let i = 0; i < spots.count; i += 1) spots.setZ(i, -0.35 * spots.getX(i) ** 2);
      sheet.geometry.computeVertexNormals();
      const tail = new Mesh(new PlaneGeometry(0.18, 0.18).rotateZ(Math.PI / 4).translate(0, -0.56, 0), paper);
      const spine = new Mesh(new BoxGeometry(0.014, 1.02, 0.01), cane);
      const bow = new Mesh(new TubeGeometry(new CatmullRomCurve3([-0.5, -0.25, 0, 0.25, 0.5].map((x) => new Vector3(x, 0.14 - 0.5 * x * x, -0.35 * x * x))), 16, 0.008, 5), cane);
      const kite = new Group();
      kite.add(sheet, tail, spine, bow);
      return { kite, string: new Mesh(new CylinderGeometry(0.007, 0.007, 1, 5).translate(0, 0.5, 0), thread), how };
    });
    this.group.add(...this.all.flatMap(({ kite, string }) => [kite, string]));
  }

  be({ near, open }: Mood, { time, breath, gust, awake }: Life): void {
    this.warmth.near.value = near;
    this.all.forEach(({ kite, string, how: { rests, flies, turn } }, i) => {
      const own = i * 2.7;
      const [dx, dy] = [0.34 * wanders(time * 1.3, own) * open, 0.2 * wanders(time * 1.7, own + 2) * open];
      kite.position.set(rests[0] + (flies[0] - rests[0]) * open + dx, rests[1] + (flies[1] - rests[1]) * open + dy, 0.05 + 0.1 * i);
      const flaps = 0.16 * gust + 0.035 * wanders(time * 1.1, own) * awake + 0.01 * breath;
      kite.rotation.set(-0.15 + flaps, 0.3 * flaps, turn * (1 - open) - 0.5 * dx + flaps);
      string.position.set(0, 0, 0);
      const to = kite.position;
      string.scale.y = to.length();
      string.quaternion.setFromUnitVectors(UP, to.clone().normalize());
    });
  }
}

/** "What delicious strawberries!" One more for each year since somebody first sat here. */
class Berries implements Thing {
  readonly group = new Group();
  private readonly warmth = new Warmth();
  private readonly all: Mesh[];

  constructor(many: number) {
    const ripe = this.warmth.of(`
  vec2 grid = vec2(atan(vOwn.x, vOwn.z) * 2.55, vOwn.y * 9.0);
  grid.x += 0.5 * mod(floor(grid.y), 2.0);
  vec2 cell = fract(grid) - 0.5;
  float seed = smoothstep(0.17, 0.1, length(cell * vec2(1.5, 0.9)));
  float pit = smoothstep(0.42, 0.14, length(cell));
  albedo = mix(vec3(0.66, 0.02, 0.018), vec3(0.8, 0.24, 0.12), smoothstep(0.26, 0.44, vOwn.y)) * (1.0 - 0.45 * pit);
  albedo = mix(albedo, vec3(0.78, 0.55, 0.16), seed);
  gloss = 0.55 * (1.0 - seed);`);
    const green = this.warmth.of("albedo = vec3(0.09, 0.2, 0.035) * (0.7 + 0.5 * noise(vUv * vec2(6.0, 22.0))); glows = lightThrough(albedo, n, vAt) * 0.5;", { bothSides: true });
    const body = turned([[0, -0.46], [0.09, -0.43], [0.23, -0.24], [0.34, 0.02], [0.37, 0.2], [0.31, 0.36], [0.16, 0.43], [0, 0.42]], 28);
    const sepal = leafShape(0.3, 0.13, -0.5);
    const cap = gathered(Array.from({ length: 7 }, (_, i): [typeof sepal, Matrix4] => [sepal, new Matrix4().makeTranslation(0, 0.42, 0).multiply(new Matrix4().makeRotationY((i / 7) * 2 * Math.PI)).multiply(new Matrix4().makeRotationX(1.25))]));
    const stalk = new CylinderGeometry(0.02, 0.026, 0.26, 6).translate(0, 0.54, 0);
    const spots = [[0, 0, 1.9, 0.3], [0.78, -0.12, -1.75, 1.3], [-0.72, 0.2, 1.7, -0.9], [0.34, 0.68, -1.95, 2.2], [-0.3, -0.62, 1.8, 2.8]] as const;
    this.all = spots.slice(0, many).map(([x, z, leans, turn], i) => {
      const one = new Mesh(body, ripe);
      one.add(new Mesh(cap, green), new Mesh(stalk, green));
      one.position.set(x, 0.33, z);
      one.rotation.set(0.25, turn, leans);
      one.scale.setScalar(1 - 0.06 * i);
      return one;
    });
    this.group.add(...this.all, ...spots.slice(0, many).map(([x, z]) => {
      const shade = footShadow(1.15, 0.95);
      shade.position.x += x;
      shade.position.z += z;
      return shade;
    }));
  }

  be({ near, open }: Mood, { time, breath, gust, awake }: Life): void {
    this.warmth.near.value = Math.max(near, 0.5 * open);
    this.all.forEach((one, i) => {
      one.position.y = 0.33 + 0.3 * open * Math.abs(Math.sin(time * 2.2 + i));
      one.rotation.x = 0.25 + 0.05 * gust + 0.025 * wanders(time * 0.6, i * 3) * awake + 0.012 * breath + 0.5 * open * Math.sin(time * 2.2 + i);
    });
  }
}

/** Whose picture each lies before, where: on the step beside his lamp, at the foot of his picture, or in his garland, and how large it is. In widths of the picture, from the middle of it. His lamp is carried by whoever touches it, so they lie clear of it. */
const SET: Record<Exclude<PrasadName, "mustard">, { by: string; on: "step" | "foot" | "garland"; x: number; z: number; size: number }> = {
  grain: { by: "babaji", on: "step", x: 0.25, z: 0.139, size: 0.042 },
  ring: { by: "jesus", on: "foot", x: -0.27, z: 0.036, size: 0.07 },
  sprig: { by: "jesus", on: "foot", x: 0.29, z: 0.036, size: 0.21 },
  oil: { by: "lahiri-mahasaya", on: "step", x: -0.285, z: 0.062, size: 0.16 },
  kites: { by: "yogananda", on: "garland", x: -0.545, z: 0.03, size: 0.135 },
  berry: { by: "sri-yukteswar", on: "step", x: 0.255, z: 0.139, size: 0.062 },
};
/** How high up a picture its garland is tied, as a share of its height. */
const TIED = 0.6;
/** How high the middle of each is, in its own units, for a hand to find. */
const MIDDLE: Record<keyof typeof SET, number> = { grain: 0.35, ring: 0.45, sprig: 0.1, oil: 0.45, kites: 0.45, berry: 0.35 };
/** Where the mustard stands beside the incense, in the units of its cup. */
const BY_THE_INCENSE: [number, number, number] = [0.42, 0, -0.13];
/** A flame leans this far before the gold beside it glints, and glints most at this. */
const [CATCHES, CATCHES_MOST] = [0.12, 0.34];

/** What somebody's sitting has brought, where it lies on the altar of five. */
export class Blessed {
  readonly group = new Group();
  private readonly things = new Map<PrasadName, Thing>();
  private readonly mustard: Mustard | undefined;

  /** `cup` is the incense, which the mustard stands beside. */
  constructor({ lies, grown }: Prasad, private readonly cup: Group) {
    if (lies.mustard) {
      this.mustard = new Mustard(grown);
      this.mustard.group.position.set(...BY_THE_INCENSE);
      cup.add(this.mustard.group);
      this.things.set("mustard", this.mustard);
    }
    const made: Record<keyof typeof SET, (many: number) => Thing> = { grain: () => new Grain(), ring: () => new Ring(), sprig: () => new Sprig(), oil: () => new Oil(), kites: (many) => new Kites(many), berry: (many) => new Berries(many) };
    for (const name of Object.keys(SET) as (keyof typeof SET)[]) {
      const many = lies[name]?.length;
      if (!many) continue;
      const thing = made[name](many);
      this.things.set(name, thing);
      this.group.add(thing.group);
    }
  }

  setOut(pictures: Pane[], lamps: Pane[], lampsAt: number, eye: Eye): void {
    for (const [name, thing] of this.things) {
      if (name === "mustard") continue;
      const { by, on, x, z, size } = SET[name];
      const i = ONE_ALTAR.indexOf(by);
      const [picture, lamp] = [pictures[i]!, lamps[i]!];
      const unit = across(picture);
      const bed = on === "step" ? seenAt({ x: middle(lamp), y: lamp.bottom }, lampsAt, eye) : { x: middle(picture), y: picture.bottom + (on === "garland" ? TIED * tall(picture) : 0) };
      put(thing, { x: bed.x + x * unit, y: bed.y, z, scale: size * unit }, eye);
    }
  }

  /** Where each is seen in the window, in window heights from its middle. */
  seen(eye: Eye): [PrasadName, { x: number; y: number }][] {
    return [...this.things].map(([name, { group }]) => {
      if (name === "mustard") this.cup.updateWorldMatrix(true, true);
      const at = group.localToWorld(new Vector3(0, name === "mustard" ? this.mustard!.middle : MIDDLE[name], 0));
      return [name, seenFrom(at, eye)];
    });
  }

  step(mood: (thing: string) => Mood, living: (name: string, thing: Thing) => Life, babajisFlame: number): void {
    for (const [name, thing] of this.things) {
      if (thing instanceof Grain) thing.leans = Math.min(1, Math.max(0, (Math.abs(babajisFlame) - CATCHES) / (CATCHES_MOST - CATCHES)));
      thing.be(mood(name), living(name, thing));
    }
  }
}
