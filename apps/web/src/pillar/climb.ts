/** The pillar is measured in units of its own: its foot is at 0, and the tip of its flame at TALL. */
export const TALL = 10.6;
export const CHAPTERS = 48;
/** How high the first lamp stands, how much higher each next one, and how far around the pillar. */
export const [FIRST, NEXT, AROUND] = [1.3, 0.158, (2 * Math.PI) / 7.5];

/** Where a chapter's lamp is. Between two chapters there is the way from one to the other. */
export const heightOf = (chapter: number): number => FIRST + (chapter - 1) * NEXT;
export const angleOf = (chapter: number): number => (chapter - 1) * AROUND;

const within = (chapter: number, many: number): number => Math.min(many, Math.max(1, chapter));
export const chapterNear = (height: number): number => within(Math.round((height - FIRST) / NEXT) + 1, CHAPTERS);

/** Which chapter is at a line across the page, given the middle of each one's row. 2.5 is halfway from the second to the third. */
export function chapterAt(middles: number[], line: number): number {
  const next = middles.findIndex((middle) => middle > line);
  if (next === 0) return 1;
  if (next < 0) return middles.length;
  return next + (line - middles[next - 1]!) / (middles[next]! - middles[next - 1]!);
}

/** How quickly the light goes to where it is called, as a share of the way each second, and how many chapters it passes in a second at most. */
const [COMES, FASTEST] = [3.4, 24];
export function climb(at: number, to: number, seconds: number): number {
  const step = (to - at) * (1 - Math.exp(-seconds * COMES));
  const most = FASTEST * seconds;
  return at + Math.max(-most, Math.min(most, step));
}
