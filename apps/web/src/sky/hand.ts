/** How far a finger has to go until it turns the sky, in pixels, and how soon it has to leave again to have touched something. */
const [SLIDES_PX, TOUCHES_MS] = [6, 450];
/** A hand that hasn't moved for so long before it leaves lets go of a sky at rest. */
const RESTS_MS = 60;
/** In radians: how far a pixel turns it. */
const TURNS = 0.0052;
/** How much a wheel pushes, and two fingers on a pad, which a browser tells of as a wheel with the control key, and the most that one turn of it does. */
const [WHEELS, PADS, MOST, LINE_PX] = [0.022, 0.09, 4, 30];

interface Meant {
  /** A hand that comes, and one that lets go without moving, stop what goes by itself. */
  holds(): void;
  /** In radians, and in radians a second. */
  turns(right: number, down: number, seconds: number): void;
  pinches(before: number, now: number): void;
  pushes(by: number): void;
  touches(x: number, y: number): void;
  /** Whether something is under the mouse. */
  finds(x: number, y: number): boolean;
}

/** What hands do to the sky: one turns it or touches something, two go out and in, and so does a wheel. */
export function follow(canvas: HTMLCanvasElement, meant: Meant): { isHeld(): boolean } {
  const hands = new Map<number, { x: number; y: number; at: number }>();
  let apart: number | undefined;
  let one: { x: number; y: number; at: number; slides: boolean } | undefined;

  canvas.addEventListener("pointerdown", ({ pointerId, clientX: x, clientY: y, timeStamp: at, button }) => {
    if (button) return;
    canvas.setPointerCapture(pointerId);
    hands.set(pointerId, { x, y, at });
    one = hands.size === 1 ? { x, y, at, slides: false } : undefined;
    apart = undefined;
    meant.holds();
  });
  canvas.addEventListener("pointermove", ({ pointerId, pointerType, clientX: x, clientY: y, timeStamp: at }) => {
    const before = hands.get(pointerId);
    if (!before) {
      if (pointerType === "mouse") canvas.toggleAttribute("data-over", meant.finds(x, y));
      return;
    }
    hands.set(pointerId, { x, y, at });
    const [a, b] = hands.values();
    if (a && b) {
      const now = Math.max(1, Math.hypot(a.x - b.x, a.y - b.y));
      if (apart) meant.pinches(apart, now);
      apart = now;
      return;
    }
    if (one) one.slides ||= Math.hypot(x - one.x, y - one.y) > SLIDES_PX;
    if (one && !one.slides) return;
    meant.turns((x - before.x) * TURNS, (y - before.y) * TURNS, Math.max(0.004, (at - before.at) / 1000));
  });
  const lift = ({ type, pointerId, clientX: x, clientY: y, timeStamp: at }: PointerEvent): void => {
    const before = hands.get(pointerId);
    if (!before) return;
    hands.delete(pointerId);
    if (at - before.at > RESTS_MS) meant.holds();
    apart = undefined;
    const isTouch = type === "pointerup" && one && !one.slides && at - one.at < TOUCHES_MS;
    one = undefined;
    if (isTouch) meant.touches(x, y);
  };
  canvas.addEventListener("pointerup", lift);
  canvas.addEventListener("pointercancel", lift);
  canvas.addEventListener(
    "wheel",
    (event) => {
      event.preventDefault();
      const by = event.deltaMode ? event.deltaY * LINE_PX : event.deltaY;
      meant.pushes(Math.max(-MOST, Math.min(MOST, by * (event.ctrlKey ? PADS : WHEELS))));
    },
    { passive: false },
  );
  return { isHeld: () => hands.size > 0 };
}
