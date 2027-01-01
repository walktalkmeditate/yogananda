import { finish } from "./kept.ts";

/** For how long the last words are in view before the chapter counts as read, and wasn't only scrolled through. */
const READS_MS = 1500;

/** Finishes a chapter for someone who reads it by eye. The voice says by itself when it is over. */
export function noticeTheEnd(chapter: number, sentences: HTMLElement[]): void {
  let reading: ReturnType<typeof setTimeout> | undefined;
  const end = new IntersectionObserver(([entry]) => {
    clearTimeout(reading);
    if (!entry!.isIntersecting) return;
    reading = setTimeout(() => {
      end.disconnect();
      finish(chapter);
    }, READS_MS);
  });
  end.observe(sentences.at(-1)!);
}
