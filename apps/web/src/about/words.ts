/** What a page is called in a tab and in search results, and what is said about it there. */
export interface About {
  title: string;
  description: string;
}

const BOOK = "Autobiography of a Yogi";
const LONGEST = 160;

/** Cut after a whole word, if it has to be. */
export function clipped(words: string, most: number): string {
  if (words.length <= most) return words;
  return `${words.slice(0, words.lastIndexOf(" ", most - 1)).replace(/[\s,;:.—]+$/, "")}…`;
}

/** The altars, and the pages around them. */
export const ABOUT: Record<string, About> = {
  altar: {
    title: `An altar of five masters, with ${BOOK}`,
    description: "Light the lamps, read today’s line, and sit. An altar of Jesus, Babaji, Lahiri Mahasaya, Sri Yukteswar and Yogananda, with his whole Autobiography to read.",
  },
  jesus: {
    title: "Jesus Christ: his altar by the Sea of Galilee",
    description: "Rest your hand on the stormy lake, and it goes still. An altar of Jesus by the Sea of Galilee, with his sayings through the year and a lamp to set on the water.",
  },
  babaji: {
    title: "Babaji: his altar in the snows of the Himalaya",
    description: "Mahavatar Babaji, who gave Kriya Yoga to the world again through Lahiri Mahasaya. Touch the dark mountains and call, and a light answers there.",
  },
  "lahiri-mahasaya": {
    title: "Lahiri Mahasaya: his altar by the Ganges at Benares",
    description: "Lahiri Mahasaya (1828–1895), a householder of Benares, to whom Babaji gave Kriya Yoga. Read his words, and set a lamp on the Ganges.",
  },
  "sri-yukteswar": {
    title: "Sri Yukteswar: his altar by the river at Serampore",
    description: "Sri Yukteswar (1855–1936), the guru who trained Yogananda in his hermitage at Serampore. Light his lamp, read his words, and clap for the cobra in the sand.",
  },
  yogananda: {
    title: "Paramhansa Yogananda: his altar by the Pacific",
    description: `Paramhansa Yogananda (1893–1952) wrote ${BOOK} and brought Kriya Yoga to America. Light his lamp, read his words, and set a light on the sea.`,
  },
  within: {
    title: "The altar within: one minute of stillness",
    description: "The last altar holds no picture, only dark glass. Be still before it, and a light forms. “. . . the kingdom of God is within you.” Luke 17:21",
  },
  year: {
    title: "A quote for every day of the year, from five masters",
    description: "366 short quotes with their sources, one for each day, from Jesus, Babaji, Lahiri Mahasaya, Sri Yukteswar and Paramhansa Yogananda. Open your birthday.",
  },
  map: {
    title: `A map of ${BOOK}: every place, at night`,
    description: "India at night, from the snows to the sea, with a lamp in each place of Yogananda’s life. Finish a chapter of his Autobiography, and its lamp is lit.",
  },
  about: {
    title: "About this altar: its sources and its open source code",
    description: "Where the lines, the faces, the lands and the cloths of the altar come from, how little it knows about you, its open source code, and who walks beside it.",
  },
  sky: {
    title: "Your sky: every time you sat, as the stars turned",
    description: "Light the incense on the altar and sit, and the sky turns. Each sitting leaves an arc of starlight here, and a year of them is a galaxy. Only you can see it.",
  },
  mala: {
    title: "A mala of 108 beads, to tell on your phone",
    description: "Tell 108 beads with your thumb, in the dark, with no sound and nothing counted. Each bead is carved with a sign of its own, and has a story.",
  },
};

/** The whole book, and how many of its chapters are read aloud. */
export const aboutBook = (chapters: number, heard: number): About => ({
  title: `${BOOK}: the first edition of 1946, free`,
  description: `All ${chapters} chapters of ${BOOK} by Paramhansa Yogananda, as first printed in 1946. Free, with no account, and ${heard === chapters ? "all of it" : `chapters 1 to ${heard}`} read aloud.`,
});

export const aboutChapter = ({ number, title, begins }: { number: number; title: string; begins: string }, isHeard: boolean): About => {
  const before = `Chapter ${number}, free to read${isHeard ? " and hear" : ""}: “`;
  /* A chapter that begins with someone speaking has quotation marks of its own. */
  const words = clipped(begins.replaceAll("“", "‘").replaceAll("”", "’"), LONGEST - before.length - 1);
  return { title: `${title}: ${BOOK}, chapter ${number}`, description: `${before}${words}”` };
};

export const aboutDay = (day: string, who: string, line: string, source: string): About => ({
  title: `${day}: a quote from ${who}`,
  description: clipped(`${line.replace(/\s+/g, " ")} ${source}`, LONGEST),
});
