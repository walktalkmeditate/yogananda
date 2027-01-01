import { blank } from "../scenes/drawing.ts";

type Curve = [fromX: number, fromY: number, toX: number, toY: number, x: number, y: number];

/** From the crown of the head, which is this high over the heart, around one side to the lap. */
const CROWN = 1.11;
const OUTLINE: Curve[] = [
  [0.118, 1.11, 0.176, 1.02, 0.172, 0.875],
  [0.168, 0.765, 0.128, 0.69, 0.09, 0.645],
  [0.08, 0.605, 0.084, 0.57, 0.108, 0.542],
  [0.18, 0.49, 0.33, 0.475, 0.415, 0.42],
  [0.5, 0.362, 0.528, 0.24, 0.542, 0.09],
  [0.556, -0.06, 0.598, -0.17, 0.606, -0.28],
  [0.612, -0.36, 0.622, -0.4, 0.66, -0.425],
  [0.8, -0.485, 0.95, -0.56, 1.03, -0.68],
  [1.085, -0.775, 1.045, -0.885, 0.9, -0.915],
  [0.72, -0.945, 0.5, -0.925, 0.33, -0.952],
  [0.2, -0.972, 0.08, -0.955, 0, -0.935],
];
/** What is seen between an arm and the side. */
const BETWEEN: Curve[] = [
  [0.425, -0.1, 0.462, -0.19, 0.462, -0.285],
  [0.43, -0.335, 0.385, -0.345, 0.36, -0.33],
  [0.34, -0.2, 0.362, -0.09, 0.392, 0.02],
];
/** How the arms and the legs are folded. */
const FOLDS: [x: number, y: number, curve: Curve][] = [
  [0.6, -0.3, [0.5, -0.5, 0.25, -0.56, -0.08, -0.545]],
  [0.46, -0.33, [0.36, -0.42, 0.2, -0.46, 0, -0.455]],
  [0.98, -0.8, [0.66, -0.9, 0.2, -0.86, -0.42, -0.68]],
  [0.14, -0.6, [0.34, -0.585, 0.56, -0.6, 0.78, -0.7]],
];

/** How far the drawing reaches to each side of the heart, and its size in pixels. */
export const REACH = 2;
export const SIDE = 640;

function pen(): CanvasRenderingContext2D {
  const ink = blank(SIDE, SIDE).getContext("2d", { willReadFrequently: true })!;
  ink.setTransform(SIDE / 2 / REACH, 0, 0, -SIDE / 2 / REACH, SIDE / 2, SIDE / 2);
  return ink;
}

/** Somebody who sits, filled in. It could be anyone, so there is no face. */
export function figure(): HTMLCanvasElement {
  const ink = pen();
  const mirrored = [...OUTLINE.entries()].reverse().map(([i, [a, b, c, d]]): Curve => {
    const [x, y] = i ? OUTLINE[i - 1]!.slice(4) as [number, number] : [0, CROWN];
    return [-c, d, -a, b, -x, y];
  });
  ink.beginPath();
  ink.moveTo(0, CROWN);
  for (const curve of [...OUTLINE, ...mirrored]) ink.bezierCurveTo(...curve);
  for (const side of [-1, 1]) {
    ink.moveTo(side * 0.392, 0.02);
    for (const [a, b, c, d, x, y] of BETWEEN) ink.bezierCurveTo(side * a, b, side * c, d, side * x, y);
  }
  ink.fill("evenodd");
  return ink.canvas;
}

/** The folds as soft lines that fade toward their ends. */
export function folds(): HTMLCanvasElement {
  const ink = pen();
  ink.fillRect(-REACH, -REACH, 2 * REACH, 2 * REACH);
  ink.globalCompositeOperation = "lighter";
  const steps = 36;
  const on = (x: number, y: number, [a, b, c, d, e, f]: Curve, t: number): [number, number] => {
    const u = 1 - t;
    const at = (p: number, q: number, r: number, s: number): number => u ** 3 * p + 3 * u * u * t * q + 3 * u * t * t * r + t ** 3 * s;
    return [at(x, a, c, e), at(y, b, d, f)];
  };
  for (const [wide, light] of [[0.009, 0.5], [0.024, 0.24], [0.07, 0.12], [0.17, 0.06]] as const)
    for (const side of [-1, 1])
      for (const [x, y, curve] of FOLDS)
        for (let i = 0; i < steps; i += 1) {
          const [from, to] = [on(x, y, curve, i / steps), on(x, y, curve, (i + 1) / steps)];
          ink.strokeStyle = `rgb(255 255 255 / ${light * Math.sin((Math.PI * (i + 0.5)) / steps)})`;
          ink.lineWidth = wide;
          ink.beginPath();
          ink.moveTo(side * from[0], from[1]);
          ink.lineTo(side * to[0], to[1]);
          ink.stroke();
        }
  return ink.canvas;
}

const FAR = 1e9;
/** The square of how far each place of a line is from the nearest place where there is nothing to add (Felzenszwalb and Huttenlocher, 2012). */
function alongLine(costs: Float64Array): Float64Array {
  const many = costs.length;
  const [lowest, from, found] = [new Int32Array(many), new Float64Array(many + 1), new Float64Array(many)];
  let k = 0;
  from[0] = -FAR;
  from[1] = FAR;
  const meets = (q: number, v: number): number => (costs[q]! + q * q - costs[v]! - v * v) / (2 * q - 2 * v);
  for (let q = 1; q < many; q += 1) {
    while (k > 0 && meets(q, lowest[k]!) <= from[k]!) k -= 1;
    const at = meets(q, lowest[k]!);
    k += 1;
    lowest[k] = q;
    from[k] = at;
    from[k + 1] = FAR;
  }
  k = 0;
  for (let q = 0; q < many; q += 1) {
    while (from[k + 1]! < q) k += 1;
    found[q] = (q - lowest[k]!) ** 2 + costs[lowest[k]!]!;
  }
  return found;
}
function toNearest(covered: (i: number) => number, side: number): Float64Array {
  const costs = Float64Array.from({ length: side * side }, (_, i) => (covered(i) >= 1 ? 0 : covered(i) <= 0 ? FAR : Math.max(0, 0.5 - covered(i)) ** 2));
  for (const [step, next] of [[side, 1], [1, side]] as const)
    for (let line = 0; line < side; line += 1) {
      const begin = line * next;
      alongLine(Float64Array.from({ length: side }, (_, q) => costs[begin + q * step]!)).forEach((cost, q) => (costs[begin + q * step] = cost));
    }
  return costs;
}

/** How far each place of a drawing is from its outline, in pixels, and less than nothing inside of it. `covered` has how much of each pixel is filled. The lowest row comes first. */
export function distances(covered: ArrayLike<number>, side: number): Float32Array<ArrayBuffer> {
  const [out, inside] = [toNearest((i) => covered[i]!, side), toNearest((i) => 1 - covered[i]!, side)];
  const found = new Float32Array(side * side);
  for (let y = 0; y < side; y += 1) for (let x = 0; x < side; x += 1) found[(side - 1 - y) * side + x] = Math.sqrt(out[y * side + x]!) - Math.sqrt(inside[y * side + x]!);
  return found;
}

/** The same for whoever sits, in the measure that they are drawn in. */
export function outline(): Float32Array<ArrayBuffer> {
  const { data } = figure().getContext("2d")!.getImageData(0, 0, SIDE, SIDE);
  const found = distances(Float32Array.from({ length: SIDE * SIDE }, (_, i) => data[i * 4 + 3]! / 255), SIDE);
  return found.map((far) => (far * 2 * REACH) / SIDE);
}
