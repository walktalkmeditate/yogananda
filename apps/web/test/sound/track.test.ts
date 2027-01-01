import { describe, expect, it } from "vitest";
import { FRAME_S, trackOf } from "../../src/sound/track.ts";

/** What stands for a bell here: three frames of 192 bytes, as tools/bells/make.sh makes them. */
const bell = new Uint8Array(3 * 192).fill(7);

/** What the recording is made of, frame after frame: how many of silence, and of a bell. */
function told(parts: Uint8Array[]): [what: "silence" | "bell", frames: number][] {
  const all: [what: "silence" | "bell", frames: number][] = [];
  for (const part of parts) {
    const [what, frames] = part[0] === 7 ? (["bell", part.length / 192] as const) : (["silence", part.length / 24] as const);
    if (all.at(-1)?.[0] === what) all.at(-1)![1] += frames;
    else all.push([what, frames]);
  }
  return all;
}

describe("the recording of a sitting", () => {
  it("is silence, with each bell at its moment", () => {
    expect(told(trackOf([{ at: 10 * FRAME_S, sound: bell }, { at: 50 * FRAME_S, sound: bell }]))).toEqual([["silence", 10], ["bell", 3], ["silence", 37], ["bell", 3]]);
  });
  it("begins with a bell that rings at once", () => {
    expect(told(trackOf([{ at: 0, sound: bell }]))).toEqual([["bell", 3]]);
  });
  it("leaves out a bell whose moment is over", () => {
    expect(told(trackOf([{ at: -4, sound: bell }, { at: 2 * FRAME_S, sound: bell }]))).toEqual([["silence", 2], ["bell", 3]]);
  });
  it("lasts for hours to the very moment", () => {
    const [silence] = told(trackOf([{ at: 3 * 3600, sound: bell }]));
    expect(silence![1] * FRAME_S).toBeCloseTo(3 * 3600, 6);
  });
  it("is made of frames that a player knows, with nothing in them", () => {
    const [first] = trackOf([{ at: FRAME_S, sound: bell }]);
    expect([...first!]).toEqual([0xff, 0xf3, 0x14, 0xc4, ...Array.from({ length: 20 }, () => 0)]);
  });
  it("is a minute of silence if there is no bell in it yet", () => {
    expect(told(trackOf([]))).toEqual([["silence", 2500]]);
  });
});
