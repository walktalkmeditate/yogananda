import { Color, Mesh, PlaneGeometry, ShaderMaterial, type Texture, Vector2, Vector3, Vector4 } from "three";
import { air, FIRES } from "./air.ts";
import shared from "./glsl/air.glsl?raw";
import look from "./glsl/water.frag.glsl?raw";

export const TOUCHES = 6;

export interface Sea {
  /** How high the water lies. */
  at: number;
  /** How far the longest waves are apart, how steep they all are, and which way they run, in radians from straight toward the eye. */
  waves: { apart: number; steep: number; toward: number };
  deep: string;
  shallow: string;
  /** GLSL of its own, for a shore or for surf. It may change `n`, `body`, `white` and `mirrored`. */
  own?: string;
  also?: string;
  uniforms?: Record<string, { value: unknown }>;
}

/** Water out to the horizon. It holds a picture of everything that stands over it, and rings where it is touched. */
export class Water {
  readonly mesh: Mesh;
  readonly at: number;
  private readonly touches = Array.from({ length: TOUCHES }, () => new Vector4());
  private next = 0;
  readonly uniforms;

  constructor({ at, waves, deep, shallow, own = "", also = "", uniforms = {} }: Sea) {
    this.at = at;
    this.uniforms = {
      ...air,
      uMirrored: { value: null as Texture | null },
      uSize: { value: new Vector2(1, 1) },
      uWaves: { value: new Vector3((2 * Math.PI) / waves.apart, waves.steep, waves.toward) },
      uTouches: { value: this.touches },
      uDeep: { value: new Color(deep) },
      uShallow: { value: new Color(shallow) },
      ...uniforms,
    };
    const material = new ShaderMaterial({
      defines: { FIRES, TOUCHES },
      uniforms: this.uniforms,
      vertexShader: `varying vec3 vAt;
void main() {
  vec4 at = modelMatrix * vec4(position, 1.0);
  vAt = at.xyz;
  gl_Position = projectionMatrix * viewMatrix * at;
}`,
      fragmentShader: `${shared}\n${look.replace("//ALSO", also).replace("//OWN", own)}`,
    });
    this.mesh = new Mesh(new PlaneGeometry(2400, 1200, 1, 1).rotateX(-Math.PI / 2).translate(0, 0, -598), material);
    this.mesh.position.y = at;
    this.mesh.frustumCulled = false;
  }

  set steep(steep: number) {
    this.uniforms.uWaves.value.y = steep;
  }

  /** The water is touched here, more or less hard, 0 to 1. */
  touch(x: number, z: number, hard: number): void {
    this.touches[this.next]!.set(x, z, air.uTime.value, hard);
    this.next = (this.next + 1) % TOUCHES;
  }
}
