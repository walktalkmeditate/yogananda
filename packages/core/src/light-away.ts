const DAY_S = 86_400;
const YEAR_S = 365.25 * DAY_S;

/** In seconds: how long light takes from the Earth to where each is. Of the planets, as long as it ever takes. */
const PAST: [seconds: number, what: string][] = [
  [1.4, "the Moon"],
  [508, "the Sun"],
  [3_230, "Jupiter"],
  [15_650, "Neptune"],
  [4.25 * YEAR_S, "the nearest star"],
  [8.62 * YEAR_S, "Sirius"],
  [25.05 * YEAR_S, "Vega"],
  [36.8 * YEAR_S, "Arcturus"],
];
const NEAREST_STAR = PAST.findIndex(([, what]) => what === "the nearest star");
/** Until then it is enough to know which planet it has passed. */
const SAYS_DAYS_FROM = 40;
const YEARS = ["", "a year", "two years", "three years", "four years"];

/** Where the light is now that left the Earth so many seconds ago. It is true of every light, and so of the hour when somebody sat. */
export function lightAway(seconds: number): string {
  const nth = PAST.filter(([takes]) => takes <= seconds).length - 1;
  if (nth < 0) return "Its light has just left.";
  const days = Math.round(seconds / DAY_S);
  const isOnItsWay = nth === NEAREST_STAR - 1 && days >= SAYS_DAYS_FROM;
  const long = seconds < YEAR_S ? `${days} days` : YEARS[Math.floor(seconds / YEAR_S)];
  return `Its light is past ${PAST[nth]![1]} by now${isOnItsWay ? `, ${long} on its way to the nearest star` : ""}.`;
}
