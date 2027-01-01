/** In milliseconds: how soon after someone is back a page looks at what it has left, and how long it then doesn't begin again. */
const [LOOKS_MS, ONCE_IN_MS] = [80, 30_000];
const BEGUN = "altar.regained ";

interface Given {
  /** Whether the graphics card is gone now. */
  isGone(): boolean;
  /** Whether nobody would lose anything if the page began again. */
  mayBeginAgain(): boolean;
  beginAgain(): void;
  /** Draws on with a new canvas, and leaves everything else as it is. Not every page can. */
  goOn?: (() => void) | undefined;
  now(): number;
  /** When this page last began again. */
  begun(): number | undefined;
  /** Says whether the browser will know it afterward. */
  remember(at: number): boolean;
}

/**
 * A phone takes the graphics card from a page that is out of sight, and may never give it back. If it does, whatever was painted
 * on the way to it can be blank by then. So the page begins again when somebody comes back to it, or the next time it can.
 */
export class Regain {
  private isOwed = false;

  constructor(private readonly given: Given) {}

  lost(): void {
    this.isOwed = true;
  }

  /** Does what it can, and says in how many milliseconds there will be more to do, if nothing could be done yet. */
  look(): number | undefined {
    const { given } = this;
    this.isOwed ||= given.isGone();
    if (!this.isOwed) return undefined;
    const wait = (given.begun() ?? -Infinity) + ONCE_IN_MS - given.now();
    if (given.mayBeginAgain() && wait <= 0 && given.remember(given.now())) {
      given.beginAgain();
      return undefined;
    }
    if (!given.goOn) return wait > 0 ? wait : undefined;
    if (given.isGone()) given.goOn();
    return undefined;
  }
}

/**
 * Sees to it that a page is whole again whenever somebody comes back to it. Most have nothing to lose by beginning again.
 * One that had says so by calling what this returns, once it hasn't any more.
 */
export function regain(some: Partial<Pick<Given, "isGone" | "mayBeginAgain" | "goOn">> = {}): () => void {
  const key = BEGUN + location.pathname;
  const page = new Regain({
    isGone: () => false,
    mayBeginAgain: () => true,
    ...some,
    beginAgain: () => location.reload(),
    now: Date.now,
    begun() {
      try {
        return Number(sessionStorage.getItem(key)) || undefined;
      } catch {
        return undefined;
      }
    },
    remember(at) {
      try {
        sessionStorage.setItem(key, String(at));
        return true;
      } catch {
        return false;
      }
    },
  });
  let looks = 0;
  const lookIn = (ms: number): void => {
    clearTimeout(looks);
    looks = window.setTimeout(() => {
      const wait = document.hidden ? undefined : page.look();
      if (wait) lookIn(wait);
    }, ms);
  };
  addEventListener("webglcontextlost", () => (page.lost(), lookIn(LOOKS_MS)), { capture: true });
  addEventListener("pageshow", () => lookIn(LOOKS_MS));
  document.addEventListener("visibilitychange", () => lookIn(LOOKS_MS));
  return () => lookIn(LOOKS_MS);
}
