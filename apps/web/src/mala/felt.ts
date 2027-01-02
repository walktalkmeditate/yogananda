import type { Felt } from "@yogananda/core";
import { phoneHere } from "../phone/phone.ts";

/** In milliseconds: how long it is felt, and in between, how long it isn't. */
const IN_A_BROWSER: Record<Felt, number[]> = { bead: [7], last: [7, 80, 12], guru: [24, 110, 24] };

export const touched = (): void => phoneHere()?.touched();

/** Felt in the thumb. An app has finer ways to do that, and a browser only does it on some phones. */
export function feel(what: Felt): void {
  const phone = phoneHere();
  if (phone) phone.feel(what);
  else navigator.vibrate?.(IN_A_BROWSER[what]);
}
