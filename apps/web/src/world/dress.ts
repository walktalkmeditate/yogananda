import type { Dress, Occasion } from "@yogananda/core";

/** How an altar is dressed on a day that is kept. */
export interface Worn {
  /** The cloth on the table, by its file's name. */
  cloth: string;
  /** The flowers that petals fall from now and then. */
  falls: string;
  /** What hangs in loops over the altar, and the leaf that hangs between. */
  toran?: { flower: string; leaf?: string } | undefined;
  /** Whether a row of small lamps stands on it. */
  lamps: boolean;
}

const WEARS: Record<Dress, Omit<Worn, "cloth" | "lamps">> = {
  gold: { falls: "marigold", toran: { flower: "marigold", leaf: "mango" } },
  christmas: { falls: "jasmine", toran: { flower: "holly" } },
  white: { falls: "jasmine", toran: { flower: "jasmine", leaf: "mango" } },
};

/** The full moon changes only the cloth and the garlands. Everything else is for a master's own day. */
export function wornOn({ wears, lamps }: Occasion): Worn {
  const { falls, toran } = WEARS[wears];
  return { cloth: wears, falls, lamps, ...(lamps && { toran }) };
}

/** Which flowers a picture's garland is made of on this day. `daily` are the ones it always has. */
export function garlandOn(place: string, daily: string, occasion: Occasion | undefined): string {
  if (occasion?.wears === "white") return "jasmine";
  if (occasion?.wears === "christmas" && occasion.places.includes(place)) return "holly";
  return daily;
}

/** What is wound around the picture whose day it is, so that it stands out from his garland. */
export function wreathOn(place: string, daily: string, occasion: Occasion | undefined): string | undefined {
  if (!occasion?.lamps || !occasion.places.includes(place)) return undefined;
  if (occasion.wears === "christmas") return "holly";
  if (occasion.wears === "white") return "jasmine";
  return daily === "marigold" ? "jasmine" : "marigold";
}
