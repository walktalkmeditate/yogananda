/** A point of the window, in window heights from its middle, with up as more. */
export interface Aloft {
  x: number;
  y: number;
  /** How near it is, 0 to 1. */
  near: number;
}

/** A number from 0 to 1 that is always the same for the same words. */
function chanceOf(words: string): number {
  let hash = 2166136261;
  for (let i = 0; i < words.length; i += 1) hash = Math.imul(hash ^ words.charCodeAt(i), 16777619);
  hash = Math.imul(hash ^ (hash >>> 15), 2246822507);
  return ((hash ^ (hash >>> 13)) >>> 0) / 2 ** 32;
}

const TRIES = 40;
/** They hang in this part of the window, in window heights from its middle and in shares of its width. */
const SKY = { low: 0.1, high: 0.47, across: 0.95 };

/**
 * Where the lamp of somebody who sits elsewhere hangs in the dark over the altar. It stays there for as long as it burns,
 * whoever else comes and goes. `isFree` says whether nothing stands before that place. Undefined if there is none.
 */
export function hangs(lamp: string, wide: number, isFree: (x: number, y: number) => boolean): Aloft | undefined {
  for (let i = 0; i < TRIES; i += 1) {
    const [x, y] = [(chanceOf(`${lamp} across ${i}`) - 0.5) * wide * SKY.across, SKY.low + (SKY.high - SKY.low) * chanceOf(`${lamp} up ${i}`)];
    if (isFree(x, y)) return { x, y, near: chanceOf(`${lamp} near`) };
  }
  return undefined;
}
