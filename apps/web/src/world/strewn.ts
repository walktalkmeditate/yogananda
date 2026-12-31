import { Color, Euler, InstancedMesh, Matrix4, Quaternion, Vector3 } from "three";
import { seeded } from "../scenes/drawing.ts";
import { BLOOMS, grown } from "./blooms.ts";
import { petals } from "./garland.ts";

/** A flower that lies somewhere, by how high its bed is and how large it is. */
export interface Lying {
  x: number;
  y: number;
  z: number;
  size: number;
}

/** Loose flowers that have been laid before a picture. */
export class Strewn {
  readonly mesh: InstancedMesh;

  constructor(
    private readonly flower: string,
    private readonly seed: number,
    most: number,
  ) {
    this.mesh = new InstancedMesh(grown(flower, seed), petals(), most);
    this.mesh.frustumCulled = false;
    const [random, tint] = [seeded(seed), new Color()];
    for (let i = 0; i < most; i += 1) this.mesh.setColorAt(i, tint.setScalar(0.8 + 0.3 * random()));
  }

  lay(spots: Lying[]): void {
    const random = seeded(this.seed + 1);
    const { lies = false } = BLOOMS[this.flower] ?? BLOOMS["marigold"]!;
    const [matrix, turned, place, size] = [new Matrix4(), new Quaternion(), new Vector3(), new Vector3()];
    this.mesh.count = Math.min(spots.length, this.mesh.instanceMatrix.count);
    spots.slice(0, this.mesh.count).forEach((spot, i) => {
      /* Each fell as it would: more or less on its back, a little toward whoever looks. */
      turned.setFromEuler(new Euler(-1.05 - 0.45 * random(), 0.5 * (random() - 0.5), random() * 6.28 * (lies ? 0.4 : 1), "XYZ"));
      matrix.compose(place.set(spot.x, spot.y + spot.size * 0.3, spot.z), turned, size.setScalar(spot.size * (0.85 + 0.3 * random())));
      this.mesh.setMatrixAt(i, matrix);
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
