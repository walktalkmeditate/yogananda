import { LinearFilter, LinearMipmapLinearFilter, Mesh, NoBlending, NoColorSpace, Shape, ShaderMaterial, ShapeGeometry, Texture, Vector2, Vector4 } from "three";
import { air } from "./air.ts";
import { across, middle, type Pane } from "./layout.ts";
import { archEdge } from "./stone.ts";

const TALL = 14 / 11;

/** What a picture's frame goes around, filled. */
export function archFace(): ShapeGeometry {
  const shape = new Shape();
  archEdge(1, TALL).forEach(({ at: [x, y] }, i) => (i ? shape.lineTo(x, y) : shape.moveTo(x, y)));
  return new ShapeGeometry(shape);
}

/** What has happened to a picture's light just now. */
export interface PictureLight {
  /** How much of its light is gone, 0 to 1. */
  dim: number;
  /** A flame held near it, in the window's own measure, and how near, 0 to 1. */
  hand?: { x: number; y: number; near: number } | undefined;
  /** How far it has gone blank, as a photographic plate, and where and how strongly someone asks for it. */
  blank?: number;
  asked?: { x: number; y: number; far: number } | undefined;
}

/**
 * A master's picture, just as it is: black and white, and never lit or graded with the place around it. It is drawn into
 * the same scene as its frame, so that the two are never apart. No light in it says so to the last pass, in its alpha.
 */
export class Portrait {
  readonly mesh: Mesh<ShapeGeometry, ShaderMaterial>;
  private readonly texture: Texture;

  constructor(private readonly picture: HTMLImageElement) {
    this.texture = new Texture(picture);
    this.texture.colorSpace = NoColorSpace;
    this.texture.minFilter = LinearMipmapLinearFilter;
    this.texture.magFilter = LinearFilter;
    this.texture.anisotropy = 4;
    this.mesh = new Mesh(
      archFace(),
      new ShaderMaterial({
        uniforms: {
          uTime: air.uTime,
          uMirror: air.uMirror,
          uPicture: { value: this.texture },
          uShown: { value: new Vector4(1, 1, 0, 0) },
          uDim: { value: 0 },
          uHand: { value: new Vector4(0, 0, 0, 1) },
          uBlank: { value: 0 },
          uAsked: { value: new Vector4(0, 0, 0, 1) },
          uGrain: { value: new Vector2(1, TALL) },
        },
        vertexShader: `varying vec2 vOn;
varying vec2 vAt;
void main() {
  vOn = position.xy;
  vec4 at = modelMatrix * vec4(position, 1.0);
  vAt = at.xy;
  gl_Position = projectionMatrix * viewMatrix * at;
}`,
        fragmentShader: `uniform sampler2D uPicture;
uniform float uTime;
uniform float uMirror;
/* Which part of the picture is shown. */
uniform vec4 uShown;
uniform float uDim;
uniform vec4 uHand;
uniform float uBlank;
uniform vec4 uAsked;
varying vec2 vOn;
varying vec2 vAt;

float plateNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  vec4 n = fract(sin(vec4(dot(i, vec2(127.1, 311.7)), dot(i + vec2(1.0, 0.0), vec2(127.1, 311.7)), dot(i + vec2(0.0, 1.0), vec2(127.1, 311.7)), dot(i + 1.0, vec2(127.1, 311.7)))) * 43758.5453);
  return mix(mix(n.x, n.y, f.x), mix(n.z, n.w, f.x), f.y);
}

void main() {
  if (uMirror > 0.5) discard;
  vec2 on = vec2(vOn.x + 0.5, 1.0 - vOn.y / ${TALL.toFixed(5)});
  vec3 c = texture2D(uPicture, on * uShown.xy + uShown.zw).rgb;
  /* It clears to bare silver from the hand outward, and comes up out of it from the middle. */
  float from_ = length((vOn - vec2(0.0, 0.72)) * vec2(1.0, 0.8));
  float bare = smoothstep(0.0, 0.45, uBlank * 1.5 - (1.0 - from_) * 0.55 + 0.16 * (plateNoise(vOn * 7.0) - 0.5));
  vec3 plate = vec3(0.6, 0.595, 0.575) * (0.92 + 0.12 * plateNoise(vOn * 2.3 + 3.0) + 0.05 * plateNoise(vOn * 40.0));
  plate += vec3(0.4, 0.3, 0.16) * uAsked.z * exp(-dot(vAt - uAsked.xy, vAt - uAsked.xy) / (uAsked.w * uAsked.w));
  c = mix(c, plate, bare);
  float byHand = uHand.z * exp(-length(vAt - uHand.xy) / uHand.w);
  c *= 1.0 - uDim * (1.0 - byHand);
  c += (1.0 - c) * c * byHand * 0.7;
  gl_FragColor = vec4(c, 0.0);
}`,
        blending: NoBlending,
      }),
    );
    this.mesh.position.z = 0.003;
  }

  /** Waits until the picture itself has come, and asks once more for one that didn't. Without it there is still the place, around an empty frame. */
  async ready(): Promise<void> {
    const { picture } = this;
    try {
      await picture.decode().catch(() => {
        picture.src = picture.currentSrc || picture.src;
        return picture.decode();
      });
      this.take();
    } catch (error) {
      console.error(error);
      this.mesh.visible = false;
      picture.addEventListener("load", () => this.take(), { once: true });
    }
  }

  discard(): void {
    this.texture.dispose();
  }

  /** Works out which part of the picture fills the frame. */
  private take(): void {
    this.mesh.visible = true;
    const { naturalWidth: wide, naturalHeight: high } = this.picture;
    const [x, y] = wide / high > 1 / TALL ? [(high / TALL) / wide, 1] : [1, (wide * TALL) / high];
    this.mesh.material.uniforms["uShown"]!.value.set(x, y, (1 - x) / 2, (1 - y) / 2);
    this.texture.flipY = false;
    this.texture.needsUpdate = true;
  }

  stand(pane: Pane): void {
    this.mesh.scale.setScalar(across(pane));
    this.mesh.position.set(middle(pane), pane.bottom, 0.003);
  }

  be({ dim, hand, blank = 0, asked }: PictureLight): void {
    const { uDim, uHand, uBlank, uAsked } = this.mesh.material.uniforms as Record<string, { value: never }>;
    const wide = this.mesh.scale.x;
    uDim!.value = dim as never;
    uBlank!.value = blank as never;
    (uHand!.value as Vector4).set(hand?.x ?? 0, hand?.y ?? 0, hand?.near ?? 0, wide * 0.6);
    (uAsked!.value as Vector4).set(asked?.x ?? 0, asked?.y ?? 0, asked?.far ?? 0, wide * 0.32);
  }
}
