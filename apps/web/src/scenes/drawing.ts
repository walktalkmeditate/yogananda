/** Small helpers the drawn parts of the scenes share. Everything is drawn in gray. */

export const gray = (tone: number, alpha = 1): string => {
  const v = Math.round(Math.min(1, Math.max(0, tone)) * 255);
  return `rgba(${v},${v},${v},${alpha})`;
};

export function seeded(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
}

/** A blank canvas, on the page or in a worker. */
export function blank(width: number, height: number): HTMLCanvasElement {
  if (typeof document === "undefined") {
    const canvas = new OffscreenCanvas(width, height);
    /* Drawn by the processor, since the graphics card is busy with the page. */
    canvas.getContext("2d", { willReadFrequently: true });
    return canvas as unknown as HTMLCanvasElement;
  }
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

export interface Sheet {
  canvas: HTMLCanvasElement;
  ink: CanvasRenderingContext2D;
}

/** A sheet of paper for part of a scene, measured in the scene's own units. */
export function sheet(x: number, y: number, width: number, height: number, scale: number, ground?: string): Sheet {
  const canvas = blank(Math.round(width * scale), Math.round(height * scale));
  const ink = canvas.getContext("2d")!;
  if (ground) {
    ink.fillStyle = ground;
    ink.fillRect(0, 0, canvas.width, canvas.height);
  }
  ink.setTransform(scale, 0, 0, scale, -x * scale, -y * scale);
  return { canvas, ink };
}

type Point = readonly [number, number];

export function shape(ink: CanvasRenderingContext2D, points: readonly Point[], fill: string | CanvasGradient): void {
  ink.fillStyle = fill;
  ink.beginPath();
  points.forEach(([x, y], i) => (i ? ink.lineTo(x, y) : ink.moveTo(x, y)));
  ink.closePath();
  ink.fill();
}

export function line(ink: CanvasRenderingContext2D, points: readonly Point[], stroke: string, width: number): void {
  ink.strokeStyle = stroke;
  ink.lineWidth = width;
  ink.lineCap = "round";
  ink.lineJoin = "round";
  ink.beginPath();
  points.forEach(([x, y], i) => (i ? ink.lineTo(x, y) : ink.moveTo(x, y)));
  ink.stroke();
}

export function fade(ink: CanvasRenderingContext2D, from: Point, to: Point, stops: readonly number[]): CanvasGradient {
  const gradient = ink.createLinearGradient(from[0], from[1], to[0], to[1]);
  stops.forEach((tone, i) => gradient.addColorStop(i / (stops.length - 1), gray(tone)));
  return gradient;
}

/** A person in a draped cloth, standing or seated on the ground. */
export function person(ink: CanvasRenderingContext2D, x: number, ground: number, tall: number, cloth: number, seated = false): void {
  const at = (dx: number, up: number): Point => [x + dx * tall, ground - up * tall];
  const skin = gray(cloth < 0.5 ? 0.2 : 0.16);
  const drape = ink.createLinearGradient(x - tall * 0.16, 0, x + tall * 0.16, 0);
  drape.addColorStop(0, gray(cloth));
  drape.addColorStop(1, gray(cloth * 0.62));
  if (seated) {
    shape(ink, [at(-0.24, 0), at(-0.27, 0.07), at(-0.13, 0.16), at(-0.12, 0.42), at(-0.05, 0.5), at(0.05, 0.5), at(0.12, 0.42), at(0.13, 0.16), at(0.27, 0.07), at(0.24, 0)], drape);
  } else {
    shape(ink, [at(-0.03, 0), at(-0.035, 0.1), at(0.035, 0.1), at(0.03, 0)], skin);
    shape(ink, [at(-0.085, 0.07), at(-0.1, 0.4), at(-0.125, 0.7), at(-0.1, 0.81), at(-0.03, 0.85), at(0.03, 0.85), at(0.1, 0.81), at(0.13, 0.68), at(0.105, 0.4), at(0.1, 0.05)], drape);
    line(ink, [at(-0.02, 0.8), at(0.05, 0.42), at(0.03, 0.08)], gray(cloth * 0.5, 0.7), tall * 0.014);
  }
  const chin = seated ? 0.51 : 0.86;
  ink.fillStyle = skin;
  ink.beginPath();
  ink.ellipse(...at(0.005, chin + 0.065), tall * 0.052, tall * 0.07, 0, 0, Math.PI * 2);
  ink.fill();
}

/** A coconut or fan palm: a leaning trunk and a head of feathered fronds. */
export function palm(ink: CanvasRenderingContext2D, x: number, ground: number, tall: number, lean: number, tone: number, random: () => number): void {
  const top: Point = [x + lean * tall, ground - tall];
  ink.strokeStyle = gray(tone * 0.7);
  ink.lineCap = "round";
  for (let i = 0; i < 14; i += 1) {
    const at = (t: number): Point => [x + lean * tall * t * t, ground - tall * t];
    ink.lineWidth = tall * (0.04 - 0.02 * (i / 14));
    ink.beginPath();
    ink.moveTo(...at(i / 14));
    ink.lineTo(...at((i + 1) / 14));
    ink.stroke();
  }
  for (let i = 0; i < 19; i += 1) {
    const reach = tall * (0.3 + 0.12 * random());
    const step = reach / 26;
    let heading = -Math.PI * (-0.1 + 1.2 * ((i + 0.8 * random()) / 18.8));
    let [x, y] = top;
    const weight = 0.055 + 0.03 * random();
    for (let leaf = 0; leaf < 26; leaf += 1) {
      const next: Point = [x + Math.cos(heading) * step, y + Math.sin(heading) * step];
      line(ink, [[x, y], next], gray(tone * 0.9), tall * 0.005);
      const long = reach * 0.2 * Math.sin(Math.PI * Math.min(1, leaf / 26 + 0.14));
      for (const side of [-1, 1]) {
        const out = heading + side * (0.75 + 0.25 * random());
        const tip: Point = [x + Math.cos(out) * long, y + Math.sin(out) * long * 0.8 + long * 0.45];
        line(ink, [[x, y], tip], gray(tone * (0.55 + 0.75 * random())), tall * 0.0034);
      }
      [x, y] = next;
      heading += weight * Math.cos(heading);
    }
  }
}

/** A weathered boulder, its top catching the light. */
export function boulder(ink: CanvasRenderingContext2D, x: number, y: number, wide: number, tone: number, random: () => number): void {
  const around: Point[] = Array.from({ length: 9 }, (_, i) => {
    const angle = (i / 9) * Math.PI * 2;
    const out = wide * (0.75 + 0.4 * random());
    return [x + Math.cos(angle) * out, y + Math.sin(angle) * out * 0.56];
  });
  shape(ink, around, fade(ink, [x, y - wide * 0.6], [x + wide * 0.25, y + wide * 0.5], [tone * 1.5, tone * 0.8, tone * 0.3]));
}
