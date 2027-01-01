import { createHash } from "node:crypto";

/** Bytes: about four minutes of the voice. */
const PIECE = 2 * 1024 * 1024;

export function inPieces(sound: Uint8Array<ArrayBuffer>, length = PIECE): Uint8Array<ArrayBuffer>[] {
  return Array.from({ length: Math.ceil(sound.length / length) }, (_, i) => sound.slice(i * length, (i + 1) * length));
}

/** What worker/pieces.ts needs to know to send a sound's pieces as one file. */
export const wholeOf = (sound: Uint8Array<ArrayBuffer>): string =>
  JSON.stringify({ size: sound.length, piece: PIECE, tag: createHash("sha256").update(sound).digest("hex").slice(0, 16) });
