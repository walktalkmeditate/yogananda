import type { LandName } from "@yogananda/core";
import type { Land } from "./land/land.ts";
import type { PhotographName } from "./land/photo-land.ts";
import { PlaceWorld } from "./place-world.ts";
import { RoomStand } from "./room-stand.ts";

const photographed = (name: PhotographName) => async () => (await import("./land/photo-land.ts")).makePhotoLand(name);

/** The lands behind the voice. Each is only fetched when its scene is near. */
const MADE: Record<LandName, () => Promise<Land>> = {
  country: async () => (await import("./land/country.ts")).makeCountry(),
  galilee: async () => (await import("./land/galilee.ts")).makeGalilee(),
  himalaya: async () => (await import("./land/himalaya.ts")).makeHimalaya(),
  benares: async () => (await import("./land/benares.ts")).makeBenares(),
  hooghly: async () => (await import("./land/hooghly.ts")).makeHooghly(),
  encinitas: async () => (await import("./land/encinitas.ts")).makeEncinitas(),
  within: async () => (await import("./land/within.ts")).makeWithin(),
  sea: async () => (await import("./land/sea.ts")).makeSea(),
  agra: photographed("agra"),
  bavaria: photographed("bavaria"),
  bombay: photographed("bombay"),
  boston: photographed("boston"),
  california: photographed("california"),
  deodars: photographed("deodars"),
  egypt: photographed("egypt"),
  jerusalem: photographed("jerusalem"),
  lahore: photographed("lahore"),
  london: photographed("london"),
  ships: photographed("ships"),
  south: photographed("south"),
  srinagar: photographed("srinagar"),
  street: photographed("street"),
  village: photographed("village"),
};

/** Fetches what only this place needs, so that it can be kept for when there is no signal. The altars' lands are kept with the altar. */
export async function filesFor(land: LandName): Promise<string[]> {
  if (land === "sea") await import("./land/sea.ts");
  const { filesOf, PHOTOGRAPHS } = await import("./land/photo-land.ts");
  const name = PHOTOGRAPHS.find((one) => one === land);
  return name ? filesOf(name) : [];
}

export const makeRoom = async (land: LandName, section: HTMLElement): Promise<PlaceWorld> => new PlaceWorld(new RoomStand(section), await MADE[land]());
