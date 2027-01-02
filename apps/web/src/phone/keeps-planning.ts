import { showLamp } from "./lamp.ts";
import { planAhead } from "./plan-ahead.ts";

/** Each time somebody comes, from whatever page they see first. What the page needs for itself goes before it. */
const AFTER_MS = 2500;
const again = (): void => {
  planAhead().catch((error: unknown) => console.error(error));
  showLamp();
};
setTimeout(again, AFTER_MS);
document.addEventListener("visibilitychange", () => document.visibilityState === "visible" && again());
