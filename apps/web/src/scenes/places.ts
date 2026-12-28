interface Point {
  x: number;
  y: number;
}

/** Room for the five marks down the right side. */
const MARKS = 66;
const LEFT_EDGE = 14;
const CLEAR = 26;

/**
 * Where a story's glint goes, in the section's own pixels. On a phone the picture covers much of the scene,
 * so a glint that would be behind it, or out of view, waits at the nearest place a finger can reach.
 */
export function besidePicture(
  at: Point,
  picture: { left: number; top: number; right: number; bottom: number },
  width: number,
): Point {
  const x = Math.min(width - MARKS, Math.max(LEFT_EDGE, at.x));
  const covered = x > picture.left && x < picture.right && at.y > picture.top && at.y < picture.bottom;
  if (!covered) return { x, y: at.y };
  const ways: Point[] = [
    { x: Math.max(LEFT_EDGE, picture.left - CLEAR), y: at.y },
    { x, y: picture.top - CLEAR },
  ];
  if (picture.right + CLEAR <= width - MARKS) ways.push({ x: picture.right + CLEAR, y: at.y });
  const far = (way: Point) => Math.hypot(way.x - x, way.y - at.y);
  return ways.reduce((nearest, way) => (far(way) < far(nearest) ? way : nearest));
}
