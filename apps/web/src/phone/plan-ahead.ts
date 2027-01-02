import { type Coming, comings, leftOf, type Line, lineOfTheDay, placeOfZone, type Sat, type Stick } from "@yogananda/core";
import { keep, recall } from "../altar/keep.ts";
import { type Phone, phoneHere, type Told } from "./phone.ts";

/** A line as the apps hold it, in /lines.json: whose it is, and what it says and where it is from, as they are shown. */
export type Carried = Pick<Line, "day" | "master"> & Pick<Told, "who" | "says" | "from">;

/** The altar where the bell hangs that brings a line each day. */
export const bellAt = (): string | undefined => recall<string | null>("bell", null) ?? undefined;
export const hangBell = (at: string | undefined): void => keep("bell", at ?? null);

export function told(all: Coming[], lines: Carried[], at: string): Told[] {
  const his = at === "altar" ? lines : lines.filter(({ master }) => master === at);
  return all.map((coming) => {
    const line = lineOfTheDay(his, new Date(`${coming.day}T12:00`))!;
    return { ...coming, who: line.who, says: line.says, from: line.from, opens: at === "altar" ? "/" : `/${at}/` };
  });
}

async function plan(phone: Phone): Promise<Told[]> {
  const at = bellAt();
  if (!at) {
    await phone.plan([]);
    return [];
  }
  const lines = (await (await fetch("/lines.json")).json()) as Carried[];
  const now = Date.now();
  const stick = recall<Stick | null>("incense", null);
  const all = told(
    comings({
      sats: recall<Sat[]>("sats", []),
      now,
      ahead: (moment) => -new Date(moment).getTimezoneOffset(),
      place: placeOfZone(Intl.DateTimeFormat().resolvedOptions().timeZone),
      until: now + (stick ? leftOf(stick, now) * 60_000 : 0),
    }),
    lines,
    at,
  );
  await phone.plan(all);
  return all;
}

let planning: Promise<Told[]> = Promise.resolve([]);
/** Plans the lines of the next weeks anew, from what is known now. Somebody is here, so none comes today. */
export function planAhead(): Promise<Told[]> {
  const phone = phoneHere();
  if (!phone) return planning;
  planning = planning.catch(() => []).then(() => plan(phone));
  return planning;
}
