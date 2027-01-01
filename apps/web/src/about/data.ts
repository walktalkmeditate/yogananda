import type { Spoken } from "../line/spoken.ts";

/** What pages are about, in the words of schema.org, which search engines read. */
type Thing = Record<string, unknown>;

const SITE = "https://yogananda.app";
const at = (path: string) => new URL(path, SITE).href;

const WHO: Record<string, Thing> = {
  jesus: { name: "Jesus Christ", sameAs: "https://en.wikipedia.org/wiki/Jesus" },
  babaji: { name: "Mahavatar Babaji", sameAs: "https://en.wikipedia.org/wiki/Mahavatar_Babaji" },
  "lahiri-mahasaya": { name: "Lahiri Mahasaya", birthDate: "1828-09-30", deathDate: "1895-09-26", sameAs: "https://en.wikipedia.org/wiki/Lahiri_Mahasaya" },
  "sri-yukteswar": { name: "Sri Yukteswar", birthDate: "1855-05-10", deathDate: "1936-03-09", sameAs: "https://en.wikipedia.org/wiki/Swami_Sri_Yukteswar_Giri" },
  yogananda: { name: "Paramhansa Yogananda", alternateName: "Paramahansa Yogananda", birthDate: "1893-01-05", deathDate: "1952-03-07", sameAs: "https://en.wikipedia.org/wiki/Paramahansa_Yogananda" },
};
export const person = (id: string): Thing | undefined => WHO[id] && { "@type": "Person", ...WHO[id] };

const BOOK = {
  "@type": "Book",
  "@id": at("/book/#book"),
  name: "Autobiography of a Yogi",
  url: at("/book/"),
  author: person("yogananda"),
  datePublished: "1946",
  bookEdition: "First edition",
  inLanguage: "en",
  isAccessibleForFree: true,
  sameAs: "https://en.wikipedia.org/wiki/Autobiography_of_a_Yogi",
};

export const siteData = (description: string): Thing[] => [{ "@type": "WebSite", name: "yogananda.app", alternateName: "The altar of five masters", url: at("/"), description, inLanguage: "en" }];

export function placeData(id: string, title: string): Thing[] {
  const about = person(id);
  return about ? [{ "@type": "WebPage", name: title, url: at(`/${id}/`), about }] : [];
}

export const bookData = (chapters: { number: number; title: string }[]): Thing[] => [
  { ...BOOK, hasPart: chapters.map(({ number, title }) => ({ "@type": "Chapter", position: number, name: title, url: at(`/book/${number}/`) })) },
];

/** `seconds` is how long its recording is, if it has one. */
export function chapterData({ number, title }: { number: number; title: string }, seconds: number | undefined): Thing[] {
  const url = at(`/book/${number}/`);
  return [
    {
      "@type": "Chapter",
      position: number,
      name: title,
      url,
      image: at(`/card/chapter-${number}.jpg`),
      inLanguage: "en",
      isAccessibleForFree: true,
      isPartOf: BOOK,
      ...(seconds && { audio: { "@type": "AudioObject", name: title, contentUrl: at(`/voice/chapter-${number}.mp3`), encodingFormat: "audio/mpeg", duration: `PT${Math.floor(seconds / 60)}M${Math.round(seconds % 60)}S` } }),
    },
    {
      "@type": "BreadcrumbList",
      itemListElement: [["The altar", "/"], [BOOK.name, "/book/"], [title, `/book/${number}/`]].map(([name, path], i) => ({ "@type": "ListItem", position: i + 1, name, item: at(path!) })),
    },
  ];
}

export const dayData = (line: Spoken): Thing[] => [
  { "@type": "Quotation", text: line.text, url: at(`/day/${line.day}/`), image: at(`/card/${line.day}.jpg`), inLanguage: "en", creator: person(line.master), citation: line.from },
];
