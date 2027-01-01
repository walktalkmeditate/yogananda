import { BufferAttribute, BufferGeometry, DoubleSide, Group, Mesh, ShaderMaterial, type Texture } from "three";
import sheets from "../../lands/sheets.json";
import { air, FIRES } from "../air.ts";
import shared from "../glsl/air.glsl?raw";
import look from "../glsl/photo.frag.glsl?raw";
import { photographAt } from "../texture.ts";
import type { Spot3, Touch } from "./land.ts";

export type SheetName = keyof typeof sheets;

/* The listening room's own photographs are kept out of this, or every altar would fetch them for when there is no signal. */
const files = import.meta.glob<string>(["../../lands/*.webp", "!../../lands/room-*.webp"], { eager: true, query: "?url", import: "default" });

/** How a photograph stands in the window: the eye's own height there, and which part of the photograph is seen where. */
export interface Placing {
  /** How high in the window the horizon is, and how far the eye is from the window. */
  eye: number;
  far: number;
  /** The row of the photograph that is its horizon, and how many of its pixels make one window height. */
  horizon: number;
  scale: number;
  /** One of its columns, and where across the window that is seen. */
  column: number;
  at: number;
}

/** How many of a photograph's pixels make a window height, if it is to reach from behind his picture's frame to the window's far side, on a window that is wider than it is high. */
export const besidePicture = (columns: number, wide: number): number => columns / Math.max(1.05, 0.94 * wide - 0.31);

/** The same behind the voice, where nothing hides its ends: it reaches just past the window on both sides. */
export const acrossWindow = (columns: number, wide: number): number => columns / (wide + 0.12);

/** How high the horizon is there: as high as this, but never so high that the photograph's last row comes into sight. */
export const grounded = (eye: number, horizon: number, ends: number, scale: number): number => Math.min(eye, (ends - horizon) / scale - 0.52);

/** A photograph set out in space. Seen by an eye that doesn't move, it is as it was taken. When the eye moves, the near moves before the far. */
export class Placed {
  constructor(private readonly how: Placing) {}

  /** The place `away` from the eye that is seen at this point of the photograph. */
  at(column: number, row: number, away: number): Spot3 {
    const { eye, far, horizon, scale, column: known, at } = this.how;
    const reach = away / far;
    return { x: (at + (column - known) / scale) * reach, y: eye - ((row - horizon) / scale) * reach, z: far - away };
  }

  /** How far off level ground is that lies at `level`, where it is seen at this row. */
  onLevel(row: number, level: number): number {
    const { eye, far, horizon, scale } = this.how;
    return (far * (eye - level) * scale) / Math.max(1, row - horizon);
  }

  /** The column and row of the photograph under a point of the window. */
  under(x: number, y: number): { column: number; row: number } {
    const { eye, horizon, scale, column, at } = this.how;
    return { column: column + (x - at) * scale, row: horizon + (eye - y) * scale };
  }

  /** The same for a touch, by an eye that may have moved: what is near has shifted under it more than what is far. */
  touched({ eye, x, y }: Touch, away: (column: number, row: number) => number): { column: number; row: number } {
    let found = this.under(x, y);
    for (let i = 0; i < 6; i += 1) {
      const shifted = 1 - this.how.far / away(found.column, found.row);
      found = this.under(x - eye.x * shifted, y - (eye.y - this.how.eye) * shifted);
    }
    return found;
  }
}

interface Making {
  /** How far each point of the photograph is from the eye. */
  away(column: number, row: number, placed: Placed): number;
  /** Only this much of the sheet: its left, top, right and bottom on the photograph. */
  part?: [number, number, number, number];
  /** Into how many parts it is bent, across and down. */
  steps?: [number, number];
  /** The point it rocks about, for something that floats. */
  pivot?: [column: number, row: number];
  /** Mirrors it across this column, to go on where the photograph ends. */
  mirrored?: number;
  /** Mirrors it across this row, to go on below it. */
  flipped?: number;
  /** GLSL that moves `uv`, that changes what is `seen`, and that changes `albedo`, `n` and `glows`. */
  moves?: string;
  seen?: string;
  surface?: string;
  also?: string;
  uniforms?: Record<string, { value: unknown }>;
  /** What is nearer is drawn later. */
  order: number;
}

/** Whoever cut them out kept this far from the edge of a photograph, in its columns. */
const KEPT_OFF = 60;
const COLUMNS = 1500;

/** One part of a photograph, cut out of it. */
export class Sheet {
  readonly mesh: Mesh<BufferGeometry, ShaderMaterial>;
  private readonly spots: [column: number, row: number][] = [];

  private constructor(name: SheetName, texture: Texture, private readonly how: Making) {
    const [wholeLeft, wholeTop, wholeRight, wholeBottom] = sheets[name].box as [number, number, number, number];
    const [left, top, right, bottom] = how.part ?? [wholeLeft, wholeTop, wholeRight, wholeBottom];
    const [across, down] = how.steps ?? [1, 1];
    const [uv, photo, index]: number[][] = [[], [], []];
    for (let j = 0; j <= down; j += 1) {
      for (let i = 0; i <= across; i += 1) {
        const [column, row] = [left + ((right - left) * i) / across, top + ((bottom - top) * j) / down];
        this.spots.push([how.mirrored === undefined ? column : 2 * how.mirrored - column, how.flipped === undefined ? row : 2 * how.flipped - row]);
        uv!.push((column - wholeLeft) / (wholeRight - wholeLeft), (row - wholeTop) / (wholeBottom - wholeTop));
        photo!.push(column, row);
        const at = j * (across + 1) + i;
        if (i && j) index!.push(at - across - 2, at - 1, at, at - across - 2, at, at - across - 1);
      }
    }
    const shape = new BufferGeometry();
    shape.setAttribute("position", new BufferAttribute(new Float32Array(this.spots.length * 3), 3));
    shape.setAttribute("uv", new BufferAttribute(new Float32Array(uv!), 2));
    shape.setAttribute("aPhoto", new BufferAttribute(new Float32Array(photo!), 2));
    shape.setIndex(index!);
    const { moves = "", seen = "", surface = "", also = "", uniforms = {} } = how;
    this.mesh = new Mesh(
      shape,
      new ShaderMaterial({
        defines: { FIRES },
        uniforms: { ...air, ...uniforms, uSheet: { value: texture } },
        vertexShader: `attribute vec2 aPhoto;
varying vec2 vPhoto;
varying vec2 vUv;
varying vec3 vAt;
void main() {
  vPhoto = aPhoto;
  vUv = uv;
  vec4 at = modelMatrix * vec4(position, 1.0);
  vAt = at.xyz;
  gl_Position = projectionMatrix * viewMatrix * at;
}`,
        fragmentShader: `${shared}\n${look.replace("//ALSO", also).replace("//MOVES", moves).replace("//SEEN", seen).replace("//SURFACE", surface)}`,
        transparent: true,
        side: DoubleSide,
      }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = how.order;
    /* A boat ends by itself. Whatever goes on past the photograph was cut off there. */
    const isCut = (column: number, own: number): boolean => column !== own || own < KEPT_OFF || own > COLUMNS - KEPT_OFF;
    const ends = [isCut(left, wholeLeft), isCut(right, wholeRight)];
    this.mesh.userData["cut"] = how.mirrored === undefined ? ends : ends.reverse();
  }

  static async of(name: SheetName, how: Making, photograph = photographAt(files[`../../lands/${name}.webp`]!)): Promise<Sheet> {
    return new Sheet(name, await photograph, how);
  }

  /** Stands it where the window's shape asks for it. */
  place(placed: Placed): void {
    const { away, pivot } = this.how;
    const home = pivot ? placed.at(...pivot, away(...pivot, placed)) : { x: 0, y: 0, z: 0 };
    const position = this.mesh.geometry.getAttribute("position") as BufferAttribute;
    this.spots.forEach(([column, row], i) => {
      const { x, y, z } = placed.at(column, row, away(column, row, placed));
      position.setXYZ(i, x - home.x, y - home.y, z - home.z);
    });
    position.needsUpdate = true;
    this.mesh.position.set(home.x, home.y, home.z);
    this.mesh.userData["home"] = home;
  }

  get home(): Spot3 {
    return this.mesh.userData["home"] as Spot3;
  }
}

/** Where a line drawn from point to point across a photograph is at this column, such as the edge of the water. */
export const along =
  (line: [column: number, row: number][]) =>
  (column: number): number => {
    const next = line.findIndex(([x]) => x >= column);
    if (next <= 0) return next ? line.at(-1)![1] : line[0]![1];
    const [[ax, ay], [bx, by]] = [line[next - 1]!, line[next]!];
    return ay + ((by - ay) * (column - ax)) / (bx - ax);
  };

/** All the parts of one photograph, in a group. */
export function together(all: Sheet[]): { group: Group; place(placed: Placed): void } {
  const group = new Group();
  group.add(...all.map(({ mesh }) => mesh));
  return { group, place: (placed) => all.forEach((one) => one.place(placed)) };
}
