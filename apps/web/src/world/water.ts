import { BufferGeometry, Color, Float32BufferAttribute, Mesh, ShaderMaterial, type Texture, Vector2, Vector3, Vector4 } from "three";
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
  /** How far apart the swells of a storm are, if this water can have one. */
  swells?: number;
  /** GLSL of its own, for a shore or for surf. It may change `n`, `body`, `white` and `mirrored`. */
  own?: string;
  also?: string;
  uniforms?: Record<string, { value: unknown }>;
}

/** The surface as a sheet that is fine near the eye and coarse far off, and as wide as can be seen. */
function sheet(): BufferGeometry {
  const [rows, columns] = [150, 120];
  const position = new Float32Array((rows + 1) * (columns + 1) * 3);
  const index: number[] = [];
  for (let j = 0; j <= rows; j += 1) {
    const away = 1.2 * 1100 ** (j / rows) - 1.7;
    const half = 3 + (away + 1.7) * 1.5;
    for (let i = 0; i <= columns; i += 1) {
      const at = j * (columns + 1) + i;
      position.set([((i / columns) * 2 - 1) * half, 0, -away], at * 3);
      if (i && j) index.push(at - columns - 2, at - columns - 1, at, at - columns - 2, at, at - 1);
    }
  }
  const shape = new BufferGeometry();
  shape.setAttribute("position", new Float32BufferAttribute(position, 3));
  shape.setIndex(index);
  return shape;
}

/** The three swells of a storm: which way each runs, how long it is against the longest, and how much of the height it has. */
const SWELLS = [
  { way: [0.32, 0.95], long: 1, share: 0.5 },
  { way: [-0.42, 0.91], long: 0.61, share: 0.31 },
  { way: [0.75, 0.66], long: 0.37, share: 0.19 },
] as const;
const SWELL_GLSL = `uniform float uSwell;
uniform float uSwellLong;
float swellAt(vec2 p, out vec2 slope) {
  float h = 0.0;
  slope = vec2(0.0);
  ${SWELLS.map(
    ({ way: [x, z], long, share }) => `{
    vec2 way = vec2(${x.toFixed(3)}, ${z.toFixed(3)});
    float k = ${(2 * Math.PI).toFixed(5)} / (uSwellLong * ${long.toFixed(3)});
    float phase = dot(p, way) * k - uTime * sqrt(k) * 1.15;
    float up = exp(sin(phase) - 1.0);
    h += (up * 2.0 - 0.9) * ${share.toFixed(3)};
    slope += way * k * cos(phase) * up * 2.0 * ${share.toFixed(3)};
  }`,
  ).join("\n")}
  /* None break over the altar, or so far off that they would flicker. */
  float near = smoothstep(260.0, 60.0, length(p)) * smoothstep(-1.2, -4.6, p.y);
  slope *= uSwell * near;
  return h * uSwell * near;
}`;

/** Water out to the horizon. It holds a picture of everything that stands over it, and rings where it is touched. */
export class Water {
  readonly mesh: Mesh;
  readonly at: number;
  private readonly touches = Array.from({ length: TOUCHES }, () => new Vector4());
  private next = 0;
  readonly uniforms;

  constructor({ at, waves, deep, shallow, swells = 6, own = "", also = "", uniforms = {} }: Sea) {
    this.at = at;
    this.uniforms = {
      ...air,
      uMirrored: { value: null as Texture | null },
      uSize: { value: new Vector2(1, 1) },
      uWaves: { value: new Vector3((2 * Math.PI) / waves.apart, waves.steep, waves.toward) },
      uTouches: { value: this.touches },
      uSwell: { value: 0 },
      uSwellLong: { value: swells },
      uDeep: { value: new Color(deep) },
      uShallow: { value: new Color(shallow) },
      ...uniforms,
    };
    const material = new ShaderMaterial({
      defines: { FIRES, TOUCHES },
      uniforms: this.uniforms,
      vertexShader: `varying vec3 vAt;
uniform float uTime;
${SWELL_GLSL}
void main() {
  vec4 at = modelMatrix * vec4(position, 1.0);
  vec2 slope;
  at.y += swellAt(at.xz, slope);
  vAt = at.xyz;
  gl_Position = projectionMatrix * viewMatrix * at;
}`,
      fragmentShader: `${shared}\n${look.replace("//ALSO", `${SWELL_GLSL}\n${also}`).replace("//OWN", own)}`,
    });
    this.mesh = new Mesh(sheet(), material);
    this.mesh.position.y = at;
    this.mesh.frustumCulled = false;
  }

  set steep(steep: number) {
    this.uniforms.uWaves.value.y = steep;
  }

  /** How high the swells of a storm stand. */
  set swell(high: number) {
    this.uniforms.uSwell.value = high;
  }

  /** How high the surface stands at a place, and how it leans there, for whatever floats on it. */
  floating(x: number, z: number): { y: number; across: number; away: number } {
    const [high, long, time] = [this.uniforms.uSwell.value, this.uniforms.uSwellLong.value, air.uTime.value];
    let [y, across, away] = [0, 0, 0];
    for (const { way, long: own, share } of SWELLS) {
      const k = (2 * Math.PI) / (long * own);
      const phase = (x * way[0] + z * way[1]) * k - time * Math.sqrt(k) * 1.15;
      const up = Math.exp(Math.sin(phase) - 1);
      y += (up * 2 - 0.9) * share;
      across += way[0] * k * Math.cos(phase) * up * 2 * share;
      away += way[1] * k * Math.cos(phase) * up * 2 * share;
    }
    return { y: this.at + y * high, across: across * high, away: away * high };
  }

  /** The water is touched here, more or less hard, 0 to 1. */
  touch(x: number, z: number, hard: number): void {
    this.touches[this.next]!.set(x, z, air.uTime.value, hard);
    this.next = (this.next + 1) % TOUCHES;
  }
}
