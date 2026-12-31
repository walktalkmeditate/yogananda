import relief from "./relief.webp";
import shape from "./shape.webp";
import waters from "./waters.json?url";

/** What the map is drawn from. tools/india/make.py makes them. */
export const [RELIEF, SHAPE, WATERS] = [relief.src, shape.src, waters];
export const FILES = [RELIEF, SHAPE, WATERS];
