/** How long one sitting lasts, in seconds. */
export const SITTING_S = 60;

/**
 * One minute, after what Kashi Moni saw in Autobiography of a Yogi, chapter 31: "Masses of whirling light
 * appeared; the radiance gradually formed itself into the opal-blue spiritual eye." Each part runs from 0 to 1.
 */
export interface Sitting {
  /** How far the flame has risen from its lamp to the middle of the dark. */
  risen: number;
  dark: number;
  whirling: number;
  formed: number;
}

const smooth = (from: number, to: number, value: number): number => {
  const t = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

export function sittingAt(seconds: number): Sitting {
  const between = (up: [number, number], down: [number, number]) => smooth(...up, seconds) * (1 - smooth(...down, seconds));
  return {
    risen: between([0.5, 7], [53, 59.5]),
    dark: between([1.5, 8], [52, 60]),
    whirling: between([6, 11], [13, 20]) + between([48, 51], [51, 55]),
    formed: between([12, 21], [47, 52]),
  };
}
