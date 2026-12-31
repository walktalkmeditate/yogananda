import { type Color, DataTexture, LinearFilter, LinearMipmapLinearFilter, SRGBColorSpace, Texture } from "three";

const loaded = new Map<string, Promise<Texture>>();

/** A photograph as something can be painted with it. Row 0 is its upper edge. */
export function photographAt(url: string): Promise<Texture> {
  const known = loaded.get(url);
  if (known) return known;
  const loading = fetched(url);
  loaded.set(url, loading);
  /* What didn't load is asked for again the next time. */
  loading.catch(() => loaded.delete(url));
  return loading;
}

/** Paints with one plain color where a photograph didn't come. An altar still stands without its silk. */
export async function orPlain(photograph: Promise<Texture>, plain: Color): Promise<Texture> {
  try {
    return await photograph;
  } catch (error) {
    console.error(error);
    const hex = plain.getHex();
    const texture = new DataTexture(new Uint8Array([hex >> 16, (hex >> 8) & 255, hex & 255, 255]), 1, 1);
    texture.colorSpace = SRGBColorSpace;
    texture.needsUpdate = true;
    return texture;
  }
}

/** Not with Three's own loader, which reads a picture as a blob: Chrome fails at that whenever the picture's preload is still arriving, as it is on a slow line. */
async function pictureAt(url: string): Promise<ImageBitmap> {
  const answer = await fetch(url);
  if (!answer.ok) throw new Error(`${answer.status} for ${url}`);
  return createImageBitmap(new Blob([await answer.arrayBuffer()]), { premultiplyAlpha: "none", colorSpaceConversion: "none" });
}

/** The same, for whoever gives it back when they are done with it. */
export async function fetched(url: string): Promise<Texture> {
  const texture = new Texture(await pictureAt(url));
  texture.colorSpace = SRGBColorSpace;
  texture.flipY = false;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.magFilter = LinearFilter;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}
