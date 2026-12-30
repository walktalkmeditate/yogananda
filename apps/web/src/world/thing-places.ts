import { across, middle, type Pane } from "./layout.ts";
import type { Thing } from "./things.ts";
import { type Eye, seenAt } from "./window-camera.ts";

export interface Placed {
  x: number;
  y: number;
  z: number;
  scale: number;
}

/**
 * Where something stands on a level top, so that its foot is seen where the page says and it is as wide as there.
 * The lower in the window, the nearer it is.
 */
export function onTop(pane: Pane, top: number, eye: Eye, foot = pane.bottom): Placed {
  const reach = (top - eye.y) / (foot - eye.y);
  const z = eye.far * (1 - reach);
  return { x: seenAt({ x: middle(pane), y: foot }, z, eye).x, y: top, z, scale: across(pane) * reach };
}

export function put({ group }: Thing, { x, y, z, scale }: Placed): void {
  group.position.set(x, y, z);
  group.scale.setScalar(scale);
}
