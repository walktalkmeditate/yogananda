/**
 * A flame that is shown to a friend has a ring of small lamps around it, some lit and some not, which turns slowly. Their order
 * looks like itself only when it is laid on itself, and like nothing else, so a camera can tell it from any other lights.
 */
const ORDER = "1000010101110110001111100110100";
export const RING = [...ORDER].map((one) => one === "1");
/** In seconds: once around, the way a clock goes. */
export const TURNS_IN_S = 12;

/** How far the ring has turned, in turns. */
export const ringTurnedAt = (seconds: number): number => (seconds / TURNS_IN_S) % 1;

/** What a camera saw, as shades of gray, row by row. */
export interface Seen {
  shades: Uint8Array | Uint8ClampedArray;
  wide: number;
  high: number;
}

interface Ring {
  x: number;
  y: number;
  /** Half as wide as it is. */
  r: number;
  /** How much it is like the lamps, up to 1, and how far those would have turned, in turns. */
  like: number;
  turned: number;
}

const SAMPLES = RING.length * 2;
const WAY = Array.from({ length: SAMPLES }, (_, i) => {
  const angle = ((i + 0.5) / SAMPLES) * 2 * Math.PI - Math.PI / 2;
  return [Math.cos(angle), Math.sin(angle)] as const;
});
/** The lamps, as far above and below their middle as they shine. */
const LAMPS = (() => {
  const lit = Array.from({ length: SAMPLES }, (_, i) => Number(RING[i >> 1]));
  const middle = lit.reduce((sum, one) => sum + one, 0) / SAMPLES;
  const spread = Math.sqrt(lit.reduce((sum, one) => sum + (one - middle) ** 2, 0));
  return Float32Array.from([...lit, ...lit], (one) => (one - middle) / spread);
})();
/** Shades that are closer together than this are only noise. */
const LEAST_SPREAD = 9;

const shades = new Float32Array(SAMPLES);
function likeness({ shades: seen, wide, high }: Seen, x: number, y: number, r: number): Pick<Ring, "like" | "turned"> {
  let sum = 0;
  for (let i = 0; i < SAMPLES; i += 1) {
    const [across, down] = WAY[i]!;
    const [px, py] = [Math.round(x + across * r), Math.round(y + down * r)];
    if (px < 0 || py < 0 || px >= wide || py >= high) return { like: 0, turned: 0 };
    sum += shades[i] = seen[py * wide + px]!;
  }
  const middle = sum / SAMPLES;
  let spread = 0;
  for (let i = 0; i < SAMPLES; i += 1) spread += (shades[i]! - middle) ** 2;
  spread = Math.sqrt(spread);
  if (spread < LEAST_SPREAD * Math.sqrt(SAMPLES)) return { like: 0, turned: 0 };
  let [like, at] = [0, 0];
  for (let by = 0; by < SAMPLES; by += 1) {
    let sameness = 0;
    for (let i = 0; i < SAMPLES; i += 1) sameness += shades[i]! * LAMPS[i + SAMPLES - by]!;
    if (sameness > like) [like, at] = [sameness, by];
  }
  return { like: like / spread, turned: at / SAMPLES };
}

/** Where rings are looked for: in steps of a share of the picture, and how large they may be. */
const [STEP, FROM, TO] = [0.05, 0.16, 0.48];
/** Less than this isn't worth a closer look. */
const WORTH = 0.4;

/** What is needed to be sure: how like the lamps it is, how often that was seen, and for how long. */
const SURE = { like: 0.66, times: 8, seconds: 1.4 };

/** The place in a picture that is most like the lamps. It is looked for first where it was `before`, because looking everywhere takes long. */
export function findRing(seen: Seen, before?: Ring): Ring {
  const size = Math.min(seen.wide, seen.high);
  let best: Ring = { x: 0, y: 0, r: 0, like: 0, turned: 0 };
  const look = (x: number, y: number, r: number): void => {
    const found = likeness(seen, x, y, r);
    if (found.like > best.like) best = { x, y, r, ...found };
  };
  const closer = (from: number): Ring => {
    for (let step = from; step > 0.005; step /= 2) {
      const { x, y, r } = best;
      for (const dy of [-1, 0, 1]) for (const dx of [-1, 0, 1]) for (const dr of [-1, 0, 1]) look(x + dx * step * size, y + dy * step * size, r + dr * step * size);
    }
    return best;
  };
  if (before) {
    best = { ...before, like: 0 };
    if (closer(STEP).like >= SURE.like) return best;
  }
  for (let r = FROM * size; r <= TO * size; r *= 1.09)
    for (let y = r; y <= seen.high - r; y += STEP * size) for (let x = r; x <= seen.wide - r; x += STEP * size) look(x, y, r);
  return best.like < WORTH ? best : closer(STEP / 2);
}

/** How much slower or faster than the ring it may turn, because both are held in hands. */
const TURNS = { least: 0.45, most: 1.55 };
/** How far from its way it may be, in turns. */
const OFF = 0.035;
const FORGETS_S = 2.4;

/** Looks through a camera until it is sure that it sees a flame that somebody shows. Only one that burns now turns. */
export class Beholder {
  private sights: { at: number; turned: number }[] = [];
  private before: Ring | undefined;

  /** How sure it is by now, 0 to 1. `at` is when this was seen, in seconds. */
  see(seen: Seen, at: number): number {
    const found = findRing(seen, this.before);
    const { like, turned } = found;
    this.before = like >= SURE.like ? found : undefined;
    this.sights = this.sights.filter((one) => at - one.at < FORGETS_S);
    if (like >= SURE.like) {
      const before = this.sights.at(-1);
      /* A turn has no end, so each is counted on from the one before. */
      const on = before ? before.turned + ((((turned - before.turned + 0.5) % 1) + 1) % 1) - 0.5 : turned;
      this.sights.push({ at, turned: on });
    }
    return this.sure();
  }

  private sure(): number {
    const { sights } = this;
    if (sights.length < 3) return sights.length * 0.05;
    const [first, last] = [sights[0]!, sights.at(-1)!];
    const n = sights.length;
    const [at, turned] = [sights.reduce((sum, one) => sum + one.at, 0) / n, sights.reduce((sum, one) => sum + one.turned, 0) / n];
    const pace = sights.reduce((sum, one) => sum + (one.at - at) * (one.turned - turned), 0) / sights.reduce((sum, one) => sum + (one.at - at) ** 2, 0);
    const off = Math.sqrt(sights.reduce((sum, one) => sum + (one.turned - turned - pace * (one.at - at)) ** 2, 0) / n);
    const along = Math.min(1, n / SURE.times, (last.at - first.at) / SURE.seconds);
    const isTurning = pace * TURNS_IN_S > TURNS.least && pace * TURNS_IN_S < TURNS.most && off < OFF;
    return isTurning ? along : Math.min(along, 0.3);
  }
}
