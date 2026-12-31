import { directionTo, type LatLon, type Stop } from "@yogananda/core";
import { AdditiveBlending, BufferAttribute, BufferGeometry, Points, type ShaderMaterial, type Vector3 } from "three";
import eyeLight from "../world/glsl/eye.glsl?raw";
import frag from "./glsl/lamp.frag.glsl?raw";
import vert from "./glsl/lamp.vert.glsl?raw";
import { type Ground, overEarth } from "./ground.ts";
import { apart, type Camera, cameraOf, limbToward, onEarth, seenAt, viewOver, type Window } from "./view.ts";

/** Everything that is further away lies behind the edge of the earth. */
const IN_SIGHT = 0.42;
/** Where the ways to places beyond the snows are counted from. */
const FROM: LatLon = [22.5, 80];
/** How far over the edge of the earth their lamps are seen, and the light within, which is in no place. */
const [OVER_THE_EDGE, WITHIN] = [0.013, 0.05];
/** The least there is between two of them, and the furthest out one is, from -1 to 1 across the window. */
const [LEAST_APART, OUTMOST] = [0.24, 0.88];

export type Where = { kind: "here"; at: LatLon; nearest: number } | { kind: "beyond"; direction: number } | { kind: "within" };

/** Which of the places are in sight, and which way the others lie. */
export function whereAll(stops: Stop[]): Where[] {
  const here = stops.flatMap(({ at }) => (at && apart(at, FROM) < IN_SIGHT ? [at] : []));
  return stops.map(({ at }) => {
    if (!at) return { kind: "within" };
    if (!here.includes(at)) return { kind: "beyond", direction: directionTo(FROM, at) };
    return { kind: "here", at, nearest: Math.min(...here.filter((other) => other !== at).map((other) => apart(at, other))) };
  });
}

/**
 * Where lamps beyond the snows are seen, as directions from north. They keep their order from west to east, but they are
 * drawn together until all of them are in the window, and then apart until each can be told from the next.
 */
export function drawnTogether(directions: number[], window: Window): number[] {
  const camera = cameraOf(viewOver(window), window);
  const acrossAt = (direction: number): number => seenAt(limbToward(camera, direction), camera).x;
  const [north, across] = [acrossAt(0), directions.map(acrossAt)];
  const order = across.map((_, i) => i).sort((a, b) => across[a]! - across[b]!);
  /* How much of its way from the north each side has room for. */
  const [west, east] = [(OUTMOST + north) / Math.max(OUTMOST + north, north - Math.min(...across)), (OUTMOST - north) / Math.max(OUTMOST - north, Math.max(...across) - north)];
  const at = order.map((i) => north + (across[i]! - north) * (across[i]! < north ? west : east));
  for (let turn = 0; turn < 60; turn++) {
    at.forEach((one, i) => {
      const lacks = i ? LEAST_APART - (one - at[i - 1]!) : 0;
      if (lacks > 0) [at[i - 1], at[i]] = [at[i - 1]! - lacks / 2, one + lacks / 2];
    });
    at.forEach((one, i) => (at[i] = Math.max(-OUTMOST, Math.min(OUTMOST, one))));
  }
  const directionAt = (x: number): number => {
    let [low, high] = [-80, 80];
    for (let i = 0; i < 40; i++) {
      const middle = (low + high) / 2;
      if (acrossAt(middle) < x) low = middle;
      else high = middle;
    }
    return low;
  };
  const found = new Array<number>(directions.length);
  order.forEach((i, k) => (found[i] = directionAt(at[k]!)));
  return found;
}

/** A lamp for each place. */
export class Lamps {
  readonly points: Points<BufferGeometry, ShaderMaterial>;
  /** Where each is just now, over the earth. */
  readonly at: Vector3[];
  private readonly how: Float32Array;
  private directions: number[] = [];

  constructor(
    private readonly where: Where[],
    ground: Ground,
  ) {
    this.at = where.map((one) => (one.kind === "here" ? onEarth(one.at, ground.heightAt(one.at) + 0.002) : onEarth(FROM)));
    this.how = new Float32Array(where.flatMap(({ kind }, i) => [0, 0, kind === "within" ? -1 : i + 1]));
    const geometry = new BufferGeometry().setAttribute("position", new BufferAttribute(new Float32Array(where.length * 3), 3)).setAttribute("how", new BufferAttribute(this.how, 3));
    const material = overEarth(vert, `${eyeLight}\n${frag}`);
    Object.assign(material, { transparent: true, depthTest: false, depthWrite: false, blending: AdditiveBlending });
    this.points = new Points(geometry, material);
    this.points.frustumCulled = false;
    this.points.renderOrder = 9;
  }

  /** The window has another shape. */
  fit(window: Window): void {
    const beyond = this.where.flatMap((one) => (one.kind === "beyond" ? [one.direction] : []));
    this.directions = drawnTogether(beyond, window);
  }

  /** The direction in which a lamp beyond the snows is seen. */
  directionOf(i: number): number {
    return this.directions[this.where.slice(0, i).filter(({ kind }) => kind === "beyond").length]!;
  }

  burn(i: number, burns: number, chosen: number): void {
    this.how.set([burns, chosen], i * 3);
    this.points.geometry.attributes["how"]!.needsUpdate = true;
  }

  /** The edge of the earth goes along with whoever looks at it, and so does what lies behind it. */
  step(camera: Camera): void {
    this.where.forEach(({ kind }, i) => {
      if (kind === "beyond") this.at[i] = limbToward(camera, this.directionOf(i)).multiplyScalar(1 + OVER_THE_EDGE);
      if (kind === "within") this.at[i] = limbToward(camera, 0).multiplyScalar(1 + WITHIN);
    });
    const { position } = this.points.geometry.attributes as { position: BufferAttribute };
    this.at.forEach((at, i) => position.setXYZ(i, at.x, at.y, at.z));
    position.needsUpdate = true;
  }
}
