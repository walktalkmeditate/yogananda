/** Numbers from 0 to 1 that come out the same way every time. */
export function dice(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
}

const hash = (x: number, y: number): number => {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

/** Smooth noise from 0 to 1. */
export function noise(x: number, y: number): number {
  const [i, j] = [Math.floor(x), Math.floor(y)];
  const [u, v] = [x - i, y - j].map((t) => t * t * t * (t * (t * 6 - 15) + 10)) as [number, number];
  const top = hash(i, j) + (hash(i + 1, j) - hash(i, j)) * u;
  const bottom = hash(i, j + 1) + (hash(i + 1, j + 1) - hash(i, j + 1)) * u;
  return top + (bottom - top) * v;
}

/** Rolling ground: broad noise with finer noise on it. */
export function rolling(x: number, y: number, octaves = 5): number {
  let [sum, share] = [0, 0.5];
  for (let i = 0; i < octaves; i += 1) {
    sum += share * noise(x, y);
    [x, y] = [x * 1.62 + y * 1.18 + 17, y * 1.62 - x * 1.18 + 9.2];
    share *= 0.5;
  }
  return sum;
}

/** Mountains: sharp crests, with finer crests on their flanks and smooth ground between them. */
export function ridged(x: number, y: number, octaves = 7): number {
  let [sum, share, held] = [0, 0.5, 1];
  for (let i = 0; i < octaves; i += 1) {
    const crest = (1 - Math.abs(noise(x, y) * 2 - 1)) ** 2;
    sum += crest * share * held;
    held = Math.min(1, Math.max(0, crest * 1.9));
    [x, y] = [x * 1.6 + y * 1.2 + 31.4, y * 1.6 - x * 1.2 + 7.7];
    share *= 0.5;
  }
  return sum;
}
