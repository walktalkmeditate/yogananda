/** Each frame lasts this long, in seconds: 576 samples, 24,000 to a second. tools/bells/make.sh makes the bells that way too. */
export const FRAME_S = 0.024;
/** A whole frame with no sound in it, at the lowest rate there is. */
const SILENT = Uint8Array.of(0xff, 0xf3, 0x14, 0xc4, ...new Array<number>(20).fill(0));
/** In frames: a minute. */
const PIECE = 2500;

const silence = (frames: number): Uint8Array<ArrayBuffer> => {
  const part = new Uint8Array(frames * SILENT.length);
  for (let i = 0; i < frames; i += 1) part.set(SILENT, i * SILENT.length);
  return part;
};
const A_MINUTE = silence(PIECE);

export interface Rung {
  /** In seconds from the beginning. */
  at: number;
  sound: Uint8Array<ArrayBuffer>;
}

/**
 * One recording of silence with bells in it, in parts to be played as a single file. A phone that is locked stops every
 * clock that a page has, but it plays a recording to its end.
 */
export function trackOf(rings: Rung[]): Uint8Array<ArrayBuffer>[] {
  if (!rings.length) return [A_MINUTE];
  const parts: Uint8Array<ArrayBuffer>[] = [];
  let along = 0;
  for (const { at, sound } of rings) {
    if (at < 0) continue;
    const wait = Math.max(0, Math.round(at / FRAME_S) - along);
    for (let i = PIECE; i <= wait; i += PIECE) parts.push(A_MINUTE);
    if (wait % PIECE) parts.push(silence(wait % PIECE));
    parts.push(sound);
    along += wait + sound.length / BELL_BYTES;
  }
  return parts;
}
/** How many bytes a frame of a bell has. */
const BELL_BYTES = 192;
