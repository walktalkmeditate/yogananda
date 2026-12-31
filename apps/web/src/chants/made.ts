import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { findRoot } from "@yogananda/content";
import type { Chant, ChantNamed } from "@yogananda/core";

const file = (name: string): string => join(findRoot(process.cwd()), "private", "chants", "made", name);
const read = <T>(name: string): T => JSON.parse(readFileSync(file(name), "utf8")) as T;

/** The chants there are, in their order. A copy of the repo without the private recordings has none. */
export const chants = (): ChantNamed[] =>
  existsSync(file("order.json")) ? read<string[]>("order.json").map((id) => read<Chant>(`${id}.json`)).map(({ id, title, by, seconds }) => ({ id, title, by, seconds })) : [];

/** Each chant is recorded twice: to be sung with, and quietly, to go on behind the book. */
export const chantSounds = (): string[] => chants().flatMap(({ id }) => [id, `${id}-behind`]);
export const chantSound = (name: string): Uint8Array<ArrayBuffer> => new Uint8Array(readFileSync(file(`${name.replace(/-behind$/, ".behind")}.mp3`)));
export const chantTold = (id: string): string => readFileSync(file(`${id}.json`), "utf8");
export const bell = (): Uint8Array<ArrayBuffer> => new Uint8Array(readFileSync(file("bell.mp3")));
