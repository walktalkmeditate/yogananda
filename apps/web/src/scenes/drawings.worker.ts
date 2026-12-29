import type { Asked, Finished } from "./drawings.ts";
import { SCENES } from "./index.ts";

const answer = (finished: Finished) => postMessage(finished, { transfer: Object.values(finished.drawings ?? {}) });

addEventListener("message", ({ data: { number, id } }: MessageEvent<Asked>) => {
  const drawn = Object.entries(SCENES[id]?.textures?.() ?? {}).map(
    /* The shaders want the colors as they were drawn, not already dimmed by how clear they are. */
    async ([name, canvas]) => [name, await createImageBitmap(canvas, { premultiplyAlpha: "none" })] as const,
  );
  Promise.all(drawn).then(
    (made) => answer({ number, drawings: Object.fromEntries(made) }),
    () => answer({ number }),
  );
});
