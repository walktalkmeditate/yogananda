import type { Point } from "@yogananda/core";
import { type BufferGeometry, CircleGeometry, Group, Mesh, PlaneGeometry, type ShaderMaterial } from "three";
import { DIYA, metal, oil, turned } from "./brass.ts";
import { Cloth } from "./cloth.ts";
import { light } from "./fire.ts";
import carving from "./glsl/carving.glsl?raw";
import eyeLight from "./glsl/eye.glsl?raw";
import { across, middle, type Pane, tall } from "./layout.ts";
import { archEdge, band, carvedStone, crowned, type Edge, marble, slab, underCloth } from "./stone.ts";
import { stuff } from "./stuff.ts";
import { type Eye, seenAt } from "./window-camera.ts";

/** The carved frame's width, as a share of its picture's, and how far the lamps stand before the pictures. */
export const FRAME = 0.105;
/** How large the carved eye over the altar is, in widths of the middle picture. */
export const EYE = 0.15;
export const LAMPS_AT = 0.075;
/** The step the pictures stand on ends here, and the one for their lamps here. */
const [UPPER, LOWER] = [0.012, 0.15];
/** Whatever lies farthest back on the ledge stands this far before the pictures. */
const FARTHEST_BACK = 0.21;
/** The ledge goes this far behind the pictures, out of sight under their step. Any farther, and a high eye sees it over the step, before the land. */
const LEDGE_BEHIND = 0.05;

const PICTURE_TALL = 14 / 11;
/** When the rays are painted: after every land and its mist, or a mountain would cut them off, and before the rain. */
const BEFORE_THE_LAND = 5;

/** Rays behind a picture, brightest for whoever speaks today. */
const GLORY = `uniform float uShine;
void main() {
  vec2 p = vec2((vUv.x - 0.5) * 3.6, (vUv.y - 0.5) * 3.2);
  float out_ = max(0.0, (p.y > 0.0 ? length(p) : max(abs(p.x), length(p * vec2(1.0, 0.75)))) - 0.52);
  float turn = atan(p.x, p.y) * 30.0 / PI;
  float thin = pow(abs(cos(turn * PI)), 30.0);
  float broad = pow(abs(cos((turn * 0.5 + 0.25) * PI)), 9.0);
  float up = smoothstep(-0.55, 0.35, p.y);
  float breath = 0.8 + 0.2 * sin(uTime * 0.5712);
  float rays = (thin * exp(-out_ * 3.2) + broad * 0.45 * exp(-out_ * 2.3)) * up;
  float halo = 0.5 * exp(-out_ * 5.0) * (0.3 + 0.7 * up);
  float ends = smoothstep(0.0, 0.25, 0.5 - abs(vUv.x - 0.5)) * smoothstep(0.0, 0.2, 0.5 - abs(vUv.y - 0.5));
  gl_FragColor = vec4(mix(EMBER, FIRE, 0.75) * (rays * 0.55 + halo * 0.5) * breath * uShine * ends * mix(0.45, 0.8, uLamps), 1.0);
}`;

/** One picture's frame, the light behind it, and the plinth it stands on. */
export class Shrine {
  readonly group = new Group();
  private readonly glory: Mesh<PlaneGeometry, ShaderMaterial>;

  constructor(stone: ShaderMaterial, plain: ShaderMaterial) {
    const frame = new Mesh(band(archEdge(1, PICTURE_TALL), crowned(FRAME), FRAME), stone);
    const foot = new Mesh(slab(), plain);
    foot.scale.set(1 + FRAME * 2.7, FRAME * 0.62, FRAME * 1.6);
    foot.position.set(0, -FRAME * 0.62, FRAME * 0.95);
    this.glory = new Mesh(new PlaneGeometry(3.6, 3.2), light(GLORY, { uShine: { value: 0 } }));
    this.glory.position.set(0, PICTURE_TALL - 0.5, -0.09);
    this.glory.renderOrder = BEFORE_THE_LAND;
    this.group.add(frame, foot, this.glory);
  }

  set shine(shine: number) {
    this.glory.material.uniforms["uShine"]!.value = shine;
  }

  stand(pane: Pane): void {
    this.group.scale.setScalar(across(pane));
    this.group.position.set(middle(pane), pane.bottom, 0);
  }
}

/** How the great arch runs: up a pillar on each side, over a shoulder, and to a point. */
function greatArch(half: number, foot: number, spring: number, crown: number): Edge[] {
  const right: [number, number][] = [];
  for (let i = 0; i <= 6; i += 1) right.push([half, foot + ((spring - foot) * i) / 6]);
  const rise = crown - spring;
  const [a, b, c, d]: [number, number][] = [[half, spring], [half, spring + rise * 0.5], [half * 0.36, crown - rise * 0.33], [0, crown]] as never;
  for (let i = 1; i <= 34; i += 1) {
    const t = i / 34;
    const u = 1 - t;
    const at = (k: 0 | 1) => u ** 3 * a![k] + 3 * u * u * t * b![k] + 3 * u * t * t * c![k] + t ** 3 * d![k];
    right.push([at(0), at(1)]);
  }
  const points = [...right.map(([x, y]): [number, number] => [-x, y]), ...right.slice(0, -1).reverse()];
  let along = 0;
  const lengths = points.map(([x, y], i) => (along += i ? Math.hypot(x - points[i - 1]![0], y - points[i - 1]![1]) : 0));
  const top = lengths[right.length - 1]!;
  return points.map((at, i): Edge => {
    const before = points[Math.max(0, i - 1)]!;
    const after = points[Math.min(points.length - 1, i + 1)]!;
    const long = Math.hypot(after[0] - before[0], after[1] - before[1]);
    return { at, out: [-(after[1] - before[1]) / long, (after[0] - before[0]) / long], along: lengths[i]! - top };
  });
}

/** The spiritual eye, carved over the altar and asleep until someone sits. */
export const carvedEye = () =>
  stuff({
    also: [carving, eyeLight, `float eyeRelief(vec2 p) {
  float r = length(p);
  return max(exp(-sq((r - 1.0) / 0.11)), max(0.55 * smoothstep(0.03, -0.03, star(p, 0.46)), 0.35 * exp(-sq((r - 0.78) / 0.04))));
}`],
    surface: `
  vec2 p = vOwn.xy * 1.35;
  float e = 0.04;
  float h = eyeRelief(p);
  n = normalize(vec3(-(eyeRelief(p + vec2(e, 0.0)) - h) / e * 0.3, -(eyeRelief(p + vec2(0.0, e)) - h) / e * 0.3, 1.0));
  float grain = grainOf(vAt * 1.6);
  albedo = vec3(0.27, 0.24, 0.21) * (0.3 + 0.9 * grain) * (0.45 + 0.75 * h);
  glows = mix(EMBER, FIRE, 0.75) * h * 0.09 * (0.7 + 0.3 * sin(uTime * 0.5712)) * uLamps;`,
  });

/** Everything of stone and brass on an altar, set out to fit the page. */
export interface Standing {
  pictures: Pane[];
  lamps: Pane[];
  /** The front of the ledge, below its edge, and the highest place on the page where something on it has its foot. */
  front: Pane;
  highestFoot: number;
  wide: number;
}

export class AltarOfFive {
  readonly group = new Group();
  readonly shrines: Shrine[];
  private readonly vessels: Mesh[];
  private readonly pools: Mesh[];
  private readonly stone = carvedStone();
  private readonly plain = marble();
  readonly cloth: Cloth;
  private arch: Mesh | undefined;
  private readonly eye = new Mesh(new CircleGeometry(1, 48), carvedEye());
  private readonly ledge = new Mesh(slab(), underCloth());
  private readonly steps: Mesh<BufferGeometry, ShaderMaterial>[] = [];

  constructor(many: number, cloth: string) {
    this.cloth = new Cloth(cloth);
    this.shrines = Array.from({ length: many }, () => new Shrine(this.stone, this.plain));
    const brass = metal();
    const shine = oil();
    this.vessels = Array.from({ length: many }, () => new Mesh(turned(DIYA), brass));
    this.pools = this.vessels.map(() => new Mesh(new CircleGeometry(0.4, 32).rotateX(-Math.PI / 2), shine));
    this.group.add(...this.shrines.map(({ group }) => group), ...this.vessels, ...this.pools, this.ledge, this.cloth.mesh, this.eye);
  }

  /** How high the top of the ledge is, for whatever lies on it. */
  ledgeTop = -0.4;
  /** How high the lowest lamps stand. */
  lampFloor = -0.3;
  /** The line of the great arch, from one pillar's shoulder over the crown to the other's. */
  overhead: Point[] = [];
  /** How high the undersides of the steps are. */
  private feet: number[] = [];

  /** Where something can be hung over a place on the steps: from under the next row of pictures, or from the great arch. */
  hookOver(x: number, foot: number): { y: number; z: number } {
    const under = this.feet.filter((y) => y > foot + 0.01);
    if (under.length) return { y: Math.min(...under), z: LOWER * 0.6 };
    const next = this.overhead.findIndex(([at]) => at > x);
    const [from, to] = [this.overhead[next - 1], this.overhead[next]];
    if (!from || !to) return { y: this.overhead[0]?.[1] ?? foot, z: 0 };
    return { y: from[1] + ((to[1] - from[1]) * (x - from[0])) / (to[0] - from[0]), z: 0 };
  }

  setOut({ pictures, lamps, front, highestFoot, wide }: Standing, eye: Eye): void {
    pictures.forEach((pane, i) => this.shrines[i]!.stand(pane));
    lamps.forEach((pane, i) => {
      const size = tall(pane) * 0.72;
      const at = seenAt({ x: middle(pane), y: pane.bottom + tall(pane) * 0.24 }, LAMPS_AT, eye);
      for (const part of [this.vessels[i]!, this.pools[i]!]) {
        part.position.set(at.x, at.y, LAMPS_AT);
        part.scale.setScalar(size * 0.86);
      }
      this.pools[i]!.position.y -= size * 0.03;
    });
    const center = pictures.reduce((widest, one) => (across(one) > across(widest) ? one : widest));
    const unit = across(center);
    const reach = Math.max(...pictures.map(({ right }) => right));
    const half = Math.min(reach + unit * 0.34, wide / 2 - unit * 0.12);
    const crown = Math.min(center.top + unit * 0.78, 0.5 - unit * 0.16);
    const spring = Math.min(crown - unit * 0.55, Math.max(...pictures.map(({ top }) => top)) - unit * 0.34);
    this.ledgeTop = seenAt({ x: 0, y: highestFoot }, FARTHEST_BACK, eye).y;
    const edge = eye.far * (1 - (this.ledgeTop - eye.y) / (front.top - eye.y));
    if (this.arch) {
      this.group.remove(this.arch);
      this.arch.geometry.dispose();
    }
    const thick = unit * 0.125;
    const line = greatArch(half, this.ledgeTop, spring, crown);
    this.overhead = line.filter(({ at: [, y] }) => y >= spring).map(({ at }) => at);
    this.arch = new Mesh(band(line, crowned(thick), thick), this.stone);
    this.arch.position.z = -0.02;
    this.group.add(this.arch);
    this.eye.position.set(0, center.top + unit * 0.42, 0.004);
    this.eye.scale.setScalar(unit * EYE);

    this.ledge.scale.set(wide + 1, 0.5, edge + LEDGE_BEHIND);
    this.ledge.position.set(0, this.ledgeTop - 0.503, edge - 0.012);
    this.cloth.lay({ wide, top: this.ledgeTop, edge, back: 0, low: seenAt({ x: 0, y: front.bottom + 0.006 }, edge, eye).y, seenAt: 0.5 - front.bottom });

    /* Each row of pictures has a step under it, and in front of that one for their lamps. */
    const rows = [...new Set(pictures.map(({ bottom }) => bottom.toFixed(3)))].map(Number).sort((a, b) => b - a);
    const steps = rows.flatMap((bottom, i) => {
      const lampsHere = lamps.filter((_, j) => Math.abs(pictures[j]!.bottom - bottom) < 0.002);
      const top = bottom - unit * FRAME * 0.6;
      const floor = seenAt({ x: 0, y: Math.min(...lampsHere.map((one) => one.bottom)) }, LAMPS_AT, eye).y;
      this.lampFloor = floor;
      const foot = i === rows.length - 1 ? this.ledgeTop : floor - unit * 0.09;
      return [
        { top, foot: floor - 0.01, before: UPPER },
        { top: floor, foot, before: LOWER },
      ];
    });
    this.feet = steps.filter((_, i) => i % 2).map(({ foot }) => foot);
    while (this.steps.length < steps.length) {
      const step = new Mesh(slab(), marble({ plants: this.steps.length % 2 === 0 }));
      this.steps.push(step);
      this.group.add(step);
    }
    this.steps.forEach((step, i) => {
      const at = steps[i];
      step.visible = at !== undefined;
      if (!at) return;
      step.material.uniforms["uTall"]!.value = at.top - at.foot;
      step.material.uniforms["uUpper"]!.value = at.top;
      step.scale.set(half * 2 + (i % 2 ? thick : 0), at.top - at.foot, i % 2 ? 0.2 : 0.06);
      step.position.set(0, at.foot, at.before);
    });
  }
}
