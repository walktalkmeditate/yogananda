import { describe, expect, it } from "vitest";
import { ABOUT, aboutBook, aboutChapter, aboutDay, clipped } from "../../src/about/words.ts";

/** What Google shows of a title and of a description on a wide screen, in letters. Longer ones are cut. */
const [TITLE, DESCRIPTION] = [60, 160];

describe("what each page is called", () => {
  const all = Object.entries({ ...ABOUT, book: aboutBook(48, 20), heard: aboutBook(48, 48) });
  it.each(all)("%s fits where it is shown", (_, { title, description }) => {
    expect(title.length).toBeLessThanOrEqual(TITLE);
    expect(description.length).toBeLessThanOrEqual(DESCRIPTION);
    expect(description.length).toBeGreaterThan(90);
  });
  it("is said of no two pages alike", () => {
    const said = Object.values(ABOUT).flatMap(({ title, description }) => [title, description]);
    expect(new Set(said).size).toBe(said.length);
  });
});

describe("a chapter", () => {
  const chapter = { number: 26, title: "The Science of Kriya Yoga", begins: "The science of Kriya Yoga, mentioned so often in these pages, became widely known in modern India through the instrumentality of Lahiri Mahasaya, my guru’s guru." };
  it("is named before its book", () => expect(aboutChapter(chapter, false).title).toBe("The Science of Kriya Yoga: Autobiography of a Yogi, chapter 26"));
  it("is described by its own first words", () => {
    const { description } = aboutChapter(chapter, false);
    expect(description).toMatch(/^Chapter 26, free to read: “The science of Kriya Yoga, mentioned/);
    expect(description.length).toBeLessThanOrEqual(DESCRIPTION);
  });
  it("says when it can be heard", () => expect(aboutChapter(chapter, true).description).toMatch(/free to read and hear/));
});

describe("a day", () => {
  it("is described by its line on one row, with its source", () => {
    expect(aboutDay("January 1", "Yogananda", "“Sing songs that none have sung,\nThink thoughts”", "Songs of the Soul")).toEqual({
      title: "January 1: a quote from Yogananda",
      description: "“Sing songs that none have sung, Think thoughts” Songs of the Soul",
    });
  });
});

describe("words that are too long", () => {
  it("end after a whole word", () => expect(clipped("Faith in God can produce any miracle", 20)).toBe("Faith in God can…"));
  it("stay as they are when they fit", () => expect(clipped("Faith in God", 20)).toBe("Faith in God"));
});
