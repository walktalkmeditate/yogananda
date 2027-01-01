import { loadContent } from "@yogananda/content";
import type { ImageMetadata } from "astro";
import { getImage } from "astro:assets";
import { pictureNamed } from "../altar/picture.ts";
import { printOf } from "../book/prints.ts";

/** From here on a picture is of a group or a place, and an oval would cut off its sides. */
const BROAD = 1.15;
/** Pictures of someone's handwriting. */
const WRITTEN = ["lmwriting", "gandhi2"];

export interface FacePicture {
  src: string;
  width: number;
  height: number;
}
export interface FaceShown {
  id: string;
  name: string | undefined;
  picture: FacePicture;
  /** How its edges are lost in the dark. A portrait has no kind. */
  kind: "written" | "broad" | "place" | undefined;
}

/** A master, or one of the book's own pictures, as they come out of the dark. */
export async function faceNamed(id: string, wide: number): Promise<FaceShown> {
  const { masters, pictures } = loadContent();
  const master = masters.find((one) => one.id === id);
  if (master) return { id, name: master.name, picture: await pictureNamed(master.picture.file, wide), kind: undefined };
  const { file, short, name } = pictures.find((one) => one.file === `${id}.jpg`)!;
  const picture = await printOf(file, wide);
  return { id, name: short ?? name, picture, kind: WRITTEN.includes(id) ? "written" : picture.width > BROAD * picture.height ? "broad" : undefined };
}

const lands = import.meta.glob<{ default: ImageMetadata }>(["../lands/room-*.webp", "!../lands/room-*-parts.webp"], { eager: true });

/** A place of the listening room, whose sky was cut away. */
export async function placeNamed(id: string, name: string, wide: number): Promise<FaceShown> {
  const { default: original } = lands[`../lands/room-${id}.webp`]!;
  const height = Math.round((wide * original.height) / original.width);
  const { src } = await getImage({ src: original, format: "webp", width: wide, height, quality: 72 });
  return { id, name, picture: { src, width: wide, height }, kind: "place" };
}
