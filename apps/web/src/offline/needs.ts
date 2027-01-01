/** The site is in English. The type's other alphabets are fetched only by a page that uses them. */
const OTHER_ALPHABET = /^(?:eczar|vollkorn)-(?!latin)/;

/** What a page brings only when someone comes to it. */
const BROUGHT_LATER = / data-src="[^"]*"/g;

/** The files these pages need, by name: the ones they mention, and the ones those mention. */
export function whatTheyNeed(pages: string[], files: ReadonlyMap<string, string>): string[] {
  const names = [...files.keys()].filter((name) => !OTHER_ALPHABET.test(name));
  const needed = new Set<string>();
  const read = pages.map((page) => page.replace(BROUGHT_LATER, ""));
  for (const text of read) {
    for (const name of names) {
      if (needed.has(name) || !text.includes(name)) continue;
      needed.add(name);
      read.push(files.get(name)!);
    }
  }
  return [...needed].sort();
}
