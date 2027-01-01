import type { Place } from "@yogananda/core";
import { keep, recall } from "../altar/keep.ts";

/** The chapters whose saint's lamp this visitor has lit. */
export const saints = (): number[] => recall<number[]>("saints", []);
export const keepSaints = (all: number[]): void => keep("saints", all);

/** The chapters this visitor has come to the end of. Whoever lit a saint's lamp has read their chapter. */
export const finished = (): number[] => [...new Set([...recall<number[]>("finished", []), ...saints()])];
export const keepFinished = (all: number[]): void => keep("finished", all);
export function finish(chapter: number): void {
  if (!finished().includes(chapter)) keepFinished([...finished(), chapter]);
}

/** How fast the book is read aloud. */
export const speed = (): number => recall<number>("speed", 1);
export const keepSpeed = (times: number): void => keep("speed", times);

/** Whether the chants go on behind the voice, and which of them was playing last. */
export const behind = (): { on: boolean; at: number } => recall("behind", { on: false, at: 0 });
export const keepBehind = (one: { on: boolean; at: number }): void => keep("behind", one);

export const place = (): Place | undefined => recall<Place | undefined>("place", undefined);
export const keepPlace = (at: Place): void => keep("place", at);
