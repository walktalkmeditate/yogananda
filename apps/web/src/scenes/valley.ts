import type { View } from "./view.ts";

/** At Babaji's altar, where the rock wall ends and the open valley begins. */
export const CLIFF_EDGE = 1.82;
/** With less room than this between the picture and the cliff, things in the valley appear over the picture. */
export const NARROWEST = 0.2;

/** The open part of the valley: its left edge, and how low something may stand there. `foot` is where it would, with room. */
export function valley({ left, picture }: View, foot: number): [from: number, foot: number] {
  const beside = picture.right + (picture.right - picture.left) * 0.13;
  return CLIFF_EDGE - beside < NARROWEST ? [left, picture.top - 0.05] : [beside, foot];
}
