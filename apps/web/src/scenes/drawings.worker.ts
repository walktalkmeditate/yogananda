import { drawAll, type Finished } from "./drawings.ts";
import { SCENES } from "./index.ts";

const answer = (finished: Finished) =>
  postMessage(finished, { transfer: Object.values(finished.drawings ?? {}).map(({ data }) => data.buffer) });

addEventListener("message", ({ data: id }: MessageEvent<string>) => {
  try {
    answer({ id, drawings: drawAll(SCENES[id]!) });
  } catch {
    answer({ id });
  }
});
