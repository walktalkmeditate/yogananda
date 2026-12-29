import { Blessing } from "@yogananda/core";
import type { Stay } from "./carry.ts";

/** How large the light under a hand is, and how near the flame a pointer that isn't pressed counts as a hand, in pixels. */
const [REACH, NEAR] = [74, 210];
/** Light that is carried away rises, in pixels a second. */
const RISES = 46;

interface Hand {
  x: number;
  y: number;
  held: boolean;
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

  const follow = (event: PointerEvent) => {
    const { pointerId, clientX: x, clientY: y, pointerType } = event;
    const flame = at();
    const near = pointerType === "mouse" && Math.hypot(x - flame.x, y - flame.y + flame.size / 2) < NEAR;
    if (near || event.type === "pointerdown") hands.set(pointerId, { x, y, held: true });
    else if (hands.has(pointerId)) hands.set(pointerId, { x, y, held: pointerType !== "mouse" && hands.get(pointerId)!.held });
  };
  const lift = ({ pointerId, pointerType }: PointerEvent) => {
    const hand = hands.get(pointerId);
    if (hand && pointerType !== "mouse") hand.held = false;
  };
  const isKey = (event: KeyboardEvent) => event.key === " " || event.key === "Enter";
  listen("pointerdown", follow);
  listen("pointermove", follow);
  listen("pointerup", lift);
  listen("pointercancel", lift);
  listen("keydown", (event) => {
    if (event.key === "Escape") {
      event.stopPropagation();
      blessing.over = true;
    }
    if (!isKey(event)) return;
    event.preventDefault();
    const { x, y, size } = at();
    for (const side of [-1, 1]) hands.set(`key${side}`, { x: x + side * REACH * 1.15, y: y - size * 0.4, held: true });
  });
  listen("keyup", (event) => isKey(event) && [...hands].forEach(([name, hand]) => typeof name === "string" && (hand.held = false)));
  root.dataset["blessing"] = "";
  say("Hold your hands to the light.");

  let told = false;
  return {
    at,
    step(flame, seconds) {
      if (!blessing.over) blessing.step([...hands.values()].some(({ held }) => held), seconds);
      for (const hand of hands.values()) if (!hand.held) hand.y -= RISES * seconds;
      flame.hands = [...hands.values()].map(({ x, y }) => ({ x, y, reach: REACH, light: blessing.light }));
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
