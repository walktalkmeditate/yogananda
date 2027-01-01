import type { SkyYear } from "@yogananda/core";
import { CanvasTexture, Mesh, PlaneGeometry, ShaderMaterial } from "three";
import { drawYear, SHEET } from "../sky/drawn.ts";
import { air, FIRES } from "./air.ts";
import shared from "./glsl/air.glsl?raw";

/** In pixels: how large the sheet is that the year is drawn on. */
const SIZE = 1400;
/** In radians a second: how fast it goes round the star over the altar. */
const TURNS = 0.0035;

/** Somebody's own stars, which go round the star over the altar at night. Trees and hills stand before them. One unit is the edge of their year. */
export class OwnSky {
  readonly mesh: Mesh<PlaneGeometry, ShaderMaterial>;
  private readonly sheet: CanvasTexture;

  constructor(year: SkyYear) {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = SIZE;
    const pen = canvas.getContext("2d")!;
    const sharp = 2;
    pen.setTransform(sharp, 0, 0, sharp, SIZE / 2, SIZE / 2);
    /* The ones that were written about would outshine the lamps. */
    drawYear(pen, { ...year, sats: year.sats.map(({ words: _, ...sat }) => sat) }, SIZE / 2 / SHEET / sharp);
    this.sheet = new CanvasTexture(canvas);
    const material = new ShaderMaterial({
      defines: { FIRES },
      uniforms: { ...air, uSheet: { value: this.sheet } },
      vertexShader: `varying vec2 vP;
void main() { vP = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `${shared}
varying vec2 vP;
uniform sampler2D uSheet;
void main() {
  if (uMirror > 0.5) discard;
  vec4 drawn = texture2D(uSheet, vP);
  gl_FragColor = vec4(pow(drawn.rgb, vec3(2.2)) * drawn.a * uStars * 0.95, 0.0);
}`,
      transparent: true,
      depthWrite: false,
      premultipliedAlpha: true,
    });
    this.mesh = new Mesh(new PlaneGeometry(2 * SHEET, 2 * SHEET), material);
    this.mesh.renderOrder = -4;
  }

  step(): void {
    this.mesh.visible = air.uStars.value > 0.02;
    this.mesh.rotation.z = air.uTime.value * TURNS;
  }

  discard(): void {
    this.sheet.dispose();
    this.mesh.material.dispose();
    this.mesh.geometry.dispose();
  }
}
