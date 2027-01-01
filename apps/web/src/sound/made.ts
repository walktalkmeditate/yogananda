import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { findRoot } from "@yogananda/content";
import { type Ring, RINGS } from "@yogananda/core";

const file = (ring: Ring): string => join(findRoot(process.cwd()), "private", "bells", `${ring}.mp3`);

/** The bells there are. A copy of the repo without the private recordings has none, and there nobody is asked to choose one. */
export const bells = (): Ring[] => RINGS.filter((ring) => existsSync(file(ring)));
export const bellSound = (ring: Ring): Uint8Array<ArrayBuffer> => new Uint8Array(readFileSync(file(ring)));
