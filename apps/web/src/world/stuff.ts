import { Color, type Side, DoubleSide, FrontSide, InstancedMesh, type IUniform, type Mesh, type Object3D, ShaderMaterial } from "three";
import { air, FIRES } from "./air.ts";
import shared from "./glsl/air.glsl?raw";
import body from "./glsl/stuff.frag.glsl?raw";
import placing from "./glsl/stuff.vert.glsl?raw";

export interface Making {
  /**
   * GLSL that says what the surface is like where it is drawn. It may set `albedo`, `n`, `gloss` (0 to 1), `open` and
   * `sunny` (how much of the sky and of the sun it sees), `solid` and `glows`.
   */
  surface: string;
  /** GLSL that moves a point `p` of the shape before it is placed, and one that moves `at` after. */
  moves?: string;
  sways?: string;
  /** GLSL for uniforms and functions of the surface's own, each in its own piece, so that surfaces that need the same one can share it. */
  also?: string[];
  /** GLSL for uniforms and functions that `moves` needs. */
  alsoMoves?: string;
  uniforms?: Record<string, IUniform>;
  /** The shape brings its own directions along and across it, as `aAlong` and `aAcross`. */
  framed?: boolean;
  vertexColors?: boolean;
  bothSides?: boolean;
  side?: Side;
  clear?: boolean;
}

const PAINTS = new WeakMap<ShaderMaterial, Required<Pick<Making, "surface" | "also">>>();
const painted = (also: string[], surface: string): string => `${shared}\n${body.replace("//PLACES", also.join("\n")).replace("//SURFACE", surface)}`;

/** For what is as thin as a thread, with the radius it has. It is drawn almost two points wide at least, or it would break into dashes where few points are drawn. */
export const slender = (radius: number): Pick<Making, "alsoMoves" | "sways"> => ({
  alsoMoves: "uniform float uHalfHigh;",
  sways: `
  float least = 0.95 * -(viewMatrix * at).z / (uHalfHigh * projectionMatrix[1][1]);
  at.xyz += vNormal * max(0.0, least - ${radius.toFixed(4)} * length(place[0].xyz));`,
});

/** A material that is lit by the place's own sky and fires, and seen through its air. */
export function stuff({ surface, moves = "", sways = "", also = [], alsoMoves = "", uniforms = {}, framed, vertexColors, bothSides, side, clear }: Making): ShaderMaterial {
  const material = new ShaderMaterial({
    defines: { FIRES, ...(framed && { FRAMED: 1 }) },
    uniforms: { ...air, ...uniforms },
    vertexShader: placing.replace("//PLACES", alsoMoves).replace("//MOVES", moves).replace("//SWAYS", sways),
    fragmentShader: painted(also, surface),
    vertexColors: vertexColors ?? false,
    side: side ?? (bothSides ? DoubleSide : FrontSide),
    transparent: clear ?? false,
    depthWrite: !clear,
  });
  PAINTS.set(material, { surface, also });
  return material;
}

/**
 * Draws all the surfaces of a scene that are placed alike with one shader, which is told by a number what to paint.
 * The first time on any device, the graphics card takes about 30 ms to finish a shader, and an altar has some twenty surfaces.
 */
export function shareShaders(scene: Object3D): void {
  const alike = new Map<string, Set<ShaderMaterial>>();
  const alone = new Set<unknown>();
  scene.traverse((one) => {
    const { material } = one as Mesh;
    if (!(material instanceof ShaderMaterial) || !PAINTS.has(material)) return;
    /* What brings a photograph of its own can't lend its shader to others, who have none. */
    if (one instanceof InstancedMesh || PAINTS.get(material)!.also.some((piece) => piece.includes("sampler2D"))) alone.add(material);
    const key = `${JSON.stringify(material.defines)} ${material.vertexColors} ${material.vertexShader}`;
    alike.set(key, (alike.get(key) ?? new Set()).add(material));
  });
  for (const all of alike.values()) {
    const materials = [...all].filter((one) => !alone.has(one));
    const paints = materials.map((one) => PAINTS.get(one)!);
    const surfaces = [...new Set(paints.map(({ surface }) => surface))];
    if (surfaces.length < 2) continue;
    const fragment = painted(["uniform int uPaint;", ...new Set(paints.flatMap(({ also }) => also))], surfaces.map((surface, i) => `if (uPaint == ${i}) {${surface}\n  }`).join(" else "));
    const side = materials.some((one) => one.side === DoubleSide) ? DoubleSide : FrontSide;
    materials.forEach((material, i) => {
      material.uniforms["uPaint"] = { value: surfaces.indexOf(paints[i]!.surface) };
      Object.assign(material, { fragmentShader: fragment, side });
    });
  }
}

/** A color as it is written for a screen. */
export const paint = (hex: string): Color => new Color(hex);
