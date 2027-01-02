import { Group } from "three";
import { looseEmber, show } from "./lights-over.ts";
import { type Eye, seenAt } from "./window-camera.ts";

interface At {
  x: number;
  y: number;
}

/** Where one is, as the window shows it, when it has come so far on its way, 0 to 1. */
type Way = (along: number) => At;

/** How long one is on its way, how large it is, in window heights, and how far before the pictures it goes. */
const [GOES_S, SIZE, BEFORE] = [17, 0.07, 0.07];

/** Small lights that go up and are gone. They are what was in the petals that fall from a flower somebody prayed into. */
export class Leaving {
  readonly group = new Group();
  private readonly lights = Array.from({ length: 4 }, () => ({ light: looseEmber(), age: Infinity, way: undefined as Way | undefined }));

  constructor() {
    for (const { light } of this.lights) {
      light.scale.setScalar(SIZE);
      light.renderOrder = 9;
      this.group.add(light);
    }
  }

  /** One sets out. */
  go(way: Way): void {
    const next = this.lights.reduce((one, other) => (other.age > one.age ? other : one));
    next.age = 0;
    next.way = way;
  }

  step(eye: Eye, passed: number): void {
    for (const one of this.lights) {
      one.age += passed;
      const along = one.age / GOES_S;
      show(one.light, along < 1 ? Math.min(0.8, along * 9, (1 - along) * 2.4) : 0);
      if (along >= 1 || !one.way) continue;
      const at = seenAt(one.way(along * along * (1.6 - 0.6 * along)), BEFORE, eye);
      one.light.position.set(at.x, at.y, BEFORE);
    }
  }
}
