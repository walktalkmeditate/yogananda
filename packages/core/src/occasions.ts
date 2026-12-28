import { dayKey } from "./calendar.ts";
import { fullMoonIn } from "./moon.ts";

/** A night when lamps fill the water at these masters' altars. */
export interface Occasion {
  id: string;
  name: string;
  masters: string[];
}

const EVERYONE = ["jesus", "babaji", "lahiri-mahasaya", "sri-yukteswar", "yogananda"];

const DAYS: Record<string, Occasion> = {
  "03-07": { id: "yogananda-passing", name: "The day Yogananda died, 1952", masters: ["yogananda"] },
  "03-09": { id: "sri-yukteswar-passing", name: "The day Sri Yukteswar died, 1936", masters: ["sri-yukteswar"] },
  "09-26": { id: "lahiri-mahasaya-passing", name: "The day Lahiri Mahasaya died, 1895", masters: ["lahiri-mahasaya"] },
  "12-25": { id: "christmas", name: "Christmas", masters: ["jesus"] },
};

/**
 * India honors its teachers at July's full moon, on the day whose sunrise comes before it.
 * Sunrise there is near 5:30 and India runs 5:30 ahead of UTC, so that day is the full moon's UTC date.
 */
function guruPurnima(year: number): string {
  return `07-${String(fullMoonIn(year, 7).getUTCDate()).padStart(2, "0")}`;
}

export function occasionOn(date: Date): Occasion | undefined {
  const day = dayKey(date);
  if (day === guruPurnima(date.getFullYear())) {
    return { id: "guru-purnima", name: "Guru Purnima, the full moon that honors teachers", masters: EVERYONE };
  }
  return DAYS[day];
}
