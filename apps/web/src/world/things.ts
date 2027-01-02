import {
  BoxGeometry,
  BufferGeometry,
  CircleGeometry,
  Color,
  CylinderGeometry,
  Euler,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  PlaneGeometry,
  Quaternion,
  ShaderMaterial,
  SphereGeometry,
  TorusGeometry,
  Vector3,
} from "three";
import { BEADS, type DayFlowerName, pageTurn } from "@yogananda/core";
import { ofMetal, turned } from "./brass.ts";
import { pressed } from "./flower-shape.ts";
import eyeLight from "./glsl/eye.glsl?raw";
import type { Life } from "./life.ts";
import { type Making, slender, stuff } from "./stuff.ts";

/** How a thing is just now: how far it has stirred, how near a hand is, and how far it has been opened, each 0 to 1. */
export interface Mood {
  stir: number;
  near: number;
  open: number;
  /** How far what comes after it was opened has come. */
  after?: number;
}

/** Something that lies on the altar. It is about one unit wide and stands on 0. */
export interface Thing {
  readonly group: Group;
  be(mood: Mood, life: Life): void;
  /** Waits for whatever it is painted with. */
  ready?(): Promise<void>;
}

/** Something that wanders between -1 and 1, each `own` in its own way. */
export const wanders = (time: number, own: number): number => 0.6 * Math.sin(time + own * 2.4) + 0.4 * Math.sin(time * 1.73 + own * 5.1);

const smooth = (t: number) => t * t * (3 - 2 * t);
const wave = (t: number) => Math.sin(Math.PI * Math.min(1, Math.max(0, t)));

/** Every thing warms when a hand comes near, as if a flame had been brought to it. */
export class Warmth {
  readonly near = { value: 0 };
  readonly made: ShaderMaterial[] = [];

  of(surface: string, more: Omit<Making, "surface"> = {}): ShaderMaterial {
    const material = stuff({
      ...more,
      uniforms: { uNear: this.near, ...more.uniforms },
      also: ["uniform float uNear;", ...(more.also ?? [])],
      surface: `${surface}\n  glows += albedo * mix(FIRE, CORE, 0.6) * uNear * (0.12 + 0.75 * pow(clamp(dot(n, normalize(vec3(-0.35, 0.8, 0.5))), 0.0, 1.0), 1.6)) * mix(0.5, 0.85, uLamps);`,
    });
    this.made.push(material);
    return material;
  }

  brass(color?: string, gloss?: number): ShaderMaterial {
    const { surface, ...more } = ofMetal(color, gloss);
    return this.of(surface, more);
  }
}

/** The dark a thing leaves where it stands. */
export const footShadow = (wide: number, deep: number): Mesh => {
  const shade = new ShaderMaterial({
    vertexShader: `varying vec2 vUv;\nvoid main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `varying vec2 vUv;\nvoid main() { float r = length((vUv - 0.5) * 2.0); gl_FragColor = vec4(0.0, 0.0, 0.0, 0.72 * smoothstep(1.0, 0.1, r)); }`,
    transparent: true,
    depthWrite: false,
  });
  const mesh = new Mesh(new PlaneGeometry(wide, deep).rotateX(-Math.PI / 2), shade);
  mesh.position.set(0, 0.004, deep * 0.08);
  mesh.renderOrder = 1;
  return mesh;
};

const PAPER = `
  float fiber = noise3(vOwn * vec3(40.0, 40.0, 9.0)) * 0.6 + noise3(vOwn * 120.0) * 0.4;
  albedo = vec3(0.5, 0.43, 0.32) * (0.8 + 0.26 * fiber);
  glows = lightThrough(albedo, n, vAt) * 0.5;`;

/** A sheet folded over, with its fold on top. */
function folded(wide: number, tall: number, apart: number): BufferGeometry {
  const shape = new BufferGeometry();
  const steps = 8;
  const [position, uv, index]: number[][] = [[], [], []];
  for (let side = 0; side < 2; side += 1) {
    const base = position!.length / 3;
    for (let i = 0; i <= steps; i += 1) {
      const t = i / steps;
      const z = (side ? -1 : 1) * apart * (1 - t) ** 1.4 + (side ? -1 : 1) * 0.008;
      for (const x of [-wide / 2, wide / 2]) {
        position!.push(x, tall * t, z);
        uv!.push(x / wide + 0.5, t);
      }
      if (i) index!.push(base + i * 2 - 2, base + i * 2 - 1, base + i * 2 + 1, base + i * 2 - 2, base + i * 2 + 1, base + i * 2);
    }
  }
  shape.setAttribute("position", new Float32BufferAttribute(position!, 3));
  shape.setAttribute("uv", new Float32BufferAttribute(uv!, 2));
  shape.setIndex(index!);
  shape.computeVertexNormals();
  return shape;
}

/** Today's letter. It leans on the step, sealed until it has been read, and a corner lifts now and then. */
export class Letter implements Thing {
  readonly group = new Group();
  private readonly warmth = new Warmth();
  private readonly lean = new Group();
  private readonly flap: Mesh;
  private readonly seal: Mesh;

  constructor() {
    const paper = this.warmth.of(`${PAPER}
  float edge = min(min(vUv.x, 1.0 - vUv.x), min(vUv.y, 1.0 - vUv.y));
  albedo *= 0.8 + 0.2 * smoothstep(0.0, 0.03, edge);`, { bothSides: true });
    const sheet = new Mesh(new PlaneGeometry(1, 0.68).translate(0, 0.34, 0), paper);
    const point = new BufferGeometry();
    point.setAttribute("position", new Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, 0, -0.42, 0.012], 3));
    point.setAttribute("uv", new Float32BufferAttribute([0.02, 0.5, 0.98, 0.5, 0.5, 0.1], 2));
    point.setIndex([0, 2, 1]);
    point.computeVertexNormals();
    this.flap = new Mesh(point, paper);
    this.flap.position.set(0, 0.68, 0.008);
    this.seal = new Mesh(new CylinderGeometry(0.062, 0.068, 0.03, 24).rotateX(Math.PI / 2), this.warmth.of("albedo = vec3(0.34, 0.03, 0.02); gloss = 0.45; n = bumped(n, noise3(vOwn * 60.0), 0.002);"));
    this.seal.position.set(0, -0.4, 0.028);
    this.flap.add(this.seal);
    this.lean.add(sheet, this.flap);
    this.lean.rotation.x = -0.24;
    this.lean.rotation.z = 0.05;
    this.group.add(this.lean, footShadow(1.1, 0.4));
  }

  be({ stir, near, open }: Mood, { time, breath, gust, awake }: Life): void {
    this.warmth.near.value = near;
    const lifts = 0.05 * breath + awake * Math.max(0, 0.05 * wanders(time * 0.9, 1) + 0.5 * Math.abs(gust));
    this.flap.rotation.x = -(0.05 + lifts + wave(stir) * 0.55 + open * 2.7);
    this.seal.visible = open < 0.02;
    this.lean.rotation.z = 0.05 + Math.sin(stir * Math.PI * 4) * 0.03 * wave(stir) - 0.05 * gust;
    this.lean.rotation.x = -0.24 + 0.014 * breath;
  }
}

/** A brass bowl with the letters of the year in it. */
export class Bowl implements Thing {
  readonly group = new Group();
  private readonly warmth = new Warmth();
  private readonly letters: Mesh[];
  private readonly rest: { y: number; z: number }[] = [];

  constructor() {
    const bowl = new Mesh(
      turned([[0, 0.02], [0.17, 0.02], [0.2, 0], [0.215, 0.02], [0.18, 0.05], [0.2, 0.07], [0.34, 0.13], [0.43, 0.23], [0.46, 0.34], [0.485, 0.35], [0.485, 0.37], [0.455, 0.37], [0.42, 0.25], [0.32, 0.16], [0, 0.12]]),
      this.warmth.brass(),
    );
    const paper = this.warmth.of(PAPER, { bothSides: true });
    this.letters = [
      [-0.24, 0.26, 0.05, 0.42, 0.1], [0.22, 0.27, 0, -0.45, -0.2], [-0.06, 0.29, -0.12, 0.12, 0.35], [0.1, 0.3, 0.02, -0.14, -0.1], [-0.14, 0.24, 0.16, 0.24, -0.35], [0.15, 0.22, 0.17, -0.3, 0.3], [0.0, 0.25, 0.18, 0.04, 0],
    ].map(([x = 0, y = 0, z = 0, roll = 0, yaw = 0]) => {
      const one = new Mesh(folded(0.3, 0.27, 0.035), paper);
      one.position.set(x, y, z);
      one.rotation.set(0.1 - z, yaw, roll);
      this.rest.push({ y, z: roll });
      return one;
    });
    this.group.add(bowl, ...this.letters, footShadow(1.15, 0.9));
  }

  be({ stir, near, open }: Mood, { time, breath, gust, awake }: Life): void {
    this.warmth.near.value = near;
    this.letters.forEach((letter, i) => {
      const own = i === 3 ? wave(stir) : i === 0 ? 0.35 * wave(stir * 1.4) : 0;
      const flutters = awake * (0.05 * wanders(time * 1.1, i) + 0.35 * gust * (0.6 + 0.4 * Math.sin(time * 9 + i * 2)));
      letter.position.y = this.rest[i]!.y + own * 0.16 + 0.012 * breath * (1 + (i % 3)) + Math.abs(flutters) * 0.05 + near * 0.03 * (1 + (i % 2)) + open * 0.3 * (1 + (i % 3) * 0.3);
      letter.rotation.z = this.rest[i]!.z * (1 - 0.6 * own) + flutters;
    });
  }
}

/** One side of an open book: the pages swell up from the fold and fall to the edge. */
function pages(side: 1 | -1, wide: number, deep: number, thick: number): BufferGeometry {
  const shape = new BufferGeometry();
  const [steps, rows] = [16, 6];
  const [position, uv, index]: number[][] = [[], [], []];
  for (let j = 0; j <= rows; j += 1) {
    for (let i = 0; i <= steps; i += 1) {
      const t = i / steps;
      const y = thick * (0.25 + 1.5 * Math.sqrt(t) * (1 - t) ** 0.75 + 0.35 * t);
      position!.push(side * wide * t, y, deep * (0.5 - j / rows));
      uv!.push(side > 0 ? t : 1 - t, j / rows);
      if (i && j) {
        const at = j * (steps + 1) + i;
        const quad = [at - steps - 2, at - steps - 1, at, at - steps - 2, at, at - 1];
        index!.push(...(side > 0 ? quad : quad.reverse()));
      }
    }
  }
  shape.setAttribute("position", new Float32BufferAttribute(position!, 3));
  shape.setAttribute("uv", new Float32BufferAttribute(uv!, 2));
  shape.setIndex(index!);
  shape.computeVertexNormals();
  return shape;
}

/** The book, open on a low folding stand. A ribbon hangs from it where a reader has stopped. */
export class Book implements Thing {
  readonly group = new Group();
  private readonly warmth = new Warmth();
  private readonly leaf: Mesh;
  private readonly ribbon: Mesh;
  private readonly book = new Group();

  constructor() {
    const wood = this.warmth.of(`
  float rings = noise3(vOwn * vec3(5.0, 60.0, 9.0));
  albedo = vec3(0.23, 0.105, 0.045) * (0.55 + 0.8 * rings);
  gloss = 0.22;`);
    const paper = this.warmth.of(
      `${PAPER}
  if (abs(n.y) > 0.2) {
    vec2 p = vUv;
    float line = p.y * 21.0;
    float margin = step(0.12, p.x) * step(p.x, 0.88) * step(0.1, p.y) * step(p.y, 0.9);
    float words = step(0.32, noise(vec2(p.x * 34.0, floor(line) * 7.3))) * smoothstep(0.2, 0.36, fract(line)) * smoothstep(0.82, 0.66, fract(line));
    float short_ = step(p.x, 0.88 - 0.4 * step(0.82, hash(vec2(floor(line), 3.0))) * hash(vec2(floor(line), 5.0)));
    albedo *= 1.0 - 0.62 * margin * words * short_ * (1.0 - smoothstep(0.5, 2.0, fwidth(line)));
  }`,
      { bothSides: true },
    );
    const cover = this.warmth.of("albedo = vec3(0.17, 0.045, 0.03) * (0.7 + 0.5 * noise3(vOwn * 60.0)); gloss = 0.15;");
    const { book } = this;
    const back = new Mesh(new BoxGeometry(1.0, 0.022, 0.66), cover);
    this.leaf = new Mesh(pages(1, 0.46, 0.61, 0.045), paper);
    this.leaf.position.y = 0.014;
    book.add(back, new Mesh(pages(-1, 0.475, 0.62, 0.055), paper), new Mesh(pages(1, 0.475, 0.62, 0.055), paper), this.leaf);
    this.ribbon = new Mesh(
      new PlaneGeometry(0.035, 0.5, 1, 12).rotateX(-Math.PI / 2),
      this.warmth.of("albedo = vec3(0.62, 0.2, 0.03); gloss = 0.3;", {
        bothSides: true,
        moves: "float over = max(0.0, p.z - 0.05); p.y = 0.078 - over * over * 5.0 - max(0.0, over - 0.12) * 0.6; p.z -= over * 0.55; p.x += 0.01 * sin(p.z * 14.0 + uTime * 0.8) * over * 4.0;",
      }),
    );
    this.ribbon.position.set(0.02, 0, 0.2);
    this.ribbon.visible = false;
    book.add(this.ribbon);
    book.rotation.x = 0.62;
    book.position.set(0, 0.36, 0);
    const board = new BoxGeometry(0.74, 0.03, 0.62);
    const [near, far] = [new Mesh(board, wood), new Mesh(board, wood)];
    near.rotation.x = 0.62;
    near.position.set(0, 0.31, 0.02);
    far.rotation.x = -1.0;
    far.position.set(0, 0.115, 0.02);
    far.scale.z = 0.5;
    this.group.add(near, far, book, footShadow(1.1, 0.9));
  }

  /** Marks where somebody stopped: with a flower they once gave, dried, or with the ribbon. */
  mark(flower: DayFlowerName | ""): void {
    this.ribbon.visible = !flower;
    if (!flower) return;
    const dried = new Mesh(pressed(flower), this.warmth.of("albedo = vTint * (0.7 + 0.5 * noise3(vOwn * 40.0)); gloss = 0.05;", { bothSides: true, vertexColors: true }));
    dried.rotation.set(-Math.PI / 2, 0, 0.16);
    dried.position.set(-0.24, 0.066, 0.08);
    dried.scale.setScalar(0.125);
    this.book.add(dried);
  }

  be({ stir, near, open }: Mood, { time, breath, gust, awake }: Life): void {
    this.warmth.near.value = near;
    const lifts = 0.03 * breath + awake * (0.05 + 0.05 * wanders(time * 0.8, 3) + 0.7 * Math.max(0, -gust) + 0.2 * Math.max(0, gust));
    const turns = awake > 0.3 ? pageTurn(time) : 0;
    this.leaf.rotation.z = Math.max(lifts + wave(stir) * 0.75 + near * 0.12, turns * 3.04, smooth(open) * 3.0);
  }
}

/** In seconds, how long an unseen thumb takes to tell the whole mala. */
const TOLD_IN_S = 40;

/** 108 beads and one more, lying in loose rounds. */
export class Mala implements Thing {
  readonly group = new Group();
  private readonly warmth = new Warmth();
  private readonly beads: InstancedMesh;
  private readonly place = new Matrix4();
  private readonly tassel: Mesh;
  /** The guru bead comes after them. It is larger, and is warm once all the others are. */
  private static readonly GURU = new Matrix4().makeTranslation(0.17, 0.055, 0.37).multiply(new Matrix4().makeScale(1.68, 1.68, 1.68));

  /** `told` is how many of its beads have been warmed, each by a time somebody sat. */
  constructor(told = 0) {
    const seed = this.warmth.of(`
  vec3 d = normalize(vOwn);
  float cuts = noise3(d * 5.0 + 3.0) * 0.6 + abs(sin(atan(d.x, d.z) * 2.5)) * 0.4;
  float warm_ = vTint.r - 1.0;
  albedo = mix(vec3(0.24, 0.085, 0.03), vec3(0.5, 0.2, 0.05), warm_) * (0.4 + 0.95 * cuts);
  n = bumped(n, cuts, 0.0016);
  gloss = 0.3 + 0.25 * warm_;
  glows = mix(EMBER, FIRE, 0.75) * warm_ * (0.06 + 0.2 * (1.0 - cuts)) * (0.8 + 0.2 * sin(uTime * 0.5712)) * mix(0.45, 1.0, uLamps);`);
    this.beads = new InstancedMesh(new SphereGeometry(0.031, 14, 10), seed, BEADS + 1);
    this.beads.frustumCulled = false;
    const [cold, warm] = [new Color(1, 1, 1), new Color(2, 1, 1)];
    /* The last ones lie on top, and are warmed first. */
    for (let i = 0; i < BEADS; i += 1) this.beads.setColorAt(i, BEADS - i <= told ? warm : cold);
    this.beads.setColorAt(BEADS, told >= BEADS ? warm : cold);
    this.beads.setMatrixAt(BEADS, Mala.GURU);
    this.tassel = new Mesh(
      new CylinderGeometry(0.014, 0.052, 0.2, 14, 5, true).rotateX(-Math.PI / 2 + 0.16).translate(0.02, 0, 0.1),
      this.warmth.of("albedo = vec3(0.6, 0.2, 0.05) * (0.45 + 0.75 * noise(vec2(vUv.x * 60.0, vUv.y * 3.0))); gloss = 0.12;", { bothSides: true }),
    );
    this.tassel.position.set(0.18, 0.024, 0.42);
    this.group.add(this.beads, this.tassel, footShadow(1.1, 0.95));
    this.lay(0, 0);
  }

  /** The rounds lie over each other, and `run` is how far a ripple has gone along them, and `high` how far it lifts them. */
  private lay(run: number, high: number): void {
    for (let i = 0; i < BEADS; i += 1) {
      const t = i / BEADS;
      const turn = t * Math.PI * 2 * 3 + 1.1;
      const round = Math.floor(t * 3);
      const wide = 0.33 - 0.045 * Math.sin(turn * 0.5 + 0.6) + 0.025 * Math.sin(turn * 2 + round);
      const lift = high * Math.exp(-(((t - run) / 0.05) ** 2));
      this.place.makeTranslation(
        Math.cos(turn) * wide * 1.12 + 0.05 * Math.sin(round * 2.2),
        0.032 + round * 0.03 + 0.012 * Math.sin(turn * 3) + lift,
        Math.sin(turn) * wide * 0.78 + 0.03 * Math.cos(round * 1.7) + 0.02,
      );
      this.beads.setMatrixAt(i, this.place);
    }
    this.beads.instanceMatrix.needsUpdate = true;
  }

  /** One bead after another is lifted a little, as if an unseen thumb were telling them. */
  be({ stir, near, open }: Mood, { time, breath, awake, gust }: Life): void {
    this.warmth.near.value = near;
    const told = open || stir;
    this.lay(told || (time / TOLD_IN_S) % 1.15, told ? 0.1 : 0.02 + 0.014 * awake + 0.03 * near);
    this.tassel.rotation.y = 0.5 * gust + 0.05 * wanders(time * 0.7, 2) * awake + 0.02 * breath;
  }
}

/** A small wooden box with brass at its corners. Its lid lifts a little, and there is light in it. */
export class Chest implements Thing {
  readonly group = new Group();
  private readonly warmth = new Warmth();
  private readonly lid = new Group();
  private readonly glow = { value: 0 };

  constructor() {
    const wood = this.warmth.of(`
  float rings = noise3(vOwn * vec3(4.0, 34.0, 34.0));
  albedo = vec3(0.3, 0.135, 0.055) * (0.45 + 0.85 * rings);
  vec2 f = vUv;
  float line = smoothstep(0.012, 0.0, abs(min(min(f.x, 1.0 - f.x), min(f.y, 1.0 - f.y)) - 0.1));
  albedo *= 1.0 - 0.55 * line;
  gloss = 0.3;`);
    const brass = this.warmth.brass();
    const inside = this.warmth.of("albedo = vec3(0.3, 0.1, 0.05); glows += mix(FIRE, CORE, 0.4) * uInside * 1.6;", { uniforms: { uInside: this.glow }, also: ["uniform float uInside;"] });
    const [wide, tall, deep] = [0.84, 0.3, 0.54];
    const body = new Mesh(new BoxGeometry(wide, tall, deep), wood);
    body.position.y = tall / 2 + 0.03;
    const heart = new Mesh(new PlaneGeometry(wide * 0.92, deep * 0.9).rotateX(-Math.PI / 2), inside);
    heart.position.y = tall + 0.032;
    const top = new Mesh(new BoxGeometry(wide + 0.03, 0.09, deep + 0.03), wood);
    top.position.set(0, 0.045, deep / 2);
    const clasp = new Mesh(new CylinderGeometry(0.045, 0.045, 0.02, 20).rotateX(Math.PI / 2), brass);
    clasp.position.set(0, -0.005, deep + 0.025);
    this.lid.add(top, clasp);
    this.lid.position.set(0, tall + 0.03, -deep / 2);
    const corners = [-1, 1].flatMap((x) =>
      [-1, 1].map((z) => {
        const foot = new Mesh(new SphereGeometry(0.045, 14, 10), brass);
        foot.position.set((x * wide) / 2 - x * 0.06, 0.03, (z * deep) / 2 - z * 0.06);
        return foot;
      }),
    );
    this.group.add(body, heart, this.lid, ...corners, footShadow(1.2, 0.95));
    this.group.rotation.y = -0.2;
  }

  /** Its lid breathes, and what is in it shines through the gap. */
  be({ stir, near, open }: Mood, { breath, awake }: Life): void {
    this.warmth.near.value = near;
    const lifted = Math.max(0.012 + 0.045 * breath * (0.6 + 0.4 * awake), wave(stir) * 0.16, near * 0.13, smooth(open) * 1.5);
    this.lid.rotation.x = -lifted;
    this.glow.value = Math.min(1, lifted * 9);
  }
}

/** A conch: a spire of whorls, and a long mouth. Each turn is larger than the last by the same share. */
function shell(): BufferGeometry {
  const [turns, along, around] = [5.2, 230, 30];
  const [position, uv, index]: number[][] = [[], [], []];
  for (let i = 0; i <= along; i += 1) {
    const t = i / along;
    const angle = t * turns * 2 * Math.PI;
    const grown = Math.exp((t - 1) * turns * 0.62);
    const flare = 1 + 0.55 * Math.max(0, (t - 0.86) / 0.14) ** 2;
    const center = new Vector3(Math.cos(angle) * 0.2 * grown, 0, Math.sin(angle) * 0.2 * grown);
    const down = -1.02 * (grown - 0.1);
    for (let j = 0; j <= around; j += 1) {
      const turn = (j / around) * 2 * Math.PI;
      const knobs = 1 + 0.07 * Math.max(0, Math.sin(angle * 5.0)) * Math.exp(-(((turn - 1.1) / 0.5) ** 2));
      const wide = 0.235 * grown * flare * knobs;
      const long = (Math.sin(turn) > 0 ? 0.2 : 0.62) * grown * (1 + 0.15 * (flare - 1));
      const out = center.x === 0 ? 0 : Math.cos(turn) * wide;
      position!.push(center.x + Math.cos(angle) * out, down + Math.sin(turn) * long, center.z + Math.sin(angle) * out);
      uv!.push(t, j / around);
      if (i && j) {
        const at = i * (around + 1) + j;
        index!.push(at - around - 2, at - 1, at, at - around - 2, at, at - around - 1);
      }
    }
  }
  const shape = new BufferGeometry();
  shape.setAttribute("position", new Float32BufferAttribute(position!, 3));
  shape.setAttribute("uv", new Float32BufferAttribute(uv!, 2));
  shape.setIndex(index!);
  shape.computeVertexNormals();
  return shape;
}

/** In seconds, how often a gleam goes along the conch. */
const GLEAMS_EVERY_S = 9;

/** A conch on a small brass ring. Hold it to an ear. */
export class Conch implements Thing {
  readonly group = new Group();
  private readonly warmth = new Warmth();
  private readonly shell: Mesh;
  private readonly gleam = { value: 0 };
  private readonly still = new Quaternion().setFromEuler(new Euler(0.35, 0.5, 1.32));

  constructor() {
    this.shell = new Mesh(
      shell(),
      this.warmth.of(
        `
  float bands = noise(vec2(vUv.x * 60.0, vUv.y * 5.0)) * 0.6 + noise(vec2(vUv.x * 9.0, vUv.y * 40.0)) * 0.4;
  float in_ = gl_FrontFacing ? 0.0 : 1.0;
  albedo = mix(vec3(0.74, 0.64, 0.52) * (0.72 + 0.4 * bands), vec3(0.76, 0.42, 0.32), in_);
  gloss = 0.42;
  n = bumped(n, bands, 0.0012);
  glows += vec3(1.0, 0.62, 0.42) * 0.34 * exp(-sq((vUv.x - uGleam * 1.5 + 0.2) / 0.05)) * (0.3 + 0.7 * bands) * (0.35 + 0.65 * uLamps);`,
        { bothSides: true, uniforms: { uGleam: this.gleam }, also: ["uniform float uGleam;"] },
      ),
    );
    this.shell.scale.setScalar(0.78);
    this.shell.position.set(-0.3, 0.3, 0.02);
    const ring = new Mesh(new TorusGeometry(0.22, 0.028, 10, 36).rotateX(Math.PI / 2), this.warmth.brass());
    ring.position.set(0.03, 0.05, 0);
    this.group.add(this.shell, ring, footShadow(1.05, 0.7));
  }

  /** It rocks a little on its ring, as if the sea were still in it, and a gleam goes along it. */
  be({ stir, near, open }: Mood, { time, breath, gust, awake }: Life): void {
    this.warmth.near.value = near;
    this.gleam.value = (time / GLEAMS_EVERY_S) % 1;
    this.shell.quaternion.copy(this.still);
    this.shell.rotateX(Math.sin(stir * Math.PI * 6) * 0.07 * wave(stir) + 0.05 * Math.sin(open * 40) * wave(open) + 0.022 * wanders(time * 0.75, 4) * awake + 0.012 * breath + 0.05 * gust);
  }
}

/** A round of dark glass on a brass foot, as is held up before the altar in India. There is a star in it, if one looks. */
export class Mirror implements Thing {
  readonly group = new Group();
  private readonly warmth = new Warmth();
  private readonly star = { value: 0 };
  private readonly head = new Group();

  constructor() {
    const brass = this.warmth.brass();
    const glass = this.warmth.of(
      `
  vec2 p = vOwn.xy / 0.3;
  albedo = vec3(0.004);
  gloss = 0.3;
  float s = star(p, 0.2);
  float ring = exp(-sq((length(p) - 0.78) / 0.035));
  glows += (vec3(0.75, 0.86, 1.0) * (smoothstep(0.02, -0.02, s) + 0.35 * exp(-max(s, 0.0) * 9.0)) + FIRE * ring * 0.8 + vec3(0.03, 0.08, 0.36) * smoothstep(0.75, 0.0, length(p))) * uStar;`,
      { uniforms: { uStar: this.star }, also: ["uniform float uStar;", eyeLight] },
    );
    const rim = new Mesh(new TorusGeometry(0.33, 0.036, 14, 56), brass);
    const face = new Mesh(new CircleGeometry(0.32, 48), glass);
    this.head.add(rim, face);
    const beads = Array.from({ length: 9 }, (_, i) => {
      const turn = ((i - 4) / 4) * 1.15;
      const one = new Mesh(new SphereGeometry(0.026 + 0.012 * Math.cos(turn), 10, 8), brass);
      one.position.set(Math.sin(turn) * 0.385, Math.cos(turn) * 0.385, 0);
      return one;
    });
    this.head.add(...beads);
    this.head.position.y = 0.62;
    const foot = new Mesh(turned([[0, 0], [0.24, 0], [0.25, 0.02], [0.2, 0.05], [0.07, 0.08], [0.04, 0.12], [0.065, 0.15], [0.04, 0.18], [0.032, 0.25], [0.06, 0.28], [0, 0.3]]), brass);
    this.group.add(this.head, foot, footShadow(0.8, 0.6));
  }

  /** The star in it wakes and sleeps with the breath, and the glass turns a little on its foot. */
  be({ stir, near, open }: Mood, { time, breath, gust, awake }: Life): void {
    this.warmth.near.value = near;
    this.star.value = Math.max(0.08 + 0.34 * breath, 0.75 * wave(stir), 0.75 * near, open);
    this.head.rotation.y = 0.12 * Math.sin(stir * Math.PI * 2) + 0.05 * wanders(time * 0.45, 6) * awake + 0.12 * gust;
  }
}

/** The lamp the light is offered with: a deep bowl on a turned stem. The flame stands a unit's height over its foot. */
export class OfferingLamp implements Thing {
  readonly group = new Group();
  private readonly warmth = new Warmth();
  static readonly WICK = 0.62;

  constructor() {
    const lamp = new Mesh(
      turned([[0, 0], [0.3, 0], [0.32, 0.025], [0.27, 0.06], [0.13, 0.1], [0.07, 0.15], [0.1, 0.18], [0.055, 0.22], [0.045, 0.31], [0.095, 0.35], [0.05, 0.39], [0.1, 0.43], [0.28, 0.5], [0.37, 0.58], [0.4, 0.63], [0.42, 0.635], [0.42, 0.65], [0.39, 0.65], [0.3, 0.57], [0, 0.55]]),
      this.warmth.brass(),
    );
    const pool = new Mesh(new CircleGeometry(0.36, 36).rotateX(-Math.PI / 2), this.warmth.of("albedo = vec3(0.3, 0.17, 0.03); gloss = 1.0;"));
    pool.position.y = 0.61;
    this.group.add(lamp, pool, footShadow(0.95, 0.7));
  }

  be({ near }: Mood): void {
    this.warmth.near.value = near;
  }
}

/** How thick a stick of incense is, from the middle out. */
const STICK = 0.011;
/** A stick of incense in its cup. `height` is how much of a whole one stands there. */
export class Stick implements Thing {
  readonly group = new Group();
  private readonly warmth = new Warmth();
  private readonly stick: Mesh;
  private readonly ember: Mesh;
  private readonly glow = { value: 1 };

  constructor() {
    const cup = new Mesh(turned([[0, 0], [0.13, 0], [0.14, 0.02], [0.07, 0.05], [0.06, 0.08], [0.15, 0.12], [0.18, 0.2], [0.165, 0.2], [0.13, 0.14], [0, 0.13]]), this.warmth.brass());
    this.stick = new Mesh(
      new CylinderGeometry(STICK, STICK, 1, 8).translate(0, 0.5, 0),
      this.warmth.of("float bare = smoothstep(0.1, 0.07, vUv.y); albedo = mix(vec3(0.1, 0.055, 0.035) * (0.6 + 0.8 * noise3(vAt * 400.0)), vec3(0.42, 0.24, 0.1), bare);", slender(STICK)),
    );
    this.ember = new Mesh(new SphereGeometry(0.019, 12, 10), stuff({ uniforms: { uGlow_: this.glow }, also: ["uniform float uGlow_;"], surface: "albedo = vec3(0.1); glows = mix(EMBER * 5.0, FIRE * 4.0, 0.3 + 0.3 * sin(uTime * 1.9)) * (0.7 + 0.3 * noise(vec2(uTime * 2.0, 4.0))) * uGlow_;" }));
    this.group.add(cup, this.stick, this.ember, footShadow(0.5, 0.4));
  }

  stand(tall: number, leans: number): void {
    this.stick.scale.set(1, Math.max(0.02, tall), 1);
    this.stick.rotation.z = -Math.atan(leans);
    this.stick.position.y = 0.06;
    this.ember.position.set(Math.sin(Math.atan(leans)) * tall, 0.06 + tall, 0);
  }

  /** How brightly it glows. Where nothing is left of it there is only the cup. */
  set glows(glows: number) {
    this.stick.visible = this.ember.visible = glows > 0;
    this.glow.value = glows;
  }

  be({ near }: Mood): void {
    this.warmth.near.value = near;
  }
}
