import { altarDay, burnsUntil, lightThrough } from "@yogananda/core";
import { recall } from "../altar/keep.ts";
import { hourAt } from "../place/clock.ts";
import { phoneHere } from "./phone.ts";

/** The lamp on the home screen burns as long as the ones on the altar of five, which are lit once a day, and in the light of the same sun. */
export function showLamp(): void {
  const phone = phoneHere();
  if (!phone) return;
  const day = altarDay(new Date());
  const light = lightThrough((minute) => {
    const then = new Date();
    then.setHours(0, minute, 0, 0);
    return hourAt(then);
  });
  phone.lamp({ ...(recall("tended", "") === day && { until: burnsUntil(day) }), light }).catch((error: unknown) => console.error(error));
}
