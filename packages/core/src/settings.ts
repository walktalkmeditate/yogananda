import { type Setting, settingIn } from "./incense.ts";

/** How somebody has set the site, each under the name that a browser keeps it by. */
export interface Settings {
  /** How the book's pages look. */
  reading?: { size: number; light: boolean };
  /** How fast the book is read, and whether the chants go on behind it. */
  speed?: number;
  behind?: { on: boolean; at: number };
  /** In minutes: how long the silence is after a chant. */
  silence?: number;
  /** Whether the altars lie on their side. */
  sideways?: boolean;
  sit?: Setting;
  /** Today's round on the mala. */
  mala?: { day: string; pulls: number };
  /** The name they sign an offering with. */
  name?: string;
  /** The day whose flower lies pressed in the book. */
  pressed?: string;
}

type Unknown = Record<string, unknown>;
const isRecord = (one: unknown): one is Unknown => typeof one === "object" && one !== null && !Array.isArray(one);
const isNumber = (one: unknown): one is number => typeof one === "number" && Number.isFinite(one) && one >= 0;
const isOf = (shape: Record<string, string>) => (one: unknown): boolean => isRecord(one) && Object.entries(shape).every(([name, kind]) => typeof one[name] === kind);

/** Anyone can edit a file, so nothing is taken from one that couldn't have been set here. */
const COULD_BE: Record<keyof Settings, (one: unknown) => boolean> = {
  reading: isOf({ size: "number", light: "boolean" }),
  speed: (one) => isNumber(one) && one >= 0.5 && one <= 2,
  behind: isOf({ on: "boolean", at: "number" }),
  silence: isNumber,
  sideways: (one) => typeof one === "boolean",
  sit: (one) => settingIn(one) !== undefined,
  mala: (one) => isOf({ day: "string", pulls: "number" })(one) && Number.isInteger((one as Unknown)["pulls"]),
  name: (one) => typeof one === "string" && one.length <= 60,
  pressed: (one) => typeof one === "string" && /^\d{4}-\d\d-\d\d$/.test(one) && !Number.isNaN(Date.parse(one)),
};
export const SETTINGS = Object.keys(COULD_BE) as (keyof Settings)[];

export function settingsIn(one: unknown): Settings {
  if (!isRecord(one)) return {};
  const all = Object.fromEntries(SETTINGS.filter((name) => COULD_BE[name](one[name])).map((name) => [name, one[name]])) as Settings;
  return { ...all, ...(all.sit && { sit: settingIn(all.sit)! }) };
}
