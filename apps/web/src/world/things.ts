import {
  BoxGeometry,
  BufferGeometry,
  CircleGeometry,
  CylinderGeometry,
  Euler,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  PlaneGeometry,
  Quaternion,
  type ShaderMaterial,
  SphereGeometry,
  TorusGeometry,
  Vector3,
} from "three";
import { metal, turned } from "./brass.ts";
import eyeLight from "./glsl/eye.glsl?raw";
import { stuff } from "./stuff.ts";

/** How a thing is just now: how far it has stirred, how near a hand is, and how far it has been opened, each 0 to 1. */
export interface Mood {
  stir: number;
  near: number;
  open: number;
}

/** Something that lies on the altar. It is about one unit wide and stands on 0. */
export interface Thing {
  readonly group: Group;
  be(mood: Mood): void;
}

const smooth = (t: number) => t * t * (3 - 2 * t);
const wave = (t: number) => Math.sin(Math.PI * Math.min(1, Math.max(0, t)));

/** Every thing warms when a hand comes near, as if a flame had been brought to it. */
class Warmth {
  readonly near = { value: 0 };
  readonly made: ShaderMaterial[] = [];

  of(surface: string, more: Omit<Parameters<typeof stuff>[0], "surface"> = {}): ShaderMaterial {
    const material = stuff({
      ...more,
      uniforms: { uNear: this.near, ...more.uniforms },
      alsoSurface: `uniform float uNear;\n${more.alsoSurface ?? ""}`,
      surface: `${surface}\n  glows += albedo * mix(FIRE, CORE, 0.6) * uNear * (0.12 + 0.75 * pow(clamp(dot(n, normalize(vec3(-0.35, 0.8, 0.5))), 0.0, 1.0), 1.6)) * mix(0.5, 0.85, uLamps);`,
    });
    this.made.push(material);
    return material;
  }

  brass(color = "#d9a44e", gloss = 0.86): ShaderMaterial {
    const base = metal(color, gloss);
    base.uniforms["uNear"] = this.near;
    base.fragmentShader = base.fragmentShader.replace("vec3 c = shade(", "glows += albedo * mix(FIRE, CORE, 0.6) * uNear * (0.1 + 0.8 * pow(clamp(dot(n, normalize(vec3(-0.35, 0.8, 0.5))), 0.0, 1.0), 2.0));\n  vec3 c = shade(").replace("void main() {", "uniform float uNear;\nvoid main() {");
    return base;
  }
}

/** The dark a thing leaves where it stands. */
const footShadow = (wide: number, deep: number): Mesh => {
  const shade = stuff({ clear: true, surface: "" });
  shade.fragmentShader = `varying vec2 vUv;\nvoid main() { float r = length((vUv - 0.5) * 2.0); gl_FragColor = vec4(0.0, 0.0, 0.0, 0.72 * smoothstep(1.0, 0.1, r)); }`;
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

  be({ stir, near, open }: Mood): void {
    this.warmth.near.value = near;
    this.flap.rotation.x = -(0.05 + wave(stir) * 0.55 + open * 2.7);
    this.seal.visible = open < 0.02;
    this.lean.rotation.z = 0.05 + Math.sin(stir * Math.PI * 4) * 0.03 * wave(stir);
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

  be({ stir, near, open }: Mood): void {
    this.warmth.near.value = near;
    this.letters.forEach((letter, i) => {
      const own = i === 3 ? wave(stir) : i === 0 ? 0.35 * wave(stir * 1.4) : 0;
      letter.position.y = this.rest[i]!.y + own * 0.16 + open * 0.3 * (1 + (i % 3) * 0.3);
      letter.rotation.z = this.rest[i]!.z * (1 - 0.6 * own);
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
    const book = new Group();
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
    far.position.set(0, 0.17, 0.02);
    far.scale.z = 0.7;
    this.group.add(near, far, book, footShadow(1.1, 0.9));
  }

  set hasRibbon(has: boolean) {
    this.ribbon.visible = has;
  }

  be({ stir, near, open }: Mood): void {
    this.warmth.near.value = near;
    this.leaf.rotation.z = wave(stir) * 0.75 + smooth(open) * 3.0;
  }
}

/** 108 beads and one more, lying in loose rounds. */
export class Mala implements Thing {
  readonly group = new Group();
  private readonly warmth = new Warmth();
  private readonly beads: InstancedMesh;
  private readonly place = new Matrix4();
  private static readonly MANY = 108;

  constructor() {
    const seed = this.warmth.of(`
  vec3 d = normalize(vOwn);
  float cuts = noise3(d * 5.0 + 3.0) * 0.6 + abs(sin(atan(d.x, d.z) * 2.5)) * 0.4;
  albedo = vec3(0.24, 0.085, 0.03) * (0.4 + 0.95 * cuts);
  n = bumped(n, cuts, 0.0016);
  gloss = 0.3;`);
    this.beads = new InstancedMesh(new SphereGeometry(0.031, 12, 9), seed, Mala.MANY);
    this.beads.frustumCulled = false;
    const guru = new Mesh(new SphereGeometry(0.052, 16, 12), seed);
    guru.position.set(0.17, 0.055, 0.37);
    const tassel = new Mesh(
      new CylinderGeometry(0.014, 0.052, 0.2, 14, 5, true).rotateX(-Math.PI / 2 + 0.16).translate(0.2, 0.024, 0.52),
      this.warmth.of("albedo = vec3(0.6, 0.2, 0.05) * (0.45 + 0.75 * noise(vec2(vUv.x * 60.0, vUv.y * 3.0))); gloss = 0.12;", { bothSides: true }),
    );
    this.group.add(this.beads, guru, tassel, footShadow(1.1, 0.95));
    this.lay(0);
  }

  /** The rounds lie over each other, and `run` is how far a ripple has gone along them. */
  private lay(run: number): void {
    for (let i = 0; i < Mala.MANY; i += 1) {
      const t = i / Mala.MANY;
      const turn = t * Math.PI * 2 * 3 + 1.1;
      const round = Math.floor(t * 3);
      const wide = 0.33 - 0.045 * Math.sin(turn * 0.5 + 0.6) + 0.025 * Math.sin(turn * 2 + round);
      const lift = run > 0 ? 0.1 * Math.exp(-(((t - run) / 0.05) ** 2)) : 0;
      this.place.makeTranslation(
        Math.cos(turn) * wide * 1.12 + 0.05 * Math.sin(round * 2.2),
        0.032 + round * 0.03 + 0.012 * Math.sin(turn * 3) + lift,
        Math.sin(turn) * wide * 0.78 + 0.03 * Math.cos(round * 1.7) + 0.02,
      );
      this.beads.setMatrixAt(i, this.place);
    }
    this.beads.instanceMatrix.needsUpdate = true;
  }

  private laid = -1;
  be({ stir, near, open }: Mood): void {
    this.warmth.near.value = near;
    const run = open || stir;
    if (run === this.laid) return;
    this.laid = run;
    this.lay(run);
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
    const inside = this.warmth.of("albedo = vec3(0.3, 0.1, 0.05); glows += mix(FIRE, CORE, 0.4) * uInside * 1.6;", { uniforms: { uInside: this.glow }, alsoSurface: "uniform float uInside;" });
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

  be({ stir, near, open }: Mood): void {
    this.warmth.near.value = near;
    const lifted = Math.max(wave(stir) * 0.16, near * 0.1, smooth(open) * 1.5);
    this.lid.rotation.x = -lifted;
    this.glow.value = Math.min(1, lifted * 6);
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

/** A conch on a small brass ring. Hold it to an ear. */
export class Conch implements Thing {
  readonly group = new Group();
  private readonly warmth = new Warmth();
  private readonly shell: Mesh;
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
  n = bumped(n, bands, 0.0012);`,
        { bothSides: true },
      ),
    );
    this.shell.scale.setScalar(0.78);
    this.shell.position.set(-0.3, 0.3, 0.02);
    const ring = new Mesh(new TorusGeometry(0.22, 0.028, 10, 36).rotateX(Math.PI / 2), this.warmth.brass());
    ring.position.set(0.03, 0.05, 0);
    this.group.add(this.shell, ring, footShadow(1.05, 0.7));
  }

  be({ stir, near, open }: Mood): void {
    this.warmth.near.value = near;
    this.shell.quaternion.copy(this.still);
    this.shell.rotateX(Math.sin(stir * Math.PI * 6) * 0.07 * wave(stir) + 0.05 * Math.sin(open * 40) * wave(open));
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
      { uniforms: { uStar: this.star }, alsoSurface: `uniform float uStar;\n${eyeLight}` },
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

  be({ stir, near, open }: Mood): void {
    this.warmth.near.value = near;
    this.star.value = Math.max(0.05, 0.75 * wave(stir), 0.6 * near, open);
    this.head.rotation.y = 0.12 * Math.sin(stir * Math.PI * 2);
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

/** A stick of incense in its cup. `height` is how much of a whole one stands there. */
export class Stick implements Thing {
  readonly group = new Group();
  private readonly warmth = new Warmth();
  private readonly stick: Mesh;
  private readonly ember: Mesh;

  constructor() {
    const cup = new Mesh(turned([[0, 0], [0.13, 0], [0.14, 0.02], [0.07, 0.05], [0.06, 0.08], [0.15, 0.12], [0.18, 0.2], [0.165, 0.2], [0.13, 0.14], [0, 0.13]]), this.warmth.brass());
    this.stick = new Mesh(
      new CylinderGeometry(0.011, 0.011, 1, 8).translate(0, 0.5, 0),
      this.warmth.of("float bare = smoothstep(0.1, 0.07, vUv.y); albedo = mix(vec3(0.1, 0.055, 0.035) * (0.6 + 0.8 * noise3(vAt * 400.0)), vec3(0.42, 0.24, 0.1), bare);"),
    );
    this.ember = new Mesh(new SphereGeometry(0.019, 12, 10), stuff({ surface: "albedo = vec3(0.1); glows = mix(EMBER * 5.0, FIRE * 4.0, 0.3 + 0.3 * sin(uTime * 1.9)) * (0.7 + 0.3 * noise(vec2(uTime * 2.0, 4.0)));" }));
    this.group.add(cup, this.stick, this.ember, footShadow(0.5, 0.4));
  }

  stand(tall: number, leans: number): void {
    this.stick.scale.set(1, Math.max(0.02, tall), 1);
    this.stick.rotation.z = -Math.atan(leans);
    this.stick.position.y = 0.06;
    this.ember.position.set(Math.sin(Math.atan(leans)) * tall, 0.06 + tall, 0);
  }

  set burns(burns: boolean) {
    this.ember.visible = burns;
  }

  be({ near }: Mood): void {
    this.warmth.near.value = near;
  }
}
