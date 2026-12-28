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

interface Strand {
  points: [number, number][];
  size: number;
}

/** A garland over the frame's shoulders and across its foot, with a short strand hanging at each side. */
function strands(width: number, height: number): Strand[] {
  const size = width * 0.052;
  const loop: [number, number][] = Array.from({ length: 241 }, (_, i) => {
    const turn = Math.PI * (1 - i / 240);
    return [width * (0.5 + 0.548 * Math.cos(turn)), height * (0.41 + 0.555 * Math.sin(turn) ** 0.6)];
  });
  const side = (x: number): Strand => ({
    points: Array.from({ length: 60 }, (_, i) => [x + width * 0.012 * Math.sin(i / 9), height * (0.4 + 0.0037 * i)]),
    size: size * 0.72,
  });
  return [side(-width * 0.085), side(width * 1.085), { points: loop, size }];
}

function drawFlowers(ink: Ink, flower: string, width: number, height: number, seed: number): void {
  const random = seeded(seed);
  const bloom = BLOOMS[flower] ?? BLOOMS["marigold"]!;
  for (const { points, size } of strands(width, height)) {
    let walked = 0;
    for (let i = 1; i < points.length; i += 1) {
      const [x, y] = points[i]!;
      const [px, py] = points[i - 1]!;
      walked += Math.hypot(x - px, y - py);
      if (walked < size * 1.32) continue;
      walked = 0;
      const drift = () => (random() - 0.5) * size * 0.3;
      bloom(ink, x + drift(), y + drift(), size * (0.92 + 0.22 * random()), Math.atan2(y - py, x - px), random);
    }
  }
  for (let i = 0; i < 9; i += 1) {
    petal(ink, width * (-0.1 + 1.3 * random()), height * (1.035 + 0.035 * random()), width * 0.013, width * 0.007, random() * 3, 0.45 + 0.4 * random());
  }
}

/** Room around the picture for the flowers, as shares of its width and height. The stylesheet gives the same. */
const MARGIN = { side: 0.2, below: 0.1 };

/**
 * Fresh flowers for the day. `plain` is how they look by daylight, and `warm` is what the lamp beside them adds,
 * since only fire has color here.
 */
export function hangGarland(plain: HTMLCanvasElement, warm: HTMLCanvasElement, flower: string, seed: number): void {
  const ratio = Math.min(devicePixelRatio, 2);
  const box = plain.getBoundingClientRect();
  if (!box.width) return;
  const width = box.width / (1 + 2 * MARGIN.side);
  const height = box.height / (1 + MARGIN.below);
  const paint = (canvas: HTMLCanvasElement): Ink => {
    canvas.width = Math.round(box.width * ratio);
    canvas.height = Math.round(box.height * ratio);
    const ink = canvas.getContext("2d")!;
    ink.setTransform(ratio, 0, 0, ratio, MARGIN.side * width * ratio, 0);
    drawFlowers(ink, flower, width, height, seed);
    return ink;
  };
  paint(plain);
  const ink = paint(warm);
  const glow = ink.createRadialGradient(width * 1.3, height * 0.95, 0, width * 1.3, height * 0.95, width * 1.35);
  glow.addColorStop(0, "rgb(255,178,78)");
  glow.addColorStop(0.4, "rgb(248,134,36)");
  glow.addColorStop(1, "rgb(128,52,10)");
  ink.globalCompositeOperation = "multiply";
  ink.fillStyle = glow;
  ink.fillRect(-width, 0, width * 3, height * 2);
  ink.globalCompositeOperation = "destination-in";
  ink.setTransform(1, 0, 0, 1, 0, 0);
  ink.drawImage(plain, 0, 0);
}
