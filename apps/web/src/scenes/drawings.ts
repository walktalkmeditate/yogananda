import type { Scene } from "./stage.ts";

/** A drawing as plain pixels, the way the graphics card takes it. */
export interface Pixels {
  width: number;
  height: number;
  data: Uint8Array<ArrayBuffer>;
}
export type Drawings = Record<string, Pixels>;

export interface Finished {
  id: string;
  /** Missing if the worker couldn't draw. */
  drawings?: Drawings;
}

export function drawAll(scene: Scene): Drawings {
  return Object.fromEntries(
    Object.entries(scene.textures?.() ?? {}).map(([name, canvas]) => {
      const { width, height } = canvas;
      const { data } = canvas.getContext("2d")!.getImageData(0, 0, width, height);
      return [name, { width, height, data: new Uint8Array(data.buffer as ArrayBuffer) }];
    }),
  );
}

let worker: Worker | undefined;
const waiting = new Map<string, (finished: Finished) => void>();

/**
 * Draws a scene's pictures away from the page. The city of Benares alone is thirty thousand strokes, and drawing it
 * here would stop everything for more than a second. A browser that can't draw in a worker draws on the page.
 */
export async function drawingsFor(id: string, scene: Scene): Promise<Drawings> {
  if (!scene.textures) return {};
  if (typeof Worker === "undefined" || typeof OffscreenCanvas === "undefined") return drawAll(scene);
  if (!worker) {
    worker = new Worker(new URL("./drawings.worker.ts", import.meta.url), { type: "module" });
    worker.addEventListener("message", ({ data }: MessageEvent<Finished>) => {
      waiting.get(data.id)?.(data);
      waiting.delete(data.id);
    });
    worker.addEventListener("error", () => {
      waiting.forEach((finish, one) => finish({ id: one }));
      waiting.clear();
    });
  }
  const { drawings } = await new Promise<Finished>((finish) => {
    waiting.set(id, finish);
    worker!.postMessage(id);
  });
  return drawings ?? drawAll(scene);
}
