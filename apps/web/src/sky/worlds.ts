/**
 * The sky is one way without an end. Each world lies in the middle of a larger one: a year of sittings around its star, all the
 * years, the galaxies, and whoever holds them. And that person is the star in the middle of the year.
 *
 * "The entire cosmos, gently luminous, like a city seen afar at night, glimmered within the infinitude of my being." Chapter 14
 */

/** In radii of a year: the gold ring of the eye in its middle. */
export const RING = 0.0855;
/** In rings: how far the points of the star reach. In the measure of a person: the same. */
const STAR = 0.36;
export const HEART_TO_STAR = 1.35;
/** How large whoever sits is in a year, for whom one unit is about half as tall as they are. */
export const PERSON = (RING * STAR) / HEART_TO_STAR;
/** How large a year is in them, where the galaxies lie 130 million parsecs to a unit. */
export const YEAR = 0.0011;

/** How far the eye is, as a power of e, so that the same step always makes things as much larger. After one round everything is the same again. */
export const ROUND = -Math.log(PERSON * YEAR);
/** How much the lens narrows: something as far away as this is wide fills half of the window. */
export const LENS = 2.4;

export const wrap = (far: number): number => ((far % ROUND) + ROUND) % ROUND;

/** Nearer than this to where somebody is, the way there goes once around. */
const HERE = 0.05;
/** From `from` on to where `to` is next, going out (1), or going in (-1). */
export function toward(from: number, to: number, way: 1 | -1): number {
  const goes = wrap((to - from) * way);
  return from + way * (goes < HERE ? goes + ROUND : goes);
}

/** The last part of a round is already within the star of the next year. */
const WITHIN = 2.3;
/** How far that is from the nearest year, in its radii: less than one is within it. */
export function fromYear(far: number): number {
  const at = wrap(far);
  return Math.exp(at > ROUND - WITHIN ? at - ROUND : at);
}
