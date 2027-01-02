const FRAMES = 30;
/** How long a frame may take on most screens, and on one that has shown it can go twice as fast. */
const [COMFORTABLE_MS, QUICK_MS] = [19, 11.5];
/** Two frames this close together are only seen on a quick screen. Closer still, and one of them was late. */
const [QUICKEST_MS, QUICK_SCREEN_MS] = [6, 10.5];
const LOWEST = 0.5;
/** How many stretches of comfortable frames there are before more detail is tried again. Each time, it waits twice as long. */
const TRIES_AFTER = 10;

/**
 * How finely to draw, from 1 down to a half, given how long each frame took.
 * A screen only shows a frame on its next beat, so it can take more than one step until drawing less makes frames
 * faster. If even the least doesn't, the device is holding the pace itself (Low Power Mode does), so detail goes
 * back up and that pace is accepted.
 * Whatever slowed it may also have been over in a moment, so more detail is tried again later.
 * A frame that was late for another reason (`isDisturbed`) says nothing about that.
 */
export function keepDetail(from = 1): (took: number, isDisturbed?: boolean) => number {
  let detail = from;
  let accepted: number | undefined;
  let isQuick = false;
  let lowered: { from: number; pace: number } | undefined;
  let [comfortable, triesAfter] = [0, TRIES_AFTER];
  let warm = false;
  let total = 0;
  let count = 0;

  return (took, isDisturbed) => {
    if (took > 1000 || isDisturbed) return detail;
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

    const isLate = pace > (accepted ?? (isQuick ? QUICK_MS : COMFORTABLE_MS));
    const hasNotHelped = isLate && lowered !== undefined && pace > lowered.pace * 0.92;
    if (hasNotHelped && detail <= LOWEST) {
      detail = lowered!.from;
      accepted = pace * 1.25;
      lowered = undefined;
    } else if (isLate && detail > LOWEST) {
      if (!hasNotHelped) lowered = { from: detail, pace };
      detail = Math.max(LOWEST, detail * 0.8);
      comfortable = 0;
    } else {
      lowered = undefined;
      comfortable += 1;
      if (detail < 1 && comfortable >= triesAfter) {
        detail = Math.min(1, detail / 0.8);
        comfortable = 0;
        triesAfter *= 2;
      }
    }
    return detail;
  };
}
