import type { Point } from "@yogananda/core";

/** The points that divide a line into parts of about this length. */
export function tiesAlong(line: Point[], apart: number): Point[] {
  const lengths = line.slice(1).map(([x, y], i) => Math.hypot(x - line[i]![0], y - line[i]![1]));
  const whole = lengths.reduce((sum, one) => sum + one, 0);
  const many = Math.max(1, Math.round(whole / apart));
  let [walked, i] = [0, 0];
  return Array.from({ length: many + 1 }, (_, nth): Point => {
    const to = (whole * nth) / many;
    while (i < lengths.length - 1 && walked + lengths[i]! < to) walked += lengths[i++]!;
    const t = Math.min(1, (to - walked) / (lengths[i]! || 1));
    const [[ax, ay], [bx, by]] = [line[i]!, line[i + 1]!];
    return [ax + (bx - ax) * t, ay + (by - ay) * t];
  });
}

/** As much of a line as something may hang from without reaching down over a picture. It begins where the line does. */
export function untilOver(line: Point[], pictures: { left: number; right: number; top: number }[], reaches: number): Point[] {
  const covers = ([x, y]: Point): boolean =>
    pictures.some(({ left, right, top }) => {
      const [round, off] = [(right - left) / 2, x - (left + right) / 2];
      return Math.abs(off) < round && y - reaches < top - round + Math.sqrt(round ** 2 - off ** 2);
    });
  const end = line.findIndex(covers);
  return end < 0 ? line : line.slice(0, end);
}
