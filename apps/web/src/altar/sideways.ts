import { PLACES } from "@yogananda/core";

/** `lock` is missing from TypeScript's own list, because Safari doesn't have it. */
interface Turning {
  lock?(way: "landscape"): Promise<void>;
}
type Box = Record<"left" | "right" | "top" | "bottom", number>;

/** A phone or a tablet that is held upright. Many people keep theirs from ever turning. */
export const upright = (): MediaQueryList => matchMedia("(orientation: portrait) and (pointer: coarse)");

let turning: Promise<boolean> | undefined;
/** Turns the screen itself, and says whether it did. Asked again on the way, it goes on with the one turn, because a second would break off the first. */
export const turnScreen = (page: Document, orientation: Turning | undefined): Promise<boolean> => (turning ??= fillAndTurn(page, orientation).finally(() => (turning = undefined)));

/** Only some browsers can, and only while the page fills the screen. */
async function fillAndTurn(page: Document, orientation: Turning | undefined): Promise<boolean> {
  if (!page.fullscreenEnabled || !orientation?.lock) return false;
  const wasFilled = page.fullscreenElement !== null;
  try {
    if (!wasFilled) await page.documentElement.requestFullscreen({ navigationUI: "hide" });
    await orientation.lock("landscape");
    return true;
  } catch {
    if (!wasFilled && page.fullscreenElement) await page.exitFullscreen();
    return false;
  }
}

/* Where the screen can't be turned, the altar is shown in a frame that lies on its side: src/pages/sideways.astro. In there every measure and every touch is right by itself. */
export const SIDEWAYS = "/sideways/";
const ALTARS: string[] = PLACES.map((place) => (place === "altar" ? "/" : `/${place}/`));
const A_DAY = /^\/day\/\d\d-\d\d\/$/;

export const sidewaysOf = (path: string): string => `${SIDEWAYS}#${path}`;

/** Which page stands in the frame. Only an altar may. */
export function altarIn(hash: string): string {
  const path = hash.slice(1);
  return ALTARS.includes(path) || A_DAY.test(path) ? path : "/";
}

/** Where something is in a room that lies on its side and is this high, if this is where it is on the page. */
export const uprightBox = ({ left, right, top, bottom }: Box, high: number): Box => ({ left: top, right: bottom, top: high - right, bottom: high - left });
