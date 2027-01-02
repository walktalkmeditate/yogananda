import { flowerOf, type Gift, pressedNow } from "@yogananda/core";
import { keep, recall } from "./keep.ts";

/** The day whose flower lies pressed in the book, if one was ever given. It is kept from then on, because the next one takes its place on the altar. */
export function pressedDay(): string | undefined {
  const before = recall<string | undefined>("pressed", undefined);
  const day = pressedNow(recall<Gift | undefined>("gift", undefined), before, new Date());
  if (day !== undefined && day !== before) keep("pressed", day);
  return day;
}

export const pressedFlower = (day = pressedDay()): ReturnType<typeof flowerOf> | undefined => (day === undefined ? undefined : flowerOf(day));
