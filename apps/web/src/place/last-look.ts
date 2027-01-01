import { BEGINS_AT_HOUR, occasionAt } from "@yogananda/core";

/** An altar as someone last saw it, and when it looks like that. */
export interface Look {
  key: string;
  place: string;
  wide: number;
  high: number;
  /** Between which hours of the clock. They can go below 0 and past 24. */
  from: number;
  to: number;
  /** From when on it may be dressed otherwise, in milliseconds. */
  ends: number;
  /** Whether its lamps still wait for the day's flame. */
  waits: boolean;
}

interface Page {
  recall(key: string): string | null;
  now: Date;
  wide: number;
  high: number;
  /** What the address asks for. */
  search: string;
  /** At which hour the altar's day begins, and for how many milliseconds a lamp burns that someone set. */
  begins: number;
  burns: number;
  show(picture: string): void;
}

/**
 * Shows an altar as it last looked, before anything of it has been loaded, if it looks like that now.
 * The page has this function in it word for word, so it can't use anything from outside itself.
 */
export function showLastLook(place: string, { recall, now, wide, high, search, begins, burns, show }: Page): void {
  try {
    if (/[?&](?:hour|day|color|still|lit)\b/.test(search)) return;
    const kept = <T>(key: string, otherwise: T): T => JSON.parse(recall(key) ?? "null") ?? otherwise;
    const time = now.getTime();
    if (kept<{ master: string; at: number }[]>("altar.lamps", []).some((lamp) => lamp.master === place && time - lamp.at < burns)) return;
    const begun = new Date(time - begins * 3_600_000);
    const today = [begun.getFullYear(), begun.getMonth() + 1, begun.getDate()].map((part) => String(part).padStart(2, "0")).join("-");
    const waits = place === "altar" && kept("altar.tended", "") !== today;
    const clock = now.getHours() + now.getMinutes() / 60;
    const look = kept<Look[]>("looks", []).find(
      (one) => one.place === place && one.waits === waits && one.wide === wide && one.high === high && time < one.ends && (clock - one.from + 48) % 24 <= one.to - one.from,
    );
    const picture = look && recall(`look ${look.key}`);
    if (picture) show(picture);
  } catch {
    /* The altar comes up by itself then. */
  }
}

/** The hours of the sky in which it hardly changes, by day and by night: from which one, and how many. */
const STEADY = [[8, 8], [20, 8]] as const;
/** How long before and after the sky looks the same at any other hour. */
const NEAR_H = 0.6;
const [HOUR_MS, MINUTE_MS, STEP] = [3_600_000, 60_000, 5];
const isWithin = (hour: number, begins: number, lasts: number): boolean => (hour - begins + 48) % 24 <= lasts;

/** Between which hours of the clock the sky looks as it does now. The days are longer or shorter than the clock's, so every few minutes are asked for their own `skyAt`. */
export function stretchOf(skyAt: (now: Date) => number, now: Date): [from: number, to: number] {
  const sky = skyAt(now);
  const [begins, lasts] = STEADY.find(([begins, lasts]) => isWithin(sky, begins, lasts)) ?? [sky - NEAR_H, 2 * NEAR_H];
  const clock = now.getHours() + now.getMinutes() / 60;
  const until = (way: 1 | -1): number => {
    let minutes = 0;
    while (minutes < 12 * 60 && isWithin(skyAt(new Date(now.getTime() + way * (minutes + STEP) * MINUTE_MS)), begins, lasts)) minutes += STEP;
    return clock + (way * minutes) / 60;
  };
  return [until(-1), until(1)];
}

const LOOKS_AHEAD_DAYS = 3;
/** When a place is next dressed for another occasion than now, which is at midnight or when the altar's day begins. No look is kept for longer than three days. */
export function endOf(place: string, now: Date): number {
  const dressed = occasionAt(place, now)?.id;
  const changes = Array.from({ length: LOOKS_AHEAD_DAYS }, (_, i) => [0, BEGINS_AT_HOUR].map((hour) => new Date(now.getFullYear(), now.getMonth(), now.getDate() + i + 1, hour))).flat();
  const latest = now.getTime() + LOOKS_AHEAD_DAYS * 24 * HOUR_MS;
  return Math.min(latest, changes.find((at) => occasionAt(place, at)?.id !== dressed)?.getTime() ?? latest);
}
