import type { LatLon } from "@yogananda/core";
import { AdditiveBlending, BackSide, BufferAttribute, BufferGeometry, CanvasTexture, CatmullRomCurve3, DoubleSide, Float32BufferAttribute, Group, LinearFilter, Matrix4, Mesh, NoColorSpace, ShaderMaterial, SphereGeometry, type Texture, Vector2, Vector3 } from "three";
import { air, FIRES } from "../world/air.ts";
import shared from "../world/glsl/air.glsl?raw";
import { fetched } from "../world/texture.ts";
import { RELIEF, SHAPE, WATERS } from "./files.ts";
import ball from "./glsl/ball.frag.glsl?raw";
import earth from "./glsl/earth.glsl?raw";
import earthVert from "./glsl/earth.vert.glsl?raw";
import land from "./glsl/land.frag.glsl?raw";
import riverFrag from "./glsl/river.frag.glsl?raw";
import riverVert from "./glsl/river.vert.glsl?raw";
import sky from "./glsl/sky.frag.glsl?raw";
import { onEarth } from "./view.ts";

/** What the files hold, as tools/india/make.py keeps it: this part of the world, in degrees. */
const [SOUTH, NORTH, WEST, EAST] = [4, 40, 62, 100];
/** The mountains are raised so many times, or from this high India would be flat. */
const RAISED = 11;
const HIGHEST = (8848 / 6_371_000) * RAISED;
/** Water lies this much over the ground, so that none is lost in it. */
const WATERS_OVER = 0.0012;
/** Into how many pieces each stretch of a line is bent. */
const WINDS = 4;
/** How finely the lamplight on the ground is kept, in points for each degree. */
const GLOW_FINE = 14;

/** Lines of longitude and latitude, one after the other. The lower the rank of a river, the greater it is. */
interface Waters {
  rivers: [rank: number, line: number[]][];
  shores: number[][];
}

/** What every shader over the earth knows. */
export const seen = {
  ...air,
  uToEye: { value: new Matrix4() },
  uToWindow: { value: new Matrix4() },
  uFrom: { value: new Vector3() },
  uWindow: { value: new Vector2() },
  uFine: { value: 1 },
};
export const overEarth = (vertexShader: string, fragmentShader: string, uniforms: Record<string, { value: unknown }> = {}): ShaderMaterial =>
  new ShaderMaterial({ vertexShader: `${earth}\n${vertexShader}`, fragmentShader: `${shared}\n${earth}\n${fragmentShader}`, uniforms: { ...seen, ...uniforms }, defines: { FIRES } });

/** One in the west and south, and how far that is to the east and down from the north, from 0 to 1. */
const onPlate = ([lat, lon]: LatLon): [number, number] => [(lon - WEST) / (EAST - WEST), (NORTH - lat) / (NORTH - SOUTH)];

export interface Light {
  at: LatLon;
  /** From 0 to 1. */
  strength: number;
}

/** India and what lies around it, as the moon shows it. */
export class Ground {
  readonly group = new Group();
  private readonly glow = document.createElement("canvas");
  private readonly glowing: CanvasTexture;

  private constructor(
    lit: Texture,
    private readonly shape: Texture,
    private readonly heights: ImageData,
    waters: Waters,
  ) {
    [this.glow.width, this.glow.height] = [(EAST - WEST) * GLOW_FINE, (NORTH - SOUTH) * GLOW_FINE];
    this.glowing = new CanvasTexture(this.glow);
    this.glowing.flipY = false;
    this.glowing.minFilter = LinearFilter;
    this.glowing.generateMipmaps = false;
    for (const plate of [lit, shape]) {
      plate.anisotropy = 8;
      /* Their tones are shown as they are. */
      plate.colorSpace = NoColorSpace;
    }
    const parts = [
      new Mesh(new SphereGeometry(30, 32, 24), overEarth(earthVert, sky)),
      new Mesh(new SphereGeometry(0.9975, 128, 96), overEarth(earthVert, ball)),
      new Mesh(this.landscape(), overEarth(earthVert, land, { uRelief: { value: lit }, uShape: { value: this.shape }, uLamplight: { value: this.glowing } })),
      new Mesh(this.streams(waters), overEarth(riverVert, riverFrag)),
    ];
    parts[0]!.material.side = BackSide;
    parts[0]!.material.depthWrite = false;
    Object.assign(parts[3]!.material, { transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide });
    parts.forEach((part, i) => {
      part.frustumCulled = false;
      part.renderOrder = i;
    });
    this.group.add(...parts);
  }

  static async load(): Promise<Ground> {
    const [lit, plate, waters] = await Promise.all([fetched(RELIEF), fetched(SHAPE), fetch(WATERS).then((found) => found.json() as Promise<Waters>)]);
    const image = plate.image as ImageBitmap;
    const canvas = new OffscreenCanvas(image.width, image.height);
    const pen = canvas.getContext("2d")!;
    pen.drawImage(image, 0, 0);
    return new Ground(lit, plate, pen.getImageData(0, 0, image.width, image.height), waters);
  }

  /** How high the ground is at a place, with the earth's radius as 1. */
  heightAt(at: LatLon): number {
    const { width, height, data } = this.heights;
    const [across, down] = onPlate(at);
    const [x, y] = [Math.min(width - 1.001, Math.max(0, across * width - 0.5)), Math.min(height - 1.001, Math.max(0, down * height - 0.5))];
    const [i, j] = [Math.floor(x), Math.floor(y)];
    const one = (a: number, b: number): number => data[(b * width + a) * 4]! / 255;
    const top = one(i, j) + (one(i + 1, j) - one(i, j)) * (x - i);
    const foot = one(i, j + 1) + (one(i + 1, j + 1) - one(i, j + 1)) * (x - i);
    return (top + (foot - top) * (y - j)) * HIGHEST;
  }

  private landscape(): BufferGeometry {
    const { width, height } = this.heights;
    const [points, on] = [new Float32Array((width + 1) * (height + 1) * 3), new Float32Array((width + 1) * (height + 1) * 2)];
    const corners: number[] = [];
    for (let j = 0, k = 0; j <= height; j++) {
      for (let i = 0; i <= width; i++, k++) {
        const at: LatLon = [NORTH - (j / height) * (NORTH - SOUTH), WEST + (i / width) * (EAST - WEST)];
        onEarth(at, this.heightAt(at)).toArray(points, k * 3);
        on.set([i / width, j / height], k * 2);
        if (i < width && j < height) corners.push(k, k + width + 1, k + 1, k + 1, k + width + 1, k + width + 2);
      }
    }
    return new BufferGeometry().setAttribute("position", new BufferAttribute(points, 3)).setAttribute("uv", new BufferAttribute(on, 2)).setIndex(corners);
  }

  /** Each river, and each shore, as a thin ribbon that always faces us. A shore has a width below 0. */
  private streams({ rivers, shores }: Waters): BufferGeometry {
    const [points, toward, stream, corners] = [[] as number[], [] as number[], [] as number[], [] as number[]];
    const all: [width: number, line: number[]][] = [...rivers.map(([rank, line]): [number, number[]] => [Math.max(0, (8 - rank) / 5), line]), ...shores.map((line): [number, number[]] => [-1, line])];
    for (const [width, line] of all) {
      const course = Array.from({ length: line.length / 2 }, (_, i): LatLon => [line[2 * i + 1]!, line[2 * i]!]);
      const bed = this.winding(course.map((at) => onEarth(at, this.heightAt(at) + WATERS_OVER)));
      let down = 0;
      bed.forEach((at, i) => {
        if (i) down += at.distanceTo(bed[i - 1]!);
        const next = i < bed.length - 1 ? bed[i + 1]! : at.clone().multiplyScalar(2).sub(bed[i - 1]!);
        for (const side of [-1, 1]) {
          points.push(at.x, at.y, at.z);
          toward.push(next.x, next.y, next.z);
          stream.push(side, down, width);
        }
        const k = points.length / 3 - 2;
        if (i < bed.length - 1) corners.push(k, k + 1, k + 2, k + 2, k + 1, k + 3);
      });
    }
    return new BufferGeometry().setAttribute("position", new Float32BufferAttribute(points, 3)).setAttribute("toward", new Float32BufferAttribute(toward, 3)).setAttribute("stream", new Float32BufferAttribute(stream, 3)).setIndex(corners);
  }

  /** The same line without corners, as water runs. */
  private winding(line: Vector3[]): Vector3[] {
    return line.length < 3 ? line : new CatmullRomCurve3(line, false, "centripetal").getPoints((line.length - 1) * WINDS);
  }

  /** Lamps light the ground they stand on. */
  lightBy(lights: Light[]): void {
    const pen = this.glow.getContext("2d")!;
    pen.globalCompositeOperation = "source-over";
    pen.fillStyle = "#000";
    pen.fillRect(0, 0, this.glow.width, this.glow.height);
    pen.globalCompositeOperation = "lighter";
    for (const { at, strength } of lights) {
      if (!strength) continue;
      const [across, down] = onPlate(at);
      const [x, y, reach] = [across * this.glow.width, down * this.glow.height, GLOW_FINE * (1.5 + 2 * strength)];
      const light = pen.createRadialGradient(x, y, 0, x, y, reach);
      for (const [far, much] of [[0, 1], [0.035, 0.7], [0.1, 0.36], [0.24, 0.15], [0.5, 0.05], [1, 0]] as const) light.addColorStop(far, `rgb(${Math.round(255 * much * (0.55 + 0.45 * strength))} 0 0)`);
      pen.fillStyle = light;
      pen.fillRect(x - reach, y - reach, 2 * reach, 2 * reach);
    }
    this.glowing.needsUpdate = true;
  }
}
