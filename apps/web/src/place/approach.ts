import { room } from "../scenes/room.ts";
import type { PlaceWorld } from "../world/place-world.ts";
import type { Stage } from "../world/stage.ts";
import { type Drift, nearTo, partWay, seenAtRest, seenWhile } from "../world/window-camera.ts";
import { find, less, smooth } from "./clock.ts";

/** In seconds: how long the way there takes, and the way back. */
const [COMES_S, GOES_S] = [1.5, 1.35];

interface Spot {
  x: number;
  y: number;
  z: number;
}

interface Way {
  /** What lies over the altar while the view is near. */
  view: HTMLElement;
  /** What is after the # of the address meanwhile. */
  hash: string;
  stage(): Stage | undefined;
  /** The middle of what is seen from near, in the altar's own measure, and how much of the height around it. */
  sight(altar: PlaceWorld): (Spot & { tall: number }) | undefined;
  /** What gets the focus there from somebody who goes by the keyboard. */
  first: HTMLElement;
  /** The view sets out. */
  comes(): void;
  /** And this, when it sets out on its way back. */
  goes?(): void;
  /** The view has moved on, and whatever lies over it has to follow. */
  moved(): void;
  /** Something has changed that a still picture doesn't show by itself. */
  changed(): void;
}

/** The way to something on the altar of five that is seen from near, and the way back. */
export class Approach {
  along = 0;
  private isWanted = false;
  private drift: Drift | undefined;
  private cameFrom: HTMLElement | undefined;
  private pushed = false;
  private readonly root = document.documentElement;

  constructor(private readonly way: Way) {
    way.view.addEventListener("click", (event) => event.stopPropagation());
    find(document, "[data-far]").addEventListener("click", () => this.goBack());
    addEventListener("popstate", () => this.set(location.hash === way.hash));
    addEventListener("keydown", (event) => event.key === "Escape" && this.isWanted && !document.querySelector("dialog[open]") && this.goBack());
  }

  /** Whether the view is there, or on its way. */
  get isHere(): boolean {
    return this.isWanted || this.along > 0;
  }

  /** Whether the altar is drawn from near, and not only what lies over it. */
  get isDrawn(): boolean {
    return this.drift !== undefined;
  }

  come(): void {
    if (this.isWanted) return;
    this.pushed = location.hash !== this.way.hash;
    if (this.pushed) history.pushState(history.state, "", this.way.hash);
    this.set(true);
  }

  /** By the browser's own way back, if that is how someone came. */
  goBack(): void {
    if (!this.isWanted) return;
    if (this.pushed) return history.back();
    history.replaceState(history.state, "", location.pathname);
    this.set(false);
  }

  private set(isWanted: boolean): void {
    if (this.isWanted === isWanted) return;
    this.isWanted = isWanted;
    this.root.dataset["near"] = "";
    if (isWanted) {
      /* Only somebody who goes by the keyboard has a place on the page that is theirs. */
      this.cameFrom = document.querySelector<HTMLElement>(":focus-visible") ?? undefined;
      this.way.view.hidden = false;
      this.way.comes();
    } else {
      this.pushed = false;
      this.way.goes?.();
    }
    if (less.matches || !this.way.stage()) this.step(Infinity);
    this.way.changed();
  }

  /** Moves the view on. */
  step(seconds: number): void {
    const to = this.isWanted ? 1 : 0;
    const { way, root } = this;
    if (this.along === to && !to && way.view.hidden) return;
    const by = seconds / (to ? COMES_S : GOES_S);
    this.along = to ? Math.min(1, this.along + by) : Math.max(0, this.along - by);
    const stage = way.stage();
    const world = stage?.world("altar");
    const sight = world && way.sight(world);
    if (stage && world && sight) {
      this.drift = nearTo(sight, sight.tall, world.eye);
      stage.near = this.along ? partWay(this.drift, smooth(this.along)) : undefined;
      const [near, { eye }, wide] = [stage.near, world, innerWidth / innerHeight];
      room.lens = near && ((x, y) => {
        const at = seenAtRest({ x: x / innerHeight - wide / 2, y: 0.5 - y / innerHeight }, sight.z, eye, wide, near);
        return [at.x + wide / 2, 0.5 - at.y];
      });
    }
    if (to && this.along === to && root.dataset["near"] !== "here") {
      root.dataset["near"] = "here";
      if (this.cameFrom) way.first.focus({ preventScroll: true });
    }
    if (!this.along) {
      way.view.hidden = true;
      delete root.dataset["near"];
      /* What is out of sight can't be given the focus, so it waited until now. */
      this.cameFrom?.focus({ preventScroll: true });
      return;
    }
    way.moved();
  }

  /** Where on the page a place on the altar is seen just now, in pixels. Nothing if the altar isn't drawn. */
  seen(place: Spot): [x: number, y: number] | undefined {
    const stage = this.way.stage();
    const world = stage?.world("altar");
    if (!stage?.near || !world) return undefined;
    const at = seenWhile(place, world.now, innerWidth / innerHeight, stage.near);
    return [at.x * innerHeight + innerWidth / 2, (0.5 - at.y) * innerHeight];
  }
}
