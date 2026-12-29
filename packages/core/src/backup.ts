import type { Place } from "./book.ts";
import { isSaved, type Saved } from "./saves.ts";

/** What a reader would miss if this device were lost. */
export interface Kept {
  saves: Saved[];
  /** The chapters whose saint's lamp they lit. */
  saints: number[];
  place?: Place;
}

const VERSION = 1;

/** The file that carries it to another browser, or to the app. */
export function backup(kept: Kept, now: number): string {
  return `${JSON.stringify({ from: "yogananda.app", version: VERSION, on: new Date(now).toISOString(), ...kept }, null, 2)}\n`;
}

type Unknown = Record<string, unknown>;
const isRecord = (one: unknown): one is Unknown => typeof one === "object" && one !== null && !Array.isArray(one);
const isTextOrNone = (one: unknown): boolean => one === undefined || typeof one === "string";

function isSave(one: unknown): one is Saved {
  if (!isRecord(one)) return false;
  const { at, text, kind, from, on, master, day } = one;
  return (
    Array.isArray(at) &&
    at.every((id) => typeof id === "string") &&
    typeof text === "string" &&
    typeof from === "string" &&
    typeof on === "number" &&
    ["quote", "reflection", "sentence"].includes(kind as string) &&
    isTextOrNone(master) &&
    isTextOrNone(day)
  );
}

const isPlace = (one: unknown): one is Place => isRecord(one) && typeof one["at"] === "string" && typeof one["on"] === "number";

/** What a file holds, or undefined when it isn't one of ours. Anyone can edit a file, so each piece is checked. */
export function readBackup(file: string): Kept | undefined {
  let found: unknown;
  try {
    found = JSON.parse(file);
  } catch {
    return undefined;
  }
  if (!isRecord(found) || found["from"] !== "yogananda.app" || found["version"] !== VERSION) return undefined;
  const { saves, saints, place } = found;
  return {
    saves: Array.isArray(saves) ? saves.filter(isSave) : [],
    saints: Array.isArray(saints) ? saints.filter((one): one is number => Number.isInteger(one)) : [],
    ...(isPlace(place) && { place }),
  };
}

/** Adds what a backup holds to what is already here. Nothing here is lost. */
export function merged(here: Kept, back: Kept): Kept {
  const saves = [...here.saves, ...back.saves.filter((one) => !isSaved(here.saves, one))].sort((a, b) => b.on - a.on);
  const place = [here.place, back.place].filter((one) => one !== undefined).sort((a, b) => b.on - a.on)[0];
  return { saves, saints: [...new Set([...here.saints, ...back.saints])], ...(place && { place }) };
}
