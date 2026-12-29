import { describe, expect, it } from "vitest";
import { sizeOf } from "../../src/altar/setting.ts";

describe("sizeOf", () => {
  it("sets a short line large", () => {
    expect(sizeOf("The kingdom of God is within you.")).toBe("large");
  });
  it("sets a longer one smaller, so the altar still fits the window", () => {
    expect(sizeOf("Divine contemplation must not be made an excuse for material carelessness. ".repeat(2))).toBe("medium");
  });
  it("sets the longest smallest", () => {
    expect(sizeOf("a word ".repeat(32))).toBe("small");
  });
  it("counts the lines of a verse, however short they are", () => {
    expect(sizeOf("When I stumble,\nThou art sure;\nWhen I die\nThou art my life.")).toBe("medium");
  });
});
