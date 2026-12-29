import { Blessing } from "@yogananda/core";
import type { Stay } from "./carry.ts";

/** How large the light under a hand is, and how near the flame a pointer that isn't pressed counts as a hand, in pixels. */
const [REACH, NEAR] = [74, 210];
/** Light that is carried away rises, in pixels a second, and is gone in this many seconds. */
const [RISES, GOES_S] = [46, 1.6];
/** A mouse that rests this long has been left where it is. A finger hasn't. */
const LEFT_THERE_MS = 6000;

interface Hand {
  x: number;
  y: number;
  held: boolean;
  /** Its own light, which goes on fading after it has lifted. */
  light: number;
  /** When it counts as gone if it hasn't moved, in the page's own time. */
  until: number;
}

/**
 * The end of arati. The flame stands before the altar, and whoever is there holds their hands to it: fingers on the
 * glass, a pointer brought near, or a key held down. Light gathers under them, and they carry it to their eyes.
 */
export function holdHandsTo(at: Stay["at"], say: (words: string) => void, done: () => void): Stay {
  const root = document.documentElement;
  const blessing = new Blessing();
  const hands = new Map<number | string, Hand>();
  const listening = new AbortController();
  const listen = <K extends keyof WindowEventMap>(name: K, hear: (event: WindowEventMap[K]) => void) =>
    addEventListener(name, hear, { signal: listening.signal, capture: true, passive: false });

  const hold = (name: number | string, x: number, y: number, until = Infinity) => hands.set(name, { x, y, held: true, light: blessing.light, until });
  const follow = (event: PointerEvent) => {
    const { pointerId, clientX: x, clientY: y, pointerType, type } = event;
    /* What can still be pressed is a way to leave. */
    if (type === "pointerdown" && (event.target as Element).closest("a, button")) return void (blessing.over = true);
    const flame = at();
    const near = pointerType === "mouse" && Math.hypot(x - flame.x, y - flame.y + flame.size / 2) < NEAR;
    const hand = hands.get(pointerId);
    if (near || type === "pointerdown" || (hand?.held && pointerType !== "mouse")) hold(pointerId, x, y, pointerType === "mouse" ? performance.now() + LEFT_THERE_MS : Infinity);
    else if (hand) hand.held = false;
  };
  const lift = ({ pointerId, pointerType }: PointerEvent) => {
    const hand = hands.get(pointerId);
    if (hand && pointerType !== "mouse") hand.held = false;
  };
  const liftAll = () => hands.forEach((hand) => (hand.held = false));
  const isKey = (event: KeyboardEvent) => event.key === " " || event.key === "Enter";
  listen("pointerdown", follow);
  listen("pointermove", follow);
  listen("pointerup", lift);
  listen("pointercancel", lift);
  listen("pointerout", (event) => event.relatedTarget === null && event.pointerType === "mouse" && liftAll());
  listen("blur", (event) => event.target === window && liftAll());
  listen("keydown", (event) => {
    if (event.key === "Escape") {
      event.stopPropagation();
      blessing.over = true;
    }
    if (!isKey(event)) return;
    event.preventDefault();
    const { x, y, size } = at();
    for (const side of [-1, 1]) hold(`key${side}`, x + side * REACH * 1.15, y - size * 0.4);
  });
  listen("keyup", (event) => isKey(event) && [...hands].forEach(([name, hand]) => typeof name === "string" && (hand.held = false)));
  root.dataset["blessing"] = "";
  say("Hold your hands to the light.");

  let told = false;
  return {
    at,
    step(flame, seconds) {
      if (!blessing.over) blessing.step([...hands.values()].some(({ held }) => held), seconds);
      for (const [name, hand] of hands) {
        if (performance.now() > hand.until) hand.held = false;
        if (hand.held) hand.light = blessing.light;
        else {
          hand.y -= RISES * seconds;
          hand.light -= seconds / GOES_S;
        }
        if (hand.light <= 0 && !hand.held) hands.delete(name);
      }
      const heldFirst = [...hands.values()].sort((a, b) => Number(b.held) - Number(a.held));
      flame.hands = heldFirst.map(({ x, y, light }) => ({ x, y, reach: REACH, light }));
      if (blessing.received && !told) {
        told = true;
        say("Now carry it to your eyes.");
      }
      return blessing.over;
    },
    done() {
      listening.abort();
      delete root.dataset["blessing"];
      done();
    },
  };
}
