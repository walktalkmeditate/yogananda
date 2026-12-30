const FRAMES = 30;
/** How long a frame may take on most screens, and on one that has shown it can go twice as fast. */
const [COMFORTABLE_MS, QUICK_MS] = [24, 11.5];
/** Two frames this close together are only seen on a quick screen. Closer still, and one of them was late. */
const [QUICKEST_MS, QUICK_SCREEN_MS] = [6, 10.5];
const LOWEST = 0.5;

/**
 * How finely to draw, from 1 down to a half, given how long each frame took.
 * If drawing less doesn't make frames faster, the device is holding the pace itself
 * (Low Power Mode does), so detail goes back up and that pace is accepted.
 */
export function keepDetail(): (took: number) => number {
  let detail = 1;
  let accepted: number | undefined;
  let isQuick = false;
  let lowered: { from: number; pace: number } | undefined;
  let warm = false;
  let total = 0;
  let count = 0;

  return (took) => {
    if (took > 1000) return detail;
    if (warm && took > QUICKEST_MS && took < QUICK_SCREEN_MS) isQuick = true;
    total += took;
    count += 1;
    if (count < FRAMES) return detail;
    const pace = total / count;
    total = 0;
    count = 0;
    if (!warm) {
      warm = true;
      return detail;
    }

    if (lowered && pace > lowered.pace * 0.92) {
      detail = lowered.from;
      accepted = pace * 1.25;
      lowered = undefined;
    } else if (pace > (accepted ?? (isQuick ? QUICK_MS : COMFORTABLE_MS)) && detail > LOWEST) {
      lowered = { from: detail, pace };
      detail = Math.max(LOWEST, detail * 0.8);
    } else {
      lowered = undefined;
    }
    return detail;
  };
}
