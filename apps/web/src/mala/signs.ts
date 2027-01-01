/** Signs are drawn on a sheet of four by four, and each bead in view has a place on it. */
const ACROSS = 4;
const PLACES = ACROSS * ACROSS;
/** Further from the thumb than this, a bead has turned its sign away. */
export const FACING = PLACES / 2 - 1;
const EDGE = 256;
/** The space left around a sign, so that a softened one doesn't run into the next. */
const MARGIN = 14;

/** Draws the signs of the beads in view for the graphics card, each a little before it comes. */
export class Sheet {
  private readonly held = new Map<number, number>();
  private readonly tile = document.createElement("canvas");

  constructor(
    private readonly gl: WebGLRenderingContext,
    /** The drawing on a bead, as svg. */
    private readonly drawing: (bead: number) => string,
    private readonly arrived: () => void,
  ) {
    this.tile.width = this.tile.height = EDGE;
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, EDGE * ACROSS, EDGE * ACROSS, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.generateMipmap(gl.TEXTURE_2D);
  }

  placeOf(pull: number): number {
    return ((pull % PLACES) + PLACES) % PLACES;
  }

  /** Sees to it that this bead's sign is in its place. */
  bring(pull: number, bead: number): void {
    const place = this.placeOf(pull);
    if (this.held.get(place) === bead) return;
    this.held.set(place, bead);
    const image = new Image();
    image.onload = () => {
      if (this.held.get(place) !== bead) return;
      const ink = this.tile.getContext("2d")!;
      ink.clearRect(0, 0, EDGE, EDGE);
      ink.drawImage(image, MARGIN, MARGIN, EDGE - 2 * MARGIN, EDGE - 2 * MARGIN);
      const { gl } = this;
      gl.texSubImage2D(gl.TEXTURE_2D, 0, (place % ACROSS) * EDGE, Math.floor(place / ACROSS) * EDGE, gl.RGBA, gl.UNSIGNED_BYTE, this.tile);
      gl.generateMipmap(gl.TEXTURE_2D);
      this.arrived();
    };
    image.src = `data:image/svg+xml,${encodeURIComponent(this.drawing(bead).replace("<svg ", `<svg width="${EDGE}" height="${EDGE}" `))}`;
  }
}
