import type { Coming, Felt, LampLight, Ring, Turned } from "@yogananda/core";

/** How a phone just moved: how it was turned, for how many seconds, and how it was pushed, across and up, in meters a second and second again. */
export interface Moved extends Turned {
  seconds: number;
  pushed: { x: number; y: number };
}

/** A line that the phone tells by itself: whose it is, what it says and where it is from, and the page that a touch opens. */
export interface Told extends Coming {
  who: string;
  says: string;
  from: string;
  opens: string;
}

/** A sitting as the phone keeps it, whatever page is open and however dark the screen is: when its incense was lit, how long it burns, and its bells, each so many seconds after that. */
export interface KeptSitting {
  at: number;
  minutes: number;
  bells: { at: number; ring: Ring }[];
}

/** A recording that the phone keeps itself, or is fetching: how much of it has come, 0 to 1, and where the page hears it once that is all. */
export interface Recorded {
  address: string;
  made: string;
  share: number;
  at: string;
}

/** The lamp on the phone's home screen: until when it burns, if it was lit, by the clock on the wall, and the light it stands in. */
export interface KeptLamp {
  until?: string;
  light: LampLight[];
}

/**
 * What an app adds to the page. apps/phone/phone.js puts it there before anything else runs, and also answers for the phone
 * wherever a browser would: the screen that stays on, a tick in the hand, a screen that is turned and filled, and sharing.
 */
export interface Phone {
  /** Where the recordings are, because an app doesn't hold them. */
  from: string;
  onMove(hears: (moved: Moved) => void): void;
  /** Whether the phone lets the app tell of something. It asks its owner the first time. */
  mayTell(): Promise<boolean>;
  /** Tells these lines when their time comes, and none that were planned before. */
  plan(lines: Told[]): Promise<void>;
  /** Keeps a sitting to its end. One that it keeps already goes on as it is. */
  sit(sitting: KeptSitting): Promise<void>;
  /** The sitting is over before its time. */
  rise(): Promise<void>;
  /** Shows the lamp on the home screen as it is on the altar. */
  lamp(lamp: KeptLamp): Promise<void>;
  /** A thumb lies on a bead, and whatever it will feel has to come at once. */
  touched(): void;
  feel(what: Felt): void;
  /** Lets the keyboard lie over the page, which otherwise makes room for it. For a place to write that stands above it anyway. */
  layKeyboardOver(isOver: boolean): void;
  recordings(): Promise<Recorded[]>;
  /** Fetches one to be kept, whatever page is open and however dark the screen is. It is there once `recordings` says so, and couldn't be fetched if that no longer knows of it. */
  fetchRecording(address: string, made: string): Promise<void>;
  letGoOf(address: string): Promise<void>;
  /** The spares that are there: the one that came along with the phone's own backup, and on an iPhone the one in its owner's iCloud. */
  spares(): Promise<string[]>;
  keepSpare(spare: string): Promise<void>;
  /** One has just come from iCloud, where another phone of theirs wrote it. */
  onSpare(hears: () => void): void;
  /** Asks where to keep a file, and says whether it is kept. */
  save(file: File): Promise<boolean>;
}
declare global {
  interface Window {
    phone?: Phone;
  }
}

/** Nothing in a browser. */
export const phoneHere = (): Phone | undefined => (globalThis as { phone?: Phone }).phone;

/** The address of a page for somebody else, who has only the site. */
export const onTheSite = (path: string): string => new URL(path, phoneHere()?.from ?? location.origin).href;
