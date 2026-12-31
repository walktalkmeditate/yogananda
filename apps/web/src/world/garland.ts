import { type Point, Rope } from "@yogananda/core";
import { Color, DynamicDrawUsage, Euler, Group, InstancedMesh, Matrix4, Quaternion, type ShaderMaterial, Vector3 } from "three";
import { room } from "../scenes/room.ts";
import { seeded } from "../scenes/drawing.ts";
import { type Bloom, BLOOMS, grown } from "./blooms.ts";
import { across, middle, type Pane, tall } from "./layout.ts";
import { stuff } from "./stuff.ts";
import { type Eye, seenAt } from "./window-camera.ts";

/** How large a flower is and how far before the picture it hangs, as shares of the picture's width. */
const [SIZE, BEFORE] = [0.054, 0.085];
const MOST = 110;
/** How far it swings goes by its size: a picture this wide, in window heights, has one that swings as far as the air takes it. */
const SWINGS_FREELY = 0.5;
/** A flower that swings faster than this now and then loses a petal, in window heights a second. */
const [FALLS_AT, FALLS_OFTEN] = [0.42, 0.5];

/** The way the strings hang, in the picture's own measure: 1 wide, with its foot at 0. A long one over the frame's shoulders, and a short one down each side. */
function strands(high: number): { points: Point[]; size: number }[] {
  const loop = Array.from({ length: 241 }, (_, i): Point => {
    const turn = Math.PI * (1 - i / 240);
    return [0.548 * Math.cos(turn), high * (0.59 - 0.555 * Math.sin(turn) ** 0.6)];
  });
  const side = (x: number) => ({
    points: Array.from({ length: 60 }, (_, i): Point => [x + 0.012 * Math.sin(i / 9), high * (0.6 - 0.0037 * i)]),
    size: SIZE * 0.72,
  });
  return [side(-0.585), side(0.585), { points: loop, size: SIZE }];
}

interface Flower {
  at: Point;
  size: number;
  turn: Quaternion;
  tint: Color;
}

function strung(points: Point[], size: number, { apart, lies = false, varied = false }: Bloom, random: () => number): Flower[] {
  const flowers: Flower[] = [];
  let walked = size;
  for (let i = 1; i < points.length; i += 1) {
    const [[x, y], [px, py]] = [points[i]!, points[i - 1]!];
    walked += Math.hypot(x - px, y - py);
    if (walked < size * apart) continue;
    walked = 0;
    const drift = () => (random() - 0.5) * size * 0.3;
    const along = Math.atan2(y - py, x - px);
    flowers.push({
      at: [x + drift(), y + drift()],
      size: size * (0.92 + 0.24 * random()),
      turn: new Quaternion().setFromEuler(new Euler(0.6 * (random() - 0.5), 0.6 * (random() - 0.5), lies ? along + 0.5 * (random() - 0.5) : random() * 6.28, "XYZ")),
      tint: new Color().setScalar(0.86 + 0.28 * random()).multiply(new Color(1, varied ? 0.8 + 0.5 * random() : 1, 1)),
    });
  }
  return flowers;
}

/** What petals are like: deep in the flower they are dark, and a flame behind them shines through. */
export const petals = (): ShaderMaterial =>
  stuff({
    bothSides: true,
    vertexColors: true,
    surface: `
    float out_ = length(vOwn.xy);
    albedo = vTint * (0.8 + 0.35 * noise3(vOwn * 9.0));
    float deep = smoothstep(-0.12, 0.42, vOwn.z + 0.12 * out_) * mix(1.0, 0.45, smoothstep(0.62, 1.0, out_));
    albedo *= mix(0.3, 1.1, deep);
    open = mix(0.2, 1.0, deep);
    sunny = deep;
    glows = silver(albedo * (mix(uHorizon, uZenith, 0.35) * 0.55 + uSunlight * 0.09)) * deep + lightThrough(albedo, n, vAt) * 0.35;`,
  });

/** A garland of fresh flowers, new each day. The air in the window moves it. */
export class Garland {
  readonly group = new Group();
  private readonly mesh: InstancedMesh;
  private strings: { flowers: Flower[]; home: Point[]; rope: Rope }[] = [];
  private hung = "";

  constructor(
    private readonly flower: string,
    private readonly seed: number,
    private readonly shed: (at: Point, pace: Point) => void,
  ) {
    this.mesh = new InstancedMesh(grown(flower, seed), petals(), MOST);
    this.mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.group.add(this.mesh);
  }

  /** Strings it around a picture. */
  hang(pane: Pane, wide: number): void {
    const as = [pane.left, pane.right, pane.top, pane.bottom, wide].map((v) => v.toFixed(4)).join();
    if (as === this.hung) return;
    this.hung = as;
    const [unit, random] = [across(pane), seeded(this.seed)];
    const bloom = BLOOMS[this.flower] ?? BLOOMS["marigold"]!;
    this.strings = strands(tall(pane) / unit).map(({ points, size }, i) => {
      const flowers = strung(points, size, bloom, random);
      /* The air is measured from the window's upper left corner, with down as more. */
      const home = flowers.map(({ at: [x, y] }): Point => [middle(pane) + x * unit + wide / 2, 0.5 - pane.bottom - y * unit]);
      flowers.forEach((one) => (one.size *= unit));
      return { flowers, home, rope: new Rope(home, i < 2 ? [0] : [0, flowers.length - 1]) };
    });
    let nth = 0;
    for (const { flowers } of this.strings) for (const { tint } of flowers) if (nth < MOST) this.mesh.setColorAt(nth++, tint);
    this.mesh.count = nth;
    this.mesh.instanceColor!.needsUpdate = true;
    this.at = unit * BEFORE;
    this.loose = Math.min(1, unit / SWINGS_FREELY);
  }

  private at = 0;
  private loose = 1;

  step(eye: Eye, wide: number, seconds: number): void {
    const blowing = room.from(0, 0);
    const [matrix, place, size] = [new Matrix4(), new Vector3(), new Vector3()];
    let nth = 0;
    for (const { rope, home, flowers } of this.strings) {
      if (seconds) rope.step(blowing, seconds);
      flowers.forEach((flower, i) => {
        if (nth >= MOST) return;
        const [[hx, hy], [mx, my]] = [home[i]!, rope.at(i)];
        const [x, y] = [hx + (mx - hx) * this.loose, hy + (my - hy) * this.loose];
        const { x: ax, y: ay } = seenAt({ x: x - wide / 2, y: 0.5 - y }, this.at, eye);
        matrix.compose(place.set(ax, ay, this.at), flower.turn, size.setScalar(flower.size));
        this.mesh.setMatrixAt(nth++, matrix);
        const pace = seconds ? rope.speed(i) : 0;
        if (pace > FALLS_AT && Math.random() < pace * FALLS_OFTEN * seconds) this.shed([x, y], blowing.at(x, y));
      });
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
