/** Where the visitor's eye is: across and up from the middle of the window, and how far in front of it, in window heights. */
export interface Eye {
  x: number;
  y: number;
  far: number;
}

export interface Frustum {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

/**
 * The view through a window by an eye that needn't be in front of its middle. The window itself, at depth 0, stays
 * exactly where it is however the eye moves, and what is behind it shifts, as it does through a real one.
 * So whatever stands at depth 0 lies under the part of the page it was measured from.
 */
export function throughWindow({ x, y, far }: Eye, wide: number, near: number): Frustum {
  const scale = near / far;
  return {
    left: (-wide / 2 - x) * scale,
    right: (wide / 2 - x) * scale,
    top: (0.5 - y) * scale,
    bottom: (-0.5 - y) * scale,
  };
}

/** The place at some depth behind (less than 0) or before the window that is seen at this point of it. */
export function seenAt(point: { x: number; y: number }, depth: number, eye: Eye): { x: number; y: number } {
  const reach = (eye.far - depth) / eye.far;
  return { x: eye.x + (point.x - eye.x) * reach, y: eye.y + (point.y - eye.y) * reach };
}

/** Where in the window a place is seen. The other way around from `seenAt`. */
export function seenFrom(place: { x: number; y: number; z: number }, eye: Eye): { x: number; y: number } {
  const reach = eye.far / (eye.far - place.z);
  return { x: eye.x + (place.x - eye.x) * reach, y: eye.y + (place.y - eye.y) * reach };
}
