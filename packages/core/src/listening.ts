/** When a voice that reads aloud stops by itself: never, where the chapter ends, or after so many minutes of listening. */
export type Until = "never" | "chapter" | number;

/** How long the lamp takes to go down before that, in seconds. */
const LOWERS_S = 120;

/** The end of an evening's listening. */
export class Dusk {
  readonly until: Until;
  private heard = 0;

  constructor(until: Until) {
    this.until = until;
  }

  /** So many more seconds were listened to. A voice that was stopped for a while loses none of its minutes. */
  listen(seconds: number): void {
    this.heard += seconds;
  }

  /** How many seconds are left until it, when there are so many left of the chapter. */
  left(ofChapter: number): number {
    if (this.until === "never") return Infinity;
    return this.until === "chapter" ? ofChapter : Math.max(0, this.until * 60 - this.heard);
  }

  /** Whether the minutes are over. The voice may still finish its sentence. */
  get isOver(): boolean {
    return this.left(Infinity) === 0;
  }

  /** How far the lamp has gone down, 0 to 1. */
  lowered(ofChapter: number): number {
    return Math.max(0, 1 - this.left(ofChapter) / LOWERS_S);
  }
}

export function timeLeft(seconds: number): string {
  const minutes = Math.round(seconds / 60);
  if (seconds < 60) return "less than a minute";
  return minutes === 1 ? "1 minute" : `${minutes} minutes`;
}
