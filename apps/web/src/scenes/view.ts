export interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** A place in a scene, in its own units. */
export type Spot = [x: number, y: number];

/** How a scene is fitted into a window. */
export interface Framing {
  width: number;
  /** How far down the view the horizon sits, 0 to 1. */
  horizon(portrait: boolean): number;
  /** How large the scene is drawn for the shape of the view. */
  scale(aspect: number): number;
}

/** Where things lie on an altar, in its own pixels. */
export interface Layout {
  wide: number;
  /** How much of the altar's height fits in the window. */
  high: number;
  /** The front edge of the ledge, where the words begin. */
  ledge: number;
  picture: Box;
  /** Every picture on the altar. */
  pictures: Box[];
  /** The altar's own lamp, and on the altar of five, the middle one. */
  lamp: Box;
  /** On the altar of five, how far along the ledge each lamp on it stands, from left to right. */
  lamps: number[];
}

/** What a scene needs to know about the window, in its own units. */
export interface View extends Layout {
  /** A phone held upright shows less of the scene. */
  portrait: boolean;
  /** The scene's left, right and top edges in this window. */
  left: number;
  right: number;
  top: number;
  /** One scene unit, and how far down the horizon lies, in the altar's pixels. */
  unit: number;
  horizon: number;
}

/** How deep the top of the ledge is. The shader draws it at the same size. */
export const LIP = 0.052;
/** The carved frame's width, as a share of its picture's. The shader draws it at the same size. */
export const FRAME = 0.105;

export function viewOf(scene: Framing, layout: Layout): View {
  const { wide, high, ledge, picture, pictures, lamp, lamps } = layout;
  const aspect = wide / high;
  const portrait = aspect < 0.8;
  const unit = high * scene.scale(aspect);
  const horizon = high * scene.horizon(portrait);
  const across = (x: number) => scene.width - (wide - x) / unit;
  const down = (y: number) => (y - horizon) / unit;
  const within = ({ left, top, right, bottom }: Box): Box => ({ left: across(left), top: down(top), right: across(right), bottom: down(bottom) });
  return {
    wide,
    high,
    portrait,
    unit,
    horizon,
    left: across(0),
    right: scene.width,
    top: down(0),
    ledge: down(ledge),
    picture: within(picture),
    pictures: pictures.map(within),
    lamp: within(lamp),
    lamps: lamps.map(across),
  };
}
