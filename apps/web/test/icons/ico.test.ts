import { describe, expect, it } from "vitest";
import { icoOf } from "../../src/icons/ico.ts";

describe("a favicon.ico", () => {
  const pictures = [{ size: 16, png: new Uint8Array([1, 2, 3]) }, { size: 256, png: new Uint8Array([4, 5]) }];
  const file = icoOf(pictures);
  const view = new DataView(file.buffer);
  it("says that it is an icon, and how many pictures it has", () => {
    expect([0, 2, 4].map((at) => view.getUint16(at, true))).toEqual([0, 1, 2]);
  });
  it("gives each picture's size, with 0 for 256", () => {
    expect([file[6], file[7], file[22], file[23]]).toEqual([16, 16, 0, 0]);
  });
  it("says where each picture is", () => {
    const found = [0, 1].map((i) => {
      const [long, from] = [view.getUint32(6 + i * 16 + 8, true), view.getUint32(6 + i * 16 + 12, true)];
      return [...file.slice(from, from + long)];
    });
    expect(found).toEqual([[1, 2, 3], [4, 5]]);
  });
});
