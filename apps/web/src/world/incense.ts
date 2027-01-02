import { type Ring, RINGS } from "@yogananda/core";
import { BoxGeometry, type BufferGeometry, CatmullRomCurve3, CircleGeometry, CylinderGeometry, ExtrudeGeometry, Group, Mesh, type ShaderMaterial, Shape, SphereGeometry, TorusGeometry, TubeGeometry, Vector3 } from "three";
import { turned } from "./brass.ts";
import { slender, stuff } from "./stuff.ts";
import type { BellNow, StickNow } from "./telling.ts";
import { footShadow, type Mood, type Thing, Warmth } from "./things.ts";
import { clayCup } from "./vessels.ts";

/** How tall a whole stick stands over the ash, and how high the ash lies. The cup's rim is a little higher. */
export const [TALL, ASH, RIM] = [0.95, 0.165, 0.2];
/** How thick a stick is at its foot, and the thread of a bell, from the middle out. */
const [STICK, THREAD] = [0.0105, 0.0032];
/** How high the ash is heaped, once the cup is full of it. */
const HEAPED = 0.062;
/** Ash heaped this far, 0 to 1. Lifting a whole heap through the ash would show it below the cup, which is narrower there, and a flattened one would be lit as if it were steep. */
const heapOf = (how: number): BufferGeometry => turned([[0.161, 0], [0.15, 0.2], [0.118, 0.58], [0.07, 0.87], [0.03, 0.98], [0, 1]].map(([out, high]) => [out!, high! * HEAPED * how]), 40);
/** Where each of the three sticks is set in the ash, and how far it leans. */
const SET: { x: number; z: number; leans: number }[] = [{ x: 0, z: 0.01, leans: 0.05 }, { x: 0.05, z: -0.035, leans: 0.12 }, { x: -0.05, z: -0.02, leans: -0.05 }];
/** How far out a bell hangs from its stick, how far down its thread, and how large it is. */
const HANGS = { out: 0.058, down: 0.05, size: 0.108 };
/** Where the last bell hangs on the cup's rim. */
const ON_CUP = new Vector3(0.16, RIM + 0.014, 0.08);
/** As many as there ever are: the first, three on the way, and the last. */
const MOST = 5;
/** A bell whose thread has burned through falls this fast, in its own units a second each second, and comes to lie on the cloth. */
const FALLS = 5.5;
const LIES = { out: 0.16, before: 0.17, high: 0.034 };

/** A small clay lamp beside the cup, for whoever sits together with others: where its flame stands, and how tall that is. */
const BESIDE = { at: new Vector3(-0.37, 0.062, 0.13), size: 0.185, rough: 0.00004 };

/** A bell as it hangs: a unit tall, from 0 down. */
type Made = (brass: ShaderMaterial) => Mesh[];

/** A bell of a Bengal temple, with its tongue. */
export const temple: Made = (brass) => {
  const body = new Mesh(turned([[0.05, -0.1], [0.16, -0.14], [0.24, -0.24], [0.27, -0.42], [0.3, -0.62], [0.38, -0.78], [0.47, -0.86], [0.47, -0.9], [0.42, -0.9], [0.34, -0.8], [0.25, -0.62], [0.2, -0.3], [0, -0.2]], 32), brass);
  const ring = new Mesh(new TorusGeometry(0.075, 0.026, 8, 18), brass);
  ring.position.y = -0.045;
  const tongue = new Mesh(new SphereGeometry(0.085, 12, 10), brass);
  tongue.position.y = -0.93;
  return [body, ring, tongue];
};

/** A bowl that sings, hung by its rim. */
const yoga: Made = (brass) => {
  const bowl = new Mesh(turned([[0, -0.94], [0.2, -0.93], [0.38, -0.84], [0.47, -0.66], [0.48, -0.46], [0.45, -0.45], [0.44, -0.64], [0.35, -0.8], [0, -0.88]], 32), brass);
  const strings = [-1, 0, 1].map((side) => {
    const one = new Mesh(new CylinderGeometry(0.009, 0.009, 0.62, 5), brass);
    one.position.set(side * 0.2, -0.23, side ? 0.1 : -0.22);
    one.rotation.set(side ? -0.33 : 0.72, 0, side * 0.72);
    return one;
  });
  return [bowl, ...strings];
};

/** A pair of small cymbals, as are struck edge to edge. */
const clear: Made = (brass) => {
  const plate = (x: number, turn: number): Mesh => {
    const one = new Mesh(turned([[0, 0.1], [0.13, 0.09], [0.17, 0.02], [0.4, -0.02], [0.42, -0.04], [0.16, -0.01], [0, 0.05]], 32), brass);
    one.position.set(x, -0.56, 0);
    one.rotation.set(0.5, 0, turn);
    return one;
  };
  return [plate(-0.1, 1.25), plate(0.14, -1.25)];
};

/** A flat gong as is hung at temples in Burma, which turns as it rings. */
const burma: Made = (brass) => {
  const edge = new Shape();
  edge.moveTo(0, 0.02);
  edge.quadraticCurveTo(0.1, -0.16, 0.24, -0.34);
  edge.quadraticCurveTo(0.44, -0.58, 0.56, -0.78);
  edge.quadraticCurveTo(0.36, -0.66, 0.26, -0.82);
  edge.quadraticCurveTo(0.12, -0.7, 0, -0.84);
  edge.quadraticCurveTo(-0.12, -0.7, -0.26, -0.82);
  edge.quadraticCurveTo(-0.36, -0.66, -0.56, -0.78);
  edge.quadraticCurveTo(-0.44, -0.58, -0.24, -0.34);
  edge.quadraticCurveTo(-0.1, -0.16, 0, 0.02);
  return [new Mesh(new ExtrudeGeometry(edge, { depth: 0.05, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 2, curveSegments: 10 }).translate(0, 0, -0.025), brass)];
};

/** Four pipes of a wind chime under a bar. */
const echo: Made = (brass) => {
  const bar = new Mesh(new BoxGeometry(0.78, 0.07, 0.1), brass);
  bar.position.y = -0.1;
  const pipes = [0.5, 0.64, 0.78, 0.6].map((long, i) => {
    const one = new Mesh(new CylinderGeometry(0.055, 0.055, long, 14), brass);
    one.position.set(-0.3 + i * 0.2, -0.17 - long / 2, 0);
    return one;
  });
  return [bar, ...pipes];
};

const MADE: Record<Ring, Made> = { temple, yoga, clear, burma, echo };

/** One thread with whatever hangs on it. */
class Hanging {
  readonly group = new Group();
  private readonly swings = new Group();
  private readonly thread: Mesh;
  private readonly kinds: Map<Ring, Group>;

  constructor(brass: ShaderMaterial, red: ShaderMaterial, private readonly own: number) {
    const way = new CatmullRomCurve3([new Vector3(-0.014, 0.004, 0), new Vector3(0.016, 0.006, 0.012), new Vector3(HANGS.out * 0.72, -0.01, 0.008), new Vector3(HANGS.out, -HANGS.down, 0)]);
    this.thread = new Mesh(new TubeGeometry(way, 20, THREAD, 6), red);
    this.kinds = new Map(RINGS.map((ring) => {
      const kind = new Group();
      kind.add(...MADE[ring](brass));
      kind.scale.setScalar(HANGS.size);
      return [ring, kind] as const;
    }));
    this.swings.add(...this.kinds.values());
    this.group.add(this.thread, this.swings);
  }

  be({ ring, swung, fallen }: BellNow, from: Vector3, time: number): void {
    this.group.position.copy(from);
    for (const [name, kind] of this.kinds) kind.visible = name === ring;
    const falls = Math.max(0, fallen);
    this.thread.visible = !falls;
    const rings = swung >= 0 ? 0.55 * Math.exp(-swung * 0.9) * Math.sin(swung * 9) : 0;
    const sways = 0.05 * Math.sin(time * 1.1 + this.own * 1.9) + rings;
    if (!falls) {
      this.swings.position.set(HANGS.out, -HANGS.down, 0);
      this.swings.rotation.set(0, 0.35 * Math.sin(time * 0.6 + this.own) + rings * 1.6, sways);
      return;
    }
    const floor = LIES.high - from.y;
    const down = Math.max(floor, -HANGS.down - (FALLS * falls * falls) / 2);
    const along = Math.min(1, (falls * falls * FALLS) / 2 / Math.max(0.01, from.y));
    this.swings.position.set(HANGS.out + LIES.out * along * (1 + 0.35 * this.own), down, LIES.before * along);
    this.swings.rotation.set(0.25 * along, 0.5 * along, 1.45 * along);
  }

  /** Where the middle of the bell is. */
  middle(into: Vector3): Vector3 {
    return this.swings.localToWorld(into.set(0, -HANGS.size * 0.55, 0));
  }
}

/** The incense of a sitting: up to three sticks in a cup of ash, and the bells that hang on them. */
export class Incense implements Thing {
  readonly group = new Group();
  private readonly warmth = new Warmth();
  private readonly sticks: { stick: Mesh; ember: Mesh }[];
  private readonly hanging: Hanging[];
  private readonly embers = { value: 1 };
  private readonly heap: Mesh;
  private heaped = 1;
  private now: StickNow | undefined;

  constructor() {
    const brass = this.warmth.brass();
    const cup = new Mesh(turned([[0, 0], [0.13, 0], [0.142, 0.012], [0.135, 0.026], [0.07, 0.05], [0.056, 0.066], [0.062, 0.082], [0.15, 0.12], [0.178, 0.16], [0.186, RIM], [0.18, 0.207], [0.17, RIM], [0.162, 0.165], [0.13, 0.14], [0, 0.13]], 56), brass);
    const ash = new Mesh(new CircleGeometry(0.163, 40, 0, Math.PI * 2).rotateX(-Math.PI / 2), stuff({
      surface: `
  float fine = noise3(vAt * 900.0) * 0.5 + noise3(vAt * 260.0) * 0.5;
  albedo = vec3(0.3, 0.285, 0.265) * (0.55 + 0.6 * fine);
  n = bumped(n, fine, 0.0016);`,
    }));
    ash.position.y = ASH;
    this.heap = new Mesh(heapOf(1), ash.material);
    this.heap.position.y = ASH;
    const paste = this.warmth.of("albedo = vec3(0.17, 0.088, 0.045) * (0.55 + 0.9 * noise3(vAt * 700.0)); albedo = mix(albedo, vec3(0.03, 0.02, 0.016), smoothstep(0.985, 1.0, vUv.y));", slender(STICK));
    const glowing = stuff({
      uniforms: { uEmber: this.embers },
      also: ["uniform float uEmber;"],
      surface: `
  float crawl = noise3(vOwn * 160.0 + vec3(0.0, uTime * 0.35, 0.0));
  albedo = vec3(0.16);
  glows = mix(EMBER * 5.0, FIRE * 4.2, crawl * 0.8) * (0.55 + 0.5 * crawl + 0.18 * sin(uTime * 1.9)) * uEmber;`,
    });
    this.sticks = SET.map(({ x, z, leans }) => {
      const stick = new Mesh(new CylinderGeometry(STICK * 0.9, STICK, 1, 14, 24).translate(0, 0.5, 0), paste);
      stick.position.set(x, ASH, z);
      stick.rotation.z = -leans;
      const ember = new Mesh(new SphereGeometry(0.0155, 16, 12), glowing);
      return { stick, ember };
    });
    const red = stuff({ surface: "albedo = vec3(0.5, 0.03, 0.03) * (0.7 + 0.5 * noise3(vAt * 900.0));", ...slender(THREAD) });
    this.hanging = Array.from({ length: MOST }, (_, i) => new Hanging(brass, red, i));
    const lamp = clayCup(BESIDE.rough).group;
    lamp.position.copy(BESIDE.at);
    lamp.scale.setScalar(BESIDE.size);
    this.group.add(lamp, cup, ash, this.heap, footShadow(0.5, 0.4), ...this.sticks.flatMap(({ stick, ember }) => [stick, ember]), ...this.hanging.map(({ group }) => group));
  }

  private at(stick: number, height: number, into = new Vector3()): Vector3 {
    const { x, z, leans } = SET[stick]!;
    return into.set(x + Math.sin(leans) * height * TALL, ASH + Math.cos(leans) * height * TALL, z);
  }

  stand(now: StickNow, time: number): void {
    this.now = now;
    this.sticks.forEach(({ stick, ember }, i) => {
      const height = now.heights[i] ?? 0;
      stick.visible = height > 0;
      stick.scale.y = Math.max(0.0001, height * TALL);
      ember.visible = now.burns && i === now.burning;
      this.at(i, height, ember.position);
    });
    this.heap.visible = now.ash > 0;
    if (now.ash !== this.heaped) {
      this.heaped = now.ash;
      this.heap.geometry.dispose();
      this.heap.geometry = heapOf(now.ash);
    }
    this.embers.value = now.glows;
    this.hanging.forEach((one, i) => {
      const bell = now.bells[i];
      one.group.visible = bell !== undefined;
      if (bell) one.be(bell, bell.onCup ? ON_CUP : this.at(bell.stick, bell.height), time);
    });
  }

  be({ near }: Mood): void {
    this.warmth.near.value = near;
  }

  /** Where the burning tip is in the world, or the highest one. */
  tip(): Vector3 {
    this.group.updateWorldMatrix(true, true);
    const { heights, burning } = this.now ?? { heights: [0], burning: 0 };
    return this.group.localToWorld(this.at(burning, heights[burning] ?? 0));
  }

  /** Where the flame of the small lamp beside it stands in the world, and how tall it is there. */
  lamp(): { at: Vector3; size: number } {
    this.group.updateWorldMatrix(true, true);
    const at = this.group.localToWorld(BESIDE.at.clone());
    return { at, size: this.group.localToWorld(BESIDE.at.clone().setY(BESIDE.at.y + BESIDE.size)).distanceTo(at) };
  }

  /** Where its bells are in the world, one after another. */
  bells(): Vector3[] {
    this.group.updateWorldMatrix(true, true);
    return (this.now?.bells ?? []).map((_, i) => this.hanging[i]!.middle(new Vector3()));
  }
}
