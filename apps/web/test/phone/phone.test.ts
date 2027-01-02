import { afterEach, expect, test, vi } from "vitest";
import { onTheSite } from "../../src/phone/phone.ts";

afterEach(() => vi.unstubAllGlobals());

test("what is shared from an app leads to the site, and not into the phone", () => {
  vi.stubGlobal("location", { origin: "capacitor://localhost" });
  expect(onTheSite("/day/05-04/")).toBe("capacitor://localhost/day/05-04/");
  vi.stubGlobal("phone", { from: "https://yogananda.app" });
  expect(onTheSite("/day/05-04/")).toBe("https://yogananda.app/day/05-04/");
});
