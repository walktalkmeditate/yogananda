import { allDays, DARK, LANDS, type Line, NOBODY, placeIn, type Scene, type Stop, type Way } from "@yogananda/core";

/** Why we may use something. */
/** `cleared` is for what was looked into and may be used, where the grounds are kept outside this repo. */
export type Basis = "public-domain" | "permission" | "cleared" | "under-review";

export interface Master {
  id: string;
  name: string;
  place: string;
  /** Who lit this lamp. The first two altars are already burning. */
  guru?: string;
  /** Where a visitor's lamp is set, as in "on the river". */
  offering: string;
  /** What their garland is made of. */
  flower: string;
  picture: { file: string; from: string; basis: Basis; alt: string };
}

export interface Source {
  title: string;
  author: string;
  edition: string;
  year: number;
  basis: Basis;
  why: string;
  /** Whether the site gives all of it to read, and not only lines from it. */
  whole?: boolean;
}

/** Someone the book tells of. Their lamp can be lit when their chapter is read. */
export interface Saint {
  chapter: number;
  name: string;
}

/** One of the 1946 edition's own pictures, and the paragraph it stands before or after. */
export interface Picture {
  file: string;
  before?: string | undefined;
  after?: string | undefined;
  /** What it is called where it is seen without its caption. */
  short?: string;
  /** Who or what it is, where its caption begins with that. */
  name?: string;
  words?: string;
  /** What is seen, for whoever can't see it. */
  alt: string;
}

/** Who or what comes out of the dark beside a chapter on the book's first page. */
export interface Face {
  chapter: number;
  /** A master, one of the 1946 pictures, or a place. */
  seen: string;
  /** What a place is called. */
  says?: string;
  /** The signs of the things its lamp holds out. */
  holds: string[];
}

/** A small drawing a reader can take as their own. Touching it opens the sentence where its story is, or the day whose line it's from. */
export interface Sign {
  id: string;
  name: string;
  story: string;
  at?: string;
  day?: string;
  /** The drawing itself, as SVG in one color. */
  drawing: string;
}

export const SURENESS = {
  gospel: "From the Gospels",
  witness: "Told by someone who was there",
  reported: "Passed down, and not confirmed",
  legend: "A sacred story, as his disciples told it",
  record: "On the record",
} as const;

/** A true thing hidden in a scene. `at` names its spot there, or "picture". The last altar is "within". */
export interface Story {
  master: string;
  at: string;
  title: string;
  text: string;
  sure: keyof typeof SURENESS;
  source: string;
}

/** Chants that belong together. */
export interface ChantGroup {
  name: string;
  chants: string[];
}

export interface Content {
  masters: Master[];
  sources: Record<string, Source>;
  /** The text of each source, by sentence id. */
  sentences: Record<string, Record<string, string>>;
  lines: Line[];
  stories: Story[];
  saints: Saint[];
  signs: Sign[];
  pictures: Picture[];
  /** What is seen while a chapter is heard, by its number. */
  scenes: Record<number, Scene[]>;
  chants: ChantGroup[];
  /** Where the book happens, and the way it goes. */
  journey: Stop[];
  way: Way;
  faces: Face[];
}

/** The altar after the five, which holds no one's picture. */
const LAST_ALTAR = "within";

const BASES: string[] = ["public-domain", "permission", "cleared", "under-review"] satisfies Basis[];

/** One spelling for what printings vary: italics, spacing and dashes. */
const plain = (text: string): string => text.replace(/\*/g, "").replace(/\s*[—–]\s*|(?<=\S)-\s+/g, "-").replace(/\s+/g, " ").trim();

/** The end of a quote may close with a period where the source runs on. */
const withoutLastStop = (text: string): string => text.replace(/[.,;]$/, "");

/** The same sentence with its “he said” taken out. A small letter after it shows that the speaker's sentence runs on. */
const withoutHeSaid = (source: string, joint: string): string => source.replace(/,” [^“”]{1,80}, “(?=\p{Ll})/gu, joint);

function contains(source: string, quote: string): boolean {
  const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const [first = "", ...rest] = quote;
  const opening = `[${escape(first.toLowerCase())}${escape(first.toUpperCase())}]`;
  return new RegExp(`(?<![\\p{L}\\p{N}])${opening}${escape(rest.join(""))}(?![\\p{L}\\p{N}])`, "u").test(source);
}

function inOrder(ids: string[], sentences: Record<string, string>): boolean {
  const order = Object.keys(sentences);
  const start = order.indexOf(ids[0]!);
  return ids.every((id, i) => order[start + i] === id);
}

function checkSource(id: string, source: Source): string[] {
  const problems: string[] = [];
  if (!BASES.includes(source.basis)) problems.push(`Source ${id}: unknown basis "${source.basis}"`);
  if (!source.why) problems.push(`Source ${id}: say why we may use it`);
  return problems;
}

function checkPortraits({ masters }: Content): string[] {
  return masters
    .filter(({ picture }) => !BASES.includes(picture.basis))
    .map(({ name, picture }) => `The picture of ${name}: unknown basis "${picture.basis}"`);
}

function checkLine(line: Line, content: Content): string[] {
  const name = `${line.day} (${line.master})`;
  if (!allDays().includes(line.day)) return [`${name}: ${line.day} is not a date`];
  if (!content.masters.some((master) => master.id === line.master)) {
    return [`${name}: no master called ${line.master}`];
  }
  if (!content.sources[line.source]) return [`${name}: no source called ${line.source}`];
  if (!withoutLastStop(plain(line.text ?? ""))) return [`${name}: this line has no words`];
  if (!line.at?.length) return [`${name}: say where it comes from`];

  const sentences = content.sentences[line.source] ?? {};
  const missing = line.at.filter((id) => sentences[id] === undefined);
  if (missing.length) return [`${name}: no sentence ${missing.join(", ")} in ${line.source}`];

  if (line.kind === "reflection") {
    return /[“”"]/.test(line.text) ? [`${name}: a reflection can't wear quotation marks`] : [];
  }
  if (line.kind !== "quote") return [`${name}: a line is a quote or a reflection`];
  if (line.at.length > 1 && line.at.some((id) => id.endsWith(".note"))) return [`${name}: a footnote stands on its own`];
  if (!inOrder(line.at, sentences)) return [`${name}: ${line.at.join(", ")} don't follow each other in the book`];
  const source = plain(line.at.map((id) => sentences[id]).join(" "));
  const quote = withoutLastStop(plain(line.text));
  return [source, withoutHeSaid(source, " "), withoutHeSaid(source, ", ")].some((text) => contains(text, quote))
    ? []
    : [`${name}: these words are not in ${line.at.join(", ")}: ${line.text}`];
}

function checkStories({ stories, masters }: Content): string[] {
  const spot = (story: Story) => `${story.master}/${story.at}`;
  return stories.flatMap((story, i) => {
    if (story.master !== LAST_ALTAR && !masters.some((master) => master.id === story.master)) return [`Story ${spot(story)}: no master called ${story.master}`];
    const problems: string[] = [];
    if (!story.title || !story.text) problems.push(`Story ${spot(story)}: it needs a title and words`);
    if (!story.source) problems.push(`Story ${spot(story)}: name its source`);
    if (!(story.sure in SURENESS)) problems.push(`Story ${spot(story)}: say how sure we are`);
    if (stories.findIndex((other) => spot(other) === spot(story)) !== i) problems.push(`${spot(story)} has two stories`);
    return problems;
  });
}

function checkSaints({ saints, sentences }: Content): string[] {
  const chapters = new Set(Object.values(sentences).flatMap((source) => Object.keys(source).map((id) => placeIn(id)?.chapter)));
  return saints.flatMap(({ chapter, name }, i) => {
    if (!chapters.has(chapter)) return [`${name}: the book has no chapter ${chapter}`];
    return saints.findIndex((other) => other.chapter === chapter) === i ? [] : [`Chapter ${chapter} has two saints`];
  });
}

function checkPictures({ pictures, sentences }: Content): string[] {
  const paragraphs = new Set(Object.values(sentences).flatMap((source) => Object.keys(source).map((id) => id.replace(/\.u\d+$/, ""))));
  return pictures.flatMap(({ file, before, after, alt }) => {
    const problems: string[] = [];
    const at = before ?? after;
    if (!before === !after) problems.push("it stands before one paragraph, or after one");
    if (at && !paragraphs.has(at)) problems.push(`no paragraph ${at}`);
    if (!alt) problems.push("say what is seen in it");
    return problems.map((problem) => `Picture ${file}: ${problem}`);
  });
}

function checkScenes({ scenes, sentences, masters, pictures }: Content): string[] {
  const order = Object.values(sentences).flatMap((source) => Object.keys(source));
  const places: string[] = [DARK, ...LANDS];
  const seenOnes = [NOBODY, ...masters.map(({ id }) => id), ...pictures.map(({ file }) => file.replace(/\.jpg$/, ""))];
  return Object.entries(scenes).flatMap(([chapter, all]) => {
    const at = all.map(({ from }) => order.findIndex((id) => id.endsWith(`.ch${chapter.padStart(2, "0")}.${from}`)));
    return all.flatMap(({ from, place, seen }, i) => {
      const problems: string[] = [];
      if (at[i]! < 0) problems.push("there is no such sentence");
      else if (at.slice(0, i).some((before) => before > at[i]!)) problems.push("it comes after a later scene");
      if (place !== undefined && !places.includes(place)) problems.push(`there is no place called ${place}`);
      if (seen !== undefined && !seenOnes.includes(seen)) problems.push(`there is no picture of ${seen}`);
      return problems.map((problem) => `Chapter ${chapter}, ${from}: ${problem}`);
    });
  });
}

function checkJourney({ journey, way, sentences }: Content): string[] {
  const ids = Object.values(sentences).flatMap((source) => Object.keys(source));
  const chapters = [...new Set(ids.flatMap((id) => placeIn(id)?.chapter ?? []))];
  const known = new Set(journey.map(({ id }) => id));
  return [
    ...Object.entries(way).flatMap(([chapter, places]) => [
      ...(chapters.includes(Number(chapter)) ? [] : [`On the map, the book has no chapter ${chapter}`]),
      ...places.filter((place) => !known.has(place)).map((place) => `On the map, chapter ${chapter} goes to ${place}, which isn't there`),
    ]),
    ...journey.flatMap(({ id, at, chapters: here, says }, i) => {
      const problems: string[] = [];
      if (journey.findIndex((other) => other.id === id) !== i) problems.push("it is there twice");
      if (at && (Math.abs(at[0]) > 90 || Math.abs(at[1]) > 180)) problems.push(`${at.join(", ")} is nowhere on earth`);
      if (!here.length) problems.push("no chapter happens there");
      if (!ids.includes(says)) problems.push(`there is no sentence ${says}`);
      else if (!here.includes(placeIn(says)!.chapter)) problems.push(`${says} is in a chapter that happens elsewhere`);
      return problems.map((problem) => `On the map, ${id}: ${problem}`);
    }),
    ...(journey.length ? chapters.filter((chapter) => !way[chapter]?.length).map((chapter) => `Chapter ${chapter} is nowhere on the map`) : []),
  ];
}

function checkFaces({ faces, masters, pictures, signs, sentences }: Content): string[] {
  const chapters = [...new Set(Object.values(sentences).flatMap((source) => Object.keys(source).flatMap((id) => placeIn(id)?.chapter ?? [])))];
  const people = [...masters.map(({ id }) => id), ...pictures.map(({ file }) => file.replace(/\.jpg$/, ""))];
  const places: string[] = [...LANDS];
  return [
    ...faces.flatMap(({ chapter, seen, says, holds }, i) => {
      const problems: string[] = [];
      if (!chapters.includes(chapter)) problems.push("the book has no such chapter");
      if (faces.findIndex((other) => other.chapter === chapter) !== i) problems.push("it has two");
      if (!people.includes(seen) && !places.includes(seen)) problems.push(`there is no picture of ${seen}`);
      if (!people.includes(seen) && places.includes(seen) && !says) problems.push(`say where ${seen} is`);
      if (!holds?.length) problems.push("its lamp holds nothing");
      for (const thing of holds ?? []) {
        const at = signs.find(({ id }) => id === thing)?.at;
        if (!at || placeIn(at)?.chapter !== chapter) problems.push(`${thing} is not a sign from this chapter`);
      }
      return problems.map((problem) => `The face of chapter ${chapter}: ${problem}`);
    }),
    ...(faces.length ? chapters.filter((chapter) => !faces.some((one) => one.chapter === chapter)).map((chapter) => `Chapter ${chapter} has no face`) : []),
  ];
}

function checkChants({ chants }: Content): string[] {
  const all = chants.flatMap((group) => group.chants);
  return [...new Set(all.filter((id, i) => all.indexOf(id) !== i))].map((id) => `The chant ${id} is listed twice`);
}

function checkSigns({ signs, sentences, lines }: Content): string[] {
  const sources = Object.values(sentences);
  const whole = sources.map((source) => plain(Object.values(source).join(" ")));
  const doubled = [...new Set(signs.map(({ id }) => id).filter((id, i, ids) => ids.indexOf(id) !== i))];
  return [
    ...doubled.map((id) => `There are two signs called ${id}`),
    ...signs.flatMap(({ id, name, story, at, day, drawing }) => {
      const problems: string[] = [];
      if (!name || !story) problems.push("it needs a name and a story");
      if (!drawing) problems.push("it has no drawing");
      if (!at === !day) problems.push("it opens one sentence, or one day");
      if (at && !sources.some((source) => at in source)) problems.push(`no sentence ${at}`);
      if (day && !lines.some((line) => line.day === day)) problems.push(`${day} has no line`);
      for (const [marked, words] of (story ?? "").matchAll(/“([^”]*)”/g)) {
        if (!whole.some((source) => contains(source, withoutLastStop(plain(words!))))) problems.push(`${marked} is not in any source`);
      }
      return problems.map((problem) => `Sign ${id}: ${problem}`);
    }),
  ];
}

function checkRelease(content: Content): string[] {
  const taken = new Set(content.lines.map((line) => line.day));
  const missing = allDays().filter((day) => !taken.has(day));
  const whole = Object.keys(content.sources).filter((id) => content.sources[id]!.whole);
  const used = new Set([...content.lines.map((line) => line.source), ...whole]);
  const waiting = [...used].filter((id) => content.sources[id]?.basis === "under-review");
  return [
    ...(missing.length ? [`${missing.length} dates have no line: ${missing.slice(0, 5).join(", ")}`] : []),
    ...waiting.map((id) => `Source ${id} is still under review`),
    ...content.masters
      .filter(({ picture }) => picture.basis === "under-review")
      .map(({ name }) => `The picture of ${name} is still under review`),
  ];
}

export function check(content: Content, options: { release?: boolean } = {}): string[] {
  const days = content.lines.map((line) => line.day);
  const doubled = [...new Set(days.filter((day, i) => days.indexOf(day) !== i))];
  return [
    ...Object.entries(content.sources).flatMap(([id, source]) => checkSource(id, source)),
    ...checkPortraits(content),
    ...content.lines.flatMap((line) => checkLine(line, content)),
    ...doubled.map((day) => `${day} has two lines`),
    ...checkStories(content),
    ...checkSigns(content),
    ...checkSaints(content),
    ...checkPictures(content),
    ...checkScenes(content),
    ...checkChants(content),
    ...checkJourney(content),
    ...checkFaces(content),
    ...(options.release ? checkRelease(content) : []),
  ];
}
