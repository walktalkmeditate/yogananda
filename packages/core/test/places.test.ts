import { describe, expect, it } from "vitest";
import { PLACES, placeBeside } from "../src/places.ts";

describe("the seven places", () => {
  it("begin at the altar of five, follow the flame down the line of gurus, and end within", () => {
    expect(PLACES).toEqual(["altar", "jesus", "babaji", "lahiri-mahasaya", "sri-yukteswar", "yogananda", "within"]);
  });

  it("lead from one to the next, and back", () => {
    expect(placeBeside("babaji", 1)).toBe("lahiri-mahasaya");
    expect(placeBeside("babaji", -1)).toBe("jesus");
  });

  it("have nothing before the first or after the last", () => {
    expect(placeBeside("altar", -1)).toBeUndefined();
    expect(placeBeside("within", 1)).toBeUndefined();
  });

  it("have nothing beside a place that isn't one of them", () => {
    expect(placeBeside("delhi", 1)).toBeUndefined();
  });
});
