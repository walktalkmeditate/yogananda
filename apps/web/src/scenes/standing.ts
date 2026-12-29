import { type Afloat, OFFERED_AT_MOST } from "@yogananda/core";
import { FRAME, LIP, type Spot, type View } from "./view.ts";

/** Room around a lamp, in pixels, and room for the marks down the right side. */
const CLEAR = 15;
const MARKS = 44;

type Edge = number | ((x: number) => number);

/** The part of a scene a lamp may stand in. An upper or lower edge can follow a shore. */
export interface Area {
  left?: number;
  right?: number;
  top?: Edge;
  bottom?: Edge;
  /** How much room it needs all around, and over it, in pixels. */
  room?: number;
  headroom?: number;
}

const edge = (value: Edge, x: number) => (typeof value === "function" ? value(x) : value);
const clamp = (v: number, least: number, most: number) => Math.min(most, Math.max(least, v));
const distance = (a: Spot, b: Spot) => Math.hypot(a[0] - b[0], a[1] - b[1]);

/**
 * Where a lamp stands: where it was asked for, or as near as it can be seen.
 * The picture, the altar's own lamp, the ledge and the window's edges all hide what is behind them.
 */
export function standing(asked: Spot, view: View, { left = -9, right = 9, top = -9, bottom = 9, room = CLEAR, headroom = 2 * room }: Area = {}): Spot {
  const clear = room / view.unit;
  const { picture, lamp } = view;
  const radius = (picture.right - picture.left) / 2;
  const [midX, midY] = [picture.left + radius, picture.top + radius];
  const reach = radius * (1 + 2 * FRAME) + clear;

  const inArea = ([x, y]: Spot): Spot => {
    const across = clamp(x, Math.max(left, view.left + clear), Math.min(right, view.right - (MARKS - CLEAR + room) / view.unit));
    const lowest = Math.min(edge(bottom, across), view.ledge - LIP - clear);
    return [across, Math.min(lowest, Math.max(y, edge(top, across), view.top + headroom / view.unit))];
  };
  const behindPicture = ([x, y]: Spot) => (y < midY ? Math.hypot(x - midX, y - midY) : Math.abs(x - midX)) < reach - 1e-6;
  const behindLamp = ([x, y]: Spot) => x > lamp.left - clear / 2 && x < lamp.right + clear / 2 && y > lamp.top - clear / 2 && y < lamp.bottom + clear;
  const hidden = (at: Spot) => behindPicture(at) || behindLamp(at);

  /** The nearest ways out from behind the arch and from behind the lamp. */
  const waysOut = ([x, y]: Spot): Spot[] => {
    const half = y < midY ? Math.sqrt(Math.max(0, reach ** 2 - (y - midY) ** 2)) : reach;
    const over = Math.sqrt(Math.max(0, reach ** 2 - (x - midX) ** 2));
    return [
      [midX - half, y],
      [midX + half, y],
      [x, midY - over],
      [lamp.left - clear, y],
      [lamp.right + clear, y],
      [x, lamp.top - clear],
    ];
  };

  const here = inArea(asked);
  if (!hidden(here)) return here;
  const near = waysOut(here).map(inArea);
  const ways = [...near, ...near.flatMap(waysOut).map(inArea)].filter((way) => !hidden(way));
  return ways.reduce((best, way) => (distance(way, here) < distance(best, here) ? way : best), ways[0] ?? here);
}

/** How fine a grid the open places are looked for on, in pixels. */
const GRID = 9;
/** How far in from the window's edges those places keep, as a share of it, when there is room to spare. */
const [IN_FROM_SIDE, IN_FROM_TOP] = [0.07, 0.09];
const found = new WeakMap<View, Spot[]>();

/**
 * Places for lamps that were set without being carried: the first in the middle of the open part of the scene,
 * and each one after as far from the others as the room allows.
 */
export function openPlaces(view: View, area: Area): Spot[] {
  const known = found.get(view);
  if (known) return known;
  const step = GRID / view.unit;
  const open: Spot[] = [];
  const [from, to] = view.portrait
    ? [view.left, view.right]
    : [view.picture.right, view.right - (view.wide * IN_FROM_SIDE) / view.unit];
  const highest = view.top + (view.high * IN_FROM_TOP) / view.unit;
  for (let x = Math.max(area.left ?? -9, from); x < Math.min(area.right ?? 9, to); x += step) {
    for (let y = Math.max(edge(area.top ?? -9, x), highest); y < Math.min(edge(area.bottom ?? 9, x), view.ledge); y += step) {
      const at = standing([x, y], view, area);
      if (distance(at, [x, y]) < step / 4) open.push(at);
    }
  }
  const middle: Spot = [open.reduce((sum, [x]) => sum + x, 0) / open.length, open.reduce((sum, [, y]) => sum + y, 0) / open.length];
  const places: Spot[] = [];
  const room = open.map((at) => ({ at, clear: -distance(at, middle) }));
  while (room.length && places.length < OFFERED_AT_MOST) {
    const { at } = room.reduce((best, one) => (one.clear > best.clear ? one : best));
    for (const one of room) one.clear = places.length ? Math.min(one.clear, distance(one.at, at)) : distance(one.at, at);
    places.push(at);
  }
  /* In a window with hardly any room, lamps share the places there are. */
  if (!places.length) places.push(standing([(from + to) / 2, highest], view, area));
  for (let i = 0; places.length < OFFERED_AT_MOST; i += 1) places.push(places[i]!);
  found.set(view, places);
  return places;
}

/** The moon's radius, as a share of the window's height. */
export const MOON_SIZE = 0.03;

/** Where the moon is, whole and clear of the picture, as near as can be to the place the scene has for it. */
export const moonIn = (at: Spot, view: View): Spot => {
  const room = MOON_SIZE * view.high + 14;
  return standing(at, view, { bottom: -0.06, room, headroom: room });
};

/** The small movement of something afloat. */
export const bobbing = ([x, y]: Spot, { age, slot }: Afloat): Spot => [
  x + 0.004 * Math.sin(age * 0.23 + slot * 2.4),
  y + 0.0012 * Math.sin(age * 0.9 + slot * 1.7),
];
