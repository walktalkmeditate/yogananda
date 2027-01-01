import type { Leg, Stop } from "@yogananda/core";
import { LinearSRGBColorSpace, Scene, Camera as ThreeCamera, WebGLRenderer } from "three";
import { keepDetail } from "../scenes/detail.ts";
import { Ground, seen } from "./ground.ts";
import { Lamps, type Where, whereAll } from "./lamps.ts";
import { Thread } from "./thread.ts";
import { type Camera, cameraOf, seenAt, type View, viewBetween, viewBeyond, viewOf, viewOver, type Window } from "./view.ts";

/** How finely it is drawn at most: points of the screen for one of the page, and in all. */
const [FINEST, MOST_POINTS] = [2, 3_500_000];
/** How long the view takes to another place: at least so long, and longer the further it is. */
const [LEAVES_S, FURTHER_S] = [1.5, 1.7];
/** Someone who comes sees India from a little higher, and sinks toward it. */
const [COMES_FROM, SINKS_S] = [1.16, 4.5];
/** A lamp catches fire in this time. */
const CATCHES_S = 1.6;
/** The view never stands quite still, and leans a little toward the hand, in degrees. */
const [SWAYS, LEANS] = [0.35, 0.9];

export interface Shown {
  x: number;
  y: number;
  /** Whether it is before us, and not behind the edge of the earth. */
  isSeen: boolean;
}
/** What there is on the map, and how much of it someone has come to already. */
export interface Journey {
  stops: Stop[];
  legs: Leg[];
  /** How much of each lamp burns, and which stretches of the way are known. */
  burns: number[];
  known: boolean[];
}
interface Given {
  still(): boolean;
  /** Tells where every lamp is in the window, in pixels, each time the picture is drawn. */
  drawn(lamps: Shown[]): void;
}

const ease = (t: number): number => t * t * t * (t * (6 * t - 15) + 10);

/** India at night, with a lamp in each place of the book. */
export class NightMap {
  private readonly where: Where[];
  private readonly lamps: Lamps;
  private readonly thread: Thread;
  private readonly scene = new Scene();
  private readonly nobody = new ThreeCamera();
  private readonly fires: { burns: number; to: number; pace: number }[];
  private next = keepDetail();
  private detail = 1;
  private size: Window = { wide: 0, high: 0 };
  private chosen: number | undefined;
  private view!: View;
  private flight: { from: View; to: View; began: number; seconds: number } | undefined;
  private readonly hand = { x: 0, y: 0, toX: 0, toY: 0 };
  private began = performance.now();
  private drawnAt = performance.now();
  /** Whether the ground shows the light of the lamps as they burn now. */
  private isLit = false;

  private constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly renderer: WebGLRenderer,
    private readonly ground: Ground,
    { stops, legs, burns, known }: Journey,
    private readonly given: Given,
  ) {
    this.where = whereAll(stops);
    this.lamps = new Lamps(this.where, ground);
    this.thread = new Thread(legs, stops, known);
    this.fires = burns.map((one) => ({ burns: one, to: one, pace: 0 }));
    this.scene.add(ground.group, this.thread.mesh, this.lamps.points);
    this.scene.matrixWorldAutoUpdate = false;
    addEventListener("pointermove", ({ clientX, clientY, pointerType }) => {
      if (pointerType === "mouse") [this.hand.toX, this.hand.toY] = [(clientX / innerWidth) * 2 - 1, (clientY / innerHeight) * 2 - 1];
    }, { passive: true });
    new ResizeObserver(() => this.fit()).observe(canvas);
    canvas.addEventListener("webglcontextrestored", () => {
      this.isLit = false;
      this.draw(performance.now());
    });
  }

  static async open(canvas: HTMLCanvasElement, journey: Journey, given: Given): Promise<NightMap> {
    const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: "low-power", stencil: false });
    renderer.outputColorSpace = LinearSRGBColorSpace;
    const map = new NightMap(canvas, renderer, await Ground.load(), journey, given);
    map.fit();
    await renderer.compileAsync(map.scene, map.nobody);
    if (!given.still()) map.fly({ ...map.view, up: map.view.up * COMES_FROM }, map.view, SINKS_S);
    map.began = map.drawnAt = performance.now();
    const step = (now: number): void => {
      requestAnimationFrame(step);
      if (!given.still()) map.draw(now);
    };
    map.draw(performance.now());
    requestAnimationFrame(step);
    return map;
  }

  /** The window has another shape, so everything lies otherwise in it. */
  private fit(): void {
    const { clientWidth: wide, clientHeight: high } = this.canvas;
    if (!wide || !high || (wide === this.size.wide && high === this.size.high)) return;
    this.size = { wide, high };
    this.lamps.fit(this.size);
    this.flight = undefined;
    this.view = this.viewFor(this.chosen);
    if (this.given.still()) this.draw(performance.now());
  }

  private viewFor(i: number | undefined): View {
    const one = i === undefined ? undefined : this.where[i]!;
    if (one?.kind === "here") return viewOf(one.at, one.nearest, this.size);
    if (one?.kind === "beyond") return viewBeyond(this.lamps.directionOf(i!), this.size);
    if (one?.kind === "within") return { ...viewBeyond(0, this.size), pitch: viewBeyond(0, this.size).pitch + 5 };
    return viewOver(this.size);
  }

  private fly(from: View, to: View, seconds: number): void {
    this.flight = { from, to, began: performance.now(), seconds };
  }

  /** Goes down to one of the lamps, or back up over all of them. */
  choose(i: number | undefined): void {
    if (i === this.chosen) return;
    this.chosen = i;
    const to = this.viewFor(i);
    if (this.given.still()) {
      this.view = to;
      return this.draw(performance.now());
    }
    const far = Math.hypot(to.lat - this.view.lat, to.lon - this.view.lon, to.heading - this.view.heading) / 30 + Math.abs(Math.log(to.up / this.view.up)) / 2;
    this.fly(this.view, to, LEAVES_S + FURTHER_S * Math.min(1, far));
  }

  /** Lights so much of a lamp. */
  light(i: number, burns: number): void {
    const fire = this.fires[i]!;
    fire.to = burns;
    fire.pace = (burns - fire.burns) / CATCHES_S;
    if (!this.given.still()) return;
    fire.burns = burns;
    this.isLit = false;
    this.draw(performance.now());
  }

  /** Draws one more stretch of the way the book goes. */
  drawLeg(k: number): void {
    this.thread.draw(k, this.given.still());
    if (this.given.still()) this.draw(performance.now());
  }

  private burn(seconds: number): void {
    this.fires.forEach((fire, i) => {
      if (fire.burns !== fire.to) {
        fire.burns = fire.pace > 0 ? Math.min(fire.to, fire.burns + fire.pace * seconds) : Math.max(fire.to, fire.burns + fire.pace * seconds);
        this.isLit = false;
      }
      this.lamps.burn(i, fire.burns, i === this.chosen ? 1 : 0);
    });
    if (this.isLit) return;
    this.isLit = true;
    this.ground.lightBy(this.where.flatMap((one, i) => (one.kind === "here" ? [{ at: one.at, strength: this.fires[i]!.burns }] : [])));
  }

  private look(now: number, seconds: number): Camera {
    const { flight, hand } = this;
    if (flight) {
      const along = Math.min(1, (now - flight.began) / 1000 / flight.seconds);
      this.view = viewBetween(flight.from, flight.to, ease(along));
      if (along === 1) this.flight = undefined;
    }
    if (this.given.still()) return cameraOf(this.view, this.size);
    const follows = 1 - Math.exp(-seconds * 1.6);
    hand.x += (hand.toX - hand.x) * follows;
    hand.y += (hand.toY - hand.y) * follows;
    const time = now / 1000;
    const low = Math.min(1, this.view.up / 0.4);
    return cameraOf(
      { ...this.view, heading: this.view.heading + (SWAYS * Math.sin(time * 0.13) + LEANS * hand.x) * (0.4 + 0.6 * low), lon: this.view.lon + (0.35 * Math.sin(time * 0.09) + 0.7 * hand.x) * low, lat: this.view.lat - 0.5 * hand.y * low },
      this.size,
    );
  }

  private draw(now: number): void {
    const { wide, high } = this.size;
    if (!wide) return;
    const passed = now - this.drawnAt;
    this.drawnAt = now;
    if (!this.given.still()) this.detail = this.next(passed, false);
    const ratio = Math.min(devicePixelRatio, FINEST, Math.max(1, Math.sqrt(MOST_POINTS / (wide * high)))) * this.detail;
    if (ratio !== this.renderer.getPixelRatio() || this.canvas.width !== Math.floor(wide * ratio)) {
      this.renderer.setPixelRatio(ratio);
      this.renderer.setSize(wide, high, false);
    }
    const seconds = Math.min(0.05, passed / 1000);
    const camera = this.look(now, seconds);
    seen.uTime.value = 40 + (this.given.still() ? 0 : (now - this.began) / 1000);
    seen.uToEye.value.copy(camera.seen);
    seen.uToWindow.value.copy(camera.shown);
    seen.uFrom.value.copy(camera.at);
    seen.uWindow.value.set(wide * ratio, high * ratio);
    seen.uFine.value = ratio;
    this.burn(seconds);
    this.lamps.step(camera);
    this.thread.step(this.lamps.at, now / 1000, seconds, this.given.still());
    this.renderer.render(this.scene, this.nobody);
    this.canvas.dataset["drawn"] = "";
    this.given.drawn(
      this.lamps.at.map((at, i): Shown => {
        const { x, y } = seenAt(at, camera);
        const isAhead = at.clone().applyMatrix4(camera.seen).z < 0;
        return { x: ((x + 1) / 2) * wide, y: ((1 - y) / 2) * high, isSeen: isAhead && (this.where[i]!.kind !== "here" || at.dot(camera.at) > 1) };
      }),
    );
  }
}
