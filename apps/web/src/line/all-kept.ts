import { type Kept, type Saved, type Sat, type Settings, SETTINGS, settingsIn } from "@yogananda/core";
import { incenseHere } from "../altar/incense.ts";
import { keep, recall } from "../altar/keep.ts";
import { finished, keepFinished, keepPlace, keepSaints, place, saints } from "../book/kept.ts";

/** All that somebody would miss if this device were lost. Each is kept in the browser under its own name. */
export function allKept(): Kept {
  /* A stick may have burned down since the altar was last open. */
  incenseHere().look();
  const at = place();
  return {
    saves: recall<Saved[]>("saves", []),
    saints: saints(),
    finished: finished(),
    ...(at && { place: at }),
    sats: recall<Sat[]>("sats", []),
    settings: settings(),
  };
}
const settings = (): Settings => settingsIn(Object.fromEntries(SETTINGS.map((name) => [name, recall<unknown>(name, undefined)])));

export function keepAll(all: Kept): void {
  keep("saves", all.saves);
  keepSaints(all.saints);
  keepFinished(all.finished);
  if (all.place) keepPlace(all.place);
  keep("sats", all.sats);
  for (const name of SETTINGS) if (all.settings[name] !== undefined) keep(name, all.settings[name]);
}
