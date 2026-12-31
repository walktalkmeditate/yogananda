import { BufferGeometry, Color, Float32BufferAttribute, Mesh, MirroredRepeatWrapping, RepeatWrapping, type ShaderMaterial, Vector2 } from "three";
import { room } from "../scenes/room.ts";
import alsoMoves from "./glsl/cloth.vert.glsl?raw";
import moves from "./glsl/cloth.moves.glsl?raw";
import surface from "./glsl/cloth.surface.glsl?raw";
import { stuff } from "./stuff.ts";
import { orPlain, photographAt } from "./texture.ts";

const files = import.meta.glob<string>("../cloths/*.webp", { eager: true, query: "?url", import: "default" });
export const clothFile = (name: string): string => files[`../cloths/${name}.webp`]!;

interface Weave {
  /** How tall the whole photograph is on the altar, in window heights, and how much of that is its hem, which isn't repeated. */
  tall: number;
  hem: number;
  /** Whether the pattern above the hem goes there and back, and not over again from the start. */
  mirrors?: boolean;
  /** How green, in linear light, its ground is and its metal threads are. Without it there are none. */
  gold?: [ground: number, thread: number];
}

/** Real cloths from the masters' own lands. `tools/lands/README.md` says which. */
const WEAVES: Record<string, Weave> = {
  altar: { tall: 0.27, hem: 0.45, mirrors: true, gold: [0.07, 0.24] },
  jesus: { tall: 0.24, hem: 0, gold: [0.09, 0.2] },
  babaji: { tall: 0.17, hem: 0, mirrors: true },
  "lahiri-mahasaya": { tall: 0.17, hem: 0, gold: [0.17, 0.34] },
  "sri-yukteswar": { tall: 0.12, hem: 0.2, mirrors: true },
  yogananda: { tall: 0.26, hem: 0.25, mirrors: true },
  within: { tall: 0.22, hem: 0, gold: [0.05, 0.2] },
  /* On special days. */
  gold: { tall: 0.088, hem: 0, gold: [0.16, 0.42] },
  christmas: { tall: 0.19, hem: 0.068, gold: [0.09, 0.3] },
  white: { tall: 0.2, hem: 0.155 },
};

/** In how many places along the front the air is felt, and how far it moves the hem. */
const WINDS = 9;
const [MOVES, FOLLOWS_S] = [0.09, 0.35];
/** How finely the cloth is bent across, and in each of its parts from the fringe to the back. */
const ACROSS = 260;
const PARTS = [3, 14, 6, 2];

function sheet(): BufferGeometry {
  const rows = PARTS.flatMap((many, part) => Array.from({ length: many }, (_, i) => part + i / many)).concat(PARTS.length);
  const [position, normal, uv, index]: number[][] = [[], [], [], []];
  rows.forEach((row, j) => {
    for (let i = 0; i <= ACROSS; i += 1) {
      position!.push(i / ACROSS - 0.5, row, 0);
      normal!.push(0, 0, 1);
      uv!.push(0, 0);
      if (!i || !j) continue;
      const at = j * (ACROSS + 1) + i;
      index!.push(at - ACROSS - 2, at - ACROSS - 1, at, at - ACROSS - 2, at, at - 1);
    }
  });
  const shape = new BufferGeometry();
  shape.setAttribute("position", new Float32BufferAttribute(position!, 3));
  shape.setAttribute("normal", new Float32BufferAttribute(normal!, 3));
  shape.setAttribute("uv", new Float32BufferAttribute(uv!, 2));
  shape.setIndex(index!);
  return shape;
}

export interface Laid {
  /** The window's width, and the height of the table's top. */
  wide: number;
  top: number;
  /** Where the table's front edge is and how far back the cloth goes, and how low its fringe hangs. */
  edge: number;
  back: number;
  low: number;
  /** Where the hem is seen, from the window's upper edge. */
  seenAt: number;
}

/** A real cloth over the table, whose folds and fringe move in the air. */
export class Cloth {
  readonly mesh: Mesh<BufferGeometry, ShaderMaterial>;
  private readonly weave: Weave;
  private readonly winds = Array.from({ length: WINDS }, () => 0);
  private laid: Laid | undefined;

  constructor(private readonly name: string) {
    this.weave = WEAVES[name] ?? WEAVES["altar"]!;
    const { tall, hem, mirrors, gold = [9, 10] } = this.weave;
    const uniforms = {
      uCloth: { value: null },
      uTall: { value: tall },
      uWide: { value: 1 },
      uHem: { value: hem },
      uMirrors: { value: mirrors ? 1 : 0 },
      uGold: { value: new Vector2(...gold) },
      uSpan: { value: 1 },
      uTop: { value: 0 },
      uEdge: { value: 0 },
      uBack: { value: 0 },
      uHangs: { value: 0.1 },
      uFringe: { value: 0.02 },
      uRound: { value: 0.007 },
      uWind: { value: this.winds },
    };
    const material = stuff({
      uniforms,
      bothSides: true,
      alsoMoves: alsoMoves.replaceAll("WINDS", String(WINDS)),
      moves,
      also: ["uniform sampler2D uCloth;\nuniform float uTall;\nuniform float uWide;\nuniform float uHem;\nuniform float uMirrors;\nuniform vec2 uGold;\nuniform float uFringe;"],
      surface,
    });
    this.mesh = new Mesh(sheet(), material);
    this.mesh.frustumCulled = false;
  }

  async ready(): Promise<void> {
    const cloth = await orPlain(photographAt(clothFile(this.name)), new Color("#5a1720"));
    cloth.wrapS = this.weave.mirrors ? MirroredRepeatWrapping : RepeatWrapping;
    const { width, height } = cloth.image as { width: number; height: number };
    this.mesh.material.uniforms["uCloth"]!.value = cloth;
    this.mesh.material.uniforms["uWide"]!.value = (this.weave.tall * width) / height;
  }

  lay(laid: Laid): void {
    this.laid = laid;
    const { uSpan, uTop, uEdge, uBack, uHangs, uFringe } = this.mesh.material.uniforms as Record<string, { value: number }>;
    uSpan!.value = laid.wide + 0.7;
    uTop!.value = laid.top;
    uEdge!.value = laid.edge;
    uBack!.value = laid.back;
    uHangs!.value = laid.top - laid.low - uFringe!.value;
  }

  step(passed: number): void {
    const { laid } = this;
    if (!passed || !laid) return;
    const air = room.from(0, 0);
    const follow = 1 - Math.exp(-passed / FOLLOWS_S);
    this.winds.forEach((wind, i) => {
      const [across, down] = air.at((i / (WINDS - 1)) * (laid.wide + 0.7) - 0.35, laid.seenAt);
      this.winds[i] = wind + (MOVES * Math.max(-0.3, Math.min(0.3, across - down)) - wind) * follow;
    });
  }
}
