import { placeBeside } from "@yogananda/core";
import { paneOf, type Window } from "../world/layout.ts";
import type { Crossing, Stage } from "../world/stage.ts";
import { between } from "../world/window-camera.ts";
import { less, smooth } from "./clock.ts";

/** In seconds: how long it takes to go in to a master or back out, and to go from one to the next. */
const [GOES_IN_S, GOES_BESIDE_S] = [1.25, 0.95];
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
  arrives(at: string, from: string): void;
  /** Whether Escape has something else to end first. */
  isBusy(): boolean;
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
    /* Escape goes home, unless something else is open. That is asked before whatever is open hears of it, and the way home begins once everything has. */
    addEventListener("keydown", (event) => event.key === "Escape" && !document.querySelector("dialog[open]") && !this.given.isBusy() && setTimeout(() => this.home()), { capture: true });
    this.swipes();
  }

  private home(): void {
    if (sections.has("altar")) void this.go("altar");
    else location.assign("/");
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
    /* From near the incense there is only the way back. */
    if ("near" in document.documentElement.dataset) return;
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
    const [inTo, outOf] = [from === "altar", to === "altar"];
    const [outer, inner, master] = inTo ? [first, second, to] : [second, first, from];
    const { stage } = this.given;
    const seconds = less.matches || !stage ? 0 : inTo || outOf ? GOES_IN_S : GOES_BESIDE_S;

    const middleOf = (picture: Element) => {
      const pane = paneOf(picture.getBoundingClientRect(), window_);
      return { x: (pane.left + pane.right) / 2, y: (pane.top + pane.bottom) / 2, wide: pane.right - pane.left };
    };
    /* The last altar has no picture among the five. The way to it is in through the mirror. */
    const door = inTo || outOf ? (outer.querySelector(`[data-icon="${master}"] .picture`) ?? outer.querySelector("[data-thing=mirror]")) : null;
    const picture = inner.querySelector(".picture");
    const [small, large] = [door && middleOf(door), picture && middleOf(picture)];
    const wide = innerWidth / innerHeight;
    const way = this.sideOf(from, to);
    const at = (along: number): Crossing => {
      const eased = smooth(along);
      if (small && large) {
        const { first: ofOuter, second: ofInner } = between(small, large, inTo ? eased : 1 - eased);
        const [lies, comes] = inTo ? [ofOuter, ofInner] : [ofInner, ofOuter];
        return { lies, comes, over: smooth(along * 1.25), from: 0, middle: { x: large.x * ofInner.scale + ofInner.x, y: large.y * ofInner.scale + ofInner.y } };
      }
      return { lies: { scale: 1, x: -way * wide * 0.5 * eased, y: 0 }, comes: { scale: 1, x: way * wide * 0.5 * (1 - eased), y: 0 }, over: eased, from: way, middle: { x: 0, y: 0 } };
    };

    this.given.leaves(from, to, seconds);
    /* Both the page and the picture behind it change here, and what was seen last is left behind. */
    if (seconds) document.documentElement.dataset["going"] = "";
    if (stage) {
      if (seconds) stage.leave();
      stage.here = to;
      if (seconds) stage.crossing = at(0);
    }
    first.removeAttribute("data-here");
    second.setAttribute("data-here", "");
    this.here = to;
    document.title = this.titles.get(to)!;
    if (seconds) {
      const began = performance.now();
      await new Promise<void>((done) => {
        const step = (now: number) => {
          const along = Math.min(1, Math.max(0, (now - began) / 1000 / seconds));
          stage!.crossing = at(along);
          if (along < 1) requestAnimationFrame(step);
          else done();
        };
        requestAnimationFrame(step);
      });
    }
    stage?.settle();
    delete document.documentElement.dataset["going"];
    this.given.arrives(to, from);
  }

  private sideOf(from: string, to: string): 1 | -1 {
    const order = [...sections.keys()];
    return order.indexOf(to) > order.indexOf(from) ? 1 : -1;
  }
}
