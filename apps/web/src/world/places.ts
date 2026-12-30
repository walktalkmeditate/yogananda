import type { Land } from "./land/land.ts";
import { PlaceWorld } from "./place-world.ts";
import type { OneAltar } from "./stand-one.ts";

interface Made {
  land(): Promise<Land>;
  /** The altar of five has none of this. */
  altar?: OneAltar;
}

/** Each place's altar and the land behind it. A land is only fetched when someone is near it. */
const PLACES: Record<string, Made> = {
  altar: { land: async () => (await import("./land/country.ts")).makeCountry() },
  jesus: { land: async () => (await import("./land/galilee.ts")).makeGalilee(), altar: { vessel: "spouted", flower: "olive" } },
  babaji: { land: async () => (await import("./land/himalaya.ts")).makeHimalaya(), altar: { vessel: "stone", flower: "rhododendron" } },
  "lahiri-mahasaya": { land: async () => (await import("./land/benares.ts")).makeBenares(), altar: { vessel: "standing", flower: "marigold" } },
  "sri-yukteswar": { land: async () => (await import("./land/puri.ts")).makePuri(), altar: { vessel: "hanging", flower: "jasmine" } },
  yogananda: { land: async () => (await import("./land/encinitas.ts")).makeEncinitas(), altar: { vessel: "lotus", flower: "rose" } },
  within: { land: async () => (await import("./land/within.ts")).makeWithin(), altar: { vessel: "cup", flower: "marigold", glass: true } },
};

export async function makePlace(id: string, section: HTMLElement): Promise<PlaceWorld> {
  const made = PLACES[id];
  if (!made) throw new Error(`There is no place called ${id}`);
  const [land, stand] = await Promise.all([
    made.land(),
    made.altar ? import("./stand-one.ts").then(({ StandOfOne }) => new StandOfOne(section, made.altar!)) : import("./stand-five.ts").then(({ StandOfFive }) => new StandOfFive(section)),
  ]);
  return new PlaceWorld(stand, land);
}
