/** An altar as someone last saw it, and when it looks like that. */
export interface Look {
  key: string;
  place: string;
  wide: number;
  high: number;
  /** Between which hours of the clock. They can go below 0 and past 24. */
  from: number;
  to: number;
  /** When it was taken, and when its day is over, in milliseconds. */
  at: number;
  ends: number;
  /** On which day the lamps had last been lit then, as the altar keeps it. */
  tended: string | null;
}

interface Page {
  recall(key: string): string | null;
  now: Date;
  wide: number;
  high: number;
  /** What the address asks for. */
  search: string;
  show(picture: string): void;
}

/**
 * Shows an altar as it last looked, before anything of it has been loaded, if it looks like that now.
 * The page has this function in it word for word, so it can't use anything from outside itself.
 */
export function showLastLook(place: string, { recall, now, wide, high, search, show }: Page): void {
  try {
    if (/[?&](?:hour|day|color|still|lit)\b/.test(search)) return;
    const looks = JSON.parse(recall("looks") ?? "[]") as Look[];
    const clock = now.getHours() + now.getMinutes() / 60;
    const look = looks.find(
      (one) => one.place === place && one.wide === wide && one.high === high && now.getTime() < one.ends && one.tended === recall("altar.tended") && (clock - one.from + 48) % 24 <= one.to - one.from,
    );
    const picture = look && recall(`look ${look.key}`);
    if (picture) show(picture);
  } catch {
    /* The altar comes up by itself then. */
  }
}

/** The hours of the sky in which it hardly changes: by day, and by night. */
const STEADY = [[8, 16], [20, 28], [-4, 4]] as const;
/** How long before and after the sky looks the same at any other hour. */
const NEAR_H = 0.6;
const round = (hours: number): number => Math.round(hours * 100) / 100;

/** Between which hours of the clock the sky looks as it does now, at this hour of the sky and of the clock. */
export function stretchOf(sky: number, clock: number): [from: number, to: number] {
  const [from, to] = STEADY.find(([begins, ends]) => sky >= begins && sky <= ends) ?? [sky - NEAR_H, sky + NEAR_H];
  return [round(from + clock - sky), round(to + clock - sky)];
}
