export interface Sized {
  size: number;
  png: Uint8Array;
}

const [HEADER, ENTRY] = [6, 16];

/** One favicon.ico out of PNG pictures. Google, and whoever asks for no other, takes this file and not the SVG. */
export function icoOf(pictures: Sized[]): Uint8Array<ArrayBuffer> {
  const from = HEADER + ENTRY * pictures.length;
  const file = new Uint8Array(from + pictures.reduce((sum, { png }) => sum + png.length, 0));
  const view = new DataView(file.buffer);
  view.setUint16(2, 1, true);
  view.setUint16(4, pictures.length, true);
  let at = from;
  pictures.forEach(({ size, png }, i) => {
    const entry = HEADER + ENTRY * i;
    /* A size of 256 is written as 0. */
    file.set([size % 256, size % 256], entry);
    view.setUint16(entry + 4, 1, true);
    view.setUint16(entry + 6, 32, true);
    view.setUint32(entry + 8, png.length, true);
    view.setUint32(entry + 12, at, true);
    file.set(png, at);
    at += png.length;
  });
  return file;
}
