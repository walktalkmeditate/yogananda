/** A part of the page in the window's own measure: window heights from its middle, with up as more. */
export interface Pane {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** The window's shape, and how to turn the page's pixels into its measure. */
export interface Window {
  wide: number;
  high: number;
}

export const paneOf = (box: { left: number; top: number; right: number; bottom: number }, { wide, high }: Window): Pane => ({
  left: (box.left - wide / 2) / high,
  right: (box.right - wide / 2) / high,
  top: 0.5 - box.top / high,
  bottom: 0.5 - box.bottom / high,
});

/** A point of the page in the window's own measure. */
export const onWindow = ({ x, y }: { x: number; y: number }, { wide, high }: Window): { x: number; y: number } => ({ x: (x - wide / 2) / high, y: 0.5 - y / high });

/** Back to the page's pixels. */
export const pixelOf = ({ x, y }: { x: number; y: number }, { wide, high }: Window): { x: number; y: number } => ({ x: x * high + wide / 2, y: (0.5 - y) * high });

export const middle = ({ left, right }: Pane): number => (left + right) / 2;
export const across = ({ left, right }: Pane): number => right - left;
export const tall = ({ top, bottom }: Pane): number => top - bottom;
