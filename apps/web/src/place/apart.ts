export type Box = Record<"left" | "right" | "top" | "bottom", number>;
interface Move {
  x: number;
  y: number;
}

/** In pixels: how near a name may come to another, and to the edge of the window. */
const CLEAR = 2;

const movedBy = ({ left, right, top, bottom }: Box, { x, y }: Move): Box => ({ left: left + x, right: right + x, top: top + y, bottom: bottom + y });
const touches = (a: Box, b: Box): boolean => a.left < b.right + CLEAR && b.left < a.right + CLEAR && a.top < b.bottom + CLEAR && b.top < a.bottom + CLEAR;
const far = ({ x, y }: Move): number => Math.hypot(x, y);

/** How far each name has to move so that it lies over no other, over nothing that stays, and in the window. The first ones are moved least. */
export function apart(names: Box[], stays: Box[], { wide, high }: { wide: number; high: number }): Move[] {
  const placed = [...stays];
  return names.map((name) => {
    const inWindow = ({ x, y }: Move): Move => ({
      x: Math.max(CLEAR - name.left, Math.min(wide - CLEAR - name.right, x)),
      y: Math.max(CLEAR - name.top, Math.min(high - CLEAR - name.bottom, y)),
    });
    const isFree = (move: Move): boolean => !placed.some((other) => touches(movedBy(name, move), other));
    /** To just beside, over or under whatever it touches. */
    const waysOut = (from: Move): Move[] =>
      placed
        .filter((other) => touches(movedBy(name, from), other))
        .flatMap(({ left, right, top, bottom }) => [
          { x: left - CLEAR - name.right, y: from.y },
          { x: right + CLEAR - name.left, y: from.y },
          { x: from.x, y: top - CLEAR - name.bottom },
          { x: from.x, y: bottom + CLEAR - name.top },
        ])
        .map(inWindow);

    const start = inWindow({ x: 0, y: 0 });
    let [ways, tried] = [[start], new Set<string>()];
    let move = start;
    while (ways.length) {
      const next = ways.reduce((best, way) => (far(way) < far(best) ? way : best));
      if (isFree(next)) {
        move = next;
        break;
      }
      tried.add(`${next.x} ${next.y}`);
      ways = [...ways, ...waysOut(next)].filter(({ x, y }) => !tried.has(`${x} ${y}`));
    }
    placed.push(movedBy(name, move));
    return move;
  });
}
