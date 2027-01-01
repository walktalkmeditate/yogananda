import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { findRoot, loadContent } from "@yogananda/content";
import type { Chant, ChantNamed } from "@yogananda/core";

const file = (name: string): string => join(findRoot(process.cwd()), "private", "chants", "made", name);
const read = <T>(name: string): T => JSON.parse(readFileSync(file(name), "utf8")) as T;

export interface Group {
  name: string;
  chants: ChantNamed[];
}

const named = (chant: string): ChantNamed => {
  const { id, title, by, seconds } = read<Chant>(`${chant}.json`);
  return { id, title, by, seconds };
};

/** The chants there are, in their groups. A copy of the repo without the private recordings has none. */
export const chantGroups = (): Group[] => (existsSync(file("bell.mp3")) ? loadContent().chants.map(({ name, chants }) => ({ name, chants: chants.map(named) })) : []);
export const chants = (): ChantNamed[] => chantGroups().flatMap((group) => group.chants);
/** The ones that go on quietly behind the book, for whoever wants them: his own. */
export const behindTheBook = (): string[] => chantGroups()[0]?.chants.map(({ id }) => id) ?? [];

/** Those that go on behind the book are recorded twice: to be sung with, and quietly. */
export const chantSounds = (): string[] => [...chants().map(({ id }) => id), ...behindTheBook().map((id) => `${id}-behind`)];
export const chantSound = (name: string): Uint8Array<ArrayBuffer> => new Uint8Array(readFileSync(file(`${name.replace(/-behind$/, ".behind")}.mp3`)));
export const chantTold = (id: string): string => readFileSync(file(`${id}.json`), "utf8");
export const bell = (): Uint8Array<ArrayBuffer> => new Uint8Array(readFileSync(file("bell.mp3")));
