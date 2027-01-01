import { Flame, natureOf } from "@yogananda/core";
import { AdditiveBlending, BufferAttribute, BufferGeometry, Camera, DoubleSide, DynamicDrawUsage, InstancedBufferAttribute, InstancedBufferGeometry, LinearSRGBColorSpace, Mesh, PlaneGeometry, Points, Scene, ShaderMaterial, Vector2, Vector3, Vector4, WebGLRenderer } from "three";
import { keepDetail } from "../scenes/detail.ts";
import { room } from "../scenes/room.ts";
import { air, FIRES } from "../world/air.ts";
import shared from "../world/glsl/air.glsl?raw";
import carving from "../world/glsl/carving.glsl?raw";
import eyeLight from "../world/glsl/eye.glsl?raw";
import flame from "../world/glsl/flame.glsl?raw";
import { angleOf, AROUND, CHAPTERS, climb, FIRST, heightOf, NEXT, TALL } from "./climb.ts";
import flamesFrag from "./glsl/flames.frag.glsl?raw";
import flamesVert from "./glsl/flames.vert.glsl?raw";
import night from "./glsl/night.frag.glsl?raw";
import space from "./glsl/space.glsl?raw";
import sparksFrag from "./glsl/sparks.frag.glsl?raw";
import sparksVert from "./glsl/sparks.vert.glsl?raw";
import star from "./glsl/star.glsl?raw";
import stoneFrag from "./glsl/stone.frag.glsl?raw";
import stoneVert from "./glsl/stone.vert.glsl?raw";
import { lampsOut, pillarOfLamps } from "./stone.ts";

/** How finely it is drawn at most: points of the screen for one of the page, and in all. */
const [FINEST, MOST_POINTS] = [2, 3_500_000];
const CATCHES_S = 1.3;
/** The lamp whose turn it is stands a little to the right, toward the words. */
const FACES = 0.72;
/** The great flame on top always burns, and higher once the whole book is finished. */
const CROWN = 0.72;
/** How high its foot is. The same as in flames.vert.glsl. */
const CROWN_STANDS = 9.72;
/** In a wide window there is room for a stouter pillar. */
const [SLIM, STOUT] = [1, 1.42];
/** Lights in the train behind the one that climbs, and lights that rise around the pillar. */
const [TRAIN, RISING] = [26, 380];
/** The hand's pull comes and goes within so many seconds. */
const PULLS_S = 0.6;

export interface Window {
  wide: number;
  high: number;
}
interface Given {
  still(): boolean;
  /** Where the pillar stands on the page, from its foot to the tip of its flame. */
  stands(): DOMRect;
}

/** The pillar of lamps in its night, with one lamp for each chapter, and a light that climbs to the one whose turn it is. */
export class Pillar {
  /** The chapter that the light is called to. */
  calls = 1;
  private readonly renderer: WebGLRenderer;
  private readonly scene = new Scene();
  private readonly nobody = new Camera();
  private readonly to: number[];
  private readonly all = {
    ...air,
    uStands: { value: new Vector4() },
    uWindow: { value: new Vector2() },
    uTurn: { value: 0 },
    uGirth: { value: 0 },
    uFine: { value: 1 },
    uClimbs: { value: 1 },
    uPull: { value: 0 },
    uHand: { value: new Vector3() },
    uCrown: { value: CROWN },
    uGleam: { value: new Vector3() },
    uStar: { value: 0 },
    uBurns: { value: [] as number[] },
    uLarge: { value: [] as number[] },
  };
  private readonly burning = Array.from({ length: CHAPTERS + 1 }, (_, i) => new Flame(natureOf(i * 1.9 + 3, i ? 0.08 : undefined)));
  /** How each leans, how tall it stands, how much light it gives, and the wisp that it lets go of. */
  private readonly life = new InstancedBufferAttribute(new Float32Array(this.burning.flatMap(({ lean, height, glow, wisp }) => [lean, height, glow, wisp])), 4).setUsage(DynamicDrawUsage);
  private readonly stones: Mesh<BufferGeometry, ShaderMaterial>[];
  private next = keepDetail();
  private detail = 1;
  private size: Window = { wide: 0, high: 0 };
  private unit = 1;
  private foot = 0;
  private began = performance.now();
  private drawnAt = performance.now();
  private isStale = true;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly saints: ReadonlySet<number>,
    /** How much each chapter's lamp burns to begin with, from 0 to 1. */
    burns: number[],
    private readonly given: Given,
  ) {
    this.renderer = new WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: "low-power", stencil: false });
    this.renderer.outputColorSpace = LinearSRGBColorSpace;
    this.to = [...burns];
    this.all.uBurns.value = [...burns];
    this.all.uLarge.value = burns.map((_, i) => (saints.has(i + 1) ? 1.35 : 1));
    const sky = this.material("varying vec2 vUv;\nvoid main() { vUv = uv; gl_Position = vec4(position.xy * 2.0, 1.0, 1.0); }", night, 1);
    Object.assign(sky, { depthTest: false, depthWrite: false });
    this.add(new Mesh(new PlaneGeometry(1, 1), sky), 0);
    this.stones = [-1, 1].map((mirror) => {
      const stone = this.material(stoneVert, `${carving}\n${stoneFrag}`, mirror);
      stone.side = DoubleSide;
      return this.add(new Mesh(new BufferGeometry(), stone), 1);
    });
    for (const mirror of [-1, 1]) {
      this.add(new Mesh(this.flames(), this.lights(flamesVert, `${flame}\n${flamesFrag}`, mirror)), 2);
      this.add(new Points(this.sparks(), this.lights(sparksVert, sparksFrag, mirror)), 3);
    }
    this.add(new Mesh(new PlaneGeometry(1, 1), this.lights(star.split("// ---")[0]!, `${eyeLight}\n${star.split("// ---")[1]!}`, 1)), 4);
    canvas.addEventListener("webglcontextrestored", () => this.ask());
    new ResizeObserver(() => this.fit()).observe(canvas);
  }

  private add<T extends Mesh<BufferGeometry, ShaderMaterial> | Points>(one: T, order: number): T {
    one.frustumCulled = false;
    one.renderOrder = order;
    this.scene.add(one);
    return one;
  }

  private material(vertex: string, fragment: string, mirror: number): ShaderMaterial {
    return new ShaderMaterial({
      vertexShader: `uniform float uTime;\n${space}\n${vertex}`,
      fragmentShader: `${shared}\n${space}\n${fragment}`,
      uniforms: { ...this.all, uFlip: { value: mirror } },
      defines: { FIRES, CHAPTERS, FIRST: FIRST.toFixed(4), NEXT: NEXT.toFixed(4), AROUND: AROUND.toFixed(6) },
    });
  }

  private lights(vertex: string, fragment: string, mirror: number): ShaderMaterial {
    return Object.assign(this.material(vertex, fragment, mirror), { transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide });
  }

  private flames(): InstancedBufferGeometry {
    const shape = new InstancedBufferGeometry();
    const plane = new PlaneGeometry(1, 1);
    plane.translate(0, 0.5, 0);
    shape.setAttribute("position", plane.attributes["position"]!).setIndex(plane.index);
    shape.setAttribute("which", new InstancedBufferAttribute(new Float32Array(Array.from({ length: CHAPTERS + 1 }, (_, i) => [i, (i * 7.31) % 10]).flat()), 2));
    shape.setAttribute("life", this.life);
    shape.instanceCount = CHAPTERS + 1;
    return shape;
  }

  private sparks(): BufferGeometry {
    const train = Array.from({ length: TRAIN }, (_, i) => [-1, i / TRAIN, (i * 0.618) % 1]);
    const rising = Array.from({ length: RISING }, (_, i) => [(i * 0.618034) % 1, (i * 0.754878) % 1, (i * 0.569841) % 1]);
    const own = new Float32Array([...train, ...rising].flat());
    return new BufferGeometry().setAttribute("position", new BufferAttribute(new Float32Array(own.length), 3)).setAttribute("own", new BufferAttribute(own, 3));
  }

  /** The air of the window blows each lamp where it is seen, the chapters' after the great one on top. */
  private burn(now: number, seconds: number): void {
    room.breathe(now);
    const blowing = room.from(0, 0);
    const { left, width } = this.given.stands();
    const [middle, girth, turn] = [left + width / 2, this.all.uGirth.value, this.all.uTurn.value];
    this.burning.forEach((flame, chapter) => {
      const [out, high] = chapter ? [Math.sin(angleOf(chapter) + turn) * lampsOut(heightOf(chapter)) * girth, heightOf(chapter)] : [0, CROWN_STANDS];
      flame.step(blowing.at((middle + out * this.unit) / room.high, (this.foot - high * this.unit) / room.high), seconds);
      this.life.setXYZW(chapter, flame.lean, flame.height, flame.glow, flame.wisp);
    });
    this.life.needsUpdate = true;
  }

  /** Gets the graphics card ready, and begins to draw. */
  async open(): Promise<void> {
    this.all.uClimbs.value = this.calls;
    this.fit();
    await this.renderer.compileAsync(this.scene, this.nobody);
    this.began = this.drawnAt = performance.now();
    const step = (now: number): void => {
      requestAnimationFrame(step);
      if (!this.given.still() || this.isStale) this.draw(now);
    };
    this.draw(performance.now());
    requestAnimationFrame(step);
  }

  /** Something has changed that someone who asked for less motion should see too. */
  ask(): void {
    this.isStale = true;
  }

  fit(): void {
    const { clientWidth: wide, clientHeight: high } = this.canvas;
    if (!wide || !high) return;
    this.size = { wide, high };
    const { left, width, top, bottom } = this.given.stands();
    this.unit = (bottom - top) / TALL;
    this.foot = bottom;
    const girth = width > 150 ? STOUT : SLIM;
    if (girth !== this.all.uGirth.value) {
      this.all.uGirth.value = girth;
      const stone = pillarOfLamps(this.saints, girth);
      for (const one of this.stones) {
        one.geometry.dispose();
        one.geometry = stone;
      }
    }
    this.all.uStands.value.set(((left + width / 2) / wide) * 2 - 1, 1 - (bottom / high) * 2, (this.unit * 2) / wide, (this.unit * 2) / high);
    this.ask();
  }

  /** How high above the pillar's foot a point of the window is, and how many pixels there are between two lamps. */
  heightAt(y: number): number {
    return (this.foot - y) / this.unit;
  }
  get between(): number {
    return NEXT * this.unit;
  }

  /** Where the light is that climbs, in pixels of the window. */
  get lightAt(): { x: number; y: number } {
    const { left, width } = this.given.stands();
    return { x: left + width / 2 + Math.sin(FACES) * 0.48 * this.all.uGirth.value * this.unit, y: this.foot - heightOf(this.all.uClimbs.value) * this.unit };
  }

  /** A chapter is finished, and its lamp is lit. */
  light(chapter: number): void {
    this.to[chapter - 1] = 1;
    this.ask();
  }

  /** Where the hand is in the window, in pixels, or nowhere. */
  hand: { x: number; y: number } | undefined;

  private draw(now: number): void {
    const { wide, high } = this.size;
    if (!wide) return;
    this.isStale = false;
    const passed = now - this.drawnAt;
    this.drawnAt = now;
    const isStill = this.given.still();
    if (!isStill) this.detail = this.next(passed, false);
    const ratio = Math.min(devicePixelRatio, FINEST, Math.max(1, Math.sqrt(MOST_POINTS / (wide * high)))) * this.detail;
    if (ratio !== this.renderer.getPixelRatio() || this.canvas.width !== Math.floor(wide * ratio) || this.canvas.height !== Math.floor(high * ratio)) {
      this.renderer.setPixelRatio(ratio);
      this.renderer.setSize(wide, high, false);
    }
    const seconds = Math.min(0.05, passed / 1000);
    const { uTime, uClimbs, uPull, uTurn, uHand, uGleam, uBurns, uCrown, uStar, uWindow, uFine } = this.all;
    uTime.value = 40 + (isStill ? 0 : (now - this.began) / 1000);
    const before = uClimbs.value;
    uClimbs.value = isStill ? this.calls : climb(before, this.calls, seconds);
    /* The train behind it is as long as it is fast, and lies on the way it came. */
    const pace = seconds ? (uClimbs.value - before) / seconds : 0;
    uPull.value = isStill ? 0 : uPull.value + (Math.max(-5, Math.min(5, pace * 0.45)) - uPull.value) * (1 - Math.exp(-seconds * 7));
    uTurn.value = FACES - angleOf(uClimbs.value) + (isStill ? 0 : 0.05 * Math.sin(now / 5200));
    const { hand } = this;
    if (hand) uHand.value.set((hand.x / wide) * 2 - 1, 1 - (hand.y / high) * 2, uHand.value.z);
    uHand.value.z += ((hand && !isStill ? 1 : 0) - uHand.value.z) * (1 - Math.exp(-seconds / PULLS_S));
    if (!isStill) this.burn(now, seconds);
    uBurns.value = uBurns.value.map((burns, i) => (isStill ? this.to[i]! : Math.min(this.to[i]!, burns + seconds / CATCHES_S)));
    const share = uBurns.value.reduce((sum, one) => sum + one, 0) / CHAPTERS;
    uCrown.value = CROWN + (1 - CROWN) * share;
    uStar.value = Math.max(0, share * CHAPTERS - (CHAPTERS - 1));
    uGleam.value.set(this.all.uStands.value.x, 0, 0.5 + share);
    uWindow.value.set(wide * ratio, high * ratio);
    uFine.value = ratio;
    this.renderer.render(this.scene, this.nobody);
    this.canvas.dataset["drawn"] = "";
  }
}
