import { AdditiveBlending, BufferAttribute, BufferGeometry, Camera, DynamicDrawUsage, LinearSRGBColorSpace, Points, Scene, ShaderMaterial, Vector2, WebGLRenderer } from "three";
import heldFrag from "./glsl/held.frag.glsl?raw";
import heldVert from "./glsl/held.vert.glsl?raw";
import { type Inked, pointsIn, Swarm } from "./swarm.ts";

const MANY = 5000;
const FINEST = 2;
/** The canvas is so many times as wide and high as the thing in it, so that there is room for loose sparks. */
const ROOM = 2.4;
/** How finely a drawing is looked at. */
const EDGE = 160;
/** Sparks lie a little over one another, so that what they make is whole. */
const OVERLAPS = 1.9;

interface Given {
  still(): boolean;
  /** Where the light is that the sparks come from, in pixels of the window. */
  light(): { x: number; y: number };
  /** The thing goes up and down with the light, which is so many pixels from the window's top now. */
  follow(y: number): void;
}

/** The thing that a lamp holds out: sparks that leave the light, gather into a drawing, and are let go again. */
export class Held {
  private readonly renderer: WebGLRenderer;
  private readonly scene = new Scene();
  private readonly nobody = new Camera();
  private readonly swarm = new Swarm(MANY);
  private readonly places = new BufferAttribute(new Float32Array(MANY * 3), 3).setUsage(DynamicDrawUsage);
  private readonly all = { uReach: { value: new Vector2(1 / ROOM, 1 / ROOM) }, uSpark: { value: 1 }, uTime: { value: 0 }, uSways: { value: 1 } };
  private readonly tile = Object.assign(document.createElement("canvas"), { width: EDGE, height: EDGE });
  private share = 0.4;
  private drawnAt = performance.now();
  private isStale = true;

  constructor(private readonly canvas: HTMLCanvasElement, private readonly given: Given) {
    this.renderer = new WebGLRenderer({ canvas, antialias: false, alpha: true, powerPreference: "low-power", stencil: false, depth: false });
    this.renderer.outputColorSpace = LinearSRGBColorSpace;
    const shape = new BufferGeometry().setAttribute("position", this.places).setAttribute("own", new BufferAttribute(new Float32Array(Array.from({ length: MANY }, (_, i) => (i * 0.618034) % 1)), 1));
    const sparks = new Points(shape, new ShaderMaterial({ vertexShader: heldVert, fragmentShader: heldFrag, uniforms: this.all, transparent: true, depthTest: false, depthWrite: false, blending: AdditiveBlending, premultipliedAlpha: true }));
    sparks.frustumCulled = false;
    this.scene.add(sparks);
    new ResizeObserver(() => this.ask()).observe(canvas);
  }

  open(): void {
    const step = (now: number): void => {
      requestAnimationFrame(step);
      if (!this.given.still() || this.isStale) this.draw(now);
    };
    requestAnimationFrame(step);
  }

  ask(): void {
    this.isStale = true;
  }

  /** Where the ink is in a drawing, given as svg. */
  async read(drawing: string): Promise<Inked> {
    const image = new Image(EDGE, EDGE);
    image.src = `data:image/svg+xml,${encodeURIComponent(drawing.replace("<svg ", `<svg width="${EDGE}" height="${EDGE}" `))}`;
    await image.decode();
    const pen = this.tile.getContext("2d", { willReadFrequently: true })!;
    pen.clearRect(0, 0, EDGE, EDGE);
    pen.drawImage(image, 0, 0, EDGE, EDGE);
    const { data } = pen.getImageData(0, 0, EDGE, EDGE);
    return pointsIn((x, y) => data[(Math.floor(y * EDGE) * EDGE + Math.floor(x * EDGE)) * 4 + 3]! > 127, MANY);
  }

  gather({ points, share }: Inked): void {
    this.share = share;
    this.swarm.gather(points);
    this.ask();
  }

  /** Lets them go back to their light. */
  loosen(): void {
    this.swarm.loosen();
    this.ask();
  }

  /** Brings every spark nearer to its place. Without a light to come from, they are there at once. */
  private move(seconds: number, time: number, light: { x: number; y: number } | undefined, half: number): void {
    if (light) {
      const { left, top, width, height } = this.canvas.getBoundingClientRect();
      this.swarm.step(seconds, time, { x: (light.x - left - width / 2) / half, y: (top + height / 2 - light.y) / half });
    } else this.swarm.settle();
    const { at } = this.swarm;
    for (let i = 0; i < MANY; i++) this.places.setXY(i, at[i * 2]!, at[i * 2 + 1]!);
    this.places.needsUpdate = true;
  }

  private draw(now: number): void {
    const { clientWidth: wide, clientHeight: high } = this.canvas;
    if (!wide) return;
    this.isStale = false;
    const ratio = Math.min(devicePixelRatio, FINEST);
    if (ratio !== this.renderer.getPixelRatio() || this.canvas.width !== Math.floor(wide * ratio) || this.canvas.height !== Math.floor(high * ratio)) {
      this.renderer.setPixelRatio(ratio);
      this.renderer.setSize(wide, high, false);
    }
    const seconds = Math.min(0.033, (now - this.drawnAt) / 1000);
    this.drawnAt = now;
    const isStill = this.given.still();
    const light = this.given.light();
    this.given.follow(light.y);
    const half = wide / ROOM / 2;
    if (!this.swarm.isAtRest) this.move(seconds, now / 1000, isStill ? undefined : light, half);
    this.all.uTime.value = isStill ? 0 : (now / 1000) % 3600;
    this.all.uSways.value = isStill ? 0 : 1;
    this.all.uSpark.value = Math.max(1.1 * ratio, Math.sqrt((4 * this.share) / MANY) * OVERLAPS * half * ratio);
    this.renderer.render(this.scene, this.nobody);
  }
}
