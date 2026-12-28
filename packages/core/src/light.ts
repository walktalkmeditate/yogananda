export interface Light {
  /** Height of the sun, from -1 (midnight) to 1 (midday). */
  sun: number;
  /** Overall brightness, 0 to 1. */
  day: number;
  stars: number;
  mist: number;
  /** How strongly flames light what is around them. */
  lamps: number;
}

type Moment = Light & { hour: number };

const DAY: Moment[] = [
  { hour: 0, sun: -1, day: 0.05, stars: 1, mist: 0.35, lamps: 1 },
  { hour: 4.5, sun: -0.35, day: 0.1, stars: 0.8, mist: 0.6, lamps: 1 },
  { hour: 6, sun: 0.02, day: 0.42, stars: 0.05, mist: 1, lamps: 0.85 },
  { hour: 8, sun: 0.4, day: 0.78, stars: 0, mist: 0.6, lamps: 0.6 },
  { hour: 12, sun: 1, day: 1, stars: 0, mist: 0.25, lamps: 0.45 },
  { hour: 16, sun: 0.45, day: 0.82, stars: 0, mist: 0.35, lamps: 0.6 },
  { hour: 18, sun: 0.04, day: 0.46, stars: 0.02, mist: 0.65, lamps: 0.85 },
  { hour: 19.5, sun: -0.3, day: 0.16, stars: 0.6, mist: 0.5, lamps: 1 },
  { hour: 21, sun: -0.6, day: 0.07, stars: 1, mist: 0.4, lamps: 1 },
  { hour: 24, sun: -1, day: 0.05, stars: 1, mist: 0.35, lamps: 1 },
];

const mix = (a: number, b: number, t: number): number => a + (b - a) * t;

/** The light at an hour of the visitor's own clock, 0 to 24. */
export function lightAt(hour: number): Light {
  const wrapped = ((hour % 24) + 24) % 24;
  const next = DAY.findIndex((moment) => moment.hour > wrapped);
  const a = DAY[next - 1]!;
  const b = DAY[next]!;
  const t = (wrapped - a.hour) / (b.hour - a.hour);
  return {
    sun: mix(a.sun, b.sun, t),
    day: mix(a.day, b.day, t),
    stars: mix(a.stars, b.stars, t),
    mist: mix(a.mist, b.mist, t),
    lamps: mix(a.lamps, b.lamps, t),
  };
}
