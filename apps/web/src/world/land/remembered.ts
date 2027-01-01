import type { Burning } from "../fire.ts";
import type { Now, Spot3 } from "./land.ts";

/** Small lamps that stand all through a land on a night to remember its master. By day they are nearly lost in the light. */
export const remembered =
  (many: number, at: (i: number, now: Now) => Spot3 & { size: number }) =>
  (now: Now): Burning[] =>
    now.feast
      ? Array.from({ length: many }, (_, i): Burning => ({ ...at(i, now), lean: 0.1 * Math.sin(now.time * 0.8 + i * 1.7), height: 1, lit: 0.45 + 0.45 * now.lamps, seed: i * 1.7 + 20 }))
      : [];
