import { STICK } from "@yogananda/core";

/** A finger that is only scrolling past doesn't break it. The same as for picking up a flame. */
const TAKEN_AFTER_MS = 170;
const TAKEN_BY_PX = 5;
/** A finger that stays where it is this long wants to see it from near. */
const STAYS_MS = 480;

interface Given {
  /** How tall a whole stick is there, in pixels. */
  whole(): number;
  /** How many minutes it has now. */
  minutes(): number;
  /** It is pulled or pushed to so many. */
  slid(minutes: number): void;
  tapped(x: number, y: number): void;
  /** A finger rests on it. */
  held?(): void;
  /** The next five minutes, by key. */
  next(way: 1 | -1): number;
}

/** Lets a hand take the incense: touch it, hold it, or slide along it to its length. It does the same from afar and from near. */
export function takesInHand(element: HTMLElement, given: Given): void {
  let hand: { id: number; y: number; from: number; far: number } | undefined;
  let [isTaken, waiting, staying] = [false, 0, 0];
  const take = (): void => {
    isTaken = true;
    clearTimeout(waiting);
  };
  const letGo = (): void => {
    clearTimeout(waiting);
    clearTimeout(staying);
    hand = undefined;
    isTaken = false;
  };
  element.addEventListener("pointerdown", (event) => {
    if (event.button !== 0 || hand) return;
    hand = { id: event.pointerId, y: event.clientY, from: given.minutes(), far: 0 };
    element.setPointerCapture(event.pointerId);
    waiting = window.setTimeout(take, TAKEN_AFTER_MS);
    if (given.held)
      staying = window.setTimeout(() => {
        if (!hand || hand.far > TAKEN_BY_PX) return;
        letGo();
        given.held!();
      }, STAYS_MS);
  });
  element.addEventListener("pointermove", (event) => {
    if (hand?.id !== event.pointerId) return;
    hand.far = Math.max(hand.far, Math.abs(event.clientY - hand.y));
    if (event.pointerType !== "touch" && hand.far > TAKEN_BY_PX) take();
    if (isTaken && hand.far > TAKEN_BY_PX) given.slid(hand.from + ((hand.y - event.clientY) / given.whole()) * STICK.whole);
  });
  element.addEventListener("pointerup", (event) => {
    if (hand?.id !== event.pointerId) return;
    const isTap = hand.far <= TAKEN_BY_PX;
    letGo();
    if (isTap) given.tapped(event.clientX, event.clientY);
  });
  element.addEventListener("pointercancel", letGo);
  element.addEventListener("touchmove", (event) => isTaken && event.cancelable && event.preventDefault(), { passive: false });
  element.addEventListener("contextmenu", (event) => event.preventDefault());
  element.addEventListener("click", (event) => event.stopPropagation());
  element.addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key === " ") given.tapped(NaN, NaN);
    else if (event.key === "ArrowUp" || event.key === "ArrowRight") given.slid(given.next(1));
    else if (event.key === "ArrowDown" || event.key === "ArrowLeft") given.slid(given.next(-1));
    else if (event.key === "Home") given.slid(STICK.least);
    else if (event.key === "End") given.slid(STICK.most);
    else return;
    event.preventDefault();
  });
}
