import { describe, expect, it } from "vitest";
import { allDays, type Line, type Scene, type Stop } from "@yogananda/core";
import { check, type Content, type Picture, type Sign, type Story } from "../src/check.ts";

const sentences = {
  s1: "He said, “Always remember that you belong to *no one*. Make the acquaintanceship of God now.”",
  s2: "“The second sentence.”",
  s3: "“The third sentence.”",
  s5: "“Divine union,” he said, “is possible through self-effort. Never mind,” she said, “He has promised.”",
  s6: "“Come,” he said, “Let us go.” “No,” I said, “not yet.”",
  s7: "The wise man defeats his planets- which is to say, his past-by transferring his allegiance.",
  s4: "for, behold, the kingdom of God is near-very near.",
};
const good: Line = {
  day: "09-26", master: "lahiri", kind: "quote",
  text: "Always remember that you belong to no one.", source: "book", at: ["s1"],
};
const content = (line: Partial<Line>, more: Partial<Content> = {}): Content => ({
  masters: [{ id: "lahiri", name: "Lahiri Mahasaya", place: "Benares", offering: "on the river", flower: "marigold", picture: { file: "l.jpg", from: "a book", basis: "public-domain", alt: "x" } }],
  sources: { book: { title: "Book", author: "A", edition: "first", year: 1946, basis: "public-domain", why: "old" } },
  sentences: { book: sentences },
  lines: [{ ...good, ...line }],
  stories: [],
  saints: [],
  signs: [],
  pictures: [],
  scenes: {},
  chants: [],
  journey: [],
  way: {},
  faces: [],
  ...more,
});

describe("check", () => {
  it("accepts a quote that matches its source", () => {
    expect(check(content({}))).toEqual([]);
  });
  it("accepts a quote that runs across sentences", () => {
    const text = "Make the acquaintanceship of God now.” “The second sentence.";
    expect(check(content({ text, at: ["s1", "s2"] }))).toEqual([]);
  });
  it("lets a quote begin mid-sentence with a capital", () => {
    expect(check(content({ text: "The kingdom of God is near.", at: ["s4"] }))).toEqual([]);
  });
  it("lets a dash be printed as a dash", () => {
    expect(check(content({ text: "The kingdom of God is near—very near.", at: ["s4"] }))).toEqual([]);
  });
  it("lets a dash be printed as a dash where the source has a hyphen and a space", () => {
    expect(check(content({ text: "The wise man defeats his planets—which is to say, his past.", at: ["s7"] }))).toEqual([]);
  });
  it("lets a sentence run on past a “he said”", () => {
    expect(check(content({ text: "Divine union is possible through self-effort.", at: ["s5"] }))).toEqual([]);
  });
  it("lets it keep the comma that stood before the “he said”", () => {
    expect(check(content({ text: "No, not yet.", at: ["s6"] }))).toEqual([]);
  });
  it("won't join two sentences over a “he said”, since a new speaker may have begun", () => {
    expect(check(content({ text: "Come, Let us go.", at: ["s6"] }))[0]).toMatch(/not in/);
  });
  it("rejects a quote with a changed word", () => {
    expect(check(content({ text: "Always remember that you belong to nobody." }))[0]).toMatch(/not in/);
  });
  it("rejects a quote that starts partway through a word", () => {
    expect(check(content({ text: "ways remember that you belong to no one." }))[0]).toMatch(/not in/);
  });
  it("rejects a sentence id that doesn't exist", () => {
    expect(check(content({ at: ["s9"] }))[0]).toMatch(/s9/);
  });
  it("rejects a line that points nowhere", () => {
    expect(check(content({ at: [] }))[0]).toMatch(/where it comes from/);
  });
  it("rejects a quote that skips a sentence", () => {
    const text = "The second sentence.” “The third sentence.";
    expect(check(content({ text, at: ["s2", "s3"] }))).toEqual([]);
    expect(check(content({ text: "of God now.” “The third sentence.", at: ["s1", "s3"] }))[0]).toMatch(/follow/);
  });
  it.each(["", " ", ".", undefined])("rejects a line whose words are %j", (text) => {
    expect(check(content({ text }))[0]).toMatch(/no words/);
  });
  it("rejects a quote stitched together from two footnotes", () => {
    const notes = { "b1.note": "1: The end of one", "b2.note": "2: Another begins." };
    const stitched = content({ text: "The end of one 2: Another", at: ["b1.note", "b2.note"] }, { sentences: { book: notes } });
    expect(check(stitched)[0]).toMatch(/footnote/);
  });
  it("rejects a reflection without words", () => {
    expect(check(content({ kind: "reflection", text: "" }))[0]).toMatch(/no words/);
  });
  it("lets a reflection use its own words", () => {
    expect(check(content({ kind: "reflection", text: "Hold it all lightly." }))).toEqual([]);
  });
  it("rejects quotation marks around a reflection", () => {
    expect(check(content({ kind: "reflection", text: "“Hold it lightly.”" }))[0]).toMatch(/quotation marks/);
  });
  it("rejects an unknown source", () => {
    expect(check(content({ source: "other" }))[0]).toMatch(/other/);
  });
  it("rejects an unknown master", () => {
    expect(check(content({ master: "nobody" }))[0]).toMatch(/nobody/);
  });
  it("rejects a date that doesn't exist", () => {
    expect(check(content({ day: "02-30" }))[0]).toMatch(/02-30/);
  });
  it("rejects two lines on one date", () => {
    expect(check(content({}, { lines: [good, good] }))[0]).toMatch(/two lines/);
  });
  it("rejects a source without a reason we may use it", () => {
    const bare = content({});
    bare.sources["book"]!.why = "";
    expect(check(bare)[0]).toMatch(/why/);
  });
});

describe("check for release", () => {
  const year = (): Content => content({}, { lines: allDays().map((day) => ({ ...good, day })) });

  it("accepts a full year of cleared lines", () => {
    expect(check(year(), { release: true })).toEqual([]);
  });
  it("rejects a year with a date missing", () => {
    const short = year();
    short.lines = short.lines.filter((line) => line.day !== "07-04");
    expect(check(short, { release: true })[0]).toMatch(/07-04/);
  });
  it("rejects a source still waiting on the lawyer", () => {
    const waiting = year();
    waiting.sources["book"]!.basis = "under-review";
    expect(check(waiting, { release: true })[0]).toMatch(/under review/);
  });
});

describe("check the book", () => {
  it("refuses to release a whole book that waits on the lawyer, whether or not a line comes from it", () => {
    const lines = allDays().map((day) => ({ ...good, day }));
    const sources = { ...content({}).sources, long: { title: "Long", author: "B", edition: "first", year: 1946, basis: "under-review" as const, why: "waiting", whole: true } };
    expect(check(content({}, { lines, sources }))).toEqual([]);
    expect(check(content({}, { lines, sources }), { release: true })).toEqual(["Source long is still under review"]);
  });
  it("releases one that has been cleared", () => {
    const lines = allDays().map((day) => ({ ...good, day }));
    const sources = { ...content({}).sources, long: { title: "Long", author: "B", edition: "first", year: 1946, basis: "cleared" as const, why: "answered", whole: true } };
    expect(check(content({}, { lines, sources }), { release: true })).toEqual([]);
  });
});

describe("check saints", () => {
  const book = { "aoay.1946.ch03.b1.u1": "Hi.", "aoay.1946.ch04.b1.u1": "Ho." };
  const withSaints = (...saints: { chapter: number; name: string }[]) => check(content({}, { saints, sentences: { book: { ...sentences, ...book } } }));

  it("accepts one saint to a chapter", () => {
    expect(withSaints({ chapter: 3, name: "A" }, { chapter: 4, name: "B" })).toEqual([]);
  });
  it("rejects a chapter that isn't in the book", () => {
    expect(withSaints({ chapter: 5, name: "A" })).toEqual(["A: the book has no chapter 5"]);
  });
  it("rejects two saints in one chapter, whose lamps would stand in one place", () => {
    expect(withSaints({ chapter: 3, name: "A" }, { chapter: 3, name: "B" })).toEqual(["Chapter 3 has two saints"]);
  });
});

describe("check signs", () => {
  const sign: Sign = { id: "kites", name: "The two kites", story: "Both of them come.", at: "s1", drawing: "<svg/>" };
  const withSigns = (...signs: Sign[]) => check(content({}, { signs }));

  it("accepts a sign that opens a sentence", () => {
    expect(withSigns(sign)).toEqual([]);
  });
  it("accepts a sign that opens a day's line", () => {
    expect(withSigns({ ...sign, at: undefined, day: good.day })).toEqual([]);
  });
  it("rejects a sign whose sentence isn't in the book", () => {
    expect(withSigns({ ...sign, at: "s99" })).toEqual(["Sign kites: no sentence s99"]);
  });
  it("rejects a sign for a day without a line", () => {
    expect(withSigns({ ...sign, at: undefined, day: "01-01" })).toEqual(["Sign kites: 01-01 has no line"]);
  });
  it("rejects a sign without a drawing", () => {
    expect(withSigns({ ...sign, drawing: "" })).toEqual(["Sign kites: it has no drawing"]);
  });
  it("rejects two signs with one id, since a note keeps only the id", () => {
    expect(withSigns(sign, sign)).toEqual(["There are two signs called kites"]);
  });
  it("accepts words in quotation marks that the book has", () => {
    expect(withSigns({ ...sign, story: "“Divine union,” he says." })).toEqual([]);
  });
  it("rejects words in quotation marks that nobody said", () => {
    expect(withSigns({ ...sign, story: "“Fly well,” he says." })).toEqual(["Sign kites: “Fly well,” is not in any source"]);
  });
});

describe("check stories", () => {
  const story: Story = { master: "lahiri", at: "boat", title: "The boat", text: "It came daily.", sure: "reported", source: "A book" };
  const withStories = (...stories: Story[]) => check(content({}, { stories }));

  it("accepts a story with a source and how sure we are", () => {
    expect(withStories(story)).toEqual([]);
  });
  it("rejects a story without a source", () => {
    expect(withStories({ ...story, source: "" })[0]).toMatch(/source/);
  });
  it("rejects a story that doesn't say how sure we are", () => {
    expect(withStories({ ...story, sure: "certain" as never })[0]).toMatch(/how sure/);
  });
  it("rejects a story for an unknown master", () => {
    expect(withStories({ ...story, master: "nobody" })[0]).toMatch(/nobody/);
  });
  it("accepts a story on the last altar, which has no master", () => {
    expect(withStories({ ...story, master: "within" })).toEqual([]);
  });
  it("rejects two stories in one spot", () => {
    expect(withStories(story, story)[0]).toMatch(/two stories/);
  });
});

describe("the pictures", () => {
  const withBasis = (basis: string) => {
    const { masters } = content({});
    return content({}, { masters: masters.map((m) => ({ ...m, picture: { ...m.picture, basis: basis as "permission" } })) });
  };
  it("must each say why we may use it", () => {
    expect(check(withBasis("found online"))[0]).toMatch(/picture of Lahiri Mahasaya.*unknown basis/);
  });
  it("may wait for an answer until a release", () => {
    expect(check(withBasis("under-review"))).toEqual([]);
    expect(check(withBasis("under-review"), { release: true })).toContain("The picture of Lahiri Mahasaya is still under review");
  });
});


describe("check the book's pictures", () => {
  const picture: Picture = { file: "uma.jpg", before: "aoay.1946.ch05.b68", words: "My sister Uma, as a young girl", alt: "A girl in a beaded headdress" };
  const book = { "aoay.1946.ch05.b68.u1": "A sentence." };
  const withPictures = (...pictures: Picture[]) => check(content({}, { pictures, sentences: { book: { ...sentences, ...book } } }));

  it("accepts one that stands before a paragraph", () => {
    expect(withPictures(picture)).toEqual([]);
  });
  it("accepts one that stands after a paragraph", () => {
    expect(withPictures({ ...picture, before: undefined, after: "aoay.1946.ch05.b68" })).toEqual([]);
  });
  it("rejects a place that isn't in the book", () => {
    expect(withPictures({ ...picture, before: "aoay.1946.ch05.b99" })).toEqual(["Picture uma.jpg: no paragraph aoay.1946.ch05.b99"]);
  });
  it("rejects one that doesn't say where it stands", () => {
    expect(withPictures({ ...picture, before: undefined })).toEqual(["Picture uma.jpg: it stands before one paragraph, or after one"]);
  });
  it("rejects one that isn't described for whoever can't see it", () => {
    expect(withPictures({ ...picture, alt: "" })).toEqual(["Picture uma.jpg: say what is seen in it"]);
  });
});

describe("check the scenes of a chapter", () => {
  const book = { "aoay.1946.ch34.b1.u1": "One.", "aoay.1946.ch34.b1.u2": "Two." };
  const pictures: Picture[] = [{ file: "cave.jpg", before: "aoay.1946.ch34.b1", alt: "A cave" }];
  const withScenes = (...scenes: Scene[]) => check(content({}, { scenes: { 34: scenes }, pictures, sentences: { book: { ...sentences, ...book } } }));

  it("accepts scenes that follow the sentences", () => {
    expect(withScenes({ from: "b1.u1", place: "dark" }, { from: "b1.u2", place: "himalaya", seen: "lahiri" })).toEqual([]);
  });
  it("lets one of the book's own pictures be seen", () => {
    expect(withScenes({ from: "b1.u1", seen: "cave" })).toEqual([]);
  });
  it.each<[string, Scene[], string]>([
    ["a sentence the chapter doesn't have", [{ from: "b9.u1" }], "Chapter 34, b9.u1: there is no such sentence"],
    ["a scene out of its order", [{ from: "b1.u2" }, { from: "b1.u1" }], "Chapter 34, b1.u1: it comes after a later scene"],
    ["a place that nobody made", [{ from: "b1.u1", place: "moon" }], "Chapter 34, b1.u1: there is no place called moon"],
    ["someone without a picture", [{ from: "b1.u1", seen: "stranger" }], "Chapter 34, b1.u1: there is no picture of stranger"],
  ])("rejects %s", (_, scenes, problem) => {
    expect(withScenes(...scenes)).toEqual([problem]);
  });
});

describe("check the chants", () => {
  it("accepts each of them once", () => {
    expect(check(content({}, { chants: [{ name: "His own", chants: ["a", "b"] }, { name: "Old ones", chants: ["c"] }] }))).toEqual([]);
  });
  it("rejects one that is in two groups", () => {
    expect(check(content({}, { chants: [{ name: "His own", chants: ["a", "b"] }, { name: "Old ones", chants: ["b"] }] }))).toEqual(["The chant b is listed twice"]);
  });
});

describe("the places on the map", () => {
  const book = { sentences: { book: { "aoay.1946.ch01.b1.u1": "One.", "aoay.1946.ch02.b1.u1": "Two." } }, lines: [] };
  const gorakhpur: Stop = { id: "gorakhpur", name: "Gorakhpur", at: [26.76, 83.37], chapters: [1], says: "aoay.1946.ch01.b1.u1" };
  const bareilly: Stop = { id: "bareilly", name: "Bareilly", at: [28.35, 79.42], chapters: [2], says: "aoay.1946.ch02.b1.u1" };
  const way = { 1: ["gorakhpur"], 2: ["bareilly"] };
  const problems = (journey: Stop[], more: Partial<Content> = {}) => check(content({}, { ...book, journey, way, ...more }));
  it("have every chapter among them", () => {
    expect(problems([gorakhpur, bareilly])).toEqual([]);
    expect(problems([gorakhpur], { way: { 1: ["gorakhpur"] } })).toEqual(["Chapter 2 is nowhere on the map"]);
  });
  it("are all known that the way leads to", () => {
    expect(problems([gorakhpur, bareilly], { way: { ...way, 2: ["bareilly", "benares"] } })).toEqual(["On the map, chapter 2 goes to benares, which isn't there"]);
  });
  it("are somewhere on earth, each once", () => {
    expect(problems([gorakhpur, { ...bareilly, at: [283.5, 79.42] }, gorakhpur])).toEqual(["On the map, bareilly: 283.5, 79.42 is nowhere on earth", "On the map, gorakhpur: it is there twice"]);
  });
  it("say a sentence of a chapter that happens there", () => {
    expect(problems([gorakhpur, { ...bareilly, says: gorakhpur.says }])).toEqual(["On the map, bareilly: aoay.1946.ch01.b1.u1 is in a chapter that happens elsewhere"]);
    expect(problems([gorakhpur, { ...bareilly, says: "aoay.1946.ch09.b1.u1" }])).toEqual(["On the map, bareilly: there is no sentence aoay.1946.ch09.b1.u1"]);
  });
});

describe("the faces beside the chapters", () => {
  const picture: Picture = { file: "atsix.jpg", before: "aoay.1946.ch01.b1", alt: "A boy" };
  const signs = [1, 2].map((chapter) => ({ id: ["kites", "amulet"][chapter - 1]!, name: "A thing", story: "It is there.", at: `aoay.1946.ch0${chapter}.b1.u1`, drawing: "<svg/>" }));
  const problems = (faces: Content["faces"]) => check(content({}, { sentences: { book: { "aoay.1946.ch01.b1.u1": "One.", "aoay.1946.ch02.b1.u1": "Two." } }, lines: [], pictures: [picture], signs, faces }));
  it("are masters, pictures of the book, or places with their name", () => {
    expect(problems([{ chapter: 1, seen: "atsix", holds: ["kites"] }, { chapter: 2, seen: "street", says: "Calcutta", holds: ["amulet"] }])).toEqual([]);
    expect(problems([{ chapter: 1, seen: "nessie", holds: ["kites"] }, { chapter: 2, seen: "street", holds: ["amulet"] }])).toEqual(["The face of chapter 1: there is no picture of nessie", "The face of chapter 2: say where street is"]);
  });
  it("are there for every chapter, one for each", () => {
    expect(problems([{ chapter: 1, seen: "atsix", holds: ["kites"] }, { chapter: 1, seen: "lahiri", holds: ["kites"] }])).toEqual(["The face of chapter 1: it has two", "Chapter 2 has no face"]);
  });
  it("have a thing beside them, and each thing is told of in that chapter", () => {
    expect(problems([{ chapter: 1, seen: "atsix", holds: [] }, { chapter: 2, seen: "atsix", holds: ["amulet", "kites", "sword"] }])).toEqual([
      "The face of chapter 1: its lamp holds nothing",
      "The face of chapter 2: kites is not a sign from this chapter",
      "The face of chapter 2: sword is not a sign from this chapter",
    ]);
  });
});
