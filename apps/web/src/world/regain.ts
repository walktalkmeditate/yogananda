/** In milliseconds: how soon after someone is back a page looks at what it has left, and how long it then doesn't begin again. */
const [LOOKS_MS, ONCE_IN_MS] = [80, 30_000];
const BEGUN = "altar.regained";

interface Given {
  /** Whether the graphics card is gone now. */
  isGone(): boolean;
  /** Whether nobody would lose anything if the page began again. */
  mayBeginAgain(): boolean;
  beginAgain(): void;
  /** Draws on with a new canvas, and leaves everything else as it is. */
  goOn(): void;
  now(): number;
  /** When a page here last began again for this. */
  begun(): number | undefined;
  remember(at: number): void;
}

/**
 * A phone takes the graphics card from a page that is out of sight, and may never give it back. If it does, whatever was painted
 * on the way to it can be blank by then. So the page begins again when somebody comes back to it.
 */
export class Regain {
  private wasLost = false;

  constructor(private readonly given: Given) {}

  lost(): void {
    this.wasLost = true;
  }

  look(): void {
    const { given } = this;
    if (!this.wasLost && !given.isGone()) return;
    this.wasLost = false;
    const since = given.now() - (given.begun() ?? -Infinity);
    if (given.mayBeginAgain() && since > ONCE_IN_MS) {
      given.remember(given.now());
      given.beginAgain();
    } else if (given.isGone()) given.goOn();
  }
}

/** Sees to it that a page is whole again whenever somebody comes back to it. Most have nothing to lose by beginning again. */
export function regain(some: Partial<Pick<Given, "isGone" | "mayBeginAgain" | "goOn">> = {}): void {
  const page = new Regain({
    isGone: () => false,
    mayBeginAgain: () => true,
    goOn: () => undefined,
    ...some,
    beginAgain: () => location.reload(),
    now: Date.now,
    begun: () => Number(sessionStorage.getItem(BEGUN)) || undefined,
    remember: (at) => sessionStorage.setItem(BEGUN, String(at)),
  });
  let looks = 0;
  const lookSoon = (): void => {
    clearTimeout(looks);
    looks = window.setTimeout(() => document.hidden || page.look(), LOOKS_MS);
  };
  addEventListener("webglcontextlost", () => (page.lost(), lookSoon()), { capture: true });
  addEventListener("pageshow", lookSoon);
  document.addEventListener("visibilitychange", lookSoon);
}
