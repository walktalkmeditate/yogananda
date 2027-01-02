import {
  BufferGeometry,
  Float32BufferAttribute,
  HalfFloatType,
  LinearFilter,
  Mesh,
  NoToneMapping,
  type Object3D,
  LinearSRGBColorSpace,
  OrthographicCamera,
  PerspectiveCamera,
  type Scene,
  ShaderMaterial,
  Texture,
  Vector2,
  Vector3,
  Vector4,
  WebGLRenderer,
  WebGLRenderTarget,
} from "three";
import { air } from "./air.ts";
import finish from "./glsl/finish.frag.glsl?raw";
import screen from "./glsl/screen.vert.glsl?raw";
import { AT_REST, type Drift, drifted, type Eye, type Frame, throughWindow, wholeWindow } from "./window-camera.ts";
import type { Water } from "./water.ts";

const [NEAR, FAR] = [0.08, 1600];
/** How finely the picture in the water is drawn, as a share of the window. */
const MIRROR = 0.5;
const BLOOMS = 5;
const SMOOTH = 4;

const DOWN = `varying vec2 vUv;
uniform sampler2D uFrom;
uniform vec2 uStep;
uniform float uFirst;
void main() {
  vec4 middle = texture2D(uFrom, vUv);
  vec3 c = middle.rgb * 4.0;
  c += texture2D(uFrom, vUv + uStep * vec2(1.0, 1.0)).rgb + texture2D(uFrom, vUv + uStep * vec2(-1.0, 1.0)).rgb;
  c += texture2D(uFrom, vUv + uStep * vec2(1.0, -1.0)).rgb + texture2D(uFrom, vUv + uStep * vec2(-1.0, -1.0)).rgb;
  c /= 8.0;
  if (uFirst > 0.5) {
    float bright = max(c.r, max(c.g, c.b));
    c *= smoothstep(0.7, 2.6, bright);
    /* One broken point would spread over the whole window. */
    c = bright < 1e4 ? min(max(c, 0.0), vec3(14.0)) * middle.a : vec3(0.0);
  }
  gl_FragColor = vec4(c, 1.0);
}`;
const UP = `varying vec2 vUv;
uniform sampler2D uFrom;
uniform sampler2D uOver;
uniform vec2 uStep;
void main() {
  vec3 c = texture2D(uFrom, vUv).rgb * 4.0;
  for (int i = 0; i < 4; i++) {
    float turn = float(i) * 1.5707963 + 0.7854;
    vec2 way = vec2(cos(turn), sin(turn)) * 1.414;
    c += texture2D(uFrom, vUv + uStep * way).rgb * 2.0;
    c += texture2D(uFrom, vUv + uStep * vec2(cos(turn + 0.7854), sin(turn + 0.7854)) * 2.0).rgb;
  }
  gl_FragColor = vec4(c / 16.0 * 1.12 + texture2D(uOver, vUv).rgb, 1.0);
}`;

const target = (samples = 0, depth = false) =>
  new WebGLRenderTarget(4, 4, { type: HalfFloatType, minFilter: LinearFilter, magFilter: LinearFilter, samples, depthBuffer: depth });

type Drawn = Mesh<BufferGeometry, ShaderMaterial>;
const isDrawn = (one: Object3D): one is Drawn => "material" in one;

/** What is drawn: a scene, the eye that sees it, and the water in it. */
export interface Seen {
  scene: Scene;
  eye: Eye;
  water?: Water | undefined;
  /** How far the view has moved, on the way from one place to another. */
  drift?: Drift;
  /** Sets the hour, the sky and the fires for this scene, which it shares with every other. */
  prepare(): void;
}

/** The view on its way from one place to another. The one that is left lies as it was last seen, and the other comes over it. */
export interface Leaving {
  /** How the one that is left lies now. */
  lies: Drift;
  /** How far the other has come, 0 to 1, and whether it comes from the right (1), the left (-1), or out of the middle (0). */
  over: number;
  from: -1 | 0 | 1;
  middle: { x: number; y: number };
}

function rendererOn(canvas: HTMLCanvasElement): WebGLRenderer {
  const renderer = new WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: "low-power", stencil: false, depth: false });
  renderer.toneMapping = NoToneMapping;
  renderer.outputColorSpace = LinearSRGBColorSpace;
  renderer.autoClear = true;
  return renderer;
}

/** Draws a place: first as its water holds it, then as it is, then the glow around whatever burns, and last as film would keep it. */
export class Picture {
  private renderer: WebGLRenderer;
  private readonly camera = new PerspectiveCamera();
  private readonly flat = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  /** How many points each one that is drawn is made from, for smooth edges. Without that, they are smoothed afterward, which a phone does in a third of the time. */
  private samples = SMOOTH;
  private whole = target(SMOOTH, true);
  /** The place that is being left, and its glow. */
  private left: { whole: WebGLRenderTarget; bloom: WebGLRenderTarget } | undefined;
  /** Of the same kind as the whole picture, or every shader would have to be finished twice. */
  private readonly mirror = target(SMOOTH, true);
  private readonly downs = Array.from({ length: BLOOMS }, () => target());
  private readonly ups = Array.from({ length: BLOOMS - 1 }, () => target());
  private readonly pane: Mesh<BufferGeometry, ShaderMaterial>;
  private readonly down = this.pass(DOWN, { uFrom: { value: null }, uStep: { value: new Vector2() }, uFirst: { value: 0 } });
  private readonly up = this.pass(UP, { uFrom: { value: null }, uOver: { value: null }, uStep: { value: new Vector2() } });
  readonly last = this.pass(finish, {
    uPicture: { value: this.whole.texture },
    uBloom: { value: this.ups[0]!.texture },
    uSize: { value: new Vector2() },
    uSeconds: { value: 0 },
    uBlooms: { value: 0.24 },
    uDim: { value: 1 },
    uMelt: { value: 0 },
    uRough: { value: 0 },
    uLeft: { value: null },
    uLeftBloom: { value: null },
    uLies: { value: new Vector3(0, 0, 0) },
    uLeftLight: { value: new Vector2(1, 0.24) },
    uComing: { value: new Vector4(0, 0, 0, 0) },
  });
  private wide = 1;
  private readonly drawnOnce = new Set<string>();

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = rendererOn(canvas);
    this.camera.matrixAutoUpdate = true;
    const triangle = new BufferGeometry().setAttribute("position", new Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    this.pane = new Mesh(triangle, this.down);
    this.pane.frustumCulled = false;
  }

  private pass(fragmentShader: string, uniforms: Record<string, { value: unknown }>): ShaderMaterial {
    return new ShaderMaterial({ vertexShader: screen, fragmentShader, uniforms, depthTest: false, depthWrite: false });
  }

  /** Draws everything on another canvas from now on, with the graphics card that comes with it. */
  renew(canvas: HTMLCanvasElement): void {
    this.renderer.dispose();
    this.renderer = rendererOn(canvas);
    this.renderer.setSize(this.whole.width, this.whole.height, false);
    this.drawnOnce.clear();
  }

  /** Whether the browser has taken the graphics card back. */
  get isGone(): boolean {
    return this.renderer.getContext().isContextLost();
  }

  /** Smooths edges afterward from now on, or while they are drawn. Every place then has to be made ready again, for another kind of picture. */
  smoothAfterward(isAfterward: boolean): void {
    const samples = isAfterward ? 0 : SMOOTH;
    if (samples === this.samples) return;
    this.samples = samples;
    for (const one of [this.whole, this.mirror]) {
      one.samples = samples;
      one.dispose();
    }
    this.drawnOnce.clear();
    this.last.uniforms["uRough"]!.value = isAfterward ? 1 : 0;
  }

  /** The window's size in its own pixels, and how many of the screen's to draw for each. */
  resize(width: number, height: number, ratio: number): void {
    const [w, h] = [Math.max(4, Math.round(width * ratio)), Math.max(4, Math.round(height * ratio))];
    this.wide = width / height;
    this.renderer.setSize(w, h, false);
    this.whole.setSize(w, h);
    this.mirror.setSize(Math.ceil(w * MIRROR), Math.ceil(h * MIRROR));
    this.downs.forEach((one, i) => one.setSize(Math.max(2, w >> (i + 1)), Math.max(2, h >> (i + 1))));
    this.ups.forEach((one, i) => one.setSize(Math.max(2, w >> (i + 1)), Math.max(2, h >> (i + 1))));
    this.last.uniforms["uSize"]!.value.set(w, h);
    air.uHalfHigh.value = h / 2;
  }

  private aim(eye: Eye, frame: Frame): void {
    const { left, right, top, bottom } = throughWindow(eye, frame, NEAR);
    this.camera.projectionMatrix.makePerspective(left, right, top, bottom, NEAR, FAR, this.camera.coordinateSystem);
    this.camera.projectionMatrixInverse.copy(this.camera.projectionMatrix).invert();
    this.camera.position.set(eye.x, eye.y, eye.far);
  }

  private fill(material: ShaderMaterial, into: WebGLRenderTarget | null): void {
    this.pane.material = material;
    this.renderer.setRenderTarget(into);
    this.renderer.render(this.pane, this.flat);
  }

  /** Draws one place into a picture of its own. */
  private take({ scene, eye: from, water, drift = AT_REST, prepare }: Seen, into: WebGLRenderTarget): void {
    const { renderer, camera } = this;
    prepare();
    const { eye, frame } = drifted(from, this.wide, drift);
    if (water) {
      /* The same view from under the water, looking up. It is upside down, and the water turns it back. */
      const under = (y: number) => 2 * water.at - y;
      this.aim({ ...eye, y: under(eye.y) }, { ...frame, top: under(frame.bottom), bottom: under(frame.top) });
      water.mesh.visible = false;
      air.uMirror.value = 1;
      air.uWaterline.value = water.at - 0.002;
      renderer.setRenderTarget(this.mirror);
      renderer.render(scene, camera);
      air.uMirror.value = 0;
      water.mesh.visible = true;
      water.uniforms.uMirrored.value = this.mirror.texture;
      water.uniforms.uSize.value.set(this.whole.width, this.whole.height);
    }
    this.aim(eye, frame);
    renderer.setRenderTarget(into);
    renderer.render(scene, camera);
  }

  /** Builds all at once what the first drawing of a place needs, and what every drawing ends with. */
  async build({ scene }: Seen): Promise<void> {
    const building: Promise<unknown>[] = [];
    for (const pass of [this.down, this.up, this.last]) {
      this.pane.material = pass;
      building.push(this.renderer.compileAsync(this.pane, this.flat));
    }
    scene.traverseVisible((one) => isDrawn(one) && building.push(this.renderer.compileAsync(one, this.camera)));
    await Promise.all(building);
  }

  /**
   * Gets the graphics card ready for a place before it is seen, and for whatever is hidden in it. A shader is only finished when it is first
   * drawn, for the very kind of picture it is drawn into. So each thing is drawn once by itself, into a small one like the real one.
   * `rest` comes in between, so that whatever is in front goes on.
   */
  async warm({ scene, eye, prepare }: Seen, rest: () => Promise<void>): Promise<void> {
    const { renderer, camera } = this;
    const things: Drawn[] = [];
    scene.traverse((one) => isDrawn(one) && things.push(one));
    await Promise.all(things.map((thing) => renderer.compileAsync(thing, camera)));
    const small = target(this.samples, true);
    for (const thing of things) {
      const { visible, frustumCulled } = thing;
      Object.assign(thing, { visible: true, frustumCulled: false });
      this.aim(eye, wholeWindow(this.wide));
      prepare();
      renderer.setRenderTarget(small);
      renderer.render(thing, camera);
      renderer.setRenderTarget(null);
      Object.assign(thing, { visible, frustumCulled });
      const { fragmentShader, uniforms } = thing.material;
      const isQuick = this.drawnOnce.has(fragmentShader) && !Object.values(uniforms).some(({ value }) => value instanceof Texture);
      this.drawnOnce.add(fragmentShader);
      if (isQuick) continue;
      await this.caughtUp();
      await rest();
    }
    small.dispose();
  }

  /** Waits until the graphics card has done all that it was asked to, without holding up the page. */
  private async caughtUp(): Promise<void> {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const asked = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    if (!asked) return;
    gl.flush();
    do await new Promise(requestAnimationFrame);
    while (gl.getSyncParameter(asked, gl.SYNC_STATUS) === gl.UNSIGNALED);
    gl.deleteSync(asked);
  }

  /** Keeps the place just as it was last drawn, to be left behind while another comes over it. */
  hold(): void {
    this.release();
    this.left = { whole: this.whole, bloom: this.ups[0]! };
    this.last.uniforms["uLeftLight"]!.value.set(this.last.uniforms["uDim"]!.value, this.last.uniforms["uBlooms"]!.value);
    this.whole = target(this.samples, true);
    this.whole.setSize(this.left.whole.width, this.left.whole.height);
    this.ups[0] = target();
    this.ups[0].setSize(this.left.bloom.width, this.left.bloom.height);
    this.last.uniforms["uPicture"]!.value = this.whole.texture;
    this.last.uniforms["uBloom"]!.value = this.ups[0].texture;
    this.last.uniforms["uLeft"]!.value = this.left.whole.texture;
    this.last.uniforms["uLeftBloom"]!.value = this.left.bloom.texture;
  }

  /** Lets go of the place that was left. */
  release(): void {
    this.left?.whole.dispose();
    this.left?.bloom.dispose();
    this.left = undefined;
    this.last.uniforms["uLies"]!.value.set(0, 0, 0);
    this.last.uniforms["uLeft"]!.value = this.last.uniforms["uLeftBloom"]!.value = null;
  }

  draw(seen: Seen, leaving?: Leaving): void {
    this.take(seen, this.whole);
    if (leaving && this.left) {
      const { lies, over, from, middle } = leaving;
      this.last.uniforms["uLies"]!.value.set(lies.scale, lies.x, lies.y);
      this.last.uniforms["uComing"]!.value.set(over, from, middle.x / this.wide + 0.5, middle.y + 0.5);
    }

    this.downs.forEach((one, i) => {
      const from = i ? this.downs[i - 1]! : this.whole;
      this.down.uniforms["uFrom"]!.value = from.texture;
      this.down.uniforms["uStep"]!.value.set(1 / from.width, 1 / from.height);
      this.down.uniforms["uFirst"]!.value = i ? 0 : 1;
      this.fill(this.down, one);
    });
    for (let i = this.ups.length - 1; i >= 0; i -= 1) {
      const from = i === this.ups.length - 1 ? this.downs[i + 1]! : this.ups[i + 1]!;
      this.up.uniforms["uFrom"]!.value = from.texture;
      this.up.uniforms["uOver"]!.value = this.downs[i]!.texture;
      this.up.uniforms["uStep"]!.value.set(1 / from.width, 1 / from.height);
      this.fill(this.up, this.ups[i]!);
    }
    this.last.uniforms["uSeconds"]!.value = air.uTime.value;
    this.fill(this.last, null);
  }
}
