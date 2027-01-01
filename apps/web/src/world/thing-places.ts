import { across, middle, type Pane } from "./layout.ts";
import { Matrix4 } from "three";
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

/** How much of the slant is taken out of what stands to one side. All of it would look pasted on. */
const UPRIGHT = 0.8;

/**
 * Sets a thing down. The eye is before the middle of the altar, so whatever stands far to one side would be seen from
 * the side, with its round top slanting. It is turned a little to face the eye, as things are when an altar is laid.
 */
export function put({ group }: Thing, { x, y, z, scale }: Placed, eye: Eye): void {
  group.position.set(x, y, z);
  group.scale.setScalar(scale);
  group.updateMatrix();
  group.matrixAutoUpdate = false;
  const slant = (-UPRIGHT * (x - eye.x)) / (eye.far - z);
  group.matrix.setPosition(0, 0, 0).premultiply(new Matrix4().makeShear(0, 0, 0, 0, slant, 0)).setPosition(x, y, z);
  group.matrixWorldNeedsUpdate = true;
}
