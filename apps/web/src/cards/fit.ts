const SIZES = [60, 54, 48, 43, 38, 34, 30, 28, 26];
/** How wide a letter of Eczar is on average, and how high a row, as shares of the type size. */
const [LETTER, ROW] = [0.52, 1.26];

/** The rows of a verse aren't broken, unless they would have to be smaller than this. */
const SMALLEST_VERSE = 28;

/** The largest size at which the words fit the room for them. */
export function textSizeFor(words: string, room: { width: number; height: number }): number {
  const fits = (size: number) => {
    const across = Math.floor(room.width / (size * LETTER));
    const rows = words.split("\n").reduce((sum, row) => sum + Math.max(1, Math.ceil(row.length / across)), 0);
    return rows * size * ROW <= room.height;
  };
  const rows = words.split("\n");
  const whole = (size: number) => size >= SMALLEST_VERSE && Math.max(...rows.map(({ length }) => length)) * size * LETTER <= room.width;
  return (rows.length > 1 && SIZES.find((size) => whole(size) && fits(size))) || (SIZES.find(fits) ?? SIZES.at(-1)!);
}
