import type { City } from "./zones.ts";

const DAY_MS = 86_400_000;
const { sin, cos, acos, asin, round } = Math;
const degrees = (value: number) => (value * Math.PI) / 180;

/** The sun is counted as up while its upper edge shows, and the air lifts it by half a degree. */
const EDGE = sin(degrees(-0.833));
/** Where the sun doesn't rise or doesn't set, the altar still has a day and a night. */
const [SHORTEST, LONGEST] = [0.06, 0.44];

export interface SunTimes {
  rise: Date;
  noon: Date;
  set: Date;
}

/** Noon by the sun, and how long it is from there to sunset as a share of a day. (Meeus, chapters 25 and 28, shortened.) */
function daylight(cycle: number, { latitude, longitude }: City): { noon: number; half: number } {
  const days = cycle - longitude / 360;
  const anomaly = degrees(357.5291 + 0.98560028 * days);
  const center = 1.9148 * sin(anomaly) + 0.02 * sin(2 * anomaly) + 0.0003 * sin(3 * anomaly);
  const along = degrees((anomaly * 180) / Math.PI + center + 282.9372);
  const noon = (days + 0.0053 * sin(anomaly) - 0.0069 * sin(2 * along)) * DAY_MS + Date.UTC(2000, 0, 1, 12);
  const north = asin(sin(along) * sin(degrees(23.4397)));
  const turned = (EDGE - sin(degrees(latitude)) * sin(north)) / (cos(degrees(latitude)) * cos(north));
  const half = acos(Math.min(1, Math.max(-1, turned))) / (2 * Math.PI);
  return { noon, half: Math.min(LONGEST, Math.max(SHORTEST, half)) };
}

const cycleOf = (date: Date, { longitude }: City) => round((date.getTime() - Date.UTC(2000, 0, 1, 12)) / DAY_MS + longitude / 360);

function timesIn(cycle: number, place: City): SunTimes {
  const { noon, half } = daylight(cycle, place);
  return { rise: new Date(noon - half * DAY_MS), noon: new Date(noon), set: new Date(noon + half * DAY_MS) };
}

/** Sunrise, noon and sunset on the day whose noon is nearest. Right to within a few minutes. */
export const sunAt = (date: Date, place: City): SunTimes => timesIn(cycleOf(date, place), place);

/** The hour of the altar's own day, in which the sun always rises at 6 and sets at 18. */
export function skyHour(date: Date, place: City): number {
  const cycle = cycleOf(date, place);
  const days = [cycle - 1, cycle, cycle + 1].map((one) => timesIn(one, place));
  const marks = days.flatMap(({ rise, noon, set }, i) => [rise, noon, set].map((mark, j) => ({ at: mark.getTime(), hour: 24 * i + 6 + 6 * j })));
  const now = date.getTime();
  const next = marks.findIndex(({ at }) => at > now);
  const [before, after] = [marks[next - 1]!, marks[next]!];
  return (before.hour + ((after.hour - before.hour) * (now - before.at)) / (after.at - before.at)) % 24;
}
