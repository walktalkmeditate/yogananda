import type { LandName } from "@yogananda/core";
import type { Land } from "./land/land.ts";
import { PlaceWorld } from "./place-world.ts";
import { RoomStand } from "./room-stand.ts";

/** The lands behind the voice. Each is only fetched when its scene is near. */
const MADE: Record<LandName, () => Promise<Land>> = {
  country: async () => (await import("./land/country.ts")).makeCountry(),
  galilee: async () => (await import("./land/galilee.ts")).makeGalilee(),
  himalaya: async () => (await import("./land/himalaya.ts")).makeHimalaya(),
  benares: async () => (await import("./land/benares.ts")).makeBenares(),
  hooghly: async () => (await import("./land/hooghly.ts")).makeHooghly(),
  encinitas: async () => (await import("./land/encinitas.ts")).makeEncinitas(),
  within: async () => (await import("./land/within.ts")).makeWithin(),
};

export const makeRoom = async (land: LandName, section: HTMLElement): Promise<PlaceWorld> => new PlaceWorld(new RoomStand(section), await MADE[land]());
