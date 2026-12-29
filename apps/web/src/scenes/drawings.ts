import type { Scene } from "./stage.ts";

/** A scene's pictures, by the name the shader knows each by. */
export type Drawings = Record<string, TexImageSource>;

export interface Asked {
  number: number;
  id: string;
}
export interface Finished {
  number: number;
  /** Missing if the worker couldn't draw. */
  drawings?: Record<string, ImageBitmap>;
}

const onThePage = (scene: Scene): Drawings => scene.textures?.() ?? {};

let worker: Worker | undefined;
let broken = false;
let asked = 0;
const waiting = new Map<number, (finished: Finished) => void>();

function hire(): Worker {
  const hired = new Worker(new URL("./drawings.worker.ts", import.meta.url), { type: "module" });
  hired.addEventListener("message", ({ data }: MessageEvent<Finished>) => {
    waiting.get(data.number)?.(data);
    waiting.delete(data.number);
  });
  hired.addEventListener("error", () => {
    broken = true;
    waiting.forEach((finish, number) => finish({ number }));
    waiting.clear();
  });
  return hired;
}

/**
 * Draws a scene's pictures away from the page. The city of Benares alone is thirty thousand strokes, and drawing it
 * here would stop everything for more than a second. Where that isn't possible, they are drawn on the page.
 */
export async function drawingsFor(id: string, scene: Scene): Promise<Drawings> {
  if (!scene.textures) return {};
  if (broken || typeof Worker === "undefined" || typeof OffscreenCanvas === "undefined") return onThePage(scene);
  worker ??= hire();
  asked += 1;
  const number = asked;
  const { drawings } = await new Promise<Finished>((finish) => {
    waiting.set(number, finish);
    worker!.postMessage({ number, id } satisfies Asked);
  });
  return drawings ?? onThePage(scene);
}
