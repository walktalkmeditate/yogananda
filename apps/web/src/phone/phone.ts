import type { Turned } from "@yogananda/core";

/** How a phone just moved: how it was turned, for how many seconds, and how it was pushed, across and up, in meters a second and second again. */
export interface Moved extends Turned {
  seconds: number;
  pushed: { x: number; y: number };
}

/**
 * What an app adds to the page. apps/phone/phone.js puts it there before anything else runs, and also answers for the phone
 * wherever a browser would: the screen that stays on, a tick in the hand, and a screen that is turned and filled.
 */
export interface Phone {
  /** Where the recordings are, because an app doesn't hold them. */
  from: string;
  onMove(hears: (moved: Moved) => void): void;
}
declare global {
  interface Window {
    phone?: Phone;
  }
}

/** Nothing in a browser. */
export const phoneHere = (): Phone | undefined => (globalThis as { phone?: Phone }).phone;
