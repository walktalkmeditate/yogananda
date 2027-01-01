/** A chapter as it lies open. The voice turns to the next one without leaving the page, because a phone lets no new page speak. */
export interface Leaf {
  main: HTMLElement;
  text: HTMLElement;
  sentences: HTMLElement[];
  /** When the voice begins each sentence, in seconds. */
  starts: number[];
  number: number;
  id: string;
  title: string;
  /** What it is a part of, as "Autobiography of a Yogi, chapter 34". */
  from: string;
  recording: Recording | undefined;
  /** The number of the chapter after it, if that can be heard too. */
  next: number | undefined;
}

export interface Recording {
  address: string;
  seconds: number;
  /** Changes when the recording does. */
  made: string;
}

export function leafOf(main: HTMLElement): Leaf {
  const text = main.querySelector<HTMLElement>("[data-text]")!;
  const sentences = [...text.querySelectorAll<HTMLElement>(".s")];
  const { chapter, id, title, from, voice, seconds, made, next } = main.dataset as Record<string, string>;
  return {
    main,
    text,
    sentences,
    starts: sentences.map((sentence) => Number(sentence.dataset["starts"])),
    number: Number(chapter),
    id: id!,
    title: title!,
    from: from!,
    recording: voice ? { address: voice, seconds: Number(seconds), made: made! } : undefined,
    next: next ? Number(next) : undefined,
  };
}

export const pageOf = (chapter: number): string => `/book/${chapter}/`;

/** Fetches another chapter's page, from this device if there is no signal. */
export async function fetchPage(chapter: number): Promise<Document> {
  const path = pageOf(chapter);
  const answer = await fetch(path).then((found) => (found.ok ? found : Promise.reject(new Error(`${path}: ${found.status}`)))).catch(async (why) => {
    const kept = "caches" in window ? await caches.match(path) : undefined;
    if (!kept) throw why;
    return kept;
  });
  return new DOMParser().parseFromString(await answer.text(), "text/html");
}

/** Puts another chapter's page in the place of this one. */
export function turnTo(leaf: Leaf, page: Document): Leaf {
  const main = page.querySelector<HTMLElement>("main")!;
  main.dataset["turned"] = "";
  leaf.main.replaceWith(main);
  document.title = page.title;
  /* Umami puts its own in place of the page's, and would be told that somebody heard a chapter to its end. This goes around it. */
  History.prototype.replaceState.call(history, null, "", pageOf(Number(main.dataset["chapter"])));
  scrollTo(0, 0);
  return leafOf(main);
}
