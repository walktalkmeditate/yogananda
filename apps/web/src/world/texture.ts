import { ImageBitmapLoader, LinearFilter, LinearMipmapLinearFilter, SRGBColorSpace, Texture } from "three";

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

async function fetched(url: string): Promise<Texture> {
  const texture = new Texture(await new ImageBitmapLoader().loadAsync(url));
  texture.colorSpace = SRGBColorSpace;
  texture.flipY = false;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.magFilter = LinearFilter;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}
