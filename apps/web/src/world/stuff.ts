import { Color, type Side, DoubleSide, FrontSide, ShaderMaterial, type IUniform } from "three";
import { air, FIRES } from "./air.ts";
import shared from "./glsl/air.glsl?raw";
import body from "./glsl/stuff.frag.glsl?raw";
import placing from "./glsl/stuff.vert.glsl?raw";

interface Making {
  /**
   * GLSL that says what the surface is like where it is drawn. It may set `albedo`, `n`, `gloss` (0 to 1), `open` and
   * `sunny` (how much of the sky and of the sun it sees), `solid` and `glows`.
   */
  surface: string;
  /** GLSL that moves a point `p` of the shape before it is placed, and one that moves `at` after. */
  moves?: string;
  sways?: string;
  /** GLSL for functions and uniforms of its own, for both stages. */
  also?: string;
  alsoSurface?: string;
  alsoMoves?: string;
  uniforms?: Record<string, IUniform>;
  /** The shape brings its own directions along and across it, as `aAlong` and `aAcross`. */
  framed?: boolean;
  vertexColors?: boolean;
  bothSides?: boolean;
  side?: Side;
  clear?: boolean;
}

/** A material that is lit by the place's own sky and fires, and seen through its air. */
export function stuff({ surface, moves = "", sways = "", also = "", alsoSurface = "", alsoMoves = "", uniforms = {}, framed, vertexColors, bothSides, side, clear }: Making): ShaderMaterial {
  return new ShaderMaterial({
    defines: { FIRES, ...(framed && { FRAMED: 1 }) },
    uniforms: { ...air, ...uniforms },
    vertexShader: placing.replace("//PLACES", `${also}\n${alsoMoves}`).replace("//MOVES", moves).replace("//SWAYS", sways),
    fragmentShader: `${shared}\n${body.replace("//PLACES", `${also}\n${alsoSurface}`).replace("//SURFACE", surface)}`,
    vertexColors: vertexColors ?? false,
    side: side ?? (bothSides ? DoubleSide : FrontSide),
    transparent: clear ?? false,
    depthWrite: !clear,
  });
}

/** A color as it is written for a screen. */
export const paint = (hex: string): Color => new Color(hex);
