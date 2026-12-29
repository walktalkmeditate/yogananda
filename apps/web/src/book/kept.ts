import type { Place } from "@yogananda/core";
import { keep, recall } from "../altar/keep.ts";

/** The chapters whose saint's lamp this visitor has lit. */
export const saints = (): number[] => recall<number[]>("saints", []);
export const keepSaints = (all: number[]): void => keep("saints", all);

export const place = (): Place | undefined => recall<Place | undefined>("place", undefined);
export const keepPlace = (at: Place): void => keep("place", at);
