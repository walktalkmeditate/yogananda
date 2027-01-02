import { BEGINS_AT_HOUR, dayKey, hourOfDay, placeOfZone, skyHour } from "@yogananda/core";

const query = new URLSearchParams(location.search);
/** A day page shows its own day. Anywhere else, ?day= shows any other for a look. */
const pageDay = document.querySelector<HTMLElement>("[data-day]")?.dataset["day"];
const askedDay = pageDay ?? query.get("day");

/** Whether this is a page about another day than the one it is, on which nothing may be called today's. */
export const isAnotherDay = (): boolean => pageDay !== undefined && pageDay !== dayKey(new Date());

export const today = (): Date => {
  const now = new Date();
  if (!askedDay) return now;
  const [month = 1, day = 1] = askedDay.split("-").map(Number);
  return new Date(now.getFullYear(), month - 1, day, now.getHours(), now.getMinutes());
};

/** The sun rises here about when it does outside, going by the city the device's clock is set to. */
const outside = placeOfZone(new Intl.DateTimeFormat().resolvedOptions().timeZone);
const clockHour = (now = new Date()): number => now.getHours() + now.getMinutes() / 60;
let chosen = query.has("hour") ? Number(query.get("hour")) : undefined;

/** The hour of the sky, in which the sun always rises at 6 and sets at 18. */
export const hourAt = (now: Date): number => (outside ? skyHour(now, outside) : clockHour(now));
export const hour = (): number => chosen ?? hourAt(new Date());
/** The same by the clock, and going on past midnight, as the altar's day does. */
export const hourOfTheDay = (): number => (chosen === undefined ? hourOfDay(new Date()) : chosen < BEGINS_AT_HOUR ? chosen + 24 : chosen);

/** For the look test: another hour than it is. */
export function chooseHour(one: number): void {
  chosen = one;
}

/** For looking without waiting: `?color=1` and `?still` in the address. */
export const askedColor = query.has("color") ? Number(query.get("color")) : undefined;
export const alwaysStill = query.has("still");
export const alwaysLit = query.has("lit");

export const less = matchMedia("(prefers-reduced-motion: reduce)");

export const smooth = (value: number): number => {
  const t = Math.min(1, Math.max(0, value));
  return t * t * (3 - 2 * t);
};

export const find = <T extends HTMLElement>(within: ParentNode, selector: string): T => within.querySelector<T>(selector)!;
