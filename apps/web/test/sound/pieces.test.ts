import { describe, expect, it } from "vitest";
import { inPieces } from "../../src/sound/pieces.ts";

describe("inPieces", () => {
  it("cuts a chapter's sound into pieces that make it again", () => {
    expect(inPieces(new Uint8Array([1, 2, 3, 4, 5]), 2).map((piece) => [...piece])).toEqual([[1, 2], [3, 4], [5]]);
  });
});
