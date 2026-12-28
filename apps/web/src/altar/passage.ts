/**
 * How far the visitor has come from one altar to the next, 0 to 1. `furthest` is as far as the page can scroll,
 * which on a phone whose address bar has folded away stops short of the last altar's top.
 */
export function passage(scrolled: number, from: number, to: number, furthest: number): number {
  return (scrolled - from) / (Math.min(to, furthest) - from);
}
