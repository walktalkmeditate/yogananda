/** In seconds: how long one thing stirs, and how long all lie quiet in between, while some haven't been found and once they all have. */
const [STIRS, QUIET, QUIET_ONCE_FOUND] = [2.2, 3.4, 15];
/** Nothing starts to stir before someone who has been still this long. */
const SITTING = 7;
/** A thing that has been found waits this many turns. */
const TURNS_FOUND = 3;

/** One thing on the altar stirs now and then, for whoever hasn't touched it yet. */
export class Inviting {
  /** What stirs now, and how far it has come from beginning to end, 0 to 1. */
  now: { id: string; along: number } | undefined;
  private readonly found: Set<string>;
  private readonly waited: Map<string, number>;
  private readonly things: readonly string[];
  private quiet = 0;

  constructor(things: readonly string[], found: readonly string[]) {
    this.things = things;
    this.found = new Set(found);
    this.waited = new Map(things.map((id, i) => [id, things.length - i]));
  }

  /** `still` is how long the visitor has been still, in seconds. */
  step(still: number, seconds: number): void {
    if (this.now) {
      this.now = { ...this.now, along: this.now.along + seconds / STIRS };
      if (this.now.along >= 1) this.now = undefined;
      return;
    }
    if (still > SITTING) return;
    this.quiet += seconds;
    if (this.quiet < (this.things.every((id) => this.found.has(id)) ? QUIET_ONCE_FOUND : QUIET)) return;
    this.quiet = 0;
    const next = this.longestWaiting();
    if (!next) return;
    for (const id of this.things) this.waited.set(id, this.waited.get(id)! + 1);
    this.waited.set(next, 0);
    this.now = { id: next, along: 0 };
  }

  private longestWaiting(): string | undefined {
    const due = (id: string) => this.waited.get(id)! - (this.found.has(id) ? TURNS_FOUND : 0);
    return [...this.things].sort((a, b) => due(b) - due(a))[0];
  }

  find(id: string): void {
    this.found.add(id);
    if (this.now?.id === id) this.now = undefined;
  }
}
