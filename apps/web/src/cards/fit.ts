const SIZES = [60, 54, 48, 43, 38, 34, 30, 26];
/** How wide a letter of Eczar is on average, and how high a row, as shares of the type size. */
const [LETTER, ROW] = [0.52, 1.26];

/** The largest size at which the words fit the room for them. */
export function textSizeFor(words: string, room: { width: number; height: number }): number {
  const fits = (size: number) => {
    const across = Math.floor(room.width / (size * LETTER));
    const rows = words.split("\n").reduce((sum, row) => sum + Math.max(1, Math.ceil(row.length / across)), 0);
    return rows * size * ROW <= room.height;
  };
  return SIZES.find(fits) ?? SIZES.at(-1)!;
}
