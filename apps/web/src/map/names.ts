export interface Box {
  left: number;
  top: number;
  wide: number;
  high: number;
}
/** A name that wants to stand beside its lamp. */
export interface Wants {
  /** Where the lamp is, in pixels. */
  x: number;
  y: number;
  wide: number;
  high: number;
  /** Those that matter more are placed first. */
  matters: number;
  /** The name stands over its lamp, for the lamp is just over the edge of the earth. */
  over?: boolean;
}
export type Side = "right" | "left" | "under" | "over";

/** From a lamp's middle to its name, and between two names. */
const [OFF, FREE] = [13, 3];
/** What no name may cover of a lamp. */
const LAMP = 7;

function boxOn(side: Side, { x, y, wide, high }: Wants): Box {
  if (side === "right") return { left: x + OFF, top: y - high / 2, wide, high };
  if (side === "left") return { left: x - OFF - wide, top: y - high / 2, wide, high };
  return { left: x - wide / 2, top: side === "over" ? y - OFF - high : y + OFF, wide, high };
}
const meets = (a: Box, b: Box): boolean => a.left < b.left + b.wide + FREE && b.left < a.left + a.wide + FREE && a.top < b.top + b.high + FREE && b.top < a.top + a.high + FREE;

/**
 * Which side of its lamp each name stands on, or none where there is no room: no name lies on another, on a lamp,
 * on what is `taken`, or over the window's edge. A name stays where it `was` as long as it can.
 */
export function placeNames(all: Wants[], window: Box, taken: Box[], was: (Side | undefined)[] = []): (Side | undefined)[] {
  const covered = [...taken];
  const lamps = all.map(({ x, y }): Box => ({ left: x - LAMP, top: y - LAMP, wide: 2 * LAMP, high: 2 * LAMP }));
  const sides = new Array<Side | undefined>(all.length).fill(undefined);
  const order = all.map((_, i) => i).sort((a, b) => all[b]!.matters - all[a]!.matters);
  for (const i of order) {
    const one = all[i]!;
    const may: Side[] = one.over ? ["over"] : ["right", "left", "under", "over"];
    const first = was[i];
    if (first && may.includes(first)) may.unshift(first);
    sides[i] = may.find((side) => {
      const box = boxOn(side, one);
      const isInside = box.left >= window.left && box.top >= window.top && box.left + box.wide <= window.left + window.wide && box.top + box.high <= window.top + window.high;
      return isInside && !covered.some((other) => meets(box, other)) && !lamps.some((lamp, k) => k !== i && meets(box, lamp));
    });
    if (sides[i]) covered.push(boxOn(sides[i], one));
  }
  return sides;
}

export const cornerOf = (side: Side, one: Wants): [left: number, top: number] => {
  const { left, top } = boxOn(side, one);
  return [left, top];
};
