const FRAMES = 30;
const COMFORTABLE_MS = 24;
const LOWEST = 0.5;

/**
 * How finely to draw, from 1 down to a half, given how long each frame took.
 * If drawing less doesn't make frames faster, the device is holding the pace itself
 * (Low Power Mode does), so detail goes back up and that pace is accepted.
 */
export function keepDetail(): (took: number) => number {
  let detail = 1;
  let accepted = COMFORTABLE_MS;
  let lowered: { from: number; pace: number } | undefined;
  let warm = false;
  let total = 0;
  let count = 0;

  return (took) => {
    if (took > 1000) return detail;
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
    } else if (pace > accepted && detail > LOWEST) {
      lowered = { from: detail, pace };
      detail = Math.max(LOWEST, detail * 0.8);
    } else {
      lowered = undefined;
    }
    return detail;
  };
}
