import { Hanging } from "@yogananda/core";
import { CylinderGeometry, Group, Mesh, Vector3 } from "three";
import { temple } from "./incense.ts";
import { stuff } from "./stuff.ts";
import type { BellHere } from "./telling.ts";
import { footShadow, type Mood, Warmth } from "./things.ts";

/** How long it takes to be hung, and how much of that goes by before the cord has come down to it. */
const [GOES_S, CORD_COMES] = [1.9, 0.34];
/** Where its mouth is, in its own heights below the top it hangs by. */
const MOUTH = 0.9;
const CORD = 0.016;
/** How it swings when it is touched: how far, how fast, and how soon that is over. */
const RINGS = { far: 0.46, fast: 8.2, over: 0.85 };
/** On a cord longer than this, in window heights, the wind moves it no further than on this one. */
const SWAYS_ON = 0.22;
/** Hung, it shines a little by itself. */
const SHINES = 0.3;
const DOWN = new Vector3(0, -1, 0);

const smooth = (t: number): number => t * t * (3 - 2 * t);
const within = (t: number): number => Math.min(1, Math.max(0, t));

interface Spot {
  x: number;
  y: number;
  z: number;
}

/** The small bell that stands for the line of the day. Hung on its red cord it brings one each day, and standing on the stone it brings none. */
export class LineBell {
  readonly group = new Group();
  private readonly warmth = new Warmth();
  private readonly cord = new Mesh(new CylinderGeometry(CORD, CORD, 1, 8).translate(0, -0.5, 0), stuff({ surface: "albedo = vec3(0.5, 0.03, 0.03) * (0.7 + 0.5 * noise3(vAt * 900.0));" }));
  private readonly bell = new Group();
  private readonly shade = footShadow(1.5, 1);
  private readonly swings = new Hanging();
  /** How far it has been hung, 0 to 1. It is where it belongs when it is first seen. */
  private hung: number | undefined;
  private foot: Spot = { x: 0, y: 0, z: 0 };
  private hook: Spot = { x: 0, y: 1, z: 0 };
  private top = 0.5;
  private size = 0.05;
  private readonly to = new Vector3();

  constructor() {
    this.bell.add(...temple(this.warmth.brass("#e2ad55", 0.95)));
    this.group.add(this.cord, this.bell, this.shade);
  }

  /** `top` is how high it hangs by its ring. */
  setOut(foot: Spot, hook: Spot, top: number, size: number): void {
    Object.assign(this, { foot, hook, top, size });
    this.shade.position.set(foot.x, foot.y + 0.001, foot.z);
    this.shade.scale.setScalar(size);
  }

  /** Where the middle of it is. */
  get middle(): Vector3 {
    return this.bell.localToWorld(new Vector3(0, -MOUTH / 2, 0));
  }

  step({ hangs, rung }: BellHere, { near, stir }: Mood, gust: number, passed: number): void {
    const { foot, hook, size } = this;
    const wanted = hangs ? 1 : 0;
    const before = this.hung ?? wanted;
    const way = passed / GOES_S;
    const hung = passed ? before + Math.max(-way, Math.min(way, wanted - before)) : wanted;
    this.hung = hung;
    const [comes, lifts] = [smooth(within(hung / CORD_COMES)), smooth(within((hung - CORD_COMES) / (1 - CORD_COMES)))];

    this.warmth.near.value = Math.max(near, SHINES * lifts);

    if (passed) this.swings.step(gust, passed);
    const stands = foot.y + MOUTH * size;
    const long = hook.y - (stands + (this.top - stands) * lifts);
    const turn = this.swings.swing * lifts * Math.min(1, SWAYS_ON / long);
    const at = this.to.set(foot.x + (hook.x - foot.x) * lifts + Math.sin(turn) * long, hook.y - Math.cos(turn) * long, foot.z + (hook.z - foot.z) * lifts);
    this.bell.position.copy(at);
    this.bell.scale.setScalar(size);
    const rings = rung >= 0 ? RINGS.far * Math.exp(-rung * RINGS.over) * Math.sin(rung * RINGS.fast) : 0;
    this.bell.rotation.set(0, rings * 0.7 * lifts, turn + rings * (0.14 + 0.86 * lifts) + 0.06 * Math.sin(Math.PI * 2 * stir) * (1 - lifts));

    this.cord.visible = comes > 0;
    this.cord.position.set(hook.x, hook.y, hook.z);
    const along = at.sub(this.cord.position);
    this.cord.scale.set(size, along.length() * comes, size);
    this.cord.quaternion.setFromUnitVectors(DOWN, along.normalize());
    this.shade.visible = lifts < 0.9;
  }
}
