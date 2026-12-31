import { Color, Texture } from "three";
import { afterEach, describe, expect, it, vi } from "vitest";
import { fetched, orPlain } from "../../src/world/texture.ts";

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

describe("a photograph on its way", () => {
  afterEach(() => vi.unstubAllGlobals());
  const picture = { width: 4, height: 3 };
  const answering = (answer: Response): void => {
    vi.stubGlobal("fetch", async () => answer);
    vi.stubGlobal("createImageBitmap", async (blob: Blob) => (blob.size === 3 ? picture : Promise.reject(new Error("not all of it"))));
  };

  it("comes even where Chrome can't read it as a blob, because its preload is still arriving", async () => {
    const answer = new Response(new Uint8Array([1, 2, 3]));
    answer.blob = () => Promise.reject(new TypeError("Failed to fetch"));
    answering(answer);
    expect((await fetched("/silk.webp")).image).toBe(picture);
  });
  it("keeps the color of its clear parts as it is, or the edges of trees and hills would be darkened twice", async () => {
    answering(new Response(new Uint8Array([1, 2, 3])));
    const made = vi.fn(async () => picture);
    vi.stubGlobal("createImageBitmap", made);
    await fetched("/trees.webp");
    expect(made).toHaveBeenCalledWith(expect.anything(), { premultiplyAlpha: "none", colorSpaceConversion: "none" });
  });
  it("hasn't come if the server had none", async () => {
    answering(new Response(new Uint8Array([1, 2, 3]), { status: 404 }));
    await expect(fetched("/silk.webp")).rejects.toThrow("404");
  });
});
