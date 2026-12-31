import { Color, Texture } from "three";
import { describe, expect, it, vi } from "vitest";
import { orPlain } from "../../src/world/texture.ts";

describe("a photograph that something is painted with", () => {
  it("is itself when it comes", async () => {
    const photograph = new Texture();
    expect(await orPlain(Promise.resolve(photograph), new Color("#401018"))).toBe(photograph);
  });
  it("is one plain color when it doesn't, so that the altar still stands", async () => {
    const said = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const plain = await orPlain(Promise.reject(new Error("no signal")), new Color("#ffffff"));
    expect(plain.image).toMatchObject({ width: 1, height: 1, data: new Uint8Array([255, 255, 255, 255]) });
    expect(said).toHaveBeenCalledOnce();
  });
});
