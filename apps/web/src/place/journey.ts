import { placeBeside } from "@yogananda/core";
import { paneOf, type Window } from "../world/layout.ts";
import type { Crossing, Stage } from "../world/stage.ts";
import { between, type Drift } from "../world/window-camera.ts";
import { less, smooth } from "./clock.ts";

/** In seconds: how long it takes to go in to a master or back out, and to go from one to the next. */
const [GOES_IN_S, GOES_BESIDE_S] = [2.1, 1.5];
/** When the land changes on the way in, as shares of it, and when the page's own pictures change places. */
const LAND_CHANGES = { from: 0.3, to: 0.86 };
const PAGE_CHANGES = 0.6;
/** A swipe: at least this far across, in window widths, and this quick. */
const SWIPE = { across: 0.13, within: 700 };

interface Given {
  stage: Stage | undefined;
  /** Gets a place ready to be drawn. */
  ready(place: string): Promise<void>;
  /** Its land couldn't be fetched. */
  unreachable(place: string): void;
  /** The visitor sets out, and has arrived. */
  leaves(from: string, to: string, seconds: number): void;
  arrives(at: string): void;
}

const sections = new Map([...document.querySelectorAll<HTMLElement>("[data-place]")].map((one) => [one.id, one]));
const pathOf = (place: string) => (place === "altar" ? "/" : `/${place}/`);
const placeAt = (path: string) => [...sections.keys()].find((place) => pathOf(place) === path);

/** Goes from place to place without leaving the page, by a touch, a swipe or a key. */
export class Journey {
  here: string;
  private going = false;
  /** Where the browser's own buttons asked to go while the view was still moving. */
  private wanted: string | undefined;
  private readonly titles: Map<string, string>;

  constructor(private readonly given: Given) {
    this.here = document.querySelector<HTMLElement>("[data-place][data-here]")!.id;
    this.titles = new Map([...sections].map(([place, section]) => [place, section.dataset["title"] ?? document.title]));
    history.replaceState({ place: this.here }, "");
    addEventListener("popstate", () => {
      const to = placeAt(location.pathname);
      if (to) void this.go(to, false);
    });
    addEventListener("click", (event) => {
      const link = (event.target as Element).closest<HTMLAnchorElement>("a[href]");
      const to = link && link.origin === location.origin && !link.search && !link.hash ? placeAt(link.pathname) : undefined;
      if (!to || event.metaKey || event.ctrlKey || event.shiftKey || event.defaultPrevented) return;
      event.preventDefault();
      void this.go(to);
    });
    addEventListener("keydown", (event) => {
      if (event.altKey || event.metaKey || event.ctrlKey || document.querySelector("dialog[open]") || (event.target as Element).closest("[role=slider], input, textarea")) return;
      if (event.key === "ArrowRight") this.step(1);
      else if (event.key === "ArrowLeft") this.step(-1);
    });
    this.swipes();
  }

  private swipes(): void {
    let start: { x: number; y: number; at: number; id: number } | undefined;
    addEventListener("pointerdown", ({ clientX: x, clientY: y, pointerId: id, isPrimary, target, pointerType }) => {
      const taken = (target as Element).closest("dialog, [data-lamp], [data-gift], [role=slider]");
      start = isPrimary && !taken && pointerType !== "mouse" ? { x, y, at: performance.now(), id } : undefined;
    });
    addEventListener("pointerup", ({ clientX, clientY, pointerId }) => {
      if (start?.id !== pointerId) return;
      const [across, down, took] = [clientX - start.x, clientY - start.y, performance.now() - start.at];
      start = undefined;
      if (Math.abs(across) > SWIPE.across * innerWidth && Math.abs(across) > 2 * Math.abs(down) && took < SWIPE.within) this.step(across < 0 ? 1 : -1);
    });
  }

  step(way: 1 | -1): void {
    const to = placeBeside(this.here, way);
    if (to && sections.has(to)) void this.go(to);
  }

  async go(to: string, remembers = true): Promise<void> {
    if (this.going) {
      if (!remembers) this.wanted = to;
      return;
    }
    if (to === this.here) return;
    this.going = true;
    try {
      await this.given.ready(to);
      if (remembers) history.pushState({ place: to }, "", pathOf(to));
      await this.travel(to);
    } catch (error) {
      console.error(error);
      history.replaceState({ place: this.here }, "", pathOf(this.here));
      this.given.unreachable(this.here);
    } finally {
      this.going = false;
    }
    const { wanted } = this;
    this.wanted = undefined;
    if (wanted) void this.go(wanted, false);
  }

  private async travel(to: string): Promise<void> {
    const [from, first, second] = [this.here, sections.get(this.here)!, sections.get(to)!];
    const window_: Window = { wide: innerWidth, high: innerHeight };
    const inward = from === "altar" || to === "altar";
    const [icon, own] = from === "altar" ? [first.querySelector(`[data-icon="${to}"] .picture`), second.querySelector(".picture")] : [second.querySelector(`[data-icon="${from}"] .picture`), first.querySelector(".picture")];
    const seconds = less.matches ? 0 : inward ? GOES_IN_S : GOES_BESIDE_S;
    this.given.leaves(from, to, seconds);

    const middleOf = (picture: Element) => {
      const pane = paneOf(picture.getBoundingClientRect(), window_);
      return { x: (pane.left + pane.right) / 2, y: (pane.top + pane.bottom) / 2, wide: pane.right - pane.left };
    };
    /* The last altar has no picture among the five. The way to it is in through the mirror. */
    const door = icon ?? (from === "altar" ? first : second).querySelector("[data-thing=mirror]");
    const [small, large] = [door && middleOf(door), own && middleOf(own)];
    const wide = innerWidth / innerHeight;
    const way = this.sideOf(from, to);

    const at = (along: number): Crossing => {
      const eased = smooth(along);
      if (inward && small && large) {
        const inTo = from === "altar";
        const { first: outer, second: inner } = between(small, large, inTo ? eased : 1 - eased);
        const over = Math.min(1, Math.max(0, (along - LAND_CHANGES.from) / (LAND_CHANGES.to - LAND_CHANGES.from)));
        const middle = inTo ? { x: small.x * outer.scale + outer.x, y: small.y * outer.scale + outer.y } : { x: large.x * inner.scale + inner.x, y: large.y * inner.scale + inner.y };
        return { to, first: inTo ? outer : inner, second: inTo ? inner : outer, over, from: 0, middle };
      }
      return { to, first: { scale: 1, x: -way * wide * eased, y: 0 }, second: { scale: 1, x: way * wide * (1 - eased), y: 0 }, over: eased, from: way, middle: { x: 0, y: 0 } };
    };

    const began = performance.now();
    await new Promise<void>((done) => {
      const step = (now: number) => {
        const along = seconds ? Math.min(1, Math.max(0, (now - began) / 1000 / seconds)) : 1;
        const crossing = at(along);
        if (this.given.stage) this.given.stage.crossing = crossing;
        this.move(first, crossing.first);
        this.move(second, crossing.second);
        const changed = inward ? along >= PAGE_CHANGES : along > 0;
        second.toggleAttribute("data-here", changed);
        first.toggleAttribute("data-here", inward ? !changed : true);
        if (along < 1) requestAnimationFrame(step);
        else done();
      };
      requestAnimationFrame(step);
    });
    first.removeAttribute("data-here");
    for (const section of [first, second]) section.style.transform = "";
    this.here = to;
    document.title = this.titles.get(to)!;
    const { stage } = this.given;
    if (stage) {
      stage.here = to;
      stage.crossing = undefined;
      stage.remeasure();
    }
    this.given.arrives(to);
  }

  private sideOf(from: string, to: string): 1 | -1 {
    const order = [...sections.keys()];
    return order.indexOf(to) > order.indexOf(from) ? 1 : -1;
  }

  /** The page's own pictures move with the view. */
  private move(section: HTMLElement, { scale, x, y }: Drift): void {
    const [wide, high] = [innerWidth, innerHeight];
    section.style.transform = `matrix(${scale}, 0, 0, ${scale}, ${(wide / 2) * (1 - scale) + x * high}, ${(high / 2) * (1 - scale) - y * high})`;
  }
}
