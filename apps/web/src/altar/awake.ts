/**
 * Asks the phone to keep its screen on, for as long as it is wanted. The phone lets go by itself whenever the page is
 * hidden or its battery is low, so it is asked again when the page is back in view, and at the next touch.
 */
export class StaysAwake {
  private wanted = false;
  private asking = false;
  private lock: WakeLockSentinel | undefined;

  constructor(
    private readonly page: Document,
    private readonly phone: WakeLock | undefined,
    /** Hears whether the phone agreed, each time it is asked. */
    private readonly tell: (on: boolean) => void,
  ) {
    for (const back of ["visibilitychange", "pointerup"]) page.addEventListener(back, () => void this.ask());
  }

  async keep(): Promise<void> {
    this.wanted = true;
    await this.ask();
  }

  async letGo(): Promise<void> {
    this.wanted = false;
    await this.lock?.release();
  }

  private async ask(): Promise<void> {
    if (!this.wanted || this.asking || this.lock || this.page.visibilityState !== "visible") return;
    this.asking = true;
    try {
      const lock = await this.phone?.request("screen");
      if (lock && !this.wanted) await lock.release();
      else if (lock) {
        this.lock = lock;
        lock.addEventListener("release", () => (this.lock = undefined));
      }
      if (this.wanted) this.tell(lock !== undefined);
    } catch {
      this.tell(false);
    } finally {
      this.asking = false;
    }
  }
}
