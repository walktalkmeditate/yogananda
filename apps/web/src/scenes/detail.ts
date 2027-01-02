const FRAMES = 30;
/** How long a frame may take on most screens, and on one that has shown it can go twice as fast. */
const [COMFORTABLE_MS, QUICK_MS] = [19, 11.5];
/** Two frames this close together are only seen on a quick screen. Closer still, and one of them was late. */
const [QUICKEST_MS, QUICK_SCREEN_MS] = [6, 10.5];
/** Frames that are this far apart, and never closer, are all that a screen with 48 or 50 beats a second can show. */
const [SLOW_SCREEN_MS, SLOWEST_SCREEN_MS] = [18, 21];
const STEPS = [1, 0.8, 0.64, 0.5];
/** How much longer than the pace that a device holds a frame may take. */
const EASY = 1.25;
/** How many stretches of comfortable frames there are before more detail is tried again. Each time, it waits twice as long. */
const TRIES_AFTER = 10;

/** What is known about a device: how finely it can draw, and the pace that it holds by itself, however little is drawn. */
export interface Known {
  detail: number;
  pace?: number;
}

/**
 * How finely to draw, from 1 down to a half, given how long each frame took.
 * A screen only shows a frame on its next beat, so it can take more than one step until drawing less makes frames
 * faster. If even the least doesn't, the device is holding the pace itself (Low Power Mode does), so detail goes
 * back up and that pace is accepted.
 * Whatever slowed it may also have been over in a moment, so more detail is tried again later.
 * A frame that was late for another reason (`isDisturbed`) says nothing about that, and neither does one long pause.
 * `found` hears about the device once something is known, and not what was only tried on the way.
 */
export function keepDetail(from: Known = { detail: 1 }, found?: (known: Known) => void): (took: number, isDisturbed?: boolean) => number {
  let step = Math.max(0, STEPS.findIndex((detail) => detail <= from.detail));
  let known = step;
  let accepted = from.pace && from.pace * EASY;
  let isQuick = false;
  let lowered: { from: number; pace: number } | undefined;
  let [comfortable, triesAfter] = [0, TRIES_AFTER];
  let warm = false;
  let stretch: number[] = [];

  const know = (pace?: number): void => {
    known = step;
    found?.({ detail: STEPS[step]!, ...(pace && { pace }) });
  };

  return (took, isDisturbed) => {
    if (took > 1000 || isDisturbed) return STEPS[step]!;
    if (warm && took > QUICKEST_MS && took < QUICK_SCREEN_MS) isQuick = true;
    stretch.push(took);
    if (stretch.length < FRAMES) return STEPS[step]!;
    const [shortest, longest] = [Math.min(...stretch), Math.max(...stretch)];
    const pace = (stretch.reduce((sum, one) => sum + one, 0) - longest) / (FRAMES - 1);
    stretch = [];
    if (!warm) {
      warm = true;
      return STEPS[step]!;
    }

    const isAllItShows = shortest > SLOW_SCREEN_MS && pace < SLOWEST_SCREEN_MS;
    const isLate = !isAllItShows && pace > (accepted ?? (isQuick ? QUICK_MS : COMFORTABLE_MS));
    const hasNotHelped = isLate && lowered !== undefined && pace > lowered.pace * 0.92;
    const isLowest = step === STEPS.length - 1;
    if (hasNotHelped && isLowest) {
      step = lowered!.from;
      accepted = pace * EASY;
      lowered = undefined;
      know(pace);
    } else if (isLate && !isLowest) {
      if (!hasNotHelped) lowered = { from: step, pace };
      step += 1;
      comfortable = 0;
    } else {
      if (step !== known) know();
      lowered = undefined;
      comfortable += 1;
      if (step > 0 && comfortable >= triesAfter) {
        step -= 1;
        comfortable = 0;
        triesAfter *= 2;
      }
    }
    return STEPS[step]!;
  };
}
