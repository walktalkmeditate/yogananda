import { describe, expect, it } from "vitest";
import { lightAway } from "../src/light-away.ts";

const [MINUTE, HOUR, DAY, YEAR] = [60, 3600, 86_400, 365.25 * 86_400];

describe("how far the light of a sitting has come", () => {
  it.each([
    [1, "Its light has just left."],
    [10, "Its light is past the Moon by now."],
    [10 * MINUTE, "Its light is past the Sun by now."],
    [55 * MINUTE, "Its light is past Jupiter by now."],
    [5 * HOUR, "Its light is past Neptune by now."],
    [30 * DAY, "Its light is past Neptune by now."],
    [200 * DAY, "Its light is past Neptune by now, 200 days on its way to the nearest star."],
    [2 * YEAR, "Its light is past Neptune by now, two years on its way to the nearest star."],
    [5 * YEAR, "Its light is past the nearest star by now."],
    [9 * YEAR, "Its light is past Sirius by now."],
    [26 * YEAR, "Its light is past Vega by now."],
  ])("after %i seconds: %s", (seconds, words) => {
    expect(lightAway(seconds)).toBe(words);
  });

  it("has just left if the clock has gone back since", () => {
    expect(lightAway(-500)).toBe("Its light has just left.");
  });
});
