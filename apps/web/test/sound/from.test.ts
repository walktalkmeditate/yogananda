import { afterEach, expect, test } from "vitest";
import { heardAt } from "../../src/sound/from.ts";

afterEach(() => void delete (globalThis as { phone?: unknown }).phone);

test("on the site a recording is where it always was", () => {
  expect(heardAt("/voice/chapter-1.mp3")).toBe("/voice/chapter-1.mp3");
});
test("an app gets it from the site, but has its bells along", () => {
  Object.assign(globalThis, { phone: { from: "https://yogananda.app" } });
  expect(heardAt("/voice/chapter-1.mp3")).toBe("https://yogananda.app/voice/chapter-1.mp3");
  expect(heardAt("/voice/bell-temple.mp3")).toBe("/voice/bell-temple.mp3");
});
