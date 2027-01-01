import type { Sat } from "./sats.ts";
import { sunAt } from "./sun.ts";
import type { City } from "./zones.ts";

const [MINUTE_MS, HOUR, DAY] = [60_000, 60, 24 * 60];

/** What a phone knows of somebody, for it to choose when the line of the day comes. None of it leaves the phone. */
export interface Life {
  sats: Sat[];
  now: number;
  /** In minutes: how far the clock here is ahead of UTC at a moment. */
  ahead(at: number): number;
  place?: City | undefined;
  /** When the incense that burns now is out. */
  until?: number | undefined;
}

/** A line on its way: the day and the minute of it by the clock on the wall, wherever that is by then. */
export interface Coming {
  /** As year-month-day. */
  day: string;
  minute: number;
  /** Whether it comes without a sound, and without lighting the screen. */
  isQuiet: boolean;
}

/** An iPhone keeps no more than 64 for an app, and the bells of a sitting need some of them. */
const AT_MOST = 60;
/** So many in a row that nobody followed to the altar come with a sound. Somebody who came would have had them planned anew. */
const SOUND_AT_FIRST = 5;
/** Nobody sits at this hour. The altar's own day begins later, when some have already sat. */
const TURNS_AT = 2 * HOUR;
/** What somebody does of late is what counts: as many of the last weekdays and weekend days on which they sat. */
const OF_LATE = { days: 42, week: 12, weekend: 6 };
/** They usually sit at a time if they began within the same hour on so many days, and on at least this share of them. */
const USUAL = { within: HOUR, days: 3, share: 1 / 3 };
const BEFORE = 5;
/** Sunrise is early for some and late for others. Without a place it is taken to be here. */
const SUNRISE = { earliest: 6 * HOUR, latest: 9 * HOUR, unknown: 7 * HOUR };

/** A day that turns at two in the night, and the minute of it, out of minutes on the clock since 1970. */
const turned = (clock: number): { day: number; minute: number } => {
  const day = Math.floor((clock - TURNS_AT) / DAY);
  return { day, minute: clock - TURNS_AT - day * DAY };
};
/** The first of January 1970 was a Thursday. */
const isWeekend = (day: number): boolean => [0, 6].includes((day + 4) % 7);

/** When somebody usually begins, in minutes of a turned day: early among those times, so that the line is there before most of them. */
function usual(begun: number[]): number | undefined {
  const sorted = [...begun].sort((a, b) => a - b);
  const near = sorted.map((from) => sorted.filter((one) => one >= from && one <= from + USUAL.within)).reduce((most, one) => (one.length > most.length ? one : most), []);
  if (near.length < USUAL.days || near.length < begun.length * USUAL.share) return undefined;
  return near[Math.floor((near.length - 1) / 4)];
}

/** When the next lines come, one a day, from tomorrow on: today somebody is at the altar already. */
export function comings({ sats, now, ahead, place, until = now }: Life): Coming[] {
  const clockAt = (at: number, by = ahead(at)): number => Math.floor(at / MINUTE_MS) + by;
  const today = turned(clockAt(now)).day;

  const firsts = new Map<number, number>();
  for (const sat of sats) {
    const { day, minute } = turned(clockAt(sat.at, sat.ahead));
    if (day > today - OF_LATE.days) firsts.set(day, Math.min(minute, firsts.get(day) ?? Infinity));
  }
  const lately = (weekend: boolean): number[] =>
    [...firsts]
      .filter(([day]) => isWeekend(day) === weekend)
      .sort(([a], [b]) => b - a)
      .slice(0, weekend ? OF_LATE.weekend : OF_LATE.week)
      .map(([, minute]) => minute);
  const usually = { week: usual(lately(false)), weekend: usual(lately(true)) };

  const sunrise = (day: number): number => {
    if (!place) return day * DAY + SUNRISE.unknown;
    const noon = (day * DAY + DAY / 2 - ahead(now)) * MINUTE_MS;
    const rises = clockAt(sunAt(new Date(noon), place).rise.getTime()) - day * DAY;
    return day * DAY + Math.min(SUNRISE.latest, Math.max(SUNRISE.earliest, rises));
  };

  const busy = clockAt(until);
  return Array.from({ length: AT_MOST + 1 }, (_, i) => today + 1 + i)
    .map((day) => {
      const sits = usually[isWeekend(day) ? "weekend" : "week"];
      return sits === undefined ? sunrise(day) : day * DAY + TURNS_AT + sits - BEFORE;
    })
    .filter((clock) => clock > busy)
    .slice(0, AT_MOST)
    .map((clock, i) => ({
      day: new Date(Math.floor(clock / DAY) * DAY * MINUTE_MS).toISOString().slice(0, 10),
      minute: clock % DAY,
      isQuiet: i >= SOUND_AT_FIRST,
    }));
}
