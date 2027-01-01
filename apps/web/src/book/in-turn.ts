/** How long the light has to rest at a chapter before its thing comes, and how long one stays when there is another. */
const [COMES_AFTER_MS, STAYS_MS] = [240, 7000];

interface Given<T> {
  /** Gets a thing ready to be shown, or nothing when it can't be had. */
  ready(id: string): Promise<T | undefined>;
  show(thing: T): void;
  letGo(): void;
  isLookedAt(): boolean;
  still(): boolean;
}

/** Shows things one after the other, and begins again. Whatever was called away while it got ready is never shown. */
export class InTurn<T> {
  private turn = 0;
  private next: ReturnType<typeof setTimeout> | undefined;

  constructor(private readonly given: Given<T>) {}

  call(ids: string[], which = 0): void {
    const turn = ++this.turn;
    clearTimeout(this.next);
    this.given.letGo();
    this.next = setTimeout(() => void this.show(ids, which, turn), this.given.still() ? 0 : COMES_AFTER_MS);
  }

  private async show(ids: string[], which: number, turn: number): Promise<void> {
    const thing = await this.given.ready(ids[which]!);
    if (!thing || turn !== this.turn) return;
    this.given.show(thing);
    if (ids.length > 1 && !this.given.still()) this.goOnLater(ids, (which + 1) % ids.length);
  }

  /** While someone looks at a thing, it stays. */
  private goOnLater(ids: string[], which: number): void {
    this.next = setTimeout(() => (this.given.isLookedAt() ? this.goOnLater(ids, which) : this.call(ids, which)), STAYS_MS);
  }
}
