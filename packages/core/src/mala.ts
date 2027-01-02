export const BEADS = 108;
/** The bead where the string is tied. It isn't counted, and it is never crossed. */
export const GURU = 0;

/**
 * Which bead is under the thumb after so many pulls. At the guru bead a mala is turned around in the hand, and the
 * beads come back the way they went.
 */
export function beadAt(pulls: number): number {
  const both = 2 * (BEADS + 1);
  const along = ((pulls % both) + both) % both;
  return along <= BEADS ? along : along === BEADS + 1 ? GURU : both - along;
}

/** What a thumb can tell apart without looking. */
export type Felt = "bead" | "last" | "guru";

/** What is felt when a bead comes under the thumb. Behind the last one of a round, whichever way it is told, the guru bead touches the finger. */
export function feltAt(pulls: number, by: 1 | -1): Felt {
  if (beadAt(pulls) === GURU) return "guru";
  return beadAt(pulls + by) === GURU ? "last" : "bead";
}

/** How far a bead has to come with the thumb before it is told, as a share of the way to the next. */
const TOLD_AT = 0.28;
/** How much further than its place a thumb that keeps going can stretch the string. */
const GIVES = 0.22;

/** One pull of the thumb. It brings one bead, however far it goes, so that nobody has to look. */
export class Pull {
  /** How far the string has come, in beads. */
  along = 0;
  private readonly from: number;
  private readonly spacing: number;

  constructor(from: number, spacing: number) {
    this.from = from;
    this.spacing = spacing;
  }

  move(to: number): number {
    const far = (to - this.from) / this.spacing;
    const past = Math.max(0, Math.abs(far) - 1);
    this.along = Math.sign(far) * (Math.min(1, Math.abs(far)) + GIVES * (1 - Math.exp(-past)));
    return this.along;
  }

  /** The thumb lets go: one bead on, one back, or none. */
  end(): -1 | 0 | 1 {
    if (Math.abs(this.along) < TOLD_AT) return 0;
    return this.along > 0 ? 1 : -1;
  }
}
