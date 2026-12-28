import { type Blowing, type Point, Rope } from "@yogananda/core";
import { gray, seeded } from "../scenes/drawing.ts";

type Ink = CanvasRenderingContext2D;
type Bloom = (ink: Ink, x: number, y: number, r: number, along: number, random: () => number) => void;

const petal = (ink: Ink, x: number, y: number, long: number, wide: number, turn: number, tone: number): void => {
  ink.fillStyle = gray(tone);
  ink.beginPath();
  ink.ellipse(x, y, long, wide, turn, 0, Math.PI * 2);
  ink.fill();
};

/** Light falls from the upper left, so petals on that side are paler. */
const lit = (turn: number) => 0.14 * Math.cos(turn + (3 * Math.PI) / 4);

/** One petal lying over its own shadow, so that each stands apart from the next. */
const lifted = (ink: Ink, x: number, y: number, long: number, wide: number, turn: number, tone: number): void => {
  petal(ink, x + long * 0.1, y + long * 0.16, long * 1.06, wide * 1.14, turn, tone * 0.32);
  petal(ink, x, y, long, wide, turn, tone);
  petal(ink, x + Math.cos(turn) * long * 0.42, y + Math.sin(turn) * long * 0.42, long * 0.5, wide * 0.6, turn, Math.min(1, tone * 1.28));
};

/** A full head of small frilled petals, ring inside ring. */
const marigold: Bloom = (ink, x, y, r, _, random) => {
  petal(ink, x + r * 0.08, y + r * 0.14, r * 1.05, r * 1.05, 0, 0.05);
  for (const [out, count, size, tone] of [
    [0.84, 13, 0.3, 0.5], [0.62, 11, 0.27, 0.62], [0.41, 9, 0.23, 0.72], [0.2, 6, 0.18, 0.8], [0, 1, 0.13, 0.62],
  ] as const) {
    const start = random() * 6;
    for (let i = 0; i < count; i += 1) {
      const turn = start + ((i + 0.3 * random()) / count) * Math.PI * 2;
      const shade = tone + lit(turn) + 0.22 * (random() - 0.5);
      lifted(ink, x + Math.cos(turn) * out * r, y + Math.sin(turn) * out * r, r * size, r * size * 0.66, turn, shade);
    }
  }
};

const leaf = (ink: Ink, x: number, y: number, long: number, turn: number, tone: number): void => {
  petal(ink, x + Math.cos(turn) * long, y + Math.sin(turn) * long, long, long * 0.3, turn, tone);
  ink.strokeStyle = gray(tone * 0.55);
  ink.lineWidth = Math.max(0.5, long * 0.05);
  ink.beginPath();
  ink.moveTo(x, y);
  ink.lineTo(x + Math.cos(turn) * long * 1.8, y + Math.sin(turn) * long * 1.8);
  ink.stroke();
};

const BLOOMS: Record<string, Bloom> = {
  marigold,
  rose(ink, x, y, r, along, random) {
    if (random() < 0.45) leaf(ink, x, y, r * 0.8, along + Math.PI / 2 + random(), 0.26);
    petal(ink, x + r * 0.08, y + r * 0.14, r, r, 0, 0.05);
    for (const [out, count, size, tone] of [[0.55, 5, 0.52, 0.5], [0.36, 5, 0.43, 0.6], [0.2, 4, 0.33, 0.7], [0.08, 3, 0.22, 0.78]] as const) {
      const start = random() * 6;
      for (let i = 0; i < count; i += 1) {
        const turn = start + (i / count) * Math.PI * 2;
        lifted(ink, x + Math.cos(turn) * out * r, y + Math.sin(turn) * out * r, r * size * 0.78, r * size, turn, tone + lit(turn) + 0.08 * (random() - 0.5));
      }
    }
    ink.strokeStyle = gray(0.22);
    ink.lineWidth = r * 0.06;
    ink.beginPath();
    ink.arc(x, y, r * 0.11, random() * 6, random() * 6 + 4);
    ink.stroke();
  },
  jasmine(ink, x, y, r, _, random) {
    const start = random() * 6;
    for (let i = 0; i < 6; i += 1) {
      const turn = start + (i / 6) * Math.PI * 2;
      petal(ink, x + Math.cos(turn) * r * 0.55, y + Math.sin(turn) * r * 0.55, r * 0.52, r * 0.23, turn, 0.3);
      petal(ink, x + Math.cos(turn) * r * 0.53, y + Math.sin(turn) * r * 0.53, r * 0.47, r * 0.19, turn, 0.84 + lit(turn));
    }
    petal(ink, x, y, r * 0.15, r * 0.15, 0, 0.4);
  },
  olive(ink, x, y, r, along, random) {
    for (const side of [-1, 1]) leaf(ink, x, y, r * (0.78 + 0.25 * random()), along + side * (0.55 + 0.35 * random()), 0.36 + 0.24 * random());
    if (random() < 0.34) {
      petal(ink, x + r * 0.2, y + r * 0.3, r * 0.3, r * 0.24, 1, 0.16);
      petal(ink, x + r * 0.13, y + r * 0.22, r * 0.1, r * 0.07, 1, 0.7);
    }
  },
  rhododendron(ink, x, y, r, along, random) {
    if (random() < 0.5) leaf(ink, x, y, r * 0.9, along + Math.PI / 2 + 2 * random(), 0.24);
    petal(ink, x + r * 0.08, y + r * 0.14, r * 0.95, r * 0.95, 0, 0.05);
    for (let bell = 0; bell < 7; bell += 1) {
      const around = (bell / 6) * Math.PI * 2;
      const [cx, cy] = bell < 6 ? [x + Math.cos(around) * r * 0.58, y + Math.sin(around) * r * 0.58] : [x, y];
      const start = random() * 6;
      for (let i = 0; i < 5; i += 1) {
        const turn = start + (i / 5) * Math.PI * 2;
        lifted(ink, cx + Math.cos(turn) * r * 0.2, cy + Math.sin(turn) * r * 0.2, r * 0.2, r * 0.17, turn, 0.62 + lit(around) + lit(turn));
      }
      petal(ink, cx, cy, r * 0.08, r * 0.08, 0, 0.2);
    }
  },
};

interface Flower {
  x: number;
  y: number;
  size: number;
  turn: number;
  /** Which of the painted flowers it is. */
  kind: number;
  /** How much of the lamp's light reaches it. */
  warmth: number;
}

/** Room around the picture for the flowers to swing in, as shares of its width and height. The stylesheet gives the same. */
const MARGIN = { side: 0.2, below: 0.1 };
const KINDS = 12;
const VISIBLE_PX = 0.5;
const FALLS_AT = 0.42;
const FALLS_OFTEN = 0.5;

/** A garland over the frame's shoulders and across its foot, with a short strand hanging at each side. */
function strands(width: number, height: number): { points: [number, number][]; size: number }[] {
  const size = width * 0.052;
  const loop: [number, number][] = Array.from({ length: 241 }, (_, i) => {
    const turn = Math.PI * (1 - i / 240);
    return [width * (0.5 + 0.548 * Math.cos(turn)), height * (0.41 + 0.555 * Math.sin(turn) ** 0.6)];
  });
  const side = (x: number) => ({
    points: Array.from({ length: 60 }, (_, i): [number, number] => [x + width * 0.012 * Math.sin(i / 9), height * (0.4 + 0.0037 * i)]),
    size: size * 0.72,
  });
  return [side(-width * 0.085), side(width * 1.085), { points: loop, size }];
}

function string(points: [number, number][], size: number, width: number, height: number, random: () => number): Flower[] {
  const flowers: Flower[] = [];
  let walked = size;
  for (let i = 1; i < points.length; i += 1) {
    const [x, y] = points[i]!;
    const [px, py] = points[i - 1]!;
    walked += Math.hypot(x - px, y - py);
    if (walked < size * 1.32) continue;
    walked = 0;
    const drift = () => (random() - 0.5) * size * 0.3;
    flowers.push({
      x: x + drift(),
      y: y + drift(),
      size: size * (0.92 + 0.22 * random()),
      turn: Math.atan2(y - py, x - px),
      kind: Math.floor(random() * KINDS),
      warmth: 0.3 + 0.7 * Math.max(0, 1 - Math.hypot(x - width * 1.3, y - height * 0.95) / (width * 1.35)),
    });
  }
  return flowers;
}

/** What lights a garland: the day, and the lamp beside it, each 0 to 1. */
export interface FlowerLight {
  day: number;
  lamp: number;
}

/**
 * One garland of fresh flowers, new each day. Each strand is a rope that the air moves, and it is painted again
 * only while it swings or its light changes. By daylight the flowers are silver. The lamp gives them color.
 */
export class Garland {
  private strung: { flowers: Flower[]; rope: Rope }[] = [];
  private plain = document.createElement("canvas");
  private warm = document.createElement("canvas");
  private cell = 0;
  private ratio = 1;
  private shown: FlowerLight = { day: -1, lamp: -1 };
  /** The window height it was hung in, which its ropes are measured by. */
  private high = 1;
  private painted: Point[] = [];

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly flower: string,
    private readonly seed: number,
    private readonly light: () => FlowerLight,
    private readonly shed: (x: number, y: number, pace: Point) => void,
  ) {}

  /** Strings and paints the flowers to fit the picture. */
  hang(high: number): void {
    const box = this.canvas.getBoundingClientRect();
    if (!box.width) return;
    this.high = high;
    this.ratio = Math.min(devicePixelRatio, 2);
    const width = box.width / (1 + 2 * MARGIN.side);
    const height = box.height / (1 + MARGIN.below);
    this.canvas.width = Math.round(box.width * this.ratio);
    this.canvas.height = Math.round(box.height * this.ratio);
    const random = seeded(this.seed);
    const left = MARGIN.side * width;
    this.strung = strands(width, height).map(({ points, size }, i) => {
      const flowers = string(points, size, width, height, random).map((flower) => ({ ...flower, x: flower.x + left }));
      const home = flowers.map(({ x, y }): Point => [x / high, y / high]);
      return { flowers, rope: new Rope(home, i < 2 ? [0] : [0, flowers.length - 1]) };
    });
    this.paint(width * 0.052, random);
    this.shown = { day: -1, lamp: -1 };
    this.draw();
  }

  /** Lets the air at the garland move it. */
  swing(high: number, air: (left: number, top: number) => Blowing, seconds: number): void {
    if (high !== this.high) this.hang(high);
    const box = this.canvas.getBoundingClientRect();
    const here = air(box.left, box.top);
    for (const { rope, flowers } of this.strung) {
      rope.step(here, seconds);
      flowers.forEach((_, i) => {
        const pace = rope.speed(i);
        if (pace < FALLS_AT || Math.random() > pace * FALLS_OFTEN * seconds) return;
        const [x, y] = rope.at(i);
        this.shed(x * high + box.left, y * high + box.top, here.at(x, y));
      });
    }
    const { day, lamp } = this.light();
    if (this.hasMoved() || Math.abs(day - this.shown.day) > 0.004 || Math.abs(lamp - this.shown.lamp) > 0.03) this.draw();
  }

  /** Whether any flower is far enough from where it was last painted to be seen to have moved. */
  private hasMoved(): boolean {
    let nth = 0;
    return this.strung.some(({ rope, flowers }) =>
      flowers.some((_, i) => {
        const [x, y] = rope.at(i);
        const [px, py] = this.painted[nth++] ?? [-1, -1];
        return Math.hypot(x - px, y - py) * this.high > VISIBLE_PX;
      }),
    );
  }

  /** Paints a dozen flowers once, by day and by lamplight, to be laid along the ropes. */
  private paint(size: number, random: () => number): void {
    const bloom = BLOOMS[this.flower] ?? marigold;
    this.cell = Math.ceil(size * 4.6 * this.ratio);
    const ink = (canvas: HTMLCanvasElement) => {
      canvas.width = this.cell * KINDS;
      canvas.height = this.cell;
      return canvas.getContext("2d")!;
    };
    const plain = ink(this.plain);
    for (let i = 0; i < KINDS; i += 1) {
      plain.setTransform(this.ratio, 0, 0, this.ratio, (i + 0.5) * this.cell, 0.5 * this.cell);
      bloom(plain, 0, 0, size, 0, random);
    }
    const warm = ink(this.warm);
    warm.drawImage(this.plain, 0, 0);
    warm.globalCompositeOperation = "multiply";
    warm.fillStyle = "rgb(255,142,30)";
    warm.fillRect(0, 0, this.warm.width, this.warm.height);
    warm.globalCompositeOperation = "destination-in";
    warm.drawImage(this.plain, 0, 0);
  }

  private draw(): void {
    const { high } = this;
    this.painted = this.strung.flatMap(({ rope, flowers }) => flowers.map((_, i) => rope.at(i)));
    const ink = this.canvas.getContext("2d")!;
    const { day, lamp } = this.light();
    this.shown = { day, lamp };
    ink.setTransform(1, 0, 0, 1, 0, 0);
    ink.clearRect(0, 0, this.canvas.width, this.canvas.height);
    const size = this.strung.at(-1)?.flowers[0]?.size ?? 1;
    for (const { flowers, rope } of this.strung) {
      flowers.forEach((flower, i) => {
        const [x, y] = rope.at(i);
        const [bx, by] = rope.at(Math.max(0, i - 1));
        const [ax, ay] = rope.at(Math.min(flowers.length - 1, i + 1));
        const turn = Math.atan2(ay - by, ax - bx) - (this.flower === "olive" ? 0 : flower.turn);
        const scale = (flower.size / size) * this.ratio;
        const [c, s] = [Math.cos(turn) * scale, Math.sin(turn) * scale];
        const half = this.cell / 2 / this.ratio;
        const lay = (from: HTMLCanvasElement) =>
          ink.drawImage(from, flower.kind * this.cell, 0, this.cell, this.cell, -half, -half, half * 2, half * 2);
        ink.setTransform(c, s, -s, c, x * high * this.ratio, y * high * this.ratio);
        ink.globalCompositeOperation = "source-over";
        lay(this.plain);
        ink.globalAlpha = 1 - (0.08 + 0.86 * day);
        ink.globalCompositeOperation = "source-atop";
        lay(this.shade());
        ink.globalAlpha = Math.min(1, lamp * flower.warmth * 1.9);
        ink.globalCompositeOperation = "screen";
        lay(this.warm);
        ink.globalAlpha = 1;
      });
    }
  }

  private dark: HTMLCanvasElement | undefined;

  /** The flowers' own shapes in black, laid over them as night comes. */
  private shade(): HTMLCanvasElement {
    if (this.dark?.width === this.plain.width) return this.dark;
    this.dark = document.createElement("canvas");
    this.dark.width = this.plain.width;
    this.dark.height = this.plain.height;
    const ink = this.dark.getContext("2d")!;
    ink.drawImage(this.plain, 0, 0);
    ink.globalCompositeOperation = "source-in";
    ink.fillStyle = "#000";
    ink.fillRect(0, 0, this.dark.width, this.dark.height);
    return this.dark;
  }
}
