import { beadAt, GURU } from "@yogananda/core";

/** The most beads that are ever in view at once. */
export const SEEN = 22;
/** The guru bead is this much larger than the others. */
const LARGER = 1.24;
/** How much string shows between two beads, in the radius of one. */
const APART = 0.14;
/** The string is followed this far around the loop, in radians. */
const FURTHEST = 1.3;

export interface Bead {
  /** Which pull of the thumb brings it. */
  pull: number;
  x: number;
  y: number;
  radius: number;
  /** How far around the loop it is from the thumb, in radians. What is still to come is more than nothing. */
  around: number;
}

export interface Hung {
  beads: Bead[];
  thumb: { x: number; y: number };
  radius: number;
  /** The loop the string makes, whose middle is out to the right. */
  loop: { x: number; y: number; radius: number };
  /** The foot of the flame that the beads come down to, and how tall it burns. */
  lamp: { x: number; y: number; size: number };
}

const largeness = (pull: number): number => (beadAt(pull) === GURU ? LARGER : 1);

/** Where the beads hang after so many pulls, in the window's own pixels. Halfway through a pull is between two numbers. */
export function hang(pulls: number, wide: number, high: number): Hung {
  const radius = Math.min(wide * 0.165, high * 0.088, Math.max(88, high * 0.05));
  const thumb = { x: Math.min(wide * 0.36, wide / 2 - radius * 0.4), y: high * 0.44 };
  const loop = { x: thumb.x + high * 0.66, y: thumb.y, radius: high * 0.66 };
  /* The straight way from one middle to the next has to be both of their radii, and a little string. */
  const between = (pull: number) => 2 * Math.asin(((largeness(pull) + largeness(pull + 1) + APART) * radius) / (2 * loop.radius));
  const beads: Bead[] = [];
  /** Puts a bead there, and says whether the string goes on past it in view. */
  const put = (pull: number, around: number): boolean => {
    const own = radius * largeness(pull);
    const y = loop.y - loop.radius * Math.sin(around);
    beads.push({ pull, around, radius: own, x: loop.x - loop.radius * Math.cos(around), y });
    return Math.abs(around) < FURTHEST && y > -own && y < high + own;
  };
  const near = Math.floor(pulls);
  const started = (near - pulls) * between(near);
  for (let pull = near, around = started; put(pull, around); pull += 1) around += between(pull);
  for (let pull = near - 1, around = started - between(near - 1); put(pull, around); pull -= 1) around -= between(pull - 1);
  return { beads, thumb, radius, loop, lamp: { x: thumb.x - radius * 0.35, y: high * 0.925, size: Math.min(high * 0.115, 96) } };
}
