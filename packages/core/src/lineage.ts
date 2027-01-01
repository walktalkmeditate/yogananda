/** How the five stand together on Ananda's altars, from left to right. */
export const ONE_ALTAR = ["lahiri-mahasaya", "babaji", "jesus", "sri-yukteswar", "yogananda"];

const smooth = (from: number, to: number, value: number): number => {
  const t = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

export interface CarriedFlame {
  /** How far it has gone from one lamp to the next, 0 to 1. */
  along: number;
  /** How bright it is. The two lamps burn on either side of this. */
  strength: number;
  /** Whether it has reached the next lamp and lights it. */
  arrives: boolean;
}

/** The flame that lights one master's lamp from another's, as the visitor moves between them. */
export function carriedFlame(progress: number): CarriedFlame {
  return {
    along: smooth(0.04, 0.94, progress),
    strength: smooth(0.01, 0.08, progress) * (1 - smooth(0.92, 0.99, progress)),
    arrives: progress >= 0.9,
  };
}
