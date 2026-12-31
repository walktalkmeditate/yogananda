import { expect, it } from "vitest";
import { KEEPSAKES, ONE_ALTAR } from "../src/index.ts";

it.each(ONE_ALTAR)("%s has something of his own on his altar, and it says where it is told", (id) => {
  expect(KEEPSAKES[id]!.says).toMatch(/^“.+” (Chapter \d+|Matthew \d+:\d+)$/);
});
