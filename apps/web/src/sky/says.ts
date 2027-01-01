import { fromYear, ROUND, wrap } from "./worlds.ts";

/** What the book says of where somebody is on the way, from how far to how far, in radii of a year. The words of a sentence that isn't said whole are given. */
export const SAYS: { from: number; to: number; unit: string; words?: string; isGalaxies?: boolean }[] = [
  { from: 0.45, to: 5.5, unit: "aoay.1946.ch26.b14.u1", words: ". . . inner constellations revolving around the sun of the omniscient spiritual eye . . ." },
  { from: 6.5, to: 40, unit: "aoay.1946.ch14.b19.u3" },
  { from: 90, to: 1500, unit: "aoay.1946.ch14.b19.u4", isGalaxies: true },
  { from: 2000, to: 5200, unit: "aoay.1946.ch14.b21.u1" },
  { from: 6500, to: 19000, unit: "aoay.1946.ch14.b21.u2" },
];

/** Which of them is said there, if any. */
export function saidAt(far: number): number | undefined {
  const [away, near] = [Math.exp(wrap(far)), fromYear(far)];
  const nth = SAYS.findIndex(({ from, to }) => [away, near].some((one) => one > from && one < to));
  return nth < 0 ? undefined : nth;
}
/** The darkness behind the words is wanted only where there is light: near a year. */
export const isBright = (far: number): boolean => wrap(far) < 1.1 || wrap(far) > ROUND - 1.4;
