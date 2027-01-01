import { alwaysStill } from "./clock.ts";

let movedAt = performance.now();
export const moved = (): void => {
  movedAt = performance.now();
};
for (const kind of ["pointermove", "pointerdown", "keydown", "wheel", "touchmove"]) addEventListener(kind, moved, { passive: true });

/** How long the visitor has been still, in seconds. */
export const stillness = (): number => (alwaysStill ? Infinity : (performance.now() - movedAt) / 1000);
