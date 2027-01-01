/** The seven places, in the order the flame goes: all five together, then each down the line of gurus, and then whoever is there. */
export const PLACES = ["altar", "jesus", "babaji", "lahiri-mahasaya", "sri-yukteswar", "yogananda", "within"] as const;

export function placeBeside(place: string, way: 1 | -1): string | undefined {
  const at = PLACES.findIndex((one) => one === place);
  return at < 0 ? undefined : PLACES[at + way];
}
