import { BEGINS_AT_HOUR } from "./tending.ts";

/** When the lamps that were lit on this day of the altar go out, by the clock on the wall. */
export function burnsUntil(day: string): string {
  const next = new Date(`${day}T12:00Z`);
  next.setUTCDate(next.getUTCDate() + 1);
  return `${next.toISOString().slice(0, 10)}T${String(BEGINS_AT_HOUR).padStart(2, "0")}:00`;
}

/**
 * The pictures of the lamp for the home screen of a phone, which apps/phone/lamp holds. Each is named after the hour of the sky in
 * whose light it was taken, and shown from another on. The sun rises at 6 and sets at 18.
 */
const PICTURES = [
  { from: 4.6, picture: "5.5" },
  { from: 6.1, picture: "6.7" },
  { from: 7.8, picture: "9" },
  { from: 10.5, picture: "12" },
  { from: 13.5, picture: "15" },
  { from: 16.3, picture: "17.3" },
  { from: 17.9, picture: "18.5" },
  { from: 19.2, picture: "20.5" },
  { from: 23, picture: "1" },
];
const MINUTES_A_DAY = 1440;
const EVERY_MINUTES = 5;

/** From this minute of the day on, it stands in this light. */
export interface LampLight {
  minute: number;
  picture: string;
}

/** The light through a whole day, from midnight, where the sky is at this hour in each minute of the clock. */
export function lightThrough(skyAt: (minute: number) => number): LampLight[] {
  const light: LampLight[] = [];
  for (let minute = 0; minute < MINUTES_A_DAY; minute += EVERY_MINUTES) {
    const hour = skyAt(minute);
    const { picture } = PICTURES.filter(({ from }) => hour >= from).at(-1) ?? PICTURES.at(-1)!;
    if (picture !== light.at(-1)?.picture) light.push({ minute, picture });
  }
  return light;
}
