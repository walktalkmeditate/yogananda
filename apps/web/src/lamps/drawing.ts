export interface Lamp {
  /** Where the wick is, in the canvas's own CSS pixels. */
  x: number;
  y: number;
  size: number;
  /** How far it has been lit, 0 to 1. */
  light: number;
  lean: number;
  height: number;
  /** How much light it gives, about 1, and a wisp on its way up from its tip, 0 to 1. */
  glow: number;
  wisp: number;
  /** Whether the visitor saved this day's line. A saved day has a marigold beside its lamp. */
  saved: boolean;
}

const FLAME = { wide: 9, high: 25 };
const SCALE = 4;

function sprite(wide: number, high: number, paint: (brush: CanvasRenderingContext2D) => void): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = wide * SCALE;
  canvas.height = high * SCALE;
  const brush = canvas.getContext("2d")!;
  brush.scale(SCALE, SCALE);
  paint(brush);
  return canvas;
}

const flame = sprite(FLAME.wide, FLAME.high, (brush) => {
  const [mid, low] = [FLAME.wide / 2, FLAME.high];
  for (const [part, colors] of [
    [1, ["#d95f12", "#f39a35", "#ffc864"]],
    [0.62, ["#ffb347", "#ffe08d", "#fff6d8"]],
  ] as const) {
    const [half, tall] = [(FLAME.wide / 2 - 0.5) * part, (low - 1) * part];
    const paint = brush.createLinearGradient(0, low - tall, 0, low);
    colors.forEach((color, i) => paint.addColorStop(i / 2, color));
    brush.fillStyle = paint;
    brush.beginPath();
    brush.moveTo(mid, low - tall);
    brush.bezierCurveTo(mid + half * 0.5, low - tall * 0.66, mid + half, low - tall * 0.45, mid + half, low - tall * 0.24);
    brush.bezierCurveTo(mid + half, low - tall * 0.05, mid + half * 0.5, low, mid, low);
    brush.bezierCurveTo(mid - half * 0.5, low, mid - half, low - tall * 0.05, mid - half, low - tall * 0.24);
    brush.bezierCurveTo(mid - half, low - tall * 0.45, mid - half * 0.5, low - tall * 0.66, mid, low - tall);
    brush.fill();
  }
});

const glow = sprite(32, 32, (brush) => {
  const paint = brush.createRadialGradient(16, 16, 0, 16, 16, 16);
  for (const [at, strength] of [[0, 0.5], [0.25, 0.26], [0.6, 0.07], [1, 0]] as const) paint.addColorStop(at, `rgb(242 150 62 / ${strength})`);
  brush.fillStyle = paint;
  brush.fillRect(0, 0, 32, 32);
});

const bowl = (color: string, rim: string) =>
  sprite(24, 11, (brush) => {
    brush.fillStyle = color;
    brush.beginPath();
    brush.moveTo(1, 3);
    brush.bezierCurveTo(3, 9.5, 8, 10.5, 12, 10.5);
    brush.bezierCurveTo(16, 10.5, 21, 9.5, 23, 3);
    brush.fill();
    brush.fillStyle = rim;
    brush.beginPath();
    brush.ellipse(12, 3, 11, 2.1, 0, 0, Math.PI * 2);
    brush.fill();
  });
const [warm, cold] = [bowl("#5a3216", "#a8622a"), bowl("#38312c", "#6d635a")];

const marigold = sprite(12, 12, (brush) => {
  for (const [ring, petals, color] of [[4.1, 9, "#c96a14"], [2.6, 7, "#ec922a"], [0.9, 4, "#ffc05a"]] as const) {
    brush.fillStyle = color;
    for (let i = 0; i < petals; i += 1) {
      const turn = (i / petals) * Math.PI * 2;
      brush.beginPath();
      brush.arc(6 + Math.cos(turn) * ring, 6 + Math.sin(turn) * ring, 1.75, 0, Math.PI * 2);
      brush.fill();
    }
  }
});

export function draw(canvas: HTMLCanvasElement, wide: number, lamps: Lamp[]): void {
  const brush = canvas.getContext("2d")!;
  const sharp = canvas.width / wide;
  brush.setTransform(sharp, 0, 0, sharp, 0, 0);
  brush.clearRect(0, 0, canvas.width, canvas.height);

  brush.globalCompositeOperation = "lighter";
  for (const { x, y, size, light, glow: bright } of lamps) {
    if (!light) continue;
    const reach = 30 * size;
    brush.globalAlpha = Math.min(1, light * bright);
    brush.drawImage(glow, x - reach, y - 12 * size - reach, reach * 2, reach * 2);
    brush.drawImage(glow, x - reach * 1.25, y + 8 * size - reach * 0.34, reach * 2.5, reach * 0.68);
  }
  brush.globalCompositeOperation = "source-over";
  brush.globalAlpha = 1;

  for (const { x, y, size, light, lean, height, wisp, saved } of lamps) {
    brush.drawImage(light > 0.5 ? warm : cold, x - 12 * size, y - 3 * size, 24 * size, 11 * size);
    if (saved) brush.drawImage(marigold, x + 7 * size, y - 7 * size, 13, 13);
    if (!light) continue;
    const [across, up] = [FLAME.wide * size, FLAME.high * size * height * light];
    brush.setTransform(sharp, 0, -lean * 0.55 * sharp, sharp, x * sharp, (y - size) * sharp);
    brush.drawImage(flame, -across / 2, -up, across, up);
    if (wisp) {
      const left = 1 - wisp;
      const [wide, high] = [across * 0.3 * (0.4 + 0.6 * left), up * 0.24 * (0.4 + 0.6 * left)];
      brush.globalAlpha = left * left * light;
      brush.drawImage(flame, -wide / 2, -up * (1.02 + 0.5 * wisp) - high / 2, wide, high);
      brush.globalAlpha = 1;
    }
    brush.setTransform(sharp, 0, 0, sharp, 0, 0);
  }
}
