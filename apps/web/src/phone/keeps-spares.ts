import { SETTINGS } from "@yogananda/core";
import { keep, onKeep, recall } from "../altar/keep.ts";
import { allKept, keepAll } from "../line/all-kept.ts";
import { phoneHere } from "./phone.ts";
import { spareOf, takenIn } from "./spare.ts";

/** Under this name an installation of the app keeps its own. */
const ME = "spare-by";
/** Somebody's place in the book changes with every sentence. That is written down as they leave. */
const AT_ONCE = new Set<string>(["saves", "saints", "finished", "sats", ...SETTINGS]);
const SOON_MS = 1000;

/** Everything that somebody would miss is written down for the phone's own backup as well, and comes back from there. */
export async function keepsSpares(): Promise<void> {
  const phone = phoneHere();
  if (!phone) return;
  let me = recall<string | undefined>(ME, undefined);
  let written: string | undefined;

  const write = async (): Promise<void> => {
    const spare = me && spareOf(allKept(), me);
    if (!spare || spare === written) return;
    written = spare;
    await phone.keepSpare(spare);
  };
  const takeIn = async (): Promise<void> => {
    const spares = await phone.spares();
    written ??= spares[0];
    const before = allKept();
    const all = takenIn(before, spares, me);
    const [isNew, isMore] = [me === undefined, JSON.stringify(all) !== JSON.stringify(before)];
    me ??= crypto.randomUUID();
    if (isMore) keepAll(all);
    keep(ME, me);
    await write();
    /* The altar that is open doesn't know yet of all that came back. Where nothing can be kept, nothing did. */
    if (isNew && isMore && recall(ME, undefined) === me) location.reload();
  };
  await takeIn();

  const later = (work: () => Promise<void>) => (): void => void work().catch((error: unknown) => console.error(error));
  let soon = 0;
  onKeep((key) => {
    if (!AT_ONCE.has(key)) return;
    clearTimeout(soon);
    soon = window.setTimeout(later(write), SOON_MS);
  });
  phone.onSpare(later(takeIn));
  document.addEventListener("visibilitychange", () => document.visibilityState === "hidden" && later(write)());
}
