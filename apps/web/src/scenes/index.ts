import { benares } from "./benares.ts";
import { encinitas } from "./encinitas.ts";
import { galilee } from "./galilee.ts";
import { himalaya } from "./himalaya.ts";
import { puri } from "./puri.ts";
import type { Scene } from "./stage.ts";
import { temple } from "./temple.ts";
import { within } from "./within.ts";

export const SCENES: Record<string, Scene> = {
  altar: temple,
  jesus: galilee,
  babaji: himalaya,
  "lahiri-mahasaya": benares,
  "sri-yukteswar": puri,
  yogananda: encinitas,
  within,
};
