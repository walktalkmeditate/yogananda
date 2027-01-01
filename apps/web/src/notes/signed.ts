import type { Sign } from "@yogananda/content";
import { pageOf } from "../book/chapter.ts";

/** A sign as a page shows it. `page` is where its story is told. */
export interface Signed {
  id: string;
  name: string;
  story: string;
  drawing: string;
  page?: string;
}

export const signed = (signs: Sign[]): Signed[] =>
  signs.map(({ id, name, story, drawing, at, day }) => {
    const page = at ? pageOf(at) : `/day/${day}/`;
    return { id, name, story, drawing, ...(page && { page }) };
  });
